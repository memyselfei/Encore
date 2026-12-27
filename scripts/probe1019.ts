/* r1019 探针：全年代 × 全地区（US/UK/欧洲大陆/日本）单曲榜 + 专辑榜的单周量级（#1 / #5 / #10 / #20 + 在榜条数）
 * 同时输出：US Hot 100 / Billboard 200 的等效销量纵深、refsFor 参考值、localUnitsBase 本地基数、年度市场波动
 * 跑法：node scripts/quicktest-run.mjs probe1019
 */
import { newGame, advanceWeek } from '../src/game/sim';
import { refsFor, refPointScale, annualMarketVariation } from '../src/game/eras';
import { localUnitsBase, SCENE_MARKETS } from '../src/game/localscene';

const k = (v: number) => (v >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : v >= 1000 ? (v / 1000).toFixed(1) + 'k' : Math.round(v).toString());
const med = (a: number[]) => { if (!a.length) return 0; const s = [...a].sort((x, v) => x - v); return s[Math.floor(s.length / 2)]; };

const years = [1950, 1955, 1965, 1975, 1985, 1995, 2003, 2008, 2012, 2016, 2020];
const WARM = 14;
const SAMPLE = 12;

interface C { t1: number[]; t5: number[]; t10: number[]; t20: number[]; n: number[] }
const mk = (): C => ({ t1: [], t5: [], t10: [], t20: [], n: [] });

for (const y of years) {
  const g = newGame({ companyName: 'probe1019', color: '#333', logo: 0, startYear: y, difficulty: 'normal', seed: 777 });
  const col: Record<string, C> = {};
  for (const m of SCENE_MARKETS) for (const kd of ['single', 'album']) col[`${m}:${kd}`] = mk();
  const usS: number[] = []; const usSpts: number[] = []; const usA: number[] = [];
  for (let w = 0; w < WARM + SAMPLE; w++) {
    advanceWeek(g);
    if (w < WARM) continue;
    const rows: any[] = (g.charts as any)?.lastSingles ?? [];
    const arows: any[] = (g.charts as any)?.lastAlbums ?? [];
    if (rows[0]) { usS.push(rows[0].metrics?.equivalentUnits ?? rows[0].metrics?.units ?? 0); usSpts.push(rows[0].points); }
    if (arows[0]) usA.push(arows[0].metrics?.chartUnits ?? arows[0].metrics?.equivalentUnits ?? arows[0].metrics?.units ?? 0);
    const rc: any[] = (g as any).regionCharts ?? [];
    const latest: Record<string, any> = {};
    for (const x of rc) latest[x.regionId + ':' + x.kind] = x;
    for (const key of Object.keys(col)) {
      const snap = latest[key];
      if (!snap) continue;
      const e = snap.entries;
      const c = col[key];
      c.t1.push(e[0]?.units ?? 0); c.t5.push(e[4]?.units ?? 0); c.t10.push(e[9]?.units ?? 0); c.t20.push(e[19]?.units ?? 0); c.n.push(e.length);
    }
  }
  const refs = refsFor(y);
  console.log(`\n[${y}] ref sales=${k(refs.sales)} airplay=${k(refs.airplay)} streamsW=${k(refs.streamsWeighted)} album=${k(refs.album)} refPt=${Math.round(refPointScale(y))} 波动 S=${annualMarketVariation(y, 'single').toFixed(2)} A=${annualMarketVariation(y, 'album').toFixed(2)}`);
  console.log(`  US Hot100 #1 等效 ${k(med(usS))} (${(med(usS) / refs.sales).toFixed(2)}×ref) 点数 ${Math.round(med(usSpts))} (${(med(usSpts) / refPointScale(y)).toFixed(2)}×) | BB200 #1 ${k(med(usA))} (${(med(usA) / refs.album).toFixed(2)}×)`);
  for (const m of SCENE_MARKETS) {
    const s = col[`${m}:single`]; const a = col[`${m}:album`];
    console.log(`  ${m.padEnd(7)} 单 #1 ${k(med(s.t1))} #5 ${k(med(s.t5))} #10 ${k(med(s.t10))} #20 ${k(med(s.t20))} n=${med(s.n)} | 专 #1 ${k(med(a.t1))} #5 ${k(med(a.t5))} #10 ${k(med(a.t10))} #20 ${k(med(a.t20))} n=${med(a.n)} | base 单 ${k(localUnitsBase(m, 'single', y))} 专 ${k(localUnitsBase(m, 'album', y))}`);
  }
}
console.log('\nDONE');