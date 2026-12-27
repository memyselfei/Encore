/* 全球市场（美国以外）：只保留销量、地区欢迎度、地区曲风偏好、地区营销活动、巡演与丑闻影响；不做独立榜单 */
import { Artist, GameState, GenreId, Release, WeekMetrics } from './types';
import { Rng, clamp, evalCurve } from './rng';
import { genreFit } from './genres';
import { albumSeaUnits, dollarScale, singleEquivalentUnits, streamMixFor } from './eras';
import { releaseGenreForMarket } from './trackmeta';
import { albumRegionShapeRatio, type AlbumLongevityCtx } from './albumlegs';
import { palateTaste, palateScore, regionGenreRanking } from './regionspalate';

export interface RegionDef {
  id: string;
  name: string;
  flag: string;
  /** 各地区口味：流派在该市场的需求系数（缺省 0.62 代表小众） */
  tastes: Partial<Record<GenreId, number>>;
  /** 唱片销量市场规模（相对美国市场的比例，随年代变化；按 IFPI/RIAA/Oricon/Circle/BPI 现实份额校准） */
  scale: [number, number][];
  /** 听众/粉丝大盘（百万音乐受众，随年代变化；人口 × 音乐消费人群） */
  fanPool: [number, number][];
  priceFactor: number;   // 实体/数字单价水平（相对美国）
  streamFactor: number;  // 单次播放收入水平（相对美国）
  note: string;
}

export const BASE_TASTE = 0.62;

/* 可选性能剖析（同 sim.ts：仅当 globalThis.__ENCORE_PROF__ 存在时累计，正常游玩零开销） */
function profStart(): number { return typeof (globalThis as any).__ENCORE_PROF__ === 'object' && (globalThis as any).__ENCORE_PROF__ !== null ? performance.now() : 0; }
function profMark(name: string, t0: number): void { if (t0) { const pr = (globalThis as any).__ENCORE_PROF__; pr[name] = (pr[name] ?? 0) + (performance.now() - t0); } }

/** 美国本土基准曲线（其他地区的 scale 均相对美国） */
export const US_MARKET_SCALE: [number, number][] = [[1950, 1], [1975, 1], [2000, 1], [2025, 1], [2040, 1]];
export const US_FAN_POOL: [number, number][] = [[1950, 55], [1970, 85], [1990, 115], [2010, 140], [2025, 155], [2040, 160]];

export const REGIONS: RegionDef[] = [
  {
    id: 'uk', name: '英国', flag: '🇬🇧', priceFactor: 0.86, streamFactor: 0.66,
    scale: [[1950, .09], [1960, .12], [1968, .16], [1978, .20], [1990, .22], [2000, .24], [2004, .21], [2008, .17], [2012, .15], [2016, .145], [2020, .15], [2030, .15], [2040, .15]],
    fanPool: [[1950, 12], [1970, 18], [1990, 24], [2010, 30], [2025, 34], [2040, 36]],
    tastes: { rock: 1.35, pop: 1.2, synthpop: 1.28, soul: 1.15, edm: 1.2, punk: 1.22, grunge: 1.05, disco: 1.0, funk: 1.0, rnb: 1.08, hiphop: 0.96, folk: 1.0, metal: 1.0, reggae: 0.92, latin: 0.72, jazz: 0.9, country: 0.68 },
    note: '世界第三大唱片市场之一：摇滚、合成器流行、灵魂乐与电子乐的天堂；英伦摇滚与朋克格外吃香。',
  },
  {
    id: 'europe', name: '欧洲大陆', flag: '🇪🇺', priceFactor: 0.82, streamFactor: 0.58,
    scale: [[1950, .17], [1960, .24], [1975, .40], [1990, .55], [2000, .58], [2004, .50], [2008, .43], [2012, .39], [2016, .38], [2020, .40], [2030, .41], [2040, .41]],
    fanPool: [[1950, 80], [1970, 120], [1990, 160], [2010, 190], [2025, 205], [2040, 210]],
    tastes: { edm: 1.42, disco: 1.28, synthpop: 1.2, pop: 1.08, metal: 1.18, rock: 0.98, jazz: 0.98, funk: 1.02, soul: 0.92, hiphop: 0.9, rnb: 0.9, latin: 1.02, folk: 0.82, reggae: 0.92, punk: 0.95, grunge: 0.86, country: 0.55 },
    note: '德/法/意/西/北欧等组成的欧洲大陆：电子舞曲、迪斯科与合成器流行的主场，金属与爵士也有稳定受众。',
  },
  {
    id: 'japan', name: '日本', flag: '🇯🇵', priceFactor: 1.08, streamFactor: 0.58,
    scale: [[1950, .03], [1960, .06], [1970, .14], [1980, .22], [1990, .30], [1998, .34], [2001, .30], [2004, .25], [2008, .20], [2012, .17], [2016, .155], [2020, .16], [2030, .155], [2040, .15]],
    fanPool: [[1950, 20], [1970, 40], [1990, 58], [2010, 66], [2025, 62], [2040, 56]],
    tastes: { synthpop: 1.3, rock: 1.25, pop: 1.28, jazz: 1.15, metal: 1.12, edm: 1.1, disco: 1.08, funk: 1.02, punk: 0.95, soul: 0.92, folk: 0.85, grunge: 0.82, rnb: 0.85, hiphop: 0.76, reggae: 0.7, latin: 0.7, country: 0.5 },
    note: '全球第二大唱片市场、最舍得买实体的市场：80–90 年代 CD/磁带销量惊人，精选与多版本单曲盛行；摇滚、合成器流行、爵士与金属极受欢迎。',
  },
  {
    id: 'korea', name: '韩国', flag: '🇰🇷', priceFactor: 0.82, streamFactor: 0.50,
    scale: [[1950, .002], [1970, .004], [1985, .008], [1995, .02], [2000, .018], [2004, .02], [2008, .035], [2012, .07], [2018, .11], [2023, .15], [2030, .17], [2040, .18]],
    fanPool: [[1950, 3], [1970, 6], [1990, 12], [2005, 22], [2015, 29], [2025, 33], [2040, 32]],
    tastes: { pop: 1.4, hiphop: 1.18, rnb: 1.14, edm: 1.16, synthpop: 1.05, disco: 1.0, rock: 0.86, soul: 0.92, funk: 0.92, country: 0.4, metal: 0.72, punk: 0.7, grunge: 0.65, folk: 0.7, latin: 0.8, reggae: 0.65 },
    note: '流行、嘻哈、R&B 与电子舞曲的热土，2010 年代后 K-pop 带动市场规模暴涨、实体专辑收藏文化浓厚；单曲/EP/专辑合并统计。',
  },
  {
    id: 'latam', name: '拉丁美洲', flag: '🌎', priceFactor: 0.66, streamFactor: 0.36,
    scale: [[1950, .03], [1970, .06], [1990, .08], [2000, .095], [2004, .075], [2008, .07], [2012, .085], [2015, .11], [2020, .14], [2025, .16], [2035, .17], [2040, .17]],
    fanPool: [[1950, 25], [1970, 45], [1990, 75], [2005, 105], [2015, 130], [2025, 150], [2040, 160]],
    tastes: { latin: 1.85, reggae: 1.25, pop: 1.08, disco: 1.05, edm: 1.08, funk: 0.96, soul: 0.9, rnb: 0.92, rock: 0.86, hiphop: 0.85, synthpop: 0.92, country: 0.5, folk: 0.72, jazz: 0.75, metal: 0.8, grunge: 0.72, punk: 0.78 },
    note: '拉丁与雷鬼的绝对主场：拉丁艺人在这里的销量可以是美国的数倍；2010 年代后流媒体渗透率极高。',
  },
  {
    id: 'anz', name: '澳新与其他英语市场', flag: '🌏', priceFactor: 0.88, streamFactor: 0.62,
    scale: [[1950, .04], [1970, .06], [1990, .07], [2000, .072], [2004, .06], [2008, .055], [2012, .055], [2015, .06], [2020, .058], [2025, .055], [2040, .055]],
    fanPool: [[1950, 4], [1970, 6], [1990, 9], [2010, 12], [2025, 14], [2040, 15]],
    tastes: { rock: 1.18, pop: 1.08, country: 1.05, edm: 1.05, synthpop: 1.02, folk: 1.0, punk: 1.0, grunge: 1.05, rnb: 0.96, soul: 0.96, disco: 0.92, hiphop: 0.94, metal: 0.98, funk: 0.9, reggae: 0.96, latin: 0.82, jazz: 0.9 },
    note: '澳大利亚、新西兰等英语市场：口味接近英美主流，规模不大但稳定，是英语艺人巡演与出口的顺路站。',
  },
];

export type RegionId = string;

