/* r80：超级粉丝经济页——会员订阅 / 专属内容 / D2C 限定掉落 / VIP 粉丝体验 / 粉丝众筹 */
import React, { useState } from 'react';
import { useStore, reportResult } from '../store';
import {
  FAN_TIERS, FAN_CHANNELS, FAN_CONTENT_DEFS, FAN_DROP_DEFS, FAN_EXPERIENCE_DEFS, FAN_CAMPAIGN_TEMPLATES,
  FAN_CAMPAIGN_GOAL_TIERS, FAN_CAMPAIGN_GOAL_LABELS, FAN_DROP_BACKLASH_WINDOW, FAN_DROP_COOLDOWN_WEEKS,
  fanClubPreview, fanContentQuote, fanDropQuote, fanExperienceQuote, fanCampaignQuote,
  fanOperationBlocker, fanShareFor, superfanPool, superfanRuleSummary, activeFanCampaign, isArtistTouringNow,
  fanTierPrice, fanPrice99,
  type FanCampaignGoalTier,
} from '../game/superfans';
import {
  launchFanClubAction, changeFanClubPlanAction, closeFanClubAction, publishFanContentAction,
  runFanDropAction, offerFanExperienceAction, startFanCampaignAction,
} from '../game/actions';
import { fmtMoney, fmtNum } from './components';

function pct(x: number, digits = 0): string { return `${(x * 100).toFixed(digits)}%`; }
function priceStr(n: number): string { return `$${n.toFixed(2)}`; }

