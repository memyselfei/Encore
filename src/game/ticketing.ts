/* r73：巡演票务写实——动态票价 / 粉丝预售 / 官方原价转售 / 全包透明价 / 粉丝费用 / 主办·场馆·平台结算扣费 / 黄牛漏损
 * 纯函数单一事实来源：forecastTour、processTours、Tours UI 与 r73test 共用。
 * 现实依据（详见 docs/R73_TICKETING.md）：
 * - GAO-18-347（2018）：一级票务总费用平均约为票面的 27%（服务费单独平均 22%，区间 8%–37%）；二级市场总费用平均 31%。
 * - FTC「Unfair or Deceptive Fees」规则（2024-12 定稿，2025-05-12 生效）：现场演出票必须前置展示含全部强制费用的总价（全包价）。
 * - Ticketmaster 动态定价 / Official Platinum（2010s 普及；2022 Springsteen 数倍溢价引争议；2024 Oasis 英国站阶梯动态票价引发 CMA 调查，
 *   2025-09-25 CMA 接受 Ticketmaster 承诺：提前 24 小时披露阶梯票价、停止误导性「platinum」标签等）。
 * - 官方原价转售 Face Value Exchange（2019 起推广）：只能在官方平台按原价转售、限制私下转让，压缩黄牛套利；2016 年 BOTS Act 禁止抢票机器人。
 * - Pollstar：2024 年全球 Top 100 巡演平均票价 $135.92（2025 年 $132.62 / 2025 年中 $120.43；2019 年 $96.17）。
 * - 常见主办结算：票房先扣场馆/制作/票务/支付/主办等费用，再按 85/15 或保底 vs 分成结算给艺人（本作用统一「结算扣费率」抽象）。 */
import type { Artist, TourPricingMode, TourTier } from './types';
import { clamp } from './rng';

export const DYNAMIC_PRICING_FROM = 2012; // Ticketmaster 动态定价 / Platinum 在 2010 年代逐步普及（2012 起可用）
export const VERIFIED_FAN_FROM = 2017; // Ticketmaster Verified Fan（实名注册防黄牛预售）2017 起
export const FACE_RESALE_FROM = 2019; // 官方原价转售 Face Value Exchange 2019 起
export const ALL_IN_MANDATORY_FROM = 2025; // FTC 垃圾费用规则 2025-05-12 生效（按年份 2025 起强制全包价）
export const BOTS_ACT_FROM = 2016; // BOTS Act 2016 签署（2017 生效；按 2016 起算行业反抢票基线）
export const DYNAMIC_CAPS = [1.8, 2.5, 4] as const;
export const DEFAULT_DYNAMIC_CAP = 2.5;
export const TOUR_PRICE_ELASTICITY = 0.7; // 与 tours.ts 现有静态票价弹性一致
export const DYNAMIC_FILL_ELASTICITY = 0.22; // 动态加价主要面向支付意愿最高的核心歌迷，对到场人数影响小于静态涨价

const r2 = (v: number): number => Math.round(v * 100) / 100;
const r3 = (v: number): number => Math.round(v * 1000) / 1000;

/** 粉丝在票面价之外支付的服务费 + 设施费 + 订单处理费（占票面比例，年代曲线） */
export function ticketingFanFeeRate(year: number): number {
  if (!Number.isFinite(year)) return 0.15;
  if (year < 1970) return 0.04;
  if (year < 1990) return 0.07;
  if (year <= 2000) return 0.12;
  if (year <= 2010) return 0.18;
  if (year <= 2017) return 0.24;
  if (year <= 2020) return 0.27; // GAO-18-347 一级市场总费用平均 27%
  return 0.29; // 2020s 服务费/设施费继续走高（NY 2016 以来费用 +36% 报道）
}

/** 票务平台 / 支付通道 / 主办与场馆从票面票房中扣除的结算费率（艺人分成前） */
export function ticketingSettlementRate(year: number): number {
  if (!Number.isFinite(year)) return 0.10;
  if (year < 1980) return 0.04;
  if (year <= 1995) return 0.06;
  if (year <= 2005) return 0.08;
  if (year <= 2015) return 0.10;
  return 0.12;
}

/** 场馆对巡演周边销售的抽成（俱乐部约 10%，体育馆/体育场 22%–25%，拉斯维加斯驻场 28%） */
export function ticketingMerchCutRate(tier: TourTier): number {
  const map: Record<TourTier, number> = { club: 0.10, theater: 0.15, arena: 0.22, stadium: 0.25, residency: 0.28 };
  return map[tier] ?? 0.18;
}

