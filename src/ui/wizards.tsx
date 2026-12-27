/* 制作企划向导 & 回归企划（Era Plan）面板 */
import React, { useEffect, useMemo, useState } from 'react';
import { useStore, reportResult } from '../store';
import type { Project, ProjectApproach, ProjectType, GenreId, SalesPlan, SpecialId, EraPlan, EraSinglePlan, EraSpecialPlan } from '../game/types';
import { THEMES, STUDIO_TIERS, APPROACHES, APPROACH_MAP } from '../game/content';
import { MAX_SONG_THEMES, MAX_SONG_GENRES, genreMixWeights, producerGenreMatch, mixSummaryLines, themeMixEffect } from '../game/songmix';
import { GENRES, GENRE_MAP, genreFit, genreMatches, trendingGenres, availableGenres, pickerGenreGroups, defaultSelectableGenre } from '../game/genres';
import { createProjectAction, updateEraPlanAction } from '../game/actions';
import { projectWeeks, projectWeeklyCost, computeUpfrontCost, defaultTrackCount, producerMatch, imprintMatch, unsingledTracks, isTrackSingled, pickLeadTrack, remixSourcePool, producerFee, singleBundledRemixCost, recordingQueueOf, RECORDING_QUEUE_MAX, estimateProjectQuality } from '../game/projects';
import { contractRecordingBlocker } from '../game/contracts';
import { DJ_COLLABS, djFee } from '../game/djs';
import { dollarScale, availableSpecials, specialCost, specialAvailable, availableChannels, channelName, availableFormats } from '../game/eras';
import { randomCover, randomLook } from '../game/avatar';
import { marketWindScore, marketWindTrend, marketWindTop } from '../game/marketwind';
import { explicitAllowedLevels, normalizeExplicitLevel } from '../game/mediaera';
import { stateRng } from '../game/rng';
import { CoverArt, CoverDesigner, Modal, Seg, Stars, Tabs, fmtMoney, fmtNum, Avatar } from './components';
import { artistGenreFreshness, createSingleRelease, createAlbumRelease, defaultSingleSalesPlan } from '../game/releases';
import { makeRng } from '../game/rng';
import { CreditControls, type CreditBase, type CreditDraft, makeDefaultCreditDraft, creditDraftBuyoutFee, creditDraftError, creditDraftPatch } from './CreditPanel';

/* ============================ 制作企划向导 ============================ */

type WizType = 'single' | 'ep' | 'album' | 'live' | 'remix';

