/* r57 回归：
 * 1) 多企划排队（同一艺人多个录制企划按创建顺序逐个录制：队首计周成本、排队不计费、自动接续、取消/队列上限/开放式延后）
 * 2) MV 不重复拍（先行单曲 / 专辑预拍 / 后续单曲跨作品去重）
 * 3) 银行贷款（授信 / 利率 / 试算 / 借款 / 周供入账 / 提前还清 / 难度不缩放 / 旧存档兼容）
 * 4) 发行方案预设（沿用上次发行方案 + 年代过滤）
 * 5) 营销活动目标（均衡 / 冲销量 / 涨知名度；不支持目标的活动不受影响）
 * 6) 物价修正（电台推广周成本、康复疗程）
 * 7) 离队不丢版权（全约 / 唱片约离队后母带与版权仍归公司：继续产生收入、可出售曲库、可再版 / 混音 / 返工；经纪约 / 发行授权约不可）
 * 8) 特别版本并入原版（豪华版销量 / 流媒体 / 榜单 / 认证计入原版、不单独上榜、地区榜同步合并） */
import { newGame, advanceWeek } from '../src/game/sim';
import {
  createProjectAction, releaseSingleAction, releaseAlbumAction, cancelProjectAction, finishProjectAction,
  createAlbumCollectionAction, addReleasedSingleToAlbumAction, addRecordedSongToAlbumAction, buyoutArtistAction,
  takeLoanAction, repayLoanAction, applyStuntAction, releaseEditionAction, reworkSingleAction,
} from '../src/game/actions';
import { RECORDING_QUEUE_MAX, projectQueueInfo, recordingQueueOf, projectWeeklyBill } from '../src/game/projects';
import { lastReleasePlanPreset, canCreateGreatestHits, labelOwnsMasters, findArtistById } from '../src/game/releases';
import { officialMvBlockerForTrack, shootTrackMv, releaseRemixAlbum } from '../src/game/releaseextras';
import { loanCreditLimit, loanApr, loanMinAmount, quoteLoan, LOAN_TERMS } from '../src/game/loans';
import { applyStunt, stuntSupportsGoal } from '../src/game/stunts';
import { channelCost } from '../src/game/eras';
import { TREATMENT_MAP } from '../src/game/conditions';
import { canSellCatalog, catalogValue } from '../src/game/extras';
import { forecastCashFlow } from '../src/game/forecast';
import { MV_STYLES } from '../src/game/mvdata';
import { weekLineFromReport } from '../src/game/finreport';
import { makeRng } from '../src/game/rng';
import type { Artist, GameState } from '../src/game/types';

let fails = 0; let oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => {
  if (cond) oks++; else fails++;
  console.log(`${cond ? 'OK ' : 'FAIL'} ${name}${cond || extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`);
};
const near = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) < eps;
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const mkRng = (seed: number) => { let x = seed >>> 0 || 1; return () => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return x / 4294967296; }; };
void mkRng;

function baseWorld(seed: number, startYear = 2000, difficulty: 'sandbox' | 'normal' | 'hard' | 'easy' = 'sandbox') {
  return newGame({ companyName: 'r57', color: '#333333', logo: 0, startYear, difficulty, seed });
}
function addArtist(d: GameState, patch: Partial<Artist> = {}, id = 'a_r57'): Artist {
  const a = clone(d.scoutPool[0].artist);
  a.id = id; a.name = '测试歌手_' + id; a.traits = []; a.conditions = []; a.energy = 90; a.stress = 10; a.happiness = 60; a.fatigue = 0; a.creativity = 60;
  a.fame = 60; a.fans = 1_200_000; a.diehardFans = 240_000; a.publicRep = 60; a.fandomRep = 60; a.buzz = 20; a.policy = 'manual'; a.assignment = 'rest'; a.agentId = null; a.autoProduce = false;
  a.tourId = null; a.booking = null; a.promoCycle = null; a.training = null; a.rehab = null; a.reinvention = null; a.mediaPenaltyWeeks = 0;
  a.prefs = { ...(a.prefs ?? {}), artistic: 50, mediaShy: 40 } as any;
  a.contract = { ...a.contract, type: 'full360', startYear: d.date.year, endAbsWeek: d.date.absWeek + 52 * 6, advance: 0, royalty: 0.15, publishingShare: 0.5, bookingShare: 0.25, recouped: 0, albumsRequired: 0, albumsDelivered: 0, albumDeliveryReleaseIds: [] } as any;
  Object.assign(a, patch);
  d.artists.push(a);
  return d.artists[d.artists.length - 1];
}
function createSingle(d: GameState, artistId: string, extra: Partial<Parameters<typeof createProjectAction>[1]> = {}) {
  return createProjectAction(d, {
    artistId, type: 'single', genre: d.artists.find((x) => x.id === artistId)?.genre ?? 'pop', theme: d.artists.find((x) => x.id === artistId)?.prefs?.themes?.[0] ?? '爱情',
    producerId: d.producers[0].id, studioTier: 1, ghostWriter: false, approach: 'standard', trackCount: 1, explicitPlan: 'clean', autoRelease: false, ...extra,
  } as any);
}
function finishSingleProject(d: GameState, artistId: string) {
  const res = createSingle(d, artistId);
  if (!res.ok || !res.projectId) throw new Error('createProject failed: ' + res.error);
  for (let i = 0; i < 8; i++) { if (d.projects.find((p) => p.id === res.projectId)?.status !== 'recording') break; advanceWeek(d); }
  return d.projects.find((p) => p.id === res.projectId)!;
}
function launchSingle(d: GameState, artistId: string, cfg: any = {}) {
  const proj = finishSingleProject(d, artistId);
  const rs = releaseSingleAction(d, proj.id, proj.tracks[0].id, { salesPlan: 'wide', streaming: true, formats: ['cdsingle', 'digitalSingle'], campaignAuto: false, ...cfg } as any);
  if (!rs.ok) throw new Error('releaseSingle failed: ' + rs.error);
  advanceWeek(d);
  return { proj, rel: d.releases.find((r) => r.id === rs.releaseId)! };
}

