/* r68：UK Official Charts 规则（Official Charts Company / 公开规则与历史时间线）
 * - 单曲榜：2014-07-06 音频流媒体计入（100 流=1）；2017-01 统一 150 流=1；2017-07-07 起同一主艺人单周最多 3 首进榜 + ACR；
 *   2018-07-06 起视频流计入，并区分付费订阅 100 流 / 广告支持 600 流 = 1；ACR 为 200 / 1,200（流媒体贡献减半，销量不减半）。
 * - ACR：在榜满 9 周（最早第 10 周）且连续 3 周下滑（周环比为负且低于流媒体大盘变化）后触发；3 年内自动重置条件为涨幅
 *   超过大盘 25 个百分点；3 年以上旧作仅非圣诞且 3 年内未进榜时可按同一条件重置（游戏仅允许显式 oldResetEligible 时）。
 * - 专辑榜：2015-03 起音频流计入（SEA-2）：取流媒体最高 16 首（至少 7 首，5–6 首须全曲目有流），前 2 首中和为其余均值，
 *   总流 / 1,000 = 1 张专辑单位 + 纯销量；2023-01 起官方视频流同权。
 * 所有函数为纯函数；游戏内按「年内周次」近似历史日期，且以年代流媒体占比估算 ACR/SEA 的流媒体部分。 */

export interface UkStreamRatio {
  /** 付费订阅点播流折 1 单位所需次数；null = 该年流媒体不计入 */
  premium: number | null;
  /** 广告支持点播流折 1 单位所需次数；unified=true 时与 premium 相同 */
  adFunded: number | null;
  /** 2018-07-06 前付费/广告流不区分（统一比例） */
  unified: boolean;
}

export interface UkSingleAcrRule extends UkStreamRatio {
  enabled: boolean;
}

export interface UkAlbumStreamRule {
  audio: boolean;
  video: boolean;
  sea2: boolean;
  ratio: number;
  topTracks: number;
  neutralisedTracks: number;
  minTracks: number;
}

export const UK_ACR_DECLINE_WEEKS = 3;
export const UK_ACR_MIN_CHART_WEEKS = 10; // 在榜满 9 周，最早第 10 周
export const UK_ACR_RESET_PP = 0.25;
export const UK_ACR_MAX_AGE_WEEKS = 156; // 3 年

const clamp01 = (v: number) => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0);

/** 英国单曲榜 SCR（标准折算比例）：2014-07-06 音频流、2017-01 改 150:1、2018-07-06 起视频流并分 100/600 */
export function ukSingleScrFor(year: number, week = 26): UkStreamRatio {
  if (year < 2014 || (year === 2014 && week < 27)) return { premium: null, adFunded: null, unified: true };
  if (year < 2017) return { premium: 100, adFunded: 100, unified: true };
  if (year < 2018 || (year === 2018 && week < 27)) return { premium: 150, adFunded: 150, unified: true };
  return { premium: 100, adFunded: 600, unified: false };
}

/** 英国单曲榜 ACR：2017-07-07（年内第 27 周近似）起启用；最初 150→300（统一），2018-07-06 起 200/1,200 */
export function ukSingleAcrFor(year: number, week = 26): UkSingleAcrRule {
  const enabled = year > 2017 || (year === 2017 && week >= 27);
  if (!enabled) return { enabled: false, premium: null, adFunded: null, unified: true };
  if (year < 2018 || (year === 2018 && week < 27)) return { enabled: true, premium: 300, adFunded: 300, unified: true };
  return { enabled: true, premium: 200, adFunded: 1200, unified: false };
}

/** 同一主艺人单周进入英国单曲榜上限：2017-07-07 起 3 首（feat. 次要艺人不计入主艺人上限） */
export function ukSingleArtistCapFor(year: number, week = 26): number | null {
  return year > 2017 || (year === 2017 && week >= 27) ? 3 : null;
}

/** 英国单曲实体计榜格式历史上限（仅用于规则说明）：1990 前 5，1991-06 起 4，1995-04-02 起 3 */
export function ukFormatCapFor(year: number): number {
  if (year < 1991) return 5;
  if (year < 1995) return 4;
  return 3;
}

