/* 地区口味图鉴：7 个市场各自独立的界面——完整曲风排行（最喜欢→最不喜欢）、趋势/名次变化、明年预期、
 * 曲风口味走势曲线、年代口味变迁表、调研年代备注、旗下艺人与作品对口味程度、分地区打单建议 */
import React, { useMemo, useState } from 'react';
import type { GenreId } from '../game/types';
import { useStore } from '../store';
import { GENRE_MAP } from '../game/genres';
import { REGIONS, regionScale } from '../game/global';
import { releaseGenreForMarket } from '../game/trackmeta';
import {
  getRegionPalateDef, regionGenreRanking, regionTasteInfo, genreTasteSeries, regionDecadeFavorites,
  type RegionGenreRank,
} from '../game/regionspalate';
import { Bar } from './components';

const MARKETS: { id: string; name: string; flag: string; note: string }[] = [
  { id: 'us', name: '美国', flag: '🇺🇸', note: '潮流策源地 · Hot 100 / Billboard 200 主榜市场：乡村/Americana 基本盘 + 摇滚/流行 + 90s 后嘻哈/R&B 主流 + 2010s 后期拉丁/雷鬼顿与乡村回流。' },
  ...REGIONS.map((r) => ({ id: r.id, name: r.name, flag: r.flag, note: r.note })),
];

const DECADES = [1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020];

function TrendTag({ delta, dir }: { delta: number; dir: 'up' | 'down' | 'flat' }) {
  if (dir === 'up') return <span style={{ color: 'var(--good)', fontWeight: 700 }}>↑{delta}</span>;
  if (dir === 'down') return <span style={{ color: 'var(--bad)', fontWeight: 700 }}>↓{Math.abs(delta)}</span>;
  return <span className="muted">→ 平稳</span>;
}

function RankChangeTag({ change }: { change: number }) {
  if (change > 0) return <span style={{ color: 'var(--good)' }}>名次 ↑{change}</span>;
  if (change < 0) return <span style={{ color: 'var(--bad)' }}>名次 ↓{Math.abs(change)}</span>;
  return <span className="muted">名次持平</span>;
}

