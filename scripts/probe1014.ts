/* r1014 探针：2008 年，总粉丝 1600 万 / 死忠 600 万的艺人「正常出唱片」能卖多少（单曲 & 专辑） */
import { newGame, advanceWeek } from '../src/game/sim';
import * as A from '../src/game/actions';
import { demandForType } from '../src/game/artists';
import { forecastProjectRelease } from '../src/game/forecast';
import { refsFor } from '../src/game/eras';

const d = newGame({ companyName: 'probe', color: '#333', logo: 0, startYear: 2008, difficulty: 'sandbox', seed: 1014 });
d.label.cash += 80_000_000; d.label.fame = 85;
const c = d.scoutPool[0];
const terms: any = demandForType(c, 'full360');
A.signArtistAction(d, c.id, { ...terms, advance: Math.round(terms.advance * 3 / 500) * 500 });
const a = d.artists[d.artists.length - 1];
a.fame = 90; a.fans = 16_000_000; a.diehardFans = 6_000_000;
Object.assign(a.stats, { vocal: 86, charm: 88, stage: 84, writing: 80 });
a.energy = 100; a.stress = 0;
console.log(`year=${d.date.year} W${d.date.week} artist=${a.name} fame=${a.fame} fans=${a.fans} diehard=${a.diehardFans} ratio=${(a.diehardFans / a.fans).toFixed(3)}`);
console.log('refs 2008:', JSON.stringify(refsFor(2008)));

let STUDIO = 1; let PROD = 0;
function run(kind: 'single' | 'album') {
  const res = A.createProjectAction(d, {
    artistId: a.id, type: kind, title: kind === 'single' ? 'Probe Single' : 'Probe Album', genre: 'pop', theme: '爱情',
    producerId: (d.producers.slice().sort((x, y) => y.skill - x.skill)[PROD] ?? d.producers[0]).id, studioTier: STUDIO, ghostWriter: false, approach: 'standard',
    trackCount: kind === 'single' ? 1 : 10, explicitPlan: 'clean', autoRelease: false,
  } as any);
  if (!res.ok) { console.log(kind, 'create fail:', res.error); return; }
  const proj = d.projects.find((p) => p.id === res.projectId)!;
  let g = 0;
  while (proj.status === 'recording' && g++ < 60) advanceWeek(d);
  console.log(`\n== ${kind}: project ${proj.title} status=${proj.status} tracks=${proj.tracks.length} q=${proj.tracks.map((t) => Math.round(t.quality ?? 0)).join(',')}`);
  const trackId = kind === 'single' ? proj.tracks[0]?.id : undefined;
  const fc = forecastProjectRelease(d, proj.id, kind, trackId, {}, kind === 'single' ? 6 : 8);
  if (!fc.ok) { console.log('forecast fail:', fc.error); return; }
  console.log(`  firstUnits=${Math.round(fc.firstUnits).toLocaleString()} peakPos=${fc.peakPos}`);
  for (const w of fc.weeks) console.log(`   w+${w.offset} (${w.year} W${w.week}): units=${Math.round(w.units).toLocaleString()} streams=${Math.round(w.streams).toLocaleString()} points=${Math.round(w.points)} pos=${w.pos}`);
}
console.log('\n===== 场景A：普通企划（studioTier 1，普通制作人，stats 85）=====');
STUDIO = 1; PROD = 0;
run('single');
run('album');
console.log('\n===== 场景B：顶配（studioTier 3，最强制作人，stats 95）=====');
STUDIO = 3; PROD = 0; Object.assign(a.stats, { vocal: 95, charm: 95, stage: 95, writing: 95 });
run('single');
run('album');
console.log('DONE');
