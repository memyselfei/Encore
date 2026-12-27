/* r1022 全年代巡检：1958–2026 每一年 —— 流派选项完整 + 对手单曲/专辑榜头部的点数、销量、电台量级（3 种子中位） */
import { newGame, advanceWeek } from '../src/game/sim';
import { refPointScale, refsFor } from '../src/game/eras';
import { availableGenres, GENRE_MAP, defaultSelectableGenre, genreAvailable, pickerGenreGroups } from '../src/game/genres';
import type { GameState } from '../src/game/types';

const med = (a: number[]) => [...a].sort((x, z) => x - z)[Math.floor(a.length / 2)];
const pct = (a: number[], p: number) => [...a].sort((x, z) => x - z)[Math.min(a.length - 1, Math.floor(a.length * p))];
const SEEDS = [777, 1019, 2020, 1022, 2023];
type Sample = { y: number; prs: number[]; srs: number[]; ars: number[]; albs: number[]; caps: number[]; badG: number[] };
const samples = new Map<number, Sample>();
const get = (y: number) => { let s = samples.get(y); if (!s) { s = { y, prs: [], srs: [], ars: [], albs: [], caps: [], badG: [] }; samples.set(y, s); } return s; };
function record(s: GameState) {
  const cy = s.date.year, refs = refsFor(cy), x = get(cy);
  const activeArtists = new Set([...s.rivals.activeSingles, ...s.rivals.activeAlbums].map((r) => r.artistId));
  x.badG.push([...activeArtists].filter((id) => { const a = s.rivals.artists.find((z) => z.id === id); return !a || !GENRE_MAP[a.genre] || GENRE_MAP[a.genre].parentOnly || !genreAvailable(a.genre, cy); }).length);
  const top = s.charts.lastSingles[0];
  x.prs.push(top ? top.points / refPointScale(cy) : 0);
  x.srs.push(top ? (top.metrics?.units ?? 0) / refs.sales : 0);
  x.ars.push(top ? (top.metrics?.airplay ?? 0) / refs.airplay : 0);
  x.caps.push((top?.metrics?.airplay ?? 0) / refs.airplay);
  const ta = s.charts.lastAlbums[0];
  x.albs.push(ta ? (ta.metrics?.units ?? 0) / refs.album : 0);
}
// 1958–2020：每年独立开局 30 周
for (let y = 1958; y <= 2020; y++) {
  for (const seed of SEEDS) {
    const s = newGame({ companyName: 'probe1022', color: '#333', logo: 0, startYear: y, difficulty: 'normal', seed });
    for (let i = 0; i < 30; i++) advanceWeek(s);
    if (s.date.year !== y) { /* 跨年由下一年的记录覆盖；不在这里记 */ } else record(s);
  }
}
// 2021–2026：newGame 起始年上限 2020，从 2020 连续跑到各年再采样（每种子同一条时间线）
for (const seed of SEEDS) {
  const s = newGame({ companyName: 'probe1022', color: '#333', logo: 0, startYear: 2020, difficulty: 'normal', seed });
  let target = 2021;
  for (let w = 0; w < 52 * 6 + 30; w++) {
    advanceWeek(s);
    if (s.date.year === target && s.date.week === 31) { record(s); target++; }
  }
}
let bad = 0, badRows: string[] = [], allRows: string[] = [];
const ratios: number[] = [], salesRatios: number[] = [], airRatios: number[] = [], albumRatios: number[] = [], capWorst: number[] = [];
for (let y = 1958; y <= 2026; y++) {
  const x = samples.get(y);
  if (!x || !x.prs.length) { bad++; badRows.push(`BAD ${y} 无采样`); continue; }
  const av = availableGenres(y);
  const parentOk = av.every((g) => !g.parentOnly);
  const defOk = ['pop', 'rock', 'rnb', 'country'].every((p) => { const g = defaultSelectableGenre(p as any, y); return !!GENRE_MAP[g] && !GENRE_MAP[g].parentOnly && genreAvailable(g, y); });
  const groupsNonEmpty = pickerGenreGroups(y).length >= 1;
  const pr = med(x.prs), sr = med(x.srs), ar = med(x.ars), alb = med(x.albs), badG = x.badG.reduce((a, b) => a + b, 0);
  ratios.push(pr); salesRatios.push(sr); airRatios.push(ar); albumRatios.push(alb); capWorst.push(Math.max(...x.caps));
  // 定点巡检阈值：1958–2026 每一年都必须无结构错误；点数 / 电台 / 销量不能整年塌掉或虚高。
  // 单一年度的单曲榜头部受「当年最强一张单曲」随机抽样影响，5 种子中位允许 ±40% 波动；
  // 销量是纯销口径，流媒体时代参考值低、比例波动更大（0.20× 以上即视为未塌），但任何年份不得超过参考 1.2×（实体不夸张）。
  const flag = !av.length || !parentOk || !defOk || !groupsNonEmpty || x.prs.length < 5
    || pr < 0.60 || pr > 1.40 || sr > 1.20 || sr < (y >= 2006 ? 0.20 : 0.35) || ar < 0.60 || ar > 1.10 || alb < 0.25 || alb > 1.35;
  if (flag) bad++;
  const row = `${flag ? 'BAD' : 'OK '} ${y} avail=${av.length} pts=${pr.toFixed(2)}[${x.prs.map((v) => v.toFixed(2)).join(',')}] sales=${sr.toFixed(2)}[${x.srs.map((v) => v.toFixed(2)).join(',')}] radio=${ar.toFixed(2)}[${x.ars.map((v) => v.toFixed(2)).join(',')}] album=${alb.toFixed(2)} cf=${Math.max(...x.caps).toFixed(2)} badG=${badG}`;
  allRows.push(row); if (flag) badRows.push(row);
}
for (const d of badRows) console.log(d);
const avg = (a: number[]) => a.reduce((x, z) => x + z, 0) / Math.max(1, a.length);
const range = (a: number[]) => `min=${pct(a, 0).toFixed(2)} p10=${pct(a, 0.1).toFixed(2)} med=${pct(a, 0.5).toFixed(2)} p90=${pct(a, 0.9).toFixed(2)} max=${pct(a, 1).toFixed(2)}`;
console.log(`\nYEARS 1958-2026: ${69 - bad}/69 clean`);
console.log(`points: avg=${avg(ratios).toFixed(2)} ${range(ratios)}`);
console.log(`sales : avg=${avg(salesRatios).toFixed(2)} ${range(salesRatios)}`);
console.log(`radio : avg=${avg(airRatios).toFixed(2)} ${range(airRatios)}`);
console.log(`album : avg=${avg(albumRatios).toFixed(2)} ${range(albumRatios)}`);
console.log(`cap   : max=${Math.max(...capWorst).toFixed(3)}`);
if (process.argv[2] === '--all') console.log(allRows.join('\n'));
process.exit(bad === 0 ? 0 : 1);