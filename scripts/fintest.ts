/* 详细财报 / 走势数据 测试 */
import { newGame, advanceWeeksAuto, advanceWeek } from '../src/game/sim';
import { signArtistAction, setMasterAutopilot, createProjectAction, releaseSingleAction } from '../src/game/actions';
import { demandForType } from '../src/game/artists';
import { lineTotals, weekLineFromReport } from '../src/game/finreport';

const log = (...a: unknown[]) => console.log(...a);
const d = newGame({ companyName: '财报测试', color: '#333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 4242 });
const c = d.scoutPool[0];
signArtistAction(d, c.id, { ...demandForType(c, 'full360'), advance: demandForType(c, 'full360').advance * 2 });
const a = d.artists[0]; a.fame = 66; a.fans = 900000; a.diehardFans = 200000; d.label.cash += 20_000_000;
setMasterAutopilot(d, true);
const pj = createProjectAction(d, { artistId: a.id, type: 'single', genre: a.genre, theme: a.prefs?.themes[0] ?? '都市', producerId: d.producers[0].id, studioTier: 2, ghostWriter: false, approach: 'standard', autoRelease: false } as never);
const proj = d.projects.find((p) => p.id === pj.projectId) ?? d.projects[d.projects.length - 1];
proj.progress = 99; proj.weeksLeft = 1; advanceWeek(d);
releaseSingleAction(d, proj.id, proj.tracks[0].id, { salesPlan: 'wide', streaming: true, webStore: true, formats: ['digitalSingle', 'cdsingle'], campaignAuto: true } as never);
advanceWeeksAuto(d, 14);
const rep = d.finance.lastWeek!;
const line = weekLineFromReport(rep);
const t = lineTotals(line);
log('lastWeek revenue', Math.round(rep.revenueTotal), 'costs', Math.round(rep.costTotal), 'net', Math.round(rep.net), '| line revSum', t.revSum, 'costSum', t.costSum);
log('rev items', t.revItems.filter((x) => x.value !== 0).map((x) => `${x.name}=${x.value}`).join(' / '));
log('cost items', t.costItems.filter((x) => x.value !== 0).map((x) => `${x.name}=${x.value}`).join(' / '));
log('divisions', JSON.stringify(rep.divisions));
log('history len', d.finance.history.length, 'with lines', d.finance.history.filter((h) => h.lines).length);
log('yearly', JSON.stringify(d.finance.yearly?.map((y) => ({ year: y.year, weeks: y.weeks, rev: y.revenue, costs: y.costs, net: y.net, sales: y.lines.sales, streaming: y.lines.streaming, promo: y.lines.promotion }))));
log('artist trend', a.trend?.length, JSON.stringify(a.trend?.slice(-2)));
log('byRelease', rep.byRelease.slice(0, 3).map((x) => `${x.title} rev ${Math.round(x.revenue)} profit ${Math.round(x.profit)}`).join(' | '));
