/* r100：离开艺人（alumni）实时状态与回签评估
 *
 * 之前离队艺人只是静态「只读档案」：离队后 fame / fans 不再变化、没有近况，也没有回签入口。
 * 本模块让离开艺人每周实时演化（自由身 / 独立发展 / 休整 / 签约对手厂牌 / 隐退），
 * 并统一计算「现在是否可以回签」与回签合同报价（UI 与动作共用同一事实来源）。
 */
import type { Artist, GameState } from './types';
import { clamp, type Rng } from './rng';
import { computeRenewalTerms, type ContractOffer } from './artists';
import { BOSS_AGENT_CAP, officeDef } from './staff';

/** 离队后的冷静/修复期：12 周内不接洽回签（对手厂牌也要到 16 周后才开始挖人，给玩家留出窗口） */
export const ALUMNI_RESIGN_COOLDOWN_WEEKS = 12;
export const ALUMNI_RIVAL_POACH_AFTER_WEEKS = 16;
/** 回签时最低关系门槛（快乐 / 忠诚；低于此值视为关系破裂，暂不愿回来） */
export const ALUMNI_RESIGN_MIN_HAPPINESS = 18;
export const ALUMNI_RESIGN_MIN_LOYALTY = 14;

export type AlumniActivity = NonNullable<Artist['alumniActivity']>;

export function ensureAlumniLife(s: GameState, a: Artist): void {
  if (a.alumniActivity) return;
  const abs = s.date.absWeek;
  if (a.retiredAbsWeek != null || a.leftReason === 'retired') {
    a.alumniActivity = 'retired';
    a.retiredAbsWeek ??= a.leftAbsWeek ?? abs;
    a.alumniActivitySince = a.retiredAbsWeek;
  } else {
    a.alumniActivity = 'free_agent';
    a.alumniActivitySince = a.leftAbsWeek ?? abs;
  }
  a.alumniLastUpdateAbsWeek = abs;
}

function retireAlumni(a: Artist, abs: number): void {
  a.alumniActivity = 'retired';
  a.retiredAbsWeek ??= abs;
  a.alumniActivitySince = abs;
  a.alumniRivalLabel = undefined;
  a.alumniRivalUntil = undefined;
}

