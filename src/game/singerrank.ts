/* r1020：歌手人气销量综合排名榜（旗下 / 对手 / 本地乐坛）+ 大牌发片预警日期表。
 * 口径：综合分 = 0.55 × 人气分 + 0.45 × 销量分（均 0–100）。
 *  - 人气分：当下号召力（旗下 = 知名度/粉丝盘/话题度 + 本周榜分；对手 = 档位 × 衰老系数 + 冠军积累 + 本周榜分；本地 = 热度 + 档位）
 *  - 销量分：生涯累计销量折「冠军周等效周数」（单位 ÷ 当年 #1 周销量参考），再按对数曲线折算 0–100
 * 所有歌手的「过气 / 回春 / 新人」状态都由同一套衰老曲线（artistAgingAnnualRate + 回春）决定。 */
import type { AllTimeEntry, Artist, GameState, GenreId, RivalArtist } from './types';
import { clamp } from './rng';
import { refsFor, refPointScale } from './eras';
import { rivalArtistVeteranFactor } from './rivals';
import { statusOf } from './status';
import { localArtistsOf, localTopTarget, type LocalArtist, type SceneMarketId } from './localscene';
import { releaseDateInfo, defaultReleaseWeekday } from './releases';

export type SingerSource = 'player' | 'rival' | 'local';

export interface SingerRow {
  id: string;
  name: string;
  source: SingerSource;
  sourceLabel: string; // 厂牌名 / 本地市场
  marketLabel?: string;
  genreLabel: string;
  debutYear: number;
  careerYears: number;
  statusLabel: string;
  statusIcon: string;
  statusTone: 'hot' | 'good' | 'mid' | 'bad' | 'muted';
  popularity: number; // 0–100
  sales: number; // 0–100
  power: number; // 0–100 综合
  eqWeeks: number; // 生涯销量 ≈ 冠军周等效周数
  worksCount: number;
  no1: number; // 冠军作品/冠军周
  thisWeek: number; // 本周榜分 / 本地热度
  note: string;
  former?: boolean;
}

const MARKET_LABEL: Record<SceneMarketId, string> = { us: '美国', uk: '英国', europe: '欧洲大陆', japan: '日本', korea: '韩国', latam: '拉美', anz: '澳新' };
const GENRE_CN: Partial<Record<GenreId, string>> = {
  pop: '流行', rock: '摇滚', rnb: 'R&B', hiphop: '嘻哈', country: '乡村', folk: '民谣', jazz: '爵士', soul: '灵魂', disco: '迪斯科', funk: '放克',
  punk: '朋克', metal: '金属', edm: '电子', synthpop: '合成器流行', grunge: '垃圾摇滚', reggae: '雷鬼', latin: '拉丁', blues: '蓝调', gospel: '福音',
  classical: '古典', swing: '摇摆', rockabilly: '山地摇滚', altrock: '另类摇滚', indie: '独立', emo: '情绪摇滚', bluegrass: '蓝草', americana: '美式',
  smoothjazz: '平滑爵士', house: '浩室', kpop: 'K-Pop', jpop: 'J-Pop', reggaeton: '雷鬼顿', citypop: 'City Pop', trap: 'Trap',
};

/** 生涯销量 → 销量分（0–100） */
function salesScoreFromEq(eq: number): number {
  if (!(eq > 0)) return 0;
  return clamp(100 * Math.pow(Math.log10(1 + eq) / Math.log10(1 + 80), 2.4), 0, 100);
}

function weeklyPointsMap(s: GameState): Map<string, number> {
  const map = new Map<string, number>();
  for (const rows of [s.charts?.lastSingles ?? [], s.charts?.lastAlbums ?? []]) {
    for (const r of rows) {
      if (!r.artistId) continue;
      map.set(r.artistId, (map.get(r.artistId) ?? 0) + (r.points ?? 0));
    }
  }
  return map;
}

function chartBoost(weekly: number, year: number): number {
  if (!(weekly > 0)) return 0;
  const ref = Math.max(1, refPointScale(year));
  return clamp(6 * Math.log10(1 + weekly / ref), 0, 6);
}

