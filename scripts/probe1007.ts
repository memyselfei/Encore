/* r100.7 探针：分年代看 单曲榜纵深（等效销量口径）/ 强度分布 / 在榜周数 + 专辑纵深 */
import { newGame, advanceWeek } from '../src/game/sim';
import { refsFor } from '../src/game/eras';

const years = [1995, 2008, 2020];
const sRanks = [1, 2, 5, 10, 25, 50, 75, 100];
const aRanks = [1, 10, 50, 200];
const WEEKS = 50;

const avg = (a: number[]) => (a.length ? a.reduce((x, v) => x + v, 0) / a.length : 0);
const med = (a: number[]) => { if (!a.length) return 0; const s = [...a].sort((x, v) => x - v); return s[Math.floor(s.length / 2)]; };
const q = (a: number[], p: number) => { if (!a.length) return 0; const s = [...a].sort((x, v) => x - v); return s[Math.min(s.length - 1, Math.floor(s.length * p))]; };
const k = (v: number) => v >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : v >= 1000 ? (v / 1000).toFixed(0) + 'k' : v.toFixed(0);
const U = (m: any) => (m?.equivalentUnits ?? m?.units ?? 0);

for (const y of years) {
  const d = newGame({ companyName: 'probe', color: '#333', logo: 0, startYear: Math.min(2020, y), difficulty: 'normal', seed: 777 });
  const su: Record<number, number[]> = {}; for (const r of sRanks) su[r] = [];
  const au: Record<number, number[]> = {}; for (const r of aRanks) au[r] = [];
  const sWeeks: number[] = [];
  for (let w = 0; w < WEEKS; w++) {
    advanceWeek(d);
    const srows: any[] = (d.charts as any)?.lastSingles ?? [];
    const arows: any[] = (d.charts as any)?.lastAlbums ?? [];
    if (w < 8) continue;
    for (const r of sRanks) { const row = srows[r - 1]; if (row) su[r].push(U(row.metrics) || row.points || 0); }
    for (const r of aRanks) { const row = arows[r - 1]; if (row) au[r].push(U(row.metrics) || row.points || 0); }
    for (const row of srows) sWeeks.push(row.weeks ?? 0);
  }
  const refs = refsFor(y);
  const line = (a: Record<number, number[]>, ranks: number[]) => ranks.map((r) => `#${r} ${k(avg(a[r]))}(${(avg(a[r]) / Math.max(1, avg(a[1]))).toFixed(2)})`).join(' ');
  console.log(`\n[${y}] refSales=${k(refs.sales)} refAlbum=${k(refs.album)}`);
  console.log(`  单曲: ${line(su, sRanks)}`);
  console.log(`        #1 中位 ${k(med(su[1]))} / ref=${(med(su[1]) / refs.sales).toFixed(2)} / max ${k(Math.max(...su[1]))}`);
  console.log(`        在榜周数 中位=${med(sWeeks)} p75=${q(sWeeks, 0.75)} p90=${q(sWeeks, 0.9)} max=${Math.max(...sWeeks)} ≥20周占比=${(sWeeks.filter((v) => v >= 20).length / Math.max(1, sWeeks.length) * 100).toFixed(1)}%`);
  console.log(`  专辑: ${line(au, aRanks)}`);
}
console.log('\nDONE');