/* 公司与财务：总部办公室、员工团队、子厂牌矩阵、自动化/托管、事业部财务与现金预测、曲库交易、电台收购、公司目标 */
import React, { useMemo, useState } from 'react';
import { useStore, reportResult } from '../../store';
import { OFFICES, ROLES, ROLE_MAP, IMPRINT_ARCHETYPES } from '../../game/content';
import type { RoleId } from '../../game/types';
import { officeDef, rentFor, upgradeCostFor, staffSlotsUsed, feeFor, BOSS_AGENT_CAP } from '../../game/staff';
import { dollarScale } from '../../game/eras';
import { roleEnabled, roleTeamInfo } from '../../game/roles';
import {
  upgradeOfficeAction, refreshStaffCandidatesAction, hireStaffAction, fireStaffAction, toggleStaffEnabled, setAutomation,
  setMasterAutopilot, setPromoBudget, setAutoProduceBudget, createImprintAction, cancelImprintAction, assignHeadToImprintAction, setArtistImprint, setArtistPolicy, setArtistAutoProduce, assignAgent,
  sellCatalogAction, sellPublishingAction, buyRadioGroupAction, acquireTargetAction, dueDiligenceAction, divestAcquisitionAction, takeLoanAction, repayLoanAction,
} from '../../game/actions';
import { LOAN_TERMS, loanApr, loanCreditLimit, loanMinAmount, quoteLoan, type LoanTerm } from '../../game/loans';
import { acquisitionTargets } from '../../game/acquisition';
import { DiscountPanel } from '../DiscountPanel';
import { ManufacturingPanel, IdolShowPanel, ChannelDealPanel } from '../CompanyPlusPanels';
import { FinancePanel } from '../FinancePanel';
import { ImprintFinancePanel } from '../ImprintFinancePanel';
import { AiMusicPanel } from '../AiMusicPanel';
import { FanEconomyPanel } from '../FanEconomyPanel';
import { CatalogPanel } from '../CatalogPanel';
import { EndorsementPanel } from '../EndorsementPanel';
import { SyncPanel } from '../SyncPanel';
import { FanOpsPanel } from '../FanOpsPanel';
import { catalogValue, canSellCatalog } from '../../game/extras';
import { publishingCatalogQuote } from '../../game/publishing';
import { campaignWeeklyCost, companyLifetimeUnits } from '../../game/releases';
import { forecastCashFlow } from '../../game/forecast';
import { RADIO_FORMATS } from '../../game/names';
import { radioStationTaste, radioTasteFor, radioProfile, availableRadioProfiles } from '../../game/radioformats';
import { GENRE_MAP } from '../../game/genres';
import { currentImprintPlan, planProgress } from '../../game/labelplan';
import { delegationSummary, delegationOf } from '../../game/delegation';
import { Avatar, Stars, Tabs, Modal, Bar, fmtMoney, fmtNum, fmtFans, StatusBadge } from '../components';
import { ArtistAutomationCard } from '../ArtistAutomationCard';
import { artistPresetOf } from '../../game/delegation';

const HEAD_ROLE_META = { icon: '🎨', title: '厂牌主理人', divisionName: '唱片事业部', desc: '子厂牌主理人：负责子厂牌经营，技能星级为旗下匹配定位艺人提供额外作品质量与发行加成。' };
function roleMeta(role: any) { return (ROLE_MAP as any)[role] ?? HEAD_ROLE_META; }

export function CompanyPage() {
  const { state, perform, toast } = useStore();
  const [tab, setTab] = useState('office');
  const [group, setGroup] = useState('hq');
  if (!state) return null;
  const s = state;
  const GROUPS: { id: string; label: string; icon: string; desc: string; tabs: { id: string; label: string }[] }[] = [
    { id: 'hq', label: '总部与团队', icon: '🏢', desc: '办公室 / 详细财报 / 团队 / 子厂牌 / 厂牌财报', tabs: [
      { id: 'office', label: '总部与财务' }, { id: 'finance', label: '详细财报' },
      { id: 'imprintf', label: `厂牌财报 (${s.imprints.length})` },
      { id: 'staff', label: `团队 (${s.staff.length}/${officeDef(s.officeLevel).staffSlots})` }, { id: 'imprints', label: `子厂牌矩阵 (${s.imprints.length}/5)` },
    ] },
    { id: 'grow', label: '扩张与营销', icon: '🤝', desc: '并购部 / 选秀 / 全品类折扣', tabs: [
      { id: 'ma', label: `并购部 (${s.acquisitions?.length ?? 0})` }, { id: 'idol', label: '选秀练习生' }, { id: 'discounts', label: '全品类折扣' },
    ] },
    { id: 'brand', label: '商务与代言', icon: '💼', desc: '品牌代言与商务经纪：广告战役 / 品牌大使 / 联名合作 · 品类独家与道德条款 · 加价谈判', tabs: [{ id: 'endorse', label: '品牌代言与商务' }] },
    { id: 'sync', label: '影视与同步', icon: '🎬', desc: '正式音乐同步授权（Major Sync）：影视剧 / 全国广告 / AAA 游戏 / 预告片 · 授权期与地域 · 品类独家 · 买断 vs 后端版税', tabs: [{ id: 'sync', label: '音乐同步授权' }] },
    { id: 'catalog', label: '版权曲库', icon: '📚', desc: '曲库交易市场 / 尽调 / 估值倍数与利率 / 版税基金与贷款 / 主动运营', tabs: [{ id: 'catalog', label: '曲库投资与运营' }] },
    { id: 'ops', label: '制造与渠道', icon: '🏭', desc: '全球制造网络 / 渠道与平台', tabs: [{ id: 'mfg', label: '全球制造网络' }, { id: 'channels', label: '渠道与平台' }] },
    { id: 'fans', label: '粉丝经济', icon: '💎', desc: '超级粉丝与直营 / 会员订阅 / 专属内容 / D2C 限定掉落 / VIP 粉丝体验 / 粉丝众筹 / 粉圈打投作战室（流媒体听歌派对 / 短视频挑战 / 多版本矩阵 / 论坛控评）', tabs: [{ id: 'superfan', label: '超级粉丝与直营' }, { id: 'fanops', label: '粉圈打投作战室' }] },
    { id: 'ai', label: 'AI 与合规', icon: '🤖', desc: 'AI 实验室与治理 / AI 制作辅助 / 生成式单曲 / AI 翻唱 / 训练授权 / 平台检测与诉讼', tabs: [{ id: 'ai', label: 'AI 实验室与治理' }] },
    { id: 'auto', label: '自动化', icon: '🤖', desc: '公司权责 + 每位歌手独立自动化 / 分工', tabs: [{ id: 'auto', label: '公司权责' }, { id: 'artistAuto', label: '艺人自动化' }] },
  ];
  const curGroup = GROUPS.find((g) => g.id === group) ?? GROUPS[0];
  const selectGroup = (gid: string) => { const g = GROUPS.find((x) => x.id === gid) ?? GROUPS[0]; setGroup(g.id); if (!g.tabs.some((x) => x.id === tab)) setTab(g.tabs[0].id); };
  const selectTab = (tid: string) => { setTab(tid); const g = GROUPS.find((x) => x.tabs.some((y) => y.id === tid)); if (g) setGroup(g.id); };
  return (
    <div>
      <div className="page-head">
        <div>
          <h2>🏢 公司与财务</h2>
          <div className="sub">按「总部与团队 / 扩张与营销 / 商务与代言 / 影视与同步 / 版权曲库 / 制造与渠道 / 粉丝经济 / AI 与合规 / 自动化」九组管理公司：升级办公室、雇佣团队、创立子厂牌、并购、品牌代言、正式音乐同步授权、曲库投资、制造议价、渠道合约、超级粉丝直营与 AI 音乐治理</div>
        </div>
        <div className="grow" />
        <div className="seg">
          <button className={s.automation.masterAutopilot ? 'on' : ''} onClick={() => { perform((d) => setMasterAutopilot(d, !s.automation.masterAutopilot)); toast(s.automation.masterAutopilot ? '已关闭一键托管：员工仍按各自开关执行' : '一键托管已开启：主管/老板将自动运转基础流程（可在“自动化”页细调）', 'good'); }}>{s.automation.masterAutopilot ? '🤖 一键托管：开' : '🤖 一键托管：关'}</button>
        </div>
      </div>
      <div className="row wrap" style={{ gap: 6, marginBottom: 8 }}>
        {GROUPS.map((g) => (
          <button key={g.id} className={`btn small ${curGroup.id === g.id ? 'dark' : ''}`} title={g.desc} onClick={() => selectGroup(g.id)}>{g.icon} {g.label}</button>
        ))}
      </div>
      {curGroup.tabs.length > 1 && (
        <Tabs value={tab} onChange={selectTab} tabs={curGroup.tabs} />
      )}
      {curGroup.tabs.length <= 1 && (
        <div className="section-label" style={{ marginTop: 2 }}>{curGroup.desc}</div>
      )}
      {tab === 'office' && <OfficeTab />}
      {tab === 'finance' && <FinancePanel />}
      {tab === 'imprintf' && <ImprintFinancePanel />}
      {tab === 'staff' && <StaffTab />}
      {tab === 'imprints' && <ImprintTab />}
      {tab === 'ma' && <AcquisitionTab />}
      {tab === 'endorse' && <EndorsementPanel />}
      {tab === 'sync' && <SyncPanel />}
      {tab === 'catalog' && <CatalogPanel />}
      {tab === 'discounts' && <DiscountPanel />}
      {tab === 'mfg' && <ManufacturingPanel />}
      {tab === 'idol' && <IdolShowPanel />}
      {tab === 'channels' && <ChannelDealPanel />}
      {tab === 'superfan' && <FanEconomyPanel />}
      {tab === 'fanops' && <FanOpsPanel />}
      {tab === 'ai' && <AiMusicPanel />}
      {tab === 'auto' && <AutoTab />}
      {tab === 'artistAuto' && <ArtistAutoTab />}
    </div>
  );
}

/* ------------------------------- r57：银行授信与贷款 ------------------------------- */

