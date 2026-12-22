/* r61 回归：深度 ATRL 论坛 + 专辑 filler 量产
 * 1) filler 量产守卫：单曲 / 现场 / 混音 / 已定档 / 未完成 / 离队 / 数量边界 / 曲目上限 / 现金不足
 * 2) filler 预览与成本：单价随曲目数递增、总价、预计质量 / 抓耳区间、均质 / 整体性 / filler 占比 / EP→专辑升格
 * 3) 真实量产：曲目追加 / filler 标记 / 质量与抓耳封顶 / 无火花 / 唯一曲名 / 整体性下降 / 快乐下降 / 扣费 / 日志与新闻
 * 4) filler 不可作为单曲：unsingledTracks 排除、createSingleRelease / releaseSingleAction 拒绝
 * 5) 乐评：albumScorecard 的 fillerRatio 明确计入 filler 标记并拉低质量
 * 6) ATRL 深度：HDD 销量预测（开盘 / 命中 / 高估 / 低估）、Rate 2.0（逐曲 / 选票 / 11 / 0 / filler 低分）、
 *    ATRL Official Chart、Billboard 周榜楼、Fan Bases、Best Of / Grammys 年度盘点（第 52 周触发、幂等、无作品年份） */
import { newGame, advanceWeek } from '../src/game/sim';
import { batchProduceFillerAction, releaseSingleAction } from '../src/game/actions';
import {
  FILLER_HOOK_CAP, FILLER_QUALITY_CAP, batchProduceFiller, createAlbumCollection, fillerBatchBlocker, fillerBatchPreview,
  fillerUnitCost, unsingledTracks, addTrackCost, COLLECTION_ALBUM_MAX_TRACKS,
} from '../src/game/projects';
import { createSingleRelease } from '../src/game/releases';
import { albumScorecard } from '../src/game/workscore';
import {
  CHART_GLOSSARY, artistFanBases, createCommunityState, ensureCommunity, predictedDebutFor, prepareCommunityPredictions,
  processCommunityWeek, weeklyBillboardTop, weeklyOfficialChart,
} from '../src/game/community';
import { makeRng } from '../src/game/rng';
import type { Artist, ChartRow, CommunityPrediction, GameState, Project, Release, Track } from '../src/game/types';

let fails = 0; let oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => {
  if (cond) oks++; else fails++;
  console.log(`${cond ? 'OK ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`);
};
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const near = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) <= eps;

function baseWorld(seed: number, startYear = 2000) {
  const d = newGame({ companyName: 'r61', color: '#333333', logo: 0, startYear, difficulty: 'sandbox', seed });
  d.label.cash = 50_000_000;
  return d;
}
function addArtist(d: GameState, patch: Partial<Artist> = {}, id = 'a_r61'): Artist {
  const a = clone(d.scoutPool[0].artist);
  a.id = id; a.name = '测试歌手_' + id; a.kind = 'solo'; a.traits = []; a.conditions = []; a.energy = 90; a.stress = 10; a.happiness = 65; a.fatigue = 0; a.creativity = 60;
  a.fame = 64; a.fans = 1_600_000; a.diehardFans = 320_000; a.publicRep = 60; a.fandomRep = 60; a.buzz = 25; a.policy = 'manual'; a.assignment = 'rest'; a.agentId = null; a.autoProduce = false;
  a.tourId = null; a.booking = null; a.promoCycle = null; a.training = null; a.rehab = null; a.reinvention = null; a.mediaPenaltyWeeks = 0; a.cooldowns = {};
  a.peakTier = 1; a.statusId = 'small'; a.history = { weeks: 0, singlesReleased: 0, albumsReleased: 0, no1Singles: 0, top10Singles: 0, bestSinglePeak: null, bestAlbumPeak: null, awards: 0, totalRevenue: 0, totalUnits: 0 };
  a.contract = { ...a.contract, type: 'full360', startYear: d.date.year, endAbsWeek: d.date.absWeek + 52 * 6, advance: 0, royalty: 0.15, publishingShare: 0.5, bookingShare: 0.25, recouped: 0, albumsRequired: 0, albumsDelivered: 0, albumDeliveryReleaseIds: [] };
  Object.assign(a, patch);
  d.artists.push(a);
  return d.artists[d.artists.length - 1];
}
let fakeSeq = 1;
function mkTrack(i: number, over: Partial<Track> = {}): Track {
  return { id: `tk_r61_${fakeSeq++}`, title: `真实曲目 ${i}`, trackNo: i, quality: 82, hook: 78, durationSec: 210, note: '正式录制', genre: 'pop', producerId: 'pr0', producerName: '测试制作人', ...over } as Track;
}
function fakeProject(d: GameState, artistId: string, over: Partial<Project> = {}): Project {
  const p = {
    id: 'p_r61_' + fakeSeq++, artistId, title: '测试专辑', type: 'ep', genre: 'pop', theme: '爱情', status: 'finished',
    collection: true, tracks: [], trackCount: 0, cohesion: 80, weeklyCost: 0, totalCost: 120000, mastered: false,
    producerId: d.producers[0]?.id ?? 'pr0', studioTier: 1, ghostWriter: false, approach: 'standard', explicitPlan: 'clean',
    funnel: 0, preHype: 0, preSinglesReleased: 0, notes: [], createdAbsWeek: d.date.absWeek, createdYear: d.date.year,
    cover: { palette: 1, pattern: 1, font: 0, shape: 0 }, variant: undefined, releaseId: undefined, ...over,
  } as unknown as Project;
  p.tracks.forEach((t, i) => { t.trackNo = i + 1; });
  p.trackCount = p.tracks.length;
  d.projects.push(p);
  return d.projects[d.projects.length - 1];
}
function fakeRelease(d: GameState, artistId: string, over: Partial<Release> = {}): Release {
  const r = {
    id: `rl_r61_${fakeSeq++}`, artistId, projectId: '', trackIds: [], title: '测试单曲', genre: 'pop', kind: 'single',
    formats: ['digitalSingle'], prices: {}, streaming: true, priceTier: 'standard', campaign: { auto: false, levels: {} },
    heat: 50, radioMomentum: 0.1, weeksSinceRelease: 1, metrics: {}, history: [], peakSingle: null, peakAlbum: null,
    weeksOnChart: 0, weeksAtNo1: 0, lastSinglePos: null, lastAlbumPos: null, chartPoints: 0, totalPoints: 0, chartRun: [],
    releaseAbsWeek: d.date.absWeek, releaseYear: d.date.year, launched: true, isHoliday: false, singleRole: 'standalone', certMult: 1, explicitLevel: 'clean', category: 'standard',
    totalUnits: 0, totalStreams: 0, totalVideoStreams: 0, totalAirplay: 0, totalCertUnits: 0, totalClubUnits: 0, totalRevenue: 0, totalCost: 0, totalRoyalties: 0, lastCertLevel: 0,
    ...over,
  } as unknown as Release;
  d.releases.push(r);
  return d.releases[d.releases.length - 1];
}
function chartRow(pos: number, over: Partial<ChartRow> = {}): ChartRow {
  return { pos, id: `row_r61_${pos}`, title: `Row ${pos}`, artist: `Artist ${pos}`, labelId: 'RIVAL', labelName: '对手厂牌', genre: 'pop', isPlayer: false, points: 120000 - pos * 2000, lastPos: pos, peak: pos, weeks: 2, ...over } as ChartRow;
}