function playerRow(s: GameState, a: Artist, weekly: number, former: boolean): SingerRow {
  const year = s.date.year;
  const fans = a.fans ?? 0;
  const fanScore = clamp((100 * Math.log10(1 + fans)) / 7.0, 0, 100);
  let pop = clamp(0.42 * (a.fame ?? 0) + 0.30 * fanScore + 0.28 * (a.buzz ?? 0) + chartBoost(weekly, year), 0, 100);
  if (former) pop *= 0.45;
  const units = a.history?.totalUnits ?? 0;
  const eq = units / Math.max(1, refsFor(year).sales);
  const sales = salesScoreFromEq(eq);
  const st = statusOf(a);
  const works = s.releases.filter((r) => r.artistId === a.id);
  const no1 = (a.history?.no1Singles ?? 0) + (works.reduce((t, r) => t + (r.kind === 'album' && r.category !== 'dvd' && r.peakAlbum === 1 ? 1 : 0), 0));
  const debutYear = a.joinedYear ?? year;
  const stTone: SingerRow['statusTone'] = former ? 'muted' : (st.id === 'past' ? 'bad' : st.id === 'superstar' || st.id === 'icon' || st.id === 'legend' || st.id === 'breakout' ? 'hot' : st.id === 'unknown' ? 'mid' : 'good');
  return {
    id: a.id, name: a.name, source: 'player', sourceLabel: former ? `${s.label.name} · 已离队` : s.label.name,
    genreLabel: GENRE_CN[a.genre as GenreId] ?? '流行', debutYear, careerYears: Math.max(0, year - debutYear),
    statusLabel: former ? '已离队' : st.label, statusIcon: former ? '🚪' : st.icon, statusTone: stTone,
    popularity: Math.round(pop), sales: Math.round(sales), power: Math.round(clamp(pop * 0.55 + sales * 0.45, 0, 100)),
    eqWeeks: eq, worksCount: works.length, no1, thisWeek: Math.round(weekly),
    note: former ? '已离开厂牌，作品仍在为公司带来长尾收入。' : st.desc,
    former,
  };
}

const RIVAL_TIER_CN = ['独立新人', '新星', '一线', '巨星'] as const;

function rivalStatus(a: RivalArtist, year: number): { label: string; icon: string; tone: SingerRow['statusTone']; vit: number } {
  const yrs = year - (a.debutYear ?? year);
  const rawVit = clamp(rivalArtistVeteranFactor(a, year), 0.12, 1);
  const comeback = (a.resurgenceUntilYear ?? -1) >= year;
  const vit = comeback ? Math.max(rawVit, 0.7) : rawVit;
  if (comeback && yrs >= 10) return { label: '老来俏 · 回春', icon: '🌱', tone: 'hot', vit };
  if (yrs <= 2) return { label: '新人', icon: '✨', tone: 'good', vit };
  if (vit >= 0.85) return { label: a.tier >= 2 ? '当红顶流' : '当红', icon: '🔥', tone: 'hot', vit };
  if (vit >= 0.55) return { label: '在役', icon: '🎤', tone: 'good', vit };
  if (vit >= 0.3) return { label: '走下坡', icon: '📉', tone: 'mid', vit };
  return { label: '过气', icon: '🥀', tone: 'bad', vit };
}

function rivalRow(s: GameState, a: RivalArtist, weekly: number, labelShort: string): SingerRow {
  const year = s.date.year;
  const st = rivalStatus(a, year);
  const tierBase = [24, 44, 66, 88][a.tier] ?? 30;
  const hitsBonus = Math.min(12, (a.hits ?? 0) * 0.8);
  const pop = clamp(tierBase * (0.35 + 0.65 * st.vit) + hitsBonus + chartBoost(weekly, year), 4, 100);
  const refPt = Math.max(1, refPointScale(year));
  const refSales = Math.max(1, refsFor(year).sales);
  const eq = (a.careerPoints ?? 0) / refPt + (a.careerAlbumPoints ?? 0) / refSales;
  const sales = salesScoreFromEq(eq);
  const worksN = (a.works?.length ?? 0) + s.rivals.activeSingles.filter((r) => r.artistId === a.id).length + s.rivals.activeAlbums.filter((r) => r.artistId === a.id).length;
  return {
    id: a.id, name: a.name, source: 'rival', sourceLabel: labelShort,
    genreLabel: GENRE_CN[a.genre] ?? '流行', debutYear: a.debutYear ?? year, careerYears: Math.max(0, year - (a.debutYear ?? year)),
    statusLabel: st.label, statusIcon: st.icon, statusTone: st.tone,
    popularity: Math.round(pop), sales: Math.round(sales), power: Math.round(clamp(pop * 0.55 + sales * 0.45, 0, 100)),
    eqWeeks: eq, worksCount: worksN, no1: a.careerNo1Weeks ?? 0, thisWeek: Math.round(weekly),
    note: `${RIVAL_TIER_CN[a.tier] ?? '歌手'} · 号召力 ${(st.vit * 100).toFixed(0)}%${a.prodigy ? ' · 紫微星' : ''}`,
  };
}