/* ============================== 1) 多企划排队 ============================== */
{
  const d = baseWorld(5701);
  d.label.cash = 50_000_000;
  const a = addArtist(d, { fame: 60 });
  const c1 = createSingle(d, a.id);
  const p1 = d.projects.find((p) => p.id === c1.projectId)!;
  const upfront1 = p1.totalCost;
  const cashAfter1 = d.label.cash;
  const c2 = createSingle(d, a.id);
  const p2 = d.projects.find((p) => p.id === c2.projectId)!;
  const upfront2 = p2.totalCost;
  const cashAfter2 = d.label.cash;
  check('同一艺人可同时排第二个录制企划（r56 前会被拦截）', c1.ok && c2.ok && !!p2, { c1: c1.error, c2: c2.error });
  check('第二个企划创建时照常支付前期制作费', d.label.cash < cashAfter1 - 1000 && p2.totalCost > 0 && Math.abs((cashAfter1 - cashAfter2) - p2.totalCost) < 1, { delta: Math.round(cashAfter1 - cashAfter2), cost: p2.totalCost });
  const q1 = projectQueueInfo(d, p1.id), q2 = projectQueueInfo(d, p2.id);
  check('队列顺序：第一个为队首（1/2），第二个排队（2/2，等待第一个）', q1.active && q1.position === 1 && q1.total === 2 && !q2.active && q2.position === 2 && q2.prevTitle === p1.title && recordingQueueOf(d, a.id).length === 2, { q1, q2 });
  check('排队中的企划在创建日志里注明排队位置与不产生周成本', p2.notes[0].text.includes('排队第 2 位') && p2.notes[0].text.includes('不产生周成本'), p2.notes[0].text.slice(-80));

  advanceWeek(d);
  check('推进 1 周：只有队首推进，排队企划进度仍为 0', p1.progress > 0 && p2.progress === 0 && p2.weeksLeft === p2.weeksTotal, { p1: p1.progress, p2: p2.progress });
  const p1Bill = Math.round(projectWeeklyBill(p1));
  check('周成本只记在队首：队首 totalCost 增加约一周成本、排队企划 totalCost 不变', Math.abs((p1.totalCost - upfront1) - p1Bill) <= 2 && Math.abs(p2.totalCost - upfront2) < 1, { p1Delta: p1.totalCost - upfront1, bill: p1Bill, p2Cost: p2.totalCost, upfront2 });

  // 预测：排队企划不应增加未来 8 周现金流出
  {
    const a2 = addArtist(d, { fame: 50, fans: 900_000, diehardFans: 150_000, policy: 'manual' }, 'a_fc');
    const q = baseWorld(5711); q.label.cash = 50_000_000; const b = addArtist(q, { fame: 50, fans: 900_000, diehardFans: 150_000, policy: 'manual' }, 'a_fc');
    createSingle(q, b.id);
    const out1 = forecastCashFlow(q, 8).rows[0].outflow;
    createSingle(q, b.id);
    const out2 = forecastCashFlow(q, 8).rows[0].outflow;
    check('现金预测只计算每位艺人队首企划的周成本（排队的第二个不增加流出）', Math.abs(out2 - out1) < 1, { out1, out2 });
    void a2; void d;
  }

  let startupBeforeFirstDone = -1;
  let p2Started = false;
  for (let w = 0; w < 12; w++) {
    const firstDoneBefore = p1.status !== 'recording';
    const p2Before = p2.progress;
    advanceWeek(d);
    if (!firstDoneBefore && p2.progress > p2Before) startupBeforeFirstDone = w;
    if (p1.status !== 'recording' && p2.progress > 0) p2Started = true;
    if (p2.status !== 'recording') break;
  }
  check('队首完成后自动接上排队企划并录完（期间不会提前开录）', startupBeforeFirstDone === -1 && p2Started && p1.status !== 'recording' && p2.status === 'finished', { p1: p1.status, p2: p2.status, p2Progress: p2.progress, startupBeforeFirstDone });

  // 取消排队中的企划
  const c3 = createSingle(d, a.id); const p3 = d.projects.find((p) => p.id === c3.projectId)!;
  const c4 = createSingle(d, a.id); const p4 = d.projects.find((p) => p.id === c4.projectId)!;
  const cc = cancelProjectAction(d, p4.id);
  check('可取消排队中的企划：标为已取消、队列只剩队首', cc.ok && p4.status === 'abandoned' && projectQueueInfo(d, p3.id).total === 1 && projectQueueInfo(d, p3.id).active, { ok: cc.ok, err: cc.error, total: projectQueueInfo(d, p3.id).total });

  // 开放式录制企划排在队尾：创建时不预录首曲，且不能越过队首「完成录制」
  const c5 = createProjectAction(d, { artistId: a.id, type: 'album', openEnded: true, genre: a.genre, theme: a.prefs?.themes?.[0] ?? '爱情', producerId: d.producers[0].id, studioTier: 1, ghostWriter: false, approach: 'standard', explicitPlan: 'clean', autoRelease: false } as any);
  const p5 = d.projects.find((p) => p.id === c5.projectId)!;
  const f5 = finishProjectAction(d, p5.id);
  check('排队中的开放式企划：创建时不预录首曲、不能提前点「完成录制」', c5.ok && p5.tracks.length === 0 && projectQueueInfo(d, p5.id).position === 2 && !f5.ok, { tracks: p5.tracks.length, pos: projectQueueInfo(d, p5.id).position, finish: f5.error });

  // 队列上限
  const d2 = baseWorld(5702); d2.label.cash = 80_000_000;
  const a2 = addArtist(d2, { fame: 40 });
  let created = 0, lastErr = '';
  for (let i = 0; i < RECORDING_QUEUE_MAX + 1; i++) {
    const r = createSingle(d2, a2.id);
    if (r.ok) created++; else lastErr = r.error ?? '';
  }
  check(`同艺人录制队列上限 ${RECORDING_QUEUE_MAX} 个，超出时给出明确提示`, created === RECORDING_QUEUE_MAX && lastErr.includes('录制队列已满'), { created, lastErr });
}

