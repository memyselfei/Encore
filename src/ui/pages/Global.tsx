/* 全球市场页：各海外地区大盘、曲风风向表、旗下艺人欢迎度与粉丝矩阵、当地合作 / 分公司、日本卖气 */
import React, { useState } from 'react';
import { useStore, reportResult } from '../../store';
import { GENRE_MAP } from '../../game/genres';
import {
  REGIONS, PARTNER_DEF, BRANCH_DEF, regionPartnerCost, regionBranchCost, regionBranchWeeklyCost, regionScale, regionTaste,
  regionFansOf, regionPopOf, topTastes, regionMarketingCost,
} from '../../game/global';
import { openRegionPartnerAction, openRegionBranchAction, closeRegionOpAction } from '../../game/actions';
import { REGION_MARKETING_LEVELS } from '../../game/global';
import { japanBaiqiOf, baiqiLabel, latestRegionChart, regionChartDefs } from '../../game/regioncharts';
import { Bar, fmtMoney, fmtNum, fmtFans, StatusBadge } from '../components';
import { RegionPalatePanel } from '../RegionPalate';
import { MarketWindPanel } from '../MarketWind';
import { MarketRulesPanel, MarketPlaysPanel } from '../MarketPlaybook';

export function GlobalPage() {
  const { state, perform, openModal } = useStore();
  const [matrixRegion, setMatrixRegion] = useState<string>('all');
  const [tasteRegion, setTasteRegion] = useState<string>('us');
  const [tab, setTab] = useState<'overview' | 'rules' | 'plays'>('overview');
  if (!state) return null;
  const s = state;
  const year = s.date.year;

  // 最近一周各地区销量（取活跃作品上周 metrics.regions）
  const regionTotals: Record<string, { units: number; revenue: number }> = {};
  for (const r of s.releases) {
    if (!r.launched || r.soldCatalog) continue;
    const age = s.date.absWeek - r.releaseAbsWeek;
    const active = age <= 2 || (r.metrics.regions && r.metrics.regions.length > 0 && (r.heat > 3 || age <= 6));
    if (!active || !r.metrics.regions) continue;
    for (const rg of r.metrics.regions) {
      regionTotals[rg.id] ??= { units: 0, revenue: 0 };
      regionTotals[rg.id].units += rg.units; regionTotals[rg.id].revenue += rg.revenue;
    }
  }
  const doOp = (fn: (d: any) => any) => reportResult(perform(fn));
  const openPalate = (rid: string) => { setTasteRegion(rid); setTimeout(() => document.getElementById('region-palate')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 40); };
  const shownRegions = matrixRegion === 'all' ? REGIONS : REGIONS.filter((r) => r.id === matrixRegion);

  return (
    <div>
      <div className="page-head">
        <div>
          <h2>🌍 全球市场</h2>
          <div className="sub">七大市场规则图鉴、听众口味、当地合作/分公司、英国 / 欧洲 / 日本 O 榜与全球巡演榜（韩/拉美/澳新只保留销量与知名度），以及 44 种真实商战打法与「档期正面对撞」；多市场榜单见「榜单中心 → 🌐 多市场榜单」</div>
        </div>
        <div className="grow" />
        <div className="seg">
          <button className={tab === 'overview' ? 'on' : ''} onClick={() => setTab('overview')}>🌍 市场总览</button>
          <button className={tab === 'rules' ? 'on' : ''} onClick={() => setTab('rules')}>📚 规则图鉴</button>
          <button className={tab === 'plays' ? 'on' : ''} onClick={() => setTab('plays')}>🎯 商战手段</button>
        </div>
      </div>

      {tab === 'rules' && <MarketRulesPanel />}
      {tab === 'plays' && <MarketPlaysPanel />}
      {tab === 'overview' && (<>

      {/* 地区卡片 */}
      <div className="grid g3" style={{ marginBottom: 14 }}>
        {REGIONS.map((r) => {
          const scale = regionScale(r.id, year);
          const op = s.regionOps?.[r.id];
          const tops = topTastes(r, 3, year);
          const tot = regionTotals[r.id] ?? { units: 0, revenue: 0 };
          const canBranch = s.label.fame >= BRANCH_DEF.minFame;
          const partnerCost = regionPartnerCost(year);
          const branchCost = regionBranchCost(year);
          return (
            <div key={r.id} className="card region-card">
              <div className="row between">
                <div className="row" style={{ gap: 8 }}><span className="flag">{r.flag}</span><div><div className="artist-name" style={{ fontSize: 17 }}>{r.name}</div><div className="tiny muted">市场规模：美国的 {Math.round(scale * 100)}% · 实体单价 ×{r.priceFactor} · 流媒体分成 ×{r.streamFactor}</div></div></div>
                {op ? <span className={`chip ${op.mode === 'branch' ? 'gold' : 'green'}`}>{op.mode === 'branch' ? '🏢 分公司' : '🤝 当地合作'}</span> : <span className="chip">独立发行</span>}
              </div>
              <div className="row wrap" style={{ gap: 4, alignItems: 'center' }}>
                {tops.map((t) => <span key={t.genre} className="chip" title={`${year} 年当地听众口味偏好（口味倍率 ×${t.value.toFixed(2)}，每年都在变）`}>{GENRE_MAP[t.genre]?.name} <b>{t.score}</b></span>)}
                <span className="chip blue">听众口味每年都在变</span>
                <button className="btn tiny ghost" onClick={() => openPalate(r.id)} title={`打开 ${r.name} 的独立口味界面：完整排行（最喜欢→最不喜欢）、走势曲线、年代变迁与打单建议`}>📊 {r.name}口味排行 →</button>
              </div>
              <div className="tiny muted" style={{ lineHeight: 1.5 }}>{r.note}</div>
              <div className="row between small" style={{ background: 'var(--card-2)', borderRadius: 8, padding: '5px 8px' }}>
                <span>上周当地销量 <b className="mono">{fmtNum(tot.units)}</b></span>
                <span>周收入 <b className="mono">{fmtMoney(tot.revenue)}</b></span>
              </div>
              {op ? (
                <div className="col" style={{ gap: 6 }}>
                  <div className="small"><b>{op.name}</b> · {op.openedYear} 年启动（{op.mode === 'branch' ? `每周开销 ${fmtMoney(regionBranchWeeklyCost(year))}` : `当地收入抽成 25%`}）</div>
                  <div className="tiny muted">{op.mode === 'branch' ? BRANCH_DEF.desc : PARTNER_DEF.desc}</div>
                  <div className="row wrap" style={{ gap: 6 }}>
                    {op.mode === 'partner' && <button className="btn tiny teal" disabled={!canBranch || s.label.cash < branchCost} title={!canBranch ? `需要厂牌声望 ≥ ${BRANCH_DEF.minFame}` : ''} onClick={() => { if (confirm(`升级为${r.name}分公司？需要投资 ${fmtMoney(branchCost)}，之后每周固定开销 ${fmtMoney(regionBranchWeeklyCost(year))}。`)) doOp((d) => openRegionBranchAction(d, r.id)); }}>升级为分公司（{fmtMoney(branchCost)}）</button>}
                    <button className="btn tiny ghost" onClick={() => { if (confirm(`确定结束${r.name}的${op.mode === 'branch' ? '分公司' : '当地合作'}吗？相关加成将终止。`)) doOp((d) => closeRegionOpAction(d, r.id)); }}>{op.mode === 'branch' ? '关闭分公司' : '结束合作'}</button>
                  </div>
                </div>
              ) : (
                <div className="col" style={{ gap: 6 }}>
                  <div className="row wrap" style={{ gap: 6 }}>
                    <button className="btn tiny primary" disabled={s.label.cash < partnerCost} title={PARTNER_DEF.desc} onClick={() => doOp((d) => openRegionPartnerAction(d, r.id))}>🤝 与当地公司合作（{fmtMoney(partnerCost)}）</button>
                    <button className="btn tiny teal" disabled={!canBranch || s.label.cash < branchCost} title={!canBranch ? `需要厂牌声望 ≥ ${BRANCH_DEF.minFame}（当前 ${Math.round(s.label.fame)}）` : BRANCH_DEF.desc} onClick={() => { if (confirm(`在${r.name}开设分公司？投资 ${fmtMoney(branchCost)}，每周固定开销 ${fmtMoney(regionBranchWeeklyCost(year))}。`)) doOp((d) => openRegionBranchAction(d, r.id)); }}>🏢 开分公司（{fmtMoney(branchCost)}）</button>
                  </div>
                  <div className="tiny muted">合作：销量 +{Math.round((PARTNER_DEF.unitsMult - 1) * 100)}%（对方抽成 25%）、营销费 -{Math.round(PARTNER_DEF.marketingDiscount * 100)}%、巡演号召 +{Math.round(PARTNER_DEF.tourBonus * 100)}%。分公司：销量 +{Math.round((BRANCH_DEF.unitsMult - 1) * 100)}%、收入全归公司、营销费 -{Math.round(BRANCH_DEF.marketingDiscount * 100)}%、巡演号召 +{Math.round(BRANCH_DEF.tourBonus * 100)}%、每周培养欢迎度，但每周开销 {fmtMoney(regionBranchWeeklyCost(year))} 且需厂牌声望 ≥ {BRANCH_DEF.minFame}。</div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* 欢迎度矩阵 + 卖气 */}
      <div className="grid" style={{ gridTemplateColumns: '1.35fr .65fr', gap: 14, marginBottom: 14 }}>
        <div className="card">
          <div className="card-title">🧭 旗下艺人海外欢迎度 / 当地粉丝矩阵 <span className="more">点击艺人查看海外与卖气详情</span></div>
          {s.artists.length === 0 ? <div className="empty">还没有旗下艺人。</div> : (
            <div style={{ overflowX: 'auto' }}>
              <table className="plain">
                <thead>
                  <tr><th>艺人</th>{shownRegions.map((r) => <th key={r.id} className="center">{r.flag} {r.name}<div className="tiny muted" style={{ fontWeight: 400 }}>大盘 {Math.round(regionScale(r.id, year) * 100)}%</div></th>)}<th className="right">总粉丝 / 死忠</th></tr>
                </thead>
                <tbody>
                  {s.artists.map((a) => (
                    <tr key={a.id} style={{ cursor: 'pointer' }} onClick={() => openModal({ type: 'artist', artistId: a.id, tab: 'overseas' })}>
                      <td><div className="row" style={{ gap: 5 }}><b>{a.name}</b> <StatusBadge artist={a} small /></div><div className="tiny muted">{GENRE_MAP[a.genre]?.name}</div></td>
                      {shownRegions.map((r) => {
                        const pop = regionPopOf(a, r.id);
                        const taste = regionTaste(r.id, a.genre, year);
                        const fans = regionFansOf(a, r.id, year);
                        const op = s.regionOps?.[r.id];
                        return (
                          <td key={r.id} className="center" title={`${r.name} 欢迎度 ${Math.round(pop)} / 100；当地粉丝约 ${fmtFans(fans)}；${GENRE_MAP[a.genre]?.name}${taste >= 1.1 ? '很对路' : taste < 0.8 ? '偏小众' : '接受度中等'}`}>
                            <div className="mono b small" style={{ color: pop >= 70 ? 'var(--good)' : pop >= 40 ? 'var(--warn-text)' : pop < 15 ? '#b23a2c' : 'var(--ink-2)' }}>{Math.round(pop)}</div>
                            <Bar value={pop} color={pop >= 70 ? '#2e7d5b' : pop >= 40 ? '#c08a2e' : pop < 15 ? '#b23a2c' : '#9a8a78'} thin />
                            <div className="tiny muted">粉 {fmtFans(fans)}</div>
                            {op && <div className="tiny" style={{ color: op.mode === 'branch' ? 'var(--warn-text)' : 'var(--good)' }}>{op.mode === 'branch' ? '🏢 分公司' : '🤝 合作'}</div>}
                          </td>
                        );
                      })}
                      <td className="right small">{fmtFans(a.fans)}<div className="tiny muted">死忠 {fmtFans(a.diehardFans)}</div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="row wrap" style={{ gap: 6, marginTop: 8 }}>
            <span className="small muted">显示地区：</span>
            <button className={`opt-btn ${matrixRegion === 'all' ? 'sel' : ''}`} onClick={() => setMatrixRegion('all')}>全部海外</button>
            {REGIONS.map((r) => <button key={r.id} className={`opt-btn ${matrixRegion === r.id ? 'sel' : ''}`} onClick={() => setMatrixRegion(r.id)}>{r.flag} {r.name}</button>)}
          </div>
        </div>
        <div className="col">
          <div className="card" style={{ flex: 1 }}>
            <div className="card-title">🇯🇵 日本专属：卖气（売気）</div>
            {s.artists.length === 0 && <div className="empty">签约艺人后展示。</div>}
            {s.artists.map((a) => {
              const b = japanBaiqiOf(a); const lab = baiqiLabel(b);
              return (
                <div key={a.id} className="list-row" style={{ cursor: 'pointer' }} onClick={() => openModal({ type: 'artist', artistId: a.id, tab: 'overseas' })}>
                  <div className="grow">
                    <div className="row between"><b className="small">{a.name}</b><span className="chip" style={{ background: lab.bg, color: lab.color }}>{lab.label} {Math.round(b)}</span></div>
                    <Bar value={b} color={lab.color} />
                    <div className="tiny muted">新作首两周日本销量 +{Math.round(b * 0.55)}% · 日本精选集销量 +{Math.round(b * 1.35)}%</div>
                  </div>
                </div>
              );
            })}
            <div className="notice" style={{ marginTop: 8 }}>卖气是日本专属机制：Oricon 榜名次、日本巡演、地区营销与当地合作会涨卖气；<b>发精选集极受欢迎但会伤卖气</b>（下滑 7–30 点），久无日本表现会自然回落。</div>
          </div>
          <div className="card">
            <div className="card-title">🏆 日本 O 榜 / 韩国销量榜 最新</div>
            {regionChartDefs().map((d) => {
              const s1 = latestRegionChart(s, d.regionId, 'single');
              const a1 = latestRegionChart(s, d.regionId, 'album');
              return (
                <div key={d.regionId} style={{ marginBottom: 8 }}>
                  <div className="small b">{d.flag} {d.chartName}</div>
                  <div className="tiny muted">单曲 #{1}：{s1?.entries[0] ? `${s1.entries[0].title} — ${s1.entries[0].artist}` : '暂无'} · 专辑 #{1}：{a1?.entries[0] ? `${a1.entries[0].title} — ${a1.entries[0].artist}` : '暂无'}</div>
                  <div className="tiny muted">旗下在榜：单曲 {s1?.entries.filter((e) => e.isPlayer).length ?? 0} 首 · 专辑 {a1?.entries.filter((e) => e.isPlayer).length ?? 0} 张</div>
                </div>
              );
            })}
            <div className="tiny muted">完整榜单（含周榜与年榜）请到「榜单中心 → 日本 O 榜 / 韩国销量榜」。地区榜只做展示与当地热度反馈，不并入美国榜与 RIAA 认证。</div>
          </div>
        </div>
      </div>

      <RegionPalatePanel year={year} region={tasteRegion} onRegionChange={setTasteRegion} />

      <MarketWindPanel year={year} />

      {/* 海外营销与规则说明 */}
      <div className="grid g3">
        {REGION_MARKETING_LEVELS.map((l) => (
          <div key={l.level} className="card flat">
            <div className="card-title" style={{ fontSize: 15 }}>{l.level === 1 ? '📣' : l.level === 2 ? '📺' : '🌟'} 地区营销 · {l.name}</div>
            <div className="small muted">{l.desc}</div>
            <div className="row wrap" style={{ gap: 5, marginTop: 6 }}><span className="chip gold">基础费用 {fmtMoney(regionMarketingCost(l.level, year))}</span><span className="chip">欢迎度 +{l.popGain}</span><span className="chip">当地销量 +{Math.round(l.boost * 100)}% · {l.weeks} 周</span></div>
            <div className="tiny muted" style={{ marginTop: 6 }}>在具体作品的「发行档案 → 海外营销」面板中按地区投放；当地合作/分公司可进一步减免费用并加强效果。</div>
          </div>
        ))}
      </div>
      <div className="notice" style={{ marginTop: 12 }}>
        📌 <b>美国以外市场只保留：销量与收入、巡演、地区营销活动、当地合作/分公司、丑闻影响、地区欢迎度与曲风口味、地区粉丝盘；周榜只保留英国 Official Charts / 欧洲榜 / 日本 O 榜（韩/拉美/澳新不再有独立周榜，但销量与当地知名度照常结算）。</b> 各地区市场规模、单价、实体/下载/流媒体时代红利均按现实差异调整（例如 80–90 年代日本实体定价更高、2010 年代后韩国实体与流媒体膨胀、拉美流媒体跳跃）。海外销量全部只计入总销量与收入，不计入 Hot 100 / Billboard 200 与 RIAA 认证；r40 起海外各地区销量会计入公司「全球累计销量」（用于制造网络升级）。
      </div>
      </>)}
    </div>
  );
}
