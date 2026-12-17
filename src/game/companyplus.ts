/* 公司深化：外包代工制造与体量议价、美国偶像式选秀、并购整合/尽调辅助 */
import type { Artist, AvatarLook, GameState, GenreId, ScoutCandidate } from './types';
import { clamp, type Rng } from './rng';
import { dollarScale } from './eras';
import { GENRES, availableGenres } from './genres';
import { genBandName, genPersonName } from './names';
import { randomLook } from './avatar';
import { news } from './releases';
import { roleStaff } from './roles';

/* ------------------------------- 外包代工制造 + 体量议价 ------------------------------- */

export interface MfgLevelDef {
  level: number; name: string; unitCostMult: number; setupBase: number; upgradeCostBase: number; minUnits: number; desc: string;
}

export const MFG_LEVELS: MfgLevelDef[] = [
  { level: 0, name: '独立小作坊', unitCostMult: 1.0, setupBase: 650, upgradeCostBase: 18000, minUnits: 0, desc: '零散外包压片：没有议价能力，单价最高、开机费最贵。' },
  { level: 1, name: '小型压片厂协议', unitCostMult: 0.94, setupBase: 520, upgradeCostBase: 70000, minUnits: 0, desc: '签下长期代工协议：单价 -6%、开机费降低。' },
  { level: 2, name: '区域代工厂长约', unitCostMult: 0.88, setupBase: 430, upgradeCostBase: 200000, minUnits: 200000, desc: '区域代工厂长约：单价 -12%，优先排产。' },
  { level: 3, name: '全国代工协议', unitCostMult: 0.83, setupBase: 360, upgradeCostBase: 600000, minUnits: 1000000, desc: '全国性代工网络：单价 -17%，多厂调度。' },
  { level: 4, name: '自有产线 / 战略合作', unitCostMult: 0.78, setupBase: 290, upgradeCostBase: 1600000, minUnits: 3500000, desc: '自有压片产线与战略合作：单价 -22%，开机费大减。' },
  { level: 5, name: '全球供应链巨头', unitCostMult: 0.73, setupBase: 230, upgradeCostBase: 4500000, minUnits: 9000000, desc: '全球供应链巨头：单价 -27%、开机费最低，黑胶/彩胶/礼盒多品类通吃。' },
];

export function mfgDef(s: GameState): MfgLevelDef {
  return MFG_LEVELS[clamp(Math.round(s.mfgLevel ?? 0), 0, MFG_LEVELS.length - 1)];
}

/** 实际代工单价倍率（体量等级 × 供应链总监星级加成） */
export function mfgUnitCostMult(s: GameState): number {
  const supply = roleStaff(s, 'supply');
  return mfgDef(s).unitCostMult * (1 - (supply?.skill ?? 0) * 0.015);
}

/** 每张作品开机/排产固定费用（按体量等级下降） */
export function mfgSetupFee(s: GameState): number {
  return Math.round(mfgDef(s).setupBase * dollarScale(s.date.year));
}

export function upgradeManufacturing(d: GameState): { ok: boolean; error?: string; message?: string } {
  const cur = mfgDef(d);
  const next = MFG_LEVELS[cur.level + 1];
  if (!next) return { ok: false, error: '已经是最高体量等级（全球供应链巨头）' };
  if ((d.label.totalUnits ?? 0) < next.minUnits) return { ok: false, error: `累计销量不足：升级「${next.name}」需要公司历史累计销量达到 ${next.minUnits.toLocaleString()} 张（当前 ${Math.floor(d.label.totalUnits ?? 0).toLocaleString()}）` };
  const cost = Math.round(next.upgradeCostBase * dollarScale(d.date.year));
  if (d.label.cash < cost) return { ok: false, error: `现金不足：升级需要 $${cost.toLocaleString()}` };
  d.label.cash -= cost; d.label.totalCosts += cost;
  d.mfgLevel = next.level;
  news(d, `🏭 公司制造外包升级：${next.name}`, 'money', `投入 $${cost.toLocaleString()} 签下新的代工协议：实体代工单价倍率降至 ×${next.unitCostMult}（当前实际 ×${mfgUnitCostMult(d).toFixed(3)}），每张作品开机费降至 $${mfgSetupFee(d).toLocaleString()}。${next.desc}`, 'player', '🏭');
  return { ok: true, message: `制造外包已升级为「${next.name}」：代工单价 ×${next.unitCostMult}、开机费 $${mfgSetupFee(d).toLocaleString()}。` };
}