/* =============================== r96/r100.2：全市场按年代变化的销量上限（album / single 单作品累计当地销量） ===============================
 * 口径：发行年锁定；2014+ 专辑上限按「等效消费量」（纯销 + TEA + SEA），2013+ 单曲上限按「等效销量」（纯销 + 点播音频流/100 或 150），
 * 之前年代即纯销量。各年代/市场分别校准——越接近名义上限周销量/流媒体/等效单位越平缓衰减（自然饱和；r≤1 用 exp(-0.42r²)，r>1 再乘 (2-r)²，
 * 累计绝不超过 2×名义上限；既不到顶一刀切停卖，也不会无限滚雪球）。
 * 依据（论坛/RIAA/SoundScan/Luminate/OCC/Oricon/Circle/ARIA/IFPI 史料）：
 *  - US 单曲：1950s–60s 45转黄金期（Beatles/Elvis 百万级；RIAA 最高实体 Hey Jude 约 400–500 万，故 1964/1972/1984 上限 500–600 万）→ 70–80s 实体单曲萎缩 → 1991 SoundScan 低谷（I Will Always Love You 约 460 万 / 1997 Candle in the Wind 884 万为史上次高）→
 *    1999 实体单曲最后百万级（Smooth 约 120–150 万）→ 2000 全美单曲 5,300 万（−36.6%）、2004 CD 单曲仅 310 万（2004 数字下载已 1.409 亿次、Hot Digital Tracks 榜首 37.98 万 → 2004 上限 65 万过渡）→ 电台时代上限 150 万一路跌到 30 万，绝无千万实体单曲；
 *    2005–2012 数字下载爆发（2008 4.28 亿→2012 13.36 亿首，最高单曲 600–1,000 万）→ 2013+ 等效销量（Old Town Road 2019 785 万/年，RIAA 最高 21× 白金，上限 1,500–2,200 万）。
 *  - US 专辑：1968 Beatles 白专 2,400 万、1976 Eagles 精选 4,000 万、1982 Thriller 3,400 万、1990s 峰值 1994 Hootie 2,200 万 / 1997 Come On Over 2,000 万、
 *    2000 全美专辑 7.85 亿（2002 Eminem Show 1,500 万）→ 2008 4.28 亿 → 2012 3.16 亿 → 2020 1.02 亿纯销，但 2014+ 等效消费量（2023 One Thing at a Time 536 万/年，2024 TTPD 696 万/年）上限维持 1,100–1,500 万。
 *  - 其他市场：日本 1998 CD 黄金期（宇多田 First Love Oricon 767 万 / RIAJ 出货约 860 万）→ 2005 280 万 → 2010s 后 200 万；单曲 1998 320 万 → 2010s 后 200 万（AKB/Snow Man 头部 150–190 万）；
 *    英国 Queen 精选 2026 约 780 万（OCC，上限 820 万）、单曲 Candle 494 万/Shape of You 约 288 万；韩国 Circle 2012 年冠 35.6 万 → 2023 FML 约 630 万；欧洲大陆 2000 1,200 万 → 2025 650 万；
 *    拉美 2000 600 万 → 2025 550 万；澳新专辑 ARIA 最高 182 万（+新西兰 → 上限 200 万）、单曲 2020 160 万/2026 180 万。 */
const REGION_SALES_CAP_CURVES: Record<string, Record<'album' | 'single', [number, number][]>> = {
  us: {
    album: [
      [1950, 3e6], [1955, 5e6], [1960, 8e6], [1965, 14e6], [1968, 22e6], [1971, 30e6], [1976, 40e6], [1980, 38e6],
      [1982, 35e6], [1985, 28e6], [1990, 25e6], [1994, 24e6], [1998, 25e6], [2000, 22e6], [2002, 18e6], [2005, 14e6],
      [2008, 12e6], [2010, 14e6], [2011, 16e6], [2012, 14e6], [2014, 15e6], [2016, 11e6], [2018, 11e6], [2020, 12e6],
      [2023, 14e6], [2026, 15e6], [2040, 15e6],
    ],
    single: [
      // 实体单曲年代：RIAA 史实最高实体单曲为 1997 Candle in the Wind（884 万，11× 白金）、1992 Whitney 约 460 万、1984 Queen/1985 We Are the World（慈善异常 800 万）；1960–80s 常规单曲上限 500–650 万足够覆盖历史级爆款
      [1950, 3e6], [1955, 4e6], [1958, 5e6], [1964, 5e6], [1968, 5.5e6], [1972, 5e6], [1978, 5e6], [1984, 5e6],
      [1990, 5.5e6], [1992, 6e6], [1993, 5.5e6], [1995, 6e6], [1996, 6.5e6], [1997, 9.5e6], [1998, 3.5e6], [1999, 0.8e6],
      // 2000–2003 美国实体单曲近乎停发：默认 airplay-only；手动压货的 CD/磁带单曲只能做小众收藏，累计上限压到几十万以内。2004 起数字下载过渡，上限改为下载口径。
      [2000, 0.35e6], [2001, 0.18e6], [2002, 0.12e6], [2003, 0.08e6], [2004, 6.5e5], [2005, 3.5e6], [2006, 5.5e6], [2007, 7.5e6],
      [2008, 10e6], [2009, 11e6], [2010, 12e6], [2012, 14e6], [2013, 15e6], [2015, 17e6], [2018, 19e6], [2020, 20e6],
      [2023, 21e6], [2026, 22e6], [2040, 22e6],
    ],
  },
  uk: {
    album: [[1950, 1.5e6], [1970, 3.5e6], [1990, 5e6], [2000, 6.2e6], [2010, 7.5e6], [2025, 8.2e6], [2040, 8.2e6]],
    single: [
      // OCC：1997 Candle 494 万、1998 Believe 177 万、1999 Baby One More Time 152 万、2002 Will Young 179 万；2010s 后流媒体推高至 Shape of You 约 288 万、Blinding Lights 约 350–420 万
      [1950, 1e6], [1970, 2e6], [1990, 3e6], [1997, 5e6], [1998, 2.4e6], [1999, 2e6], [2000, 1.8e6], [2001, 1.6e6],
      [2002, 1.9e6], [2003, 1.4e6], [2004, 1.3e6], [2005, 1.7e6], [2008, 2.2e6], [2010, 2.6e6], [2014, 3.4e6], [2018, 3.8e6],
      [2020, 4.2e6], [2026, 4.6e6], [2040, 4.6e6],
    ],
  },
  europe: {
    album: [[1950, 2.5e6], [1970, 6e6], [1990, 10e6], [2000, 12e6], [2008, 10e6], [2015, 7.5e6], [2025, 6.5e6], [2040, 6.5e6]],
    single: [
      // 欧洲大陆合并市场（不含英国）：90 年代实体单曲大盘强、2000s 后期—2010s 数字化；流媒体时代头部单曲约 500–600 万等效
      [1950, 2e6], [1970, 4e6], [1990, 6e6], [1997, 6.5e6], [1998, 4.5e6], [1999, 3.2e6], [2000, 2.6e6], [2001, 2.2e6],
      [2002, 1.8e6], [2003, 1.4e6], [2004, 1.1e6], [2005, 2.2e6], [2008, 4e6], [2010, 4.6e6], [2015, 5.5e6],
      [2020, 6.5e6], [2026, 7e6], [2040, 7.2e6],
    ],
  },
  japan: {
    album: [
      // 1998 First Love 为 Oricon 史实最高 767 万（RIAJ 出货约 860 万）；其余 1990–2000 年代头部专辑约 250–450 万，2010s 后约 200 万（Snow Man 2024 年榜 158.5 万 / 初周 139.5 万）
      [1950, 0.5e6], [1965, 1.4e6], [1980, 3.5e6], [1985, 4e6], [1990, 3.5e6], [1995, 4e6], [1997, 5e6], [1998, 8.6e6], [1999, 6.5e6],
      [2000, 5e6], [2001, 4.6e6], [2002, 3.8e6], [2005, 2.8e6], [2008, 2.4e6], [2012, 2e6], [2020, 2e6], [2040, 2e6],
    ],
    single: [
      // 1998 约 320 万（百万实体单曲黄金期）；2005 后 AKB/乃木坂/Snow Man 头部约 150–190 万（2020 年冠 176 万），上限 200 万
      [1950, 0.5e6], [1970, 1.5e6], [1985, 2.5e6], [1995, 3.2e6], [1998, 3.2e6], [1999, 2.6e6], [2000, 2.2e6],
      [2001, 1.8e6], [2002, 1.5e6], [2003, 1.3e6], [2004, 1.2e6], [2005, 1.8e6], [2008, 1.9e6], [2010, 2e6], [2015, 2e6],
      [2020, 2e6], [2040, 2e6],
    ],
  },
  korea: {
    album: [
      // Circle：2012 年冠 Super Junior 仅 35.6 万、2016 BTS 75.1 万、2018 220 万、2023 SEVENTEEN FML 累计 630 万（年榜 554.7 万）
      [1950, 0.08e6], [1980, 0.5e6], [1995, 1.8e6], [2000, 2.2e6], [2005, 0.8e6], [2012, 0.55e6], [2016, 0.9e6],
      [2018, 2.8e6], [2020, 5.2e6], [2023, 7e6], [2040, 7.5e6],
    ],
    single: [[1950, 0.1e6], [1990, 0.4e6], [2000, 0.3e6], [2005, 0.8e6], [2010, 2.2e6], [2012, 4e6], [2020, 5.8e6], [2026, 6.8e6], [2040, 7.2e6]],
  },
  latam: {
    album: [
      // 拉美区域：1990s Luis Miguel Romance 全球约 800–1000 万（含美国拉丁区）；拉美本土 2000 前后约 500–600 万，流媒体时代 Bad Bunny 等头部等效回升
      [1950, 0.4e6], [1970, 2e6], [1990, 4.5e6], [2000, 6e6], [2008, 4e6], [2015, 4.5e6], [2025, 5.5e6], [2040, 5.5e6],
    ],
    single: [[1950, 0.4e6], [1980, 1.2e6], [1998, 1.2e6], [2000, 0.8e6], [2004, 0.5e6], [2008, 1.4e6], [2012, 2.6e6], [2020, 5.5e6], [2026, 6.5e6], [2040, 6.7e6]],
  },
  anz: {
    album: [
      // ARIA 史实最高：Bat Out of Hell 182 万、Whispering Jack 168 万（+新西兰约 20 万 → ANZ 上限约 200 万）
      [1950, 0.3e6], [1970, 1.2e6], [1977, 2e6], [1990, 1.8e6], [2000, 2e6], [2010, 1.8e6], [2025, 2e6], [2040, 2e6],
    ],
    single: [[1950, 0.2e6], [1980, 0.9e6], [1998, 0.7e6], [2000, 0.45e6], [2004, 0.3e6], [2008, 0.8e6], [2012, 1.2e6], [2020, 1.6e6], [2026, 1.8e6], [2040, 1.8e6]],
  },
};

