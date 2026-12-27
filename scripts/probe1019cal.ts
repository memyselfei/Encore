/* r1019 校准探针：量测 4 个榜单市场 × 单曲/专辑 的「观测 #1 中位 ÷ 参考曲线 TOP」比值（3 个 seed 平均）
 * 只测非美市场（英/欧/日）；参考 TOP = localUnitsBase × 0.58（单）/ × 0.42（专）
 * 跑法：node scripts/quicktest-run.mjs probe1019cal
 */
import { newGame, advanceWeek } from '../src/game/sim';
import { localUnitsBase, localTopTarget } from '../src/game/localscene';

const med = (a: number[]) => { if (!a.length) return 0; const s = [...a].sort((x, v) => x - v); return s[Math.floor(s.length / 2)]; };
const years = [1950, 1955, 1965, 1975, 1985, 1995, 2003, 2008, 2012, 2016, 2020];
const seeds = [777, 1234, 999];
const markets = ['uk', 'europe', 'japan'] as const;
const WARM = 10;
const SAMPLE = 16;

console.log('year | ' + markets.map((m) => `${m}:单/专`).join(' | '));
for (const y of years) {
  const acc: Record<string, number[]> = {};
  for (const m of markets) for (const kd of ['single', 'album']) acc[`${m}:${kd}`] = [];
  for (const sd of seeds) {
    const g = newGame({ companyName: 'p19', color: '#333', logo: 0, startYear: y, difficulty: 'normal', seed: sd });
    const col: Record<string, number[]> = {};
    for (const m of markets) for (const kd of ['single', 'album']) col[`${m}:${kd}`] = [];
    for (let w = 0; w < WARM + SAMPLE; w++) {
      advanceWeek(g);
      if (w < WARM) continue;
      const rc: any[] = (g as any).regionCharts ?? [];
      const latest: Record<string, any> = {};
      for (const x of rc) latest[x.regionId + ':' + x.kind] = x;
      for (const k of Object.keys(col)) { const s = latest[k]; if (s?.entries?.[0]) col[k].push(s.entries[0].units); }
    }
    for (const m of markets) {
      for (const kd of ['single', 'album'] as const) {
        const top = localTopTarget(m, kd, y);
        acc[`${m}:${kd}`].push(med(col[`${m}:${kd}`]) / Math.max(1, top));
      }
    }
  }
  const f = (v: number[]) => (v.reduce((a, b) => a + b, 0) / v.length).toFixed(2);
  console.log(`${y} | ` + markets.map((m) => `${f(acc[`${m}:single`])}/${f(acc[`${m}:album`])}`).join(' | '));
}
console.log('DONE');
