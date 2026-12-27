/* 年代规则：榜单公式（按年份平滑过渡）、市场参考值、历史总榜系数、发行格式、宣传渠道、特别企划 */
import { ChannelId, EraTheme, GenreId, EditionType, FormatId, SpecialId, Artist, GameState, Track } from './types';
import { evalCurve, clamp } from './rng';
import type { PointsPart, Release, WeekMetrics } from './types';
import { genreFamilyOf, genreKinOf } from './genres';

export type FormulaKey = 'sales' | 'airplay' | 'jukebox' | 'streams';

export interface ChartComponent {
  key: FormulaKey;
  weight: number;
  ref: number; // 参考值：达到该值即拿满该分项权重
  unit: string; // 单位说明
}

/* --------------------------- 主题章节（叙事与美术） --------------------------- */

export interface EraDef {
  id: string;
  from: number;
  to: number;
  name: string;
  tagline: string;
  desc: string;
  singleChartName: string;
  albumChartName: string;
  albumMode: 'pure' | 'consumption_1500' | 'consumption_1250';
  theme: EraTheme;
}

export const ERAS: EraDef[] = [
  {
    id: 'e1950', from: 1950, to: 1957,
    name: '畅销榜时代', tagline: '实体为王 · 留声机与点唱机',
    desc: '战后唱片业迎来黄金期，45 转单曲与密纹黑胶 LP 成为主角。榜单几乎完全由实体唱片销量决定，点唱机与电台只是配角；电视正在走进千家万户，但电视打歌还未成为主流。',
    singleChartName: '畅销单曲榜', albumChartName: '畅销专辑榜', albumMode: 'pure',
    theme: { accent: '#b5442c', accent2: '#2f6f68', gold: '#c08a2e', heroFrom: '#7d2a1c', heroTo: '#c5643a', chip: '#f3d9c4', decor: 'sunburst' },
  },
  {
    id: 'e1958', from: 1958, to: 1969,
    name: 'Hot 100 创刊', tagline: '摇滚革命 · 电台与实体平分秋色',
    desc: '1958 年，Billboard 把唱片销量与电台点播合并为全新的 Hot 100（点唱机只在创刊初期短暂计入，1959 年前后被逐出）。摇滚乐引爆青春风暴，英伦入侵席卷全美；电视打歌成为歌手走红的必经之路，一张专辑也开始能卖出惊人的数字。',
    singleChartName: 'Hot 100', albumChartName: 'Billboard 200', albumMode: 'pure',
    theme: { accent: '#c14a2a', accent2: '#7a6a2f', gold: '#c8962e', heroFrom: '#8a3a1c', heroTo: '#d6833d', chip: '#f6dcc0', decor: 'stripes' },
  },
  {
    id: 'e1970', from: 1970, to: 1979,
    name: 'FM 与迪斯科', tagline: '专辑时代 · 舞池革命',
    desc: 'FM 立体声电台与高保真音响普及，专辑开始比单曲更赚钱。迪斯科、放克与华丽摇滚轮番登场，唱片公司愿意花大钱把艺人送进录音棚——只要他们能写出一张完整的专辑。',
    singleChartName: 'Hot 100', albumChartName: 'Billboard 200', albumMode: 'pure',
    theme: { accent: '#b9771f', accent2: '#8a3d2a', gold: '#d3a237', heroFrom: '#7a4318', heroTo: '#cf8d36', chip: '#f4e0b5', decor: 'vinyl' },
  },
  {
    id: 'e1980', from: 1980, to: 1989,
    name: 'MTV 与磁带', tagline: '视觉先行 · 随身听浪潮',
    desc: 'MTV 开播，音乐录影带成为超级宣传武器：拍一支酷 MV，电台与唱片店都会为你开门。磁带随身听让专辑销量冲向新高，合成器流行与流行金属占领排行榜。',
    singleChartName: 'Hot 100', albumChartName: 'Billboard 200', albumMode: 'pure',
    theme: { accent: '#d13c8a', accent2: '#1f8fa8', gold: '#e6b84a', heroFrom: '#3d1e66', heroTo: '#c03a86', chip: '#f2d3e8', decor: 'grid' },
  },
  {
    id: 'e1990', from: 1990, to: 1998,
    name: 'SoundScan 实销时代', tagline: '条形码革命 · 单曲的黄金年代',
    desc: '1991 年，SoundScan 开始用条形码统计每周真实销量，榜单造假成为历史。CD 与磁带单曲卖得火热：一张热门单曲往往搭配多首 B 面与混音版本，粉丝会为不同版本反复购买。电台与实销同样重要。',
    singleChartName: 'Hot 100', albumChartName: 'Billboard 200', albumMode: 'pure',
    theme: { accent: '#4d3fae', accent2: '#1f8a88', gold: '#c9a03c', heroFrom: '#231b5c', heroTo: '#5a49b5', chip: '#ddd9f4', decor: 'dots' },
  },
  {
    id: 'e1999', from: 1999, to: 2004,
    name: '电台统治时代', tagline: '实体单曲崩塌 · 得电台者得天下',
    desc: 'CD 单曲价格虚高、实体单曲市场崩塌，而数字下载还没被计入榜单——这是电台的绝对黄金时代。Hot 100 约四分之三的点数来自电台播放，只要打进全国电台播放列表，就能统治榜单长达数月。',
    singleChartName: 'Hot 100', albumChartName: 'Billboard 200', albumMode: 'pure',
    theme: { accent: '#3a7bb5', accent2: '#c46a2b', gold: '#d0b04b', heroFrom: '#173a5e', heroTo: '#4a8cc7', chip: '#d4e4f3', decor: 'stripes' },
  },
  {
    id: 'e2005', from: 2005, to: 2012,
    name: '数字下载时代', tagline: 'iTunes 革命 · 单曲重新崛起',
    desc: 'iPod 与 iTunes 改变了听歌方式，数字单曲销量首次计入 Hot 100，与电台收听分庭抗礼。你可以只花 99 美分买一首歌，不必再买整张专辑；社交网络与网络视频也开始成为歌手必须经营的新阵地。',
    singleChartName: 'Hot 100', albumChartName: 'Billboard 200', albumMode: 'pure',
    theme: { accent: '#2f7fd0', accent2: '#8b95a8', gold: '#c2c9d6', heroFrom: '#1b2f4f', heroTo: '#3f86d2', chip: '#d7e3f2', decor: 'grid' },
  },
  {
    id: 'e2013', from: 2013, to: 2017,
    name: '流媒体崛起 · YouTube 时代', tagline: '视频引爆流行 · 网红造星',
    desc: '2013 年，流媒体播放首次计入 Hot 100！YouTube 等视频平台的权重极高：一支爆红的官方 MV，或与网红合作的恶搞视频，就能让单曲一夜起飞。数字下载仍占一席之地，电台影响力继续下滑。专辑榜从 2014 年起把数字单曲销量与流媒体折算为“消费量”。',
    singleChartName: 'Hot 100', albumChartName: 'Billboard 200', albumMode: 'consumption_1500',
    theme: { accent: '#e0393e', accent2: '#2c2c34', gold: '#f0c14b', heroFrom: '#22222a', heroTo: '#d43a3e', chip: '#f0d9d9', decor: 'dots' },
  },
  {
    id: 'e2018', from: 2018, to: 2029,
    name: '流媒体换算时代', tagline: '播放即销量 · TikTok 与歌单的天下',
    desc: '流媒体成为 Hot 100 的绝对核心：付费订阅播放权重最高，广告支持的音频次之，视频播放权重最低。专辑榜采用全新的消费量规则——1250 次付费播放或 3750 次广告播放折算 1 张专辑，10 首数字单曲折算 1 张专辑。TikTok 挑战赛与流媒体首页推荐位成为造星机器，实体唱片则成了粉丝收藏品。',
    singleChartName: 'Hot 100', albumChartName: 'Billboard 200', albumMode: 'consumption_1250',
    theme: { accent: '#7c4dff', accent2: '#00c2a8', gold: '#ffd166', heroFrom: '#1a1238', heroTo: '#5b3bd6', chip: '#e3dcff', decor: 'wave' },
  },
  {
    id: 'e2030', from: 2030, to: 2099,
    name: '后流媒体时代', tagline: '算法、互动与虚拟舞台',
    desc: '流媒体依然是流行音乐的血液，但规则仍在流动：2026 年 YouTube 因付费/广告流权重分歧暂停向 Billboard 报送数据，2027 年和解回归且广告流权重上调；互动内容、虚拟演出与社交化听歌继续重新分配注意力。无论形式怎么变，好歌、抓耳的副歌与愿意为你反复播放的听众，永远是最硬的通货。',
    singleChartName: 'Hot 100', albumChartName: 'Billboard 200', albumMode: 'consumption_1250',
    theme: { accent: '#00a896', accent2: '#ff6b9d', gold: '#ffd166', heroFrom: '#062a2b', heroTo: '#0a7d7a', chip: '#cdeeea', decor: 'wave' },
  },
];

export function eraForYear(year: number): EraDef {
  for (const e of ERAS) if (year >= e.from && year <= e.to) return e;
  return ERAS[ERAS.length - 1];
}

export function nextEra(year: number): EraDef | null {
  const e = eraForYear(year);
  const idx = ERAS.findIndex((x) => x.id === e.id);
  return idx >= 0 && idx < ERAS.length - 1 ? ERAS[idx + 1] : null;
}

export function eraById(id: string): EraDef {
  return ERAS.find((e) => e.id === id) ?? ERAS[0];
}

export function albumModeFor(year: number): 'pure' | 'consumption_1500' | 'consumption_1250' {
  if (year >= 2018) return 'consumption_1250';
  if (year >= 2014) return 'consumption_1500';
  return 'pure';
}

/* --------------------------- 单曲榜折算规则（按年份平滑过渡） --------------------------- */

export type ConversionKey = 'sales' | 'airplay' | 'jukebox' | 'paid' | 'ad' | 'programmed' | 'video';

export interface ConversionRow {
  key: ConversionKey;
  label: string;
  short: string;
  metricLabel: string;
  divisor: number;     // 多少指标折合 1 单位（sales 固定 1）
  coefficient: number; // 每单位指标对应点数
  note: string;
  typicalShare: number; // 参考量级下该分项点数占比（0-1，用于说明）
}

/* 分项“满分参考值”按年份平滑变化（用于对手量级、参考占比与 UI 说明）
 * US 单曲/专辑销量参考（每周，纯销量口径；已按 RIAA/SoundScan/Luminate 史实校准，各年代量级截然不同）：
 *  - 单曲：1950s 45rpm 起量 → 1960s 单曲黄金期（Beatles/Elvis 等，最高）→ 1970s–80s 逐渐让位专辑 → 1991 SoundScan 低谷 →
 *    1995–1998 CD/Maxi 单曲回潮 → 1999–2004 实体单曲崩塌（2000 全美单曲出货仅 5,300 万，2004 约 3,100 万 CD 单曲；
 *    1999「Smooth」约 150 万为最后百万级实体单曲；2000 后实体单曲盘近乎停发，顶流手动压货也仅几万至十几万累计；2005 起数字下载爆发（2012 全美数字单曲 13.36 亿）→ 2013+ 流媒体时代纯下载逐年萎缩，销量主体改为等效销量（销量+音频流/100 或 150）。
 *  - 专辑：1950s LP 起步 → 1960s 晚期–70s 摇滚/创作歌手 LP 黄金期 → 1985–2000 CD 换机潮峰值（2000 全美专辑 7.85 亿、历史最高）→
 *    2005 后数字下载 + 盗版冲击下滑（2008 4.28 亿、2012 3.16 亿）→ 2014+ 流媒体消费量时代纯专辑销量继续腰斩（2020 1.02 亿、2024–25 约 0.95 亿），
 *    但 SEA/TEA 折算让等效销量回升。 */
const REF_SALES: [number, number][] = [
  [1950, 200000], [1955, 240000], [1958, 300000], [1962, 360000], [1965, 380000], [1968, 320000],
  [1972, 300000], [1976, 260000], [1980, 220000], [1984, 240000], [1988, 250000], [1991, 300000],
  [1993, 370000], [1995, 480000], [1997, 560000], [1998, 420000], [1999, 90000], [2000, 35000],
  [2001, 20000], [2002, 14000], [2003, 10000], [2004, 80000], [2005, 180000], [2006, 250000],
  // r100.6 锚点重定：REF_SALES = 「典型冠军周」而不是「历史最大周」。数字下载时代此前把一年里最大的那一周（68–69 万）
  // 当成了每周的冠军线，导致全链（对手强度、玩家单曲、大热线、各类门槛）集体虚高 2 倍+：
  // 2008 周冠平均约 25–35 万（史上最大首周 33.5 万 Live Your Life）、2010/2012 约 25–30 万；
  // 2013 后纯销萎缩，2020 起冠军周纯销 1–3 万、2023+ 约 1–2 万。
  [2008, 300000], [2010, 290000], [2012, 290000], [2013, 200000], [2015, 130000], [2017, 70000],
  [2018, 50000], [2020, 30000], [2023, 20000], [2026, 12000], [2040, 11000],
];
const REF_AIRPLAY: [number, number][] = [
  [1950, 20], [1958, 50], [1965, 60], [1975, 70], [1982, 78], [1992, 80], [1998, 85], [1999, 95], [2001, 100],
  [2004, 98], [2008, 95], [2012, 92], [2015, 88], [2018, 78], [2022, 72], [2026, 68], [2030, 66], [2050, 60],
];
const REF_JUKEBOX: [number, number][] = [[1950, 30], [1958, 32], [1960, 32]];
const REF_STREAMS_W: [number, number][] = [
  [2012, 0], [2013, 12], [2015, 16], [2017, 20], [2018, 32], [2020, 40], [2024, 42], [2026, 43], [2030, 43], [2050, 44],
];
const REF_STREAMS_RAW: [number, number][] = [
  [2012, 0], [2013, 24], [2015, 32], [2017, 38], [2018, 48], [2020, 58], [2024, 62], [2026, 63], [2030, 64], [2050, 66],
];
/* r100.2 修订：REF_ALBUM 整体校准为 0.56×（在固定高质量 80/80 + 成熟制造产能下，强艺人美国 156 周累计回到现实区间：
 *  1964 约 440 万、1984 约 670 万、1999 约 590 万、2012 约 190 万；此前校准被小作坊 17.5 万张/周产能与随机低质量掩盖了真实需求上限）。 */
