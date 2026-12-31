/* 发行、宣传、每周销量/流媒体/电台模拟、单曲/专辑发行与特别版本 */
import {
  Artist, BonusTrack, ChannelId, CompilationInfo, CoverArt, EditionType, FinanceReport, FormatId, GameState,
  GenreId, PlannedMv, PointsPart, Producer, Project, Release, ReleaseWeekRecord, SalesPlan, SpecialId, Track, WeekMetrics, WorldModifier,
} from './types';
import { Rng, clamp, evalCurve, round, sum } from './rng';
import {
  CHANNELS, CHANNEL_MAP, CH_LEVEL_FRAC, EDITION_LABEL, FORMAT_MAP, PRICE_TIER_LABEL, allTimeCoefficient, albumModeFor, albumSeaUnits,
  availableChannels, availableFormats, buildPointsBreakdown, channelAvailable, channelCost, channelDesc, channelName,
  channelStrength, conversionRows, dollarScale, formatAvailable, formatCost, formatDemand, formatPrice, formulaFor,
  genreFitLabel, nicheFormats, refsFor, refPointScale, singleEquivalentUnits, specialAvailable, streamMixFor, streamRates, suggestFormats, weightedStreams, annualMarketVariation, hotFeatBoost,
} from './eras';
import { riaaCertUnitsFor } from './riaa';
import { GENRE_MAP, genreAffinity, genreFamilyOf, genreFit, genrePopularity } from './genres';
import { APPROACH_MAP, STUDIO_TIERS, THEME_MAP, THEMES } from './content';
import { effectiveStats, hasCondition, conditionMods, addCondition } from './conditions';
import { FAN_CAP, queueFans, hasTrait, isTeenIdol, radioRepOf, bumpRadioRep, statAvg } from './artists';
import { ownedRadioPreference } from './radioformats';
import { processUsRadioWeek, radioBlockedByExclusivityAllStations } from './radiopromo';
import { ALBUM_MIN_TRACKS, FILLER_HOOK_CAP, FILLER_MAX_PROMOTED_PER_ALBUM, FILLER_QUALITY_CAP, fillerPromotedCount, imprintMatch, normalizeCollectionType, producerMatch, projectQualitySummary } from './projects';
import { isHolidayProject } from './songmix';
import { ensureProjectCredit, artistWroteLyrics, splitPublishingPool } from './credits';
import { applyPlannedMvsOnLaunch, officialMvBlockerForTrack } from './releaseextras';
import { MV_STYLES, mvTierDef } from './mvdata';
import { streamingAvailable, normalizeExplicitLevel, clampMvTier } from './mediaera';
import { genLocalReviews } from './revieweco';
import { DJ_COLLABS, djFee } from './djs';
import { channelMults } from './channeldeals';
import { pressingCap, initFirstPressing, initPlannedPressing, hasPhysicalStockFormats, clampReorderMult } from './pressing';
import { mfgSetupFee, mfgUnitCostMult } from './companyplus';
import { allocateStreams, computeRetailMix, RETAIL_CHANNELS, suggestRetailChannels, type PlatformLine } from './channels';
import { imprintHeadBonus } from './staff';
import { roleStaff } from './roles';
import { computeOverseas, growRegionPopFromSales, REGIONS, regionSalesCap, regionWeeklyCap, regionCapSaturation, regionPurchasingPower, clampRegionCumUnits, usAlbumPureEraMult, usPhysicalSingleEraMult } from './global';
import { albumLongevityParams, albumLongevityShapeAt, lateCareerIconFactor, type AlbumLegsOptions, type AlbumLegsRegion, type AlbumLongevityCtx } from './albumlegs';
import { recordAlbumDelivery, recoupAdvanceFromAncillary } from './contracts';
import { releaseTrackGenres } from './trackmeta';
import { weekDiscoveryBoost, adjustStreamRevenue, estimateMonthlyListeners, activeEngagementOf, editorialWeekBoost, estimateSaveRate } from './streaming';
import { singleTailAgeMult } from './singlelife';
import { playerSingleCurve, singleCurveAt, nextMomentumAdj, softWeekCeiling } from './singlecurve';
import { streamingFermentStep } from './radioferment';
import {
  PUB_RATE, priceElasticityFactor, clampPriceToBand, distributionFeeFor, labelOverheadFor,
} from './economics';
export { PUB_RATE, priceElasticityFactor } from './economics';
import { companyPubShareFor } from './publishing';
import { japanBaiqiOf } from './regioncharts';
import { generateAlbumReview, generateSingleReview, mediaLabel, userLabel } from './reviews';
import { holidaySeasonStrengthFor } from './season';
import { genAlbumTitle, genCreatorName, genSongTitle, NameLang } from './names';
import { aiChartEligible, aiFloodPayoutFactor, evaluateAiReleaseWeek, releaseAiFromProject } from './aimusic';
import { randomCover } from './avatar';

// r71：词曲版权池 PUB_RATE 与价格弹性统一在 economics.ts（PUB_RATE=14% / 弹性 −1.6 / 价格带 0.5×–2×）
export const SINGLE_BASE_PRICE_UNIT = 1;

export type ChannelLevels = Partial<Record<ChannelId, 0 | 1 | 2 | 3>>;

/* ---------------- r1022-C：同流派重复疲劳（全游戏通用：玩家、本地乐坛、对手共用同一把尺） ----------------
 * 现实规律：歌手连续几张专辑/几个 era 都做同一细分曲风，听众会腻（套路化、换汤不换药）；
 * 换到同家族其他子流派（如 dancepop → electropop）或亲缘曲风损失很小，完全跨大类则清零。
 * 公式：raw = Σ era权重 × exp(-相隔周数/360) × 相似度系数（≈7 年半衰期）；惩罚 = min(0.40, raw × 0.17)。
 * 效果：单次同曲风新 era（1 年内）约 ×0.85，连续 3 个同曲风 era（每 1–2 年一张）约 ×0.65，再多也封顶 -40%。
 * 只统计「早于本次发行」的 era（按 projectId 去重，同一张专辑的多个单曲不重复计），因此发行后倍率稳定、不会因后续发片被追溯打折。 */
export interface GenreHistoryEntry { genre: GenreId; absWeek: number; weight?: number }
export interface GenreFreshness { mult: number; raw: number; repeatEras: number }
export function genreRepetitionFatigue(history: GenreHistoryEntry[], genre: GenreId, nowAbsWeek: number): GenreFreshness {
  let raw = 0;
  let repeatEras = 0;
  for (const h of history) {
    if (!h || !h.genre) continue;
    const aff = genreAffinity([h.genre], genre);
    if (aff <= 0) continue;
    const age = Math.max(0, nowAbsWeek - h.absWeek);
    const rec = Math.exp(-age / 360);
    const sim = aff >= 0.95 ? 1 : aff >= 0.6 ? 0.35 : 0.15; // 完全相同 1 / 家族·亲缘 0.35 / 同家族兄弟 0.15
    raw += (h.weight ?? 1) * rec * sim;
    if (aff >= 0.6) repeatEras += 1;
  }
  const penalty = Math.min(0.40, Math.max(0, raw) * 0.17);
  return { mult: Math.round((1 - penalty) * 1000) / 1000, raw: Math.round(raw * 100) / 100, repeatEras };
}

const __genreFreshCache = new WeakMap<object, { key: string; value: GenreFreshness }>();
export function artistGenreFreshness(
  s: GameState, artistId: string, genre: GenreId,
  opts: { beforeAbsWeek?: number; excludeProjectId?: string; excludeReleaseId?: string } = {},
): GenreFreshness {
  const before = opts.beforeAbsWeek ?? s.date.absWeek;
  const key = `${artistId}|${genre}|${before}|${opts.excludeProjectId ?? ''}|${opts.excludeReleaseId ?? ''}`;
  const cached = __genreFreshCache.get(s);
  if (cached && cached.key === key) return cached.value;
  // 每个 era（projectId；旧存档无 projectId 则按单张作品）只取权重最大的一张：专辑 1.0 / EP 0.7 / 单曲 0.45
  const byEra = new Map<string, GenreHistoryEntry>();
  for (const r of s.releases) {
    if (!r.launched || r.artistId !== artistId) continue;
    if (opts.excludeReleaseId && r.id === opts.excludeReleaseId) continue;
    if (opts.excludeProjectId && r.projectId === opts.excludeProjectId) continue;
    if (r.releaseAbsWeek >= before) continue;
    if (r.compilation) continue;
    const w = r.kind === 'album' ? (r.editionType ? 0.5 : ((r.trackIds?.length ?? 99) <= 7 ? 0.7 : 1)) : 0.45;
    const eraKey = r.projectId ? `p:${r.projectId}` : `r:${r.id}`;
    const prev = byEra.get(eraKey);
    if (!prev || w > (prev.weight ?? 0)) byEra.set(eraKey, { genre: r.genre, absWeek: r.releaseAbsWeek, weight: w });
  }
  const value = genreRepetitionFatigue([...byEra.values()], genre, before);
  __genreFreshCache.set(s, { key, value });
  return value;
}

/* 可选性能剖析（同 sim.ts：仅当 globalThis.__ENCORE_PROF__ 存在时累计，正常游玩零开销） */
function profStart(): number { return typeof (globalThis as any).__ENCORE_PROF__ === 'object' && (globalThis as any).__ENCORE_PROF__ !== null ? performance.now() : 0; }
function profMark(name: string, t0: number): void { if (t0) { const pr = (globalThis as any).__ENCORE_PROF__; pr[name] = (pr[name] ?? 0) + (performance.now() - t0); } }

export function findArtistById(s: GameState, id: string): Artist | undefined {
  return s.artists.find((a) => a.id === id) ?? s.alumni.find((a) => a.id === id);
}

/* r54 性能：后期工程 250+、发行 300+，旧实现每次线性 Array.find；改为 WeakMap 按数组对象缓存 id → 项 索引。
 * 数组被整体替换（filter/读档）时自动失效；push/splice 造成长度变化时重建；项对象原地修改时引用仍有效。 */
// r57 加固：除长度外同时校验首尾元素 id —— 「splice 移出旧项 + push 新项」让长度回到旧值时旧缓存会指向已移除的项（如收歌进专辑后找不到新专辑）
const projIdxCache = new WeakMap<object, { len: number; firstId?: string; lastId?: string; map: Map<string, Project> }>();
export function findProjectById(s: GameState, id: string): Project | undefined {
  const arr = s.projects;
  if (!arr) return undefined;
  let c = projIdxCache.get(arr);
  const firstId = arr.length ? arr[0]?.id : undefined;
  const lastId = arr.length ? arr[arr.length - 1]?.id : undefined;
  if (!c || c.len !== arr.length || c.firstId !== firstId || c.lastId !== lastId) {
    const map = new Map<string, Project>();
    for (let i = 0; i < arr.length; i++) { const p = arr[i]; if (p && p.id != null) map.set(p.id, p); }
    c = { len: arr.length, firstId, lastId, map };
    projIdxCache.set(arr, c);
  }
  return c.map.get(id);
}

const relIdxCache2 = new WeakMap<object, { len: number; firstId?: string; lastId?: string; map: Map<string, Release> }>();
/** r57：公司是否拥有该艺人的录音母带 / 录音版权——在队时看合约类型（全约 360 / 唱片约归公司；经纪约 / 发行授权约归艺人）；
 *  离队后以离队时记录的 mastersWithCompany 为准：全约/唱片约艺人的已发行作品母带与版权永远留在公司，继续产生收入并可继续再版 / 精选 / 出售曲库。 */
export function labelOwnsMasters(s: GameState, artist: Artist): boolean {
  if (s.artists.some((a) => a.id === artist.id)) return artist.contract.type === 'full360' || artist.contract.type === 'recording' || artist.contract.type === 'indentured';
  return !!artist.mastersWithCompany;
}

/** 离队艺人（母带已不归公司）是否还能被公司用于新的唱片开发（精选集 / 混音专辑 / 影像作品 / 返工等） */
export function canExploitCatalogFor(s: GameState, artist: Artist): boolean {
  if (artist.leftAbsWeek == null) return true;
  return !!artist.mastersWithCompany;
}

export function findReleaseById(s: GameState, id: string): Release | undefined {
  const arr = s.releases;
  if (!arr) return undefined;
  let c = relIdxCache2.get(arr);
  const firstId = arr.length ? arr[0]?.id : undefined;
  const lastId = arr.length ? arr[arr.length - 1]?.id : undefined;
  if (!c || c.len !== arr.length || c.firstId !== firstId || c.lastId !== lastId) {
    const map = new Map<string, Release>();
    for (let i = 0; i < arr.length; i++) { const r = arr[i]; if (r && r.id != null) map.set(r.id, r); }
    c = { len: arr.length, firstId, lastId, map };
    relIdxCache2.set(arr, c);
  }
  return c.map.get(id);
}

/* ------------------------------- 系统小工具 ------------------------------- */

export function news(s: GameState, title: string, tone: import('./types').NewsTone, text?: string, category: 'player' | 'rival' | 'world' | 'chart' | 'staff' | 'finance' = 'player', icon?: string): void {
  s.news.unshift({ id: `nw${s.seq++}`, absWeek: s.date.absWeek, year: s.date.year, week: s.date.week, title, text, tone, icon, read: false, category });
  if (s.news.length > 160) s.news.length = 160;
}

export function defaultPromoStaffSkill(s: GameState): number {
  return roleStaff(s, 'promo')?.skill ?? 0;
}

export function financeDiscount(s: GameState): number {
  const st = roleStaff(s, 'finance');
  return st ? Math.min(0.1, st.skill * 0.02) : 0;
}

/* ------------------------------- 认证 / 多碟 ------------------------------- */

export function certLevelFromUnits(units: number): number {
  if (units < 500000) return 0;
  if (units < 1000000) return 1;
  return 1 + Math.floor(units / 1000000);
}

export function certLabelFromLevel(level: number): string {
  if (level <= 0) return '';
  if (level === 1) return '金唱片';
  const plats = level - 1;
  if (plats >= 10) {
    const dia = Math.floor(plats / 10);
    return dia === 1 ? '钻石唱片' : `${dia}× 钻石唱片`;
  }
  return plats === 1 ? '白金唱片' : `${plats}× 白金唱片`;
}

export function nextCertAt(units: number): { next: number; label: string } {
  if (units < 500000) return { next: 500000, label: '金唱片' };
  const plats = Math.floor(units / 1000000) + 1;
  if (plats >= 10) return { next: plats * 1000000, label: plats === 10 ? '钻石唱片' : `${Math.floor(plats / 10)}× 钻石唱片` };
  return { next: plats * 1000000, label: plats === 1 ? '白金唱片' : `${plats}× 白金唱片` };
}

/** 多碟认证：一张 CD 容量约 80 分钟；总时长超过 80 分钟 = 2 张，超过 160 分钟 = 3 张，超过 240 分钟 = 4 张 */
export function discTierForDuration(totalSec: number): number {
  if (totalSec > 240 * 60) return 4;
  if (totalSec > 160 * 60) return 3;
  if (totalSec > 80 * 60) return 2;
  return 1;
}

/** r58 写实多碟定价：每多一张碟只按 +28% 单碟价计（2CD ×1.28、3CD ×1.56、4CD ×1.84）。
 *  此前 ×1.55/碟 让 90 年代 2CD 卖到 $25–26（1995 年 $25.16 / 1998 年 $26.32），远超现实 2CD 套装约 $19–22 的价位。 */
export function physicalPriceMult(certMult: number): number {
  return 1 + 0.28 * Math.max(0, certMult - 1);
}

/** 多碟成本：每多一张碟增加 55% 单碟制造成本（多一张盘 + 更厚盒体/印刷） */
export function physicalCostMult(certMult: number): number {
  return 1 + 0.55 * Math.max(0, certMult - 1);
}

export function isPhysicalFormat(id: FormatId): boolean {
  return id !== 'digitalSingle' && id !== 'digitalAlbum';
}

export function suggestedUnitPrice(fmt: FormatId, year: number, certMult = 1): number {
  const base = formatPrice(fmt, year, 'standard');
  const mult = isPhysicalFormat(fmt) ? physicalPriceMult(certMult) : 1;
  return Math.round(base * mult * 100) / 100;
}

export function unitCostFor(fmt: FormatId, year: number, certMult = 1): number {
  const base = formatCost(fmt, year);
  const mult = isPhysicalFormat(fmt) ? physicalCostMult(certMult) : 1;
  return base * mult;
}

/** r71：价格弹性 moved to economics.ts（−1.6）：提价 20% 需求约 −25%、打折 16% 需求约 +32%；极端高价需求崩塌。
 * 详见 economics.ts priceElasticityFactor。 */

export function formatUnitPrice(s: GameState, release: Release, fmt: FormatId, year: number): number {
  const sug = suggestedUnitPrice(fmt, year, release.certMult ?? 1);
  const p = release.prices?.[fmt];
  return p && p > 0 ? clampPriceToBand(p, sug) : sug;
}

/* ------------------------------- 节日季系数（转发） ------------------------------- */

export function holidaySeason(week: number): number {
  return holidaySeasonStrengthFor(week);
}

/* ------------------------------- Boost 工具 ------------------------------- */

export function applyStreamBoost(r: Release, boost: { weeks: number; mult: number; heatBoost?: number; label: string; revival?: boolean }): void {
  if (!r.viralBoost || r.viralBoost.weeksLeft <= 0) {
    r.viralBoost = { weeksLeft: boost.weeks, streamMult: boost.mult, heatBoost: boost.heatBoost ?? 0, label: boost.label, revival: boost.revival || undefined };
  } else if (boost.mult >= r.viralBoost.streamMult) {
    r.viralBoost = { weeksLeft: Math.max(r.viralBoost.weeksLeft, boost.weeks), streamMult: boost.mult, heatBoost: Math.max(r.viralBoost.heatBoost, boost.heatBoost ?? 0), label: boost.label, revival: boost.revival || r.viralBoost.revival || undefined };
  } else {
    r.viralBoost.weeksLeft = Math.max(r.viralBoost.weeksLeft, boost.weeks);
    if (boost.revival) r.viralBoost.revival = true;
  }
}

export function applySalesBoost(r: Release, boost: { weeks: number; mult: number; label: string }): void {
  if (!r.salesBoost || r.salesBoost.weeksLeft <= 0) {
    r.salesBoost = { weeksLeft: boost.weeks, mult: boost.mult, label: boost.label };
  } else if (boost.mult >= r.salesBoost.mult) {
    r.salesBoost = { weeksLeft: Math.max(r.salesBoost.weeksLeft, boost.weeks), mult: boost.mult, label: boost.label };
  } else {
    r.salesBoost.weeksLeft = Math.max(r.salesBoost.weeksLeft, boost.weeks);
  }
}

/* ------------------------------- 世界修正聚合 ------------------------------- */

export interface WorldAgg {
  salesMult: number;
  physicalMult: number;
  digitalMult: number;
  streamsMult: number;
  airplayMult: number;
  promoCostMult: number;
  streamPayoutMult: number;
  tariffMult: number;
  genreMult: Partial<Record<GenreId, number>>;
  channelMult: Record<ChannelId, number>;
  ownedRadioGroups: number;
}

const CHANNEL_MOD_KEYS: Partial<Record<ChannelId, keyof WorldModifier['effects']>> = {
  tv: 'tvMult', radio: 'radioMult', mv: 'mvMult', tour: 'tourMult', social: 'socialMult',
  creator: 'creatorMult', playlist: 'playlistMult', tiktok: 'tiktokMult',
};

export function collectWorld(s: GameState): WorldAgg {
  const w: WorldAgg = {
    salesMult: 1, physicalMult: 1, digitalMult: 1, streamsMult: 1, airplayMult: 1,
    promoCostMult: 1, streamPayoutMult: 1, tariffMult: 1, genreMult: {},
    channelMult: { radio: 1, press: 1, tv: 1, tvad: 1, mv: 1, tour: 1, billboard: 1, social: 1, creator: 1, playlist: 1, tiktok: 1 },
    ownedRadioGroups: s.radioMarket?.owned?.length ?? 0,
  };
  for (const m of s.worldMods) {
    const e = m.effects;
    w.salesMult *= e.salesMult ?? 1;
    w.physicalMult *= e.physicalMult ?? 1;
    w.digitalMult *= e.digitalMult ?? 1;
    w.streamsMult *= e.streamsMult ?? 1;
    w.airplayMult *= e.airplayMult ?? 1;
    w.promoCostMult *= e.promoCostMult ?? 1;
    w.streamPayoutMult *= e.streamPayoutMult ?? 1;
    w.tariffMult *= e.tariffMult ?? 1;
    if (e.genreMult) for (const [g, v] of Object.entries(e.genreMult) as [GenreId, number][]) w.genreMult[g] = (w.genreMult[g] ?? 1) * v;
    for (const ch of Object.keys(CHANNEL_MOD_KEYS) as ChannelId[]) {
      const k = CHANNEL_MOD_KEYS[ch]!;
      const v = e[k] as number | undefined;
      if (typeof v === 'number') w.channelMult[ch] = (w.channelMult[ch] ?? 1) * v;
    }
  }
  return w;
}

/* ------------------------------- 宣传效果计算 ------------------------------- */

export interface CampaignEffects {
  cost: number;
  heatGain: number; // 每周热度增量
  salesMult: number; // 加法增量（1 + Σ）
  radioPromo: number; // 电台 momentum 目标增量
  streamMult: number;
  paidShareBonus: number;
  videoShareBonus: number;
  fansPct: number;
  fameGain: number;
  stress: number;
  energy: number;
  viralChance: number;
  mvOn: boolean;
  tvOn: boolean;
  activeChannels: ChannelId[];
}

export function releaseAvgHook(s: GameState, release: Release): number {
  if (release.compilation) return release.compilation.avgHook;
  const p = findProjectById(s, release.projectId);
  if (!p || !p.tracks.length) return 65;
  if (release.kind === 'single') {
    const t = p.tracks.find((x) => x.id === release.trackIds[0]);
    return t?.hook ?? 65;
  }
  return p.tracks.reduce((t, x) => t + x.hook, 0) / p.tracks.length;
}

export function campaignEffects(s: GameState, release: Release, artist: Artist | undefined, forAlbum: boolean, world?: WorldAgg, opts?: { ignoreAuto?: boolean }): CampaignEffects {
  const year = s.date.year;
  const w = world ?? collectWorld(s);
  const effs: CampaignEffects = {
    cost: 0, heatGain: 0, salesMult: 0, radioPromo: 0, streamMult: 0, paidShareBonus: 0, videoShareBonus: 0,
    fansPct: 0, fameGain: 0, stress: 0, energy: 0, viralChance: 0, mvOn: false, tvOn: false, activeChannels: [],
  };
  // r100：发行超过 2 年（104 周）进入目录期，停止一切打单/渠道投放效果与费用
  if (release.launched && s.date.absWeek - release.releaseAbsWeek > RELEASE_PROMO_WINDOW_WEEKS) return effs;
  const promoStaffDiscount = Math.min(0.25, defaultPromoStaffSkill(s) * 0.05);
  const stats = artist ? effectiveStats(artist) : { vocal: 60, writing: 60, stage: 60, charm: 60 };
  const m = artist ? conditionMods(artist) : null;
  const hook = releaseAvgHook(s, release);
  const xmas = s.date.week >= 46 || s.date.week === 52;
  const inCycle = artist?.promoCycle && (artist.promoCycle.anchorReleaseId === release.id || (artist.promoCycle.kind === 'album' && artist.promoCycle.projectId === release.projectId || release.compilation?.kind === 'greatest' && artist.promoCycle.projectId === release.projectId));
  const levels = release.campaign.levels;
  for (const ch of availableChannels(year)) {
    const level = (levels[ch] ?? 0) as number;
    if (!level) continue;
    const def = CHANNEL_MAP[ch];
    if (!def) continue;
    const frac = CH_LEVEL_FRAC[level] ?? 0;
    if (frac <= 0) continue;
    let eff = frac * channelStrength(ch, year) * (w.channelMult[ch] ?? 1);
    const e = def.effects;
    // 各渠道场景修正
    if (ch === 'tv' || ch === 'tour' || ch === 'tv_showcase' as string) {
      const stageFactor = clamp(0.72 + 0.55 * (stats.stage / 100), 0.6, 1.32) * (artist ? clamp(0.62 + artist.energy / 170, 0.62, 1.16) : 1);
      eff *= stageFactor;
      if (artist && hasTrait(artist, 'liveking')) eff *= 1.25; // r56：现场之王——电视打歌与现场舞台效果 +25%
    }
    if (ch === 'creator' || ch === 'tiktok') eff *= clamp(0.82 + hook / 260, 0.85, 1.3);
    if (ch === 'radio') eff *= 1 + 0.04 * w.ownedRadioGroups;
    if (ch === 'tvad') eff *= xmas ? 1.5 : 1; // 节日送礼季电视广告 +50%
    if (forAlbum && ch === 'radio') eff *= 0.55; // 电台对专辑作用较弱
    if (inCycle) eff *= 1.08; // 打单期聚焦加成
    if (m && m.severe && (ch === 'tv' || ch === 'tour')) eff *= 0.7;
    let cost = channelCost(ch, level, year) * w.promoCostMult;
    cost *= 1 - promoStaffDiscount;
    if (ch === 'mv') effs.mvOn = true;
    if (ch === 'tv') effs.tvOn = true;
    effs.cost += cost;
    effs.activeChannels.push(ch);
    effs.heatGain += e.heat * eff * 0.55;
    effs.salesMult += e.sales * eff;
    effs.radioPromo += e.radio * eff * 0.8;
    effs.streamMult += e.streams * eff;
    effs.paidShareBonus += e.paidShare * eff;
    effs.videoShareBonus += e.videoShare * eff;
    effs.fansPct += e.fansPct * eff;
    effs.fameGain += e.fame * eff;
    effs.stress += e.stress * eff * 0.75;
    effs.energy += e.energy * eff * 0.8;
    effs.viralChance += e.viralChance * eff * 0.6;
  }
  return effs;
}

export function campaignWeeklyCost(s: GameState, release: Release): number {
  const artist = findArtistById(s, release.artistId);
  return campaignEffects(s, release, artist, release.kind === 'album').cost;
}

/* =============================== r1030-A：宣传主管三档投放 =============================== */

export type PromoTier = 'push' | 'maintain' | 'value';

export const PROMO_TIER_META: Record<PromoTier, { label: string; icon: string; desc: string }> = {
  push: { label: '猛推', icon: '🔥', desc: '新人 / 值得推：首发黄金期、新作正热、当红大牌或上升期艺人 → 全渠道放开砸资源，主打渠道打满' },
  maintain: { label: '维持热度', icon: '♻️', desc: '火过的艺人：有 Top10 / 冠军履历、过了猛推期 → 中档投放维持曝光，不砸重金' },
  value: { label: '性价比', icon: '💰', desc: '没有投入价值：没起色也没履历 → 只做电台/公关稿/社媒这类低成本高回报渠道' },
};

export interface PromoTierInfo { tier: PromoTier; label: string; icon: string; reason: string }

/** 宣传主管对一张在宣作品的投入评级：新人或值得推的猛推 / 火过的维持热度 / 没投入价值的只走性价比 */
export function promoTierOf(s: GameState, release: Release): PromoTierInfo {
  const artist = findArtistById(s, release.artistId);
  const wk = Math.max(0, release.weeksSinceRelease);
  const pos = release.kind === 'album' ? release.lastAlbumPos : release.lastSinglePos;
  const heat = release.heat ?? 0;
  const fresh = wk <= 8;
  const hotNow = (pos != null && pos <= 40) || heat >= 45;
  const st = artist?.statusId;
  const isNew = st === 'unknown' || st === 'promising' || st === 'small' || st === 'breakout';
  const rising = !!artist && artist.fame < 48 && (artist.growth ?? 0) >= 68;
  const bigNow = !!artist && (artist.fame >= 55 || st === 'superstar' || st === 'icon' || st === 'legend');
  const h = artist?.history;
  const hasLegacy = !!artist && ((artist.peakTier ?? 0) >= 2 || (h?.no1Singles ?? 0) > 0 || (h?.top10Singles ?? 0) > 0 || (h?.bestSinglePeak ?? 999) <= 10 || (h?.bestAlbumPeak ?? 999) <= 10);
  const stalled = wk >= 4 && !hotNow && heat < 18;
  const mk = (tier: PromoTier, reason: string): PromoTierInfo => ({ tier, ...PROMO_TIER_META[tier], reason });

  if (!stalled) {
    if (fresh && (hotNow || isNew || rising || bigNow)) {
      const why = hotNow ? '新作正热（在榜前 40 / 热度 45+）' : bigNow ? '当红大牌 / 传奇艺人新作首发' : isNew ? '新人 / 上升期艺人' : '潜力被看好的上升期艺人';
      return mk('push', `${why} → 猛推`);
    }
    if (hotNow && wk <= 16) return mk('push', '打单期走势仍在榜前列 / 热度高 → 继续猛推');
  }
  if (hasLegacy && (heat >= 8 || pos != null || wk <= 16)) return mk('maintain', '火过的（有 Top10 / 冠军履历）→ 维持热度');
  return mk('value', stalled ? '推了几周没起色 → 只做性价比投放' : '没有投入价值 → 只做性价比投放');
}

