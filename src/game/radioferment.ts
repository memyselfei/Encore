/* r71：电台与流媒体「发酵」机制 + Callout 听众测试 + 旋转档位 + Recurrent 规则（纯函数单一事实来源）。
 * 行业依据：
 *  - 电台旋转档位（Mediabase 式）：Power / Heavy / Medium / Light / Recurrent；顶级流行大台 Power 每周可达 60–90 次，Light 约 5–24 次。
 *  - Callout 听众测试：Favorite（最爱）/ Positive（喜欢）/ Negative（不喜欢）/ Burn（听腻，too much）；Net Positive = Positive − Negative；
 *    节目总监据此决定加播、升 Power 或降温；重复曝光过多会抬高 Burn（Coleman Insights / Mediabase Callout Research）。
 *  - Recurrent 规则（Mediabase）：在播歌曲播放下滑连续 3 周且跌到档位门槛以下 → 转入 Recurrent（仍低频播放、不占 Current 轮换）。
 *  - 电台/流媒体发酵：真实热单并非全是首周爆发——持续数周累积加播、转播与听众熟悉度（radar/叙事/巡演/短视频扩散）可把中游单曲养成慢热热单；
 *    流媒体收藏率、周环比留存、编辑歌单与短视频二次传播共同推动算法长尾（Discover Weekly 等），并在发酵成熟时反哺电台加播。
 */
import { clamp } from './rng';
import type { EditorialTier } from './types';

/* ---------------------------------- 旋转档位 ---------------------------------- */

export type SpinTier = 'none' | 'light' | 'medium' | 'heavy' | 'power' | 'recurrent';

export const SPIN_TIER_LABELS: Record<SpinTier, string> = {
  none: '未在播', light: 'Light 轻度', medium: 'Medium 中度', heavy: 'Heavy 重度', power: 'Power 强力', recurrent: 'Recurrent 回放',
};

export const SPIN_TIER_DESC: Record<SpinTier, string> = {
  none: '未在播',
  light: 'Light Rotation：约 5–24 次/周，新加播单曲的试水档位',
  medium: 'Medium Rotation：约 24–42 次/周，节目单常规轮换',
  heavy: 'Heavy Rotation：约 42–60 次/周，高曝光主力',
  power: 'Power Rotation：约 60–90 次/周，Top 40 大台的全天高频循环',
  recurrent: 'Recurrent：下榜后的低频常青回放（约 6–18 次/周）',
};

/** 按每周播放次数判定旋转档位（Recurrent 优先） */
export function spinTierOf(spins: number, recurrent = false): SpinTier {
  if (recurrent) return 'recurrent';
  const s = Number.isFinite(spins) ? Math.max(0, spins) : 0;
  if (s >= 60) return 'power';
  if (s >= 42) return 'heavy';
  if (s >= 24) return 'medium';
  if (s > 0) return 'light';
  return 'none';
}

/** 各档位电台的周播放上限（现实大台 Power ≈ 90 次/周，校园/小台更低） */
export const STATION_MAX_SPINS: Record<'flagship' | 'major' | 'regional' | 'college' | 'niche', number> = {
  flagship: 90, major: 78, regional: 58, college: 42, niche: 36,
};

/** 在播台本周播放上限：Power（status 3）为满额；普通加播（status 2）约 58% */
export function stationSpinCap(tier: keyof typeof STATION_MAX_SPINS, status: number): number {
  const max = STATION_MAX_SPINS[tier] ?? 58;
  return Math.max(1, Math.round(status === 3 ? max : status === 2 ? max * 0.58 : max * 0.22));
}

/** Recurrent 单台每周播放（约 6–18 次，按电台档位） */
export function recurrentSpinsFor(tier: keyof typeof STATION_MAX_SPINS, rand: number): number {
  const base = tier === 'flagship' ? 12 : tier === 'major' ? 10 : tier === 'regional' ? 8 : 6;
  const r = Number.isFinite(rand) ? clamp(rand, 0, 1) : 0.5;
  return Math.max(4, Math.round(base + r * 6));
}