const REF_ALBUM: [number, number][] = [
  [1950, 40000], [1955, 52000], [1960, 90000], [1965, 138000], [1968, 162000], [1972, 129000],
  [1976, 157000], [1980, 168000], [1984, 168000], [1988, 179000], [1992, 185000], [1995, 194000],
  [1998, 190000], [2000, 168000], [2002, 140000], [2004, 120000], [2005, 115000], [2008, 112000],
  [2010, 90000], [2012, 54000], [2013, 53000], [2014, 50000], [2016, 48000], [2018, 29000], [2020, 20000],
  [2023, 17000], [2026, 16000], [2030, 15000], [2050, 13500],
];

export type RefsForYear = { sales: number; airplay: number; jukebox: number; streamsWeighted: number; streamsRaw: number; album: number };
// r54 性能：refsFor / streamMixFor / conversionRows 都是「纯年份函数」，但此前每周被对手指标、折算与 UI 调用数百次并反复 new 对象。
// 缓存后按年份只算一次（返回值只读；调用方均不修改这些对象）。
const refsCache = new Map<number, RefsForYear>();
export function refsFor(year: number): RefsForYear {
  const hit = refsCache.get(year);
  if (hit) return hit;
  const v: RefsForYear = {
    sales: evalCurve(REF_SALES, year),
    airplay: evalCurve(REF_AIRPLAY, year),
    jukebox: year <= 1958 ? evalCurve(REF_JUKEBOX, year) : 0, // r65：Billboard 于 1957 年停刊点唱机榜、1958–59 年将点唱机逐出 Hot 100（1959 起不再计入）
    streamsWeighted: Math.max(0, evalCurve(REF_STREAMS_W, year)),
    streamsRaw: Math.max(0, evalCurve(REF_STREAMS_RAW, year)),
    album: evalCurve(REF_ALBUM, year),
  };
  if (refsCache.size > 256) refsCache.clear();
  refsCache.set(year, v);
  return v;
}

/** 电台听众折算：多少人次听众 = 1 点（按 Billboard Hot 100 点数量级校准，r100.1）
 *  - 1958 前：按旧榜折算的 1/10 归一（避免早期点数动辄数十万），保持销量/电台相对比例；
 *  - 1991–2004：Billboard 官方口径 Radio 听众 ÷ 10,000（2005-02-12 Billboard 确认“仍除以 10,000”）；
 *  - 2013 起：ChartEssentials / Talk of the Charts 估算的 Hot 100 公式（约 ÷7,500 → ÷6,000 → ÷8,000）。 */
const AIRPLAY_DIVISOR: [number, number][] = [
  [1950, 17000], [1957, 15000], [1958, 2350], [1970, 2330], [1979, 2400], [1980, 2880], [1990, 3200],
  [1991, 10000], [2004, 10000], [2007, 10000], [2012, 10000],
  [2013, 7500], [2015, 6750], [2018, 6000], [2021, 6000], [2022, 7000], [2023, 8000], [2050, 8000],
];
/** 单曲销量折算除数（份销量 → 点数，Hot 100 点数量级）：
 *  - 1991–2004：实体单曲销量 ÷10（Billboard 2005 说明“实体单曲此前除以 10”）；
 *  - 2005-02 数字下载计入：销量 ÷5（2005-02-12 Billboard）；
 *  - 2007-08 起：销量 ÷10（2007-08-04 Billboard，数字下载激增后下调销量权重）；2013 起回到 ÷5（ChartEssentials/TOTC 2020 口径）；
 *  - 2022-01 起 ÷7.5 → 2022-11 起 ÷10（ChartEssentials / Firebird 2023：抑制核心粉丝冲首周）。 */
const SALES_DIVISOR: [number, number][] = [
  [1950, 10], [1991, 10], [2004, 10], [2005, 5], [2007.55, 5], [2007.65, 10], [2012.9, 10],
  [2013, 5], [2021, 5], [2022, 7.5], [2022.9, 10], [2050, 10],
];
const JUKEBOX_DIVISOR: [number, number][] = [[1950, 12800], [1958, 13330], [1965, 18000], [1969, 26000], [1970, 40000]];

function streamDivisors(year: number): { paid: number; ad: number; programmed: number | null; video: number | null } | null {
  if (year < 2013) return null;
  if (year <= 2017) {
    // 2013–2017：流媒体计入初期，付费/广告/YouTube 视频同权（Hot 100 点数口径 ~1,250 流 = 1 点）
    return { paid: 1250, ad: 1250, programmed: null, video: 1250 };
  }
  if (year <= 2022) {
    // 2018–2022：付费 1.0 / 广告·官方视频 2/3 / 程序化被动 1/2（Talk of the Charts 2020 估算：1250 / 1875 / 2500）
    return { paid: 1250, ad: 1875, programmed: 2500, video: 1875 };
  }
  if (year <= 2025) {
    // 2023–2025：ChartEssentials / Firebird 估算的 Hot 100 公式：付费 1,250 / 免费 3,750 / 被动 5,000 / 视频按免费档
    return { paid: 1250, ad: 3750, programmed: 5000, video: 3750 };
  }
  if (year === 2026) {
    // 2026 新规：付费:广告由 1:3 收窄至 1:2.5（Luminate 100 : 250 : 400）→ 换算到 Hot 100 点数口径；
    // 2026 年 YouTube 因权重分歧暂停报送，视频流不计入 Hot 100 点数。
    return { paid: 1250, ad: 3125, programmed: 5000, video: null };
  }
  // 2027 新规：YouTube 回归，付费:广告:视频:被动 = 1 : 2/3 : 2/3 : 0.4（Luminate 100 : 150 : 150 : 250）
  return { paid: 1250, ad: 1875, programmed: 3125, video: 1875 };
}

const STREAM_PAID_CURVE: [number, number][] = [[2013, .36], [2016, .39], [2017, .40], [2018, .50], [2024, .52], [2026, .48], [2050, .46]];
const STREAM_AD_CURVE: [number, number][] = [[2013, .14], [2016, .13], [2017, .13], [2018, .20], [2025, .19], [2026, .18], [2050, .17]];
const STREAM_PROG_CURVE: [number, number][] = [[2013, 0], [2017, 0], [2018, .07], [2025, .08], [2026, .16], [2050, .20]];
const streamMixCache = new Map<number, { paid: number; ad: number; video: number; programmed: number }>();
/** 各年代原始流媒体的典型构成（用于参考占比与对手指标拆分） */
export function streamMixFor(year: number): { paid: number; ad: number; video: number; programmed: number } {
  const hit = streamMixCache.get(year);
  if (hit) return hit;
  let out: { paid: number; ad: number; video: number; programmed: number };
  if (year < 2013) out = { paid: 0, ad: 0, video: 0, programmed: 0 };
  else {
    const paid = evalCurve(STREAM_PAID_CURVE, year);
    const ad = evalCurve(STREAM_AD_CURVE, year);
    let programmed = evalCurve(STREAM_PROG_CURVE, year);
    if (year < 2017.5) programmed = 0;
    const video = 1 - paid - ad - programmed;
    const total = paid + ad + video + programmed;
    out = { paid: paid / total, ad: ad / total, video: video / total, programmed: programmed / total };
  }
  if (streamMixCache.size > 256) streamMixCache.clear();
  streamMixCache.set(year, out);
  return out;
}

/** 按年代权重加权的等效流媒体（付费=1；2018–2025 广告/视频 0.67、被动 0.5；2026+ 广告/视频 0.4、被动 0.25） */
/** r97：曲目时长随年代变化（秒）。1950s 45 转单曲约 2:15、1970s–80s 专辑迈向 3:30–4:00、1990s CD 时代 4:00+、2020s 流媒体 / 短视频时代回落到 ~3:00 */
export const TRACK_DURATION_ERA: [number, number][] = [[1950, 138], [1960, 150], [1970, 190], [1980, 225], [1990, 250], [2000, 235], [2010, 225], [2015, 208], [2020, 185], [2040, 180]];

/** 生成符合年代（与曲风 / 单曲 / filler 修正）的曲目时长（秒） */
export function rollTrackDuration(rng: { range: (a: number, b: number) => number }, year: number, genre?: GenreId, opts: { filler?: boolean; single?: boolean } = {}): number {
  const base = evalCurve(TRACK_DURATION_ERA, year);
  const shortGenres = ['hiphop', 'trap', 'pop', 'rnb', 'kpop', 'jpop', 'citypop', 'synthpop', 'reggaeton'];
  const longGenres = ['classical', 'jazz', 'metal', 'rock', 'progrock', 'edm', 'house', 'disco', 'punk', 'grunge'];
  const fam = genre ? genreFamilyOf(genre) : undefined;
  const gf = genre && (shortGenres.includes(genre) || ['pop', 'hiphop', 'rnb', 'latin'].includes(fam ?? '')) ? 0.94
    : genre && (longGenres.includes(genre) || ['rock', 'metal', 'jazz', 'classical', 'edm'].includes(fam ?? '')) ? 1.10 : 1;
  const shape = opts.filler ? 0.82 : opts.single ? 0.94 : 1;
  const v = base * gf * shape * rng.range(0.76, 1.24);
  return Math.round(Math.max(90, Math.min(opts.single ? 420 : 600, v)));
}

/** r99：每年市场销量波动（不同年份专辑/单曲销量不一样；含历史大事件：2001 实体下滑、2008 金融危机、2020 流媒体爆发等） */
const MARKET_EVENT_YEARS: Record<number, number> = { 1959: 1.04, 1964: 1.06, 1978: 0.94, 1982: 0.94, 1991: 1.03, 1998: 1.05, 2000: 1.04, 2001: 0.94, 2003: 0.93, 2008: 0.91, 2009: 0.93, 2014: 0.92, 2016: 0.96, 2020: 1.06, 2021: 0.97, 2023: 1.03, 2026: 0.97 };
export function annualMarketVariation(year: number, kind: 'album' | 'single' = 'album'): number {
  const y = Math.round(year);
  const seed = y * (kind === 'album' ? 12.9898 : 78.233);
  const h = Math.abs(Math.sin(seed) * 43758.5453) % 1;
  const base = 0.92 + h * 0.16; // 年度确定性波动 0.92–1.08（专辑 / 单曲两套不同序列）
  const ev = MARKET_EVENT_YEARS[y] ?? 1;
  return Math.round(Math.min(1.14, Math.max(0.84, base * ev)) * 1000) / 1000;
}

/** r99：当红合作加成（One Sweet Day 效应）——feat 当红歌手大幅拉升电台 / 流媒体与榜单点数，但专辑单曲销量本身不一定暴涨 */
export function hotFeatBoost(s: GameState, _artist: Artist, track: Track | undefined, _year: number): { radioMult: number; streamMult: number; salesMult: number; hot: boolean; featName?: string } {
  if (!track || !track.feat) return { radioMult: 1, streamMult: 1, salesMult: 1, hot: false };
  const f = track.feat;
  let hot = false;
  if (f.artistId) {
    const pa = s.artists.find((a) => a.id === f.artistId);
    if (pa) {
      hot = (pa.fame ?? 0) >= 65 || s.releases.some((r) => r.artistId === pa.id && r.launched && r.releaseAbsWeek >= s.date.absWeek - 52 && ((r.kind === 'single' && (r.peakSingle ?? 999) <= 25) || (r.kind === 'album' && (r.peakAlbum ?? 999) <= 10)));
    } else {
      hot = s.rivals.activeSingles.some((r) => r.artistId === f.artistId && !r.ended) || s.rivals.activeAlbums.some((r) => r.artistId === f.artistId && !r.ended);
    }
  } else {
    hot = ((f.bonusQ ?? 0) + (f.bonusH ?? 0) >= 4) || (f.fee ?? 0) >= 15000;
  }
  if (hot) {
    const ct = f.collabType ?? 'feat';
    const m = ct === 'duet' ? { radioMult: 1.28, streamMult: 1.16, salesMult: 1.0 } : ct === 'and' ? { radioMult: 1.25, streamMult: 1.14, salesMult: 1.0 } : { radioMult: 1.22, streamMult: 1.12, salesMult: 1.0 };
    return { ...m, hot: true, featName: f.name };
  }
  const ct2 = f.collabType ?? 'feat';
  const coldM = ct2 === 'duet' ? { radioMult: 1.08, streamMult: 1.05, salesMult: 1.01 } : ct2 === 'and' ? { radioMult: 1.07, streamMult: 1.045, salesMult: 1.01 } : { radioMult: 1.06, streamMult: 1.04, salesMult: 1.01 };
  return { ...coldM, hot: false, featName: f.name };
}

/** 折算流媒体点数（r95）：把 weightedStreams 按当年付费流除数折算为 Hot 100 点数单位 */
export function streamPointsFor(streamsWeighted: number, year: number): number {
  const sd = streamDivisors(year);
  if (!sd) return 0;
  return Math.max(0, streamsWeighted) / Math.max(1, sd.paid) * HOT100_POINT_SCALE;
}

export function weightedStreams(s: { paid: number; ad: number; video: number; programmed?: number }, year: number): number {
  const prog = s.programmed ?? 0;
  if (year <= 2017) return s.paid + s.ad + s.video;
  if (year <= 2025) return s.paid + 0.67 * (s.ad + s.video) + 0.5 * prog;
  if (year === 2026) return s.paid + 0.4 * s.ad + 0.25 * prog; // 2026：YouTube 暂停报送，视频流不计入 Hot 100
  return s.paid + (2 / 3) * (s.ad + s.video) + 0.4 * prog; // 2027：YouTube 回归，广告/视频权重升至 2/3
}

