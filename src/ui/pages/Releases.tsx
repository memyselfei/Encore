/* 发行与打单页：曲库列表、筛选、在宣作品入口、精选集/合辑入口 */
import React, { useMemo, useState } from 'react';
import { useStore } from '../../store';
import { GENRE_MAP } from '../../game/genres';
import { eraForYear } from '../../game/eras';
import { greatestHitsEligibleArtists } from '../../game/releases';
import { Avatar, CoverArt, fmtMoney, fmtNum, fmtFans } from '../components';

export function ReleasesPage() {
  const { state, openModal, setPage, openWork } = useStore();
  const [filter, setFilter] = useState<'active' | 'all' | 'single' | 'album' | 'catalog'>('active');
  const [q, setQ] = useState('');
  const [artistFilter, setArtistFilter] = useState('');
  if (!state) return null;
  const s = state;
  const era = eraForYear(s.date.year);
  const all = useMemo(() => [...s.releases].sort((a, b) => (b.releaseAbsWeek - a.releaseAbsWeek) || (b.launched ? 1 : 0) - (a.launched ? 1 : 0)), [s]);
  const list = all.filter((r) => {
    if (artistFilter && r.artistId !== artistFilter) return false;
    if (q && !r.title.toLowerCase().includes(q.toLowerCase())) return false;
    if (filter === 'active') return !r.soldCatalog && (r.releaseAbsWeek > s.date.absWeek || (!r.recurrent && r.weeksSinceRelease <= 78));
    if (filter === 'single') return r.kind === 'single';
    if (filter === 'album') return r.kind === 'album';
    if (filter === 'catalog') return !!r.recurrent || r.weeksSinceRelease > 78 || !!r.soldCatalog;
    return true;
  });
  const pendingEditions = all.filter((r) => !r.launched && ((r.scheduledLaunchAbsWeek != null && r.scheduledLaunchAbsWeek >= s.date.absWeek) || r.releaseAbsWeek > s.date.absWeek));
  const totalRev = all.reduce((t, r) => t + r.totalRevenue, 0);
  const top = [...all].sort((a, b) => b.totalRevenue - a.totalRevenue).slice(0, 5);
  const myArtists = greatestHitsEligibleArtists(s);

  return (
    <div>
      <div className="page-head">
        <div>
          <h2>💿 发行与打单</h2>
          <div className="sub">旗下全部单曲与专辑的曲库档案：进入作品档案操控商业发售、宣传投放、特别企划、营销活动、走势与财务</div>
        </div>
        <div className="grow" />
        <button className="btn" onClick={() => openModal({ type: 'compilation', kind: 'greatest', artistId: myArtists[0]?.id })}>📀 精选集 / 合辑</button>
        <button className="btn primary" onClick={() => setPage('studio')}>🎛️ 去制作企划筹备新发行 →</button>
      </div>

      {pendingEditions.length > 0 && (
        <div className="card" style={{ marginBottom: 14, borderColor: 'rgba(192,138,46,.5)' }}>
          <div className="card-title">📅 已定档、即将发行 <span className="more">提前攒货中 · 推进周后自动上架</span></div>
          <div className="grid g3" style={{ gap: 10 }}>
            {pendingEditions.map((r) => {
              const launchW = r.scheduledLaunchAbsWeek != null && r.prepWeeks ? r.scheduledLaunchAbsWeek : r.releaseAbsWeek;
              const weeksLeft = Math.max(1, launchW - s.date.absWeek);
              const pr = r.pressing;
              return (
                <button key={r.id} className="pick-card" onClick={() => openWork(r.id)}>
                  <div className="row" style={{ gap: 8 }}><CoverArt cover={r.cover} title={r.title} size={40} /><div><div className="pick-title">{r.title}</div><div className="tiny muted">{(s.artists.find((a) => a.id === r.artistId) ?? s.alumni.find((a) => a.id === r.artistId))?.name} · {r.kind === 'single' ? '单曲' : r.editionType ? r.editionLabel : r.compilation ? '合辑' : r.category === 'live' ? '现场专辑' : r.category === 'remix' ? '混音专辑' : '专辑'} · 第 {weeksLeft} 周后发行{r.prepWeeks ? ` · 提前攒货 ${r.prepWeeks} 周` : ''}</div>{pr && (pr.pendingQty > 0 || pr.initialStock > 0) && <div className="tiny" style={{ color: 'var(--gold)', marginTop: 2 }}>🏭 首批 {fmtNum(pr.initialStock)} 张：已入库 {fmtNum(pr.stock)} 张{pr.pendingQty > 0 ? ` · 排产中 ${fmtNum(pr.pendingQty)} 张` : ' · 已备齐'}</div>}</div></div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid g4" style={{ marginBottom: 14 }}>
        <div className="kpi"><div className="k">曲库作品</div><div className="v">{all.length} 张/首</div><div className="s">单曲 {all.filter((r) => r.kind === 'single').length} · 专辑 {all.filter((r) => r.kind === 'album').length}</div></div>
        <div className="kpi"><div className="k">累计唱片收入</div><div className="v">{fmtMoney(totalRev)}</div><div className="s">含海外销量与流媒体</div></div>
        <div className="kpi"><div className="k">在宣作品</div><div className="v">{all.filter((r) => r.launched && !r.recurrent && r.weeksSinceRelease <= 26).length}</div><div className="s">近半年发行且仍在榜/热度期</div></div>
        <div className="kpi"><div className="k">最赚钱作品</div><div className="v" style={{ fontSize: 13 }}>{top[0]?.title ?? '—'}</div><div className="s">{top[0] ? `${fmtMoney(top[0].totalRevenue)}` : '尚无发行'}</div></div>
      </div>

      <div className="card" style={{ padding: '12px 14px' }}>
        <div className="row wrap between" style={{ marginBottom: 10 }}>
          <div className="row wrap">
            {([['active', '🔥 在宣作品'], ['all', '全部'], ['single', '单曲'], ['album', '专辑'], ['catalog', '🗄️ 长尾曲库']] as const).map(([id, label]) => (
              <button key={id} className={`opt-btn ${filter === id ? 'sel' : ''}`} onClick={() => setFilter(id as any)}>{label}</button>
            ))}
            <select className="input small" style={{ padding: '4px 8px' }} value={artistFilter} onChange={(e) => setArtistFilter(e.target.value)}>
              <option value="">全部艺人</option>
              {[...s.artists, ...s.alumni].map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
          <input className="input small" style={{ width: 200 }} placeholder="搜索作品标题…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        {list.length === 0 ? <div className="empty">{all.length === 0 ? '还没有发行任何作品。去「制作企划」完成一首歌并筹备发行吧！' : '该筛选条件下没有作品。'}</div> : (
          <table className="chart-table">
            <thead>
              <tr><th>作品 / 艺人</th><th>类型</th><th>发行</th><th className="right">{era.singleChartName} / {era.albumChartName}</th><th className="right">最高</th><th className="right">在榜</th><th className="right" title="流媒体年代（单曲 2013+ / 专辑 2014+）为等效销量（含流媒体折算）；此前为纯销量">累计销量（等效）</th><th className="right">累计收入</th><th>状态</th><th></th></tr>
            </thead>
            <tbody>
              {list.slice(0, 80).map((r) => {
                const a = s.artists.find((x) => x.id === r.artistId) ?? s.alumni.find((x) => x.id === r.artistId);
                const isSingle = r.kind === 'single';
                const projOfRel = s.projects.find((x) => x.id === r.projectId);
                const pos = isSingle ? r.lastSinglePos : r.lastAlbumPos;
                const peak = isSingle ? r.peakSingle : r.peakAlbum;
                const pending = !r.launched;
                // r57：特别版本的累计销量 / 榜单 / 认证并入原版；列表这里显示该版本自身每周明细汇总
                const shownUnits = r.editionType ? (r.history ?? []).reduce((t, h) => t + (h.equivalentUnits ?? h.units ?? 0), 0) : r.totalUnits;
                const eqEraRow = isSingle ? (r.releaseYear ?? 0) >= 2013 : (r.releaseYear ?? 0) >= 2014;
                const pureRow = r.totalPureUnits ?? r.totalUnits;
                return (
                  <tr key={r.id} className={`clickable ${pos === 1 ? 'top1' : ''}`} onClick={() => openWork(r.id)}>
                    <td><div className="track-cell"><CoverArt cover={r.cover} title={r.title} artist={a?.name} size={44} /><div><div className="tt">{r.title}</div><div className="ta">{a?.name} · {GENRE_MAP[r.genre]?.name}</div></div></div></td>
                    <td><span className={`chip ${isSingle ? 'red' : 'blue'}`}>{isSingle ? '单曲' : r.editionType ? r.editionLabel : r.compilation ? (r.compilation.kind === 'greatest' ? '精选集' : '厂牌合集') : r.category === 'dvd' ? (r.dvdInfo ? '巡演现场 DVD' : '影像作品') : r.category === 'remix' ? '混音专辑' : (r.certMult && r.certMult > 1 ? `${r.certMult}CD 专辑` : (projOfRel?.type === 'ep' && !projOfRel.variant ? 'EP' : '专辑'))}</span></td>
                    <td className="small">{pending ? <span className="chip gold">第 {Math.max(1, (r.scheduledLaunchAbsWeek != null && r.prepWeeks ? r.scheduledLaunchAbsWeek : r.releaseAbsWeek) - s.date.absWeek)} 周后发行{r.prepWeeks ? ' · 备货中' : ''}</span> : `${r.releaseYear} 年`}</td>
                    <td className="right mono b">{pending ? '—' : pos ? `#${pos}` : '—'}</td>
                    <td className="right mono small">{peak ? `#${peak}` : '—'}</td>
                    <td className="right mono small">{r.weeksOnChart || '—'}</td>
                    <td className="right mono" title={eqEraRow ? `等效销量 ${fmtNum(shownUnits)}（纯销量 ${fmtNum(pureRow)}，含流媒体折算）` : undefined}>{fmtNum(shownUnits)}{r.editionType && <span className="tiny muted">（并入原版）</span>}{eqEraRow && !r.editionType && <div className="tiny muted">纯销 {fmtNum(pureRow)}</div>}</td>
                    <td className="right mono">{fmtMoney(r.totalRevenue)}</td>
                    <td className="small">{r.soldCatalog ? <span className="chip dark">曲库已售</span> : r.editionType ? <span className="chip gold" title="豪华版 / 现场版 / 周年纪念版的销量、流媒体、榜单与认证已并入原版">并入原版</span> : r.recurrent ? <span className="chip">Recurrent</span> : !r.launched ? <span className="chip gold">已定档</span> : r.weeksAtNo1 > 0 ? <span className="chip gold">👑 冠军 ×{r.weeksAtNo1} 周</span> : r.onSale === false && isSingle ? <span className="chip">未在售</span> : <span className="chip green">在宣</span>}
                      {!isSingle && !r.editionType && !r.compilation && r.category !== 'dvd' && r.launched && (() => {
                        const lh = r.history?.[r.history.length - 1];
                        const p = lh?.promoLiftPct ?? 0, f = lh?.funnelLiftPct ?? 0, ph = lh?.preHypeLiftPct ?? 0;
                        const tot = p + f + ph;
                        if (tot <= 0.05) return null;
                        return <div className="tiny muted" style={{ marginTop: 2 }} title={`同企划单曲引流 +${p}% · 先行蓄水 +${f}% · 先行预热 +${ph}%`}>🎵 打单联动 +{tot.toFixed(1)}%</div>;
                      })()}
                    </td>
                    <td><button className="btn tiny" onClick={(e) => { e.stopPropagation(); openModal({ type: 'releaseDetail', releaseId: r.id }); }}>📂 发行档案</button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <div className="grid g2" style={{ marginTop: 14 }}>
        <div className="card">
          <div className="card-title">🔥 最赚钱作品 Top 5</div>
          {top.length === 0 && <div className="empty">暂无数据。</div>}
          {top.map((r, i) => (
            <div key={r.id} className="list-row" style={{ cursor: 'pointer' }} onClick={() => openWork(r.id)}>
              <span className="rank-num" style={{ fontSize: 16, width: 24 }}>{i + 1}</span>
              <CoverArt cover={r.cover} title={r.title} size={34} />
              <div className="grow"><b className="small">{r.title}</b><div className="tiny muted">{(s.artists.find((a) => a.id === r.artistId) ?? s.alumni.find((a) => a.id === r.artistId))?.name ?? '—'} · {r.kind === 'single' ? '单曲' : '专辑'}</div></div>
              <div className="right"><div className="mono b small">{fmtMoney(r.totalRevenue)}</div><div className="tiny muted">累计销量 {fmtNum(r.totalUnits)}</div></div>
            </div>
          ))}
        </div>
        <div className="card">
          <div className="card-title">🎯 在宣作品速览 <span className="more">点击卡片进入档案操盘</span></div>
          <div className="grid g2" style={{ gap: 8 }}>
            {all.filter((r) => r.launched && !r.recurrent && r.weeksSinceRelease <= 40).slice(0, 6).map((r) => {
              const a = s.artists.find((x) => x.id === r.artistId) ?? s.alumni.find((x) => x.id === r.artistId);
              const pos = r.kind === 'single' ? r.lastSinglePos : r.lastAlbumPos;
              return (
                <button key={r.id} className="pick-card" onClick={() => openWork(r.id)}>
                  <div className="row" style={{ gap: 8 }}>
                    <CoverArt cover={r.cover} title={r.title} artist={a?.name} size={42} />
                    <div style={{ minWidth: 0 }}>
                      <div className="pick-title" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.title}</div>
                      <div className="tiny muted">{a?.name} · {pos ? `当前 #${pos}` : '未上榜'} · 热度 {Math.round(r.heat)} · 电台 {(r.radioMomentum * 100).toFixed(0)}%{r.kind === 'album' && (() => { const lh = r.history?.[r.history.length - 1]; const t = (lh?.promoLiftPct ?? 0) + (lh?.funnelLiftPct ?? 0) + (lh?.preHypeLiftPct ?? 0); return t > 0.05 ? ` · 打单联动 +${t.toFixed(1)}%` : ''; })()}</div>
                    </div>
                  </div>
                </button>
              );
            })}
            {all.filter((r) => r.launched && !r.recurrent && r.weeksSinceRelease <= 40).length === 0 && <div className="empty" style={{ gridColumn: '1/-1' }}>目前没有在宣作品。</div>}
          </div>
          <div className="tiny muted" style={{ marginTop: 8 }}>粉丝总量：{fmtFans(s.artists.reduce((t, a) => t + a.fans, 0))} · 进入作品档案后可随时上架/暂停商业单曲、投放特别企划与营销三档活动。</div>
        </div>
      </div>
    </div>
  );
}
