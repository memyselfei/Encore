/* r47 自查回归：跨系统交互 & 财报恒等 & 难度系数生效 & 全并购边界 & 幽灵功能清理后的稳定性
 * 运行：quicktest-run.mjs r47test */
import { newGame, advanceWeek, emptyFinanceReport } from '../src/game/sim';
import * as A from '../src/game/actions';
import { demandForType } from '../src/game/artists';
import { acquireTarget, acquisitionTargets } from '../src/game/acquisition';
import { computeIndustryStandings, computeRivalLabelSummaries } from '../src/game/rivalsview';
import { rivalCompetitionInfo, rivalCompanyTierCounts } from '../src/game/rivals';
import { weekLineFromReport, lineTotals } from '../src/game/finreport';
import { refundOrphanRadioPlans } from '../src/game/radiopromo';
import { startIdolShow } from '../src/game/companyplus';
import { applyEffects } from '../src/game/events';
import { stateRng } from '../src/game/rng';
import type { GameState, FinanceReport } from '../src/game/types';

let fails = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { console.log(`${cond ? 'OK ' : 'FAIL'} ${name}${extra !== undefined ? ' :: ' + JSON.stringify(extra) : ''}`); if (!cond) fails++; };
const near = (a: number, b: number, eps = 0.05) => Math.abs(a - b) <= eps + Math.max(Math.abs(a), Math.abs(b)) * 1e-9;

function signAuto(d: GameState, n = 2): void {
  for (let i = 0; i < n && d.scoutPool.length; i++) {
    const cand = d.scoutPool.find((c) => !d.artists.some((a) => a.name === c.artist.name)) ?? d.scoutPool[0];
    if (!cand) break;
    const terms: any = demandForType(cand, 'full360');
    let r: any = null;
    for (const mult of [1.4, 2.0, 2.8]) { r = A.signArtistAction(d, cand.id, { ...terms, advance: Math.max(500, Math.round(terms.advance * mult / 500) * 500) }); if (r.ok) break; }
    if (r?.ok) {
      const a = d.artists[d.artists.length - 1];
      a.autoProduce = true; a.policy = 'balanced';
      a.energy = 100; a.stress = 0;
      a.contract.endAbsWeek = Math.max(a.contract.endAbsWeek, d.date.absWeek + 25 * 52);
    }
  }
}

/* ============ 1) 全并购边界（r46 遗留软锁：全部收购后 refreshRivals 抛错） ============ */
{
  const d = newGame({ companyName: '全并购', color: '#2f6f68', logo: 0, startYear: 1995, difficulty: 'sandbox', seed: 4731 });
  d.label.cash = 1e15;
  let acquired = 0;
  for (let guard = 0; guard < 200; guard++) {
    const t = acquisitionTargets(d).find((x) => x.kind === 'label');
    if (!t) break;
    if (acquireTarget(d, t.id).ok) acquired += 1; else break;
  }
  d.rivals.dominance = 0.8;
  let threw = '';
  for (let i = 0; i < 6; i++) { try { advanceWeek(d); } catch (e: any) { threw = String(e?.message ?? e); break; } }
  check('全并购边界：收购全部对手公司（≥56 家）后推进多周不再抛错/软锁，对手公司/作品清零', acquired >= 56 && d.rivals.labels.length === 0 && !threw && d.rivals.activeSingles.length === 0 && d.rivals.activeAlbums.length === 0, { acquired, left: d.rivals.labels.length, threw });
  const st = computeIndustryStandings(d);
  const sm = computeRivalLabelSummaries(d, st);
  const info = rivalCompetitionInfo(d);
  check('全并购后行业榜只剩玩家、公司摘要为空、军备压力按信号 0 回落', st.length === 1 && st[0].isPlayer && sm.length === 0 && info.dominance < 0.8 * Math.pow(0.84, 5) + 1e-6 && d.charts.lastSingles.length === 100 && d.charts.lastAlbums.length === 200, { n: st.length, dom: +info.dominance.toFixed(4), boostPct: info.boostPct });
}

