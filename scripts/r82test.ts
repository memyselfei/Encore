/* r82 回归：版权曲库投资与运营——市场生成/刷新、尽调与议价、三种融资、资本性收支、周结算、主动运营、退出与强平 */
import { newGame, advanceWeek } from '../src/game/sim';
import {
  CATALOG_ACTIONS, CATALOG_DEBT_LTV, CATALOG_DEBT_SPREAD, CATALOG_FUND_CARRY, CATALOG_FUND_HURDLE, CATALOG_FUND_MGMT_RATE,
  CATALOG_FUND_SHARE, CATALOG_MAX_HOLDINGS, CATALOG_OFFER_FEE, CATALOG_QUICK_SALE_FACTOR, CATALOG_SELL_FEE,
  catalogAcquireAction, catalogAcquireQuote, catalogActionQuote, catalogBenchmarkRate, catalogDdAction, catalogDdCost, catalogDebtRate,
  catalogEffectivePrice, catalogHoldingMetrics, catalogMarketMultiple, catalogNegotiatedDiscount, catalogPortfolioSummary, catalogReveal,
  catalogRuleSummary, catalogRunAction, catalogSaleProceeds, catalogSellHoldingAction, ensureCatalogState,
} from '../src/game/catalog';
import type { CatalogHolding, CatalogListing } from '../src/game/types';

