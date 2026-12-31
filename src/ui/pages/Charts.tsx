/* 榜单中心：周榜（单曲/专辑/地区榜）、规则与折算表、年榜、十年榜、历史总榜、我的纪录 */
import React, { useMemo, useState } from 'react';
import { useStore } from '../../store';
import type { AccumEntry, AllTimeEntry, ChartRow, GameState, RegionChartKind, Release, WeekMetrics } from '../../game/types';
import { ERAS, eraForYear, formulaFor, formulaSummaryText, albumRuleNoteFor, allTimeCoeffLabel, allTimeCoefficient } from '../../game/eras';
import { recurrentRuleFor, metricsForRivalSingle, metricsForArchivedRow } from '../../game/charts';
import { absWeekToYearWeek, getUSArchivedYear } from '../../game/chartarchive';
import { ukChartRulesNote } from '../../game/ukcharts';
import { GENRE_MAP } from '../../game/genres';
import { CoverArt, Modal, Sparkline, TrendArrow, Bar, fmtNum, fmtPoints, fmtCompact as fmtCompactNum, fmtMoney, fmtStreams, StatusBadge } from '../components';
import { TrendChart, SequenceLine } from '../TrendChart';
import { REGION_CHART_DEFS, TOUR_CHART_DEF, regionChartHistory, japanBaiqiOf, baiqiLabel, regionYearChart, regionYearList, regionMarketDef, regionChartTitle, regionLiveYearChart } from '../../game/regioncharts';
import { marketFormulaText, marketSpec, type ChartMarketId } from '../../game/multicharts';
import { localSceneFeed, localTopArtists, SCENE_LANGUAGE, type SceneMarketId } from '../../game/localscene';
import { listUSWeeks, getUSWeekByAbs, regionWeekList, getRegionWeekSnapshot, chartRetentionStats } from '../../game/chartarchive';
import { chartYearLiveMeta, yearEndAvailableYears, yearEndView } from '../../game/yearend';
import { REGIONS, REGION_MARKETING_LEVELS, regionScale } from '../../game/global';
import { FormatAirplayCharts } from '../FormatAirplayCharts';

type Tab = 'single' | 'album' | 'region' | 'airplay' | 'live' | 'year' | 'decade' | 'alltime' | 'records';

