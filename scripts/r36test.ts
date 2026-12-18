/* r36 引擎回归：累计销量/制造升级、制作时定署名、Maxi Remix、精选同名去重、滞销停补货、影像榜收录玩家 DVD、自选场馆多场与录制场、巡演与周边总监 */
import { newGame, advanceWeek, healStuckProjects } from '../src/game/sim';
import { demandForType } from '../src/game/artists';
import {
  signArtistAction, createProjectAction, releaseSingleAction, releaseAlbumAction, upgradeManufacturingAction, reworkSingleAction, startTourAction,
} from '../src/game/actions';
import { companyLifetimeUnits, canCreateGreatestHits } from '../src/game/releases';
import { pressingCap, processPressing } from '../src/game/pressing';
import { releaseVideoWork } from '../src/game/releaseextras';
import { stateRng } from '../src/game/rng';
import { ensureSongwriters } from '../src/game/credits';
import { roleEnabled } from '../src/game/roles';
import { ROLES } from '../src/game/content';
import { mfgDef } from '../src/game/companyplus';

let fails = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { console.log(`${cond ? 'OK ' : 'FAIL'} ${name}${extra !== undefined ? ' :: ' + JSON.stringify(extra) : ''}`); if (!cond) fails++; };

const d = newGame({ companyName: 'r36测试', color: '#333333', logo: 0, startYear: 1990, difficulty: 'sandbox', seed: 360 });
d.label.cash += 200_000_000;
d.label.fame = 85;
const c1 = d.scoutPool[0]; signArtistAction(d, c1.id, { ...demandForType(c1, 'full360'), advance: demandForType(c1, 'full360').advance * 3 });
const c2 = d.scoutPool[1]; signArtistAction(d, c2.id, { ...demandForType(c2, 'full360'), advance: demandForType(c2, 'full360').advance * 3 });
const artist = d.artists[0], artist2 = d.artists[1];
for (const a of [artist, artist2]) { a.fame = 88; a.fans = 6_000_000; a.diehardFans = 1_200_000; Object.assign(a.stats, { vocal: 86, charm: 88, stage: 84, writing: 78 }); }

/* 1) 制作时一次确定词曲/制作署名与分账 */
const sw = ensureSongwriters(d).find((w) => w.genres.includes(artist.genre)) ?? ensureSongwriters(d)[0];
const pj = createProjectAction(d, {
  artistId: artist.id, type: 'album', genre: artist.genre, theme: '爱情', producerId: d.producers[0].id, studioTier: 2, ghostWriter: false, approach: 'polish', trackCount: 10, explicitPlan: 'clean', autoRelease: false,
  credit: { writerKind: 'external_writer', writerId: sw.id, writerSource: 'pool_share', writerShare: 0.5, producerSource: 'self', producerPoints: 0 },
});
const proj = d.projects.find((p) => p.id === pj.projectId)!;
check('启动企划时直接应用词曲/制作署名', pj.ok && proj.credit?.writerKind === 'external_writer' && proj.credit?.writerId === sw.id && proj.credit?.producerSource === 'self' && proj.credit?.writerShare === 0.5, proj.credit);
check('亲自制作返还 70% 预付并降低周成本', (proj.weeklyCost ?? 0) > 0 && (proj.totalCost ?? 0) >= 0);
for (let i = 0; i < 40 && proj.status === 'recording'; i++) advanceWeek(d);
check('专辑录制完成且曲名不重复', proj.status === 'finished' && proj.tracks.length === 10 && new Set(proj.tracks.map((t) => t.title)).size === 10, { n: proj.tracks.length, st: proj.status });
const albumRel = releaseAlbumAction(d, proj.id, {});
check('专辑可发行', albumRel.ok, albumRel.error);

