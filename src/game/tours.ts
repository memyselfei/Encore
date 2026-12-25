/* 巡演系统：俱乐部 / 剧院 / 体育馆 / 体育场 / 驻场，每周结算票房、现场口碑与粉丝转化 */
import { Artist, FinanceReport, GameState, GenreId, Tour, TourParams, TourPricingMode, TourPurpose, TourShowLog, TourSponsor, TourTier, TourVocalMode, TourWeekLog } from './types';
import { Rng, clamp, evalCurve, round } from './rng';
import {
  planTicketingWeek, resolveTicketingConfig, settleTourWeek, ticketingFanFeeRate, ticketingSettlementRate,
  DEFAULT_DYNAMIC_CAP, ALL_IN_MANDATORY_FROM, DYNAMIC_PRICING_FROM, FACE_RESALE_FROM, VERIFIED_FAN_FROM,
} from './ticketing';
import { dollarScale, genreFitLabel, formulaFor } from './eras';
import { CONDITION_MAP, conditionMods, effectiveStats, hasCondition } from './conditions';
import { queueFans, hasTrait } from './artists';
import { findArtistById, news } from './releases';
import { holidaySeasonStrengthFor } from './season';
import { GENRES } from './genres';
import type { WorldAgg } from './releases';
import { BASE_TASTE, BRANCH_DEF, PARTNER_DEF, REGION_MARKETING_LEVELS, bumpRegionPop, regionDef, regionPopOf, regionScale, regionTaste } from './global';
import { getVenuePool } from './venues';
import { ensureVocalCondition, vocalLiveModifier } from './vocal';
import { roleStaff } from './roles';
import { contractExitBlocker, recoupAdvanceFromAncillary } from './contracts';

export interface TourTierDef {
  id: TourTier;
  name: string;
  icon: string;
  capacity: number;
  minFame: number;
  minDates: number;
  maxDates: number;
  showsPerWeek: number;
  prodCostBase: number; // 2020 美元/场（标准制作）
  ticketBase: number;   // 2020 美元（基准票价）
  from: number;
  tierFit: number;      // 场馆号召力系数（小场更容易坐满，大场需要更庞大的粉丝盘）
  fanConvert: number;   // 死忠转化系数
  buzzPerShow: number;  // 每场带来的话题度
  desc: string;
}

export const TOUR_TIERS: Record<TourTier, TourTierDef> = {
  club: { id: 'club', name: '俱乐部巡演', icon: '🎸', capacity: 850, minFame: 3, minDates: 6, maxDates: 16, showsPerWeek: 3, prodCostBase: 2500, ticketBase: 28, from: 1950, tierFit: 1.6, fanConvert: 1.35, buzzPerShow: 0.35, desc: '小场地、近距离，新人攒死忠与舞台经验的最佳起点：上座容易、死忠转化最高，但赚不了大钱。' },
  theater: { id: 'theater', name: '剧院巡演', icon: '🎭', capacity: 2800, minFame: 24, minDates: 10, maxDates: 24, showsPerWeek: 3, prodCostBase: 8000, ticketBase: 55, from: 1950, tierFit: 1.22, fanConvert: 1.12, buzzPerShow: 0.6, desc: '体面的中大型剧院巡演，票价与成本均衡，适合有代表作的成长型艺人。' },
  arena: { id: 'arena', name: '体育馆巡演', icon: '🏟️', capacity: 14000, minFame: 48, minDates: 14, maxDates: 36, showsPerWeek: 2, prodCostBase: 50000, ticketBase: 95, from: 1965, tierFit: 0.86, fanConvert: 1.0, buzzPerShow: 1.25, desc: '万人场馆，票房与制作成本都上量：需要一线号召力与扎实的舞台实力，否则空座会很显眼。' },
  stadium: { id: 'stadium', name: '体育场巡演', icon: '🏟️', capacity: 46000, minFame: 73, minDates: 16, maxDates: 48, showsPerWeek: 2, prodCostBase: 160000, ticketBase: 135, from: 1975, tierFit: 0.6, fanConvert: 0.95, buzzPerShow: 2.4, desc: '几万人合唱的超级巡演：只有真正的巨星撑得起，单场成本惊人，但总票房与话题度也是王炸。' },
  residency: { id: 'residency', name: '驻场演出', icon: '🎰', capacity: 4200, minFame: 40, minDates: 8, maxDates: 24, showsPerWeek: 3, prodCostBase: 24000, ticketBase: 110, from: 1992, tierFit: 1.02, fanConvert: 1.05, buzzPerShow: 0.75, desc: '拉斯维加斯式长期驻唱：不用全美奔波、票价高、成本可控，适合需要照顾状态或想稳定赚钱的大牌。' },
};

/** 巡演演出姿态（全开麦 / 半开麦 / 假唱 / 划水）：省体力但损口碑，小概率被抓包上新闻 */
export const VOCAL_MODES: Record<TourVocalMode, { id: TourVocalMode; name: string; icon: string; desc: string; energyMult: number; ratingMod: number; incidentChance: number; incident?: TourShowLog['incident'] }> = {
  live: { id: 'live', name: '全开麦真唱', icon: '🎤', desc: '每场全力真唱：最耗体力，但现场评分与口碑最稳，是传奇现场的唯一正路。', energyMult: 1, ratingMod: 0, incidentChance: 0 },
  half: { id: 'half', name: '半开麦', icon: '🎚️', desc: '垫音辅助：只耗约 72% 体力，现场评分 -5；每场约 9% 概率被观众识破“半开麦”，损口碑。', energyMult: 0.72, ratingMod: -5, incidentChance: 0.09, incident: 'half_exposed' },
  lipsync: { id: 'lipsync', name: '对口型假唱', icon: '💋', desc: '几乎不耗体力（42%），但现场评分 -11；每场约 22% 概率被现场抓包：口碑重创、赞助商撤资并索赔。', energyMult: 0.42, ratingMod: -11, incidentChance: 0.22, incident: 'lipsync_caught' },
  slack: { id: 'slack', name: '划水', icon: '🐟', desc: '省力敷衍（体力仅耗 34%），现场评分暴跌 -16；每场约 26% 概率被拍下划水片段疯传：话题度上升但口碑受损。', energyMult: 0.34, ratingMod: -16, incidentChance: 0.26, incident: 'slack_viral' },
};

export const VOCAL_MODE_LIST: TourVocalMode[] = ['live', 'half', 'lipsync', 'slack'];

/** 巡演性质：Era 巡演 / 独立巡演 / 隐退 Farewell 巡演 */
export const TOUR_PURPOSES: { id: TourPurpose; name: string; icon: string; desc: string }[] = [
  { id: 'era', name: 'Era 巡演', icon: '✨', desc: '配合新专辑 / Era 的常规巡演：近一年有新作或话题时号召力 +10%，否则 -6%；热度与话题均衡。' },
  { id: 'independent', name: '独立巡演', icon: '🎸', desc: '不靠大制作的小型独立巡演：关注度低（上座 -16%、话题度仅一半、知名度涨得慢），但成本 -20%、死忠转化更高。' },
  { id: 'farewell', name: '隐退 Farewell 巡演', icon: '🕊️', desc: '传奇谢幕：上座 +30%、话题度 ×2.2，拉满关注度；巡演收官后艺人正式隐退（需年满 42 岁或知名度 ≥55）。' },
];

export function tourPurposeDef(p?: TourPurpose) { return TOUR_PURPOSES.find((x) => x.id === (p ?? 'era')) ?? TOUR_PURPOSES[0]; }

/** 巡演赞助商目录（签约时按当年美元购买力折算） */
export const TOUR_SPONSORS: TourSponsor[] = [
  { id: 'local', name: '本地唱片行 / 精酿联合赞助', icon: '🍺', upfront: 30000, perShow: 2000, bonusPerShow: 600, minRating: 64, desc: '地方品牌联合赞助：门槛低，口碑 ≥64 分每场额外奖励；撤资风险小。' },
  { id: 'drink', name: '全国饮料品牌', icon: '🥤', upfront: 400000, perShow: 14000, bonusPerShow: 4500, minRating: 68, desc: '全国性快消品牌：要求现场口碑稳定在 68 分以上，否则每场只付基础赞助费。' },
  { id: 'auto', name: '汽车 / 科技冠名', icon: '🚗', upfront: 1200000, perShow: 42000, bonusPerShow: 14000, minRating: 74, desc: '冠名级赞助：舞台冠名露出，要求一线号召力与 74 分以上口碑。' },
  { id: 'lux', name: '奢侈品全球代言级赞助', icon: '💎', upfront: 3500000, perShow: 95000, bonusPerShow: 35000, minRating: 80, desc: '国际奢侈品集团：口碑必须 80 分以上；假唱被抓立即撤资并索赔 50% 预付金（需知名度 ≥ 60）。' },
];

/** 按年份折算后的赞助商报价 */
export function tourSponsorsForYear(year: number): TourSponsor[] {
  const sc = dollarScale(year);
  return TOUR_SPONSORS.map((sp) => ({ ...sp, upfront: Math.round(sp.upfront * sc / 100) * 100, perShow: Math.round(sp.perShow * sc / 100) * 100, bonusPerShow: Math.round(sp.bonusPerShow * sc / 50) * 50 }));
}

export function tourSponsorById(id: string | null | undefined, year: number): TourSponsor | null {
  if (!id) return null;
  return tourSponsorsForYear(year).find((x) => x.id === id) ?? null;
}

function hasRecentWork(s: GameState, artist: Artist): boolean {
  for (const r of s.releases) {
    if (r.artistId === artist.id && r.launched && s.date.absWeek - r.releaseAbsWeek <= 52) return true;
  }
  return clamp(artist.buzz ?? 25, 0, 100) >= 55;
}

