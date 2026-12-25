/* r100：离开艺人（alumni）实时状态、生涯起伏与回签评估
 *
 * 离队后不是静态「只读档案」：fame / fans / 死忠 / 关系 / 乐坛地位每周实时演化，
 * 可能被对手挖走、长期沉寂后过气（甚至自然退休），也可能在独立发歌 / 对手力捧 / 旧作翻红中突然爆红翻红；
 * 回签时按当前身价与当前乐坛地位回来，而不是离队那一刻的快照。
 */
import type { Artist, GameState } from './types';
import { clamp, type Rng } from './rng';
import { computeRenewalTerms, FAN_CAP, type ContractOffer } from './artists';
import { BOSS_AGENT_CAP, officeDef } from './staff';
import { ARTIST_STATUSES, computeArtistStatus, statusOf, type ArtistStatusId } from './status';

/** 离队后的冷静/修复期：12 周内不接洽回签（对手厂牌也要到 16 周后才开始挖人，给玩家留出窗口） */
export const ALUMNI_RESIGN_COOLDOWN_WEEKS = 12;
export const ALUMNI_RIVAL_POACH_AFTER_WEEKS = 16;
/** 回签时最低关系门槛（快乐 / 忠诚；低于此值视为关系破裂，暂不愿回来） */
export const ALUMNI_RESIGN_MIN_HAPPINESS = 18;
export const ALUMNI_RESIGN_MIN_LOYALTY = 14;

export type AlumniActivity = NonNullable<Artist['alumniActivity']>;

function syncAlumniStatus(s: GameState, a: Artist): { prev: ArtistStatusId | undefined; next: ArtistStatusId; changed: boolean } {
  const prev = a.statusId as ArtistStatusId | undefined;
  const next = computeArtistStatus(s, a);
  const def = ARTIST_STATUSES[next];
  if (next !== 'past' && def.tier > (a.peakTier ?? 0)) a.peakTier = def.tier;
  a.statusId = next;
  return { prev, next, changed: prev !== next };
}

/** 清除离开艺人实时状态字段（离队 / 回签 / 重新进入名单时重置，避免残留热度期与最近动态） */
export function clearAlumniLife(a: Artist): void {
  delete a.alumniActivity;
  delete a.alumniActivitySince;
  delete a.alumniLastUpdateAbsWeek;
  delete a.alumniRivalLabel;
  delete a.alumniRivalUntil;
  delete a.alumniHotUntilAbsWeek;
  delete a.alumniLastEvent;
  delete a.alumniLastEventAbsWeek;
  delete a.alumniLastEventNote;
}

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
  // 旧存档离队艺人的当前乐坛地位按当前状态重算（不再保留离队时的旧标签）
  syncAlumniStatus(s, a);
}

function retireAlumni(a: Artist, abs: number): void {
  a.alumniActivity = 'retired';
  a.retiredAbsWeek ??= abs;
  a.alumniActivitySince = abs;
  a.alumniRivalLabel = undefined;
  a.alumniRivalUntil = undefined;
  a.alumniHotUntilAbsWeek = undefined;
}

export function triggerAlumniBreakout(a: Artist, abs: number, rng: Rng): void {
  const magnitude = 0.75 + rng.next() * 0.55; // 0.75–1.30
  const fameGain = (13 + rng.next() * 16) * magnitude * clamp(1.15 - a.fame / 180, 0.35, 1.1);
  a.fame = clamp(a.fame + fameGain, 0, 100);
  a.fans = Math.min(FAN_CAP, Math.max(100, a.fans * (1 + (0.25 + rng.next() * 0.40) * magnitude)));
  a.diehardFans = Math.min(a.fans, Math.max(20, a.diehardFans * (1 + (0.12 + rng.next() * 0.22) * magnitude)));
  a.buzz = clamp(Math.max(a.buzz, 58 + rng.next() * 22), 0, 100);
  a.alumniHotUntilAbsWeek = abs + rng.int(26, 64);
  a.happiness = clamp(a.happiness + 10, 0, 100);
  a.publicRep = clamp(a.publicRep + 2, 0, 100);
  a.fandomRep = clamp(a.fandomRep + 2, 0, 100);
  if (a.alumniActivity === 'hiatus') {
    a.alumniActivity = 'independent';
    a.alumniActivitySince = abs;
    a.alumniRivalLabel = undefined;
    a.alumniRivalUntil = undefined;
  }
  a.alumniLastEvent = 'breakout';
  a.alumniLastEventAbsWeek = abs;
  const notes = [
    `离队期间独立发行的单曲意外爆红，短视频与流媒体播放量暴涨，${a.name} 重新成为乐坛焦点`,
    `新东家力捧的新作意外出圈，一首热单让 ${a.name} 再度翻红`,
    `旧作在短视频平台意外翻红，连带 ${a.name} 的新动态关注度暴涨`,
    `在音乐节救场演出表现惊艳，现场视频刷屏，${a.name} 声势大涨`,
  ];
  a.alumniLastEventNote = notes[rng.int(0, notes.length - 1)];
}