/** 某市场某年单作品销量上限（当地销量口径；按年代曲线取值，US 为国内销量上限） */
export function regionSalesCap(regionId: string, kind: 'album' | 'single', year: number): number {
  const c = REGION_SALES_CAP_CURVES[regionId] ?? REGION_SALES_CAP_CURVES.us;
  return Math.round(evalCurve(c[kind], year));
}

/** r98：各市场购买力曲线（日本 1990 CD 黄金期购买力最高，韩国 2010s 后上升，拉美偏低但流媒体阶段改善） */
const REGION_PURCHASING_POWER: Record<string, [number, number][]> = {
  us: [[1950, 1], [2000, 1], [2025, 1]],
  uk: [[1950, 0.84], [2000, 0.96], [2025, 0.92]],
  europe: [[1950, 0.70], [2000, 0.90], [2025, 0.86]],
  japan: [[1950, 0.80], [1990, 1.05], [2000, 1.00], [2025, 0.82]],
  korea: [[1990, 0.55], [2000, 0.64], [2015, 0.90], [2025, 1.00]],
  latam: [[1950, 0.40], [2000, 0.55], [2020, 0.70]],
  anz: [[1950, 0.80], [2000, 0.90], [2025, 0.88]],
};
export function regionPurchasingPower(regionId: string, year: number): number {
  const c = REGION_PURCHASING_POWER[regionId] ?? REGION_PURCHASING_POWER.us;
  return Math.round(evalCurve(c, year) * 100) / 100;
}

/** r98：按购买力加成的单周软顶（每周仍可持续出货，不会“断货”） */
export function regionWeeklyCap(regionId: string, kind: 'album' | 'single', year: number): number {
  const cap = regionSalesCap(regionId, kind, year);
  const ratio = regionId === 'japan' ? (kind === 'album' ? 0.072 : 0.085) : regionId === 'us' ? (kind === 'album' ? 0.075 : 0.09) : regionId === 'uk' ? 0.085 : 0.08;
  return Math.max(500, Math.round(cap * ratio * regionPurchasingPower(regionId, year)));
}

/** r100.2：市场自然饱和曲线——0–100% 名义上限区间温和衰减（不会刚接近上限就腰斩），超过后由绝对上限因子平滑压向 2× 名义上限：
 *  - r≤1：exp(-0.42·r²)：0%→1、30%→0.963、50%→0.900、70%→0.814、90%→0.712、100%→0.657；
 *  - r>1：再乘 (2-r)²：120%→0.349、150%→0.097、200%→0；累计终身不可能超过 2×名义上限（名义上限是历史锚点，2× 为绝对物理上限）。
 *  - 对数斜率温和：单周销量达名义上限 10%（Δr=0.1）时，0→120% 区间相邻周保留率最差仍 >70%（绝不腰斩）；通常艺人需求随歌龄衰减，
 *    强艺人多数落在名义上限以内（模拟利用率 6%–87%），只有历史级超级爆款才会接近/触及上限并自然放缓。
 *  - 累计落账不再每周硬 clamp（旧存档读档时由 clampRegionCumUnits 做不超过名义上限的修复）。 */
export function regionCapSaturation(already: number, cap: number): number {
  if (!(cap > 0)) return 1;
  const r = Math.max(0, (Number.isFinite(already) ? already : 0) / cap);
  const base = Math.exp(-0.42 * r * r);
  // r>1 时再乘绝对上限因子 (2-r)²：名义上限的 2 倍为绝对物理上限（周销→0 平滑渐近，累计不可能超过 2×名义上限）；
  // 0–1 区间保持平缓（0.5→0.900、0.9→0.712、1.0→0.657），1.2→0.349、1.5→0.097，避免刚接近上限就断崖腰斩
  const ceiling = r <= 1 ? 1 : Math.pow(Math.max(0, 2 - r), 2);
  return base * ceiling;
}

/* =============================== r100.2 修订：各地区真实的单曲曲线形状与年代需求差 ===============================
 * 旧实现：海外单曲按美国当周销量乘以固定份额再统一衰减（日本不做首周集中、英国/欧洲不做慢热长跑、拉美不做流媒体长尾），
 * 且 1999–2004 美国实体单曲崩塌的 REF_SALES 低谷连锁压低了英/欧/日仍在正常运转的实体单曲市场（2002 英国仅 4.8 万、日本 8.4 万）。
 * 现在按市场分别叠加「相对美国基准的周龄形状倍率」（发行首周 = 1，之后按周龄变化）与「电台时代本地需求倍率」。 */

/** 各市场单曲周龄形状（相对美国基准；0 周 = 1）。pre = 实体/数字下载为主年代，stream = 2013+ 流媒体年代。 */
const SINGLE_SHAPE_PRE: Record<string, [number, number][]> = {
  // 日本：Oricon 实体单曲首周高度集中（首周即峰值的大头），之后快速回落
  japan: [[0, 1], [1, 0.78], [2, 0.6], [3, 0.48], [4, 0.4], [6, 0.34], [8, 0.31], [13, 0.28], [26, 0.24], [52, 0.2], [104, 0.18]],
  // 英国：单曲榜期长、后劲优于美国（实体 1990s 多周在榜；流媒体也有较长尾巴）
  uk: [[0, 1], [1, 1.04], [2, 1.1], [4, 1.16], [8, 1.22], [13, 1.26], [26, 1.32], [52, 1.35], [104, 1.3]],
  // 欧洲大陆：电台驱动、慢热长跑明显
  europe: [[0, 1], [1, 1.07], [2, 1.15], [4, 1.22], [8, 1.3], [13, 1.36], [26, 1.42], [52, 1.45], [104, 1.38]],
  // 拉美：实体时代偏短促，2013+ 流媒体后长尾增厚
  latam: [[0, 1], [1, 0.97], [4, 0.92], [13, 0.88], [26, 0.86], [52, 0.84], [104, 0.8]],
  // 澳新：接近英国但规模小、长尾略短
  anz: [[0, 1], [1, 1.02], [4, 1.06], [13, 1.1], [26, 1.16], [52, 1.2], [104, 1.18]],
  korea: [[0, 1], [1, 1.02], [4, 1], [13, 1], [52, 1], [104, 1]],
};
const SINGLE_SHAPE_STREAM: Record<string, [number, number][]> = {
  japan: [[0, 1], [1, 0.9], [2, 0.78], [3, 0.68], [4, 0.62], [6, 0.58], [8, 0.56], [13, 0.62], [26, 0.68], [52, 0.66], [104, 0.6]],
  uk: [[0, 1], [1, 1.05], [4, 1.12], [8, 1.18], [13, 1.22], [26, 1.28], [52, 1.32], [104, 1.28]],
  europe: [[0, 1], [1, 1.05], [4, 1.14], [8, 1.2], [13, 1.26], [26, 1.32], [52, 1.36], [104, 1.3]],
  latam: [[0, 1], [1, 1.03], [4, 1.09], [8, 1.14], [13, 1.18], [26, 1.24], [52, 1.28], [104, 1.2]],
  anz: [[0, 1], [1, 1.03], [4, 1.07], [13, 1.12], [26, 1.18], [52, 1.22], [104, 1.18]],
  // 韩国：K-pop 偶像/流媒体首周冲榜集中，音源榜前期爆发后回落，playlist 维持中等长尾
  korea: [[0, 1], [1, 0.88], [2, 0.78], [4, 0.68], [8, 0.62], [13, 0.6], [26, 0.62], [52, 0.68], [104, 0.68]],
};
export function singleRegionShapeRatio(regionId: string, year: number, weeks: number): number {
  const pre = SINGLE_SHAPE_PRE[regionId];
  if (!pre) return 1;
  const wk = Math.max(0, weeks);
  const streamW = evalCurve(SINGLE_SHAPE_STREAM[regionId] ?? pre, wk);
  // 2004 开始向数字下载/流媒体曲线过渡，2012 基本完成
  const s = clamp((year - 2003) / 9, 0, 1);
  return evalCurve(pre, wk) * (1 - s) + streamW * s;
}

