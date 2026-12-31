/* 发行相关弹窗：发行向导（项目型单曲/专辑/EP/合集/混音/现场 + MV 预拍）、发行档案（打单/宣传/特别企划/营销/走势/财务/只读或上线前发行方案）——特别版本/精选集/厂牌合辑移至 PlanModals.tsx */
import React, { useEffect, useMemo, useState } from 'react';
import { useStore, reportResult } from '../store';
import type { FormatId, GenreId, Release, SalesPlan, SpecialId, EditionType } from '../game/types';
import { GENRE_MAP } from '../game/genres';
import {
  availableFormats, availableChannels, channelName, channelDesc, channelCost, channelStrength, channelAvailable, formatDemand, nicheFormats,
  availableSpecials, specialCost, specialStrength, formatPrice as eraFormatPrice, FORMAT_MAP, streamRates, dollarScale, refsFor, SPECIAL_MAP,
} from '../game/eras';
import {
  defaultFormats, defaultPricesForFormats, defaultSingleSalesPlan, withheldSingleAirplayAllowed, suggestedUnitPrice, unitCostFor, discTierForDuration, competingPressure,
  suggestCampaign, campaignWeeklyCost, isPhysicalFormat, physicalPriceMult, releaseAvgHook, canCreateEdition, canCreateGreatestHits, canCreateLabelComp, lastReleasePlanPreset, promoTierOf,
  albumFunnelBreakdown, releaseFullyLoadedPL, releaseDateInfo, defaultReleaseWeekday, releasePromoWindow, releasePromoBlocker,
} from '../game/releases';
import { SPECIAL_KINDS, specialStatus, CLUB_CAMPAIGN_WEEKS, CLUB_DECAY } from '../game/specials';
import { STUNTS, STUNT_MAP, STUNT_TIER_LABEL, STUNT_GOAL_LABEL, stuntStatus, stuntSupportsGoal, type StuntGoal } from '../game/stunts';
import { forecastProjectRelease, compareSalesPlans, priceAdvisor, type ReleaseForecast } from '../game/forecast';
import { isTrackSingled, trackSingleRelease, unsingledTracks } from '../game/projects';
import { availableRetailChannels, suggestRetailChannels, CHANNEL_DEF_MAP } from '../game/channels';
import {
  releaseSingleAction, releaseAlbumAction, releaseEditionAction, releaseCompilationAction, applySpecialAction, applyStuntAction,
  putSingleOnSaleAction, suspendSingleSaleAction, setSingleLimitedAction, startClubAction, setCrossPromoAction,
  setReleaseChannelAction, setReleaseAutoCampaignAction, updateReleaseOptionsAction, cancelScheduledReleaseAction, startTreatmentAction,
  applyRegionMarketingAction, regionCollabAction, expandReleaseRegionsAction,
  updateReleaseMetaAction,
} from '../game/actions';
import { REGIONS, REGION_MARKETING_LEVELS, regionMarketingCost, regionCollabCost, regionPopOf, regionTaste, regionFansOf, regionScale, regionExpandCost, isReleasedOverseas, overseasRegionsOf, suggestOverseasRegions, BRANCH_DEF, PARTNER_DEF } from '../game/global';
import { projectGenreForMarket, projectGenres, recommendAlbumSingleByMarket, releaseGenreForMarket, sparkIcon, trackGenreOf } from '../game/trackmeta';
import { regionTasteInfo } from '../game/regionspalate';
import { MV_TIERS, MV_STYLES, mvTierDef } from '../game/mvdata';
import { streamingAvailable, explicitAllowedLevels, normalizeExplicitLevel, mvAvailableTiers, mvBlocker } from '../game/mediaera';
import { officialMvBlockerForTrack } from '../game/releaseextras';
import { mfgDef, mfgWeeklyCapacity, mfgMonthlyCapacity, mfgRegionCapacity } from '../game/companyplus';
import { roleStaff } from '../game/roles';
import { WIND_MARKETS, marketWindScore } from '../game/marketwind';
import { CoverArt, CoverDesigner, Modal, Tabs, Seg, Bar, BarRow, Sparkline, Stars, fmtMoney, fmtNum, fmtPoints, fmtCompact, fmtFans, fmtStreams, pct, TrendArrow, fmtPrice } from './components';
import { TrendChart, SequenceLine } from './TrendChart';
import { RadioPromoPanel } from './RadioPromoPanel';

/* ============================ 发行向导 ============================ */

/** 价格输入框：内部保留文本草稿，清空/输入过程中不被建议价立刻弹回，失焦时才校验回填（修复 iPad 上改不动价格的问题） */
function PriceInput({ value, onChange, width = 76, min = 0.5 }: { value: number; onChange: (v: number) => void; width?: number; min?: number }) {
  const [text, setText] = useState<string>(() => String(value));
  useEffect(() => {
    setText((prev) => (Number(prev) === value ? prev : String(value)));
  }, [value]);
  return (
    <input
      className="input tiny" type="number" inputMode="decimal" step="0.5" min={min}
      style={{ width, padding: '3px 6px', textAlign: 'right' }}
      value={text}
      onChange={(e) => {
        const raw = e.target.value;
        setText(raw);
        const n = Number(raw);
        if (raw.trim() !== '' && Number.isFinite(n) && n >= min) onChange(Math.round(n * 100) / 100);
      }}
      onBlur={() => {
        const n = Number(text);
        if (text.trim() === '' || !Number.isFinite(n) || n < min) { setText(String(value)); return; }
        const v = Math.max(min, Math.round(n * 100) / 100);
        onChange(v); setText(String(v));
      }}
    />
  );
}