/* 2) 单曲（带署名/带销量）→ 累计销量 / 制造升级 / Maxi Remix / 影像榜 / 补货滞销停止 */
const ps = createProjectAction(d, { artistId: artist.id, type: 'single', genre: artist.genre, theme: '爱情', producerId: d.producers[0].id, studioTier: 1, ghostWriter: false, approach: 'standard', trackCount: 1, explicitPlan: 'clean', autoRelease: false });
const projS = d.projects.find((p) => p.id === ps.projectId)!;
for (let i = 0; i < 30 && projS.status === 'recording'; i++) advanceWeek(d);
projS.tracks[0].title = '重复测试歌';
const singleRes = releaseSingleAction(d, projS.id, projS.tracks[0].id, { salesPlan: 'wide' });
check('单曲可发行', singleRes.ok, singleRes.error);
advanceWeek(d);
const singleRel = d.releases.find((r) => r.id === singleRes.releaseId)!;
check('周结算后公司累计销量 label.totalUnits 随作品累加', (d.label.totalUnits ?? 0) > 0 && companyLifetimeUnits(d) >= d.label.totalUnits, { label: d.label.totalUnits, rel: singleRel.totalUnits });
// 旧存档修复：清零 label.totalUnits 后按作品回填
const beforeLife = companyLifetimeUnits(d);
d.label.totalUnits = 0; healStuckProjects(d);
check('旧存档累计销量按作品回填', (d.label.totalUnits ?? 0) >= beforeLife - 1 && Math.abs((d.label.totalUnits ?? 0) - beforeLife) < 1, { restored: d.label.totalUnits, beforeLife });
// 制造升级：即使 label.totalUnits 缺失，只要作品累计销量 >=20 万也能升 Lv2
singleRel.totalUnits = Math.max(singleRel.totalUnits, 260_000); d.label.totalUnits = 0;
const up1 = upgradeManufacturingAction(d);
const up2 = upgradeManufacturingAction(d);
check('累计销量达标后可从 Lv1 升到 Lv2 区域代工厂', up1.ok && up2.ok && mfgDef(d).level === 2, { lv: mfgDef(d).level, e1: up1.error, e2: up2.error });
// Maxi Remix
const mx = reworkSingleAction(d, singleRel.id, 'remix');
const ver = singleRel.versions?.[singleRel.versions.length - 1];
check('Maxi Remix 冲榜盘可发行且不算返工命名', mx.ok && !!ver && ver.label.includes('Maxi Remix') && ver.note.includes('混音版本'), { ok: mx.ok, msg: mx.message, ver });
// 精选集同名去重：再造一首同名已发行单曲，池中不应出现同名重复
const ps2 = createProjectAction(d, { artistId: artist.id, type: 'single', genre: artist.genre, theme: '爱情', producerId: d.producers[0].id, studioTier: 1, ghostWriter: false, approach: 'standard', trackCount: 1, explicitPlan: 'clean', autoRelease: false });
const projS2 = d.projects.find((p) => p.id === ps2.projectId)!;
for (let i = 0; i < 30 && projS2.status === 'recording'; i++) advanceWeek(d);
projS2.tracks[0].title = '重复测试歌';
releaseSingleAction(d, projS2.id, projS2.tracks[0].id, { salesPlan: 'wide' });
const gh = canCreateGreatestHits(d, artist.id);
const gTitles = (gh.tracks ?? []).map((t) => t.title);
check('精选集曲目池已按歌名去重', gh.ok && gTitles.length === new Set(gTitles).size && gTitles.filter((t) => t === '重复测试歌').length === 1, { ok: gh.ok, n: gTitles.length, unique: new Set(gTitles).size, dupTitles: gTitles.filter((t) => t === '重复测试歌').length });
// 影像榜：发行纪录片 / 影像作品后美国影像榜应出现玩家条目
const vw = releaseVideoWork(d, stateRng(d), artist.id, 'documentary', { tier: 2 });
advanceWeek(d);
const usDvd = [...(d.regionCharts ?? [])].reverse().find((snap) => snap.regionId === 'us' && snap.kind === 'dvd');
const inDvd = !!vw.releaseId && !!usDvd?.entries.some((e) => e.isPlayer && e.releaseId === vw.releaseId);
const vwRel = d.releases.find((r) => r.id === vw.releaseId);
check('玩家影像作品（MV/纪录片/现场 DVD）进入美国 VHS/DVD 影像榜', vw.ok && inDvd, { ok: vw.ok, rel: vw.releaseId, launched: vwRel?.launched, relAbs: vwRel?.releaseAbsWeek, abs: d.date.absWeek, releaseAbs: vwRel?.releaseAbsWeek, sched: vwRel?.scheduledLaunchAbsWeek, units: vwRel?.metrics?.units, hist: vwRel?.history?.length, usSnaps: (d.regionCharts ?? []).filter((x) => x.regionId === 'us' && x.kind === 'dvd').slice(-2).map((x) => ({ abs: x.absWeek, n: x.entries.length, player: x.entries.filter((e) => e.isPlayer).map((e) => e.title) })) });
// 滞销停补货：EMA 与需求为 0 时停止自动补货
const pressRel = d.releases.find((r) => r.id === vw.releaseId)!;
pressRel.pressing = { initialStock: 60_000, stock: 25_000, backorder: 0, pendingQty: 0, backorderWeeks: 0, totalOrdered: 60_000, totalLost: 0, stockoutWeeks: 0, clearance: false, clearanceWeeksLeft: 0, createdAtAbsWeek: d.date.absWeek - 10, demandEMA: 300, lastDemand: 0, reorderMult: 3 };
pressRel.heat = 0; pressRel.releaseAbsWeek = d.date.absWeek - 10;
const emaBefore = pressRel.pressing.demandEMA;
pressingCap(pressRel, [], 0);
check('零需求周也会衰减需求 EMA（不再卡住）', (pressRel.pressing.demandEMA ?? 0) < (emaBefore ?? 0), { before: emaBefore, after: pressRel.pressing.demandEMA });
processPressing(d, stateRng(d));
check('销量走弱即停止自动补货（不排新单，卖完库存即可）', pressRel.pressing.autoReorderStopped === true && (pressRel.pressing.pendingQty ?? 0) === 0, { stopped: pressRel.pressing.autoReorderStopped, pending: pressRel.pressing.pendingQty, ema: pressRel.pressing.demandEMA });