/** 英国专辑榜 SEA-2：2015-03 起音频流，2023-01 起官方视频流同权 */
export function ukAlbumStreamRuleFor(year: number, _week = 26): UkAlbumStreamRule {
  const audio = year >= 2015;
  const video = year >= 2023;
  return { audio, video, sea2: audio, ratio: 1000, topTracks: 16, neutralisedTracks: 2, minTracks: 7 };
}

/** 单曲流媒体在 UK 单曲消费中的年代占比估算（用于 ACR 只减半流媒体贡献而不减半销量） */
export function ukSingleStreamShareFor(year: number): number {
  if (year < 2014) return 0;
  const table: Record<number, number> = {
    2014: 0.05, 2015: 0.2, 2016: 0.45, 2017: 0.78, 2018: 0.84, 2019: 0.87, 2020: 0.89,
  };
  return table[year] ?? 0.9;
}

/** 专辑流媒体在 UK 专辑消费中的年代占比估算（用于 SEA-2 只作用于流媒体部分） */
export function ukAlbumStreamShareFor(year: number): number {
  if (year < 2015) return 0;
  const table: Record<number, number> = {
    2015: 0.3, 2016: 0.42, 2017: 0.52, 2018: 0.6, 2019: 0.67, 2020: 0.73,
    2021: 0.77, 2022: 0.8, 2023: 0.83, 2024: 0.86, 2025: 0.88,
  };
  return table[year] ?? 0.9;
}

/** 按 SCR/ACR 比例把付费流与广告流折成英国单曲榜单位；流媒体尚未计入的年代返回 null */
export function ukStreamingUnits(premiumStreams: number, adFundedStreams: number, ratio: UkStreamRatio): number | null {
  if (ratio.premium == null || !(ratio.premium > 0)) return null;
  const paid = Number.isFinite(premiumStreams) ? Math.max(0, premiumStreams) : 0;
  const ad = Number.isFinite(adFundedStreams) ? Math.max(0, adFundedStreams) : 0;
  if (ratio.unified) return (paid + ad) / ratio.premium;
  const adRatio = ratio.adFunded && ratio.adFunded > 0 ? ratio.adFunded : ratio.premium;
  return paid / ratio.premium + ad / adRatio;
}

/** ACR 对单曲榜单位的调整：只把流媒体贡献减半，销量部分保持 */
export function ukAcrApply(units: number, streamShare: number, acr: boolean): number {
  const u = Number.isFinite(units) ? Math.max(0, units) : 0;
  if (!acr) return u;
  const s = clamp01(streamShare);
  return u * (1 - s * 0.5);
}

export function ukAcrAdjustedUnits(units: number, year: number, acr: boolean, week = 26): number {
  if (!acr || !ukSingleAcrFor(year, week).enabled) return Number.isFinite(units) ? Math.max(0, units) : 0;
  return ukAcrApply(units, ukSingleStreamShareFor(year), true);
}

/** 同一主艺人单周 3 首上限：输入须已按榜分降序，保留每位主艺人前 cap 首 */
export function ukApplyArtistCap<T extends { artistId?: string; artist: string }>(entries: T[], cap: number | null): T[] {
  if (cap == null || !Number.isFinite(cap) || cap <= 0) return entries;
  const used = new Map<string, number>();
  const out: T[] = [];
  for (const e of entries) {
    const key = e.artistId || e.artist || '';
    const n = used.get(key) ?? 0;
    if (n < cap) {
      out.push(e);
      used.set(key, n + 1);
    }
  }
  return out;
}

export interface UkAcrDecisionInput {
  year: number;
  week?: number;
  weeksOnChart: number;
  prevUnits: number | null;
  currentUnits: number;
  marketWow: number;
  prevDeclineStreak: number;
  prevAcr: boolean;
  ageWeeks: number;
  isHoliday: boolean;
  /** 3 年以上旧作是否满足「过去 3 年未进 Top 100」的自动重置路径（游戏默认不启用，按永久 ACR 处理） */
  oldResetEligible?: boolean;
}