/* ============ 2) 难度修正：成本系数 / 收入系数 / 对手强度系数真正生效且账目对平 ============ */
{
  const base = newGame({ companyName: '难度基准', color: '#2f6f68', logo: 0, startYear: 1995, difficulty: 'normal', seed: 4732 });
  base.label.cash = 3_000_000;
  base.radioMarket.owned.push({ id: 'own_test', name: '测试电台', tier: 1, tierName: '区域', price: 0, acquiredAbsWeek: 0, weeklyAdIncome: 10000 });
  const make = (diff: 'normal' | 'easy' | 'hard') => { const c = JSON.parse(JSON.stringify(base)) as GameState; c.difficulty = diff; return c; };
  const dn = make('normal'), de = make('easy'), dh = make('hard');
  advanceWeek(dn); advanceWeek(de); advanceWeek(dh);
  const rn = dn.finance.lastWeek!, re = de.finance.lastWeek!, rh = dh.finance.lastWeek!;
  check('难度成本系数生效：轻松成本 ×0.94、硬核成本 ×1.08（标准周成本为基准）', rn.costTotal > 0 && near(re.costTotal, rn.costTotal * 0.94) && near(rh.costTotal, rn.costTotal * 1.08), { normal: +rn.costTotal.toFixed(2), easy: +re.costTotal.toFixed(2), hard: +rh.costTotal.toFixed(2) });
  check('难度收入系数生效并作用于细项：轻松收入 ×1.12、硬核 ×0.92（电台广告 10000 → 11200 / 9200）', near(rn.revenueTotal, 10000) && near(re.revenueTotal, 11200) && near(rh.revenueTotal, 9200) && near(re.radioAdRevenue, 11200) && near(rh.radioAdRevenue, 9200), { normal: rn.revenueTotal, easy: re.revenueTotal, hard: rh.revenueTotal, easyRadioAd: re.radioAdRevenue });
  const lineOk = [rn, re, rh].every((r) => {
    const l = lineTotals(weekLineFromReport(r));
    const dv = r.divisions.management.revenue + r.divisions.label.revenue + r.divisions.corporate.revenue;
    const dc = r.divisions.management.costs + r.divisions.label.costs + r.divisions.corporate.costs;
    return near(l.revSum, r.revenueTotal, 2) && near(l.costSum, r.costTotal, 2) && near(dv, r.revenueTotal, 2) && near(dc, r.costTotal, 2) && near(r.cashEnd, r.cashStart + r.net, 0.01);
  });
  check('难度缩放后详细财报各分项/事业部合计仍与总账对平，现金 = 周初 + 净额', lineOk, { easyOtherCost: weekLineFromReport(re).otherCosts, easyDivProf: re.divisions.corporate.profit });

  // 对手强度系数 rivalMult：同一状态切难度推进一周，对手作品点数之比 = 0.88 / 1.10
  const rb = newGame({ companyName: '对手系数', color: '#2f6f68', logo: 0, startYear: 1995, difficulty: 'normal', seed: 4733 });
  const mk = (diff: 'normal' | 'easy' | 'hard') => { const c = JSON.parse(JSON.stringify(rb)) as GameState; c.difficulty = diff; return c; };
  const r0 = mk('normal'), r1 = mk('easy'), r2 = mk('hard');
  advanceWeek(r0); advanceWeek(r1); advanceWeek(r2);
  const sumPts = (g: GameState) => [...g.rivals.activeSingles, ...g.rivals.activeAlbums].reduce((t, x) => t + (x.isHoliday ? 0 : x.points), 0);
  const p0 = sumPts(r0), p1 = sumPts(r1), p2 = sumPts(r2);
  check('难度对手系数生效：轻松对手点数 ×0.88、硬核 ×1.10（标准为基准）', p0 > 0 && near(p1 / p0, 0.88, 1e-3) && near(p2 / p0, 1.10, 1e-3), { easyRatio: +(p1 / p0).toFixed(4), hardRatio: +(p2 / p0).toFixed(4) });
}

