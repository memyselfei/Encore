/* 艺人专属 Era 工作台：Era 关注度 / 新鲜度 / 粉丝增减飞轮，录制+宣传双轨，单曲返工，地区营销，巡演与历史 */
import React, { useState } from 'react';
import { useStore, reportResult } from '../../store';
import { computeEraState } from '../../game/era';
import { GENRE_MAP } from '../../game/genres';
import { projectQualitySummary, pickLeadTrack, projectCancelInfo, ALBUM_MIN_TRACKS, isTrackSingled } from '../../game/projects';
import {
  masterProjectAction, putSingleOnSaleAction, suspendSingleSaleAction, setSingleLimitedAction, reworkSingleAction,
  applyRegionMarketingAction, regionCollabAction, cancelProjectAction,
} from '../../game/actions';
import { REGIONS, REGION_MARKETING_LEVELS, regionMarketingCost, regionCollabCost, regionPopOf, regionTaste, regionFansOf, regionScale, BRANCH_DEF, PARTNER_DEF } from '../../game/global';
import { dollarScale } from '../../game/eras';
import { radioRepOf } from '../../game/artists';
import { Avatar, StatusBadge, Bar, CoverArt, Sparkline, Stars, fmtMoney, fmtNum, fmtFans, fmtStreams } from '../components';
import { CONTRACT_LABEL, POLICY_LABEL, ASSIGN_LABEL } from '../labels';
import { PersonaAppearanceCard } from '../PersonaPanel';
import { ArtistTrendCard } from '../TrendChart';

const REWORK_COSTS: Record<string, number> = { remix: 6000, feat: 11000, mv: 15000, full: 20000 };
const REWORK_NAMES: Record<string, string> = { remix: '💿 Maxi Remix 冲榜盘', feat: '🤝 Feat. 重录', mv: '🎬 重拍 MV', full: '🔁 全面返工' };

