/* r52 回归：合约年限 + 专辑张数承诺（签约/交付/限制/谈判/续约/欠专辑事件/旧存档）+ r51 二次审计修复
 * 覆盖：
 *  A. 签约：全约/唱片约必须约定 ≥1 张专辑承诺；经纪约/发行授权约 0 张；要价张数越多接受度越低
 *  B1. 专辑交付计数：仅原创录音室专辑首发计入（现场/混音/合集/EP/单曲/豪华再版/精选/DVD 不计入）；幂等不超计；
 *      交齐后（年限未到）不能开任何录音室企划（单曲/EP/专辑/混音/合集），但可巡演；可谈判追加 1 张（费用/边界/恢复录音）；
 *      已交齐无剩余义务时不可谈判豁免
 *  B2. 欠专辑：主动买断被拒、artistLeave 被拒、隐退 Farewell 巡演被拒、waivedAlbums 放行；谈判豁免付 albumWaiverPrice 解约并清理待决事件
 *  B3. 年限已到仍欠专辑：不自动离队、不重复提醒、生成 contract_album_overdue 事件（a 续签重置 / b 豁免解约 / c 暂不处理 + 30 周冷却 + 不叠加）
 *  B4. 到期前普通续约事件（contract_renewal）：欠专辑文案；a/b 续签均重置新承诺并清理其他待决合约事件
 *  B5. 自动续约写入新承诺并重置交付进度
 *  B6. 艺人主动赎买事件：赎买金含未完成专辑补偿，接受后 waivedAlbums 放行离队
 *  B7. 旧存档兼容：缺字段按 0；旧约不追溯、正常到期离队；旧约续约写入新承诺；旧约不能谈判追加
 *  B8. 限定组合单曲录制受成员合约录音守卫拦截（专辑已交齐 / 经纪约）
 *  B9. executeEraPlans 口径：已定档未上线顺延（专辑日与后续单曲）、已打单/旧作新收/历史单曲取消、现场专辑取消单曲与不自动发专辑、缺失记录取消、上线后仍可自动发后续单曲
 *  B10. japanWorkPool 口径：待发行专辑/先行曲/后续曲/现场专辑/已定档未上线/已打单剔除
 *  B11. applyMarketPlay：失败（无对手）不扣费；执行中失败完整回滚（费用/used/冷却/历史/新闻）；成功后正常记账
 *  B12. albumPromoProject 口径（live/edition/compilation/dvd/未上线/错配/缺失 均排除）
 * 运行：quicktest-run.mjs r52test */
import { newGame, advanceWeek, executeEraPlans } from '../src/game/sim';
import * as A from '../src/game/actions';
import { demandForType, evaluateOffer, computeRenewalTerms } from '../src/game/artists';
import {
  albumCommitmentOf, albumCommitmentForYears, isContractAlbumProject, countsTowardAlbumCommitment,
  recordAlbumDelivery, contractRecordingBlocker, contractExitBlocker, albumWaiverPrice, extraAlbumNegotiationCost,
} from '../src/game/contracts';
import { albumPromoProject, unsingledTracks, isTrackSingled } from '../src/game/projects';
import { japanWorkPool } from '../src/game/japanplan';
import { MARKET_PLAY_MAP, marketPlayStatus, applyMarketPlay, ensureMarketPlays } from '../src/game/marketplays';
import { applyEffects, triggerWeeklyEvents } from '../src/game/events';
import { defaultTourParams } from '../src/game/tours';
import { stateRng } from '../src/game/rng';
import { defaultFormats } from '../src/game/releases';
import type { Artist, ContractType, EraPlan, GameState, Project, Release } from '../src/game/types';

let fails = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { console.log(`${cond ? 'OK ' : 'FAIL'} ${name}${extra !== undefined ? ' :: ' + JSON.stringify(extra) : ''}`); if (!cond) fails++; };

/* ------------------------------ 测试辅助 ------------------------------ */

function newSandbox(seed: number, year = 1992, name = 'r52合约'): GameState {
  const d = newGame({ companyName: name, color: '#333333', logo: 0, startYear: year, difficulty: 'sandbox', seed });
  d.label.cash += 500_000_000; d.label.fame = 85;
  return d;
}

function boost(a: Artist) {
  a.fame = 88; a.fans = 8_000_000; a.diehardFans = 1_500_000;
  Object.assign(a.stats, { vocal: 86, charm: 88, stage: 84, writing: 80, instrument: 70 });
  a.energy = 100; a.stress = 0; a.happiness = 72; a.loyalty = 66;
  a.autoProduce = false; a.policy = 'manual';
}

/** 用当前星探名单第一位签下一名艺人（默认全约，可指定合约类型 / 专辑张数 / 年限 / 预付倍数） */
function signNext(d: GameState, opts: { type?: ContractType; albums?: number; years?: number; mult?: number } = {}) {
  const cand = d.scoutPool[0];
  const type = opts.type ?? 'full360';
  const base = demandForType(cand, type);
  const offer: any = { ...base, advance: Math.max(500, Math.round(base.advance * (opts.mult ?? 4) / 500) * 500) };
  if (opts.albums != null) offer.albums = opts.albums;
  if (opts.years != null) offer.years = opts.years;
  const res = A.signArtistAction(d, cand.id, offer);
  const artist = res.ok ? d.artists[d.artists.length - 1] : undefined;
  if (artist) boost(artist);
  return { cand, base, offer, res, artist: artist as Artist };
}

/** 标准非合集原创专辑：立项（8 首）→ 推进至录制自然完成（不发行） */
function recordStudioAlbum(d: GameState, artistId: string, title: string): { ok: boolean; error?: string; project?: Project } {
  const res = A.createProjectAction(d, {
    artistId, type: 'album', title, genre: 'pop', theme: '爱情', producerId: d.producers[0].id,
    studioTier: 1, ghostWriter: false, approach: 'standard', trackCount: 8, explicitPlan: 'clean', autoRelease: false,
  });
  if (!res.ok || !res.projectId) return { ok: false, error: res.error };
  const p = d.projects.find((x) => x.id === res.projectId)!;
  for (let i = 0; i < 80 && p.status === 'recording'; i++) advanceWeek(d);
  if (p.status !== 'finished') return { ok: false, error: `专辑未在 80 周内完成（status=${p.status}）`, project: p };
  return { ok: true, project: p };
}

/** 发行已录完的专辑并推进一周正式上线 */
function launchAlbum(d: GameState, p: Project): { ok: boolean; error?: string; release?: Release } {
  const r = A.releaseAlbumAction(d, p.id, { formats: defaultFormats(d, 'album', d.date.year), campaignAuto: true });
  if (!r.ok || !r.releaseId) return { ok: false, error: r.error };
  advanceWeek(d);
  const rel = d.releases.find((x) => x.id === r.releaseId)!;
  return { ok: true, release: rel };
}

let cloneSeq = 0;
function cloneProject(p: Project, patch: Partial<Project> = {}): Project {
  cloneSeq += 1;
  const c: Project = JSON.parse(JSON.stringify(p));
  c.id = `pr_clone_${cloneSeq}`;
  c.tracks = (c.tracks ?? []).map((t, i) => ({ ...t, id: `tk_clone_${cloneSeq}_${i}`, singleReleaseId: undefined, fromReleaseId: undefined }));
  delete c.eraPlan; delete c.releaseId; delete c.eraPlan;
  c.status = 'finished';
  return Object.assign(c, patch);
}
let relSeq = 0;
function testRel(patch: Partial<Release>): Release {
  relSeq += 1;
  return { id: `rl_syn_${relSeq}`, kind: 'album', launched: true, title: '合成测试作品', projectId: 'pr_none', trackIds: [], ...patch } as any;
}