export function ReleaseWizardModal({ projectId, kind, trackId, lockTrack, onClose }: { projectId: string; kind: 'single' | 'album'; trackId?: string; lockTrack?: boolean; onClose: () => void }) {
  const state = useStore((st) => st.state)!;
  const { perform, openModal, toast } = useStore();
  const s = state;
  const project = s.projects.find((p) => p.id === projectId);
  const isLiveAlbum = !!project && project.variant === 'live';
  const artist = project ? (s.artists.find((a) => a.id === project.artistId) ?? s.alumni.find((a) => a.id === project.artistId)) : undefined;
  const year = s.date.year;
  const scale = dollarScale(year);
  const [mode, setMode] = useState<'single' | 'album'>(kind);
  const [trackSel, setTrackSel] = useState<string>(trackId ?? '');
  const [formats, setFormats] = useState<FormatId[]>(() => defaultFormats(s, kind, year));
  const [prices, setPrices] = useState<Partial<Record<FormatId, number>>>(() => defaultPricesForFormats(formats, year, 1));
  // r100.1：1999–2004 电台统治时代实体单曲崩塌 → 默认 airplay-only（withheld）；其余年代默认全面首发
  const [salesPlan, setSalesPlan] = useState<SalesPlan>(() => (kind === 'single' ? defaultSingleSalesPlan(year) : 'wide'));
  const [limited, setLimited] = useState(false);
  const [streaming, setStreaming] = useState(streamingAvailable(year));
  const explicitOptions = explicitAllowedLevels(year);
  const [distChannels, setDistChannels] = useState<string[]>(() => suggestRetailChannels(year));
  const [webStore, setWebStore] = useState(false);
  const [signedEdition, setSignedEdition] = useState(false);
  const [limitedEdition, setLimitedEdition] = useState(false);
  const [explicitLevel, setExplicitLevel] = useState<'clean' | 'explicit' | 'both'>(normalizeExplicitLevel(project?.explicitPlan, year));
  const [campaignAuto, setCampaignAuto] = useState(true);
  const [cover, setCover] = useState(() => project?.cover ?? { palette: 0, pattern: 0, font: 0, shape: 0 });
  const [showCover, setShowCover] = useState(false);
  const [regionsTouched, setRegionsTouched] = useState(false);
  const [initialQty, setInitialQty] = useState('');
  const [prepWeeks, setPrepWeeks] = useState(0);
  const [leadWeeks, setLeadWeeks] = useState(0);
  const [weekday, setWeekday] = useState(() => defaultReleaseWeekday(year));
  const [promotional, setPromotional] = useState(false);
  const [reorderMult, setReorderMult] = useState('');
  const [preMvs, setPreMvs] = useState<Record<string, { style: string; tier: number }>>({});
  const [overseasRegions, setOverseasRegions] = useState<string[]>(() => {
    if (!project || !artist) return [];
    const gs = kind === 'single' ? [trackGenreOf(project, project.tracks.find((t) => t.id === trackId) ?? project.tracks[0])] : projectGenres(project);
    return suggestOverseasRegions(s, artist, gs, year);
  });

  const certMult = mode === 'album' && project ? discTierForDuration(project.tracks.reduce((t, x) => t + x.durationSec, 0)) : 1;
  const unsingled = project ? unsingledTracks(s, project) : [];
  const epTypeLabel = project?.type === 'ep' ? 'EP' : '专辑';
  const noSingleCandidate = !!project && project.type !== 'single' && unsingled.length === 0;
  // r61：未扶正的量产 filler 不可作为单曲发行；r62：翻红 / 回炉解锁后的 filler 可正常打单
  const singleTracks = (project?.tracks ?? []).filter((t) => !t.filler || !!t.fillerUnlocked);
  const fillerTracks = (project?.tracks ?? []).filter((t) => t.filler && !t.fillerUnlocked);
  const albumReleased = !!project && project.type !== 'single' && !!project.releaseId && s.releases.some((r) => r.id === project.releaseId && r.launched);
  // r89：从单曲按钮（以此曲打单 / 发后续单曲）进入时锁定这一首歌，后续打单只发行这一首，不再把整张专辑的曲目都带进方案
  const isTrackLocked = kind === 'single' && !!lockTrack && !!trackId && !!project?.tracks.some((t) => t.id === trackId);
  const activeTrackId = isTrackLocked
    ? trackId!
    : ((trackSel && (project?.type === 'single' || unsingled.some((t) => t.id === trackSel))) ? trackSel : (unsingled[0]?.id || project?.tracks[0]?.id || ''));
  const pickerTracks = isTrackLocked ? singleTracks.filter((t) => t.id === trackId) : singleTracks;

  const cfg = useMemo(() => ({
    formats: mode === 'single' && salesPlan === 'withheld' ? [] : formats, prices, streaming, salesPlan: mode === 'single' ? salesPlan : 'wide' as SalesPlan, limited,
    promotional: mode === 'single' ? promotional : false,
    leadWeeks: Math.max(leadWeeks, Number(initialQty) > 0 ? prepWeeks : 0),
    releaseWeekday: weekday,
    campaignAuto, distChannels, webStore, signedEdition, limitedEdition, explicitLevel, cover, overseasRegions,
    initialPressingQty: Number(initialQty) > 0 ? Number(initialQty) : undefined,
    prepWeeks: Number(initialQty) > 0 && prepWeeks > 0 ? prepWeeks : 0,
    reorderMult: Number(reorderMult) > 0 ? Number(reorderMult) : undefined,
    plannedMvs: (mode === 'album' ? Object.entries(preMvs) : Object.entries(preMvs).filter(([tid]) => tid === activeTrackId))
      .filter(([, v]) => v && v.tier >= 1).map(([trackId, v]) => ({ trackId, tier: v.tier, style: v.style })),
  }), [formats, prices, streaming, salesPlan, limited, promotional, leadWeeks, weekday, campaignAuto, distChannels, webStore, signedEdition, limitedEdition, explicitLevel, cover, mode, overseasRegions, initialQty, prepWeeks, reorderMult, preMvs, activeTrackId]);
  const datePreview = releaseDateInfo(s, s.date.absWeek + 1 + cfg.leadWeeks, weekday);

  const forecast: ReleaseForecast = useMemo(() => {
    if (!project) return { ok: false, weeks: [], firstUnits: 0, peakPos: null, totalRevenue: 0, totalProfit: 0, certUnits: 0, estimatedCert: '', error: '找不到企划' };
    return forecastProjectRelease(s, project.id, mode, mode === 'single' ? (isTrackLocked ? trackId : (trackSel || unsingled[0]?.id)) : undefined, cfg, 6);
  }, [s, project, mode, trackSel, isTrackLocked, trackId, cfg]);
  const planCompare = useMemo(() => {
    if (mode !== 'single' || !project) return [];
    const tid = isTrackLocked ? trackId : (trackSel || unsingled[0]?.id);
    if (!tid || (project.status !== 'finished' && project.status !== 'released')) return [];
    try { return compareSalesPlans(s, project.id, tid, { ...cfg, formats }); } catch { return []; }
  }, [s, project, mode, trackSel, isTrackLocked, trackId, cfg, formats]);
  const suggested: Partial<Record<FormatId, number>> = useMemo(() => { const o: Partial<Record<FormatId, number>> = {}; for (const f of formats) o[f] = suggestedUnitPrice(f, year, certMult); return o; }, [formats, year, certMult]);
  const advisor = useMemo(() => priceAdvisor(mode, formats, prices, suggested, year, certMult), [mode, formats, prices, suggested, year, certMult]);
  const availFormats = availableFormats(mode, year);
  // 当年是否有可发售的单曲格式（1999–2003 电台时代实体单曲崩塌后为 0；2004 起仅数字单曲）
  const singleSellable = mode === 'single' && availFormats.length > 0;
  const radioEra = year >= 1999 && year <= 2004;
  const withheldAirplayOk = withheldSingleAirplayAllowed(year, s.date.week);
  // r100.2：电台时代（1999–2004）实体单曲崩塌但并未归零——默认 withheld（airplay-only），玩家改选全面首发/电台预热时自动勾选当年小众默认格式（CD 单曲 / 2004 数字单曲），仍受该年代低上限封顶
  const radioEraNiche = radioEra ? nicheFormats('single', year) : [];
  const ensureRadioEraFormats = () => {
    if (!radioEra || formats.length > 0 || radioEraNiche.length === 0) return;
    setFormats(radioEraNiche); setPrices((p) => ({ ...p, ...defaultPricesForFormats(radioEraNiche, year, 1) }));
  };

  if (!project || !artist) return <Modal title="筹备发行" onClose={onClose}><div className="empty">找不到企划或艺人。</div></Modal>;
  if (project.status !== 'finished' && kind !== 'album') {
    // 仍允许提前查看，但提交会被引擎拒绝
  }
  const activeGenre: GenreId = mode === 'single' ? trackGenreOf(project, singleTracks.find((t) => t.id === activeTrackId)) : project.genre;
  const recommendedRegions = suggestOverseasRegions(s, artist, mode === 'single' ? [activeGenre] : projectGenres(project), year);
  const applyRecommendedIfUntouched = (m: 'single' | 'album', tid?: string) => {
    if (regionsTouched) return;
    const gs = m === 'single' ? [trackGenreOf(project, project.tracks.find((t) => t.id === (tid ?? (trackSel || unsingled[0]?.id || project.tracks[0]?.id))))] : projectGenres(project);
    setOverseasRegions(suggestOverseasRegions(s, artist, gs, year));
  };
  const pickTrack = (tid: string) => { setTrackSel(tid); applyRecommendedIfUntouched('single', tid); };
  const chans = [
    { cat: 'physical' as const, label: '实体销售渠道' }, { cat: 'digital' as const, label: '数字下载渠道' }, { cat: 'stream' as const, label: '流媒体平台' },
  ];
  const toggleFormat = (f: FormatId) => {
    setFormats((prev) => {
      const on = prev.includes(f);
      const next = on ? prev.filter((x) => x !== f) : [...prev, f];
      if (!on) setPrices((p) => ({ ...p, [f]: p[f] ?? suggestedUnitPrice(f, year, certMult) }));
      return next.length ? next : prev;
    });
  };
  const switchMode = (m: 'single' | 'album', tid?: string) => {
    if (isLiveAlbum && m === 'single') { toast('现场专辑直接整体发行，不拆单曲打单', 'info'); return; }
    if (m === 'album' && project?.releaseId) { toast('这张专辑/EP 已经定档或发行过，不能再重复整体发行；可从曲目里选曲打后续单曲', 'info'); return; }
    setMode(m); if (tid) setTrackSel(tid);
    applyRecommendedIfUntouched(m, tid);
    const fmts = defaultFormats(s, m, year);
    setFormats(fmts); setPrices(defaultPricesForFormats(fmts, year, m === 'album' ? certMult : 1));
    setSalesPlan(m === 'single' ? defaultSingleSalesPlan(year) : 'wide');
  };
  const submit = () => {
    if (mode === 'album' && project.status !== 'finished') { toast('企划尚未完成，不能发行专辑', 'bad'); return; }
    if (mode === 'single' && !activeTrackId) { toast('请选择要发行的曲目', 'bad'); return; }
    if (mode === 'single' && salesPlan === 'withheld') {
      if (!streaming && !withheldAirplayOk) {
        toast('不发售商业单曲时，需要开启流媒体（2013 年后）或处于 1998 年第 49 周起的电台时代（airplay-only 进榜）', 'bad'); return;
      }
    } else if (formats.length === 0) { toast('至少选择一个发行格式', 'bad'); return; }
    const res = mode === 'single'
      ? perform((d) => releaseSingleAction(d, project.id, activeTrackId, cfg) as any)
      : perform((d) => releaseAlbumAction(d, project.id, cfg) as any);
    if (reportResult(res, mode === 'single' ? '单曲发行方案已确定！推进一周后正式启动。' : '专辑发行方案已确定！推进一周后正式发行。') && res.releaseId) {
      onClose();
      openModal({ type: 'releaseDetail', releaseId: res.releaseId });
    }
  };
  const mainTrack = project.type === 'single' ? project.tracks[0] : undefined;
  const alreadyReleased = mode === 'album' ? !!project.releaseId : !!mainTrack && isTrackSingled(s, project, mainTrack);
  const selTrack = singleTracks.find((t) => t.id === activeTrackId);
  const releaseTitle = mode === 'single' ? (selTrack?.title ?? '') : project.title;
  // 多曲风专辑：按各地今年口味推荐当地主打曲目（美国打乡村、欧洲打流行…）
  const marketPicks = mode === 'album' && unsingled.length > 0 && projectGenres(project).length > 1
    ? recommendAlbumSingleByMarket(
        unsingled.slice().sort((a, b) => (b.hook * 0.55 + b.quality * 0.45) - (a.hook * 0.55 + a.quality * 0.45)).slice(0, 10),
        project.genre, year)
    : [];
  const pickSingleForMarket = (tid: string) => {
    if (isLiveAlbum) return;
    const t = project.tracks.find((x) => x.id === tid);
    if (!t) return;
    setMode('single'); setTrackSel(tid);
    const fmts = defaultFormats(s, 'single', year);
    setFormats(fmts); setPrices(defaultPricesForFormats(fmts, year, 1));
    setSalesPlan(defaultSingleSalesPlan(year));
    setRegionsTouched(false);
    setOverseasRegions(suggestOverseasRegions(s, artist, [trackGenreOf(project, t)], year));
  };

  const isFollowUp = mode === 'single' && albumReleased;
  // r57：沿用该艺人最近一张同类型作品（单曲 / 专辑）的发行方案——格式、定价、渠道、版本配置、发行地区与自动投放一次带入（不含首批备货量与预拍 MV）
  const planPreset = lastReleasePlanPreset(s, artist.id, mode, year, mode === 'album' ? certMult : 1);
  const applyPlanPreset = () => {
    if (!planPreset) { toast('这位艺人还没有同类型的已发行 / 已定档作品可沿用', 'info'); return; }
    // 电台时代（1999–2004）若旧方案是不可用的商业首发，则回退到默认 airplay-only；withheld 不沿用格式/定价
    const presetPlan: SalesPlan = mode === 'single' && planPreset.salesPlan !== 'withheld' && !singleSellable ? defaultSingleSalesPlan(year) : planPreset.salesPlan;
    const presetFmts = mode === 'single' && presetPlan === 'withheld' ? [] : (planPreset.formats.length ? planPreset.formats : (mode === 'single' && radioEraNiche.length ? radioEraNiche : planPreset.formats));
    setFormats(presetFmts); setPrices(mode === 'single' && presetPlan === 'withheld' ? {} : { ...planPreset.prices, ...(planPreset.formats.length ? {} : defaultPricesForFormats(presetFmts, year, 1)) }); setDistChannels(planPreset.distChannels);
    setSalesPlan(presetPlan); setLimited(planPreset.limited); setStreaming(streamingAvailable(year) && planPreset.streaming);
    setWebStore(planPreset.webStore); setSignedEdition(planPreset.signedEdition); setLimitedEdition(planPreset.limitedEdition);
    setExplicitLevel(normalizeExplicitLevel(planPreset.explicitLevel, year)); setCampaignAuto(planPreset.campaignAuto);
    setRegionsTouched(true); setOverseasRegions(planPreset.overseasRegions);
    setReorderMult(planPreset.reorderMult && planPreset.reorderMult > 0 ? String(planPreset.reorderMult) : '');
    setPreMvs({});
    toast(`已沿用《${planPreset.sourceTitle}》的发行方案：${presetFmts.length} 个格式 / ${planPreset.distChannels.length} 个渠道 / 海外 ${planPreset.overseasRegions.length} 个地区（首批备货量与预拍 MV 不沿用）`, 'good');
  };
  return (
    <Modal title={`${isFollowUp ? '🎵 后续打单' : '📀 筹备发行'} · ${mode === 'single' ? `单曲《${releaseTitle || '…'}》` : `${project.variant === 'remix' ? '混音专辑' : project.variant === 'live' ? '现场专辑' : epTypeLabel}《${project.title}》`}`} sub={isFollowUp ? `${artist.name} · 专辑《${project.title}》已正式发行 · 从专辑曲目里选曲打后续单曲，上线当周带动专辑回温` : `${artist.name} · ${GENRE_MAP[project.genre]?.name} · ${project.variant === 'remix' ? '混音专辑（不设主题）' : project.variant === 'live' ? '现场专辑' : `${project.theme}主题`} · 发行方案将在下次推进周时正式启动`} icon="📀" size="xwide" onClose={onClose}
      footer={
        <>
          <div className="grow small muted">预估前 6 周：销量 {fmtNum(forecast.firstUnits)}（首周） · 最高名次 {forecast.peakPos ? `#${forecast.peakPos}` : '—'} · 收入 {fmtMoney(forecast.totalRevenue)} · 利润 {fmtMoney(forecast.totalProfit)}</div>
          <button className="btn ghost" onClick={onClose}>取消</button>
          <button className="btn primary big" disabled={alreadyReleased || modesExcluded(project, mode, s) || (mode === 'single' && noSingleCandidate)} title={mode === 'single' && noSingleCandidate ? '这张专辑/EP 的曲目都已作为单曲发行或已定档单曲，没有可再打单的曲目；请切换到「发行专辑/EP」整体发行，或继续收歌后再打单' : ''} onClick={submit}>{isFollowUp ? '✓ 敲定后续单曲方案' : '✓ 敲定发行方案'}（{mode === 'single' ? `《${releaseTitle}》` : `《${project.title}》`}）</button>
        </>
      }>
      <div className="grid" style={{ gridTemplateColumns: '1.25fr .75fr', gap: 16 }}>
        <div className="col">
          <div className="row wrap" style={{ gap: 8 }}>
            <button className="btn tiny teal" disabled={!planPreset} title={planPreset ? `把《${planPreset.sourceTitle}》的发行方案（格式 / 定价 / 渠道 / 版本配置 / 发行地区 / 自动投放）直接带入本次方案；首批备货量与预拍 MV 不沿用` : '这位艺人还没有同类型的已发行 / 已定档作品可沿用'} onClick={applyPlanPreset}>♻️ 沿用上次发行方案{planPreset ? `（${planPreset.sourceTitle}）` : ''}</button>            {isFollowUp ? (
              <>
                <span className="chip purple">💿 专辑《{project.title}》已发行</span>
                <span className="chip blue">🎵 后续打单曲 · 选一首尚未打单的曲目发单曲</span>
              </>
            ) : (
              <>
                <div className="seg">
                  {!isLiveAlbum && <button className={mode === 'single' ? 'on' : ''} onClick={() => switchMode('single')}>🎵 发行单曲</button>}
                  <button className={mode === 'album' ? 'on' : ''} disabled={project.type === 'single' || !!project.releaseId} onClick={() => switchMode('album')}>{isLiveAlbum ? '🎤 现场专辑 · 直接整体发行' : '💿 发行专辑/EP'}</button>
                </div>
                {isLiveAlbum && <span className="chip gold">现场专辑不打单、不拆先行曲 · 直接整体发行</span>}
                {project.type !== 'single' && mode === 'single' && <span className="chip blue">这张单曲在专辑发行前是「先行曲」（最多 3 首，帮专辑蓄水 funnel 与预热），专辑发行后发的则是「后续打单曲」。</span>}
                {alreadyReleased && <span className="chip red">{mode === 'album' ? '该企划已发行过专辑' : '该企划单曲已发行'}</span>}
              </>
            )}
          </div>
          {isFollowUp && (
            <div className="notice small" style={{ marginBottom: 10 }}>
              🎵 <b>后续打单曲：</b>从已发行的《{project.title}》里选一首尚未打单的曲目发单曲。正式上线当周：专辑热度 +6、销量加成 3 周 +12%、企划蓄水 funnel +3.5%（之后每周 ×0.95 衰减，持续为专辑销量与流媒体引流）；单曲活跃期还会按榜单名次、热度与电台持续为专辑引流并<b>每周为专辑补热、维持专辑热度</b>（单曲越红补得越多，单曲退热后补热随之下降；海外按当地发行与曲风口味单独计算）。每首歌只能打单一次；上线前可在「已定档待上线企划」里取消方案。
            </div>
          )}
          {mode === 'single' && project.type !== 'single' && !albumReleased && !isLiveAlbum && (() => {
            const fb = albumFunnelBreakdown(s, project);
            return (
              <div className="notice small" style={{ marginBottom: 10 }}>
                🎵 <b>先行单曲：</b>上线当周为企划 +6 先行预热、+6% 蓄水；之后每周按单曲销量 / 名次 / 热度 / 电台继续蓄水（单周最多 +7%，funnel 上限 100%、预热上限 32）。当前《{project.title}》已蓄水 funnel <b>{Math.round(fb.funnel * 100)}%</b>、预热 <b>{Math.round(fb.preHype)}</b> → 专辑首周销量加成约 <b>+{fb.firstWeekSalesBoostPct}%</b>（funnel 同时作用于早期销量与流媒体）。
              </div>
            );
          })()}
          {mode === 'album' && project.type !== 'single' && !isLiveAlbum && (() => {
            const fb = albumFunnelBreakdown(s, project);
            return (
              <div className="notice small" style={{ marginBottom: 10 }}>
                💿 <b>打单与专辑联动：</b>当前先行曲蓄水 funnel <b>{Math.round(fb.funnel * 100)}%</b>、先行预热 <b>{Math.round(fb.preHype)}</b> → 首周销量预计额外 <b>+{fb.firstWeekSalesBoostPct}%</b>（funnel 销量 / 流媒体 +{fb.funnelLiftPct}%，之后每周 ×0.95 衰减；预热首周额外 +{fb.preHypeLiftPct}%）；已打先行曲 {fb.preSingles.length} 首{fb.preSingles.length ? `（${fb.preSingles.map((p) => `《${p.title}》`).join('、')}）` : ''}。专辑上线后还可从曲目里打后续单曲：上线当周热度 +6、3 周销量 ×1.12、funnel +3.5%，在榜期间按名次 / 热度 / 电台持续为专辑引流（合计上限 +48% 销量 / +24% 流媒体）。
              </div>
            );
          })()}

          {mode === 'single' && (
            <div className="card flat" style={{ padding: 12 }}>
              <div className="card-title" style={{ fontSize: 15 }}>{isTrackLocked ? '🎵 已选曲目（本次只发行这一首单曲）' : '🎵 选择曲目'} <span className="tiny muted" style={{ fontWeight: 400 }}>{isTrackLocked ? `· 从《${project.title}》中锁定这一首作为${isFollowUp ? '后续打单' : '先行'}单曲 · 不包含整张专辑的其他曲目` : <>· 尚未打单 {unsingled.length} 首 / 可打单曲目 {singleTracks.length} 首{fillerTracks.length > 0 ? `（另有 ${fillerTracks.length} 首量产 filler 不参与打单）` : ''}</>}</span></div>
              {noSingleCandidate && <div className="notice small" style={{ marginBottom: 8 }}>这张{epTypeLabel}的曲目都已经作为单曲发行或已定档单曲（含「旧作新收」收录的已发行单曲{fillerTracks.length > 0 ? `、量产 filler ${fillerTracks.length} 首` : ''}），没有可再作为单曲发行的曲目：请直接切到「💿 发行专辑/EP」整体发行，或继续收歌后再打单。</div>}
              <div className="grid g2" style={{ gap: 7 }}>
                {pickerTracks.map((t) => {
                  const usedRel = trackSingleRelease(s, project, t);
                  const used = isTrackSingled(s, project, t);
                  const tg = trackGenreOf(project, t);
                  return (
                    <button key={t.id} className={`pick-card ${activeTrackId === t.id ? 'sel' : ''} ${used ? 'disabled' : ''}`} style={{ padding: '7px 10px' }} disabled={used} onClick={() => pickTrack(t.id)}>
                      <div className="row between"><span className="pick-title" style={{ fontSize: 12.5 }}>{t.trackNo}. {t.title} {t.feat && <span className="chip purple" style={{ fontSize: 10 }}>🤝 Feat. {t.feat.name}</span>} {used && <span className="chip">{t.fromReleaseId ? '旧作新收 · 已发单曲' : usedRel && !usedRel.launched ? '单曲已定档' : '已打单'}</span>}</span><span className="mono tiny">质 {t.quality} · 钩 {t.hook}</span></div>
                      <div className="row wrap" style={{ gap: 4, margin: '3px 0' }}>
                        <span className={`chip ${tg !== project.genre ? 'blue' : ''}`} style={{ fontSize: 10, padding: '0 5px' }}>{GENRE_MAP[tg]?.name}</span>
                        {t.spark && <span className={`chip ${t.sparkTier && t.sparkTier >= 2 ? 'gold' : t.sparkTier === -1 ? 'red' : ''}`} style={{ fontSize: 10, padding: '0 5px' }}>{sparkIcon(t.sparkTier)} {t.spark}</span>}
                      </div>
                      <div className="pick-desc" style={{ fontSize: 11 }}>{t.note}</div>
                    </button>
                  );
                })}
              </div>
              <div className="section-label">发行节奏（打单策略）</div>
              <div className="grid g3" style={{ gap: 7 }}>
                {([
                  ['wide', '🚀 全面首发', singleSellable ? (radioEra ? '电台时代仍可手动发售小众实体/数字单曲（如 CD 单曲 / 2004 数字单曲）：美国实体单曲需求极低（1999 名义上限约 150 万 → 2002 45 万 → 2003 30 万），2004 为数字下载过渡（名义上限约 65 万，CD 单曲需求仍仅约 6%）；英/欧/日实体单曲仍按本地市场节奏运转，越接近上限越平缓卖不动（自然饱和 + 2× 绝对上限）。' : '发行当周就开卖商业单曲：首周冲销量与空降名次，最直接。') : `${year} 年没有可发售的商业单曲格式，此方案不可用。`],
                  ['radio_first', '📻 电台预热 → 择机上架', singleSellable ? (radioEra ? '先只打电台/宣传，等 momentum 起来后再上架手动选择的小众单曲（上架首周销量 +36%，但受年代低上限封顶）。' : '先不卖单曲只打电台/宣传，等 momentum 起来后在发行档案里择机上架。上架首周销量 +36%（厚积薄发）！1999 年前未开卖不上榜。') : `${year} 年没有可发售的商业单曲格式，无商业单曲可择机上架，请改用「不发售商业单曲」。`],
                  ['withheld', radioEra ? '🙈 不发售商业单曲（airplay-only）' : '🙈 不发售商业单曲',
                    radioEra
                      ? '电台统治时代默认：不发售实体/商业单曲，靠电台点播直接竞争 Hot 100（1998-12-05 起允许无商业单曲进榜），粉丝被引流去买专辑；如需小众 CD/磁带单曲请切到「全面首发 / 电台预热」并手动勾选格式。'
                      : '把粉丝赶去买专辑（专辑引流蓄水更快），靠电台/流媒体仍在榜（需 2013+ 流媒体）；电台时代前不上榜。'],
                ] as [SalesPlan, string, string][]).map(([id, label, desc]) => {
                  const planBlocked = id !== 'withheld' && !singleSellable;
                  return (
                    <button key={id} className={`pick-card ${salesPlan === id ? 'sel' : ''}`} style={{ padding: '8px 10px', opacity: planBlocked || (promotional && id === 'radio_first') ? 0.45 : 1 }}
                      onClick={() => {
                        if (planBlocked) { toast(`${year} 年没有可发售的商业单曲格式：请选择「不发售商业单曲」（airplay-only 发行）`, 'info'); return; }
                        if (promotional && id === 'radio_first') { toast('宣传单不派台/不走电台预热：请选全面首发或仅流媒体，或取消宣传单选项。', 'info'); return; }
                        setSalesPlan(id);
                        if (id !== 'withheld' && radioEra && formats.length === 0 && radioEraNiche.length > 0) { setFormats(radioEraNiche); setPrices((p) => ({ ...p, ...defaultPricesForFormats(radioEraNiche, year, 1) })); }
                      }}>
                      <div className="pick-title" style={{ fontSize: 12.5 }}>{label}</div>
                      <div className="pick-desc" style={{ fontSize: 11 }}>{desc}</div>
                    </button>
                  );
                })}
              </div>
              {radioEra && (
                <div className="notice small" style={{ marginTop: 8 }}>
                  📻 <b>电台统治时代（1999–2004）：</b>实体单曲市场崩塌（1999 全美单曲约 8,400 万张 → 2000 仅 5,300 万 → 2004 CD 单曲仅约 310 万张），本时代单曲<b>默认以「不发售商业单曲（airplay-only）」发行</b>：无需格式，电台分照常计入 Hot 100（1998-12-05 起），粉丝被引流去买专辑。{radioEraNiche.length > 0 && <> 仍可手动改选「全面首发 / 电台预热」发售小众格式（{radioEraNiche.map((f) => FORMAT_MAP[f]?.name ?? f).join('、')}），但美国需求极低且受发行年累计销量上限约束（自然饱和：越接近上限周销越平缓衰减；美国 1999 约 <b>150 万</b> → 2000 90 万 → 2002 45 万 → 2003 30 万；2004 为数字下载过渡口径 <b>65 万</b>，CD 单曲需求仍仅 0.062）。英/欧/日实体单曲在此年代仍按当地市场正常运转（需求倍率 英 1.9–6.5× / 欧 1.4–5.2× / 日 2.2–7.5×；英国上限约 200 万→130 万、欧洲 320 万→110 万、日本 260 万→120 万），<b>绝不可能出现千万实体单曲</b>。{year === 2004 ? ' 2004 年可选数字单曲，但 2005-02 前数字销量不计入 Hot 100 销量分。' : ''}</>}
                </div>
              )}
              <label className="row small" style={{ gap: 6, marginTop: 8, cursor: 'pointer' }}>
                <input type="checkbox" checked={promotional} onChange={(e) => { setPromotional(e.target.checked); if (e.target.checked && salesPlan === 'radio_first') setSalesPlan(singleSellable ? 'wide' : defaultSingleSalesPlan(year)); }} />
                🎙️ 作为「宣传单」发行（不占正式打单名额 / 不派台 / 不进打单期；靠单曲自身销量与流媒体自行入榜；打进 Hot 100 Top 40 可转正；成绩差时正式单曲也可终止打单改称宣传单挽尊）
              </label>
              {salesPlan === 'wide' && <label className="row small" style={{ gap: 6, marginTop: 8, cursor: 'pointer' }}><input type="checkbox" checked={limited} onChange={(e) => setLimited(e.target.checked)} /> 限量控货（商业单曲销量 ×0.25，把粉丝往专辑/流媒体赶，专辑引流更快 ×2）</label>}
              {planCompare.filter((p) => !(mode === 'single' && p.plan !== 'withheld' && !singleSellable)).length > 0 && (
                <div style={{ marginTop: 10 }}>
                  <div className="section-label">发行节奏对比预测</div>
                  <table className="plain"><thead><tr><th>节奏</th><th>说明</th><th className="right">预估首周单曲销量</th><th>前 3 周表现</th></tr></thead>
                    <tbody>{planCompare.filter((p) => !(mode === 'single' && p.plan !== 'withheld' && !singleSellable)).map((p) => <tr key={p.plan} className={salesPlan === p.plan ? 'mine' : ''}><td><b>{p.label}</b>{salesPlan === p.plan ? ' ✓' : ''}</td><td className="tiny muted">{p.desc}</td><td className="right mono">{fmtNum(p.estSingleSales)}</td><td className="tiny muted">{p.estPeakNote}</td></tr>)}</tbody></table>
                </div>
              )}
            </div>
          )}

          {/* r95：提前定档 + 发行日期精确到日（每回合按周推进，但发行日可以是任意星期/具体日期） */}
          <div className="card flat" style={{ padding: 12, marginTop: 10 }}>
            <div className="card-title" style={{ fontSize: 15 }}>📅 发行日期（精确到日 · 可提前 0–26 周定档）</div>
            <div className="row wrap" style={{ gap: 8, alignItems: 'center' }}>
              <span className="small">提前定档：</span>
              <button className="btn tiny" onClick={() => setLeadWeeks((v) => Math.max(0, v - 1))}>−1 周</button>
              <b className="mono" style={{ fontSize: 16 }}>{cfg.leadWeeks} 周</b>
              <button className="btn tiny" disabled={cfg.leadWeeks >= 26} onClick={() => setLeadWeeks((v) => Math.min(26, v + 1))}>+1 周</button>
              <select className="input small" style={{ width: 'auto', padding: '4px 7px' }} value={weekday} onChange={(e) => setWeekday(Number(e.target.value))}>
                {['周一', '周二', '周三', '周四', '周五', '周六', '周日'].map((n, i) => <option key={i} value={i}>{n}</option>)}
              </select>
              <span className="chip gold">定档 {datePreview.label}</span>
              {cfg.leadWeeks === 0 && <span className="tiny muted">（下周发行）</span>}
            </div>
            <div className="tiny muted" style={{ marginTop: 5, lineHeight: 1.6 }}>
              每回合按周推进，但发行日精确到日：2015-07-10 前美国惯例<b>周二</b>发片，之后全球 <b>New Music Friday（周五）</b>；也可任选周一至周日（独立发行/海外/K-Pop 各有所好）。提前定档 <b>1–26 周</b>，不再只能提前一周；上线前可在作品页「✏️ 改期」修改日期。{mode === 'single' && promotional ? ' 当前为宣传单：不派台、不占正式打单名额，靠单曲自身成绩自行入榜。' : ''}
            </div>
          </div>

          <div className="card flat" style={{ padding: 12 }}>
            <div className="card-title" style={{ fontSize: 15 }}>🌍 发行地区 <span className="tiny muted" style={{ fontWeight: 400 }}>· 美国本土始终发行；海外地区按需勾选，不是一发行就全球发行</span></div>
            <div className="row wrap" style={{ gap: 6, marginBottom: 8 }}>
              <button className={`btn tiny ${overseasRegions.length === 0 ? 'primary' : ''}`} onClick={() => { setRegionsTouched(true); setOverseasRegions([]); }}>🇺🇸 仅美国本土</button>
              <button className="btn tiny" onClick={() => { setRegionsTouched(true); setOverseasRegions(recommendedRegions); }}>✨ 按口味推荐（{recommendedRegions.length}）</button>
              <button className={`btn tiny ${overseasRegions.length === REGIONS.length ? 'primary' : ''}`} onClick={() => { setRegionsTouched(true); setOverseasRegions(REGIONS.map((r) => r.id)); }}>🌐 全球发行</button>
              {overseasRegions.length > 0 && <span className="chip gold">已选 {overseasRegions.length} 个海外地区</span>}
            </div>
            <div className="grid g3" style={{ gap: 7 }}>
              {REGIONS.map((r) => {
                const on = overseasRegions.includes(r.id);
                const fitG = mode === 'single' ? activeGenre : projectGenreForMarket(project, r.id, year);
                const info = regionTasteInfo(r.id, fitG, year);
                const wind = info.score;
                const pop = regionPopOf(artist, r.id);
                const op = s.regionOps?.[r.id];
                const rec = recommendedRegions.includes(r.id);
                return (
                  <div key={r.id} className={`pick-card ${on ? 'sel' : ''}`} style={{ padding: '7px 9px' }} title={`${r.name}｜${GENRE_MAP[fitG]?.name} 排行 #${info.rank}/${info.total}｜口味 ×${info.taste.toFixed(2)}（${info.tier}）｜较去年 ${info.delta >= 0 ? '+' : ''}${info.delta} 分｜明年预计 #${info.nextRank}（${info.nextScore} 分）｜口味每年都在变`} onClick={() => { setRegionsTouched(true); setOverseasRegions((prev) => on ? prev.filter((x) => x !== r.id) : [...prev, r.id]); }}>
                    <div className="row between"><span className="pick-title" style={{ fontSize: 12.5 }}>{on ? '☑' : '☐'} {r.flag} {r.name} {rec && <span className="chip gold" style={{ fontSize: 10, padding: '0 4px' }}>推荐</span>}</span><span className="mono tiny">排行 #{info.rank}/{info.total} · {wind}分</span></div>
                    <div className="tiny muted">大盘 {Math.round(regionScale(r.id, year) * 100)}% · 当地欢迎度 {Math.round(pop)} · 口味 ×{info.taste.toFixed(2)} <span style={{ color: info.dir === 'up' ? 'var(--good)' : info.dir === 'down' ? 'var(--bad)' : 'inherit', fontWeight: info.dir === 'flat' ? 400 : 700 }}>{info.dir === 'up' ? `↑${info.delta}` : info.dir === 'down' ? `↓${Math.abs(info.delta)}` : '→'}</span></div>
                    <div className="row wrap" style={{ gap: 4, marginTop: 3 }}>
                      <span className={`chip ${info.tier === '最爱' ? 'red' : info.tier === '热门' ? 'gold' : info.tier === '主流' ? 'green' : info.tier === '冷门' ? 'dark' : ''}`} style={{ fontSize: 10, padding: '0 5px' }}>{GENRE_MAP[fitG]?.name} · {info.tier}</span>
                      <span className="chip" style={{ fontSize: 10, padding: '0 5px' }} title="按当前口味曲线推演：口味每年都在变">明年 #{info.nextRank}</span>
                      {op && <span className="chip gold" style={{ fontSize: 10, padding: '0 5px' }}>{op.mode === 'branch' ? '🏢 分公司' : '🤝 合作'}</span>}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="tiny muted" style={{ marginTop: 6 }}>当前发行范围：🇺🇸 美国本土{overseasRegions.length ? ` + ${overseasRegions.map((id) => REGIONS.find((r) => r.id === id)?.name ?? id).join('、')}` : '（无海外地区）'}。未勾选地区不产生销量、流媒体与当地榜单成绩；发行后可在「发行档案 → 海外营销」付费追加发行。日韩为纯实销市场，需带实体格式才能进当地榜。卡片上显示该地区 <b>今年排行 · 口味倍率 · 同比升降 · 明年预期</b>——每个地方口味不同，而且每年都在变（完整排行、走势曲线与年代变迁见「全球市场 → 地区口味图鉴」）。{mode === 'album' && projectGenres(project).length > 1 ? ' 各市场按当地最吃香的收录曲风计算口味（如美国吃乡村、欧洲吃流行）。' : mode === 'single' && activeGenre !== project.genre ? ` 本单曲为「${GENRE_MAP[activeGenre]?.name}」曲风：可在不同市场分别打不同曲风的单曲来带动专辑。` : ''}</div>
          </div>

          <div className="card flat" style={{ padding: 12 }}>
            <div className="card-title" style={{ fontSize: 15 }}>💿 发行格式与定价 {mode === 'album' && certMult > 1 && <span className="chip gold">{certMult}CD 多碟套装（单碟价 ×{physicalPriceMult(certMult).toFixed(2)}，认证×{certMult}）</span>}</div>
            {mode === 'single' && salesPlan === 'withheld' ? (
              <div className="notice small">🙈 <b>不发售商业单曲（airplay-only）：</b>无需选择发行格式与定价。本作不发售实体/数字单曲，依靠电台点播（与专辑联动）参与 Hot 100——1998-12-05 起无商业单曲也能进榜；发行后不可改为上架商业单曲。</div>
            ) : (
              <>
            <div className="grid g3" style={{ gap: 7 }}>
              {(() => { const dMax = Math.max(...availFormats.map((x) => formatDemand(x.id, year)), 0.0001); return availFormats.map((f) => {
                const on = formats.includes(f.id);
                const suc = suggestedUnitPrice(f.id, year, certMult);
                const dShare = formatDemand(f.id, year) / dMax;
                return (
                  <div key={f.id} className={`pick-card ${on ? 'sel' : ''}`} style={{ padding: '7px 9px' }} onClick={() => toggleFormat(f.id)}>
                    <div className="row between"><span className="pick-title" style={{ fontSize: 12.5 }}>{on ? '☑' : '☐'} {f.name} <span className={`chip ${dShare < 0.22 ? 'red' : dShare > 0.6 ? 'green' : ''}`} style={{ fontSize: 10 }}>需求 {Math.round(dShare * 100)}%{dShare < 0.22 ? ' · 小众/收藏向' : ''}</span></span><span className="tiny mono">建议 ${suc.toFixed(2)}</span></div>
                    {mode === 'album' && certMult > 1 && isPhysicalFormat(f.id) && <div className="tiny muted">多碟套装价：单碟 {fmtPrice(suggestedUnitPrice(f.id, year, 1))} × {physicalPriceMult(certMult).toFixed(2)}（{certMult} 碟）</div>}
                    <div className="pick-desc" style={{ fontSize: 11 }}>{f.desc}</div>
                    <div className="row between" style={{ marginTop: 4 }}>
                      <span className="tiny muted">单份成本 ${unitCostFor(f.id, year, certMult).toFixed(2)}</span>
                      {on && <span className="row" style={{ gap: 3 }} onClick={(e) => e.stopPropagation()}><span className="tiny">售价 $</span><PriceInput value={prices[f.id] ?? suc} onChange={(v) => setPrices((p) => ({ ...p, [f.id]: v }))} width={78} /></span>}
                    </div>
                  </div>
                );
              }); })()}
            </div>
            <div className="notice small" style={{ marginTop: 8 }}>
              <b>定价预测师：</b>平均价格 / 建议价 {(advisor.avgPriceVsSuggested * 100).toFixed(0)}%，需求指数 ×{advisor.demandIdx.toFixed(2)}。{advisor.advice.join(' ')} <span className="muted">（r71 写实：需求弹性 −1.6，提价 20% 约掉量 25%；价格自动钳制在建议价 0.5×–2×，天价不会有人买；高端溢价仅建议配合官网 / 签名 / 限量版等收藏版本）</span>
            </div>
              </>
            )}
            <div className="section-label">发行渠道（取消勾选可走“只上流媒体/只卖实体”等差异化策略）</div>
            <div className="grid g3" style={{ gap: 8 }}>
              {chans.map((c) => (
                <div key={c.cat}>
                  <div className="tiny muted b" style={{ marginBottom: 3 }}>{c.label}</div>
                  <div className="check-list">
                    {availableRetailChannels(c.cat, year).map((ch) => (
                      <label key={ch.id} className="check-item" style={{ padding: '4px 7px' }}><input type="checkbox" checked={distChannels.includes(ch.id)} onChange={(e) => setDistChannels((prev) => e.target.checked ? [...new Set([...prev, ch.id])] : prev.filter((x) => x !== ch.id))} /><span className="small">{ch.name}</span></label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div className="row wrap" style={{ gap: 12, marginTop: 10 }}>
              <label className="row small" style={{ gap: 5, cursor: streamingAvailable(year) ? 'pointer' : 'not-allowed', opacity: streamingAvailable(year) ? 1 : 0.55 }}><input type="checkbox" checked={streamingAvailable(year) && streaming} disabled={!streamingAvailable(year)} onChange={(e) => setStreaming(e.target.checked)} /> 上架流媒体（2013 年起计入单曲榜与专辑 SEA）</label>
              {year >= 1995 && <label className="row small" style={{ gap: 5, cursor: 'pointer' }}><input type="checkbox" checked={webStore} onChange={(e) => setWebStore(e.target.checked)} /> 官网 D2C 直营</label>}
              <label className="row small" style={{ gap: 5, cursor: 'pointer' }}><input type="checkbox" checked={signedEdition} onChange={(e) => setSignedEdition(e.target.checked)} /> 签名版（溢价 + 粉圈口碑）</label>
              <label className="row small" style={{ gap: 5, cursor: 'pointer' }}><input type="checkbox" checked={limitedEdition} onChange={(e) => setLimitedEdition(e.target.checked)} /> 限量编号版（稀缺溢价）</label>
            </div>
            <div className="row wrap" style={{ gap: 10, marginTop: 8 }}>
              <span className="small">歌词尺度：</span>
              <Seg options={([['clean', '洁净'], ['explicit', '脏标'], ['both', '双版本']] as const).filter(([v]) => explicitOptions.includes(v)).map(([v, label]) => ({ value: v, label }))} value={explicitLevel} onChange={(v) => setExplicitLevel(v as any)} />
              {year < 1985 && <span className="tiny muted">（1985 年前没有脏标商业概念，一律按洁净版发行）</span>}
              {year >= 1985 && year < 1990 && <span className="tiny muted">（脏标雏形期，只有洁净/脏标单版本，无双版本）</span>}
              <label className="row small" style={{ gap: 5, cursor: 'pointer' }}><input type="checkbox" checked={campaignAuto} onChange={(e) => setCampaignAuto(e.target.checked)} /> 发行后由宣传主管/托管自动投放（取消则手动控渠道）</label>
              <button className="btn tiny ghost" onClick={() => setShowCover((v) => !v)}>🎨 {showCover ? '收起' : '修改'}封面</button>
            </div>
            {showCover && <div style={{ marginTop: 10 }}><CoverDesigner cover={cover} onChange={setCover} title={releaseTitle} artist={artist.name} genre={project.genre} year={s.date.year} /></div>}
          </div>

          {/* 实体制造：首批量 / 提前攒货 / 自动补货倍数 */}
          <div className="card flat" style={{ padding: 12 }}>
            <div className="card-title" style={{ fontSize: 15 }}>🏭 实体制造：首批量 · 提前攒货 · 自动补货倍数</div>
            {(() => {
              const hasPhys = formats.some((f) => isPhysicalFormat(f));
              const lv = mfgDef(s);
              const weekCap = mfgWeeklyCapacity(s);
              const supply = roleStaff(s, 'supply');
              const qty = Number(initialQty) > 0 ? Math.min(5_000_000, Number(initialQty)) : 0;
              const prodWeeks = prepWeeks + 1;
              const maxReady = Math.min(qty, weekCap * prodWeeks);
              const defMult = mode === 'single' ? 2.6 : 3.0;
              return (
                <>
                  <div className="row wrap" style={{ gap: 5, marginBottom: 6 }}>
                    <span className="chip">制造体量 Lv.{lv.level} {lv.name}</span>
                    <span className="chip gold">全球周产能 {fmtNum(weekCap)} 张（月产约 {fmtNum(mfgMonthlyCapacity(s))}）</span>
                    <span className="chip">🇺🇸 美国 {fmtNum(mfgRegionCapacity(s, 'us'))}/周 · 🇬🇧 英国 {fmtNum(mfgRegionCapacity(s, 'uk'))}/周</span>
                    <span className="chip green">补货由 {supply ? `供应链总监 ${supply.name}` : 'AI 库存管家'} 自动负责</span>
                  </div>
                  {!hasPhys ? (
                    <div className="tiny muted">未选择任何实体格式（黑胶/CD/磁带等）：不需要压片与库存，无首批量/追单。</div>
                  ) : (
                    <>
                      <div className="row wrap" style={{ gap: 8, alignItems: 'center' }}>
                        <span className="small b">首批压片量</span>
                        <input className="input small" type="number" min={50} max={5000000} step={1000} style={{ width: 130, padding: '4px 7px' }} placeholder="留空=自动备货" value={initialQty} onChange={(e) => setInitialQty(e.target.value)} />
                        <span className="tiny muted">张 · 留空则发行后按首周需求自动铺货；自己定首批量会从下周起用全球工厂产能逐周生产入库（所有在产作品共享周产能）</span>
                      </div>
                      <div className="row wrap" style={{ gap: 4, marginTop: 5 }}>
                        <span className="tiny muted">快捷：</span>
                        {[[50000, '5 万'], [100000, '10 万'], [200000, '20 万'], [500000, '50 万'], [1000000, '100 万']].map(([v, label]) => (
                          <button key={v} type="button" className="btn tiny ghost" onClick={() => setInitialQty(String(v))}>{label}</button>
                        ))}
                        <button type="button" className="btn tiny ghost" onClick={() => setInitialQty('')}>清空（自动）</button>
                      </div>
                      <div className="row wrap" style={{ gap: 8, alignItems: 'center', marginTop: 6 }}>
                        <span className="small b">提前攒货</span>
                        <select className="input small" style={{ padding: '4px 7px', width: 'auto', opacity: qty > 0 ? 1 : 0.55 }} disabled={qty <= 0} title={qty <= 0 ? '先在左侧填写「首批压片量」或点快捷按钮，提前攒货才会排产' : '提前攒货周数：从创建当周起用全球工厂产能逐周入库'} value={qty > 0 ? prepWeeks : 0} onChange={(e) => setPrepWeeks(Number(e.target.value))}>
                          {[0, 1, 2, 3, 4].map((n) => <option key={n} value={n}>{n === 0 ? '不额外提前（下周发行，备货 1 周）' : `提前 ${n} 周攒货（${n + 1} 周后发行，共 ${n + 1} 周生产）`}</option>)}
                        </select>
                        {qty > 0 ? (
                          <span className={`chip ${qty > weekCap * prodWeeks ? 'red' : 'green'}`} title="发行前可用的生产周数 × 全球周产能（其他在产作品会分走一部分产能）">
                            到发行周最多可备好约 {fmtNum(maxReady)} / {fmtNum(qty)} 张{qty > weekCap * prodWeeks ? `（产能不足，剩余 ${fmtNum(qty - maxReady)} 张将在发行后继续排队生产；可多提前几周或升级制造网络）` : ''}
                          </span>
                        ) : (
                          <span className="chip">留空=自动备货（按首周需求自动铺货，不延迟发行）</span>
                        )}
                      </div>
                      {qty <= 0 && prepWeeks > 0 && <div className="tiny" style={{ color: 'var(--warn-text)', marginTop: 3 }}>⚠️ 尚未填写首批压片量：提前攒货暂不生效（不会延迟发行，也不会提前排产）。请先填写首批压片量或点上方快捷按钮。</div>}
                      <div className="row wrap" style={{ gap: 8, alignItems: 'center', marginTop: 6 }}>
                        <span className="small b">自动补货倍数</span>
                        <input className="input small" type="number" min={0.5} max={12} step={0.5} style={{ width: 90, padding: '4px 7px' }} placeholder={`默认 ×${defMult}`} value={reorderMult} onChange={(e) => setReorderMult(e.target.value)} />
                        <span className="tiny muted">× 周需求 EMA（目标库存 = 周需求 × 倍数；留空用默认 ×{defMult}；发行后也能在作品页随时改）</span>
                      </div>
                      <div className="tiny muted" style={{ marginTop: 5 }}>
                        💡 供参考：Lv.1 美国 20 万/周 + 英国 10 万/周 + 欧/日/韩/拉美/澳新 ≈ 全球 59 万/周；Lv.0 小作坊全球约 17.5 万/周。想让 Billboard 200 冠军级专辑不断货：提前攒货 1–2 周，或去「公司与财务 → 🏭 制造与渠道 → 全球制造网络」升级（入口旁会直接显示现金/销量差额）。
                      </div>
                    </>
                  )}
                </>
              );
            })()}
          </div>

          {/* 单曲 / 专辑：MV 预拍（MV 也是发行前企划的一部分：统一在发行方案里定档官方 MV） */}
          {project.tracks.length > 0 && (() => {
            const mvTiers = mvAvailableTiers(year);
            const mvEraBlock = mvBlocker(year, 'official');
            const modeEntries = mode === 'album' ? Object.entries(preMvs) : Object.entries(preMvs).filter(([tid]) => tid === activeTrackId);
            const baseRows = mode === 'album' ? project.tracks : project.tracks.filter((t) => t.id === activeTrackId);
            // r57：已经拍过 / 预拍过官方 MV 的曲目（同一企划的先行单曲、已定档单曲或旧作新收原单曲）不再重复收费预拍
            const mvAlready = baseRows.map((t) => ({ t, b: officialMvBlockerForTrack(s, project.id, t) })).filter((x) => !!x.b);
            const mvRows = baseRows.filter((t) => !officialMvBlockerForTrack(s, project.id, t));
            const selected = modeEntries.filter(([tid, v]) => v && v.tier >= 1 && mvRows.some((t) => t.id === tid));
            const mvCost = selected.reduce((t, [, v]) => t + Math.round(mvTierDef(v.tier).costBase * scale), 0);
            if (!mvTiers.length) {
              return <div className="card flat" style={{ padding: 12 }}><div className="tiny muted">🎬 MV 预拍企划：{mvEraBlock ?? '当前年代尚不可拍 MV'}</div></div>;
            }
            return (
              <div className="card flat" style={{ padding: 12 }}>
                <div className="card-title" style={{ fontSize: 15 }}>🎬 MV 预拍企划（可选） <span className="tiny muted" style={{ fontWeight: 400 }}>· 在发行方案里先把官方 MV 定下来：选曲目、拍什么风格、用哪档预算；费用随发行方案一起结算，发行当周同步上线并在作品页展示——MV 也是发行前企划的一部分</span></div>
                {mvAlready.length > 0 && (
                  <div className="tiny good" style={{ marginBottom: 6 }}>✅ 以下曲目已经有官方 MV（同一首歌一支，无需重复拍摄与付费）：{mvAlready.map(({ t, b }) => `${t.trackNo}. ${t.title}（《${b!.releaseTitle}》${b!.planned ? '已预拍' : '已上线'}）`).join('、')}</div>
                )}
                {mvRows.length === 0 && <div className="tiny muted">本作可选曲目都已经有官方 MV 了，无需再预拍。</div>}
                <div className="col" style={{ gap: 5 }}>
                  {mvRows.map((t) => {
                    const cur = preMvs[t.id];
                    const on = !!cur && cur.tier >= 1;
                    return (
                      <div key={t.id} className="row wrap" style={{ gap: 6, alignItems: 'center', background: on ? 'var(--card-2)' : 'transparent', borderRadius: 8, padding: '3px 6px' }}>
                        <label className="row small" style={{ gap: 5, cursor: 'pointer', minWidth: 180, flex: '1 1 180px' }}>
                          <input type="checkbox" checked={on} onChange={(e) => setPreMvs((p) => { const nx = { ...p }; const maxTier = mvTiers[mvTiers.length - 1] ?? 1; if (e.target.checked) nx[t.id] = p[t.id] ?? { style: MV_STYLES[0], tier: maxTier }; else delete nx[t.id]; return nx; })} />
                          <span>{t.trackNo}. <b>{t.title}</b></span>
                          <span className="tiny muted">{GENRE_MAP[trackGenreOf(project, t)]?.name} · 质 {t.quality} / 钩 {t.hook}</span>
                        </label>
                        {on && cur && (
                          <>
                            <select className="input small" style={{ padding: '3px 6px', width: 'auto' }} value={cur.style} onChange={(e) => setPreMvs((p) => ({ ...p, [t.id]: { ...p[t.id], style: e.target.value } }))}>
                              {MV_STYLES.map((st) => <option key={st} value={st}>{st}</option>)}
                            </select>
                            <select className="input small" style={{ padding: '3px 6px', width: 'auto' }} value={cur.tier} onChange={(e) => setPreMvs((p) => ({ ...p, [t.id]: { ...p[t.id], tier: Number(e.target.value) } }))}>
                              {MV_TIERS.filter((x) => mvTiers.includes(x.tier)).map((x) => <option key={x.tier} value={x.tier}>{x.tier} 档 · {x.name}（{fmtMoney(Math.round(x.costBase * scale))}）</option>)}
                            </select>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
                <div className="row wrap" style={{ gap: 8, alignItems: 'center', marginTop: 7 }}>
                  <span className={`chip ${mvCost > 0 ? 'gold' : ''}`}>已选 {selected.length} 支 · 预拍总费用 {fmtMoney(mvCost)}</span>
                  <span className="tiny muted">单曲与专辑都可以在发行前预拍官方 MV（发行当周同步上线）；未预拍的单曲发行后可在作品页「MV 与宣传」里走「歌词版先导 → 正式 MV」路线，专辑曲目可随时补拍。每首歌一支官方 MV。</span>
                </div>
              </div>
            );
          })()}
        </div>

        <div className="col">
          <div className="card flat" style={{ padding: 12 }}>
            <div className="card-title" style={{ fontSize: 15 }}>🔮 预测看板（真实模拟未来 6 周）</div>
            {!forecast.ok ? <div className="empty">{forecast.error ?? '暂时无法预测'}</div> : (
              <>
                <div className="grid g2" style={{ gap: 8 }}>
                  <div className="kpi"><div className="k">首周销量</div><div className="v">{fmtNum(forecast.firstUnits)}</div></div>
                  <div className="kpi"><div className="k">预估最高名次</div><div className="v">{forecast.peakPos ? `#${forecast.peakPos}` : '未上榜'}</div></div>
                  <div className="kpi"><div className="k">6 周收入 / 利润</div><div className="v" style={{ fontSize: 13 }}>{fmtMoney(forecast.totalRevenue)} / {fmtMoney(forecast.totalProfit)}</div></div>
                  <div className="kpi"><div className="k">认证估算</div><div className="v" style={{ fontSize: 13 }}>{forecast.estimatedCert}</div></div>
                </div>
                <table className="plain" style={{ marginTop: 8 }}>
                  <thead><tr><th>周</th><th className="right">销量/消费</th><th className="right">流媒</th><th className="right">名次</th><th className="right">点数</th><th className="right">收入</th></tr></thead>
                  <tbody>{forecast.weeks.map((w) => <tr key={w.offset}><td>+{w.offset} 周</td><td className="right mono">{fmtCompact(w.units)}</td><td className="right mono">{fmtCompact(w.streams)}</td><td className="right mono b">{w.pos ? `#${w.pos}` : '—'}</td><td className="right mono">{fmtPoints(w.points)}</td><td className="right mono">{fmtMoney(w.revenue)}</td></tr>)}</tbody>
                </table>
                <div className="tiny muted" style={{ marginTop: 6 }}>预测由存档克隆真实走一遍发行与周榜结算，与正式结果高度接近（对手随机波动除外）。</div>
              </>
            )}
          </div>
          {marketPicks.length > 0 && (
            <div className="card flat" style={{ padding: 12 }}>
              <div className="card-title" style={{ fontSize: 14 }}>🎯 分地区主打歌推荐 <span className="tiny muted" style={{ fontWeight: 400 }}>· 多曲风专辑按各地今年口味挑主打</span></div>
              <div className="col" style={{ gap: 4 }}>
                {marketPicks.map((mp) => {
                  const rd = REGIONS.find((r) => r.id === mp.market);
                  const meta = mp.market === 'us' ? { flag: '🇺🇸', name: '美国' } : { flag: rd?.flag ?? '', name: rd?.name ?? mp.market };
                  return (
                    <div key={mp.market} className="row between" style={{ gap: 6, background: 'var(--card-2)', borderRadius: 8, padding: '5px 8px' }}>
                      <div className="grow" style={{ minWidth: 0 }}>
                        <div className="row wrap" style={{ gap: 4 }}>
                          <b className="small">{meta.flag} {meta.name}</b>
                          <span className="tiny muted">主打 →</span>
                          <b className="small">《{mp.track.title}》</b>
                          <span className="chip blue" style={{ fontSize: 10, padding: '0 5px' }}>{GENRE_MAP[mp.genre]?.name}</span>
                        </div>
                        <div className="tiny muted">当地排行 #{mp.rank}/{mp.total} · 口味 ×{mp.taste.toFixed(2)} · <span style={{ color: mp.dir === 'up' ? 'var(--good)' : mp.dir === 'down' ? 'var(--bad)' : 'inherit', fontWeight: 700 }}>{mp.dir === 'up' ? `↑${mp.delta}` : mp.dir === 'down' ? `↓${Math.abs(mp.delta)}` : '→'}</span> 明年 #{mp.nextRank} · 质 {mp.track.quality} / 钩 {mp.track.hook}</div>
                      </div>
                      <button className="btn tiny teal" title="切换为这首曲目的单曲发行方案，并自动勾选对口发行地区" onClick={() => pickSingleForMarket(mp.track.id)}>🎵 发这首单曲</button>
                    </div>
                  );
                })}
              </div>
              <div className="tiny muted" style={{ marginTop: 6 }}>同一张专辑的不同曲风曲目可分别在各地打单（如美国打乡村、欧洲打流行）；点「发这首单曲」会切到单曲方案并自动勾选对口地区。口味每年都在变，完整排行/走势/明年预期见「全球市场 → 地区口味图鉴」。</div>
            </div>
          )}
          <div className="card flat" style={{ padding: 12 }}>
            <div className="card-title" style={{ fontSize: 14 }}>📋 本次方案摘要</div>
            <div className="kv">
              <span className="k">作品</span><span className="v">{releaseTitle || '—'}</span>
              <span className="k">艺人 / 厂牌</span><span className="v">{artist.name} · {s.imprints.find((i) => i.id === artist.imprintId)?.name ?? s.imprints[0].name}</span>
              <span className="k">格式</span><span className="v">{formats.map((f) => FORMAT_MAP[f]?.short ?? f).join('、')}</span>
              <span className="k">发行节奏</span><span className="v">{mode === 'single' ? (salesPlan === 'wide' ? '全面首发' : salesPlan === 'radio_first' ? '电台预热→择机上架' : '不发售商业单曲') : '专辑首发'}</span>
              <span className="k">渠道数</span><span className="v">{distChannels.length} 个 · {streaming ? '含流媒体' : '不含流媒体'}</span>
              <span className="k">发行地区</span><span className="v">🇺🇸 美国本土{overseasRegions.length ? ` + ${overseasRegions.map((id) => REGIONS.find((r) => r.id === id)?.name ?? id).join('、')}` : '（仅美国）'}</span>
              <span className="k">单曲预估收入</span><span className="v">{fmtMoney(forecast.totalRevenue)}（6 周）</span>
              <span className="k">首批量 / 提前攒货</span><span className="v">{Number(initialQty) > 0 ? `${Number(initialQty).toLocaleString()} 张` : '自动备货'}{prepWeeks > 0 ? ` · 提前 ${prepWeeks} 周攒货` : ''}{Number(reorderMult) > 0 ? ` · 补货 ×${reorderMult}` : ''}</span>
              <span className="k">预拍 MV</span><span className="v">{(() => { const ms = (mode === 'album' ? Object.entries(preMvs) : Object.entries(preMvs).filter(([tid]) => tid === activeTrackId)).filter(([, v]) => v.tier >= 1); return ms.length > 0 ? `${ms.length} 支 · ${fmtMoney(ms.reduce((t, [, v]) => t + Math.round(mvTierDef(v.tier).costBase * scale), 0))}` : '无'; })()}</span>
            </div>
            <div className="section-label">各市场对口味程度（{mode === 'single' ? `${GENRE_MAP[activeGenre]?.name ?? ''}单曲` : `专辑多曲风 · 各市场最吃香曲风`} · {year} 年风向）</div>
            <div className="row wrap" style={{ gap: 4 }}>
              {WIND_MARKETS.map((m) => {
                const gFit = mode === 'single' ? activeGenre : projectGenreForMarket(project, m.id, year);
                const sc = marketWindScore(m.id, gFit, year);
                return <span key={m.id} className={`chip ${sc >= 70 ? 'red' : sc >= 55 ? 'gold' : ''}`} title={`${m.name}：${GENRE_MAP[gFit]?.name} 风向 ${sc}（${m.note}）`}>{m.flag} {m.name} {sc}{mode === 'album' && GENRE_MAP[gFit]?.name ? `·${GENRE_MAP[gFit].name}` : ''}</span>;
              })}
            </div>
            <div className="tiny muted" style={{ marginTop: 4 }}>风向高的市场首周/当地需求更吃香：在「发行地区」勾选对味市场投放；日韩为纯实销市场，需配置实体版本才上榜。同一张专辑可让乡村曲目主攻美国、流行曲目主攻欧洲，打单会带动专辑销量。</div>
            <div className="notice" style={{ marginTop: 8 }}>💡 <b>所有作品都是企划：</b>定价、格式、版本配置与 MV 预拍在本方案里发行前确定，提交后定档下周发行；<b>正式上线后定价与版本配置锁定，不可改价</b>（促销可用特别企划里的「打折」与营销活动）。精选集 / 厂牌合辑 / 特别版本 / 影像作品（MV合集、纪录片、现场精选）/ 巡演现场 DVD / 豪华版混音单曲 请到「制作企划 → 企划工坊」按企划流程筹备，同样发行前定价。</div>
          </div>
        </div>
      </div>
    </Modal>
  );
}

function modesExcluded(project: any, mode: 'single' | 'album', s: any): boolean {
  if (mode === 'album') return !!project.releaseId;
  const main = project.type === 'single' ? project.tracks[0] : undefined;
  return !!main && isTrackSingled(s, project, main);
}

/* ============================ 发行档案 ============================ */

export function ReleaseDetailModal({ releaseId, onClose }: { releaseId: string; onClose: () => void }) {
  const state = useStore((st) => st.state);
  const { perform, openModal, toast, setPage } = useStore();
  const [tab, setTab] = useState('control');
  const [coverEdit, setCoverEdit] = useState(false);
  const s = state;
  const rel = s?.releases.find((r) => r.id === releaseId);
  const [priceDraft, setPriceDraft] = useState<Record<string, number>>({});
  const [spTab, setSpTab] = useState<'single' | 'album'>('single');
  const [stuntGoal, setStuntGoal] = useState<StuntGoal>('balanced');
  if (!s || !rel) return <Modal title="发行档案" onClose={onClose}><div className="empty">找不到该发行品。</div></Modal>;
  const year = s.date.year;
  const promoWin = releasePromoWindow(s, rel);
  const promoBlocker = releasePromoBlocker(s, rel);
  const promoClosed = !promoWin.ok;
  const artist = s.artists.find((a) => a.id === rel.artistId) ?? s.alumni.find((a) => a.id === rel.artistId);
  const project = s.projects.find((p) => p.id === rel.projectId);
  const fullPL = releaseFullyLoadedPL(s, rel);
  const pressure = competingPressure(s, rel);
  const isSingle = rel.kind === 'single';
  const certMult = rel.certMult ?? 1;
  const suggested: Partial<Record<FormatId, number>> = {}; for (const f of rel.formats) suggested[f] = suggestedUnitPrice(f, year, certMult);
  const curPrices: Partial<Record<FormatId, number>> = { ...Object.fromEntries(rel.formats.map((f) => [f, rel.prices?.[f] ?? suggested[f] ?? 1])), ...priceDraft } as any;
  const advisor = priceAdvisor(rel.kind, rel.formats, curPrices, suggested, year, certMult);
  const tide = useMemo(() => {
    const sug = suggestCampaign(s, rel, s.automation.weeklyPromoBudget);
    return sug;
  }, [s, rel]);
  const promoAiTier = useMemo(() => promoTierOf(s, rel), [s, rel]);
  const tabs = [
    { id: 'control', label: '🎛️ 商业发售与概览' }, { id: 'campaign', label: '📣 渠道投放' }, { id: 'specials', label: '✨ 特别企划' },
    { id: 'stunts', label: '🎪 营销活动' }, { id: 'overseas', label: '🌍 海外营销' },
    ...(isSingle ? [{ id: 'radio', label: '📻 电台拍台' }] : []),
    { id: 'charts', label: '📈 走势与数据' }, { id: 'finance', label: '💰 财务历史' }, { id: 'pricing', label: '🏷️ 发行方案 / 定价' },
  ];
  const runPerform = (fn: (d: any) => any, fallback?: string) => reportResult(perform(fn), fallback);
  const m = rel.metrics;
  // r100.2：流媒体时代「累计销量 / 美国累计」= 等效销量（纯销量 + 流媒体折算 / TEA+SEA）；纯销年代两者相同
  const relYear = rel.releaseYear ?? year;
  const equivEra = isSingle ? relYear >= 2013 : relYear >= 2014;
  const pureTotal = rel.totalPureUnits ?? rel.totalUnits;
  const eqWeekly = m.equivalentUnits ?? m.units;
  const chartPos = isSingle ? rel.lastSinglePos : rel.lastAlbumPos;
  const chartLabel = isSingle ? (year < 1958 ? '畅销单曲榜' : 'Hot 100') : 'Billboard 200';
  const prevHistPos = rel.history.length >= 2 ? (isSingle ? (rel.history[rel.history.length - 2].singlePos ?? null) : (rel.history[rel.history.length - 2].albumPos ?? null)) : null;
  const rankDiff = chartPos != null && prevHistPos != null ? prevHistPos - chartPos : null;
  // 专辑曲目打单（仅原始专辑/EP 发行：已上线后可从曲目里选曲发后续单曲；现场专辑不打单；特别版本/精选集/影像作品不适用）
  const albumPromo = (!isSingle && rel.kind === 'album' && project && !rel.editionType && !rel.compilation && rel.category !== 'dvd' && project.releaseId === rel.id)
    ? (project.variant === 'live' ? { live: true, unsingled: [] as typeof project.tracks } : { live: false, unsingled: unsingledTracks(s, project) })
    : null;

  return (
    <Modal title={<span className="row" style={{ gap: 8 }}><CoverArt cover={rel.cover} title={rel.title} size={38} /> <span>{rel.title}</span></span>}
      sub={`${artist?.name ?? ''} · ${isSingle ? '单曲' : rel.editionType ? rel.editionLabel : rel.compilation ? (rel.compilation.kind === 'greatest' ? '精选集' : '厂牌合集') : rel.category === 'dvd' ? (rel.dvdInfo ? '巡演现场 DVD' : '影像作品') : rel.category === 'remix' ? '混音专辑' : (project?.type === 'ep' ? 'EP' : '专辑')} · ${GENRE_MAP[rel.genre]?.name} · ${rel.releaseYear} 年发行 · 第 ${rel.weeksSinceRelease + 1} 周`}
      icon="" size="xwide" onClose={onClose}>
      <Tabs tabs={tabs} value={tab} onChange={setTab} />
      <div className="row" style={{ justifyContent: 'flex-end', marginBottom: 6 }}>
        <button className="btn tiny" title="修改这张专辑/单曲的封面（自定义配色/图案/字体/形状或上传图片；已正式发行也可改，实时生效）" onClick={() => setCoverEdit((v) => !v)}>🎨 {coverEdit ? '收起封面编辑' : '修改封面'}</button>
      </div>
      {coverEdit && (
        <div className="card flat" style={{ padding: 10, marginBottom: 10 }}>
          <div className="card-title" style={{ fontSize: 14 }}>🎨 自定义《{rel.title}》封面 <span className="more">实时生效 · 同步制作企划</span></div>
          <CoverDesigner cover={rel.cover} onChange={(c) => { runPerform((d) => updateReleaseMetaAction(d, rel.id, { cover: c }), '封面修改失败'); }} title={rel.title} artist={artist?.name} genre={rel.genre} year={rel.releaseYear} />
        </div>
      )}

      {!rel.launched && (
        <div className="notice small" style={{ marginBottom: 10, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <span>⏳ <b>已定档企划：</b>将在下次推进周或第 {Math.max(1, (rel.scheduledLaunchAbsWeek ?? rel.releaseAbsWeek) - s.date.absWeek)} 周后正式发行。发行前仍可在「发行方案 / 定价」里调整定价与版本配置；<b>正式上线后立即锁定，不可再改价</b>。</span>
          <button className="btn small ghost" onClick={() => { if (confirm(`取消已定档企划《${rel.title}》？\n未上线的发行方案会撤回（关联企划回到待发行；已投入费用不退回）。`)) { if (runPerform((d) => cancelScheduledReleaseAction(d, rel.id))) onClose(); } }}>🗑️ 取消定档企划</button>
        </div>
      )}
      {rel.launched && <div className="tiny muted" style={{ marginBottom: 8 }}>🔒 本作已正式发行：定价、格式与版本配置已在发行前确定并锁定，不可改价；促销请用特别企划「打折」与营销活动。{promoClosed && <b style={{ color: 'var(--danger-text)' }}> 📦 本作发行已超过 2 年（104 周），进入目录期：不能再打单投放、电台推广、特别企划/营销或发豪华版/改版；仍可正常销售、流媒体、发精选集与周年纪念版。</b>}</div>}
      {rel.launched && promoClosed && !rel.soldCatalog && (
        <div className="notice warn small" style={{ marginBottom: 10 }}>
          📦 <b>目录期限制（发行超过 2 年）：</b>{promoBlocker ?? '发行已超过 2 年（104 周），不能再打单推广'}。目录期只读走势、销量长尾与财务；可继续发精选集、现场版、周年纪念版或在曲库交易中出售曲库。
        </div>
      )}

      {tab === 'control' && (<>
        {albumPromo && (
          <div className="card flat" style={{ padding: 12, marginBottom: 12 }}>
            <div className="card-title" style={{ fontSize: 15 }}>🎵 专辑曲目打单 <span className="more">从专辑里选曲发后续单曲 · 未打单 {albumPromo.unsingled.length} / {project!.tracks.length} 首</span></div>
            {albumPromo.live ? (
              <div className="tiny muted">现场专辑直接整体发行，不拆单曲打单。</div>
            ) : !rel.launched ? (
              <div className="tiny muted">专辑尚未正式上线：上线后可从曲目里选曲发「后续打单曲」（上线前可在筹备向导里先发先行曲）。</div>
            ) : (
              <>
                <div className="row wrap" style={{ gap: 6 }}>
                  {project!.tracks.map((t) => {
                    const srel = trackSingleRelease(s, project!, t);
                    const singled = isTrackSingled(s, project!, t);
                    const lockedFiller = !!t.filler && !t.fillerUnlocked;
                    const fillerTag = t.filler && t.fillerUnlocked ? (t.fillerReworked ? '🎛️ 已回炉 · 可打单' : '🔥 翻红 filler · 可打单') : '';
                    const statusTxt = promoClosed ? '发行已超 2 年 · 停止打单' : lockedFiller ? '🎼 filler · 未扶正不可打单' : t.fromReleaseId ? '旧作新收 · 已发单曲' : srel ? (srel.launched ? (srel.singleRole === 'pre' ? '先行单曲 · 已上线' : srel.singleRole === 'promo' ? '后续单曲 · 已上线' : '已打单') : '单曲已定档 · 待上线') : '已打单';
                    return (
                      <button key={t.id} className={`btn tiny ${singled || lockedFiller || promoClosed ? 'ghost' : 'primary'}`} disabled={singled || lockedFiller || promoClosed}
                        title={promoClosed ? `《${rel.title}》发行已超过 2 年（104 周），不能再从专辑曲目打单（可发精选集/周年纪念版）` : lockedFiller ? `《${t.title}》是量产 filler，尚未扶正：在专辑作品页可回炉重制，或等它随专辑热度自然翻红后解锁打单` : singled ? `《${t.title}》已经作为单曲发行或已定档，不能重复打单` : `从专辑《${project!.title}》里选《${t.title}》发后续单曲：进入后续单曲发行方案，上线当周带动专辑热度 +6、3 周销量 +12%、funnel +3.5%`}
                        onClick={() => openModal({ type: 'releaseWizard', projectId: project!.id, kind: 'single', trackId: t.id, lockTrack: true })}>
                        {t.trackNo}. {t.title}{promoClosed ? ` · ${statusTxt}` : lockedFiller ? ` · ${statusTxt}` : singled ? ` · ${statusTxt}${fillerTag ? '（' + fillerTag + '）' : ''}` : ` · 🎵 发后续单曲${fillerTag ? '（' + fillerTag + '）' : ''}`}
                      </button>
                    );
                  })}
                </div>
                <div className="tiny muted" style={{ marginTop: 6 }}>每首歌只能打单一次（已作为先行曲发过的曲目也不能重复打）。后续单曲正式上线当周：专辑热度 +6、销量加成 3 周 +12%、企划蓄水 funnel +3.5%，并在单曲活跃期按在榜名次、热度与电台持续为专辑引流（同企划单曲合计上限 +48% 销量 / +24% 流媒体）。定档后上线前可在「已定档待上线企划」里取消方案。</div>
              </>
            )}
          </div>
        )}
        <div className="grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <div className="col">
            <div className="card flat" style={{ padding: 12 }}>
              <div className="card-title" style={{ fontSize: 15 }}>📊 当前状态</div>
              <div className="row wrap" style={{ gap: 6, marginBottom: 8 }}>
                <span className={`chip ${chartPos === 1 ? 'gold' : chartPos && chartPos <= 10 ? 'red' : chartPos ? 'blue' : ''}`}>本周 {chartLabel}：{chartPos ? `#${chartPos}` : rel.recurrent ? 'Recurrent（已转出）' : '未上榜'}{rankDiff != null && rankDiff !== 0 ? ` · 较上周${rankDiff > 0 ? `↑${rankDiff}` : `↓${-rankDiff}`}` : chartPos && prevHistPos == null ? ' · 新上榜' : ''}</span>
                {chartPos != null && <span className="chip">上周 {prevHistPos ? `#${prevHistPos}` : '—'}</span>}
                {isSingle && <span className="chip">本周点数 {fmtPoints(m.points ?? 0)}</span>}
                <span className="chip">最高 #{isSingle ? rel.peakSingle ?? '—' : rel.peakAlbum ?? '—'}</span>
                <span className="chip">在榜 {rel.weeksOnChart} 周</span>
                <span className="chip">冠军周数 {rel.weeksAtNo1}</span>
                {rel.soldCatalog && <span className="chip dark">曲库已出售</span>}
                {rel.recurrent && <span className="chip">长尾收入中</span>}
              </div>
              <div className="bar-row"><span className="lbl">热度</span><Bar value={rel.heat} color="#b5442c" /><span className="val">{Math.round(rel.heat)}</span></div>
              {isSingle && <div className="bar-row"><span className="lbl">电台 momentum</span><Bar value={Math.min(100, rel.radioMomentum * 80)} color="#2f6f68" /><span className="val">{(rel.radioMomentum * 100).toFixed(0)}%</span></div>}
              {!isSingle && <div className="tiny muted">专辑 / 现场专辑 / 精选 / 影像作品不走单曲电台打单，没有「电台 momentum」；热度与销量由作品质量、粉丝盘、宣传投放、特别企划与巡演驱动。</div>}
              <div className="kv" style={{ marginTop: 8 }}>
                <span className="k">{equivEra ? '累计等效销量（美国口径）' : '累计销量（美国口径）'}</span><span className="v">{fmtNum(rel.totalUnits)}</span>
                {equivEra && <><span className="k">其中纯销量（不含折算）</span><span className="v">{fmtNum(pureTotal)}（{isSingle ? '实体+数字下载，流媒体按年代换算计入等效销量' : '实体+数字+俱乐部，另计 TEA/SEA'}）</span></>}
                {!isSingle && (rel.totalClubUnits ?? 0) > 0 && <><span className="k">其中唱片俱乐部走量</span><span className="v">{fmtNum(rel.totalClubUnits ?? 0)} 张（已计入累计销量与 RIAA 认证；不计入 Billboard 200 榜单消费量）</span></>}
                <span className="k">累计收入 / 成本</span><span className="v">{fmtMoney(rel.totalRevenue)} / {fmtMoney(rel.totalCost)}</span>
                <span className="k">累计版税支出</span><span className="v">{fmtMoney(rel.totalRoyalties)}</span>
                <span className="k">认证（RIAA）</span><span className="v">{certLevelText(rel)}</span>
                {rel.review && <><span className="k">媒体 / 用户评分</span><span className="v">{rel.review.mediaScore} 分 · {rel.review.userScore.toFixed(1)} / 10</span><span className="k">媒体短评</span><span className="v small" style={{ fontWeight: 400 }}>{rel.review.outlet}：“{rel.review.quote}”</span></>}
              </div>
              {rel.recurrent && <div className="notice" style={{ marginTop: 8 }}>🔁 本作已按 Recurrent 规则退出主榜，仍持续产生长尾销量与流媒体收入。节日主题作品每年 11–12 月自动回归。</div>}
            </div>

            {isSingle ? (
              <div className="card flat" style={{ padding: 12 }}>
                <div className="card-title" style={{ fontSize: 6 + 9 }}>🎛️ 商业发售控制（单曲节奏）</div>
                <div className="row wrap" style={{ gap: 6, marginBottom: 8 }}>
                  <span className="chip">发行策略：{rel.salesPlan === 'wide' ? '全面首发' : rel.salesPlan === 'radio_first' ? '电台预热→择机上架' : '不发售商业单曲'}</span>
                  {rel.salesPlan === 'withheld' && rel.releaseYear >= 1998 && rel.releaseYear <= 2004 && <span className="chip gold" title="1998-12-05 起 Hot 100 允许无商业单曲靠电台播放进榜；1999–2004 电台统治时代实体单曲市场崩塌，airplay-only 是主流发行方式">📻 airplay-only</span>}
                  <span className={`chip ${rel.onSale ? 'green' : 'red'}`}>{rel.onSale ? (rel.limited ? '在售 · 限量控货中' : '在售中') : rel.suspended ? '已暂停商业发售' : '未上架 / 不卖实体数字'}</span>
                  {rel.chartEligible === false && <span className="chip red">无 Hot 100 上榜资格（1999 年前未开卖商业单曲）</span>}
                  {(rel.dropBoostWeeks ?? 0) > 0 && <span className="chip gold">厚积薄发：剩 {rel.dropBoostWeeks} 周，销量 ×{rel.dropBoostMult?.toFixed(2)}</span>}
                  {rel.reissueGlow && <span className="chip gold">重新上架：本周销量 +18%、热度 +5</span>}
                </div>
                <div className="row wrap" style={{ gap: 6 }}>
                  {rel.salesPlan === 'radio_first' && !rel.onSale && !rel.suspended && (
                    <>
                      <button className="btn small primary" onClick={() => runPerform((d) => putSingleOnSaleAction(d, rel.id, 'full'))}>🛒 正式上架商业单曲（全面在售）</button>
                      <button className="btn small" onClick={() => runPerform((d) => putSingleOnSaleAction(d, rel.id, 'limited'))}>限量上架（限量控货）</button>
                    </>
                  )}
                  {rel.onSale && (
                    <>
                      <button className="btn small" onClick={() => runPerform((d) => suspendSingleSaleAction(d, rel.id))}>⏸️ 暂停商业发售</button>
                      <button className="btn small" onClick={() => runPerform((d) => setSingleLimitedAction(d, rel.id, !rel.limited))}>{rel.limited ? '恢复全量供货' : '切换为限量控货（销量×0.25）'}</button>
                    </>
                  )}
                  {rel.suspended && <button className="btn small primary" onClick={() => runPerform((d) => putSingleOnSaleAction(d, rel.id, rel.limited ? 'limited' : 'full'))}>▶ 重新上架（首周销量 +18%、热度 +5）</button>}
                  {rel.salesPlan === 'withheld' && !rel.onSale && <span className="tiny muted">本作不发售商业单曲：电台点播（与专辑联动）照常计入 Hot 100——1998 年第 49 周起无商业单曲也能靠电台进榜（airplay-only）；粉丝只能买专辑，专辑引流更快（此方案发行后不可切换上架；如需商业单曲请另行发行单曲）。</span>}
                </div>
                <div className="tiny muted" style={{ marginTop: 8, lineHeight: 1.65 }}>
                  <b>节奏玩法：</b>电台预热（radio_first）期间电台/流媒体照常跑但无商业销量，1999 年前因未开卖无法进入 Hot 100；选中「上架」后拿到厚积薄发加成——上架首周销量最高 +36%（取决于当时 radioMomentum）。<b>不发售商业单曲（withheld / airplay-only）</b>：1999–2004 电台统治时代实体单曲崩塌后的默认方案（若手动选择了 CD/磁带单曲或 2004 数字单曲，仍可全面首发或电台预热后上架），靠电台播放直接竞争 Hot 100（1998-12-05 起）；2013 年后也可靠流媒体在榜。<b>暂停/重新上架</b>（Loud 时期把二单下载关掉保首单冲冠）：暂停后电台与流媒体继续跑、仍在榜，但不再分流同艺人其他在售单曲的销量；重新上架带 +18% 销量与热度回升。<b>限量控货</b>：销量 ×0.25，把粉丝往专辑/流媒体赶。各年代/地区累计等效销量越接近该市场上限越卖不动（自然饱和渐近衰减，不到顶硬停归零；电台时代物理单曲名义上限尤其低：美国 1999 约 150 万 → 2004 约 20 万张，绝无千万实体单曲）。
                </div>
              </div>
            ) : (
              <div className="card flat" style={{ padding: 12 }}>
                <div className="card-title" style={{ fontSize: 15 }}>💿 专辑版本与特别企划</div>
                <div className="row wrap" style={{ gap: 6, marginBottom: 8 }}>
                  {rel.editionType && <span className="chip purple">{rel.editionLabel}（原版：{s.releases.find((r) => r.id === rel.originalReleaseId)?.title ?? '—'}）</span>}
                  {rel.compilation && <span className="chip purple">{rel.compilation.kind === 'greatest' ? `精选集 · 收录 ${rel.compilation.trackTitles.length} 首 · 冠军单曲 ${rel.compilation.hitCount} 首` : `厂牌合集 · ${rel.compilation.artistIds.length} 组艺人`}</span>}
                  {certMult > 1 && <span className="chip gold">{certMult}CD 多碟套装（单碟价 ×{physicalPriceMult(certMult).toFixed(2)}，认证×{certMult}）</span>}
                  {rel.isHoliday && <span className="chip red">🎄 节日专辑：每年 11–12 月自动暴涨回榜</span>}
                </div>
                <div className="row wrap" style={{ gap: 6 }}>
                  {!rel.editionType && !rel.compilation && rel.category !== 'dvd' && !rel.dvdInfo && (
                    <button className="btn small" onClick={() => openModal({ type: 'edition', originalReleaseId: rel.id })}>✨ 豪华版 / 现场版 / 周年纪念版</button>
                  )}
                  {artist && !rel.compilation && <button className="btn small" onClick={() => openModal({ type: 'compilation', kind: 'greatest', artistId: artist.id })}>📀 为 {artist.name} 发行日本热卖精选集</button>}
                </div>
                {!rel.editionType && !rel.compilation && rel.category !== 'dvd' && year >= 1956 && year <= 2008 && (
                  <div className="notice small" style={{ marginTop: 8 }}>
                    <b>📬 唱片俱乐部铺货</b> <span className="muted">（1956–2008 · Columbia House / BMG 邮购会员渠道）</span>：把专辑铺进会员目录，连续 {CLUB_CAMPAIGN_WEEKS} 周走量（首周最多、每周按 {Math.round(CLUB_DECAY * 100)}% 衰减）；批发价低、利润薄。按 Billboard 口径：俱乐部邮购销量<b>不计入 Billboard 200 榜单消费量</b>（SoundScan 不统计邮购/俱乐部销量），但全部计入 <b>RIAA 认证与累计总销量</b>。
                    {rel.clubCampaign && rel.clubCampaign.weeksLeft > 0 ? (
                      <div className="row wrap" style={{ gap: 5, marginTop: 5 }}>
                        <span className="chip gold">铺货中 · 剩余 {rel.clubCampaign.weeksLeft} / {rel.clubCampaign.totalWeeks} 周</span>
                        <span className="chip">首周铺货 {fmtNum(rel.clubCampaign.baseUnits)} 张</span>
                        <span className="chip">下周约 {fmtNum(Math.round(rel.clubCampaign.baseUnits * Math.pow(CLUB_DECAY, rel.clubCampaign.totalWeeks - rel.clubCampaign.weeksLeft)))} 张</span>
                        <span className="chip green">累计俱乐部销量 {fmtNum(rel.totalClubUnits ?? 0)} 张</span>
                      </div>
                    ) : rel.clubDone ? (
                      <div className="row wrap" style={{ gap: 5, marginTop: 5 }}>
                        <span className="chip">铺货已结束</span>
                        <span className="chip green">累计俱乐部销量 {fmtNum(rel.totalClubUnits ?? 0)} 张（已计入累计销量与 RIAA 认证；不计入 Billboard 200）</span>
                      </div>
                    ) : (
                      <div className="row wrap" style={{ gap: 6, marginTop: 5, alignItems: 'center' }}>
                        <button className="btn tiny primary" disabled={!rel.launched || !!rel.soldCatalog} onClick={() => runPerform((d) => startClubAction(d, rel.id))}>📬 签约唱片俱乐部（{CLUB_CAMPAIGN_WEEKS} 周铺货）</button>
                        <span className="tiny muted">{!rel.launched ? '作品正式发行后才能签约（推进一周启动发行后生效）。' : '签约后从下周结算起连续走量；每张专辑只能签一次。'}</span>
                      </div>
                    )}
                  </div>
                )}
                <div className="section-label">内页交叉宣传（在实体专辑里夹带另一张作品的广告/预告）</div>
                <div className="row wrap" style={{ gap: 6 }}>
                  <select className="input small" style={{ padding: '4px 8px', maxWidth: 220 }} value={rel.crossPromo?.targetKind === 'release' ? rel.crossPromo.targetId : (rel.crossPromo?.targetKind === 'project' ? `p:${rel.crossPromo.targetId}` : '')} onChange={(e) => {
                    const v = e.target.value;
                    if (!v) runPerform((d) => setCrossPromoAction(d, rel.id, null));
                    else if (v.startsWith('p:')) runPerform((d) => setCrossPromoAction(d, rel.id, 'project', v.slice(2)));
                    else runPerform((d) => setCrossPromoAction(d, rel.id, 'release', v));
                  }}>
                    <option value="">不设置交叉宣传（选择下方作品或企划）</option>
                    {s.projects.filter((p) => p.artistId === rel.artistId && p.id !== rel.projectId && (p.status === 'finished' || p.status === 'recording')).slice(-6).map((p) => <option key={p.id} value={`p:${p.id}`}>企划：{p.title}（{p.status === 'finished' ? '待发行' : '制作中'}）</option>)}
                    {s.releases.filter((r) => r.id !== rel.id && r.artistId === rel.artistId && r.launched).slice(-8).map((r) => <option key={r.id} value={r.id}>作品：{r.title}（{r.kind === 'single' ? '单曲' : '专辑'}）</option>)}
                  </select>
                  {rel.crossPromo && <span className="chip green">已设置：{rel.crossPromo.targetKind === 'release' ? s.releases.find((r) => r.id === rel.crossPromo!.targetId)?.title ?? '作品' : s.projects.find((p) => p.id === rel.crossPromo!.targetId)?.title ?? '企划'}</span>}
                </div>
                <div className="tiny muted" style={{ marginTop: 6 }}>豪华版（发行 8 周后，+3–5 首新曲；<b>仅限发行 2 年内</b>）、改版（6 周后，+2–3 首新曲；<b>仅限发行 2 年内</b>）、现场版（6 周后，+8–12 首 Live，需舞台 ≥48 或知名度 ≥25）、周年纪念版（每 5 年，+4–8 首 Demo/混音）都会带动原版回温并再冲一次专辑榜。精选集在日本极受欢迎但伤卖气。</div>
                {rel.compilation?.trackTitles && <div className="tiny muted" style={{ marginTop: 6 }}>收录曲目：{rel.compilation.trackTitles.join('、')}</div>}
                {rel.albumSingleIds && rel.albumSingleIds.length > 0 && <div className="tiny muted" style={{ marginTop: 6 }}>关联单曲：{rel.albumSingleIds.map((id) => s.releases.find((r) => r.id === id)?.title).filter(Boolean).join('、')}</div>}
              </div>
            )}
          </div>
          <div className="col">
            <div className="card flat" style={{ padding: 12 }}>
              <div className="card-title" style={{ fontSize: 15 }}>⚔️ 同艺人竞争单曲分流监控</div>
              <div className="row" style={{ gap: 8 }}><span className="small">当前分流压力</span><div className="grow"><Bar value={pressure.pressure * 100} max={30} color={pressure.pressure > 0.12 ? '#b23a2c' : '#c08a2e'} /></div><span className="mono b">-{(pressure.pressure * 100).toFixed(1)}%</span></div>
              {pressure.competitors.length === 0 ? <div className="tiny muted" style={{ marginTop: 6 }}>目前没有同艺人其他在售单曲分流：你的单曲可以吃满销量。若同时有多首同艺人在售单曲，会互相分流（最多 −20%）；把副线单曲设为「限量/暂停商业发售」可保住主攻单曲的销量。</div> : (
                <div style={{ marginTop: 6 }}>{pressure.competitors.map((c) => <div key={c.id} className="list-row" style={{ padding: '5px 0' }}><span className="grow small">《{c.title}》 热度 {Math.round(c.heat)}</span><button className="btn tiny" onClick={() => { onClose(); openModal({ type: 'releaseDetail', releaseId: c.id }); }}>去处理</button></div>)}</div>
              )}
            </div>
            {isSingle && (
              <div className="card flat" style={{ padding: 12 }}>
                <div className="card-title" style={{ fontSize: 15 }}>🎯 单曲当前周指标</div>
                <div className="kv">
                  <span className="k">销量 / 等效销量</span><span className="v">{fmtCompact(m.units)} / {fmtCompact(m.equivalentUnits ?? m.units)}（{relYear >= 2013 ? '含点播音频流 ÷100 或 150' : '2013 年前无流媒体折算'}）</span>
                  <span className="k">电台听众</span><span className="v">{m.airplay.toFixed(1)} 百万</span>
                  <span className="k">流媒体总播放</span><span className="v">{fmtStreams(m.streamsTotal)}</span>
                  <span className="k">综合点数</span><span className="v">{fmtPoints(m.points)}</span>
                  <span className="k">本周收入 / 利润</span><span className="v">{fmtMoney(m.revenue)} / {fmtMoney(m.profit)}</span>
                  <span className="k">海外销量（计收入）</span><span className="v">{fmtCompact(m.overseasUnits ?? 0)}（{fmtMoney(m.overseasRevenue ?? 0)}）</span>
                </div>
                {m.breakdown && m.breakdown.length > 0 && <div style={{ marginTop: 8 }}>{m.breakdown.map((b) => <div key={b.key} style={{ marginBottom: 4 }}><div className="row between tiny"><span>{b.label}</span><span className="mono">{fmtPoints(b.points)} 点 · {(b.share * 100).toFixed(1)}%</span></div><Bar value={b.share * 100} thin /></div>)}</div>}
              </div>
            )}
            {!isSingle && (
              <div className="card flat" style={{ padding: 12 }}>
                <div className="card-title" style={{ fontSize: 15 }}>🎯 专辑当前周指标</div>
                <div className="kv">
                  <span className="k">纯销量</span><span className="v">{fmtCompact(m.units)}</span>
                  <span className="k">等效销量（含折算）</span><span className="v">{fmtCompact(m.equivalentUnits ?? m.units)}（{relYear >= 2014 ? '纯销 + TEA + SEA' : '2014 年前无流媒体折算'}）</span>
                  <span className="k">消费量（榜单口径，不含俱乐部）</span><span className="v">{fmtCompact(m.chartUnits ?? m.equivalentUnits ?? m.units)}</span>
                  <span className="k">TEA / SEA</span><span className="v">{fmtCompact(m.tea ?? 0)} / {fmtCompact(m.sea ?? 0)}</span>
                  <span className="k">流媒体总播放</span><span className="v">{fmtStreams(m.streamsTotal)}</span>
                  <span className="k">本周收入 / 利润</span><span className="v">{fmtMoney(m.revenue)} / {fmtMoney(m.profit)}</span>
                  <span className="k">认证折算销量</span><span className="v">{fmtCompact(m.certifiedUnits ?? 0)}（累计 {fmtCompact(rel.totalCertUnits ?? 0)}）</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </>)}

      {tab === 'campaign' && (
        <div className="col">
          <div className="notice blue">
            📣 <b>宣传渠道投放</b>：每周投放费用 = 渠道基础费用 × 档位（轻/中/重）。{rel.campaign.auto ? '当前由宣传主管/托管自动维护：' : '当前为手动控制：'}
            {rel.campaign.auto ? `按每周预算上限 ${fmtMoney(s.automation.weeklyPromoBudget)} 自动配置，当前周投放约 ${fmtMoney(campaignWeeklyCost(s, rel))}。` : `当前周投放约 ${fmtMoney(campaignWeeklyCost(s, rel))}。`}
            本周合计投放费用 <b>{fmtMoney(campaignWeeklyCost(s, rel))}</b>。
          </div>
          <div className="notice">
            {promoAiTier.icon} <b>宣传主管评级：{promoAiTier.label}档</b>（{promoAiTier.reason}）。
            <span className="tiny muted"> 三档：🔥 猛推（新人 / 值得推）→ 全渠道砸资源；♻️ 维持热度（火过的）→ 中档维持曝光；💰 性价比（没投入价值）→ 只留电台 / 公关稿 / 社媒等低成本渠道。周预算先按档分（猛推 70% · 维持 25% · 性价比 5%），档内按作品优先级分配。</span>
          </div>
          <div className="row wrap">
            <label className="row small" style={{ gap: 6, cursor: promoClosed ? 'not-allowed' : 'pointer', opacity: promoClosed ? 0.5 : 1 }}><input type="checkbox" disabled={promoClosed} checked={rel.campaign.auto} onChange={(e) => { if (promoClosed) return; perform((d) => setReleaseAutoCampaignAction(d, rel.id, e.target.checked)); toast(e.target.checked ? '已交由宣传主管/托管自动投放' : '已切换为手动投放', 'info'); }} /> 自动投放（宣传主管/托管维护）</label>
            {!rel.campaign.auto && <button className="btn small" disabled={promoClosed} onClick={() => { if (promoClosed) return; tide.levels && Object.entries(tide.levels).forEach(([ch, lv]) => { perform((d) => setReleaseChannelAction(d, rel.id, ch as any, (lv ?? 0) as any)); }); toast(`已按预算建议配置投放（约 ${fmtMoney(tide.cost)} / 周）`, 'good'); }}>采纳建议配置（约 {fmtMoney(tide.cost)} / 周）</button>}
            <span className="tiny muted">渠道可用性随年代变化：{s.date.year} 年可用 {availableChannels(year).length} 个渠道</span>
          </div>
          <div className="grid g2" style={{ gap: 10 }}>
            {availableChannels(year).map((ch) => {
              const lv = rel.campaign.levels[ch] ?? 0;
              const st = channelStrength(ch, year);
              const descr = channelDesc(ch, year);
              const nm = channelName(ch, year);
              return (
                <div key={ch} className="card flat" style={{ padding: '10px 12px' }}>
                  <div className="row between">
                    <div className="grow"><b className="small">{nm}</b> <span className="chip" style={{ marginLeft: 4 }}>强度 ×{st.toFixed(2)}</span>{tide.levels[ch] && !rel.campaign.auto && <span className="chip green" style={{ marginLeft: 4 }}>建议 {tide.levels[ch] === 1 ? '轻' : tide.levels[ch] === 2 ? '中' : '重'}档</span>}</div>
                    <div className="level-pills">
                      {([0, 1, 2, 3] as const).map((n) => <button key={n} className={`level-pill ${lv === n ? 'on' : ''} ${n === 2 ? 'l2' : n === 3 ? 'l3' : ''}`} disabled={rel.campaign.auto || promoClosed} onClick={() => runPerform((d) => setReleaseChannelAction(d, rel.id, ch, n))}>{n === 0 ? '停' : n === 1 ? '轻' : n === 2 ? '中' : '重'}</button>)}
                    </div>
                  </div>
                  <div className="tiny muted" style={{ marginTop: 4, lineHeight: 1.5 }}>{descr}</div>
                  <div className="tiny" style={{ marginTop: 4 }}>费用：停 $0 · 轻 {fmtMoney(channelCost(ch, 1, year))} · 中 {fmtMoney(channelCost(ch, 2, year))} · 重 {fmtMoney(channelCost(ch, 3, year))} / 周{lv > 0 ? `（当前 ${fmtMoney(channelCost(ch, lv, year))}）` : ''}</div>
                </div>
              );
            })}
          </div>
          <div className="tiny muted">当前周投放建议说明：{tide.notes?.join(' ') ?? '—'}</div>
        </div>
      )}

      {tab === 'specials' && (
        <div className="col">
          <div className="notice">✨ <b>特别企划</b>：按年代解锁的单次冲榜操作（均有冷却与成本，价格随年代通胀调整）。1999–2004 电台统治时代 Payola / 首周强推合约 / 请人 Remix 特别强；2010 年代后网红恶搞视频、TikTok 挑战、流媒体推荐位、灌水、Feat+Remix 接棒；多版本捆绑、门票捆绑、死忠冲榜与公关炒作贯穿各时代。</div>
          <div className="grid g3" style={{ gap: 9 }}>
            {availableSpecials(year).filter((sp) => (SPECIAL_KINDS[sp.id] ?? ['single', 'album']).includes(rel.kind)).map((sp) => {
              const def = SPECIAL_MAP[sp.id];
              const status = specialStatus(s, rel, sp.id);
              const strength = specialStrength(sp.id, year);
              return (
                <div key={sp.id} className={`special-card ${status.ok ? '' : 'disabled'}`}>
                  <div className="sp-head"><span>{def.icon}</span><span>{def.name}</span><span className="chip" style={{ marginLeft: 'auto' }}>{def.tag}</span></div>
                  <div className="sp-desc">{def.desc}</div>
                  <div className="row wrap" style={{ gap: 5 }}>
                    <span className="chip gold">{fmtMoney(status.cost)}</span>
                    <span className="chip">效果 ×{strength.toFixed(2)}</span>
                    {status.cooldownLeft > 0 && <span className="chip red">冷却 {status.cooldownLeft} 周</span>}
                    {status.once && <span className="chip">一次性</span>}
                  </div>
                  {!status.ok && status.reason && <div className="tiny" style={{ color: 'var(--danger-text)' }}>{status.reason}</div>}
                  <button className="btn small primary block" disabled={!status.ok} onClick={() => runPerform((d) => applySpecialAction(d, rel.id, sp.id))}>执行（{fmtMoney(status.cost)}）</button>
                </div>
              );
            })}
          </div>
          <div className="tiny muted">注：上表按当前作品类型（{isSingle ? '单曲' : '专辑'}）与 {year} 年年代规则筛选；不可用或被时代淘汰的企划不会显示。</div>
        </div>
      )}

      {tab === 'stunts' && (
        <div className="col">
          <div className="card flat" style={{ padding: '9px 11px' }}>
            <div className="row wrap" style={{ gap: 8, alignItems: 'center' }}>
              <span className="small b">🎯 现场类活动目标</span>
              <div className="seg">
                {(['balanced', 'sales', 'awareness'] as StuntGoal[]).map((g) => (
                  <button key={g} className={stuntGoal === g ? 'on' : ''} onClick={() => setStuntGoal(g)}>{STUNT_GOAL_LABEL[g]}</button>
                ))}
              </div>
              <span className="tiny muted">对晨间新闻 / 深夜秀 / 综艺 / 音乐节 / 签售 / 电台扫楼 / 校园行生效：<b>均衡</b>=原版效果；<b>冲销量</b>=本周销量与电台加成更高、涨粉与口碑减半（适合已有名气的艺人）；<b>涨知名度</b>=涨粉、口碑与话题更高、销量加成减弱（适合新人）。格莱美公关、VMA、超级碗为固定效果。</span>
            </div>
          </div>
          {(['large', 'medium', 'small'] as const).map((tier) => (
            <div key={tier}>
              <div className="section-label" style={{ marginTop: 0 }}>{STUNT_TIER_LABEL[tier]}</div>
              <div className="grid g3" style={{ gap: 9 }}>
                {STUNTS.filter((st) => st.tier === tier).map((st) => {
                  const status = stuntStatus(s, rel, st.id);
                  const canGoal = stuntSupportsGoal(st.id);
                  const gNow = canGoal ? stuntGoal : 'balanced';
                  return (
                    <div key={st.id} className={`special-card ${status.ok ? '' : 'disabled'}`}>
                      <div className="sp-head"><span>{st.icon}</span><span>{st.name}</span>{status.cd > 0 ? <span className="chip red" style={{ marginLeft: 'auto' }}>冷却 {status.cd} 周</span> : canGoal && gNow !== 'balanced' ? <span className="chip gold" style={{ marginLeft: 'auto' }}>🎯 {STUNT_GOAL_LABEL[gNow]}</span> : null}</div>
                      <div className="sp-desc">{st.desc}</div>
                      <div className="row wrap" style={{ gap: 5 }}><span className="chip gold">{fmtMoney(status.cost)}</span>{canGoal && gNow !== 'balanced' && <span className="chip blue">目标：{STUNT_GOAL_LABEL[gNow]}</span>}{!status.ok && status.reason && <span className="tiny" style={{ color: 'var(--danger-text)' }}>{status.reason}</span>}</div>
                      <button className="btn small primary block" disabled={!status.ok} onClick={() => runPerform((d) => applyStuntAction(d, rel.id, st.id, gNow))}>安排活动（{fmtMoney(status.cost)}）{canGoal && gNow !== 'balanced' ? ` · ${STUNT_GOAL_LABEL[gNow]}` : ''}</button>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
          <div className="tiny muted">大档：格莱美公关 / VMA 名场面 / 超级碗中场秀；中档：晨间新闻 / 深夜秀 / 热门综艺 / 音乐节压轴；小档：商场签售 / 电台扫楼 / 校园行。上节目类活动对“口无遮拦”的艺人（戏精/派对动物/骄傲等）有翻车概率，可能掉口碑或变黑红。</div>
        </div>
      )}

      {tab === 'charts' && (() => {
        const fullHist = rel.history;
        const fullRanks = fullHist.map((h) => (isSingle ? (h.singlePos ?? null) : (h.albumPos ?? null)));
        const hasRank = fullRanks.some((v) => v != null);
        const outWeeks = fullRanks.filter((v) => v == null).length;
        // 省略只针对专辑：专辑超过 100 周时只显示前 20 周 + 后 20 周；单曲始终完整显示
        const truncateTable = !isSingle && fullHist.length > 100;
        const tableItems: ({ kind: 'row'; h: typeof fullHist[number]; idx: number } | { kind: 'gap'; omitted: number })[] = !truncateTable
          ? fullHist.slice().reverse().map((h, idx) => ({ kind: 'row' as const, h, idx }))
          : [
              ...fullHist.slice(-20).reverse().map((h, idx) => ({ kind: 'row' as const, h, idx })),
              { kind: 'gap' as const, omitted: fullHist.length - 40 },
              ...fullHist.slice(0, 20).reverse().map((h, idx) => ({ kind: 'row' as const, h, idx })),
            ];
        const ovRegionRows = m.regions ?? [];
        const ovWeekUnits = ovRegionRows.reduce((t, r) => t + r.units, 0);
        const ovWeekEq = ovRegionRows.reduce((t, r) => t + (r.equivalentUnits ?? r.units), 0);
        const ovWeekRev = ovRegionRows.reduce((t, r) => t + r.revenue, 0);
        const ovCumUnits = ovRegionRows.reduce((t, r) => t + (rel.regionCumUnits?.[r.id] ?? 0), 0);
        const ovCumRev = ovRegionRows.reduce((t, r) => t + (rel.regionCumRevenue?.[r.id] ?? 0), 0);
        const allCumUnits = (rel.totalUnits ?? 0) + ovCumUnits;
        const usWeekRev = Math.max(0, (m.revenue ?? 0) - ovWeekRev);
        const usCumRev = Math.max(0, (rel.totalRevenue ?? 0) - ovCumRev);
        return (
        <div className="grid" style={{ gridTemplateColumns: '1.1fr .9fr' }}>
          <div className="card flat" style={{ padding: 12 }}>
            <div className="card-title" style={{ fontSize: 15 }}>📈 在榜走势（全部 {fullHist.length} 周 · 名次曲线 + 走势数字）</div>
            {fullHist.length > 1 && hasRank ? (
              <TrendChart
                labels={fullHist.map((h) => `${h.year}·W${h.week}`)} height={140} invertY yMinZero={false} showDetail={false}
                series={[{ name: `${chartLabel} 名次`, color: '#b5442c', values: fullRanks, rank: true, fmt: (v) => `#${Math.round(v)}` }]}
                valueFmt={(v) => `#${Math.round(v)}`} emptyText="尚未上榜（未上榜周在走势数字中合并显示为单个 OUT）。"
              />
            ) : <div className="empty">在榜周数还太少，暂无走势曲线。</div>}
            <SequenceLine tokens={fullRanks} label="走势" collapseOver={isSingle ? 999999 : 100} head={20} tail={20} />
            <div className="row wrap" style={{ gap: 6, marginTop: 6 }}>
              <span className="chip">共 {fullHist.length} 周</span>
              <span className="chip">在榜 {rel.weeksOnChart} 周</span>
              <span className="chip">未上榜 {outWeeks} 周</span>
              <span className="chip gold">最高 #{isSingle ? (rel.peakSingle ?? '—') : (rel.peakAlbum ?? '—')}</span>
              <span className="chip">当前 {chartLabel} {chartPos ? `#${chartPos}` : rel.recurrent ? '已转 Recurrent' : '未上榜'}</span>
            </div>
            <div className="tiny muted" style={{ marginTop: 6 }}>折线越高 = 名次越高；未上榜周在曲线上留空，走势数字合并显示为单个 OUT（不逐周重复，专辑超过 100 周只显示前 20 与后 20 周）；周度记录里未上榜记为「—」。当前 {chartLabel} {chartPos ? `#${chartPos}` : rel.recurrent ? '已转 Recurrent' : '未上榜'}；后劲取决于：热度维持、电台 momentum、宣传投放、特别企划与节日档期。</div>
            {rel.recurrent && <div className="notice" style={{ marginTop: 8 }}>🔁 已转 Recurrent：退出主榜但持续有长尾销售收入。再次大力宣传也难回主榜（节日主题除外，每年 11–12 月自动回归）。</div>}
          </div>
          <div className="card flat" style={{ padding: 12 }}>
            <div className="card-title" style={{ fontSize: 15 }}>📊 本周指标拆解</div>
            {m.breakdown && m.breakdown.length > 0 ? m.breakdown.map((b) => <div key={b.key} style={{ marginBottom: 6 }}><div className="row between small"><span><b>{b.label}</b></span><span className="mono">{fmtPoints(b.points)} 点 · {(b.share * 100).toFixed(1)}%</span></div><Bar value={b.share * 100} /></div>) : <div className="tiny muted">暂无拆解数据。</div>}
            <div className="kv" style={{ marginTop: 8 }}>
              <span className="k">本周销量（纯 / 等效）</span><span className="v">{fmtCompact(m.units)} / {fmtCompact(m.equivalentUnits ?? m.units)}{equivEra ? '（等效含流媒体折算）' : ''}</span>
              <span className="k">本周构成（实体 / 数字）</span><span className="v">{fmtCompact(m.physicalUnits)} / {fmtCompact(m.digitalUnits)}</span>
              <span className="k">流媒体：付费/广告/被动/视频</span><span className="v tiny">{fmtStreams(m.streamsPaid)} / {fmtStreams(m.streamsAd)} / {fmtStreams(m.streamsProgrammed)} / {fmtStreams(m.streamsVideo)}</span>
              <span className="k">海外销量（纯 / 等效）/ 收入</span><span className="v">{fmtCompact(m.overseasUnits ?? 0)} / {fmtCompact(m.overseasEquivalentUnits ?? m.overseasUnits ?? 0)} / {fmtMoney(m.overseasRevenue ?? 0)}</span>
            </div>
          </div>
          <div className="card flat" style={{ padding: 12, gridColumn: '1 / -1' }}>
            <div className="card-title" style={{ fontSize: 15 }}>🗓️ 周度数据记录（全部 {fullHist.length} 周{truncateTable ? ' · 专辑超 100 周：前 20 周 + 后 20 周' : ''}）</div>
            <div style={{ maxHeight: 320, overflowY: 'auto' }}>
              <table className="plain weekly-table">
                <thead><tr><th>周</th><th className="right">纯销量</th><th className="right">等效销量</th><th className="right">流媒</th><th className="right">听众(M)</th><th className="right">名次</th><th className="right">点数</th><th className="right">收入</th><th className="right">利润</th></tr></thead>
                <tbody>
                  {tableItems.map((it, i) => it.kind === 'gap' ? (
                    <tr key={`gap-${i}`}><td colSpan={9} className="center tiny muted">… 中间省略 {it.omitted} 周（完整走势见左侧曲线与走势数字）…</td></tr>
                  ) : (
                    <tr key={it.h.absWeek}><td>{it.h.year}·W{it.h.week}</td><td className="right mono" title={(it.h.clubUnits ?? 0) > 0 ? `其中唱片俱乐部走量 ${fmtNum(it.h.clubUnits ?? 0)} 张（已计入累计销量与 RIAA 认证；不计入 Billboard 200 榜单消费量）` : undefined}>{fmtCompact(it.h.units)}{(it.h.clubUnits ?? 0) > 0 ? <span className="tiny muted">（含俱乐部 {fmtCompact(it.h.clubUnits ?? 0)}）</span> : null}</td><td className="right mono" title="等效销量 = 纯销量 + 流媒体折算（单曲：点播音频流/100 或 150；专辑：TEA + SEA）；纯销年代与纯销量相同">{fmtCompact(it.h.equivalentUnits ?? it.h.units)}</td><td className="right mono">{fmtStreams(it.h.streamsTotal)}</td><td className="right mono">{it.h.airplay.toFixed(1)}</td><td className="right mono b">{it.h.singlePos ? `#${it.h.singlePos}` : it.h.albumPos ? `#${it.h.albumPos}` : <span className="muted" title="当周未上榜">—</span>}</td><td className="right mono">{fmtPoints(it.h.points ?? 0)}</td><td className="right mono">{fmtMoney(it.h.revenue)}</td><td className="right mono" style={{ color: it.h.profit >= 0 ? 'var(--good)' : 'var(--bad)' }}>{fmtMoney(it.h.profit)}</td></tr>
                  ))}
                  {fullHist.length === 0 && <tr><td colSpan={9}><div className="empty">尚无周度记录。</div></td></tr>}
                </tbody>
              </table>
            </div>
          </div>
          <div className="card flat" style={{ padding: 12, gridColumn: '1 / -1' }}>
            <div className="card-title" style={{ fontSize: 15 }}>🌍 本周海外地区拆分 · 全球累计销量 <span className="more">美国本土 + 全部海外地区；{equivEra ? '流媒体年代累计为等效销量（纯销 + 折算）' : '纯销量年代累计即销量'}</span></div>
            <div style={{ overflowX: 'auto' }}>
              <table className="plain weekly-table">
                <thead><tr><th>地区</th><th className="right">{equivEra ? '周销量（纯 / 等效）' : '周销量'}</th><th className="right">周收入</th><th className="right">{equivEra ? '总销量（等效）' : '总销量'}</th><th className="right">总收入</th></tr></thead>
                <tbody>
                  <tr className="sum-row">
                    <td><b>🇺🇸 美国本土</b> <span className="tiny muted">· 美国榜 / RIAA 口径</span></td>
                    <td className="right mono">{fmtCompact(m.units ?? 0)}{equivEra ? ` / ${fmtCompact(eqWeekly)}` : ''}</td>
                    <td className="right mono">{fmtMoney(usWeekRev)}</td>
                    <td className="right mono b">{fmtCompact(rel.totalUnits ?? 0)}</td>
                    <td className="right mono">{fmtMoney(usCumRev)}</td>
                  </tr>
                  {ovRegionRows.map((r) => (
                    <tr key={r.id}>
                      <td>{r.flag} {r.name} <span className="tiny muted">· 海外已发行</span></td>
                      <td className="right mono">{fmtCompact(r.units)}{equivEra ? ` / ${fmtCompact(r.equivalentUnits ?? r.units)}` : ''}</td>
                      <td className="right mono">{fmtMoney(r.revenue)}</td>
                      <td className="right mono b">{fmtCompact(rel.regionCumUnits?.[r.id] ?? 0)}</td>
                      <td className="right mono">{fmtMoney(rel.regionCumRevenue?.[r.id] ?? 0)}</td>
                    </tr>
                  ))}
                  {ovRegionRows.length === 0 && <tr><td colSpan={5} className="center tiny muted">尚未在海外地区发行或暂无海外销量；下方仍统计美国本土与所有地区合计。</td></tr>}
                  <tr className="total-row grand-total-row">
                    <td><b>🌍 所有地区合计（含美国）</b> <span className="tiny muted">· 全球累计销量 / 总收入</span></td>
                    <td className="right mono b">{fmtCompact((m.units ?? 0) + ovWeekUnits)}{equivEra ? ` / ${fmtCompact(eqWeekly + ovWeekEq)}` : ''}</td>
                    <td className="right mono b">{fmtMoney(m.revenue ?? 0)}</td>
                    <td className="right mono b">{fmtCompact(allCumUnits)}</td>
                    <td className="right mono b">{fmtMoney(rel.totalRevenue ?? 0)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="tiny muted" style={{ marginTop: 6 }}>所有作品（单曲 / 专辑 / 混音专辑 / 影像作品等）都会显示「所有地区合计（含美国）」的全球累计销量：美国口径累计 {fmtCompact(rel.totalUnits ?? 0)}（{equivEra ? '等效销量，其中纯销量 ' + fmtCompact(pureTotal) : '纯销量'}）+ 海外累计 {fmtCompact(ovCumUnits)}（{equivEra ? '等效销量' : '纯销量'}）。各地区累计按该市场发行年历史名义上限自然饱和——越接近上限周销量与折算越平缓衰减（渐近小长尾，不到顶硬停归零），避免旧版无限长尾与千万级电台时代实体单曲。海外销量不计入美国榜单与 RIAA 认证，只计收入；去「全球市场」可投放地区营销、与当地公司合作或设分公司（日本还有 O 榜与卖气）。</div>
          </div>
        </div>
        );
      })()}

      {tab === 'radio' && isSingle && (
        <div style={{ marginTop: 10 }}>
          <RadioPromoPanel rel={rel} />
        </div>
      )}

      {tab === 'finance' && (
        <div className="grid" style={{ gridTemplateColumns: '.9fr 1.1fr' }}>
          <div className="col">
            <div className="card flat" style={{ padding: 12 }}>
              <div className="card-title" style={{ fontSize: 15 }}>💰 财务总览（全成本口径 r81）</div>
              <div className="grid g2" style={{ gap: 8 }}>
                <div className="kpi"><div className="k">累计收入</div><div className="v">{fmtMoney(rel.totalRevenue)}</div></div>
                <div className="kpi"><div className="k">累计全成本</div><div className="v">{fmtMoney(fullPL.totalCost)}</div><div className="s">运营 {fmtMoney(fullPL.releaseOpsCost)} + 版税 {fmtMoney(fullPL.royaltyCost)} + 录制分摊 {fmtMoney(fullPL.productionCost)}</div></div>
                <div className="kpi"><div className="k">累计利润（全成本）</div><div className="v" style={{ color: fullPL.profit >= 0 ? 'var(--good)' : 'var(--bad)' }}>{fmtMoney(fullPL.profit)}</div><div className="s">{rel.totalRevenue > 0 ? `全成本利润率 ${(fullPL.margin * 100).toFixed(1)}%` : '—'}</div></div>
                <div className="kpi"><div className="k">累计应计版税</div><div className="v">{fmtMoney(fullPL.royaltyCost)}</div><div className="s">现金已付 {fmtMoney(rel.totalRoyalties)}</div></div>
                <div className="kpi"><div className="k">{equivEra ? '累计等效销量（美国）' : '累计销量（美国）'}</div><div className="v">{fmtNum(rel.totalUnits)}</div>{equivEra && <div className="s">纯销量 {fmtNum(pureTotal)}</div>}</div>
                <div className="kpi"><div className="k">累计流媒体</div><div className="v" style={{ fontSize: 13 }}>{fmtStreams(rel.totalStreams)}</div></div>
              </div>
              <div className="notice" style={{ marginTop: 8, fontSize: 11.5 }}>全成本口径：发行期运营（制造 / 宣传 / 发行履约 / 厂牌 8% 分摊 / 其他直接支出）+ 应计版税（艺人版税按全额计提，不因 recoup 抵扣而消失；含词曲 / 制作人）+ 录制分摊（同企划前期 / 周录制 / 母带成本按已上线作品均摊）。不含公司总部固定管理费与未回收预付坏账。</div>
              <div className="notice" style={{ marginTop: 8 }}>单份实体/数字售价与制作成本、多碟规格、渠道批发折扣与官网 D2C 溢价都会影响每张利润。标准单碟 CD 按各年代真实零售价建议（约 $12–16）；总时长超过 80 分钟等超长专辑自动按多碟套装计价：每多一张碟只加收单碟价的 28%（2CD ×1.28、3CD ×1.56），不会出现 $25 的单张 CD。{artist && (artist.contract.type === 'full360' || artist.contract.type === 'recording' || artist.contract.type === 'indentured') && <span>当前艺人合约：{artist.contract.type === 'full360' ? '全约(360)' : artist.contract.type === 'indentured' ? '卖身契' : '唱片约'}，预付金回收进度 {fmtMoney(artist.contract.recouped)} / {fmtMoney(artist.contract.advance)}{artist.contract.type === 'indentured' ? '（含全部收入交叉回收）' : ''}；{artist.contract.publishingShare > 0 ? `公司词曲版权分成 ${(artist.contract.publishingShare * 100).toFixed(0)}%。` : '词曲版权归艺人。'}</span>}{artist?.contract.type === 'distribution' && <span>发行授权约：艺人分成 {(artist.contract.royalty * 100).toFixed(0)}%。</span>}</div>
            </div>
            <div className="card flat" style={{ padding: 12 }}>
              <div className="card-title" style={{ fontSize: 15 }}>💡 提升利润的建议</div>
              <div className="small muted" style={{ lineHeight: 1.7 }}>
                <div>• 定价在发行前的筹备向导 / 企划里就定好（参考定价预测师建议）；正式上线后价格与版本配置锁定，促销请用「特别企划 → 打折」与营销活动，而不是改定价。</div>
                <div>• 官网 D2C 直营 + 签名版 / 限量编号版：毛利高、死忠最爱，还加粉圈口碑。</div>
                <div>• 流媒体时代（2013+）让作品保持流媒体上架；实体时代多碟与多格式组合更赚。</div>
                <div>• 控制投放：停投后热度会回落，回本后及时降档；特别企划集中用在冲榜/首周节点。</div>
                <div>• 海外市场：当地合作 / 分公司能大幅提高海外销量与收入（地区营销在「全球市场」页）。</div>
              </div>
            </div>
          </div>
          <div className="card flat" style={{ padding: 12 }}>
            <div className="card-title" style={{ fontSize: 15 }}>📚 每周收入 / 利润（最近 52 周）</div>
            <div style={{ maxHeight: 420, overflowY: 'auto' }}>
              <table className="plain">
                <thead><tr><th>周</th><th className="right">纯销量</th><th className="right">等效销量</th><th className="right">收入</th><th className="right">利润</th><th className="right">热度</th><th>名次</th></tr></thead>
                <tbody>
                  {rel.history.slice(-52).reverse().map((h, i) => (
                    <tr key={i}><td>{h.year}·W{h.week}</td><td className="right mono">{fmtNum(h.units)}</td><td className="right mono">{fmtNum(h.equivalentUnits ?? h.units)}</td><td className="right mono">{fmtMoney(h.revenue)}</td><td className="right mono" style={{ color: h.profit >= 0 ? 'var(--good)' : 'var(--bad)' }}>{fmtMoney(h.profit)}</td><td className="right mono">{Math.round(h.heat)}</td><td className="mono">{h.singlePos ? `#${h.singlePos}` : h.albumPos ? `#${h.albumPos}` : '—'}</td></tr>
                  ))}
                </tbody>
              </table>
              {rel.history.length === 0 && <div className="empty">尚无周度财务记录。</div>}
            </div>
          </div>
        </div>
      )}

      {tab === 'pricing' && (
        <div className="grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <div className="card flat" style={{ padding: 12 }}>
            <div className="card-title" style={{ fontSize: 15 }}>{rel.launched ? '🔒 发行方案与定价（发行前已确定，上线后锁定）' : '🏷️ 调整发行方案（正式发行前可改；上线后锁定）'}</div>
            <div className="notice small" style={{ marginBottom: 8 }}>
              {rel.launched
                ? '本作已经正式发行：定价、格式、版本配置与发行地区在企划发行前已经确定并锁定，不可补改或调价。想做促销请用特别企划里的「打折」、渠道投放与营销活动。'
                : '本作尚未正式上线（已定档）：现在仍可调整定价、格式与版本配置；正式发行后立即锁定，不可再改价。'}
            </div>
            <table className="plain">
              <thead><tr><th>格式</th><th className="right">建议价</th><th className="right">成本/份</th><th className="right">{rel.launched ? '发行定价' : '定价 $'}</th></tr></thead>
              <tbody>
                {rel.formats.map((f) => (
                  <tr key={f}>
                    <td>{FORMAT_MAP[f]?.name ?? f}</td>
                    <td className="right mono">{fmtPrice(suggested[f] ?? 0)}</td>
                    <td className="right mono">{fmtPrice(unitCostFor(f, year, certMult))}</td>
                    <td className="right mono">{rel.launched ? fmtPrice(curPrices[f] ?? suggested[f] ?? 1) : <PriceInput value={curPrices[f] ?? suggested[f] ?? 1} onChange={(v) => setPriceDraft((p) => ({ ...p, [f]: v }))} width={96} />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!rel.launched && (
              <>
                <div className="notice" style={{ marginTop: 8 }}><b>定价预测师：</b>平均价格 / 建议价 {(advisor.avgPriceVsSuggested * 100).toFixed(0)}%，需求指数 ×{advisor.demandIdx.toFixed(2)}（价格越高需求越低、越低越走量但单件利润薄；r71 弹性 −1.6：提价 20% 掉量约 25%，降价 16% 涨量约 32%；可填价格区间 0.5×–2× 建议价）。{advisor.advice.join(' ')}</div>
                <div className="row" style={{ marginTop: 8 }}>
                  <button className="btn small" onClick={() => setPriceDraft({})}>恢复为建议价</button>
                  <button className="btn small primary" onClick={() => { const merged: Partial<Record<FormatId, number>> = { ...curPrices }; runPerform((d) => updateReleaseOptionsAction(d, rel.id, { prices: merged as any })); setPriceDraft({}); }}>应用定价与版本修改</button>
                </div>
                <div className="section-label">版本配置（发行前可改，上线后锁定）</div>
                <div className="row wrap" style={{ gap: 10 }}>
                  {year >= 1995 && <label className="row small" style={{ gap: 5, cursor: 'pointer' }}><input type="checkbox" checked={!!rel.webStore} onChange={(e) => runPerform((d) => updateReleaseOptionsAction(d, rel.id, { webStore: e.target.checked }))} /> 官网 D2C 直营</label>}
                  <label className="row small" style={{ gap: 5, cursor: 'pointer' }}><input type="checkbox" checked={!!rel.signedEdition} onChange={(e) => runPerform((d) => updateReleaseOptionsAction(d, rel.id, { signedEdition: e.target.checked }))} /> 签名版</label>
                  <label className="row small" style={{ gap: 5, cursor: 'pointer' }}><input type="checkbox" checked={!!rel.limitedEdition} onChange={(e) => runPerform((d) => updateReleaseOptionsAction(d, rel.id, { limitedEdition: e.target.checked }))} /> 限量编号版</label>
                </div>
              </>
            )}
            {rel.launched && (
              <div className="row wrap" style={{ gap: 6, marginTop: 8 }}>
                <span className={`chip ${rel.webStore ? 'green' : ''}`}>官网 D2C 直营：{rel.webStore ? '已开启' : '未开启'}</span>
                <span className={`chip ${rel.signedEdition ? 'green' : ''}`}>签名版：{rel.signedEdition ? '已推出' : '未推出'}</span>
                <span className={`chip ${rel.limitedEdition ? 'green' : ''}`}>限量编号版：{rel.limitedEdition ? '已推出' : '未推出'}</span>
              </div>
            )}
            <div className="tiny muted" style={{ marginTop: 6 }}>官网 D2C 直营提升销量、售价与小费（死忠专属）；签名版与限量编号版提高溢价、死忠需求与粉圈口碑，全部计入榜单与认证。</div>
          </div>
          <div className="card flat" style={{ padding: 12 }}>
            <div className="card-title" style={{ fontSize: 15 }}>📦 渠道与格式现状（发行方案）</div>
            <div className="kv">
              <span className="k">发行格式</span><span className="v">{rel.formats.map((f) => FORMAT_MAP[f]?.name ?? f).join('、')}</span>
              <span className="k">发行定价</span><span className="v">{rel.formats.map((f) => `${FORMAT_MAP[f]?.short ?? f} ${fmtPrice(curPrices[f] ?? suggested[f] ?? 1)}`).join(' · ')}</span>
              <span className="k">上架渠道</span><span className="v small" style={{ fontWeight: 400 }}>{(rel.distChannels ?? suggestRetailChannels(year)).map((c) => CHANNEL_DEF_MAP[c]?.name ?? c).join('、')}</span>
              <span className="k">流媒体</span><span className="v">{rel.streaming ? '已上架' : '未上架'}</span>
              <span className="k">歌词尺度</span><span className="v">{rel.explicitLevel === 'explicit' ? '脏标版' : rel.explicitLevel === 'both' ? '洁净+脏标双版本' : '洁净版'}</span>
              <span className="k">价格档</span><span className="v">{rel.priceTier === 'low' ? '低价走量' : rel.priceTier === 'premium' ? '高端溢价' : '标准'}</span>
              <span className="k">多碟认证倍数</span><span className="v">×{certMult}</span>
            </div>
            <div className="notice small" style={{ marginTop: 8 }}>🔒 {rel.launched ? '以上为本作正式发行时锁定的发行方案。' : '本作尚未上线：在上方调整后点击「应用定价与版本修改」即可生效；上线后锁定。'}促销请使用「✨ 特别企划 → 打折」、渠道投放与营销活动（它们属于发行后的营销支出，不改变作品定价）。</div>
            <div className="tiny muted" style={{ marginTop: 8 }}>本年度流媒体付费/广告/视频单次分成：付费 ${streamRates(year).paid.toFixed(4)} / 广告 ${streamRates(year).ad.toFixed(4)} / 视频 ${streamRates(year).video.toFixed(4)}（随平台与年份变化）。</div>
            {artist && <div className="notice" style={{ marginTop: 8 }}>艺人当前合约：{artist.contract.type === 'full360' ? '全约(360)' : artist.contract.type === 'recording' ? '唱片约' : artist.contract.type === 'management' ? '经纪约' : artist.contract.type === 'indentured' ? '卖身契' : '发行授权约'}（艺人版税 {(artist.contract.royalty * 100).toFixed(1)}%）。</div>}
          </div>
        </div>
      )}

      {tab === 'overseas' && (() => {
        const ovUnits = rel.metrics.overseasUnits ?? 0;
        const ovRev = rel.metrics.overseasRevenue ?? 0;
        return (
          <div className="col">
            {promoClosed && <div className="notice warn small">📦 <b>目录期限制：</b>本作发行已超过 2 年（104 周），不能再投放地区营销或当地合作推广（仍可追加发行地区，让旧作在更多市场上架销售）。</div>}
            <div className="notice small">
              📦 <b>发行地区</b>：🇺🇸 美国本土{overseasRegionsOf(rel).length ? ` + ${overseasRegionsOf(rel).map((id) => REGIONS.find((r) => r.id === id)?.name ?? id).join('、')}` : '（未发行任何海外地区）'}。未发行地区不产生销量、流媒体与当地榜单成绩；可在下方卡片付费「追加发行」，当地首周加成与地区榜周期从当地发行周重新计算。
            </div>
            <div className="notice">
              🌍 <b>海外营销（不影响美国榜与 RIAA 认证）</b>：美国以外只保留销量与收入、巡演、地区营销、当地合作/分公司、丑闻影响、地区欢迎度与曲风口味。本周海外销量约 <b>{fmtNum(ovUnits)}</b>，海外收入约 <b>{fmtMoney(ovRev)}</b>。{!rel.launched && ' 作品尚未正式发行：请先在「推进周」让作品启动后再投放地区营销（或投放后再推进也会保留效果到发行后）。'}
              {artist && (() => { const op = s.regionOps?.['japan']; const b = artist.japanBaiqi ?? 20; return ` 日本卖气 ${Math.round(b)}：${rel.compilation?.kind === 'greatest' ? `∥ 日本精选世界销量加成约 +${Math.round(b * 1.35)}%！` : '∥ 日本新作首两周销量加成 +' + Math.round(b * 0.55) + '%'}${op ? `（当地${op.mode === 'branch' ? '分公司' : '合作'}：${op.name}）` : ''}。`; })()}
            </div>
            <div className="grid g2" style={{ gap: 10 }}>
              {REGIONS.map((r) => {
                const pop = artist ? regionPopOf(artist, r.id) : 0;
                const fitG = releaseGenreForMarket(s, rel, r.id, year);
                const tasteInfo = regionTasteInfo(r.id, fitG, year);
                const taste = tasteInfo.taste;
                const ready = isReleasedOverseas(rel, r.id);
                const expCost = regionExpandCost(s, r.id, year);
                const fans = artist ? regionFansOf(artist, r.id, year) : 0;
                const rg = rel.metrics.regions?.find((x) => x.id === r.id);
                const mk = rel.regionMarketing?.[r.id];
                const op = s.regionOps?.[r.id];
                const disc = op?.mode === 'branch' ? BRANCH_DEF.marketingDiscount : op?.mode === 'partner' ? PARTNER_DEF.marketingDiscount : 0;
                const colDisc = op?.mode === 'branch' ? BRANCH_DEF.collabDiscount : op?.mode === 'partner' ? PARTNER_DEF.collabDiscount : 0;
                const colCost = Math.round(regionCollabCost(year) * (1 - colDisc) / 100) * 100;
                const colCd = op?.mode === 'branch' ? BRANCH_DEF.collabCooldown : op?.mode === 'partner' ? PARTNER_DEF.collabCooldown : 26;
                const lastCol = artist?.cooldowns?.[`rc_${r.id}`];
                const cdLeft = lastCol != null ? Math.max(0, colCd - (s.date.absWeek - lastCol)) : 0;
                return (
                  <div key={r.id} className="card flat" style={{ padding: '10px 12px' }}>
                    <div className="row between">
                      <div className="row" style={{ gap: 8 }}>
                        <span className="flag">{r.flag}</span>
                        <div>
                          <b className="small">{r.name}</b> {ready ? <span className={`chip ${tasteInfo.tier === '最爱' ? 'red' : tasteInfo.tier === '热门' ? 'gold' : tasteInfo.tier === '主流' ? 'green' : tasteInfo.tier === '冷门' ? 'dark' : ''}`} title={`${year} 年 ${r.name} 对 ${GENRE_MAP[fitG]?.name} 的口味 ×${taste.toFixed(2)}（排行 #${tasteInfo.rank}/${tasteInfo.total}，${tasteInfo.tier}）`}>{GENRE_MAP[fitG]?.name} · {tasteInfo.tier} ×{taste.toFixed(2)}</span> : <span className="chip red">未在该地区发行</span>}{fitG !== rel.genre && ready && <span className="chip blue">按最吃香收录曲风：{GENRE_MAP[fitG]?.name}</span>}
                          {ready && <span className="chip" title={`口味每年都在变：较去年 ${tasteInfo.delta >= 0 ? '+' : ''}${tasteInfo.delta} 分，明年预计排行 #${tasteInfo.nextRank}（${tasteInfo.nextScore} 分）`}>排行 #{tasteInfo.rank}/{tasteInfo.total} <span style={{ color: tasteInfo.dir === 'up' ? 'var(--good)' : tasteInfo.dir === 'down' ? 'var(--bad)' : 'inherit', fontWeight: 700 }}>{tasteInfo.dir === 'up' ? `↑${tasteInfo.delta}` : tasteInfo.dir === 'down' ? `↓${Math.abs(tasteInfo.delta)}` : '→'}</span> 明年#{tasteInfo.nextRank}</span>}
                          {op && <span className={`chip ${op.mode === 'branch' ? 'gold' : 'green'}`}>{op.mode === 'branch' ? '🏢 分公司' : '🤝 合作'} · {op.name}</span>}
                          <div className="tiny muted">当地欢迎度 {Math.round(pop)} / 100 · 当地粉丝约 {fmtFans(fans)} · 大盘 {Math.round(regionScale(r.id, year) * 100)}% · 口味每年都在变</div>
                        </div>
                      </div>
                      <div className="right">
                        {ready ? (<><div className="mono b small">{fmtNum(rg?.units ?? 0)} <span className="tiny muted">份/周</span></div><div className="tiny muted">{fmtMoney(rg?.revenue ?? 0)} / 周</div></>) : (<div className="tiny muted">未发行 · $0 / 周</div>)}
                      </div>
                    </div>
                    <div style={{ margin: '6px 0' }}><Bar value={pop} color={pop >= 70 ? '#2e7d5b' : pop >= 40 ? '#c08a2e' : '#9a8a78'} thin /></div>
                    {mk && mk.weeksLeft > 0 && ready && <div className="notice good tiny" style={{ padding: '3px 7px' }}>📣 正在投放：{REGION_MARKETING_LEVELS[mk.level - 1].name}（剩余 {mk.weeksLeft} 周，当地销量 +{Math.round(REGION_MARKETING_LEVELS[mk.level - 1].boost * 100)}%）</div>}
                    {!ready && (
                      <div className="row wrap" style={{ gap: 6, marginTop: 6, alignItems: 'center' }}>
                        <span className="tiny muted">本作尚未在{r.name}上架，地区营销与当地合作暂不生效。</span>
                        <button className="btn tiny primary" disabled={rel.soldCatalog} title="补发铺货成本：随年代通胀，当地合作/分公司可减免；可从本周起在該地区产生销量、流媒体与当地榜单成绩" onClick={() => runPerform((d) => expandReleaseRegionsAction(d, rel.id, [r.id]) as any)}>📦 追加发行到{r.name}（{fmtMoney(expCost)}）</button>
                      </div>
                    )}
                    {ready && <div className="row wrap" style={{ gap: 5, marginTop: 6 }}>
                      <span className="tiny muted">地区营销：</span>
                      {REGION_MARKETING_LEVELS.map((l) => {
                        const cost = Math.round(regionMarketingCost(l.level, year) * (1 - disc) / 100) * 100;
                        return <button key={l.level} className="btn tiny" title={`${l.name}：${l.desc} 欢迎度 +${l.popGain}，未来 ${l.weeks} 周当地销量 +${Math.round(l.boost * 100)}%${disc ? `（已减免 ${Math.round(disc * 100)}%）` : ''}`} disabled={rel.soldCatalog || promoClosed} onClick={() => runPerform((d) => applyRegionMarketingAction(d, rel.id, r.id, l.level))}>{l.level === 1 ? '轻' : l.level === 2 ? '中' : '大'} {fmtMoney(cost)}</button>;
                      })}
                      <button className="btn tiny teal" disabled={!artist || rel.soldCatalog || !!cdLeft || promoClosed} title={promoClosed ? '发行超过 2 年，不能再做当地合作推广' : !artist ? '需要艺人仍在公司' : `与当地顶流歌手/厂牌/王牌节目合作（需当地欢迎度 ≥ 30）：大幅提升当地欢迎度与话题度，并让本作在当地获得 8 周大型推广${colDisc ? `；当前费用减免 ${Math.round(colDisc * 100)}%` : ''}`} onClick={() => runPerform((d) => regionCollabAction(d, artist!.id, r.id, rel.id))}>{cdLeft > 0 ? `合作冷却 ${cdLeft} 周` : `🤝 当地合作 ${fmtMoney(colCost)}`}</button>
                    </div>}
                  </div>
                );
              })}
            </div>
            <div className="row wrap between">
              <div className="tiny muted">轻/中/大：轻 $base（欢迎度 +3.5、销量 +18%、4 周）· 中（+8、+34%、5 周）· 大（+15、+60%、6 周）；基础费用随年代通胀调整。当地合作（欢迎度 ≥ 30 可发起）：欢迎度 +9~13、话题度 +9，并给本作 8 周大型推广；有冷却。当地公司合作/分公司可减免营销与合作费用并提升基础销量。</div>
              <button className="btn small" onClick={() => { onClose(); setPage('global'); }}>前往全球市场管理当地合作 / 分公司 →</button>
            </div>
          </div>
        );
      })()}
    </Modal>
  );
}

function certLevelText(rel: Release): string {
  const u = rel.totalCertUnits ?? 0;
  const mult = rel.kind === 'album' ? 1 : 1;
  void mult;
  if (u >= 10_000_000) return `💎 钻石（${fmtNum(u)} 认证单位）`;
  if (u >= 1_000_000) return `💿 白金 ×${Math.floor(u / 1_000_000)}（${fmtNum(u)} 认证单位）`;
  if (u >= 500_000) return `🥇 金唱片（${fmtNum(u)} 认证单位）`;
  return `尚未认证（${fmtNum(u)} 认证单位）`;
}
