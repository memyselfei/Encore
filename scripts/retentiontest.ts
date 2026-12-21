/* 榜单历史留存测试：跨 3 年后 US 周榜 + 地区 18 榜全部周次仍可解码浏览 */
import { newGame, advanceWeeksAuto, advanceWeek } from '../src/game/sim';
import { signArtistAction, setMasterAutopilot, createProjectAction, releaseSingleAction } from '../src/game/actions';
import { demandForType } from '../src/game/artists';
import { listUSWeeks, getUSWeekByAbs, getUSArchivedYear, regionWeekList, getRegionWeekSnapshot, getRegionArchivedYear, chartRetentionStats } from '../src/game/chartarchive';

const log = (...a: unknown[]) => console.log(...a);
const d = newGame({ companyName: '留存测试', color: '#333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 8282 });
const c = d.scoutPool[0];
signArtistAction(d, c.id, { ...demandForType(c, 'full360'), advance: demandForType(c, 'full360').advance * 2 });
const a = d.artists[0]; a.fame = 70; a.fans = 1200000; a.diehardFans = 250000; d.label.cash += 30_000_000;
setMasterAutopilot(d, true);
const pj = createProjectAction(d, { artistId: a.id, type: 'single', genre: a.genre, theme: a.prefs?.themes[0] ?? '都市', producerId: d.producers[0].id, studioTier: 2, ghostWriter: false, approach: 'standard', autoRelease: false } as never);
const proj = d.projects.find((p) => p.id === pj.projectId) ?? d.projects[d.projects.length - 1];
proj.progress = 99; proj.weeksLeft = 1; advanceWeek(d);
releaseSingleAction(d, proj.id, proj.tracks[0].id, { salesPlan: 'wide', streaming: true, formats: ['digitalSingle', 'cdsingle'], campaignAuto: true } as never);
// 常规周事件恢复后会弹出待决事件导致 advanceWeeksAuto 提前停在决策点；本脚本只测榜单历史留存，直接推进完整 112 周并清空待决事件
for (let i = 0; i < 52 * 2 + 8; i++) { advanceWeek(d); if (d.pendingEvents.length) d.pendingEvents = []; }
const s = d as any;
log('date now', s.date.year, 'W', s.date.week);
log('US archive years', Object.keys(s.charts.archiveUS ?? {}).join(','), '| weeklyArchive len', s.charts.weeklyArchive.length);
const w2020 = getUSArchivedYear(s, 2020);
log('US 2020 decoded weeks', w2020?.length, '| W10 singles', w2020?.[9]?.singles.length, 'albums', w2020?.[9]?.albums.length, '| top single:', w2020?.[9]?.singles[0]?.title, '—', w2020?.[9]?.singles[0]?.artist, 'points', Math.round(w2020?.[9]?.singles[0]?.points ?? 0), '| has cover', !!w2020?.[9]?.singles[0]?.cover);
const refs = listUSWeeks(s);
log('US week list total', refs.length, '| archived refs', refs.filter((r) => r.archived).length, '| sample old', JSON.stringify(refs.find((r) => r.year === 2020 && r.week === 5)));
const oldWeek = refs.find((r) => r.year === 2020 && r.week === 10)!;
const dec = getUSWeekByAbs(s, oldWeek.absWeek);
log('getUSWeekByAbs 2020W10', dec?.year, dec?.week, 'rows', dec?.singles.length, 'first', dec?.singles[0]?.title);
// player's release appears in archived weeks?
const mineInArch = getUSArchivedYear(s, 2020)?.some((w) => w.singles.some((r: any) => r.isPlayer));
log('player single found in 2020 archived US singles?', mineInArch);

// region charts
const regKeys = Object.keys(s.regionChartsArchive ?? {});
log('region archive keys', regKeys.length, '| sample', regKeys.slice(0, 4).join(' | '), '| indexes', Object.keys(s.regionChartsWeeks ?? {}).length);
const jpList = regionWeekList(s, 'japan', 'single');
log('japan:single all weeks', jpList.length, 'archived', jpList.filter((r) => r.archived).length);
const oldJp = jpList.find((r) => r.year === 2020 && r.week === 10)!;
const jpSnap = getRegionWeekSnapshot(s, 'japan', 'single', oldJp.absWeek);
log('japan 2020W10 decoded', jpSnap?.entries.length, 'entries | top:', jpSnap?.entries[0]?.title, '—', jpSnap?.entries[0]?.artist, jpSnap?.entries[0]?.units);
const krList = regionWeekList(s, 'korea', 'combined');
const krOld = krList.find((r) => r.year === 2020 && r.week === 20)!;
log('korea:combined 2020W20', getRegionWeekSnapshot(s, 'korea', 'combined', krOld.absWeek)?.entries.slice(0, 2).map((e) => `${e.pos}.${e.title}(${e.units})`).join(' | '));
const usDvdList = regionWeekList(s, 'us', 'dvd');
log('us:dvd all weeks', usDvdList.length, '| tour weeks', regionWeekList(s, 'global', 'tour').length);
const curJp = jpList.filter((r) => !r.archived);
log('japan current in-state weeks', curJp.length, 'latest', curJp[0]?.year, curJp[0]?.week);
log('stats', JSON.stringify(chartRetentionStats(s)));
log('state KB', Math.round(JSON.stringify(d).length / 1024), '| regionArtistBest keys', Object.keys(s.regionArtistBest ?? {}).length, '| regionNo1Weeks', JSON.stringify(s.regionNo1Weeks ?? {}));
const t0 = performance.now(); getUSArchivedYear(s, 2020); getRegionArchivedYear(s, 'japan', 'single', 2020); log('decode cached ms', (performance.now() - t0).toFixed(2));