/* ============================== A. 签约张数与接受度 ============================== */
{
  const d = newSandbox(5201);
  const c = d.scoutPool[0];
  const b360 = demandForType(c, 'full360');
  const bRec = demandForType(c, 'recording');
  const bMgmt = demandForType(c, 'management');
  const bDist = demandForType(c, 'distribution');
  check('A1 签约期望：全约/唱片约自带 ≥1 张专辑承诺，经纪约/发行授权约为 0 张',
    b360.albums >= 1 && bRec.albums >= 1 && bMgmt.albums === 0 && bDist.albums === 0,
    { full360: b360.albums, recording: bRec.albums, management: bMgmt.albums, distribution: bDist.albums });
  check('A2 按年限推荐专辑承诺：至少 1 张、年限越长张数不减、返还合理值',
    albumCommitmentForYears(1) >= 1 && albumCommitmentForYears(3) >= albumCommitmentForYears(1) && albumCommitmentForYears(6) >= albumCommitmentForYears(3) && albumCommitmentForYears(5) >= 2,
    { y1: albumCommitmentForYears(1), y3: albumCommitmentForYears(3), y5: albumCommitmentForYears(5), y6: albumCommitmentForYears(6) });

  // 接受度：以期望 6 张为基准（用较低预付避免总分撞顶）：少要 2 张 > 正好 6 张 > 要多 1 张 > 要多 2 张
  const c2 = { ...c, demands: { ...c.demands, albums: 6 } };
  const o6 = { type: 'full360' as const, advance: Math.round(b360.advance * 0.7), royalty: b360.royalty, publishingShare: b360.publishingShare, bookingShare: b360.bookingShare, years: b360.years, albums: 6 };
  const ev4 = evaluateOffer(c2, { ...o6, albums: 4 }, d.label.fame);
  const ev6 = evaluateOffer(c2, o6, d.label.fame);
  const ev7 = evaluateOffer(c2, { ...o6, albums: 7 }, d.label.fame);
  const ev8 = evaluateOffer(c2, { ...o6, albums: 8 }, d.label.fame);
  check('A3 专辑张数接受度：少要加分、多要扣分（要 4 张 > 6 张 > 7 张 > 8 张），并给出偏多/偏少建议',
    ev4.acceptance > ev6.acceptance && ev6.acceptance > ev7.acceptance && ev7.acceptance > ev8.acceptance
    && ev7.advice.some((a) => a.includes('偏多')) && ev4.advice.some((a) => a.includes('偏少')),
    { a4: ev4.acceptance, a6: ev6.acceptance, a7: ev7.acceptance, a8: ev8.acceptance, adv7: ev7.advice, adv4: ev4.advice });

  // 实际签约：唱片约 3 张；全约 0 张被强制至少 1 张；经纪约即使传张数也记 0
  const dRec = newSandbox(5202, 1992, '唱片约3张');
  const sRec = signNext(dRec, { type: 'recording', albums: 3, years: 5 });
  check('A4 唱片约签约写入 albumsRequired=3 / albumsDelivered=0，并在新闻与提示中说明承诺',
    sRec.res.ok && sRec.artist.contract.type === 'recording' && sRec.artist.contract.albumsRequired === 3 && sRec.artist.contract.albumsDelivered === 0
    && (sRec.artist.contract.albumDeliveryReleaseIds ?? []).length === 0
    && dRec.news.some((n) => n.title.includes('正式签约') && (n.text ?? '').includes('合约专辑承诺：') && (n.text ?? '').includes('3 张原创录音室专辑')),
    { ok: sRec.res.ok, err: sRec.res.error, req: sRec.artist?.contract.albumsRequired, news: dRec.news[0]?.text?.slice(0, 120) });

  const dFull = newSandbox(5203, 1992, '全约0张');
  const sFull = signNext(dFull, { type: 'full360', albums: 0, years: 4 });
  check('A5 全约传入 0 张会被强制为至少 1 张（录音室合约必须约定专辑承诺）',
    sFull.res.ok && sFull.artist.contract.albumsRequired === 1 && sFull.artist.contract.albumsDelivered === 0 && albumCommitmentOf(sFull.artist, dFull.date.absWeek).left === 1,
    { ok: sFull.res.ok, err: sFull.res.error, req: sFull.artist?.contract.albumsRequired });

  const dMgmt = newSandbox(5204, 1992, '经纪约0张');
  const sMgmt = signNext(dMgmt, { type: 'management', albums: 5 });
  check('A6 经纪约不含专辑承诺：即使报价传了张数也记 0 张',
    sMgmt.res.ok && sMgmt.artist.contract.type === 'management' && sMgmt.artist.contract.albumsRequired === 0 && sMgmt.artist.contract.albumsDelivered === 0
    && !albumCommitmentOf(sMgmt.artist, dMgmt.date.absWeek).hasCommitment,
    { ok: sMgmt.res.ok, err: sMgmt.res.error, req: sMgmt.artist?.contract.albumsRequired });
  const extraMgmt = A.negotiateExtraAlbumsAction(dMgmt, sMgmt.artist.id);
  check('A7 经纪约调用「谈判追加专辑承诺」被拒（合约类型不含录音室专辑义务）',
    extraMgmt.ok === false && (extraMgmt.error ?? '').includes('不含录音室专辑义务'), extraMgmt.error);
}