/* ============================== 2) MV 不重复拍 ============================== */
{
  const d = baseWorld(5720, 2012);
  d.label.cash = 50_000_000;
  const a = addArtist(d, { fame: 70, fans: 2_000_000, diehardFans: 400_000 });
  // 场景 A：先行单曲预拍 MV → 专辑向导对同一首歌不再重复收费
  const projA = finishSingleProject(d, a.id);
  const trackA = projA.tracks[0];
  const relBefore = d.label.cash;
  const rsA = releaseSingleAction(d, projA.id, trackA.id, { salesPlan: 'wide', streaming: true, formats: ['digitalSingle'], campaignAuto: false, overseasRegions: ['uk'], plannedMvs: [{ trackId: trackA.id, tier: 1, style: MV_STYLES[0] }] } as any);
  const singleA = d.releases.find((r) => r.id === rsA.releaseId)!;
  const mvTier1Cost = Math.round(1500 * 1); // 仅用于提示不为 0；实际费用与档位有关
  void mvTier1Cost;
  check('单曲发行方案可预拍官方 MV（已付费、待上线）', rsA.ok && !!singleA.plannedMvs?.length && d.label.cash < relBefore, { ok: rsA.ok, planned: singleA.plannedMvs?.length });
  advanceWeek(d);
  check('单曲上线当周预拍 MV 写入 mvList', singleA.launched && (singleA.mvList ?? []).filter((m) => !m.isLyric).length === 1, { launched: singleA.launched, mvs: singleA.mvList?.length });
  const col = createAlbumCollectionAction(d, { artistId: a.id, type: 'ep', title: 'MV 合集测试专辑' });
  const albProjA = d.projects.find((p) => p.id === col.projectId)!;
  addReleasedSingleToAlbumAction(d, singleA.id, albProjA.id);
  const albTrackA = albProjA.tracks[0];
  const blockA = officialMvBlockerForTrack(d, albProjA.id, albTrackA);
  check('跨作品识别：旧作新收进专辑的曲目能识别到原单曲已拍官方 MV（含旧作新收场景）', !!blockA && (albTrackA.fromReleaseId ? blockA.releaseId === singleA.id : true), blockA);
  const cashBeforeAlb = d.label.cash;
  const ra = releaseAlbumAction(d, albProjA.id, { formats: ['digitalAlbum'], streaming: true, campaignAuto: false, overseasRegions: ['uk'], plannedMvs: [{ trackId: albTrackA.id, tier: 1, style: MV_STYLES[0] }] } as any);
  const albRelA = d.releases.find((r) => r.id === ra.releaseId)!;
  if (!ra.ok) console.log('DBG ra error', ra.error, 'proj', albProjA.status, albProjA.tracks.length, albProjA.type);
  check('专辑发行方案对已有 MV 的曲目不再重复预拍收费（费用为 0、plannedMvs 为空）', ra.ok && !!albRelA && !(albRelA.plannedMvs?.length) && near(d.label.cash, cashBeforeAlb, 1), { ok: ra.ok, err: ra.error, planned: albRelA?.plannedMvs?.length, spent: cashBeforeAlb - d.label.cash });
  advanceWeek(d);
  const shoot = shootTrackMv(d, makeRng(5721), albRelA.id, albTrackA.id, 1, MV_STYLES[0]);
  check('专辑上线后「补拍 / 拍摄 MV」也拒绝已拍过 MV 的曲目', (albRelA.mvList ?? []).length === 0 && !shoot.ok && (shoot.error ?? '').includes('已经') && (shoot.error ?? '').includes('MV'), { mvs: albRelA.mvList?.length, err: shoot.error });

  // 场景 B：专辑预拍 MV → 专辑上线后从该专辑选曲打后续单曲时不再重复拍
  const projB = finishSingleProject(d, a.id);
  const trackB = projB.tracks[0];
  const colB = createAlbumCollectionAction(d, { artistId: a.id, type: 'ep', title: 'MV 场景 B 专辑' });
  const albProjB = d.projects.find((p) => p.id === colB.projectId)!;
  addRecordedSongToAlbumAction(d, projB.id, albProjB.id);
  const albTrackB = albProjB.tracks[0];
  const runoffBefore = d.label.cash;
  const raB = releaseAlbumAction(d, albProjB.id, { formats: ['digitalAlbum'], streaming: true, campaignAuto: false, overseasRegions: [], plannedMvs: [{ trackId: albTrackB.id, tier: 2, style: MV_STYLES[0] }] } as any);
  const albRelB = d.releases.find((r) => r.id === raB.releaseId)!;
  check('专辑发行方案可正常预拍未拍过 MV 的曲目（收费且写入 plannedMvs）', raB.ok && !!albRelB && (albRelB.plannedMvs?.length === 1) && d.label.cash < runoffBefore - 1000, { ok: raB.ok, err: raB.error, planned: albRelB?.plannedMvs?.length, spent: Math.round(runoffBefore - d.label.cash) });
  advanceWeek(d);
  check('专辑上线当周预拍 MV 上线（mvList 1 支）', (albRelB.mvList ?? []).filter((m) => !m.isLyric).length === 1, albRelB.mvList?.length);
  const cashBeforeFollow = d.label.cash;
  const fs = releaseAlbumAction(d, albProjB.id, { formats: ['digitalAlbum'], campaignAuto: false } as any); // 不应重复整体发行
  void fs;
  const rsb = releaseSingleAction(d, albProjB.id, albTrackB.id, { salesPlan: 'wide', streaming: true, formats: ['digitalSingle'], campaignAuto: false, overseasRegions: [], plannedMvs: [{ trackId: albTrackB.id, tier: 1, style: MV_STYLES[0] }] } as any);
  const singleB = d.releases.find((r) => r.id === rsb.releaseId);
  check('从专辑选曲发后续单曲时，对已在专辑拍过 MV 的曲目不再重复预拍收费', rsb.ok && !!singleB && !(singleB.plannedMvs?.length) && near(d.label.cash, cashBeforeFollow, 1), { ok: rsb.ok, err: rsb.error, planned: singleB?.plannedMvs?.length, spent: cashBeforeFollow - d.label.cash });
  advanceWeek(d);
  check('后续单曲上线后不产生第二支官方 MV（album 仍只有 1 支）', (singleB?.mvList ?? []).length === 0 && (albRelB.mvList ?? []).filter((m) => !m.isLyric).length === 1, { singleMv: singleB?.mvList?.length, albumMv: albRelB.mvList?.length });
}

