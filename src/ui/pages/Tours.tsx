/* 巡演与周边页：现实场馆巡演筹办/预测/进行中/历史 + 周边产品上架与销量 */
import React, { useMemo, useState } from 'react';
import { useStore, reportResult } from '../../store';
import type { Tour, TourParams, TourPricingMode, TourPurpose, TourTier, TourVocalMode } from '../../game/types';
import { TOUR_TIERS, PRODUCTION_LEVELS, tourTierAvailable, canCompanyTour, suggestedTicketPrice, forecastTour, defaultTourParams, prodLevelDef, VOCAL_MODES, VOCAL_MODE_LIST, TOUR_PURPOSES, tourSponsorsForYear, tourPurposeDef } from '../../game/tours';
import { ticketingFanFeeRate, ticketingSettlementRate, ticketingMerchCutRate, dynamicPricingUnlock, faceResaleUnlock, fanPresaleUnlock, ticketingAllInForced, DYNAMIC_CAPS, VERIFIED_FAN_FROM, ALL_IN_MANDATORY_FROM, DEFAULT_DYNAMIC_CAP } from '../../game/ticketing';
import { LIVESTREAM_DEAL_LIST, livestreamQuote } from '../../game/livestream';
import { getVenuePool } from '../../game/venues';
import { REGIONS, regionPopOf } from '../../game/global';
import { GENRE_MAP } from '../../game/genres';
import { startTourAction, cancelTourAction, startMerchAction, restockMerchAction, tourAdjustPriceAction, tourSetVocalModeAction, tourSignSponsorAction, tourRecordShowAction, createLiveAlbumFromTourAction, sellLivestreamAction } from '../../game/actions';
import { liveAlbumEligible, liveAlbumCost } from '../../game/livealbum';
import { MERCH_PRODUCTS, MERCH_MAP, canRunMerch, suggestedMerchPrice, suggestedMerchStock, merchUnitCost, merchShareFor } from '../../game/extras';
import { dollarScale } from '../../game/eras';
import { contractExitBlocker } from '../../game/contracts';
import { roleStaff } from '../../game/roles';
import { Avatar, Modal, Seg, Stars, Bar, fmtMoney, fmtNum, fmtFans, CoverArt } from '../components';
import { TourDvdButton } from '../WorkExtras';
import { FestivalsPanel } from '../FestivalsPanel';

type Tab = 'tours' | 'festivals' | 'merch';

export function ToursPage() {
  const { state } = useStore();
  const [tab, setTab] = useState<Tab>('tours');
  const [showCreate, setShowCreate] = useState(false);
  const [showMerch, setShowMerch] = useState(false);
  const [createArtist, setCreateArtist] = useState<string | undefined>(undefined);
  const [merchArtist, setMerchArtist] = useState<string | undefined>(undefined);
  if (!state) return null;
  const s = state;
  const active = s.tours.filter((t) => t.status === 'active' || t.status === 'rehearsal');
  const history = s.tours.filter((t) => t.status === 'completed' || t.status === 'cancelled').slice().reverse();
  const totalAttendance = history.reduce((t, x) => t + x.totalAttendance, 0);
  const totalProfit = history.reduce((t, x) => t + x.companyProfit, 0);

  return (
    <div>
      <div className="page-head">
        <div>
          <h2>🎫 巡演与周边</h2>
          <div className="sub">在现实场馆里开巡演（纽约 Madison Square Garden、伦敦 Wembley、东京巨蛋、首尔 KSPO Dome、墨西哥城 Estadio Azteca……），或上架周边产品把死忠变成现金流</div>
        </div>
        <div className="grow" />
        <div className="seg">
          <button className={tab === 'tours' ? 'on' : ''} onClick={() => setTab('tours')}>🎤 巡演</button>
          <button className={tab === 'festivals' ? 'on' : ''} onClick={() => setTab('festivals')}>🎪 音乐节</button>
          <button className={tab === 'merch' ? 'on' : ''} onClick={() => setTab('merch')}>🧢 周边商品</button>
        </div>
        {tab === 'tours' ? <button className="btn primary" onClick={() => { setCreateArtist(s.artists.find((a) => canCompanyTour(a))?.id); setShowCreate(true); }}>＋ 筹办新巡演</button> : tab === 'merch' ? <button className="btn primary" onClick={() => { setMerchArtist(s.artists[0]?.id); setShowMerch(true); }}>＋ 上架周边产品</button> : null}
      </div>

      {tab === 'tours' && (
        <>
          <div className="grid g4" style={{ marginBottom: 14 }}>
            <div className="kpi"><div className="k">进行中 / 已排定巡演</div><div className="v">{active.length} 轮</div><div className="s">排练或演出中</div></div>
            <div className="kpi"><div className="k">历史总观众</div><div className="v">{fmtNum(totalAttendance)}</div><div className="s">人次</div></div>
            <div className="kpi"><div className="k">公司巡演累计净利</div><div className="v">{fmtMoney(totalProfit)}</div><div className="s">按合约分成（全约/经纪约/卖身契由公司经营）</div></div>
            <div className="kpi"><div className="k">已收官巡演</div><div className="v">{history.filter((x) => x.status === 'completed').length} 轮</div><div className="s">历史平均评分 {history.length ? (history.reduce((t, x) => t + x.avgRating, 0) / history.length).toFixed(0) : '—'}</div></div>
          </div>

          {active.length === 0 && <div className="empty" style={{ marginBottom: 14 }}>目前没有正在进行的巡演。点击右上角「筹办新巡演」，先看看预测再决定场馆档次、舞美与票价吧！</div>}
          {active.map((t) => <ActiveTourCard key={t.id} tour={t} />)}

          <div className="card" style={{ marginTop: 14 }}>
            <div className="card-title">📜 巡演历史</div>
            {history.length === 0 && <div className="empty">还没有已完成的巡演。</div>}
            {history.slice(0, 12).map((t) => <TourHistoryItem key={t.id} tour={t} />)}
          </div>
          <div className="notice" style={{ marginTop: 12 }}>
            📀 <b>现场专辑 / 现场 DVD 怎么发行？</b>在「筹办新巡演」时可预先选好<b>录制场</b>（第 N 场 · 某个场馆）与影像档位；开演后也可在巡演实时操盘的「录制场次」里随时更改。该场真实表现（逐场评分 / 上座率 / 现场口碑 / 姿态）会同时决定 <b>现场专辑</b> 与 <b>现场 DVD</b> 的质量：① 录制场演完后，在巡演卡片点「🎤 用录制场制作现场专辑」，整理完成后到「制作企划」直接筹备发行（现场专辑<b>不打单、不走回归企划</b>）；② 巡演收官后，在下方巡演历史点「📀 衍生现场 DVD」，选择档位与附加内容制作，下周自动发行并进入各市场影像榜（VHS / DVD / 蓝光）。若巡演结束后才发现没选录制场，也可在巡演历史里补选录制场（从已演场次中挑一场），再衍生 DVD。
          </div>
          <div className="notice" style={{ marginTop: 8 }}>
            💡 <b>巡演规则</b>：5 种规格（俱乐部/剧院/体育馆/体育场/驻场）；舞美 1–10 档各有成本、票价溢价、现场评分与吸引力；可自定场次、票价、制作规格、嘉宾（none / 同厂牌新人 / 大牌）、排练周数与延迟开局。每周结算上座、票房、周边、评分、粉丝转化与状态，体力过低或严重状态会临时取消场次。仅<b>全约(360)</b>、<b>经纪约</b>与<b>卖身契</b>由公司经营巡演并按合约分成；唱片约/发行授权约的巡演由艺人自理，公司无经营权。可勾选海外地区：当地欢迎度与口味决定海外站加成，选中的地区会加入真实当地场馆（如日本武道馆、东京巨蛋、大阪京瓷巨蛋、首尔 KSPO Dome、伦敦 The O2、温布利球场等）；有当地合作/分公司更可进一步提升号召力。去日本巡演还会涨「卖气」。
          </div>
        </>
      )}

      {tab === 'festivals' && <FestivalsPanel />}

      {tab === 'merch' && <MerchView onOpenCreate={(aid) => { setMerchArtist(aid); setShowMerch(true); }} />}

      {showCreate && <TourCreateModal initialArtistId={createArtist} onClose={() => setShowCreate(false)} />}
      {showMerch && <MerchCreateModal initialArtistId={merchArtist} onClose={() => setShowMerch(false)} />}
    </div>
  );
}

/* ------------------------------- 巡演历史条目（可展开逐场详情） ------------------------------- */

function TourHistoryItem({ tour }: { tour: Tour }) {
  const [open, setOpen] = useState(false);
  const logs = tour.showLogs ?? [];
  return (
    <div className="list-row" style={{ alignItems: 'flex-start', flexDirection: 'column', gap: 6 }}>
      <div className="row" style={{ alignItems: 'flex-start', gap: 10, width: '100%' }}>
        <span style={{ fontSize: 18 }}>{tour.status === 'completed' ? '🏟️' : '🚫'}</span>
        <div className="grow">
          <div className="row wrap" style={{ gap: 6 }}><b>{tour.name}</b><span className="chip">{TOUR_TIERS[tour.tier].name}</span><span className="chip">{tour.createdYear} 年</span><span className={`chip ${tour.status === 'completed' ? 'green' : 'red'}`}>{tour.status === 'completed' ? '圆满收官' : '已取消'}</span>{tour.regions?.length > 0 && <span className="chip blue">{tour.regions.map((r) => REGIONS.find((x) => x.id === r)?.name ?? r).join('、')}</span>}</div>
          <div className="tiny muted">共 {tour.totalDates} 场（取消 {tour.cancelledShows} 场）· 观众 {fmtNum(tour.totalAttendance)} 人次 · 平均评分 {tour.avgRating.toFixed(0)} · 总票房 {fmtMoney(tour.totalGross)} · 公司净利 {fmtMoney(tour.companyProfit)} · 舞美 {prodLevelDef(tour.productionLevel).name}</div>
          {tour.venues && tour.venues.length > 0 && <div className="tiny muted">代表场馆：{Array.from(new Set(tour.venues)).slice(0, 5).join('、')}{new Set(tour.venues).size > 5 ? ' 等' : ''}</div>}
          {tour.ticketingVersion === 1 && (
            <div className="tiny muted" style={{ marginTop: 3 }}>
              🎫 票务：{tour.pricingMode === 'dynamic' ? `动态票价（均价 ×${(tour.avgDynamicMult ?? 1).toFixed(2)}，上限 ×${tour.dynamicCap ?? DEFAULT_DYNAMIC_CAP}）` : '固定票面价'}
              {tour.fanPresale ? ` · ${tour.createdYear >= VERIFIED_FAN_FROM ? 'Verified Fan 预售' : '粉丝预售'}` : ''}{tour.faceResale ? ' · 官方原价转售' : ''}{tour.allInPricing ? ' · 全包透明价' : ''}
              {' '}· 粉丝费用 {fmtMoney(tour.fanFeesTotal ?? 0)} · 平台/主办/场馆结算 {fmtMoney(tour.settlementFeesTotal ?? 0)} · 周边抽成 {fmtMoney(tour.merchCommissionTotal ?? 0)} · 黄牛漏损 {tour.totalAttendance > 0 ? (((tour.scalpLeakTickets ?? 0) / tour.totalAttendance) * 100).toFixed(1) : '0.0'}%（溢价 ×{(tour.scalpMarkupAvg ?? 1).toFixed(2)}）· 口碑代价 粉圈 −{(tour.backlashFandomLoss ?? 0).toFixed(1)} / 公众 −{(tour.backlashPublicLoss ?? 0).toFixed(1)}
            </div>
          )}
          <div className="row wrap" style={{ gap: 6, marginTop: 5, alignItems: 'center' }}>
            <span className="chip">实时口碑 {Math.round(tour.liveRep ?? 0)}</span>
            <span className="chip">{tourPurposeDef(tour.purpose).icon} {tourPurposeDef(tour.purpose).name}</span>
            {tour.ticketingVersion === 1 && tour.pricingMode === 'dynamic' && <span className="chip gold">📈 动态票价 ×{(tour.avgDynamicMult ?? 1).toFixed(2)}</span>}
            {tour.fanPresale && <span className="chip green">粉丝预售</span>}
            {tour.faceResale && <span className="chip green">官方原价转售</span>}
            {tour.allInPricing && <span className="chip blue">全包透明价</span>}
            {tour.recorded && <span className="chip gold">🎥 录制场：第 {(tour.recordedShowIndex ?? 0) + 1} 场 · {tour.venues?.[tour.recordedShowIndex ?? 0] ?? '—'}</span>}
            <button className="btn tiny" onClick={() => setOpen((v) => !v)}>{open ? '收起' : '查看'}每场详情（{logs.length} 场 · 上座率 / 评分 / 口碑 / 备注）</button>
            <TourLiveAlbumButton tour={tour} />
            <TourDvdButton tour={tour} />
            <TourLivestreamButtons tour={tour} />
          </div>
        </div>
      </div>
      {open && (
        <div style={{ width: '100%', maxHeight: 340, overflowY: 'auto', paddingLeft: 26 }}>
          <TourLogsDetail tour={tour} />
        </div>
      )}
    </div>
  );
}