/** 每周推进：更新离开艺人的实时近况（fame / fans / 关系缓慢变化 + 状态机流转） */
export function processAlumniWeek(s: GameState, rng: Rng): void {
  const abs = s.date.absWeek;
  for (const a of s.alumni ?? []) {
    const hadState = !!a.alumniActivity;
    ensureAlumniLife(s, a);
    if (!hadState) continue; // 旧存档 / 刚初始化：本周先建立基线，下周开始流转
    if ((a.alumniLastUpdateAbsWeek ?? -1) >= abs) continue;
    a.alumniLastUpdateAbsWeek = abs;
    const act = a.alumniActivity!;

    if (act === 'retired') {
      a.fame = clamp(a.fame * 0.9985, 0, 100);
      a.fans = Math.max(100, a.fans * 0.9976);
      a.diehardFans = Math.min(a.fans, Math.max(20, a.diehardFans * 0.9976));
      a.buzz = clamp(a.buzz * 0.95, 0, 100);
      continue;
    }

    // 关系随时间缓和（不会自动超过 60）
    if (a.happiness < 60) a.happiness = clamp(a.happiness + 0.30, 0, 60);
    if (a.loyalty < 56) a.loyalty = clamp(a.loyalty + 0.22, 0, 56);

    // 实时名气 / 粉丝小幅演化
    const actBoost = act === 'signed_rival' ? 1 : act === 'independent' ? 0.55 : 0.15;
    a.fame = clamp(a.fame * 0.9992 + 0.008 * actBoost, 0, 100);
    const fanBase = act === 'signed_rival' ? 1.0004 : act === 'independent' ? 1.0001 : 0.9995;
    a.fans = Math.max(100, a.fans * fanBase);
    a.diehardFans = Math.min(a.fans, Math.max(20, a.diehardFans * (fanBase + 0.0001)));
    a.buzz = clamp(a.buzz * 0.94, 0, 100);

    const weeksSinceLeft = Math.max(0, abs - (a.leftAbsWeek ?? abs));
    const weeksInState = Math.max(0, abs - (a.alumniActivitySince ?? abs));

    if (act === 'signed_rival') {
      if (a.alumniRivalUntil != null && abs >= a.alumniRivalUntil) {
        a.alumniActivity = 'free_agent';
        a.alumniActivitySince = abs;
        a.alumniRivalLabel = undefined;
        a.alumniRivalUntil = undefined;
      }
      continue;
    }

    if (act === 'hiatus') {
      const recoverChance = clamp(0.045 + (a.happiness - 40) / 900 + (a.age < 40 ? 0.02 : 0), 0.015, 0.22);
      if (weeksInState >= 10 && rng.chance(recoverChance)) {
        a.alumniActivity = a.fame >= 40 ? 'independent' : 'free_agent';
        a.alumniActivitySince = abs;
      } else if (weeksInState >= 26 && a.age >= 52 && a.fame < 20 && rng.chance(0.02)) {
        retireAlumni(a, abs);
      }
      continue;
    }

    // 年长且过气：自然淡出/退休
    if (weeksInState >= 26 && a.age >= 52 && a.fame < 20 && rng.chance(act === 'independent' ? 0.015 : 0.025)) {
      retireAlumni(a, abs);
      continue;
    }

    // 自由身 -> 独立发展（自建工作室/独立厂牌，仍可回签）
    if (act === 'free_agent' && weeksSinceLeft >= 26 && weeksInState >= 6 && rng.chance(0.04)) {
      a.alumniActivity = 'independent';
      a.alumniActivitySince = abs;
      continue;
    }

    // 独立发展但声势下滑 -> 休整
    if (act === 'independent' && weeksInState >= 26 && a.fame < 32 && a.happiness < 46 && rng.chance(0.02)) {
      a.alumniActivity = 'hiatus';
      a.alumniActivitySince = abs;
      continue;
    }

    // 对手厂牌挖人：给玩家留出至少 16 周的窗口；越红越容易被签走；签约后 52–104 周无法回签
    if (weeksSinceLeft >= ALUMNI_RIVAL_POACH_AFTER_WEEKS && weeksInState >= 4) {
      const hot = clamp(a.fame / 100, 0, 1);
      const chance = act === 'independent' ? 0.006 + hot * 0.015 : 0.003 + hot * 0.010;
      if (rng.chance(chance)) {
        const labels = s.rivals?.labels ?? [];
        const label = labels.length ? labels[Math.floor(rng.next() * labels.length)] : null;
        a.alumniActivity = 'signed_rival';
        a.alumniActivitySince = abs;
        a.alumniRivalLabel = label?.name ?? '独立音乐集团';
        a.alumniRivalUntil = abs + rng.int(52, 104);
      }
    }
  }
}

export interface AlumniLifeView {
  activity: AlumniActivity;
  icon: string;
  label: string;
  tone: 'good' | 'info' | 'gold' | 'bad' | 'muted';
  desc: string;
  weeksSinceLeft: number;
  weeksInState: number;
  rivalWeeksLeft: number;
}

export function alumniActivityOf(a: Artist): AlumniActivity {
  return a.alumniActivity ?? (a.retiredAbsWeek != null || a.leftReason === 'retired' ? 'retired' : 'free_agent');
}

export function alumniLifeView(s: GameState, a: Artist): AlumniLifeView {
  const abs = s.date.absWeek;
  const activity = alumniActivityOf(a);
  const weeksSinceLeft = Math.max(0, abs - (a.leftAbsWeek ?? abs));
  const weeksInState = Math.max(0, abs - (a.alumniActivitySince ?? a.leftAbsWeek ?? abs));
  const rivalWeeksLeft = activity === 'signed_rival' && a.alumniRivalUntil != null ? Math.max(0, a.alumniRivalUntil - abs) : 0;
  if (activity === 'retired') {
    return { activity, icon: '🕊️', label: '已隐退', tone: 'muted', desc: '已正式告别舞台（Farewell 巡演或自然退休），不再复出，也无法回签。', weeksSinceLeft, weeksInState, rivalWeeksLeft };
  }
  if (activity === 'signed_rival') {
    const w = Math.max(0, Math.ceil(rivalWeeksLeft / 52));
    return { activity, icon: '🏢', label: `已签约 ${a.alumniRivalLabel ?? '对手厂牌'}`, tone: 'bad', desc: `目前与对手厂牌「${a.alumniRivalLabel ?? '对手厂牌'}」签约，合约还剩 ${rivalWeeksLeft} 周（约 ${w} 年）；期内无法回签。`, weeksSinceLeft, weeksInState, rivalWeeksLeft };
  }
  if (activity === 'hiatus') {
    return { activity, icon: '🌙', label: '休整中', tone: 'gold', desc: '暂时休息、调整状态，暂不接受回签；恢复活跃（自由身/独立发展）后可以谈回签。', weeksSinceLeft, weeksInState, rivalWeeksLeft };
  }
  if (activity === 'independent') {
    return { activity, icon: '🎸', label: '独立发展', tone: 'good', desc: '离开后成立个人工作室 / 独立厂牌，自资发歌与巡演；仍可回签，但随时可能被对手厂牌挖走。', weeksSinceLeft, weeksInState, rivalWeeksLeft };
  }
  return { activity, icon: '🕊️', label: '自由身', tone: 'info', desc: '离开后暂未签约新东家，正在观望机会；冷却期（离队满 12 周）后可回签，但对手厂牌也可能来挖人。', weeksSinceLeft, weeksInState, rivalWeeksLeft };
}

