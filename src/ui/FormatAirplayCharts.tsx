/* r71：美国格式电台榜（Pop / Country / Rhythmic / Rock / Adult / Latin / Dance / Gospel / Jazz Airplay）
 * 挂在榜单中心「📻 格式电台榜」页签；展示最新一周各格式榜、最高名次 / 在榜周数与 Recurrent 池。 */
import React, { useMemo, useState } from 'react';
import type { GameState, FormatChartId } from '../game/types';
import { GENRE_MAP } from '../game/genres';
import { fmtNum, fmtStreams } from './components';

function fmtAud(x: number): string {
  if (!Number.isFinite(x) || x <= 0) return '—';
  return `${x >= 10 ? x.toFixed(1) : x.toFixed(2)} M`;
}

export function FormatAirplayCharts({ s }: { s: GameState }) {
  const state = s.formatAirplay;
  const charts = state?.charts ?? [];
  const [pick, setPick] = useState<FormatChartId>('pop');
  const chart = useMemo(() => charts.find((c) => c.id === pick) ?? charts[0], [charts, pick]);
  if (!state || !charts.length) {
    return (
      <div className="card">
        <div className="card-title">📻 美国格式电台榜（r71）</div>
        <div className="empty">
          尚无格式电台榜数据：推进一周后自动按逐台本周听众生成 Pop / Country / Rhythmic / Rock / Adult / Latin / Dance / Gospel / Jazz Airplay 等 9 张格式榜（对手按电台口味亲和度拆分）。
        </div>
        <div className="tiny muted" style={{ marginTop: 8, lineHeight: 1.65 }}>
          口径：以 Mediabase / Billboard 格式电台榜为原型——Pop Airplay（Top 40/CHR-Pop）、Country Airplay（乡村/根源台）、
          Rhythmic &amp; R&B/Hip-Hop、Rock/Alternative、Adult Pop/AC、Latin、Dance/Mix Show、Gospel/Christian 与 Smooth Jazz/AAA/公共广播。
          在榜 ≥20 周且跌出格式门槛（Pop/Adult/Rock/Rhythmic 前 15、Country 前 10、Dance/Gospel/Jazz 前 10）自动转入 Recurrent 池。
        </div>
      </div>
    );
  }
  const rows = chart?.rows ?? [];
  const rec = chart?.recurrent ?? [];
  const myRows = rows.filter((r) => r.isPlayer).length;
  return (
    <div>
      <div className="card" style={{ marginBottom: 14 }}>
        <div className="card-title">📻 美国格式电台榜 <span className="more">按真实电台格式分榜 · 听众印象（百万）排名 · 在榜周数 / Recurrent 规则</span></div>
        <div className="row wrap" style={{ gap: 6, marginBottom: 8 }}>
          {charts.map((c) => (
            <button key={c.id} className={`opt-btn ${chart?.id === c.id ? 'sel' : ''}`} onClick={() => setPick(c.id)} title={c.desc}>
              {c.icon} {c.short} <span className="muted">{c.rows.length}</span>
              {c.rows.some((r) => r.isPlayer) && <span className="chip gold tiny" style={{ marginLeft: 4 }}>旗下</span>}
            </button>
          ))}
        </div>
        {chart && (
          <div className="small" style={{ lineHeight: 1.6 }}>
            <b>{chart.icon} {chart.name}</b> <span className="chip">更新：{state.year} 年第 {state.week} 周</span>
            {myRows > 0 && <span className="chip gold" style={{ marginLeft: 6 }}>旗下作品在榜 {myRows} 首</span>}
            <div className="tiny muted" style={{ marginTop: 4 }}>{chart.desc}</div>
            <div className="tiny muted" style={{ marginTop: 2 }}>♻️ Recurrent：{chart.recurrentNote}（Mediabase：连续 3 周下滑且跌出格式门槛亦转 Recurrent）</div>
          </div>
        )}
      </div>

      <div className="card" style={{ marginBottom: 14 }}>
        <div className="card-title">{chart?.icon} {chart?.name ?? '格式榜'} <span className="more">Top {rows.length} · 点击行可查看发行档案？在「作品独立页」查看逐台明细</span></div>
        {rows.length === 0 ? (
          <div className="empty">该格式本周暂无歌曲在播（需对应格式电台有在播单曲，或对手有对口作品）。</div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="plain">
              <thead>
                <tr>
                  <th style={{ width: 44 }}>#</th>
                  <th style={{ width: 54 }}>走势</th>
                  <th>作品 / 艺人</th>
                  <th>厂牌</th>
                  <th>流派</th>
                  <th className="right">本周听众</th>
                  <th className="right">峰值</th>
                  <th className="right">在榜</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const diff = r.lastPos != null ? r.lastPos - r.pos : null;
                  return (
                    <tr key={`${r.id}`} style={{ background: r.isPlayer ? 'rgba(192,138,46,.12)' : undefined }}>
                      <td className="mono b">{r.pos}</td>
                      <td className="mono small">
                        {r.lastPos == null ? <span className="chip green tiny">NEW</span> : diff === 0 ? <span className="muted">—</span> : diff! > 0 ? <span style={{ color: 'var(--good)' }}>▲{diff}</span> : <span style={{ color: 'var(--bad)' }}>▼{-diff!}</span>}
                      </td>
                      <td>
                        <b className="small">{r.title}</b>
                        {r.isPlayer && <span className="chip gold tiny" style={{ marginLeft: 5 }}>旗下</span>}
                        <div className="tiny muted">{r.artist}</div>
                      </td>
                      <td className="small">{r.labelName}</td>
                      <td><span className="chip tiny">{GENRE_MAP[r.genre]?.name ?? r.genre}</span></td>
                      <td className="right mono">{fmtAud(r.audienceM)}</td>
                      <td className="right mono small">#{r.peak}</td>
                      <td className="right mono small">{r.weeks} 周</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {chart && rec.length > 0 && (
          <div style={{ marginTop: 12 }}>
            <div className="section-label">♻️ Recurrent 回放池（下榜后仍低频轮播）</div>
            <div className="row wrap" style={{ gap: 6 }}>
              {rec.map((r) => (
                <span key={`rec-${r.id}`} className={`chip ${r.isPlayer ? 'gold' : ''}`} title={`峰值 #${r.peak} · 累计在榜 ${r.weeks} 周 · 本周听众 ${fmtAud(r.audienceM)}`}>
                  ♻️ {r.title} — {r.artist}（峰值 #{r.peak} · {r.weeks} 周{r.isPlayer ? ' · 旗下' : ''}）
                </span>
              ))}
            </div>
          </div>
        )}
        <div className="tiny muted" style={{ marginTop: 10, lineHeight: 1.6 }}>
          📐 口径：旗下单曲按逐台本周听众（<code>usRadio.stations.format</code> 对应的格式台在播台 2/3）汇总；对手单曲按总电台听众 × 流派-格式口味亲和度拆分。
          实际唱片业中 Billboard 格式榜由 Mediabase / Luminate 统计各格式电台的播放检测（Detections）与听众印象——游戏用听众百万近似展示；格式榜不改变 Hot 100 电台折算。
          {chart && ` 当前榜听众合计 ${fmtNum(rows.reduce((t, r) => t + r.audienceM, 0) * 1e6)} 人次（≈${fmtStreams(rows.reduce((t, r) => t + r.audienceM, 0) * 1e6)}）。`}
        </div>
      </div>
    </div>
  );
}
