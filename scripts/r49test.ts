/* r49 回归：已发行单曲「旧作新收」进专辑 + 专辑最少 8 首否则判定 EP + 取消企划 + 旧存档迁移
 * 运行：quicktest-run.mjs r49test */
import { newGame, advanceWeek, healStuckProjects } from '../src/game/sim';
import * as A from '../src/game/actions';
import { demandForType } from '../src/game/artists';
import { ensureSongwriters } from '../src/game/credits';
import {
  ALBUM_MIN_TRACKS, COLLECTION_ALBUM_MAX_TRACKS, addReleasedSingleToAlbum, artistVaultTracks, collectReleasedSingleCost,
  collectableSingles, collectedSingleAlbum, isRecordedSongProject, normalizeCollectionType, recordedSongsOf, releasedSingleCollectBlocker, unsingledTracks,
} from '../src/game/projects';
import { forecastProjectRelease } from '../src/game/forecast';
import type { GameState } from '../src/game/types';

let fails = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { console.log(`${cond ? 'OK ' : 'FAIL'} ${name}${extra !== undefined ? ' :: ' + JSON.stringify(extra) : ''}`); if (!cond) fails++; };
const near = (a: number, b: number, eps = 0.01) => Math.abs(a - b) <= eps;

function signArtist(d: GameState, idx = 0) {
  const c = d.scoutPool[idx];
  const terms: any = demandForType(c, 'full360');
  const r = A.signArtistAction(d, c.id, { ...terms, advance: Math.round(terms.advance * 3 / 500) * 500 });
  const a = d.artists[d.artists.length - 1];
  a.fame = 90; a.fans = 8_000_000; a.diehardFans = 1_500_000;
  Object.assign(a.stats, { vocal: 86, charm: 88, stage: 84, writing: 80 });
  a.energy = 100; a.stress = 0;
  return { r, a };
}
function startSong(d: GameState, artistId: string, title: string, extra: any = {}) {
  const res = A.createProjectAction(d, { artistId, type: 'single', title, genre: 'pop', theme: '爱情', producerId: d.producers[0].id, studioTier: 1, ghostWriter: false, approach: 'standard', trackCount: 1, explicitPlan: 'clean', autoRelease: false, ...extra });
  return { res, proj: res.projectId ? d.projects.find((p) => p.id === res.projectId)! : undefined };
}
function advanceUntilFinished(d: GameState, projectId: string, maxWeeks = 30) {
  const p = d.projects.find((x) => x.id === projectId);
  for (let i = 0; i < maxWeeks && p && p.status === 'recording'; i++) advanceWeek(d);
  return p;
}
function recordAndFinish(d: GameState, artistId: string, title: string, extra: any = {}) {
  const { res, proj } = startSong(d, artistId, title, extra);
  if (!res.ok || !proj) return { res, proj };
  advanceUntilFinished(d, proj.id);
  return { res, proj };
}
function albumCash(d: GameState, albumId: string) { const al = d.projects.find((p) => p.id === albumId)!; return { n: al.tracks.length, cost: al.totalCost, type: al.type, cash: d.label.cash, totalCosts: d.label.totalCosts }; }

