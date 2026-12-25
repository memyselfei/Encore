/* r84：品牌代言与商务经纪面板——品牌邀约 / 进行中合约 / 历史成交 / 品牌名录
 * 三种真实合约结构：广告战役（短期项目制）、品牌大使（年度保底 + 品类独家）、联名合作（保底 + 销售分成）；全部含道德条款。 */
import React, { useState } from 'react';
import { useStore, reportResult } from '../store';
import { Bar, Tabs, fmtMoney, fmtNum } from './components';
import type { ActiveEndorsement, EndorseOffer, EndorsementHistoryItem } from '../game/types';
import {
  DEAL_TYPE_META, TIER_LABEL, acceptEndorsement, brandById, brandEligibility, brandsForYear,
  collabWeeklyRoyalty, declineEndorsement, endorsementConflict, endorsementEligibleArtistCount, endorsementShareFor, haggleChance, haggleEndorsement,
  isEndorsementNewcomer, terminateEndorsement, ENDORSE_PAY_SCALE, ENDORSE_ROOKIE_FEE_MULT,
} from '../game/endorsements';

type SubTab = 'offers' | 'active' | 'history' | 'brands';

const END_REASON: Record<EndorsementHistoryItem['endReason'], { label: string; cls: string }> = {
  completed: { label: '正常到期', cls: 'green' },
  morality: { label: '道德条款解约', cls: 'red' },
  artist_left: { label: '艺人离队', cls: '' },
  artist_rehab: { label: '休养中止', cls: 'gold' },
  buyout: { label: '主动买断', cls: '' },
};

const pct = (n: number) => `${Math.round(n * 100)}%`;

