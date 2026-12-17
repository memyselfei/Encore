/* 新功能测试：地区榜（日本 O 榜 / 韩国销量榜）、卖气、地区合作/分公司、现实场馆巡演 */
import { newGame, advanceWeeksAuto, advanceWeek, dateLabel } from '../src/game/sim';
import { signArtistAction, resolveEventChoiceAction, setMasterAutopilot, openRegionPartnerAction, openRegionBranchAction, closeRegionOpAction, startTourAction, createImprintAction } from '../src/game/actions';
import { demandForType } from '../src/game/artists';
import { REGION_CHART_DEFS, latestRegionChart, regionYearChart, japanBaiqiOf, regionChartHistory, processRegionOps } from '../src/game/regioncharts';
import { REGIONS, regionFansOf, regionTaste, regionTrendScore, REGION_MARKETING_LEVELS, regionMarketingCost, topTastes } from '../src/game/global';
import { getVenuePool, VENUES } from '../src/game/venues';
import { defaultTourParams, forecastTour, suggestedTicketPrice } from '../src/game/tours';
import { createProjectAction, releaseSingleAction } from '../src/game/actions';

function log(...a: unknown[]) { console.log(...a); }

const d = newGame({ companyName: '测试唱片', color: '#b3322b', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 20200101 });
const cand = d.scoutPool[0];
const base = demandForType(cand, 'full360');
log('sign', signArtistAction(d, cand.id, { ...base, advance: base.advance * 2 }).ok);
const a = d.artists[0];
log('artist', a.name, a.genre, 'baiqi', japanBaiqiOf(a), 'fans', a.fans);
setMasterAutopilot(d, true);
// 手动发行一首歌确保有日本/韩国销量
const pr = createProjectAction(d, { artistId: a.id, type: 'single', genre: a.genre, theme: a.prefs?.themes[0] ?? '都市', producerId: d.producers[0].id, studioTier: 1, ghostWriter: false, approach: 'standard', autoRelease: false });
const proj = d.projects[0];
let g = 0; while (proj.status === 'recording' && g++ < 12) advanceWeek(d);
releaseSingleAction(d, proj.id, proj.tracks[0].id, { salesPlan: 'wide', streaming: true, webStore: true, formats: ['digitalSingle', 'cdsingle'], campaignAuto: true });
log('release created', d.releases[0]?.title);

// 巡演：现实场馆
a.fame = 70; a.diehardFans = Math.max(a.diehardFans, 200000); d.label.cash += 5_000_000;
const tp = defaultTourParams(d, a, 'arena');
const fc = forecastTour(d, a, { ...tp, regions: ['japan', 'uk'], productionLevel: 5 });
log('tour forecast', fc.ok, fc.error ?? '', 'fill', fc.fillAvg.toFixed(2), 'profit', Math.round(fc.companyProfit), 'warn', fc.warnings.length);
const tr = startTourAction(d, { ...tp, regions: ['japan', 'uk'], productionLevel: 5, rehearsalWeeks: 0, totalDates: 8 });
log('tour start', tr.ok, tr.error ?? tr.message, 'venues:', d.tours[0]?.venues?.slice(0, 8).join(' / '));
log('venue pool counts', Object.keys(VENUES).map((k) => `${k}:${['club','theater','arena','stadium','residency'].map((t) => getVenuePool(k, t as never).length).join(',')}`).join(' | '));

// 地区合作 / 分公司
d.label.fame = Math.max(d.label.fame, 30);
const cash0 = d.label.cash;
log('partner uk', openRegionPartnerAction(d, 'uk').ok, 'spent', Math.round(cash0 - d.label.cash));
log('branch japan', openRegionBranchAction(d, 'japan').ok, 'ops', JSON.stringify(Object.values(d.regionOps ?? {}).map((o) => `${o.regionId}:${o.mode}:${o.name}`)));
log('branch japan again (should fail)', openRegionBranchAction(d, 'japan').ok);
const c1 = d.label.cash;
advanceWeek(d);
log('week advance cash delta', Math.round(d.label.cash - c1), 'branch overhead note', d.finance.lastWeek?.notes.find((n) => n.includes('分公司')));

// 推进 6 年
for (let y = 0; y < 6; y++) {
  const r = advanceWeeksAuto(d, 52);
  let guard = 0;
  while (d.pendingEvents.length && guard++ < 20) {
    for (const ev of [...d.pendingEvents]) {
      const ch = ev.choices.find((x) => x.recommended) ?? ev.choices[0];
      resolveEventChoiceAction(d, ev.id, ch.id);
    }
  }
  if (d.artists.length < 2 && d.scoutPool.length && d.label.cash > 200000) {
    const c = d.scoutPool[0]; const b = demandForType(c, 'full360');
    signArtistAction(d, c.id, { ...b, advance: b.advance * 2.5 });
  }
  if (r.stopReason === 'gameOver') { log('GAME OVER'); break; }
}
log('date', dateLabel(d.date.year, d.date.week), 'cash', Math.round(d.label.cash), 'artists', d.artists.length, 'releases', d.releases.length);
for (const def of REGION_CHART_DEFS) {
  for (const kind of ['single', 'album'] as const) {
    const snap = latestRegionChart(d, def.regionId, kind);
    log(`${def.chartName} ${kind}:`, snap ? `${snap.year}W${snap.week} top5 -> ` + snap.entries.slice(0, 5).map((e) => `${e.pos}.${e.isPlayer ? '★' : ''}${e.title}[${e.artist}] ${e.units}`).join(' , ') + ` | mine: ` + snap.entries.filter((e) => e.isPlayer).map((e) => `#${e.pos} ${e.title}(${e.units})`).join(',') : 'none', 'hist', regionChartHistory(d, def.regionId, kind).length);
  }
}
const myEntries: string[] = [];
for (const snap of d.regionCharts ?? []) for (const e of snap.entries) if (e.isPlayer && e.pos <= 10) myEntries.push(`${snap.regionId}:${snap.kind}:${e.pos}:${e.title}`);
log('player top10 region chart entries (all history)', myEntries.length, [...new Set(myEntries)].slice(0, 12).join(' | '));
log('artists japanBaiqi', d.artists.map((x) => `${x.name}: baiqi ${japanBaiqiOf(x).toFixed(1)} jpPop ${Math.round(x.regionPop?.japan ?? 0)} fansJP ${regionFansOf(x, 'japan', d.date.year)} fansUS ${regionFansOf(x, 'us', d.date.year)}`).join(' || '));
log('regionTaste 2020 US? jp rnb/pop/jazz', 'jp pop', regionTaste('japan', 'pop', 2020).toFixed(2), 'kr pop', regionTaste('korea', 'pop', 2020).toFixed(2), 'latam latin', regionTaste('latam', 'latin', 2020).toFixed(2));
log('trend scores jp top', topTastes(REGIONS.find((r) => r.id === 'japan')!, 4, d.date.year).map((t) => `${t.genre}:${t.score}`).join(','));
log('region fans examples', REGIONS.map((r) => `${r.name} ${regionFansOf(a, r.id, 2020)}`).join(' | '));
log('year chart japan single 2025 top5', regionYearChart(d, 'japan', 'single', 2025).slice(0, 5).map((e) => `${e.pos}.${e.title}(${e.units})`).join(' , '));
log('close partner', closeRegionOpAction(d, 'uk').ok, 'ops left', Object.keys(d.regionOps ?? {}).join(','));
log('DONE regiontest');