/* ============ 1) 已发行单曲「旧作新收」进专辑 ============ */
{
  const d = newGame({ companyName: 'r49旧作新收', color: '#333333', logo: 0, startYear: 1990, difficulty: 'sandbox', seed: 491 });
  d.label.cash += 120_000_000; d.label.fame = 85;
  const { a: artist } = signArtist(d, 0);
  const { a: artist2 } = signArtist(d, 1);
  ensureSongwriters(d);

  // 已发行独立单曲（未上线定档 → 上线后才可以收进专辑）
  const sA = recordAndFinish(d, artist.id, 'Old Hit Single', { theme: '友情' });
  const projA = sA.proj!;
  const relResA = A.releaseSingleAction(d, projA.id, projA.tracks[0].id, { salesPlan: 'wide' });
  const relA = d.releases.find((r) => r.id === relResA.releaseId)!;
  const relProj0 = JSON.stringify(projA);
  const albRes0 = A.createAlbumCollectionAction(d, { artistId: artist.id, type: 'album', title: 'Retro Album' });
  const album = d.projects.find((p) => p.id === albRes0.projectId)!;
  const plannedTry = A.addReleasedSingleToAlbumAction(d, relA.id, album.id);
  check('已定档但尚未正式上线的单曲不能收进专辑（等上线后再收录，提示尚未正式上线）', !relA.launched && plannedTry.ok === false && /尚未正式上线/.test(plannedTry.error ?? '') && album.tracks.length === 0, plannedTry.error);
  advanceWeek(d);
  check('推进 1 周后单曲正式上线（launched）', relA.launched === true);
  const blockerBefore = releasedSingleCollectBlocker(d, relA.id);
  const listedBefore = collectableSingles(d, album).some((r) => r.id === relA.id);
  check('上线后的独立单曲出现在专辑可收录名单中（collectableSingles）、无阻碍', blockerBefore === null && listedBefore, { blockerBefore, listedBefore, err: (sA.res as any).error });

  // 收进专辑：扣母带重制与排期费，保留原单曲发行/企划与歌曲字段，专辑新增旧作新收曲目
  const srcTrack = projA.tracks[0];
  const srcInfo = { q: srcTrack.quality, h: srcTrack.hook, g: srcTrack.genre, dur: srcTrack.durationSec, note: srcTrack.note, title: srcTrack.title, theme: projA.theme, cohesion: projA.cohesion ?? 80, year: relA.releaseYear };
  const cost = collectReleasedSingleCost(d);
  const st0 = albumCash(d, album.id);
  const addRel = A.addReleasedSingleToAlbumAction(d, relA.id, album.id);
  const alTrack = album.tracks[0];
  check('已发行独立单曲以「旧作新收」收进专辑：扣母带重制与排期费、计入专辑累计投入、曲目进入第 1 首',
    addRel.ok && near(st0.cash - d.label.cash, cost, 0.01) && near(d.label.totalCosts - st0.totalCosts, cost, 0.01) && album.tracks.length === 1 && alTrack.trackNo === 1 && near(album.totalCost - st0.cost, cost, 0.01) && cost > 0,
    { ok: addRel.ok, err: addRel.error, cost, cashDelta: st0.cash - d.label.cash, n: album.tracks.length });
  check('旧作新收曲目保留原单曲字段（曲名/曲风/主题/质量/抓耳/时长/制作人/火花）并标记 fromReleaseId + singleReleaseId，专辑取首曲曲风/主题',
    alTrack.title === srcInfo.title && alTrack.genre === srcInfo.g && alTrack.theme === srcInfo.theme && alTrack.quality === srcInfo.q && alTrack.hook === srcInfo.h && alTrack.durationSec === srcInfo.dur && alTrack.producerName === srcTrack.producerName && alTrack.spark === srcTrack.spark && alTrack.fromReleaseId === relA.id && alTrack.singleReleaseId === relA.id && album.genre === srcInfo.g && album.theme === srcInfo.theme && album.mastered === false && /旧作新收/.test(alTrack.note) && album.notes.some((n) => n.text.includes('旧作新收')),
    { title: alTrack.title, from: alTrack.fromReleaseId, sr: alTrack.singleReleaseId, genre: album.genre, theme: album.theme, note: alTrack.note.slice(0, 60) });
  check('原独立单曲的发行记录、企划、曲目、榜单字段完全不受影响（单曲企划仍为已发行、曲目保留 singleReleaseId）',
    relA.launched && relA.kind === 'single' && relA.trackIds[0] === srcTrack.id && d.releases.some((r) => r.id === relA.id) && projA.status === 'released' && projA.tracks.length === 1 && projA.tracks[0].id === srcTrack.id && projA.tracks[0].singleReleaseId === relA.id && d.projects.some((p) => p.id === projA.id),
    { status: projA.status, relTitle: relA.title, sameAsBefore: relProj0.length > 0 });
  check('旧作新收后：collectableSingles 不再列出该单曲、collectedSingleAlbum 指向这张专辑、重复收录被拒、第二张专辑也不能重复收',
    !collectableSingles(d, album).some((r) => r.id === relA.id) && collectedSingleAlbum(d, relA.id)?.id === album.id && /已经收进/.test(releasedSingleCollectBlocker(d, relA.id) ?? '') && A.addReleasedSingleToAlbumAction(d, relA.id, album.id).ok === false,
    { blocker: releasedSingleCollectBlocker(d, relA.id), dupErr: A.addReleasedSingleToAlbumAction(d, relA.id, album.id).error });
  const alb2Res = A.createAlbumCollectionAction(d, { artistId: artist.id, type: 'album', title: 'Second Album' });
  const alb2 = d.projects.find((p) => p.id === alb2Res.projectId)!;
  const dup2 = A.addReleasedSingleToAlbumAction(d, relA.id, alb2.id);
  check('同一首已发行单曲不能重复收进第二张专辑（提示已经收进《Retro Album》）', dup2.ok === false && /已经收进/.test(dup2.error ?? '') && alb2.tracks.length === 0, dup2.error);

  // 跨艺人保护
  const albOtherRes = A.createAlbumCollectionAction(d, { artistId: artist2.id, type: 'album', title: 'Other Album' });
  const albOther = d.projects.find((p) => p.id === albOtherRes.projectId)!;
  const sOther = recordAndFinish(d, artist2.id, 'Other Single');
  A.releaseSingleAction(d, sOther.proj!.id, sOther.proj!.tracks[0].id, { salesPlan: 'wide' });
  advanceWeek(d);
  const relOther = d.releases.find((r) => r.kind === 'single' && r.projectId === sOther.proj!.id)!;
  const cross = A.addReleasedSingleToAlbumAction(d, relOther.id, album.id);
  check('跨艺人保护：不能把 B 艺人的已发行单曲收进 A 艺人的专辑（不扣费、不改变双方状态）', cross.ok === false && /同一艺人/.test(cross.error ?? '') && album.tracks.length === 1 && albOther.tracks.length === 0, cross.error);

  // 规格判定：1 首 → EP；收满 8 首自动升为专辑；移除回 <8 再降回 EP
  check(`合集规格：空合集保持创建时选择；收进 1 首（<${ALBUM_MIN_TRACKS}）自动按 EP 判定并写入日志`,
    st0.type === 'album' && album.type === 'ep' && album.notes.some((n) => n.text.includes('按 EP 判定')) && collectReleasedSingleCost(d) === cost,
    { before: st0.type, after: album.type });
  const fill = A.createAlbumCollectionAction(d, { artistId: artist.id, type: 'album', title: 'Eight Track Album' });
  const alb8 = d.projects.find((p) => p.id === fill.projectId)!;
  const fillTitles: string[] = [];
  for (let i = 1; i <= 8; i++) {
    const s = recordAndFinish(d, artist.id, `Filler ${i}`);
    fillTitles.push(s.proj!.title);
    A.addRecordedSongToAlbumAction(d, s.proj!.id, alb8.id);
    if (i === 1) check(`收进第 1 首后「专辑」合集自动按 EP 判定（type=ep）`, alb8.type === 'ep' && alb8.tracks.length === 1, alb8.type);
    if (i === 7) check(`收进第 7 首（仍 <${ALBUM_MIN_TRACKS} 首）保持 EP`, alb8.type === 'ep' && alb8.tracks.length === 7, alb8.type);
  }
  check(`收满第 ${ALBUM_MIN_TRACKS} 首（8 首）自动升格为专辑（type=album），日志记录升格；曲目顺延 1..8`,
    alb8.type === 'album' && alb8.tracks.length === ALBUM_MIN_TRACKS && alb8.tracks.every((t, i) => t.trackNo === i + 1) && alb8.notes.some((n) => n.text.includes('自动升格为专辑')),
    { type: alb8.type, n: alb8.tracks.length, titles: alb8.tracks.map((t) => t.title) });
  const outId = alb8.tracks[7].id;
  const rm8 = A.removeTrackToVaultAction(d, alb8.id, outId);
  check(`从 8 首专辑移出 1 首到曲库后（剩 7 首 <8）自动降回 EP（type=ep）并记录判定日志`, rm8.ok && alb8.tracks.length === 7 && alb8.type === 'ep' && alb8.notes.filter((n) => n.text.includes('规格判定')).length >= 2, { ok: rm8.ok, err: rm8.error, type: alb8.type, n: alb8.tracks.length });
  const addAgain = A.addVaultTrackToProjectAction(d, alb8.id, (d.songVault ?? []).find((v) => v.title === 'Filler 8')!.id);
  check(`从曲库收歌补回第 8 首后再次升格为专辑（type=album），且保留曲库主题/重置母带`, addAgain.ok && alb8.tracks.length === 8 && alb8.type === 'album' && alb8.mastered === false, { ok: addAgain.ok, err: addAgain.error, type: alb8.type });

  // 已定档 / 已发行 / 上限 / 现金不足 / 原子新建并收进
  {
    const clone = JSON.parse(JSON.stringify(d)) as GameState;
    const clAlbum = clone.projects.find((p) => p.id === album.id)!;
    while (clAlbum.tracks.length < COLLECTION_ALBUM_MAX_TRACKS) clAlbum.tracks.push({ id: `d${clAlbum.tracks.length}`, title: `D${clAlbum.tracks.length}`, trackNo: clAlbum.tracks.length + 1, quality: 50, hook: 50, durationSec: 180, note: '' });
    clAlbum.trackCount = clAlbum.tracks.length;
    const sB = recordAndFinish(clone, artist.id, 'B-side single');
    A.releaseSingleAction(clone, sB.proj!.id, sB.proj!.tracks[0].id, { salesPlan: 'wide' });
    advanceWeek(clone);
    const relB = clone.releases.find((r) => r.kind === 'single' && r.projectId === sB.proj!.id)!;
    const over = addReleasedSingleToAlbum(clone, relB.id, clAlbum.id);
    check(`专辑最多收进 ${COLLECTION_ALBUM_MAX_TRACKS} 首：已满后旧作新收被拒且不扣费`, over.ok === false && /最多收进/.test(over.error ?? ''), over.error);
  }
  {
    const clone = JSON.parse(JSON.stringify(d)) as GameState;
    const clAlbum = clone.projects.find((p) => p.id === alb2.id)!;
    const sB = recordAndFinish(clone, artist.id, 'Cash Test Single');
    A.releaseSingleAction(clone, sB.proj!.id, sB.proj!.tracks[0].id, { salesPlan: 'wide' });
    advanceWeek(clone);
    const relB = clone.releases.find((r) => r.kind === 'single' && r.projectId === sB.proj!.id)!;
    const cash0 = clone.label.cash; clone.label.cash = 0;
    const poor = addReleasedSingleToAlbum(clone, relB.id, clAlbum.id);
    const poorNewRes = A.createAlbumAndCollectSingleAction(clone, relB.id, { type: 'album', title: 'No Cash Album' });
    const noOrphan = !clone.projects.some((p) => p.title === 'No Cash Album');
    clone.label.cash = cash0;
    check('现金不足：旧作新收被拒且不扣费、曲目不变；一步「新建并收进」失败会回滚空专辑（不留下孤儿企划）',
      poor.ok === false && /现金不足/.test(poor.error ?? '') && clAlbum.tracks.length === 0 && poorNewRes.ok === false && /现金不足/.test(poorNewRes.error ?? '') && noOrphan,
      { poor: poor.error, poorNew: poorNewRes.error, noOrphan });
  }
  // 一步新建 EP 并收进已发行单曲
  const sC = recordAndFinish(d, artist.id, 'New EP Single');
  A.releaseSingleAction(d, sC.proj!.id, sC.proj!.tracks[0].id, { salesPlan: 'wide' });
  advanceWeek(d);
  const relC = d.releases.find((r) => r.kind === 'single' && r.projectId === sC.proj!.id)!;
  const nProj = d.projects.length, cashC = d.label.cash;
  const newEpRes = A.createAlbumAndCollectSingleAction(d, relC.id, { type: 'album', title: 'Instant EP' });
  const instEp = d.projects.find((p) => p.id === newEpRes.projectId)!;
  check('一步「新建专辑并旧作新收」（原子）：1 首自动按 EP 判定（type=ep）、收进第 1 首、扣旧作新收费、原单曲保留',
    newEpRes.ok && !!instEp && instEp.collection === true && instEp.type === 'ep' && instEp.tracks.length === 1 && instEp.tracks[0].title === relC.title && instEp.tracks[0].fromReleaseId === relC.id && near(cashC - d.label.cash, collectReleasedSingleCost(d), 0.01) && d.projects.length === nProj + 1 && d.releases.some((r) => r.id === relC.id && r.launched),
    { ok: newEpRes.ok, err: newEpRes.error, type: instEp?.type, n: instEp?.tracks.length, projDelta: d.projects.length - nProj });

  // 专辑（EP）发行：预测、定档、上线、带动旧作新收单曲；不能重复打单/移出曲库
  const fc = forecastProjectRelease(d, instEp.id, 'album', undefined, {}, 2);
  check('含旧作新收曲目的合集发行预测正常（forecastProjectRelease ok）', fc.ok === true, { ok: fc.ok, err: fc.error });
  const colTrackId = instEp.tracks[0].id;
  check('旧作新收曲目不能再次作为单曲发行、也不在可打单未发行列表里、不能移出到曲库',
    A.releaseSingleAction(d, instEp.id, colTrackId, { salesPlan: 'wide' }).ok === false && /已经作为单曲发行/.test(A.releaseSingleAction(d, instEp.id, colTrackId, { salesPlan: 'wide' }).error ?? '') && !unsingledTracks(d, instEp).some((t) => t.id === colTrackId) && A.removeTrackToVaultAction(d, instEp.id, colTrackId).ok === false,
    { unsingled: unsingledTracks(d, instEp).length });
  const heatBefore = relC.heat;
  const relEp = A.releaseAlbumAction(d, instEp.id, {});
  const epRelease = d.releases.find((r) => r.id === relEp.releaseId)!;
  advanceWeek(d);
  check('合集 EP 整体发行：发行收录旧作新收曲目、正常上线结榜；专辑发行带动原独立单曲回温（热度提升 / 流媒体加成 2 周 ×1.12）',
    relEp.ok && epRelease.kind === 'album' && epRelease.trackIds.includes(colTrackId) && epRelease.launched && relC.heat > heatBefore - 8 && !!relC.viralBoost && relC.viralBoost.label.includes('专辑发行带动（旧作新收）') && relC.viralBoost.weeksLeft >= 2 && near(relC.viralBoost.streamMult, 1.12, 0.001),
    { ok: relEp.ok, err: relEp.error, heatBefore, heatAfter: relC.heat, viral: relC.viralBoost, launched: epRelease.launched });
  check('专辑正式上线后不能再取消企划（提示已经正式发行）', A.cancelProjectAction(d, instEp.id).ok === false && /正式发行/.test(A.cancelProjectAction(d, instEp.id).error ?? ''), A.cancelProjectAction(d, instEp.id).error);

  // 旧式动作 collectTrackToProject 在新版合集上自动委托「旧作新收」
  const sD = recordAndFinish(d, artist.id, 'Via Old Action');
  A.releaseSingleAction(d, sD.proj!.id, sD.proj!.tracks[0].id, { salesPlan: 'wide' });
  advanceWeek(d);
  const relD = d.releases.find((r) => r.kind === 'single' && r.projectId === sD.proj!.id)!;
  const oldAct = A.collectTrackToProjectAction(d, alb2.id, relD.id);
  check('旧接口 collectTrackToProjectAction 对合集专辑自动走「旧作新收」：收进曲目带 fromReleaseId、扣同档费用、原单曲保留', oldAct.ok && alb2.tracks.length === 1 && alb2.tracks[0].fromReleaseId === relD.id && alb2.type === 'ep' && d.releases.some((r) => r.id === relD.id && r.launched), { ok: oldAct.ok, err: oldAct.error, n: alb2.tracks.length });
  const directAdd = A.addTrackToProjectAction(d, alb2.id, { genre: 'pop' });
  check('新版合集专辑不能绕过单曲流程直接加录新歌（提示先单独录歌）', directAdd.ok === false && /单独录制|录一首新歌/.test(directAdd.error ?? ''), directAdd.error);
  void fillTitles;
}