/** 1999–2004「电台时代」本地单曲需求倍率（抵消 REF_SALES 以美国实体崩盘为基准的低谷）：
 *  英国/欧洲/日本实体单曲市场在 1999–2004 仍然健康（英国 2002 Will Young 179 万、日本 Oricon 年榜仍百万级），
 *  拉美/澳新次之，韩国实体单曲盘小。2005 起数字下载统一由 REF_SALES 驱动，倍率回归 1。 */
const SINGLE_RADIO_ERA_MULT: Record<string, [number, number][]> = {
  uk: [[1998, 1], [1999, 1.9], [2000, 2.6], [2001, 3.7], [2002, 6], [2003, 6.5], [2004, 4.2], [2005, 1], [2040, 1]],
  europe: [[1998, 1], [1999, 1.4], [2000, 2.0], [2001, 2.8], [2002, 3.9], [2003, 5.2], [2004, 3.9], [2005, 1], [2040, 1]],
  japan: [[1998, 1], [1999, 2.2], [2000, 2.9], [2001, 4], [2002, 5.5], [2003, 7.5], [2004, 4.6], [2005, 1], [2040, 1]],
  latam: [[1998, 1], [1999, 1.3], [2000, 1.6], [2001, 2.3], [2002, 3.2], [2003, 4.2], [2004, 2.4], [2005, 1], [2040, 1]],
  anz: [[1998, 1], [1999, 1.7], [2000, 2.1], [2001, 3], [2002, 4.2], [2003, 5.6], [2004, 3.0], [2005, 1], [2040, 1]],
  korea: [[1998, 1], [1999, 1.2], [2000, 1.5], [2001, 2], [2002, 2.5], [2004, 1.8], [2005, 1], [2040, 1]],
};
export function regionSingleRadioEraMult(regionId: string, year: number): number {
  const c = SINGLE_RADIO_ERA_MULT[regionId];
  return c ? evalCurve(c, year) : 1;
}

/** 1999–2004 单曲实体需求崩盘倍率：默认 airplay-only 时实体单位为 0；
 *  即使手动勾选 CD/磁带单曲，也只保留小批量收藏盘。2005 数字下载爆发后回归 1。
 *  当前倍率先作用于实体单位结算；英/欧/日等海外市场再由 regionSingleRadioEraMult 做本地需求保护。 */
const US_PHYS_SINGLE_ERA: [number, number][] = [
  [1998, 1], [1999, 0.72], [2000, 0.4], [2001, 0.24], [2002, 0.17], [2003, 0.12], [2004, 0.22], [2005, 1], [2040, 1],
];
export function usPhysicalSingleEraMult(year: number): number {
  return evalCurve(US_PHYS_SINGLE_ERA, year);
}

/** r100.9：日本「配信」单曲 —— 2005–2012 着うた / 着うたフル / PC 下载是日本单曲消费的主力
 *  （2008 年日本是全球第二大数字音乐市场，单曲按实体 + 配信合并计；Oricon 单曲周榜仍只排实体 CD，见 regioncharts 除回）。
 *  2004 前无配信；2013 后进入流媒体时代，配信没落回到 1。 */
const JAPAN_DIGITAL_SINGLE_ERA: [number, number][] = [
  [2004, 1], [2005, 1.6], [2006, 2.0], [2007, 2.4], [2008, 2.6], [2009, 2.6], [2010, 2.4], [2011, 2.0], [2012, 1.4], [2013, 1], [2040, 1],
];
export function japanDigitalSingleMult(year: number): number {
  return evalCurve(JAPAN_DIGITAL_SINGLE_ERA, year);
}

/** 2013+ 流媒体时代「纯专辑销量」相对 2012 年前的萎缩倍率（美国口径）。
 *  现实：美国纯专辑销量 2012 3.16 亿 → 2014 2.57 亿 → 2016 2.06 亿 → 2018 1.41 亿 → 2020 1.02 亿 → 2023 1.05 亿；
 *  纯销在流媒体时代首周化，长尾转到 SEA/TEA。此前专辑长卖 legs 也全部作用在纯销上，使 2020 年强艺人纯专辑仍达 200 万级，失真。 */
// 2013+ 纯专辑改为「首周/预售为主」的快速衰减形状（见 releases.ts pureWeightReduced）；本倍率校准 156 周纯销总量：
// 强艺人 2014 约 150–200 万、2016 约 90 万、2020 约 45 万、2025 约 35 万（与 RIAA 纯专辑大盘逐年下滑一致）
const US_ALBUM_PURE_ERA: [number, number][] = [[2012, 1], [2013, 1.4], [2014, 2.25], [2016, 1.55], [2018, 1.6], [2020, 1.7], [2022, 1.95], [2023, 1.95], [2040, 1.85]];
export function usAlbumPureEraMult(year: number): number {
  return evalCurve(US_ALBUM_PURE_ERA, year);
}
/** 海外各市场 2013+ 纯专辑水平（相对该市场 2012 前基准；日本实体专辑盘坚挺、韩国实体专辑 2018+ 复兴；数值与美区 1.5 倍率同量纲）。 */
const REGION_ALBUM_PURE_ERA: Record<string, [number, number][]> = {
  uk: [[2012, 1], [2014, 3.2], [2016, 2.15], [2018, 2.2], [2020, 2.3], [2040, 2.3]],
  europe: [[2012, 1], [2014, 2.8], [2016, 2.2], [2018, 2.35], [2020, 2.2], [2040, 2.2]],
  japan: [[2012, 1], [2014, 4.1], [2016, 3.6], [2020, 4.2], [2040, 4.2]],
  korea: [[2012, 1], [2014, 4.1], [2016, 3.8], [2018, 5.2], [2020, 6], [2040, 6]],
  latam: [[2012, 1], [2014, 2.2], [2016, 1.7], [2018, 1.75], [2020, 1.7], [2040, 1.7]],
  anz: [[2012, 1], [2014, 2.5], [2016, 1.9], [2018, 1.9], [2020, 1.8], [2040, 1.8]],
};
export function regionAlbumEraMult(regionId: string, year: number): number {
  const c = REGION_ALBUM_PURE_ERA[regionId];
  return c ? evalCurve(c, year) : 1;
}

/** r99/r100.2：名义上限数值封顶——仅用于旧存档读档/迁移归一（避免旧版英国 8800 万等滚雪球数据）；每周销量由自然饱和曲线 `regionCapSaturation` 渐近衰减，不再硬砍/硬停 */
export function clampRegionCumUnits(units: number, regionId: string, kind: 'album' | 'single', releaseYear: number): number {
  if (!Number.isFinite(units)) return 0;
  const v = Math.max(0, units);
  const cap = regionSalesCap(regionId, kind, releaseYear);
  return cap > 0 ? Math.min(cap, v) : v;
}

// r55：数值索引与年份表缓存（regionDef / regionScale / regionFanPool 在海外结算与地区榜高频调用）
const REGION_MAP = new Map<string, RegionDef>(REGIONS.map((r) => [r.id, r]));
const REGION_INDEX = new Map<string, number>(REGIONS.map((r, i) => [r.id, i + 1])); // 0 = us 基准
const REGION_COUNT = REGIONS.length + 1;
const REGION_SCALE_TABLES = new Map<number, Float64Array>();
function regionScaleTable(year: number): Float64Array {
  let t = REGION_SCALE_TABLES.get(year);
  if (t) return t;
  if (REGION_SCALE_TABLES.size > 400) REGION_SCALE_TABLES.clear();
  t = new Float64Array(REGION_COUNT);
  t[0] = 1;
  for (let i = 0; i < REGIONS.length; i++) t[i + 1] = evalCurve(REGIONS[i].scale, year);
  REGION_SCALE_TABLES.set(year, t);
  return t;
}
const REGION_FAN_TABLES = new Map<number, Float64Array>();
function regionFanTable(year: number): Float64Array {
  let t = REGION_FAN_TABLES.get(year);
  if (t) return t;
  if (REGION_FAN_TABLES.size > 400) REGION_FAN_TABLES.clear();
  t = new Float64Array(REGION_COUNT);
  t[0] = evalCurve(US_FAN_POOL, year);
  for (let i = 0; i < REGIONS.length; i++) t[i + 1] = evalCurve(REGIONS[i].fanPool, year);
  REGION_FAN_TABLES.set(year, t);
  return t;
}
const ALL_OVERSEAS_REGION_IDS: string[] = REGIONS.map((r) => r.id);
const REGION_AFFINITY: Record<string, number> = { uk: 0.85, anz: 0.75, europe: 0.62, latam: 0.48, japan: 0.55, korea: 0.42 };

