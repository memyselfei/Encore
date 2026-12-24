/* r82：版权曲库投资与运营面板——市场 / 尽调 / 三种融资方式 / 持仓盯市 / 主动运营 / 退出与已实现交易 */
import React, { useEffect, useMemo, useState } from 'react';
import { useStore, reportResult } from '../store';
import { Tabs, fmtMoney, fmtNum } from './components';
import type { CatalogActionId, CatalogFundingMode, CatalogListing } from '../game/types';
import {
  CATALOG_ACTIONS, CATALOG_FUNDING_LABEL, CATALOG_OFFER_MIN_HOLD, CATALOG_RIGHTS_LABEL, CATALOG_SELLER_TYPE_LABEL,
  CATALOG_TIER_LABEL, CATALOG_COVENANT_LTV, CATALOG_FUND_MGMT_RATE, CATALOG_FUND_HURDLE, CATALOG_FUND_CARRY,
  CATALOG_DEBT_SPREAD, CATALOG_SELL_FEE, CATALOG_OFFER_FEE, CATALOG_QUICK_SALE_FACTOR, CATALOG_REFRESH_WEEKS, CATALOG_MAX_HOLDINGS,
  catalogAcquireQuote, catalogActionQuote, catalogBenchmarkRate, catalogDebtRate, catalogDdAction, catalogDdCost,
  catalogEffectivePrice, catalogGenreName, catalogHoldingMetrics, catalogMarketMultiple, catalogNegotiatedDiscount,
  catalogPortfolioSummary, catalogReveal, catalogRuleSummary, catalogRunAction, catalogSellHoldingAction, catalogSaleProceeds,
  catalogAcquireAction, ensureCatalogState,
} from '../game/catalog';

type SubTab = 'market' | 'holdings' | 'realized';
const pct = (x: number, digits = 0): string => `${(x * 100).toFixed(digits)}%`;
const full = (n: number): string => fmtMoney(n, false);
const toneFor = (good: boolean): string => good ? 'var(--good)' : 'var(--bad)';

function flagChip(label: string, state: string): React.ReactNode {
  if (state === 'clear') return <span className="chip green">{label}：未发现异常</span>;
  if (state === 'suspected' || state === 'possible') return <span className="chip gold">{label}：存在疑点</span>;
  if (state === 'confirmed') return <span className="chip red">{label}：已确认问题</span>;
  return <span className="chip">{label}：未知</span>;
}

