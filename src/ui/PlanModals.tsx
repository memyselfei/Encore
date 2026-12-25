/* r50：全品类企划弹窗
 * 原则：所有独立发行的作品（精选集 / 厂牌合辑、特别版本、影像作品 MV合集/现场精选/纪录片、巡演现场 DVD、豪华版混音单曲）
 * 都是「企划」——先在企划里把内容 + 发行格式、定价、版本配置、渠道与发行地区定好，再定档发行；
 * 正式上线后定价与版本配置锁定（见 ReleaseDetailModal 定价页签只读 + updateReleaseOptionsAction 拒绝改动）。
 * 复用统一的 ReleasePlanState / ReleasePlanPanel。 */
import React, { useMemo, useState } from 'react';
import { useStore, reportResult } from '../store';
import type { EditionType, FormatId, GameState, GenreId, Release, SalesPlan } from '../game/types';
import { clamp } from '../game/rng';
import { availableFormats, formatDemand, FORMAT_MAP, dollarScale } from '../game/eras';
import {
  defaultFormats, defaultPricesForFormats, suggestedUnitPrice, unitCostFor, discTierForDuration, canCreateEdition,
  canCreateGreatestHits, greatestHitsEligibleArtists, canCreateLabelComp, isPhysicalFormat, physicalPriceMult, type ReleaseConfig,
} from '../game/releases';
import { priceAdvisor } from '../game/forecast';
import { availableRetailChannels, suggestRetailChannels } from '../game/channels';
import { REGIONS, suggestOverseasRegions } from '../game/global';
import { DVD_TIERS, DVD_EXTRAS, VIDEO_WORK_TYPES } from '../game/releaseextras';
import {
  releaseEditionAction, releaseCompilationAction, releaseVideoWorkAction, releaseTourDvdAction, deluxeRemixSingleAction,
} from '../game/actions';
import { Modal, Seg, fmtMoney, fmtNum, fmtPrice } from './components';

/* ============================ 统一发行方案（定价 / 格式 / 版本 / 渠道 / 地区） ============================ */

export interface ReleasePlanState {
  formats: FormatId[];
  prices: Partial<Record<FormatId, number>>;
  streaming: boolean;
  distChannels: string[];
  webStore: boolean;
  signedEdition: boolean;
  limitedEdition: boolean;
  overseasRegions: string[];
  explicitLevel: 'clean' | 'explicit' | 'both';
  campaignAuto: boolean;
  salesPlan: SalesPlan;
  limited: boolean;
}

export function initReleasePlanState(
  s: GameState,
  kind: 'single' | 'album',
  year: number,
  opts: {
    certMult?: number;
    formats?: FormatId[];
    prices?: Partial<Record<FormatId, number>>;
    explicitLevel?: ReleasePlanState['explicitLevel'];
    streaming?: boolean;
    recommendedRegions?: string[];
  } = {},
): ReleasePlanState {
  const certMult = opts.certMult ?? 1;
  const formats = opts.formats ?? defaultFormats(s, kind, year);
  return {
    formats,
    prices: opts.prices ?? defaultPricesForFormats(formats, year, certMult),
    streaming: opts.streaming ?? (kind === 'album' ? true : year >= 2013),
    distChannels: suggestRetailChannels(year),
    webStore: false,
    signedEdition: false,
    limitedEdition: false,
    overseasRegions: opts.recommendedRegions ?? [],
    explicitLevel: opts.explicitLevel ?? 'clean',
    campaignAuto: true,
    salesPlan: 'wide',
    limited: false,
  };
}

export function planStateToConfig(st: ReleasePlanState): ReleaseConfig {
  return {
    formats: st.formats,
    prices: st.prices,
    streaming: st.streaming,
    distChannels: st.distChannels,
    webStore: st.webStore,
    signedEdition: st.signedEdition,
    limitedEdition: st.limitedEdition,
    overseasRegions: st.overseasRegions,
    explicitLevel: st.explicitLevel,
    campaignAuto: st.campaignAuto,
    salesPlan: st.salesPlan,
    limited: st.limited,
  };
}

/** 价格输入框（与发行向导同款的文本草稿输入，避免改价时被建议价弹回） */
function PlanPriceInput({ value, onChange, width = 86, min = 0.5 }: { value: number; onChange: (v: number) => void; width?: number; min?: number }) {
  const [text, setText] = useState<string>(() => String(value));
  React.useEffect(() => { setText((prev) => (Number(prev) === value ? prev : String(value))); }, [value]);
  return (
    <input
      className="input tiny" type="number" inputMode="decimal" step="0.5" min={min}
      style={{ width, padding: '3px 6px', textAlign: 'right' }}
      value={text}
      onChange={(e) => {
        const raw = e.target.value; setText(raw); const n = Number(raw);
        if (raw.trim() !== '' && Number.isFinite(n) && n >= min) onChange(Math.round(n * 100) / 100);
      }}
      onBlur={() => {
        const n = Number(text);
        if (text.trim() === '' || !Number.isFinite(n) || n < min) { setText(String(value)); return; }
        const v = Math.max(min, Math.round(n * 100) / 100); onChange(v); setText(String(v));
      }}
    />
  );
}

