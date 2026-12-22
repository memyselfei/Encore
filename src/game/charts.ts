/* 周榜结算、走势与累计、年榜/十年榜/历史总榜、年度盛典（格莱美 / VMA / AMA） */
import {
  AccumEntry, AllTimeEntry, AwardResult, ChartRow, DecadeArchive, GameState, GenreId, Release, RivalRelease, YearArchive,
  YearAwards, YearSummary,
} from './types';
import { Rng, clamp, round } from './rng';
import {
  allTimeCoefficient, albumUnitsSplit, deriveMetricsFromPoints, refPointScale, refsFor, streamMixFor, weightedStreams, eraForYear,
} from './eras';
import { GENRE_MAP, GENRE_MAP as GM, genreName, genreFit } from './genres';
import { addFans, queueFans, hasTrait } from './artists';
import { findArtistById, findProjectById, findReleaseById, news, applySalesBoost, applyStreamBoost, emptyMetrics, nextCertAt } from './releases';
import { fillChartRows } from './chartfill';
import { imprintNameOf } from './projects';
import { findRivalRelease, findRivalArtist, rivalArtistName, rivalLabelOf, rivalLabelTier, rivalTierBasePrestige } from './rivals';

const SINGLE_ROWS = 100;
const ALBUM_ROWS = 200; // Billboard 200：完整 200 张专辑

function rowLabel(s: GameState, release: Release, artistName: string, artistId?: string): string {
  const a = artistId ? findArtistById(s, artistId) : undefined;
  if (a && s.artists.includes(a)) return imprintNameOf(s, a);
  return s.label.name;
  void release; void artistName;
}

function metricsForRivalSingle(r: RivalRelease, year: number) {
  // 现实里 Hot 100 的销量随名次下滑比电台快得多：对手单曲的销量权重减半、电台权重略升，
  // 避免把冠军单曲显示成一发行就卖 20–26 万张（现实 80 年代冠军单曲周销约 8–15 万张）
  const baseSkew = { ...r.skew, sales: r.skew.sales * 0.55, airplay: r.skew.airplay * 1.05 };
  const d = deriveMetricsFromPoints(r.points, year, r.isHoliday ? { ...baseSkew, airplay: baseSkew.airplay * 0.9, streams: baseSkew.streams * 1.15, video: baseSkew.video * 1.2 } : baseSkew);
  const m = emptyMetrics();
  m.units = d.units;
  m.airplay = d.airplay;
  m.jukebox = d.jukebox;
  m.streamsPaid = d.streamsPaid; m.streamsAd = d.streamsAd; m.streamsProgrammed = d.streamsProgrammed; m.streamsVideo = d.streamsVideo;
  m.streamsTotal = d.streamsTotal; m.streamsWeighted = d.streamsWeighted;
  m.points = r.points;
  return m;
}