export function CatalogPanel() {
  const { state, perform } = useStore();
  const s = state!;
  const year = s.date.year;
  const [tab, setTab] = useState<SubTab>('market');
  const [modeByListing, setModeByListing] = useState<Record<string, CatalogFundingMode>>({});

  useEffect(() => {
    if (!s.catalogInvest || !Number.isFinite(s.catalogInvest.nextRefreshAbsWeek) || s.catalogInvest.nextRefreshAbsWeek <= s.date.absWeek) {
      perform((d) => { ensureCatalogState(d); });
    }
  }, [s.catalogInvest, s.date.absWeek, s.catalogInvest?.nextRefreshAbsWeek]);

  const st = s.catalogInvest;
  const listings = st?.listings ?? [];
  const holdings = st?.holdings ?? [];
  const realized = st?.realized ?? [];
  const summary = useMemo(() => catalogPortfolioSummary(s), [s]);
  const nextRefreshIn = st ? Math.max(0, st.nextRefreshAbsWeek - s.date.absWeek) : 0;
  const avgMultiple = summary.fairValue > 0 && holdings.length > 0
    ? holdings.reduce((t, h) => t + catalogHoldingMetrics(s, h).fairValue, 0) / Math.max(1, holdings.reduce((t, h) => t + h.currentAnnualNps, 0))
    : catalogMarketMultiple(year, 'master', 'standard', 0.25, 0, 'pop', 1978, 1988);

  const doDd = (l: CatalogListing) => {
    const cost = catalogDdCost(s, l);
    const next = l.ddLevel === 0 ? '初步尽调' : '全面尽调';
    const msg = l.ddLevel === 0
      ? `🔎 对「${l.name}」做${next}？\n\n费用 ${full(cost)}（立即扣款，当期费用），会给出年化净收入的合理区间并提示是否存在流水虚高、未披露负债或终止权等红旗；要精确数字与议价需继续做全面尽调。`
      : `🧾 对「${l.name}」做${next}？\n\n费用 ${full(cost)}（立即扣款，当期费用），揭示真实年化 NPS、隐藏负债与版权终止权，并自动按发现的问题压价（基础 -${(4).toFixed(0)}%，最高 -24%）。`;
    if (!confirm(msg)) return;
    reportResult(perform((d) => catalogDdAction(d, l.id)));
  };

  const doAcquire = (l: CatalogListing, mode: CatalogFundingMode) => {
    const q = catalogAcquireQuote(s, l, mode);
    if (!q.ok) { reportResult(q); return; }
    const hiddenWarn = l.ddLevel < 2 ? '\n\n⚠️ 尚未全面尽调：交割时可能发现卖方流水虚高、未披露版税/诉讼负债（须立即支付）或未来版权终止权。' : '';
    const rev = catalogReveal(l);
    const estNps = l.ddLevel >= 2 && rev.exactNps != null ? rev.exactNps : l.ddLevel === 1 && rev.npsLow != null && rev.npsHigh != null ? (rev.npsLow + rev.npsHigh) / 2 : l.disclosedNps;
    const msg = `📚 收购「${l.name}」？\n\n成交价 ${full(q.price)}（约 ${(q.price / Math.max(1, estNps)).toFixed(1)}× ${l.ddLevel >= 2 ? '尽调真实' : l.ddLevel === 1 ? '尽调区间中值' : '卖方披露'}年化 NPS）；方式：${CATALOG_FUNDING_LABEL[mode].name}。\n期初自有现金支出 ${full(q.upfront)}（含 ${full(q.closingCost)} 交割费）；${mode === 'debt' ? `贷款 ${full(q.debt)}，年利率 ${pct(q.debtRate, 1)}，5 年还本；` : mode === 'fund' ? `基金出资 ${full(q.fundCapital)}，每周年 1.5% 管理费，退出时基金收 15% 超额分成；` : '无贷款、无基金分成；'}收购款作为资本性支出不计入当期经营成本。${hiddenWarn}`;
    if (!confirm(msg)) return;
    reportResult(perform((d) => catalogAcquireAction(d, l.id, mode)));
  };

  const doAction = (holdingId: string, actionId: CatalogActionId) => {
    const h = holdings.find((x) => x.id === holdingId);
    if (!h) return;
    const a = CATALOG_ACTIONS.find((x) => x.id === actionId)!;
    const aq = catalogActionQuote(s, h, actionId);
    if (!aq.ok) { reportResult(aq); return; }
    if (!confirm(`${a.icon} 对「${h.name}」执行「${a.name}」？\n\n${a.desc}\n\n成本 ${full(aq.cost)}（立即扣款，当期费用）；冷却 ${a.cooldownWeeks} 周。`)) return;
    reportResult(perform((d) => catalogRunAction(d, holdingId, actionId)));
  };

  const doSell = (holdingId: string, useOffer = false) => {
    const h = holdings.find((x) => x.id === holdingId);
    if (!h) return;
    const m = catalogHoldingMetrics(s, h);
    if (useOffer && h.buyoutOffer) {
      const offer = h.buyoutOffer;
      if (!confirm(`接受「${offer.buyer}」对「${h.name}」的战略收购报价 ${full(offer.price)}（较当前公允价值溢价 +${pct(offer.premium)}）？\n\n交易费 1%，先偿还贷款（如有），基金份额按 60/40 与 15% 超额分成结算。`)) return;
    } else {
      const quick = (h.weeksHeld ?? 0) < 52;
      const saleValue = m.fairValue * (quick ? CATALOG_QUICK_SALE_FACTOR : 1);
      const p = catalogSaleProceeds(h, saleValue, CATALOG_SELL_FEE);
      if (!confirm(`💰 在市场上出售「${h.name}」？\n\n当前公允价值 ${full(m.fairValue)}${quick ? '；持有不足 52 周，急售折价 10%' : ''}；交易价 ${full(saleValue)}，扣 ${pct(CATALOG_SELL_FEE, 1)} 中介/法律费${p.carry > 0 ? `、基金分成（公司获超额分成 ${full(p.carry)}）` : ''}${p.debtPaid > 0 ? `、偿还贷款 ${full(p.debtPaid)}` : ''}，预计净回款 ${full(p.netProceeds)}。`)) return;
    }
    reportResult(perform((d) => catalogSellHoldingAction(d, holdingId, useOffer)));
  };

  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="card">
        <div className="card-title">📚 版权曲库投资与运营（r82 写实：交易市场 / 尽调 / 估值倍数与利率 / 基金与杠杆 / 主动管理） <span className="more">收购款为资本性支出，不计经营成本；版税分红计入周报「曲库 / 版权收入」</span></div>
        <div className="notice small" style={{ marginBottom: 10, lineHeight: 1.65 }}>
          🎼 <b>现实规则：</b>曲库按年化净收入（NPS/NLS）倍数交易——普通曲库约 13–18×，标志性常青 20–27×（2021 低利率峰值出版含标志性均值 19.4×）；2021 峰值后，2022–2026 加息与流媒体增速放缓让倍数和交易量回落，买方更看重<b>真实流水、权利链干净、终止权与集中度</b>。尽调能发现卖方虚增流水、隐藏负债与 §203/304 版权终止权并压价；主动运营（重制/空间音频、同步、短视频、收藏再版、版权审计）可提升现金流但有成本、冷却与失败率；杠杆在 LTV 超 {pct(CATALOG_COVENANT_LTV)} 连续 4 周会触发强制处置。当前基准利率 {pct(catalogBenchmarkRate(year), 1)}（2020 年 0.1% → 2023 年 5.25% → 2026 年 4.1%），曲库贷款利率 {pct(catalogDebtRate(year), 1)}。
        </div>
        <div className="grid g4" style={{ gap: 8 }}>
          <div className="kpi"><div className="k">曲库持仓 / 公允价值</div><div className="v">{holdings.length} <span style={{ fontSize: 13, opacity: .7 }}>/ {CATALOG_MAX_HOLDINGS}</span></div><div className="s">100% 权利公允价值 {fmtMoney(summary.fairValue)} · 公司权益净值 {fmtMoney(summary.equityValue)}</div></div>
          <div className="kpi"><div className="k">年化归母净收入</div><div className="v">{fmtMoney(summary.annualNetToCompany)}</div><div className="s">周均约 {fmtMoney(summary.weeklyRunRate, false)} · 自有现金收益率 {summary.equityInvested > 0 ? pct(summary.yieldOnCost, 1) : '—'}</div></div>
          <div className="kpi"><div className="k">组合累计盈亏</div><div className="v" style={{ color: toneFor(summary.totalProfit >= 0) }}>{summary.equityInvested > 0 ? `${summary.totalProfit >= 0 ? '+' : ''}${fmtMoney(summary.totalProfit)}` : '—'}</div><div className="s">自有投入 {fmtMoney(summary.equityInvested)} · 累计归母收入 {fmtMoney(summary.totalIncome)} · 利息 {fmtMoney(summary.totalInterest)} · MOIC {summary.equityInvested > 0 ? summary.moic.toFixed(2) : '—'}×</div></div>
          <div className="kpi"><div className="k">贷款余额 / LTV</div><div className="v">{summary.debt > 0 ? fmtMoney(summary.debt) : '无贷款'}</div><div className="s">{summary.debt > 0 ? `组合 LTV ${pct(summary.ltv, 1)}（> ${pct(CATALOG_COVENANT_LTV)} 触发契约）` : '全现金/基金模式无抵押贷款'} · 已实现 {summary.realizedCount} 笔 / 利润 {summary.realizedCount > 0 ? fmtMoney(summary.realizedProfit) : '—'}</div></div>
        </div>
        <div className="tiny muted" style={{ lineHeight: 1.6, marginTop: 8 }}>{catalogRuleSummary(year)}</div>
      </div>

      <Tabs value={tab} onChange={(v) => setTab(v as SubTab)} tabs={[
        { id: 'market', label: `🏷️ 曲库市场 (${listings.length})` },
        { id: 'holdings', label: `📚 我的曲库 (${holdings.length})` },
        { id: 'realized', label: `🧾 已实现交易 (${realized.length})` },
      ]} />

      {tab === 'market' && (
        <div className="col" style={{ gap: 10 }}>
          <div className="notice small" style={{ lineHeight: 1.6 }}>
            第 <b>{st?.cycle ?? 0}</b> 期曲库市场 · 每 {CATALOG_REFRESH_WEEKS} 周刷新（下次约 {nextRefreshIn} 周后 / 第 {(st?.nextRefreshAbsWeek ?? s.date.absWeek)} 周）· 当前现金 {full(s.label.cash)} · 组合平均倍数约 {avgMultiple.toFixed(1)}×。标的卖方要价基于<b>披露 NPS</b>；未全面尽调时不要相信披露值。
          </div>
          {listings.length === 0 && (
            <div className="card"><div className="empty">本期标的已全部收购或售罄；等市场下一次刷新（约 {nextRefreshIn} 周后）。</div></div>
          )}
          <div className="grid g2" style={{ gap: 10 }}>
            {listings.map((l) => {
              const mode = modeByListing[l.id] ?? 'cash';
              const reveal = catalogReveal(l);
              const price = catalogEffectivePrice(s, l);
              const disc = catalogNegotiatedDiscount(l);
              const ddCost = catalogDdCost(s, l);
              const q = catalogAcquireQuote(s, l, mode);
              const tier = CATALOG_TIER_LABEL[l.tier];
              const rights = CATALOG_RIGHTS_LABEL[l.rights];
              const estNps = l.ddLevel >= 2 && reveal.exactNps != null ? reveal.exactNps
                : l.ddLevel === 1 && reveal.npsLow != null && reveal.npsHigh != null ? (reveal.npsLow + reveal.npsHigh) / 2
                  : l.disclosedNps;
              const estAnnual = estNps * (1 - q.fundShare) - q.fundCapital * CATALOG_FUND_MGMT_RATE - q.debt * q.debtRate;
              const estYield = q.upfront > 0 ? estAnnual / q.upfront : 0;
              const canBuy = q.ok && s.label.cash >= q.upfront && holdings.length < CATALOG_MAX_HOLDINGS;
              const noMaster = l.rights === 'publishing';
              return (
                <div key={l.id} className="card flat" style={{ padding: '11px 13px', background: 'var(--card-2)' }}>
                  <div className="row top" style={{ gap: 8 }}>
                    <span style={{ fontSize: 28 }}>{l.icon}</span>
                    <div className="grow">
                      <div className="row wrap" style={{ gap: 5 }}>
                        <b style={{ fontSize: 15 }}>{l.name}</b>
                        <span className="chip gold">{tier.icon} {tier.name}</span>
                        <span className={`chip ${l.rights === 'publishing' ? 'blue' : l.rights === 'both' ? 'gold' : ''}`}>{rights.icon} {rights.name}</span>
                        {l.flagship && <span className="chip gold">🏆 旗舰曲库</span>}
                        <span className="chip">{CATALOG_SELLER_TYPE_LABEL[l.sellerType]} · {l.seller}</span>
                      </div>
                      <div className="tiny muted" style={{ marginTop: 4, lineHeight: 1.55 }}>{l.description}</div>
                    </div>
                  </div>
                  <div className="row wrap" style={{ gap: 5, marginTop: 7 }}>
                    <span className="chip">年代 {l.eraFrom}–{l.eraTo} · {catalogGenreName(l.genre)}</span>
                    <span className="chip">{fmtNum(l.songs)} 首 / {l.hits} 首热单</span>
                    <span className="chip">趋势 {l.trend >= 0 ? '+' : ''}{(l.trend * 100).toFixed(1)}%/年</span>
                    <span className="chip">Top 曲目集中度 {pct(l.concentration)}</span>
                    <span className="chip">波动 σ {pct(l.volatility, 1)}</span>
                  </div>
                  <div className="grid g3" style={{ gap: 6, marginTop: 8 }}>
                    <div className="kpi" style={{ padding: '7px 9px' }}><div className="k">披露年化 NPS</div><div className="v" style={{ fontSize: 16 }}>{fmtMoney(l.disclosedNps)}</div><div className="s">{l.ddLevel >= 2 && reveal.exactNps != null ? `真实 ${fmtMoney(reveal.exactNps)}` : l.ddLevel === 1 && reveal.npsLow != null && reveal.npsHigh != null ? `区间 ${fmtMoney(reveal.npsLow)}–${fmtMoney(reveal.npsHigh)}` : '未经核验'}</div></div>
                    <div className="kpi" style={{ padding: '7px 9px' }}><div className="k">要价 / 成交价</div><div className="v" style={{ fontSize: 16 }}>{fmtMoney(price)}</div><div className="s">要价 {fmtMoney(l.askPrice)}（{l.askMultiple.toFixed(1)}× 披露 NPS）{disc > 0 ? ` · 尽调议价 -${pct(disc)}` : ''}</div></div>
                    <div className="kpi" style={{ padding: '7px 9px' }}><div className="k">估计年化归母</div><div className="v" style={{ fontSize: 16 }}>{fmtMoney(estAnnual)}</div><div className="s">对首付现金约 {pct(estYield, 1)}/年 · {mode === 'fund' ? '60% 份额扣管理费' : mode === 'debt' ? '扣贷款利息' : '全现金'}</div></div>
                  </div>
                  <div className="notice small" style={{ marginTop: 8, lineHeight: 1.55, background: l.ddLevel === 0 ? undefined : undefined }}>
                    <b>{l.ddLevel === 0 ? '🔎 尚未尽调：' : l.ddLevel === 1 ? '🔎 初步尽调：' : '🧾 全面尽调：'}</b>{reveal.summary}
                    <div className="row wrap" style={{ gap: 4, marginTop: 5 }}>
                      {l.ddLevel > 0 && flagChip('流水', reveal.overstatement)}
                      {l.ddLevel > 0 && flagChip('隐藏负债', reveal.liability)}
                      {l.ddLevel > 0 && flagChip('终止权', reveal.termination)}
                      {l.ddLevel === 0 && <span className="chip">市场倍数基准 {catalogMarketMultiple(year, l.rights, l.tier, l.concentration, l.trend, l.genre, l.eraFrom, l.eraTo).toFixed(1)}×</span>}
                    </div>
                  </div>
                  <div className="row wrap" style={{ gap: 5, marginTop: 8 }}>
                    {(['cash', 'fund', 'debt'] as const).map((m) => (
                      <button key={m} className={`opt-btn ${mode === m ? 'sel' : ''}`} title={CATALOG_FUNDING_LABEL[m].desc} onClick={() => setModeByListing((prev) => ({ ...prev, [l.id]: m }))}>
                        {CATALOG_FUNDING_LABEL[m].short} <span style={{ opacity: .65, fontSize: 10 }}>首付 {fmtMoney(catalogAcquireQuote(s, l, m).upfront)}</span>
                      </button>
                    ))}
                  </div>
                  <div className="tiny muted" style={{ marginTop: 5, lineHeight: 1.5 }}>
                    {mode === 'debt' ? `贷款 ${fmtMoney(q.debt)} · 年利率 ${pct(q.debtRate, 1)}（基准 ${pct(catalogBenchmarkRate(year), 1)} + ${pct(CATALOG_DEBT_SPREAD, 1)}）· 5 年 bullet；LTV > ${pct(CATALOG_COVENANT_LTV)} 连续 4 周强平。` : mode === 'fund' ? `基金出资 ${fmtMoney(q.fundCapital)}（40%）；公司占 60% 收入并付基金 1.5%/年管理费（按基金出资额），退出时基金收 15% carry（8% hurdle）。` : '自有现金 100%，独享全部现金流与升值；收购款不进入当期经营成本。'}
                  </div>
                  <div className="row wrap" style={{ gap: 6, marginTop: 8, alignItems: 'center' }}>
                    {l.ddLevel < 2 && (
                      <button className="btn small" disabled={s.label.cash < ddCost} title={s.label.cash < ddCost ? `现金不足：尽调需 ${full(ddCost)}` : ''} onClick={() => doDd(l)}>
                        {l.ddLevel === 0 ? `🔎 初步尽调 · ${fmtMoney(ddCost)}` : `🧾 全面尽调 · ${fmtMoney(ddCost)}`}
                      </button>
                    )}
                    <button className="btn primary small" disabled={!canBuy} title={!q.ok ? q.error : holdings.length >= CATALOG_MAX_HOLDINGS ? `持仓上限 ${CATALOG_MAX_HOLDINGS} 档` : s.label.cash < q.upfront ? `现金不足：首付需 ${full(q.upfront)}` : ''} onClick={() => doAcquire(l, mode)}>
                      📚 收购 · {CATALOG_FUNDING_LABEL[mode].short}（首付 {fmtMoney(q.upfront)}）
                    </button>
                    <span className="tiny muted">成交价 {full(q.price)} · 交割费 {fmtMoney(q.closingCost, false)} · 尽调{noMaster ? '后仍可做同步/短视频/审计' : '后可做全部主动运营'}</span>
                  </div>
                  <div className="tiny muted" style={{ marginTop: 4 }}>要约有效期至第 {l.expiresAbsWeek} 周（约 {Math.max(0, l.expiresAbsWeek - s.date.absWeek)} 周后）。{l.ddLevel < 2 && ' 未全面尽调时，隐藏负债会在交割时立即扣款，流水虚高会直接拉低真实回报。'}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'holdings' && (
        <div className="col" style={{ gap: 10 }}>
          {holdings.length === 0 && <div className="card"><div className="empty">还没有曲库持仓。去「曲库市场」做尽调、议价并收购第一档曲库；收购款是资本性支出，后续每周版税净收入进入详细财报。</div></div>}
          <div className="grid g2" style={{ gap: 10 }}>
            {holdings.map((h) => {
              const m = catalogHoldingMetrics(s, h);
              const rights = CATALOG_RIGHTS_LABEL[h.rights];
              const tier = CATALOG_TIER_LABEL[h.tier];
              const offer = h.buyoutOffer && h.buyoutOffer.expiresAbsWeek > s.date.absWeek ? h.buyoutOffer : null;
              const quick = (h.weeksHeld ?? 0) < 52;
              const saleValue = m.fairValue * (quick ? CATALOG_QUICK_SALE_FACTOR : 1);
              const saleP = catalogSaleProceeds(h, saleValue, CATALOG_SELL_FEE);
              const profitTone = toneFor(m.totalProfit >= 0);
              return (
                <div key={h.id} className="card flat" style={{ padding: '11px 13px', background: 'var(--card-2)' }}>
                  <div className="row top" style={{ gap: 8 }}>
                    <span style={{ fontSize: 27 }}>{h.icon}</span>
                    <div className="grow">
                      <div className="row wrap" style={{ gap: 5 }}>
                        <b style={{ fontSize: 15 }}>{h.name}</b>
                        <span className="chip gold">{tier.icon} {tier.name}</span>
                        <span className={`chip ${h.rights === 'publishing' ? 'blue' : h.rights === 'both' ? 'gold' : ''}`}>{rights.icon} {rights.short}</span>
                        <span className="chip">{CATALOG_FUNDING_LABEL[h.fundingMode].short}</span>
                        <span className="chip">持有 {h.weeksHeld} 周</span>
                        {h.flagship && <span className="chip gold">🏆 旗舰</span>}
                        {h.ddLevel < 2 && <span className="chip red">未全面尽调</span>}
                      </div>
                      <div className="tiny muted" style={{ marginTop: 4 }}>收购于 {h.acquiredYear} 年 · 成交价 {fmtMoney(h.purchasePrice, false)}（{h.entryMultiple.toFixed(1)}× 真实 NPS）· 当前市值倍数 {m.marketMultiple.toFixed(1)}× · 自有现金投入 {fmtMoney(h.equityInvested, false)}{h.closingCost > 0 ? `（含交割费 ${fmtMoney(h.closingCost, false)}）` : ''}</div>
                    </div>
                  </div>
                  {offer && (
                    <div className="notice blue small" style={{ marginTop: 7, lineHeight: 1.55 }}>
                      📨 <b>{offer.buyer}</b> 报价 <b>{full(offer.price)}</b>（较公允价值溢价 +{pct(offer.premium)}，约 {(offer.price / Math.max(1, h.currentAnnualNps)).toFixed(1)}× 当前年化 NPS），剩 {Math.max(0, offer.expiresAbsWeek - s.date.absWeek)} 周有效。
                      <button className="btn tiny primary" style={{ marginLeft: 6 }} onClick={() => doSell(h.id, true)}>接受报价</button>
                    </div>
                  )}
                  <div className="grid g4" style={{ gap: 6, marginTop: 8 }}>
                    <div className="kpi" style={{ padding: '7px 9px' }}><div className="k">当前年化 NPS</div><div className="v" style={{ fontSize: 15 }}>{fmtMoney(h.currentAnnualNps)}</div><div className="s">永续/终止损失后运行率 · 基准 {fmtMoney(h.baseAnnualNps)}</div></div>
                    <div className="kpi" style={{ padding: '7px 9px' }}><div className="k">公允价值 / 权益</div><div className="v" style={{ fontSize: 15 }}>{fmtMoney(m.fairValue)}</div><div className="s">公司权益净值 {fmtMoney(m.equityValue)}{h.debt > 0 ? ` · LTV ${pct(m.ltv, 1)}` : ''}</div></div>
                    <div className="kpi" style={{ padding: '7px 9px' }}><div className="k">年化归母净收入</div><div className="v" style={{ fontSize: 15 }}>{fmtMoney(m.annualNetToCompany)}</div><div className="s">周均 {fmtMoney(m.weeklyRunRate, false)} · 现金收益率 {pct(m.yieldOnCost, 1)}{m.annualInterest > 0 ? ` · 利息 ${fmtMoney(m.annualInterest)}/年` : ''}{m.annualFundFee > 0 ? ` · 基金费 ${fmtMoney(m.annualFundFee)}/年` : ''}</div></div>
                    <div className="kpi" style={{ padding: '7px 9px' }}><div className="k">累计盈亏 / MOIC</div><div className="v" style={{ fontSize: 15, color: profitTone }}>{m.totalProfit >= 0 ? '+' : ''}{fmtMoney(m.totalProfit)}</div><div className="s">{m.moic.toFixed(2)}× · 累计收入 {fmtMoney(h.totalIncome)} · 利息 {fmtMoney(h.totalInterest)} · 运营 {fmtMoney(h.totalActiveSpend)}</div></div>
                  </div>
                  <div className="row wrap" style={{ gap: 5, marginTop: 7 }}>
                    {h.boostPct > 0 && h.boostUntilAbsWeek > s.date.absWeek && <span className="chip green">📈 临时加成 +{pct(h.boostPct)} · 剩余 {h.boostUntilAbsWeek - s.date.absWeek} 周</span>}
                    {h.terminated && <span className="chip red">⚖️ 已触发部分终止权：年化 NPS 损失 {pct(h.terminationShare ?? 0)}</span>}
                    {!h.terminated && h.terminationAbsWeek && h.terminationAbsWeek > s.date.absWeek && <span className="chip gold">⚖️ 终止权窗口约第 {h.terminationAbsWeek} 周（剩 {h.terminationAbsWeek - s.date.absWeek} 周）</span>}
                    {h.debt > 0 && <span className="chip red">🏦 贷款 {fmtMoney(h.debt)} · 年利率 {pct(h.debtRate, 1)} · 到期剩 {m.weeksToDebtDue} 周</span>}
                    {h.fundShare > 0 && <span className="chip blue">🤝 基金占 {pct(h.fundShare)} · 出资 {fmtMoney(h.fundCapital)}</span>}
                    {h.oneTimeIncome > 0 && <span className="chip green">💵 待入账一次性收入 {fmtMoney(h.oneTimeIncome)}</span>}
                    {h.totalExtraLoss > 0 && <span className="chip red">⚠️ 隐藏负债损失 {fmtMoney(h.totalExtraLoss)}</span>}
                    {h.lastWeekIncome > 0 && <span className="chip">上周归母 {fmtMoney(h.lastWeekIncome, false)}</span>}
                  </div>
                  <div className="row wrap" style={{ gap: 5, marginTop: 8 }}>
                    {CATALOG_ACTIONS.map((a) => {
                      const aq = catalogActionQuote(s, h, a.id);
                      return (
                        <button key={a.id} className="btn tiny" disabled={!aq.ok} title={aq.ok ? `${a.desc}\n成本 ${full(aq.cost)} · 冷却 ${a.cooldownWeeks} 周` : aq.reason} onClick={() => doAction(h.id, a.id)}>
                          {a.icon} {a.name} · {fmtMoney(aq.cost)}
                        </button>
                      );
                    })}
                  </div>
                  <div className="row wrap" style={{ gap: 6, marginTop: 8, alignItems: 'center' }}>
                    <button className="btn small" onClick={() => doSell(h.id, false)}>💰 市场出售 · 预计净回款 {fmtMoney(saleP.netProceeds)}</button>
                    <span className="tiny muted">{quick ? `持有不足 52 周：急售折价 ${pct(1 - CATALOG_QUICK_SALE_FACTOR)} + 交易费 ${pct(CATALOG_SELL_FEE, 1)}` : `市场出售费 ${pct(CATALOG_SELL_FEE, 1)}`}；{offer ? '也可直接接受战略报价（仅 1% 费用、无急售折价）。' : h.weeksHeld >= CATALOG_OFFER_MIN_HOLD ? '可能收到战略收购报价（溢价 10%–38%）。' : `持有满 ${CATALOG_OFFER_MIN_HOLD} 周后才可能收到战略收购报价。`}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'realized' && (
        <div className="card">
          <div className="card-title">🧾 已实现曲库交易 <span className="more">利润 = 净回款 + 累计归母收入 − 贷款利息 − 主动运营支出 − 隐藏负债/损失 − 自有现金投入（含交割费）；MOIC = 总回收 ÷ 自有投入</span></div>
          {realized.length === 0 ? <div className="empty">还没有已出售或强制处置的曲库。</div> : (
            <div className="col" style={{ gap: 8 }}>
              {realized.slice().reverse().map((r) => (
                <div key={`${r.id}-${r.soldYear}-${r.heldWeeks}`} className="card flat" style={{ padding: '10px 12px', background: 'var(--card-2)' }}>
                  <div className="row wrap" style={{ gap: 6 }}>
                    <b>{r.icon} {r.name}</b>
                    <span className="chip">{r.acquiredYear} → {r.soldYear} · 持有 {r.heldWeeks} 周</span>
                    <span className="chip gold">{CATALOG_TIER_LABEL[r.tier].icon} {CATALOG_TIER_LABEL[r.tier].name}</span>
                    <span className="chip">{CATALOG_RIGHTS_LABEL[r.rights].short}</span>
                    <span className={`chip ${r.reason === 'offer' ? 'blue' : r.reason === 'market' ? '' : 'red'}`}>{r.reason === 'offer' ? '战略收购' : r.reason === 'market' ? '市场出售' : r.reason === 'maturity' ? '贷款到期处置' : 'LTV 契约强平'}</span>
                  </div>
                  <div className="tiny muted" style={{ marginTop: 4, lineHeight: 1.6 }}>
                    成交价 {fmtMoney(r.purchasePrice, false)} → 出售价 {fmtMoney(r.saleValue, false)}；自有投入 {fmtMoney(r.equityInvested, false)}；净回款 {fmtMoney(r.netProceeds, false)}；累计归母收入 {fmtMoney(r.totalIncome, false)}；利息 {fmtMoney(r.totalInterest, false)}；主动运营 {fmtMoney(r.totalActiveSpend, false)}；隐藏损失 {fmtMoney(r.totalExtraLoss, false)}。
                  </div>
                  <div className="row wrap" style={{ gap: 6, marginTop: 4 }}>
                    <span className="chip" style={{ color: toneFor(r.profit >= 0), fontWeight: 700 }}>实现利润 {r.profit >= 0 ? '+' : ''}{full(r.profit)}</span>
                    <span className="chip">MOIC {r.moic.toFixed(2)}×</span>
                    {r.note && <span className="chip">{r.note}</span>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
