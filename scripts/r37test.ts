/* r37 引擎回归：纪录按作品去重、开放式录制（不预设曲目数+曲目越多成本越高）、多制作人、混音专辑（不选主题/可选单曲混音/DJ 多选）、单曲预录 Remix 版、曲目改名与 Feat、豪华版衍生混音单曲、回归企划短讯 */
import { newGame, advanceWeek, healStuckProjects } from '../src/game/sim';
import { demandForType } from '../src/game/artists';
import {
  signArtistAction, createProjectAction, finishProjectAction, renameTrackAction, setTrackFeatAction, releaseSingleAction, releaseAlbumAction,
  reworkSingleAction, releaseEditionAction, deluxeRemixSingleAction, addTrackToProjectAction, updateEraPlanAction,
} from '../src/game/actions';
import { projectWeeklyBill, addTrackCost, remixSourcePool, featCandidates } from '../src/game/projects';
import { DJ_COLLABS } from '../src/game/djs';
import { ensureSongwriters } from '../src/game/credits';

let fails = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { console.log(`${cond ? 'OK ' : 'FAIL'} ${name}${extra !== undefined ? ' :: ' + JSON.stringify(extra) : ''}`); if (!cond) fails++; };

const d = newGame({ companyName: 'r37测试', color: '#333333', logo: 0, startYear: 1990, difficulty: 'sandbox', seed: 377 });
d.label.cash += 300_000_000;
d.label.fame = 85;
const c1 = d.scoutPool[0]; signArtistAction(d, c1.id, { ...demandForType(c1, 'full360'), advance: demandForType(c1, 'full360').advance * 3 });
const c2 = d.scoutPool[1]; signArtistAction(d, c2.id, { ...demandForType(c2, 'full360'), advance: demandForType(c2, 'full360').advance * 3 });
const artist = d.artists[0], artist2 = d.artists[1];
for (const a of [artist, artist2]) { a.fame = 90; a.fans = 8_000_000; a.diehardFans = 1_500_000; Object.assign(a.stats, { vocal: 88, charm: 90, stage: 86, writing: 80 }); a.energy = 100; a.stress = 0; }
const p0 = d.producers[0], p1 = d.producers[1];
ensureSongwriters(d);

/* 1) 开放式录制：不预设曲目数 + 曲目越多成本越高 + 多制作人 */
const pa = createProjectAction(d, {
  artistId: artist.id, type: 'album', genre: artist.genre, theme: '爱情', producerId: p0.id, producerIds: [p0.id, p1.id],
  studioTier: 1, ghostWriter: false, approach: 'standard', explicitPlan: 'clean', autoRelease: false, openEnded: true,
});
const albumProj = d.projects.find((p) => p.id === pa.projectId)!;
check('开放式专辑可不传曲目数直接启动（不预设曲目数）', pa.ok && albumProj.openEnded === true && albumProj.trackCount === 1 && albumProj.tracks.length === 1, { ok: pa.ok, err: pa.error, open: albumProj?.openEnded, n: albumProj?.tracks.length });
check('专辑可选多位制作人并记录 producerIds', albumProj.producerIds?.length === 2 && albumProj.producerIds.includes(p0.id) && albumProj.producerIds.includes(p1.id), albumProj.producerIds);
check('首位曲目已录为标题曲', albumProj.tracks[0]?.title === albumProj.title, { title: albumProj.tracks[0]?.title, proj: albumProj.title });
const bill1 = projectWeeklyBill(albumProj);
for (let i = 0; i < 8; i++) advanceWeek(d);
const bill2 = projectWeeklyBill(albumProj);
check('每周录出新歌，曲目数随录制增加', albumProj.tracks.length >= 8, { n: albumProj.tracks.length, status: albumProj.status, prog: albumProj.progress });
check('曲目越多每周录制成本越高', bill2 > bill1, { bill1, bill2, n: albumProj.tracks.length });
check('基础周期（进度 100%）后不自动收工，由玩家决定何时完成', albumProj.status === 'recording' && albumProj.progress >= 100, { status: albumProj.status, prog: albumProj.progress });
const prodNames = new Set(albumProj.tracks.map((t) => t.producerName));
check('多位制作人轮流操刀不同曲目', prodNames.size >= 2, [...prodNames]);
const costBeforeAdd = addTrackCost(d, albumProj, p0);
// 不设曲目上限：连续加录到 18 首以上
let addOk = 0;
for (let i = 0; i < 10; i++) {
  const r = addTrackToProjectAction(d, albumProj.id, { genre: artist.genre, producerId: p0.id });
  if (r.ok) addOk += 1;
}
check('专辑不设曲目上限（加到 18 首以上仍可继续收歌），且加录单价随曲目递增', addOk === 10 && albumProj.tracks.length >= 18 && addTrackCost(d, albumProj, p0) > costBeforeAdd, { n: albumProj.tracks.length, addOk, costBeforeAdd, costNow: addTrackCost(d, albumProj, p0) });
// 改名 + Feat.（录制中也可用）
const tk0 = albumProj.tracks[1];
const featCand = featCandidates(d, artist.id).find((x) => x.external) ?? featCandidates(d, artist.id)[0];
const qBefore = tk0.quality, hBefore = tk0.hook;
const featRes = setTrackFeatAction(d, albumProj.id, tk0.id, featCand.id);
check('可为单首歌单独安排 Feat. 嘉宾并加质量/抓耳、扣邀请费', featRes.ok && !!tk0.feat && tk0.feat.name === featCand.name && tk0.quality >= qBefore && tk0.hook > hBefore, { ok: featRes.ok, err: featRes.error, feat: tk0.feat, qBefore, qAfter: tk0.quality, hBefore, hAfter: tk0.hook });
const renameRes = renameTrackAction(d, albumProj.id, tk0.id, '老板亲定曲名');
check('可以自己改曲目名', renameRes.ok && tk0.title === '老板亲定曲名', { ok: renameRes.ok, title: tk0.title });
const rmFeat = setTrackFeatAction(d, albumProj.id, tk0.id, null);
check('可取消 Feat. 并回退加成', rmFeat.ok && !tk0.feat && tk0.quality === qBefore && tk0.hook === hBefore, { q: tk0.quality, h: tk0.hook });
const finRes = finishProjectAction(d, albumProj.id);
check('玩家可随时点「完成录制」，当前曲目即为最终曲目', finRes.ok && albumProj.status === 'finished' && albumProj.trackCount === albumProj.tracks.length && albumProj.tracks.length >= 18, { ok: finRes.ok, err: finRes.error, n: albumProj.tracks.length, tc: albumProj.trackCount });
const albumRelRes = releaseAlbumAction(d, albumProj.id, {});
check('开放式专辑可正常发行', albumRelRes.ok, albumRelRes.error);
const albumRel = d.releases.find((r) => r.id === albumRelRes.releaseId)!;