export function dynamicPricingUnlock(year: number): { ok: boolean; reason?: string } {
  if (!Number.isFinite(year) || year < DYNAMIC_PRICING_FROM) {
    return { ok: false, reason: `动态票价 / Official Platinum 要到 ${DYNAMIC_PRICING_FROM} 年才逐步普及（Ticketmaster 动态定价；2022 Springsteen、2024 Oasis 争议）` };
  }
  return { ok: true };
}

export function faceResaleUnlock(year: number): { ok: boolean; reason?: string } {
  if (!Number.isFinite(year) || year < FACE_RESALE_FROM) {
    return { ok: false, reason: `官方原价转售（Face Value Exchange / 官方 face-value 回流）要到 ${FACE_RESALE_FROM} 年才出现` };
  }
  return { ok: true };
}

export function fanPresaleUnlock(artist: Pick<Artist, 'diehardFans' | 'fans' | 'fame'> | undefined): { ok: boolean; reason?: string } {
  const diehard = Number.isFinite(artist?.diehardFans) ? (artist?.diehardFans as number) : 0;
  const fans = Number.isFinite(artist?.fans) ? (artist?.fans as number) : 0;
  const fame = Number.isFinite(artist?.fame) ? (artist?.fame as number) : 0;
  if (diehard >= 15000 || fans >= 150000 || fame >= 35) return { ok: true };
  return { ok: false, reason: `粉丝预售 / Verified Fan 需要至少 1.5 万死忠粉（或 15 万粉丝 / 知名度 ≥ 35；当前死忠 ${Math.round(diehard).toLocaleString()}）` };
}

/** 2025-05-12 起美国 FTC 垃圾费用规则生效：现场演出票必须前置展示含全部强制费用的总价 */
export function ticketingAllInForced(year: number): boolean {
  return Number.isFinite(year) && year >= ALL_IN_MANDATORY_FROM;
}

export interface TourTicketingConfig {
  pricingMode: TourPricingMode;
  dynamicCap: number;
  fanPresale: boolean;
  faceResale: boolean;
  allInPricing: boolean;
  allInAutoForced: boolean;
}

export interface ResolvedTicketing {
  ok: boolean;
  error?: string;
  cfg: TourTicketingConfig;
  notes: string[];
}

/** 校验并归一化巡演票务配置（forecastTour / createTour / UI 共用；缺省 = 固定票面价、不启用附加策略） */
export function resolveTicketingConfig(
  params: { pricingMode?: TourPricingMode; dynamicCap?: number; fanPresale?: boolean; faceResale?: boolean; allInPricing?: boolean },
  artist: Pick<Artist, 'diehardFans' | 'fans' | 'fame'> | undefined,
  year: number,
): ResolvedTicketing {
  const mode: TourPricingMode = params.pricingMode === 'dynamic' ? 'dynamic' : 'standard';
  const fallback: TourTicketingConfig = { pricingMode: 'standard', dynamicCap: DEFAULT_DYNAMIC_CAP, fanPresale: false, faceResale: false, allInPricing: false, allInAutoForced: false };
  const notes: string[] = [];
  if (mode === 'dynamic') {
    const u = dynamicPricingUnlock(year);
    if (!u.ok) return { ok: false, error: u.reason, cfg: fallback, notes };
  }
  if (params.faceResale) {
    const u = faceResaleUnlock(year);
    if (!u.ok) return { ok: false, error: u.reason, cfg: fallback, notes };
  }
  if (params.fanPresale) {
    const u = fanPresaleUnlock(artist);
    if (!u.ok) return { ok: false, error: u.reason, cfg: fallback, notes };
  }
  const capRaw = Number(params.dynamicCap);
  const dynamicCap = r2(clamp(Number.isFinite(capRaw) && capRaw > 0 ? capRaw : DEFAULT_DYNAMIC_CAP, 1.3, 5));
  const forced = ticketingAllInForced(year);
  const allInPricing = !!params.allInPricing || forced;
  if (forced && !params.allInPricing) notes.push('2025-05-12 起美国 FTC「垃圾费用规则」生效：现场演出票必须展示含全部强制费用的全包总价——已自动启用全包透明价。');
  return {
    ok: true,
    cfg: {
      pricingMode: mode, dynamicCap,
      fanPresale: !!params.fanPresale, faceResale: !!params.faceResale,
      allInPricing, allInAutoForced: forced,
    },
    notes,
  };
}