/* ============================== B1. 交付计数 / 交齐后限制 / 谈判追加 ============================== */
{
  const d = newSandbox(5210, 1992, '交付计数');
  const s = signNext(d, { type: 'full360', albums: 2, years: 5 });
  const artist = s.artist;
  check('B1-0 准备：全约 2 张承诺签约成功，年限 5 年', s.res.ok && artist.contract.albumsRequired === 2 && artist.contract.albumsDelivered === 0 && artist.contract.endAbsWeek - d.date.absWeek > 52 * 4, { ok: s.res.ok, err: s.res.error, end: artist.contract.endAbsWeek - d.date.absWeek });

  const rec1 = recordStudioAlbum(d, artist.id, '原创录音室专辑一');
  const p1 = rec1.project!;
  check('B1-1 标准专辑企划录制完成：非合集、非现场/混音、≥8 首曲目（尚未发行，未计入交付）',
    rec1.ok && p1.status === 'finished' && !p1.collection && p1.type === 'album' && !p1.variant && p1.tracks.length >= 8 && artist.contract.albumsDelivered === 0,
    { ok: rec1.ok, err: rec1.error, status: p1?.status, coll: p1?.collection, type: p1?.type, variant: p1?.variant, n: p1?.tracks.length, delivered: artist.contract.albumsDelivered });

  const l1 = launchAlbum(d, p1);
  const rel1 = l1.release!;
  check('B1-2 原创录音室专辑正式上线：交付计数 1/2，并发布交付新闻',
    l1.ok && rel1.launched && artist.contract.albumsDelivered === 1 && artist.contract.albumsRequired === 2
    && albumCommitmentOf(artist, d.date.absWeek).left === 1 && !albumCommitmentOf(artist, d.date.absWeek).exhausted
    && d.news.some((n) => n.title.includes('交付合约专辑') && n.title.includes('（1/2 张）') && (n.text ?? '').includes('还需交付 1 张')),
    { ok: l1.ok, err: l1.error, launched: rel1?.launched, delivered: artist.contract.albumsDelivered, left: albumCommitmentOf(artist, d.date.absWeek).left, news: d.news.slice(0, 3).map((n) => n.title) });

  // 幂等：同一 release 再次登记不会超计
  const dup = recordAlbumDelivery(d, artist, p1, rel1);
  check('B1-3 同一专辑发行重复登记不会超计（albumDeliveryReleaseIds 幂等）',
    dup.counted === false && dup.completedNow === false && artist.contract.albumsDelivered === 1,
    { counted: dup.counted, delivered: artist.contract.albumsDelivered, ids: artist.contract.albumDeliveryReleaseIds });

  // 非原创录音室专辑一律不计入（现场/混音/EP/单曲，以及以「旧作新收」旧单曲为主的合集拼盘）
  const baseProj = p1;
  const oldHeavyCol = cloneProject(baseProj, { collection: true, type: 'album' });
  oldHeavyCol.tracks = oldHeavyCol.tracks.map((t, i) => (i < 5 ? { ...t, fromReleaseId: `rl_prev_${i}` } : t)); // 8 首里 5 首旧作新收 → 新录 3 不过半
  const halfOldCol = cloneProject(baseProj, { collection: true, type: 'album' });
  halfOldCol.tracks = halfOldCol.tracks.map((t, i) => (i < 4 ? { ...t, fromReleaseId: `rl_prev_${i}` } : t)); // 4 旧 + 4 新 → 未过半
  const projCases: [string, Project][] = [
    ['现场专辑企划', cloneProject(baseProj, { variant: 'live', type: 'album', collection: false })],
    ['混音专辑企划', cloneProject(baseProj, { variant: 'remix', type: 'album', collection: false })],
    ['以旧作新收为主的合集拼盘（3 新 + 5 旧）', oldHeavyCol],
    ['旧作新收恰好一半的合集（4 新 + 4 旧）', halfOldCol],
    ['EP 企划', cloneProject(baseProj, { type: 'ep', collection: false })],
    ['单曲企划', cloneProject(baseProj, { type: 'single', collection: false })],
  ];
  let projBad: any[] = [];
  for (const [label, proj] of projCases) {
    const res = recordAlbumDelivery(d, artist, proj, testRel({}));
    if (isContractAlbumProject(proj) !== false || countsTowardAlbumCommitment(proj, testRel({})) !== false || res.counted !== false || res.completedNow !== false) projBad.push({ label, isC: isContractAlbumProject(proj), res });
  }
  check('B1-4 非原创录音室专辑（现场/混音/EP/单曲/旧作新收过半的合集拼盘）均不计入合约交付',
    projBad.length === 0 && artist.contract.albumsDelivered === 1, { bad: projBad, delivered: artist.contract.albumsDelivered });

  // 正面：标准非合集的原创专辑 / 玩家专辑合集（新录曲目过半）都算原创录音室专辑
  const freshCol = cloneProject(baseProj, { collection: true, type: 'album' });
  const mostlyFreshCol = cloneProject(baseProj, { collection: true, type: 'album' });
  mostlyFreshCol.tracks = mostlyFreshCol.tracks.map((t, i) => (i < 3 ? { ...t, fromReleaseId: `rl_prev_${i}` } : t)); // 3 旧 + 5 新 → 新录过半
  const colCheck = [baseProj, freshCol, mostlyFreshCol].map((p) => isContractAlbumProject(p) && countsTowardAlbumCommitment(p, testRel({})));
  check('B1-4b 正面口径：标准原创专辑、全为新歌的专辑合集、新录曲目过半的专辑合集（3 旧 + 5 新）都算原创录音室专辑（仅作判定，不累加交付）',
    colCheck.every(Boolean) && freshCol.collection === true && artist.contract.albumsDelivered === 1, { colCheck, freshTracks: freshCol.tracks.length, oldInFresh: freshCol.tracks.filter((t) => t.fromReleaseId).length });

  const relCases: [string, Release][] = [
    ['豪华/再版 editionType', testRel({ editionType: 'deluxe' as any })],
    ['精选/合集 compilation', testRel({ compilation: { kind: 'greatest' } as any })],
    ['DVD 影像', testRel({ category: 'dvd' as any })],
    ['单曲 kind=single', testRel({ kind: 'single' })],
  ];
  let relBad: any[] = [];
  for (const [label, rel] of relCases) {
    const res = recordAlbumDelivery(d, artist, baseProj, rel);
    if (countsTowardAlbumCommitment(baseProj, rel) !== false || res.counted !== false || res.completedNow !== false) relBad.push({ label, res });
  }
  // 特别版本/精选/DVD 的企划本体仍是原创录音室专辑企划（只是发行不计入）
  check('B1-5 特别版本/精选/再版/DVD/单曲发行均不计入；原创专辑首发（无以上标记）仍可计入',
    relBad.length === 0 && isContractAlbumProject(baseProj) === true && countsTowardAlbumCommitment(baseProj, rel1) === true
    && countsTowardAlbumCommitment(baseProj, undefined) === true && artist.contract.albumsDelivered === 1,
    { bad: relBad, delivered: artist.contract.albumsDelivered });

  // 第二张原创专辑上线 → 交齐 2/2 → exhausted
  const rec2 = recordStudioAlbum(d, artist.id, '原创录音室专辑二');
  const p2 = rec2.project!;
  const l2 = launchAlbum(d, p2);
  const rel2 = l2.release!;
  const info2 = albumCommitmentOf(artist, d.date.absWeek);
  check('B1-6 第二张原创录音室专辑上线：交齐 2/2，发布交齐新闻，进入「专辑已交齐但年限未到」状态',
    rec2.ok && l2.ok && rel2.launched && info2.hasCommitment && info2.delivered === 2 && info2.left === 0 && info2.albumsDone && info2.exhausted && !info2.overdue
    && (artist.contract.albumDeliveryReleaseIds ?? []).length === 2
    && d.news.some((n) => n.title.includes('已交齐合约专辑承诺') && n.title.includes('（2/2 张）') && (n.text ?? '').includes('剩余合约期只能安排巡演') && (n.text ?? '').includes('谈判追加专辑承诺')),
    { ok: rec2.ok, err: rec2.error, l2: l2.ok, l2err: l2.error, delivered: info2.delivered, left: info2.left, exhausted: info2.exhausted, ids: artist.contract.albumDeliveryReleaseIds, t2: d.news.find((n) => n.title.includes('已交齐合约专辑承诺'))?.text });

  // 交齐后录音守卫
  const blk = contractRecordingBlocker(artist, d.date.absWeek);
  check('B1-7 合约录音拦截文案：说明已交齐、剩余只能非录音活动、可续签或谈判追加',
    !!blk && blk.includes('合约专辑承诺已完成（2/2 张）') && blk.includes('续签') && blk.includes('追加'), blk);
  const baseParams: any = { artistId: artist.id, title: '被拦新企划', genre: 'pop', theme: '爱情', producerId: d.producers[0].id, studioTier: 1, ghostWriter: false, approach: 'standard', trackCount: 1, explicitPlan: 'clean', autoRelease: false };
  const tries = [
    ['单曲', A.createProjectAction(d, { ...baseParams, type: 'single', trackCount: 1 })],
    ['EP', A.createProjectAction(d, { ...baseParams, type: 'ep', trackCount: 4 })],
    ['专辑', A.createProjectAction(d, { ...baseParams, type: 'album', trackCount: 8 })],
    ['混音专辑', A.createProjectAction(d, { ...baseParams, type: 'album', variant: 'remix', openEnded: true })],
    ['空专辑合集', A.createAlbumCollectionAction(d, { artistId: artist.id, type: 'album', title: '被拦合集' })],
  ] as const;
  check('B1-8 专辑交齐且年限未到：单曲/EP/专辑/混音/合集 5 种新录音企划全部被拒（提示合约专辑承诺已完成）',
    tries.every(([, r]) => r.ok === false && (r.error ?? '').includes('合约专辑承诺已完成')),
    tries.map(([k, r]) => `${k}:${r.ok}:${r.error?.slice(0, 26)}`));

  // 非录音活动仍可：巡演
  const tourRes = A.startTourAction(d, defaultTourParams(d, artist, 'club'));
  check('B1-9 专辑交齐后仍可筹办巡演（非录音活动不受限）', tourRes.ok === true, { ok: tourRes.ok, err: tourRes.error });
  if (tourRes.ok && tourRes.tourId) A.cancelTourAction(d, tourRes.tourId);

  // 已交齐（无剩余义务）不可谈判豁免
  const waive0 = A.negotiateContractWaiverAction(d, artist.id);
  check('B1-10 没有未完成专辑义务（left=0）时不能谈判豁免解约', waive0.ok === false && (waive0.error ?? '').includes('没有需要谈判豁免'), waive0.error);

  // 谈判追加 1 张：边界与成功
  const happyBefore = artist.happiness, loyalBefore = artist.loyalty;
  artist.happiness = 10; artist.loyalty = 10;
  const extraLow = A.negotiateExtraAlbumsAction(d, artist.id);
  artist.happiness = happyBefore; artist.loyalty = loyalBefore;
  check('B1-11 谈判追加专辑：艺人快乐/忠诚过低时被拒（承诺不变）',
    extraLow.ok === false && (extraLow.error ?? '').includes('不愿再进棚') && artist.contract.albumsRequired === 2, { err: extraLow.error, req: artist.contract.albumsRequired });

  const cashKeep = d.label.cash; d.label.cash = 0;
  const extraPoor = A.negotiateExtraAlbumsAction(d, artist.id);
  d.label.cash = cashKeep;
  check('B1-12 谈判追加专辑：现金不足时被拒（承诺不变）',
    extraPoor.ok === false && (extraPoor.error ?? '').includes('现金不足') && artist.contract.albumsRequired === 2, { err: extraPoor.error, req: artist.contract.albumsRequired });

  const cost = extraAlbumNegotiationCost(d, artist);
  const cashBeforeExtra = d.label.cash, totalCostsBefore = d.label.totalCosts;
  const extraOk = A.negotiateExtraAlbumsAction(d, artist.id);
  const infoAfterExtra = albumCommitmentOf(artist, d.date.absWeek);
  check('B1-13 谈判追加 1 张成功：扣 extraAlbumNegotiationCost、required 2→3、delivered 保持 2、left=1、exhausted 解除',
    extraOk.ok && artist.contract.albumsRequired === 3 && artist.contract.albumsDelivered === 2 && infoAfterExtra.left === 1 && !infoAfterExtra.exhausted && !infoAfterExtra.overdue
    && Math.abs((cashBeforeExtra - d.label.cash) - cost) < 0.01 && Math.abs((d.label.totalCosts - totalCostsBefore) - cost) < 0.01 && cost > 0
    && d.news.some((n) => n.title.includes('追加 1 张录音室专辑')),
    { ok: extraOk.ok, err: extraOk.error, req: artist.contract.albumsRequired, del: artist.contract.albumsDelivered, left: infoAfterExtra.left, cost, cashDiff: cashBeforeExtra - d.label.cash });

  const extraAgain = A.negotiateExtraAlbumsAction(d, artist.id);
  check('B1-14 追加后仍有 1 张未交付：不能连续追加，再次追加被拒（提示仍欠 1 张）',
    extraAgain.ok === false && (extraAgain.error ?? '').includes('还欠 1 张') && artist.contract.albumsRequired === 3, extraAgain.error);

  const blockAfterExtra = contractRecordingBlocker(artist, d.date.absWeek);
  const newSingle = A.createProjectAction(d, { ...baseParams, type: 'single', title: '追加后可录单曲', trackCount: 1 });
  check('B1-15 追加 1 张后恢复录音权限：contractRecordingBlocker 为 null，可正常开启新单曲企划',
    blockAfterExtra === null && newSingle.ok === true, { block: blockAfterExtra, ok: newSingle.ok, err: newSingle.error });

  // B1-16：玩家标准路径「录 8 首新歌 → 新建专辑合集 → 收歌 → 整体发行」计入合约交付（r48+ 玩家没有非合集专辑入口）
  const pNewSingle = newSingle.projectId ? d.projects.find((x) => x.id === newSingle.projectId) : undefined;
  for (let i = 0; i < 30 && pNewSingle && pNewSingle.status === 'recording'; i++) advanceWeek(d);
  const songIds: string[] = [];
  for (let i = 1; i <= 8; i++) {
    const sr = A.createProjectAction(d, { ...baseParams, type: 'single', title: `合集新歌 ${i}`, trackCount: 1 });
    const sp = sr.projectId ? d.projects.find((x) => x.id === sr.projectId) : undefined;
    for (let k = 0; k < 30 && sp && sp.status === 'recording'; k++) advanceWeek(d);
    if (sp && sp.status === 'finished') songIds.push(sp.id);
  }
  const colRes = A.createAlbumCollectionAction(d, { artistId: artist.id, type: 'album', title: '玩家标准专辑合集' });
  const colProj = d.projects.find((x) => x.id === colRes.projectId);
  if (colProj) for (const sid of songIds) A.addRecordedSongToAlbumAction(d, sid, colProj.id);
  const colRelRes = colProj ? A.releaseAlbumAction(d, colProj.id, { formats: defaultFormats(d, 'album', d.date.year), campaignAuto: true }) : { ok: false, error: 'no colProj' };
  const colRel = d.releases.find((x) => x.id === (colRelRes as any).releaseId);
  if (colRelRes.ok) advanceWeek(d);
  const infoCol = albumCommitmentOf(artist, d.date.absWeek);
  check('B1-16 玩家标准路径「录 8 首新歌 → 新建专辑合集 → 收歌 → 整体发行」上线后计入合约交付（2/3 → 交齐 3/3，再次进入已交齐状态并发布交齐新闻）',
    colRes.ok && !!colProj && colProj.collection === true && colProj.type === 'album' && songIds.length === 8 && colRelRes.ok && !!colRel?.launched
    && infoCol.delivered === 3 && infoCol.left === 0 && infoCol.exhausted === true
    && d.news.some((n) => n.title.includes('已交齐合约专辑承诺') && n.title.includes('（3/3 张）')),
    { colOk: colRes.ok, colErr: colRes.error, n: colProj?.tracks.length, type: colProj?.type, coll: colProj?.collection, relOk: colRelRes.ok, relErr: (colRelRes as any).error, launched: colRel?.launched, delivered: infoCol.delivered, left: infoCol.left, exhausted: infoCol.exhausted, songs: songIds.length });
}

