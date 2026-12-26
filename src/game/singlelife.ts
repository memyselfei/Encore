/* r100.4 单曲生命周期写实校准（销量进修）：
 * 不同原型的单曲不再共用一条 0.975^周 的「永不退热」平曲线，而是按年代、作品口碑（质量/抓耳）、
 * 慢热特质、粉丝盘厚度与短视频/歌单推动分别给出：
 *  - 大热单曲：首周略低、2–4 周冲顶，之后以高质量长尾缓慢回落（Blinding Lights / Shape of You 型）；
 *  - 大牌普通单曲：首周靠基本盘，次周起按低口碑快速回落（ME! / Womanizer 型），累计远低于大热单曲；
 *  - 逆袭/慢热单曲（slowburn）：首周压低，4–15 周持续爬坡见顶，之后长尾磨榜（Heat Waves / Don't Speak 型）；
 *  - 粉丝向空降：首周死忠冲高，次周起断崖回落、不拖长尾（K-pop / 偶像预售型）；
 *  - 病毒新人：高抓耳 + TikTok/歌单推动，2–5 周快速冲高后较快回落；
 *  - 电台时代：首周后自然回落，慢热型靠电台逐步发酵。
 * 所有倍率都只是「相对首周的形状」，不改变市场名义上限与自然饱和（regionCapSaturation 仍独立生效）。 */

export interface SingleLifecycleOpts {
  wk: number;
  year: number;
  appealIdx: number;
  slowburn: boolean;
  diehardRatio: number;
  hook: number;
  quality: number;
  /** 流媒体时代是否同时有 TikTok / 短视频二创或创作者推广（高抓耳作品才会形成病毒式爬坡） */
  viralPush: boolean;
}

export interface SingleLifecycleInfo {
  /** 当周消费倍率（相对无形状基准；W1 已含粉丝空降/慢热压低） */
  mult: number;
  /** 见顶后的周留存率 */
  retention: number;
  /** 粉丝空降强度 0–1（死忠占比越高越强） */
  fanBurst: number;
  /** 病毒爬坡强度 0–1 */
  viralStrength: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** 各年代基础周留存：流媒体时代高质量长尾更厚，数字下载/实体时代回落更快 */
export function singleEraRetention(year: number, appealIdx: number): number {
  const a = clamp((appealIdx - 0.8) / 0.85, 0, 1.2);
  if (year >= 2013) return clamp(0.865 + 0.25 * a, 0.80, 0.96);
  if (year >= 2004) return clamp(0.82 + 0.46 * a, 0.78, 0.98);
  return clamp(0.828 + 0.26 * a, 0.77, 0.945);
}

/** 次周相对首周的回落系数（数字下载时代首周后跌得最狠，流媒体时代最平） */
export function singleWeek2Factor(year: number, appealIdx: number): number {
  const a = clamp((appealIdx - 0.8) / 0.85, 0, 1.2);
  if (year >= 2013) return clamp(0.78 + 0.26 * a, 0.72, 0.95);
  if (year >= 2004) return clamp(0.6 + 0.7 * a, 0.55, 0.95);
  return clamp(0.6 + 0.44 * a, 0.55, 0.88);
}

/** 慢热型爬坡：首周 0.45 → 第 10 周 1.0，维持到第 18 周后按 rSlow 衰减（电台/歌单持续发酵的长尾） */
export function slowburnRamp(wk: number, retention: number): number {
  if (wk <= 10) return 0.45 + 0.055 * Math.max(0, wk);
  if (wk <= 18) return 1.0;
  const rSlow = clamp(retention + 0.01, 0.8, 0.95);
  return Math.pow(rSlow, wk - 18);
}

/** 病毒爬坡：首周压低、2–5 周冲高，第 6 周起按 rViral 回落 */
export function viralRamp(wk: number, strength: number, retention: number): number {
  const s = clamp(strength, 0, 1);
  if (s <= 0) return 1;
  if (wk <= 0) return 1 - 0.35 * s;
  if (wk === 1) return 1 - 0.1 * s;
  if (wk === 2) return 1 + 0.05 * s;
  if (wk === 3) return 1 + 0.15 * s;
  if (wk === 4) return 1 + 0.1 * s;
  if (wk === 5) return 1;
  const rViral = clamp(retention - 0.03 * s, 0.78, 0.95);
  return Math.pow(rViral, wk - 5);
}

export function singleLifecycleInfo(opts: SingleLifecycleOpts): SingleLifecycleInfo {
  const wk = Math.max(0, Math.floor(opts.wk));
  const year = opts.year;
  const appealIdx = clamp(Number.isFinite(opts.appealIdx) ? opts.appealIdx : 1, 0.02, 1.7);
  const retention = singleEraRetention(year, appealIdx);
  const fanBurst = clamp(((opts.diehardRatio ?? 0) - 0.26) / 0.12, 0, 1);
  const viralStrength = !opts.slowburn && year >= 2013 && opts.viralPush && (opts.hook ?? 0) >= 85
    ? clamp(((opts.hook ?? 0) - 82) / 10, 0, 1)
    : 0;

  let mult: number;
  if (opts.slowburn) {
    mult = slowburnRamp(wk, retention);
  } else if (viralStrength > 0) {
    mult = viralRamp(wk, viralStrength, retention);
  } else {
    const w2 = singleWeek2Factor(year, appealIdx);
    if (wk === 0) mult = 1;
    else if (wk === 1) mult = w2;
    else mult = w2 * Math.pow(retention, wk - 1);
  }

  // 粉丝向空降：首周死忠冲高，次周起快速回落并加快衰减，不拖长尾
  if (fanBurst > 0) {
    if (wk === 0) mult *= 1 + 0.45 * fanBurst;
    else {
      const rFan = clamp(retention - 0.18 * fanBurst, 0.72, 0.95);
      // 次周起在原有形状上再乘「粉丝退潮」系数，并把后续留存换成更快的 rFan
      mult *= (1 - 0.45 * fanBurst) * Math.pow(rFan / Math.max(0.5, retention), wk - 1);
    }
  }
  return { mult: Math.max(0, mult), retention, fanBurst, viralStrength };
}

export function singleLifecycleMult(opts: SingleLifecycleOpts): number {
  return singleLifecycleInfo(opts).mult;
}

/** 流媒体/目录长尾的年龄衰减：比核心消费慢得多（0.985^周），慢热型前期随发酵逐步打开 */
export function singleTailAgeMult(wk: number, slowburn: boolean): number {
  const w = Math.max(0, Math.floor(wk));
  const base = Math.pow(0.985, Math.min(w, 260));
  if (!slowburn) return base;
  return base * Math.min(1.2, 0.6 + 0.05 * w);
}