const CITIES_BY_TIER: Record<TourTier, string[]> = {
  club: ['奥斯汀', '纳什维尔', '西雅图', '波特兰', '费城', '底特律', '亚特兰大', '新奥尔良', '明尼阿波利斯', '克利夫兰', '波士顿', '旧金山'],
  theater: ['芝加哥', '波士顿', '费城', '华盛顿', '亚特兰大', '达拉斯', '丹佛', '西雅图', '迈阿密', '底特律', '匹兹堡', '圣路易斯'],
  arena: ['纽约', '洛杉矶', '芝加哥', '多伦多', '波士顿', '迈阿密', '达拉斯', '亚特兰大', '费城', '西雅图', '休斯敦', '拉斯维加斯', '底特律', '菲尼克斯'],
  stadium: ['纽约', '洛杉矶', '芝加哥', '波士顿', '达拉斯', '亚特兰大', '西雅图', '迈阿密', '休斯敦', '费城', '多伦多', '丹佛'],
  residency: ['拉斯维加斯', '拉斯维加斯', '拉斯维加斯', '拉斯维加斯', '拉斯维加斯', '拉斯维加斯'],
};

export function tourTierAvailable(tier: TourTier, year: number, artist: Artist): { ok: boolean; reason?: string } {
  const def = TOUR_TIERS[tier];
  if (year < def.from) return { ok: false, reason: `${def.name}要到 ${def.from} 年才成气候` };
  if (artist.fame < def.minFame) return { ok: false, reason: `知名度不足（需要 ≥ ${def.minFame}，当前 ${Math.round(artist.fame)}）` };
  return { ok: true };
}

/** 合约是否赋予公司巡演经营权（全约 360 与经纪约） */
export function canCompanyTour(artist: Artist): boolean {
  return artist.contract.type === 'full360' || artist.contract.type === 'management' || artist.contract.type === 'indentured';
}

/** 巡演舞美制作规格 1–10 档：每一档的成本、票价溢价、现场评分与吸引力都不同 */
export interface ProductionLevelDef {
  level: number;
  name: string;
  costMult: number;
  priceMult: number;
  ratingBonus: number;
  demandMult: number;
  buzzBonus: number;
  desc: string;
}

export const PRODUCTION_LEVELS: ProductionLevelDef[] = [
  { level: 1, name: '车库级自制', costMult: 0.45, priceMult: 0.72, ratingBonus: -14, demandMult: 0.86, buzzBonus: -0.2, desc: '借来的音箱、手绘海报和几盏串灯——纯靠热情撑场。' },
  { level: 2, name: '基础灯光音响', costMult: 0.62, priceMult: 0.82, ratingBonus: -10, demandMult: 0.92, buzzBonus: -0.1, desc: '标准酒吧/小剧场配置：能听清，看得见，但别指望舞美。' },
  { level: 3, name: '小型专业巡演', costMult: 0.8, priceMult: 0.9, ratingBonus: -6, demandMult: 0.97, buzzBonus: 0, desc: '专业调音台、基础灯架与背景 LED，体面的起步规格。' },
  { level: 4, name: '标准商业制作', costMult: 1.0, priceMult: 1.0, ratingBonus: -2, demandMult: 1.0, buzzBonus: 0, desc: '多机位摄像、升降台雏形与统一视觉：行业标准配置。' },
  { level: 5, name: '进阶灯光与烟花', costMult: 1.25, priceMult: 1.1, ratingBonus: 2, demandMult: 1.03, buzzBonus: 0.15, desc: '动态灯阵、冷焰火与开场短片，观众会主动掏手机录像。' },
  { level: 6, name: '大型舞台机械', costMult: 1.55, priceMult: 1.2, ratingBonus: 5, demandMult: 1.06, buzzBonus: 0.3, desc: '旋转舞台、升降臂与环绕音响：中型场馆的票房保证。' },
  { level: 7, name: '定制主题舞美', costMult: 1.95, priceMult: 1.32, ratingBonus: 8, demandMult: 1.09, buzzBonus: 0.45, desc: '为整张专辑量身打造的叙事舞台与专属装置艺术。' },
  { level: 8, name: '高规格视觉大秀', costMult: 2.5, priceMult: 1.46, ratingBonus: 11, demandMult: 1.12, buzzBonus: 0.65, desc: '巨型 LED 曲面屏、激光矩阵与定制服装：话题度拉满。' },
  { level: 9, name: '体育场巨制', costMult: 3.2, priceMult: 1.62, ratingBonus: 14, demandMult: 1.15, buzzBonus: 0.85, desc: '延伸台直通内场、漫天纸花与定制烟花秀，为几万人设计。' },
  { level: 10, name: '传奇级视听盛宴', costMult: 4.2, priceMult: 1.85, ratingBonus: 18, demandMult: 1.2, buzzBonus: 1.1, desc: '全息投影、飞行舞台、无人机编队与交响乐团——每一场都是可以被写进纪录片的名场面，也是最烧钱的吞金兽。' },
];

export function clampProdLevel(level: number): number {
  return clamp(Math.round(level || 4), 1, 10);
}

export function prodLevelDef(level: number): ProductionLevelDef {
  return PRODUCTION_LEVELS[clampProdLevel(level) - 1];
}

export function suggestedTicketPrice(tier: TourTier, year: number, artist: Artist, productionLevel = 4): number {
  const def = TOUR_TIERS[tier];
  const pl = prodLevelDef(productionLevel);
  const base = def.ticketBase * dollarScale(year) * (0.72 + clamp(artist.fame, 0, 100) / 165) * pl.priceMult;
  return Math.max(5, Math.round(base));
}

export function prodCostMult(level: number): number { return prodLevelDef(level).costMult; }
export function prodRatingMod(level: number): number { return prodLevelDef(level).ratingBonus; }
export function prodDemandMod(level: number): number { return prodLevelDef(level).demandMult; }
export function prodBuzzBonus(level: number): number { return prodLevelDef(level).buzzBonus; }
export function tourProdName(level: number): string { return prodLevelDef(level).name; }

/** 巡演基础需求（0–1.15）：看知名度、死忠盘、路人盘、近期作品、舞台实力、口碑与话题 */
export function computeTourDemand(s: GameState, artist: Artist): number {
  const fameIdx = clamp(artist.fame / 100, 0, 1);
  const diehardIdx = clamp(Math.pow(Math.max(0, artist.diehardFans ?? 0) / 350000, 0.28), 0.04, 1.25);
  const casual = Math.max(0, artist.fans - (artist.diehardFans ?? 0));
  const casualIdx = clamp(Math.pow(casual / 4000000, 0.24), 0.04, 1.15);
  // 近期作品热度：过去 78 周发行的作品里取最高热度/榜单表现
  let catalog = 0;
  for (const r of s.releases) {
    if (r.artistId !== artist.id || !r.launched || s.date.absWeek - r.releaseAbsWeek > 104) continue;
    const pos = r.kind === 'single' ? r.peakSingle : r.peakAlbum;
    const posScore = pos == null ? 0 : clamp((101 - Math.min(100, pos)) / 100, 0, 1);
    const weekScore = Math.exp(-(s.date.absWeek - r.releaseAbsWeek) / 60);
    catalog = Math.max(catalog, (posScore * 0.7 + clamp(r.heat / 100, 0, 1) * 0.3) * (0.55 + 0.45 * weekScore));
  }
  const stats = effectiveStats(artist);
  const stageIdx = stats.stage / 100;
  const chem = (artist.chemistry ?? 82) / 100;
  const pub = (artist.publicRep ?? 55) / 100;
  const fan = (artist.fandomRep ?? 55) / 100;
  const genreT = genreFitLabel(artist.genre, s.date.year) / 1.1;
  const base = (0.3 * fameIdx + 0.27 * diehardIdx + 0.13 * casualIdx + 0.2 * catalog + 0.1 * stageIdx) * (0.72 + 0.2 * pub + 0.1 * fan) * (0.94 + 0.06 * chem) * clamp(0.86 + 0.14 * genreT, 0.85, 1.1);
  return clamp(base, 0.03, 1.15);
}

export function defaultTourParams(s: GameState, artist: Artist, tier: TourTier): TourParams {
  const def = TOUR_TIERS[tier];
  const dates = clamp(Math.round((def.minDates + def.maxDates) / 2), def.minDates, def.maxDates);
  return {
    artistId: artist.id, tier, totalDates: dates, ticketPrice: suggestedTicketPrice(tier, s.date.year, artist, 2),
    productionLevel: 2, supportAct: 'none', rehearsalWeeks: 1, startDelayWeeks: 0,
    pricingMode: 'standard', dynamicCap: DEFAULT_DYNAMIC_CAP, fanPresale: false, faceResale: false,
    allInPricing: ticketingAllInForcedDefault(s.date.year),
  };
}

function ticketingAllInForcedDefault(year: number): boolean {
  return Number.isFinite(year) && year >= ALL_IN_MANDATORY_FROM;
}

export interface TourForecast {
  tier: TourTier;
  weeksTotal: number;
  dates: number;
  showsPerWeek: number;
  suggestedPrice: number;
  fillAvg: number;
  attendance: number;
  capacity: number;
  ticketRevenue: number;
  merchRevenue: number;
  gross: number;
  companyRevenue: number;
  costs: number;
  companyProfit: number;
  avgRating: number;
  diehardGainPct: number;
  warnings: string[];
  ok: boolean;
  error?: string;
  bookingShare: number;
  // r73：票务写实预测（粉丝费用 / 平台·主办·场馆结算 / 动态票价 / 防黄牛 / 口碑反噬）
  pricingMode?: TourPricingMode;
  dynamicCap?: number;
  fanPresale?: boolean;
  faceResale?: boolean;
  allInPricing?: boolean;
  fanFees?: number;
  settlementFees?: number;
  merchCommission?: number;
  ticketingNet?: number;
  fanFeeRate?: number;
  settlementRate?: number;
  avgTicketPrice?: number;
  avgFanPrice?: number;
  avgDynamicMult?: number;
  scalpLeakPct?: number;
  scalperMarkup?: number;
  backlashFandom?: number;
  backlashPublic?: number;
}