/* ---------------------------------- Recurrent 规则 ---------------------------------- */

export const RECURRENT_MIN_WEEKS = 20;
export const RECURRENT_DOWN_WEEKS = 3;

/** 电台级 Recurrent 判定（Mediabase 式近似）：在播满 20 周 + 连续 3 周播放下滑 + 跌破自身峰值 60% → 转 Recurrent */
export function shouldMoveToRecurrent(perf: { weeksOn?: number; downWeeks?: number; recurrent?: boolean; spins?: number; peakSpins?: number }): boolean {
  if (perf.recurrent) return false;
  const weeksOn = Number.isFinite(perf.weeksOn) ? (perf.weeksOn as number) : 0;
  const down = Number.isFinite(perf.downWeeks) ? (perf.downWeeks as number) : 0;
  const spins = Number.isFinite(perf.spins) ? (perf.spins as number) : 0;
  const peak = Number.isFinite(perf.peakSpins) ? (perf.peakSpins as number) : 0;
  if (weeksOn < RECURRENT_MIN_WEEKS || down < RECURRENT_DOWN_WEEKS) return false;
  return spins <= Math.max(8, peak * 0.6);
}

/** Recurrent 台何时彻底停播（转入「已降温」）：momentum 极低 / Callout 崩盘 / 封杀 */
export function shouldDropRecurrent(momentum: number, calloutScore: number | null | undefined): boolean {
  if (!Number.isFinite(momentum)) return false;
  if (momentum < 0.06) return true;
  return calloutScore != null && Number.isFinite(calloutScore) && calloutScore < 38;
}

/** 格式榜 Recurrent 规则（Billboard / Mediabase 格式差异） */
export interface FormatRecurrentRule {
  weeks: number;
  belowPos: number;
  note: string;
}

export const FORMAT_RECURRENT_RULES: Record<string, FormatRecurrentRule> = {
  pop: { weeks: 20, belowPos: 15, note: 'Pop Airplay：在榜 20 周后跌出前 15 转 Recurrent（CHR/Pop）' },
  country: { weeks: 20, belowPos: 10, note: 'Country Airplay：在榜 20 周后跌出前 10 转 Recurrent' },
  rhythmic: { weeks: 20, belowPos: 15, note: 'Rhythmic / R&B-Hip-Hop Airplay：在榜 20 周后跌出前 15 转 Recurrent' },
  rock: { weeks: 20, belowPos: 15, note: 'Rock / Alternative Airplay：在榜 20 周后跌出前 15 转 Recurrent' },
  adult: { weeks: 20, belowPos: 15, note: 'Adult Pop / AC Airplay：在榜 20 周后跌出前 15 转 Recurrent（AC 26 周后前 10）' },
  latin: { weeks: 20, belowPos: 15, note: 'Latin Airplay：在榜 20 周后跌出前 15 转 Recurrent' },
  dance: { weeks: 20, belowPos: 10, note: 'Dance/Mix Show Airplay：在榜 20 周后跌出前 10 转 Recurrent' },
  gospel: { weeks: 20, belowPos: 10, note: 'Gospel / Christian Airplay：在榜 20 周后跌出前 10 转 Recurrent' },
  jazz: { weeks: 20, belowPos: 10, note: 'Smooth Jazz / AAA：在榜 20 周后跌出前 10 转 Recurrent' },
};

export function formatRecurrentRule(chartId: string): FormatRecurrentRule {
  return FORMAT_RECURRENT_RULES[chartId] ?? { weeks: 20, belowPos: 15, note: '在榜 20 周后跌出前 15 转 Recurrent' };
}

/* ---------------------------------- Callout 听众测试 ---------------------------------- */

export interface CalloutInput {
  quality: number;
  hook: number;
  weeksSinceRelease: number; // 发行周 = 0
  radioMomentum: number;
  ferment?: number;
}

export interface CalloutResult {
  favorite: number;
  positive: number;
  negative: number;
  burn: number;
  net: number;
  testedWeeks: number;
  note: string;
}

