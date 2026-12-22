/* r60 回归：打单↔专辑联动强化 + ATRL 风格乐迷论坛重构
 * 1) 打单联动核心函数：albumSinglePromoLiftDetail 分项 / 上限 / 隔离 / 版本过滤；albumFunnelBreakdown 换算与上限；albumPromoLinkSummary 快照
 * 2) 引擎真实流程：先行曲蓄水 funnel / 预热真实提高专辑首周销量与流媒体；周历史写入 promoLiftPct / funnelLiftPct / preHypeLiftPct
 * 3) 后续打单曲上线：专辑热度 +6、3 周销量 ×1.12、funnel +3.5%、当周即产生同企划引流并发布新闻
 * 4) ATRL 社区：Rate 评分企划、Your Top Ten 会员榜、早期预测计入 funnel、术语 / 标签去贴吧黑话、旧存档字段兼容
 * 5) 社区周同步幂等、无 NaN、旧帖子仍可显示 */
import { newGame, advanceWeek } from '../src/game/sim';
import { createProjectAction, releaseSingleAction, releaseAlbumAction } from '../src/game/actions';
import {
  albumFunnelBreakdown, albumPromoLinkSummary, albumSinglePromoLift, albumSinglePromoLiftDetail,
} from '../src/game/releases';
import {
  CHART_GLOSSARY, NICKNAME_DEFS, computeArtistNicknames, createCommunityState, ensureCommunity, predictedDebutFor,
  predictionGradeLabel, prepareCommunityPredictions, processCommunityWeek, weeklyYTT,
} from '../src/game/community';
import { makeRng } from '../src/game/rng';
import type { Artist, GameState, Project, Release } from '../src/game/types';

let fails = 0; let oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => {
  if (cond) oks++; else fails++;
  console.log(`${cond ? 'OK ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`);
};
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const near = (a: number, b: number, eps = 0.06) => Math.abs(a - b) <= eps;

function baseWorld(seed: number, startYear = 2000) {
  const d = newGame({ companyName: 'r60', color: '#333333', logo: 0, startYear, difficulty: 'sandbox', seed });
  d.label.cash = 80_000_000;
  return d;
}
function addArtist(d: GameState, patch: Partial<Artist> = {}, id = 'a_r60'): Artist {
  const a = clone(d.scoutPool[0].artist);
  a.id = id; a.name = '联动歌手_' + id; a.kind = 'solo'; a.traits = []; a.conditions = []; a.energy = 90; a.stress = 10; a.happiness = 65; a.fatigue = 0; a.creativity = 60;
  a.fame = 62; a.fans = 1_500_000; a.diehardFans = 300_000; a.publicRep = 60; a.fandomRep = 60; a.buzz = 20; a.policy = 'manual'; a.assignment = 'rest'; a.agentId = null; a.autoProduce = false;
  a.tourId = null; a.booking = null; a.promoCycle = null; a.training = null; a.rehab = null; a.reinvention = null; a.mediaPenaltyWeeks = 0; a.cooldowns = {};
  a.peakTier = 1; a.statusId = 'small'; a.history = { weeks: 0, singlesReleased: 0, albumsReleased: 0, no1Singles: 0, top10Singles: 0, bestSinglePeak: null, bestAlbumPeak: null, awards: 0, totalRevenue: 0, totalUnits: 0 };
  a.contract = { ...a.contract, type: 'full360', startYear: d.date.year, endAbsWeek: d.date.absWeek + 52 * 6, advance: 0, royalty: 0.15, publishingShare: 0.5, bookingShare: 0.25, recouped: 0, albumsRequired: 0, albumsDelivered: 0, albumDeliveryReleaseIds: [] };
  Object.assign(a, patch);
  d.artists.push(a);
  return d.artists[d.artists.length - 1];
}
let fakeSeq = 1;
function fakeRelease(d: GameState, artistId: string, over: Partial<Release> = {}): Release {
  const r = {
    id: `rl_r60_${fakeSeq++}`, artistId, projectId: '', trackIds: [], title: '测试单曲', genre: 'pop', kind: 'single',
    formats: ['digitalSingle'], prices: {}, streaming: true, priceTier: 'standard', campaign: { auto: false, levels: {} },
    heat: 50, radioMomentum: 0.1, weeksSinceRelease: 1, metrics: {}, history: [], peakSingle: null, peakAlbum: null,
    weeksOnChart: 0, weeksAtNo1: 0, lastSinglePos: null, lastAlbumPos: null, chartPoints: 0, totalPoints: 0, chartRun: [],
    releaseAbsWeek: d.date.absWeek, releaseYear: d.date.year, launched: true, isHoliday: false, singleRole: 'standalone', certMult: 1, explicitLevel: 'clean',
    totalUnits: 0, totalStreams: 0, totalVideoStreams: 0, totalAirplay: 0, totalCertUnits: 0, totalClubUnits: 0, totalRevenue: 0, totalCost: 0, totalRoyalties: 0, lastCertLevel: 0,
    ...over,
  } as unknown as Release;
  d.releases.push(r);
  return d.releases[d.releases.length - 1];
}
function fakeProject(d: GameState, artistId: string, over: Partial<Project> = {}): Project {
  const p = {
    id: 'p_r60_' + fakeSeq++, artistId, type: 'album', title: '联动专辑', genre: 'pop', theme: '爱情', status: 'released',
    tracks: [], trackCount: 0, cohesion: 70, totalCost: 100000, preHype: 0, funnel: 0, preSinglesReleased: 0,
    notes: [], createdAtAbsWeek: d.date.absWeek, cover: { bg: '#333', pattern: 0, ink: '#fff', font: 0, shape: 0 },
    ...over,
  } as unknown as Project;
  d.projects.push(p);
  return d.projects[d.projects.length - 1];
}