export interface AlumniResignCheck {
  can: boolean; // 所有条件（含现金）满足，可立即回签
  careerOk: boolean; // 仅身份/关系/阵容条件（不含现金）
  reasons: string[]; // 全部阻碍（含现金不足）
  blockers: string[]; // 身份/关系/阵容/冷却阻碍（不含现金）
  cashShort: number; // 还差多少预付金
  advance: number; // 回签需支付的预付金
  offer: ContractOffer; // 系统拟定的回签合同（沿用原合约类型）
  years: number;
  albums: number;
  royalty: number;
  weeksSinceLeft: number;
  cooldownLeft: number;
  rivalWeeksLeft: number;
  activity: AlumniActivity;
}

/** 离开艺人回签评估（UI 实时显示 + 动作层校验共用） */
export function alumniResignCheck(s: GameState, a: Artist): AlumniResignCheck {
  const abs = s.date.absWeek;
  const activity = alumniActivityOf(a);
  const weeksSinceLeft = Math.max(0, abs - (a.leftAbsWeek ?? abs));
  const cooldownLeft = Math.max(0, ALUMNI_RESIGN_COOLDOWN_WEEKS - weeksSinceLeft);
  const rivalWeeksLeft = activity === 'signed_rival' && a.alumniRivalUntil != null ? Math.max(0, a.alumniRivalUntil - abs) : 0;
  const offer = computeRenewalTerms(s, a);
  const advance = Math.max(500, Math.round(offer.advance / 500) * 500);
  const blockers: string[] = [];

  if (activity === 'retired') blockers.push('已正式隐退，不再复出');
  else if (activity === 'signed_rival') blockers.push(`目前与对手厂牌「${a.alumniRivalLabel ?? '对手厂牌'}」签约，合约还剩 ${rivalWeeksLeft} 周`);
  else if (activity === 'hiatus') blockers.push('目前处于休整期，恢复活跃后才能谈回签');
  if (cooldownLeft > 0) blockers.push(`离队未满 ${ALUMNI_RESIGN_COOLDOWN_WEEKS} 周（冷静期还剩 ${cooldownLeft} 周）`);
  if ((a.happiness ?? 55) < ALUMNI_RESIGN_MIN_HAPPINESS || (a.loyalty ?? 55) < ALUMNI_RESIGN_MIN_LOYALTY) {
    blockers.push('双方关系尚未修复（快乐/忠诚过低，暂时不愿回来）');
  }

  const cap = officeDef(s.officeLevel).rosterCap;
  if (s.artists.length >= cap) blockers.push(`旗下艺人已达上限（${s.artists.length}/${cap}），请先升级办公室`);
  const bossManaged = s.artists.filter((x) => !x.agentId).length;
  const freeAgent = s.staff.find((st) => st.role === 'manager' && st.enabled && (st.assignedArtistIds?.length ?? 0) < (st.capacity ?? 3));
  if (bossManaged >= BOSS_AGENT_CAP && !freeAgent) blockers.push(`老板最多亲自直管 ${BOSS_AGENT_CAP} 组且没有空闲经纪人，无法再签人`);

  const cashShort = Math.max(0, advance - s.label.cash);
  const reasons = [...blockers];
  if (cashShort > 0) reasons.push(`现金不足（需预付金 $${advance.toLocaleString()}，还差 $${Math.ceil(cashShort).toLocaleString()}）`);

  return {
    can: reasons.length === 0,
    careerOk: blockers.length === 0,
    reasons,
    blockers,
    cashShort,
    advance,
    offer,
    years: offer.years,
    albums: offer.albums,
    royalty: offer.royalty,
    weeksSinceLeft,
    cooldownLeft,
    rivalWeeksLeft,
    activity,
  };
}
