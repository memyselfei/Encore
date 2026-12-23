/* 曲目级元数据：每首歌自己的曲风/制作人、专辑多曲风与分市场选曲（不依赖 global.ts，避免循环引用） */
import type { GameState, GenreId, Project, Release, Track } from './types';
import { marketWindScore, type MarketId } from './marketwind';
import { regionTasteInfo } from './regionspalate';
import { projectGenreMixOf, trackGenreMixOf } from './songmix';

export function trackGenreOf(project: Project | undefined, track: Track | undefined, fallback?: GenreId): GenreId {
  return track?.genre ?? project?.genre ?? fallback ?? (track ? ('pop' as GenreId) : fallback ?? ('pop' as GenreId));
}

/** 企划里所有曲目涉及的曲风（未生成曲目时返回主曲风） */
export function projectGenres(project: Project | undefined, fallback?: GenreId): GenreId[] {
  if (!project) return fallback ? [fallback] : [];
  const set = new Set<GenreId>();
  // r69：流派混搭——曲目/企划的 genreMix 全部计入（一个混合流派作品可同时被多个市场口味识别）
  for (const t of project.tracks) {
    const mix = trackGenreMixOf(project, t);
    for (const g of mix) set.add(g);
  }
  if (set.size === 0) for (const g of projectGenreMixOf(project)) set.add(g);
  return [...set];
}

// r54 性能：releaseGenreForMarket 在每周海外结算/地区榜里按「发行品 × 市场」高频调用；
// 用 WeakMap 缓存各数组工程索引（数组长度变化即重建），并缓存发行品→曲风集合（工程曲目数变化时失效，如开放式录制继续加歌）。
const tmProjIdx = new WeakMap<object, { len: number; map: Map<string, Project> }>();
function tmFindProject(s: GameState, id: string): Project | undefined {
  const arr = s.projects;
  if (!arr) return undefined;
  let c = tmProjIdx.get(arr);
  if (!c || c.len !== arr.length) {
    const map = new Map<string, Project>();
    for (let i = 0; i < arr.length; i++) { const p = arr[i]; if (p && p.id != null) map.set(p.id, p); }
    c = { len: arr.length, map };
    tmProjIdx.set(arr, c);
  }
  return c.map.get(id);
}
const tmGenreCache = new WeakMap<Release, { project: Project | undefined; trackLen: number; trackIdsLen: number; genres: GenreId[] }>();
/** 某张发行品包含的曲风（单曲 = 该曲曲风；专辑/EP = 收录曲目的全部曲风） */
export function releaseTrackGenres(s: GameState, rel: Release): GenreId[] {
  const project = tmFindProject(s, rel.projectId);
  const pLen = project ? project.tracks.length : -1;
  const cached = tmGenreCache.get(rel);
  if (cached && cached.project === project && cached.trackLen === pLen && cached.trackIdsLen === rel.trackIds.length) return cached.genres;
  let genres: GenreId[];
  if (rel.kind === 'single') {
    const tr = project?.tracks.find((t) => t.id === rel.trackIds[0]);
    const mix = project && tr ? trackGenreMixOf(project, tr) : (tr?.genreMix ?? []);
    genres = mix.length > 0 ? [...mix] : [tr?.genre ?? rel.genre];
  } else if (project && project.tracks.length > 0) {
    const set = new Set<GenreId>();
    for (const t of project.tracks) {
      if (rel.trackIds.length === 0 || rel.trackIds.includes(t.id)) {
        for (const g of trackGenreMixOf(project, t)) set.add(g);
      }
    }
    genres = set.size > 0 ? [...set] : [rel.genre];
  } else {
    genres = [rel.genre];
  }
  tmGenreCache.set(rel, { project, trackLen: pLen, trackIdsLen: rel.trackIds.length, genres });
  return genres;
}

/** 某市场最吃香的收录曲风：专辑里不同曲风可分别对应不同市场（美国吃乡村、欧洲吃流行……） */
export function pickGenreForMarket(genres: GenreId[], mainGenre: GenreId, market: string, year: number): GenreId {
  if (genres.length === 0) return mainGenre;
  if (genres.length === 1) return genres[0];
  let best = genres.includes(mainGenre) ? mainGenre : genres[0];
  let bestScore = marketWindScore(market as MarketId, best, year) + (best === mainGenre ? 1.5 : 0);
  for (const g of genres) {
    const sc = marketWindScore(market as MarketId, g, year) + (g === mainGenre ? 1.5 : 0);
    if (sc > bestScore) { bestScore = sc; best = g; }
  }
  return best;
}

// r55：releaseGenreForMarket 结果按（发行品 → 曲风数组引用 + 年份）缓存；市场最多 7 个，年内不变
const rgmCache = new WeakMap<Release, { genres: GenreId[]; year: number; byMarket: Map<string, GenreId> }>();
/** 发行品在某市场的代表曲风（单曲=该曲曲风；专辑=该市场最吃香的收录曲风） */
export function releaseGenreForMarket(s: GameState, rel: Release, market: string, year: number): GenreId {
  const gs = releaseTrackGenres(s, rel);
  if (gs.length <= 1) return gs.length === 0 ? rel.genre : gs[0];
  let c = rgmCache.get(rel);
  if (!c || c.genres !== gs || c.year !== year) {
    c = { genres: gs, year, byMarket: new Map() };
    rgmCache.set(rel, c);
  }
  let g = c.byMarket.get(market);
  if (g === undefined) {
    g = pickGenreForMarket(gs, rel.genre, market, year);
    c.byMarket.set(market, g);
  }
  return g;
}

/** 企划在某市场的代表曲风（发行前向导/评估用） */
export function projectGenreForMarket(project: Project | undefined, market: string, year: number, fallback?: GenreId): GenreId {
  const gs = projectGenres(project, fallback);
  return pickGenreForMarket(gs, project?.genre ?? fallback ?? 'pop', market, year);
}

export interface MarketTrackPick {
  market: string;
  track: Track;
  genre: GenreId;
  taste: number;
  rank: number;
  total: number;
  nextRank: number;
  dir: 'up' | 'down' | 'flat';
  delta: number;
  fitScore: number;
}

/** 分地区主打歌推荐：多曲风专辑按各市场今年口味（当地排行倍率）+ 歌曲本身质量，挑出最适合在当地主打的曲目 */
export function recommendAlbumSingleByMarket(
  tracks: Track[], projectGenre: GenreId, year: number,
  markets: string[] = ['us', 'uk', 'europe', 'japan', 'korea', 'latam', 'anz'],
): MarketTrackPick[] {
  const picks: MarketTrackPick[] = [];
  for (const market of markets) {
    let best: MarketTrackPick | null = null;
    for (const t of tracks) {
      const g = t.genre ?? projectGenre;
      const info = regionTasteInfo(market, g, year);
      const songScore = (t.hook * 0.55 + t.quality * 0.45) / 100;
      const fitScore = info.taste * 0.62 + songScore * 0.52; // 当地口味为主，兼顾歌曲质量
      if (!best || fitScore > best.fitScore) {
        best = { market, track: t, genre: g, taste: info.taste, rank: info.rank, total: info.total, nextRank: info.nextRank, dir: info.dir, delta: info.delta, fitScore };
      }
    }
    if (best) picks.push(best);
  }
  return picks;
}

/** 曲目/企划曲风的中文名（UI 小工具） */
export function sparkIcon(tier?: number): string {
  if (tier == null) return '';
  if (tier >= 3) return '🌟';
  if (tier === 2) return '✨';
  if (tier === 1) return '🎶';
  if (tier <= -1) return '😖';
  return '·';
}