/** 每周制造事件（小概率）：产能波动带来额外成本或返利，纯叙事 + 轻微现金影响 */
export function processManufacturing(s: GameState, rng: Rng): void {
  if (rng.chance(0.025)) {
    const lv = mfgDef(s);
    const scale = dollarScale(s.date.year);
    if (rng.chance(0.5)) {
      const extra = Math.round((1200 + lv.level * 400) * scale);
      s.label.cash -= extra; s.label.totalCosts += extra;
      news(s, `🏭 代工厂排产延误：黑胶/CD 交期延长`, 'info', `合作代工厂${lv.level >= 3 ? '旺季爆仓' : '小厂人手紧张'}，本批实体追加加急费 $${extra.toLocaleString()}。提升制造体量等级（公司 → 制造外包）可降低此类风险与成本。`, 'player', '🏭');
    } else {
      const rebate = Math.round((800 + lv.level * 600) * scale);
      s.label.cash += rebate; s.label.totalRevenue += rebate;
      news(s, `🏭 代工厂产能空闲返利`, 'money', `合作代工厂本季产能空闲，按长约返还开机费差价 $${rebate.toLocaleString()}。`, 'player', '🏭');
    }
  }
}

/* ------------------------------- 美国偶像式选秀 ------------------------------- */

export interface IdolContestant {
  id: string; name: string; genre: GenreId; look: AvatarLook;
  talent: number; charisma: number; buzz: number; fanVotes: number; eliminated: boolean; weekEliminated?: number;
}

export interface IdolShowState {
  season: number; stage: 'auditions' | 'hollywood' | 'live' | 'finale'; week: number; totalWeeks: number;
  contestants: IdolContestant[]; investment: number; weeklyCost: number; budgetLevel: number; winnerId?: string;
}

export interface IdolShowHistory { season: number; year: number; winner: string; runnerUp: string; genre: GenreId; peakBuzz: number; }

export interface IdolGraduate {
  id: string; name: string; season: number; rank: 1 | 2; genre: GenreId; look: AvatarLook;
  talent: number; charisma: number; buzz: number; fans: number; diehardFans: number;
  trainingWeeks: number; courses: { vocal: number; dance: number; image: number; variety: number };
  createdAtAbsWeek: number; signedIntoScoutAt?: number; debutReady: boolean;
}

export const IDOL_TRAINING: { id: 'vocal' | 'dance' | 'image' | 'variety'; name: string; icon: string; costBase: number; desc: string }[] = [
  { id: 'vocal', name: '声乐特训', icon: '🎤', costBase: 3500, desc: '唱功天赋 +3~5（上限 98）；同一课程上得越多边际收益越低。' },
  { id: 'dance', name: '舞蹈与舞台', icon: '💃', costBase: 3000, desc: '舞台表现与魅力 +3~5。' },
  { id: 'image', name: '形象包装', icon: '✨', costBase: 2500, desc: '魅力 +2~4、话题度 +4。' },
  { id: 'variety', name: '综艺感训练', icon: '🎬', costBase: 2000, desc: '话题度 +6、魅力 +1，适合走综艺/主持路线。' },
];

export interface IdolShowStore { active: IdolShowState | null; history: IdolShowHistory[]; graduates?: IdolGraduate[]; cooldownUntilAbsWeek: number; nextSeason: number; }

