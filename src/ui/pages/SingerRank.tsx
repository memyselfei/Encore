/* r1020：歌手榜 — 全乐坛歌手人气销量综合排名榜（旗下 / 对手 / 本地乐坛，同场比较）+ 大牌发片预警日期表
 * 综合分 = 0.55 × 人气分 + 0.45 × 销量分；点歌手看状态与历代作品，荣誉只列进入历史总榜前 100 的作品。 */
import React, { useMemo, useState } from 'react';
import { useStore } from '../../store';
import {
  singerPowerRanking, singerDetail, releaseCalendar,
  type SingerRow, type SingerSource, type SingerFilter, type SingerDetailData, type ReleaseCalendarRow,
} from '../../game/singerrank';
import type { SceneMarketId } from '../../game/localscene';
import { fmtNum, fmtPoints, Bar, Tabs, Modal } from '../components';

const TONE_COLOR: Record<SingerRow['statusTone'], string> = {
  hot: 'var(--bad-text, #c2412d)', good: 'var(--good-text, #2f7d4f)', mid: '#a07a22', bad: '#8a8a8a', muted: '#9a9a9a',
};
const SOURCE_CHIP: Record<SingerSource, string> = { player: '你的厂牌', rival: '对手公司', local: '本地乐坛' };
const SOURCE_ICON: Record<SingerSource, string> = { player: '💼', rival: '⚔️', local: '🌍' };
const STAR_LABEL = ['独立新人', '新星', '一线', '顶流巨星'];

function StatusChip({ r }: { r: SingerRow }) {
  return (
    <span className="chip" style={{ fontSize: 11, color: TONE_COLOR[r.statusTone], borderColor: TONE_COLOR[r.statusTone] }}>
      {r.statusIcon} {r.statusLabel}
    </span>
  );
}

function SourceChip({ r }: { r: SingerRow }) {
  return (
    <span className="chip" style={{ fontSize: 10, padding: '0 5px', opacity: r.source === 'player' ? 1 : 0.85 }}>
      {SOURCE_ICON[r.source]} {SOURCE_CHIP[r.source]}
    </span>
  );
}

function ScoreBar({ value, color }: { value: number; color?: string }) {
  return (
    <span className="row" style={{ gap: 6, alignItems: 'center' }}>
      <span style={{ width: 54, display: 'inline-block' }}><Bar value={value} max={100} color={color} thin /></span>
      <b className="mono small">{value}</b>
    </span>
  );
}