/* ============================== 3) 银行贷款 ============================== */
{
  const d = baseWorld(5730, 2020, 'sandbox');
  const limit = loanCreditLimit(d), apr = loanApr(d), minLoan = loanMinAmount(d);
  check('银行授信：额度 > 0、年利率在 3.5%–19% 之间、最低借款额合理', limit >= 50000 && apr >= 0.035 && apr <= 0.19 && minLoan > 0, { limit, apr, minLoan });
  const q = quoteLoan(d, 100000, 52);
  check('贷款试算：10 万 / 52 周（年利率约 4.5%）给出周供约 $1,950–2,050、总利息约 $2,100–3,200 与最后一期', q.ok && q.weeklyPayment >= 1900 && q.weeklyPayment <= 2100 && q.totalInterest > 2100 && q.totalInterest < 3200 && q.lastPayment > 0 && q.totalRepay === 100000 + q.totalInterest, { weekly: q.weeklyPayment, interest: q.totalInterest, last: q.lastPayment });
  check('非法期限 / 超授信 / 低于最低额均被拒绝', !quoteLoan(d, 100000, 30).ok && !quoteLoan(d, limit + 100000, 52).ok && !quoteLoan(d, Math.max(0, minLoan - 100), 52).ok && LOAN_TERMS.join(',') === '26,52,104', { badTerm: quoteLoan(d, 100000, 30).error, over: quoteLoan(d, limit + 100000, 52).error });
  const cashBefore = d.label.cash;
  const tl = takeLoanAction(d, 100000, 52);
  check('借入 10 万：现金到账 +100,000、记录贷款余额', tl.ok && near(d.label.cash, cashBefore + 100000, 1) && d.bankLoan?.outstanding === 100000 && d.bankLoan?.weeksLeft === 52 && d.bankLoan?.totalWeeks === 52, { ok: tl.ok, loan: d.bankLoan });
  check('同一时间只能有一笔未还清贷款（二次借款被拒）', !quoteLoan(d, 50000, 52).ok && !takeLoanAction(d, 50000, 26).ok, quoteLoan(d, 50000, 52).error);

  const loan0 = clone(d.bankLoan!);
  advanceWeek(d);
  const rep = d.finance.lastWeek!;
  const expInt = Math.round(loan0.outstanding * loan0.annualRate / 52);
  const expPrin = Math.min(loan0.outstanding, Math.max(1, loan0.weeklyPayment - expInt));
  check('每周自动扣款：利息与本金按等额本息拆分，计入财务简报', rep.loanPrincipal === expPrin && rep.interest === expInt && Math.abs((d.bankLoan?.outstanding ?? 0) - (100000 - expPrin)) < 0.01 && d.bankLoan?.weeksLeft === 51, { loanPrincipal: rep.loanPrincipal, interest: rep.interest, expPrin, expInt, left: d.bankLoan?.weeksLeft });
  const line = weekLineFromReport(rep);
  const costSum = line.manufacturing + line.royalties + line.promotion + line.production + line.salaries + line.rent + line.interest + line.otherCosts;
  check('详细财报成本分项之和与总成本对平（贷款本金计入其他费用、利息计入利息）', Math.abs(costSum - rep.costTotal) <= 2 && Math.abs(rep.cashEnd - (rep.cashStart + rep.revenueTotal - rep.costTotal)) < 0.6 && line.interest === expInt && line.otherCosts >= expPrin, { costSum, costTotal: rep.costTotal, cashEnd: rep.cashEnd, cashCalc: rep.cashStart + rep.revenueTotal - rep.costTotal, lineInterest: line.interest, lineOther: line.otherCosts });

  // 提前还清
  const dr = clone(d);
  const outstanding = dr.bankLoan!.outstanding;
  const cashR = dr.label.cash;
  const rp = repayLoanAction(dr);
  check('提前还清：支付剩余本金、免违约金、贷款清零', rp.ok && dr.bankLoan === null && near(dr.label.cash, cashR - Math.round(outstanding), 1), { ok: rp.ok, paid: rp.message, before: cashR, after: dr.label.cash, outstanding });

  // 还满全周期
  let paidPrincipal = rep.loanPrincipal ?? 0, paidInterest = rep.interest ?? 0, weeks = 1;
  for (let i = 0; i < 60 && d.bankLoan; i++) {
    advanceWeek(d);
    const r = d.finance.lastWeek!;
    paidPrincipal += r.loanPrincipal ?? 0;
    paidInterest += r.interest ?? 0;
    weeks++;
  }
  check('贷款按期还清：52 周内自动结清（周供向上取整可能提前 1 周）、累计本金 = 借款额、累计利息与试算一致', d.bankLoan === null && weeks <= 52 && paidPrincipal === 100000 && Math.abs(paidInterest - q.totalInterest) <= 2, { weeks, dLoan: d.bankLoan, paidPrincipal, paidInterest, quotedInterest: q.totalInterest });

  // 难度不缩放贷款还款（硬核成本 +8% 不应影响贷款）
  const dh = baseWorld(5731, 2020, 'hard');
  const qh = quoteLoan(dh, 50000, 52);
  const tlh = takeLoanAction(dh, 50000, 52);
  const aprH = dh.bankLoan!.annualRate, weeklyH = dh.bankLoan!.weeklyPayment;
  advanceWeek(dh);
  const repH = dh.finance.lastWeek!;
  const eIntH = Math.round(50000 * aprH / 52);
  const ePrinH = Math.min(50000, Math.max(1, weeklyH - eIntH));
  check('难度成本系数不缩放贷款还款（硬核模式本金 / 利息仍按合同金额）', tlh.ok && qh.ok && repH.loanPrincipal === ePrinH && repH.interest === eIntH, { loanPrincipal: repH.loanPrincipal, ePrinH, interest: repH.interest, eIntH });

  // 旧存档兼容：无 bankLoan 字段
  const dOld = baseWorld(5732, 2020, 'sandbox') as any; delete dOld.bankLoan;
  const to = takeLoanAction(dOld, 60000, 26);
  advanceWeek(dOld);
  check('旧存档（无 bankLoan 字段）可正常借款并推进还款', to.ok && !!dOld.bankLoan && dOld.bankLoan.weeksLeft === 25, { ok: to.ok, left: dOld.bankLoan?.weeksLeft });
}

