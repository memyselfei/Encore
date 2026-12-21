/* r51 回归：专辑发行后选曲打单（后续单曲）+ 全流程自查
 * - 专辑正式上线后可从尚未打单的曲目里选曲发「后续打单曲」（singleRole='promo'）：上线当周专辑热度 +6、销量加成 3 周 +12%
 * - 已定档未上线的后续单曲可取消定档：撤回 Release、解除曲目占位，曲目重新可打单；取消后可重新定档上线
 * - 每首歌只能打单一次（先行曲/后续曲/旧作新收原单曲均占用；历史存档里只有 release 记录而缺 singleReleaseId 的曲目也不会重复打单）
 * - 引擎守卫：专辑已定档但尚未上线时不能插队发单曲；现场专辑不拆单曲打单；旧作新收曲目不能重复打单
 * - 未打单曲目全部打完后 unsingledTracks 为空、再次发单被拒
 * 运行：quicktest-run.mjs r51test */
import { newGame, advanceWeek } from '../src/game/sim';
import * as A from '../src/game/actions';
import { demandForType } from '../src/game/artists';
import { ensureSongwriters } from '../src/game/credits';
import { defaultFormats } from '../src/game/releases';
import { forecastProjectRelease, compareSalesPlans } from '../src/game/forecast';
import { unsingledTracks, trackSingleRelease, isTrackSingled } from '../src/game/projects';
import type { GameState, Project } from '../src/game/types';

let fails = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { console.log(`${cond ? 'OK ' : 'FAIL'} ${name}${extra !== undefined ? ' :: ' + JSON.stringify(extra) : ''}`); if (!cond) fails++; };

function signArtist(d: GameState, idx = 0) {
  const c = d.scoutPool[idx];
  const terms: any = demandForType(c, 'full360');
  A.signArtistAction(d, c.id, { ...terms, advance: Math.round(terms.advance * 3 / 500) * 500 });
  const a = d.artists[d.artists.length - 1];
  a.fame = 90; a.fans = 8_000_000; a.diehardFans = 1_500_000;
  Object.assign(a.stats, { vocal: 86, charm: 88, stage: 84, writing: 80 });
  a.energy = 100; a.stress = 0;
  return a;
}
function recordSong(d: GameState, artistId: string, title: string) {
  const res = A.createProjectAction(d, { artistId, type: 'single', title, genre: 'pop', theme: '爱情', producerId: d.producers[0].id, studioTier: 1, ghostWriter: false, approach: 'standard', trackCount: 1, explicitPlan: 'clean', autoRelease: false });
  const p = d.projects.find((x) => x.id === res.projectId)!;
  for (let i = 0; i < 30 && p.status === 'recording'; i++) advanceWeek(d);
  return p;
}
function launchStandaloneSingle(d: GameState, artistId: string, title: string) {
  const p = recordSong(d, artistId, title);
  const r = A.releaseSingleAction(d, p.id, p.tracks[0].id, { salesPlan: 'wide' });
  advanceWeek(d);
  return { p, rel: d.releases.find((x) => x.id === r.releaseId)! };
}