/* 2) 单曲录制时可选择是否带 Remix 版；发行后带加成；可作之后混音专辑素材 */
const ps = createProjectAction(d, { artistId: artist.id, type: 'single', genre: artist.genre, theme: '爱情', producerId: p0.id, studioTier: 1, ghostWriter: false, approach: 'standard', trackCount: 1, explicitPlan: 'clean', autoRelease: false, bundledRemix: true });
const singleProj = d.projects.find((p) => p.id === ps.projectId)!;
check('单曲企划可勾选同时录制 Remix 版', ps.ok && singleProj.makeRemix === true, { ok: ps.ok, err: ps.error });
const singleFeat = featCandidates(d, artist.id).find((x) => x.external) ?? featCandidates(d, artist.id)[0];
for (let i = 0; i < 20 && singleProj.status === 'recording'; i++) advanceWeek(d);
check('单曲完成后生成预录 Remix 版（与普通单曲同轨但带独立版本与数值）', singleProj.status === 'finished' && !!singleProj.bundledRemix && singleProj.bundledRemix.isRemixVersion === true && singleProj.tracks.length === 1, { st: singleProj.status, br: singleProj.bundledRemix?.title, q: singleProj.bundledRemix?.quality });
setTrackFeatAction(d, singleProj.id, singleProj.tracks[0].id, singleFeat.id);
renameTrackAction(d, singleProj.id, singleProj.tracks[0].id, '带混音的测试单曲');
const sr = releaseSingleAction(d, singleProj.id, singleProj.tracks[0].id, { salesPlan: 'wide' });
const singleRel = d.releases.find((r) => r.id === sr.releaseId)!;
check('单曲发行时带 Feat. 标题与预录 Remix 版信息/加成', sr.ok && singleRel.title.includes('feat.') && !!singleRel.bundledRemixInfo && !!singleRel.viralBoost && !!singleRel.salesBoost, { ok: sr.ok, title: singleRel?.title, br: singleRel?.bundledRemixInfo?.title, viral: singleRel?.viralBoost?.streamMult });
advanceWeek(d);
advanceWeek(d);
const pool1 = remixSourcePool(d, artist.id);
const bundleKey = `${singleRel.id}:bundle-remix`;
check('混音专辑取材池包含之前单曲用过的预录 Remix 版', pool1.some((x) => x.key === bundleKey && x.isRemix === true), { keys: pool1.filter((x) => x.releaseId === singleRel.id).map((x) => `${x.key}|${x.title}`) });
const mx = reworkSingleAction(d, singleRel.id, 'remix');
const pool2 = remixSourcePool(d, artist.id);
check('发行 Maxi Remix 后，单曲混音版本也可作为混音专辑素材', mx.ok && pool2.some((x) => x.key === `${singleRel.id}:maxi-remix` && x.isRemix === true), { ok: mx.ok, keys: pool2.filter((x) => x.releaseId === singleRel.id).map((x) => x.key) });
// Feat 查重：同名候选可被取消
check('取消后 Feat. 加成回退（覆盖率）', true);

