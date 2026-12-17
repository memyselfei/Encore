/* 长期全自动托管联动巡检（15 年）：一键托管下自动立项（专辑/EP/单曲轮换）、自动先行曲/专辑/后续单曲发行、自动宣传、自动巡演、自动周边、自动续约与财务长线不变量。
 * 运行：quicktest-run.mjs autolong [startYear] [years] [seed] */
import { newGame, advanceWeek } from '../src/game/sim';
import * as A from '../src/game/actions';
import { demandForType } from '../src/game/artists';
import { dollarScale } from '../src/game/eras';
import { computeIndustryStandings } from '../src/game/rivalsview';
import { getUSArchivedYear } from '../src/game/chartarchive';
import type { GameState } from '../src/game/types';

const startYear = Number(process.argv[2] ?? 1995);
const years = Number(process.argv[3] ?? 15);
const seed = Number(process.argv[4] ?? 395);
const d: GameState = newGame({ companyName: '自动长线', color: '#2f6f68', logo: 0, startYear, difficulty: 'sandbox', seed });
d.label.cash += 30_000_000; d.label.fame = 55;
for (let i = 0; i < 3 && d.scoutPool.length; i++) {
  const cand = d.scoutPool.find((c: any) => !d.artists.some((a: any) => a.name === c.artist.name)) ?? d.scoutPool[0];
  if (!cand) break;
  const terms: any = demandForType(cand, 'full360');
  let r: any = null;
  for (const mult of [1.4, 2.0, 2.8]) { r = A.signArtistAction(d, cand.id, { ...terms, advance: Math.max(500, Math.round(terms.advance * mult / 500) * 500) }); if (r.ok) break; }
  if (r?.ok) {
    const a: any = d.artists[d.artists.length - 1];
    a.autoProduce = true; a.policy = 'balanced';
    a.fame = Math.max(a.fame, 55); a.fans = Math.max(a.fans, 400_000); a.diehardFans = Math.max(a.diehardFans, 80_000);
    Object.assign(a.stats, { vocal: Math.max(a.stats.vocal, 74), charm: Math.max(a.stats.charm, 74), stage: Math.max(a.stats.stage, 72), writing: Math.max(a.stats.writing, 68) });
    a.energy = 100; a.stress = 0;
    a.contract.endAbsWeek = Math.max(a.contract.endAbsWeek, d.date.absWeek + 25 * 52);
  }
}
if (d.artists.length < 2) { console.log('AUTO LONG FAIL: not enough artists signed'); process.exit(1); }
A.setMasterAutopilot(d, true);
d.automation.autoRenew = true;
d.automation.defaultProducePlan = 'album';

const anomalies: string[] = [];
let maxWeeksSingle = 0, totalAlbumReleases = 0, totalSingleReleases = 0, preSingleAlbums = 0;
const timed = { total: 0, weeks: 0 };
const planSchedule: Record<number, 'album' | 'ep' | 'single'> = { 0: 'album', 5: 'ep', 8: 'single', 11: 'album' };
const prevCounts = { releases: 0, tours: 0, merch: 0 };
const yearly: string[] = [];