/** 建议投放方案（由宣传主管逻辑生成）：按年代、发行阶段与剩余预算给出各渠道档位 */
export function suggestCampaign(s: GameState, release: Release, budgetCap: number): { levels: ChannelLevels; cost: number; notes: string[] } {
  const year = s.date.year;
  const artist = findArtistById(s, release.artistId);
  const isAlbum = release.kind === 'album';
  const wk = release.weeksSinceRelease;
  const inCycle = !!artist?.promoCycle && (artist.promoCycle.anchorReleaseId === release.id || artist.promoCycle.projectId === release.projectId);
  const pos = isAlbum ? release.lastAlbumPos : release.lastSinglePos;
  const heat = release.heat;
  const chan = availableChannels(year);
  const has = (c: ChannelId) => chan.includes(c);
  const lv: Record<string, number> = {};
  const set = (c: ChannelId, v: number) => { if (has(c)) lv[c] = clamp(Math.round(v), 0, 3); };
  const tierInfo = promoTierOf(s, release);
  const tierNote = `${tierInfo.icon} ${tierInfo.label}档：${tierInfo.reason}`;

  const launch = wk <= 2;
  const active = (wk <= 14 && inCycle) || (pos != null && pos <= 40) || heat >= 42;
  const lowEnergy = artist ? artist.energy < 42 || (artist.conditions ?? []).some((c) => ['burnout', 'depression', 'addiction', 'vocal_damage'].includes(c.id)) : false;

  if (launch) {
    // 首发期：按年代主打渠道
    set('radio', year >= 1999 && year <= 2012 ? 3 : 2);
    if (isAlbum) {
      set('tv', lowEnergy ? 0 : 2); set('mv', 2); set('press', 1); set('billboard', 2); set('social', 1); set('creator', 1);
      set('playlist', year >= 2018 ? 2 : 1); set('tiktok', year >= 2018 ? 2 : 0); set('tour', 0);
    } else {
      set('tv', lowEnergy ? 0 : 2); set('press', 1);
      // 电台主打时代（1999–2004）：电台+电视+巡演；YouTube 时代：MV+网红；流媒体时代：歌单+TikTok
      if (year >= 2013 && year <= 2017) { set('mv', 2); set('creator', 2); set('playlist', 1); set('tiktok', 0); set('billboard', 1); }
      else if (year >= 2018) { set('tiktok', 2); set('playlist', 2); set('social', 1); set('mv', 2); set('creator', 1); set('billboard', 0); }
      else { set('billboard', 1); set('tour', year >= 1970 ? 1 : 0); set('social', year >= 2008 ? 1 : 0); }
    }
  } else if (active) {
    set('radio', isAlbum ? 0 : (pos != null && pos <= 40 ? 2 : 1));
    if (!isAlbum) {
      if (year >= 2013 && year <= 2017) { set('creator', 1); set('mv', 1); set('playlist', pos != null && pos <= 40 ? 1 : 0); }
      else if (year >= 2018) { set('tiktok', 1); set('playlist', 2); set('social', 1); }
      else { if (pos != null && pos <= 20) { set('tv', lowEnergy ? 0 : 1); set('tour', 0); } set('social', year >= 2008 ? 1 : 0); }
    } else {
      set('playlist', year >= 2018 ? 1 : 0); set('social', year >= 2008 ? 1 : 0); set('tv', lowEnergy ? 0 : 1);
    }
  } else {
    // 收尾：只留少量长线渠道
    if (pos != null && pos <= 20 && !isAlbum) set('radio', 1);
    if (wk > 20) return { levels: {}, cost: 0, notes: ['发行已进入长尾期，建议停止付费投放。', tierNote] };
  }
  // 节日季：若为节日专辑/单曲，11–12 月重点加投
  if (release.isHoliday && (s.date.week >= 46 || s.date.week <= 52) && s.date.week >= 44) {
    set('radio', 2); set('tvad', 2); set('tiktok', year >= 2018 ? 2 : 0); set('playlist', 2); set('social', 1);
  }
  if (isAlbum && year >= 1990 && (s.date.week >= 46) && !release.isHoliday) set('tvad', 1); // 圣诞送礼季电视广告
  // r1030-A：宣传主管三档分级——猛推（新人/值得推）/ 维持热度（火过的）/ 性价比（没投入价值）
  if (tierInfo.tier === 'push') {
    // 猛推：首发期把当年主打渠道打满
    if (launch) {
      if (year <= 2012) set('radio', Math.max(lv.radio ?? 0, 3));
      else if (year <= 2017) set('mv', Math.max(lv.mv ?? 0, 3));
      else { set('playlist', Math.max(lv.playlist ?? 0, 3)); set('tiktok', Math.max(lv.tiktok ?? 0, 3)); }
    }
  } else if (tierInfo.tier === 'maintain') {
    // 维持热度：档位封顶 2，不砸满档重金
    for (const k of Object.keys(lv)) lv[k] = Math.min(2, lv[k]);
  } else {
    // 性价比：只留低成本、高回报的渠道；MV / 电视 / 广告 / 巡演 / 网红这类重投入一律不做
    for (const k of Object.keys(lv)) lv[k] = 0;
    if (launch) {
      set('press', 1);
      if (!isAlbum) set('radio', 1);
      if (year >= 2010) set('social', 1);
      if (year >= 2018) set('playlist', 1);
    } else if (!isAlbum && pos != null && pos <= 60) set('radio', 1);
  }

  // 预算裁剪：按优先级从低到高削减
  const priority: ChannelId[] = ['billboard', 'press', 'tvad', 'mv', 'tour', 'social', 'tv', 'creator', 'tiktok', 'playlist', 'radio'];
  const toLevels = (): ChannelLevels => {
    const out: ChannelLevels = {};
    for (const [k, v] of Object.entries(lv)) if (v > 0) out[k as ChannelId] = v as 0 | 1 | 2 | 3;
    return out;
  };
  const calcCost = (levels: ChannelLevels): number => {
    const tmp: Release = { ...release, campaign: { auto: true, levels } };
    return campaignEffects(s, tmp, artist, isAlbum).cost;
  };
  let levels = toLevels();
  let cost = calcCost(levels);
  let guard = 0;
  while (cost > budgetCap && guard++ < 40) {
    let changed = false;
    for (const ch of priority) {
      if ((levels[ch] ?? 0) > 0) {
        const cur = levels[ch]!;
        if (cur <= 1) delete levels[ch]; else levels[ch] = (cur - 1) as 0 | 1 | 2 | 3;
        changed = true;
        break;
      }
    }
    if (!changed) break;
    cost = calcCost(levels);
  }
  return { levels, cost, notes: [tierNote] };
}

/* ------------------------------- 竞争单曲（同艺人销量分流） ------------------------------- */

export function competingPressure(s: GameState, release: Release): { pressure: number; competitors: { id: string; title: string; heat: number }[] } {
  if (release.kind !== 'single') return { pressure: 0, competitors: [] };
  const comps: { id: string; title: string; heat: number }[] = [];
  let pressure = 0;
  for (const r of s.releases) {
    if (r.id === release.id || r.kind !== 'single' || r.artistId !== release.artistId) continue;
    if (!r.launched || !r.onSale || r.salesPlan === 'withheld') continue;
    if (r.weeksSinceRelease > 30 || r.heat < 8) continue;
    if (r.releaseAbsWeek > release.releaseAbsWeek + 0.5) continue;
    const w = 0.05 + 0.07 * clamp(r.heat / 80, 0, 1);
    pressure += w;
    comps.push({ id: r.id, title: r.title, heat: Math.round(r.heat) });
  }
  return { pressure: Math.min(0.2, pressure), competitors: comps };
}

/* ------------------------------- 发行配置与创建 ------------------------------- */

export interface ReleaseConfig {
  formats?: FormatId[];
  prices?: Partial<Record<FormatId, number>>;
  streaming?: boolean;
  salesPlan?: SalesPlan;
  limited?: boolean;
  promotional?: boolean; // r95：作为宣传单发行（不占正式打单名额、不派台、不进打单期；靠自身成绩冲榜，可转正）
  leadWeeks?: number;   // r95：提前定档发行周数（0/缺省 = 下周；1–26 = 提前 1–26 周）
  releaseWeekday?: number; // r95：发行日星期（0=周一 … 6=周日；缺省 2015 前周二 / 2015 起周五）
  campaignAuto?: boolean;
  campaignLevels?: ChannelLevels;
  crossPromo?: { targetKind: 'project' | 'release'; targetId: string };
  cover?: CoverArt;
  distChannels?: string[];
  explicitLevel?: 'clean' | 'explicit' | 'both';
  webStore?: boolean;
  signedEdition?: boolean;
  limitedEdition?: boolean;
  overseasRegions?: string[]; // 海外发行地区 id 列表（缺省 = 全部海外；[] = 仅美国本土）
  initialPressingQty?: number; // 自定首批压片量（需有实体格式；0/缺省 = 首周按需求自动备货）
  reorderMult?: number;        // 自动补货倍数（目标库存 = 周需求 EMA × 倍数）
  prepWeeks?: number;          // 提前攒货周数（发行前用工厂产能预生产首批量）
  plannedMvs?: PlannedMv[];    // 专辑预拍 MV 计划（随发行上线）
}

function normalizePlannedMvs(s: GameState, project: Project, cfg: ReleaseConfig): PlannedMv[] {
  const out = new Map<string, PlannedMv>();
  const allowed = clampMvTier(s.date.year, 1) !== null;
  for (const pm of cfg.plannedMvs ?? []) {
    if (!pm || !(pm.tier >= 1 && pm.tier <= 4)) continue;
    if (!allowed) continue; // r1026：年代尚不可拍 MV，预拍计划整体不生效
    const track = project.tracks.find((t) => t.id === pm.trackId);
    if (!track) continue;
    if (out.has(pm.trackId)) continue;
    // r57：同一首歌只需一支官方 MV——已有官方 MV（同一企划的先行单曲 / 专辑 / 已定档预拍 / 旧作新收原单曲）时不再重复预拍与收费
    if (officialMvBlockerForTrack(s, project.id, track)) continue;
    const tier = clampMvTier(s.date.year, pm.tier) ?? 1;
    out.set(pm.trackId, { trackId: pm.trackId, tier, style: MV_STYLES.includes(pm.style) ? pm.style : MV_STYLES[0] });
  }
  return [...out.values()].slice(0, 8);
}
function plannedMvsCost(s: GameState, list: PlannedMv[]): number {
  const scale = dollarScale(s.date.year);
  return list.reduce((t, pm) => t + Math.round(mvTierDef(pm.tier).costBase * scale), 0);
}
function applyPlannedMvsConfig(s: GameState, rel: Release, list: PlannedMv[], cost: number): void {
  if (!list.length) return;
  if (cost > 0) { s.label.cash -= cost; s.label.totalCosts += cost; rel.totalCost += cost; }
  rel.plannedMvs = list;
}