export interface RegionContribution {
  id: string;
  name: string;
  flag: string;
  units: number;
  equivalentUnits: number; // r100.2：当地等效销量（2013 单曲 / 2014 专辑起含流媒体折算，之前 = units）
  streamsTotal?: number;
  unitRevenue: number;
  streamRevenue: number;
  revenue: number;
  taste: number;
  scale: number;
  pop: number; // 地区欢迎度（计算时）
}

export interface OverseasResult {
  units: number;
  equivalentUnits: number;
  revenue: number;
  unitRevenue: number;
  streamRevenue: number;
  regions: RegionContribution[];
}

export function regionDef(id: string): RegionDef | undefined {
  return REGION_MAP.get(id);
}

export function regionName(id: string): string {
  return REGION_MAP.get(id)?.name ?? id;
}

/** 当前年代某地区的市场规模（相对美国；us=1） */
export function regionScale(id: string, year: number): number {
  if (id === 'us') return 1;
  const idx = REGION_INDEX.get(id);
  return idx === undefined ? 0 : regionScaleTable(year)[idx];
}

/** 某地区的听众/粉丝大盘（百万音乐受众；us 走美国基准曲线） */
export function regionFanPool(id: string, year: number): number {
  if (id === 'us') return regionFanTable(year)[0];
  const idx = REGION_INDEX.get(id);
  return idx === undefined ? 0 : regionFanTable(year)[idx];
}

/** 7 个地区的市场大盘摘要（界面展示用） */
export function regionMarketSummary(year: number): { id: string; name: string; flag: string; scale: number; fanPoolM: number }[] {
  const all: { id: string; name: string; flag: string }[] = [
    { id: 'us', name: '美国', flag: '🇺🇸' },
    ...REGIONS.map((r) => ({ id: r.id, name: r.name, flag: r.flag })),
  ];
  return all.map((x) => ({ ...x, scale: regionScale(x.id, year), fanPoolM: regionFanPool(x.id, year) }));
}

/** 初始化艺人的各地区欢迎度（0-100） */
export function initRegionPop(rng: Rng, fame: number, genre?: GenreId): Record<string, number> {
  const out: Record<string, number> = {};
  for (const r of REGIONS) {
    const taste = genre ? (r.tastes[genre] ?? BASE_TASTE) : 1;
    out[r.id] = Math.round(clamp(4 + fame * 0.38 + (taste - 1) * 10 + rng.range(-5, 6), 2, 60));
  }
  return out;
}

export function regionPopOf(artist: Artist, regionId: string): number {
  const v = artist.regionPop?.[regionId];
  if (typeof v === 'number') return clamp(v, 0, 100);
  return clamp(5 + artist.fame * 0.3, 2, 50);
}

export function bumpRegionPop(artist: Artist, regionId: string, delta: number): void {
  // 缺省地区欢迎度：旧逻辑每次调用都用固定桩 RNG 重建整个对象（每地区一次 → 每张专辑 7 次），r55 直接按同一公式一次建好
  if (!artist.regionPop) {
    const out: Record<string, number> = {};
    for (const r of REGIONS) {
      const taste = artist.genre ? (r.tastes[artist.genre] ?? BASE_TASTE) : 1;
      out[r.id] = Math.round(clamp(4 + artist.fame * 0.38 + (taste - 1) * 10 + 0.5, 2, 60));
    }
    artist.regionPop = out;
  }
  artist.regionPop[regionId] = clamp(regionPopOf(artist, regionId) + delta, 0, 100);
}

/** 丑闻冲击：所有海外地区欢迎度下滑（按当前欢迎度成比例，越红跌得越多） */
export function scandalHitRegions(artist: Artist, severity: number): void {
  for (const r of REGIONS) {
    const cur = regionPopOf(artist, r.id);
    bumpRegionPop(artist, r.id, -Math.max(1.2, cur * 0.045 * severity));
  }
}

/* ------------------------------- 地区营销活动 ------------------------------- */

export const REGION_MARKETING_LEVELS = [
  { level: 1, name: '小型推广', costBase: 18000, popGain: 3.5, boost: 0.18, weeks: 4, desc: '唱片店海报、街头宣传与几家本地媒体通稿：花小钱试水。' },
  { level: 2, name: '中型推广', costBase: 55000, popGain: 8, boost: 0.34, weeks: 5, desc: '全国性电视节目、社媒投放与连锁门店陈列：稳步打开知名度。' },
  { level: 3, name: '大型推广', costBase: 150000, popGain: 15, boost: 0.6, weeks: 6, desc: '地标广告、热门综艺/音乐节联动与流媒体平台首页推荐：全力进军该市场。' },
];

export function regionMarketingCost(level: number, year: number): number {
  const def = REGION_MARKETING_LEVELS[clamp(level, 1, 3) - 1];
  return Math.round(def.costBase * dollarScale(year) / 100) * 100;
}

/**
 * 计算海外销量与收入（不影响 Hot 100/Billboard 200 的美国榜单点数与 RIAA 认证）：
 * 地区市场规模 × 流派口味 × 地区欢迎度 × 营销加成 × 公众口碑/封杀状态
 */
/* ------------------------------- 当地合作 / 分公司 ------------------------------- */

export const PARTNER_DEF = {
  name: '当地公司合作', costBase: 60000, unitsMult: 1.4, revenueShare: 0.75, popMul: 1.3,
  marketingDiscount: 0.2, collabDiscount: 0.35, collabCooldown: 20, tourBonus: 0.18,
  desc: '与当地唱片/发行公司签约合作：借用对方的渠道与媒体资源打开市场。当地销量 +40%，但对方抽走当地收入的 25%；营销与当地合作费用更省。',
};
export const BRANCH_DEF = {
  name: '开设当地分公司', costBase: 2000000, weeklyCostBase: 14000, unitsMult: 1.75, revenueShare: 1.0, popMul: 1.6,
  marketingDiscount: 0.35, collabDiscount: 0.5, collabCooldown: 12, tourBonus: 0.32, minFame: 12,
  desc: '在当地设立刻有团队的分公司：当地销量 +75%、收入 100% 归公司，营销/合作成本大减、巡演号召更强，但需一次性投入与每周固定开销，并要求厂牌声望 ≥ 12。',
};
export function regionPartnerCost(year: number): number {
  return Math.round(PARTNER_DEF.costBase * dollarScale(year) / 100) * 100;
}
export function regionBranchCost(year: number): number {
  return Math.round(BRANCH_DEF.costBase * dollarScale(year) / 1000) * 1000;
}
export function regionBranchWeeklyCost(year: number): number {
  return Math.round(BRANCH_DEF.weeklyCostBase * dollarScale(year) / 50) * 50;
}

/** 地区榜单名次带来的当地销量加成（上周名次越高，本周越热；r64 仅日本仍有地区榜反馈，韩国/拉美/澳新只保留出口销量与知名度） */
function regionChartLift(release: Release, regionId: string): number {
  const cp = release.regionChartPos?.[`${regionId}:single`] ?? release.regionChartPos?.[`${regionId}:album`];
  if (!cp) return 1;
  return cp === 1 ? 1.28 : cp <= 3 ? 1.18 : cp <= 10 ? 1.1 : cp <= 20 ? 1.04 : 1;
}

/** 某发行品已发行的海外地区（未设置 = 全部海外地区，兼容旧存档；空数组 = 仅美国本土） */
export function overseasRegionsOf(rel: Release): string[] {
  if (!rel.overseasRegions) return ALL_OVERSEAS_REGION_IDS.slice();
  return ALL_OVERSEAS_REGION_IDS.filter((id) => rel.overseasRegions!.includes(id));
}

export function isReleasedOverseas(rel: Release, regionId: string): boolean {
  return !rel.overseasRegions || rel.overseasRegions.includes(regionId);
}