function BankLoanCard() {
  const { state, perform, toast } = useStore();
  const s = state!;
  const loan = s.bankLoan && s.bankLoan.outstanding > 0 ? s.bankLoan : null;
  const limit = loanCreditLimit(s);
  const apr = loanApr(s);
  const minLoan = loanMinAmount(s);
  const [term, setTerm] = useState<LoanTerm>(52);
  const [amount, setAmount] = useState('');
  const suggested = Math.max(minLoan, Math.min(limit, Math.floor((limit * 0.5) / 500) * 500));
  const amt = Number(amount) > 0 ? Math.floor(Number(amount)) : suggested;
  const quote = quoteLoan(s, amt, term);
  const doBorrow = () => {
    if (!quote.ok) { toast(quote.error ?? '无法借款', 'bad'); return; }
    reportResult(perform((d) => takeLoanAction(d, amt, term)));
  };
  const doRepay = () => {
    if (!loan) return;
    if (window.confirm(`提前还清银行贷款？\n将一次性支付剩余本金 $${Math.round(loan.outstanding).toLocaleString()}（免违约金），可省下后续利息。`)) reportResult(perform((d) => repayLoanAction(d)));
  };
  return (
    <div className="card">
      <div className="card-title">🏦 银行授信与贷款 <span className="more">同一时间最多一笔未还清 · 每周自动等额本息扣款 · 可随时提前还清（免违约金）</span></div>
      <div className="grid g4" style={{ gap: 8 }}>
        <div className="kpi"><div className="k">当前授信额度</div><div className="v">{fmtMoney(limit)}</div><div className="s">随厂牌声望与办公室等级提升（按年代通胀折算）</div></div>
        <div className="kpi"><div className="k">年利率（APR）</div><div className="v">{(apr * 100).toFixed(1)}%</div><div className="s">年代基准利率 × 厂牌信用息差</div></div>
        <div className="kpi"><div className="k">贷款状态</div><div className="v">{loan ? `剩 ${fmtMoney(loan.outstanding)}` : '无贷款'}</div><div className="s">{loan ? `周供 ${fmtMoney(loan.weeklyPayment)} · 还剩 ${loan.weeksLeft}/${loan.totalWeeks} 周` : '资金周转不过来时可借入应急或投资'}</div></div>
        <div className="kpi"><div className="k">累计已付利息</div><div className="v">{fmtMoney(loan ? loan.totalInterestPaid : 0)}</div><div className="s">{loan ? `本金 ${fmtMoney(loan.principal)} · 年利率 ${(loan.annualRate * 100).toFixed(1)}%` : '利息计入财务简报「透支 / 贷款利息」'}</div></div>
      </div>
      {loan ? (
        <div className="row wrap" style={{ gap: 8, alignItems: 'center', marginTop: 10 }}>
          <span className="small muted">当前贷款剩余本金 <b>{fmtMoney(loan.outstanding, false)}</b>，每周还款 <b>{fmtMoney(loan.weeklyPayment, false)}</b>（其中利息约 {fmtMoney(Math.round(loan.outstanding * loan.annualRate / 52), false)}），还剩 <b>{loan.weeksLeft}</b> 周。提前还清可省下后续利息。</span>
          <button className="btn small primary" onClick={doRepay}>提前还清（{fmtMoney(Math.round(loan.outstanding), false)}）</button>
        </div>
      ) : (
        <div className="row wrap" style={{ gap: 8, alignItems: 'flex-end', marginTop: 10 }}>
          <div className="field" style={{ minWidth: 170 }}>
            <label>借款金额（最低 {fmtMoney(minLoan, false)} · 最高 {fmtMoney(limit, false)}）</label>
            <input className="input" type="number" min={minLoan} max={limit} step={500} value={amount} placeholder={String(suggested)} onChange={(e) => setAmount(e.target.value)} />
          </div>
          <div className="field">
            <label>还款期限</label>
            <div className="seg">
              {LOAN_TERMS.map((t) => <button key={t} className={term === t ? 'on' : ''} onClick={() => setTerm(t)}>{t === 26 ? '26 周（半年）' : t === 52 ? '52 周（1 年）' : '104 周（2 年）'}</button>)}
            </div>
          </div>
          <div className="field" style={{ minWidth: 220 }}>
            <label>试算</label>
            <div className="small">{quote.ok ? <>每周还 <b>{fmtMoney(quote.weeklyPayment, false)}</b> · 预计总利息 <b>{fmtMoney(quote.totalInterest, false)}</b>（最后一期 {fmtMoney(quote.lastPayment, false)}）</> : <span style={{ color: 'var(--danger-text)' }}>✗ {quote.error}</span>}</div>
          </div>
          <button className="btn small primary" disabled={!quote.ok} title={quote.ok ? '' : quote.error} onClick={doBorrow}>借入 {fmtMoney(amt, false)}（{term} 周）</button>
        </div>
      )}
      <div className="tiny muted" style={{ marginTop: 6 }}>💡 贷款到账计入现金（不算收入）；每周还款自动从现金扣除——利息计入「透支 / 贷款利息」，本金计入其他费用（不受难度收入/成本系数缩放）。非沙盒模式下若因还款导致现金跌破破产线仍会破产，请量力而行。</div>
    </div>
  );
}

/* ------------------------------- 总部与财务 ------------------------------- */

