/* r59 乐迷社区：公告牌数据吧（追踪贴/预测贴/数据科普/认证纪录）+ 乱斗吃瓜吧（吧友称号/回旋镖/吃瓜）+ 粉圈运营（反黑控评/粉丝打投/粉丝出征）
 * 灵感来自国内欧美乐迷贴吧生态，全部社区、帖子、吧友与称号均为游戏内虚构内容。 */
import React, { useMemo, useState } from 'react';
import { useStore, reportResult } from '../../store';
import { Avatar, Tabs, StatusBadge, fmtMoney, fmtNum, fmtFans, fmtStreams } from '../components';
import {
  CHART_GLOSSARY, NICKNAME_DEFS, activeTrackerReleases, antiBlackStatus, computeArtistNicknames, ensureCommunity,
  fanPushStatus, fanWarCandidates, predictionGradeLabel,
} from '../../game/community';
import { antiBlackAction, fanPushAction, fanWarAction } from '../../game/actions';
import type { CommunityThread, GameState, Release } from '../../game/types';

function badgeText(b?: CommunityThread['badge']): string {
  if (b === 'boom') return '🔥 爆';
  if (b === 'hot') return 'HOT';
  if (b === 'new') return 'NEW';
  if (b === 'pin') return '置顶';
  return '';
}

function releaseKindLabel(r: Release): string {
  if (r.kind === 'single') return '单曲';
  if (r.editionType) return r.editionLabel ?? '特别版本';
  if (r.compilation) return r.compilation.kind === 'greatest' ? '精选集' : '厂牌合辑';
  if (r.category === 'remix') return '混音专辑';
  if (r.category === 'live') return '现场专辑';
  return '专辑';
}

function releasePos(r: Release): number | null {
  return r.kind === 'single' ? r.lastSinglePos : r.lastAlbumPos;
}

function releasePeak(r: Release): number | null {
  return r.kind === 'single' ? r.peakSingle : r.peakAlbum;
}

