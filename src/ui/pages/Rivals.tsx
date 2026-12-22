/* 竞争公司 & 旗下艺人页（r46）：随机数量/名单的梯队化对手公司（巨无霸 4–6 / 大型 8–12 / 中等地区 17–23 / 初创 27–33，约 65 家）的行业榜分份额、声望、阵容、在宣/近期作品、历史总榜与艺人档案 */
import React, { useMemo, useState } from 'react';
import { useStore } from '../../store';
import { GENRE_MAP } from '../../game/genres';
import type { AllTimeEntry, RivalRelease } from '../../game/types';
import {
  computeIndustryStandings, computeRivalLabelDetail, computeRivalArtistDetail, RIVAL_TIER_LABEL,
  RIVAL_COMPANY_TIER_ICON, RIVAL_COMPANY_TIER_LABEL, RIVAL_COMPANY_TIER_ORDER, RIVAL_COMPANY_TIER_SHORT,
  computeRivalLabelSummaries, rivalLabelTier, type RivalCompanyTier, type RivalLabelSummary,
} from '../../game/rivalsview';
import { rivalCompetitionInfo } from '../../game/rivals';
import { Avatar, CoverArt, Modal, Bar, fmtNum } from '../components';

function ReleaseStatus({ r }: { r: RivalRelease }) {
  if (r.ended) return <span className="muted">已结束</span>;
  if (r.lastPos === 1) return <b style={{ color: 'var(--warn-text)' }}>#1 👑</b>;
  if (r.lastPos) return <b className="mono">#{r.lastPos}</b>;
  return <span className="muted" title="未上榜">—</span>;
}