/** 推荐发行地区（向导默认勾选）：曲风在当地对胃口 / 有当地合作或分公司 */
export function suggestOverseasRegions(s: GameState, _artist: Artist, genres: GenreId[], year: number): string[] {
  const out: string[] = [];
  if (genres.length === 0) return out;
  for (const r of REGIONS) {
    const op = s.regionOps?.[r.id];
    if (op?.mode === 'branch' || op?.mode === 'partner') { out.push(r.id); continue; }
    const taste = Math.max(...genres.map((g) => regionTaste(r.id, g, year)));
    if (taste >= 0.98) out.push(r.id);
  }
  return out;
}

/** 追加发行到新地区的补发/铺货成本（考虑当地市场大盘与当地合作/分公司减免） */
export function regionExpandCost(s: GameState, regionId: string, year: number): number {
  const op = s.regionOps?.[regionId];
  const disc = op?.mode === 'branch' ? BRANCH_DEF.marketingDiscount : op?.mode === 'partner' ? PARTNER_DEF.marketingDiscount : 0;
  return Math.round(6000 * dollarScale(year) * (1 - disc) / 100) * 100;
}

/**
 * 计算海外销量与收入（不影响 Hot 100/Billboard 200 的美国榜单点数与 RIAA 认证）：
 * 只统计已发行地区（不是一发行就全球发行）；每个地区按该市场最吃香的收录曲风计算口味
 * （如专辑里有乡村/流行/摇滚：美国吃乡村、欧洲吃流行），并叠加同企划单曲的当地打单引流。
 */
// 美国以外市场曲风现实：说唱/陷阱主要吃美国（海外一般）；乡村/ Americana 家族基本只在美国强势；K-Pop/J-Pop/雷鬼顿在特定地区由 regionTaste 额外放大。
const OVERSEAS_GENRE_MULT: Partial<Record<GenreId, number>> = { hiphop: 0.86, trap: 0.82, country: 0.72, americana: 0.78, bluegrass: 0.72, rockabilly: 0.8, blues: 0.9, smoothjazz: 0.86 };
const OVERSEAS_PHYSICAL_BIAS_JAPAN: [number, number][] = [[1970, 1.0], [1988, 1.35], [1998, 1.4], [2010, 1.1], [2020, 1.0]];

/** r54：一次算出 7 个海外地区的当地粉丝盘（原实现每个地区都重复循环 7 个地区 → 每张作品每周多算 49 次份额） */
function regionFanPools(artist: Artist, year: number): Record<string, number> {
  const total = Math.max(0, artist.fans);
  const out: Record<string, number> = {};
  const fp = regionFanTable(year);
  const usPool = Math.max(1, fp[0]);
  const shares: number[] = new Array(REGIONS.length);
  let sum = 0;
  for (let i = 0; i < REGIONS.length; i++) {
    const r = REGIONS[i];
    const poolRatio = fp[i + 1] / usPool;
    const taste = regionTaste(r.id, artist.genre, year);
    const pop = regionPopOf(artist, r.id);
    const affinity = REGION_AFFINITY[r.id] ?? 0.55;
    const v = poolRatio * taste * affinity * (0.25 + 0.9 * pop / 100);
    shares[i] = v; sum += v;
  }
  const den = 1 + sum;
  for (let i = 0; i < REGIONS.length; i++) out[REGIONS[i].id] = Math.round(total * shares[i] / den);
  out.us = Math.round(total / (1 + sum));
  return out;
}

// r55：同企划单曲索引（按 releases 数组引用 + 长度校验；单曲的 launched/heat 等变化在查询时实时读取，不缓存结果）
const singlesByProjectCache = new WeakMap<Release[], { len: number; firstId?: string; lastId?: string; map: Map<string, Release[]> }>();
function singlesByProject(releases: Release[]): Map<string, Release[]> {
  let c = singlesByProjectCache.get(releases);
  const firstId = releases.length ? releases[0]?.id : undefined;
  const lastId = releases.length ? releases[releases.length - 1]?.id : undefined;
  if (!c || c.len !== releases.length || c.firstId !== firstId || c.lastId !== lastId) {
    const map = new Map<string, Release[]>();
    for (let i = 0; i < releases.length; i++) {
      const r = releases[i];
      if (r.kind !== 'single' || r.projectId == null) continue;
      const arr = map.get(r.projectId);
      if (arr) arr.push(r); else map.set(r.projectId, [r]);
    }
    c = { len: releases.length, firstId, lastId, map };
    singlesByProjectCache.set(releases, c);
  }
  return c.map;
}

const JP_PHYS_BIAS_TABLES = new Map<number, number>();
function jpPhysBias(year: number): number {
  let v = JP_PHYS_BIAS_TABLES.get(year);
  if (v === undefined) {
    v = evalCurve(OVERSEAS_PHYSICAL_BIAS_JAPAN, year);
    if (JP_PHYS_BIAS_TABLES.size > 400) JP_PHYS_BIAS_TABLES.clear();
    JP_PHYS_BIAS_TABLES.set(year, v);
  }
  return v;
}

/** 同企划单曲在某海外地区对专辑销量的引流（promoSingles 已由 computeOverseas 预先筛好同企划在打单期内的单曲） */
function singleRegionPromoLift(s: GameState, album: Release, regionId: string, year: number, promoSingles: Release[]): number {
  const absWeek = s.date.absWeek;
  const scores: number[] = [];
  for (let ri = 0; ri < promoSingles.length; ri++) {
    const r = promoSingles[ri];
    if (!isReleasedOverseas(r, regionId)) continue;
    const age = absWeek - r.releaseAbsWeek;
    const trackGenre = releaseGenreForMarket(s, r, regionId, year);
    const taste = regionTaste(regionId, trackGenre, year);
    const decay = Math.exp(-age / 16);
    const mk = (r.regionMarketing?.[regionId]?.weeksLeft ?? 0) > 0 ? 1.25 : 1;
    const heat = clamp(r.heat / 100, 0, 1);
    const score = clamp(heat * decay * (0.55 + 0.45 * clamp(taste / 1.15, 0, 1.3)) * mk, 0, 1);
    if (score > 0.02) scores.push(score);
  }
  if (scores.length === 0) return 0;
  scores.sort((a, b) => b - a);
  let lift = scores[0] * 0.3;
  for (let i = 1; i < Math.min(3, scores.length); i++) lift += scores[i] * (i === 1 ? 0.12 : 0.06);
  return clamp(lift, 0, 0.42);
}