/* ============================== B2. 欠专辑：不能买断/不能离队/豁免 action ============================== */
{
  const d = newSandbox(5220, 1992, '欠专辑离队');
  const s = signNext(d, { type: 'full360', albums: 2, years: 4 });
  const artist = s.artist;
  artist.contract.endAbsWeek = d.date.absWeek - 1; // 年限已到但 0/2 张
  artist.happiness = 40; artist.loyalty = 40;
  const info = albumCommitmentOf(artist, d.date.absWeek);
  check('B2-1 状态识别：年限已到且仍欠 2 张 → overdue=true/termExpired=true/exhausted=false，仍可录音履约',
    info.overdue && info.termExpired && !info.exhausted && info.left === 2 && contractRecordingBlocker(artist, d.date.absWeek) === null,
    { overdue: info.overdue, termExpired: info.termExpired, exhausted: info.exhausted, left: info.left });

  const exitBlk = contractExitBlocker(artist, d.date.absWeek);
  const buy = A.buyoutArtistAction(d, artist.id);
  check('B2-2 欠专辑时公司主动赎买被拒（提示先履行/谈判豁免/续签），艺人仍在队',
    !!exitBlk && exitBlk.includes('仍欠 2 张') && exitBlk.includes('年限虽到也不能单方面解约') && buy.ok === false && (buy.error ?? '').includes('不能单方面解约') && d.artists.some((a) => a.id === artist.id),
    { exitBlk, buy: buy.error });

  const newsBefore = d.news.length;
  applyEffects(d, [{ kind: 'artistLeave', artistId: artist.id }]);
  check('B2-3 通用 artistLeave 事件在欠专辑时被拒：艺人留队并发出「合约仍未履行完毕」新闻',
    d.artists.some((a) => a.id === artist.id) && !d.alumni.some((a) => a.id === artist.id)
    && d.news.length > newsBefore && (d.news[0].title ?? '').includes('合约仍未履行完毕') && (d.news[0].text ?? '').includes('2 张原创录音室专辑'),
    { present: d.artists.some((a) => a.id === artist.id), news: d.news[0]?.title });

  const fare = A.startTourAction(d, { ...defaultTourParams(d, artist, 'club'), purpose: 'farewell' });
  check('B2-4 欠专辑时不能筹办隐退 Farewell 巡演（避免借隐退绕开专辑义务）',
    fare.ok === false && ((fare.error ?? '').includes('欠') || (fare.error ?? '').includes('不能单方面解约')), fare.error);

  applyEffects(d, [{ kind: 'artistLeave', artistId: artist.id, waivedAlbums: true }]);
  check('B2-5 artistLeave 带 waivedAlbums=true（赎买/豁免）时放行离队，进入前旗下艺人名单',
    !d.artists.some((a) => a.id === artist.id) && d.alumni.some((a) => a.id === artist.id), { present: d.artists.some((a) => a.id === artist.id), alumni: d.alumni.some((a) => a.id === artist.id) });

  // 谈判豁免 action
  const d2 = newSandbox(5221, 1992, '谈判豁免');
  const s2 = signNext(d2, { type: 'full360', albums: 2, years: 4 });
  const a2 = s2.artist;
  a2.contract.endAbsWeek = d2.date.absWeek - 8;
  // 塞入该艺人的待决合约事件，验证豁免后清理
  d2.pendingEvents.push(
    { id: 'ev_fake_o', defId: 'contract_album_overdue', category: 'label', title: 'fake', text: '', absWeek: d2.date.absWeek, year: d2.date.year, week: d2.date.week, artistId: a2.id, choices: [] } as any,
    { id: 'ev_fake_r', defId: 'contract_renewal', category: 'label', title: 'fake', text: '', absWeek: d2.date.absWeek, year: d2.date.year, week: d2.date.week, artistId: a2.id, choices: [] } as any,
  );
  const waiverPrice = albumWaiverPrice(d2, a2);
  const cashB = d2.label.cash, revB = d2.label.totalRevenue;
  const wRes = A.negotiateContractWaiverAction(d2, a2.id);
  check('B2-6 谈判豁免剩余 2 张并解约：入账 albumWaiverPrice、艺人离队进 alumni、清理该艺人待决合约事件并写新闻',
    wRes.ok && Math.abs((d2.label.cash - cashB) - waiverPrice) < 0.01 && Math.abs((d2.label.totalRevenue - revB) - waiverPrice) < 0.01 && waiverPrice > 0
    && !d2.artists.some((a) => a.id === a2.id) && d2.alumni.some((a) => a.id === a2.id)
    && !d2.pendingEvents.some((e) => e.artistId === a2.id && (e.defId === 'contract_renewal' || e.defId === 'contract_album_overdue'))
    && d2.news.some((n) => n.title.includes('谈判豁免剩余 2 张专辑义务并解约')),
    { ok: wRes.ok, err: wRes.error, price: waiverPrice, cashDiff: d2.label.cash - cashB, present: d2.artists.some((a) => a.id === a2.id) });
}

/* ============================== B3. 年限已到仍欠专辑：不离队 + 到期谈判事件三种选择 + 30 周冷却 ============================== */
{
  const d = newSandbox(5230, 1993, '欠专辑到期');
  const sA = signNext(d, { type: 'full360', albums: 2, years: 4 });
  const sB = signNext(d, { type: 'recording', albums: 2, years: 4 });
  const sC = signNext(d, { type: 'full360', albums: 2, years: 4 });
  const [aA, aB, aC] = [sA.artist, sB.artist, sC.artist];
  check('B3-0 准备：同公司签下 3 位各欠 2 张专辑的艺人', sA.res.ok && sB.res.ok && sC.res.ok && d.artists.length === 3, { ok: [sA.res.ok, sB.res.ok, sC.res.ok], errs: [sA.res.error, sB.res.error, sC.res.error] });
  for (const a of [aA, aB, aC]) { a.contract.endAbsWeek = d.date.absWeek - 1; a.contract.overdueNotified = false; delete a.cooldowns['renewPromptAbs']; }
  const weekBeforeOverdue = d.date.absWeek;

  advanceWeek(d);
  const evAll = d.pendingEvents.filter((e) => e.defId === 'contract_album_overdue');
  const evA = evAll.find((e) => e.artistId === aA.id);
  const evB = evAll.find((e) => e.artistId === aB.id);
  const evC = evAll.find((e) => e.artistId === aC.id);
  check('B3-1 年限已到仍欠专辑：3 位艺人都没有离队，均标记 overdueNotified 并发布「年限已到但仍欠」新闻',
    d.artists.length === 3 && [aA, aB, aC].every((a) => a.contract.overdueNotified === true)
    && d.news.filter((n) => n.title.includes('合约年限已到，但仍欠 2 张录音室专辑')).length >= 3,
    { n: d.artists.length, flags: [aA, aB, aC].map((a) => a.contract.overdueNotified), news: d.news.slice(0, 4).map((n) => n.title) });
  check('B3-2 每位欠专辑到期艺人各生成 1 个 contract_album_overdue 谈判事件（a 续签 / b 豁免 / c 暂不处理），且无重复普通续约提醒',
    evAll.length === 3 && !!evA && !!evB && !!evC
    && [evA, evB, evC].every((e) => e!.choices.map((c) => c.id).join(',') === 'a,b,c')
    && !d.pendingEvents.some((e) => e.defId === 'contract_renewal' && [aA.id, aB.id, aC.id].includes(e.artistId ?? '')),
    { n: evAll.length, choices: evA?.choices.map((c) => c.id) });

  const ca = evC!.choices.find((c) => c.id === 'a')!;
  const cb = evC!.choices.find((c) => c.id === 'b')!;
  const cc = evC!.choices.find((c) => c.id === 'c')!;
  const cbRenew = (ca as any).payload?.renew;
  const waiverC = (cb.effects.find((e: any) => e.kind === 'cash') as any)?.amount ?? -1;
  check('B3-3 事件文案与选项：a 含续签条款（年限/张数/预付）与 renew payload；b 入账 waiver 且 artistLeave.waivedAlbums=true；c 无效果',
    (evC!.text ?? '').includes('还欠 2 张') && (evC!.text ?? '').includes('不能单方面解约')
    && !!cbRenew && cbRenew.years >= 1 && cbRenew.albums >= 1 && cbRenew.advance > 0
    && (ca.label).includes(`${cbRenew.years} 年 / ${cbRenew.albums} 张`)
    && waiverC > 0 && (evC!.text ?? '').includes(waiverC.toLocaleString())
    && cb.effects.some((e: any) => e.kind === 'artistLeave' && e.artistId === aC.id && e.waivedAlbums === true)
    && cc.effects.length === 0 && (cc.hint ?? '').includes('30 周'),
    { renew: cbRenew, waiverC, cLabel: cc.label, bEffects: cb.effects, text: evC!.text });

  // c：暂不处理（用艺人 C 的事件）
  const cRes = A.resolveEventChoiceAction(d, evC!.id, 'c');
  check('B3-4 选项 c 暂不处理：艺人 C 留队、承诺保持 2/2 未变、设置 30 周提醒冷却（即使起始周为 0 也生效）、事件被消费',
    cRes.ok && d.artists.some((a) => a.id === aC.id) && aC.contract.albumsRequired === 2 && aC.contract.albumsDelivered === 0
    && aC.cooldowns['renewPromptAbs'] === weekBeforeOverdue && !d.pendingEvents.some((e) => e.id === evC!.id),
    { ok: cRes.ok, err: cRes.error, cool: aC.cooldowns['renewPromptAbs'], weekBeforeOverdue });

  // b：谈判豁免解约（用艺人 A 的事件）
  const cashBeforeB = d.label.cash;
  const cbA = evA!.choices.find((c) => c.id === 'b')!;
  const waiverA = ((cbA.effects.find((e: any) => e.kind === 'cash') as any)?.amount ?? -1) as number;
  const bRes = A.resolveEventChoiceAction(d, evA!.id, 'b');
  check('B3-5 选项 b 谈判豁免并解约：艺人 A 入账补偿后离队、待决合约事件清除',
    bRes.ok && !d.artists.some((a) => a.id === aA.id) && d.alumni.some((a) => a.id === aA.id)
    && Math.abs((d.label.cash - cashBeforeB) - waiverA) < 0.01
    && !d.pendingEvents.some((e) => e.artistId === aA.id && (e.defId === 'contract_album_overdue' || e.defId === 'contract_renewal')),
    { ok: bRes.ok, err: bRes.error, cashDiff: d.label.cash - cashBeforeB, waiverA, present: d.artists.some((a) => a.id === aA.id) });

  // a：续签新约（用艺人 B 的事件）
  const endBeforeB = aB.contract.endAbsWeek;
  const cashBeforeA = d.label.cash;
  // 塞入一个额外的待决欠专辑事件，验证续签后清理
  d.pendingEvents.push({ id: 'ev_fake_b2', defId: 'contract_album_overdue', category: 'label', title: 'fake', text: '', absWeek: d.date.absWeek, year: d.date.year, week: d.date.week, artistId: aB.id, choices: [] } as any);
  const aRes = A.resolveEventChoiceAction(d, evB!.id, 'a');
  const termsB = (evB!.choices.find((c) => c.id === 'a') as any).payload.renew;
  check('B3-6 选项 a 续签新约：扣预付、年限延长、专辑承诺重置为新条款（≥1 张）且交付清零、清除其他待决合约事件',
    aRes.ok && d.artists.some((a) => a.id === aB.id)
    && Math.abs((cashBeforeA - d.label.cash) - termsB.advance) < 0.01
    && aB.contract.endAbsWeek === Math.max(endBeforeB, d.date.absWeek) + termsB.years * 52
    && aB.contract.albumsRequired === termsB.albums && termsB.albums >= 1 && aB.contract.albumsDelivered === 0 && (aB.contract.albumDeliveryReleaseIds ?? []).length === 0 && aB.contract.overdueNotified === false
    && !d.pendingEvents.some((e) => e.artistId === aB.id && (e.defId === 'contract_album_overdue' || e.defId === 'contract_renewal'))
    && d.news.some((n) => n.title.includes('续约完成') && (n.text ?? '').includes(`新合约专辑承诺 ${termsB.albums} 张`)),
    { ok: aRes.ok, err: aRes.error, termsB, req: aB.contract.albumsRequired, del: aB.contract.albumsDelivered, endDiff: aB.contract.endAbsWeek - endBeforeB, cashDiff: cashBeforeA - d.label.cash });

  // 冷却与不叠加：仅剩艺人 C 仍欠专辑（选了 c 暂不处理）
  let maxConcurrent = 0; let newEv: any = null; let foundDelta = -1;
  const startWeek = d.date.absWeek;
  for (let i = 0; i < 36; i++) {
    advanceWeek(d);
    if (!d.artists.some((a) => a.id === aC.id)) { break; }
    const evsC = d.pendingEvents.filter((e) => e.defId === 'contract_album_overdue' && e.artistId === aC.id);
    maxConcurrent = Math.max(maxConcurrent, evsC.length);
    if (!newEv && evsC.length > 0) { newEv = evsC[0]; foundDelta = d.date.absWeek - startWeek; break; }
  }
  check('B3-7 选项 c 后：30 周冷却内不重复弹事件、不叠加多个事件、艺人 C 始终留队；满 30 周后再次弹出欠专辑谈判事件',
    !!newEv && foundDelta === 30 && maxConcurrent === 1 && d.artists.some((a) => a.id === aC.id)
    && (newEv.title ?? '').includes('还欠 2 张') && newEv.choices.length === 3,
    { foundDelta, maxConcurrent, stillPresent: d.artists.some((a) => a.id === aC.id), title: newEv?.title, startWeek });
}

