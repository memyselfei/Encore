/* 周榜结算、走势与累计、年榜/十年榜/历史总榜、年度盛典（格莱美 / VMA / AMA） */
import {
  AccumEntry, AllTimeEntry, AwardResult, ChartRow, DecadeArchive, GameState, GenreId, Release, RivalRelease, WeekMetrics, YearArchive,
  YearAwards, YearSummary,
} from './types';
import { Rng, clamp, round } from './rng';
import {
  allTimeCoefficient, albumUnitsSplit, conversionRows, deriveMetricsFromPoints, HOT100_POINT_SCALE, refPointScale, refsFor, singleEquivalentUnits, streamMixFor, weightedStreams, streamPointsFor, eraForYear,
} from './eras';
import { GENRE_MAP, GENRE_MAP as GM, genreName, genreFit } from './genres';
import { addFans, queueFans, hasTrait } from './artists';
import { findArtistById, findProjectById, findReleaseById, news, applySalesBoost, applyStreamBoost, emptyMetrics, nextCertAt } from './releases';
import { fillChartRows } from './chartfill';
import { imprintNameOf } from './projects';
import { findRivalRelease, findRivalArtist, rivalArtistName, rivalLabelOf, rivalLabelTier, rivalTierBasePrestige } from './rivals';
import { awardsEditionLabel, finalizeAwardsSeason } from './awards';
import { getUSWeekByAbs } from './chartarchive';
import {
  CHART_YEAR_END_WEEK, CHART_YEAR_START_WEEK, YEAR_END_ALBUMS_LIMIT, YEAR_END_SINGLES_LIMIT,
  compactAccEntry, compactAccMap, makeYearEndPeriod, sortAccMap, standardChartYearPeriod,
} from './yearend';

const SINGLE_ROWS = 100;
const ALBUM_ROWS = 200; // Billboard 200：完整 200 张专辑

function rowLabel(s: GameState, release: Release, artistName: string, artistId?: string): string {
  const a = artistId ? findArtistById(s, artistId) : undefined;
  if (a && s.artists.includes(a)) return imprintNameOf(s, a);
  return s.label.name;
  void release; void artistName;
}

export function metricsForRivalSingle(r: RivalRelease, year: number) {
  // 现实里 Hot 100 的销量随名次下滑比电台快得多：对手单曲的销量权重减半、电台权重略升，
  // 避免把冠军单曲显示成一发行就卖 20–26 万张（现实 80 年代冠军单曲周销约 8–15 万张）
  const baseSkew = { ...r.skew, sales: r.skew.sales * 0.55, airplay: r.skew.airplay * 1.05 };
  const d = deriveMetricsFromPoints(r.points, year, r.isHoliday ? { ...baseSkew, airplay: baseSkew.airplay * 0.9, streams: baseSkew.streams * 1.15, video: baseSkew.video * 1.2 } : baseSkew);
  const m = emptyMetrics();
  m.units = d.units;
  m.airplay = d.airplay;
  // r100.5：对手单曲电台听众封顶 = 参考电台 ×1.1（与对手专辑 metricsForRivalAlbum 的上限同口径）。
  // 此前单曲没有上限：电台权重被 ×1.05 放大后由点数反推，2008 年榜首动辄显示 2 亿+ 听众（参考 95M、玩家同档单曲约 40–60M）。
  // 封顶用软饱和（0.62×上限以上用 x/(1+x) 压缩，渐近逼近上限 1.1×ref，见下方 r1022 说明）：硬 min 会让 20 多首歌同时卡在同一个 105M 上，一眼假。
  const airCap = refsFor(year).airplay * 1.1;
  const airKnee = airCap * 0.62;
  if (m.airplay > airKnee) {
    // r1022：用有理饱和 x/(1+x) 代替 tanh——两者都单调渐近 1.1×ref，但 x 很大时 tanh 在双精度里会直接等于 1，
    // 导致 1.6× 与 2.4× 的极端单曲卡在同一个精确封顶值；x/(1+x) 对任意有限 x 都不会等于上限，保留区分度。
    const x = (m.airplay - airKnee) / (airCap - airKnee);
    m.airplay = airKnee + (airCap - airKnee) * (x / (1 + x));
  }
  m.jukebox = d.jukebox;
  m.streamsPaid = d.streamsPaid; m.streamsAd = d.streamsAd; m.streamsProgrammed = d.streamsProgrammed; m.streamsVideo = d.streamsVideo;
  m.streamsTotal = d.streamsTotal; m.streamsWeighted = d.streamsWeighted;
  m.points = r.points;
  // r100.2：与玩家单曲口径对齐——等效销量 = 纯销量 + 点播音频流/100 或 150（2013+），2013 前 = 纯销量；点数另列
  m.equivalentUnits = singleEquivalentUnits(year, d.units, d.streamsPaid + d.streamsAd);
  return m;
}

function metricsForRivalAlbum(r: RivalRelease, year: number) {
  const split = albumUnitsSplit(year, r.points);
  const m = emptyMetrics();
  // r100.2：专辑等效销量 = 纯销量 + TEA + SEA（albumUnitsSplit 拆分后三项之和 = chartUnits；2014 前 = 纯销量）
  m.units = split.units; m.tea = split.tea; m.sea = split.sea; m.chartUnits = r.points; m.points = r.points; m.equivalentUnits = split.units + split.tea + split.sea;
  const refs = refsFor(year);
  // r100.1：对手专辑的估算流媒体/电台按专辑消费量量级反推（不再借用 Hot 100 单曲参考点数，否则专辑展示数据会缩小数倍）
  const d = deriveMetricsFromPoints(refs.album * Math.min(1.05, r.strength * 0.6), year, { ...r.skew, sales: 0.05, airplay: 0.5, streams: 1.0, video: 0.8 });
  m.streamsPaid = d.streamsPaid; m.streamsAd = d.streamsAd; m.streamsProgrammed = d.streamsProgrammed; m.streamsVideo = d.streamsVideo;
  m.streamsTotal = d.streamsTotal; m.streamsWeighted = d.streamsWeighted; m.airplay = Math.min(refs.airplay * 1.1, d.airplay);
  return m;
}

/** r1029-B：归档周解码后行内 metrics 已被精简（只保留名次/点数/标题等），渲染时按当周同一套年代折算口径
 *  反推纯销量 / 等效销量 / SEA / TEA / 流媒体 / 电台，避免历史周榜单销量列整列显示横线。
 *  口径与 metricsForRivalSingle / metricsForRivalAlbum 一致；缺对手对象时用中性默认强度。 */
export function metricsForArchivedRow(r: ChartRow, year: number, kind: 'single' | 'album'): WeekMetrics {
  const m = emptyMetrics();
  m.points = r.points;
  if (kind === 'album') {
    // 专辑点数本身就是消费量（专辑单位）量级，直接按年代口径拆纯销 / TEA / SEA
    const split = albumUnitsSplit(year, r.points);
    m.units = split.units; m.tea = split.tea; m.sea = split.sea;
    m.chartUnits = r.points; m.equivalentUnits = split.units + split.tea + split.sea;
    return m;
  }
  const d = deriveMetricsFromPoints(r.points, year, { sales: 0.55, airplay: 1.05, streams: 1.15, video: 1.2, jukebox: 1 });
  m.units = d.units; m.airplay = d.airplay; m.jukebox = d.jukebox;
  m.streamsPaid = d.streamsPaid; m.streamsAd = d.streamsAd; m.streamsProgrammed = d.streamsProgrammed; m.streamsVideo = d.streamsVideo;
  m.streamsTotal = d.streamsTotal; m.streamsWeighted = d.streamsWeighted;
  m.equivalentUnits = singleEquivalentUnits(year, d.units, d.streamsPaid + d.streamsAd);
  return m;
}

/* ------------------------------- r83：Billboard 式跨年榜期 · 年榜快照 / 迁移 ------------------------------- */

export interface FreezeSnapshotOpts { startAbsWeek?: number; endAbsWeek?: number; weeks?: number; }

/** 封存某榜期快照（第 44 周末调用；或旧存档迁移时按实际累计封存） */
export function freezeYearEndSnapshot(s: GameState, year: number, opts: FreezeSnapshotOpts = {}): import('./types').YearEndSnapshot {
  s.charts.yearEndSnapshots ??= {};
  const std = standardChartYearPeriod(s, year);
  const endAbsWeek = opts.endAbsWeek ?? s.date.absWeek;
  const startAbsWeek = opts.startAbsWeek ?? s.accumulators.chartYearStartAbsWeek ?? std.startAbsWeek;
  const weeks = opts.weeks ?? s.accumulators.chartYearWeeks ?? Math.max(1, endAbsWeek - startAbsWeek + 1);
  const period = makeYearEndPeriod(s, year, startAbsWeek, endAbsWeek, weeks);
  const snap: import('./types').YearEndSnapshot = {
    year, period,
    singles: compactAccMap(s.accumulators.singles),
    albums: compactAccMap(s.accumulators.albums),
  };
  s.charts.yearEndSnapshots[String(year)] = snap;
  return snap;
}

