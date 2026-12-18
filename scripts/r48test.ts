/* r48 回归：单曲先行工作流——每首歌单独录制（歌名统一：企划标题 = 主曲目名 = 发行标题；改名 / 作品页改名 / 旧存档迁移同步）
 * → 录完决定：💿 发单曲 / 📀 收进专辑或 EP 合集企划（新建或已有）/ 🗄️ 放入曲库（之后可从曲库收歌或用于精选集）
 * 运行：quicktest-run.mjs r48test */
import { newGame, advanceWeek, healStuckProjects } from '../src/game/sim';
import * as A from '../src/game/actions';
import { demandForType } from '../src/game/artists';
import { ensureSongwriters } from '../src/game/credits';
import { isRecordedSongProject, recordedSongsOf, artistVaultTracks, vaultReclaimCost, COLLECTION_ALBUM_MAX_TRACKS } from '../src/game/projects';
import { forecastProjectRelease } from '../src/game/forecast';
import { dollarScale } from '../src/game/eras';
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
  const p0 = d.producers[0];
  const res = A.createProjectAction(d, { artistId, type: 'single', title, genre: 'pop', theme: '爱情', producerId: p0.id, studioTier: 1, ghostWriter: false, approach: 'standard', trackCount: 1, explicitPlan: 'clean', autoRelease: false, ...extra });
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

/* ============ 1) 录一首歌 + 单曲命名统一（企划标题 = 主曲目名 = 发行标题） ============ */
{
  const d = newGame({ companyName: 'r48录歌', color: '#333333', logo: 0, startYear: 1990, difficulty: 'sandbox', seed: 481 });
  d.label.cash += 80_000_000; d.label.fame = 85;
  const { a: artist } = signArtist(d, 0);
  const p0 = d.producers[0];
  ensureSongwriters(d);

  const { res: cr, proj: proj } = startSong(d, artist.id, 'holiday', { bundledRemix: true });
  check('新界面「录一首新歌」= 单曲企划：创建成功、输入歌名 holiday 即企划标题，录制中不算已录完的歌曲', cr.ok && proj?.title === 'holiday' && proj.type === 'single' && proj.status === 'recording' && proj.makeRemix === true && !isRecordedSongProject(d, proj) && recordedSongsOf(d, artist.id).length === 0, { ok: cr.ok, err: cr.error, title: proj?.title });
  advanceUntilFinished(d, proj.id);
  check('录完一首歌：企划标题 = 主曲目名 = holiday（不再被随机曲名顶替），预录 Remix 版标题同步，进入待定已录歌曲池',
    proj.status === 'finished' && proj.tracks.length === 1 && proj.title === 'holiday' && proj.tracks[0].title === 'holiday' && (proj.bundledRemix?.title ?? '').startsWith('holiday (') && isRecordedSongProject(d, proj) && recordedSongsOf(d, artist.id).some((p) => p.id === proj.id),
    { projTitle: proj.title, trackTitle: proj.tracks[0]?.title, br: proj.bundledRemix?.title, st: proj.status });

  const ren = A.renameTrackAction(d, proj.id, proj.tracks[0].id, 'Holiday Night');
  check('改歌名：企划标题、主曲目名、预录 Remix 版标题同步更新（单曲命名始终统一）', ren.ok && proj.title === 'Holiday Night' && proj.tracks[0].title === 'Holiday Night' && (proj.bundledRemix?.title ?? '').startsWith('Holiday Night ('), { ok: ren.ok, proj: proj.title, track: proj.tracks[0].title, br: proj.bundledRemix?.title });

  // 录完 → 直接发单曲：发行标题统一；发行后改名三处同步
  const relRes = A.releaseSingleAction(d, proj.id, proj.tracks[0].id, { salesPlan: 'wide' });
  const rel = d.releases.find((r) => r.id === relRes.releaseId)!;
  check('决定发单曲：发行标题 = 企划标题 = 主曲目名（《Holiday Night》），发行后不再出现在待定歌曲池',
    relRes.ok && rel.title === 'Holiday Night' && rel.title === proj.title && proj.tracks[0].title === 'Holiday Night' && !isRecordedSongProject(d, proj) && !recordedSongsOf(d, artist.id).some((p) => p.id === proj.id),
    { ok: relRes.ok, err: relRes.error, title: rel?.title, proj: proj.title });
  const meta = A.updateReleaseMetaAction(d, rel.id, { title: 'Holiday Night (Deluxe)' });
  check('作品页改作品名：单曲发行标题 / 企划标题 / 主曲目名 / 预录 Remix 版标题全部同步', meta.ok && rel.title === 'Holiday Night (Deluxe)' && proj.title === 'Holiday Night (Deluxe)' && proj.tracks[0].title === 'Holiday Night (Deluxe)' && (proj.bundledRemix?.title ?? '').startsWith('Holiday Night (Deluxe) ('), { rel: rel.title, proj: proj.title, track: proj.tracks[0].title });
  advanceWeek(d);
  check('已发单曲正常上线结榜（无异常）', rel.launched && d.charts.lastSingles.length === 100 && Number.isFinite(rel.totalUnits), { launched: rel.launched, pos: rel.lastSinglePos });

  // 不填歌名自动生成：企划名 = 主曲目名 = 发行名
  const auto = recordAndFinish(d, artist.id, '');
  // title '' 会被 createProjectAction trim 为空 → params.title undefined? 显式传空字符串让 createProjectAction 处理
  const autoProj = auto.proj;
  check('不填歌名自动命名：企划标题 = 主曲目名（非空且一致）', !!autoProj && !!autoProj.title && autoProj.tracks[0]?.title === autoProj.title && isRecordedSongProject(d, autoProj), { proj: autoProj?.title, track: autoProj?.tracks[0]?.title, err: auto.res.error });
  // 清掉这张待定歌曲（放入曲库），避免影响后续计数
  if (autoProj) A.moveRecordedSongToVaultAction(d, autoProj.id);
  void p0;
}