/** r76：已收官+已录制场巡演 → 出售演唱会直播 / 影院演唱会电影（每轮限一次） */
function TourLivestreamButtons({ tour }: { tour: Tour }) {
  const { state, perform } = useStore();
  const s = state!;
  if (!tour.recorded) return null;
  if (tour.livestream) {
    const lv = tour.livestream;
    return <span className="chip green" title={`第 ${(tour.recordedShowIndex ?? 0) + 1} 场（评分 ${lv.showRating}）· 观看 ${fmtNum(lv.viewers)}${lv.tickets > 0 ? ` · 售票 ${fmtNum(lv.tickets)}` : ''} · 制作费 ${fmtMoney(lv.prodCost)} · 公司分成 ${fmtMoney(lv.companyRevenue)} · 净收益 ${fmtMoney(lv.profit)}`}>📡 {lv.icon} {lv.name} · 分成 {fmtMoney(lv.companyRevenue, false)} · 净利 {fmtMoney(lv.profit, false)}</span>;
  }
  if (tour.status !== 'completed') return null;
  const avail = LIVESTREAM_DEAL_LIST.map((d) => livestreamQuote(s, tour, d)).filter((q) => q.ok);
  if (avail.length === 0) return null;
  return (
    <>
      {avail.map((q) => (
        <button key={q.dealType} className="btn tiny" title={`${q.name}：${q.prodCost > 0 ? `制作费 ${fmtMoney(q.prodCost, false)}、` : '发行方承担制作/P&A、'}预估观看 ${fmtNum(q.viewers)}${q.tickets > 0 ? `、售票 ${fmtNum(q.tickets)} 张（$${q.ticketPrice.toFixed(2)}）` : ''}；公司分成 ${fmtMoney(q.companyRevenue, false)}、净收益 ${fmtMoney(q.profit, false)}；热度 +${q.buzzGain}、名气 +${q.fameGain}、粉圈 +${q.fandomDelta} / 公众 +${q.publicDelta}`}
          onClick={() => {
            const msg = `📡 出售「${q.name}」？（本轮巡演仅限一次；方案确定后不可更改）\n\n录制场第 ${(tour.recordedShowIndex ?? 0) + 1} 场（评分 ${q.showRating}）；预估观看 ${fmtNum(q.viewers)} 人${q.tickets > 0 ? `、售票 ${fmtNum(q.tickets)} 张 × $${q.ticketPrice.toFixed(2)}` : ''}。\n${q.prodCost > 0 ? `公司承担制作费 ${fmtMoney(q.prodCost, false)}、` : '发行方承担制作与 P&A、'}公司分成 ${fmtMoney(q.companyRevenue, false)}、净收益 ${fmtMoney(q.profit, false)}。\n热度 +${q.buzzGain}、名气 +${q.fameGain}、粉圈口碑 +${q.fandomDelta} / 公众口碑 +${q.publicDelta}。`;
            if (confirm(msg)) reportResult(perform((d) => sellLivestreamAction(d, tour.id, q.dealType)));
          }}>{q.icon} {q.short}：分成 {fmtMoney(q.companyRevenue, false)}{q.prodCost > 0 ? ` − 成本 ${fmtMoney(q.prodCost, false)}` : ''} · 净利 {fmtMoney(q.profit, false)}</button>
      ))}
    </>
  );
}