/** 第 45 周开始新榜期：上一榜期若无快照则先补封存，再清空年度累计，把 45–52 周计入下一年榜期 */
export function maybeRolloverChartYear(s: GameState, year: number, week: number, absWeek: number): boolean {
  if (!s.charts.yearEndV2) return false;
  if (week !== CHART_YEAR_START_WEEK) return false;
  if (s.accumulators.year !== year) return false;
  if (!s.charts.yearEndSnapshots?.[String(year)]) {
    const endAbs = Math.max(0, absWeek - 1);
    const startAbs = s.accumulators.chartYearStartAbsWeek ?? standardChartYearPeriod(s, year).startAbsWeek;
    const weeks = s.accumulators.chartYearWeeks ?? Math.max(1, Math.min(52, endAbs - startAbs + 1));
    freezeYearEndSnapshot(s, year, { startAbsWeek: startAbs, endAbsWeek: endAbs, weeks });
  }
  s.accumulators.singles = {};
  s.accumulators.albums = {};
  s.accumulators.year = year + 1;
  s.accumulators.chartYearStartAbsWeek = absWeek;
  s.accumulators.chartYearWeeks = 0;
  return true;
}

/** 旧存档旧年榜（Top 40、无 period）若对应周榜仍在 archiveUS，则按 Billboard 榜期重建 Top 100 / Top 200 */
function rebuildLegacyYearArchiveFromWeeks(s: GameState, year: number): boolean {
  const old = s.charts.years[String(year)];
  if (!old) return false;
  const endAbs = (year - s.startYear) * 52 + (CHART_YEAR_END_WEEK - 1);
  if (endAbs < 0) return false;
  const startAbs = Math.max(0, endAbs - 51);
  const sm: Record<string, AccumEntry> = {};
  const am: Record<string, AccumEntry> = {};
  let found = 0;
  for (let abs = startAbs; abs <= endAbs; abs++) {
    const wk = getUSWeekByAbs(s, abs);
    if (!wk) continue;
    found++;
    for (const r of wk.singles ?? []) accumulate(sm, r);
    for (const r of wk.albums ?? []) accumulate(am, r);
  }
  if (found < (year === s.startYear ? 28 : 40)) return false;
  const singles = sortAccMap(sm, YEAR_END_SINGLES_LIMIT);
  const albums = sortAccMap(am, YEAR_END_ALBUMS_LIMIT);
  s.charts.years[String(year)] = {
    ...old, singles, albums,
    period: makeYearEndPeriod(s, year, startAbs, endAbs, found),
    rebuilt: true, legacy: undefined,
  };
  return true;
}

/** 迁移旧存档：启用跨年榜期；旧版年榜尝试按周榜重建；封存当前已完成榜期 */
export function ensureYearEndSystem(s: GameState): void {
  if (!s.charts) return;
  s.charts.yearEndSnapshots ??= {};
  if (!s.accumulators.singles) s.accumulators.singles = {};
  if (!s.accumulators.albums) s.accumulators.albums = {};
  if (!Number.isFinite(s.accumulators.year)) s.accumulators.year = s.date.year;
  if (s.charts.yearEndV2) {
    if (s.accumulators.chartYearStartAbsWeek == null) s.accumulators.chartYearStartAbsWeek = standardChartYearPeriod(s, s.accumulators.year).startAbsWeek;
    if (s.accumulators.chartYearWeeks == null) s.accumulators.chartYearWeeks = Math.max(0, Math.min(52, s.date.week - 1));
    return;
  }
  const year = s.date.year, week = s.date.week, absWeek = s.date.absWeek;
  s.charts.yearEndV2 = true;
  if (week >= CHART_YEAR_START_WEEK) {
    // 旧版累计按自然年从第 1 周开始；先封存为当前年榜快照，再把后续周次计入下一年榜期
    const startAbs = Math.max(0, (year - s.startYear) * 52);
    const endAbs = Math.max(startAbs, absWeek - 1);
    const weeks = Math.max(1, Math.min(52, endAbs - startAbs + 1));
    if (!s.charts.yearEndSnapshots[String(year)]) freezeYearEndSnapshot(s, year, { startAbsWeek: startAbs, endAbsWeek: endAbs, weeks });
    s.accumulators.singles = {}; s.accumulators.albums = {};
    s.accumulators.year = year + 1;
    s.accumulators.chartYearStartAbsWeek = absWeek;
    s.accumulators.chartYearWeeks = 0;
  } else {
    s.accumulators.year = year;
    s.accumulators.chartYearStartAbsWeek = Math.max(0, (year - s.startYear) * 52);
    s.accumulators.chartYearWeeks = Math.max(0, Math.min(44, week - 1));
  }
  for (const [k, arch] of Object.entries(s.charts.years ?? {})) {
    if (!arch || arch.period || arch.rebuilt || arch.legacy) continue;
    const y = Number(k);
    if (!Number.isFinite(y)) continue;
    if (!rebuildLegacyYearArchiveFromWeeks(s, y)) arch.legacy = true;
  }
}

/** 取某年终榜构建源：快照优先；否则当前活跃榜期累计；否则空 */
function yearEndSourceFor(s: GameState, year: number): { singles: Record<string, AccumEntry>; albums: Record<string, AccumEntry>; period?: import('./types').YearEndPeriod } {
  const snap = s.charts.yearEndSnapshots?.[String(year)];
  if (snap) return { singles: snap.singles, albums: snap.albums, period: snap.period };
  if (s.accumulators.year === year) {
    const std = standardChartYearPeriod(s, year);
    const startAbs = s.accumulators.chartYearStartAbsWeek ?? std.startAbsWeek;
    const endAbs = Math.max(startAbs, Math.max(0, (s.charts.lastWeekAbs ?? (s.date.absWeek - 1))));
    const weeks = s.accumulators.chartYearWeeks ?? Math.max(1, std.weeks);
    return { singles: s.accumulators.singles, albums: s.accumulators.albums, period: makeYearEndPeriod(s, year, startAbs, endAbs, weeks) };
  }
  return { singles: {}, albums: {} };
}

function ensureAcc(map: Record<string, AccumEntry>, row: ChartRow): AccumEntry {
  if (!map[row.id]) {
    map[row.id] = {
      id: row.id, title: row.title, artist: row.artist, labelId: row.labelId, labelName: row.labelName, genre: row.genre,
      isPlayer: row.isPlayer, points: 0, weeks: 0, peak: 999, releaseId: row.releaseId, rivalId: row.rivalId, artistId: row.artistId,
      cover: row.cover, artistLook: row.artistLook, history: [], posHistory: [], weeksAtNo1: 0,
    };
  }
  return map[row.id];
}

function accumulate(map: Record<string, AccumEntry>, row: ChartRow): void {
  const e = ensureAcc(map, row);
  e.points += row.points;
  e.weeks += 1;
  e.peak = Math.min(e.peak, row.pos);
  if (row.pos === 1) e.weeksAtNo1 = (e.weeksAtNo1 ?? 0) + 1;
  if (e.history) { e.history.push(Math.round(row.points)); if (e.history.length > 72) e.history.shift(); }
  if (e.posHistory) { e.posHistory.push(row.pos); if (e.posHistory.length > 72) e.posHistory.shift(); }
  // 更新名称/厂牌（子厂牌可能变更）
  e.labelName = row.labelName; e.artist = row.artist;
}

function ensureAllTime(s: GameState, row: ChartRow): AllTimeEntry {
  if (!s.allTimeSingles[row.id]) {
    s.allTimeSingles[row.id] = {
      id: row.id, title: row.title, artist: row.artist, artistId: row.artistId, labelId: row.labelId, labelName: row.labelName,
      genre: row.genre, isPlayer: row.isPlayer, cover: row.cover, artistLook: row.artistLook, releaseId: row.releaseId, rivalId: row.rivalId,
      totalPoints: 0, rawPoints: 0, weeks: 0, peak: 999, weeksAtNo1: 0, firstYear: s.date.year, lastYear: s.date.year, peakPosHistory: [],
    };
  }
  return s.allTimeSingles[row.id];
}


export interface RecurrentRule {
  ageWeeks: number;      // 在榜达到该周数
  belowPos: number;      // 且排名低于该位置 → 转出主榜
  longWeeks: number;     // 超长在榜周数
  longBelowPos: number;  // 且低于该位置 → 转出主榜
  hardCapWeeks: number;  // 在榜满该周数强制转出（无则 999）
  tiers?: { weeks: number; belowPos: number }[]; // 多档 Recurrent 规则（2025 起 Billboard 新规）
  note: string;
}

/** 各年代 Recurrent（旧作转出）规则：让主榜保持流动性；节日单曲永久豁免；仅「下滑中」歌曲触发
 *  r64 按 Billboard 真实历史校准，r90 精确到年内周次（对照 Billboard 官方图表日期 / Talk of the Charts 规则史）：
 *  - 1991-11-30 前（1991 年第 48 周前）Hot 100 没有 Recurrent 规则，老歌靠热度自然下滑
 *  - 1991 年第 48 周（1991-11-30 榜期）启用 20 周/#20；1992 年 1 月改为 20 周/#40；1992 年春末（第 14 周）改为 20 周/#50 并沿用至 2015
 *  - 2015-12-05（2015 年第 49 周）新增 52 周/#25；2025-10-25（2025 年第 45 周 · 2026 榜期首周）改为 20/#50、26/#25、52/#10、78/#5 四档
 *  - week 省略时按第 52 周（该年年末规则）处理，兼容旧调用；主榜结算 / 规则弹窗 / 详情页都传具体周次
 *  - 被转出的歌曲可在强到足以重新打进 Top 50 时回榜（2025 新规明文允许；回榜后再次下滑仍按同一套档位转出） */
