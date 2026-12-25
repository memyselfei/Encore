/* 详细走势图：多序列 SVG 折线/面积图（坐标轴、刻度、网格、图例、悬停/触摸提示十字线），以及艺人走势卡片 */
import React, { useMemo, useRef, useState } from 'react';
import { useStore } from '../store';
import type { Artist } from '../game/types';
import { fmtNum } from './components';
import { collapseRankTokens } from '../game/chartformat';

export interface TrendSeries {
  name: string;
  color: string;
  values: (number | null)[];
  axis?: 'left' | 'right';
  area?: boolean;
  dashed?: boolean;
  fmt?: (v: number) => string;
  rank?: boolean; // 名次序列：缺失值显示为 OUT（出榜）
}

export function TrendChart({ labels, series, height = 180, invertY = false, yMinZero = true, yMax, valueFmt, rightFmt, emptyText = '数据不足，暂无走势曲线', showDetail = true, detailTitle, detailWidth = 216, weeksOnChart, onOpen, peakValue }: {
  labels: string[];
  series: TrendSeries[];
  height?: number;
  invertY?: boolean;
  yMinZero?: boolean;
  yMax?: number; // 左轴上限（如热度 0–100 固定上限）
  valueFmt?: (v: number) => string;
  rightFmt?: (v: number) => string;
  emptyText?: string;
  showDetail?: boolean;
  detailTitle?: string;
  detailWidth?: number;
  weeksOnChart?: number; // 右侧明细显示的在榜周数（名次图；未传时按当前窗口内非空名次自动计数）
  onOpen?: () => void; // 点击走势图打开另一个菜单（如每周点数与情况弹窗）
  peakValue?: number | null; // r89：名次序列的官方最高名次（peak）；传入后在图上用金色虚线 + 金点 +【】标出
}) {
  const W = 720, H = height, ML = 56, MR = series.some((s) => s.axis === 'right') ? 56 : 16, MT = 12, MB = 26;
  const [hover, setHover] = useState<number | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const n = labels.length;
  const lf = valueFmt ?? ((v: number) => fmtNum(v));
  const rf = rightFmt ?? lf;
  const fmtCell = (sr: TrendSeries, v: number | null | undefined): string => {
    if (v == null || !Number.isFinite(v)) return '—';
    return sr.fmt ? sr.fmt(v) : ((sr.axis === 'right' ? rf : lf)(v));
  };
  const seqSeries = series.find((sr) => sr.rank) ?? null;
  const primarySeries = seqSeries ?? series[0] ?? null;
  const shownOnChart = seqSeries ? seqSeries.values.filter((v) => v != null && Number.isFinite(v)).length : null;
  const chartWeeksCount = seqSeries ? (weeksOnChart ?? shownOnChart) : null;
  // r89：peak 标注（仅名次序列）：优先用调用方传入的官方 peak；否则取窗口内最小名次
  const peakInfo = useMemo(() => {
    if (!seqSeries) return null;
    let best = Infinity, bestIdx = -1;
    seqSeries.values.forEach((v, i) => { if (v != null && Number.isFinite(v) && v < best) { best = v; bestIdx = i; } });
    const declared = peakValue != null && Number.isFinite(peakValue) ? Math.round(peakValue) : null;
    const target = declared ?? (best < Infinity ? Math.round(best) : null);
    if (target == null) return null;
    let idx = seqSeries.values.findIndex((v) => v != null && Number.isFinite(v) && Math.round(v) === target);
    if (idx < 0) idx = bestIdx;
    if (idx < 0) return null;
    return { value: target, idx };
  }, [seqSeries, peakValue]);


  const calc = useMemo(() => {
    const collect = (axis: 'left' | 'right') => {
      let lo = Infinity, hi = -Infinity;
      for (const s of series) {
        if ((s.axis ?? 'left') !== axis) continue;
        for (const v of s.values) { if (v == null || !Number.isFinite(v)) continue; if (v < lo) lo = v; if (v > hi) hi = v; }
      }
      if (!Number.isFinite(lo) || !Number.isFinite(hi)) return null;
      if (lo === hi) { lo = yMinZero && !invertY ? Math.min(0, lo - 1) : lo - 1; hi = hi + 1; }
      if (yMinZero && axis === 'left' && !invertY && lo > 0) lo = 0;
      if (!invertY && axis === 'left' && hi < 0) hi = 0;
      const span = hi - lo || 1;
      if (!invertY) { const pad = span * 0.08; hi += pad; if (!(yMinZero && lo === 0)) lo -= pad; }
      if (yMax != null && axis === 'left' && !invertY && hi > yMax) hi = yMax;
      return { lo, hi };
    };
    return { left: collect('left'), right: collect('right') };
  }, [series, invertY, yMinZero, yMax]);

  const hasData = (calc.left || calc.right) && n > 0;
  const plotW = W - ML - MR, plotH = H - MT - MB;
  const xOf = (i: number) => n <= 1 ? ML + plotW / 2 : ML + (i / (n - 1)) * plotW;
  const yOf = (v: number, axis: 'left' | 'right') => {
    const sc = axis === 'right' ? calc.right : calc.left;
    if (!sc) return MT + plotH;
    const t = (v - sc.lo) / (sc.hi - sc.lo || 1);
    return invertY ? MT + Math.min(1, Math.max(0, t)) * plotH : MT + (1 - Math.min(1, Math.max(0, t))) * plotH;
  };

  const handleMove = (clientX: number) => {
    const el = wrapRef.current; if (!el || n === 0) return;
    const rect = el.getBoundingClientRect();
    const vbX = ((clientX - rect.left) / rect.width) * W;
    const idx = n <= 1 ? 0 : Math.round(((vbX - ML) / plotW) * (n - 1));
    setHover(Math.max(0, Math.min(n - 1, idx)));
  };

  const xTickIdx = (() => {
    if (n <= 1) return [0];
    const count = Math.min(6, n);
    const arr: number[] = [];
    for (let k = 0; k < count; k++) arr.push(Math.round((k / (count - 1)) * (n - 1)));
    return Array.from(new Set(arr));
  })();

  return (
    <div style={{ width: '100%' }}>
      <div className="row wrap" style={{ gap: 10, marginBottom: 4 }}>
        {series.map((s) => {
          const last = [...s.values].reverse().find((v) => v != null) ?? null;
          return (
            <span key={s.name} className="row" style={{ gap: 5, fontSize: 11.5 }} title={s.name}>
              <i style={{ display: 'inline-block', width: 14, height: 0, borderTop: `3px ${s.dashed ? 'dashed' : 'solid'} ${s.color}`, borderRadius: 2 }} />
              <span className="muted">{s.name}</span>
              {last != null && <b className="mono">{s.fmt ? s.fmt(last) : ((s.axis === 'right' ? rf : lf)(last))}</b>}
            </span>
          );
        })}
        {peakInfo && <span className="trend-peak-chip" title="最高名次（peak）在曲线上用金色虚线、金点与【方括号】标出">🏆 最高 #{peakInfo.value}{labels[peakInfo.idx] ? ` · ${labels[peakInfo.idx]}` : ''}</span>}
      </div>
      {!hasData ? <div className="empty" style={{ padding: 16 }}>{emptyText}</div> : (
        <div className="trend-with-detail">
        <div ref={wrapRef} className="trend-plot" style={{ position: 'relative', userSelect: 'none', cursor: onOpen ? 'pointer' : undefined }} onClick={onOpen} title={onOpen ? '点击查看每周点数与情况' : undefined}>
          <svg viewBox={`0 0 ${W} ${H}`} style={{ display: 'block', width: '100%', height: 'auto', touchAction: 'pan-y' }}
            onMouseMove={(e) => handleMove(e.clientX)} onMouseLeave={() => setHover(null)}
            onTouchStart={(e) => { if (e.touches[0]) handleMove(e.touches[0].clientX); }}
            onTouchMove={(e) => { if (e.touches[0]) handleMove(e.touches[0].clientX); }}>
            {/* 网格与左轴刻度 */}
            {[0, 1, 2, 3].map((k) => {
              const y = MT + (k / 3) * plotH;
              const sc = calc.left;
              const val = sc ? (invertY ? sc.lo + (k / 3) * (sc.hi - sc.lo) : sc.hi - (k / 3) * (sc.hi - sc.lo)) : 0;
              return (
                <g key={k}>
                  <line x1={ML} y1={y} x2={W - MR} y2={y} stroke="var(--line)" strokeDasharray={k === 3 ? undefined : '3 4'} />
                  {sc && <text x={ML - 6} y={y + 3.5} textAnchor="end" fontSize="10.5" fill="var(--ink-3)" fontFamily="Consolas, monospace">{lf(val)}</text>}
                </g>
              );
            })}
            {/* 右轴刻度 */}
            {calc.right && [0, 1, 2].map((k) => {
              const y = MT + (k / 2) * plotH;
              const sc = calc.right!;
              const val = invertY ? sc.lo + (k / 2) * (sc.hi - sc.lo) : sc.hi - (k / 2) * (sc.hi - sc.lo);
              return <text key={k} x={W - MR + 6} y={y + 3.5} textAnchor="start" fontSize="10.5" fill="var(--ink-3)" fontFamily="Consolas, monospace">{rf(val)}</text>;
            })}
            {/* X 轴刻度 */}
            {xTickIdx.map((i) => (
              <text key={i} x={xOf(i)} y={H - 8} textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'} fontSize="10.5" fill="var(--ink-3)">{labels[i]}</text>
            ))}
            {/* r89：peak 金色水平线 + 标注 */}
            {peakInfo && calc.left && (() => {
              const py = yOf(peakInfo.value, seqSeries?.axis ?? 'left');
              return (
                <g pointerEvents="none">
                  <line x1={ML} y1={py} x2={W - MR} y2={py} stroke="#f59e0b" strokeWidth="1.2" strokeDasharray="5 4" opacity="0.82" />
                  <text x={W - MR - 2} y={py < MT + 15 ? py + 13 : py - 5} textAnchor="end" fontSize="10.5" fontWeight="700" fill="#d97706">最高 #{peakInfo.value}</text>
                </g>
              );
            })()}
            {/* 面积 + 折线 */}
            {series.map((s) => {
              const ax = s.axis ?? 'left';
              if (!calc[ax]) return null;
              const segs: { i: number; v: number }[][] = []; let cur: { i: number; v: number }[] = [];
              s.values.forEach((v, i) => { if (v == null || !Number.isFinite(v)) { if (cur.length) segs.push(cur); cur = []; } else cur.push({ i, v }); });
              if (cur.length) segs.push(cur);
              const baseY = MT + plotH;
              return (
                <g key={s.name}>
                  {s.area && segs.map((seg, si) => seg.length > 1 ? (
                    <path key={si} d={`M ${xOf(seg[0].i)} ${baseY} ` + seg.map((p) => `L ${xOf(p.i)} ${yOf(p.v, ax)}`).join(' ') + ` L ${xOf(seg[seg.length - 1].i)} ${baseY} Z`} fill={s.color} opacity="0.1" />
                  ) : null)}
                  {segs.map((seg, si) => (
                    <g key={si}>
                      {seg.length > 1 && <polyline points={seg.map((p) => `${xOf(p.i)},${yOf(p.v, ax)}`).join(' ')} fill="none" stroke={s.color} strokeWidth="2.2" strokeDasharray={s.dashed ? '5 4' : undefined} strokeLinejoin="round" strokeLinecap="round" />}
                      {(seg.length <= 26 || seg.length === 1) && seg.map((p) => <circle key={p.i} cx={xOf(p.i)} cy={yOf(p.v, ax)} r="2.6" fill="var(--card)" stroke={s.color} strokeWidth="1.8" />)}
                      {seg.length > 26 && <circle cx={xOf(seg[seg.length - 1].i)} cy={yOf(seg[seg.length - 1].v, ax)} r="3" fill={s.color} />}
                    </g>
                  ))}
                </g>
              );
            })}
            {/* r89：peak 金点（在折线之上） */}
            {peakInfo && seqSeries && (() => {
              const v = seqSeries.values[peakInfo.idx];
              if (v == null || !Number.isFinite(v)) return null;
              const px = xOf(peakInfo.idx), py = yOf(v, seqSeries.axis ?? 'left');
              return (
                <g pointerEvents="none">
                  <circle cx={px} cy={py} r="8.5" fill="#f59e0b" opacity="0.2" />
                  <circle cx={px} cy={py} r="6.5" fill="none" stroke="#f59e0b" strokeWidth="1.4" opacity="0.85" />
                  <circle cx={px} cy={py} r="4.2" fill="#f59e0b" stroke="#ffffff" strokeWidth="1.5" />
                </g>
              );
            })()}
            {/* 悬停十字线 */}
            {hover != null && (
              <g pointerEvents="none">
                <line x1={xOf(hover)} y1={MT} x2={xOf(hover)} y2={MT + plotH} stroke="var(--line-2)" strokeDasharray="3 3" />
                {series.map((s) => { const v = s.values[hover]; if (v == null || !Number.isFinite(v)) return null; return <circle key={s.name} cx={xOf(hover)} cy={yOf(v, s.axis ?? 'left')} r="4" fill={s.color} stroke="var(--card)" strokeWidth="1.6" />; })}
              </g>
            )}
          </svg>
          {hover != null && (
            <div style={{ position: 'absolute', top: 6, left: `${Math.max(14, Math.min(86, (xOf(hover) / W) * 100))}%`, transform: 'translateX(-50%)', background: 'rgba(28,22,18,.94)', color: '#f6ecd8', borderRadius: 9, padding: '6px 9px', fontSize: 11.5, pointerEvents: 'none', whiteSpace: 'nowrap', zIndex: 5, boxShadow: '0 6px 18px rgba(0,0,0,.25)' }}>
              <div style={{ fontWeight: 700, marginBottom: 2 }}>{labels[hover]}</div>
              {series.map((s) => {
                const v = s.values[hover];
                return <div key={s.name} style={{ display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ opacity: .82 }}><i style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 2, background: s.color, marginRight: 4 }} />{s.name}</span>
                  <b style={{ fontFamily: 'Consolas, monospace' }}>{fmtCell(s, v)}</b>
                </div>;
              })}
            </div>
          )}
        </div>
        {showDetail && primarySeries && (
          <div className="trend-detail" style={{ width: detailWidth }}>
            <div className="trend-detail-top" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
              <span className="trend-detail-title" style={{ color: primarySeries.color }}>{detailTitle ?? (seqSeries ? '名次序列' : primarySeries.name)}</span>
              {chartWeeksCount != null && <span className="chip gold" style={{ fontSize: 10.5, padding: '1px 7px' }}>在榜 {chartWeeksCount} 周</span>}
            </div>
            <div className="trend-seq trend-seq-fill" title="逐周数据（连续未上榜合并为 OUT×N，不逐周重复）">
              {(() => {
                const toks: { start: number; text: string; out: boolean }[] = [];
                let i = 0;
                while (i < labels.length) {
                  const v = primarySeries.values[i];
                  const out = v == null || !Number.isFinite(v);
                  if (out && primarySeries.rank) {
                    let j = i + 1;
                    while (j < labels.length) { const nv = primarySeries.values[j]; if (nv == null || !Number.isFinite(nv)) j++; else break; }
                    const n = j - i;
                    toks.push({ start: i, text: n > 1 ? `OUT×${n}` : 'OUT', out: true });
                    i = j;
                  } else {
                    const raw = out ? '—' : primarySeries.rank ? String(Math.round(v as number)) : (primarySeries.fmt ? primarySeries.fmt(v as number) : ((primarySeries.axis === 'right' ? rf : lf)(v as number))).replace(/^\$/, '');
                    toks.push({ start: i, text: raw, out: false });
                    i += 1;
                  }
                }
                return toks.map((tok, ti) => {
                  const isPeak = !!peakInfo && peakInfo.value != null && !tok.out && Math.abs(parseFloat(tok.text) - peakInfo.value) < 0.5;
                  return (
                    <React.Fragment key={tok.start}>
                      {ti > 0 && <span className="seq-dash">-</span>}
                      <span className={`seq-tok ${tok.out ? 'out' : ''} ${isPeak ? 'peak' : ''} ${hover != null && tok.start === hover ? 'on' : ''}`} title={isPeak ? `最高名次 #${peakInfo!.value}` : undefined} onMouseEnter={() => setHover(tok.start)}>{isPeak ? `【${tok.text}】` : tok.text}</span>
                    </React.Fragment>
                  );
                });
              })()}
            </div>
          </div>
        )}
        </div>
      )}
    </div>
  );
}