/** Callout 听众测试四维评分（%）：Favorite / Positive / Negative / Burn（听腻）；Net = Positive − Negative */
export function calloutResearch(i: CalloutInput): CalloutResult {
  const q = clamp(Number.isFinite(i.quality) ? i.quality : 60, 0, 100);
  const h = clamp(Number.isFinite(i.hook) ? i.hook : 60, 0, 100);
  const base = 0.45 * q + 0.55 * h;
  const wk = Number.isFinite(i.weeksSinceRelease) ? Math.max(0, Math.floor(i.weeksSinceRelease)) : 0;
  const testedWeeks = wk + 1;
  const fam = clamp(Number.isFinite(i.ferment) ? (i.ferment as number) / 100 : 0, 0, 1);
  const mom = clamp(Number.isFinite(i.radioMomentum) ? i.radioMomentum : 0, 0, 1.25);
  const exposure = clamp(testedWeeks - 3, 0, 24);
  const r1 = (x: number) => Math.round(clamp(x, 0, 100) * 10) / 10;
  const favorite = r1(clamp((base - 58) * 0.42 + (h - 60) * 0.12 + fam * 4 + 2, 1, 24));
  const positive = r1(24 + (base - 55) * 0.72 + fam * 6 + mom * 4);
  const burn = r1(clamp(6 + exposure * 1.05 + (testedWeeks >= 8 ? (testedWeeks - 8) * 0.55 : 0) + (base < 62 ? (62 - base) * 0.18 : 0) - favorite * 0.28 - fam * 3, 3, 56));
  const negative = r1(clamp(23 - (base - 55) * 0.5 + burn * 0.28 + (base < 55 ? (55 - base) * 0.25 : 0), 3, 46));
  const net = Math.round((positive - negative) * 10) / 10;
  const note = testedWeeks < 2
    ? '首周 Callout 样本尚少，节目总监仍在观望'
    : burn >= 32
      ? 'Burn 偏高：听众开始听腻，节目总监会降档或转 Recurrent'
      : net >= 26 && favorite >= 10
        ? '正 Callout 强劲（Favorite 高）：有望升 Power / 继续加播'
        : net >= 8
          ? 'Callout 正向：保持轮换、逐步争取重点档'
          : '负 Callout：听众测试不及格，容易被移出 Power Rotation';
  return { favorite, positive, negative, burn, net, testedWeeks, note };
}

/* ---------------------------------- 发酵等级 ---------------------------------- */

export type FermentLevelId = 'cold' | 'sprout' | 'warm' | 'breakout' | 'sensation';

export interface FermentLevelDef { id: FermentLevelId; label: string; icon: string; min: number; color: string; }

export const FERMENT_LEVELS: FermentLevelDef[] = [
  { id: 'cold', label: '冷启动', icon: '💤', min: 0, color: '#7b8794' },
  { id: 'sprout', label: '萌芽', icon: '🌱', min: 10, color: '#4f8a5b' },
  { id: 'warm', label: '升温', icon: '🌡️', min: 30, color: '#c08a2e' },
  { id: 'breakout', label: '破圈', icon: '🔥', min: 55, color: '#c0562e' },
  { id: 'sensation', label: '爆款发酵', icon: '🚀', min: 75, color: '#b5442c' },
];

export function fermentLevel(v: number): FermentLevelDef {
  const x = clamp(Number.isFinite(v) ? v : 0, 0, 100);
  let out = FERMENT_LEVELS[0];
  for (const l of FERMENT_LEVELS) if (x >= l.min) out = l;
  return out;
}

/** 电台发酵效果：发酵值（0–100）越高，有机加播、播放增速与升重点轮播概率越强；发酵计划提供持续打点加成 */
export function radioFermentEffects(ferment: number, planActive = false): { spinMult: number; addMult: number; upgradeBonus: number; planBonus: number } {
  const f = clamp(Number.isFinite(ferment) ? ferment : 0, 0, 100) / 100;
  return {
    spinMult: 1 + f * 0.32 + (planActive ? 0.08 : 0),
    addMult: 1 + f * 0.85 + (planActive ? 0.35 : 0),
    upgradeBonus: f * 0.08 + (planActive ? 0.03 : 0),
    planBonus: planActive ? 1 : 0,
  };
}

