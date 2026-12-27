/* 艺人详细档案弹窗：概览 / 合约 / 身心状态与治疗 / 形象定制 / 转型企划 / 职业规划 / 海外与卖气 */
import React, { useMemo, useState } from 'react';
import { useStore, reportResult } from '../store';
import type { Artist } from '../game/types';
import { radioRepOf } from '../game/artists';
import { GENRE_MAP, genreFit } from '../game/genres';
import { THEMES } from '../game/content';
import { REINVENTION_ARCHETYPES } from '../game/content';
import { TREATMENTS } from '../game/conditions';
import { effectiveStats } from '../game/conditions';
import {
  updateArtistLook, renameArtist, setArtistThemePref, setArtistPolicy, setArtistAutoProduce, setArtistAssignment,
  assignAgent, setArtistImprint, renewArtistAction, buyoutArtistAction, computeBuyoutPrice, startTreatmentAction,
  startReinventionAction, negotiateExtraAlbumsAction, negotiateContractWaiverAction, resignAlumniAction,
  markTakeoverSeenAction, setArtistDelegationPresetAction, setArtistKeepReleaseOnlyAction, toggleArtistDelegationAction,
} from '../game/actions';
import { DELEGATE_DOMAINS, DELEGATION_META, delegationOf, delegationSummary, isDelegated, labelHeadOfArtist, syncDelegationFlags } from '../game/delegation';
import { TAKEOVER_SOURCE_LABEL } from '../game/staffhandover';
import { alumniLifeView, alumniResignCheck } from '../game/alumni';
import { albumCommitmentOf, contractRecordingBlocker, albumWaiverPrice, extraAlbumNegotiationCost } from '../game/contracts';
import { computeRenewalTerms, evaluateOffer, demandForType, TRAIT_MAP, isTeenIdol } from '../game/artists';
import { statusOf } from '../game/status';
import { forecastCareer } from '../game/forecast';
import { BOSS_AGENT_CAP, officeDef } from '../game/staff';
import { dollarScale } from '../game/eras';
import { PUB_RATE } from '../game/economics';
import { ensureVocalCondition, vocalStateInfo } from '../game/vocal';
import { Avatar, AvatarEditor, Modal, Tabs, Seg, Bar, BarRow, StatusBadge, Stars, fmtMoney, fmtFans, fmtNum, CoverArt } from './components';
import { CONTRACT_LABEL, CONTRACT_DESC, POLICY_LABEL, POLICY_DESC, ASSIGN_LABEL, DEFAULT_LOOK } from './labels';
import { REGIONS, regionFansOf, regionPopOf, regionTaste, regionScale, BRANCH_DEF, PARTNER_DEF } from '../game/global';
import { japanBaiqiOf, baiqiLabel, artistRegionChartBest, REGION_CHART_DEFS } from '../game/regioncharts';
import { TRAINING_COURSES, TRAINING_STAT_KEYS, TRAINING_STAT_LABEL, startArtistTraining, trainingWeeklyCost } from '../game/training';