function localStatus(a: LocalArtist, year: number, heat: number): { label: string; icon: string; tone: SingerRow['statusTone'] } {
  const yrs = year - (a.debutYear ?? year);
  if (!a.active) return { label: '已退隐', icon: '🍂', tone: 'muted' };
  if (yrs <= 2) return { label: '新人', icon: '✨', tone: 'good' };
  if (heat >= 72) return { label: '当红', icon: '🔥', tone: 'hot' };
  if (heat >= 42) return { label: '在役', icon: '🎤', tone: 'good' };
  if (heat >= 22) return { label: '走下坡', icon: '📉', tone: 'mid' };
  return { label: '过气', icon: '🥀', tone: 'bad' };
}

function localRow(s: GameState, a: LocalArtist): SingerRow {
  const year = s.date.year;
  const st = localStatus(a, year, a.heat);
  const tierBase = [24, 44, 66, 88][a.tier] ?? 30;
  const pop = clamp(a.active ? 0.8 * a.heat + 0.2 * tierBase : 0.35 * a.heat, 3, 100);
  const eq = (a.careerUnits ?? 0) / Math.max(1, localTopTarget(a.market, 'single', year));
  const sales = salesScoreFromEq(eq);
  return {
    id: a.id, name: a.name, source: 'local', sourceLabel: `${MARKET_LABEL[a.market]} · ${a.label}`,
    marketLabel: MARKET_LABEL[a.market], genreLabel: GENRE_CN[a.genre] ?? '流行', debutYear: a.debutYear ?? year,
    careerYears: Math.max(0, year - (a.debutYear ?? year)),
    statusLabel: st.label, statusIcon: st.icon, statusTone: st.tone,
    popularity: Math.round(pop), sales: Math.round(sales), power: Math.round(clamp(pop * 0.55 + sales * 0.45, 0, 100)),
    eqWeeks: eq, worksCount: a.releases.length, no1: 0, thisWeek: Math.round(a.heat), note: `${a.label} · 本地热度 ${Math.round(a.heat)}`,
  };
}

export type SingerFilter = 'all' | 'player' | 'rival' | 'local';

export interface SingerRankingOptions { source?: SingerFilter; market?: SceneMarketId | 'all'; q?: string; limit?: number }

/** 全乐坛歌手人气销量综合排名（已按综合分降序、带名次） */
export function singerPowerRanking(s: GameState, opts: SingerRankingOptions = {}): SingerRow[] {
  const weekly = weeklyPointsMap(s);
  const labelShort = new Map((s.rivals.labels ?? []).map((l) => [l.id, l.short]));
  const rows: SingerRow[] = [];
  const src = opts.source ?? 'all';
  if (src === 'all' || src === 'player') {
    for (const a of s.artists) rows.push(playerRow(s, a, weekly.get(a.id) ?? 0, false));
    for (const a of s.alumni ?? []) rows.push(playerRow(s, a, weekly.get(a.id) ?? 0, true));
  }
  if (src === 'all' || src === 'rival') {
    for (const a of s.rivals.artists) rows.push(rivalRow(s, a, weekly.get(a.id) ?? 0, labelShort.get(a.labelId) ?? '对手厂牌'));
  }
  if (src === 'all' || src === 'local') {
    const markets: SceneMarketId[] = ['us', 'uk', 'europe', 'japan'];
    for (const m of markets) {
      if (opts.market && opts.market !== 'all' && opts.market !== m) continue;
      for (const a of localArtistsOf(s, m)) rows.push(localRow(s, a));
    }
  }
  const q = (opts.q ?? '').trim().toLowerCase();
  let out = q ? rows.filter((r) => r.name.toLowerCase().includes(q) || r.sourceLabel.toLowerCase().includes(q)) : rows;
  out.sort((a, b) => b.power - a.power || b.sales - a.sales || b.popularity - a.popularity);
  if (opts.limit && out.length > opts.limit) out = out.slice(0, opts.limit);
  return out;
}

