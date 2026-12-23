/* r67：RIAA 金/白金/钻石唱片认证口径（与 Billboard 榜单折算分开）。
 * 真实规则（riaa.com / Billboard）：
 *  - 单曲：2013-05-09 起点播流媒体纳入数字单曲认证，当时 100 次点播流 = 1 单位；
 *    2016-02-01 起调整为 150 次点播流 = 1 单位。
 *  - 专辑：2016-02-01 前只计专辑销量（多碟按碟数倍计）；2016-02-01 起新增
 *    TEA（10 首曲目下载 = 1 张）与 SEA（1,500 次点播流 = 1 张，付费/广告/官方视频同权）。
 *  - RIAA 点播流不含电台式程序化被动播放（Pandora 电台等）；官方音频与官方视频均计。
 *  - 金唱片 50 万 / 白金 100 万 / 多白金 200 万起每百万一档 / 钻石 1,000 万。
 * 游戏按「结算当年」适用规则，不做同一年内的月日切换；旧存档兼容。
 */
import { clamp } from './rng';

export type RiaaKind = 'single' | 'album';

export interface RiaaCertRule {
  /** 多少条点播流折 1 认证单位；null = 当年流媒体不计入认证 */
  streamsPerUnit: number | null;
  /** 多少首曲目下载折 1 张专辑认证；null = 当年 TEA 不计入 */
  tracksPerAlbumUnit: number | null;
  /** 给规则百科 / 作品页展示的口径说明 */
  note: string;
}

export interface RiaaCertInputs {
  /** 实体 + 数字 + 俱乐部等已售出的专辑 / 单曲份数（单曲：份；专辑：张） */
  units: number;
  /** 点播流媒体次数（付费 + 广告 + 官方视频；不含程序化被动流） */
  onDemandStreams?: number;
  /** 同企划曲目数字下载次数（专辑 TEA 用；2016 前不计） */
  trackSales?: number;
  /** 多碟规格（2CD/3CD/4CD，认证按销量倍数折算；不影响 TEA/SEA 倍数） */
  discMult?: number;
}

export function riaaCertRuleFor(year: number, kind: RiaaKind): RiaaCertRule {
  if (kind === 'single') {
    if (year < 2013) {
      return {
        streamsPerUnit: null,
        tracksPerAlbumUnit: null,
        note: 'RIAA 单曲认证：仅计实体 / 数字销量；点播流媒体要到 2013-05-09 才纳入认证。',
      };
    }
    if (year <= 2015) {
      return {
        streamsPerUnit: 100,
        tracksPerAlbumUnit: null,
        note: 'RIAA 单曲认证（2013-05-09 至 2016-01-31）：销量 + 每 100 次点播流媒体 = 1 单位（付费/广告/官方视频均计；程序化被动流不计）。',
      };
    }
    return {
      streamsPerUnit: 150,
      tracksPerAlbumUnit: null,
      note: 'RIAA 单曲认证（2016-02-01 起）：销量 + 每 150 次点播流媒体 = 1 单位（付费/广告/官方视频均计；程序化被动流不计）。',
    };
  }
  if (year < 2016) {
    return {
      streamsPerUnit: null,
      tracksPerAlbumUnit: null,
      note: 'RIAA 专辑认证：2016-02-01 前只计专辑销量 × 多碟规格；曲目下载（TEA）与流媒体（SEA）都尚未计入专辑认证。',
    };
  }
  return {
    streamsPerUnit: 1500,
    tracksPerAlbumUnit: 10,
    note: 'RIAA 专辑认证（2016-02-01 起）：专辑销量 × 多碟规格 + TEA（10 首曲目下载 = 1）+ SEA（每 1,500 次点播流媒体 = 1；付费/广告/官方视频同权，无 Billboard 权重差异；程序化被动流不计）。',
  };
}

export function riaaCertUnitsFor(year: number, kind: RiaaKind, inputs: RiaaCertInputs): number {
  const rule = riaaCertRuleFor(year, kind);
  const rawUnits = Number.isFinite(inputs.units) ? Math.max(0, inputs.units) : 0;
  const streams = Number.isFinite(inputs.onDemandStreams) ? Math.max(0, inputs.onDemandStreams as number) : 0;
  const trackSales = Number.isFinite(inputs.trackSales) ? Math.max(0, inputs.trackSales as number) : 0;
  if (kind === 'single') {
    const streamPart = rule.streamsPerUnit ? streams / rule.streamsPerUnit : 0;
    return rawUnits + streamPart;
  }
  const mult = clamp(Number.isFinite(inputs.discMult) && (inputs.discMult as number) > 0 ? (inputs.discMult as number) : 1, 1, 4);
  let total = rawUnits * mult;
  if (rule.tracksPerAlbumUnit) total += trackSales / rule.tracksPerAlbumUnit;
  if (rule.streamsPerUnit) total += streams / rule.streamsPerUnit;
  return total;
}
