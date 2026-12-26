/* 多市场榜单引擎（7 市场 17 榜 + 全球巡演票房榜）：
 * - 美国 3 榜：Hot 100 单曲 / Billboard 200 专辑（直接取自主榜结算结果）+ 音乐影像榜（1985 起）
 * - 日本 3 榜（Oricon 单曲/专辑/影像，纯实体实销，1984 起影像榜）
 * - 英国 3 榜（Official Charts 单曲/专辑/影像，不计电台；r68：ACR + 主艺人 3 首上限 + 专辑 SEA-2 真实规则）
 * - 欧洲 3 榜（European Charts 单曲/专辑/影像）
 * - 韩国 1 榜（Circle 综合销量榜：单曲+EP+专辑合并，纯实体实销）
 * - 拉美 2 榜（单曲/专辑）、澳新 2 榜（单曲/专辑）
 * - 全球巡演票房榜 1 榜（周榜 + 年榜）
 * 竞品条目来自「本地乐坛持续推演」（localscene.ts），玩家条目来自作品各地区销量（regionWeekly），
 * 日本/韩国只认实体版本（无实体版不上榜），各市场均吃「市场风向」与当地榜单名次反馈。
 * 年榜：年末由 archiveRegionYear 归档进 regionYearArchives（保留全部年份）。
 */
import type { Artist, FinanceReport, FormatId, GameState, GenreId, RegionChartEntry, RegionChartKind, RegionChartSnapshot, Release } from './types';
import { clamp, type Rng } from './rng';
import { refsFor, dollarScale } from './eras';
import { bumpRegionPop, regionScale, regionTaste, isReleasedOverseas, japanDigitalSingleMult } from './global';
import { releaseGenreForMarket } from './trackmeta';
import { news } from './releases';
import { MARKET_CHARTS, marketSpec, chartTitleFor, type ChartMarketId } from './multicharts';
import { archiveRegionYearSnapshots } from './chartarchive';
import { marketWindScore } from './marketwind';
import {
  ukSingleAcrFor, ukSingleArtistCapFor, ukSingleStreamShareFor, ukUpdateAcrState, ukAcrApply, ukApplyArtistCap,
  ukAlbumStreamRuleFor, ukAlbumStreamShareFor, ukAlbumSea2AdjustedUnits,
} from './ukcharts';
import {
  ensureLocalScene, simulateLocalScene, localArtistsOf, localReleaseUnits, localUnitsBase, marketFlag, CHART_SCENE_MARKETS,
  type SceneMarketId, type LocalRelease, type LocalArtist,
} from './localscene';

export interface RegionChartDef {
  regionId: string;
  name: string;
  flag: string;
  chartName: string;
  singleName: string;
  albumName: string;
  dvdName?: string;
  note: string;
}

export const REGION_CHART_DEFS: RegionChartDef[] = [
  { regionId: 'us', name: '美国', flag: '🇺🇸', chartName: '美国 Billboard', singleName: 'Hot 100 单曲榜', albumName: 'Billboard 200 专辑榜', dvdName: '音乐影像榜', note: '全球唯一计入电台的市场：Hot 100 按销量 + 电台 + 流媒体年代折算（2026 新规）；Billboard 200 按消费量（实销+TEA+SEA）。影像榜 1985 年起（VHS→DVD→蓝光→收藏礼盒）。' },
  { regionId: 'uk', name: '英国', flag: '🇬🇧', chartName: '英国 Official Charts', singleName: 'Official 单曲榜', albumName: 'Official 专辑榜', dvdName: 'Official 音乐影像榜', note: '销量/下载 + 流媒体（2014-07 音频流；2018-07 视频流并分付费 100 / 广告 600 = 1），不计电台；2017-07 起同主艺人单周最多 3 首 + ACR（满 9 周后连续 3 周低于大盘下滑，付费 200 / 广告 1,200 = 1，流媒体贡献减半、销量照计）；专辑 SEA-2（2015 音频流 / 2023 视频流）：前 16 首前 2 首中和为其余均值，1,000 流=1 张。影像榜 1985 起。' },
  { regionId: 'europe', name: '欧洲大陆', flag: '🇪🇺', chartName: '欧洲大陆 European Charts', singleName: 'European 单曲榜', albumName: 'European 专辑榜', dvdName: 'European 音乐影像榜', note: '多语言市场：实体占比高，2012–2016 陆续并入流媒体（付费高权、广告折减、视频低权）；不计电台。影像榜 1986 起。' },
  { regionId: 'japan', name: '日本', flag: '🇯🇵', chartName: '日本 Oricon 公信榜', singleName: 'Oricon 单曲周榜', albumName: 'Oricon 专辑周榜', dvdName: 'Oricon 影像榜', note: '纯实体实销：单曲/专辑/影像分开排；数字下载、流媒体、电台均不计，须在当地发行实体版本（通常盘/初回/数量限定/CD+DVD）才上榜。日本听众格外爱精选集，但精选会透支「卖气」。影像榜 1984 起（VHS/LD）。' },
];

export const TOUR_CHART_DEF: RegionChartDef = { regionId: 'global', name: '全球', flag: '🌐', chartName: '全球巡演票房榜', singleName: '', albumName: '', note: '按每周巡演票房（gross）排名：Era 巡演 / 独立巡演 / 隐退 Farewell 巡演同榜竞技，年末归档年榜。' };

export function regionChartDef(regionId: string): RegionChartDef | undefined {
  if (regionId === 'global') return TOUR_CHART_DEF;
  return REGION_CHART_DEFS.find((d) => d.regionId === regionId);
}

export function regionChartDefs(): RegionChartDef[] {
  return REGION_CHART_DEFS;
}

export function regionMarketDef(market: ChartMarketId): RegionChartDef {
  return REGION_CHART_DEFS.find((d) => d.regionId === market) ?? REGION_CHART_DEFS[0];
}

/** 某市场某类榜单的显示名（按年代命名影像榜） */
export function regionChartTitle(regionId: string, kind: RegionChartKind, year: number): string {
  if (regionId === 'global') return '全球巡演票房榜';
  const m = regionId as ChartMarketId;
  if (kind === 'combined') return '综合销量榜';
  if (kind === 'dvd') return chartTitleFor(m, 'dvd', year);
  const def = regionMarketDef(m);
  return kind === 'single' ? def.singleName : def.albumName;
}