/* ============================== 1) filler 守卫 ============================== */
{
  const d = baseWorld(6100);
  const a = addArtist(d, { id: 'a_guard' });
  const single = fakeProject(d, a.id, { collection: false, type: 'single', tracks: [mkTrack(1)] });
  const live = fakeProject(d, a.id, { variant: 'live' });
  const remix = fakeProject(d, a.id, { variant: 'remix' });
  const scheduled = fakeProject(d, a.id, { releaseId: 'rl_x', tracks: [mkTrack(1)] });
  const recording = fakeProject(d, a.id, { status: 'recording' });
  const full = fakeProject(d, a.id, { tracks: Array.from({ length: COLLECTION_ALBUM_MAX_TRACKS }, (_, i) => mkTrack(i + 1)) });
  const okP = fakeProject(d, a.id, { tracks: [mkTrack(1), mkTrack(2)] });
  const ghost = fakeProject(d, 'a_left', {});
  check('守卫：单曲 / 现场 / 混音 / 已定档 / 录制中的企划都不能量产 filler', !!fillerBatchBlocker(d, single, 1) && !!fillerBatchBlocker(d, live, 1) && !!fillerBatchBlocker(d, remix, 1) && !!fillerBatchBlocker(d, scheduled, 1) && !!fillerBatchBlocker(d, recording, 1), [fillerBatchBlocker(d, single, 1), fillerBatchBlocker(d, scheduled, 1)]);
  check('守卫：数量 < 1 / 非整数边界 / 单次超过 8 首 / 曲目已满 24 首 / 艺人已离队 均被拒绝', !!fillerBatchBlocker(d, okP, 0) && !!fillerBatchBlocker(d, okP, 9) && !!fillerBatchBlocker(d, full, 1) && !!fillerBatchBlocker(d, ghost, 1) && !!batchProduceFiller(d, makeRng(1), full.id, 1).error, { zero: fillerBatchBlocker(d, okP, 0), nine: fillerBatchBlocker(d, okP, 9), full: fillerBatchBlocker(d, full, 1), ghost: fillerBatchBlocker(d, ghost, 1) });
  const nearFull = fakeProject(d, a.id, { tracks: Array.from({ length: 22 }, (_, i) => mkTrack(i + 1)) });
  check('守卫：曲目上限 24 首——22 首时最多补 2 首，补 3 首被拒且提示上限', fillerBatchBlocker(d, nearFull, 2) === null && !!fillerBatchBlocker(d, nearFull, 3), fillerBatchBlocker(d, nearFull, 3));
  const poor = clone(d) as GameState; poor.label.cash = 100;
  const pr = poor.projects.find((p) => p.id === okP.id)!;
  check('守卫：现金不足时拒绝并提示所需金额', !!batchProduceFiller(poor, makeRng(2), pr.id, 2).error?.includes('现金不足'), batchProduceFiller(poor, makeRng(2), pr.id, 2).error);
}

