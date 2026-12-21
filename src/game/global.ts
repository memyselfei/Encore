/* 全球市场（美国以外）：只保留销量、地区欢迎度、地区曲风偏好、地区营销活动、巡演与丑闻影响；不做独立榜单 */
import { Artist, GameState, GenreId, Release, WeekMetrics } from './types';
import { Rng, clamp, evalCurve } from './rng';
import { genreFit } from './genres';
import { dollarScale } from './eras';
import { releaseGenreForMarket } from './trackmeta';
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

/** 美国本土基准曲线（其他地区的 scale 均相对美国） */
export const US_MARKET_SCALE: [number, number][] = [[1950, 1], [1975, 1], [2000, 1], [2025, 1], [2040, 1]];
export const US_FAN_POOL: [number, number][] = [[1950, 55], [1970, 85], [1990, 115], [2010, 140], [2025, 155], [2040, 160]];

export const REGIONS: RegionDef[] = [
  {
    id: 'uk', name: '英国', flag: '🇬🇧', priceFactor: 0.86, streamFactor: 0.66,
    scale: [[1950, .09], [1960, .12], [1968, .16], [1978, .20], [1990, .22], [2000, .24], [2010, .23], [2020, .22], [2030, .21], [2040, .21]],
    fanPool: [[1950, 12], [1970, 18], [1990, 24], [2010, 30], [2025, 34], [2040, 36]],
    tastes: { rock: 1.35, pop: 1.2, synthpop: 1.28, soul: 1.15, edm: 1.2, punk: 1.22, grunge: 1.05, disco: 1.0, funk: 1.0, rnb: 1.08, hiphop: 0.96, folk: 1.0, metal: 1.0, reggae: 0.92, latin: 0.72, jazz: 0.9, country: 0.68 },
    note: '世界第三大唱片市场之一：摇滚、合成器流行、灵魂乐与电子乐的天堂；英伦摇滚与朋克格外吃香。',
  },
  {
    id: 'europe', name: '欧洲大陆', flag: '🇪🇺', priceFactor: 0.82, streamFactor: 0.58,
    scale: [[1950, .17], [1960, .24], [1975, .40], [1990, .55], [2000, .58], [2010, .60], [2020, .58], [2030, .57], [2040, .57]],
    fanPool: [[1950, 80], [1970, 120], [1990, 160], [2010, 190], [2025, 205], [2040, 210]],
    tastes: { edm: 1.42, disco: 1.28, synthpop: 1.2, pop: 1.08, metal: 1.18, rock: 0.98, jazz: 0.98, funk: 1.02, soul: 0.92, hiphop: 0.9, rnb: 0.9, latin: 1.02, folk: 0.82, reggae: 0.92, punk: 0.95, grunge: 0.86, country: 0.55 },
    note: '德/法/意/西/北欧等组成的欧洲大陆：电子舞曲、迪斯科与合成器流行的主场，金属与爵士也有稳定受众。',
  },
  {
    id: 'japan', name: '日本', flag: '🇯🇵', priceFactor: 1.08, streamFactor: 0.58,
    scale: [[1950, .03], [1960, .06], [1970, .14], [1980, .22], [1990, .30], [1998, .33], [2008, .28], [2015, .25], [2020, .25], [2030, .24], [2040, .24]],
    fanPool: [[1950, 20], [1970, 40], [1990, 58], [2010, 66], [2025, 62], [2040, 56]],
    tastes: { synthpop: 1.3, rock: 1.25, pop: 1.28, jazz: 1.15, metal: 1.12, edm: 1.1, disco: 1.08, funk: 1.02, punk: 0.95, soul: 0.92, folk: 0.85, grunge: 0.82, rnb: 0.85, hiphop: 0.76, reggae: 0.7, latin: 0.7, country: 0.5 },
    note: '全球第二大唱片市场、最舍得买实体的市场：80–90 年代 CD/磁带销量惊人，精选与多版本单曲盛行；摇滚、合成器流行、爵士与金属极受欢迎。',
  },
  {
    id: 'korea', name: '韩国', flag: '🇰🇷', priceFactor: 0.82, streamFactor: 0.50,
    scale: [[1950, .002], [1970, .004], [1985, .008], [1995, .02], [2005, .04], [2012, .07], [2018, .11], [2023, .15], [2030, .17], [2040, .18]],
    fanPool: [[1950, 3], [1970, 6], [1990, 12], [2005, 22], [2015, 29], [2025, 33], [2040, 32]],
    tastes: { pop: 1.4, hiphop: 1.18, rnb: 1.14, edm: 1.16, synthpop: 1.05, disco: 1.0, rock: 0.86, soul: 0.92, funk: 0.92, country: 0.4, metal: 0.72, punk: 0.7, grunge: 0.65, folk: 0.7, latin: 0.8, reggae: 0.65 },
    note: '流行、嘻哈、R&B 与电子舞曲的热土，2010 年代后 K-pop 带动市场规模暴涨、实体专辑收藏文化浓厚；单曲/EP/专辑合并统计。',
  },
  {
    id: 'latam', name: '拉丁美洲', flag: '🌎', priceFactor: 0.66, streamFactor: 0.36,
    scale: [[1950, .03], [1970, .06], [1990, .08], [2005, .09], [2015, .11], [2020, .14], [2025, .16], [2035, .17], [2040, .17]],
    fanPool: [[1950, 25], [1970, 45], [1990, 75], [2005, 105], [2015, 130], [2025, 150], [2040, 160]],
    tastes: { latin: 1.85, reggae: 1.25, pop: 1.08, disco: 1.05, edm: 1.08, funk: 0.96, soul: 0.9, rnb: 0.92, rock: 0.86, hiphop: 0.85, synthpop: 0.92, country: 0.5, folk: 0.72, jazz: 0.75, metal: 0.8, grunge: 0.72, punk: 0.78 },
    note: '拉丁与雷鬼的绝对主场：拉丁艺人在这里的销量可以是美国的数倍；2010 年代后流媒体渗透率极高。',
  },
  {
    id: 'anz', name: '澳新与其他英语市场', flag: '🌏', priceFactor: 0.88, streamFactor: 0.62,
    scale: [[1950, .04], [1970, .06], [1990, .07], [2005, .07], [2015, .065], [2025, .06], [2040, .06]],
    fanPool: [[1950, 4], [1970, 6], [1990, 9], [2010, 12], [2025, 14], [2040, 15]],
    tastes: { rock: 1.18, pop: 1.08, country: 1.05, edm: 1.05, synthpop: 1.02, folk: 1.0, punk: 1.0, grunge: 1.05, rnb: 0.96, soul: 0.96, disco: 0.92, hiphop: 0.94, metal: 0.98, funk: 0.9, reggae: 0.96, latin: 0.82, jazz: 0.9 },
    note: '澳大利亚、新西兰等英语市场：口味接近英美主流，规模不大但稳定，是英语艺人巡演与出口的顺路站。',
  },
];