/* ------------------------------- 卖气（日本专属） ------------------------------- */

export function japanBaiqiOf(artist: Artist): number {
  const v = artist.japanBaiqi;
  return clamp(typeof v === 'number' && Number.isFinite(v) ? v : 20, 0, 100);
}

export function baiqiLabel(b: number): { label: string; color: string; bg: string; desc: string } {
  if (b >= 85) return { label: '国民级卖气', color: '#7a4b07', bg: '#f6e2ad', desc: '全日本歌迷为之疯狂：新作首周与精选集都会引发抢购狂潮。' };
  if (b >= 65) return { label: '顶级卖气', color: '#8a3a10', bg: '#f8dcc2', desc: '日本市场顶级号召力：首周销量爆发力极强。' };
  if (b >= 45) return { label: '当红卖气', color: '#8a2f22', bg: '#f6d5cd', desc: '日本当下正红的歌手：新作首周有稳定基本盘。' };
  if (b >= 28) return { label: '稳步上升', color: '#1f5f43', bg: '#d7ebe0', desc: '在日本市场有一定人气，靠榜单与巡演继续累积。' };
  if (b >= 15) return { label: '初露锋芒', color: '#2b5587', bg: '#d9e6f4', desc: '刚打开日本市场，首周爆发有限。' };
  return { label: '卖气低迷', color: '#5c5248', bg: '#e6ded2', desc: '日本歌迷购买欲低迷：可能是精选出太多或久无新作，先靠巡演/营销/合作回血。' };
}

/* ------------------------------- 历史查询 / 年榜归档 ------------------------------- */

export function regionChartHistory(s: GameState, regionId: string, kind: RegionChartKind): RegionChartSnapshot[] {
  return (s.regionCharts ?? []).filter((x) => x.regionId === regionId && x.kind === kind);
}

export function latestRegionChart(s: GameState, regionId: string, kind: RegionChartKind): RegionChartSnapshot | undefined {
  const h = regionChartHistory(s, regionId, kind);
  return h.length ? h[h.length - 1] : undefined;
}

function aggregateSnaps(snaps: RegionChartSnapshot[], topN = 20): RegionChartEntry[] {
  const agg = new Map<string, { entry: RegionChartEntry; totalUnits: number; weeks: number; peak: number; firstAbs: number; lastPos: number; lastAbs: number }>();
  for (const snap of snaps) {
    for (const e of snap.entries) {
      const cur = agg.get(e.id);
      if (!cur) {
        agg.set(e.id, { entry: { ...e }, totalUnits: e.units, weeks: 1, peak: e.pos, firstAbs: snap.absWeek, lastPos: e.pos, lastAbs: snap.absWeek });
      } else if (cur.lastAbs !== snap.absWeek) {
        cur.totalUnits += e.units; cur.peak = Math.min(cur.peak, e.pos); cur.lastPos = e.pos; cur.lastAbs = snap.absWeek; cur.weeks += 1;
      }
    }
  }
  return Array.from(agg.values()).sort((a, b) => b.totalUnits - a.totalUnits).slice(0, topN).map((v, i) => ({
    pos: i + 1, id: v.entry.id, title: v.entry.title, artist: v.entry.artist, artistId: v.entry.artistId, isPlayer: v.entry.isPlayer, releaseId: v.entry.releaseId,
    units: Math.round(v.totalUnits), lastPos: v.lastPos, peak: v.peak, weeks: v.weeks,
    regionId: v.entry.regionId, kind: v.entry.kind, gross: v.entry.gross, attendance: v.entry.attendance,
  }));
}

/** 某年的地区年榜（先查年末归档；未归档的当前年份实时聚合本周快照） */
export function regionYearChart(s: GameState, regionId: string, kind: RegionChartKind, year: number): RegionChartEntry[] {
  const arch = s.regionYearArchives?.[`${regionId}:${kind}:${year}`];
  if (arch && arch.length) return arch;
  const snaps = regionChartHistory(s, regionId, kind).filter((x) => x.year === year);
  return aggregateSnaps(snaps, 20);
}

/** 已归档年榜的年份列表（含当前实时年份） */
export function regionYearList(s: GameState, regionId: string, kind: RegionChartKind): number[] {
  const years = new Set<number>();
  for (const k of Object.keys(s.regionYearArchives ?? {})) {
    if (k.startsWith(`${regionId}:${kind}:`)) years.add(Number(k.split(':')[2]));
  }
  if ((s.regionCharts ?? []).some((x) => x.regionId === regionId && x.kind === kind && x.year === s.date.year)) years.add(s.date.year);
  return Array.from(years).filter((y) => Number.isFinite(y)).sort((a, b) => b - a);
}

/** 年末归档：把该年所有周榜快照聚合为年榜（永久保留，不随周榜滚动清理） */
export function archiveRegionYear(s: GameState, year: number): void {
  if (!s.regionYearArchives) s.regionYearArchives = {};
  // 新机制：用年内累计 regionSeason 生成完整年榜（不依赖周榜快照留存长度），随后清空
  if (s.regionSeason && s.regionSeasonYear === year) {
    for (const [chartKey, map] of Object.entries(s.regionSeason)) {
      const list = Object.entries(map).map(([id, r]) => ({ id, ...r })).sort((a, b) => b.u - a.u).slice(0, 20);
      if (!list.length) continue;
      const regionId = chartKey.split(':')[0];
      const kind = chartKey.split(':')[1] as RegionChartKind;
      s.regionYearArchives[`${chartKey}:${year}`] = list.map((r, i) => ({
        pos: i + 1, id: r.id, title: r.t, artist: r.a, artistId: r.ai, isPlayer: !!r.pl, releaseId: r.rid,
        units: Math.round(r.u), lastPos: null, peak: r.p, weeks: r.w, regionId, kind,
        gross: r.g, attendance: r.at,
      }));
    }
    s.regionSeason = undefined; s.regionSeasonYear = undefined;
    archiveRegionYearSnapshots(s, year); // 周榜快照压缩归档（永久留存，可随时解码浏览）
    return;
  }
  // 旧存档兜底：从周榜快照聚合
  const snaps = (s.regionCharts ?? []).filter((x) => x.year === year);
  const groups = new Map<string, RegionChartSnapshot[]>();
  for (const sn of snaps) {
    const key = `${sn.regionId}:${sn.kind}`;
    const arr = groups.get(key);
    if (arr) arr.push(sn); else groups.set(key, [sn]);
  }
  for (const [key, list] of groups) {
    const agg = aggregateSnaps(list, 20);
    if (agg.length) s.regionYearArchives[`${key}:${year}`] = agg;
  }
  archiveRegionYearSnapshots(s, year);
}