export interface RadioFermentInput {
  prev: number;
  activeStations: number;
  totalStations: number;
  addsThisWeek: number;
  momentum: number;
  calloutNet?: number;
  planActive?: boolean;
  weeksSinceRelease: number;
  banned?: boolean;
}

export interface FermentStepResult {
  value: number;
  delta: number;
  level: FermentLevelDef;
  factors: string[];
  matured: boolean;
}

/** 电台发酵每周演化：新增加播 / 在播覆盖 / 正 Callout / momentum / 发酵计划推动上升；无新加播与热度时自然回落 16%/周 */
export function radioFermentStep(i: RadioFermentInput): FermentStepResult {
  const prev = clamp(Number.isFinite(i.prev) ? i.prev : 0, 0, 100);
  if (i.banned) {
    const v = Math.round(prev * 0.5 * 10) / 10;
    return { value: v, delta: Math.round((v - prev) * 10) / 10, level: fermentLevel(v), factors: ['电台封杀：发酵 −50%'], matured: false };
  }
  const active = Math.max(0, Number.isFinite(i.activeStations) ? i.activeStations : 0);
  const total = Math.max(1, Number.isFinite(i.totalStations) ? i.totalStations : 1);
  const adds = Math.max(0, Number.isFinite(i.addsThisWeek) ? i.addsThisWeek : 0);
  const mom = clamp(Number.isFinite(i.momentum) ? i.momentum : 0, 0, 1.25);
  const net = Number.isFinite(i.calloutNet) ? (i.calloutNet as number) : 0;
  const addsTerm = clamp(adds, 0, 16) * (i.planActive ? 3.2 : 2.4);
  const coverageTerm = active > 0 ? 1.6 + (active / total) * 5 + Math.min(8, active * 0.32) : 0;
  const calloutTerm = clamp(net, -30, 40) * 0.16;
  const momentumTerm = mom * 4.5;
  const planTerm = i.planActive ? 3.5 : 0;
  const agePenalty = i.weeksSinceRelease > 40 && adds === 0 ? -1.5 : 0;
  const build = addsTerm + coverageTerm + calloutTerm + momentumTerm + planTerm + agePenalty;
  const value = Math.round(clamp(prev * 0.84 + build, 0, 100) * 10) / 10;
  const factors: string[] = [];
  if (adds > 0) factors.push(`本周新增加播 ${Math.round(adds)} 家 +${addsTerm.toFixed(1)}`);
  if (active > 0) factors.push(`在播覆盖 ${active}/${total} +${coverageTerm.toFixed(1)}`);
  if (net !== 0) factors.push(`Callout Net ${net >= 0 ? '+' : ''}${net.toFixed(1)} +${calloutTerm.toFixed(1)}`);
  if (mom > 0) factors.push(`电台 momentum ${(mom * 100).toFixed(0)}% +${momentumTerm.toFixed(1)}`);
  if (planTerm > 0) factors.push(`🔥 电台发酵计划 +${planTerm.toFixed(1)}`);
  factors.push('自然衰减 −16%');
  return { value, delta: Math.round((value - prev) * 10) / 10, level: fermentLevel(value), factors, matured: prev < 70 && value >= 70 };
}

/** 电台发酵里程碑（破圈成熟阈值） */
export const FERMENT_MATURE_THRESHOLD = 70;

/* ---------------------------------- 流媒体发酵 ---------------------------------- */

export interface StreamingFermentInput {
  prev: number;
  weeksSinceRelease: number;
  weekStreams: number;
  prevWeekStreams?: number;
  saveRate: number;
  quality: number;
  hook: number;
  editorialActive?: boolean;
  editorialTier?: EditorialTier;
  discoveryMode?: boolean;
  viralActive?: boolean;
  tiktokOn?: boolean;
  creatorOn?: boolean;
}