/** r100.3：Hot 100 点数归一化倍率——Billboard 原始分项点（销量÷10、电台÷8,000、付费流÷1,250 …）再整体 ÷150，
 *  归一至 Talk of the Charts / 社区预测榜的「冠军约 200–400 点」量级（2023 参考冠军 ≈ 306 点、2026 ≈ 277 点）。 */
export const HOT100_POINT_SCALE = 1 / 150;

type RawConversionRow = ConversionRow & { refPoints: number };

function buildConversionRows(year: number): RawConversionRow[] {
  const sd = streamDivisors(year);
  const salesDiv = evalCurve(SALES_DIVISOR, year);
  const airDiv = evalCurve(AIRPLAY_DIVISOR, year);
  const mix = streamMixFor(year);
  const refs = refsFor(year);
  const rows: (Omit<ConversionRow, 'typicalShare'> & { refPoints: number })[] = [];
  // r100.3：分项按 Billboard 原始 Hot 100 口径计算后整体 × HOT100_POINT_SCALE（÷150）归一至 Talk of the Charts 百点制
  const salesNote = year < 1991 ? `1958–1991 历史榜按榜单积分口径归一至 Hot 100 点数量级：销量 ÷${Math.round(salesDiv)}`
    : year < 2005 ? `实体单曲销量 ÷10（Billboard 2005 说明：实体单曲此前除以 10）`
    : year < 2008 ? `实体/数字单曲销量 ÷5（2005-02 数字下载计入后；2007-08 起再调回 ÷10）`
    : year < 2013 ? `单曲销量 ÷10（2007-08 起数字下载激增，销量权重下调）`
    : year < 2022 ? `数字/实体单曲销量 ÷5（ChartEssentials / Talk of the Charts 估算）`
    : year < 2023 ? `单曲销量 ÷7.5（2022 过渡：11 月起 ÷10）`
    : `数字/实体单曲销量 ÷10（2023 起抑制核心粉丝销量冲首周）`;
  rows.push({
    key: 'sales', label: '数字 / 实体单曲销量', short: '销量', metricLabel: '份', divisor: salesDiv, coefficient: HOT100_POINT_SCALE / salesDiv,
    note: salesNote,
    refPoints: refs.sales * HOT100_POINT_SCALE / salesDiv,
  });
  const airNote = year < 1991 ? `电台听众 ÷${Math.round(airDiv)}（历史榜按原折算比例统一缩小 10 倍至 Hot 100 点数量级）`
    : year < 2005 ? `电台听众 ÷10,000（Billboard 官方口径：1 亿听众 ≈ 10,000 点；电台统治时代）`
    : year < 2013 ? `电台听众 ÷10,000（Billboard 2005/2007 口径）`
    : year < 2018 ? `电台听众 ÷${Math.round(airDiv)}（ChartEssentials 估算）`
    : year < 2022 ? `电台听众 ÷6,000（Talk of the Charts 2020 估算）`
    : year < 2023 ? `电台听众 ÷7,000（2022 过渡）`
    : `电台听众 ÷8,000（ChartEssentials / Firebird 2023 起估算）`;
  rows.push({
    key: 'airplay', label: '电台播放听众人次', short: '电台', metricLabel: '百万听众', divisor: airDiv, coefficient: 1e6 * HOT100_POINT_SCALE / airDiv,
    note: airNote,
    refPoints: refs.airplay * 1e6 * HOT100_POINT_SCALE / airDiv,
  });
  if (year <= 1958) {
    const jd = evalCurve(JUKEBOX_DIVISOR, year);
    rows.push({
      key: 'jukebox', label: '点唱机播放指数', short: '点唱机', metricLabel: '百万指数', divisor: jd, coefficient: 1e6 * HOT100_POINT_SCALE / jd,
      note: '餐厅、酒吧点唱机播放折算（r65 校准：1957 年停刊点唱机榜，1958–59 年逐出 Hot 100；1959 起不计入；r100.3 归一至百点制）',
      refPoints: refs.jukebox * 1e6 * HOT100_POINT_SCALE / jd,
    });
  }
  if (sd) {
    const refStreamsM = refs.streamsRaw; // 百万次
    rows.push({
      key: 'paid', label: '付费订阅主动点播流', short: '付费流', metricLabel: '次播放', divisor: sd.paid, coefficient: HOT100_POINT_SCALE / sd.paid,
      note: year >= 2018 ? `付费订阅主动点播流 ÷${Math.round(sd.paid)}（权重 1.0；ChartEssentials 口径）` : `流媒体计入初期，付费与广告、视频同权；÷${Math.round(sd.paid)} 折算至 Hot 100 点数量级`,
      refPoints: refStreamsM * 1e6 * mix.paid * HOT100_POINT_SCALE / sd.paid,
    });
    rows.push({
      key: 'ad', label: '免费广告档主动点播流', short: '广告流', metricLabel: '次播放', divisor: sd.ad, coefficient: HOT100_POINT_SCALE / sd.ad,
      note: year === 2026 ? `2026 新规：付费:广告 = 1:2.5（Luminate 100:250）→ ÷${Math.round(sd.ad)}`
        : year >= 2027 ? `2027 新规：付费:广告 = 1:1.5（Luminate 100:150）→ ÷${Math.round(sd.ad)}`
        : year >= 2018 ? `免费广告档主动点播流 ÷${Math.round(sd.ad)}（相对付费流权重 ${(sd.paid / sd.ad).toFixed(2)}）`
        : `广告支持点播流（与付费同权）÷${Math.round(sd.ad)}`,
      refPoints: refStreamsM * 1e6 * mix.ad * HOT100_POINT_SCALE / sd.ad,
    });
    if (sd.programmed !== null) {
      rows.push({
        key: 'programmed', label: '程序化被动播放流', short: '被动流', metricLabel: '次播放', divisor: sd.programmed, coefficient: HOT100_POINT_SCALE / sd.programmed,
        note: year === 2026 ? `2026 新规：Luminate 100:400 → ÷${Math.round(sd.programmed)}（相对付费权重 ${(sd.paid / sd.programmed).toFixed(2)}）`
          : year >= 2027 ? `2027 新规：Luminate 100:250 → ÷${Math.round(sd.programmed)}（相对付费权重 ${(sd.paid / sd.programmed).toFixed(2)}）`
          : `程序化被动播放流（Pandora 等）÷${Math.round(sd.programmed)}（相对付费权重 ${(sd.paid / sd.programmed).toFixed(2)}）`,
        refPoints: refStreamsM * 1e6 * mix.programmed * HOT100_POINT_SCALE / sd.programmed,
      });
    }
    if (sd.video != null) {
      rows.push({
        key: 'video', label: '视频流媒体播放', short: '视频流', metricLabel: '次播放', divisor: sd.video, coefficient: HOT100_POINT_SCALE / sd.video,
        note: year >= 2027 ? `2027 新规：YouTube 恢复报送，视频流与广告档同权 ÷${Math.round(sd.video)}`
          : year >= 2018 ? `YouTube 等官方视频流 ÷${Math.round(sd.video)}（按广告支持档计）`
          : `YouTube 等视频播放与音频同权 ÷${Math.round(sd.video)}`,
        refPoints: refStreamsM * 1e6 * mix.video * HOT100_POINT_SCALE / sd.video,
      });
    }
  }
  const total = rows.reduce((t, r) => t + r.refPoints, 0);
  return rows.map((r) => ({ ...r, typicalShare: total > 0 ? r.refPoints / total : 0 }));
}

// r54：折算表按年份缓存（返回只读数组；调用方只做 map / 读取）
const rawConversionCache = new Map<number, RawConversionRow[]>();
function rawConversionRows(year: number): RawConversionRow[] {
  const hit = rawConversionCache.get(year);
  if (hit) return hit;
  const rows = buildConversionRows(year);
  if (rawConversionCache.size > 256) rawConversionCache.clear();
  rawConversionCache.set(year, rows);
  return rows;
}

const conversionRowsCache = new Map<number, ConversionRow[]>();
export function conversionRows(year: number): ConversionRow[] {
  const hit = conversionRowsCache.get(year);
  if (hit) return hit;
  const rows = rawConversionRows(year).map(({ refPoints, ...r }) => r);
  if (conversionRowsCache.size > 256) conversionRowsCache.clear();
  conversionRowsCache.set(year, rows);
  return rows;
}

const refPointScaleCache = new Map<number, number>();
/** 当前年代“典型冠军量级”的综合点数（用于对手生成与参考） */
export function refPointScale(year: number): number {
  const hit = refPointScaleCache.get(year);
  if (hit !== undefined) return hit;
  // r100.3：先用折算表的参考点数（已含 ÷150 归一）求和，避免与 buildPointsBreakdown 口径漂移
  const total = rawConversionRows(year).reduce((t, r) => t + r.refPoints, 0);
  if (refPointScaleCache.size > 256) refPointScaleCache.clear();
  refPointScaleCache.set(year, total);
  return total;
}

export function formulaFor(year: number): { era: EraDef; rows: ConversionRow[]; refs: ReturnType<typeof refsFor>; refScale: number } {
  return { era: eraForYear(year), rows: conversionRows(year), refs: refsFor(year), refScale: refPointScale(year) };
}

function fmtDiv(d: number): string {
  if (Math.abs(d - Math.round(d)) < 0.05) return String(Math.round(d));
  return d.toFixed(1);
}

/** 文字版折算摘要，例如「销量 10:1 · 电台 10000:1 · 付费流 1250:1 …」 */
export function formulaSummaryText(year: number): string {
  const rows = conversionRows(year);
  return rows.map((r) => `${r.short} ${fmtDiv(r.divisor)}:1`).join(' · ');
}

/* ------------------------------- 电台格局（按年代） ------------------------------- */

export interface RadioStationFormat {
  name: string;
  share: number; // 0-1
  genres: GenreId[];
  note: string;
}

export interface RadioLandscape {
  eraId: string;
  title: string;
  note: string;
  formats: RadioStationFormat[];
}