export function triggerAlumniFlop(a: Artist, abs: number, rng: Rng): void {
  const magnitude = 0.8 + rng.next() * 0.5; // 0.8–1.3
  a.fame = clamp(a.fame - (8 + rng.next() * 12) * magnitude, 0, 100);
  a.fans = Math.max(100, a.fans * (1 - (0.08 + rng.next() * 0.09) * magnitude));
  a.diehardFans = Math.min(a.fans, Math.max(20, a.diehardFans * (1 - (0.06 + rng.next() * 0.08) * magnitude)));
  a.buzz = clamp(a.buzz * 0.45, 0, 100);
  a.happiness = clamp(a.happiness - 7, 0, 100);
  a.publicRep = clamp(a.publicRep - 1.5, 0, 100);
  a.fandomRep = clamp(a.fandomRep - 2, 0, 100);
  a.alumniHotUntilAbsWeek = undefined;
  a.alumniLastEvent = 'flop';
  a.alumniLastEventAbsWeek = abs;
  const notes = [
    `离队后的新作反响平平，宣传资源被撤下，${a.name} 被媒体唱衰“过气”`,
    `转型尝试失败、现场票房惨淡，${a.name} 声势明显下滑`,
    `负面新闻与作品口碑不振叠加，${a.name} 热度快速退潮`,
    `久未拿出有说服力的作品，${a.name} 逐渐淡出主流视野`,
  ];
  a.alumniLastEventNote = notes[rng.int(0, notes.length - 1)];
  if ((a.alumniActivity === 'free_agent' || a.alumniActivity === 'independent') && (a.fame < 28 || rng.chance(0.35))) {
    a.alumniActivity = 'hiatus';
    a.alumniActivitySince = abs;
  }
}