export function ArtistEraPage() {
  const store = useStore();
  const { state, activeArtistId, openArtistEra, openWork, openModal, perform, setPage } = store;
  const [selRelId, setSelRelId] = useState<string | null>(null);
  if (!state) return null;
  const s = state;
  const artist = s.artists.find((a) => a.id === activeArtistId) ?? null;
  if (!artist) {
    return (
      <div>
        <div className="page-head"><div><h2>🎤 艺人 Era 工作台</h2><div className="sub">请选择一位旗下艺人</div></div></div>
        <div className="empty">尚未选择艺人或该艺人已离队。<button className="btn primary" style={{ marginLeft: 10 }} onClick={() => setPage('roster')}>前往旗下艺人列表</button></div>
      </div>
    );
  }
  const era = computeEraState(s, artist);
  const year = s.date.year;
  const scale = dollarScale(year);
  const focusRel = (selRelId ? s.releases.find((r) => r.id === selRelId && r.artistId === artist.id) : undefined) ?? era.focusRelease;
  const imp = s.imprints.find((i) => i.id === artist.imprintId) ?? s.imprints[0];
  const agent = artist.agentId ? s.staff.find((x) => x.id === artist.agentId) : null;
  const tour = artist.tourId ? s.tours.find((t) => t.id === artist.tourId) : undefined;
  const dieShare = era.fans > 0 ? (era.diehard / era.fans) * 100 : 0;
  const conds = artist.conditions ?? [];
  const cycleColor = era.cycleTone === 'good' ? 'var(--good)' : era.cycleTone === 'warn' ? '#9a6a14' : era.cycleTone === 'bad' ? 'var(--bad)' : 'var(--info)';
  const cycleBg = era.cycleTone === 'good' ? '#d7ebe0' : era.cycleTone === 'warn' ? '#f5e3b8' : era.cycleTone === 'bad' ? '#f6d5cd' : '#d9e6f4';
  const doAct = (fn: (d: any) => any, fallback?: string) => reportResult(perform(fn), fallback);
  const focusAge = focusRel ? s.date.absWeek - focusRel.releaseAbsWeek : 0;
  const canRework = !!focusRel && focusRel.kind === 'single' && focusRel.launched && !focusRel.soldCatalog && focusAge <= 20 && (focusRel.versions?.length ?? 0) < 3;

  return (
    <div>
      <div className="page-head">
        <button className="btn small ghost sw-hide-in-window" onClick={() => setPage('roster')}>← 旗下艺人</button>
        <div>
          <h2>🎤 {artist.name} · Era 工作台</h2>
          <div className="sub">当前：{era.title} · {era.stageLabel} · 关注度 {era.attention} / 新鲜度 {Math.round(era.freshness)}</div>
        </div>
        <div className="grow" />
        <select className="input small" style={{ padding: '5px 8px', width: 170 }} value={artist.id} onChange={(e) => openArtistEra(e.target.value)}>
          {s.artists.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
        <button className="btn small primary" onClick={() => openModal({ type: 'newProject', artistId: artist.id })}>＋ 开启新企划</button>
      </div>

      {/* 艺人头部 */}
      <div className="card" style={{ marginBottom: 14 }}>
        <div className="row top wrap" style={{ gap: 14 }}>
          <Avatar look={artist.look} size={84} />
          <div className="grow" style={{ minWidth: 260 }}>
            <div className="row wrap" style={{ gap: 6 }}>
              <span className="artist-name" style={{ fontSize: 22 }}>{artist.name}</span>
              <StatusBadge artist={artist} />
              <span className="chip red">{CONTRACT_LABEL[artist.contract.type]}</span>
              <span className="chip">{imp?.name ?? '主厂牌'}</span>
              <span className="chip">{artist.kind === 'band' ? `乐队 ${artist.members.length} 人` : '单人歌手'} · {GENRE_MAP[artist.genre]?.name} · {artist.age} 岁</span>
              {artist.radioBanWeeks ? <span className="chip red">📵 电台封杀 {artist.radioBanWeeks} 周</span> : null}
              {artist.reinvention && <span className="chip purple">🔄 转型中</span>}
            </div>
            <div className="row wrap" style={{ gap: 6, marginTop: 8 }}>
              <span className="chip" title="r91：知名度 / 人气像作品热度一样会退热——空窗期向基本盘回落；发片、打单、巡演、通告、代言维持人气，在录企划与定档待发不算空窗">知名度 {Math.round(artist.fame)}</span>
              <span className="chip">总粉 {fmtFans(era.fans)}</span>
              <span className="chip red">死忠 {fmtFans(era.diehard)}（{dieShare.toFixed(0)}%）</span>
              <span className="chip">公众口碑 {Math.round(artist.publicRep)}</span>
              <span className="chip">粉圈口碑 {Math.round(artist.fandomRep)}</span>
              <span className="chip blue">电台口碑 {Math.round(radioRepOf(artist))}</span>
              <span className="chip">话题度 {Math.round(artist.buzz)}</span>
              <span className="chip">疲劳 {Math.round(artist.fatigue ?? 0)}</span>
              <span className="chip">😀 {Math.round(artist.happiness)} · ⚡ {Math.round(artist.energy)} · 😰 {Math.round(artist.stress)}</span>
              <span className="chip">方针 {POLICY_LABEL[artist.policy]}{artist.policy === 'manual' ? ` · ${ASSIGN_LABEL[artist.assignment]}` : ''}</span>
              {agent && <span className="chip">经纪人 {agent.name} <Stars n={agent.skill} size={10} /></span>}
            </div>
            <div className="tiny muted" style={{ marginTop: 6 }}>🔥 r91：知名度 / 人气会像作品热度一样退热——空窗期向「基本盘」回落；发片、打单（同企划单曲还会为专辑补热维持热度）、巡演、通告与代言可维持 / 抬升人气；在录企划与定档待发不算空窗。</div>
            {(artist.conditions?.length ?? 0) > 0 && <div className="row wrap" style={{ gap: 4, marginTop: 6 }}>{conds.map((c) => <span key={c.id} className="tag" title={c.desc}>{c.icon}{c.name}</span>)}</div>}
          </div>
          <div className="col" style={{ gap: 6, minWidth: 180 }}>
            <button className="btn small" onClick={() => openModal({ type: 'artist', artistId: artist.id, tab: 'overview' })}>📋 完整档案（合约/状态/形象/转型/规划）</button>
            <div className="row wrap" style={{ gap: 4 }}>
              {([['contract', '合约'], ['cond', '状态'], ['look', '形象'], ['reinvent', '转型'], ['overseas', '海外'], ['career', '规划']] as const).map(([t, label]) => (
                <button key={t} className="btn tiny ghost" onClick={() => openModal({ type: 'artist', artistId: artist.id, tab: t })}>{label}</button>
              ))}
            </div>
          </div>
        </div>
        <div className="divider" />
        <div className="row wrap" style={{ gap: 8 }}>
          <span className="chip" style={{ background: cycleBg, color: cycleColor }}>循环状态：{era.cycleLabel}</span>
          <span className="small" style={{ color: cycleColor, flex: 1, minWidth: 320 }}>{era.cycleDesc}</span>
          <span className="chip">阶段：{era.stageLabel}</span>
        </div>
        <div className="tiny muted" style={{ marginTop: 4 }}>{era.stageDesc}</div>
      </div>

      <ArtistTrendCard artist={artist} />

      <PersonaAppearanceCard artist={artist} />

      {/* 飞轮三表 */}
      <div className="grid g3" style={{ marginBottom: 14 }}>
        <div className="card">
          <div className="card-title">🔥 Era 关注度 <span className="more">{era.title}</span></div>
          <div className="row" style={{ gap: 10, alignItems: 'flex-end' }}>
            <span style={{ fontFamily: 'var(--font-d)', fontSize: 38, fontWeight: 800, lineHeight: 1 }}>{era.attention}</span>
            <span className="small muted" style={{ paddingBottom: 4 }}>/ 100</span>
            <span className={`chip ${era.attentionTrend > 0 ? 'green' : era.attentionTrend < 0 ? 'red' : ''}`}>{era.attentionTrend > 0 ? `▲ +${era.attentionTrend}` : era.attentionTrend < 0 ? `▼ ${era.attentionTrend}` : '— 平稳'}</span>
            <span className="tiny muted" style={{ marginLeft: 'auto', paddingBottom: 4 }}>{era.hasEra ? '在宣 Era' : '无在宣 Era'}</span>
          </div>
          <div style={{ marginTop: 8 }}><Bar value={era.attention} color={era.attention >= 60 ? '#2e7d5b' : era.attention >= 38 ? '#c08a2e' : '#b23a2c'} /></div>
          <div style={{ marginTop: 10 }}>
            {era.attentionParts.map((p) => <div key={p.label} className="row between tiny" style={{ padding: '2px 0' }}><span className="muted">{p.label}</span><div className="row" style={{ gap: 6 }}><div style={{ width: 90 }}><Bar value={Math.abs(p.value)} max={30} color={p.value < 0 ? '#b23a2c' : '#b5442c'} thin /></div><span className="mono" style={{ width: 28, textAlign: 'right' }}>{p.value > 0 ? '+' : ''}{p.value}</span></div></div>)}
          </div>
          <div className="notice small" style={{ marginTop: 8 }}>关注度 = 外界对当前 Era 的注意力：决定首周/流媒体/巡演转化。高关注 + 低新鲜度 = 见顶预警；空档或独立巡演默认关注度偏低。</div>
        </div>
        <div className="card">
          <div className="card-title">✨ 新鲜度 <span className="more">{artist.promoCycle ? '当前打单期' : '无在宣周期'}</span></div>
          <div className="row" style={{ gap: 10, alignItems: 'flex-end' }}>
            <span style={{ fontFamily: 'var(--font-d)', fontSize: 38, fontWeight: 800, lineHeight: 1 }}>{Math.round(era.freshness)}</span>
            <span className="small muted" style={{ paddingBottom: 4 }}>/ 100</span>
            <span className={`chip ${era.freshness >= 55 ? 'green' : era.freshness < 40 ? 'red' : 'gold'}`}>{era.freshness >= 55 ? '新鲜充足' : era.freshness < 40 ? '偏低 · 投放递减' : '中段 · 开始变钝'}</span>
          </div>
          <div style={{ marginTop: 8 }}><Bar value={era.freshness} color={era.freshness >= 55 ? '#2e7d5b' : era.freshness < 40 ? '#b23a2c' : '#c08a2e'} /></div>
          <div className="small" style={{ marginTop: 10, lineHeight: 1.7 }}>
            {era.freshness >= 55 ? '同样投入更容易出圈：适合主推在宣作品、安排名场面、开 Era 巡演。注意关注度高会加速消耗新鲜度。' : '重复曝光与同类型投放效果递减；靠后续单曲、新版本/Remix、返工、巡演、跨地区首发或新版本刷新新鲜度。'}
          </div>
          <div className="notice small" style={{ marginTop: 8 }}>操作建议：{era.freshness < 40 ? '立即返工/发后续单曲/安排新动作；别继续加码同渠道投放。' : era.freshness < 60 ? '提前准备下一首后续单曲或新版本，避免关注度见顶后掉头。' : '趁新鲜度高，集中投放与安排现场。'}</div>
        </div>
        <div className="card">
          <div className="card-title">👥 粉丝增减 <span className="more">路人盘 / 死忠盘</span></div>
          <div className="row wrap" style={{ gap: 6 }}>
            <span className="chip">总粉 {fmtFans(era.fans)}</span>
            <span className="chip red">死忠 {fmtFans(era.diehard)}（{dieShare.toFixed(0)}%）</span>
            <span className="chip">路人 {fmtFans(Math.max(0, era.fans - era.diehard))}</span>
          </div>
          <div style={{ marginTop: 10 }}>
            <div className="row between small"><span>本周路人盘变化</span><span className={`mono b ${era.casualDelta >= 0 ? 'good' : 'bad'}`}>{era.casualDelta >= 0 ? '+' : ''}{fmtNum(era.casualDelta)}</span></div>
            <div className="row between small" style={{ marginTop: 4 }}><span>本周死忠增减</span><span className={`mono b ${era.diehardDelta >= 0 ? 'good' : 'bad'}`}>{era.diehardDelta >= 0 ? '+' : ''}{fmtNum(era.diehardDelta)}</span></div>
            <div className="row between small" style={{ marginTop: 4 }}><span>估算路人→死忠转化</span><span className="mono b" style={{ color: 'var(--gold)' }}>+{fmtNum(era.conversionEst)}</span></div>
            <div className="row between tiny muted" style={{ marginTop: 6 }}><span>周初对比</span><span>总粉 {fmtFans(era.prevFans)} → {fmtFans(era.fans)}</span></div>
          </div>
          <div className="notice small" style={{ marginTop: 8 }}>粉丝是关注度的底盘：死忠越高首周/刷榜/护主越强、关注度衰减越慢；但死忠也是最快吃腻新鲜度的人——不持续喂新内容会先掉老粉。关注度高 + 口碑好 = 转化飞轮；空转 = 流失。</div>
        </div>
      </div>

      {/* 录制轨 + 宣传轨 */}
      <div className="grid g2" style={{ marginBottom: 14 }}>
        <div className="card">
          <div className="card-title">🎚️ 录制轨 <span className="more">边打单曲边做专辑</span></div>
          {era.recordingProjects.length === 0 && era.finishedProjects.length === 0 && (
            <div className="empty">当前没有在录企划或待发行作品。可以在宣传打单的同时开启一张专辑/EP/单曲企划（双轨并行：一边打单一边做碟）。<div style={{ marginTop: 8 }}><button className="btn small primary" onClick={() => openModal({ type: 'newProject', artistId: artist.id })}>＋ 开启新企划</button></div></div>
          )}
          {era.recordingProjects.map((p) => (
            <div key={p.id} className="card flat" style={{ padding: '10px 12px', marginBottom: 8, background: 'var(--card-2)' }}>
              <div className="row between wrap" style={{ gap: 6 }}>
                <div className="row" style={{ gap: 8 }}><CoverArt cover={p.cover} title={p.title} artist={artist.name} size={46} /><div><b>{p.title}</b> <span className="chip blue">{p.type === 'single' ? '单曲' : p.type === 'ep' ? 'EP' : '专辑'}</span> <span className="chip">{GENRE_MAP[p.genre]?.name} · {p.theme}</span><div className="tiny muted">录制中 · 剩 {p.weeksLeft} / {p.weeksTotal} 周 · 每周 {fmtMoney(p.weeklyCost)} · 已投入 {fmtMoney(p.totalCost)}{p.preSinglesReleased > 0 ? ` · 已发先行曲 ${p.preSinglesReleased} 首` : ''}</div></div></div>
                <div className="row wrap" style={{ gap: 4 }}>
                  {p.type !== 'single' && !p.collection && p.variant !== 'live' && <button className="btn tiny" onClick={() => openModal({ type: 'era', projectId: p.id })}>📅 回归企划</button>}
                  <button className="btn tiny ghost" title="取消录制中的企划（已投入费用不退回）" onClick={() => { if (confirm(`确定取消企划《${p.title}》吗？已投入的 ${fmtMoney(p.totalCost)} 不退回。`)) doAct((d) => cancelProjectAction(d, p.id)); }}>🗑️ 取消企划</button>
                </div>
              </div>
              <div style={{ marginTop: 8 }}><div className="row between tiny muted"><span>进度 {Math.round(p.progress)}%</span><span>与宣传并行会消耗艺人精力</span></div><Bar value={p.progress} color="#2f6f68" thin /></div>
            </div>
          ))}
          {era.finishedProjects.map((p) => {
            const q = p.tracks.length ? projectQualitySummary(p) : null;
            const lead = pickLeadTrack(p);
            const masterCost = Math.round(p.weeklyCost * 0.9 + 4500 * scale);
            const mainTrack = p.tracks[0];
            const singled = !!mainTrack && isTrackSingled(s, p, mainTrack);
            return (
              <div key={p.id} className="card flat" style={{ padding: '10px 12px', marginBottom: 8, background: 'var(--card-2)' }}>
                <div className="row top wrap" style={{ gap: 8 }}>
                  <CoverArt cover={p.cover} title={p.title} artist={artist.name} size={46} />
                  <div className="grow">
                    <b>{p.title}</b> <span className="chip">{p.type === 'single' ? '单曲' : p.collection ? `🎼 ${p.type === 'ep' ? 'EP' : '专辑'}合集` : p.type === 'ep' ? 'EP' : p.variant === 'remix' ? '混音专辑' : '专辑'}</span> <span className="chip green">已完成 · 待发行</span>{p.collection && <span className="chip purple">{p.tracks.length} 首 · 按 {p.type === 'ep' ? 'EP' : '专辑'} 判定{p.tracks.length > 0 && p.tracks.length < ALBUM_MIN_TRACKS ? `（不足 ${ALBUM_MIN_TRACKS} 首）` : ''}</span>}{p.mastered && <span className="chip gold">✨ 已精修母带</span>}
                    <div className="tiny muted">制作人 {s.producers.find((x) => x.id === p.producerId)?.name ?? '—'} · {q ? `平均质量 ${q.avgQ} / 抓耳 ${q.avgH}` : ''} · 共 {p.trackCount} 首 · 总投入 {fmtMoney(p.totalCost)}{lead ? ` · 主打候选《${lead.title}》（质 ${lead.quality} / 钩 ${lead.hook}）` : ''}</div>
                    {p.collection && p.tracks.length === 0 && <div className="tiny muted" style={{ marginTop: 3 }}>空合集还不能发行：到「制作企划」点「🎼 收进歌曲 / 已发单曲 / 曲库」收歌（专辑至少 {ALBUM_MIN_TRACKS} 首，否则按 EP 判定）；也可在这里直接取消企划。</div>}
                    <div className="row wrap" style={{ gap: 5, marginTop: 6 }}>
                      {!p.mastered && p.tracks.length > 0 && <button className="btn tiny teal" onClick={() => doAct((d) => masterProjectAction(d, p.id))}>✨ 精修母带（{fmtMoney(masterCost)}）</button>}
                      {p.type === 'single' ? (
                        <button className="btn tiny primary" disabled={singled} onClick={() => openModal({ type: 'releaseWizard', projectId: p.id, kind: 'single', trackId: mainTrack?.id })}>{singled ? '已筹备发行' : '📀 筹备单曲发行'}</button>
                      ) : (
                        <button className="btn tiny primary" disabled={!!p.releaseId || (!!p.collection && p.tracks.length === 0)} title={p.collection && p.tracks.length === 0 ? '空合集还不能发行：先收歌，或取消企划' : ''} onClick={() => openModal({ type: 'releaseWizard', projectId: p.id, kind: 'album' })}>{p.releaseId ? `${p.type === 'ep' ? 'EP' : '专辑'}已发行` : p.collection && p.tracks.length === 0 ? '先收歌再筹备发行' : `💿 筹备${p.type === 'ep' ? ' EP' : '专辑'}发行 / 先发先行曲`}</button>
                      )}
                      {p.type !== 'single' && !p.collection && p.variant !== 'live' && <button className="btn tiny" onClick={() => openModal({ type: 'era', projectId: p.id })}>📅 回归企划</button>}
                      {projectCancelInfo(s, p).ok && <button className="btn tiny ghost" title={p.collection ? '取消合集企划：未发行的已录歌曲退回待发行池；旧作新收副本移除（原独立单曲不受影响）' : '取消企划（已投入费用不退回）'} onClick={() => { const info = projectCancelInfo(s, p); const extra = info.restoresSongs ? `\n已收进的 ${info.restoresSongs} 首未发行歌曲会退回「待发行」池。` : ''; if (confirm(`确定取消企划《${p.title}》吗？${extra}\n已投入的 ${fmtMoney(p.totalCost)} 不退回。`)) doAct((d) => cancelProjectAction(d, p.id)); }}>🗑️ 取消企划</button>}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
          <div className="tiny muted">双轨提示：本页可在打单曲的同时开启新专辑企划（先完成后打单 / 边做边打 / 边打单曲边做专辑）；艺人的精力与压力同时被两条轨消耗，注意休整与状态。</div>
        </div>

        <div className="card">
          <div className="card-title">📣 宣传轨 <span className="more">在宣单曲与专辑</span></div>
          {era.activeSingles.length === 0 && era.activeAlbums.length === 0 && <div className="empty">当前没有在宣作品。发行单曲/专辑后在这里经营打单、返工、地区营销与巡演。{era.recentReleases.length > 0 && <div style={{ marginTop: 8 }}>{era.recentReleases.slice(0, 3).map((r) => <button key={r.id} className="btn tiny" style={{ marginRight: 5 }} onClick={() => openWork(r.id)}>📄 查看往期作品《{r.title}》</button>)}</div>}</div>}
          {era.activeSingles.map((r) => (
            <PromoReleaseCard key={r.id} rel={r} selected={focusRel?.id === r.id} onSelect={() => setSelRelId(r.id)} onOpenWork={() => openWork(r.id)} onOpenOps={() => openModal({ type: 'releaseDetail', releaseId: r.id })} doAct={doAct} />
          ))}
          {era.activeAlbums.map((r) => (
            <PromoReleaseCard key={r.id} rel={r} selected={focusRel?.id === r.id} onSelect={() => setSelRelId(r.id)} onOpenWork={() => openWork(r.id)} onOpenOps={() => openModal({ type: 'releaseDetail', releaseId: r.id })} doAct={doAct} />
          ))}
          {focusRel && (
            <div className="card flat" style={{ padding: '10px 12px', background: 'var(--card-2)', marginTop: 4 }}>
              <div className="row between wrap" style={{ gap: 6 }}>
                <b className="small">💿 冲榜 Maxi Remix / 单曲返工 · 《{focusRel.title}》{focusRel.kind !== 'single' ? '（仅单曲可操作）' : ''}</b>
                {focusRel.versions && focusRel.versions.length > 0 && <span className="chip">已追加/返工 {focusRel.versions.length} / 3 次</span>}
              </div>
              {focusRel.kind === 'single' ? (
                canRework ? (
                  <>
                    <div className="row wrap" style={{ gap: 6, marginTop: 6 }}>
                      {(['remix', 'feat', 'mv', 'full'] as const).map((m) => {
                        const cost = Math.round(REWORK_COSTS[m] * scale / 100) * 100;
                        return <button key={m} className={`btn tiny ${m === 'remix' ? 'primary' : ''}`} title={m === 'mv' ? '重拍官方 MV：热度与流媒体大涨，质量/抓耳小幅提升' : m === 'feat' ? '加 Feat. 重录：话题与抓耳提升' : m === 'full' ? '换制作人重编曲重录：质量+5/抓耳+5，成本最高' : '冲榜 Maxi Remix：追加混音版本并做俱乐部/电台冲榜（不算返工）：质量+2/抓耳+3/热度+6，便宜快速'} onClick={() => doAct((d) => reworkSingleAction(d, focusRel.id, m))}>{REWORK_NAMES[m]} {fmtMoney(cost)}</button>;
                      })}
                    </div>
                    <div className="tiny muted" style={{ marginTop: 6 }}>💿 <b>Maxi Remix 冲榜盘</b>（1978+）：追加 Extended / Club / Dub / Radio Edit 等混音版本并做俱乐部与电台冲榜，不算返工；🛠️ Feat. 重录（2000+）/ 重拍 MV（1981+）/ 全面返工用于回炉再造。全部操作额外花钱、消耗精力，提升质量/抓耳并回升热度与电台 momentum，未来两周销量/流媒体加成，成绩并入原版；每单追加版本与返工合计最多 3 次，发行超过 20 周或曲库已售则不可操作。</div>
                  </>
                ) : (
                  <div className="tiny muted" style={{ marginTop: 4 }}>{focusRel.soldCatalog ? '曲库已出售，无法再做 Maxi Remix / 返工。' : !focusRel.launched ? '尚未发行：请等待推进周后启动发行（发行初期可做 Maxi Remix 冲榜或返工）。' : (focusRel.versions?.length ?? 0) >= 3 ? '已追加/返工 3 次，建议止损或发新作。' : '发行已超过 20 周，进入长尾期，Maxi Remix / 返工意义不大。'}</div>
                )
              ) : <div className="tiny muted" style={{ marginTop: 4 }}>专辑不支持返工重录；可通过后续单曲/深曲打单、新版本或巡演延长寿命。</div>}
              {focusRel.versions && focusRel.versions.length > 0 && (
                <div className="tiny muted" style={{ marginTop: 6 }}>{focusRel.versions.map((v, i) => <div key={i}>· {v.year} 年第 {v.week} 周：{v.label}（{fmtMoney(v.cost)}）— {v.note}</div>)}</div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 地区发行与营销矩阵 */}
      <div className="card" style={{ marginBottom: 14 }}>
        <div className="card-title">🌍 地区发行与营销矩阵 {focusRel ? <span className="more">当前作品：《{focusRel.title}》（{focusRel.kind === 'single' ? '单曲' : '专辑'}）· 点击作品卡可切换</span> : <span className="more">暂无在宣作品</span>}</div>
        {!focusRel ? <div className="empty">发行作品后，可在这里按市场查看当地榜位/欢迎度/销量，并投放地区营销与当地合作。</div> : (
          <>
            <div className="row wrap" style={{ gap: 6, marginBottom: 8 }}>
              <span className="chip">美国（主榜操盘在发行档案）</span>
              <span className="chip">周海外销量 {fmtNum(focusRel.metrics.overseasUnits ?? 0)}</span>
              <span className="chip gold">周海外收入 {fmtMoney(focusRel.metrics.overseasRevenue ?? 0)}</span>
              <span className="chip blue">纯实销市场（日本/韩国）需当地实体版才上榜</span>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table className="plain">
                <thead><tr><th>市场</th><th>欢迎度 / 当地粉丝</th><th>流派契合</th><th className="right">本周当地销量</th><th className="right">当地榜位</th><th>当地合作/分公司</th><th>地区营销活动（轻/中/大）与当地合作</th></tr></thead>
                <tbody>
                  {REGIONS.map((r) => {
                    const pop = regionPopOf(artist, r.id);
                    const taste = regionTaste(r.id, focusRel.genre, year);
                    const fans = regionFansOf(artist, r.id, year);
                    const rg = focusRel.metrics.regions?.find((x) => x.id === r.id);
                    const posKey = `${r.id}:${focusRel.kind === 'single' ? 'single' : 'album'}`;
                    const pos = focusRel.regionChartPos?.[posKey] ?? null;
                    const op = s.regionOps?.[r.id];
                    const mk = focusRel.regionMarketing?.[r.id];
                    const disc = op?.mode === 'branch' ? BRANCH_DEF.marketingDiscount : op?.mode === 'partner' ? PARTNER_DEF.marketingDiscount : 0;
                    const colDisc = op?.mode === 'branch' ? BRANCH_DEF.collabDiscount : op?.mode === 'partner' ? PARTNER_DEF.collabDiscount : 0;
                    const colCost = Math.round(regionCollabCost(year) * (1 - colDisc) / 100) * 100;
                    const colCd = op?.mode === 'branch' ? BRANCH_DEF.collabCooldown : op?.mode === 'partner' ? PARTNER_DEF.collabCooldown : 26;
                    const lastCol = artist.cooldowns?.[`rc_${r.id}`];
                    const cdLeft = lastCol != null ? Math.max(0, colCd - (s.date.absWeek - lastCol)) : 0;
                    return (
                      <tr key={r.id}>
                        <td><b>{r.flag} {r.name}</b><div className="tiny muted">大盘 {Math.round(regionScale(r.id, year) * 100)}% · {focusRel.kind === 'single' ? '单曲' : '专辑'}榜</div></td>
                        <td style={{ minWidth: 110 }}><div className="row" style={{ gap: 5 }}><div className="grow"><Bar value={pop} color={pop >= 60 ? '#2e7d5b' : pop >= 35 ? '#c08a2e' : '#b23a2c'} thin /></div><span className="mono tiny">{Math.round(pop)}</span></div><div className="tiny muted">当地粉丝约 {fmtFans(fans)}</div></td>
                        <td><span className={`chip ${taste >= 1.1 ? 'green' : taste < 0.8 ? 'red' : ''}`}>{taste >= 1.1 ? '很对路' : taste < 0.8 ? '偏小众' : '一般'}</span></td>
                        <td className="right mono small">{fmtNum(rg?.units ?? 0)}</td>
                        <td className="right mono small b">{pos ? `#${pos}` : '—'}</td>
                        <td className="small">{op ? <span className={`chip ${op.mode === 'branch' ? 'gold' : 'green'}`}>{op.mode === 'branch' ? '🏢 分公司' : '🤝 合作'} · {op.name}</span> : <span className="tiny muted">未合作（全球市场页可谈）</span>}{mk && mk.weeksLeft > 0 && <div className="tiny good">投放中：{REGION_MARKETING_LEVELS[mk.level - 1].name}（剩 {mk.weeksLeft} 周）</div>}</td>
                        <td>
                          <div className="row wrap" style={{ gap: 4 }}>
                            {REGION_MARKETING_LEVELS.map((l) => {
                              const cost = Math.round(regionMarketingCost(l.level, year) * (1 - disc) / 100) * 100;
                              return <button key={l.level} className="btn tiny" disabled={focusRel.soldCatalog} title={`${l.name}：${l.desc} 欢迎度 +${l.popGain}，未来 ${l.weeks} 周当地销量 +${Math.round(l.boost * 100)}%${disc ? `（当地合作减免 ${Math.round(disc * 100)}%）` : ''}`} onClick={() => doAct((d) => applyRegionMarketingAction(d, focusRel.id, r.id, l.level))}>{l.level === 1 ? '轻' : l.level === 2 ? '中' : '大'} {fmtMoney(cost)}</button>;
                            })}
                            <button className="btn tiny teal" disabled={focusRel.soldCatalog || cdLeft > 0} title="需当地欢迎度 ≥ 30；与当地顶流/厂牌/节目合作：大幅提升当地欢迎度与话题度，并给本作 8 周大型推广" onClick={() => doAct((d) => regionCollabAction(d, artist.id, r.id, focusRel.id))}>{cdLeft > 0 ? `冷却 ${cdLeft} 周` : `🤝 当地合作 ${fmtMoney(colCost)}`}</button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="tiny muted" style={{ marginTop: 6 }}>轻/中/大：按年代自动换成本地化渠道（地方电台/唱片行海报 → 电视打歌/杂志 → 综艺/户外/社媒/流媒体首页/TikTok）；有当地公司合作或分公司可减免费用并加强基础销量；日本/韩国为纯实销市场，需配置当地实体版本才进榜。</div>
          </>
        )}
      </div>

      {/* 巡演 & 历史 */}
      <div className="grid g2">
        <div className="card">
          <div className="card-title">🎫 巡演安排 <span className="more">Era 巡演 / 独立巡演 / 隐退巡演</span></div>
          {tour ? (
            <div className="notice small">
              <b>当前巡演：{tour.name}</b> · {tour.status === 'rehearsal' ? '排练/待开跑' : '进行中'} · {tour.datesDone}/{tour.totalDates} 场 · 平均评分 {tour.avgRating.toFixed(0)}
              <div className="tiny muted">巡演会加热本 Era 在宣作品与关注度；结束后可发巡演 Live DVD。{tour.vocalMode === 'live' ? '当前演出姿态：真唱' : tour.vocalMode === 'half' ? '半开麦' : tour.vocalMode === 'lipsync' ? '假唱' : tour.vocalMode === 'slack' ? '划水' : ''}</div>
              <button className="btn small primary" style={{ marginTop: 8 }} onClick={() => setPage('tours')}>前往巡演页管理 →</button>
            </div>
          ) : (
            <>
              <div className="small muted" style={{ lineHeight: 1.7 }}>可以把巡演排进当前 Era 加热在宣作品；也可以在没有新作时筹办<b>独立巡演</b>（Era 关注度低、主要靠死忠与巡演口碑卖票）；或为艺人筹划<b>隐退巡演（Farewell）</b>，用“时代告别”拉满全社会关注度（收官后艺人退隐）。</div>
              <div className="row wrap" style={{ gap: 8, marginTop: 10 }}>
                <button className="btn primary" onClick={() => setPage('tours')}>🎫 去筹办巡演（含现实场馆与预测）</button>
                <button className="btn small" onClick={() => openModal({ type: 'artist', artistId: artist.id, tab: 'career' })}>查看职业规划</button>
              </div>
            </>
          )}
        </div>
        <div className="card">
          <div className="card-title">🗂️ 历史 Era / 作品 <span className="more">点击进入作品独立页</span></div>
          {era.recentReleases.length === 0 ? <div className="empty">还没有已发行作品。</div> : era.recentReleases.map((r) => (
            <div key={r.id} className="list-row" style={{ cursor: 'pointer' }} onClick={() => openWork(r.id)}>
              <CoverArt cover={r.cover} title={r.title} artist={artist.name} size={32} />
              <div className="grow"><b className="small">{r.title}</b> <span className="chip">{r.kind === 'single' ? '单曲' : '专辑'}</span><div className="tiny muted">{r.releaseYear} 年 · 最高 {r.kind === 'single' ? (r.peakSingle ? `#${r.peakSingle}` : '未上榜') : (r.peakAlbum ? `#${r.peakAlbum}` : '未上榜')} · 在榜 {r.weeksOnChart} 周 · 销量 {fmtNum(r.totalUnits)} · 收入 {fmtMoney(r.totalRevenue)}</div></div>
              <span className="tiny muted">作品页 →</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* 宣传轨单曲/专辑卡片 */
function PromoReleaseCard({ rel, selected, onSelect, onOpenWork, onOpenOps, doAct }: { rel: any; selected: boolean; onSelect: () => void; onOpenWork: () => void; onOpenOps: () => void; doAct: (fn: (d: any) => any, fb?: string) => boolean }) {
  const { state } = useStore();
  const s = state!;
  const isSingle = rel.kind === 'single';
  const pos = isSingle ? rel.lastSinglePos : rel.lastAlbumPos;
  const m = rel.metrics;
  const age = s.date.absWeek - rel.releaseAbsWeek;
  return (
    <div className="card flat" style={{ padding: '9px 11px', marginBottom: 8, background: selected ? '#fff5ea' : 'var(--card-2)', borderColor: selected ? 'var(--accent)' : undefined, cursor: 'pointer' }} onClick={onSelect}>
      <div className="row top" style={{ gap: 8 }}>
        <CoverArt cover={rel.cover} title={rel.title} artist={rel.artist} size={44} />
        <div className="grow">
          <div className="row wrap" style={{ gap: 5 }}>
            <b>{rel.title}</b>
            <span className="chip red">{isSingle ? '单曲' : '专辑'}</span>
            <span className={`chip ${pos === 1 ? 'gold' : pos && pos <= 10 ? 'green' : ''}`}>{pos ? `#${pos}` : rel.recurrent ? 'Recurrent' : '未上榜'}</span>
            <span className="chip">最高 #{isSingle ? rel.peakSingle ?? '—' : rel.peakAlbum ?? '—'}</span>
            <span className="chip">热度 {Math.round(rel.heat)}</span>
          </div>
          <div className="row wrap" style={{ gap: 5, marginTop: 4 }}>
            <span className="tiny muted">电台 momentum {(rel.radioMomentum * 100).toFixed(0)}%</span>
            <span className="tiny muted">· 本周流媒 {fmtStreams(m.streamsTotal)}</span>
            <span className="tiny muted">· 累计销量 {fmtNum(rel.totalUnits)}</span>
            <span className="tiny muted">· MV点击 {fmtNum(rel.totalVideoStreams ?? 0)}</span>
            <span className="tiny muted">· 发行 {age} 周</span>
            {isSingle && rel.salesPlan === 'radio_first' && !rel.onSale && !rel.suspended && <span className="chip gold">待择机上架</span>}
            {isSingle && rel.suspended && <span className="chip">已暂停商业发售</span>}
            {isSingle && rel.onSale && rel.limited && <span className="chip">限量控货</span>}
          </div>
          <div style={{ marginTop: 5 }}><Bar value={rel.heat} color="#b5442c" thin /></div>
        </div>
      </div>
      <div className="row wrap" style={{ gap: 5, marginTop: 7 }} onClick={(e) => e.stopPropagation()}>
        <button className="btn tiny primary" onClick={onOpenWork}>📄 作品独立页</button>
        <button className="btn tiny" onClick={onOpenOps}>🎛️ 发行档案（投放/特别企划/营销/数据）</button>
        {isSingle && rel.salesPlan === 'radio_first' && !rel.onSale && !rel.suspended && <button className="btn tiny teal" onClick={() => doAct((d) => putSingleOnSaleAction(d, rel.id, 'full'))}>🛒 择机上架（厚积薄发 +36%）</button>}
        {isSingle && rel.onSale && <button className="btn tiny" onClick={() => doAct((d) => suspendSingleSaleAction(d, rel.id))}>⏸️ 暂停商业发售</button>}
        {isSingle && rel.suspended && <button className="btn tiny primary" onClick={() => doAct((d) => putSingleOnSaleAction(d, rel.id, 'full'))}>▶ 重新上架（+18%）</button>}
        {isSingle && rel.onSale && <button className="btn tiny ghost" onClick={() => doAct((d) => setSingleLimitedAction(d, rel.id, !rel.limited))}>{rel.limited ? '恢复全量供货' : '限量控货 ×0.25'}</button>}
      </div>
    </div>
  );
}