const RADIO_BY_ERA: Record<string, RadioLandscape> = {
  e1950: {
    eraId: 'e1950', title: 'AM 电台与地方 DJ 的天下',
    note: '电视尚未普及，电台是家庭娱乐中心。大都市的独立 DJ 可以凭个人喜好捧红一首歌，也催生了最早的“打点”丑闻。',
    formats: [
      { name: '流行/Top 40 电台', share: 0.38, genres: ['pop', 'rnb', 'country'], note: '综合流行榜，青少年听众增长最快' },
      { name: '乡村音乐电台', share: 0.20, genres: ['country', 'folk'], note: '深入南部与中西部的乡村听众' },
      { name: '节奏布鲁斯电台', share: 0.17, genres: ['rnb', 'soul', 'jazz'], note: '当时被称作“Race Music”的独立电台网' },
      { name: '成人抒情/标准曲电台', share: 0.15, genres: ['jazz', 'pop', 'folk'], note: '大乐队与汀潘巷式抒情歌' },
      { name: '新兴摇滚电台', share: 0.10, genres: ['rock', 'country'], note: '独立厂牌靠它把摇滚送进主流' },
    ],
  },
  e1958: {
    eraId: 'e1958', title: 'Top 40 AM 黄金年代',
    note: 'Top 40 循环播放榜单热单，是 Hot 100 播放量的主力；FM 地下摇滚电台开始吸引文艺青年，灵魂乐电台则让 R&B 走向全国。',
    formats: [
      { name: 'Top 40 AM 电台', share: 0.42, genres: ['pop', 'rock', 'soul', 'rnb'], note: '循环播放排行榜热单，青少年人手一台晶体管收音机' },
      { name: '乡村电台', share: 0.16, genres: ['country', 'folk'], note: '纳什维尔体系，忠诚度极高' },
      { name: 'R&B/灵魂电台', share: 0.16, genres: ['soul', 'rnb', 'funk'], note: '摩城与南方灵魂乐的全国扩音器' },
      { name: 'FM 专辑摇滚电台', share: 0.12, genres: ['rock', 'folk', 'grunge', 'metal'], note: '播完整专辑、不播广告的“地下”电台' },
      { name: '成人抒情/爵士电台', share: 0.09, genres: ['jazz', 'pop', 'folk'], note: '标准曲与轻松听' },
      { name: '大学/民谣电台', share: 0.05, genres: ['folk', 'rock', 'jazz'], note: '民谣复兴与反战运动的阵地' },
    ],
  },
  e1970: {
    eraId: 'e1970', title: 'FM 立体声与专辑摇滚',
    note: 'FM 电台普及，专辑摇滚（AOR）让艺人可以靠一张专辑而不是一首单曲成名；迪斯科电台与 R&B 电台则统治舞池与城市。',
    formats: [
      { name: 'FM 专辑摇滚 (AOR)', share: 0.24, genres: ['rock', 'folk', 'metal', 'grunge', 'punk'], note: '播专辑深轨，舞台型乐队的福音' },
      { name: 'Top 40/流行电台', share: 0.22, genres: ['pop', 'soul', 'rnb', 'disco'], note: '仍然最赚钱的单曲集散地' },
      { name: 'R&B/灵魂电台', share: 0.17, genres: ['soul', 'rnb', 'funk', 'disco', 'hiphop'], note: '放克与灵魂乐的主场' },
      { name: '乡村电台', share: 0.15, genres: ['country', 'folk'], note: '稳定而庞大的基本盘' },
      { name: '迪斯科/舞曲电台', share: 0.11, genres: ['disco', 'funk', 'soul', 'latin'], note: '大都市 Mix Show 与俱乐部联动' },
      { name: '成人抒情/轻松电台', share: 0.08, genres: ['pop', 'jazz', 'folk'], note: '办公室与车载背景音' },
      { name: '爵士/大学电台', share: 0.03, genres: ['jazz', 'folk', 'rock'], note: '融合爵士与前卫实验' },
    ],
  },
  e1980: {
    eraId: 'e1980', title: 'Top 40、Urban 与 AOR 三足鼎立',
    note: 'MTV 出现后电台依然是听觉主场：Top 40 与 Urban 电台推动舞曲与 R&B 跨界，AOR 电台则喂养摇滚与金属。',
    formats: [
      { name: 'Top 40/CHR 电台', share: 0.26, genres: ['pop', 'rnb', 'synthpop', 'disco', 'rock'], note: '当代流行热单榜（CHR）' },
      { name: 'AOR/摇滚电台', share: 0.18, genres: ['rock', 'metal', 'punk', 'grunge'], note: '吉他英雄与体育场摇滚' },
      { name: 'Urban/节奏电台', share: 0.16, genres: ['rnb', 'soul', 'funk', 'hiphop'], note: '嘻哈与 R&B 走向主流的入口' },
      { name: '乡村电台', share: 0.15, genres: ['country', 'folk'], note: '80 年代新传统乡村复兴' },
      { name: '成人当代 AC', share: 0.12, genres: ['pop', 'rnb', 'jazz', 'folk'], note: '25–49 岁女性听众为主' },
      { name: '舞曲/俱乐部电台', share: 0.08, genres: ['disco', 'synthpop', 'funk', 'edm'], note: '12 寸混音与俱乐部热单' },
      { name: '大学/另类电台', share: 0.05, genres: ['punk', 'rock', 'synthpop', 'folk'], note: '地下摇滚与学院派的试验田' },
    ],
  },
  e1990: {
    eraId: 'e1990', title: '细分格式与电台集团化前夜',
    note: '电台格式高度细分：另类、都市、乡村各成一派；Top 40 一度衰退，直到 90 年代末被青少年流行重新点燃。电台播放榜与 Hot 100 紧密联动。',
    formats: [
      { name: 'Top 40/Mainstream', share: 0.24, genres: ['pop', 'rnb', 'synthpop', 'hiphop', 'rock'], note: '90 年代末青少年流行让它重登王座' },
      { name: 'Urban/嘻哈 R&B', share: 0.18, genres: ['hiphop', 'rnb', 'soul'], note: '嘻哈黄金年代的最大推手' },
      { name: '乡村电台', share: 0.17, genres: ['country', 'folk'], note: '90 年代乡村大爆发' },
      { name: 'AOR/主动摇滚', share: 0.14, genres: ['rock', 'metal', 'grunge', 'punk'], note: '从华丽金属到垃圾摇滚' },
      { name: '成人当代 AC', share: 0.12, genres: ['pop', 'rnb', 'jazz', 'folk'], note: '抒情大歌的归宿' },
      { name: '现代摇滚/另类', share: 0.09, genres: ['grunge', 'punk', 'rock', 'folk'], note: 'Nirvana 之后的另类浪潮' },
      { name: '舞曲电台', share: 0.06, genres: ['disco', 'edm', 'funk', 'latin'], note: '欧洲舞曲与俱乐部文化' },
    ],
  },
  e1999: {
    eraId: 'e1999', title: '电台集团化 · 播放列表统治一切',
    note: 'Clear Channel 等巨头掌控全国绝大多数 Top 40 电台，统一的全国播放列表让一首歌能在数周内铺满全美——也让电台打点、“首周加播”合约与 DJ 关系比以往任何年代都值钱。',
    formats: [
      { name: 'Top 40/流行电台 (CHR)', share: 0.27, genres: ['pop', 'rnb', 'synthpop', 'latin', 'edm'], note: '青少年偶像与流行天后的主战场' },
      { name: '节奏/城市电台', share: 0.20, genres: ['hiphop', 'rnb', 'soul', 'disco', 'funk'], note: '嘻哈与 R&B 跨界的第一梯队' },
      { name: '乡村电台', share: 0.18, genres: ['country', 'folk'], note: '全美最大的单一格式之一' },
      { name: '摇滚/另类电台', share: 0.13, genres: ['rock', 'metal', 'punk', 'grunge'], note: '后垃圾摇滚与新金属' },
      { name: '成人当代/热门成人 (AC/Hot AC)', share: 0.12, genres: ['pop', 'rnb', 'folk', 'jazz'], note: '成人听众的长线热单基地' },
      { name: '舞曲/俱乐部电台', share: 0.06, genres: ['edm', 'disco', 'synthpop'], note: 'Dance Mix Show 与俱乐部' },
      { name: '拉丁电台', share: 0.04, genres: ['latin', 'reggae', 'pop'], note: '拉丁流行崛起（1999 年“拉丁热潮”）' },
    ],
  },
  e2005: {
    eraId: 'e2005', title: '巨头电台与“首周强推”',
    note: '电台仍是最重要的曝光渠道，iHeartMedia（原 Clear Channel）等巨头推行“首周高频加播”合约：大厂牌支付高额费用换取首周强推，之后能否留下全看听众反应。数字下载崛起后，电台与下载互相成就。',
    formats: [
      { name: 'Top 40/Mainstream', share: 0.25, genres: ['pop', 'rnb', 'edm', 'hiphop', 'synthpop'], note: '流行偶像与舞曲跨界' },
      { name: '乡村电台', share: 0.18, genres: ['country', 'folk'], note: '乡村歌手跨界流行的经典年代' },
      { name: 'Urban/节奏电台', share: 0.17, genres: ['hiphop', 'rnb', 'soul'], note: '南方嘻哈与 R&B 统治' },
      { name: 'Hot AC', share: 0.14, genres: ['pop', 'rnb', 'folk', 'rock'], note: '成年流行听众' },
      { name: '流行/摇滚/另类', share: 0.13, genres: ['rock', 'punk', 'grunge', 'metal', 'folk'], note: '另类摇滚与流行摇滚' },
      { name: '舞曲/电子电台', share: 0.07, genres: ['edm', 'disco', 'synthpop', 'latin'], note: '2010 年前后电音浪潮' },
      { name: '拉丁电台', share: 0.04, genres: ['latin', 'reggae'], note: '西语人口增长带来的稳定格式' },
      { name: '福音/成人标准电台', share: 0.02, genres: ['soul', 'jazz'], note: '小而忠诚的细分市场' },
    ],
  },
  e2013: {
    eraId: 'e2013', title: '流媒体冲击下的电台',
    note: '流媒体首次计入 Hot 100，但电台依然是“主流热单”的必经之路：一首歌可以在 YouTube 爆红，却要靠电台才能成为全民热单。大厂牌与电台集团的首周强推合约更加昂贵。',
    formats: [
      { name: 'Top 40/Mainstream', share: 0.24, genres: ['pop', 'edm', 'rnb', 'synthpop', 'hiphop'], note: '流行与 EDM 的跨界舞台' },
      { name: '乡村电台', share: 0.19, genres: ['country', 'folk'], note: '流媒体时代反而逆势壮大' },
      { name: 'Urban/节奏', share: 0.16, genres: ['hiphop', 'rnb', 'soul', 'funk'], note: 'Trap 与另类 R&B' },
      { name: 'Hot AC/成人流行', share: 0.14, genres: ['pop', 'rnb', 'folk'], note: '适合长线收听的旋律' },
      { name: '另类/摇滚', share: 0.11, genres: ['rock', 'grunge', 'punk', 'folk', 'synthpop'], note: '另类流行与独立摇滚' },
      { name: '舞曲/电子', share: 0.06, genres: ['edm', 'disco', 'synthpop'], note: '音乐节电音余温' },
      { name: '拉丁电台', share: 0.05, genres: ['latin', 'reggae', 'pop'], note: '拉丁流行蓄力期' },
      { name: '活跃摇滚', share: 0.05, genres: ['rock', 'metal'], note: '体育场摇滚的残余阵地' },
    ],
  },
  e2018: {
    eraId: 'e2018', title: '流媒体为主，电台决定上限',
    note: '流媒体已成为 Hot 100 的最大权重，但电台仍是“破圈”的临门一脚：TikTok 上爆红的歌往往要靠电台触达更广的听众。绯闻封杀与首周强推合约依然有效，且被社交媒体放大。',
    formats: [
      { name: 'Top 40/Mainstream', share: 0.22, genres: ['pop', 'edm', 'rnb', 'hiphop', 'synthpop'], note: '全球流行与 K-Pop、拉丁的入口' },
      { name: '乡村电台', share: 0.20, genres: ['country', 'folk'], note: '流媒体时代的隐形巨人' },
      { name: 'Urban/节奏', share: 0.17, genres: ['hiphop', 'rnb', 'soul', 'funk', 'reggae'], note: '嘻哈与 R&B 的基本盘' },
      { name: 'Hot AC', share: 0.15, genres: ['pop', 'rnb', 'folk', 'latin'], note: '成年听众的长线热单' },
      { name: '另类/独立', share: 0.10, genres: ['rock', 'synthpop', 'grunge', 'punk', 'folk'], note: '复古合成器与独立流行' },
      { name: '拉丁电台', share: 0.06, genres: ['latin', 'reggae', 'pop', 'edm'], note: '雷鬼顿与拉丁流行全面爆发' },
      { name: '舞曲/电子', share: 0.05, genres: ['edm', 'disco', 'synthpop'], note: '电子舞曲与复古迪斯科' },
      { name: '活跃/经典摇滚', share: 0.05, genres: ['rock', 'metal', 'grunge'], note: '老牌摇滚乐迷的阵地' },
    ],
  },
  e2030: {
    eraId: 'e2030', title: '算法与电台融合时代',
    note: '个性化推荐与互动音频平台接管了“发现”，但电台仍掌握着大众同步收听与现场感。折算新规让电台听众的价值再度上升。',
    formats: [
      { name: 'Top 40/Mainstream', share: 0.22, genres: ['pop', 'edm', 'rnb', 'hiphop', 'synthpop'], note: '全年龄流行入口' },
      { name: '乡村电台', share: 0.20, genres: ['country', 'folk'], note: '基本盘稳固' },
      { name: 'Urban/节奏', share: 0.17, genres: ['hiphop', 'rnb', 'soul', 'funk', 'reggae'], note: '城市流行文化中心' },
      { name: 'Hot AC', share: 0.15, genres: ['pop', 'rnb', 'folk', 'latin'], note: '通勤与办公场景' },
      { name: '另类/独立', share: 0.10, genres: ['rock', 'synthpop', 'grunge', 'punk', 'folk'], note: '小众口碑发源地' },
      { name: '拉丁电台', share: 0.06, genres: ['latin', 'reggae', 'pop', 'edm'], note: '跨语种主流' },
      { name: '舞曲/电子', share: 0.05, genres: ['edm', 'disco', 'synthpop'], note: '俱乐部与虚拟演出' },
      { name: '活跃/经典摇滚', share: 0.05, genres: ['rock', 'metal', 'grunge'], note: '经典与传承' },
    ],
  },
};

export function radioLandscape(year: number): RadioLandscape {
  return RADIO_BY_ERA[eraForYear(year).id] ?? RADIO_BY_ERA.e2018;
}

/** 流派在当年电台格局中的适配系数：约 0.82（几乎无对应电台）~ 1.25（到处都是你的听众） */
const RADIO_GENRE_ALIAS: Partial<Record<GenreId, GenreId[]>> = {
  blues: ['soul', 'rock', 'country'], gospel: ['soul', 'rnb'], classical: ['jazz'], swing: ['jazz'], rockabilly: ['rock', 'country'],
  altrock: ['rock', 'grunge'], indie: ['rock', 'punk'], emo: ['punk', 'rock'], bluegrass: ['country', 'folk'], americana: ['country', 'folk'],
  smoothjazz: ['jazz', 'rnb'], house: ['edm', 'disco'], kpop: ['pop', 'rnb'], jpop: ['pop', 'synthpop'], reggaeton: ['latin', 'reggae'],
  citypop: ['synthpop', 'pop'], trap: ['hiphop', 'rnb'],
};
export function radioFit(genre: GenreId, year: number): number {
  const ls = radioLandscape(year);
  const alias = RADIO_GENRE_ALIAS[genre] ?? [];
  const kin = genreKinOf(genre).filter((g) => g !== genre);
  let raw = 0;
  for (const f of ls.formats) {
    if (f.genres.includes(genre)) raw += f.share;
    else if (alias.some((g) => f.genres.includes(g))) raw += f.share * 0.6;
    else if (kin.some((g) => f.genres.includes(g))) raw += f.share * 0.75;
  }
  return clamp(0.84 + 0.72 * Math.pow(raw, 0.82), 0.84, 1.24);
}


export const genreFitLabel = (genre: GenreId, year: number): number => radioFit(genre, year);

/* ------------------------------- 历史总榜系数 ------------------------------- */

export interface AllTimeCoeffRow {
  label: string;
  coeffText: string;
  note: string;
}

/** 参考区间（实际计算在边界做平滑过渡，不搞一刀切） */
export const ALL_TIME_COEFF_TABLE: AllTimeCoeffRow[] = [
  { label: '1950–1957', coeffText: '不计入', note: 'Hot 100 尚未创刊（当时为畅销单曲榜）' },
  { label: '1958–1969', coeffText: '≈ 1.6–1.7', note: '黄金年代加权' },
  { label: '1970–1972', coeffText: '≈ 1.6–1.7', note: '与 58–69 同档' },
  { label: '1973–1976', coeffText: '≈ 2.0', note: '高权重档' },
  { label: '1977–1984', coeffText: '≈ 1.6–1.7', note: '回落到 1.6–1.7 档' },
  { label: '1985–1991', coeffText: '≈ 2.0', note: '高权重档' },
  { label: '1992–2012', coeffText: '基准 1.0', note: 'SoundScan 之后基准年代' },
  { label: '2013–2019', coeffText: '0.9 → 0.8', note: '流媒体时代起逐年下降' },
  { label: '2020–2029', coeffText: '0.75 → 0.5（推测）', note: '随年份逐年下降' },
  { label: '2030 以后', coeffText: '0.5', note: '保守估计' },
];

