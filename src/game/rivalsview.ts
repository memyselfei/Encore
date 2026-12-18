/* 竞争公司 & 旗下艺人 视图计算：把对手世界（rivals）与当前榜单/年累计/历史总榜/活跃作品汇总成界面可直接用的数据 */
import type { AllTimeEntry, ChartRow, GameState, GenreId, RivalArtist, RivalLabel, RivalRelease } from './types';
import { RIVAL_COMPANY_TIER_ICON, RIVAL_COMPANY_TIER_LABEL, RIVAL_COMPANY_TIER_ORDER, RIVAL_COMPANY_TIER_RANGE, RIVAL_COMPANY_TIER_SHORT, RIVAL_COMPANY_TIER_TARGET, rivalLabelTier, type RivalCompanyTier } from './rivals';

export { RIVAL_COMPANY_TIER_ICON, RIVAL_COMPANY_TIER_LABEL, RIVAL_COMPANY_TIER_ORDER, RIVAL_COMPANY_TIER_RANGE, RIVAL_COMPANY_TIER_SHORT, RIVAL_COMPANY_TIER_TARGET, rivalLabelTier };
export type { RivalCompanyTier };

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
  tier: RivalCompanyTier | null; // r46 公司档位（玩家厂牌为 null）
  region?: string;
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