function OfficeTab() {
  const { state, perform } = useStore();
  const [radioDetail, setRadioDetail] = useState<string | null>(null);
  const s = state!;
  const year = s.date.year;
  const scale = dollarScale(year);
  const cur = officeDef(s.officeLevel);
  const next = OFFICES[s.officeLevel + 1];
  const upCost = upgradeCostFor(s);
  const rent = rentFor(s);
  const rep = s.finance.lastWeek;
  const fc = useMemo(() => forecastCashFlow(s, 8), [s]);
  const [confirmSell, setConfirmSell] = useState<string | null>(null);
  const [confirmPubSell, setConfirmPubSell] = useState<string | null>(null);
  const branchCost = Object.values(s.regionOps ?? {}).filter((o) => o.mode === 'branch').length * 0;
  void branchCost;

  return (
    <div className="col" style={{ gap: 14 }}>
      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
        <div className="card">
          <div className="card-title">🏢 办公室与租金</div>
          <div className="notice">
            <b style={{ fontSize: 15 }}>{cur.name}</b>（共 {OFFICES.length} 级中的第 {s.officeLevel + 1} 级）· {cur.desc}
          </div>
          <div className="grid g4" style={{ marginTop: 10 }}>
            <div className="kpi"><div className="k">艺人容量</div><div className="v">{s.artists.length}/{cur.rosterCap}</div></div>
            <div className="kpi"><div className="k">员工工位</div><div className="v">{staffSlotsUsed(s)}/{cur.staffSlots}</div></div>
            <div className="kpi"><div className="k">每周租金</div><div className="v">{fmtMoney(rent)}</div></div>
            <div className="kpi"><div className="k">每周薪资</div><div className="v">{fmtMoney(s.staff.reduce((t, x) => t + x.salary, 0))}</div></div>
          </div>
          {next ? (
            <div style={{ marginTop: 10 }}>
              <div className="row between"><span className="small">下一级：<b>{next.name}</b>（艺人容量 {next.rosterCap} 组 · 工位 {next.staffSlots} 个 · 周租约 {fmtMoney(next.rentBase * scale)}）</span><button className="btn primary" disabled={s.label.cash < upCost} onClick={() => reportResult(perform((d) => upgradeOfficeAction(d)))}>升级（{fmtMoney(upCost)}）</button></div>
              <div className="tiny muted" style={{ marginTop: 4 }}>{next.desc} 升级费用与租金随年代通胀调整。</div>
            </div>
          ) : <div className="notice good" style={{ marginTop: 10 }}>已经是最高等级的「娱乐帝国」。</div>}
          <div className="tiny muted" style={{ marginTop: 8 }}>老板亲自直管艺人上限 {BOSS_AGENT_CAP} 组；更多艺人需要雇佣经纪人（每人最多带 3 组）。</div>
        </div>

        <div className="card">
          <div className="card-title">📊 上周财务简报（{rep ? `${rep.year} 年第 ${rep.week} 周` : '尚无记录'}）</div>
          {rep ? (
            <>
              <div className="grid g4" style={{ gap: 8 }}>
                <div className="kpi"><div className="k">总收入</div><div className="v">{fmtMoney(rep.revenueTotal)}</div></div>
                <div className="kpi"><div className="k">总成本</div><div className="v">{fmtMoney(rep.costTotal)}</div></div>
                <div className="kpi"><div className="k">净额</div><div className="v" style={{ color: rep.net >= 0 ? 'var(--good)' : 'var(--bad)' }}>{fmtMoney(rep.net)}</div></div>
                <div className="kpi"><div className="k">期末现金</div><div className="v">{fmtMoney(rep.cashEnd)}</div></div>
              </div>
              <div className="grid g2" style={{ gap: 10, marginTop: 10 }}>
                <div>
                  <div className="section-label" style={{ marginTop: 0 }}>收入明细</div>
                  {([
                    ['唱片销售', rep.salesRevenue], ['流媒体', rep.streamingRevenue], ['经纪/商务', rep.bookingRevenue], ['电台广告', rep.radioAdRevenue],
                  ] as [string, number][]).map(([k, v]) => <div key={k} className="row between small" style={{ padding: '2px 0' }}><span className="muted">{k}</span><span className="mono">{fmtMoney(v as number)}</span></div>)}
                </div>
                <div>
                  <div className="section-label" style={{ marginTop: 0 }}>成本明细</div>
                  {([
                    ['制造/生产', (rep.manufacturing ?? 0) + (rep.production ?? 0)], ['发行/履约/代收', rep.distributionCost ?? 0], ['厂牌运营分摊', rep.overheadCost ?? 0], ['版税', rep.royalties], ['宣传投放', rep.promotion], ['薪资', rep.salaries], ['租金', rep.rent], ['利息', rep.interest], ['其他', rep.otherCosts],
                  ] as [string, number][]).map(([k, v]) => <div key={k} className="row between small" style={{ padding: '2px 0' }}><span className="muted">{k}</span><span className="mono">{fmtMoney(v as number)}</span></div>)}
                </div>
              </div>
              <div className="section-label">分事业部业绩</div>
              <table className="plain">
                <thead><tr><th>事业部</th><th className="right">收入</th><th className="right">成本</th><th className="right">利润</th></tr></thead>
                <tbody>
                  {([['management', '经纪事业部'], ['label', '唱片事业部'], ['corporate', '集团总部']] as const).map(([k, name]) => (
                    <tr key={k}><td>{name}</td><td className="right mono">{fmtMoney(rep.divisions?.[k]?.revenue ?? 0)}</td><td className="right mono">{fmtMoney(rep.divisions?.[k]?.costs ?? 0)}</td><td className="right mono" style={{ color: (rep.divisions?.[k]?.profit ?? 0) >= 0 ? 'var(--good)' : 'var(--bad)' }}>{fmtMoney(rep.divisions?.[k]?.profit ?? 0)}</td></tr>
                  ))}
                </tbody>
              </table>
              {rep.notes.length > 0 && <div className="col" style={{ gap: 4, marginTop: 8 }}>{rep.notes.map((n, i) => <div key={i} className="notice small" style={{ padding: '5px 8px' }}>{n}</div>)}</div>}
            </>
          ) : <div className="empty">推进一周后这里会出现详细的财务简报。</div>}
        </div>
      </div>

      <BankLoanCard />

      <div className="grid" style={{ gridTemplateColumns: '1.1fr .9fr' }}>
        <div className="card">
          <div className="card-title">🔮 未来 8 周现金预测（预测师）<span className="more">已承诺支出 {fmtMoney(fc.committedOut)} · 预期入账 {fmtMoney(fc.expectedIn)}</span></div>
          {fc.warnings.map((w, i) => <div key={i} className="notice warn small" style={{ marginBottom: 5 }}>{w}</div>)}
          <table className="plain">
            <thead><tr><th>周</th><th className="right">预计流入</th><th className="right">预计流出</th><th className="right">净额</th><th className="right">期末现金</th><th>备注</th></tr></thead>
            <tbody>{fc.rows.map((r) => <tr key={r.offset}><td>+{r.offset} 周</td><td className="right mono">{fmtMoney(r.inflow)}</td><td className="right mono">{fmtMoney(r.outflow)}</td><td className="right mono" style={{ color: r.net >= 0 ? 'var(--good)' : 'var(--bad)' }}>{fmtMoney(r.net)}</td><td className="right mono b" style={{ color: r.cash < 0 ? 'var(--bad)' : undefined }}>{fmtMoney(r.cash)}</td><td className="tiny muted">{r.note}</td></tr>)}</tbody>
          </table>
          <div className="tiny muted" style={{ marginTop: 6 }}>现金为负会按周计息 1.5%（有上限），非沙盒模式下现金跌破按年代通胀调整后的破产线会宣告破产。</div>
        </div>
        <div className="card">
          <div className="card-title">📡 美国电台集团收购 <span className="more">电台只在美国市场存在（K/W 呼号 · 美国各广播区域）· 最多持有 3 家，同档位不可重复</span></div>
          {s.radioMarket.owned.length > 0 && <div className="col" style={{ gap: 6, marginBottom: 8 }}>{s.radioMarket.owned.map((o) => { const rt = radioStationTaste(o); return (<div key={o.id} className="notice good small"><div className="row wrap" style={{ gap: 6 }}><span className="grow">📻 已持有：<b>{o.name}</b>（{o.tierName}{o.format ? ` · ${o.format}` : ''}）· 每周广告净收入 {fmtMoney(o.weeklyAdIncome)} · 旗下在宣作品电台听众保底 +{(o.tier + 1) * 6}%</span><button className="btn tiny" onClick={() => setRadioDetail(o.id)}>📋 详情</button></div><div className="tiny" style={{ marginTop: 2 }}><span className="good">❤️ 喜欢：{rt.likes.map((g) => GENRE_MAP[g]?.name ?? g).join('、') || '—'}</span> · <span className="bad">💔 不喜欢：{rt.dislikes.map((g) => GENRE_MAP[g]?.name ?? g).join('、') || '—'}</span></div></div>); })}</div>}
          {s.radioMarket.offers.length === 0 && <div className="empty">目前没有美国电台集团求售。提升厂牌声望与现金后，会陆续有电台集团主动报价。</div>}
          {s.radioMarket.offers.map((o) => (
            <div key={o.id} className="list-row">
              <div className="grow"><b className="small">{o.name} <span className="chip">{o.tierName}</span>{o.format && <span className="chip blue">{o.format}</span>}</b><div className="tiny muted">{o.formatDesc ? `${o.formatDesc} · ` : ''}收购价约 {fmtMoney(o.price, false)} · 每周广告净收入 {fmtMoney(o.weeklyAdIncome)} · 回报期约 {Math.round(o.price / Math.max(1, o.weeklyAdIncome))} 周 · 旗下作品电台听众 +{(o.tier + 1) * 6}%</div><div className="tiny" style={{ marginTop: 2 }}>{(() => { const rt = radioStationTaste(o); return <><span className="good">❤️ 喜欢：{rt.likes.map((g) => GENRE_MAP[g]?.name ?? g).join('、') || '—'}</span> · <span className="bad">💔 不喜欢：{rt.dislikes.map((g) => GENRE_MAP[g]?.name ?? g).join('、') || '—'}</span></>; })()}</div></div>
              <span className="row" style={{ gap: 5 }}><button className="btn small ghost" onClick={() => setRadioDetail(o.id)}>📋 详情</button><button className="btn small primary" disabled={s.label.cash < o.price || s.radioMarket.owned.some((x) => x.tier === o.tier)} title={s.radioMarket.owned.some((x) => x.tier === o.tier) ? '同档位已持有，不能重复收购' : s.label.cash < o.price ? `现金不足：还差 ${fmtMoney(o.price - s.label.cash, false)}` : ''} onClick={() => reportResult(perform((d) => buyRadioGroupAction(d, o.id)))}>{s.radioMarket.owned.some((x) => x.tier === o.tier) ? '同档已持有' : s.label.cash < o.price ? `现金不足（差 ${fmtMoney(o.price - s.label.cash)}）` : `收购（${fmtMoney(o.price)}）`}</button></span>
            </div>
          ))}
          <details style={{ marginTop: 8 }}>
            <summary className="small" style={{ cursor: 'pointer', fontWeight: 600 }}>📻 全美电台分类一览（{s.date.year} 年存在 {availableRadioProfiles(s.date.year).length} 类 / 共 {RADIO_FORMATS.length} 类 · 随年代出现/消失 · 点击展开）</summary>
            <div className="row wrap" style={{ gap: 4, marginTop: 6 }}>
              {availableRadioProfiles(s.date.year).map((p) => <span key={p.name} className="chip" style={{ fontSize: 10.5 }} title={`${p.desc}（${p.audience}）`}>{p.name}</span>)}
            </div>
            <div className="tiny muted" style={{ marginTop: 4 }}>电台只在美国市场存在，且分类随现实年代出现/消失（例如 80 年代没有嘻哈电台、EDM 电台与 Americana 电台；大乐队电台到 60 年代初就退出历史舞台；合成器流行电台 70 年代末出现）。收购邀约只会使用当年存在的分类；全美电台只在美国计分，其他市场只做销量、巡演与地区营销。</div>
          </details>
        </div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: '1.1fr .9fr' }}>
        <div className="card">
          <div className="card-title">💼 曲库交易（Catalog Sale）<span className="more">按作品收入 / 认证 / 历史总榜 / 名气 / 死忠估值</span></div>
          {(() => {
            // r57：离队艺人的已发行作品母带若仍归公司（全约 / 唱片约），曲库照常属于公司资产——继续列在这里，可出售套现
            const catalogArtists = [...s.artists, ...s.alumni.filter((a) => a.mastersWithCompany && a.leftAbsWeek != null && s.releases.some((r) => r.artistId === a.id && r.launched && !r.soldCatalog))];
            if (catalogArtists.length === 0) return <div className="empty">还没有签约艺人。</div>;
            return catalogArtists.map((a) => {
              const isAlumni = a.leftAbsWeek != null;
              const chk = canSellCatalog(s, a.id);
              const val = catalogValue(s, a.id);
              return (
                <div key={a.id} className="list-row">
                  <Avatar look={a.look} size={36} />
                  <div className="grow"><b className="small">{a.name}</b> {isAlumni ? <span className="chip gold" title="已离队，但全约 / 唱片约期间发行的作品母带与录音版权仍归公司所有：旧作继续产生销售收入，也可出售曲库">离队 · 母带仍归公司</span> : <StatusBadge artist={a} small />}<div className="tiny muted">曲库估值 <b className="mono">{fmtMoney(val, false)}</b>{chk.ok ? '' : ` · ${chk.reason}`}</div></div>
                  {confirmSell === a.id ? (
                    <div className="row" style={{ gap: 4 }}>
                      <button className="btn tiny ghost" onClick={() => setConfirmSell(null)}>再想想</button>
                      <button className="btn tiny primary" onClick={() => { const r = perform((d) => sellCatalogAction(d, a.id)); setConfirmSell(null); reportResult(r); }}>确认出售（税前 {fmtMoney(val)}）</button>
                    </div>
                  ) : <button className="btn small" disabled={!chk.ok} onClick={() => setConfirmSell(a.id)}>出售曲库</button>}
                </div>
              );
            });
          })()}
          <div className="notice" style={{ marginTop: 8 }}>出售后一次性拿到巨额现金，但这些作品之后的销售收入全部归买方（公司收入归 0），且不再计入地区榜。适合现金吃紧或想套现转型时使用。<br />💡 全约 / 唱片约艺人的已发行作品母带与录音版权永远归公司：即使艺人离队，旧作仍继续产生收入，曲库也仍可在这里出售。</div>

          {/* r74：词曲版权交易（Publishing Catalog Sale · NPS 倍数估值） */}
          <div className="section-label" style={{ marginTop: 14 }}>🎼 词曲版权交易（Publishing Catalog · NPS 倍数估值）</div>
          <div className="tiny muted" style={{ marginBottom: 6, lineHeight: 1.55 }}>
            过去 52 周作品收入 × 词曲池 14% × 公司词曲份额 = 年化净出版收入（NPS）；按 8–30× 估值（2024 年 $20M+ 曲库交易平均约 16.1× NPS：常规约 15× / 经典 18–25× / 标志性 25–35×）。出售的是公司持有的词曲份额：一次性回笼现金，此后该艺人作品的词曲池分成归买方、公司不再入账；<b>录音母带仍归公司</b>，唱片曲库仍可另行出售。
          </div>
          {(() => {
            const pubArtists = s.artists.filter((a) => (a.contract.publishingShare ?? 0) > 0 || a.publishingSoldAbsWeek != null);
            if (pubArtists.length === 0) return <div className="empty small">当前没有持有词曲分成的艺人（唱片约 / 发行授权约 publishingShare = 0）。</div>;
            return pubArtists.map((a) => {
              const q = publishingCatalogQuote(s, a.id);
              const sold = a.publishingSoldAbsWeek != null;
              return (
                <div key={a.id} className="list-row">
                  <Avatar look={a.look} size={32} />
                  <div className="grow">
                    <b className="small">{a.name}</b>{' '}
                    <span className="chip tiny">词曲份额 {Math.round((a.contract.publishingShare ?? 0) * 100)}%</span>{' '}
                    {sold
                      ? <span className="chip tiny gold">已售出 · 第 {a.publishingSoldAbsWeek} 周（{fmtMoney(a.publishingSoldValue ?? 0, false)}）</span>
                      : <span className="chip tiny">年化 NPS {fmtMoney(q.annualNps, false)} × {q.multiple.toFixed(1)}×</span>}
                    <div className="tiny muted">
                      {sold ? '未来词曲池分成归买方，公司不再入账；母带与唱片曲库仍归公司。'
                        : q.ok ? `出版商报价 ${fmtMoney(q.value, false)} · 估值区间 ${q.minMultiple.toFixed(1)}–${q.maxMultiple.toFixed(1)}×（过去 52 周流水 ${fmtMoney(q.trailingRevenue, false)}）`
                          : q.reason}
                    </div>
                  </div>
                  {!sold && (confirmPubSell === a.id ? (
                    <div className="row" style={{ gap: 4 }}>
                      <button className="btn tiny ghost" onClick={() => setConfirmPubSell(null)}>再想想</button>
                      <button className="btn tiny primary" onClick={() => { const id = a.id; const r = perform((d) => sellPublishingAction(d, id)); setConfirmPubSell(null); reportResult(r); }}>确认出售（{fmtMoney(q.value, false)}）</button>
                    </div>
                  ) : <button className="btn small" disabled={!q.ok} onClick={() => setConfirmPubSell(a.id)}>出售词曲份额</button>)}
                </div>
              );
            });
          })()}
        </div>

        <div className="card">
          <div className="card-title">🎯 公司目标与成就</div>
          {[
            { label: '厂牌声望达到 16（可创立子厂牌）', done: s.label.fame >= 16 },
            { label: '签下 3 组艺人', done: s.artists.length >= 3 || s.alumni.length + s.artists.length >= 3 },
            { label: '发行第一张作品', done: s.releases.some((r) => r.launched) },
            { label: '拿到首支冠军单曲', done: (s.records.no1SinglesTotal ?? s.records.no1Singles.length) > 0 },
            { label: '拿到首张冠军专辑', done: (s.records.no1AlbumsTotal ?? s.records.no1Albums.length) > 0 },
            { label: '累计获得 10 首 Top 10 单曲', done: s.records.top10Singles >= 10 },
            { label: '公司现金突破 $1,000,000', done: s.label.cash >= 1_000_000 },
            { label: '升级到「唱片大厦」或更高办公室', done: s.officeLevel >= 3 },
            { label: '拥有自己的子厂牌', done: s.imprints.length >= 2 },
            { label: '在海外设立合作或分公司', done: Object.keys(s.regionOps ?? {}).length > 0 },
            { label: '旗下作品登顶日本 O 榜或韩国销量榜', done: (s.regionCharts ?? []).some((sn) => (sn.regionId === 'japan' || sn.regionId === 'korea') && sn.entries.some((e) => e.isPlayer && e.pos === 1)) },
          ].map((g, i) => (
            <div key={i} className="list-row" style={{ padding: '6px 0' }}><span>{g.done ? '✅' : '⬜'}</span><span className={`grow small ${g.done ? 'good' : 'muted'}`}>{g.label}</span></div>
          ))}
          <div className="hr-dashed" />
          <div className="kv">
            <span className="k">累计总收入 / 总成本</span><span className="v">{fmtMoney(s.label.totalRevenue)} / {fmtMoney(s.label.totalCosts)}</span>
            <span className="k">全球累计销量（含海外）</span><span className="v">{fmtNum(companyLifetimeUnits(s))}</span>
            <span className="k">累计冠军单曲 / 专辑</span><span className="v">{s.records.no1SinglesTotal ?? s.records.no1Singles.length} 首 / {s.records.no1AlbumsTotal ?? s.records.no1Albums.length} 张</span>
            <span className="k">获奖总数</span><span className="v">{s.records.awards.length} 项</span>
          </div>
        </div>
      </div>
      {radioDetail && (() => {
        const offer = s.radioMarket.offers.find((x) => x.id === radioDetail);
        const owned = s.radioMarket.owned.find((x) => x.id === radioDetail);
        const st: any = offer ?? owned;
        if (!st) return null;
        const rt = radioStationTaste(st);
        const prof = radioProfile(st.format);
        const isOwned = !!owned;
        const allLikes = rt.likes.length ? rt.likes : (prof?.likes ?? []);
        const allDislikes = rt.dislikes.length ? rt.dislikes : (prof?.dislikes ?? []);
        return (
          <Modal title={<span className="row" style={{ gap: 8 }}><span style={{ fontSize: 24 }}>📻</span><span>{st.name}</span></span>}
            sub={`${st.tierName} · ${st.format ?? '分类未标注'} · ${st.dial ?? 'FM'} · ${isOwned ? '自有电台' : '收购邀约'}`} icon="" size="wide" onClose={() => setRadioDetail(null)}
            footer={<><div className="grow small muted">电台只在美国市场存在；自有电台的喜欢/不喜欢会实际作用于旗下作品（每 1 家喜欢 +5% 电台听众 / momentum +0.02；不喜欢 -6% / -0.025）。</div>{!isOwned && <button className="btn primary" disabled={s.label.cash < st.price || s.radioMarket.owned.some((x: any) => x.tier === st.tier)} title={s.radioMarket.owned.some((x: any) => x.tier === st.tier) ? '同档位已持有' : s.label.cash < st.price ? `现金不足：还差 ${fmtMoney(st.price - s.label.cash, false)}` : ''} onClick={() => { if (confirm(`以 ${fmtMoney(st.price, false)} 收购「${st.name}」？`)) { const r = perform((d) => buyRadioGroupAction(d, st.id)); reportResult(r); setRadioDetail(null); } }}>{s.radioMarket.owned.some((x: any) => x.tier === st.tier) ? '同档已持有' : s.label.cash < st.price ? `现金不足（差 ${fmtMoney(st.price - s.label.cash)}）` : `收购（${fmtMoney(st.price, false)}）`}</button>}<button className="btn ghost" onClick={() => setRadioDetail(null)}>关闭</button></>}>
            <div className="grid g4" style={{ gap: 8, marginBottom: 10 }}>
              <div className="kpi"><div className="k">{isOwned ? '已持有电台' : '收购价'}</div><div className="v">{isOwned ? `${st.tierName}` : fmtMoney(st.price, false)}</div><div className="s">{isOwned ? `${s.startYear + Math.floor((owned?.acquiredAbsWeek ?? 0) / 52)} 年收购（第 ${owned?.acquiredAbsWeek ?? 0} 周）` : `回报期约 ${Math.round(st.price / Math.max(1, st.weeklyAdIncome))} 周`}</div></div>
              <div className="kpi"><div className="k">每周广告净收入</div><div className="v">{fmtMoney(st.weeklyAdIncome, false)}</div><div className="s">自动计入公司每周收入</div></div>
              <div className="kpi"><div className="k">旗下作品电台听众保底</div><div className="v">+{(st.tier + 1) * 6}%</div><div className="s">档位 {st.tier + 1} 级保底与 momentum 目标提升</div></div>
              <div className="kpi"><div className="k">电台分类</div><div className="v" style={{ fontSize: 13 }}>{st.format ?? '—'}</div><div className="s">{prof?.group ?? '综合'}类</div></div>
            </div>
            <div className="card flat" style={{ padding: 12, marginBottom: 10 }}>
              <div className="card-title" style={{ fontSize: 15 }}>📡 电台定位</div>
              <div className="small" style={{ lineHeight: 1.65 }}>{st.formatDesc ?? prof?.desc ?? '综合广播电台。'}</div>
              {prof && <div className="tiny muted" style={{ marginTop: 4 }}>受众画像：{prof.audience} · 代表频段：{prof.name}{prof.name !== st.format ? `（档案：${prof.short}）` : ''}</div>}
            </div>
            <div className="grid g2" style={{ gap: 10, marginBottom: 10 }}>
              <div className="card flat" style={{ padding: 12 }}>
                <div className="card-title" style={{ fontSize: 15 }}>❤️ 喜欢 / 💔 不喜欢</div>
                <div className="section-label" style={{ marginTop: 0 }}>喜欢的曲风（播放更积极）</div>
                <div className="row wrap" style={{ gap: 5 }}>{allLikes.map((g) => <span key={g} className="chip green">{GENRE_MAP[g]?.name ?? g}</span>)}</div>
                <div className="section-label">不喜欢的曲风（较少播放）</div>
                <div className="row wrap" style={{ gap: 5 }}>{allDislikes.map((g) => <span key={g} className="chip red">{GENRE_MAP[g]?.name ?? g}</span>)}</div>
              </div>
              <div className="card flat" style={{ padding: 12 }}>
                <div className="card-title" style={{ fontSize: 15 }}>🎤 旗下艺人契合度</div>
                {s.artists.length === 0 && <div className="tiny muted">还没有签约艺人。</div>}
                {s.artists.map((a) => {
                  const fit = radioTasteFor(st, a.genre);
                  const label = fit === 'like' ? '❤️ 喜欢 · 电台听众 +5%/家、momentum +0.02' : fit === 'dislike' ? '💔 不喜欢 · 电台听众 -6%/家、momentum -0.025' : '😐 中立 · 不偏好也不排斥';
                  return <div key={a.id} className="list-row" style={{ padding: '4px 0' }}><Avatar look={a.look} size={24} /><div className="grow small"><b>{a.name}</b> <span className="muted tiny">{GENRE_MAP[a.genre]?.name ?? a.genre}</span></div><span className={`chip ${fit === 'like' ? 'green' : fit === 'dislike' ? 'red' : ''}`} title={label}>{label}</span></div>;
                })}
                <div className="tiny muted" style={{ marginTop: 6 }}>以上偏好只在你已持有的自有电台中生效；未收购的邀约仅作为购买前的参考。</div>
              </div>
            </div>
          </Modal>
        );
      })()}
    </div>
  );
}