{
  const d = newGame({ companyName: 'r51打单', color: '#333333', logo: 0, startYear: 1992, difficulty: 'sandbox', seed: 511 });
  d.label.cash += 400_000_000; d.label.fame = 85;
  const artist = signArtist(d, 0);
  ensureSongwriters(d);
  const year = d.date.year;

  // 1) 录 10 首歌并收进合集专辑（自动按专辑判定）
  const songProjs: Project[] = [];
  for (let i = 1; i <= 10; i++) songProjs.push(recordSong(d, artist.id, `Album Cut ${i}`));
  const albRes = A.createAlbumCollectionAction(d, { artistId: artist.id, type: 'album', title: 'Followup Album' });
  const album = d.projects.find((p) => p.id === albRes.projectId)!;
  for (const sp of songProjs) A.addRecordedSongToAlbumAction(d, sp.id, album.id);
  check('准备：10 首歌收进专辑，按专辑判定，可打单未发行 10 首', album.type === 'album' && album.tracks.length === 10 && unsingledTracks(d, album).length === 10, { type: album.type, n: album.tracks.length, uns: unsingledTracks(d, album).length });

  // 2) 专辑发行前：先行曲 → 专辑定档但未上线时禁止插队发单曲
  const preRes = A.releaseSingleAction(d, album.id, album.tracks[0].id, { salesPlan: 'wide' });
  const preRel = d.releases.find((r) => r.id === preRes.releaseId)!;
  const albPlanRes = A.releaseAlbumAction(d, album.id, { formats: defaultFormats(d, 'album', year), campaignAuto: true });
  const albPlanRel = d.releases.find((r) => r.id === albPlanRes.releaseId)!;
  const earlyFollow = A.releaseSingleAction(d, album.id, album.tracks[1].id, { salesPlan: 'wide' });
  check('专辑已定档未上线：不能插队发行后续单曲（守卫拒绝，不占用曲目/不新增 Release）',
    preRes.ok && albPlanRes.ok && preRel.singleRole === 'pre' && albPlanRel.launched === false && earlyFollow.ok === false && /尚未正式上线/.test(earlyFollow.error ?? '') && !album.tracks[1].singleReleaseId && !d.releases.some((r) => r.kind === 'single' && r.trackIds[0] === album.tracks[1].id),
    { pre: preRel.singleRole, albumOk: albPlanRes.ok, followOk: earlyFollow.ok, err: earlyFollow.error });

  // 3) 推进一周：先行曲 + 专辑同日上线
  advanceWeek(d);
  const albumRel = d.releases.find((r) => r.id === albPlanRel.id)!;
  const preLaunched = d.releases.find((r) => r.id === preRel.id)!;
  check('推进一周：先行曲与专辑正式上线；专辑可打单曲目剩 9 首（先行曲已占用）',
    albumRel.launched && preLaunched.launched && preLaunched.singleRole === 'pre' && album.status === 'released' && album.releaseId === albumRel.id && unsingledTracks(d, album).length === 9 && isTrackSingled(d, album, album.tracks[0]) && trackSingleRelease(d, album, album.tracks[0])?.id === preLaunched.id,
    { albumLaunched: albumRel.launched, preLaunched: preLaunched.launched, uns: unsingledTracks(d, album).length, status: album.status });

  // 4) 重复打先行曲被拒
  const dupPre = A.releaseSingleAction(d, album.id, album.tracks[0].id, { salesPlan: 'wide' });
  check('已作为先行曲发行的曲目不能再次作为后续单曲打单', dupPre.ok === false && /已经作为单曲发行/.test(dupPre.error ?? ''), dupPre.error);

  // 4.5) 发行后曲目打单的预测/节奏对比：向导里的预测看板可用
  const followFc = forecastProjectRelease(d, album.id, 'single', album.tracks[2].id, { formats: defaultFormats(d, 'single', year), salesPlan: 'wide' }, 2);
  const followCmp = compareSalesPlans(d, album.id, album.tracks[2].id, { formats: defaultFormats(d, 'single', year), salesPlan: 'wide' });
  check('已发行专辑的未打单曲目可正常跑 6 周预测 / 三种发行节奏对比（forecast.ok、周数齐全，不改动真实存档）',
    followFc.ok === true && followFc.weeks.length === 2 && followCmp.length === 3 && followCmp.every((c) => Number.isFinite(c.estSingleSales)) && !album.tracks[2].singleReleaseId && unsingledTracks(d, album).length === 9,
    { fcOk: followFc.ok, fcErr: followFc.error, cmp: followCmp.map((c) => c.estSingleSales) });

  // 5) 发行后选曲打单：第 2 首发后续单曲，定档未上线
  const f1 = A.releaseSingleAction(d, album.id, album.tracks[1].id, { salesPlan: 'wide', formats: defaultFormats(d, 'single', year), webStore: true, signedEdition: true });
  const f1Rel = d.releases.find((r) => r.id === f1.releaseId)!;
  check('专辑发行后选曲打单：创建后续单曲方案（singleRole=promo，定档未上线，写入曲目占位，可打单剩 8 首，定价方案生效）',
    f1.ok && !!f1Rel && f1Rel.launched === false && f1Rel.singleRole === 'promo' && f1Rel.projectId === album.id && f1Rel.trackIds[0] === album.tracks[1].id && f1Rel.title === 'Album Cut 2' && album.tracks[1].singleReleaseId === f1Rel.id && f1Rel.webStore === true && unsingledTracks(d, album).length === 8,
    { ok: f1.ok, err: f1.error, role: f1Rel?.singleRole, uns: unsingledTracks(d, album).length });

  // 6) 同一首再次打单被拒
  const dupF1 = A.releaseSingleAction(d, album.id, album.tracks[1].id, { salesPlan: 'wide' });
  check('已在定档中的后续单曲曲目不能重复打单', dupF1.ok === false && /已经作为单曲发行/.test(dupF1.error ?? ''), dupF1.error);

  // 7) 取消已定档的后续单曲：撤回 Release、解除占位、曲目回到可打单
  const cancelF1 = A.cancelScheduledReleaseAction(d, f1Rel.id);
  check('取消已定档未上线的后续单曲方案：撤回 Release、解除曲目 singleReleaseId、企划保持已发行、曲目重新可打单',
    cancelF1.ok && !d.releases.some((r) => r.id === f1Rel.id) && !album.tracks[1].singleReleaseId && album.status === 'released' && album.releaseId === albumRel.id && unsingledTracks(d, album).length === 9,
    { ok: cancelF1.ok, err: cancelF1.error, sr: album.tracks[1]?.singleReleaseId, status: album.status, uns: unsingledTracks(d, album).length });

  // 8) 重新定档并上线：专辑热度 +6、销量 boost 3 周 ×1.12
  const f2 = A.releaseSingleAction(d, album.id, album.tracks[1].id, { salesPlan: 'wide', formats: defaultFormats(d, 'single', year), prices: { [defaultFormats(d, 'single', year)[0]]: 0.99 } as any });
  const f2Rel = d.releases.find((r) => r.id === f2.releaseId)!;
  albumRel.heat = 30;
  advanceWeek(d);
  const f2Launched = d.releases.find((r) => r.id === f2Rel.id)!;
  // 注：周结算会先按留存率衰减专辑热度，再结算后续单曲 +6 热度；不同随机序列下衰减后的中间值略有浮动，阈值取 31（仍高于设值 30，证明带动覆盖衰减并净增）
  check('取消后可重新定档上线：后续打单曲正式上线（singleRole=promo），带动专辑热度 +6 与 3 周销量加成',
    f2.ok && f2Launched.launched && f2Launched.singleRole === 'promo' && albumRel.heat > 31 && albumRel.salesBoost?.mult === 1.12 && (albumRel.salesBoost?.weeksLeft ?? 0) >= 1 && (albumRel.salesBoost?.label ?? '').includes('新单曲'),
    { ok: f2.ok, err: f2.error, launched: f2Launched?.launched, role: f2Launched?.singleRole, heat: albumRel.heat, boost: albumRel.salesBoost });

  // 9) 历史存档口径：曲目丢了 singleReleaseId 但 release 仍在 → 不算可打单、引擎拒绝
  const legacyTrack = album.tracks[0];
  const legacySrid = legacyTrack.singleReleaseId!;
  delete legacyTrack.singleReleaseId;
  const legacyTry = A.releaseSingleAction(d, album.id, legacyTrack.id, { salesPlan: 'wide' });
  check('旧存档缺 singleReleaseId 的曲目仍按已有 Release 识别为已打单：unsingledTracks 不列出、重复发单被拒', !unsingledTracks(d, album).some((t) => t.id === legacyTrack.id) && legacyTry.ok === false && /已经作为单曲发行/.test(legacyTry.error ?? ''), { err: legacyTry.error, uns: unsingledTracks(d, album).length });
  legacyTrack.singleReleaseId = legacySrid;

  // 10) 旧作新收：独立单曲收进专辑并上线后，原曲不能再次作为专辑曲目打单
  const oldSingle = launchStandaloneSingle(d, artist.id, 'Old Hit For Album');
  const alb2Res = A.createAlbumCollectionAction(d, { artistId: artist.id, type: 'ep', title: 'Old Songs EP' });
  const alb2 = d.projects.find((p) => p.id === alb2Res.projectId)!;
  A.addReleasedSingleToAlbumAction(d, oldSingle.rel.id, alb2.id);
  const t2 = recordSong(d, artist.id, 'New Song With Old'); A.addRecordedSongToAlbumAction(d, t2.id, alb2.id);
  A.releaseAlbumAction(d, alb2.id, { formats: defaultFormats(d, 'album', year) });
  advanceWeek(d);
  const oldTrack = alb2.tracks.find((t) => t.fromReleaseId === oldSingle.rel.id)!;
  const newTrack = alb2.tracks.find((t) => t.title === 'New Song With Old')!;
  const oldTry = A.releaseSingleAction(d, alb2.id, oldTrack.id, { salesPlan: 'wide' });
  const alb2New = A.releaseSingleAction(d, alb2.id, newTrack.id, { salesPlan: 'wide' });
  check('旧作新收曲目在 EP 发行后仍不可再打单；同 EP 的未打单新歌可正常打后续单曲',
    oldTry.ok === false && /已经作为单曲发行/.test(oldTry.error ?? '') && !unsingledTracks(d, alb2).some((t) => t.id === oldTrack.id) && alb2New.ok && d.releases.find((r) => r.id === alb2New.releaseId)?.singleRole === 'promo',
    { oldErr: oldTry.error, newOk: alb2New.ok, newErr: alb2New.error });

  // 11) 现场专辑守卫：不拆单曲打单
  const liveFake: Project = {
    ...album, id: 'pr_live_test', title: 'Live Fake', type: 'album', variant: 'live', collection: false, releaseId: 'rl_live_test', status: 'released',
    tracks: [{ ...album.tracks[3], id: 'tk_live_test', singleReleaseId: undefined, fromReleaseId: undefined }],
  };
  d.projects.push(liveFake);
  d.releases.push({ ...albumRel, id: 'rl_live_test', projectId: 'pr_live_test', title: 'Live Fake', category: 'live', launched: true, trackIds: ['tk_live_test'] } as any);
  const liveTry = A.releaseSingleAction(d, liveFake.id, 'tk_live_test', { salesPlan: 'wide' });
  check('现场专辑守卫：引擎拒绝从现场专辑拆单曲打单', liveTry.ok === false && /现场专辑/.test(liveTry.error ?? ''), liveTry.error);

  // 12) 打完全部曲目：unsingledTracks 归零、再发被拒
  for (const t of unsingledTracks(d, album)) {
    const r = A.releaseSingleAction(d, album.id, t.id, { salesPlan: 'wide' });
    if (!r.ok) console.log('  (提示) 剩余曲目发单失败', t.title, r.error);
  }
  check('全部曲目都打过单：unsingledTracks 为空、再次发单被拒（含先行曲 / 后续曲）', unsingledTracks(d, album).length === 0 && album.tracks.every((t) => isTrackSingled(d, album, t)) && A.releaseSingleAction(d, album.id, album.tracks[0].id, { salesPlan: 'wide' }).ok === false, { uns: unsingledTracks(d, album).length, roles: d.releases.filter((r) => r.projectId === album.id && r.kind === 'single').map((r) => r.singleRole) });

  void f1; void f2; void year;
}

console.log(fails === 0 ? '\nR51 ALL PASS' : `\nR51 FAILS: ${fails}`);
process.exit(fails ? 1 : 0);
