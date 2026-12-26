/* r100.6 统一单曲生命周期曲线（玩家 / 对手共用同一把尺子）
 *
 * 真实乐坛的一首单曲，周销量 = 峰值 × 形状：
 *   第 0 周 d0 → 第 peakWk 周见顶（1.0，粉丝空降可 >1）→ 之后每周按 retention 等比回落。
 * 一条「d0 / peakWk / retention」曲线替代此前叠在玩家单曲公式上的多个首周专属乘数
 * （lifeInfo.mult × firstWeekMult × fanPresale × heatIdx 漂移 × chartBoost）——它们叠加后让
 * 2008 年一首歌走出 1.3M → 482k(−63%) → 287k(−40%) → 260k(−9%) 这种忽快忽慢的曲线；
 * 对手侧则用同一条曲线（shapeOf 改为 singleCurveAt），两边尺子一致。
 *
 * 「退热」不再由发行时的静态 hot/legs 标记决定，而是每周按上周榜位刷新（chartMomentumRetention）：
 *   榜内前 3 留存 0.95、前 10 0.93、前 25 0.90、前 50 0.85、前 100 0.78、出榜 0.68；
 *   流媒体时代（2013+）整体 +0.02 → 流媒体单曲在榜更久、低位磨榜更多。
 */

export interface SingleCurveShape {
  /** 第 0 周相对峰值的水平（0–1） */
  d0: number;
  /** 见顶周（0 = 首周即峰值） */
  peakWk: number;
  /** 峰值系数（默认 1；粉丝空降可 >1） */
  peak: number;
  /** 见顶后的周留存率 */
  retention: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** r100.6：玩家单曲单周销量天花板（× 各年代「典型冠军周」refs.sales）：1.4× 封顶、0.8× 起软压 */
export const SINGLE_WEEK_CEILING_MULT = 1.4;
export const SINGLE_WEEK_SHOULDER_MULT = 0.8;

/** 玩家单曲单周销量软顶：0.8×ref 以下不动；以上按指数软压，渐近 1.4×ref（2008 即 42 万封顶） */
export function softWeekCeiling(units: number, refSales: number): number {
  const cap = refSales * SINGLE_WEEK_CEILING_MULT;
  const shoulder = refSales * SINGLE_WEEK_SHOULDER_MULT;
  if (units <= shoulder) return units;
  return shoulder + (cap - shoulder) * (1 - Math.exp(-(units - shoulder) / Math.max(1, cap - shoulder)));
}

/** 统一单曲线在 wk 周的取值（wk 从 0 = 发行周开始） */
export function singleCurveAt(wk: number, c: SingleCurveShape): number {
  const w = Math.max(0, Math.floor(wk));
  if (c.peakWk <= 0 || w >= c.peakWk) {
    return c.peak * Math.pow(c.retention, Math.max(0, w - Math.max(0, c.peakWk)));
  }
  return c.d0 + (c.peak - c.d0) * (w / c.peakWk);
}

/** 各年代基础周留存（appealIdx：0.8 = 65 分普通歌，1.25 = 80 分，1.6+ = 90+ 分大热）
 *  数字下载时代（2004–2012）回落最快：0.78（普通）→ 0.93（大热）；
 *  流媒体时代（2013+）长尾更厚：0.80 → 0.95；实体/电台时代居中：0.76 → 0.92。 */
export function singleCurveRetention(year: number, appealIdx: number): number {
  const a = clamp((appealIdx - 0.8) / 0.85, 0, 1.2);
  if (year >= 2013) return clamp(0.84 + 0.20 * a, 0.80, 0.95);
  if (year >= 2004) return clamp(0.79 + 0.22 * a, 0.78, 0.93);
  return clamp(0.80 + 0.20 * a, 0.76, 0.92);
}

export interface PlayerCurveOpts {
  year: number;
  appealIdx: number;
  diehardRatio?: number;
  slowburn?: boolean;
  viralPush?: boolean;
  hook?: number;
}

/** 玩家单曲的曲线参数（与对手同构：d0 / peakWk / peak / retention）
 *  - 数字下载 / 实体电台时代：首周即峰值（粉丝盘厚则首周空降更高 → peak>1，随后回落更快）；
 *  - 流媒体时代：多周爬坡（peakWk 1–3，首周 0.6–0.85）；死忠越多首周越高但后续越快退热；
 *  - 慢热型：首周压低、第 10 周见顶；
 *  - 病毒型（2013+ 高抓耳 + 短视频推动）：第 3 周见顶、之后更快回落。 */
export function playerSingleCurve(o: PlayerCurveOpts): SingleCurveShape {
  const retention = singleCurveRetention(o.year, o.appealIdx);
  const fanBurst = clamp(((o.diehardRatio ?? 0) - 0.26) / 0.12, 0, 1);
  const a = clamp((o.appealIdx - 0.8) / 0.85, 0, 1.2);
  if (o.slowburn) {
    return { d0: clamp(0.30 + 0.08 * a, 0.3, 0.42), peakWk: 10, peak: 1, retention: clamp(retention + 0.01, 0.80, 0.95) };
  }
  const viral = o.year >= 2013 && o.viralPush && (o.hook ?? 0) >= 85 ? clamp(((o.hook ?? 0) - 82) / 10, 0, 1) : 0;
  if (viral > 0) {
    return { d0: clamp(0.52 - 0.08 * viral, 0.4, 0.55), peakWk: 3, peak: 1 + 0.04 * viral, retention: clamp(retention - 0.03 * viral, 0.78, 0.95) };
  }
  if (o.year >= 2013) {
    const peakWk = a >= 0.9 ? 1 : a >= 0.4 ? 2 : 3;
    const d0 = clamp(0.60 + 0.20 * Math.min(1, a) + 0.10 * fanBurst, 0.50, 0.95);
    return { d0, peakWk, peak: 1 + 0.22 * fanBurst, retention: clamp(retention - 0.07 * fanBurst, 0.74, 0.96) };
  }
  return { d0: 1, peakWk: 0, peak: 1 + 0.30 * fanBurst, retention: clamp(retention - 0.10 * fanBurst, 0.70, 0.94) };
}

/** 上周榜位 → 动态周留存（「退热」按榜位判定，而不是发行时的静态标记）。
 *  数字下载 / 实体电台时代（<2013）：前 3 0.84、前 10 0.82、前 25 0.80、前 50 0.76、前 100 0.70、出榜 0.60
 *    （2008 年 #1 次周普遍 −15%~−30%，如 Live Your Life 33.5→25.2 万、Womanizer 28.6→15.8 万）；
 *  流媒体时代（2013+）：前 3 0.95、前 10 0.93、前 25 0.90、前 50 0.86、前 100 0.79、出榜 0.68
 *    （在榜周数更长，低位磨榜 Heat Waves / Snooze 型才可能出现）。 */
export function chartMomentumRetention(pos: number | null | undefined, year: number): number {
  const streaming = year >= 2013;
  if (pos == null) return streaming ? 0.72 : 0.60;
  if (pos <= 3) return streaming ? 0.97 : 0.86;
  if (pos <= 10) return streaming ? 0.955 : 0.84;
  if (pos <= 25) return streaming ? 0.935 : 0.82;
  if (pos <= 50) return streaming ? 0.91 : 0.78;
  if (pos <= 100) return streaming ? 0.86 : 0.71;
  return streaming ? 0.72 : 0.60;
}

/** 榜单动量倍率：把「榜位目标留存」与「曲线基础留存」几何平均成当周的**实际周留存**：
 *    实际周留存 = 基础留存 × momAdj = √(基础留存 × 榜位目标留存)
 *  r100.7 修正：此前是「prev × (target/base)」逐周累乘，等于每周都把比值再乘一遍 ——
 *  0.8 的基础留存遇上 0.84 的目标，momAdj 会 1→1.05→1.10→…→ 指数放大/塌缩（第 10 周把歌直接弄死），
 *  这不是「动量」而是失控的复利：榜单在榜中位数被压到 10 周、≥20 周仅 3%。
 *  改为无状态反馈：每周直接按上周榜位给出倍率（不乘 prev），高位保命、跌榜加速退热，玩家与对手同函数。 */
export function nextMomentumAdj(prev: number | undefined, pos: number | null | undefined, year: number, baseRetention: number): number {
  void prev;
  const target = chartMomentumRetention(pos, year);
  const base = Math.max(0.5, baseRetention);
  // 0.75 次方：实际周留存 = base^0.25 × target^0.75 —— 榜位话事权更大（高位热单＝磨榜），基础留存仍保留一点影响
  return clamp(Math.pow(target / base, 0.75), 0.15, 6);
}