/* =============================== r95：发行日期精确到日 + 宣传单/终止打单 =============================== */
export const RELEASE_WEEKDAY_NAMES = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
/** 实体/数字发行日：美国 1989–2015-07 为周二；2015-07-10 全球统一 New Music Friday（周五） */
export function defaultReleaseWeekday(year: number): number { return year >= 2015 ? 4 : 1; }
/** 把回合（absWeek）折算为精确日历日期；每回合按周推进，但作品发行日精确到日 */
export function releaseDateInfo(s: GameState, absWeek: number, weekday?: number): { iso: string; label: string; weekday: number; weekdayLabel: string; year: number; month: number; day: number } {
  const wd = Number.isFinite(weekday) ? clamp(Math.round(weekday as number), 0, 6) : defaultReleaseWeekday(s.date.year);
  const startYear = (s as any).startYear ?? 2020;
  const base = new Date(Date.UTC(startYear, 0, 5));
  const dow = (base.getUTCDay() + 6) % 7; // 周一 = 0
  base.setUTCDate(base.getUTCDate() - dow);
  const d = new Date(base.getTime() + (Math.max(0, Math.round(absWeek)) * 7 + wd) * 86400000);
  const iso = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
  return { iso, label: `${iso}（${RELEASE_WEEKDAY_NAMES[wd]}）`, weekday: wd, weekdayLabel: RELEASE_WEEKDAY_NAMES[wd], year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}
export function releaseDateText(s: GameState, rel: Release): string {
  const w = rel.scheduledLaunchAbsWeek ?? rel.releaseAbsWeek;
  return releaseDateInfo(s, w, rel.releaseWeekday ?? defaultReleaseWeekday(s.date.year)).label;
}

/** 宣传单转正门槛：曾打进 Hot 100 Top 40（成绩太好，值得正式打单） */
export const PROMO_UPGRADE_MAX_PEAK = 40;
/** 终止打单门槛：发行满 2 周且未上榜或最高名次低于 #60（成绩不好，拉闸止损 / 改称宣传单挽尊） */
export const PROMO_TERMINATE_MIN_WEEKS = 2;
export const PROMO_TERMINATE_MIN_PEAK = 60;
/* =============================== r100：发行 2 年打单/豪华版窗口 =============================== */
/** 发行后允许打单推广与发行豪华版/改版的窗口：2 年（104 周）。超过后进入目录期：仍可卖碟/流媒体/发精选/周年纪念，但不能再打单推广。 */
export const RELEASE_PROMO_WINDOW_WEEKS = 104;

export function releasePromoWindow(s: GameState, rel: Release): { ok: boolean; ageWeeks: number; weeksLeft: number; reason?: string } {
  const ageWeeks = Math.max(0, s.date.absWeek - rel.releaseAbsWeek);
  if (ageWeeks > RELEASE_PROMO_WINDOW_WEEKS) {
    return { ok: false, ageWeeks, weeksLeft: 0, reason: `发行已超过 2 年（104 周，当前第 ${ageWeeks} 周），进入目录期，不能再打单推广` };
  }
  return { ok: true, ageWeeks, weeksLeft: Math.max(0, RELEASE_PROMO_WINDOW_WEEKS - ageWeeks) };
}

/** 打单/推广统一前置检查：曲库已售、离队且母带归艺人、发行超过 2 年 → 返回原因 */
export function releasePromoBlocker(s: GameState, rel: Release): string | undefined {
  if (rel.soldCatalog) return '曲库已出售，无法再投入推广';
  const artist = findArtistById(s, rel.artistId);
  if (!artist) return '找不到艺人';
  if (artist.leftAbsWeek != null && !artist.mastersWithCompany) return '艺人已离队且母带归艺人所有，公司无权再推广其旧作';
  const win = releasePromoWindow(s, rel);
  if (!win.ok) return win.reason;
  return undefined;
}

export function releasePromoAllowed(s: GameState, rel: Release): boolean {
  return !releasePromoBlocker(s, rel);
}

export function canPromotePromoSingle(s: GameState, rel: Release): { ok: boolean; reason?: string } {
  if (rel.kind !== 'single') return { ok: false, reason: '只有单曲可以转正' };
  if (!rel.launched) return { ok: false, reason: '单曲尚未正式上线' };
  if (!rel.promotional) return { ok: false, reason: '不是宣传单' };
  const blk = releasePromoBlocker(s, rel);
  if (blk) return { ok: false, reason: blk };
  if (rel.peakSingle != null && rel.peakSingle <= PROMO_UPGRADE_MAX_PEAK) return { ok: true };
  return { ok: false, reason: `宣传单转正需先靠自身成绩打进 Hot 100 Top ${PROMO_UPGRADE_MAX_PEAK}（${rel.peakSingle != null ? `当前最高 #${rel.peakSingle}` : '尚未上榜'}）` };
}
export function canTerminateSinglePromo(s: GameState, rel: Release): { ok: boolean; reason?: string } {
  if (rel.kind !== 'single') return { ok: false, reason: '只有单曲可以终止打单' };
  if (!rel.launched) return { ok: false, reason: '单曲尚未正式上线' };
  if (rel.promotional) return { ok: false, reason: '已是宣传单 / 已终止打单' };
  const age = Math.max(rel.weeksSinceRelease ?? 0, s.date.absWeek - rel.releaseAbsWeek);
  if (age < PROMO_TERMINATE_MIN_WEEKS) return { ok: false, reason: `发行满 ${PROMO_TERMINATE_MIN_WEEKS} 周后才能因成绩不佳终止打单` };
  if (rel.peakSingle != null && rel.peakSingle <= PROMO_TERMINATE_MIN_PEAK) return { ok: false, reason: `成绩尚可（最高 #${rel.peakSingle}，高于 #${PROMO_TERMINATE_MIN_PEAK}），不能按「成绩太差」终止打单` };
  return { ok: true };
}

function applyPressingPlan(s: GameState, rel: Release, cfg: ReleaseConfig): void {
  const hasPhys = hasPhysicalStockFormats(rel);
  const prep = cfg.prepWeeks != null ? Math.max(0, Math.min(8, Math.round(cfg.prepWeeks))) : 0;
  const rm = clampReorderMult(cfg.reorderMult);
  if (rm != null) rel.reorderMult = rm;
  if (cfg.releaseWeekday != null) rel.releaseWeekday = clamp(Math.round(cfg.releaseWeekday), 0, 6);
  else if (rel.releaseWeekday == null) rel.releaseWeekday = defaultReleaseWeekday(s.date.year);
  if (cfg.initialPressingQty && cfg.initialPressingQty > 0 && hasPhys) {
    rel.initialPressingQty = Math.round(Math.max(50, Math.min(5_000_000, cfg.initialPressingQty)) / 50) * 50;
    initPlannedPressing(s, rel, rel.initialPressingQty);
    // 自定首批量：创建当周开始按周产能入库，备货完成后再正式发行（至少留到下周再发）
    rel.prepWeeks = prep;
    rel.scheduledLaunchAbsWeek = s.date.absWeek + 1 + prep;
  }
  // r95：提前定档（leadWeeks 0–26 周）；0 周且无攒货时保持默认“下周发行”（不写 scheduledLaunchAbsWeek，兼容旧逻辑/测试）
  const lead = cfg.leadWeeks != null ? clamp(Math.round(cfg.leadWeeks), 0, 26) : 0;
  if (lead > 0) rel.scheduledLaunchAbsWeek = s.date.absWeek + 1 + Math.max(prep, lead);
}

/** 当前是否正在巡演（排练已开始或演出中），避免循环依赖 tours.ts */
export function isTouringNow(s: GameState, artist: Artist): boolean {
  if (!artist.tourId) return false;
  const t = s.tours.find((x) => x.id === artist.tourId);
  if (!t) return false;
  return t.status === 'active' || (t.status === 'rehearsal' && s.date.absWeek >= t.startAbsWeek);
}

export function defaultFormats(s: GameState, kind: 'single' | 'album', year: number): FormatId[] {
  const base = suggestFormats(kind, year);
  // 2003 年后 CD+DVD 视觉双碟版：对舞台/魅力强的艺人自动不选（贵），由玩家手动勾选
  return base;
}

export function defaultPricesForFormats(formats: FormatId[], year: number, certMult = 1): Partial<Record<FormatId, number>> {
  const out: Partial<Record<FormatId, number>> = {};
  for (const f of formats) out[f] = suggestedUnitPrice(f, year, certMult);
  return out;
}

/** r100.1：1998 年第 49 周（1998-12-05）起 Hot 100 允许无商业单曲（airplay-only）进榜；此前单曲必须有商业发售才能上榜 */
export function withheldSingleAirplayAllowed(year: number, week?: number): boolean {
  if (year >= 1999) return true;
  if (year === 1998) return (week ?? 52) >= 49;
  return false;
}

/** r100.1：单曲默认发行节奏——1999–2004 电台统治时代实体单曲崩塌（默认 airplay-only 不发售商业单曲）；
 *  没有可选单曲格式的年份也默认 withheld；其余年代保持 wide。 */
export function defaultSingleSalesPlan(year: number, week?: number): SalesPlan {
  if (year >= 1999 && year <= 2004) return 'withheld';
  if (availableFormats('single', year).length === 0) {
    // 1998 年第 49 周前若没有任何可售格式，则不能默认 withheld（没法上榜），仍由调用方报错
    return withheldSingleAirplayAllowed(year, week) ? 'withheld' : 'wide';
  }
  return 'wide';
}

function nextRelId(s: GameState): string {
  return `rl${s.seq++}`;
}

export function baseRelease(s: GameState, kind: 'single' | 'album', patch: Partial<Release>): Release {
  const rel: Release = {
    id: nextRelId(s),
    kind,
    artistId: '',
    projectId: '',
    trackIds: [],
    title: '',
    genre: 'pop',
    releaseAbsWeek: s.date.absWeek,
    releaseYear: s.date.year,
    status: 'active',
    formats: [],
    streaming: streamingAvailable(s.date.year),
    priceTier: 'standard',
    campaign: { auto: true, levels: {} },
    heat: 0,
    radioMomentum: 0,
    weeksSinceRelease: 0,
    metrics: emptyMetrics(),
    history: [],
    peakSingle: null,
    peakAlbum: null,
    weeksOnChart: 0,
    weeksAtNo1: 0,
    lastSinglePos: null,
    lastAlbumPos: null,
    chartPoints: 0,
    totalPoints: 0,
    chartRun: [],
    specialsUsed: {},
    totalRevenue: 0,
    totalCost: 0,
    totalUnits: 0,
    totalStreams: 0,
    totalRoyalties: 0,
    totalCertUnits: 0,
    lastCertLevel: 0,
    totalClubUnits: 0,
    cover: { palette: 0, pattern: 0, font: 0, shape: 0 },
    launched: false,
    mvWeeks: 0,
    totalVideoStreams: 0,
    totalAirplay: 0,
    ...patch,
  };
  return rel;
}

export function emptyMetrics(): WeekMetrics {
  return {
    units: 0, physicalUnits: 0, digitalUnits: 0, streamsPaid: 0, streamsAd: 0, streamsProgrammed: 0, streamsVideo: 0,
    streamsTotal: 0, streamsWeighted: 0, airplay: 0, jukebox: 0, revenue: 0, manufacturingCost: 0, promoCost: 0,
    royaltyCost: 0, profit: 0, formats: [], points: 0, breakdown: [], equivalentUnits: 0, tea: 0, sea: 0, chartUnits: 0,
    certifiedUnits: 0, clubUnits: 0,
  };
}

/** 创建单曲发行 */
export function createSingleRelease(s: GameState, rng: Rng, projectId: string, trackId: string, cfg: ReleaseConfig = {}): { ok: boolean; error?: string; release?: Release } {
  const project = findProjectById(s, projectId);
  if (!project) return { ok: false, error: '找不到企划' };
  if (project.status !== 'finished' && project.status !== 'released') return { ok: false, error: '企划尚未完成，不能发行单曲' };
  if (project.type !== 'single' && project.variant === 'live') return { ok: false, error: '现场专辑直接整体发行，不拆单曲打单' };
  const artist = findArtistById(s, project.artistId);
  if (!artist) return { ok: false, error: '找不到艺人' };
  if (artist.contract.type === 'management') return { ok: false, error: '经纪约艺人没有唱片发行权' };
  if (artist.leftAbsWeek != null && !artist.mastersWithCompany) return { ok: false, error: '艺人已离队且母带归艺人所有，公司无权再用其旧作打单' };
  const track = project.tracks.find((t) => t.id === trackId);
  if (!track) return { ok: false, error: '找不到该曲目' };
  if (track.singleReleaseId) return { ok: false, error: '这首歌已经作为单曲发行过了' };
  if (track.filler && !track.fillerUnlocked) return { ok: false, error: '量产 filler 是外包批量补录的非主打曲目，尚未扶正（翻红或回炉重制）前不能作为单曲发行；专辑发行后若它自然翻红，或你付费回炉重制，即可解锁打单资格' };
  if (track.fromReleaseId) return { ok: false, error: '这首歌已经作为单曲发行过了（旧作新收曲目沿用原独立单曲发行）' };
  if (s.releases.some((r) => r.kind === 'single' && r.projectId === projectId && r.trackIds[0] === trackId)) return { ok: false, error: '这首歌已经作为单曲发行过了' };
  // 非单曲企划：专辑已定档但尚未上线时不能再插队发单曲（必须等专辑正式上线后才能从专辑曲目里选曲打后续单曲）
  const albumRel = project.type !== 'single' && project.releaseId ? s.releases.find((r) => r.id === project.releaseId) : undefined;
  if (project.type !== 'single' && project.releaseId) {
    if (!albumRel) return { ok: false, error: '找不到专辑发行记录，无法从专辑曲目打单' };
    if (!albumRel.launched) return { ok: false, error: '专辑已定档但尚未正式上线：等专辑发行后才能从专辑曲目选曲打后续单曲' };
  }
  const albumOut = project.type !== 'single' && !!albumRel?.launched;
  if (albumOut && albumRel) {
    const albumAge = Math.max(0, s.date.absWeek - albumRel.releaseAbsWeek);
    if (albumAge > RELEASE_PROMO_WINDOW_WEEKS) return { ok: false, error: `《${albumRel.title}》发行已超过 2 年（104 周，当前第 ${albumAge} 周），不能再从专辑曲目打单；可发精选集或 5 周年纪念版` };
  }
  const singleRole: Release['singleRole'] = project.type === 'single' ? 'standalone' : albumOut ? 'promo' : 'pre';
  const promotional = !!cfg.promotional;
  if (!promotional && singleRole === 'pre' && project.preSinglesReleased >= 3) return { ok: false, error: '先行单曲最多发行 3 首，该发专辑了！' };
  const year = s.date.year;
  const salesPlan: SalesPlan = cfg.salesPlan ?? defaultSingleSalesPlan(year);
  if (promotional && salesPlan === 'radio_first') return { ok: false, error: '宣传单不派台/不走电台预热（radio_first）；请选全面首发或仅流媒体' };
  const onSale = salesPlan === 'wide';
  const streaming = streamingAvailable(year) && (cfg.streaming ?? streamingAvailable(year));
  // r100.1：不发售商业单曲（withheld）不再只限 2013+ 流媒体——1998 年第 49 周起 Hot 100 允许无商业单曲靠电台进榜（airplay-only），
  // 1999–2004 电台统治时代实体单曲崩塌时默认就是这种发行方式。
  if (salesPlan === 'withheld' && !streaming && !withheldSingleAirplayAllowed(year, s.date.week)) {
    return { ok: false, error: '不发售商业单曲时，需要开启流媒体（2013 年后）或处于 1998 年第 49 周起的电台时代（airplay-only 进榜）——否则电台仍可打歌，但作品无法进入单曲榜。' };
  }
  let formats: FormatId[] = [];
  if (salesPlan !== 'withheld') {
    // r100.2：电台时代（1999–2004）实体单曲非默认但可手动选；若玩家只选了全面首发/电台预热而未指定格式，自动使用当年最高需求的小众格式（CD 单曲 / 2004 数字单曲）
    const autoSell = defaultFormats(s, 'single', year);
    const fallback = autoSell.length ? autoSell : nicheFormats('single', year).slice(0, 1);
    const wanted = cfg.formats ?? fallback;
    formats = wanted.filter((f) => formatAvailable(f, year));
    if (!formats.length) {
      return { ok: false, error: '所选年份没有可发售的商业单曲格式（格式尚未问世或已退市）：请改选「不发售商业单曲」（电台 / 流媒体 airplay-only）。' };
    }
  }
  const certMult = 1;
  const prices = salesPlan === 'withheld' ? {} : (cfg.prices ?? defaultPricesForFormats(formats, year, certMult));
  const cover = cfg.cover ?? { ...project.cover, palette: (project.cover.palette + (singleRole === 'pre' ? 3 : 7)) % 16 };
  const isHoliday = isHolidayProject(project);
  const singlePlanned = normalizePlannedMvs(s, { ...project, tracks: [track] } as Project, cfg);
  const singleMvCost = plannedMvsCost(s, singlePlanned);
  if (singleMvCost > 0 && s.label.cash < singleMvCost) return { ok: false, error: `现金不足：预拍 MV 需要 $${singleMvCost.toLocaleString()}` };
  const br = project.type === 'single' && project.bundledRemix ? project.bundledRemix : undefined;
  const ftAny = (track as any).feat;
  const relTitle = ftAny ? (ftAny.collabType === 'duet' ? `${track.title} (duet with ${ftAny.name})` : ftAny.collabType === 'and' ? `${track.title} & ${ftAny.name}` : `${track.title} (feat. ${ftAny.name})`) : track.title;
  const rel = baseRelease(s, 'single', {
    artistId: artist.id, projectId: project.id, trackIds: [track.id], title: relTitle, genre: track.genre ?? project.genre,
    formats, prices, streaming, salesPlan, onSale, limited: salesPlan === 'wide' ? !!cfg.limited : false,
    suspended: false, cover, isHoliday, singleRole, certMult, promotional: promotional || undefined,
    explicitLevel: normalizeExplicitLevel(cfg.explicitLevel ?? project.explicitPlan, year),
    distChannels: cfg.distChannels, overseasRegions: cfg.overseasRegions,
    webStore: cfg.webStore, signedEdition: cfg.signedEdition, limitedEdition: cfg.limitedEdition,
    campaign: { auto: promotional ? false : (cfg.campaignAuto ?? true), levels: promotional ? {} : (cfg.campaignLevels ?? {}) },
    crossPromo: undefined,
    bundledRemixInfo: br ? { title: br.title, style: br.remixStyle ?? 'Remix', quality: br.quality, hook: br.hook, durationSec: br.durationSec, djName: br.producerName } : undefined,
  });
  if (project.ai) rel.ai = releaseAiFromProject(project.ai);
  if (br) {
    // 预录 Remix 版随单曲一起发行：Maxi 单曲式加成（流媒体 3 周、销量 2 周、热度与电台 momentum 小幅提升）
    rel.heat = clamp(rel.heat + 4, 0, 100);
    rel.radioMomentum = clamp(rel.radioMomentum + 0.05, 0, 1.25);
    rel.viralBoost = { weeksLeft: 3, streamMult: 1.12, heatBoost: 2, label: '含预录 Remix 版' };
    rel.salesBoost = { weeksLeft: 2, mult: 1.06, label: '含预录 Remix 版' };
  }
  applyPressingPlan(s, rel, cfg);
  applyPlannedMvsConfig(s, rel, singlePlanned, singleMvCost);
  if (singleRole === 'pre' && !promotional) project.preSinglesReleased += 1;
  track.singleReleaseId = rel.id;
  if (project.type === 'single') project.status = 'released';
  s.releases.push(rel);
  return { ok: true, release: rel };
}

/** 创建专辑/EP 发行 */
export function createAlbumRelease(s: GameState, rng: Rng, projectId: string, cfg: ReleaseConfig = {}): { ok: boolean; error?: string; release?: Release } {
  const project = findProjectById(s, projectId);
  if (!project) return { ok: false, error: '找不到企划' };
  if (project.type === 'single') return { ok: false, error: '单曲企划请发行单曲' };
  if (project.collection && project.tracks.length === 0) return { ok: false, error: '专辑里还没有歌曲：先把已录好的歌曲收进这张专辑，再筹备发行。' };
  if (project.status !== 'finished') return { ok: false, error: '企划尚未完成' };
  if (project.releaseId) return { ok: false, error: '该企划已经发行过专辑' };
  // r49：专辑最少 8 首歌，否则判定为 EP——合集按曲目数自动判定；旧式标准专辑不足 8 首也自动按 EP 发行（混音/现场专辑保持原规格）
  if (!project.variant) {
    if (project.collection) {
      normalizeCollectionType(s, project, true);
    } else if (project.type === 'album' && project.tracks.length < ALBUM_MIN_TRACKS) {
      project.type = 'ep';
      project.notes.push({
        absWeek: s.date.absWeek, year: s.date.year, week: s.date.week,
        text: `💽 规格判定：当前只有 ${project.tracks.length} 首歌（专辑至少 ${ALBUM_MIN_TRACKS} 首）——按行业标准，本作自动按 EP 判定发行。`,
      });
    }
  }
  const artist = s.artists.find((a) => a.id === project.artistId);
  if (!artist) return { ok: false, error: '找不到艺人' };
  const year = s.date.year;
  const certMult = discTierForDuration(project.tracks.reduce((t, x) => t + x.durationSec, 0));
  const formats = cfg.formats ?? defaultFormats(s, 'album', year);
  const prices = cfg.prices ?? defaultPricesForFormats(formats, year, certMult);
  const streaming = streamingAvailable(year) && (cfg.streaming ?? true);
  const plannedMvs = normalizePlannedMvs(s, project, cfg);
  const mvCost = plannedMvsCost(s, plannedMvs);
  if (mvCost > 0 && s.label.cash < mvCost) return { ok: false, error: `现金不足：预拍 ${plannedMvs.length} 支 MV 需要 $${mvCost.toLocaleString()}` };
  const rel = baseRelease(s, 'album', {
    artistId: artist.id, projectId: project.id, trackIds: project.tracks.map((t) => t.id), title: project.title, genre: project.genre,
    formats, prices, streaming, onSale: true, salesPlan: 'wide', cover: cfg.cover ?? project.cover,
    isHoliday: project.variant ? false : isHolidayProject(project), certMult,
    category: project.variant === 'remix' ? 'remix' : project.variant === 'live' ? 'live' : undefined,
    explicitLevel: normalizeExplicitLevel(cfg.explicitLevel ?? project.explicitPlan, year),
    distChannels: cfg.distChannels, overseasRegions: cfg.overseasRegions,
    webStore: cfg.webStore, signedEdition: cfg.signedEdition, limitedEdition: cfg.limitedEdition,
    totalDurationSec: project.tracks.reduce((t, x) => t + x.durationSec, 0),
    campaign: { auto: cfg.campaignAuto ?? true, levels: cfg.campaignLevels ?? {} },
    crossPromo: cfg.crossPromo,
  });
  if (project.ai) rel.ai = releaseAiFromProject(project.ai);
  applyPressingPlan(s, rel, cfg);
  applyPlannedMvsConfig(s, rel, plannedMvs, mvCost);
  project.releaseId = rel.id;
  project.status = 'released';
  s.releases.push(rel);
  return { ok: true, release: rel };
}

/* ------------------------------- r57：发行方案预设（沿用上张作品） -------------------------------
 * 论坛反馈：每发一首单曲都要把格式 / 定价 / 渠道 / 版本配置 / 地区重新点一遍太繁琐。
 * 取该艺人最近一张同类型（单曲 / 专辑）已上线或已定档作品的发行方案，过滤到当前年代仍可用的格式与渠道。 */
export interface ReleasePlanPreset {
  sourceReleaseId: string;
  sourceTitle: string;
  formats: FormatId[];
  prices: Partial<Record<FormatId, number>>;
  distChannels: string[];
  salesPlan: SalesPlan;
  limited: boolean;
  streaming: boolean;
  webStore: boolean;
  signedEdition: boolean;
  limitedEdition: boolean;
  explicitLevel: 'clean' | 'explicit' | 'both';
  campaignAuto: boolean;
  overseasRegions: string[];
  reorderMult?: number;
}

export function lastReleasePlanPreset(s: GameState, artistId: string, kind: 'single' | 'album', year: number, certMult = 1): ReleasePlanPreset | null {
  const all = s.releases.filter((r) => r.artistId === artistId && r.kind === kind && !r.editionType && r.category !== 'dvd' && !r.compilation);
  if (!all.length) return null;
  // 优先「普通专辑/EP/单曲」、已上线且最近的；没有再退而求其次
  const rank = (r: Release) => (r.category && r.category !== 'standard' ? 1 : 0) * 100 + (r.launched ? 0 : 50);
  all.sort((a, b) => rank(a) - rank(b) || b.releaseAbsWeek - a.releaseAbsWeek || b.releaseYear - a.releaseYear);
  const availRetail = suggestRetailChannels(year);
  const availSet = new Set(availRetail);
  const validRegionIds = new Set(REGIONS.map((x) => x.id));
  for (const r of all) {
    // r100.1：withheld 单曲（尤其电台时代 airplay-only 单曲）没有发行格式也可沿用其发行节奏
    const withheld = kind === 'single' && (r.salesPlan ?? 'wide') === 'withheld';
    const formats = withheld ? [] : (r.formats ?? []).filter((f) => formatAvailable(f, year));
    if (!formats.length && !withheld) continue;
    const prices: Partial<Record<FormatId, number>> = {};
    for (const f of formats) {
      const pr = r.prices?.[f];
      prices[f] = typeof pr === 'number' && Number.isFinite(pr) && pr > 0 ? pr : suggestedUnitPrice(f, year, kind === 'album' ? certMult : 1);
    }
    const distChannels = r.distChannels ? r.distChannels.filter((id) => availSet.has(id)) : [...availRetail];
    const reorderMult = r.reorderMult ?? r.pressing?.reorderMult;
    return {
      sourceReleaseId: r.id, sourceTitle: r.title, formats, prices, distChannels,
      salesPlan: kind === 'single' ? (r.salesPlan ?? 'wide') : 'wide',
      limited: kind === 'single' ? !!r.limited : false,
      streaming: r.streaming ?? year >= 2013,
      webStore: !!r.webStore, signedEdition: !!r.signedEdition, limitedEdition: !!r.limitedEdition,
      explicitLevel: r.explicitLevel ?? 'clean', campaignAuto: r.campaign?.auto ?? true,
      overseasRegions: Array.isArray(r.overseasRegions) ? r.overseasRegions.filter((id) => validRegionIds.has(id)) : REGIONS.map((x) => x.id),
      reorderMult,
    };
  }
  return null;
}

/* ------------------------------- 特别版本（豪华版 / 现场版 / 纪念版） ------------------------------- */

export function editionTitle(baseTitle: string, type: EditionType, milestone = 0): string {
  if (type === 'deluxe') return `${baseTitle} (Deluxe)`;
  if (type === 'live') return `${baseTitle} (Live)`;
  if (type === 'repackage') return `${baseTitle} (Repackage)`;
  return `${baseTitle} (${milestone}th Anniversary Edition)`;
}

export function editionCostBase(type: EditionType): number {
  return type === 'deluxe' ? 50000 : type === 'live' ? 32000 : type === 'repackage' ? 45000 : 60000;
}

export function canCreateEdition(s: GameState, original: Release, type: EditionType): { ok: boolean; reason?: string; milestone?: number; cost?: number } {
  if (original.kind !== 'album') return { ok: false, reason: '只有专辑可以推出特别版本' };
  if (original.editionType) return { ok: false, reason: '特别版本不能再推出特别版本' };
  if (original.compilation) return { ok: false, reason: '精选集/合集不支持特别版本' };
  const project = findProjectById(s, original.projectId);
  const artist = findArtistById(s, original.artistId);
  if (!project || !artist) return { ok: false, reason: '找不到原始企划' };
  if (artist.leftAbsWeek != null && !artist.mastersWithCompany) return { ok: false, reason: '艺人已离队且母带归艺人所有，公司无权再推出特别版本' };
  const ageWeeks = Math.max(0, s.date.absWeek - original.releaseAbsWeek);
  if (ageWeeks > RELEASE_PROMO_WINDOW_WEEKS && (type === 'deluxe' || type === 'repackage')) {
    return { ok: false, reason: `专辑发行已超过 2 年（104 周，当前第 ${ageWeeks} 周），不能再推出${type === 'deluxe' ? '豪华版' : '改版专辑'}（可发精选集或 5 周年纪念版）` };
  }
  const existing = s.releases.filter((r) => r.originalReleaseId === original.id);
  const scale = dollarScale(s.date.year);
  const year = s.date.year;
  if (type === 'deluxe') {
    if (existing.some((r) => r.editionType === 'deluxe')) return { ok: false, reason: '这张专辑已经推出过豪华版' };
    if (ageWeeks < 8) return { ok: false, reason: '专辑发行满 8 周后才能推出豪华版（含未曝光新曲）' };
    return { ok: true, cost: Math.round((editionCostBase('deluxe') + 3 * 8000 * artist.fame / 60) * scale / 500) * 500 };
  }
  if (type === 'live') {
    if (existing.some((r) => r.editionType === 'live')) return { ok: false, reason: '这张专辑已经推出过现场版' };
    if (s.date.absWeek - original.releaseAbsWeek < 6) return { ok: false, reason: '专辑发行满 6 周后才能推出 Live 版' };
    if (artist.stats.stage < 48 && artist.fame < 25) return { ok: false, reason: '艺人现场实力/号召力不足（舞台 ≥ 48 或知名度 ≥ 25），现场专辑需要能撑住场子的歌手' };
    return { ok: true, cost: Math.round(editionCostBase('live') * scale / 500) * 500 };
  }
  // r95：改版专辑（Repackage / 改版重发：加收 2–3 首新曲 + 新封面 + 重新宣传；销量/流媒体/榜单并入原版）
  if (type === 'repackage') {
    if (existing.some((r) => r.editionType === 'repackage')) return { ok: false, reason: '这张专辑已经改版过一次（每张专辑限 1 次改版）' };
    if (ageWeeks < 6) return { ok: false, reason: '专辑发行满 6 周后才能推出改版（加入新曲 + 新封面重新发行）' };
    return { ok: true, cost: Math.round((editionCostBase('repackage') + 2 * 8000 * artist.fame / 60) * scale / 500) * 500 };
  }
  // anniversary
  const anns = existing.filter((r) => r.editionType === 'anniversary').length;
  const nextYears = 5 * (anns + 1);
  const needYear = original.releaseYear + nextYears;
  if (year < needYear) return { ok: false, reason: `距离 ${nextYears} 周年纪念还有 ${needYear - year} 年（${needYear} 年可推出）` };
  const milestone = Math.floor((year - original.releaseYear) / 5) * 5;
  return { ok: true, milestone, cost: Math.round(editionCostBase('anniversary') * scale / 500) * 500 };
}

export function createEditionRelease(s: GameState, rng: Rng, originalId: string, type: EditionType, cfg: ReleaseConfig = {}): { ok: boolean; error?: string; release?: Release } {
  const original = findReleaseById(s, originalId);
  if (!original) return { ok: false, error: '找不到原始专辑' };
  const chk = canCreateEdition(s, original, type);
  if (!chk.ok) return { ok: false, error: chk.reason };
  const project = findProjectById(s, original.projectId)!;
  const artist = findArtistById(s, original.artistId)!;
  const cost = chk.cost ?? 0;
  if (s.label.cash < cost) return { ok: false, error: `现金不足：需要 $${cost.toLocaleString()}` };
  s.label.cash -= cost;
  s.label.totalCosts += cost;

  const lang: NameLang = /[\u4e00-\u9fff]/.test(original.title) ? 'zh' : 'en';
  const used = new Set<string>(s.releases.flatMap((r) => [r.title, ...(r.bonusTracks ?? []).map((b) => b.title)]));
  const bonus: BonusTrack[] = [];
  const usedBase = new Set<string>(project.tracks.map((t) => t.title));
  usedBase.forEach((t) => used.add(t));
  const addBonus = (prefixZh: string, prefixEn: string, n: number, durRange: [number, number], note: string) => {
    for (let i = 0; i < n; i++) {
      const t = genSongTitle(rng, { used, lang, genre: original.genre });
      bonus.push({ title: t, durationSec: rng.int(durRange[0], durRange[1]), note });
    }
    void prefixZh; void prefixEn;
  };
  if (type === 'deluxe') addBonus('', '', rng.int(3, 5), [170, 260], '豪华版新收录曲目');
  if (type === 'live') addBonus('', '', rng.int(8, 12), [230, 480], '现场录音（Live）');
  if (type === 'repackage') addBonus('', '', rng.int(2, 3), [170, 265], '改版新曲（改版主打 / 附赠曲）');
  if (type === 'anniversary') addBonus('', '', rng.int(4, 8), [180, 330], '纪念版附赠：未发表 Demo / 混音');
  const origDur = original.totalDurationSec ?? project.tracks.reduce((t, x) => t + x.durationSec, 0);
  const totalDur = origDur + bonus.reduce((t, b) => t + b.durationSec, 0);
  const certMult = discTierForDuration(totalDur);
  const year = s.date.year;
  const formats = cfg.formats ?? defaultFormats(s, 'album', year);
  const prices = cfg.prices ?? defaultPricesForFormats(formats, year, certMult);
  const label = type === 'deluxe' ? '豪华版' : type === 'live' ? '现场版' : type === 'repackage' ? '改版专辑' : `${chk.milestone} 周年纪念版`;
  const milestone = chk.milestone ?? 0;
  // 封面变体
  const cover: CoverArt = cfg.cover ?? { palette: (original.cover.palette + (type === 'deluxe' ? 5 : type === 'live' ? 9 : type === 'repackage' ? 11 : 2)) % 16, pattern: (original.cover.pattern + 3) % 12, font: (original.cover.font + 1) % 4, shape: (original.cover.shape + 1) % 4 };
  const title = editionTitle(original.title, type, milestone);
  const rel = baseRelease(s, 'album', {
    artistId: artist.id, projectId: project.id, trackIds: project.tracks.map((t) => t.id), title, genre: original.genre,
    formats, prices, streaming: streamingAvailable(year) && (cfg.streaming ?? true), onSale: true, salesPlan: 'wide', cover, certMult,
    totalDurationSec: totalDur, bonusTracks: bonus, isHoliday: original.isHoliday,
    editionType: type, editionLabel: label, originalReleaseId: original.id, editionMilestone: milestone,
    explicitLevel: normalizeExplicitLevel(cfg.explicitLevel ?? original.explicitLevel, year),
    distChannels: cfg.distChannels, overseasRegions: cfg.overseasRegions ?? original.overseasRegions,
    webStore: cfg.webStore, signedEdition: cfg.signedEdition, limitedEdition: cfg.limitedEdition,
    campaign: { auto: cfg.campaignAuto ?? true, levels: cfg.campaignLevels ?? {} },
  });
  applyPressingPlan(s, rel, cfg);
  s.releases.push(rel);
  return { ok: true, release: rel };
}

/** 豪华版衍生混音单曲：从豪华版附加曲目/原曲里挑一首交给合作 DJ 做成独立混音单曲发行（1978+） */
export function createDeluxeRemixSingle(s: GameState, rng: Rng, deluxeReleaseId: string, bonusIndex?: number, cfg: ReleaseConfig = {}): { ok: boolean; error?: string; release?: Release; message?: string } {
  const deluxe = s.releases.find((r) => r.id === deluxeReleaseId);
  if (!deluxe) return { ok: false, error: '找不到该豪华版' };
  if (deluxe.editionType !== 'deluxe' || deluxe.category === 'dvd') return { ok: false, error: '只有豪华版（Deluxe）可以衍生混音单曲' };
  if (!deluxe.launched) return { ok: false, error: '豪华版尚未正式发行，发行后才能从中衍生混音单曲' };
  if (s.date.year < 1978) return { ok: false, error: '混音单曲（12 寸 Maxi / Club Mix）从 1978 年前后才开始流行，当前年份尚早' };
  const project = findProjectById(s, deluxe.projectId);
  const artist = findArtistById(s, deluxe.artistId);
  if (!project || !artist) return { ok: false, error: '找不到原企划或艺人' };
  const bonus = deluxe.bonusTracks ?? [];
  const used = deluxe.deluxeRemixSingles ?? [];
  const maxN = Math.max(1, bonus.length);
  const usedIdx = deluxe.deluxeRemixIndexes ?? used.map((_, i) => i);
  if (usedIdx.length >= maxN) return { ok: false, error: '这张豪华版的曲目已经全部衍生过混音单曲了' };
  let idx = 0;
  if (bonusIndex != null && bonusIndex >= 0 && bonusIndex < bonus.length) {
    if (usedIdx.includes(bonusIndex)) return { ok: false, error: '这首附加曲目已经衍生过混音单曲了' };
    idx = bonusIndex;
  } else {
    idx = Array.from({ length: maxN }, (_, i) => i).find((i) => !usedIdx.includes(i)) ?? 0;
  }
  const bonusTrack = bonus[idx];
  const srcTrack = bonusTrack ? project.tracks.find((t) => t.title === bonusTrack.title) : project.tracks[idx % Math.max(1, project.tracks.length)];
  const sourceTitle = bonusTrack?.title ?? srcTrack?.title ?? project.tracks[0]?.title ?? deluxe.title;
  const baseQ = srcTrack?.quality ?? 72;
  const baseH = srcTrack?.hook ?? 72;
  const dj = DJ_COLLABS[(s.date.absWeek + idx + sourceTitle.length) % DJ_COLLABS.length];
  const style = dj.styles[(idx + s.date.absWeek + sourceTitle.length) % dj.styles.length];
  const scale = dollarScale(s.date.year);
  const cost = Math.round((djFee(s, dj) + 12000 * scale) / 50) * 50;
  if (s.label.cash < cost) return { ok: false, error: `现金不足：制作混音单曲需要 $${cost.toLocaleString()}` };
  const djMatch = genreAffinity(dj.genres ?? [], deluxe.genre) >= 0.5 || genreAffinity(dj.genres ?? [], project.genre) >= 0.5;
  const q = Math.round(clamp(baseQ * 0.84 + dj.skill * 2.2 * (djMatch ? 1.15 : 0.7) + rng.range(-3, 4), 20, 98));
  const h = Math.round(clamp(baseH * 0.84 + dj.skill * 1.7 * (djMatch ? 1.12 : 0.75) + rng.range(-2, 4), 20, 98));
  s.label.cash -= cost; s.label.totalCosts += cost;
  const title = `${sourceTitle} (${dj.name} ${style})`;
  const track: Track = {
    id: `tk${s.seq++}`, title, trackNo: 1, quality: q, hook: h,
    durationSec: Math.round((bonusTrack?.durationSec ?? srcTrack?.durationSec ?? 210) * (style.includes('Extended') || style.includes('12"') || style.includes('Club') ? rng.range(1.25, 1.55) : rng.range(0.9, 1.1))),
    note: `🎛️ 豪华版《${deluxe.title}》衍生混音单曲：由 ${dj.name}（${dj.title}）操刀 ${style}，重混自《${sourceTitle}》${djMatch ? '' : '（DJ 非擅长曲风）'}。`,
    genre: deluxe.genre, producerId: s.producers[0]?.id ?? '', producerName: dj.name, spark: '豪华版混音单曲', sparkTier: 0,
    sparkNote: `豪华版附加曲目的独立混音版本：${style}，${dj.name} 招牌律动。`, isRemixVersion: true, remixStyle: style, addedAbsWeek: s.date.absWeek,
  };
  const newProj: Project = {
    id: `pr${s.seq++}`, artistId: artist.id, title, type: 'single', genre: deluxe.genre, theme: '',
    cover: { ...deluxe.cover, palette: (deluxe.cover.palette + 4) % 16 }, status: 'finished',
    createdAbsWeek: s.date.absWeek, createdYear: s.date.year, weeksTotal: 0, weeksLeft: 0, progress: 100,
    producerId: s.producers[0]?.id ?? '', studioTier: 0, ghostWriter: false, approach: 'standard',
    explicitPlan: deluxe.explicitLevel ?? 'clean', cohesion: undefined, funnel: 0, weeklyCost: 0, totalCost: cost, energyDrain: 0,
    notes: [{ absWeek: s.date.absWeek, year: s.date.year, week: s.date.week, text: `🎛️ 从豪华版《${deluxe.title}》的《${sourceTitle}》衍生出混音单曲《${title}》（${dj.name} ${style}，制作费 $${cost.toLocaleString()}）。` }],
    trackCount: 1, tracks: [track], finishedAbsWeek: s.date.absWeek, mastered: true, preHype: 8,
    autoRelease: false, preSinglesReleased: 0, tempoLabel: '', moodLabel: '',
  };
  s.projects.push(newProj);
  const year = s.date.year;
  const salesPlan: SalesPlan = cfg.salesPlan ?? 'wide';
  const onSale = salesPlan === 'wide';
  const formats = cfg.formats ?? defaultFormats(s, 'single', year);
  const rel = baseRelease(s, 'single', {
    artistId: artist.id, projectId: newProj.id, trackIds: [track.id], title, genre: deluxe.genre,
    formats, prices: cfg.prices ?? defaultPricesForFormats(formats, year, 1), streaming: streamingAvailable(year) && (cfg.streaming ?? streamingAvailable(year)), salesPlan, onSale,
    limited: salesPlan === 'wide' ? !!cfg.limited : false,
    cover: cfg.cover ?? newProj.cover, isHoliday: false, singleRole: 'standalone', certMult: 1,
    explicitLevel: normalizeExplicitLevel(cfg.explicitLevel ?? deluxe.explicitLevel, year), overseasRegions: cfg.overseasRegions ?? deluxe.overseasRegions,
    distChannels: cfg.distChannels, webStore: cfg.webStore, signedEdition: cfg.signedEdition, limitedEdition: cfg.limitedEdition,
    campaign: { auto: cfg.campaignAuto ?? true, levels: cfg.campaignLevels ?? {} },
  });
  rel.heat = clamp(rel.heat + 8, 0, 100);
  rel.radioMomentum = clamp(rel.radioMomentum + 0.12, 0, 1.25);
  rel.viralBoost = { weeksLeft: 3, streamMult: 1.18, heatBoost: 3, label: '豪华版混音单曲' };
  rel.salesBoost = { weeksLeft: 2, mult: 1.08, label: '豪华版混音单曲' };
  track.singleReleaseId = rel.id;
  newProj.releaseId = rel.id;
  deluxe.deluxeRemixSingles = [...used, rel.id];
  deluxe.deluxeRemixIndexes = [...usedIdx, idx];
  s.releases.push(rel);
  return { ok: true, release: rel, message: `已从豪华版《${deluxe.title}》衍生混音单曲《${title}》（${dj.name} ${style}，花费 $${cost.toLocaleString()}），定档下周发行` };
}

/* ------------------------------- 精选集 / 厂牌合集 ------------------------------- */

export interface CompilationTrackChoice {
  projectId: string;
  trackId: string;
  title: string;
  artistId: string;
  artistName: string;
  quality: number;
  hook: number;
  durationSec: number;
  peak?: number | null;
  genre?: GenreId;
  fromVault?: boolean; // 来自艺人曲库（未采用歌曲）
}

export function releasedTracksForArtist(s: GameState, artistId: string): CompilationTrackChoice[] {
  const out: CompilationTrackChoice[] = [];
  for (const p of s.projects) {
    if (p.artistId !== artistId) continue;
    const released = s.releases.some((r) => r.projectId === p.id && r.launched && !r.editionType);
    if (!released) continue;
    const artist = findArtistById(s, artistId);
    for (const t of p.tracks) {
      const singleRel = s.releases.find((r) => r.kind === 'single' && r.projectId === p.id && r.trackIds[0] === t.id);
      out.push({ projectId: p.id, trackId: t.id, title: t.title, artistId, artistName: artist?.name ?? '', quality: t.quality, hook: t.hook, durationSec: t.durationSec, peak: singleRel?.peakSingle ?? null });
    }
  }
  return out;
}

export function vaultTracksForArtist(s: GameState, artistId: string): CompilationTrackChoice[] {
  const artist = findArtistById(s, artistId);
  return (s.songVault ?? []).filter((v) => v.artistId === artistId).map((v) => ({
    projectId: 'vault', trackId: v.id, title: v.title, artistId, artistName: artist?.name ?? '',
    quality: v.quality, hook: v.hook, durationSec: v.durationSec, peak: null, genre: v.genre, fromVault: true,
  }));
}

/** r83：可发行精选集的艺人——现役非经纪约艺人 + 离队但母带仍归公司的艺人（旧版 UI 漏列 alumni 导致离队后发不了精选） */
export function greatestHitsEligibleArtists(s: GameState): Artist[] {
  const current = s.artists.filter((a) => a.contract.type !== 'management');
  const alumni = (s.alumni ?? []).filter((a) => a.leftAbsWeek != null && a.mastersWithCompany);
  return [...current, ...alumni];
}

export function canCreateGreatestHits(s: GameState, artistId: string): { ok: boolean; reason?: string; cost?: number; tracks?: CompilationTrackChoice[] } {
  // r57：离队艺人的已发行作品母带若仍归公司（全约 / 唱片约），公司照常可以制作精选集；母带归艺人的离队艺人则不行
  const artist = findArtistById(s, artistId);
  if (!artist) return { ok: false, reason: '找不到艺人' };
  if (artist.leftAbsWeek != null) {
    if (!artist.mastersWithCompany) return { ok: false, reason: '该艺人已离队且母带归艺人所有，公司无权再用其作品制作精选集' };
  } else if (artist.contract.type === 'management') return { ok: false, reason: '经纪约艺人没有唱片发行权' };
  // 精选集曲目池按歌名去重：旧存档里不同企划可能随机出同名曲目（或曲库曲与已发曲同名），精选集不应出现两首同名歌
  const rawPool = [...releasedTracksForArtist(s, artistId), ...vaultTracksForArtist(s, artistId)];
  const byTitle = new Map<string, CompilationTrackChoice>();
  for (const t of rawPool) {
    const key = t.title.trim().toLowerCase();
    const prev = byTitle.get(key);
    if (!prev) { byTitle.set(key, t); continue; }
    // 同名时保留更有代表性的一首：上过榜（peak 更高）优先，其次已发行（非曲库）优先，再次质量更高
    const prevScore = (prev.peak != null ? 1000 - prev.peak : 0) + (prev.fromVault ? 0 : 50) + prev.quality * 0.01;
    const curScore = (t.peak != null ? 1000 - t.peak : 0) + (t.fromVault ? 0 : 50) + t.quality * 0.01;
    if (curScore > prevScore) byTitle.set(key, t);
  }
  const tracks = Array.from(byTitle.values());
  if (tracks.length < 8) return { ok: false, reason: `已发行与曲库可用曲目不足 8 首（目前 ${tracks.length} 首），还不能出精选集` };
  const last = s.releases.find((r) => r.artistId === artistId && r.compilation?.kind === 'greatest');
  if (last && s.date.absWeek - last.releaseAbsWeek < 260) return { ok: false, reason: `距离上一张精选集《${last.title}》不足 5 年（还需 ${Math.ceil((260 - (s.date.absWeek - last.releaseAbsWeek)) / 52)} 年）` };
  const scale = dollarScale(s.date.year);
  return { ok: true, cost: Math.round((60000 + tracks.length * 450) * scale / 500) * 500, tracks };
}

export function canCreateLabelComp(s: GameState): { ok: boolean; reason?: string; cost?: number; tracks?: CompilationTrackChoice[] } {
  // r100.9：厂牌合集也可以收录「已离队、但母带仍归公司」的旧部（与 greatestHitsEligibleArtists 同口径）
  const roster = greatestHitsEligibleArtists(s);
  const withTracks = roster.filter((a) => (a.contract?.type ?? 'full360') !== 'management' && (releasedTracksForArtist(s, a.id).length + vaultTracksForArtist(s, a.id).length) > 0);
  if (withTracks.length < 2) return { ok: false, reason: '至少需要 2 位有已发行作品或曲库曲目的旗下艺人（含已离队、母带仍归公司的旧部）' };
  const last = s.releases.find((r) => r.compilation?.kind === 'label');
  const lastArtist = last ? findArtistById(s, last.artistId) : undefined;
  if (last && s.date.absWeek - last.releaseAbsWeek < 104) return { ok: false, reason: `厂牌合集每两年最多发行一张（距离上一张《${last.title}》还需 ${Math.ceil((104 - (s.date.absWeek - last.releaseAbsWeek)) / 52 * 12)} 个月）` };
  void lastArtist;
  const allRaw: CompilationTrackChoice[] = [];
  for (const a of withTracks) allRaw.push(...releasedTracksForArtist(s, a.id), ...vaultTracksForArtist(s, a.id));
  // 厂牌合集：同一艺人的同名曲只保留一首（避免旧存档随机同名曲重复出现在合辑池）
  const seenKey = new Set<string>();
  const all: CompilationTrackChoice[] = [];
  for (const t of allRaw) {
    const key = `${t.artistId}:${t.title.trim().toLowerCase()}`;
    if (seenKey.has(key)) continue;
    seenKey.add(key); all.push(t);
  }
  const scale = dollarScale(s.date.year);
  return { ok: true, cost: Math.round(55000 * scale / 500) * 500, tracks: all };
}

export function createCompilationRelease(
  s: GameState, rng: Rng,
  params: { kind: 'greatest' | 'label'; artistId?: string; picks: { projectId: string; trackId: string }[]; title?: string; cover?: CoverArt; cfg?: ReleaseConfig },
): { ok: boolean; error?: string; release?: Release } {
  const cfg = params.cfg ?? {};
  const picks = params.picks;
  if (!picks.length) return { ok: false, error: '请至少选择一首曲目' };
  let info: CompilationInfo;
  let artistId = params.artistId ?? '';
  let genre: GenreId = 'pop';
  let cost = 0;
  if (params.kind === 'greatest') {
    const chk = canCreateGreatestHits(s, params.artistId ?? '');
    if (!chk.ok) return { ok: false, error: chk.reason };
    if (picks.length < 8) return { ok: false, error: '精选集至少挑选 8 首曲目' };
    if (picks.length > 36) return { ok: false, error: '精选集最多 36 首曲目（3CD 套装）' };
    cost = chk.cost ?? 0;
    const pool = chk.tracks ?? [];
    const sel = picks.map((p) => pool.find((t) => t.projectId === p.projectId && t.trackId === p.trackId)).filter(Boolean) as CompilationTrackChoice[];
    const artist = findArtistById(s, artistId)!;
    const origGenre = sel[0]?.genre ?? s.projects.find((p) => p.id === picks[0].projectId)?.genre ?? artist.genre;
    genre = origGenre;
    info = {
      kind: 'greatest', artistIds: [artist.id], artistNames: [artist.name], trackTitles: sel.map((t) => t.title),
      avgQuality: clamp(round(sel.reduce((t, x) => t + x.quality, 0) / sel.length + 3), 10, 99),
      avgHook: clamp(round(sel.reduce((t, x) => t + x.hook, 0) / sel.length + 2), 10, 99),
      hitCount: sel.filter((t) => t.peak != null && t.peak <= 40).length,
    };
    // 多碟门槛：12 首以下 1CD；13–24 首至少 2CD；25–36 首至少 3CD（同时看总时长）
    const cds = sel.length > 24 ? 3 : sel.length > 12 ? 2 : 1;
    const dur = sel.reduce((t, x) => t + x.durationSec, 0);
    // 重新定价基础（按多碟计算）
    const title = params.title?.trim() || `${artist.name} 精选辑`;
    if (s.label.cash < cost) return { ok: false, error: `现金不足：需要 $${cost.toLocaleString()}` };
    s.label.cash -= cost; s.label.totalCosts += cost;
    const certMult = Math.max(discTierForDuration(dur), cds);
    const year = s.date.year;
    const formats = cfg.formats ?? defaultFormats(s, 'album', year);
    const prices = cfg.prices ?? defaultPricesForFormats(formats, year, certMult);
    const rel = baseRelease(s, 'album', {
      artistId, projectId: '', trackIds: [], title, genre, formats, prices, streaming: streamingAvailable(year) && (cfg.streaming ?? true), onSale: true, salesPlan: 'wide',
      cover: params.cover ?? randomCover(rng), compilation: info, certMult, totalDurationSec: dur, isHoliday: false,
      explicitLevel: normalizeExplicitLevel(cfg.explicitLevel, year), distChannels: cfg.distChannels, overseasRegions: cfg.overseasRegions,
      webStore: cfg.webStore, signedEdition: cfg.signedEdition, limitedEdition: cfg.limitedEdition,
      campaign: { auto: cfg.campaignAuto ?? true, levels: cfg.campaignLevels ?? {} },
      releaseAbsWeek: s.date.absWeek, releaseYear: year,
    });
    applyPressingPlan(s, rel, cfg);
    s.releases.push(rel);
    return { ok: true, release: rel };
  }
  // 厂牌合集
  const chk = canCreateLabelComp(s);
  if (!chk.ok) return { ok: false, error: chk.reason };
  if (picks.length < 6) return { ok: false, error: '厂牌合集至少收录 6 首曲目' };
  if (picks.length > 24) return { ok: false, error: '厂牌合集最多收录 24 首曲目' };
  cost = chk.cost ?? 0;
  const pool = chk.tracks ?? [];
  const sel = picks.map((p) => pool.find((t) => t.projectId === p.projectId && t.trackId === p.trackId)).filter(Boolean) as CompilationTrackChoice[];
  if (!sel.length) return { ok: false, error: '所选曲目无效' };
  const artistIds = Array.from(new Set(sel.map((t) => t.artistId)));
  if (artistIds.length < 2) return { ok: false, error: '厂牌合集需要至少 2 位不同艺人的曲目' };
  const names = artistIds.map((id) => findArtistById(s, id)?.name ?? '').filter(Boolean);
  genre = sel[0]?.genre ?? s.projects.find((p) => p.id === picks[0].projectId)?.genre ?? 'pop';
  info = {
    kind: 'label', artistIds, artistNames: names, trackTitles: sel.map((t) => t.title),
    avgQuality: clamp(round(sel.reduce((t, x) => t + x.quality, 0) / sel.length + 1), 10, 99),
    avgHook: clamp(round(sel.reduce((t, x) => t + x.hook, 0) / sel.length + 2), 10, 99),
    hitCount: sel.filter((t) => t.peak != null && t.peak <= 40).length,
  };
  if (s.label.cash < cost) return { ok: false, error: `现金不足：需要 $${cost.toLocaleString()}` };
  s.label.cash -= cost; s.label.totalCosts += cost;
  const cds = sel.length > 12 ? 2 : 1;
  const dur = sel.reduce((t, x) => t + x.durationSec, 0);
  const certMult = Math.max(discTierForDuration(dur), cds);
  const year = s.date.year;
  const title = params.title?.trim() || `${s.label.name} 年度精选合辑`;
  const formats = cfg.formats ?? defaultFormats(s, 'album', year);
  const prices = cfg.prices ?? defaultPricesForFormats(formats, year, certMult);
  const rel = baseRelease(s, 'album', {
    artistId: artistIds[0], projectId: '', trackIds: [], title, genre, formats, prices, streaming: streamingAvailable(year) && (cfg.streaming ?? true), onSale: true, salesPlan: 'wide',
    cover: params.cover ?? randomCover(rng), compilation: info, certMult, totalDurationSec: dur, isHoliday: false,
    explicitLevel: normalizeExplicitLevel(cfg.explicitLevel, year), distChannels: cfg.distChannels, overseasRegions: cfg.overseasRegions,
    webStore: cfg.webStore, signedEdition: cfg.signedEdition, limitedEdition: cfg.limitedEdition,
    campaign: { auto: cfg.campaignAuto ?? true, levels: cfg.campaignLevels ?? {} },
  });
  applyPressingPlan(s, rel, cfg);
  s.releases.push(rel);
  return { ok: true, release: rel };
}

/** r50：取消已定档但尚未正式上线的发行企划（撤回未上线方案；已投入的录制/制作费不退回；已正式上线不可取消） */
export function cancelScheduledRelease(s: GameState, releaseId: string): { ok: boolean; error?: string; message?: string } {
  const rel = s.releases.find((r) => r.id === releaseId);
  if (!rel) return { ok: false, error: '找不到该发行企划（可能已取消）' };
  if (rel.launched) return { ok: false, error: '作品已经正式发行：不能取消定档（定价与版本配置已锁定）' };
  const proj = rel.projectId ? s.projects.find((p) => p.id === rel.projectId) : undefined;
  const relIds = new Set<string>([rel.id]);
  // 取消整张专辑/EP 的发行方案时，一并撤回该企划尚未上线的先行曲/后续曲方案
  const isPrimaryAlbumPlan = rel.kind === 'album' && !rel.editionType && !rel.compilation && rel.category !== 'dvd' && !!proj && proj.releaseId === rel.id;
  if (isPrimaryAlbumPlan && proj) {
    for (const r of s.releases) {
      if (r.id !== rel.id && !r.launched && r.projectId === proj.id && r.kind === 'single') relIds.add(r.id);
    }
  }
  // 豪华版衍生混音单曲：记录其在原豪华版附加曲目中的占用序号，取消后释放该附加曲目以便重新企划
  let deluxeCleanup: { orig: Release; slot: number } | null = null;
  if (rel.kind === 'single' && rel.singleRole === 'standalone') {
    for (const d of s.releases) {
      if (d.deluxeRemixSingles?.includes(rel.id)) {
        deluxeCleanup = { orig: d, slot: d.deluxeRemixSingles.indexOf(rel.id) };
        break;
      }
    }
  }
  const removed = s.releases.filter((r) => relIds.has(r.id));
  s.releases = s.releases.filter((r) => !relIds.has(r.id));
  // 解除曲目 singleReleaseId / 企划发行状态 / 先行曲计数
  for (const x of s.projects) {
    for (const t of x.tracks) if (t.singleReleaseId && relIds.has(t.singleReleaseId)) delete t.singleReleaseId;
  }
  for (const r of removed) {
    const p = r.projectId ? s.projects.find((x) => x.id === r.projectId) : undefined;
    if (!p) continue;
    if (r.kind === 'single') {
      if (p.releaseId === r.id) p.releaseId = undefined;
      if (p.type === 'single') {
        if (p.status === 'released') p.status = 'finished';
      } else if (r.singleRole === 'pre') {
        p.preSinglesReleased = Math.max(0, (p.preSinglesReleased ?? 0) - 1);
      }
    } else if (r.kind === 'album' && !r.editionType && r.category !== 'dvd' && p.releaseId === r.id) {
      p.releaseId = undefined;
      if (p.status === 'released') p.status = 'finished';
    }
  }
  if (deluxeCleanup) {
    const d = deluxeCleanup.orig;
    d.deluxeRemixSingles = (d.deluxeRemixSingles ?? []).filter((x) => x !== rel.id);
    if (d.deluxeRemixIndexes && deluxeCleanup.slot >= 0) d.deluxeRemixIndexes = d.deluxeRemixIndexes.filter((_, i) => i !== deluxeCleanup.slot);
  }
  if (rel.category === 'dvd' && rel.dvdInfo?.tourId) {
    const t = s.tours.find((x) => x.id === rel.dvdInfo!.tourId);
    if (t) t.dvdReleased = false;
  }
  const kindLabel = rel.kind === 'single'
    ? (rel.singleRole === 'pre' ? '先行单曲' : rel.singleRole === 'promo' ? '后续打单曲' : '单曲')
    : rel.editionType ? rel.editionLabel : rel.compilation ? (rel.compilation.kind === 'greatest' ? '精选集' : '厂牌合辑')
      : rel.category === 'dvd' ? (rel.dvdInfo ? '巡演现场 DVD' : '影像作品') : rel.category === 'remix' ? '混音专辑' : proj?.type === 'ep' ? 'EP' : '专辑';
  const rolledProjects = removed.filter((r) => r.projectId && s.projects.some((p) => p.id === r.projectId)).length;
  return { ok: true, message: `已取消已定档${kindLabel}《${rel.title}》的发行方案（尚未上线，方案已撤回${rolledProjects > 0 ? '，企划回到待发行状态可重新筹备' : ''}；已投入费用不退回）。` };
}

/* ------------------------------- 发行启动 ------------------------------- */

export interface WeekCtx {
  s: GameState;
  rng: Rng;
  year: number;
  week: number;
  absWeek: number;
  scale: number;
  world: WorldAgg;
  report: FinanceReport;
  financeDisc: number;
  promoStaffDiscount: number;
}

export function singleChartEligible(release: Release, year: number, week?: number): boolean {
  if (release.ai && !aiChartEligible(release.ai, year)) return false;
  if (release.kind !== 'single') return true;
  // r65：Billboard 自 1998-12-05（1998 年第 49 周）起允许无商业单曲的电台/专辑曲目进榜（airplay-only / album cuts）
  if (year <= 1997) return !!release.onSale;
  if (year === 1998) return (week ?? 52) >= 49 ? true : !!release.onSale;
  return true;
}

/** 计算单曲当前的一周预估指标（供预测与正式结算复用；不修改 release 状态） */
export interface SingleWeekInputs {
  units: number;
  streamsPaid: number;
  streamsAd: number;
  streamsProgrammed: number;
  streamsVideo: number;
  streamsTotal: number;
  streamsWeighted: number;
  airplay: number;
  jukebox: number;
}

export function releaseExtraDuration(release: Release): number {
  return (release.bonusTracks ?? []).reduce((t, b) => t + b.durationSec, 0);
}

function fmtNum(n: number): string {
  return Math.round(n).toLocaleString('en-US');
}


/** 价位助手：读取玩家自定价格（r71：钳制在建议价 0.5×–2× 的合理区间内） */
export function actualPrice(release: Release, fmt: FormatId, suggested: number): number {
  const p = (release.prices as Record<string, number> | undefined)?.[fmt];
  return p && p > 0 ? clampPriceToBand(p, suggested) : suggested;
}

/** 官网 D2C / 签名版 / 限量编号版对销量的乘数（依赖死忠盘与粉圈口碑；全部真实计入榜单与认证） */
export function webEditionMultiplier(artist: Artist, release: Release): number {
  if (!release.webStore && !release.signedEdition && !release.limitedEdition) return 1;
  const dieRatio = clamp((artist.diehardFans ?? 0) / Math.max(1, artist.fans), 0.03, 0.95);
  const dieF = 0.42 + 0.9 * clamp(dieRatio / 0.25, 0.35, 1.75) * clamp((artist.fandomRep ?? 55) / 60, 0.45, 1.3);
  let m = 1;
  if (release.signedEdition) m *= 1 + 0.16 * dieF;
  if (release.limitedEdition) m *= 1 + 0.2 * dieF * (release.formats?.includes('vinylLP') ? 1.12 : 1);
  if (release.webStore) m *= 1.06 + 0.05 * dieF;
  return clamp(m, 1, 1.8);
}

function statusFactorInline(artist: Artist): number {
  switch (artist.statusId) {
    case 'legend': return 1.08;
    case 'icon': return 1.06;
    case 'superstar': return 1.05;
    case 'breakout': return 1.03;
    case 'small': return 1.0;
    case 'promising': return 0.99;
    case 'past': return 0.86;
    default: return 0.95;
  }
}

const RINGTONE_FIT_LOCAL: Record<GenreId, number> = {
  hiphop: 1.32, rnb: 1.28, pop: 1.2, edm: 1.12, latin: 1.1, country: 0.98, rock: 0.9, soul: 1.0, funk: 1.0, synthpop: 1.02,
  disco: 0.86, punk: 0.82, reggae: 0.9, folk: 0.62, jazz: 0.55, metal: 0.68, grunge: 0.7,
  blues: 0.7, gospel: 0.95, classical: 0.35, swing: 0.5, rockabilly: 0.8, altrock: 0.88, indie: 0.9, emo: 1.05,
  bluegrass: 0.5, americana: 0.85, smoothjazz: 0.7, house: 1.05, kpop: 1.3, jpop: 1.18, reggaeton: 1.22, citypop: 0.95, trap: 1.28,
  dancepop: 1.24, teenpop: 1.26, electropop: 1.12, poprock: 0.92, adultpop: 0.9, altpop: 0.95,
  classicrock: 0.82, hardrock: 0.78, glammetal: 0.72, poppunk: 1.02, postgrunge: 0.82,
  contemporaryrnb: 1.3, newjackswing: 1.18, neosoul: 0.9, altrnb: 1.08,
  boombap: 1.08, gangstarap: 1.05, crunk: 1.3, drill: 1.22, poprap: 1.3,
  classiccountry: 0.92, neotraditional: 0.95, brocountry: 1.04, outlawcountry: 0.78, countrypop: 1.08,
  latinpop: 1.18, eurodance: 1.16, trance: 1.04, dubstep: 1.0, tropicalhouse: 1.08,
};

/** 彩铃 / 铃声下载收入（2003–2008 单曲额外收入流，不计入 Hot 100 点数） */
function calcRingtoneRevenue(artist: Artist, release: Release, hook: number, appealIdx: number, heatIdx: number, year: number, rng: Rng): { units: number; revenue: number } {
  if (release.kind !== 'single' || year < 2003 || year > 2008) return { units: 0, revenue: 0 };
  const scale = dollarScale(year);
  const fameIdx = 0.16 + 0.84 * Math.pow(clamp(artist.fame, 0, 100) / 100, 0.9);
  const fit = RINGTONE_FIT_LOCAL[release.genre] ?? 1;
  const units = Math.max(0, 9000 * Math.pow(fameIdx, 1.0) * fit * Math.pow(hook / 65, 1.6) * Math.pow(appealIdx, 1.1) * heatIdx * (0.8 + (year - 2003) * 0.06) * rng.range(0.8, 1.2));
  const revenue = units * 1.35 * clamp(scale / 0.95, 0.8, 1.25);
  return { units, revenue };
}

/** 结算一张发行品的某一周（会写入 history、更新累计数据、计入 report） */
/** r60：同企划单曲对专辑本周销量的引流明细（榜单名次 / 热度 / 电台越强、越近期，带动越大；打单的最终目的是促进专辑销量）。
 *  返回可直接展示给玩家的分项贡献，避免「打单与专辑」成为黑箱。 */
export interface AlbumPromoItem {
  releaseId: string; title: string; role: 'pre' | 'promo' | 'single'; pos: number | null; heat: number; ageWeeks: number;
  score: number;          // 0–1 综合引流分
  contributionPct: number; // 对专辑本周销量的加成百分比（如 18 表示 +18%）
}
export function albumSinglePromoLiftDetail(s: GameState, album: Release, absWeek: number): { totalPct: number; streamPct: number; items: AlbumPromoItem[] } {
  if (!album.projectId) return { totalPct: 0, streamPct: 0, items: [] };
  const raw: { r: Release; score: number; age: number }[] = [];
  for (const r of s.releases) {
    if (r.kind !== 'single' || !r.launched || r.projectId !== album.projectId || r.promotional) continue;
    if (album.editionType && r.releaseAbsWeek > album.releaseAbsWeek) continue;
    const age = absWeek - r.releaseAbsWeek;
    if (age < 0 || age > 60) continue;
    const pos = r.lastSinglePos;
    const posScore = pos == null ? 0 : pos === 1 ? 1 : pos <= 5 ? 0.86 : pos <= 10 ? 0.72 : pos <= 20 ? 0.56 : pos <= 40 ? 0.38 : pos <= 75 ? 0.22 : 0.1;
    const heatScore = clamp(r.heat / 100, 0, 1) * 0.42;
    const airScore = clamp((r.metrics.airplay ?? 0) / 45, 0, 1) * 0.24;
    const recency = Math.exp(-age / 26);
    const score = clamp(Math.max(posScore, heatScore + airScore) * recency, 0, 1);
    if (score > 0.02) raw.push({ r, score, age });
  }
  if (raw.length === 0) return { totalPct: 0, streamPct: 0, items: [] };
  raw.sort((a, b) => b.score - a.score);
  const weights = [0.30, 0.13, 0.07, 0.04];
  const items: AlbumPromoItem[] = [];
  let rawTotal = 0;
  for (let i = 0; i < raw.length && i < 4; i++) {
    const { r, score, age } = raw[i];
    if (i > 0 && score <= 0.02) continue;
    const contrib = score * weights[i];
    rawTotal += contrib;
    items.push({
      releaseId: r.id, title: r.title, role: r.singleRole === 'pre' ? 'pre' : r.singleRole === 'promo' ? 'promo' : 'single',
      pos: r.lastSinglePos, heat: Math.round(r.heat), ageWeeks: Math.max(0, age), score: Math.round(score * 1000) / 1000,
      contributionPct: Math.round(contrib * 1000) / 10,
    });
  }
  // r100.9：上限从 0.48 降到 0.30 —— 「一专多冠 ≠ 专辑大卖」（Katy Perry《Teenage Dream》6 首冠单，专辑美国首周仅 19.2 万、累计约 300 万）；
// 专辑卖多少要靠专辑自身的质量/口碑/基本盘，几张爆单只是引流，不能把专辑从平庸抬成神专。
const total = clamp(rawTotal, 0, 0.30);
  // 达到 48% 上限时按比例缩放分项，保证「分项之和 = 总加成」
  const scale = rawTotal > 0 && total < rawTotal ? total / rawTotal : 1;
  for (const it of items) it.contributionPct = Math.round(it.contributionPct * scale * 10) / 10;
  const totalPct = Math.round(total * 1000) / 10;
  return { totalPct, streamPct: Math.round(total * 0.5 * 1000) / 10, items };
}

/** 同企划单曲对专辑本周销量的引流（0–0.48 比例）；保留旧函数名给内部热路径使用 */
export function albumSinglePromoLift(s: GameState, album: Release, absWeek: number): number {
  return albumSinglePromoLiftDetail(s, album, absWeek).totalPct / 100;
}

/** r91：同企划单曲为专辑「维持热度」的逐周明细——打单不只是卖专辑，也是在给专辑续热度。
 *  单曲在榜 / 热度高 / 电台强时每周为专辑补热（单曲越红补得越多）；单曲退热或停打后补热自然减小，专辑热度随之回落。
 *  装备与先行曲 / 后续打单曲 / 同企划单曲均可计入；合计上限 +11 热度/周。 */
export interface AlbumHeatSupportItem {
  releaseId: string; title: string; role: 'pre' | 'promo' | 'single'; pos: number | null; heat: number; ageWeeks: number;
  strength: number;      // 0–1 当周单曲强度（名次 / 热度 / 电台）
  contribution: number;  // 每周为专辑补充的热度点数
}
export function albumSingleHeatSupportDetail(s: GameState, album: Release, absWeek: number): { total: number; items: AlbumHeatSupportItem[] } {
  if (!album.projectId || album.editionType || album.compilation || album.category === 'dvd') return { total: 0, items: [] };
  const raw: { r: Release; strength: number; recency: number; age: number; score: number }[] = [];
  for (const r of s.releases) {
    if (r.kind !== 'single' || !r.launched || r.editionType || r.soldCatalog || r.promotional) continue;
    if (r.projectId !== album.projectId || r.id === album.id) continue;
    const age = absWeek - r.releaseAbsWeek;
    if (age < 0 || age > 78) continue;
    const pos = r.lastSinglePos;
    const posScore = pos == null ? 0 : pos === 1 ? 1 : pos <= 5 ? 0.88 : pos <= 10 ? 0.74 : pos <= 20 ? 0.56 : pos <= 40 ? 0.36 : pos <= 100 ? 0.16 : 0;
    const heatScore = clamp((r.heat ?? 0) / 100, 0, 1) * 0.86;
    const airScore = clamp((r.metrics?.airplay ?? 0) / 45, 0, 1) * 0.24;
    const strength = clamp(Math.max(posScore, heatScore + airScore), 0, 1);
    if (strength <= 0.04) continue;
    const recency = age <= 10 ? 1 : Math.exp(-(age - 10) / 42);
    const score = strength * recency;
    if (score <= 0.03) continue;
    raw.push({ r, strength, recency, age, score });
  }
  if (raw.length === 0) return { total: 0, items: [] };
  raw.sort((a, b) => b.score - a.score);
  const weights = [1, 0.55, 0.3, 0.15];
  const items: AlbumHeatSupportItem[] = [];
  let rawTotal = 0;
  for (let i = 0; i < raw.length && i < 4; i++) {
    const { r, strength, recency, age, score } = raw[i];
    const contribution = 6.2 * score * weights[i];
    if (contribution < 0.05) continue;
    rawTotal += contribution;
    items.push({
      releaseId: r.id, title: r.title, role: r.singleRole === 'pre' ? 'pre' : r.singleRole === 'promo' ? 'promo' : 'single',
      pos: r.lastSinglePos, heat: Math.round(r.heat ?? 0), ageWeeks: Math.max(0, age),
      strength: Math.round(strength * 1000) / 1000, contribution: Math.round(contribution * 10) / 10,
    });
  }
  const total = clamp(rawTotal, 0, 11);
  if (rawTotal > 0 && total < rawTotal) {
    const scale = total / rawTotal;
    for (const it of items) it.contribution = Math.round(it.contribution * scale * 10) / 10;
  }
  return { total, items };
}
export function albumSingleHeatSupport(s: GameState, album: Release, absWeek: number): number {
  return albumSingleHeatSupportDetail(s, album, absWeek).total;
}

/** r60：汇总某张专辑/EP 企划的「先行曲蓄水」与「后续打单曲」状态，供 UI / 预测提示使用。
 *  - preSingles：已发行的先行曲（singleRole='pre'），它们的销量/热度/榜单/电台每周累积成 funnel，并叠加 preHype；
 *  - followUps：专辑上线后打出的后续单曲（singleRole='promo'）；
 *  - firstWeekSalesBoostPct：专辑首周销量相对无先行曲的加成 = (1 + 0.5×funnel)×(1 + min(25%, preHype×0.8%)) - 1；
 *  - weekSalesBoostPct(w)：专辑第 w 周（w=0 为首周）来自 funnel 的销量加成；funnel 每周按 0.95 衰减；
 *  - 后续单曲上线当周另给专辑热度 +6、销量 3 周 ×1.12，并在活跃期按榜单/热度/电台持续引流（见 albumSinglePromoLiftDetail）。 */
export interface AlbumFunnelBreakdown {
  funnel: number; preHype: number;
  funnelLiftPct: number; preHypeLiftPct: number; firstWeekSalesBoostPct: number;
  preSingles: { releaseId: string; title: string; peak: number | null; pos: number | null; heat: number }[];
  followUps: { releaseId: string; title: string; peak: number | null; pos: number | null; heat: number }[];
}
export function albumFunnelBreakdown(s: GameState, project: Project | undefined | null): AlbumFunnelBreakdown {
  const funnel = clamp(project?.funnel ?? 0, 0, 1);
  const preHype = clamp(project?.preHype ?? 0, 0, 32);
  const preSingles = (project ? s.releases.filter((r) => r.projectId === project.id && r.kind === 'single' && r.singleRole === 'pre' && !r.promotional && r.launched && !r.editionType) : [])
    .map((r) => ({ releaseId: r.id, title: r.title, peak: r.peakSingle, pos: r.lastSinglePos, heat: Math.round(r.heat) }));
  const followUps = (project ? s.releases.filter((r) => r.projectId === project.id && r.kind === 'single' && r.singleRole === 'promo' && !r.promotional && r.launched && !r.editionType) : [])
    .map((r) => ({ releaseId: r.id, title: r.title, peak: r.peakSingle, pos: r.lastSinglePos, heat: Math.round(r.heat) }));
  const funnelLift = 0.5 * funnel;
  const preHypeLift = Math.min(0.25, preHype * 0.008);
  return {
    funnel, preHype, funnelLiftPct: Math.round(funnelLift * 1000) / 10, preHypeLiftPct: Math.round(preHypeLift * 1000) / 10,
    firstWeekSalesBoostPct: Math.round(((1 + funnelLift) * (1 + preHypeLift) - 1) * 1000) / 10,
    preSingles, followUps,
  };
}

/** r60：一张专辑的「打单联动」快照（作品页面板 / r60 测试共用）：
 *  - funnel：先行曲蓄水与预热换算的首周销量加成 + 已打先行曲 / 后续曲清单；
 *  - lastWeek：最近一次周结算实际应用的加成（来自周历史 promoLiftPct / funnelLiftPct / preHypeLiftPct）与各单曲贡献明细；
 *  - live：按当前榜单/热度/电台计算的即时同企划单曲引流明细；
 *  - cycle：当前专辑打单期新鲜度（autoFollowUps 依据它决定是否继续打单）；
 *  - salesBoost：后续单曲上线 / 特别版本等带来的短期销量加成。 */
export function albumPromoLinkSummary(s: GameState, album: Release): {
  funnel: AlbumFunnelBreakdown;
  lastWeek: { absWeek: number; year: number; week: number; promoLiftPct: number; streamLiftPct: number; funnelLiftPct: number; preHypeLiftPct: number; items: AlbumPromoItem[]; detailAvailable: boolean; heatSupport: number | null } | null;
  live: { totalPct: number; streamPct: number; items: AlbumPromoItem[] };
  liveHeat: { total: number; items: AlbumHeatSupportItem[] };
  cycle: { freshness: number; weeksIn: number; singlesReleased: number; preSingles: number } | null;
  salesBoost: { weeksLeft: number; mult: number; label: string } | null;
} {
  const project = album.projectId ? findProjectById(s, album.projectId) : undefined;
  const funnel = albumFunnelBreakdown(s, project);
  const live = albumSinglePromoLiftDetail(s, album, s.date.absWeek);
  const liveHeat = albumSingleHeatSupportDetail(s, album, s.date.absWeek);
  const hist = album.history ?? [];
  const last = hist.length ? hist[hist.length - 1] : null;
  let lastWeek: ReturnType<typeof albumPromoLinkSummary>['lastWeek'] = null;
  if (last) {
    const hasFields = last.promoLiftPct != null || last.funnelLiftPct != null || last.preHypeLiftPct != null;
    const weekAbs = last.absWeek;
    const detail = hasFields ? albumSinglePromoLiftDetail(s, album, weekAbs) : { totalPct: 0, streamPct: 0, items: [] };
    const promoLiftPct = last.promoLiftPct ?? 0;
    lastWeek = {
      absWeek: last.absWeek, year: last.year, week: last.week,
      promoLiftPct, streamLiftPct: Math.round(promoLiftPct * 0.5 * 10) / 10,
      funnelLiftPct: last.funnelLiftPct ?? 0, preHypeLiftPct: last.preHypeLiftPct ?? 0,
      items: detail.items, detailAvailable: hasFields,
      heatSupport: last.heatSupport ?? null,
    };
  }
  const artist = findArtistById(s, album.artistId);
  const cycRaw = artist?.promoCycle;
  const cycle = cycRaw && cycRaw.kind === 'album' && (cycRaw.anchorReleaseId === album.id || cycRaw.projectId === album.projectId)
    ? { freshness: Math.round(cycRaw.freshness * 10) / 10, weeksIn: cycRaw.weeksIn, singlesReleased: cycRaw.singlesReleased, preSingles: cycRaw.preSingles }
    : null;
  return {
    funnel, lastWeek, live, liveHeat, cycle,
    salesBoost: album.salesBoost ? { weeksLeft: album.salesBoost.weeksLeft, mult: album.salesBoost.mult, label: album.salesBoost.label } : null,
  };
}

/* ============================== r62：filler 后续翻红（解锁单曲发行资格） ============================== */

/** 专辑发行后的「filler 翻红（deep cut breakout）」判定：
 *  当专辑有热度 / 销量 / 流媒体 / 口碑 / 粉丝盘支撑时，尚未扶正的 raw filler 有概率被粉丝二创或短视频捧成 deep cut，
 *  质量 / 抓耳 +7–12（上限 86）并解锁单曲发行资格（每张专辑最多扶正 3 首，仅发行后 26 周内，每周最多 1 首）。
 *  返回本周翻红的曲目（没有则 null）；调用方负责发新闻 / 社区帖。 */
export function rollFillerBreakout(s: GameState, release: Release, project: Project | undefined | null, rng: Rng, metrics: WeekMetrics, artist?: Artist): Track | null {
  if (release.kind !== 'album' || release.editionType || release.compilation || release.category === 'dvd') return null;
  if (!project || project.variant === 'live' || project.variant === 'remix') return null;
  const wk = release.weeksSinceRelease;
  if (wk < 1 || wk > 26) return null;
  const raw = project.tracks.filter((t) => t.filler && !t.fillerUnlocked);
  if (raw.length === 0) return null;
  if (fillerPromotedCount(project) >= FILLER_MAX_PROMOTED_PER_ALBUM) return null;
  const art = artist ?? findArtistById(s, release.artistId);
  const reviewScore = release.review?.mediaScore ?? 60;
  const heatF = clamp(release.heat / 100, 0, 1);
  const salesF = clamp((metrics.units ?? 0) / 30000, 0, 1.4);
  const streamF = clamp((metrics.streamsTotal ?? 0) / 1_500_000, 0, 1.4);
  const fanF = clamp(Math.log10(1 + Math.max(0, art?.fans ?? 0)) / 7.2, 0, 1.2);
  const acclaimF = clamp((reviewScore - 62) / 40, 0, 0.7);
  const momentum = 0.26 * heatF + 0.22 * salesF + 0.22 * streamF + 0.16 * fanF + 0.14 * acclaimF;
  // 每周每首 raw filler 的翻红概率：冷门专辑约 1.5%–3%，热门专辑 8%–15%
  const chance = clamp(0.015 + 0.14 * momentum, 0.015, 0.15);
  // r69：逐曲按质量/抓耳加权（gem 好歌更容易被粉丝翻出成为 deep cut），而不是所有 filler 等概率
  for (const t of raw) {
    const appeal = clamp((t.quality * 0.45 + t.hook * 0.55) / 100, 0, 1);
    const perTrackChance = clamp(chance * (0.45 + 1.15 * appeal) * (t.fillerGem ? 1.15 : 1), 0.005, 0.24);
    if (!rng.chance(perTrackChance)) continue;
    const dq = rng.int(7, 12), dh = rng.int(7, 12);
    const baseQ = t.quality, baseH = t.hook;
    t.quality = clamp(baseQ + dq, 10, FILLER_QUALITY_CAP);
    t.hook = clamp(baseH + dh, 10, FILLER_HOOK_CAP);
    t.fillerUnlocked = true;
    t.fillerBreakoutAbsWeek = s.date.absWeek;
    t.note = `${t.note ? t.note + ' ' : ''}🔥 专辑发行第 ${wk} 周翻红：被粉丝二创与流媒体捧成 deep cut（质 +${t.quality - baseQ} / 钩 +${t.hook - baseH}），已解锁单曲发行资格。`;
    project.cohesion = clamp(Math.round((project.cohesion ?? 75) + 1), 35, 97);
    release.heat = clamp(release.heat + 3, 0, 100);
    if (art) art.buzz = clamp((art.buzz ?? 20) + 2, 0, 100);
    news(s, `🔥 filler 翻红：《${t.title}》从专辑 deep cut 变粉丝心头好`, 'good',
      `《${release.title}》发行第 ${wk} 周，原本只是量产 filler 的《${t.title}》因专辑热度、粉丝二创与流媒体传播意外翻红：质量 +${t.quality - baseQ} / 抓耳 +${t.hook - baseH}（上限 ${FILLER_QUALITY_CAP}/${FILLER_HOOK_CAP}），已解锁单曲发行资格——现在可以在专辑页把 TA 作为后续单曲推出（本专已扶正 ${fillerPromotedCount(project)}/${FILLER_MAX_PROMOTED_PER_ALBUM} 首）。`, 'player', '🔥');
    return t;
  }
  return null;
}

/** 公司历史累计销量（全球口径，含海外各地区销量）：取 label.totalUnits 与全部作品「美国累计 + 海外各地区累计」之和的较大值。
 *  兼容旧存档（此前 label.totalUnits 未累加 / 海外 regionCumUnits 缺失）；全程 Number.isFinite 守卫防 NaN 永久锁死制造升级。 */
export function companyLifetimeUnits(s: GameState): number {
  let sum = 0;
  for (const r of s.releases ?? []) {
    const us = Number.isFinite(r.totalUnits) ? (r.totalUnits as number) : 0;
    let overseas = 0;
    if (r.regionCumUnits) for (const v of Object.values(r.regionCumUnits)) if (Number.isFinite(v)) overseas += v;
    sum += us + overseas;
  }
  const lv = Number.isFinite(s.label?.totalUnits) ? (s.label.totalUnits as number) : 0;
  const total = Math.max(lv, sum);
  if (!Number.isFinite(total)) return 0;
  return total;
}

/** r66：作品实际触达的听众热度（0–1.6）——流媒体 / 电台听众 / 销量相对同年代典型热单的规模。
 *  让涨粉不再只看宣传投放与榜单，而是真实听过歌的人越多、越容易沉淀粉丝。 */
export function audienceSignalFor(year: number, streams: number, airplayM: number, units: number): number {
  const refs = refsFor(year);
  const streamSig = year >= 2013 ? clamp((streams / 1e6) / Math.max(1, refs.streamsRaw), 0, 1.6) : 0;
  const airSig = clamp(airplayM / Math.max(1, refs.airplay), 0, 1.6);
  const unitRef = year >= 2013 ? Math.max(1, refs.sales * 0.5) : Math.max(1, refs.sales);
  const salesSig = clamp(units / unitRef, 0, year >= 2013 ? 0.9 : 1.6);
  return clamp(streamSig * 0.5 + airSig * 0.35 + salesSig * 0.25, 0, 1.6);
}

/** r66：粉丝预售/首周基本盘倍率——死忠越多、总粉丝盘越大，首周（尤其实体时代）越能冲高；普通周只保留温和基本盘。 */
export function fanPresaleBoost(artist: Pick<Artist, 'fans' | 'diehardFans'>, year: number, wk: number, isAlbum: boolean): number {
  const die = Math.max(0, artist.diehardFans ?? 0);
  const fans = Math.max(0, artist.fans ?? 0);
  const strength = clamp((die * 0.5 + fans * 0.04) / 150000, 0, 1);
  if (wk === 0) return 1 + strength * (isAlbum ? (year >= 2013 ? 0.20 : 0.34) : (year >= 2013 ? 0.14 : 0.24));
  return 1 + strength * (isAlbum ? 0.05 : 0.025);
}

/** r58：单张发行品本周给艺人带来的新增粉丝比例（0–3.5%）。
 *  - 宣传曝光（fansPct）只作为「触达」的一部分，按 26% 折算为新增粉丝率，不再把整盘粉丝乘以倍率；
 *  - 作品实际表现（榜单名次、热度、流媒体/电台/销量触达）决定转化效率：上榜/高位/高热才真正涨粉，未上榜的普通发行只带来很小增量；
 *  - 受状态（fanGrowthMod）与是否处于打单周期影响；单周硬上限 3%，避免任何配置造成指数级「一夜爆红」。 */
export function releaseWeeklyFanRate(opts: { fansPct: number; fanGrowthMod?: number; inCycle?: boolean; heat?: number; chartPos?: number | null; isHoliday?: boolean; year?: number; streams?: number; airplay?: number; units?: number }): number {
  // r64：涨粉不再有“低保底”。作品/宣传带来的曝光要与实际热度结合：
  // 热单持续吸粉；冷门、低热度、无榜单支撑的作品会自然掉粉（此前最低 +0.04%/周，任何菜作都一直涨）。
  // r66：加入真实听众触达（流媒体/电台听众/销量）——歌真的被很多人听到时，即使没有商业宣传也会沉淀新粉。
  const heat = clamp(opts.heat ?? 0, 0, 100);
  const reach = clamp(opts.fansPct ?? 0, 0, 0.08) * 0.24;
  const growthMod = clamp(opts.fanGrowthMod ?? 1, 0.5, 1.3);
  const promoPush = reach * 1.2;
  const pos = opts.chartPos ?? null;
  const chartFactor = pos == null ? 0.35 : pos === 1 ? 1.8 : pos <= 5 ? 1.55 : pos <= 10 ? 1.35 : pos <= 20 ? 1.12 : pos <= 40 ? 0.85 : pos <= 100 ? 0.45 : 0.3;
  const heatFactor = Math.pow(heat / 100, 1.25) * 1.35;
  let growth = promoPush * Math.max(0.04, chartFactor * heatFactor) + 0.00055 * chartFactor * (heat / 100);
  const audience = opts.year != null ? audienceSignalFor(opts.year, opts.streams ?? 0, opts.airplay ?? 0, opts.units ?? 0) : 0;
  growth += audience * 0.0065 * (0.65 + 0.35 * growthMod);
  // 无榜单且热度低迷：作品没有打进听众视野，新增抵不过流失
  if (pos == null && heat < 36) growth -= ((36 - heat) / 36) * 0.0016;
  // 节日季单曲主要靠节日刚需，对艺人个人粉丝盘的沉淀弱于常规热单
  if (opts.isHoliday) growth *= 0.7;
  if (opts.inCycle) growth *= 1.08;
  growth *= growthMod;
  return clamp(growth, -0.005, 0.03);
}

/* r57：特别版本（豪华版 / 现场版 / 周年纪念版）数据并入原版——
 * 把该版本本周的销量 / 流媒体 / 电台 / 榜单消费量与点数 / 海外地区销量并入原版本周，由原版作为唯一榜单条目参与 Billboard 200、地区榜与认证。
 * 版本自身保留 metrics / history（本版本每周明细）、定价配置与财务收支（收入成本不重复计入原版）。 */
function mergeEditionWeekIntoOriginal(orig: Release, ed: Release, edMetrics: WeekMetrics, year: number, absWeek: number): void {
  const om = orig.metrics as any;
  const em = edMetrics as any;
  const addKeys = ['units', 'equivalentUnits', 'physicalUnits', 'digitalUnits', 'clubUnits', 'streamsPaid', 'streamsAd', 'streamsProgrammed', 'streamsVideo', 'streamsTotal', 'streamsWeighted', 'airplay', 'chartUnits', 'tea', 'sea', 'points', 'overseasUnits', 'overseasEquivalentUnits'];
  for (const k of addKeys) om[k] = (Number(om[k]) || 0) + (Number(em[k]) || 0);
  om.breakdown = buildAlbumBreakdown(year, orig.metrics, orig.certMult ?? 1);
  const edRW = ed.regionWeekly;
  if (edRW && edRW.absWeek === absWeek) {
    const orw = orig.regionWeekly && orig.regionWeekly.absWeek === absWeek ? orig.regionWeekly : (orig.regionWeekly = { absWeek, units: {} });
    for (const [rid, u] of Object.entries(edRW.units ?? {})) orw.units[rid] = (orw.units[rid] ?? 0) + (u ?? 0);
  }
  if (ed.regionCumUnits) {
    orig.regionCumUnits ??= {};
    const kind: 'album' | 'single' = orig.kind === 'single' ? 'single' : 'album';
    const ry = orig.releaseYear || year;
    for (const [rid, u] of Object.entries(ed.regionCumUnits)) orig.regionCumUnits[rid] = (orig.regionCumUnits[rid] ?? 0) + (u ?? 0);
  }
  // 原版本周历史明细补上特别版本销量 / 流媒体（页面单周走势与原版一致）
  const hr = orig.history[orig.history.length - 1];
  if (hr && hr.absWeek === absWeek) {
    hr.units = (hr.units ?? 0) + (edMetrics.units ?? 0);
    hr.equivalentUnits = (hr.equivalentUnits ?? 0) + (edMetrics.equivalentUnits ?? 0);
    hr.streamsTotal = (hr.streamsTotal ?? 0) + (edMetrics.streamsTotal ?? 0);
    hr.airplay = (hr.airplay ?? 0) + (edMetrics.airplay ?? 0);
  }
}

/** r65：电台口碑每周变化的纯函数（callout 正/负分 + momentum/热度 + 封杀） */
export function releaseRadioRepDelta(opts: { kind: 'single' | 'album'; weeksSinceRelease: number; radioMomentum: number; heat: number; banned: boolean; quality: number; hook: number }): number {
  if (opts.banned) return -0.35;
  let dr = 0;
  const callout = clamp(0.55 * opts.hook + 0.45 * opts.quality, 0, 100);
  const exposed = opts.kind === 'single' && opts.weeksSinceRelease <= 16 && (opts.radioMomentum >= 0.22 || opts.heat >= 35);
  if (exposed) {
    if (callout >= 66 && opts.heat >= 40) dr += 0.07; // 正 callout：节目总监愿意继续加播
    else if (callout < 52) dr -= 0.11; // 负 callout：听众测试不及格，被移出 power rotation
    else if (callout < 58 && opts.radioMomentum < 0.30) dr -= 0.05;
  }
  if (opts.kind === 'single' && opts.weeksSinceRelease <= 20) {
    if (opts.radioMomentum >= 0.55 && opts.heat >= 42) dr += 0.16;
    else if (opts.weeksSinceRelease >= 2 && opts.radioMomentum < 0.16) dr -= 0.12;
    else if (opts.radioMomentum >= 0.30) dr += 0.05;
  }
  return dr;
}

export function processReleaseWeek(s: GameState, release: Release, ctx: WeekCtx): void {
  const __p0 = profStart();
  const { year, week, absWeek, scale, world, report, rng } = ctx;
  const artist = findArtistById(s, release.artistId);
  if (!artist) return;
  if (release.releaseAbsWeek > absWeek) return;
  if (!release.launched) {
    if (release.scheduledLaunchAbsWeek && absWeek < release.scheduledLaunchAbsWeek) return; // 提前攒货：备货中，尚未正式发行
    launchRelease(s, release, ctx);
  } else release.weeksSinceRelease += 1;
  // r57：特别版本 → 原版（原版必须在本周先完成结算，才把本周数据并入它；原版由 sim.ts 保持活跃）
  const editionParent = release.editionType && release.originalReleaseId ? findReleaseById(s, release.originalReleaseId) : undefined;
  const mergeTarget = editionParent && editionParent.id !== release.id && editionParent.launched && editionParent.lastMetricsAbsWeek === absWeek ? editionParent : undefined;

  const project = findProjectById(s, release.projectId);
  const comp = release.compilation;
  const isAlbum = release.kind === 'album';
  // r66：单曲 callout 分数（抓耳 55% + 质量 45%），供电台口碑演化、拍台/有机加播与下架判定共用
  const r66Track = isAlbum ? null : project?.tracks.find((t) => t.id === release.trackIds[0]);
  const calloutQuality = isAlbum
    ? (comp ? comp.avgQuality : (project?.tracks.length ? project.tracks.reduce((t, x) => t + x.quality, 0) / project.tracks.length : 65))
    : (r66Track?.quality ?? 65);
  const calloutHook = isAlbum
    ? (comp ? comp.avgHook : (project?.tracks.length ? project.tracks.reduce((t, x) => t + x.hook, 0) / project.tracks.length : 65))
    : (r66Track?.hook ?? 65);
  const calloutScore = clamp(calloutQuality * 0.45 + calloutHook * 0.55, 0, 100);
  const isHoliday = !!release.isHoliday;
  const wk = release.weeksSinceRelease;
  // r78：AI 平台治理周结算（强制补标 / 下架 / 罚款 / 新鲜度 / 授权分成；AI 辅助直接中性返回）
  const aiWeek = release.ai ? evaluateAiReleaseWeek(s, release, year, wk) : null;
  if (aiWeek && aiWeek.fine > 0) {
    report.otherCosts += aiWeek.fine;
    report.costTotal += aiWeek.fine;
    report.divisions.label.costs += aiWeek.fine;
  }
  // 现实市场规律：乡村/ Americana 家族在美国电台友好、首周不炸但衰减慢易磨榜、累计销量高；说唱/陷阱主要吃美国；青少年偶像不讨电台 DJ 喜欢。
  const countryFamily = genreFamilyOf(release.genre) === 'country' || ['country', 'americana', 'bluegrass', 'rockabilly'].includes(release.genre);
  const rapFamily = genreFamilyOf(release.genre) === 'hiphop' || ['hiphop', 'trap'].includes(release.genre);
  const teenIdol = isTeenIdol(artist);
  const ownedRadioPref = ownedRadioPreference(s.radioMarket?.owned ?? [], release.genre);
  // 全品类折扣：单品折扣 + 官网 D2C 折扣（需求弹性放大、按折后价结算收入）
  const relDiscPct = release.discount && release.discount.weeksLeft > 0 ? release.discount.pct : 0;
  const d2cDiscPct = release.webStore ? ((s.storeDiscounts ?? []).find((x) => x.scope === 'd2c' && x.weeksLeft > 0)?.pct ?? 0) : 0;
  const rd = relDiscPct / 100;
  const discDemand = 1 + rd * 1.7 + (d2cDiscPct / 100) * 1.9;
  // 粉丝新鲜度 / 话题度反哺销量：Era 循环新鲜度与当下话题越高，唱片越好卖
  const isAnchorRel = artist.promoCycle?.anchorReleaseId === release.id;
  const freshIdx = isAnchorRel ? clamp((artist.promoCycle?.freshness ?? 70) / 100, 0.3, 1) : 0.55;
  const salesBoostMult = release.salesBoost && release.salesBoost.weeksLeft > 0 ? release.salesBoost.mult : 1;
  const fanBuzzMult = (0.9 + freshIdx * 0.10 + clamp(artist.buzz ?? 25, 0, 100) / 100 * 0.12) * salesBoostMult;
  const mfgCostMult = mfgUnitCostMult(s);
  const chM = channelMults(s);
  const refs = refsFor(year);
  const __pe = profStart();
  const statsEff = effectiveStats(artist);
  const cmod = conditionMods(artist);
  profMark('relp_stats', __pe);
  const __pc = profStart();
  const cEff = campaignEffects(s, release, artist, isAlbum, world);
  profMark('relp_campaign', __pc);
  const rev = release.review;
  const userLift = rev ? 1 + clamp((rev.userScore - 6.5) / 10 * 0.24, -0.05, 0.06) * (wk <= 20 ? 1 : 0.3) : 1;
  const criticLift = rev ? 1 + clamp((rev.mediaScore - 65) / 100 * 0.3, -0.06, 0.08) * (isAlbum ? 1 : 0.5) : 1;
  const season = holidaySeason(week);

  const fame = clamp(artist.fame, 0, 100);
  // r64 写实化：去除“再菜也有人买”的高保底——低知名度几乎带不动销量与播放，名气/质量/热度共同决定下限
  const fameIdx = Math.max(0.02, Math.pow(fame / 100, 1.1));
  const fans = Math.max(100, artist.fans);
  const fanIdx = clamp(Math.pow(fans / 2000000, 0.4), 0.02, 1.35);
  const heatIdx = 0.08 + 0.92 * clamp(release.heat, 0, 100) / 100;
  let genreF = genreFit(release.genre, year) * (world.genreMult[release.genre] ?? 1);
  if (isAlbum && project && release.trackIds.length > 1) {
    const gs = releaseTrackGenres(s, release);
    if (gs.length > 1) {
      // 多曲风专辑：兼顾最强曲风与整体多样性（不同流派各自吸引听众）
      let bestGF = 0, sumGF = 0;
      for (const g of gs) { const gf = genreFit(g, year) * (world.genreMult[g] ?? 1); sumGF += gf; if (gf > bestGF) bestGF = gf; }
      genreF = bestGF * 0.55 + (sumGF / gs.length) * 0.45;
    }
  }
  // r1022-C：同流派重复疲劳（只按早于本作的 era 计算；同家族换风格损失很小，跨流派清零）
  genreF *= artistGenreFreshness(s, artist.id, release.genre, { beforeAbsWeek: release.releaseAbsWeek, excludeProjectId: release.projectId, excludeReleaseId: release.id }).mult;
  const aff = artist.affinity[release.genre] ?? 60;
  const affIdx = 0.8 + 0.25 * (aff / 100);
  const imprintB = imprintMatch(s, artist) ? 1.06 : 1.0;
  const ownedRadio = world.ownedRadioGroups;
  const banned = (artist.radioBanWeeks ?? 0) > 0;
  const slowburn = hasTrait(artist, 'slowburn');
  const lastPos = isAlbum ? release.lastAlbumPos : release.lastSinglePos;
  const chartBoost = lastPos == null ? 1 : lastPos === 1 ? 1.16 : lastPos <= 5 ? 1.11 : lastPos <= 10 ? 1.07 : lastPos <= 20 ? 1.04 : lastPos <= 40 ? 1.02 : 1;
  const inCycle = !!artist.promoCycle && (artist.promoCycle.anchorReleaseId === release.id || (artist.promoCycle.kind === 'album' && (artist.promoCycle.projectId === release.projectId || (comp?.kind === 'greatest' && artist.promoCycle.projectId === comp.artistIds[0]))));
  const genreSeason = isHoliday ? (1 + 4.0 * Math.pow(season, 1.15)) : (week >= 46 ? 1 + (week - 45) * 0.018 : week <= 2 ? 0.95 : 1);

  // ---------- 脏标 / 销售渠道 / 公众疲劳 / 口碑 / 巡演 参数 ----------
  const explicitLv = normalizeExplicitLevel(release.explicitLevel ?? project?.explicitPlan, year);
  const isHardcoreGenre = genreAffinity(['hiphop', 'punk', 'metal', 'rock', 'rnb', 'grunge'], release.genre) >= 0.7;
  const explicitRadioMult = explicitLv === 'explicit' ? 0.78 : explicitLv === 'clean' ? 1.03 : 1.02;
  const explicitStreamMult = explicitLv === 'explicit' ? 0.94 : explicitLv === 'clean' ? 0.97 : 1.03;
  const explicitSalesMult = explicitLv === 'explicit' ? (isHardcoreGenre ? 1.03 : 0.97) : explicitLv === 'clean' ? (isHardcoreGenre ? 0.96 : 1.0) : 1.04;
  const touringNow = isTouringNow(s, artist);
  const headBonus = imprintHeadBonus(s, artist.imprintId);
  const fatigueVal = clamp(artist.fatigue ?? 10, 0, 100);
  // r1017：过度曝光惩罚加重（35 起算，疲劳 100 → 销量 ×0.45）；旧值最高只到 ×0.70，烧到 100 也「不痛不痒」
  const fatigueMult = 1 - (clamp(fatigueVal - 35, 0, 65) / 65) * 0.55;
  const statusRadio = statusFactorInline(artist);
  const diehardIdx = clamp(Math.pow(Math.max(100, artist.diehardFans ?? Math.max(100, artist.fans * 0.2)) / 400000, 0.32), 0.05, 1.35);
  const releaseCampaignLevels = release.campaign.levels;
  const playlistPush = (releaseCampaignLevels.playlist ?? 0) / 3;
  const tiktokPush = (releaseCampaignLevels.tiktok ?? 0) > 0 ? 1 : 0;
  const creatorPush = (releaseCampaignLevels.creator ?? 0) > 0 ? 1 : 0;
  const streamCtxBase = {
    playlistBonus: playlistPush, videoBonus: cEff.videoShareBonus / 3 + (releaseCampaignLevels.mv ?? 0) / 3,
    mvOn: cEff.mvOn, tiktokOn: tiktokPush > 0, creatorOn: creatorPush > 0,
  };
  const retailCtx = {
    explicit: explicitLv === 'explicit',
    holidaySeason: week >= 46 || season > 0.05,
    touring: touringNow,
    diehardRatio: clamp((artist.diehardFans ?? 0) / Math.max(1, artist.fans), 0.03, 0.95),
    genre: release.genre,
  };
  const __pr = profStart();
  const physMix = computeRetailMix('physical', year, release.distChannels, retailCtx);
  const digMix = computeRetailMix('digital', year, release.distChannels, retailCtx);
  profMark('relp_retail', __pr);

  // 节日经典：每年 11–12 月自动回榜
  if (isHoliday) {
    if (season > 0.01) {
      const projectHype = project?.preHype ?? 0;
      const base = 46 + artist.fame * 0.3 + projectHype * 0.35 + cEff.heatGain * 1.5;
      release.heat = clamp(Math.max(release.heat, base) * (0.5 + 0.5 * season) + 20 * season, 0, 100);
    } else if (week <= 7) {
      release.heat = Math.max(0, release.heat * 0.5 - 10);
    } else {
      release.heat = Math.min(release.heat, 7);
    }
  }

  // 状态对商业与现场的影响
  const condSales = cmod.salesMult;
  const severeCond = cmod.severe;

  let streamRevenueFromPlatforms = 0;
  let platformDiscovery = 0;
  let platformLines: PlatformLine[] = [];
  profMark('rel_prep', __p0);
  const __p1 = profStart();
  // ---------- 单曲指标 ----------
  let singleInputs: SingleWeekInputs | null = null;
  let salesPotential = 0;
  if (!isAlbum) {
    const track = project?.tracks.find((t) => t.id === release.trackIds[0]);
    const featFx = hotFeatBoost(s, artist, track, year);
    const concurrentSingles = s.releases.filter((r) => r.id !== release.id && r.kind === 'single' && r.artistId === artist.id && r.launched && !r.editionType && !r.recurrent && (s.date.absWeek - r.releaseAbsWeek) <= 16 && !r.soldCatalog).length;
    const cannibalFx = singleCannibalMult(concurrentSingles);
    const hook = track?.hook ?? 65;
    const quality = track?.quality ?? 65;
    // r64：质量/抓耳的差距被放大——低质作品不再靠保底卖出像样数字，高质作品优势更明显
    const appealBase = (0.55 * hook + 0.45 * quality) / 72;
    const appealIdx = clamp(Math.pow(Math.max(0.01, appealBase), 2.1), 0.02, 1.7);
    // r100.6：统一单曲生命周期曲线（与对手共用 singleCurveAt：d0 → peakWk 见顶 → retention^周）
    // 取代 r100.4 的 singleLifecycleInfo；「退热」改为按上周榜位逐周刷新（高位磨榜 / 出榜加速退热）
    const pcurve = playerSingleCurve({
      year, appealIdx, diehardRatio: retailCtx.diehardRatio, slowburn, hook,
      viralPush: tiktokPush > 0 || creatorPush > 0,
    });
    if (wk > 0 && wk >= pcurve.peakWk) {
      release.singleMomAdj = nextMomentumAdj(release.singleMomAdj, lastPos, year, pcurve.retention);
    }
    const decay = singleCurveAt(wk, pcurve) * (release.singleMomAdj ?? 1) * (countryFamily ? Math.pow(1.0065, Math.min(wk, 90)) : 1);
    // 电台 momentum 演化
    let target = 0.1 + 0.26 * fameIdx + 0.2 * (release.heat / 100) + cEff.radioPromo + 0.034 * ownedRadio
      + ((artist.publicRep ?? 55) - 50) * 0.0016 + (artist.buzz ?? 25) * 0.0012 + (touringNow ? 0.03 : 0) + (statusRadio - 1) * 0.22 + (explicitLv === 'explicit' ? -0.03 : 0) + (fatigueVal > 60 ? -0.04 : 0)
      + ownedRadioPref.momentumDelta + (teenIdol ? -0.07 : 0) + (countryFamily ? 0.02 : 0) + (radioRepOf(artist) - 50) * 0.0022
      + clamp((release.usRadio?.ferment ?? 0) / 100, 0, 1) * 0.05; // r71：电台发酵带动 momentum
    if ((release.djSupportWeeks ?? 0) > 0) target += 0.12;
    if (year >= 2010 && (release.heat > 78 || (release.viralBoost?.weeksLeft ?? 0) > 0)) target += 0.07;
    if (inCycle) target += 0.02;
    if (slowburn) target += 0.06; // r100.4：慢热型单曲靠电台逐周发酵，最终能拿到更高播放峰值
    if (banned) target = 0.02;
    target = clamp(target, 0.02, 1.25);
    const dealPressure = (release.radioDealWeeks ?? 0) > 0;
    const downSpeed = dealPressure ? 0.56 : (cEff.radioPromo > 0.05 ? (year >= 1999 && year <= 2012 ? 0.14 : 0.24) : 0.34);
    // r100.4：慢热型单曲的电台爬坡明显慢于常规打单（数月磨榜，而非首周即铺满）
    const speed = target > release.radioMomentum ? (slowburn ? 0.16 : 0.36) : downSpeed;
    if (banned) release.radioMomentum *= 0.35;
    else release.radioMomentum = clamp(release.radioMomentum + (target - release.radioMomentum) * speed, 0, 1.25);

    const radioFitF = genreFitLabel(release.genre, year);
    const radioLift = clamp(release.radioMomentum, 0, 1.25);
    // r42：电台封杀期间正式电台全部停播（逐台零播放，因此 airplay 归零，与逐台听众合计保持严格一致）
    const airplayMult = (1 + 0.04 * ownedRadio) * (1 + 0.015 * (s.friendlyStations ?? 0)) * (banned ? 0 : 1) * (1 + (criticLift - 1) * 0.8) * (isHoliday ? 1 + 0.5 * season : 1) * world.airplayMult * explicitRadioMult * headBonus.revenueMult * fatigueMult
      * ownedRadioPref.airplayMult * (teenIdol ? 0.72 : 1) * (countryFamily ? 1.16 : 1) * (0.65 + 0.7 * radioRepOf(artist) / 100);
    let airplay = refs.airplay * 0.56 * Math.pow(fameIdx, 1.08) * Math.pow(appealIdx, 0.9) * release.radioMomentum * Math.pow(heatIdx, 0.35) * genreF * radioFitF * chartBoost * airplayMult * rng.range(0.94, 1.06) * featFx.radioMult * cannibalFx;
    // r100：同台同艺人只能播一首——若全美所有可用电台都已被同艺人更新（或同级优先）作品占据，本作本周没有任何电台可播，电台听众归零
    if (radioBlockedByExclusivityAllStations(s, release)) airplay = 0;

    // 流媒体（2013+ 且开启流媒体）
    // r100.2：单曲发行年市场自然饱和（等效销量口径：2013+ 含点播音频流折算）——越接近名义上限，销量与流媒体同步平滑衰减（渐近小长尾，不到顶硬停归零）
    const usCapYear = release.releaseYear || year;
    const usSingCap = regionSalesCap('us', 'single', usCapYear);
    const usSingUsed = release.totalUnits ?? 0;
    const usSingSoft = regionCapSaturation(usSingUsed, usSingCap) * regionPurchasingPower('us', usCapYear);
    const streamOn = year >= 2013 && release.streaming;
    const mix = streamMixFor(year);
    let streamsPaid = 0, streamsAd = 0, streamsProgrammed = 0, streamsVideo = 0;
    let streamsTotal = 0;
    if (streamOn) {
      const viralMult = release.viralBoost && release.viralBoost.weeksLeft > 0 ? release.viralBoost.streamMult : 1;
      const sSeason = isHoliday ? 1 + 4.4 * Math.pow(season, 1.1) : week >= 46 ? 1 + (week - 45) * 0.008 : week <= 2 ? 0.98 : 1;
      const core = refs.streamsRaw * 1e6 * 0.5 * Math.pow(fameIdx, 1.05) * Math.pow(appealIdx, 1.05) * Math.pow(fanIdx, 0.85) * heatIdx
        * decay * genreF * affIdx * imprintB * userLift * sSeason * world.streamsMult * chartBoost * (1 + cEff.streamMult) * (1 + 0.03 * ownedRadio) * (1 - (1 - condSales) * 0.5) * explicitStreamMult * fatigueMult
        * (countryFamily ? 0.86 : 1) * (rapFamily ? 1.06 : 1);
      // r100.2：核心/首周峰值产量保持 r100.1 校准（core 0.5 → Hot 100 点数不变），流媒体时代的长尾/目录消费加厚（2013–15 ×2.5、2016–19 ×3.5、2020+ ×5 的 tail）
      const streamTailMult = year >= 2020 ? 5 : year >= 2016 ? 3.5 : 2.5;
      // r100.4：目录/歌单长尾随歌龄缓慢衰减（0.985^周），不再是一条永不衰减的固定地板
      const tail = refs.streamsRaw * 1e6 * 0.008 * streamTailMult * Math.pow(fameIdx, 0.8) * Math.pow(fanIdx, 0.7) * appealIdx * sSeason * world.streamsMult * viralMult * explicitStreamMult * singleTailAgeMult(wk, slowburn);
      // r70：流媒体发现加成（编辑歌单 / Release Radar / Discover Weekly / Daily Mix / Discovery Mode）
      const discBoost = weekDiscoveryBoost({
        year, wk, kind: 'single', quality, hook, fans: artist.fans, diehardRatio: retailCtx.diehardRatio,
        streaming: release.streaming, discovery: release.discovery, launched: true,
      });
      streamsTotal = Math.max(0, (core + tail) * viralMult * rng.range(0.94, 1.06) * (1 + discBoost.total) * (1 + clamp((release.usRadio?.ferment ?? 0) / 100, 0, 1) * 0.04) * (aiWeek?.streamMult ?? 1)) * featFx.streamMult * listenerFatigueMult(release) * cannibalFx
        * usSingSoft; // r100.2：市场饱和后流媒体消费量同步衰减（上限=等效销量上限，达到后不再产生消费量）
      const alloc = allocateStreams(year, streamsTotal, release.distChannels, mix, streamCtxBase);
      streamsPaid = alloc.paid; streamsAd = alloc.ad; streamsProgrammed = alloc.programmed; streamsVideo = alloc.video;
      streamsTotal = alloc.total;
      // r70：平台分账（Discovery Mode 30% 佣金 × artist-centric × fan-powered × 1,000 流年门槛）
      const adjRev = adjustStreamRevenue({
        year, grossRevenue: alloc.revenue * world.streamPayoutMult * chM.streamRevMult, upliftShare: discBoost.discoveryMode,
        trailingStreams: (release.totalStreams ?? 0) + streamsTotal,
        monthlyStreams: streamsTotal * 4.333, monthlyListeners: estimateMonthlyListeners(artist.fans, artist.diehardFans),
        activeEngagement: activeEngagementOf(artist), diehardRatio: retailCtx.diehardRatio,
      });
      streamRevenueFromPlatforms = adjRev.revenue * aiFloodPayoutFactor(year) * (aiWeek?.revenueMult ?? 1);
      platformDiscovery = alloc.discovery;
      platformLines = alloc.lines;
    }
    const streamsWeighted = weightedStreams({ paid: streamsPaid, ad: streamsAd, video: streamsVideo, programmed: streamsProgrammed }, year);

    // 电台对销量的拉动（跨渠道关系：电台 momentum 越高，销量越受益；2013 后减弱）
    const radioSalesLift = 1 + (year < 2013 ? 0.11 : 0.045) * radioLift;
    const tierMult = 1; // 售价由价格弹性单独处理
    void tierMult;
    void radioSalesLift; // r100.6：销量曲线改由统一曲线负责，电台只通过 airplay 计分（不再额外叠一层随机漂移）
    // r100.6：首周专属乘数（firstWeekMult 1.06 / 粉丝预售差额）收进统一曲线；粉丝基本盘改为整周平层，首周空降由 curve.peak 负责
    const fanPresale = fanPresaleBoost(artist, year, 1, false);
    const __pcomp = profStart();
    const pressure = competingPressure(s, release).pressure;
    profMark('rel_core_compete', __pcomp);
    // r100.6：热度只保留「相对发行周的漂移」（heatDrift 0.8–1.2），不再让 heatIdx、chartBoost、listenerFatigue 每周改写曲线
    // （旧公式 heatIdx 1.0→0.6 × chartBoost × firstWeekMult × fanPresale 叠出 W2 一次 −63%、W4 只 −9% 的怪曲线）
    if (wk === 0 || release.singleHeatRef == null) release.singleHeatRef = heatIdx;
    const heatDrift = clamp(Math.pow(heatIdx / Math.max(0.25, release.singleHeatRef), 0.35), 0.8, 1.2);
    let rawSales = refs.sales * 0.58 * Math.pow(fameIdx, 1.15) * appealIdx * heatDrift * Math.pow(fanIdx, 0.5) * decay * genreF * affIdx * imprintB
      * (1 + cEff.salesMult) * userLift * criticLift * genreSeason * world.salesMult
      * (1 - pressure) * condSales * explicitSalesMult * (year >= 2013 && !release.streaming ? 1.08 : 1) * headBonus.revenueMult * fatigueMult * Math.pow(diehardIdx / 0.5, 0.16) * fanPresale * rng.range(0.92, 1.08)
      * (countryFamily ? 0.9 : 1) * (rapFamily ? 1.06 : 1) * featFx.salesMult * annualMarketVariation(year, 'single') * cannibalFx;
    // r98/r99/r100.2：美国本土单曲自然饱和（按发行年锁定等效销量上限与购买力；越接近上限销量越低，渐近衰减不硬停；累计自然收敛）
    rawSales *= usSingSoft;
    rawSales = Math.min(rawSales, regionWeeklyCap('us', 'single', usCapYear));
    // r100.6：各年代单周天花板 = 1.4×「典型冠军周」(refs.sales)，0.8×ref 起指数软顶——
    // 2008：ref 30 万 → 24 万起软压、封顶 42 万（真实：Low 46.7 万是全年最大周，典型冠军 25–35 万）；
    // 不是硬切，超过软肩后渐近逼近天花板，不会所有人卡在同一个数。
    let unitsOut = rawSales * discDemand * fanBuzzMult;
    unitsOut = softWeekCeiling(unitsOut, refs.sales); // r100.6：0.8×ref 起软压、1.4×ref 封顶（见 singlecurve.ts）
    salesPotential = unitsOut;
    singleInputs = { units: unitsOut, streamsPaid, streamsAd, streamsProgrammed, streamsVideo, streamsTotal, streamsWeighted, airplay, jukebox: 0 };
  }

  // ---------- 专辑指标 ----------
  let pureSalesBase = 0;
  // r60：专辑本周「打单与蓄水」加成（写入周历史供作品页每周明细与测试断言使用）
  let albumPromoLiftFrac = 0, albumFunnelLiftFrac = 0, albumPreHypeLiftFrac = 0;
  let albumStreams = { paid: 0, ad: 0, programmed: 0, video: 0, total: 0, weighted: 0 };
  let albumQuality = 65, albumHook = 65;
  // r100：专辑长卖曲线上下文（美国主口径；海外在 computeOverseas 里按地区曲线换算倍率）
  let albumLegCtx: AlbumLongevityCtx | null = null;
  let albumOverseasBaseUnits = 0; // r100.2 修订：2013+ 海外纯专辑基准（萎缩前口径，各市场再按自身曲线换算）
  if (isAlbum) {
    if (comp) { albumQuality = comp.avgQuality; albumHook = comp.avgHook; }
    else if (project) {
      const sumQ = project.tracks.reduce((t, x) => t + x.quality, 0);
      albumQuality = project.tracks.length ? sumQ / project.tracks.length : 65;
      albumHook = project.tracks.reduce((t, x) => t + x.hook, 0) / Math.max(1, project.tracks.length);
    }
    const appealBase = (0.42 * albumHook + 0.58 * albumQuality) / 72;
    const appealIdx = clamp(Math.pow(Math.max(0.01, appealBase), 1.9), 0.02, 1.65);
    // r64：专辑质量差距同样放大，低分专辑难以靠“基本盘”保底
    const qualityIdx = clamp(Math.pow(albumQuality / 64, 1.3), 0.08, 1.6);
    // r100：专辑两段式长卖曲线——前置冲榜段 + catalog 常卖段（按市场/年代/质量校准，见 albumlegs.ts）
    // 普通新人/低质量专辑仍快速回落；高质量/大牌/经典专辑会有多年稳定长尾（Adele 21、Thriller、Dark Side、ABBA Gold 等）。
    const mergedVersions = (release.versions ?? []).some((v) => v.type === 'remaster' || v.type === 'anniversary');
    const legOpts: AlbumLegsOptions = {
      diehardRatio: retailCtx.diehardRatio,
      fame: artist.fame,
      hook: albumHook, // r1017：悦耳度/抓耳度决定后劲（质量算小头）
      genrePop: genrePopularity(release.genre, release.releaseYear || year), // r1017：曲风流行性
      lateIcon: lateCareerIconFactor(artist.age ?? 25, retailCtx.diehardRatio, artist.fame, artist.peakTier ?? 0), // r1017：后期封神＝首周靠死忠撑、后劲打折
      greatest: comp?.kind === 'greatest',
      labelComp: comp?.kind === 'label',
      holiday: isHoliday,
      live: release.category === 'live' || release.editionType === 'live',
      remix: release.category === 'remix',
      dvd: release.category === 'dvd',
      merged: mergedVersions,
      countryFamily,
    };
    const legCapYear = release.releaseYear || year;
    const usLegParams = albumLongevityParams('us', legCapYear, albumQuality, legOpts);
    const albumShape = isHoliday ? 1 : albumLongevityShapeAt(usLegParams, wk, release.heat);
    const decay = isHoliday ? 1 : albumShape / Math.max(0.05, heatIdx);
    // r100.2 修订：2013+ 流媒体时代纯专辑销量首周化（预购/首周实体与下载为主，长尾属于流媒体 SEA/TEA）——
    // 纯销形状把常卖 legs 权重压低（2013–17 保留 35%、2018–19 保留 20%、2020+ 保留 12%），避免 156 周纯销被 catalog legs 摊平、首周失真
    const pureLegFrac = legCapYear >= 2020 ? 0.12 : legCapYear >= 2018 ? 0.2 : legCapYear >= 2013 ? 0.35 : 1;
    const pureParams = pureLegFrac < 1 && !isHoliday ? { ...usLegParams, weight: usLegParams.weight * pureLegFrac } : usLegParams;
    const pureShape = pureLegFrac < 1 && !isHoliday ? albumLongevityShapeAt(pureParams, wk, release.heat) : albumShape;
    const decayPure = pureLegFrac < 1 && !isHoliday ? pureShape / Math.max(0.05, heatIdx) : decay;
    albumLegCtx = { releaseYear: legCapYear, quality: albumQuality, wk, heat: release.heat, opts: legOpts, usParams: usLegParams };
    // 电台 momentum（专辑）
    let target = 0.1 + 0.2 * fameIdx + 0.16 * (release.heat / 100) + cEff.radioPromo + 0.03 * ownedRadio + (inCycle ? 0.03 : 0)
      + ((artist.publicRep ?? 55) - 50) * 0.0016 + (artist.buzz ?? 25) * 0.0012 + (touringNow ? 0.02 : 0) + (statusRadio - 1) * 0.2 + (explicitLv === 'explicit' ? -0.03 : 0)
      + ownedRadioPref.momentumDelta + (teenIdol ? -0.07 : 0) + (countryFamily ? 0.02 : 0) + (radioRepOf(artist) - 50) * 0.0014
      + clamp((release.usRadio?.ferment ?? 0) / 100, 0, 1) * 0.03;
    if (banned) target = 0.02;
    target = clamp(target, 0.02, 1.15);
    const speed = target > release.radioMomentum ? 0.34 : 0.26;
    if (banned) release.radioMomentum *= 0.35;
    else release.radioMomentum = clamp(release.radioMomentum + (target - release.radioMomentum) * speed, 0, 1.2);
    const radioLift = clamp(release.radioMomentum, 0, 1.2);
    const radioSalesLift = 1 + (year < 2013 ? 0.07 : 0.03) * radioLift;
    const funnelFactor = 1 + 0.5 * clamp(project?.funnel ?? 0, 0, 1) * Math.pow(0.95, Math.min(wk, 60));
    const preBoost = wk === 0 && project ? 1 + Math.min(0.25, project.preHype * 0.008) : 1;
    albumFunnelLiftFrac = funnelFactor - 1;
    albumPreHypeLiftFrac = preBoost - 1;
    // 版本修正
    let edSales = 1, edStream = 1, baseMult = 1;
    if (release.editionType === 'deluxe') { edSales = 0.62; edStream = 0.72; }
    else if (release.editionType === 'live') { edSales = 0.42; edStream = 0.5; }
    else if (release.editionType === 'repackage') { edSales = 0.58; edStream = 0.88; }
    else if (release.editionType === 'anniversary') { edSales = 0.5 + 0.04 * Math.min(6, (release.editionMilestone ?? 5) / 5); edStream = 0.78; }
    if (release.category === 'dvd') { const vq = clamp((release.videoQuality ?? 60) / 100, 0.2, 1.2); edSales *= (0.45 + vq * 0.95) * 0.13; edStream = 0; }
    // r1030：混音 / 现场专辑按现实体量校准（此前混音专辑按正式专辑 0.82 倍卖、流媒体还 ×1.22，等于「混音比原专还能卖」）
    //   现实锚点：麦当娜《You Can Dance》(1987) 美国约 120 万（同期《True Blue》约 700 万，≈0.17）；
    //   玛丽亚·凯莉《The Remixes》(2003) 最高仅 #129、美国约 30 万；布兰妮《B in the Mix》最高 #134；
    //   只有 J.Lo《J to tha L-O!》(2002，#1、美国约 100–150 万，里面塞了新歌新合作) 这类例外才打得动。
    //   → 混音专辑整体按正式专辑约 2 成卖，流媒体反而更少（歌迷听的是原版，混音版点播很低）。
    if (release.category === 'remix') { edSales *= 0.22; edStream *= 0.45; }
    //   现场专辑同理：通常只有正式专辑的 3–5 成（Adele《Live at the Royal Albert Hall》美国约 50 万，同期《21》约 1100 万）。
    if (release.category === 'live') { edSales *= 0.45; edStream *= 0.6; }
    if (comp?.kind === 'greatest') {
      // r1010：精选集不是「新专 + 加成」——此前 0.72–1.26 等于给精选比新专还高的乘数，配上长尾能 23 周卖 3457 万（比 Thriller 还猛）。
  // 现实锚点：布兰妮《Greatest Hits: My Prerogative》(2004) 美国约 160 万 / 全球约 500 万；《The Singles Collection》(2009) 美国约 50–100 万；
  // 精选靠的是「老歌号召力 + 粉丝盘复购」，顶天是普通专辑的 0.5–0.85 倍，不是 1.26 倍。
  baseMult = 0.50 + 0.030 * Math.min(12, comp.hitCount);
      // r99：离队艺人离开越久，精选号召力越弱（1 年 ×0.72、2 年 ×0.52、3 年 ×0.37…保底 0.18）——不能离队多年还像当红一样能卖
      if (artist.leftAbsWeek != null) {
        const yearsLeft = Math.max(0, (absWeek - artist.leftAbsWeek) / 52);
        const alumniDecay = Math.max(0.18, Math.pow(0.72, yearsLeft));
        baseMult *= alumniDecay;
        edStream *= alumniDecay;
      }
    }
    if (comp?.kind === 'label') baseMult = 0.62;
    let compFameIdx = fameIdx, compFanIdx = fanIdx;
    if (comp?.kind === 'label' && comp.artistIds.length > 1) {
      const arts = comp.artistIds.map((id) => findArtistById(s, id)).filter(Boolean) as Artist[];
      const avgFame = arts.reduce((t, a) => t + a.fame, 0) / arts.length;
      const maxFame = Math.max(...arts.map((a) => a.fame));
      const totalFans = arts.reduce((t, a) => t + a.fans, 0);
      compFameIdx = Math.max(0.02, Math.pow((avgFame * 0.55 + maxFame * 0.45) / 100, 1.1));
      compFanIdx = clamp(Math.pow(totalFans / 2000000, 0.4), 0.02, 1.35);
    }
    const seasonAlbum = isHoliday ? 1 + 4.2 * Math.pow(season, 1.15) : week >= 46 ? 1 + (week - 45) * 0.03 : week <= 2 ? 0.92 : 1;
    const launchAdj = wk === 0 ? (hasTrait(artist, 'slowburn') ? 0.9 : 1.05) : 1;
    // 同企划打单曲为专辑引流：专辑越卖越受益（打单最终目的是促进专辑销量）
    const singlePromoLift = release.compilation || release.category === 'dvd' ? 0 : albumSinglePromoLift(s, release, absWeek);
    albumPromoLiftFrac = singlePromoLift;
    // r29 现实校准：专辑是唱片公司的收入主力（单曲可以为打单让路，但专辑首周/长尾应付得起一线体量）
    // r66：专辑首周粉丝预售基本盘更明显（实体收藏/预购），流媒体时代略低
    const fanPresaleA = fanPresaleBoost(artist, year, wk, true);
    const albumHeatIdx = 0.08 + 0.92 * clamp(release.heat, 0, 100) / 100;
    // r1014：全游戏写实扩面——顶流档的「粉丝基本盘」不该随专辑质量一起缩水。
    // 2008 现实同档（布兰妮 50.5 万 / 碧昂丝 48.2 万 / 玛丽亚 46.3 万；麦当娜《Hard Candy》28 万），普通质量也在 25–35 万；
    // 旧公式 52–70 分只有 14–22 万（只够二线）。改为按死忠基本盘权重把质量弹性压平：顶流裸发 25–35 万、88 分不变、
    // 88 分+全渠道仍 45–50 万；死忠少的新人/小艺人（基本盘权重≈0）完全不受影响。
    const qualCoreOld = Math.pow(qualityIdx, 0.85) * Math.pow(appealIdx, 0.36);
    const qualCoreFlat = Math.pow(qualCoreOld, 0.40) * 1.3417; // 1.3417 = 1.6311^(1-0.40)，保证 88 分档与旧公式相等
    const diehardT = Math.pow(diehardIdx / 0.5, 0.45);
    const basePlateW = clamp((diehardT - 0.95) / (1.564 - 0.95), 0, 1);
    const qualEff = qualCoreOld * (1 - basePlateW) + qualCoreFlat * basePlateW;
    pureSalesBase = refs.album * 0.88 * Math.pow(compFameIdx, 0.58) * Math.pow(compFanIdx, 0.55) * qualEff * albumHeatIdx * fanPresaleA
      * (1 + singlePromoLift)
      * decayPure * funnelFactor * preBoost * genreF * affIdx * imprintB * baseMult * edSales * (1 + cEff.salesMult) * radioSalesLift * userLift * criticLift
      * seasonAlbum * world.salesMult * chartBoost * launchAdj * condSales * explicitSalesMult * (year >= 2013 && !release.streaming ? 1.18 : 1) * headBonus.revenueMult * fatigueMult * Math.pow(diehardIdx / 0.5, 0.45) * webEditionMultiplier(artist, release) * (release.webStore ? chM.webStoreMult : 1) * discDemand * fanBuzzMult * rng.range(0.93, 1.07) * albumLegacyFadeMult(artist) * annualMarketVariation(year, 'album');
    // r98/r99/r100.2：美国本土专辑自然饱和（按发行年锁定上限与购买力；2014+ 为等效消费量上限，越接近上限销量与流媒体平滑衰减，渐近小长尾，不硬停归零；累计自然收敛）
    const usAlbCapYear = release.releaseYear || year;
    // r1010：精选集（greatest）有独立的更低上限（名义上限 ×0.25）：2011 美国专辑名义 1600 万 → 精选 400 万名义、800 万绝对顶；
  // 布兰妮式的当红顶流精选美国 100–200 万、全球 500 万上下，而不是 23 周 3457 万
  const usAlbCap = regionSalesCap('us', 'album', usAlbCapYear) * (comp?.kind === 'greatest' ? 0.25 : 1);
    const usAlbUsed = release.totalUnits ?? 0;
    const usAlbSoft = regionCapSaturation(usAlbUsed, usAlbCap) * regionPurchasingPower('us', usAlbCapYear);
    albumOverseasBaseUnits = pureSalesBase;
    // r100.2 修订：2013+ 美国纯专辑销量按流媒体时代萎缩曲线折减（长尾改由 SEA/TEA 等效消费量体现），纯销曲线回归首周化
    pureSalesBase *= usAlbumPureEraMult(usAlbCapYear) * usAlbSoft;
    pureSalesBase = Math.min(pureSalesBase, regionWeeklyCap('us', 'album', usAlbCapYear) * (comp?.kind === 'greatest' ? 0.25 : 1));
    // 专辑自然流媒体（不含已发单曲部分，约为整张作品流媒体的 55%）
    if (year >= 2013 && release.streaming) {
      const mix = streamMixFor(year);
      const viralMult = release.viralBoost && release.viralBoost.weeksLeft > 0 ? release.viralBoost.streamMult : 1;
      const sSeason = isHoliday ? 1 + 4.4 * Math.pow(season, 1.1) : week >= 46 ? 1 + (week - 45) * 0.01 : week <= 2 ? 0.97 : 1;
      const compression = comp?.kind === 'label' ? 0.55 : 1;
      const promoStreamMul = release.compilation || release.category === 'dvd' ? 1 : 1 + singlePromoLift * 0.5;
      // r100.2 修订：流媒体时代专辑首周/早期消费占比提高（core 系数 2013–15 0.45 / 2016–19 0.80 / 2020+ 0.80），与下调的前置衰减配套
      const albumCoreMult = year >= 2020 ? 0.8 : year >= 2016 ? 0.8 : year >= 2013 ? 0.45 : 0.3;
      const core = refs.streamsRaw * 1e6 * albumCoreMult * compression * Math.pow(compFameIdx, 1.0) * Math.pow(compFanIdx, 0.75) * qualityIdx * heatIdx * decay * funnelFactor * genreF
        * promoStreamMul * userLift * sSeason * world.streamsMult * chartBoost * (1 + cEff.streamMult) * edStream * (1 + 0.03 * ownedRadio) * (1 - (1 - condSales) * 0.5) * explicitStreamMult * fatigueMult;
      // r100.2 修订：专辑流媒体长尾（catalog 常卖）加厚——core 0.3 不变（首周榜单峰值接近 r100.1 校准），tail 2013–15 ×6、2016–19 ×12、2020+ ×18（流媒体时代专辑流媒体可达十亿级，SEA 成为等效销量主体）
      const albumTailMult = year >= 2020 ? 24 : year >= 2016 ? 24 : 8;
      const tail = refs.streamsRaw * 1e6 * 0.007 * albumTailMult * compression * Math.pow(compFameIdx, 0.8) * Math.pow(compFanIdx, 0.65) * qualityIdx * sSeason * world.streamsMult * viralMult * edStream * explicitStreamMult;
      // r70：专辑层面的流媒体发现加成（编辑歌单以主打曲投稿，收益 ×0.7）
      const discBoostA = weekDiscoveryBoost({
        year, wk, kind: 'album', quality: albumQuality, hook: albumHook, fans: artist.fans, diehardRatio: retailCtx.diehardRatio,
        streaming: release.streaming, discovery: release.discovery, launched: true,
      });
      const rawTotal = Math.max(0, (core + tail) * viralMult * rng.range(0.94, 1.06) * (1 + discBoostA.total) * (1 + clamp((release.usRadio?.ferment ?? 0) / 100, 0, 1) * 0.04) * (aiWeek?.streamMult ?? 1))
        * (year >= 2014 ? usAlbSoft : 1); // r100.2：2014+ 专辑等效消费量接近名义上限后流媒体同步平滑衰减（自然饱和，不到顶归零）
      const alloc = allocateStreams(year, rawTotal, release.distChannels, mix, streamCtxBase);
      albumStreams = { paid: alloc.paid, ad: alloc.ad, video: alloc.video, programmed: alloc.programmed, total: alloc.total, weighted: weightedStreams({ paid: alloc.paid, ad: alloc.ad, video: alloc.video, programmed: alloc.programmed }, year) };
      // r70：平台分账（Discovery Mode 30% 佣金 × artist-centric × fan-powered × 1,000 流年门槛）
      const adjRevA = adjustStreamRevenue({
        year, grossRevenue: alloc.revenue * world.streamPayoutMult * chM.streamRevMult, upliftShare: discBoostA.discoveryMode,
        trailingStreams: (release.totalStreams ?? 0) + albumStreams.total,
        monthlyStreams: albumStreams.total * 4.333, monthlyListeners: estimateMonthlyListeners(artist.fans, artist.diehardFans),
        activeEngagement: activeEngagementOf(artist), diehardRatio: retailCtx.diehardRatio,
      });
      streamRevenueFromPlatforms = adjRevA.revenue * aiFloodPayoutFactor(year) * (aiWeek?.revenueMult ?? 1);
      platformDiscovery = alloc.discovery;
      platformLines = alloc.lines;
    }
    // 接受类型检查，避免未使用变量警告
    void severeCond; void statsEff; void albumHook;
  }

  // ---------- 实销、格式分账、合作单曲、俱乐部 ----------
  profMark('rel_core', __p1);
  const __p2 = profStart();
  const metrics = emptyMetrics();
  let salesRevenue = 0, streamRevenue = 0, manufacturingCost = 0, royaltyPaid = 0, pubPool = 0;
  let physSalesNet = 0, digSalesNet = 0; // r71：发行 / 履约 / 代收费用基数
  let storeCutCost = 0; // r64：零售店/数字平台/经销商抽成（从销售收入中扣除，不再把零售全价记成厂牌收入）
  let linkedTrackDigitalSales = 0;
  const linkedStreams = { paid: 0, ad: 0, video: 0, weighted: 0, total: 0 };
  if (!isAlbum) {
    const onSale = !!release.onSale;
    let commercialUnits = singleInputs!.units;
    // 竞争单曲分流已在 rawSales 中扣除；暂停/未上架则无销量
    if (!onSale) commercialUnits = 0;
    else if (release.limited) commercialUnits *= 0.25;
    // 厚积薄发 & 重新上架
    if (release.dropBoostWeeks && release.dropBoostWeeks > 0) commercialUnits *= release.dropBoostMult ?? 1;
    if (release.reissueGlow) commercialUnits *= 1.18;
    // 官网 D2C / 签名版 / 限量编号版：全部计入首周实销、榜单与认证
    commercialUnits *= webEditionMultiplier(artist, release) * (release.webStore ? chM.webStoreMult : 1);

    const fmts = release.formats.filter((f) => formatAvailable(f, year));
    const useFmts = fmts.length ? fmts : (onSale ? suggestFormats('single', year) : []);
    const physEraMult = isAlbum ? 1 : usPhysicalSingleEraMult(year);
    let totalW = 0;
    const weights = useFmts.map((f) => {
      const edges = formatDemand(f, year);
      const sug = suggestedUnitPrice(f, year, 1);
      const act = actualPrice(release, f, sug);
      const w = edges * priceElasticityFactor(act, sug);
      totalW += w;
      return w;
    });
    // 定价弹性影响总需求（标准定价时 ≈ 1）
    const priceDemandIdx = totalW > 0 ? useFmts.reduce((t, f, i) => {
      const sug = suggestedUnitPrice(f, year, 1);
      const act = actualPrice(release, f, sug);
      return t + (weights[i] / totalW) * priceElasticityFactor(act, sug);
    }, 0) : 1;
    commercialUnits *= priceDemandIdx;
    let physicalUnits = 0, digitalUnits = 0;
    if (totalW > 0 && commercialUnits > 0) {
      for (let i = 0; i < useFmts.length; i++) {
        const f = useFmts[i];
        const phys = isPhysicalFormat(f);
        const mixCh = phys ? physMix : digMix;
        // 渠道覆盖 × 渠道需求修正（脏标/节日/巡演/流派/死忠） + 世界实体/数字修正（如盗版冲击）
        let u = commercialUnits * (weights[i] / totalW) * Math.max(0.15, mixCh.coverage * mixCh.demandMult);
        u *= phys ? clamp(world.physicalMult, 0.25, 1.6) * chM.physicalDemand * physEraMult : clamp(world.digitalMult, 0.25, 1.6);
        const price = formatUnitPrice(s, release, f, year) * (phys ? physMix.priceMult : digMix.priceMult) * (1 - rd) * (release.signedEdition ? 1.08 : 1) * (release.limitedEdition ? 1.12 : 1) * (release.webStore ? 1.04 : 1);
        let unitCost = unitCostFor(f, year, 1) * (1 - ctx.financeDisc) * world.tariffMult * mfgCostMult;
        unitCost += phys ? (release.signedEdition ? 0.45 * scale : 0) + (release.limitedEdition ? 0.5 * scale : 0) : (release.signedEdition ? 0.12 * scale : 0) + (release.limitedEdition ? 0.15 * scale : 0);
        const gross = u * price;
        const cutStore = gross * mixCh.storeCut;
        const afterStore = gross - cutStore;
        const distCut = phys ? afterStore * chM.distShare * mixCh.distShareMult : 0;
        const rev = afterStore - distCut;
        storeCutCost += cutStore + distCut;
        const cost = u * unitCost;
        salesRevenue += rev;
        if (phys) physSalesNet += rev; else digSalesNet += rev;
        manufacturingCost += cost;
        metrics.formats.push({ formatId: f, units: u, revenue: rev, cost });
        if (phys) physicalUnits += u; else digitalUnits += u;
      }
    }
    // 实体库存上限：缺货部分转欠货/流失，等比缩减实体单位、收入与成本
    if (release.pressing) {
      const pr = pressingCap(release, metrics.formats, physicalUnits);
      physicalUnits = pr.physicalUnits; salesRevenue += pr.salesDelta; physSalesNet += pr.salesDelta; manufacturingCost += pr.mfgDelta;
    }
    // 首次有实体销量的当周才建台账（修复 radio_first 延后上架单曲永不建库存台账/不限库存/不建补货的问题）
    if (physicalUnits > 0 && !release.pressing) initFirstPressing(s, release, physicalUnits);
    if (physicalUnits > 0 && release.pressing && !release.pressing.setupFeePaid) {
      // 外包代工开机/排产费：每个台账批次只收一次（含提前攒货批次；延后上架首次有货当周收取）
      manufacturingCost += mfgSetupFee(s);
      release.pressing.setupFeePaid = true;
    }
    metrics.physicalUnits = physicalUnits;
    metrics.digitalUnits = digitalUnits;
    const totalCommercial = physicalUnits + digitalUnits;
    metrics.units = totalCommercial;
    metrics.clubUnits = 0;
    salesPotential = commercialUnits;

    // 彩铃 / 铃声下载（2003–2008 单曲额外收入流）
    if (year >= 2003 && year <= 2008) {
      const trk = project?.tracks.find((t) => t.id === release.trackIds[0]);
      const hkV = trk?.hook ?? 65; const qV = trk?.quality ?? 65;
      const appealV = clamp((0.55 * hkV + 0.45 * qV) / 72, 0.2, 1.7);
      const rt = calcRingtoneRevenue(artist, release, hkV, appealV, heatIdx, year, rng);
      if (rt.units > 0) { metrics.ringtoneUnits = rt.units; salesRevenue += rt.revenue; digSalesNet += rt.revenue; }
    }

    // 流媒体收入（按已选平台分配）
    if (year >= 2013 && release.streaming) {
      streamRevenue = streamRevenueFromPlatforms;
    }
    metrics.streamsPaid = singleInputs!.streamsPaid;
    metrics.streamsAd = singleInputs!.streamsAd;
    metrics.streamsProgrammed = singleInputs!.streamsProgrammed;
    metrics.streamsVideo = singleInputs!.streamsVideo;
    metrics.streamsTotal = singleInputs!.streamsTotal;
    metrics.streamsWeighted = singleInputs!.streamsWeighted;
    metrics.airplay = singleInputs!.airplay;
    metrics.jukebox = year <= 1958 ? clamp((singleInputs!.airplay * 0.06 + metrics.units * 0.0006) / 1e6 * 30, 0, 60) : 0; // r65：点唱机仅 1958 年及以前计入（1959 起已逐出 Hot 100）
  } else {
    // 专辑：纯销量按格式拆分（含渠道、定价弹性、签名/限量/官网版本）
    const fmts = release.formats.filter((f) => formatAvailable(f, year));
    const useFmts = fmts.length ? fmts : suggestFormats('album', year);
    const weights = useFmts.map((f) => {
      const edges = formatDemand(f, year);
      const sug = suggestedUnitPrice(f, year, release.certMult ?? 1);
      const act = actualPrice(release, f, sug);
      return edges * priceElasticityFactor(act, sug);
    });
    const totalW = sum(weights) || 1;
    const priceDemandIdxA = useFmts.reduce((t, f, i) => {
      const sug = suggestedUnitPrice(f, year, release.certMult ?? 1);
      const act = actualPrice(release, f, sug);
      return t + (weights[i] / totalW) * priceElasticityFactor(act, sug);
    }, 0);
    pureSalesBase *= priceDemandIdxA;
    let physicalUnits = 0, digitalUnits = 0;
    for (let i = 0; i < useFmts.length; i++) {
      const f = useFmts[i];
      const phys = isPhysicalFormat(f);
      const mixCh = phys ? physMix : digMix;
      let u = pureSalesBase * (weights[i] / totalW) * Math.max(0.15, mixCh.coverage * mixCh.demandMult);
      if (f === 'cdvd') u *= clamp(0.8 + (statsEff.charm + statsEff.stage) / 400, 0.8, 1.25); // 视觉双碟版更吃魅力与舞台
      u *= phys ? clamp(world.physicalMult, 0.25, 1.6) * chM.physicalDemand : clamp(world.digitalMult, 0.25, 1.6);
      const price = formatUnitPrice(s, release, f, year) * (phys ? physMix.priceMult : digMix.priceMult) * (1 - rd) * (release.signedEdition ? 1.08 : 1) * (release.limitedEdition ? 1.12 : 1) * (release.webStore ? 1.04 : 1);
      let unitCost = unitCostFor(f, year, release.certMult ?? 1) * (1 - ctx.financeDisc) * world.tariffMult * mfgCostMult;
      unitCost += phys ? (release.signedEdition ? 0.45 * scale : 0) + (release.limitedEdition ? 0.5 * scale : 0) : (release.signedEdition ? 0.12 * scale : 0) + (release.limitedEdition ? 0.15 * scale : 0);
      const gross = u * price;
      const cutStore = gross * mixCh.storeCut;
      const afterStore = gross - cutStore;
      const distCut = phys ? afterStore * chM.distShare * mixCh.distShareMult : 0;
      const rev = afterStore - distCut;
      storeCutCost += cutStore + distCut;
      const cost = u * unitCost;
      salesRevenue += rev;
      if (phys) physSalesNet += rev; else digSalesNet += rev;
      manufacturingCost += cost;
      metrics.formats.push({ formatId: f, units: u, revenue: rev, cost });
      if (phys) physicalUnits += u; else digitalUnits += u;
    }

    // 俱乐部渠道（1956–2008）：利润很薄但计入销量与认证
    let clubUnits = 0;
    if (release.clubCampaign && release.clubCampaign.weeksLeft > 0) {
      const elapsed = release.clubCampaign.totalWeeks - release.clubCampaign.weeksLeft;
      clubUnits = Math.round(release.clubCampaign.baseUnits * Math.pow(0.88, elapsed));
      const avgCost = useFmts.length ? useFmts.reduce((t, f) => t + formatCost(f, year), 0) / useFmts.length : 2.5 * scale;
      const clubCost = clubUnits * avgCost * 1.05 * (1 - ctx.financeDisc) * world.tariffMult;
      const clubRev = clubUnits * avgCost * 1.22;
      salesRevenue += clubRev;
      physSalesNet += clubRev;
      manufacturingCost += clubCost;
      metrics.clubUnits = clubUnits;
    }
    if (release.pressing) {
      const prA = pressingCap(release, metrics.formats, physicalUnits);
      physicalUnits = prA.physicalUnits; salesRevenue += prA.salesDelta; physSalesNet += prA.salesDelta; manufacturingCost += prA.mfgDelta;
    }
    // 首次有实体销量的当周建台账 + 每批次只收一次开机排产费（与单曲同口径）
    if (physicalUnits > 0 && !release.pressing) initFirstPressing(s, release, physicalUnits);
    if (physicalUnits > 0 && release.pressing && !release.pressing.setupFeePaid) {
      manufacturingCost += mfgSetupFee(s);
      release.pressing.setupFeePaid = true;
    }
    metrics.physicalUnits = physicalUnits;
    metrics.digitalUnits = digitalUnits;
    const pureUnits = physicalUnits + digitalUnits + clubUnits;
    metrics.units = pureUnits;

    // 交叉宣传印刷成本（每张实体内页夹带广告卡 +$0.08×scale；r53 修复：原代码误写为 380 美元/张）
    if (release.crossPromo && physicalUnits > 0) manufacturingCost += physicalUnits * 0.08 * scale * (1 - ctx.financeDisc);
    void salesPotential;

    // 关联单曲本周数据（按同企划、已发行的单曲）
    let linkedDigital = 0;
    const ls = { paid: 0, ad: 0, video: 0, weighted: 0, total: 0 };
    for (const r of s.releases) {
      if (r.kind !== 'single' || !r.launched || r.projectId !== release.projectId || !r.lastMetricsAbsWeek || r.lastMetricsAbsWeek !== absWeek) continue;
      if (release.editionType && r.releaseAbsWeek > release.releaseAbsWeek) continue;
      linkedDigital += r.metrics.digitalUnits;
      ls.paid += r.metrics.streamsPaid;
      ls.ad += r.metrics.streamsAd;
      ls.video += r.metrics.streamsVideo;
      ls.weighted += r.metrics.streamsWeighted;
      ls.total += r.metrics.streamsTotal;
    }
    linkedTrackDigitalSales = linkedDigital;
    linkedStreams.paid = ls.paid; linkedStreams.ad = ls.ad; linkedStreams.video = ls.video; linkedStreams.weighted = ls.weighted; linkedStreams.total = ls.total;

    // 专辑流媒体收入（按已选平台分配）
    if (year >= 2013 && release.streaming) {
      streamRevenue = streamRevenueFromPlatforms;
    }
    metrics.streamsPaid = albumStreams.paid; metrics.streamsAd = albumStreams.ad; metrics.streamsProgrammed = albumStreams.programmed; metrics.streamsVideo = albumStreams.video;
    metrics.streamsTotal = albumStreams.total; metrics.streamsWeighted = albumStreams.weighted;
    const radioFitF = genreFitLabel(release.genre, year);
    metrics.airplay = refs.airplay * 0.2 * Math.pow(fameIdx, 1.0) * release.radioMomentum * genreF * radioFitF * (banned ? 0.08 : 1) * world.airplayMult * explicitRadioMult * headBonus.revenueMult * fatigueMult * rng.range(0.95, 1.05)
      * ownedRadioPref.airplayMult * (teenIdol ? 0.72 : 1) * (countryFamily ? 1.14 : 1);
    metrics.jukebox = 0;
  }

  // 先行单曲为专辑蓄水：卖得越好、热度/榜单/电台越强，专辑 funnel 越高（专辑首周与早期销量加成）
  profMark('rel_formats', __p2);
  const __p3 = profStart();
  if (!isAlbum && release.singleRole === 'pre' && project) {
    const posPrev = release.lastSinglePos;
    const posBoost = posPrev ? Math.max(0, (101 - posPrev) / 100) : 0;
    const perf = clamp(metrics.units / 45000 + (release.heat / 100) * 0.55 + posBoost * 0.9 + clamp((metrics.airplay ?? 0) / 50, 0, 1) * 0.35, 0, 1.8);
    const gain = clamp(0.034 * perf, 0, 0.07);
    project.funnel = clamp(project.funnel + gain, 0, 1);
  }

  // ---------- 全球市场（仅计入销量与收入，不影响美国榜单点数与 RIAA 认证） ----------
  const physRevSum = metrics.formats.reduce((t, f) => t + (isPhysicalFormat(f.formatId) ? f.revenue : 0), 0);
  const totRevSum = metrics.formats.reduce((t, f) => t + f.revenue, 0);
  const physicalRevShare = totRevSum > 0 ? clamp(physRevSum / totRevSum, 0, 1) : 1;
  // r100.2：海外各市场等效销量沿用美国本周流媒体构成与专辑 TEA 单位（纯销量 + 流媒体折算 / TEA+SEA）
  const usStreamsWeek = {
    paid: metrics.streamsPaid ?? 0, ad: metrics.streamsAd ?? 0, video: metrics.streamsVideo ?? 0,
    programmed: metrics.streamsProgrammed ?? 0, total: metrics.streamsTotal ?? 0,
  };
  const albumTeaUnitsWeek = isAlbum ? Math.max(0, linkedTrackDigitalSales) / 10 : 0;
  const overseas = computeOverseas(s, artist, release, year, { usUnits: metrics.units, usSalesRevenue: salesRevenue, usStreamRevenue: streamRevenue, rng, isAlbum, physicalRevShare, albumLegCtx, usStreams: usStreamsWeek, albumTeaUnits: albumTeaUnitsWeek, overseasBaseUnits: isAlbum ? albumOverseasBaseUnits : undefined });
  metrics.overseasUnits = overseas.units;
  metrics.overseasEquivalentUnits = overseas.equivalentUnits;
  metrics.overseasRevenue = overseas.revenue;
  metrics.regions = overseas.regions.map((r) => ({ id: r.id, name: r.name, flag: r.flag, units: r.units, equivalentUnits: r.equivalentUnits, streamsTotal: r.streamsTotal, revenue: r.revenue, taste: r.taste }));
  salesRevenue += overseas.unitRevenue;
  streamRevenue += overseas.streamRevenue;
  growRegionPopFromSales(artist, overseas.regions, release.regionMarketing, s);
  // 记录本周各地区销量，供日本 O 榜 / 韩国销量榜排名使用（地区榜按纯销量；另存等效销量用于展示）
  release.regionWeekly = {
    absWeek,
    units: Object.fromEntries(overseas.regions.map((r) => [r.id, r.units])),
    equivalentUnits: Object.fromEntries(overseas.regions.map((r) => [r.id, r.equivalentUnits])),
  };
  // 各地区累计销量 / 总收入（作品页与榜单条目详情展示）；r100.2：2013 单曲 / 2014 专辑起按等效销量累计并封顶（市场饱和基线）
  release.regionCumUnits ??= {};
  release.regionCumRevenue ??= {};
  {
    for (const r of overseas.regions) {
      // r100.2：自然饱和曲线（r≤1 用 exp(-0.42r²)，r>1 乘 (2-r)²，绝对上限 2×名义）不再每周硬 clamp，保证 totalUnits = 各周等效销量之和且与 totalPureUnits + 流媒体折算一致；旧存档读档时由 clampRegionCumUnits 归一
      // r100.9：硬保险——任何情况下单作品在某市场的累计等效销量不得超过 2× 名义上限（2008 日本专辑 2.4M → 绝对上限 4.8M；绝不会出现 1000 万）
      {
        const __capNow = regionSalesCap(r.id, isAlbum ? 'album' : 'single', release.releaseYear || year) * 2;
        release.regionCumUnits[r.id] = Math.min(__capNow, (release.regionCumUnits[r.id] ?? 0) + r.equivalentUnits);
      }
      release.regionCumRevenue[r.id] = (release.regionCumRevenue[r.id] ?? 0) + r.revenue;
    }
  }

  // 制作人/母带等前期成本由 actions 直接扣现金，这里只算发行周运营账
  profMark('rel_overseas', __p3);
  const __p4 = profStart();
  // 版税与预付金回收 & 词曲版权
  const grossRecordRevenue = salesRevenue + streamRevenue;
  const royaltyRate = artist.contract.type === 'management' ? 0 : artist.contract.royalty;
  const collabTrack = project?.tracks.find((t) => t.id === release.trackIds[0]);
  const collabType = collabTrack?.feat?.collabType ?? 'feat';
  const collabShare = collabTrack?.feat ? (collabType === 'duet' ? 0.5 : collabType === 'and' ? 0.3 : 0.15) : 0;
  const collabCost = grossRecordRevenue * royaltyRate * collabShare;
  let royaltyOwed = grossRecordRevenue * royaltyRate * (1 - collabShare);
  const recoupable = artist.contract.type === 'full360' || artist.contract.type === 'recording' || artist.contract.type === 'indentured';
  if (recoupable && royaltyOwed > 0) {
    const room = Math.max(0, artist.contract.advance - artist.contract.recouped);
    const applied = Math.min(room, royaltyOwed);
    artist.contract.recouped += applied;
    royaltyOwed -= applied;
  }
  pubPool = grossRecordRevenue * PUB_RATE;
  // r100.8：词曲池按「署名」分账 —— 此前默认歌手就是词曲作者：
  //   外援/公司其他艺人写的歌、枪手代写的歌，歌手一分钱没写也照样拿走 (pubPool − companyPubShare)，
  //   买断的歌还让公司再掏一遍 writerShare。现在：
  //     · 本人词曲署名 → 池归歌手（作者），公司按合约 publishingShare 抽成，余下归歌手；
  //     · 外援/内部艺人 买断 → 池 100% 归公司（买断费企划阶段已付），歌手 0；
  //     · 外援/内部艺人 池分成 → 作者拿 writerShare（creditCost），余下归公司，歌手 0。
  const credit = project?.credit ?? (project ? ensureProjectCredit(s, project) : undefined);
  const artistWrote = artistWroteLyrics(project);
  const pubSplit = splitPublishingPool(pubPool, artist, artistWrote, credit, companyPubShareFor);
  const companyPubShare = pubSplit.companyShare;
  // r94：卖身契交叉抵押——只有本人词曲署名时，词曲收入中艺人/作者侧份额才计入预付金回收
  recoupAdvanceFromAncillary(artist, artistWrote ? companyPubShare : 0, artistWrote ? artist.contract.publishingShare : 0);
  // 制作人/词曲分账：制作人版税点数（外援持续分走 / 内部艺人较低点数）+ 词曲池分成（非本人署名且未买断时）
  let creditCost = 0;
  if (credit && release.category !== 'dvd') {
    if (credit.producerPoints > 0) creditCost += grossRecordRevenue * (credit.producerPoints / 100);
    creditCost += pubSplit.writerCost;
  }
  const royaltyCost = royaltyOwed + pubSplit.artistShare + creditCost + collabCost;
  // r81：全成本口径应计版税——艺人版税按全额计提，不因预付金抵扣（recoupment）而消失；词曲池与制作人点数同样计入
  const royaltyAccrued = grossRecordRevenue * royaltyRate + pubSplit.artistShare + creditCost;
  royaltyPaid = royaltyOwed;
  artist.contract.totalPaid = (artist.contract.totalPaid ?? 0) + royaltyOwed;

  // 宣传成本
  const promoCost = cEff.cost;
  // r71：发行 / 履约 / 代收 与 厂牌运营分摊（真实行业费用；压低虚高利润率）
  const distributionCost = distributionFeeFor({
    physicalNetSales: physSalesNet, digitalNetSales: digSalesNet, streamingRevenue: streamRevenue, overseasSalesNet: Math.max(0, overseas.unitRevenue ?? 0),
  });
  const overheadCost = labelOverheadFor(salesRevenue + streamRevenue);

  metrics.revenue = salesRevenue + streamRevenue;
  metrics.storeCost = storeCutCost;
  metrics.manufacturingCost = manufacturingCost;
  metrics.promoCost = promoCost;
  metrics.royaltyCost = royaltyCost;
  metrics.royaltyAccrued = royaltyAccrued;
  metrics.distributionCost = distributionCost;
  metrics.overheadCost = overheadCost;
  metrics.profit = metrics.revenue - manufacturingCost - promoCost - royaltyCost - distributionCost - overheadCost;
  metrics.streamsTotal = metrics.streamsTotal || 0;

  // 榜单点数 & 消费量
  if (!isAlbum) {
    const { points, breakdown } = buildPointsBreakdown(metrics, year);
    const eligible = singleChartEligible(release, year, week);
    // r64：1991 前没有 Recurrent 强制转出后，需要靠自然老化让超长老歌真正退出竞争（只衰减榜单点数，不影响流媒体/销量收入）
    // r1018：旧作翻红期（viralBoost.revival）豁免年龄衰减——翻红老歌可以正经回榜
    const revivingNow = !!release.viralBoost && release.viralBoost.weeksLeft > 0 && !!release.viralBoost.revival;
    const chartAgeMult = wk > 52 && !revivingNow ? Math.pow(0.94, Math.min(320, wk - 52)) : 1;
    metrics.points = eligible ? points * chartAgeMult : 0;
    if (chartAgeMult < 1) for (const b of breakdown) { b.points *= chartAgeMult; }
    metrics.breakdown = breakdown;
    // r100.2：单曲等效销量（真实销量口径，不是点数）：2013+ = 纯销量 + 点播音频流/100（2013–2015）或 /150（2016+）；2013 前 = 纯销量
    const onDemandAudio = Math.max(0, (metrics.streamsPaid ?? 0) + (metrics.streamsAd ?? 0));
    metrics.equivalentUnits = singleEquivalentUnits(year, metrics.units, onDemandAudio);
    release.chartEligible = eligible;
    // 认证折算销量（r67 RIAA 时间线：2013-05-09 起单曲计入点播流，2013–2015 为 100 流 = 1，2016 起 150 流 = 1；程序化被动流不计）
    const onDemandStreams = Math.max(0, onDemandAudio + (metrics.streamsVideo ?? 0));
    const certUnits = riaaCertUnitsFor(year, 'single', { units: metrics.units, onDemandStreams });
    metrics.certifiedUnits = certUnits;
  } else {
    // Billboard 200 口径：唱片俱乐部（邮购/会员直邮）销量不计入榜单消费量（SoundScan 不统计俱乐部销量）；仅认证与累计销量计入
    const clubExcluded = metrics.clubUnits ?? 0;
    const chartPureUnits = Math.max(0, metrics.units - clubExcluded);
    const { chartUnits, tea, sea } = computeAlbumChart(year, chartPureUnits, linkedTrackDigitalSales, linkedStreams, albumStreams, release.certMult ?? 1);
    // r100：移除「专辑 104 周后 ×0.95^周数」的强制衰老——现实中 Dark Side 1000 周、Thriller 747 周、Adele 21 549 周；
    // 1991–2009 的目录专辑规则由 billboard200CatalogExcluded 处理，其余年代让真实销量/流媒体长尾与 200 名竞争自然决定在榜寿命
    const albumAgeMult = 1;
    const albumAiOk = !release.ai || aiChartEligible(release.ai, year);
    metrics.chartUnits = albumAiOk ? chartUnits * albumAgeMult : 0;
    metrics.tea = tea;
    metrics.sea = sea;
    metrics.points = albumAiOk ? chartUnits * albumAgeMult : 0;
    // r100.2：专辑等效销量（含流媒体折算）：2014+ = 纯销量（含俱乐部）+ TEA（10 首数字单曲=1 张）+ SEA（按年代权重）；2014 前 = 纯销量
    metrics.equivalentUnits = year >= 2014 ? (metrics.units + tea + sea) : metrics.units;
    metrics.breakdown = albumAiOk ? buildAlbumBreakdown(year, metrics, release.certMult ?? 1) : [];
    release.chartEligible = albumAiOk;
    // 认证：r67 按 RIAA 真实时间线——专辑销量（含俱乐部邮购，多碟 ×mult）+ 2016-02 起的 TEA（10 首曲目下载 = 1）与 SEA（1500 次点播流 = 1）；
    // 2016 前专辑认证不计曲目下载与流媒体；点播流 = 付费 + 广告 + 官方视频，不含程序化被动流。
    const mult = release.certMult ?? 1;
    const albumOnDemand = Math.max(0, (albumStreams.paid ?? 0) + (albumStreams.ad ?? 0) + (albumStreams.video ?? 0));
    const linkedOnDemand = Math.max(0, (linkedStreams.paid ?? 0) + (linkedStreams.ad ?? 0) + (linkedStreams.video ?? 0));
    const certUnits = riaaCertUnitsFor(year, 'album', {
      units: metrics.units,
      onDemandStreams: albumOnDemand + linkedOnDemand,
      trackSales: linkedTrackDigitalSales,
      discMult: mult,
    });
    metrics.certifiedUnits = certUnits;
  }

  // r71：流媒体发酵（每周累积；收藏率、周环比留存、编辑歌单 / Discovery Mode / 短视频网红扩散推动；成熟时播报）
  if (year >= 2015 && release.streaming && !release.soldCatalog) {
    const prevHistRec = release.history.length ? release.history[release.history.length - 1] : undefined;
    const discState = release.discovery ?? (release.discovery = {});
    const dTier = discState.tier;
    const dStrength = discState.strength ?? 0.7;
    const editorialActiveNow = year >= 2017 && !!dTier && dTier !== 'none' && editorialWeekBoost(dTier, wk, dStrength) > 0;
    const sf = streamingFermentStep({
      prev: discState.ferment ?? 0,
      weeksSinceRelease: wk,
      weekStreams: metrics.streamsTotal ?? 0,
      prevWeekStreams: prevHistRec?.streamsTotal,
      saveRate: estimateSaveRate(calloutQuality, calloutHook),
      quality: calloutQuality, hook: calloutHook,
      editorialActive: editorialActiveNow, editorialTier: dTier,
      discoveryMode: !!discState.discoveryMode,
      viralActive: (release.viralBoost?.weeksLeft ?? 0) > 0,
      tiktokOn: (release.campaign.levels.tiktok ?? 0) > 0,
      creatorOn: (release.campaign.levels.creator ?? 0) > 0,
    });
    discState.ferment = sf.value;
    discState.fermentPeak = Math.max(discState.fermentPeak ?? 0, sf.value);
    if (sf.matured && (discState.fermentMilestone ?? 0) < 70) {
      discState.fermentMilestone = 70;
      release.heat = clamp(release.heat + 5, 0, 100);
      news(s, `🧪 ${artist.name}《${release.title}》流媒体发酵成熟（${sf.level.label} ${sf.value.toFixed(0)}）`, 'good',
        `《${release.title}》靠收藏率与听众留存持续发酵（发酵值 ${sf.value.toFixed(0)}/100）：${sf.factors.slice(0, 3).join('、')}。算法长尾延长——Discover Weekly 最高延至 16 周、额外流媒体约 +${Math.round(sf.value * 0.16)}%，并让电台节目总监更愿意主动加播。`,
        'player', '🧪');
    }
  }

  // ---------- 写回累计数据 ----------
  profMark('rel_points', __p4);
  const __p5 = profStart();
  let __pw = profStart();
  if (platformLines.length) metrics.platforms = platformLines.map((l) => ({ id: l.id, name: l.name, streams: l.streams, revenue: l.revenue }));
  release.metrics = metrics;
  release.lastMetricsAbsWeek = absWeek;
  // r57：特别版本的累计销量 / 流媒体 / 认证并入原版（bookRel = 原版）；收入 / 成本 / 版税仍记在版本自身，避免重复计入
  const bookRel = mergeTarget ?? release;
  release.totalRevenue += metrics.revenue;
  release.totalCost += metrics.manufacturingCost + metrics.promoCost + (metrics.distributionCost ?? 0) + (metrics.overheadCost ?? 0);
  release.totalRoyalties += royaltyCost;
  release.totalRoyaltyAccrued = (release.totalRoyaltyAccrued ?? 0) + royaltyAccrued;
  // r100.2：自然饱和曲线下累计自然逼近上限（约 0.70×名义上限封顶）；每周不再硬 clamp，保证 totalUnits = 各周等效之和且与 totalPureUnits + 流媒体折算一致
  bookRel.totalUnits = (Number.isFinite(bookRel.totalUnits) ? (bookRel.totalUnits as number) : 0) + metrics.equivalentUnits;
  bookRel.totalPureUnits = (Number.isFinite(bookRel.totalPureUnits) ? (bookRel.totalPureUnits as number) : 0) + metrics.units;
  // 公司历史累计销量（全球口径，用于制造网络升级 / 渠道合约门槛）：r100.2 起流媒体时代按等效销量（含折算）累加美国 + 海外；旧存档/NaN 安全
  s.label.totalUnits = (Number.isFinite(s.label.totalUnits) ? s.label.totalUnits : 0) + metrics.equivalentUnits + (Number.isFinite(metrics.overseasEquivalentUnits) ? (metrics.overseasEquivalentUnits as number) : (Number.isFinite(metrics.overseasUnits) ? metrics.overseasUnits : 0));
  bookRel.totalStreams = (bookRel.totalStreams ?? 0) + metrics.streamsTotal;
  bookRel.totalVideoStreams = (bookRel.totalVideoStreams ?? 0) + metrics.streamsVideo;
  bookRel.totalAirplay = (bookRel.totalAirplay ?? 0) + metrics.airplay;
  if (cEff.mvOn) bookRel.mvWeeks = (bookRel.mvWeeks ?? 0) + 1;
  if (metrics.clubUnits) bookRel.totalClubUnits = (bookRel.totalClubUnits ?? 0) + (metrics.clubUnits ?? 0);
  // 认证累计 & 升级（特别版本计入原版认证，由原版统一发认证新闻）
  bookRel.totalCertUnits = (bookRel.totalCertUnits ?? 0) + (metrics.certifiedUnits ?? 0);
  const lv = certLevelFromUnits(bookRel.totalCertUnits);
  if (lv > (bookRel.lastCertLevel ?? 0)) {
    bookRel.lastCertLevel = lv;
    const label = certLabelFromLevel(lv);
    const extra = (bookRel.certMult ?? 1) > 1 ? `（多碟认证 ×${bookRel.certMult}）` : '';
    const edNote = mergeTarget ? '（含豪华版 / 现场版 / 纪念版等特别版本销量）' : '';
    news(s, `🏆 《${bookRel.title}》获得「${label}」认证${extra}！`, 'good', `${artist.name} 的《${bookRel.title}》累计认证销量达到 ${fmtNum(bookRel.totalCertUnits)} 单位${edNote}，获得「${label}」唱片认证。`, 'player', '💿');
    // r67：认证喜报带来小脉冲——知名度、话题度与粉丝盘/死忠转化（单周聚合不重复复利；按认证档位递增）
    artist.fame = clamp(artist.fame + (lv >= 11 ? 1.2 : lv >= 2 ? 0.8 : 0.45), 0, 100);
    artist.buzz = clamp((artist.buzz ?? 25) + (lv >= 11 ? 5 : lv >= 2 ? 2 : 1.2), 0, 100);
    artist.happiness = clamp(artist.happiness + 3, 0, 100);
    queueFans(
      artist,
      1 + (lv >= 11 ? 0.006 : lv >= 2 ? 0.003 : 0.0012),
      lv >= 11 ? 0.006 : lv >= 2 ? 0.0025 : 0.001,
      lv >= 2 ? 0.0007 : 0.0003,
    );
  }
  // r57：把特别版本本周的销量 / 流媒体 / 榜单点数 / 海外地区销量并入原版（Billboard 200 与地区榜只保留原版一个条目）
  if (mergeTarget) mergeEditionWeekIntoOriginal(mergeTarget, release, metrics, year, absWeek);

  // 艺人粉丝/知名度/身心变化
  // r58 写实化：此前把宣传曝光倍率（最高 1.2）直接乘在全部存量粉丝上，且每周复利——新人投一轮宣传几周就能从 1 万粉滚到几百万、几年封顶 6000 万。
  // 现在粉丝增长来自「曝光带来的新增受众 × 作品实际表现（榜单 / 热度）」，每周有明确上限（≤ +3.5%），存量粉丝不再被重复乘倍。
  profMark('relw_accum', __pw); __pw = profStart();
  // r66：涨粉与真实听众触达（流媒体/电台听众/销量）挂钩；触达越高，新增粉丝与死忠转化越强
  const audSig66 = audienceSignalFor(year, metrics.streamsTotal, metrics.airplay, metrics.units);
  const fanGrowthRate = releaseWeeklyFanRate({ fansPct: cEff.fansPct, fanGrowthMod: cmod.fanGrowth, inCycle, heat: release.heat, chartPos: lastPos, isHoliday, year, streams: metrics.streamsTotal, airplay: metrics.airplay, units: metrics.units });
  queueFans(artist, 1 + fanGrowthRate, (inCycle ? 0.0025 : 0) + audSig66 * 0.004, 0.0006 + (inCycle ? 0.0005 : 0) + (touringNow ? 0.0015 : 0) + audSig66 * 0.0035);
  // 宣传曝光带来的知名度增长同样递减：名气越高越难再涨，且幅度下调（此前每周固定加总，几年没有热单也能刷到 100 知名度）
  const fameRoom = clamp(1 - artist.fame / 100, 0.06, 1);
  // r64：宣传曝光带来的知名度增长必须结合作品实际热度/榜单表现；糊作不能靠挂机宣传刷成巨星
  const workBuzz = clamp(0.22 + 0.58 * clamp(release.heat / 100, 0, 1) + (lastPos != null && lastPos <= 100 ? 0.2 : 0), 0.18, 1.15);
  artist.fame = clamp(artist.fame + cEff.fameGain * 0.16 * workBuzz * (0.32 + 0.68 * fameRoom), 0, 100);
  artist.stress = clamp(artist.stress + cEff.stress, 0, 100);
  artist.energy = clamp(artist.energy - cEff.energy, 0, 100);

  // 交叉宣传：实体专辑每周为被宣传对象导流
  if (isAlbum && release.crossPromo && metrics.physicalUnits > 0) {
    const perf = metrics.physicalUnits;
    if (release.crossPromo.targetKind === 'project') {
      const tp = findProjectById(s, release.crossPromo.targetId);
      if (tp && tp.status !== 'released' && tp.status !== 'abandoned' && tp.id !== release.projectId) {
        tp.preHype = clamp(tp.preHype + Math.min(1.4, perf / 14000), 0, 32);
      }
    } else {
      const tr = findReleaseById(s, release.crossPromo.targetId);
      if (tr && tr.id !== release.id && tr.launched) {
        tr.heat = clamp(tr.heat + Math.min(2.6, perf / 11000), 0, 100);
      }
    }
  }

  // 完善跨渠道关系：专辑发行带动先行曲；俱乐部倒计时等
  if (isAlbum) project && (project.preHype = clamp(project.preHype, 0, 32));

  // 热度演化（使用上周榜单名次；名次由 charts 步骤回写）
  let singleHeatSupport = 0;
  if (!isHoliday || season > 0.01) {
    // 热度不是永动机：榜单名次只提供有限的热度回流（此前 #1 每周 +12 热度，配合 0.82+ 留存率把热度锁死在 100，
    // 一旦登顶就永远不掉，新人专辑也能霸榜一年）；同时发行 6 周后新作效应消退、热度留存率逐步下降。
    const chartGain = lastPos == null ? 0 : lastPos === 1 ? 4 : lastPos <= 5 ? 2.6 : lastPos <= 10 ? 1.8 : lastPos <= 20 ? 0.9 : lastPos <= 40 ? 0.3 : 0;
    const radioGain = clamp(release.radioMomentum, 0, 1.2) * (year < 2013 ? 1.7 : 0.85);
    // r99：歌曲也会听腻退热——发行 6 周后新鲜感流失加快，高热歌曲叠加“听腻”折减；即使热度仍高，流媒体/销量也会随歌龄衰减
    const fatigueAge = Math.max(0, wk - 6);
    // r100.4：慢热型单曲靠电台/歌单持续发酵，热度留存更高、听腻折减更慢（长尾磨榜）
    const ageHeatFade = Math.min(0.2, fatigueAge * 0.0055 + Math.max(0, release.heat - 70) * 0.0012) * (slowburn ? 0.5 : 1);
    const retention = clamp((hasTrait(artist, 'hype') ? 0.86 : 0.82) + (inCycle ? 0.015 : 0) + (hasTrait(artist, 'slowburn') ? 0.05 : 0) + (countryFamily ? 0.03 : 0) - ageHeatFade, 0.42, 0.94);
    const listenerFatiguePenalty = !isAlbum && wk > 8 ? Math.min(11, (wk - 8) * 0.5 + Math.max(0, release.heat - 60) * 0.08) : 0;
    // r91：打单维持专辑热度——同企划在宣单曲按当周名次 / 热度 / 电台每周为专辑补热（单曲退热后补热随之消失）
    if (isAlbum && !release.editionType && !release.compilation && release.category !== 'dvd') {
      singleHeatSupport = albumSingleHeatSupport(s, release, absWeek);
    }
    let newHeat = release.heat * retention + cEff.heatGain + chartGain + radioGain + (release.viralBoost?.heatBoost ?? 0) + (inCycle ? 0.9 : 0) + platformDiscovery * 10 + singleHeatSupport + ((artist.buzz ?? 20) - 20) * 0.012 - listenerFatiguePenalty - (fatigueVal > 65 ? 0.6 : 0);
    if (wk === 0 && rev && rev.mediaScore >= 78) newHeat += 3;
    if (release.reissueGlow) newHeat += 5;
    release.heat = clamp(newHeat, 0, 100);
  }

  // 写本周历史
  profMark('relw_fansheat', __pw); __pw = profStart();
  const rec: ReleaseWeekRecord = {
    absWeek, year, week, units: metrics.units, equivalentUnits: metrics.equivalentUnits, clubUnits: metrics.clubUnits ?? 0, streamsTotal: metrics.streamsTotal, airplay: metrics.airplay,
    revenue: metrics.revenue, profit: metrics.profit, heat: Math.round(release.heat),
    ...(isAlbum ? {
      promoLiftPct: Math.round(albumPromoLiftFrac * 1000) / 10,
      funnelLiftPct: Math.round(albumFunnelLiftFrac * 1000) / 10,
      preHypeLiftPct: Math.round(albumPreHypeLiftFrac * 1000) / 10,
      heatSupport: Math.round(singleHeatSupport * 10) / 10,
    } : {}),
  };
  release.history.push(rec);
  if (release.history.length > 520) release.history.shift();
  if (release.history.length === 1 && wk === 13500) release.history.length = 0;

  // 计入财务报告（唱片事业部）；曲库已出售的作品不再为公司贡献收入/成本
  if (!release.soldCatalog) {
    report.revenueTotal += metrics.revenue;
    report.salesRevenue += salesRevenue;
    report.streamingRevenue += streamRevenue;
    report.channelCuts = (report.channelCuts ?? 0) + storeCutCost;
    report.costTotal += metrics.manufacturingCost + metrics.promoCost + royaltyCost + distributionCost + overheadCost;
    report.manufacturing += metrics.manufacturingCost;
    report.promotion += metrics.promoCost;
    report.royalties += royaltyCost;
    report.distributionCost = (report.distributionCost ?? 0) + distributionCost;
    report.overheadCost = (report.overheadCost ?? 0) + overheadCost;
    report.byRelease.push({
      releaseId: release.id, title: release.title, kind: release.kind, revenue: metrics.revenue,
      manufacturing: metrics.manufacturingCost, royalties: royaltyCost, promo: metrics.promoCost, distribution: distributionCost, overhead: overheadCost, profit: metrics.profit, units: metrics.units,
    });
    report.divisions.label.revenue += metrics.revenue;
    report.divisions.label.costs += metrics.manufacturingCost + metrics.promoCost + royaltyCost + distributionCost + overheadCost;
    artist.history.totalRevenue += metrics.revenue;
    artist.contract.totalEarned = (artist.contract.totalEarned ?? 0) + metrics.revenue;
  } else {
    metrics.revenue = 0; metrics.manufacturingCost = 0; metrics.promoCost = 0; metrics.royaltyCost = 0; metrics.distributionCost = 0; metrics.overheadCost = 0; metrics.profit = 0;
  }
  artist.history.totalUnits += metrics.equivalentUnits ?? metrics.units;

  // r65：电台口碑每周演化——节目总监与听众测试（callout）基于歌曲质量/抓耳度给分：
  // 正 callout（优质+热度）提升口碑；负 callout（低质却靠买量/强推占据电台时段）会被移出 power rotation、口碑下降；
  // 长期冷场/封杀/短命热单同样影响口碑。纯函数导出，便于回归测试。
  if (!release.soldCatalog) {
    const drRadio = releaseRadioRepDelta({
      kind: release.kind, weeksSinceRelease: release.weeksSinceRelease, radioMomentum: release.radioMomentum, heat: release.heat,
      banned: (artist.radioBanWeeks ?? 0) > 0, quality: calloutQuality, hook: calloutHook,
    });
    if (drRadio !== 0) bumpRadioRep(artist, drRadio);
  }

  // 递减各种周计数器
  profMark('relw_historyreport', __pw); __pw = profStart();
  if (release.dropBoostWeeks && release.dropBoostWeeks > 0) release.dropBoostWeeks -= 1;
  if (release.djSupportWeeks && release.djSupportWeeks > 0) release.djSupportWeeks -= 1;
  if (release.viralBoost) { release.viralBoost.weeksLeft -= 1; if (release.viralBoost.weeksLeft <= 0) delete release.viralBoost; }
  if (release.salesBoost) { release.salesBoost.weeksLeft -= 1; if (release.salesBoost.weeksLeft <= 0) delete release.salesBoost; }
  if (release.reissueGlow) release.reissueGlow = false;
  if (release.clubCampaign) { release.clubCampaign.weeksLeft -= 1; if (release.clubCampaign.weeksLeft <= 0) delete release.clubCampaign; }
  if (release.regionMarketing) {
    for (const rid of Object.keys(release.regionMarketing)) {
      const mk = release.regionMarketing[rid];
      mk.weeksLeft -= 1;
      if (mk.weeksLeft <= 0) delete release.regionMarketing[rid];
    }
  }

  // r42：美国单曲拍台 & 逐台表现（在 metrics/heat/周计数器之后处理；拍台会提高下周 radioMomentum 并写 DJ 余温）
  profMark('relw_counters', __pw); __pw = profStart();
  if (!isAlbum && !release.soldCatalog) {
    const radioRes = processUsRadioWeek(s, release, artist, rng, { absWeek, year, week, airplay: metrics.airplay, report: ctx.report, calloutScore, quality: calloutQuality, hook: calloutHook });
    if (radioRes?.fermentNews) {
      news(s, radioRes.fermentNews.title, radioRes.fermentNews.tone, radioRes.fermentNews.text, 'player', '🔥');
    }
    if (radioRes?.buyScandal) {
      news(s, radioRes.buyScandal.title, 'bad', radioRes.buyScandal.text, 'player', '💸');
    }
    if (radioRes?.manualTrip) {
      const trip = radioRes.manualTrip;
      const log = radioRes.log;
      news(s, `🎙️ 拍台周报：${artist.name}《${release.title}》${log.planLabel ?? '电台拍台'}`, log.adds > 0 ? 'good' : 'info',
        `本周走访 ${log.visits} 家电台（${trip.label}）：拍台新增加播 ${trip.adds} 家、有机加播 ${log.organicAdds} 家；当前 ${log.activeStations} 家电台在播，本周电台听众 ${log.audienceM.toFixed(1)} M。${log.momentumBoost ? `电台 momentum 额外 +${(log.momentumBoost * 100).toFixed(1)}%。` : ''}逐台表现与本周拍台行程见作品页「📻 电台拍台」。`,
        'player', '🎙️');
    }
  }

  // r62：专辑发行后的 filler 翻红判定（在 metrics / heat / 历史写完之后；仅原始专辑 / EP）
  if (isAlbum && !release.editionType && !release.compilation && release.category !== 'dvd' && project) {
    rollFillerBreakout(s, release, project, rng, metrics, artist);
  }

  // 供排版/其他模块使用（避免未使用告警）
  profMark('relw_radio', __pw); __pw = profStart();
  profMark('rel_write', __p5);
  void linkedTrackDigitalSales;
}

/** 计算专辑榜单消费量与拆分（含 2020s 实销 + TEA + SEA 规则） */
export function computeAlbumChart(
  year: number,
  pureUnits: number,
  digitalSingleSales: number,
  linked: { paid: number; ad: number; video: number; weighted: number },
  albumOwn: { paid: number; ad: number; video: number; programmed: number; total: number; weighted: number },
  certMult: number,
): { chartUnits: number; tea: number; sea: number } {
  void certMult;
  const mode = albumModeFor(year);
  if (mode === 'pure') return { chartUnits: pureUnits, tea: 0, sea: 0 };
  const tea = digitalSingleSales / 10;
  // r67：统一走 eras.albumSeaUnits（单一事实来源）——2027 年按 Billboard 2027 规则（r92 精确校准：付费 1000 / 广告与视频 1500）。
  // 此前此处 2026+ 全部沿用 1000/2500，与 albumSeaUnits 和规则说明不一致（2027 年 YouTube 回归后视频也应按 2027 规则计）。
  const sea = albumSeaUnits(year, {
    paid: linked.paid + albumOwn.paid,
    ad: linked.ad + albumOwn.ad,
    video: linked.video + albumOwn.video,
  });
  return { chartUnits: pureUnits + tea + sea, tea, sea };
}

export function buildAlbumBreakdown(year: number, metrics: WeekMetrics, certMult: number): PointsPart[] {
  const mode = albumModeFor(year);
  const parts: PointsPart[] = [];
  const club = metrics.clubUnits ?? 0;
  // Billboard 200 口径不含俱乐部走量（俱乐部只计入 RIAA 认证与累计销量）
  const pure = Math.max(0, metrics.units - club);
  const tea = metrics.tea ?? 0;
  const sea = metrics.sea ?? 0;
  const total = metrics.chartUnits ?? pure + tea + sea;
  parts.push({ key: 'pure', label: mode === 'pure' ? '纯专辑销量（Billboard 口径，不含俱乐部）' : '纯专辑销量（不含俱乐部）', metric: pure, metricLabel: `张${certMult > 1 ? ` · 多碟 ×${certMult}` : ''}`, coefficient: 1, points: pure, share: total > 0 ? pure / total : 0 });
  if (mode !== 'pure') {
    parts.push({ key: 'tea', label: 'TEA 曲目折算', metric: tea, metricLabel: '张', coefficient: 1, points: tea, share: total > 0 ? tea / total : 0 });
    parts.push({ key: 'sea', label: 'SEA 流媒体折算', metric: sea, metricLabel: '张', coefficient: 1, points: sea, share: total > 0 ? sea / total : 0 });
  }
  if (club > 0) {
    parts.push({ key: 'club', label: '唱片俱乐部走量（不计 Billboard 200，仅认证/累计销量）', metric: club, metricLabel: '张', coefficient: 0, points: 0, share: 0 });
  }
  return parts;
}

/* ------------------------------- 发行启动（初始热度、评分、打单期） ------------------------------- */

export function launchRelease(s: GameState, release: Release, ctx: WeekCtx): void {
  if (release.launched) return;
  release.launched = true;
  release.releaseAbsWeek = ctx.absWeek;
  release.releaseYear = ctx.year;
  release.weeksSinceRelease = 0;
  const artist = findArtistById(s, release.artistId);
  if (!artist) return;
  const project = findProjectById(s, release.projectId);
  // r52：合约专辑承诺——原创录音室专辑首发上线时登记交付（现场/混音/精选/再版/DVD 不计入）
  const albumDelivery = recordAlbumDelivery(s, artist, project, release);
  if (albumDelivery.counted) {
    const info = albumDelivery.info;
    if (albumDelivery.completedNow) {
      const termNote = info.termExpired
        ? '合约期也已届满，艺人将在近期离队。'
        : '剩余合约期只能安排巡演、现场演出与商务通告等非录音活动；如需继续发片，请续签新约或谈判追加专辑承诺。';
      news(s, `📝 ${artist.name} 已交齐合约专辑承诺（${info.delivered}/${info.required} 张）`, 'good', `《${release.title}》正式上线，${artist.name} 完成了合约要求的 ${info.required} 张原创录音室专辑。${termNote}`, 'player', '📝');
    } else {
      news(s, `💿 ${artist.name} 交付合约专辑《${release.title}》（${info.delivered}/${info.required} 张）`, 'info', `合约内还需交付 ${info.left} 张原创录音室专辑（现场/混音/精选/再版不计入）。`, 'player', '💿');
    }
  }
  const comp = release.compilation;
  const isAlbum = release.kind === 'album';
  const isHoliday = !!release.isHoliday;
  const cEff = campaignEffects(s, release, artist, isAlbum, ctx.world);

  // 评分
  if (release.kind === 'single') {
    const track = project?.tracks.find((t) => t.id === release.trackIds[0]);
    if (track && project) {
      release.review = generateSingleReview(ctx.rng, artist, track, project, release.genre, ctx.year);
    }
  } else {
    if (comp) {
      // 精选/合集：构建虚拟企划评分
      const pseudo: Project = {
        id: 'comp', artistId: artist.id, title: release.title, type: 'album', genre: release.genre, theme: comp.kind === 'label' ? '时代呼声' : '怀旧', cover: release.cover,
        status: 'finished', createdAbsWeek: ctx.absWeek, createdYear: ctx.year, weeksTotal: 1, weeksLeft: 0, progress: 100, producerId: '', studioTier: 1,
        ghostWriter: false, approach: comp.kind === 'label' ? 'standard' : 'polish', cohesion: comp.kind === 'label' ? 72 : 78, funnel: 0, weeklyCost: 0, totalCost: 0, energyDrain: 0,
        notes: [], trackCount: comp.trackTitles.length, tracks: comp.trackTitles.map((t, i) => ({ id: `c${i}`, title: t, trackNo: i + 1, quality: comp.avgQuality, hook: comp.avgHook, durationSec: 220, note: '' })),
        mastered: true, preHype: 0, autoRelease: false, preSinglesReleased: 0, tempoLabel: '', moodLabel: '',
      };
      const rv = generateAlbumReview(ctx.rng, artist, pseudo, release.genre, ctx.year);
      // 精选集：粉丝向加分、媒体向减分；合集：中性
      if (comp.kind === 'greatest') { rv.mediaScore = clamp(rv.mediaScore - 6, 15, 99); rv.userScore = clamp(round(rv.userScore + 0.7, 1), 1, 9.9); rv.mediaLabel = rv.mediaScore >= 85 ? '口碑爆棚' : rv.mediaScore >= 74 ? '普遍好评' : rv.mediaScore >= 60 ? '评价尚可' : rv.mediaScore >= 45 ? '褒贬不一' : '恶评如潮'; rv.userLabel = rv.userScore >= 8.6 ? '爱不释手' : rv.userScore >= 7.3 ? '非常好听' : rv.userScore >= 5.9 ? '还算顺耳' : rv.userScore >= 4.3 ? '褒贬不一' : '差评一片'; }
      release.review = rv;
    } else if (project) {
      release.review = generateAlbumReview(ctx.rng, artist, project, release.genre, ctx.year);
      if (release.editionType === 'live') {
        release.review.mediaScore = clamp(release.review.mediaScore - 4, 15, 99);
        release.review.userScore = clamp(round(release.review.userScore + 0.5, 1), 1, 9.9);
        release.review.mediaLabel = release.review.mediaScore >= 85 ? '口碑爆棚' : release.review.mediaScore >= 74 ? '普遍好评' : release.review.mediaScore >= 60 ? '评价尚可' : release.review.mediaScore >= 45 ? '褒贬不一' : '恶评如潮';
        release.review.userLabel = release.review.userScore >= 8.6 ? '爱不释手' : release.review.userScore >= 7.3 ? '非常好听' : release.review.userScore >= 5.9 ? '还算顺耳' : release.review.userScore >= 4.3 ? '褒贬不一' : '差评一片';
      }
    }
  }
  if (release.review) {
    const exLvL = normalizeExplicitLevel(release.explicitLevel ?? project?.explicitPlan, release.releaseYear ?? s.date.year);
    const hardG = ['hiphop', 'punk', 'metal', 'rock', 'rnb', 'grunge'].includes(release.genre);
    if (exLvL === 'explicit' && hardG) release.review.userScore = clamp(Math.round((release.review.userScore + 0.2) * 10) / 10, 1, 9.9);
    if (exLvL === 'clean' && hardG) release.review.userScore = clamp(Math.round((release.review.userScore - 0.15) * 10) / 10, 1, 9.9);
    if (exLvL === 'both') release.review.userScore = clamp(Math.round((release.review.userScore + 0.08) * 10) / 10, 1, 9.9);
    if ((artist.mediaPenaltyWeeks ?? 0) > 0) release.review.mediaScore = clamp(release.review.mediaScore - 6, 15, 99);
    release.review.mediaLabel = mediaLabel(release.review.mediaScore);
    release.review.userLabel = userLabel(release.review.userScore);
    artist.publicRep = clamp((artist.publicRep ?? 55) + ((release.review.mediaScore - 65) / 100) * 0.25, 0, 100);
    artist.fandomRep = clamp((artist.fandomRep ?? 55) + (release.review.userScore - 6.8) * 0.2, 0, 100);
  }
  if (release.review) {
    s.reviews.unshift({
      id: `rv${s.seq++}`, releaseId: release.id, kind: release.kind, title: release.title, artist: artist.name, artistId: artist.id,
      cover: release.cover, absWeek: ctx.absWeek, year: ctx.year, week: ctx.week, ...release.review,
    });
    if (s.reviews.length > 120) s.reviews.length = 120;
    if (!release.localReviews) release.localReviews = genLocalReviews(s, release, ctx.rng);
  }

  // 初始热度
  let heat0 = 22 + artist.fame * 1.1 + cEff.heatGain * 3.6 + (isAlbum ? 6 : 8) + (artist.buzz ?? 15) * 0.08 + ((artist.publicRep ?? 55) - 50) * 0.06 - (artist.fatigue ?? 10) * 0.16 + (isTouringNow(s, artist) ? 4 : 0);
  if (release.heat > 0) heat0 = Math.max(heat0, release.heat);
  if (artist.traits.includes('hype') || artist.traits.includes('drama')) heat0 += 5;
  if (release.review) {
    if (release.review.userScore >= 8.2) heat0 += 3;
    if (release.review.mediaScore >= 80) heat0 += 2;
  }
  if (release.singleRole === 'pre') heat0 += 2;
  if (release.kind === 'single' && release.salesPlan === 'radio_first') heat0 -= 3;
  if (isHoliday) heat0 = Math.min(heat0, 30);
  release.heat = clamp(heat0, 12, 100);

  // 初始电台 momentum（电台需要时间累积，首周远低于稳态）
  const radioStart = 0.05 + cEff.radioPromo * 0.2 + ctx.world.ownedRadioGroups * 0.02 + (statusFactorInline(artist) - 1) * 0.1 + ((artist.publicRep ?? 55) - 50) * 0.0018 + (artist.buzz ?? 15) * 0.0006 + (radioRepOf(artist) - 50) * 0.0022;
  release.radioMomentum = clamp(radioStart, 0.02, 0.6);

  // 日本市场：精选集极受欢迎，但会透支未来买气——伤卖气；普通新作首周也会消耗一部分卖气
  if (comp?.kind === 'greatest' && !release.editionType) {
    const b0 = japanBaiqiOf(artist);
    const drop = clamp(7 + b0 * 0.24, 7, 30);
    artist.japanBaiqi = clamp(b0 - drop, 3, 100);
    if (s.date.year >= 1968 || true) {
      news(s, `🇯🇵 日本市场：${artist.name}推出精选集，卖气下滑`, 'info', `精选集在日本历来最好卖，但老歌打包发行透支了歌迷的购买欲——${artist.name}的日本「卖气」从 ${Math.round(b0)} 降至 ${Math.round(artist.japanBaiqi)}（卖气决定之后新作在日本的首周爆发力）。`, 'player', '💿');
    }
  } else if (artist.japanBaiqi == null) {
    artist.japanBaiqi = 20;
  }
  // 预拍 MV 随发行同步上线（发行向导已付费）：首播热度、点击与后续数周流媒体/销量加成
  if (release.plannedMvs?.length) applyPlannedMvsOnLaunch(s, ctx.rng, release);

  // 打单带动：先行单曲为专辑蓄水（funnel/preHype）；后续单曲让已发行专辑回温、销量上扬（r95：宣传单不占正式打单/蓄水/回温，靠自身成绩冲榜）
  if (project && release.kind === 'single' && !release.editionType && !release.promotional) {
    if (release.singleRole === 'pre') {
      project.preHype = clamp(project.preHype + 6, 0, 32);
      project.funnel = clamp(project.funnel + 0.06, 0, 1);
    } else if (release.singleRole === 'promo' && project.releaseId) {
      const albumRel = findReleaseById(s, project.releaseId);
      if (albumRel) {
        albumRel.heat = clamp(albumRel.heat + 6, 0, 100);
        albumRel.salesBoost = { weeksLeft: 3, mult: 1.12, label: '新单曲带动' };
        // r60：后续打单不只带动 3 周——同时为企划蓄水 funnel +3.5%（专辑每周按 0.95^周 衰减，持续给销量与流媒体引流）
        project.funnel = clamp((project.funnel ?? 0) + 0.035, 0, 1);
        news(s, `🎵 后续打单曲《${release.title}》带动专辑《${albumRel.title}》`, 'good',
          `《${release.title}》作为《${albumRel.title}》的后续打单曲上线：专辑热度 +6、未来 3 周销量 ×1.12、企划蓄水 funnel +3.5%（之后每周按 0.95^周 衰减，持续为专辑销量与流媒体引流）。`, 'player', '🎵');
      }
    }
  }
  // 打单期（r95：宣传单不进打单期）
  if (release.category !== 'dvd' && !release.promotional) startOrUpdateCycle(s, release, artist, ctx);
  // 生涯统计与版本仪式感（官网/签名/限量版提升粉圈口碑）
  if (release.kind === 'single') { if (!release.promotional) artist.history.singlesReleased += 1; }
  else if (!release.editionType && release.category !== 'dvd') artist.history.albumsReleased += 1;
  if (release.signedEdition || release.limitedEdition || release.webStore) {
    artist.fandomRep = clamp((artist.fandomRep ?? 55) + (release.signedEdition ? 0.8 : 0) + (release.limitedEdition ? 1.0 : 0) + (release.webStore ? 0.4 : 0), 0, 100);
    artist.buzz = clamp((artist.buzz ?? 20) + 2, 0, 100);
  }

  // 专辑发行：带动先行单曲 + r49 旧作新收进专辑的已发行独立单曲（collectable 的 fromReleaseId）
  if (isAlbum && !release.editionType) {
    const collectedSingleIds = new Set((project?.tracks ?? []).map((t) => t.fromReleaseId).filter((x): x is string => !!x));
    for (const r of s.releases) {
      if (r.id === release.id || r.kind !== 'single' || !r.launched) continue;
      const isPre = r.projectId === release.projectId;
      const isCollected = collectedSingleIds.has(r.id);
      if (!isPre && !isCollected) continue;
      applyStreamBoost(r, { weeks: 2, mult: 1.12, label: isCollected ? '专辑发行带动（旧作新收）' : '专辑发行带动' });
      r.heat = clamp(r.heat + 6, 0, 100);
    }
  }
  // 特别版本：反哺原版 + 附加说明
  if (release.editionType && release.originalReleaseId) {
    const orig = findReleaseById(s, release.originalReleaseId);
    if (orig) {
      orig.heat = clamp(orig.heat + 8, 0, 100);
      applyStreamBoost(orig, { weeks: 3, mult: 1.15, label: `${EDITION_LABEL[release.editionType]}带动` });
    }
  }
  // 厂牌合集：参与艺人涨粉
  if (comp?.kind === 'label') {
    for (const id of comp.artistIds) {
      const a = findArtistById(s, id);
      if (a) { a.fans = Math.min(FAN_CAP, Math.round(a.fans * 1.03)); a.fame = clamp(a.fame + 0.8, 0, 100); }
    }
    s.label.fame = clamp(s.label.fame + 1.5, 0, 100);
  }
  // r60：先行曲蓄水兑现提示（专辑正式发行时一次性播报，让「打单→专辑」的联系可见）
  if (isAlbum && project && !release.editionType && !release.compilation && release.category !== 'dvd') {
    const preN = s.releases.filter((r) => r.projectId === project.id && r.kind === 'single' && r.singleRole === 'pre' && !r.promotional && r.launched).length;
    const f = clamp(project.funnel ?? 0, 0, 1), ph = clamp(project.preHype ?? 0, 0, 32);
    const boostPct = ((1 + 0.5 * f) * (1 + Math.min(0.25, ph * 0.008)) - 1) * 100;
    if (preN > 0 && boostPct >= 1) {
      news(s, `📈 《${release.title}》先行曲蓄水兑现：首周销量约 +${boostPct.toFixed(0)}%`, 'good',
        `《${release.title}》发行前已打出 ${preN} 首先行曲，累积 funnel ${Math.round(f * 100)}%、先行预热 ${Math.round(ph)}：首周销量加成约 +${boostPct.toFixed(0)}%；funnel 还会在之后数周按 0.95^周 衰减，持续为专辑销量与流媒体引流。`, 'player', '📈');
    }
  }
  // 新闻
  const launchDate = releaseDateText(s, release);
  if (release.review) {
    news(s, `《${release.title}》${release.editionType ? `（${release.editionLabel}）` : release.promotional ? '（宣传单）' : ''}正式发行 · 媒体 ${release.review.mediaScore} 分 / 用户 ${release.review.userScore.toFixed(1)} 分`, 'info',
      `${artist.name} 的${isAlbum ? '专辑' : '单曲'}《${release.title}》正式发行（${launchDate}）。${release.review.outlet}评价：“${release.review.quote}”`, 'player', isAlbum ? '💿' : '🎵');
  } else {
    news(s, `《${release.title}》正式发行`, 'info', `${artist.name} 推出新作《${release.title}》（${launchDate}）。`, 'player', '🎵');
  }
  void isHoliday;
}

/** r97：名气≠专辑销量——后期名气仍在但死忠盘 / 购专意愿萎缩的大牌，专辑实销额外折减（Britney 后期知名度仍高但专辑卖不动） */
export function albumLegacyFadeMult(artist: Artist): number {
  const dieRatio = clamp((artist.diehardFans ?? 0) / Math.max(1, artist.fans ?? 1), 0, 1);
  if (artist.age >= 42 && dieRatio < 0.14) return 0.70;
  if (artist.age >= 34 && dieRatio < 0.18) return 0.80;
  if (artist.age >= 30 && dieRatio < 0.22) return 0.88;
  return 1;
}

/** r99：同艺人同时打多首歌会互相分流（内部打架 / 资源摊薄）——同时在打 1 首无影响，2 首 ×0.88、3 首 ×0.76，最低 0.70 */
export function singleCannibalMult(concurrentCount: number): number {
  return concurrentCount <= 0 ? 1 : Math.max(0.7, 1 - 0.12 * concurrentCount);
}

/** r99：歌曲听腻 / 退热系数（发行 6 周后随歌龄衰减，热度越高听腻越快；最低 0.35） */
export function listenerFatigueMult(release: Release): number {
  const wk = Math.max(0, release.weeksSinceRelease ?? 0);
  if (wk <= 6) return 1;
  const ageFade = Math.max(0.35, 1 - (wk - 6) * 0.014);
  const overheat = (Math.max(0, (release.heat ?? 0) - 70) / 100) * Math.max(0, wk - 4) * 0.009;
  return Math.max(0.35, ageFade - overheat);
}

export function startOrUpdateCycle(s: GameState, release: Release, artist: Artist, ctx: { absWeek: number }): void {
  if (release.promotional) return; // r95：宣传单不进打单周期
  const project = findProjectById(s, release.projectId);
  const comp = release.compilation;
  if (release.kind === 'album') {
    artist.promoCycle = {
      projectId: release.compilation ? `comp:${release.id}` : release.projectId,
      anchorReleaseId: release.id,
      title: release.title,
      kind: 'album',
      startedAbsWeek: ctx.absWeek,
      weeksIn: 0,
      freshness: clamp(84 + (project?.preHype ?? 0) * 0.25 + (release.editionType === 'deluxe' ? 4 : 0), 84, 98),
      singlesReleased: 0,
      preSingles: project?.preSinglesReleased ?? 0,
    };
    return;
  }
  // 后续单曲（专辑已发行，且当前专辑周期还属于同一企划/精选）
  const cyc = artist.promoCycle;
  const sameProject = cyc && cyc.kind === 'album' && ((!comp && cyc.projectId === release.projectId) || (comp?.kind === 'greatest' && cyc.projectId === `comp:${cyc.anchorReleaseId}`));
  if (release.singleRole === 'promo' && sameProject && cyc) {
    cyc.singlesReleased += 1;
    cyc.freshness = Math.min(100, cyc.freshness + 12);
    return;
  }
  artist.promoCycle = {
    projectId: release.projectId || `comp:${release.id}`,
    anchorReleaseId: release.id,
    title: release.title,
    kind: 'single',
    startedAbsWeek: ctx.absWeek,
    weeksIn: 0,
    freshness: 88,
    singlesReleased: 0,
    preSingles: 0,
  };
}

/** 每周更新所有艺人的打单期新鲜度（在榜单结算之后调用） */
export function updateCycles(s: GameState): void {
  const year = s.date.year;
  for (const artist of s.artists) {
    const cyc = artist.promoCycle;
    if (!cyc) continue;
    cyc.weeksIn += 1;
    let decay = 0;
    let boosts = 0;
    const linked = s.releases.filter((r) => r.launched && r.projectId === cyc.projectId && (r.compilation?.kind === 'greatest' ? `comp:${cyc.anchorReleaseId}` === cyc.projectId : true));
    if (cyc.kind === 'album') {
      decay = 1.45 + (year >= 2013 ? 0.35 : 0);
      const anchor = s.releases.find((r) => r.id === cyc.anchorReleaseId);
      if (anchor) {
        const p = anchor.lastAlbumPos;
        if (p === 1) boosts += 1.4; else if (p != null && p <= 10) boosts += 0.5; else if (p != null && p <= 40) boosts += 0.15;
        if ((anchor.campaign.levels.radio ?? 0) >= 2) boosts += 0.7;
      }
      for (const r of s.releases) {
        if (r.kind !== 'single' || !r.launched || r.projectId !== cyc.projectId || r.promotional) continue;
        if (cyc.projectId.startsWith('comp:')) continue;
        if (r.releaseAbsWeek < cyc.startedAbsWeek - 300) continue;
        const p = r.lastSinglePos;
        if (p === 1) boosts += 2.2; else if (p != null && p <= 10) boosts += 1.0; else if (p != null && p <= 40) boosts += 0.3;
        if ((r.campaign.levels.radio ?? 0) >= 2) boosts += 0.5;
      }
    } else {
      decay = 3.0 + (year >= 2013 ? 0.5 : 0);
      const anchor = s.releases.find((r) => r.id === cyc.anchorReleaseId);
      if (anchor) {
        const p = anchor.lastSinglePos;
        if (p === 1) boosts += 1.3; else if (p != null && p <= 10) boosts += 0.6; else if (p != null && p <= 40) boosts += 0.2;
        if ((anchor.campaign.levels.radio ?? 0) >= 2) boosts += 0.5;
      }
    }
    void linked;
    cyc.freshness = clamp(cyc.freshness - decay + boosts, 0, 100);
    if (cyc.freshness <= 8) {
      if (cyc.kind === 'album') {
        news(s, `《${cyc.title}》的专辑打单期告一段落`, 'info', `经过 ${cyc.weeksIn} 周的打单经营（期间打了 ${cyc.singlesReleased} 首后续单曲），《${cyc.title}》的专辑周期告一段落。${artist.name} 可以随时开启新篇章。`, 'player', '📅');
      }
      artist.promoCycle = null;
    }
  }
}

export { EDITION_LABEL, PRICE_TIER_LABEL, channelName, channelDesc, channelStrength, channelAvailable, CHANNELS, formatAvailable, availableFormats, formatDemand, suggestedUnitPrice as suggestPrice, conversionRows, formulaFor, specialAvailable, dollarScale, albumModeFor, streamRates, streamMixFor };

/* =============================== r81：作品全成本 P&L（全成本口径） =============================== */

/** r81：同企划前期录制 / 制作 / 母带成本按“已上线作品数”均摊（单曲企划 100%；专辑/EP 企划由专辑与先行/后续单曲均分） */
export function releaseAllocatedProductionCost(s: GameState, rel: Release): number {
  const project = s.projects.find((p) => p.id === rel.projectId);
  if (!project) return 0;
  const total = Math.max(0, project.totalCost ?? 0);
  if (total <= 0) return 0;
  if (project.type === 'single') return total;
  const siblings = s.releases.filter((r) => r.projectId === project.id && (r.launched || r.id === rel.id));
  return total / Math.max(1, siblings.length);
}

export interface ReleaseFullPL {
  revenue: number;
  releaseOpsCost: number;  // 发行期运营：制造 + 宣传 + 发行/履约 + 厂牌运营分摊 + 直接附加成本
  royaltyCost: number;     // 应计版税（艺人全额版税 + 词曲池分成 + 制作人点数）
  productionCost: number;  // 前期录制 / 制作 / 母带分摊
  totalCost: number;
  profit: number;
  margin: number;          // 0–1；收入为 0 时为 0
}

/**
 * r81：作品终身全成本 P&L：
 *  - 收入 = release.totalRevenue（美国销量 + 流媒体 + 海外分成）
 *  - 发行期运营成本 = release.totalCost（r71 已含制造 / 宣传 / 发行履约 / 厂牌运营分摊与各项直接支出）
 *  - 应计版税 = release.totalRoyaltyAccrued（旧存档回退 totalRoyalties）；不因预付金 recoupment 抵扣而消失
 *  - 录制成本 = 企划 totalCost（含制作人预付 / 周录制费 / 母带 / AI 接入等）按同企划作品均摊
 * 说明：不含公司总部固定管理费（员工薪资 / 租金）与未回收的签约预付坏账；这两项只在公司级周报体现。
 */
export function releaseFullyLoadedPL(s: GameState, rel: Release): ReleaseFullPL {
  const revenue = Math.max(0, rel.totalRevenue ?? 0);
  const releaseOpsCost = Math.max(0, rel.totalCost ?? 0);
  const royaltyCost = Math.max(0, rel.totalRoyaltyAccrued ?? rel.totalRoyalties ?? 0);
  const productionCost = releaseAllocatedProductionCost(s, rel);
  const totalCost = releaseOpsCost + royaltyCost + productionCost;
  const profit = revenue - totalCost;
  return { revenue, releaseOpsCost, royaltyCost, productionCost, totalCost, profit, margin: revenue > 0 ? profit / revenue : 0 };
}
