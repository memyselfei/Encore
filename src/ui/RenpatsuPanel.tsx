/* 连发企划面板：显示旗下艺人的日本连发企划状态（第 N 弹 / 势头 / 疲劳 / 里程碑 / 各弹记录） */
import React from 'react';
import { useStore } from '../store';
import { renpatsuStatus, RENPATSU_MILESTONES, RENPATSU_GAP_WEEKS } from '../game/renpatsu';

export function RenpatsuPanel() {
  const s = useStore((st) => st.state)!;
  return (
    <div className="card">
      <div className="card-title">🔁 日本专属机制：连发企划（4 周内同一艺人再发新单曲 = 同一企划「第 N 弹」）<span className="more">3 / 6 / 12 弹里程碑 · 透支与疲劳</span></div>
      <div className="grid g2" style={{ gap: 10 }}>
        {s.artists.map((a) => {
          const st = renpatsuStatus(s, a);
          const p = st.plan;
          return (
            <div key={a.id} className="card flat" style={{ padding: '9px 11px', background: 'var(--card-2)' }}>
              <div className="row wrap between">
                <span className="b small">{a.name} <span className="chip">{a.japanBaiqi != null ? `卖气 ${Math.round(a.japanBaiqi)}` : '卖气 —'}</span></span>
                <span className="row" style={{ gap: 4 }}>
                  {RENPATSU_MILESTONES.map((m) => <span key={m} className={`chip ${p?.milestonesHit.includes(m) ? 'gold' : ''}`}>{m} 弹{p?.milestonesHit.includes(m) ? ' ✅' : ''}</span>)}
                </span>
              </div>
              <div className="tiny" style={{ marginTop: 4 }}>{st.active ? '🟢 ' : '⚪ '}{st.hint}</div>
              {p && p.shots.length > 0 && (
                <div className="row wrap" style={{ gap: 4, marginTop: 5 }}>
                  {p.shots.slice(-12).map((sh, i) => (
                    <span key={i} className={`chip ${sh.trend === 'up' ? 'green' : sh.trend === 'down' ? 'red' : ''}`} title={`${sh.note} · 首周 ${sh.firstWeekUnits.toLocaleString()} · 质量 ${sh.quality} · 间隔 ${sh.gapWeeks} 周`}>
                      第{i + 1 + Math.max(0, p.count - 12)}弹《{sh.title}》{sh.trend === 'up' ? '↑' : sh.trend === 'down' ? '↓' : '→'}{sh.rushed ? '·赶工' : ''}
                    </span>
                  ))}
                </div>
              )}
            </div>
          );
        })}
        {s.artists.length === 0 && <div className="empty" style={{ gridColumn: '1/-1' }}>签约艺人并发行单曲后展示连发企划。</div>}
      </div>
      <div className="notice small" style={{ marginTop: 8 }}>
        💡 <b>连发规则</b>：同一艺人在 {RENPATSU_GAP_WEEKS} 周内再发新单曲即自动计入同一企划「第 N 弹」（超过 {RENPATSU_GAP_WEEKS} 周无新单曲自动收官）。每弹与上一弹比较首周销量与质量：持平或向上 → 势头 +1，连发疲劳回落；下滑或赶工（间隔 ≤1 周 / 质量明显掉档）→ 势头 -1、<b>掉日本卖气、涨疲劳</b>。势头不为负时冲到 <b>3 / 6 / 12 弹</b> 会引爆企划：话题、卖气、知名度与当弹销量倍率逐级放大（滨崎步式精工五连发）；冲到 12 弹后再发会边际递减、疲劳飙升；连续透支（势头 ≤ -2）则企划失效（幸田来未式 12 连发警钟）。
      </div>
    </div>
  );
}