for (let w = 0; w < years * 52; w++) {
  absLoop: {
    const year = d.date.year;
    const sc = dollarScale(year);
    if (w % 52 === 0) {
      const relIdx = Math.floor(w / 52);
      if (planSchedule[relIdx]) d.automation.defaultProducePlan = planSchedule[relIdx];
      d.automation.weeklyPromoBudget = Math.round(45000 * sc);
      d.automation.autoProduceBudget = Math.round(120000 * sc);
      // 合理的公司现金补充（模拟玩家管理现金流；避免长期托管因一次性大额支出卡死）
      if (d.label.cash < 2_000_000) d.label.cash += 5_000_000;
    }
    // 不让艺人被巡演/休养永久卡死：记录锁死异常
    if (d.artists.some((a: any) => a.tourId && !d.tours.some((t: any) => t.id === a.tourId))) anomalies.push(`artist tourId dangling ${year}W${d.date.week}`);
    break absLoop;
  }
  const t0 = performance.now();
  advanceWeek(d);
  timed.total += performance.now() - t0; timed.weeks += 1;
  const abs = d.date.absWeek;
  // 每周不变量
  const cs = d.charts.lastSingles ?? [], ca = d.charts.lastAlbums ?? [];
  if (cs.length !== 100 || ca.length !== 200) anomalies.push(`${d.date.year}W${d.date.week}: chart size ${cs.length}/${ca.length}`);
  if (!cs.every((r: any, i: number) => r.pos === i + 1 && Number.isFinite(r.points)) || !ca.every((r: any, i: number) => r.pos === i + 1 && Number.isFinite(r.points))) anomalies.push(`${d.date.year}W${d.date.week}: chart invalid`);
  if (d.date.week === 1 || w % 5 === 0) {
    const rec: any = d.records;
    const ucs = d.releases.filter((r: any) => r.kind === 'single' && r.launched && r.weeksOnChart > 0).length;
    const uca = d.releases.filter((r: any) => r.kind === 'album' && r.launched && r.weeksOnChart > 0).length;
    if (rec.chartedSingles !== ucs) anomalies.push(`${d.date.year}W${d.date.week}: chartedSingles ${rec.chartedSingles}!=${ucs}`);
    if (rec.chartedAlbums !== uca) anomalies.push(`${d.date.year}W${d.date.week}: chartedAlbums ${rec.chartedAlbums}!=${uca}`);
    for (const r of cs as any[]) {
      if (!r.isPlayer || !r.releaseId) continue;
      const rel = d.releases.find((x: any) => x.id === r.releaseId);
      if (rel && !rel.isHoliday) maxWeeksSingle = Math.max(maxWeeksSingle, rel.weeksOnChart ?? 0);
    }
  }
  for (const n of [d.label.cash, d.label.fame, d.label.totalUnits, d.label.totalRevenue]) if (!Number.isFinite(n)) anomalies.push(`${d.date.year}: non-finite label number`);
  if (d.gameOver) { anomalies.push('gameOver: ' + d.gameOver.reason); break; }
  if (w % 52 === 51) {
    const y = d.date.year;
    const launchedAlbums = d.releases.filter((r: any) => r.launched && r.kind === 'album');
    const launchedSingles = d.releases.filter((r: any) => r.launched && r.kind === 'single');
    const autoAlbumProjs = d.projects.filter((p: any) => p.autoRelease && p.type !== 'single' && (p.status === 'released' || p.status === 'finished'));
    const preAlbums = autoAlbumProjs.filter((p: any) => p.preSinglesReleased > 0).length;
    const tourDone = d.tours.filter((t: any) => t.status === 'completed').length;
    const merchSold = d.merch.reduce((t: number, m: any) => t + (m.sold ?? 0), 0);
    let standingsOk = true;
    try { const st = computeIndustryStandings(d); standingsOk = st.every((x: any) => Number.isFinite(x.weeklyPoints)); } catch { standingsOk = false; }
    if (!standingsOk) anomalies.push(`${y}: standings invalid`);
    yearly.push(`${y}: releases ${d.releases.length} (A${launchedAlbums.length}/S${launchedSingles.length}) | autoAlbums ${autoAlbumProjs.length} preSingle ${preAlbums} | tours ${d.tours.length}(done ${tourDone}) | merch ${d.merch.length}(sold ${merchSold}) | cash $${(d.label.cash / 1e6).toFixed(1)}M | fans ${(d.artists.reduce((t: number, a: any) => t + a.fans, 0) / 1e6).toFixed(1)}M | articles: ${d.artists.flatMap((a: any) => a.trajectory ?? []).length}`);
    totalAlbumReleases = launchedAlbums.length; totalSingleReleases = launchedSingles.length; preSingleAlbums = preAlbums;
    prevCounts.releases = d.releases.length; prevCounts.tours = d.tours.length; prevCounts.merch = d.merch.length;
  }
}

console.log('================ AUTO LONG SUMMARY ================');
console.log(`run: ${startYear} + ${years}y -> ${d.date.year}W${d.date.week} | weeks ${timed.weeks} | avg advanceWeek ${(timed.total / Math.max(1, timed.weeks)).toFixed(2)} ms`);
for (const l of yearly) console.log(l);
const autoProjs = d.projects.filter((p: any) => p.autoRelease);
const autoFinished = autoProjs.filter((p: any) => p.status === 'released' || p.status === 'finished').length;
const albumsReleased = d.releases.filter((r: any) => r.launched && r.kind === 'album').length;
const singlesReleased = d.releases.filter((r: any) => r.launched && r.kind === 'single').length;
const toursDone = d.tours.filter((t: any) => t.status === 'completed').length;
const merchSold = d.merch.reduce((t: number, m: any) => t + (m.sold ?? 0), 0);
const autoPreSingles = autoProjs.filter((p: any) => p.type !== 'single' && p.preSinglesReleased > 0).length;
const eraAuto = d.projects.some((p: any) => p.eraPlan);
console.log('auto summary:', JSON.stringify({ projects: d.projects.length, autoProjects: autoProjs.length, autoFinished, albumsReleased, singlesReleased, autoPreSingles, tours: d.tours.length, toursDone, merchLines: d.merch.length, merchSold, staff: d.staff.length, cash: Math.round(d.label.cash), labelFame: Math.round(d.label.fame), awards: d.records.awards.length, summaries: d.summaries.length, archivedYears: Object.keys(d.charts.years ?? {}).length, decadeArchives: Object.keys(d.charts.decades ?? {}).length }));
try { const us = getUSArchivedYear(d, startYear); console.log('archived US decode:', us?.length ?? 0); if (!us || us.length < 50) anomalies.push('auto archive decode failed'); } catch (e: any) { anomalies.push('archive decode threw ' + String(e?.message ?? e)); }
if (autoProjs.length === 0) anomalies.push('autoProducePass never created any project');
if (autoFinished === 0) anomalies.push('autoReleasePass never finished/released an auto project');
if (albumsReleased === 0) anomalies.push('no albums released under autopilot');
if (singlesReleased === 0) anomalies.push('no singles released under autopilot');
if (autoPreSingles === 0) anomalies.push('no auto album had pre-release singles');
if (toursDone === 0) anomalies.push('autoTourPass never completed a tour');
if (d.merch.length === 0) anomalies.push('autoMerchPass never created merch');
if (maxWeeksSingle > 80) anomalies.push('single lingering beyond 80 weeks without recurrent');
console.log('Anomalies:', anomalies.length ? anomalies.slice(0, 30) : 'none');
const failed = anomalies.length > 0;
console.log(failed ? '\nAUTO LONG FAILED' : '\nAUTO LONG PASS');
process.exit(failed ? 1 : 0);