export function computeOverseas(
  s: GameState, artist: Artist, release: Release, year: number,
  input: {
    usUnits: number; usSalesRevenue: number; usStreamRevenue: number; rng: Rng; isAlbum: boolean; physicalRevShare?: number; albumLegCtx?: AlbumLongevityCtx | null;
    /** r100.2：美国当周流媒体原始次数与专辑 TEA 等效单位，用于各市场等效销量（含流媒体折算） */
    usStreams?: { paid: number; ad: number; video: number; programmed: number; total: number };
    albumTeaUnits?: number;
    /** r100.2 修订：2013+ 专辑海外纯销基准（美国纯销按 streaming 时代萎缩前的口径，海外再按各市场曲线换算） */
    overseasBaseUnits?: number;
  },
): OverseasResult {
  const rng = input.rng;
  const hasPhysical = release.formats.some((f) => f === 'vinylLP' || f === 'cassetteAlbum' || f === 'cdAlbum' || f === 'cdvd' || f === 'vinyl45' || f === 'rpm78' || f === 'cassingle' || f === 'cdsingle' || f === 'vinylSingle');
  const avgUnitRev = input.usUnits > 0 ? (input.usSalesRevenue / input.usUnits) * (hasPhysical ? 1.05 : 1) : 0;
  const repFactor = (0.75 + clamp((artist.publicRep ?? 55) / 100, 0.2, 1.0) * 0.3) * ((artist.radioBanWeeks ?? 0) > 0 ? 0.72 : 1);
  const physShare = clamp(input.physicalRevShare ?? 1, 0, 1);
  const baiqi = clamp(artist.japanBaiqi ?? 20, 0, 100);
  const isBestOf = release.compilation?.kind === 'greatest';
  const ops = s.regionOps ?? {};
  const regions: RegionContribution[] = [];
  let totalUnits = 0, totalEquivalent = 0, totalUnitRev = 0, totalStreamRev = 0;
  // r100.2：各市场流媒体构成沿用美国当周实际 mix（无流媒体时退回当年典型 mix），用于 SEA / 单曲等效销量
  const usSt = input.usStreams;
  const usStreamTotal = Math.max(0, usSt?.total ?? 0);
  const sm = usStreamTotal > 0 && usSt
    ? { paid: usSt.paid / usStreamTotal, ad: usSt.ad / usStreamTotal, video: usSt.video / usStreamTotal, programmed: usSt.programmed / usStreamTotal }
    : streamMixFor(year);
  // r54：海外粉丝盘一次算完；同企划单曲预先筛出（原实现每个地区都全量扫描 s.releases，后期 300+ 发行品时每张专辑每周扫描 2000+ 次）
  const __ov0 = profStart();
  const fanPools = regionFanPools(artist, year);
  let projectSingles: Release[] | null = null;
  if (input.isAlbum) {
    const absW = s.date.absWeek;
    projectSingles = [];
    const candidates = singlesByProject(s.releases).get(release.projectId);
    if (candidates) {
      for (let i = 0; i < candidates.length; i++) {
        const r = candidates[i];
        if (!r.launched) continue;
        if (release.editionType && r.releaseAbsWeek > release.releaseAbsWeek) continue;
        const age = absW - r.releaseAbsWeek;
        if (age < 0 || age > 60) continue;
        projectSingles.push(r);
      }
    }
  }
  profMark('ov_prep', __ov0);
  const __ov1 = profStart();
  for (const r of REGIONS) {
    if (!isReleasedOverseas(release, r.id)) continue; // 未发行地区：不产生销量、流媒体与榜单成绩
    const scale = regionScale(r.id, year);
    if (scale <= 0.001) continue;
    const marketGenre = releaseGenreForMarket(s, release, r.id, year);
    const taste = regionTaste(r.id, marketGenre, year);
    const gf = clamp(0.86 + 0.14 * genreFit(marketGenre, year), 0.86, 1.1);
    const gOverseas = OVERSEAS_GENRE_MULT[marketGenre] ?? 1;
    const age = clamp(s.date.absWeek - (release.regionReleaseAbsWeek?.[r.id] ?? release.releaseAbsWeek ?? s.date.absWeek), 0, 9999);
    const pop = regionPopOf(artist, r.id);
    // r100.2：地区欢迎度修正（旧 0.2→1.25 对新晋/中等欢迎度压制过强，海外销量只剩真实市场份额的 1/2–1/3）：0 → 0.45 倍，50 → 0.80，100 → 1.15
    const popFactor = 0.45 + (pop / 100) * 0.70; // 欢迎度 0 → 0.45 倍，欢迎度 100 → 1.15 倍
    const mk = release.regionMarketing?.[r.id];
    const mkBoost = mk && mk.weeksLeft > 0 ? 1 + (REGION_MARKETING_LEVELS[clamp(mk.level, 1, 3) - 1]?.boost ?? 0.25) : 1;
    const noise = rng.range(0.86, 1.14);
    const physicalBias = r.id === 'japan' ? jpPhysBias(year) : 1;
    // 当地粉丝盘：市场规模与口味越大、欢迎度越高，当地粉丝越多（对销量有温和加成）
    const localFans = fanPools[r.id] ?? 0;
    const fanF = 0.86 + 0.26 * clamp(Math.log10(1 + localFans) / 5.6, 0, 1);
    const op = ops[r.id];
    const opMult = op?.mode === 'branch' ? BRANCH_DEF.unitsMult : op?.mode === 'partner' ? PARTNER_DEF.unitsMult : 1;
    // r100.2：海外换算系数由 0.62 上调至 1.22——各市场相对美国的份额回到 IFPI 现实（英/欧/日等不再是美国销量的 1/2–1/3）
    const capYearOv = release.releaseYear || year;
    const ovBase = input.isAlbum && capYearOv >= 2013 && input.overseasBaseUnits != null ? input.overseasBaseUnits : input.usUnits;
    let units = ovBase * 1.22 * scale * taste * popFactor * repFactor * gf * gOverseas * noise * mkBoost * physicalBias * (hasPhysical || release.streaming ? 1 : 0.85) * fanF * opMult;
    // r100.2 修订：单曲地区周龄形状（日本首周集中 / 英欧慢热长跑 / 韩国音源首周化）+ 电台时代（1999–2004）本地实体单曲需求倍率
    const singleShape = input.isAlbum ? 1 : singleRegionShapeRatio(r.id, capYearOv, age);
    const singleRadioMult = input.isAlbum ? 1 : regionSingleRadioEraMult(r.id, capYearOv);
    if (!input.isAlbum) units *= singleShape * singleRadioMult * (r.id === 'japan' ? japanDigitalSingleMult(capYearOv) : 1); // r100.9：日本 2005–2012 单曲 = 实体 + 配信
    // r100.2 修订：2013+ 海外纯专辑销量按各市场萎缩曲线换算（美国纯销下滑不再一刀切拖垮日本等实体盘）
    if (input.isAlbum && capYearOv >= 2013) units *= regionAlbumEraMult(r.id, capYearOv);
    // 地区榜单热度（r64：仅日本 Oricon 仍有周榜反馈；其他地区不设榜，销量与知名度照常结算）
    if (r.id === 'japan') {
      const lift = regionChartLift(release, r.id);
      if (lift - 1 > 0) units *= Math.max(1, (lift - 1) * 0.8 + 1);
    }
    // 日本专属：卖气（首周爆发与精选号召力）
    if (r.id === 'japan') {
      if (isBestOf) units *= 1 + (baiqi / 100) * 1.35;
      else if (!release.editionType && age <= 1) units *= 1 + (baiqi / 100) * 0.55;
    }
    // r40 市场打法/对撞地区加成池（可叠加；按周倒计时；既作用于当地销量也作用于流媒体）
    let playSales = 1, playStream = 1;
    for (const b of release.regionBoosts?.[r.id] ?? []) {
      if (b.weeksLeft > 0) { playSales *= b.salesMult ?? 1; playStream *= b.streamMult ?? 1; }
    }
    units *= playSales;
    const fmtRevPref = physShare * regionFormatPref(r.id, 'physical', year) * (r.id === 'japan' && hasPhysical ? 1.12 : 1) + (1 - physShare) * regionFormatPref(r.id, 'download', year) * 0.95;
    let unitRev = units * avgUnitRev * r.priceFactor * fmtRevPref;
    let streamVolRatio = 0.8 * scale * taste * popFactor * repFactor * gf * gOverseas * noise * 1.9 * mkBoost * regionFormatPref(r.id, 'stream', year) * fanF * playStream;
    if (!input.isAlbum) streamVolRatio *= singleShape * singleRadioMult;
    let streamRev = input.usStreamRevenue * streamVolRatio * r.streamFactor;
    // 专辑：同企划单曲在该地区的打单引流（美国打乡村单曲 / 欧洲打流行单曲都能带动当地专辑）
    if (input.isAlbum) {
      const __op = profStart();
      const promoMul = 1 + singleRegionPromoLift(s, release, r.id, year, projectSingles ?? []);
      profMark('ov_promo', __op);
      units *= promoMul; streamRev *= promoMul; streamVolRatio *= promoMul;
    }
    // r100：海外专辑按当地市场曲线换算长尾倍率（英国/欧洲更慢热耐卖、日本首周集中但经典长卖、韩国最首周化；流媒体时代整体更长尾）
    if (input.isAlbum && input.albumLegCtx && !input.albumLegCtx.opts.holiday) {
      const c = input.albumLegCtx;
      const ratio = albumRegionShapeRatio(r.id, c.usParams, c.releaseYear, c.quality, c.wk, c.heat, c.opts);
      units *= ratio; streamRev *= ratio; streamVolRatio *= ratio;
    }
    // r99：离队艺人精选海外销量同样随离队年数衰减
    if (isBestOf && artist.leftAbsWeek != null) {
      const yrsLeft = Math.max(0, (s.date.absWeek - artist.leftAbsWeek) / 52);
      const decayBest = Math.max(0.18, Math.pow(0.72, yrsLeft));
      units *= decayBest;
      streamRev *= decayBest;
      streamVolRatio *= decayBest;
    }
    // r99：按作品发行年锁定该市场的历史上限与购买力（不能用当前年份，否则 1998 年卖 860 万张的日本专辑到 2020 年会突然被 200 万张的新上限压死）
    {
      const capYear = release.releaseYear || year;
      const kind: 'album' | 'single' = input.isAlbum ? 'album' : 'single';
      const __ghMult = release.compilation?.kind === 'greatest' && kind === 'album' ? 0.25 : 1; // r1010：精选集上限 ×0.25
      const cap = regionSalesCap(r.id, kind, capYear) * __ghMult;
      const already = Math.max(0, release.regionCumUnits?.[r.id] ?? 0);
      const soft = regionCapSaturation(already, cap);
      const pp = regionPurchasingPower(r.id, capYear);
      units *= soft * pp;
      streamRev *= soft * pp;
      streamVolRatio *= soft * pp;
      const wkCap = regionWeeklyCap(r.id, kind, capYear) * __ghMult;
      if (units > wkCap) { const ratio = units > 0 ? wkCap / units : 0; units = wkCap; streamRev *= ratio; streamVolRatio *= ratio; }
      // r100.2：达到/超过名义上限后 soft 平滑衰减（r=1 → 0.657，r=1.2 → 0.349，r=1.5 → 0.097，r≥2 → 0 为绝对上限）→ 周销量/流媒体/等效销量不再到顶硬停归零，也不会无限滚雪球
    }
    // r100.2：各市场等效销量（单曲 2013+ = 纯销量 + 点播音频流/100 或 150；专辑 2014+ = 纯销量 + TEA + SEA；之前 = 纯销量）
    const regionStreamsTotal = Math.max(0, usStreamTotal * streamVolRatio);
    let equivalentUnits = units;
    if (input.isAlbum) {
      if (year >= 2014) {
        const sea = albumSeaUnits(year, { paid: regionStreamsTotal * sm.paid, ad: regionStreamsTotal * sm.ad, video: regionStreamsTotal * sm.video });
        const teaScale = input.usUnits > 0 ? units / input.usUnits : 0;
        const tea = Math.max(0, (input.albumTeaUnits ?? 0) * teaScale);
        equivalentUnits = units + tea + sea;
      }
    } else if (year >= 2013) {
      equivalentUnits = singleEquivalentUnits(year, units, regionStreamsTotal * (sm.paid + sm.ad));
    }
    unitRev = units * avgUnitRev * r.priceFactor * fmtRevPref;
    if (op?.mode === 'partner') { unitRev *= PARTNER_DEF.revenueShare; streamRev *= PARTNER_DEF.revenueShare; }
    const revenue = unitRev + streamRev;
    totalUnits += units; totalEquivalent += equivalentUnits; totalUnitRev += unitRev; totalStreamRev += streamRev;
    regions.push({ id: r.id, name: r.name, flag: r.flag, units, equivalentUnits, streamsTotal: regionStreamsTotal, unitRevenue: unitRev, streamRevenue: streamRev, revenue, taste, scale, pop });
  }
  profMark('ov_regions', __ov1);
  regions.sort((a, b) => b.revenue - a.revenue);
  return { units: totalUnits, equivalentUnits: totalEquivalent, revenue: totalUnitRev + totalStreamRev, unitRevenue: totalUnitRev, streamRevenue: totalStreamRev, regions };
}

