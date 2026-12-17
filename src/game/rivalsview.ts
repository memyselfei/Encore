/* 竞争公司 & 旗下艺人 视图计算：把对手世界（rivals）与当前榜单/年累计/历史总榜/活跃作品汇总成界面可直接用的数据 */
import type { AllTimeEntry, ChartRow, GameState, GenreId, RivalArtist, RivalLabel, RivalRelease } from './types';

export const PLAYER_LABEL_ID = 'PLAYER';
export const RIVAL_TIER_LABEL: Record<number, string> = { 0: '独立', 1: '新星', 2: '一线', 3: '巨星' };
export const RIVAL_TIER_ORDER: Record<number, number> = { 3: 3, 2: 2, 1: 1, 0: 0 };

export interface LabelStanding {
  id: string;
  name: string;
  short: string;
  color: string;
  isPlayer: boolean;
  prestige: number | null;
  weeklyPoints: number;
  yearPoints: number;
  share: number;       // 本周榜分份额 0-1（Hot 100 + Billboard 200）
  singlesOnChart: number;
  albumsOnChart: number;
  bestSingle: number | null;
  bestAlbum: number | null;
  weeklyRank: number;  // 本周榜分行业排名（1 起）
  yearRank: number;    // 年度累计行业排名（1 起）
}

function sumYearPoints(s: GameState, labelId: string): number {
  let t = 0;
  for (const e of Object.values(s.accumulators?.singles ?? {})) if (e.labelId === labelId) t += e.points ?? 0;
  for (const e of Object.values(s.accumulators?.albums ?? {})) if (e.labelId === labelId) t += e.points ?? 0;
  return t;
}

/** 行业榜分排行：你的厂牌 + 所有仍在市场的对手厂牌（已被并购的对手会自然消失） */
export function computeIndustryStandings(s: GameState): LabelStanding[] {
  const rowsSingle = s.charts?.lastSingles ?? [];
  const rowsAlbum = s.charts?.lastAlbums ?? [];
  const base: { id: string; name: string; short: string; color: string; isPlayer: boolean; prestige: number | null }[] = [
    { id: PLAYER_LABEL_ID, name: s.label.name, short: s.label.name, color: s.label.color || '#b5442c', isPlayer: true, prestige: null },
    ...(s.rivals?.labels ?? []).map((l) => ({ id: l.id, name: l.name, short: l.short, color: l.color, isPlayer: false, prestige: l.prestige })),
  ];
  const list: LabelStanding[] = base.map((b) => {
    const cs = rowsSingle.filter((r) => r.labelId === b.id);
    const ca = rowsAlbum.filter((r) => r.labelId === b.id);
    const weeklyPoints = cs.reduce((t, r) => t + (r.points || 0), 0) + ca.reduce((t, r) => t + (r.points || 0), 0);
    const yearPoints = sumYearPoints(s, b.id);
    const bestSingle = cs.length ? Math.min(...cs.map((r) => r.pos)) : null;
    const bestAlbum = ca.length ? Math.min(...ca.map((r) => r.pos)) : null;
    return {
      ...b, weeklyPoints, yearPoints, share: 0,
      singlesOnChart: cs.length, albumsOnChart: ca.length, bestSingle, bestAlbum,
      weeklyRank: 0, yearRank: 0,
    };
  });
  const totalWeekly = list.reduce((t, x) => t + x.weeklyPoints, 0) || 1;
  for (const x of list) x.share = x.weeklyPoints / totalWeekly;
  [...list].sort((a, b) => b.weeklyPoints - a.weeklyPoints).forEach((x, i) => { x.weeklyRank = i + 1; });
  [...list].sort((a, b) => b.yearPoints - a.yearPoints).forEach((x, i) => { x.yearRank = i + 1; });
  return list.sort((a, b) => a.weeklyRank - b.weeklyRank);
}

export interface RivalLabelDetail {
  label: RivalLabel;
  standing: LabelStanding | null;
  roster: RivalArtist[];
  activeSingles: RivalRelease[];
  activeAlbums: RivalRelease[];
  endedSingles: RivalRelease[];
  endedAlbums: RivalRelease[];
  chartSingles: ChartRow[];
  chartAlbums: ChartRow[];
  allTime: AllTimeEntry[];
  topGenres: { genre: GenreId; n: number }[];
  artistWeek: Record<string, { pos: number; kind: 'single' | 'album' }>;
  artistActiveCount: Record<string, number>;
  artistPoints: Record<string, number>;
}