export type RegionId = string;

export interface RegionContribution {
  id: string;
  name: string;
  flag: string;
  units: number;
  unitRevenue: number;
  streamRevenue: number;
  revenue: number;
  taste: number;
  scale: number;
  pop: number; // 地区欢迎度（计算时）
}

export interface OverseasResult {
  units: number;
  revenue: number;
  unitRevenue: number;
  streamRevenue: number;
  regions: RegionContribution[];
}

export function regionDef(id: string): RegionDef | undefined {
  return REGIONS.find((r) => r.id === id);
}

export function regionName(id: string): string {
  return regionDef(id)?.name ?? id;
}

/** 当前年代某地区的市场规模（相对美国；us=1） */
export function regionScale(id: string, year: number): number {
  if (id === 'us') return 1;
  const r = regionDef(id);
  return r ? evalCurve(r.scale, year) : 0;
}

/** 某地区的听众/粉丝大盘（百万音乐受众；us 走美国基准曲线） */
export function regionFanPool(id: string, year: number): number {
  if (id === 'us') return evalCurve(US_FAN_POOL, year);
  const r = regionDef(id);
  return r ? evalCurve(r.fanPool, year) : 0;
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
  if (!artist.regionPop) artist.regionPop = initRegionPop({ next: () => 0.5, int: () => 5, range: (a: number, b: number) => (a + b) / 2, chance: () => false, pick: (arr: readonly number[]) => arr[0], shuffle: (arr: readonly number[]) => arr.slice(), weighted: (it: readonly { value: number }[]) => it[0].value, gauss: () => 0 } as unknown as Rng, artist.fame, artist.genre);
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

/** 地区榜单名次带来的当地销量加成（上周名次越高，本周越热） */
function regionChartLift(release: Release, regionId: string): number {
  // 韩国 Circle 是单曲+EP+专辑合并榜（key: korea:combined），此前只查 single/album 导致韩国名次永远不反哺销量
  const cp = regionId === 'korea'
    ? release.regionChartPos?.['korea:combined']
    : (release.regionChartPos?.[`${regionId}:single`] ?? release.regionChartPos?.[`${regionId}:album`]);
  if (!cp) return 1;
  return cp === 1 ? 1.28 : cp <= 3 ? 1.18 : cp <= 10 ? 1.1 : cp <= 20 ? 1.04 : 1;
}

/** 某发行品已发行的海外地区（未设置 = 全部海外地区，兼容旧存档；空数组 = 仅美国本土） */
export function overseasRegionsOf(rel: Release): string[] {
  const all = REGIONS.map((r) => r.id);
  if (!rel.overseasRegions) return all;
  return all.filter((id) => rel.overseasRegions!.includes(id));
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
  const shares: Record<string, number> = {};
  let sum = 0;
  for (const r of REGIONS) { const v = rawRegionShare(artist, r.id, year); shares[r.id] = v; sum += v; }
  const den = 1 + sum;
  for (const r of REGIONS) out[r.id] = Math.round(total * shares[r.id] / den);
  let overseas = 0;
  for (const r of REGIONS) overseas += shares[r.id];
  out.us = Math.round(total / (1 + overseas));
  return out;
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
  input: { usUnits: number; usSalesRevenue: number; usStreamRevenue: number; rng: Rng; isAlbum: boolean; physicalRevShare?: number },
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
  let totalUnits = 0, totalUnitRev = 0, totalStreamRev = 0;
  // r54：海外粉丝盘一次算完；同企划单曲预先筛出（原实现每个地区都全量扫描 s.releases，后期 300+ 发行品时每张专辑每周扫描 2000+ 次）
  const fanPools = regionFanPools(artist, year);
  let projectSingles: Release[] | null = null;
  if (input.isAlbum) {
    const absW = s.date.absWeek;
    projectSingles = [];
    for (let i = 0; i < s.releases.length; i++) {
      const r = s.releases[i];
      if (r.kind !== 'single' || !r.launched || r.projectId !== release.projectId) continue;
      if (release.editionType && r.releaseAbsWeek > release.releaseAbsWeek) continue;
      const age = absW - r.releaseAbsWeek;
      if (age < 0 || age > 60) continue;
      projectSingles.push(r);
    }
  }
  for (const r of REGIONS) {
    if (!isReleasedOverseas(release, r.id)) continue; // 未发行地区：不产生销量、流媒体与榜单成绩
    const scale = evalCurve(r.scale, year);
    if (scale <= 0.001) continue;
    const marketGenre = releaseGenreForMarket(s, release, r.id, year);
    const taste = regionTaste(r.id, marketGenre, year);
    const gf = clamp(0.86 + 0.14 * genreFit(marketGenre, year), 0.86, 1.1);
    const gOverseas = OVERSEAS_GENRE_MULT[marketGenre] ?? 1;
    const age = clamp(s.date.absWeek - (release.regionReleaseAbsWeek?.[r.id] ?? release.releaseAbsWeek ?? s.date.absWeek), 0, 9999);
    const pop = regionPopOf(artist, r.id);
    const popFactor = 0.2 + (pop / 100) * 1.05; // 欢迎度 0 → 0.2 倍，欢迎度 100 → 1.25 倍
    const mk = release.regionMarketing?.[r.id];
    const mkBoost = mk && mk.weeksLeft > 0 ? 1 + (REGION_MARKETING_LEVELS[clamp(mk.level, 1, 3) - 1]?.boost ?? 0.25) : 1;
    const noise = rng.range(0.86, 1.14);
    const physicalBias = r.id === 'japan' ? evalCurve(OVERSEAS_PHYSICAL_BIAS_JAPAN, year) : 1;
    // 当地粉丝盘：市场规模与口味越大、欢迎度越高，当地粉丝越多（对销量有温和加成）
    const localFans = fanPools[r.id] ?? 0;
    const fanF = 0.86 + 0.26 * clamp(Math.log10(1 + localFans) / 5.6, 0, 1);
    const op = ops[r.id];
    const opMult = op?.mode === 'branch' ? BRANCH_DEF.unitsMult : op?.mode === 'partner' ? PARTNER_DEF.unitsMult : 1;
    let units = input.usUnits * 0.62 * scale * taste * popFactor * repFactor * gf * gOverseas * noise * mkBoost * physicalBias * (hasPhysical || release.streaming ? 1 : 0.85) * fanF * opMult;
    // 地区榜单热度
    if (r.id === 'japan' || r.id === 'korea') units *= regionChartLift(release, r.id) - 1 > 0 ? Math.max(1, (regionChartLift(release, r.id) - 1) * 0.8 + 1) : 1;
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
    let streamRev = input.usStreamRevenue * 0.8 * scale * taste * popFactor * repFactor * gf * gOverseas * noise * r.streamFactor * 1.9 * mkBoost * regionFormatPref(r.id, 'stream', year) * fanF * playStream;
    // 专辑：同企划单曲在该地区的打单引流（美国打乡村单曲 / 欧洲打流行单曲都能带动当地专辑）
    if (input.isAlbum) {
      const promoMul = 1 + singleRegionPromoLift(s, release, r.id, year, projectSingles ?? []);
      units *= promoMul; streamRev *= promoMul;
      unitRev = units * avgUnitRev * r.priceFactor * fmtRevPref;
    }
    if (op?.mode === 'partner') { unitRev *= PARTNER_DEF.revenueShare; streamRev *= PARTNER_DEF.revenueShare; }
    const revenue = unitRev + streamRev;
    totalUnits += units; totalUnitRev += unitRev; totalStreamRev += streamRev;
    regions.push({ id: r.id, name: r.name, flag: r.flag, units, unitRevenue: unitRev, streamRevenue: streamRev, revenue, taste, scale, pop });
  }
  regions.sort((a, b) => b.revenue - a.revenue);
  return { units: totalUnits, revenue: totalUnitRev + totalStreamRev, unitRevenue: totalUnitRev, streamRevenue: totalStreamRev, regions };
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
  const r = regionDef(regionId);
  if (!r) return 0;
  // 粉丝盘按真实听众大盘（人口 × 音乐受众）比例分摊，再乘文化亲缘、流派口味与地区欢迎度
  const poolRatio = regionFanPool(regionId, year) / Math.max(1, regionFanPool('us', year));
  const taste = regionTaste(regionId, artist.genre, year);
  const pop = regionPopOf(artist, regionId);
  // 英语市场的文化亲近度加成：英国/澳新/欧洲对美国艺人接受度更高，日韩/拉美相对本地化
  const affinity = regionId === 'uk' ? 0.85 : regionId === 'anz' ? 0.75 : regionId === 'europe' ? 0.62 : regionId === 'latam' ? 0.48 : regionId === 'japan' ? 0.55 : regionId === 'korea' ? 0.42 : 0.55;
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

const REGION_FORMAT_PREF_CACHE = new Map<string, number>();
/** 各地区实体 / 下载 / 流媒体的时代红利（贴紧现实：日本实体强、韩国实体+流媒体、拉美流媒体跳跃等） */
export function regionFormatPref(regionId: string, kind: 'physical' | 'download' | 'stream', year: number): number {
  const ck = `${regionId}|${kind}|${year}`;
  const hit = REGION_FORMAT_PREF_CACHE.get(ck);
  if (hit !== undefined) return hit;
  const v = regionFormatPrefRaw(regionId, kind, year);
  if (REGION_FORMAT_PREF_CACHE.size > 6000) REGION_FORMAT_PREF_CACHE.clear();
  REGION_FORMAT_PREF_CACHE.set(ck, v);
  return v;
}
function regionFormatPrefRaw(regionId: string, kind: 'physical' | 'download' | 'stream', year: number): number {
  switch (regionId) {
    case 'japan':
      if (kind === 'physical') return evalCurve([[1950, 1], [1975, 1.2], [1985, 1.5], [1998, 1.65], [2008, 1.4], [2018, 1.15], [2030, 1.1]], year);
      if (kind === 'download') return evalCurve([[2004, .7], [2008, .9], [2015, .8], [2025, .7]], year);
      return evalCurve([[2010, .6], [2015, .85], [2020, 1.0], [2030, 1.0]], year);
    case 'korea':
      if (kind === 'physical') return evalCurve([[1950, .8], [1995, 1.15], [2005, 1.3], [2012, 1.25], [2020, 1.15]], year);
      if (kind === 'download') return evalCurve([[2002, .9], [2008, .75], [2014, .6]], year);
      return evalCurve([[2010, .85], [2015, 1.15], [2020, 1.25]], year);
    case 'latam':
      if (kind === 'physical') return evalCurve([[1950, .9], [1995, .85], [2003, .65], [2015, .7]], year);
      if (kind === 'download') return evalCurve([[2004, .8], [2010, .95], [2016, .85]], year);
      return evalCurve([[2012, .9], [2016, 1.2], [2020, 1.25]], year);
    case 'europe':
      if (kind === 'download') return evalCurve([[2004, 1.05], [2010, 1.15], [2014, 1.0]], year);
      return 1;
    case 'uk':
      if (kind === 'download') return evalCurve([[2004, 1.05], [2009, 1.1]], year);
      return 1;
    default: return 1;
  }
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