/** 每周海外销量反哺地区欢迎度（在 releases.ts 中调用）；当地合作/分公司加速增长 */
export function growRegionPopFromSales(artist: Artist, regions: RegionContribution[], marketing: Release['regionMarketing'], s?: GameState): void {
  for (const r of regions) {
    const mk = marketing?.[r.id];
    const mkMul = mk && mk.weeksLeft > 0 ? 1.6 : 1;
    const op = s?.regionOps?.[r.id];
    const opMul = op?.mode === 'branch' ? BRANCH_DEF.popMul : op?.mode === 'partner' ? PARTNER_DEF.popMul : 1;
    // 销量越大、口味越契合，欢迎度涨得越快；到达高位后增速放缓
    const cur = regionPopOf(artist, r.id);
    const gain = clamp(Math.log10(1 + r.units) * 0.35 * r.taste * mkMul * opMul * (1.05 - cur / 110), 0.02, 2.2);
    bumpRegionPop(artist, r.id, gain);
  }
}

/** 当地粉丝盘估算：按地区市场规模 × 口味 × 欢迎度占艺人总粉丝的比例，再把总盘分摊到各地 */
export function regionFansOf(artist: Artist, regionId: string, year: number): number {
  const rd = regionDef(regionId);
  const total = Math.max(0, artist.fans);
  if (!rd) return regionId === 'us' ? total : 0;
  if (regionId === 'us') {
    let overseas = 0;
    for (const r of REGIONS) overseas += rawRegionShare(artist, r.id, year);
    return Math.round(total / (1 + overseas));
  }
  let sum = 0;
  let mine = 0;
  for (const r of REGIONS) { const v = rawRegionShare(artist, r.id, year); sum += v; if (r.id === regionId) mine = v; }
  return Math.round(total * mine / (1 + sum));
}
function rawRegionShare(artist: Artist, regionId: string, year: number): number {
  if (regionId === 'us') return 1;
  if (!REGION_MAP.has(regionId)) return 0;
  // 粉丝盘按真实听众大盘（人口 × 音乐受众）比例分摊，再乘文化亲缘、流派口味与地区欢迎度
  const fp = regionFanTable(year);
  const poolRatio = fp[REGION_INDEX.get(regionId)!] / Math.max(1, fp[0]);
  const taste = regionTaste(regionId, artist.genre, year);
  const pop = regionPopOf(artist, regionId);
  // 英语市场的文化亲近度加成：英国/澳新/欧洲对美国艺人接受度更高，日韩/拉美相对本地化
  const affinity = REGION_AFFINITY[regionId] ?? 0.55;
  return poolRatio * taste * affinity * (0.25 + 0.9 * pop / 100);
}

/** 某地区某年的流派口味系数（统一由 regionspalate 的地区口味曲线驱动：结构性偏好 × 真实年代浪潮 × 慢周期，每年都在变） */
export function regionTaste(regionId: string, genre: GenreId, year: number): number {
  return palateTaste(regionId, genre, year);
}

/** 曲风口味分（0–100，所有 7 个市场统一口径，与排行/风向/销量倍率同源） */
export function regionTrendScore(regionId: string, genre: GenreId, year: number): number {
  return palateScore(regionId, genre, year);
}

const JP_PREF = {
  physical: [[1950, 1], [1975, 1.2], [1985, 1.5], [1998, 1.65], [2008, 1.4], [2018, 1.15], [2030, 1.1]] as [number, number][],
  download: [[2004, .7], [2008, .9], [2015, .8], [2025, .7]] as [number, number][],
  stream: [[2010, .6], [2015, .85], [2020, 1.0], [2030, 1.0]] as [number, number][],
};
const KR_PREF = {
  physical: [[1950, .8], [1995, 1.15], [2005, 1.3], [2012, 1.25], [2020, 1.15]] as [number, number][],
  download: [[2002, .9], [2008, .75], [2014, .6]] as [number, number][],
  stream: [[2010, .85], [2015, 1.15], [2020, 1.25]] as [number, number][],
};
const LATAM_PREF = {
  physical: [[1950, .9], [1995, .85], [2003, .65], [2015, .7]] as [number, number][],
  download: [[2004, .8], [2010, .95], [2016, .85]] as [number, number][],
  stream: [[2012, .9], [2016, 1.2], [2020, 1.25]] as [number, number][],
};
const EU_DL: [number, number][] = [[2004, 1.05], [2010, 1.15], [2014, 1.0]];
const UK_DL: [number, number][] = [[2004, 1.05], [2009, 1.1]];
const FORMAT_PREF_TABLES = new Map<number, Float64Array>();
const FORMAT_KIND_INDEX: Record<string, number> = { physical: 0, download: 1, stream: 2 };
function formatPrefTable(year: number): Float64Array {
  let t = FORMAT_PREF_TABLES.get(year);
  if (t) return t;
  if (FORMAT_PREF_TABLES.size > 400) FORMAT_PREF_TABLES.clear();
  t = new Float64Array(REGION_COUNT * 3);
  t.fill(1);
  for (let i = 0; i < REGIONS.length; i++) {
    const id = REGIONS[i].id;
    const o = (i + 1) * 3;
    if (id === 'japan') {
      t[o] = evalCurve(JP_PREF.physical, year); t[o + 1] = evalCurve(JP_PREF.download, year); t[o + 2] = evalCurve(JP_PREF.stream, year);
    } else if (id === 'korea') {
      t[o] = evalCurve(KR_PREF.physical, year); t[o + 1] = evalCurve(KR_PREF.download, year); t[o + 2] = evalCurve(KR_PREF.stream, year);
    } else if (id === 'latam') {
      t[o] = evalCurve(LATAM_PREF.physical, year); t[o + 1] = evalCurve(LATAM_PREF.download, year); t[o + 2] = evalCurve(LATAM_PREF.stream, year);
    } else if (id === 'europe') {
      t[o + 1] = evalCurve(EU_DL, year);
    } else if (id === 'uk') {
      t[o + 1] = evalCurve(UK_DL, year);
    }
  }
  FORMAT_PREF_TABLES.set(year, t);
  return t;
}
/** 各地区实体 / 下载 / 流媒体的时代红利（贴紧现实：日本实体强、韩国实体+流媒体、拉美流媒体跳跃等） */
export function regionFormatPref(regionId: string, kind: 'physical' | 'download' | 'stream', year: number): number {
  const idx = REGION_INDEX.get(regionId);
  if (idx === undefined) return 1;
  return formatPrefTable(year)[idx * 3 + FORMAT_KIND_INDEX[kind]];
}

/** 当地合作企划费用（打开知名度后可与当地顶流/厂牌合作） */
export function regionCollabCost(year: number): number {
  return Math.round(45000 * dollarScale(year) / 100) * 100;
}

/** 地区口味 Top 流派（给界面展示） */
export function topTastes(r: RegionDef, n = 3, year = 2000): { genre: GenreId; value: number; score: number }[] {
  return regionGenreRanking(r.id, year).slice(0, n).map((x) => ({ genre: x.genre, value: x.taste, score: x.score }));
}

export type { WeekMetrics };
