/* r50 回归：全品类企划化 + 发行前定价（上线后锁定）
 * - 定价/格式/版本/渠道/地区在发行前方案里确定；正式上线后 updateReleaseOptionsAction 拒绝改价与改版本
 * - 精选集/厂牌合辑、特别版本、影像作品、巡演现场 DVD、豪华版混音单曲全部接受 ReleaseConfig 定价方案
 * - 已定档企划统一可取消（cancelScheduledRelease）：撤回未上线方案并回滚企划/先行曲计数/豪华版占用/巡演 DVD 标记；已上线不可取消
 * - 单曲发行方案预拍 MV（plannedMvs）在发行当周同步上线
 * 运行：quicktest-run.mjs r50test */
import { newGame, advanceWeek } from '../src/game/sim';
import * as A from '../src/game/actions';
import { demandForType } from '../src/game/artists';
import { ensureSongwriters } from '../src/game/credits';
import { defaultTourParams } from '../src/game/tours';
import { defaultFormats } from '../src/game/releases';
import { isRecordedSongProject } from '../src/game/projects';
import { MV_STYLES, mvTierDef } from '../src/game/mvdata';
import { dollarScale } from '../src/game/eras';
import type { GameState } from '../src/game/types';

let fails = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { console.log(`${cond ? 'OK ' : 'FAIL'} ${name}${extra !== undefined ? ' :: ' + JSON.stringify(extra) : ''}`); if (!cond) fails++; };
const near = (a: number, b: number, eps = 0.01) => Math.abs(a - b) <= eps;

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
function launchSingle(d: GameState, artistId: string, title: string, cfg: any = {}) {
  const r = recordAndFinish(d, artistId, title);
  const proj = r.proj!;
  const relRes = A.releaseSingleAction(d, proj.id, proj.tracks[0].id, { salesPlan: 'wide', ...cfg });
  const rel = relRes.releaseId ? d.releases.find((x) => x.id === relRes.releaseId)! : undefined;
  advanceWeek(d);
  return { proj, relRes, rel: rel ? d.releases.find((x) => x.id === rel.id)! ?? rel : undefined };
}