/* ============================== 2) filler 预览 / 成本 ============================== */
{
  const d = baseWorld(6101, 2020);
  const a = addArtist(d, { id: 'a_prev' });
  const five = fakeProject(d, a.id, { type: 'ep', cohesion: 82, tracks: [mkTrack(1), mkTrack(2), mkTrack(3), mkTrack(4), mkTrack(5)] });
  const unit0 = fillerUnitCost(d, five, 0), unit1 = fillerUnitCost(d, five, 1);
  check('成本：filler 单价随已有曲目数每首递增约 4%（四舍五入到 $50），且明显低于正式加录成本', unit1 > unit0 && near(unit1 / unit0, 1.04, 0.025) && unit0 < addTrackCost(d, five, d.producers[0]) * 0.7, { unit0, unit1, addTrackCost: addTrackCost(d, five, d.producers[0]) });
  const pv = fillerBatchPreview(d, five, 3);
  const pvTotal = unit0 + unit1 + fillerUnitCost(d, five, 2);
  check('预览：5 首 EP 补 3 首 → 共 8 首、自动升格为专辑、filler 占比 37.5%、总价为单价之和', pv.ok && pv.tracksNow === 5 && pv.tracksAfter === 8 && pv.typeNow === 'ep' && pv.typeAfter === 'album' && pv.upgradesToAlbum && near(pv.fillerRatioAfter, 0.375, 0.01) && pv.totalCost === pvTotal, { pv, pvTotal });
  check('预览：预计均质 / 整体性均下降（均质 82 → 估计值低于 82，整体性 82 → 74），预计质量 / 抓耳在封顶之内', pv.avgQualityNow === 82 && pv.avgQualityAfter < 80 && pv.avgQualityAfter >= Math.round(((82 * 5 + pv.estQuality * 3) / 8) * 10) / 10 - 0.1 && pv.cohesionNow === 82 && pv.cohesionAfter === 74 && pv.estQuality >= 26 && pv.estQuality <= FILLER_QUALITY_CAP && pv.estHook >= 24 && pv.estHook <= FILLER_HOOK_CAP && pv.estQualityMin < pv.estQuality && pv.estQualityMax <= FILLER_QUALITY_CAP, pv);
  check('预览：maxCount = 单次上限 8（曲目空位足够时）', pv.maxCount === 8, pv.maxCount);
  const pvBad = fillerBatchPreview(d, five, 9);
  check('预览：非法数量返回 ok=false 与错误原因，但仍给出当前统计', !pvBad.ok && !!pvBad.error, pvBad.error);
}