function metricsForRivalAlbum(r: RivalRelease, year: number) {
  const split = albumUnitsSplit(year, r.points);
  const m = emptyMetrics();
  m.units = split.units; m.tea = split.tea; m.sea = split.sea; m.chartUnits = r.points; m.points = r.points; m.equivalentUnits = r.points;
  const refs = refsFor(year);
  const d = deriveMetricsFromPoints(refPointScale(year) * Math.min(1.05, r.strength * 0.6), year, { ...r.skew, sales: 0.05, airplay: 0.5, streams: 1.0, video: 0.8 });
  m.streamsPaid = d.streamsPaid; m.streamsAd = d.streamsAd; m.streamsProgrammed = d.streamsProgrammed; m.streamsVideo = d.streamsVideo;
  m.streamsTotal = d.streamsTotal; m.streamsWeighted = d.streamsWeighted; m.airplay = Math.min(refs.airplay * 1.1, d.airplay);
  return m;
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

/** 各年代 Recurrent（旧作转出）规则：让主榜保持流动性；节日单曲永久豁免 */
export function recurrentRuleFor(year: number): RecurrentRule {
  if (year < 1960) {
    return { ageWeeks: 15, belowPos: 40, longWeeks: 25, longBelowPos: 100, hardCapWeeks: 25, note: '1950 年代：在榜满 15 周且排名低于 #40 即转出；满 25 周强制转出' };
  }
  if (year < 1980) {
    return { ageWeeks: 20, belowPos: 50, longWeeks: 52, longBelowPos: 100, hardCapWeeks: 30, note: '1960–1970 年代：在榜满 20 周且低于 #50 转出；满 30 周强制转出' };
  }
  if (year < 1999) {
    return { ageWeeks: 20, belowPos: 50, longWeeks: 52, longBelowPos: 25, hardCapWeeks: 999, note: '1980–1990 年代：在榜满 20 周且低于 #50，或满 52 周且低于 #25 即转出' };
  }
  if (year < 2025) {
    return { ageWeeks: 20, belowPos: 50, longWeeks: 52, longBelowPos: 25, hardCapWeeks: 999, note: '1999–2024 规则：在榜满 20 周且低于 #50，或满 52 周且低于 #25 即转出（节日单曲豁免，每年 11–12 月可回归）' };
  }
  // 2025-10 起 Billboard 新规：分档转出（低于 #5 满 78 周 / 低于 #10 满 52 周 / 低于 #25 满 26 周 / 低于 #50 满 20 周）
  return {
    ageWeeks: 20, belowPos: 50, longWeeks: 26, longBelowPos: 25, hardCapWeeks: 999,
    tiers: [{ weeks: 20, belowPos: 50 }, { weeks: 26, belowPos: 25 }, { weeks: 52, belowPos: 10 }, { weeks: 78, belowPos: 5 }],
    note: '2025 起 Billboard 新规：在榜满 20 周且低于 #50、满 26 周且低于 #25、满 52 周且低于 #10、或满 78 周且低于 #5 即转出（节日单曲豁免）',
  };
}

/** 周榜结算：合并玩家作品与对手作品，返回本周完整榜单 */
export function computeWeeklyCharts(s: GameState, rng: Rng): { singles: ChartRow[]; albums: ChartRow[] } {
  const year = s.date.year;
  const week = s.date.week;
  const absWeek = s.date.absWeek;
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
  for (const r of s.rivals.activeSingles) {
    if (r.ended || r.points <= 0) continue;
    const label = rivalLabelOf(s, r.labelId);
    const artist = findRivalArtist(s, r.artistId);
    singleCands.push({
      row: {
        id: r.id, title: r.title, artist: artist?.name ?? 'Various Artists', artistId: r.artistId, labelId: r.labelId, labelName: label?.short ?? '独立厂牌',
        genre: r.genre, isPlayer: false, points: r.points, metrics: metricsForRivalSingle(r, year), cover: r.cover, rivalId: r.id, artistLook: artist?.look,
      },
      lastPos: r.lastPos, peak: r.peak ?? 999, weeks: r.weeksOnChart, prevPoints: r.points,
    });
  }
  // Recurrent 规则：迭代排名，把满足“老歌转出”条件的非节日单曲移出主榜（玩家单曲标记 Recurrent，对手单曲结束）
  const rule = recurrentRuleFor(year);
  let activeCands = singleCands.filter((c) => {
    if (c.row.isPlayer && c.row.releaseId) {
      const rel = findReleaseById(s, c.row.releaseId);
      if (rel?.recurrent && !rel.isHoliday) return false;
    }
    return true;
  });
  const isHolidayCand = (c: typeof activeCands[number]): boolean => {
    if (c.row.isPlayer && c.row.releaseId) return !!findReleaseById(s, c.row.releaseId)?.isHoliday;
    if (c.row.rivalId) return !!findRivalRelease(s, 'single', c.row.rivalId)?.isHoliday;
    return false;
  };
  let singles: ChartRow[] = [];
  for (let pass = 0; pass < 8; pass++) {
    activeCands.sort((a, b) => b.row.points - a.row.points);
    const ranked = activeCands.slice(0, SINGLE_ROWS);
    const remove = new Set<number>();
    ranked.forEach((c, i) => {
      if (isHolidayCand(c)) return;
      const weeksNow = c.weeks + 1;
      const posNow = i + 1;
      // 乡村/ Americana/蓝草/洛卡比里：美国电台友好、不靠高位爆发但能磨榜，转 Recurrent 的门槛更晚
      const slowGrind = ['country', 'americana', 'bluegrass', 'rockabilly'].includes(c.row.genre);
      const hardGate = slowGrind ? rule.hardCapWeeks + 12 : rule.hardCapWeeks;
      const tiers = rule.tiers ?? [{ weeks: rule.ageWeeks, belowPos: rule.belowPos }, { weeks: rule.longWeeks, belowPos: rule.longBelowPos }];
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
      if (c.row.isPlayer && c.row.releaseId) {
        const rel = findReleaseById(s, c.row.releaseId);
        if (rel) { rel.recurrent = true; rel.recurrentAbsWeek = absWeek; rel.lastSinglePos = null; }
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
  const albumCands: Cand[] = [];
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
      lastPos: r.lastPos, peak: r.peak ?? 999, weeks: r.weeksOnChart, prevPoints: r.points,
    });
  }
  albumCands.sort((a, b) => b.row.points - a.row.points);
  let albums: ChartRow[] = albumCands.slice(0, ALBUM_ROWS).map((c, i) => {
    const pos = i + 1;
    return {
      ...c.row, pos,
      lastPos: c.lastPos != null && c.lastPos <= ALBUM_ROWS ? c.lastPos : null,
      peak: Math.min(c.peak, pos), weeks: c.weeks + 1,
    };
  });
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
      if (artist) artist.hits += 1;
    }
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
    }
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
    art.fame = clamp(art.fame + (top40 ? 0.04 : 0.008) + (top10 ? 0.08 : 0) + (no1 ? 0.2 : 0), 0, 100);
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
  const singlesAll = Object.values(s.accumulators.singles).sort((a, b) => b.points - a.points);
  const albumsAll = Object.values(s.accumulators.albums).sort((a, b) => b.points - a.points);
  const topSingles = singlesAll.slice(0, 40);
  const topAlbums = albumsAll.slice(0, 40);
  const shows: AwardResult[] = [];

  const artistKey = (e: AccumEntry) => `${e.artist}__${e.isPlayer ? 'P' : e.labelId}`;
  // 汇总艺人年度表现
  const artistAgg = new Map<string, { name: string; labelId: string; labelName: string; isPlayer: boolean; artistId?: string; points: number; singlePoints: number; albumPoints: number; entries: AccumEntry[]; acclaimSum: number; acclaimN: number }>();
  for (const e of singlesAll) {
    const k = artistKey(e);
    if (!artistAgg.has(k)) artistAgg.set(k, { name: e.artist, labelId: e.labelId, labelName: e.labelName, isPlayer: e.isPlayer, artistId: e.artistId, points: 0, singlePoints: 0, albumPoints: 0, entries: [], acclaimSum: 0, acclaimN: 0 });
    const a = artistAgg.get(k)!;
    a.points += e.points; a.singlePoints += e.points; a.entries.push(e); a.acclaimSum += acclaimOf(s, e, 'single', year); a.acclaimN += 1;
  }
  for (const e of albumsAll) {
    const k = artistKey(e) + '_alb';
    // 专辑也按艺人聚合：为合辑/同名不同厂牌分别处理，简单用名称+厂牌合并
    const baseK = artistKey(e);
    let a = artistAgg.get(baseK);
    if (!a) { a = { name: e.artist, labelId: e.labelId, labelName: e.labelName, isPlayer: e.isPlayer, artistId: e.artistId, points: 0, singlePoints: 0, albumPoints: 0, entries: [], acclaimSum: 0, acclaimN: 0 }; artistAgg.set(baseK, a); }
    a.points += e.points * 0.8; a.albumPoints += e.points; a.entries.push(e); a.acclaimSum += acclaimOf(s, e, 'album', year); a.acclaimN += 1;
    void k;
  }

  // ---------- 格莱美大奖（学院派，1959 起） ----------
  if (year >= GRAMMY_FROM) {
    // 年度专辑
    const albumCands: EntryAwardCand[] = albumsAll.map((e) => {
      const ac = acclaimOf(s, e, 'album', year);
      const score = ac * 0.62 + peakScore(e.peak) * 12 + Math.min(12, e.weeks * 0.3) + (e.isPlayer ? 0 : 0);
      return { entry: e, name: e.title, artistName: e.artist, labelName: e.labelName, isPlayer: e.isPlayer, score: score + rng.range(-0.8, 0.8), releaseId: e.releaseId, artistId: e.artistId, acclaim: ac };
    }).filter((c) => c.entry.isPlayer || c.acclaim != null);
    const wAlbum = pickWinner(albumCands);
    if (wAlbum) {
      shows.push({
        id: `aw_grammy_album_${year}`, body: 'grammy', bodyName: '格莱美大奖', category: '年度专辑', winnerKind: 'album',
        winnerName: wAlbum.name, artistName: wAlbum.artistName, labelId: wAlbum.entry.labelId, labelName: wAlbum.labelName,
        isPlayer: wAlbum.isPlayer, releaseId: wAlbum.releaseId, artistId: wAlbum.artistId,
        detail: `学院口碑 ${wAlbum.acclaim} 分 · 年度专辑`, nominees: nomineesOf(albumCands),
      });
    }
    // 年度歌曲（单曲）
    const songCands: EntryAwardCand[] = singlesAll.map((e) => {
      const ac = acclaimOf(s, e, 'single', year);
      const score = ac * 0.66 + peakScore(e.peak) * 15 + Math.min(10, e.weeks * 0.25);
      return { entry: e, name: e.title, artistName: e.artist, labelName: e.labelName, isPlayer: e.isPlayer, score: score + rng.range(-0.8, 0.8), releaseId: e.releaseId, artistId: e.artistId, acclaim: ac };
    });
    const wSong = pickWinner(songCands);
    if (wSong) {
      shows.push({
        id: `aw_grammy_song_${year}`, body: 'grammy', bodyName: '格莱美大奖', category: '年度歌曲', winnerKind: 'single',
        winnerName: wSong.name, artistName: wSong.artistName, labelId: wSong.entry.labelId, labelName: wSong.labelName,
        isPlayer: wSong.isPlayer, releaseId: wSong.releaseId, artistId: wSong.artistId,
        detail: `学院口碑 ${wSong.acclaim} 分 · 年度歌曲`, nominees: nomineesOf(songCands),
      });
    }
    // 最佳新人
    type NewCand = { name: string; artistName?: string; labelName: string; isPlayer: boolean; score: number; artistId?: string; labelId: string; detail: string };
    const newCands: NewCand[] = [];
    for (const [k, a] of artistAgg) {
      if (a.isPlayer) {
        const artist = s.artists.find((x) => x.name === a.name) ?? s.alumni.find((x) => x.name === a.name);
        if (artist && artist.joinedYear === year && s.releases.some((r) => r.artistId === artist.id && r.launched && r.releaseYear === year)) {
          const avgAc = a.acclaimSum / Math.max(1, a.acclaimN);
          newCands.push({ name: a.name, artistName: a.name, labelName: a.labelName, isPlayer: true, score: avgAc * 0.55 + Math.min(100, a.points / 8000) * 0.45 + rng.range(-1, 1), artistId: artist.id, labelId: 'PLAYER', detail: `新人首年 · 作品均分 ${Math.round(avgAc)}` });
        }
      } else {
        // 对手：出道年份 === year 的新面孔
        const rArtists = s.rivals.artists.filter((x) => x.debutYear === year && x.name === a.name);
        if (rArtists.length) {
          const avgAc = a.acclaimSum / Math.max(1, a.acclaimN);
          newCands.push({ name: a.name, artistName: a.name, labelName: a.labelName, isPlayer: false, score: avgAc * 0.55 + Math.min(100, a.points / 9000) * 0.45 + rng.range(-1, 1), artistId: rArtists[0].id, labelId: a.labelId, detail: `新人首年 · 作品均分 ${Math.round(avgAc)}` });
        }
      }
    }
    // 若当年无严格意义的“新人”上榜，则从年度表现最亮眼的新人中放宽（用出道 ≤2 年）
    if (newCands.length < 2) {
      for (const a of artistAgg.values()) {
        if (newCands.some((n) => n.name === a.name)) continue;
        if (a.isPlayer) {
          const artist = s.artists.find((x) => x.name === a.name);
          if (artist && year - artist.joinedYear <= 2 && year - artist.joinedYear >= 1) newCands.push({ name: a.name, artistName: a.name, labelName: a.labelName, isPlayer: true, score: 0.55 * (a.acclaimSum / Math.max(1, a.acclaimN)) + Math.min(100, a.points / 9000) * 0.4 + rng.range(-1, 1), artistId: artist.id, labelId: 'PLAYER', detail: '出道第二年 · 年度突破' });
        } else {
          const rArt = s.rivals.artists.find((x) => x.name === a.name && year - x.debutYear <= 2 && year - x.debutYear >= 1);
          if (rArt) newCands.push({ name: a.name, artistName: a.name, labelName: a.labelName, isPlayer: false, score: 0.55 * (a.acclaimSum / Math.max(1, a.acclaimN)) + Math.min(100, a.points / 9000) * 0.4 + rng.range(-1, 1), artistId: rArt.id, labelId: a.labelId, detail: '出道第二年 · 年度突破' });
        }
      }
    }
    const wNew = newCands.slice().sort((a, b) => b.score - a.score)[0];
    if (wNew) {
      shows.push({
        id: `aw_grammy_new_${year}`, body: 'grammy', bodyName: '格莱美大奖', category: '最佳新人', winnerKind: 'artist',
        winnerName: wNew.name, artistName: wNew.name, labelId: wNew.labelId, labelName: wNew.labelName, isPlayer: wNew.isPlayer, artistId: wNew.artistId,
        detail: wNew.detail, nominees: newCands.slice().sort((a, b) => b.score - a.score).slice(0, 5).map((x) => ({ name: x.name, artistName: x.artistName, labelName: x.labelName, isPlayer: x.isPlayer })),
      });
    }
    // 最佳流派艺人：当年最热流派里的年度最佳艺人
    const genrePoints = new Map<GenreId, number>();
    for (const e of [...singlesAll, ...albumsAll]) genrePoints.set(e.genre, (genrePoints.get(e.genre) ?? 0) + e.points);
    const topGenre = [...genrePoints.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'pop';
    const genreArtistScores = new Map<string, { name: string; labelName: string; isPlayer: boolean; labelId: string; artistId?: string; score: number }>();
    for (const e of [...singlesAll, ...albumsAll]) {
      if (e.genre !== topGenre) continue;
      const k = artistKey(e);
      const ac = acclaimOf(s, e, e === (singlesAll as unknown) ? 'single' : 'album');
      const cur = genreArtistScores.get(k) ?? { name: e.artist, labelName: e.labelName, isPlayer: e.isPlayer, labelId: e.labelId, artistId: e.artistId, score: 0 };
      cur.score += ac * 0.5 + Math.min(30, (e.points / Math.max(1, refPointScale(year))) * 18) + rng.range(0, 0.6);
      genreArtistScores.set(k, cur);
    }
    const gaList = [...genreArtistScores.values()];
    const wGenre = gaList.sort((a, b) => b.score - a.score)[0];
    if (wGenre) {
      shows.push({
        id: `aw_grammy_genre_${year}`, body: 'grammy', bodyName: '格莱美大奖', category: `最佳${GM[topGenre].name}艺人`, winnerKind: 'artist',
        winnerName: wGenre.name, artistName: wGenre.name, labelId: wGenre.labelId, labelName: wGenre.labelName, isPlayer: wGenre.isPlayer, artistId: wGenre.artistId,
        detail: `${GM[topGenre].name}年度代表人物`, nominees: gaList.slice(0, 5).map((x) => ({ name: x.name, artistName: x.name, labelName: x.labelName, isPlayer: x.isPlayer })),
      });
    }
  }

  // ---------- VMA（粉丝与视觉向，1984 起） ----------
  if (year >= VMA_FROM) {
    const videoCands: EntryAwardCand[] = [];
    for (const e of singlesAll) {
      if (e.isPlayer && e.releaseId) {
        const rel = findReleaseById(s, e.releaseId);
        if (!rel) continue;
        const mvWeeks = rel.mvWeeks ?? 0;
        const vidStreams = rel.totalVideoStreams ?? 0;
        const userScore = rel.review?.userScore ?? 6.5;
        const score = Math.min(24, mvWeeks * 2.2) + Math.min(20, vidStreams / 1.8e6) + (userScore / 10) * 8 + peakScore(e.peak) * 10 + rng.range(-1.2, 1.2) + (rel.awardsPushYear === year ? 5 : 0);
        if (mvWeeks > 0 || vidStreams > 200000 || e.peak <= 10) {
          videoCands.push({ entry: e, name: e.title, artistName: e.artist, labelName: e.labelName, isPlayer: true, score, releaseId: rel.id, artistId: e.artistId, acclaim: acclaimOf(s, e, 'single', year) });
        }
      } else if (e.rivalId) {
        const r = findRivalRelease(s, 'single', e.rivalId);
        const strength = r?.strength ?? 0.55;
        const ac = r?.acclaim ?? 65;
        const isVisualGenre = ['pop', 'hiphop', 'edm', 'latin', 'rnb', 'synthpop', 'disco'].includes(e.genre);
        const score = strength * 22 * (isVisualGenre ? 1.12 : 0.92) + ac * 0.1 + peakScore(e.peak) * 6 + rng.range(-1.5, 1.5);
        videoCands.push({ entry: e, name: e.title, artistName: e.artist, labelName: e.labelName, isPlayer: false, score, artistId: e.artistId, acclaim: ac });
      }
    }
    const wVideo = pickWinner(videoCands);
    if (wVideo) {
      shows.push({
        id: `aw_vma_video_${year}`, body: 'vma', bodyName: 'MTV 音乐录影带大奖 (VMA)', category: '年度音乐录影带', winnerKind: 'single',
        winnerName: wVideo.name, artistName: wVideo.artistName, labelId: wVideo.entry.labelId, labelName: wVideo.labelName, isPlayer: wVideo.isPlayer,
        releaseId: wVideo.releaseId, artistId: wVideo.artistId, detail: '视觉与粉丝热度双冠', nominees: nomineesOf(videoCands),
      });
    }
    // VMA 年度艺人（粉丝热度向）：年度总积分 + 流行度加成
    const vmaArtistCands = [...artistAgg.values()].map((a) => ({ name: a.name, artistName: a.name, labelName: a.labelName, isPlayer: a.isPlayer, labelId: a.labelId, artistId: a.artistId, score: a.points * (a.singlePoints > a.albumPoints * 0.8 ? 1.05 : 0.98) + rng.range(-600, 600) }));
    const wVmaArtist = vmaArtistCands.slice().sort((a, b) => b.score - a.score)[0];
    if (wVmaArtist) {
      shows.push({
        id: `aw_vma_artist_${year}`, body: 'vma', bodyName: 'MTV 音乐录影带大奖 (VMA)', category: '年度艺人', winnerKind: 'artist',
        winnerName: wVmaArtist.name, artistName: wVmaArtist.name, labelId: wVmaArtist.labelId, labelName: wVmaArtist.labelName, isPlayer: wVmaArtist.isPlayer, artistId: wVmaArtist.artistId,
        detail: '年度人气与视觉影响力第一', nominees: vmaArtistCands.slice().sort((a, b) => b.score - a.score).slice(0, 5).map((x) => ({ name: x.name, artistName: x.artistName, labelName: x.labelName, isPlayer: x.isPlayer })),
      });
    }
  }

  // ---------- AMA（纯商业人气，1974 起） ----------
  if (year >= AMA_FROM) {
    const topArtist = [...artistAgg.values()].sort((a, b) => b.points - a.points)[0];
    if (topArtist) {
      shows.push({
        id: `aw_ama_artist_${year}`, body: 'ama', bodyName: '全美音乐奖 (AMA)', category: '年度艺人', winnerKind: 'artist',
        winnerName: topArtist.name, artistName: topArtist.name, labelId: topArtist.labelId, labelName: topArtist.labelName, isPlayer: topArtist.isPlayer, artistId: topArtist.artistId,
        detail: '年度榜单总积分第一', nominees: [...artistAgg.values()].sort((a, b) => b.points - a.points).slice(0, 5).map((x) => ({ name: x.name, artistName: x.name, labelName: x.labelName, isPlayer: x.isPlayer })),
      });
    }
    if (topSingles[0]) {
      const e = topSingles[0];
      shows.push({
        id: `aw_ama_song_${year}`, body: 'ama', bodyName: '全美音乐奖 (AMA)', category: '最受欢迎单曲', winnerKind: 'single',
        winnerName: e.title, artistName: e.artist, labelId: e.labelId, labelName: e.labelName, isPlayer: e.isPlayer, releaseId: e.releaseId, artistId: e.artistId,
        detail: '年度单曲榜积分第一', nominees: topSingles.slice(0, 5).map((x) => ({ name: x.title, artistName: x.artist, labelName: x.labelName, isPlayer: x.isPlayer })),
      });
    }
    if (topAlbums[0]) {
      const e = topAlbums[0];
      shows.push({
        id: `aw_ama_album_${year}`, body: 'ama', bodyName: '全美音乐奖 (AMA)', category: '最受欢迎专辑', winnerKind: 'album',
        winnerName: e.title, artistName: e.artist, labelId: e.labelId, labelName: e.labelName, isPlayer: e.isPlayer, releaseId: e.releaseId, artistId: e.artistId,
        detail: '年度专辑榜积分第一', nominees: topAlbums.slice(0, 5).map((x) => ({ name: x.title, artistName: x.artist, labelName: x.labelName, isPlayer: x.isPlayer })),
      });
    }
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
  };
  const archive: YearArchive = { year, singles: topSingles, albums: topAlbums, awards };

  const playerSinglePos = topSingles.findIndex((x) => x.isPlayer);
  const playerAlbumPos = topAlbums.findIndex((x) => x.isPlayer);
  const playerAwardsWon = shows.filter((x) => x.isPlayer).map((x) => `${x.bodyName} · ${x.category}`);
  const headline = ySong ? (ySong.isPlayer ? `《${ySong.title}》成为 ${year} 年度冠军单曲！` : `${year} 年度冠军单曲：${ySong.artist}《${ySong.title}》`) : `${year} 年度总结`;
  const summary: YearSummary = {
    year,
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
    headline,
  };
  void GENRE_MAP;
  return { archive, summary };
}

/** 将年度盛典奖项效果落到玩家/对手（在 sim 的 finalizeYear 中调用） */
export function applyAwardEffects(s: GameState, shows: AwardResult[]): void {
  const year = s.date.year - 1; // 刚刚结束的年份
  for (const aw of shows) {
    if (aw.isPlayer) {
      const isMajor = ['年度专辑', '年度歌曲', '年度音乐录影带', '年度艺人'].includes(aw.category);
      const artist = aw.artistId ? findArtistById(s, aw.artistId) : (s.artists.find((a) => a.name === aw.artistName) ?? s.artists.find((a) => a.name === aw.winnerName));
      if (artist) {
        artist.history.awards += 1;
        artist.fame = clamp(artist.fame + (isMajor ? 4.5 : 2.5), 0, 100);
        artist.happiness = clamp(artist.happiness + (isMajor ? 10 : 6), 0, 100);
        artist.loyalty = clamp(artist.loyalty + 5, 0, 100);
        artist.buzz = clamp((artist.buzz ?? 30) + (isMajor ? 14 : 8), 0, 100);
        artist.publicRep = clamp((artist.publicRep ?? 55) + (aw.body === 'grammy' ? 5 : 3), 0, 100);
        artist.fandomRep = clamp((artist.fandomRep ?? 55) + (aw.body === 'vma' ? 5 : 3), 0, 100);
        if (aw.category === '最佳新人') addFans(artist, 1.12, 0.1, 0.02);
        else addFans(artist, isMajor ? 1.08 : 1.04, isMajor ? 0.1 : 0.05, 0.01);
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
      news(s, `🏆 ${aw.artistName ?? ''} 荣获 ${aw.bodyName}「${aw.category}」${aw.winnerKind !== 'artist' ? `：《${aw.winnerName}》` : ''}`, 'good', `年度盛典传来捷报：${aw.labelName} 旗下${aw.artistName ?? aw.winnerName}凭借《${aw.winnerName}》拿下${aw.bodyName}「${aw.category}」。获奖效应将带动作品销量与流媒体上涨！`, 'player', '🏆');
    } else {
      // 对手获奖
      const lbl = rivalLabelOf(s, aw.labelId);
      if (lbl) { lbl.prestige = clamp(lbl.prestige + (aw.category === '年度专辑' ? 2.2 : 1.2), 20, 100); if (aw.category === '年度专辑') lbl.albumsWon += 1; }
      const isMajor = ['年度专辑', '年度歌曲', '年度音乐录影带', '年度艺人'].includes(aw.category);
      if (isMajor) {
        news(s, `🎖️ ${aw.bodyName}：${aw.artistName ?? aw.winnerName} 凭《${aw.winnerName}》获「${aw.category}」`, 'info', `${aw.labelName} 旗下 ${aw.artistName ?? aw.winnerName} 拿下${aw.bodyName}「${aw.category}」。`, 'rival', '🎖️');
      }
    }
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
