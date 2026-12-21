/* 日本企划（独立页面）：日本市场专属的连发企划排期、已录制作品池、卖气与连发记录 */
import React, { useMemo, useState } from 'react';
import { useStore, reportResult } from '../../store';
import { japanWorkPool, activeJapanPlanOf, type JapanWorkOption } from '../../game/japanplan';
import { createJapanPlanAction, cancelJapanPlanAction, createUnitAction, disbandUnitAction, recordUnitSingleAction } from '../../game/actions';
import type { SpecialUnit } from '../../game/types';
import { renpatsuStatus, RENPATSU_MILESTONES, RENPATSU_GAP_WEEKS } from '../../game/renpatsu';
import { japanBaiqiOf, baiqiLabel } from '../../game/regioncharts';
import { Avatar, Bar, fmtMoney } from '../components';
import { dollarScale } from '../../game/eras';
import { isTrackSingled } from '../../game/projects';

const KIND_META: Record<string, { label: string; icon: string }> = {
  single: { label: '单曲', icon: '🎵' },
  album: { label: '专辑 / EP', icon: '💿' },
  live: { label: '现场专辑', icon: '🎤' },
  remix: { label: '混音专辑', icon: '🎛️' },
};

interface QueueItem { key: string; kind: 'single' | 'album' | 'live' | 'remix'; projectId: string; trackId?: string; title: string; quality: number; source: string }

