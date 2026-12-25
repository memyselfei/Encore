/* r60 乐迷论坛（ATRL 风格）/ r61 深度化：Charts & Sales × Base
 * Charts & Sales：Receipts 追踪贴、Billboard 周榜讨论楼、ATRL Official Chart Top 10、Your Top Ten 会员榜、HDD 销量预测、Rate 2.0 结果卡、置顶速查、夺冠/卡二/认证/对手追踪帖
 * Base：Fan Bases 艺人粉丝楼、Rate 评分企划 2.0（逐曲评分 / 选票数 / 11 分与 0 分票）、Receipts 数据标签、反噬观察（回旋镖）与讨论热帖
 * 年度：Best Of / Grammys 年度盘点（AOTY / ROTY / SOTY / Best New Artist，第 52 周结算）
 * 粉丝运营：公关维护、粉丝应援冲榜、Base 论战（粉丝对线，高风险）。全部论坛、帖子、会员 ID、标签与事件均为游戏内虚构内容。 */
import React, { useMemo, useState } from 'react';
import { useStore, reportResult } from '../../store';
import { Avatar, Tabs, StatusBadge, Bar, fmtMoney, fmtNum, fmtPoints, fmtFans, fmtStreams } from '../components';
import {
  CHART_GLOSSARY, NICKNAME_DEFS, activeSurvivors, activeTrackerReleases, antiBlackStatus, artistFanBases, computeArtistNicknames, ensureCommunity,
  fanPushStatus, fanWarCandidates, predictionGradeLabel, survivorSaveAction, teaAction, weeklyBillboardTop, weeklyOfficialChart, weeklyYTT,
} from '../../game/community';
import { antiBlackAction, fanPushAction, fanWarAction } from '../../game/actions';
import { radioRepOf } from '../../game/artists';
import type { CommunityThread, Release } from '../../game/types';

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
  const ytt = useMemo(() => weeklyYTT(s), [s]);
  const billboard = useMemo(() => weeklyBillboardTop(s), [s]);
  const official = useMemo(() => weeklyOfficialChart(s), [s]);
  const attacks = (c.tea ?? []).slice(0, 4);
  const survivors = useMemo(() => activeSurvivors(s), [s]);
  const fanbases = useMemo(() => artistFanBases(s), [s]);
  const radioRows = useMemo(() => s.artists.map((a) => ({ a, rr: radioRepOf(a) })).sort((x, y) => y.rr - x.rr).slice(0, 8), [s]);
  const rateEntries = useMemo(() => Object.entries(c.rates ?? {})
    .map(([relId, info]) => ({ rel: s.releases.find((r) => r.id === relId), info }))
    .filter((x): x is { rel: Release; info: NonNullable<typeof c.rates>[string] } => !!x.rel)
    .sort((a, b) => (b.info.updatedAbsWeek ?? 0) - (a.info.updatedAbsWeek ?? 0) || b.info.score - a.info.score)
    .slice(0, 5), [s, c]);
  const latestBestOf = useMemo(() => [...(c.bestOf ?? [])].sort((a, b) => b.year - a.year)[0], [c]);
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
          <h2>📣 乐迷论坛</h2>
          <div className="sub">Charts &amp; Sales × Base（ATRL 深度版）：Billboard 周榜楼、HDD 销量预测、ATRL Official Chart / Your Top Ten、Rate 2.0 逐曲评分、Best Of / Grammys 年度盘点、Fan Bases、Receipts 档案与粉丝应援——论坛、帖子、会员与标签均为游戏内虚构</div>
        </div>
        <div className="grow" />
        <div className="row wrap" style={{ gap: 6 }}>
          <span className="chip">🪃 反噬命中 {c.boomerangHits ?? 0}</span>
          <span className="chip green">🛡️ 躲过反噬 {c.boomerangDodges ?? 0}</span>
          <span className="chip">📮 帖子 {c.threads.length}</span>
        </div>
      </div>
      <Tabs
        tabs={[
          { id: 'charts', label: `📊 Charts & Sales (${chartThreads.length})` },
          { id: 'arena', label: `💬 Base (${arenaThreads.length})` },
          { id: 'names', label: '🏷️ Receipts 档案' },
          { id: 'ops', label: '🎛️ 粉丝运营' },
        ]}
        value={tab}
        onChange={(v) => setTab(v as any)}
      />

      {tab === 'charts' && (
        <div className="col" style={{ gap: 12 }}>
          <div className="card">
            <div className="card-title">📈 Receipts 追踪贴 <span className="more">最近活跃作品：名次 / 最高 / 销量 / 流媒 / Rate 均分 / 首周预测</span></div>
            {trackers.length === 0 ? <div className="empty">还没有上线的作品。发行首周后，Charts &amp; Sales 会自动为你的作品开 Receipts 追踪贴与首周预测楼。</div> : (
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
                        {c.rates?.[r.id] && <span className="chip gold">Rate 均分 {c.rates[r.id].score.toFixed(1)}/10</span>}
                      </div>
                      {pred && (
                        <div className="tiny" style={{ marginTop: 7 }}>
                          🔮 会员预测 <b className="mono">#{pred.predictedLo}–#{pred.predictedHi}</b>{pred.predictedUnitsLo != null ? <> · HDD 销量 <b className="mono">{fmtNum(pred.predictedUnitsLo)}–{fmtNum(pred.predictedUnitsHi ?? 0)}</b></> : null}（看好度 {pred.hype}%） · {pred.grade ? <b>{predictionGradeLabel(pred.grade)}</b> : <span className="muted">等待首周揭晓</span>}
                          {pred.unitsGrade && <span className={`chip ${pred.unitsGrade === 'hit' ? 'green' : pred.unitsGrade === 'over' ? 'gold' : 'red'}`} style={{ fontSize: 10, marginLeft: 5 }}>HDD {pred.unitsGrade === 'hit' ? '销量命中' : pred.unitsGrade === 'over' ? '销量高于预测' : '销量低于预测'}</span>}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* r61：本周 Billboard 周榜讨论楼 */}
          <div className="card">
            <div className="card-title">📌 Billboard 周榜讨论楼 <span className="more">{billboard.weekLabel} · 周榜、销量与纪录集中一楼（ATRL Charts &amp; Sales 版规：预测与争论移步 Base）</span></div>
            {!billboard.settled ? <div className="empty">等待本周榜单结算：推进一周后，Charts &amp; Sales 会在这里贴出 Hot 100 与 Billboard 200 的 Top 10。</div> : (
              <div className="grid g2" style={{ gap: 14 }}>
                {[{ name: 'Hot 100', rows: billboard.singles, single: true }, { name: 'Billboard 200', rows: billboard.albums, single: false }].map((col) => (
                  <div key={col.name}>
                    <div className="section-label" style={{ marginTop: 0 }}>{col.name} Top 10</div>
                    {col.rows.length === 0 ? <div className="tiny muted">暂无本周数据。</div> : (
                      <div className="col" style={{ gap: 3 }}>
                        {col.rows.map((row) => (
                          <div key={`${col.name}-${row.id}-${row.pos}`} className={`row wrap ${row.isPlayer ? 'b' : ''}`} style={{ gap: 6, padding: '2px 0', alignItems: 'center' }}>
                            <span className="mono b" style={{ width: 28 }}>#{row.pos}</span>
                            <span className="small" style={{ flex: '1 1 140px', minWidth: 0 }}>{row.isPlayer && <span className="chip red" style={{ fontSize: 9, padding: '0 4px', marginRight: 4 }}>你的厂牌</span>}<b>{row.title}</b> <span className="tiny muted">{row.artist}</span></span>
                            <span className="tiny muted">{row.lastPos == null ? 'NEW' : row.lastPos > row.pos ? `↑${row.lastPos - row.pos}` : row.lastPos < row.pos ? `↓${row.pos - row.lastPos}` : '—'}</span>
                            <span className="tiny muted mono">{fmtPoints(row.points)} 点</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
            <div className="tiny muted" style={{ marginTop: 8 }}>版规速记：周榜集中一楼、请附来源；流媒里程碑只发 1 亿 / 5 亿 / 每 10 亿；销量每 5 万可发；小市场成绩与重复帖会被合并；首周预测与销量争论请移步 Base。</div>
          </div>

          {/* r61：ATRL Official Chart / Your Top Ten */}
          <div className="grid g2" style={{ gap: 12, alignItems: 'start' }}>
            <div className="card">
              <div className="card-title">🏆 ATRL Official Chart · 本周 Top 10 <span className="more">ChartFM 风格：会员个人榜汇总（本周 Hot 100 + 会员票数），可能与 Billboard 名次不同</span></div>
              {official.length === 0 ? <div className="empty">本周还没有 Official Chart 数据：榜单结算后会员会提交个人周榜并汇总 Top 10。</div> : (
                <div className="col" style={{ gap: 5 }}>
                  {official.map((x) => (
                    <div key={`${x.rank}-${x.title}`} className="list-row" style={{ padding: '4px 0' }}>
                      <span className="mono b" style={{ width: 24 }}>{x.rank}</span>
                      <div className="grow" style={{ minWidth: 0 }}>
                        <div className="small">{x.isPlayer && <span className="chip red" style={{ fontSize: 9, padding: '0 4px', marginRight: 4 }}>你的厂牌</span>}<b>{x.title}</b> <span className="tiny muted">{x.artist}</span></div>
                        <div className="tiny muted">Billboard #{x.billboardPos} · 会员投票 {x.votes} 人</div>
                      </div>
                      <span className="mono small">{x.points.toFixed(1)} 分</span>
                    </div>
                  ))}
                </div>
              )}
              <div className="tiny muted" style={{ marginTop: 6 }}>Your Top Ten 版规：每位会员最多 2 个活跃个人榜，需定期更新（4 周不更新可被他人接手）；仅发布榜单更新与评论，不刷屏。</div>
            </div>
            <div className="card">
              <div className="card-title">🎵 Your Top Ten · 旗下单曲会员榜 <span className="more">按本周名次 / 热度 / 电台 / 流媒汇总的本厂牌 Top 5</span></div>
              {ytt.length === 0 ? <div className="empty">最近 26 周还没有上线的单曲。发行首周后会员榜就会收录。</div> : (
                <div className="col" style={{ gap: 6 }}>
                  {ytt.map((x, i) => (
                    <div key={x.releaseId} className="list-row" style={{ padding: '5px 0' }}>
                      <span className="mono b" style={{ width: 22 }}>{i + 1}</span>
                      <div className="grow" style={{ minWidth: 0 }}>
                        <div className="small"><b>《{x.title}》</b> <span className="tiny muted">{x.artistName}</span></div>
                        <div className="tiny muted">本周 {x.pos != null ? `#${x.pos}` : '未上榜'} · 会员票数 {x.votes}</div>
                      </div>
                      <span className="mono small">{x.points.toFixed(1)} 分</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid g2" style={{ gap: 12, alignItems: 'start' }}>
            <div className="col" style={{ gap: 12 }}>
              <div className="card">
                <div className="card-title">🔮 Hot 100 / Billboard 200 首周预测（HDD Early） <span className="more">Charts &amp; Sales 数据帖：名次区间 + HDD 首周销量区间；结算后揭晓并标注销量是否命中</span></div>
                {predictions.length === 0 ? <div className="empty">还没有预测帖。下一张作品定档上线时，Charts &amp; Sales 会先开预测楼。</div> : (
                  <div className="col" style={{ gap: 7 }}>
                    {predictions.map((p) => (
                      <div key={p.id} className="list-row" style={{ padding: '7px 0', alignItems: 'flex-start' }}>
                        <div className="grow" style={{ minWidth: 0 }}>
                          <div className="small"><b>《{p.title}》</b> <span className="chip" style={{ fontSize: 10 }}>{p.kind === 'single' ? '单曲' : '专辑'}</span> <span className="tiny muted">{p.artistName}</span></div>
                          <div className="tiny muted" style={{ marginTop: 2 }}>
                            预测 <b className="mono">#{p.predictedLo}–#{p.predictedHi}</b>{p.predictedUnitsLo != null ? <> · HDD 销量 <b className="mono">{fmtNum(p.predictedUnitsLo)}–{fmtNum(p.predictedUnitsHi ?? 0)}</b></> : null} · 看好度 {p.hype}% · 发帖 {p.createdYear} W{p.createdWeek}
                            {p.grade && <> · 实际 {p.actualPeak != null ? <b className="mono">#{p.actualPeak}</b> : <b>未上榜</b>}{p.actualUnits != null ? ` · 首周约 ${fmtNum(p.actualUnits)}` : ''}</>}
                          </div>
                        </div>
                        <div className="col" style={{ alignItems: 'flex-end', gap: 3 }}>
                          <span className={`chip ${p.grade === 'god' || p.grade === 'dark' ? 'green' : p.grade === 'face' ? 'red' : p.grade ? 'gold' : ''}`}>{predictionGradeLabel(p.grade)}</span>
                          {p.unitsGrade && <span className={`chip ${p.unitsGrade === 'hit' ? 'green' : p.unitsGrade === 'over' ? 'gold' : 'red'}`} style={{ fontSize: 10 }}>HDD {p.unitsGrade === 'hit' ? '销量命中' : p.unitsGrade === 'over' ? '高于预测' : '低于预测'}</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="card">
                <div className="card-title">🏆 ATRL Best Of / Grammys 年度盘点 <span className="more">每年第 52 周结算：会员票选 AOTY / ROTY / SOTY / Best New Artist（仿 ATRL Best Of 年度帖与 Grammys 分类提名）</span></div>
                {!latestBestOf ? <div className="empty">还没有年度盘点：每年第 52 周榜单结算后，Base 会自动开【Best Of 年份】年度帖，评选年度专辑 / 年度单曲 / 年度歌曲 / 最佳新人，并与对手厂牌的年度代表对比。</div> : (
                  <>
                    <div className="row wrap" style={{ gap: 6, marginBottom: 8 }}>
                      <span className="chip gold">Best Of {latestBestOf.year}</span>
                      <span className={`chip ${latestBestOf.playerWins > 0 ? 'green' : ''}`}>你的厂牌获奖 {latestBestOf.playerWins} 项</span>
                    </div>
                    <div className="col" style={{ gap: 6 }}>
                      {latestBestOf.picks.map((p) => (
                        <div key={p.category} className="list-row" style={{ padding: '6px 0', alignItems: 'flex-start' }}>
                          <span className="chip" style={{ fontSize: 10, minWidth: 118, justifyContent: 'center' }}>{p.category}</span>
                          <div className="grow" style={{ minWidth: 0 }}>
                            <div className="small">{p.isPlayer && <span className="chip gold" style={{ fontSize: 9, padding: '0 4px', marginRight: 4 }}>你的厂牌</span>}<b>《{p.title}》</b> <span className="tiny muted">{p.artist} · {p.score.toFixed(1)} 分</span></div>
                            <div className="tiny muted">{p.note}</div>
                          </div>
                          {p.isPlayer && p.releaseId && <button className="btn tiny" onClick={() => openWork(p.releaseId!)}>📂 作品</button>}
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
            <div className="col" style={{ gap: 12 }}>
              {/* r64：电台口碑 / US Airplay 讨论楼（论坛研究：ATRL US Airplay Discussion + adds + callout + payola） */}
              <div className="card">
                <div className="card-title">📻 电台口碑 / US Airplay 讨论楼 <span className="more">ATRL「US Airplay Discussion」风格：节目总监、Adds 与听众测试（callout）怎么看你家艺人</span></div>
                {radioRows.length === 0 ? <div className="empty">签约艺人后，这里会显示电台口碑排行。</div> : (
                  <div className="col" style={{ gap: 6 }}>
                    {radioRows.map(({ a, rr }) => (
                      <div key={a.id}>
                        <div className="row between small"><span><b>{a.name}</b>{a.radioBanWeeks ? ` · 📵 电台封杀 ${Math.ceil(a.radioBanWeeks)} 周` : ''}</span><span className="mono">{Math.round(rr)}</span></div>
                        <Bar value={rr} color={rr >= 65 ? '#2f6f68' : rr < 35 ? '#b5442c' : '#3b6fb0'} thin />
                      </div>
                    ))}
                  </div>
                )}
                <div className="tiny muted" style={{ marginTop: 6 }}>电台口碑（0–100，默认 50）≠ 公众口碑：它是 DJ / 节目总监 / focus group 听众对艺人新作的信任度。影响电台 momentum、拍台加播与有机加播、电台播放量。电台节目、热门单曲与现场实力会积累；Payola、电台封杀、丑闻与失言会下跌；久无电台经营会缓慢回归 50。</div>
              </div>
              <div className="card">
                <div className="card-title">📌 置顶速查：Charts &amp; Sales × Base <span className="more">ATRL 风格论坛：数据帖讲来源，预测与争论去 Base</span></div>
                <div className="col" style={{ gap: 6, maxHeight: 420, overflowY: 'auto' }}>
                  {CHART_GLOSSARY.map((g) => (
                    <div key={g.term} className="small" style={{ lineHeight: 1.6 }}>
                      <b>{g.term}</b>：<span className="muted">{g.desc}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="card">
                <div className="card-title">🎤 Rate 评分企划 2.0 · 最近结果 <span className="more">1–10 分制（0.1 小数，可投 1 首 11 分 / 5 首 0 分）：专辑均分 + 逐曲评分 + 有效选票数</span></div>
                {rateEntries.length === 0 ? <div className="empty">还没有完成的 Rate：专辑上线次周会自动结算逐曲评分。</div> : (
                  <div className="col" style={{ gap: 8 }}>
                    {rateEntries.map(({ rel, info }) => (
                      <div key={rel.id} className="card flat" style={{ padding: '8px 10px' }}>
                        <div className="row wrap" style={{ gap: 6, alignItems: 'center' }}>
                          <b className="small">《{rel.title}》</b>
                          <span className="chip gold">{info.score.toFixed(1)} / 10</span>
                          {info.ballots != null && <span className="chip">有效选票 {info.ballots}</span>}
                          <span className="grow" />
                          <button className="btn tiny" onClick={() => openWork(rel.id)}>📂 专辑</button>
                        </div>
                        <div className="tiny muted" style={{ marginTop: 3 }}>
                          {info.topTrack ? <>最高《{info.topTrack}》<b>{info.topScore?.toFixed(1)}</b>（{info.trackScores?.find((x) => x.title === info.topTrack)?.special === '11' ? '收获 11 分票' : '全场最佳'}） · 最低《{info.lowTrack}》<b>{info.lowScore?.toFixed(1)}</b>（{info.trackScores?.find((x) => x.title === info.lowTrack)?.special === '0' ? '收到 0 分票' : '全场垫底'}）</> : <>会员均分 {info.score.toFixed(1)} / 10（旧版 Rate 记录）</>}
                        </div>
                        {info.trackScores && info.trackScores.length > 0 && (
                          <div className="row wrap" style={{ gap: 4, marginTop: 5 }}>
                            {info.trackScores.slice(0, 6).map((ts) => (
                              <span key={ts.trackId} className={`chip ${ts.filler ? 'red' : ts.score >= info.score ? 'green' : ''}`} style={{ fontSize: 10 }} title={ts.filler ? '量产 filler：Rate 里被会员重点打低分' : ''}>
                                {ts.title} {ts.score.toFixed(1)}{ts.special === '11' ? ' · 11' : ts.special === '0' ? ' · 0' : ''}
                              </span>
                            ))}
                            {info.trackScores.length > 6 && <span className="chip" style={{ fontSize: 10 }}>… 共 {info.trackScores.length} 首</span>}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="section-label">📊 Charts &amp; Sales 热帖（{chartThreads.length}）</div>
          {chartThreads.length === 0 ? <div className="empty">Charts &amp; Sales 暂时没有新帖。推进几周、发片打榜后，这里会热闹起来。</div> : (
            <div className="col" style={{ gap: 9 }}>
              {chartThreads.map((t) => <ThreadCard key={t.id} t={t} onOpen={openWork} exists={(id) => s.releases.some((r) => r.id === id)} />)}
            </div>
          )}
        </div>
      )}

      {tab === 'arena' && (
        <div className="col" style={{ gap: 12 }}>
          <div className="notice">💬 <b>Base 是 ATRL 的粉丝讨论版</b>：Fan Bases 艺人粉丝楼、Rate 评分企划（1–10 分制、可投 11 / 0 分特殊票）、Receipts 数据标签与预测争论都在这里发生；下方热帖按时间倒序排列，随每周结算自动同步。</div>
          {/* r64：论坛新玩法——Insider Tea 爆料茶楼 + ATRL Games Album Survivor */}
          <div className="grid g2" style={{ gap: 10 }}>
            <div className="card">
              <div className="card-title">🔮 Insider Tea · 爆料茶楼 <span className="more">ATRL Base「insider tea / 遛粉」文化：匿名内幕号放料，官方回应决定走向</span></div>
              {attacks.length === 0 ? <div className="empty">目前没有活跃爆料。已完工但未定档的企划有概率被匿名内幕号盯上——年末发片季尤其热闹。</div> : (
                <div className="col" style={{ gap: 8 }}>
                  {attacks.map((t) => {
                    const open = t.status === 'open';
                    const statusTxt: Record<string, string> = {
                      open: '待回应', confirmed: '已官宣确认', teased: '暧昧遛粉中', denied: '已辟谣否认', ignored: '冷处理中',
                      fulfilled: '爆料成真', backfired: '遛粉反噬', reversed: '辟谣被打脸', expired: '自然过期',
                    };
                    return (
                      <div key={t.id} className="card flat" style={{ padding: 9 }}>
                        <div className="row wrap" style={{ gap: 5, alignItems: 'center' }}>
                          <b className="small">《{t.projectTitle}》· {t.artistName}</b>
                          <span className={`chip ${t.status === 'backfired' || t.status === 'reversed' ? 'red' : t.status === 'fulfilled' || t.status === 'confirmed' ? 'green' : t.status === 'open' ? 'gold' : ''}`}>{statusTxt[t.status] ?? t.status}</span>
                          {open && <span className="tiny muted">承诺期：剩 {Math.max(0, t.expiresAbsWeek - abs)} 周</span>}
                        </div>
                        <div className="tiny muted" style={{ marginTop: 4, lineHeight: 1.55 }}>{t.claim}</div>
                        {open && (
                          <div className="row wrap" style={{ gap: 4, marginTop: 7 }}>
                            <button className="btn tiny primary" onClick={() => act(() => teaAction(s, t.id, 'confirm'))} title="项目预热 +8、话题 +5；若到期未发会被嘲遛粉">✅ 官宣确认</button>
                            <button className="btn tiny" onClick={() => act(() => teaAction(s, t.id, 'tease'))} title="项目预热 +4、话题 +6；到期未发会反噬">👀 暧昧遛粉</button>
                            <button className="btn tiny" onClick={() => act(() => teaAction(s, t.id, 'deny'))} title="公众/粉圈口碑 +0.3；若之后仍发行会被打脸但涨话题">🙅 辟谣否认</button>
                            <button className="btn tiny" onClick={() => act(() => teaAction(s, t.id, 'ignore'))} title="话题 +1，不承诺；到期自然过期">🤷 冷处理</button>
                          </div>
                        )}
                        {!open && t.outcome && <div className="tiny" style={{ marginTop: 4 }}>结果：{t.outcome}</div>}
                      </div>
                    );
                  })}
                </div>
              )}
              <div className="tiny muted" style={{ marginTop: 6 }}>玩法：承诺期内发行 → 爆料成真（话题 +4、粉圈口碑 +0.8）；官宣/遛粉后到期不发 → 遛粉反噬（公众口碑 -1.5、粉圈口碑 -1.0）；辟谣后仍发行 → 打脸但真香（话题 +5、粉圈口碑 +0.4）。</div>
            </div>
            <div className="card">
              <div className="card-title">🏆 Album Survivor · 金曲幸存者 <span className="more">ATRL Games 版规：专辑发行满 1 周后开楼，逐轮淘汰，不能复活；每轮间隔 2 周</span></div>
              {survivors.length === 0 ? <div className="empty">还没有进行中的 Survivor。专辑发行满 1 周后会自动在 Games 开首听楼，逐轮投票淘汰曲目（每 2 周一轮）。</div> : (
                <div className="col" style={{ gap: 8 }}>
                  {survivors.map((sv) => {
                    const rel = s.releases.find((r) => r.id === sv.releaseId);
                    const proj = rel?.projectId ? s.projects.find((p) => p.id === rel.projectId) : undefined;
                    const titleOf = (id: string) => proj?.tracks.find((t) => t.id === id)?.title ?? id;
                    const done = !!sv.winnerTitle;
                    return (
                      <div key={sv.releaseId} className="card flat" style={{ padding: 9 }}>
                        <div className="row wrap" style={{ gap: 5, alignItems: 'center' }}>
                          <b className="small">{sv.artistName}《{sv.albumTitle}》</b>
                          {done ? <span className="chip gold">🏆 冠军：{sv.winnerTitle}</span> : <span className="chip">第 {sv.round} 轮 · 存活 {sv.alive.length} 首</span>}
                          {sv.savedRound === sv.round && !done && <span className="chip green">本轮已救歌</span>}
                        </div>
                        {!done && (
                          <>
                            <div className="row wrap" style={{ gap: 4, marginTop: 5 }}>
                              {sv.alive.map((id) => <span key={id} className="chip" style={{ fontSize: 10 }}>🎵 {titleOf(id)}</span>)}
                            </div>
                            <div className="row wrap" style={{ gap: 6, alignItems: 'center', marginTop: 7 }}>
                              <button className="btn tiny" disabled={sv.savedRound === sv.round} onClick={() => act(() => survivorSaveAction(s, sv.releaseId))} title="赞助粉丝站集资救歌：本轮垫底曲目免于淘汰，改淘汰次低曲目（每轮一次）">🛟 粉丝救歌（$6,000 起）</button>
                              <span className="tiny muted">下一轮淘汰还有 {Math.max(0, 2 - (abs - sv.lastRoundAbsWeek))} 周</span>
                            </div>
                          </>
                        )}
                        {sv.eliminated.length > 0 && <div className="tiny muted" style={{ marginTop: 4 }}>已淘汰：{sv.eliminated.map((e) => `R${e.round}《${e.title}》`).join('、')}</div>}
                        {sv.log.length > 0 && <div className="tiny muted" style={{ marginTop: 2 }}>{sv.log.slice(-2).join('；')}</div>}
                      </div>
                    );
                  })}
                </div>
              )}
              <div className="tiny muted" style={{ marginTop: 6 }}>玩法：会员逐轮淘汰一首曲目（filler / 低分曲更容易先走），最后留下的曲目夺冠并触发「民间打单呼声」——粉圈口碑 +1.2、专辑热度 +4、话题 +3；救歌每轮可花小钱保下本轮垫底曲。</div>
            </div>
          </div>
          <div className="card">
            <div className="card-title">👥 Fan Bases · 艺人粉丝楼 <span className="more">ATRL Base 规则：每位艺人仅一个 Fan Base，标题只写艺人名；回复 / 浏览按粉丝盘与话题度估算</span></div>
            {fanbases.length === 0 ? <div className="empty">还没有签约艺人，Base 暂时没有 Fan Base。</div> : (
              <div className="grid g2" style={{ gap: 10 }}>
                {fanbases.map((fb) => {
                  const art = s.artists.find((a) => a.id === fb.artistId);
                  return (
                    <div key={fb.artistId} className="card flat" style={{ padding: 10 }}>
                      <div className="row" style={{ gap: 8, alignItems: 'center' }}>
                        {art && <Avatar look={art.look} size={34} />}
                        <div className="grow" style={{ minWidth: 0 }}>
                          <div className="row wrap" style={{ gap: 5, alignItems: 'center' }}>
                            <b className="small">【{fb.name}】</b>
                            {fb.active ? <span className="chip green" style={{ fontSize: 10 }}>活跃</span> : <span className="chip" style={{ fontSize: 10 }}>潜水</span>}
                          </div>
                          <div className="tiny muted">回复 {fmtNum(fb.replies)} · 浏览 {fmtNum(fb.views)} · 第 {fb.pages} 页</div>
                        </div>
                      </div>
                      <div className="row wrap" style={{ gap: 4, marginTop: 6 }}>
                        {fb.topics.map((t) => <span key={t} className="chip" style={{ fontSize: 10 }}>{t}</span>)}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            <div className="tiny muted" style={{ marginTop: 6 }}>Base 版规：Fan Base 标题只能写艺人名（不加装饰或评论）；不喜欢的艺人不要在粉丝楼里反串；禁止用 Fan Base 组织对线或拉踩；Rate 主办需按流程报名并按时公开揭晓。</div>
          </div>
          <div className="card">
            <div className="card-title">🪃 反噬观察名单（Boomerang Watch） <span className="more">粉丝在 Base 开帖对线后：26 周内自家同类型新作若打不过被对线作品的最高名次，就会触发反噬</span></div>
            {activeBoomerangs.length === 0 && doneBoomerangs.length === 0 && <div className="empty">还没有反噬观察项。在「粉丝运营」里对榜上的对手发起一次 Base 论战，就会开始 26 周观察。</div>}
            {activeBoomerangs.length > 0 && (
              <div className="col" style={{ gap: 7, marginBottom: doneBoomerangs.length ? 10 : 0 }}>
                {activeBoomerangs.map((b) => (
                  <div key={b.id} className="list-row" style={{ padding: '7px 0', alignItems: 'flex-start' }}>
                    <span className="chip gold">⏳ 观察中 · 剩 {Math.max(0, b.expiresAbsWeek - abs)} 周</span>
                    <div className="grow" style={{ minWidth: 0 }}>
                      <div className="small">《{b.sourceTitle}》粉丝曾在 Base 开帖对线 <b>《{b.targetTitle}》</b>（{b.targetArtist}，最高 <b className="mono">#{b.targetPeak}</b>）</div>
                      <div className="tiny muted">触发条件：接下来 26 周内，自家新{b.kind === 'single' ? '单曲' : '专辑'}最高名次低于 #{b.targetPeak} 或未进榜。触发反噬会扣公众口碑 / 粉圈口碑，并推高争议话题。</div>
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
                      <span className={`chip ${b.status === 'hit' ? 'red' : b.status === 'dodged' ? 'green' : ''}`}>{b.status === 'hit' ? '🪃 反噬命中' : b.status === 'dodged' ? '🛡️ 守住反噬' : '⌛ 已过期'}</span>
                      <span className="tiny">曾对线《{b.targetTitle}》#{b.targetPeak} → 新作最高 {b.status === 'hit' ? '不如对手' : b.status === 'dodged' ? '压过对手' : '未发行'}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="section-label">💬 Base 热帖（{arenaThreads.length}）</div>
          {arenaThreads.length === 0 ? <div className="empty">Base 暂时没有新帖。发片、触发数据标签、发起 Base 论战或反噬结算后，这里会出现热帖。</div> : (
            <div className="col" style={{ gap: 9 }}>
              {arenaThreads.map((t) => <ThreadCard key={t.id} t={t} onOpen={openWork} exists={(id) => s.releases.some((r) => r.id === id)} />)}
            </div>
          )}
        </div>
      )}

      {tab === 'names' && (
        <div className="col" style={{ gap: 12 }}>
          <div className="notice">🏷️ <b>Receipts 数据标签</b>：ATRL 的 Receipts 文化——把冠军、Top 10、销量、流媒与口碑整理成可核对的数据标签。标签由真实生涯数据自动生成，不影响游戏数值；标签更新时 Base 会自动开帖。</div>
          <div className="card">
            <div className="card-title">🎤 旗下艺人 Receipts 档案 <span className="more">基于单曲 / 专辑榜、销量、流媒与社区事件</span></div>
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
                        {labels.length === 0 ? <span className="tiny muted">暂无数据标签——继续冲榜、累积销量与流媒，Receipts 档案会自动更新。</span> : labels.map((l) => {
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
            <div className="card-title">📖 数据标签图鉴 <span className="more">共 {NICKNAME_DEFS.length} 种 Receipts 标签</span></div>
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
          <div className="notice">🎛️ <b>粉丝运营是双刃剑</b>：公关维护能减轻丑闻 / 翻车带来的负面口碑损伤；粉丝应援冲榜短期拉销量 / 流媒，但可能因集资账目被扒而翻车；Base 论战能制造热度与话题，但会损失口碑，并可能在 26 周内触发反噬。花费计入公司成本，操作立即生效。</div>

          <div className="card">
            <div className="card-title">🛡️ 公关维护（反黑与澄清） <span className="more">花费支持公关与粉丝澄清小组：6 周内丑闻 / 翻车事件的负面口碑损伤 -35%，粉圈口碑 +1.2、话题 +5（冷却 4 周）</span></div>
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
                          {st.activeLeft > 0 ? <span style={{ color: 'var(--good)' }}>🛡️ 公关维护中，剩余 {st.activeLeft} 周</span> : st.ok ? <>花费 <b className="mono">{fmtMoney(st.cost, false)}</b> · 安排澄清与反黑 6 周</> : <span style={{ color: 'var(--bad)' }}>{st.error}</span>}
                        </div>
                      </div>
                      <button className="btn small" disabled={!st.ok} title={st.ok ? '' : st.error} onClick={() => act(() => antiBlackAction(s, a.id))}>🛡️ 启动公关维护（{fmtMoney(st.cost)}）</button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="card">
            <div className="card-title">📣 粉丝应援冲榜 <span className="more">后援会集资 + 公司配资：2 周销量 ×1.16、流媒体 ×1.10、热度 +8；发片 16 周内可用，每张最多 3 轮；轮次越多，集资账目越可能被扒</span></div>
            {pushReleases.length === 0 ? <div className="empty">最近 16 周没有在宣传期的作品可应援（已售曲库 / 影像作品 / 未发行作品不参与）。</div> : (
              <div className="col" style={{ gap: 7 }}>
                {pushReleases.map((r) => {
                  const st = fanPushStatus(s, r.id);
                  const artist = s.artists.find((a) => a.id === r.artistId) ?? s.alumni.find((a) => a.id === r.artistId);
                  return (
                    <div key={r.id} className="list-row" style={{ alignItems: 'center' }}>
                      <div className="grow" style={{ minWidth: 0 }}>
                        <div className="small"><b>《{r.title}》</b> <span className="chip" style={{ fontSize: 10 }}>{releaseKindLabel(r)}</span> <span className="tiny muted">{artist?.name ?? '—'} · 本周 {releasePos(r) != null ? `#${releasePos(r)}` : '未上榜'} · 热度 {Math.round(r.heat)}</span></div>
                        <div className="tiny muted">
                          已应援 {st.uses}/{st.maxUses} 轮 · 被扒风险 <b style={{ color: st.exposeChance >= 32 ? 'var(--bad)' : 'inherit' }}>{st.exposeChance}%</b> · 花费 <b className="mono">{fmtMoney(st.cost, false)}</b>
                          {!st.ok && <> · <span style={{ color: 'var(--bad)' }}>{st.error}</span></>}
                        </div>
                      </div>
                      <button className="btn small" disabled={!st.ok} title={st.ok ? '' : st.error} onClick={() => act(() => fanPushAction(s, r.id))}>📣 发起应援冲榜（{fmtMoney(st.cost)}）</button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="card">
            <div className="card-title">🔥 Base 论战（粉丝对线） <span className="more">让营销号联动大粉，在 Base 开帖用实绩对线最新榜单上排在自己前面的作品：热度 +10、本周销量 ×1.08、话题 +12；公众口碑 -1.2、粉圈口碑 -0.3；每张作品限一次，并埋下 26 周反噬观察</span></div>
            {warCandidates.length === 0 ? <div className="empty">当前没有可发起论战的目标：需要一张已上线、最新榜单排在第 2–20 名、且前面有对手作品的单曲 / 专辑。</div> : (
              <div className="col" style={{ gap: 7 }}>
                {warCandidates.map((w) => (
                  <div key={w.release.id} className="list-row" style={{ alignItems: 'center' }}>
                    <div className="grow" style={{ minWidth: 0 }}>
                      <div className="small"><b>《{w.release.title}》</b> <span className="chip" style={{ fontSize: 10 }}>本周 #{releasePos(w.release)}</span> <span className="tiny muted">{w.artist.name}</span></div>
                      <div className="tiny muted">论战目标：排在前面的《{w.target.title}》（{w.target.artist} · {w.target.labelName}，最高 <b className="mono">#{w.target.pos}</b>）· 花费 <b className="mono">{fmtMoney(w.cost, false)}</b> · ⚠️ 26 周内自家同类型新作若打不过 #{w.target.pos} 会触发反噬</div>
                    </div>
                    <button className="btn small" onClick={() => {
                      if (confirm(`在 Base 开帖，让 ${w.artist.name} 粉丝论战《${w.target.title}》（#${w.target.pos}）？\n\n· 花费 ${fmtMoney(w.cost, false)}\n· 热度 +10、本周销量 ×1.08、话题 +12\n· 公众口碑 -1.2、粉圈口碑 -0.3\n· 若 26 周内自家同类型新作最高名次不如 #${w.target.pos}，将触发反噬（负面口碑 + 争议话题）`)) {
                        act(() => fanWarAction(s, w.artist.id, w.release.id));
                      }
                    }}>🔥 发起 Base 论战（{fmtMoney(w.cost)}）</button>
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
  const tag = t.board === 'charts' ? (t.badge === 'boom' ? '#achievement' : '#charts-discussion') : (t.badge === 'boom' ? '#base-hot' : '#base-discussion');
  const likes = Math.round(t.replies * 0.42) + (t.badge === 'boom' ? 24 : 6);
  const thanks = Math.round(t.replies * 0.08) + (t.badge === 'boom' ? 9 : 2);
  return (
    <div className="card flat" style={{ padding: 12 }}>
      <div className="row wrap" style={{ gap: 6, alignItems: 'center' }}>
        {btxt && <span className={`chip ${t.badge === 'boom' ? 'red' : t.badge === 'hot' ? 'gold' : ''}`} style={{ fontSize: 10 }}>{btxt}</span>}
        <span className="tiny muted mono">{tag}</span>
        <b className="small" style={{ flex: '1 1 240px' }}>{t.title}</b>
      </div>
      <div className="tiny muted" style={{ marginTop: 3 }}>{t.author} · {t.year} 年第 {t.week} 周 · 回复 {fmtNum(t.replies)} · 浏览 {fmtNum(t.views)} · 👍 Like {fmtNum(likes)} · ❤️ Thanks {fmtNum(thanks)}{t.releaseId && exists(t.releaseId) && <> · <span className="link" onClick={() => onOpen(t.releaseId!)}>📂 作品档案</span></>}</div>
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

