/* 制作企划向导 & 回归企划（Era Plan）面板 */
import React, { useMemo, useState } from 'react';
import { useStore, reportResult } from '../store';
import type { Project, ProjectApproach, ProjectType, GenreId, SalesPlan, SpecialId, EraPlan, EraSinglePlan, EraSpecialPlan } from '../game/types';
import { THEMES, STUDIO_TIERS, APPROACHES, APPROACH_MAP } from '../game/content';
import { GENRES, GENRE_MAP, genreFit, trendingGenres, availableGenres, genreAvailable } from '../game/genres';
import { createProjectAction, updateEraPlanAction } from '../game/actions';
import { projectWeeks, projectWeeklyCost, computeUpfrontCost, defaultTrackCount, producerMatch, imprintMatch, unsingledTracks, pickLeadTrack, remixSourcePool } from '../game/projects';
import { dollarScale, availableSpecials, specialCost, specialAvailable, availableChannels, channelName } from '../game/eras';
import { randomCover, randomLook } from '../game/avatar';
import { marketWindScore, marketWindTrend, marketWindTop } from '../game/marketwind';
import { stateRng } from '../game/rng';
import { CoverArt, CoverDesigner, Modal, Seg, Stars, Tabs, fmtMoney, fmtNum, Avatar } from './components';
import { createSingleRelease, createAlbumRelease } from '../game/releases';
import { makeRng } from '../game/rng';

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
  const initG = (a?: typeof artist): GenreId => { if (!a) return availGenres[0]?.id ?? 'pop'; if (genreAvailable(a.genre, s.date.year)) return a.genre; if (a.secondaryGenre && genreAvailable(a.secondaryGenre, s.date.year)) return a.secondaryGenre; return availGenres[0]?.id ?? 'pop'; };
  const [genre, setGenre] = useState<GenreId>(initG(artist));
  const [themeName, setThemeName] = useState<string>(artist?.prefs?.themes[0] ?? THEMES[0].name);
  const [title, setTitle] = useState('');
  const [trackCount, setTrackCount] = useState(initialVariant === 'live' ? 10 : initialVariant === 'remix' ? 8 : 6);
  const [producerId, setProducerId] = useState<string>(s.producers[0]?.id ?? '');
  const [studioTier, setStudioTier] = useState(1);
  const [approach, setApproach] = useState<ProjectApproach>('standard');
  const [ghost, setGhost] = useState(false);
  const [explicitPlan, setExplicitPlan] = useState<'clean' | 'explicit' | 'both'>('clean');
  const [cover, setCover] = useState(() => randomCover(makeRng((Date.now() % 99991) + 17)));
  const [pickArtistMode, setPickArtistMode] = useState(!initialArtistId);

  const producer = s.producers.find((p) => p.id === producerId) ?? s.producers[0];
  const scale = dollarScale(s.date.year);
  const remixPool = useMemo(() => (artist && type === 'remix' ? remixSourcePool(s, artist.id) : []), [s, artistId, type]);
  const remixMaxTracks = Math.max(5, Math.min(12, remixPool.length));
  const projectType: ProjectType = type === 'live' || type === 'remix' ? 'album' : type;
  const isVariant = type === 'live' || type === 'remix';
  const variant: 'live' | 'remix' | undefined = type === 'live' ? 'live' : type === 'remix' ? 'remix' : undefined;
  const typeLabel = type === 'single' ? '单曲' : type === 'ep' ? 'EP' : type === 'live' ? '现场专辑' : type === 'remix' ? '混音专辑' : '专辑';
  const weeksBase = artist ? projectWeeks(projectType, approach, artist) : 0;
  const weeks = isVariant ? Math.max(3, Math.round(weeksBase * 0.75)) : weeksBase;
  const weeklyCost = (artist && producer ? projectWeeklyCost(s, projectType, studioTier, producer.skill, approach) * (explicitPlan === 'both' ? 1.12 : 1) : 0);
  const upfront = producer ? computeUpfrontCost(s, producer, projectType, ghost) : 0;
  const tcMin = type === 'ep' ? 3 : type === 'remix' ? 5 : 6;
  const tcMax = type === 'ep' ? 8 : type === 'remix' ? remixMaxTracks : 16;
  const estimate = useMemo(() => {
    if (!artist || !producer) return { quality: 0, hook: 0 };
    const th = THEMES.find((t) => t.name === themeName) ?? THEMES[0];
    const aff = artist.affinity[genre] ?? 55;
    const affIdx = 0.75 + 0.25 * (aff / 100);
    const writeTalent = (artist.stats.writing + (ghost ? 18 : 0)) * affIdx;
    const talent = 0.45 * writeTalent + 0.35 * artist.stats.vocal + 0.2 * artist.stats.stage;
    const hookTalent = 0.42 * artist.stats.charm + 0.3 * artist.stats.vocal + 0.18 * artist.stats.stage + 0.1 * artist.stats.writing;
    const pBonus = 3 + producer.skill * 2.1 * (producerMatch(producer, genre) ? 1.3 : 0.55);
    const pHook = 2 + producer.skill * 1.5 * (producerMatch(producer, genre) ? 1.25 : 0.55);
    const studioMod = STUDIO_TIERS[studioTier]?.qualityMod ?? 0;
    const app = APPROACH_MAP[approach] ?? APPROACH_MAP.standard;
    const synergy = th.synergy.includes(genre) ? 4 : -2;
    const imprint = imprintMatch(s, artist) ? 4 : 0;
    const traitQ = (artist.traits.includes('perfectionist') ? 5 : 0) + (artist.traits.includes('bandsoul') && artist.kind === 'band' ? 5 : 0);
    const likesTheme = (artist.prefs?.themes ?? []).includes(themeName);
    let quality = 32 + (talent - 50) * 0.52 + (aff - 80) * 0.22 + pBonus + studioMod + app.qualityMod + synergy + imprint + traitQ + artist.creativity * 0.07 + (likesTheme ? 3 : 0);
    let hook = 30 + (hookTalent - 50) * 0.5 + pHook + (th.synergy.includes(genre) ? 2 : -2) + (genre === 'pop' || genre === 'hiphop' || genre === 'disco' || genre === 'edm' ? 4 : 0) + artist.creativity * 0.05 + (likesTheme ? 2 : 0) + (explicitPlan === 'both' ? 1 : 0);
    if (explicitPlan === 'explicit' && ['hiphop', 'punk', 'metal', 'rock', 'rnb', 'grunge'].includes(genre)) quality += 2;
    return { quality: Math.round(Math.min(97, Math.max(15, quality))), hook: Math.round(Math.min(97, Math.max(15, hook))) };
  }, [artistId, genre, themeName, producerId, studioTier, approach, ghost, explicitPlan]);

  const pickArtist = (id: string) => {
    setArtistId(id); const a = artists.find((x) => x.id === id);
    if (a) { setGenre(initG(a)); setThemeName(a.prefs?.themes[0] ?? THEMES[0].name); }
    setPickArtistMode(false);
  };

  const submit = () => {
    if (!artist || !producer) return;
    const res = perform((d) => createProjectAction(d, {
      artistId: artist.id, type: projectType, variant, title: title.trim() || undefined, genre, theme: themeName, cover, producerId: producer.id,
      studioTier, ghostWriter: type === 'remix' ? false : ghost, approach, trackCount: type === 'single' ? 1 : type === 'remix' ? Math.max(5, Math.min(remixMaxTracks, trackCount)) : trackCount, explicitPlan, autoRelease: false,
    }));
    if (reportResult(res)) onClose();
  };

  if (artists.length === 0) {
    return <Modal title="开启新企划" onClose={onClose}><div className="empty">还没有签约艺人。请先到「星探与签约」签下艺人。</div></Modal>;
  }
  const remixBlocked = type === 'remix' && remixPool.length < 5;
  const canSubmit = !!artist && artist.contract.type !== 'management' && s.label.cash >= upfront && !s.projects.some((p) => p.artistId === artist.id && p.status === 'recording' && !p.paused) && !!producer && !remixBlocked;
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
    <Modal title="🎛️ 开启音乐企划" sub={`第 ${step} / 2 步 · ${typeLabel} · 预算与工期一目了然`} icon="🎛️" size="wide" onClose={onClose}
      footer={
        <>
          {step === 2 && <button className="btn ghost" onClick={() => setStep(1)}>← 上一步</button>}
          <div className="grow small muted">预计前期费用 <b>{fmtMoney(upfront)}</b> · 每周 <b>{fmtMoney(weeklyCost)}</b> · 工期 <b>{weeks} 周</b> · 总投入约 <b>{fmtMoney(upfront + weeklyCost * weeks)}</b></div>
          {step === 1 ? <button className="btn primary" onClick={() => setStep(2)}>下一步：制作配置 →</button> : <button className="btn primary big" disabled={!canSubmit} onClick={submit}>🎵 启动企划（支付前期 {fmtMoney(upfront)}）</button>}
        </>
      }>
      <div className="wizard-steps">
        <span className={`wizard-step ${step === 1 ? 'on' : 'done'}`}>① 艺人 / 类型 / 流派 / 主题</span>
        <span className={`wizard-step ${step === 2 ? 'on' : ''}`}>② 制作人 / 录音棚 / 制作方式 / 脏标 / 封面</span>
      </div>

      {step === 1 && (
        <div className="col">
          <div>
            <div className="section-label" style={{ marginTop: 0 }}>选择艺人</div>
            {pickArtistMode || !artist ? (
              <div className="grid g4" style={{ gap: 8 }}>
                {artists.map((a) => (
                  <button key={a.id} className={`pick-card ${artistId === a.id ? 'sel' : ''}`} onClick={() => pickArtist(a.id)}>
                    <div className="row" style={{ gap: 8 }}><Avatar look={a.look} size={36} /><div><div className="pick-title">{a.name}</div><div className="tiny muted">{GENRE_MAP[a.genre]?.name}{a.contract.type === 'management' ? ' · 经纪约不可发片' : ''}</div></div></div>
                  </button>
                ))}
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
              <div className="section-label">作品类型</div>
              <Seg options={[{ value: 'single', label: '🎵 单曲' }, { value: 'ep', label: '💽 EP' }, { value: 'album', label: '💿 专辑' }, ...(s.date.year >= 1980 ? [{ value: 'remix', label: '🎛️ 混音专辑' }] : [])]} value={type} onChange={(v) => { const vt = v as WizType; setType(vt); if (vt === 'ep') setTrackCount(5); else if (vt === 'album') setTrackCount(10); else if (vt === 'remix') setTrackCount(8); }} />
              <div className="tiny muted" style={{ marginTop: 4 }}>{type === 'single' ? '单曲 1 首：1–2 周完成，发行快，靠打单与特别企划冲 Hot 100。' : type === 'ep' ? 'EP 3–8 首：成本适中，可打 1–2 首单曲，冲专辑榜。' : type === 'remix' ? '混音专辑 5–12 首：把艺人已发行的旧歌拿来重混（不是写新歌），制作周期约 -25%，偏流媒体传播；进专辑榜 / 日本 O 榜，可作为日本连发弹次。' : '专辑 6–16 首：投入大、周期长，可先打先行曲蓄水；单张 CD 容量约 80 分钟，总时长超过 80/160/240 分钟自动分装 2/3/4CD（实体加价、认证×2/×3/×4）。现场专辑不能在这里凭空录制——请在巡演录制场制作。'}</div>
              {type === 'remix' && (
                <div className={`notice small`} style={{ marginTop: 6 }}>
                  {remixBlocked
                    ? <>🎛️ 混音专辑是把旧歌拿来重混，不是全新专辑：{artist?.name ?? '该艺人'} 目前只有 {remixPool.length} 首已发行曲目，至少需要 5 首。先去发行单曲或专辑吧。</>
                    : <>🎛️ <b>取材自 {artist?.name} 已发行的旧作（{remixPool.length} 首可选）</b>：{remixPool.slice(0, 6).map((x) => `《${x.title}》`).join('、')}{remixPool.length > 6 ? ' 等' : ''}——制作完成后会变成这些旧歌的 Club Mix / Extended Mix / Remix 等新版本，不写新歌。{s.date.year < 1980 ? '（混音专辑 1980 年起才出现）' : ''}</>
                  }
                  {s.date.year < 1980 && <div className="tiny muted">当前 {s.date.year} 年尚早：混音专辑从 1980 年前后才开始出现。</div>}
                </div>
              )}
              {type !== 'single' && (
                <div className="row" style={{ marginTop: 8, gap: 8 }}><span className="small">曲目数量：</span>
                  <div className="stepper"><button onClick={() => setTrackCount(Math.max(tcMin, trackCount - 1))}>−</button><span>{trackCount}</span><button onClick={() => setTrackCount(Math.min(tcMax, trackCount + 1))}>＋</button></div>
                  <span className="tiny muted">约 {Math.round(trackCount * 3.7)} 分钟 · 估算规格 {trackCount * 3.7 > 240 ? '4CD' : trackCount * 3.7 > 160 ? '3CD' : trackCount * 3.7 > 80 ? '2CD' : '1CD（容量 80 分钟）'}</span>
                </div>
              )}
            </div>
            <div>
              <div className="section-label">流派（当前年份契合度）</div>
              <div className="row wrap" style={{ gap: 5 }}>
                {availGenres.map((g) => {
                  const fit = genreFit(g.id, s.date.year);
                  const aff = artist?.affinity[g.id] ?? 55;
                  return <button key={g.id} className={`opt-btn ${genre === g.id ? 'sel' : ''}`} title={`${g.name}：今年流行度 ${Math.round(fit * 100)}，${artist?.name ?? '艺人'}亲和度 ${Math.round(aff)}，全美 Market 风向 ${marketWindScore('us', g.id, s.date.year)}（${marketWindTrend('us', g.id, s.date.year).dir === 'up' ? '↑升温' : marketWindTrend('us', g.id, s.date.year).dir === 'down' ? '↓降温' : '→平稳'}）`} onClick={() => setGenre(g.id)}>{g.name} <span style={{ opacity: .65, fontSize: 10 }}>{Math.round((artist?.affinity[g.id] ?? 60))}</span></button>;
                })}
              </div>
              <div className="tiny muted" style={{ marginTop: 4 }}>数字为艺人亲和度（越高作品质量越好）；今年全美市场风向当红：{marketWindTop('us', s.date.year, 5).map((t) => `${GENRE_MAP[t.genre]?.name} ${t.score}${t.dir === 'up' ? '↑' : t.dir === 'down' ? '↓' : ''}`).join('、')}（其余市场风向见「全球市场」页）</div>
              <div className="field" style={{ marginTop: 10 }}>
                <label>作品标题（留空自动生成）</label>
                <input className="input" value={title} maxLength={24} onChange={(e) => setTitle(e.target.value)} placeholder="例如：Midnight Radio / 月光大道" />
              </div>
            </div>
          </div>
          <div>
            <div className="section-label">主题 {themeDef && <span className="muted" style={{ fontWeight: 400, textTransform: 'none', letterSpacing: 0 }}>· {themeDef.desc}</span>}</div>
            <div className="grid g4" style={{ gap: 7 }}>
              {THEMES.map((t) => {
                const liked = artist?.prefs?.themes.includes(t.name);
                const syn = t.synergy.includes(genre);
                return (
                  <button key={t.name} className={`pick-card ${themeName === t.name ? 'sel' : ''}`} style={{ padding: '7px 9px' }} onClick={() => setThemeName(t.name)}>
                    <div className="pick-title" style={{ fontSize: 12.5 }}>{t.holiday ? '🎄' : syn ? '✨' : '🎵'} {t.name} {liked && <span className="chip red" style={{ fontSize: 10 }}>TA 喜欢</span>}</div>
                    <div className="pick-desc" style={{ fontSize: 11 }}>{syn ? '与当前流派契合：质量 +4' : '中规中矩'}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {step === 2 && artist && producer && (
        <div className="col">
          <div className="grid g2">
            <div>
              <div className="section-label" style={{ marginTop: 0 }}>制作人（当前年份合作费）</div>
              <div className="col" style={{ gap: 6 }}>
                {s.producers.map((p) => {
                  const match = producerMatch(p, genre);
                  const fee = computeUpfrontCost(s, p, projectType, false);
                  return (
                    <button key={p.id} className={`pick-card ${producerId === p.id ? 'sel' : ''}`} style={{ padding: '7px 10px' }} onClick={() => setProducerId(p.id)}>
                      <div className="row between"><span className="pick-title" style={{ fontSize: 12.5 }}>{p.name} <span className="muted" style={{ fontWeight: 400, fontSize: 11 }}>{p.title}</span></span><Stars n={p.skill} /></div>
                      <div className="pick-desc" style={{ fontSize: 11 }}>{match ? '🎯 擅长此流派：加成 ×1.3' : '非擅长流派：加成打折'} · 制作费 {fmtMoney(fee)}</div>
                    </button>
                  );
                })}
              </div>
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
              <div className="section-label">歌词尺度 / 脏标</div>
              <Seg options={[{ value: 'clean', label: '洁净版 Clean' }, { value: 'explicit', label: '脏标版 Explicit' }, { value: 'both', label: '双版本 Both（成本+12%）' }]} value={explicitPlan} onChange={(v) => setExplicitPlan(v as any)} />
              <div className="tiny muted" style={{ marginTop: 4 }}>
                脏标版：电台需求 -22%、YouTube/视频受限，但硬核流派（摇滚/嘻哈/金属/朋克/R&B/垃圾摇滚）销量与口碑加成；洁净版电台友好但硬核流派略掉口碑；双版本成本 +12%、销量 +4%、流媒体 +3%。{artist.prefs && !artist.prefs.explicitOK ? ' ⚠️ 该艺人对脏标较抗拒。' : artist.prefs?.explicitOK ? ' ✅ 该艺人接受脏标。' : ''}
              </div>
              {type !== 'remix' ? (
                <label className="row small" style={{ gap: 8, marginTop: 10, cursor: 'pointer', background: ghost ? 'rgba(238,125,107,.16)' : 'var(--card-2)', padding: '7px 10px', borderRadius: 9 }}>
                  <input type="checkbox" checked={ghost} onChange={(e) => setGhost(e.target.checked)} />
                  <span>雇佣枪手代写（{fmtMoney(computeUpfrontCost(s, producer, projectType, true) - computeUpfrontCost(s, producer, projectType, false))}，质量与抓耳度大涨；艺人会不高兴，并累积<b>包装依赖度</b>——过高有露馅丑闻风险）</span>
                </label>
              ) : (
                <div className="notice small" style={{ marginTop: 10 }}>🎛️ 混音专辑不需要枪手代写：它取材自艺人已发行的旧歌。词曲署名（原曲作者）与制作人（重混制作人）可在企划/作品页的「🎼 词曲与制作署名」里调整——先定词曲、再定制作人。</div>
              )}
              <div className="tiny muted" style={{ marginTop: 6 }}>💡 制作人列表现在有 {s.producers.length} 位（每两年更新一批），可在上方按擅长流派挑选；作品页的「词曲与制作署名」里还能先选词曲作者（本人 / 公司艺人 / 外援词曲作者 {s.songwriters?.length ?? 16} 人）再定制作人，歌手本人可亲自参与任一环节。</div>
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
                  <span className="k">工期</span><span className="v">{weeks} 周</span>
                  <span className="k">前期费用</span><span className="v">{fmtMoney(upfront)}</span>
                  <span className="k">每周成本</span><span className="v">{fmtMoney(weeklyCost)}</span>
                  <span className="k">预计总投入</span><span className="v">{fmtMoney(upfront + weeklyCost * weeks)}</span>
                </div>
                <div className="hr-dashed" />
                {imprintMatch(s, artist) ? <div className="tiny good">✓ 厂牌定位契合：作品质量 +4</div> : <div className="tiny muted">厂牌定位与流派不匹配（无加成）</div>}
                {(artist.prefs?.themes ?? []).includes(themeName) ? <div className="tiny good">✓ 这是 TA 喜欢的主题：质量 +3、快乐上升</div> : <div className="tiny muted">非 TA 偏好的主题</div>}
                {artist.contract.type === 'management' && <div className="tiny bad">✗ 经纪约没有唱片发行权</div>}
                {s.projects.some((p) => p.artistId === artist.id && p.status === 'recording' && !p.paused) && <div className="tiny bad">✗ 该艺人已有正在录制的企划</div>}
                {s.label.cash < upfront && <div className="tiny bad">✗ 现金不足支付前期费用</div>}
                {artist.energy < 40 && <div className="tiny" style={{ color: 'var(--warn-text)' }}>⚠️ 艺人当前体力偏低（{Math.round(artist.energy)}），录制期间会消耗体力，注意安排休整。</div>}
                {ghost && <div className="tiny" style={{ color: 'var(--danger-text)' }}>⚠️ 枪手代写会降低艺人快乐与忠诚，并累积包装依赖度（当前 {Math.round(artist.manufactured ?? 0)}）。</div>}
              </div>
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
  const { perform, toast } = useStore();
  const s = state;
  const project = s.projects.find((p) => p.id === projectId);
  const artist = project ? s.artists.find((a) => a.id === project.artistId) : undefined;
  const [plan, setPlan] = useState<EraPlan>(() => project?.eraPlan ? structuredClone(project.eraPlan) : { singles: [], specials: [], tourPlan: null, albumTargetAbsWeek: null });
  const [newTrackId, setNewTrackId] = useState('');
  const [offset, setOffset] = useState(4);
  const [salesPlan, setSalesPlan] = useState<SalesPlan>('wide');
  const [limited, setLimited] = useState(false);
  const [albumOffset, setAlbumOffset] = useState(8);
  const [spId, setSpId] = useState<SpecialId>('tv_showcase');
  const [spOffset, setSpOffset] = useState(6);
  const [tourOffset, setTourOffset] = useState(10);
  if (!project || !artist) return <Modal title="回归企划" onClose={onClose}><div className="empty">找不到该企划。</div></Modal>;
  const absWeek = s.date.absWeek;
  const year = s.date.year;
  const isAlbumType = project.type !== 'single';
  const candidates = (project.status === 'finished' || project.status === 'released') ? unsingledTracks(s, project) : project.tracks;
  const tracksList = candidates.length ? candidates : project.tracks;
  const specialsAvail = availableSpecials(year);
  const save = (p: EraPlan) => { setPlan(p); perform((d) => updateEraPlanAction(d, project.id, p)); };
  const weekLabel = (target: number) => {
    const delta = target - absWeek;
    return delta <= 0 ? `已到期（${delta} 周）` : `${Math.max(1, Math.ceil(delta / 52))} 年后 · 约 ${delta} 周后`;
  };
  const addSingle = () => {
    const tid = newTrackId || tracksList[0]?.id;
    if (!tid) { toast('没有可打单的曲目', 'bad'); return; }
    if (plan.singles.some((x) => !x.cancelled && x.trackId === tid)) { toast('该曲目已在打单排期中', 'bad'); return; }
    const item: EraSinglePlan = { id: `es${Date.now().toString(36)}${Math.floor(Math.random() * 999)}`, trackId: tid, targetAbsWeek: absWeek + Math.max(1, offset), salesPlan, limited };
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
    ...(isAlbumType && plan.albumTargetAbsWeek != null ? [{ abs: plan.albumTargetAbsWeek, label: `💿 专辑《${project.title}》发行`, done: !!plan.albumDone, tone: 'album' }] : []),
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
                <button className="btn small primary" onClick={() => save({ ...plan, albumTargetAbsWeek: absWeek + albumOffset, albumDone: false })}>{plan.albumTargetAbsWeek != null ? '更新发行日' : '排定发行日'}</button>
                {plan.albumTargetAbsWeek != null && <button className="btn small ghost" onClick={() => save({ ...plan, albumTargetAbsWeek: null, albumDone: false })}>取消</button>}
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
                <select className="input" value={newTrackId || tracksList[0]?.id || ''} onChange={(e) => setNewTrackId(e.target.value)}>
                  {tracksList.map((t) => <option key={t.id} value={t.id}>{t.title}（质 {t.quality} / 钩 {t.hook}）{t.singleReleaseId ? ' · 已发行' : ''}</option>)}
                </select>
              </div>
              <div className="field">
                <label>发行节奏</label>
                <select className="input" value={salesPlan} onChange={(e) => setSalesPlan(e.target.value as SalesPlan)}>
                  <option value="wide">全面首发（首周开卖冲销量）</option>
                  <option value="radio_first">电台预热 → 择机上架（1999 前不上榜；上架 +36%）</option>
                  <option value="withheld">不发售商业单曲（专辑引流蓄水，不上榜）</option>
                </select>
              </div>
            </div>
            <div className="row wrap" style={{ marginTop: 8 }}>
              <span className="small">发行周：</span>
              <div className="stepper"><button onClick={() => setOffset(Math.max(1, offset - 1))}>−</button><span>{offset} 周后</span><button onClick={() => setOffset(Math.min(104, offset + 1))}>＋</button></div>
              <label className="row small" style={{ gap: 4, cursor: 'pointer' }}><input type="checkbox" checked={limited} onChange={(e) => setLimited(e.target.checked)} /> 限量控货</label>
              <button className="btn small primary" onClick={addSingle}>＋ 加入排期</button>
            </div>
            {tracksList.length === 0 && <div className="tiny muted" style={{ marginTop: 6 }}>还没有曲目（企划完成后生成）。</div>}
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
            <div className="tiny muted" style={{ marginTop: 4 }}>巡演节点到期时，如经纪人/托管自动巡演开启，会为艺人筹办一轮合适规格的巡演；否则仅提示。</div>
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