/* ============================== 4) 发行方案预设（沿用上次） ============================== */
{
  const d = baseWorld(5740, 2012, 'sandbox');
  d.label.cash = 50_000_000;
  const a = addArtist(d, { fame: 70, fans: 2_000_000, diehardFans: 400_000 });
  check('尚无同类型作品时没有可沿用的发行方案', lastReleasePlanPreset(d, a.id, 'single', 2012) === null);
  const cfg = {
    formats: ['digitalSingle', 'vinylSingle'], prices: { digitalSingle: 1.49, vinylSingle: 12.98 }, salesPlan: 'radio_first', streaming: true,
    distChannels: ['itunes', 'amazonDigital', 'directDigital', 'directStore'], webStore: true, signedEdition: true, limitedEdition: true,
    explicitLevel: 'both', campaignAuto: false, overseasRegions: ['uk', 'japan'], reorderMult: 4.5,
  };
  const { rel } = launchSingle(d, a.id, cfg);
  advanceWeek(d);
  const preset = lastReleasePlanPreset(d, a.id, 'single', 2012);
  check('沿用上次发行方案：格式 / 定价 / 渠道 / 版本配置 / 地区 / 自动投放 / 补货倍数完整带入', !!preset && preset.sourceReleaseId === rel.id && preset.formats.join(',') === 'digitalSingle,vinylSingle' && preset.prices.digitalSingle === 1.49 && preset.prices.vinylSingle === 12.98 && preset.salesPlan === 'radio_first' && preset.distChannels.join(',') === 'itunes,amazonDigital,directDigital,directStore' && preset.webStore && preset.signedEdition && preset.limitedEdition && preset.explicitLevel === 'both' && preset.campaignAuto === false && preset.overseasRegions.join(',') === 'uk,japan' && preset.reorderMult === 4.5, preset);
  check('专辑模式没有可沿用方案（该艺人未发过专辑）', lastReleasePlanPreset(d, a.id, 'album', 2012) === null);
  const old2005 = lastReleasePlanPreset(d, a.id, 'single', 2005);
  check('沿用方案按当前年代过滤：2005 年只保留当年可用的数字单曲格式与渠道，定价沿用', !!old2005 && old2005.formats.join(',') === 'digitalSingle' && old2005.prices.digitalSingle === 1.49 && old2005.distChannels.includes('itunes') && !old2005.formats.includes('vinylSingle'), old2005 && { formats: old2005.formats, channels: old2005.distChannels });
  const old1990 = lastReleasePlanPreset(d, a.id, 'single', 1990);
  check('1990 年无可用数字格式时自动跳过（返回 null 而不是给出空方案）', old1990 === null, old1990 && old1990.formats);
}