export function ChartsPage() {
  const { state, openModal } = useStore();
  const [tab, setTab] = useState<Tab>('single');
  const [onlyMine, setOnlyMine] = useState(false);
  const [q, setQ] = useState('');
  const [weekAbs, setWeekAbs] = useState<number | null>(null);
  const [detail, setDetail] = useState<ChartRow | null>(null);
  const [showRules, setShowRules] = useState(false);
  if (!state) return null;
  const s = state;
  const year = s.date.year;
  const era = eraForYear(year);
  // 全部历史周榜永久留存：最近周列表 + 各归档年份（listUSWeeks），选中归档周时按年解码
  const weekRefs = listUSWeeks(s);
  const latestRef = weekRefs[0];
  const selRef = weekRefs.find((r) => r.absWeek === (weekAbs ?? latestRef?.absWeek)) ?? latestRef;
  const archivedYears = Array.from(new Set(weekRefs.filter((r) => r.archived).map((r) => r.year))).sort((a, b) => b - a);
  const recentRefs = weekRefs.filter((r) => !r.archived);
  const archivedSel = selRef ? getUSWeekByAbs(s, selRef.absWeek) : undefined;
  // 最新一周直接使用实时榜单（带完整 metrics），归档周才用精简解码快照
  const isLiveSel = !!selRef && !selRef.archived && (selRef.absWeek === s.charts.lastWeekAbs || selRef.absWeek === s.date.absWeek);
  const selWeek = isLiveSel ? { absWeek: s.charts.lastWeekAbs ?? s.date.absWeek, year: s.date.year, week: s.date.week, singles: s.charts.lastSingles ?? [], albums: s.charts.lastAlbums ?? [] } : archivedSel;
  // r89：查看归档周时，从相邻归档年（前一年 / 当年 / 后一年）回放每一首歌的名次序列，保证归档里的所有单曲也能看到自己的走势 / OUT 缺口
  const archiveRunIndex = (() => {
    const idx = new Map<string, { absWeek: number; pos: number; points: number }[]>();
    if (isLiveSel || !selRef) return idx;
    const ys = [selRef.year - 1, selRef.year, selRef.year + 1];
    const seenW = new Set<number>();
    const weeks: { absWeek: number; singles: ChartRow[]; albums: ChartRow[] }[] = [];
    for (const y of ys) {
      let ws: ReturnType<typeof getUSArchivedYear>;
      try { ws = getUSArchivedYear(s, y); } catch { ws = undefined; }
      if (!ws) continue;
      for (const w of ws) if (!seenW.has(w.absWeek)) { seenW.add(w.absWeek); weeks.push(w); }
    }
    weeks.sort((a, b) => a.absWeek - b.absWeek);
    for (const w of weeks) {
      for (const row of [...(w.singles ?? []), ...(w.albums ?? [])]) {
        if (!row?.id) continue;
        let arr = idx.get(row.id);
        if (!arr) idx.set(row.id, arr = []);
        if (!arr.length || arr[arr.length - 1].absWeek !== w.absWeek) arr.push({ absWeek: w.absWeek, pos: row.pos, points: row.points });
      }
    }
    return idx;
  })();
  const retention = chartRetentionStats(s);
  const rows: ChartRow[] = tab === 'single' ? (selWeek?.singles ?? s.charts.lastSingles) : tab === 'album' ? (selWeek?.albums ?? s.charts.lastAlbums) : [];
  const qq = q.trim().toLowerCase();
  const shown = rows.filter((r) => (!onlyMine || r.isPlayer) && (!qq || r.title.toLowerCase().includes(qq) || r.artist.toLowerCase().includes(qq) || r.labelName.toLowerCase().includes(qq)));
  const selIdx = selRef ? weekRefs.findIndex((r) => r.absWeek === selRef.absWeek) : -1;
  const newerRef = selIdx > 0 ? weekRefs[selIdx - 1] : undefined;
  const olderRef = selIdx >= 0 ? weekRefs[selIdx + 1] : undefined;
  const top3 = rows.slice(0, 3);

  const sparkFor = (row: ChartRow): number[] => {
    if (row.releaseId) {
      const rel = s.releases.find((r) => r.id === row.releaseId);
      const pos = rel?.chartRun ?? [];
      return pos.map((p) => p.pos);
    }
    const pool = s.rivals.activeSingles.concat(s.rivals.activeAlbums);
    const rv = pool.find((x) => x.id === row.id || x.id === row.rivalId);
    return rv?.run?.map((p) => p.pos) ?? [];
  };
  // ---- Billboard 风格周榜表格辅助 ----
  const selAbsWeek = selWeek?.absWeek ?? s.date.absWeek;
  const fmtCompact = (v: number | null | undefined, digits = 1): string => {
    if (v == null || !Number.isFinite(v)) return '—';
    return fmtCompactNum(v, digits);
  };
  const rivalOfRow = (r: ChartRow) => s.rivals.activeSingles.concat(s.rivals.activeAlbums).find((x) => x.id === r.id || x.id === r.rivalId);
  // r1029-B：归档周解码行不带 metrics，按当周同一口径反推销量/流媒体/电台；玩家作品优先从历史记录取当周真实值
  const metricsOfRow = (r: ChartRow): WeekMetrics | undefined => {
    if (r.metrics) return r.metrics;
    const yw = absWeekToYearWeek(s, selAbsWeek);
    const kind: 'single' | 'album' = tab === 'album' ? 'album' : 'single';
    if (r.releaseId) {
      const rel = s.releases.find((x) => x.id === r.releaseId);
      const h = rel?.history?.find((x) => x.absWeek === selAbsWeek);
      if (h) {
        const hm = metricsForArchivedRow(r, yw.year, kind);
        hm.units = h.units;
        hm.equivalentUnits = h.equivalentUnits ?? h.units;
        hm.streamsTotal = h.streamsTotal; hm.streamsWeighted = h.streamsTotal; hm.airplay = h.airplay;
        hm.chartUnits = h.equivalentUnits ?? h.units;
        return hm;
      }
    }
    return metricsForArchivedRow(r, yw.year, kind);
  };
  const prevOfRow = (r: ChartRow): { points?: number; units?: number; streams?: number; airplay?: number } | null => {
    const rel = r.releaseId ? s.releases.find((x) => x.id === r.releaseId) : undefined;
    if (rel?.history?.length) {
      const prevs = rel.history.filter((h) => h.absWeek < selAbsWeek);
      const ph = prevs[prevs.length - 1];
      if (ph) return { points: ph.points, units: ph.units, streams: ph.streamsTotal, airplay: ph.airplay };
    }
    const rv = rivalOfRow(r);
    if (rv?.run?.length) {
      const prevs = rv.run.filter((x) => x.absWeek < selAbsWeek);
      const ph = prevs[prevs.length - 1];
      if (ph) {
        // r89：对手作品只存每周名次 + 点数；用同一套按年代折算公式反推上周销量 / 流媒体 / 电台，
        // 让其他公司歌曲的 销量% / 流媒体% / 电台% 也能正常显示（与本周 metricsForRivalSingle 口径一致）。
        try {
          const yw = absWeekToYearWeek(s, ph.absWeek);
          const pm = metricsForRivalSingle({ ...rv, points: ph.points }, yw.year);
          return { points: ph.points, units: pm.units, streams: pm.streamsTotal, airplay: pm.airplay };
        } catch { return { points: ph.points }; }
      }
    }
    return null;
  };
  // r89：每个条目（玩家 / 对手厂牌 / 补位虚构 / 归档周）最近 12 周的走势名次（截至当前查看的周次）
  const trendRunOfRow = (r: ChartRow): number[] => {
    if (r.releaseId) {
      const rel = s.releases.find((x) => x.id === r.releaseId);
      const pr = (rel?.chartRun ?? []).filter((p) => p.absWeek <= selAbsWeek).map((p) => p.pos);
      if (pr.length) return pr;
    }
    const rv = rivalOfRow(r);
    const rvPos = (rv?.run ?? []).filter((p) => p.absWeek <= selAbsWeek).map((p) => p.pos);
    if (rvPos.length) return rvPos;
    const arc = archiveRunIndex.get(r.id);
    const arcPos = (arc ?? []).filter((p) => p.absWeek <= selAbsWeek).map((p) => p.pos);
    if (arcPos.length) return arcPos;
    return (s.charts.fillRuns?.[r.id] ?? []).filter((p) => p.absWeek <= selAbsWeek).map((p) => p.pos);
  };
  const pctOf = (cur: number | null | undefined, prev: number | null | undefined): { text: string; dir: 'up' | 'down' | 'flat' | 'none'; mag: number } => {
    if (cur == null || !Number.isFinite(cur) || prev == null || !Number.isFinite(prev)) return { text: '—', dir: 'none', mag: 0 };
    if (prev <= 0) return cur > 0 ? { text: 'NEW', dir: 'up', mag: 0 } : { text: '—', dir: 'none', mag: 0 };
    const r = Math.round(((cur - prev) / prev) * 100);
    if (r === 0) return { text: '0%', dir: 'flat', mag: 0 };
    return { text: `${r > 0 ? '+' : ''}${r}%`, dir: r > 0 ? 'up' : 'down', mag: Math.abs(r) };
  };
  const PctTd = ({ info, tone }: { info: { text: string; dir: string; mag?: number }; tone?: string }) => {
    const mag = info.mag ?? 0;
    const hi = info.dir === 'up' || info.dir === 'down' ? (mag >= 30 ? ' bb-pct-hi' : mag >= 10 ? ' bb-pct-mid' : '') : '';
    return <td className={`right mono bb-pct bb-pct-${info.dir}${hi}${tone ? ` bb-pct-tone-${tone}` : ''}`}>{info.text}</td>;
  };
  const fmtSheet = (v: number | null | undefined, digits = 1): string => {
    if (v == null || !Number.isFinite(v)) return '—';
    return fmtCompactNum(v, digits);
  };


  return (
    <div>
      <div className="page-head">
        <div>
          <h2>🏆 榜单中心</h2>
          <div className="sub">{era.singleChartName} · {era.albumChartName} · 周榜只保留美国 / 英国 / 欧洲 / 日本 Oricon + 全球巡演票房榜 · 韩/拉美/澳新保留销量与知名度但不设独立周榜 · 美国 9 张格式电台榜（r71） · 年榜归档</div>
        </div>
        <div className="grow" />
        <button className="btn small" onClick={() => setShowRules(true)}>📐 本周折算公式与规则</button>
        <button className="btn small ghost" onClick={() => openModal({ type: 'help', section: 'chart' })}>📖 完整榜单规则</button>
      </div>

      <div className="tabs">
        {([
          ['single', `🎵 ${era.singleChartName} 单曲`], ['album', `💿 ${era.albumChartName} 专辑`], ['region', '🌐 多市场榜单'], ['airplay', '📻 格式电台榜'],
          ['live', '📊 实时年榜'], ['year', '📅 年榜'], ['decade', '🗓️ 十年榜'], ...(Object.keys(s.allTimeSingles ?? {}).length > 0 ? [['alltime', '🏛️ 历史总榜']] : []), ['records', '🏅 我的纪录'],
        ] as [Tab, string][]).map(([id, label]) => <button key={id} className={`tab ${tab === id ? 'active' : ''}`} onClick={() => setTab(id)}>{label}</button>)}
      </div>

      {(tab === 'single' || tab === 'album') && (
        <>
          {top3.length > 0 && (
            <div className="chart-hero">
              {top3.map((r, i) => {
                const meta = metricsOfRow(r);
                const sub = tab === 'single'
                  ? (meta ? `纯销量 ${fmtNum(meta.units)} · 等效销量 ${fmtNum(meta.equivalentUnits ?? meta.units)} · 电台 ${meta.airplay.toFixed(0)}M听众 · 流媒 ${fmtStreams(meta.streamsTotal)}` : '点击查看详情')
                  : (meta ? `等效销量 ${fmtNum(meta.equivalentUnits ?? meta.chartUnits ?? meta.units)} · 消费量 ${fmtNum(meta.chartUnits ?? meta.units)} · 纯销量 ${fmtNum(meta.units)}${meta.sea ? ` · SEA ${fmtNum(meta.sea)}` : ''}${meta.tea ? ` · TEA ${fmtNum(meta.tea)}` : ''}` : '点击查看详情');
                return (
                  <div key={r.id} className="podium-card" style={{ background: i === 0 ? 'linear-gradient(135deg,#4c1d95 0%,#6d4aff 46%,#0ea5e9 100%)' : i === 1 ? 'linear-gradient(135deg,#0f172a 0%,#334155 52%,#0e7490 100%)' : 'linear-gradient(135deg,#78350f 0%,#b45309 52%,#f59e0b 100%)' }} onClick={() => setDetail(r)} title="点击查看详情">
                    <span className="rank-bg">#{i + 1}</span>
                    <CoverArt cover={r.cover} title={r.title} artist={r.artist} size={84} />
                    <div className="info">
                      <div className="ptitle" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.title}</div>
                      <div className="partist">{r.artist} · {r.labelName}{r.isPlayer ? '（旗下）' : ''}</div>
                      <div className="pstat"><span>💯 {fmtPoints(r.points)} 点</span><span>📈 在榜 {r.weeks} 周</span><span>最高 #{r.peak}</span></div>
                      <div className="pstat"><span>{sub}</span></div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <div className="card" style={{ padding: '12px 14px' }}>
            <div className="row wrap between" style={{ marginBottom: 8 }}>
              <div className="row wrap">
                <span className="b">第 {selWeek ? `${selWeek.year} 年第 ${selWeek.week} 周` : '本周'}榜单</span>
                <span className="chip">{rows.length} {tab === 'single' ? '首' : '张'}在榜</span>
                <span className="chip gold">冠军：{rows[0] ? `${rows[0].title} — ${rows[0].artist}` : '—'}</span>
                <span className="chip green">旗下在榜 {rows.filter((r) => r.isPlayer).length}</span>
                {rows.some((r) => r.pos === 1 && r.isPlayer) && <span className="chip red">🎉 旗下作品登顶！</span>}
                <label className="row small" style={{ gap: 4, cursor: 'pointer' }}><input type="checkbox" checked={onlyMine} onChange={(e) => setOnlyMine(e.target.checked)} /> 仅看我旗下</label><input className="input small" style={{ padding: '3px 8px', width: 150 }} placeholder="搜索歌名 / 艺人 / 厂牌…" value={q} onChange={(e) => setQ(e.target.value)} />
              </div>
              <div className="row">
                <span className="chip" title="全部历史周榜均永久留存，可任选年份与周次回看">📚 已留存 {retention.usWeeks} 周（{retention.usYears} 年归档）</span>
                <button className="btn tiny" disabled={!newerRef} title={newerRef ? `更新的一周：${newerRef.year} 年第 ${newerRef.week} 周` : '已是最新一周'} onClick={() => newerRef && setWeekAbs(newerRef.absWeek)}>‹ 更新</button>
                <button className="btn tiny" disabled={!olderRef} title={olderRef ? `更早的一周：${olderRef.year} 年第 ${olderRef.week} 周` : '没有更早的周榜了'} onClick={() => olderRef && setWeekAbs(olderRef.absWeek)}>更早 ›</button>
                <span className="small muted">查看往期：</span>
                <select className="input small" value={weekAbs ?? latestRef?.absWeek ?? ''} onChange={(e) => setWeekAbs(Number(e.target.value))} style={{ padding: '4px 8px' }}>
                  {recentRefs.length > 0 && <optgroup label="最近周榜">{recentRefs.map((r, i) => <option key={r.absWeek} value={r.absWeek}>{r.year} 年第 {r.week} 周{i === 0 ? '（最新）' : ''}</option>)}</optgroup>}
                  {archivedYears.map((y) => (
                    <optgroup key={y} label={`${y} 年（已归档）`}>
                      {weekRefs.filter((r) => r.archived && r.year === y).map((r) => <option key={r.absWeek} value={r.absWeek}>{y} 年第 {r.week} 周</option>)}
                    </optgroup>
                  ))}
                </select>
              </div>
            </div>
            <div className="bb-table-wrap" style={{ maxHeight: '62vh', overflowY: 'auto', overflowX: 'auto' }}>
              <table className={`chart-table bb-table ${tab === 'single' ? 'bb-table-single' : 'bb-table-album'}`}>
                <thead>
                  <tr>
                    <th style={{ width: 48 }} className="bb-th-rank">名次</th><th style={{ width: 46 }} className="bb-th-move">±</th><th style={{ minWidth: 240 }} className="bb-song-head">{tab === 'single' ? (<><span className="bb-head-song-label">歌曲</span><span className="bb-head-brand"><span className="bb-head-logo">♪</span><span>@encorecharts</span></span></>) : '专辑'}</th>
                    <th className="right bb-th-points" title="本周 Hot 100 点数（Talk of the Charts 式百点制：冠军约 200–400 点，≥1000 自动 k/m 紧凑显示）">点数</th><th className="right bb-th-pct" title="较上周点数变化百分比">%</th><th className="right bb-th-peak" title="在榜最高名次">最高</th><th className="right bb-th-woc" title="Weeks on Chart 在榜周数">在榜</th>
                    <th className="center bb-th-trend" title="最近 12 周名次走势（金色圆点 = 最高名次）">走势</th>
                    {tab === 'single' ? (<>
                      <th className="right bb-col-sales bb-th-sales" title="单曲纯销量（实体 + 数字下载，不含流媒体折算）">纯销量</th><th className="right bb-col-sales bb-th-pct" title="纯销量较上周变化">%</th>
                      <th className="right bb-col-streams bb-th-streams" title="全平台流媒体播放总量">流媒体</th><th className="right bb-col-streams bb-th-pct" title="流媒体较上周变化">%</th>
                      <th className="right bb-col-airplay bb-th-airplay" title="电台听众（百万）">电台</th><th className="right bb-col-airplay bb-th-pct" title="电台听众较上周变化">%</th>
                      <th className="right bb-col-units bb-th-units" title="等效销量（累计口径）= 纯销量 + 点播音频流 ÷ 100（2013–2015）或 150（2016+）；2013 年前 = 纯销量">等效销量</th>
                    </>) : (<>
                      <th className="right bb-col-sales" title="专辑纯销量（实体 + 数字下载 + 俱乐部；不含流媒体折算）">纯销量</th><th className="right bb-col-sales" title="纯销量较上周变化">%</th>
                      <th className="right bb-col-streams" title="Streaming Equivalent Albums：流媒体折算专辑等价单位（按年代权重：1500 / 付费 1250 与广告 3750 / 2026 起 1000 与 2500 等）">SEA</th><th className="right bb-col-streams" title="SEA 较上周变化（按总流媒体同比）">%</th>
                      <th className="right bb-col-airplay" title="Track Equivalent Albums：10 首数字单曲 = 1 张专辑">TEA</th><th className="right bb-col-airplay" title="TEA 变化">%</th>
                      <th className="right bb-col-units" title="等效销量 = 纯销量（含俱乐部）+ SEA + TEA；Billboard 200 排名用消费量（不含俱乐部）">等效销量</th>
                    </>)}
                  </tr>
                </thead>
                <tbody>
                  {shown.map((r) => {
                    const m = metricsOfRow(r);
                    const prev = prevOfRow(r);
                    const dir = r.lastPos == null ? 'new' : r.pos < r.lastPos ? 'up' : r.pos > r.lastPos ? 'down' : 'flat';
                    const ptsPct = pctOf(r.points, prev?.points);
                    const salesPct = pctOf(m?.units, prev?.units);
                    const streamsPct = pctOf(m?.streamsTotal, prev?.streams);
                    const airplayPct = pctOf(m?.airplay, prev?.airplay);
                    const unitsCur = m ? (m.equivalentUnits != null ? m.equivalentUnits : (tab === 'single' ? (m.units ?? 0) : (m.chartUnits ?? m.units ?? 0))) : null;
                    return (
                      <tr key={r.id} className={`clickable bb-row bb-row-${dir} ${r.isPlayer ? 'mine' : ''} ${r.pos === 1 ? 'top1' : ''}`} onClick={() => setDetail(r)}>
                        <td className="bb-rank-cell"><span className="rank-num">{r.pos}</span></td>
                        <td className="mono small bb-move">
                          {r.lastPos == null ? <span className="bb-new-tag">NEW</span> : r.pos < r.lastPos ? <span className="mv up">+{r.lastPos - r.pos}</span> : r.pos > r.lastPos ? <span className="mv down">-{r.pos - r.lastPos}</span> : <span className="mv same">=</span>}
                        </td>
                        <td className="bb-song-cell">
                          <div className="track-cell">
                            <CoverArt cover={r.cover} title={r.title} artist={r.artist} size={42} />
                            <div style={{ minWidth: 0 }}>
                              <div className="tt">{r.title}{r.isPlayer && <span className="chip red bb-mine-tag" style={{ fontSize: 10, padding: '0 5px', marginLeft: 5 }}>旗下</span>}</div>
                              <div className="ta">{r.artist}{r.labelName ? ` · ${r.labelName}` : ''}</div>
                            </div>
                          </div>
                        </td>
                        <td className="right mono b bb-points">{fmtPoints(r.points)}</td>
                        <PctTd info={ptsPct} tone="points" />
                        <td className={`right mono small b bb-peak-cell ${r.peak === r.pos ? 'bb-peak-new' : ''} ${dir === 'new' ? 'bb-peak-debut' : ''}`}>{r.peak}</td>
                        <td className="right mono small bb-woc-cell">{r.weeks}</td>
                        {(() => {
                          const tv = trendRunOfRow(r);
                          const tail = tv.slice(-12);
                          return (
                            <td className="bb-trend-cell" title={tail.length ? `近 ${tail.length} 周名次走势：${tail.join('-')} · 最高 #${r.peak}` : '暂无走势记录'}>
                              <MiniTrend values={tail} peak={r.peak} />
                            </td>
                          );
                        })()}
                        {tab === 'single' ? (<>
                          <td className="right mono bb-num bb-col-sales">{m ? fmtSheet(m.units) : '—'}</td>
                          <PctTd info={m ? salesPct : { text: '—', dir: 'none', mag: 0 }} tone="sales" />
                          <td className="right mono bb-num bb-col-streams">{m ? fmtSheet(m.streamsTotal) : '—'}</td>
                          <PctTd info={m ? streamsPct : { text: '—', dir: 'none', mag: 0 }} tone="streams" />
                          <td className="right mono bb-num bb-col-airplay">{m ? `${m.airplay.toFixed(1)}m` : '—'}</td>
                          <PctTd info={m ? airplayPct : { text: '—', dir: 'none', mag: 0 }} tone="airplay" />
                          <td className="right mono b bb-num bb-col-units">{m && unitsCur != null ? fmtSheet(unitsCur) : '—'}</td>
                        </>) : (<>
                          <td className="right mono bb-num bb-col-sales">{m ? fmtCompact(m.units) : '—'}</td>
                          <PctTd info={m ? salesPct : { text: '—', dir: 'none', mag: 0 }} tone="sales" />
                          <td className="right mono bb-num bb-col-streams">{m ? fmtCompact(m.sea ?? 0) : '—'}</td>
                          <PctTd info={m ? streamsPct : { text: '—', dir: 'none', mag: 0 }} tone="streams" />
                          <td className="right mono bb-num bb-col-airplay">{m ? fmtCompact(m.tea ?? 0) : '—'}</td>
                          <PctTd info={{ text: '—', dir: 'none', mag: 0 }} tone="airplay" />
                          <td className="right mono b bb-num bb-col-units">{m && unitsCur != null ? fmtCompact(unitsCur) : '—'}</td>
                        </>)}
                      </tr>
                    );
                  })}
                  {shown.length === 0 && <tr><td colSpan={15}><div className="empty">没有符合条件的条目。推进一周即可生成/更新榜单。</div></td></tr>}
                </tbody>
              </table>
            </div>
          </div>
          <div className="notice" style={{ marginTop: 12 }}>
            📐 <b>{year} 年计分规则</b>：{formulaSummaryText(year)}。{tab === 'album' ? albumRuleNoteFor(year) : '单曲榜点数 = 各指标按 Billboard Hot 100 分项权重换算后整体 ÷150 归一至 Talk of the Charts 式百点制（典型冠军周约 200–400 点；销量/流媒体/等效销量列以 k/m 紧凑单位显示）；点击任意条目即可打开走势图与每周点数详情。'}<div style={{ marginTop: 4 }}>🌎 <b>市场现实</b>：乡村 / Americana / 蓝草 / 洛卡比里在美国电台友好，首周不炸但衰减慢、更晚转 Recurrent，能长期磨榜并累计高销量（海外一般）；嘻哈 / 陷阱说唱主要吃美国市场，美国销量/流媒体加成、海外表现一般；青少年偶像不讨电台 DJ 喜欢（电台听众 ×0.72），单曲成绩更依赖粉丝盘。自有电台喜欢/不喜欢某曲风会实际加成/扣减旗下作品的电台听众与电台 momentum。</div>
          </div>
        </>
      )}

      {tab === 'region' && <RegionChartsView onOpenRelease={(id) => { const rel = s.releases.find((r) => r.id === id); if (rel) { openModal({ type: 'releaseDetail', releaseId: rel.id }); } }} />}
      {tab === 'airplay' && <FormatAirplayCharts s={s} />}
      {tab === 'live' && <LiveYearCharts />}
      {tab === 'year' && <YearCharts />}
      {tab === 'decade' && <DecadeCharts />}
      {tab === 'alltime' && <AllTimeCharts />}
      {tab === 'records' && <RecordsView />}

      {detail && <ChartRowDetail row={detail} kind={tab === 'album' ? 'album' : 'single'} onClose={() => setDetail(null)} runOverride={archiveRunIndex.get(detail.id)} archivedMetrics={metricsOfRow(detail)} />}
      {showRules && <RulesModal onClose={() => setShowRules(false)} />}
    </div>
  );
}

/* ------------------------------- 折算规则弹窗 ------------------------------- */

function RulesModal({ onClose }: { onClose: () => void }) {
  const s = useStore((st) => st.state)!;
  const year = s.date.year;
  const f = formulaFor(year);
  const era = f.era;
  return (
    <Modal title={`📐 ${year} 年榜单计分规则与折算表`} sub={`${era.name} · ${era.singleChartName} / ${era.albumChartName}`} icon="📐" size="wide" onClose={onClose}>
      <div className="col" style={{ fontSize: 13 }}>
        <div className="notice"><b>单曲榜（{era.singleChartName}）</b>：{formulaSummaryText(year)}</div>
        <div className="card flat" style={{ padding: 12 }}>
          <div className="card-title" style={{ fontSize: 15 }}>单曲榜指标折算表</div>
          <div className="small" style={{ marginBottom: 8 }}>本周各计分指标按年代规则换算为 Billboard Hot 100 分项点数后相加，再整体 ÷150 归一至 Talk of the Charts 式百点制（典型冠军周约 200–400 点，如 2023 参考冠军 ≈ 306 点、2026 ≈ 277 点；≥1000 自动显示为 1.2k 紧凑单位；销量/流媒体/等效销量列使用 9.5k / 23.7m / 203.0k 式 k/m 单位）。不同年代侧重不同：早期看实体销量与电台，数字时代看下载与流媒体。</div>
          <table className="plain">
            <thead><tr><th>计分指标</th><th>说明</th></tr></thead>
            <tbody>
              {f.rows.map((r) => (
                <tr key={r.key}><td style={{ whiteSpace: 'nowrap' }}><b>{r.label}</b></td><td className="tiny muted">{r.note}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="card flat" style={{ padding: 12 }}>
          <div className="card-title" style={{ fontSize: 15 }}>专辑榜（{era.albumChartName}）</div>
          <div className="small">{albumRuleNoteFor(year)}</div>
          <div className="small muted" style={{ marginTop: 6 }}>历年 SEA / TEA 口径：2014–2017 点播音频 1500 次 = 1 张；2018–2023 付费音频 1250 / 广告音频 3750 = 1 张；2024–2025 官方视频流按广告档计入（3750）；2026 付费 1000 / 广告音频 2500 = 1 张（YouTube 暂停报送，视频不计）；2027 付费 1000 / 广告与视频 1500 = 1 张（YouTube 恢复报送）；TEA 始终 10 首数字单曲 = 1 张；程序化被动播放与 UGC 不计入。目录专辑规则：1991-05-25 至 2009-11-28 期间，发行超过 18 个月（&gt;78 周）、跌出前 100 且无在播/在榜单曲的老专辑退出主榜；2009-12-05 起取消，Billboard 200 无 Recurrent 强制转出，旧专辑可凭实际消费量回榜长卖。</div>
        </div>
        <div className="card flat" style={{ padding: 12 }}>
          <div className="card-title" style={{ fontSize: 15 }}>Recurrent（旧作转出主榜）规则</div>
          <div className="small">{recurrentRuleFor(year, s.date.week).note}；节日主题单曲豁免（每年 11–12 月自动回归）；被转出的歌曲若重新打进 Top 50 可回榜（回榜后再次下滑仍按同年代档位转出）。1999 年前未发售商业单曲的电台歌不具 Hot 100 上榜资格；Billboard 200 没有单曲式 Recurrent 规则，仅在 1991-05-25 至 2009-11-28 执行过目录专辑（catalog）规则。</div>
        </div>
        <div className="card flat" style={{ padding: 12 }}>
          <div className="card-title" style={{ fontSize: 15 }}>🇬🇧 英国 Official Charts 规则（r68 按官方规则）</div>
          <div className="small">{ukChartRulesNote(year)}</div>
          <div className="tiny muted" style={{ marginTop: 4 }}>ACR 只把流媒体贡献减半，销量/下载部分照计；游戏以同企划在榜单曲集中度近似专辑 SEA-2 的前两首热单中和，以年代流媒体占比估算 ACR/SEA 的流媒体部分。</div>
        </div>
        <div className="card flat" style={{ padding: 12 }}>
          <div className="card-title" style={{ fontSize: 15 }}>历史总榜</div>
          <div className="small">每周点数按年代加权累计，跨越时代比较每首歌的历史地位：越早期的作品在跨时代比较中权重越高。1958 年前的单曲不计入历史总榜。</div>
        </div>
      </div>
    </Modal>
  );
}

/* ------------------------------- 条目详情 ------------------------------- */

/** r89：周榜表格内的迷你走势（最近 12 周名次；名次越小越靠上，金点 = 最高名次） */
function MiniTrend({ values, peak }: { values: number[]; peak?: number | null }) {
  const vs = values.slice(-12);
  if (!vs.length) return <span className="bb-trend-empty">—</span>;
  const W = 54, H = 22, padX = 4, padY = 4;
  const lo = Math.min(...vs), hi = Math.max(...vs);
  const span = Math.max(1, hi - lo);
  const xOf = (i: number) => (vs.length === 1 ? W / 2 : padX + (i / (vs.length - 1)) * (W - padX * 2));
  const yOf = (v: number) => padY + ((v - lo) / span) * (H - padY * 2);
  const pts = vs.map((v, i) => [xOf(i), yOf(v)] as const);
  const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const peakVal = peak != null && Number.isFinite(peak) ? Math.min(peak, lo) : lo;
  let pIdx = -1;
  for (let i = vs.length - 1; i >= 0; i--) if (vs[i] === peakVal) { pIdx = i; break; }
  if (pIdx < 0) pIdx = vs.indexOf(lo);
  return (
    <svg className="bb-mini-trend" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden>
      {vs.length > 1 && <path className="trend-line" d={d} />}
      <circle className="trend-last" cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r="2" />
      {pIdx >= 0 && <circle className="trend-peak" cx={pts[pIdx][0]} cy={pts[pIdx][1]} r="2.9" />}
    </svg>
  );
}

/** r89：把「只在榜周有记录」的紧凑 run 展开为逐周序列，中间缺席 2–13 周补 null（走势数字显示 OUT，套用出榜 / 回榜规则） */
function expandRunWeeks(s: GameState, run: { absWeek: number; pos: number; points: number }[]): { labels: string[]; values: (number | null)[] } {
  const labels: string[] = [];
  const values: (number | null)[] = [];
  for (let i = 0; i < run.length; i++) {
    const cur = run[i], prev = run[i - 1];
    if (prev && cur.absWeek - prev.absWeek > 1 && cur.absWeek - prev.absWeek <= 13) {
      for (let w = prev.absWeek + 1; w < cur.absWeek; w++) {
        const yw = absWeekToYearWeek(s, w);
        labels.push(`${yw.year}·W${yw.week}`);
        values.push(null);
      }
    }
    const yw = absWeekToYearWeek(s, cur.absWeek);
    labels.push(`${yw.year}·W${yw.week}`);
    values.push(cur.pos);
  }
  return { labels, values };
}

function ChartRowDetail({ row, kind, onClose, runOverride, archivedMetrics }: { row: ChartRow; kind: 'single' | 'album'; onClose: () => void; runOverride?: { absWeek: number; pos: number; points: number }[]; archivedMetrics?: WeekMetrics }) {
  const s = useStore((st) => st.state)!;
  const rel = row.releaseId ? s.releases.find((r) => r.id === row.releaseId) : undefined;
  const artist = rel ? s.artists.find((a) => a.id === rel.artistId) : undefined;
  const m = row.metrics ?? archivedMetrics ?? rel?.metrics;
  const rivalRel = s.rivals.activeSingles.concat(s.rivals.activeAlbums).find((x) => x.id === row.id || x.id === row.rivalId);
  // r89：保留轨迹来源——对手厂牌 run / 归档周回放 runOverride / 虚构补位单曲 fillRuns；所有单曲都有自己的名次序列
  const rivalRun = rivalRel?.run?.length
    ? rivalRel.run
    : (runOverride?.length
      ? runOverride
      : ((s.charts.fillRuns?.[row.id] ?? (row.rivalId ? s.charts.fillRuns?.[row.rivalId] : undefined)) ?? []));
  const isRivalTrack = !!rivalRel;
  const run = rel?.chartRun ?? rivalRun.map((p) => ({ pos: p.pos, absWeek: p.absWeek, points: p.points }));
  // r89：统一玩家（完整 weekly history）与对手 / 补位 / 归档（run 名次 + 点数轨迹，展开 OUT 缺口）的走势数据
  const hist = rel?.history ?? [];
  const hasHist = hist.length > 0;
  const expandedRun = hasHist ? null : expandRunWeeks(s, rivalRun);
  const trendLabels: string[] = hasHist
    ? hist.map((h) => `${h.year}·W${h.week}`)
    : (expandedRun?.labels ?? []);
  const trendValues: (number | null)[] = hasHist
    ? hist.map((h) => (kind === 'single' ? (h.singlePos ?? null) : (h.albumPos ?? null)))
    : (expandedRun?.values ?? []);
  const peakVal = Number.isFinite(row.peak) && row.peak > 0 && row.peak < 999 ? row.peak : null;
  const ruleYear = hasHist ? (hist[hist.length - 1].year ?? s.date.year) : s.date.year;
  const ruleWeek = hasHist ? (hist[hist.length - 1].week ?? s.date.week) : s.date.week;
  const outRule = recurrentRuleFor(ruleYear, ruleWeek);
  const isPreRecurrent = ruleYear < 1991 || (ruleYear === 1991 && ruleWeek < 48);
  // r89：对手厂牌作品的每周名次 / 点数轨迹表（周次换算为真实年份·周次；金底 = 最高名次）
  const rivalWeekTable = rivalRun.length > 0 ? (
    <div className="card flat" style={{ padding: 12 }}>
      <div className="card-title" style={{ fontSize: 15 }}>
        🗓️ 每周名次与点数（{isRivalTrack ? '对手厂牌走势' : '走势记录'}）
        <span className="more">共 {rivalRun.length} 周{peakVal != null ? ` · 金底 = 最高 #${peakVal}` : ''}</span>
      </div>
      <div style={{ maxHeight: 260, overflowY: 'auto' }}>
        <table className="plain">
          <thead><tr><th>周次</th><th className="right">名次</th><th className="right">较上周</th><th className="right">点数</th><th className="right">点数变化</th></tr></thead>
          <tbody>
            {rivalRun.slice().reverse().map((p, idx, arr) => {
              const prev = arr[idx + 1];
              const consec = !!prev && p.absWeek === prev.absWeek + 1;
              const yw = absWeekToYearWeek(s, p.absWeek);
              const isPeak = peakVal != null && p.pos === peakVal;
              const move = !prev ? 'NEW' : !consec ? 'RE' : p.pos < prev.pos ? `▲${prev.pos - p.pos}` : p.pos > prev.pos ? `▼${p.pos - prev.pos}` : '━';
              const pct = consec && prev.points > 0 ? Math.round(((p.points - prev.points) / prev.points) * 100) : null;
              return (
                <tr key={p.absWeek} className={isPeak ? 'peak-row' : ''}>
                  <td>{yw.year}·W{yw.week}</td>
                  <td className="right mono b" style={isPeak ? { color: 'var(--gold)' } : undefined}>{isPeak ? `【#${p.pos}】` : `#${p.pos}`}</td>
                  <td className={`right mono tiny ${move.startsWith('▲') ? 'good' : move.startsWith('▼') ? 'bad' : ''}`}>{move}</td>
                  <td className="right mono">{fmtPoints(p.points)}</td>
                  <td className={`right mono tiny ${pct == null ? '' : pct > 0 ? 'good' : pct < 0 ? 'bad' : ''}`}>{pct == null ? '—' : `${pct > 0 ? '+' : ''}${pct}%`}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  ) : null;
  return (
    <Modal title={`${kind === 'single' ? '🎵 单曲榜' : '💿 专辑榜'} #${row.pos} · ${row.title}`} sub={`${row.artist} · ${row.labelName} · ${GENRE_MAP[row.genre]?.name ?? row.genre}`} icon="📊" size="wide" onClose={onClose}
      footer={rel && row.isPlayer ? <button className="btn primary" onClick={() => { onClose(); useStore.getState().openModal({ type: 'releaseDetail', releaseId: rel.id }); }}>打开发行档案（打单 / 特别企划）→</button> : undefined}>
      <div className="grid" style={{ gridTemplateColumns: '260px 1fr' }}>
        <div className="col">
          <div className="row" style={{ gap: 12 }}>
            <CoverArt cover={row.cover} title={row.title} artist={row.artist} size={110} />
            <div>
              <div className="b" style={{ fontSize: 16 }}>{row.title}</div>
              <div className="small muted">{row.artist}</div>
              <div className="row wrap" style={{ gap: 4, marginTop: 6 }}>
                <span className="chip gold">本周 #{row.pos}</span><span className="chip">最高 #{row.peak}</span><span className="chip">在榜 {row.weeks} 周</span>
                {row.isPlayer && <span className="chip red">旗下作品</span>}
              </div>
              {artist && <div style={{ marginTop: 6 }}><StatusBadge artist={artist} small /></div>}
            </div>
          </div>
          <div className="card flat" style={{ padding: 12 }}>
            <div className="card-title" style={{ fontSize: 14 }}>综合点数</div>
            <div style={{ fontFamily: 'var(--font-d)', fontSize: 30, fontWeight: 800 }}>{fmtPoints(row.points)}</div>
            <div className="tiny muted">本周走势：{row.lastPos == null ? '新上榜' : row.pos < row.lastPos ? `上升 ${row.lastPos - row.pos} 位` : row.pos > row.lastPos ? `下降 ${row.pos - row.lastPos} 位` : '持平'}</div>
          </div>
          <div className="card flat" style={{ padding: 12 }}>
            <div className="card-title" style={{ fontSize: 14 }}>
              在榜走势（名次 + 走势数字）
              {peakVal != null && <span className="more"><span className="peak-chip">🏆 最高 #{peakVal}</span></span>}
            </div>
            {trendLabels.length > 1 ? (
              <TrendChart
                labels={trendLabels} height={116} invertY yMinZero={false} showDetail={false}
                peakValue={peakVal}
                series={[{ name: kind === 'single' ? 'Hot 100 名次' : '专辑榜名次', color: '#b5442c', values: trendValues, rank: true, fmt: (v) => `#${Math.round(v)}` }]}
                valueFmt={(v) => `#${Math.round(v)}`} emptyText="尚未上榜"
              />
            ) : run.length > 0 ? <Sparkline values={run.map((p) => p.pos)} invert width={220} height={70} strokeWidth={2.2} /> : <div className="tiny muted">数据不足。</div>}
            {trendLabels.length > 0 && (
              <SequenceLine tokens={trendValues} label="走势" collapseOver={kind === 'album' && trendValues.length > 100 ? 100 : 999999} head={20} tail={20} peak={peakVal} />
            )}
            <div className="tiny muted" style={{ marginTop: 4 }}>
              📈 折线越高 = 名次越高（越接近 #1）；OUT = 当周出榜 / 跌出前 100 后回榜会用 OUT 标出缺口；<b style={{ color: 'var(--gold)' }}>金色圆点 / 虚线 / 【方括号】= 最高名次 peak</b>。{!rel && <span> · {isRivalTrack ? '对手厂牌' : '补位虚构单曲'}走势保存名次与点数轨迹（销量 / 流媒体 / 电台按年代口径由点数反推，收入与海外明细不公开）。</span>}
            </div>
            <div className="tiny muted" style={{ marginTop: 4 }}>
              📉 出榜规则（{ruleYear}）：{outRule.note}。{isPreRecurrent ? '1991-11-30 前没有 Recurrent 强制转出——即使 peak 在 #50 之外，只要周点数仍够，就可以在榜超过 20 周（低位长线磨榜属规则允许）。' : '仅“下滑中”的歌曲触发 Recurrent；节日单曲豁免。'}
            </div>
          </div>
        </div>
        <div className="col">
          {m ? (
            <>
              {m.breakdown && m.breakdown.length > 0 && (
                <div className="card flat" style={{ padding: 12 }}>
                  <div className="card-title" style={{ fontSize: 15 }}>点数拆解</div>
                  {m.breakdown.map((b) => (
                    <div key={b.key} style={{ marginBottom: 7 }}>
                      <div className="row between small"><span><b>{b.label}</b> <span className="muted tiny">{b.metricLabel} {fmtNum(b.metric)}</span></span><span className="mono">{fmtPoints(b.points)} 点 · {(b.share * 100).toFixed(1)}%</span></div>
                      <Bar value={b.share * 100} max={100} />
                    </div>
                  ))}
                </div>
              )}
              {(() => {
                const truncate = kind === 'album' && hist.length > 100;
                const rows = !truncate ? hist.slice().reverse() : [...hist.slice(-20).reverse(), null, ...hist.slice(0, 20).reverse()];
                if (hist.length === 0) return rivalWeekTable;
                return (
                  <div className="card flat" style={{ padding: 12 }}>
                    <div className="card-title" style={{ fontSize: 15 }}>🗓️ 每周点数与情况（走势图） <span className="more">共 {hist.length} 周{truncate ? ' · 专辑超 100 周：前 20 周 + 后 20 周' : ''}{peakVal != null ? ` · 金底 = 最高 #${peakVal}` : ''}</span></div>
                    <div style={{ maxHeight: 260, overflowY: 'auto' }}>
                      <table className="plain">
                        <thead><tr><th>周次</th><th className="right">名次</th><th className="right">点数</th><th className="right">纯销量</th><th className="right">等效销量</th><th className="right">流媒体</th><th className="right">收入</th></tr></thead>
                        <tbody>
                          {rows.map((h, i) => h == null ? (
                            <tr key={`gap-${i}`}><td colSpan={7} className="center tiny muted">… 中间省略 {hist.length - 40} 周 …</td></tr>
                          ) : (() => {
                            const hp = kind === 'single' ? h.singlePos : h.albumPos;
                            const isPeak = peakVal != null && hp != null && hp === peakVal;
                            return (
                              <tr key={`${h.absWeek}-${i}`} className={isPeak ? 'peak-row' : ''}>
                                <td>{h.year}·W{h.week}</td>
                                <td className="right mono b" style={isPeak ? { color: 'var(--gold)' } : undefined}>{hp ? (isPeak ? `【#${hp}】` : `#${hp}`) : <span className="muted" title="当周未上榜">—</span>}</td>
                                <td className="right mono">{fmtPoints(h.points ?? 0)}</td>
                                <td className="right mono">{fmtCompactNum(h.units)}</td>
                                <td className="right mono">{fmtCompactNum(h.equivalentUnits ?? h.units)}</td>
                                <td className="right mono">{fmtStreams(h.streamsTotal)}</td>
                                <td className="right mono">{fmtMoney(h.revenue)}</td>
                              </tr>
                            );
                          })())}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })()}
              <div className="grid g2" style={{ gap: 10 }}>
                <div className="card flat" style={{ padding: 12 }}>
                  <div className="card-title" style={{ fontSize: 15 }}>销量与流媒体</div>
                  <div className="kv">
                    <span className="k">{kind === 'single' ? '本周纯销量' : '本周纯销量'}</span><span className="v">{fmtCompactNum(m.units)}</span>
                    <span className="k">本周等效销量（累计口径）</span><span className="v">{fmtCompactNum(m.equivalentUnits ?? m.units)}</span>
                    <span className="k">实体 / 数字</span><span className="v">{fmtCompactNum(m.physicalUnits)} / {fmtCompactNum(m.digitalUnits)}</span>
                    <span className="k">电台听众</span><span className="v">{m.airplay.toFixed(1)}m</span>
                    <span className="k">总流媒体播放</span><span className="v">{fmtStreams(m.streamsTotal)}</span>
                    <span className="k">付费 / 广告 / 被动 / 视频</span><span className="v tiny">{fmtStreams(m.streamsPaid)} / {fmtStreams(m.streamsAd)} / {fmtStreams(m.streamsProgrammed)} / {fmtStreams(m.streamsVideo)}</span>
                    {m.chartUnits != null && <><span className="k">专辑榜消费量</span><span className="v">{fmtCompactNum(m.chartUnits)}</span></>}
                    {m.tea != null && <><span className="k">TEA / SEA</span><span className="v">{fmtCompactNum(m.tea)} / {fmtCompactNum(m.sea ?? 0)}</span></>}
                    {m.ringtoneUnits ? <><span className="k">彩铃下载</span><span className="v">{fmtNum(m.ringtoneUnits)}</span></> : null}
                  </div>
                </div>
                <div className="card flat" style={{ padding: 12 }}>
                  <div className="card-title" style={{ fontSize: 15 }}>收入与格式</div>
                  <div className="kv">
                    <span className="k">本周收入</span><span className="v">{fmtMoney(m.revenue)}</span>
                    <span className="k">本周利润</span><span className="v" style={{ color: m.profit >= 0 ? 'var(--good)' : 'var(--bad)' }}>{fmtMoney(m.profit)}</span>
                    <span className="k">海外销量（计收入）</span><span className="v">{fmtCompactNum(m.overseasUnits ?? 0)}</span>
                    <span className="k">本周认证折算销量</span><span className="v">{fmtCompactNum(m.certifiedUnits ?? 0)}</span>
                  </div>
                  {m.formats && m.formats.length > 0 && (
                    <table className="plain" style={{ marginTop: 8 }}>
                      <thead><tr><th>格式</th><th className="right">销量</th><th className="right">收入</th></tr></thead>
                      <tbody>{m.formats.map((f) => <tr key={f.formatId}><td>{f.formatId}</td><td className="right mono">{fmtCompactNum(f.units)}</td><td className="right mono">{fmtMoney(f.revenue)}</td></tr>)}</tbody>
                    </table>
                  )}
                </div>
              </div>
              {m.platforms && m.platforms.length > 0 && (
                <div className="card flat" style={{ padding: 12 }}>
                  <div className="card-title" style={{ fontSize: 15 }}>流媒体平台明细</div>
                  <div className="grid g2" style={{ gap: 6 }}>
                    {m.platforms.map((p) => <div key={p.id} className="row between small"><span>{p.name}</span><span className="mono">{fmtStreams(p.streams)} · {fmtMoney(p.revenue)}</span></div>)}
                  </div>
                </div>
              )}
              {m.regions && m.regions.length > 0 && (
                <div className="card flat" style={{ padding: 12 }}>
                  <div className="card-title" style={{ fontSize: 15 }}>海外地区销量与收入（不计入美国榜）</div>
                  <table className="plain">
                    <thead><tr><th>地区</th><th className="right">周销量（纯 / 等效）</th><th className="right">周收入</th><th className="right">总累计</th><th className="right">总收入</th></tr></thead>
                    <tbody>{m.regions.map((r) => <tr key={r.id}><td>{r.flag} {r.name}</td><td className="right mono">{fmtNum(r.units)} / {fmtNum(r.equivalentUnits ?? r.units)}</td><td className="right mono">{fmtMoney(r.revenue)}</td><td className="right mono">{rel ? fmtNum(rel.regionCumUnits?.[r.id] ?? 0) : '—'}</td><td className="right mono">{rel ? fmtMoney(rel.regionCumRevenue?.[r.id] ?? 0) : '—'}</td></tr>)}</tbody>
                  </table>
                </div>
              )}
            </>
          ) : (
            <>
              {rivalWeekTable}
              <div className="empty">这是对手厂牌的作品（或往期归档条目），没有详细周指标。{rel ? '可查看你旗下作品的最新数据。' : ''}{rivalRun.length > 0 ? '上方保留了可回放的每周名次与点数走势。' : ''}</div>
            </>
          )}
          {rel && (
            <div className="notice small">
              累计总销量 {fmtNum(rel.totalUnits)}（{((rel.kind === 'single' && (rel.releaseYear ?? 0) >= 2013) || (rel.kind !== 'single' && (rel.releaseYear ?? 0) >= 2014)) ? '等效销量，含流媒体折算' : '纯销量'}）· 累计收入 {fmtMoney(rel.totalRevenue)} · 发行于 {rel.releaseYear} 年 · 当前价格档 {rel.priceTier === 'low' ? '低价走量' : rel.priceTier === 'premium' ? '高端溢价' : '标准'} · 热度 {Math.round(rel.heat)} · 电台 momentum {(rel.radioMomentum * 100).toFixed(0)}%
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}

/* ------------------------------- 地区榜（多市场：美国 / 英国 / 欧洲大陆 / 日本 + 全球巡演榜；r64 精简） ------------------------------- */

const MARKET_TABS: { id: ChartMarketId | 'global'; flag: string; name: string }[] = [
  { id: 'us', flag: '🇺🇸', name: '美国' },
  { id: 'uk', flag: '🇬🇧', name: '英国' },
  { id: 'europe', flag: '🇪🇺', name: '欧洲大陆' },
  { id: 'japan', flag: '🇯🇵', name: '日本' },
  { id: 'global', flag: '🌐', name: '全球巡演' },
];

function RegionChartsView({ onOpenRelease }: { onOpenRelease: (releaseId: string) => void }) {
  const s = useStore((st) => st.state)!;
  const [market, setMarket] = useState<ChartMarketId | 'global'>('us');
  const [kind, setKind] = useState<RegionChartKind>('single');
  const [snapAbs, setSnapAbs] = useState<number | null>(null);
  const [yearView, setYearView] = useState<number | 'latest'>('latest');
  const year = s.date.year;

  const selectMarket = (m: ChartMarketId | 'global') => {
    setMarket(m); setSnapAbs(null); setYearView('latest');
    setKind(m === 'global' ? 'tour' : 'single');
  };
  const selectKind = (k: RegionChartKind) => { setKind(k); setSnapAbs(null); setYearView('latest'); };

  const spec = market === 'global' ? null : marketSpec(market);
  const kinds: RegionChartKind[] = market === 'global' ? ['tour'] : ((spec?.charts ?? ['single', 'album']) as RegionChartKind[]);
  // 该榜全部历史周次（工作集 + 归档年份），选中归档周时按年解码
  const rWeekRefs = regionWeekList(s, market, kind);
  const rLatestRef = rWeekRefs[0];
  const rSelRef = rWeekRefs.find((r) => r.absWeek === (snapAbs ?? rLatestRef?.absWeek)) ?? rLatestRef;
  const rArchivedYears = Array.from(new Set(rWeekRefs.filter((r) => r.archived).map((r) => r.year))).sort((a, b) => b - a);
  const rRecentRefs = rWeekRefs.filter((r) => !r.archived);
  const snap = rSelRef ? getRegionWeekSnapshot(s, market, kind, rSelRef.absWeek) : undefined;
  const rSelIdx = rSelRef ? rWeekRefs.findIndex((r) => r.absWeek === rSelRef.absWeek) : -1;
  const rNewer = rSelIdx > 0 ? rWeekRefs[rSelIdx - 1] : undefined;
  const rOlder = rSelIdx >= 0 ? rWeekRefs[rSelIdx + 1] : undefined;
  const years = regionYearList(s, market, kind);
  const yv: number | 'latest' = yearView !== 'latest' && years.includes(yearView) ? yearView : 'latest';
  const yearList = yv === 'latest' ? null : regionYearChart(s, market, kind, yv);
  const title = regionChartTitle(market, kind, year);
  const def = market === 'global' ? TOUR_CHART_DEF : regionMarketDef(market);
  const reg = market === 'global' ? null : REGIONS.find((r) => r.id === market);
  const isTour = kind === 'tour';
  const isUsMain = market === 'us' && (kind === 'single' || kind === 'album');
  const unitCol = isTour ? '本周票房' : isUsMain ? '本周点数' : market === 'japan' ? '本周实销' : '本周折算销量';
  const feed = market === 'global' ? [] : localSceneFeed(s, market as SceneMarketId, 6);
  const tops = market === 'global' ? [] : localTopArtists(s, market as SceneMarketId, 5);

  return (
    <div className="col" style={{ gap: 14 }}>
      <div className="card" style={{ padding: '12px 14px' }}>
        <div className="row wrap" style={{ gap: 6 }}>
          {MARKET_TABS.map((m) => (
            <button key={m.id} className={`btn small ${market === m.id ? 'dark' : ''}`} onClick={() => selectMarket(m.id)}>{m.flag} {m.name}</button>
          ))}
        </div>
        <div className="row wrap between" style={{ marginTop: 10 }}>
          <div className="row wrap" style={{ gap: 6 }}>
            {kinds.map((k) => (
              <button key={k} className={`btn small ${kind === k ? 'primary' : ''}`} onClick={() => selectKind(k)}>
                {k === 'single' ? '🎵 ' : k === 'album' ? '💿 ' : k === 'dvd' ? '📀 ' : k === 'combined' ? '🏆 ' : '🎤 '}{regionChartTitle(market, k, year)}
              </button>
            ))}
          </div>
          <span className="chip">{def.flag} {def.name}</span>
        </div>
        <div className="notice small" style={{ marginTop: 8 }}>
          📐 <b>{year} 年计分口径</b>：{market === 'global' ? TOUR_CHART_DEF.note : marketFormulaText(market, year)}
        </div>
        {spec?.videoStartYear && kind === 'dvd' && year < spec.videoStartYear && (
          <div className="notice small" style={{ marginTop: 6 }}>📼 该市场影像榜自 {spec.videoStartYear} 年开启（VHS / LD 时代）；当前 {year} 年尚未设榜。</div>
        )}
        <div className="row wrap" style={{ marginTop: 8, gap: 6 }}>
          {spec?.purePhysical && <span className="chip red">纯实体实销：下载/流媒体/电台均不计，须当地实体版本才上榜</span>}
          {spec?.hasRadio && <span className="chip blue">含电台听众折算</span>}
          {spec && !spec.purePhysical && !spec.hasRadio && <span className="chip">销量/下载 + 流媒体 · 不计电台</span>}
          {spec?.purePhysical && (kind === 'single' || kind === 'album' || kind === 'combined') && (
            <span className="chip">实体加权：多封面 / 初回限定 / 数量限定盘 / CD+DVD 额外冲首周</span>
          )}
          {reg && <span className="chip">市场规模：美国的 {Math.round((reg.scale ? 1 : 1) * regionScale(market, year) * 100)}%</span>}
          {market === 'japan' && kind !== 'dvd' && <span className="chip gold">💴 日本实体价格较高 · 卖气决定首周爆发</span>}
          {!isTour && <span className="chip green">竞品来自「本地乐坛」实时推演（{market === 'global' ? '' : localLangName(market)}）</span>}
        </div>
      </div>

      {market === 'japan' && (
        <div className="notice small">
          🗾 <b>日本 Oricon 纯实体榜</b>：单曲 / 专辑 / 影像分别按当地实体销量排名，数字下载、流媒体与电台不计；卖气决定新作首周爆发（最高 +55%）与精选集热卖（最高 +135%），精选会伤卖气。日本连发企划已移除——直接按普通发行排期/回归企划发行即可。
        </div>
      )}

      <div className="card">
        <div className="row wrap between" style={{ marginBottom: 8 }}>
          <div className="row wrap">
            <span className="b">{def.flag} {title}{yv === 'latest' ? ' · 周榜' : ` · ${yv} 年榜`}</span>
            {yv === 'latest' && snap && <span className="chip">{snap.year} 年第 {snap.week} 周</span>}
            {yv === 'latest' && <span className="chip green">旗下上榜 {(snap?.entries ?? []).filter((e) => e.isPlayer).length} 个</span>}
            {yv === 'latest' && <span className="chip" title="该榜所有历史周榜均永久留存，可任选年份与周次回看">📚 已留存 {rWeekRefs.length} 周{rArchivedYears.length ? ` · ${rArchivedYears.length} 个归档年份` : ''}</span>}
            {yv !== 'latest' && <span className="chip blue">年榜已归档 · 按全年累计</span>}
          </div>
          <div className="row wrap">
            {yv === 'latest' ? (<>
              <button className="btn tiny" disabled={!rNewer} title={rNewer ? `更新的一周：${rNewer.year} 年第 ${rNewer.week} 周` : '已是最新一周'} onClick={() => rNewer && setSnapAbs(rNewer.absWeek)}>‹ 更新</button>
              <button className="btn tiny" disabled={!rOlder} title={rOlder ? `更早的一周：${rOlder.year} 年第 ${rOlder.week} 周` : '没有更早的周榜了'} onClick={() => rOlder && setSnapAbs(rOlder.absWeek)}>更早 ›</button>
              <select className="input small" style={{ padding: '4px 8px' }} value={snapAbs ?? rLatestRef?.absWeek ?? ''} onChange={(e) => setSnapAbs(Number(e.target.value))}>
                {rRecentRefs.length > 0 && <optgroup label="最近周榜">{rRecentRefs.map((r, i) => <option key={r.absWeek} value={r.absWeek}>{r.year} 年第 {r.week} 周{i === 0 ? '（最新）' : ''}</option>)}</optgroup>}
                {rArchivedYears.map((y) => (
                  <optgroup key={y} label={`${y} 年（已归档）`}>
                    {rWeekRefs.filter((r) => r.archived && r.year === y).map((r) => <option key={r.absWeek} value={r.absWeek}>{y} 年第 {r.week} 周</option>)}
                  </optgroup>
                ))}
              </select>
            </>) : null}
            <select className="input small" style={{ padding: '4px 8px' }} value={String(yv)} onChange={(e) => setYearView(e.target.value === 'latest' ? 'latest' : Number(e.target.value))}>
              <option value="latest">查看周榜</option>
              {years.map((y) => <option key={y} value={y}>查看 {y} 年年榜</option>)}
            </select>
          </div>
        </div>
        {yv === 'latest' ? (
          !snap || snap.entries.length === 0 ? (
            <div className="empty">
              暂无该榜单数据。{kind === 'dvd' && spec?.videoStartYear && year < spec.videoStartYear ? `影像榜将于 ${spec.videoStartYear} 年开启。` : '推进一周后生成首期榜单。'}
            </div>
          ) : (
            <table className="chart-table">
              <thead><tr><th style={{ width: 46 }}>名次</th><th style={{ width: 50 }}>走势</th><th>作品 / 艺人</th><th className="right">{unitCol}</th><th className="right">上周</th><th className="right">最高</th><th className="right">在榜</th></tr></thead>
              <tbody>
                {snap.entries.map((e) => (
                  <tr key={e.id + e.pos} className={`${e.isPlayer ? 'mine clickable' : ''} ${e.pos === 1 ? 'top1' : ''}`} onClick={() => { if (e.isPlayer && e.releaseId) onOpenRelease(e.releaseId); }}>
                    <td><span className="rank-num">{e.pos}</span></td>
                    <td><TrendArrow lastPos={e.weeks <= 1 ? null : e.lastPos} pos={e.pos} /></td>
                    <td><div className="b">{e.title}</div><div className="tiny muted">{e.artist}{e.isPlayer ? ' · 旗下作品' : ''}{isTour && e.attendance ? ` · 本周入场约 ${fmtNum(e.attendance)} 人` : ''}</div></td>
                    <td className="right mono b">{isTour ? fmtMoney(e.gross ?? e.units) : fmtNum(e.units)}</td>
                    <td className="right mono small">{e.weeks <= 1 ? '—' : e.lastPos ?? '—'}</td>
                    <td className="right mono small">{e.peak}</td>
                    <td className="right mono small">{e.weeks}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        ) : (
          !yearList || yearList.length === 0 ? <div className="empty">{yv} 年暂无该榜单记录。</div> : (
            <table className="chart-table">
              <thead><tr><th style={{ width: 46 }}>名次</th><th>作品 / 艺人</th><th className="right">{isTour ? '全年票房' : '全年累计销量/点数'}</th><th className="right">最高</th><th className="right">在榜周数</th></tr></thead>
              <tbody>
                {yearList.map((e) => (
                  <tr key={e.id} className={e.isPlayer ? 'mine clickable' : ''} onClick={() => { if (e.isPlayer && e.releaseId) onOpenRelease(e.releaseId); }}>
                    <td><span className="rank-num">{e.pos}</span></td>
                    <td><div className="b">{e.title}</div><div className="tiny muted">{e.artist}{e.isPlayer ? ' · 旗下作品' : ''}</div></td>
                    <td className="right mono b">{isTour ? fmtMoney(e.gross ?? e.units) : fmtNum(e.units)}</td><td className="right mono">{e.peak}</td><td className="right mono">{e.weeks}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        )}
      </div>

      {market !== 'global' && (
        <div className="grid g2" style={{ gap: 12 }}>
          <div className="card">
            <div className="card-title">📰 本地乐坛周报 <span className="more">{def.flag} {def.name} · {SCENE_LANGUAGE[market as SceneMarketId]} · {year} 年</span></div>
            {feed.length === 0 && <div className="empty">本地乐坛本周暂无新作，推进一周后更新。</div>}
            <div className="col" style={{ gap: 5 }}>
              {feed.map((f, i) => (
                <div key={i} className="small" style={{ background: 'var(--card-2)', borderRadius: 8, padding: '6px 10px' }}>
                  {f.kind === 'dvd' ? '📀' : f.kind === 'album' ? '💿' : '🎵'} <b>{f.artist}</b>《{f.title}》 <span className="muted">· {GO_LABEL[f.kind] ?? f.kind} · {GENRE_MAP[f.genre]?.name ?? f.genre} · {f.label} · {f.year} 年第 {f.week} 周</span>
                </div>
              ))}
            </div>
          </div>
          <div className="card">
            <div className="card-title">🔥 本地当红艺人 <span className="more">当地号召力与流派，驱动本地榜单供给</span></div>
            <div className="col" style={{ gap: 5 }}>
              {tops.map((a) => (
                <div key={a.id} className="row between small" style={{ background: 'var(--card-2)', borderRadius: 8, padding: '6px 10px' }}>
                  <span><b>{a.name}</b> <span className="muted">· {a.label} · {GENRE_MAP[a.genre]?.name ?? a.genre}</span></span>
                  <span className="row" style={{ gap: 6, minWidth: 160 }}>
                    <Bar value={a.heat} color="#b5442c" />
                    <span className="mono tiny" style={{ minWidth: 62 }}>热度 {Math.round(a.heat)}</span>
                  </span>
                </div>
              ))}
              {tops.length === 0 && <div className="empty">推进一周后生成本地艺人池。</div>}
            </div>
            <div className="tiny muted" style={{ marginTop: 8 }}>
              本地乐坛每周持续推演：本地艺人随市场风向发片/升档/淡出，新人出道补位；其作品计入上方 7 市场榜单与年榜，并偶尔登上新闻流。
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const GO_LABEL: Record<string, string> = { single: '单曲', album: '专辑', dvd: '影像' };
function localLangName(m: ChartMarketId): string {
  return SCENE_LANGUAGE[m as SceneMarketId] ?? m;
}

function JapanBaiqiPanel() {
  const s = useStore((st) => st.state)!;
  return (
    <div className="card">
      <div className="card-title">🎌 日本专属机制：卖气（売気）<span className="more">精选集热卖 × 伤卖气</span></div>
      <div className="grid g4">
        {s.artists.map((a) => {
          const b = japanBaiqiOf(a);
          const lab = baiqiLabel(b);
          return (
            <div key={a.id} className="card flat" style={{ padding: 10, background: 'var(--card-2)' }}>
              <div className="row between"><span className="b small">{a.name}</span><span className="chip" style={{ background: lab.bg, color: lab.color }}>{lab.label}</span></div>
              <div className="row" style={{ gap: 8, marginTop: 6 }}><Bar value={b} color={lab.color} /><span className="mono b small" style={{ minWidth: 30 }}>{Math.round(b)}</span></div>
              <div className="tiny muted" style={{ marginTop: 4 }}>日本欢迎度 {Math.round(a.regionPop?.japan ?? 0)} · {lab.desc}</div>
            </div>
          );
        })}
        {s.artists.length === 0 && <div className="empty" style={{ gridColumn: '1/-1' }}>签约艺人后展示其卖气。</div>}
      </div>
      <div className="notice" style={{ marginTop: 10 }}>
        💡 <b>卖气规则</b>：卖气是日本市场专属（0–100），决定新作在日本首周与次周的销量爆发（最高 +55%），并让日本精选集销量暴增（最高 +135%）。日本 Oricon 单曲/专辑/影像榜名次越高涨得越快；<b>发行精选集会伤卖气</b>（一次性下滑 7–30 点）。久无日本榜单表现或未去日本巡演/营销，卖气会自然回落。到「全球市场」可投放日本地区营销、当地合作与日本分公司来回血。
      </div>
    </div>
  );
}

/* ------------------------------- 年榜 / 十年榜 / 历史总榜 / 纪录 ------------------------------- */

/* ------------------------------- 实时年榜（全部市场，随每周结算实时更新） ------------------------------- */

function LiveYearCharts() {
  const s = useStore((st) => st.state)!;
  const year = s.date.year;
  const meta = chartYearLiveMeta(s);
  const usYear = meta.year;
  const weeksDone = meta.weeksDone;
  const totalWeeks = Math.max(1, meta.totalWeeks);
  const calWeeksDone = Math.max(1, Math.min(52, s.date.week));
  const [kind, setKind] = useState<'single' | 'album'>('single');
  const [market, setMarket] = useState<ChartMarketId>('uk');
  const spec = marketSpec(market);
  const [marketKind, setMarketKind] = useState<RegionChartKind>('single');
  const kinds: RegionChartKind[] = (spec?.charts ?? ['single', 'album']) as RegionChartKind[];
  const curKind: RegionChartKind = kinds.includes(marketKind) ? marketKind : kinds[0];
  const selectMarket = (m: ChartMarketId) => {
    setMarket(m);
    const sp = marketSpec(m);
    const ks = (sp?.charts ?? ['single', 'album']) as RegionChartKind[];
    setMarketKind(ks.includes('single') ? 'single' : ks[0]);
  };
  // r83：美国实时年榜按 Billboard 式跨年榜期累计（Top 100 单曲 / Top 200 专辑），第 101 / 201 名起不显示
  const usView = useMemo(() => yearEndView(s, usYear, kind), [s, kind, usYear]);
  const usList = usView.entries.map((e, i) => ({ ...e, pos: i + 1 }));
  const usTotal = Object.keys(kind === 'single' ? s.accumulators.singles : s.accumulators.albums).length;
  const usLimit = usView.limit;
  const regionList = regionLiveYearChart(s, market, curKind);
  const rDef = regionMarketDef(market);
  const usDone = weeksDone >= totalWeeks;
  return (
    <div className="col" style={{ gap: 14 }}>
      <div className="card" style={{ padding: '12px 14px' }}>
        <div className="row wrap between" style={{ gap: 8 }}>
          <div>
            <b>📊 {usYear} 年美国实时年榜 · {year} 年各地区实时年榜</b>
            <span className="chip blue" style={{ marginLeft: 8 }}>美国榜期 {weeksDone} / {totalWeeks} 周</span>
            <span className="chip green" style={{ marginLeft: 6 }}>随每周结算实时更新</span>
          </div>
          <div className="row wrap" style={{ gap: 6 }}>
            <span className="tiny muted">美国：Billboard 式跨年榜期（上年 45–52 周 + 本年 1–44 周）；榜期结束自动冻结并永久归档</span>
            {usDone && <span className="chip gold">🏁 本榜期已累计 {totalWeeks} 周，年末总结公布正式年榜</span>}
          </div>
        </div>
        <div style={{ margin: '8px 0 2px' }}><Bar value={(weeksDone / totalWeeks) * 100} color="#2f6f68" /></div>
        <div className="tiny muted">美国榜期：<b>{meta.periodLabel}</b>。年度 Hot 100 年榜取该榜期累计 <b>Top 100</b>，年度 Billboard 200 年榜取 <b>Top 200</b>；第 101 名（单曲）/ 第 201 名（专辑）及以后不显示。跨年热单按每个榜期分别累计，会连续出现在多年年榜。各地区年榜仍按当地自然年独立累计。</div>
      </div>

      <div className="card">
        <div className="row wrap between" style={{ marginBottom: 8 }}>
          <div className="card-title" style={{ margin: 0 }}>🇺🇸 美国 {usYear} 年实时{kind === 'single' ? '单曲' : '专辑'}年榜 <span className="more">Top {usLimit}（{kind === 'single' ? 'Hot 100 Songs' : 'Billboard 200 Albums'}）· 共 {usTotal} 首在累计，第 {usLimit + 1} 名及以后不显示</span></div>
          <div className="seg"><button className={kind === 'single' ? 'on' : ''} onClick={() => setKind('single')}>年度单曲榜</button><button className={kind === 'album' ? 'on' : ''} onClick={() => setKind('album')}>年度专辑榜</button></div>
        </div>
        {usList.length ? <AccumTable list={usList as any} /> : <div className="empty">本榜期尚无累计数据，推进一周后这里会出现实时年榜。</div>}
      </div>

      <div className="card">
        <div className="card-title">🌐 各地区 {year} 年实时年榜 <span className="more">来自各市场年内累计 · 显示 Top 20</span></div>
        <div className="row wrap" style={{ gap: 6, marginBottom: 8 }}>
          {MARKET_TABS.filter((m) => m.id !== 'global').map((m) => (
            <button key={m.id} className={`btn small ${market === m.id ? 'dark' : ''}`} onClick={() => selectMarket(m.id as ChartMarketId)}>{m.flag} {m.name}</button>
          ))}
        </div>
        <div className="row wrap between" style={{ marginBottom: 8 }}>
          <div className="row wrap" style={{ gap: 6 }}>
            {kinds.map((k) => (
              <button key={k} className={`btn small ${curKind === k ? 'primary' : ''}`} onClick={() => setMarketKind(k)}>
                {k === 'single' ? '🎵 ' : k === 'album' ? '💿 ' : k === 'dvd' ? '📀 ' : '🏆 '}{regionChartTitle(market, k, year)}
              </button>
            ))}
          </div>
          <span className="chip">{rDef.flag} {rDef.name} · 已进行 {calWeeksDone}/52 周</span>
        </div>
        {regionList.length ? (
          <table className="chart-table">
            <thead><tr><th style={{ width: 46 }}>名次</th><th>作品 / 艺人</th><th className="right">年内累计{curKind === 'tour' ? '票房' : '销量/点数'}</th><th className="right">最高</th><th className="right">在榜周数</th></tr></thead>
            <tbody>
              {regionList.map((e) => (
                <tr key={e.id} className={`${e.isPlayer ? 'mine' : ''} ${e.pos === 1 ? 'top1' : ''}`}>
                  <td><span className="rank-num">{e.pos}</span></td>
                  <td><div className="b">{e.title}</div><div className="tiny muted">{e.artist}{e.isPlayer ? ' · 旗下作品' : ''}</div></td>
                  <td className="right mono b">{fmtNum(e.units)}</td>
                  <td className="right mono small">{e.peak}</td>
                  <td className="right mono small">{e.weeks}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <div className="empty">本年度该榜尚无累计数据：推进一周，或在当周有作品登上「{rDef.name}」榜单后即可看到实时年榜。</div>}
      </div>
    </div>
  );
}

function AccumTable({ list, showYear }: { list: any[]; showYear?: boolean }) {
  const [q, setQ] = useState('');
  const filtered = list.filter((e) => !q || e.title.toLowerCase().includes(q.toLowerCase()) || e.artist.toLowerCase().includes(q.toLowerCase()));
  return (
    <table className="chart-table">
      <thead><tr><th style={{ width: 46 }}>名次</th><th>作品 / 艺人</th><th>厂牌</th><th className="right">累计点数</th><th className="right">最高</th><th className="right">在榜周数</th>{showYear && <th className="right">年份</th>}</tr></thead>
      <tbody>
        {filtered.map((e: any) => (
          <tr key={e.id} className={`${e.isPlayer ? 'mine' : ''} ${(e as any).pos === 1 ? 'top1' : ''}`}>
            <td><span className="rank-num">{(e as any).pos ?? ((e as any).rank ?? (list.indexOf(e) + 1))}</span></td>
            <td><div className="track-cell"><CoverArt cover={e.cover} title={e.title} size={34} /><div><div className="tt">{e.title}</div><div className="ta">{e.artist}{e.isPlayer ? ' · 旗下' : ''}</div></div></div></td>
            <td className="small muted">{e.labelName}</td>
            <td className="right mono b">{fmtPoints(e.totalPoints ?? e.points)}</td>
            <td className="right mono small">{e.peak}</td>
            <td className="right mono small">{e.weeks}</td>
            {showYear && <td className="right mono small">{(e as AllTimeEntry).firstYear}{((e as AllTimeEntry).lastYear && (e as AllTimeEntry).lastYear !== (e as AllTimeEntry).firstYear) ? `–${(e as AllTimeEntry).lastYear}` : ''}</td>}
          </tr>
        ))}
        {filtered.length === 0 && <tr><td colSpan={8}><div className="empty">暂无记录。</div></td></tr>}
      </tbody>
    </table>
  );
}

function YearCharts() {
  const s = useStore((st) => st.state)!;
  const [kind, setKind] = useState<'single' | 'album'>('single');
  const liveMeta = chartYearLiveMeta(s);
  const years = useMemo(() => yearEndAvailableYears(s), [s]);
  const defaultYear = useMemo(() => {
    const pending = Object.values(s.charts.yearEndSnapshots ?? {}).map((x) => x.year).sort((a, b) => b - a)[0];
    return pending ?? liveMeta.year;
  }, [s.charts.yearEndSnapshots, liveMeta.year]);
  const [year, setYear] = useState<number>(defaultYear);
  const selectedYear = years.includes(year) ? year : defaultYear;
  const view = yearEndView(s, selectedYear, kind);
  const list = view.entries.map((e, i) => ({ ...e, pos: i + 1 }));
  const archived = view.archive;
  const limit = view.limit;
  const statusChip = view.status === 'archived' ? '已归档 · 永久保留' : view.status === 'pending' ? '已截榜 · 年末公布并归档' : view.status === 'live' ? '进行中 · 实时累计' : '暂无数据';
  const periodLabel = view.period?.label ?? (view.status === 'live' ? liveMeta.periodLabel : null);
  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="row wrap">
        <div className="seg"><button className={kind === 'single' ? 'on' : ''} onClick={() => setKind('single')}>年度单曲榜</button><button className={kind === 'album' ? 'on' : ''} onClick={() => setKind('album')}>年度专辑榜</button></div>
        <select className="input" value={selectedYear} onChange={(e) => setYear(Number(e.target.value))}>{years.map((y) => {
          const v = yearEndView(s, y, kind);
          return <option key={y} value={y}>{y} 年{v.status === 'archived' ? '（已归档）' : v.status === 'pending' ? '（已截榜）' : '（实时）'}</option>;
        })}</select>
        {archived && archived.awards && (
          <span className="chip gold">年度歌曲《{archived.awards.songOfYear?.title}》· {archived.awards.songOfYear?.artist}</span>
        )}
        <span className={`chip ${view.status === 'live' ? 'blue' : view.status === 'pending' ? 'gold' : 'green'}`}>{statusChip}</span>
      </div>
      <div className="notice small" style={{ lineHeight: 1.65 }}>
        🏆 <b>Billboard 式年榜：</b>每年榜期按 <b>上年 45–52 周 + 本年 1–44 周（52 周）</b> 的周榜表现累计，不是按发行年份或自然年 1–12 月。因此 1989 年发行、在榜到 1991 年的热单会按 1989 / 1990 / 1991 三个榜期分别累计，进入三年的年榜。年度单曲榜（{eraForYear(selectedYear).singleChartName}）取 <b>Top 100</b>，年度专辑榜（{eraForYear(selectedYear).albumChartName}）取 <b>Top 200</b>；第 101 名（单曲）/ 第 201 名（专辑）及以后不显示。每年年榜永久归档，可随时回看。
        {periodLabel && <span> 当前榜期：<b>{periodLabel}</b>。</span>}
        {view.legacy && <span> ⚠️ 旧存档此年归档仅保留旧版 Top 40（缺少周榜，无法重建）。</span>}
      </div>
      <div className="card">
        <div className="card-title">📅 {selectedYear} 年{kind === 'single' ? '年度单曲榜' : '年度专辑榜'} <span className="more">Top {limit} · {statusChip}{periodLabel ? ` · ${periodLabel}` : ''}</span></div>
        {list.length ? <AccumTable list={list as any} /> : <div className="empty">{view.status === 'live' ? '本榜期尚无累计数据，推进一周后这里会出现实时年榜。' : '这一年还没有可显示的年榜记录。'}</div>}
      </div>
      <div className="tiny muted" style={{ lineHeight: 1.6 }}>口径：年度单曲榜汇总该榜期每周 Hot 100 点数，取前 100 首（Billboard Year-End Hot 100 Songs）；年度专辑榜汇总该榜期每周 Billboard 200 点数，取前 200 张（Year-End Billboard 200 Albums）。年榜奖励全年持续表现，而不是只看单周最高名次；单周冠军但全年在榜较少的作品可能低于长红作品。榜期结束后的 <b>第 44 周末快照</b>冻结排名，年末总结公布并永久归档；旧年榜不会被新一年的累计覆盖。</div>
      {(() => {
        const poll = s.criticsPolls?.[String(selectedYear)];
        if (!poll) return null;
        return (
          <div className="card">
            <div className="card-title">📝 {selectedYear} 年度乐评榜（年评榜）<span className="more">只看媒体口碑，不随销量走 · 年末自动归档</span></div>
            <div className="grid g2" style={{ gap: 12 }}>
              {([['年度最佳专辑', poll.albums], ['年度最佳单曲', poll.singles]] as const).map(([label, list]) => (
                <div key={label}>
                  <div className="section-label">{label}</div>
                  {list.slice(0, 10).map((e) => (
                    <div key={e.title + e.pos} className={`list-row ${e.isPlayer ? 'mine' : ''}`} style={{ padding: '4px 0' }}>
                      <span className="rank-num">{e.pos}</span>
                      <div className="grow small"><b>{e.title}</b> <span className="muted">— {e.artist}</span>{e.isPlayer ? ' · 旗下' : ''}
                        <div className="tiny muted">“{e.quote}” — {e.outlet}</div>
                      </div>
                      <span className="chip gold">{e.score} 分</span>
                    </div>
                  ))}
                  {list.length === 0 && <div className="tiny muted">暂无。</div>}
                </div>
              ))}
            </div>
          </div>
        );
      })()}
      {archived?.awards && (
        <div className="card">
          <div className="card-title">🎖️ {selectedYear} 年度大奖亮点</div>
          <div className="grid g2">
            <div className="kv"><span className="k">年度歌曲</span><span className="v">{archived.awards.songOfYear?.title} — {archived.awards.songOfYear?.artist}</span><span className="k">年度专辑</span><span className="v">{archived.awards.albumOfYear?.title} — {archived.awards.albumOfYear?.artist}</span><span className="k">年度艺人</span><span className="v">{archived.awards.artistOfYear?.artist}（{archived.awards.artistOfYear?.labelName}）</span><span className="k">最佳新人</span><span className="v">{archived.awards.bestNewArtist?.artist}</span></div>
            <div>
              {(archived.awards.shows ?? []).map((sh: any) => (
                <div key={sh.id} className="card flat" style={{ padding: '7px 9px', marginBottom: 6 }}>
                  <div className="small"><b>{sh.bodyName}「{sh.category}」</b>：{sh.isPlayer ? '🌟 ' : ''}{sh.winnerName}
                    {sh.artistName && sh.artistName !== sh.winnerName ? <span className="muted"> · {sh.artistName}</span> : null}
                    {sh.isUpset ? <span className="chip red" style={{ marginLeft: 4 }}>爆冷</span> : null}
                  </div>
                  <div className="tiny muted" style={{ marginTop: 2, lineHeight: 1.6 }}>提名：{(sh.nominees ?? []).map((n: any) => `${n.isPlayer ? '🌟' : ''}${n.name}`).join(' · ')}</div>
                </div>
              ))}
              {(archived.awards.skipped ?? []).length > 0 && <div className="tiny muted">📭 本届空缺：{(archived.awards.skipped ?? []).map((x: any) => `${x.bodyName}「${x.category}」(${x.reason})`).join('；')}</div>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function DecadeCharts() {
  const s = useStore((st) => st.state)!;
  const decades = Object.values(s.charts.decades).sort((a, b) => b.decade - a.decade);
  const curDecade = Math.floor(s.date.year / 10) * 10;
  const all = [...decades];
  if (!all.some((d) => d.decade === curDecade)) {
    const liveS = Array.from(Object.values(s.accumulators.decadeSingles)).sort((a, b) => b.points - a.points).map((e, i) => ({ ...e, pos: i + 1 } as any));
    const liveA = Array.from(Object.values(s.accumulators.decadeAlbums)).sort((a, b) => b.points - a.points).map((e, i) => ({ ...e, pos: i + 1 } as any));
    all.unshift({ decade: curDecade, singles: liveS as any, albums: liveA as any });
  }
  const [dec, setDec] = useState<number>(all[0]?.decade ?? curDecade);
  const [kind, setKind] = useState<'single' | 'album'>('single');
  const d = all.find((x) => x.decade === dec) ?? all[0];
  const list: any[] = d ? (kind === 'single' ? d.singles : d.albums) : [];
  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="row wrap">
        <select className="input" value={dec} onChange={(e) => setDec(Number(e.target.value))}>{all.map((x) => <option key={x.decade} value={x.decade}>{x.decade}s{x.decade === curDecade ? '（进行中）' : ''}</option>)}</select>
        <div className="seg"><button className={kind === 'single' ? 'on' : ''} onClick={() => setKind('single')}>十年单曲榜</button><button className={kind === 'album' ? 'on' : ''} onClick={() => setKind('album')}>十年专辑榜</button></div>
        {dec === curDecade && <span className="chip blue">本十年尚未结束：展示当前实时累计。</span>}
      </div>
      <div className="card">
        <div className="card-title">🗓️ {dec}s 十年{kind === 'single' ? '单曲' : '专辑'}榜</div>
        {list.length ? <AccumTable list={list} /> : <div className="empty">暂无数据。</div>}
      </div>
    </div>
  );
}

function AllTimeCharts() {
  const s = useStore((st) => st.state)!;
  const list = useMemo(() => {
    const arr = Object.values(s.allTimeSingles).map((e) => ({ ...e, pos: 0 })).sort((a, b) => b.totalPoints - a.totalPoints).map((e, i) => ({ ...e, pos: i + 1 }));
    return arr;
  }, [s]);
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 100;
  const filtered = useMemo(() => {
    const kw = q.trim().toLowerCase();
    if (!kw) return list;
    return list.filter((e) => e.title.toLowerCase().includes(kw) || e.artist.toLowerCase().includes(kw) || (e.labelName ?? '').toLowerCase().includes(kw));
  }, [list, q]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const curPage = Math.min(page, totalPages);
  const pageRows = filtered.slice((curPage - 1) * PAGE_SIZE, curPage * PAGE_SIZE);
  const onSearch = (v: string) => { setQ(v); setPage(1); };
  if (list.length === 0) return null; // 没有作品入榜时不显示历史总榜
  const startRank = (curPage - 1) * PAGE_SIZE + 1;
  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="notice">🏛️ <b>历史总榜（{eraForYear(s.date.year).singleChartName} 口径 · 1958 年起）</b>：每周点数按年代加权累计，跨越时代比较每首歌的历史地位（越早期的作品权重越高）。共 <b>{list.length}</b> 首入榜，<b>完整展示全部上榜作品</b>（每页 {PAGE_SIZE} 首，可搜索歌名 / 艺人 / 厂牌），不再只截取前 100 名。</div>
      <div className="card">
        <div className="row between wrap" style={{ marginBottom: 8, gap: 8 }}>
          <div className="card-title" style={{ margin: 0 }}>🏛️ 历史总榜 · 全部 {list.length} 首</div>
          <input className="input small" placeholder="搜索全部历史总榜：歌名 / 艺人 / 厂牌…" value={q} onChange={(e) => onSearch(e.target.value)} style={{ width: 280 }} />
        </div>
        <div className="row wrap between" style={{ marginBottom: 6, gap: 6 }}>
          <span className="tiny muted">{filtered.length === 0 ? '没有匹配的作品' : `第 ${startRank}–${Math.min(filtered.length, startRank + PAGE_SIZE - 1)} 名 / 共 ${filtered.length} 首${q.trim() ? `（搜索“${q.trim()}”命中）` : ''}`}</span>
          <div className="row wrap" style={{ gap: 4, alignItems: 'center' }}>
            <button className="btn tiny" disabled={curPage <= 1} onClick={() => setPage(1)}>« 首页</button>
            <button className="btn tiny" disabled={curPage <= 1} onClick={() => setPage(curPage - 1)}>‹ 上一页</button>
            <select className="input small" style={{ width: 'auto', padding: '3px 6px' }} value={curPage} onChange={(e) => setPage(Number(e.target.value))}>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => <option key={p} value={p}>第 {p} / {totalPages} 页</option>)}
            </select>
            <button className="btn tiny" disabled={curPage >= totalPages} onClick={() => setPage(curPage + 1)}>下一页 ›</button>
            <button className="btn tiny" disabled={curPage >= totalPages} onClick={() => setPage(totalPages)}>末页 »</button>
          </div>
        </div>
        {pageRows.length ? <AccumTable list={pageRows as any} showYear /> : <div className="empty">没有找到匹配“{q.trim()}”的作品；清除搜索即可查看全部历史总榜。</div>}
      </div>
    </div>
  );
}

function RecordsView() {
  const s = useStore((st) => st.state)!;
  const r = s.records;
  const intl = REGION_CHART_DEFS.map((d) => {
    let no1 = 0;
    if (s.regionNo1Weeks) {
      for (const k of ['single', 'album', 'dvd'] as const) no1 += s.regionNo1Weeks[`${d.regionId}:${k}`] ?? 0;
    } else {
      for (const snap of regionChartHistory(s, d.regionId, 'single')) if (snap.entries.some((e) => e.isPlayer && e.pos === 1)) no1 += 1;
      for (const snap of regionChartHistory(s, d.regionId, 'album')) if (snap.entries.some((e) => e.isPlayer && e.pos === 1)) no1 += 1;
    }
    return { def: d, no1 };
  });
  return (
    <div className="col" style={{ gap: 14 }}>
      <div className="grid g4">
        <div className="kpi"><div className="k">冠军单曲</div><div className="v">{r.no1SinglesTotal ?? r.no1Singles.length} 首</div><div className="s">累计夺冠 {r.totalNo1WeeksSingles} 周</div></div>
        <div className="kpi"><div className="k">冠军专辑</div><div className="v">{r.no1AlbumsTotal ?? r.no1Albums.length} 张</div><div className="s">累计夺冠 {r.totalNo1WeeksAlbums} 周</div></div>
        <div className="kpi"><div className="k">最佳单曲 / 专辑名次</div><div className="v">{r.bestSinglePeak ? `#${r.bestSinglePeak}` : '—'} / {r.bestAlbumPeak ? `#${r.bestAlbumPeak}` : '—'}</div><div className="s">曾进 Top 10：单曲 {r.top10Singles} 首 · 专辑 {r.top10Albums} 张</div></div>
        <div className="kpi"><div className="k">上榜作品（累计）</div><div className="v">{r.chartedSingles} / {r.chartedAlbums}</div><div className="s">单曲 / 专辑 · 按作品去重，在榜多周只算 1 首</div></div>
      </div>
      <div className="grid g2">
        <div className="card">
          <div className="card-title">🏆 旗下冠军单曲</div>
          {r.no1Singles.length === 0 && <div className="empty">还没有冠军单曲。继续加油！</div>}
          {r.no1Singles.map((x, i) => <div key={i} className="list-row"><span className="rank-num" style={{ fontSize: 16 }}>#1</span><div className="grow"><div className="b">{x.title}</div><div className="tiny muted">{x.artist} · {x.year} 年第 {x.week} 周登顶</div></div></div>)}
        </div>
        <div className="card">
          <div className="card-title">💿 旗下冠军专辑</div>
          {r.no1Albums.length === 0 && <div className="empty">还没有冠军专辑。</div>}
          {r.no1Albums.map((x, i) => <div key={i} className="list-row"><span className="rank-num" style={{ fontSize: 16 }}>#1</span><div className="grow"><div className="b">{x.title}</div><div className="tiny muted">{x.artist} · {x.year} 年第 {x.week} 周登顶</div></div></div>)}
        </div>
        <div className="card">
          <div className="card-title">🎖️ 历年获奖</div>
          {r.awards.length === 0 && <div className="empty">尚未获奖。格莱美（1959 起）、VMA（1984 起）、AMA（1974 起）将在每年年末揭晓。</div>}
          {r.awards.slice().reverse().map((a, i) => <div key={i} className="list-row"><span className="chip gold">{a.year}</span><div className="grow small"><b>{a.name}</b> · {a.detail}</div></div>)}
        </div>
        <div className="card">
          <div className="card-title">🌍 英国 / 欧洲 / 日本 O 榜 登顶记录</div>
          {intl.map((x) => <div key={x.def.regionId} className="list-row"><span style={{ fontSize: 18 }}>{x.def.flag}</span><div className="grow"><b>{x.def.chartName}</b><div className="tiny muted">{x.def.singleName} / {x.def.albumName}（仅保留最近两年周榜）</div></div><span className={`chip ${x.no1 > 0 ? 'gold' : ''}`}>登顶 {x.no1} 周</span></div>)}
          <div className="tiny muted" style={{ marginTop: 6 }}>地区榜登顶会带动当地欢迎度、卖气（日本）与后续销量。</div>
        </div>
      </div>
    </div>
  );
}