const ALLTIME_ANCHORS: [number, number][] = [
  [1957, 0], [1958, 1.62], [1963, 1.67], [1969, 1.65], [1971, 1.64], [1973, 1.8], [1974, 1.95], [1976, 1.95],
  [1978, 1.72], [1984, 1.65], [1985, 1.75], [1986, 1.95], [1991, 2.0], [1992, 1.35], [1993, 1.06], [1994, 1.0],
  [2012, 1.0], [2013, 0.9], [2016, 0.85], [2019, 0.8], [2020, 0.75], [2025, 0.62], [2029, 0.5], [2030, 0.5], [2050, 0.48],
];

/** 历史总榜年代系数：每周点数 × 系数 后累加（区间边界平滑过渡） */
export function allTimeCoefficient(year: number): number {
  if (year < 1958) return 0;
  const v = evalCurve(ALLTIME_ANCHORS, year);
  return Math.max(0, Math.round(v * 100) / 100);
}

export function allTimeCoeffLabel(year: number): string {
  const c = allTimeCoefficient(year);
  if (c === 0) return '不计入';
  return `×${c.toFixed(2)}`;
}

/* --------------------------- 市场与美元通胀系数 --------------------------- */

const DOLLAR_SCALE: [number, number][] = [
  // r53：按美国 CPI-U 实测折算（以 2020 = 1.0）：1950 年 1 美元 ≈ 2020 年 10.75 美元，1995 年 ≈ 2020 年 1.70 美元
  [1950, 0.093], [1955, 0.104], [1960, 0.114], [1965, 0.122], [1970, 0.150],
  [1975, 0.208], [1980, 0.318], [1985, 0.416], [1990, 0.505], [1995, 0.589],
  [2000, 0.665], [2005, 0.754], [2010, 0.843], [2015, 0.916], [2020, 1.0],
  [2025, 1.19], [2030, 1.32], [2040, 1.6], [2050, 1.9], [2060, 2.2],
];

/** 当年的美元购买力系数（以 2000 年前后为 1.0 基准），用于换算工资、租金等名义开销 */
export function dollarScale(year: number): number {
  return evalCurve(DOLLAR_SCALE, year);
}

export function streamRates(year: number): { paid: number; ad: number; video: number } {
  // r71：平台综合单次分成按 2024–2026 行业均值略降（付费 ~$0.0036、广告 ~$0.0011、视频 ~$0.0009，含免费档/区域混合）
  return {
    paid: evalCurve([[2013, 0.0040], [2016, 0.0038], [2020, 0.0036], [2025, 0.0038], [2040, 0.0040]], year),
    ad: evalCurve([[2013, 0.0010], [2020, 0.0011], [2040, 0.0012]], year),
    video: evalCurve([[2013, 0.0008], [2020, 0.0009], [2040, 0.0010]], year),
  };
}

/* ------------------------------- 发行格式 ------------------------------- */

export interface FormatDef {
  id: FormatId;
  name: string;
  short: string;
  kind: 'single' | 'album';
  from: number;
  to: number;
  price: [number, number][];
  cost: [number, number][];
  demand: [number, number][];
  desc: string;
}

export const FORMATS: FormatDef[] = [
  {
    id: 'rpm78', name: '78 转虫胶唱片', short: '78转', kind: 'single', from: 1950, to: 1958,
    price: [[1950, 0.65], [1958, 0.79]], cost: [[1950, 0.2], [1958, 0.24]],
    demand: [[1950, 1.0], [1954, 0.7], [1957, 0.3], [1958, 0.1]],
    desc: '易碎的虫胶唱片，每面只能放一首歌。50 年代初的单曲主力，1958 年后被 45 转取代。',
  },
  {
    id: 'vinyl45', name: '45 转黑胶单曲', short: '45转', kind: 'single', from: 1950, to: 1992,
    price: [[1950, 0.75], [1960, 0.98], [1970, 1.0], [1979, 1.29], [1989, 1.99], [1992, 2.49]],
    cost: [[1950, 0.22], [1970, 0.26], [1985, 0.36], [1992, 0.5]],
    demand: [[1950, 0.5], [1952, 1.0], [1958, 1.6], [1965, 1.8], [1972, 1.8], [1980, 1.5], [1986, 1.0], [1990, 0.4], [1992, 0.08]],
    desc: '便宜、轻便、音质出色，统治单曲市场近四十年的标准格式。',
  },
  {
    id: 'cassingle', name: '磁带单曲', short: '磁带单', kind: 'single', from: 1970, to: 2000,
    price: [[1970, 1.99], [1985, 2.49], [1995, 3.49], [2000, 3.99]],
    cost: [[1970, 0.5], [1990, 0.65], [2000, 0.6]],
    // r1025：1999–2003 美国实体单曲近乎停发，磁带单曲仅残留极少量怀旧/收藏盘；2004 后无可用磁带单曲。
    demand: [[1970, 0.05], [1978, 0.2], [1985, 0.7], [1989, 1.2], [1992, 1.1], [1996, 0.5], [1998, 0.3], [1999, 0.08], [2000, 0.02]],
    desc: '随身听一代的单曲载体，80 年代末到 90 年代初销量惊人；1999 年后实体单曲市场崩塌，仅偶尔作为怀旧/收藏小批量发行。',
  },
  {
    id: 'cdsingle', name: 'CD 单曲', short: 'CD单', kind: 'single', from: 1988, to: 2008,
    // r71：90 年代中后期美国 CD maxi 单曲常见 $4.99–6.99（1996 约 $5.99）
    price: [[1988, 3.99], [1993, 4.99], [1996, 5.99], [2000, 5.99], [2008, 6.99]],
    cost: [[1988, 1.1], [1995, 0.95], [2008, 0.85]],
    // r1025：1999–2003 美国实体单曲崩盘后默认 airplay-only；CD 单曲只作为极少数死忠/收藏盘手动压货，需求压到接近地板。
    demand: [[1988, 0.15], [1991, 0.9], [1994, 1.5], [1998, 1.4], [1999, 0.18], [2000, 0.1], [2001, 0.06], [2002, 0.04], [2003, 0.03], [2004, 0.05], [2005, 0.04], [2008, 0.06]],
    desc: '通常收录多首 B 面与混音版本的“Maxi Single”，1990 年代前期单价高、利润厚；1999–2004 年美国实体单曲市场崩塌（2004 年 CD 单曲出货仅约 310 万张），电台时代只能手动勾选作小众/收藏发行，且累计销量有严格年代上限。',
  },
  {
    id: 'vinylSingle', name: '7 寸彩胶单曲', short: '彩胶单', kind: 'single', from: 2012, to: 2060,
    // r71：7 寸单曲现实零售价约 $6.98（2012 复兴初期）→ $8.98（2016）→ $10.98（2020）→ $12.98（2025 彩胶收藏价）
    price: [[2012, 6.98], [2016, 8.98], [2020, 10.98], [2025, 12.98], [2035, 13.98]],
    cost: [[2012, 2.2], [2020, 2.8]],
    demand: [[2012, 0.05], [2016, 0.14], [2020, 0.26], [2030, 0.36], [2040, 0.4]],
    desc: '实体复兴时代的粉丝收藏品：产量小、单价高，还能计入实销。2020 年代后成为单曲最主要的实体形态。',
  },
  {
    id: 'digitalSingle', name: '数字单曲下载', short: '数字单', kind: 'single', from: 2004, to: 2060,
    // r58：iTunes 2004 年初上市为 99 美分；2009 年后主流新歌逐步转为 $1.29 档
    price: [[2004, 0.99], [2008, 0.99], [2010, 1.29], [2040, 1.29]],
    cost: [[2004, 0], [2040, 0]],
    demand: [[2004, 0.3], [2006, 1.0], [2008, 1.6], [2010, 2.0], [2012, 2.4], [2014, 1.8], [2016, 1.0], [2018, 0.5], [2020, 0.26], [2025, 0.12], [2030, 0.06], [2040, 0.04]],
    desc: 'iTunes 时代 99 美分（2009 年后 1.29 美元档）的单曲，零制造成本，2005 年起计入 Hot 100；2010 年代中期后随流媒体崛起迅速萎缩，成为死忠购买/冲榜的小众渠道。',
  },
  {
    id: 'vinylLP', name: '黑胶唱片 LP', short: '黑胶', kind: 'album', from: 1950, to: 2060,
    // r71：按美国黑胶 LP 现实均价校准——2020 约 $24.98、2024 约 $27.98、2030 约 $29.98（彩胶/双LP更高）
    price: [[1950, 3.98], [1956, 4.98], [1970, 5.98], [1980, 8.98], [1990, 11.98], [1995, 12.98], [2009, 18.98], [2015, 22.98], [2020, 24.98], [2024, 27.98], [2030, 29.98], [2040, 31.98]],
    cost: [[1950, 1.2], [1970, 1.8], [1990, 2.5], [2009, 6.5], [2025, 8.5]],
    demand: [[1950, 0.6], [1954, 1.2], [1960, 1.5], [1970, 1.6], [1978, 1.5], [1985, 0.8], [1990, 0.15], [1995, 0.02], [2008, 0.0], [2010, 0.08], [2015, 0.26], [2020, 0.5], [2025, 0.68], [2030, 0.74], [2040, 0.78]],
    desc: '五十至八十年代的专辑之王。2010 年代后以高价收藏品身份复兴：2020 年代起黑胶销量反超 CD，成为实体专辑的绝对主力，单张利润极高。',
  },
  {
    id: 'cassetteAlbum', name: '磁带专辑', short: '磁带', kind: 'album', from: 1964, to: 2003,
    price: [[1964, 3.99], [1975, 5.98], [1985, 8.98], [1995, 10.98], [2003, 11.98]],
    cost: [[1964, 1.0], [1985, 1.3], [1995, 1.4]],
    demand: [[1964, 0.05], [1970, 0.4], [1976, 0.9], [1983, 1.1], [1988, 0.9], [1993, 0.45], [1998, 0.15], [2003, 0.03]],
    desc: '车载与随身听的宠儿。80 年代一度是销量最大的专辑格式。',
  },
  {
    id: 'cdAlbum', name: 'CD 专辑（标准单碟）', short: 'CD', kind: 'album', from: 1983, to: 2060,
    // r58/r71：写实定价。单碟 CD 专辑美国建议零售价：80 年代约 $13.98、90 年代 $13.98–15.98、2000 年代 $13.98–14.98、2010 年代 $11.98–12.98、2020 年代 $13.98–14.98。
    price: [[1983, 13.98], [1990, 14.98], [1998, 15.98], [2005, 13.98], [2012, 11.98], [2018, 12.98], [2021, 13.98], [2025, 13.98], [2035, 15.98]],
    cost: [[1983, 4.5], [1988, 2.8], [1995, 2.0], [2005, 1.6], [2020, 1.5], [2026, 1.9], [2035, 2.3]],
    demand: [[1983, 0.08], [1986, 0.6], [1989, 1.2], [1994, 1.8], [1999, 2.0], [2003, 1.9], [2008, 1.3], [2012, 0.85], [2015, 0.42], [2017, 0.25], [2019, 0.11], [2021, 0.06], [2024, 0.045], [2026, 0.038], [2030, 0.032], [2040, 0.028], [2050, 0.025]],
    desc: '“CD 时代”的绝对主角，90 年代唱片公司的印钞机。标准单碟按各年代真实零售价定价（约 $12–16）；超长专辑自动按 2CD/3CD 套装计价（2CD 约为单碟价 ×1.28，而不是 $25 的单张 CD）。2010 年代流媒体崛起后销量断崖下跌；2020 年起退居小众收藏/特典/日本向发行（不再自动推荐，需手动勾选，权重仅约黑胶的 1/20）。',
  },
  {
    id: 'cdvd', name: 'CD+DVD 双碟特典版', short: 'CD+DVD', kind: 'album', from: 2003, to: 2022,
    // r58：CD+DVD 是双碟特典（CD + 影像 DVD），不是普通单张 CD；定价 $19.98–22.98 贴近 2000s–2010s 双碟版实际零售价
    price: [[2003, 19.98], [2008, 22.98], [2014, 19.98], [2022, 21.98]],
    cost: [[2003, 6.5], [2010, 5.5], [2022, 5.0]],
    demand: [[2003, 0.06], [2006, 0.2], [2009, 0.3], [2013, 0.22], [2017, 0.1], [2022, 0.03]],
    desc: 'CD 加 DVD（MV、幕后花絮、视觉短片）的双碟特典版：像碧昂丝同名视觉大碟那样把专辑拍成电影。比普通单碟 CD 贵，单价与利润更高，销量更吃艺人的魅力与舞台。',
  },
  {
    id: 'digitalAlbum', name: '数字专辑下载', short: '数专', kind: 'album', from: 2005, to: 2060,
    // r71：iTunes/Amazon 标准数字专辑 2005 至今维持 $9.99（促销 $7.99–8.99 另算折扣）
    price: [[2005, 9.99], [2010, 9.99], [2018, 9.99], [2040, 9.99]],
    cost: [[2005, 0], [2040, 0]],
    demand: [[2005, 0.15], [2007, 0.7], [2010, 1.2], [2013, 1.4], [2016, 1.2], [2019, 0.55], [2022, 0.24], [2026, 0.14], [2030, 0.1], [2040, 0.07]],
    desc: '整张下载的数字专辑，无制造成本，2010 年代前期成为主流；流媒体订阅普及后同样大幅萎缩，后期仅剩死忠下载与数字收藏。',
  },
];

export const FORMAT_MAP: Record<FormatId, FormatDef> = Object.fromEntries(FORMATS.map((f) => [f.id, f])) as Record<FormatId, FormatDef>;

export function formatDemand(id: FormatId, year: number): number {
  return evalCurve(FORMAT_MAP[id].demand, year);
}

export function formatAvailable(id: FormatId, year: number): boolean {
  const f = FORMAT_MAP[id];
  return year >= f.from && year <= f.to && formatDemand(id, year) > 0.02;
}

