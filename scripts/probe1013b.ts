/* r1013 诊断：一周内对手单曲的“供给密度”（有多少首 >35/>20/>10 分）+ 周榜尾部明细 */
import { newGame, advanceWeek } from '../src/game/sim';

const d = newGame({ companyName: 'probe', color: '#333', logo: 0, startYear: 2020, difficulty: 'normal', seed: 777 });
let g = 0; while (d.date.year < 2026 && g++ < 400) advanceWeek(d);
for (let i = 0; i < 3; i++) {
  advanceWeek(d);
  const rows: any[] = (d.charts as any).lastSingles ?? [];
  const p1 = rows[0].points;
  console.log(`\n[${d.date.year} W${d.date.week}] #1=${p1.toFixed(0)} activeSingles=${d.rivals.activeSingles.filter((r: any) => !r.ended).length}`);
  for (const t of [p1 * 0.5, p1 * 0.3, p1 * 0.2, p1 * 0.1, p1 * 0.05]) {
    const c = rows.filter((r: any) => r.points >= t).length;
    console.log(`  ≥${(t / p1 * 100).toFixed(0)}% of #1 (${t.toFixed(0)}分): ${c} 首`);
  }
  console.log('  #70..#100: ' + rows.slice(69).map((r: any) => r.points.toFixed(0)).join(','));
}
console.log('DONE');