/* 名次序列文本：如 走势 2-6-3-OUT-3-OUT；单曲不省略，专辑超过 100 周时由调用方传入 collapseOver=100 只显示前 20 周与后 20 周 */
export function SequenceLine({ tokens, label = '走势', collapseOver = 999999, head = 20, tail = 20, rank = true, peak }: {
  tokens: (number | string | null | undefined)[];
  label?: string;
  collapseOver?: number;
  head?: number;
  tail?: number;
  rank?: boolean;
  peak?: number | null; // r89：官方最高名次；未传时取名次序列里的最小值
}) {
  type SeqTok = { text: string; out: boolean; ellipsis: boolean; count?: number };
  // r66：连续「未上榜 / OUT」合并成一个 OUT×N token，不再逐周重复 OUT；r67：非名次序列缺失显示 — 不折叠
  const norm: SeqTok[] = collapseRankTokens(tokens, undefined, rank).map((tk) => ({ text: tk.text, out: tk.out, ellipsis: false, count: tk.count }));
  let parts: SeqTok[] = norm;
  if (norm.length > collapseOver) {
    const omitted = norm.length - head - tail;
    parts = [...norm.slice(0, head), { text: `… 省略 ${omitted} 周 …`, out: false, ellipsis: true }, ...norm.slice(-tail)];
  }
  if (!parts.length) return null;
  // r89：peak 用金色 +【方括号】标出（官方 peak 优先，其次取序列最小名次）
  let peakNum: number | null = null;
  if (rank) {
    if (peak != null && Number.isFinite(peak)) peakNum = Math.round(peak);
    else {
      let best = Infinity;
      for (const tk of norm) {
        if (tk.out || tk.ellipsis) continue;
        const n = parseFloat(tk.text);
        if (Number.isFinite(n) && n < best) best = n;
      }
      if (best < Infinity) peakNum = Math.round(best);
    }
  }
  return (
    <div className="trend-seq-line">
      <span className="trend-seq-label">{label}</span>
      <span className="trend-seq-tokens">
        {parts.map((p, i) => {
          const isPeak = peakNum != null && !p.out && !p.ellipsis && Math.abs(parseFloat(p.text) - peakNum) < 0.5;
          return (
            <React.Fragment key={i}>
              {i > 0 && !p.ellipsis && !parts[i - 1].ellipsis && <span className="dash">-</span>}
              {p.ellipsis ? <span className="ellipsis">{p.text}</span> : <span className={`tk ${p.out ? 'out' : ''} ${isPeak ? 'peak' : ''}`} title={isPeak ? `最高名次 #${peakNum}` : undefined}>{isPeak ? `【${p.text}】` : p.text}</span>}
            </React.Fragment>
          );
        })}
        {peakNum != null && <span className="seq-peak-tag" title="peak = 在榜最高名次">最高 #{peakNum}</span>}
      </span>
    </div>
  );
}

/* ------------------------------- 艺人走势卡片（Era 工作台内嵌） ------------------------------- */

export function ArtistTrendCard({ artist }: { artist: Artist }) {
  const s = useStore((st) => st.state)!;
  const [metric, setMetric] = useState<'fans' | 'reputation' | 'buzz'>('fans');
  const tr = artist.trend ?? [];
  const labels = tr.map((t) => `${Math.floor(t.w / 52) + s.startYear}·W${(t.w % 52) + 1}`);
  const series: TrendSeries[] = metric === 'fans'
    ? [{ name: '总粉丝', color: '#b5442c', values: tr.map((t) => t.f), area: true }, { name: '死忠粉', color: '#2f6f68', values: tr.map((t) => t.d) }]
    : metric === 'reputation'
      ? [{ name: '公众口碑', color: '#3b6fb0', values: tr.map((t) => t.pr) }, { name: '粉圈口碑', color: '#b5442c', values: tr.map((t) => t.fr) }, { name: '厂牌知名度', color: '#c08a2e', values: tr.map((t) => t.fm), dashed: true }]
      : [{ name: '话题度', color: '#c08a2e', values: tr.map((t) => t.b), area: true }, { name: '公众口碑', color: '#3b6fb0', values: tr.map((t) => t.pr) }, { name: '粉圈口碑', color: '#b5442c', values: tr.map((t) => t.fr) }];
  const latest = tr[tr.length - 1];
  const first = tr[0];
  return (
    <div className="card" style={{ marginBottom: 14 }}>
      <div className="card-title">📈 艺人走势（最近 {tr.length} 周 · 每周记录）
        <span className="more">
          <span className="row" style={{ gap: 4 }}>
            {([['fans', '粉丝 / 死忠'], ['reputation', '口碑 / 知名度'], ['buzz', '话题度 / 口碑']] as const).map(([k, label]) => (
              <button key={k} className={`btn tiny ${metric === k ? 'dark' : 'ghost'}`} onClick={() => setMetric(k)}>{label}</button>
            ))}
          </span>
        </span>
      </div>
      {tr.length > 1 ? (
        <TrendChart labels={labels} series={series} height={168} valueFmt={metric === 'fans' ? (v) => fmtNum(v) : (v) => `${Math.round(v)}`} />
      ) : <div className="empty">走势数据将从下一周开始记录（每周自动保存粉丝、死忠、话题度、知名度与双口碑）；旧存档积累 1 周后即可看到曲线。</div>}
      {latest && first && (
        <div className="row wrap" style={{ gap: 6, marginTop: 6 }}>
          <span className="chip">粉丝 {fmtNum(first.f)} → {fmtNum(latest.f)}（{latest.f - first.f >= 0 ? '+' : ''}{fmtNum(latest.f - first.f)}）</span>
          <span className="chip">死忠 {fmtNum(first.d)} → {fmtNum(latest.d)}</span>
          <span className="chip">话题度 {first.b} → {latest.b}</span>
          <span className="chip">知名度 {first.fm} → {latest.fm}</span>
          <span className="chip">公众口碑 {first.pr} → {latest.pr}</span>
          <span className="chip">粉圈口碑 {first.fr} → {latest.fr}</span>
        </div>
      )}
    </div>
  );
}