/** 反黄牛保护力度 0–0.92：BOTS Act 基线 + 粉丝预售（2017+ 为 Verified Fan 实名）+ 官方原价转售 */
export function scalpProtection(year: number, fanPresale: boolean, faceResale: boolean): number {
  let p = Number.isFinite(year) && year >= BOTS_ACT_FROM ? 0.12 : 0;
  if (fanPresale) p += Number.isFinite(year) && year >= VERIFIED_FAN_FROM ? 0.62 : 0.40;
  if (faceResale) p += 0.55;
  return clamp(r3(p), 0, 0.92);
}

export interface TourTicketingWeekInput {
  year: number;
  regions: string[];
  tier: TourTier;
  pricingMode: TourPricingMode;
  dynamicCap: number;
  fanPresale: boolean;
  faceResale: boolean;
  allInPricing: boolean;
  basePrice: number;
  suggestedPrice: number;
  rawFill: number; // 未做动态票价调整、未 clamp 的原始上座潜力（可 >1.05，反映超额需求）
}

export interface TourTicketingWeekPlan {
  dynamicMult: number; // 动态加价倍数（1 = 未触发）
  effectivePrice: number; // 动态后的票面价（未含粉丝费用）
  fillMult: number; // 对原始上座潜力的乘数（动态需求弹性 × 粉丝预售/原价转售回流）
  fanFeeRate: number; // 粉丝费用占票面比
  settlementRate: number; // 平台/支付/主办与场馆结算扣费率
  merchCutRate: number; // 场馆周边抽成率
  protection: number; // 反黄牛保护力度
  pressure: number; // 动态定价压力 0–1
  scalpLeakRate: number; // 估算流入二级市场票源比例 0–0.22
  scalpMarkup: number; // 泄露票源的二级市场平均溢价倍数（1 = 无溢价）
  backlashFandom: number; // 本周票务争议导致的粉圈口碑损失
  backlashPublic: number; // 本周票务争议导致的公众口碑损失
}

/** 每周票务计划：动态定价、上座修正、粉丝费用、黄牛漏损与口碑反噬（纯函数，确定） */
export function planTicketingWeek(inp: TourTicketingWeekInput): TourTicketingWeekPlan {
  const year = Number.isFinite(inp.year) ? inp.year : 2020;
  const raw = Number.isFinite(inp.rawFill) ? Math.max(0, inp.rawFill) : 0;
  const cap = clamp(Number.isFinite(inp.dynamicCap) ? inp.dynamicCap : DEFAULT_DYNAMIC_CAP, 1.3, 5);
  const basePrice = Number.isFinite(inp.basePrice) && inp.basePrice > 0 ? inp.basePrice : 1;
  const dynamicOn = inp.pricingMode === 'dynamic' && year >= DYNAMIC_PRICING_FROM;
  const pressure = dynamicOn ? clamp((raw - 0.78) / 0.45, 0, 1) : 0;
  const dynamicMult = dynamicOn ? r2(1 + pressure * (cap - 1)) : 1;
  const fillDyn = Math.pow(dynamicMult, -DYNAMIC_FILL_ELASTICITY);
  const presaleBoost = inp.fanPresale ? (year >= VERIFIED_FAN_FROM ? 1.035 : 1.025) : 1;
  const resaleBoost = inp.faceResale && year >= FACE_RESALE_FROM ? 1.02 : 1;
  const fillMult = r3(fillDyn * presaleBoost * resaleBoost);
  const effectivePrice = r2(basePrice * dynamicMult);

  const fanFeeRate = ticketingFanFeeRate(year);
  const settlementRate = ticketingSettlementRate(year);
  const merchCutRate = ticketingMerchCutRate(inp.tier);
  const protection = scalpProtection(year, !!inp.fanPresale, !!inp.faceResale);

  // 黄牛/抢票机器人：需求越热、保护越弱，漏损越高；动态票价压缩二级套利空间
  const scalpPressure = clamp((raw - 0.86) / 0.35, 0, 1);
  const scalpLeakRate = r3(clamp(scalpPressure * (dynamicOn && dynamicMult > 1.01 ? 0.17 : 0.22) * (1 - protection), 0, 0.22));
  const scalpProbe = 2.2 - protection;
  const scalpMarkup = r2(1 + clamp(scalpPressure * Math.max(0.2, scalpProbe) * (dynamicOn && dynamicMult > 1.01 ? 0.7 : 1), 0, 2.6));

  let backlashFandom = 0, backlashPublic = 0;
  if (dynamicMult > 1.15) {
    const push = (dynamicMult - 1.15) * 0.95;
    const disc = inp.allInPricing ? 0.55 : 1; // 全包透明价/提前披露可减轻“官方黄牛”反感
    backlashFandom += push * disc;
    backlashPublic += push * 0.35 * (inp.allInPricing ? 0.5 : 1);
  }
  // 隐藏费用（junk fees）：未全包且费用高企时，粉丝结账才见服务费/设施费 → 被“刺”的口碑损失
  if (!inp.allInPricing && fanFeeRate >= 0.18) {
    const shock = clamp((fanFeeRate - 0.12) / 0.15, 0, 1) * 0.22;
    backlashFandom += shock;
    backlashPublic += shock * 0.5;
  }
  // 黄牛漏损引发的不满（粉丝骂“官方纵容黄牛”）
  if (scalpLeakRate > 0.02) {
    backlashFandom += scalpLeakRate * 3.2;
    backlashPublic += scalpLeakRate * 1.5;
  }
  // 2025+ 英国/欧洲：CMA 2025-09 要求提前披露阶梯/动态票价（未全包透明披露而动态溢价时额外舆论/监管压力）
  if (dynamicMult > 1.15 && year >= ALL_IN_MANDATORY_FROM && !inp.allInPricing && (inp.regions ?? []).some((r) => r === 'uk' || r === 'europe')) {
    backlashFandom += 0.35;
    backlashPublic += 0.35;
  }
  return {
    dynamicMult, effectivePrice, fillMult, fanFeeRate, settlementRate, merchCutRate, protection,
    pressure: r3(pressure), scalpLeakRate, scalpMarkup,
    backlashFandom: r3(backlashFandom), backlashPublic: r3(backlashPublic),
  };
}

