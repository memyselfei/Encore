/* r100.6 探针：对手周榜纵深（#1/#2/#5/#10/#25/#50/#100 销量与点数比）+ 在榜周数分布 */
import { newGame, advanceWeek } from '../src/game/sim';

const years = [1964, 1984, 1995, 2002, 2008, 2012, 2020, 2026];
const ranks = [1, 2, 5, 10, 25, 50, 100];

for (const y of years) {
  const d = newGame({ companyName: 'probe', color: '#333', logo: 0, startYear: Math.min(2020, y), difficulty: 'normal', seed: 777 });
  const u: Record<number, number[]> = {}; const p: Record<number, number[]> = {};
  for (const r of ranks) { u[r] = []; p[r] = []; }
  let firsts: number[] = [];
  let longRuns = 0, weeksTotal = 0;
  for (let w = 0; w < 30; w++) {
    advanceWeek(d);
    const rows: any[] = (d.charts as any)?.lastSingles ?? [];
    if (w < 8 || rows.length < 100) continue;
    for (const r of ranks) {
      const row = rows[r - 1];
      if (!row) continue;
      u[r].push(row.metrics?.units ?? 0); p[r].push(row.points ?? 0);
      if (r === 1) firsts.push(row.metrics?.units ?? 0);
    }
    for (const row of rows) { weeksTotal++; if ((row.weeks ?? 0) >= 20) longRuns++; }
  }
  const avg = (a: number[]) => (a.length ? a.reduce((x, v) => x + v, 0) / a.length : 0);
  const med = (a: number[]) => { if (!a.length) return 0; const s = [...a].sort((x, v) => x - v); return s[Math.floor(s.length / 2)]; };
  const pct = (v: number) => `${(v / 1000).toFixed(0)}k`;
  const line = ranks.map((r) => `#${r} ${pct(avg(u[r]))}(${(avg(u[r]) / Math.max(1, avg(u[1]))).toFixed(2)})`).join('  ');
  console.log(`\n[${y}] ${line}`);
  console.log(`    点数比 ${ranks.map((r) => `${r}:${(avg(p[r]) / Math.max(1, avg(p[1]))).toFixed(2)}`).join(' ')} | 首周跨度 ${pct(Math.min(...firsts))}–${pct(Math.max(...firsts))} | ≥20周在榜占比 ${(longRuns / Math.max(1, weeksTotal) * 100).toFixed(1)}%`);
  console.log(`    #1 中位 ${pct(med(u[1]))} / 最大 ${pct(Math.max(...u[1]))} / 各周: ${u[1].map((v) => (v / 1000).toFixed(0)).join(',')}`);
}
console.log('\nDONE');