export const IDOL_BUDGETS = [
  { level: 1, name: '地方海选级', upfrontBase: 25000, weeklyBase: 5000, contestants: 9, quality: 0, desc: '小型海选 + 本地电视转播：成本低，选手上限一般。' },
  { level: 2, name: '全国直播级', upfrontBase: 70000, weeklyBase: 14000, contestants: 11, quality: 8, desc: '全国海选 + 每周直播：选手质量与话题度更高，淘汰赛更有戏剧性。' },
  { level: 3, name: '超级碗级大制作', upfrontBase: 200000, weeklyBase: 36000, contestants: 12, quality: 15, desc: '顶级导师、全美直播与大制作舞台：冠军自带话题，但每周烧钱。' },
];

function ensureIdol(s: GameState): IdolShowStore {
  if (!s.idolShow) s.idolShow = { active: null, history: [], cooldownUntilAbsWeek: 0, nextSeason: 1 };
  return s.idolShow;
}

export function idolStore(s: GameState): IdolShowStore { return ensureIdol(s); }

export function startIdolShow(d: GameState, rng: Rng, budgetLevel: number): { ok: boolean; error?: string; message?: string } {
  const st = ensureIdol(d);
  if (st.active) return { ok: false, error: '本季选秀正在进行中' };
  if (d.date.absWeek < st.cooldownUntilAbsWeek) return { ok: false, error: `选秀休赛期（还需 ${st.cooldownUntilAbsWeek - d.date.absWeek} 周）` };
  const def = IDOL_BUDGETS[clamp(Math.round(budgetLevel), 1, 3) - 1];
  const scale = dollarScale(d.date.year);
  const upfront = Math.round(def.upfrontBase * scale);
  if (d.label.cash < upfront) return { ok: false, error: `现金不足：举办「${def.name}」需要先期投入 $${upfront.toLocaleString()}` };
  d.label.cash -= upfront; d.label.totalCosts += upfront;
  const ar = roleStaff(d, 'ar');
  const arBonus = (ar?.skill ?? 0) * 3.5;
  const used = new Set<string>();
  const contestants: IdolContestant[] = [];
  for (let i = 0; i < def.contestants; i++) {
    const _gp = availableGenres(d.date.year);
    const g = rng.pick(_gp.length ? _gp : GENRES);
    const zhName = rng.chance(0.4);
    let name = !zhName && rng.chance(0.35) ? genBandName(rng, 'en') : genPersonName(rng, zhName ? 'zh' : 'en', 'any');
    let guard = 0; while (used.has(name) && guard++ < 10) name = genPersonName(rng, zhName ? 'zh' : 'en', 'any');
    used.add(name);
    contestants.push({
      id: `idol${d.seq++}`, name, genre: g.id, look: randomLook(rng),
      talent: Math.round(clamp(rng.gauss() * 14 + 58 + def.quality + arBonus, 25, 98)),
      charisma: Math.round(clamp(rng.gauss() * 14 + 56 + def.quality * 0.8 + arBonus * 0.6, 20, 98)),
      buzz: Math.round(clamp(28 + def.level * 7 + rng.range(-8, 10), 15, 70)),
      fanVotes: 0, eliminated: false,
    });
  }
  st.active = {
    season: st.nextSeason, stage: 'auditions', week: 0, totalWeeks: 8, contestants, investment: upfront, weeklyCost: Math.round(def.weeklyBase * scale), budgetLevel: def.level,
  };
  st.nextSeason += 1;
  news(d, `🎤 ${d.label.name} 举办第 ${st.active.season} 季选秀《${def.name}》`, 'good', `先期投入 $${upfront.toLocaleString()}，每週制作播出成本 $${st.active.weeklyCost.toLocaleString()}；${contestants.length} 位选手从海选中脱颖而出（${contestants.slice(0, 4).map((c) => c.name).join('、')} 等）。赛程 8 周：海选 → 好莱坞周 → 直播淘汰赛 → 总决赛；冠军与亚军将以「选秀红人」身份进入星探池，可用较低预付金签下。${ar ? ` A&R/选秀总监 ${ar.name} 坐镇评委席（选手天赋与魅力 +${Math.round(arBonus)}）。` : ''}`, 'player', '🎤');
  return { ok: true, message: `第 ${st.active.season} 季选秀已启动！${contestants.length} 位选手、8 周赛程，冠军将进入星探池等你签约。` };
}