/* ============ 2) 录完决定：收进专辑（新建 / 已有）、专辑整体发行、改专辑名、母带、上限、跨艺人保护 ============ */
{
  const d = newGame({ companyName: 'r48专辑', color: '#333333', logo: 0, startYear: 1990, difficulty: 'sandbox', seed: 482 });
  d.label.cash += 120_000_000; d.label.fame = 85;
  const { a: artist } = signArtist(d, 0);
  const { a: artist2 } = signArtist(d, 1);
  ensureSongwriters(d);

  // 新建空专辑合集：不收费、不自动录歌、无前期/周成本；空专辑不能发行
  const cash0 = d.label.cash;
  const newAlbum = A.createAlbumCollectionAction(d, { artistId: artist.id, type: 'album', title: 'My Era Album' });
  const album = d.projects.find((p) => p.id === newAlbum.projectId)!;
  check('新建空专辑合集：标为 collection、0 首、状态已完成待收歌、不扣现金、不占工期、不自动录歌',
    newAlbum.ok && album.collection === true && album.type === 'album' && album.title === 'My Era Album' && album.tracks.length === 0 && album.status === 'finished' && d.label.cash === cash0 && album.weeksTotal === 0 && album.openEnded !== true,
    { ok: newAlbum.ok, err: newAlbum.error, cashDelta: d.label.cash - cash0 });
  const relEmpty = A.releaseAlbumAction(d, album.id, {});
  check('空专辑合集不能筹备发行（提示先收进歌曲）', relEmpty.ok === false && /还没有歌曲|收进/.test(relEmpty.error ?? '') && !album.releaseId, relEmpty.error);

  // 单独录两首歌 → 收进已有专辑
  const sA = recordAndFinish(d, artist.id, 'Song One');
  const sB = recordAndFinish(d, artist.id, 'Song Two');
  const songA = sA.proj!, songB = sB.proj!;
  const aInfo = { cost: songA.totalCost, genre: songA.genre, theme: songA.theme, cohesion: songA.cohesion, q: songA.tracks[0].quality, h: songA.tracks[0].hook, prod: songA.tracks[0].producerName, spark: songA.tracks[0].spark, color: songA.cover.palette };
  const add1 = A.addRecordedSongToAlbumAction(d, songA.id, album.id);
  check('录完歌曲收进已有专辑：原单曲企划消失、歌曲（标题/曲风/主题/制作人/质量/抓耳/火花/封面）原样进入第 1 首、录制成本并入专辑总投入',
    add1.ok && !d.projects.some((p) => p.id === songA.id) && album.tracks.length === 1 && album.trackCount === 1 && album.tracks[0].title === 'Song One' && album.tracks[0].trackNo === 1 && album.tracks[0].quality === aInfo.q && album.tracks[0].hook === aInfo.h && album.tracks[0].producerName === aInfo.prod && album.tracks[0].spark === aInfo.spark && album.cover.palette === aInfo.color && album.genre === aInfo.genre && album.theme === aInfo.theme && near(album.totalCost, aInfo.cost, 0.01) && !isRecordedSongProject(d, songA),
    { ok: add1.ok, err: add1.error, n: album.tracks.length, title: album.tracks[0]?.title, cost: album.totalCost, srcCost: aInfo.cost });
  const add2 = A.addRecordedSongToAlbumAction(d, songB.id, album.id);
  check('第二首歌收进同一张专辑：第 2 首、曲目数/累计投入/整体性按平均合并，原单曲企划消失',
    add2.ok && album.tracks.length === 2 && album.trackCount === 2 && album.tracks[1].title === 'Song Two' && album.tracks[1].trackNo === 2 && near(album.totalCost, aInfo.cost + songB.totalCost, 0.01) && album.cohesion === Math.round((songA.cohesion! + songB.cohesion!) / 2),
    { ok: add2.ok, err: add2.error, tracks: album.tracks.map((t) => `${t.trackNo}.${t.title}`), cohesion: album.cohesion, totalCost: album.totalCost });

  // 跨艺人保护 & 新建 EP 并收进（原子）
  const sD = recordAndFinish(d, artist2.id, 'Other Artist Song');
  const songD = sD.proj!;
  const nProjBefore = d.projects.length;
  const cross = A.addRecordedSongToAlbumAction(d, songD.id, album.id);
  check('跨艺人保护：不能把 B 艺人的歌收进 A 艺人的专辑（不扣成本、不改动歌曲与专辑）', cross.ok === false && /同一位艺人/.test(cross.error ?? '') && d.projects.some((p) => p.id === songD.id) && songD.tracks.length === 1 && album.tracks.length === 2 && d.projects.length === nProjBefore, cross.error);
  const epRes = A.createAlbumAndAddSongAction(d, songD.id, { type: 'ep', title: 'My EP' });
  const ep = d.projects.find((p) => p.id === epRes.projectId)!;
  check('没建过专辑也能一步「新建 EP 并收进」：新建 EP 合集并把歌收为第 1 首，原单曲企划消失',
    epRes.ok && !!ep && ep.collection === true && ep.type === 'ep' && ep.title === 'My EP' && ep.tracks.length === 1 && ep.tracks[0].title === 'Other Artist Song' && !d.projects.some((p) => p.id === songD.id),
    { ok: epRes.ok, err: epRes.error, ep: ep?.title, tracks: ep?.tracks.map((t) => t.title) });

  // 已发行单曲不能再收进专辑/放入曲库
  const sF = recordAndFinish(d, artist.id, 'Already Single');
  const songF = sF.proj!;
  const relFRes = A.releaseSingleAction(d, songF.id, songF.tracks[0].id, { salesPlan: 'wide' });
  const nProj2 = d.projects.length, albumN = album.tracks.length;
  const addRel = A.addRecordedSongToAlbumAction(d, songF.id, album.id);
  const vaultRel = A.moveRecordedSongToVaultAction(d, songF.id);
  check('已作为单曲发行的歌不能再收进专辑或放入曲库（提示已发行，原单曲企划保留）', relFRes.ok && addRel.ok === false && vaultRel.ok === false && /已经作为单曲发行/.test(addRel.error ?? '') && /已经作为单曲发行/.test(vaultRel.error ?? '') && d.projects.length === nProj2 && album.tracks.length === albumN && d.projects.some((p) => p.id === songF.id), { add: addRel.error, vault: vaultRel.error });

  // 上限 24 首（克隆状态放 24 首占位曲目测试，不真的录 24 首）
  {
    const clone = JSON.parse(JSON.stringify(d)) as GameState;
    const clAlbum = clone.projects.find((p) => p.id === album.id)!;
    for (let i = 0; i < COLLECTION_ALBUM_MAX_TRACKS; i++) clAlbum.tracks.push({ id: `dummy${i}`, title: `Dummy ${i}`, trackNo: i + 1, quality: 50, hook: 50, durationSec: 180, note: '' });
    clAlbum.trackCount = clAlbum.tracks.length;
    const sG = recordAndFinish(clone, artist.id, 'Extra Song');
    const over = A.addRecordedSongToAlbumAction(clone, sG.proj!.id, clAlbum.id);
    check(`专辑最多收进 ${COLLECTION_ALBUM_MAX_TRACKS} 首歌：达到上限后继续收歌被拒且歌曲保留原处`, over.ok === false && /最多收进/.test(over.error ?? '') && clone.projects.some((p) => p.id === sG.proj!.id), over.error);
  }

  // 母带精修 & 再收歌重置母带
  const scale = dollarScale(d.date.year); const masterCost = Math.round(album.weeklyCost * 0.9 + 2000 * scale);
  const qBefore = album.tracks.map((t) => t.quality);
  const cashM = d.label.cash, costM = album.totalCost;
  const mast = A.masterProjectAction(d, album.id);
  check('合集专辑可精修母带：扣母带费、全部已收曲目质量 +4、整体性 +3、已精修标记',
    mast.ok && album.mastered === true && album.tracks.every((t, i) => t.quality === Math.min(99, qBefore[i] + 4)) && near(cashM - d.label.cash, masterCost, 0.01) && near(album.totalCost - costM, masterCost, 0.01),
    { ok: mast.ok, err: mast.error, mastered: album.mastered, cost: masterCost });
  const sH = recordAndFinish(d, artist.id, 'Third Song');
  const qH = sH.proj!.tracks[0].quality;
  const addH = A.addRecordedSongToAlbumAction(d, sH.proj!.id, album.id);
  check('精修母带后再收进新歌：专辑重置「未精修」状态（可再次统一精修），新歌保持原质量不被偷偷 +4', addH.ok && album.mastered === false && album.tracks.length === 3 && album.tracks[2].quality === qH, { mastered: album.mastered, n: album.tracks.length });

  // 改专辑名
  const rnEmpty = A.renameAlbumCollectionAction(d, album.id, '  ');
  const rn = A.renameAlbumCollectionAction(d, album.id, 'My Era Album (Deluxe Edition)');
  check('合集专辑可改专辑名（空名被拒；改名后发行标题随之统一）', rn.ok && rnEmpty.ok === false && album.title === 'My Era Album (Deluxe Edition)', { ok: rn.ok, err: rnEmpty.error, title: album.title });

  // 从曲库收歌（第 3 步会单独验证曲库来源；这里先用已有曲库曲目测试合集专辑能通过旧动作收歌）
  // 预测 + 专辑发行
  const fc = forecastProjectRelease(d, album.id, 'album', undefined, {}, 2);
  check('合集专辑发行预测正常（forecastProjectRelease 返回 ok）', fc.ok === true, { ok: fc.ok, err: fc.error });
  const relAlbum = A.releaseAlbumAction(d, album.id, {});
  const albumRel = d.releases.find((r) => r.id === relAlbum.releaseId)!;
  check('合集专辑整体筹备发行：发行标题 = 专辑名、曲目数为全部已收歌曲（3 首），专辑小组曲目均进入发行',
    relAlbum.ok && albumRel.kind === 'album' && albumRel.title === album.title && albumRel.trackIds.length === 3 && albumRel.trackIds.every((id) => album.tracks.some((t) => t.id === id)), { ok: relAlbum.ok, err: relAlbum.error, title: albumRel?.title, n: albumRel?.trackIds.length });
  check('专辑已定档后：不能再收歌、不能改专辑名、不能精修母带', A.addRecordedSongToAlbumAction(d, (recordAndFinish(d, artist.id, 'Late Song')).proj!.id, album.id).ok === false && A.renameAlbumCollectionAction(d, album.id, 'Late Rename').ok === false && A.masterProjectAction(d, album.id).ok === false);
  advanceWeek(d); advanceWeek(d);
  check('合集专辑正式发行后正常上线结榜（无异常）', albumRel.launched && d.charts.lastAlbums.length === 200 && Number.isFinite(albumRel.totalUnits), { launched: albumRel.launched, units: Math.round(albumRel.totalUnits ?? 0) });

  // EP 合集：先从专辑里发一首先行曲，再整体发 EP（与旧流程兼容）
  // EP「My EP」目前 track 'Other Artist Song'，先发先行单曲
  const preRes = A.releaseSingleAction(d, ep.id, ep.tracks[0].id, { salesPlan: 'wide' });
  const preRel = d.releases.find((r) => r.id === preRes.releaseId)!;
  const epRelRes = A.releaseAlbumAction(d, ep.id, {});
  check('合集 EP 也能先挑一首歌作为先行单曲发行（singleRole=pre），再整体发行 EP', preRes.ok && preRel.kind === 'single' && preRel.singleRole === 'pre' && ep.preSinglesReleased === 1 && epRelRes.ok, { preOk: preRes.ok, role: preRel?.singleRole, epOk: epRelRes.ok, err: epRelRes.error });
}