/* ============================== 1) 打单联动核心函数 ============================== */
{
  const d = baseWorld(6001);
  const a = addArtist(d, { id: 'a_link' });
  const abs = d.date.absWeek;
  const proj = fakeProject(d, a.id, { id: 'p_link', funnel: 0.5, preHype: 16, preSinglesReleased: 2 });
  const album = fakeRelease(d, a.id, { id: 'rel_album', projectId: proj.id, kind: 'album', title: '联动专辑', releaseAbsWeek: abs - 2, lastAlbumPos: 5, peakAlbum: 5 });
  const pre = fakeRelease(d, a.id, { id: 'rel_pre', projectId: proj.id, kind: 'single', singleRole: 'pre', title: '先行曲', releaseAbsWeek: abs - 6, lastSinglePos: 4, peakSingle: 4, heat: 70, metrics: { airplay: 30 } as any });
  const promo = fakeRelease(d, a.id, { id: 'rel_promo', projectId: proj.id, kind: 'single', singleRole: 'promo', title: '后续曲', releaseAbsWeek: abs - 1, lastSinglePos: 12, peakSingle: 12, heat: 55, metrics: { airplay: 15 } as any });
  fakeRelease(d, a.id, { id: 'rel_other', projectId: 'p_other', kind: 'single', title: '无关热单', releaseAbsWeek: abs - 1, lastSinglePos: 1, peakSingle: 1, heat: 100, metrics: { airplay: 60 } as any });
  fakeRelease(d, a.id, { id: 'rel_old', projectId: proj.id, kind: 'single', singleRole: 'pre', title: '过期先行曲', releaseAbsWeek: abs - 70, lastSinglePos: 1, heat: 100, metrics: { airplay: 60 } as any });
  a.promoCycle = { projectId: proj.id, anchorReleaseId: album.id, title: album.title, kind: 'album', startedAbsWeek: abs - 2, weeksIn: 2, freshness: 71.5, singlesReleased: 1, preSingles: 2 };

  const detail = albumSinglePromoLiftDetail(d, album, abs);
  check('引流明细：只统计同企划、已上线、60 周内的单曲（排除无关热单与过期先行曲）', detail.items.length === 2 && detail.items.some((x) => x.releaseId === pre.id) && detail.items.some((x) => x.releaseId === promo.id) && !detail.items.some((x) => x.title === '无关热单' || x.title === '过期先行曲'), detail.items);
  check('引流明细：按贡献从高到低排序（先行曲 #4 领先后续曲 #12），角色标注正确', detail.items[0].releaseId === pre.id && detail.items[0].role === 'pre' && detail.items[1].role === 'promo' && detail.items[0].contributionPct > detail.items[1].contributionPct, detail.items);
  check('引流明细：分项之和 = 总加成（±0.2%），流媒体加成 = 销量加成的一半', near(detail.items.reduce((t, x) => t + x.contributionPct, 0), detail.totalPct, 0.2) && near(detail.streamPct, Math.round(detail.totalPct * 0.5 * 10) / 10, 0.11) && near(albumSinglePromoLift(d, album, abs), detail.totalPct / 100, 1e-4), { total: detail.totalPct, stream: detail.streamPct, sum: detail.items.reduce((t, x) => t + x.contributionPct, 0) });
  check('引流明细：单曲贡献数值符合公式（先行曲约 +20%，后续曲约 +7%）', near(detail.items[0].contributionPct, 20.5, 0.3) && near(detail.items[1].contributionPct, 7.0, 0.3), detail.items.map((x) => x.contributionPct));

  // 上限 48%：多首强单曲按比例缩放分项
  const dCap = baseWorld(6002);
  const aCap = addArtist(dCap, { id: 'a_cap' });
  const pCap = fakeProject(dCap, aCap.id, { id: 'p_cap' });
  const alCap = fakeRelease(dCap, aCap.id, { id: 'rel_cap_album', projectId: pCap.id, kind: 'album', releaseAbsWeek: dCap.date.absWeek - 3 });
  for (let i = 0; i < 5; i++) fakeRelease(dCap, aCap.id, { id: 'rel_cap_s' + i, projectId: pCap.id, kind: 'single', title: '强单' + i, releaseAbsWeek: dCap.date.absWeek - i, lastSinglePos: 1, peakSingle: 1, heat: 100, metrics: { airplay: 60 } as any });
  const capDetail = albumSinglePromoLiftDetail(dCap, alCap, dCap.date.absWeek);
  check('引流上限 48%：5 首满配单曲触发上限，分项之和仍等于 48%', capDetail.totalPct === 48 && capDetail.streamPct === 24 && near(capDetail.items.reduce((t, x) => t + x.contributionPct, 0), 48, 0.25), { total: capDetail.totalPct, stream: capDetail.streamPct, sum: capDetail.items.reduce((t, x) => t + x.contributionPct, 0) });

  // 空企划 / 版本过滤
  const dEdge = baseWorld(6003);
  const aEdge = addArtist(dEdge, { id: 'a_edge' });
  const pEdge = fakeProject(dEdge, aEdge.id, { id: 'p_edge' });
  const alEdge = fakeRelease(dEdge, aEdge.id, { id: 'rel_edge_album', projectId: pEdge.id, kind: 'album', releaseAbsWeek: dEdge.date.absWeek - 2 });
  check('无同企划单曲：总加成 0、明细为空（不报错、不误伤其他企划）', albumSinglePromoLiftDetail(dEdge, alEdge, dEdge.date.absWeek).totalPct === 0 && albumSinglePromoLiftDetail(dEdge, alEdge, dEdge.date.absWeek).items.length === 0 && albumSinglePromoLift(dEdge, alEdge, dEdge.date.absWeek) === 0);
  const deluxe = fakeRelease(dEdge, aEdge.id, { id: 'rel_edge_deluxe', projectId: pEdge.id, kind: 'album', editionType: 'deluxe', releaseAbsWeek: dEdge.date.absWeek });
  const preEdge = fakeRelease(dEdge, aEdge.id, { id: 'rel_edge_pre', projectId: pEdge.id, kind: 'single', singleRole: 'pre', title: '先行', releaseAbsWeek: dEdge.date.absWeek - 2, lastSinglePos: 2, heat: 80 });
  fakeRelease(dEdge, aEdge.id, { id: 'rel_edge_promo', projectId: pEdge.id, kind: 'single', singleRole: 'promo', title: '后续', releaseAbsWeek: dEdge.date.absWeek, lastSinglePos: 1, heat: 90 });
  deluxe.releaseAbsWeek = dEdge.date.absWeek - 1;
  const deluxeDetail = albumSinglePromoLiftDetail(dEdge, deluxe, dEdge.date.absWeek);
  check('特别版本（豪华版）只计入发行当周及之前的同企划单曲，不吸收之后才发的后续单曲', deluxeDetail.items.length === 1 && deluxeDetail.items[0].releaseId === preEdge.id, deluxeDetail.items);

  // albumFunnelBreakdown 换算
  const fb = albumFunnelBreakdown(d, proj);
  check('蓄水换算：funnel 50% → 销量/流媒 +25%，预热 16 → 首周 +12.8%，首周合计 +41.0%', fb.funnelLiftPct === 25 && fb.preHypeLiftPct === 12.8 && fb.firstWeekSalesBoostPct === 41 && fb.preSingles.length === 2 && fb.followUps.length === 1, fb);
  const fbCap = albumFunnelBreakdown(d, { ...proj, funnel: 5, preHype: 999 } as Project);
  check('蓄水与预热封顶：funnel 封顶 100%（+50%）、预热封顶 32（+25%），首周合计 +87.5%', fbCap.funnelLiftPct === 50 && fbCap.preHypeLiftPct === 25 && fbCap.firstWeekSalesBoostPct === 87.5, fbCap);
  check('无企划（undefined）时蓄水换算安全返回 0', albumFunnelBreakdown(d, undefined).firstWeekSalesBoostPct === 0);

  // albumPromoLinkSummary 快照
  album.history = [{
    absWeek: abs, year: d.date.year, week: d.date.week, units: 100000, streamsTotal: 5000000, airplay: 10, revenue: 1e6, profit: 3e5, heat: 70, albumPos: 5,
    promoLiftPct: 27.5, funnelLiftPct: 25, preHypeLiftPct: 12.8,
  }];
  album.salesBoost = { weeksLeft: 2, mult: 1.12, label: '新单曲带动' };
  const sum = albumPromoLinkSummary(d, album);
  check('打单联动快照：读取最近周结算的 promoLift / stream / funnel / preHype 与分项明细', !!sum.lastWeek && sum.lastWeek.promoLiftPct === 27.5 && sum.lastWeek.streamLiftPct === 13.8 && sum.lastWeek.funnelLiftPct === 25 && sum.lastWeek.preHypeLiftPct === 12.8 && sum.lastWeek.detailAvailable === true && sum.lastWeek.items.length === 2, sum.lastWeek);
  check('打单联动快照：打单期新鲜度 / 后续曲数 / 短期销量加成一并带出', !!sum.cycle && sum.cycle.freshness === 71.5 && sum.cycle.singlesReleased === 1 && sum.cycle.preSingles === 2 && sum.salesBoost?.mult === 1.12 && sum.salesBoost?.weeksLeft === 2, { cycle: sum.cycle, boost: sum.salesBoost });
  check('打单联动快照：live 即时估算与核心函数一致', sum.live.totalPct === albumSinglePromoLiftDetail(d, album, d.date.absWeek).totalPct && sum.live.items.length === 2, sum.live);
  const oldAlbum = fakeRelease(d, a.id, { id: 'rel_old_hist', projectId: pEdge.id, kind: 'album', history: [{ absWeek: abs, year: 2000, week: 1, units: 1000, streamsTotal: 0, airplay: 0, revenue: 0, profit: 0, heat: 40 } as any] });
  const oldSum = albumPromoLinkSummary(d, oldAlbum);
  check('旧存档周历史缺 promoLift 字段：快照返回 0 并标记 detailAvailable=false（不产生 NaN）', !!oldSum.lastWeek && oldSum.lastWeek.promoLiftPct === 0 && oldSum.lastWeek.detailAvailable === false && Number.isFinite(oldSum.lastWeek.funnelLiftPct), oldSum.lastWeek);
}