export interface TourSettlementInput {
  ticketFaceGross: number; // 票面票房（含动态溢价，已扣促销折扣）
  merchGross: number; // 周边总销售
  year: number;
  tier: TourTier;
}

export interface TourSettlement {
  fanFees: number; // 粉丝支付的服务费/设施费/手续费（归票务/场馆/通道，不进艺人分成）
  settlementFee: number; // 平台 / 支付 / 主办与场馆结算扣费
  merchCut: number; // 场馆周边抽成
  ticketNet: number; // 票面净结算（分成基数）
  merchNet: number; // 周边净结算（分成基数）
  netSettlement: number; // 可分成净额 = ticketNet + merchNet
}

/** 票务结算：票面 + 周边先扣结算费用与场馆周边抽成，再交艺人/公司按 bookingShare 分成 */
export function settleTourWeek(inp: TourSettlementInput): TourSettlement {
  const year = Number.isFinite(inp.year) ? inp.year : 2020;
  const tf = Math.max(0, Number.isFinite(inp.ticketFaceGross) ? inp.ticketFaceGross : 0);
  const mg = Math.max(0, Number.isFinite(inp.merchGross) ? inp.merchGross : 0);
  const fanFees = tf * ticketingFanFeeRate(year);
  const settlementFee = tf * ticketingSettlementRate(year);
  const merchCut = mg * ticketingMerchCutRate(inp.tier);
  const ticketNet = tf - settlementFee;
  const merchNet = mg - merchCut;
  return { fanFees, settlementFee, merchCut, ticketNet, merchNet, netSettlement: ticketNet + merchNet };
}

/** 巡演票务策略的简短中文标签（UI 与新闻用） */
export function ticketingStrategyLabels(t: {
  ticketingVersion?: number; pricingMode?: TourPricingMode; fanPresale?: boolean; faceResale?: boolean; allInPricing?: boolean;
}): string[] {
  if (t.ticketingVersion !== 1) return [];
  const out: string[] = [t.pricingMode === 'dynamic' ? '动态票价' : '固定票面价'];
  if (t.fanPresale) out.push('粉丝预售');
  if (t.faceResale) out.push('官方原价转售');
  if (t.allInPricing) out.push('全包透明价');
  return out;
}
