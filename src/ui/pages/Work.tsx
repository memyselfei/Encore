/* 作品独立页：单曲模板（流派/发行日期/收听/MV点击/周销量总销量/电台/走势/成本收入盈利/奖项/年榜十年榜总榜/认证）与专辑模板（销量与榜单/乐评/成本收入盈利/认证） */
import React, { useState } from 'react';
import { useStore, reportResult } from '../../store';
import { workHonors, releaseKindLabel, albumHonors, albumTrackChartRows } from '../../game/era';
import { GENRE_MAP } from '../../game/genres';
import { REGIONS, isReleasedOverseas, overseasRegionsOf } from '../../game/global';
import { sparkIcon, trackGenreOf } from '../../game/trackmeta';
import { albumScorecard, singleScorecard } from '../../game/workscore';
import { updateReleaseMetaAction, reworkFillerAction, promotePromoSingleAction, terminateSinglePromoAction, rescheduleReleaseAction } from '../../game/actions';
import { randomCover } from '../../game/avatar';
import { makeRng } from '../../game/rng';
import { eraForYear } from '../../game/eras';
import { riaaCertRuleFor } from '../../game/riaa';
import { Avatar, CoverArt, CoverDesigner, Sparkline, Bar, StatusBadge, Tabs, Modal, fmtMoney, fmtNum, fmtPoints, fmtCompact, fmtStreams } from '../components';
import { TrendChart } from '../TrendChart';
import { WorkExtrasPanel, CollectorEditionsCard } from '../WorkExtras';
import { RadioPromoPanel } from '../RadioPromoPanel';
import { StreamingPanel } from '../StreamingPanel';
import { activeRadioStationCount, usRadioStationUniverse } from '../../game/radiopromo';
import { mvTierDef } from '../../game/mvdata';
import { creditSummary } from '../../game/credits';
import { albumPromoProject, isTrackSingled, trackSingleRelease, unsingledTracks, fillerReworkBlocker, fillerReworkCost } from '../../game/projects';
import { albumFunnelBreakdown, albumPromoLinkSummary, albumSinglePromoLiftDetail, albumSingleHeatSupportDetail, releaseFullyLoadedPL, canPromotePromoSingle, canTerminateSinglePromo, releaseDateInfo, defaultReleaseWeekday, releasePromoWindow, releasePromoBlocker } from '../../game/releases';
import { aiReleaseBadges } from '../../game/aimusic';
import type { GameState, Release } from '../../game/types';

const PROMO_ROLE_LABEL: Record<string, string> = { pre: '先行单曲', promo: '后续打单曲', single: '同企划单曲' };