/* ============ 3) 财务恒等：自动托管长跑（自动立项/发行/巡演/周边/续约/选秀/拍台退款等）每周报表 ↔ 现金 ↔ 累计口径完全一致 ============ */
{
  const d = newGame({ companyName: '财报恒等', color: '#2f6f68', logo: 0, startYear: 1995, difficulty: 'sandbox', seed: 4734 });
  d.label.cash += 40_000_000; d.label.fame = 55;
  signAuto(d, 3);
  A.setMasterAutopilot(d, true);
  d.automation.autoRenew = true; d.automation.autoTour = true; d.automation.defaultProducePlan = 'album';
  let mismatches = 0, lineMismatches = 0, divMismatches = 0;
  let firstBad = '';
  let weeks = 0, idolStarted = false, autoProjectWeeks = 0, merchWeeks = 0, prodigyAtEnd = 0;
  for (let w = 0; w < 70; w++) {
    const sc = d.date.year === 1995 ? 1 : 1; void sc;
    if (d.label.cash < 3_000_000) d.label.cash += 8_000_000;
    if (!idolStarted && w === 30) { const r = startIdolShow(d, stateRng(d), 1); idolStarted = r.ok; }
    const cashBefore = d.label.cash, revBefore = d.label.totalRevenue, costBefore = d.label.totalCosts;
    advanceWeek(d); weeks += 1;
    const rep = d.finance.lastWeek!;
    const eps = 0.05;
    const preRev = rep.preWeekRevenue ?? 0, preCost = rep.preWeekCosts ?? 0;
    // r64：周前一次性操作在 advanceWeek 前已改变现金/累计收支；报表把它们并入本期，因此从“上周收盘”起算：
    // 现金末值仍等于实际现金；本周现金变动 = 本期净额 - 周前操作净额；累计增量 = 报表 - 周前操作。
    const okNet = Math.abs(rep.net - (rep.revenueTotal - rep.costTotal)) < eps;
    const okCash = Math.abs(rep.cashEnd - d.label.cash) < eps && Math.abs(rep.cashStart + rep.net - rep.cashEnd) < eps
      && Math.abs((d.label.cash - cashBefore) - (rep.net - (preRev - preCost))) < eps;
    const okTotals = Math.abs((d.label.totalRevenue - revBefore) - (rep.revenueTotal - preRev)) < eps && Math.abs((d.label.totalCosts - costBefore) - (rep.costTotal - preCost)) < eps;
    if (!(okNet && okCash && okTotals)) { mismatches++; if (!firstBad) firstBad = `${rep.year}W${rep.week} netDiff=${(d.label.cash - cashBefore - rep.net).toFixed(2)} startDiff=${(rep.cashStart - cashBefore).toFixed(2)}`; }
    const line = weekLineFromReport(rep); const lt = lineTotals(line);
    if (Math.abs(lt.revSum - rep.revenueTotal) > 12 || Math.abs(lt.costSum - rep.costTotal) > 12) lineMismatches++;
    const dv = rep.divisions.management.revenue + rep.divisions.label.revenue + rep.divisions.corporate.revenue;
    const dc = rep.divisions.management.costs + rep.divisions.label.costs + rep.divisions.corporate.costs;
    if (Math.abs(dv - rep.revenueTotal) > 1 || Math.abs(dc - rep.costTotal) > 1) divMismatches++;
    if (d.projects.length && rep.production > 0) autoProjectWeeks++;
    if (rep.manufacturing > 0) merchWeeks++;
    if (d.gameOver) break;
  }
  prodigyAtEnd = d.rivals.artists.filter((a) => a.prodigy).length;
  check(`自动托管 ${weeks} 周财务恒等：每周 净额=收入-成本、周初现金=上周现金、现金变动=净额、累计收入/成本增量=报表收入/成本（0 周偏差）`, weeks >= 60 && mismatches === 0, { weeks, mismatches, firstBad });
  check('详细财报细项之和与总账对平、三大事业部收入/成本合计与总账一致（含自动立项/周边备货/偶像选秀等新入账路径）', lineMismatches === 0 && divMismatches === 0 && idolStarted && autoProjectWeeks > 0, { lineMismatches, divMismatches, idolStarted, autoProjectWeeks, merchWeeks });
  check('长跑仍保持行业多样性：随机梯队对手公司全部存活/被并后无幽灵引用，紫微星持续出现但数量受控', d.rivals.labels.length >= 40 && d.rivals.artists.some((a) => a.prodigy) && prodigyAtEnd <= 25 && rivalCompanyTierCounts(d.rivals.labels)[3] >= 1, { labels: d.rivals.labels.length, prodigies: prodigyAtEnd, cash: Math.round(d.label.cash) });
}

/* ============ 4) 事件 / 拍台退款 入账口径 ============ */
{
  const d = newGame({ companyName: '事件入账', color: '#2f6f68', logo: 0, startYear: 1995, difficulty: 'normal', seed: 4735 });
  const rep: FinanceReport = emptyFinanceReport(1995, 1, 0, d.label.cash);
  const cash0 = d.label.cash;
  applyEffects(d, [{ kind: 'cash', amount: -1200 }, { kind: 'cash', amount: 300 }], undefined, rep);
  const okReport = rep.otherCosts === 1200 && rep.costTotal === 1200 && rep.revenueTotal === 300 && rep.divisions.corporate.costs === 1200 && rep.divisions.corporate.revenue === 300 && d.label.cash === cash0 && d.label.totalCosts === 0;
  applyEffects(d, [{ kind: 'cash', amount: -100 }]);
  check('事件收支：带报表（周推进自动结算）记入公司总部其他费用/收入且不直接改现金；无报表（玩家手动拍板）仍直接入账', okReport && d.label.cash === cash0 - 100 && d.label.totalCosts === 100, { okReport, cash: d.label.cash - cash0 });

  const st: any = { releases: [{ id: 'r1', artistId: 'gone', totalCost: 5000, soldCatalog: true, usRadio: { plan: { cost: 400 }, promotedUntilAbs: 0 } }], artists: [] };
  const mrep: any = { promotion: 1000, costTotal: 2000, divisions: { label: { costs: 1500 } } };
  const n = refundOrphanRadioPlans(st, mrep);
  check('拍台退款（周内孤儿预约）：冲减当周宣传成本/总成本/唱片事业部成本并清预约，不直接改现金（随财报统一结算）', n === 1 && mrep.promotion === 600 && mrep.costTotal === 1600 && mrep.divisions.label.costs === 1100 && st.releases[0].totalCost === 4600 && st.releases[0].usRadio.plan === null && st.releases[0].usRadio.promotedUntilAbs === 0, { n, mrep, releaseCost: st.releases[0].totalCost });
}

console.log(fails === 0 ? '\nR47 ALL PASS' : `\nR47 FAILS: ${fails}`);
process.exit(fails ? 1 : 0);