/* ============ 1) 发行前定价 / 上线后锁定 + 单曲方案预拍 MV ============ */
{
  const d = newGame({ companyName: 'r50定价', color: '#333333', logo: 0, startYear: 1990, difficulty: 'sandbox', seed: 501 });
  d.label.cash += 300_000_000; d.label.fame = 85;
  const artist = signArtist(d, 0);
  const artist2 = signArtist(d, 1);
  ensureSongwriters(d);
  const year = d.date.year;
  const scale = dollarScale(year);

  // 先做一张 9 周前首发的专辑（供特别版本测试）
  const baseAlbumRes = A.createProjectAction(d, { artistId: artist.id, type: 'album', title: 'Base Album', genre: 'pop', theme: '爱情', producerId: d.producers[0].id, studioTier: 1, ghostWriter: false, approach: 'standard', openEnded: true, explicitPlan: 'clean', autoRelease: false } as any);
  const baseAlbum = d.projects.find((p) => p.id === baseAlbumRes.projectId)!;
  A.finishProjectAction(d, baseAlbum.id);
  const baseAlbumRelRes = A.releaseAlbumAction(d, baseAlbum.id, { formats: defaultFormats(d, 'album', year), campaignAuto: true });
  const baseAlbumRelId = baseAlbumRelRes.releaseId!;
  const baseAlbumRel0 = d.releases.find((r) => r.id === baseAlbumRelId)!;
  advanceWeek(d);
  for (let i = 0; i < 8; i++) advanceWeek(d);
  void baseAlbumRel0;

  // 1.1 单曲方案预拍 MV：发行前付费并在发行当周同步上线
  const sMv = recordAndFinish(d, artist.id, 'MV Plan Single');
  const projMv = sMv.proj!;
  const fmtsSingle = defaultFormats(d, 'single', year);
  const f0 = fmtsSingle[0];
  const mvCost = Math.round(mvTierDef(2).costBase * dollarScale(d.date.year));
  const cashBeforeMv = d.label.cash;
  const relMvRes = A.releaseSingleAction(d, projMv.id, projMv.tracks[0].id, {
    formats: fmtsSingle, prices: { ...Object.fromEntries(fmtsSingle.map((f) => [f, 2.5])), [f0]: 3.25 } as any,
    plannedMvs: [{ trackId: projMv.tracks[0].id, tier: 2, style: MV_STYLES[0] }],
  } as any);
  const relMv0 = d.releases.find((r) => r.id === relMvRes.releaseId)!;
  check('单曲发行方案支持「MV 预拍企划」：定档时计划写入 release.plannedMvs，预拍费随方案一起结算', relMvRes.ok && relMv0.plannedMvs?.length === 1 && relMv0.plannedMvs[0].trackId === projMv.tracks[0].id && near(cashBeforeMv - d.label.cash, mvCost, 0.5) && relMv0.launched === false, { ok: relMvRes.ok, err: relMvRes.error, planned: relMv0?.plannedMvs, cost: mvCost, cashDelta: cashBeforeMv - d.label.cash });
  // 1.2 上线前可改定价与版本配置；上线后全部锁定
  const newPrice = 4.75;
  const preEdit = A.updateReleaseOptionsAction(d, relMv0.id, { prices: { ...relMv0.prices, [f0]: newPrice } as any, webStore: true, signedEdition: true });
  check('已定档未上线：可在「发行方案 / 定价」里调整定价与版本配置（官网 D2C / 签名版）', preEdit.ok && near((relMv0.prices as any)[f0], newPrice, 0.001) && relMv0.webStore === true && relMv0.signedEdition === true, { ok: preEdit.ok, err: preEdit.error, price: (relMv0.prices as any)[f0], webStore: relMv0.webStore });
  advanceWeek(d);
  const relMv = d.releases.find((r) => r.id === relMv0.id)!;
  check('单曲正式上线：预拍官方 MV 随发行当周同步上线（mvList 含官方 MV、mvPlan 标记已上线、累计视频点击 > 0），且上线前改过的定价/版本配置生效',
    relMv.launched && (relMv.mvList ?? []).some((m) => !m.isLyric && m.trackId === projMv.tracks[0].id) && relMv.mvPlan?.officialReleased === true && (relMv.totalVideoStreams ?? 0) > 0 && near((relMv.prices as any)[f0], newPrice, 0.001) && relMv.webStore === true,
    { launched: relMv.launched, mv: relMv.mvList?.map((m) => `${m.isLyric ? 'L' : 'O'}:${m.style}`), plan: relMv.mvPlan, video: relMv.totalVideoStreams, price: (relMv.prices as any)[f0] });
  const mvDup = A.releaseOfficialMvAction(d, relMv.id, 2, MV_STYLES[0]);
  const lyricAfter = A.releaseLyricVideoAction(d, relMv.id, 2);
  check('单曲已在发行方案里预拍官方 MV：发行后不能重复再发正式 MV 或歌词版先导（提示已经上线过）', mvDup.ok === false && /已经上线过/.test(mvDup.error ?? '') && lyricAfter.ok === false, { mv: mvDup.error, lyric: lyricAfter.error });
  const cashAfterLaunch = d.label.cash;
  const postEdit = A.updateReleaseOptionsAction(d, relMv.id, { prices: { ...relMv.prices, [f0]: 99 } as any, webStore: false, signedEdition: false, limitedEdition: true });
  check('正式上线后定价与版本配置锁定：updateReleaseOptionsAction 拒绝改价/改版本，价格与版本保持不变、不扣费',
    postEdit.ok === false && /已经正式发行|锁定/.test(postEdit.error ?? '') && near((relMv.prices as any)[f0], newPrice, 0.001) && relMv.webStore === true && relMv.signedEdition === true && relMv.limitedEdition !== true && d.label.cash === cashAfterLaunch,
    { ok: postEdit.ok, err: postEdit.error, price: (relMv.prices as any)[f0], cashDelta: d.label.cash - cashAfterLaunch });

  /* ============ 2) 精选集 / 厂牌合辑企划：带定价方案 ============ */
  // 先攒够已发行独立单曲（8 首）与另一艺人的已发行曲目
  const releasedPicks: { projectId: string; trackId: string }[] = [];
  for (let i = 1; i <= 8; i++) {
    const ls = launchSingle(d, artist.id, `GH Track ${i}`);
    if (ls.rel?.launched) releasedPicks.push({ projectId: ls.proj.id, trackId: ls.proj.tracks[0].id });
  }
  const otherSingle = launchSingle(d, artist2.id, 'Other Artist Hit');
  const ghChk = A.releaseCompilationAction; void ghChk;
  // 需要 canCreateGreatestHits 检查：直接试发行，失败看错误
  const albFormats = defaultFormats(d, 'album', d.date.year);
  const albFmt0 = albFormats[0];
  const ghCfg = { formats: albFormats, prices: { ...Object.fromEntries(albFormats.map((f) => [f, 9.5])), [albFmt0]: 14.75 } as any, streaming: false, webStore: true, signedEdition: true, limitedEdition: false, distChannels: ['amazon'], overseasRegions: ['uk', 'japan'], campaignAuto: false, explicitLevel: 'clean' as const };
  const ghRes = A.releaseCompilationAction(d, { kind: 'greatest', artistId: artist.id, picks: releasedPicks, title: 'Plan Greatest', cfg: ghCfg });
  const ghRel0 = ghRes.releaseId ? d.releases.find((r) => r.id === ghRes.releaseId)! : undefined;
  check('精选集企划接受完整发行方案 cfg：定档时写入自定义定价/格式、版本配置、渠道、地区、流媒体关闭与自动投放开关',
    ghRes.ok && !!ghRel0 && ghRel0.launched === false && ghRel0.compilation?.kind === 'greatest' && near((ghRel0.prices as any)[albFmt0], 14.75, 0.001) && ghRel0.webStore === true && ghRel0.signedEdition === true && ghRel0.streaming === false && ghRel0.campaign?.auto === false && JSON.stringify(ghRel0.distChannels) === JSON.stringify(['amazon']) && JSON.stringify(ghRel0.overseasRegions) === JSON.stringify(['uk', 'japan']),
    { ok: ghRes.ok, err: ghRes.error, rel: !!ghRel0, prices: ghRel0?.prices, webStore: ghRel0?.webStore, signed: ghRel0?.signedEdition, streaming: ghRel0?.streaming, dist: ghRel0?.distChannels, regions: ghRel0?.overseasRegions });
  advanceWeek(d);
  const ghRel = d.releases.find((r) => r.id === ghRes.releaseId)!;
  const ghPost = A.updateReleaseOptionsAction(d, ghRel.id, { webStore: false });
  check('精选集正式上线后同样锁定发行方案（不可改价/改版本），上线前定价生效', ghRel.launched && ghRel.webStore === true && ghPost.ok === false && /锁定|已经正式发行/.test(ghPost.error ?? ''), { launched: ghRel?.launched, err: ghPost.error });

  // 厂牌合辑（2 位艺人、≥6 首）
  const lcPicks = [...releasedPicks.slice(0, 5), { projectId: otherSingle.proj!.id, trackId: otherSingle.proj!.tracks[0].id }];
  const lcRes = A.releaseCompilationAction(d, { kind: 'label', picks: lcPicks, title: 'Plan Label Comp', cfg: { ...ghCfg, prices: { ...ghCfg.prices, [albFmt0]: 11.25 } as any } });
  const lcRel = lcRes.releaseId ? d.releases.find((r) => r.id === lcRes.releaseId)! : undefined;
  check('厂牌合辑企划同样按发行方案 cfg 定档（自定义定价、D2C/签名版、渠道、地区）', lcRes.ok && !!lcRel && lcRel.compilation?.kind === 'label' && near((lcRel.prices as any)[albFmt0], 11.25, 0.001) && lcRel.webStore === true && lcRel.signedEdition === true && lcRel.streaming === false && JSON.stringify(lcRel.overseasRegions) === JSON.stringify(['uk', 'japan']), { ok: lcRes.ok, err: lcRes.error, prices: lcRel?.prices });
  const lcCancel = A.cancelScheduledReleaseAction(d, lcRel!.id);
  check('已定档未上线的厂牌合辑可取消定档企划（撤回发行方案，不退回制作费）', lcCancel.ok && !d.releases.some((r) => r.id === lcRel!.id), { ok: lcCancel.ok, err: lcCancel.error });

  /* ============ 3) 特别版本企划（带定价方案） ============ */
  const edCfg = { formats: albFormats, prices: { ...Object.fromEntries(albFormats.map((f) => [f, 12.5])), [albFmt0]: 18.25 } as any, streaming: false, webStore: true, limitedEdition: true, distChannels: ['amazon'], overseasRegions: ['uk'], campaignAuto: true, explicitLevel: 'clean' as const };
  const edRes = A.releaseEditionAction(d, baseAlbumRelId, 'deluxe', edCfg as any);
  const edRel0 = edRes.releaseId ? d.releases.find((r) => r.id === edRes.releaseId)! : undefined;
  check('豪华版特别版本企划接受发行方案 cfg：自定义定价/格式、版本配置、渠道、地区、流媒体关闭；定档未上线',
    edRes.ok && !!edRel0 && edRel0.editionType === 'deluxe' && edRel0.launched === false && near((edRel0.prices as any)[albFmt0], 18.25, 0.001) && edRel0.webStore === true && edRel0.limitedEdition === true && edRel0.streaming === false && JSON.stringify(edRel0.distChannels) === JSON.stringify(['amazon']) && JSON.stringify(edRel0.overseasRegions) === JSON.stringify(['uk']),
    { ok: edRes.ok, err: edRes.error, prices: edRel0?.prices, webStore: edRel0?.webStore, limited: edRel0?.limitedEdition, streaming: edRel0?.streaming, dist: edRel0?.distChannels, regions: edRel0?.overseasRegions });
  advanceWeek(d);
  const edRel = edRes.releaseId ? d.releases.find((r) => r.id === edRes.releaseId) : undefined;
  check('特别版本正式上线后锁定发行方案（不可再改定价/版本）', !!edRel?.launched && A.updateReleaseOptionsAction(d, edRel!.id, { prices: { [albFmt0]: 1 } as any }).ok === false, { launched: edRel?.launched });
  // 同步验证旧配置（无 cfg）仍兼容
  const edOld = A.releaseEditionAction(d, baseAlbumRelId, 'live', {} as any);
  check('特别版本旧接口（cfg 缺省）仍按默认方案正常定档（向后兼容）', edOld.ok, edOld.error);

  /* ============ 4) 影像作品企划（MV 合集 / 纪录片 / 现场精选）带定价方案 + 取消定档 ============ */
  const vwCfg = { formats: ['cdvd' as const], prices: { cdvd: 31.5 }, streaming: false, webStore: true, signedEdition: true, distChannels: ['amazon'], overseasRegions: ['uk', 'japan'], campaignAuto: false, explicitLevel: 'clean' as const };
  const vwRes = A.releaseVideoWorkAction(d, artist.id, 'documentary', { title: 'Doc Plan', tier: 2, extras: ['backstage'], cfg: vwCfg as any });
  const vwRel = vwRes.releaseId ? d.releases.find((r) => r.id === vwRes.releaseId)! : undefined;
  check('影像作品（纪录片 / MV 合集 / 现场精选）作为企划接受发行方案 cfg：自定义影像定价、D2C/签名版、渠道、地区；定档未上线',
    vwRes.ok && !!vwRel && vwRel.category === 'dvd' && vwRel.launched === false && near((vwRel.prices as any).cdvd, 31.5, 0.001) && vwRel.webStore === true && vwRel.signedEdition === true && vwRel.streaming === false && JSON.stringify(vwRel.distChannels) === JSON.stringify(['amazon']) && JSON.stringify(vwRel.overseasRegions) === JSON.stringify(['uk', 'japan']),
    { ok: vwRes.ok, err: vwRes.error, prices: vwRel?.prices, webStore: vwRel?.webStore, signed: vwRel?.signedEdition, dist: vwRel?.distChannels, regions: vwRel?.overseasRegions });
  advanceWeek(d);
  const vwLaunched = d.releases.find((r) => r.id === vwRes.releaseId)!;
  check('影像作品正式上线后定价/版本锁定（不可调价），按发行定价进入影像市场', vwLaunched.launched && vwLaunched.webStore === true && A.updateReleaseOptionsAction(d, vwLaunched.id, { prices: { cdvd: 1 } as any }).ok === false && A.cancelScheduledReleaseAction(d, vwLaunched.id).ok === false, { launched: vwLaunched?.launched });
  const vwRes2 = A.releaseVideoWorkAction(d, artist.id, 'documentary', { title: 'Doc Cancel', tier: 1, extras: [], cfg: { ...vwCfg, prices: { cdvd: 22 } } as any });
  const cashBeforeCancel = d.label.cash;
  const vwCancel = A.cancelScheduledReleaseAction(d, vwRes2.releaseId!);
  check('已定档未上线的影像作品可取消定档企划：撤回未上线发行方案、不扣费/不退款，可重新按新定价筹备', vwRes2.ok && vwCancel.ok && !d.releases.some((r) => r.id === vwRes2.releaseId) && d.label.cash === cashBeforeCancel && A.releaseVideoWorkAction(d, artist.id, 'documentary', { title: 'Doc Replan', tier: 1, cfg: { ...vwCfg, prices: { cdvd: 25 } } as any }).ok, { ok2: vwRes2.ok, err: vwRes2.error, cancel: vwCancel.ok, cErr: vwCancel.error });

  /* ============ 5) 巡演现场 DVD 企划（带定价方案）+ 取消定档后释放巡演 ============ */
  const tp = defaultTourParams(d, artist, 'theater');
  const trRes = A.startTourAction(d, { ...tp, productionLevel: 5, rehearsalWeeks: 0, totalDates: 6, vocalMode: 'live', recordedShowIndex: 2, dvdTier: 2 } as any);
  let guard = 0;
  while (d.tours.length && d.tours[d.tours.length - 1].status !== 'completed' && guard++ < 40) advanceWeek(d);
  const tour = d.tours[d.tours.length - 1];
  const tourOk = trRes.ok && tour?.status === 'completed' && !!tour.recorded;
  const tdCfg = { formats: ['cdvd' as const], prices: { cdvd: 29.5 }, streaming: false, webStore: true, limitedEdition: true, distChannels: ['amazon'], overseasRegions: ['uk'], campaignAuto: false, explicitLevel: 'clean' as const };
  const tdRes = A.releaseTourDvdAction(d, tour?.id ?? '', { title: 'Tour DVD Plan', tier: 3, extras: ['backstage', 'bonusTracks'], cfg: tdCfg as any });
  const tdRel = tdRes.releaseId ? d.releases.find((r) => r.id === tdRes.releaseId)! : undefined;
  check('巡演现场 DVD 企划接受发行方案 cfg：自定义定价、D2C/限量版、渠道、地区；定档未上线并占用该轮巡演 DVD 标记',
    tourOk && tdRes.ok && !!tdRel && tdRel.category === 'dvd' && tdRel.launched === false && near((tdRel.prices as any).cdvd, 29.5, 0.001) && tdRel.webStore === true && tdRel.limitedEdition === true && JSON.stringify(tdRel.overseasRegions) === JSON.stringify(['uk']) && tour.dvdReleased === true,
    { tourOk, tourStatus: tour?.status, recorded: tour?.recorded, ok: tdRes.ok, err: tdRes.error, prices: tdRel?.prices, webStore: tdRel?.webStore });
  const tdCancel = A.cancelScheduledReleaseAction(d, tdRel!.id);
  check('已定档未上线的现场 DVD 可取消定档企划：撤回发行方案、释放巡演的「已发行 DVD」标记、可重新按新定价企划', tdCancel.ok && !d.releases.some((r) => r.id === tdRel!.id) && tour.dvdReleased === false && A.releaseTourDvdAction(d, tour.id, { title: 'Tour DVD Replan', tier: 2, cfg: { ...tdCfg, prices: { cdvd: 26.5 } } as any }).ok, { cancel: tdCancel.ok, err: tdCancel.error, flag: tour?.dvdReleased });
  advanceWeek(d);
  const tdLaunched = d.releases.find((r) => r.title === 'Tour DVD Replan')!;
  check('重新企划的现场 DVD 正式上线后定价/版本锁定，不可取消定档', tdLaunched?.launched && A.updateReleaseOptionsAction(d, tdLaunched.id, { webStore: false }).ok === false && A.cancelScheduledReleaseAction(d, tdLaunched.id).ok === false, { launched: tdLaunched?.launched, price: tdLaunched?.prices });

  /* ============ 6) 豪华版衍生混音单曲企划（带定价方案）+ 取消定档回滚附加曲目占用 ============ */
  // 当前年份需 ≥1978：把年份调到 1990 已满足
  const deluxe = d.releases.find((r) => r.editionType === 'deluxe' && r.launched) ?? d.releases.find((r) => r.editionType === 'deluxe');
  const dmCfg = { formats: defaultFormats(d, 'single', d.date.year), prices: { ...Object.fromEntries(defaultFormats(d, 'single', d.date.year).map((f) => [f, 3.75])), [defaultFormats(d, 'single', d.date.year)[0]]: 4.25 } as any, streaming: true, webStore: true, signedEdition: true, distChannels: ['amazon'], overseasRegions: ['uk'], campaignAuto: false, explicitLevel: 'clean' as const };
  const dmRes = A.deluxeRemixSingleAction(d, deluxe?.id ?? '', 0, dmCfg as any);
  const dmRel = dmRes.releaseId ? d.releases.find((r) => r.id === dmRes.releaseId)! : undefined;
  const dmProj = dmRel ? d.projects.find((p) => p.id === dmRel.projectId) : undefined;
  check('豪华版衍生混音单曲作为独立单曲企划接受发行方案 cfg：自定义定价/格式、版本配置、渠道、地区；定档未上线并记录占用附加曲目',
    !!deluxe && dmRes.ok && !!dmRel && dmRel.kind === 'single' && dmRel.launched === false && near((dmRel.prices as any)[dmCfg.formats[0]], 4.25, 0.001) && dmRel.webStore === true && dmRel.signedEdition === true && JSON.stringify(dmRel.overseasRegions) === JSON.stringify(['uk']) && deluxe.deluxeRemixSingles?.includes(dmRel.id) === true && deluxe.deluxeRemixIndexes?.includes(0) === true,
    { deluxe: deluxe?.title, ok: dmRes.ok, err: dmRes.error, prices: dmRel?.prices, webStore: dmRel?.webStore, region: dmRel?.overseasRegions, used: deluxe?.deluxeRemixSingles?.length, idx: deluxe?.deluxeRemixIndexes });
  const dmCancel = A.cancelScheduledReleaseAction(d, dmRel?.id ?? '');
  check('取消已定档的豪华版混音单曲企划：撤回发行方案、解除新企划与曲目的单曲占位、释放豪华版附加曲目占用，可重新衍生同一首',
    dmCancel.ok && !d.releases.some((r) => r.id === dmRel!.id) && !!dmProj && dmProj.releaseId === undefined && !dmProj.tracks[0]?.singleReleaseId && !(deluxe?.deluxeRemixSingles ?? []).includes(dmRel!.id) && !(deluxe?.deluxeRemixIndexes ?? []).includes(0) && A.deluxeRemixSingleAction(d, deluxe!.id, 0, dmCfg as any).ok,
    { cancel: dmCancel.ok, err: dmCancel.error, projRel: dmProj?.releaseId, trackRel: dmProj?.tracks[0]?.singleReleaseId, used: deluxe?.deluxeRemixSingles, idx: deluxe?.deluxeRemixIndexes });
  // 重复衍生会被拒
  const dmDup = A.deluxeRemixSingleAction(d, deluxe!.id, 0, dmCfg as any);
  check('同一首附加曲目已占用时重复衍生被拒（提示已经衍生过）', dmDup.ok === false && /衍生过/.test(dmDup.error ?? ''), dmDup.error);

  /* ============ 7) 项目型发行方案的取消定档与回滚 ============ */
  // 单曲定档取消 → 企划回到待发行 → 可重新按新定价筹备并上线
  const sPlan = recordAndFinish(d, artist.id, 'Replan Single');
  const projPlan = sPlan.proj!;
  const planFmt = defaultFormats(d, 'single', d.date.year)[0];
  const planRelRes = A.releaseSingleAction(d, projPlan.id, projPlan.tracks[0].id, { formats: defaultFormats(d, 'single', d.date.year), prices: { [planFmt]: 1.5 } as any });
  const planRel = d.releases.find((r) => r.id === planRelRes.releaseId)!;
  const planCancel = A.cancelScheduledReleaseAction(d, planRel.id);
  check('已定档未上线的单曲方案可取消定档企划：撤回 Release、解除曲目 singleReleaseId，企划回到「待发行」可重新筹备（不退款）',
    planCancel.ok && !d.releases.some((r) => r.id === planRel.id) && projPlan.status === 'finished' && !projPlan.tracks[0].singleReleaseId && isRecordedSongProject(d, projPlan),
    { cancel: planCancel.ok, err: planCancel.error, status: projPlan.status, sr: projPlan.tracks[0]?.singleReleaseId });
  const planRelRes2 = A.releaseSingleAction(d, projPlan.id, projPlan.tracks[0].id, { formats: defaultFormats(d, 'single', d.date.year), prices: { [planFmt]: 3.95 } as any });
  const planRel2 = d.releases.find((r) => r.id === planRelRes2.releaseId)!;
  advanceWeek(d);
  check('取消定档后的单曲企划可按新定价重新定档并上线；上线后锁定', planRelRes2.ok && near((planRel2.prices as any)[planFmt], 3.95, 0.001) && planRel2.launched === true && A.updateReleaseOptionsAction(d, planRel2.id, { prices: { [planFmt]: 9 } as any }).ok === false, { ok2: planRelRes2.ok, err: planRelRes2.error, launched: planRel2?.launched });

  // 专辑定档 + 未上线先行曲方案一起撤回；先行曲计数归零；专辑企划回到待发行
  const epRes = A.createAlbumCollectionAction(d, { artistId: artist.id, type: 'ep', title: 'Plan EP' });
  const ep = d.projects.find((p) => p.id === epRes.projectId)!;
  const e1 = recordAndFinish(d, artist.id, 'EP Plan Track 1'); A.addRecordedSongToAlbumAction(d, e1.proj!.id, ep.id);
  const e2 = recordAndFinish(d, artist.id, 'EP Plan Track 2'); A.addRecordedSongToAlbumAction(d, e2.proj!.id, ep.id);
  const prePlanRes = A.releaseSingleAction(d, ep.id, ep.tracks[0].id, { formats: defaultFormats(d, 'single', d.date.year), prices: { [planFmt]: 2.25 } as any });
  const epPlanRes = A.releaseAlbumAction(d, ep.id, { formats: defaultFormats(d, 'album', d.date.year), campaignAuto: true });
  const epPlanRelId = epPlanRes.releaseId!;
  const prePlanId = prePlanRes.releaseId!;
  const epCancel = A.cancelScheduledReleaseAction(d, epPlanRelId);
  check('已定档未上线的专辑/EP 方案可取消定档企划：一并撤回尚未上线的先行曲方案、解除曲目占位、先行曲计数归零、企划回到待发行',
    epCancel.ok && !d.releases.some((r) => r.id === epPlanRelId || r.id === prePlanId) && ep.releaseId === undefined && ep.status === 'finished' && ep.preSinglesReleased === 0 && ep.tracks.every((t) => !t.singleReleaseId),
    { cancel: epCancel.ok, err: epCancel.error, relExists: d.releases.some((r) => r.id === epPlanRelId || r.id === prePlanId), status: ep.status, pre: ep.preSinglesReleased, tracks: ep.tracks.map((t) => t.singleReleaseId) });
  // 已上线再定档取消被拒
  const launchCancel = A.cancelScheduledReleaseAction(d, planRel2.id);
  check('已正式上线的作品不能取消定档企划（提示已经正式发行）', launchCancel.ok === false && /正式发行/.test(launchCancel.error ?? ''), launchCancel.error);
  void artist2; void scale;
}

console.log(fails === 0 ? '\nR50 ALL PASS' : `\nR50 FAILS: ${fails}`);
process.exit(fails ? 1 : 0);
