/* r81 回归：作品全成本 P&L（录制分摊 + 应计版税 + 发行运营）——修正作品页/财报 70% 虚高利润率，校验 recoupment 与旧存档回退 */
import { newGame, advanceWeek } from '../src/game/sim';
import { createProjectAction, masterProjectAction, releaseSingleAction, releaseAlbumAction } from '../src/game/actions';
import { releaseAllocatedProductionCost, releaseFullyLoadedPL } from '../src/game/releases';
import type { Artist, GameState, Project, Release } from '../src/game/types';

let fails = 0, oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { if (cond) oks++; else fails++; console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`); };
const close = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) <= eps;

function setup(year = 2020, advance = 0, cash = 50_000_000) {
  const d = newGame({ companyName: 'r81diag', color: '#333', logo: 0, startYear: year, difficulty: 'sandbox', seed: 8800 + year });
  d.label.cash = cash;
  const a = JSON.parse(JSON.stringify(d.scoutPool[0].artist)) as Artist;
  a.id = 'r81_artist'; a.name = 'r81 诊断歌手'; a.kind = 'solo'; a.traits = []; a.conditions = []; a.fame = 72; a.fans = 2_500_000; a.diehardFans = 500_000; a.buzz = 45; a.energy = 90; a.stress = 10; a.happiness = 65;
  a.fandomRep = 58; a.publicRep = 60; a.policy = 'manual'; a.assignment = 'rest'; a.agentId = null; a.autoProduce = false; a.tourId = null; a.booking = null; a.promoCycle = null; a.rehab = null; a.reinvention = null; a.training = null;
  a.affinity = { ...(a.affinity ?? {}), pop: 92 } as never;
  a.contract = { ...a.contract, type: 'full360', bookingShare: 0.25, royalty: 0.18, publishingShare: 0.5, advance, recouped: 0, albumsRequired: 0, albumsDelivered: 0, endAbsWeek: d.date.absWeek + 52 * 10 } as never;
  d.artists.push(a);
  return d;
}

function simulateSingle(year: number, advance = 0, weeks = 10) {
  const d = setup(year, advance);
  const a = d.artists[0];
  const pr = createProjectAction(d, { artistId: a.id, type: 'single', title: 'r81 诊断单曲', genre: 'pop', theme: '爱情', producerId: d.producers[0].id, studioTier: 1, ghostWriter: false, approach: 'standard', explicitPlan: 'clean' });
  if (!pr.ok) return { error: pr.error };
  const p = d.projects.find((x) => x.id === pr.projectId)!;
  for (let i = 0; i < 40 && p.status === 'recording'; i++) advanceWeek(d);
  masterProjectAction(d, p.id);
  const relRes = releaseSingleAction(d, p.id, p.tracks[0].id, { salesPlan: 'wide', streaming: true, campaignAuto: true });
  if (!relRes.ok) return { error: relRes.error };
  const rel = d.releases.find((r) => r.id === relRes.releaseId)!;
  for (let i = 0; i < weeks; i++) advanceWeek(d);
  return { d, a, p, rel };
}

/* 1) 纯函数：全成本口径 = 发行运营 + 应计版税 + 录制分摊；旧存档回退；负数/零收入安全 */
{
  const s = setup(2020);
  const project = { id: 'p_syn', type: 'album', totalCost: 120_000, tracks: Array.from({ length: 10 }, () => ({})) } as unknown as Project;
  s.projects.push(project);
  const mkRel = (id: string, over: Partial<Release> = {}) => ({
    id, artistId: s.artists[0].id, projectId: 'p_syn', launched: true, kind: 'single', title: id, releaseYear: 2020,
    totalRevenue: 100_000, totalCost: 30_000, totalRoyalties: 15_000, totalRoyaltyAccrued: 20_000, ...over,
  } as unknown as Release);
  const pre = mkRel('pre'); const album = mkRel('album', { kind: 'album' }); const promo = mkRel('promo'); const future = mkRel('future', { launched: false });
  s.releases.push(pre, album, promo, future);
  const alloc = (r: Release) => releaseAllocatedProductionCost(s, r);
  const pl = releaseFullyLoadedPL(s, pre);
  check('全成本 P&L 公式：收入 100K −（运营 30K + 应计版税 20K + 录制分摊）= 利润；单张专辑企划 120K 由 3 首已上线作品均摊 40K/首（未上线不计），已上线 3 首分摊合计 = 企划总成本；应计版税优先于现金版税；利润率 = 利润/收入',
    close(alloc(pre), 40_000) && close(alloc(album), 40_000) && close(alloc(promo), 40_000) && close(alloc(pre) + alloc(album) + alloc(promo), 120_000)
    && close(pl.revenue, 100_000) && close(pl.releaseOpsCost, 30_000) && close(pl.royaltyCost, 20_000) && close(pl.productionCost, 40_000)
    && close(pl.totalCost, 90_000) && close(pl.profit, 10_000) && close(pl.margin, 0.1),
    { alloc: [alloc(pre), alloc(album), alloc(promo)], pl });
  // 单曲企划 = 全额；旧存档无 totalRoyaltyAccrued 回退 totalRoyalties；无 project / 无成本安全
  const singleProj = { id: 'p_single', type: 'single', totalCost: 25_000 } as unknown as Project; s.projects.push(singleProj);
  const legacy = { id: 'legacy', artistId: s.artists[0].id, projectId: 'p_single', launched: true, kind: 'single', title: 'legacy', releaseYear: 2020, totalRevenue: 1_000, totalCost: 400, totalRoyalties: 200 } as unknown as Release;
  s.releases.push(legacy);
  const legacyPL = releaseFullyLoadedPL(s, legacy);
  const orphan = { id: 'orphan', artistId: s.artists[0].id, projectId: 'nope', launched: true, totalRevenue: 0, totalCost: 500, totalRoyalties: 0 } as unknown as Release;
  const orphanPL = releaseFullyLoadedPL(s, orphan);
  const noAccruedButRoyalties = { ...legacy, id: 'legacy2' } as Release;
  check('回退与边界：单曲企划录制成本 100% 计入；旧存档缺 totalRoyaltyAccrued 时回退 totalRoyalties；无企划项目录制分摊 0；零收入时 margin=0、亏损为负；运营成本 500 全部计入',
    close(releaseAllocatedProductionCost(s, legacy), 25_000) && close(legacyPL.royaltyCost, 200) && close(legacyPL.productionCost, 25_000) && close(legacyPL.totalCost, 25_600) && close(legacyPL.profit, 1_000 - 25_600) && close(legacyPL.margin, (1_000 - 25_600) / 1_000)
    && close(releaseAllocatedProductionCost(s, orphan), 0) && orphanPL.margin === 0 && close(orphanPL.profit, -500) && close(releaseFullyLoadedPL(s, noAccruedButRoyalties).royaltyCost, 200),
    { legacyPL, orphanPL });
}

/* 2) 真实发行：应计版税 / 录制分摊进入全成本；recoupment 不再让利润率虚高；作品页 70% 假象被修正 */
{
  const normal = simulateSingle(2020, 0, 10);
  if (normal.error) check('真实发行模拟（2020 单曲）', false, normal.error);
  else {
    const { d, p, rel } = normal;
    const full = releaseFullyLoadedPL(d, rel);
    const oldMargin = rel.totalRevenue > 0 ? (rel.totalRevenue - rel.totalCost) / rel.totalRevenue : 0;
    const expectTotal = rel.totalCost + (rel.totalRoyaltyAccrued ?? 0) + releaseAllocatedProductionCost(d, rel);
    check('真实发行一周结算：WeekMetrics.royaltyAccrued 写入且 Release.totalRoyaltyAccrued 累计；全成本 = 发行运营 + 应计版税 + 录制分摊（单曲企划 = project.totalCost）；原「收入−发行成本」虚高利润率 ≥ 50%，全成本利润率显著更低',
      (rel.metrics.royaltyAccrued ?? 0) > 0 && (rel.totalRoyaltyAccrued ?? 0) > 0 && close(full.totalCost, expectTotal, 0.01)
      && close(full.royaltyCost, rel.totalRoyaltyAccrued ?? 0, 0.01) && close(full.productionCost, p.totalCost, 0.01)
      && full.revenue > 0 && oldMargin > 0.5 && full.margin < oldMargin - 0.15 && full.margin > -0.5,
      { oldMarginPct: +(oldMargin * 100).toFixed(1), fullMarginPct: +(full.margin * 100).toFixed(1), totalRevenue: Math.round(rel.totalRevenue), ops: Math.round(rel.totalCost), royaltyAccrued: Math.round(rel.totalRoyaltyAccrued ?? 0), prod: Math.round(full.productionCost), totalRoyaltiesCash: Math.round(rel.totalRoyalties), totalRoyaltyAccrued: Math.round(rel.totalRoyaltyAccrued ?? 0) });
  }
  // recoupment：预付 500 万美元，艺人版税全部抵扣 → 现金版税 totalRoyalties 远小于应计版税 totalRoyaltyAccrued
  const recoup = simulateSingle(2020, 5_000_000, 4);
  if (recoup.error) check('recoupment 全成本口径模拟', false, recoup.error);
  else {
    const { d, rel } = recoup;
    const full = releaseFullyLoadedPL(d, rel);
    const diff = (rel.totalRoyaltyAccrued ?? 0) - (rel.totalRoyalties ?? 0);
    check('recoupment：艺人预付 500 万美元时现金版税因抵扣大幅减少（totalRoyalties < totalRoyaltyAccrued），但全成本 P&L 仍按全额应计版税计提（full.royaltyCost = totalRoyaltyAccrued），不因预付抵扣而虚增作品利润',
      diff > 100 && (rel.totalRoyalties ?? 0) < (rel.totalRoyaltyAccrued ?? 0) && close(full.royaltyCost, rel.totalRoyaltyAccrued ?? 0, 0.01)
      && close(full.profit, rel.totalRevenue - rel.totalCost - (rel.totalRoyaltyAccrued ?? 0) - full.productionCost, 0.01),
      { diff: Math.round(diff), cashRoyalties: Math.round(rel.totalRoyalties), accrued: Math.round(rel.totalRoyaltyAccrued ?? 0), revenue: Math.round(rel.totalRevenue), fullMarginPct: +(full.margin * 100).toFixed(1) });
  }
  // 1995 CD 时代同样修正（应计版税约 39% 收入，70%+ → 约 28%）
  const y95 = simulateSingle(1995, 0, 10);
  if (y95.error) check('1995 单曲全成本口径模拟', false, y95.error);
  else {
    const { d, rel } = y95;
    const full = releaseFullyLoadedPL(d, rel);
    const oldMargin = rel.totalRevenue > 0 ? (rel.totalRevenue - rel.totalCost) / rel.totalRevenue : 0;
    check('1995 CD 单曲：旧口径利润率 ≥ 55%，全成本口径加入应计版税（艺人 18% + 词曲/制作人）与录制分摊后降至合理贡献利润区间（显著低于旧值且小于 55%）',
      oldMargin >= 0.55 && full.margin < 0.55 && full.margin === full.profit / full.revenue && full.royaltyCost / full.revenue > 0.25,
      { oldMarginPct: +(oldMargin * 100).toFixed(1), fullMarginPct: +(full.margin * 100).toFixed(1), royaltySharePct: +(full.royaltyCost / full.revenue * 100).toFixed(1), revenue: Math.round(full.revenue), totalCost: Math.round(full.totalCost) });
  }
}

/* 3) 多作品共享专辑企划：单曲 + 专辑均摊录制成本，且总和不重复 */
{
  const d = setup(2020);
  const a = d.artists[0];
  const pr = createProjectAction(d, { artistId: a.id, type: 'album', title: 'r81 共享企划专辑', genre: 'pop', theme: '爱情', producerId: d.producers[0].id, studioTier: 1, ghostWriter: false, approach: 'standard', explicitPlan: 'clean', trackCount: 8 });
  if (!pr.ok) check('共享专辑企划模拟', false, pr.error);
  else {
    const p = d.projects.find((x) => x.id === pr.projectId)!;
    for (let i = 0; i < 50 && p.status === 'recording'; i++) advanceWeek(d);
    masterProjectAction(d, p.id);
    const sr = releaseSingleAction(d, p.id, p.tracks[0].id, { salesPlan: 'wide', streaming: true, campaignAuto: true });
    const sr2 = releaseSingleAction(d, p.id, p.tracks[1].id, { salesPlan: 'wide', streaming: true, campaignAuto: true });
    advanceWeek(d); // 两首先行单曲上线（launched）
    const rels2 = [sr, sr2].filter((x) => x.ok && x.releaseId).map((x) => d.releases.find((r) => r.id === x.releaseId)!).filter((r) => r.launched);
    const allocs2 = rels2.map((r) => releaseAllocatedProductionCost(d, r));
    const alb = releaseAlbumAction(d, p.id, { campaignAuto: true });
    const albRel = alb.ok && alb.releaseId ? d.releases.find((r) => r.id === alb.releaseId)! : undefined;
    if (albRel) advanceWeek(d); // 专辑上线
    const rels3 = [sr, sr2].filter((x) => x.ok && x.releaseId).map((x) => d.releases.find((r) => r.id === x.releaseId)!).concat(albRel ? [d.releases.find((r) => r.id === albRel.id)!] : []).filter((r) => r.launched);
    const allocs3 = rels3.map((r) => releaseAllocatedProductionCost(d, r));
    check('多作品共享企划：同一 8 首专辑企划先发 2 首单曲时，每首按已上线作品数均摊录制成本（2 首各 1/2，合计 = project.totalCost）；专辑上线后三者各 1/3、合计仍 = project.totalCost（不重复）',
      rels2.length === 2 && p.totalCost > 0 && allocs2.length === 2 && close(allocs2[0], p.totalCost / 2, 0.01) && close(allocs2[0] + allocs2[1], p.totalCost, 0.01)
      && !!albRel && rels3.length === 3 && allocs3.every((x) => close(x, p.totalCost / 3, 0.01)) && close(allocs3.reduce((t, x) => t + x, 0), p.totalCost, 0.01),
      { rels2: rels2.length, allocs2, albumOk: !!albRel, rels3: rels3.length, allocs3, projectCost: Math.round(p.totalCost) });
  }
}

console.log(`\n==== r81 结果：${oks} PASS / ${fails} FAIL ====`);
if (fails > 0) process.exit(1);