/* ============================== 5) 营销活动目标 ============================== */
{
  const d = baseWorld(5750, 2000, 'sandbox');
  d.label.cash = 50_000_000;
  const a = addArtist(d, { fame: 30, fans: 500_000, diehardFans: 100_000, publicRep: 60, fandomRep: 60, buzz: 20 });
  const proj = finishSingleProject(d, a.id);
  const rs = releaseSingleAction(d, proj.id, proj.tracks[0].id, { salesPlan: 'wide', streaming: true, formats: ['digitalSingle'], campaignAuto: false } as any);
  void rs;
  const relId = d.releases.find((r) => r.projectId === proj.id)!.id;
  const run = (id: string, goal?: 'balanced' | 'sales' | 'awareness') => {
    const x = clone(d);
    const relBefore = x.releases.find((r) => r.id === relId)!;
    const artBefore = x.artists.find((z) => z.id === a.id)!;
    const h0 = relBefore.heat, f0 = artBefore.fans, p0 = artBefore.publicRep ?? 50, fr0 = artBefore.fandomRep ?? 50, b0 = artBefore.buzz ?? 20, r0 = relBefore.radioMomentum;
    const res = applyStunt(x, relId, id, { silent: true, goal });
    const relAfter = x.releases.find((r) => r.id === relId)!;
    const artAfter = x.artists.find((z) => z.id === a.id)!;
    return { ok: res.ok, err: res.error, dHeat: relAfter.heat - h0, dFans: artAfter.fans - f0, dPub: (artAfter.publicRep ?? 50) - p0, dFanRep: (artAfter.fandomRep ?? 50) - fr0, dBuzz: (artAfter.buzz ?? 20) - b0, dRadio: relAfter.radioMomentum - r0, boost: relAfter.salesBoost?.mult ?? 1, fallback: res.message ?? '', msg: res.message ?? '' };
  };
  const b0 = run('morning_show'), b1 = run('morning_show', 'balanced'), s = run('morning_show', 'sales'), w = run('morning_show', 'awareness');
  check('晨间新闻表演：默认 = 均衡（旧行为逐项一致）', b0.ok && near(b0.dHeat, b1.dHeat) && near(b0.dFans, b1.dFans) && near(b0.boost, b1.boost) && near(b0.dPub, b1.dPub), { b0, b1 });
  check('冲销量目标：本周销量加成更高（1.15 → 1.24）、热度 ×0.85、口碑 ×0.5、电台 momentum ×1.15', s.ok && near(s.boost, 1.24, 1e-6) && s.boost > b1.boost && near(s.dHeat, 8.5, 1e-6) && near(s.dPub, 1, 1e-6) && near(s.dRadio, 0.138, 1e-6) && s.dRadio > b1.dRadio, { boost: s.boost, heat: s.dHeat, pub: s.dPub, radio: s.dRadio, base: { boost: b1.boost, heat: b1.dHeat, pub: b1.dPub, radio: b1.dRadio } });
  check('涨知名度目标：热度 +30%、口碑 ×1.5、话题 ×1.6、电台 momentum ×0.8，销量加成减弱（1.0525）', w.ok && near(w.dHeat, 13, 1e-6) && near(w.boost, 1 + 0.15 * 0.35, 1e-6) && w.boost < b1.boost && near(w.dPub, 3, 1e-6) && near(w.dBuzz, 12.8, 1e-6) && near(w.dRadio, 0.096, 1e-6) && w.dRadio < b1.dRadio, { boost: w.boost, heat: w.dHeat, pub: w.dPub, buzz: w.dBuzz, radio: w.dRadio });
  // 含涨粉的活动（音乐节压轴）：涨知名度涨粉显著更多，冲销量涨粉更少
  const fb = run('festival_headline'), fs = run('festival_headline', 'sales'), fw = run('festival_headline', 'awareness');
  check('音乐节压轴：涨粉顺序 涨知名度 > 均衡 > 冲销量（0.015 死忠转化同步放大 / 缩小），销量加成顺序相反', fb.ok && fs.ok && fw.ok && fw.dFans > fb.dFans && fb.dFans > fs.dFans && fs.boost > fb.boost && fb.boost > fw.boost, { fans: { awareness: Math.round(fw.dFans), balanced: Math.round(fb.dFans), sales: Math.round(fs.dFans) }, boost: { sales: fs.boost, balanced: fb.boost, awareness: fw.boost } });
  check('目标说明写入结果文案', s.msg.includes('冲销量向') && w.msg.includes('涨知名度向') && !b1.msg.includes('向：'), { sales: s.msg.slice(-40), aware: w.msg.slice(-40) });
  check('活动目标支持范围：现场类中 / 小档支持，格莱美公关 / VMA / 超级碗固定效果', stuntSupportsGoal('morning_show') && stuntSupportsGoal('late_night') && stuntSupportsGoal('variety_hit') && stuntSupportsGoal('festival_headline') && stuntSupportsGoal('mall_signing') && stuntSupportsGoal('radio_roadshow') && stuntSupportsGoal('college_tour') && !stuntSupportsGoal('grammy_campaign') && !stuntSupportsGoal('vma_moment') && !stuntSupportsGoal('superbowl'));
  const gb = run('grammy_campaign'), gs = run('grammy_campaign', 'sales');
  check('非现场类活动传入目标也不改变效果（格莱美公关按均衡处理）', gb.ok && gs.ok && near(gb.dHeat, gs.dHeat) && near(gb.dBuzz, gs.dBuzz) && near(gb.dFans, gs.dFans), { gb, gs });
  // Action 透传目标：商场签售「涨知名度」粉圈口碑 = 1.5 × 1.5 = 2.25
  const x = clone(d);
  const artBefore = x.artists.find((z) => z.id === a.id)!;
  const fr0 = artBefore.fandomRep ?? 50;
  const r = applyStuntAction(x, relId, 'mall_signing', 'awareness');
  const fr1 = x.artists.find((z) => z.id === a.id)!.fandomRep ?? 50;
  check('applyStuntAction 正确透传目标（商场签售涨知名度：粉圈口碑 +2.25）', r.ok && near(fr1 - fr0, 2.25, 1e-6), { ok: r.ok, delta: fr1 - fr0, err: r.error });
}

/* ============================== 6) 物价修正 ============================== */
{
  check('电台推广周成本：轻投 $12,000 / 中投 $26,400 / 重投 $40,800（2020 美元基准）', channelCost('radio', 1, 2020) === 12000 && channelCost('radio', 2, 2020) === 26400 && channelCost('radio', 3, 2020) === 40800, [channelCost('radio', 1, 2020), channelCost('radio', 2, 2020), channelCost('radio', 3, 2020)]);
  check('康复中心戒断疗程：首期 $38,000 + 每周 $4,000（6 周合计 $62,000）', TREATMENT_MAP.rehab.upfrontCostBase === 38000 && TREATMENT_MAP.rehab.weeklyCostBase === 4000 && TREATMENT_MAP.rehab.weeks === 6, { upfront: TREATMENT_MAP.rehab.upfrontCostBase, weekly: TREATMENT_MAP.rehab.weeklyCostBase });
}

