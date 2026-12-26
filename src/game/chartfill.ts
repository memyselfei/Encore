/* 榜单补满：Hot 100 必有 100 首歌、Billboard 200 必有 200 张专辑。
 * 当真实候选（玩家 + 对手厂牌在榜作品）不足时，用稳定的虚构歌手/歌曲/专辑池补齐低位（第 N 名到最后一名），
 * 分数低于真实上榜作品末尾并逐位递减；虚构条目同样进入周榜归档、年榜实时累计与历史总榜、保存各自的名次序列（r89），
 * 并同样受 Billboard Recurrent 出榜规则约束（满 20 周且低于阈值 / 2015+ 52 周 / 2025+ 四档），但不参与真实厂牌/艺人结算。
 */
import type { ChartRow, CoverArt, GameState, GenreId } from './types';
import { makeRng } from './rng';
import { genBandName, genPersonName, genSongTitle } from './names';
import { refPointScale, refsFor } from './eras';
import { genreAvailable } from './genres';

interface FillerItem { id: string; title: string; artist: string; labelName: string; genre: GenreId; cover: CoverArt }

const FILLER_LABELS = ['Cobalt Records', 'Halcyon Music', 'Aurora Sound', 'Bluebird Records', 'Northstar Entertainment', 'Empire Sound', 'Sunset Records', 'Atlas Music', 'Riverside Tapes', 'Mercury Lane', 'Liberty Groove', 'Copperline Music'];
const FILLER_GENRES: GenreId[] = ['pop', 'rock', 'rnb', 'hiphop', 'country', 'folk', 'soul', 'funk', 'disco', 'punk', 'metal', 'edm', 'synthpop', 'grunge', 'reggae', 'latin', 'jazz', 'blues', 'gospel', 'classical', 'swing', 'rockabilly', 'altrock', 'indie', 'emo', 'bluegrass', 'americana', 'smoothjazz', 'house', 'kpop', 'jpop', 'reggaeton', 'citypop', 'trap'];

function buildPool(seed: number, kind: 'single' | 'album', count: number): FillerItem[] {
  const rng = makeRng(seed);
  const used = new Set<string>();
  const out: FillerItem[] = [];
  for (let i = 0; i < count; i++) {
    const zh = rng.chance(0.28);
    const lang = zh ? 'zh' : 'en';
    const genre = rng.pick(FILLER_GENRES);
    const artist = rng.chance(0.45) ? genBandName(rng, lang) : genPersonName(rng, lang, 'any');
    let title = genSongTitle(rng, { used, lang, genre });
    if (kind === 'album') title = `${title}${rng.pick(['', '', ' (Deluxe)', ' — The Album', ' LP'])}`;
    const cover: CoverArt = { palette: rng.int(0, 15), pattern: rng.int(0, 11), font: rng.int(0, 3), shape: rng.int(0, 3) };
    out.push({ id: `fl_${kind === 'single' ? 's' : 'a'}_${i}`, title, artist, labelName: rng.pick(FILLER_LABELS), genre, cover });
  }
  return out;
}

let poolSingles: FillerItem[] | null = null;
let poolAlbums: FillerItem[] | null = null;

function hash01(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

/** r89：补位虚构条目也按 Billboard Recurrent 规则退出榜单（与 charts.ts 的 recurrentRuleFor(year, week) 周次级口径一致） */
function fillerRecurrentBlocked(year: number, week: number, weeksNow: number, pos: number): boolean {
  if (year < 1991 || (year === 1991 && week < 48)) return false;
  if (year === 1991) return weeksNow >= 20 && pos > 20;
  if (year === 1992 && week < 14) return weeksNow >= 20 && pos > 40;
  if (year < 2015 || (year === 2015 && week < 49)) return weeksNow >= 20 && pos > 50;
  if (year < 2025 || (year === 2025 && week < 45)) return (weeksNow >= 20 && pos > 50) || (weeksNow >= 52 && pos > 25);
  return (weeksNow >= 20 && pos > 50) || (weeksNow >= 26 && pos > 25) || (weeksNow >= 52 && pos > 10) || (weeksNow >= 78 && pos > 5);
}

/** 把榜单补满到 totalRows 行（单曲 100 / 专辑 200），返回新数组。r89：补位条目同样保存各自名次序列（charts.fillRuns）并套用 Recurrent 规则 */
export function fillChartRows(s: GameState, realRows: ChartRow[], kind: 'single' | 'album', totalRows: number, prevRows: ChartRow[]): ChartRow[] {
  if (realRows.length >= totalRows) return realRows;
  const pool = kind === 'single' ? (poolSingles ??= buildPool(91001, 'single', 360)) : (poolAlbums ??= buildPool(92002, 'album', 460));
  const prev = new Map<string, ChartRow>();
  for (const r of prevRows ?? []) prev.set(r.id, r);
  const fillRuns = (s.charts.fillRuns ??= {});
  const used = new Set(realRows.map((r) => r.id));
  const need = totalRows - realRows.length;
  const absWeek = s.date.absWeek;
  // 每周平移 7 位（池子远大于榜位）：大部分虚构条目连续在榜，少量每周进出，形成自然的低位换血
  const offset = (((absWeek * 7 + (kind === 'album' ? 61 : 0)) % pool.length) + pool.length) % pool.length;
  // r100.3：单曲补位地板与参考点数同用百点制（旧 400 分 → 约 3 分）；专辑仍按消费量张数（旧地板 400 张）
  const lastRealPts = realRows.length ? realRows[realRows.length - 1].points
    : kind === 'album' ? Math.max(400, refsFor(s.date.year).album * 0.22) : Math.max(3, refPointScale(s.date.year) * 0.22);
  let prevPts = Math.max(2, lastRealPts * 0.86);
  const out = realRows.slice();
  let pos = out.length + 1;
  let scanned = 0;
  for (let k = 0; k < need; k++) {
    let item: FillerItem | undefined;
    let weeks = 1, peak = pos, lastPos: number | null = null;
    while (scanned < pool.length) {
      const cand = pool[(offset + scanned) % pool.length];
      scanned++;
      if (used.has(cand.id) || !genreAvailable(cand.genre, s.date.year)) continue;
      const run = fillRuns[cand.id] ?? [];
      const weeksNow = run.length + 1;
      // r89：虚构条目也遵守各年代 Recurrent 规则（满 N 周且低于阈值后不再继续在榜）
      if (fillerRecurrentBlocked(s.date.year, s.date.week, weeksNow, pos)) continue;
      item = cand;
      weeks = weeksNow;
      peak = run.length ? Math.min(...run.map((x) => x.pos), pos) : pos;
      lastPos = run.length && run[run.length - 1].absWeek === absWeek - 1 ? run[run.length - 1].pos : null;
      break;
    }
    if (!item) break; // 池子耗尽（正常不会发生）
    used.add(item.id);
    const h = hash01(`${item.id}:${absWeek}`);
    let pts = prevPts * (0.952 - h * 0.04);
    pts = Math.min(pts, prevPts * 0.985);
    pts = Math.max(pts, 1 + (totalRows - pos) * 0.05);
    prevPts = pts;
    const pointsRound = Math.round(pts * 10) / 10;
    const run = (fillRuns[item.id] ??= []);
    run.push({ absWeek, pos, points: pointsRound });
    if (run.length > 120) run.shift();
    void prev;
    out.push({
      pos, id: item.id, title: item.title, artist: item.artist, labelId: 'FILLER', labelName: item.labelName, genre: item.genre,
      isPlayer: false, points: pointsRound, lastPos, peak, weeks, cover: item.cover,
    });
    pos++;
  }
  return out;
}