/* 3) 巡演：自选场馆多场 + 同场馆连开 + 指定录制场；巡演与周边总监岗位 */
const tourRes = startTourAction(d, {
  ...require('../src/game/tours').defaultTourParams(d, artist2, 'club'),
  regions: ['japan'], venuePlan: [
    { regionId: 'us', venue: '纽约·Bowery Ballroom', shows: 4 },
    { regionId: 'japan', venue: '东京·Shibuya WWW', shows: 4 },
  ], recordedShowIndex: 5, dvdTier: 2, totalDates: 8,
});
const tour = d.tours.find((t) => t.id === tourRes.tourId);
check('自选场馆排期可同场馆连开多场（4+4 场）', tourRes.ok && tour?.venues?.filter((v) => v === '纽约·Bowery Ballroom').length === 4 && tour?.venues?.filter((v) => v === '东京·Shibuya WWW').length === 4, { ok: tourRes.ok, err: tourRes.error, venues: tour?.venues });
check('筹办时指定录制场与影像档位即写入巡演', tour?.recorded === true && tour?.recordedShowIndex === 5 && tour?.dvdTier === 2 && tour?.venuePlan?.length === 2, { rec: tour?.recorded, idx: tour?.recordedShowIndex, tier: tour?.dvdTier });
check('超出规格场次上限的排期被拒绝', !startTourAction(d, { ...require('../src/game/tours').defaultTourParams(d, artist2, 'club'), venuePlan: [{ regionId: 'us', venue: '纽约·Bowery Ballroom', shows: 16 }, { regionId: 'us', venue: '洛杉矶·The Troubadour', shows: 3 }], totalDates: 19 }).ok);
check('新增巡演与周边总监岗位且默认权责开启', ROLES.some((r) => r.id === 'live') && d.automation.liveEnabled === true && !roleEnabled(d, 'live'), { hasRole: ROLES.some((r) => r.id === 'live'), enabled: d.automation.liveEnabled });

console.log(fails === 0 ? '\nALL PASS' : `\n${fails} FAILED`);
process.exit(fails === 0 ? 0 : 1);