export function JapanPage() {
  const store = useStore();
  const { state, perform, setPage, openModal, openArtistEra } = store;
  const [selId, setSelId] = useState('');
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [intervalW, setIntervalW] = useState(2);
  const [startDelay, setStartDelay] = useState(1);
  const [planTitle, setPlanTitle] = useState('');
  const [unitName, setUnitName] = useState('');
  const [unitMembers, setUnitMembers] = useState<string[]>([]);
  const [unitWeeks, setUnitWeeks] = useState(26);
  const s = state;
  const artist = s?.artists.find((a) => a.id === selId) ?? s?.artists[0];
  const artistId = artist?.id ?? '';
  const pool = useMemo(() => (s && artistId ? japanWorkPool(s, artistId) : []), [s, artistId]);
  if (!s) return null;

  const poolKeys = new Set(pool.map((p) => p.key));
  const validQueue = queue.filter((q) => poolKeys.has(q.key));
  const activePlan = artistId ? activeJapanPlanOf(s, artistId) : undefined;
  const pastPlans = artistId ? (s.japanPlans ?? []).filter((p) => p.artistId === artistId && !p.active).slice().reverse().slice(0, 4) : [];
  const st = artist ? renpatsuStatus(s, artist) : null;
  const baiqi = artist ? japanBaiqiOf(artist) : 0;
  const lab = baiqiLabel(baiqi);
  const absWeek = s.date.absWeek;
  const yearScale = dollarScale(s.date.year);
  const unitFormCost = Math.round(6000 * yearScale / 100) * 100;
  const unitSongCost = Math.round(8500 * yearScale / 100) * 100;

  const selectArtist = (id: string) => { setSelId(id); setQueue([]); setPlanTitle(''); };
  const addToQueue = (o: JapanWorkOption) => { setQueue((q) => (q.some((x) => x.key === o.key) ? q : [...q, { key: o.key, kind: o.kind, projectId: o.projectId, trackId: o.trackId, title: o.title, quality: o.quality, source: o.source }])); };
  const removeFromQueue = (key: string) => setQueue((q) => q.filter((x) => x.key !== key));
  const addAllReady = () => setQueue((q) => {
    const cur = q.filter((x) => poolKeys.has(x.key));
    const ready = pool.filter((o) => o.source.startsWith('待发行') && !cur.some((x) => x.key === o.key));
    return [...cur, ...ready.map((o) => ({ key: o.key, kind: o.kind, projectId: o.projectId, trackId: o.trackId, title: o.title, quality: o.quality, source: o.source }))].slice(0, 12);
  });
  const submitPlan = () => {
    if (!artist || validQueue.length === 0) return;
    const res = perform((d) => createJapanPlanAction(d, {
      artistId: artist.id, title: planTitle.trim() || undefined, intervalWeeks: intervalW, startDelayWeeks: startDelay,
      items: validQueue.map((q) => ({ kind: q.kind, projectId: q.projectId, trackId: q.trackId })),
    }));
    if (reportResult(res)) { setQueue([]); setPlanTitle(''); }
  };
  const cancelPlan = (planId: string) => {
    if (!confirm('确定取消这个日本连发企划？尚未发行的弹次会被取消，已发行作品不受影响。')) return;
    reportResult(perform((d) => cancelJapanPlanAction(d, planId)));
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <h2>🗾 日本企划</h2>
          <div className="sub">日本市场专属：<b>连发企划</b>（4 周内连续发行同一艺人作品 = 第 N 弹，冲 3 / 6 / 12 弹里程碑）· <b>卖气</b>（决定日本首周爆发与精选销量）· 日本 O 榜为纯实体实销 · 现场专辑 / 混音专辑可录制并用于连发</div>
        </div>
        <div className="grow" />
        <button className="btn small" onClick={() => setPage('studio')}>🎛️ 去制作企划录制作品</button>
        <button className="btn small ghost" onClick={() => setPage('charts')}>📊 去榜单中心看日本 O 榜</button>
      </div>

      <div className="notice small" style={{ marginBottom: 12 }}>🌍 <b>全球共同发行</b>：无论单曲、专辑、现场专辑、混音专辑、精选集还是限定组合单曲，只要从日本企划发行，都是<b>同一张全球作品</b>——同步进入美国 Hot 100 / Billboard 200、各市场榜单与流媒体/实体销售；日本 O 榜只是额外按当地纯实体实销排名与计卖气，不存在“日本限定版本”。</div>
      {s.artists.length === 0 ? (
        <div className="card"><div className="empty">还没有签约艺人。请先到「星探与签约」签下艺人，再来安排日本连发企划。</div></div>
      ) : (
        <div className="col" style={{ gap: 14 }}>
          {/* 选择艺人 */}
          <div className="card" style={{ padding: '10px 12px' }}>
            <div className="row wrap" style={{ gap: 6 }}>
              <span className="small muted" style={{ marginRight: 4 }}>选择艺人：</span>
              {s.artists.map((a) => {
                const b = japanBaiqiOf(a);
                const running = !!activeJapanPlanOf(s, a.id);
                return (
                  <button key={a.id} className={`btn small ${a.id === artistId ? 'dark' : ''}`} onClick={() => selectArtist(a.id)}>
                    <Avatar look={a.look} size={20} /> {a.name} <span className="tiny" style={{ opacity: .75 }}>卖气 {Math.round(b)}</span>{running ? ' · 连发中' : ''}
                  </button>
                );
              })}
            </div>
          </div>

          {artist && (
            <div className="grid" style={{ gridTemplateColumns: '1.15fr .85fr', gap: 14, alignItems: 'start' }}>
              <div className="col">
                {/* 连发企划 */}
                <div className="card">
                  <div className="card-title" style={{ marginBottom: 6 }}>🔁 日本连发企划
                    <span className="more">同一艺人连续发行：3 / 6 / 12 弹里程碑 · 间隔 ≤1 周算赶工 · 超过 {RENPATSU_GAP_WEEKS} 周收官</span>
                  </div>
                  {st && (
                    <div className={`notice small ${st.active ? 'blue' : ''}`} style={{ marginBottom: 10 }}>
                      {st.active ? '🟢 ' : '⚪ '}{st.hint}
                      {st.plan && st.plan.shots.length > 0 && (
                        <div className="row wrap" style={{ gap: 4, marginTop: 6 }}>
                          {st.plan.shots.slice(-12).map((sh, i) => (
                            <span key={i} className={`chip ${sh.trend === 'up' ? 'green' : sh.trend === 'down' ? 'red' : ''}`} title={`${sh.note} · 首周 ${sh.firstWeekUnits.toLocaleString()} · 质量 ${sh.quality} · 间隔 ${sh.gapWeeks} 周`}>
                              第 {i + 1 + Math.max(0, st.plan!.count - 12)} 弹《{sh.title}》{sh.trend === 'up' ? '↑' : sh.trend === 'down' ? '↓' : '→'}{sh.rushed ? '·赶工' : ''}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {activePlan ? (
                    <div className="col" style={{ gap: 8 }}>
                      <div className="row wrap between">
                        <div><b>{activePlan.title}</b> <span className="chip blue">已排期 {activePlan.items.length} 弹 · 每 {activePlan.intervalWeeks} 周发行一弹</span></div>
                        <button className="btn small ghost" onClick={() => cancelPlan(activePlan.id)}>取消企划</button>
                      </div>
                      <table className="plain">
                        <thead><tr><th>弹次</th><th>作品</th><th>类型</th><th className="right">质量</th><th>发行时间</th><th>状态</th></tr></thead>
                        <tbody>
                          {activePlan.items.map((it, i) => {
                            const km = KIND_META[it.kind];
                            const delta = it.targetAbsWeek - absWeek;
                            const shotNo = it.done ? activePlan.items.slice(0, i + 1).filter((x) => x.done && !x.cancelled).length : activePlan.items.slice(0, i + 1).filter((x) => x.done && !x.cancelled).length + 1;
                            return (
                              <tr key={it.id}>
                                <td className="mono b">第 {shotNo} 弹</td>
                                <td><b>{it.title}</b></td>
                                <td><span className="chip">{km.icon} {km.label}</span></td>
                                <td className="right mono">{it.quality}</td>
                                <td className="small">{it.done ? '—' : delta <= 0 ? '本期推进周发行' : `${delta} 周后（${s.date.year} 年 · 约第 ${((s.date.week - 1 + delta) % 52) + 1} 周）`}</td>
                                <td>{it.cancelled ? <span className="chip red">已取消</span> : it.done ? <span className="chip green">✅ 已发行</span> : <span className="chip blue">待发行</span>}{it.note && <div className="tiny muted">{it.note}</div>}{it.releaseId && it.done && !it.cancelled && <button className="link tiny" onClick={() => store.openWork(it.releaseId!)}>打开作品 →</button>}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                      <div className="tiny muted">企划每周自动执行，无需手动操作；发行当周计入连发弹次。可在上方查看实时连发状态，或取消后重新排期。</div>
                    </div>
                  ) : (
                    <div className="col" style={{ gap: 10 }}>
                      <div className="grid g3" style={{ gap: 8 }}>
                        <div className="field">
                          <label>连发标题（可选）</label>
                          <input className="input" value={planTitle} onChange={(e) => setPlanTitle(e.target.value)} placeholder={`${artist.name} 日本连发企划`} maxLength={30} />
                        </div>
                        <div className="field">
                          <label>发行间隔</label>
                          <div className="seg">
                            {[1, 2, 3, 4].map((w) => <button key={w} className={intervalW === w ? 'on' : ''} onClick={() => setIntervalW(w)}>{w} 周</button>)}
                          </div>
                          <div className="tiny muted">{intervalW <= 1 ? '⚠️ 间隔 1 周属于赶工连发，容易透支卖气' : `推荐 2 周：节奏稳、留出余量`}</div>
                        </div>
                        <div className="field">
                          <label>首弹时间</label>
                          <div className="seg">
                            {[1, 2, 3, 4].map((w) => <button key={w} className={startDelay === w ? 'on' : ''} onClick={() => setStartDelay(w)}>{w} 周后</button>)}
                          </div>
                          <div className="tiny muted">首弹将在 {startDelay} 周后的推进周自动发行</div>
                        </div>
                      </div>

                      <div className="card flat" style={{ padding: 10, background: 'var(--card-2)' }}>
                        <div className="row between wrap" style={{ marginBottom: 6 }}>
                          <b className="small">🎯 已选连发队列（{validQueue.length} 弹）</b>
                          <span className="tiny muted">按顺序：第 1 弹 → 第 {Math.max(1, validQueue.length)} 弹 · 建议 3/6/12 弹</span>
                        </div>
                        {validQueue.length === 0 ? (
                          <div className="tiny muted">还没有选择作品。请在下方「已录制作品池」里点「＋ 加入连发」，选好的单曲 / 专辑 / 现场专辑 / 混音专辑会按顺序在这里排期。</div>
                        ) : (
                          <div className="col" style={{ gap: 5 }}>
                            {validQueue.map((q, i) => {
                              const km = KIND_META[q.kind];
                              const target = startDelay + i * intervalW;
                              return (
                                <div key={q.key} className="row wrap" style={{ gap: 6, background: 'var(--card)', border: '1px solid var(--line)', borderRadius: 8, padding: '5px 8px' }}>
                                  <span className="chip gold">第 {i + 1} 弹</span>
                                  <span className="chip">{km.icon} {km.label}</span>
                                  <span className="grow small"><b>{q.title}</b> <span className="muted tiny">· {q.source} · 质量 {q.quality}</span></span>
                                  <span className="tiny muted">约 {target} 周后发行</span>
                                  <button className="btn tiny ghost" onClick={() => removeFromQueue(q.key)}>移除</button>
                                </div>
                              );
                            })}
                          </div>
                        )}
                        <div className="row wrap between" style={{ marginTop: 8, gap: 8 }}>
                          <span className="tiny muted">{validQueue.length > 0 ? (validQueue.length === 1 ? '只排了 1 弹：连发里程碑需要 3 / 6 / 12 弹，建议多加几首。' : validQueue.length < 3 ? `当前 ${validQueue.length} 弹：再凑 ${3 - validQueue.length} 弹可冲「3 连发」里程碑。` : validQueue.length >= 12 ? '12 弹满编：注意质量与间隔，超过 12 弹后会边际递减。' : `冲 3 / 6 / 12 弹里程碑：已排 ${validQueue.length} 弹。`) : ''}</span>
                          <button className="btn primary" disabled={validQueue.length === 0} onClick={submitPlan}>🇯🇵 启动日本连发企划（{validQueue.length} 弹）</button>
                        </div>
                      </div>

                      <div>
                        <div className="row between wrap" style={{ marginBottom: 6 }}>
                          <b className="small">📦 已录制作品池（{pool.length} 项可排）</b>
                          <span className="row wrap" style={{ gap: 5 }}>
                            <button className="btn tiny teal" disabled={!pool.some((o) => o.source.startsWith('待发行') && !validQueue.some((q) => q.key === o.key))} title="把所有待发行单曲 / 专辑 / 现场专辑 / 混音专辑按顺序排入连发队列（最多 12 弹）" onClick={addAllReady}>✨ 一键排入全部待发行</button>
                            <button className="btn tiny ghost" disabled={validQueue.length === 0} onClick={() => setQueue([])}>清空队列</button>
                            <button className="btn tiny" title="现场专辑必须在演唱会/巡演中录制：先到巡演页选定录制场，演完后制作现场专辑，完成后会出现在这里" onClick={() => useStore.getState().setPage('tours')}>🎤 现场专辑（去巡演录制）</button>
                            <button className="btn tiny" title="混音专辑只重混艺人已发行的旧歌（需 ≥5 首旧作），不写新歌" onClick={() => openModal({ type: 'newProject', artistId: artist.id, variant: 'remix' })}>🎛️ 制作混音专辑（重混旧歌）</button>
                            <button className="btn tiny gold" style={{ borderColor: 'var(--gold)' }} title="精选集（Greatest Hits）：同样全球同步发行，可作为日本连发弹次；日本大卖但会伤卖气（7–30 点）" onClick={() => openModal({ type: 'compilation', kind: 'greatest', artistId: artist.id })}>📀 发精选集</button>
                            <button className="btn tiny ghost" onClick={() => openArtistEra(artist.id)}>🎤 艺人工作台</button>
                          </span>
                        </div>
                        {pool.length === 0 ? (
                          <div className="empty">还没有可连发的作品。先去「制作企划」为该艺人录制单曲 / 专辑 / 混音专辑（重混旧歌），或去「巡演」用录制场制作现场专辑（完成后会出现在这里）；已发行专辑里还没打单的曲目也可以作为后续单曲连发。</div>
                        ) : (
                          <div className="col" style={{ gap: 5, maxHeight: 300, overflowY: 'auto' }}>
                            {pool.map((o) => {
                              const km = KIND_META[o.kind];
                              const inQueue = validQueue.some((q) => q.key === o.key);
                              return (
                                <div key={o.key} className="row wrap" style={{ gap: 6, background: 'var(--card-2)', borderRadius: 8, padding: '5px 9px' }}>
                                  <span className="chip">{km.icon} {o.source}</span>
                                  <span className="grow small"><b>{o.title}</b>{o.kind !== 'single' && <span className="muted tiny"> · 专辑型作品</span>}{o.title !== o.projectTitle && <span className="muted tiny"> · 来自《{o.projectTitle}》</span>}</span>
                                  <span className="tiny muted">质量 {o.quality}</span>
                                  {inQueue
                                    ? <button className="btn tiny ghost" onClick={() => removeFromQueue(o.key)}>已加入 · 移除</button>
                                    : <button className="btn tiny primary" onClick={() => addToQueue(o)}>＋ 加入连发</button>}
                                </div>
                              );
                            })}
                          </div>
                        )}
                        <div className="tiny muted" style={{ marginTop: 6 }}>作品池包含：待发行单曲、待发行专辑 / EP / 现场专辑 / 混音专辑、限定组合合作单曲、已发行专辑里尚未打单的曲目（可作为先行单曲或后续单曲）。所有作品均为全球同步发行（也进 Oricon 榜并可作连发弹次）；精选集与限定组合见右侧卡片。</div>
                      </div>
                    </div>
                  )}
                </div>

                {/* 日本连发纪录（renpatsu 自动统计） */}
                {pastPlans.length > 0 && (
                  <div className="card">
                    <div className="card-title" style={{ marginBottom: 6 }}>📜 已完成的日本连发企划 <span className="more">最近 {pastPlans.length} 个</span></div>
                    <div className="col" style={{ gap: 8 }}>
                      {pastPlans.map((p) => (
                        <div key={p.id} style={{ background: 'var(--card-2)', borderRadius: 9, padding: '8px 10px' }}>
                          <div className="row wrap between"><b className="small">{p.title}</b><span className="chip">{p.endedReason ?? '已结束'}</span></div>
                          <div className="row wrap" style={{ gap: 4, marginTop: 5 }}>
                            {p.items.map((it, i) => (
                              <span key={it.id} className={`chip ${it.cancelled ? 'red' : it.done ? 'green' : ''}`} title={it.note}>
                                第 {i + 1} 弹《{it.title}》{it.cancelled ? ' 已取消' : it.done ? ' ✅' : ' 未发行'}
                              </span>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="col">
                {/* 卖气 */}
                <div className="card">
                  <div className="card-title" style={{ marginBottom: 6 }}>🎌 日本卖气（売気） <span className="more">精选集热卖 × 伤卖气 · 连发与日本 O 榜名次涨卖气</span></div>
                  <div className="row" style={{ gap: 10 }}>
                    <Avatar look={artist.look} size={44} />
                    <div className="grow">
                      <div className="row wrap" style={{ gap: 6 }}><b>{artist.name}</b><span className="chip" style={{ background: lab.bg, color: lab.color }}>{lab.label}</span><span className="mono b">{Math.round(baiqi)}</span></div>
                      <div style={{ marginTop: 5 }}><Bar value={baiqi} color={lab.color} /></div>
                    </div>
                  </div>
                  <div className="small muted" style={{ marginTop: 8 }}>{lab.desc}</div>
                  <div className="tiny muted" style={{ marginTop: 6 }}>日本新作首两周销量加成 +{Math.round(baiqi * 0.55)}%；日本精选集销量加成 +{Math.round(baiqi * 1.35)}%（发行精选会一次性掉 7–30 点卖气）。日本 O 榜名次越高、去日本巡演/营销/当地合作、连发里程碑都会涨卖气；久无表现会自然回落。</div>
                  <div className="hr-dashed" />
                  <div className="section-label" style={{ marginTop: 0 }}>旗下艺人卖气</div>
                  <div className="col" style={{ gap: 4 }}>
                    {s.artists.map((a) => {
                      const b = japanBaiqiOf(a); const l = baiqiLabel(b);
                      return (
                        <button key={a.id} className="row" style={{ gap: 6, background: a.id === artistId ? 'var(--card-2)' : 'transparent', border: '1px solid var(--line)', borderRadius: 8, padding: '4px 8px', cursor: 'pointer', textAlign: 'left' }} onClick={() => selectArtist(a.id)}>
                          <span className="small grow"><b>{a.name}</b></span>
                          <span className="chip" style={{ background: l.bg, color: l.color }}>{l.label}</span>
                          <span className="mono tiny" style={{ width: 28, textAlign: 'right' }}>{Math.round(b)}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 限定组合 & 精选集 */}
                <div className="card">
                  <div className="card-title" style={{ marginBottom: 6 }}>👥 限定组合 & 精选集 <span className="more">期间限定组队发合作单曲 · 精选集日本大卖但伤卖气</span></div>
                  {(s.units ?? []).filter((u) => u.active || u.memberIds.some((id) => s.artists.some((a) => a.id === id))).slice().reverse().slice(0, 4).map((u) => {
                    const mem = u.memberIds.map((id) => s.artists.find((a) => a.id === id)).filter(Boolean);
                    const left = u.expiresAbsWeek - absWeek;
                    return (
                      <div key={u.id} style={{ background: 'var(--card-2)', borderRadius: 9, padding: '8px 10px', marginBottom: 8 }}>
                        <div className="row wrap between" style={{ gap: 6 }}>
                          <div><b className="small">👥 {u.name}</b> <span className={`chip ${u.active ? 'green' : ''}`}>{u.active ? `活动中 · 剩 ${Math.max(0, left)} 周` : (u.endedReason ?? '已解散')}</span></div>
                          {u.active && <button className="btn tiny ghost" onClick={() => { if (confirm(`提前解散限定组合「${u.name}」？已录制的单曲不受影响。`)) reportResult(perform((d) => disbandUnitAction(d, u.id))); }}>解散</button>}
                        </div>
                        <div className="tiny muted" style={{ marginTop: 3 }}>成员：{mem.map((a) => a!.name).join(' × ')} · 已录制合作单曲 {u.singles.length} 首</div>
                        {u.active && (
                          <div className="row wrap" style={{ gap: 6, marginTop: 6 }}>
                            <button className="btn tiny primary" onClick={() => {
                              const t = window.prompt('限定组合合作单曲标题（留空自动生成）', '');
                              if (t === null) return;
                              reportResult(perform((d) => recordUnitSingleAction(d, u.id, t || undefined)));
                            }}>🎵 录制限定单曲（约 {fmtMoney(unitSongCost)}）</button>
                            <span className="tiny muted">录完进入下方作品池，可排日本连发；单曲全球同步发行并计入 Hot 100。</span>
                          </div>
                        )}
                        {u.singles.length > 0 && (
                          <div className="row wrap" style={{ gap: 4, marginTop: 5 }}>
                            {u.singles.map((pid) => {
                              const pj = s.projects.find((x) => x.id === pid);
                              return pj ? <span key={pid} className="chip gold">🎵《{pj.title}》{pj.status === 'finished' && !(pj.tracks[0] && isTrackSingled(s, pj, pj.tracks[0])) ? ' · 待发行' : ' · 已发行'}</span> : null;
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                  <div className="section-label" style={{ marginTop: 6 }}>组建新的限定组合（2–4 位旗下艺人）</div>
                  <div className="row wrap" style={{ gap: 6, marginBottom: 6 }}>
                    {s.artists.map((a) => {
                      const on = unitMembers.includes(a.id);
                      const busy = (s.units ?? []).some((u) => u.active && u.memberIds.includes(a.id));
                      return <button key={a.id} className={`opt-btn ${on ? 'sel' : ''}`} style={{ opacity: busy ? 0.5 : 1 }} title={busy ? '该艺人已在活动的限定组合中' : ''} onClick={() => { if (busy) return; setUnitMembers((m) => (on ? m.filter((x) => x !== a.id) : (m.length >= 4 ? m : [...m, a.id]))); }}>{on ? '✓ ' : ''}{a.name}</button>;
                    })}
                  </div>
                  <div className="row wrap" style={{ gap: 6, alignItems: 'center' }}>
                    <input className="input small" style={{ width: 150 }} placeholder="组合名（可选）" value={unitName} maxLength={24} onChange={(e) => setUnitName(e.target.value)} />
                    <div className="seg">
                      {[13, 26, 52].map((w) => <button key={w} className={unitWeeks === w ? 'on' : ''} onClick={() => setUnitWeeks(w)}>{w} 周</button>)}
                    </div>
                    <button className="btn small primary" disabled={unitMembers.length < 2 || unitMembers.length > 4} onClick={() => {
                      const res = perform((d) => createUnitAction(d, { name: unitName.trim() || undefined, memberIds: unitMembers, weeks: unitWeeks }));
                      if (reportResult(res)) { setUnitMembers([]); setUnitName(''); }
                    }}>👥 成立限定组合（{unitMembers.length} 人）</button>
                  </div>
                  <div className="tiny muted" style={{ marginTop: 5 }}>组队宣传费约 {fmtMoney(unitFormCost)}（按当前年代价格）· 活动期内可反复录制合作单曲（每首约 {fmtMoney(unitSongCost)}）；成员路人盘与话题叠加，单曲全球同步发行，可排入日本连发。</div>
                  <div className="hr-dashed" />
                  <div className="row wrap between" style={{ gap: 8 }}>
                    <div className="small"><b>📀 精选集（Greatest Hits）</b><div className="tiny muted">把已发行曲目打包成精选：日本极受欢迎（销量随卖气放大），但会掉 7–30 点卖气、媒体评分偏低；同样全球发行，可作为日本连发弹次。</div></div>
                    <button className="btn small" onClick={() => openModal({ type: 'compilation', kind: 'greatest', artistId: artist.id })}>📀 发精选集</button>
                  </div>
                </div>

                {/* 玩法说明 */}
                <div className="card flat">
                  <div className="card-title" style={{ marginBottom: 6 }}>💡 日本企划怎么玩</div>
                  <div className="small muted" style={{ lineHeight: 1.75 }}>
                    <div>① <b>录制作品</b>：在「制作企划」或本页快捷按钮录制单曲 / 专辑 / 现场专辑 / 混音专辑；完成后它们会出现在作品池。</div>
                    <div>② <b>排连发队列</b>：选艺人，把想连着发的作品依次加入队列，设定间隔（推荐 2 周；1 周容易判赶工）与首弹时间。</div>
                    <div>③ <b>自动发行</b>：启动后每周自动发行一弹；同一艺人 {RENPATSU_GAP_WEEKS} 周内连续发行都计入「第 N 弹」，跨过年末/间隔太长会收官。</div>
                    <div>④ <b>冲里程碑</b>：每弹与上一弹比首周销量与质量——持平或上升 → 势头 +1、疲劳回落；下滑或赶工 → 势头 −1、掉日本卖气、涨疲劳。势头不为负时冲到 <b>3 / 6 / 12 弹</b> 引爆：话题、卖气、知名度与销量倍率逐级提高。</div>
                    <div>⑤ <b>现场 / 混音专辑</b>：同样进入 Oricon 专辑榜，也可以作为连发弹次。现场专辑必须由真实巡演的录制场制作（巡演页选定录制场并演完后点「🎤 用录制场制作现场专辑」）；混音专辑是把已发行旧歌拿来重混（不是写新歌），偏流媒体。</div>
                    <div>⑥ <b>卖气与精选</b>：卖气越高，日本新作首周越爆；发精选集在日本大卖但会伤卖气。连发里程碑与 O 榜名次会回补卖气。精选集也是全球作品，可排进连发弹次。</div>
                    <div>⑦ <b>限定组合</b>：把 2–4 位艺人临时组队录制合作单曲（全球发行），录完进入作品池，可当作连发弹次；活动期满自动解散。</div>
                  </div>
                  <div className="row wrap" style={{ gap: 5, marginTop: 8 }}>
                    {RENPATSU_MILESTONES.map((m) => <span key={m} className="chip gold">{m} 弹里程碑</span>)}
                    <span className="chip">推荐间隔 2 周</span>
                    <span className="chip">单曲 / 专辑 / 现场 / 混音 均可连发</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