/* ============================== B4. 到期前普通续约事件（contract_renewal） ============================== */
{
  const d = newSandbox(5240, 1993, '到期前续约');
  const s0 = signNext(d, { type: 'full360', albums: 2, years: 4 });
  const s1 = signNext(d, { type: 'recording', albums: 2, years: 4 });
  const a0 = s0.artist, a1 = s1.artist;
  a0.contract.endAbsWeek = d.date.absWeek + 6;
  a1.contract.endAbsWeek = d.date.absWeek + 6;
  a1.loyalty = 72; // 压价会成功
  d.automation.autoRenew = false;
  advanceWeek(d);
  const ev0 = d.pendingEvents.find((e) => e.defId === 'contract_renewal' && e.artistId === a0.id);
  const ev1 = d.pendingEvents.find((e) => e.defId === 'contract_renewal' && e.artistId === a1.id);
  check('B4-1 到期前 10 周内生成 contract_renewal 事件：欠专辑文案说明当前还欠 2 张、年限到了也不能解约、续签重置承诺；选项 c 文案改为先履行',
    !!ev0 && !!ev1
    && (ev0!.text ?? '').includes('当前合约还欠 2 张录音室专辑') && (ev0!.text ?? '').includes('年限到了也不能单方面解约') && (ev0!.text ?? '').includes('续签会重置专辑承诺')
    && (ev0!.text ?? '').includes('新合约专辑承诺')
    && (ev0!.choices.find((c) => c.id === 'c')?.label ?? '').includes('履行完剩余专辑承诺'),
    { has0: !!ev0, has1: !!ev1, text: ev0?.text?.slice(-120), c0: ev0?.choices.find((c) => c.id === 'c')?.label });

  // a：接受续约条件
  const terms0 = (ev0!.choices.find((c) => c.id === 'a') as any).payload.renew;
  const end0 = a0.contract.endAbsWeek;
  const cash0 = d.label.cash;
  d.pendingEvents.push({ id: 'ev_fake_rel0', defId: 'contract_album_overdue', category: 'label', title: 'fake', text: '', absWeek: d.date.absWeek, year: d.date.year, week: d.date.week, artistId: a0.id, choices: [] } as any);
  const res0 = A.resolveEventChoiceAction(d, ev0!.id, 'a');
  check('B4-2 抄约事件选项 a：写入新承诺（albumsRequired=terms.albums, delivered=0, 清空登记）、延长年限、清除其他待决合约事件',
    res0.ok && terms0.albums >= 1 && a0.contract.albumsRequired === terms0.albums && a0.contract.albumsDelivered === 0 && (a0.contract.albumDeliveryReleaseIds ?? []).length === 0
    && a0.contract.overdueNotified === false && a0.contract.endAbsWeek === Math.max(end0, d.date.absWeek) + terms0.years * 52
    && Math.abs((cash0 - d.label.cash) - terms0.advance) < 0.01
    && !d.pendingEvents.some((e) => e.artistId === a0.id && (e.defId === 'contract_album_overdue' || e.defId === 'contract_renewal')),
    { ok: res0.ok, err: res0.error, terms0, req: a0.contract.albumsRequired, del: a0.contract.albumsDelivered });

  // b：压价成功（loyalty 高）→ 也应用 renew payload 并写入新承诺
  const bChoice = ev1!.choices.find((c) => c.id === 'b')!;
  const bRenew = (bChoice as any).payload?.renew;
  const end1 = a1.contract.endAbsWeek;
  const res1 = A.resolveEventChoiceAction(d, ev1!.id, 'b');
  check('B4-3 续约事件选项 b 压价成功：按折后预付写入新承诺（albums、delivered=0）、延长年限',
    !!bRenew && res1.ok && bRenew.albums >= 1 && a1.contract.albumsRequired === bRenew.albums && a1.contract.albumsDelivered === 0
    && a1.contract.advance === bRenew.advance && a1.contract.endAbsWeek === Math.max(end1, d.date.absWeek) + bRenew.years * 52,
    { ok: res1.ok, err: res1.error, bRenew, req: a1.contract.albumsRequired, del: a1.contract.albumsDelivered });
}

/* ============================== B5. 自动续约写入新承诺 ============================== */
{
  const d = newSandbox(5250, 1993, '自动续约');
  const s = signNext(d, { type: 'full360', albums: 2, years: 4 });
  const artist = s.artist;
  artist.contract.albumsDelivered = 1; // 已交付 1/2
  artist.contract.albumDeliveryReleaseIds = ['rl_prev_album'];
  artist.contract.endAbsWeek = d.date.absWeek + 6;
  artist.happiness = 70; artist.loyalty = 66;
  A.setMasterAutopilot(d, true);
  A.setArtistPolicy(d, artist.id, 'manual', false);
  d.automation.autoRenew = true;
  const terms = computeRenewalTerms(d, artist);
  const endBefore = artist.contract.endAbsWeek;
  advanceWeek(d);
  check('B5-1 自动续约（经纪人授权 + autoRenew + 意愿/现金充足）：写入新专辑承诺、交付清零、清空已登记发行、延长年限并写新闻',
    d.artists.some((a) => a.id === artist.id)
    && artist.contract.albumsRequired === terms.albums && terms.albums >= 1 && artist.contract.albumsDelivered === 0 && (artist.contract.albumDeliveryReleaseIds ?? []).length === 0
    && artist.contract.overdueNotified === false && artist.contract.endAbsWeek === (d.date.absWeek - 1) + terms.years * 52
    && d.news.some((n) => n.title.includes('自动续约') && (n.text ?? '').includes(`新合约专辑承诺 ${terms.albums} 张`))
    && !d.pendingEvents.some((e) => e.artistId === artist.id && (e.defId === 'contract_renewal' || e.defId === 'contract_album_overdue')),
    { terms, req: artist.contract.albumsRequired, del: artist.contract.albumsDelivered, ids: artist.contract.albumDeliveryReleaseIds, endDiff: artist.contract.endAbsWeek - endBefore, news: d.news.slice(0, 2).map((n) => n.title) });
}

/* ============================== B6. 艺人主动赎买事件：含未完成专辑补偿并可离队 ============================== */
{
  const d = newSandbox(5260, 1993, '赎买补偿');
  const s = signNext(d, { type: 'full360', albums: 2, years: 4 }); // 交付 0/2
  const artist = s.artist;
  artist.contract.endAbsWeek = d.date.absWeek + 52 * 3;
  artist.happiness = 20; artist.loyalty = 20; artist.stress = 10; artist.traits = []; artist.conditions = []; artist.rehab = undefined;
  d.pendingEvents = [];
  const comp = albumWaiverPrice(d, artist);
  let ev: any = null;
  for (let i = 0; i < 500 && !ev; i++) {
    d.pendingEvents = [];
    triggerWeeklyEvents(d, stateRng(d));
    ev = d.pendingEvents.find((e) => e.defId === 'buyout_request' && e.artistId === artist.id) ?? null;
  }
  const choiceA = ev?.choices.find((c: any) => c.id === 'a');
  const cashEffect = choiceA?.effects.find((e: any) => e.kind === 'cash');
  const leaveEffect = choiceA?.effects.find((e: any) => e.kind === 'artistLeave');
  check('B6-1 艺人主动赎买事件：文案说明赎买金含未完成 2 张专辑承诺补偿，选项 a 入账金额包含补偿且 artistLeave.waivedAlbums=true',
    !!ev && comp > 0 && (ev.text ?? '').includes('未完成专辑承诺') && (ev.text ?? '').includes('还欠 2 张原创录音室专辑') && (ev.text ?? '').includes(`补偿 $${Math.round(comp).toLocaleString()}`)
    && (choiceA?.hint ?? '').includes('含未完成专辑补偿') && !!cashEffect && cashEffect.amount >= Math.round(comp) && leaveEffect?.waivedAlbums === true,
    { found: !!ev, comp, text: ev?.text?.slice(0, 200), amount: cashEffect?.amount, leave: leaveEffect });

  if (ev) {
    const cashBefore = d.label.cash;
    const res = A.resolveEventChoiceAction(d, ev.id, 'a');
    check('B6-2 接受含补偿的赎买：现金按选项入账、欠专辑艺人也放行离队进入 alumni、清理待决合约事件',
      res.ok && !d.artists.some((a) => a.id === artist.id) && d.alumni.some((a) => a.id === artist.id)
      && Math.abs((d.label.cash - cashBefore) - cashEffect.amount) < 0.01
      && !d.pendingEvents.some((e) => e.artistId === artist.id && (e.defId === 'contract_renewal' || e.defId === 'contract_album_overdue')),
      { ok: res.ok, err: res.error, cashDiff: d.label.cash - cashBefore, amount: cashEffect?.amount, present: d.artists.some((a) => a.id === artist.id) });
  } else {
    check('B6-2 接受含补偿的赎买（未抽到赎买事件，跳过）', false, 'buyout event not triggered in 500 tries');
  }
}