/* ------------------------------- 历代作品 & 荣誉 ------------------------------- */

export interface SingerWork {
  id: string;
  title: string;
  kind: 'single' | 'album';
  kindLabel: string;
  year: number;
  peak: number | null;
  weeks: number;
  no1: number;
  units?: number;
  points?: number;
  allTimeRank?: number; // 仅历史总榜前 100 才有值
}

export interface SingerHonor { title: string; rank: number; totalPoints: number; weeksAtNo1: number; peak: number; year: number }

export interface SingerDetailData {
  row: SingerRow;
  works: SingerWork[];
  honors: SingerHonor[]; // 只列进入历史总榜前 100 的作品
  allTimeTotal: number; // 历史总榜条目总数（展示「第 N 名 / 共 M 首」）
}

/** 历史总榜前 100（按年代系数加权总分降序） */
export function allTimeTop100(s: GameState): { rank: number; e: AllTimeEntry }[] {
  const arr = Object.values(s.allTimeSingles ?? {});
  arr.sort((a, b) => b.totalPoints - a.totalPoints);
  return arr.slice(0, 100).map((e, i) => ({ rank: i + 1, e }));
}

/** 某作品的历史总榜名次（只返回前 100 名以内，否则 undefined） */
export function allTimeRankOf(s: GameState, releaseId: string): number | undefined {
  const e = s.allTimeSingles?.[releaseId];
  if (!e) return undefined;
  let ahead = 0;
  for (const k in s.allTimeSingles) {
    if (k === releaseId) continue;
    const o = s.allTimeSingles[k];
    if (o.totalPoints > e.totalPoints || (o.totalPoints === e.totalPoints && k < releaseId)) ahead++;
  }
  const rank = ahead + 1;
  return rank <= 100 ? rank : undefined;
}

export function singerDetail(s: GameState, source: SingerSource, id: string): SingerDetailData | null {
  const rank = singerPowerRanking(s, { source: source === 'player' ? 'player' : source === 'rival' ? 'rival' : 'local' });
  const row = rank.find((r) => r.id === id);
  if (!row) return null;
  const top100 = allTimeTop100(s);
  const topMap = new Map(top100.map((t) => [t.e.id, t.rank]));
  const honors: SingerHonor[] = top100
    .filter((t) => t.e.artistId === id)
    .map((t) => ({ title: t.e.title, rank: t.rank, totalPoints: t.e.totalPoints, weeksAtNo1: t.e.weeksAtNo1, peak: t.e.peak, year: t.e.firstYear }));
  const works: SingerWork[] = [];
  if (source === 'player') {
    const all = [...s.artists, ...(s.alumni ?? [])];
    const a = all.find((x) => x.id === id);
    for (const r of s.releases) {
      if (r.artistId !== id) continue;
      const isAlbum = r.kind === 'album';
      const dvd = r.category === 'dvd';
      works.push({
        id: r.id, title: r.title, kind: isAlbum ? 'album' : 'single', kindLabel: dvd ? '影像' : isAlbum ? '专辑' : '单曲',
        year: r.releaseYear, peak: isAlbum ? r.peakAlbum : r.peakSingle, weeks: r.weeksOnChart, no1: r.weeksAtNo1,
        units: r.totalUnits, points: r.totalPoints, allTimeRank: topMap.get(r.id),
      });
    }
    void a;
  } else if (source === 'rival') {
    const a = s.rivals.artists.find((x) => x.id === id);
    if (!a) return null;
    const seen = new Set<string>();
    for (const w of a.works ?? []) {
      if (seen.has(w.id)) continue; seen.add(w.id);
      works.push({ id: w.id, title: w.title, kind: w.kind, kindLabel: w.kind === 'single' ? '单曲' : '专辑', year: w.year, peak: w.peak, weeks: w.weeks, no1: w.no1Weeks, points: w.points, allTimeRank: topMap.get(w.id) });
    }
    for (const r of [...s.rivals.activeSingles, ...s.rivals.activeAlbums]) {
      if (r.artistId !== id || seen.has(r.id)) continue;
      seen.add(r.id);
      works.push({ id: r.id, title: r.title, kind: r.kind, kindLabel: r.kind === 'single' ? '单曲' : '专辑', year: r.releaseYear, peak: r.peak, weeks: r.weeksOnChart, no1: r.weeksAtNo1, points: Math.round(r.totalPoints), allTimeRank: topMap.get(r.id) });
    }
  } else {
    const m = id.split('_')[1] as SceneMarketId;
    const a = localArtistsOf(s, m).find((x) => x.id === id);
    if (!a) return null;
    for (const r of a.releases) {
      works.push({
        id: r.id, title: r.title, kind: r.kind === 'single' ? 'single' : 'album', kindLabel: r.kind === 'single' ? '单曲' : r.kind === 'dvd' ? '影像' : '专辑',
        year: r.year, peak: null, weeks: 0, no1: 0,
      });
    }
  }
  works.sort((a, b) => b.year - a.year || (a.peak ?? 999) - (b.peak ?? 999));
  return { row, works, honors, allTimeTotal: Object.keys(s.allTimeSingles ?? {}).length };
}