export function ProjectWizardModal({ initialArtistId, initialVariant, onClose }: { initialArtistId?: string; initialVariant?: 'live' | 'remix'; onClose: () => void }) {
  const state = useStore((st) => st.state)!;
  const { perform, toast } = useStore();
  const s = state;
  const artists = s.artists;
  const [artistId, setArtistId] = useState<string>(initialArtistId && artists.some((a) => a.id === initialArtistId) ? initialArtistId : (artists[0]?.id ?? ''));
  const artist = artists.find((a) => a.id === artistId);
  const [step, setStep] = useState(1);
  const [type, setType] = useState<WizType>(initialVariant === 'remix' ? 'remix' : 'single');
  const availGenres = availableGenres(s.date.year);
  const genreGroups = pickerGenreGroups(s.date.year);
  // r1022：旧档/旧企划里的大类 pop/rock/rnb/hiphop/country（parentOnly）自动落到当年可选的具体子流派
  const initG = (a?: typeof artist): GenreId => a ? defaultSelectableGenre(a.genre, s.date.year, a.secondaryGenre) : (availGenres[0]?.id ?? 'adultpop');
  // r69：流派混搭（[0] 主流派，最多 3 个）+ 主题多选（[0] 主主题，最多 3 个）
  const [genreMix, setGenreMix] = useState<GenreId[]>(() => [initG(artist)]);
  const genre = genreMix[0] ?? initG(artist);
  const genreFresh = artist ? artistGenreFreshness(s, artist.id, genre) : null;
  const [themes, setThemes] = useState<string[]>(() => [artist?.prefs?.themes[0] ?? THEMES[0].name]);
  const themeName = themes[0] ?? THEMES[0].name;
  const [title, setTitle] = useState('');
  const [producerId, setProducerId] = useState<string>(s.producers[0]?.id ?? '');
  const [extraProducerIds, setExtraProducerIds] = useState<string[]>([]); // 专辑/EP 合作制作人（多选）
  const [djIds, setDjIds] = useState<string[]>([DJ_COLLABS[0].id]); // 混音专辑合作 DJ（可多选，也可只选一位）
  const [remixKeys, setRemixKeys] = useState<string[]>([]); // 混音专辑选中的旧作/单曲混音版本
  const [bundledRemix, setBundledRemix] = useState(false); // 单曲同时录制 Remix 版
  const [studioTier, setStudioTier] = useState(1);
  const [approach, setApproach] = useState<ProjectApproach>('standard');
  const [ghost, setGhost] = useState(false);
  const explicitOptions = explicitAllowedLevels(s.date.year);
  const [explicitPlan, setExplicitPlan] = useState<'clean' | 'explicit' | 'both'>('clean');
  const [cover, setCover] = useState(() => randomCover(makeRng((Date.now() % 99991) + 17)));
  const [pickArtistMode, setPickArtistMode] = useState(!initialArtistId);

  const producer = s.producers.find((p) => p.id === producerId) ?? s.producers[0];
  const scale = dollarScale(s.date.year);
  const remixPool = useMemo(() => (artist && type === 'remix' ? remixSourcePool(s, artist.id) : []), [s, artistId, type]);
  useEffect(() => {
    // 切到混音专辑/切换艺人时，默认选中全部可用旧作与混音版本（可自行去掉/勾选）
    if (type === 'remix') setRemixKeys(remixPool.map((x) => x.key));
  }, [artistId, type, remixPool]);
  useEffect(() => {
    // 单曲只能选一位制作人
    if (type === 'single') setExtraProducerIds([]);
  }, [type]);
  const projectType: ProjectType = type === 'live' || type === 'remix' ? 'album' : type;
  const isVariant = type === 'live' || type === 'remix';
  const variant: 'live' | 'remix' | undefined = type === 'live' ? 'live' : type === 'remix' ? 'remix' : undefined;
  const typeLabel = type === 'single' ? '录制一首歌' : type === 'ep' ? 'EP' : type === 'live' ? '现场专辑' : type === 'remix' ? '混音专辑' : '专辑';
  const weeksBase = artist ? projectWeeks(projectType, approach, artist) : 0;
  const weeks = isVariant ? Math.max(3, Math.round(weeksBase * 0.75)) : weeksBase;
  const selectedProducerIds = [producerId, ...(type === 'single' ? [] : extraProducerIds.filter((id) => id !== producerId && s.producers.some((p) => p.id === id)))];
  const selectedProducers = selectedProducerIds.map((id) => s.producers.find((p) => p.id === id)).filter((p): p is NonNullable<typeof p> => !!p);
  const avgSkill = selectedProducers.length ? selectedProducers.reduce((t, p) => t + p.skill, 0) / selectedProducers.length : (producer?.skill ?? 2);
  const coProducerFee = selectedProducers.slice(1).reduce((t, p) => t + Math.round(producerFee(s, p, projectType) * 0.5 / 100) * 100, 0);
  const selectedDjs = type === 'remix' ? DJ_COLLABS.filter((d) => djIds.includes(d.id)) : [];
  const djCost = type === 'remix' ? selectedDjs.reduce((t, d) => t + djFee(s, d), 0) : 0;
  const remixAddon = type === 'single' && bundledRemix && producer ? singleBundledRemixCost(s, producer) : 0;
  const weeklyCost = (artist && producer ? projectWeeklyCost(s, projectType, studioTier, avgSkill, approach) * (explicitPlan === 'both' ? 1.12 : 1) * (type !== 'single' && extraProducerIds.length > 0 ? 1 + 0.08 * extraProducerIds.filter((id) => id !== producerId).length : 1) : 0);
  const upfront = (producer ? computeUpfrontCost(s, producer, projectType, ghost) : 0) + coProducerFee + djCost + remixAddon;
  // r36：词曲署名 / 制作人署名与分账改到制作企划第③步一次决定（启动后锁定）
  const effectiveGhost = type === 'remix' ? false : ghost;
  const creditBase: CreditBase = { artistId: artist?.id ?? '', genre, producerId: producer?.id ?? '', type: projectType, ghostWriter: effectiveGhost };
  const [creditDraft, setCreditDraft] = useState<CreditDraft>(() => makeDefaultCreditDraft(s, creditBase));
  useEffect(() => {
    // 仅在切换艺人时重置署名选择；返回上一步改流派/制作人不会清空已选署名
    setCreditDraft(makeDefaultCreditDraft(s, creditBase));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [artistId]);
  const creditErr = artist && producer ? creditDraftError(s, creditBase, creditDraft) : '';
  const buyoutFee = artist && producer ? creditDraftBuyoutFee(s, creditBase, creditDraft) : 0;
  const producerRefund = producer && creditDraft.producerSource !== 'external'
    ? Math.round(computeUpfrontCost(s, producer, projectType, false) * (creditDraft.producerSource === 'self' ? 0.7 : 0.5)) : 0;
  const producerLabor = creditDraft.producerSource === 'internal_artist' ? Math.round(4000 * scale) : 0;
  const netUpfront = upfront - producerRefund + producerLabor + buyoutFee;
  const netWeekly = creditDraft.producerSource === 'self' ? Math.round(weeklyCost * 0.9) : creditDraft.producerSource === 'internal_artist' ? Math.round(weeklyCost * 0.93) : weeklyCost;
  const estimate = useMemo(() => {
    if (!artist || !producer) return { quality: 0, hook: 0 };
    return estimateProjectQuality({
      s, artist, producer, genre, genreMix, themes, studioTier, approach, ghost,
      likesTheme: themes.some((t) => (artist.prefs?.themes ?? []).includes(t)),
      explicitPlan,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [artistId, genre, genreMix.join(','), themes.join(','), producerId, studioTier, approach, ghost, explicitPlan]);

  const pickArtist = (id: string) => {
    setArtistId(id); const a = artists.find((x) => x.id === id);
    if (a) {
      const g = initG(a);
      setGenreMix([g]);
      setThemes([a.prefs?.themes[0] ?? THEMES[0].name]);
    }
    setPickArtistMode(false);
  };

  const submit = () => {
    if (!artist || !producer) return;
    const credit = creditDraftPatch(s, creditBase, creditDraft);
    const res = perform((d) => createProjectAction(d, {
      artistId: artist.id, type: projectType, variant, title: title.trim() || undefined, genre, genreMix, theme: themeName, themes, cover, producerId: producer.id,
      producerIds: type === 'single' ? undefined : selectedProducerIds,
      djIds: type === 'remix' ? djIds : undefined,
      remixSourceKeys: type === 'remix' ? remixKeys : undefined,
      bundledRemix: type === 'single' ? bundledRemix : undefined,
      openEnded: type !== 'single',
      studioTier, ghostWriter: effectiveGhost, approach, trackCount: type === 'single' ? 1 : undefined, explicitPlan: type === 'remix' ? 'clean' : normalizeExplicitLevel(explicitPlan, s.date.year), autoRelease: false, credit,
    }));
    if (reportResult(res)) onClose();
  };

  if (artists.length === 0) {
    return <Modal title="开启新企划" onClose={onClose}><div className="empty">还没有签约艺人。请先到「星探与签约」签下艺人。</div></Modal>;
  }
  const recBlock = artist ? contractRecordingBlocker(artist, s.date.absWeek) : null;
  const remixBlocked = type === 'remix' && (remixPool.length < 1 || remixKeys.length < 1 || djIds.length < 1);
  // r57：同一艺人可同时排多个企划（按顺序逐个录制）：已有企划在录时，新企划自动排到队尾
  const queueAhead = artist ? recordingQueueOf(s, artist.id) : [];
  const queueFull = queueAhead.length >= RECORDING_QUEUE_MAX;
  const canSubmit = !!artist && !recBlock && !queueFull && s.label.cash >= upfront + buyoutFee && !creditErr && !!producer && !remixBlocked;
  if (initialVariant === 'live') {
    return (
      <Modal title="🎤 现场专辑要在巡演/演唱会里录制" sub="不能凭空在录音棚里录现场专辑" icon="🎤" size="wide" onClose={onClose}
        footer={<><div className="grow small muted">录制场那一晚的评分、上座率与演唱姿态会决定现场专辑的质量。</div><button className="btn ghost" onClick={onClose}>取消</button><button className="btn primary" onClick={() => { onClose(); useStore.getState().setPage('tours'); }}>前往「巡演」页 →</button></>}>
        <div className="notice">🎤 <b>现场专辑必须在演唱会/巡演中录制：</b>先为艺人开启一轮巡演，在巡演实时操盘里选定「录制场」并等那一场演完，然后在该轮巡演的页面点「🎤 用录制场制作现场专辑」。系统会用那一场的逐场记录（评分 / 上座 / 真唱或假唱）生成现场专辑曲目并存入「待发行」。</div>
        <div className="tiny muted" style={{ marginTop: 6 }}>如果只是想要现场录音的附赠曲目：也可以在已发行专辑的「再版衍生」里推出 Live 特别版，或等巡演结束后在巡演历史里衍生现场 DVD。</div>
      </Modal>
    );
  }
  const themeDef = THEMES.find((t) => t.name === themeName);
  return (
    <Modal title="🎛️ 开启音乐企划" sub={`第 ${step} / 3 步 · ${typeLabel} · 预算与工期一目了然`} icon="🎛️" size="wide" onClose={onClose}
      footer={
        <>
          {step > 1 && <button className="btn ghost" onClick={() => setStep(step - 1)}>← 上一步</button>}
          <div className="grow small muted">
            {step === 3
              ? <>分账后前期约 <b>{fmtMoney(netUpfront)}</b> · 每周 <b>{fmtMoney(weeklyCost)}</b> → <b>{fmtMoney(netWeekly)}</b> · 工期 <b>{weeks} 周</b> · 总投入约 <b>{fmtMoney(netUpfront + netWeekly * weeks)}</b>{creditErr ? <span style={{ color: 'var(--danger-text)' }}> · {creditErr}</span> : null}</>
              : <>预计前期费用 <b>{fmtMoney(upfront)}</b> · 每周 <b>{fmtMoney(weeklyCost)}</b> · 工期 <b>{weeks} 周</b> · 总投入约 <b>{fmtMoney(upfront + weeklyCost * weeks)}</b></>}
          </div>
          {step === 1 && <button className="btn primary" onClick={() => setStep(2)}>下一步：制作配置 →</button>}
          {step === 2 && <button className="btn primary" onClick={() => setStep(3)}>下一步：词曲与署名分账 →</button>}
          {step === 3 && <button className="btn primary big" disabled={!canSubmit} onClick={submit}>{queueAhead.length > 0 ? `⏳ 排入队列（第 ${queueAhead.length + 1} 位）` : (type === 'single' ? '🎙️ 开始录制这首歌' : '🎵 启动企划')}（前期约 {fmtMoney(netUpfront)}）</button>}
        </>
      }>
      <div className="wizard-steps">
        <span className={`wizard-step ${step === 1 ? 'on' : step > 1 ? 'done' : ''}`}>① 艺人 / 类型 / 流派 / 主题</span>
        <span className={`wizard-step ${step === 2 ? 'on' : step > 2 ? 'done' : ''}`}>② 制作人 / 录音棚 / 制作方式 / 脏标 / 封面</span>
        <span className={`wizard-step ${step === 3 ? 'on' : ''}`}>③ 词曲创作 / 制作人署名 / 分账</span>
      </div>

      {step === 1 && (
        <div className="col">
          {recBlock && <div className="notice warn small">⛔ {recBlock}</div>}
          {!queueFull && queueAhead.length > 0 && (
            <div className="notice blue small">⏳ <b>{artist?.name}</b> 已有 {queueAhead.length} 个企划在录制 / 排队（{queueAhead.map((p) => `《${p.title}》`).join('、')}）。同一艺人的企划按创建顺序逐个录制：新企划会排在第 {queueAhead.length + 1} 位，等前一个录完后自动开始——排队期间不产生周成本、不消耗体力（前期制作费照常在启动时支付）。</div>
          )}
          <div>
            <div className="section-label" style={{ marginTop: 0 }}>选择艺人</div>
            {pickArtistMode || !artist ? (
              <div className="grid g4" style={{ gap: 8 }}>
                {artists.map((a) => {
                  const blk = contractRecordingBlocker(a, s.date.absWeek);
                  return (
                    <button key={a.id} className={`pick-card ${artistId === a.id ? 'sel' : ''}`} onClick={() => pickArtist(a.id)}>
                      <div className="row" style={{ gap: 8 }}><Avatar look={a.look} size={36} /><div><div className="pick-title">{a.name}</div><div className="tiny muted">{GENRE_MAP[a.genre]?.name}{blk ? ' · ⛔ 合约不可开启录音企划' : ''}</div></div></div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="row wrap">
                <Avatar look={artist.look} size={40} />
                <div className="grow"><b>{artist.name}</b> <span className="small muted">{GENRE_MAP[artist.genre]?.name} · 创作 {Math.round(artist.stats.writing)} · 唱功 {Math.round(artist.stats.vocal)} · 灵感 {Math.round(artist.creativity)} · 偏好主题：{artist.prefs?.themes.join('、')}</span></div>
                <button className="btn tiny" onClick={() => setPickArtistMode(true)}>更换艺人</button>
              </div>
            )}
          </div>
          <div className="grid g2">
            <div>
              <div className="section-label">录制内容</div>
              <Seg options={[{ value: 'single', label: '🎙️ 录制一首歌' }, ...(s.date.year >= 1980 ? [{ value: 'remix', label: '🎛️ 混音专辑' }] : [])]} value={type} onChange={(v) => setType(v as WizType)} />
              <div className="tiny muted" style={{ marginTop: 4 }}>{type === 'single' ? '🎙️ 每首歌单独录制（1–2 周）：歌名、流派、主题、制作人、录音棚、脏标、封面一次录好；完成后由你决定去向——💿 直接筹备单曲发行、📀 收进某张专辑 / EP 企划，或 🗄️ 不需要就放入曲库留待以后用；已发行的独立单曲之后也能「旧作新收」进专辑（付母带重制与排期费，原单曲与榜单保留）。专辑至少 8 首，不足 8 首自动按 EP 判定；未发行的企划随时可取消。录制时可选择是否同时录 Remix 版。' : '混音专辑：不选主题；把艺人已发行的旧作、之前单曲做过的混音版本拿来重混（不是写新歌），并可选择合作 DJ（可多选，也可只选一位）。不预设曲目数：录制期间每周出一首新 Mix，曲目越多每周成本越高，录到满意点「完成录制」；制作周期约 -25%，进专辑榜 / 日本 O 榜。成品 Mix 曲目都会列在制作企划卡片与作品页的曲目列表里。'}</div>
              {type === 'remix' && (
                <div className={`notice small`} style={{ marginTop: 6 }}>
                  {s.date.year < 1980
                    ? <>当前 {s.date.year} 年尚早：混音专辑从 1980 年前后才开始出现。</>
                    : remixPool.length < 1
                      ? <>🎛️ {artist?.name ?? '该艺人'} 目前还没有已发行曲目或单曲混音版本可供重混。先去发行单曲或专辑吧。</>
                      : <>🎛️ <b>选择要重混的旧作 / 单曲混音版本（{remixKeys.length} / {remixPool.length} 已选）</b>：可从下面勾选之前的专辑曲目、已发行单曲，以及该单曲录制时做过的 Remix 版或 Maxi Remix 等混音版本（带 🎛️ 标记）。{remixKeys.length < 1 ? ' 至少选择 1 首素材。' : ''}</>}
                </div>
              )}
              {type === 'remix' && remixPool.length > 0 && (
                <div className="grid g2" style={{ gap: 5, marginTop: 6, maxHeight: 170, overflowY: 'auto', background: 'var(--card-2)', borderRadius: 9, padding: 8 }}>
                  {remixPool.map((x) => {
                    const on = remixKeys.includes(x.key);
                    return (
                      <label key={x.key} className="check-item" style={{ padding: '3px 6px', background: on ? '#fff5ea' : undefined }}>
                        <input type="checkbox" checked={on} onChange={() => setRemixKeys((prev) => on ? prev.filter((k) => k !== x.key) : [...prev, x.key])} />
                        <div className="grow" style={{ minWidth: 0 }}>
                          <b className="small">{x.isRemix ? '🎛️ ' : ''}{x.title}</b>
                          <div className="tiny muted">原出自《{x.releaseTitle}》（{x.releaseYear}）· 质 {x.quality} / 钩 {x.hook}{x.isRemix ? ' · 混音版本' : ''}</div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
            <div>
              <div className="section-label">流派（主流派 · 按大类分组 · 当前年份契合度）{genreMix.length > 1 && <span className="muted" style={{ fontWeight: 400, textTransform: 'none', letterSpacing: 0 }}> · 已混搭 {genreMix.length} 个流派</span>}</div>
              {genreGroups.map((grp) => (
                <div key={grp.key} style={{ marginBottom: 7 }}>
                  <div className="tiny muted" style={{ marginBottom: 3, fontWeight: 600 }}>{grp.icon} {grp.name}</div>
                  <div className="row wrap" style={{ gap: 5 }}>
                    {grp.genres.map((g) => {
                      const fit = genreFit(g.id, s.date.year);
                      const aff = artist?.affinity[g.id] ?? 55;
                      return <button key={g.id} className={`opt-btn ${genre === g.id ? 'sel' : ''}`} title={`${g.name}（${g.nameEn}）：今年流行度 ${Math.round(fit * 100)}，${artist?.name ?? '艺人'}亲和度 ${Math.round(aff)}，全美 Market 风向 ${marketWindScore('us', g.id, s.date.year)}（${marketWindTrend('us', g.id, s.date.year).dir === 'up' ? '↑升温' : marketWindTrend('us', g.id, s.date.year).dir === 'down' ? '↓降温' : '→平稳'}）`} onClick={() => setGenreMix((prev) => [g.id, ...prev.filter((x) => x !== g.id)])}>{g.name} <span style={{ opacity: .65, fontSize: 10 }}>{Math.round((artist?.affinity[g.id] ?? 60))}</span></button>;
                    })}
                  </div>
                </div>
              ))}
              {genreFresh && (
                <div className="tiny" style={{ marginBottom: 5, color: genreFresh.mult < 0.9 ? 'var(--warn, #c47a2c)' : 'var(--muted, #888)' }}>
                  同流派重复疲劳：当前主流派 ×{genreFresh.mult.toFixed(2)}（近 5 年已有 {genreFresh.repeatEras} 个同曲风/近亲 era{genreFresh.mult < 0.99 ? '；换同家族其他子流派只受轻罚，跨大类清零' : '，暂无重复'}）
                </div>
              )}
              <div className="row wrap" style={{ gap: 5, marginTop: 6, alignItems: 'center' }}>
                <span className="tiny muted">流派混搭（可选，最多 {MAX_SONG_GENRES} 个）：</span>
                {genreMix.map((gid, i) => {
                  const w = genreMixWeights(genreMix.length)[i] ?? 0;
                  return <span key={gid} className={`chip ${i === 0 ? 'gold' : ''}`} style={{ fontSize: 10 }}>{i === 0 ? '主流派 ' : '混搭 '}{GENRE_MAP[gid]?.name ?? gid} {Math.round(w * 100)}%</span>;
                })}
              </div>
              {availGenres.length > 1 && (
                <div className="row wrap" style={{ gap: 4, marginTop: 5 }}>
                  {availGenres.filter((g) => g.id !== genre).map((g) => {
                    const on = genreMix.includes(g.id);
                    const disabled = !on && genreMix.length >= MAX_SONG_GENRES;
                    return <button key={g.id} className={`btn tiny ${on ? 'primary' : ''}`} disabled={disabled} title={disabled ? `最多混搭 ${MAX_SONG_GENRES} 个流派` : `把${g.name}加入/移出混搭（当前艺人亲和度 ${Math.round(artist?.affinity[g.id] ?? 55)}）`} onClick={() => setGenreMix((prev) => on ? prev.filter((x) => x !== g.id) : (prev.length >= MAX_SONG_GENRES ? prev : [...prev, g.id]))}>{on ? '✓ ' : ''}{g.name}</button>;
                  })}
                </div>
              )}
              <div className="tiny muted" style={{ marginTop: 4 }}>点击上方流派改主流派；下面可再加最多 {MAX_SONG_GENRES - 1} 个混搭流派（权重 72/28 或 60/25/15，主流派始终最大）。混搭按权重综合艺人亲和度、制作人匹配、主题契合与市场口味，并带融合创意加成（两流派 质 +1.2 / 钩 +0.6；三流派 +1.7 / +0.9；每个额外流派整体性 -1.2）。今年全美市场风向当红：{marketWindTop('us', s.date.year, 5).map((t) => `${GENRE_MAP[t.genre]?.name} ${t.score}${t.dir === 'up' ? '↑' : t.dir === 'down' ? '↓' : ''}`).join('、')}（其余市场风向见「全球市场」页）</div>
              <div className="field" style={{ marginTop: 10 }}>
                <label>{type === 'single' ? '歌名（留空自动生成；之后也可在制作日志 / 作品页改名，单曲名会统一同步）' : '作品标题（留空自动生成）'}</label>
                <input className="input" value={title} maxLength={24} onChange={(e) => setTitle(e.target.value)} placeholder="例如：Midnight Radio / 月光大道" />
              </div>
            </div>
          </div>
          {type !== 'remix' && (
            <div>
              <div className="section-label">主题（可多选 {themes.length}/{MAX_SONG_THEMES}）{themeDef && <span className="muted" style={{ fontWeight: 400, textTransform: 'none', letterSpacing: 0 }}> · 主主题：{themeDef.desc}</span>}</div>
              <div className="grid g4" style={{ gap: 7 }}>
                {THEMES.map((t) => {
                  const liked = artist?.prefs?.themes.includes(t.name);
                  const selected = themes.includes(t.name);
                  const order = themes.indexOf(t.name);
                  const syn = genreMix.some((mg) => genreMatches(t.synergy, mg));
                  return (
                    <button key={t.name} className={`pick-card ${selected ? 'sel' : ''}`} style={{ padding: '7px 9px' }} onClick={() => setThemes((prev) => {
                      if (prev.includes(t.name)) return prev.length <= 1 ? prev : prev.filter((x) => x !== t.name);
                      if (prev.length >= MAX_SONG_THEMES) return prev;
                      return [...prev, t.name];
                    })}>
                      <div className="pick-title" style={{ fontSize: 12.5 }}>{t.holiday ? '🎄' : syn ? '✨' : '🎵'} {t.name} {order === 0 && <span className="chip gold" style={{ fontSize: 10 }}>主主题</span>}{order > 0 && <span className="chip blue" style={{ fontSize: 10 }}>主题 {order + 1}</span>}{liked && <span className="chip red" style={{ fontSize: 10 }}>TA 喜欢</span>}</div>
                      <div className="pick-desc" style={{ fontSize: 11 }}>{selected ? (syn ? '已选 · 与混搭流派契合' : '已选 · 扩充歌词维度') : (syn ? '与混搭流派契合：基础 +4 质 / +2 钩' : '中规中矩')}</div>
                    </button>
                  );
                })}
              </div>
              <div className="tiny muted" style={{ marginTop: 4 }}>可多选最多 {MAX_SONG_THEMES} 个主题（第一次点选的为主主题；点击其他主题可加选/取消，至少保留 1 个）。任一主题与混搭流派契合即可触发契合基础 +4 质 / +2 钩；每个额外契合主题再 +0.8 质 / +0.4 钩（不契合仅 +0.1 质），每个额外主题整体性 -0.8。旧存档单主题按原规则兼容。</div>
            </div>
          )}
          {type === 'remix' && <div className="notice small">🎛️ 混音专辑是重混旧作，不需要选主题（也不会套用主题偏好）；合作 DJ 与取材曲目在选择好艺人后于上方/下一步挑选。</div>}
        </div>
      )}

      {step === 2 && artist && producer && (
        <div className="col">
          <div className="grid g2">
            <div>
              {type === 'remix' ? (
                <>
                  <div className="section-label" style={{ marginTop: 0 }}>合作 DJ（可多选，也可只选一位；当前已选 {djIds.length} 位）</div>
                  <div className="col" style={{ gap: 6, maxHeight: 300, overflowY: 'auto' }}>
                    {DJ_COLLABS.map((d) => {
                      const on = djIds.includes(d.id);
                      return (
                        <div key={d.id} className={`pick-card ${on ? 'sel' : ''}`} style={{ padding: '7px 10px', cursor: 'pointer' }} onClick={() => setDjIds((prev) => on ? (prev.length > 1 ? prev.filter((x) => x !== d.id) : prev) : [...prev, d.id])}>
                          <div className="row between"><span className="pick-title" style={{ fontSize: 12.5 }}>{on ? '✅ ' : ''}{d.name} <span className="muted" style={{ fontWeight: 400, fontSize: 11 }}>{d.title}</span></span><Stars n={d.skill} /></div>
                          <div className="pick-desc" style={{ fontSize: 11 }}>擅长：{d.genres.map((g) => GENRE_MAP[g]?.name ?? g).join(' / ')} · 招牌：{d.styles.join(' / ')} · 混音费 {fmtMoney(djFee(s, d))}</div>
                          <div className="tiny muted" style={{ marginTop: 2 }}>{d.bio}</div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="tiny muted" style={{ marginTop: 6 }}>🎛️ 可勾选多位 DJ（每位都会负责一部分 Mix、各自收费），也可以只选一位；混音专辑不选主题。署名分账步骤仍按主制作人登记制作署名。</div>
                </>
              ) : (
                <>
                  <div className="section-label" style={{ marginTop: 0 }}>制作人（当前年份合作费）{type !== 'single' && <span className="muted" style={{ fontWeight: 400, textTransform: 'none', letterSpacing: 0 }}> · 专辑/EP 可选多位：点击其他制作人加入合作（合作制作费 50%），⭐ 为主制作人</span>}</div>
                  <div className="col" style={{ gap: 6 }}>
                    {s.producers.map((p) => {
                      const matchW = producerGenreMatch(p, genreMix);
                      const fee = computeUpfrontCost(s, p, projectType, false);
                      const isPrimary = producerId === p.id;
                      const isExtra = extraProducerIds.includes(p.id);
                      const selected = isPrimary || (type !== 'single' && isExtra);
                      return (
                        <div key={p.id} className={`pick-card ${selected ? 'sel' : ''}`} style={{ padding: '7px 10px', cursor: 'pointer' }} onClick={() => {
                          if (type === 'single') { setProducerId(p.id); return; }
                          if (isPrimary) return;
                          setExtraProducerIds((prev) => prev.includes(p.id) ? prev.filter((x) => x !== p.id) : [...prev, p.id]);
                        }}>
                          <div className="row between">
                            <span className="pick-title" style={{ fontSize: 12.5 }}>{isPrimary ? '⭐ ' : isExtra ? '✅ ' : ''}{p.name} <span className="muted" style={{ fontWeight: 400, fontSize: 11 }}>{p.title}</span></span>
                            <span className="row" style={{ gap: 4 }}><Stars n={p.skill} />{type !== 'single' && !isPrimary && <button className="btn tiny ghost" onClick={(e) => { e.stopPropagation(); const old = producerId; setProducerId(p.id); setExtraProducerIds((prev) => Array.from(new Set([old, ...prev.filter((x) => x !== p.id && x !== old)]))); }}>设为主制作人</button>}</span>
                          </div>
                          <div className="pick-desc" style={{ fontSize: 11 }}>{matchW >= 0.6 ? '🎯 擅长此流派' : matchW > 0 ? `🎯 部分契合混搭（${Math.round(matchW * 100)}%）` : '非擅长流派：加成打折'} · 制作费 {fmtMoney(fee)}{type !== 'single' && !isPrimary ? `（合作制作费 ${fmtMoney(Math.round(producerFee(s, p, projectType) * 0.5 / 100) * 100)}）` : ''}</div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
            <div>
              <div className="section-label" style={{ marginTop: 0 }}>录音棚</div>
              <div className="grid g3" style={{ gap: 6 }}>
                {STUDIO_TIERS.map((st, i) => (
                  <button key={st.name} className={`pick-card ${studioTier === i ? 'sel' : ''}`} style={{ padding: '7px 8px' }} onClick={() => setStudioTier(i)}>
                    <div className="pick-title" style={{ fontSize: 12 }}>{i === 0 ? '🏚️' : i === 1 ? '🎚️' : '🏛️'} {st.name}</div>
                    <div className="pick-desc" style={{ fontSize: 11 }}>质量 {st.qualityMod >= 0 ? '+' : ''}{st.qualityMod} · 成本 ×{st.costMult}</div>
                  </button>
                ))}
              </div>
              <div className="section-label">制作方式</div>
              <div className="col" style={{ gap: 5 }}>
                {APPROACHES.map((ap) => (
                  <button key={ap.id} className={`pick-card ${approach === ap.id ? 'sel' : ''}`} style={{ padding: '6px 9px' }} onClick={() => setApproach(ap.id as ProjectApproach)}>
                    <div className="pick-title" style={{ fontSize: 12.5 }}>{ap.name} <span className="muted" style={{ fontWeight: 400, fontSize: 11 }}>{ap.desc}</span></div>
                  </button>
                ))}
              </div>
              {type !== 'remix' && (
                <>
                  <div className="section-label">歌词尺度 / 脏标</div>
                  <Seg options={([['clean', '洁净版 Clean'], ['explicit', '脏标版 Explicit'], ['both', '双版本 Both（成本+12%）']] as const).filter(([v]) => explicitOptions.includes(v)).map(([v, label]) => ({ value: v, label }))} value={explicitPlan} onChange={(v) => setExplicitPlan(v as any)} />
                  <div className="tiny muted" style={{ marginTop: 4 }}>
                    脏标版：电台需求 -22%、YouTube/视频受限，但硬核流派（摇滚/嘻哈/金属/朋克/R&B/垃圾摇滚）销量与口碑加成；洁净版电台友好但硬核流派略掉口碑；双版本成本 +12%、销量 +4%、流媒体 +3%。{s.date.year < 1985 ? ' ⚠️ 1985 年前没有脏标商业概念，只能按洁净版录制。' : s.date.year < 1990 ? ' ⚠️ 脏标雏形期，只有洁净/脏标单版本，无双版本。' : ''}{artist.prefs && !artist.prefs.explicitOK ? ' ⚠️ 该艺人对脏标较抗拒。' : artist.prefs?.explicitOK ? ' ✅ 该艺人接受脏标。' : ''}
                  </div>
                </>
              )}
              {type !== 'remix' ? (
                <>
                  <label className="row small" style={{ gap: 8, marginTop: 10, cursor: 'pointer', background: ghost ? 'rgba(238,125,107,.16)' : 'var(--card-2)', padding: '7px 10px', borderRadius: 9 }}>
                    <input type="checkbox" checked={ghost} onChange={(e) => setGhost(e.target.checked)} />
                    <span>雇佣枪手代写（{fmtMoney(computeUpfrontCost(s, producer, projectType, true) - computeUpfrontCost(s, producer, projectType, false))}，质量与抓耳度大涨；艺人会不高兴，并累积<b>包装依赖度</b>——过高有露馅丑闻风险）</span>
                  </label>
                  {type === 'single' && (
                    <label className="row small" style={{ gap: 8, marginTop: 8, cursor: 'pointer', background: bundledRemix ? 'rgba(47,111,104,.14)' : 'var(--card-2)', padding: '7px 10px', borderRadius: 9 }}>
                      <input type="checkbox" checked={bundledRemix} onChange={(e) => setBundledRemix(e.target.checked)} />
                      <span>🎛️ 同时录制 Remix 版（+{fmtMoney(remixAddon)}）：同一个企划里同步录一个 Club Mix / Extended / Dance Remix 等混音版——它和普通单曲一样正常打榜，但随单曲一起发行后带 Remix 版加成（流媒体 3 周 ×1.12、销量 2 周 ×1.06、热度与电台 momentum 提升），之后还可作为混音专辑的取材。</span>
                    </label>
                  )}
                </>
              ) : (
                <div className="notice small" style={{ marginTop: 10 }}>🎛️ 混音专辑不需要枪手代写：它取材自艺人已发行的旧作与单曲混音版本，由所选 DJ 重混。下一步「词曲与署名分账」再确定词曲署名（原曲作者）与制作人署名。</div>
              )}
              <div className="tiny muted" style={{ marginTop: 6 }}>💡 制作人列表现在有 {s.producers.length} 位（每两年更新一批），可在上方按擅长流派挑选（专辑/EP 可多选）；下一步还能先选词曲作者（本人 / 公司艺人 / 外援词曲作者 {s.songwriters?.length ?? 16} 人）再定分账方案——这些都会在启动企划时一次锁定，歌手本人可亲自参与任一环节。</div>
            </div>
          </div>
          <div className="grid" style={{ gridTemplateColumns: '1fr 250px', gap: 18 }}>
            <div>
              <div className="section-label">封面设计</div>
              <CoverDesigner cover={cover} onChange={setCover} title={title || '未命名作品'} artist={artist.name} genre={genre} year={s.date.year} />
            </div>
            <div className="col">
              <div className="card flat" style={{ padding: 12 }}>
                <div className="card-title" style={{ fontSize: 14 }}>企划预估</div>
                <div className="kv">
                  <span className="k">预计质量</span><span className="v">{estimate.quality} / 100</span>
                  <span className="k">预计抓耳度</span><span className="v">{estimate.hook} / 100</span>
                  <span className="k">工期</span><span className="v">{type === 'single' ? `${weeks} 周` : `基础 ${weeks} 周（开放录制，可继续）`}</span>
                  <span className="k">前期费用</span><span className="v">{fmtMoney(upfront)}{coProducerFee > 0 ? `（含合作制作 ${fmtMoney(coProducerFee)}）` : ''}{djCost > 0 ? `（含 DJ ${fmtMoney(djCost)}）` : ''}{remixAddon > 0 ? `（含 Remix 版 ${fmtMoney(remixAddon)}）` : ''}</span>
                  <span className="k">每周基础成本</span><span className="v">{fmtMoney(weeklyCost)}{type !== 'single' ? <span className="tiny muted">（每多 1 首 +8%）</span> : null}</span>
                  <span className="k">预计总投入</span><span className="v">{fmtMoney(upfront + weeklyCost * weeks * (type === 'single' ? 1 : 1.24))}{type !== 'single' ? <span className="tiny muted">（按约 {weeks + 2} 首估算）</span> : null}</span>
                </div>
                <div className="hr-dashed" />
                {imprintMatch(s, artist) ? <div className="tiny good">✓ 厂牌定位契合：作品质量 +4</div> : <div className="tiny muted">厂牌定位与流派不匹配（无加成）</div>}
                {type !== 'remix' && (themes.some((t) => (artist.prefs?.themes ?? []).includes(t)) ? <div className="tiny good">✓ 这是 TA 喜欢的主题（{themes.join(' × ')}）：质量 +3、快乐上升</div> : <div className="tiny muted">非 TA 偏好的主题（{themes.join(' × ')}）</div>)}
                {type !== 'remix' && mixSummaryLines(themes, genreMix, artist, producer).map((line, i) => <div key={i} className="tiny muted">{line}</div>)}
                {recBlock && <div className="tiny bad">✗ {recBlock}</div>}
                {queueFull && <div className="tiny bad">✗ 该艺人的录制队列已满（最多 {RECORDING_QUEUE_MAX} 个企划），请等前面的企划完成或取消后再排。</div>}
                {!queueFull && queueAhead.length > 0 && (
                  <div className="tiny" style={{ color: 'var(--warn-text)' }}>
                    ⏳ 该艺人已有 {queueAhead.length} 个企划在录制 / 排队：新企划将排在第 {queueAhead.length + 1} 位，等《{queueAhead[queueAhead.length - 1].title}》录完后自动开始录制（排队期间不产生周成本、不消耗体力）。
                  </div>
                )}
                {s.label.cash < upfront && <div className="tiny bad">✗ 现金不足支付前期费用</div>}
                {artist.energy < 40 && <div className="tiny" style={{ color: 'var(--warn-text)' }}>⚠️ 艺人当前体力偏低（{Math.round(artist.energy)}），录制期间会消耗体力，注意安排休整。</div>}
                {ghost && <div className="tiny" style={{ color: 'var(--danger-text)' }}>⚠️ 枪手代写会降低艺人快乐与忠诚，并累积包装依赖度（当前 {Math.round(artist.manufactured ?? 0)}）。</div>}
              </div>
            </div>
          </div>
        </div>
      )}

      {step === 3 && artist && producer && (
        <div className="col">
          <div className="notice small">
            🎼 <b>在启动制作前一次敲定词曲与制作署名：</b>① 谁写词曲（歌手本人 / 公司其他艺人供稿 / 外援词曲作者）与合作方式（词曲池分成 / 一次性买断）；② 谁担任制作人（企划合作制作人 / 公司艺人操刀 / 歌手本人制作）与版税点数。<b>企划启动后即锁定，发行后不再提供改署名的入口</b>。高水平或对口的外援词曲作者、写作能力强的公司艺人或创作型歌手会直接加成成品质量与抓耳度；分成与制作人版税从作品发行后的每笔唱片 / 流媒体收入中自动扣除。
          </div>
          {creditErr && <div className="notice small" style={{ borderColor: 'rgba(178,58,44,.45)', color: 'var(--danger-text)' }}>⚠️ {creditErr}</div>}
          <CreditControls s={s} base={creditBase} draft={creditDraft} onChange={setCreditDraft} />
          <div className="card flat" style={{ padding: '10px 12px' }}>
            <div className="row wrap" style={{ gap: 6 }}>
              <span className="chip">制作预付 {fmtMoney(upfront)}</span>
              {producerRefund > 0 && <span className="chip green">制作人返还 −{fmtMoney(producerRefund)}</span>}
              {producerLabor > 0 && <span className="chip">内部制作劳务 +{fmtMoney(producerLabor)}</span>}
              {buyoutFee > 0 && <span className="chip gold">词曲买断 +{fmtMoney(buyoutFee)}</span>}
              <span className="chip blue">启动时实际前期约 {fmtMoney(netUpfront)}</span>
            </div>
            <div className="tiny muted" style={{ marginTop: 6 }}>
              {effectiveGhost
                ? '已开启枪手代写：词曲署名按外援枪手买断 6 折自动记录；你只需在下方确定制作人。'
                : `词曲加成预估取决于：${creditDraft.writerKind === 'artist' ? `${artist.name} 的写作能力（当前 ${Math.round(artist.stats.writing)}）` : creditDraft.writerKind === 'internal_artist' ? '供稿公司艺人的写作能力与曲风熟悉度' : '外援词曲作者的水平与是否擅长本曲风'}；制作人人选也会影响质量、抓耳度与制作周成本。`}
              {s.label.cash < upfront + buyoutFee && <span style={{ color: 'var(--danger-text)' }}> 当前现金 ${Math.round(s.label.cash).toLocaleString()} 不足以同时覆盖制作预付与词曲买断。</span>}
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}

/* ============================ 回归企划（Era Plan） ============================ */

export function EraPlanModal({ projectId, onClose }: { projectId: string; onClose: () => void }) {
  const state = useStore((st) => st.state)!;
  const { perform, toast, openModal } = useStore();
  const s = state;
  const project = s.projects.find((p) => p.id === projectId);
  const artist = project ? s.artists.find((a) => a.id === project.artistId) : undefined;
  const [plan, setPlan] = useState<EraPlan>(() => project?.eraPlan ? structuredClone(project.eraPlan) : { singles: [], specials: [], tourPlan: null, albumTargetAbsWeek: null });
  const [newTrackId, setNewTrackId] = useState('');
  const [offset, setOffset] = useState(4);
  // r100.1：1999–2004 电台时代实体单曲崩塌 → 回归企划的单曲排期默认 airplay-only（withheld）
  const [salesPlan, setSalesPlan] = useState<SalesPlan>(() => defaultSingleSalesPlan(state.date.year));
  const [limited, setLimited] = useState(false);
  const [albumOffset, setAlbumOffset] = useState(8);
  const [spId, setSpId] = useState<SpecialId>('tv_showcase');
  const [spOffset, setSpOffset] = useState(6);
  const [tourOffset, setTourOffset] = useState(10);
  if (!project || !artist) return <Modal title="回归企划" onClose={onClose}><div className="empty">找不到该企划。</div></Modal>;
  // r36：现场专辑不打单、不排回归企划——直接从录制场整理完成后发行
  if (project.variant === 'live') {
    const released = !!project.releaseId;
    return (
      <Modal title={`🎤 现场专辑《${project.title}》· 直接发行`} sub="现场专辑不做先行曲打单与回归打单排期，直接从录制场整理完成后发行" icon="🎤" size="wide" onClose={onClose}
        footer={<><div className="grow small muted">现场专辑进专辑榜 / 日本 O 榜；不需要也不应该拆先行曲打单。</div><button className="btn ghost" onClick={onClose}>关闭</button><button className="btn primary" disabled={released} onClick={() => { onClose(); openModal({ type: 'releaseWizard', projectId: project.id, kind: 'album' }); }}>{released ? '已发行' : '🎤 直接筹备发行现场专辑'}</button></>}>
        <div className="notice small">🎤 这张现场专辑来自巡演录制场，已在制作时完成；发行时直接配置格式、定价、渠道并首发即可，不需要先行曲 / 打单时间表 / 回归企划。发行后可在作品页做常规宣传与特别企划。</div>
      </Modal>
    );
  }
  // r36：单曲企划直接筹备发行，不走回归企划 / 打单排期，更不会给单曲排「巡演计划」
  if (project.type === 'single') {
    const mainTrack = project.tracks[0];
    const released = !!mainTrack && isTrackSingled(s, project, mainTrack);
    return (
      <Modal title={`🎵 单曲《${project.title}》· 直接发行`} sub="单曲不做回归企划、不打单排期、也不设巡演计划——直接筹备单曲发行即可" icon="🎵" size="wide" onClose={onClose}
        footer={<><div className="grow small muted">回归企划（先行曲 / 后续单曲 / 宣传节点 / 巡演计划）只属于专辑与 EP 周期。</div><button className="btn ghost" onClick={onClose}>关闭</button><button className="btn primary" disabled={released} onClick={() => { onClose(); openModal({ type: 'releaseWizard', projectId: project.id, kind: 'single', trackId: project.tracks[0]?.id }); }}>{released ? '已发行' : '🎵 直接筹备发行单曲'}</button></>}>
        <div className="notice small">🎵 单曲企划只有 1 首歌：直接配置发行节奏（全面首发 / 电台预热 / 不发售商业单曲）、格式、定价、渠道与海外地区并发行。发行后的特别企划、宣传投放、Maxi Remix 与返工都在作品页「发行与操作」里做；想让艺人开巡演请到「巡演与周边」页按专辑 / Era 周期筹办，单曲企划没有巡演计划。</div>
      </Modal>
    );
  }
  const absWeek = s.date.absWeek;
  const year = s.date.year;
  const isAlbumType = true; // 单曲与现场专辑已在上方直接发行分支返回；此处仅处理专辑 / EP / 混音专辑的回归企划
  const tracksList = unsingledTracks(s, project);
  const noTrackReason = tracksList.length > 0 ? ''
    : project.tracks.length === 0 ? '还没有曲目（企划完成后生成）。'
      : '当前所有曲目都已作为单曲发行 / 已定档单曲，或属于「旧作新收」的已发行单曲，没有可再排入打单的曲目。';
  const specialsAvail = availableSpecials(year);
  const save = (p: EraPlan) => { setPlan(p); perform((d) => updateEraPlanAction(d, project.id, p)); };
  const weekLabel = (target: number) => {
    const delta = target - absWeek;
    return delta <= 0 ? `已到期（${delta} 周）` : `${Math.max(1, Math.ceil(delta / 52))} 年后 · 约 ${delta} 周后`;
  };
  const addSingle = () => {
    const tid = newTrackId || tracksList[0]?.id;
    const tr = tracksList.find((x) => x.id === tid);
    if (!tr) { toast(noTrackReason || '没有可打单的曲目', 'bad'); return; }
    if (isTrackSingled(s, project, tr)) { toast('这首歌已经作为单曲发行或已定档单曲，不能重复打单', 'bad'); return; }
    if (plan.singles.some((x) => !x.cancelled && x.trackId === tid)) { toast('该曲目已在打单排期中', 'bad'); return; }
    if (salesPlan !== 'withheld' && availableFormats('single', s.date.year).length === 0) {
      toast(`${s.date.year} 年实体单曲市场已崩塌（没有可发售的商业单曲格式）：请选择「不发售商业单曲」（airplay-only 进榜）`, 'bad'); return;
    }
    const item: EraSinglePlan = { id: `es${Date.now().toString(36)}${Math.floor(Math.random() * 999)}`, trackId: tid, targetAbsWeek: absWeek + Math.max(1, offset), salesPlan, limited: salesPlan === 'withheld' ? false : limited };
    save({ ...plan, singles: [...plan.singles, item] });
    toast('已加入单曲发行排期', 'good');
  };
  const addSpecial = () => {
    const sp = specialsAvail.find((x) => x.id === spId) ?? specialsAvail[0];
    if (!sp) { toast('当前年代没有可排期的特别企划', 'bad'); return; }
    const item: EraSpecialPlan = { id: `ep${Date.now().toString(36)}${Math.floor(Math.random() * 999)}`, specialId: sp.id, targetAbsWeek: absWeek + Math.max(1, spOffset), target: 'auto' };
    save({ ...plan, specials: [...plan.specials, item] });
    toast('已加入宣传节点', 'good');
  };
  const removeSingle = (id: string) => save({ ...plan, singles: plan.singles.filter((x) => x.id !== id) });
  const removeSpecial = (id: string) => save({ ...plan, specials: plan.specials.filter((x) => x.id !== id) });

  const timeline = [
    ...(isAlbumType && plan.albumTargetAbsWeek != null ? [{ abs: plan.albumTargetAbsWeek, label: `💿 专辑《${project.title}》发行`, done: !!plan.albumDone, tone: 'album', note: plan.albumNote }] : []),
    ...plan.singles.map((x) => ({ abs: x.targetAbsWeek, label: `🎵 单曲《${project.tracks.find((t) => t.id === x.trackId)?.title ?? '?'}》发行（${x.salesPlan === 'wide' ? '全面首发' : x.salesPlan === 'radio_first' ? '电台预热→择机上架' : '不发售商业单曲'}${x.limited ? ' · 限量控货' : ''}）`, done: !!x.done, failed: !!x.cancelled, note: x.resultNote })),
    ...plan.specials.map((x) => ({ abs: x.targetAbsWeek, label: `✨ 宣传节点：${specialsAvail.find((z) => z.id === x.specialId)?.name ?? x.specialId}`, done: !!x.done, failed: !!x.failed, note: x.resultNote })),
    ...(plan.tourPlan ? [{ abs: plan.tourPlan.targetAbsWeek, label: '🎫 启动巡演计划', done: !!plan.tourPlan.done, note: plan.tourPlan.note }] : []),
  ].sort((a, b) => a.abs - b.abs);

  return (
    <Modal title={`📅 回归企划 · 《${project.title}》（${artist.name}）`} sub={`${isAlbumType ? '专辑' : '单曲'}周期 · 排定专辑发行日、打单时间表、重点宣传节点与巡演计划；到周由回归企划执行器自动执行（可在公司自动化里开关）`} icon="📅" size="wide" onClose={onClose}>
      <div className="grid" style={{ gridTemplateColumns: '1.05fr .95fr' }}>
        <div className="col">
          {isAlbumType && (
            <div className="card flat" style={{ padding: 12 }}>
              <div className="card-title" style={{ fontSize: 14 }}>💿 专辑发行日</div>
              <div className="row wrap">
                <span className="small">目标：</span>
                <div className="stepper"><button onClick={() => setAlbumOffset(Math.max(1, albumOffset - 1))}>−</button><span>{albumOffset} 周后</span><button onClick={() => setAlbumOffset(Math.min(104, albumOffset + 1))}>＋</button></div>
                <button className="btn small primary" onClick={() => save({ ...plan, albumTargetAbsWeek: absWeek + albumOffset, albumDone: false, albumNote: undefined })}>{plan.albumTargetAbsWeek != null ? '更新发行日' : '排定发行日'}</button>
                {plan.albumTargetAbsWeek != null && <button className="btn small ghost" onClick={() => save({ ...plan, albumTargetAbsWeek: null, albumDone: false, albumNote: undefined })}>取消</button>}
              </div>
              <div className="tiny muted" style={{ marginTop: 6 }}>当前状态：{plan.albumTargetAbsWeek == null ? '未排定（可随时在「发行与打单」手动发行）' : plan.albumDone ? '已执行（已完成发行）' : `计划于 ${Math.max(0, plan.albumTargetAbsWeek - absWeek)} 周后发行；到期时企划需已完成，否则自动顺延`}。发行时会自动沿用默认格式/渠道（托管下自动配置）。</div>
            </div>
          )}
          <div className="card flat" style={{ padding: 12 }}>
            <div className="card-title" style={{ fontSize: 14 }}>🎵 打单时间表（先行曲 / 主打 / 后续单曲）</div>
            {project.status !== 'finished' && <div className="notice warn small" style={{ marginBottom: 6 }}>企划尚未完成：可先排期，但到期时未完成会跳过/失败。</div>}
            <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <div className="field">
                <label>选择曲目</label>
                <select className="input" value={newTrackId || tracksList[0]?.id || ''} disabled={tracksList.length === 0} onChange={(e) => setNewTrackId(e.target.value)}>
                  {tracksList.map((t) => <option key={t.id} value={t.id}>{t.title}（质 {t.quality} / 钩 {t.hook}）</option>)}
                </select>
              </div>
              <div className="field">
                <label>发行节奏</label>
                <select className="input" value={salesPlan} onChange={(e) => setSalesPlan(e.target.value as SalesPlan)}>
                  <option value="wide" disabled={availableFormats('single', s.date.year).length === 0}>全面首发（首周开卖冲销量）{availableFormats('single', s.date.year).length === 0 ? '（当年无可售单曲格式，不可用）' : (year >= 1999 && year <= 2004 ? ' · 电台时代可手动发售小众 CD / 磁带单曲，受年代低上限封顶' : '')}</option>
                  <option value="radio_first" disabled={availableFormats('single', s.date.year).length === 0}>电台预热 → 择机上架（1999 前不上榜；上架 +36%）</option>
                  <option value="withheld">不发售商业单曲（电台时代 airplay-only 进榜 / 专辑引流蓄水）</option>
                </select>
                {year >= 1999 && year <= 2004 && availableFormats('single', year).length > 0 && (
                  <div className="tiny muted" style={{ marginTop: 4 }}>📻 电台统治时代（1999–2004）：实体单曲市场崩塌后<b>默认「不发售商业单曲（airplay-only）」</b>；仍可手动选择全面首发 / 电台预热发售小众 CD 单曲（2004 起还有数字单曲），但需求很低且受年代累计上限约束（自然饱和 + 2× 绝对上限，越接近上限越卖不动；美国 1999 约 150 万 → 2000 90 万 → 2002 45 万 → 2003 30 万；2004 数字下载过渡 65 万、CD 单曲需求仍仅 0.062；英/欧/日 1999–2004 仍按当地实体市场正常运转，绝无千万实体单曲）。</div>
                )}
                {availableFormats('single', s.date.year).length === 0 && (
                  <div className="tiny muted" style={{ marginTop: 4 }}>{year} 年没有任何可发售的商业单曲格式；本企划单曲只能以「不发售商业单曲（airplay-only）」形式发行。</div>
                )}
              </div>
            </div>
            <div className="row wrap" style={{ marginTop: 8 }}>
              <span className="small">发行周：</span>
              <div className="stepper"><button onClick={() => setOffset(Math.max(1, offset - 1))}>−</button><span>{offset} 周后</span><button onClick={() => setOffset(Math.min(104, offset + 1))}>＋</button></div>
              <label className="row small" style={{ gap: 4, cursor: 'pointer' }}><input type="checkbox" checked={limited} onChange={(e) => setLimited(e.target.checked)} /> 限量控货</label>
              <button className="btn small primary" onClick={addSingle} disabled={tracksList.length === 0} title={tracksList.length === 0 ? noTrackReason : ''}>＋ 加入排期</button>
            </div>
            {tracksList.length === 0 && <div className="tiny muted" style={{ marginTop: 6 }}>{noTrackReason}</div>}
          </div>
          <div className="card flat" style={{ padding: 12 }}>
            <div className="card-title" style={{ fontSize: 14 }}>✨ 重点宣传节点（到周自动投放特别企划）</div>
            <div className="grid" style={{ gridTemplateColumns: '1.4fr .6fr', gap: 8 }}>
              <div className="field"><label>特别企划</label>
                <select className="input" value={spId} onChange={(e) => setSpId(e.target.value as SpecialId)}>
                  {specialsAvail.map((sp) => <option key={sp.id} value={sp.id}>{sp.icon} {sp.name}{specialAvailable(sp.id, year) ? ` · ${fmtMoney(specialCost(sp.id, year))}` : ' · 当前年代不可用'}</option>)}
                </select>
              </div>
              <div className="field"><label>时间</label>
                <div className="stepper"><button onClick={() => setSpOffset(Math.max(1, spOffset - 1))}>−</button><span>{spOffset} 周</span><button onClick={() => setSpOffset(Math.min(104, spOffset + 1))}>＋</button></div>
              </div>
            </div>
            <button className="btn small primary" style={{ marginTop: 8 }} onClick={addSpecial}>＋ 加入宣传节点</button>
            <div className="row wrap" style={{ marginTop: 10, gap: 8 }}>
              <span className="small">🎫 巡演计划：</span>
              <div className="stepper"><button onClick={() => setTourOffset(Math.max(1, tourOffset - 1))}>−</button><span>{tourOffset} 周后</span><button onClick={() => setTourOffset(Math.min(104, tourOffset + 1))}>＋</button></div>
              <button className="btn small" onClick={() => save({ ...plan, tourPlan: { targetAbsWeek: absWeek + tourOffset, done: false } })}>排定巡演启动</button>
              {plan.tourPlan && <button className="btn small ghost" onClick={() => save({ ...plan, tourPlan: null })}>取消巡演节点</button>}
            </div>
            <div className="tiny muted" style={{ marginTop: 4 }}>巡演节点到期时，需开启「巡演与周边总监」权责（在岗或托管代管）与「自动巡演」开关，才会由巡演与周边总监为艺人筹办一轮合适规格的巡演；否则仅在时间轴提示原因，可手动到「巡演与周边」筹办。</div>
          </div>
        </div>
        <div className="col">
          <div className="card flat" style={{ padding: 12 }}>
            <div className="card-title" style={{ fontSize: 14 }}>🗓️ 企划时间轴 <span className="more">当前：{s.date.year} 年第 {s.date.week} 周（第 {absWeek} 周）</span></div>
            {timeline.length === 0 && <div className="empty">还没有排期。使用左侧工具添加专辑发行日、单曲打单、宣传节点或巡演计划。</div>}
            {timeline.length > 0 && (
              <div className="timeline">
                <div className="tl-line" />
                {timeline.map((t, i) => {
                  const d = t.abs - absWeek;
                  const cls = (t as any).failed ? 'fail' : d <= 0 ? 'done' : (i === 0 || timeline[i - 1].abs - absWeek > 0) ? 'now' : '';
                  return (
                    <div key={i} className={`tl-item ${cls}`}>
                      <div className="tl-week">{d > 0 ? `+${d} 周` : d === 0 ? '本周' : `${d} 周`}</div>
                      <div className="tl-dot" />
                      <div>
                        <div className="small b">{t.label}</div>
                        {(t as any).note && <div className="tiny muted">{(t as any).note}</div>}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          <div className="card flat" style={{ padding: 12 }}>
            <div className="card-title" style={{ fontSize: 14 }}>已排定的单曲发行</div>
            {plan.singles.length === 0 && <div className="tiny muted">暂无。</div>}
            {plan.singles.map((x) => (
              <div key={x.id} className="list-row">
                <div className="grow small">
                  <b>{project.tracks.find((t) => t.id === x.trackId)?.title ?? '曲目'}</b> <span className="chip">{x.targetAbsWeek - absWeek > 0 ? `${x.targetAbsWeek - absWeek} 周后` : x.done ? '已执行' : '已到期'}</span>
                  <div className="tiny muted">{x.salesPlan === 'wide' ? '全面首发' : x.salesPlan === 'radio_first' ? '电台预热→择机上架' : '不发售商业单曲'}{x.limited ? ' · 限量控货' : ''}{x.resultNote ? ` · ${x.resultNote}` : ''}</div>
                </div>
                {!x.done && <button className="btn tiny ghost" onClick={() => removeSingle(x.id)}>移除</button>}
              </div>
            ))}
          </div>
          <div className="card flat" style={{ padding: 12 }}>
            <div className="card-title" style={{ fontSize: 14 }}>已排定的宣传节点</div>
            {plan.specials.length === 0 && <div className="tiny muted">暂无。</div>}
            {plan.specials.map((x) => (
              <div key={x.id} className="list-row">
                <div className="grow small"><b>{specialsAvail.find((z) => z.id === x.specialId)?.name ?? x.specialId}</b> <span className="chip">{x.targetAbsWeek - absWeek > 0 ? `${x.targetAbsWeek - absWeek} 周后` : x.done ? '已执行' : '已到期'}</span>
                  <div className="tiny muted">{x.resultNote ?? '到期时自动挑选当时最热的同企划单曲投放'}</div></div>
                {!x.done && <button className="btn tiny ghost" onClick={() => removeSpecial(x.id)}>移除</button>}
              </div>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}
