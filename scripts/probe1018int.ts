/* r1018 集成探针：真实引擎发行一张单曲 → 把它改老（3 年+、Top 40、冷却、catalog）→ 触发翻红 → advanceWeek 看是否重新进周结算/回榜 */
import { newGame, advanceWeek } from '../src/game/sim';
import * as A from '../src/game/actions';
import { demandForType } from '../src/game/artists';
import { processCatalogRevival } from '../src/game/catalogrevival';

const d = newGame({ companyName: 'p18b', color: '#333', logo: 0, startYear: 2004, difficulty: 'sandbox', seed: 1018 });
d.label.cash += 300_000_000; d.label.fame = 85;
const c = d.scoutPool[0];
const terms: any = demandForType(c, 'full360');
A.signArtistAction(d, c.id, { ...terms, advance: Math.round(terms.advance * 3 / 500) * 500 });
const a = d.artists[d.artists.length - 1];
a.fame = 80; a.fans = 6_000_000; a.diehardFans = 1_500_000; a.buzz = 40;
const res = A.createProjectAction(d, {
  artistId: a.id, type: 'single', title: 'Old Hit', genre: 'pop', theme: '爱情',
  producerId: d.producers.slice().sort((x, y) => y.skill - x.skill)[0].id, studioTier: 3, ghostWriter: false, approach: 'standard',
  trackCount: 1, explicitPlan: 'clean', autoRelease: false,
} as any);
if (!res.ok) { console.log('create fail', res.error); process.exit(1); }
const proj = d.projects.find((p) => p.id === res.projectId!)!;
let g = 0; while (proj.status === 'recording' && g++ < 60) advanceWeek(d);
console.log('project status:', proj.status, 'tracks:', proj.tracks.length);
const rr: any = A.releaseSingleAction(d, proj.id, proj.tracks[0].id, { salesPlan: 'wide', streaming: true, webStore: true, formats: ['digitalSingle'], campaignAuto: true } as never);
console.log('release:', rr?.ok, rr?.error ?? '');
const rel = d.releases[d.releases.length - 1];
for (let w = 0; w < 6; w++) advanceWeek(d);
console.log(`发行后 6 周：peakSingle=${rel.peakSingle} heat=${rel.heat.toFixed(1)} status=${rel.status}`);

// 造一个「3 年前的老歌」：peakSingle 已有；移回过去 210 周
const savedAbs = rel.releaseAbsWeek;
rel.releaseAbsWeek = d.date.absWeek - 210;
rel.releaseYear -= 4;
rel.heat = 4; rel.status = 'catalog'; rel.peakSingle = 5; // 假定当年进过 Top 5

const y0 = d.date.year, w0 = d.date.week;
let hit = false;
for (let k = 1; k <= 20 && !hit; k++) {
  d.date.year = y0 + k; d.date.week = 1;
  processCatalogRevival(d);
  hit = rel.viralBoost?.label === '旧作翻红';
  if (hit) console.log(`翻红触发：第 ${y0 + k} 年 · heat=${rel.heat} status=${rel.status} viral=${JSON.stringify(rel.viralBoost)}`);
}
if (!hit) console.log('20 年内未触发（概率极低，检查哈希）');
d.date.year = y0; d.date.week = w0;
// 观察接下来 6 周是否重新被结算/回榜
try {
  for (let w = 0; w < 6; w++) {
    const histBefore = rel.history.length;
    advanceWeek(d);
    console.log(`  +${w + 1}周: absWeek=${d.date.absWeek} lastMetricsAbsWeek=${rel.lastMetricsAbsWeek ?? '—'} 新历史=${rel.history.length - histBefore} units=${rel.metrics?.units ?? '—'} lastSinglePos=${rel.lastSinglePos ?? '—'} heat=${rel.heat.toFixed(1)} viral=${rel.viralBoost ? rel.viralBoost.weeksLeft : 0}`);
  }
} catch (e) { console.log('advanceWeek 抛错:', (e as Error).message); }
void savedAbs;