/** 每周 / 逐场记录明细（进行中与历史巡演共用：每场场馆、上座率、观众、现场评分、口碑变化、姿态、翻车事件） */
function TourLogsDetail({ tour }: { tour: Tour }) {
  const weekly = tour.weeklyLog ?? [];
  const logs = tour.showLogs ?? [];
  return (
    <>
      <div className="section-label" style={{ marginTop: 4 }}>📅 每周结算明细（{weekly.length} 周）</div>
      {weekly.length === 0 ? <div className="empty">暂无每周结算记录。</div> : (
        <table className="plain">
          <thead><tr><th>周</th><th>场馆</th><th className="right">场次</th><th className="right">观众</th><th className="right">上座率</th><th className="right">评分</th><th className="right">总票房</th><th className="right">票务</th><th className="right">公司净利</th></tr></thead>
          <tbody>
            {weekly.slice().reverse().map((w, i) => (
              <tr key={i}>
                <td>{w.year}·W{w.week}</td>
                <td className="small">{w.venues && w.venues.length ? w.venues.join(' / ') : '—'}</td>
                <td className="right mono">{w.dates}{w.cancelled ? `（取消${w.cancelled}）` : ''}</td>
                <td className="right mono">{fmtNum(w.attendance)}</td>
                <td className="right mono">{(w.capacityFill * 100).toFixed(0)}%</td>
                <td className="right mono">{w.avgRating}</td>
                <td className="right mono">{fmtMoney(w.gross)}</td>
                <td className="right small mono">
                  {w.avgPrice != null ? (
                    <span title={`粉丝全包价 ${fmtMoney(w.allInPrice ?? 0, false)}（含 ${Math.round(((w.fanFees ?? 0) / Math.max(1, (w.avgPrice ?? 1) * w.attendance)) * 100)}% 费用）；结算扣费 ${fmtMoney(w.settlementFee ?? 0)}；周边抽成 ${fmtMoney(w.merchCommission ?? 0)}`}>
                      {(w.dynamicMult ?? 1) > 1.001 ? `×${(w.dynamicMult ?? 1).toFixed(2)} ` : ''}{fmtMoney(w.avgPrice, false)}/{fmtMoney(w.allInPrice ?? w.avgPrice ?? 0, false)}
                      {(w.scalperRate ?? 0) > 0.004 ? ` · 黄${Math.round((w.scalperRate ?? 0) * 100)}%` : ''}
                    </span>
                  ) : '—'}
                </td>
                <td className="right mono" style={{ color: w.companyProfit >= 0 ? 'var(--good)' : 'var(--bad)' }}>{fmtMoney(w.companyProfit)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div className="section-label" style={{ marginTop: 10 }}>🎤 逐场记录（每场真实上座率 / 现场评分 / 口碑变化 / 姿态；被录制场次那一晚同时决定「现场专辑」与「现场 DVD」的质量）</div>
      {logs.length === 0 ? <div className="empty">尚未开演，暂无逐场记录。</div> : (
        <table className="plain">
          <thead><tr><th>场次</th><th>场馆</th><th className="right">上座率</th><th className="right">观众</th><th className="right">现场评分</th><th className="right">口碑变化</th><th>姿态</th><th>事件 / 备注</th></tr></thead>
          <tbody>
            {logs.slice().reverse().map((g) => (
              <tr key={g.dateIndex} style={tour.recorded && tour.recordedShowIndex === g.dateIndex ? { background: 'rgba(181,68,44,.08)' } : undefined}>
                <td className="mono">#{g.dateIndex + 1}{tour.recorded && tour.recordedShowIndex === g.dateIndex ? ' 🎥' : ''}</td>
                <td className="small">{g.venue ?? '—'}</td>
                <td className="right mono">{(g.capacityFill * 100).toFixed(0)}%</td>
                <td className="right mono">{fmtNum(g.attendance)}</td>
                <td className="right mono b">{g.rating}</td>
                <td className="right mono" style={{ color: (g.repDelta ?? 0) >= 0 ? 'var(--good)' : 'var(--bad)' }}>{(g.repDelta ?? 0) >= 0 ? '+' : ''}{g.repDelta ?? 0}</td>
                <td className="small">{VOCAL_MODES[g.vocalMode].icon} {VOCAL_MODES[g.vocalMode].name}</td>
                <td className="small">{g.incident ? <span style={{ color: 'var(--bad)' }}>⚠️ </span> : null}{g.note ?? (g.incident ? '翻车事件' : '—')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}

/* ------------------------------- 进行中的巡演卡片 ------------------------------- */

function ActiveTourCard({ tour }: { tour: Tour }) {
  const { state, perform } = useStore();
  const s = state!;
  const artist = s.artists.find((a) => a.id === tour.artistId);
  const def = TOUR_TIERS[tour.tier];
  const nextVenues = tour.venues?.slice(tour.datesDone, Math.min(tour.totalDates, tour.datesDone + (tour.showsPerWeek ?? def.showsPerWeek))) ?? [];
  const [open, setOpen] = useState(false);
  if (!artist) return null;
  const pctDone = tour.totalDates > 0 ? (tour.datesDone / tour.totalDates) * 100 : 0;
  return (
    <div className="card" style={{ marginBottom: 12 }}>
      <div className="row top wrap" style={{ gap: 12 }}>
        <Avatar look={artist.look} size={56} />
        <div className="grow">
          <div className="row wrap" style={{ gap: 6 }}>
            <span className="artist-name" style={{ fontSize: 18 }}>{tour.name}</span>
            <span className="chip red">{def.icon} {def.name}</span>
            <span className={`chip ${tour.status === 'rehearsal' ? 'gold' : 'green'}`}>{tour.status === 'rehearsal' ? (s.date.absWeek < tour.startAbsWeek ? `已预约 · ${tour.startAbsWeek - s.date.absWeek} 周后开始排练` : `排练中 · 剩 ${tour.rehearsalLeft} 周`) : '演出进行中'}</span>
            <span className="chip">{tour.regions?.length ? `美国 + ${tour.regions.map((r) => REGIONS.find((x) => x.id === r)?.name ?? r).join('、')}` : '美国本土'}</span>
            <span className="chip">舞美 {tour.productionLevel}/10 · {prodLevelDef(tour.productionLevel).name}</span>
            <span className="chip">{tourPurposeDef(tour.purpose).icon} {tourPurposeDef(tour.purpose).name}</span>
            {tour.ticketingVersion === 1 && <span className={`chip ${tour.pricingMode === 'dynamic' ? 'gold' : ''}`}>🎫 {tour.pricingMode === 'dynamic' ? `动态票价 ×${(tour.avgDynamicMult ?? 1).toFixed(2)}（上限 ×${tour.dynamicCap ?? DEFAULT_DYNAMIC_CAP}）` : '固定票面价'}</span>}
            {tour.fanPresale && <span className="chip green">{tour.createdYear >= VERIFIED_FAN_FROM ? 'Verified Fan 预售' : '粉丝预售'}</span>}
            {tour.faceResale && <span className="chip green">官方原价转售</span>}
            {tour.allInPricing && <span className="chip blue">全包透明价</span>}
            <span className={`chip ${tour.liveRep != null && tour.liveRep < 60 ? 'red' : tour.liveRep != null && tour.liveRep >= 75 ? 'green' : ''}`}>🎙️ 实时口碑 {tour.liveRep != null ? Math.round(tour.liveRep) : '—'}</span>
            <span className="chip">{VOCAL_MODES[tour.vocalMode ?? 'live'].icon} {VOCAL_MODES[tour.vocalMode ?? 'live'].name}</span>
            {tour.sponsor && <span className="chip gold">{tour.sponsor.icon} 赞助：{tour.sponsor.name}</span>}
            {tour.supportName && <span className="chip">暖场：{tour.supportName}</span>}
          </div>
          <div className="row wrap" style={{ gap: 6, marginTop: 4 }}>
            <span className="chip">🎫 票价 {fmtMoney(tour.ticketPrice, false)}（建议 {fmtMoney(tour.suggestedPrice, false)}）</span>
            <span className="chip">📅 {tour.datesDone} / {tour.totalDates} 场 · 第 {tour.weeksDone} / {tour.totalWeeks} 周</span>
            <span className="chip">👥 观众 {fmtNum(tour.totalAttendance)}</span>
            <span className="chip">⭐ 现场评分 {tour.avgRating > 0 ? tour.avgRating.toFixed(0) : '—'}</span>
            <span className="chip">票房 {fmtMoney(tour.totalGross)}</span>
            <span className={`chip ${tour.companyProfit >= 0 ? 'green' : 'red'}`}>公司净利 {fmtMoney(tour.companyProfit)}</span>
            {tour.cancelledShows > 0 && <span className="chip red">取消 {tour.cancelledShows} 场</span>}
          </div>
          {tour.ticketingVersion === 1 && (
            <div className="tiny muted" style={{ marginTop: 4 }}>
              🎫 票务台账：粉丝费用 {fmtMoney(tour.fanFeesTotal ?? 0)} · 平台/主办/场馆结算 {fmtMoney(tour.settlementFeesTotal ?? 0)} · 周边抽成 {fmtMoney(tour.merchCommissionTotal ?? 0)} · 黄牛漏损 {tour.totalAttendance > 0 ? (((tour.scalpLeakTickets ?? 0) / tour.totalAttendance) * 100).toFixed(1) : '0.0'}%（二级溢价 ×{(tour.scalpMarkupAvg ?? 1).toFixed(2)}）· 口碑代价 粉圈 −{(tour.backlashFandomLoss ?? 0).toFixed(1)} / 公众 −{(tour.backlashPublicLoss ?? 0).toFixed(1)}
            </div>
          )}
          <div style={{ marginTop: 8 }}><Bar value={pctDone} color="#b5442c" /><div className="tiny muted" style={{ marginTop: 2 }}>已完成 {tour.datesDone}/{tour.totalDates} 场（{pctDone.toFixed(0)}%）</div></div>
          {tour.status !== 'rehearsal' || s.date.absWeek >= tour.startAbsWeek ? (
            <div className="row wrap" style={{ gap: 6, marginTop: 8 }}>
              <span className="small muted">接下来场馆：</span>
              {nextVenues.length > 0 ? nextVenues.map((v, i) => <span key={i} className="chip gold">🏟️ {v}</span>) : <span className="chip">即将收官</span>}
            </div>
          ) : (
            <div className="row wrap" style={{ gap: 6, marginTop: 8 }}>
              <span className="small muted">已排定场馆（{tour.venues?.length ?? 0} 场）：</span>
              {(tour.venues ?? []).slice(0, 6).map((v, i) => <span key={i} className="chip gold">🏟️ {v}</span>)}{(tour.venues?.length ?? 0) > 6 && <span className="chip">…等 {tour.venues!.length} 场</span>}
            </div>
          )}
          <TourLiveControls tour={tour} />
          <div className="row wrap" style={{ gap: 6, marginTop: 8 }}><TourLiveAlbumButton tour={tour} /></div>
          <div className="row wrap" style={{ gap: 6, marginTop: 8 }}>
            <button className="btn tiny" onClick={() => setOpen((v) => !v)}>📜 {open ? '收起' : '查看'}每周 / 逐场记录（{tour.weeklyLog.length} 周 · {tour.showLogs?.length ?? 0} 场）</button>
            {tour.status !== 'completed' && <button className="btn tiny ghost" onClick={() => { if (confirm(`确定取消「${tour.name}」剩余演出吗？已售门票将退票并影响口碑。`)) reportResult(perform((d) => cancelTourAction(d, tour.id))); }}>取消剩余巡演</button>}
          </div>
        </div>
      </div>
      {open && (
        <div style={{ marginTop: 10, maxHeight: 340, overflowY: 'auto' }}>
          <TourLogsDetail tour={tour} />
        </div>
      )}
    </div>
  );
}

/* ------------------------------- 现场专辑：只能由巡演录制场制作 ------------------------------- */

function TourLiveAlbumButton({ tour }: { tour: Tour }) {
  const { state, perform } = useStore();
  const s = state!;
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  if (tour.liveAlbumProjectId) {
    const proj = s.projects.find((p) => p.id === tour.liveAlbumProjectId);
    return (
      <span className="row" style={{ gap: 4 }}>
        <span className="chip green">🎤 已制作现场专辑{proj ? `《${proj.title}》` : ''}</span>
        {proj && <button className="btn tiny" onClick={() => useStore.getState().setPage('studio')}>去筹备发行 →</button>}
      </span>
    );
  }
  if (!tour.recorded) return <span className="chip">未选录制场（无法制作现场专辑）</span>;
  const el = liveAlbumEligible(s, tour);
  if (!el.ok) return <span className="chip" title={el.reason}>{el.reason && el.reason.includes('还没演出') ? '⏳ 录制场演完后可制作现场专辑' : el.reason}</span>;
  const cost = liveAlbumCost(s, tour);
  if (!open) return <button className="btn tiny primary" onClick={() => setOpen(true)}>🎤 用录制场制作现场专辑</button>;
  return (
    <span className="row wrap" style={{ gap: 5, alignItems: 'center' }}>
      <input className="input small" style={{ width: 170, padding: '3px 7px' }} placeholder="现场专辑标题（可选）" value={title} maxLength={30} onChange={(e) => setTitle(e.target.value)} />
      <button className="btn tiny primary" disabled={s.label.cash < cost} onClick={() => {
        const res = perform((d) => createLiveAlbumFromTourAction(d, tour.id, { title: title.trim() || undefined }) as any);
        reportResult(res);
        if (res && res.ok !== false) setOpen(false);
      }}>确认制作（{fmtMoney(cost)}）</button>
      <button className="btn tiny ghost" onClick={() => setOpen(false)}>取消</button>
    </span>
  );
}

/* ------------------------------- 巡演 2.0 实时操盘（姿态 / 动态调价 / 赞助 / 录制场） ------------------------------- */

function TourLiveControls({ tour }: { tour: Tour }) {
  const { state, perform, toast } = useStore();
  const s = state!;
  const artist = s.artists.find((a) => a.id === tour.artistId);
  const [priceInput, setPriceInput] = useState<number>(tour.ticketPrice);
  const [showIdx, setShowIdx] = useState<number>(tour.recordedShowIndex ?? Math.min(tour.totalDates - 1, tour.datesDone));
  const [dvdTier, setDvdTier] = useState<number>(tour.dvdTier ?? 2);
  const [sponsorId, setSponsorId] = useState<string>('');
  const sponsors = tourSponsorsForYear(s.date.year);
  const live = tour.status === 'active' || tour.status === 'rehearsal';
  if (!live) return null;
  const vm = VOCAL_MODES[tour.vocalMode ?? 'live'];
  const act = (fn: (d: any) => any) => { reportResult(perform((d) => fn(d) as any)); };
  return (
    <div className="card flat" style={{ padding: '9px 11px', background: 'var(--card-2)', marginTop: 8 }}>
      <div className="tiny muted" style={{ marginBottom: 6 }}>🎛️ 巡演实时操盘（改动从下一场 / 下周结算起生效）</div>
      <div className="row wrap" style={{ gap: 6, alignItems: 'center' }}>
        <span className="small b">演出姿态</span>
        {VOCAL_MODE_LIST.map((m) => (
          <button key={m} className={`opt-btn ${(tour.vocalMode ?? 'live') === m ? 'sel' : ''}`} title={VOCAL_MODES[m].desc} onClick={() => { if ((tour.vocalMode ?? 'live') !== m) act((d) => tourSetVocalModeAction(d, tour.id, m)); }}>
            {VOCAL_MODES[m].icon} {VOCAL_MODES[m].name}
          </button>
        ))}
        <span className="tiny muted">{vm.desc}</span>
      </div>
      <div className="row wrap" style={{ gap: 6, alignItems: 'center', marginTop: 6 }}>
        <span className="small b">票价调整（基础票面价）</span>
        <div className="stepper"><button onClick={() => setPriceInput(Math.max(1, Math.round(priceInput * 0.92)))}>−</button><span>{fmtMoney(priceInput, false)}</span><button onClick={() => setPriceInput(Math.round(priceInput * 1.08))}>＋</button></div>
        <button className="btn tiny primary" disabled={priceInput === tour.ticketPrice} onClick={() => { const np = priceInput; act((d) => tourAdjustPriceAction(d, tour.id, np)); }}>确认调价</button>
        <span className="tiny muted">建议价 {fmtMoney(tour.suggestedPrice, false)} · 已调价 {(tour.ticketHistory?.length ?? 1) - 1} 次（静态涨价 &gt;15% 伤粉圈口碑；r73 动态票价由需求自动溢价，上限见巡演卡片）</span>
      </div>
      <div className="row wrap" style={{ gap: 6, alignItems: 'center', marginTop: 6 }}>
        <span className="small b">赞助商</span>
        {tour.sponsor ? (
          <span className="small">{tour.sponsor.icon} <b>{tour.sponsor.name}</b>：每场 {fmtMoney(tour.sponsor.perShow)} + 口碑≥{tour.sponsor.minRating} 奖励 {fmtMoney(tour.sponsor.bonusPerShow)}（实时口碑低于 {tour.sponsor.minRating - 12} 或假唱被抓将撤资/索赔）</span>
        ) : (
          <>
            <select className="input small" style={{ padding: '3px 6px', width: 'auto' }} value={sponsorId} onChange={(e) => setSponsorId(e.target.value)}>
              <option value="">选择赞助商…</option>
              {sponsors.map((sp) => <option key={sp.id} value={sp.id} disabled={!!artist && ((sp.id === 'lux' && artist.fame < 60) || (sp.id === 'auto' && artist.fame < 45))}>{sp.icon} {sp.name} · 预付 {fmtMoney(sp.upfront)} · 每场 {fmtMoney(sp.perShow)} · 口碑≥{sp.minRating}</option>)}
            </select>
            <button className="btn tiny primary" disabled={!sponsorId} onClick={() => { const id = sponsorId; act((d) => tourSignSponsorAction(d, tour.id, id)); }}>签约</button>
            <span className="tiny muted">{sponsors.find((x) => x.id === sponsorId)?.desc ?? '赞助商预付金立即到账，每场按口碑达标发奖励'}</span>
          </>
        )}
      </div>
      <div className="row wrap" style={{ gap: 6, alignItems: 'center', marginTop: 6 }}>
        <span className="small b">录制场次</span>
        <select className="input small" style={{ padding: '3px 6px', width: 'auto' }} value={showIdx} onChange={(e) => setShowIdx(Number(e.target.value))}>
          {Array.from({ length: tour.totalDates }, (_, i) => (
            <option key={i} value={i}>第 {i + 1} 场 · {tour.venues?.[i] ?? `城市 ${i + 1}`}{i < tour.datesDone ? '（已演）' : ''}</option>
          ))}
        </select>
        <select className="input small" style={{ padding: '3px 6px', width: 'auto' }} value={dvdTier} onChange={(e) => setDvdTier(Number(e.target.value))}>
          <option value={1}>影像档位 1 · 基础多机位</option>
          <option value={2}>影像档位 2 · 专业院线级</option>
          <option value={3}>影像档位 3 · 电影级大制作</option>
        </select>
        <button className="btn tiny" onClick={() => { act((d) => tourRecordShowAction(d, tour.id, showIdx, dvdTier)); }}>{tour.recorded ? '更改录制场' : '🎥 选定录制场'}</button>
        <span className="tiny muted">{tour.recorded ? `已选：第 ${(tour.recordedShowIndex ?? 0) + 1} 场 · ${tour.venues?.[tour.recordedShowIndex ?? 0] ?? ''} · 档位 ${tour.dvdTier ?? 2}${(tour.showLogs ?? []).some((g) => g.dateIndex === tour.recordedShowIndex) ? '（该场已演出：可立即点下方「🎤 用录制场制作现场专辑」；收官后还能在巡演历史里衍生现场 DVD）' : '（尚未演出，录制会保留该场现场记录）'}` : '选定一场作为录制场：那一晚的真实表现（评分/观众气氛/真唱或假唱/是否翻车）同时决定「现场专辑」与「现场 DVD」的质量'}</span>
      </div>
    </div>
  );
}

/* ------------------------------- 筹办巡演向导 ------------------------------- */

function defaultDatesForTier(t: TourTier): number {
  const d = TOUR_TIERS[t];
  return Math.round((d.minDates + d.maxDates) / 2);
}

/** 默认场馆排期：把总场次均匀分到该地区排名靠前的若干现实场馆（同场馆可多场，之后可逐个调整） */
function seedVenueCounts(regionId: string, tier: TourTier, totalDates: number): Record<string, number> {
  const pool = getVenuePool(regionId, tier);
  const counts: Record<string, number> = {};
  if (!pool.length || totalDates <= 0) return counts;
  const nVen = Math.min(pool.length, Math.max(1, Math.min(6, Math.ceil(totalDates / 2))));
  const base = Math.floor(totalDates / nVen), rem = totalDates % nVen;
  for (let i = 0; i < nVen; i++) counts[`${regionId}::${pool[i]}`] = base + (i < rem ? 1 : 0);
  return counts;
}

/** 把场馆计数整理为有序排期（美国 → 各海外地区；同一地区内按官方场馆列表顺序） */
function buildVenuePlanFromCounts(tier: TourTier, counts: Record<string, number>): { regionId: string; venue: string; shows: number }[] {
  const out: { regionId: string; venue: string; shows: number }[] = [];
  for (const rid of ['us', ...REGIONS.map((r) => r.id)]) {
    const seen = new Set<string>();
    for (const venue of getVenuePool(rid, tier)) {
      if (seen.has(venue)) continue;
      seen.add(venue);
      const n = counts[`${rid}::${venue}`] ?? 0;
      if (n > 0) out.push({ regionId: rid, venue, shows: Math.min(12, Math.round(n)) });
    }
  }
  return out;
}

function TourCreateModal({ initialArtistId, onClose }: { initialArtistId?: string; onClose: () => void }) {
  const s = useStore((st) => st.state)!;
  const { perform, toast } = useStore();
  const eligible = s.artists.filter((a) => canCompanyTour(a));
  const [artistId, setArtistId] = useState<string>(initialArtistId && eligible.some((a) => a.id === initialArtistId) ? initialArtistId : (eligible[0]?.id ?? s.artists[0]?.id ?? ''));
  const artist = s.artists.find((a) => a.id === artistId);
  const [tier, setTier] = useState<TourTier>('club');
  const [venueCounts, setVenueCounts] = useState<Record<string, number>>(() => seedVenueCounts('us', 'club', defaultDatesForTier('club')));
  const [regionTab, setRegionTab] = useState<string>('us');
  const [recordedShowIdx, setRecordedShowIdx] = useState<number | null>(null);
  const [dvdTier, setDvdTier] = useState<number>(2);
  const [ticketPrice, setTicketPrice] = useState(30);
  const [pricingMode, setPricingMode] = useState<TourPricingMode>('standard');
  const [dynamicCap, setDynamicCap] = useState<number>(DEFAULT_DYNAMIC_CAP);
  const [fanPresale, setFanPresale] = useState(false);
  const [faceResale, setFaceResale] = useState(false);
  const [allInPricing, setAllInPricing] = useState(false);
  const [productionLevel, setProductionLevel] = useState(4);
  const [supportAct, setSupportAct] = useState<'none' | 'label' | 'star'>('none');
  const [rehearsalWeeks, setRehearsalWeeks] = useState(1);
  const [startDelayWeeks, setStartDelayWeeks] = useState(0);
  const [name, setName] = useState('');
  const [purpose, setPurpose] = useState<TourPurpose>('era');
  const [vocalMode, setVocalMode] = useState<TourVocalMode>('live');
  const [showsPerWeek, setShowsPerWeek] = useState<number>(() => TOUR_TIERS[tier].showsPerWeek);
  const [sponsorId, setSponsorId] = useState<string>('');

  const def = TOUR_TIERS[tier];
  const scale = dollarScale(s.date.year);
  const avail = artist ? tourTierAvailable(tier, s.date.year, artist) : { ok: false, reason: '请选择艺人' };
  const liveStaff = roleStaff(s, 'live');
  const venuePlan = useMemo(() => buildVenuePlanFromCounts(tier, venueCounts), [tier, venueCounts]);
  const flatVenues = useMemo(() => venuePlan.flatMap((p) => Array.from({ length: p.shows }, () => p.venue)), [venuePlan]);
  const totalDates = flatVenues.length;
  const regions = useMemo(() => Array.from(new Set(venuePlan.filter((p) => p.regionId !== 'us').map((p) => p.regionId))), [venuePlan]);
  const scheduleOk = totalDates >= def.minDates && totalDates <= def.maxDates;
  const recIdx = recordedShowIdx != null && recordedShowIdx >= 0 && recordedShowIdx < flatVenues.length ? recordedShowIdx : undefined;
  // r73：票务策略可用性与归一化（与 forecastTour / createTour 同一套纯函数）
  const yearNow = s.date.year;
  const dynLock = dynamicPricingUnlock(yearNow);
  const faceLock = faceResaleUnlock(yearNow);
  const presaleLock = fanPresaleUnlock(artist);
  const allInForced = ticketingAllInForced(yearNow);
  const effPricingMode: TourPricingMode = pricingMode === 'dynamic' && dynLock.ok ? 'dynamic' : 'standard';
  const effFanPresale = fanPresale && presaleLock.ok;
  const effFaceResale = faceResale && faceLock.ok;
  const effAllIn = allInPricing || allInForced;
  const feeRateNow = ticketingFanFeeRate(yearNow);
  const settleRateNow = ticketingSettlementRate(yearNow);
  const merchCutNow = ticketingMerchCutRate(tier);

  const params: TourParams | null = useMemo(() => {
    if (!artist) return null;
    return {
      artistId: artist.id, tier, totalDates, ticketPrice, productionLevel, supportAct, rehearsalWeeks, startDelayWeeks, regions,
      venuePlan, name: name || undefined, purpose, vocalMode, showsPerWeek, sponsor: sponsorId ? ({ id: sponsorId } as any) : null,
      recordedShowIndex: recIdx, dvdTier: recIdx != null ? dvdTier : undefined,
      pricingMode: effPricingMode, dynamicCap, fanPresale: effFanPresale, faceResale: effFaceResale, allInPricing: effAllIn,
    };
  }, [artist?.id, tier, totalDates, ticketPrice, productionLevel, supportAct, rehearsalWeeks, startDelayWeeks, regions, venuePlan, name, purpose, vocalMode, showsPerWeek, sponsorId, recIdx, dvdTier, effPricingMode, dynamicCap, effFanPresale, effFaceResale, effAllIn]);
  const fc = useMemo(() => artist && params && scheduleOk ? forecastTour(s, artist, params) : null, [s, artist?.id, params, scheduleOk]);

  if (!artist) return <Modal title="筹办新巡演" onClose={onClose}><div className="empty">还没有可筹办巡演的艺人。请先签约艺人（唱片约/发行授权约艺人巡演由艺人自理，公司无经营权；全约/经纪约/卖身契可经营）。</div></Modal>;

  const pickTier = (t: TourTier) => {
    setTier(t);
    setVenueCounts(seedVenueCounts('us', t, defaultDatesForTier(t)));
    setRegionTab('us');
    setRecordedShowIdx(null);
    setTicketPrice(suggestedTicketPrice(t, s.date.year, artist, productionLevel));
  };
  const pickProd = (lv: number) => { setProductionLevel(lv); setTicketPrice(suggestedTicketPrice(tier, s.date.year, artist, lv)); };
  const pickArtist = (a: typeof artist) => {
    if (!a) return;
    setArtistId(a.id); setName(''); setTicketPrice(suggestedTicketPrice(tier, s.date.year, a, productionLevel));
  };
  const submit = () => {
    if (!params) return;
    if (!scheduleOk) { toast(`场馆排期共 ${totalDates} 场：需在 ${def.minDates}–${def.maxDates} 场之间`, 'bad'); return; }
    if (ticketPrice < 1) { toast('票价至少为 1 美元', 'bad'); return; }
    if (supportAct === 'label' && s.artists.filter((a) => a.id !== artist.id && a.contract.type !== 'management').length === 0) { toast('厂牌里没有其他可以暖场的艺人', 'bad'); return; }
    const res = perform((d) => startTourAction(d, params) as any);
    if (reportResult(res)) onClose();
  };
  const addShows = (rid: string, venue: string, delta: number) => {
    const key = `${rid}::${venue}`;
    setVenueCounts((prev) => {
      const cur = prev[key] ?? 0;
      if (delta > 0 && totalDates >= def.maxDates) { toast(`总场次已达 ${def.name} 上限 ${def.maxDates} 场`, 'bad'); return prev; }
      const next = Math.max(0, Math.min(12, cur + delta));
      if (next === cur) return prev;
      return { ...prev, [key]: next };
    });
    setRecordedShowIdx(null);
  };

  const regionTabs = ['us', ...REGIONS.map((r) => r.id)];
  const curRegionDef = REGIONS.find((r) => r.id === regionTab);

  return (
    <Modal title="🎫 筹办新巡演" sub="现实场馆逐个排期（同场馆可连开多场）· 自选录制场 · 舞美 10 档 · 实时预测" icon="🎫" size="wide" onClose={onClose}
      footer={<><div className="grow small muted">{!scheduleOk ? `场馆排期共 ${totalDates} 场：需在 ${def.minDates}–${def.maxDates} 场之间（在左侧场馆列表用 ＋/− 调整）` : fc?.ok ? `预测：平均上座 ${(fc.fillAvg * 100).toFixed(0)}% · 观众 ${fmtNum(fc.attendance)} · 总票房 ${fmtMoney(fc.gross)} · 公司收入 ${fmtMoney(fc.companyRevenue)} · 成本 ${fmtMoney(fc.costs)} · 公司净利 ${fmtMoney(fc.companyProfit)}` : (fc?.error ?? avail.reason ?? '')}</div><button className="btn ghost" onClick={onClose}>取消</button><button className="btn primary big" disabled={!fc?.ok || !scheduleOk} onClick={submit}>🎤 正式启动巡演</button></>}>
      <div className="grid" style={{ gridTemplateColumns: '1.1fr .9fr', gap: 16 }}>
        <div className="col">
          <div className="field">
            <label>选择艺人（仅全约(360) / 经纪约 / 卖身契由公司经营巡演，并享有合约分成）</label>
            <div className="row wrap" style={{ gap: 6 }}>
              {s.artists.map((a) => {
                const ok = canCompanyTour(a);
                return <button key={a.id} className={`pick-card ${artistId === a.id ? 'sel' : ''} ${ok ? '' : 'disabled'}`} style={{ padding: '5px 9px' }} disabled={!ok} title={ok ? '' : '该艺人签的是唱片约/发行授权约，巡演由艺人自理'} onClick={() => pickArtist(a)}>
                  <div className="row" style={{ gap: 6 }}><Avatar look={a.look} size={26} /><div><div className="pick-title" style={{ fontSize: 12 }}>{a.name}</div><div className="tiny muted">知名度 {Math.round(a.fame)} · 舞台 {Math.round(a.stats.stage)}{a.tourId ? ' · 已在巡演' : ''}</div></div></div>
                </button>;
              })}
            </div>
            {!canCompanyTour(artist) && <div className="notice warn small">该艺人签的是唱片约/发行授权约，巡演由艺人自理，公司没有巡演经营权与分成。</div>}
            {eligible.length === 0 && <div className="tiny muted">目前没有可经营的艺人：唱片约/发行授权约的巡演由艺人自己办。签全约(360)、经纪约或卖身契后可由公司筹办。</div>}
          </div>

          <div>
            <div className="section-label">巡演规格</div>
            <div className="grid g5" style={{ gap: 6 }}>
              {(Object.keys(TOUR_TIERS) as TourTier[]).map((t) => {
                const d = TOUR_TIERS[t]; const av = tourTierAvailable(t, s.date.year, artist);
                return (
                  <button key={t} className={`pick-card ${tier === t ? 'sel' : ''} ${av.ok ? '' : 'disabled'}`} style={{ padding: '7px 8px' }} title={av.reason ?? d.desc} disabled={!av.ok && tier !== t} onClick={() => pickTier(t)}>
                    <div className="pick-title" style={{ fontSize: 12 }}>{d.icon} {d.name}</div>
                    <div className="pick-desc" style={{ fontSize: 10.5 }}>{d.capacity.toLocaleString()} 人场 · {d.minDates}–{d.maxDates} 场<br />名气≥{d.minFame}{d.from > 1950 ? ` · ${d.from} 年起` : ''}</div>
                  </button>
                );
              })}
            </div>
            <div className="tiny muted" style={{ marginTop: 4 }}>{def.desc}</div>
          </div>

          <div>
            <div className="section-label">🏟️ 场馆与场次排期 <span className="tiny muted" style={{ fontWeight: 400, textTransform: 'none', letterSpacing: 0 }}>· 每个地区有独立现实场馆；同一个场馆可以安排多场（连开 / 驻场），不再只能选一次</span></div>
            <div className="row wrap" style={{ gap: 5, marginBottom: 6 }}>
              {regionTabs.map((rid) => {
                const rdef = REGIONS.find((x) => x.id === rid);
                const inCount = venuePlan.filter((p) => p.regionId === rid).reduce((t, p) => t + p.shows, 0);
                const pop = rid !== 'us' && artist ? Math.round(regionPopOf(artist, rid)) : null;
                return (
                  <button key={rid} className={`opt-btn ${regionTab === rid ? 'sel' : ''}`} onClick={() => setRegionTab(rid)} title={rid === 'us' ? '美国本土场馆（始终包含）' : `${rdef?.name ?? rid}当地现实场馆：只要排了场次就自动计入海外站`}>
                    {rid === 'us' ? '🇺🇸 美国' : `${rdef?.flag} ${rdef?.name}`} {inCount > 0 && <span className="chip gold" style={{ fontSize: 10, padding: '0 5px', marginLeft: 3 }}>{inCount} 场</span>}{!rid.startsWith('us') && pop != null && <span style={{ opacity: .65, fontSize: 10, marginLeft: 3 }}>欢迎度 {pop}</span>}
                  </button>
                );
              })}
            </div>
            {(() => {
              const pool = getVenuePool(regionTab, tier);
              const inCount = venuePlan.filter((p) => p.regionId === regionTab).reduce((t, p) => t + p.shows, 0);
              return (
                <div className="card flat" style={{ padding: '8px 10px', background: 'var(--card-2)' }}>
                  <div className="row wrap between" style={{ gap: 6, marginBottom: 6 }}>
                    <span className="small"><b>{regionTab === 'us' ? '🇺🇸 美国本土' : `${curRegionDef?.flag} ${curRegionDef?.name}`}</b> · {def.name}场馆 · 已排 {inCount} 场</span>
                    <span className="row wrap" style={{ gap: 5 }}>
                      <span className={`chip ${scheduleOk ? 'green' : 'red'}`}>总场次 {totalDates} / {def.minDates}–{def.maxDates}</span>
                      <button className="btn tiny" onClick={() => { setVenueCounts(seedVenueCounts('us', tier, defaultDatesForTier(tier))); setRegionTab('us'); setRecordedShowIdx(null); }}>自动排期（美国）</button>
                      <button className="btn tiny ghost" onClick={() => { setVenueCounts({}); setRecordedShowIdx(null); }}>清空</button>
                    </span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 5, maxHeight: 236, overflowY: 'auto', paddingRight: 4 }}>
                    {pool.map((venue) => {
                      const n = venueCounts[`${regionTab}::${venue}`] ?? 0;
                      return (
                        <div key={venue} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 7px', borderRadius: 8, border: `1px solid ${n > 0 ? 'var(--accent)' : 'var(--line)'}`, background: n > 0 ? 'var(--card)' : 'transparent' }}>
                          <span className="tiny grow" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={venue}>{n > 0 ? '🏟️ ' : ''}{venue}</span>
                          <div className="stepper" style={{ flex: 'none' }}>
                            <button type="button" onClick={() => addShows(regionTab, venue, -1)} disabled={n <= 0}>−</button>
                            <span style={{ minWidth: 28 }}>{n} 场</span>
                            <button type="button" onClick={() => addShows(regionTab, venue, 1)} disabled={totalDates >= def.maxDates || n >= 12}>＋</button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="tiny muted" style={{ marginTop: 5 }}>
                    该地区共 {pool.length} 个{def.name}现实场馆；点「＋/−」为每个场馆安排任意场次（单场馆最多 12 场，可多次连开）。海外地区只要排了 ≥1 场就自动加入巡演地区：按当地欢迎度与口味加成票房，制作与差旅成本 +22%/地区。
                  </div>
                </div>
              );
            })()}
          </div>

          <div>
            <div className="section-label">🎥 现场录像 / 录制场 <span className="tiny muted" style={{ fontWeight: 400, textTransform: 'none', letterSpacing: 0 }}>· 选择哪一场作为现场专辑与现场 DVD 的录制场（可留空，开演后也能改）</span></div>
            <div className="row wrap" style={{ gap: 6, alignItems: 'center' }}>
              <select className="input small" style={{ padding: '5px 8px', width: 'auto', maxWidth: 380 }} value={recIdx == null ? '' : String(recIdx)} onChange={(e) => setRecordedShowIdx(e.target.value === '' ? null : Number(e.target.value))}>
                <option value="">不预定录制场（仅做普通巡演，之后仍可补选）</option>
                {flatVenues.map((v, i) => <option key={i} value={i}>第 {i + 1} 场 · {v}</option>)}
              </select>
              <select className="input small" style={{ padding: '5px 8px', width: 'auto' }} value={dvdTier} disabled={recIdx == null} onChange={(e) => setDvdTier(Number(e.target.value))}>
                <option value={1}>影像档位 1 · 基础多机位</option>
                <option value={2}>影像档位 2 · 专业院线级</option>
                <option value={3}>影像档位 3 · 电影级大制作</option>
              </select>
              <span className={`chip ${recIdx == null ? '' : 'gold'}`}>{recIdx == null ? '未选录制场' : `🎥 第 ${recIdx + 1} 场 · ${flatVenues[recIdx]}`}</span>
            </div>
            <div className="tiny muted" style={{ marginTop: 4 }}>选定录制场后，该场真实表现（逐场评分 / 上座率 / 现场口碑 / 真唱或假唱 / 是否翻车）同时决定「现场专辑」与「现场 DVD」的质量；改场馆排期会清空已选录制场，请排好场次后再选。</div>
          </div>

          <div className="grid g3" style={{ gap: 10 }}>
            <div className="field"><label>自定票价（建议价 {fmtMoney(fc?.suggestedPrice ?? ticketPrice, false)}）</label>
              <div className="stepper"><button onClick={() => setTicketPrice(Math.max(1, Math.round(ticketPrice * 0.92)))}>−</button><span>{fmtMoney(ticketPrice, false)}</span><button onClick={() => setTicketPrice(Math.round(ticketPrice * 1.08))}>＋</button></div>
              <div className="tiny muted">票价高于建议价 45% 会掉粉圈口碑；远低于建议价更容易售罄、死忠转化更好但赚得少。</div>
            </div>
            <div className="field"><label>排练周数（0–3 周）</label>
              <div className="stepper"><button onClick={() => setRehearsalWeeks(Math.max(0, rehearsalWeeks - 1))}>−</button><span>{rehearsalWeeks} 周</span><button onClick={() => setRehearsalWeeks(Math.min(3, rehearsalWeeks + 1))}>＋</button></div>
              <div className="tiny muted">排练每周花制作费 18%，提升现场评分与上座；0 周则立即开跑。</div>
            </div>
            <div className="field"><label>延迟开局（预约）</label>
              <div className="stepper"><button onClick={() => setStartDelayWeeks(Math.max(0, startDelayWeeks - 1))}>−</button><span>{startDelayWeeks} 周后</span><button onClick={() => setStartDelayWeeks(Math.min(26, startDelayWeeks + 1))}>＋</button></div>
              <div className="tiny muted">预计约 {Math.ceil(Math.max(1, totalDates) / showsPerWeek)} 周演出 · 每周 {showsPerWeek} 场。</div>
            </div>
            <div className="field"><label>巡演密度（每周演出场次）</label>
              <div className="row wrap" style={{ gap: 6 }}>
                {[1, 2, 3, 4].map((n) => (
                  <button key={n} className={`btn small ${showsPerWeek === n ? 'primary' : ''}`} onClick={() => setShowsPerWeek(n)}>{n} 场/周</button>
                ))}
              </div>
              <div className="tiny muted">预计约 {Math.ceil(Math.max(1, totalDates) / showsPerWeek)} 周演出；密集巡演（3–4 场/周）更耗体力与嗓音、更易触发取消场次，轻松档（1 场/周）更保嗓但战线更长；可结合半开麦 / 预录保嗓。</div>
            </div>
          </div>
          <div className="grid g3" style={{ gap: 10 }}>
            <div className="field"><label>嘉宾</label>
              <Seg options={[{ value: 'none', label: '无' }, { value: 'label', label: '同厂牌新人' }, { value: 'star', label: '大牌（更贵）' }]} value={supportAct} onChange={(v) => setSupportAct(v as any)} />
            </div>
            <div className="field" style={{ gridColumn: 'span 2' }}><label>巡演名称（可选）</label>
              <input className="input" value={name} maxLength={30} placeholder={`${artist.name} ${s.date.year} ${tier === 'residency' ? '驻场秀' : '巡演'}`} onChange={(e) => setName(e.target.value)} />
            </div>
          </div>

          <div>
            <div className="section-label">舞美制作规格（1–10 档）</div>
            <div className="row wrap" style={{ gap: 5 }}>
              {PRODUCTION_LEVELS.map((p) => (
                <button key={p.level} className={`opt-btn ${productionLevel === p.level ? 'sel' : ''}`} style={{ padding: '3px 8px', fontSize: 11.5 }} title={p.desc} onClick={() => pickProd(p.level)}>{p.level} {p.name}</button>
              ))}
            </div>
            <div className="notice small" style={{ marginTop: 6 }}>
              <b>{prodLevelDef(productionLevel).level} 档 · {prodLevelDef(productionLevel).name}</b>：{prodLevelDef(productionLevel).desc} 成本 ×{prodLevelDef(productionLevel).costMult} · 票价溢价 ×{prodLevelDef(productionLevel).priceMult} · 评分 {prodLevelDef(productionLevel).ratingBonus >= 0 ? '+' : ''}{prodLevelDef(productionLevel).ratingBonus} · 吸引力 ×{prodLevelDef(productionLevel).demandMult} · 话题 +{prodLevelDef(productionLevel).buzzBonus}
            </div>
          </div>

          <div>
            <div className="section-label">🎫 票务策略（r73 写实：动态票价 / 粉丝预售 / 官方原价转售 / 全包透明价）</div>
            <div className="row wrap" style={{ gap: 6, alignItems: 'center' }}>
              <span className="small muted">定价：</span>
              <button className={`opt-btn ${effPricingMode === 'standard' ? 'sel' : ''}`} onClick={() => setPricingMode('standard')}>固定票面价</button>
              <button className={`opt-btn ${effPricingMode === 'dynamic' ? 'sel' : ''}`} disabled={!dynLock.ok} title={dynLock.ok ? '需求热度超过 78% 上座潜力时自动溢价（上限倍数可选）；会招致“官方黄牛”口碑反噬，全包透明价可减轻' : dynLock.reason} onClick={() => setPricingMode('dynamic')}>📈 动态票价（2012+）</button>
              {effPricingMode === 'dynamic' && (<>
                <span className="small muted" style={{ marginLeft: 4 }}>上限：</span>
                {DYNAMIC_CAPS.map((cap) => (
                  <button key={cap} className={`opt-btn ${dynamicCap === cap ? 'sel' : ''}`} title={`动态票价最高 ×${cap}（2022 Springsteen / 2024 Oasis 约 ×2.5–数倍）`} onClick={() => setDynamicCap(cap)}>×{cap}</button>
                ))}
              </>)}
            </div>
            <div className="row wrap" style={{ gap: 6, marginTop: 6 }}>
              <button className={`opt-btn ${effFanPresale ? 'sel' : ''}`} disabled={!presaleLock.ok} title={presaleLock.ok ? `提前向死忠/注册粉丝开票（${yearNow >= VERIFIED_FAN_FROM ? '2017+ 为 Verified Fan 实名防黄牛' : '粉丝俱乐部预售'}）：上座 +${yearNow >= VERIFIED_FAN_FROM ? '3.5' : '2.5'}%、黄牛漏损大幅下降、粉丝好感更高` : presaleLock.reason} onClick={() => setFanPresale((v) => !v)}>{yearNow >= VERIFIED_FAN_FROM ? '🛡️ Verified Fan 实名预售' : '🎟️ 粉丝预售'}</button>
              <button className={`opt-btn ${effFaceResale ? 'sel' : ''}`} disabled={!faceLock.ok} title={faceLock.ok ? '官方 Face Value Exchange：只能按原价在官方平台转票，回流票再售给粉丝——压缩黄牛套利、上座 +2%、口碑更好' : faceLock.reason} onClick={() => setFaceResale((v) => !v)}>🔁 官方原价转售（2019+）</button>
              <button className={`opt-btn ${effAllIn ? 'sel' : ''}`} disabled={allInForced} title={allInForced ? '2025-05-12 起美国 FTC 垃圾费用规则强制：现场演出票必须前置展示含全部费用的全包总价（已自动启用）' : '下单即显示票面 + 服务费/设施费/手续费总价，避免结账时“被刺”；2025-05-12 起美国 FTC 强制全包'} onClick={() => setAllInPricing((v) => !v)}>🏷️ 全包透明价{allInForced ? '（强制）' : ''}</button>
            </div>
            <div className="notice small" style={{ marginTop: 6, lineHeight: 1.55 }}>
              <b>{yearNow} 年结算规则：</b>粉丝另付服务费/设施费/手续费约 <b>{Math.round(feeRateNow * 100)}%</b>（不进艺人分成）；平台/支付/主办/场馆从票面票房扣费约 <b>{Math.round(settleRateNow * 100)}%</b>，{def.icon} {def.name}场馆周边抽成约 <b>{Math.round(merchCutNow * 100)}%</b>——公司分成基数改为「票面+周边净结算」。
              {effPricingMode === 'dynamic' ? ` 动态票价（上限 ×${dynamicCap}）会在热门场次自动溢价，可能被粉丝骂“官方黄牛”，全包透明价可减轻反噬。` : ' 固定票面价不随需求临时涨价。'}
              {!effFanPresale && !effFaceResale ? ' 未设粉丝预售/官方原价转售时，热门场次的票源可能被黄牛与抢票机器人截走。' : ''}
              {allInForced ? ' 2025-05-12 起美国 FTC 垃圾费用规则生效，全包透明价已强制启用。' : ''}
              {!dynLock.ok && yearNow < 2012 ? ` 动态票价${dynLock.reason}。` : ''}
            </div>
          </div>

          <div>
            <div className="section-label">巡演性质：Era 巡演 / 独立巡演 / 隐退 Farewell 巡演</div>
            <div className="row wrap" style={{ gap: 6 }}>
              {TOUR_PURPOSES.map((pp) => {
                const lockReason = pp.id !== 'farewell' ? ''
                  : !(artist.age >= 42 || artist.fame >= 55) ? '隐退巡演需要年满 42 岁或知名度 ≥ 55'
                    : (() => { const eb = contractExitBlocker(artist, s.date.absWeek); return eb ? `隐退巡演收官即隐退，但${eb}` : ''; })();
                return <button key={pp.id} className={`opt-btn ${purpose === pp.id ? 'sel' : ''}`} disabled={!!lockReason} title={lockReason || pp.desc} onClick={() => setPurpose(pp.id)}>{pp.icon} {pp.name}</button>;
              })}
            </div>
            <div className="tiny muted" style={{ marginTop: 5 }}>{TOUR_PURPOSES.find((x) => x.id === purpose)?.desc}</div>
          </div>

          <div>
            <div className="section-label">演出姿态：全开麦真唱 / 半开麦 / 假唱 / 划水（省体力，但大概率损口碑、小概率翻车上新闻）</div>
            <div className="row wrap" style={{ gap: 6 }}>
              {VOCAL_MODE_LIST.map((m) => (
                <button key={m} className={`opt-btn ${vocalMode === m ? 'sel' : ''}`} title={VOCAL_MODES[m].desc} onClick={() => setVocalMode(m)}>{VOCAL_MODES[m].icon} {VOCAL_MODES[m].name} <span style={{ opacity: .7, fontSize: 10 }}>体力×{VOCAL_MODES[m].energyMult} · 评分{VOCAL_MODES[m].ratingMod >= 0 ? '+' : ''}{VOCAL_MODES[m].ratingMod}</span></button>
              ))}
            </div>
            <div className="tiny muted" style={{ marginTop: 5 }}>{VOCAL_MODES[vocalMode].desc}（开演后也可以随时在巡演卡片上更改）</div>
          </div>

          <div>
            <div className="section-label">巡演赞助商（预付金立即到账；每场固定赞助 + 口碑达标奖励；假唱被抓或口碑崩盘会被撤资索赔）</div>
            <div className="row wrap" style={{ gap: 6 }}>
              <button className={`opt-btn ${sponsorId === '' ? 'sel' : ''}`} onClick={() => setSponsorId('')}>不接赞助</button>
              {tourSponsorsForYear(s.date.year).map((sp) => {
                const lock = (sp.id === 'lux' && artist.fame < 60) || (sp.id === 'auto' && artist.fame < 45);
                return <button key={sp.id} className={`opt-btn ${sponsorId === sp.id ? 'sel' : ''}`} disabled={lock} title={lock ? `需要知名度 ≥ ${sp.id === 'lux' ? 60 : 45}` : sp.desc} onClick={() => setSponsorId(sp.id)}>{sp.icon} {sp.name} <span style={{ opacity: .7, fontSize: 10 }}>预付 {fmtMoney(sp.upfront)} · 每场 {fmtMoney(sp.perShow)}</span></button>;
              })}
            </div>
            <div className="tiny muted" style={{ marginTop: 5 }}>{sponsorId ? tourSponsorsForYear(s.date.year).find((x) => x.id === sponsorId)?.desc : '不接赞助则无预付金与每场赞助收入。'}</div>
          </div>
        </div>

        <div className="col">
          <div className="card flat" style={{ padding: 12 }}>
            <div className="card-title" style={{ fontSize: 15 }}>🔮 巡演预测</div>
            {!fc?.ok ? <div className="empty">{!scheduleOk ? `场馆排期 ${totalDates} 场：请把总场次调整到 ${def.minDates}–${def.maxDates} 场之间。` : (fc?.error ?? avail.reason ?? '请先选择艺人')}</div> : (
              <>
                <div className="grid g2" style={{ gap: 8 }}>
                  <div className="kpi"><div className="k">平均上座率</div><div className="v" style={{ color: fc.fillAvg < 0.45 ? 'var(--bad)' : fc.fillAvg > 0.9 ? 'var(--good)' : undefined }}>{(fc.fillAvg * 100).toFixed(0)}%</div><div className="s">场馆容量 {fmtNum(fc.capacity)} 人次</div></div>
                  <div className="kpi"><div className="k">预计观众</div><div className="v">{fmtNum(fc.attendance)}</div><div className="s">{fc.dates} 场 · 约 {fc.weeksTotal} 周</div></div>
                  <div className="kpi"><div className="k">总票房（含周边，未扣费用）</div><div className="v">{fmtMoney(fc.gross)}</div><div className="s">可分成净额 {fmtMoney(fc.ticketingNet ?? fc.gross)} × 公司分成 {(fc.bookingShare * 100).toFixed(0)}% → {fmtMoney(fc.companyRevenue)}</div></div>
                  <div className="kpi"><div className="k">公司净利（分成 − 成本）</div><div className="v" style={{ color: fc.companyProfit >= 0 ? 'var(--good)' : 'var(--bad)' }}>{fmtMoney(fc.companyProfit)}</div><div className="s">公司承担成本 {fmtMoney(fc.costs)}（约 30% 制作 + 排练 + 海外站差旅）</div></div>
                  <div className="kpi"><div className="k">预计现场评分</div><div className="v">{fc.avgRating} <Stars n={fc.avgRating / 20} size={11} /></div><div className="s">影响口碑、粉丝转化与后续上座</div></div>
                  <div className="kpi"><div className="k">死忠转化预估</div><div className="v">+{fc.diehardGainPct.toFixed(0)}%</div><div className="s">俱乐部/剧院转化最高</div></div>
                </div>
                <div className="notice small" style={{ marginTop: 8, lineHeight: 1.55 }}>
                  🎫 <b>票务结算预测：</b>票面均价 {fmtMoney(fc.avgTicketPrice ?? 0, false)}
                  {(fc.avgDynamicMult ?? 1) > 1.001 ? `（动态 ×${(fc.avgDynamicMult ?? 1).toFixed(2)}，上限 ×${fc.dynamicCap ?? DEFAULT_DYNAMIC_CAP}）` : '（固定票面价）'}
                  {' '}→ 粉丝全包均价 {fmtMoney(fc.avgFanPrice ?? 0, false)}（费用率 {Math.round((fc.fanFeeRate ?? 0) * 100)}%）· 粉丝费用合计 {fmtMoney(fc.fanFees ?? 0)} · 平台/主办/场馆结算扣费 {fmtMoney(fc.settlementFees ?? 0)} + 周边抽成 {fmtMoney(fc.merchCommission ?? 0)} → 可分成净额 {fmtMoney(fc.ticketingNet ?? 0)}。
                  {(fc.scalpLeakPct ?? 0) > 0.05 ? ` 黄牛漏损约 ${(fc.scalpLeakPct ?? 0).toFixed(1)}%（泄露票源均价 ×${(fc.scalperMarkup ?? 1).toFixed(2)}）。` : ' 黄牛漏损极低。'}
                  {((fc.backlashFandom ?? 0) > 0.05 || (fc.backlashPublic ?? 0) > 0.05) ? ` 预计票务口碑代价：粉圈 −${(fc.backlashFandom ?? 0).toFixed(1)} / 公众 −${(fc.backlashPublic ?? 0).toFixed(1)}。` : ''}
                </div>
                {liveStaff ? <div className="notice small" style={{ marginTop: 8 }}>🎫 巡演与周边总监 {liveStaff.name}（★{liveStaff.skill}）在岗：预计上座 +{liveStaff.skill * 2}%、巡演周边销量 +{liveStaff.skill * 4}%（已计入预测）。</div> : <div className="tiny muted" style={{ marginTop: 8 }}>🎫 尚未雇佣「巡演与周边总监」：当前由老板亲自筹办，无上座/周边加成；雇佣后可让 TA 自动排巡演并加成票房。</div>}
                {fc.warnings.length > 0 && <div className="col" style={{ gap: 4, marginTop: 8 }}>{fc.warnings.map((w, i) => <div key={i} className="notice warn small" style={{ padding: '5px 8px' }}>{w}</div>)}</div>}
              </>
            )}
          </div>
          <div className="card flat" style={{ padding: 12 }}>
            <div className="card-title" style={{ fontSize: 14 }}>🏟️ 已排定场馆与场次 <span className="tiny muted">共 {totalDates} 场 · 每周 {def.showsPerWeek} 场</span></div>
            {venuePlan.length === 0 ? <div className="tiny muted">还没有安排场馆：在左侧选择地区并为场馆点「＋」安排场次，或点「自动排期（美国）」。</div> : (
              <div className="col" style={{ gap: 6, maxHeight: 238, overflowY: 'auto' }}>
                {regionTabs.map((rid) => {
                  const rows = venuePlan.filter((p) => p.regionId === rid);
                  if (!rows.length) return null;
                  const rdef = REGIONS.find((x) => x.id === rid);
                  let running = 0;
                  const before = venuePlan.filter((p) => regionTabs.indexOf(p.regionId) < regionTabs.indexOf(rid)).reduce((t, p) => t + p.shows, 0);
                  return (
                    <div key={rid}>
                      <div className="tiny b">{rid === 'us' ? '🇺🇸 美国本土' : `${rdef?.flag} ${rdef?.name}`} · {rows.reduce((t, p) => t + p.shows, 0)} 场</div>
                      {rows.map((p) => {
                        const start = before + running + 1;
                        running += p.shows;
                        return (
                          <div key={p.venue} className="tiny muted" style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={p.venue}>🏟️ {p.venue}{recIdx != null && recIdx >= start - 1 && recIdx < start - 1 + p.shows ? ' 🎥' : ''}</span>
                            <span className="mono" style={{ flex: 'none' }}>{p.shows} 场{p.shows > 1 ? `（第 ${start}–${start + p.shows - 1} 场）` : `（第 ${start} 场）`}</span>
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            )}
            <div className="tiny muted" style={{ marginTop: 6 }}>场馆按规格与地区现实收录：从俱乐部（The Troubadour / The 100 Club / Shibuya WWW / Rolling Hall / Circo Voador）到体育场（MetLife Stadium / Wembley Stadium / 东京巨蛋 / 首尔世界杯体育场 / Estadio Azteca / MCG）；同一场馆可连开多场（最多 12 场）。</div>
          </div>
          <div className="card flat" style={{ padding: 12 }}>
            <div className="card-title" style={{ fontSize: 14 }}>🎯 当前艺人巡演条件</div>
            <div className="kv">
              <span className="k">合约类型</span><span className="v">{artist.contract.type === 'full360' ? '全约(360)' : artist.contract.type === 'management' ? '经纪约' : artist.contract.type === 'indentured' ? '卖身契' : '唱片约/发行授权约（不可经营）'}</span>
              <span className="k">公司分成</span><span className="v">{((artist.contract.bookingShare ?? 0) * 100).toFixed(0)}%</span>
              <span className="k">知名度 / 粉丝</span><span className="v">{Math.round(artist.fame)} · {fmtFans(artist.fans)}（死忠 {fmtFans(artist.diehardFans)}）</span>
              <span className="k">体力 / 压力</span><span className="v">{Math.round(artist.energy)} / {Math.round(artist.stress)}</span>
              <span className="k">舞台 / 团队默契</span><span className="v">{Math.round(artist.stats.stage)} / {Math.round(artist.chemistry ?? 82)}</span>
              <span className="k">当前状态</span><span className="v small">{(artist.conditions ?? []).length ? artist.conditions!.map((c) => `${c.icon}${c.name}`).join(' ') : '良好'}{artist.tourId ? ' · 已在巡演' : ''}{artist.rehab ? ' · 治疗中' : ''}</span>
            </div>
            {artist.energy < 45 && <div className="tiny" style={{ color: 'var(--danger-text)', marginTop: 6 }}>⚠️ 体力偏低：巡演途中可能临时取消场次，建议先休整或降低场次密度。</div>}
          </div>
        </div>
      </div>
    </Modal>
  );
}

/* ------------------------------- 周边 ------------------------------- */

function MerchView({ onOpenCreate }: { onOpenCreate: (artistId?: string) => void }) {
  const { state, perform } = useStore();
  const s = state!;
  const lines = [...s.merch].reverse();
  const totalRev = s.merch.reduce((t, m) => t + m.totalRevenue, 0);
  const totalSold = s.merch.reduce((t, m) => t + m.totalUnits, 0);
  return (
    <div>
      <div className="grid g4" style={{ marginBottom: 14 }}>
        <div className="kpi"><div className="k">周边产品线</div><div className="v">{s.merch.length} 条</div><div className="s">含已售罄/结束</div></div>
        <div className="kpi"><div className="k">累计售出</div><div className="v">{fmtNum(totalSold)} 件</div><div className="s">签名海报 / T 恤 / 小卡 / 彩胶礼盒…</div></div>
        <div className="kpi"><div className="k">累计销售流水</div><div className="v">{fmtMoney(totalRev)}</div><div className="s">公司按合约分成入账</div></div>
        <div className="kpi"><div className="k">公司分成比例</div><div className="v">全约 {Math.round((s.artists[0] ? merchShareFor({ ...s.artists[0], contract: { ...s.artists[0].contract, type: 'full360' } }) : 0.3) * 100)}%</div><div className="s">经纪约 15% · 卖身契同全约 · 其余合约无周边经营权</div></div>
      </div>
      {lines.length === 0 && <div className="empty" style={{ marginBottom: 14 }}>还没有上架周边。点击右上角「上架周边产品」：自定价格与备货库存（预付成本、库存有风险），按死忠、巡演、节日、口碑与定价弹性每周结算销量。</div>}
      <div className="grid g3">
        {lines.map((m) => {
          const a = s.artists.find((x) => x.id === m.artistId);
          const remaining = Math.max(0, m.stock - m.sold);
          const soldOut = remaining <= 0;
          const ended = m.weeksLeft <= 0;
          const soldPct = m.stock > 0 ? Math.min(100, (m.sold / m.stock) * 100) : 100;
          const statusText = soldOut ? (ended ? '已售罄 · 已结束' : '已售罄 · 可补货') : ended ? '已结束' : `销售中 · 剩 ${m.weeksLeft} 周`;
          return (
            <div key={m.id} className="card">
              <div className="row between">
                <div className="row" style={{ gap: 8 }}><span style={{ fontSize: 26 }}>{m.icon}</span><div><div className="artist-name" style={{ fontSize: 15 }}>{m.name}</div><div className="tiny muted">{a?.name ?? ''} · {m.limited ? '限量版' : '常规款'} · 单价 {fmtMoney(m.price, false)}（成本 {fmtMoney(m.unitCost, false)}）</div></div></div>
                <span className={`chip ${soldOut ? 'gold' : ended ? '' : 'green'}`}>{statusText}</span>
              </div>
              <div style={{ marginTop: 8 }}><div className="row between tiny muted"><span>已售 {fmtNum(m.sold)} / {fmtNum(m.stock)} 件（总备货）</span><span>{soldPct.toFixed(0)}%</span></div><Bar value={soldPct} color="#c08a2e" /></div>
              <div className="row wrap" style={{ gap: 5, marginTop: 8 }}>
                <span className="chip gold">流水 {fmtMoney(m.totalRevenue)}</span>
                <span className="chip">在库 {fmtNum(remaining)} 件</span>
                {m.limited && <span className="chip purple">限量版加粉圈口碑</span>}
              </div>
              {!ended && (
                <div className="row wrap" style={{ gap: 5, marginTop: 8, alignItems: 'center' }}>
                  <span className="tiny muted">补货：</span>
                  {[200, 1000, 5000].map((qty) => {
                    const cost = Math.round(qty * m.unitCost);
                    const noCash = s.label.cash < cost;
                    return (
                      <button key={qty} className="btn tiny" disabled={noCash}
                        title={noCash ? `现金不足：需 ${fmtMoney(cost)}` : `补货 ${qty.toLocaleString()} 件，生产成本 ${fmtMoney(cost)}（沿用剩余 ${m.weeksLeft} 周窗口）`}
                        onClick={() => reportResult(perform((d) => restockMerchAction(d, m.id, qty) as any))}>+{qty}</button>
                    );
                  })}
                  {soldOut && <span className="tiny" style={{ color: '#b07a22' }}>补货后恢复销售（剩余 {m.weeksLeft} 周不重置）</span>}
                </div>
              )}
              {m.history.length > 0 && (
                <table className="plain" style={{ marginTop: 8 }}>
                  <thead><tr><th>周</th><th className="right">销量</th><th className="right">流水</th></tr></thead>
                  <tbody>{m.history.slice(-4).reverse().map((h, i) => <tr key={i}><td>{h.year}·W{h.week}</td><td className="right mono">{fmtNum(h.units)}</td><td className="right mono">{fmtMoney(h.revenue)}</td></tr>)}</tbody>
                </table>
              )}
            </div>
          );
        })}
      </div>
      <div className="notice" style={{ marginTop: 14 }}>
        💡 <b>周边玩法</b>：7 种产品（签名海报 / 巡演 T 恤 / 随机小卡套装 / 棒球帽 / 卫衣 / 签名彩胶礼盒 / 同名香水联名正向 1950–1985+ 年代陆续解锁）。销量取决于死忠粉数量、巡演是否进行中（T 恤/海报大涨）、节日送礼季、口碑、定价弹性与限量稀缺性；公司预付备货成本，卖不完会积压。<b>售罄后会在原产品线暂停剩余周数</b>：可点击卡片上的 +200 / +1000 / +5000 补货（按原成本预付、沿用剩余销售窗口），补货后继续每周结算；每条产品线首次售罄加粉圈口碑 +1.2。全约(360)按商务分成、经纪约按 15% 分成，其余合约艺人自理公司无周边经营权。
      </div>
    </div>
  );
}

function MerchCreateModal({ initialArtistId, onClose }: { initialArtistId?: string; onClose: () => void }) {
  const s = useStore((st) => st.state)!;
  const { perform, toast } = useStore();
  const year = s.date.year;
  const eligible = s.artists.filter((a) => a.contract.type === 'full360' || a.contract.type === 'management' || a.contract.type === 'indentured');
  const [artistId, setArtistId] = useState<string>(initialArtistId && eligible.some((a) => a.id === initialArtistId) ? initialArtistId : (eligible[0]?.id ?? s.artists[0]?.id ?? ''));
  const artist = s.artists.find((a) => a.id === artistId);
  const [productId, setProductId] = useState<string>('poster');
  const product = MERCH_MAP[productId] ?? MERCH_PRODUCTS[0];
  const sugPrice = artist ? suggestedMerchPrice(s, artist, product) : product.price2020 * dollarScale(year);
  const unitCost = merchUnitCost(s, product);
  const [price, setPrice] = useState<number>(Math.round(sugPrice));
  const [stock, setStock] = useState<number>(() => (artist ? suggestedMerchStock(s, artist, product, { limited: false }) : 800));
  const [limited, setLimited] = useState(false);
  const [name, setName] = useState('');
  if (!artist) return <Modal title="上架周边产品" onClose={onClose}><div className="empty">还没有签约艺人。</div></Modal>;
  const suggestedStock = suggestedMerchStock(s, artist, product, { limited });
  const share = merchShareFor(artist);
  const can = canRunMerch(artist, year, product);
  const upfront = unitCost * stock;
  const revenueAtSellout = price * stock;
  const pickProduct = (id: string) => {
    setProductId(id);
    const p = MERCH_MAP[id];
    if (p) {
      setPrice(Math.round(suggestedMerchPrice(s, artist, p)));
      setStock(suggestedMerchStock(s, artist, p, { limited }));
    }
  };
  const submit = () => {
    if (!can.ok) { toast(can.reason ?? '当前不可上架', 'bad'); return; }
    if (price < 1 || stock < 1) { toast('请填写有效的价格与库存', 'bad'); return; }
    const res = perform((d) => startMerchAction(d, { artistId: artist.id, productId: product.id, price, stock, limited, name: name.trim() || undefined }) as any);
    if (reportResult(res)) onClose();
  };
  return (
    <Modal title="🧢 上架周边产品" sub="自定价格与备货库存：默认按粉丝盘建议备货；预付成本，卖不完有库存风险，售罄后可补货" icon="🧢" size="wide" onClose={onClose}
      footer={<><div className="grow small muted">预付备货成本 <b>{fmtMoney(upfront)}</b> · 售罄流水 {fmtMoney(revenueAtSellout)} · 公司分成 {(share * 100).toFixed(0)}%（约 {fmtMoney(revenueAtSellout * share)}，未扣平台/生产成本）</div><button className="btn ghost" onClick={onClose}>取消</button><button className="btn primary" disabled={!can.ok || s.label.cash < upfront || !(artist.contract.type === 'full360' || artist.contract.type === 'management' || artist.contract.type === 'indentured')} onClick={submit}>上架销售（预付 {fmtMoney(upfront)}）</button></>}>
      <div className="col">
        <div>
          <div className="section-label" style={{ marginTop: 0 }}>选择艺人（全约(360)、经纪约与卖身契由公司经营周边；其余合约无周边经营权）</div>
          <div className="row wrap" style={{ gap: 6 }}>
            {s.artists.map((a) => {
              const ok = a.contract.type === 'full360' || a.contract.type === 'management' || a.contract.type === 'indentured';
              return <button key={a.id} className={`pick-card ${artistId === a.id ? 'sel' : ''} ${ok ? '' : 'disabled'}`} style={{ padding: '5px 9px' }} disabled={!ok} onClick={() => { setArtistId(a.id); setName(''); setPrice(Math.round(suggestedMerchPrice(s, a, product))); setStock(suggestedMerchStock(s, a, product, { limited })); }}>
                <div className="row" style={{ gap: 6 }}><Avatar look={a.look} size={24} /><div><div className="pick-title" style={{ fontSize: 12 }}>{a.name}</div><div className="tiny muted">死忠 {fmtFans(a.diehardFans)} · 分成 {(merchShareFor(a) * 100).toFixed(0)}%{a.tourId ? ' · 巡演中' : ''}</div></div></div>
              </button>;
            })}
          </div>
        </div>
        <div>
          <div className="section-label">选择产品（{year} 年）</div>
          <div className="grid g4" style={{ gap: 7 }}>
            {MERCH_PRODUCTS.map((p) => {
              const c = canRunMerch(artist, year, p);
              return (
                <button key={p.id} className={`pick-card ${productId === p.id ? 'sel' : ''} ${c.ok ? '' : 'disabled'}`} style={{ padding: '8px 9px' }} disabled={!c.ok} title={c.reason ?? p.desc} onClick={() => pickProduct(p.id)}>
                  <div className="pick-title" style={{ fontSize: 12.5 }}>{p.icon} {p.name}</div>
                  <div className="pick-desc" style={{ fontSize: 11 }}>建议售价 {fmtMoney(p.price2020 * dollarScale(year), false)} · 成本 {fmtMoney(merchUnitCost(s, p), false)}<br />{p.from > 1950 ? `${p.from} 年起` : '经典款'} · 名气≥{p.minFame}{c.ok ? '' : ` · ${c.reason}`}</div>
                </button>
              );
            })}
          </div>
          <div className="tiny muted" style={{ marginTop: 4 }}>{product.desc}</div>
        </div>
        <div className="grid g3" style={{ gap: 10 }}>
          <div className="field"><label>产品名称（可选）</label><input className="input" value={name} maxLength={22} placeholder={`${artist.name} ${product.name}`} onChange={(e) => setName(e.target.value)} /></div>
          <div className="field"><label>售价（建议 {fmtMoney(sugPrice, false)}，成本 {fmtMoney(unitCost, false)}）</label>
            <div className="stepper"><button onClick={() => setPrice(Math.max(1, Math.round(price * 0.9)))}>−</button><span>{fmtMoney(price, false)}</span><button onClick={() => setPrice(Math.round(price * 1.1))}>＋</button></div>
          </div>
          <div className="field"><label>备货库存（建议 {fmtNum(suggestedStock)} 件 · 预付 {fmtMoney(upfront)}）</label>
            <div className="stepper"><button onClick={() => setStock(Math.max(100, stock - (stock >= 20000 ? 1000 : 100)))}>−</button><span>{fmtNum(stock)} 件</span><button onClick={() => setStock(Math.min(500000, stock + (stock >= 20000 ? 1000 : 100)))}>＋</button></div>
            <div className="tiny muted row wrap" style={{ gap: 5, marginTop: 4, alignItems: 'center' }}>按死忠/路人盘、巡演、口碑、季节与销售窗口估算 6–10 周合理销量 <button className="btn tiny" style={{ padding: '1px 6px' }} onClick={() => setStock(suggestedStock)}>采用建议备货</button></div>
          </div>
        </div>
        <label className="row small" style={{ gap: 6, cursor: 'pointer' }}><input type="checkbox" checked={limited} onChange={(e) => { const v = e.target.checked; setLimited(v); setStock(suggestedMerchStock(s, artist, product, { limited: v })); }} /> 限量发售（稀缺性提高购买欲与价格容忍，并按产品加粉圈口碑：+{product.limitedBonusRep}；销售窗口 6 周，比常规 10 周更短）</label>
        <div className="notice">
          ⚠️ {artist.contract.type === 'management' ? `经纪约：公司按 15% 抽成。` : artist.contract.type === 'full360' || artist.contract.type === 'indentured' ? `${artist.contract.type === 'indentured' ? '卖身契' : '全约(360)'}：公司按商务分成 ${(share * 100).toFixed(0)}% 拿销售款。` : `该艺人合约（唱片约/发行授权约）没有周边经营权，无法上架。`}
          {!can.ok ? ` ${can.reason}` : ''} 定价过高会拉低需求弹性；备货过多会积压库存，过少则可能提前售罄——售罄产品线会暂停剩余销售周数并播报售罄，可在「巡演与周边」卡片上直接补货（沿用原剩余窗口，按上架成本预付）。
        </div>
      </div>
    </Modal>
  );
}