export function availableFormats(kind: 'single' | 'album', year: number): FormatDef[] {
  return FORMATS.filter((f) => f.kind === kind && formatAvailable(f.id, year));
}

export function formatPrice(id: FormatId, year: number, tier: 'low' | 'standard' | 'premium' = 'standard'): number {
  const base = evalCurve(FORMAT_MAP[id].price, year);
  const mult = tier === 'low' ? 0.84 : tier === 'premium' ? 1.2 : 1;
  return Math.max(0.25, base * mult);
}

export function formatCost(id: FormatId, year: number): number {
  return evalCurve(FORMAT_MAP[id].cost, year);
}

export const PRICE_TIER_LABEL: Record<'low' | 'standard' | 'premium', string> = {
  low: '亲民低价', standard: '标准定价', premium: '高端溢价',
};

export const PRICE_TIER_DESC: Record<'low' | 'standard' | 'premium', string> = {
  low: '售价 -16%，需求约 +32%（走量冲榜、薄利多销；短周期收入可能略升但单件利润变薄）',
  standard: '厂商建议零售价（$9.99–15.98 等各年代现实定价），销量与单价的平衡点',
  premium: '售价 +20%，普通渠道需求约 -25%、收入下降——只适合搭配官网 D2C / 签名版 / 限量编号版做收藏溢价',
};

/** 建议勾选的发行格式 */
export function suggestFormats(kind: 'single' | 'album', year: number): FormatId[] {
  // r100.2：1999–2004 电台时代实体单曲崩塌——CD/磁带单曲不自动勾选（玩家可在格式区手动勾选作小众/收藏发行；默认 airplay-only withheld）
  const radioEraPhysicalSingle = (id: FormatId) => year >= 1999 && year <= 2004 && ['cdsingle', 'cassingle', 'vinyl45', 'rpm78', 'vinylSingle'].includes(id);
  const list = availableFormats(kind, year).filter((f) => !(kind === 'single' && radioEraPhysicalSingle(f.id))).map((f) => ({ id: f.id, d: formatDemand(f.id, year) })).sort((a, b) => b.d - a.d);
  if (list.length === 0) return [];
  const max = list[0].d;
  // 只自动推荐需求达到最高格式 22% 以上的格式：2000s 后 CD 单曲/磁带单曲、2020 后 CD 专辑/数字下载会自动退出默认方案（仍可手动勾选做收藏/特设/日本向发行）
  return list.filter((x, i) => i === 0 || x.d >= max * 0.22).map((x) => x.id);
}

/** r100.2：玩家在电台时代（1999–2004）手动选择「全面首发 / 电台预热」时的小众默认格式——取当年可用的最高需求单曲格式（通常 CD 单曲，2004 起数字单曲）；
 *  仅作手动商业发售的起点，不会进入 defaultFormats/suggestFormats 自动推荐。 */
export function nicheFormats(kind: 'single' | 'album', year: number): FormatId[] {
  const list = availableFormats(kind, year).map((f) => ({ id: f.id, d: formatDemand(f.id, year) })).sort((a, b) => b.d - a.d);
  return list.length ? [list[0].id] : [];
}

/* ------------------------------- 宣传渠道 ------------------------------- */

export interface ChannelDef {
  id: ChannelId;
  name: string;
  icon: string;
  color: string;
  costBase: number; // 2020 美元/周（“轻”档）
  from: number;
  to: number;
  strength: [number, number][];
  namesByEra: { from: number; name: string }[];
  desc: string;
  descByEra?: { from: number; text: string }[];
  effects: {
    heat: number;
    sales: number;
    radio: number;
    streams: number;
    videoShare: number;
    paidShare: number;
    fansPct: number;
    fame: number;
    stress: number;
    energy: number;
    viralChance: number;
  };
}

export const CHANNELS: ChannelDef[] = [
  {
    // r57：轻投周成本 $25,000 → $12,000（论坛/行业报价：独立厂牌一支单曲的电台推广整轮 $25k–$50k、大厂牌重点单曲电台+全渠道数十万美元；$12k/周 轻投 6–10 周约 $72k–$120k 更贴近现实，中投/重投仍按 ×2.2/×3.4 对应大厂级投入）
    id: 'radio', name: '电台推广', icon: '📻', color: '#c0503a', costBase: 12000, from: 1950, to: 2060,
    strength: [[1950, .75], [1958, .95], [1965, 1.0], [1979, 1.0], [1985, 1.0], [1990, 1.05], [1998, 1.1], [1999, 1.55], [2004, 1.6], [2005, 1.3], [2012, 1.2], [2013, 1.0], [2017, 1.0], [2018, .78], [2030, .7], [2060, .65]],
    namesByEra: [{ from: 1950, name: '电台推广' }],
    desc: '向全国电台 DJ 与节目主管寄送单曲、争取加入播放列表。电台 momentum 需要数周累积，停投后会逐渐回落。',
    descByEra: [{ from: 1999, text: '这是电台的黄金时代：Hot 100 约四分之三的点数来自电台。持续投放数周，让单曲慢慢爬上播放列表，后劲极强。' }, { from: 2005, text: '向电台节目主管推广单曲。电台 momentum 需要数周累积；在流媒体时代影响力有所下降，但仍是长线热单的基石。' }],
    effects: { heat: 5, sales: 0.05, radio: 0.95, streams: 0, videoShare: 0, paidShare: 0, fansPct: 0.002, fame: 0.02, stress: 1, energy: 1, viralChance: 0 },
  },
  {
    id: 'press', name: '杂志报纸 PR', icon: '📰', color: '#6b5b45', costBase: 5000, from: 1950, to: 2060,
    strength: [[1950, 1.0], [1956, 1.15], [1968, 1.05], [1980, .95], [1995, .9], [2005, .8], [2012, .75], [2018, .6], [2030, .55], [2060, .5]],
    namesByEra: [{ from: 1950, name: '杂志报纸 PR' }, { from: 2000, name: '媒体专访与乐评' }],
    desc: '安排专访、乐评与八卦版面，制造话题、积累热度与知名度，成本低廉。',
    effects: { heat: 6, sales: 0.05, radio: 0.02, streams: 0.02, videoShare: 0, paidShare: 0, fansPct: 0.002, fame: 0.05, stress: 1, energy: 0, viralChance: 0 },
  },
  {
    id: 'tv', name: '电视综艺打歌', icon: '📺', color: '#3c6e91', costBase: 22000, from: 1956, to: 2060,
    strength: [[1956, 1.2], [1959, 1.5], [1969, 1.35], [1975, 1.1], [1985, 1.0], [1995, .95], [2000, 1.05], [2008, 1.0], [2012, 1.1], [2018, 1.05], [2020, .95], [2030, .9], [2060, .85]],
    namesByEra: [{ from: 1956, name: '电视综艺打歌' }, { from: 1965, name: '电视音乐节目' }, { from: 1982, name: '深夜秀与音乐节目' }, { from: 2000, name: '脱口秀打歌现场' }, { from: 2012, name: '现场舞台与深夜秀' }],
    desc: '安排艺人在全国电视节目上现场演唱。效果与艺人的舞台能力、体力直接挂钩，同时带来热度、电台点播与销量；录制会消耗体力并增加压力。',
    descByEra: [
      { from: 1956, text: '安排艺人登上全国电视综艺现场演唱。效果与舞台能力、体力挂钩，是 50–60 年代一战成名的捷径。' },
      { from: 1982, text: '安排艺人在深夜秀与音乐节目现场表演。唱功越稳、体力越足，热度与销量加成越高。' },
      { from: 2012, text: '安排艺人在深夜秀、音乐典礼或直播现场表演。高质量舞台片段会在网络上二次传播，带来热度、电台与流媒体的多重加成——但很耗体力。' },
    ],
    effects: { heat: 7, sales: 0.1, radio: 0.28, streams: 0.06, videoShare: 0.02, paidShare: 0, fansPct: 0.006, fame: 0.1, stress: 3, energy: 4, viralChance: 0 },
  },
  {
    id: 'mv', name: '音乐录影带 MV', icon: '🎬', color: '#7a4a9e', costBase: 18000, from: 1981, to: 2060,
    strength: [[1981, 1.3], [1984, 1.45], [1990, 1.1], [1995, 1.05], [2000, .9], [2006, .85], [2009, 1.0], [2011, 1.2], [2015, 1.25], [2018, 1.05], [2025, 1.0], [2060, .95]],
    namesByEra: [{ from: 1981, name: '音乐录影带 MV' }],
    desc: '拍摄并投放 MV。80 年代在 MTV 高频轮播，带动电台与销量；2010 年代后成为 YouTube 视频流量的命脉，直接拉高视频播放占比。',
    descByEra: [
      { from: 1981, text: '拍摄一支音乐录影带送到 MTV 轮播。80 年代 MTV 时代效果拔群，会同时带动热度、电台与销量。' },
      { from: 2009, text: '拍摄官方 MV 投放到网络视频平台。2010 年代是 YouTube 视频流量的命脉，直接拉高视频播放与整体流媒体。' },
    ],
    effects: { heat: 6, sales: 0.04, radio: 0.06, streams: 0.1, videoShare: 0.22, paidShare: 0, fansPct: 0.003, fame: 0.05, stress: 1, energy: 2, viralChance: 0 },
  },
  {
    id: 'tour', name: '巡演与签售', icon: '🎤', color: '#a5622a', costBase: 12000, from: 1950, to: 2060,
    strength: [[1950, .95], [1960, 1.0], [1972, 1.15], [1982, 1.05], [1995, .95], [2005, .9], [2015, .95], [2020, .85], [2022, 1.0], [2030, .95], [2060, .9]],
    namesByEra: [{ from: 1950, name: '巡演与签售' }],
    desc: '在各大城市巡演、上电台直播、办唱片签售会。直接拉动粉丝增长、销量与全国知名度，同时消耗体力并增加压力。',
    effects: { heat: 4, sales: 0.08, radio: 0.1, streams: 0.02, videoShare: 0, paidShare: 0, fansPct: 0.012, fame: 0.05, stress: 4, energy: 5, viralChance: 0 },
  },
  {
    id: 'billboard', name: '户外广告与海报', icon: '🪧', color: '#b0742c', costBase: 15000, from: 1950, to: 2060,
    strength: [[1950, .9], [1965, 1.0], [1980, .95], [2000, .9], [2010, .8], [2020, .65], [2030, .6], [2060, .55]],
    namesByEra: [{ from: 1950, name: '户外广告与海报' }],
    desc: '在唱片店、街头与交通枢纽铺满海报与广告牌，快速制造发行期热度并直接拉动销量。',
    effects: { heat: 7, sales: 0.06, radio: 0, streams: 0.01, videoShare: 0, paidShare: 0, fansPct: 0.001, fame: 0.02, stress: 0, energy: 0, viralChance: 0 },
  },
  {
    id: 'tvad', name: '电视广告', icon: '📺', color: '#8a4b2a', costBase: 75000, from: 1955, to: 2060,
    strength: [[1955, .9], [1960, 1.05], [1970, 1.15], [1985, 1.25], [1995, 1.15], [2005, 1.0], [2012, .95], [2018, .85], [2025, .72], [2040, .65]],
    namesByEra: [{ from: 1955, name: '电视广告' }],
    desc: '在黄金时段投放 15/30 秒电视广告：昂贵，但能直接拉动专辑与单曲销量和热度；11–12 月节日送礼季效果额外 +50%。',
    effects: { heat: 8, sales: 0.15, radio: 0.02, streams: 0.02, videoShare: 0, paidShare: 0, fansPct: 0.002, fame: 0.04, stress: 0, energy: 0, viralChance: 0 },
  },
  {
    id: 'social', name: '网络社区营销', icon: '💻', color: '#3b78b0', costBase: 8000, from: 2005, to: 2060,
    strength: [[2005, 1.15], [2008, 1.25], [2012, 1.2], [2015, 1.1], [2018, .95], [2030, .85], [2060, .8]],
    namesByEra: [{ from: 2005, name: '网络社区营销 (MySpace)' }, { from: 2008, name: '社交媒体营销' }, { from: 2015, name: '社交平台广告投放' }],
    desc: '在社交网络经营艺人账号、投放信息流广告与话题热搜。低成本拉动热度、粉丝增长、数字销量与流媒体（偏付费订阅）。',
    effects: { heat: 6, sales: 0.04, radio: 0.02, streams: 0.1, videoShare: 0, paidShare: 0.03, fansPct: 0.014, fame: 0.05, stress: 1, energy: 0, viralChance: 0 },
  },
  {
    id: 'creator', name: 'YouTuber 合作视频', icon: '🤪', color: '#d0453c', costBase: 18000, from: 2010, to: 2060,
    strength: [[2010, 1.15], [2013, 1.4], [2017, 1.45], [2018, 1.05], [2022, .95], [2030, .9], [2060, .8]],
    namesByEra: [{ from: 2010, name: 'YouTuber 合作视频' }, { from: 2018, name: '网红恶搞/反应视频' }],
    desc: '与当红网红合作恶搞、翻唱、反应或挑战视频。大幅拉高视频流媒体播放占比与热度，每周都有机会小爆一波；2013–2017 年 YouTube 时代效果最佳。',
    effects: { heat: 7, sales: 0.01, radio: 0, streams: 0.18, videoShare: 0.25, paidShare: 0, fansPct: 0.008, fame: 0.04, stress: 0, energy: 1, viralChance: 0.025 },
  },
  {
    id: 'playlist', name: '流媒体歌单 Pitch', icon: '🎧', color: '#2e8b84', costBase: 20000, from: 2013, to: 2060,
    strength: [[2013, 1.0], [2017, 1.1], [2018, 1.3], [2020, 1.5], [2030, 1.4], [2060, 1.3]],
    namesByEra: [{ from: 2013, name: '流媒体歌单 Pitch' }, { from: 2020, name: '流媒体推荐位与歌单采购' }],
    desc: '向流媒体平台编辑投递歌单。2020 年代起可直接付费购买首页推荐位、算法助推与热门歌单收录——花费不菲，但流媒体与付费播放占比立刻大涨。',
    descByEra: [
      { from: 2013, text: '向流媒体平台编辑投递新歌，争取进入热门歌单。提升流媒体播放量与付费订阅播放占比。' },
      { from: 2020, text: '直接付费购买流媒体平台首页推荐位、算法助推与热门歌单。昂贵，但对流媒体（尤其是付费播放）的拉动立竿见影。' },
    ],
    effects: { heat: 4, sales: 0, radio: 0.02, streams: 0.24, videoShare: 0, paidShare: 0.14, fansPct: 0.004, fame: 0.02, stress: 0, energy: 0, viralChance: 0 },
  },
  {
    id: 'tiktok', name: 'TikTok 短视频营销', icon: '🎵', color: '#111827', costBase: 12000, from: 2018, to: 2060,
    strength: [[2018, 1.25], [2020, 1.4], [2022, 1.35], [2026, 1.3], [2030, 1.25], [2060, 1.15]],
    namesByEra: [{ from: 2018, name: 'TikTok 短视频营销' }],
    desc: '在 TikTok 发起挑战赛与达人合作，把副歌片段铺满推荐页。极大拉高流媒体与热度，且每周都有概率引爆病毒式传播；副歌越抓耳越容易爆。',
    effects: { heat: 8, sales: 0.01, radio: 0, streams: 0.2, videoShare: 0.08, paidShare: 0.02, fansPct: 0.012, fame: 0.04, stress: 0, energy: 1, viralChance: 0.05 },
  },
];