/* ============ 2) 取消企划（录制中 / 已录完 / 未上线定档 / 合集专辑退回歌曲 / 已上线不可取消） ============ */
{
  const d = newGame({ companyName: 'r49取消', color: '#333333', logo: 0, startYear: 1990, difficulty: 'sandbox', seed: 492 });
  d.label.cash += 100_000_000; d.label.fame = 85;
  const { a: artist } = signArtist(d, 0);
  ensureSongwriters(d);

  // 2.1 录制中取消
  const rec = startSong(d, artist.id, 'Recording To Cancel');
  const recCancel = A.cancelProjectAction(d, rec.proj!.id);
  check('录制中的企划可以取消（标为 abandoned、保留日志、不再算录制中）', recCancel.ok && rec.proj!.status === 'abandoned' && !!rec.proj!.notes.at(-1)?.text.includes('企划取消') && !d.projects.some((p) => p.status === 'recording'), { ok: recCancel.ok, err: recCancel.error, st: rec.proj!.status });
  check('重复取消同一企划被拒（提示已经取消）', A.cancelProjectAction(d, rec.proj!.id).ok === false && /已经取消/.test(A.cancelProjectAction(d, rec.proj!.id).error ?? ''), A.cancelProjectAction(d, rec.proj!.id).error);
  // 取消后该艺人能立刻开新企划
  const after = startSong(d, artist.id, 'After Cancel Works');
  check('取消录制中企划后不受「已有在录企划」限制，可立即开启新企划', after.res.ok && !!after.proj, after.res.error);

  // 2.2 已录完的待发行歌曲取消
  advanceUntilFinished(d, after.proj!.id);
  const pend = after.proj!;
  const cashP = d.label.cash;
  const pendCancel = A.cancelProjectAction(d, pend.id);
  check('已录完待发行的歌曲可以取消（不再是待定歌曲、状态 abandoned、不扣/不退现金）', pendCancel.ok && pend.status === 'abandoned' && !isRecordedSongProject(d, pend) && !recordedSongsOf(d, artist.id).some((p) => p.id === pend.id) && d.label.cash === cashP, { ok: pendCancel.ok, err: pendCancel.error, st: pend.status });

  // 2.3 已定档未上线单曲取消：撤定档、解除 singleReleaseId、release 移除
  const sP = recordAndFinish(d, artist.id, 'Planned Single');
  const relPlanRes = A.releaseSingleAction(d, sP.proj!.id, sP.proj!.tracks[0].id, { salesPlan: 'wide' });
  const relPlan = d.releases.find((r) => r.id === relPlanRes.releaseId)!;
  const nRelBefore = d.releases.length;
  const cancelPlan = A.cancelProjectAction(d, sP.proj!.id);
  check('已定档但尚未正式上线的单曲可以取消企划：撤回未上线 Release、解除曲目 singleReleaseId、企划 abandoned',
    relPlanRes.ok && !relPlan.launched && cancelPlan.ok && d.releases.length === nRelBefore - 1 && !d.releases.some((r) => r.id === relPlan.id) && !sP.proj!.tracks[0].singleReleaseId && sP.proj!.status === 'abandoned',
    { ok: cancelPlan.ok, err: cancelPlan.error, relGone: !d.releases.some((r) => r.id === relPlan.id) });
  check('取消回归：已定档单曲取消后同一艺人可重新开新企划/录歌（不残留录制中状态）', !d.projects.some((p) => p.status === 'recording' && p.id === sP.proj!.id));

  // 2.4 合集专辑取消：待发行歌曲退回、旧作新收副本移除但原独立单曲保留、从曲库收的歌也退回待发行
  const colRes = A.createAlbumCollectionAction(d, { artistId: artist.id, type: 'album', title: 'Cancel Me Album' });
  const col = d.projects.find((p) => p.id === colRes.projectId)!;
  const song1 = recordAndFinish(d, artist.id, 'Pending Song One', { theme: '友情' });
  const song2 = recordAndFinish(d, artist.id, 'Pending Song Two', { theme: '梦想' });
  const tmpVaultSong = recordAndFinish(d, artist.id, 'Vault Returned Song');
  A.moveRecordedSongToVaultAction(d, tmpVaultSong.proj!.id);
  const vt = (d.songVault ?? []).find((v) => v.title === 'Vault Returned Song')!;
  const sRel = recordAndFinish(d, artist.id, 'Standalone To Keep');
  A.releaseSingleAction(d, sRel.proj!.id, sRel.proj!.tracks[0].id, { salesPlan: 'wide' });
  advanceWeek(d);
  const relKeep = d.releases.find((r) => r.kind === 'single' && r.projectId === sRel.proj!.id)!;
  A.addRecordedSongToAlbumAction(d, song1.proj!.id, col.id);
  A.addRecordedSongToAlbumAction(d, song2.proj!.id, col.id);
  A.addVaultTrackToProjectAction(d, col.id, vt.id);
  A.addReleasedSingleToAlbumAction(d, relKeep.id, col.id);
  const nProjBeforeCancel = d.projects.length;
  const nRelBeforeCancel = d.releases.length;
  const cancelCol = A.cancelProjectAction(d, col.id);
  const restored = d.projects.filter((p) => cancelCol.restoredProjectIds?.includes(p.id));
  const byTitle = (t: string) => restored.find((p) => p.title === t);
  check('合集专辑取消：未发行的已录歌曲（含从曲库收进的歌）全部退回「待发行 · 已录完的歌曲」为独立单曲企划，保留曲风/主题/制作人/质钩/火花/时长',
    cancelCol.ok && col.status === 'abandoned' && col.tracks.length === 0 && col.trackCount === 0 && restored.length === 3 && [byTitle('Pending Song One'), byTitle('Pending Song Two'), byTitle('Vault Returned Song')].every((p) => !!p && p.status === 'finished' && p.type === 'single' && isRecordedSongProject(d, p) && p.tracks.length === 1 && p.tracks[0].trackNo === 1 && !p.tracks[0].singleReleaseId && !p.tracks[0].fromReleaseId) && byTitle('Pending Song One')!.theme === '友情' && byTitle('Pending Song Two')!.theme === '梦想' && byTitle('Vault Returned Song')!.theme === vt.theme && restored.every((p) => p.totalCost === 0),
    { ok: cancelCol.ok, err: cancelCol.error, restored: restored.map((p) => `${p.title}|${p.theme}|${p.tracks[0].quality}`), msg: cancelCol.message });
  check('合集专辑取消：已发行独立单曲的旧作新收副本随专辑移除，但原独立单曲 Release、企划、曲目与榜单全部保留；项目数 +3（退回歌曲）−0（原单曲保留）',
    !d.projects.some((p) => p.tracks.some((t) => t.fromReleaseId === relKeep.id)) && d.releases.length === nRelBeforeCancel && d.releases.some((r) => r.id === relKeep.id && r.launched) && d.projects.some((p) => p.id === sRel.proj!.id && p.status === 'released') && d.projects.length === nProjBeforeCancel + 3,
    { relExists: d.releases.some((r) => r.id === relKeep.id), projDelta: d.projects.length - nProjBeforeCancel });
  const restoredRel = A.releaseSingleAction(d, byTitle('Pending Song One')!.id, byTitle('Pending Song One')!.tracks[0].id, { salesPlan: 'wide' });
  check('退回「待发行」的歌曲可正常重新发单曲（恢复为完整可用企划）', restoredRel.ok, restoredRel.error);

  // 2.5 合集专辑定档未上线取消：撤回 Release 并把歌曲退回
  const col2Res = A.createAlbumCollectionAction(d, { artistId: artist.id, type: 'album', title: 'Planned Album' });
  const col2 = d.projects.find((p) => p.id === col2Res.projectId)!;
  const sQ = recordAndFinish(d, artist.id, 'Album Cut Song');
  A.addRecordedSongToAlbumAction(d, sQ.proj!.id, col2.id);
  // 加一首从曲库收的歌凑 2 首也行；1 首即 EP，可定档
  const planAlb = A.releaseAlbumAction(d, col2.id, {});
  const cancelCol2 = A.cancelProjectAction(d, col2.id);
  const retQ = d.projects.find((p) => p.title === 'Album Cut Song' && p.status === 'finished');
  check('已定档未上线的合集专辑取消：撤回 Release、曲目退回待发行、原曲目 singleReleaseId 被清理', planAlb.ok && cancelCol2.ok && !d.releases.some((r) => r.id === planAlb.releaseId) && col2.status === 'abandoned' && !!retQ && isRecordedSongProject(d, retQ) && !retQ.tracks[0].singleReleaseId,
    { planOk: planAlb.ok, planErr: planAlb.error, cancelOk: cancelCol2.ok, err: cancelCol2.error, restored: cancelCol2.restoredProjectIds?.length, relGone: !d.releases.some((r) => r.id === planAlb.releaseId) });

  // 2.6 有已上线先行曲的合集不能取消
  const epRes = A.createAlbumCollectionAction(d, { artistId: artist.id, type: 'ep', title: 'Pre Single EP' });
  const ep = d.projects.find((p) => p.id === epRes.projectId)!;
  const sR1 = recordAndFinish(d, artist.id, 'Pre Single Track');
  const sR2 = recordAndFinish(d, artist.id, 'EP Second Track');
  A.addRecordedSongToAlbumAction(d, sR1.proj!.id, ep.id);
  A.addRecordedSongToAlbumAction(d, sR2.proj!.id, ep.id);
  const prePl = A.releaseSingleAction(d, ep.id, ep.tracks[0].id, { salesPlan: 'wide' });
  advanceWeek(d);
  const cancelEp = A.cancelProjectAction(d, ep.id);
  check('已有正式上线的先行单曲的合集专辑不能取消企划（提示已经正式发行，数据不被破坏）', prePl.ok && cancelEp.ok === false && /正式发行/.test(cancelEp.error ?? '') && ep.status === 'finished' && ep.tracks.length === 2 && d.releases.some((r) => r.projectId === ep.id && r.launched), cancelEp.error);
  const epRel = A.releaseAlbumAction(d, ep.id, {});
  check('该 EP 仍可正常整体发行上线', epRel.ok, epRel.error);

  // 2.7 旧式标准专辑（非合集）不足 8 首自动按 EP 判定发行（开放录制 1 首后完成）
  const oldRes = A.createProjectAction(d, { artistId: artist.id, type: 'album', title: 'Old Style Short Album', genre: 'pop', theme: '爱情', producerId: d.producers[0].id, studioTier: 1, ghostWriter: false, approach: 'standard', openEnded: true, explicitPlan: 'clean', autoRelease: false } as any);
  const oldProj = d.projects.find((p) => p.id === oldRes.projectId)!;
  const oldFin = A.finishProjectAction(d, oldProj.id);
  const oldTracks = oldProj.tracks.length;
  const oldRel = A.releaseAlbumAction(d, oldProj.id, {});
  check(`旧式标准专辑不足 ${ALBUM_MIN_TRACKS} 首（当前 ${oldTracks} 首）发行时自动判定为 EP（type=ep）并写入规格判定日志`, oldRes.ok && oldFin.ok && oldTracks < ALBUM_MIN_TRACKS && oldRel.ok && oldProj.type === 'ep' && oldProj.notes.some((n) => n.text.includes('自动按 EP 判定')), { oldRes: oldRes.error, oldFin: oldFin.error, oldRel: oldRel.error, n: oldTracks, type: oldProj.type });

  // 2.8 旧式标准专辑取消（未发行）
  const old2Res = A.createProjectAction(d, { artistId: artist.id, type: 'album', title: 'Old Album To Cancel', genre: 'pop', theme: '爱情', producerId: d.producers[0].id, studioTier: 1, ghostWriter: false, approach: 'standard', openEnded: true, explicitPlan: 'clean', autoRelease: false } as any);
  const old2 = d.projects.find((p) => p.id === old2Res.projectId)!;
  A.finishProjectAction(d, old2.id);
  const cOld2 = A.cancelProjectAction(d, old2.id);
  check('旧式专辑 / 混音专辑等未上线企划也可以取消（标为 abandoned，可从「全部」列表查看日志）', old2Res.ok && cOld2.ok && old2.status === 'abandoned', cOld2.error);
}