/* ------------------------------- 大牌发片预警（日期表） ------------------------------- */

export interface ReleaseCalendarRow {
  absWeek: number;
  iso: string;
  weekdayLabel: string;
  weeksAway: number;
  kind: 'single' | 'album';
  artist: string;
  label: string;
  title: string;
  source: 'rival' | 'player';
  starTier: number; // 0–3（3 = 顶流）
  hype: number; // 期待度 0–100
  note: string;
}

/** 大牌发片预警日期表：对手已官宣的未来发片（3–10 周）+ 旗下已定档待发作品；跨表标出同周撞档 */
export function releaseCalendar(s: GameState): ReleaseCalendarRow[] {
  const absWeek = s.date.absWeek;
  const rows: ReleaseCalendarRow[] = [];
  const playerWeeks = new Map<number, string>();
  const pending = s.releases.filter((r) => !r.launched);
  for (const r of pending) {
    const w = r.scheduledLaunchAbsWeek ?? r.releaseAbsWeek;
    if (w > absWeek) playerWeeks.set(w, r.title);
  }
  for (const r of pending) {
    const w = r.scheduledLaunchAbsWeek ?? r.releaseAbsWeek;
    if (w <= absWeek) continue;
    const d = releaseDateInfo(s, w, r.releaseWeekday ?? defaultReleaseWeekday(s.date.year));
    rows.push({
      absWeek: w, iso: d.iso, weekdayLabel: d.weekdayLabel, weeksAway: w - absWeek, kind: r.kind, artist: s.artists.find((a) => a.id === r.artistId)?.name ?? '',
      label: s.label.name, title: r.title, source: 'player', starTier: 3, hype: 0,
      note: r.kind === 'album' ? '旗下已定档专辑' : '旗下已定档单曲',
    });
  }
  for (const u of s.rivals.upcoming ?? []) {
    if (u.targetAbsWeek <= absWeek) continue;
    const artist = s.rivals.artists.find((a) => a.id === u.artistId);
    const label = s.rivals.labels.find((l) => l.id === u.labelId);
    if (!artist || !label) continue;
    const d = releaseDateInfo(s, u.targetAbsWeek);
    const collide = playerWeeks.get(u.targetAbsWeek);
    rows.push({
      absWeek: u.targetAbsWeek, iso: d.iso, weekdayLabel: d.weekdayLabel, weeksAway: u.targetAbsWeek - absWeek, kind: u.kind,
      artist: artist.name, label: label.short, title: u.title, source: 'rival', starTier: u.starTier, hype: u.hype,
      note: collide ? `⚠️ 与你旗下的《${collide}》同周撞档` : (u.starTier >= 3 ? '顶流大牌发片' : '一线大牌发片'),
    });
  }
  rows.sort((a, b) => a.absWeek - b.absWeek || (a.source === 'player' ? -1 : 1));
  return rows;
}