let fails = 0, oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { if (cond) oks++; else fails++; console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`); };
const close = (a: number, b: number, eps = 0.01) => Math.abs(a - b) <= eps;
const roundTo = (v: number, u: number) => Math.round(v / u) * u;

function setup(year = 2020, seed = 8200, cash = 50_000_000) {
  const d = newGame({ companyName: 'r82曲库', color: '#2f6f68', logo: 0, startYear: year, difficulty: 'sandbox', seed });
  d.label.cash = cash;
  d.finance.ledger = { cash, costs: d.label.totalCosts ?? 0, revenue: d.label.totalRevenue ?? 0 };
  return d;
}

function cleanListing(over: Partial<CatalogListing> = {}): CatalogListing {
  const base: CatalogListing = {
    id: 'test-listing', cycle: 1, name: 'Test Catalog', icon: '💼', seller: '测试卖方', sellerType: 'indie', rights: 'both', genre: 'pop',
    eraFrom: 1980, eraTo: 1995, songs: 40, hits: 3, tier: 'premium', disclosedNps: 120_000, trueNps: 120_000, askMultiple: 16, askPrice: 1_920_000,
    trend: 0.01, concentration: 0.25, volatility: 0.04, hidden: { npsOverstatement: 0, hiddenLiability: 0, termination: false, terminationYears: 0, terminationShare: 0 },
    ddLevel: 0, description: '测试用干净曲库', expiresAbsWeek: 6,
  };
  return { ...base, ...over, hidden: { ...base.hidden, ...(over.hidden ?? {}) } } as CatalogListing;
}

function putListing(d: ReturnType<typeof setup>, l: CatalogListing) {
  const st = ensureCatalogState(d);
  st.nextRefreshAbsWeek = d.date.absWeek + 6;
  st.listings = [l];
  return st;
}

/* 1) 市场生成 / 刷新 / 确定性 */
{
  const d = setup(2020, 8200);
  const st = ensureCatalogState(d);
  check('新游戏初始化曲库市场：首批 4 档、周期 1、下次刷新 +6 周；每档有正 NPS/要价、披露 NPS ≥ 真实 NPS、隐藏字段合法、ID 唯一',
    st.cycle === 1 && st.listings.length === 4 && new Set(st.listings.map((x) => x.id)).size === 4 && st.nextRefreshAbsWeek === 6
    && st.listings.every((l) => l.trueNps > 0 && l.askPrice >= 1000 && l.disclosedNps >= l.trueNps - 1e-6 && l.ddLevel === 0 && l.hidden.npsOverstatement >= 0 && l.hidden.npsOverstatement <= 0.3 && l.askMultiple >= 4),
    st.listings.map((l) => ({ name: l.name, tier: l.tier, rights: l.rights, ask: l.askPrice, nps: l.trueNps, over: l.hidden.npsOverstatement })));
  const d2 = setup(2020, 8200);
  const st2 = ensureCatalogState(d2);
  check('市场生成确定性：同 seed/年份/周期生成完全相同的标的',
    JSON.stringify(st.listings) === JSON.stringify(st2.listings));
  // 买空市场不会立刻刷新；第 6 周才刷新
  st.listings = [];
  ensureCatalogState(d);
  const beforeRefresh = st.cycle;
  while (d.date.absWeek < 5) advanceWeek(d);
  ensureCatalogState(d);
  const before6 = st.cycle;
  advanceWeek(d); // absWeek 6
  ensureCatalogState(d);
  check('市场刷新节奏：买空后不会立刻补货，第 6 周才刷新下一期（周期 +1、重新 4 档）',
    beforeRefresh === 1 && before6 === 1 && st.cycle === 2 && st.listings.length === 4 && st.nextRefreshAbsWeek === 12,
    { cycle: st.cycle, listings: st.listings.length, next: st.nextRefreshAbsWeek });
  // 旧存档缺省初始化
  const old = setup(1995, 8210);
  delete (old as any).catalogInvest;
  const init = ensureCatalogState(old);
  check('旧存档兼容：缺 catalogInvest 时懒初始化并生成市场，所有持仓/已实现数组就绪',
    init.listings.length === 4 && Array.isArray(init.holdings) && Array.isArray(init.realized) && init.cycle === 1);
}

/* 2) 利率 / 估值倍数 / 规则 */
{
  const m2021 = catalogMarketMultiple(2021, 'publishing', 'iconic', 0.2, 0.04);
  const m2024 = catalogMarketMultiple(2024, 'publishing', 'iconic', 0.2, 0.04);
  const mConc = catalogMarketMultiple(2026, 'master', 'premium', 0.65, 0.02);
  const mClean = catalogMarketMultiple(2026, 'master', 'premium', 0.25, 0.02);
  const mTrend = catalogMarketMultiple(2026, 'master', 'standard', 0.25, 0.06);
  const mFlat = catalogMarketMultiple(2026, 'master', 'standard', 0.25, 0);
  check('估值倍数：2021 低利率峰值 > 2024–2026 加息后；同条件下集中度 65% 低于 25%；趋势 +6% 高于 0；出版经典 2021 > 24×',
    m2021 > m2024 && m2021 > 24 && mConc < mClean && mTrend > mFlat && catalogMarketMultiple(2026, 'master', 'standard', 0.25, 0) >= 12,
    { m2021, m2024, mConc, mClean, mTrend, mFlat });
  check('利率与贷款定价：2020 基准 0.125% 被 4% 贷款下限托底 / 贷款 4.0%；2026 基准 4.125% / 贷款 7.6%；1980 基准 13.5% / 贷款封顶 16%；1950 贷款 5%',
    close(catalogBenchmarkRate(2020), 0.00125, 1e-9) && close(catalogDebtRate(2020), 0.04, 1e-9)
    && close(catalogBenchmarkRate(2026), 0.04125, 1e-9) && close(catalogDebtRate(2026), 0.076, 1e-9)
    && close(catalogDebtRate(1980), 0.16, 1e-9) && close(catalogDebtRate(1950), 0.05, 1e-9),
    { r2020: catalogDebtRate(2020), r2026: catalogDebtRate(2026), r1980: catalogDebtRate(1980), r1950: catalogDebtRate(1950) });
  const rule = catalogRuleSummary(2026);
  check('规则摘要包含曲库/尽调/基金/贷款/主动运营关键口径', rule.includes('6 周') && rule.includes('8% hurdle') && rule.includes('15% carry') && rule.includes('§203/304') && rule.includes('5 年 bullet'));
}

/* 3) 尽调、信息披露与议价 */
{
  const d = setup(2020, 8220);
  const l = cleanListing({
    askPrice: 2_000_000, askMultiple: 16, disclosedNps: 125_000, trueNps: 100_000,
    hidden: { npsOverstatement: 0.25, hiddenLiability: 200_000, termination: true, terminationYears: 7, terminationShare: 0.45 },
  });
  putListing(d, l);
  const r0 = catalogReveal(l);
  const dd1Cost = catalogDdCost(d, l);
  const cash0 = d.label.cash;
  const a1 = catalogDdAction(d, l.id);
  const level1 = l.ddLevel;
  const r1 = catalogReveal(l);
  const dd2Cost = catalogDdCost(d, l);
  const a2 = catalogDdAction(d, l.id);
  const level2 = l.ddLevel;
  const r2 = catalogReveal(l);
  const a3 = catalogDdAction(d, l.id);
  const disc = catalogNegotiatedDiscount(l);
  const eff = catalogEffectivePrice(d, l);
  check('尽调：初步费用 0.25% 要价（≥ $1500）、全面追加 0.75%（≥ $6000），分别扣现金并计入 totalCosts；DD1 只给区间/红旗，DD2 揭示精确 NPS/隐藏负债/终止权；第三次重复尽调被拒',
    r0.overstatement === 'unknown' && a1.ok && dd1Cost === 5000 && level1 === 1 && r1.exactNps === undefined && r1.npsLow === 90000 && r1.npsHigh === 110000 && r1.overstatement === 'suspected' && r1.liability === 'possible' && r1.termination === 'possible'
    && a2.ok && dd2Cost === 15000 && level2 === 2 && r2.exactNps === 100000 && r2.overstatement === 'confirmed' && r2.liability === 'confirmed' && r2.termination === 'confirmed'
    && !a3.ok && close(cash0 - d.label.cash, dd1Cost + dd2Cost, 0.01) && close(d.label.totalCosts, dd1Cost + dd2Cost, 0.01),
    { dd1Cost, dd2Cost, r1, r2, cashSpent: cash0 - d.label.cash, totalCosts: d.label.totalCosts });
  check('全面尽调后议价：基础 4% + 虚高 15% + 隐藏负债 10% + 终止权 6% = 上限 24%，成交价 $2M → $1.52M，倍数降至 15.2× 真实 NPS',
    close(disc, 0.24, 1e-9) && eff === 1_520_000 && close(eff / l.trueNps, 15.2, 0.01),
    { disc, eff, trueMultiple: eff / l.trueNps });
  // 干净标的 DD2 只降 4%，DD1 降 2%
  const clean = cleanListing({ askPrice: 1_000_000, askMultiple: 10 });
  check('干净标的：DD1 议价 2%、DD2 基础议价 4%、未做尽调无议价',
    catalogEffectivePrice(setup(), { ...clean, ddLevel: 0 }) === 1_000_000 && catalogEffectivePrice(setup(), { ...clean, ddLevel: 1 }) === 980_000 && catalogEffectivePrice(setup(), { ...clean, ddLevel: 2 }) === 960_000,
    { d0: catalogEffectivePrice(setup(), { ...clean, ddLevel: 0 }), d1: catalogEffectivePrice(setup(), { ...clean, ddLevel: 1 }), d2: catalogEffectivePrice(setup(), { ...clean, ddLevel: 2 }) });
  // 现金不足无法尽调
  const poor = setup(2020, 8221, 1000);
  putListing(poor, cleanListing({ id: 'dd-poor', askPrice: 2_000_000 }));
  const pa = catalogDdAction(poor, 'dd-poor');
  check('现金不足时尽调被拒且不扣款', !pa.ok && poor.label.cash === 1000 && poor.catalogInvest!.listings[0].ddLevel === 0, pa);
}

/* 4) 三种融资方式的报价与收购：全现金 / 基金 60/40 / 50% 贷款 */
{
  const listing = cleanListing({ id: 'acq-test', askPrice: 2_000_000, disclosedNps: 120_000, trueNps: 120_000, ddLevel: 2 });
  const dCash = setup(2020, 8230);
  const qCash = catalogAcquireQuote(dCash, listing, 'cash');
  const qFund = catalogAcquireQuote(dCash, listing, 'fund');
  const qDebt = catalogAcquireQuote(dCash, listing, 'debt');
  check('收购报价：DD2 议价后 $1.92M；全现金首付 = 价 + 2% 交割费；基金首付 = 60% 价 + 交割费，基金出资 40%；贷款首付 = 50% 价 + 交割费，债务 50% 价、利率 4.0%',
    qCash.price === 1_920_000 && qCash.closingCost === 38_400 && qCash.upfront === 1_958_400 && qCash.debt === 0 && qCash.fundCapital === 0
    && qFund.fundShare === CATALOG_FUND_SHARE && qFund.fundCapital === 768_000 && qFund.equityAsset === 1_152_000 && qFund.upfront === 1_190_400
    && qDebt.debt === 960_000 && qDebt.equityAsset === 960_000 && qDebt.upfront === 998_400 && close(qDebt.debtRate, 0.04, 1e-9),
    { qCash, qFund, qDebt });
  putListing(dCash, listing);
  const c0 = dCash.label.cash, tc0 = dCash.label.totalCosts;
  const res = catalogAcquireAction(dCash, 'acq-test', 'cash');
  const h = dCash.catalogInvest!.holdings[0];
  check('全现金收购：现金减少 = 成交价 + 交割费（$1,958,400），totalCosts 只增加交割费 $38,400（收购款资本性支出不计经营成本）；持仓记录入场倍数 16×、当前年化 NPS $120K、DD2 无隐藏负债',
    res.ok && close(c0 - dCash.label.cash, 1_958_400, 0.01) && close(dCash.label.totalCosts - tc0, 38_400, 0.01)
    && dCash.catalogInvest!.listings.length === 0 && !!h && close(h.equityInvested, 1_958_400, 0.01) && h.debt === 0 && h.fundShare === 0 && close(h.currentAnnualNps, 120_000, 0.01) && close(h.entryMultiple, 16, 0.01) && h.weeksHeld === 0 && h.terminationAbsWeek === undefined,
    { res, cashSpent: c0 - dCash.label.cash, totalCostsDelta: dCash.label.totalCosts - tc0, h: { price: h?.purchasePrice, equity: h?.equityInvested, entry: h?.entryMultiple } });
  // 未全面尽调：隐藏负债立即支付 + 真实 NPS 低于披露 + 终止权写入
  const risky = cleanListing({ id: 'risky', askPrice: 2_000_000, askMultiple: 16, disclosedNps: 125_000, trueNps: 100_000, ddLevel: 0, hidden: { npsOverstatement: 0.25, hiddenLiability: 200_000, termination: true, terminationYears: 6, terminationShare: 0.4 } });
  const dRisk = setup(2020, 8231);
  putListing(dRisk, risky);
  const cr0 = dRisk.label.cash, tr0 = dRisk.label.totalCosts;
  const rr = catalogAcquireAction(dRisk, 'risky', 'cash');
  const hr = dRisk.catalogInvest!.holdings[0];
  check('未全面尽调收购：隐藏负债 $200K 交割即扣、计入 totalCosts；真实年化 NPS $100K（非披露 $125K）；终止权 6 年后触发写入持仓；成交价仍按未议价 $2M',
    rr.ok && close(cr0 - dRisk.label.cash, 2_000_000 + 40_000 + 200_000, 0.01) && close(dRisk.label.totalCosts - tr0, 40_000 + 200_000, 0.01)
    && hr.purchasePrice === 2_000_000 && close(hr.currentAnnualNps, 100_000, 0.01) && close(hr.baseAnnualNps, 100_000, 0.01) && close(hr.entryMultiple, 20, 0.01)
    && hr.terminationAbsWeek === 6 * 52 && close(hr.terminationShare ?? 0, 0.4, 1e-9) && hr.totalExtraLoss === 200_000 && rr.message?.includes('未披露') === true && rr.message?.includes('终止权') === true,
    { rr, h: { price: hr.purchasePrice, nps: hr.currentAnnualNps, term: hr.terminationAbsWeek, extra: hr.totalExtraLoss } });
  // 基金
  const dFund = setup(2020, 8232);
  putListing(dFund, cleanListing({ id: 'fund-test', askPrice: 2_000_000, ddLevel: 2 }));
  const cf = dFund.label.cash;
  const rf = catalogAcquireAction(dFund, 'fund-test', 'fund');
  const hf = dFund.catalogInvest!.holdings[0];
  check('基金联合投资：首付 $1,190,400（60% 价 + 交割费），基金出资 $768,000（40%），持仓 fundShare=40%、无债务',
    rf.ok && close(cf - dFund.label.cash, 1_190_400, 0.01) && hf.fundShare === 0.4 && close(hf.fundCapital, 768_000, 0.01) && hf.debt === 0 && hf.fundingMode === 'fund',
    { cashSpent: cf - dFund.label.cash, fundShare: hf.fundShare, fundCapital: hf.fundCapital });
  // 贷款
  const dDebt = setup(2020, 8233);
  putListing(dDebt, cleanListing({ id: 'debt-test', askPrice: 2_000_000, ddLevel: 2 }));
  const cd = dDebt.label.cash;
  const rd = catalogAcquireAction(dDebt, 'debt-test', 'debt');
  const hd = dDebt.catalogInvest!.holdings[0];
  check('曲库抵押贷款收购：首付 $998,400（50% 价 + 交割费），贷款 $960,000（LTV 50%），年利率 4.0%，260 周到期',
    rd.ok && close(cd - dDebt.label.cash, 998_400, 0.01) && hd.debt === 960_000 && close(hd.debtRate, 0.04, 1e-9) && hd.debtDueAbsWeek === 260 && hd.fundingMode === 'debt' && close(hd.equityInvested, 998_400, 0.01),
    { cashSpent: cd - dDebt.label.cash, h: { debt: hd.debt, rate: hd.debtRate, due: hd.debtDueAbsWeek } });
  // 现金不足 / 持仓上限
  const dBroke = setup(2020, 8234, 100_000);
  putListing(dBroke, cleanListing({ id: 'broke', askPrice: 2_000_000, ddLevel: 2 }));
  const rBroke = catalogAcquireAction(dBroke, 'broke', 'cash');
  const dFull = setup(2020, 8235);
  const stFull = putListing(dFull, cleanListing({ id: 'full', askPrice: 2_000_000, ddLevel: 2 }));
  for (let i = 0; i < CATALOG_MAX_HOLDINGS; i++) stFull.holdings.push({ ...(hf as CatalogHolding), id: `fake${i}`, name: `Fake ${i}` });
  const rFull = catalogAcquireAction(dFull, 'full', 'cash');
  check('收购约束：现金不足被拒且不扣款；持仓达上限 24 档后拒绝新收购', !rBroke.ok && dBroke.label.cash === 100_000 && !rFull.ok && rFull.error?.includes('上限') === true, { rBroke, rFull });
}

/* 5) 周结算：收入入报表、基金费、贷款利息、资本性收支不污染经营成本/收入 */
{
  // 全现金：首周结算验证报表 & 现金恒等
  const d = setup(2020, 8240);
  const listing = cleanListing({ id: 'week-cash', askPrice: 1_000_000, trueNps: 104_000, disclosedNps: 104_000, trend: 0, volatility: 0, ddLevel: 2 });
  putListing(d, listing);
  const cashInit = d.label.cash;
  catalogAcquireAction(d, 'week-cash', 'cash'); // price 960k, closing 19.2k, upfront 979.2k; currentNps 104k
  const cashAfterAction = d.label.cash;
  advanceWeek(d); const rep = d.finance.lastWeek!;
  const h = d.catalogInvest!.holdings[0];
  // 第 2 周（absWeek 1→2? newGame week 1 abs 0; after 1 advance date.week=2, week=2, seasonal 1）=> income = 104000/52 * season * noise
  // 注意：r64 以“上周收盘”为基线——收购资产是资本性支出（不进经营成本/收入），交割费才是当期费用；另有每周固定租金等正常经营成本。
  const expBase = 104_000 / 52;
  check('全现金周结算：曲库净收入计入 report.catalogIncome/salesRevenue/revenueTotal/label 收入，约为年化 NPS/52（季节与 ±2% 微波动内）；期初现金仅被资产收购款 960K 调低，交割费 19.2K 进入其他费用，收购款未进经营成本，现金 = 期初 + 经营净额',
    rep.catalogIncome! > expBase * 0.95 && rep.catalogIncome! < expBase * 1.08 && close(rep.salesRevenue - rep.catalogIncome!, 0, 0.01)
    && close(h.totalIncome, rep.catalogIncome!, 0.01)
    && close(rep.cashStart, cashInit - 960_000, 0.01) && close(rep.otherCosts, 19_200, 0.01) && rep.preWeekCosts === 19_200
    && close(rep.cashEnd, rep.cashStart + rep.net + (rep.assetSales ?? 0), 0.01)
    && close(d.label.cash, rep.cashStart + rep.net, 0.05)
    && rep.net > rep.catalogIncome! - 25_000 && rep.net < rep.catalogIncome! - 19_200
    && close(rep.costTotal, 19_200 + rep.rent + rep.salaries + rep.promotion + rep.manufacturing + rep.royalties + rep.production + rep.interest + (rep.distributionCost ?? 0) + (rep.overheadCost ?? 0), 1),
    { income: rep.catalogIncome, base: expBase, cashInit, cashStart: rep.cashStart, otherCosts: rep.otherCosts, rent: rep.rent, net: rep.net, cashEnd: rep.cashEnd, hIncome: h.totalIncome });

  // 基金模式：60% 收入 − 基金出资 1.5%/52 管理费；无利息
  const df = setup(2020, 8241);
  putListing(df, cleanListing({ id: 'week-fund', askPrice: 1_000_000, trueNps: 104_000, disclosedNps: 104_000, trend: 0, volatility: 0, ddLevel: 2 }));
  catalogAcquireAction(df, 'week-fund', 'fund');
  const fh = df.catalogInvest!.holdings[0];
  advanceWeek(df); const rpf = df.finance.lastWeek!;
  const grossF = fh.lastWeekGross, expectedFundNet = Math.max(0, grossF * 0.6 - fh.fundCapital * CATALOG_FUND_MGMT_RATE / 52);
  check('基金模式周结算：公司收入 = 毛收入 × 60% − 基金出资 1.5%/52 管理费；totalFundFees 累计；report.catalogIncome 等于归母收入、不含基金 40% 份额',
    close(rpf.catalogIncome!, expectedFundNet, 0.02) && close(fh.totalIncome, expectedFundNet, 0.02) && close(fh.totalFundFees, fh.fundCapital * 0.015 / 52, 0.02)
    && close(fh.totalGrossIncome, grossF, 0.02) && rpf.interest === 0 && rpf.catalogIncome! < grossF * 0.6,
    { reportIncome: rpf.catalogIncome, expected: expectedFundNet, gross: grossF, fee: fh.totalFundFees, cap: fh.fundCapital });

  // 贷款模式：利息进入 report.interest/costTotal/corporate 成本，不缩水 catalogIncome
  const dd = setup(2020, 8242);
  putListing(dd, cleanListing({ id: 'week-debt', askPrice: 1_000_000, trueNps: 104_000, disclosedNps: 104_000, trend: 0, volatility: 0, ddLevel: 2 }));
  catalogAcquireAction(dd, 'week-debt', 'debt');
  const dh = dd.catalogInvest!.holdings[0];
  advanceWeek(dd); const rpd = dd.finance.lastWeek!;
  const expectedInterest = dh.debt * dh.debtRate / 52;
  check('贷款模式周结算：曲库收入全额入账（不扣利息）；贷款利息计入 report.interest 与总成本、公司事业部成本；现金扣利息；利息 = 债务 × 4% / 52',
    close(rpd.interest, expectedInterest, 0.02) && close(dh.totalInterest, expectedInterest, 0.02) && close(dh.totalIncome, dh.lastWeekGross, 0.02)
    && rpd.costTotal >= expectedInterest && close(rpd.divisions.corporate.costs >= expectedInterest ? 1 : 0, 1, 0)
    && close(rpd.cashEnd, rpd.cashStart + rpd.net + (rpd.assetSales ?? 0), 0.01),
    { interest: rpd.interest, expected: expectedInterest, income: dh.lastWeekGross, totalCost: rpd.costTotal, corpCost: rpd.divisions.corporate.costs });
}

/* 6) 主动运营：审计必成功、冷却、各动作效果、词曲-only 限制、现金/费用 */
{
  const d = setup(2020, 8250);
  putListing(d, cleanListing({ id: 'ops', askPrice: 1_000_000, trueNps: 104_000, disclosedNps: 104_000, ddLevel: 2, rights: 'both' }));
  catalogAcquireAction(d, 'ops', 'cash');
  const h = d.catalogInvest!.holdings[0];
  const cashBefore = d.label.cash, tcBefore = d.label.totalCosts, npsBefore = h.currentAnnualNps;
  const aq = catalogActionQuote(d, h, 'audit');
  const expectedCost = roundTo(Math.max(3000 * 1, npsBefore * 0.035), 100);
  const ra = catalogRunAction(d, h.id, 'audit');
  const recovery = npsBefore * 0.04; // just sanity upper bound
  check('版权审计（必成功）：扣成本（3.5% 年化 NPS，≥ $3000×CPI）并计入 totalCosts/totalActiveSpend；年化 NPS 永久 +4%；一次性追回 12%–32% 年化 NPS 进入待入账；冷却 78 周，冷却期内重复被拒',
    ra.ok && close(aq.cost, expectedCost, 0.01) && close(cashBefore - d.label.cash, expectedCost, 0.01) && close(d.label.totalCosts - tcBefore, expectedCost, 0.01)
    && close(h.totalActiveSpend, expectedCost, 0.01) && close(h.currentAnnualNps, npsBefore * 1.04, 0.01) && h.oneTimeIncome >= recovery - 0.01 && h.oneTimeIncome <= npsBefore * 0.32 + 0.01
    && h.cooldowns?.audit === d.date.absWeek + 78 && !catalogRunAction(d, h.id, 'audit').ok,
    { ra, cost: aq.cost, nps: h.currentAnnualNps, oneTime: h.oneTimeIncome, cd: h.cooldowns?.audit });
  // 其余动作：逐周推进避免冷却；验证效果字段合理
  const effects: any = {};
  for (const id of ['remaster', 'sync', 'social', 'reissue'] as const) {
    if (id === 'remaster' || id === 'reissue') { // 两个都冷却 52 周，单独拆新持仓测试更稳妥
      const dx = setup(2020, 8251 + (id === 'remaster' ? 1 : 2));
      putListing(dx, cleanListing({ id: `ops-${id}`, askPrice: 1_000_000, trueNps: 104_000, disclosedNps: 104_000, ddLevel: 2, rights: 'both' }));
      catalogAcquireAction(dx, `ops-${id}`, 'cash');
      const hx = dx.catalogInvest!.holdings[0];
      const n0 = hx.currentAnnualNps;
      const c0 = dx.label.cash;
      const costBefore = catalogActionQuote(dx, hx, id).cost;
      const rx = catalogRunAction(dx, hx.id, id);
      effects[id] = { ok: rx.ok, nps0: n0, nps1: hx.currentAnnualNps, oneTime: hx.oneTimeIncome, spent: c0 - dx.label.cash, costBefore, cd: hx.cooldowns?.[id], msg: rx.message?.slice(0, 40) };
      check(`${id === 'remaster' ? '重制母带/空间音频' : '实体收藏再版'}：成功或失败都扣成本、进入冷却 52 周、年化 NPS 提升（失败也有小幅/一次性回收），无 NaN`,
        rx.ok && hx.currentAnnualNps > n0 && hx.cooldowns?.[id] === dx.date.absWeek + 52 && close(c0 - dx.label.cash, costBefore, 0.01) && close(hx.totalActiveSpend, costBefore, 0.01) && Number.isFinite(hx.currentAnnualNps),
        effects[id]);
    } else {
      const dx = setup(2020, 8251 + (id === 'sync' ? 3 : 4));
      putListing(dx, cleanListing({ id: `ops-${id}`, askPrice: 1_000_000, trueNps: 104_000, disclosedNps: 104_000, ddLevel: 2, rights: 'both' }));
      catalogAcquireAction(dx, `ops-${id}`, 'cash');
      const hx = dx.catalogInvest!.holdings[0];
      const rx = catalogRunAction(dx, hx.id, id);
      effects[id] = { ok: rx.ok, oneTime: hx.oneTimeIncome, boost: hx.boostPct, until: hx.boostUntilAbsWeek, cd: hx.cooldowns?.[id], msg: rx.message?.slice(0, 40) };
      const success = id === 'sync' ? hx.oneTimeIncome > 0 : hx.boostPct > 0;
      const failNoExtra = id === 'sync' ? hx.oneTimeIncome === 0 : hx.boostPct === 0;
      check(`${id === 'sync' ? '同步推广' : '短视频/歌单复兴'}：扣成本、冷却 26 周；成功给一次性授权费/临时加成（带截止周），失败无额外收益，两者均合法`,
        rx.ok && (success || failNoExtra) && hx.cooldowns?.[id] === dx.date.absWeek + 26 && (hx.oneTimeIncome === 0 || hx.oneTimeIncome > 0) && (hx.boostPct === 0 || (hx.boostUntilAbsWeek > dx.date.absWeek && hx.boostPct >= 0.2)),
        effects[id]);
    }
  }
  // 词曲-only 限制
  const dPub = setup(2020, 8255);
  putListing(dPub, cleanListing({ id: 'pub-only', rights: 'publishing', askPrice: 1_000_000, trueNps: 104_000, disclosedNps: 104_000, ddLevel: 2 }));
  catalogAcquireAction(dPub, 'pub-only', 'cash');
  const hp = dPub.catalogInvest!.holdings[0];
  const qRem = catalogActionQuote(dPub, hp, 'remaster');
  const qRei = catalogActionQuote(dPub, hp, 'reissue');
  const qSync = catalogActionQuote(dPub, hp, 'sync');
  const rBad = catalogRunAction(dPub, hp.id, 'remaster');
  check('词曲出版权曲库：无母带 → 重制/收藏再版被拒（reason 含“没有母带”），同步/短视频/审计仍可用且不扣款',
    !qRem.ok && qRem.reason?.includes('没有母带') === true && !qRei.ok && qSync.ok && !rBad.ok && hp.totalActiveSpend === 0,
    { qRem, qRei, qSync: qSync.ok, rBad });
}

/* 7) 退出：市场出售（急售折价 / 满 52 周）、战略报价、基金 carry、债务偿还 */
{
  // 市场出售（持有 60 周）
  const d = setup(2020, 8260);
  putListing(d, cleanListing({ id: 'sell1', askPrice: 1_000_000, trueNps: 104_000, disclosedNps: 104_000, ddLevel: 2 }));
  catalogAcquireAction(d, 'sell1', 'cash');
  const h = d.catalogInvest!.holdings[0];
  h.weeksHeld = 60; advanceWeek(d); // 让其累计收入/持有周数（absWeek 0→1）
  h.weeksHeld = 60;
  const m = catalogHoldingMetrics(d, h);
  const cBefore = d.label.cash, revBefore = d.label.totalRevenue;
  const rs = catalogSellHoldingAction(d, h.id);
  const proceeds = catalogSaleProceeds({ ...h, weeksHeld: 60 } as CatalogHolding, roundTo(m.fairValue, 100), CATALOG_SELL_FEE).netProceeds;
  const rz = d.catalogInvest!.realized[0];
  check('持有满 52 周市场出售：按公允价值 × (1−2.5% 交易费) 净回款；资产处置现金计入现金但不计入 totalRevenue；持仓移除并写入已实现交易（利润/MOIC 公式对平）',
    rs.ok && d.catalogInvest!.holdings.length === 0 && close(cBefore + proceeds > cBefore ? (d.label.cash - cBefore) : -1, Math.round(proceeds), 2)
    && close(d.label.totalRevenue, revBefore, 0.01) && rz && rz.reason === 'market' && close(rz.netProceeds, Math.round(proceeds), 2)
    && close(rz.profit, rz.netProceeds + rz.totalIncome - rz.totalInterest - rz.totalActiveSpend - rz.totalExtraLoss - rz.equityInvested, 0.05)
    && close(rz.moic, (rz.netProceeds + rz.totalIncome - rz.totalInterest - rz.totalActiveSpend - rz.totalExtraLoss) / rz.equityInvested, 1e-6),
    { rs: rs.message, proceeds, cashDelta: d.label.cash - cBefore, rz: { net: rz?.netProceeds, profit: rz?.profit, moic: rz?.moic, reason: rz?.reason } });

  // 急售折价 10%
  const dq = setup(2020, 8261);
  putListing(dq, cleanListing({ id: 'sell-quick', askPrice: 1_000_000, trueNps: 104_000, disclosedNps: 104_000, ddLevel: 2 }));
  catalogAcquireAction(dq, 'sell-quick', 'cash');
  const hq = dq.catalogInvest!.holdings[0];
  const mq = catalogHoldingMetrics(dq, hq);
  const pQuick = catalogSaleProceeds({ ...hq, weeksHeld: 10 } as CatalogHolding, mq.fairValue * CATALOG_QUICK_SALE_FACTOR, CATALOG_SELL_FEE).netProceeds;
  const rq = catalogSellHoldingAction(dq, hq.id);
  check('持有不足 52 周急售：折价 10% 后计算净回款并正常成交（reason market）', rq.ok && dq.catalogInvest!.realized[0].reason === 'market' && close(dq.catalogInvest!.realized[0].saleValue, roundTo(mq.fairValue * 0.9, 100), 0.01), { pQuick, realized: dq.catalogInvest!.realized[0]?.saleValue, expected: roundTo(mq.fairValue * 0.9, 100) });

  // 战略报价：溢价 25% + 1% 交易费（无急售折价）
  const dof = setup(2020, 8262);
  putListing(dof, cleanListing({ id: 'sell-offer', askPrice: 1_000_000, trueNps: 104_000, disclosedNps: 104_000, ddLevel: 2 }));
  catalogAcquireAction(dof, 'sell-offer', 'cash');
  const ho = dof.catalogInvest!.holdings[0];
  const mo = catalogHoldingMetrics(dof, ho);
  ho.weeksHeld = 30;
  ho.buyoutOffer = { price: Math.round(mo.fairValue * 1.25), buyer: '测试战略买家', expiresAbsWeek: dof.date.absWeek + 4, premium: 0.25 };
  const co = dof.label.cash;
  const ro = catalogSellHoldingAction(dof, ho.id, true);
  const expectedOfferNet = Math.round(Math.round(mo.fairValue * 1.25) * 0.99);
  check('接受战略收购报价：优先于急售折价，按报价 × (1−1% 交易费) 回款，reason=offer；过期/不存在报价被拒',
    ro.ok && dof.catalogInvest!.holdings.length === 0 && dof.catalogInvest!.realized[0].reason === 'offer' && close(dof.label.cash - co, expectedOfferNet, 2) && close(dof.catalogInvest!.realized[0].netProceeds, expectedOfferNet, 2),
    { ro: ro.message, expectedOfferNet, got: dof.label.cash - co });
  // 过期报价被拒
  const dExp = setup(2020, 8263);
  putListing(dExp, cleanListing({ id: 'exp', askPrice: 1_000_000, trueNps: 104_000, disclosedNps: 104_000, ddLevel: 2 }));
  catalogAcquireAction(dExp, 'exp', 'cash');
  const he = dExp.catalogInvest!.holdings[0];
  he.buyoutOffer = { price: 2_000_000, buyer: 'X', expiresAbsWeek: 0, premium: 0.2 };
  const rexp = catalogSellHoldingAction(dExp, he.id, true);
  check('过期战略报价不可接受（仍可市场出售）', !rexp.ok && rexp.error?.includes('过期') === true && dExp.catalogInvest!.holdings.length === 1);

  // 基金退出 carry：简化直接测试 catalogSaleProceeds + 实际卖出
  const df = setup(2020, 8264);
  putListing(df, cleanListing({ id: 'fund-sell', askPrice: 1_000_000, trueNps: 104_000, disclosedNps: 104_000, ddLevel: 2 }));
  catalogAcquireAction(df, 'fund-sell', 'fund');
  const hfund = df.catalogInvest!.holdings[0];
  hfund.weeksHeld = 260; // 5 年
  const saleValue = 2_000_000; // 约 2.08× 交易价
  const sp = catalogSaleProceeds(hfund, saleValue, CATALOG_SELL_FEE);
  const gross = saleValue * (1 - CATALOG_SELL_FEE);
  const fundGross = gross * 0.4;
  const expectedCarry = CATALOG_FUND_CARRY * Math.max(0, fundGross - hfund.fundCapital - hfund.fundCapital * (Math.pow(1 + CATALOG_FUND_HURDLE, 5) - 1));
  const playerBeforeCarry = gross * 0.6;
  check('基金退出分配：公司先拿资产回款 60%，再作为 GP 拿 15% carry（仅对基金部分超过 8% 年化 hurdle 的利润计提）；无债务时净回款 = 60% gross + carry',
    close(sp.gross, gross, 0.01) && close(sp.fundProceeds, fundGross, 0.01) && close(sp.carry, expectedCarry, 0.01) && close(sp.netProceeds, playerBeforeCarry + expectedCarry, 0.01) && sp.carry > 0,
    { sp, expectedCarry, playerBeforeCarry });
  const rf = catalogSellHoldingAction(df, hfund.id);
  check('基金持仓实际出售：realized 记录净回款含 carry，持仓清空', rf.ok && df.catalogInvest!.holdings.length === 0 && df.catalogInvest!.realized[0].netProceeds > gross * 0.6, { net: df.catalogInvest!.realized[0]?.netProceeds, base60: gross * 0.6 });

  // 债务出售：先还贷款
  const ddbt = setup(2020, 8265);
  putListing(ddbt, cleanListing({ id: 'debt-sell', askPrice: 1_000_000, trueNps: 104_000, disclosedNps: 104_000, ddLevel: 2 }));
  catalogAcquireAction(ddbt, 'debt-sell', 'debt');
  const hd = ddbt.catalogInvest!.holdings[0];
  hd.weeksHeld = 60;
  const md = catalogHoldingMetrics(ddbt, hd);
  const spd = catalogSaleProceeds(hd, md.fairValue, CATALOG_SELL_FEE);
  check('债务持仓退出：先以回款偿还贷款（债务 48 万；公司毛回款 = gross，因为无基金份额），净回款 = 毛回款 − 还贷；正常情况仍为正',
    close(spd.debtPaid, Math.min(hd.debt, spd.gross), 0.01) && close(spd.netProceeds, Math.max(0, spd.gross - hd.debt), 0.01) && spd.netProceeds > 0,
    { debt: hd.debt, spd });
}

/* 8) 终止权 + LTV 契约强平、贷款到期强平、资产处置现金流（不计经营收入） */
{
  const d = setup(2020, 8270);
  putListing(d, cleanListing({ id: 'term-debt', askPrice: 1_000_000, trueNps: 104_000, disclosedNps: 104_000, ddLevel: 2, trend: 0, volatility: 0 }));
  catalogAcquireAction(d, 'term-debt', 'debt');
  const h = d.catalogInvest!.holdings[0];
  // 提高贷款余额以让 45% 终止权冲击后 LTV > 65%（初始 50% LTV 在低倍数收购时缓冲较大）
  h.debt = 900_000;
  h.terminationAbsWeek = d.date.absWeek;
  h.terminationShare = 0.45;
  advanceWeek(d); // 结算第 0 周：触发终止，covenantWeeks 1
  const afterTerm = { nps: h.currentAnnualNps, terminated: h.terminated, cov: h.covenantWeeks, ltv: catalogHoldingMetrics(d, h).ltv };
  advanceWeek(d); advanceWeek(d); // cov 2,3
  const stillThere = d.catalogInvest!.holdings.length === 1;
  const cashBeforeForced = d.label.cash;
  advanceWeek(d); const rForced = d.finance.lastWeek!; // cov 4 → 强制处置
  const rz = d.catalogInvest!.realized[0];
  check('终止权 + LTV 契约：终止权触发后年化 NPS 永久 −45%、LTV 升至 65% 以上；连续 4 周违约触发强制处置：持仓移除、reason=covenant、report.assetSales 记入净回款且不计经营收入，期末现金 = 期初 + 经营净额 + 处置回款',
    afterTerm.terminated && close(afterTerm.nps, 104_000 * 0.55, 0.01) && afterTerm.cov === 1 && afterTerm.ltv > 0.65 && stillThere
    && d.catalogInvest!.holdings.length === 0 && rz?.reason === 'covenant' && (rForced.assetSales ?? 0) > 0
    && (rForced.catalogIncome ?? 0) > 0
    && close(rForced.cashEnd, rForced.cashStart + rForced.net + (rForced.assetSales ?? 0), 0.01)
    && close(d.label.cash - cashBeforeForced, rForced.net + (rForced.assetSales ?? 0), 0.05)
    && rForced.notes.some((x) => x.includes('强制处置')) && rz?.note?.includes('LTV'),
    { afterTerm, r: { assetSales: rForced.assetSales, net: rForced.net, cashEnd: rForced.cashEnd, cashDelta: d.label.cash - cashBeforeForced, catalogIncome: rForced.catalogIncome }, rz: { reason: rz?.reason, net: rz?.netProceeds, profit: rz?.profit, moic: rz?.moic, held: rz?.heldWeeks } });

  // 贷款到期强平（260 周）
  const dm = setup(2020, 8271);
  putListing(dm, cleanListing({ id: 'mat-debt', askPrice: 1_000_000, trueNps: 104_000, disclosedNps: 104_000, ddLevel: 2 }));
  catalogAcquireAction(dm, 'mat-debt', 'debt');
  const hm = dm.catalogInvest!.holdings[0];
  hm.debtDueAbsWeek = dm.date.absWeek;
  advanceWeek(dm); const rm = dm.finance.lastWeek!;
  check('贷款到期：5 年 bullet 到期未再融资 → 以 94% 公允价值强制处置（1.5% 交易费），先还贷，净回款进 report.assetSales；reason=maturity',
    dm.catalogInvest!.holdings.length === 0 && dm.catalogInvest!.realized[0]?.reason === 'maturity' && (rm.assetSales ?? 0) > 0 && dm.catalogInvest!.realized[0]?.note?.includes('贷款到期'),
    { r: { assetSales: rm.assetSales, net: rm.net, cashEnd: rm.cashEnd, cashStart: rm.cashStart }, rz: dm.catalogInvest!.realized[0] });

  // 正常无终止权的持有：LTV 保持低位不触发强平；季度重定价与多周运行无 NaN
  const dn = setup(2020, 8272);
  putListing(dn, cleanListing({ id: 'long-hold', askPrice: 1_000_000, trueNps: 104_000, disclosedNps: 104_000, ddLevel: 2, trend: 0.01, volatility: 0.04 }));
  catalogAcquireAction(dn, 'long-hold', 'debt');
  const hn = dn.catalogInvest!.holdings[0];
  let allFinite = true;
  for (let i = 0; i < 20; i++) { advanceWeek(dn); for (const v of [hn.currentAnnualNps, hn.totalIncome, hn.totalInterest, dn.label.cash, dn.finance.lastWeek?.catalogIncome ?? 0]) if (!Number.isFinite(v)) allFinite = false; }
  check('无风险事件持有 20 周：季度重定价后 NPS 仍为正、贷款未触发强平、收入/利息/现金/报表全部有限无 NaN；市场期间已刷新但持仓独立存续',
    dn.catalogInvest!.holdings.length === 1 && hn.currentAnnualNps > 0 && hn.totalIncome > 0 && hn.totalInterest > 0 && hn.weeksHeld >= 20 && allFinite && dn.catalogInvest!.cycle >= 4,
    { nps: hn.currentAnnualNps, income: hn.totalIncome, interest: hn.totalInterest, weeks: hn.weeksHeld, cycle: dn.catalogInvest!.cycle });
}

/* 9) 组合估值 / 汇总 / 战略报价与规则兼容 */
{
  const d = setup(2020, 8280);
  putListing(d, cleanListing({ id: 'sum1', askPrice: 1_000_000, trueNps: 104_000, disclosedNps: 104_000, ddLevel: 2 }));
  catalogAcquireAction(d, 'sum1', 'cash');
  putListing(d, cleanListing({ id: 'sum2', askPrice: 2_000_000, trueNps: 200_000, disclosedNps: 200_000, ddLevel: 2, rights: 'publishing', tier: 'iconic' }));
  catalogAcquireAction(d, 'sum2', 'fund');
  advanceWeek(d);
  const sm = catalogPortfolioSummary(d);
  const h0 = d.catalogInvest!.holdings[0];
  const m0 = catalogHoldingMetrics(d, h0);
  check('组合汇总：2 档持仓、自有投入 = 两笔 equityInvested 之和、年化归母 = 各持仓之和、公允价值/权益/利润/MOIC/收益率/LTV 均有限且与单持仓一致',
    sm.count === 2 && close(sm.equityInvested, d.catalogInvest!.holdings.reduce((t, x) => t + x.equityInvested, 0), 0.01)
    && close(sm.annualNetToCompany, d.catalogInvest!.holdings.reduce((t, x) => t + catalogHoldingMetrics(d, x).annualNetToCompany, 0), 0.01)
    && close(sm.fairValue, d.catalogInvest!.holdings.reduce((t, x) => t + catalogHoldingMetrics(d, x).fairValue, 0), 0.01)
    && Number.isFinite(sm.totalProfit) && Number.isFinite(sm.moic) && Number.isFinite(sm.yieldOnCost) && Number.isFinite(sm.ltv)
    && close(m0.totalProfit, h0.totalIncome - h0.totalInterest - h0.totalActiveSpend - h0.totalExtraLoss + m0.equityValue - h0.equityInvested, 0.05),
    { sm, m0 });
  // 所有动作常量齐备、无重复
  check('主动运营定义完整：5 个动作、ID 唯一、重制/再版仅母带可用、成本/冷却参数合法',
    CATALOG_ACTIONS.length === 5 && new Set(CATALOG_ACTIONS.map((a) => a.id)).size === 5 && CATALOG_ACTIONS.every((a) => a.costPct > 0 && a.cooldownWeeks >= 26 && a.costMin > 0)
    && CATALOG_ACTIONS.filter((a) => a.requiresMaster).map((a) => a.id).sort().join(',') === 'reissue,remaster');
  const json = JSON.stringify(d.catalogInvest);
  check('曲库状态可 JSON 序列化/反序列化且包含持仓、已实现、周期列表字段（旧存档结构安全）', json.includes('"holdings"') && json.includes('"listings"') && json.includes('"realized"') && JSON.parse(json).holdings.length === 2);
}

console.log(`\n==== r82 结果：${oks} PASS / ${fails} FAIL ====`);
if (fails > 0) process.exit(1);
