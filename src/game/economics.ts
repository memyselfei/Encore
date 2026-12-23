/* r71 写实经济：价格弹性、发行/履约/代收费用、厂牌运营分摊与词曲版权池（纯函数单一事实来源）。
 * 真实行业对照：
 *  - 唱片定价需求富有弹性（公开研究估计专辑/单曲价格弹性约 −1.0 至 −2.0）：降价换量、提价掉量；
 *    数字时代之前实体唱片批发/分销/退货损耗、数字时代平台代收/分发成本与厂牌 A&R/宣发行政分摊都会显著压低净利率。
 *  - 主要厂牌营收的 10%–20% 用于营销与发行管理；独立厂牌更像薄利生意。
 */
import { clamp } from './rng';

/** 实体发行、仓储物流、履约与退货损耗：约占实体净销售收入 10% */
export const PHYSICAL_DIST_RATE = 0.10;
/** 数字销售与流媒体分发、版税代收、支付通道与运营：约占数字/流媒体净收入 10% */
export const DIGITAL_DIST_RATE = 0.10;
/** 海外授权/分销与本地发行管理：约占海外销售净收入 8% */
export const OVERSEAS_DIST_RATE = 0.08;
/** 厂牌运营分摊（A&R、宣发行政、法务版权、办公管理）：约占唱片收入 8% */
export const LABEL_OVERHEAD_RATE = 0.08;
/** 词曲版权池（机械 + 表演 + 同步的简化）：约占唱片收入 14%（此前 10% 偏低） */
export const PUB_RATE = 0.14;

/** 市场合理价格区间（相对厂商建议价）：低于 5 折或高于 2 倍建议价都不现实，自动钳制 */
export const PRICE_BAND_MIN = 0.5;
export const PRICE_BAND_MAX = 2.0;
/** 唱片需求价格弹性（−1.6：提价 20% 需求约 −25%；打折 16% 需求约 +32%；极端高价需求崩塌） */
export const PRICE_ELASTICITY = 1.6;

/** 价格弹性：返回相对建议价的实际售价带来的需求乘数（0.02–1.9；不做 0.5 高保底，避免天价仍卖得动） */
export function priceElasticityFactor(actualPrice: number, suggestedPrice: number): number {
  if (!Number.isFinite(actualPrice) || !Number.isFinite(suggestedPrice) || suggestedPrice <= 0 || actualPrice <= 0) return 1;
  const ratio = actualPrice / suggestedPrice;
  return clamp(Math.pow(ratio, -PRICE_ELASTICITY), 0.02, 1.9);
}

/** 把玩家填写的价格钳制在建议价的 0.5×–2× 之间（NaN / 非正回落建议价） */
export function clampPriceToBand(price: number, suggestedPrice: number): number {
  if (!Number.isFinite(suggestedPrice) || suggestedPrice <= 0) return Number.isFinite(price) && price > 0 ? price : 1;
  if (!Number.isFinite(price) || price <= 0) return suggestedPrice;
  return Math.round(clamp(price, suggestedPrice * PRICE_BAND_MIN, suggestedPrice * PRICE_BAND_MAX) * 100) / 100;
}

export interface DistributionFeeInputs {
  physicalNetSales: number;   // 美国实体渠道净销售额（已扣店面/经销商分成）
  digitalNetSales: number;    // 美国数字下载净销售额
  streamingRevenue: number;   // 流媒体净收入（含海外）
  overseasSalesNet: number;   // 海外实体/数字销售净额（不含海外流媒体，已在 streamingRevenue 内）
}

/** 每周发行 / 履约 / 代收费用（计入成本表「发行 / 履约 / 代收」） */
export function distributionFeeFor(i: DistributionFeeInputs): number {
  const p = Number.isFinite(i.physicalNetSales) ? Math.max(0, i.physicalNetSales) : 0;
  const d = Number.isFinite(i.digitalNetSales) ? Math.max(0, i.digitalNetSales) : 0;
  const s = Number.isFinite(i.streamingRevenue) ? Math.max(0, i.streamingRevenue) : 0;
  const o = Number.isFinite(i.overseasSalesNet) ? Math.max(0, i.overseasSalesNet) : 0;
  return Math.round((p * PHYSICAL_DIST_RATE + (d + s) * DIGITAL_DIST_RATE + o * OVERSEAS_DIST_RATE) * 100) / 100;
}

/** 每周厂牌运营分摊（A&R / 宣发行政 / 法务版权 / 办公管理） */
export function labelOverheadFor(grossRevenue: number): number {
  const r = Number.isFinite(grossRevenue) ? Math.max(0, grossRevenue) : 0;
  return Math.round(r * LABEL_OVERHEAD_RATE * 100) / 100;
}