/* ============================== 7) 离队不丢版权 ============================== */
{
  const d = baseWorld(5760, 2000, 'sandbox');
  d.label.cash = 50_000_000;
  const a = addArtist(d, { fame: 72, fans: 2_500_000, diehardFans: 500_000 });
  const { proj: pj1, rel: single } = launchSingle(d, a.id);
  void pj1;
  const col = createAlbumCollectionAction(d, { artistId: a.id, type: 'ep', title: '版权测试专辑' });
  const albProj = d.projects.find((p) => p.id === col.projectId)!;
  addReleasedSingleToAlbumAction(d, single.id, albProj.id);
  const ra = releaseAlbumAction(d, albProj.id, { formats: ['cdAlbum', 'digitalAlbum'], streaming: true, campaignAuto: false, overseasRegions: ['uk', 'japan'] } as any);
  const album = d.releases.find((r) => r.id === ra.releaseId)!;
  advanceWeek(d);
  advanceWeek(d);
  d.pendingEvents = d.pendingEvents.filter((e) => e.defId !== 'buyout_request');
  const art = d.artists.find((x) => x.id === a.id)!;
  art.happiness = 30; art.loyalty = 30;
  const revBefore = single.totalRevenue + album.totalRevenue;
  const buy = buyoutArtistAction(d, a.id);
  const alumnus = d.alumni.find((x) => x.id === a.id)!;
  check('全约艺人解约离队：进入离队名单、记录 mastersWithCompany = true、已发行作品保留在公司曲库', buy.ok && !!alumnus && alumnus.mastersWithCompany === true && d.releases.includes(single) && d.releases.includes(album) && !single.soldCatalog && !album.soldCatalog, { ok: buy.ok, masters: alumnus?.mastersWithCompany, rels: d.releases.length });
  check('离队后公司仍拥有该艺人母带 / 录音版权（labelOwnsMasters）', labelOwnsMasters(d, alumnus) === true && !!findArtistById(d, a.id));
  const revAfterLeave0 = single.totalRevenue + album.totalRevenue;
  for (let i = 0; i < 6; i++) advanceWeek(d);
  const revAfterLeave1 = single.totalRevenue + album.totalRevenue;
  const last = d.finance.lastWeek!;
  check('离队后旧作继续产生销售收入（不会因解约停止结算）', revAfterLeave1 > revAfterLeave0 + 1000 && (last.salesRevenue + last.streamingRevenue) > 0, { before: Math.round(revAfterLeave0), after: Math.round(revAfterLeave1), lastSales: Math.round(last.salesRevenue), lastStreaming: Math.round(last.streamingRevenue) });
  const sell = canSellCatalog(d, a.id);
  check('离队后母带归公司的曲库仍可估值并挂牌出售', sell.ok && catalogValue(d, a.id) > 0, { ok: sell.ok, reason: sell.reason, value: Math.round(catalogValue(d, a.id)) });
  const remix = releaseRemixAlbum(d, makeRng(5777), album.id, '离队后混音专辑');
  check('离队后公司仍可基于原版制作混音专辑（母带归公司）', remix.ok, remix.error);
  const rw = reworkSingleAction(d, single.id, 'remix');
  check('离队后公司仍可返工旧单曲（母带归公司）', rw.ok, rw.error);
  const gh = canCreateGreatestHits(d, a.id);
  check('离队后精选集不再提示「找不到艺人 / 无权」（全约艺人母带仍归公司）', !gh.ok && gh.reason !== '找不到艺人' && !(gh.reason ?? '').includes('无权'), gh.reason);

  // 对照：经纪约 / 发行授权约离队（母带归艺人）
  const d2 = baseWorld(5761, 2000, 'sandbox'); d2.label.cash = 50_000_000;
  const b = addArtist(d2, { fame: 72, fans: 2_500_000, diehardFans: 500_000, contract: { type: 'distribution', signedAbsWeek: 0, startYear: 2000, endAbsWeek: d2.date.absWeek + 52 * 5, advance: 0, royalty: 0.62, publishingShare: 0, bookingShare: 0, recouped: 0, totalPaid: 0, totalEarned: 0, albumsRequired: 0, albumsDelivered: 0, albumDeliveryReleaseIds: [] } as any }, 'a_dist');
  const { proj: pjB, rel: singleB } = launchSingle(d2, b.id);
  const colB = createAlbumCollectionAction(d2, { artistId: b.id, type: 'ep', title: '发行授权专辑' });
  const albProjB = d2.projects.find((p) => p.id === colB.projectId)!;
  addReleasedSingleToAlbumAction(d2, singleB.id, albProjB.id);
  const raB = releaseAlbumAction(d2, albProjB.id, { formats: ['cdAlbum', 'digitalAlbum'], streaming: true, campaignAuto: false } as any);
  const albumB = d2.releases.find((r) => r.id === raB.releaseId)!;
  advanceWeek(d2); advanceWeek(d2);
  // 强制离队（模拟到期 / 豁免）
  const artB = d2.artists.find((x) => x.id === b.id)!;
  artB.mastersWithCompany = false;
  // 用事件效果离队：直接调用 applyEffects 不可用导出，改为手工迁移（与 events.artistLeave 相同：mastersWithCompany = contract.type 是否全约 / 唱片约）
  const idxB = d2.artists.findIndex((x) => x.id === b.id);
  const left = d2.artists[idxB];
  left.leftAbsWeek = d2.date.absWeek; left.mastersWithCompany = left.contract.type === 'full360' || left.contract.type === 'recording'; left.promoCycle = null; left.tourId = null; left.booking = null;
  d2.alumni.push(left); d2.artists.splice(idxB, 1);
  const alumnusB = d2.alumni[d2.alumni.length - 1];
  check('发行授权约离队：mastersWithCompany = false（母带与录音版权归艺人）', alumnusB.mastersWithCompany === false && labelOwnsMasters(d2, alumnusB) === false);
  const remixB = releaseRemixAlbum(d2, makeRng(5778), albumB.id, 'X');
  const rwB = reworkSingleAction(d2, singleB.id, 'remix');
  check('母带归艺人的离队艺人：曲库不可再出售、不可再做混音专辑 / 返工', !canSellCatalog(d2, b.id).ok && !remixB.ok && !rwB.ok && (remixB.error ?? '').includes('无权') && (rwB.error ?? '').includes('无权'), { sell: canSellCatalog(d2, b.id).reason, remix: remixB.error, rework: rwB.error });
  void pjB; void pj1;
}