export function recurrentRuleFor(year: number, week?: number): RecurrentRule {
  const w = week == null ? 52 : clamp(Math.round(week), 1, 52);
  if (year < 1991 || (year === 1991 && w < 48)) {
    return { ageWeeks: 9999, belowPos: 0, longWeeks: 9999, longBelowPos: 0, hardCapWeeks: 9999, tiers: [], note: '1991-11-30 前 Hot 100 无 Recurrent 强制转出规则：老歌靠热度自然下滑，节日经典也可回榜' };
  }
  if (year === 1991) {
    return { ageWeeks: 20, belowPos: 20, longWeeks: 9999, longBelowPos: 0, hardCapWeeks: 9999, note: '1991-11-30（1991 年第 48 周）新规：在榜满 20 周且低于 #20 转出（1992 年 1 月改为 #40，1992 年春改为 #50）' };
  }
  if (year === 1992 && w < 14) {
    return { ageWeeks: 20, belowPos: 40, longWeeks: 9999, longBelowPos: 0, hardCapWeeks: 999, note: '1992 年 1 月规则：在榜满 20 周且低于 #40 转出（1992 年春改为 #50）' };
  }
  if (year < 2015 || (year === 2015 && w < 49)) {
    return { ageWeeks: 20, belowPos: 50, longWeeks: 9999, longBelowPos: 0, hardCapWeeks: 999, note: '1992–2015 规则：仅在榜满 20 周且低于 #50 转出；没有 52 周条款，长红热单可一直留在榜内' };
  }
  if (year < 2025 || (year === 2025 && w < 45)) {
    return { ageWeeks: 20, belowPos: 50, longWeeks: 52, longBelowPos: 25, hardCapWeeks: 999, note: '2015-12-05（第 49 周）起规则：在榜满 20 周且低于 #50，或满 52 周且低于 #25 转出（仅限“下滑中”的歌曲）' };
  }
  // 2025-10-25（2025 年第 45 周 · 2026 榜期首周）起 Billboard 新规：分档转出（低于 #5 满 78 周 / 低于 #10 满 52 周 / 低于 #25 满 26 周 / 低于 #50 满 20 周）
  return {
    ageWeeks: 20, belowPos: 50, longWeeks: 26, longBelowPos: 25, hardCapWeeks: 999,
    tiers: [{ weeks: 20, belowPos: 50 }, { weeks: 26, belowPos: 25 }, { weeks: 52, belowPos: 10 }, { weeks: 78, belowPos: 5 }],
    note: '2025-10-25（第 45 周 · 2026 榜期首周）起 Billboard 新规：在榜满 20 周且低于 #50、满 26 周且低于 #25、满 52 周且低于 #10、或满 78 周且低于 #5 即转出（仅限下滑中；节日单曲豁免）',
  };
}

export interface Billboard200CatalogRule {
  restricted: boolean;
  ageWeeks: number;
  belowPos: number;
  note: string;
}

/** r67：Billboard 200 目录专辑（catalog）规则——历史写实补完。
 *  - 1991-05-25 起 Billboard 200 / Top Pop Catalog Albums 划界：发行超过 18 个月的老专辑若跌出前 100，
 *    且没有仍在电台榜在播的单曲，将被移出 Billboard 200（只能进目录专辑榜）；
 *  - 2009-12-05 榜期起该限制取消（Billboard 2026 榜单图例明确 Billboard 200 无 recurrent rule），
 *    老专辑可以凭实际消费量回榜/长卖（如 Dark Side of the Moon 千周、Journey Greatest Hits 500 周）。
 * 游戏以年内第 21 周近似 1991-05-25、第 49 周近似 2009-12-05（与 35 年长测用第 N 周近似日历一致）。 */
export function billboard200CatalogRuleFor(year: number, week = 26): Billboard200CatalogRule {
  const restricted = (year > 1991 || (year === 1991 && week >= 21)) && (year < 2009 || (year === 2009 && week < 49));
  const note = restricted
    ? '目录专辑规则（1991-05-25 至 2009-11-28）：发行超过 18 个月的专辑跌出前 100 且无在播单曲时退出 Billboard 200'
    : year < 1991
      ? '1991-05-25 前 Billboard 200 无目录专辑 18 个月限制：老专辑凭实际销量可长期在榜'
      : '2009-12-05 起目录专辑限制取消：Billboard 200 无 Recurrent 强制转出，旧专辑凭实际消费量可回榜并长卖';
  return { restricted, ageWeeks: 78, belowPos: 100, note };
}

/** r67：某张专辑本周是否因 1991–2009 目录专辑规则被移出 Billboard 200。
 *  - ageWeeks > 78（发行超过 18 个月）；pos > 100（跌出前 100）；无同企划在播/在榜单曲（电台豁免）。 */
export function billboard200CatalogExcluded(
  rule: Billboard200CatalogRule,
  opts: { ageWeeks: number; pos: number; hasCurrentRadioSingle?: boolean },
): boolean {
  if (!rule.restricted) return false;
  if (opts.ageWeeks <= rule.ageWeeks) return false;
  if (opts.pos <= rule.belowPos) return false;
  return !opts.hasCurrentRadioSingle;
}

/** r67：专辑是否有同企划单曲仍在榜 / 电台在播（1991–2009 目录专辑规则豁免） */
function albumHasCurrentRadioSingle(s: GameState, album: Release): boolean {
  if (!album.projectId) return false;
  return s.releases.some((r) =>
    r.kind === 'single' && r.launched && !r.editionType && !r.soldCatalog && r.projectId === album.projectId
    && (r.lastSinglePos != null || (r.metrics?.airplay ?? 0) >= 1),
  );
}

/** r67：对手同名艺人的单曲是否仍在榜（对手无专辑-单曲外键，用同艺人近似） */
function rivalHasCurrentRadioSingle(s: GameState, artistId: string): boolean {
  return s.rivals.activeSingles.some((r) => !r.ended && r.artistId === artistId && r.lastPos != null);
}