export function EndorsementPanel() {
  const { state, perform } = useStore();
  const s = state!;
  const [tab, setTab] = useState<SubTab>('offers');
  const st = s.endorsements;
  const offers = st?.offers ?? [];
  const active = st?.active ?? [];
  const history = st?.history ?? [];
  const totalEarned = st?.totalEarned ?? 0;
  const eligibleCount = endorsementEligibleArtistCount(s);
  const brands = brandsForYear(s.date.year);
  const nextRefreshIn = Math.max(0, (st?.nextOfferAbsWeek ?? s.date.absWeek) - s.date.absWeek);
  const artistOf = (id: string) => s.artists.find((a) => a.id === id);
  const shareOf = (id: string) => endorsementShareFor(artistOf(id));

  const doAccept = (offer: EndorseOffer) => reportResult(perform((d) => acceptEndorsement(d, offer.id)));
  const doDecline = (offer: EndorseOffer) => { perform((d) => declineEndorsement(d, offer.id)); };
  const doHaggle = (offer: EndorseOffer) => reportResult(perform((d) => haggleEndorsement(d, offer.id)));
  const doTerminate = (deal: ActiveEndorsement) => {
    const cost = Math.round(deal.weeklyFee * shareOf(deal.artistId) * Math.max(0, deal.weeksLeft) * 0.2);
    if (!window.confirm(`提前终止「${deal.title}」？\n将支付剩余保底公司分成部分的 20% 作为违约金（约 ${fmtMoney(cost, false)}），并立即解除品类独家。`)) return;
    reportResult(perform((d) => terminateEndorsement(d, deal.id)));
  };

  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="grid g4">
        <div className="kpi"><div className="k">待答复品牌邀约</div><div className="v">{offers.length} 份</div><div className="s">每 3 周刷新一批 · 已取消限制：全部艺人（含新人 / 唱片约）均可签</div></div>
        <div className="kpi"><div className="k">进行中代言合约</div><div className="v">{active.length} 份</div><div className="s">不限活跃份数 / 不限独家 / 不再拦截品类冲突；商务分成缺省按 20% 兜底</div></div>
        <div className="kpi"><div className="k">累计代言入账（公司分成）</div><div className="v">{fmtMoney(totalEarned)}</div><div className="s">签约金当场入账 + 周付保底 + 联名销售分成</div></div>
        <div className="kpi"><div className="k">可签艺人 / 本年品牌</div><div className="v">{eligibleCount} 位 / {brands.length} 个</div><div className="s">全部可签（含新人）· 下一批邀约：约 {nextRefreshIn === 0 ? '本周' : `${nextRefreshIn} 周后`}刷新</div></div>
      </div>

      <div className="notice small" style={{ lineHeight: 1.65 }}>
        💼 <b>品牌代言（r84 写实 · r89 取消限制 + 带新人 + 降价）</b>：三种合约结构——<b>📣 广告战役</b>（4–8 周短期项目制，一次性项目费为主）、
        <b>🌟 品牌大使</b>（52 周年度合约：25% 签约金当场入账 + 52 周周付保底）、<b>🤝 联名合作</b>（26–39 周：保底 + 按联名销售额 3%–7% 分成）。
        <b>取消限制</b>：不再要求全约 / 经纪约 / 商务分成，不再设知名度与公众口碑门槛，不再拦截休养 / 媒体冷遇 / 联名限制，也不限同时持有份数与品类独家冲突；唱片约等无商务分成合约按 20% 兜底。
        <b>带新人</b>：品牌每批邀约优先抽新人（知名度 &lt; 45 或尚未发行作品），新人可正常签下全部类型代言并带动知名度 / 粉丝成长。
        <b>降价</b>：代言费全面下调（整体 ×{ENDORSE_PAY_SCALE}，新人再 ×{ENDORSE_ROOKIE_FEE_MULT}）。
        所有品牌合约仍含<b>道德条款</b>（丑闻 / 媒体冷遇 / 口碑 &lt; 28 / 粉圈口碑 &lt; 20 连续 2 周解约并追偿已付签约金 25%）；「谈判加价」每份邀约限 1 次。
      </div>

      <Tabs
        value={tab}
        onChange={(v) => setTab(v as SubTab)}
        tabs={[
          { id: 'offers', label: `📨 待答复邀约 (${offers.length})` },
          { id: 'active', label: `📝 进行中合约 (${active.length})` },
          { id: 'history', label: `📚 历史成交 (${history.length})` },
          { id: 'brands', label: `🏷️ 品牌名录 (${brands.length})` },
        ]}
      />

      {tab === 'offers' && (
        <div className="col" style={{ gap: 10 }}>
          {offers.length === 0 && (
            <div className="empty">
              目前没有待答复的品牌代言邀约。品牌方每 3 周根据艺人的知名度、公众口碑、粉丝基本盘与流派契合度发来邀约：
              先签下全约(360) 或经纪约艺人、把知名度与口碑做起来，并留出档期（艺人休养 / 丑闻风波期间品牌不会发邀约）。
            </div>
          )}
          {offers.map((offer) => {
            const artist = artistOf(offer.artistId);
            const brand = brandById(offer.brandId);
            const meta = DEAL_TYPE_META[offer.dealType];
            const share = shareOf(offer.artistId);
            const signingShare = Math.round(offer.signingBonus * share);
            const weeklyShare = Math.round(offer.weeklyFee * share);
            const royaltyShare = offer.dealType === 'collab' && artist ? Math.round(collabWeeklyRoyalty(s, artist, offer) * share) : 0;
            const conflict = artist ? endorsementConflict(s, artist.id, offer.category, offer.exclusivityCategory != null) : '找不到艺人';
            const eligible = artist && brand ? brandEligibility(s, artist, brand, offer.dealType) : { ok: false, reason: '找不到艺人或品牌' };
            const blockReason = !eligible.ok ? eligible.reason : conflict;
            const chance = artist ? haggleChance(s, offer, artist) : 0;
            const shy = (artist?.prefs?.mediaShy ?? 40) > 60 && offer.dealType !== 'collab';
            const art = (artist?.prefs?.artistic ?? 50) > 68 && offer.dealType === 'campaign' && offer.brandTier === 1;
            return (
              <div key={offer.id} className="card" style={{ padding: '12px 14px' }}>
                <div className="row between wrap" style={{ gap: 8 }}>
                  <div>
                    <div className="card-title" style={{ margin: 0 }}>{offer.title} {offer.renewal && <span className="chip green">续约</span>}</div>
                    <div className="tiny muted" style={{ marginTop: 3 }}>艺人：<b>{artist?.name ?? '已离队'}</b> · 合约：{artist ? `${artist.contract.type === 'full360' ? '全约(360)' : artist.contract.type === 'indentured' ? '卖身契' : '经纪约/唱片约'} · 商务分成 ${pct(share)}` : '—'} · 品牌：{offer.brandName}（{TIER_LABEL[offer.brandTier]}）</div>
                  </div>
                  <div className="row wrap" style={{ gap: 4 }}>
                    <span className="chip">{meta.icon} {meta.name} · {meta.short}</span>
                    {artist && isEndorsementNewcomer(artist) && <span className="chip purple" title="取消门槛 + 带新人：新人可接代言，代言费另享新人折扣">🌱 带新人</span>}
                    <span className={`chip ${offer.fitScore >= 70 ? 'green' : offer.fitScore >= 55 ? 'gold' : ''}`}>契合度 {offer.fitScore}</span>
                    <span className={`chip ${offer.exclusivityCategory ? 'gold' : ''}`}>{offer.exclusivityCategory ? `品类独家：${offer.categoryName}` : '非独家'}</span>
                    <span className="chip">道德条款</span>
                  </div>
                </div>
                <div className="small" style={{ margin: '6px 0', lineHeight: 1.55 }}>{offer.desc}</div>
                <div className="row wrap" style={{ gap: 6, marginBottom: 6 }}>
                  <span className="chip blue">保底总额 {fmtMoney(offer.guaranteedFee)}</span>
                  <span className="chip green">签约金 {fmtMoney(offer.signingBonus)} → 公司立即可入账 {fmtMoney(signingShare)}</span>
                  <span className="chip">周付 {fmtMoney(offer.weeklyFee)} × {offer.termWeeks} 周 → 公司 {fmtMoney(weeklyShare)}/周</span>
                  {offer.dealType === 'collab' && <span className="chip gold">联名分成 {pct(offer.royaltyRate)} · 预计首周公司分成约 {fmtMoney(royaltyShare)}</span>}
                  <span className="chip">每周：体力 −{offer.energyPerWeek} · 压力 +{offer.stressPerWeek} · 知名度 +{offer.famePerWeek} · 粉丝 +{pct(offer.fansPctPerWeek)}</span>
                  {shy && <span className="chip red">抗拒曝光：代言期间快乐与粉圈口碑会下滑</span>}
                  {art && <span className="chip gold">创作型艺人：大众快消广告战役未必买账</span>}
                </div>
                <div className="row wrap" style={{ gap: 6, alignItems: 'center' }}>
                  <button className="btn small primary" disabled={!artist || !eligible.ok || !!conflict} title={blockReason ?? '签下这份品牌合约'} onClick={() => doAccept(offer)}>✍️ 接受签约</button>
                  <button className="btn small" disabled={!artist || offer.haggleUsed} title={offer.haggleUsed ? '本邀约已谈过价' : `成功率约 ${pct(chance)}，成功保底提高 8%–19%；失败维持原价`} onClick={() => doHaggle(offer)}>💰 谈判加价（成功率 {pct(chance)}）</button>
                  <button className="btn small ghost" onClick={() => doDecline(offer)}>谢绝</button>
                  {blockReason && <span className="tiny" style={{ color: 'var(--bad)' }}>不可签：{blockReason}</span>}
                  {offer.haggleUsed && !blockReason && <span className="tiny muted">本邀约已使用过加价谈判（品牌方不会再让步）。</span>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'active' && (
        <div className="col" style={{ gap: 10 }}>
          {active.length === 0 && (
            <div className="empty">目前没有进行中的品牌代言合约。到「待答复邀约」签下合适的品牌，或留意每 3 周刷新的一批新邀约。</div>
          )}
          {active.map((deal) => {
            const artist = artistOf(deal.artistId);
            const meta = DEAL_TYPE_META[deal.dealType];
            const share = shareOf(deal.artistId);
            const weeklyShare = Math.round(deal.weeklyFee * share);
            const royaltyWeek = deal.dealType === 'collab' && artist ? Math.round(collabWeeklyRoyalty(s, artist, deal) * share) : 0;
            const weeksDone = Math.max(0, deal.termWeeks - deal.weeksLeft);
            const progress = deal.termWeeks > 0 ? (weeksDone / deal.termWeeks) * 100 : 0;
            const buyout = Math.round(deal.weeklyFee * share * Math.max(0, deal.weeksLeft) * 0.2);
            return (
              <div key={deal.id} className="card" style={{ padding: '12px 14px' }}>
                <div className="row between wrap" style={{ gap: 8 }}>
                  <div>
                    <div className="card-title" style={{ margin: 0 }}>{meta.icon} {deal.title}</div>
                    <div className="tiny muted" style={{ marginTop: 3 }}>艺人：<b>{artist?.name ?? '（已离队 / 合约将终止）'}</b> · 品牌：{deal.brandName}（{deal.categoryName}） · {meta.name}</div>
                  </div>
                  <div className="row wrap" style={{ gap: 4 }}>
                    <span className="chip blue">剩余 {deal.weeksLeft} / {deal.termWeeks} 周</span>
                    <span className={`chip ${deal.fitScore >= 70 ? 'green' : deal.fitScore >= 55 ? 'gold' : ''}`}>契合度 {deal.fitScore}</span>
                    <span className={`chip ${deal.exclusivityCategory ? 'gold' : ''}`}>{deal.exclusivityCategory ? `品类独家：${deal.categoryName}` : '非独家'}</span>
                    {deal.suspended ? <span className="chip red">⚠️ 道德条款审查中（连续 2 周将解约并追偿）</span> : <span className="chip">道德条款正常</span>}
                  </div>
                </div>
                <div style={{ margin: '8px 0 6px' }}><Bar value={progress} color={deal.suspended ? '#c0392b' : '#2f6f68'} /></div>
                <div className="row wrap" style={{ gap: 6, marginBottom: 6 }}>
                  <span className="chip">保底总额 {fmtMoney(deal.guaranteedFee)}</span>
                  <span className="chip">签约金 {fmtMoney(deal.signingBonus)}</span>
                  <span className="chip green">周付公司入账 {fmtMoney(weeklyShare)}/周{royaltyWeek > 0 ? ` + 联名分成约 ${fmtMoney(royaltyWeek)}/周` : ''}</span>
                  <span className="chip gold">累计公司入账 {fmtMoney(deal.totalPaid)}{deal.royaltyEarned > 0 ? `（含联名分成 ${fmtMoney(deal.royaltyEarned)}）` : ''}</span>
                  <span className="chip">已执行 {weeksDone} 周 · 开始于第 {deal.startedAbsWeek} 周</span>
                </div>
                <div className="row wrap" style={{ gap: 8, alignItems: 'center' }}>
                  <button className="btn small" onClick={() => doTerminate(deal)} title="提前解约：支付剩余保底分成部分的 20% 违约金，解除品类独家">📄 提前终止（违约金约 {fmtMoney(buyout)}）</button>
                  <span className="tiny muted">提前终止会写入历史成交，且立即释放该艺人 / 品类的独家限制。</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'history' && (
        <div className="card">
          <div className="card-title">📚 品牌代言历史成交 <span className="more">最近 {Math.min(30, history.length)} 笔 / 共 {history.length} 笔</span></div>
          {history.length === 0 ? <div className="empty">还没有已结束的品牌代言合约。合约到期、道德条款解约、艺人离队或主动买断后会记录在这里。</div> : (
            <table className="plain">
              <thead><tr><th>品牌 / 合约</th><th>艺人</th><th>类型</th><th>年限</th><th className="right">累计公司入账</th><th className="right">其中联名分成</th><th className="right">契合度</th><th>结束原因</th></tr></thead>
              <tbody>
                {history.slice(0, 30).map((h) => (
                  <tr key={h.id}>
                    <td><b>{h.brandName}</b><div className="tiny muted">{h.title}</div></td>
                    <td>{h.artistName}</td>
                    <td>{DEAL_TYPE_META[h.dealType].icon} {DEAL_TYPE_META[h.dealType].name}</td>
                    <td className="small">{h.startedYear}–{h.endedYear} · {h.weeks} 周</td>
                    <td className="right mono">{fmtMoney(h.totalPaid)}</td>
                    <td className="right mono">{h.royaltyEarned > 0 ? fmtMoney(h.royaltyEarned) : '—'}</td>
                    <td className="right mono">{h.fitScore}</td>
                    <td><span className={`chip ${END_REASON[h.endReason].cls}`}>{END_REASON[h.endReason].label}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === 'brands' && (
        <div className="card">
          <div className="card-title">🏷️ 品牌名录 · {s.date.year} 年可接洽的 {brands.length} 个品牌 <span className="more">共收录 {Object.keys(DEAL_TYPE_META).length} 种合约结构 · 年代解锁</span></div>
          <table className="plain">
            <thead><tr><th>品牌</th><th>档位</th><th>品类</th><th>门槛（已取消）</th><th className="right">年度大使基准保底（2020 美元 · 实际报价已下调 ×{ENDORSE_PAY_SCALE}）</th><th>偏好的流派</th><th>品牌定位</th></tr></thead>
            <tbody>
              {brands.map((b) => (
                <tr key={b.id}>
                  <td><b>{b.icon} {b.name}</b><div className="tiny muted">{b.fromYear} 年起</div></td>
                  <td><span className={`chip ${b.tier === 3 ? 'gold' : b.tier === 2 ? 'blue' : ''}`}>{TIER_LABEL[b.tier]}</span></td>
                  <td>{b.categoryName}<span className="chip" style={{ marginLeft: 4 }}>可联名</span></td>
                  <td className="small">无门槛 · 全部艺人可签（含新人）</td>
                  <td className="right mono">{fmtMoney(Math.round(b.baseAnnual * ENDORSE_PAY_SCALE))}</td>
                  <td className="tiny muted">{b.genres.join(' / ')}</td>
                  <td className="tiny muted">{b.desc}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="tiny muted" style={{ marginTop: 8 }}>
            实际邀约保底 = 品牌基准 × 契合度倍率（0.73–1.33）× 知名度倍率（0.55–1.45）× 粉丝基本盘倍率（最高 1.35）× 商务经纪加成（每星 +3%）× 随机浮动（0.88–1.14）× 当年 CPI。
            联名销售分成按联名产品动销 × 分成率（3%–7%）每周结算；所有金额乘以合约商务分成比例后归公司。
          </div>
        </div>
      )}
    </div>
  );
}

/* 小工具：供 UI 测试/外部展示使用的摘要（不参与模拟） */
export function endorsementOfferSummary(offer: EndorseOffer): string {
  return `${offer.brandName} · ${DEAL_TYPE_META[offer.dealType].name} · ${fmtNum(offer.guaranteedFee)}`;
}