function ReleaseTable({ list, emptyText, onArtist }: { list: RivalRelease[]; emptyText: string; onArtist?: (id: string) => void }) {
  const s = useStore((st) => st.state)!;
  if (list.length === 0) return <div className="empty">{emptyText}</div>;
  return (
    <div style={{ overflowX: 'auto' }}>
      <table className="plain">
        <thead>
          <tr><th>作品</th><th>艺人</th><th>曲风</th><th>发行</th><th className="right">本周</th><th className="right">最高</th><th className="right">在榜</th><th className="right">冠军</th><th className="right">本周点数</th></tr>
        </thead>
        <tbody>
          {list.map((r) => {
            const artist = s.rivals.artists.find((a) => a.id === r.artistId);
            return (
              <tr key={r.id}>
                <td>
                  <div className="row" style={{ gap: 6, alignItems: 'center' }}>
                    <CoverArt cover={r.cover} title={r.title} artist={artist?.name} size={26} />
                    <div style={{ minWidth: 0 }}>
                      <b className="small">{r.title}</b>
                      <div className="tiny muted">{r.kind === 'single' ? '单曲' : '专辑'}{r.isHoliday ? ' · 🎄 节日经典' : ''}{r.phenom ? ' · 🌟 紫微星首作' : ''}{r.everNo1 ? ' · 👑 曾夺冠' : ''}{!r.isHoliday && (r.legs ?? 0) >= 0.3 ? ` · 📈 常卖盘（长尾 ${Math.round((r.legs ?? 0) * 100)}%）` : ''}{!r.ended && (r.tacticWeeksLeft ?? 0) > 0 ? ` · 🎯 ${r.tactic}（${r.tacticWeeksLeft} 周 · ×${(r.tacticMult ?? 1).toFixed(2)}）` : ''}</div>
                    </div>
                  </div>
                </td>
                <td className="small">{onArtist && artist ? <button className="btn tiny ghost" onClick={() => onArtist(artist.id)}>{artist.name}</button> : (artist?.name ?? '—')}</td>
                <td><span className="chip" style={{ fontSize: 10, padding: '0 5px' }}>{GENRE_MAP[r.genre]?.name ?? r.genre}</span></td>
                <td className="tiny muted">{r.releaseYear} 年</td>
                <td className="right"><ReleaseStatus r={r} /></td>
                <td className="right mono">{r.peak != null ? `#${r.peak}` : '—'}</td>
                <td className="right mono">{r.weeksOnChart || '—'}</td>
                <td className="right mono">{r.weeksAtNo1 || '—'}</td>
                <td className="right mono">{r.ended ? '—' : fmtNum(Math.round(r.points))}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function AllTimeList({ list }: { list: AllTimeEntry[] }) {
  if (list.length === 0) return <div className="tiny muted">尚无作品进入历史总榜（Hot 100 历史总单曲榜 · 1958 年起累计）。</div>;
  return (
    <div className="col" style={{ gap: 3 }}>
      {list.slice(0, 6).map((e, i) => (
        <div key={e.id} className="row between small" style={{ gap: 8, background: 'var(--card-2)', borderRadius: 8, padding: '4px 8px' }}>
          <span className="row" style={{ gap: 6, minWidth: 0 }}>
            <b className="mono" style={{ color: i === 0 ? 'var(--warn-text)' : 'var(--ink-2)' }}>#{i + 1}</b>
            <b style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>《{e.title}》</b>
            <span className="muted">— {e.artist}</span>
          </span>
          <span className="tiny muted mono" style={{ whiteSpace: 'nowrap' }}>
            历史总分 {fmtNum(Math.round(e.totalPoints))} · 在榜 {e.weeks} 周 · 最高 #{e.peak}{e.weeksAtNo1 ? ` · 冠军 ${e.weeksAtNo1} 周` : ''}
          </span>
        </div>
      ))}
    </div>
  );
}

function RivalArtistModal({ artistId, onClose }: { artistId: string; onClose: () => void }) {
  const s = useStore((st) => st.state)!;
  const d = useMemo(() => computeRivalArtistDetail(s, artistId), [s, artistId]);
  if (!d) return <Modal title="对手艺人档案" onClose={onClose}><div className="empty">找不到这位艺人（可能已随厂牌被并购或离开行业）。</div></Modal>;
  const { artist, label } = d;
  const tierLabel = RIVAL_TIER_LABEL[artist.tier] ?? '独立';
  const allRel = [...d.activeSingles, ...d.activeAlbums, ...d.endedReleases];
  const totalWeeks = allRel.reduce((t, r) => t + (r.weeksOnChart ?? 0), 0);
  const peakEver = Math.min(999, ...allRel.map((r) => r.peak ?? 999));
  return (
    <Modal title={<span className="row" style={{ gap: 8 }}><Avatar look={artist.look} size={32} /> <span>{artist.name}</span></span>}
      sub={`${label?.name ?? '已离开厂牌'} · ${GENRE_MAP[artist.genre]?.name} · ${tierLabel}艺人 · ${artist.debutYear} 年出道`} icon="" size="wide" onClose={onClose}>
      <div className="card flat" style={{ marginBottom: 12, borderLeft: `5px solid ${label?.color ?? 'var(--line-2)'}` }}>
        <div className="row wrap" style={{ gap: 12, alignItems: 'center' }}>
          <Avatar look={artist.look} size={76} />
          <div className="grow" style={{ minWidth: 200 }}>
            <div className="row wrap" style={{ gap: 6 }}>
              <span className="artist-name" style={{ fontSize: 20 }}>{artist.name}</span>
              <span className={`chip ${artist.tier === 3 ? 'gold' : artist.tier === 2 ? 'red' : artist.tier === 1 ? 'blue' : ''}`}>{tierLabel}艺人</span>
              {artist.prodigy && <span className="chip gold">🌟 紫微星</span>}
              <span className="chip">{GENRE_MAP[artist.genre]?.name}</span>
              {label && <span className="chip" style={{ borderColor: label.color, color: label.color }}>{label.short}</span>}
            </div>
            <div className="small muted" style={{ marginTop: 5 }}>
              {artist.debutYear} 年出道 · 已在行业 {Math.max(0, s.date.year - artist.debutYear)} 年 · Hot 100 冠军周数 <b>{artist.hits}</b>
            </div>
          </div>
        </div>
      </div>
      <div className="grid g4" style={{ gap: 8, marginBottom: 12 }}>
        <div className="kpi"><div className="k">本周在榜</div><div className="v" style={{ fontSize: 16 }}>{d.chartSingles.length + d.chartAlbums.length} 项</div><div className="s">单曲 {d.chartSingles.length} 首{d.bestSingle ? `（最高 #${d.bestSingle}）` : ''} · 专辑 {d.chartAlbums.length} 张{d.bestAlbum ? `（最高 #${d.bestAlbum}）` : ''}</div></div>
        <div className="kpi"><div className="k">活跃作品</div><div className="v">{d.activeSingles.length + d.activeAlbums.length} 项</div><div className="s">在宣单曲 {d.activeSingles.length} 首 · 专辑 {d.activeAlbums.length} 张</div></div>
        <div className="kpi"><div className="k">已知作品累计在榜</div><div className="v">{fmtNum(totalWeeks)} 周</div><div className="s">历史最佳名次 {peakEver < 999 ? `#${peakEver}` : '—'} · 冠军周数 {d.weeksAtNo1} 周</div></div>
        <div className="kpi"><div className="k">历史总榜在列</div><div className="v">{d.allTime.length} 首</div><div className="s">{d.allTime[0] ? `最高总分作品《${d.allTime[0].title}》` : '尚无入榜作品'}</div></div>
      </div>
      <div className="row wrap" style={{ gap: 6, marginBottom: 8 }}>
        {d.chartSingles.concat(d.chartAlbums).map((row) => (
          <span key={row.id} className={`chip ${row.pos === 1 ? 'gold' : ''}`}>{row.title} · {s.charts.lastSingles.some((x) => x.id === row.id) ? 'Hot 100' : 'Billboard 200'} #{row.pos}（{fmtNum(Math.round(row.points))} 分）</span>
        ))}
        {d.chartSingles.length + d.chartAlbums.length === 0 && <span className="tiny muted">本周没有作品上榜。</span>}
      </div>
      <div className="section-label">🎵 在宣单曲（{d.activeSingles.length}）</div>
      <ReleaseTable list={d.activeSingles} emptyText="目前没有在宣单曲：可能在筹备新作或处于休整期。" />
      <div className="section-label">💿 活跃专辑（{d.activeAlbums.length}）</div>
      <ReleaseTable list={d.activeAlbums} emptyText="目前没有活跃专辑。" />
      {d.endedReleases.length > 0 && <>
        <div className="section-label">🕰️ 近期已结束作品（最近 {d.endedReleases.length} 项）</div>
        <ReleaseTable list={d.endedReleases} emptyText="" />
      </>}
      <div className="section-label">🏛️ 历史总榜（Hot 100 历史总单曲榜）</div>
      <AllTimeList list={d.allTime} />
    </Modal>
  );
}

export function RivalsPage() {
  const s = useStore((st) => st.state)!;
  const [selected, setSelected] = useState<string>('');
  const [artistId, setArtistId] = useState<string | null>(null);
  const [workKind, setWorkKind] = useState<'single' | 'album'>('single');
  const [showEnded, setShowEnded] = useState(false);
  const [tierFilter, setTierFilter] = useState<'all' | RivalCompanyTier>('all');
  const [showAllStandings, setShowAllStandings] = useState(false);

  const standings = useMemo(() => computeIndustryStandings(s), [s]);
  const labelDetails = useMemo(() => {
    const list: RivalLabelSummary[] = computeRivalLabelSummaries(s, standings);
    return list.sort((a, b) => (a.standing?.weeklyRank ?? 99) - (b.standing?.weeklyRank ?? 99));
  }, [s, standings]);
  const activeId = (s.rivals?.labels ?? []).some((l) => l.id === selected) ? selected : (labelDetails[0]?.label.id ?? '');
  const detail = useMemo(() => (activeId ? computeRivalLabelDetail(s, activeId, standings) : null), [s, activeId, standings]);
  const player = standings.find((x) => x.isPlayer);
  const rivals = standings.filter((x) => !x.isPlayer);
  const rivalSinglesOnChart = rivals.reduce((t, x) => t + x.singlesOnChart, 0);
  const rivalAlbumsOnChart = rivals.reduce((t, x) => t + x.albumsOnChart, 0);
  const topLabel = standings[0];
  const tierStats = useMemo(() => {
    const map: Record<RivalCompanyTier, { count: number; share: number; points: number }> = {
      3: { count: 0, share: 0, points: 0 }, 2: { count: 0, share: 0, points: 0 }, 1: { count: 0, share: 0, points: 0 }, 0: { count: 0, share: 0, points: 0 },
    };
    for (const st of standings) {
      if (st.isPlayer || st.tier == null) continue;
      map[st.tier].count += 1; map[st.tier].share += st.share; map[st.tier].points += st.weeklyPoints;
    }
    return map;
  }, [standings]);
  const totalOpp = (s.rivals?.labels ?? []).length;
  const comp = useMemo(() => rivalCompetitionInfo(s), [s]);
  const filteredLabelDetails = tierFilter === 'all' ? labelDetails : labelDetails.filter((d) => rivalLabelTier(d.label) === tierFilter);
  const visibleStandings = showAllStandings || standings.length <= 20
    ? standings
    : (player && player.weeklyRank > 20 ? [...standings.slice(0, 20), player] : standings.slice(0, 20));

  const selectLabel = (id: string) => {
    setSelected(id); setShowEnded(false);
    setTimeout(() => document.getElementById('rival-label-detail')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  };

  const workList = detail
    ? (workKind === 'single'
      ? [...detail.activeSingles].sort((a, b) => (a.lastPos ?? 999) - (b.lastPos ?? 999) || b.points - a.points)
      : [...detail.activeAlbums].sort((a, b) => (a.lastPos ?? 999) - (b.lastPos ?? 999) || b.points - a.points))
    : [];
  const endedList = detail && showEnded ? (workKind === 'single' ? detail.endedSingles : detail.endedAlbums).slice(0, 12) : [];

  return (
    <div>
      <div className="page-head">
        <div>
          <h2>⚔️ 竞争公司</h2>
          <div className="sub">对手公司梯队：👑 巨无霸 {tierStats[3].count} 家 · 🏢 大型公司 {tierStats[2].count} 家 · 🏙️ 中等地区公司 {tierStats[1].count} 家 · 🌱 初创公司 {tierStats[0].count} 家（共 {totalOpp} 家）——本周行业榜分份额（Hot 100 + Billboard 200）、年度累计、声望、阵容、在宣作品与历史总榜；点击公司卡片查看专属档案，点击艺人查看个人档案</div>
        </div>
      </div>

      {/* 行业 KPI */}
      <div className="grid g4" style={{ marginBottom: 14 }}>
        <div className="kpi"><div className="k">仍在市场的对手公司</div><div className="v">{totalOpp} 家</div><div className="s">👑{tierStats[3].count} 巨无霸 · 🏢{tierStats[2].count} 大型 · 🏙️{tierStats[1].count} 中等地区 · 🌱{tierStats[0].count} 初创（每局随机数量与名单；被并购会退出竞争）</div></div>
        <div className="kpi"><div className="k">对手本周占榜</div><div className="v" style={{ fontSize: 17 }}>单曲 {rivalSinglesOnChart} / 100 · 专辑 {rivalAlbumsOnChart} / 200</div><div className="s">其余席位由你的厂牌与在榜作品占据</div></div>
        <div className="kpi"><div className="k">你的厂牌本周行业排名</div><div className="v">{player ? `#${player.weeklyRank} / ${standings.length}` : '—'}</div><div className="s">{player ? `本周榜分 ${fmtNum(Math.round(player.weeklyPoints))} · 份额 ${(player.share * 100).toFixed(1)}% · 年度 #${player.yearRank}` : '暂无榜单数据'}</div></div>
        <div className="kpi"><div className="k">本周行业榜分冠军</div><div className="v" style={{ fontSize: 16 }}>{topLabel ? topLabel.short : '—'}</div><div className="s">{topLabel ? `${fmtNum(Math.round(topLabel.weeklyPoints))} 分 · 份额 ${(topLabel.share * 100).toFixed(1)}%${topLabel.isPlayer ? ' · 正是你的厂牌！' : ''}` : '推进一周后生成榜单'}</div></div>
      </div>

      {/* 对手 AI 军备竞赛说明 */}
      <div className={`notice small`} style={{ marginBottom: 12, borderLeft: `4px solid ${comp.dominance > 0.05 ? 'var(--accent)' : 'var(--line-2)'}` }}>
        {totalOpp === 0
          ? <>👑 <b>行业格局：</b>你已并购全部对手公司——行业里只剩你的厂牌（军备压力已回落至 <b>{Math.round(comp.dominance * 100)}%</b>），没有对手再发片或反击。新一局游戏会重新随机生成 56–74 家梯队对手。</>
          : <>⚔️ <b>对手 AI 军备竞赛：</b>{totalOpp} 家公司按档位拥有不同阵容深度、发片份额（巨无霸 36% / 大型 28% / 中等地区 24% / 初创 12%）与打榜实力；你的厂牌行业统治力越高，对手越会加大投入（当前压力 <b>{Math.round(comp.dominance * 100)}%</b> → 对手整体竞争力 <b>+{comp.boostPct}%</b>，上限 +95%），并会按你本周最高榜分定标，由巨无霸（或对口大型公司）派出「王牌狙击作」抢榜（⚔️ 巨头狙击新闻）——你逼近或占据榜首时，几乎每周都会遇到同量级甚至更强的顶流新作正面硬碰硬，单曲/专辑 No.1 都必须靠真正的大热作品去拼，也无法靠一首歌长期垄断冠军。<b>对手也会耍手段、也会常卖（r62）</b>：对手作品有概率成为「📈 常卖盘」（legs 长尾衰减，在榜更久、尾部点数更高），并会在在榜期间启动「限时打折 / 豪华再版 / 多版本黑胶 / 混音联动 / 短视频挑战 / 电台公关 / 捆绑」等手段让点数短期放大并续命；当你逼近或占据榜首时，对手还会使盘外招——黑通稿抹黑、抢电台时段、对旗下竞品启动捆绑 / 流媒狙击（5 周冷却；公关维护可减轻抹黑伤害）。小公司也可能天降紫微星：初创/中等地区公司有低概率签下世代级天才新人，首作直接冲冠并带飞厂牌声望。想一人打遍天下？先问问这 {totalOpp} 家答不答应。</>}
      </div>

      {/* 行业份额榜 */}
      <div className="card" style={{ marginBottom: 14 }}>
        <div className="card-title">📊 本周行业榜分份额 <span className="more">Hot 100 + Billboard 200 点数合计 · 你的厂牌与对手同场比较 · {showAllStandings ? '显示全部' : '默认显示前 20 名'}</span></div>
        {visibleStandings.map((st) => (
          <div key={st.id} className="rival-share-row">
            <span className="mono b" style={{ width: 24 }}>#{st.weeklyRank}</span>
            <span style={{ width: 10, height: 10, borderRadius: 99, background: st.color, flex: 'none' }} />
            <span className="rival-share-name" style={{ width: 198, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              <b className="small">{st.short}</b>{st.isPlayer && <span className="chip red" style={{ fontSize: 10, padding: '0 4px', marginLeft: 4 }}>你的厂牌</span>}
              {!st.isPlayer && st.tier != null && <span className="chip" style={{ fontSize: 10, padding: '0 4px', marginLeft: 4 }}>{RIVAL_COMPANY_TIER_ICON[st.tier]} {RIVAL_COMPANY_TIER_SHORT[st.tier]}</span>}
            </span>
            <span className="grow"><Bar value={Math.min(100, st.share * 100)} color={st.isPlayer ? '#b5442c' : st.color} /></span>
            <span className="mono small" style={{ width: 124, textAlign: 'right', whiteSpace: 'nowrap' }}>{fmtNum(Math.round(st.weeklyPoints))} 分 · {(st.share * 100).toFixed(1)}%</span>
            <span className="tiny muted rival-share-detail" style={{ width: 168, textAlign: 'right', whiteSpace: 'nowrap' }}>
              单曲 {st.singlesOnChart} 首 · 专辑 {st.albumsOnChart} 张{st.bestSingle ? ` · 最高 #${st.bestSingle}` : ''}
            </span>
          </div>
        ))}
        {standings.length > 20 && (
          <div className="row" style={{ justifyContent: 'center', marginTop: 8 }}>
            <button className="btn small ghost" onClick={() => setShowAllStandings((v) => !v)}>{showAllStandings ? '收起，仅显示前 20 名（含你的厂牌）' : `展开全部 ${standings.length} 家公司排行（含你的厂牌）`}</button>
          </div>
        )}
      </div>

      {/* 公司卡片 */}
      <div className="card-title" style={{ fontSize: 16, margin: '4px 2px 8px' }}>🏢 对手公司一览 <span className="tiny muted" style={{ fontWeight: 400 }}>🏆 行业结构：👑 巨无霸 {tierStats[3].count} 家 · 🏢 大型公司 {tierStats[2].count} 家 · 🏙️ 中等地区公司 {tierStats[1].count} 家 · 🌱 初创公司 {tierStats[0].count} 家（共 {totalOpp} 家） · 按本周榜分排序 · 点击卡片查看专属档案</span></div>
      <div className="row wrap" style={{ gap: 6, marginBottom: 10 }}>
        <button className={`opt-btn ${tierFilter === 'all' ? 'sel' : ''}`} onClick={() => setTierFilter('all')}>全部（{totalOpp}）</button>
        {RIVAL_COMPANY_TIER_ORDER.map((t) => (
          <button key={t} className={`opt-btn ${tierFilter === t ? 'sel' : ''}`} onClick={() => setTierFilter(t)} title={`${RIVAL_COMPANY_TIER_LABEL[t]}：本周 ${tierStats[t].count} 家 · 合计份额 ${(tierStats[t].share * 100).toFixed(1)}%`}>
            {RIVAL_COMPANY_TIER_ICON[t]} {RIVAL_COMPANY_TIER_SHORT[t]}（{tierStats[t].count}）<span className="muted"> · 份额 {(tierStats[t].share * 100).toFixed(1)}%</span>
          </button>
        ))}
      </div>
      {filteredLabelDetails.length === 0 && <div className="card empty">当前筛选下没有仍在市场的对手公司（可能都已被并购）。</div>}
      <div className="grid g2" style={{ marginBottom: 14 }}>
        {filteredLabelDetails.map((d) => {
          const l = d.label; const st = d.standing;
          const tier = rivalLabelTier(l);
          const topSingles = [...d.activeSingles].sort((a, b) => (a.lastPos ?? 999) - (b.lastPos ?? 999) || b.points - a.points).slice(0, 2);
          const topAlbums = [...d.activeAlbums].sort((a, b) => (a.lastPos ?? 999) - (b.lastPos ?? 999) || b.points - a.points).slice(0, 1);
          const topArtists = d.roster.slice(0, 4);
          return (
            <div key={l.id} className={`card rival-label-card ${activeId === l.id ? 'sel' : ''}`} style={{ borderLeft: `5px solid ${l.color}`, marginBottom: 0 }} onClick={() => selectLabel(l.id)}>
              <div className="row between wrap" style={{ gap: 8 }}>
                <div>
                  <div className="row wrap" style={{ gap: 6, alignItems: 'center' }}>
                    <span style={{ width: 12, height: 12, borderRadius: 99, background: l.color, display: 'inline-block' }} />
                    <b className="artist-name" style={{ fontSize: 17 }}>{l.name}</b>
                    <span className="chip" style={{ fontSize: 10, padding: '0 5px' }}>{RIVAL_COMPANY_TIER_ICON[tier]} {RIVAL_COMPANY_TIER_SHORT[tier]}</span>
                    <span className="chip" style={{ fontSize: 10, padding: '0 5px' }}>{l.short}</span>
                    {l.region && <span className="chip" style={{ fontSize: 10, padding: '0 5px' }}>📍 {l.region}</span>}
                    {l.albumsWon > 0 && <span className="chip gold" style={{ fontSize: 10, padding: '0 5px' }}>🏆 年度专辑 ×{l.albumsWon}</span>}
                  </div>
                  <div className="tiny muted" style={{ marginTop: 3, lineHeight: 1.55 }}>{l.bio}</div>
                </div>
                <div className="right">
                  <div className="tiny muted">厂牌声望</div>
                  <div className="row" style={{ gap: 6, alignItems: 'center' }}>
                    <span className="mono b" style={{ fontSize: 18 }}>{Math.round(l.prestige)}</span>
                    <span style={{ width: 66 }}><Bar value={l.prestige} color={l.color} thin /></span>
                  </div>
                </div>
              </div>
              <div className="row wrap" style={{ gap: 5, marginTop: 8 }}>
                {st && <>
                  <span className="chip red">本周行业 #{st.weeklyRank} · {(st.share * 100).toFixed(1)}%</span>
                  <span className="chip">年度 #{st.yearRank}</span>
                  <span className="chip">Hot 100 在榜 {st.singlesOnChart} 首{st.bestSingle ? `（最高 #${st.bestSingle}）` : ''}</span>
                  <span className="chip">Billboard 200 在榜 {st.albumsOnChart} 张{st.bestAlbum ? `（最高 #${st.bestAlbum}）` : ''}</span>
                </>}
                <span className="chip blue">旗下艺人 {d.roster.length} 组 · 活跃作品 {d.activeSingles.length + d.activeAlbums.length} 项</span>
                {d.topGenres.map((g) => <span key={g.genre} className="chip" style={{ fontSize: 10, padding: '0 5px' }}>{GENRE_MAP[g.genre]?.name}系</span>)}
              </div>
              <div className="section-label" style={{ marginTop: 8 }}>旗下主要艺人</div>
              <div className="row wrap" style={{ gap: 5 }}>
                {topArtists.map((a) => {
                  const wk = d.artistWeek[a.id];
                  return (
                    <span key={a.id} className="chip" title={`${a.name} · ${GENRE_MAP[a.genre]?.name} · ${RIVAL_TIER_LABEL[a.tier]} · ${a.debutYear} 年出道 · Hot 100 冠军周数 ${a.hits}`}>
                      <Avatar look={a.look} size={16} /> {a.name}
                      <span className="muted"> · {RIVAL_TIER_LABEL[a.tier]}·{GENRE_MAP[a.genre]?.name}{a.prodigy ? '·🌟紫微星' : ''}</span>
                      {wk && <b style={{ color: 'var(--good)' }}> · 本周 #{wk.pos}</b>}
                    </span>
                  );
                })}
                {d.roster.length === 0 && <span className="tiny muted">暂无签约艺人</span>}
              </div>
              <div className="tiny muted" style={{ marginTop: 6, lineHeight: 1.5 }}>
                🎵 近期在宣：{topSingles.length ? topSingles.map((r) => `《${r.title}》${r.lastPos ? ` #${r.lastPos}` : ' —'}`).join('、') : '暂无单曲'} {topAlbums.length ? `｜💿《${topAlbums[0].title}》${topAlbums[0].lastPos ? ` #${topAlbums[0].lastPos}` : ' —'}` : ''}
              </div>
              <div className="row between" style={{ marginTop: 8 }}>
                <span className="tiny muted">点击卡片查看完整阵容、全部在宣作品与历史总榜</span>
                <button className="btn tiny teal" onClick={(e) => { e.stopPropagation(); selectLabel(l.id); }}>查看厂牌档案 →</button>
              </div>
            </div>
          );
        })}
      </div>

      {/* 选中厂牌专属档案 */}
      {detail && (
        <div id="rival-label-detail" style={{ scrollMarginTop: 80 }}>
          <div className="card" style={{ marginBottom: 14, borderLeft: `5px solid ${detail.label.color}` }}>
            <div className="row between wrap" style={{ gap: 10 }}>
              <div>
                <div className="row wrap" style={{ gap: 6, alignItems: 'center' }}>
                  <span style={{ width: 14, height: 14, borderRadius: 99, background: detail.label.color, display: 'inline-block' }} />
                  <span className="artist-name" style={{ fontSize: 21 }}>{detail.label.name}</span>
                  {(() => { const t = rivalLabelTier(detail.label); return <span className="chip gold">{RIVAL_COMPANY_TIER_ICON[t]} {RIVAL_COMPANY_TIER_LABEL[t]}</span>; })()}
                  <span className="chip">{detail.label.short}</span>
                  {detail.label.region && <span className="chip">📍 {detail.label.region}</span>}
                  {detail.topGenres.map((g) => <span key={g.genre} className="chip blue" style={{ fontSize: 10 }}>{GENRE_MAP[g.genre]?.name}系主力</span>)}
                </div>
                <div className="small muted" style={{ marginTop: 4, lineHeight: 1.6 }}>{detail.label.bio}</div>
              </div>
              <div className="row wrap" style={{ gap: 6 }}>
                {detail.standing && <>
                  <span className="chip red">本周行业 #{detail.standing.weeklyRank} / {standings.length}</span>
                  <span className="chip">本周榜分 {fmtNum(Math.round(detail.standing.weeklyPoints))} · 份额 {(detail.standing.share * 100).toFixed(1)}%</span>
                  <span className="chip">年度累计 #{detail.standing.yearRank} · {fmtNum(Math.round(detail.standing.yearPoints))} 分</span>
                </>}
                <span className="chip">声望 {Math.round(detail.label.prestige)}</span>
                {detail.label.albumsWon > 0 && <span className="chip gold">🏆 年度专辑奖 ×{detail.label.albumsWon}</span>}
              </div>
            </div>
          </div>

          <div className="grid g4" style={{ gap: 10, marginBottom: 14 }}>
            <div className="kpi"><div className="k">本周 Hot 100 在榜</div><div className="v">{detail.chartSingles.length} 首</div><div className="s">{detail.standing?.bestSingle ? `最高 #${detail.standing.bestSingle}` : '本周无单曲上榜'}</div></div>
            <div className="kpi"><div className="k">本周 Billboard 200 在榜</div><div className="v">{detail.chartAlbums.length} 张</div><div className="s">{detail.standing?.bestAlbum ? `最高 #${detail.standing.bestAlbum}` : '本周无专辑上榜'}</div></div>
            <div className="kpi"><div className="k">旗下艺人 / 活跃作品</div><div className="v">{detail.roster.length} 组 · {detail.activeSingles.length + detail.activeAlbums.length} 项</div><div className="s">在宣单曲 {detail.activeSingles.length} 首 · 活跃专辑 {detail.activeAlbums.length} 张</div></div>
            <div className="kpi"><div className="k">历史总榜在列单曲</div><div className="v">{detail.allTime.length} 首</div><div className="s">{detail.allTime[0] ? `代表作《${detail.allTime[0].title}》${detail.allTime[0].weeksAtNo1 ? ` · 冠军 ${detail.allTime[0].weeksAtNo1} 周` : ''}` : '尚无作品进入历史总榜'}</div></div>
          </div>

          <div className="card" style={{ marginBottom: 14 }}>
            <div className="card-title">👥 旗下艺人（{detail.roster.length} 组） <span className="more">按本周在榜表现 → 艺人等级 → 冠军周数排序 · 点击查看个人档案</span></div>
            {detail.roster.length === 0 ? <div className="empty">该厂牌目前没有签约艺人。</div> : (
              <div className="grid g3" style={{ gap: 8 }}>
                {detail.roster.map((a) => {
                  const wk = detail.artistWeek[a.id];
                  const activeN = detail.artistActiveCount[a.id] ?? 0;
                  return (
                    <button key={a.id} className="pick-card" style={{ textAlign: 'left', padding: '8px 10px' }} onClick={() => setArtistId(a.id)}>
                      <div className="row" style={{ gap: 8, alignItems: 'center' }}>
                        <Avatar look={a.look} size={40} />
                        <div className="grow" style={{ minWidth: 0 }}>
                          <div className="row wrap" style={{ gap: 4, alignItems: 'center' }}>
                            <b className="small" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 118 }}>{a.name}</b>
                            <span className={`chip ${a.tier === 3 ? 'gold' : a.tier === 2 ? 'red' : a.tier === 1 ? 'blue' : ''}`} style={{ fontSize: 10, padding: '0 5px' }}>{RIVAL_TIER_LABEL[a.tier]}</span>
                            {a.prodigy && <span className="chip gold" style={{ fontSize: 10, padding: '0 5px' }}>🌟 紫微星</span>}
                          </div>
                          <div className="tiny muted">{GENRE_MAP[a.genre]?.name} · {a.debutYear} 年出道 · 冠军周 {a.hits}</div>
                        </div>
                      </div>
                      <div className="row wrap" style={{ gap: 4, marginTop: 5 }}>
                        {wk ? <span className="chip green" style={{ fontSize: 10, padding: '0 5px' }}>本周{wk.kind === 'single' ? '单曲' : '专辑'} #{wk.pos}</span> : <span className="chip" style={{ fontSize: 10, padding: '0 5px' }}>本周未上榜</span>}
                        <span className="chip" style={{ fontSize: 10, padding: '0 5px' }}>活跃作品 {activeN} 项</span>
                        {detail.artistPoints[a.id] ? <span className="chip" style={{ fontSize: 10, padding: '0 5px' }}>{fmtNum(Math.round(detail.artistPoints[a.id]))} 分/周</span> : null}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="card" style={{ marginBottom: 14 }}>
            <div className="row between wrap" style={{ gap: 8, marginBottom: 8 }}>
              <div className="card-title" style={{ margin: 0, fontSize: 15 }}>🎼 在宣与近期作品 <span className="tiny muted" style={{ fontWeight: 400 }}>点击艺人名可查看个人档案</span></div>
              <div className="row wrap" style={{ gap: 6, alignItems: 'center' }}>
                <div className="seg">
                  <button className={workKind === 'single' ? 'on' : ''} onClick={() => setWorkKind('single')}>🎵 单曲（{detail.activeSingles.length} 在宣 / {detail.endedSingles.length} 已结束）</button>
                  <button className={workKind === 'album' ? 'on' : ''} onClick={() => setWorkKind('album')}>💿 专辑（{detail.activeAlbums.length} 活跃 / {detail.endedAlbums.length} 已结束）</button>
                </div>
                <label className="row small" style={{ gap: 4, cursor: 'pointer' }}>
                  <input type="checkbox" checked={showEnded} onChange={(e) => setShowEnded(e.target.checked)} /> 同时显示近期已结束作品
                </label>
              </div>
            </div>
            <ReleaseTable list={workList} emptyText={`该厂牌目前没有在宣${workKind === 'single' ? '单曲' : '专辑'}（可能正在筹备新作）。`} onArtist={(id) => setArtistId(id)} />
            {showEnded && endedList.length > 0 && (
              <>
                <div className="section-label">🕰️ 近期已结束的{workKind === 'single' ? '单曲' : '专辑'}（最近 {endedList.length} 项）</div>
                <ReleaseTable list={endedList} emptyText="" onArtist={(id) => setArtistId(id)} />
              </>
            )}
          </div>

          <div className="card">
            <div className="card-title">🏛️ 历史总榜 · {detail.label.short} <span className="more">Hot 100 历史总单曲榜（作品跨年代累计点数，永久留存）</span></div>
            <AllTimeList list={detail.allTime} />
          </div>
        </div>
      )}

      {artistId && <RivalArtistModal artistId={artistId} onClose={() => setArtistId(null)} />}
    </div>
  );
}