/** 周榜结算：合并玩家作品与对手作品，返回本周完整榜单 */
export function computeWeeklyCharts(s: GameState, rng: Rng): { singles: ChartRow[]; albums: ChartRow[] } {
  const year = s.date.year;
  const week = s.date.week;
  const absWeek = s.date.absWeek;
  // r83：第 45 周开始新榜期（上年 45–52 周 + 本年 1–44 周 = 52 周）；第 44 周末在累计后封存快照
  maybeRolloverChartYear(s, year, week, absWeek);
  // 上周榜单（用于补满的虚构条目延续在榜周数/上周名次/最高名次）
  const prevSinglesRows = s.charts.lastSingles ?? [];
  const prevAlbumsRows = s.charts.lastAlbums ?? [];

  // ---------- 单曲榜 ----------
  type Cand = { row: Omit<ChartRow, 'pos' | 'lastPos' | 'peak' | 'weeks'>; lastPos: number | null; peak: number; weeks: number; prevPoints: number };
  const singleCands: Cand[] = [];
  for (const rel of s.releases) {
    if (rel.kind !== 'single' || !rel.launched || rel.lastMetricsAbsWeek !== absWeek) continue;
    if (rel.metrics.points <= 0) { rel.lastSinglePos = null; continue; }
    const artist = findArtistById(s, rel.artistId);
    const aName = artist?.name ?? 'Unknown';
    const prevPos = rel.lastSinglePos;
    const prevPeak = rel.peakSingle;
    const isRival = false;
    void isRival;
    singleCands.push({
      row: {
        id: rel.id, title: rel.title, artist: aName, artistId: rel.artistId, labelId: 'PLAYER',
        labelName: rowLabel(s, rel, aName, rel.artistId), genre: rel.genre, isPlayer: true, points: rel.metrics.points,
        metrics: rel.metrics, cover: rel.cover, releaseId: rel.id, artistLook: artist?.look,
      },
      lastPos: prevPos, peak: prevPeak ?? 999, weeks: rel.weeksOnChart, prevPoints: rel.chartPoints,
    });
  }
  // r95：专辑曲目自行入榜（下载/流媒体时代，无需电台、无需正式打单）——专辑里质量过硬的未打单曲目凭数字销量/流媒体折算点数进 Hot 100
  // 2005-02-12 起 Hot 100 计入数字下载并取消“必须先上电台榜 Top 75”门槛；2013 起加入流媒体。现实：Britney《Circus》的 Shattered Glass #70 等未打单曲目凭下载入榜；Do Somethin' 无实体单曲仍靠下载进榜 #100。
  if (year >= 2005) {
    // r100.1：自行入榜点数与 Hot 100 点数量级一致——数字曲目销量按当年销量除数（÷5/÷10）折算点数，流媒体按加权流 ÷1,250；
    // 门槛按当年「典型冠军点数」（refPointScale）的比例，而不是原始销量张数。
    const salesDiv = conversionRows(year).find((r) => r.key === 'sales')?.divisor ?? 10;
    const cutMinPts = refPointScale(year) * (year >= 2013 ? 0.025 : 0.03);
    for (const album of s.releases) {
      if (album.kind !== 'album' || !album.launched || album.editionType || album.compilation) continue;
      if (album.category === 'dvd' || album.category === 'live' || album.category === 'remix') continue;
      if (album.lastMetricsAbsWeek !== absWeek) continue;
      const proj = s.projects.find((p) => p.id === album.projectId);
      if (!proj || proj.type === 'single' || proj.variant === 'live') continue;
      const artist = findArtistById(s, album.artistId);
      if (!artist) continue;
      const tracks = proj.tracks;
      if (tracks.length < 2) continue;
      const m = album.metrics;
      const teaSales = Math.max(0, (m.tea ?? 0) * 10); // TEA 折算出的数字曲目销量（首）
      const teaPts = teaSales / Math.max(1, salesDiv) * HOT100_POINT_SCALE;   // 按当年销量除数折算并 ÷150 归一至百点制（r100.3）
      const streamPts = streamPointsFor(m.streamsWeighted ?? 0, year);
      if (teaPts <= 0 && streamPts <= 0) continue;
      const qualSum = tracks.reduce((t, x) => t + (x.hook * 0.55 + x.quality * 0.45), 0);
      const qualAvg = Math.max(50, qualSum / tracks.length);
      const aged = Math.pow(0.93, Math.min(30, Math.max(0, absWeek - album.releaseAbsWeek)));
      const singleTrackIds = new Set(s.releases.filter((r) => r.kind === 'single' && r.projectId === album.projectId && r.launched && !r.editionType).map((r) => r.trackIds[0]));
      for (const tr of tracks) {
        if (tr.fromReleaseId || singleTrackIds.has(tr.id)) continue;
        if (tr.filler && !tr.fillerUnlocked) continue;
        const ap = tr.hook * 0.55 + tr.quality * 0.45;
        if (ap < 68) continue; // 单曲本身必须过硬（抓耳+质量）才可能凭自身销量/流媒体自行入榜
        const share = Math.min(0.22, (ap / qualAvg) * 0.5 / tracks.length);
        const ptsRaw = (teaPts + streamPts) * share * aged;
        if (ptsRaw < cutMinPts) continue;
        (album.albumCutChart ??= {});
        const st = (album.albumCutChart[tr.id] ??= { lastPos: null, peak: null, weeks: 0, prevPoints: 0, totalPoints: 0 });
        if (st.recurrent) continue;
        const cutMetrics = { ...emptyMetrics(), points: ptsRaw, breakdown: [] };
        singleCands.push({
          row: {
            id: `cut:${album.id}:${tr.id}`, title: tr.title, artist: artist.name, artistId: artist.id, labelId: 'PLAYER',
            labelName: rowLabel(s, album, artist.name, artist.id), genre: tr.genre ?? album.genre, isPlayer: true, points: ptsRaw,
            metrics: cutMetrics, cover: album.cover, artistLook: artist.look, cut: { releaseId: album.id, trackId: tr.id },
          },
          lastPos: st.lastPos, peak: st.peak ?? 999, weeks: st.weeks, prevPoints: st.prevPoints,
        });
      }
    }
  }
  for (const r of s.rivals.activeSingles) {
    if (r.ended || r.points <= 0) continue;
    const label = rivalLabelOf(s, r.labelId);
    const artist = findRivalArtist(s, r.artistId);
    singleCands.push({
      row: {
        id: r.id, title: r.title, artist: artist?.name ?? 'Various Artists', artistId: r.artistId, labelId: r.labelId, labelName: label?.short ?? '独立厂牌',
        genre: r.genre, isPlayer: false, points: r.points, metrics: metricsForRivalSingle(r, year), cover: r.cover, rivalId: r.id, artistLook: artist?.look,
      },
      // r89：refreshRivals 已在本周结算前改写 r.points；上周点数必须取 run 末条，否则「下滑中」恒为 false、Recurrent 对对手永远不触发
      lastPos: r.lastPos, peak: r.peak ?? 999, weeks: r.weeksOnChart, prevPoints: r.run?.length ? r.run[r.run.length - 1].points : r.points,
    });
  }
  // Recurrent 规则：迭代排名，把满足“老歌转出”条件的非节日单曲移出主榜（玩家单曲标记 Recurrent，对手单曲结束）
  // r90：被转出的玩家单曲不再永久禁赛——若强到重新打进 Top 50 可回榜（回榜时清除 Recurrent）；#51–100 仍拦截
  const rule = recurrentRuleFor(year, week);
  let activeCands = singleCands;
  const isHolidayCand = (c: typeof activeCands[number]): boolean => {
    if (c.row.isPlayer && c.row.releaseId) return !!findReleaseById(s, c.row.releaseId)?.isHoliday;
    if (c.row.rivalId) return !!findRivalRelease(s, 'single', c.row.rivalId)?.isHoliday;
    return false;
  };
  let singles: ChartRow[] = [];
  for (let pass = 0; pass < 16; pass++) {
    activeCands.sort((a, b) => b.row.points - a.row.points);
    const ranked = activeCands.slice(0, SINGLE_ROWS);
    const remove = new Set<number>();
    ranked.forEach((c, i) => {
      if (isHolidayCand(c)) return;
      const weeksNow = c.weeks + 1;
      const posNow = i + 1;
      // r90：Recurrent 歌曲回榜门槛——必须重新打进 Top 50（在 #51–100 名次段即使点数够也不回榜）
      if (c.row.isPlayer && c.row.releaseId) {
        const rel = findReleaseById(s, c.row.releaseId);
        if (rel?.recurrent && !rel.isHoliday && posNow > 50) { remove.add(i); return; }
      }
      if (c.row.cut) {
        const alb = findReleaseById(s, c.row.cut.releaseId);
        const cst = alb?.albumCutChart?.[c.row.cut.trackId];
        if (cst?.recurrent && posNow > 50) { remove.add(i); return; }
      }
      // 乡村/ Americana/蓝草/洛卡比里：美国电台友好、不靠高位爆发但能磨榜，转 Recurrent 的门槛更晚
      const slowGrind = ['country', 'americana', 'bluegrass', 'rockabilly'].includes(c.row.genre);
      const hardGate = slowGrind ? rule.hardCapWeeks + 12 : rule.hardCapWeeks;
      const tiers = rule.tiers ?? [{ weeks: rule.ageWeeks, belowPos: rule.belowPos }, { weeks: rule.longWeeks, belowPos: rule.longBelowPos }];
      // Billboard 只移除“下滑中（descending）”的老歌：本周点数仍在明显上涨的歌曲（电台加播/流媒体反弹）即使低于档位线也暂留
      const descending = c.row.points < c.prevPoints * 0.995;
      if (!descending) return;
      const isRecurrent = tiers.some((t, ti) => weeksNow >= t.weeks + (slowGrind ? (ti === 0 ? 10 : 12) : 0) && posNow > t.belowPos)
        || (weeksNow >= hardGate);
      if (isRecurrent) remove.add(i);
    });
    singles = ranked.map((c, i) => {
      const pos = i + 1;
      return {
        ...c.row, pos,
        lastPos: c.lastPos != null && c.lastPos <= SINGLE_ROWS ? c.lastPos : null,
        peak: Math.min(c.peak, pos), weeks: c.weeks + 1,
      };
    });
    if (remove.size === 0) break;
    // 处理转出：玩家单曲标记 recurrent；对手单曲结束
    activeCands = activeCands.filter((c, idx) => {
      if (idx >= SINGLE_ROWS || !remove.has(idx)) return true;
      if (c.row.cut) {
        const alb = findReleaseById(s, c.row.cut.releaseId);
        const cst = alb?.albumCutChart?.[c.row.cut.trackId];
        if (cst) { cst.recurrent = true; cst.lastPos = null; }
      } else if (c.row.isPlayer && c.row.releaseId) {
        const rel = findReleaseById(s, c.row.releaseId);
        if (rel) { if (!rel.recurrent) { rel.recurrent = true; rel.recurrentAbsWeek = absWeek; } rel.lastSinglePos = null; }
      } else if (c.row.rivalId) {
        const r = findRivalRelease(s, 'single', c.row.rivalId);
        if (r) { r.ended = true; r.points = 0; r.lastPos = null; }
      }
      return false;
    });
  }
  // 被转出的玩家单曲清空 lastPos（如果还在 singles 之外的循环中没有处理）
  for (const rel of s.releases) {
    if (rel.kind === 'single' && rel.recurrent && rel.recurrentAbsWeek === absWeek) rel.lastSinglePos = null;
  }
  // Hot 100 必须满 100 首：真实候选不足时用虚构低位歌曲补齐
  singles = fillChartRows(s, singles, 'single', SINGLE_ROWS, prevSinglesRows);

  // ---------- 专辑榜 ----------
  const albumCands: (Cand & { ageWeeks: number; hasRadioSingle: boolean })[] = [];
  for (const rel of s.releases) {
    if (rel.kind !== 'album' || !rel.launched || rel.lastMetricsAbsWeek !== absWeek) continue;
    if (rel.category === 'dvd') { rel.lastAlbumPos = null; continue; } // 独立影像作品不进专辑榜，只进影像榜
    if (rel.editionType) { rel.lastAlbumPos = null; continue; } // r57：豪华版 / 现场版 / 周年纪念版不再单独上榜——销量、流媒体与点数已并入原版，由原版作为唯一榜单项
    if (rel.metrics.points <= 0) { rel.lastAlbumPos = null; continue; }
    const artist = findArtistById(s, rel.artistId);
    const aName = rel.compilation?.kind === 'label' ? `群星（${rel.compilation.artistNames.slice(0, 2).join('、')}${rel.compilation.artistNames.length > 2 ? ' 等' : ''}）` : (artist?.name ?? 'Unknown');
    albumCands.push({
      row: {
        id: rel.id, title: rel.title, artist: aName, artistId: rel.compilation?.kind === 'label' ? undefined : rel.artistId, labelId: 'PLAYER',
        labelName: s.label.name, genre: rel.genre, isPlayer: true, points: rel.metrics.points, metrics: rel.metrics,
        cover: rel.cover, releaseId: rel.id, artistLook: artist?.look,
      },
      lastPos: rel.lastAlbumPos, peak: rel.peakAlbum ?? 999, weeks: rel.weeksOnChart, prevPoints: rel.chartPoints,
      ageWeeks: Math.max(0, absWeek - rel.releaseAbsWeek),
      hasRadioSingle: albumHasCurrentRadioSingle(s, rel),
    });
  }
  for (const r of s.rivals.activeAlbums) {
    if (r.ended || r.points <= 0) continue;
    const label = rivalLabelOf(s, r.labelId);
    const artist = findRivalArtist(s, r.artistId);
    albumCands.push({
      row: {
        id: r.id, title: r.title, artist: artist?.name ?? 'Various Artists', artistId: r.artistId, labelId: r.labelId, labelName: label?.short ?? '独立厂牌',
        genre: r.genre, isPlayer: false, points: r.points, metrics: metricsForRivalAlbum(r, year), cover: r.cover, rivalId: r.id, artistLook: artist?.look,
      },
      lastPos: r.lastPos, peak: r.peak ?? 999, weeks: r.weeksOnChart, prevPoints: r.run?.length ? r.run[r.run.length - 1].points : r.points,
      ageWeeks: Math.max(0, r.age ?? 0),
      hasRadioSingle: rivalHasCurrentRadioSingle(s, r.artistId),
    });
  }
  albumCands.sort((a, b) => b.row.points - a.row.points);
  // r67：1991-05-25 至 2009-11-28 的 Billboard 200 目录专辑规则（超过 18 个月 + 跌出前 100 + 无在播单曲 → 退出主榜）；
  // 其余年代无 recurrent rule，保持原快速路径。
  const albumCatalogRule = billboard200CatalogRuleFor(year, week);
  let activeAlbumCands = albumCands;
  const removedAlbumRivalIds = new Set<string>();
  if (albumCatalogRule.restricted) {
    for (let pass = 0; pass < 16; pass++) {
      activeAlbumCands.sort((a, b) => b.row.points - a.row.points);
      const ranked = activeAlbumCands.slice(0, ALBUM_ROWS);
      const remove = new Set<number>();
      ranked.forEach((c, i) => {
        const pos = i + 1;
        if (billboard200CatalogExcluded(albumCatalogRule, { ageWeeks: c.ageWeeks, pos, hasCurrentRadioSingle: c.hasRadioSingle })) remove.add(i);
      });
      if (remove.size === 0) break;
      activeAlbumCands = activeAlbumCands.filter((c, idx) => {
        if (idx < ALBUM_ROWS && remove.has(idx)) {
          if (c.row.rivalId) removedAlbumRivalIds.add(c.row.rivalId);
          return false;
        }
        return true;
      });
    }
  }
  let albums: ChartRow[] = activeAlbumCands.slice(0, ALBUM_ROWS).map((c, i) => {
    const pos = i + 1;
    return {
      ...c.row, pos,
      lastPos: c.lastPos != null && c.lastPos <= ALBUM_ROWS ? c.lastPos : null,
      peak: Math.min(c.peak, pos), weeks: c.weeks + 1,
    };
  });
  if (removedAlbumRivalIds.size) {
    for (const r of s.rivals.activeAlbums) if (removedAlbumRivalIds.has(r.id)) r.lastPos = null;
  }
  // Billboard 200 必须满 200 张：不足时用虚构低位专辑补齐
  albums = fillChartRows(s, albums, 'album', ALBUM_ROWS, prevAlbumsRows);

  // ---------- 回写玩家作品 ----------
  const chartedSingles = new Set(singles.filter((x) => x.isPlayer).map((x) => x.releaseId!));
  const chartedAlbums = new Set(albums.filter((x) => x.isPlayer).map((x) => x.releaseId!));
  for (const rel of s.releases) {
    if (!rel.launched) continue;
    if (rel.kind === 'single') {
      if (!chartedSingles.has(rel.id)) { rel.lastSinglePos = null; continue; }
    } else if (!chartedAlbums.has(rel.id)) {
      if (!rel.editionType) rel.lastAlbumPos = null; // 特别版本不单独上榜，保留下载为 null（由原版承接榜单成绩）
      continue;
    }
  }
  for (const row of singles) {
    if (row.isPlayer && row.releaseId) {
      const rel = findReleaseById(s, row.releaseId)!;
      const artist = findArtistById(s, rel.artistId);
      const firstNo1 = row.pos === 1 && rel.peakSingle !== 1;
      const firstChart = rel.weeksOnChart === 0;
      const firstTop10 = row.pos <= 10 && !rel.everTop10;
      rel.lastSinglePos = row.pos;
      rel.peakSingle = rel.peakSingle == null ? row.pos : Math.min(rel.peakSingle, row.pos);
      rel.weeksOnChart += 1;
      if (row.pos === 1) rel.weeksAtNo1 += 1;
      rel.chartPoints = row.points;
      rel.totalPoints += row.points;
      rel.chartRun.push({ absWeek, pos: row.pos });
      if (rel.chartRun.length > 160) rel.chartRun.shift();
      const hr = rel.history[rel.history.length - 1];
      if (hr && hr.absWeek === absWeek) { hr.singlePos = row.pos; hr.points = Math.round(row.points); }
      // r90：Recurrent 歌曲重新打进 Top 50 回榜成功 → 恢复正常在榜状态（若之后再次下滑，按当前年代档位再次转出）
      if (rel.recurrent && !rel.isHoliday) { rel.recurrent = false; rel.recurrentAbsWeek = undefined; }
      if (artist) {
        if (firstNo1) {
          artist.history.no1Singles += 1;
          s.records.no1Singles.unshift({ releaseId: rel.id, title: rel.title, artist: artist.name, year, week });
          if (s.records.no1Singles.length > 80) s.records.no1Singles.length = 80;
          s.records.no1SinglesTotal = (s.records.no1SinglesTotal ?? 0) + 1;
          s.label.totalNo1 += 1;
          s.label.fame = clamp(s.label.fame + 1.2, 0, 100);
          news(s, `🏆 《${rel.title}》登顶 Hot 100 冠军！`, 'chart', `${artist.name} 的单曲《${rel.title}》本周登顶 Hot 100，拿下职业生涯又一首冠军单曲！`, 'chart', '👑');
        }
        if (firstTop10) artist.history.top10Singles = (artist.history.top10Singles ?? 0) + 1;
        applyChartReward(artist, row.pos, 'single', s, rel, false);
        checkReinventionOnRelease(s, artist, rel, row.pos);
      }
      if (row.pos <= 10) rel.everTop10 = true;
      updateRecordsForPlayer(s, rel, row.pos, 'single', firstChart, firstTop10);
    }
  }
  // r95：专辑曲目入榜回写（记录每首 cut 的最高名次 / 在榜周数 / 累计点数）
  const chartedCuts = new Set<string>();
  for (const row of singles) {
    if (!row.isPlayer || !row.cut) continue;
    const alb = findReleaseById(s, row.cut.releaseId);
    const cst = alb?.albumCutChart?.[row.cut.trackId];
    if (!alb || !cst) continue;
    cst.lastPos = row.pos;
    cst.peak = cst.peak == null ? row.pos : Math.min(cst.peak, row.pos);
    cst.weeks += 1;
    cst.prevPoints = row.points;
    cst.totalPoints = (cst.totalPoints ?? 0) + row.points;
    if (cst.recurrent && row.pos <= 50) cst.recurrent = false;
    chartedCuts.add(`${alb.id}|${row.cut.trackId}`);
  }
  for (const rel of s.releases) {
    if (rel.kind !== 'album' || !rel.albumCutChart) continue;
    for (const tid of Object.keys(rel.albumCutChart)) if (!chartedCuts.has(`${rel.id}|${tid}`)) rel.albumCutChart[tid].lastPos = null;
  }
  for (const row of albums) {
    if (row.isPlayer && row.releaseId) {
      const rel = findReleaseById(s, row.releaseId)!;
      const artist = findArtistById(s, rel.artistId);
      const firstNo1 = row.pos === 1 && rel.peakAlbum !== 1;
      const firstChart = rel.weeksOnChart === 0;
      const firstTop10 = row.pos <= 10 && !rel.everTop10;
      rel.lastAlbumPos = row.pos;
      rel.peakAlbum = rel.peakAlbum == null ? row.pos : Math.min(rel.peakAlbum, row.pos);
      rel.weeksOnChart += 1;
      if (row.pos === 1) rel.weeksAtNo1 += 1;
      rel.chartPoints = row.points;
      rel.totalPoints += row.points;
      rel.chartRun.push({ absWeek, pos: row.pos });
      if (rel.chartRun.length > 160) rel.chartRun.shift();
      const hr = rel.history[rel.history.length - 1];
      if (hr && hr.absWeek === absWeek) { hr.albumPos = row.pos; hr.points = Math.round(row.points); }
      if (artist) {
        if (rel.compilation?.kind === 'label') {
          for (const id of rel.compilation.artistIds) {
            const a = findArtistById(s, id);
            if (a) applyChartReward(a, Math.min(100, row.pos + 30), 'promo', s, rel, false);
          }
        } else {
          if (firstNo1) {
            s.records.no1Albums.unshift({ releaseId: rel.id, title: rel.title, artist: artist.name, year, week });
            if (s.records.no1Albums.length > 80) s.records.no1Albums.length = 80;
            s.records.no1AlbumsTotal = (s.records.no1AlbumsTotal ?? 0) + 1;
            s.label.totalNo1 += 1;
            s.label.fame = clamp(s.label.fame + 1.5, 0, 100);
            news(s, `💿 《${rel.title}》登顶 Billboard 200 专辑榜冠军！`, 'chart', `${artist.name} 的专辑《${rel.title}》本周拿下 Billboard 200 冠军！`, 'chart', '👑');
          }
          if (firstTop10) artist.history.top10Albums = (artist.history.top10Albums ?? 0) + 1;
          applyChartReward(artist, row.pos, 'album', s, rel, false);
          if (!rel.editionType) checkReinventionOnRelease(s, artist, rel, row.pos);
        }
      }
      if (row.pos <= 10) rel.everTop10 = true;
      updateRecordsForPlayer(s, rel, row.pos, 'album', firstChart, firstTop10);
    }
  }

  // r95：千万粉大牌 / 超高知名度艺人的专辑「高期待反噬」——发专两周内若未能至少连冠 2 周（或未夺冠），媒体与粉丝失望
  for (const rel of s.releases) {
    if (rel.kind !== 'album' || !rel.launched || rel.editionType || rel.compilation || rel.category === 'dvd') continue;
    if (rel.megaBacklashAbs != null) continue;
    if (absWeek - rel.releaseAbsWeek < 2) continue;
    const artist = findArtistById(s, rel.artistId);
    if (!artist) continue;
    const mega = (artist.fans ?? 0) >= 10_000_000 || (artist.fame ?? 0) >= 85;
    if (!mega) continue;
    rel.megaBacklashAbs = absWeek;
    const no1 = rel.weeksAtNo1 ?? 0;
    if (no1 >= 2) continue;
    const peak = rel.peakAlbum;
    artist.publicRep = clamp((artist.publicRep ?? 55) - 2.5, 0, 100);
    artist.fandomRep = clamp((artist.fandomRep ?? 55) - 2, 0, 100);
    artist.happiness = clamp((artist.happiness ?? 50) - 4, 0, 100);
    artist.fans = Math.max(1000, Math.round(artist.fans * 0.985));
    s.label.fame = clamp((s.label.fame ?? 50) - 0.6, 0, 100);
    news(s, `💥 千万粉大牌高期待反噬：《${rel.title}》未能统治专辑榜`, 'drama',
      `${artist.name}（${(artist.fans / 1_000_000).toFixed(1)}M 粉丝 / 知名度 ${Math.round(artist.fame)}）的专辑《${rel.title}》被寄予厚望，最终${no1 > 0 ? `只拿下一周 Billboard 200 冠军（最高 #${peak}）` : peak != null ? `最高仅 #${peak}、未夺冠` : '未能上榜'}——媒体与粉丝大失所望：公共口碑 -2.5、粉圈口碑 -2、快乐 -4、粉丝 -1.5%、厂牌声望 -0.6。巨头对手的撞档狙击让大牌发专更容易翻车。`, 'player', '💥');
  }

  // ---------- 回写对手作品 ----------
  for (const row of singles) {
    if (row.isPlayer || !row.rivalId) continue;
    const r = findRivalRelease(s, 'single', row.rivalId);
    if (!r) continue;
    r.lastPos = row.pos;
    r.peak = r.peak == null ? row.pos : Math.min(r.peak, row.pos);
    r.weeksOnChart += 1;
    if (row.pos === 1) { r.weeksAtNo1 += 1; r.everNo1 = true; }
    r.points = row.points;
    r.totalPoints += row.points;
    r.run.push({ absWeek, pos: row.pos, points: row.points });
    if (r.run.length > 120) r.run.shift();
    if (row.pos === 1) {
      const label = rivalLabelOf(s, r.labelId);
      if (label) label.prestige = clamp(label.prestige + 0.12, 20, 100);
      const artist = findRivalArtist(s, r.artistId);
      if (artist) { artist.hits += 1; artist.careerNo1Weeks = (artist.careerNo1Weeks ?? 0) + 1; }
    }
    // r1020：生涯累计榜分（歌手榜销量分口径；每周在榜都累加）
    { const ar = findRivalArtist(s, r.artistId); if (ar) ar.careerPoints = (ar.careerPoints ?? 0) + row.points; }
  }
  for (const row of albums) {
    if (row.isPlayer || !row.rivalId) continue;
    const r = findRivalRelease(s, 'album', row.rivalId);
    if (!r) continue;
    r.lastPos = row.pos;
    r.peak = r.peak == null ? row.pos : Math.min(r.peak, row.pos);
    r.weeksOnChart += 1;
    if (row.pos === 1) r.weeksAtNo1 += 1;
    r.points = row.points;
    r.totalPoints += row.points;
    r.run.push({ absWeek, pos: row.pos, points: row.points });
    if (r.run.length > 120) r.run.shift();
    if (row.pos === 1) {
      const label = rivalLabelOf(s, r.labelId);
      if (label) label.prestige = clamp(label.prestige + 0.08, 20, 100);
      const a2 = findRivalArtist(s, r.artistId);
      if (a2) a2.careerNo1Weeks = (a2.careerNo1Weeks ?? 0) + 1;
    }
    // r1020：专辑榜分即消费量（BB200 点数 = units），单列累计
    { const ar = findRivalArtist(s, r.artistId); if (ar) ar.careerAlbumPoints = (ar.careerAlbumPoints ?? 0) + row.points; }
  }
  // r89：未进榜的对手作品清除上周名次（与玩家 lastSinglePos/lastAlbumPos 口径一致）；否则跌出前 100 后再回榜会被误判为连续在榜
  {
    const chartedRivalSingles = new Set(singles.map((r) => r.rivalId).filter(Boolean));
    for (const r of s.rivals.activeSingles) if (!r.ended && !chartedRivalSingles.has(r.id)) r.lastPos = null;
    const chartedRivalAlbums = new Set(albums.map((r) => r.rivalId).filter(Boolean));
    for (const r of s.rivals.activeAlbums) if (!r.ended && !chartedRivalAlbums.has(r.id)) r.lastPos = null;
  }
  // 对手厂牌声望自然回落（r46：回落到各自公司档位基准，巨无霸不会几十年后自动沦为小厂）
  for (const l of s.rivals.labels) {
    const base = rivalTierBasePrestige(rivalLabelTier(l));
    l.prestige = clamp(l.prestige + (base - l.prestige) * 0.0025, 20, 100);
  }

  // ---------- 累计：年榜 / 十年榜 / 历史总榜 ----------
  for (const row of singles) {
    accumulate(s.accumulators.singles, row);
    accumulate(s.accumulators.decadeSingles, row);
    const coef = allTimeCoefficient(year);
    if (coef > 0) {
      const e = ensureAllTime(s, row);
      e.totalPoints += row.points * coef;
      e.rawPoints += row.points;
      e.weeks += 1;
      e.peak = Math.min(e.peak, row.pos);
      if (row.pos === 1) e.weeksAtNo1 += 1;
      e.lastYear = year;
      e.labelName = row.labelName;
      if (e.peakPosHistory) { e.peakPosHistory.push(row.pos); if (e.peakPosHistory.length > 48) e.peakPosHistory.shift(); }
    }
  }
  for (const row of albums) {
    accumulate(s.accumulators.albums, row);
    accumulate(s.accumulators.decadeAlbums, row);
  }
  // r83：榜期周数 +1；第 44 周结算完成即封存该榜期快照（供年末总结/大奖与年榜预展示，年末正式归档）
  s.accumulators.chartYearWeeks = (s.accumulators.chartYearWeeks ?? 0) + 1;
  if (week === CHART_YEAR_END_WEEK) {
    freezeYearEndSnapshot(s, year, {
      startAbsWeek: s.accumulators.chartYearStartAbsWeek ?? standardChartYearPeriod(s, year).startAbsWeek,
      endAbsWeek: absWeek,
      weeks: s.accumulators.chartYearWeeks,
    });
  }
  // 历史总榜：全部条目永久留存（不裁剪），走势数组仍按上限滚动以控制体积

  // ---------- 榜单落盘 ----------
  s.charts.lastSingles = singles;
  s.charts.lastAlbums = albums;
  s.charts.lastWeekAbs = absWeek;
  const strip = (r: ChartRow): ChartRow => ({ ...r, metrics: undefined });
  // 完整保留每周全部上榜条目（含封面/立绘）；年末由 archiveUSYear 压缩进 charts.archiveUS[year] 永久留存
  s.charts.weeklyArchive.push({ absWeek, year, week, singles: singles.map(strip), albums: albums.map(strip) });

  return { singles, albums };
}

function applyChartReward(artist: import('./types').Artist, pos: number, kind: 'single' | 'album' | 'promo', s: GameState, rel: Release, _countTop10?: boolean): void {
  const art = artist;
  
  const inChart = pos <= 100;
  if (inChart) {
    const top40 = pos <= 40;
    const top10 = pos <= 10;
    const top3 = pos <= 3;
    const no1 = pos === 1;
    let totalMult = 1;
    let dieExtra = 0;
    let convert = 0;
    if (kind === 'promo') { totalMult = 1.008; return; }
    // r58：配合 addFans 修复与写实涨粉，榜单每周粉丝/死忠转化适度下调（登顶仍是强转化，但不会几周内把粉丝盘翻倍）
    if (kind === 'single') {
      totalMult = 1 + (top40 ? 0.005 : 0.0015) + (top10 ? 0.012 : 0) + (top3 ? 0.010 : 0) + (no1 ? 0.018 : 0);
      dieExtra = (top40 ? 0.003 : 0) + (top10 ? 0.012 : 0) + (no1 ? 0.025 : 0);
      convert = 0.0015 + (top10 ? 0.003 : 0) + (no1 ? 0.003 : 0);
    } else {
      totalMult = 1 + (top40 ? 0.005 : 0.0015) + (top10 ? 0.010 : 0) + (top3 ? 0.010 : 0) + (no1 ? 0.015 : 0);
      dieExtra = (top40 ? 0.004 : 0) + (top10 ? 0.012 : 0) + (no1 ? 0.025 : 0);
      convert = 0.002 + (top10 ? 0.003 : 0) + (no1 ? 0.003 : 0);
    }
    queueFans(art, totalMult, dieExtra, convert);
    // r64：只有真正打进 Top 40 才明显涨知名度；#41–100 仅象征性曝光，不再每周白拿名气
    art.fame = clamp(art.fame + (top40 ? 0.03 : 0) + (top10 ? 0.07 : 0) + (no1 ? 0.18 : 0), 0, 100);
    art.happiness = clamp(art.happiness + (top10 ? 0.8 : 0.15) + (no1 ? 2.2 : 0), 0, 100);
    // 成绩也会慢慢养口碑与话题
    if (art.publicRep != null) art.publicRep = clamp(art.publicRep + (no1 ? 0.25 : top10 ? 0.08 : 0.01), 0, 100);
    if (art.buzz != null) art.buzz = clamp(art.buzz + (no1 ? 3.5 : top10 ? 1.6 : top40 ? 0.5 : 0) * 0.6, 0, 100);
    if (kind === 'single') {
      if (art.history.bestSinglePeak == null || pos < art.history.bestSinglePeak) art.history.bestSinglePeak = pos;
      if (no1) { /* 新晋冠军单曲：只在该单曲首次夺冠时由调用处计数 */ }
    } else {
      if (art.history.bestAlbumPeak == null || pos < art.history.bestAlbumPeak) art.history.bestAlbumPeak = pos;
    }
    // 稳健性格/高粉圈口碑：冠军让艺人更快乐；骄傲特质在成绩差时由 sim 处理
    void rel; void s;
  }
}

function updateRecordsForPlayer(s: GameState, rel: Release, pos: number, kind: 'single' | 'album', firstChart = false, firstTop10 = false): void {
  const rec = s.records;
  if (kind === 'single') {
    if (rec.bestSinglePeak == null || pos < rec.bestSinglePeak) rec.bestSinglePeak = pos;
    if (firstChart) rec.chartedSingles += 1; // 按作品去重：同一首歌在榜多周只算 1 首
    if (firstTop10) rec.top10Singles += 1;
    if (pos === 1) rec.totalNo1WeeksSingles += 1;
  } else {
    if (rec.bestAlbumPeak == null || pos < rec.bestAlbumPeak) rec.bestAlbumPeak = pos;
    if (firstChart) rec.chartedAlbums += 1;
    if (firstTop10) rec.top10Albums += 1;
    if (pos === 1) rec.totalNo1WeeksAlbums += 1;
  }
  void rel;
}

/** 转型企划：转型后的第一张作品进入 Top 20 判定“转型成功”；长期不进 Top 40 判定阵痛 */
export function checkReinventionOnRelease(s: GameState, artist: import('./types').Artist, rel: Release, pos: number): void {
  const rv = artist.reinvention;
  if (!rv || rv.phase !== 'awaiting_release') return;
  if (rel.editionType) return;
  if (rel.genre !== rv.targetGenre) return;
  if (rel.releaseAbsWeek < rv.startedAbsWeek) return;
  if (rv.successReleaseId && rv.successReleaseId !== rel.id) return;
  if (pos <= 20 && !rv.successReleaseId) {
    rv.successReleaseId = rel.id;
    rv.phase = 'success';
    addFans(artist, 1.2, 0.22, 0.035);
    artist.fame = clamp(artist.fame + 5, 0, 100);
    artist.happiness = clamp(artist.happiness + 12, 0, 100);
    artist.loyalty = clamp(artist.loyalty + 8, 0, 100);
    if (artist.publicRep != null) artist.publicRep = clamp(artist.publicRep + 6, 0, 100);
    if (artist.fandomRep != null) artist.fandomRep = clamp(artist.fandomRep + 5, 0, 100);
    if (artist.buzz != null) artist.buzz = clamp(artist.buzz + 15, 0, 100);
    // r1017：转型成功＝新形象被接受，审美疲劳清零（公众重新对 TA 提起兴趣）
    artist.fatigue = clamp(Math.min(artist.fatigue ?? 10, 12), 0, 100);
    s.label.fame = clamp(s.label.fame + 1.2, 0, 100);
    news(s, `🌟 ${artist.name} 转型成功！《${rel.title}》打入 Top 20`, 'good', `${artist.name} 以全新${GM[rv.targetGenre].name}形象推出的《${rel.title}》最高冲至第 ${pos} 名，成功完成形象转型——死忠粉与路人盘双双大涨！`, 'player', '🦋');
  }
}

/* ------------------------------- 年榜 / 十年榜 / 年度盛典 ------------------------------- */

const GRAMMY_FROM = 1959;
const VMA_FROM = 1984;
const AMA_FROM = 1974;

function acclaimOf(s: GameState, entry: AccumEntry, kind: 'single' | 'album', year?: number): number {
  if (entry.isPlayer && entry.releaseId) {
    const rel = findReleaseById(s, entry.releaseId);
    const pushBonus = rel?.awardsPushYear != null && year != null && rel.awardsPushYear === year ? 6 : 0;
    return (rel?.review?.mediaScore ?? 65) + pushBonus;
  }
  if (entry.rivalId) {
    const r = findRivalRelease(s, kind, entry.rivalId);
    if (r) return r.acclaim;
  }
  // 已被清理的对手作品：用稳定哈希生成 55–88 的近似口碑
  let h = 0;
  for (let i = 0; i < entry.id.length; i++) h = (h * 31 + entry.id.charCodeAt(i)) % 997;
  return 58 + (h % 30);
}

function peakScore(peak: number): number {
  return clamp((101 - Math.min(100, peak)) / 100, 0, 1);
}

function pickWinner<T extends { score: number }>(items: T[]): T | null {
  if (!items.length) return null;
  return items.slice().sort((a, b) => b.score - a.score)[0];
}

function nomineesOf<T extends { name: string; artistName?: string; labelName?: string; isPlayer: boolean; score: number }>(items: T[], n = 5) {
  return items.slice().sort((a, b) => b.score - a.score).slice(0, n).map((x) => ({ name: x.name, artistName: x.artistName, labelName: x.labelName, isPlayer: x.isPlayer }));
}

interface EntryAwardCand { entry: AccumEntry; name: string; artistName: string; labelName: string; isPlayer: boolean; score: number; releaseId?: string; artistId?: string; acclaim: number }

/** 年度结算：返回年度归档、年度总结（不改动状态）；由 sim 负责写回与发奖 */
export function buildYearArchive(s: GameState, year: number, rng: Rng): { archive: YearArchive; summary: YearSummary } {
  // r83：以第 44 周末封存的榜期快照为准（Billboard 式上年 45 周–本年 44 周）；全年跨年累计
  const src = yearEndSourceFor(s, year);
  const singlesAll = sortAccMap(src.singles);
  const albumsAll = sortAccMap(src.albums);
  const topSingles = singlesAll.slice(0, YEAR_END_SINGLES_LIMIT); // Year-End Hot 100 Songs：Top 100，第 101 名不进年榜
  const topAlbums = albumsAll.slice(0, YEAR_END_ALBUMS_LIMIT);  // Year-End Billboard 200 Albums：Top 200，第 201 名不进年榜
  const { shows, skipped } = finalizeAwardsSeason(s, year);
  // 年度艺人汇总（单曲 1.0 + 专辑 0.8 权重）
  const artistAgg = new Map<string, { name: string; labelName: string; isPlayer: boolean; points: number }>();
  for (const e of singlesAll) {
    const k = `${e.artist}__${e.isPlayer ? 'P' : e.labelId}`;
    const cur = artistAgg.get(k) ?? { name: e.artist, labelName: e.labelName, isPlayer: e.isPlayer, points: 0 };
    cur.points += e.points; artistAgg.set(k, cur);
  }
  for (const e of albumsAll) {
    const k = `${e.artist}__${e.isPlayer ? 'P' : e.labelId}`;
    const cur = artistAgg.get(k) ?? { name: e.artist, labelName: e.labelName, isPlayer: e.isPlayer, points: 0 };
    cur.points += e.points * 0.8; artistAgg.set(k, cur);
  }
  const ySong = topSingles[0];
  const yAlbum = topAlbums[0];
  const topArtistEntry = [...artistAgg.values()].sort((a, b) => b.points - a.points)[0];
  const newArtistShow = shows.find((x) => x.body === 'grammy' && x.category === '最佳新人');
  const awards: YearAwards = {
    songOfYear: ySong ? { title: ySong.title, artist: ySong.artist, labelName: ySong.labelName, isPlayer: ySong.isPlayer, points: round(ySong.points) } : { title: '—', artist: '—', labelName: '—', isPlayer: false, points: 0 },
    albumOfYear: yAlbum ? { title: yAlbum.title, artist: yAlbum.artist, labelName: yAlbum.labelName, isPlayer: yAlbum.isPlayer, points: round(yAlbum.points) } : { title: '—', artist: '—', labelName: '—', isPlayer: false, points: 0 },
    artistOfYear: topArtistEntry ? { artist: topArtistEntry.name, labelName: topArtistEntry.labelName, isPlayer: topArtistEntry.isPlayer, points: round(topArtistEntry.points) } : { artist: '—', labelName: '—', isPlayer: false, points: 0 },
    bestNewArtist: newArtistShow ? { artist: newArtistShow.winnerName, labelName: newArtistShow.labelName, isPlayer: newArtistShow.isPlayer, points: 0 } : { artist: '—', labelName: '—', isPlayer: false, points: 0 },
    shows,
    skipped,
  };
  const archive: YearArchive = { year, singles: topSingles, albums: topAlbums, awards, period: src.period };

  const playerSinglePos = topSingles.findIndex((x) => x.isPlayer);
  const playerAlbumPos = topAlbums.findIndex((x) => x.isPlayer);
  const playerAwardsWon = shows.filter((x) => x.isPlayer).map((x) => `${x.bodyName} · ${x.category}`);
  const playerNominations = shows.flatMap((sh) => sh.nominees.filter((n) => n.isPlayer).map((n) => `${sh.bodyName} · ${sh.category}（${n.name}）`));
  const headline = ySong ? (ySong.isPlayer ? `《${ySong.title}》成为 ${year} 年度冠军单曲！` : `${year} 年度冠军单曲：${ySong.artist}《${ySong.title}》`) : `${year} 年度总结`;
  const summary: YearSummary = {
    year,
    period: src.period,
    yearEndSingle: ySong,
    yearEndAlbum: yAlbum,
    singlesTop10: topSingles.slice(0, 10),
    albumsTop10: topAlbums.slice(0, 10),
    awards,
    cashEnd: round(s.label.cash),
    netWorthChange: s.finance.history.length ? round(s.finance.history[s.finance.history.length - 1].net) : 0,
    playerSinglesOnYearEnd: topSingles.filter((x) => x.isPlayer).length,
    playerAlbumsOnYearEnd: topAlbums.filter((x) => x.isPlayer).length,
    playerBestSingle: playerSinglePos >= 0 ? { title: topSingles[playerSinglePos].title, artist: topSingles[playerSinglePos].artist, pos: playerSinglePos + 1, points: round(topSingles[playerSinglePos].points) } : undefined,
    playerBestAlbum: playerAlbumPos >= 0 ? { title: topAlbums[playerAlbumPos].title, artist: topAlbums[playerAlbumPos].artist, pos: playerAlbumPos + 1, points: round(topAlbums[playerAlbumPos].points) } : undefined,
    playerAwardsWon,
    playerNominations,
    headline,
  };
  void GENRE_MAP;
  return { archive, summary };
}

/** 将年度盛典奖项效果落到玩家/对手（在 sim 的 finalizeYear 中调用） */
export function applyAwardEffects(s: GameState, shows: AwardResult[]): void {
  const year = s.date.year - 1; // 刚刚结束的年份
  // r64：格莱美提名也算履历（每项类别提名 +1 次；BNA 后续不再重复入围）
  for (const sh of shows) {
    if (sh.body !== 'grammy') continue;
    const counted = new Set<string>();
    for (const n of sh.nominees ?? []) {
      if (!n.isPlayer) continue;
      const artist = (n.artistId ? findArtistById(s, n.artistId) : undefined)
        ?? s.artists.find((a) => a.name === (n.artistName ?? n.name));
      if (!artist) continue;
      const key = `${sh.category}|${artist.id}`;
      if (counted.has(key)) continue;
      counted.add(key);
      artist.history.grammyNominations = (artist.history.grammyNominations ?? 0) + 1;
    }
  }
  for (const aw of shows) {
    if (aw.isPlayer) {
      const isMajor = ['年度专辑', '年度歌曲', '年度制作', '年度音乐录影带', '年度艺人'].includes(aw.category);
      const artist = aw.artistId ? findArtistById(s, aw.artistId) : (s.artists.find((a) => a.name === aw.artistName) ?? s.artists.find((a) => a.name === aw.winnerName));
      if (artist) {
        artist.history.awards += 1;
        artist.fame = clamp(artist.fame + (isMajor ? 4.5 : 2.5), 0, 100);
        artist.happiness = clamp(artist.happiness + (isMajor ? 10 : 6), 0, 100);
        artist.loyalty = clamp(artist.loyalty + 5, 0, 100);
        artist.buzz = clamp((artist.buzz ?? 30) + (isMajor ? 14 : 8), 0, 100);
        artist.publicRep = clamp((artist.publicRep ?? 55) + (aw.body === 'grammy' ? 5 : 3) - (aw.isUpset ? 7 : 0), 0, 100);
        artist.fandomRep = clamp((artist.fandomRep ?? 55) + (aw.body === 'vma' ? 5 : 3) - (aw.isUpset ? 5 : 0), 0, 100);
        if (aw.isUpset) {
          // r98：爆冷获奖引发争议——含金量受质疑：口碑净受损、核心粉丝流失（不是获奖就无脑涨）
          artist.fame = clamp(artist.fame - 3, 0, 100);
          artist.happiness = clamp(artist.happiness - 4, 0, 100);
          artist.fans = Math.max(1000, Math.round(artist.fans * 0.94));
          artist.buzz = clamp((artist.buzz ?? 30) + 8, 0, 100);
          s.label.fame = clamp(s.label.fame - 4.1, 0, 100);
          news(s, `💥 爆冷争议：${artist.name} 凭《${aw.winnerName}》拿下 ${aw.bodyName}「${aw.category}」`, 'drama',
            `${artist.name} 击败第一轮领跑者${aw.seedLeader ? `《${aw.seedLeader}》` : '热门'}爆冷夺得${aw.bodyName}「${aw.category}」，舆论质疑含金量、乐迷论坛吵翻：公共口碑、粉圈口碑净受损，核心粉丝流失约 6%（话题度反而上升）。`, 'player', '💥');
        } else {
          if (aw.category === '最佳新人') addFans(artist, 1.12, 0.1, 0.02);
          else addFans(artist, isMajor ? 1.08 : 1.04, isMajor ? 0.1 : 0.05, 0.01);
        }
      }
      s.label.fame = clamp(s.label.fame + (isMajor ? 2.6 : 1.4), 0, 100);
      s.records.awards.unshift({ year, name: `${aw.bodyName} · ${aw.category}`, detail: `${aw.winnerName}${aw.artistName && aw.artistName !== aw.winnerName ? `（${aw.artistName}）` : ''}` });
      if (s.records.awards.length > 60) s.records.awards.length = 60;
      // 获奖效应：作品销量与流媒体上升、热度回升
      if (aw.releaseId) {
        const rel = findReleaseById(s, aw.releaseId);
        if (rel) {
          applySalesBoost(rel, { weeks: 4, mult: isMajor ? 1.24 : 1.16, label: `${aw.bodyName.split(' ')[0]}获奖效应` });
          applyStreamBoost(rel, { weeks: 5, mult: isMajor ? 1.26 : 1.16, label: `${aw.bodyName.split(' ')[0]}获奖效应` });
          rel.heat = clamp(rel.heat + (isMajor ? 12 : 8), 0, 100);
          if (rel.status === 'catalog') rel.status = 'active';
        }
      }
      news(s, `🏆 ${aw.artistName ?? ''} 荣获 ${aw.bodyName}「${aw.category}」${aw.winnerKind !== 'artist' ? `：《${aw.winnerName}》` : ''}`, 'good', `年度盛典传来捷报：${aw.labelName} 旗下${aw.artistName ?? aw.winnerName}凭借《${aw.winnerName}》拿下${aw.bodyName}「${aw.category}」${aw.isUpset ? '（终审爆冷击败第一轮领跑者！）' : ''}。${aw.detail}。获奖效应将带动作品销量、流媒体与热度回升。`, 'player', '🏆');
    } else {
      // 对手获奖
      const lbl = rivalLabelOf(s, aw.labelId);
      if (lbl) { lbl.prestige = clamp(lbl.prestige + (aw.isUpset ? -1.2 : (aw.category === '年度专辑' ? 2.2 : 1.2)), 20, 100); if (aw.category === '年度专辑' && !aw.isUpset) lbl.albumsWon += 1; }
      const isMajor = ['年度专辑', '年度歌曲', '年度制作', '年度音乐录影带', '年度艺人'].includes(aw.category);
      if (isMajor) {
        news(s, `🎖️ ${aw.bodyName}：${aw.artistName ?? aw.winnerName} 凭《${aw.winnerName}》获「${aw.category}」`, 'info', `${aw.labelName} 旗下 ${aw.artistName ?? aw.winnerName} 拿下${aw.bodyName}「${aw.category}」${aw.isUpset ? '，终审爆冷' : ''}。`, 'rival', '🎖️');
      }
    }
  }
  // r64：每个颁奖礼只发一条完整典礼 recap（避免逐奖刷屏，也更有“典礼落幕”的仪式感）
  for (const body of ['grammy', 'vma', 'ama'] as const) {
    const list = shows.filter((x) => x.body === body);
    if (!list.length) continue;
    const major = list.filter((x) => ['年度专辑', '年度歌曲', '年度制作', '年度音乐录影带', '年度艺人'].includes(x.category));
    const lines = list.map((x) => `${x.category}：${x.winnerName}${x.artistName && x.artistName !== x.winnerName ? `（${x.artistName}）` : ''}${x.isUpset ? ' [爆冷]' : ''}`);
    news(s, `🎬 ${awardsEditionLabel(body, year)}落幕`, 'chart', `颁奖礼由 ${list[0].host ?? '司仪'} 主持，${list[0].venue ?? '洛杉矶'} 现场揭晓：${lines.join('；')}。${major.some((x) => x.isPlayer) ? '你的厂牌拿下重要大奖，庆功宴走起！' : major.some((x) => x.isUpset) ? '终审投票爆出冷门，论坛已经吵翻。' : ''}`, 'world', body === 'grammy' ? '🏆' : body === 'vma' ? '📺' : '🎤');
  }
}

/** 十年榜结算（逢 9 结尾的年份调用）：由 sim 写入 archives.decades */
export function buildDecadeArchive(s: GameState, decadeStart: number): DecadeArchive {
  const singles = Object.values(s.accumulators.decadeSingles).sort((a, b) => b.points - a.points).slice(0, 50);
  const albums = Object.values(s.accumulators.decadeAlbums).sort((a, b) => b.points - a.points).slice(0, 50);
  return { decade: decadeStart, singles, albums };
}

export { nextCertAt, hasTrait, round, genreName, eraForYear, streamMixFor, weightedStreams, rivalArtistName };
export type { RivalRelease };