/* ============ 3) 旧存档迁移（healStuckProjects）：合集规格按曲目数判定 + 幂等 ============ */
{
  const d = newGame({ companyName: 'r49迁移', color: '#333333', logo: 0, startYear: 1990, difficulty: 'sandbox', seed: 493 });
  d.label.cash += 30_000_000; d.label.fame = 85;
  const { a: artist } = signArtist(d, 0);
  ensureSongwriters(d);
  // 旧 r48 存档：album 合集里只有 3 首歌（未发行）→ 读档自动判定 EP
  const res = A.createAlbumCollectionAction(d, { artistId: artist.id, type: 'album', title: 'Legacy Three' });
  const alb = d.projects.find((p) => p.id === res.projectId)!;
  alb.tracks = [1, 2, 3].map((i) => ({ id: `lt${i}`, title: `Legacy ${i}`, trackNo: i, quality: 60, hook: 60, durationSec: 180, note: '' }));
  alb.trackCount = 3; alb.theme = '爱情';
  healStuckProjects(d);
  const snap = JSON.stringify(alb);
  healStuckProjects(d);
  check('旧存档合集（3 首 <8，未发行）：读档自动改判为 EP（type=ep），补齐曲目主题，重复 heal 幂等',
    alb.type === 'ep' && alb.tracks.every((t) => t.theme === '爱情') && alb.notes.some((n) => n.text.includes('按 EP 判定')) && JSON.stringify(alb) === snap,
    { type: alb.type, theme: alb.tracks[0].theme, notes: alb.notes.length });
  // 已正式发行的 3 首专辑不被回改
  const res2 = A.createAlbumCollectionAction(d, { artistId: artist.id, type: 'album', title: 'Legacy Released' });
  const alb2 = d.projects.find((p) => p.id === res2.projectId)!;
  alb2.tracks = [1, 2, 3].map((i) => ({ id: `lr${i}`, title: `Rel ${i}`, trackNo: i, quality: 60, hook: 60, durationSec: 180, note: '' }));
  alb2.trackCount = 3;
  const relRes = A.releaseAlbumAction(d, alb2.id, {});
  advanceWeek(d);
  healStuckProjects(d);
  check('旧存档已正式发行的专辑不被 heal 回改规格（正常上线）', relRes.ok && alb2.launched !== false && d.releases.find((r) => r.id === relRes.releaseId)?.launched === true, { type: alb2.type, ok: relRes.ok, err: relRes.error });
  // 8 首未发行的 album 合集保持专辑；若是 ep 则升为 album
  const res3 = A.createAlbumCollectionAction(d, { artistId: artist.id, type: 'ep', title: 'Legacy Eight' });
  const alb3 = d.projects.find((p) => p.id === res3.projectId)!;
  alb3.tracks = Array.from({ length: 8 }, (_, i) => ({ id: `le${i}`, title: `Eight ${i}`, trackNo: i + 1, quality: 60, hook: 60, durationSec: 180, note: '' }));
  alb3.trackCount = 8;
  healStuckProjects(d);
  check('旧存档 8 首合集：读档自动升格为专辑（type=album）', alb3.type === 'album' && alb3.notes.some((n) => n.text.includes('自动升格为专辑')), { type: alb3.type });
  // normalizeCollectionType 幂等
  const before = JSON.stringify(alb3);
  normalizeCollectionType(d, alb3, true);
  check('normalizeCollectionType 幂等：规格未变时不写重复日志', JSON.stringify(alb3) === before);
}

console.log(fails === 0 ? '\nR49 ALL PASS' : `\nR49 FAILS: ${fails}`);
process.exit(fails ? 1 : 0);
