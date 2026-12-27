/* r1020 探测：r1005 的对手 Hot 100 #1 点数比在多个种子下的分布（确认 r1020 是否只带来抽样波动而非系统偏移） */
import { newGame, advanceWeek } from '../src/game/sim';
import { refsFor, refPointScale } from '../src/game/eras';

const out: Record<string, number[]> = {};
for (const y of [1995, 2008, 2012, 2020]) {
  const arr: number[] = [];
  for (const seed of [777, 1, 2, 3, 4, 5, 6, 7]) {
    const g = newGame({ companyName: 'p', color: '#333', logo: 0, startYear: y, difficulty: 'normal', seed });
    for (let w = 0; w < 30; w++) advanceWeek(g);
    const top = g.charts.lastSingles[0];
    const pr = top.points / refPointScale(y);
    const sr = (top.metrics?.units ?? 0) / refsFor(y).sales;
    arr.push(+(pr.toFixed(2)));
    if (seed === 777) console.log(`${y} seed777: pts ${Math.round(top.points)} ratio ${pr.toFixed(3)} unitsRatio ${sr.toFixed(2)}`);
  }
  out[String(y)] = arr;
}
for (const k of Object.keys(out)) {
  const a = [...out[k]].sort((x, y) => x - y);
  console.log(k, 'ratios', out[k].join(','), '| median', a[Math.floor(a.length / 2)].toFixed(2));
}