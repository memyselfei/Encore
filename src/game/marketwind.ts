/* 市场风向：7 个市场 × 34 个流派的逐年受欢迎程度（0–100）。完整版不简化：年代曲线 + 市场偏好倍率 + 本地乐坛微调 + 预测 */
import type { GenreId } from './types';
import { GENRE_MAP, genreAvailable } from './genres';
import { palateScore, ALL_GENRE_IDS } from './regionspalate';

export type MarketId = 'us' | 'uk' | 'europe' | 'japan' | 'korea' | 'latam' | 'anz';

export const WIND_MARKETS: { id: MarketId; name: string; flag: string; note: string }[] = [
  { id: 'us', name: '美国', flag: '🇺🇸', note: '潮流策源地：摇滚、嘻哈/R&B、乡村、流行轮番主导；00s R&B 与嘻哈鼎盛，10s 流媒体与乡村回流，20s 拉丁/雷鬼与乡村持续走强。' },
  { id: 'uk', name: '英国', flag: '🇬🇧', note: '摇滚、合成器流行、朋克与电子舞曲的天堂；英伦摇滚与俱乐部文化让本地流派周期格外鲜明。' },
  { id: 'europe', name: '欧洲大陆', flag: '🇪🇺', note: '电子舞曲、迪斯科与合成器流行的主场，金属与爵士有稳定受众；乡村与嘻哈相对弱势。' },
  { id: 'japan', name: '日本', flag: '🇯🇵', note: '流行、摇滚、合成器流行与爵士/金属长期坚挺；嘻哈/乡村较难，实体文化与偶像/乐队并行。' },
  { id: 'korea', name: '韩国', flag: '🇰🇷', note: '2010 年代后流行、嘻哈、R&B 与电子舞曲全面走强，摇滚/乡村较弱；回归季与偶像文化主导。' },
  { id: 'latam', name: '拉丁美洲', flag: '🌎', note: '拉丁与雷鬼的绝对主场（可达到其他市场的 1.5–1.9 倍热度），摇滚/嘻哈有市场，乡村几乎无人问津。' },
  { id: 'anz', name: '澳新', flag: '🌏', note: '口味接近英美主流：摇滚、乡村、流行、EDM 吃香，独立与合成器流行稳定。' },
];

// r55：palateScore 已按年份整表缓存（数值下标），这里直接复用，不再维护独立字符串键缓存
export function marketWindScore(market: MarketId, genre: GenreId, year: number): number {
  return palateScore(market, genre, year);
}

export function marketWindTrend(market: MarketId, genre: GenreId, year: number): { delta: number; dir: 'up' | 'down' | 'flat' } {
  const cur = marketWindScore(market, genre, year);
  const prev = marketWindScore(market, genre, year - 1);
  const delta = cur - prev;
  return { delta, dir: delta >= 1 ? 'up' : delta <= -1 ? 'down' : 'flat' };
}

export interface MarketWindRow {
  genre: GenreId;
  score: number;
  prevScore: number;
  delta: number;
  dir: 'up' | 'down' | 'flat';
  next1: number;
  next3: number;
}

/** 某市场某年的完整流派风向表（按分数降序） */
export function marketWindTable(market: MarketId, year: number): MarketWindRow[] {
  const genres = ALL_GENRE_IDS.filter((g) => !GENRE_MAP[g]?.parentOnly && genreAvailable(g, year));
  return genres.map((genre) => {
    const score = marketWindScore(market, genre, year);
    const prevScore = marketWindScore(market, genre, year - 1);
    const delta = score - prevScore;
    return {
      genre, score, prevScore, delta,
      dir: delta >= 1 ? 'up' : delta <= -1 ? 'down' : 'flat',
      next1: marketWindScore(market, genre, year + 1),
      next3: marketWindScore(market, genre, year + 3),
    } as MarketWindRow;
  }).sort((a, b) => b.score - a.score);
}

export function marketWindTop(market: MarketId, year: number, n = 5): MarketWindRow[] {
  return marketWindTable(market, year).slice(0, n);
}

/** 某流派在给定目标市场组合中的平均风向（用于企划/发行目标市场评估） */
export function marketWindAverage(genre: GenreId, markets: MarketId[], year: number): number {
  if (!markets.length) return marketWindScore('us', genre, year);
  return Math.round(markets.reduce((t, m) => t + marketWindScore(m, genre, year), 0) / markets.length);
}