/* ============================== 8) 特别版本并入原版 ============================== */
{
  const d = baseWorld(5770, 2000, 'sandbox');
  d.label.cash = 80_000_000;
  const a = addArtist(d, { fame: 72, fans: 2_500_000, diehardFans: 500_000 });
  const { rel: single } = launchSingle(d, a.id);
  advanceWeek(d); advanceWeek(d);
  const col = createAlbumCollectionAction(d, { artistId: a.id, type: 'ep', title: '并入原版测试专辑' });
  const albProj = d.projects.find((p) => p.id === col.projectId)!;
  addReleasedSingleToAlbumAction(d, single.id, albProj.id);
  const ra = releaseAlbumAction(d, albProj.id, { formats: ['cdAlbum', 'digitalAlbum'], streaming: true, campaignAuto: false, overseasRegions: ['uk', 'japan'] } as any);
  const orig = d.releases.find((r) => r.id === ra.releaseId)!;
  advanceWeek(d); advanceWeek(d);
  check('原版专辑已上线并有销量', orig.launched && orig.totalUnits > 0, { units: Math.round(orig.totalUnits) });
  orig.releaseAbsWeek -= 10; orig.weeksSinceRelease = (orig.weeksSinceRelease ?? 0) + 10;
  const edr = releaseEditionAction(d, orig.id, 'deluxe', { formats: ['cdAlbum', 'digitalAlbum'], streaming: true, campaignAuto: false, overseasRegions: ['uk', 'japan'] } as any);
  const deluxe = d.releases.find((r) => r.id === edr.releaseId)!;
  check('豪华版定档创建（独立版本对象，挂 originalReleaseId）', edr.ok && !!deluxe && deluxe.editionType === 'deluxe' && deluxe.originalReleaseId === orig.id && !deluxe.launched, { ok: edr.ok, err: edr.error });
  const origUnits0 = orig.totalUnits, origCert0 = orig.totalCertUnits ?? 0, origRev0 = orig.totalRevenue;
  advanceWeek(d);
  const dlU1 = deluxe.metrics?.units ?? 0, dlP1 = deluxe.metrics?.points ?? 0;
  check('豪华版上线首周：销量 / 点数真实产生，但版本自身 totalUnits / totalCertUnits 不累计（并入原版）', deluxe.launched && dlU1 > 0 && dlP1 > 0 && deluxe.totalUnits === 0 && !(deluxe.totalCertUnits) , { launched: deluxe.launched, units: Math.round(dlU1), points: Math.round(dlP1), dTotalUnits: deluxe.totalUnits, dCert: deluxe.totalCertUnits });
  check('原版本周 metrics 合并豪华版销量与点数（原版 = 自身 + 豪华版）', (orig.metrics.units ?? 0) >= dlU1 && (orig.metrics.points ?? 0) >= dlP1 && Math.abs((orig.totalUnits - origUnits0) - (orig.metrics.units ?? 0)) < 1, { origWeekUnits: Math.round(orig.metrics.units ?? 0), dlU1: Math.round(dlU1), origWeekPoints: Math.round(orig.metrics.points ?? 0), dlP1: Math.round(dlP1), origTotalDelta: Math.round(orig.totalUnits - origUnits0) });
  check('认证累计并入原版（原版累计认证单位增加 ≥ 豪华版当周认证单位；豪华版自身不认证）', (orig.totalCertUnits ?? 0) > origCert0 && (orig.totalCertUnits ?? 0) >= origCert0 + (deluxe.metrics.certifiedUnits ?? 0) - 1 && !(deluxe.lastCertLevel), { origCertDelta: Math.round((orig.totalCertUnits ?? 0) - origCert0), dlCertWeek: Math.round(deluxe.metrics.certifiedUnits ?? 0) });
  check('财务收入仍记在豪华版自身（不重复计入原版收入）', deluxe.totalRevenue > 0 && orig.totalRevenue >= origRev0, { deluxeRev: Math.round(deluxe.totalRevenue), origRev: Math.round(orig.totalRevenue) });
  const albumRows = (d.charts.lastAlbums ?? []);
  const dlRow = albumRows.find((r) => r.releaseId === deluxe.id);
  const origRow = albumRows.find((r) => r.releaseId === orig.id);
  check('Billboard 200：豪华版不单独上榜，原版作为唯一榜单项且点数 = 合并后的点数', !dlRow && !!origRow && Math.abs((origRow?.points ?? 0) - (orig.metrics.points ?? 0)) < 1 && deluxe.weeksOnChart === 0 && deluxe.peakAlbum == null, { dlRow: !!dlRow, origPos: origRow?.pos, origPoints: Math.round(origRow?.points ?? 0), dlWeeks: deluxe.weeksOnChart, dlPeak: deluxe.peakAlbum });
  const albumSnaps = (d.regionCharts ?? []).filter((sn: any) => sn.kind === 'album');
  const maxAbs = Math.max(...albumSnaps.map((sn: any) => sn.absWeek ?? -1));
  const snaps = albumSnaps.filter((sn: any) => (sn.absWeek ?? -1) === maxAbs);
  const dlRegion = snaps.flatMap((sn: any) => (sn.entries ?? []).filter((e: any) => e.releaseId === deluxe.id));
  const origRegion = snaps.filter((sn: any) => (sn.regionId === 'uk' || sn.regionId === 'japan') && (sn.entries ?? []).some((e: any) => e.releaseId === orig.id));
  check('地区专辑榜：豪华版不单独上榜，原版承接合并后的地区销量进入地区榜', dlRegion.length === 0 && origRegion.length >= 1, { dlEntries: dlRegion.length, origRegions: origRegion.map((s: any) => s.regionId), maxAbs });
  // 再推进 2 周：累计与历史
  const dlHist2 = (deluxe.history ?? []).slice(0, 1).reduce((t, h) => t + (h.units ?? 0), 0);
  advanceWeek(d); advanceWeek(d);
  check('数周后：豪华版历史保留自身每周明细，原版累计销量包含全部版本（豪华版自身 totalUnits 仍为 0）', deluxe.history.length === 3 && deluxe.history.every((h) => (h.units ?? 0) > 0) && deluxe.totalUnits === 0 && orig.totalUnits > origUnits0 + dlHist2, { hist: deluxe.history.length, dTotal: deluxe.totalUnits, origTotal: Math.round(orig.totalUnits) });
  // 原始记录：原版最后一周 history 包含合并后的销量
  const hr = orig.history[orig.history.length - 1];
  check('原版每周历史（走势）同步并入特别版本销量（最后一周 units = 合并后当周 units）', !!hr && hr.absWeek === d.date.absWeek - 1 && Math.abs((hr.units ?? 0) - (orig.metrics.units ?? 0)) < 1, { histUnits: Math.round(hr?.units ?? 0), mergedUnits: Math.round(orig.metrics.units ?? 0) });
}

console.log(fails === 0 ? `\nR57 AUDIT PASS (${oks} checks)` : `\nR57 AUDIT FAIL (${fails} failed / ${oks} ok)`);
process.exit(fails ? 1 : 0);
