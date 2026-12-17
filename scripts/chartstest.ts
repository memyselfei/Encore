/* 多市场榜单 + 本地乐坛推演 引擎测试 */
import { newGame, advanceWeeksAuto, advanceWeek } from '../src/game/sim';
import { signArtistAction, setMasterAutopilot, createProjectAction, releaseSingleAction, startTourAction } from '../src/game/actions';
import { demandForType } from '../src/game/artists';
import { latestRegionChart, regionYearChart, regionYearList, REGION_CHART_DEFS } from '../src/game/regioncharts';
import { MARKET_CHARTS } from '../src/game/multicharts';
import { localSceneFeed, localTopArtists, SCENE_MARKETS } from '../src/game/localscene';
import { defaultTourParams } from '../src/game/tours';

const log = (...a: unknown[]) => console.log(...a);
const d = newGame({ companyName: '测试唱片', color: '#b3322b', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 20200404 });
const cand = d.scoutPool[0];
const base = demandForType(cand, 'full360');
log('sign', signArtistAction(d, cand.id, { ...base, advance: base.advance * 2 }).ok);
const a = d.artists[0];
setMasterAutopilot(d, true);
advanceWeeksAuto(d, 8);

// 玩家单曲（带实体）+ 专辑
const pr = createProjectAction(d, { artistId: a.id, type: 'single', genre: a.genre, theme: a.prefs?.themes[0] ?? '都市', producerId: d.producers[0].id, studioTier: 1, ghostWriter: false, approach: 'standard', autoRelease: false } as never);
const proj = d.projects.find((p) => p.id === pr.id) ?? d.projects[d.projects.length - 1];
let g = 0; while (proj && proj.status === 'recording' && g++ < 14) advanceWeek(d);
if (proj) releaseSingleAction(d, proj.id, proj.tracks[0].id, { salesPlan: 'wide', streaming: true, webStore: true, formats: ['digitalSingle', 'cdsingle', 'vinyl45'], campaignAuto: true } as never);
// 巡演
a.fame = 72; a.diehardFans = Math.max(a.diehardFans, 220000); d.label.cash += 8_000_000;
const tp = defaultTourParams(d, a, 'arena');
const tr = startTourAction(d, { ...tp, regions: ['japan', 'uk'], productionLevel: 5, rehearsalWeeks: 0, totalDates: 8 });
log('tour', tr.ok, tr.error ?? '', d.tours[0]?.name);

advanceWeeksAuto(d, 30);
const charts = new Map<string, number>();
for (const sn of d.regionCharts ?? []) charts.set(`${sn.regionId}:${sn.kind}`, (charts.get(`${sn.regionId}:${sn.kind}`) ?? 0) + 1);
log('chart keys', charts.size, Array.from(charts.entries()).map(([k, v]) => `${k}×${v}`).join(' '));

for (const m of MARKET_CHARTS) {
  for (const k of m.charts) {
    const sn = latestRegionChart(d, m.market, k as never);
    if (!sn) { log('MISSING', m.market, k); continue; }
    log(`${m.flag} ${m.market}:${k} (${sn.year}W${sn.week}) top3:`, sn.entries.slice(0, 3).map((e) => `${e.pos}.${e.title}—${e.artist} [${Math.round(e.units)}]${e.isPlayer ? '★' : ''}`).join(' | '), 'player entries:', sn.entries.filter((e) => e.isPlayer).map((e) => `#${e.pos} ${e.title}`).join(','));
  }
}
const tc = latestRegionChart(d, 'global', 'tour');
log('🌐 tour chart top5:', (tc?.entries ?? []).slice(0, 5).map((e) => `${e.pos}.${e.title}—${e.artist} $${Math.round(e.gross ?? e.units).toLocaleString()}${e.isPlayer ? '★' : ''}`).join(' | '));

const ls = d.localScene!;
log('local scene artists', ls.artists.length, 'active', ls.artists.filter((x) => x.active).length, 'launches', ls.launches, 'retirements', ls.retirements);
for (const m of SCENE_MARKETS) {
  const feed = localSceneFeed(d, m, 3);
  const top = localTopArtists(d, m, 2);
  log(`本地[${m}]`, 'tops:', top.map((x) => `${x.name}(${x.genre},${Math.round(x.heat)})`).join('/'), '| feed:', feed.map((f) => `${f.artist}《${f.title}》${f.kind}`).join(' / '));
}
// 跨年归档
log('date now', d.date.year, d.date.week);
for (const def of REGION_CHART_DEFS) {
  for (const k of (MARKET_CHARTS.find((m) => m.market === def.regionId)?.charts ?? []) as string[]) {
    const years = regionYearList(d, def.regionId, k as never);
    if (years.length) log(`年榜 ${def.regionId}:${k} 年份`, years.join(','), '2020 top1:', (regionYearChart(d, def.regionId, k as never, 2020)[0]?.title) ?? '—');
  }
}
const json = JSON.stringify(d);
log('state JSON size KB', Math.round(json.length / 1024));