/* ------------------------------- 员工团队 ------------------------------- */

function StaffTab() {
  const { state, perform } = useStore();
  const s = state!;
  const year = s.date.year;
  const slots = officeDef(s.officeLevel).staffSlots;
  const [focus, setFocus] = useState<RoleId | ''>('');
  const cands = s.staffCandidates;
  const staffByRole = (role: RoleId) => s.staff.filter((x) => x.role === role);
  const enabledByRole = (role: RoleId) => s.staff.some((x) => x.role === role && x.enabled);
  const roleState = (role: RoleId): { label: string; cls: string } => {
    const active = staffByRole(role).filter((x) => x.enabled).length;
    if (active > 0) {
      // r1020：在岗 + 权责开关开着 = 员工自动规划执行，老板只拍板；开关被关掉才需要老板亲自安排
      if (roleEnabled(s, role)) return { label: active > 1 ? `在岗 ${active} 人 · 自动执行中` : '在岗 · 自动执行中', cls: 'green' };
      return { label: '在岗 · 权责已关（待老板安排）', cls: 'red' };
    }
    if (staffByRole(role).length > 0) return { label: '已雇佣·未启用', cls: '' };
    if (s.automation.masterAutopilot) return { label: '空缺 · 老板托管代管基础流程', cls: 'gold' };
    return { label: '空缺 · 未托管（需老板亲自操作）', cls: 'red' };
  };
  return (
    <div className="col" style={{ gap: 14 }}>
      <div className="card">
        <div className="row wrap between">
          <div className="card-title" style={{ margin: 0 }}>🧑‍💼 岗位与职责 <span className="more">工位 {s.staff.length}/{slots} · 每周薪资合计 {fmtMoney(s.staff.reduce((t, x) => t + x.salary, 0))}</span></div>
          <div className="row wrap">
            <select className="input small" style={{ padding: '5px 8px' }} value={focus} onChange={(e) => setFocus(e.target.value as any)}>
              <option value="">人才市场：不限岗位</option>
              {ROLES.map((r) => <option key={r.id} value={r.id}>重点寻找：{r.title}（{r.id === 'head' ? '创立子厂牌需要' : r.id === 'manager' ? '带更多艺人需要' : ''}）</option>)}
            </select>
            <button className="btn small primary" onClick={() => reportResult(perform((d) => refreshStaffCandidatesAction(d, focus || undefined)))}>🔄 刷新人才市场（${Math.round(1500 * dollarScale(year)).toLocaleString()}）</button>
          </div>
        </div>
        <div className="tiny muted" style={{ marginTop: 6 }}>每次刷新 4 位候选人：厂牌数未满 5 个时<b>保底至少 1 位「厂牌主理人」候选人</b>（也可在左侧选择「重点寻找：厂牌主理人」）；主理人可用于创立子厂牌，或替换现有子厂牌主理人。</div>
        <div className="tiny">每个岗位可雇佣多位员工：经纪人每人最多带 3 组艺人，厂牌主理人分别管理子厂牌；其余岗位由星级最高者主责，其他在岗同岗员工提供<b>团队协作加成</b>（每星 +0.16，合计最多 +2.5 星，等效星级决定该岗位加成强度）。娱乐帝国最多可容纳 80 名员工、48 组旗下艺人。</div>
        <div className="tiny" style={{ marginTop: 4, lineHeight: 1.6 }}>🤖 <b>r1021 员工代管：</b>只要团队里有人在岗，还是「手动经营」的艺人会<b>自动交给员工代管</b>（均衡发展 + 自动企划，公关 / 粉丝经济 / 巡演周边 / 商务由在岗总监自动执行），新签艺人也会优先派给空闲经纪人。每次交接都会生成一张<b>「员工安排交接单」</b>放进总览页待办，你点「已过目」才消掉；想让某位艺人自己亲自管，去艺人档案 → 概述 → 经营方针改回「手动经营」即可。</div>
        <div className="grid g4" style={{ gap: 9, marginTop: 10 }}>
          {ROLES.map((r) => {
            const st = roleState(r.id);
            const mine = staffByRole(r.id);
            const team = r.id !== 'manager' && r.id !== 'head' ? roleTeamInfo(s, r.id) : null;
            return (
              <div key={r.id} className="card flat" style={{ padding: '9px 11px', background: 'var(--card-2)' }}>
                <div className="row between"><b className="small">{r.icon} {r.title}</b><span className={`chip ${st.cls}`}>{st.label}</span></div>
                <div className="tiny muted" style={{ marginTop: 3 }}>{r.divisionName} · {r.desc}</div>
                {team && team.bonus > 0 && <div className="tiny" style={{ marginTop: 4, color: 'var(--good)' }}>团队等效星级 ★{team.effectiveSkill.toFixed(2)}（主责 ★{team.lead?.skill} + 协作 +{team.bonus.toFixed(2)}）</div>}
                {mine.length > 0 && <div className="tiny" style={{ marginTop: 4 }}>{mine.map((m) => <div key={m.id}>• {m.name} <Stars n={m.skill} size={10} />（{fmtMoney(m.salary, false)}/周{!m.enabled ? ' · 已停用' : ''}）{m.role === 'manager' ? ` · 带 ${m.assignedArtistIds?.length ?? 0}/3 组` : ''}{m.role === 'head' ? ` · 负责 ${s.imprints.find((i) => i.headStaffId === m.id)?.name ?? '未分配'}` : ''}</div>)}</div>}
              </div>
            );
          })}
        </div>
      </div>

      <div className="card">
        <div className="card-title">💼 在岗员工（{s.staff.length} 人）<span className="more">⭐ 星级随司龄增长：入职满 1 年起，每年年末按司龄与当前星级判定升 1 星（技能越低越容易升，5★ 封顶）</span></div>
        {s.staff.length === 0 && <div className="empty">还没有雇佣任何员工。没有主管时，可以开启「一键托管」由老板亲自按基础流程自动运转；或从下方人才市场雇佣 1–5 星的专业人才。</div>}
        {s.staff.map((m) => {
          const rd = roleMeta(m.role);
          return (
            <div key={m.id} className="list-row" style={{ alignItems: 'flex-start' }}>
              <Avatar look={m.look} size={40} />
              <div className="grow">
                <div className="row wrap" style={{ gap: 6 }}><b>{m.name}</b><span className="chip">{rd.icon} {rd.title}</span><Stars n={m.skill} size={11} /><span className="chip" title="司龄满 1 年起，年末有概率涨 1 星（技能越低越容易升，5★ 封顶）">{Math.floor(Math.max(0, s.date.absWeek - (m.hiredAbsWeek ?? s.date.absWeek)) / 52) > 0 ? `司龄 ${Math.floor(Math.max(0, s.date.absWeek - (m.hiredAbsWeek ?? s.date.absWeek)) / 52)} 年` : '入职未满 1 年'}</span><span className="chip gold">{fmtMoney(m.salary, false)} / 周</span>{m.trait && <span className="chip purple">{m.trait}</span>}{m.specialtyGenre && <span className="chip">擅长 {GENRE_MAP[m.specialtyGenre]?.name}</span>}{m.style && <span className="chip">{m.style}</span>}</div>
                <div className="tiny muted">{m.bio}</div>
                {m.role === 'manager' && (() => {
                  const assigned = (m.assignedArtistIds ?? []).map((id) => s.artists.find((a) => a.id === id)).filter(Boolean) as typeof s.artists;
                  const cap = m.capacity ?? 3;
                  const full = assigned.length >= cap;
                  return (
                    <div style={{ marginTop: 5 }}>
                      <div className="row wrap" style={{ gap: 5, alignItems: 'center' }}>
                        <span className="tiny muted">名下艺人（{assigned.length}/{cap}）：</span>
                        {assigned.length === 0 && <span className="tiny muted">暂未分配——在右侧选择艺人即可让 TA 带人</span>}
                        {assigned.map((a) => <span key={a.id} className="chip">{a.name}</span>)}
                      </div>
                      <div className="row wrap" style={{ gap: 5, alignItems: 'center', marginTop: 4 }}>
                        <select className="input small" style={{ padding: '3px 6px', width: 'auto', maxWidth: 280 }} value="" disabled={full || !m.enabled} onChange={(e) => { const aid = e.target.value; if (!aid) return; reportResult(perform((d) => assignAgent(d, aid, m.id))); }}>
                          <option value="">{full ? '已满 3 组' : !m.enabled ? '员工已停用' : '＋ 分配一位艺人和 TA 绑定…'}</option>
                          {s.artists.map((a) => {
                            const cur = a.agentId === m.id;
                            const other = a.agentId && !cur ? s.staff.find((x) => x.id === a.agentId)?.name : null;
                            return <option key={a.id} value={a.id} disabled={cur}>{a.name}{cur ? '（已绑定）' : other ? `（现由 ${other} 负责，将转给 TA）` : '（现由老板直管）'}</option>;
                          })}
                        </select>
                        <span className="tiny muted">分配后 TA 会按艺人方针照料日常、情绪/健康事件与续约（需开启经纪人权责/托管）；在「旗下艺人 → 艺人档案 → 概览与经营 → 经纪人 / 厂牌」也可改。</span>
                      </div>
                    </div>
                  );
                })()}
              </div>
              <label className="row small" style={{ gap: 4, cursor: 'pointer' }}><input type="checkbox" checked={m.enabled} onChange={(e) => perform((d) => toggleStaffEnabled(d, m.id, e.target.checked))} /> 启用</label>
              <button className="btn small ghost" onClick={() => { if (confirm(`确定解雇 ${m.name} 吗？将支付 2 周薪资作为遣散费。`)) reportResult(perform((d) => fireStaffAction(d, m.id))); }}>解雇</button>
            </div>
          );
        })}
      </div>

      <div className="card">
        <div className="card-title">🎓 人才市场候选人 <span className="more">雇佣需支付签约金 + 每周薪资；星级越高加成越强</span></div>
        {cands.length === 0 && <div className="empty">人才市场暂时没有候选人，点击上方「刷新人才市场」寻找。想创立子厂牌时请重点寻找「厂牌主理人」。</div>}
        <div className="grid g2" style={{ gap: 10 }}>
          {cands.map((c) => {
            const rd = roleMeta(c.role);
            const hc = c.role === 'head' && cands.filter((x) => x.role === 'head').length === 1;
            return (
              <div key={c.id} className="card flat" style={{ padding: '10px 12px', background: 'var(--card-2)' }}>
                <div className="row top" style={{ gap: 10 }}>
                  <Avatar look={c.look} size={44} />
                  <div className="grow">
                    <div className="row wrap" style={{ gap: 5 }}><b>{c.name}</b><span className="chip">{rd.icon} {rd.title}</span><Stars n={c.skill} /></div>
                    <div className="tiny muted" style={{ marginTop: 2 }}>{c.bio}</div>
                    <div className="row wrap" style={{ gap: 4, marginTop: 4 }}>
                      <span className="chip gold">签约金 {fmtMoney(c.fee, false)}</span><span className="chip">周薪 {fmtMoney(c.salary, false)}</span>
                      {c.trait && <span className="chip purple">{c.trait}</span>}{c.specialtyGenre && <span className="chip">擅长 {GENRE_MAP[c.specialtyGenre]?.name}</span>}{c.style && <span className="chip">{c.style}</span>}
                      {c.role === 'manager' && <span className="chip green">可带 3 组艺人</span>}
                      {c.role !== 'manager' && c.role !== 'head' && roleTeamInfo(s, c.role).count > 0 && <span className="chip blue">可加入同岗团队（协作加成）</span>}
                      {hc && <span className="chip blue">唯一主理人候选：可用于创立子厂牌</span>}
                    </div>
                  </div>
                  <button className="btn small primary" disabled={s.staff.length >= slots || s.label.cash < c.fee} title={s.staff.length >= slots ? '工位已满，请升级办公室' : s.label.cash < c.fee ? `现金不足：还差 ${fmtMoney(c.fee - s.label.cash, false)}（签约金 ${fmtMoney(c.fee, false)}）` : ''} onClick={() => reportResult(perform((d) => hireStaffAction(d, c.id)))}>{s.staff.length >= slots ? '工位已满' : s.label.cash < c.fee ? `现金不足（差 ${fmtMoney(c.fee - s.label.cash)}）` : `雇佣（${fmtMoney(c.fee)}）`}</button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------- 子厂牌矩阵 ------------------------------- */

function ImprintTab() {
  const { state, perform, openModal } = useStore();
  const s = state!;
  const [showCreate, setShowCreate] = useState(false);
  const canCreate = s.imprints.length < 5;
  return (
    <div className="col" style={{ gap: 14 }}>
      <div className="row wrap between">
        <div className="small muted">最多拥有 5 个厂牌（主厂牌 + 4 个子厂牌）。子厂牌可定位单一流派或混合流派（如 摇滚×民谣、流行×嘻哈）：把对应流派艺人划入即可获得<b>作品质量 +4、发行/宣传 +6%</b> 加成；厂牌主理人星级再叠加额外加成。创立子厂牌需要：办公室 ≥ 小型办公室、厂牌声望 ≥ 16、启动费 + 一位「厂牌主理人」候选人（并占用一个工位）。每个厂牌自己的收入 / 成本 / 利润 / 作品排行见上方<b>「厂牌财报」</b>子页签（r1021）。r1023 起：有主理人的子厂牌会<b>每年初排年度规划先给老板过目</b>，再按规划有序发片/巡演；主理人还会在预算与编制内<b>自主签新人</b>（无需老板逐人审批），签约记录和规划变动在下方厂牌卡片可查。</div>
        <button className="btn primary" disabled={!canCreate} onClick={() => setShowCreate(true)}>{!canCreate ? '厂牌数量已满（5/5）' : '＋ 创立新子厂牌'}</button>
      </div>
      <div className="grid g2">
        {s.imprints.map((imp) => {
          const head = imp.headStaffId ? s.staff.find((x) => x.id === imp.headStaffId) : null;
          const artists = s.artists.filter((a) => (a.imprintId ?? s.imprints[0].id) === imp.id);
          const heads = s.staff.filter((x) => x.role === 'head');
          const plan = currentImprintPlan(s, imp);
          const prog = plan ? planProgress(s, plan) : null;
          const signings = imp.signings ?? [];
          return (
            <div key={imp.id} className="card" style={{ borderTop: `4px solid ${imp.color}` }}>
              <div className="row between">
                <div><div className="artist-name" style={{ fontSize: 18 }}>{imp.name} {imp.isMain && <span className="chip">主厂牌</span>}</div><div className="tiny muted">{imp.archetype} · {imp.createdYear} 年创立 · {imp.desc}</div></div>
                <div className="right"><div className="chip" style={{ background: imp.color + '22', color: imp.color }}>{imp.focus === 'hits' ? '金曲导向' : imp.focus === 'artistic' ? '艺术口碑' : imp.focus === 'scouting' ? '新星挖掘' : '均衡经营'}</div></div>
              </div>
              <div className="row wrap" style={{ gap: 5, marginTop: 8 }}>
                {imp.specialties.map((g) => <span key={g} className="chip">{GENRE_MAP[g]?.name} 专属</span>)}
                <span className="chip gold">匹配作品质量 +4 · 发行 +6%{head ? ` · 主理人加成 ★${head.skill}` : ''}</span>
              </div>
              {!imp.isMain && (
                <div className="notice small" style={{ padding: '7px 9px', marginTop: 8 }}>
                  <div className="row wrap between" style={{ gap: 6 }}>
                    <div className="small">
                      {plan ? (
                        <><b>{plan.seen ? '📋 年度规划已过目' : '📋 年度规划待老板过目'}</b> · {plan.year} 年 · 预算 {fmtMoney(plan.budget, false)} · 规划 {prog?.planned ?? 0} 个档期（已发行 {prog?.released ?? 0} / 制作中 {prog?.started ?? 0}）</>
                      ) : <span className="muted">暂无年度规划（安排主理人后会自动生成）</span>}
                    </div>
                    {plan && <button className="btn tiny primary" onClick={() => openModal({ type: 'imprintPlan', imprintId: imp.id })}>查看年度规划</button>}
                  </div>
                  {signings.length > 0 && (
                    <div className="tiny muted" style={{ marginTop: 4, lineHeight: 1.6 }}>
                      🎤 主理人自主签约：{signings.slice(-3).map((x) => `${x.year} 年第 ${x.week} 周签下 ${x.artistName}（${GENRE_MAP[x.genre as keyof typeof GENRE_MAP]?.name ?? x.genre}，预付 ${fmtMoney(x.advance, false)}）`).join('；')}{signings.length > 3 ? ` 等共 ${signings.length} 位` : ''}
                    </div>
                  )}
                  {!head && <div className="tiny muted" style={{ marginTop: 3 }}>老板兼管中：没有主理人时不会自动签人/自动跑规划；任命主理人后进入厂牌全权经营模式。</div>}
                </div>
              )}
              {!imp.isMain && (
                <>
                <div className="field" style={{ marginTop: 8 }}>
                  <label>厂牌主理人（主理人星级会给该厂牌匹配流派艺人额外加成）</label>
                  <select className="input" value={imp.headStaffId ?? ''} onChange={(e) => { const v = e.target.value; if (v === '__clear__') reportResult(perform((d) => assignHeadToImprintAction(d, imp.id, null))); else if (v) reportResult(perform((d) => assignHeadToImprintAction(d, imp.id, v))); }}>
                    <option value="">老板兼管（无主理人加成）</option>
                    {head && <option value="__clear__">解除 {head.name} 的主理人职务（改回老板兼管）</option>}
                    {heads.map((h) => <option key={h.id} value={h.id}>{h.name} ★{h.skill}（当前负责：{s.imprints.find((i) => i.headStaffId === h.id)?.name ?? '无'}）</option>)}
                  </select>
                </div>
                <div className="row" style={{ marginTop: 8 }}>
                  <button className="btn tiny ghost" style={{ color: 'var(--danger-text)' }} title="取消子厂牌：旗下艺人 / 员工转回主厂牌，创立费不退还" onClick={() => { if (!window.confirm(`确定取消子厂牌「${imp.name}」？旗下 ${artists.length} 组艺人、员工与曲库事务将转回主厂牌「${s.imprints.find((i) => i.isMain)?.name ?? '主厂牌'}」；创立费不退。`)) return; reportResult(perform((d) => cancelImprintAction(d, imp.id))); }}>🗑️ 取消子厂牌（转回主厂牌）</button>
                </div>
                </>
              )}
              <div className="section-label">旗下艺人（{artists.length} 组）</div>
              {artists.length === 0 && <div className="tiny muted">还没有艺人。</div>}
              {artists.map((a) => {
                const match = imp.specialties.includes(a.genre);
                return (
                  <div key={a.id} className="list-row" style={{ padding: '5px 0' }}>
                    <Avatar look={a.look} size={28} />
                    <div className="grow small"><b>{a.name}</b> <span className="muted">{GENRE_MAP[a.genre]?.name}</span> {match ? <span className="chip green">流派契合 ✓</span> : <span className="chip">非定位流派</span>}</div>
                    <select className="input small" style={{ padding: '2px 6px', fontSize: 11.5 }} value={imp.id} onChange={(e) => reportResult(perform((d) => setArtistImprint(d, a.id, e.target.value)))}>
                      {s.imprints.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                    </select>
                  </div>
                );
              })}
              {artists.length === 0 && s.artists.length > 0 && (
                <div className="row wrap" style={{ gap: 5 }}>{s.artists.map((a) => <button key={a.id} className="btn tiny" onClick={() => reportResult(perform((d) => setArtistImprint(d, a.id, imp.id)))}>划入 {a.name}</button>)}</div>
              )}
            </div>
          );
        })}
      </div>
      {showCreate && <ImprintCreateModal onClose={() => setShowCreate(false)} />}
    </div>
  );
}

function ImprintCreateModal({ onClose }: { onClose: () => void }) {
  const { state, perform } = useStore();
  const s = state!;
  const [archId, setArchId] = useState(IMPRINT_ARCHETYPES[0].id);
  const [name, setName] = useState('');
  const [color, setColor] = useState(IMPRINT_ARCHETYPES[0].color);
  const [focus, setFocus] = useState<'balanced' | 'hits' | 'artistic' | 'scouting'>('balanced');
  const headCands = s.staffCandidates.filter((c) => c.role === 'head');
  const [headId, setHeadId] = useState(headCands[0]?.id ?? '');
  const arch = IMPRINT_ARCHETYPES.find((x) => x.id === archId) ?? IMPRINT_ARCHETYPES[0];
  const scale = dollarScale(s.date.year);
  const launchCost = Math.round(((s.imprints.length === 1 ? 120000 : s.imprints.length === 2 ? 190000 : 280000) * scale) / 1000) * 1000;
  const head = headCands.find((c) => c.id === headId);
  const total = launchCost + (head?.fee ?? 0);
  const slots = officeDef(s.officeLevel).staffSlots;
  const blockers: string[] = [];
  if (s.officeLevel < 1) blockers.push('办公室未达到「小型办公室」');
  if (s.label.fame < 16) blockers.push(`厂牌声望不足 16（当前 ${Math.round(s.label.fame)}）`);
  if (s.staff.length >= slots) blockers.push(`工位已满（${slots}/${slots}），请先升级办公室或解雇员工`);
  if (!head) blockers.push('缺少主理人候选人：请到「团队」刷新人才市场并重点寻找「厂牌主理人」');
  if (s.label.cash < total) blockers.push('现金不足以支付启动费 + 主理人签约金');
  const submit = () => {
    const res = perform((d) => createImprintAction(d, { name: name.trim(), color, archetypeId: archId, headCandidateId: headId, focus }) as any);
    if (reportResult(res)) onClose();
  };
  return (
    <Modal title="🎨 创立新子厂牌" sub={`启动费 ${fmtMoney(launchCost)} + 主理人签约金 ${fmtMoney(head?.fee ?? 0)} = 合计 ${fmtMoney(total)}`} icon="🎨" size="wide" onClose={onClose}
      footer={<><div className="grow small muted">{blockers.length ? blockers.join('；') : `子厂牌定位：${arch.name}（${arch.specialties.map((g) => GENRE_MAP[g]?.name).join(' × ')}）`}</div><button className="btn ghost" onClick={onClose}>取消</button><button className="btn primary" disabled={blockers.length > 0} onClick={submit}>成立子厂牌</button></>}>
      <div className="col">
        <div className="grid g2">
          <div className="field"><label>子厂牌名称</label><input className="input" value={name} maxLength={14} placeholder="例如：霓虹声浪 / 南区街头" onChange={(e) => setName(e.target.value)} /></div>
          <div className="field"><label>品牌主色</label><div className="row wrap" style={{ gap: 6 }}>{['#b3322b', '#2d466e', '#1f7a75', '#6d3f99', '#d39a2c', '#2f8f5b', '#d6538f', '#8a3b2e', '#2f8f9d'].map((c) => <span key={c} className={`swatch ${color === c ? 'sel' : ''}`} style={{ background: c }} onClick={() => setColor(c)} />)}</div></div>
        </div>
        <div>
          <div className="section-label">定位流派（单一或混合）</div>
          <div className="grid g4" style={{ gap: 7 }}>
            {IMPRINT_ARCHETYPES.map((a) => (
              <button key={a.id} className={`pick-card ${archId === a.id ? 'sel' : ''}`} style={{ padding: '7px 9px', borderTop: `3px solid ${a.color}` }} onClick={() => { setArchId(a.id); setColor(a.color); }}>
                <div className="pick-title" style={{ fontSize: 12.5 }}>{a.name}</div>
                <div className="pick-desc" style={{ fontSize: 11 }}>{a.specialties.map((g) => GENRE_MAP[g]?.name).join(' × ')}<br />{a.desc}</div>
              </button>
            ))}
          </div>
        </div>
        <div className="grid g2">
          <div className="field"><label>经营风格</label>
            <div className="seg">
              {([['balanced', '均衡经营'], ['hits', '金曲导向'], ['artistic', '艺术口碑'], ['scouting', '新星挖掘']] as const).map(([id, label]) => <button key={id} className={focus === id ? 'on' : ''} onClick={() => setFocus(id)}>{label}</button>)}
            </div>
          </div>
          <div className="field"><label>主理人（来自人才市场的主理人候选人；创立后占用 1 个工位）</label>
            <select className="input" value={headId} onChange={(e) => setHeadId(e.target.value)}>
              {headCands.length === 0 && <option value="">暂无主理人候选人——请先到「团队」刷新人才市场</option>}
              {headCands.map((c) => <option key={c.id} value={c.id}>{c.name} ★{c.skill} · {c.trait} · 签约金 {fmtMoney(c.fee, false)} · 周薪 {fmtMoney(c.salary, false)}</option>)}
            </select>
          </div>
        </div>
        <div className="notice">匹配该定位的旗下艺人进入子厂牌后：作品质量 +4、发行/宣传 +6%；主理人技能星级再提供额外加成。可在艺人档案或本页随时调整艺人归属。</div>
        {blockers.length > 0 && <div className="notice warn">{blockers.map((b) => <div key={b}>• {b}</div>)}</div>}
      </div>
    </Modal>
  );
}

/* ------------------------------- 自动化与托管 ------------------------------- */

function AutoTab() {
  const { state, perform, toast, openModal } = useStore();
  const s = state!;
  const a = s.automation;
  const scale = dollarScale(s.date.year);
  const set = (patch: Partial<typeof a>) => perform((d) => setAutomation(d, patch as any));
  const roles = ROLES.filter((r) => r.id !== 'head');
  const onCount = [a.managerEnabled, a.bookingEnabled, a.liveEnabled, a.promoEnabled, a.productionEnabled, a.releaseEnabled, a.financeEnabled].filter(Boolean).length;
  const budget = a.weeklyPromoBudget;
  return (
    <div className="col" style={{ gap: 14 }}>
      <div className="card" style={{ borderColor: a.masterAutopilot ? 'rgba(46,125,91,.5)' : undefined }}>
        <div className="row between wrap">
          <div>
            <div className="card-title" style={{ marginBottom: 4 }}>🤖 一键托管（Master Autopilot）</div>
            <div className="small muted">没有雇佣主管时，老板也会按基础流程自动运转：自动立项、排期发行、维护宣传、接安全通告与续约、经营人脉……开启后所有安全项自动处理，只把需要拍板的事件留给你。可独立关闭下面任一权责开关。</div>
          </div>
          <button className={`btn big ${a.masterAutopilot ? 'teal' : 'primary'}`} onClick={() => { perform((d) => setMasterAutopilot(d, !a.masterAutopilot)); toast(a.masterAutopilot ? '已关闭一键托管' : '一键托管已开启！', 'good'); }}>{a.masterAutopilot ? '✅ 托管运行中 · 点击关闭' : '开启一键托管'}</button>
        </div>
      </div>

      <div className="grid g2">
        <div className="card">
          <div className="card-title">权责开关（已开启 {onCount} / 7）· 有对应主管在岗时由主管执行，空缺时可托管代管</div>
          {[
            ['managerEnabled', '🧑‍💼 经纪人：艺人日常排期与身心照料', '按艺人方针自动安排休整 / 创作 / 排练 / 宣传，化解情绪与健康类事件，降低压力累积。'],
            ['bookingEnabled', '🤵 商务经纪：自动接洽商务通告', '按最低周报酬门槛自动筛选并接下报酬达标的商务通告（仅全合约/经纪约艺人）。'],
            ['liveEnabled', '🎫 巡演与周边总监：自动巡演与周边运营', '巡演：配合下方「自动巡演」开关，按艺人知名度、粉丝盘与状态挑合适规格场馆筹办巡演；周边：按艺人人气与合约自动上新 / 补货畅销品类。在岗主管每星提升巡演上座约 +2%、周边销量约 +4%。'],
            ['promoEnabled', '📣 宣传主管（兼公关部 + 粉丝经济）：自动投放 / 公关 / 会员运营', '在每周宣传预算上限内自动维护各渠道投放强度，按年代与打单阶段切换主攻阵地，收尾停投避免无效烧钱。r1020 起，在岗宣传总监每周还会自动规划并执行：负面新闻或路人缘偏低 → 自动反黑澄清；没开会员俱乐部 → 自动挑净收入最高的方案开通；每周会员内容（互动度 ≥92 自动停手不烧钱）；D2C 限定掉落（只做正期望利润）；新作 8 周内在榜 → 粉丝应援冲榜一次；合规档粉圈打投（疲劳度过高自动收手）。全部动作受「周预算上限」约束，并在周报里发一条 🗂️ 员工执行汇总——老板不需要逐项点击。'],
            ['productionEnabled', '🎚️ 规划经理人（制作主管）：为艺人自动立项', '为开启「自动企划」的艺人自动启动新企划：所有支出都是公司的钱，但经理人只拿到每张企划的一笔预算，必须在预算内精打细算挑制作人/录音棚组合——超预算就不开新企划。'],
            ['releaseEnabled', '📅 发行主管：自动排期与长线打单', '为完成的项目自动筹备发行；专辑先打先行曲、择机发专辑、持续打后续单曲；1999–2012 自动采用电台预热择机上架。'],
            ['financeEnabled', '🧮 财务总监：成本优化 + 税务合规 + 现金流预警 + 年度财务大会', 'CFO 在岗且启用后：制作/制造成本按技能每星 -2%（上限 -10%）；税务稽查概率大降、罚款预估每星 -6%（上限 -30%），并自动申诉处理（需现金安全垫）；现金为负时透支利息每星 -8%（上限 -40%）。没有 CFO 时此项仅作提示。r1020 起每年年末自动生成「🧾 年度财务大会」：给旗下每位歌手的每个作品（含已离队歌手）逐项复盘本年销量 / 营收 / 利润 + 生涯累计，并给出加码 / 维持 / 收缩建议——老板只负责最后拍板（可逐行改判，拍板后加码作品热度 +6、收缩 −6）。'],
          ].map(([k, title, desc]) => {
            const key = k as keyof typeof a;
            const hasStaff = s.staff.some((x) => x.enabled && ({ managerEnabled: 'manager', bookingEnabled: 'booking', liveEnabled: 'live', promoEnabled: 'promo', productionEnabled: 'production', releaseEnabled: 'release', financeEnabled: 'finance' } as any)[k as string] === x.role);
            return (
              <div key={k} className="list-row" style={{ alignItems: 'flex-start', opacity: a.masterAutopilot ? 0.85 : 1 }}>
                <label className="row" style={{ gap: 8, cursor: 'pointer', marginTop: 2 }}><input type="checkbox" checked={!!a[key as keyof typeof a] as any} onChange={(e) => set({ [key]: e.target.checked } as any)} /></label>
                <div className="grow">
                  <div className="row wrap" style={{ gap: 6 }}><b className="small">{title}</b><span className={`chip ${hasStaff ? 'green' : a.masterAutopilot ? 'gold' : ''}`}>{hasStaff ? '主管在岗' : a.masterAutopilot ? '托管代管' : '无人负责'}</span></div>
                  <div className="tiny muted">{desc}</div>
                </div>
              </div>
            );
          })}
          <div className="hr-dashed" />
          <div className="col" style={{ gap: 8 }}>
            {[
              ['autoRenew', '合约到期自动续约（经纪/主管）', '开启后到期合约在条件允许时自动续约，避免艺人流失。'],
              ['autoFollowUps', '专辑后续单曲长线打单（发行主管）', '专辑发行后自动持续打后续单曲，一张专辑可打 1–2 年。'],
              ['eraAutoMode', '回归企划执行器', '开启后按艺人/企划的回归企划时间表到周自动执行专辑发行日、打单排期、宣传节点与巡演计划。'],
              ['autoTour', '🎫 巡演与周边总监自动安排巡演（r1021 起默认开启）', '艺人知名度、粉丝盘与状态合适时自动筹办巡演（需上方「巡演与周边」权责开启，空缺时可托管代管）；回归企划的巡演节点也依赖此开关与权责开关。不想让总监自动排巡演，取消勾选即可。'],
            ].map(([k, title, desc]) => (
              <label key={k} className="row" style={{ gap: 8, cursor: 'pointer', alignItems: 'flex-start' }}>
                <input type="checkbox" checked={!!(a as any)[k]} onChange={(e) => set({ [k]: e.target.checked } as any)} />
                <div><b className="small">{title}</b><div className="tiny muted">{desc}</div></div>
              </label>
            ))}
          </div>
        </div>

        <div className="col">
          <div className="card">
            <div className="card-title">💵 宣传预算与默认参数</div>
            <div className="field">
              <label>每周宣传预算上限：<b>{fmtMoney(budget, false)}</b>（当前价格水平；实际按年代购买力折算）</label>
              <input type="range" min={Math.round(15000 * scale / 100) * 100} max={Math.round(1500000 * scale / 100) * 100} step={Math.round(2500 * scale / 100) * 100} value={Math.max(Math.round(15000 * scale / 100) * 100, Math.min(Math.round(1500000 * scale / 100) * 100, budget))} onChange={(e) => perform((d) => setPromoBudget(d, Number(e.target.value)))} />
              <div className="row wrap" style={{ gap: 5 }}>
                {[0.5, 0.75, 1, 1.5, 2, 3, 4].map((mult) => {
                  const v = budgetCap(mult, s);
                  return <button key={mult} className="opt-btn" style={{ fontSize: 11.5, padding: '2px 7px' }} title={`设为基准预算的 ×${mult}：${fmtMoney(v, false)} / 周`} onClick={() => perform((d) => setPromoBudget(d, v))}>{mult === 1 ? `基准 ${fmtMoney(v)}` : `×${mult} ${fmtMoney(v)}`}</button>;
                })}
              </div>
              <div className="tiny muted">当前自动在宣作品每周实际投放约 <b>{fmtMoney(s.releases.filter((r) => r.launched && r.campaign.auto && !r.soldCatalog).reduce((t, r) => t + campaignWeeklyCost(s, r), 0))}</b>（按上周自动方案估算；手动渠道配置见各作品发行档案）。宣传主管按三档分钱：🔥 猛推（新人 / 值得推）拿 70% 预算砸全渠道；♻️ 维持热度（火过的）拿 25% 中档维持曝光；💰 性价比（没投入价值）只留 5% 做电台 / 公关稿 / 社媒。预算越高越能持续维持热度与电台 momentum，但烧钱也越快。</div>
            </div>
            <div className="hr-dashed" />
            <div className="field">
              <label>默认自动企划类型（制作主管使用）</label>
              <div className="seg">
                {([['single', '单曲'], ['ep', 'EP'], ['balanced', '专辑为主']] as const).map(([id, label]) => <button key={id} className={(a.defaultProducePlan === id) ? 'on' : ''} onClick={() => set({ defaultProducePlan: id as any } as any)}>{label}</button>)}
              </div>
              <div className="tiny muted">当前：{a.defaultProducePlan === 'single' ? '单曲' : a.defaultProducePlan === 'ep' ? 'EP' : '专辑'}。制作主管也会参考艺人方针（如冲榜型优先发单曲）。</div>
            </div>
            <div className="hr-dashed" />
            <div className="field">
              <label>规划经理人 · 每张自动企划预算上限：<b>{fmtMoney(a.autoProduceBudget ?? Math.round(150000 * scale), false)}</b></label>
              <input type="range" min={Math.round(20000 * scale)} max={Math.round(1500000 * scale)} step={Math.round(5000 * scale)} value={Math.max(Math.round(20000 * scale), Math.min(Math.round(1500000 * scale), a.autoProduceBudget ?? Math.round(150000 * scale)))} onChange={(e) => perform((d) => setAutoProduceBudget(d, Number(e.target.value)))} />
              <div className="row wrap" style={{ gap: 5 }}>
                {[['省着来', 60000], ['常规', 150000], ['精品', 400000], ['大手笔', 900000]].map(([lab, base]) => <button key={lab as string} className="opt-btn" style={{ fontSize: 11.5, padding: '2px 7px' }} onClick={() => perform((d) => setAutoProduceBudget(d, Math.round((base as number) * dollarScale(s.date.year) / 1000) * 1000))}>{lab}（{fmtMoney(Math.round((base as number) * dollarScale(s.date.year)))}）</button>)}
              </div>
              <div className="tiny muted">游戏里所有花费都是公司的钱，没有“个人预算”这一说；但既然把规划交给经理人（制作主管/托管），就给 TA 一笔每张企划预算：TA 会在预算内精打细算挑制作人、录音棚与方案，花超预算就不立项。预算太低可能只够做单曲或干脆按兵不动，预算高才能做精品专辑/大制作。默认按当前年代价格约 {fmtMoney(Math.round(150000 * scale))}。</div>
            </div>
            <div className="hr-dashed" />
            <div className="field">
              <label>商务经纪自动接单最低周报酬门槛：<b>{fmtMoney(a.bookingMinWeeklyFee, false)}</b></label>
              <input type="range" min={Math.round(2000 * scale)} max={Math.round(150000 * scale)} step={Math.round(500 * scale)} value={Math.max(Math.round(2000 * scale), Math.min(Math.round(150000 * scale), a.bookingMinWeeklyFee))} onChange={(e) => set({ bookingMinWeeklyFee: Number(e.target.value) } as any)} />
              <div className="tiny muted">低于该周报酬的商务通告会自动谢绝；唱片约/发行授权约艺人的通告本就不受理。</div>
            </div>
          </div>
          <div className="card">
            <div className="card-title">🎯 逐人自动化状态 <span className="more">完整 9 项分工见上方「艺人自动化」页签</span></div>
            <div className="tiny muted" style={{ marginBottom: 6 }}>这里只列制作企划是否下放；排期、公关、粉丝、巡演、周边、商务、续约等逐项分工请到「艺人自动化」逐人调整。</div>
            {s.artists.map((ar) => (
              <div key={ar.id} className="row between" style={{ padding: '5px 0', borderBottom: '1px dashed var(--line)', gap: 8 }}>
                <div className="row" style={{ gap: 6, minWidth: 0 }}>
                  <Avatar look={ar.look} size={26} />
                  <div style={{ minWidth: 0 }}>
                    <b className="small">{ar.name}</b>
                    <div className="tiny muted">{delegationSummary(s, ar)}</div>
                  </div>
                </div>
                <div className="row" style={{ gap: 6 }}>
                  <label className="row small" style={{ gap: 5, cursor: 'pointer' }}>
                    <input type="checkbox" checked={delegationOf(s, ar).produce} disabled={ar.contract.type === 'management'} onChange={(e) => perform((d) => setArtistAutoProduce(d, ar.id, e.target.checked))} />
                    制作企划
                  </label>
                  <button className="btn tiny" onClick={() => openModal({ type: 'artist', artistId: ar.id })}>分工</button>
                </div>
              </div>
            ))}
            {s.artists.length === 0 && <div className="tiny muted">还没有签约艺人。</div>}
          </div>
        </div>
      </div>
      <div className="notice">
        🤖 <b>托管说明</b>：一键托管会强制开启经纪人、商务、巡演与周边、宣传、制作、发行、财务、自动续约、后续单曲、回归企划执行器与自动巡演，并把手动方针的艺人改为「均衡发展 + 自动企划」。关闭一键托管不会重置各权责开关，可自由组合（例如只开制作与发行自动排期，宣传与通告亲自操盘）。游戏性上，手动操盘（定制企划、精准投放、特别企划与营销活动、巡演与周边）总能比全托管打得更高。
      </div>
    </div>
  );
}

function ArtistAutoTab() {
  const { state } = useStore();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<'all' | 'boss' | 'staff' | 'imprint' | 'custom'>('all');
  if (!state) return null;
  const s = state;
  const impName = (id?: string) => s.imprints.find((x) => x.id === id)?.name ?? '';
  const list = s.artists.filter((a) => {
    const preset = artistPresetOf(s, a);
    if (filter !== 'all' && preset !== filter) return false;
    const needle = q.trim().toLowerCase();
    if (!needle) return true;
    return [a.name, GENRE_MAP[a.genre]?.name, impName(a.imprintId)].some((x) => x?.toLowerCase().includes(needle));
  });
  const counts = {
    all: s.artists.length,
    boss: s.artists.filter((a) => artistPresetOf(s, a) === 'boss').length,
    staff: s.artists.filter((a) => artistPresetOf(s, a) === 'staff').length,
    imprint: s.artists.filter((a) => artistPresetOf(s, a) === 'imprint').length,
    custom: s.artists.filter((a) => artistPresetOf(s, a) === 'custom').length,
  };
  const filters: { id: typeof filter; label: string; count: number }[] = [
    { id: 'all', label: `全部 ${counts.all}`, count: counts.all },
    { id: 'boss', label: `老板全管 ${counts.boss}`, count: counts.boss },
    { id: 'staff', label: `团队代管 ${counts.staff}`, count: counts.staff },
    { id: 'imprint', label: `厂牌全权 ${counts.imprint}`, count: counts.imprint },
    { id: 'custom', label: `自定义分工 ${counts.custom}`, count: counts.custom },
  ];
  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="card" style={{ padding: 12 }}>
        <div className="row between wrap" style={{ gap: 8 }}>
          <div>
            <div className="card-title">🎚️ 每位歌手的独立自动化 / 分工</div>
            <div className="tiny muted" style={{ marginTop: 2, lineHeight: 1.55 }}>每张卡片只对应一位歌手：负责人、9 项下放 / 保留、厂牌规划条目互不跟随。A 全权交厂牌、B 只保留发片打单时，两者不会连体；B 除发片打单外的排期、制作、公关、粉丝、巡演、周边、商务、续约都有人管。</div>
          </div>
          <input className="input" style={{ width: 210 }} placeholder="搜歌手 / 流派 / 厂牌" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="row wrap" style={{ gap: 6, marginTop: 10 }}>
          {filters.map((f) => (
            <button key={f.id} className={`opt-btn ${filter === f.id ? 'sel' : ''}`} onClick={() => setFilter(f.id)}>{f.label}</button>
          ))}
        </div>
      </div>
      {list.map((a) => <ArtistAutomationCard key={a.id} artist={a} showProfileButton />)}
      {list.length === 0 && <div className="empty">没有符合条件的旗下艺人。</div>}
    </div>
  );
}

function budgetCap(mult: number, s: any): number {
  // r40 修复：此前用 initialCash × 极小系数并 Math.max(2000)，所有档位都塌缩成 $2,000；现按当年价格水平以 $15,000 为基准乘以倍数
  const curScale = dollarScale(s.date.year);
  return Math.max(1500, Math.round(40000 * curScale * mult / 500) * 500);
}


/* ------------------------------- 并购部 ------------------------------- */

function AcquisitionTab() {
  const { state, perform } = useStore();
  const s = state!;
  const targets = acquisitionTargets(s);
  const done = s.acquisitions ?? [];
  return (
    <div className="col" style={{ gap: 14 }}>
      <div className="card">
        <div className="card-title">🤝 并购部 · 收购其他公司 <span className="more">整包继承：艺人合约 / 曲库母带权与词曲版权 / 自有电台 / 友好电台 / 团队 / 渠道合约 / 债务</span></div>
        <div className="grid g3" style={{ gap: 8 }}>
          <div className="kpi"><div className="k">每周继承曲库/版权净收入</div><div className="v">{fmtMoney(s.acquiredCatalogIncome ?? 0)}</div><div className="s">已并入每周财务（唱片事业部收入）</div></div>
          <div className="kpi"><div className="k">继承的友好电台</div><div className="v">{(s.friendlyStations ?? 0)} 家</div><div className="s">友好电台投放更省、加播/强推更易获批（关系网）</div></div>
          <div className="kpi"><div className="k">自有电台资产</div><div className="v">{s.radioMarket.owned.length} 家</div><div className="s">每周广告净收入 {fmtMoney(s.radioMarket.owned.reduce((t, o) => t + o.weeklyAdIncome, 0))}</div></div>
        </div>
        <div className="notice small" style={{ marginTop: 8 }}>收购流程：选择目标 → 支付价格与承接债务 → 继承资产（对手厂牌整包收购会将其厂牌、艺人、在榜作品从对手阵营移除；其艺人合约与曲库版权转为你的资产并产生每周曲库净收入）→ 后续可做尽职调查、整合期、反垄断审查等深化（下一批）。</div>
      </div>
      <div className="grid g2" style={{ gap: 10 }}>
        {targets.map((t) => {
          const dd = s.ddResults?.[t.id];
          const total = (dd ? Math.round(t.price * 0.95 / 100) * 100 : t.price) + t.debt + (dd?.hiddenDebt ?? 0);
          const can = s.label.cash >= total;
          return (
            <div key={t.id} className="card flat" style={{ padding: '11px 13px', background: 'var(--card-2)' }}>
              <div className="row top" style={{ gap: 8 }}>
                <span style={{ fontSize: 28 }}>{t.icon}</span>
                <div className="grow">
                  <div className="row wrap" style={{ gap: 5 }}><b style={{ fontSize: 15 }}>{t.name}</b><span className="chip red">{t.kindLabel}</span></div>
                  <div className="tiny muted" style={{ marginTop: 3, lineHeight: 1.55 }}>{t.desc}</div>
                </div>
              </div>
              <div className="row wrap" style={{ gap: 5, marginTop: 8 }}>
                <span className="chip gold">收购价 {fmtMoney(t.price)}</span>
                {t.debt > 0 && <span className="chip red">承接债务 {fmtMoney(t.debt)}</span>}
                {t.catalogIncome > 0 && <span className="chip green">每周曲库净收入 +{fmtMoney(t.catalogIncome)}</span>}
                {t.friendlyStations > 0 && <span className="chip blue">友好电台 +{t.friendlyStations}</span>}
                {t.radio && <span className="chip">自有电台 1 家（周广告 +{fmtMoney(t.radio.weeklyAdIncome)}）</span>}
                <span className="chip">团队：{t.staff.length} 组</span>
              </div>
              {t.artists.length > 0 && <div className="tiny muted" style={{ marginTop: 5 }}>继承艺人合约：{t.artists.join('、')}</div>}
              <div className="row wrap" style={{ gap: 6, marginTop: 8, alignItems: 'center' }}>
                <button className="btn small" disabled={!!dd || s.label.cash < Math.round(75000 * dollarScale(s.date.year))} title={dd ? '该目标已完成尽职调查' : s.label.cash < Math.round(75000 * dollarScale(s.date.year)) ? `现金不足：需 ${fmtMoney(Math.round(75000 * dollarScale(s.date.year)), false)}` : '付费调查隐藏负债/诉讼，并把交易价压低 5%'} onClick={() => { const fee = Math.round(75000 * dollarScale(s.date.year)); if (!dd && s.label.cash >= fee && confirm(`对「${t.name}」做尽职调查（${fmtMoney(fee, false)}）？`)) reportResult(perform((d) => dueDiligenceAction(d, t.id))); }}>{dd ? (dd.hiddenDebt > 0 ? `🔎 尽调：隐藏负债 ${fmtMoney(dd.hiddenDebt)}` : '🔎 尽调：财务干净 · 已压价 5%') : `🔎 尽职调查（${fmtMoney(Math.round(75000 * dollarScale(s.date.year)))}）`}</button>
                <button className="btn small primary" disabled={!can} onClick={() => { if (confirm(`确认以 ${fmtMoney(total)} 收购「${t.name}」？将整包继承其曲库版权、电台/友好电台、艺人合约与团队。`)) { const r = perform((d) => acquireTargetAction(d, t.id)); reportResult(r); } }}>{can ? `收购（合计 ${fmtMoney(total)}）` : `现金不足（需 ${fmtMoney(total)}）`}</button>
                <span className="tiny muted">投资额不回冲当期成本；回本周期约 {t.catalogIncome + (t.radio?.weeklyAdIncome ?? 0) > 0 ? Math.round(total / ((t.catalogIncome + (t.radio?.weeklyAdIncome ?? 0)) || 1)) + ' 周' : '—'}</span>
              </div>
            </div>
          );
        })}
        {targets.length === 0 && <div className="empty">目前没有待售目标。继续经营提升声望，对手会主动求售。</div>}
      </div>
      <div className="card">
        <div className="card-title">📜 已完成的收购</div>
        {done.length === 0 && <div className="empty">尚未收购任何公司。</div>}
        {done.map((a) => (
          <div key={a.id} className="list-row" style={{ alignItems: 'flex-start' }}>
            <span className="chip gold">{a.year}·W{a.week}</span>
            <div className="grow small"><b>{a.name}</b> <span className="chip">{a.kindLabel}</span>
              <div className="tiny muted">交易额 {fmtMoney(a.cost)} · 每周曲库净收入 +{fmtMoney(a.catalogIncome)} · 友好电台 +{a.friendlyStations}{a.radioName ? ` · 自有电台：${a.radioName}` : ''}{a.artists.length ? ` · 继承艺人：${a.artists.join('、')}` : ''} · 团队：{a.staff.join('、')}</div>
              {a.integrateUntilAbsWeek && a.integrateUntilAbsWeek > s.date.absWeek && <div className="tiny" style={{ color: 'var(--danger-text)' }}>🧩 整合期进行中（剩 {a.integrateUntilAbsWeek - s.date.absWeek} 周）：曲库收入按 50%→100% 爬坡，并扣除整合顾问费。</div>}
            </div>
            <button className="btn tiny" onClick={() => { if (confirm(`确认出售「${a.name}」？将按原交易额 65% 回笼现金，并失去其曲库收入/电台/友好电台。`)) reportResult(perform((d) => divestAcquisitionAction(d, a.id))); }}>💰 出售处置</button>
          </div>
        ))}
      </div>
    </div>
  );
}