/* ============================== 2) 引擎真实流程：先行曲蓄水 → 专辑首周 ============================== */
{
  const d = baseWorld(6010, 2016);
  d.label.cash = 120_000_000;
  const a = addArtist(d, { id: 'a_real', fame: 66, fans: 2_000_000, diehardFans: 450_000, energy: 95 });
  const created = createProjectAction(d, {
    artistId: a.id, type: 'album', trackCount: 8, genre: a.genre, theme: a.prefs?.themes?.[0] ?? '爱情',
    producerId: d.producers[0].id, studioTier: 2, ghostWriter: false, approach: 'standard', explicitPlan: 'clean', autoRelease: false,
  } as any);
  let guard = 0;
  while (guard++ < 40 && d.projects.find((p) => p.id === created.projectId)?.status === 'recording') advanceWeek(d);
  const proj = d.projects.find((p) => p.id === created.projectId);
  check('真实专辑企划录制完成（8 首曲目）', !!created.ok && !!proj && proj.status === 'finished' && proj.tracks.length >= 8, { ok: created.ok, status: proj?.status, tracks: proj?.tracks.length, weeks: guard });

  // 同一完成态克隆 A（蓄水 funnel 50% / 预热 16）与 B（无先行曲），同种子发专辑并结算首周
  if (proj) {
    const base = clone(d) as GameState;
    const dA = clone(base) as GameState; const pA = dA.projects.find((p) => p.id === proj.id)!; pA.funnel = 0.5; pA.preHype = 16; pA.preSinglesReleased = 2;
    const dB = clone(base) as GameState; const pB = dB.projects.find((p) => p.id === proj.id)!; pB.funnel = 0; pB.preHype = 0; pB.preSinglesReleased = 0;
    const rA = releaseAlbumAction(dA, proj.id, { formats: ['cdAlbum', 'digitalAlbum'], streaming: true, campaignAuto: false, campaignLevels: {} } as any);
    const rB = releaseAlbumAction(dB, proj.id, { formats: ['cdAlbum', 'digitalAlbum'], streaming: true, campaignAuto: false, campaignLevels: {} } as any);
    advanceWeek(dA); advanceWeek(dB);
    const alA = dA.releases.find((r) => r.id === rA.releaseId)!; const alB = dB.releases.find((r) => r.id === rB.releaseId)!;
    const hA = alA.history[alA.history.length - 1]; const hB = alB.history[alB.history.length - 1];
    const ratio = hA.units / Math.max(1, hB.units);
    const sRatio = hA.streamsTotal / Math.max(1, hB.streamsTotal);
    check('先行曲蓄水真实放大专辑首周销量：funnel 50% + 预热 16 → 首周销量约为无蓄水的 1.41 倍', rA.ok && rB.ok && ratio > 1.33 && ratio < 1.49, { boosted: Math.round(hA.units), base: Math.round(hB.units), ratio: +ratio.toFixed(3) });
    check('先行曲蓄水同时放大专辑首周流媒体：流媒体约 ×1.25（仅 funnel 生效，预热只作用于销量）', sRatio > 1.18 && sRatio < 1.32, { boosted: Math.round(hA.streamsTotal), base: Math.round(hB.streamsTotal), ratio: +sRatio.toFixed(3) });
    check('周历史写入打单联动字段：promoLiftPct / funnelLiftPct / preHypeLiftPct', hA.funnelLiftPct === 25 && hA.preHypeLiftPct === 12.8 && Number.isFinite(hA.promoLiftPct) && hB.funnelLiftPct === 0 && hB.preHypeLiftPct === 0, { boosted: { promo: hA.promoLiftPct, funnel: hA.funnelLiftPct, pre: hA.preHypeLiftPct }, base: { promo: hB.promoLiftPct, funnel: hB.funnelLiftPct, pre: hB.preHypeLiftPct } });

    // 3) 后续打单曲上线：从已发行专辑的曲目里选一首发后续单曲
    const dF = clone(dA) as GameState; const dN = clone(dA) as GameState;
    const pF = dF.projects.find((p) => p.id === proj.id)!; const pN = dN.projects.find((p) => p.id === proj.id)!;
    const albF0 = dF.releases.find((r) => r.id === rA.releaseId)!; const albN0 = dN.releases.find((r) => r.id === rA.releaseId)!;
    const f0 = pF.funnel;
    const track = pF.tracks[0];
    const rs = releaseSingleAction(dF, proj.id, track.id, { salesPlan: 'wide', streaming: true, formats: ['cdsingle', 'digitalSingle'], campaignAuto: false, campaignLevels: {} } as any);
    advanceWeek(dF); advanceWeek(dN);
    const albF = dF.releases.find((r) => r.id === rA.releaseId)!; const albN = dN.releases.find((r) => r.id === rA.releaseId)!;
    const preF = dF.releases.find((r) => r.id === rs.releaseId)!;
    const hF = albF.history[albF.history.length - 1]; const hN = albN.history[albN.history.length - 1];
    const nF = pF.funnel;
    check('后续打单曲成功上线并标记 singleRole = promo', rs.ok && preF.launched && preF.singleRole === 'promo', { ok: rs.ok, role: preF?.singleRole, err: rs.error });
    check('后续打单曲上线：企划 funnel +3.5%（不被周结算消耗），专辑周期新鲜度被刷新', near(nF - f0, 0.035, 1e-6), { before: f0, after: nF });
    check('后续打单曲上线当周：专辑热度高于对照组、并挂上「新单曲带动」3 周 ×1.12 销量加成', albF.heat > albN.heat + 1.5 && albF.heat <= albN.heat + 10 && !!albF.salesBoost && albF.salesBoost.mult === 1.12 && albF.salesBoost.label === '新单曲带动', { heatF: Math.round(albF.heat), heatN: Math.round(albN.heat), boost: albF.salesBoost });
    check('后续打单曲当周即产生同企划引流：周历史 promoLiftPct > 0、销量与流媒体高于对照组', (hF.promoLiftPct ?? 0) > 3 && hF.units > hN.units && hF.streamsTotal > hN.streamsTotal, { promo: hF.promoLiftPct, unitsF: Math.round(hF.units), unitsN: Math.round(hN.units), streamF: Math.round(hF.streamsTotal), streamN: Math.round(hN.streamsTotal) });
    check('后续打单带动写入新闻（含热度 / 3 周 ×1.12 / funnel +3.5%）', dF.news.some((n) => n.title.includes('后续打单曲') && (n.text ?? '').includes('funnel +3.5%')), dF.news.slice(0, 3).map((n) => n.title));
    const sumF = albumPromoLinkSummary(dF, albF);
    check('专辑页快照：真实流程下打单期新鲜度、后续曲清单与最近周结算字段齐全', !!sumF.cycle && sumF.cycle.singlesReleased >= 1 && sumF.funnel.followUps.some((x) => x.releaseId === preF.id) && !!sumF.lastWeek && Number.isFinite(sumF.lastWeek.promoLiftPct) && sumF.lastWeek.funnelLiftPct > 0, { cycle: sumF.cycle, followUps: sumF.funnel.followUps.length, last: sumF.lastWeek && { promo: sumF.lastWeek.promoLiftPct, funnel: sumF.lastWeek.funnelLiftPct } });
    void albF0; void albN0;
  } else {
    for (let i = 0; i < 8; i++) check('真实流程跳过（' + i + '）', false, '专辑企划未完成');
  }
}