/* ============================== B7. 旧存档兼容 ============================== */
{
  const d = newSandbox(5270, 1993, '旧存档兼容');
  const s0 = signNext(d, { type: 'full360', albums: 2, years: 4 });
  const s1 = signNext(d, { type: 'recording', albums: 2, years: 4 });
  const a0 = s0.artist, a1 = s1.artist;
  for (const a of [a0, a1]) { delete a.contract.albumsRequired; delete a.contract.albumsDelivered; delete a.contract.albumDeliveryReleaseIds; delete a.contract.overdueNotified; }
  const info0 = albumCommitmentOf(a0, d.date.absWeek);
  check('B7-1 旧存档缺 albumsRequired/albumsDelivered：按 0 张安全降级（无承诺、不 overdue、不 exhausted、不拦截录音/解约）',
    info0.required === 0 && info0.delivered === 0 && info0.left === 0 && !info0.hasCommitment && !info0.overdue && !info0.exhausted
    && info0.albumsDone && contractRecordingBlocker(a0, d.date.absWeek) === null && contractExitBlocker(a0, d.date.absWeek) === null,
    info0);

  const before = artist0Snapshot(a0);
  const del = recordAlbumDelivery(d, a0, { type: 'album', collection: false } as any, testRel({ id: 'rl_oldsave_album' }));
  check('B7-2 旧存档无承诺时上线原创专辑：不计入、不写入 albumsDelivered/登记字段（不追溯）',
    del.counted === false && del.completedNow === false && JSON.stringify(artist0Snapshot(a0)) === JSON.stringify(before),
    { counted: del.counted, snap: artist0Snapshot(a0) });

  const extraOld = A.negotiateExtraAlbumsAction(d, a0.id);
  check('B7-3 旧版合约（无专辑承诺）不能谈判追加：提示等合约到期后按新规续签',
    extraOld.ok === false && (extraOld.error ?? '').includes('旧版合约'), extraOld.error);

  // 旧约艺人到期：正常离队，不生成欠专辑谈判事件
  a0.contract.endAbsWeek = d.date.absWeek - 1;
  advanceWeek(d);
  check('B7-4 旧存档无承诺艺人到期：正常离队进入 alumni，不生成 contract_album_overdue 事件',
    !d.artists.some((a) => a.id === a0.id) && d.alumni.some((a) => a.id === a0.id)
    && !d.pendingEvents.some((e) => e.artistId === a0.id && e.defId === 'contract_album_overdue'),
    { present: d.artists.some((a) => a.id === a0.id), alumni: d.alumni.some((a) => a.id === a0.id) });

  // 旧约艺人续约：写入新承诺
  const terms1 = computeRenewalTerms(d, a1);
  const cashB = d.label.cash;
  const renew1 = A.renewArtistAction(d, a1.id, 'accept');
  check('B7-5 旧存档无承诺艺人续约：按新规写入 albumsRequired=terms.albums（≥1）、delivered=0、登记空、overdueNotified=false',
    renew1.ok && terms1.albums >= 1 && a1.contract.albumsRequired === terms1.albums && a1.contract.albumsDelivered === 0
    && (a1.contract.albumDeliveryReleaseIds ?? []).length === 0 && a1.contract.overdueNotified === false
    && Math.abs((cashB - d.label.cash) - terms1.advance) < 0.01,
    { ok: renew1.ok, err: renew1.error, terms1, req: a1.contract.albumsRequired, del: a1.contract.albumsDelivered });
}

function artist0Snapshot(a: Artist) {
  const c = a.contract;
  return { req: c.albumsRequired ?? null, del: c.albumsDelivered ?? null, ids: c.albumDeliveryReleaseIds ?? null, over: c.overdueNotified ?? null };
}

/* ============================== B8. 限定组合单曲：成员合约录音守卫 ============================== */
{
  const d = newSandbox(5280, 1993, '限定组合');
  const s0 = signNext(d, { type: 'full360', albums: 2, years: 4 });
  const s1 = signNext(d, { type: 'full360', albums: 2, years: 4 });
  const s2 = signNext(d, { type: 'full360', albums: 2, years: 4 });
  const a0 = s0.artist, a1 = s1.artist, a2 = s2.artist;
  check('B8-0 准备：签下 3 位艺人', s0.res.ok && s1.res.ok && s2.res.ok, [s0.res.error, s1.res.error, s2.res.error]);

  // 让 a0 处于「已交齐但年限未到」状态
  a0.contract.albumsRequired = 1; a0.contract.albumsDelivered = 1; a0.contract.overdueNotified = false;
  const unitRes = A.createUnitAction(d, { name: '合约测试限定组', memberIds: [a0.id, a1.id], weeks: 26 });
  const unitId = (unitRes as any).unitId ?? (d.units ?? [])[(d.units ?? []).length - 1]?.id;
  const projectsBefore = d.projects.length;
  const uBlk = A.recordUnitSingleAction(d, unitId, '被拦合作曲');
  check('B8-1 限定组合含「专辑已交齐但年限未到」成员：录制限定单曲被拒，提示成员名字与合约原因，不新增企划/不扣费',
    unitRes.ok && !!unitId && uBlk.ok === false && (uBlk.error ?? '').includes(a0.name) && (uBlk.error ?? '').includes('合约专辑承诺已完成') && d.projects.length === projectsBefore,
    { unitOk: unitRes.ok, unitErr: unitRes.error, err: uBlk.error, before: projectsBefore, after: d.projects.length });

  // 恢复 a0 承诺进度 → 可录
  a0.contract.albumsDelivered = 0;
  const uOk = A.recordUnitSingleAction(d, unitId, '正常合作曲');
  const unitNow = (d.units ?? []).find((u) => u.id === unitId);
  check('B8-2 成员合约恢复正常后可正常录制限定单曲（新增已完成单曲企划并记入组合 singles）',
    uOk.ok === true && d.projects.length === projectsBefore + 1 && (unitNow?.singles.length ?? 0) === 1,
    { ok: uOk.ok, err: uOk.error, delta: d.projects.length - projectsBefore, singles: unitNow?.singles.length });

  // 经纪约成员：无唱片发行权 → 拦截
  a1.contract.type = 'management'; a1.contract.albumsRequired = 0; a1.contract.albumsDelivered = 0;
  const uMgmt = A.recordUnitSingleAction(d, unitId, '经纪约成员合作曲');
  a1.contract.type = 'full360';
  check('B8-3 限定组合含经纪约成员：录制限定单曲被拒（经纪约无唱片发行权）',
    uMgmt.ok === false && (uMgmt.error ?? '').includes(a1.name) && (uMgmt.error ?? '').includes('经纪约'), uMgmt.error);

  // 隐退巡演期间续约被拒（防止借隐退离队/续约重置）
  a2.contract.albumsRequired = 1; a2.contract.albumsDelivered = 1; a2.contract.endAbsWeek = d.date.absWeek + 100;
  const fare = A.startTourAction(d, { ...defaultTourParams(d, a2, 'club'), purpose: 'farewell' });
  const renewDuringFare = fare.ok ? A.renewArtistAction(d, a2.id, 'accept') : { ok: true as const, error: 'farewell not started' };
  check('B8-4 正在举行隐退 Farewell 巡演的艺人不能续约（防止续约后借隐退离队绕开新专辑承诺）',
    fare.ok === true && renewDuringFare.ok === false && (renewDuringFare.error ?? '').includes('隐退'), { fare: fare.ok, fareErr: fare.error, renewErr: renewDuringFare.error });
}