export const CHANNEL_MAP: Record<ChannelId, ChannelDef> = Object.fromEntries(CHANNELS.map((c) => [c.id, c])) as Record<ChannelId, ChannelDef>;

export const CH_LEVEL_FRAC = [0, 0.42, 0.74, 1.0];
export const CH_LEVEL_COST = [0, 1, 2.2, 3.4];
export const CH_LEVEL_LABEL = ['停投', '轻投', '中投', '重投'];

export function channelAvailable(id: ChannelId, year: number): boolean {
  const c = CHANNEL_MAP[id];
  return year >= c.from && year <= c.to;
}

export function channelStrength(id: ChannelId, year: number): number {
  return evalCurve(CHANNEL_MAP[id].strength, year);
}

export function channelName(id: ChannelId, year: number): string {
  const c = CHANNEL_MAP[id];
  let name = c.name;
  for (const n of c.namesByEra) if (year >= n.from) name = n.name;
  return name;
}

export function channelDesc(id: ChannelId, year: number): string {
  const c = CHANNEL_MAP[id];
  let text = c.desc;
  if (c.descByEra) {
    for (const d of c.descByEra) if (year >= d.from) text = d.text;
  }
  return text;
}

export function channelCost(id: ChannelId, level: number, year: number): number {
  if (level <= 0) return 0;
  return Math.round(CHANNEL_MAP[id].costBase * CH_LEVEL_COST[level] * dollarScale(year));
}

export function availableChannels(year: number): ChannelId[] {
  return CHANNELS.filter((c) => channelAvailable(c.id, year)).map((c) => c.id);
}

/* ------------------------------- 特别企划 ------------------------------- */

export interface SpecialDef {
  id: SpecialId;
  name: string;
  icon: string;
  costBase: number;
  from: number;
  to: number;
  cooldown: number; // 冷却周数
  strength: [number, number][]; // 该年代的效果倍率（UI 显示强弱）
  desc: string;
  tag: string;
}

export const SPECIALS: SpecialDef[] = [
  {
    id: 'tv_showcase', name: '重磅电视打歌舞台', icon: '🌟', costBase: 45000, from: 1956, to: 2060, cooldown: 5,
    tag: '舞台',
    strength: [[1956, 1.2], [1959, 1.5], [1969, 1.35], [1980, 1.1], [1995, .95], [2005, 1.0], [2013, 1.1], [2020, .95], [2040, .9]],
    desc: '争取到全国收视率最高的电视舞台做完整表演：立刻大幅拉高热度与电台 momentum，并让本周销量 +25%。舞台能力越强、体力越足，加成越高（也会消耗体力与压力）。',
  },
  {
    id: 'discount', name: '单曲打折促销', icon: '🏷️', costBase: 5000, from: 1950, to: 2012, cooldown: 4,
    tag: '促销',
    strength: [[1950, 1.25], [1957, 1.3], [1965, 1.15], [1975, 1.05], [1985, 1.0], [1992, 1.05], [1998, .55], [1999, .3], [2004, .35], [2005, 1.2], [2009, 1.25], [2012, 1.1]],
    desc: '实体时代：把单曲降价、买二送一、随刊附赠；下载时代：iTunes 限时 69 美分。当周销量与榜单销量分立刻大涨（×1.25–1.4），但单张收入变薄并会小幅透支后续需求。1999–2004 实体单曲市场已崩盘，效果很差。',
  },
  {
    id: 'payola', name: '小额电台打点（旧式 Payola）', icon: '💼', costBase: 25000, from: 1950, to: 2012, cooldown: 5,
    tag: '灰色',
    strength: [[1950, 1.15], [1959, 1.35], [1965, 1.2], [1975, 1.0], [1985, 1.0], [1995, 1.05], [1999, 1.4], [2004, 1.45], [2005, 1.2], [2009, 1.0], [2012, .85]],
    desc: '私下给电台节目主管一点好处，让歌曲立刻进入高播放轮次：电台 momentum 立刻 +0.26、热度 +6，但这是违法的——每次约 22% 概率被媒体曝光，面临额外罚款、热度下滑与短暂封杀。r72 起如需大规模直接买通目标电台 / 打包 / 全国集团，请用作品独立页「📻 电台拍台」里的「💸 直接买电台（现金买播）」：花费巨大、曝光风险更高、极易坏口碑。',
  },
  {
    id: 'dj_dinner', name: '招待电台 DJ', icon: '🍽️', costBase: 2500, from: 1950, to: 2060, cooldown: 3,
    tag: '电台',
    strength: [[1950, 1.1], [1959, 1.2], [1969, 1.15], [1980, 1.0], [1995, 1.05], [2000, 1.2], [2008, 1.15], [2013, .9], [2020, .78], [2030, .72], [2050, .68]],
    desc: '请电台节目主管与 DJ 吃饭、看演出、送限量唱片（合法公关，不是贿赂）。花费不大：电台 momentum +0.09、热度 +3，并在未来 3 周小幅提高电台主动加播的意愿（按年代效果不同）。',
  },
  {
    id: 'radio_deal', name: '电台首周强推合约', icon: '📡', costBase: 220000, from: 1995, to: 2060, cooldown: 8,
    tag: '电台',
    strength: [[1995, 1.0], [1999, 1.2], [2004, 1.25], [2006, 1.1], [2010, 1.15], [2014, 1.0], [2018, .85], [2024, .78], [2040, .72]],
    desc: '与大型电台集团签下“首周强推”合约（2010 年代大厂牌与 iHeart 等的常见操作）：电台 momentum 立刻 +0.5、热度 +8，首周播放量飙升。但首周过后听天由命——如果听众不买账、没有其他热度支撑，播放量会在一两周内被电台撤下；只有真正受欢迎的歌才能留住这波热度。',
  },
  {
    id: 'remix', name: '请人 Remix', icon: '🎛️', costBase: 35000, from: 1978, to: 2060, cooldown: 6,
    tag: '混音',
    strength: [[1978, 1.35], [1980, 1.25], [1985, 1.05], [1990, 1.15], [1995, 1.35], [2000, 1.15], [2005, 1.25], [2010, 1.05], [2015, .9], [2020, .85], [2040, .8]],
    desc: '请知名 DJ/制作人做 12 寸加长混音或多版本 Maxi 单曲：热度 +9，未来 2 周销量 ×1.2–1.35、流媒体 ×1.2，电台 momentum 小幅提升。70 年代末迪斯科、90 年代 Maxi 单曲和 2000 年代舞曲混音时代效果最佳。',
  },
  {
    id: 'parody_collab', name: '网红恶搞视频合作', icon: '🤣', costBase: 45000, from: 2010, to: 2060, cooldown: 5,
    tag: '视频',
    strength: [[2010, 1.1], [2013, 1.3], [2017, 1.35], [2018, 1.05], [2025, .95], [2040, .9]],
    desc: '请当红网红为你拍一支恶搞/翻唱视频：有机会全网病毒传播（流媒体连续数周 1.55–2.1 倍暴涨 + 热度飙升）；即使没爆也能带来小幅视频流量。2013–2017 年 YouTube 时代成功率最高。',
  },
  {
    id: 'stream_boost', name: '流媒体数据灌水', icon: '🤖', costBase: 30000, from: 2013, to: 2060, cooldown: 5,
    tag: '灰色',
    strength: [[2013, 1.1], [2016, 1.2], [2018, 1.1], [2020, 1.0], [2025, .95], [2040, .9]],
    desc: '雇水军/机器人刷播放量，直接冲高榜单流媒体分：成功时未来 3 周流媒体 ×1.45、热度 +8。但约有 26% 概率被平台审计发现（重复使用风险更高）：加成只剩一周，还会被罚款、扣回播放收入并让热度下滑。',
  },
  {
    id: 'feat_remix', name: 'Feat. 合作 Remix', icon: '🤝', costBase: 75000, from: 2015, to: 2060, cooldown: 8,
    tag: '混音',
    strength: [[2015, 1.15], [2017, 1.3], [2019, 1.35], [2022, 1.25], [2026, 1.15], [2040, 1.05]],
    desc: '邀请当红歌手或说唱歌手加入新版混音，像“Despacito Remix”一样把热单再推一轮：热度 +14，未来 3 周流媒体 ×1.35–1.5，销量小幅回升，电台 momentum +0.06。副歌越抓耳、流派越流行，越容易跨圈层大爆。',
  },
  {
    id: 'tiktok_challenge', name: 'TikTok 洗脑挑战', icon: '🕺', costBase: 55000, from: 2018, to: 2060, cooldown: 4,
    tag: '视频',
    strength: [[2018, 1.25], [2020, 1.4], [2022, 1.35], [2026, 1.3], [2030, 1.25], [2040, 1.15]],
    desc: '设计一段易模仿的副歌动作发起挑战赛。副歌越抓耳（hook 越高）越容易爆：爆了流媒体连续 3–4 周 1.6–2.1 倍暴涨 + 热度飙升；没爆也有一点水花。',
  },
  {
    id: 'bundle_push', name: '多版本捆绑套餐', icon: '📦', costBase: 40000, from: 2000, to: 2060, cooldown: 8,
    tag: '促销',
    strength: [[2000, .7], [2008, 1.0], [2012, 1.25], [2016, 1.35], [2020, 1.2], [2024, 1.1], [2040, 1.0]],
    desc: '推出多封面实体、签名海报、随机小卡、多版本数字专辑等捆绑版本：首周实销大增（×1.3–1.45，持续 2 周），计入榜单与认证。2020 年 10 月 Billboard 新规后取消强制周边套装捆绑，只保留多封面/多版本等单列可购版本，效果减弱。套装让利与生产成本会吃掉利润，反复“割韭菜”也会伤粉圈口碑。专辑/单曲通用，2012–2020 年效果最强。',
  },
  {
    id: 'ticket_bundle', name: '巡演门票捆绑专辑', icon: '🎫', costBase: 15000, from: 2005, to: 2020, cooldown: 8,
    tag: '促销',
    strength: [[2005, .9], [2009, 1.1], [2014, 1.2], [2018, 1.1], [2020, .85]],
    desc: '把专辑与巡演门票打包出售（粉丝买票即获赠专辑）：首周实销 ×1.22（2 周），巡演越旺效果越好（正在投放巡演渠道时额外 +25%）。成本不高，但只适合本来就要开巡演的艺人。2020 年 10 月 Billboard 取消门票捆绑计入榜单，此后不再可用。',
  },
  {
    id: 'fan_mobilization', name: '动员死忠粉冲榜', icon: '📣', costBase: 4000, from: 1995, to: 2060, cooldown: 8,
    tag: '粉丝',
    strength: [[1995, .9], [2005, 1.0], [2012, 1.1], [2018, 1.25], [2024, 1.3], [2040, 1.2]],
    desc: '粉丝团集资冲首周、组织“刷播放派对”：花钱很少，效果取决于死忠粉规模与粉圈口碑——首周销量最多 +30%，并让流媒体未来 2 周 ×1.18。但连续压榨粉丝会让死忠粉流失、粉圈口碑下降（冷却 8 周）。',
  },
  {
    id: 'pr_stunt', name: '话题恋情 / 公关炒作', icon: '💘', costBase: 30000, from: 1950, to: 2060, cooldown: 6,
    tag: '话题',
    strength: [[1950, .9], [1965, 1.0], [1985, 1.1], [2005, 1.25], [2015, 1.2], [2024, 1.15], [2040, 1.0]],
    desc: '策划一段高调恋情、红毯话题或“意外”爆料来抢占头条：成功则话题度大涨、热度 +12、流媒体 ×1.2（2 周）且公众口碑小涨；但也有约 30% 概率被识破或引发反感——热度小涨、粉圈口碑与公众口碑下滑、艺人压力上升。各年代八卦生态不同，2000 年代小报时代与社交媒体时代最吃香。',
  },
  {
    id: 'streaming_buy', name: '流媒体官方展示广告大推（Marquee/Showcase 式）', icon: '💳', costBase: 150000, from: 2020, to: 2060, cooldown: 8,
    tag: '流媒体',
    strength: [[2020, 1.0], [2040, .95]],
    desc: '向流媒体平台采买官方展示广告（Spotify Marquee / Showcase 式：按点击计费、单个活动预算约 $100–$10,000、投放约 14 天）与首页展示位：编辑歌单不能靠钱买（需免费投稿 Pitch，r70），但付费展示能稳定拉新。未来 3 周流媒体稳定 ×1.65，立刻抬升热度并提高付费播放占比。',
  },
  {
    id: 'itunes_takeover', name: '包下整个 iTunes 首页', icon: '🍎', costBase: 200000, from: 2008, to: 2016, cooldown: 12,
    tag: '包场',
    strength: [[2008, 1.0], [2012, 1.05], [2016, .95]],
    desc: '2008–2016 年 iTunes 统治数字下载的年代：整周包下 iTunes 首页巨幅海报与推荐位——热度 +18、未来 2 周销量 ×1.55，并带动同企划已上线单曲热度 +6 / 销量 ×1.12（1 周）。花费高昂、反复包场会引发“资本强推”反感而伤粉圈口碑。',
  },
];