/* ============================== 3) 真实量产 ============================== */
{
  const d = baseWorld(6102, 2020);
  d.label.cash = 20_000_000;
  const a = addArtist(d, { id: 'a_prod', happiness: 64 });
  const tracks = Array.from({ length: 5 }, (_, i) => mkTrack(i + 1, { quality: 84, hook: 80 }));
  const trackIds5 = tracks.map((t) => t.id);
  const proj = fakeProject(d, a.id, { type: 'ep', cohesion: 82, tracks, totalCost: 200000 });
  const costExpected = fillerUnitCost(d, proj, 0) + fillerUnitCost(d, proj, 1) + fillerUnitCost(d, proj, 2);
  const cash0 = d.label.cash;
  const res = batchProduceFillerAction(d, proj.id, 3);
  const p = d.projects.find((x) => x.id === proj.id)!;
  const added = p.tracks.slice(5);
  check('量产成功：一次补录 3 首、共 8 首、EP 自动升格专辑、扣费与累计投入正确', res.ok && res.added === 3 && p.tracks.length === 8 && p.trackCount === 8 && p.type === 'album' && d.label.cash === cash0 - costExpected && p.totalCost === 200000 + costExpected && res.cost === costExpected, { ok: res.ok, added: res.added, cost: res.cost, expected: costExpected, type: p.type });
  check('filler 曲目：全部标记 filler=true、无火花、质量 ≤ 72 / 抓耳 ≤ 68、曲名唯一、序号连续', added.length === 3 && added.every((t) => t.filler === true && t.spark == null && t.quality <= FILLER_QUALITY_CAP && t.hook <= FILLER_HOOK_CAP && t.quality >= 22 && t.hook >= 20 && t.note.includes('量产 filler')) && new Set(p.tracks.map((t) => t.title)).size === 8 && p.tracks.every((t, i) => t.trackNo === i + 1), added.map((t) => ({ title: t.title, q: t.quality, h: t.hook })));
  check('filler 代价：整体性按加权平均下降（82 → 约 74）、艺人快乐每首 -0.25、母带精修状态重置', p.cohesion < 82 && p.cohesion >= 70 && near(a.happiness, 64 - 0.75, 1e-6) && p.mastered === false, { cohesion: p.cohesion, happiness: a.happiness });
  check('量产日志与新闻：企划 notes 记录数量 / 均质 / 花费，新闻标题含「量产 3 首 filler」', p.notes.some((n) => n.text.includes('量产 filler ×3')) && d.news.some((n) => n.title.includes('量产 3 首 filler') && (n.text ?? '').includes('fillerRatio')), p.notes[p.notes.length - 1]?.text);
  // 继续补到 24 首上限
  const d2 = clone(d) as GameState;
  const p2 = d2.projects.find((x) => x.id === proj.id)!;
  const r1 = batchProduceFiller(d2, makeRng(11), p2.id, 8); // 8 → 16
  const r2 = batchProduceFiller(d2, makeRng(12), p2.id, 8); // 16 → 24
  const r3 = batchProduceFiller(d2, makeRng(13), p2.id, 1); // 24 → 拒绝
  check('曲目上限：连续补录到 24 首后停止，再补被拒', r1.ok && r2.ok && p2.tracks.length === 24 && !r3.ok && !!r3.error?.includes('已收满'), { len: p2.tracks.length, err: r3.error });

  // 4) filler 不可作为单曲
  const fillerTrack = added[0];
  const before = d.releases.length;
  const cRng = makeRng(21);
  const blocked = createSingleRelease(d, cRng, p.id, fillerTrack.id, { salesPlan: 'wide', streaming: true, formats: ['digitalSingle'] } as any);
  const blockedAct = releaseSingleAction(d, p.id, fillerTrack.id, { salesPlan: 'wide', streaming: true, formats: ['digitalSingle'] } as any);
  check('filler 不可作为单曲：createSingleRelease / releaseSingleAction 均拒绝并提示不能作为单曲', !blocked.ok && !!blocked.error?.includes('filler') && !blockedAct.ok && !!blockedAct.error?.includes('filler') && d.releases.length === before, { direct: blocked.error, act: blockedAct.error });
  const uns = unsingledTracks(d, p);
  check('可打单曲目列表排除 filler：8 首中仅 5 首正式曲目可选（未打单）', uns.length === 5 && uns.every((t) => !t.filler) && uns.map((t) => t.id).sort().join(',') === trackIds5.slice().sort().join(','), { uns: uns.map((t) => t.title), ids: trackIds5 });
  // 正式曲目仍可正常发行单曲（作为对照）
  const okSingle = createSingleRelease(clone(d) as GameState, makeRng(22), p.id, tracks[0].id, { salesPlan: 'wide', streaming: true, formats: ['digitalSingle'] } as any);
  check('对照：同专辑的正式录制曲目仍可正常筹备单曲', okSingle.ok && !!okSingle.release?.id, okSingle.error);

  // 5) 乐评 fillerRatio
  const dS = baseWorld(6103);
  const aS = addArtist(dS, { id: 'a_score' });
  const realTracks = Array.from({ length: 4 }, (_, i) => mkTrack(i + 1, { quality: 85, hook: 80 }));
  const fillerTracks = Array.from({ length: 4 }, (_, i) => mkTrack(i + 5, { quality: 66, hook: 60, filler: true }));
  const pClean = fakeProject(dS, aS.id, { id: 'p_clean', type: 'album', tracks: realTracks.map((t) => ({ ...t })) });
  const pMixed = fakeProject(dS, aS.id, { id: 'p_mixed', type: 'album', tracks: [...realTracks.map((t) => ({ ...t })), ...fillerTracks] });
  const rClean = fakeRelease(dS, aS.id, { id: 'rl_clean', projectId: pClean.id, kind: 'album', title: '无 filler 专辑', totalUnits: 300000, peakAlbum: 1, weeksOnChart: 20, totalCertUnits: 300000, review: { mediaScore: 80, userScore: 8.2, outlet: 'x', quote: 'y', mediaLabel: 'z' } as any, history: [{ absWeek: 0, year: 2000, week: 1, units: 100000, streamsTotal: 0, airplay: 0, revenue: 1, profit: 1, heat: 70, albumPos: 1 }] as any });
  const rMixed = fakeRelease(dS, aS.id, { id: 'rl_mixed', projectId: pMixed.id, kind: 'album', title: '含 filler 专辑', totalUnits: 300000, peakAlbum: 1, weeksOnChart: 20, totalCertUnits: 300000, review: { mediaScore: 80, userScore: 8.2, outlet: 'x', quote: 'y', mediaLabel: 'z' } as any, history: [{ absWeek: 0, year: 2000, week: 1, units: 100000, streamsTotal: 0, airplay: 0, revenue: 1, profit: 1, heat: 70, albumPos: 1 }] as any });
  const scClean = albumScorecard(dS, rClean), scMixed = albumScorecard(dS, rMixed);
  check('乐评 fillerRatio：4 首 85 分 + 4 首 66 分 filler → fillerRatio = 0.5（即使 66 分未低于旧阈值也计入）', scClean.fillerRatio === 0 && scMixed.fillerRatio === 0.5, { clean: scClean.fillerRatio, mixed: scMixed.fillerRatio });
  check('乐评质量：加入 4 首 filler 后专辑均质、深曲均分与质量分清零式下降（质量分至少低 8 分）', scMixed.avgTrackQuality === 76 && scMixed.avgTrackQuality < scClean.avgTrackQuality && scMixed.quality <= scClean.quality - 8 && scMixed.deepAvg < scClean.deepAvg, { cleanQ: scClean.quality, mixedQ: scMixed.quality, cleanAvg: scClean.avgTrackQuality, mixedAvg: scMixed.avgTrackQuality, cleanDeep: scClean.deepAvg, mixedDeep: scMixed.deepAvg });
}