/* ============================== B9. executeEraPlans（r51 二次审计） ============================== */
{
  const d = newSandbox(5290, 1993, '回归企划');
  d.automation.eraAutoMode = true;
  const s = signNext(d, { type: 'full360', albums: 6, years: 8 });
  const artist = s.artist;
  const rec = recordStudioAlbum(d, artist.id, '回归企划测试专辑');
  const p = rec.project!;
  check('B9-0 准备：完成一张 8 首原创专辑（未发行）', rec.ok && p.tracks.length >= 8 && !p.releaseId, { ok: rec.ok, err: rec.error, n: p.tracks?.length });

  // 1) 已定档未上线：专辑日与后续单曲都顺延
  const sched = A.releaseAlbumAction(d, p.id, { formats: defaultFormats(d, 'album', d.date.year), campaignAuto: true });
  const albRel = d.releases.find((x) => x.id === sched.releaseId)!;
  const week = d.date.absWeek;
  const plan1: EraPlan = {
    albumTargetAbsWeek: week, albumDone: false,
    singles: [{ id: 'es_sched', trackId: p.tracks[1].id, targetAbsWeek: week, salesPlan: 'wide', limited: false }],
    specials: [], tourPlan: null,
  };
  A.updateEraPlanAction(d, p.id, plan1);
  executeEraPlans(d, stateRng(d));
  check('B9-1 专辑已定档未上线：专辑发行日顺延一周（等待正式上线），后续单曲排期也顺延一周且不创建单曲发行',
    sched.ok && albRel.launched === false && p.releaseId === albRel.id
    && plan1.albumDone === false && plan1.albumTargetAbsWeek === week + 1 && (plan1.albumNote ?? '').includes('专辑已定档，等待正式上线')
    && plan1.singles[0].done !== true && plan1.singles[0].cancelled !== true && plan1.singles[0].targetAbsWeek === week + 1 && (plan1.singles[0].resultNote ?? '').includes('专辑已定档但尚未上线')
    && !p.tracks[1].singleReleaseId && !d.releases.some((r) => r.kind === 'single' && r.projectId === p.id),
    { albumDone: plan1.albumDone, albumTarget: plan1.albumTargetAbsWeek, note: plan1.albumNote, sp: plan1.singles[0], err: sched.error });

  // 2) 已打单 / 旧作新收 / 历史仅有 release 记录的曲目：排期取消
  const tA = p.tracks[2], tB = p.tracks[3], tC = p.tracks[4];
  tA.singleReleaseId = 'rl_dummy_single';
  tB.fromReleaseId = 'rl_old_from';
  const legacyRel = testRel({ id: 'rl_era_legacy_single', kind: 'single', launched: true, projectId: p.id, trackIds: [tC.id], releaseAbsWeek: week, weeksSinceRelease: 0 });
  d.releases.push(legacyRel);
  const plan2: EraPlan = {
    albumTargetAbsWeek: week, albumDone: false,
    singles: [
      { id: 'es_a', trackId: tA.id, targetAbsWeek: week, salesPlan: 'wide', limited: false },
      { id: 'es_b', trackId: tB.id, targetAbsWeek: week, salesPlan: 'wide', limited: false },
      { id: 'es_c', trackId: tC.id, targetAbsWeek: week, salesPlan: 'wide', limited: false },
    ],
    specials: [], tourPlan: null,
  };
  A.updateEraPlanAction(d, p.id, plan2);
  executeEraPlans(d, stateRng(d));
  check('B9-2 已打单曲（singleReleaseId）/ 旧作新收（fromReleaseId）/ 历史仅有同企划 release 记录：回归排期全部取消并标注，不新建单曲',
    plan2.singles.every((sp) => sp.cancelled === true && sp.done !== true && (sp.resultNote ?? '').includes('已经发行过单曲'))
    && d.releases.filter((r) => r.kind === 'single' && r.projectId === p.id).length === 1, // 仅刚才塞入的历史合成单曲
    plan2.singles.map((sp) => `${sp.id}:${sp.cancelled}:${sp.resultNote}`));
  delete tA.singleReleaseId; delete tB.fromReleaseId;
  d.releases = d.releases.filter((r) => r.id !== legacyRel.id);

  // 3) 现场专辑：不自动发专辑、单曲排期永久取消
  const liveProj = cloneProject(p, { id: 'pr_era_live', title: '现场专辑回归测试', variant: 'live', type: 'album', collection: false, releaseId: undefined });
  liveProj.eraPlan = {
    albumTargetAbsWeek: week, albumDone: false,
    singles: [{ id: 'es_live', trackId: liveProj.tracks[0].id, targetAbsWeek: week, salesPlan: 'wide', limited: false }],
    specials: [], tourPlan: null,
  };
  d.projects.push(liveProj);
  const relCountBeforeLive = d.releases.length;
  executeEraPlans(d, stateRng(d));
  check('B9-3 现场专辑：回归企划不自动发行专辑（albumDone=true、标注不走自动发行），单曲排期永久取消（不可拆单曲）',
    liveProj.eraPlan!.albumDone === true && (liveProj.eraPlan!.albumNote ?? '').includes('现场专辑不走回归企划自动发行')
    && liveProj.eraPlan!.singles[0].cancelled === true && (liveProj.eraPlan!.singles[0].resultNote ?? '').includes('现场专辑不可拆单曲')
    && d.releases.length === relCountBeforeLive && !liveProj.releaseId,
    { albumDone: liveProj.eraPlan!.albumDone, albumNote: liveProj.eraPlan!.albumNote, sp: liveProj.eraPlan!.singles[0], relDelta: d.releases.length - relCountBeforeLive });

  // 4) 专辑记录缺失：取消排期
  const missProj = cloneProject(p, { id: 'pr_era_missing', title: '记录缺失专辑', type: 'album', collection: false, releaseId: 'rl_does_not_exist' });
  missProj.eraPlan = { albumTargetAbsWeek: week, albumDone: false, singles: [], specials: [], tourPlan: null };
  d.projects.push(missProj);
  executeEraPlans(d, stateRng(d));
  check('B9-4 企划 releaseId 指向不存在的发行记录：回归企划取消排期（albumDone=true，标注发行记录缺失）',
    missProj.eraPlan!.albumDone === true && (missProj.eraPlan!.albumNote ?? '').includes('专辑发行记录缺失'), { albumDone: missProj.eraPlan!.albumDone, note: missProj.eraPlan!.albumNote });

  // 5) 专辑正式上线后：到周自动发后续单曲（promo）
  albRel.launched = true; albRel.releaseAbsWeek = week; albRel.weeksSinceRelease = 0; p.status = 'released';
  const tPromo = p.tracks[5];
  const plan3: EraPlan = {
    albumTargetAbsWeek: week, albumDone: false,
    singles: [{ id: 'es_promo', trackId: tPromo.id, targetAbsWeek: week, salesPlan: 'wide', limited: false }],
    specials: [], tourPlan: null,
  };
  A.updateEraPlanAction(d, p.id, plan3);
  executeEraPlans(d, stateRng(d));
  const promoSingles = d.releases.filter((r) => r.kind === 'single' && r.projectId === p.id);
  const newPromo = promoSingles.find((r) => r.trackIds[0] === tPromo.id);
  check('B9-5 专辑已正式上线：回归企划标记专辑已发行，到周自动创建「后续单曲」发行（singleRole=promo，曲目占位，排期 done）',
    plan3.albumDone === true && (plan3.albumNote ?? '').includes('专辑已发行')
    && plan3.singles[0].done === true && (plan3.singles[0].resultNote ?? '').includes('后续单曲')
    && !!newPromo && newPromo.singleRole === 'promo' && newPromo.launched === false && tPromo.singleReleaseId === newPromo.id && isTrackSingled(d, p, tPromo),
    { albumDone: plan3.albumDone, note: plan3.albumNote, sp: plan3.singles[0], promoId: newPromo?.id, role: newPromo?.singleRole, err: plan3.singles[0].resultNote });
}

/* ============================== B10. japanWorkPool 口径 ============================== */
{
  const d = newSandbox(5300, 2000, '日本作品池');
  const s = signNext(d, { type: 'full360' });
  const artist = s.artist;
  if (artist) { artist.contract.albumsRequired = 20; artist.contract.albumsDelivered = 0; artist.contract.endAbsWeek = d.date.absWeek + 52 * 20; }
  check('B10-0a 准备：签下测试艺人', s.res.ok && !!artist, s.res.error);
  const rec = artist ? recordStudioAlbum(d, artist.id, '日本连发测试专辑') : { ok: false, error: 'no artist', project: undefined };
  const base = rec.project!;
  check('B10-0 准备：完成一张 8 首原创专辑（未定档）', rec.ok && base.tracks.length >= 8 && !base.releaseId, { ok: rec.ok, err: rec.error, n: base.tracks?.length });

  const of = (pid: string) => japanWorkPool(d, artist.id).filter((o) => o.projectId === pid);

  // 1) 未定档：待发行专辑 + 全部未打单曲目的先行单曲
  const pool1 = of(base.id);
  check('B10-1 未定档完成专辑：含「待发行专辑」+ 每首未打单曲目的「先行单曲」',
    pool1.some((o) => o.kind === 'album' && o.source === '待发行专辑' && o.title === base.title)
    && pool1.filter((o) => o.kind === 'single' && o.source === '先行单曲').length === base.tracks.length,
    pool1.map((o) => `${o.kind}:${o.source}:${o.title}`).slice(0, 4));

  // 2) 已打单/旧作新收/历史 release-only 剔除
  const legacyRel = testRel({ id: 'rl_jp_legacy', kind: 'single', launched: true, projectId: base.id, trackIds: [base.tracks[0].id], releaseAbsWeek: d.date.absWeek, weeksSinceRelease: 0 });
  d.releases.push(legacyRel);
  base.tracks[1].singleReleaseId = 'rl_jp_dummy';
  base.tracks[2].fromReleaseId = 'rl_jp_from';
  const pool2 = of(base.id);
  const excludedIds = new Set([base.tracks[0].id, base.tracks[1].id, base.tracks[2].id]);
  check('B10-2 已打单（含历史仅有 release 记录）/ 旧作新收曲目：从先行/后续单曲池剔除',
    pool2.filter((o) => o.kind === 'single').length === base.tracks.length - 3 && !pool2.some((o) => o.kind === 'single' && excludedIds.has(o.trackId!)),
    { singles: pool2.filter((o) => o.kind === 'single').length, expect: base.tracks.length - 3 });
  d.releases = d.releases.filter((r) => r.id !== legacyRel.id);
  delete base.tracks[1].singleReleaseId; delete base.tracks[2].fromReleaseId;

  // 3) 先行曲满 3 首：保留待发行专辑、不再列先行单曲
  base.preSinglesReleased = 3;
  const pool3 = of(base.id);
  check('B10-3 先行曲已满 3 首：不再列先行单曲，但仍列「待发行专辑」',
    pool3.some((o) => o.kind === 'album') && pool3.filter((o) => o.kind === 'single').length === 0, pool3.map((o) => o.kind));
  base.preSinglesReleased = 0;

  // 4) 已定档未上线：不列专辑、不列先行/后续单曲
  const schedProj = cloneProject(base, { releaseId: 'rl_jp_sched' });
  const schedRel = testRel({ id: 'rl_jp_sched', kind: 'album', launched: false, projectId: schedProj.id, trackIds: schedProj.tracks.map((t) => t.id), releaseAbsWeek: d.date.absWeek });
  d.projects.push(schedProj); d.releases.push(schedRel);
  const pool4 = of(schedProj.id);
  check('B10-4 专辑已定档未上线：作品池不列该专辑、也不列任何先行/后续单曲（等待正式上线）',
    pool4.length === 0, pool4.map((o) => `${o.kind}:${o.source}`));

  // 5) 已上线专辑：未打单曲目作为「后续单曲」，不再列专辑本身
  const outProj = cloneProject(base, { releaseId: 'rl_jp_out', status: 'released' });
  const outRel = testRel({ id: 'rl_jp_out', kind: 'album', launched: true, projectId: outProj.id, trackIds: outProj.tracks.map((t) => t.id), releaseAbsWeek: d.date.absWeek, weeksSinceRelease: 0 });
  d.projects.push(outProj); d.releases.push(outRel);
  outProj.tracks[0].singleReleaseId = 'rl_jp_out_pre';
  const pool5 = of(outProj.id);
  check('B10-5 已上线专辑：未打单曲目列为「后续单曲」（已打单曲目剔除），不再把专辑本身列为待发行',
    !pool5.some((o) => o.kind === 'album')
    && pool5.filter((o) => o.kind === 'single' && o.source === '后续单曲').length === outProj.tracks.length - 1
    && !pool5.some((o) => o.trackId === outProj.tracks[0].id),
    { n: pool5.filter((o) => o.kind === 'single').length, expect: outProj.tracks.length - 1, sources: [...new Set(pool5.map((o) => o.source))] });

  // 6) 现场专辑：列为「待发行现场专辑」，永不拆单曲
  const liveProj = cloneProject(base, { variant: 'live', type: 'album' });
  d.projects.push(liveProj);
  const pool6 = of(liveProj.id);
  check('B10-6 现场专辑（未定档）：列为「待发行现场专辑」，不提供任何先行/后续单曲',
    pool6.length === 1 && pool6[0].kind === 'live' && pool6[0].source === '待发行现场专辑' && pool6.every((o) => o.kind !== 'single'),
    pool6.map((o) => `${o.kind}:${o.source}`));

  // 7) 单曲企划已有同企划 release 记录但缺 singleReleaseId：不再列为待发行单曲
  const singleProj = cloneProject(base, { type: 'single', title: '日本待发单曲', tracks: [{ ...base.tracks[0], id: 'tk_jp_single_legacy', singleReleaseId: undefined, fromReleaseId: undefined }] });
  d.projects.push(singleProj);
  const spBefore = of(singleProj.id);
  const legacySingleRel = testRel({ id: 'rl_jp_single_legacy', kind: 'single', launched: true, projectId: singleProj.id, trackIds: ['tk_jp_single_legacy'], releaseAbsWeek: d.date.absWeek, weeksSinceRelease: 0 });
  d.releases.push(legacySingleRel);
  const spAfter = of(singleProj.id);
  check('B10-7 单曲企划：未打单时列为「待发行单曲」；历史存档缺 singleReleaseId 但有同企划 release 记录时不重复列出',
    spBefore.length === 1 && spBefore[0].kind === 'single' && spBefore[0].source === '待发行单曲' && spAfter.length === 0,
    { before: spBefore.map((o) => o.source), after: spAfter.length });
}