export function CommunityPage() {
  const { state, perform, openWork } = useStore();
  const [tab, setTab] = useState<'charts' | 'arena' | 'names' | 'ops'>('charts');
  if (!state) return null;
  const s = state;
  const c = ensureCommunity(s);
  const abs = s.date.absWeek;
  const trackers = useMemo(() => activeTrackerReleases(s), [s]);
  const chartThreads = c.threads.filter((t) => t.board === 'charts');
  const arenaThreads = c.threads.filter((t) => t.board === 'arena');
  const predictions = c.predictions.slice(0, 10);
  const boomerangs = [...c.boomerangs].sort((a, b) => b.createdAtAbsWeek - a.createdAtAbsWeek);
  const activeBoomerangs = boomerangs.filter((b) => b.status === 'watching');
  const doneBoomerangs = boomerangs.filter((b) => b.status !== 'watching').slice(0, 8);

  const pushReleases = useMemo(() => s.releases
    .filter((r) => {
      if (!r.launched || r.soldCatalog || r.category === 'dvd') return false;
      const age = s.date.absWeek - r.releaseAbsWeek;
      return age >= 0 && age <= 16;
    })
    .sort((a, b) => b.releaseAbsWeek - a.releaseAbsWeek)
    .slice(0, 8), [s]);
  const warCandidates = useMemo(() => fanWarCandidates(s), [s]);
  const opsArtists = s.artists;

  const act = (fn: () => any, fallback?: string) => { reportResult(perform(fn), fallback); };

  return (
    <div>
      <div className="page-head">
        <div>
          <h2>📣 乐迷社区</h2>
          <div className="sub">公告牌数据吧 × 乱斗吃瓜吧：追踪贴、首周预测开奖、吧友称号、回旋镖与粉圈运营——灵感来自国内欧美乐迷贴吧生态（社区、帖子、吧友与称号均为游戏内虚构）</div>
        </div>
        <div className="grow" />
        <div className="row wrap" style={{ gap: 6 }}>
          <span className="chip">🪃 回旋镖命中 {c.boomerangHits ?? 0}</span>
          <span className="chip green">🛡️ 躲过回旋镖 {c.boomerangDodges ?? 0}</span>
          <span className="chip">📮 帖子 {c.threads.length}</span>
        </div>
      </div>
      <Tabs
        tabs={[
          { id: 'charts', label: `📊 公告牌数据吧 (${chartThreads.length})` },
          { id: 'arena', label: `🎭 乱斗吃瓜吧 (${arenaThreads.length})` },
          { id: 'names', label: '🏷️ 吧友称号' },
          { id: 'ops', label: '🎛️ 粉圈运营' },
        ]}
        value={tab}
        onChange={(v) => setTab(v as any)}
      />

      {tab === 'charts' && (
        <div className="col" style={{ gap: 12 }}>
          <div className="card">
            <div className="card-title">📈 综合追踪贴 <span className="more">最近活跃作品：名次 / 最高 / 销量 / 流媒 / 首周预测</span></div>
            {trackers.length === 0 ? <div className="empty">还没有上线的作品。发行首周后，数据吧会自动为你的作品开综合追踪贴与首周预测开奖。</div> : (
              <div className="grid g2" style={{ gap: 10 }}>
                {trackers.map((r) => {
                  const artist = s.artists.find((a) => a.id === r.artistId) ?? s.alumni.find((a) => a.id === r.artistId);
                  const pos = releasePos(r); const peak = releasePeak(r);
                  const pred = c.predictions.find((p) => p.releaseId === r.id);
                  const age = abs - r.releaseAbsWeek;
                  return (
                    <div key={r.id} className="card flat" style={{ padding: 10 }}>
                      <div className="row between" style={{ gap: 6, alignItems: 'flex-start' }}>
                        <div style={{ minWidth: 0 }}>
                          <b className="small">《{r.title}》</b>
                          <div className="tiny muted">{artist?.name ?? '—'} · {releaseKindLabel(r)} · {r.releaseYear} 年（发行 {age + 1} 周）</div>
                        </div>
                        <button className="btn tiny" onClick={() => openWork(r.id)}>📂 档案</button>
                      </div>
                      <div className="row wrap" style={{ gap: 5, marginTop: 7 }}>
                        <span className={`chip ${pos === 1 ? 'gold' : ''}`}>本周 {pos != null ? `#${pos}` : '未上榜'}</span>
                        <span className="chip">最高 {peak != null ? `#${peak}` : '—'}</span>
                        <span className="chip">在榜 {r.weeksOnChart} 周{r.weeksAtNo1 > 0 ? ` · 冠军 ×${r.weeksAtNo1}` : ''}</span>
                        <span className="chip">累计销量 {fmtNum(r.totalUnits ?? 0)}</span>
                        <span className="chip">播放 {fmtStreams(r.totalStreams ?? 0)}</span>
                      </div>
                      {pred && (
                        <div className="tiny" style={{ marginTop: 7 }}>
                          🔮 吧友预测 <b className="mono">#{pred.predictedLo}–#{pred.predictedHi}</b>（看好度 {pred.hype}%） · {pred.grade ? <b>{predictionGradeLabel(pred.grade)}</b> : <span className="muted">等待首周开奖</span>}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid g2" style={{ gap: 12, alignItems: 'start' }}>
            <div className="card">
              <div className="card-title">🔮 首周预测贴与开奖 <span className="more">发行前自动开盘，首周榜单结算后开奖</span></div>
              {predictions.length === 0 ? <div className="empty">还没有预测贴。下一张作品定档上线时，吧友会先发预测贴。</div> : (
                <div className="col" style={{ gap: 7 }}>
                  {predictions.map((p) => (
                    <div key={p.id} className="list-row" style={{ padding: '7px 0', alignItems: 'flex-start' }}>
                      <div className="grow" style={{ minWidth: 0 }}>
                        <div className="small"><b>《{p.title}》</b> <span className="chip" style={{ fontSize: 10 }}>{p.kind === 'single' ? '单曲' : '专辑'}</span> <span className="tiny muted">{p.artistName}</span></div>
                        <div className="tiny muted" style={{ marginTop: 2 }}>
                          预测 <b className="mono">#{p.predictedLo}–#{p.predictedHi}</b> · 看好度 {p.hype}% · 开贴 {p.createdYear} W{p.createdWeek}
                          {p.grade && <> · 实际 {p.actualPeak != null ? <b className="mono">#{p.actualPeak}</b> : <b>未上榜</b>}{p.actualUnits != null ? ` · 首周约 ${fmtNum(p.actualUnits)}` : ''}</>}
                        </div>
                      </div>
                      <span className={`chip ${p.grade === 'god' || p.grade === 'dark' ? 'green' : p.grade === 'face' ? 'red' : p.grade ? 'gold' : ''}`}>{predictionGradeLabel(p.grade)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="card">
              <div className="card-title">📌 置顶科普：B 榜常识速查 <span className="more">“现在缺乏榜单常识的人好多……”</span></div>
              <div className="col" style={{ gap: 6 }}>
                {CHART_GLOSSARY.map((g) => (
                  <div key={g.term} className="small" style={{ lineHeight: 1.6 }}>
                    <b>{g.term}</b>：<span className="muted">{g.desc}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="section-label">📊 数据吧热帖（{chartThreads.length}）</div>
          {chartThreads.length === 0 ? <div className="empty">数据吧暂时没有新帖。推进几周、发片打榜后，这里会热闹起来。</div> : (
            <div className="col" style={{ gap: 9 }}>
              {chartThreads.map((t) => <ThreadCard key={t.id} t={t} onOpen={openWork} exists={(id) => s.releases.some((r) => r.id === id)} />)}
            </div>
          )}
        </div>
      )}

      {tab === 'arena' && (
        <div className="col" style={{ gap: 12 }}>
          <div className="card">
            <div className="card-title">🪃 回旋镖观察名单 <span className="more">纵容粉丝出征对家后：26 周内自家同类型新作若打不过对家最高名次，回旋镖就会命中</span></div>
            {activeBoomerangs.length === 0 && doneBoomerangs.length === 0 && <div className="empty">还没有回旋镖。在「粉圈运营」里对榜上的对手发起一次粉丝出征，就会开始观察。</div>}
            {activeBoomerangs.length > 0 && (
              <div className="col" style={{ gap: 7, marginBottom: doneBoomerangs.length ? 10 : 0 }}>
                {activeBoomerangs.map((b) => (
                  <div key={b.id} className="list-row" style={{ padding: '7px 0', alignItems: 'flex-start' }}>
                    <span className="chip gold">⏳ 观察中 · 剩 {Math.max(0, b.expiresAbsWeek - abs)} 周</span>
                    <div className="grow" style={{ minWidth: 0 }}>
                      <div className="small">粉丝曾出征 <b>《{b.targetTitle}》</b>（{b.targetArtist}，最高 <b className="mono">#{b.targetPeak}</b>）以抬高《{b.sourceTitle}》</div>
                      <div className="tiny muted">触发条件：接下来 26 周内，自家新{b.kind === 'single' ? '单曲' : '专辑'}最高名次低于 #{b.targetPeak} 或未进榜。回旋镖命中会掉公众口碑 / 粉圈口碑、涨黑红话题。</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {doneBoomerangs.length > 0 && (
              <>
                <div className="tiny muted b" style={{ marginBottom: 4 }}>已结算</div>
                <div className="col" style={{ gap: 5 }}>
                  {doneBoomerangs.map((b) => (
                    <div key={b.id} className="row wrap" style={{ gap: 6, alignItems: 'center' }}>
                      <span className={`chip ${b.status === 'hit' ? 'red' : b.status === 'dodged' ? 'green' : ''}`}>{b.status === 'hit' ? '🪃 回旋镖命中' : b.status === 'dodged' ? '🛡️ 躲过一劫' : '⌛ 已过期'}</span>
                      <span className="tiny">曾嘲《{b.targetTitle}》#{b.targetPeak} → 新作最高 {b.status === 'hit' ? '不如对家' : b.status === 'dodged' ? '守住了' : '未发行'}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="section-label">🎭 乱斗吧热帖（{arenaThreads.length}）</div>
          {arenaThreads.length === 0 ? <div className="empty">乱斗吧暂时风平浪静。发片、拿称号、粉丝出征或触发回旋镖后，这里会出现热帖。</div> : (
            <div className="col" style={{ gap: 9 }}>
              {arenaThreads.map((t) => <ThreadCard key={t.id} t={t} onOpen={openWork} exists={(id) => s.releases.some((r) => r.id === id)} />)}
            </div>
          )}
        </div>
      )}

      {tab === 'names' && (
        <div className="col" style={{ gap: 12 }}>
          <div className="notice">🏷️ <b>吧友称号（数据梗）</b>：依据真实生涯数据自动生成，纯属吧友玩梗，不是人身攻击，也不影响游戏数值。称号会随新成绩自动更新；新称号出现时，乱斗吧还会专门开帖。</div>
          <div className="card">
            <div className="card-title">🎤 旗下艺人称号 <span className="more">基于单曲 / 专辑榜、销量、流媒与社区事件</span></div>
            {s.artists.length === 0 ? <div className="empty">还没有签约艺人。</div> : (
              <div className="grid g2" style={{ gap: 10 }}>
                {s.artists.map((a) => {
                  const labels = c.nicknames[a.id]?.labels ?? computeArtistNicknames(s, a);
                  return (
                    <div key={a.id} className="card flat" style={{ padding: 10 }}>
                      <div className="row" style={{ gap: 9, alignItems: 'center' }}>
                        <Avatar look={a.look} size={38} />
                        <div className="grow" style={{ minWidth: 0 }}>
                          <div className="row wrap" style={{ gap: 5, alignItems: 'center' }}><b className="small">{a.name}</b><StatusBadge artist={a} small /></div>
                          <div className="tiny muted">知名度 {Math.round(a.fame)} · 粉丝 {fmtFans(a.fans)}（死忠 {fmtFans(a.diehardFans)}）· 话题 {Math.round(a.buzz ?? 0)}</div>
                        </div>
                      </div>
                      <div className="row wrap" style={{ gap: 5, marginTop: 8 }}>
                        {labels.length === 0 ? <span className="tiny muted">暂无称号——继续冲榜、攒销量 / 流媒，吧友迟早会给你起一个。</span> : labels.map((l) => {
                          const def = NICKNAME_DEFS.find((d) => d.label === l);
                          return <span key={l} className="chip gold" title={def?.desc ?? ''}>{l}</span>;
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          <div className="card">
            <div className="card-title">📖 称号图鉴 <span className="more">共 {NICKNAME_DEFS.length} 种数据梗</span></div>
            <div className="grid g2" style={{ gap: 7 }}>
              {NICKNAME_DEFS.map((d) => (
                <div key={d.label} className="small" style={{ lineHeight: 1.55 }}>
                  <span className="chip gold" style={{ fontSize: 10 }}>{d.label}</span> <span className="muted">{d.desc}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'ops' && (
        <div className="col" style={{ gap: 12 }}>
          <div className="notice">🎛️ <b>粉圈运营是双刃剑</b>：反黑控评能减轻负面口碑损伤；粉丝打投短期拉销量 / 流媒但可能被扒账目；纵容粉丝出征能制造热度与黑红话题，但会掉口碑，并可能在 26 周内触发回旋镖。花费计入公司成本，操作立即生效。</div>

          <div className="card">
            <div className="card-title">🛡️ 反黑控评 <span className="more">花费支持反黑站：6 周内丑闻 / 翻车事件的负面口碑损伤 -35%，粉圈口碑 +1.2、话题 +5（冷却 4 周）</span></div>
            {opsArtists.length === 0 ? <div className="empty">还没有签约艺人。</div> : (
              <div className="col" style={{ gap: 7 }}>
                {opsArtists.map((a) => {
                  const st = antiBlackStatus(s, a.id);
                  return (
                    <div key={a.id} className="list-row" style={{ alignItems: 'center' }}>
                      <Avatar look={a.look} size={34} />
                      <div className="grow" style={{ minWidth: 0 }}>
                        <div className="small"><b>{a.name}</b> <span className="tiny muted">粉圈口碑 {Math.round(a.fandomRep ?? 55)} · 公众口碑 {Math.round(a.publicRep ?? 55)} · 话题 {Math.round(a.buzz ?? 20)}</span></div>
                        <div className="tiny muted">
                          {st.activeLeft > 0 ? <span style={{ color: 'var(--good)' }}>🛡️ 反黑保护中，剩余 {st.activeLeft} 周</span> : st.ok ? <>花费 <b className="mono">{fmtMoney(st.cost, false)}</b> · 安排控评组 6 周</> : <span style={{ color: 'var(--bad)' }}>{st.error}</span>}
                        </div>
                      </div>
                      <button className="btn small" disabled={!st.ok} title={st.ok ? '' : st.error} onClick={() => act(() => antiBlackAction(s, a.id))}>🛡️ 组织反黑控评（{fmtMoney(st.cost)}）</button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="card">
            <div className="card-title">📣 粉丝打投冲榜 <span className="more">后援会集资 + 公司配资：2 周销量 ×1.16、流媒体 ×1.10、热度 +8；发片 16 周内可用，每张最多 3 轮；轮次越多越可能被扒账目</span></div>
            {pushReleases.length === 0 ? <div className="empty">最近 16 周没有在宣传期的作品可打投（已售曲库 / 影像作品 / 未发行作品不参与）。</div> : (
              <div className="col" style={{ gap: 7 }}>
                {pushReleases.map((r) => {
                  const st = fanPushStatus(s, r.id);
                  const artist = s.artists.find((a) => a.id === r.artistId) ?? s.alumni.find((a) => a.id === r.artistId);
                  return (
                    <div key={r.id} className="list-row" style={{ alignItems: 'center' }}>
                      <div className="grow" style={{ minWidth: 0 }}>
                        <div className="small"><b>《{r.title}》</b> <span className="chip" style={{ fontSize: 10 }}>{releaseKindLabel(r)}</span> <span className="tiny muted">{artist?.name ?? '—'} · 本周 {releasePos(r) != null ? `#${releasePos(r)}` : '未上榜'} · 热度 {Math.round(r.heat)}</span></div>
                        <div className="tiny muted">
                          已打投 {st.uses}/{st.maxUses} 轮 · 被扒风险 <b style={{ color: st.exposeChance >= 32 ? 'var(--bad)' : 'inherit' }}>{st.exposeChance}%</b> · 花费 <b className="mono">{fmtMoney(st.cost, false)}</b>
                          {!st.ok && <> · <span style={{ color: 'var(--bad)' }}>{st.error}</span></>}
                        </div>
                      </div>
                      <button className="btn small" disabled={!st.ok} title={st.ok ? '' : st.error} onClick={() => act(() => fanPushAction(s, r.id))}>📣 发起打投（{fmtMoney(st.cost)}）</button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="card">
            <div className="card-title">🔥 纵容粉丝出征（对线） <span className="more">让营销号联动大粉，出征最新榜单上排在自己前面的对手：热度 +10、本周销量 ×1.08、话题 +12；公众口碑 -1.2、粉圈口碑 -0.3；每张作品限一次，并埋下回旋镖</span></div>
            {warCandidates.length === 0 ? <div className="empty">当前没有可出征的目标：需要一张已上线、最新榜单排在第 2–20 名、且上面有对手作品的单曲 / 专辑。</div> : (
              <div className="col" style={{ gap: 7 }}>
                {warCandidates.map((w) => (
                  <div key={w.release.id} className="list-row" style={{ alignItems: 'center' }}>
                    <div className="grow" style={{ minWidth: 0 }}>
                      <div className="small"><b>《{w.release.title}》</b> <span className="chip" style={{ fontSize: 10 }}>本周 #{releasePos(w.release)}</span> <span className="tiny muted">{w.artist.name}</span></div>
                      <div className="tiny muted">目标：排在前面的《{w.target.title}》（{w.target.artist} · {w.target.labelName}，最高 <b className="mono">#{w.target.pos}</b>）· 花费 <b className="mono">{fmtMoney(w.cost, false)}</b> · ⚠️ 26 周内自家同类型新作若打不过 #{w.target.pos} 会触发回旋镖</div>
                    </div>
                    <button className="btn small" onClick={() => {
                      if (confirm(`纵容 ${w.artist.name} 粉丝出征《${w.target.title}》（#${w.target.pos}）？\n\n· 花费 ${fmtMoney(w.cost, false)}\n· 热度 +10、本周销量 ×1.08、话题 +12\n· 公众口碑 -1.2、粉圈口碑 -0.3\n· 若 26 周内自家同类型新作最高名次不如 #${w.target.pos}，将触发回旋镖（负面口碑 + 黑红话题）`)) {
                        act(() => fanWarAction(s, w.artist.id, w.release.id));
                      }
                    }}>🔥 纵容粉丝出征（{fmtMoney(w.cost)}）</button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function ThreadCard({ t, onOpen, exists }: { t: CommunityThread; onOpen: (id: string) => void; exists: (id: string) => boolean }) {
  const btxt = badgeText(t.badge);
  return (
    <div className="card flat" style={{ padding: 12 }}>
      <div className="row wrap" style={{ gap: 6, alignItems: 'center' }}>
        {btxt && <span className={`chip ${t.badge === 'boom' ? 'red' : t.badge === 'hot' ? 'gold' : ''}`} style={{ fontSize: 10 }}>{btxt}</span>}
        <b className="small" style={{ flex: '1 1 240px' }}>{t.title}</b>
      </div>
      <div className="tiny muted" style={{ marginTop: 3 }}>{t.author} · {t.year} 年第 {t.week} 周 · 回复 {fmtNum(t.replies)} · 浏览 {fmtNum(t.views)}{t.releaseId && exists(t.releaseId) && <> · <span className="link" onClick={() => onOpen(t.releaseId!)}>📂 作品档案</span></>}</div>
      <div className="small" style={{ marginTop: 6, lineHeight: 1.65 }}>{t.body.replace(/\*\*/g, '')}</div>
      {t.replyPreview && t.replyPreview.length > 0 && (
        <div className="col" style={{ gap: 4, marginTop: 7 }}>
          {t.replyPreview.map((r, i) => (
            <div key={i} className="tiny muted" style={{ paddingLeft: 9, borderLeft: '2px solid var(--line)' }}>💬 {r}</div>
          ))}
        </div>
      )}
    </div>
  );
}

void ({} as GameState | undefined);