/** 当前年度实时年榜（从 regionSeason 年内累计直接生成，随每周结算实时更新；Top 20） */
export function regionLiveYearChart(s: GameState, regionId: string, kind: RegionChartKind): RegionChartEntry[] {
  const chartKey = `${regionId}:${kind}`;
  const map = s.regionSeason?.[chartKey];
  if (!map) return [];
  const year = s.date.year;
  return Object.entries(map)
    .map(([id, r]) => ({ id, r }))
    .sort((a, b) => b.r.u - a.r.u)
    .slice(0, 20)
    .map(({ id, r }, i) => ({
      pos: i + 1, id, title: r.t, artist: r.a, artistId: r.ai, isPlayer: !!r.pl, releaseId: r.rid,
      units: Math.round(r.u), lastPos: null, peak: r.p, weeks: r.w, regionId, kind, gross: r.g, attendance: r.at, year,
    } as RegionChartEntry & { year?: number }));
}

/** 艺人在各地区榜单的历史最佳（用于艺人页展示） */
export function artistRegionChartBest(s: GameState, artistId: string, regionId: string, kind: RegionChartKind): { title: string; peak: number; weeks: number; units: number; year: number } | null {
  const rec = s.regionArtistBest?.[`${artistId}:${regionId}:${kind}`];
  if (rec) return { title: rec.title, peak: rec.peak, weeks: rec.weeks, units: rec.units, year: rec.year };
  const snaps = regionChartHistory(s, regionId, kind);
  let best: { title: string; peak: number; weeks: number; units: number; year: number } | null = null;
  for (const snap of snaps) {
    for (const e of snap.entries) {
      if (e.artistId !== artistId) continue;
      if (!best || e.pos < best.peak) best = { title: e.title, peak: e.pos, weeks: e.weeks, units: e.units, year: snap.year };
    }
  }
  return best;
}

/* ------------------------------- 候选条目 ------------------------------- */

interface RawEntry {
  id: string;
  title: string;
  artist: string;
  artistId?: string;
  releaseId?: string;
  isPlayer: boolean;
  units: number;
  gross?: number;
  attendance?: number;
  genre?: GenreId;
  ageWeeks?: number;
  isHoliday?: boolean;
  // r68：UK 单曲榜 ACR 状态（只在 UK 单曲结算中写入；meta 保留原始单位用于下周 WoW 比较）
  ukRawUnits?: number;
  ukDecline?: number;
  ukAcr?: boolean;
  ukFirstAbs?: number;
}

const PHYSICAL_FORMATS: FormatId[] = ['rpm78', 'vinyl45', 'cassingle', 'cdsingle', 'vinylSingle', 'vinylLP', 'cassetteAlbum', 'cdAlbum', 'cdvd'];

export function hasPhysicalFormat(rel: Release): boolean {
  return releaseHasPhysical(rel);
}