export function ArtistModal({ artistId, initialTab, onClose }: { artistId: string; initialTab?: string; onClose: () => void }) {
  const state = useStore((st) => st.state);
  const { perform, openModal, setPage, toast } = useStore();
  const [tab, setTab] = useState(initialTab ?? 'overview');
  const [lookDraft, setLookDraft] = useState<{ memberId: string; look: any } | null>(null);
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [confirmBuyout, setConfirmBuyout] = useState(false);
  const [trainCourse, setTrainCourse] = useState('vocal');
  const [trainWeeks, setTrainWeeks] = useState(4);
  const artist = state?.artists.find((a) => a.id === artistId);
  const alumnus = state && !artist ? state.alumni.find((a) => a.id === artistId) : undefined;
  // r57：离队艺人也能打开只读档案——查看母带 / 录音版权归属、历年作品与累计收入（全约 / 唱片约期间发行的作品母带仍归公司）
  if (state && !artist && alumnus) return <AlumniArchiveModal s={state} a={alumnus} onClose={onClose} />;
  if (!state || !artist) return <Modal title="艺人档案" onClose={onClose}><div className="empty">该艺人已不在公司。</div></Modal>;
  const s = state;
  const a = artist;
  const year = s.date.year;
  const scale = dollarScale(year);
  const eff = effectiveStats(a);
  const imp = s.imprints.find((i) => i.id === a.imprintId) ?? s.imprints[0];
  const agent = a.agentId ? s.staff.find((x) => x.id === a.agentId) : null;
  const managers = s.staff.filter((x) => x.role === 'manager');
  const bossManaged = s.artists.filter((x) => !x.agentId).length;
  const renewal = useMemo(() => computeRenewalTerms(s, a), [s, a]);
  const renewalEval = useMemo(() => evaluateOffer({ ...({ id: 'renew', tier: '过气明星', artist: a } as any), demands: { advance: renewal.advance, royalty: renewal.royalty, years: renewal.years, albums: renewal.albums }, expectShares: { publishingShare: renewal.publishingShare, bookingShare: renewal.bookingShare } } as any, renewal, s.label.fame), [renewal, s.label.fame, a]);
  const commit = albumCommitmentOf(a, s.date.absWeek);
  const recBlock = contractRecordingBlocker(a, s.date.absWeek);
  const baiqi = japanBaiqiOf(a);
  const bqLab = baiqiLabel(baiqi);
  const dieShare = a.fans > 0 ? (a.diehardFans / a.fans) * 100 : 0;
  const buyoutPrice = computeBuyoutPrice(s, a);
  const career = forecastCareer(s, a);
  const tabs = [
    { id: 'overview', label: '📋 概览与经营' }, { id: 'train', label: a.training ? '🎓 训练中' : '🎓 训练' }, { id: 'contract', label: '📝 合约与版权' }, { id: 'cond', label: '❤️ 状态与治疗' },
    { id: 'look', label: '🎨 形象定制' }, { id: 'reinvent', label: '🔄 转型企划' }, { id: 'overseas', label: '🌍 海外与卖气' }, { id: 'career', label: '🧭 职业规划' },
  ];
  const startProject = () => openModal({ type: 'newProject', artistId: a.id });
  const goTours = () => { onClose(); setPage('tours'); };

  return (
    <Modal title={<span className="row" style={{ gap: 8 }}><Avatar look={a.look} size={40} /><span>{a.name}</span><StatusBadge artist={a} small /></span>}
      sub={`${a.kind === 'band' ? `乐队 ${a.members.length} 人` : '单人歌手'}${(a.gender === 'm' || a.gender === 'f') ? `（${a.gender === 'm' ? '男' : '女'}）` : ''} · ${GENRE_MAP[a.genre]?.name} · ${CONTRACT_LABEL[a.contract.type]} · 签约于 ${a.joinedYear} 年`}
      icon="" size="xwide" onClose={onClose}>
      <Tabs tabs={tabs} value={tab} onChange={setTab} />

      {tab === 'overview' && (
        <div className="grid" style={{ gridTemplateColumns: '270px 1fr 1fr' }}>
          <div className="col">
            <div className="card flat center" style={{ padding: 14 }}>
              <Avatar look={lookDraft && lookDraft.memberId === (a.members[0]?.id ?? '') ? lookDraft.look : a.look} size={130} />
              <div className="row" style={{ gap: 6, justifyContent: 'center', marginTop: 8 }}>
                <input className="input small" style={{ width: 140, padding: '4px 8px' }} value={nameDraft ?? a.name} onChange={(e) => setNameDraft(e.target.value)} />
                <button className="btn tiny" title="改名需支付更名费，并导致知名度/话题/口碑/粉丝损失" disabled={nameDraft == null || !nameDraft.trim() || nameDraft === a.name} onClick={() => { const nm = (nameDraft ?? '').trim(); if (!nm || nm === a.name) return; const r: any = perform((d) => renameArtist(d, a.id, nm)); if (r?.ok) { setNameDraft(null); toast(r.message ?? '已更名', 'good'); } else toast(r?.error ?? '改名失败', 'bad'); }}>改名（有损失）</button>
              </div>
              <div className="tiny muted" style={{ marginTop: 6 }}>{a.careerTitle} · {(a.gender === 'm' ? '男' : a.gender === 'f' ? '女' : '') ? `${a.gender === 'm' ? '男' : '女'} · ` : ''}年龄 {a.age} 岁 · 潜力 {Math.round(a.growth)}</div>
              {isTeenIdol(a) && <div className="row wrap" style={{ gap: 4, justifyContent: 'center', marginTop: 5 }}><span className="chip red" title="电台 DJ 不爱放青少年偶像的歌：电台听众 ×0.72、电台 momentum 目标 -0.07；单曲更依赖粉丝盘">🎀 青少年偶像 · 电台 DJ 不爱放（电台听众 ×0.72）</span></div>}
              <div className="row wrap" style={{ gap: 4, justifyContent: 'center', marginTop: 8 }}>
                {a.traits.map((t) => <span key={t} className="tag" title={TRAIT_MAP[t]?.desc}>{TRAIT_MAP[t]?.name ?? t}</span>)}
              </div>
              <div className="small muted" style={{ marginTop: 8, lineHeight: 1.55 }}>{a.bio}</div>
            </div>
            <div className="card flat" style={{ padding: 12 }}>
              <div className="card-title" style={{ fontSize: 14 }}>五维数值 {a.kind === 'band' ? '（组合合成）' : ''}</div>
              {(['vocal', 'writing', 'instrument', 'stage', 'charm'] as const).map((k) => {
                // 演奏不在 Artist.stats 四维里：取成员平均演奏值（单人歌手 = 其器乐/演奏值，乐队 = 成员平均），避免独唱歌手出现 NaN
                const members = (a as any).members as { stats?: Record<string, number> }[] | undefined;
                const instVals = (members ?? []).map((m) => Number(m?.stats?.instrument)).filter((v) => Number.isFinite(v));
                const instBase = instVals.length ? instVals.reduce((t, v) => t + v, 0) / instVals.length : 50;
                const baseRaw = k === 'instrument' ? instBase : (a.stats as any)[k];
                const base = Number.isFinite(baseRaw) ? baseRaw : 50;
                const effRaw = k === 'instrument' ? base : (eff as any)[k];
                const effv = Number.isFinite(effRaw) ? effRaw : base;
                return <BarRow key={k} label={({ vocal: '唱功', writing: '创作', instrument: '演奏', stage: '舞台', charm: '魅力' } as any)[k]} value={effv} text={String(Math.round(effv))} color={effv >= 78 ? '#2e7d5b' : effv >= 55 ? '#c08a2e' : '#9a8a78'} />;
              })}
              {a.kind === 'band' && <div className="tiny muted">团队默契 {Math.round(a.chemistry ?? 82)} / 100 · 成员数值与乐队整体数值分开计算</div>}
              {a.training && <div className="notice blue small" style={{ marginTop: 6 }}>{a.training.icon} 训练中：{a.training.name}（剩 {a.training.weeksLeft} 周）</div>}
              <div className="hr-dashed" />
              <div className="bar-row"><span className="lbl">能量/体力</span><Bar value={a.energy} color={a.energy < 30 ? '#b23a2c' : '#2e7d5b'} /><span className="val">{Math.round(a.energy)}</span></div>
              <div className="bar-row"><span className="lbl">压力</span><Bar value={a.stress} color="#b23a2c" /><span className="val">{Math.round(a.stress)}</span></div>
              <div className="bar-row"><span className="lbl">快乐</span><Bar value={a.happiness} color="#c08a2e" /><span className="val">{Math.round(a.happiness)}</span></div>
              <div className="bar-row"><span className="lbl">灵感</span><Bar value={a.creativity} color="#5a3485" /><span className="val">{Math.round(a.creativity)}</span></div>
              <div className="bar-row"><span className="lbl">忠诚</span><Bar value={a.loyalty} color="#2b5587" /><span className="val">{Math.round(a.loyalty)}</span></div>
            </div>
          </div>

          <div className="col">
            <div className="card flat" style={{ padding: 12 }}>
              <div className="card-title" style={{ fontSize: 14 }}>粉丝盘 · 粉丝热度与三口碑</div>
              <div className="row between small"><span>总粉丝 <b>{fmtFans(a.fans)}</b></span><span>死忠 <b className="accent">{fmtFans(a.diehardFans)}</b>（{dieShare.toFixed(0)}%）</span></div>
              <Bar value={dieShare} color="#b5442c" />
              <div className="tiny muted" style={{ margin: '4px 0 8px' }}>路人 {fmtFans(Math.max(0, a.fans - a.diehardFans))} · 死忠决定首周实销/预售基本盘、收藏品与巡演转化；每周涨粉现在取决于真实听众触达（流媒体/电台听众/销量）+ 宣传曝光</div>
              {typeof a.prevFans === 'number' && a.prevFans > 0 && (() => { const df = a.fans - a.prevFans; const dd = (a.diehardFans ?? 0) - (a.prevDiehard ?? a.diehardFans ?? 0); return (
                <div className="row wrap" style={{ gap: 5, marginBottom: 6 }}>
                  <span className={`chip ${df >= 0 ? 'green' : 'red'}`}>本周粉丝 {df >= 0 ? '+' : ''}{fmtFans(Math.abs(df))}</span>
                  <span className={`chip ${dd >= 0 ? 'gold' : 'red'}`}>本周死忠 {dd >= 0 ? '+' : ''}{fmtFans(Math.abs(dd))}</span>
                </div>
              ); })()}
              <div className="bar-row"><span className="lbl">公众口碑</span><Bar value={a.publicRep} color="#2f6f68" /><span className="val">{Math.round(a.publicRep)}</span></div>
              <div className="tiny muted">影响路人盘、电台好感、封杀与代言</div>
              <div className="bar-row" style={{ marginTop: 6 }}><span className="lbl">粉圈口碑</span><Bar value={a.fandomRep} color="#c08a2e" /><span className="val">{Math.round(a.fandomRep)}</span></div>
              <div className="tiny muted">影响死忠增减、路人转死忠与丑闻护主</div>
              <div className="bar-row" style={{ marginTop: 6 }}><span className="lbl">电台口碑</span><Bar value={radioRepOf(a)} color="#3b6fb0" /><span className="val">{Math.round(radioRepOf(a))}</span></div>
              <div className="tiny muted">DJ / 节目总监 / 听众测试（callout）对艺人的信任度：影响电台 momentum、拍台加播与有机加播、电台播放量</div>
              <div className="bar-row" style={{ marginTop: 6 }}><span className="lbl">话题度</span><Bar value={a.buzz} color="#b5442c" /><span className="val">{Math.round(a.buzz)}</span></div>
              <div className="tiny muted">r66：由在宣热作热度支撑、新闻曝光与话题事件推动；无热作时自然衰减，曝光过度会累积公众疲劳；影响电台 momentum / 有机加播与销量基本盘</div>
              <div className="bar-row" style={{ marginTop: 6 }}><span className="lbl">公众疲劳</span><Bar value={a.fatigue ?? 0} color={(a.fatigue ?? 0) > 68 ? '#b23a2c' : '#7b6c5c'} /><span className="val">{Math.round(a.fatigue ?? 0)}</span></div>
              <div className="tiny muted">超过 68 会掉公众口碑并打折首周热度/销量/巡演上座；休整度假可消退</div>
              <div className="tiny" style={{ marginTop: 6 }}>知名度 <b>{Math.round(a.fame)}</b> / 100 {a.radioBanWeeks ? <span className="bad">· 📵 电台封杀剩余 {a.radioBanWeeks} 周</span> : null} {(a.mediaPenaltyWeeks ?? 0) > 0 ? <span className="bad">· 📰 媒体冷遇剩余 {a.mediaPenaltyWeeks} 周</span> : null} {(a.manufactured ?? 0) > 30 ? <span className="bad">· 🎭 包装依赖度 {Math.round(a.manufactured ?? 0)}（露馅风险）</span> : null}</div>
              <div className="tiny muted" style={{ marginTop: 3 }}>r91：知名度 / 人气会像作品热度一样退热——空窗期（无新作、无在制企划、无演出）向基本盘回落；发片、打单、巡演、通告与代言维持人气。</div>
            </div>
            <div className="card flat" style={{ padding: 12 }}>
              <div className="card-title" style={{ fontSize: 14 }}>艺人偏好与底线</div>
              <div className="small"><b>偏好主题：</b>{a.prefs?.themes.map((t) => <span key={t} className="chip" style={{ marginRight: 4, marginBottom: 2 }}>{t}</span>)}</div>
              <div className="tiny muted" style={{ marginTop: 4 }}>做 TA 喜欢的主题与风格：作品质量/口碑/快乐上升（“做自己”商业可能偏弱）；强行安排抵触的企划或过度商业化：掉快乐与忠诚。</div>
              <div className="row wrap" style={{ gap: 4, marginTop: 6 }}>
                <span className={`chip ${a.prefs?.explicitOK ? 'green' : 'red'}`}>{a.prefs?.explicitOK ? '接受脏标' : '抗拒脏标'}</span>
                <span className="chip">艺术倾向 {Math.round(a.prefs?.artistic ?? 50)}</span>
                <span className="chip">抗拒曝光通告 {Math.round(a.prefs?.mediaShy ?? 50)}</span>
                <span className={`chip ${a.prefs?.openChosen ? 'red' : ''}`} title="大胆尺度意愿是一次性决定：不想脱的艺人可能随成长/成名想开了就愿意脱，一旦想开不会反复横跳">{a.prefs?.openChosen ? '🔥 已想开：愿意尝试性感写真 / 大胆造型 / 大尺度表达' : '🌼 暂未想开：对性感大胆尺度保守'}</span>
              </div>
              <div className="tiny muted" style={{ marginTop: 5 }}>艺人的想法会随年龄、时代风向与近况慢慢变化（偏好主题、艺术倾向、曝光抗拒），“想开了”是大胆尺度的一次性单向决定，不会反复横跳。{a.prefs?.ideasNote ? ` 最近变化：${a.prefs.ideasNote}` : ''}</div>
            </div>
            <div className="card flat" style={{ padding: 12 }}>
              <div className="card-title" style={{ fontSize: 14 }}>生涯统计</div>
              <div className="kv">
                <span className="k">在团周数 / 发行</span><span className="v">{a.history.weeks} 周 · {(a.history.singlesReleased ?? 0)} 单曲 / {(a.history.albumsReleased ?? 0)} 专辑</span>
              <span className="k">嗓音状况</span><span className="v">{vocalStateInfo(a).label} · {Math.round(ensureVocalCondition(a))}/100 <span className="tiny muted">（{vocalStateInfo(a).desc} 巡演全开麦 / 密集演出、药物成瘾、酗酒、失眠与作息不规律会加速倒嗓；休养、长假或戒断可恢复；可改用半开麦 / 预录保嗓，影响现场评分与现场专辑质量）</span></span>
                <span className="k">冠军单曲 / Top10 单曲</span><span className="v">{(a.history.no1Singles ?? 0)} 首 · {(a.history.top10Singles ?? 0)} 首</span>
                <span className="k">最佳单曲 / 专辑名次</span><span className="v">{a.history.bestSinglePeak ? `#${a.history.bestSinglePeak}` : '—'} / {a.history.bestAlbumPeak ? `#${a.history.bestAlbumPeak}` : '—'}</span>
                <span className="k">获奖 / 累计收入</span><span className="v">{(a.history.awards ?? 0)} 项 · {fmtMoney(a.history.totalRevenue ?? 0)}</span>
                <span className="k">格莱美提名 / 巡演</span><span className="v">{(a.history.grammyNominations ?? 0)} 次 · {(a.history.toursCompleted ?? 0)} 次巡演（{fmtNum(a.history.totalTourAttendance ?? 0)} 人次）</span>
              </div>
            </div>
          </div>

          <div className="col">
            <div className="card flat" style={{ padding: 12 }}>
              <div className="card-title" style={{ fontSize: 14 }}>🧩 管理分工 <span className="tiny muted" style={{ fontWeight: 400 }}>· 只影响这一位艺人</span></div>
              <div className="tiny" style={{ marginBottom: 6, lineHeight: 1.5 }}><b>{delegationSummary(s, a)}</b></div>
              {(() => {
                const lh = labelHeadOfArtist(s, a);
                const keepReleaseOnly = a.delegationPreset === 'custom' && !isDelegated(s, a, 'release') && DELEGATE_DOMAINS.filter((k) => k !== 'release').every((k) => isDelegated(s, a, k));
                return (
                  <div className="row wrap" style={{ gap: 6 }}>
                    <button className={`opt-btn ${a.delegationPreset === 'boss' ? 'sel' : ''}`} title="所有板块由老板亲自安排" onClick={() => reportResult(perform((d) => setArtistDelegationPresetAction(d, a.id, 'boss')))}>老板全管</button>
                    <button className={`opt-btn ${a.delegationPreset === 'staff' ? 'sel' : ''}`} title="9 个板块全部交给公司员工，按经营风格执行" onClick={() => reportResult(perform((d) => setArtistDelegationPresetAction(d, a.id, 'staff')))}>团队代管</button>
                    <button className={`opt-btn ${keepReleaseOnly ? 'sel' : ''}`} title="发片时间、先行曲 / 后续单曲、电台派台与打单投放由老板拍板；日常排期、制作、公关、粉丝经济、巡演、周边、商务、续约交给团队 / 厂牌" onClick={() => reportResult(perform((d) => setArtistKeepReleaseOnlyAction(d, a.id)))}>只保留发片与打单</button>
                    {lh && <button className={`opt-btn ${a.delegationPreset === 'imprint' ? 'sel' : ''}`} title={`把这位艺人全权交给「${lh.imprint.name}」主理人 ${lh.head.name}，按厂牌年度规划经营`} onClick={() => reportResult(perform((d) => setArtistDelegationPresetAction(d, a.id, 'imprint')))}>厂牌全权 · {lh.head.name}</button>}
                  </div>
                );
              })()}
              <div className="hr-dashed" />
              {DELEGATE_DOMAINS.map((dom) => {
                const meta = DELEGATION_META[dom];
                const on = delegationOf(s, a)[dom];
                return (
                  <label key={dom} className="row small" style={{ gap: 6, alignItems: 'flex-start', marginTop: 4, cursor: 'pointer' }}>
                    <input type="checkbox" checked={on} style={{ marginTop: 2 }} onChange={(e) => reportResult(perform((d) => toggleArtistDelegationAction(d, a.id, dom, e.target.checked)))} />
                    <span style={{ lineHeight: 1.45 }}>
                      <b>{meta.icon} {meta.label}</b> <span className={`chip ${on ? 'green' : 'gold'}`} style={{ fontSize: 10.5, padding: '1px 5px' }}>{on ? '员工 / 厂牌负责' : '老板亲自'}</span>
                      <span className="tiny muted"> {meta.desc}</span>
                    </span>
                  </label>
                );
              })}
              <div className="tiny muted" style={{ marginTop: 6, lineHeight: 1.55 }}>每一项都只对当前艺人生效：把 A 全权交给厂牌、B 只保留「发片与打单节奏」——A 不会跟着 B 变，B 的其他事也照常有人管。B 的发片与打单由老板亲自操作，制作完成的项目会停在「待发行」等你来发。老板保留项会自动写进厂牌年度规划。</div>
            </div>
            <div className="card flat" style={{ padding: 12 }}>
              <div className="card-title" style={{ fontSize: 14 }}>经营风格与排期</div>
              {(() => {
                const autoSchedule = isDelegated(s, a, 'schedule');
                return autoSchedule ? (
                  <>
                    <div className="row wrap" style={{ gap: 6 }}>
                      {(['balanced', 'hit', 'recover'] as const).map((p) => <button key={p} className={`opt-btn ${a.policy === p ? 'sel' : ''}`} title={POLICY_DESC[p]} onClick={() => perform((d) => setArtistPolicy(d, a.id, p))}>{POLICY_LABEL[p]}</button>)}
                    </div>
                    <div className="tiny muted" style={{ marginTop: 4 }}>{POLICY_DESC[a.policy === 'manual' ? 'balanced' : a.policy]} 由团队 / 厂牌按此风格自动安排每周休整 / 创作 / 排练 / 宣传；想自己排就收回上方「日常排期与照料」。</div>
                  </>
                ) : (
                  <>
                    <div className="row wrap" style={{ gap: 6 }}>
                      {(['rest', 'write', 'rehearse', 'promo', 'vacation'] as const).map((p) => <button key={p} className={`opt-btn ${a.assignment === p ? 'sel' : ''}`} onClick={() => perform((d) => setArtistAssignment(d, a.id, p))}>{ASSIGN_LABEL[p]}</button>)}
                    </div>
                    <div className="tiny muted" style={{ marginTop: 4 }}>日常排期由老板亲自安排：指定本周休整恢复体力 / 创作攒灵感 / 排练提升现场 / 宣传涨粉 / 度假减压。把上方「日常排期与照料」交给团队即可启用自动方针。</div>
                  </>
                );
              })()}
              <label className="row small" style={{ gap: 6, marginTop: 8, cursor: 'pointer' }}>
                <input type="checkbox" checked={a.autoProduce} onChange={(e) => perform((d) => setArtistAutoProduce(d, a.id, e.target.checked))} /> 制作企划交给团队（与上方「🎚️ 制作企划」同步）
              </label>
            </div>
            {a.staffTakeover && (() => {
              const tk = a.staffTakeover;
              return (
                <div className="card flat" style={{ padding: 12, borderColor: tk.seen ? undefined : 'rgba(192,138,46,.65)' }}>
                  <div className="card-title" style={{ fontSize: 14 }}>📋 员工代管安排 <span className={`chip ${tk.seen ? 'green' : 'gold'}`}>{tk.seen ? `已过目${tk.seenAbsWeek != null ? ` · 第 ${tk.seenAbsWeek} 周` : ''}` : '待老板过目'}</span></div>
                  <div className="tiny muted" style={{ marginBottom: 4 }}>{TAKEOVER_SOURCE_LABEL[tk.source]} · {tk.year} 年第 {tk.week} 周交接——这类艺人交给团队后，员工的分工与默认打法如下：</div>
                  {tk.assignments.length === 0 && <div className="tiny muted">交接时还没有把具体岗位写进单子，只记录了默认打法。</div>}
                  {tk.assignments.map((x) => (
                    <div key={`${x.role}_${x.staffName}`} className="tiny" style={{ marginBottom: 3, lineHeight: 1.55 }}>• <b>{x.roleLabel} {x.staffName}</b>：{x.duty}</div>
                  ))}
                  <div className="hr-dashed" />
                  <div className="tiny" style={{ lineHeight: 1.6 }}>
                    {tk.plan.map((p, i) => <div key={i}>· {p}</div>)}
                  </div>
                  {!tk.seen ? (
                    <div className="row wrap" style={{ gap: 6, marginTop: 8 }}>
                      <button className="btn small primary" onClick={() => reportResult(perform((d) => markTakeoverSeenAction(d, a.id)))}>✅ 已过目</button>
                      <span className="tiny muted">点过目后总览里的提醒消掉，这份安排可以随时回来这里看。</span>
                    </div>
                  ) : (
                    <div className="tiny muted" style={{ marginTop: 6 }}>已确认过这份安排。想改回自己亲自管：点上方「老板全管」或逐项收回负责板块即可（会撤回这份交接单）。</div>
                  )}
                </div>
              );
            })()}
            <div className="card flat" style={{ padding: 12 }}>
              <div className="card-title" style={{ fontSize: 14 }}>经纪人 / 厂牌</div>
              <div className="field">
                <label>负责经纪人（老板直管上限 {BOSS_AGENT_CAP} 组，当前 {bossManaged} 组）</label>
                <select className="input" value={a.agentId ?? ''} onChange={(e) => { const v = e.target.value || null; const r = perform((d) => assignAgent(d, a.id, v)); reportResult(r); }}>
                  <option value="">老板亲自直管</option>
                  {managers.map((m) => <option key={m.id} value={m.id}>{m.name} {Stars({ n: m.skill })}（{(m.assignedArtistIds?.length ?? 0)}/{m.capacity ?? 3}）</option>)}
                </select>
              </div>
              <div className="field" style={{ marginTop: 8 }}>
                <label>所属厂牌（匹配定位享作品质量 +4、发行 +6%）</label>
                <select className="input" value={imp?.id ?? ''} onChange={(e) => { const r = perform((d) => setArtistImprint(d, a.id, e.target.value)); reportResult(r); }}>
                  {s.imprints.map((i) => <option key={i.id} value={i.id}>{i.name}（{i.archetype}）{i.specialties.includes(a.genre) ? ' · 流派契合' : ''}</option>)}
                </select>
              </div>
            </div>
            <div className="card flat" style={{ padding: 12 }}>
              <div className="card-title" style={{ fontSize: 14 }}>偏好主题设置（最多 4 个）</div>
              <div className="row wrap" style={{ gap: 4 }}>
                {THEMES.map((t) => {
                  const on = a.prefs?.themes.includes(t.name);
                  return <button key={t.name} className={`opt-btn ${on ? 'sel' : ''}`} style={{ padding: '2px 7px', fontSize: 11.5 }} title={t.desc} onClick={() => {
                    const cur = a.prefs?.themes ?? [];
                    const next = on ? cur.filter((x) => x !== t.name) : (cur.length >= 4 ? cur : [...cur, t.name]);
                    perform((d) => setArtistThemePref(d, a.id, next));
                  }}>{t.name}</button>;
                })}
              </div>
              <div className="tiny muted" style={{ marginTop: 4 }}>制作企划时选择 TA 偏好的主题/流派会提升质量、口碑与快乐。</div>
            </div>
            <div className="row wrap" style={{ gap: 8 }}>
              <button className="btn primary" disabled={!!recBlock} onClick={startProject} title={recBlock ?? ''}>🎵 为 TA 开启新企划</button>
              <button className="btn" onClick={goTours}>🎫 筹办巡演</button>
            </div>
          </div>
        </div>
      )}

      {tab === 'train' && (() => {
        const curCourse = TRAINING_COURSES.find((c) => c.id === trainCourse) ?? TRAINING_COURSES[0];
        const weeklyCost = trainingWeeklyCost(curCourse, year);
        const totalCost = weeklyCost * trainWeeks;
        const keys = curCourse.stat === 'all' ? TRAINING_STAT_KEYS : [curCourse.stat];
        const allMaxed = keys.every((k) => (a.stats[k] ?? 50) >= 99);
        const disabledReason = a.rehab ? '艺人正在休养/治疗中，暂时无法训练' : a.training ? `正在上「${a.training.name}」，还剩 ${a.training.weeksLeft} 周` : allMaxed ? '目标属性已达到上限 99' : s.label.cash < weeklyCost ? '现金不足（至少需要支付一周费用）' : '';
        return (
          <div className="grid" style={{ gridTemplateColumns: '1fr 320px' }}>
            <div className="col">
              {a.training ? (
                <div className="notice blue">
                  <b>{a.training.icon} 正在参加「{a.training.name}」</b> · 目标 {TRAINING_STAT_LABEL[a.training.stat]} · 剩余 {a.training.weeksLeft} / {a.training.weeksTotal} 周 · 每周 {fmtMoney(a.training.weeklyCost)}
                  <div style={{ margin: '6px 0' }}><Bar value={((a.training.weeksTotal - a.training.weeksLeft) / a.training.weeksTotal) * 100} color="#2f6f68" /></div>
                  <div className="tiny muted">每周自动结算成长并扣费（计入制作预算），消耗体力 3、增加压力；完成时会在新闻中报告总提升。</div>
                </div>
              ) : (
                <div className="notice">🎓 <b>艺人训练</b>：为旗下艺人报班特训（按周付费、按周成长）。成长受潜力、当前水平（越高越难涨）、快乐度与压力影响；训练期间每周自动消耗少量体力并增加压力，建议配合休整 / 度假。每次可报 1–8 周。</div>
              )}
              <div className="grid g2" style={{ gap: 8 }}>
                {TRAINING_COURSES.map((c) => {
                  const sel = c.id === curCourse.id;
                  const cost = trainingWeeklyCost(c, year);
                  return (
                    <button key={c.id} className={`pick-card ${sel ? 'sel' : ''}`} style={{ textAlign: 'left', opacity: a.training && !sel ? 0.65 : 1 }} onClick={() => setTrainCourse(c.id)}>
                      <div className="pick-title">{c.icon} {c.name} <span className="chip gold" style={{ marginLeft: 'auto' }}>每周 {fmtMoney(cost)}</span></div>
                      <div className="pick-desc">{c.desc}</div>
                      <div className="tiny muted" style={{ marginTop: 4 }}>目标：{TRAINING_STAT_LABEL[c.stat]} · 每周基础成长 {c.gainBase.toFixed(2)} · 压力 +{c.stress} · 体力 −3{c.stat === 'all' ? ' · 四项均分' : ''}</div>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="col">
              <div className="card flat" style={{ padding: 12 }}>
                <div className="card-title" style={{ fontSize: 14 }}>当前四维</div>
                {TRAINING_STAT_KEYS.map((k) => <BarRow key={k} label={TRAINING_STAT_LABEL[k]} value={a.stats[k] ?? 50} text={String(Math.round(a.stats[k] ?? 50))} color={(a.stats[k] ?? 50) >= 78 ? '#2e7d5b' : (a.stats[k] ?? 50) >= 55 ? '#c08a2e' : '#9a8a78'} />)}
                <div className="tiny muted">潜力 {Math.round(a.growth)} · 快乐 {Math.round(a.happiness)} · 压力 {Math.round(a.stress)} · 体力 {Math.round(a.energy)}</div>
              </div>
              <div className="card flat" style={{ padding: 12 }}>
                <div className="card-title" style={{ fontSize: 14 }}>报名方案</div>
                <div className="small">已选：<b>{curCourse.icon} {curCourse.name}</b></div>
                <div className="row wrap" style={{ gap: 6, marginTop: 8 }}>
                  <span className="small muted">周数</span>
                  {[1, 2, 4, 6, 8].map((w) => <button key={w} className={`opt-btn ${trainWeeks === w ? 'sel' : ''}`} onClick={() => setTrainWeeks(w)}>{w} 周</button>)}
                </div>
                <div className="kv" style={{ marginTop: 8 }}>
                  <span className="k">每周费用</span><span className="v">{fmtMoney(weeklyCost)}</span>
                  <span className="k">总费用（{trainWeeks} 周）</span><span className="v">{fmtMoney(totalCost)}</span>
                  <span className="k">当前现金</span><span className="v">{fmtMoney(s.label.cash)}</span>
                </div>
                {disabledReason && <div className="tiny bad" style={{ marginTop: 6 }}>✗ {disabledReason}</div>}
                <button className="btn primary block" style={{ marginTop: 8 }} disabled={!!disabledReason} onClick={() => reportResult(perform((d) => startArtistTraining(d, a.id, curCourse.id, trainWeeks)))}>🎓 开始训练（{curCourse.name} · {trainWeeks} 周）</button>
                <div className="tiny muted" style={{ marginTop: 6 }}>费用从每周制作预算中列支；报名当周不扣费，从下一周起每周结算成长并扣费。</div>
              </div>
            </div>
          </div>
        );
      })()}

      {tab === 'contract' && (
        <div className="grid g2">
          <div className="card flat">
            <div className="card-title">📝 当前合约：{CONTRACT_LABEL[a.contract.type]}</div>
            <div className="notice small" style={{ marginBottom: 10 }}>{CONTRACT_DESC[a.contract.type]}</div>
            <div className="kv">
              <span className="k">签约周 / 到期</span><span className="v">{a.joinedYear} 年签 · 约至 {Math.floor(a.contract.endAbsWeek / 52)} 年前后（剩余 {Math.max(0, Math.round((a.contract.endAbsWeek - s.date.absWeek) / 52 * 10) / 10)} 年）</span>
              <span className="k">预付金</span><span className="v">{fmtMoney(a.contract.advance)}</span>
              <span className="k">{a.contract.type === 'indentured' ? '已回收（版税 + 全部收入交叉抵押）' : '已回收（从版税抵扣）'}</span><span className="v">{fmtMoney(a.contract.recouped)} / {fmtMoney(a.contract.advance)}</span>
              <span className="k">艺人录音版税</span><span className="v">{a.contract.type === 'distribution' ? `艺人分成 ${(a.contract.royalty * 100).toFixed(0)}%` : a.contract.type === 'management' ? '—' : `${(a.contract.royalty * 100).toFixed(1)}%`}</span>
              <span className="k">公司词曲版权分成</span><span className="v">{a.contract.publishingShare > 0 ? `${(a.contract.publishingShare * 100).toFixed(0)}%` : '不享有（归艺人）'}</span>
              <span className="k">公司商务/经纪分成</span><span className="v">{a.contract.bookingShare > 0 ? `${(a.contract.bookingShare * 100).toFixed(0)}%` : '仅经纪约/全约有效'}</span>
              <span className="k">母带归属</span><span className="v">{a.contract.type === 'distribution' ? '艺人保留母带（离队后可重录风险低）' : a.contract.type === 'indentured' ? '公司永久持有母带（离队后 7 年内不得重录）' : '公司持有母带'}</span>
              <span className="k">合约专辑承诺</span><span className="v">{commit.hasCommitment ? `已交付 ${commit.delivered} / 共 ${commit.required} 张原创录音室专辑 · 还欠 ${commit.left} 张` : '无专辑承诺（旧版合约，或经纪约/发行授权约）'}</span>
              <span className="k">累计为公司带来</span><span className="v">{fmtMoney(a.contract.totalEarned ?? 0)}</span>
            </div>
            {commit.overdue && (
              <div className="notice warn small" style={{ marginTop: 8 }}>⏳ <b>合约年限已到，但仍欠 {commit.left} 张专辑</b>（已交付 {commit.delivered}/{commit.required}）：按合约不能单方面解约，{a.name} 会留下继续履行。可续签新约（重置专辑承诺），或在下方「谈判豁免」由艺人/新东家补偿后解约。</div>
            )}
            {commit.exhausted && (
              <div className="notice blue small" style={{ marginTop: 8 }}>✅ <b>合约专辑承诺已交齐（{commit.delivered}/{commit.required} 张）</b>：剩余约 {Math.max(0, Math.round(commit.termLeftWeeks / 52 * 10) / 10)} 年期限只能安排巡演、现场演出、商务通告等非录音活动，<b>不能开启新的录音企划</b>（单曲/EP/专辑/混音均不可）。如需继续发片，可在下方「谈判追加 1 张专辑承诺」或续签新约。</div>
            )}
            {commit.hasCommitment && !commit.overdue && !commit.exhausted && (
              <div className="tiny muted" style={{ marginTop: 8 }}>合约期内还需交付 {commit.left} 张原创录音室专辑（≥8 首新歌的专辑 / 专辑合集计入；现场/混音专辑、精选集、再版/豪华/纪念版、巡演 DVD、单曲/EP 与以旧作新收旧单曲为主的拼盘不计入）。年限到了没交齐不能解约；交齐后剩余年限只能演出/商务，想继续发片需续签或谈判追加。</div>
            )}
            <div className="small muted" style={{ marginTop: 8 }}>词曲版权池 = 唱片收入 × {Math.round(PUB_RATE * 100)}%；其中公司分成比例归公司，其余计入成本支付给创作方。唱片约/全约的预付金会先从艺人版税中抵扣直至回收完成（recouped）。</div>
            {(a.contract.type === 'distribution' || a.contract.type === 'management') && <div className="notice blue" style={{ marginTop: 8 }}>{a.contract.type === 'management' ? '经纪约：不能为 TA 开启音乐企划，只能接商务通告、巡演与周边（巡演按分成抽佣）。' : '发行授权约：艺人对唱片收入分成 55–72%，但巡演由艺人自理，公司无巡演经营权。'}</div>}
            {a.contract.type === 'indentured' && <div className="notice warn" style={{ marginTop: 8 }}>📜 <b>卖身契（苛刻长约）</b>：公司永久持有母带与录音版权，享有唱片 + 词曲（最高 85%）+ 商务/巡演/周边/粉丝/代言全部收入分成；艺人版税仅 3–8%。预付金从艺人全部收入（版税与词曲/经纪/巡演/周边/代言/粉丝等艺人份额）<b>交叉回收</b>，回收后才向艺人支付版税。合约期内艺人快乐 / 忠诚每周缓慢下滑；提前解约/离队需支付 <b>2.6× 惩罚性赎买金</b>（专辑豁免 2.0×），离队后 <b>7 年内不得重录旧作</b>。</div>}
          </div>
          <div className="col">
            <div className="card flat">
              <div className="card-title">🔄 续约谈判</div>
              {renewalEval.acceptance >= 70 ? (
                <>
                  <div className="notice good small">对方愿意续约（接受度 {renewalEval.acceptance}%）：预付 {fmtMoney(renewal.advance)} · 版税 {(renewal.royalty * 100).toFixed(1)}% · 词曲 {(renewal.publishingShare * 100).toFixed(0)}% · 商务 {(renewal.bookingShare * 100).toFixed(0)}% · {renewal.years} 年{renewal.albums > 0 ? ` · 新合约专辑承诺 ${renewal.albums} 张` : ''}（{CONTRACT_LABEL[renewal.type]}）</div>
                  <div className="small muted" style={{ margin: '6px 0' }}>建议：让对方按当前身价续约。压价（haggle）若接受度不够会被拒绝，需多给些诚意。</div>
                  <div className="row wrap">
                    <button className="btn primary" onClick={() => reportResult(perform((d) => renewArtistAction(d, a.id, 'accept')))}>按条款续约</button>
                    <button className="btn" disabled={a.loyalty < 52} title={a.loyalty < 52 ? `忠诚不足（当前 ${Math.round(a.loyalty)} / 需要 ≥ 52）：强行压价会被拒绝并伤感情` : '尝试压价续约：忠诚 ≥ 52 时才会被接受；被拒绝会降低快乐与忠诚'} onClick={() => reportResult(perform((d) => renewArtistAction(d, a.id, 'haggle')))}>{a.loyalty < 52 ? `忠诚不足，无法压价（${Math.round(a.loyalty)}/52）` : '尝试压价续约'}</button>
                  </div>
                </>
              ) : (
                <div className="notice warn small">对方目前对现有条件不满意（接受度 {renewalEval.acceptance}%）：{renewalEval.advice.join('；')}。可以先用更好的合约条件（提升快乐/忠诚/口碑），待身价与关系改善后再谈，或在事件中接受续约报价。</div>
              )}
              <div className="tiny muted" style={{ marginTop: 6 }}>续约会在到期日基础上延长新年限，并重置专辑承诺（重新计算交付张数）。{commit.left > 0 ? `当前合约还欠 ${commit.left} 张专辑：期限到了也不能单方面解约，续约是解决路径之一。` : '合约到期且专辑已交齐后若未续约，艺人将离队成为自由身。'}</div>
            </div>
            {(commit.left > 0 || commit.exhausted) && (
              <div className="card flat">
                <div className="card-title">🤝 合约专辑谈判</div>
                {commit.exhausted && (
                  <>
                    <div className="small">专辑承诺已交齐但年限未到：可支付签约/激励金与艺人谈定<b>追加 1 张原创录音室专辑</b>，谈成后即可继续开启录音企划。</div>
                    <div className="row between" style={{ marginTop: 8 }}>
                      <span className="small">追加 1 张谈判费用：<b className="mono">{fmtMoney(extraAlbumNegotiationCost(s, a), false)}</b></span>
                      <button className="btn small primary" disabled={s.label.cash < extraAlbumNegotiationCost(s, a)} onClick={() => reportResult(perform((d) => negotiateExtraAlbumsAction(d, a.id)))}>谈判追加 1 张专辑承诺</button>
                    </div>
                  </>
                )}
                {commit.left > 0 && (
                  <>
                    <div className="small">合约还欠 <b>{commit.left}</b> 张原创录音室专辑（已交付 {commit.delivered}/{commit.required}）：不能单方面解约。可与艺人/新东家谈判<b>豁免剩余专辑义务</b>——对方补偿公司后立即解约。</div>
                    <div className="row between" style={{ marginTop: 8 }}>
                      <span className="small">豁免补偿金：<b className="mono">{fmtMoney(albumWaiverPrice(s, a), false)}</b></span>
                      <button className="btn small" onClick={() => { if (confirm(`确定与 ${a.name} 谈判豁免剩余 ${commit.left} 张专辑义务并解约吗？\n对方将补偿公司 ${fmtMoney(albumWaiverPrice(s, a), false)}，${a.name} 立即离队。`)) { const r = perform((d) => negotiateContractWaiverAction(d, a.id)); if (reportResult(r)) onClose(); } }}>谈判豁免 {commit.left} 张并解约</button>
                    </div>
                  </>
                )}
                <div className="tiny muted" style={{ marginTop: 6 }}>也可以直接在「续约谈判」中续签新约：新合约会重新约定专辑张数并清零交付进度。</div>
              </div>
            )}
            <div className="card flat">
              <div className="card-title">💔 赎买 / 解约</div>
              <div className="small">当艺人不开心、忠诚过低或另有公司挖角时，可能有人出资<b>赎买合约</b>（卖身契最贵 2.6×、全约 1.5×、唱片约 1.2×、经纪约 0.7×、发行授权约最低 0.45×）。你也可以主动放人；卖身契艺人的赎买价还包含惩罚性倍率。</div>
              {commit.left > 0 ? (
                <div className="notice warn small" style={{ marginTop: 8 }}>⛔ 合约仍欠 {commit.left} 张录音室专辑：不能主动赎买/单方面解约；请先履行、续签新约，或用上方「谈判豁免」由对方补偿后解约。艺人主动提出的赎买则会包含未完成专辑的补偿金。</div>
              ) : (
                <>
                  <div className="row between" style={{ marginTop: 8 }}>
                    <span className="small">当前赎买估值：<b className="mono">{fmtMoney(buyoutPrice, false)}</b></span>
                    {!confirmBuyout ? <button className="btn small" onClick={() => setConfirmBuyout(true)}>查看解约选项</button> : (
                      <div className="row" style={{ gap: 6 }}>
                        <button className="btn small" onClick={() => setConfirmBuyout(false)}>再想想</button>
                        <button className="btn small primary" onClick={() => { const r = perform((d) => buyoutArtistAction(d, a.id)); if (reportResult(r)) onClose(); }}>确认有偿解约（收入 {fmtMoney(buyoutPrice)}）</button>
                      </div>
                    )}
                  </div>
                </>
              )}
              <div className="tiny muted" style={{ marginTop: 6 }}>若创作型歌手带着“公司持有母带”离队，未来可能发起重录旧专辑（重录旧作式反击），分流旧作收入；卖身契离队后 7 年内受重录限制，不会发起重录。经纪约/发行授权约的赎买价最低。</div>
            </div>
          </div>
        </div>
      )}

      {tab === 'cond' && (
        <div className="grid" style={{ gridTemplateColumns: '1.05fr .95fr' }}>
          <div className="col">
            <div className="card flat">
              <div className="card-title">💊 当前身心状态</div>
              {a.rehab && <div className="notice warn small" style={{ marginBottom: 8 }}>🏥 正在{a.rehab.label}：剩余 {a.rehab.weeksLeft} / {a.rehab.totalWeeks} 周，每周费用 {fmtMoney(a.rehab.weeklyCost)}。治疗期间停工。</div>}
              {(a.conditions?.length ?? 0) === 0 && !a.rehab && <div className="notice good small">目前没有明显身心问题。高压、过劳、连续通告与丑闻都可能诱发负面状态，记得给艺人休假。</div>}
              {(a.conditions ?? []).map((c) => (
                <div key={c.id} className="list-row">
                  <span style={{ fontSize: 20 }}>{c.icon}</span>
                  <div className="grow">
                    <div className="row wrap" style={{ gap: 6 }}><b>{c.name}</b><span className={`chip ${c.tone === 'bad' ? 'red' : 'green'}`}>{c.severity === 3 ? '重度' : c.severity === 2 ? '中度' : '轻度'}{c.chronic ? ' · 慢性' : ''}{c.treated ? ' · 治疗中' : ''}</span><span className="chip">已持续 {c.weeks} 周</span></div>
                    <div className="tiny muted">{c.desc}</div>
                  </div>
                </div>
              ))}
              <div className="tiny muted" style={{ marginTop: 8 }}>状态每周演化：高压力 + 低快乐 + 特质会诱发新问题；慢性问题不治疗不会自行痊愈。正面状态包括灵感迸发、热恋中、重获新生、传奇地位。</div>
            </div>
            <div className="card flat">
              <div className="card-title">🏥 治疗与休养（治疗期间停工）</div>
              {TREATMENTS.map((t) => {
                const targetHas = (a.conditions ?? []).some((c) => t.target.includes(c.id));
                const upfront = Math.round(t.upfrontCostBase * scale);
                return (
                  <div key={t.id} className="list-row">
                    <span style={{ fontSize: 20 }}>{t.icon}</span>
                    <div className="grow">
                      <div className="row wrap" style={{ gap: 6 }}><b className="small">{t.name}</b><span className="chip">{t.weeks} 周</span><span className="chip gold">{fmtMoney(upfront)} + 每周 {fmtMoney(Math.round(t.weeklyCostBase * scale))}</span>{targetHas && <span className="chip green">对症</span>}</div>
                      <div className="tiny muted">{t.desc}</div>
                    </div>
                    <button className="btn small" disabled={!!a.rehab || s.label.cash < upfront} onClick={() => reportResult(perform((d) => startTreatmentAction(d, a.id, t.id)))}>安排</button>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="col">
            <div className="card flat">
              <div className="card-title">❤️ 状态总览</div>
              <div className="bar-row"><span className="lbl">体力</span><Bar value={a.energy} color={a.energy < 30 ? '#b23a2c' : '#2e7d5b'} /><span className="val">{Math.round(a.energy)}</span></div>
              <div className="bar-row"><span className="lbl">压力</span><Bar value={a.stress} color="#b23a2c" /><span className="val">{Math.round(a.stress)}</span></div>
              <div className="bar-row"><span className="lbl">快乐</span><Bar value={a.happiness} color="#c08a2e" /><span className="val">{Math.round(a.happiness)}</span></div>
              <div className="bar-row"><span className="lbl">灵感</span><Bar value={a.creativity} color="#5a3485" /><span className="val">{Math.round(a.creativity)}</span></div>
              <div className="bar-row"><span className="lbl">忠诚</span><Bar value={a.loyalty} color="#2b5587" /><span className="val">{Math.round(a.loyalty)}</span></div>
              <div className="hr-dashed" />
              <div className="tiny muted">压力长期 &gt; 70 或体力 &lt; 25 时，团队会持续累积健康风险；安排“休整 / 度假”让艺人回血，必要时使用左侧疗程。治疗会暂停录音与通告。</div>
            </div>
            <div className="card flat">
              <div className="card-title">📈 预计状态变化（职业规划）</div>
              {career.advice.map((x, i) => <div key={i} className="small" style={{ padding: '3px 0' }}><span style={{ marginRight: 4 }}>{x.icon}</span><span style={{ color: x.level === 'warn' ? 'var(--bad)' : x.level === 'good' ? 'var(--good)' : undefined }}>{x.text}</span></div>)}
              <div className="tiny muted" style={{ marginTop: 6 }}>下一步：{career.nextStep}</div>
            </div>
          </div>
        </div>
      )}

      {tab === 'look' && (
        <div>
          <div className="row wrap" style={{ marginBottom: 10 }}>
            <span className="small muted">选择要定制造型的成员：</span>
            {a.members.map((m) => {
              const cur = lookDraft?.memberId === m.id ? lookDraft.look : m.look;
              return <button key={m.id} className={`opt-btn ${(lookDraft?.memberId ?? a.members[0]?.id) === m.id ? 'sel' : ''}`} onClick={() => setLookDraft({ memberId: m.id, look: cur })}>{m.name}（{m.role}）</button>;
            })}
            {a.members.length === 0 && <span className="tiny muted">该艺人没有成员数据（旧存档），直接编辑主形象即可。</span>}
          </div>
          {(() => {
            const mid = lookDraft?.memberId ?? a.members[0]?.id ?? '';
            const curLook = lookDraft?.look ?? (a.members.find((m) => m.id === mid)?.look ?? a.look ?? DEFAULT_LOOK);
            return (
              <>
                <AvatarEditor look={curLook} onChange={(l) => setLookDraft({ memberId: mid, look: l })} size={170} />
                <div className="row" style={{ marginTop: 12, justifyContent: 'flex-end' }}>
                  <button className="btn ghost" onClick={() => setLookDraft(null)}>还原</button>
                  <button className="btn primary" disabled={!lookDraft} onClick={() => { perform((d) => updateArtistLook(d, a.id, lookDraft!.look, lookDraft!.memberId || undefined)); setLookDraft(null); toast('造型已更新！', 'good'); }}>应用新造型</button>
                </div>
              </>
            );
          })()}
          {a.kind === 'band' && a.members.length > 0 && (
            <div className="card flat" style={{ marginTop: 12 }}>
              <div className="card-title" style={{ fontSize: 14 }}>乐队成员一览</div>
              <div className="grid g4" style={{ gap: 8 }}>
                {a.members.map((m) => (
                  <div key={m.id} className="row" style={{ gap: 8, background: 'var(--card-2)', borderRadius: 10, padding: 8 }}>
                    <Avatar look={m.look} size={42} />
                    <div style={{ minWidth: 0 }}>
                      <div className="b small" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.name} <span className="muted tiny">{m.role}</span></div>
                      <div className="tiny muted">唱{Math.round(m.stats.vocal)} 创{Math.round(m.stats.writing)} 演{Math.round(m.stats.instrument)} 舞{Math.round(m.stats.stage)} 魅{Math.round(m.stats.charm)}</div>
                      <div className="tiny muted">忠诚 {Math.round(m.loyalty)} · 快乐 {Math.round(m.happiness)} · 压力 {Math.round(m.stress)}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'reinvent' && (
        <div className="col">
          {a.reinvention ? (
            <div className="notice blue">
              🔄 <b>转型企划进行中：</b>{REINVENTION_ARCHETYPES.find((x) => x.id === a.reinvention!.archetype || x.name === a.reinvention!.archetype)?.name ?? a.reinvention.archetype} → 目标流派 {GENRE_MAP[a.reinvention.targetGenre]?.name}
              <div className="small" style={{ marginTop: 4 }}>阶段：{a.reinvention.phase === 'preparing' ? `筹备中（剩余 ${a.reinvention.weeksLeft} 周）` : a.reinvention.phase === 'awaiting_release' ? '等待转型后的第一张作品发行' : a.reinvention.phase === 'success' ? '转型成功！' : '转型阵痛'}</div>
              <div className="tiny muted" style={{ marginTop: 4 }}>筹备完成后主攻流派切换、新流派亲和度升至 90 左右、旧流派转为副修；转型后的第一张作品打进 Top 20 判定转型成功（死忠与路人盘大涨），否则陷入阵痛。转型初期老粉观望会流失一部分。</div>
            </div>
          ) : (
            <div className="notice">每位艺人可进行一次彻底转型：花数周筹备 + 费用，把主攻流派切换为全新风格，打开新的听众市场。转型有风险，请先确保作品质量与粉丝盘撑得住。</div>
          )}
          <div className="grid g3">
            {REINVENTION_ARCHETYPES.filter((x) => x.targetGenre !== a.genre).map((x) => {
              const cost = Math.round((x.costBase + a.fame * 120) * scale / 500) * 500; // 与引擎一致：含知名度附加费（名气越高越贵）
              const cur = a.reinvention?.archetype === x.id || a.reinvention?.archetype === x.name;
              return (
                <div key={x.id} className={`pick-card ${cur ? 'sel' : ''} ${a.reinvention ? 'disabled' : ''}`} style={{ cursor: a.reinvention ? 'not-allowed' : 'pointer' }}>
                  <div className="pick-title">{x.emoji} {x.name}</div>
                  <div className="row wrap" style={{ gap: 4, margin: '4px 0' }}><span className="chip red">→ {GENRE_MAP[x.targetGenre]?.name}</span><span className="chip">{x.weeks} 周筹备</span><span className="chip gold">{fmtMoney(cost)}</span></div>
                  <div className="pick-desc">{x.desc}</div>
                  <div className="tiny muted" style={{ marginTop: 4 }}>{x.fanRisk}</div>
                  <div className="tiny muted" style={{ marginTop: 4 }}>{x.reference}</div>
                  <button className="btn small primary block" style={{ marginTop: 8 }} disabled={!!a.reinvention || s.label.cash < cost} onClick={(e) => { e.stopPropagation(); reportResult(perform((d) => startReinventionAction(d, a.id, x.id))); }}>{cur ? '进行中' : a.reinvention ? '已有进行中的转型' : '启动这个转型企划'}</button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'career' && (
        <div className="grid g2">
          <div className="card flat">
            <div className="card-title">🧭 职业规划预测（未来 12 周）</div>
            <div className="row wrap" style={{ gap: 6, marginBottom: 10 }}>
              <span className="chip">当前地位：{statusBadgeText(a)}</span>
              <span className="chip">粉丝：{fmtFans(a.fans)}</span>
              <span className="chip">死忠：{fmtFans(a.diehardFans)}</span>
              <span className={`chip ${career.riskLevel === 'high' ? 'red' : career.riskLevel === 'mid' ? 'gold' : 'green'}`}>风险等级：{career.riskLevel === 'high' ? '高' : career.riskLevel === 'mid' ? '中' : '低'}</span>
            </div>
            <div className="notice">下一步建议：<b>{career.nextStep}</b></div>
            <div style={{ marginTop: 10 }}>
              {career.advice.map((x, i) => <div key={i} className="list-row"><span>{x.icon}</span><span className={`grow small ${x.level === 'warn' ? 'bad' : x.level === 'good' ? 'good' : ''}`}>{x.text}</span></div>)}
            </div>
          </div>
          <div className="card flat">
            <div className="card-title">📈 12 周状态与粉丝走势预测</div>
            <table className="plain">
              <thead><tr><th>周</th><th className="right">压力</th><th className="right">体力</th><th className="right">快乐</th><th className="right">预计粉丝</th></tr></thead>
              <tbody>
                {career.projected.map((p, idx) => ({ p, w: idx + 1 })).filter(({ w }) => w % 2 === 0 || w === career.projected.length).map(({ p, w }) => <tr key={w}><td>+{w} 周</td><td className="right mono">{Math.round(p.stress)}</td><td className="right mono">{Math.round(p.energy)}</td><td className="right mono">{Math.round(p.happiness)}</td><td className="right mono">{fmtFans(p.fansNext12)}</td></tr>)}
              </tbody>
            </table>
            <div className="tiny muted" style={{ marginTop: 6 }}>预测基于当前方针、状态、托管设置与在宣作品，仅作规划参考。</div>
          </div>
        </div>
      )}

      {tab === 'overseas' && (
        <div className="grid" style={{ gridTemplateColumns: '1.1fr .9fr' }}>
          <div className="card flat">
            <div className="card-title">🌍 各地区欢迎度、粉丝盘与市场口味</div>
            <table className="plain">
              <thead><tr><th>地区</th><th>欢迎度</th><th>当地粉丝（估）</th><th>市场大盘</th><th>当地流派契合</th><th>当地合作</th></tr></thead>
              <tbody>
                {REGIONS.map((r) => {
                  const pop = regionPopOf(a, r.id);
                  const fans = regionFansOf(a, r.id, year);
                  const taste = regionTaste(r.id, a.genre, year);
                  const op = s.regionOps?.[r.id];
                  return (
                    <tr key={r.id}>
                      <td>{r.flag} <b>{r.name}</b><div className="tiny muted">{r.priceFactor > 1 ? '实体定价偏高' : r.priceFactor < 0.75 ? '单价偏低' : '单价中等'}</div></td>
                      <td style={{ minWidth: 90 }}><Bar value={pop} color={pop >= 70 ? '#2e7d5b' : pop >= 40 ? '#c08a2e' : '#9a8a78'} /><span className="tiny mono">{Math.round(pop)}</span></td>
                      <td className="mono small">{fmtFans(fans)}</td>
                      <td className="mono small">美国的 {Math.round(regionScale(r.id, year) * 100)}%</td>
                      <td><span className={`chip ${taste >= 1.15 ? 'green' : taste < 0.8 ? 'red' : ''}`}>{GENRE_MAP[a.genre]?.name} · {taste >= 1.15 ? '很对路' : taste < 0.8 ? '偏小众' : '一般'}</span></td>
                      <td className="small">{op ? <span className="chip green">{op.mode === 'branch' ? '分公司' : '合作'} · {op.name}</span> : <span className="muted tiny">未合作</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <div className="tiny muted" style={{ marginTop: 6 }}>各地区市场大盘、单价、流媒体分成与曲风口味各不相同（见「全球市场」页）。当地粉丝盘由市场规模 × 口味 × 欢迎度推算；当地合作销量 +40%（合作方抽 25%），分公司销量 +75% 且收入全归公司。</div>
          </div>
          <div className="col">
            <div className="card flat">
              <div className="card-title">🎌 日本专属：卖气</div>
              <div className="row" style={{ gap: 8 }}><Bar value={baiqi} color={bqLab.color} /><span className="mono b">{Math.round(baiqi)}</span><span className="chip" style={{ background: bqLab.bg, color: bqLab.color }}>{bqLab.label}</span></div>
              <div className="small muted" style={{ marginTop: 6 }}>{bqLab.desc}</div>
              <div className="tiny muted" style={{ marginTop: 6 }}>日本新作首两周销量加成 +{Math.round(baiqi * 0.55)}%；日本精选集销量加成 +{Math.round(baiqi * 1.35)}%；<b>发行精选集会伤卖气</b>。日本 O 榜名次、日本巡演、地区营销、当地合作与营销活动可提升卖气。</div>
            </div>
            <div className="card flat">
              <div className="card-title">🏆 地区榜单最佳成绩</div>
              {REGION_CHART_DEFS.flatMap((d) => (['single', 'album'] as const).map((k) => {
                const best = artistRegionChartBest(s, a.id, d.regionId, k);
                return (
                  <div key={d.regionId + k} className="list-row">
                    <span>{d.flag}</span>
                    <div className="grow small"><b>{k === 'single' ? d.singleName : d.albumName}</b>
                      <div className="tiny muted">{best ? `《${best.title}》最高 #${best.peak} · 在榜 ${best.weeks} 周 · ${best.year} 年` : '暂无上榜记录（仅保留最近两年周榜）'}</div>
                    </div>
                    {best && <span className="chip gold">#{best.peak}</span>}
                  </div>
                );
              }))}
            </div>
            <div className="card flat">
              <div className="card-title">💡 海外拓展建议</div>
              {REGIONS.slice().sort((x, y) => regionTaste(y.id, a.genre, year) - regionTaste(x.id, a.genre, year)).slice(0, 3).map((r) => (
                <div key={r.id} className="small" style={{ padding: '3px 0' }}>{r.flag} <b>{r.name}</b>：{GENRE_MAP[a.genre]?.name}听众{regionTaste(r.id, a.genre, year) >= 1.1 ? '很对路' : regionTaste(r.id, a.genre, year) >= 0.9 ? '接受度中等' : '偏小众'}，欢迎度 {Math.round(regionPopOf(a, r.id))}。{regionTaste(r.id, a.genre, year) >= 1.1 ? '非常对路，值得优先发片/巡演/谈合作。' : regionTaste(r.id, a.genre, year) >= 0.9 ? '可以稳步试水。' : '口味一般，需要靠营销或精选慢慢培育。'}</div>
              ))}
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}

/* r100：离队艺人实时档案 + 回签（每周更新状态与关系） */
function AlumniArchiveModal({ s, a, onClose }: { s: NonNullable<ReturnType<typeof useStore.getState>['state']>; a: Artist; onClose: () => void }) {
  const openModal = useStore((st) => st.openModal);
  const perform = useStore((st) => st.perform);
  const toast = useStore((st) => st.toast);
  const owns = !!a.mastersWithCompany;
  const rels = s.releases.filter((r) => r.artistId === a.id).sort((x, y) => y.releaseAbsWeek - x.releaseAbsWeek);
  const launched = rels.filter((r) => r.launched);
  const totalRev = rels.reduce((t, r) => t + (r.totalRevenue ?? 0), 0);
  const totalUnits = rels.reduce((t, r) => t + (r.totalUnits ?? 0), 0);
  const leftYear = a.leftAbsWeek != null ? s.startYear + Math.floor(a.leftAbsWeek / 52) : null;
  const lv = alumniLifeView(s, a);
  const chk = alumniResignCheck(s, a);
  const toneClass = lv.tone === 'good' ? 'green' : lv.tone === 'bad' ? 'red' : lv.tone === 'gold' ? 'gold' : lv.tone === 'info' ? 'blue' : '';
  const doResign = () => {
    if (!chk.can) return;
    if (!window.confirm(`回签 ${a.name}？\n\n合同：${chk.years} 年${CONTRACT_LABEL[chk.offer.type]} · 预付金 ${fmtMoney(chk.advance, false)} · 版税 ${(chk.royalty * 100).toFixed(1)}%${chk.albums > 0 ? ` · 专辑承诺 ${chk.albums} 张` : ''}\n\n回签后恢复为旗下艺人。`)) return;
    const r: any = perform((d) => resignAlumniAction(d, a.id));
    if (r?.ok) { toast(r.message ?? '回签成功', 'good'); onClose(); } else toast(r?.error ?? '回签失败', 'bad');
  };
  return (
    <Modal title={<span className="row" style={{ gap: 8 }}><Avatar look={a.look} size={40} /><span>{a.name}</span><span className={`chip ${toneClass}`}>{lv.icon} {lv.label}</span></span>}
      sub={`${a.kind === 'band' ? `乐队 ${a.members.length} 人` : '单人歌手'} · ${GENRE_MAP[a.genre]?.name} · 原合约 ${CONTRACT_LABEL[a.contract.type]}${leftYear ? ` · ${leftYear} 年离队` : ''} · 实时状态每周更新`}
      icon="" size="wide" onClose={onClose}
      footer={<><div className="grow small muted">{owns ? '全约 / 唱片约 / 卖身契期间发行的作品母带与录音版权仍归公司所有（离队 2 年内仍可打单，超 2 年进入目录期）。' : '按经纪约 / 发行授权约，母带与录音版权归艺人所有。'}</div>{owns && <button className="btn" onClick={() => { onClose(); openModal({ type: 'compilation', kind: 'greatest', artistId: a.id }); }}>📀 发行精选集</button>}<button className="btn primary" disabled={!chk.can} title={chk.can ? '' : chk.reasons.join('；')} onClick={doResign}>🤝 回签（{fmtMoney(chk.advance, false)}）</button><button className="btn ghost" onClick={onClose}>关闭</button></>}>
      <div className="col">
        <div className="notice small">
          <div className="row wrap" style={{ gap: 6, alignItems: 'center' }}>
            <b>{lv.icon} 当前状态：{lv.label}</b>
            <StatusBadge artist={a} small />
            <span className="chip">已离队 {lv.weeksSinceLeft} 周</span>
            <span className="chip">上次更新：{s.date.year} 年第 {s.date.week} 周</span>
            {lv.hot && <span className="chip gold">🔥 爆红/翻红期 · 还剩 {lv.hotWeeksLeft} 周</span>}
            {lv.activity === 'signed_rival' && <span className="chip red">合约还剩 {lv.rivalWeeksLeft} 周</span>}
          </div>
          <div style={{ marginTop: 4 }}>{lv.desc}</div>
          {lv.lastEventNote && (
            <div className="small" style={{ marginTop: 4, color: lv.lastEvent === 'breakout' ? '#8a5a00' : '#8a3b2a' }}>
              {lv.lastEvent === 'breakout' ? '📈 最近爆红/翻红：' : '📉 最近过气/低谷：'}{lv.lastEventNote}
              {lv.lastEventWeeksAgo != null ? `（${lv.lastEventWeeksAgo === 0 ? '本周' : `${lv.lastEventWeeksAgo} 周前`}）` : ''}
            </div>
          )}
          <div className="tiny muted" style={{ marginTop: 4 }}>离开后身价与乐坛地位仍会起伏：可能因独立发歌、对手力捧或旧作翻红而爆红，也可能长期没有热作而过气；回签报价按当前实时身价/粉丝/地位/关系评估。</div>
        </div>
        <div className={`notice ${chk.can ? 'good' : ''}`}>
          <div className="row wrap" style={{ gap: 6, alignItems: 'center' }}>
            <b>{chk.can ? '✅ 现在可以回签' : '⛔ 当前不可回签'}</b>
            <span className="chip">预计预付金 {fmtMoney(chk.advance, false)}</span>
            <span className="chip">{chk.years} 年{CONTRACT_LABEL[chk.offer.type]}</span>
            <span className="chip">艺人版税 {(chk.royalty * 100).toFixed(1)}%</span>
            {chk.albums > 0 && <span className="chip">专辑承诺 {chk.albums} 张</span>}
            {chk.advance > 0 && <span className="chip">当前现金 {fmtMoney(s.label.cash, false)}</span>}
          </div>
          {chk.reasons.length > 0 && <div className="small" style={{ marginTop: 5 }}>原因：{chk.reasons.join('；')}</div>}
          {chk.can && <div className="tiny muted" style={{ marginTop: 4 }}>回签会立即支付预付金，恢复为旗下艺人并沿用原合约类型与新的年限/专辑承诺；对手厂牌可能在之后继续挖角，尽早决定。</div>}
        </div>
        <div className={`notice ${owns ? 'good' : ''}`}>
          {owns
            ? <>🎼 <b>版权归属：母带与录音版权仍归公司所有。</b>已发行作品继续为公司产生销售收入，公司也可以继续制作精选集 / Remaster / 纪念版 / 混音专辑 / 影像作品，或在「公司与财务 → 曲库交易」中出售这部分曲库。如果 TA 是创作型歌手，未来可能重录旧作（不影响公司持有的原版母带）。</>
            : <>⚠️ <b>版权归属：母带与录音版权归艺人所有。</b>本次合约（{CONTRACT_LABEL[a.contract.type]}）期间由艺人保留母带，公司只享有当时的发行 / 经纪权益；离队后不能再基于这些录音制作新的精选集 / 混音专辑 / 影像作品。</>}
        </div>
        <div className="grid g4" style={{ gap: 8 }}>
          <div className="kpi"><div className="k">已发行 / 全部作品</div><div className="v">{launched.length} / {rels.length}</div><div className="s">单曲与专辑</div></div>
          <div className="kpi"><div className="k">历年累计收入</div><div className="v">{fmtMoney(totalRev)}</div><div className="s">这些作品为公司带来的唱片收入</div></div>
          <div className="kpi"><div className="k">累计销量</div><div className="v">{fmtNum(totalUnits)}</div><div className="s">含海外与流媒体折算</div></div>
          <div className="kpi"><div className="k">当前知名度 / 粉丝</div><div className="v">{Math.round(a.fame)} · {fmtFans(a.fans)}</div><div className="s">实时更新（非离队时快照）</div></div>
        </div>
        <div className="grid g4" style={{ gap: 8 }}>
          <div className="kpi"><div className="k">死忠粉</div><div className="v">{fmtFans(a.diehardFans)}</div><div className="s">每周随近况变化</div></div>
          <div className="kpi"><div className="k">快乐 / 忠诚</div><div className="v">{Math.round(a.happiness)} / {Math.round(a.loyalty)}</div><div className="s">低于 {18}/{14} 暂不愿回签（会缓慢修复）</div></div>
          <div className="kpi"><div className="k">公众 / 粉圈口碑</div><div className="v">{Math.round(a.publicRep)} / {Math.round(a.fandomRep)}</div><div className="s">离队后保持</div></div>
          <div className="kpi"><div className="k">当前乐坛地位</div><div className="v">{lv.statusIcon} {lv.statusLabel}</div><div className="s">按离队后实时状态重算（非离队快照）</div></div>
        </div>
        <div>
          <div className="section-label" style={{ marginTop: 0 }}>历年作品（{rels.length}）</div>
          {rels.length === 0 && <div className="empty">TA 在公司期间没有发行过作品。</div>}
          <div className="col" style={{ gap: 6 }}>
            {rels.slice(0, 24).map((r) => {
              const peak = r.kind === 'single' ? r.peakSingle : r.peakAlbum;
              return (
                <div key={r.id} className="list-row" style={{ padding: '6px 0' }}>
                  <CoverArt cover={r.cover} title={r.title} artist={a.name} size={38} />
                  <div className="grow">
                    <div className="small"><b>{r.title}</b> <span className="chip">{r.kind === 'single' ? '单曲' : r.editionType ? (r.editionLabel ?? '特别版本') : r.compilation ? '精选/合集' : r.category === 'remix' ? '混音专辑' : r.category === 'live' ? '现场专辑' : r.category === 'dvd' ? '影像作品' : '专辑'}</span> {r.soldCatalog && <span className="chip dark">曲库已售</span>}</div>
                    <div className="tiny muted">{r.releaseYear} 年 · {r.launched ? (peak ? `最高 #${peak}` : '未上榜') : '未上线'} · 累计销量 {fmtNum(r.totalUnits)} · 收入 {fmtMoney(r.totalRevenue)}</div>
                  </div>
                  <button className="btn tiny" onClick={() => { onClose(); openModal({ type: 'releaseDetail', releaseId: r.id }); }}>📂 发行档案</button>
                </div>
              );
            })}
            {rels.length > 24 && <div className="tiny muted">仅显示最近 24 张作品，完整列表见「发行与打单」筛选该艺人。</div>}
          </div>
        </div>
      </div>
    </Modal>
  );
}

function statusBadgeText(a: Artist): string {
  return statusOf(a).label;
}