/* ============================== 4) ATRL 风格社区 ============================== */
{
  // 术语 / 标签 / 评级去贴吧黑话
  const allText = [
    ...CHART_GLOSSARY.map((g) => g.term + ' ' + g.desc),
    ...NICKNAME_DEFS.map((n) => n.label + ' ' + n.desc),
    ...['god', 'close', 'dark', 'face', undefined].map((g) => predictionGradeLabel(g as any)),
  ].join('\n');
  const banned = /贴吧|吧友|乱斗|出征|打投|反黑控评|卡二专业户|空降兵|磨榜大师|首周战神|回旋镖受害者|冠专无冠单|毒奶|神预测/;
  check('ATRL 术语与标签已去除贴吧 / 黑话用词（贴吧/乱斗/出征/打投/卡二专业户/毒奶等）', !banned.test(allText), (allText.match(banned) ?? [])[0]);
  check('速查包含 ATRL 核心板块：Charts & Sales / Base / Receipts / Rate / Your Top Ten / Best Of', ['Charts & Sales', 'Base', 'Receipts', 'Rate', 'Your Top Ten', 'Best Of'].every((k) => CHART_GLOSSARY.some((g) => g.term.includes(k) || g.desc.includes(k))), CHART_GLOSSARY.map((g) => g.term));
  check('数据标签图鉴更新为中性 Receipts 名称（亚军常客 / 空降 Top 10 / 长线磨榜 / 首周爆发 / 舆论反噬）', ['亚军常客', '空降 Top 10', '长线磨榜', '首周爆发', '舆论反噬'].every((k) => NICKNAME_DEFS.some((n) => n.label === k)) && NICKNAME_DEFS.length >= 8, NICKNAME_DEFS.map((n) => n.label));
  check('预测评级文案更新（精准命中 / 接近 / 黑马 / 预测失准 / 待揭晓）', predictionGradeLabel('god').includes('精准命中') && predictionGradeLabel('close').includes('接近') && predictionGradeLabel('dark').includes('黑马') && predictionGradeLabel('face').includes('预测失准') && predictionGradeLabel(undefined).includes('待揭晓'));

  // Rate 评分企划：专辑上线次周结算会员均分并自动开帖
  const d = baseWorld(6020);
  const a = addArtist(d, { id: 'a_rate' });
  const abs = d.date.absWeek;
  const album = fakeRelease(d, a.id, {
    id: 'rel_rate', projectId: 'p_rate', kind: 'album', title: '评分专辑', releaseAbsWeek: abs - 1, weeksSinceRelease: 1,
    review: { mediaScore: 80, userScore: 9.0, outlet: '测试媒体', quote: '好评', mediaLabel: '好评' } as any,
  });
  d.charts.lastWeekAbs = abs; d.charts.lastSingles = []; d.charts.lastAlbums = [];
  const c = ensureCommunity(d); c.threads = []; c.rates = {}; c.lastWeekSync = -1;
  processCommunityWeek(d, makeRng(101));
  const expectedScore = Math.round(((80 / 10) * 0.45 + 9.0 * 0.55) * 10) / 10;
  check('Rate 评分企划：专辑上线次周生成会员均分（媒体 45% + 用户 55%）', c.rates?.[album.id]?.score === expectedScore && expectedScore === 8.6, c.rates?.[album.id]);
  const rateThread = c.threads.find((t) => t.title.includes('Rate 评分企划') && t.releaseId === album.id);
  check('Rate 评分企划：Base 自动开帖（含均分 / 媒体分 / 用户分）', !!rateThread && rateThread.board === 'arena' && rateThread.title.includes('8.6') && rateThread.body.includes('80') && rateThread.body.includes('9.0'), rateThread?.title);
  const rateCount = c.threads.length;
  c.lastWeekSync = -1; d.charts.lastWeekAbs = d.date.absWeek; processCommunityWeek(d, makeRng(102));
  check('Rate 评分企划只开一次帖（seenKeys 去重）', c.threads.length === rateCount && c.threads.filter((t) => t.title.includes('Rate 评分企划')).length === 1, c.threads.map((t) => t.title).slice(0, 5));
  // 非专辑 / 无乐评 / 上线超过 1 周不触发
  const dR2 = baseWorld(6021); const aR2 = addArtist(dR2, { id: 'a_rate2' });
  const singleR = fakeRelease(dR2, aR2.id, { id: 'rel_rate_s', projectId: 'p_rs', kind: 'single', title: '单曲不 Rate', releaseAbsWeek: dR2.date.absWeek, review: { mediaScore: 90, userScore: 9, outlet: 'x', quote: 'y', mediaLabel: 'z' } as any });
  const oldAlbum = fakeRelease(dR2, aR2.id, { id: 'rel_rate_old', projectId: 'p_ro', kind: 'album', title: '旧专辑', releaseAbsWeek: dR2.date.absWeek - 5, review: { mediaScore: 90, userScore: 9, outlet: 'x', quote: 'y', mediaLabel: 'z' } as any });
  const cR2 = ensureCommunity(dR2); cR2.threads = []; cR2.lastWeekSync = -1; dR2.charts.lastWeekAbs = dR2.date.absWeek; dR2.charts.lastSingles = []; dR2.charts.lastAlbums = [];
  processCommunityWeek(dR2, makeRng(103));
  check('Rate 评分企划边界：单曲与上线超过 1 周的旧专辑不触发（避免刷屏）', !cR2.rates?.[singleR.id] && !cR2.rates?.[oldAlbum.id], cR2.rates);

  // Your Top Ten 会员榜
  const dY = baseWorld(6022); const aY = addArtist(dY, { id: 'a_ytt' });
  const y1 = fakeRelease(dY, aY.id, { id: 'y1', title: '热单 A', lastSinglePos: 1, heat: 90, metrics: { airplay: 40, streamsTotal: 2_000_000 } as any, releaseAbsWeek: dY.date.absWeek - 2 });
  const y2 = fakeRelease(dY, aY.id, { id: 'y2', title: '热单 B', lastSinglePos: 8, heat: 65, metrics: { airplay: 20, streamsTotal: 600_000 } as any, releaseAbsWeek: dY.date.absWeek - 1 });
  fakeRelease(dY, aY.id, { id: 'y3', title: '老歌 C', lastSinglePos: 2, heat: 95, metrics: { airplay: 45, streamsTotal: 3_000_000 } as any, releaseAbsWeek: dY.date.absWeek - 40 });
  fakeRelease(dY, aY.id, { id: 'y4', title: '未上榜 D', lastSinglePos: null, heat: 20, metrics: {} as any, releaseAbsWeek: dY.date.absWeek - 1 });
  const ytt = weeklyYTT(dY);
  check('Your Top Ten 会员榜：只收录最近 26 周已上线单曲、按综合分降序、上限 5 首', ytt.length >= 2 && ytt.length <= 5 && !ytt.some((x) => x.title === '老歌 C') && ytt.every((x, i, arr) => i === 0 || arr[i - 1].points >= x.points) && ytt.some((x) => x.releaseId === y1.id) && ytt.some((x) => x.releaseId === y2.id), ytt);
  check('Your Top Ten 会员榜：榜首为 #1 热单，分值与票数为有限数字', ytt[0]?.releaseId === y1.id && ytt.every((x) => Number.isFinite(x.points) && Number.isFinite(x.votes) && x.votes > 0 && !!x.artistName), ytt[0]);

  // 早期预测计入先行曲 funnel
  const dP = baseWorld(6023);
  const aP = addArtist(dP, { id: 'a_pred', fame: 70, fans: 3_000_000, diehardFans: 600_000, buzz: 40 });
  const pP = fakeProject(dP, aP.id, { id: 'p_pred_album', funnel: 0, preHype: 0 });
  const relP0 = fakeRelease(dP, aP.id, { id: 'rel_pred_a0', projectId: pP.id, kind: 'album', launched: false });
  const pred0 = predictedDebutFor(dP, relP0, aP);
  const pP2 = fakeProject(dP, aP.id, { id: 'p_pred_album2', funnel: 0.9, preHype: 0 });
  const relP1 = fakeRelease(dP, aP.id, { id: 'rel_pred_a1', projectId: pP2.id, kind: 'album', launched: false });
  const pred1 = predictedDebutFor(dP, relP1, aP);
  check('首周早期预测计入先行曲 funnel：同艺人专辑有 90% 蓄水时看好度更高、预测区间更靠前', pred1.hype > pred0.hype + 6 && pred1.lo <= pred0.lo && pred1.hi <= pred0.hi, { noFunnel: pred0, funnel: pred1 });

  // 预测贴与开奖帖文案（ATRL 风格）
  const dT = baseWorld(6024); const aT = addArtist(dT, { id: 'a_predt' });
  const relT = fakeRelease(dT, aT.id, { id: 'rel_pred_t', projectId: 'p_pt', kind: 'single', title: '预测单曲', launched: false, releaseAbsWeek: dT.date.absWeek, scheduledLaunchAbsWeek: dT.date.absWeek, campaign: { auto: true, levels: {} } as any });
  prepareCommunityPredictions(dT, dT.date.absWeek);
  const cT = ensureCommunity(dT);
  const pt = cT.threads.find((t) => t.releaseId === relT.id);
  check('预测楼为 Charts & Sales 风格：标题含「首周早期预测」与 Hot 100 区间，不再使用 【B榜】 / 吧友文案', !!pt && pt.board === 'charts' && pt.title.includes('首周早期预测') && pt.title.includes('Hot 100') && !pt.title.includes('【B榜】') && pt.body.includes('会员') && !pt.body.includes('吧友'), pt?.title);

  // 旧存档兼容：旧 community 缺 rates / 旧帖子保留 / 新标签正常计算
  const dOld = baseWorld(6025); const aOld = addArtist(dOld, { id: 'a_oldc' });
  const cOld = createCommunityState();
  delete (cOld as any).rates;
  cOld.threads.push({ id: 'old_th', board: 'charts', title: '【B榜】旧存档帖子《旧歌》首周预测贴', body: '旧文案', author: '旧会员', replies: 12, views: 345, absWeek: 1, year: 2000, week: 1, replyPreview: [] });
  (dOld as any).community = cOld;
  const ensured = ensureCommunity(dOld);
  check('旧存档 community 缺 rates 字段：ensureCommunity 懒初始化空对象，旧帖子原样保留', !!ensured.rates && typeof ensured.rates === 'object' && ensured.threads.length === 1 && ensured.threads[0].title.includes('旧存档帖子'), { rates: ensured.rates, threads: ensured.threads.length });
  fakeRelease(dOld, aOld.id, { id: 'n1', peakSingle: 2, weeksOnChart: 31, chartRun: [{ absWeek: 1, pos: 3 }], totalStreams: 60_000_000, releaseAbsWeek: dOld.date.absWeek - 10 });
  fakeRelease(dOld, aOld.id, { id: 'n2', peakSingle: 2, weeksOnChart: 5, chartRun: [{ absWeek: 1, pos: 8 }], releaseAbsWeek: dOld.date.absWeek - 5 });
  check('新数据标签在旧存档上正常计算（亚军常客 / 空降 Top 10 / 长线磨榜 / 流媒大户）', ['亚军常客', '空降 Top 10', '长线磨榜', '流媒大户'].every((x) => computeArtistNicknames(dOld, aOld).includes(x)), computeArtistNicknames(dOld, aOld));
}