/* ============ 3) 录完决定：不需要 / 这个 era 用不上的歌 → 放入曲库；之后从曲库收进专辑 ============ */
{
  const d = newGame({ companyName: 'r48曲库', color: '#333333', logo: 0, startYear: 1990, difficulty: 'sandbox', seed: 483 });
  d.label.cash += 80_000_000; d.label.fame = 85;
  const { a: artist } = signArtist(d, 0);
  ensureSongwriters(d);

  const sE = recordAndFinish(d, artist.id, 'Unwanted B-Side Idea', { theme: '友情' });
  const songE = sE.proj!;
  const info = { q: songE.tracks[0].quality, h: songE.tracks[0].hook, g: songE.tracks[0].genre, prod: songE.tracks[0].producerName, spark: songE.tracks[0].spark, cost: songE.totalCost };
  const vault = A.moveRecordedSongToVaultAction(d, songE.id);
  const vt = (d.songVault ?? []).find((v) => v.id === vault.vaultTrackId);
  check('不需要的歌（未发行）一键放入曲库：原单曲企划消失、曲库条目保留标题/曲风/主题/质/钩/制作人/火花/来源与入库年',
    vault.ok && !d.projects.some((p) => p.id === songE.id) && !!vt && vt.title === 'Unwanted B-Side Idea' && vt.quality === info.q && vt.hook === info.h && vt.genre === info.g && vt.theme === '友情' && vt.producerName === info.prod && vt.spark === info.spark && vt.fromProjectTitle === 'Unwanted B-Side Idea' && vt.year === d.date.year && artistVaultTracks(d, artist.id).some((v) => v.id === vt.id),
    { ok: vault.ok, err: vault.error, vt });

  // 从曲库收进新建专辑（收费：重制排期费）
  const newAlbum = A.createAlbumCollectionAction(d, { artistId: artist.id, type: 'album' });
  const album = d.projects.find((p) => p.id === newAlbum.projectId)!;
  check('新建专辑不填标题自动生成专辑名', newAlbum.ok && !!album.title && album.title.length > 0, { title: album.title });
  const reclaimCost = vaultReclaimCost(d);
  const cash0 = d.label.cash;
  const rec = A.addVaultTrackToProjectAction(d, album.id, vt!.id);
  check('从曲库收歌进合集专辑：扣重制排期费、曲库移出、歌曲带原制作人/火花进入专辑并计入专辑投入',
    rec.ok && !(d.songVault ?? []).some((x) => x.id === vt!.id) && album.tracks.length === 1 && album.tracks[0].title === 'Unwanted B-Side Idea' && album.tracks[0].producerName === info.prod && album.tracks[0].spark === info.spark && near(cash0 - d.label.cash, reclaimCost, 0.01) && near(album.totalCost, reclaimCost, 0.01),
    { ok: rec.ok, err: rec.error, cost: reclaimCost, cashDelta: d.label.cash - cash0, albumCost: album.totalCost });
  // 现金不足时从曲库收歌被拒且曲库保留
  const sJ = recordAndFinish(d, artist.id, 'Vault Safety Song');
  A.moveRecordedSongToVaultAction(d, sJ.proj!.id);
  const vtJ = (d.songVault ?? []).find((v) => v.title === 'Vault Safety Song')!;
  const keepCash = d.label.cash; d.label.cash = 0;
  const recPoor = A.addVaultTrackToProjectAction(d, album.id, vtJ.id);
  d.label.cash = keepCash;
  check('现金不足时从曲库收歌被拒且曲库歌曲保留、不扣费', recPoor.ok === false && /现金不足/.test(recPoor.error ?? '') && (d.songVault ?? []).some((v) => v.id === vtJ.id) && album.tracks.length === 1, recPoor.error);

  // 从已有专辑里把歌移出到曲库（旧有动作在合集专辑可用）
  const sK = recordAndFinish(d, artist.id, 'Album Outcast');
  A.addRecordedSongToAlbumAction(d, sK.proj!.id, album.id); // album 现有 2 首
  const albTracksBefore = album.tracks.length;
  const outcast = album.tracks.find((t) => t.title === 'Album Outcast')!;
  const rm = A.removeTrackToVaultAction(d, album.id, outcast.id);
  check('合集专辑里不合拍的歌可在制作日志「移出到曲库」：专辑曲目 -1、曲库新增该歌、曲目重新编号', rm.ok && album.tracks.length === albTracksBefore - 1 && !album.tracks.some((t) => t.title === 'Album Outcast') && artistVaultTracks(d, artist.id).some((v) => v.title === 'Album Outcast'), { ok: rm.ok, err: rm.error, tracks: album.tracks.map((t) => `${t.trackNo}.${t.title}`) });
}