export function processIdolShow(s: GameState, rng: Rng): void {
  const st = s.idolShow;
  const show = st?.active;
  if (!st || !show) return;
  const year = s.date.year;
  // 每周播出成本
  s.label.cash -= show.weeklyCost; s.label.totalCosts += show.weeklyCost; show.investment += show.weeklyCost;
  show.week += 1;
  const alive = show.contestants.filter((c) => !c.eliminated);
  // 人气滚动
  for (const c of alive) {
    c.fanVotes += Math.round((c.talent * 0.55 + c.charisma * 0.65) * (1 + show.budgetLevel * 0.22) * rng.range(0.7, 1.35) * 12);
    c.buzz = clamp(c.buzz + (c.fanVotes > alive.reduce((t, x) => t + x.fanVotes, 0) / Math.max(1, alive.length) ? 3.5 : -1.2) + rng.range(-3, 5), 5, 99);
  }
  // 阶段推进
  if (show.week <= 2) show.stage = 'auditions';
  else if (show.week <= 4) show.stage = 'hollywood';
  else if (show.week < show.totalWeeks) show.stage = 'live';
  else show.stage = 'finale';

  if (show.week >= 3 && show.week < show.totalWeeks) {
    // 每周淘汰垫底选手（保留至少 2 人进入决赛）
    const rounds = show.week >= 6 ? 2 : 1;
    for (let r = 0; r < rounds; r++) {
      const pool = show.contestants.filter((c) => !c.eliminated);
      if (pool.length <= 2) break;
      // 综合票数 = fanVotes + 天赋魅力权重 × 节目组保送（话题）
      const score = (c: IdolContestant) => c.fanVotes + (c.talent * 0.6 + c.charisma * 0.5 + c.buzz * 0.4) * 40;
      pool.sort((a, b) => score(a) - score(b));
      const out = pool[0];
      out.eliminated = true; out.weekEliminated = show.week;
    }
    const remaining = show.contestants.filter((c) => !c.eliminated).sort((a, b) => b.fanVotes - a.fanVotes);
    const out = show.contestants.filter((c) => c.weekEliminated === show.week).map((c) => c.name);
    news(s, `📺 第 ${show.season} 季选秀第 ${show.week} 周（${show.stage === 'hollywood' ? '好莱坞周' : '直播淘汰赛'}）`, 'info', `${out.length ? `本周淘汰：${out.join('、')}；` : ''}目前领跑：${remaining.slice(0, 3).map((c) => `${c.name}（${Math.round(c.fanVotes / 1000)}k 票 · 热度 ${Math.round(c.buzz)}）`).join('、')}。`, 'player', '📺');
  }

  if (show.week >= show.totalWeeks) {
    // 总决赛：冠军 + 亚军
    const finalists = show.contestants.filter((c) => !c.eliminated).sort((a, b) => (b.fanVotes + b.talent * 16 + b.charisma * 14 + b.buzz * 10) - (a.fanVotes + a.talent * 16 + a.charisma * 14 + a.buzz * 10));
    const winner = finalists[0];
    const runnerUp = finalists[1] ?? finalists[0];
    const peakBuzz = Math.max(...show.contestants.map((c) => c.buzz));
    st.history.push({ season: show.season, year, winner: winner.name, runnerUp: runnerUp?.name ?? '—', genre: winner.genre, peakBuzz: Math.round(peakBuzz) });
    if (st.history.length > 20) st.history.shift();
    // 冠军与亚军进入星探池（选秀红人，低预付金高话题）
    const scale = dollarScale(year);
    const template = s.scoutPool[0];
    const addCandidate = (c: IdolContestant, isWinner: boolean) => {
      if (!template) return;
      const clone: ScoutCandidate = JSON.parse(JSON.stringify(template));
      clone.id = `scout${s.seq++}`;
      clone.tier = isWinner ? '选秀冠军' : '选秀亚军';
      clone.tierDesc = isWinner ? `第 ${show.season} 季选秀总冠军 · 自带粉丝盘与话题度` : `第 ${show.season} 季选秀亚军 · 人气选手`;
      clone.scoutNote = `选秀节目《${IDOL_BUDGETS[show.budgetLevel - 1].name}》第 ${show.season} 季${isWinner ? '冠军' : '亚军'}：天赋 ${c.talent} / 魅力 ${c.charisma}，节目热度 ${Math.round(c.buzz)}。`;
      clone.addedAbsWeek = s.date.absWeek; clone.expiresAbsWeek = s.date.absWeek + 26;
      clone.artist = {
        ...clone.artist, id: `idolart${s.seq++}`, name: c.name, genre: c.genre, kind: 'solo', age: 19, members: [],
        look: c.look, fame: isWinner ? 16 : 11, buzz: clamp(c.buzz, 30, 90) as number, fans: isWinner ? 60000 : 28000, diehardFans: isWinner ? 8000 : 3200,
        stats: { ...clone.artist.stats, vocal: clamp(c.talent, 20, 95), stage: clamp((c.charisma + c.talent) / 2, 20, 95), charm: clamp(c.charisma, 20, 95) },
        publicRep: 58, fandomRep: 56, energy: 90, stress: 20, happiness: 75, loyalty: 55,
      } as Artist;
      clone.demands = { advance: Math.round((isWinner ? 9000 : 5000) * scale), royalty: isWinner ? 0.16 : 0.13, years: 4 };
      s.scoutPool.push(clone);
    };
    addCandidate(winner, true); if (runnerUp && runnerUp !== winner) addCandidate(runnerUp, false);
    // 选秀练习生养成：冠军与亚军进入练习生池，可继续上课训练并随时送入星探名单
    if (!st.graduates) st.graduates = [];
    const mkGrad = (c: IdolContestant, rank: 1 | 2): IdolGraduate => ({
      id: `grad${s.seq++}`, name: c.name, season: show.season, rank, genre: c.genre, look: c.look,
      talent: c.talent, charisma: c.charisma, buzz: c.buzz, fans: rank === 1 ? 70000 : 30000, diehardFans: rank === 1 ? 9000 : 4000,
      trainingWeeks: 0, courses: { vocal: 0, dance: 0, image: 0, variety: 0 }, createdAtAbsWeek: s.date.absWeek, signedIntoScoutAt: s.date.absWeek, debutReady: false,
    });
    st.graduates.push(mkGrad(winner, 1));
    if (runnerUp && runnerUp !== winner) st.graduates.push(mkGrad(runnerUp, 2));
    if (st.graduates.length > 12) st.graduates = st.graduates.slice(-12);

    if (s.scoutPool.length > 9) s.scoutPool = s.scoutPool.slice(-9);
    s.label.fame = clamp(s.label.fame + 1.5 + show.budgetLevel * 0.6, 0, 100);
    for (const a of s.artists) a.buzz = clamp((a.buzz ?? 25) + 1.2, 0, 100);
    news(s, `🏆 第 ${show.season} 季选秀总决赛：${winner.name} 夺冠！`, 'good', `冠军 ${winner.name}（${GENRES.find((g) => g.id === winner.genre)?.name ?? winner.genre} · 天赋 ${winner.talent} / 魅力 ${winner.charisma}）与亚军 ${runnerUp?.name ?? '—'} 已进入星探池：签约预付金远低于同等潜力的普通新人，且自带节目热度与粉丝盘。本季总投入 $${show.investment.toLocaleString()}。`, 'player', '🏆');
    st.active = null;
    st.cooldownUntilAbsWeek = s.date.absWeek + 26;
  }
}