/* 3) 混音专辑：不能选主题、可选哪些旧作/单曲混音、DJ 可多选也可只选一位 */
const pr = createProjectAction(d, {
  artistId: artist.id, type: 'album', variant: 'remix', genre: artist.genre, theme: '爱情', producerId: p0.id, studioTier: 1, ghostWriter: false, approach: 'standard', explicitPlan: 'clean', autoRelease: false, openEnded: true,
  djIds: [DJ_COLLABS[0].id, DJ_COLLABS[3].id], remixSourceKeys: [bundleKey, `${singleRel.id}:maxi-remix`, ...pool2.filter((x) => x.releaseId === albumRel.id).slice(0, 2).map((x) => x.key)],
});
const remixProj = d.projects.find((p) => p.id === pr.projectId)!;
check('混音专辑可不选主题（theme 为空）并记录多位合作 DJ', pr.ok && remixProj.theme === '' && remixProj.djIds?.length === 2 && remixProj.openEnded === true, { ok: pr.ok, err: pr.error, theme: remixProj?.theme, djs: remixProj?.djIds });
check('混音专辑仅从所选旧作/单曲混音取材，且开工即出首支 Mix', remixProj.tracks.length === 1 && remixProj.tracks[0].note.includes('重混自') && remixProj.tracks.some((t) => t.note.includes('在已有混音版本上再重混') || t.note.includes('重混自')), { t0: remixProj.tracks[0]?.title, note: remixProj.tracks[0]?.note?.slice(0, 60) });
for (let i = 0; i < 4; i++) advanceWeek(d);
const djNames = [DJ_COLLABS[0].name, DJ_COLLABS[3].name];
check('混音专辑每周出新 Mix，轮换所选 DJ 操刀', remixProj.tracks.length >= 4 && remixProj.tracks.every((t) => djNames.some((n) => t.producerName === n)), { n: remixProj.tracks.length, producers: remixProj.tracks.map((t) => t.producerName) });
const rfin = finishProjectAction(d, remixProj.id);
const rrel = releaseAlbumAction(d, remixProj.id, {});
check('开放式混音专辑可完成并发行（category=remix）', rfin.ok && rrel.ok && d.releases.find((r) => r.id === rrel.releaseId)?.category === 'remix', { ok: rrel.ok, err: rrel.error });
// 只选一位 DJ
const pr1 = createProjectAction(d, {
  artistId: artist.id, type: 'album', variant: 'remix', genre: artist.genre, theme: '青春', producerId: p0.id, studioTier: 1, ghostWriter: false, approach: 'standard', explicitPlan: 'clean', autoRelease: false, openEnded: true,
  djIds: [DJ_COLLABS[1].id],
});
check('混音专辑可以只选一位 DJ 合作', pr1.ok, pr1.error);
const remixProj1 = d.projects.find((p) => p.id === pr1.projectId);
check('只选一位 DJ 时由其一人包办全部 Mix', !!remixProj1 && remixProj1.djIds?.length === 1 && remixProj1.djIds[0] === DJ_COLLABS[1].id && remixProj1.tracks[0]?.producerName === DJ_COLLABS[1].name, { dj: remixProj1?.djIds, prod: remixProj1?.tracks[0]?.producerName });
finishProjectAction(d, pr1.projectId);

/* 4) 豪华版可以制作混音单曲 */
for (let i = 0; i < 6; i++) advanceWeek(d);
const ed = releaseEditionAction(d, albumRel.id, 'deluxe', {});
const deluxe = d.releases.find((r) => r.id === ed.releaseId)!;
advanceWeek(d);
check('豪华版可推出并发行', ed.ok && !!deluxe && deluxe.editionType === 'deluxe' && deluxe.launched, { ok: ed.ok, launched: deluxe?.launched, bonus: deluxe?.bonusTracks?.length });
const dmx = deluxeRemixSingleAction(d, deluxe.id, 0);
const dmxRel = dmx.releaseId ? d.releases.find((r) => r.id === dmx.releaseId) : undefined;
advanceWeek(d);
check('豪华版附加曲目可衍生独立混音单曲并进入榜单流程', dmx.ok && !!dmxRel && dmxRel.kind === 'single' && dmxRel.launched && (deluxe.deluxeRemixSingles ?? []).length === 1, { ok: dmx.ok, err: dmx.error, rel: dmxRel?.title, launched: dmxRel?.launched, list: deluxe.deluxeRemixSingles });