/* ============ 4) 旧存档迁移（healStuckProjects）：单曲命名错位自动统一 ============ */
{
  const d = newGame({ companyName: 'r48迁移', color: '#333333', logo: 0, startYear: 1990, difficulty: 'sandbox', seed: 484 });
  d.label.cash += 30_000_000; d.label.fame = 85;
  const { a: artist } = signArtist(d, 0);
  ensureSongwriters(d);
  // 未发行、无改名记录：以企划标题（玩家输入）为准
  const pRes = A.createProjectAction(d, { artistId: artist.id, type: 'single', title: 'holiday', genre: 'pop', theme: '爱情', producerId: d.producers[0].id, studioTier: 1, ghostWriter: false, approach: 'standard', explicitPlan: 'clean', autoRelease: false, bundledRemix: true });
  const p1 = d.projects.find((p) => p.id === pRes.projectId)!;
  advanceUntilFinished(d, p1.id);
  const style = p1.bundledRemix?.remixStyle ?? 'Remix';
  p1.tracks[0].title = "Let's Pretend the Boardwalk";
  if (p1.bundledRemix) p1.bundledRemix.title = `Let's Pretend the Boardwalk (${style})`;
  healStuckProjects(d);
  check('旧存档（未发行单曲企划）：主曲目名与预录 Remix 标题自动统一为企划标题 holiday', p1.title === 'holiday' && p1.tracks[0].title === 'holiday' && (p1.bundledRemix?.title ?? '') === `holiday (${style})`, { proj: p1.title, track: p1.tracks[0].title, br: p1.bundledRemix?.title });
  const snap = JSON.stringify(p1);
  healStuckProjects(d);
  check('迁移幂等：再次 healStuckProjects 不重复改动', JSON.stringify(p1) === snap);

  // 已发行、无改名记录：以主曲目/发行标题为准回写企划标题
  const relRes = A.releaseSingleAction(d, p1.id, p1.tracks[0].id, { salesPlan: 'wide' });
  const rel = d.releases.find((r) => r.id === relRes.releaseId)!;
  p1.title = '旧企划残留标题';
  healStuckProjects(d);
  check('旧存档（已发行单曲）：企划标题回写为主曲目/发行标题，不改动已发行的榜单标题', relRes.ok && p1.title === 'holiday' && p1.tracks[0].title === 'holiday' && rel.title === 'holiday', { proj: p1.title, track: p1.tracks[0].title, rel: rel.title });

  // 玩家手动改过曲目名（notes 有 →《新名》）：以曲目名为准，不被旧企划标题覆盖
  const pRes2 = A.createProjectAction(d, { artistId: artist.id, type: 'single', title: '原企划标题', genre: 'pop', theme: '爱情', producerId: d.producers[0].id, studioTier: 1, ghostWriter: false, approach: 'standard', explicitPlan: 'clean', autoRelease: false });
  const p2 = d.projects.find((p) => p.id === pRes2.projectId)!;
  advanceUntilFinished(d, p2.id);
  p2.tracks[0].title = '玩家亲定的歌名';
  p2.notes.push({ absWeek: d.date.absWeek, year: d.date.year, week: d.date.week, text: '✏️ 曲目改名：《原企划标题》→《玩家亲定的歌名》。' });
  healStuckProjects(d);
  check('旧存档（玩家手动改过曲目名）：企划标题回写为玩家亲定曲名，不把曲目名改回旧标题', p2.title === '玩家亲定的歌名' && p2.tracks[0].title === '玩家亲定的歌名', { proj: p2.title, track: p2.tracks[0].title });
}

console.log(fails === 0 ? '\nR48 ALL PASS' : `\nR48 FAILS: ${fails}`);
process.exit(fails ? 1 : 0);
