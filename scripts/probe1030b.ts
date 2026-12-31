/* r1029-B 探针 2：归档周解码后反推指标是否有具体销量 */
import { newGame, advanceWeek } from '../src/game/sim';
import { getUSWeekByAbs } from '../src/game/chartarchive';
import { metricsForArchivedRow } from '../src/game/charts';

const g = newGame({ companyName: 'probe1030b', color: '#333', logo: 0, startYear: 1994, difficulty: 'normal', seed: 777 });
for (let w = 0; w < 52; w++) advanceWeek(g);

const wk = getUSWeekByAbs(g, 51);
console.log('week:', wk?.year, wk?.week, 'albums:', wk?.albums?.length, 'singles:', wk?.singles?.length);
for (const r of (wk?.albums ?? []).slice(0, 5)) {
  const m = metricsForArchivedRow(r, 1994, 'album');
  console.log(`A#${r.pos} ${r.artist?.slice(0, 16)} | units=${Math.round(m.units)} eq=${Math.round(m.equivalentUnits ?? 0)} sea=${Math.round(m.sea ?? 0)} tea=${Math.round(m.tea ?? 0)}`);
}
for (const r of (wk?.singles ?? []).slice(0, 3)) {
  const m = metricsForArchivedRow(r, 1994, 'single');
  console.log(`S#${r.pos} ${r.artist?.slice(0, 16)} | units=${Math.round(m.units)} eq=${Math.round(m.equivalentUnits ?? 0)} air=${m.airplay.toFixed(1)}m`);
}
// 2024 流媒体年代专辑拆分
const wk24 = (() => { const gg = newGame({ companyName: 'x', color: '#333', logo: 0, startYear: 2024, difficulty: 'normal', seed: 1 }); for (let w = 0; w < 14; w++) advanceWeek(gg); return gg; })();
const a24 = wk24.charts.lastAlbums ?? [];
for (const r of a24.slice(0, 3)) {
  const m = metricsForArchivedRow(r, 2024, 'album');
  console.log(`A24#${r.pos} units=${Math.round(m.units)} sea=${Math.round(m.sea ?? 0)} tea=${Math.round(m.tea ?? 0)} eq=${Math.round(m.equivalentUnits ?? 0)}`);
}
console.log('DONE');