export const SPECIAL_MAP: Record<SpecialId, SpecialDef> = Object.fromEntries(SPECIALS.map((s) => [s.id, s])) as Record<SpecialId, SpecialDef>;

export function specialAvailable(id: SpecialId, year: number): boolean {
  const sp = SPECIAL_MAP[id];
  if (!sp) return false;
  return year >= sp.from && year <= sp.to;
}

export function specialStrength(id: SpecialId, year: number): number {
  const sp = SPECIAL_MAP[id];
  return sp ? evalCurve(sp.strength, year) : 1;
}

export function specialCost(id: SpecialId, year: number): number {
  const sp = SPECIAL_MAP[id];
  return sp ? Math.round(sp.costBase * dollarScale(year)) : 0;
}

export function availableSpecials(year: number): SpecialDef[] {
  return SPECIALS.filter((s) => specialAvailable(s.id, year));
}

/* ------------------------------- 榜单计算 ------------------------------- */

export const EDITION_LABEL: Record<EditionType, string> = { deluxe: '豪华版', live: '现场版', anniversary: '纪念版', repackage: '改版专辑' };

export function buildPointsBreakdown(metrics: WeekMetrics, year: number): { points: number; breakdown: PointsPart[] } {
  const rows = conversionRows(year);
  const raw = rows.map((r) => {
    let metric = 0;
    let coeff = r.coefficient;
    let metricLabel = r.metricLabel;
    switch (r.key) {
      case 'sales': {
        metric = metrics.units ?? 0;
        // r100.1：2005 年 2 月前数字单曲销量不计入 Hot 100（数字下载 2005-02 起才纳入榜单）；2004 年数字单曲只算销售/收入，不算榜分
        if (year < 2005 && Array.isArray(metrics.formats) && metrics.formats.length > 0) {
          const digital = metrics.formats.reduce((t, f) => t + (f.formatId === 'digitalSingle' ? (f.units ?? 0) : 0), 0);
          metric = Math.max(0, metric - digital);
          if (metric > 0) metricLabel = '实体份';
        }
        coeff = r.coefficient; break;
      }
      case 'airplay': metric = metrics.airplay ?? 0; coeff = 1e6 * HOT100_POINT_SCALE / r.divisor; metricLabel = '百万听众'; break;
      case 'jukebox': metric = metrics.jukebox ?? 0; coeff = 1e6 * HOT100_POINT_SCALE / r.divisor; metricLabel = '百万指数'; break;
      case 'paid': metric = metrics.streamsPaid ?? 0; metricLabel = '次播放'; break;
      case 'ad': metric = metrics.streamsAd ?? 0; metricLabel = '次播放'; break;
      case 'programmed': metric = metrics.streamsProgrammed ?? 0; metricLabel = '次播放'; break;
      case 'video': metric = metrics.streamsVideo ?? 0; metricLabel = '次播放'; break;
    }
    const points = metric * coeff;
    return { key: r.key as string, label: r.label, metric, metricLabel, coefficient: coeff, points };
  });
  const total = raw.reduce((t, x) => t + x.points, 0);
  const breakdown: PointsPart[] = raw.map((x) => ({ ...x, share: total > 0 ? x.points / total : 0 }));
  return { points: total, breakdown };
}

// r54：对手指标（每周 200+ 张专辑、100+ 首单曲）此前每次都重建折算表并分配大量临时对象；按年份预计算权重基表
type DeriveRow = { key: ConversionRow['key']; coefficient: number; typPoints: number };
const deriveTableCache = new Map<number, DeriveRow[]>();
function deriveTableFor(year: number): DeriveRow[] {
  const hit = deriveTableCache.get(year);
  if (hit) return hit;
  const refs = refsFor(year);
  const mix = streamMixFor(year);
  const rows = conversionRows(year);
  const table: DeriveRow[] = rows.map((r) => {
    let refMetric = 0;
    switch (r.key) {
      case 'sales': refMetric = refs.sales; break;
      case 'airplay': refMetric = refs.airplay; break;
      case 'jukebox': refMetric = refs.jukebox; break;
      case 'paid': refMetric = refs.streamsRaw * 1e6 * mix.paid; break;
      case 'ad': refMetric = refs.streamsRaw * 1e6 * mix.ad; break;
      case 'programmed': refMetric = refs.streamsRaw * 1e6 * mix.programmed; break;
      case 'video': refMetric = refs.streamsRaw * 1e6 * mix.video; break;
    }
    return { key: r.key, coefficient: r.coefficient, typPoints: refMetric * r.coefficient };
  });
  if (deriveTableCache.size > 256) deriveTableCache.clear();
  deriveTableCache.set(year, table);
  return table;
}

/** 由目标点数反推各项指标（对手歌曲与预估用） */
export function deriveMetricsFromPoints(
  points: number,
  year: number,
  skew: { sales: number; airplay: number; streams: number; video: number; jukebox: number },
): {
  units: number; airplay: number; jukebox: number;
  streamsPaid: number; streamsAd: number; streamsProgrammed: number; streamsVideo: number;
  streamsTotal: number; streamsWeighted: number;
} {
  const table = deriveTableFor(year);
  const n = table.length;
  const weights = new Array<number>(n);
  let wSum = 0;
  for (let i = 0; i < n; i++) {
    const r = table[i];
    const k = r.key === 'paid' || r.key === 'ad' || r.key === 'programmed' ? skew.streams : r.key === 'video' ? skew.video : (skew as Record<string, number>)[r.key] ?? 1;
    const weight = Math.max(0, r.typPoints * (k ?? 1));
    weights[i] = weight;
    wSum += weight;
  }
  if (!wSum) wSum = 1;
  const out = { units: 0, airplay: 0, jukebox: 0, streamsPaid: 0, streamsAd: 0, streamsProgrammed: 0, streamsVideo: 0, streamsTotal: 0, streamsWeighted: 0 };
  for (let i = 0; i < n; i++) {
    const r = table[i];
    const pts = points * (weights[i] / wSum);
    const metric = pts / r.coefficient;
    switch (r.key) {
      case 'sales': out.units = metric; break;
      case 'airplay': out.airplay = metric; break;
      case 'jukebox': out.jukebox = metric; break;
      case 'paid': out.streamsPaid = metric; break;
      case 'ad': out.streamsAd = metric; break;
      case 'programmed': out.streamsProgrammed = metric; break;
      case 'video': out.streamsVideo = metric; break;
    }
  }
  out.streamsTotal = out.streamsPaid + out.streamsAd + out.streamsProgrammed + out.streamsVideo;
  out.streamsWeighted = weightedStreams({ paid: out.streamsPaid, ad: out.streamsAd, video: out.streamsVideo, programmed: out.streamsProgrammed }, year);
  return out;
}

/** 专辑 SEA 折算（按年份的官方规则，含 2026 新规） */
/** r100.2：单曲等效销量（Luminate Total Song Consumption / RIAA 单曲认证口径）：
 *  - 2013-05-09 起流媒体计入 RIAA 单曲认证：2013–2015 每 100 次点播音频流 = 1 份；
 *  - 2016-02-01 起每 150 次点播音频流 = 1 份（Luminate「Total Song Consumption」= 单曲销量 + 点播音频流/150，不含 YouTube 视频与程序化被动流；例：Old Town Road 2019 年 143.5 万销量 + 9.631 亿音频流/150 = 785.5 万单位）。
 *  - 2013 年前无流媒体折算，等效销量 = 纯销量。 */
export function singleStreamsPerUnit(year: number): number | null {
  if (year < 2013) return null;
  return year <= 2015 ? 100 : 150;
}

export function singleEquivalentUnits(year: number, pureUnits: number, onDemandAudioStreams: number): number {
  const rate = singleStreamsPerUnit(year);
  return Math.max(0, pureUnits) + (rate ? Math.max(0, onDemandAudioStreams) / rate : 0);
}

/** 单曲等效销量口径里的流媒体 = 点播音频流（付费订阅 + 广告支持；不含视频与程序化被动流） */
export function audioOnDemandStreams(s: { paid?: number; ad?: number }): number {
  return Math.max(0, s.paid ?? 0) + Math.max(0, s.ad ?? 0);
}

/** 专辑榜 / 等效销量折算：Billboard 200 自 2014 起计入 TEA + SEA（2020 起官方视频流按广告档计入；2026 YouTube 暂停；2027 回归）。 */
export function albumSeaUnits(year: number, s: { paid: number; ad: number; video: number; programmed?: number; weighted?: number }): number {
  if (year < 2014) return 0;
  if (year <= 2017) return (s.paid + s.ad) / 1500; // 2014–2017：点播音频流 1500 次 = 1 张（视频、被动播放不计；RIAA 2016 同）
  if (year <= 2019) return s.paid / 1250 + s.ad / 3750; // 2018–2019：付费音频 1250 / 广告音频 3750；视频仍不计入 Billboard 200
  if (year <= 2025) return s.paid / 1250 + (s.ad + s.video) / 3750; // 2020–2025：官方视频流计入（Billboard 2019-12-13 公告，自 2020-01-18 榜期生效，按广告档 3750）
  if (year === 2026) return s.paid / 1000 + s.ad / 2500; // 2026：YouTube 暂停报送，视频流不计；付费 1000 / 广告音频 2500
  return s.paid / 1000 + (s.ad + s.video) / 1500; // 2027：YouTube 回归；Billboard 2026-11-09 公告：1 专辑单位 = 1,000 付费订阅流 或 1,500 广告支持 / 官方视频流
}

/** 计算某张专辑的榜单消费量（用于排名） */
export function computeAlbumChartUnits(
  year: number,
  pureUnits: number,
  digitalSingleSales: number,
  linkedStreams: { paid: number; ad: number; video: number; weighted: number },
): { chartUnits: number; tea: number; sea: number } {
  const mode = albumModeFor(year);
  if (mode === 'pure') return { chartUnits: pureUnits, tea: 0, sea: 0 };
  const tea = digitalSingleSales / 10;
  const sea = albumSeaUnits(year, { paid: linkedStreams.paid, ad: linkedStreams.ad, video: linkedStreams.video });
  return { chartUnits: pureUnits + tea + sea, tea, sea };
}

export function albumRuleNoteFor(year: number): string {
  let note: string;
  if (year < 1991) note = 'SoundScan 启用前按业界统计的专辑出货与销量排名（黑胶 LP / 磁带等）；此时无目录专辑 18 个月限制';
  else if (year <= 2013) note = '专辑榜按 SoundScan 统计的纯专辑销量排名（实体 + 数字专辑下载）';
  else if (year <= 2017) note = '专辑消费量 = 纯专辑销量 + TEA（10 首数字单曲 = 1 张）+ SEA（点播音频流 1500 次 = 1 张；视频与程序化被动播放不计入）';
  else if (year <= 2019) note = '专辑消费量 = 纯专辑销量 + TEA（10 首数字单曲 = 1 张）+ SEA（付费订阅音频流 1250 次 = 1 张；广告支持音频流 3750 次 = 1 张；2020 年前视频与被动播放不计入）';
  else if (year <= 2023) note = '专辑消费量 = 纯专辑销量 + TEA（10 首数字单曲 = 1 张）+ SEA（付费流 1250 次 = 1 张；广告支持流与官方视频流 3750 次 = 1 张；2020-01 起 YouTube 等官方视频流计入；程序化被动播放不计入）';
  else if (year <= 2025) note = '专辑消费量 = 纯专辑销量 + TEA（10 首数字单曲 = 1 张）+ SEA（付费流 1250 次 = 1 张；广告支持流与官方视频流 3750 次 = 1 张；程序化被动播放不计入）';
  else if (year === 2026) note = '2026 新规：专辑消费量 = 纯实销 + TEA（10 首数字单曲 = 1 张）+ SEA（付费流 1000 次 / 广告音频流 2500 次 = 1 张；YouTube 暂停报送，视频流暂不计入；程序化被动播放不计入）';
  else note = '2027 新规：专辑消费量 = 纯实销 + TEA（10 首数字单曲 = 1 张）+ SEA（付费流 1000 次 / 广告与视频流 1500 次 = 1 张；YouTube 恢复报送）';
  if (year >= 1991 && year <= 2008) note += '；1991-05-25 起执行目录专辑规则：发行超过 18 个月的专辑跌出前 100 且无在播单曲时退出 Billboard 200';
  else if (year === 2009) note += '；2009-11-28 后取消目录专辑限制（2009-12-05 榜期起旧专辑重新可凭消费量回榜）';
  else if (year >= 2010) note += '；2009-12-05 起目录专辑限制取消：Billboard 200 无 Recurrent 强制转出，旧专辑凭实际消费量可回榜并长卖';
  return note + '。';
}

/** 对手／预估用：由专辑消费量拆出各项（便于表格展示） */
export function albumUnitsSplit(year: number, chartUnits: number): { units: number; tea: number; sea: number } {
  const mode = albumModeFor(year);
  if (mode === 'pure') return { units: chartUnits, tea: 0, sea: 0 };
  const pureShare = year <= 2017 ? 0.62 : year <= 2025 ? 0.42 : 0.38;
  const teaShare = year <= 2017 ? 0.08 : year <= 2025 ? 0.07 : 0.06;
  const seaShare = 1 - pureShare - teaShare;
  return { units: chartUnits * pureShare, tea: chartUnits * teaShare, sea: chartUnits * seaShare };
}

export type { Release };
