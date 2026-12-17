/* 市场风向仪表盘：7 个市场 × 17 个流派的热力矩阵（分数、趋势箭头、未来预测） */
import React, { useState } from 'react';
import { GENRE_MAP } from '../game/genres';
import { WIND_MARKETS, marketWindTable, marketWindScore, marketWindTrend, marketWindTop, type MarketId } from '../game/marketwind';
import { Bar } from './components';
import { SCENE_LABELS, SCENE_TITLE_POOLS, SCENE_LABEL_POOLS, type SceneMarketId } from '../game/localscene';

function heatBg(score: number): string {
  if (score >= 82) return 'linear-gradient(135deg,#8f2f1c,#d0603b)';
  if (score >= 68) return 'linear-gradient(135deg,#a85a2e,#e2a25a)';
  if (score >= 54) return 'linear-gradient(135deg,#b8893f,#eed7a1)';
  if (score >= 40) return '#f4e8d2';
  return '#ede4d4';
}
function heatColor(score: number): string {
  return score >= 54 ? '#fff8ea' : '#4c3f33';
}

export function MarketWindPanel({ year }: { year: number }) {
  const [market, setMarket] = useState<MarketId>('us');
  const def = WIND_MARKETS.find((m) => m.id === market) ?? WIND_MARKETS[0];
  const table = marketWindTable(market, year);
  const top = marketWindTop(market, year, 5);
  const cold = [...table].slice(-3).reverse();
  const mkey = market as SceneMarketId;
  const localNews = [0, 1, 2, 3].map((i) => ({
    artist: SCENE_LABELS[mkey][(year * 3 + i * 5 + 1) % SCENE_LABELS[mkey].length],
    title: SCENE_TITLE_POOLS[mkey][(year * 5 + i * 7 + 2) % SCENE_TITLE_POOLS[mkey].length],
    label: SCENE_LABEL_POOLS[mkey][(year + i * 3) % SCENE_LABEL_POOLS[mkey].length],
  }));

  return (
    <div className="card" style={{ marginBottom: 14 }}>
      <div className="card-title">🎨 市场风向热力矩阵 · 各流派受欢迎程度 <span className="more">{year} 年 · 7 个市场 × {table.length} 个当年可用曲风 · 与地区口味图鉴同一套口味曲线（每年都在变）</span></div>
      <div className="row wrap" style={{ gap: 6, marginBottom: 8 }}>
        {WIND_MARKETS.map((m) => (
          <button key={m.id} className={`btn small ${market === m.id ? 'dark' : ''}`} onClick={() => setMarket(m.id)}>{m.flag} {m.name}</button>
        ))}
      </div>
      <div className="row wrap" style={{ gap: 6, marginBottom: 8, alignItems: 'center' }}>
        <span className="chip" style={{ background: 'var(--card-2)' }}>{def.flag} {def.name}市场特征</span>
        <span className="small muted" style={{ flex: 1, minWidth: 280 }}>{def.note}</span>
      </div>
      <div className="row wrap" style={{ gap: 6, marginBottom: 10 }}>
        <span className="small b">🔥 今年当红：</span>
        {top.map((r) => <span key={r.genre} className="chip red" title={`明年约 ${r.next1} · 三年后约 ${r.next3}`}>{GENRE_MAP[r.genre]?.name} <b>{r.score}</b> {r.dir === 'up' ? '↑' : r.dir === 'down' ? '↓' : '→'} <span style={{ opacity: .7 }}>明年≈{r.next1}</span></span>)}
        <span className="small b" style={{ marginLeft: 8 }}>❄️ 偏冷：</span>
        {cold.map((r) => <span key={r.genre} className="chip">{GENRE_MAP[r.genre]?.name} {r.score}</span>)}
      </div>
      <div className="grid g4" style={{ gap: 7 }}>
        {table.map((row) => {
          const g = GENRE_MAP[row.genre];
          const dirLabel = row.dir === 'up' ? `↑${row.delta}` : row.dir === 'down' ? `↓${Math.abs(row.delta)}` : '→';
          return (
            <div key={row.genre} style={{ borderRadius: 10, padding: '7px 9px', background: heatBg(row.score), color: heatColor(row.score), border: '1px solid rgba(36,28,21,.12)' }} title={`${def.name} · ${g?.name}（${year} 年）：${row.score} 分（去年 ${row.prevScore}）；预测：明年约 ${row.next1}，三年后约 ${row.next3}`}>
              <div className="row between" style={{ gap: 4 }}>
                <span style={{ fontWeight: 700, fontSize: 13 }}>{g?.name ?? row.genre}</span>
                <span className="mono" style={{ fontWeight: 800, fontSize: 16 }}>{row.score}</span>
              </div>
              <div className="row between" style={{ gap: 4, marginTop: 2 }}>
                <span style={{ fontSize: 11, opacity: .88 }}>{dirLabel} <span style={{ opacity: .7 }}>明年≈{row.next1}</span></span>
                <span style={{ width: 46 }}><Bar value={row.score} color={row.score >= 54 ? 'rgba(255,248,234,.9)' : 'var(--warn-text)'} thin /></span>
              </div>
            </div>
          );
        })}
      </div>
      <div className="row wrap" style={{ gap: 10, marginTop: 10 }}>
        <span className="tiny muted">趋势：{table.slice(0, 6).map((r) => `${GENRE_MAP[r.genre]?.name} ${marketWindTrend(market, r.genre, year).delta >= 0 ? '+' : ''}${marketWindTrend(market, r.genre, year).delta}`).join(' · ')}</span>
      </div>
      <div className="section-label">📰 本地乐坛动态（{def.flag} {def.name} · {year} 年 · 当地语言生成）</div>
      <div className="col" style={{ gap: 4 }}>
        {localNews.map((n, i) => <div key={i} className="small" style={{ background: 'var(--card-2)', borderRadius: 8, padding: '5px 9px' }}>🎙️ <b>{n.artist}</b> 发行新作《{n.title}》 <span className="muted">— {n.label} · 当地热度上升，带动附近流派风向</span></div>)}
      </div>
      <div className="tiny muted" style={{ marginTop: 8 }}>
        市场风向与上方「地区口味图鉴」同源：结构性地区偏好 × 真实年代浪潮 × 确定性慢周期，每年都在变（分数 0–100 = 12 + (口味倍率 − 0.30) × 60）。它会影响：海外销量与当地营销效率、当地单曲/专辑榜亲和（地区榜风向）、分地区打单选曲与专辑各市场代表曲风、企划与转型选题、星探/本地新人流派倾向、地区营销与当地合作、巡演站点号召、代言与媒体乐评偏好。每个地区的完整排行（最喜欢→最不喜欢）、口味走势曲线、年代变迁与打单建议见上方「地区口味图鉴」各地区独立界面。
      </div>
    </div>
  );
}

/** 在企划向导等表单里使用的轻量化流派提示 */
export function genreWindHint(market: MarketId, genreId: any, year: number): string {
  const score = marketWindScore(market, genreId, year);
  const tr = marketWindTrend(market, genreId, year);
  const name = WIND_MARKETS.find((m) => m.id === market)?.name ?? market;
  return `${name}风向 ${score}（${tr.dir === 'up' ? `↑升温 +${tr.delta}` : tr.dir === 'down' ? `↓降温 ${tr.delta}` : '→平稳'}，限时）`;
}