/* ============================== 5) 全流程稳定性 ============================== */
{
  const d = baseWorld(6030, 2012);
  d.label.cash = 120_000_000;
  const a = addArtist(d, { id: 'a_flow60', fame: 64, fans: 1_200_000, diehardFans: 260_000, energy: 95 });
  const pr = createProjectAction(d, { artistId: a.id, type: 'single', genre: a.genre, theme: a.prefs?.themes?.[0] ?? '爱情', producerId: d.producers[0].id, studioTier: 1, ghostWriter: false, approach: 'standard', trackCount: 1, explicitPlan: 'clean', autoRelease: false } as any);
  for (let i = 0; i < 8 && d.projects.find((p) => p.id === pr.projectId)?.status === 'recording'; i++) advanceWeek(d);
  const proj = d.projects.find((p) => p.id === pr.projectId)!;
  const rs = releaseSingleAction(d, proj.id, proj.tracks[0].id, { salesPlan: 'wide', streaming: true, formats: ['cdsingle', 'digitalSingle'], campaignAuto: true } as any);
  advanceWeek(d); advanceWeek(d);
  const c = ensureCommunity(d);
  const pred = c.predictions.find((p) => p.releaseId === rs.releaseId);
  check('真实发行两周：ATRL 社区自动生成预测 / 开奖与追踪帖，无 NaN 或异常字段', rs.ok && !!pred && !!pred.grade && c.threads.length > 0 && c.threads.every((t) => Number.isFinite(t.replies) && Number.isFinite(t.views) && !!t.title && !!t.body) && !c.threads.some((t) => /NaN|undefined/.test(t.title + t.body)), { threads: c.threads.length, pred: pred?.grade });
  check('ATRL 社区帖子不再出现旧贴吧标题前缀（【B榜】/【乱斗】）', !c.threads.some((t) => t.title.includes('【B榜】') || t.title.includes('【乱斗】')), c.threads.slice(0, 3).map((t) => t.title));
  // 社区线程上限与 createCommunityState 结构
  check('createCommunityState 含 ATRL rates 字段与空结构；线程数不超过 80', (() => { const x = createCommunityState(); return !!x.rates && Object.keys(x.rates).length === 0 && x.threads.length === 0 && x.lastWeekSync === -1; })() && c.threads.length <= 80, { threads: c.threads.length });
}

console.log(fails === 0 ? `\nR60 AUDIT PASS (${oks} checks)` : `\nR60 AUDIT FAIL (${fails} failed / ${oks} ok)`);
process.exit(fails ? 1 : 0);
