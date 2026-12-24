/* 详细财报面板：利润表（收入/成本细项+占比）、事业部损益、单作品盈亏排行、现金流与经营走势、历年年度台账 */
import React, { useMemo, useState } from 'react';
import { useStore } from '../store';
import type { FinanceWeekLine } from '../game/types';
import { addWeekLine, emptyWeekLine, lineTotals, summarizeLine, weekLineFromReport, type FinanceSummary } from '../game/finreport';
import { releaseFullyLoadedPL } from '../game/releases';
import { Bar, fmtMoney } from './components';
import { TrendChart } from './TrendChart';

type PeriodKey = 'week' | 'w13' | 'w52' | 'year' | `y${number}`;

function pct(v: number, base: number): string {
  if (!base) return '0.0%';
  return `${((v / base) * 100).toFixed(1)}%`;
}

export function FinancePanel() {
  const { state, openWork } = useStore();
  const s = state!;
  const [period, setPeriod] = useState<PeriodKey>('year');
  const [trendRange, setTrendRange] = useState<number>(52);
  const [relSort, setRelSort] = useState<'revenue' | 'profit' | 'margin'>('revenue');
  const rep = s.finance.lastWeek;
  const yearly = s.finance.yearly ?? [];
  const hist = s.finance.history;
  const year = s.date.year;

  const summary: FinanceSummary | null = useMemo(() => {
    if (period === 'week') {
      if (!rep) return null;
      const sm = summarizeLine(`本周（${rep.year} 年第 ${rep.week} 周）`, 1, weekLineFromReport(rep), rep.revenueTotal, rep.costTotal, rep.net);
      sm.cashStart = rep.cashStart; sm.cashEnd = rep.cashEnd;
      return sm;
    }
    if (period === 'w13' || period === 'w52') {
      const n = period === 'w13' ? 13 : 52;
      const rows = hist.slice(-n);
      if (!rows.length) return null;
      let line = emptyWeekLine(); let revenue = 0, costs = 0, net = 0, unlined = 0;
      for (const r of rows) {
        revenue += r.revenue; costs += r.costs; net += r.net;
        if (r.lines) line = addWeekLine(line, r.lines); else { unlined += 1; line.otherRev += Math.round(r.revenue - r.costs); }
      }
      const sm = summarizeLine(`近 ${n} 周（含 ${rows.length} 周记录${unlined ? `，其中 ${unlined} 周仅有汇总` : ''}）`, rows.length, line, revenue, costs, net);
      sm.cashStart = Math.round(rows[0].cash - rows[0].net); sm.cashEnd = Math.round(rows[rows.length - 1].cash);
      return sm;
    }
    if (period === 'year') {
      const y = yearly.find((x) => x.year === year);
      if (!y) {
        // 年度台账还没有（旧存档/第一周之前）：退回用本年度历史汇总
        const rows = hist.filter((h) => h.year === year);
        if (!rows.length) return null;
        let line = emptyWeekLine(); let revenue = 0, costs = 0, net = 0;
        for (const r of rows) { revenue += r.revenue; costs += r.costs; net += r.net; if (r.lines) line = addWeekLine(line, r.lines); else line.otherRev += Math.round(r.revenue - r.costs); }
        const sm = summarizeLine(`${year} 年累计（${rows.length} 周 · 年度台账自本周起建立）`, rows.length, line, revenue, costs, net);
        sm.cashEnd = rows[rows.length - 1].cash; return sm;
      }
      const sm = summarizeLine(`${y.year} 年年度财报（${y.weeks} 周）`, y.weeks, y.lines, y.revenue, y.costs, y.net);
      sm.cashEnd = y.cashEnd; return sm;
    }
    const yNum = Number(String(period).slice(1));
    const y = yearly.find((x) => x.year === yNum);
    if (!y) return null;
    const sm = summarizeLine(`${y.year} 年年度财报（${y.weeks} 周）`, y.weeks, y.lines, y.revenue, y.costs, y.net);
    sm.cashEnd = y.cashEnd; return sm;
  }, [period, rep, hist, yearly, year]);

  const totals = summary ? lineTotals(summary.line) : null;
  const margin = summary && summary.revenue > 0 ? summary.net / summary.revenue : 0;
  const divRows = summary ? ([
    { id: 'label', name: '💿 唱片事业部', rev: summary.line.labelRev, cost: summary.line.labelCost },
    { id: 'management', name: '🤵 经纪事业部', rev: summary.line.mgmtRev, cost: summary.line.mgmtCost },
    { id: 'corporate', name: '🏢 集团总部', rev: summary.line.corpRev, cost: summary.line.corpCost },
  ]) : [];

  // 单作品盈亏排行
  const relRows = useMemo(() => {
    const map = new Map<string, { releaseId: string; title: string; artist: string; revenue: number; cost: number; profit: number }>();
    const artistName = (id: string) => s.artists.find((a) => a.id === id)?.name ?? s.alumni.find((a) => a.id === id)?.name ?? '—';
    if (period === 'week' && rep) {
      for (const l of rep.byRelease) {
        const rel = s.releases.find((r) => r.id === l.releaseId);
        const cur = map.get(l.releaseId) ?? { releaseId: l.releaseId, title: l.title, artist: rel ? artistName(rel.artistId) : '—', revenue: 0, cost: 0, profit: 0 };
        cur.revenue += l.revenue; cur.cost += l.manufacturing + l.royalties + l.promo + (l.distribution ?? 0) + (l.overhead ?? 0); cur.profit += l.profit; map.set(l.releaseId, cur);
      }
    } else if (period === 'w13' || period === 'w52' || period === 'year' || period.startsWith('y')) {
      const n = period === 'w13' ? 13 : period === 'w52' ? 52 : null;
      const startAbs = n != null ? s.date.absWeek - n : -1;
      const yNum = n == null ? (period === 'year' ? year : Number(String(period).slice(1))) : null;
      for (const rel of s.releases) {
        for (const h of rel.history) {
          const inRange = n != null ? h.absWeek >= startAbs : (h.year === yNum);
          if (!inRange) continue;
          const cur = map.get(rel.id) ?? { releaseId: rel.id, title: rel.title, artist: artistName(rel.artistId), revenue: 0, cost: 0, profit: 0 };
          cur.revenue += h.revenue; cur.profit += h.profit; cur.cost += h.revenue - h.profit; map.set(rel.id, cur);
        }
      }
    }
    const arr = Array.from(map.values()).filter((x) => x.revenue !== 0 || x.profit !== 0);
    arr.sort((a, b) => relSort === 'profit' ? b.profit - a.profit : relSort === 'margin' ? (b.revenue ? b.profit / b.revenue : 0) - (a.revenue ? a.profit / a.revenue : 0) : b.revenue - a.revenue);
    return arr.slice(0, 15);
  }, [period, rep, s, relSort, year]);

  // r81：作品终身全成本盈亏（含应计版税 + 录制分摊，不含总部固定管理费）
  const fullRows = useMemo(() => {
    const artistName = (id: string) => s.artists.find((a) => a.id === id)?.name ?? s.alumni.find((a) => a.id === id)?.name ?? '—';
    return s.releases
      .filter((r) => r.launched && (r.totalRevenue ?? 0) > 0)
      .map((r) => ({ rel: r, artist: artistName(r.artistId), pl: releaseFullyLoadedPL(s, r) }))
      .sort((a, b) => b.pl.profit - a.pl.profit || b.pl.revenue - a.pl.revenue)
      .slice(0, 12);
  }, [s, relSort]);

  // 走势数据（周度现金流历史，最多 180 周）
  const trendRows = hist.slice(-trendRange);
  const trendLabels = trendRows.map((h) => `${h.year}·W${h.week}`);
  const cashSeries = [{ name: '期末现金', color: '#2f6f68', values: trendRows.map((h) => Math.round(h.cash)), area: true }];
  const plSeries = [
    { name: '总收入', color: '#b5442c', values: trendRows.map((h) => Math.round(h.revenue)), area: true },
    { name: '总成本', color: '#7b6c5c', values: trendRows.map((h) => Math.round(h.costs)) },
    { name: '经营净利', color: '#2e7b5c', values: trendRows.map((h) => Math.round(h.net)) },
  ];
  const periodOptions: { key: PeriodKey; label: string }[] = [
    { key: 'week', label: '本周' }, { key: 'w13', label: '近 13 周' }, { key: 'w52', label: '近 52 周' }, { key: 'year', label: `${year} 年累计` },
    ...yearly.slice().sort((a, b) => b.year - a.year).filter((y) => y.year !== year).map((y) => ({ key: `y${y.year}` as PeriodKey, label: `${y.year} 年` })),
  ];

  return (
    <div className="col" style={{ gap: 14 }}>
      <div className="card">
        <div className="card-title">📑 详细财报 <span className="more">周度 / 区间 / 年度利润表 · 事业部损益 · 单作品盈亏 · 现金流走势 · 历年台账</span></div>
        <div className="row wrap" style={{ gap: 6, alignItems: 'center' }}>
          <span className="small b">报告期</span>
          {periodOptions.slice(0, 4).map((o) => <button key={o.key} className={`btn small ${period === o.key ? 'dark' : ''}`} onClick={() => setPeriod(o.key)}>{o.label}</button>)}
          {periodOptions.length > 4 && (
            <select className="input small" style={{ padding: '4px 8px', width: 'auto' }} value={String(period).startsWith('y') || (period !== 'week' && period !== 'w13' && period !== 'w52' && period !== 'year') ? String(period) : ''} onChange={(e) => { if (e.target.value) setPeriod(e.target.value as PeriodKey); }}>
              <option value="">历年财报…</option>
              {periodOptions.slice(4).map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
            </select>
          )}
          {summary && <span className="chip">{summary.label}</span>}
        </div>
        {!summary || !totals ? <div className="empty" style={{ marginTop: 10 }}>推进一周后，这里会生成第一份详细财报（周度利润表、年度台账与现金流走势）。</div> : (
          <>
            <div className="grid g5" style={{ gap: 8, marginTop: 10 }}>
              <div className="kpi"><div className="k">总收入</div><div className="v">{fmtMoney(summary.revenue)}</div><div className="s">{summary.weeks} 周 · 周均 {fmtMoney(summary.revenue / Math.max(1, summary.weeks))}</div></div>
              <div className="kpi"><div className="k">总成本</div><div className="v">{fmtMoney(summary.costs)}</div><div className="s">成本率 {pct(summary.costs, summary.revenue)}</div></div>
              <div className="kpi"><div className="k">经营净利</div><div className="v" style={{ color: summary.net >= 0 ? 'var(--good)' : 'var(--bad)' }}>{fmtMoney(summary.net)}</div><div className="s">净利率 {pct(summary.net, summary.revenue)}</div></div>
              <div className="kpi"><div className="k">期末现金</div><div className="v">{summary.cashEnd != null ? fmtMoney(summary.cashEnd) : '—'}</div><div className="s">{summary.cashStart != null && summary.cashEnd != null ? `现金变动 ${summary.cashEnd - summary.cashStart >= 0 ? '+' : ''}${fmtMoney(summary.cashEnd - summary.cashStart)}` : '现金为负按周计息 1.5%'}</div></div>
              <div className="kpi"><div className="k">盈利质量</div><div className="v" style={{ fontSize: 14 }}>{margin >= 0.25 ? '优秀' : margin >= 0.1 ? '健康' : margin >= 0 ? '微利' : '亏损'}</div><div className="s">收入覆盖成本 {summary.costs > 0 ? (summary.revenue / summary.costs).toFixed(2) : '—'} 倍</div></div>
            </div>

            <div className="grid g2" style={{ gap: 12, marginTop: 12 }}>
              <div className="card flat" style={{ background: 'var(--card-2)' }}>
                <div className="card-title" style={{ fontSize: 15 }}>💵 收入明细（利润表 · 收入项）</div>
                {totals.revItems.map((it) => (
                  <div key={it.key} style={{ marginBottom: 6 }}>
                    <div className="row between small"><span>{it.icon} {it.name}</span><span className="mono b">{fmtMoney(it.value)} <span className="muted tiny">{pct(it.value, summary.revenue)}</span></span></div>
                    <Bar value={Math.max(0, it.value)} max={Math.max(1, totals.revSum)} color="#b5442c" thin />
                  </div>
                ))}
                <div className="row between" style={{ marginTop: 8, paddingTop: 6, borderTop: '1px solid var(--line)' }}>
                  <b>收入合计</b><b className="mono">{fmtMoney(totals.revSum)}</b>
                </div>
                {(summary.line.channelCuts ?? 0) > 0 && <div className="tiny muted" style={{ marginTop: 4, lineHeight: 1.55 }}>🏪 唱片店 / 数字平台 / 经销商分成已从销售收入中扣除：<b>{fmtMoney(summary.line.channelCuts ?? 0)}</b>（唱片店与大型零售约抽 30%–38%、iTunes/亚马逊抽 30%，直营渠道扣约 10% 手续费；销售收入为厂牌结算净额，不再把零售全价记成收入）。</div>}
                {Math.abs(totals.revSum - summary.revenue) > 2 && <div className="tiny muted" style={{ marginTop: 3 }}>与报表总收入差 {fmtMoney(summary.revenue - totals.revSum)}（四舍五入/一次性项目）。</div>}
              </div>
              <div className="card flat" style={{ background: 'var(--card-2)' }}>
                <div className="card-title" style={{ fontSize: 15 }}>🧾 成本明细（利润表 · 成本项）</div>
                {totals.costItems.map((it) => (
                  <div key={it.key} style={{ marginBottom: 6 }}>
                    <div className="row between small"><span>{it.icon} {it.name}</span><span className="mono b">{fmtMoney(it.value)} <span className="muted tiny">{pct(it.value, summary.costs)}</span></span></div>
                    <Bar value={Math.max(0, it.value)} max={Math.max(1, totals.costSum)} color="#7b6c5c" thin />
                  </div>
                ))}
                <div className="row between" style={{ marginTop: 8, paddingTop: 6, borderTop: '1px solid var(--line)' }}>
                  <b>成本合计</b><b className="mono">{fmtMoney(totals.costSum)}</b>
                </div>
                {Math.abs(totals.costSum - summary.costs) > 2 && <div className="tiny muted" style={{ marginTop: 3 }}>与报表总成本差 {fmtMoney(summary.costs - totals.costSum)}（约数）。</div>}
              </div>
            </div>

            <div className="section-label">分事业部损益</div>
            <table className="plain">
              <thead><tr><th>事业部</th><th className="right">收入</th><th className="right">收入占比</th><th className="right">成本</th><th className="right">利润</th><th className="right">利润率</th></tr></thead>
              <tbody>
                {divRows.map((d) => {
                  const profit = d.rev - d.cost;
                  return (
                    <tr key={d.id}>
                      <td>{d.name}</td><td className="right mono">{fmtMoney(d.rev)}</td><td className="right mono small">{pct(d.rev, summary.revenue)}</td>
                      <td className="right mono">{fmtMoney(d.cost)}</td><td className="right mono b" style={{ color: profit >= 0 ? 'var(--good)' : 'var(--bad)' }}>{fmtMoney(profit)}</td>
                      <td className="right mono small">{pct(profit, d.rev)}</td>
                    </tr>
                  );
                })}
                <tr style={{ fontWeight: 700 }}><td>合计</td><td className="right mono">{fmtMoney(summary.revenue)}</td><td className="right mono small">100%</td><td className="right mono">{fmtMoney(summary.costs)}</td><td className="right mono" style={{ color: summary.net >= 0 ? 'var(--good)' : 'var(--bad)' }}>{fmtMoney(summary.net)}</td><td className="right mono small">{pct(summary.net, summary.revenue)}</td></tr>
              </tbody>
            </table>
            <div className="tiny muted" style={{ marginTop: 6 }}>说明：收入/成本按周归集；并购、签约预付、办公室升级等一次性投入计入现金与相关周成本；r82 曲库收购的资产对价按资本性支出处理（仅交割费/尽调费入当期费用），强制处置回款计入资产处置现金流而非经营收入；跨期对比请结合「历年财报」台账。{s.finance.lastWeek ? ` 最近一周备注：${s.finance.lastWeek.notes.slice(0, 2).join(' ')}` : ''}{s.finance.lastWeek?.assetSales ? ` 该周另有曲库强制处置回款 ${fmtMoney(s.finance.lastWeek.assetSales)}（不计经营收入）。` : ''}</div>
          </>
        )}
      </div>

      <div className="card">
        <div className="card-title">🏆 单作品盈亏排行 <span className="more">{period === 'week' ? '本周' : summary?.label ?? ''} · 可切换排序并打开作品页</span>
          <span className="row" style={{ gap: 4 }}>
            {([['revenue', '按收入'], ['profit', '按利润'], ['margin', '按利润率']] as const).map(([k, label]) => <button key={k} className={`btn tiny ${relSort === k ? 'dark' : 'ghost'}`} onClick={() => setRelSort(k)}>{label}</button>)}
          </span>
        </div>
        {relRows.length === 0 ? <div className="empty">该报告期内没有作品产生收入或利润记录。</div> : (
          <table className="plain">
            <thead><tr><th style={{ width: 36 }}>#</th><th>作品 / 艺人</th><th className="right">收入</th><th className="right">期间成本（制造+版税+宣传+发行+分摊）</th><th className="right">期间贡献利润</th><th className="right">期间利润率</th></tr></thead>
            <tbody>
              {relRows.map((r, i) => (
                <tr key={r.releaseId} className="clickable" style={{ cursor: 'pointer' }} onClick={() => openWork(r.releaseId)} title="点击打开作品独立页">
                  <td><span className="rank-num" style={{ fontSize: 15 }}>{i + 1}</span></td>
                  <td><div className="b small">{r.title}</div><div className="tiny muted">{r.artist}</div></td>
                  <td className="right mono">{fmtMoney(r.revenue)}</td><td className="right mono">{fmtMoney(r.cost)}</td>
                  <td className="right mono b" style={{ color: r.profit >= 0 ? 'var(--good)' : 'var(--bad)' }}>{fmtMoney(r.profit)}</td>
                  <td className="right mono small">{r.revenue > 0 ? pct(r.profit, r.revenue) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div className="tiny muted" style={{ marginTop: 6 }}>上表为<b>期间口径</b>：只统计所选报告期内的周收入与当周运营/版税现金/发行/分摊成本，不含前期录制成本，因此不是终身利润率；终身全成本口径见下一张表。{period !== 'week' ? ' 区间/年度盈亏由各作品保留的周度历史（首周 + 最近 52 周）汇总；更早年份请参考当年年度台账。' : ''}</div>
      </div>

      <div className="card">
        <div className="card-title">💎 作品终身全成本盈亏（r81） <span className="more">收入 −（发行期运营 + 应计版税 + 录制/制作分摊）· 不含总部固定管理费与未回收预付坏账</span></div>
        {fullRows.length === 0 ? <div className="empty">暂无已上线且有收入的作品。</div> : (
          <table className="plain">
            <thead><tr><th style={{ width: 36 }}>#</th><th>作品 / 艺人</th><th className="right">收入</th><th className="right">全成本（运营 + 版税 + 录制）</th><th className="right">终身利润</th><th className="right">全成本利润率</th><th className="right">发行期运营 / 应计版税 / 录制分摊</th></tr></thead>
            <tbody>
              {fullRows.map((x, i) => (
                <tr key={x.rel.id} className="clickable" style={{ cursor: 'pointer' }} onClick={() => openWork(x.rel.id)} title="点击打开作品独立页">
                  <td><span className="rank-num" style={{ fontSize: 15 }}>{i + 1}</span></td>
                  <td><div className="b small">{x.rel.title}</div><div className="tiny muted">{x.artist} · {x.rel.releaseYear}</div></td>
                  <td className="right mono">{fmtMoney(x.pl.revenue)}</td>
                  <td className="right mono">{fmtMoney(x.pl.totalCost)}</td>
                  <td className="right mono b" style={{ color: x.pl.profit >= 0 ? 'var(--good)' : 'var(--bad)' }}>{fmtMoney(x.pl.profit)}</td>
                  <td className="right mono small">{x.pl.revenue > 0 ? `${(x.pl.margin * 100).toFixed(1)}%` : '—'}</td>
                  <td className="right mono tiny muted">{fmtMoney(x.pl.releaseOpsCost)} / {fmtMoney(x.pl.royaltyCost)} / {fmtMoney(x.pl.productionCost)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div className="tiny muted" style={{ marginTop: 6, lineHeight: 1.6 }}>口径：发行期运营 = 制造 / 宣传 / 发行履约 / 8% 厂牌运营分摊 / MV、拍台、收藏版等直接支出；应计版税 = 艺人版税按合同全额计提（不因预付金 recoup 抵扣而消失）+ 词曲池分成 + 制作人点数；录制分摊 = 企划 totalCost（制作人预付 / 周录制 / 母带 / AI 接入等）按同企划已上线作品均摊。参照三大唱片 FY2025–FY2026 营业利润率约 10%–21%、调整后 EBITDA/OIBDA 利润率约 20%–24%——单张热门作品全成本利润率高于公司整体营业利润率属正常，失败作品为负；公司 Salaries / Rent 等总部固定费只在公司周报体现。</div>
      </div>

      <div className="card">
        <div className="card-title">📈 财务走势（周度）
          <span className="more row" style={{ gap: 4 }}>
            {([26, 52, 180] as const).map((n) => <button key={n} className={`btn tiny ${trendRange === n ? 'dark' : 'ghost'}`} onClick={() => setTrendRange(n)}>近 {n} 周</button>)}
          </span>
        </div>
        {trendRows.length > 1 ? (
          <div className="grid g2" style={{ gap: 14 }}>
            <div>
              <div className="section-label" style={{ marginTop: 0 }}>收入 / 成本 / 经营净利（每周期）</div>
              <TrendChart labels={trendLabels} series={plSeries} height={170} valueFmt={(v) => fmtMoney(v)} />
            </div>
            <div>
              <div className="section-label" style={{ marginTop: 0 }}>期末现金余额</div>
              <TrendChart labels={trendLabels} series={cashSeries} height={170} valueFmt={(v) => fmtMoney(v)} />
            </div>
          </div>
        ) : <div className="empty">推进至少 2 周后显示财务走势曲线。</div>}
      </div>

      <div className="card">
        <div className="card-title">🗂️ 历年财报（年度台账） <span className="more">逐年累计收入 / 成本 / 净利 / 年末现金 · 点击年份查看该年利润表</span></div>
        {yearly.length === 0 ? <div className="empty">年度台账将从本周起累计（旧存档此前年份可查看上方「近 52 周」走势与各作品页周度财务）。</div> : (
          <table className="plain">
            <thead><tr><th>年份</th><th className="right">周数</th><th className="right">总收入</th><th className="right">总成本</th><th className="right">经营净利</th><th className="right">净利率</th><th className="right">年末现金</th><th></th></tr></thead>
            <tbody>
              {yearly.slice().sort((a, b) => b.year - a.year).map((y) => (
                <tr key={y.year} className={period === `y${y.year}` || (period === 'year' && y.year === year) ? 'mine' : ''}>
                  <td className="b">{y.year} 年{y.year === year ? '（进行中）' : ''}</td>
                  <td className="right mono">{y.weeks}</td><td className="right mono">{fmtMoney(y.revenue)}</td><td className="right mono">{fmtMoney(y.costs)}</td>
                  <td className="right mono b" style={{ color: y.net >= 0 ? 'var(--good)' : 'var(--bad)' }}>{fmtMoney(y.net)}</td>
                  <td className="right mono small">{pct(y.net, y.revenue)}</td><td className="right mono">{fmtMoney(y.cashEnd)}</td>
                  <td className="right"><button className="btn tiny" onClick={() => setPeriod(y.year === year ? 'year' : `y${y.year}`)}>查看利润表</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div className="tiny muted" style={{ marginTop: 6 }}>累计：公司成立以来总收入 {fmtMoney(s.label.totalRevenue)} · 总成本 {fmtMoney(s.label.totalCosts)} · 累计净额 {fmtMoney((s.label.totalRevenue ?? 0) - (s.label.totalCosts ?? 0))} · 当前现金 {fmtMoney(s.label.cash)}。</div>
      </div>
    </div>
  );
}
