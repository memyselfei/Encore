/* r1021：子厂牌自己的财报（按厂牌归属归集 作品 / 巡演 / 周边 / 粉丝经济） */
import React, { useMemo, useState } from 'react';
import { useStore } from '../store';
import { buildImprintFinances, type ImprintFinanceYear } from '../game/imprintfinance';
import { Bar, fmtMoney } from './components';

function pct(v: number, base: number): string {
  if (!base) return '—';
  return `${((v / base) * 100).toFixed(1)}%`;
}

const LINE_DEFS: { key: 'release' | 'tour' | 'merch' | 'fan'; icon: string; name: string; desc: string }[] = [
  { key: 'release', icon: '💿', name: '作品（唱片 / 单曲）', desc: '已发行作品各周销售收入 − 当周成本（收入 − 周利润）' },
  { key: 'tour', icon: '🎫', name: '巡演', desc: '巡演周报里的公司分成收入 / 公司利润' },
  { key: 'merch', icon: '🎽', name: '周边', desc: '周边周收入 −（售出件数 × 单位成本）' },
  { key: 'fan', icon: '💎', name: '粉丝经济', desc: '会员订阅公司分成（净额）+ 限定掉落 / VIP 体验（公司实收 − 制作成本）' },
];

function moneyColored(v: number): React.CSSProperties {
  return { color: v >= 0 ? 'var(--good)' : 'var(--bad)' };
}