function DetailModal({ data, onClose }: { data: SingerDetailData; onClose: () => void }) {
  const openWork = useStore((st) => st.openWork);
  const { row, works, honors, allTimeTotal } = data;
  const singles = works.filter((w) => w.kind === 'single');
  const albums = works.filter((w) => w.kind === 'album');

  const WorkTable = ({ list, title }: { list: typeof works; title: string }) => (
    <div style={{ marginTop: 10 }}>
      <div className="section-label">{title}（{list.length}）</div>
      {list.length === 0 ? <div className="tiny muted">暂无记录。</div> : (
        <div style={{ overflowX: 'auto' }}>
          <table className="plain">
            <thead>
              <tr><th>年份</th><th>作品</th><th className="right">最高</th><th className="right">在榜</th><th className="right">冠军</th><th className="right">{row.source === 'player' ? '总销量' : '累计点数'}</th><th>荣誉</th></tr>
            </thead>
            <tbody>
              {list.map((w) => (
                <tr key={w.id}>
                  <td className="mono small">{w.year}</td>
                  <td className="small"><b>{w.title}</b></td>
                  <td className="right mono">{w.peak != null ? `#${w.peak}` : '—'}</td>
                  <td className="right mono">{w.weeks || '—'}</td>
                  <td className="right mono">{w.no1 ? `👑${w.no1}` : '—'}</td>
                  <td className="right mono">{w.units != null ? fmtNum(Math.round(w.units)) : w.points ? fmtPoints(w.points) : '—'}</td>
                  <td>
                    {w.allTimeRank ? <span className="chip gold">🏛️ 历史总榜 #{w.allTimeRank}</span> : <span className="tiny muted">—</span>}
                    {row.source === 'player' && w.kindLabel !== '影像' && (
                      <button className="btn tiny ghost" style={{ marginLeft: 4 }} onClick={() => { onClose(); openWork(w.id); }}>档案</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  return (
    <Modal title={<span>{row.name} <StatusChip r={row} /></span>} sub={`${SOURCE_ICON[row.source]} ${SOURCE_CHIP[row.source]} · ${row.sourceLabel} · ${row.genreLabel}`} onClose={onClose}>
      <div className="grid g4" style={{ marginBottom: 8 }}>
        <div className="kpi"><div className="k">综合分</div><div className="v">{row.power}</div><div className="s">0.55 人气 + 0.45 销量</div></div>
        <div className="kpi"><div className="k">人气分</div><div className="v">{row.popularity}</div><div className="s">当下号召力 / 热度</div></div>
        <div className="kpi"><div className="k">销量分</div><div className="v">{row.sales}</div><div className="s">≈ {row.eqWeeks.toFixed(1)} 个冠军周等效销量</div></div>
        <div className="kpi"><div className="k">出道 / 生涯</div><div className="v" style={{ fontSize: 18 }}>{row.debutYear} · {row.careerYears} 年</div><div className="s">作品 {row.worksCount} 部 · 冠军 {row.no1}</div></div>
      </div>
      <div className="tiny muted" style={{ marginBottom: 6 }}>{row.note}</div>

      <div className="section-label">🏛️ 历史总榜荣誉（只显示进入前 100 的作品 · 当前共 {allTimeTotal} 首在榜条目）</div>
      {honors.length === 0 ? (
        <div className="tiny muted">暂无作品进入历史总榜前 100。</div>
      ) : (
        <div className="col" style={{ gap: 4 }}>
          {honors.map((h) => (
            <div key={h.title + h.rank} className="row between small" style={{ background: 'var(--card-2)', borderRadius: 8, padding: '4px 8px', gap: 8 }}>
              <span className="row" style={{ gap: 6, minWidth: 0 }}>
                <b className="mono" style={{ color: 'var(--warn-text)' }}>#{h.rank}</b>
                <b style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>《{h.title}》</b>
                <span className="tiny muted">{h.year}</span>
              </span>
              <span className="tiny muted mono" style={{ whiteSpace: 'nowrap' }}>总分 {fmtPoints(h.totalPoints)} · 最高 #{h.peak} · 冠军 {h.weeksAtNo1} 周</span>
            </div>
          ))}
        </div>
      )}

      <WorkTable list={albums} title="💿 历代专辑" />
      <WorkTable list={singles} title="🎵 历代单曲" />
      <div className="tiny muted" style={{ marginTop: 10 }}>
        说明：只有进入历史总榜前 100 的作品才显示 🏛️ 荣誉徽章，其余作品不展示总榜名次；「总销量」为旗下作品累计，「累计点数」为对手作品按当年口径累计的榜分。
      </div>
      <div style={{ marginTop: 8 }}>
        <button className="btn tiny ghost" onClick={onClose}>关闭</button>
      </div>
    </Modal>
  );
}

function CalendarTable({ rows, absWeek }: { rows: ReleaseCalendarRow[]; absWeek: number }) {
  if (rows.length === 0) {
    return <div className="empty">未来 10 周暂时没有已官宣的大牌发片。随着对手推进周数，巨无霸 / 大型厂牌会提前 3–10 周放出预告（📅 发片预警新闻同步出现在动态里）。</div>;
  }
  return (
    <div style={{ overflowX: 'auto' }}>
      <table className="plain">
        <thead>
          <tr><th>日期</th><th>距今</th><th>类型</th><th>艺人</th><th>厂牌</th><th>作品</th><th>量级</th><th>期待度</th><th>备注</th></tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={`${r.source}_${r.absWeek}_${r.artist}_${r.title}_${i}`} style={r.source === 'player' ? { background: 'rgba(181,68,44,.06)' } : undefined}>
              <td className="mono small" style={{ whiteSpace: 'nowrap' }}>{r.iso} <span className="muted">（{r.weekdayLabel}）</span></td>
              <td className="mono small">{r.weeksAway <= 1 ? '本周 / 下周' : `${r.weeksAway} 周后`}<div className="tiny muted">第 {r.absWeek - absWeek} 周</div></td>
              <td><span className="chip" style={{ fontSize: 10 }}>{r.kind === 'album' ? '💿 专辑' : '🎵 单曲'}</span></td>
              <td className="small"><b>{r.artist}</b></td>
              <td className="small">{r.label}</td>
              <td className="small">{r.title || '（未公布标题）'}</td>
              <td className="tiny">{r.source === 'player' ? '💼 旗下' : `${'★'.repeat(Math.max(1, r.starTier))} ${STAR_LABEL[r.starTier] ?? ''}`}</td>
              <td className="mono small">{r.hype ? Math.round(r.hype) : '—'}</td>
              <td className="tiny" style={{ color: r.note.startsWith('⚠️') ? 'var(--bad-text, #c2412d)' : undefined }}>{r.note}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function SingerRankPage() {
  const s = useStore((st) => st.state);
  const [tab, setTab] = useState<'power' | 'calendar'>('power');
  const [source, setSource] = useState<SingerFilter>('all');
  const [market, setMarket] = useState<SceneMarketId | 'all'>('all');
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<{ source: SingerSource; id: string } | null>(null);
  const [showAll, setShowAll] = useState(false);

  const ranking = useMemo(() => (s ? singerPowerRanking(s, { source, market, q }) : []), [s, source, market, q]);
  const calendar = useMemo(() => (s ? releaseCalendar(s) : []), [s]);
  const detail = useMemo(() => (s && sel ? singerDetail(s, sel.source, sel.id) : null), [s, sel]);
  const allCounts = useMemo(() => {
    if (!s) return { total: 0, player: 0, rival: 0, local: 0, fading: 0, comeback: 0 };
    const all = singerPowerRanking(s, {});
    return {
      total: all.length,
      player: all.filter((r) => r.source === 'player').length,
      rival: all.filter((r) => r.source === 'rival').length,
      local: all.filter((r) => r.source === 'local').length,
      fading: all.filter((r) => r.statusLabel === '过气' || r.statusLabel === '走下坡').length,
      comeback: all.filter((r) => r.statusLabel.includes('回春')).length,
    };
  }, [s]);

  if (!s) return null;
  const top = ranking[0];
  const mineTop = ranking.find((r) => r.source === 'player');
  const visible = showAll ? ranking : ranking.slice(0, 50);
  const calSingles = calendar.filter((c) => c.kind === 'single').length;
  const calAlbums = calendar.filter((c) => c.kind === 'album').length;
  const nextBig = calendar.find((c) => c.source === 'rival' && c.starTier >= 2) ?? calendar[0];

  return (
    <div>
      <div className="page-head">
        <div>
          <h2>🎙️ 歌手榜 · 全乐坛人气销量综合排名</h2>
          <div className="sub">旗下艺人（含已离队）、对手公司歌手与各本地乐坛歌手同场排位：<b>综合分 = 0.55 × 人气分 + 0.45 × 销量分</b>。点任意歌手查看当前状态与历代专辑 / 单曲作品（荣誉只显示进入历史总榜前 100 的作品）；「大牌发片预警」以日期表列出未来 3–10 周对手已官宣的发片与撞档。</div>
        </div>
      </div>

      <Tabs
        tabs={[
          { id: 'power', label: `🏆 综合排名榜（${allCounts.total} 位歌手）` },
          { id: 'calendar', label: `📅 大牌发片预警日期表（${calendar.length} 条）` },
        ]}
        value={tab}
        onChange={(v) => setTab(v as 'power' | 'calendar')}
      />

      {tab === 'power' && (
        <>
          <div className="grid g4" style={{ margin: '12px 0' }}>
            <div className="kpi"><div className="k">收录歌手</div><div className="v">{allCounts.total} 位</div><div className="s">💼 旗下 {allCounts.player} · ⚔️ 对手 {allCounts.rival} · 🌍 本地 {allCounts.local}</div></div>
            <div className="kpi"><div className="k">综合分第一</div><div className="v" style={{ fontSize: 17 }}>{top ? top.name : '—'}</div><div className="s">{top ? `${top.statusIcon} ${top.statusLabel} · ${top.power} 分（人气 ${top.popularity} / 销量 ${top.sales}）` : '暂无数据'}</div></div>
            <div className="kpi"><div className="k">你的头牌</div><div className="v" style={{ fontSize: 17 }}>{mineTop ? mineTop.name : '—'}</div><div className="s">{mineTop ? `全乐坛第 ${ranking.findIndex((r) => r.id === mineTop.id && r.source === 'player') + 1} 名 · ${mineTop.power} 分` : '旗下暂无歌手'}</div></div>
            <div className="kpi"><div className="k">过气 / 回春</div><div className="v">{allCounts.fading} / {allCounts.comeback}</div><div className="s">过气或走下坡 {allCounts.fading} 位 · 老来俏回春 {allCounts.comeback} 位（全乐坛同一套衰老曲线）</div></div>
          </div>

          <div className="card" style={{ marginBottom: 12 }}>
            <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <div className="row" style={{ gap: 4 }}>
                {([['all', '全部'], ['player', '💼 旗下（含离队）'], ['rival', '⚔️ 对手公司'], ['local', '🌍 本地乐坛']] as [SingerFilter, string][]).map(([v, l]) => (
                  <button key={v} className={`btn tiny ${source === v ? '' : 'ghost'}`} onClick={() => setSource(v)}>{l}</button>
                ))}
              </div>
              {(source === 'local' || source === 'all') && (
                <select className="input small" style={{ width: 130 }} value={market} onChange={(e) => setMarket(e.target.value as SceneMarketId | 'all')}>
                  <option value="all">本地：全部市场</option>
                  <option value="us">美国</option><option value="uk">英国</option><option value="europe">欧洲大陆</option><option value="japan">日本</option>
                </select>
              )}
              <input className="input small" style={{ width: 200 }} placeholder="搜索歌手 / 厂牌…" value={q} onChange={(e) => setQ(e.target.value)} />
              <span className="tiny muted">共 {ranking.length} 位 · 默认显示前 50 名</span>
              {ranking.length > 50 && <button className="btn tiny ghost" onClick={() => setShowAll((v) => !v)}>{showAll ? '只看前 50' : '显示全部'}</button>}
            </div>
          </div>

          <div className="card">
            <div className="card-title">🏆 歌手综合排名 <span className="more">综合分 = 0.55 × 人气 + 0.45 × 销量 · 点任意一行看状态与历代作品</span></div>
            {visible.length === 0 ? <div className="empty">没有符合条件的歌手。</div> : (
              <div style={{ overflowX: 'auto' }}>
                <table className="plain">
                  <thead>
                    <tr><th>名次</th><th>歌手</th><th>阵营</th><th>状态</th><th>综合</th><th className="right">人气</th><th className="right">销量</th><th className="right">等效冠军周</th><th className="right">作品</th><th className="right">冠军</th><th className="right">本周</th></tr>
                  </thead>
                  <tbody>
                    {visible.map((r, i) => (
                      <tr key={`${r.source}_${r.id}`} style={{ cursor: 'pointer', background: r.source === 'player' ? 'rgba(181,68,44,.05)' : undefined }} onClick={() => setSel({ source: r.source, id: r.id })}>
                        <td className="mono b">#{i + 1}</td>
                        <td className="small"><b>{r.name}</b><div className="tiny muted">{r.genreLabel} · {r.debutYear} 出道 · {r.careerYears} 年</div></td>
                        <td><SourceChip r={r} /><div className="tiny muted" style={{ marginTop: 2 }}>{r.sourceLabel}</div></td>
                        <td><StatusChip r={r} /></td>
                        <td><ScoreBar value={r.power} color="var(--accent)" /></td>
                        <td className="right mono">{r.popularity}</td>
                        <td className="right mono">{r.sales}</td>
                        <td className="right mono">{r.eqWeeks >= 10 ? r.eqWeeks.toFixed(0) : r.eqWeeks.toFixed(1)}</td>
                        <td className="right mono">{r.worksCount}</td>
                        <td className="right mono">{r.no1 || '—'}</td>
                        <td className="right mono">{r.thisWeek || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="notice small" style={{ marginTop: 12 }}>
            📖 <b>怎么读这张榜：</b>人气分代表「现在有多红」——旗下 = 知名度 42% + 粉丝盘 30% + 话题度 28% + 本周榜分；对手 = 档位基础 × 衰老系数（vitality）+ 冠军积累 + 本周榜分；本地 = 热度 80% + 档位 20%。销量分代表「生涯累计有多能卖」——把生涯累计销量折成「冠军周等效周数」后按对数曲线折算 0–100。所以你会看到：<b>当红新人</b>人气高但销量分低；<b>过气老将</b>人气塌了但靠生涯销量仍留在前排；<b>老来俏回春</b>（🌱）会在人气分上重新抬头。状态列（🔥 当红顶流 / 当红 / 在役 / 走下坡 / 📉 过气 / 🌱 回春 / 🚪 已离队 / 🍂 已退隐）由全乐坛共用的同一套衰老与回春规则计算，不是另起一套。
          </div>
        </>
      )}

      {tab === 'calendar' && (
        <>
          <div className="grid g4" style={{ margin: '12px 0' }}>
            <div className="kpi"><div className="k">未来预警</div><div className="v">{calendar.length} 条</div><div className="s">🎵 单曲 {calSingles} · 💿 专辑 {calAlbums}（含旗下已定档作品）</div></div>
            <div className="kpi"><div className="k">最近一档大牌</div><div className="v" style={{ fontSize: 16 }}>{nextBig ? nextBig.artist : '—'}</div><div className="s">{nextBig ? `${nextBig.iso}（${nextBig.weeksAway <= 1 ? '本周/下周' : `${nextBig.weeksAway} 周后`}）· ${nextBig.kind === 'album' ? '专辑' : '单曲'}《${nextBig.title || '未公布'}》· ${nextBig.label}` : '暂无预告'}</div></div>
            <div className="kpi"><div className="k">当前日期</div><div className="v" style={{ fontSize: 17 }}>{s.date.year} 年 第 {s.date.week} 周</div><div className="s">日期表按「距离现在几周」排序，同周撞档会标 ⚠️</div></div>
            <div className="kpi"><div className="k">预警规则</div><div className="v" style={{ fontSize: 15 }}>提前 3–10 周</div><div className="s">仅 👑 巨无霸 / 🏢 大型厂牌且号召力 ≥ 35% 的歌手会排预告</div></div>
          </div>

          <div className="card">
            <div className="card-title">📅 大牌发片预警 · 日期表 <span className="more">按发行日期升序 · 标 ★ 的为一线 / 顶流大牌 · 浅红底为旗下已定档作品</span></div>
            <CalendarTable rows={calendar} absWeek={s.date.absWeek} />
          </div>

          <div className="notice small" style={{ marginTop: 12 }}>
            🗓️ <b>怎么用这张表：</b>对手巨无霸 / 大型厂牌会提前 3–10 周把新单曲、新专辑排进档期（同步出现在动态的 📅 发片预警 新闻里）。你可以提前错开撞档周，或者故意安排同周硬碰硬；表格里「期待度」越高、★ 越多，越可能是种子作。过气老将（号召力 &lt; 35%）不会再拿到大厂牌的排期资源，所以表里出现的大多是当红歌手；偶尔也会有 🌱 回春的老将冒出来。
          </div>
        </>
      )}

      {detail && sel && <DetailModal data={detail} onClose={() => setSel(null)} />}
    </div>
  );
}