/** 行业榜分排行：你的厂牌 + 所有仍在市场的对手公司（已被并购的对手会自然消失）；r46 按 labelId 预分组，O(榜行+公司数) */
export function computeIndustryStandings(s: GameState): LabelStanding[] {
  const rowsSingle = s.charts?.lastSingles ?? [];
  const rowsAlbum = s.charts?.lastAlbums ?? [];
  const singlesByLabel = new Map<string, ChartRow[]>();
  const albumsByLabel = new Map<string, ChartRow[]>();
  for (const r of rowsSingle) {
    const k = r.labelId || '';
    const arr = singlesByLabel.get(k);
    if (arr) arr.push(r); else singlesByLabel.set(k, [r]);
  }
  for (const r of rowsAlbum) {
    const k = r.labelId || '';
    const arr = albumsByLabel.get(k);
    if (arr) arr.push(r); else albumsByLabel.set(k, [r]);
  }
  const yearByLabel = new Map<string, number>();
  for (const coll of [s.accumulators?.singles ?? {}, s.accumulators?.albums ?? {}]) {
    for (const e of Object.values(coll) as { labelId?: string; points?: number }[]) {
      const k = e.labelId;
      if (k) yearByLabel.set(k, (yearByLabel.get(k) ?? 0) + (e.points ?? 0));
    }
  }
  const base: { id: string; name: string; short: string; color: string; isPlayer: boolean; prestige: number | null; tier: RivalCompanyTier | null; region?: string }[] = [
    { id: PLAYER_LABEL_ID, name: s.label.name, short: s.label.name, color: s.label.color || '#b5442c', isPlayer: true, prestige: null, tier: null },
    ...(s.rivals?.labels ?? []).map((l) => ({ id: l.id, name: l.name, short: l.short, color: l.color, isPlayer: false, prestige: l.prestige, tier: rivalLabelTier(l), region: l.region })),
  ];
  const list: LabelStanding[] = base.map((b) => {
    const cs = singlesByLabel.get(b.id) ?? [];
    const ca = albumsByLabel.get(b.id) ?? [];
    const weeklyPoints = cs.reduce((t, r) => t + (r.points || 0), 0) + ca.reduce((t, r) => t + (r.points || 0), 0);
    const yearPoints = yearByLabel.get(b.id) ?? 0;
    let bestSingle: number | null = null, bestAlbum: number | null = null;
    for (const r of cs) if (bestSingle == null || r.pos < bestSingle) bestSingle = r.pos;
    for (const r of ca) if (bestAlbum == null || r.pos < bestAlbum) bestAlbum = r.pos;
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

export interface RivalLabelSummary {
  label: RivalLabel;
  standing: LabelStanding | null;
  roster: RivalArtist[];
  activeSingles: RivalRelease[];
  activeAlbums: RivalRelease[];
  topGenres: { genre: GenreId; n: number }[];
  artistWeek: Record<string, { pos: number; kind: 'single' | 'album' }>;
}

/** r46 性能：65 家公司卡片列表只构建轻量摘要（一次分组遍历，不逐家扫描历史总榜/周榜）；
 *  完整档案（含历史总榜与逐艺人映射）只在玩家选中某家公司时用 computeRivalLabelDetail 计算 */
export function computeRivalLabelSummaries(s: GameState, standings?: LabelStanding[]): RivalLabelSummary[] {
  const labels = s.rivals?.labels ?? [];
  const stMap = new Map((standings ?? computeIndustryStandings(s)).map((x) => [x.id, x]));
  const weekAll: Record<string, { pos: number; kind: 'single' | 'album' }> = {};
  for (const r of s.charts?.lastSingles ?? []) if (r.artistId && (!weekAll[r.artistId] || r.pos < weekAll[r.artistId].pos)) weekAll[r.artistId] = { pos: r.pos, kind: 'single' };
  for (const r of s.charts?.lastAlbums ?? []) if (r.artistId && (!weekAll[r.artistId] || r.pos < weekAll[r.artistId].pos)) weekAll[r.artistId] = { pos: r.pos, kind: 'album' };
  const artistsByLabel = new Map<string, RivalArtist[]>();
  for (const a of s.rivals.artists ?? []) {
    const arr = artistsByLabel.get(a.labelId);
    if (arr) arr.push(a); else artistsByLabel.set(a.labelId, [a]);
  }
  const singlesByLabel = new Map<string, RivalRelease[]>();
  const albumsByLabel = new Map<string, RivalRelease[]>();
  const genreByLabel = new Map<string, Record<string, number>>();
  for (const r of s.rivals.activeSingles ?? []) {
    if (r.ended) continue;
    const arr = singlesByLabel.get(r.labelId);
    if (arr) arr.push(r); else singlesByLabel.set(r.labelId, [r]);
    const gc = genreByLabel.get(r.labelId) ?? {};
    gc[r.genre] = (gc[r.genre] ?? 0) + 2; genreByLabel.set(r.labelId, gc);
  }
  for (const r of s.rivals.activeAlbums ?? []) {
    if (r.ended) continue;
    const arr = albumsByLabel.get(r.labelId);
    if (arr) arr.push(r); else albumsByLabel.set(r.labelId, [r]);
    const gc = genreByLabel.get(r.labelId) ?? {};
    gc[r.genre] = (gc[r.genre] ?? 0) + 2; genreByLabel.set(r.labelId, gc);
  }
  for (const [lid, list] of artistsByLabel) {
    const gc = genreByLabel.get(lid) ?? {};
    for (const a of list) gc[a.genre] = (gc[a.genre] ?? 0) + 1;
    genreByLabel.set(lid, gc);
  }
  return labels.map((label) => {
    const roster = [...(artistsByLabel.get(label.id) ?? [])].sort((a, b) => b.tier - a.tier || b.hits - a.hits || a.debutYear - b.debutYear);
    const activeSingles = singlesByLabel.get(label.id) ?? [];
    const activeAlbums = albumsByLabel.get(label.id) ?? [];
    const gc = genreByLabel.get(label.id) ?? {};
    const topGenres = (Object.entries(gc) as [GenreId, number][]).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([genre, n]) => ({ genre, n }));
    const artistWeek: Record<string, { pos: number; kind: 'single' | 'album' }> = {};
    for (const a of roster) if (weekAll[a.id]) artistWeek[a.id] = weekAll[a.id];
    return { label, standing: stMap.get(label.id) ?? null, roster, activeSingles, activeAlbums, topGenres, artistWeek };
  });
}

/** 单个对手公司的完整档案：阵容、在宣/近期作品、本周上榜、历史总榜、曲风构成
 *  r46：可传入已算好的 standings 避免批量查看 65 家公司时重复计算行业榜 */
export function computeRivalLabelDetail(s: GameState, labelId: string, standings?: LabelStanding[]): RivalLabelDetail | null {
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
    label, standing: (standings ?? computeIndustryStandings(s)).find((x) => x.id === labelId) ?? null,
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