/* ============================== 6) ATRL 深度 ============================== */
{
  // 速查扩展
  const terms = CHART_GLOSSARY.map((g) => g.term);
  check('速查扩展：含 ATRL Official Chart / HDD 销量预测 / Rate 规则 / Fan Base 规则 / 版规速记（≥ 17 条）', CHART_GLOSSARY.length >= 17 && ['ATRL Official Chart（ChartFM）', 'HDD 销量预测', 'Rate 规则（11 / 0 / 1–10）', 'Fan Base 规则', '版规速记'].every((k) => terms.includes(k)), terms.length);
  const d0 = baseWorld(6120);
  const c0 = createCommunityState();
  check('createCommunityState 含 bestOf 空数组与新版字段', Array.isArray(c0.bestOf) && c0.bestOf.length === 0 && Array.isArray(c0.threads));
  const old = clone(d0) as any; old.community = { threads: [], predictions: [], boomerangs: [], nicknames: {}, fanPushUses: {}, fanWarUses: {}, antiBlackUntil: {}, seenKeys: [], lastWeekSync: -1 };
  const ec = ensureCommunity(old);
  check('旧存档 community 缺 rates / bestOf：ensureCommunity 自动补空对象 / 空数组', !!ec.rates && Array.isArray(ec.bestOf) && ec.bestOf.length === 0, { rates: ec.rates, bestOf: ec.bestOf });

  // HDD 销量预测
  const dP = baseWorld(6121);
  const weak = addArtist(dP, { id: 'a_weak61', fame: 18, fans: 15_000, diehardFans: 2_000, buzz: 18, fatigue: 0 });
  const strong = addArtist(dP, { id: 'a_strong61', fame: 90, fans: 22_000_000, diehardFans: 4_500_000, buzz: 78, fatigue: 0 });
  const rWeak = fakeRelease(dP, weak.id, { id: 'rl_hdd_w', title: 'HDD 新人曲', launched: false, releaseAbsWeek: dP.date.absWeek, scheduledLaunchAbsWeek: dP.date.absWeek, campaign: { auto: true, levels: {} } as any });
  const rStrong = fakeRelease(dP, strong.id, { id: 'rl_hdd_s', title: 'HDD 巨星专', kind: 'album', launched: false, releaseAbsWeek: dP.date.absWeek, scheduledLaunchAbsWeek: dP.date.absWeek, campaign: { auto: true, levels: { radio: 3, tv: 3, mv: 3, billboard: 2, press: 2, social: 2, playlist: 2, tiktok: 2 } as any } });
  const pdW = predictedDebutFor(dP, rWeak, weak), pdS = predictedDebutFor(dP, rStrong, strong);
  check('HDD 销量区间：弱新人 < 强巨星，区间合法（lo < hi、正值、同口碑方向一致）', pdW.unitsLo > 0 && pdW.unitsHi > pdW.unitsLo && pdS.unitsLo > pdW.unitsHi && pdS.unitsLo < pdS.unitsHi, { weak: pdW, strong: pdS });
  prepareCommunityPredictions(dP, dP.date.absWeek);
  const cP = ensureCommunity(dP);
  const predW = cP.predictions.find((p) => p.releaseId === rWeak.id);
  const hddThread = cP.threads.find((t) => t.releaseId === rWeak.id);
  check('HDD 早期预测：预测记录写入 predictedUnitsLo/Hi，预测楼标题与正文带 HDD 销量区间', !!predW && predW.predictedUnitsLo === pdW.unitsLo && predW.predictedUnitsHi === pdW.unitsHi && !!hddThread && hddThread.title.includes('HDD 销量预计') && hddThread.body.includes('HDD 早期销量预测'), hddThread?.title);

  // 开奖：命中 / 高估 / 低估
  const dG = baseWorld(6122);
  const aG = addArtist(dG, { id: 'a_hdd_grade' });
  const absG = dG.date.absWeek;
  const mkCase = (id: string, actualUnits: number) => {
    const rel = fakeRelease(dG, aG.id, { id, title: `开奖${id}`, launched: true, releaseAbsWeek: absG, lastSinglePos: 10, history: [{ absWeek: absG, year: dG.date.year, week: dG.date.week, units: actualUnits, streamsTotal: 0, airplay: 0, revenue: 0, profit: 0, heat: 50, singlePos: 10, points: 100 }] as any });
    const pred: CommunityPrediction = { id: 'pd_' + id, releaseId: rel.id, title: rel.title, artistName: aG.name, kind: 'single', predictedLo: 8, predictedHi: 15, hype: 60, createdAbsWeek: absG - 1, createdYear: dG.date.year, createdWeek: 1, predictedUnitsLo: 10000, predictedUnitsHi: 20000 };
    dG.community!.predictions.push(pred);
    return rel;
  };
  dG.community = createCommunityState(); dG.community.threads = [];
  mkCase('hit', 15000); mkCase('over', 26000); mkCase('under', 6000);
  dG.charts.lastWeekAbs = absG; dG.charts.lastSingles = []; dG.charts.lastAlbums = [];
  processCommunityWeek(dG, makeRng(31));
  const cG = ensureCommunity(dG);
  const gById = (id: string) => cG.predictions.find((p) => p.releaseId === id)!;
  check('HDD 开奖判定：实际 15000 落在 10000–20000 → hit；26000 → over；6000 → under', gById('hit').unitsGrade === 'hit' && gById('over').unitsGrade === 'over' && gById('under').unitsGrade === 'under', { hit: gById('hit').unitsGrade, over: gById('over').unitsGrade, under: gById('under').unitsGrade });
  check('HDD 开奖帖文案：命中 / 高于预测上限（大爆）/ 低于预测下限（不及预期）均写入开奖帖正文', cG.threads.some((t) => t.releaseId === 'hit' && t.body.includes('落在预测区间内（命中）')) && cG.threads.some((t) => t.releaseId === 'over' && t.body.includes('高于预测上限（大爆）')) && cG.threads.some((t) => t.releaseId === 'under' && t.body.includes('低于预测下限（不及预期）')), cG.threads.filter((t) => t.title.includes('首周预测开奖')).map((t) => t.body.slice(-46)));

  // Rate 2.0
  const dR = baseWorld(6123);
  const aR = addArtist(dR, { id: 'a_rate61', fame: 80, fans: 6_000_000 });
  const trR = [
    mkTrack(1, { id: 'tk_rate_1', title: '高分主打', quality: 97, hook: 95 }),
    mkTrack(2, { id: 'tk_rate_2', title: '中段曲', quality: 72, hook: 65 }),
    mkTrack(3, { id: 'tk_rate_3', title: '补录 filler', quality: 42, hook: 38, filler: true }),
  ];
  const pR = fakeProject(dR, aR.id, { id: 'p_rate61', type: 'album', tracks: trR });
  const rR = fakeRelease(dR, aR.id, { id: 'rl_rate61', projectId: pR.id, kind: 'album', title: 'Rate 测试专辑', releaseAbsWeek: dR.date.absWeek - 1, weeksSinceRelease: 1, review: { mediaScore: 96, userScore: 9.9, outlet: 'x', quote: 'y', mediaLabel: 'z' } as any });
  const cR = ensureCommunity(dR); cR.threads = []; cR.rates = {}; cR.lastWeekSync = -1; dR.charts.lastWeekAbs = dR.date.absWeek; dR.charts.lastSingles = []; dR.charts.lastAlbums = [];
  processCommunityWeek(dR, makeRng(41));
  const rate = cR.rates?.[rR.id];
  const ts = rate?.trackScores ?? [];
  check('Rate 2.0：写入有效选票数、逐曲评分（按分数降序）、最高 / 最低曲', !!rate && (rate.ballots ?? 0) >= 40 && ts.length === 3 && ts.every((x, i) => i === 0 || ts[i - 1].score >= x.score) && rate.topTrack === ts[0].title && rate.lowTrack === ts[2].title && near(rate.topScore ?? -1, ts[0].score) && near(rate.lowScore ?? -1, ts[2].score), rate && { ballots: rate.ballots, top: rate.topTrack, topScore: rate.topScore, low: rate.lowTrack, lowScore: rate.lowScore, ts });
  check('Rate 2.0：逐曲分差合理——高分主打 > 中段曲 > filler，且 filler 被标记并收到 0 分特殊票', ts[0].score > ts[1].score && ts[1].score > ts[2].score && ts[2].filler === true && ts[2].special === '0' && ts.every((x) => x.score >= 1 && x.score <= 10), ts.map((x) => `${x.title}:${x.score}${x.special ? '/' + x.special : ''}`));
  const rateThread = cR.threads.find((t) => t.title.includes('Rate 评分企划结果') && t.releaseId === rR.id);
  check('Rate 2.0 帖子：逐曲评分 / 选票数 / 11 分票 / 0 分票 / filler 点名全部写进 Base 帖', !!rateThread && rateThread.board === 'arena' && rateThread.body.includes('逐曲评分') && rateThread.body.includes(`${rate!.ballots} 份有效选票`) && rateThread.body.includes('收到 0 分票') && rateThread.body.includes('本专含 1 首量产 filler') && (ts[0].special !== '11' || rateThread.body.includes('收获 11 分特殊票')), rateThread?.body.slice(0, 260));

  // ATRL Official Chart / 周榜楼 / Fan Bases
  const dC = baseWorld(6124);
  const aC1 = addArtist(dC, { id: 'a_big61', name: '大牌歌手', fame: 88, fans: 9_000_000, diehardFans: 2_000_000, buzz: 70 });
  const aC2 = addArtist(dC, { id: 'a_small61', name: '小牌歌手', fame: 25, fans: 30_000, diehardFans: 4_000, buzz: 12 });
  const relBig = fakeRelease(dC, aC1.id, { id: 'rl_big61', title: '大牌新单', kind: 'single', lastSinglePos: 3, peakSingle: 1, totalUnits: 400000, releaseAbsWeek: dC.date.absWeek - 2, weeksOnChart: 4 });
  const rows = Array.from({ length: 20 }, (_, i) => {
    const pos = i + 1; const isP = pos === 3;
    return chartRow(pos, { id: isP ? relBig.id : `rv_${pos}`, title: isP ? '大牌新单' : `对手热单 ${pos}`, artist: isP ? aC1.name : `对手歌手 ${pos}`, isPlayer: isP, releaseId: isP ? relBig.id : undefined, lastPos: pos < 5 ? pos - 1 : pos });
  });
  dC.charts.lastSingles = rows; dC.charts.lastAlbums = rows.slice(0, 6); dC.charts.lastWeekAbs = dC.date.absWeek;
  const wb = weeklyBillboardTop(dC), oc = weeklyOfficialChart(dC), fbs = artistFanBases(dC);
  check('Billboard 周榜楼：返回本周标签、已结算状态与 Hot 100 / Billboard 200 各 Top 10（截断到 10）', wb.settled && wb.singles.length === 10 && wb.albums.length === 6 && wb.weekLabel.includes('年') && wb.singles[0].pos === 1, { label: wb.weekLabel, s: wb.singles.length, a: wb.albums.length });
  dC.charts.lastWeekAbs = dC.date.absWeek - 2; dC.charts.lastSingles = []; dC.charts.lastAlbums = [];
  const wbEmpty = weeklyBillboardTop(dC);
  check('Billboard 周榜楼未结算时：settled=false、等待本周榜单结算、榜单为空', !wbEmpty.settled && wbEmpty.weekLabel.includes('等待') && wbEmpty.singles.length === 0, wbEmpty.weekLabel);
  check('ATRL Official Chart：Top 10 按社区积分降序、rank 连续 1..10、玩家作品获票数加成且带完整字段', oc.length === 10 && oc.every((x, i) => x.rank === i + 1 && (i === 0 || oc[i - 1].points >= x.points) && Number.isFinite(x.points) && x.votes > 0) && oc.some((x) => x.isPlayer && x.title === '大牌新单') && oc.every((x) => x.billboardPos >= 1 && x.billboardPos <= 20), oc.slice(0, 3));
  check('Fan Bases：最多 6 个、按粉丝楼回复数降序、标题为艺人名、含话题标签；大牌歌手热度高于小牌歌手', fbs.length === 2 && fbs[0].artistId === aC1.id && fbs[0].replies > fbs[1].replies && fbs[0].name === '大牌歌手' && fbs[0].pages >= 1 && fbs[0].topics.some((t) => t.includes('大牌新单')) && fbs[1].topics.length >= 1, fbs.map((f) => ({ n: f.name, r: f.replies, topics: f.topics })));

  // Best Of / ATRL Grammys
  const dB = baseWorld(6125, 2004);
  dB.date.week = 52; dB.date.absWeek = 52 * 5; // 2008 年第 52 周
  const aB = addArtist(dB, { id: 'a_bestof', name: '年度歌手', fame: 90, fans: 12_000_000, diehardFans: 3_000_000, buzz: 70 });
  aB.contract.startYear = dB.date.year;
  const pB = fakeProject(dB, aB.id, { id: 'p_bestof', type: 'album', tracks: [mkTrack(1, { quality: 95, hook: 92 }), mkTrack(2, { quality: 90, hook: 88 })] });
  const albB = fakeRelease(dB, aB.id, { id: 'rl_bestof_alb', projectId: pB.id, kind: 'album', title: '年度神专', launched: true, releaseAbsWeek: dB.date.absWeek - 10, releaseYear: dB.date.year, peakAlbum: 1, weeksOnChart: 12, totalUnits: 1_800_000, totalStreams: 40_000_000, review: { mediaScore: 94, userScore: 9.5, outlet: 'x', quote: 'y', mediaLabel: 'z' } as any, history: [{ absWeek: 0, year: dB.date.year, week: 1, units: 300000, streamsTotal: 0, airplay: 0, revenue: 1, profit: 1, heat: 90, albumPos: 1 }] as any });
  const sngB = fakeRelease(dB, aB.id, { id: 'rl_bestof_sng', projectId: 'p_bestof_sng', kind: 'single', title: '年度热单', launched: true, releaseAbsWeek: dB.date.absWeek - 8, releaseYear: dB.date.year, peakSingle: 1, weeksOnChart: 20, totalUnits: 1_200_000, totalStreams: 220_000_000, review: { mediaScore: 91, userScore: 9.2, outlet: 'x', quote: 'y', mediaLabel: 'z' } as any, history: [{ absWeek: 0, year: dB.date.year, week: 1, units: 120000, streamsTotal: 0, airplay: 0, revenue: 1, profit: 1, heat: 90, singlePos: 1 }] as any });
  // 让对手年度基准处于合理区间：把对手新人的 debutYear 设为今年
  for (const ra of dB.rivals.artists.slice(0, 3)) ra.debutYear = dB.date.year;
  dB.charts.lastWeekAbs = dB.date.absWeek; dB.charts.lastSingles = rows.slice(0, 10).map((r) => ({ ...r, isPlayer: false })); dB.charts.lastAlbums = [];
  dB.community = createCommunityState(); dB.community.threads = []; dB.community.lastWeekSync = -1;
  processCommunityWeek(dB, makeRng(51));
  const cB = ensureCommunity(dB);
  const bo = cB.bestOf?.[0];
  const boThread = cB.threads.find((t) => t.title.includes(`【Best Of ${dB.date.year}】`));
  check('Best Of 年度盘点：第 52 周自动结算，4 个类别（AOTY / ROTY / SOTY / Best New Artist）全部产生', !!bo && bo.year === dB.date.year && bo.picks.length === 4 && ['Album of the Year', 'Record of the Year', 'Song of the Year', 'Best New Artist'].every((cat) => bo.picks.some((x) => x.category === cat)), bo?.picks.map((x) => `${x.category}:${x.isPlayer ? 'P' : 'R'}:${x.title}:${x.score}`));
  check('Best Of：强势年度专辑 / 热单 / 新人击败对手基准，玩家获奖 ≥ 1 项并标记 releaseId', !!bo && bo.playerWins >= 1 && bo.picks.some((x) => x.category === 'Album of the Year' && x.isPlayer && x.releaseId === albB.id) && bo.picks.some((x) => x.category === 'Record of the Year' && x.isPlayer && x.releaseId === sngB.id), { wins: bo?.playerWins, picks: bo?.picks.map((x) => `${x.category}:${x.isPlayer ? 'player' : 'rival'}`) });
  check('Best Of 年度帖：Base 开帖成功，标题含 Best Of 年份与 AOTY，正文列出 4 类获奖者与对手对比', !!boThread && boThread.board === 'arena' && boThread.title.includes('AOTY') && boThread.body.includes('Album of the Year') && boThread.body.includes('Best New Artist') && boThread.body.includes('对手厂牌') && boThread.replyPreview.length >= 2, boThread?.title);
  const nThreads = cB.threads.length, nBest = cB.bestOf!.length;
  cB.lastWeekSync = -1; processCommunityWeek(dB, makeRng(52));
  check('Best Of 幂等：同年再次同步不会重复结算或重复开帖', cB.bestOf!.length === nBest && cB.threads.length === nThreads, { best: cB.bestOf!.length, threads: cB.threads.length });

  // 无作品年份：对手包揽、不崩溃
  const dE = baseWorld(6126, 2004); dE.date.week = 52; dE.date.absWeek = 52 * 5;
  dE.charts.lastWeekAbs = dE.date.absWeek; dE.charts.lastSingles = []; dE.charts.lastAlbums = [];
  dE.community = createCommunityState(); dE.community.threads = []; dE.community.lastWeekSync = -1;
  processCommunityWeek(dE, makeRng(61));
  const boE = ensureCommunity(dE).bestOf?.[0];
  check('Best Of 无作品年份：仍生成对手获奖的 4 类盘点（playerWins=0），不报错', !!boE && boE.playerWins === 0 && boE.picks.length === 4 && boE.picks.every((x) => !x.isPlayer && x.score > 0), boE?.picks.map((x) => `${x.category}:${x.title}:${x.score}`));

  // 非年末周不触发 Best Of
  const dN = baseWorld(6127, 2004); dN.date.week = 30; dN.date.absWeek = 30;
  dN.charts.lastWeekAbs = dN.date.absWeek; dN.charts.lastSingles = []; dN.charts.lastAlbums = [];
  dN.community = createCommunityState(); dN.community.threads = []; dN.community.lastWeekSync = -1;
  processCommunityWeek(dN, makeRng(62));
  check('非年末周（W30）不触发 Best Of 年度盘点', (ensureCommunity(dN).bestOf ?? []).length === 0);
}

console.log(fails === 0 ? `\nR61 AUDIT PASS (${oks} checks)` : `\nR61 AUDIT FAIL (${fails} failed / ${oks} ok)`);
process.exit(fails ? 1 : 0);