/* ============================== B11. applyMarketPlay 失败回滚 + B12. albumPromoProject ============================== */
{
  const d = newSandbox(5310, 2000, '市场打法回滚');
  const s = signNext(d, { type: 'full360' });
  const artist = s.artist;
  if (artist) { artist.contract.albumsRequired = 20; artist.contract.albumsDelivered = 0; artist.contract.endAbsWeek = d.date.absWeek + 52 * 20; }
  const rec = recordStudioAlbum(d, artist.id, '打法回滚测试专辑');
  const p = rec.project!;
  const sched = A.releaseAlbumAction(d, p.id, { formats: defaultFormats(d, 'album', d.date.year), campaignAuto: true });
  const rel = d.releases.find((x) => x.id === sched.releaseId)!;
  // 直接模拟正式上线（不推进周，避免其他变量）
  rel.launched = true; rel.releaseAbsWeek = d.date.absWeek; rel.weeksSinceRelease = 0; rel.heat = 30; p.status = 'released';
  check('B11-0 准备：原创专辑已上线且存在未打单曲目（global_album_cut 状态可用）',
    rec.ok && sched.ok && marketPlayStatus(d, rel, MARKET_PLAY_MAP['global_album_cut']).ok === true && unsingledTracks(d, p).length >= 1,
    { rec: rec.ok, recErr: rec.error, sched: sched.ok, status: marketPlayStatus(d, rel, MARKET_PLAY_MAP['global_album_cut']).reason });

  // 11-1) 状态不满足（无对手可对撞）：直接拒绝，不扣费、不写 used/冷却/历史
  d.rivals.activeSingles = []; d.rivals.activeAlbums = [];
  const stM = ensureMarketPlays(d);
  const snapM = () => ({ cash: d.label.cash, totalCosts: d.label.totalCosts, relCost: rel.totalCost, used: Object.keys(stM.used).sort().join(','), cds: JSON.stringify(stM.cooldowns), hist: stM.history.length, news: d.news.length, rels: d.releases.length });
  const m0 = snapM();
  const noOpp = applyMarketPlay(d, rel.id, 'global_head_to_head');
  const m1 = snapM();
  check('B11-1 无对手作品时启动「档期正面对撞」被拒（状态校验不通过）：不扣费、不占用次数/冷却/历史/新闻',
    noOpp.ok === false && (noOpp.error ?? '').includes('对撞') && JSON.stringify(m1) === JSON.stringify(m0), { err: noOpp.error, diff: { m0, m1 } });

  // 11-2) 执行中失败（状态校验通过，但 createSingleRelease 在执行阶段失败）：完整回滚预扣费用/used/冷却，不写历史/新闻
  const defCut = MARKET_PLAY_MAP['global_album_cut'];
  const st0Before = marketPlayStatus(d, rel, defCut);
  const m2 = snapM();
  artist.contract.type = 'management'; // 导致执行阶段 createSingleRelease 返回「经纪约艺人没有唱片发行权」（状态校验未拦）
  const stDuring = marketPlayStatus(d, rel, defCut);
  const failCut = applyMarketPlay(d, rel.id, 'global_album_cut');
  artist.contract.type = 'full360';
  const m3 = snapM();
  check('B11-2 执行阶段失败（全局追加单曲遇到经纪约）：完整回滚现金/成本/作品成本/used/冷却，不写历史/新闻，不新增单曲发行',
    st0Before.ok && stDuring.ok && failCut.ok === false && /经纪约|追加单曲失败/.test(failCut.error ?? '')
    && JSON.stringify(m3) === JSON.stringify(m2) && stM.used[`${rel.id}:global_album_cut#1`] === undefined
    && stM.cooldowns['global_album_cut'] === undefined && stM.history.length === m2.hist,
    { before: st0Before.ok, during: stDuring.ok, err: failCut.error, m2, m3, cds: stM.cooldowns });

  // 11-3) 恢复正常后同一打法成功：正常扣费、写 used/冷却/历史、生成待发行单曲
  const cashBeforeOk = d.label.cash;
  const costOk = marketPlayStatus(d, rel, defCut).cost;
  const okCut = applyMarketPlay(d, rel.id, 'global_album_cut');
  const newSingles = d.releases.filter((r) => r.kind === 'single' && r.projectId === p.id);
  check('B11-3 恢复正常后「专辑后追加单曲」成功：扣费精确、写 used/冷却/历史、生成 1 张待发行单曲并标记曲目占位',
    okCut.ok && Math.abs((cashBeforeOk - d.label.cash) - costOk) < 0.01 && !!stM.used[`${rel.id}:global_album_cut#1`]
    && stM.cooldowns['global_album_cut'] === d.date.absWeek + defCut.cooldownWeeks && stM.history.length === m2.hist + 1
    && newSingles.length === 1 && newSingles[0].launched === false && isTrackSingled(d, p, p.tracks.find((t) => t.id === newSingles[0].trackIds[0])!),
    { ok: okCut.ok, err: okCut.error, costOk, diff: cashBeforeOk - d.label.cash, used: !!stM.used[`${rel.id}:global_album_cut#1`], cd: stM.cooldowns['global_album_cut'], histDelta: stM.history.length - m2.hist, newSingles: newSingles.length });

  // 12) albumPromoProject 口径
  const liveProj = cloneProject(p, { variant: 'live', releaseId: 'rl_promo_live' });
  d.projects.push(liveProj);
  const checks: [string, any, boolean][] = [
    ['原创已上线专辑', rel, true],
    ['发行未上线', { ...rel, launched: false }, false],
    ['特别版本 editionType', { ...rel, editionType: 'deluxe' }, false],
    ['精选集 compilation', { ...rel, compilation: { kind: 'greatest' } }, false],
    ['DVD 影像', { ...rel, category: 'dvd' }, false],
    ['单曲 kind=single', { ...rel, kind: 'single' }, false],
    ['现场专辑', { ...rel, id: 'rl_promo_live', projectId: liveProj.id, title: 'Live' }, false],
    ['错配作品（project.releaseId 不同）', { ...rel, id: 'rl_other_not_bound' }, false],
    ['缺失/空值', null, false],
  ];
  const bad = checks.filter(([, r, want]) => (!!albumPromoProject(d, r) === want ? false : true)).map(([label, r, want]) => ({ label, want, got: !!albumPromoProject(d, r) }));
  // EP 原始企划正式上线同样可打后续单曲
  const prevType = p.type, prevRelId = p.releaseId;
  p.type = 'ep'; p.releaseId = 'rl_ep_ok';
  const epOk = albumPromoProject(d, { ...rel, id: 'rl_ep_ok', kind: 'album' } as any)?.id === p.id;
  p.type = prevType; p.releaseId = prevRelId;
  check('B12 albumPromoProject：仅原始专辑/EP 正式上线且与企划 releaseId 绑定才返回企划；未上线/特别版本/精选/DVD/单曲/现场/错配/空值均排除',
    bad.length === 0 && epOk && albumPromoProject(d, rel)?.id === p.id,
    { bad, epOk });
  void s;
}

console.log(fails === 0 ? '\nR52 ALL PASS' : `\nR52 FAILS: ${fails}`);
process.exit(fails ? 1 : 0);