/** 每周推进：更新离开艺人的实时近况（fame / fans / 乐坛地位 / 关系 + 状态机流转 + 爆红/过气事件） */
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
      syncAlumniStatus(s, a);
      continue;
    }

    a.prevFans = a.fans; a.prevDiehard = a.diehardFans; a.prevBuzz = a.buzz;
    const hot = a.alumniHotUntilAbsWeek != null && a.alumniHotUntilAbsWeek >= abs;

    // 关系随时间缓和（不会自动超过 60）
    if (a.happiness < 60) a.happiness = clamp(a.happiness + 0.30, 0, 60);
    if (a.loyalty < 56) a.loyalty = clamp(a.loyalty + 0.22, 0, 56);

    // 基础漂移：离开后没有公司持续投入，会自然退热；独立/对手厂牌稍慢，休整最快；爆红热度期内逆势上涨
    let fameMul = 0.9955, fanMul = 0.9962, dieMul = 0.9958;
    if (act === 'signed_rival') { fameMul = 0.9988; fanMul = 0.9990; dieMul = 0.9988; }
    else if (act === 'independent') { fameMul = 0.9982; fanMul = 0.9984; dieMul = 0.9980; }
    else if (act === 'hiatus') { fameMul = 0.9920; fanMul = 0.9940; dieMul = 0.9930; }
    if (hot) { fameMul = 1.0012; fanMul = 1.0015; dieMul = 1.0012; }
    // 年龄越大，离开主流视野后掉得越快（偶像/年轻歌手仍有翻红弹性）
    if (!hot && a.age >= 36) {
      const ageDecay = 1 + (a.age - 36) * 0.006;
      fameMul = Math.pow(fameMul, ageDecay); fanMul = Math.pow(fanMul, ageDecay); dieMul = Math.pow(dieMul, ageDecay);
    }
    a.fame = clamp(a.fame * fameMul + (hot ? 0.05 : act === 'signed_rival' ? 0.015 : 0), 0, 100);
    a.fans = Math.min(FAN_CAP, Math.max(100, a.fans * fanMul));
    a.diehardFans = Math.min(a.fans, Math.max(20, a.diehardFans * dieMul));
    a.buzz = clamp(Math.max(a.buzz * 0.91, hot ? 48 : 0), 0, 100);

    const weeksSinceLeft = Math.max(0, abs - (a.leftAbsWeek ?? abs));
    const weeksInState = Math.max(0, abs - (a.alumniActivitySince ?? abs));

    if (act === 'signed_rival') {
      if (a.alumniRivalUntil != null && abs >= a.alumniRivalUntil) {
        a.alumniActivity = 'free_agent';
        a.alumniActivitySince = abs;
        a.alumniRivalLabel = undefined;
        a.alumniRivalUntil = undefined;
      }
    } else if (act === 'hiatus') {
      const recoverChance = clamp(0.045 + (a.happiness - 40) / 900 + (a.age < 40 ? 0.02 : 0), 0.015, 0.22);
      if (weeksInState >= 10 && rng.chance(recoverChance)) {
        a.alumniActivity = a.fame >= 40 ? 'independent' : 'free_agent';
        a.alumniActivitySince = abs;
      } else if (weeksInState >= 26 && a.age >= 52 && a.fame < 20 && rng.chance(0.02)) {
        retireAlumni(a, abs);
        syncAlumniStatus(s, a);
        continue;
      }
    } else {
      // 年长且过气：自然淡出/退休
      if (weeksInState >= 26 && a.age >= 52 && a.fame < 20 && rng.chance(a.alumniActivity === 'independent' ? 0.015 : 0.025)) {
        retireAlumni(a, abs);
        syncAlumniStatus(s, a);
        continue;
      }
      // 自由身 -> 独立发展（自建工作室/独立厂牌，仍可回签）
      if (a.alumniActivity === 'free_agent' && weeksSinceLeft >= 26 && weeksInState >= 6 && rng.chance(0.04)) {
        a.alumniActivity = 'independent';
        a.alumniActivitySince = abs;
      }
      // 独立发展但声势下滑 -> 休整
      if (a.alumniActivity === 'independent' && weeksInState >= 26 && a.fame < 32 && a.happiness < 46 && rng.chance(0.02)) {
        a.alumniActivity = 'hiatus';
        a.alumniActivitySince = abs;
      }
    }

    // 对手厂牌挖人：给玩家留出至少 16 周的窗口；越红越容易被签走；爆红期更容易被巨头抢签
    const curAct = a.alumniActivity!;
    if (curAct !== 'signed_rival' && curAct !== 'hiatus' && weeksSinceLeft >= ALUMNI_RIVAL_POACH_AFTER_WEEKS && weeksInState >= 4) {
      const hotF = clamp(a.fame / 100, 0, 1);
      const chance = (curAct === 'independent' ? 0.006 + hotF * 0.015 : 0.003 + hotF * 0.010) + (hot ? 0.012 : 0);
      if (rng.chance(chance)) {
        const labels = s.rivals?.labels ?? [];
        const label = labels.length ? labels[Math.floor(rng.next() * labels.length)] : null;
        a.alumniActivity = 'signed_rival';
        a.alumniActivitySince = abs;
        a.alumniRivalLabel = label?.name ?? '独立音乐集团';
        a.alumniRivalUntil = abs + rng.int(52, 104);
      }
    }

    // 离队期间生涯大起大落：可能突然爆红/翻红，也可能过气/糊掉（不是离队时什么样回来就什么样）
    const actNow = a.alumniActivity!;
    if (!hot && actNow !== 'retired' && weeksSinceLeft >= 4 && (a.alumniHotUntilAbsWeek == null || a.alumniHotUntilAbsWeek < abs)) {
      const active = actNow === 'independent' || actNow === 'signed_rival' || actNow === 'free_agent' || actNow === 'hiatus';
      if (active) {
        // 爆红 / 翻红（独立发歌、对手力捧、旧作翻红、音乐节出圈）
        let breakoutChance = actNow === 'independent' ? 0.0075 : actNow === 'signed_rival' ? 0.0065 : actNow === 'free_agent' ? 0.0035 : 0.0015;
        const ageMod = a.age <= 32 ? 1.25 : a.age >= 45 ? 0.55 : 1;
        const talent = clamp(0.80 + ((a.growth ?? 50) + Math.max(a.stats?.writing ?? 50, a.stats?.charm ?? 50)) / 500, 0.8, 1.28);
        breakoutChance *= ageMod * talent;
        if (rng.chance(breakoutChance)) {
          triggerAlumniBreakout(a, abs, rng);
        } else {
          // 过气 / 糊了
          let flopChance = actNow === 'free_agent' ? 0.0040 : actNow === 'independent' ? 0.0045 : actNow === 'signed_rival' ? 0.0030 : 0.0060;
          if (weeksSinceLeft < 26) flopChance *= 0.35;
          if (a.fame < 35) flopChance *= 0.70;
          if (a.age >= 40) flopChance *= 1.35;
          if (rng.chance(flopChance)) triggerAlumniFlop(a, abs, rng);
        }
      }
    }

    syncAlumniStatus(s, a);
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
  statusLabel: string;
  statusIcon: string;
  hot: boolean;
  hotWeeksLeft: number;
  lastEvent?: 'breakout' | 'flop';
  lastEventNote?: string;
  lastEventWeeksAgo?: number;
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
  const hotWeeksLeft = Math.max(0, (a.alumniHotUntilAbsWeek ?? 0) - abs);
  const hot = hotWeeksLeft > 0;
  const st = statusOf(a);
  const extra = {
    statusLabel: st.label, statusIcon: st.icon, hot, hotWeeksLeft,
    lastEvent: a.alumniLastEvent, lastEventNote: a.alumniLastEventNote,
    lastEventWeeksAgo: a.alumniLastEventAbsWeek != null ? Math.max(0, abs - a.alumniLastEventAbsWeek) : undefined,
  };
  if (activity === 'retired') {
    return { activity, icon: '🕊️', label: '已隐退', tone: 'muted', desc: '已正式告别舞台（Farewell 巡演或自然退休），不再复出，也无法回签。', weeksSinceLeft, weeksInState, rivalWeeksLeft, ...extra };
  }
  if (activity === 'signed_rival') {
    const w = Math.max(0, Math.ceil(rivalWeeksLeft / 52));
    return { activity, icon: '🏢', label: `已签约 ${a.alumniRivalLabel ?? '对手厂牌'}`, tone: 'bad', desc: `目前与对手厂牌「${a.alumniRivalLabel ?? '对手厂牌'}」签约，合约还剩 ${rivalWeeksLeft} 周（约 ${w} 年）；期内无法回签。${hot ? 'TA 正处在爆红期，合约到期后回签代价会明显上涨。' : ''}`, weeksSinceLeft, weeksInState, rivalWeeksLeft, ...extra };
  }
  if (activity === 'hiatus') {
    return { activity, icon: '🌙', label: '休整中', tone: 'gold', desc: '暂时休息、调整状态，暂不接受回签；恢复活跃（自由身/独立发展）后可以谈回签。', weeksSinceLeft, weeksInState, rivalWeeksLeft, ...extra };
  }
  if (activity === 'independent') {
    return { activity, icon: '🎸', label: '独立发展', tone: 'good', desc: `离开后成立个人工作室 / 独立厂牌，自资发歌与巡演；仍可回签，但随时可能被对手厂牌挖走。${hot ? '当前正处爆红/翻红热度期，身价上涨。' : '若长期没有热作也会逐渐过气。'}`, weeksSinceLeft, weeksInState, rivalWeeksLeft, ...extra };
  }
  return { activity, icon: '🕊️', label: '自由身', tone: 'info', desc: `离开后暂未签约新东家，正在观望机会；冷却期（离队满 12 周）后可回签，但对手厂牌也可能来挖人。${hot ? '当前正处爆红/翻红热度期，身价上涨。' : '长期没有作品也会逐渐过气。'}`, weeksSinceLeft, weeksInState, rivalWeeksLeft, ...extra };
}

export interface AlumniResignCheck {
  can: boolean; // 所有条件（含现金）满足，可立即回签
  careerOk: boolean; // 仅身份/关系/阵容条件（不含现金）
  reasons: string[]; // 全部阻碍（含现金不足）
  blockers: string[]; // 身份/关系/阵容/冷却阻碍（不含现金）
  cashShort: number; // 还差多少预付金
  advance: number; // 回签需支付的预付金
  offer: ContractOffer; // 系统拟定的回签合同（沿用原合约类型，按当前身价/粉丝/关系重算）
  years: number;
  albums: number;
  royalty: number;
  weeksSinceLeft: number;
  cooldownLeft: number;
  rivalWeeksLeft: number;
  activity: AlumniActivity;
}

/** 离开艺人回签评估（UI 实时显示 + 动作层校验共用；报价按当前实时状态计算，不按离队时快照） */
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