export function ImprintFinancePanel() {
  const { state, openWork } = useStore();
  const s = state!;
  const finances = useMemo(() => buildImprintFinances(s), [s]);
  const mainId = finances.find((f) => f.imprint.isMain)?.imprint.id ?? finances[0]?.imprint.id ?? '';
  const [selectedId, setSelectedId] = useState<string>(mainId);
  const [period, setPeriod] = useState<number | 'all'>('all');
  const fin = finances.find((f) => f.imprint.id === selectedId) ?? finances[0];
  if (!fin) return <div className="card"><div className="empty">还没有厂牌。</div></div>;

  const yearRow: ImprintFinanceYear = period === 'all'
    ? fin.total
    : (fin.byYear.find((y) => y.year === period) ?? fin.byYear[0] ?? fin.total);
  const lines = yearRow.lines;
  const yearsShown = fin.byYear.slice(0, 15);

  const lineRows = LINE_DEFS.map((def) => {
    const rev = lines[def.key];
    const cost = lines[`${def.key}Cost` as 'releaseCost' | 'tourCost' | 'merchCost' | 'fanCost'];
    return { ...def, rev, cost, profit: rev - cost };
  });
  const revMax = Math.max(1, ...lineRows.map((x) => Math.max(0, x.rev)));

  return (
    <>
      <div className="card">
        <div className="card-title">🏢 厂牌财报 <span className="more">每个厂牌（主厂牌 + 子厂牌）单独一份账本 · 数据按艺人当前归属的厂牌归集</span></div>
        <div className="row wrap" style={{ gap: 6, marginBottom: 8 }}>
          {finances.map((f) => {
            const on = f.imprint.id === fin.imprint.id;
            const t = f.total;
            return (
              <button key={f.imprint.id} className={`btn small ${on ? 'dark' : ''}`} onClick={() => { setSelectedId(f.imprint.id); setPeriod('all'); }} title={f.imprint.desc}>
                <span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 99, background: f.imprint.color, marginRight: 5 }} />
                {f.imprint.name}{f.imprint.isMain ? '（主）' : ''} · {t.revenue > 0 ? fmtMoney(t.profit) : '暂无营收'}
              </button>
            );
          })}
        </div>
        <div className="grid g4" style={{ gap: 8 }}>
          <div className="kpi"><div className="k">厂牌</div><div className="v" style={{ fontSize: 16 }}>{fin.imprint.name}</div><div className="s">{fin.imprint.archetype} · {fin.imprint.isMain ? '主厂牌' : `成立于 ${fin.imprint.createdYear} 年`} · 主理人 {fin.headName ?? '老板兼任'}</div></div>
          <div className="kpi"><div className="k">旗下现役艺人</div><div className="v">{fin.rosterCount} 组</div><div className="s">{fin.rosterNames.length ? fin.rosterNames.slice(0, 6).join('、') + (fin.rosterNames.length > 6 ? ' 等' : '') : '当前没有现役艺人'}</div></div>
          <div className="kpi"><div className="k">台账覆盖</div><div className="v" style={{ fontSize: 15 }}>{fin.years.length ? `${fin.years.length} 个年份` : '暂无数据'}</div><div className="s">{fin.years.length ? `${Math.min(...fin.years)} – ${Math.max(...fin.years)} 年` : '旗下艺人发片 / 巡演 / 卖周边 / 开会员后开始有记录'}</div></div>
          <div className="kpi"><div className="k">当前查看</div><div className="v" style={{ fontSize: 15 }}>{period === 'all' ? '全时期合计' : `${period} 年`}</div><div className="s">{yearRow.workCount} 部作品 · {yearRow.tourCount} 轮巡演 · {yearRow.merchCount} 条周边线</div></div>
        </div>
      </div>

      <div className="card">
        <div className="card-title">📊 厂牌损益 <span className="more">只算直接归属项目，不含未分摊的总部租金 / 薪资 / 商务 / 同步 / 曲库</span>
          <span className="row wrap" style={{ gap: 4 }}>
            <button className={`btn tiny ${period === 'all' ? 'dark' : 'ghost'}`} onClick={() => setPeriod('all')}>全部年份</button>
            {fin.years.slice(0, 12).map((y) => <button key={y} className={`btn tiny ${period === y ? 'dark' : 'ghost'}`} onClick={() => setPeriod(y)}>{y}</button>)}
          </span>
        </div>
        <div className="grid g4" style={{ gap: 8, marginBottom: 10 }}>
          <div className="kpi"><div className="k">总收入</div><div className="v">{fmtMoney(yearRow.revenue)}</div><div className="s">作品 + 巡演 + 周边 + 粉丝经济</div></div>
          <div className="kpi"><div className="k">总成本</div><div className="v">{fmtMoney(yearRow.cost)}</div><div className="s">直接成本（版税 / 制造 / 履约 / 周边成本等）</div></div>
          <div className="kpi"><div className="k">直接经营利润</div><div className="v" style={moneyColored(yearRow.profit)}>{fmtMoney(yearRow.profit)}</div><div className="s">收入 − 成本</div></div>
          <div className="kpi"><div className="k">利润率</div><div className="v">{pct(yearRow.profit, yearRow.revenue)}</div><div className="s">{yearRow.revenue > 0 ? '收入覆盖成本 ' + (yearRow.cost > 0 ? (yearRow.revenue / yearRow.cost).toFixed(2) : '∞') + ' 倍' : '暂无收入'}</div></div>
        </div>
        {yearRow.revenue === 0 && yearRow.cost === 0 ? <div className="empty">这个厂牌在所选期间还没有可以归属的收入或成本记录。签约艺人发片、巡演或卖周边后会出现在这里。</div> : (
          <table className="plain">
            <thead><tr><th>业务线</th><th className="right">收入</th><th className="right">收入占比</th><th className="right">直接成本</th><th className="right">利润</th><th className="right">利润率</th></tr></thead>
            <tbody>
              {lineRows.map((r) => (
                <tr key={r.key}>
                  <td><div className="b small">{r.icon} {r.name}</div><div className="tiny muted">{r.desc}</div></td>
                  <td className="right mono">{fmtMoney(r.rev)}</td>
                  <td className="right mono small">{pct(r.rev, yearRow.revenue)}</td>
                  <td className="right mono">{fmtMoney(r.cost)}</td>
                  <td className="right mono b" style={moneyColored(r.profit)}>{fmtMoney(r.profit)}</td>
                  <td className="right mono small">{r.rev > 0 ? pct(r.profit, r.rev) : '—'}</td>
                </tr>
              ))}
              <tr style={{ fontWeight: 700 }}><td>合计</td><td className="right mono">{fmtMoney(yearRow.revenue)}</td><td className="right mono small">100%</td><td className="right mono">{fmtMoney(yearRow.cost)}</td><td className="right mono" style={moneyColored(yearRow.profit)}>{fmtMoney(yearRow.profit)}</td><td className="right mono small">{pct(yearRow.profit, yearRow.revenue)}</td></tr>
            </tbody>
          </table>
        )}
        {yearRow.revenue > 0 && (
          <div style={{ marginTop: 10 }}>
            <div className="section-label">收入构成</div>
            {lineRows.filter((r) => r.rev > 0).map((r) => (
              <div key={r.key} style={{ marginBottom: 5 }}>
                <div className="row between small"><span>{r.icon} {r.name}</span><span className="mono b">{fmtMoney(r.rev)} <span className="muted tiny">{pct(r.rev, yearRow.revenue)}</span></span></div>
                <Bar value={r.rev} max={revMax} color="#2f6f68" thin />
              </div>
            ))}
          </div>
        )}
        <div className="tiny muted" style={{ marginTop: 8, lineHeight: 1.6 }}>
          口径：厂牌财报只统计<b>能直接归属到厂牌</b>的项目——作品（按作品历史周报的收入 / 利润）、巡演（周报公司分成）、周边、粉丝经济（会员公司分成 + 限定掉落 + VIP 体验）。商务通告 / 代言 / 音乐同步 / 曲库并购 / 总部租金薪资等<b>不分摊</b>到厂牌，所以各厂牌利润相加会低于公司「详细财报」的净利；会员订阅游戏内只保留最近 26 周日志，更早年份的会员收入不在厂牌年度账里；粉丝众筹没有把公司分成写进记录，暂不计入。
        </div>
      </div>

      <div className="card">
        <div className="card-title">🗂️ 厂牌年度台账 <span className="more">点击某一年可切换上方损益与下方明细 · 最近 15 个有记录的年份</span></div>
        {yearsShown.length === 0 ? <div className="empty">暂无年度记录。</div> : (
          <table className="plain">
            <thead><tr><th>年份</th><th className="right">总收入</th><th className="right">总成本</th><th className="right">直接利润</th><th className="right">利润率</th><th className="right">作品收入</th><th className="right">巡演收入</th><th className="right">周边收入</th><th className="right">粉丝经济</th><th className="right">作品 / 巡演 / 周边线</th></tr></thead>
            <tbody>
              {yearsShown.map((y) => (
                <tr key={y.year} className="clickable" style={{ cursor: 'pointer', background: period === y.year ? 'var(--card-2)' : undefined }} onClick={() => setPeriod(y.year)} title="点击查看该年">
                  <td className="b">{y.year}</td>
                  <td className="right mono">{fmtMoney(y.revenue)}</td>
                  <td className="right mono">{fmtMoney(y.cost)}</td>
                  <td className="right mono b" style={moneyColored(y.profit)}>{fmtMoney(y.profit)}</td>
                  <td className="right mono small">{pct(y.profit, y.revenue)}</td>
                  <td className="right mono small">{fmtMoney(y.lines.release)}</td>
                  <td className="right mono small">{fmtMoney(y.lines.tour)}</td>
                  <td className="right mono small">{fmtMoney(y.lines.merch)}</td>
                  <td className="right mono small">{fmtMoney(y.lines.fan)}</td>
                  <td className="right mono small">{y.workCount} / {y.tourCount} / {y.merchCount}</td>
                </tr>
              ))}
              <tr style={{ fontWeight: 700 }}>
                <td>合计</td><td className="right mono">{fmtMoney(fin.total.revenue)}</td><td className="right mono">{fmtMoney(fin.total.cost)}</td>
                <td className="right mono" style={moneyColored(fin.total.profit)}>{fmtMoney(fin.total.profit)}</td><td className="right mono small">{pct(fin.total.profit, fin.total.revenue)}</td>
                <td className="right mono small">{fmtMoney(fin.total.lines.release)}</td><td className="right mono small">{fmtMoney(fin.total.lines.tour)}</td>
                <td className="right mono small">{fmtMoney(fin.total.lines.merch)}</td><td className="right mono small">{fmtMoney(fin.total.lines.fan)}</td>
                <td className="right mono small">{fin.total.workCount} / {fin.total.tourCount} / {fin.total.merchCount}</td>
              </tr>
            </tbody>
          </table>
        )}
      </div>

      <div className="card">
        <div className="card-title">🏆 厂牌作品盈亏排行 <span className="more">{period === 'all' ? '全时期' : `${period} 年`} · 点击打开作品独立页</span></div>
        {yearRow.works.length === 0 ? <div className="empty">所选期间没有作品收入记录。</div> : (
          <table className="plain">
            <thead><tr><th style={{ width: 36 }}>#</th><th>作品 / 艺人</th><th className="right">类型</th><th className="right">收入</th><th className="right">直接成本</th><th className="right">利润</th><th className="right">利润率</th></tr></thead>
            <tbody>
              {yearRow.works.slice(0, 15).map((w, i) => (
                <tr key={w.releaseId} className="clickable" style={{ cursor: 'pointer' }} onClick={() => openWork(w.releaseId)} title="点击打开作品独立页">
                  <td><span className="rank-num" style={{ fontSize: 15 }}>{i + 1}</span></td>
                  <td><div className="b small">{w.title}</div><div className="tiny muted">{w.artistName}</div></td>
                  <td className="right small">{w.kind === 'album' ? '专辑' : '单曲'}</td>
                  <td className="right mono">{fmtMoney(w.revenue)}</td>
                  <td className="right mono">{fmtMoney(w.cost)}</td>
                  <td className="right mono b" style={moneyColored(w.profit)}>{fmtMoney(w.profit)}</td>
                  <td className="right mono small">{w.revenue > 0 ? pct(w.profit, w.revenue) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="card">
        <div className="card-title">👤 厂牌艺人贡献 <span className="more">{period === 'all' ? '全时期' : `${period} 年`} · 按收入排序 · 含已离队但作品仍归本厂牌的歌手</span></div>
        {yearRow.artists.length === 0 ? <div className="empty">所选期间没有艺人贡献记录。</div> : (
          <table className="plain">
            <thead><tr><th style={{ width: 36 }}>#</th><th>艺人</th><th>状态</th><th className="right">收入</th><th className="right">直接成本</th><th className="right">利润</th><th className="right">收入占比</th></tr></thead>
            <tbody>
              {yearRow.artists.map((a, i) => (
                <tr key={a.artistId}>
                  <td><span className="rank-num" style={{ fontSize: 15 }}>{i + 1}</span></td>
                  <td className="b small">{a.name}</td>
                  <td className="small">{a.active ? '现役旗下' : '已离队'}</td>
                  <td className="right mono">{fmtMoney(a.revenue)}</td>
                  <td className="right mono">{fmtMoney(a.cost)}</td>
                  <td className="right mono b" style={moneyColored(a.profit)}>{fmtMoney(a.profit)}</td>
                  <td className="right mono small">{pct(a.revenue, yearRow.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}