/** r54：巡演周口碑掷骰改为按「艺人 + 巡演周」确定性哈希，替代此前的 Math.random() —— 同一存档任何时候预测/结算结果一致，长测与复现也完全确定 */
function detTourRoll(artistId: string, weekKey: number): number {
  let h = (2166136261 ^ Math.imul(weekKey | 0, 2654435761)) >>> 0;
  for (let i = 0; i < artistId.length; i++) { h ^= artistId.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 13; h = Math.imul(h, 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** r73：金额显示小助手（预测提示文本用） */
function fmtMoneyPlain(n: number): string {
  return '$' + Math.round(Number.isFinite(n) ? n : 0).toLocaleString();
}

/** 巡演预测（职业经理人/预测师）：在筹办前预估上座率、票房、成本与利润 */
export function forecastTour(s: GameState, artist: Artist, params: Omit<TourParams, 'artistId'>, world?: WorldAgg): TourForecast {
  const def = TOUR_TIERS[params.tier];
  const year = s.date.year;
  const scale = dollarScale(year);
  const dates = clamp(Math.round(params.totalDates), def.minDates, def.maxDates);
  const spw = clamp(Math.round(params.showsPerWeek ?? def.showsPerWeek), 1, 4);
  const weeksTotal = Math.ceil(dates / spw);
  const suggested = suggestedTicketPrice(params.tier, year, artist, params.productionLevel);
  const warnings: string[] = [];
  const fa: TourForecast = {
    tier: params.tier, weeksTotal, dates, showsPerWeek: spw, suggestedPrice: suggested, fillAvg: 0, attendance: 0, capacity: def.capacity * dates,
    ticketRevenue: 0, merchRevenue: 0, gross: 0, companyRevenue: 0, costs: 0, companyProfit: 0, avgRating: 0, diehardGainPct: 0, warnings, ok: false, bookingShare: artist.contract.bookingShare ?? 0,
  };
  const avail = tourTierAvailable(params.tier, year, artist);
  if (!avail.ok) { fa.error = avail.reason; return fa; }
  if (!canCompanyTour(artist)) { fa.error = '该艺人签的是唱片约/发行授权约，巡演由艺人自理，公司没有巡演经营权与分成'; return fa; }
  if (artist.tourId) { fa.error = '该艺人已在巡演中或已排定巡演'; return fa; }
  // r77：音乐节竞业半径条款期内不能开新巡演
  if ((artist.festivalRadiusUntilAbsWeek ?? 0) > s.date.absWeek) { fa.error = `音乐节竞业半径条款：已签音乐节，需到第 ${artist.festivalRadiusUntilAbsWeek} 周后才能开新巡演`; return fa; }
  const tcfgRes = resolveTicketingConfig(params, artist, year);
  if (!tcfgRes.ok) { fa.error = tcfgRes.error; return fa; }
  const tcfg = tcfgRes.cfg;
  const abs = s.date.absWeek + (params.startDelayWeeks ?? 0) + params.rehearsalWeeks;
  const base = computeTourDemand(s, artist);
  const stageStats = effectiveStats(artist);
  const cmod = conditionMods(artist);
  const liveSkill = roleStaff(s, 'live')?.skill ?? 0;
  const liveFillMult = (1 + liveSkill * 0.02) * (hasTrait(artist, 'liveking') ? 1.25 : 1); // 巡演与周边总监：每星上座/票房 +2%；现场之王：现场舞台 +25%
  const liveMerchMult = 1 + liveSkill * 0.04; // 每星巡演周边销量 +4%
  const price = Math.max(1, params.ticketPrice);
  const priceFactor = clamp(Math.pow(suggested / price, 0.7), 0.35, 1.5);
  const tooCheap = price < suggested * 0.62;
  const tooDear = price > suggested * 1.45;
  const supportFame = params.supportAct === 'star' ? 78 : params.supportAct === 'label' ? 0 : 0;
  const supportFactor = params.supportAct === 'star' ? 1.1 : params.supportAct === 'label' ? 1.02 : 1.0;
  const rehearsalFactor = 0.9 + params.rehearsalWeeks * 0.04;
  const prodDemand = prodDemandMod(params.productionLevel);
  const tourWorldMult = world ? (world.channelMult.tour ?? 1) : 1;
  const regionList = params.regions ?? [];
  const overseasTourFactor = computeOverseasTourFactor(artist, regionList, year, s);
  if (regionList.length) {
    for (const rid of regionList) {
      const pop = regionPopOf(artist, rid);
      if (pop < 20) warnings.push(`艺人在${regionDef(rid)?.name ?? rid}的欢迎度偏低（${Math.round(pop)}）：海外场次可能坐不满，建议先发片或做地区营销。`);
    }
    warnings.push(`含 ${regionList.length} 个海外地区：预计上座与总票房提升约 ${Math.round(overseasTourFactor * 45)}%，巡演制作与差旅成本 +${Math.round(regionList.length * 22)}%。`);
  }
  const oversatBase = (() => {
    const last = artist.cooldowns?.['lastTourEndAbs'];
    if (last != null && s.date.absWeek - last < 110) return 0.82;
    return 1;
  })();
  const vmF = VOCAL_MODES[params.vocalMode ?? 'live'];
  const vocF = vocalLiveModifier(artist, params.vocalMode ?? 'live');
  const purposeF = params.purpose ?? 'era';
  if (purposeF === 'farewell') {
    const eb = contractExitBlocker(artist, s.date.absWeek);
    if (eb) { fa.error = `隐退巡演收官即隐退，但${eb}`; return fa; }
  }
  const purposeFillF = purposeF === 'independent' ? 0.84 : purposeF === 'farewell' ? 1.3 : (hasRecentWork(s, artist) ? 1.1 : 0.94);
  const purposeCostF = purposeF === 'independent' ? 0.8 : 1;
  if (purposeF === 'farewell' && !(artist.age >= 42 || artist.fame >= 55)) { fa.error = '隐退 Farewell 巡演需要艺人年满 42 岁或知名度 ≥ 55（传奇级谢幕）'; return fa; }
  let ratingEst = stageStats.stage * 0.34 + stageStats.vocal * 0.22 + prodRatingMod(params.productionLevel) + params.rehearsalWeeks * 3 + ((artist.chemistry ?? 82) - 70) * 0.15 + 10 + 22 + vmF.ratingMod + vocF.ratingMod;
  ratingEst = clamp(ratingEst, 25, 96);
  let fillSum = 0, attTotal = 0, grossT = 0, ticketT = 0, merchT = 0, costT = 0;
  // r73：票务写实累计（与实际结算共用 planTicketingWeek / settleTourWeek）
  let fanFeesT = 0, settleFeeT = 0, merchCutT = 0, netSettleT = 0;
  let dynWeighted = 0, effPriceWeighted = 0, showDatesTotal = 0;
  let scalpLeakTickets = 0, scalpMarkupWeighted = 0, backlashF = 0, backlashP = 0;
  let ratingRoll = ratingEst;
  // 模拟每周
  let energy = artist.energy;
  for (let w = 0; w < weeksTotal; w++) {
    const weekAbs = abs + w;
    const dThis = Math.min(dates - w * spw, spw);
    if (dThis <= 0) break;
    const wk = ((Math.floor(weekAbs / 52) % 52) + 52) % 52 + 1; // 近似周序号（仅用于季节）
    const yearOffset = Math.floor((weekAbs - s.date.absWeek) / 52);
    const seasonMult = (() => { const ww = ((s.date.week - 1 + w) % 52) + 1; return ww >= 46 || ww <= 52 ? 1.07 : ww <= 2 ? 0.96 : ww >= 18 && ww <= 34 ? 1.03 : 1; })();
    void wk; void yearOffset;
    const momentum = 1 + (w === 0 ? 0 : (ratingRoll - 68) / 100 * 0.55) + (clamp(artist.buzz ?? 25, 0, 100) - 30) / 650;
    const priceF = clamp(Math.pow(suggested / price, 0.7) * (1 - w * 0.008 * (price > suggested ? 0.6 : 1)), 0.3, 1.5);
    const rawFill = base * def.tierFit * priceF * prodDemand * rehearsalFactor * supportFactor * momentum * seasonMult * tourWorldMult * oversatBase * purposeFillF * (1 - 0.028 * w) * clamp(1 + overseasTourFactor * 0.5, 0.85, 2.4) * liveFillMult;
    const tPlan = planTicketingWeek({
      year, regions: regionList, tier: params.tier, pricingMode: tcfg.pricingMode, dynamicCap: tcfg.dynamicCap,
      fanPresale: tcfg.fanPresale, faceResale: tcfg.faceResale, allInPricing: tcfg.allInPricing,
      basePrice: price, suggestedPrice: suggested, rawFill,
    });
    const fill = clamp(rawFill * tPlan.fillMult, 0.03, 1.05);
    fillSum += fill;
    const cancelled = (energy < 16 && w > 0) ? (dThis >= 2 ? 1 : 0) : 0;
    const showDates = dThis - cancelled;
    const att = def.capacity * fill * showDates;
    attTotal += att;
    const merchPerHead = 14 * scale * (1 + 0.25 * (params.productionLevel - 1)) * (params.tier === 'club' || params.tier === 'theater' ? 1.2 : 0.95);
    const ticketRev = att * tPlan.effectivePrice;
    const merchRev = att * merchPerHead * 0.45 * liveMerchMult;
    const settled = settleTourWeek({ ticketFaceGross: ticketRev, merchGross: merchRev, year, tier: params.tier });
    const fullCost = dThis * def.prodCostBase * prodCostMult(params.productionLevel) * scale + dThis * 2500 * scale + (params.supportAct === 'star' ? dThis * 12000 * scale : 0);
    const cost = fullCost * 0.3; // 公司仅承担约 30% 的制作与营销支持，其余成本由巡演票房列支
    ticketT += ticketRev; merchT += merchRev; grossT += ticketRev + merchRev; costT += cost;
    fanFeesT += settled.fanFees; settleFeeT += settled.settlementFee; merchCutT += settled.merchCut; netSettleT += settled.netSettlement;
    dynWeighted += tPlan.dynamicMult * showDates; effPriceWeighted += tPlan.effectivePrice * showDates; showDatesTotal += showDates;
    scalpLeakTickets += att * tPlan.scalpLeakRate;
    scalpMarkupWeighted += tPlan.scalpMarkup * att * tPlan.scalpLeakRate;
    backlashF += tPlan.backlashFandom; backlashP += tPlan.backlashPublic;
    ratingRoll = clamp(ratingEst - w * 0.5 + (energy < 35 ? -6 : 0) + (detTourRoll(artist.id, abs + w) - 0.5) * 8, 25, 99);
    energy -= showDates * 3.6;
  }
  const totalWeeksReal = Math.ceil(dates / spw);
  const rehearsalCost = params.rehearsalWeeks * def.prodCostBase * 0.18 * scale;
  const supportStarTotal = params.supportAct === 'star' ? 0 : 0;
  const costs = (costT + rehearsalCost + supportStarTotal) * purposeCostF * (1 + 0.22 * regionList.length);
  const gross = grossT;
  const share = artist.contract.bookingShare ?? 0;
  fa.fillAvg = fillSum / Math.max(1, totalWeeksReal);
  fa.attendance = attTotal;
  fa.ticketRevenue = ticketT; fa.merchRevenue = merchT; fa.gross = gross;
  // r73：公司分成基数改为「票务+周边净结算」（已扣平台/支付/主办/场馆费用与周边抽成）
  fa.companyRevenue = netSettleT * share;
  fa.costs = costs;
  fa.companyProfit = fa.companyRevenue - costs;
  fa.avgRating = clamp(round(ratingEst - 1.5, 0), 25, 96);
  fa.diehardGainPct = (attTotal / Math.max(1000, artist.diehardFans)) * def.fanConvert * 0.35 * 100;
  fa.pricingMode = tcfg.pricingMode; fa.dynamicCap = tcfg.dynamicCap;
  fa.fanPresale = tcfg.fanPresale; fa.faceResale = tcfg.faceResale; fa.allInPricing = tcfg.allInPricing;
  fa.fanFees = fanFeesT; fa.settlementFees = settleFeeT; fa.merchCommission = merchCutT; fa.ticketingNet = netSettleT;
  fa.fanFeeRate = ticketingFanFeeRate(year); fa.settlementRate = ticketingSettlementRate(year);
  fa.avgTicketPrice = showDatesTotal > 0 ? Math.round((effPriceWeighted / showDatesTotal) * 100) / 100 : price;
  fa.avgFanPrice = Math.round(fa.avgTicketPrice * (1 + (fa.fanFeeRate ?? 0)) * 100) / 100;
  fa.avgDynamicMult = showDatesTotal > 0 ? Math.round((dynWeighted / showDatesTotal) * 100) / 100 : 1;
  fa.scalpLeakPct = attTotal > 0 ? Math.round((scalpLeakTickets / attTotal) * 1000) / 10 : 0;
  fa.scalperMarkup = scalpLeakTickets > 0.0001 ? Math.round((scalpMarkupWeighted / scalpLeakTickets) * 100) / 100 : 1;
  fa.backlashFandom = Math.round(backlashF * 10) / 10;
  fa.backlashPublic = Math.round(backlashP * 10) / 10;
  // r73：票务策略提示与风险警告
  warnings.unshift(...tcfgRes.notes);
  if (tcfg.pricingMode === 'dynamic') {
    if ((fa.avgDynamicMult ?? 1) > 1.01) {
      warnings.push(`动态票价（上限 ×${tcfg.dynamicCap}）：当前热度下预计票面均价上浮至 ×${(fa.avgDynamicMult ?? 1).toFixed(2)}（票面 ${fmtMoneyPlain(fa.avgTicketPrice ?? price)}、粉丝全包均价 ${fmtMoneyPlain(fa.avgFanPrice ?? price)}）；但会招致“官方黄牛”反感，全程预计粉圈口碑 −${(fa.backlashFandom ?? 0).toFixed(1)} / 公众口碑 −${(fa.backlashPublic ?? 0).toFixed(1)}（全包透明价可减轻）。`);
    } else {
      warnings.push(`动态票价（上限 ×${tcfg.dynamicCap}）：仅在原始上座潜力 >78% 的热门场次自动溢价；当前需求下预计不触发溢价（均价 ×${(fa.avgDynamicMult ?? 1).toFixed(2)}）。`);
    }
  }
  if (!tcfg.allInPricing && (fa.fanFeeRate ?? 0) >= 0.18) {
    warnings.push(`隐藏费用（junk fees）风险：粉丝结账时才看到约 ${Math.round((fa.fanFeeRate ?? 0) * 100)}% 的服务费/设施费/手续费——每周会额外损失粉圈与公众口碑；建议启用「全包透明价」（2025-05-12 起美国 FTC 规则强制）。`);
  } else if (tcfg.allInPricing) {
    warnings.push(`全包透明价：粉丝下单即见含全部费用的总价（票面均价 ${fmtMoneyPlain(fa.avgTicketPrice ?? price)} → 实付均价约 ${fmtMoneyPlain(fa.avgFanPrice ?? price)}，费用率 ${Math.round((fa.fanFeeRate ?? 0) * 100)}%）；避免隐藏费用反感。`);
  }
  if (tcfg.fanPresale) warnings.push(`${year >= VERIFIED_FAN_FROM ? 'Verified Fan 实名预售' : '粉丝俱乐部预售'}：上座 +${year >= VERIFIED_FAN_FROM ? '3.5' : '2.5'}%，黄牛保护力度提升，粉丝好感更高（需持续维护死忠盘）。`);
  if (tcfg.faceResale) warnings.push('官方原价转售（Face-Value Exchange）：粉丝可按原价转票，回流票再售 → 上座 +2%、黄牛漏损与二级溢价大幅下降、公众/粉圈口碑更好。');
  if ((fa.scalpLeakPct ?? 0) >= 3) {
    warnings.push(`黄牛/抢票机器人风险：预计约 ${Math.round(fa.scalpLeakPct ?? 0)}% 票源流入二级市场（泄露票源均价约 ×${(fa.scalperMarkup ?? 1).toFixed(2)}），全程预计粉圈口碑 −${(fa.backlashFandom ?? 0).toFixed(1)}；加入粉丝预售 / 官方原价转售 / 动态票价可压缩套利空间。`);
  }
  if (tooDear) warnings.push(`票价高于建议价 ${Math.round((price / suggested - 1) * 100)}%：上座率会下降，粉丝可能抱怨“吃相难看”（粉圈口碑下降）。`);
  if (tooCheap) warnings.push('票价远低于建议价：容易售罄、赚得少，但现场气氛与死忠转化更好。');
  if (fa.fillAvg < 0.4) warnings.push('预估上座率偏低，可能亏钱：考虑降低票价、减少场次、换小一档场馆，或先积累死忠粉与热单。');
  if (fa.fillAvg > 0.98) warnings.push('预售火爆、预计场场售罄：可以适当提高票价或考虑升级场馆档次。');
  if (fa.companyProfit < 0) warnings.push(`预计公司分成为负（约 $${Math.round(fa.companyProfit).toLocaleString()}）：巡演赚的票房大部分归艺人，公司分成比例 ${(share * 100).toFixed(0)}% 可能覆盖不了制作成本。`);
  if (artist.energy < 45) warnings.push('艺人当前体力偏低，巡演途中可能体力不支导致取消场次。');
  if ((artist.conditions ?? []).some((c) => ['burnout', 'depression', 'addiction', 'vocal_damage'].includes(c.id))) warnings.push('艺人有严重身心状态，巡演期间取消演出与口碑下滑风险高，建议先治疗休养。');
  if (tourWorldMult < 0.5) warnings.push('当前有重大行业/世界事件冲击线下演出，巡演票房会大打折扣。');
  fa.ok = true;
  return fa;
}

export function createTour(s: GameState, rng: Rng, params: TourParams): { ok: boolean; error?: string; tour?: Tour } {
  const artist = findArtistById(s, params.artistId);
  if (!artist || !s.artists.includes(artist)) return { ok: false, error: '找不到该艺人' };
  if (artist.tourId) return { ok: false, error: '该艺人已有进行中或已排定的巡演' };
  const def = TOUR_TIERS[params.tier];
  const purpose: TourPurpose = params.purpose ?? 'era';
  if (purpose === 'farewell' && !(artist.age >= 42 || artist.fame >= 55)) return { ok: false, error: '隐退 Farewell 巡演需要艺人年满 42 岁或知名度 ≥ 55（传奇级谢幕）' };
  if (purpose === 'farewell') {
    const eb = contractExitBlocker(artist, s.date.absWeek);
    if (eb) return { ok: false, error: `隐退巡演收官即隐退，但${eb}` };
  }
  // r36：玩家自选场馆排期（地区 → 当地现实场馆 → 场次；同一场馆可连开多场）
  const customVenuePlan = (params.venuePlan ?? [])
    .map((p) => ({ regionId: p.regionId, venue: p.venue, shows: Math.max(0, Math.round(p.shows)) }))
    .filter((p) => p.shows > 0);
  let planDates = 0;
  if (customVenuePlan.length > 0) {
    const allowedRegions = new Set(['us', ...(params.regions ?? [])]);
    for (const p of customVenuePlan) {
      if (!allowedRegions.has(p.regionId)) return { ok: false, error: '场馆排期中包含未选择为巡演地区的地区' };
      if (!getVenuePool(p.regionId, params.tier).includes(p.venue)) return { ok: false, error: `场馆「${p.venue}」不在该地区/规格的现实场馆库中` };
      if (p.shows > 12) return { ok: false, error: `单个场馆最多连开 12 场（${p.venue} 安排了 ${p.shows} 场）` };
      planDates += p.shows;
    }
    if (planDates < def.minDates || planDates > def.maxDates) return { ok: false, error: `场馆排期共 ${planDates} 场，需在 ${def.minDates}–${def.maxDates} 场之间` };
  }
  const fc = forecastTour(s, artist, params);
  if (!fc.ok) return { ok: false, error: fc.error };
  const year = s.date.year;
  const tcfgRes = resolveTicketingConfig(params, artist, year);
  if (!tcfgRes.ok) return { ok: false, error: tcfgRes.error };
  const tcfg = tcfgRes.cfg;
  const dates = customVenuePlan.length > 0 ? planDates : clamp(Math.round(params.totalDates), def.minDates, def.maxDates);
  const spw = clamp(Math.round(params.showsPerWeek ?? def.showsPerWeek), 1, 4);
  const totalWeeks = Math.ceil(dates / spw);
  // 选择同厂牌暖场新人
  let supportArtistId: string | undefined;
  let supportName: string | undefined;
  if (params.supportAct === 'label') {
    const openers = s.artists.filter((a) => a.id !== artist.id && a.contract.type !== 'management').sort((a, b) => a.fame - b.fame);
    if (!openers.length) return { ok: false, error: '厂牌里没有其他可以暖场的艺人' };
    const pick = params.supportArtistId ? openers.find((a) => a.id === params.supportArtistId) ?? openers[0] : openers[0];
    supportArtistId = pick.id; supportName = pick.name;
  }
  // 现实场馆：有自选场馆排期时严格按玩家排期（同场馆可多场）；否则沿用自动挑选（自动排期也遵循不连续重复，长巡演才会循环场馆）
  const venues: string[] = [];
  if (customVenuePlan.length > 0) {
    for (const p of customVenuePlan) for (let i = 0; i < p.shows; i++) venues.push(p.venue);
  } else {
    const pooled: string[] = [];
    const usPool = getVenuePool('us', params.tier);
    for (let i = 0; i < 6; i++) pooled.push(...usPool);
    for (const rid of params.regions ?? []) {
      const f = computeOverseasTourFactor(artist, [rid], year, s);
      const weight = clamp(Math.round(1 + f * 3), 1, 6);
      const poolR = getVenuePool(rid, params.tier);
      for (let i = 0; i < weight; i++) pooled.push(...poolR);
    }
    let guard = 0;
    while (venues.length < dates) {
      const batch = rng.shuffle(pooled);
      for (const v of batch) { if (venues.length >= dates) break; if (venues.length < 4 || !venues.slice(-3).includes(v)) venues.push(v); }
      guard += 1; if (guard > 40) { while (venues.length < dates) venues.push(rng.pick(usPool)); }
    }
  }
  const cities: string[] = [];
  for (const v of venues) { const c = v.split('·')[0]; if (!cities.includes(c)) cities.push(c); }
  const titleSuffix: Record<TourTier, string> = { club: '俱乐部巡演', theater: '剧院巡演', arena: '世界巡演', stadium: '体育场巡演', residency: '驻场秀' };
  const startAbsWeek = s.date.absWeek + (params.startDelayWeeks ?? 0);
  const tour: Tour = {
    id: `tr${s.seq++}`, artistId: artist.id, name: params.name?.trim() || `${artist.name} ${year} ${purpose === 'farewell' ? 'Farewell 告别巡演' : purpose === 'independent' ? '独立巡演' : titleSuffix[params.tier]}`,
    tier: params.tier, status: 'rehearsal', totalDates: dates, datesDone: 0, totalWeeks, weeksDone: 0,
    rehearsalWeeks: clamp(params.rehearsalWeeks, 0, 3), rehearsalLeft: clamp(params.rehearsalWeeks, 0, 3),
    ticketPrice: Math.max(1, params.ticketPrice), suggestedPrice: fc.suggestedPrice, productionLevel: params.productionLevel,
    supportAct: params.supportAct, supportArtistId, supportName, regions: params.regions ?? [],
    venuePlan: customVenuePlan.length > 0 ? customVenuePlan : undefined,
    cities, venues, createdAbsWeek: s.date.absWeek, createdYear: year, startAbsWeek,
    totalAttendance: 0, totalCapacity: def.capacity * dates, totalGross: 0, totalCost: 0, companyRevenue: 0, companyProfit: 0,
    ratingSum: 0, ratingCount: 0, avgRating: 0, lastRating: 0, cancelledShows: 0, weeklyLog: [], demandBase: computeTourDemand(s, artist),
    tourMultBase: 1,
    vocalMode: params.vocalMode ?? 'live', showsPerWeek: spw, liveRep: 62, showLogs: [], sponsor: tourSponsorById(params.sponsor?.id, year), ticketHistory: [{ absWeek: s.date.absWeek, price: Math.max(1, params.ticketPrice) }],
    purpose,
    recorded: params.recordedShowIndex != null,
    recordedShowIndex: params.recordedShowIndex != null ? clamp(Math.round(params.recordedShowIndex), 0, dates - 1) : undefined,
    dvdTier: params.recordedShowIndex != null ? clamp(Math.round(params.dvdTier ?? 2), 1, 3) : (params.dvdTier ?? 2),
    // r73：票务策略与累计台账（createTour 起全部按新票务规则结算）
    ticketingVersion: 1,
    pricingMode: tcfg.pricingMode, dynamicCap: tcfg.dynamicCap, fanPresale: tcfg.fanPresale, faceResale: tcfg.faceResale, allInPricing: tcfg.allInPricing,
    ticketFaceGross: 0, fanFeesTotal: 0, settlementFeesTotal: 0, merchCommissionTotal: 0,
    dynamicWeeks: 0, dynamicExtraRevenue: 0, avgDynamicMult: 1,
    scalpLeakTickets: 0, scalpMarkupWeighted: 0, scalpMarkupAvg: 1,
    backlashFandomLoss: 0, backlashPublicLoss: 0, pricingNewsSent: false, scalpNewsSent: false,
  };
  if (tour.sponsor) {
    s.label.cash += tour.sponsor.upfront; s.label.totalRevenue += tour.sponsor.upfront; tour.companyRevenue += tour.sponsor.upfront; tour.companyProfit += tour.sponsor.upfront;
  }
  s.tours.push(tour);
  artist.tourId = tour.id;
  // 若 0 周排练，立即开跑（状态在首周结算时切换）
  if (tour.rehearsalLeft <= 0) tour.status = 'active';
  const regionNames = (tour.regions ?? []).map((id) => regionDef(id)?.name ?? id);
  const tixTags = [tcfg.pricingMode === 'dynamic' ? `动态票价（上限 ×${tcfg.dynamicCap}）` : '固定票面价', tcfg.fanPresale ? (year >= VERIFIED_FAN_FROM ? 'Verified Fan 实名预售' : '粉丝预售') : null, tcfg.faceResale ? '官方原价转售' : null, tcfg.allInPricing ? '全包透明价' : '未全包价'].filter(Boolean).join(' / ');
  if (tcfgRes.notes.length) {
    news(s, `🎫 票务新规：美国 FTC 全包透明价强制生效`, 'info', tcfgRes.notes.join(' '), 'player', '🎫');
  }
  news(s, `🎤 ${artist.name} 宣布「${tour.name}」${(params.startDelayWeeks ?? 0) > 0 ? `（${params.startDelayWeeks} 周后启动）` : ''}`, 'info',
    `共 ${dates} 场，覆盖 ${cities.slice(0, 4).join('、')}${cities.length > 4 ? ' 等城市' : ''}${regionNames.length ? `，并增设海外站：${regionNames.join('、')}` : ''}；首站 ${venues[0]}；票价 $${tour.ticketPrice}（${tixTags}），预计 ${totalWeeks} 周。${supportName ? `同厂牌新人 ${supportName} 将担任暖场嘉宾。` : ''}${tour.purpose === 'farewell' ? '这将是 TA 的告别巡演——收官后正式隐退。' : tour.purpose === 'independent' ? '独立巡演：小成本、低压、低关注。' : ''}演出姿态：${VOCAL_MODES[tour.vocalMode ?? 'live'].name}。${tour.recorded ? `已预定第 ${(tour.recordedShowIndex ?? 0) + 1} 场（${venues[tour.recordedShowIndex ?? 0]}）为现场录像 / 现场专辑录制场。` : ''}${tour.sponsor ? `赞助商「${tour.sponsor.name}」签约，预付 $${tour.sponsor.upfront.toLocaleString()}。` : ''}`, 'player', '🎫');
  void rng;
  return { ok: true, tour };
}

/** 每周巡演结算：排练、演出、票房、现场评分、粉丝转化与财务入账 */
export function processTours(s: GameState, rng: Rng, report: FinanceReport, world?: WorldAgg): void {
  const year = s.date.year;
  const week = s.date.week;
  const absWeek = s.date.absWeek;
  const scale = dollarScale(year);
  for (const tour of s.tours) {
    if (tour.status === 'completed' || tour.status === 'cancelled') continue;
    const artist = findArtistById(s, tour.artistId);
    if (!artist) { tour.status = 'cancelled'; continue; }
    // 预热/排练倒计时（到达 startAbsWeek 之后才开始排练，排练结束后开跑）
    // 预约延迟开局：即使排练周数为 0，未到 startAbsWeek 也不能直接开演（此前延迟开局被静默忽略）
    if (absWeek < tour.startAbsWeek) continue;
    if (tour.rehearsalLeft > 0) {
      // 是否已到开始时间：用 rehearsalLeft 与 startAbsWeek 推算——开始前不结算
      const totalPrep = tour.rehearsalWeeks;
      if (absWeek < tour.startAbsWeek && tour.rehearsalLeft === totalPrep) { continue; }
      const def = TOUR_TIERS[tour.tier];
      const cost = Math.round(def.prodCostBase * 0.18 * scale);
      report.costTotal += cost; report.otherCosts += cost; report.divisions.management.costs += cost;
      tour.totalCost += cost; tour.companyProfit -= cost;
      tour.rehearsalCostPaid = (tour.rehearsalCostPaid ?? 0) + cost;
      tour.rehearsalLeft -= 1;
      artist.energy = clamp(artist.energy + 1.5, 0, 100);
      artist.stress = clamp(artist.stress + 1, 0, 100);
      artist.happiness = clamp(artist.happiness + 1, 0, 100); // 排练带来掌控感
      if (tour.rehearsalLeft <= 0) {
        tour.status = 'active';
        news(s, `🎬 ${artist.name}「${tour.name}」排练完成，正式开跑！`, 'info', `${tour.totalDates} 场巡演本周开演，首站 ${tour.venues?.[0] ?? tour.cities[0] ?? '洛杉矶'}。`, 'player', '🎤');
      }
      continue;
    }
    if (tour.status === 'rehearsal') tour.status = 'active';
    const def = TOUR_TIERS[tour.tier];
    const vm = VOCAL_MODES[tour.vocalMode ?? 'live'];
    const purpose: TourPurpose = tour.purpose ?? 'era';
    const purposeFill = purpose === 'independent' ? 0.84 : purpose === 'farewell' ? 1.3 : (hasRecentWork(s, artist) ? 1.1 : 0.94);
    const purposeCost = purpose === 'independent' ? 0.8 : 1;
    const purposeBuzz = purpose === 'farewell' ? 2.2 : purpose === 'independent' ? 0.5 : 1.15;
    const spwWeek = clamp(Math.round(tour.showsPerWeek ?? def.showsPerWeek), 1, 4);
    const datesThisWeek = Math.min(tour.totalDates - tour.datesDone, spwWeek);
    if (datesThisWeek <= 0) { finishTour(s, tour, artist); continue; }

    // 取消场次判定：体力过低或严重状态
    let cancelled = 0;
    const severe = (artist.conditions ?? []).some((c) => c.tone === 'bad' && (c.id === 'burnout' || c.id === 'depression' || c.id === 'addiction' || c.id === 'vocal_damage'));
    if ((artist.energy < 16 || (severe && rng.chance(0.3))) && tour.weeksDone > 0) {
      cancelled = datesThisWeek >= 2 ? 1 : 0; // r99 修复：原本 ? 1 : 1 导致单场周也会被取消 1 场；2 场周最多取消 1 场，1 场周仅在体力 <8 时取消
      if (datesThisWeek === 1 && artist.energy < 8) cancelled = 1;
    }
    const showDates = Math.max(0, datesThisWeek - cancelled);
    const stats = effectiveStats(artist);
    const cmod = conditionMods(artist);
    const price = tour.ticketPrice;
    const suggested = tour.suggestedPrice;
    const priceFactor = clamp(Math.pow(suggested / price, 0.7), 0.35, 1.5);
    const supportFactor = tour.supportAct === 'star' ? 1.1 : tour.supportAct === 'label' ? 1.02 : 1.0;
    const rehearsalFactor = 0.9 + tour.rehearsalWeeks * 0.04;
    const regionsTour = tour.regions ?? [];
    const overseasTourFactor2 = computeOverseasTourFactor(artist, regionsTour, year, s);
    const weekVenues = tour.venues?.slice(tour.datesDone, tour.datesDone + datesThisWeek) ?? [];
    const prodDemand = prodDemandMod(tour.productionLevel);
    const worldTour = world ? (world.channelMult.tour ?? 1) : 1;
    const tourDiscPct = (s.storeDiscounts ?? []).find((x) => x.scope === 'tour' && x.weeksLeft > 0)?.pct ?? 0;
    const ww = week;
    const seasonMult = ww >= 46 || ww <= 52 ? 1.07 : ww <= 2 ? 0.96 : ww >= 18 && ww <= 34 ? 1.03 : 1;
    const w = tour.weeksDone;
    const repNow = tour.liveRep ?? 64;
    const liveSkill = roleStaff(s, 'live')?.skill ?? 0;
    const liveFillMult = (1 + liveSkill * 0.02) * (hasTrait(artist, 'liveking') ? 1.25 : 1);
    const liveMerchMult = 1 + liveSkill * 0.04;
    const momentum = 1 + (repNow - 68) / 100 * 0.55 + (clamp(artist.buzz ?? 25, 0, 100) - 30) / 650;
    const legacyTicketing = tour.ticketingVersion !== 1;
    const rawFill = tour.demandBase * def.tierFit * priceFactor * prodDemand * rehearsalFactor * supportFactor * momentum * seasonMult * worldTour * purposeFill * (1 + (tourDiscPct / 100) * 1.6) * (1 - 0.028 * w) * clamp(1 + overseasTourFactor2 * 0.5, 0.85, 2.4) * liveFillMult;
    // r73：票务计划（动态票价 / 粉丝预售 / 官方原价转售 / 全包透明价 / 黄牛漏损）；旧存档巡演 ticketingVersion 缺省走旧规则
    const tPlan = legacyTicketing ? null : planTicketingWeek({
      year, regions: regionsTour, tier: tour.tier,
      pricingMode: tour.pricingMode === 'dynamic' && year >= DYNAMIC_PRICING_FROM ? 'dynamic' : 'standard',
      dynamicCap: tour.dynamicCap ?? DEFAULT_DYNAMIC_CAP,
      fanPresale: !!tour.fanPresale,
      faceResale: !!tour.faceResale && year >= FACE_RESALE_FROM,
      allInPricing: tour.allInPricing ?? (year >= ALL_IN_MANDATORY_FROM),
      basePrice: price, suggestedPrice: suggested, rawFill,
    });
    const fill = clamp(rawFill * (tPlan ? tPlan.fillMult : 1), 0.03, 1.05);
    const attendance = def.capacity * fill * showDates;
    const merchPerHead = 14 * scale * (1 + 0.25 * (tour.productionLevel - 1)) * (tour.tier === 'club' || tour.tier === 'theater' ? 1.2 : 0.95);
    const effFacePrice = tPlan ? Math.round(tPlan.effectivePrice * (1 - tourDiscPct / 100) * 100) / 100 : price;
    const allInPrice = tPlan ? Math.round(effFacePrice * (1 + tPlan.fanFeeRate) * 100) / 100 : effFacePrice;
    const ticketRev = attendance * (tPlan ? tPlan.effectivePrice : price) * (1 - tourDiscPct / 100);
    const merchRev = attendance * merchPerHead * 0.45 * liveMerchMult;
    const settled = tPlan ? settleTourWeek({ ticketFaceGross: ticketRev, merchGross: merchRev, year, tier: tour.tier }) : null;
    const gross = ticketRev + merchRev;

    const voc = vocalLiveModifier(artist, tour.vocalMode ?? 'live');
    // 现场评分（r96：结合艺人嗓音状况——倒嗓时全开麦扣分、半开麦 / 预录保底；对应 Celine / Madonna 保嗓、Britney / Beyoncé 预录）
    const baseRate = stats.stage * 0.34 + stats.vocal * 0.22 + prodRatingMod(tour.productionLevel) + tour.rehearsalWeeks * 3 + ((artist.chemistry ?? 82) - 70) * 0.15 + 10 + 22 - w * 0.5
      + (artist.energy < 35 ? -6 : 0) + (severe ? -5 : 0) + vm.ratingMod + voc.ratingMod;
    // 逐场记录：每场独立评分、实时巡演口碑（EMA）、演出姿态抓包事件
    const showCountWk = Math.max(1, showDates);
    const perShowAttendance = attendance / showCountWk;
    const showLogs: TourShowLog[] = tour.showLogs ?? (tour.showLogs = []);
    const logsThisWeek: TourShowLog[] = [];
    const incidentsThisWeek: TourShowLog['incident'][] = [];
    let repNow2 = tour.liveRep ?? 64;
    let ratingSumWk = 0;
    const startIdx = tour.datesDone;
    for (let si = 0; si < showDates; si++) {
      const dateIndex = startIdx + si;
      let showRating = clamp(baseRate + rng.gauss() * 5.5, 22, 99);
      let incident: TourShowLog['incident'] | undefined;
      if (vm.incidentChance > 0 && vm.incident && rng.chance(vm.incidentChance)) {
        incident = vm.incident;
        showRating = clamp(showRating - (incident === 'half_exposed' ? 9 : incident === 'lipsync_caught' ? 18 : 12), 10, 99);
      }
      const repDelta = (showRating - 68) * 0.16;
      repNow2 = clamp(repNow2 + (showRating - repNow2) * 0.3, 5, 99);
      ratingSumWk += showRating;
      const venue = tour.venues?.[dateIndex];
      const log: TourShowLog = {
        absWeek, year, week, dateIndex, venue, attendance: Math.round(perShowAttendance), capacityFill: Math.round(fill * 100) / 100,
        ticketPrice: tPlan ? effFacePrice : price, rating: Math.round(showRating), vocalMode: tour.vocalMode ?? 'live', repDelta: Math.round(repDelta * 10) / 10, incident,
        ...(tPlan ? { allInPrice, dynamicMult: tPlan.dynamicMult } : {}),
        note: incident === 'half_exposed' ? '半开麦被现场观众识破，片段在社交平台流传'
          : incident === 'lipsync_caught' ? '假唱被抓包！现场视频疯传，口碑重创'
          : incident === 'slack_viral' ? '划水片段被拍下做成鬼畜疯传：有话题但挨骂'
          : (showRating >= 86 ? '名场面级现场：全场大合唱，口碑炸裂' : showRating < 52 ? '状态低迷，观众反应冷淡' : undefined),
      };
      showLogs.push(log); logsThisWeek.push(log);
      if (incident) incidentsThisWeek.push(incident);
    }
    tour.liveRep = Math.round(repNow2 * 10) / 10;
    if (showLogs.length > 160) tour.showLogs = showLogs.slice(-160);
    const rating = ratingSumWk / showCountWk;

    // 成本与分成
    const prodCost = datesThisWeek * def.prodCostBase * prodCostMult(tour.productionLevel) * scale * (1 - 0.1 * 0) + datesThisWeek * 2500 * scale + (tour.supportAct === 'star' ? datesThisWeek * 12000 * scale : 0);
    const cost = Math.round((prodCost + (cancelled > 0 ? cancelled * def.prodCostBase * 0.25 * scale : 0)) * 0.3 * purposeCost * (1 + 0.22 * regionsTour.length));
    const bookingShare = artist.contract.bookingShare ?? 0;
    const companyRevenue = (settled ? settled.netSettlement : gross) * bookingShare;
    // 赞助商：每场固定赞助费 + 口碑达标奖励（按实际演出场次）
    let sponsorAmt = 0;
    if (tour.sponsor) {
      for (const lg of logsThisWeek) sponsorAmt += tour.sponsor.perShow + (lg.rating >= tour.sponsor.minRating ? tour.sponsor.bonusPerShow : 0);
      sponsorAmt = Math.round(sponsorAmt);
    }
    const companyProfit = companyRevenue + sponsorAmt - cost;

    report.revenueTotal += companyRevenue; report.bookingRevenue += companyRevenue; report.divisions.management.revenue += companyRevenue;
    report.tourRevenue = (report.tourRevenue ?? 0) + companyRevenue;
    report.costTotal += cost; report.otherCosts += cost; report.divisions.management.costs += cost;
    if (sponsorAmt > 0) { report.sponsorRevenue += sponsorAmt; report.revenueTotal += sponsorAmt; report.divisions.management.revenue += sponsorAmt; tour.companyRevenue += sponsorAmt; tour.companyProfit += sponsorAmt; }
    artist.contract.totalEarned = (artist.contract.totalEarned ?? 0) + companyRevenue;
    recoupAdvanceFromAncillary(artist, companyRevenue, bookingShare);

    const prevDatesDone = tour.datesDone;
    tour.totalAttendance += attendance;
    tour.totalGross += gross;
    tour.totalCost += cost;
    tour.companyRevenue += companyRevenue;
    tour.companyProfit += companyProfit;
    tour.ratingSum += rating * Math.max(1, showDates + cancelled);
    tour.ratingCount += Math.max(1, showDates + cancelled);
    tour.avgRating = tour.ratingSum / Math.max(1, tour.ratingCount);
    tour.lastRating = rating;
    tour.cancelledShows += cancelled;
    // r73：票务累计台账（供 UI / 收官新闻 / 测试）
    if (tPlan && settled) {
      tour.ticketFaceGross = (tour.ticketFaceGross ?? 0) + ticketRev;
      tour.fanFeesTotal = (tour.fanFeesTotal ?? 0) + settled.fanFees;
      tour.settlementFeesTotal = (tour.settlementFeesTotal ?? 0) + settled.settlementFee;
      tour.merchCommissionTotal = (tour.merchCommissionTotal ?? 0) + settled.merchCut;
      if (tPlan.dynamicMult > 1.001) {
        tour.dynamicWeeks = (tour.dynamicWeeks ?? 0) + datesThisWeek;
        tour.dynamicExtraRevenue = (tour.dynamicExtraRevenue ?? 0) + attendance * (1 - tourDiscPct / 100) * Math.max(0, tPlan.effectivePrice - price);
      }
      tour.avgDynamicMult = Math.round((((tour.avgDynamicMult ?? 1) * prevDatesDone + tPlan.dynamicMult * datesThisWeek) / Math.max(1, prevDatesDone + datesThisWeek)) * 100) / 100;
      const leaked = attendance * tPlan.scalpLeakRate;
      tour.scalpLeakTickets = (tour.scalpLeakTickets ?? 0) + leaked;
      tour.scalpMarkupWeighted = (tour.scalpMarkupWeighted ?? 0) + leaked * tPlan.scalpMarkup;
      tour.scalpMarkupAvg = (tour.scalpLeakTickets ?? 0) > 0.0001 ? Math.round(((tour.scalpMarkupWeighted ?? 0) / (tour.scalpLeakTickets ?? 1)) * 100) / 100 : 1;
      tour.backlashFandomLoss = Math.round(((tour.backlashFandomLoss ?? 0) + tPlan.backlashFandom) * 1000) / 1000;
      tour.backlashPublicLoss = Math.round(((tour.backlashPublicLoss ?? 0) + tPlan.backlashPublic) * 1000) / 1000;
    }
    tour.datesDone += datesThisWeek;
    tour.weeksDone += 1;
    const log: TourWeekLog = {
      absWeek, year, week, dates: datesThisWeek, attendance, capacityFill: fill, gross, cost, companyRevenue, companyProfit,
      avgRating: Math.round(rating), cancelled, venues: weekVenues,
      ...(tPlan && settled ? {
        avgPrice: effFacePrice, allInPrice, dynamicMult: tPlan.dynamicMult,
        fanFees: Math.round(settled.fanFees), settlementFee: Math.round(settled.settlementFee), merchCommission: Math.round(settled.merchCut),
        scalperRate: tPlan.scalpLeakRate, scalperMarkup: tPlan.scalpMarkup,
      } : {}),
    };
    tour.weeklyLog.push(log);
    if (tour.weeklyLog.length > 60) tour.weeklyLog.shift();

    // 艺人状态、口碑、粉丝转化
    const qf = clamp(tour.avgRating / 72, 0.45, 1.35);
    artist.energy = clamp(artist.energy - showDates * 3.6 * vm.energyMult, 0, 100);
    artist.stress = clamp(artist.stress + showDates * 1.05 - (rating > 78 ? 0.8 : 0), 0, 100);
    artist.happiness = clamp(artist.happiness + (rating >= 76 ? 1.6 : rating >= 62 ? 0.4 : -1.4) + (showDates === 0 ? -2 : 0), 0, 100);
    const diehardShare = clamp((artist.diehardFans ?? 0) / Math.max(1, artist.fans), 0.05, 0.9);
    const diehardMult = tour.tier === 'club' || tour.tier === 'theater' ? 1.35 : tour.tier === 'residency' ? 1.1 : 1.0;
    const casualMult = tour.tier === 'stadium' ? 1.3 : tour.tier === 'arena' ? 1.15 : 0.95;
    // r58：巡演粉丝转化改为「每场少量新增受众 + 适度死忠转化」，并受 addFans 体量饱和约束（此前叠加海外直接乘粉丝盘，多轮巡演会把粉丝滚到 6000 万上限）
    queueFans(artist, 1 + 0.0075 * showDates * qf * (0.7 + 0.3 * casualMult), 0.006 * showDates * qf * def.fanConvert * diehardMult * (0.7 + 0.3 * (1 - diehardShare)), 0.0018 * showDates * qf * def.fanConvert);
    artist.fame = clamp(artist.fame + showDates * 0.022 * qf * (tour.tier === 'stadium' ? 1.8 : tour.tier === 'arena' ? 1.35 : tour.tier === 'theater' ? 1.0 : 0.6) * (purpose === 'independent' ? 0.6 : purpose === 'farewell' ? 1.5 : 1), 0, 100);
    artist.publicRep = clamp((artist.publicRep ?? 55) + ((tour.avgRating - 68) / 100) * 0.22 * Math.max(1, showDates) + (cancelled > 0 ? -0.9 : 0) + (tour.tier === 'stadium' && rating > 76 ? 0.1 : 0), 0, 100);
    artist.fandomRep = clamp((artist.fandomRep ?? 55) + ((tour.avgRating - 66) / 100) * 0.45 * Math.max(1, showDates) * (tour.tier === 'club' || tour.tier === 'residency' ? 1.25 : 1) + (cancelled > 0 ? -1.4 : 0), 0, 100);
    artist.buzz = clamp((artist.buzz ?? 25) + showDates * def.buzzPerShow * qf * purposeBuzz + (cancelled > 0 ? 0.8 : 0), 0, 100);
    if (price > suggested * 1.45) artist.fandomRep = clamp((artist.fandomRep ?? 55) - 0.25 * datesThisWeek, 0, 100);
    // r73：票务争议口碑反噬与一次性新闻（动态票价 / 隐藏费用 / 黄牛漏损）
    if (tPlan) {
      if (tPlan.backlashFandom > 0) artist.fandomRep = clamp((artist.fandomRep ?? 55) - tPlan.backlashFandom, 0, 100);
      if (tPlan.backlashPublic > 0) artist.publicRep = clamp((artist.publicRep ?? 55) - tPlan.backlashPublic, 0, 100);
      if (tPlan.dynamicMult > 1.15 && !tour.pricingNewsSent) {
        tour.pricingNewsSent = true;
        news(s, `🎫 ${artist.name}「${tour.name}」动态票价引发争议`, 'bad',
          `热门场次票价被票务系统自动上调至票面 ×${tPlan.dynamicMult.toFixed(2)}（上限 ×${tour.dynamicCap ?? DEFAULT_DYNAMIC_CAP}），粉丝吐槽“官方黄牛 / 吃相难看”（粉圈口碑与公众口碑受损）。全包透明价、提前披露与粉丝预售可缓和反弹。`, 'player', '🎫');
      }
      if (tPlan.scalpLeakRate > 0.08 && !tour.scalpNewsSent) {
        tour.scalpNewsSent = true;
        news(s, `🎫 ${artist.name}「${tour.name}」黄牛 / 抢票机器人猖獗`, 'bad',
          `约 ${Math.round(tPlan.scalpLeakRate * 100)}% 票源流入二级市场，泄露票源平均被炒到 ×${tPlan.scalpMarkup.toFixed(2)}；粉丝把矛头指向主办与艺人团队。启用粉丝预售（Verified Fan）或官方原价转售可压缩黄牛空间。`, 'player', '🎫');
      }
    }
    // 演出姿态事发：口碑惩罚、新闻与赞助撤资索赔
    for (const inc of incidentsThisWeek) {
      if (inc === 'half_exposed') {
        artist.publicRep = clamp((artist.publicRep ?? 55) - 1.6, 0, 100);
        artist.fandomRep = clamp((artist.fandomRep ?? 55) - 1.2, 0, 100);
        artist.buzz = clamp((artist.buzz ?? 25) + 2, 0, 100);
        news(s, `🎚️ ${artist.name}「${tour.name}」半开麦被现场观众识破`, 'bad', `${artist.name} 在一场演出中被观众发现“半开麦”垫音过重，片段在社交平台流传，部分歌迷表示失望（公众口碑 -1.6，粉圈口碑 -1.2）。`, 'player', '🎚️');
      } else if (inc === 'lipsync_caught') {
        artist.publicRep = clamp((artist.publicRep ?? 55) - 3.2, 0, 100);
        artist.fandomRep = clamp((artist.fandomRep ?? 55) - 2.2, 0, 100);
        artist.buzz = clamp((artist.buzz ?? 25) + 6, 0, 100);
        tour.liveRep = clamp((tour.liveRep ?? 64) - 6, 5, 99);
        news(s, `😱 ${artist.name}「${tour.name}」假唱被抓包！`, 'drama', `现场观众拍到 ${artist.name} 全程对口型，视频疯传登上热搜。公众口碑 -3.2、粉圈口碑 -2.2，实时巡演口碑重创。`, 'player', '😱');
        if (tour.sponsor) {
          const claim = Math.round(tour.sponsor.upfront * 0.5);
          // r47：赞助商索赔记入当周财报其他费用 / 管理事业部（周终统一结算现金）
          report.otherCosts += claim; report.costTotal += claim; report.divisions.management.costs += claim;
          tour.totalCost += claim; tour.companyProfit -= claim;
          news(s, `🚫 赞助商「${tour.sponsor.name}」因假唱风波撤资并索赔`, 'bad', `假唱丑闻违反代言条款，赞助商宣布立即终止「${tour.name}」的赞助合约，并索赔 $${claim.toLocaleString()}（已计入本周财务结算）。`, 'player', '🚫');
          tour.sponsor = null;
        }
      } else if (inc === 'slack_viral') {
        artist.publicRep = clamp((artist.publicRep ?? 55) - 2.4, 0, 100);
        artist.fandomRep = clamp((artist.fandomRep ?? 55) - 1.6, 0, 100);
        artist.buzz = clamp((artist.buzz ?? 25) + 7, 0, 100);
        news(s, `🐟 ${artist.name}「${tour.name}」划水片段疯传`, 'bad', `${artist.name} 在舞台上敷衍划水、慢半拍的片段被拍下疯传，网友调侃“花钱来看站桩”（公众口碑 -2.4、粉圈口碑 -1.6，话题度 +7）。`, 'player', '🐟');
      }
    }
    if (tour.sponsor && (tour.liveRep ?? 64) < tour.sponsor.minRating - 12) {
      news(s, `📉 赞助商「${tour.sponsor.name}」提前终止赞助`, 'bad', `巡演实时口碑跌至 ${Math.round(tour.liveRep ?? 0)}，远低于合约要求的 ${tour.sponsor.minRating} 分，赞助商选择止损退出。`, 'player', '📉');
      tour.sponsor = null;
    }
    if (cancelled > 0) {
      news(s, `⚠️ ${artist.name}「${tour.name}」本周临时取消 ${cancelled} 场演出`, 'bad', `因体力不支/状态不佳，${cancelled} 场演出临时取消并办理退票，部分歌迷表达失望。`, 'player', '🚫');
    }
    // 海外站：推高当地欢迎度与粉丝盘（巡演是打开海外市场最有效的方式）
    if (regionsTour.length) {
      for (const rid of regionsTour) {
        bumpRegionPop(artist, rid, (0.7 + 0.5 * showDates) * qf);
      }
      artist.publicRep = clamp((artist.publicRep ?? 55) + 0.06 * showDates * regionsTour.length, 0, 100);
      artist.buzz = clamp((artist.buzz ?? 25) + 0.35 * showDates * regionsTour.length * qf, 0, 100);
      // r58：海外站涨粉同样按新增受众计入（不再直接乘粉丝盘、也不会突破 6000 万体量上限）
      queueFans(artist, 1 + 0.003 * showDates * regionsTour.length * qf, 0.0012 * showDates * regionsTour.length * qf, 0.0008 * regionsTour.length);
      if (regionsTour.includes('japan')) artist.japanBaiqi = clamp((artist.japanBaiqi ?? 20) + 0.55 * showDates * qf, 0, 100);
      for (const rid of regionsTour) {
        const op = s.regionOps?.[rid];
        if (op) bumpRegionPop(artist, rid, (op.mode === 'branch' ? 0.35 : 0.2) * showDates);
      }
    }
    // 暖场新人曝光
    if (tour.supportAct === 'label' && tour.supportArtistId) {
      const opener = findArtistById(s, tour.supportArtistId);
      if (opener) {
        queueFans(opener, 1 + 0.0075 * showDates, 0.003 * showDates, 0.0015 * showDates);
        opener.fame = clamp(opener.fame + 0.03 * showDates, 9, 100);
        opener.publicRep = clamp((opener.publicRep ?? 50) + 0.08 * showDates, 0, 100);
        opener.happiness = clamp(opener.happiness + 1, 0, 100);
      }
    }
    // 巡演带动在宣作品
    for (const rel of s.releases) {
      if (rel.artistId !== artist.id || !rel.launched) continue;
      const age = absWeek - rel.releaseAbsWeek;
      if (age <= 30 && rel.heat >= 8) {
        rel.heat = clamp(rel.heat + Math.min(4, 1.1 * showDates) * qf, 0, 100);
        rel.radioMomentum = clamp(rel.radioMomentum + 0.015 * showDates, 0, 1.25);
      }
    }

    if (tour.datesDone >= tour.totalDates) {
      finishTour(s, tour, artist);
    }
  }
  // 清理很久以前取消的巡演（保留历史）
  if (s.tours.length > 50) s.tours = s.tours.slice(-50);
}

function finishTour(s: GameState, tour: Tour, artist: Artist): void {
  tour.status = 'completed';
  artist.tourId = null;
  artist.cooldowns['lastTourEndAbs'] = s.date.absWeek;
  artist.energy = clamp(artist.energy - 8, 0, 100);
  artist.stress = clamp(artist.stress - 8, 0, 100);
  artist.history.toursCompleted = (artist.history.toursCompleted ?? 0) + 1;
  artist.history.totalTourAttendance = (artist.history.totalTourAttendance ?? 0) + Math.round(tour.totalAttendance);
  const tierFame: Record<TourTier, number> = { club: 0.2, theater: 0.5, arena: 1.2, stadium: 2.2, residency: 0.6 };
  s.label.fame = clamp(s.label.fame + tierFame[tour.tier], 0, 100);
  const stars = '★'.repeat(clamp(Math.round(tour.avgRating / 20), 1, 5));
  const canceledNote = tour.cancelledShows > 0 ? `，取消 ${tour.cancelledShows} 场` : '';
  news(s, `🎉 ${artist.name}「${tour.name}」圆满收官！`, tour.companyProfit >= 0 ? 'good' : 'info',
    `共完成 ${tour.totalDates - tour.cancelledShows}/${tour.totalDates} 场${canceledNote}，累计观众 ${Math.round(tour.totalAttendance).toLocaleString()} 人次，平均现场评分 ${tour.avgRating.toFixed(0)} ${stars}；总票房约 $${Math.round(tour.totalGross).toLocaleString()}，实时巡演口碑 ${Math.round(tour.liveRep ?? 0)}，公司分成净利 $${Math.round(tour.companyProfit).toLocaleString()}。${tour.ticketingVersion === 1 ? `票务：${tour.pricingMode === 'dynamic' ? `动态票价均价 ×${(tour.avgDynamicMult ?? 1).toFixed(2)}` : '固定票面价'}${tour.fanPresale ? ' · 粉丝预售' : ''}${tour.faceResale ? ' · 官方原价转售' : ''}${tour.allInPricing ? ' · 全包透明价' : ''}；粉丝支付费用约 $${Math.round(tour.fanFeesTotal ?? 0).toLocaleString()}、平台/主办/场馆结算扣费约 $${Math.round(tour.settlementFeesTotal ?? 0).toLocaleString()} + 周边抽成 $${Math.round(tour.merchCommissionTotal ?? 0).toLocaleString()}；黄牛漏损约 ${tour.totalAttendance > 0 ? Math.round(((tour.scalpLeakTickets ?? 0) / tour.totalAttendance) * 100) : 0}%。` : ''}`, 'player', '🏟️');
  // 隐退 Farewell 巡演：收官后艺人正式隐退（仍欠合约专辑时不能借隐退离队，需先履行/续签/谈判豁免）
  if (tour.purpose === 'farewell') {
    const exitBlock = contractExitBlocker(artist, s.date.absWeek);
    if (exitBlock) {
      news(s, `⛔ ${artist.name}「${tour.name}」收官，但合约未履行完毕暂不能隐退`, 'bad', `隐退巡演已收官，但${exitBlock}`, 'player', '⛔');
      return;
    }
    news(s, `🕊️ 传奇谢幕：${artist.name} 在「${tour.name}」收官后宣布隐退`, 'era', `「${tour.name}」成为 ${artist.name} 舞台生涯的最后一舞：共 ${tour.totalDates} 场、累计观众 ${Math.round(tour.totalAttendance).toLocaleString()} 人次，平均现场评分 ${tour.avgRating.toFixed(0)}。即日起 ${artist.name} 正式隐退，不再发行新作与巡演，其作品成为乐坛传奇。`, 'player', '🕊️');
    artist.leftAbsWeek = s.date.absWeek;
    artist.leftReason = 'retired';
    artist.retiredAbsWeek = s.date.absWeek;
    artist.alumniActivity = 'retired';
    artist.alumniActivitySince = s.date.absWeek;
    artist.alumniLastUpdateAbsWeek = s.date.absWeek;
    artist.alumniRivalLabel = undefined;
    artist.alumniRivalUntil = undefined;
    artist.promoCycle = null; artist.tourId = null; artist.booking = null;
    for (const st of s.staff) if (st.assignedArtistIds) st.assignedArtistIds = st.assignedArtistIds.filter((id) => id !== artist.id);
    const idx = s.artists.indexOf(artist);
    if (idx >= 0) { s.alumni.push(artist); s.artists.splice(idx, 1); }
    s.pendingEvents = s.pendingEvents.filter((e) => !(e.artistId === artist.id && (e.defId === 'contract_renewal' || e.defId === 'contract_album_overdue')));
    s.label.fame = clamp(s.label.fame + 4, 0, 100);
    return;
  }
  // 若为同厂牌暖场嘉宾，也算一次巡演经历？不记录
}

/** 艺人是否正在巡演（排练或演出中，且已到开始时间） */
export function isArtistTouring(s: GameState, artist: Artist): boolean {
  if (!artist.tourId) return false;
  const t = s.tours.find((x) => x.id === artist.tourId);
  if (!t) return false;
  return (t.status === 'active' || (t.status === 'rehearsal' && s.date.absWeek >= t.startAbsWeek));
}

export function activeTourOf(s: GameState, artist: Artist): Tour | undefined {
  if (!artist.tourId) return undefined;
  return s.tours.find((x) => x.id === artist.tourId);
}

/** 海外巡演加成：地区市场规模 × 口味契合 × 当地欢迎度 */
export function computeOverseasTourFactor(artist: Artist, regionIds: string[], year: number, s?: GameState): number {
  let f = 0;
  for (const id of regionIds) {
    const rd = regionDef(id);
    if (!rd) continue;
    const sc = regionScale(id, year);
    const taste = regionTaste(id, artist.genre, year);
    const pop = regionPopOf(artist, id);
    const op = s?.regionOps?.[id];
    const opBonus = op?.mode === 'branch' ? BRANCH_DEF.tourBonus : op?.mode === 'partner' ? PARTNER_DEF.tourBonus : 0;
    f += sc * taste * (0.2 + pop / 100) * 0.55 * (1 + opBonus);
  }
  return clamp(f, 0, 2.2);
}

function evalCurveLocal(points: readonly (readonly [number, number])[], x: number): number {
  if (x <= points[0][0]) return points[0][1];
  const last = points[points.length - 1];
  if (x >= last[0]) return last[1];
  for (let i = 0; i < points.length - 1; i++) {
    const [x0, y0] = points[i]; const [x1, y1] = points[i + 1];
    if (x >= x0 && x <= x1) return x0 === x1 ? y1 : y0 + (y1 - y0) * ((x - x0) / (x1 - x0));
  }
  return last[1];
}

export function tourTierName(tier: TourTier): string {
  return TOUR_TIERS[tier].name;
}