export interface UkAcrDecision {
  acr: boolean;
  declineStreak: number;
  wow: number | null;
  declined: boolean;
  reset: boolean;
  reason: 'before-acr' | 'scr' | 'acr-decline' | 'acr-older-3y' | 'acr-persist' | 'reset';
}

/** 英国单曲 ACR 单周状态机（纯函数） */
export function ukUpdateAcrState(opts: UkAcrDecisionInput): UkAcrDecision {
  const rule = ukSingleAcrFor(opts.year, opts.week ?? 26);
  if (!rule.enabled) return { acr: false, declineStreak: 0, wow: null, declined: false, reset: false, reason: 'before-acr' };
  const prev = opts.prevUnits;
  const cur = opts.currentUnits;
  const wow = prev != null && Number.isFinite(prev) && prev > 0 && Number.isFinite(cur) ? cur / prev - 1 : null;
  const mWow = Number.isFinite(opts.marketWow) ? opts.marketWow : 0;
  const declined = wow != null && wow < 0 && wow < mWow;
  const priorStreak = Math.max(0, opts.prevDeclineStreak);
  const streak = declined ? Math.min(UK_ACR_DECLINE_WEEKS, priorStreak + 1) : 0;
  const declineTrigger = opts.weeksOnChart >= UK_ACR_MIN_CHART_WEEKS && (streak >= UK_ACR_DECLINE_WEEKS || priorStreak >= UK_ACR_DECLINE_WEEKS);
  const jump = wow != null && wow - mWow >= UK_ACR_RESET_PP;
  const within3y = Number.isFinite(opts.ageWeeks) && opts.ageWeeks <= UK_ACR_MAX_AGE_WEEKS;
  const oldRoute = opts.ageWeeks > UK_ACR_MAX_AGE_WEEKS && !opts.isHoliday && !!opts.oldResetEligible;
  let acr = !!opts.prevAcr;
  let reset = false;
  let reason: UkAcrDecision['reason'] = 'scr';
  if (acr) {
    if (jump && (within3y || oldRoute)) {
      acr = false; reset = true; reason = 'reset';
    } else reason = 'acr-persist';
  } else if (opts.ageWeeks > UK_ACR_MAX_AGE_WEEKS) {
    acr = true; reason = 'acr-older-3y';
  } else if (declineTrigger) {
    acr = true; reason = 'acr-decline';
  }
  return { acr, declineStreak: reset ? 0 : streak, wow, declined, reset, reason };
}

/** 专辑 SEA-2 的流媒体部分调整 */
export function ukAlbumSea2AdjustedUnits(units: number, year: number, neutralisationFactor: number): number {
  const u = Number.isFinite(units) ? Math.max(0, units) : 0;
  if (year < 2015) return u;
  const share = clamp01(ukAlbumStreamShareFor(year));
  const f = Number.isFinite(neutralisationFactor) ? Math.max(0, Math.min(1, neutralisationFactor)) : 1;
  return u * (1 - share * (1 - f));
}

export interface UkAlbumSea2Result {
  streamUnits: number;
  applied: boolean;
  countedTracks: number;
  neutralisedTracks: number;
  note: string;
}

/** 官方 SEA-2 精确公式（逐曲流媒体次数）：取最高 16 首、前 2 首中和为其余均值、总流 / 1,000 = 专辑流媒体单位 */
export function ukAlbumSea2StreamUnits(tracks: number[]): UkAlbumSea2Result {
  const vals = (tracks ?? []).map((v) => (Number.isFinite(v) ? Math.max(0, v) : 0));
  const available = vals.length;
  const allPositive = available > 0 && vals.every((v) => v > 0);
  const applied = available >= 7 || (available >= 5 && available <= 6 && allPositive);
  if (!applied) {
    return {
      streamUnits: 0, applied: false, countedTracks: 0, neutralisedTracks: 0,
      note: '专辑 SEA-2：需至少 7 首可流媒体曲目（5–6 首专辑须全部曲目有播放），否则流媒体暂不计入专辑榜。',
    };
  }
  const positive = vals.filter((v) => v > 0).sort((a, b) => b - a).slice(0, 16);
  if (positive.length === 0) {
    return { streamUnits: 0, applied: true, countedTracks: 0, neutralisedTracks: 0, note: '专辑 SEA-2：无有效流媒体播放，流媒体单位 = 0。' };
  }
  let total = positive.reduce((a, b) => a + b, 0);
  let neutralised = 0;
  if (positive.length >= 3) {
    const rest = positive.slice(2);
    const avg = rest.reduce((a, b) => a + b, 0) / rest.length;
    total = Math.min(positive[0], avg) + Math.min(positive[1], avg) + rest.reduce((a, b) => a + b, 0);
    neutralised = 2;
  }
  return {
    streamUnits: total / 1000, applied: true, countedTracks: positive.length, neutralisedTracks: neutralised,
    note: `专辑 SEA-2：取最高 ${positive.length} 首（上限 16），前 ${neutralised} 首中和为其余均值，总流 / 1,000 = ${(total / 1000).toFixed(2)} 张。`,
  };
}