/* ------------------------------- 选秀练习生后续养成 ------------------------------- */

export function trainIdolGraduate(d: GameState, rng: Rng, gradId: string, kind: 'vocal' | 'dance' | 'image' | 'variety'): { ok: boolean; error?: string; message?: string } {
  const st = ensureIdol(d);
  const grad = (st.graduates ?? []).find((g) => g.id === gradId);
  if (!grad) return { ok: false, error: '找不到这位选秀练习生' };
  const def = IDOL_TRAINING.find((x) => x.id === kind);
  if (!def) return { ok: false, error: '未知的训练课程' };
  const totalCourses = grad.courses.vocal + grad.courses.dance + grad.courses.image + grad.courses.variety;
  if (totalCourses >= 14) return { ok: false, error: '训练课时已满（14 节），可以正式出道了' };
  const scale = dollarScale(d.date.year);
  const cost = Math.round(def.costBase * scale * (1 + totalCourses * 0.12));
  if (d.label.cash < cost) return { ok: false, error: `现金不足：${def.name} 需要 $${cost.toLocaleString()}` };
  d.label.cash -= cost; d.label.totalCosts += cost;
  const used = grad.courses[kind];
  const dim = Math.max(0.35, 1 - used * 0.18);
  const roll = (base: number) => Math.round(base * dim * rng.range(0.85, 1.15));
  let parts: string[] = [];
  if (kind === 'vocal') { const g = Math.max(1, roll(4.5)); grad.talent = Math.min(98, grad.talent + g); parts.push(`天赋/唱功 +${g}`); grad.charisma = Math.min(98, grad.charisma + 1); }
  else if (kind === 'dance') { const g = Math.max(1, roll(4.5)); grad.charisma = Math.min(98, grad.charisma + g); grad.talent = Math.min(98, grad.talent + 1); parts.push(`舞台/魅力 +${g}`); }
  else if (kind === 'image') { const g = Math.max(1, roll(3.5)); grad.charisma = Math.min(98, grad.charisma + g); grad.buzz = Math.min(99, grad.buzz + 4); parts.push(`魅力 +${g}、话题度 +4`); }
  else { grad.buzz = Math.min(99, grad.buzz + 6); grad.charisma = Math.min(98, grad.charisma + 1); parts.push('话题度 +6、魅力 +1'); }
  grad.courses[kind] += 1; grad.trainingWeeks += 1;
  grad.fans = Math.round(grad.fans * 1.03); grad.diehardFans = Math.round(grad.diehardFans * 1.025);
  if (grad.trainingWeeks >= 3 && (grad.talent + grad.charisma) / 2 >= 72) grad.debutReady = true;
  grad.signedIntoScoutAt = undefined; // 训练后需要重新送入星探名单
  news(d, `🎓 选秀练习生 ${grad.name} 完成「${def.name}」`, 'info', `第 ${grad.season} 季${grad.rank === 1 ? '冠军' : '亚军'} ${grad.name} 在练习生养成中上了第 ${grad.trainingWeeks} 节课（$${cost.toLocaleString()}）：${parts.join('、')}；当前天赋 ${grad.talent} / 魅力 ${grad.charisma} / 话题 ${Math.round(grad.buzz)}，粉丝 ${Math.round(grad.fans).toLocaleString()}${grad.debutReady ? '；✅ 已达出道标准，可送入星探名单签约出道！' : '；继续训练或直接送入星探名单。'}`, 'player', def.icon);
  return { ok: true, message: `${grad.name} 完成${def.name}：${parts.join('、')}。累计训练 ${grad.trainingWeeks} 周${grad.debutReady ? '（已达出道标准）' : ''}，可送入星探名单签约。` };
}