/* r60：专辑页「打单联动」面板——把先行曲蓄水、同企划单曲引流明细、后续打单回温与打单期新鲜度全部显性化 */
function AlbumPromoLinkCard({ s, rel }: { s: GameState; rel: Release }) {
  const { openModal, openWork } = useStore();
  const proj = rel.projectId ? s.projects.find((p) => p.id === rel.projectId) : undefined;
  const promoWin = releasePromoWindow(s, rel);
  const promoClosed = !promoWin.ok;
  if (!proj || proj.variant === 'live' || rel.editionType || rel.compilation || rel.category === 'dvd') return null;
  const sum = albumPromoLinkSummary(s, rel);
  const promoProj = albumPromoProject(s, rel);
  const unsingled = rel.launched ? (promoProj ? unsingledTracks(s, promoProj) : []) : unsingledTracks(s, proj);
  const fb = sum.funnel;
  const lw = sum.lastWeek;
  const useLast = rel.launched && !!lw && lw.detailAvailable;
  const detailItems = useLast ? lw!.items : sum.live.items;
  const detailTotal = useLast ? lw!.promoLiftPct : sum.live.totalPct;
  const detailStream = useLast ? lw!.streamLiftPct : sum.live.streamPct;
  const detailLabel = useLast ? `${lw!.year} 年第 ${lw!.week} 周结算` : '按本周榜单 / 热度 / 电台估算';
  const hasFunnel = fb.funnel > 0 || fb.preHype > 0 || fb.preSingles.length > 0;
  // r91：打单维持专辑热度（按当前同名次 / 热度 / 电台估算，与单曲页「本曲为专辑维持热度」口径一致；周历史另记 heatSupport）
  const heatItems = sum.liveHeat.items;
  const heatTotal = rel.launched ? sum.liveHeat.total : 0;
  const heatLabel = '按当前榜单 / 热度 / 电台估算';
  const heatByRelease = new Map(heatItems.map((it) => [it.releaseId, it.contribution] as const));
  return (
    <div className="card" style={{ marginBottom: 14, borderLeft: '4px solid #b5442c' }}>
      <div className="card-title">🎵 打单联动 · 单曲如何带动这张专辑 <span className="more">{rel.launched ? detailLabel : '专辑尚未正式发行 · 先行曲蓄水持续累积中'}</span></div>
      <div className="grid g4" style={{ gap: 10, marginBottom: 10 }}>
        <div className="kpi">
          <div className="k">同企划单曲引流（销量 / 流媒体）</div>
          <div className="v" style={{ fontSize: 24 }}>{rel.launched ? `+${detailTotal}% / +${detailStream}%` : '待发行'}</div>
          <div className="s">{rel.launched ? (detailItems.length > 0 ? detailItems.map((it) => `《${it.title}》+${it.contributionPct}%`).join(' · ') : '本周无活跃的同企划单曲（未在榜且热度 / 电台不足）') : '上线后每周按同企划单曲名次 / 热度 / 电台结算（合计上限 +48%）'}</div>
        </div>
        <div className="kpi">
          <div className="k">打单维持专辑热度 <span className="tiny muted">（{rel.launched ? heatLabel : '待发行'}）</span></div>
          <div className="v" style={{ fontSize: 24 }}>{rel.launched ? `+${heatTotal.toFixed(1)}/周` : '待发行'}</div>
          <div className="s">{rel.launched
            ? (heatItems.length > 0 ? `${heatItems.map((it) => `《${it.title}》+${it.contribution.toFixed(1)}/周`).join(' · ')} · 单曲越红补热越多，退热后补热消失` : '本周没有活跃的同企划单曲为专辑补热：专辑热度只按自身留存自然回落')
            : '先行曲 / 后续打单曲上线后，在榜、高热与强电台期间每周为专辑补热（单首最高约 +6.2/周，合计上限 +11/周）'}</div>
        </div>
        <div className="kpi">
          <div className="k">先行曲蓄水 → 首周销量</div>
          <div className="v" style={{ fontSize: 24 }}>{hasFunnel ? `+${fb.firstWeekSalesBoostPct}%` : '—'}</div>
          <div className="s">funnel {Math.round(fb.funnel * 100)}%（销量 / 流媒体 +{fb.funnelLiftPct}%，每周 ×0.95 衰减）· 预热 {Math.round(fb.preHype)}（首周额外 +{fb.preHypeLiftPct}%）· 先行曲 {fb.preSingles.length} 首</div>
        </div>
        <div className="kpi">
          <div className="k">后续打单曲 / 打单期</div>
          <div className="v" style={{ fontSize: 24 }}>{fb.followUps.length} 首</div>
          <div className="s">{sum.salesBoost ? `${sum.salesBoost.label}：${sum.salesBoost.weeksLeft} 周内销量 ×${sum.salesBoost.mult}` : '上线当周：专辑热度 +6、3 周销量 ×1.12、funnel +3.5%'}{sum.cycle ? ` · 打单期新鲜度 ${Math.round(sum.cycle.freshness)}（已打 ${sum.cycle.singlesReleased} 首）` : rel.launched ? ' · 专辑打单期已结束' : ''}</div>
        </div>
      </div>
      {rel.launched && detailItems.length > 0 && (
        <div style={{ marginBottom: 8 }}>
          <div className="tiny muted b" style={{ marginBottom: 4 }}>单曲引流贡献明细（{detailLabel}；流媒体按销量加成的一半计入）</div>
          <div className="col" style={{ gap: 5 }}>
            {detailItems.map((it) => (
              <div key={it.releaseId} className="row wrap" style={{ gap: 6, alignItems: 'center' }}>
                <span className="chip blue" style={{ fontSize: 10 }}>{PROMO_ROLE_LABEL[it.role] ?? '同企划单曲'}</span>
                <span className="small link" onClick={() => openWork(it.releaseId)}>《{it.title}》</span>
                <span className="tiny muted">本周 {it.pos != null ? `#${it.pos}` : '未上榜'} · 热度 {it.heat} · 发行 {it.ageWeeks} 周</span>
                <span className="grow" />
                {(heatByRelease.get(it.releaseId) ?? 0) > 0 && <span className="chip gold" style={{ fontSize: 10 }}>曝光维持热度 +{(heatByRelease.get(it.releaseId) ?? 0).toFixed(1)}/周</span>}
                <span className="mono small b">+{it.contributionPct}%</span>
              </div>
            ))}
          </div>
        </div>
      )}
      {(fb.preSingles.length > 0 || fb.followUps.length > 0 || !rel.launched) && (
        <div className="grid g2" style={{ gap: 10, marginBottom: 8 }}>
          <div className="card flat" style={{ padding: '8px 10px' }}>
            <div className="tiny muted b">先行曲蓄水（专辑上线前打单）</div>
            {fb.preSingles.length === 0 ? <div className="tiny muted" style={{ marginTop: 3 }}>尚无先行曲：发行前从曲目里挑 1–3 首发先行曲，累积 funnel 与预热，首周销量和早期流媒体会更稳。</div> : fb.preSingles.map((p) => (
              <div key={p.releaseId} className="tiny" style={{ marginTop: 4 }}>
                <span className="link small" onClick={() => openWork(p.releaseId)}>《{p.title}》</span> <span className="muted">最高 {p.peak ? `#${p.peak}` : '—'} · 本周 {p.pos ? `#${p.pos}` : '未上榜'} · 热度 {p.heat}</span>
              </div>
            ))}
          </div>
          <div className="card flat" style={{ padding: '8px 10px' }}>
            <div className="tiny muted b">后续打单曲（专辑上线后持续打单）</div>
            {fb.followUps.length === 0 ? <div className="tiny muted" style={{ marginTop: 3 }}>{rel.launched ? '尚未打后续单曲：从曲目里挑一首发后续单曲，当周即可带动专辑回温。' : '专辑上线后可继续从曲目里挑歌发后续单曲，上线当周带动专辑回温。'}</div> : fb.followUps.map((p) => (
              <div key={p.releaseId} className="tiny" style={{ marginTop: 4 }}>
                <span className="link small" onClick={() => openWork(p.releaseId)}>《{p.title}》</span> <span className="muted">最高 {p.peak ? `#${p.peak}` : '—'} · 本周 {p.pos ? `#${p.pos}` : '未上榜'} · 热度 {p.heat}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      <div className="row wrap" style={{ gap: 8, alignItems: 'center' }}>
        {rel.launched && promoClosed && <span className="chip" title={promoWin.reason}>📦 发行已满 2 年，停止后续打单</span>}
        {rel.launched && !promoClosed && promoProj && (unsingled.length > 0
          ? <button className="btn small primary" onClick={() => openModal({ type: 'releaseWizard', projectId: promoProj.id, kind: 'single', trackId: unsingled[0].id })}>🎵 接着打下一首（剩 {unsingled.length} 首）</button>
          : <span className="chip">🎵 全部曲目已打单</span>)}
        {!rel.launched && unsingled.length > 0 && (
          <button className="btn small" onClick={() => openModal({ type: 'releaseWizard', projectId: proj.id, kind: 'single', trackId: unsingled[0].id })}>🎵 先打一首先行曲（剩 {unsingled.length} 首）</button>
        )}
        <span className="tiny muted">打单有上限与节奏：funnel 最高 100%、预热最高 32；每首歌只能打一次，后续单曲越强（名次高 / 热度高 / 电台强），给专辑的每周引流与「补热」越大（销量合计上限 +48%、流媒体 +24%；热度每周上限 +11）——单曲退热后补热随之消失，专辑热度也会像作品热度一样自然回落。未扶正 filler 不计入可打单曲目：发行后可能自然翻红（+7–12 / 解锁），也可在下方曲目列表付费回炉重制（每专最多扶正 3 首）。</span>
      </div>
    </div>
  );
}

/* r60：单曲页「这张单曲如何带动专辑」卡片——先行曲显示蓄水进度，已发行专辑显示本曲贡献 */
function SingleAlbumLinkCard({ s, rel }: { s: GameState; rel: Release }) {
  const { openWork } = useStore();
  const proj = rel.projectId ? s.projects.find((p) => p.id === rel.projectId) : undefined;
  if (!proj || proj.type === 'single' || proj.variant === 'live') return null;
  const albumRaw = proj.releaseId ? s.releases.find((r) => r.id === proj.releaseId) : undefined;
  const album = albumRaw && !albumRaw.editionType ? albumRaw : undefined;
  const fb = albumFunnelBreakdown(s, proj);
  const roleTxt = PROMO_ROLE_LABEL[rel.singleRole === 'pre' ? 'pre' : rel.singleRole === 'promo' ? 'promo' : 'single'];
  const sum = album ? albumPromoLinkSummary(s, album) : null;
  const lw = sum?.lastWeek;
  const useLast = !!album && !!lw && lw.detailAvailable;
  const items = useLast ? lw!.items : sum?.live.items ?? [];
  const myDetail = items.find((it) => it.releaseId === rel.id);
  const liveDetail = album && !useLast ? albumSinglePromoLiftDetail(s, album, s.date.absWeek) : null;
  const myPct = myDetail?.contributionPct ?? liveDetail?.items.find((it) => it.releaseId === rel.id)?.contributionPct ?? 0;
  const totalPct = useLast ? lw!.promoLiftPct : sum?.live.totalPct ?? 0;
  const label = useLast ? `${lw!.year} 年第 ${lw!.week} 周结算` : album ? '按本周榜单 / 热度 / 电台估算' : '专辑尚未发行 · 先行曲蓄水阶段';
  const heatDetail = album ? albumSingleHeatSupportDetail(s, album, useLast && lw && lw.heatSupport != null ? lw.absWeek : s.date.absWeek) : null;
  const myHeat = heatDetail?.items.find((it) => it.releaseId === rel.id)?.contribution ?? 0;
  return (
    <div className="card" style={{ marginBottom: 14, borderLeft: '4px solid #b5442c' }}>
      <div className="card-title">💿 这张单曲如何带动专辑 <span className="more">{album ? `《${album.title}》· ${label}` : label}</span></div>
      <div className="row wrap" style={{ gap: 6, marginBottom: 8 }}>
        <span className="chip blue">{roleTxt}</span>
        {album && <button className="btn tiny" onClick={() => openWork(album.id)}>📂 打开专辑《{album.title}》→</button>}
        {!album && rel.singleRole === 'pre' && <span className="chip gold">已为《{proj.title}》蓄水：funnel {Math.round(fb.funnel * 100)}% · 预热 {Math.round(fb.preHype)} → 预计首周销量 +{fb.firstWeekSalesBoostPct}%</span>}
      </div>
      <div className="small" style={{ lineHeight: 1.7, color: 'var(--ink-2)' }}>
        {rel.singleRole === 'pre' ? (
          <>先行单曲上线当周为企划 +6 预热、+6% 蓄水；之后每周按单曲销量 / 名次 / 热度 / 电台继续蓄水（单周最多 +7%，funnel 上限 100%）。专辑首周把 funnel 折算为销量 ×(1 + 0.5×funnel) 并叠加预热 ×(1 + min(25%, 预热×0.8%))；funnel 还会在之后每周按 0.95^周 持续为专辑销量与流媒体引流，专辑上线后本曲仍在榜 / 高热度 / 强电台期间继续计入「同企划单曲引流」，并每周为专辑维持热度。</>
        ) : rel.singleRole === 'promo' ? (
          <>后续打单曲上线当周：专辑热度 +6、未来 3 周销量 ×1.12、企划 funnel +3.5%（每周 ×0.95 衰减）；在榜与热度活跃期间按名次 / 热度 / 电台持续为专辑引流（同企划单曲合计最高 +48% 销量，流媒体按一半计入），并且每周按当周状态为专辑补热、维持专辑热度（单曲退热后补热随之下降）。</>
        ) : (
          <>同企划单曲在榜与活跃期间会按名次 / 热度 / 电台持续为专辑引流（合计最高 +48% 销量，流媒体按一半计入），并且每周为专辑补热、维持专辑热度。</>
        )}
      </div>
      {album && sum && (
        <div className="grid g4" style={{ gap: 10, marginTop: 8 }}>
          <div className="kpi"><div className="k">本曲为专辑引流</div><div className="v" style={{ fontSize: 22 }}>+{myPct}%</div><div className="s">销量加成 · 流媒体约 +{(myPct * 0.5).toFixed(1)}%</div></div>
          <div className="kpi"><div className="k">本曲为专辑维持热度</div><div className="v" style={{ fontSize: 22 }}>+{myHeat.toFixed(1)}/周</div><div className="s">在榜 / 高热度 / 强电台时持续为专辑补热；退热后减少</div></div>
          <div className="kpi"><div className="k">专辑同企划单曲合计引流</div><div className="v" style={{ fontSize: 22 }}>+{totalPct}%</div><div className="s">funnel {Math.round(fb.funnel * 100)}% · 打单期{sum.cycle ? `新鲜度 ${Math.round(sum.cycle.freshness)}` : '已结束'} · 补热 +{sum.liveHeat.total.toFixed(1)}/周</div></div>
          <div className="kpi"><div className="k">专辑本周名次</div><div className="v" style={{ fontSize: 22 }}>{album.lastAlbumPos ? `#${album.lastAlbumPos}` : '未上榜'}</div><div className="s">{fb.followUps.length} 首后续打单曲{album.salesBoost ? ` · ${album.salesBoost.label}剩 ${album.salesBoost.weeksLeft} 周` : ''}</div></div>
        </div>
      )}
    </div>
  );
}

function Kpi({ k, v, s, tone }: { k: string; v: React.ReactNode; s?: React.ReactNode; tone?: 'good' | 'bad' }) {
  return <div className="kpi"><div className="k">{k}</div><div className={`v ${tone ?? ''}`}>{v}</div>{s && <div className="s">{s}</div>}</div>;
}

export function WorkPage() {
  const { state, activeReleaseId, setPage, openModal, openArtistEra, openWork, perform, toast } = useStore();
  const [coverEdit, setCoverEdit] = useState(false);
  const [trendN, setTrendN] = useState(26);
  const [weeklyOpen, setWeeklyOpen] = useState(false);
  const [tab, setTab] = useState<'overview' | 'charts' | 'media' | 'radio' | 'discovery' | 'finance' | 'ops'>('overview');
  if (!state) return null;
  const s = state;
  const rel = s.releases.find((r) => r.id === activeReleaseId);
  if (!rel) {
    return (
      <div>
        <div className="page-head"><div><h2>📄 作品独立页</h2><div className="sub">请选择一张作品</div></div></div>
        <div className="empty">找不到该作品。<button className="btn primary" style={{ marginLeft: 10 }} onClick={() => setPage('releases')}>前往发行与打单</button></div>
      </div>
    );
  }
  const artist = s.artists.find((a) => a.id === rel.artistId) ?? s.alumni.find((a) => a.id === rel.artistId);
  const isSingle = rel.kind === 'single';
  const promoWin = releasePromoWindow(s, rel);
  const promoBlocker = releasePromoBlocker(s, rel);
  const promoClosed = !promoWin.ok;
  const honors = workHonors(s, rel);
  const albHon = !isSingle ? albumHonors(s, rel) : null;
  const trackRows = !isSingle ? albumTrackChartRows(s, rel) : [];
  const promoChk = isSingle ? canPromotePromoSingle(s, rel) : { ok: false, reason: '' };
  const termChk = isSingle ? canTerminateSinglePromo(s, rel) : { ok: false, reason: '' };
  const dateInfo = rel.launched
    ? releaseDateInfo(s, rel.releaseAbsWeek, rel.releaseWeekday ?? defaultReleaseWeekday(rel.releaseYear))
    : releaseDateInfo(s, rel.scheduledLaunchAbsWeek ?? s.date.absWeek + 1, rel.releaseWeekday ?? defaultReleaseWeekday(s.date.year));
  const era = eraForYear(rel.releaseYear);
  const m = rel.metrics;
  const pos = isSingle ? rel.lastSinglePos : rel.lastAlbumPos;
  const peak = isSingle ? rel.peakSingle : rel.peakAlbum;
  const hist = rel.history.slice();
  const prevChartPos = hist.length >= 2 ? (isSingle ? (hist[hist.length - 2].singlePos ?? null) : (hist[hist.length - 2].albumPos ?? null)) : null;
  const rankDiff = pos != null && prevChartPos != null ? prevChartPos - pos : null;
  const radioLog = rel.usRadio?.currentWeek ?? null;
  const activeStations = isSingle ? activeRadioStationCount(rel, new Set(usRadioStationUniverse(s).map((st) => st.id))) : 0;
  const radioPlan = rel.usRadio?.plan && rel.usRadio.plan.bookedWeekAbs === s.date.absWeek ? rel.usRadio.plan : null;
  const sparkPos = rel.chartRun.map((p) => p.pos);
  const sparkUnits = hist.map((h) => h.units);
  const sparkRev = hist.map((h) => h.revenue);
  const weekly = hist.slice(-12).reverse();
  const children = s.releases.filter((r) => r.originalReleaseId === rel.id);
  const parent = rel.originalReleaseId ? s.releases.find((r) => r.id === rel.originalReleaseId) : undefined;
  // r57：特别版本（豪华版 / 现场版 / 周年纪念版）的累计销量 / 流媒体 / 榜单 / 认证已并入原版；本页展示该版本自身每周明细汇总
  const isEditionPage = !!rel.editionType;
  const relYear = rel.releaseYear ?? s.date.year;
  const equivEra = isSingle ? relYear >= 2013 : relYear >= 2014;
  const selfPureUnits = isEditionPage ? hist.reduce((t, h) => t + (h.units ?? 0), 0) : (rel.totalPureUnits ?? rel.totalUnits);
  // r100.2：流媒体年代累计销量 = 等效销量（纯销量 + 流媒体折算）；纯销年代两者相同
  const selfUnits = isEditionPage ? hist.reduce((t, h) => t + (h.equivalentUnits ?? h.units ?? 0), 0) : rel.totalUnits;
  const selfStreams = isEditionPage ? hist.reduce((t, h) => t + (h.streamsTotal ?? 0), 0) : rel.totalStreams;
  const cert = honors.cert;
  const fullPL = releaseFullyLoadedPL(s, rel);
  const profit = fullPL.profit;
  const fmt = fmtNum;
  const albumCard = !isSingle ? albumScorecard(s, rel) : null;
  const singleCard = isSingle ? singleScorecard(s, rel) : null;
  const creditProj = rel.projectId ? s.projects.find((p) => p.id === rel.projectId) : undefined;
  // 专辑曲目打单：原始专辑/EP 正式上线后，可从尚未打单的曲目里选曲发后续单曲（现场专辑不打单；特别版本/精选集/影像作品不适用）
  const promoProject = albumPromoProject(s, rel);
  const promoUnsingled = promoProject ? unsingledTracks(s, promoProject) : [];
  const label = rel.category === 'dvd' ? (rel.dvdInfo ? '巡演现场 DVD' : '影像作品') : rel.kind === 'album' && !rel.category && !rel.compilation && !rel.editionType && creditProj?.type === 'ep' ? 'EP' : releaseKindLabel(rel);
  const creditText = creditProj ? (creditProj.credit ? creditSummary(s, creditProj) : '歌手本人写歌（词曲池分成 100%）→ 企划合作制作人预付制（0 点版税）') : '';

  return (
    <div>
      <div className="page-head">
        <button className="btn small ghost sw-hide-in-window" onClick={() => setPage('releases')}>← 发行与打单</button>
        {artist && (artist.leftAbsWeek == null
          ? <button className="btn small" onClick={() => openArtistEra(artist.id)}>🎤 {artist.name} 的 Era 工作台</button>
          : <span className="chip gold" title={artist.mastersWithCompany ? '离队艺人：母带仍归公司，2 年内旧作仍可打单推广，超过 2 年进入目录期' : '离队且母带归艺人：公司不可再打单/特别版本'}>{artist.name} · 已离队{artist.mastersWithCompany ? '（母带归公司）' : '（母带归艺人）'}</span>)}
        {promoClosed && <span className="chip" title={promoBlocker ?? promoWin.reason ?? ''}>📦 目录期 · 已停止打单</span>}
        <div className="grow" />
        {promoProject && (promoClosed
          ? <span className="chip" title={`发行已超过 2 年（104 周），不能再从专辑曲目打单；可发精选集或周年纪念版`}>📦 发行已满 2 年 · 停止打单</span>
          : promoUnsingled.length > 0
            ? <button className="btn" title={`从《${rel.title}》尚未打单的曲目里选一首发后续单曲（还剩 ${promoUnsingled.length} 首）`} onClick={() => openModal({ type: 'releaseWizard', projectId: promoProject.id, kind: 'single', trackId: promoUnsingled[0].id })}>🎵 选曲打单（后续单曲 · 剩 {promoUnsingled.length} 首）</button>
            : <span className="chip">🎵 全部曲目已打单</span>)}
        <button className="btn primary" onClick={() => openModal({ type: 'releaseDetail', releaseId: rel.id })}>🎛️ 发行档案（投放 / 特别企划 / 营销 / 数据）</button>
        <button className="btn small" onClick={() => { const t = window.prompt('输入新的作品名（自定义标题）', rel.title); if (t && t.trim() && t.trim() !== rel.title) { const r = perform((d) => updateReleaseMetaAction(d, rel.id, { title: t.trim() })); if (r && r.ok !== false) toast('作品已改名！', 'good'); else toast((r && r.error) || '改名失败', 'bad'); } }}>✏️ 改名</button>
        <button className="btn small" onClick={() => { setCoverEdit((v) => !v); setTab('ops'); }}>🎨 换封面（自定义）</button>
        <button className="btn small ghost" title="随机换一套封面" onClick={() => { const c = randomCover(makeRng((Date.now() % 99991) + Math.floor(Math.random() * 997))); const r = perform((d) => updateReleaseMetaAction(d, rel.id, { cover: c })); if (r && r.ok !== false) toast('已随机更换封面', 'good'); }}>🎲</button>
      </div>

      {promoClosed && (
        <div className="notice warn" style={{ marginBottom: 10 }}>
          📦 <b>目录期（发行超过 2 年）：</b>{promoBlocker ?? promoWin.reason}。作品仍会继续销售、流媒体长尾与产生版税，也能发精选集 / 5 周年纪念版或出售曲库；但不能再做打单投放、特别企划、营销活动、电台推广或从专辑曲目打单。
        </div>
      )}

      <Tabs value={tab} onChange={(v) => setTab(v as any)} tabs={[
        { id: 'overview', label: '📋 作品概览' },
        { id: 'charts', label: '📈 走势与数据' },
        { id: 'media', label: isSingle ? '📣 收听与媒体' : '📝 乐评与荣誉' },
        ...(isSingle ? [{ id: 'radio', label: '📻 电台拍台' }] : []),
        { id: 'discovery', label: '🎧 歌单与发现' },
        { id: 'finance', label: '💰 财务与荣誉' },
        { id: 'ops', label: '🛠️ 发行与操作' },
      ]} />

      {tab === 'overview' && (<>
      {/* 头部 */}
      <div className="card" style={{ marginBottom: 14 }}>
        <div className="row top wrap" style={{ gap: 14 }}>
          <CoverArt cover={rel.cover} title={rel.title} artist={artist?.name} size={112} />
          <div className="grow" style={{ minWidth: 280 }}>
            <div className="row wrap" style={{ gap: 6 }}>
              <span className="artist-name" style={{ fontSize: 24 }}>{rel.title}</span>
              <span className={`chip ${isSingle ? (rel.promotional ? 'gold' : 'red') : 'blue'}`}>{label}</span>
              {isSingle && rel.promotional && <span className="chip gold">🎙️ 宣传单{rel.promoTerminated ? ' · 已终止打单' : ''}</span>}
              {isSingle && !rel.promotional && rel.promoTerminated && <span className="chip gold">🛑 已终止打单</span>}
              {albHon?.badges.slice(0, 2).map((b) => <span key={b.id} className={`chip ${b.tone}`} title={b.title}>{b.label}</span>)}
              {rel.explicitLevel && rel.explicitLevel !== 'clean' && <span className="chip dark">{rel.explicitLevel === 'explicit' ? '脏标 Explicit' : '双版本 Clean+Explicit'}</span>}
              {rel.bundledRemixInfo && <span className="chip purple">🎛️ 含预录 Remix 版（{rel.bundledRemixInfo.style}）</span>}
              {rel.isHoliday && <span className="chip red">🎄 节日作品</span>}
              {rel.discovery?.tier && rel.discovery.tier !== 'none' && <span className="chip gold">🎧 {rel.discovery.playlist ?? '编辑歌单'}</span>}
              {rel.discovery?.discoveryMode && <span className="chip purple">🤖 Discovery Mode</span>}
              {(rel.discovery?.ferment ?? 0) > 0 && <span className={`chip ${(rel.discovery?.ferment ?? 0) >= 55 ? 'gold' : ''}`}>🧪 流媒体发酵 {Math.round(rel.discovery?.ferment ?? 0)}</span>}
              {(rel.usRadio?.ferment ?? 0) > 0 && <span className={`chip ${(rel.usRadio?.ferment ?? 0) >= 55 ? 'gold' : ''}`}>🔥 电台发酵 {Math.round(rel.usRadio?.ferment ?? 0)}</span>}
              {aiReleaseBadges(rel.ai).map((b, i) => <span key={`ai-${i}`} className={`chip ${b.tone}`}>{b.text}</span>)}
              {rel.soldCatalog && <span className="chip dark">曲库已出售</span>}
              {rel.recurrent && <span className="chip">Recurrent · 长尾在榜</span>}
            </div>
            <div className="row wrap" style={{ gap: 6, marginTop: 6 }}>
              {artist && <span className="row" style={{ gap: 5, cursor: 'pointer' }} onClick={() => openArtistEra(artist.id)}><Avatar look={artist.look} size={22} /><b className="small">{artist.name}</b><StatusBadge artist={artist} small /></span>}
              <span className="chip">流派：{GENRE_MAP[rel.genre]?.name ?? rel.genre}</span>
              <span className="chip">📅 {rel.launched ? `发行日期：${dateInfo.label}（已发行 ${rel.weeksSinceRelease + 1} 周）` : `定档：${dateInfo.label}（尚未上线，可改期）`}</span>
              <span className="chip">厂牌：{s.imprints.find((i) => i.id === artist?.imprintId)?.name ?? s.label.name}</span>
              <span className="chip gold">🏅 {isEditionPage ? '认证计入原版' : cert.label}</span>
            </div>
            {rel.bundledRemixInfo && <div className="tiny muted" style={{ marginTop: 4 }}>🎛️ 预录 Remix 版《{rel.bundledRemixInfo.title}》随本单曲发行：质 {rel.bundledRemixInfo.quality} / 钩 {rel.bundledRemixInfo.hook} · 流媒体 3 周 ×1.12、销量 2 周 ×1.06、热度与电台 momentum 提升。</div>}
            {rel.review && <div className="small muted" style={{ marginTop: 6 }}>“{rel.review.quote}” — {rel.review.outlet} · 媒体 {rel.review.mediaScore} 分 / 用户 {rel.review.userScore.toFixed(1)}</div>}
            {parent && <div className="small" style={{ marginTop: 5, color: 'var(--ink-2)' }}>📌 本作是《{parent.title}》的特别版本：<b>销量、流媒体、榜单成绩与认证数据已全部并入原版</b>（本页仅保留该版本自身的每周销售明细、定价配置与专属运营）：<span className="link" onClick={() => useStore.getState().openWork(parent.id)}>前往原版 →</span></div>}
            {creditText && <div className="tiny muted" style={{ marginTop: 4 }}>🎼 <b>制作时已确定的署名与分账：</b>{creditText}</div>}
          </div>
          <div className="col" style={{ minWidth: 200, gap: 6 }}>
            {isEditionPage && parent ? (
              <div className="notice small" style={{ padding: '8px 10px' }}>
                <b>🏅 认证与榜单：计入原版</b>
                <div className="tiny muted">《{parent.title}》的销量、流媒体与认证已包含本版本数据；本版本的每周明细见下方走势与单周记录。</div>
              </div>
            ) : (
              <div className="notice small" style={{ padding: '8px 10px' }}>
                <b>🏅 认证：{cert.label}</b>
                <div className="tiny muted">认证单位 {fmtNum(cert.units)}（销量 + 官方流媒体/折算{cert.units > 0 ? '' : ''}）</div>
                <div className="tiny muted" style={{ marginTop: 2 }}>{riaaCertRuleFor(s.date.year, isSingle ? 'single' : 'album').note}</div>
                <div style={{ margin: '4px 0' }}><Bar value={cert.progress * 100} color="#c08a2e" /></div>
                <div className="tiny muted">{cert.gap > 0 ? `距「${cert.nextLabel}」还差 ${fmtNum(cert.gap)} 单位` : '已达最高认证档'}</div>
              </div>
            )}
            <div className="tiny muted">当前年份规则：{era.name} · {isSingle ? era.singleChartName : era.albumChartName}</div>
          </div>
        </div>
      </div>

      {/* r95：定档 / 改期；单曲宣传单 ↔ 正式单曲 / 终止打单 */}
      {!rel.launched && (
        <div className="notice" style={{ marginBottom: 14, display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span>📅 <b>已定档 {dateInfo.label}</b>（提前 {Math.max(0, (rel.scheduledLaunchAbsWeek ?? s.date.absWeek + 1) - s.date.absWeek - 1)} 周发行；每回合按周推进，发行日精确到日，上线前可改期）</span>
          <button className="btn tiny" style={{ marginLeft: 'auto' }} onClick={() => {
            const curLead = Math.max(0, (rel.scheduledLaunchAbsWeek ?? s.date.absWeek + 1) - s.date.absWeek - 1);
            const a = window.prompt(`改期《${rel.title}》：提前几周发行？（0=下周，最大 26）`, String(curLead));
            if (a == null) return;
            const b = window.prompt('发行日星期（0=周一 … 6=周日）', String(rel.releaseWeekday ?? defaultReleaseWeekday(s.date.year)));
            if (b == null) return;
            const r: any = perform((d) => rescheduleReleaseAction(d, rel.id, Number(a), Number(b)));
            if (r?.ok) toast(r.message ?? '已改期', 'good'); else toast(r?.error ?? '改期失败', 'bad');
          }}>✏️ 改期</button>
        </div>
      )}
      {isSingle && rel.launched && (
        <div className="notice" style={{ marginBottom: 14, borderLeft: '4px solid #c08a2e', display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          {rel.promotional ? (
            <>
              <span>🎙️ <b>宣传单{rel.promoTerminated ? '（已终止打单）' : ''}</b>：不占正式打单名额、不派台/不进打单期，靠单曲自身销量与流媒体自行入榜（2005 下载时代 / 2013 流媒体时代无需电台）；{rel.peakSingle != null && rel.peakSingle <= 40 ? `已打进 Hot 100 Top 40（最高 #${rel.peakSingle}），成绩太好——可转正为正式单曲！` : `曾进 Hot 100 Top 40 即可转正（${rel.peakSingle != null ? `当前最高 #${rel.peakSingle}` : '目前尚未上榜'}）`}</span>
              {promoChk.ok && <button className="btn primary tiny" style={{ marginLeft: 'auto' }} onClick={() => {
                const r: any = perform((d) => promotePromoSingleAction(d, rel.id));
                if (r?.ok) toast(r.message ?? '已转正为正式单曲', 'good'); else toast(r?.error ?? '转正失败', 'bad');
              }}>✨ 转正为正式单曲（加入正式打单 / 解锁电台拍台）</button>}
            </>
          ) : (
            <>
              <span>📀 <b>正式单曲</b>：占正式打单名额、可付费拍台与电台发酵；若发满 {2} 周后未上榜或最高低于 #{60}，可因成绩太差<b>终止打单</b>并改称宣传单止损（乐迷论坛：所谓宣传单往往只是成绩差时的挽尊说法）。{termChk.ok ? '' : `（${termChk.reason ?? ''}）`}</span>
              {termChk.ok && <button className="btn tiny" style={{ marginLeft: 'auto' }} onClick={() => {
                const r: any = perform((d) => terminateSinglePromoAction(d, rel.id));
                if (r?.ok) toast(r.message ?? '已终止打单并改为宣传单', 'good'); else toast(r?.error ?? '终止打单失败', 'bad');
              }}>🛑 因成绩太差终止打单（改称宣传单挽尊）</button>}
            </>
          )}
        </div>
      )}

      {/* KPI 行 */}
      <div className="grid g4" style={{ marginBottom: 14 }}>
        <Kpi k={`本周 ${isSingle ? era.singleChartName : era.albumChartName} 排名`} v={pos ? `#${pos}` : rel.recurrent ? 'Recurrent' : '未上榜'} s={`上周 ${prevChartPos ? `#${prevChartPos}` : '—'}${rankDiff != null && rankDiff !== 0 ? (rankDiff > 0 ? ` · ↑${rankDiff}` : ` · ↓${-rankDiff}`) : (pos && prevChartPos == null ? ' · 新上榜' : '')} · 最高 #${peak ?? '—'} · 在榜 ${rel.weeksOnChart} 周 · 冠军 ${rel.weeksAtNo1} 周`} />
        <Kpi k="累计总销量（美国口径）" v={fmtNum(selfUnits)} s={`本周 ${fmtNum(m.units)}${(m.clubUnits ?? 0) > 0 ? `（含俱乐部 ${fmtNum(m.clubUnits ?? 0)}，不计榜）` : ''} · 首周 ${fmtNum(hist[0]?.units ?? 0)}${(rel.totalClubUnits ?? 0) > 0 ? ` · 俱乐部累计 ${fmtNum(rel.totalClubUnits ?? 0)} 张（仅认证/累计）` : ''}`} />
        <Kpi k="累计收入 / 全成本 / 盈利" v={fmtMoney(rel.totalRevenue)} s={`全成本 ${fmtMoney(fullPL.totalCost)}（运营 ${fmtMoney(fullPL.releaseOpsCost)} · 应计版税 ${fmtMoney(fullPL.royaltyCost)} · 录制分摊 ${fmtMoney(fullPL.productionCost)}）· 盈利 ${fmtMoney(profit)}`} tone={profit >= 0 ? 'good' : 'bad'} />
        {isSingle ? (
          <Kpi k="收听 / MV点击" v={fmtStreams(selfStreams)} s={`MV 累计点击 ${fmtNum(rel.totalVideoStreams ?? 0)} 次 · 本周视频 ${fmtNum(m.streamsVideo ?? 0)} 次`} />
        ) : (
          <Kpi k="乐评" v={rel.review ? `${rel.review.mediaScore} 分` : '—'} s={rel.review ? `用户 ${rel.review.userScore.toFixed(1)} / 10 · ${rel.review.mediaLabel}` : '暂无评分'} />
        )}
      </div>

      {/* 单曲本周战报：本周排名 / 电台拍台入口 */}
      {isSingle && (
        <div className="card" style={{ marginBottom: 14, borderLeft: '4px solid #2f6f68' }}>
          <div className="card-title">📊 本周单曲战报 <span className="more">本周排名 · 本周电台听众 · 拍台情况 · 点开看逐台表现</span></div>
          <div className="grid g4" style={{ gap: 10 }}>
            <div className="kpi" style={{ borderLeft: '4px solid var(--accent)' }}>
              <div className="k">本周 {era.singleChartName} 排名</div>
              <div className="v" style={{ fontSize: 28 }}>{pos ? `#${pos}` : rel.recurrent ? 'Recurrent' : '未上榜'}</div>
              <div className="s">上周 {prevChartPos ? `#${prevChartPos}` : '—'}{rankDiff != null && rankDiff !== 0 ? ` · ${rankDiff > 0 ? `↑${rankDiff}` : `↓${-rankDiff}`}` : ''} · 最高 #{peak ?? '—'} · 本周点数 {fmtPoints(m.points ?? 0)}</div>
            </div>
            <div className="kpi">
              <div className="k">本周电台听众 / 在播台数</div>
              <div className="v" style={{ fontSize: 24 }}>{(m.airplay ?? 0).toFixed(1)} M</div>
              <div className="s">在播 {activeStations} 家 · 本周付费拍台 {radioLog?.visits ?? 0} 家 · 本周共新增加播 {radioLog?.adds ?? 0} 家</div>
            </div>
            <div className="kpi">
              <div className="k">本周拍台情况</div>
              <div className="v" style={{ fontSize: 17 }}>{radioPlan ? `已付费预约：${radioPlan.label}` : radioLog && radioLog.visits > 0 ? `${radioLog.trips[0]?.label ?? `${radioLog.visits} 家电台`}` : '本周未付费拍台'}</div>
              <div className="s">{radioPlan ? `将走访 ${radioPlan.visitsTarget} 家 · 已支付 ${fmtMoney(radioPlan.cost, false)} · 推进一周后结算` : radioLog ? `付费拍台加播 ${radioLog.trips.reduce((t, tr) => t + tr.adds, 0)} 家 · 自然加播 ${radioLog.organicAdds} 家 · 下周 momentum +${((radioLog.momentumBoost ?? 0) * 100).toFixed(1)}%` : '付费预约拍台即可主动派台；所有拍台行程都要花钱，没有免费派台'}</div>
              <div className="tiny muted">付费拍台结算后还会保持随后 3 周活跃跟进结算（老歌会被重新激活 4 周）。</div>
            </div>
            <div className="col" style={{ justifyContent: 'center', gap: 7 }}>
              <button className="btn primary" onClick={() => setTab('radio')}>📻 点开电台：拍台情况 &amp; 逐台表现 →</button>
              <button className="btn small" onClick={() => setTab('media')}>📣 收听与媒体 →</button>
              <div className="tiny muted">逐台查看 51 家格式电台 + 自有联播台的加播状态、本周播放、听众、拍台次数与最近结果。</div>
            </div>
          </div>
        </div>
      )}

      {/* r96：专辑曲目 Hot 100 成绩（含自行入榜收录曲：不列入发行栏，但专辑内可查每首在榜 / peak / 在榜周数） */}
      {!isSingle && rel.launched && trackRows.length > 0 && (
        <div className="card" style={{ marginBottom: 14 }}>
          <div className="card-title">🎵 专辑曲目 Hot 100 成绩 <span className="more">正式单曲 + 无需电台凭下载 / 流媒体自行入榜的专辑收录曲；自行入榜曲目不列入「发行」栏、不占正式打单名额 · 新增 RYM 式 5 分制用户评分</span></div>
          <div style={{ overflowX: 'auto' }}>
            <table className="plain">
              <thead><tr><th>#</th><th>曲目</th><th>身份</th><th className="right">本周在榜</th><th className="right">最高</th><th className="right">在榜周数</th><th className="right" title="RYM 式 5 分制用户评分（满分 5.00，两位小数）">用户评分（5 分制）</th></tr></thead>
              <tbody>
                {trackRows.map((r) => (
                  <tr key={r.trackId}>
                    <td className="mono">{r.trackNo}</td>
                    <td><b>{r.title}</b>{r.releaseId && <button className="btn tiny ghost" style={{ marginLeft: 6 }} onClick={() => openWork(r.releaseId!)}>单曲页 →</button>}</td>
                    <td>{r.source === 'cut' ? <span className="chip gold">📈 自行入榜</span> : r.source === 'single' ? <span className="chip blue">正式单曲</span> : <span className="tiny muted">未入榜</span>}</td>
                    <td className="right mono">{r.lastPos ? `#${r.lastPos}` : r.recurrent ? 'Recurrent' : '—'}</td>
                    <td className="right mono">{r.peak ? `#${r.peak}` : '—'}</td>
                    <td className="right mono">{r.weeks || '—'}</td>
                    <td className="right mono" title="RYM 式 5 分制用户评分（按曲目质量 / 抓耳与专辑用户口碑换算，显示两位小数，如 3.06）"><b>★ {r.userScore5.toFixed(2)}</b><span className="tiny muted"> / 5</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="tiny muted" style={{ marginTop: 6 }}>下载 / 流媒体时代（2005 起数字销量、2013 起流媒体），专辑收录曲即使从未作为单曲发行、没有电台派台，只要自身质量与热度够强也能自行进入 Hot 100；它们只在这里与榜单里显示，不会出现在「发行与打单」列表。</div>
        </div>
      )}

      {/* 评价卡：专辑四维 / 单曲洗脑与对口 */}
      {singleCard && (
        <div className="card" style={{ marginBottom: 14, borderLeft: '4px solid var(--accent)' }}>
          <div className="card-title">🎯 单曲评价卡 <span className="more">洗脑 × 对胃口 × 宣发 = 商业；媒体分只影响脸面与奖项</span></div>
          <div className="row wrap" style={{ gap: 8, marginBottom: 8 }}>
            <span className="chip red">{singleCard.tag}</span>
            <span className="small" style={{ color: 'var(--ink-2)' }}>{singleCard.verdict}</span>
          </div>
          <div className="grid g4" style={{ gap: 10 }}>
            <div>
              <div className="row between tiny"><span className="muted">洗脑 / 抓耳指数</span><span className="mono b">{singleCard.hook}</span></div>
              <Bar value={singleCard.hook} color="#b5442c" />
              <div className="tiny muted" style={{ marginTop: 3 }}>制作质量 {singleCard.quality} · 副歌钩子与重复记忆点决定传播力</div>
            </div>
            <div>
              <div className="row between tiny"><span className="muted">各市场对口度（{rel.releaseYear} 年风向）</span><span className="mono b">{singleCard.bestMarket.flag} {singleCard.bestMarket.score}</span></div>
              <div className="row wrap" style={{ gap: 4 }}>{singleCard.fits.slice(0, 7).map((f) => <span key={f.market} className={`chip ${f.score >= 70 ? 'red' : f.score >= 55 ? 'gold' : ''}`} title={`${f.name} 风向 ${f.score}`}>{f.flag} {f.score}</span>)}</div>
              <div className="tiny muted" style={{ marginTop: 3 }}>最对胃口：{singleCard.bestMarket.flag} {singleCard.bestMarket.name}（{singleCard.bestMarket.score}）</div>
            </div>
            <div>
              <div className="row between tiny"><span className="muted">商业成绩分（洗脑×对口×宣发）</span><span className="mono b">{singleCard.commercial}</span></div>
              <Bar value={singleCard.commercial} color="#2e7d5b" />
              <div className="tiny muted" style={{ marginTop: 3 }}>销量/流媒/榜单/在榜周数综合，不由媒体分决定</div>
            </div>
            <div>
              <div className="row between tiny"><span className="muted">媒体 vs 用户评分</span><span className="mono b">{singleCard.mediaScore} / {singleCard.userScore.toFixed(1)}</span></div>
              <div className="row" style={{ gap: 6 }}><div className="grow"><Bar value={singleCard.mediaScore} color="#7b6c5c" thin /></div><div className="grow"><Bar value={singleCard.userScore * 10} color="#c08a2e" thin /></div></div>
              <div className="tiny muted" style={{ marginTop: 3 }}>媒体低不影响洗脑热单大卖；用户分看听感与粉丝满意度</div>
            </div>
          </div>
        </div>
      )}
      {isSingle && <SingleAlbumLinkCard s={s} rel={rel} />}
      {albumCard && (
        <div className="card" style={{ marginBottom: 14, borderLeft: '4px solid #2f6f68' }}>
          <div className="card-title">🏅 专辑评价卡 <span className="more">质量 / 口碑 / 商业 / 时代影响 四维分开评，热单不等于好专辑</span></div>
          <div className="row wrap" style={{ gap: 8, marginBottom: 8 }}>
            {albumCard.labels.map((l) => <span key={l} className="chip red">{l}</span>)}
            <span className="small" style={{ color: 'var(--ink-2)' }}>{albumCard.verdict}</span>
          </div>
          <div className="grid g4" style={{ gap: 10, marginBottom: 10 }}>
            <div><div className="row between tiny"><span className="muted">① 艺术质量（含深曲 / 整体性 / filler 惩罚）</span><span className="mono b">{albumCard.quality}</span></div><Bar value={albumCard.quality} color="#b5442c" /><div className="tiny muted" style={{ marginTop: 3 }}>曲目均质 {albumCard.avgTrackQuality} · 深曲 {albumCard.deepAvg} · 整体性 {albumCard.cohesion} · 注水率 {Math.round(albumCard.fillerRatio * 100)}%</div></div>
            <div><div className="row between tiny"><span className="muted">② 口碑（媒体 + 用户 + 奖项/年榜）</span><span className="mono b">{albumCard.reception}</span></div><Bar value={albumCard.reception} color="#c08a2e" /><div className="tiny muted" style={{ marginTop: 3 }}>媒体 {albumCard.mediaScore} · 用户 {albumCard.userScore.toFixed(1)} · 奖项 {albumCard.awards} · 年榜在列 {albumCard.yearRanks}</div></div>
            <div><div className="row between tiny"><span className="muted">③ 商业成就（首周 + 长尾 + 在榜 + 认证）</span><span className="mono b">{albumCard.commercial}</span></div><Bar value={albumCard.commercial} color="#2e7d5b" /><div className="tiny muted" style={{ marginTop: 3 }}>首周 {fmt(albumCard.firstWeek)}（占总量 {Math.round(albumCard.openingRatio * 100)}%）· 总销量 {fmt(albumCard.totalUnits)} · 在榜 {albumCard.weeksOnChart} 周 · 最高 #{albumCard.peak ?? '—'}</div></div>
            <div><div className="row between tiny"><span className="muted">④ 时代影响（随年份/长尾/纪念累积）</span><span className="mono b">{albumCard.impact}</span></div><Bar value={albumCard.impact} color="#5a3485" /><div className="tiny muted" style={{ marginTop: 3 }}>{albumCard.legsText} · 长尾倍数 ×{albumCard.legsRatio.toFixed(1)}（总销量/首周）</div></div>
          </div>
          <div className="notice small">首周销量 = 热度/死忠/营销；总销量 = 首周 + 长尾（质量/口碑/深曲/流媒体磨榜）；媒体乐评与销量可背离。当前判定：{albumCard.legsText}；「好专辑」主要看艺术质量、口碑与时间检验，商业是另一种成功。</div>
        </div>
      )}
      {!isSingle && !isEditionPage && <AlbumPromoLinkCard s={s} rel={rel} />}
      {(() => {
        const legacy: any[] = isSingle && (rel.mvList ?? []).length === 0 && rel.mvPlan?.officialReleased
          ? [{ id: 'legacy-mv', trackTitle: rel.title, style: rel.mvPlan.style ?? '—', tier: rel.mvPlan.officialTier ?? 2, quality: rel.mvPlan.officialQuality ?? 0, cost: 0, views: rel.mvPlan.views ?? 0, absWeek: rel.mvPlan.officialAbsWeek ?? rel.releaseAbsWeek, year: rel.releaseYear, week: 0, lead: true }]
          : [];
        const showcase: any[] = [
          ...(rel.mvList ?? []).map((m) => ({ ...m, fromTitle: rel.title, isOwn: true })),
          ...legacy.map((m) => ({ ...m, fromTitle: rel.title, isOwn: true })),
          ...(rel.kind === 'album' ? s.releases.filter((r) => r.kind === 'single' && r.projectId === rel.projectId && r.launched && r.id !== rel.id)
            .flatMap((sr) => (sr.mvList ?? []).filter((m) => !m.isLyric).map((m) => ({ ...m, fromTitle: sr.title, isOwn: false, sourceRelId: sr.id }))) : []),
        ].sort((a, b) => (b.absWeek ?? 0) - (a.absWeek ?? 0));
        if (showcase.length === 0) return null;
        return (
          <div className="card" style={{ marginBottom: 14 }}>
            <div className="card-title">🎬 音乐录影带（MV） <span className="more">共 {showcase.length} 支 · 点击 <b>{fmtNum(showcase.reduce((t, m) => t + (m.views ?? 0), 0))}</b> 次{rel.kind === 'album' ? ' · 含专辑曲目预拍/补拍与同企划单曲 MV' : ''}</span></div>
            <div className="grid g3" style={{ gap: 8 }}>
              {showcase.map((m) => (
                <div key={m.id} className="card flat" style={{ padding: '8px 10px', cursor: !m.isOwn && m.sourceRelId ? 'pointer' : 'default', borderLeft: `3px solid ${m.isLyric ? '#8b7a5b' : m.tier >= 3 ? '#b5442c' : '#2f6f68'}` }} title={!m.isOwn ? `来自同企划单曲《${m.fromTitle}》，点击打开该单曲页` : ''} onClick={() => { if (!m.isOwn && m.sourceRelId) useStore.getState().openWork(m.sourceRelId); }}>
                  <div className="row wrap" style={{ gap: 5 }}>
                    <b className="small">《{m.trackTitle}》</b>
                    {m.isLyric ? <span className="chip" style={{ fontSize: 10 }}>歌词版先导</span> : <span className={`chip ${m.tier >= 3 ? 'red' : 'green'}`} style={{ fontSize: 10 }}>{mvTierDef(m.tier).name}</span>}
                    {m.lead && !m.isLyric && <span className="chip gold" style={{ fontSize: 10 }}>主打 MV</span>}
                    {!m.isOwn && <span className="chip blue" style={{ fontSize: 10 }}>单曲《{m.fromTitle}》</span>}
                  </div>
                  <div className="tiny muted" style={{ marginTop: 3 }}>风格：{m.style || '—'} · 质量 {m.quality} 分 · 点击 <b>{fmtNum(m.views ?? 0)}</b></div>
                  <div className="tiny muted">{m.year} 年{m.week ? `第 ${m.week} 周` : ''}上线{m.note ? ` · ${m.note}` : ''}</div>
                </div>
              ))}
            </div>
            {rel.kind === 'album' && <div className="tiny muted" style={{ marginTop: 6 }}>还没有 MV 的曲目可在下方「🛠️ 发行与操作 → 🎬 MV 制作」里选歌、选风格与预算档位补拍；未发行前可在筹备向导里预拍。</div>}
          </div>
        );
      })()}
        {(() => {
          const proj = s.projects.find((p) => p.id === rel.projectId);
          const tracks = proj?.tracks ?? [];
          const last8 = hist.slice(-8);
          const maxU = Math.max(1, ...last8.map((h) => h.units));
          const compactN = (v: number) => v >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `${(v / 1e3).toFixed(1)}k` : `${Math.round(v)}`;
          // 美国本土累计收入 = 作品累计总收入 − 各海外市场累计收入（r99：此前美国行只显示本周收入，缺累计收入）
          const overseasCumRev = REGIONS.reduce((t, rd) => t + (rel.regionCumRevenue?.[rd.id] ?? 0), 0);
          const usCumRev = Math.max(0, (rel.totalRevenue ?? 0) - overseasCumRev);
          const regRows = REGIONS.map((rd) => {
            const r = (m.regions ?? []).find((x) => x.id === rd.id);
            const released = isReleasedOverseas(rel, rd.id);
            return {
              id: rd.id, name: rd.name, flag: rd.flag, released,
              units: r?.units ?? 0, eqUnits: r?.equivalentUnits ?? r?.units ?? 0, revenue: r?.revenue ?? 0,
              cumUnits: rel.regionCumUnits?.[rd.id] ?? 0,
              cumRev: rel.regionCumRevenue?.[rd.id] ?? 0,
              rpos: rel.regionChartPos?.[`${rd.id}:${isSingle ? 'single' : 'album'}`] ?? null,
            };
          });
          const regWeekEq = regRows.reduce((t, r) => t + (r.released ? r.eqUnits : 0), 0);
          return (
            <>
              {last8.length > 0 && (
                <div className="card" style={{ marginBottom: 14 }}>
                  <div className="card-title">📊 最近 {last8.length} 周销量 <span className="more">合计 {fmtNum(last8.reduce((t, h) => t + h.units, 0))}{tracks.length > 0 ? ` · 曲目 ${(rel.kind === 'single' ? (rel.trackIds?.length || 1) : tracks.length)} 首（完整曲目见「发行与操作」）` : ''}</span></div>
                  <div className="sales-bars" style={{ height: 150 }}>
                    {last8.map((h, i) => (
                      <div key={i} className="sales-bar-col" title={`${h.year}·W${h.week}：销量 ${fmtNum(h.units)}${(h.clubUnits ?? 0) > 0 ? `（含唱片俱乐部 ${fmtNum(h.clubUnits ?? 0)} 张）` : ''} · 名次 ${h.singlePos ? '#' + h.singlePos : h.albumPos ? '#' + h.albumPos : 'OUT'}`}>
                        <span className="sales-bar-val">{compactN(h.units)}</span>
                        <div className="sales-bar-track"><div className="sales-bar-fill" style={{ height: `${Math.max(4, (h.units / maxU) * 100)}%` }} /></div>
                        <span className="sales-bar-label">W{h.week}</span>
                      </div>
                    ))}
                  </div>
                  <div className="tiny muted" style={{ marginTop: 6 }}>柱高 = 当周销量；悬停可看具体周次、销量与名次。完整每周点数与财务见「走势与数据」。</div>
                </div>
              )}
              <div className="card" style={{ marginBottom: 14 }}>
                <div className="card-title">🌍 全球区域表现 <span className="more">发行地区：🇺🇸 美国本土{overseasRegionsOf(rel).length ? ` + ${overseasRegionsOf(rel).map((id) => REGIONS.find((r) => r.id === id)?.name ?? id).join('、')}` : '（仅美国）'} · 美国榜/RIAA 口径 + 各市场当地榜、销量与收入</span></div>
                <div style={{ overflowX: 'auto' }}>
                  <table className="plain">
                    <thead><tr><th>地区</th><th className="right">本周销量{equivEra ? '（纯 / 等效）' : ''}</th><th className="right">{equivEra ? '累计等效销量' : '累计销量'}</th><th className="right">累计收入</th><th className="right">当地榜位</th></tr></thead>
                    <tbody>
                      <tr>
                        <td><b>🇺🇸 美国</b> <span className="tiny muted">· 美国榜 / RIAA 认证口径</span></td>
                        <td className="right mono">{fmtNum(m.units)}{equivEra ? ` / ${fmtNum(m.equivalentUnits ?? m.units)}` : ''}</td>
                        <td className="right mono b" title={equivEra ? `纯销量 ${fmtNum(selfPureUnits)}（实体+数字+俱乐部，不含流媒体折算）` : undefined}>{fmtNum(selfUnits)}</td>
                        <td className="right mono b">{fmtMoney(usCumRev)} <span className="tiny muted">本周 {fmtMoney(m.revenue)}</span></td>
                        <td className="right mono b">{pos ? `#${pos}` : rel.recurrent ? 'Recurrent' : '—'} <span className="tiny muted">最高 #{peak ?? '—'}</span></td>
                      </tr>
                      {regRows.map((r) => (
                        <tr key={r.id} style={r.released ? undefined : { opacity: 0.55 }}>
                          <td>{r.flag} {r.name} <span className="tiny muted">· {r.released ? '海外已发行' : '未在该地区发行'}</span></td>
                          {r.released ? (
                            <>
                              <td className="right mono">{fmtNum(r.units)}{equivEra ? ` / ${fmtNum(r.eqUnits)}` : ''}</td>
                              <td className="right mono b">{fmtNum(r.cumUnits)}</td>
                              <td className="right mono">{fmtMoney(r.cumRev)}</td>
                              <td className="right mono">{r.rpos ? `#${r.rpos}` : '—'}</td>
                            </>
                          ) : (
                            <td colSpan={4} className="center tiny muted">未发行 · 可在「发行档案 → 海外营销」付费追加发行</td>
                          )}
                        </tr>
                      ))}
                      <tr className="total-row">
                        <td><b>🌍 所有地区合计</b> <span className="tiny muted">· 美国 + 全部海外地区</span></td>
                        <td className="right mono b">{fmtNum(m.units + regRows.reduce((t, r) => t + (r.released ? r.units : 0), 0))}{equivEra ? ` / ${fmtNum((m.equivalentUnits ?? m.units) + regWeekEq)}` : ''}</td>
                        <td className="right mono b">{fmtNum(selfUnits + regRows.reduce((t, r) => t + (r.released ? r.cumUnits : 0), 0))}</td>
                        <td className="right mono b">{fmtMoney(rel.totalRevenue)}</td>
                        <td className="right mono b">{pos ? `#${pos}` : rel.recurrent ? 'Recurrent' : '—'} <span className="tiny muted">美国榜</span></td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <div className="tiny muted" style={{ marginTop: 6 }}>未发行的海外地区不产生销量、流媒体与当地榜单成绩；海外销量不计入美国榜与 RIAA 认证，只计收入与当地榜单。{equivEra ? '流媒体年代（单曲 2013+ / 专辑 2014+）累计为等效销量：单曲 = 纯销量 + 点播音频流/100 或 150；专辑 = 纯销量（含俱乐部）+ TEA + SEA；每周海外地区同时显示纯销量 / 等效销量。' : '当前为纯销量年代（尚无流媒体折算），销量 = 实体 + 数字（+ 专辑俱乐部）。'}各地区累计越接近当地发行年名义上限越卖不动（自然饱和渐近衰减，不到顶硬停归零）；电台时代实体单曲名义上限极低（美国 1999 约 150 万 → 2004 约 20 万张），不可能卖出千万实体单曲。专辑里的不同曲风曲目可分别打单：各市场会按当地最吃香的曲风计算需求与榜单风向。</div>
              </div>
            </>
          );
        })()}
      <WorkTrackListCard s={s} rel={rel} />
      </>)}

      {tab === 'charts' && (
        <div className="card">
          <div className="card-title">📈 榜单走势与销量（详细） <span className="tiny muted" style={{ fontWeight: 400 }}>· 点击曲线弹出「每周点数与情况」</span>
            <span className="more row" style={{ gap: 4 }}>
              {([[12, '近 12 周'], [26, '近 26 周'], [52, '近 52 周'], [0, '全部']] as const).map(([n, label]) => (
                <button key={n} className={`btn tiny ${trendN === n ? 'dark' : 'ghost'}`} onClick={() => setTrendN(n)}>{label}</button>
              ))}
            </span>
          </div>
          {(() => {
            const rows = trendN === 0 ? hist : hist.slice(-trendN);
            const labels = rows.map((h) => `${h.year}·W${h.week}`);
            const posVals = rows.map((h) => (isSingle ? (h.singlePos ?? null) : (h.albumPos ?? null)));
            const hasPos = posVals.some((v) => v != null);
            const unitsVals = rows.map((h) => Math.round(h.units));
            const streamVals = rows.map((h) => Math.round(h.streamsTotal ?? 0));
            const hasStream = streamVals.some((v) => v > 0);
            const revVals = rows.map((h) => Math.round(h.revenue));
            const profitVals = rows.map((h) => Math.round(h.profit));
            const heatVals = rows.map((h) => Math.round(h.heat ?? 0));
            if (rows.length <= 1) return <div className="empty">数据不足：推进周并配合宣传投放后这里会出现名次、销量、收入与利润的详细走势图。</div>;
            return (
              <>
                <div className="section-label" style={{ marginTop: 2 }}>🏆 榜单名次走势（越靠上名次越高 · 1 名在最上方）</div>
                {hasPos ? (
                  <TrendChart
                    labels={labels} height={140} invertY yMinZero={false} weeksOnChart={rel.weeksOnChart} onOpen={() => setWeeklyOpen(true)}
                    series={[{ name: isSingle ? 'Hot 100 名次' : '专辑榜名次', color: '#b5442c', values: posVals, rank: true, fmt: (v) => `#${Math.round(v)}` }]}
                    valueFmt={(v) => `#${Math.round(v)}`} rightFmt={(v) => `#${Math.round(v)}`}
                    emptyText="尚未上榜：推进周并配合宣传投放后这里会出现名次曲线。"
                  />
                ) : <div className="tiny muted" style={{ marginBottom: 8 }}>尚未上榜：推进周并配合宣传投放后这里会出现名次曲线（下方可先看作品热度走势）。</div>}
                <div className="section-label">🔥 作品热度走势（越靠上越热 · 0–100 分）</div>
                <TrendChart
                  labels={labels} height={120} yMax={100} onOpen={() => setWeeklyOpen(true)}
                  series={[{ name: '作品热度', color: '#c08a2e', values: heatVals, area: true, fmt: (v) => `${Math.round(v)}/100` }]}
                  valueFmt={(v) => `${Math.round(v)}`} rightFmt={(v) => `${Math.round(v)}`}
                  emptyText="尚未有热度记录。"
                />
                <div className="section-label">📀 周销量与流媒体</div>
                <TrendChart
                  labels={labels} height={138} onOpen={() => setWeeklyOpen(true)}
                  series={hasStream ? [
                    { name: isSingle ? '周销量（实体+数字）' : '周销量（纯销量）', color: '#2f6f68', values: unitsVals, area: true },
                    { name: '周流媒体播放', color: '#5a3485', values: streamVals, axis: 'right' },
                  ] : [{ name: '周销量', color: '#2f6f68', values: unitsVals, area: true }]}
                  valueFmt={(v) => fmtNum(v)} rightFmt={(v) => fmtNum(v)}
                />
                <div className="section-label">💰 周收入与利润{isSingle ? '（右轴：电台听众 M）' : ''}</div>
                <TrendChart
                  labels={labels} height={138} onOpen={() => setWeeklyOpen(true)}
                  series={isSingle ? [
                    { name: '周收入', color: '#c08a2e', values: revVals, area: true, fmt: (v) => fmtMoney(v) },
                    { name: '周利润', color: '#2e7b5c', values: profitVals, fmt: (v) => fmtMoney(v) },
                    { name: '电台听众 (M)', color: '#3b6fb0', values: rows.map((h) => Math.round((h.airplay ?? 0) * 10) / 10), axis: 'right', dashed: true, fmt: (v) => `${v.toFixed(1)}M` },
                  ] : [
                    { name: '周收入', color: '#c08a2e', values: revVals, area: true, fmt: (v) => fmtMoney(v) },
                    { name: '周利润', color: '#2e7b5c', values: profitVals, fmt: (v) => fmtMoney(v) },
                  ]}
                  valueFmt={(v) => fmtMoney(v)} rightFmt={(v) => `${v.toFixed(1)}M`}
                />
              </>
            );
          })()}
          <div className="grid g4" style={{ marginTop: 12, gap: 8 }}>
            <Kpi k={equivEra ? '累计等效销量' : '累计总销量'} v={fmtNum(selfUnits)} s={equivEra ? `含流媒体折算${rel.totalClubUnits ? '与俱乐部' : ''} · 其中纯销量 ${fmtNum(selfPureUnits)}` : '实销 + 数字等销量单位'} />
            <Kpi k="本周销量" v={fmtNum(m.units)} s={`实体 ${fmtNum(m.physicalUnits)} · 数字 ${fmtNum(m.digitalUnits)}${(m.clubUnits ?? 0) > 0 ? ` · 俱乐部 ${fmtNum(m.clubUnits ?? 0)}` : ''}`} />
            {isSingle ? <Kpi k="本周等效销量" v={fmtNum(m.equivalentUnits ?? m.units)} s={`纯销量 ${fmtNum(m.units)} + 流媒体折算${relYear >= 2013 ? '（点播音频流 ÷100 或 150）' : '（2013 年前不计流媒体）'}`} /> : <Kpi k="本周等效销量" v={fmtNum(m.equivalentUnits ?? m.chartUnits ?? m.units)} s={`榜单消费量 ${fmtNum(m.chartUnits ?? 0)} · TEA ${fmtNum(m.tea ?? 0)} · SEA ${fmtNum(m.sea ?? 0)}${(m.clubUnits ?? 0) > 0 ? ` · 俱乐部 ${fmtNum(m.clubUnits ?? 0)} 张` : ''}${relYear >= 2014 ? '' : '（2014 年前不计流媒体折算）'}`} />}
            <Kpi k="认证进度" v={`${Math.round(cert.progress * 100)}%`} s={`当前 ${cert.label} · 认证单位 ${fmtNum(cert.units)}`} />
          </div>
          <div className="row wrap" style={{ gap: 8, marginTop: 12, alignItems: 'center' }}>
            <button className="btn primary" disabled={hist.length === 0} onClick={() => setWeeklyOpen(true)}>📅 点开查看每周点数与情况（共 {hist.length} 周）→</button>
            <span className="tiny muted">点击上方任意走势图曲线 / 数据点，或在走势图右侧序列上点一下，会弹出另一个菜单：每周点数、名次、销量、流媒体、电台、收入与利润明细。</span>
          </div>
        </div>

      )}
      {tab === 'media' && (isSingle ? (
          <div className="grid g3" style={{ gap: 14, alignItems: 'start' }}>
            <div className="card">
              <div className="card-title">🎧 收听情况（流媒体）</div>
              <div className="grid g2" style={{ gap: 8 }}>
                <Kpi k="累计总播放" v={fmtStreams(selfStreams)} s="官方音频 + 视频等全平台累计" />
                <Kpi k="本周播放" v={fmtStreams(m.streamsTotal)} s={`付费 ${fmtStreams(m.streamsPaid)} · 广告 ${fmtStreams(m.streamsAd)}`} />
                <Kpi k="被动 / 视频本周" v={`${fmtStreams(m.streamsProgrammed)} / ${fmtStreams(m.streamsVideo)}`} s="程序化电台播放 / 视频平台播放" />
                <Kpi k="等效流媒体单位" v={fmtNum(m.streamsWeighted)} s="按当前年代规则折算" />
              </div>
              {m.platforms && m.platforms.length > 0 && (
                <table className="plain" style={{ marginTop: 10 }}>
                  <thead><tr><th>平台（本周）</th><th className="right">播放量</th><th className="right">收入</th></tr></thead>
                  <tbody>{m.platforms.map((p) => <tr key={p.id}><td>{p.name}</td><td className="right mono">{fmtNum(p.streams)}</td><td className="right mono">{fmtMoney(p.revenue)}</td></tr>)}</tbody>
                </table>
              )}
            </div>
            <div className="card">
              <div className="card-title">🎬 MV 点击量 <span className="more">官方 MV / 视频流媒体</span></div>
              <div className="grid g3" style={{ gap: 8 }}>
                <Kpi k="MV 累计点击" v={fmtNum(rel.totalVideoStreams ?? 0)} s="官方 MV 累计观看" />
                <Kpi k="本周 MV 点击" v={fmtNum(m.streamsVideo ?? 0)} s="本周视频流播放" />
                <Kpi k="视频折算收入" v={fmtMoney((m.platforms ?? []).filter((p) => ['youtube', 'vevo', 'tiktok'].includes(p.id)).reduce((t, p) => t + p.revenue, 0))} s="YouTube/Vevo/TikTok 周收入" />
              </div>
              <div className="notice small" style={{ marginTop: 8 }}>MV 分档位（无 MV / 低预算 DIY / 标准 / 高预算 / 顶级大片）与「歌词版先导 → 正式 MV 压后（期待值兑现/反噬）→ 现场接棒」路线见本页下方「作品扩展」面板；此处展示 MV 累计点击量、周视频播放与视频平台收入。</div>
            </div>
            <div className="card">
              <div className="card-title">📻 电台表现 <span className="more">逐台明细与拍台见「📻 电台拍台」页签</span></div>
              <div className="grid g3" style={{ gap: 8 }}>
                <Kpi k="累计电台听众" v={`${(rel.totalAirplay ?? 0).toFixed(0)} M`} s="人次（百万）" />
                <Kpi k="本周听众" v={`${(m.airplay ?? 0).toFixed(1)} M`} s={`约合电台点数 ${fmtNum((m.breakdown ?? []).find((b) => b.key === 'airplay')?.points ?? 0)}`} />
                <Kpi k="电台 momentum" v={`${(rel.radioMomentum * 100).toFixed(0)}%`} s={artist?.radioBanWeeks ? `📵 封杀剩余 ${artist.radioBanWeeks} 周` : '需数周累积，停投回落'} />
              </div>
              <div style={{ marginTop: 8 }}><Bar value={Math.min(100, rel.radioMomentum * 80)} color="#2f6f68" /></div>
              <div className="row wrap" style={{ gap: 6, marginTop: 10 }}>
                <span className="chip">在播 {activeStations} 家</span>
                <span className="chip">本周拍台 {radioLog?.visits ?? 0} 家</span>
                <span className="chip">新增加播 {radioLog?.adds ?? 0} 家</span>
                {radioPlan && <span className="chip gold">本周已付费预约：{radioPlan.label}</span>}
              </div>
              <div className="row wrap" style={{ gap: 6, marginTop: 10 }}>
                <button className="btn primary small" onClick={() => setTab('radio')}>📻 点开电台：拍台 &amp; 逐台表现 →</button>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid g2" style={{ gap: 14, alignItems: 'start' }}>
            <div className="card">
              <div className="card-title">📝 乐评</div>
              {rel.review ? (
                <>
                  <div className="row" style={{ gap: 12, alignItems: 'flex-end' }}>
                    <div><div className="tiny muted">媒体评分</div><span style={{ fontFamily: 'var(--font-d)', fontSize: 34, fontWeight: 800 }}>{rel.review.mediaScore}</span><span className="small muted"> / 100</span> <span className="chip green">{rel.review.mediaLabel}</span></div>
                    <div><div className="tiny muted">用户评分</div><span style={{ fontFamily: 'var(--font-d)', fontSize: 24, fontWeight: 800 }}>{rel.review.userScore.toFixed(1)}</span><span className="small muted"> / 10</span> <span className="chip gold">{rel.review.userLabel}</span></div>
                  </div>
                  <div className="row" style={{ gap: 8, marginTop: 10 }}><div className="grow"><Bar value={rel.review.mediaScore} color="#b5442c" /></div><span className="tiny muted">媒体</span></div>
                  <div className="row" style={{ gap: 8, marginTop: 4 }}><div className="grow"><Bar value={rel.review.userScore * 10} color="#c08a2e" /></div><span className="tiny muted">用户</span></div>
                  <div className="notice small" style={{ marginTop: 10 }}>“{rel.review.quote}”<div className="tiny muted" style={{ marginTop: 4 }}>—— {rel.review.outlet}</div></div>
                  <div className="tiny muted" style={{ marginTop: 6 }}>乐评影响公众口碑、格莱美学院分、品牌与巡演；精选集媒体评分偏低，重制/纪念版会单独新增版本重评。</div>
                </>
              ) : <div className="empty">该专辑尚未生成评分。</div>}
            </div>
            <div className="card">
              <div className="card-title">🏅 专辑荣誉</div>
              {albHon && (
                <div className="row wrap" style={{ gap: 6, marginBottom: 8 }}>
                  <span className="chip">曲目入榜 {albHon.chartedTracks}/{albHon.trackTotal}</span>
                  {albHon.no1 > 0 && <span className="chip red">👑 冠军单曲 ×{albHon.no1}</span>}
                  {albHon.top3 > 0 && <span className="chip purple">Top 3 ×{albHon.top3}</span>}
                  {albHon.top5 > 0 && <span className="chip blue">Top 5 ×{albHon.top5}</span>}
                  {albHon.top10 > 0 && <span className="chip green">Top 10 ×{albHon.top10}</span>}
                  {albHon.badges.map((b) => <span key={b.id} className={`chip ${b.tone}`} title={b.title}>{b.label}</span>)}
                  {albHon.badges.length === 0 && <span className="tiny muted">称号：全专入榜（全部曲目进 Hot 100）、一专 N 冠、一专 N 首 Top 3 / Top 5 / Top 10——达成后自动点亮（专辑曲目可凭下载/流媒体自行入榜）。</span>}
                </div>
              )}
              <div className="row wrap" style={{ gap: 6 }}>
                {honors.yearRanks.length === 0 && honors.decadeRanks.length === 0 && <span className="tiny muted">尚未进入年榜 Top 100（单曲）/ Top 200（专辑）或十年榜；每个跨年榜期独立累计并永久保留。</span>}
                {honors.yearRanks.map((y, i) => <span key={i} className="chip gold" title={y.periodLabel ? `榜期：${y.periodLabel}` : undefined}>{y.year} 年{eraForYear(y.year)[y.kind === 'single' ? 'singleChartName' : 'albumChartName']}年榜 #{y.pos}{y.status === 'live' ? '（进行中）' : y.status === 'pending' ? '（已截榜）' : ''}</span>)}
                {honors.decadeRanks.map((d, i) => <span key={i} className="chip purple">{d.decade}s 十年榜 #{d.pos}</span>)}
              </div>
            </div>
          </div>
        ))}

      {tab === 'radio' && isSingle && <RadioPromoPanel rel={rel} />}
      {tab === 'discovery' && <StreamingPanel rel={rel} />}

      {tab === 'finance' && (
      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 14 }}>
        <div className="card">
          <div className="card-title">💰 成本 / 收入 / 盈利（全成本口径 r81）</div>
          <div className="grid g4" style={{ gap: 8 }}>
            <Kpi k="累计收入" v={fmtMoney(rel.totalRevenue)} s={`本周 ${fmtMoney(m.revenue)}`} />
            <Kpi k="累计全成本" v={fmtMoney(fullPL.totalCost)} s={`运营 ${fmtMoney(fullPL.releaseOpsCost)} · 版税 ${fmtMoney(fullPL.royaltyCost)} · 录制分摊 ${fmtMoney(fullPL.productionCost)}`} />
            <Kpi k="累计盈利（全成本）" v={fmtMoney(profit)} tone={profit >= 0 ? 'good' : 'bad'} s={rel.totalRevenue > 0 ? `全成本利润率 ${(fullPL.margin * 100).toFixed(1)}%` : '—'} />
            <Kpi k="累计应计版税" v={fmtMoney(fullPL.royaltyCost)} s={artist ? `艺人 ${(artist.contract.royalty * 100).toFixed(1)}% 全额计提 + 词曲 / 制作人；现金已付 ${fmtMoney(rel.totalRoyalties)}` : ''} />
          </div>
          <div className="kv" style={{ marginTop: 10 }}>
            <span className="k">本周收入拆解</span><span className="v small">销量 {fmtMoney(m.revenue - ((m.platforms ?? []).reduce((t, p) => t + p.revenue, 0)))} · 流媒体/平台 {fmtMoney((m.platforms ?? []).reduce((t, p) => t + p.revenue, 0))}</span>
            <span className="k">海外部分（计收入，不计美国榜）</span><span className="v small">周销量 {fmtNum(m.overseasUnits ?? 0)} · 周收入 {fmtMoney(m.overseasRevenue ?? 0)}</span>
            <span className="k">本周运营利润</span><span className="v" style={{ color: m.profit >= 0 ? 'var(--good)' : 'var(--bad)' }}>{fmtMoney(m.profit)}</span>
            <span className="k">全成本回本进度</span><span className="v">{fullPL.totalCost > 0 ? `${Math.min(100, Math.round((rel.totalRevenue / fullPL.totalCost) * 100))}%` : '—'}</span>
          </div>
          <div className="tiny muted" style={{ marginTop: 8, lineHeight: 1.6 }}>
            <b>口径说明（r81）：</b>全成本 = 发行期运营（制造 / 宣传 / 发行履约 / 8% 厂牌运营分摊 / MV·拍台·收藏版等直接支出）+ <b>应计版税</b>（艺人版税按全额计提，不因预付金 recoup 抵扣而消失；含词曲池与制作人点数）+ <b>录制分摊</b>（企划前期制作 / 周录制 / 母带成本按同企划已上线作品均摊）。本周运营利润仍是单周现金/运营口径，不含前期录制摊销；公司总部固定开销（员工薪资 / 租金 / 未回收预付坏账）只在公司级周报体现，因此单张全成本利润率通常高于公司整体营业利润率，热门作品也可能更高、失败作品可为负。
          </div>
        </div>
        <div className="card">
          <div className="card-title">{isSingle ? '🏆 奖项、年榜 / 十年榜 / 历史总榜' : '📊 年榜 / 十年榜记录'}</div>
          {isSingle && (
            <>
              <div className="section-label" style={{ marginTop: 0 }}>奖项与荣誉</div>
              <div className="row wrap" style={{ gap: 5 }}>
                {honors.awards.length === 0 && <span className="tiny muted">暂未获奖或暂无年榜冠军；格莱美/VMA/AMA 每年年末颁发后自动归档到这里。</span>}
                {honors.awards.map((a, i) => <span key={i} className="chip gold" title={a.detail}>🏆 {a.year} {a.body} · {a.category}</span>)}
                {rel.weeksAtNo1 > 0 && <span className="chip red">👑 {era.singleChartName} 冠军 ×{rel.weeksAtNo1} 周</span>}
              </div>
            </>
          )}
          <div className="section-label">年榜</div>
          <div className="row wrap" style={{ gap: 5 }}>
            {honors.yearRanks.length === 0 && <span className="tiny muted">尚未进入年榜 Top 100（单曲）/ Top 200（专辑）。Billboard 式榜期按上年 45–52 周 + 本年 1–44 周累计，跨年热单会连续出现在多个年份的年榜；第 101 名（单曲）/ 第 201 名（专辑）及以后不显示；已归档年份永久保留。</span>}
            {honors.yearRanks.map((y, i) => <span key={i} className="chip gold" title={y.periodLabel ? `榜期：${y.periodLabel}` : undefined}>{y.year} 年{eraForYear(y.year)[y.kind === 'single' ? 'singleChartName' : 'albumChartName']}年榜 #{y.pos}{y.status === 'live' ? '（进行中）' : y.status === 'pending' ? '（已截榜）' : ''}（{fmtPoints(y.points ?? 0)} 点）</span>)}
          </div>
          <div className="section-label">十年榜</div>
          <div className="row wrap" style={{ gap: 5 }}>
            {honors.decadeRanks.length === 0 && <span className="tiny muted">尚未进入已归档十年榜（每十年末归档）。</span>}
            {honors.decadeRanks.map((d, i) => <span key={i} className="chip purple">{d.decade}s 十年榜 #{d.pos} / {d.entries}</span>)}
          </div>
          {isSingle && (
            <>
              <div className="section-label">历史总榜（1958 年起 · 跨年代加权累计）</div>
              {/* r1020：荣誉只显示进入历史总榜前 100 的作品，100 名开外不再展示 */}
              {honors.allTime && honors.allTime.rank <= 100 ? <span className="chip gold">🏛️ 历史总榜 第 {honors.allTime.rank} 名 / 共 {honors.allTime.total} 首（{fmtPoints(honors.allTime.entry.totalPoints)} 分 · 1958 前单曲不计入）</span> : <span className="tiny muted">仅进入历史总榜前 100 才显示（1958 年前单曲不计入历史总榜）。</span>}
            </>
          )}
          {!isSingle && <div className="tiny muted" style={{ marginTop: 8 }}>专辑页展示：销量与榜单、乐评与荣誉、曲目列表、MV、成本收入盈利与认证；奖项/收听/电台明细不在此页单列。</div>}
        </div>
      </div>
      )}

      {tab === 'ops' && (<>
      {coverEdit && (
        <div className="card" style={{ marginBottom: 14 }}>
          <div className="card-title">🎨 自定义封面 <span className="more">16 配色 × 12 图案 × 4 字体 × 4 形状 + 上传图片 · 实时生效</span></div>
          <CoverDesigner cover={rel.cover} onChange={(c) => { perform((d) => updateReleaseMetaAction(d, rel.id, { cover: c })); }} title={rel.title} artist={artist?.name} genre={rel.genre} year={rel.releaseYear} />
          <div className="row" style={{ marginTop: 8 }}><button className="btn small" onClick={() => setCoverEdit(false)}>收起封面编辑器</button></div>
        </div>
      )}

      <CollectorEditionsCard rel={rel} />

      <WorkExtrasPanel rel={rel} onEditCover={() => { setCoverEdit(true); }} />

      <WorkTrackListCard s={s} rel={rel} />

      {/* 版本谱系 */}
      <div className="card">
        <div className="card-title">🧬 版本谱系 <span className="more">Remaster 重制版与 Maxi Remix / 返工记录并入原版；豪华版 / 现场版 / 周年纪念版的销量 · 榜单 · 认证数据并入原版（仅保留版本自身每周明细与配置）</span></div>
        <div className="list-row">
          <span className="chip gold">原版</span>
          <div className="grow small"><b>{rel.title}</b> · {rel.releaseYear} 年发行 · {GENRE_MAP[rel.genre]?.name} · 成绩主条目{rel.versions && rel.versions.length > 0 ? `（含 ${rel.versions.length} 次返工并入）` : ''}</div>
        </div>
        {(rel.versions ?? []).map((v, i) => (
          <div key={i} className="list-row">
            <span className={`chip ${v.type === 'remaster' ? 'blue' : v.type === 'anniversary' ? 'gold' : 'red'}`}>{v.type === 'remaster' ? 'Remaster 重制版' : v.type === 'anniversary' ? '纪念版' : '返工'} · {v.label}</span>
            <div className="grow small">{v.year} 年第 {v.week} 周 · {v.note} · 追加成本 {fmtMoney(v.cost)}<div className="tiny muted">销量/榜单/认证/成本收入全部累计到原版，不另开作品页。</div></div>
          </div>
        ))}
        {children.map((c) => (
          <div key={c.id} className="list-row">
            <span className="chip blue">{c.editionType === 'deluxe' ? '豪华版' : c.editionType === 'live' ? '现场版' : c.editionType === 'anniversary' ? '周年纪念版' : '版本'}</span>
            <div className="grow small"><b>{c.title}</b> · {c.releaseYear} 年 · 本版本累计销量 {fmtNum((c.history ?? []).reduce((t, h) => t + (h.equivalentUnits ?? h.units ?? 0), 0))}（已并入原版）<div className="tiny muted">特别版本：销量 / 流媒体 / 榜单 / 认证全部计入原版并带动原版回温（不单独上榜）；豪华版还能在自身作品页把附加曲目衍生为混音单曲。</div></div>
            <button className="btn tiny" onClick={() => useStore.getState().openWork(c.id)}>打开 →</button>
          </div>
        ))}
        <div className="tiny muted" style={{ marginTop: 6 }}>说明：冲榜 Maxi Remix（追加混音版本，不算返工）与返工（加 Feat./重拍 MV/全面返工）均已并入原版记录；Remaster 重制版同样并入原版并获永久长尾加成；豪华版 / 现场版 / 周年纪念版保留独立版本页与专属运营，但其销量、流媒体、榜单点数与认证全部并入原版（原版是唯一榜单条目，年榜 / 历史记录 / 认证均按原版合并计算）。</div>
      </div>
      </>)}
      {weeklyOpen && <WeeklyDetailModal rel={rel} artistName={artist?.name ?? ''} onClose={() => setWeeklyOpen(false)} />}
    </div>
  );
}


/* ============================ 每周点数与情况（点击走势图弹出的独立菜单） ============================ */
function WeeklyDetailModal({ rel, artistName, onClose }: { rel: any; artistName: string; onClose: () => void }) {
  const isSingle = rel.kind === 'single';
  const hist: any[] = rel.history ?? [];
  // 数字省略仅限专辑：专辑超过 100 周只显示前 20 周 + 后 20 周；单曲完整显示
  const truncate = !isSingle && hist.length > 100;
  const items: ({ kind: 'row'; h: any } | { kind: 'gap'; omitted: number })[] = !truncate
    ? hist.slice().reverse().map((h) => ({ kind: 'row' as const, h }))
    : [
        ...hist.slice(-20).reverse().map((h) => ({ kind: 'row' as const, h })),
        { kind: 'gap' as const, omitted: hist.length - 40 },
        ...hist.slice(0, 20).reverse().map((h) => ({ kind: 'row' as const, h })),
      ];
  const sumRevenue = hist.reduce((t, h) => t + (h.revenue ?? 0), 0);
  const sumProfit = hist.reduce((t, h) => t + (h.profit ?? 0), 0);
  const sumUnits = hist.reduce((t, h) => t + (h.units ?? 0), 0);
  const sumEq = hist.reduce((t, h) => t + (h.equivalentUnits ?? h.units ?? 0), 0);
  const sumPoints = hist.reduce((t, h) => t + (h.points ?? 0), 0);
  const sumClub = hist.reduce((t, h) => t + (h.clubUnits ?? 0), 0);
  const hasClub = !isSingle && (sumClub > 0 || (rel.totalClubUnits ?? 0) > 0);
  const modalEquivEra = isSingle ? (rel.releaseYear ?? 0) >= 2013 : (rel.releaseYear ?? 0) >= 2014;
  const bestPos = hist.reduce<number | null>((best, h) => { const pos = isSingle ? (h.singlePos ?? null) : (h.albumPos ?? null); if (pos == null) return best; return best == null ? pos : Math.min(best, pos); }, null);
  const onChart = hist.filter((h) => (isSingle ? h.singlePos : h.albumPos) != null).length;
  const m = rel.metrics ?? {};
  return (
    <Modal title={`📅 每周点数与情况 · 《${rel.title}》`} sub={`${artistName} · ${isSingle ? '单曲' : '专辑'} · 共 ${hist.length} 周记录${truncate ? '（专辑超 100 周：显示前 20 周与后 20 周）' : ''}`} icon="📅" size="wide" onClose={onClose}
      footer={<><div className="grow small muted">{modalEquivEra ? `累计：纯销量 ${fmtCompact(sumUnits)} · 等效销量 ${fmtCompact(sumEq)}` : `累计：销量 ${fmtCompact(sumUnits)}`} · 点数 {fmtPoints(sumPoints)} · 收入 {fmtMoney(sumRevenue)} · 利润 {fmtMoney(sumProfit)}</div><button className="btn primary" onClick={onClose}>关闭</button></>}>
      <div className="row wrap" style={{ gap: 6, marginBottom: 10 }}>
        <span className="chip">共 {hist.length} 周记录</span>
        <span className="chip green">在榜 {onChart} 周</span>
        <span className="chip">未上榜 {hist.length - onChart} 周</span>
        <span className="chip gold">最高 #{isSingle ? (rel.peakSingle ?? '—') : (rel.peakAlbum ?? '—')}</span>
        <span className="chip">当前名次：{isSingle ? (rel.lastSinglePos ? `#${rel.lastSinglePos}` : rel.recurrent ? 'Recurrent' : '未上榜') : (rel.lastAlbumPos ? `#${rel.lastAlbumPos}` : rel.recurrent ? 'Recurrent' : '未上榜')}</span>
        <span className="chip">本周点数 {fmtPoints(m.points ?? 0)}</span>
        {hasClub && <span className="chip gold">📬 俱乐部走量累计 {fmtNum(Math.max(sumClub, rel.totalClubUnits ?? 0))} 张（仅计入累计销量与 RIAA 认证，不计入 Billboard 200）</span>}
      </div>
      {hist.length === 0 ? <div className="empty">还没有每周记录：推进一周后这里会记录每周的点数、名次、销量与财务情况。</div> : (
        <div style={{ maxHeight: '54vh', overflowY: 'auto' }}>
          <table className="chart-table">
            <thead>
              <tr>
                <th>周次</th><th className="right">名次</th><th className="right">点数</th><th className="right">纯销量</th><th className="right" title="等效销量 = 纯销量 + 流媒体折算（单曲：点播音频流/100 或 150；专辑：TEA + SEA）">等效销量</th>
                {hasClub && <th className="right">其中俱乐部</th>}
                {isSingle && <><th className="right">流媒体</th><th className="right">电台(M)</th></>}
                {!isSingle && <th className="right" title="来自先行曲蓄水 / 预热与同企划打单曲的销量加成（旧存档无记录显示 —）">打单联动</th>}
                <th className="right">收入</th><th className="right" title="单周运营利润：含当周制造 / 宣传 / 版税现金支出 / 发行履约 / 厂牌分摊；不含前期录制成本摊销与 recoup 抵扣前追补">周运营利润</th><th className="right" title="单周运营利润 ÷ 单周收入">周运营利润率</th>
              </tr>
            </thead>
            <tbody>
              {items.map((it, i) => it.kind === 'gap' ? (
                <tr key={`gap-${i}`}><td colSpan={isSingle ? 10 : hasClub ? 10 : 9} className="center tiny muted">… 中间省略 {it.omitted} 周（专辑超过 100 周仅显示前 20 周与后 20 周）…</td></tr>
              ) : (
                <tr key={`${it.h.absWeek}-${i}`} className={((isSingle ? it.h.singlePos : it.h.albumPos) === 1) ? 'top1' : ''}>
                  <td>{it.h.year}·W{it.h.week}</td>
                  <td className="right mono b">{isSingle ? (it.h.singlePos ? `#${it.h.singlePos}` : <span className="muted" title="当周未上榜">—</span>) : (it.h.albumPos ? `#${it.h.albumPos}` : <span className="muted" title="当周未上榜">—</span>)}</td>
                  <td className="right mono">{fmtPoints(it.h.points ?? 0)}</td>
                  <td className="right mono">{fmtCompact(it.h.units)}{(it.h.clubUnits ?? 0) > 0 ? <span className="tiny muted">（含 {fmtCompact(it.h.clubUnits)}）</span> : null}</td>
                  <td className="right mono">{fmtCompact(it.h.equivalentUnits ?? it.h.units)}</td>
                  {hasClub && <td className="right mono">{(it.h.clubUnits ?? 0) > 0 ? fmtCompact(it.h.clubUnits!) : '—'}</td>}
                  {isSingle && <><td className="right mono">{fmtStreams(it.h.streamsTotal)}</td><td className="right mono">{(it.h.airplay ?? 0).toFixed(1)}</td></>}
                  {!isSingle && (() => {
                    const p = it.h.promoLiftPct ?? 0, f = it.h.funnelLiftPct ?? 0, h = it.h.preHypeLiftPct ?? 0;
                    const tot = p + f + h;
                    return <td className="right mono small" title={`同企划单曲引流 +${p}% · 先行蓄水 +${f}% · 先行预热 +${h}%`}>{tot > 0.05 ? `+${tot.toFixed(1)}%` : '—'}</td>;
                  })()}
                  <td className="right mono">{fmtMoney(it.h.revenue)}</td>
                  <td className="right mono" style={{ color: it.h.profit >= 0 ? 'var(--good)' : 'var(--bad)' }}>{fmtMoney(it.h.profit)}</td>
                  <td className="right mono small">{it.h.revenue > 0 ? `${((it.h.profit / it.h.revenue) * 100).toFixed(0)}%` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="tiny muted" style={{ marginTop: 8 }}>周度数据按时间倒序排列（最新在上）；未上榜周在名次列记为「—」（走势数字里连续未上榜合并为一个 OUT，不逐周重复）。每周点数 = 各指标按 Billboard Hot 100 分项权重换算后整体 ÷150（Talk of the Charts 式百点制：冠军约 200–400 点，&lt;1,000 显示整数、≥1,000 自动 k/m）；销量 / 等效销量 / 流媒体使用 k/m 紧凑单位。</div>
    </Modal>
  );
}

/* r49：曲目列表卡片——作品概览与「发行与操作」都直接显示（含预录 Remix 版单独一行、旧作新收标记、附赠曲目），
 * 单曲页不再只显示「1 首」却没有曲目列表；混音专辑的多首 Mix 也一目了然。 */
function WorkTrackListCard({ s, rel }: { s: GameState; rel: Release }) {
  const { openModal, perform } = useStore();
  const proj = s.projects.find((p) => p.id === rel.projectId);
  // r89：单曲作品（含先行曲 / 后续打单曲）只展示这首歌本身，不再把所属专辑的全部曲目都列进单曲页
  const allProjTracks = proj?.tracks ?? [];
  const tracks = rel.kind === 'single'
    ? (rel.trackIds?.length
      ? allProjTracks.filter((t) => rel.trackIds.includes(t.id))
      : allProjTracks.filter((t) => t.singleReleaseId === rel.id || t.title === rel.title))
    : allProjTracks;
  const isSingleInAlbum = rel.kind === 'single' && !!proj && proj.type !== 'single';
  const bonus = rel.bonusTracks ?? [];
  const br = proj?.bundledRemix;
  const promoClosed = !releasePromoWindow(s, rel).ok;
  const promoEligible = proj?.id === albumPromoProject(s, rel)?.id && !promoClosed;
  if (tracks.length === 0 && !br && bonus.length === 0) return null;
  const genres = new Set(tracks.map((t) => t.genre ?? proj?.genre ?? rel.genre));
  const totalDur = tracks.reduce((t, x) => t + x.durationSec, 0) + (br?.durationSec ?? 0) + bonus.reduce((t, x) => t + x.durationSec, 0);
  return (
    <div className="card" style={{ marginTop: 14, marginBottom: 14 }}>
      <div className="card-title">🎵 曲目列表 <span className="more">{tracks.length}{br ? ' + 预录 Remix 1' : ''}{bonus.length ? ` + 附赠 ${bonus.length}` : ''} 首 · {genres.size} 种曲风 · 总时长约 {Math.round(totalDur / 60)} 分钟{br ? ` · 含预录 Remix 版《${br.title}》` : ''}</span></div>
      {isSingleInAlbum && tracks.length > 0 && (
        <div className="tiny muted" style={{ marginBottom: 8 }}>
          📌 本作是单曲（{rel.singleRole === 'promo' ? '后续打单曲' : rel.singleRole === 'pre' ? '先行单曲' : '单曲'}），只收录《{tracks[0].title}》这一首；所属专辑《{proj!.title}》的其他曲目不属于本单曲。
        </div>
      )}
      {tracks.length === 0 && <div className="tiny muted">本作没有在企划里登记常驻曲目{br ? '，仅含预录 Remix 版' : ''}。</div>}
      <div className="tracklist-grid">
        {tracks.map((t) => {
          const stars = Math.max(1, Math.min(5, Math.round(t.quality / 20)));
          const tg = proj ? trackGenreOf(proj, t) : (t.genre ?? rel.genre);
          const srel = proj ? trackSingleRelease(s, proj, t) : undefined;
          const singled = !!proj && isTrackSingled(s, proj, t);
          const singleTag = t.fromReleaseId ? '' : srel ? (srel.launched ? (srel.singleRole === 'pre' ? '先行单曲' : srel.singleRole === 'promo' ? '后续打单曲' : '已打单') : '单曲已定档') : singled ? '已打单' : '';
          return (
            <div key={t.id} className="tracklist-row">
              <span className="tracklist-no">{t.trackNo}</span>
              <div className="grow" style={{ minWidth: 0 }}>
                <div className="row wrap" style={{ gap: 5 }}>
                  <b className="small">{t.title}</b>
                  {t.feat && <span className="chip purple" style={{ fontSize: 10, padding: '0 5px' }}>🤝 Feat. {t.feat.name}</span>}
                  {t.trackNo === 1 && tracks.length > 1 && <span className="chip gold" style={{ fontSize: 10, padding: '0 5px' }}>标题曲</span>}
                  {t.fromReleaseId && <span className="chip gold" style={{ fontSize: 10, padding: '0 5px' }} title="原为已发行的独立单曲，后来收进这张专辑；原单曲发行与榜单保留">📼 旧作新收（已发单曲）</span>}
                  {t.filler && (t.fillerUnlocked
                    ? <span className="chip gold" style={{ fontSize: 10, padding: '0 5px' }} title="r62：已通过翻红 / 回炉重制扶正，解锁单曲发行资格；不再计入 fillerRatio">🔥 {t.fillerReworked ? '已回炉' : '翻红'} · 可打单</span>
                    : t.fillerGem
                      ? <span className="chip gold" style={{ fontSize: 10, padding: '0 5px' }} title="r69 量产 filler 的 gem 好歌：意外有记忆点，不计入 fillerRatio、更容易自然翻红；未扶正前仍不可打单">✨ filler gem · 未扶正</span>
                      : <span className="chip" style={{ fontSize: 10, padding: '0 5px' }} title="r61/r69 量产 filler：未扶正前不可作为单曲发行；专辑发行后可能自然翻红，或付费回炉重制解锁打单">🎼 filler · 未扶正</span>)}
                  {singleTag && <span className="chip green" style={{ fontSize: 10, padding: '0 5px' }}>{singleTag}</span>}
                  {tg !== rel.genre && <span className="chip blue" style={{ fontSize: 10, padding: '0 5px' }}>{GENRE_MAP[tg]?.name}</span>}
                  {t.spark && <span className={`chip ${t.sparkTier && t.sparkTier >= 2 ? 'gold' : t.sparkTier === -1 ? 'red' : ''}`} style={{ fontSize: 10, padding: '0 5px' }} title={t.sparkNote}>{sparkIcon(t.sparkTier)} {t.spark}</span>}
                </div>
                <div className="tiny muted" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.producerName ? `制作人 ${t.producerName} · ` : ''}{t.note}</div>
              </div>
              {promoEligible && !singled && (!t.filler || t.fillerUnlocked) && (
                <button className="btn tiny primary" style={{ flex: 'none' }} title={`从已发行的《${rel.title}》里选《${t.title}》发后续单曲：进入后续单曲发行方案，上线当周带动专辑热度 +6、3 周销量 +12%、企划蓄水 funnel +3.5%，在榜期间还会持续为专辑引流`} onClick={() => openModal({ type: 'releaseWizard', projectId: proj!.id, kind: 'single', trackId: t.id, lockTrack: true })}>🎵 以此曲打单</button>
              )}
              {promoEligible && !singled && t.filler && !t.fillerUnlocked && (() => {
                const block = fillerReworkBlocker(s, proj!.id, t.id);
                const cost = fillerReworkCost(s, proj!, t);
                return (
                  <button className="btn tiny" style={{ flex: 'none' }} disabled={!!block}
                    title={block ?? `回炉重制：重新编曲并补录人声，质量 / 抓耳 +7–13（上限 86），解锁单曲发行资格；每张专辑最多扶正 3 首 filler（含自然翻红）。花费 ${fmtMoney(cost, false)}、艺人能量 -5`}
                    onClick={() => { if (confirm(`把《${t.title}》回炉重制？\n\n· 花费 ${fmtMoney(cost, false)} · 艺人能量 -5\n· 质量 / 抓耳 +7–13（上限 86）\n· 解锁单曲发行资格（本专最多扶正 3 首 filler，含自然翻红）`)) reportResult(perform((d) => reworkFillerAction(d, proj!.id, t.id)), '已回炉重制'); }}>
                    🎛️ 回炉重制（{fmtMoney(cost)}）
                  </button>
                );
              })()}
              <span className="tiny muted mono">{Math.floor(t.durationSec / 60)}:{String(t.durationSec % 60).padStart(2, '0')}</span>
              <span className="tracklist-stars" title={`质量 ${t.quality} · 抓耳 ${t.hook}`}>{'★'.repeat(stars)}{'☆'.repeat(5 - stars)}</span>
            </div>
          );
        })}
        {br && (() => {
          const stars = Math.max(1, Math.min(5, Math.round(br.quality / 20)));
          return (
            <div key={br.id || 'bundled-remix'} className="tracklist-row">
              <span className="tracklist-no">R</span>
              <div className="grow" style={{ minWidth: 0 }}>
                <div className="row wrap" style={{ gap: 5 }}>
                  <b className="small">{br.title}</b>
                  <span className="chip purple" style={{ fontSize: 10, padding: '0 5px' }}>🎛️ 预录 Remix 版</span>
                  <span className="chip" style={{ fontSize: 10, padding: '0 5px' }}>随单曲发行 · 流媒体 3 周 ×1.12 / 销量 2 周 ×1.06</span>
                </div>
                <div className="tiny muted" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{br.producerName ? `制作人 ${br.producerName} · ` : ''}{br.note}</div>
              </div>
              <span className="tiny muted mono">{Math.floor(br.durationSec / 60)}:{String(br.durationSec % 60).padStart(2, '0')}</span>
              <span className="tracklist-stars" title={`质量 ${br.quality} · 抓耳 ${br.hook}`}>{'★'.repeat(stars)}{'☆'.repeat(5 - stars)}</span>
            </div>
          );
        })()}
        {bonus.map((b, i) => (
          <div key={`bonus-${i}`} className="tracklist-row">
            <span className="tracklist-no">B{i + 1}</span>
            <div className="grow" style={{ minWidth: 0 }}>
              <div className="row wrap" style={{ gap: 5 }}><b className="small">{b.title}</b><span className="chip" style={{ fontSize: 10, padding: '0 5px' }}>附赠曲目</span></div>
              <div className="tiny muted" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{b.note ?? '特别版本附赠曲目'}</div>
            </div>
            <span className="tiny muted mono">{Math.floor(b.durationSec / 60)}:{String(b.durationSec % 60).padStart(2, '0')}</span>
            <span className="tracklist-stars">—</span>
          </div>
        ))}
      </div>
    </div>
  );
}
