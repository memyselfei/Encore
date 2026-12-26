/* r1013 探针：2024–2026 周榜后半段 + 年榜头尾 vs 现实（talkofthecharts 截图）
 * 周榜：到 2026 后连测 24 周取平均（单周受新发随机影响太大）。 */
import { newGame, advanceWeek } from '../src/game/sim';
import { yearEndView } from '../src/game/yearend';

const d = newGame({ companyName: 'probe', color: '#333', logo: 0, startYear: 2020, difficulty: 'normal', seed: 777 });
let guard = 0;
while (d.date.year < 2026 && guard++ < 400) advanceWeek(d);

const R = [1, 10, 25, 50, 76, 100];
const acc: Record<number, number[]> = {}; for (const r of R) acc[r] = [];
const ratio: Record<string, number[]> = { '10/1': [], '25/1': [], '50/1': [], '76/1': [], '100/1': [], '76/100': [] };
const WEEKS = 24;
for (let w = 0; w < WEEKS; w++) {
  advanceWeek(d);
  const rows: any[] = (d.charts as any).lastSingles ?? [];
  if (rows.length < 100) continue;
  for (const r of R) acc[r].push(rows[r - 1].points);
  const p = (r: number) => rows[r - 1].points;
  const nFill = rows.filter((x: any) => String(x.id).startsWith('fl_')).length;
  console.log(`  w${w}: #1=${p(1)} #76=${p(76)} #100=${p(100)} fill=${nFill} (${(p(76) / p(100)).toFixed(2)}x)`);
  ratio['10/1'].push(p(10) / p(1)); ratio['25/1'].push(p(25) / p(1)); ratio['50/1'].push(p(50) / p(1));
  ratio['76/1'].push(p(76) / p(1)); ratio['100/1'].push(p(100) / p(1)); ratio['76/100'].push(p(76) / p(100));
}
const avg = (a: number[]) => a.reduce((x, v) => x + v, 0) / Math.max(1, a.length);
console.log(`\n[周榜 ${d.date.year} 近 ${WEEKS} 周平均]`);
for (const r of R) console.log(`  #${r} pts=${avg(acc[r]).toFixed(1)}  (${(avg(acc[r]) / avg(acc[1])).toFixed(3)} of #1)`);
console.log('  比值: ' + Object.entries(ratio).map(([k, v]) => `${k}=${avg(v).toFixed(3)}`).join('  '));

for (const y of [2024, 2025, 2026]) {
  const v = yearEndView(d, y, 'single');
  if (!v.entries.length) { console.log(`\n[年榜 ${y}] status=${(v as any).status} 空`); continue; }
  const e = v.entries;
  const g = (r: number) => e[r - 1]?.points ?? 0;
  console.log(`\n[年榜 ${y}] n=${e.length} #1=${g(1).toFixed(0)} #10=${g(10).toFixed(0)} #25=${g(25).toFixed(0)} #50=${g(50).toFixed(0)} #76=${g(76).toFixed(0)} #100=${g(100).toFixed(0)}`);
  console.log(`  比 #25/#1=${(g(25) / Math.max(1, g(1))).toFixed(3)} #76/#1=${(g(76) / Math.max(1, g(1))).toFixed(3)} #100/#1=${(g(100) / Math.max(1, g(1))).toFixed(3)} | #76/#100=${(g(76) / Math.max(1, g(100))).toFixed(2)}`);
}
console.log('\nDONE');