export function RegionPalatePanel({ year, region, onRegionChange }: { year: number; region: string; onRegionChange: (id: string) => void }) {
  const s = useStore((st) => st.state)!;
  const def = getRegionPalateDef(region) ?? getRegionPalateDef('us')!;
  const meta = MARKETS.find((m) => m.id === region) ?? MARKETS[0];
  const ranking = useMemo(() => regionGenreRanking(region, year), [region, year]);
  const [filter, setFilter] = useState<'all' | 'up' | 'down' | 'cold'>('all');
  const [seriesGenre, setSeriesGenre] = useState<string>('all');
  const [showAll, setShowAll] = useState(false);

  const top3 = ranking.slice(0, 3);
  const cold3 = ranking.slice(-3).reverse();
  const rising = [...ranking].filter((r) => r.dir === 'up').sort((a, b) => b.delta - a.delta).slice(0, 4);
  const falling = [...ranking].filter((r) => r.dir === 'down').sort((a, b) => a.delta - b.delta).slice(0, 4);
  const visible: RegionGenreRank[] = filter === 'all' ? ranking
    : filter === 'up' ? [...ranking].filter((r) => r.dir === 'up').sort((a, b) => b.delta - a.delta)
      : filter === 'down' ? [...ranking].filter((r) => r.dir === 'down').sort((a, b) => a.delta - b.delta)
        : [...ranking].reverse();
  const shown = filter === 'all' && !showAll ? visible.slice(0, 16) : visible;

  const activeGenre = (seriesGenre !== 'all' && ranking.some((r) => r.genre === seriesGenre) ? seriesGenre : (ranking[0]?.genre ?? 'pop')) as GenreId;
  const seriesInfo = regionTasteInfo(region, activeGenre, year);
  const series = genreTasteSeries(region, activeGenre, 1950, 2035, 5);
  const SW = 440, SH = 150, SPADX = 26, SPADY = 20;
  const maxScore = 100;
  const xOf = (y: number) => SPADX + ((Math.min(2035, Math.max(1950, y)) - 1950) / 85) * (SW - SPADX * 2);
  const yOf = (score: number) => SH - SPADY - ((Math.max(0, Math.min(maxScore, score))) / maxScore) * (SH - SPADY * 2 - 4);
  const poly = series.map((p) => `${xOf(p.year).toFixed(1)},${yOf(p.score).toFixed(1)}`).join(' ');
  const curX = xOf(year);
  const curY = yOf(seriesInfo.score);

  const decadeYears = [...DECADES.filter((y) => y <= Math.max(year, 2020))];
  if (year >= 2030) decadeYears.push(2030);
  const decadeFavs = useMemo(() => decadeYears.map((y) => {
    const f = regionDecadeFavorites(region, [y], 3)[0];
    return { year: y, top: f.top, cold: f.cold, topGenre: f.topGenre };
  }), [region, year]);

  // 旗下艺人 / 在宣作品 对口味程度
  const artistFits = s.artists.map((a) => ({ a, info: regionTasteInfo(region, a.genre, year) })).sort((x, y) => y.info.taste - x.info.taste).slice(0, 6);
  const releaseFits = s.releases.filter((r) => r.launched && !r.soldCatalog && s.date.absWeek - r.releaseAbsWeek <= 40)
    .map((r) => {
      const g = releaseGenreForMarket(s, r, region, year);
      return { r, g, info: regionTasteInfo(region, g, year) };
    }).sort((x, y) => y.info.taste - x.info.taste).slice(0, 5);

  const regionStat = region === 'us'
    ? '市场规模 100%（基准）· 单曲榜 + 专辑榜主市场（销量 + 电台）'
    : (() => { const rd = REGIONS.find((x) => x.id === region); return rd ? `市场规模为美国的 ${Math.round(regionScale(region, year) * 100)}% · 实体单价 ×${rd.priceFactor} · 流媒体分成 ×${rd.streamFactor}${rd.id === 'japan' || rd.id === 'korea' ? ' · 纯实销榜单（需带实体格式）' : ''}` : ''; })();

  return (
    <div className="card" id="region-palate" style={{ marginBottom: 14, scrollMarginTop: 80 }}>
      <div className="card-title">🗺️ 地区口味图鉴 <span className="more">7 个市场各自独立界面 · 完整排行（最喜欢 → 最不喜欢）· 口味每年都在变</span></div>
      <div className="row wrap" style={{ gap: 6, marginBottom: 10 }}>
        {MARKETS.map((m) => (
          <button key={m.id} className={`btn small ${region === m.id ? 'dark' : ''}`} onClick={() => { onRegionChange(m.id); setShowAll(false); setFilter('all'); }}>
            {m.flag} {m.name}
          </button>
        ))}
      </div>

      {/* 地区头图 */}
      <div className="notice" style={{ marginBottom: 10 }}>
        <div className="row wrap" style={{ gap: 8, alignItems: 'center' }}>
          <span style={{ fontSize: 22 }}>{def.flag}</span>
          <b style={{ fontSize: 16 }}>{def.name}</b>
          <span className="chip blue">{year} 年 · 共 {ranking.length} 个当年可用曲风</span>
          <span className="chip">{regionStat}</span>
        </div>
        <div className="small" style={{ marginTop: 5, lineHeight: 1.65 }}>{def.overview} <span className="muted">（{meta.note}）</span></div>
        <div className="row wrap" style={{ gap: 5, marginTop: 6 }}>
          <span className="tiny muted b">今年最爱：</span>
          {top3.map((r) => <span key={r.genre} className="chip red">{GENRE_MAP[r.genre]?.name} <b>×{r.taste.toFixed(2)}</b> · {r.score}分</span>)}
          <span className="tiny muted b" style={{ marginLeft: 6 }}>今年最冷门：</span>
          {cold3.map((r) => <span key={r.genre} className="chip">{GENRE_MAP[r.genre]?.name} ×{r.taste.toFixed(2)}</span>)}
          {rising.slice(0, 2).map((r) => <span key={r.genre} className="chip green" title="较去年升温">🔥 {GENRE_MAP[r.genre]?.name} ↑{r.delta}</span>)}
        </div>
      </div>

      <div className="palate-grid">
        {/* 左：完整排行 */}
        <div className="card flat" style={{ padding: 12 }}>
          <div className="row between wrap" style={{ gap: 6, marginBottom: 6 }}>
            <div className="card-title" style={{ fontSize: 15, margin: 0 }}>🏆 {year} 年 {def.name}口味排行 <span className="tiny muted" style={{ fontWeight: 400 }}>从最喜欢 → 最不喜欢</span></div>
            <div className="row wrap" style={{ gap: 4 }}>
              {([['all', '全部排行'], ['up', '↑ 升温最快'], ['down', '↓ 降温最快'], ['cold', '最不喜欢']] as const).map(([k, label]) => (
                <button key={k} className={`btn tiny ${filter === k ? 'primary' : 'ghost'}`} onClick={() => setFilter(k)}>{label}</button>
              ))}
            </div>
          </div>
          <div className="palate-row palate-head">
            <span className="palate-rank">排名</span>
            <span>曲风 / 档位</span>
            <span className="palate-col-bar">口味倍率（当地需求）</span>
            <span className="palate-score right">风向分</span>
            <span className="palate-trend">同比去年 · 明年预期</span>
          </div>
          <div className="col palate-list" style={{ gap: 2 }}>
            {shown.map((r) => (
              <div key={r.genre} className={`palate-row ${activeGenre === r.genre ? 'sel' : ''}`} title={`点击查看「${r.name}」在${def.name}的 1950–2035 口味走势`} onClick={() => setSeriesGenre(r.genre)}>
                <span className="palate-rank" style={{ color: r.rank <= 3 ? 'var(--warn-text)' : r.rank >= ranking.length - 2 ? 'var(--bad)' : 'var(--ink-2)' }}>#{r.rank}</span>
                <span className="row wrap palate-name" style={{ gap: 4 }}>
                  <b className="small">{r.name}</b>
                  <span className={`chip ${r.tier === '最爱' ? 'red' : r.tier === '热门' ? 'gold' : r.tier === '主流' ? 'blue' : r.tier === '冷门' ? 'dark' : ''}`} style={{ fontSize: 10, padding: '0 5px' }}>{r.tier}</span>
                </span>
                <span className="row palate-col-bar" style={{ gap: 5 }}>
                  <span className="grow"><Bar value={(r.taste / 1.9) * 100} color={r.taste >= 1.15 ? '#b5442c' : r.taste >= 0.85 ? '#c08a2e' : '#8a7a68'} thin /></span>
                  <span className="mono small" style={{ minWidth: 38, textAlign: 'right' }}>×{r.taste.toFixed(2)}</span>
                </span>
                <span className="mono b small palate-score right">{r.score}</span>
                <span className="tiny palate-trend">
                  <TrendTag delta={r.delta} dir={r.dir} /> <RankChangeTag change={r.rankChange} />
                  <span className="muted" style={{ display: 'block' }}>明年 #{r.nextRank} · {r.nextScore} 分</span>
                </span>
              </div>
            ))}
          </div>
          {filter === 'all' && visible.length > 16 && (
            <div className="row" style={{ marginTop: 6 }}>
              <button className="btn tiny ghost" onClick={() => setShowAll((v) => !v)}>{showAll ? '收起（只看前 16 名）' : `展开全部 ${visible.length} 个曲风（看到最不喜欢）`}</button>
            </div>
          )}
          {shown.length === 0 && <div className="empty">这个筛选下暂时没有曲风。</div>}
          <div className="tiny muted" style={{ marginTop: 8, lineHeight: 1.6 }}>
            「口味倍率」直接作用于当地销量与当地榜风向（×0.30 冷门 ~ ×1.90 狂爱）；「风向分」= 12 + (倍率 − 0.30) × 60，0–100。
            每个地区的口味 = 结构性偏好 × 真实年代浪潮 × 慢周期波动，<b>每年都在变</b>——去年红的今年可能降温，冷门也可能回潮；「明年」为按当前曲线推演的预期名次与分数，供分地区打单选曲参考。点击任意曲风行可在右侧查看它的年代走势曲线。
          </div>
        </div>

        {/* 右：走势 + 年代变迁 + 你的艺人/作品 + 打单建议 + 调研 */}
        <div className="col" style={{ gap: 10 }}>
          <div className="card flat" style={{ padding: 12 }}>
            <div className="row between wrap" style={{ gap: 6 }}>
              <div className="card-title" style={{ fontSize: 15, margin: 0 }}>📈 曲风口味走势（1950–2035）</div>
              <select className="input small" style={{ padding: '3px 7px', maxWidth: 190 }} value={activeGenre} onChange={(e) => setSeriesGenre(e.target.value)}>
                {ranking.map((r) => <option key={r.genre} value={r.genre}>#{r.rank} {GENRE_MAP[r.genre]?.name}（×{r.taste.toFixed(2)}）</option>)}
              </select>
            </div>
            <svg viewBox={`0 0 ${SW} ${SH}`} style={{ width: '100%', height: 150, marginTop: 4 }}>
              {[25, 50, 75].map((v) => (
                <g key={v}>
                  <line x1={SPADX} y1={yOf(v)} x2={SW - SPADX} y2={yOf(v)} stroke="var(--line)" strokeWidth="1" strokeDasharray="3 4" />
                  <text x={4} y={yOf(v) + 3} fontSize="9" fill="var(--muted)">{v}</text>
                </g>
              ))}
              <line x1={SPADX} y1={SH - SPADY} x2={SW - SPADX} y2={SH - SPADY} stroke="var(--line-2)" strokeWidth="1" />
              <polyline points={poly} fill="none" stroke="#b5442c" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
              {series.map((p) => <circle key={p.year} cx={xOf(p.year)} cy={yOf(p.score)} r={Math.abs(p.year - year) < 3 ? 3.6 : 2} fill={Math.abs(p.year - year) < 3 ? '#b5442c' : '#c08a2e'}><title>{p.year} 年：{def.name}对{GENRE_MAP[activeGenre]?.name}口味 ×{p.taste.toFixed(2)}（{p.score} 分）</title></circle>)}
              <line x1={curX} y1={SPADY - 4} x2={curX} y2={SH - SPADY} stroke="var(--accent)" strokeWidth="1.2" strokeDasharray="4 3" />
              <circle cx={curX} cy={curY} r="4.6" fill="#fff" stroke="#b5442c" strokeWidth="2.2" />
              <text x={SPADX} y={SH - 4} fontSize="9" fill="var(--muted)">1950</text>
              <text x={xOf(1980)} y={SH - 4} fontSize="9" fill="var(--muted)" textAnchor="middle">1980</text>
              <text x={xOf(2010)} y={SH - 4} fontSize="9" fill="var(--muted)" textAnchor="middle">2010</text>
              <text x={SW - SPADX} y={SH - 4} fontSize="9" fill="var(--muted)" textAnchor="end">2035</text>
            </svg>
            <div className="row wrap" style={{ gap: 5, alignItems: 'center' }}>
              <b className="small">{GENRE_MAP[activeGenre]?.name}</b>
              <span className="chip">今年排行 #{seriesInfo.rank}/{seriesInfo.total}</span>
              <span className={`chip ${seriesInfo.tier === '最爱' ? 'red' : seriesInfo.tier === '热门' ? 'gold' : seriesInfo.tier === '主流' ? 'blue' : ''}`}>{seriesInfo.tier} · ×{seriesInfo.taste.toFixed(2)}</span>
              <span className="chip"><TrendTag delta={seriesInfo.delta} dir={seriesInfo.dir} /></span>
              <span className="chip">明年 #{seriesInfo.nextRank}（{seriesInfo.nextScore} 分）</span>
            </div>
            <div className="tiny muted" style={{ marginTop: 4 }}>曲线为该曲风在{def.name}的口味分（0–100）。圆点可悬停查看各年份口味倍率；虚线为当前年份 {year}。</div>
          </div>

          <div className="card flat" style={{ padding: 12 }}>
            <div className="card-title" style={{ fontSize: 15 }}>🕰️ 年代口味变迁 <span className="more">口味不会一直不变</span></div>
            <table className="plain">
              <thead><tr><th>年代</th><th>#1</th><th>#2</th><th>#3</th><th>最冷门</th></tr></thead>
              <tbody>
                {decadeFavs.map((f, i) => {
                  const changed = i > 0 && decadeFavs[i - 1].topGenre !== f.topGenre;
                  return (
                    <tr key={f.year}>
                      <td><b>{f.year}s</b>{changed && <span className="chip gold" style={{ fontSize: 10, padding: '0 4px', marginLeft: 3 }}>换新宠</span>}</td>
                      {f.top.map((t) => <td key={t.genre} className="small">{GENRE_MAP[t.genre]?.name} <span className="tiny muted mono">×{t.taste.toFixed(2)}</span></td>)}
                      <td className="tiny muted">{GENRE_MAP[f.cold[0]?.genre]?.name} <span className="mono">×{f.cold[0]?.taste.toFixed(2)}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <div className="tiny muted" style={{ marginTop: 4 }}>每格为该年代节点的当地口味倍率：可以看到 {def.name} 的当红曲风如何随年代更替。</div>
          </div>

          <div className="card flat" style={{ padding: 12 }}>
            <div className="card-title" style={{ fontSize: 15 }}>🎯 分地区打单建议（{year} 年）</div>
            <div className="small" style={{ lineHeight: 1.7 }}>
              <div>🥇 <b>今年最吃香：</b>{top3.map((r) => `${GENRE_MAP[r.genre]?.name}（#${r.rank} ×${r.taste.toFixed(2)}）`).join('、')}</div>
              <div>📈 <b>升温最快：</b>{rising.length ? rising.map((r) => `${GENRE_MAP[r.genre]?.name} ↑${r.delta}`).join('、') : '今年整体平稳，关注明年预期'}；<b>📉 降温中：</b>{falling.length ? falling.map((r) => `${GENRE_MAP[r.genre]?.name} ↓${Math.abs(r.delta)}`).join('、') : '—'}</div>
              <div>🎵 <b>打单策略：</b>同一张多曲风专辑可按市场口味分别打单——把当地排行靠前的曲风曲目发单曲并勾选该地区发行/投放地区营销；排行靠后的曲风在當地会明显打折（如乡村在日韩/拉美/欧陆偏小众）。</div>
            </div>
            <div className="section-label">旗下艺人 / 在宣作品 对{def.name}口味</div>
            {artistFits.length === 0 && releaseFits.length === 0 && <div className="empty">签约艺人或发行作品后，这里会显示 TA 们 / 作品在本地区的口味契合度。</div>}
            <div className="col" style={{ gap: 4 }}>
              {artistFits.map(({ a, info }) => (
                <div key={a.id} className="row between small" style={{ background: 'var(--card-2)', borderRadius: 8, padding: '4px 8px', gap: 6 }}>
                  <span>🎤 <b>{a.name}</b> <span className="muted">· {GENRE_MAP[a.genre]?.name}</span></span>
                  <span className="row" style={{ gap: 4 }}>
                    <span className="chip" style={{ fontSize: 10, padding: '0 5px' }}>#{info.rank}/{info.total}</span>
                    <span className={`chip ${info.taste >= 1.15 ? 'green' : info.taste < 0.75 ? 'red' : ''}`} style={{ fontSize: 10, padding: '0 5px' }}>×{info.taste.toFixed(2)}</span>
                    <span className="tiny"><TrendTag delta={info.delta} dir={info.dir} /></span>
                  </span>
                </div>
              ))}
              {releaseFits.map(({ r, g, info }) => (
                <div key={r.id} className="row between small" style={{ background: 'var(--card-2)', borderRadius: 8, padding: '4px 8px', gap: 6 }}>
                  <span>💿 <b>{r.title}</b> <span className="muted">· 本区代表曲风 {GENRE_MAP[g]?.name}</span></span>
                  <span className="row" style={{ gap: 4 }}>
                    <span className="chip" style={{ fontSize: 10, padding: '0 5px' }}>#{info.rank}/{info.total}</span>
                    <span className={`chip ${info.taste >= 1.15 ? 'green' : info.taste < 0.75 ? 'red' : ''}`} style={{ fontSize: 10, padding: '0 5px' }}>×{info.taste.toFixed(2)}</span>
                    <span className="tiny"><TrendTag delta={info.delta} dir={info.dir} /></span>
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="card flat" style={{ padding: 12 }}>
            <div className="card-title" style={{ fontSize: 15 }}>📚 当地口味参考（调研摘要）</div>
            <div className="col" style={{ gap: 4 }}>
              {def.eras.map((e) => (
                <div key={e.label} className="small" style={{ background: 'var(--card-2)', borderRadius: 8, padding: '5px 9px', lineHeight: 1.6 }}>
                  <b>{e.label}</b> <span className="muted">（{e.from}–{Math.min(2029, e.to)}）：</span>{e.text}
                </div>
              ))}
            </div>
            <div className="tiny muted" style={{ marginTop: 6 }}>调研口径：综合 IFPI/RIAA/Oricon/Circle/BPI 等市场报告、流媒体平台与本地乐坛历史资料整理（按游戏内 34 个曲风映射）。口味倍率同时驱动海外销量、地区榜风向、分地区打单与专辑各市场选曲。</div>
          </div>
        </div>
      </div>
    </div>
  );
}