function hash01(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

/** 地区实体版本配置带来的首周加权（多封面/多版本 CD/数量限定/CD+DVD） */
export function editionUnitsMult(rel: Release, market: string): number {
  const e = rel.regionEditions?.[market];
  if (!e) return 1;
  let m = 1;
  if (e.japanMultiCd) m += 0.28;
  if (e.japanLimited) m += 0.18;
  if (e.japanCdDvd) m += 0.14;
  if (e.coverVariants && e.coverVariants > 1) m += 0.07 * clamp(e.coverVariants - 1, 1, 4);
  return m;
}

function isDvdRelease(rel: Release): boolean {
  return rel.kind === 'album' && (rel.category === 'dvd' || !!rel.dvdInfo);
}

function isStandaloneDvd(rel: Release): boolean {
  return rel.kind === 'album' && rel.category === 'dvd';
}

function usMainCandidates(s: GameState, kind: 'single' | 'album'): RawEntry[] {
  const rows = kind === 'single' ? s.charts.lastSingles : s.charts.lastAlbums;
  return rows.slice(0, 40).map((r) => ({
    id: `us${kind === 'single' ? 's' : 'a'}_${r.id}`, title: r.title, artist: r.artist, artistId: r.artistId, releaseId: r.releaseId,
    isPlayer: r.isPlayer, units: Math.max(1, Math.round(r.points)), genre: r.genre,
  }));
}

function playerWeeklyUnits(s: GameState, rel: Release, market: string, absWeek: number): number {
  // 美国本土：regionWeekly.units 只存海外地区（computeOverseas 不回填 us），此前导致美国 VHS/DVD 影像榜永远查不到玩家销量、现场 DVD 与 MV 合集等无法上榜
  if (market === 'us') {
    if (rel.lastMetricsAbsWeek === absWeek && rel.metrics) return Math.max(0, rel.metrics.units ?? 0);
    const hist = rel.history;
    if (hist) {
      for (let i = hist.length - 1; i >= 0; i--) if (hist[i].absWeek === absWeek) return Math.max(0, hist[i].units ?? 0);
    }
    return 0;
  }
  if (rel.regionWeekly?.absWeek === absWeek) return rel.regionWeekly.units?.[market] ?? 0;
  // 影像作品：若没有海外分地区周数据，退而用最近一周的周销量
  if (isDvdRelease(rel) && rel.history.length) {
    const last = rel.history[rel.history.length - 1];
    if (last.absWeek === absWeek) return (last.units ?? 0) * 0.35;
  }
  return 0;
}

const PHYSICAL_FORMAT_SET = new Set<FormatId>(PHYSICAL_FORMATS);
const hasPhysicalCache = new WeakMap<Release, { ref: FormatId[]; len: number; has: boolean }>();
function releaseHasPhysical(rel: Release): boolean {
  const fmts = rel.formats;
  let c = hasPhysicalCache.get(rel);
  if (!c || c.ref !== fmts || c.len !== fmts.length) {
    let has = false;
    for (let i = 0; i < fmts.length; i++) if (PHYSICAL_FORMAT_SET.has(fmts[i])) { has = true; break; }
    c = { ref: fmts, len: fmts.length, has };
    hasPhysicalCache.set(rel, c);
  }
  return c.has;
}

function playerReleaseUnits(s: GameState, rel: Release, market: SceneMarketId, kind: 'single' | 'album', absWeek: number, year: number, purePhysical: boolean): number {
  if (!rel.launched || rel.soldCatalog) return 0;
  if (market !== 'us' && !isReleasedOverseas(rel, market)) return 0; // 未在当地发行的作品不进当地榜
  const startAbsWeek = rel.regionReleaseAbsWeek?.[market] ?? rel.releaseAbsWeek;
  if (absWeek < startAbsWeek || absWeek - startAbsWeek > 130) return 0;
  if (kind === 'single' && rel.kind !== 'single') return 0;
  if (kind === 'album' && (rel.kind !== 'album' || isStandaloneDvd(rel))) return 0;
  if (kind === 'single' && isDvdRelease(rel)) return 0;
  if (purePhysical && !hasPhysicalFormat(rel)) return 0; // 日韩纯实销：没有实体版本不上榜
  let units = playerWeeklyUnits(s, rel, market, absWeek);
  if (units < 1) return 0;
  // r100.9：日本单曲销量口径 = 实体 + 配信（见 global.japanDigitalSingleMult）；Oricon 单曲周榜只排实体 CD，除回配信倍率
  if (purePhysical && market === 'japan' && kind === 'single') units /= japanDigitalSingleMult(year);
  const relGenre = releaseGenreForMarket(s, rel, market, year);
  const wind = marketWindScore(market, relGenre, year);
  units *= 0.72 + (wind / 100) * 0.56; // 市场风向真实接入：当红流派上榜单位最高 ×1.28，冷门 ×0.72
  units *= editionUnitsMult(rel, market);
  const tb = rel.regionToolBoost;
  if (tb && tb.weeksLeft > 0) {
    if (market === 'japan' && tb.jp) units *= tb.jp;
    if (market === 'korea' && tb.kr) units *= tb.kr;
  }
  return units;
}

/* r55：每击局部索引（艺人/发行品 Map、本地乐坛按市场/品类预分组），替代热路径上的全量 find/filter 扫描 */
interface LocalRelRef { a: LocalArtist; r: LocalRelease }
interface ChartCtx {
  year: number;
  absWeek: number;
  artistOf: Map<string, Artist>;
  releaseOf: Map<string, Release>;
  localActive: Map<string, LocalArtist[]>;
  localTop: Map<string, LocalArtist[]>;
  localRels: Map<string, LocalRelRef[]>;
  playerSingles: Release[];
  playerAlbums: Release[];
  playerDvds: Release[];
  playerCombined: Release[];
}
function buildChartCtx(s: GameState, absWeek: number, year: number): ChartCtx {
  const artistOf = new Map<string, Artist>();
  for (const a of s.alumni ?? []) artistOf.set(a.id, a);
  for (const a of s.artists) artistOf.set(a.id, a); // 与 find(artists) ?? find(alumni) 同优先级
  const releaseOf = new Map<string, Release>();
  const playerSingles: Release[] = [], playerAlbums: Release[] = [], playerDvds: Release[] = [], playerCombined: Release[] = [];
  for (const r of s.releases) {
    releaseOf.set(r.id, r);
    if (!r.launched || r.soldCatalog) continue;
    if (r.kind === 'single') { playerSingles.push(r); playerCombined.push(r); }
    // r57：特别版本（豪华版 / 现场版 / 周年纪念版）不单独进地区专辑榜——其本周地区销量已并入原版 regionWeekly，由原版作为唯一候选
    if (r.kind === 'album' && !isStandaloneDvd(r) && !r.editionType) { playerAlbums.push(r); playerCombined.push(r); }
    if (isDvdRelease(r)) playerDvds.push(r);
  }
  const localActive = new Map<string, LocalArtist[]>();
  const localTop = new Map<string, LocalArtist[]>();
  const localRels = new Map<string, LocalRelRef[]>();
  for (const market of CHART_SCENE_MARKETS) {
    const all = localArtistsOf(s, market);
    const active: LocalArtist[] = [];
    for (let i = 0; i < all.length; i++) {
      const a = all[i];
      if (!a.active) continue;
      active.push(a);
      for (let j = 0; j < a.releases.length; j++) {
        const r = a.releases[j];
        const key = `${market}:${r.kind}`;
        let arr = localRels.get(key);
        if (!arr) { arr = []; localRels.set(key, arr); }
        arr.push({ a, r });
      }
    }
    localActive.set(market, active);
    localTop.set(market, active.slice().sort((x, y) => y.heat - x.heat).slice(0, 9));
  }
  return { year, absWeek, artistOf, releaseOf, localActive, localTop, localRels, playerSingles, playerAlbums, playerDvds, playerCombined };
}

function localCandidates(ctx: ChartCtx, market: SceneMarketId, kind: 'single' | 'album', absWeek: number, year: number): RawEntry[] {
  const out: RawEntry[] = [];
  const list = ctx.localRels.get(`${market}:${kind}`);
  if (list) {
    for (let i = 0; i < list.length; i++) {
      const { a, r } = list[i];
      const units = localReleaseUnits(market, r, absWeek, year);
      if (units >= 1) out.push({ id: r.id, title: r.title, artist: a.name, artistId: a.id, isPlayer: false, units, genre: r.genre, ageWeeks: Math.max(0, absWeek - r.absWeek) });
    }
  }
  return out;
}

function marketCandidates(s: GameState, ctx: ChartCtx, market: SceneMarketId, kind: 'single' | 'album', absWeek: number, year: number): RawEntry[] {
  const spec = marketSpec(market);
  const purePhysical = !!spec?.purePhysical;
  const raw = localCandidates(ctx, market, kind, absWeek, year);
  const rels = kind === 'single' ? ctx.playerSingles : ctx.playerAlbums;
  for (let i = 0; i < rels.length; i++) {
    const rel = rels[i];
    const units = playerReleaseUnits(s, rel, market, kind, absWeek, year, purePhysical);
    if (units < 1) continue;
    const artist = ctx.artistOf.get(rel.artistId);
    if (!artist) continue;
    raw.push({ id: rel.id, title: rel.title, artist: artist.name, artistId: artist.id, releaseId: rel.id, isPlayer: true, units, genre: releaseGenreForMarket(s, rel, market, year), ageWeeks: Math.max(0, absWeek - rel.releaseAbsWeek), isHoliday: !!rel.isHoliday });
  }
  return raw;
}

function combinedCandidates(s: GameState, ctx: ChartCtx, market: SceneMarketId, absWeek: number, year: number): RawEntry[] {
  const raw: RawEntry[] = [
    ...localCandidates(ctx, market, 'single', absWeek, year),
    ...localCandidates(ctx, market, 'album', absWeek, year),
  ];
  const rels = ctx.playerCombined;
  for (let i = 0; i < rels.length; i++) {
    const rel = rels[i];
    const kind = rel.kind === 'single' ? 'single' : 'album';
    const units = playerReleaseUnits(s, rel, market, kind, absWeek, year, true);
    if (units < 1) continue;
    const artist = ctx.artistOf.get(rel.artistId);
    if (!artist) continue;
    raw.push({ id: rel.id, title: rel.title, artist: artist.name, artistId: artist.id, releaseId: rel.id, isPlayer: true, units, genre: releaseGenreForMarket(s, rel, market, year) });
  }
  return raw;
}

function dvdCandidates(s: GameState, ctx: ChartCtx, market: SceneMarketId, absWeek: number, year: number): RawEntry[] {
  const raw: RawEntry[] = [];
  // 本地乐坛影像作品
  const list = ctx.localRels.get(`${market}:dvd`);
  if (list) {
    for (let i = 0; i < list.length; i++) {
      const { a, r } = list[i];
      const units = localReleaseUnits(market, r, absWeek, year);
      if (units >= 1) raw.push({ id: r.id, title: r.title, artist: a.name, isPlayer: false, units, genre: r.genre });
    }
  }
  // 本地乐坛头部艺人的演唱会/ MV 合集影像（合成供给，保证影像榜常年有竞争）
  const base = localUnitsBase(market, 'dvd', year);
  const tops = ctx.localTop.get(market) ?? [];
  const suffix = market === 'japan' ? ['LIVE DVD', 'MV COLLECTION', '武道館ライブ'] : market === 'korea' ? ['LIVE DVD', 'MV COLLECTION'] : ['LIVE', 'MV COLLECTION', 'TOUR DVD'];
  for (const a of tops) {
    for (let j = 0; j < 2; j++) {
      const h = hash01(`dvd:${a.id}:${j}:${Math.floor(absWeek / 5)}`);
      const h2 = hash01(`dvdt:${a.id}:${j}`);
      const units = base * (0.55 + a.heat / 120) * (0.5 + h * 0.9) * (j === 0 ? 1 : 0.62);
      if (units < 1) continue;
      raw.push({ id: `syn_dvd_${market}_${a.id}_${j}`, title: `${a.name.split(' ')[0]} ${suffix[Math.floor(h2 * suffix.length) % suffix.length]}`, artist: a.name, isPlayer: false, units, genre: a.genre });
    }
  }
  // 玩家影像作品（独立影像作品 + 巡演精选 DVD + 带 dvdInfo 的旧版巡演 DVD）
  for (let i = 0; i < ctx.playerDvds.length; i++) {
    const rel = ctx.playerDvds[i];
    if (market !== 'us' && !isReleasedOverseas(rel, market)) continue;
    const age = absWeek - (rel.regionReleaseAbsWeek?.[market] ?? rel.releaseAbsWeek);
    if (age < 0 || age > 104) continue;
    let units = playerWeeklyUnits(s, rel, market, absWeek);
    if (units < 1) continue;
    const wind = marketWindScore(market, rel.genre, year);
    units *= 0.72 + (wind / 100) * 0.56;
    units *= editionUnitsMult(rel, market);
    const artist = ctx.artistOf.get(rel.artistId);
    raw.push({ id: rel.id, title: rel.title, artist: artist?.name ?? rel.dvdInfo?.tourName ?? 'Unknown', artistId: artist?.id, releaseId: rel.id, isPlayer: true, units, genre: rel.genre });
  }
  return raw;
}

function tourCandidates(s: GameState, ctx: ChartCtx, absWeek: number, year: number): RawEntry[] {
  const raw: RawEntry[] = [];
  // 玩家巡演：取本周 weeklyLog 的 gross
  for (const t of s.tours) {
    const log = t.weeklyLog ?? [];
    let hit = null;
    for (let i = log.length - 1; i >= 0; i--) if (log[i].absWeek === absWeek) { hit = log[i]; break; }
    if (!hit || hit.gross <= 0) continue;
    const artist = ctx.artistOf.get(t.artistId);
    raw.push({ id: `tour_${t.id}`, title: t.name, artist: artist?.name ?? 'Unknown', artistId: t.artistId, releaseId: undefined, isPlayer: true, units: Math.round(hit.gross), gross: Math.round(hit.gross), attendance: hit.attendance });
  }
  // 竞争巡演（全球乐坛大牌 + 对手厂牌艺人）
  const dScale = dollarScale(year);
  const names: { artist: string; title: string }[] = [];
  for (const m of CHART_SCENE_MARKETS) {
    const tops = (ctx.localTop.get(m) ?? []).slice(0, 2);
    for (const a of tops) names.push({ artist: a.name, title: m === 'japan' ? `${a.name} 全国ツアー` : `${a.name} World Tour` });
  }
  const rivalTop = s.rivals.activeAlbums.filter((r) => !r.ended).sort((a, b) => b.points - a.points).slice(0, 5);
  for (const r of rivalTop) {
    const ar = s.rivals.artists.find((a) => a.id === r.artistId);
    if (ar) names.push({ artist: ar.name, title: `${ar.name} Live Tour` });
  }
  const bucket = Math.floor(absWeek / 8); // 巡演持续数周，票房逐周波动
  for (const n of names.slice(0, 16)) {
    const h1 = hash01(`${n.title}:${bucket}`);
    const h2 = hash01(`${n.title}:week:${absWeek}`);
    const gross = Math.round((900000 + h1 * 8200000) * dScale * (0.65 + h2 * 0.7));
    raw.push({ id: `syn_tour_${n.artist}_${n.title}`, title: n.title, artist: n.artist, isPlayer: false, units: gross, gross, attendance: Math.round(gross / (85 * dScale)) });
  }
  return raw;
}

/* ------------------------------- 每周结算 ------------------------------- */

// 周榜快照：当年完整保留在工作集（年末由 archiveRegionYearSnapshots 压缩进 regionChartsArchive 永久留存）

function profStart(): number { return typeof (globalThis as any).__ENCORE_PROF__ === 'object' && (globalThis as any).__ENCORE_PROF__ !== null ? performance.now() : 0; }
function profMark(name: string, t0: number): void { if (t0) { const pr = (globalThis as any).__ENCORE_PROF__; pr[name] = (pr[name] ?? 0) + (performance.now() - t0); } }

type RegionChartMeta = NonNullable<GameState['regionChartsMeta']>;

/** r68：UK 单曲榜 ACR + 主艺人 3 首上限（在排序取榜前对候选应用；meta 存原始单位供下周 WoW 比较） */
function applyUkSinglesChartRules(meta: RegionChartMeta, chartKey: string, raw: RawEntry[], year: number, week: number, absWeek: number): void {
  if (ukSingleAcrFor(year, week).enabled) {
    let sumCur = 0, sumPrev = 0, cnt = 0;
    for (const x of raw) {
      const prev = meta[`${chartKey}:${x.id}`];
      if (prev && prev.lastAbs === absWeek - 1 && typeof prev.units === 'number' && prev.units > 0) {
        sumCur += x.units; sumPrev += prev.units; cnt += 1;
      }
    }
    const marketWow = cnt > 0 && sumPrev > 0 ? sumCur / sumPrev - 1 : 0;
    const share = ukSingleStreamShareFor(year);
    for (const x of raw) {
      const prev = meta[`${chartKey}:${x.id}`];
      const continuing = !!prev && prev.lastAbs === absWeek - 1;
      const weeksNow = continuing && prev ? prev.weeks + 1 : 1;
      const prevUnits = continuing && prev && typeof prev.units === 'number' && prev.units > 0 ? prev.units : null;
      const ageWeeks = x.ageWeeks != null ? x.ageWeeks : (prev?.ukFirstAbs != null ? absWeek - prev.ukFirstAbs : 0);
      const decision = ukUpdateAcrState({
        year, week, weeksOnChart: weeksNow, prevUnits, currentUnits: x.units, marketWow,
        prevDeclineStreak: continuing ? (prev?.ukDecline ?? 0) : 0,
        prevAcr: !!prev?.ukAcr,
        ageWeeks, isHoliday: !!x.isHoliday,
      });
      x.ukRawUnits = x.units;
      x.ukDecline = decision.declineStreak;
      x.ukAcr = decision.acr;
      x.ukFirstAbs = prev?.ukFirstAbs ?? absWeek;
      if (decision.acr) x.units = ukAcrApply(x.units, share, true);
    }
  }
  const cap = ukSingleArtistCapFor(year, week);
  if (cap != null) {
    raw.sort((a, b) => b.units - a.units);
    const kept = ukApplyArtistCap(raw, cap);
    raw.length = 0;
    for (const x of kept) raw.push(x);
  }
}

/** r68：UK 专辑榜 SEA-2（以同企划在榜单曲占专辑消费的集中度近似前两首热单；SEA-2 只作用于流媒体部分） */
function applyUkAlbumsChartRules(ctx: ChartCtx, raw: RawEntry[], year: number, week: number, absWeek: number): void {
  const rule = ukAlbumStreamRuleFor(year, week);
  if (!rule.sea2) return;
  const share = ukAlbumStreamShareFor(year);
  for (const x of raw) {
    let factor: number;
    if (x.isPlayer && x.releaseId) {
      const rel = ctx.releaseOf.get(x.releaseId);
      let top2 = 0;
      if (rel?.projectId) {
        const linked: number[] = [];
        for (const sr of ctx.playerSingles) {
          if (sr.projectId !== rel.projectId) continue;
          if (sr.regionWeekly?.absWeek !== absWeek) continue;
          const u = sr.regionWeekly.units?.uk ?? 0;
          if (u > 0) linked.push(u);
        }
        linked.sort((a, b) => b - a);
        top2 = (linked[0] ?? 0) + (linked[1] ?? 0);
      }
      const dominance = top2 > 0 ? top2 / (top2 + Math.max(1, x.units)) : 0;
      const base = 0.94 - 0.03 * hash01('uk-sea2-base:' + x.id);
      factor = clamp(base - dominance * 0.45, 0.42, 0.98);
    } else {
      factor = 0.83 + 0.14 * hash01('uk-sea2:' + x.id);
    }
    x.units = ukAlbumSea2AdjustedUnits(x.units, year, factor);
  }
}

export function processRegionCharts(s: GameState, rng: Rng): void {
  const absWeek = s.date.absWeek;
  const year = s.date.year;
  const week = s.date.week;
  // 本地乐坛持续推演（r64：只维护美国 / 英国 / 欧洲大陆 / 日本 4 个榜单市场；韩国/拉美/澳新仅保留出口销量与当地知名度）
  const __tl = profStart();
  ensureLocalScene(s, rng);
  simulateLocalScene(s, rng);
  profMark('4b0_localScene', __tl);

  if (!s.regionCharts) s.regionCharts = [];
  if (!s.regionChartsMeta) s.regionChartsMeta = {};
  const meta = s.regionChartsMeta;
  if (!s.regionSeason || s.regionSeasonYear !== year) { s.regionSeason = {}; s.regionSeasonYear = year; }
  const newPositions = new Map<Release, Record<string, number>>();
  for (const r of s.releases) { if (r.regionChartPos) r.regionChartPos = undefined; }

  const jobs: { regionId: string; kind: RegionChartKind }[] = [];
  for (const spec of MARKET_CHARTS) {
    for (const k of spec.charts) jobs.push({ regionId: spec.market, kind: k as RegionChartKind });
  }
  jobs.push({ regionId: 'global', kind: 'tour' });

  const __tc0 = profStart();
  const ctx = buildChartCtx(s, absWeek, year);
  profMark('4b1_candidates', __tc0);

  for (const job of jobs) {
    const { regionId, kind } = job;
    if (regionId !== 'global') {
      const spec = marketSpec(regionId);
      if (spec?.videoStartYear && kind === 'dvd' && year < spec.videoStartYear) continue;
    }
    const chartKey = `${regionId}:${kind}`;
    const __tc = profStart();
    let raw: RawEntry[];
    if (regionId === 'global') raw = tourCandidates(s, ctx, absWeek, year);
    else if (regionId === 'us' && (kind === 'single' || kind === 'album')) raw = usMainCandidates(s, kind);
    else if (kind === 'dvd') raw = dvdCandidates(s, ctx, regionId as SceneMarketId, absWeek, year);
    else if (kind === 'combined') raw = combinedCandidates(s, ctx, regionId as SceneMarketId, absWeek, year);
    else raw = marketCandidates(s, ctx, regionId as SceneMarketId, kind === 'album' ? 'album' : 'single', absWeek, year);
    // r68：UK Official Charts 真实规则（单曲 ACR + 主艺人 3 首上限；专辑 SEA-2 前两首流媒体热单中和）
    if (regionId === 'uk' && kind === 'single') applyUkSinglesChartRules(meta, chartKey, raw, year, week, absWeek);
    else if (regionId === 'uk' && kind === 'album') applyUkAlbumsChartRules(ctx, raw, year, week, absWeek);

    raw.sort((a, b) => b.units - a.units);
    const top = raw.slice(0, 20);
    const extraPlayer = raw.slice(20).filter((x) => x.isPlayer && x.units > 0).slice(0, 6);
    const listed = [...top, ...extraPlayer];
    profMark('4b1_candidates', __tc);
    const __ts = profStart();
    const entries: RegionChartEntry[] = listed.map((x, i) => {
      const pos = i + 1;
      const mKey = `${chartKey}:${x.id}`;
      const prev = meta[mKey];
      const continuing = prev && prev.lastAbs === absWeek - 1;
      const lastPos = prev ? (continuing ? prev.lastPos : prev.lastPos) : null;
      const weeks = continuing ? prev.weeks + 1 : 1;
      const peak = continuing ? Math.min(prev.peak, pos) : pos;
      meta[mKey] = {
        lastPos: pos, lastAbs: absWeek, peak, weeks,
        units: x.ukRawUnits ?? x.units,
        ...(x.ukAcr != null ? { ukDecline: x.ukDecline ?? 0, ukAcr: x.ukAcr, ukFirstAbs: x.ukFirstAbs ?? absWeek } : {}),
      };
      return {
        pos, id: x.id, title: x.title, artist: x.artist, artistId: x.artistId, isPlayer: x.isPlayer, releaseId: x.releaseId,
        units: Math.round(x.units), lastPos: continuing || prev ? lastPos : null, peak, weeks,
        regionId, kind, gross: x.gross, attendance: x.attendance,
      };
    });
    const snap: RegionChartSnapshot = { regionId, kind, absWeek, year, week, entries };
    s.regionCharts.push(snap);
    // 年内累计（年末据此生成完整年榜；与周榜快照留存周数无关）
    const seasonMap = ((s.regionSeason ??= {})[chartKey] ??= {});
    for (const e of entries) {
      const rec = seasonMap[e.id] ?? (seasonMap[e.id] = { t: e.title, a: e.artist, u: 0, w: 0, p: 999, pl: e.isPlayer ? 1 : undefined, rid: e.releaseId, ai: e.artistId });
      rec.u += e.units; rec.w += 1; if (e.pos < rec.p) rec.p = e.pos; rec.t = e.title; rec.a = e.artist;
      if (e.gross != null) rec.g = (rec.g ?? 0) + e.gross;
      if (e.attendance != null) rec.at = (rec.at ?? 0) + e.attendance;
    }
    // 留存历史最佳（艺人地区榜最佳 / 旗下冠军周数）：独立累计，不依赖周榜工作集是否已归档
    for (const e of entries) {
      if (e.artistId) {
        const bk = `${e.artistId}:${chartKey}`;
        const bestMap = (s.regionArtistBest ??= {});
        const best = bestMap[bk];
        if (!best || e.pos < best.peak) {
          bestMap[bk] = { title: e.title, artist: e.artist, isPlayer: e.isPlayer, peak: e.pos, weeks: e.weeks, units: e.units, year };
        } else if (e.pos === best.peak && e.weeks > best.weeks) {
          best.weeks = e.weeks; best.year = year; best.title = e.title; best.units = Math.max(best.units, e.units);
        }
      }
      if (e.isPlayer && e.pos === 1) {
        const n1 = (s.regionNo1Weeks ??= {});
        n1[chartKey] = (n1[chartKey] ?? 0) + 1;
      }
    }

    // 玩家反馈：名次热度 / 地区欢迎度 / 日本卖气 / 巡演声望
    profMark('4b2_snapshots', __ts);
    const __tf = profStart();
    let jobDef: RegionChartDef | undefined;
    let jobChartLabel: string | undefined;
    for (const e of entries) {
      if (!e.isPlayer || !e.releaseId) continue;
      if (regionId === 'us' && (kind === 'single' || kind === 'album')) continue; // 美国主榜反馈由 charts.ts 负责
      const rel = ctx.releaseOf.get(e.releaseId);
      if (!rel) continue;
      const artist = ctx.artistOf.get(rel.artistId);
      if (!artist) continue;
      let posMap = newPositions.get(rel);
      if (!posMap) { posMap = {}; newPositions.set(rel, posMap); }
      posMap[chartKey] = e.pos;
      if (e.pos === 1) {
        if (regionId !== 'global') bumpRegionPop(artist, regionId, 0.9);
        rel.heat = clamp(rel.heat + (kind === 'dvd' ? 5 : 3), 0, 100);
        if (regionId === 'japan') {
          artist.japanBaiqi = clamp(japanBaiqiOf(artist) + (kind === 'single' ? 3.2 : kind === 'dvd' ? 1.8 : 2.4), 0, 100);
          artist.cooldowns['jpChartTop'] = absWeek;
        }
        if (regionId === 'global') artist.fame = clamp(artist.fame + 0.35, 0, 100);
        const wasNo1 = artist.cooldowns?.[`no1:${chartKey}`] === absWeek - 1;
        artist.cooldowns[`no1:${chartKey}`] = absWeek;
        if (!wasNo1) {
          if (regionId === 'japan' || regionId === 'global') artist.fame = clamp(artist.fame + 0.5, 0, 100);
          const def = jobDef ?? (jobDef = regionMarketDef(regionId as ChartMarketId));
          const chartLabel = jobChartLabel ?? (jobChartLabel = regionChartTitle(regionId, kind, year));
          const flag = regionId === 'global' ? '🌐' : marketFlag(regionId as SceneMarketId);
          const body = regionId === 'global'
            ? `本周全球巡演票房榜出炉：${artist.name} 的《${rel.title}》以约 $${Math.round(e.gross ?? e.units).toLocaleString()} 的周票房登顶第 1 名（在榜 ${e.weeks} 周）。`
            : `${def.flag} ${def.name}市场大爆发：本周以约 ${Math.round(e.units).toLocaleString()} ${kind === 'dvd' ? '张影像销量' : '的销量'}拿下${chartLabel}第 1 名（在榜 ${e.weeks} 周）${regionId === 'japan' ? '；日本歌迷的购买欲被彻底点燃，卖气上升！' : '。'}`;
          news(s, `🏆 ${artist.name}《${rel.title}》登顶${chartLabel}！`, 'chart', body, 'player', flag);
        }
      } else if (e.pos <= 3) {
        if (regionId !== 'global') bumpRegionPop(artist, regionId, 0.4);
        if (regionId === 'japan') { artist.japanBaiqi = clamp(japanBaiqiOf(artist) + 1.2, 0, 100); artist.cooldowns['jpChartTop'] = absWeek; }
      } else if (e.pos <= 10) {
        if (regionId !== 'global') bumpRegionPop(artist, regionId, 0.16);
        if (regionId === 'japan') { artist.japanBaiqi = clamp(japanBaiqiOf(artist) + 0.5, 0, 100); artist.cooldowns['jpChartTop'] = absWeek; }
      } else if (regionId === 'japan') {
        artist.japanBaiqi = clamp(japanBaiqiOf(artist) + 0.12, 0, 100);
      }
    }
    profMark('4b3_feedback', __tf);
  }
  // 写回名次
  for (const [rel, posMap] of newPositions) rel.regionChartPos = posMap;
}

/* ------------------------------- 地区分部 / 合作与卖气每周演化 ------------------------------- */

export function processRegionOps(s: GameState, _rng: Rng, _report?: FinanceReport): void {
  const weekAbs = s.date.absWeek;
  const branches = Object.values(s.regionOps ?? {}).filter((o) => o.mode === 'branch');
  if (branches.length) {
    for (const op of branches) {
      for (const artist of s.artists) {
        const cur = artist.regionPop?.[op.regionId];
        if (typeof cur !== 'number') continue;
        if (cur < 85) bumpRegionPop(artist, op.regionId, 0.09 * (1 - cur / 100));
      }
    }
  }
  for (const artist of s.artists) {
    const b = japanBaiqiOf(artist);
    const lastTop = artist.cooldowns?.['jpChartTop'];
    const idleWeeks = lastTop == null ? 999 : weekAbs - lastTop;
    let nb = b;
    if (idleWeeks > 6) {
      const decay = (b > 60 ? 0.34 : b > 35 ? 0.2 : b > 18 ? 0.1 : 0.03);
      const target = 14;
      if (b > target) nb = Math.max(target, b - decay);
    }
    if (Math.abs(nb - b) > 0.001) artist.japanBaiqi = Math.round(nb * 100) / 100;
    else if (artist.japanBaiqi == null) artist.japanBaiqi = Math.round(b * 100) / 100;
  }
}

/** 给界面的日本市场大盘摘要 */
export function japanMarketSummary(year: number): { scale: number; topGenres: { genre: GenreId; score: number }[]; physicalLabel: string; bestOfNote: string } {
  const scale = regionScale('japan', year);
  const genres: GenreId[] = ['pop', 'rock', 'synthpop', 'jazz', 'metal', 'edm', 'disco', 'funk', 'punk', 'soul', 'folk', 'grunge', 'rnb', 'hiphop', 'reggae', 'latin', 'country'];
  const topGenres = genres.map((g) => ({ genre: g, score: Math.round(clamp(regionTaste('japan', g, year) * 46, 5, 100)) })).sort((a, b) => b.score - a.score).slice(0, 5);
  const physicalLabel = year < 1970 ? '黑胶 45 转单曲 + LP 专辑为主，唱片行是核心渠道' : year < 1980 ? '黑胶与卡带并行，偶像单曲开始走量' : year < 1990 ? 'CD 时代来临：单曲 CD 与专辑 CD 销量暴涨，音乐节目打歌最关键' : year < 2000 ? '实体黄金年代：精选集与多版本单曲盛行，百万销量屡见不鲜' : year < 2010 ? '实体依然坚挺：特典商法、初回限定盘与复数购入文化盛行' : year < 2020 ? '实体偶像团冲榜凶猛，数字下载与流媒体缓慢上升' : '实体收藏与流媒体并行，精选集仍是老牌歌手最稳的生意';
  return { scale, topGenres, physicalLabel, bestOfNote: '日本听众极爱精选集：精选集在日本卖得特别快，但会明显消耗「卖气」，让之后的新作首周卖不动。' };
}

void refsFor;