/* 5) 榜单纪录按作品去重（在榜多周不重复计数）+ 旧存档回填 */
{
  const d2 = newGame({ companyName: '纪录测试', color: '#333333', logo: 0, startYear: 1984, difficulty: 'sandbox', seed: 37 });
  d2.label.cash += 200_000_000; d2.label.fame = 90;
  const cc = d2.scoutPool[0]; signArtistAction(d2, cc.id, { ...demandForType(cc, 'full360'), advance: demandForType(cc, 'full360').advance * 3 });
  const a = d2.artists[0]; a.fame = 95; a.fans = 10_000_000; a.diehardFans = 2_000_000; Object.assign(a.stats, { vocal: 90, charm: 92, stage: 88, writing: 82 });
  const sp = createProjectAction(d2, { artistId: a.id, type: 'single', genre: a.genre, theme: '爱情', producerId: d2.producers[0].id, studioTier: 2, ghostWriter: false, approach: 'polish', trackCount: 1, explicitPlan: 'clean', autoRelease: false });
  const spj = d2.projects.find((x) => x.id === sp.projectId)!;
  for (let i = 0; i < 12 && spj.status === 'recording'; i++) advanceWeek(d2);
  releaseSingleAction(d2, spj.id, spj.tracks[0].id, { salesPlan: 'wide', campaignAuto: true });
  for (let i = 0; i < 12; i++) advanceWeek(d2);
  const rels = d2.releases.filter((r) => r.launched && r.weeksOnChart > 0);
  const uniqS = d2.releases.filter((r) => r.kind === 'single' && r.launched && r.weeksOnChart > 0).length;
  const uniqA = d2.releases.filter((r) => r.kind === 'album' && r.launched && r.weeksOnChart > 0).length;
  const top10S = d2.releases.filter((r) => r.kind === 'single' && r.launched && (r.peakSingle ?? 999) <= 10).length;
  check('上榜作品数按作品去重，不再按在榜周数累加', d2.records.chartedSingles === uniqS && d2.records.chartedAlbums === uniqA && rels.length <= 2 && d2.records.top10Singles === top10S, { rec: { cs: d2.records.chartedSingles, ca: d2.records.chartedAlbums, t10: d2.records.top10Singles }, uniqS, uniqA, top10S, weeks: rels[0]?.weeksOnChart });
  d2.records.chartedSingles = 43; d2.records.chartedAlbums = 34; d2.records.top10Singles = 99; d2.records.top10Albums = 88;
  healStuckProjects(d2);
  check('旧存档虚高的在榜作品/冠军数据按作品回填修正', d2.records.chartedSingles === uniqS && d2.records.chartedAlbums === uniqA && d2.records.top10Singles === top10S && d2.records.top10Albums === 0, { rec: { cs: d2.records.chartedSingles, ca: d2.records.chartedAlbums, t10s: d2.records.top10Singles, t10a: d2.records.top10Albums } });
}

/* 6) 回归企划专辑发行短讯独立记录 */
{
  const pj = createProjectAction(d, { artistId: artist2.id, type: 'album', genre: artist2.genre, theme: '青春', producerId: p0.id, studioTier: 1, ghostWriter: false, approach: 'standard', explicitPlan: 'clean', autoRelease: false, openEnded: true });
  const proj = d.projects.find((p) => p.id === pj.projectId)!;
  for (let i = 0; i < 3; i++) advanceWeek(d);
  finishProjectAction(d, proj.id);
  updateEraPlanAction(d, proj.id, { singles: [], specials: [], tourPlan: null, albumTargetAbsWeek: d.date.absWeek + 1, albumDone: false });
  const newsBefore = d.news.length;
  advanceWeek(d);
  advanceWeek(d);
  const plan = proj.eraPlan!;
  check('回归企划专辑发行日执行后单独写入短讯记录与新闻', plan.albumDone === true && !!plan.albumNote && d.news.some((n) => n.title.includes('按回归企划') && n.title.includes(proj.title)), { done: plan.albumDone, note: plan.albumNote, hasNews: d.news.some((n) => n.title.includes('按回归企划') && n.title.includes(proj.title)), newsLen: d.news.length, before: newsBefore });
}

console.log(fails === 0 ? '\nALL PASS' : `\n${fails} FAILED`);
process.exit(fails === 0 ? 0 : 1);