/** UK 榜单规则说明（按年代；放在规则页/地区榜口径与帮助中） */
export function ukChartRulesNote(year: number, _week = 26): string {
  const scr = ukSingleScrFor(year);
  const acr = ukSingleAcrFor(year);
  const parts: string[] = [];
  if (year < 2014) {
    parts.push('单曲榜按纯销量/下载排名（流媒体不计）');
  } else if (year === 2014) {
    parts.push('单曲榜：2014-07-06 前按纯销量；之后音频流媒体计入（当时统一 100 流 = 1 单位，视频流暂不计）');
  } else if (year <= 2016) {
    parts.push('单曲榜：音频流媒体统一 100 流 = 1 单位（2014-07-06 起）；视频流暂不计');
  } else if (year === 2017) {
    parts.push('单曲榜：2017-01 起音频流统一 150 流 = 1；2017-07-07 起同一主艺人单周最多 3 首进榜 + ACR（在榜满 9 周、连续 3 周低于流媒体大盘下滑，最早第 10 周起 300 流 = 1，只把流媒体贡献减半、销量照计）');
  } else if (year === 2018) {
    parts.push('单曲榜：2018-07-06 前统一 150 流 = 1；之后官方视频流计入并分付费 100 / 广告 600 流 = 1（SCR），ACR 200 / 1,200 流 = 1，同一主艺人单周最多 3 首进榜');
  } else {
    parts.push(`单曲榜 SCR：付费订阅 ${scr.premium} 流 / 广告支持 ${scr.adFunded} 流 = 1 单位（2018-07-06 起官方视频流同权）；ACR：在榜满 9 周（最早第 10 周）且连续 3 周下滑并低于流媒体大盘时，付费 ${acr.premium} / 广告 ${(acr.adFunded ?? 0).toLocaleString('en-US')} 流 = 1——只把流媒体贡献减半、销量照计；3 年内周涨幅超过大盘 25 个百分点可自动重置，超过 3 年自动 ACR（非圣诞旧作 3 年未进榜可重置）；同一主艺人单周最多 3 首进榜`);
  }
  if (year < 2015) {
    parts.push('专辑榜按纯销量/下载排名（不计流媒体，无 SEA-2）');
  } else if (year === 2015) {
    parts.push('专辑榜：2015-03 起音频流媒体按 SEA-2 计入——取最高 16 首（至少 7 首），前 2 首中和为其余均值，总流 / 1,000 = 1 张 + 纯销量；视频流暂不计（2023-01 起计入）');
  } else if (year < 2023) {
    parts.push('专辑榜 SEA-2：音频流媒体取最高 16 首（至少 7 首），前 2 首中和为其余均值，总流 / 1,000 = 1 张 + 纯销量；视频流暂不计（2023-01 起计入）');
  } else {
    parts.push('专辑榜 SEA-2：音频流与 2023-01 起的官方视频流同权——取最高 16 首（至少 7 首），前 2 首中和为其余均值，总流 / 1,000 = 1 张 + 纯销量');
  }
  if (year < 2000) {
    parts.push(`实体单曲计榜格式上限 ${ukFormatCapFor(year)} 个${year < 1991 ? '（1991-06 起降为 4）' : year < 1995 ? '（1995-04-02 起降为 3）' : '（现行另限 3 个数字 bundle）'}`);
  }
  return parts.join('；') + '。';
}