/** 把练习生送入星探名单：按当前训练后的属性生成/刷新候选人 */
export function sendGraduateToScout(d: GameState, gradId: string): { ok: boolean; error?: string; message?: string } {
  const st = ensureIdol(d);
  const grad = (st.graduates ?? []).find((g) => g.id === gradId);
  if (!grad) return { ok: false, error: '找不到这位选秀练习生' };
  const tpl = d.scoutPool[0];
  if (!tpl) return { ok: false, error: '星探名单为空，无法生成候选人模板（请先刷新星探名单）' };
  // 名单里已有同名候选人则移除旧的，用最新数据替换
  d.scoutPool = d.scoutPool.filter((c) => c.artist.name !== grad.name || !String(c.id).startsWith('grad'));
  if (d.scoutPool.length >= 8) return { ok: false, error: '星探名单已满（最多 8 位），请先签约或刷新名单' };
  const scale = dollarScale(d.date.year);
  const clone: ScoutCandidate = JSON.parse(JSON.stringify(tpl));
  clone.id = `grad${d.seq++}`;
  clone.tier = grad.rank === 1 ? '选秀冠军' : '选秀亚军';
  clone.tierDesc = `第 ${grad.season} 季选秀${grad.rank === 1 ? '总冠军' : '亚军'} · 练习生养成 ${grad.trainingWeeks} 周${grad.debutReady ? ' · 已具备出道实力' : ''}`;
  clone.scoutNote = `选秀练习生 ${grad.name}：天赋 ${grad.talent} / 魅力 ${grad.charisma}，节目热度 ${Math.round(grad.buzz)}，粉丝 ${Math.round(grad.fans).toLocaleString()}（死忠 ${Math.round(grad.diehardFans).toLocaleString()}），受训 ${grad.trainingWeeks} 周${grad.debutReady ? '，随时可以出道' : '，仍有成长空间'}。`;
  clone.addedAbsWeek = d.date.absWeek; clone.expiresAbsWeek = d.date.absWeek + 26;
  clone.artist = {
    ...clone.artist, id: `gradart${d.seq++}`, name: grad.name, genre: grad.genre, kind: 'solo', age: 19 + Math.floor(grad.trainingWeeks / 4), members: [],
    look: grad.look, fame: grad.rank === 1 ? 18 : 12, buzz: clamp(grad.buzz, 30, 95), fans: grad.fans, diehardFans: grad.diehardFans,
    stats: { ...clone.artist.stats, vocal: clamp(grad.talent, 20, 97), stage: clamp((grad.charisma + grad.talent) / 2, 20, 97), charm: clamp(grad.charisma, 20, 97) },
    publicRep: 58, fandomRep: 56, energy: 90, stress: 20, happiness: 75, loyalty: 55,
  } as Artist;
  clone.demands = { advance: Math.round((grad.rank === 1 ? 9000 : 5000) * scale * (1 + grad.trainingWeeks * 0.12)), royalty: grad.rank === 1 ? 0.16 : 0.13, years: 4 };
  d.scoutPool.push(clone);
  grad.signedIntoScoutAt = d.date.absWeek;
  news(d, `🌟 选秀练习生 ${grad.name} 进入星探名单`, 'good', `经过 ${grad.trainingWeeks} 周养成（天赋 ${grad.talent} / 魅力 ${grad.charisma} / 话题 ${Math.round(grad.buzz)}），${grad.name} 已进入星探名单，可立即谈判签约出道。`, 'player', '🌟');
  return { ok: true, message: `${grad.name} 已进入星探名单：天赋 ${grad.talent} / 魅力 ${grad.charisma} / 话题 ${Math.round(grad.buzz)}，预付金需求 $${clone.demands.advance.toLocaleString()}。` };
}