/** 发行方案面板：格式与定价、定价预测师、版本配置、流媒体、渠道、发行地区、歌词尺度 */
export function ReleasePlanPanel({ s, kind, year, certMult = 1, state, onChange, formatsLocked, streamingAllowed = true, explicitAllowed = true, recommendedRegions, notice }: {
  s: GameState; kind: 'single' | 'album'; year: number; certMult?: number;
  state: ReleasePlanState; onChange: React.Dispatch<React.SetStateAction<ReleasePlanState>>;
  formatsLocked?: boolean; streamingAllowed?: boolean; explicitAllowed?: boolean;
  recommendedRegions?: string[]; notice?: string;
}) {
  const scaleNote = formatsLocked ? '影像作品专用影像碟（VHS/LD/DVD/蓝光统一按影像碟定价）' : '';
  const visibleFormats = formatsLocked
    ? state.formats.map((id) => ({ id, name: FORMAT_MAP[id]?.name ?? id, desc: scaleNote }))
    : availableFormats(kind, year);
  const dMax = Math.max(...visibleFormats.map((f) => formatDemand(f.id, year)), 0.0001);
  const suggested: Partial<Record<FormatId, number>> = {};
  for (const id of state.formats) suggested[id] = suggestedUnitPrice(id, year, certMult);
  const advisor = useMemo(() => priceAdvisor(kind, state.formats, state.prices, suggested, year, certMult), [kind, state.formats, state.prices, year, certMult]);
  const toggleFormat = (fid: FormatId) => {
    if (formatsLocked) return;
    onChange((p) => {
      const on = p.formats.includes(fid);
      const next = on ? p.formats.filter((x) => x !== fid) : [...p.formats, fid];
      if (next.length === 0) return p;
      return { ...p, formats: next, prices: { ...p.prices, [fid]: p.prices[fid] ?? suggestedUnitPrice(fid, year, certMult) } };
    });
  };
  const rec = recommendedRegions ?? [];
  const chans: { cat: 'physical' | 'digital' | 'stream'; label: string }[] = [
    { cat: 'physical', label: '实体销售渠道' }, { cat: 'digital', label: '数字下载渠道' }, { cat: 'stream', label: '流媒体平台' },
  ];
  return (
    <div className="col" style={{ gap: 10 }}>
      {notice && <div className="notice small">{notice}</div>}
      <div className="card flat" style={{ padding: 12 }}>
        <div className="card-title" style={{ fontSize: 15 }}>💿 发行格式与定价 {kind === 'album' && certMult > 1 && <span className="chip gold">{certMult}CD 多碟套装（单碟价 ×{physicalPriceMult(certMult).toFixed(2)}，认证×{certMult}）</span>} <span className="tiny muted" style={{ fontWeight: 400 }}>· 发行前确定；正式上线后定价与格式锁定，不可再改价</span></div>
        <div className="grid g3" style={{ gap: 7 }}>
          {visibleFormats.map((f) => {
            const on = formatsLocked ? true : state.formats.includes(f.id);
            const suc = suggestedUnitPrice(f.id, year, certMult);
            const dShare = formatDemand(f.id, year) / dMax;
            return (
              <div key={f.id} className={`pick-card ${on ? 'sel' : ''}`} style={{ padding: '7px 9px', cursor: formatsLocked ? 'default' : 'pointer' }} onClick={() => toggleFormat(f.id)}>
                <div className="row between">
                  <span className="pick-title" style={{ fontSize: 12.5 }}>{on ? '☑' : '☐'} {f.name} {!formatsLocked && <span className={`chip ${dShare < 0.22 ? 'red' : dShare > 0.6 ? 'green' : ''}`} style={{ fontSize: 10 }}>需求 {Math.round(dShare * 100)}%{dShare < 0.22 ? ' · 小众/收藏向' : ''}</span>}</span>
                  <span className="tiny mono">建议 {fmtPrice(suc)}</span>
                </div>
                {kind === 'album' && certMult > 1 && isPhysicalFormat(f.id) && <div className="tiny muted">多碟套装价：单碟 {fmtPrice(suggestedUnitPrice(f.id, year, 1))} × {physicalPriceMult(certMult).toFixed(2)}（{certMult} 碟）</div>}
                <div className="pick-desc" style={{ fontSize: 11 }}>{f.desc}</div>
                <div className="row between" style={{ marginTop: 4 }}>
                  <span className="tiny muted">单份成本 {fmtPrice(unitCostFor(f.id, year, certMult))}</span>
                  {on && (
                    <span className="row" style={{ gap: 3 }} onClick={(e) => e.stopPropagation()}>
                      <span className="tiny">售价 $</span>
                      <PlanPriceInput value={state.prices[f.id] ?? suc} onChange={(v) => onChange((p) => ({ ...p, prices: { ...p.prices, [f.id]: v } }))} width={82} />
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        {state.formats.length === 0 && <div className="tiny" style={{ color: 'var(--bad)', marginTop: 6 }}>至少选择一个发行格式。</div>}
        <div className="notice small" style={{ marginTop: 8 }}>
          <b>定价预测师：</b>平均价格 / 建议价 {(advisor.avgPriceVsSuggested * 100).toFixed(0)}%，需求指数 ×{advisor.demandIdx.toFixed(2)}。{advisor.advice.join(' ')}
        </div>
      </div>

      <div className="card flat" style={{ padding: 12 }}>
        <div className="card-title" style={{ fontSize: 15 }}>🎁 版本配置与发行渠道</div>
        <div className="row wrap" style={{ gap: 12 }}>
          {streamingAllowed && <label className="row small" style={{ gap: 5, cursor: 'pointer' }}><input type="checkbox" checked={state.streaming} onChange={(e) => onChange((p) => ({ ...p, streaming: e.target.checked }))} /> 上架流媒体（2013 年起计入榜单/流媒体折算）</label>}
          {year >= 1995 && <label className="row small" style={{ gap: 5, cursor: 'pointer' }}><input type="checkbox" checked={state.webStore} onChange={(e) => onChange((p) => ({ ...p, webStore: e.target.checked }))} /> 官网 D2C 直营（毛利高、死忠专属）</label>}
          <label className="row small" style={{ gap: 5, cursor: 'pointer' }}><input type="checkbox" checked={state.signedEdition} onChange={(e) => onChange((p) => ({ ...p, signedEdition: e.target.checked }))} /> 签名版（溢价 + 粉圈口碑）</label>
          <label className="row small" style={{ gap: 5, cursor: 'pointer' }}><input type="checkbox" checked={state.limitedEdition} onChange={(e) => onChange((p) => ({ ...p, limitedEdition: e.target.checked }))} /> 限量编号版（稀缺溢价）</label>
          <label className="row small" style={{ gap: 5, cursor: 'pointer' }}><input type="checkbox" checked={state.campaignAuto} onChange={(e) => onChange((p) => ({ ...p, campaignAuto: e.target.checked }))} /> 发行后由宣传主管 / 托管自动投放（取消则手动控渠道）</label>
        </div>
        {explicitAllowed && (
          <div className="row wrap" style={{ gap: 10, marginTop: 8 }}>
            <span className="small">歌词尺度：</span>
            <Seg options={[{ value: 'clean', label: '洁净' }, { value: 'explicit', label: '脏标' }, { value: 'both', label: '双版本' }]} value={state.explicitLevel} onChange={(v) => onChange((p) => ({ ...p, explicitLevel: v as any }))} />
          </div>
        )}
        <div className="section-label">发行渠道（取消勾选可走「只上流媒体 / 只卖实体」等差异化策略）</div>
        <div className="grid g3" style={{ gap: 8 }}>
          {chans.map((c) => (
            <div key={c.cat}>
              <div className="tiny muted b" style={{ marginBottom: 3 }}>{c.label}</div>
              <div className="check-list">
                {availableRetailChannels(c.cat, year).map((ch) => (
                  <label key={ch.id} className="check-item" style={{ padding: '4px 7px' }}>
                    <input type="checkbox" checked={state.distChannels.includes(ch.id)} onChange={(e) => onChange((p) => ({ ...p, distChannels: e.target.checked ? [...new Set([...p.distChannels, ch.id])] : p.distChannels.filter((x) => x !== ch.id) }))} />
                    <span className="small">{ch.name}</span>
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="card flat" style={{ padding: 12 }}>
        <div className="card-title" style={{ fontSize: 15 }}>🌍 发行地区与版本规格 <span className="tiny muted" style={{ fontWeight: 400 }}>· 美国本土始终发行；海外地区按需勾选（未选地区不产生当地销量/榜位）</span></div>
        <div className="row wrap" style={{ gap: 6, marginBottom: 6 }}>
          <button className={`btn tiny ${state.overseasRegions.length === 0 ? 'primary' : ''}`} onClick={() => onChange((p) => ({ ...p, overseasRegions: [] }))}>🇺🇸 仅美国本土</button>
          <button className="btn tiny" disabled={rec.length === 0} title={rec.length === 0 ? '暂无可推荐的海外地区' : '按艺人曲风口味推荐今年最吃香的海外市场'} onClick={() => onChange((p) => ({ ...p, overseasRegions: rec }))}>✨ 按口味推荐（{rec.length}）</button>
          <button className={`btn tiny ${state.overseasRegions.length === REGIONS.length ? 'primary' : ''}`} onClick={() => onChange((p) => ({ ...p, overseasRegions: REGIONS.map((r) => r.id) }))}>🌐 全球发行</button>
          <span className="chip">已选海外 {state.overseasRegions.length} 个地区</span>
        </div>
        <div className="row wrap" style={{ gap: 4 }}>
          {REGIONS.map((r) => {
            const on = state.overseasRegions.includes(r.id);
            return (
              <button key={r.id} className={`opt-btn ${on ? 'sel' : ''}`} title={`${r.name}：点击${on ? '取消' : '勾选'}该海外发行地区`} onClick={() => onChange((p) => ({ ...p, overseasRegions: on ? p.overseasRegions.filter((x) => x !== r.id) : [...p.overseasRegions, r.id] }))}>{on ? '☑' : '☐'} {r.flag} {r.name}</button>
            );
          })}
        </div>
        <div className="tiny muted" style={{ marginTop: 6 }}>当前发行范围：🇺🇸 美国本土{state.overseasRegions.length ? ` + ${state.overseasRegions.map((id) => REGIONS.find((r) => r.id === id)?.name ?? id).join('、')}` : '（无海外地区）'}。日韩为纯实销市场，需带实体格式才能进当地榜。</div>
      </div>
    </div>
  );
}

/* ============================ 精选集 / 厂牌合辑企划（选曲 → 发行方案） ============================ */

export function CompilationModal({ kind, artistId, onClose }: { kind: 'greatest' | 'label'; artistId?: string; onClose: () => void }) {
  const s = useStore((st) => st.state)!;
  const { perform, openModal, toast } = useStore();
  const [mode, setMode] = useState<'greatest' | 'label'>(kind);
  const ghArtists = greatestHitsEligibleArtists(s);
  const [aid, setAid] = useState<string>(() => ghArtists.find((a) => a.id === artistId)?.id ?? ghArtists[0]?.id ?? '');
  const [picks, setPicks] = useState<Record<string, boolean>>({});
  const [title, setTitle] = useState('');
  const [step, setStep] = useState<1 | 2>(1);
  const year = s.date.year;
  const chkG = canCreateGreatestHits(s, aid);
  const chkL = canCreateLabelComp(s);
  const tracks: any[] = mode === 'label' ? (chkL.tracks ?? []) : (chkG.tracks ?? []);
  const chosen = tracks.filter((t) => picks[`${t.projectId}:${t.trackId}`]);
  const minN = mode === 'greatest' ? 8 : 6;
  const artistCount = new Set(chosen.map((t) => t.artistId)).size;
  const cds = mode === 'label' ? (chosen.length > 12 ? 2 : 1) : (chosen.length > 24 ? 3 : chosen.length > 12 ? 2 : 1);
  const dur = chosen.reduce((t, x) => t + x.durationSec, 0);
  const certMult = Math.max(discTierForDuration(dur), cds);
  const recTargetId = mode === 'greatest' ? aid : (chosen[0]?.artistId ?? aid);
  const recArtist = s.artists.find((a) => a.id === recTargetId) ?? (s.alumni ?? []).find((a) => a.id === recTargetId) ?? s.artists[0] ?? ghArtists[0] ?? (s.alumni ?? [])[0];
  const recGenres: GenreId[] = Array.from(new Set(chosen.map((t) => (t.genre ?? 'pop') as GenreId)));
  const recommendedRegions = useMemo(() => (recArtist ? suggestOverseasRegions(s, recArtist, recGenres.length ? recGenres : [recArtist.genre], year) : []), [s, recArtist?.id, recGenres.join(','), year]);
  const [plan, setPlan] = useState<ReleasePlanState>(() => initReleasePlanState(s, 'album', year, {}));
  const toggle = (t: any) => setPicks((p) => ({ ...p, [`${t.projectId}:${t.trackId}`]: !p[`${t.projectId}:${t.trackId}`] }));
  const planCost = mode === 'greatest' ? (chkG.cost ?? 0) : (chkL.cost ?? 0);
  const blockedNext = chosen.length < minN || (mode === 'greatest' ? !chkG.ok : (!chkL.ok || artistCount < 2));
  const defaultTitle = mode === 'greatest' ? `${recArtist?.name ?? '艺人'} 精选辑` : `${s.label.name} 年度精选合辑`;
  const enterPlan = () => {
    if (blockedNext) {
      toast(chosen.length < minN ? `至少选择 ${minN} 首曲目` : mode === 'label' && artistCount < 2 ? '厂牌合辑需要至少 2 位不同艺人的曲目' : '当前条件不足，无法筹备合辑', 'bad');
      return;
    }
    setPlan(initReleasePlanState(s, 'album', year, { certMult, recommendedRegions }));
    setStep(2);
  };
  const submit = () => {
    if (plan.formats.length === 0) { toast('至少选择一个发行格式', 'bad'); return; }
    if (s.label.cash < planCost) { toast(`现金不足：需要 ${fmtMoney(planCost)}`, 'bad'); return; }
    const res: any = perform((d) => releaseCompilationAction(d, {
      kind: mode, artistId: mode === 'greatest' ? aid : undefined,
      picks: chosen.map((t) => ({ projectId: t.projectId, trackId: t.trackId })), title: title.trim() || undefined, cfg: planStateToConfig(plan),
    }) as any);
    if (reportResult(res)) { onClose(); if (res.releaseId) openModal({ type: 'releaseDetail', releaseId: res.releaseId }); }
  };
  return (
    <Modal title={step === 1 ? '📀 精选集 / 厂牌合辑企划' : '📀 合辑企划 · 发行方案（定价 / 格式 / 地区）'}
      sub={step === 1 ? '把已有曲目重新打包成精选集或厂牌合辑：先把曲目选好，下一步定发行格式、定价与版本——所有作品都是企划，发行前定价、上线后锁定' : `《${title.trim() || defaultTitle}》 · ${chosen.length} 首 · ${cds}CD 规格 · 制作费 ${fmtMoney(planCost)} · 下一步提交后定档下周发行`}
      icon="📀" size="wide" onClose={onClose}
      footer={step === 1 ? (
        <><div className="grow small muted">已选 <b>{chosen.length}</b> 首（至少 {minN} 首{mode === 'label' ? ` · 已含 ${artistCount} 位艺人` : ''}）{chosen.length >= 24 ? ' · 自动 2CD+ 多碟规格' : ''}</div>
          <button className="btn ghost" onClick={onClose}>取消</button>
          <button className="btn primary" disabled={chosen.length < minN} title={chosen.length < minN ? `至少选择 ${minN} 首曲目` : ''} onClick={enterPlan}>下一步：定发行方案（定价 / 格式）→</button></>
      ) : (
        <><div className="grow small muted">正式发行前定价与版本配置确定；上线后在发行档案里只能做宣传、折扣与营销活动。制作费 {fmtMoney(planCost)} 在定档时结算（不退回）。</div>
          <button className="btn ghost" onClick={() => setStep(1)}>← 上一步：改曲目</button>
          <button className="btn primary" disabled={blockedNext || plan.formats.length === 0 || s.label.cash < planCost} title={s.label.cash < planCost ? `现金不足：需要 ${fmtMoney(planCost)}` : ''} onClick={submit}>✓ 定档发行《{title.trim() || defaultTitle}》</button></>
      )}>
      {step === 1 ? (
        <>
          <div className="row wrap" style={{ marginBottom: 10 }}>
            <div className="seg"><button className={mode === 'greatest' ? 'on' : ''} onClick={() => { setMode('greatest'); setPicks({}); if (!ghArtists.some((a) => a.id === aid)) setAid(ghArtists[0]?.id ?? ''); }}>🎤 艺人精选集</button><button className={mode === 'label' ? 'on' : ''} onClick={() => { setMode('label'); setPicks({}); }}>🏢 厂牌合辑</button></div>
            {mode === 'greatest' && <select className="input" style={{ width: 240 }} value={aid} onChange={(e) => { setAid(e.target.value); setPicks({}); }}>{ghArtists.length === 0 && <option value="">暂无可发精选的艺人</option>}{ghArtists.map((a) => <option key={a.id} value={a.id}>{a.name}{a.leftAbsWeek != null ? ' · 离队（母带归公司）' : ''}</option>)}</select>}
            <input className="input" style={{ width: 220 }} placeholder={mode === 'greatest' ? '精选集标题（可选）' : '合辑标题（可选）'} value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="notice" style={{ marginBottom: 10 }}>
            {mode === 'greatest'
              ? (chkG.ok ? `制作费约 ${fmtMoney(chkG.cost ?? 0)}（定档时结算）。精选集对粉丝有加分、媒体评分偏低；在日本极受欢迎（销量随艺人卖气放大），但会让艺人卖气下滑 7–30 点。至少 8 首已发行曲目、距上张专辑 5 年。离队但母带仍归公司的艺人也可发精选集。` : (ghArtists.length === 0 ? '暂无可发精选的艺人：需有已发行曲目；离队艺人须母带与录音版权仍归公司。' : `暂不可发精选集：${chkG.reason}`))
              : (chkL.ok ? `制作费约 ${fmtMoney(chkL.cost ?? 0)}（定档时结算）。厂牌合辑需要至少 2 位有已发行作品的旗下艺人、6–24 首曲目，每两年一张；参与艺人都会涨粉。` : `暂不可发厂牌合辑：${chkL.reason}`)}
          </div>
          {chosen.length > 0 && (
            <div className="notice good" style={{ marginBottom: 10 }}>
              {mode === 'greatest' && recArtist && <>日本市场预测：以当前卖气 {Math.round(recArtist.japanBaiqi ?? 20)} 计算，精选在日本会获得约 ×{(1 + ((recArtist.japanBaiqi ?? 20) / 100) * 1.35).toFixed(2)} 的销量加成；发行后卖气将下滑至约 {Math.max(3, Math.round((recArtist.japanBaiqi ?? 20) - clamp(7 + (recArtist.japanBaiqi ?? 20) * 0.24, 7, 30)))}。 </>}
              {chosen.length >= 24 ? '已选 24 首以上：将按 3CD 多碟套装发行（单碟价 ×1.56、认证按规格折算）。' : chosen.length > 12 ? '已选 12 首以上：2CD 多碟套装（单碟价 ×1.28、认证折算）。' : '标准单碟规格（按单碟 CD 零售价）。'}
            </div>
          )}
          <div className="grid g2" style={{ gap: 6, maxHeight: 380, overflowY: 'auto' }}>
            {tracks.map((t) => {
              const key = `${t.projectId}:${t.trackId}`;
              const on = !!picks[key];
              return (
                <label key={key} className="check-item" style={{ background: on ? '#fff5ea' : undefined }}>
                  <input type="checkbox" checked={on} onChange={() => toggle(t)} />
                  <div className="grow"><b className="small">{t.title}</b> {t.fromVault && <span className="chip gold" style={{ fontSize: 10, padding: '0 5px', marginLeft: 4 }}>🗄️ 曲库</span>} <span className="tiny muted">— {t.artistName} · 质 {t.quality} / 钩 {t.hook}{t.peak ? ` · 最高 #${t.peak}` : ''}</span></div>
                </label>
              );
            })}
            {tracks.length === 0 && <div className="empty" style={{ gridColumn: '1/-1' }}>没有可选曲目。</div>}
          </div>
        </>
      ) : (
        <div className="col" style={{ gap: 10 }}>
          <div className="notice small">🎼 企划摘要：{mode === 'greatest' ? '艺人精选集' : '厂牌合辑'}《{title.trim() || defaultTitle}》 · {chosen.length} 首 · {cds}CD 规格 · 制作费 {fmtMoney(planCost)}。下面是本作的发行方案：<b>定价、格式、版本配置与发行地区在正式发行前确定；上线后定价与版本配置锁定。</b></div>
          <ReleasePlanPanel s={s} kind="album" year={year} certMult={certMult} state={plan} onChange={setPlan} recommendedRegions={recommendedRegions} />
        </div>
      )}
    </Modal>
  );
}

/* ============================ 特别版本企划（豪华版 / 现场版 / 周年纪念版） ============================ */

export function EditionModal({ originalReleaseId, onClose }: { originalReleaseId?: string; onClose: () => void }) {
  const s = useStore((st) => st.state)!;
  const { perform, openModal, toast } = useStore();
  const year = s.date.year;
  const albums = useMemo(() => s.releases.filter((r) => r.kind === 'album' && !r.editionType && !r.compilation && r.category !== 'dvd' && r.launched), [s]);
  const [origId, setOrigId] = useState<string>(() => (originalReleaseId && albums.some((a) => a.id === originalReleaseId) ? originalReleaseId : albums[0]?.id ?? ''));
  const orig = albums.find((a) => a.id === origId);
  const [selType, setSelType] = useState<EditionType | null>(null);
  const origProj = orig ? s.projects.find((p) => p.id === orig.projectId) : undefined;
  const origArtist = orig ? s.artists.find((a) => a.id === orig.artistId) : undefined;
  const [plan, setPlan] = useState<ReleasePlanState>(() => initReleasePlanState(s, 'album', year, {}));
  const types: { id: EditionType; title: string; icon: string; desc: string }[] = [
    { id: 'deluxe', title: '豪华版 (Deluxe)', icon: '✨', desc: '发行满 8 周后推出：加入 3–5 首未曝光新曲，带动原版回温，再冲一次专辑榜。' },
    { id: 'live', title: '现场版 (Live)', icon: '🎤', desc: '发行满 6 周后推出：收录 8–12 首现场录音；需要舞台 ≥48 或知名度 ≥25。' },
    { id: 'repackage', title: '改版专辑 (Repackage / 改版重发)', icon: '🔄', desc: 'r95：发行满 6 周后推出：加收 2–3 首改版新曲 + 换新封面重新发行（K-pop repackage / 华语改版 / 欧美 reissue 常见做法）；销量、流媒体、榜单并入原版，流媒体带动最强、每张专辑限改版 1 次。' },
    { id: 'anniversary', title: '周年纪念版', icon: '🎂', desc: '发行满 5 年倍数周年可推出：附赠 4–8 首未发表 Demo / 混音，收藏价值极高。' },
  ];
  const approxCertMult = (o: Release, t: EditionType) => {
    const dur = o.totalDurationSec ?? (s.projects.find((p) => p.id === o.projectId)?.tracks.reduce((x, tr) => x + tr.durationSec, 0) ?? 0);
    const extra = t === 'deluxe' ? 4 * 215 : t === 'live' ? 10 * 355 : t === 'repackage' ? 2.5 * 230 : 6 * 255;
    return discTierForDuration(dur + extra);
  };
  const recommendedRegions = useMemo(() => {
    if (!orig) return [];
    const a = s.artists.find((x) => x.id === orig.artistId);
    return a ? suggestOverseasRegions(s, a, [orig.genre], year) : [];
  }, [s, origId, year]);
  const pickType = (t: EditionType) => {
    if (!orig) return;
    setSelType(t);
    setPlan(initReleasePlanState(s, 'album', year, { certMult: approxCertMult(orig, t), recommendedRegions, explicitLevel: orig.explicitLevel ?? 'clean' }));
  };
  const chk = orig && selType ? canCreateEdition(s, orig, selType) : { ok: false as const, reason: '先选择要推出特别版本的原专辑' };
  const selDef = types.find((t) => t.id === selType);
  const editionLabel = selType === 'deluxe' ? '豪华版' : selType === 'live' ? '现场版' : selType === 'repackage' ? '改版专辑' : selType === 'anniversary' ? `${chk.milestone ?? 0} 周年纪念版` : '特别版本';
  const submit = () => {
    if (!orig || !selType || !chk.ok) { toast(chk.reason ?? '当前不能推出该特别版本', 'bad'); return; }
    if (plan.formats.length === 0) { toast('至少选择一个发行格式', 'bad'); return; }
    if (s.label.cash < (chk.cost ?? 0)) { toast(`现金不足：需要 ${fmtMoney(chk.cost ?? 0)}`, 'bad'); return; }
    const res: any = perform((d) => releaseEditionAction(d, orig.id, selType, planStateToConfig(plan)) as any);
    if (reportResult(res)) { onClose(); if (res.releaseId) openModal({ type: 'releaseDetail', releaseId: res.releaseId }); }
  };
  return (
    <Modal title="✨ 特别版本 / 改版企划（豪华版 / 现场版 / 改版 / 周年纪念版）" sub="特别版本与改版专辑是独立发行的衍生专辑企划：先选原专辑与版本，再定发行格式、定价与版本配置——发行前定价、上线后锁定；定档发行并进入专辑榜、带动原版回温" icon="✨" size="wide" onClose={onClose}
      footer={selType && orig ? (
        <><div className="grow small muted">《{orig.title}》{selDef?.title ?? ''}（{editionLabel}）· 制作费 {fmtMoney(chk.cost ?? 0)} 在定档时结算（不退回）{chk.ok ? '' : ` · ${chk.reason ?? ''}`}</div>
          <button className="btn ghost" onClick={onClose}>取消</button>
          <button className="btn primary" disabled={!chk.ok || plan.formats.length === 0 || s.label.cash < (chk.cost ?? 0)} title={!chk.ok ? (chk.reason ?? '') : s.label.cash < (chk.cost ?? 0) ? `现金不足：需要 ${fmtMoney(chk.cost ?? 0)}` : ''} onClick={submit}>✓ 定档发行《{orig.title} {editionLabel}》</button></>
      ) : <><div className="grow small muted">选好原专辑与版本后，在下方配置发行格式、定价、版本与发行地区，再定档发行。</div><button className="btn" onClick={onClose}>关闭</button></>}>
      {albums.length === 0 ? <div className="empty">还没有已正式发行的专辑 / EP 可以推出特别版本或改版：先发一张专辑，满 6 周后可推出 Live 版或改版专辑、满 8 周后即可推出豪华版、逢 5 年倍数周年可推出纪念版。</div> : (
        <div className="col" style={{ gap: 10 }}>
          <div className="card flat" style={{ padding: 12 }}>
            <div className="field">
              <label>原专辑（已正式发行的专辑 / EP；每个版本各可推出一次）</label>
              <select className="input" value={origId} onChange={(e) => { setOrigId(e.target.value); setSelType(null); }}>
                {albums.map((a) => <option key={a.id} value={a.id}>{a.title} · {s.artists.find((x) => x.id === a.artistId)?.name ?? '—'} · {a.releaseYear} 年</option>)}
              </select>
            </div>
            {orig && <div className="tiny muted" style={{ marginTop: 4 }}>艺人：{origArtist?.name ?? '—'} · 发行于 {orig.releaseYear} 年（已发行满 {Math.max(0, s.date.absWeek - orig.releaseAbsWeek)} 周）· 原版曲目 {origProj?.tracks.length ?? orig.trackIds.length} 首 · 原版封面将自动生成特别版变体</div>}
          </div>
          <div className="card flat" style={{ padding: 12 }}>
            <div className="card-title" style={{ fontSize: 15 }}>① 选择版本（点击选中）</div>
            <div className="col" style={{ gap: 8 }}>
              {types.map((t) => {
                const c = orig ? canCreateEdition(s, orig, t.id) : { ok: false as const, reason: '先选择原专辑' };
                const on = selType === t.id;
                return (
                  <div key={t.id} className={`special-card ${c.ok ? '' : 'disabled'}`} style={{ borderColor: on ? 'var(--accent)' : undefined, boxShadow: on ? '0 0 0 2px rgba(181,68,44,.18)' : undefined }}>
                    <div className="sp-head"><span>{t.icon}</span><span>{t.title}</span>{c.ok && <span className="chip gold" style={{ marginLeft: 'auto' }}>制作费 {fmtMoney(c.cost ?? 0)}</span>}</div>
                    <div className="sp-desc">{t.desc}</div>
                    {!c.ok && <div className="tiny" style={{ color: 'var(--danger-text)' }}>{c.reason}</div>}
                    <div className="row wrap" style={{ gap: 6, alignItems: 'center' }}>
                      <button className={`btn small ${on ? 'dark' : 'primary'}`} disabled={!c.ok} onClick={() => pickType(t.id)}>{on ? `✓ 已选：${t.title}` : `选择并配置发行方案 →`}</button>
                      {on && <span className="tiny muted">附加曲目数量与认证多碟规格以定档生成结果为准；下方发行方案按规格预估建议价。</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          {orig && selType && chk.ok && (
            <>
              <div className="notice small">✨ <b>② 发行方案</b>：《{orig.title} {editionLabel}》会作为新的独立专辑条目发行并进入专辑榜，同时带动原版回温。定价、格式、版本配置与发行地区在正式发行前确定；上线后锁定。</div>
              <ReleasePlanPanel s={s} kind="album" year={year} certMult={approxCertMult(orig, selType)} state={plan} onChange={setPlan} recommendedRegions={recommendedRegions} />
            </>
          )}
        </div>
      )}
    </Modal>
  );
}

/* ============================ 影像作品企划（MV 合集 / 现场精选 / 纪录片） ============================ */

export function VideoWorkModal({ artistId, onClose }: { artistId?: string; onClose: () => void }) {
  const s = useStore((st) => st.state)!;
  const { perform, openModal, toast } = useStore();
  const year = s.date.year;
  const scale = dollarScale(year);
  const artists = s.artists;
  const mvCountOf = (aid: string) => s.releases.filter((r) => r.artistId === aid).reduce((t, r) => t + (r.mvList ?? []).filter((m) => !m.isLyric).length + (r.mvPlan?.officialReleased && !(r.mvList ?? []).some((m) => !m.isLyric && m.trackId === r.trackIds[0]) ? 1 : 0), 0);
  const blockedOf = (aid: string, vt: string) => {
    const a = artists.find((x) => x.id === aid);
    if (!a) return '找不到艺人';
    if (year < 1985) return '音乐影像作品市场要到 1985 年（VHS / LD 普及）后才成气候';
    if (vt === 'mv_collection' && mvCountOf(aid) < 2) return `需要至少 2 支已上线 MV（当前 ${mvCountOf(aid)} 支）：先在单曲/专辑发行方案里预拍 MV，或发行后在作品页拍 MV`;
    if (vt === 'live_film' && (a.history.toursCompleted ?? 0) < 1) return '现场精选需要至少完成过 1 轮巡演';
    return '';
  };
  const firstArtistId = artistId && artists.some((a) => a.id === artistId) ? artistId : artists[0]?.id ?? '';
  const [aid, setAid] = useState(firstArtistId);
  const defaultType = (aid: string): 'mv_collection' | 'documentary' | 'live_film' => (blockedOf(aid, 'mv_collection') ? (blockedOf(aid, 'live_film') ? 'documentary' : 'live_film') : 'mv_collection');
  const [vtype, setVtype] = useState<'mv_collection' | 'documentary' | 'live_film'>(() => defaultType(firstArtistId));
  const artist = artists.find((a) => a.id === aid);
  const def = VIDEO_WORK_TYPES.find((x) => x.id === vtype) ?? VIDEO_WORK_TYPES[0];
  const [vtier, setVtier] = useState(2);
  const [vextras, setVextras] = useState<string[]>([]);
  const [vtitle, setVtitle] = useState('');
  const recGenres: GenreId[] = artist ? [artist.genre] : ['pop'];
  const recRegions = useMemo(() => (artist ? suggestOverseasRegions(s, artist, recGenres, year) : []), [s, aid, year]);
  const [plan, setPlan] = useState<ReleasePlanState>(() => initReleasePlanState(s, 'album', year, { formats: ['cdvd'], prices: { cdvd: Math.round(20 * scale) }, streaming: false, recommendedRegions: artist ? suggestOverseasRegions(s, artist, recGenres, year) : [] }));
  const changeArtist = (nid: string) => {
    setAid(nid);
    setVtype(defaultType(nid));
    const a = artists.find((x) => x.id === nid);
    setPlan(initReleasePlanState(s, 'album', year, { formats: ['cdvd'], prices: { cdvd: Math.round(20 * scale) }, streaming: false, recommendedRegions: a ? suggestOverseasRegions(s, a, [a.genre], year) : [] }));
  };
  const td = DVD_TIERS.find((x) => x.tier === vtier) ?? DVD_TIERS[1];
  const extrasCost = vextras.reduce((t, id) => t + (DVD_EXTRAS.find((e) => e.id === id)?.costBase ?? 0), 0);
  const totalCost = Math.round((td.costBase + extrasCost) * def.costMult * scale);
  const blocked = blockedOf(aid, vtype);
  const toggleExtra = (id: string) => setVextras((p) => p.includes(id) ? p.filter((x) => x !== id) : [...p, id]);
  const submit = () => {
    if (!artist || blocked) { toast(blocked || '请先选择艺人', 'bad'); return; }
    if (plan.formats.length === 0) { toast('至少选择一个发行格式', 'bad'); return; }
    if (s.label.cash < totalCost) { toast(`现金不足：需要 ${fmtMoney(totalCost)}`, 'bad'); return; }
    const res: any = perform((d) => releaseVideoWorkAction(d, artist.id, vtype, { title: vtitle.trim() || undefined, tier: vtier, extras: vextras, cfg: planStateToConfig(plan) }) as any);
    if (reportResult(res)) { onClose(); if (res.releaseId) openModal({ type: 'releaseDetail', releaseId: res.releaseId }); }
  };
  return (
    <Modal title="📼 影像作品企划（MV 合集 / 现场精选 / 纪录片）" sub="影像作品也是独立企划：单独售卖的 VHS / LD / DVD / 蓝光影像碟（只在各市场影像榜排名，不进专辑榜）——先定内容与制作档位，再定发行定价/版本/地区，发行前定价、上线后锁定" icon="📼" size="wide" onClose={onClose}
      footer={artist && !blocked ? (
        <><div className="grow small muted">《{vtitle.trim() || `${artist.name} ${def.name}`}》· {def.icon} {def.name} · {td.name} · 制作费 {fmtMoney(totalCost)}（定档时结算，不退回）</div>
          <button className="btn ghost" onClick={onClose}>取消</button>
          <button className="btn primary" disabled={plan.formats.length === 0 || s.label.cash < totalCost} title={s.label.cash < totalCost ? `现金不足：需要 ${fmtMoney(totalCost)}` : ''} onClick={submit}>✓ 定档发行影像作品企划</button></>
      ) : <><div className="grow small muted">影像作品市场自 1985 年起开放；MV 合集需要至少 2 支已上线 MV，现场精选需要完成过 1 轮巡演。</div><button className="btn" onClick={onClose}>关闭</button></>}>
      {artists.length === 0 ? <div className="empty">还没有签约艺人，请先到「星探与签约」签下艺人。</div> : (
        <div className="col" style={{ gap: 10 }}>
          <div className="card flat" style={{ padding: 12 }}>
            <div className="row wrap" style={{ gap: 8, alignItems: 'center', marginBottom: 8 }}>
              <span className="small b">艺人</span>
              <select className="input" style={{ width: 220 }} value={aid} onChange={(e) => changeArtist(e.target.value)}>{artists.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
              {artist && <span className="tiny muted">已上线 MV {mvCountOf(aid)} 支 · 已完成巡演 {artist.history.toursCompleted ?? 0} 轮</span>}
            </div>
            <div className="small b" style={{ marginBottom: 4 }}>① 影像作品类型</div>
            <div className="grid g3" style={{ gap: 7, marginBottom: 8 }}>
              {VIDEO_WORK_TYPES.map((v) => {
                const block = blockedOf(aid, v.id);
                return (
                  <button key={v.id} className={`pick-card ${vtype === v.id ? 'sel' : ''} ${block ? 'disabled' : ''}`} style={{ padding: '7px 9px', textAlign: 'left' }} disabled={!!block} title={block || v.desc} onClick={() => setVtype(v.id)}>
                    <div className="pick-title" style={{ fontSize: 12.5 }}>{v.icon} {v.name} <span className="tiny muted" style={{ fontWeight: 400 }}>成本 ×{v.costMult}</span></div>
                    <div className="pick-desc" style={{ fontSize: 11 }}>{block || v.desc}</div>
                  </button>
                );
              })}
            </div>
            <div className="small b" style={{ marginBottom: 4 }}>② 制作档位</div>
            <div className="grid g3" style={{ gap: 7, marginBottom: 8 }}>
              {DVD_TIERS.map((t) => (
                <button key={t.tier} className={`pick-card ${vtier === t.tier ? 'sel' : ''}`} style={{ padding: '7px 9px', textAlign: 'left' }} title={t.desc} onClick={() => setVtier(t.tier)}>
                  <div className="row between"><span className="pick-title" style={{ fontSize: 12.5 }}>{t.tier} 档 · {t.name}</span><span className="tiny mono">{fmtMoney(Math.round(t.costBase * def.costMult * scale))}</span></div>
                  <div className="pick-desc" style={{ fontSize: 11 }}>影像质量 +{t.qualityBonus} · {t.desc}</div>
                </button>
              ))}
            </div>
            <div className="small b" style={{ marginBottom: 4 }}>③ 附加内容（可选）</div>
            <div className="row wrap" style={{ gap: 6, marginBottom: 8 }}>
              {DVD_EXTRAS.map((e) => <button key={e.id} className={`opt-btn ${vextras.includes(e.id) ? 'sel' : ''}`} title={`影像质量 +${e.bonus} · ${fmtMoney(Math.round(e.costBase * def.costMult * scale))}`} onClick={() => toggleExtra(e.id)}>＋{e.name}（+{e.bonus} · {fmtMoney(Math.round(e.costBase * def.costMult * scale))}）</button>)}
            </div>
            <div className="row wrap" style={{ gap: 8, alignItems: 'center' }}>
              <input className="input" style={{ width: 240 }} placeholder="影像标题（可选）" value={vtitle} maxLength={30} onChange={(e) => setVtitle(e.target.value)} />
              <span className="chip gold">制作费合计 {fmtMoney(totalCost)}</span>
              <span className="tiny muted">定档后下周正式发行并进入各市场影像榜（收入与认证按单独影像作品计算）。</span>
            </div>
          </div>
          {!blocked && (
            <>
              <div className="notice small">📼 <b>④ 发行方案</b>：影像作品同样要在发行前定好定价、版本配置与发行地区；正式发行后定价与版本配置锁定。</div>
              <ReleasePlanPanel s={s} kind="album" year={year} certMult={1} state={plan} onChange={setPlan} formatsLocked streamingAllowed={false} explicitAllowed={false} recommendedRegions={recRegions.length ? recRegions : []} notice="影像作品使用专用影像碟（成本与销量按单独影像市场计算）；下面选择的版本配置与发行地区都会在上市时生效。" />
            </>
          )}
        </div>
      )}
    </Modal>
  );
}

/* ============================ 巡演现场 DVD 企划 ============================ */

export function TourDvdPlanModal({ tourId, onClose }: { tourId?: string; onClose: () => void }) {
  const s = useStore((st) => st.state)!;
  const { perform, openModal, toast } = useStore();
  const year = s.date.year;
  const scale = dollarScale(year);
  const tours = s.tours.filter((t) => t.status === 'completed');
  const eligible = tours.filter((t) => !t.dvdReleased);
  const firstId = tourId && tours.some((t) => t.id === tourId) ? tourId : (eligible.find((t) => t.recorded)?.id ?? eligible[0]?.id ?? tours[0]?.id ?? '');
  const [tid, setTid] = useState(firstId);
  const tour = tours.find((t) => t.id === tid);
  const logs = tour?.showLogs ?? [];
  const recIdx = tour?.recordedShowIndex ?? -1;
  const recLog = logs.find((g) => g.dateIndex === recIdx);
  const [tier, setTier] = useState(tour?.dvdTier ?? 2);
  const [extras, setExtras] = useState<string[]>([]);
  const [title, setTitle] = useState('');
  const artist = tour ? (s.artists.find((a) => a.id === tour.artistId) ?? s.artists[0]) : undefined;
  const recRegions = useMemo(() => (artist ? suggestOverseasRegions(s, artist, [artist.genre], year) : []), [s, tid, year]);
  const [plan, setPlan] = useState<ReleasePlanState>(() => initReleasePlanState(s, 'album', year, { formats: ['cdvd'], prices: { cdvd: Math.round(24 * scale) }, streaming: false, recommendedRegions: artist ? suggestOverseasRegions(s, artist, [artist.genre], year) : [] }));
  const selectTour = (nid: string) => {
    setTid(nid);
    const t = tours.find((x) => x.id === nid);
    const a = t ? (s.artists.find((x) => x.id === t.artistId) ?? s.artists[0]) : undefined;
    setTier(t?.dvdTier ?? 2); setExtras([]); setTitle('');
    setPlan(initReleasePlanState(s, 'album', year, { formats: ['cdvd'], prices: { cdvd: Math.round(24 * scale) }, streaming: false, recommendedRegions: a ? suggestOverseasRegions(s, a, [a.genre], year) : [] }));
  };
  const td = DVD_TIERS.find((x) => x.tier === tier) ?? DVD_TIERS[1];
  const extrasCost = extras.reduce((t, id) => t + (DVD_EXTRAS.find((e) => e.id === id)?.costBase ?? 0), 0);
  const cost = Math.round((td.costBase + extrasCost) * scale);
  const blocked = !tour ? '还没有已收官的巡演' : tour.dvdReleased ? '这轮巡演已经发行过现场 DVD' : !tour.recorded || !recLog ? '这轮巡演尚未选定录制场（请在「巡演与周边」的巡演历史里补选一场已演场次作为录制场）' : '';
  const estQuality = (() => {
    if (!tour || !recLog) return null;
    const extrasBonus = extras.reduce((t, id) => t + (DVD_EXTRAS.find((e) => e.id === id)?.bonus ?? 0), 0);
    const incidentPenalty = recLog.incident === 'lipsync_caught' ? 24 : recLog.incident === 'slack_viral' ? 12 : recLog.incident === 'half_exposed' ? 6 : 0;
    return Math.round(clamp(recLog.rating * 0.74 + (tour.liveRep ?? 65) * 0.14 + td.qualityBonus + extrasBonus - incidentPenalty, 12, 98));
  })();
  const submit = () => {
    if (!tour || blocked) { toast(blocked || '当前不能制作现场 DVD', 'bad'); return; }
    if (plan.formats.length === 0) { toast('至少选择一个发行格式', 'bad'); return; }
    if (s.label.cash < cost) { toast(`现金不足：需要 ${fmtMoney(cost)}`, 'bad'); return; }
    const res: any = perform((d) => releaseTourDvdAction(d, tour.id, { title: title.trim() || undefined, tier, extras, cfg: planStateToConfig(plan) }) as any);
    if (reportResult(res)) { onClose(); if (res.releaseId) openModal({ type: 'releaseDetail', releaseId: res.releaseId }); }
  };
  return (
    <Modal title="🎥 巡演现场 DVD 企划" sub="巡演现场 DVD 也是独立影像企划：必须由已收官巡演的「录制场」那一晚的真实表现衍生 —— 先选巡演/录制场、制作档位与附加内容，再定发行定价/版本/地区，发行前定价、上线后锁定" icon="🎥" size="wide" onClose={onClose}
      footer={tour && !blocked ? (
        <><div className="grow small muted">《{title.trim() || `${tour.name} Live`}》· 录制场第 {(tour.recordedShowIndex ?? 0) + 1} 场{recLog?.venue ? ` · ${recLog.venue}` : ''} · {td.name} · 制作费 {fmtMoney(cost)}（定档时结算，不退回）· 预计影像质量约 {estQuality} 分</div>
          <button className="btn ghost" onClick={onClose}>取消</button>
          <button className="btn primary" disabled={plan.formats.length === 0 || s.label.cash < cost} title={s.label.cash < cost ? `现金不足：需要 ${fmtMoney(cost)}` : ''} onClick={submit}>✓ 定档发行现场 DVD 企划</button></>
      ) : <><div className="grow small muted">{blocked || '巡演收官并选定录制场后即可筹备现场 DVD 企划。'}</div><button className="btn" onClick={onClose}>关闭</button></>}>
      {tours.length === 0 ? <div className="empty">还没有已收官的巡演。先到「巡演与周边」筹办一轮巡演并在演出中选定「录制场」，巡演收官后就能把那一晚做成现场 DVD 企划。</div> : (
        <div className="col" style={{ gap: 10 }}>
          <div className="card flat" style={{ padding: 12 }}>
            <div className="field">
              <label>选择已收官的巡演</label>
              <select className="input" value={tid} onChange={(e) => selectTour(e.target.value)}>
                {tours.map((t) => <option key={t.id} value={t.id}>{t.name} · {s.artists.find((a) => a.id === t.artistId)?.name ?? '—'} · {t.totalDates} 场{t.dvdReleased ? ' · 已发行 DVD' : t.recorded ? '' : ' · 未选录制场'}</option>)}
              </select>
            </div>
            {tour && recLog && (
              <div className="notice small" style={{ marginTop: 8 }}>
                🎤 录制场：第 {recIdx + 1} 场 · <b>{recLog.venue ?? '—'}</b> · 当晚评分 {recLog.rating} · 上座 {Math.round(recLog.capacityFill * 100)}% · 姿态「{recLog.vocalMode === 'live' ? '全开麦真唱' : recLog.vocalMode === 'half' ? '半开麦' : recLog.vocalMode === 'lipsync' ? '对口型' : recLog.vocalMode === 'slack' ? '划水' : recLog.vocalMode}」{recLog.incident ? ' · ⚠️ 该场有翻车记录（影像口碑受损）' : ''}。巡演共 {tour.totalDates} 场、观众 {fmtNum(Math.round(tour.totalAttendance))} 人次、均分 {tour.avgRating.toFixed(1)}。
              </div>
            )}
            {blocked && <div className="notice small" style={{ marginTop: 8 }}>⚠️ {blocked}</div>}
          </div>
          {tour && !blocked && (
            <>
              <div className="card flat" style={{ padding: 12 }}>
                <div className="card-title" style={{ fontSize: 15 }}>① 制作档位、附加内容与标题</div>
                <div className="grid g3" style={{ gap: 7, marginBottom: 8 }}>
                  {DVD_TIERS.map((t) => (
                    <button key={t.tier} className={`pick-card ${tier === t.tier ? 'sel' : ''}`} style={{ padding: '7px 9px', textAlign: 'left' }} title={t.desc} onClick={() => setTier(t.tier)}>
                      <div className="row between"><span className="pick-title" style={{ fontSize: 12.5 }}>{t.tier} 档 · {t.name}</span><span className="tiny mono">{fmtMoney(Math.round(t.costBase * scale))}</span></div>
                      <div className="pick-desc" style={{ fontSize: 11 }}>影像质量 +{t.qualityBonus} · {t.desc}</div>
                    </button>
                  ))}
                </div>
                <div className="row wrap" style={{ gap: 6, marginBottom: 8 }}>
                  {DVD_EXTRAS.map((e) => <button key={e.id} className={`opt-btn ${extras.includes(e.id) ? 'sel' : ''}`} title={`影像质量 +${e.bonus} · ${fmtMoney(Math.round(e.costBase * scale))}`} onClick={() => setExtras((p) => p.includes(e.id) ? p.filter((x) => x !== e.id) : [...p, e.id])}>＋{e.name}（+{e.bonus} · {fmtMoney(Math.round(e.costBase * scale))}）</button>)}
                </div>
                <div className="row wrap" style={{ gap: 8, alignItems: 'center' }}>
                  <input className="input" style={{ width: 260 }} placeholder="DVD 标题（可选）" value={title} maxLength={40} onChange={(e) => setTitle(e.target.value)} />
                  <span className="chip gold">制作费合计 {fmtMoney(cost)}</span>
                  <span className="tiny muted">定档后下周正式发行并进入各市场影像榜；每位艺人每轮巡演只能衍生一张现场 DVD（取消定档后可重新企划）。</span>
                </div>
              </div>
              <div className="notice small">📀 <b>② 发行方案</b>：现场 DVD 也按独立影像企划在发行前确定定价、版本配置与发行地区；正式上线后定价与版本配置锁定。</div>
              <ReleasePlanPanel s={s} kind="album" year={year} certMult={1} state={plan} onChange={setPlan} formatsLocked streamingAllowed={false} explicitAllowed={false} recommendedRegions={recRegions} />
            </>
          )}
        </div>
      )}
    </Modal>
  );
}

/* ============================ 豪华版衍生混音单曲企划 ============================ */

export function DeluxeRemixModal({ deluxeReleaseId, bonusIndex, onClose }: { deluxeReleaseId: string; bonusIndex?: number; onClose: () => void }) {
  const s = useStore((st) => st.state)!;
  const { perform, openModal, toast } = useStore();
  const deluxe = s.releases.find((r) => r.id === deluxeReleaseId);
  const year = s.date.year;
  const bonus = deluxe?.bonusTracks ?? [];
  const usedIdx = deluxe?.deluxeRemixIndexes ?? (deluxe?.deluxeRemixSingles ?? []).map((_, i) => i);
  const [idx, setIdx] = useState<number>(() => {
    if (bonusIndex != null && bonusIndex >= 0 && bonusIndex < bonus.length && !usedIdx.includes(bonusIndex)) return bonusIndex;
    return Math.max(0, bonus.findIndex((_, i) => !usedIdx.includes(i)));
  });
  const artist = deluxe ? s.artists.find((a) => a.id === deluxe.artistId) : undefined;
  const recRegions = useMemo(() => (artist && deluxe ? suggestOverseasRegions(s, artist, [deluxe.genre], year) : []), [s, deluxeReleaseId, year]);
  const [plan, setPlan] = useState<ReleasePlanState>(() => initReleasePlanState(s, 'single', year, { recommendedRegions: artist && deluxe ? suggestOverseasRegions(s, artist, [deluxe.genre], year) : [], explicitLevel: deluxe?.explicitLevel ?? 'clean' }));
  if (!deluxe || deluxe.editionType !== 'deluxe') return <Modal title="豪华版衍生混音单曲企划" onClose={onClose}><div className="empty">找不到该豪华版（只有豪华版 Deluxe 可以衍生独立混音单曲）。</div></Modal>;
  const noEligible = year < 1978 || usedIdx.length >= bonus.length;
  const canPick = bonus.length > 0 && !usedIdx.includes(idx);
  const submit = () => {
    if (noEligible || !canPick) { toast(year < 1978 ? '混音单曲从 1978 年前后才开始流行' : '这张豪华版的附加曲目已经全部衍生过混音单曲了', 'bad'); return; }
    if (plan.formats.length === 0) { toast('至少选择一个发行格式', 'bad'); return; }
    const res: any = perform((d) => deluxeRemixSingleAction(d, deluxe.id, idx, planStateToConfig(plan)) as any);
    if (res && res.ok !== false) { toast(res.message ?? '混音单曲已定档', 'good'); onClose(); if (res.releaseId) openModal({ type: 'releaseDetail', releaseId: res.releaseId }); }
    else { toast((res && res.error) || '衍生混音单曲失败', 'bad'); }
  };
  return (
    <Modal title={`🎛️ 豪华版衍生混音单曲企划 · 《${deluxe.title}》`} sub="从豪华版附加曲目衍生一首独立混音单曲（合作 DJ 重混）——这是独立单曲企划：先选附加曲目与发行方案（定价 / 格式 / 版本 / 地区），再定档下周发行；上线后定价锁定" icon="🎛️" size="wide" onClose={onClose}
      footer={!noEligible && canPick ? (
        <><div className="grow small muted">混音单曲由合作 DJ 操刀（DJ 费 + 制作费在定档时结算，不退回），作为独立单曲进入 Hot 100 与各地区单曲榜，自带首周热度/流媒体加成；正式发行后定价与版本配置锁定。</div>
          <button className="btn ghost" onClick={onClose}>取消</button>
          <button className="btn primary" disabled={plan.formats.length === 0} onClick={submit}>✓ 定档发行混音单曲企划</button></>
      ) : <><div className="grow small muted">{year < 1978 ? '混音单曲从 1978 年前后才开始流行。' : '这张豪华版的附加曲目已经全部衍生过混音单曲了。'}</div><button className="btn" onClick={onClose}>关闭</button></>}>
      <div className="col" style={{ gap: 10 }}>
        <div className="card flat" style={{ padding: 12 }}>
          <div className="card-title" style={{ fontSize: 15 }}>① 选择豪华版附加曲目 <span className="tiny muted" style={{ fontWeight: 400 }}>· 每首附加曲目可衍生一次（取消定档企划后可重新企划）</span></div>
          {bonus.length === 0 ? <div className="empty">这张豪华版没有附加曲目。</div> : (
            <div className="col" style={{ gap: 6 }}>
              {bonus.map((b, i) => {
                const used = usedIdx.includes(i);
                const on = i === idx;
                return (
                  <div key={i} className="row between" style={{ gap: 8, background: on ? 'var(--card-2)' : 'transparent', borderRadius: 8, padding: '5px 7px' }}>
                    <div className="grow small"><b>《{b.title}》</b> <span className="tiny muted">附加曲目 · 约 {Math.floor(b.durationSec / 60)}:{String(b.durationSec % 60).padStart(2, '0')}</span>{used && <span className="chip" style={{ marginLeft: 6, fontSize: 10 }}>已衍生过</span>}</div>
                    <button className={`btn tiny ${on ? 'dark' : ''}`} disabled={used} onClick={() => setIdx(i)}>{used ? '已衍生' : on ? '✓ 已选这首' : '选这首'}</button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        {!noEligible && canPick && (
          <>
            <div className="notice small">🎛️ <b>② 发行方案</b>：衍生的混音单曲是独立单曲企划（单曲《{bonus[idx]?.title} (DJ Mix)》）。定价、格式、版本配置与发行地区在定档前确定；正式上线后锁定。</div>
            <ReleasePlanPanel s={s} kind="single" year={year} certMult={1} state={plan} onChange={setPlan} recommendedRegions={recRegions} />
          </>
        )}
      </div>
    </Modal>
  );
}