/** 单个对手厂牌的完整档案：阵容、在宣/近期作品、本周上榜、历史总榜、曲风构成 */
export function computeRivalLabelDetail(s: GameState, labelId: string): RivalLabelDetail | null {
  const label = (s.rivals?.labels ?? []).find((l) => l.id === labelId);
  if (!label) return null;
  const rowsSingle = s.charts?.lastSingles ?? [];
  const rowsAlbum = s.charts?.lastAlbums ?? [];
  const rosterRaw = (s.rivals.artists ?? []).filter((a) => a.labelId === labelId);
  const activeSingles = (s.rivals.activeSingles ?? []).filter((r) => r.labelId === labelId && !r.ended);
  const activeAlbums = (s.rivals.activeAlbums ?? []).filter((r) => r.labelId === labelId && !r.ended);
  const endedSingles = (s.rivals.activeSingles ?? []).filter((r) => r.labelId === labelId && r.ended).sort((a, b) => b.releaseAbsWeek - a.releaseAbsWeek);
  const endedAlbums = (s.rivals.activeAlbums ?? []).filter((r) => r.labelId === labelId && r.ended).sort((a, b) => b.releaseAbsWeek - a.releaseAbsWeek);
  const chartSingles = rowsSingle.filter((r) => r.labelId === labelId).sort((a, b) => a.pos - b.pos);
  const chartAlbums = rowsAlbum.filter((r) => r.labelId === labelId).sort((a, b) => a.pos - b.pos);
  const allTime = Object.values(s.allTimeSingles ?? {}).filter((e) => e.labelId === labelId).sort((a, b) => b.totalPoints - a.totalPoints);
  const artistWeek: Record<string, { pos: number; kind: 'single' | 'album' }> = {};
  for (const r of chartSingles) { if (r.artistId && (!artistWeek[r.artistId] || r.pos < artistWeek[r.artistId].pos)) artistWeek[r.artistId] = { pos: r.pos, kind: 'single' }; }
  for (const r of chartAlbums) { if (r.artistId && (!artistWeek[r.artistId] || r.pos < artistWeek[r.artistId].pos)) artistWeek[r.artistId] = { pos: r.pos, kind: 'album' }; }
  const artistActiveCount: Record<string, number> = {};
  const artistPoints: Record<string, number> = {};
  for (const r of [...activeSingles, ...activeAlbums]) { artistActiveCount[r.artistId] = (artistActiveCount[r.artistId] ?? 0) + 1; artistPoints[r.artistId] = (artistPoints[r.artistId] ?? 0) + (r.points ?? 0); }
  const genreCount: Partial<Record<GenreId, number>> = {};
  for (const r of [...activeSingles, ...activeAlbums]) genreCount[r.genre] = (genreCount[r.genre] ?? 0) + 2;
  for (const a of rosterRaw) genreCount[a.genre] = (genreCount[a.genre] ?? 0) + 1;
  const topGenres = (Object.entries(genreCount) as [GenreId, number][]).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([genre, n]) => ({ genre, n }));
  const roster = [...rosterRaw].sort((a, b) => {
    const wa = artistWeek[a.id]?.pos ?? 999; const wb = artistWeek[b.id]?.pos ?? 999;
    if (wa !== wb) return wa - wb;
    if (b.tier !== a.tier) return b.tier - a.tier;
    if (b.hits !== a.hits) return b.hits - a.hits;
    return a.debutYear - b.debutYear;
  });
  return {
    label, standing: computeIndustryStandings(s).find((x) => x.id === labelId) ?? null,
    roster, activeSingles, activeAlbums, endedSingles, endedAlbums,
    chartSingles, chartAlbums, allTime, topGenres, artistWeek, artistActiveCount, artistPoints,
  };
}

export interface RivalArtistDetail {
  artist: RivalArtist;
  label: RivalLabel | undefined;
  activeSingles: RivalRelease[];
  activeAlbums: RivalRelease[];
  endedReleases: RivalRelease[];
  chartSingles: ChartRow[];
  chartAlbums: ChartRow[];
  allTime: AllTimeEntry[];
  bestSingle: number | null;
  bestAlbum: number | null;
  weeksAtNo1: number;
}

/** 单个对手旗下艺人的完整档案：在宣/近期作品、本周在榜、历史总榜、冠军周数 */
export function computeRivalArtistDetail(s: GameState, artistId: string): RivalArtistDetail | null {
  const artist = (s.rivals?.artists ?? []).find((a) => a.id === artistId);
  if (!artist) return null;
  const label = (s.rivals?.labels ?? []).find((l) => l.id === artist.labelId);
  const allRel = [...(s.rivals.activeSingles ?? []), ...(s.rivals.activeAlbums ?? [])].filter((r) => r.artistId === artistId);
  const activeSingles = allRel.filter((r) => r.kind === 'single' && !r.ended).sort((a, b) => (a.lastPos ?? 999) - (b.lastPos ?? 999) || b.points - a.points);
  const activeAlbums = allRel.filter((r) => r.kind === 'album' && !r.ended).sort((a, b) => (a.lastPos ?? 999) - (b.lastPos ?? 999) || b.points - a.points);
  const endedReleases = allRel.filter((r) => r.ended).sort((a, b) => b.releaseAbsWeek - a.releaseAbsWeek).slice(0, 10);
  const rowsSingle = s.charts?.lastSingles ?? [];
  const rowsAlbum = s.charts?.lastAlbums ?? [];
  const chartSingles = rowsSingle.filter((r) => r.artistId === artist.id && r.labelId === artist.labelId).sort((a, b) => a.pos - b.pos);
  const chartAlbums = rowsAlbum.filter((r) => r.artistId === artist.id && r.labelId === artist.labelId).sort((a, b) => a.pos - b.pos);
  const allTime = Object.values(s.allTimeSingles ?? {}).filter((e) => e.artistId === artist.id || (!e.artistId && e.artist === artist.name && e.labelId === artist.labelId)).sort((a, b) => b.totalPoints - a.totalPoints);
  const bestSingle = chartSingles.length ? chartSingles[0].pos : null;
  const bestAlbum = chartAlbums.length ? chartAlbums[0].pos : null;
  const weeksAtNo1 = allRel.reduce((t, r) => t + (r.weeksAtNo1 ?? 0), 0);
  return { artist, label, activeSingles, activeAlbums, endedReleases, chartSingles, chartAlbums, allTime, bestSingle, bestAlbum, weeksAtNo1 };
}
