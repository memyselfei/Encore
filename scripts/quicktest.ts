/* 巡演 2.0 等新功能的快速引擎测试 */
import { newGame, advanceWeek } from '../src/game/sim';
import { signArtistAction, setMasterAutopilot, startTourAction, tourAdjustPriceAction, tourSetVocalModeAction, tourSignSponsorAction, tourRecordShowAction, cancelTourAction } from '../src/game/actions';
import { demandForType } from '../src/game/artists';
import { defaultTourParams, VOCAL_MODES, tourSponsorsForYear } from '../src/game/tours';

const log = (...a: unknown[]) => console.log(...a);
const d = newGame({ companyName: '巡演测试', color: '#333333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 777 });
const cand = d.scoutPool[0];
const base = demandForType(cand, 'full360');
log('sign', signArtistAction(d, cand.id, { ...base, advance: base.advance * 2 }).ok);
const a = d.artists[0];
setMasterAutopilot(d, true);
a.fame = 78; a.diehardFans = Math.max(a.diehardFans, 250000); a.fans = Math.max(a.fans, 1200000); a.energy = 100; d.label.cash += 20_000_000;
const tp = defaultTourParams(d, a, 'arena');
const res = startTourAction(d, { ...tp, regions: ['japan'], productionLevel: 5, rehearsalWeeks: 0, totalDates: 16, vocalMode: 'lipsync', sponsor: { id: 'drink' } as never, purpose: 'era', recordedShowIndex: 1, dvdTier: 2 });
log('start tour', res.ok, res.error ?? res.message);
const tour = d.tours[0];
log('tour fields', tour.purpose, tour.vocalMode, 'liveRep', tour.liveRep, 'sponsor', tour.sponsor?.name, 'recorded', tour.recorded, tour.recordedShowIndex, tour.dvdTier);
log('suggested', tour.suggestedPrice, 'ticket', tour.ticketPrice);
// 调价 & 改姿态
log('price up', tourAdjustPriceAction(d, tour.id, Math.round(tour.suggestedPrice * 1.25)).message);
log('vocal -> live', tourSetVocalModeAction(d, tour.id, 'live').ok);
// 先跑 3 周 lipsync 看抓包，再切回 live
tourSetVocalModeAction(d, tour.id, 'lipsync');
for (let i = 0; i < 4; i++) advanceWeek(d);
tourSetVocalModeAction(d, tour.id, 'live');
for (let i = 0; i < 3; i++) advanceWeek(d);
log('showLogs', (tour.showLogs ?? []).length, (tour.showLogs ?? []).slice(0, 5).map((g) => `#${g.dateIndex} r${g.rating} ${g.vocalMode}${g.incident ? '!' + g.incident : ''} @${g.venue ?? ''}`).join(' | '));
log('liveRep', tour.liveRep, 'avgRating', tour.avgRating.toFixed(1), 'sponsor now', tour.sponsor?.name ?? 'null', 'companyProfit', Math.round(tour.companyProfit), 'energy', Math.round(a.energy));
const lastRep = d.finance.lastWeek;
log('report sponsorRevenue', lastRep?.sponsorRevenue, 'bookingRevenue', Math.round(lastRep?.bookingRevenue ?? 0));
// 取消测试：另起一个短巡演（同艺人已在巡演，所以新建一个小号测试取消）
const before = d.label.cash;
advanceWeek(d);
// 赞助商是否可重新签
tourSetVocalModeAction(d, tour.id, 'slack');
for (let i = 0; i < 3; i++) advanceWeek(d);
log('after slack', (tour.showLogs ?? []).slice(-4).map((g) => `r${g.rating}${g.incident ? '!' + g.incident : ''}`).join(' '), 'liveRep', tour.liveRep, 'profit', Math.round(tour.companyProfit));

// 取消赔偿测试
const d2 = newGame({ companyName: '取消测试', color: '#333333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 778 });
const c2 = d2.scoutPool[0];
signArtistAction(d2, c2.id, { ...demandForType(c2, 'full360'), advance: demandForType(c2, 'full360').advance * 2 });
const a2 = d2.artists[0]; a2.fame = 78; a2.diehardFans = 250000; a2.fans = 1200000; d2.label.cash += 20_000_000;
const tp2 = defaultTourParams(d2, a2, 'arena');
startTourAction(d2, { ...tp2, productionLevel: 5, rehearsalWeeks: 0, totalDates: 20, purpose: 'era', sponsor: { id: 'drink' } as never });
const t2 = d2.tours[0];
advanceWeek(d2); advanceWeek(d2);
const cashBefore = d2.label.cash;
const cr = cancelTourAction(d2, t2.id);
log('cancel', cr.ok, cr.message, 'cash delta', Math.round(d2.label.cash - cashBefore), 'status', t2.status);

// Farewell 隐退测试
const d3 = newGame({ companyName: '隐退测试', color: '#333333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 779 });
const c3 = d3.scoutPool[0];
signArtistAction(d3, c3.id, { ...demandForType(c3, 'full360'), advance: demandForType(c3, 'full360').advance * 2 });
const a3 = d3.artists[0]; a3.fame = 85; a3.diehardFans = 300000; a3.fans = 1800000; d3.label.cash += 30_000_000;
const tp3 = defaultTourParams(d3, a3, 'theater');
const fr = startTourAction(d3, { ...tp3, productionLevel: 5, rehearsalWeeks: 0, totalDates: 10, purpose: 'farewell', vocalMode: 'live' });
log('farewell start', fr.ok, fr.error ?? fr.message, d3.tours[0]?.name);
let guard = 0;
while (d3.tours[0] && d3.tours[0].status !== 'completed' && guard++ < 20) { advanceWeek(d3); if (guard > 12) setMasterAutopilot(d3, true); }
log('farewell done', d3.tours[0]?.status, 'artists left', d3.artists.length, 'alumni', d3.alumni.length, 'alumniName', d3.alumni[0]?.name, 'news', d3.news.slice(0, 2).map((n) => n.title).join(' || '));

// 无业赞助/体力对比
log('VOCAL', Object.values(VOCAL_MODES).map((v) => `${v.name}:${v.energyMult}/${v.ratingMod}`).join(' '), 'sponsors', tourSponsorsForYear(2020).map((s) => `${s.name}:${s.upfront}`).join(' '));
