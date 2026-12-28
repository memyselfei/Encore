/* r1029 探针 v4：12 周中位逐名次点数（单曲 + 专辑），对比写实锚点 #10 .35-.45 / #25 .19-.25 / #50 .10-.14 / #100 .03-.05 */
import { newGame, advanceWeek } from '../src/game/sim';
import { refPointScale, refsFor } from '../src/game/eras';

const YEARS = [1958, 1975, 1995, 2003, 2008, 2016, 2024];
const WARM = 14; const SAMPLE = 12;
const med = (a: number[]) => { if (!a.length) return 0; const s = [...a].sort((x, v) => x - v); return s[Math.floor(s.length / 2)]; };

for (const y of YEARS) {
  const g = newGame({ companyName: 'probe1029', color: '#333', logo: 0, startYear: y, difficulty: 'normal', seed: 777 });
  const sp: Record<number, number[]> = {}, ap: Record<number, number[]> = {};
  for (let w = 0; w < WARM + SAMPLE; w++) {
    advanceWeek(g);
    if (w < WARM) continue;
    const rows: any[] = g.charts?.lastSingles ?? [];
    const arows: any[] = g.charts?.lastAlbums ?? [];
    rows.forEach((r, i) => (sp[i + 1] ??= []).push(r.points));
    arows.forEach((r, i) => (ap[i + 1] ??= []).push(r.points));
  }
  const ref = refPointScale(y);
  const top = med(sp[1] ?? [1]);
  const slots = [10, 25, 50, 60, 70, 76, 85, 100];
  console.log(`\n[${y}] S #1=${Math.round(top)} | ` + slots.map((s) => `#${s}=${(med(sp[s] ?? []) / top).toFixed(2)}`).join(' '));
  const refA = refsFor(y).album;
  const topA = med(ap[1] ?? [1]);
  const slotsA = [10, 50, 100, 150, 200];
  console.log('  A #1=' + Math.round(topA) + ' | ' + slotsA.map((s) => `#${s}=${(med(ap[s] ?? []) / topA).toFixed(2)}`).join(' '));
}
console.log('\nDONE');