export function FanEconomyPanel() {
  const { state, perform } = useStore();
  const s = state!;
  const year = s.date.year;
  const owned = s.artists.filter((a) => a.contract?.type === 'full360' || a.contract?.type === 'management' || a.contract?.type === 'indentured');
  const [artistId, setArtistId] = useState(owned[0]?.id ?? '');
  const artist = owned.find((a) => a.id === artistId) ?? owned[0];
  const sf = artist?.superfan;
  const mem = sf?.membership;
  const pool = artist ? superfanPool(s, artist) : 0;
  const share = fanShareFor(artist);
  const touring = artist ? isArtistTouringNow(s, artist) : false;
  const campaign = activeFanCampaign(artist);

  // 会员
  const [tierId, setTierId] = useState<string>(mem?.tierId ?? 'superfan');
  const [channelId, setChannelId] = useState<string>(mem?.channelId ?? (year >= 2013 ? 'platform' : year >= 2010 ? 'd2c' : 'official'));
  const clubPv = artist ? fanClubPreview(s, artist, tierId, channelId) : null;

  // 掉落
  const defaultDrop = FAN_DROP_DEFS.find((d) => year >= d.fromYear) ?? FAN_DROP_DEFS[0];
  const [dropId, setDropId] = useState<string>(defaultDrop.id);
  const dropDef = FAN_DROP_DEFS.find((d) => d.id === dropId) ?? defaultDrop;
  const [dropQty, setDropQty] = useState<number>(dropDef.qtyOptions[0]);
  const dropQ = artist ? fanDropQuote(s, artist, dropId, dropQty) : null;

  // 体验
  const [expId, setExpId] = useState<string>('meet_greet');
  const [expPkgId, setExpPkgId] = useState<string>('medium');
  const expDef = FAN_EXPERIENCE_DEFS.find((e) => e.id === expId) ?? FAN_EXPERIENCE_DEFS[0];
  const expQ = artist ? fanExperienceQuote(s, artist, expId, expPkgId) : null;

  // 众筹
  const [campTplId, setCampTplId] = useState<string>('album_preorder');
  const [goalTier, setGoalTier] = useState<FanCampaignGoalTier>('standard');
  const campQ = artist ? fanCampaignQuote(s, artist, campTplId) : null;
  const goalOpt = campQ?.goalOptions.find((o) => o.tier === goalTier) ?? campQ?.goalOptions[1];

  const rules = superfanRuleSummary(year);

  if (!artist) {
    return (
      <div className="card">
        <div className="card-title">💎 超级粉丝经济与直营（r80 写实）</div>
        <div className="empty">目前没有全约(360)或经纪约艺人：只有这两类合约由公司经营粉丝会员与 D2C 直营。</div>
      </div>
    );
  }

  const doClub = () => {
    if (!clubPv?.ok) return;
    const active = !!mem?.active;
    const msg = active
      ? `💎 将 ${artist.name} 的会员方案切换为「${clubPv.tier?.name}」× ${clubPv.channel?.short}？\n\n${clubPv.currencyNote}；目标会员约 ${clubPv.targetMembers.toLocaleString()} 人，目标周净收入约 ${fmtMoney(clubPv.weeklyNet, false)}。\n切换会按价格弹性调整现有会员（提价流失、降价留存上升），渠道迁移另流失 6% 并收迁移成本 ${fmtMoney(channelId === mem?.channelId ? 0 : clubPv.setupFee, false)}；切换后 8 周冷却。`
      : `💎 为 ${artist.name} 开通「${clubPv.tier?.name}」会员俱乐部（${clubPv.channel?.name}）？\n\n${clubPv.currencyNote}；开通成本 ${fmtMoney(clubPv.setupFee, false)}；超级粉丝池 ${clubPv.pool.toLocaleString()} 人 → 初始会员约 ${clubPv.initialMembers.toLocaleString()} 人，目标 ${clubPv.targetMembers.toLocaleString()} 人。\n扣除平台 ${pct(clubPv.platformFee)} / 支付 ${pct(clubPv.paymentFee, 1)} / 权益 ${pct(clubPv.perkCost)} 后，公司按 ${pct(clubPv.companyShare)} 分成；目标状态每周净收入约 ${fmtMoney(clubPv.weeklyNet, false)}。`;
    if (!confirm(msg)) return;
    reportResult(perform((d) => active ? changeFanClubPlanAction(d, artist.id, tierId, channelId) : launchFanClubAction(d, artist.id, tierId, channelId)));
  };

  const doCloseClub = () => {
    if (!mem?.active) return;
    if (!confirm(`💔 关闭 ${artist.name} 的会员俱乐部？\n\n${mem.members.toLocaleString()} 名付费会员将流失，粉圈口碑 −0.5 / 快乐 −1；已收收入保留，但未来不再有订阅收入。`)) return;
    reportResult(perform((d) => closeFanClubAction(d, artist.id)));
  };

  const doContent = (contentId: string) => {
    const q = fanContentQuote(s, artist, contentId);
    if (!q.ok || !q.def) return;
    if (!confirm(`${q.def.icon} 发布「${q.def.name}」？\n\n成本 ${fmtMoney(q.cost, false)}；engagement +${q.engagementGain}（当前 ${Math.round(mem?.engagement ?? 0)}/100）；${q.def.desc}`)) return;
    reportResult(perform((d) => publishFanContentAction(d, artist.id, contentId)));
  };

  const doDrop = () => {
    if (!dropQ?.ok) return;
    if (!confirm(`${dropQ.def?.icon} 执行 D2C 限定掉落「${dropQ.def?.name}」？\n\n备货 ${dropQ.qty.toLocaleString()} 份 × ${priceStr(dropQ.unitPrice)}；制作/备货 + 上架成本 ${fmtMoney(dropQ.totalCost, false)}（立即扣款）。\n预计需求 ${Math.round(dropQ.expectedDemand).toLocaleString()} 份 → 预计售出 ${dropQ.expectedSold.toLocaleString()} 份（${pct(dropQ.expectedSellThrough)}），公司分成预计 ${fmtMoney(dropQ.expectedCompany, false)}，净收益约 ${fmtMoney(dropQ.expectedProfit, false)}（实际销售 ±15% 波动）。\n近 ${FAN_DROP_BACKLASH_WINDOW} 周已掉落 ${dropQ.recentDrops} 次（疲劳系数 ×${dropQ.fatigueMult.toFixed(2)}）；售罄 +粉圈口碑，滞销 / 频繁掉落会反噬。`)) return;
    reportResult(perform((d) => runFanDropAction(d, artist.id, dropId, dropQty)));
  };

  const doExperience = () => {
    if (!expQ?.ok || !expQ.def || !expQ.pkg) return;
    if (!confirm(`${expQ.def.icon} 举办「${expQ.def.name}」（${expQ.pkg.label}）？\n\n执行成本 ${fmtMoney(expQ.opsCost, false)}；单价 ${priceStr(expQ.price)}；预计售出 ${expQ.expectedSold}/${expQ.slots}（上座 ${pct(expQ.expectedFill)}），公司分成预计 ${fmtMoney(expQ.expectedCompany, false)}，净收益约 ${fmtMoney(expQ.expectedProfit, false)}。\n艺人消耗体力 ${expQ.energyCost} / 压力 +2${expQ.def.requiresTour ? '；需正在巡演' : ''}；同类型体验冷却 8 周。`)) return;
    reportResult(perform((d) => offerFanExperienceAction(d, artist.id, expId, expPkgId)));
  };

  const doCampaign = () => {
    if (!campQ?.ok || !campQ.template || !goalOpt) return;
    if (!confirm(`${campQ.template.icon} 发起「${campQ.template.name}」粉丝众筹？\n\n目标 ${fmtMoney(goalOpt.goal, false)}（${goalOpt.label}，预估达成概率约 ${pct(goalOpt.successProb)}）；为期 ${campQ.template.durationWeeks} 周，全有或全无（未达标全额退款）。\n企划/拍摄成本 ${fmtMoney(campQ.setupCost, false)}（立即扣款）；平台预计 ${fmtMoney(campQ.expectedPledged, false)} / ${campQ.expectedBackers.toLocaleString()} 位支持者；达标后扣平台 ${pct(campQ.template.platformFee)} + 支付 ${pct(campQ.template.paymentFee)} + 回报履约 ${pct(campQ.template.fulfillmentRate)}，公司按 ${pct(campQ.companyShare)} 分成约 ${fmtMoney(goalOpt.netIfFunded, false)}。`)) return;
    reportResult(perform((d) => startFanCampaignAction(d, artist.id, campTplId, goalTier)));
  };

  const drops = (sf?.drops ?? []).slice().reverse().slice(0, 6);
  const experiences = (sf?.experiences ?? []).slice().reverse().slice(0, 6);
  const campaigns = (sf?.campaigns ?? []).slice().reverse().slice(0, 6);
  const logs = (mem?.weeklyLog ?? []).slice(-6).reverse();
  const cdAny = sf?.cooldowns?.['content:any'] ?? 0;
  const cdDrop = sf?.cooldowns?.['drop'] ?? 0;
  const cdCampaign = sf?.cooldowns?.['campaign'] ?? 0;

  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="card">
        <div className="card-title">💎 超级粉丝经济与直营（r80 写实：会员订阅 / 专属内容 / D2C 掉落 / VIP 体验 / 粉丝众筹） <span className="more">仅全约(360) / 经纪约可经营 · 粉丝收入计入周报「超级粉丝 / 粉丝众筹分成」</span></div>
        <div className="notice small" style={{ marginBottom: 10, lineHeight: 1.65 }}>
          🌍 <b>现实规则：</b>全球音乐产业进入“<b>超级粉丝</b>”时代——头部少数死忠贡献远超普通听众的消费；Patreon / YouTube 会员 / Discord / Weverse / Bubble / 官方 FC 把粉丝关系变成<b>订阅 + 专属内容 + 体验 + 预购众筹</b>。但平台 / 支付 / 权益 / 履约成本很高，价格过高或更新不足会迅速流失；D2C 掉落过密会被批“割韭菜”；众筹是<b>全有或全无</b>，失败还伤粉圈信心。本页让公司用会员订阅、专属内容、限定掉落、VIP 体验与粉丝众筹经营超级粉丝，而不是把粉丝当一次性提款机。
        </div>
        <div className="row wrap" style={{ gap: 8, alignItems: 'center', marginBottom: 8 }}>
          <span className="small muted">经营艺人：</span>
          <select className="input small" style={{ padding: '4px 8px', width: 'auto', maxWidth: 300 }} value={artist.id} onChange={(e) => setArtistId(e.target.value)}>
            {owned.map((a) => <option key={a.id} value={a.id}>{a.name} · 死忠 {fmtNum(a.diehardFans)} · 粉圈口碑 {Math.round(a.fandomRep ?? 55)}</option>)}
          </select>
          <span className="tiny muted">超级粉丝池约 <b>{fmtNum(pool)}</b> 人（死忠 × {pct(pool / Math.max(1, artist.diehardFans))}，受粉圈口碑影响）· 公司分成 {pct(share)}（{artist.contract.type === 'management' ? '经纪约 15%' : artist.contract.type === 'indentured' ? '卖身契 bookingShare' : '全约 bookingShare'}）{touring ? ' · 巡演进行中' : ''}</span>
        </div>
        <div className="grid g4" style={{ gap: 8, marginBottom: 8 }}>
          <div className="kpi"><div className="k">付费会员</div><div className="v">{mem?.active ? fmtNum(mem.members) : '—'}</div><div className="s">{mem?.active ? `${FAN_TIERS.find((t) => t.id === mem.tierId)?.short} · ${FAN_CHANNELS.find((c) => c.id === mem.channelId)?.short}` : '尚未开通会员俱乐部'}</div></div>
          <div className="kpi"><div className="k">engagement / 专属内容</div><div className="v">{mem?.active ? `${Math.round(mem.engagement)}/100` : '—'}</div><div className="s">{mem?.active ? '每周衰减；发片 / 巡演 / 会员内容拉回' : '开通后靠持续内容维持'}</div></div>
          <div className="kpi"><div className="k">上周会员净收入</div><div className="v">{mem?.active ? fmtMoney(mem.lastRevenue ?? 0, false) : '—'}</div><div className="s">{mem?.active ? `流水 ${fmtMoney(mem.lastGross ?? 0, false)} · 新增 ${fmtNum(mem.lastAdded ?? 0)} / 流失 ${fmtNum(mem.lastChurn ?? 0)}` : '按周结算；目标周净收入见下'}</div></div>
          <div className="kpi"><div className="k">粉丝直营累计实收</div><div className="v">{fmtMoney(sf?.totalRevenue ?? 0, false)}</div><div className="s">掉落 / 体验即时入账；会员 / 众筹周结</div></div>
        </div>
        <div className="tiny muted" style={{ lineHeight: 1.6 }}>{rules.map((l, i) => <div key={i}>· {l}</div>)}</div>
        {fanOperationBlocker(artist) && <div className="notice warn small" style={{ marginTop: 8 }}>✕ {fanOperationBlocker(artist)}（仍可查看规则；换一位全约 / 经纪约且死忠足够的艺人）</div>}
      </div>

      {/* 会员俱乐部 */}
      <div className="card">
        <div className="card-title">💎 付费会员俱乐部（订阅制 / 年费官方 FC） <span className="more">平台 / 支付 / 权益成本先扣 · 公司分成 · 周结 · 提价会流失会员</span></div>
        {!sf?.membership?.active ? (
          <div className="notice small" style={{ marginBottom: 8 }}>尚未开通：先选档位与渠道，支付开通成本（如有），即可开始积累付费会员。</div>
        ) : (
          <div className="notice small" style={{ marginBottom: 8, lineHeight: 1.6 }}>
            <b>当前方案：</b>{FAN_TIERS.find((t) => t.id === mem?.tierId)?.icon} {FAN_TIERS.find((t) => t.id === mem?.tierId)?.name} × {FAN_CHANNELS.find((c) => c.id === mem?.channelId)?.short}；月费等价 <b>{priceStr(mem?.price ?? 0)}</b>（{FAN_CHANNELS.find((c) => c.id === mem?.channelId)?.cycle === 'annual' ? '年费按 3 个月价格，周结=年费/52' : '月费按周折算 ×12/52'}）；会员 <b>{fmtNum(mem?.members ?? 0)}</b> 人，目标 {fmtNum(artist ? (mem ? fanClubPreview(s, artist, mem.tierId, mem.channelId).targetMembers : 0) : 0)} 人（按当前 engagement {Math.round(mem?.engagement ?? 0)} 动态）。累计订阅流水 {fmtMoney(mem?.totalGross ?? 0, false)} / 公司实收 {fmtMoney(mem?.totalRevenue ?? 0, false)} / 累计流失 {fmtNum(mem?.totalChurned ?? 0)} 人。
            <div className="row wrap" style={{ gap: 6, marginTop: 6 }}>
              <span className="chip blue">engagement {Math.round(mem?.engagement ?? 0)}/100</span>
              <span className="chip">上周新增 {fmtNum(mem?.lastAdded ?? 0)} / 流失 {fmtNum(mem?.lastChurn ?? 0)}</span>
              <span className="chip">平台+支付+权益 {pct(fanChannelCost(mem?.channelId))}</span>
              <span className="chip green">公司分成 {pct(share)}（净留存 ×{pct(1 - fanChannelCost(mem?.channelId))}）</span>
              {(mem?.lastPlanChangeAbsWeek ?? 0) > s.date.absWeek && <span className="chip red">方案冷却至第 {mem?.lastPlanChangeAbsWeek} 周</span>}
            </div>
          </div>
        )}
        <div className="row wrap" style={{ gap: 5, marginBottom: 8 }}>
          {FAN_TIERS.map((t) => {
            const cur = mem?.active && mem.tierId === t.id && mem.channelId === channelId;
            return (
              <button key={t.id} className={`opt-btn ${tierId === t.id ? 'sel' : ''}`} title={t.desc} onClick={() => setTierId(t.id)}>
                {t.icon} {t.name} <span style={{ opacity: .65, fontSize: 10 }}>{priceStr(fanTierPrice(t.id, year))} · 目标渗透 {pct(t.takeRate)} of 超粉池 · 周流失基准 {pct(t.churnWeekly, 1)}{cur ? ' · 当前' : ''}</span>
              </button>
            );
          })}
        </div>
        <div className="row wrap" style={{ gap: 5, marginBottom: 8 }}>
          {FAN_CHANNELS.map((c) => {
            const avail = year >= c.fromYear;
            return (
              <button key={c.id} className={`opt-btn ${channelId === c.id ? 'sel' : ''}`} title={c.desc} onClick={() => setChannelId(c.id)} disabled={!avail}>
                {c.icon} {c.short} <span style={{ opacity: .65, fontSize: 10 }}>{avail ? (c.cycle === 'annual' ? `年费 3 个月（9 个月免费）· 平台+支付+权益 ${pct(c.platformFee + c.paymentFee + c.perkCost)}` : `平台+支付+权益 ${pct(c.platformFee + c.paymentFee + c.perkCost)}`) : `${c.fromYear} 起`}</span>
              </button>
            );
          })}
        </div>
        {clubPv?.tier && clubPv.channel && (
          <div className="tiny muted" style={{ marginBottom: 8, lineHeight: 1.55 }}>
            <b>{clubPv.tier.icon} {clubPv.tier.name}</b>：{clubPv.tier.desc}<br />
            <b>{clubPv.channel.icon} {clubPv.channel.name}</b>：{clubPv.channel.desc}
          </div>
        )}
        {clubPv && (
          <>
            <div className="grid g4" style={{ gap: 8, marginBottom: 8 }}>
              <div className="kpi"><div className="k">会员定价</div><div className="v">{priceStr(clubPv.price)}</div><div className="s">{clubPv.currencyNote} · 周营收系数 ×{clubPv.cycleMult.toFixed(2)}</div></div>
              <div className="kpi"><div className="k">目标会员 / 首周种子</div><div className="v">{fmtNum(clubPv.targetMembers)}</div><div className="s">首周先转化约 {fmtNum(clubPv.initialMembers)} 人 · 超粉池 {fmtNum(clubPv.pool)}</div></div>
              <div className="kpi"><div className="k">目标周净收入（公司）</div><div className="v">{fmtMoney(clubPv.weeklyNet, false)}</div><div className="s">月流水约 {fmtMoney(clubPv.monthlyGross, false)} × 扣费 × {pct(clubPv.companyShare)}</div></div>
              <div className="kpi"><div className="k">开通 / 迁移成本</div><div className="v">{fmtMoney(clubPv.setupFee, false)}</div><div className="s">平台 {pct(clubPv.platformFee)} / 支付 {pct(clubPv.paymentFee, 1)} / 权益 {pct(clubPv.perkCost)} · 周 churn 约 {clubPv.churnWeeklyPct.toFixed(2)}%</div></div>
            </div>
            {!clubPv.ok ? <div className="notice small" style={{ marginBottom: 8 }}>✕ {clubPv.reason}</div> : (
              <div className="row wrap" style={{ gap: 8, alignItems: 'center', marginBottom: 8 }}>
                <button className="btn primary" onClick={doClub} disabled={s.label.cash < (mem?.active && mem.channelId !== channelId ? clubPv.setupFee : mem?.active ? 0 : clubPv.setupFee)}>
                  {mem?.active ? `🔁 切换为 ${clubPv.tier?.short ?? ''} × ${clubPv.channel?.short ?? ''}` : `💎 开通 ${clubPv.tier?.name ?? ''}（${clubPv.channel?.short ?? ''}）`}
                </button>
                {mem?.active && <button className="btn small" onClick={doCloseClub}>💔 关闭俱乐部</button>}
                <span className="tiny muted">现金 {fmtMoney(s.label.cash, false)}。{mem?.active ? '切换价格按弹性留存，渠道迁移另 ×0.94 并收迁移成本，8 周冷却。' : '开通后立即写入初始会员，下周开始产生会员收入。'}</span>
              </div>
            )}
          </>
        )}
        {mem?.active && (
          <>
            <div className="section-label" style={{ marginTop: 6 }}>🎬 发布会员专属内容（每周最多 1 条 · 提升 engagement、降低 churn；engagement 每周自然衰减）</div>
            <div className="row wrap" style={{ gap: 5, marginBottom: 8 }}>
              {FAN_CONTENT_DEFS.map((c) => {
                const q = fanContentQuote(s, artist, c.id);
                return (
                  <button key={c.id} className="btn small" title={q.ok ? c.desc : (q.reason ?? c.desc)} disabled={!q.ok} onClick={() => doContent(c.id)}>
                    {c.icon} {c.name} <span style={{ opacity: .65, fontSize: 10 }}>{fmtMoney(q.cost, false)} · +{q.engagementGain} eng · 冷却 {c.cooldownWeeks} 周</span>
                  </button>
                );
              })}
            </div>
            {cdAny > s.date.absWeek && <div className="tiny muted" style={{ marginBottom: 8 }}>本周已发布会员内容（下周可再发，当前 engagement {Math.round(mem?.engagement ?? 0)}/100）。</div>}
            {logs.length > 0 && (
              <>
                <div className="section-label">会员周账（最近 {logs.length} 周）</div>
                <table className="plain">
                  <thead><tr><th>周</th><th className="right">会员</th><th className="right">新增</th><th className="right">流失</th><th className="right">engagement</th><th className="right">会员流水</th><th className="right">公司实收</th></tr></thead>
                  <tbody>
                    {logs.map((l) => (
                      <tr key={l.absWeek}>
                        <td className="mono">{l.year} · 第{l.week}周</td>
                        <td className="right mono">{fmtNum(l.members)}</td>
                        <td className="right mono" style={{ color: 'var(--good)' }}>+{fmtNum(l.added)}</td>
                        <td className="right mono" style={{ color: 'var(--bad)' }}>−{fmtNum(l.churned)}</td>
                        <td className="right mono">{l.engagement}</td>
                        <td className="right mono">{fmtMoney(l.gross, false)}</td>
                        <td className="right mono">{fmtMoney(l.net, false)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}
          </>
        )}
      </div>

      {/* D2C 掉落 */}
      <div className="card">
        <div className="card-title">🎁 D2C 粉丝限定掉落（一次性限量 · 制作成本立即支付 · 售罄加口碑 / 滞销与频繁掉落反噬） <span className="more">4 周冷却 · 近 {FAN_DROP_BACKLASH_WINDOW} 周最多 4 次 · 第 3 次起“割韭菜”</span></div>
        <div className="row wrap" style={{ gap: 5, marginBottom: 8 }}>
          {FAN_DROP_DEFS.map((d) => {
            const avail = year >= d.fromYear;
            return (
              <button key={d.id} className={`opt-btn ${dropId === d.id ? 'sel' : ''}`} title={d.desc} onClick={() => { setDropId(d.id); setDropQty(d.qtyOptions[0]); }} disabled={!avail}>
                {d.icon} {d.name} <span style={{ opacity: .65, fontSize: 10 }}>{avail ? `名气≥${d.minFame} · ${priceStr(fanPrice99(d.price2020, year))}` : `${d.fromYear} 起`}</span>
              </button>
            );
          })}
        </div>
        {dropDef && <div className="tiny muted" style={{ marginBottom: 6, lineHeight: 1.55 }}>{dropDef.icon} <b>{dropDef.name}</b>：{dropDef.desc}</div>}
        <div className="row wrap" style={{ gap: 5, marginBottom: 8, alignItems: 'center' }}>
          <span className="small muted">备货数量：</span>
          {dropDef.qtyOptions.map((n) => <button key={n} className={`opt-btn ${dropQty === n ? 'sel' : ''}`} onClick={() => setDropQty(n)}>{fmtNum(n)} 份</button>)}
          {cdDrop > s.date.absWeek && <span className="chip red">掉落冷却中：还剩 {cdDrop - s.date.absWeek} 周</span>}
        </div>
        {dropQ && (
          <>
            <div className="grid g4" style={{ gap: 8, marginBottom: 8 }}>
              <div className="kpi"><div className="k">制作 / 备货 + 上架成本</div><div className="v">{fmtMoney(dropQ.totalCost, false)}</div><div className="s">单份成本 {priceStr(dropQ.unitCost)} × {fmtNum(dropQ.qty)} + 上架 {fmtMoney(dropQ.setupFee, false)}</div></div>
              <div className="kpi"><div className="k">预计售出 / 去化率</div><div className="v">{fmtNum(dropQ.expectedSold)} <span style={{ fontSize: 12 }}>/ {fmtNum(dropQ.qty)}</span></div><div className="v" style={{ fontSize: 14 }}>{pct(dropQ.expectedSellThrough)}</div><div className="s">预计需求 {fmtNum(Math.round(dropQ.expectedDemand))} 份 · 疲劳 ×{dropQ.fatigueMult.toFixed(2)}（近 26 周已 {dropQ.recentDrops} 次）</div></div>
              <div className="kpi"><div className="k">公司分成预计</div><div className="v">{fmtMoney(dropQ.expectedCompany, false)}</div><div className="s">流水 {fmtMoney(dropQ.expectedGross, false)} × 扣 10% × 公司 {pct(dropQ.companyShare)}</div></div>
              <div className="kpi"><div className="k">预计净收益</div><div className="v" style={{ color: dropQ.expectedProfit >= 0 ? 'var(--good)' : 'var(--bad)' }}>{fmtMoney(dropQ.expectedProfit, false)}</div><div className="s">公司分成 − 成本（实际 ±15% 波动）</div></div>
            </div>
            {!dropQ.ok ? <div className="notice small" style={{ marginBottom: 8 }}>✕ {dropQ.reason}</div> : (
              <div className="row wrap" style={{ gap: 8, alignItems: 'center', marginBottom: 8 }}>
                <button className="btn primary" onClick={doDrop} disabled={s.label.cash < dropQ.totalCost}>{dropQ.def?.icon} 执行掉落 · {dropQ.def?.name}（{fmtNum(dropQ.qty)} 份 / 成本 {fmtMoney(dropQ.totalCost, false)}）</button>
                <span className="tiny muted">立即结算：售出收入按公司分成即入现金；未售库存成本沉没。滞销（去化 &lt;50%）会掉粉圈口碑。</span>
              </div>
            )}
          </>
        )}
        {drops.length > 0 && (
          <>
            <div className="section-label">掉落记录（最近 {drops.length} 次）</div>
            <table className="plain">
              <thead><tr><th>周</th><th>掉落</th><th className="right">备货 / 售出</th><th className="right">去化</th><th className="right">公司实收</th><th className="right">成本</th><th className="right">净收益</th></tr></thead>
              <tbody>
                {drops.map((d) => (
                  <tr key={d.id}>
                    <td className="mono">{d.year} · 第{d.absWeek}周</td>
                    <td className="small">{d.icon} {d.name}</td>
                    <td className="right mono">{fmtNum(d.qty)} / {fmtNum(d.sold)}</td>
                    <td className="right mono">{pct(d.qty > 0 ? d.sold / d.qty : 0)}</td>
                    <td className="right mono">{fmtMoney(d.companyRevenue, false)}</td>
                    <td className="right mono">{fmtMoney(d.qty * d.unitCost, false)}</td>
                    <td className="right mono" style={{ color: d.profit >= 0 ? 'var(--good)' : 'var(--bad)' }}>{fmtMoney(d.profit, false)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </div>

      {/* VIP 粉丝体验 */}
      <div className="card">
        <div className="card-title">🎟️ VIP 粉丝体验（线上 1v1 / 群聊 / Soundcheck / Meet &amp; Greet / 签售握手会） <span className="more">同类型 8 周冷却 · 消耗体力 / 压力 · 空场掉口碑 · Soundcheck 需巡演中</span></div>
        <div className="row wrap" style={{ gap: 5, marginBottom: 8 }}>
          {FAN_EXPERIENCE_DEFS.map((e) => {
            const avail = year >= e.fromYear;
            return (
              <button key={e.id} className={`opt-btn ${expId === e.id ? 'sel' : ''}`} title={e.desc} onClick={() => { setExpId(e.id); setExpPkgId('medium'); }} disabled={!avail}>
                {e.icon} {e.name} <span style={{ opacity: .65, fontSize: 10 }}>{avail ? `${priceStr(fanPrice99(e.price2020, year))} 起 · ${e.fromYear}+` : `${e.fromYear} 起`}</span>
              </button>
            );
          })}
        </div>
        {expDef && <div className="tiny muted" style={{ marginBottom: 6, lineHeight: 1.55 }}>{expDef.icon} <b>{expDef.name}</b>：{expDef.desc}{expDef.requiresTour ? '（需正在巡演）' : ''}</div>}
        <div className="row wrap" style={{ gap: 5, marginBottom: 8, alignItems: 'center' }}>
          <span className="small muted">场次规模：</span>
          {expDef.packages.map((pk) => <button key={pk.id} className={`opt-btn ${expPkgId === pk.id ? 'sel' : ''}`} onClick={() => setExpPkgId(pk.id)}>{pk.label}</button>)}
          {expDef.requiresTour && !touring && <span className="chip red">当前未巡演 → 不可办 Soundcheck</span>}
        </div>
        {expQ && (
          <>
            <div className="grid g4" style={{ gap: 8, marginBottom: 8 }}>
              <div className="kpi"><div className="k">票价 / 名额</div><div className="v">{priceStr(expQ.price)}</div><div className="s">{fmtNum(expQ.slots)} 个名额 · 预计售出 {fmtNum(expQ.expectedSold)}（上座 {pct(expQ.expectedFill)}）</div></div>
              <div className="kpi"><div className="k">活动执行成本</div><div className="v">{fmtMoney(expQ.opsCost, false)}</div><div className="s">场地 / 安防 / 平台 / 运营；立即扣款</div></div>
              <div className="kpi"><div className="k">公司分成预计</div><div className="v">{fmtMoney(expQ.expectedCompany, false)}</div><div className="s">流水 {fmtMoney(expQ.expectedGross, false)} × 扣 12% × 公司 {pct(expQ.companyShare)}</div></div>
              <div className="kpi"><div className="k">预计净收益 / 消耗</div><div className="v" style={{ color: expQ.expectedProfit >= 0 ? 'var(--good)' : 'var(--bad)' }}>{fmtMoney(expQ.expectedProfit, false)}</div><div className="s">体力 −{expQ.energyCost} / 压力 +2 · 粉圈口碑 +{expQ.def?.repGain.toFixed(2)} / 话题 +{expQ.def?.buzzGain}</div></div>
            </div>
            {!expQ.ok ? <div className="notice small" style={{ marginBottom: 8 }}>✕ {expQ.reason}</div> : (
              <div className="row wrap" style={{ gap: 8, alignItems: 'center', marginBottom: 8 }}>
                <button className="btn primary" onClick={doExperience} disabled={s.label.cash < expQ.opsCost}>{expQ.def?.icon} 举办「{expQ.def?.name}」· {expQ.pkg?.label}（成本 {fmtMoney(expQ.opsCost, false)}）</button>
                <span className="tiny muted">实际需求 ±15% 波动；去化 &lt;50% 视为空场尴尬，粉圈口碑 −0.3；售罄额外 +0.2。艺人当前体力 {Math.round(artist.energy)} / 压力 {Math.round(artist.stress)}。{(sf?.cooldowns?.[`exp:${expId}`] ?? 0) > s.date.absWeek ? ` 本类型冷却至第 ${sf?.cooldowns?.[`exp:${expId}`]} 周。` : ''}</span>
              </div>
            )}
          </>
        )}
        {experiences.length > 0 && (
          <>
            <div className="section-label">体验记录（最近 {experiences.length} 场）</div>
            <table className="plain">
              <thead><tr><th>周</th><th>体验</th><th className="right">售出 / 名额</th><th className="right">上座</th><th className="right">公司实收</th><th className="right">执行成本</th><th className="right">净收益</th></tr></thead>
              <tbody>
                {experiences.map((e) => (
                  <tr key={e.id}>
                    <td className="mono">{e.year} · 第{e.absWeek}周</td>
                    <td className="small">{e.icon} {e.name}</td>
                    <td className="right mono">{fmtNum(e.sold)} / {fmtNum(e.slots)}</td>
                    <td className="right mono">{pct(e.fillRate)}</td>
                    <td className="right mono">{fmtMoney(e.companyRevenue, false)}</td>
                    <td className="right mono">{fmtMoney(e.cost, false)}</td>
                    <td className="right mono" style={{ color: e.profit >= 0 ? 'var(--good)' : 'var(--bad)' }}>{fmtMoney(e.profit, false)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </div>

      {/* 粉丝众筹 */}
      <div className="card">
        <div className="card-title">🎯 粉丝众筹 / 预购（全有或全无 · 4 周 · 达标才确认收入） <span className="more">平台 5% + 支付 3% + 回报履约 20%–40% · 失败退款并伤粉圈信心 · 26 周冷却</span></div>
        <div className="row wrap" style={{ gap: 5, marginBottom: 8 }}>
          {FAN_CAMPAIGN_TEMPLATES.map((t) => {
            const avail = year >= t.fromYear;
            return (
              <button key={t.id} className={`opt-btn ${campTplId === t.id ? 'sel' : ''}`} title={t.desc} onClick={() => setCampTplId(t.id)} disabled={!avail}>
                {t.icon} {t.name} <span style={{ opacity: .65, fontSize: 10 }}>{avail ? `平均客单 ${fmtMoney(fanPrice99(t.avgPledge2020, year), false)} · 履约 ${pct(t.fulfillmentRate)}` : `${t.fromYear} 起`}</span>
              </button>
            );
          })}
        </div>
        {campQ?.template && <div className="tiny muted" style={{ marginBottom: 6, lineHeight: 1.55 }}>{campQ.template.icon} <b>{campQ.template.name}</b>：{campQ.template.desc}</div>}
        {campaign ? (
          <div className="notice warn small" style={{ marginBottom: 8, lineHeight: 1.6 }}>
            <b>{campaign.icon} 进行中：{campaign.name}</b> · 已募资 <b>{fmtMoney(campaign.pledged, false)}</b> / 目标 {fmtMoney(campaign.goal, false)}（{pct(campaign.pledged / Math.max(1, campaign.goal))}）· {fmtNum(campaign.backers)} 位支持者 · 还剩 <b>{campaign.weeksLeft}</b> 周（第 {campaign.endAbsWeek} 周结算）。
            <div style={{ margin: '6px 0' }}><div className="bar"><div style={{ width: `${Math.min(100, campaign.pledged / Math.max(1, campaign.goal) * 100)}%`, background: 'var(--gold, #c08a2e)' }} /></div></div>
            全有或全无：达标后平台 5% + 支付 3% + 回报履约 {pct(campaign.fulfillmentRate)}，剩余再按公司 {pct(share)} 分成；未达标所有支持者全额退款，公司无收入且粉圈口碑 −0.3 / 快乐 −1.5。
          </div>
        ) : (
          <>
            {campQ && (
              <>
                <div className="row wrap" style={{ gap: 6, marginBottom: 8 }}>
                  <span className="chip">预计支持者 {fmtNum(campQ.expectedBackers)} 人</span>
                  <span className="chip">预计募资 {fmtMoney(campQ.expectedPledged, false)}</span>
                  <span className="chip gold">企划 / 拍摄成本 {fmtMoney(campQ.setupCost, false)}</span>
                  <span className="chip">公司分成 {pct(campQ.companyShare)}</span>
                  {cdCampaign > s.date.absWeek && <span className="chip red">众筹冷却中：还需 {cdCampaign - s.date.absWeek} 周</span>}
                </div>
                <div className="row wrap" style={{ gap: 5, marginBottom: 8 }}>
                  {campQ.goalOptions.map((o) => (
                    <button key={o.tier} className={`opt-btn ${goalTier === o.tier ? 'sel' : ''}`} onClick={() => setGoalTier(o.tier)}>
                      {o.tier === 'safe' ? '🛡️' : o.tier === 'standard' ? '🎯' : '🚀'} {FAN_CAMPAIGN_GOAL_LABELS[o.tier]} <span style={{ opacity: .7, fontSize: 10 }}>目标 {fmtMoney(o.goal, false)} · 达成概率约 {pct(o.successProb)} · 达标公司约 {fmtMoney(o.netIfFunded, false)}</span>
                    </button>
                  ))}
                </div>
                {!campQ.ok ? <div className="notice small" style={{ marginBottom: 8 }}>✕ {campQ.reason}</div> : (
                  <div className="row wrap" style={{ gap: 8, alignItems: 'center', marginBottom: 8 }}>
                    <button className="btn primary" onClick={doCampaign} disabled={!goalOpt || s.label.cash < campQ.setupCost}>{campQ.template?.icon} 发起「{campQ.template?.name}」· {goalOpt ? FAN_CAMPAIGN_GOAL_LABELS[goalTier] : ''}（目标 {goalOpt ? fmtMoney(goalOpt.goal, false) : '—'} / 成本 {fmtMoney(campQ.setupCost, false)}）</button>
                    <span className="tiny muted">实际募资在预计值 ×0.80–1.22 波动（4 周内逐周累计，末周收敛）；达标才收钱、失败全额退款。</span>
                  </div>
                )}
              </>
            )}
          </>
        )}
        {campaigns.length > 0 && (
          <>
            <div className="section-label">众筹记录（最近 {campaigns.length} 场）</div>
            <table className="plain">
              <thead><tr><th>发起</th><th>项目</th><th className="right">目标</th><th className="right">最终募资</th><th className="right">支持者</th><th>状态 / 结果</th></tr></thead>
              <tbody>
                {campaigns.map((c) => (
                  <tr key={c.id}>
                    <td className="mono">{c.year} · 第{c.startAbsWeek}周</td>
                    <td className="small">{c.icon} {c.name}</td>
                    <td className="right mono">{fmtMoney(c.goal, false)}</td>
                    <td className="right mono">{fmtMoney(c.pledged, false)}</td>
                    <td className="right mono">{fmtNum(c.backers)}</td>
                    <td className="tiny"><span className={`chip ${c.status === 'active' ? 'gold' : c.status === 'funded' ? 'green' : 'red'}`}>{c.status === 'active' ? `进行中 · 剩 ${c.weeksLeft} 周` : c.status === 'funded' ? '达标' : '未达标退款'}</span> {c.resultNote ?? ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
        <div className="tiny muted" style={{ marginTop: 8, lineHeight: 1.6 }}>
          周结算顺序：会员订阅（engagement 衰减 / 新作+12 / 巡演+1.2 / 专属内容加成 → 目标会员 → 增长与流失 → 扣平台 / 支付 / 权益后按公司分成入账）→ 粉丝众筹（逐周累计，末周达标才入账）→ 与周边 / 巡演同走周报「超级粉丝 / 粉丝众筹分成」。D2C 掉落与 VIP 体验为即时结算（制作 / 执行成本立即扣、收入即入现金，并随周前操作计入下一份周报）。旧存档缺 `Artist.superfan` 按未开通兼容。
        </div>
      </div>
    </div>
  );
}

function fanChannelCost(channelId: string | undefined): number {
  const c = FAN_CHANNELS.find((x) => x.id === channelId);
  return c ? Math.min(1, c.platformFee + c.paymentFee + c.perkCost) : 0;
}