/** 流媒体发酵每周演化：收藏率（留存）/ 周环比 / 编辑歌单 / Discovery Mode / 短视频与网红二次传播推动；
 *  算法推荐退潮且周播放下滑时自然回落 14%/周。发酵值 ≥40 让 Discover Weekly 多延 4 周，≥70 再延 4 周（共 16 周），≥50 时收藏率门槛降至 10%。 */
export function streamingFermentStep(i: StreamingFermentInput): FermentStepResult {
  const prev = clamp(Number.isFinite(i.prev) ? i.prev : 0, 0, 100);
  const save = clamp(Number.isFinite(i.saveRate) ? i.saveRate : 0, 0, 1);
  const q = clamp(Number.isFinite(i.quality) ? i.quality : 60, 0, 100);
  const h = clamp(Number.isFinite(i.hook) ? i.hook : 60, 0, 100);
  let growth: number | null = null;
  if (Number.isFinite(i.prevWeekStreams) && (i.prevWeekStreams as number) > 0 && Number.isFinite(i.weekStreams)) {
    growth = clamp(i.weekStreams / (i.prevWeekStreams as number) - 1, -0.6, 1.2);
  }
  const saveTerm = clamp((save - 0.12) * 45, -8, 18);
  const growthTerm = growth == null ? 3.5 : clamp(growth * 22, -9, 14);
  const editorialTerm = i.editorialActive ? 5.5 : 0;
  const tierTerm = i.editorialTier === 'flagship' ? 2.5 : i.editorialTier === 'new_music_friday' ? 1.5 : 0;
  const modeTerm = i.discoveryMode ? 3 : 0;
  const viralTerm = (i.viralActive ? 6 : 0) + (i.tiktokOn ? 2 : 0) + (i.creatorOn ? 1 : 0);
  const qualityTerm = clamp(((q + h) / 2 - 62) * 0.12, -3, 4.5);
  const build = saveTerm + growthTerm + editorialTerm + tierTerm + modeTerm + viralTerm + qualityTerm;
  const value = Math.round(clamp(prev * 0.86 + build, 0, 100) * 10) / 10;
  const factors: string[] = [];
  factors.push(`收藏率 ${(save * 100).toFixed(0)}% ${saveTerm >= 0 ? '+' : ''}${saveTerm.toFixed(1)}`);
  factors.push(growth == null ? `首发周基础 +${growthTerm.toFixed(1)}` : `周环比 ${growth >= 0 ? '+' : ''}${(growth * 100).toFixed(0)}% ${growthTerm >= 0 ? '+' : ''}${growthTerm.toFixed(1)}`);
  if (editorialTerm + tierTerm > 0) factors.push(`编辑歌单 +${(editorialTerm + tierTerm).toFixed(1)}`);
  if (modeTerm > 0) factors.push(`Discovery Mode +${modeTerm.toFixed(1)}`);
  if (viralTerm > 0) factors.push(`短视频/网红扩散 +${viralTerm.toFixed(1)}`);
  if (Math.abs(qualityTerm) > 0.05) factors.push(`作品口碑 ${qualityTerm >= 0 ? '+' : ''}${qualityTerm.toFixed(1)}`);
  factors.push('自然衰减 −14%');
  return { value, delta: Math.round((value - prev) * 10) / 10, level: fermentLevel(value), factors, matured: prev < 70 && value >= 70 };
}

/** 流媒体发酵对算法的增益：额外流媒体 +0–16%，Discover Weekly 延长周数（8 / 12 / 16），电台主动发现概率 +0–2pp */
export function streamingFermentEffects(ferment: number): { streamLift: number; discoverMaxWeeks: number; saveRateThreshold: number; radioPickupBonus: number } {
  const f = clamp(Number.isFinite(ferment) ? ferment : 0, 0, 100);
  return {
    streamLift: (f / 100) * 0.16,
    discoverMaxWeeks: f >= 70 ? 16 : f >= 40 ? 12 : 8,
    saveRateThreshold: f >= 50 ? 0.10 : 0.12,
    radioPickupBonus: (f / 100) * 0.02,
  };
}
