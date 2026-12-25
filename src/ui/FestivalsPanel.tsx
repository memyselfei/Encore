/* r77：世界音乐节页签——年度音乐节阵容、压轴/次压轴/日间报价、演出费分成、曝光与竞业半径条款 */
import React, { useState } from 'react';
import { useStore, reportResult } from '../store';
import { FESTIVAL_DEFS, FESTIVAL_SLOT_DEFS, FESTIVAL_SLOT_LIST, FESTIVAL_MAX_PER_YEAR, festivalQuote, festivalGigSummary } from '../game/festivals';
import { playFestivalAction } from '../game/actions';
import type { FestivalSlot } from '../game/types';
import { fmtMoney, fmtNum } from './components';

const REGION_LABEL: Record<string, string> = { us: '🇺🇸 美国', uk: '🇬🇧 英国', europe: '🇪🇺 欧洲', japan: '🇯🇵 日本', latam: '🌎 拉美' };

export function FestivalsPanel() {
  const { state, perform } = useStore();
  const s = state!;
  const eligible = s.artists.filter((a) => a.contract.type === 'full360' || a.contract.type === 'management' || a.contract.type === 'indentured');
  const [artistId, setArtistId] = useState<string>(eligible[0]?.id ?? '');
  const [festivalId, setFestivalId] = useState<string>(FESTIVAL_DEFS[0].id);
  const [slot, setSlot] = useState<FestivalSlot>('sub');
  const artist = eligible.find((a) => a.id === artistId) ?? eligible[0];
  const fest = FESTIVAL_DEFS.find((f) => f.id === festivalId) ?? FESTIVAL_DEFS[0];
  const q = festivalQuote(s, artist?.id ?? '', festivalId, slot);
  const slotDef = FESTIVAL_SLOT_DEFS[slot];
  const radiusLeft = Math.max(0, (artist?.festivalRadiusUntilAbsWeek ?? 0) - s.date.absWeek);
  const yearGigs = (artist?.festivalGigs ?? []).filter((g) => g.year === s.date.year).length;
  const gigs = (artist?.festivalGigs ?? []).slice().reverse();
  const sum = festivalGigSummary(artist);
  const play = () => {
    if (!artist || !q.ok) return;
    const ok = confirm(`🎪 确认让 ${artist.name} 登上 ${fest.icon} ${fest.name} ${s.date.year}「${q.slotName}」？\n\n演出费 ${fmtMoney(q.fee)} → 公司按 ${Math.round(q.share * 100)}% 分成 ${fmtMoney(q.companyRevenue)}，公司承担差旅 / 舞台支持成本 ${fmtMoney(q.cost)}，净收益 ${fmtMoney(q.profit)}。\n预计曝光观众 ${fmtNum(q.audience)} 人：热度 +${q.buzzGain}、名气 +${q.fameGain}、粉圈口碑 +${q.fandomDelta} / 公众口碑 +${q.publicDelta}、${REGION_LABEL[fest.region] ?? fest.region} 区域欢迎度 +${q.regionPopGain}；体力 −7 压力 +4。\n\n⚠️ 竞业半径条款：接下来 ${q.radiusWeeks} 周（至第 ${q.radiusUntilAbsWeek} 周）不能接其他音乐节或开新巡演。`);
    if (!ok) return;
    reportResult(perform((d) => playFestivalAction(d, artist.id, festivalId, slot)));
  };
  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="card">
        <div className="card-title">🎪 世界音乐节（r77 写实：压轴 / 次压轴 / 日间阵容 · 演出费分成 · 市场曝光 · 竞业半径条款） <span className="more">每年最多 {FESTIVAL_MAX_PER_YEAR} 场 · 已收官档期不可报名 · 压轴需名气 ≥78 且近期有作品/话题</span></div>
        <div className="notice small" style={{ marginBottom: 10, lineHeight: 1.6 }}>
          🌍 <b>现实规则：</b>头部压轴费约 <b>$2M–$5M+</b>/场（Coachella / Glastonbury 级），次压轴腰部数十万至百万美元，日间小牌几千至几万美元；音乐节用演出费分成换厂牌/艺人，同时带来巨大社媒曝光与区域市场渗透。现实中还附带<b>竞业半径条款</b>（Coachella 曾限制 12/15–5/1 期间其他北美音乐节与南加演出；Lollapalooza 曾要求芝加哥周边 300 英里 / 5 个月）：签约后一段时间不能接竞品音乐节或开个人巡演——本作对应「竞业半径周数」，期内不能接音乐节或开新巡演。演出费由公司按合约 `bookingShare` 分成，公司承担差旅 / 舞台支持协作成本。
        </div>
        {eligible.length === 0 ? <div className="empty">还没有可经营音乐节的艺人（仅全约 360 / 经纪约 / 卖身契由公司经营；唱片约 / 发行授权约由艺人团队自理）。</div> : (
          <>
            <div className="row wrap" style={{ gap: 8, alignItems: 'center', marginBottom: 8 }}>
              <span className="small muted">艺人：</span>
              <select className="input small" style={{ padding: '4px 8px', width: 'auto', maxWidth: 260 }} value={artist?.id ?? ''} onChange={(e) => setArtistId(e.target.value)}>
                {eligible.map((a) => <option key={a.id} value={a.id}>{a.name} · 名气 {Math.round(a.fame)} · 体力 {Math.round(a.energy)}</option>)}
              </select>
              {artist && <span className="tiny muted">名气 {Math.round(artist.fame)} · 话题 {Math.round(artist.buzz ?? 0)} · 体力 {Math.round(artist.energy)} · 合约 {(artist.contract.bookingShare ?? 0) * 100 | 0}% 分成{artist.tourId ? ' · 巡演中' : ''}{radiusLeft > 0 ? ` · 竞业半径剩 ${radiusLeft} 周` : ''}{yearGigs > 0 ? ` · 今年已排 ${yearGigs}/${FESTIVAL_MAX_PER_YEAR} 场` : ''}</span>}
            </div>
            <div className="row wrap" style={{ gap: 5, marginBottom: 8 }}>
              {FESTIVAL_DEFS.map((f) => {
                const fq = festivalQuote(s, artist?.id ?? '', f.id, slot);
                return (
                  <button key={f.id} className={`opt-btn ${festivalId === f.id ? 'sel' : ''}`} title={`${f.desc}（${f.city} · 约第 ${f.eventWeek} 周 · 年人流 ${fmtNum(f.capacity)} · 声望 ×${f.prestige} · 竞业半径 ${f.radiusWeeks} 周）`} onClick={() => setFestivalId(f.id)}>
                    {f.icon} {f.name} <span style={{ opacity: .65, fontSize: 10 }}>{f.fromYear} 起 · {REGION_LABEL[f.region] ?? f.region} · 第{f.eventWeek}周</span>{!fq.ok && s.date.week <= f.eventWeek && s.date.year >= f.fromYear && <span style={{ opacity: .55, fontSize: 10 }}> 🔒</span>}
                  </button>
                );
              })}
            </div>
            <div className="row wrap" style={{ gap: 6, marginBottom: 8, alignItems: 'center' }}>
              <span className="small muted">演出位置：</span>
              {FESTIVAL_SLOT_LIST.map((sl) => (
                <button key={sl} className={`opt-btn ${slot === sl ? 'sel' : ''}`} title={FESTIVAL_SLOT_DEFS[sl].desc} onClick={() => setSlot(sl)}>{FESTIVAL_SLOT_DEFS[sl].icon} {FESTIVAL_SLOT_DEFS[sl].name}（名气 ≥{FESTIVAL_SLOT_DEFS[sl].minFame}）</button>
              ))}
            </div>
            <div className="tiny muted" style={{ marginBottom: 8, lineHeight: 1.55 }}>
              <b>{fest.icon} {fest.name}</b> · {fest.city} · {REGION_LABEL[fest.region] ?? fest.region} · 年人流约 {fmtNum(fest.capacity)} · 声望 ×{fest.prestige} · 通常第 {fest.eventWeek} 周举办 · 竞业半径 {fest.radiusWeeks} 周。{fest.desc}
              <br />{slotDef.icon} <b>{slotDef.name}</b>：{slotDef.desc}
            </div>
            {!q.ok ? (
              <div className="notice warn small" style={{ marginBottom: 8 }}>✕ {q.reason}</div>
            ) : (
              <>
                <div className="grid g4" style={{ gap: 8, marginBottom: 8 }}>
                  <div className="kpi"><div className="k">演出费（压轴/阵容报价）</div><div className="v">{fmtMoney(q.fee, false)}</div><div className="s">公司分成 {(q.share * 100).toFixed(0)}% → {fmtMoney(q.companyRevenue, false)}</div></div>
                  <div className="kpi"><div className="k">公司成本（差旅/舞台支持）</div><div className="v">{fmtMoney(q.cost, false)}</div><div className="s">立即扣款；净收益见右</div></div>
                  <div className="kpi"><div className="k">净收益</div><div className="v" style={{ color: q.profit >= 0 ? 'var(--good)' : 'var(--bad)' }}>{fmtMoney(q.profit, false)}</div><div className="s">分成 − 成本</div></div>
                  <div className="kpi"><div className="k">预计曝光观众</div><div className="v">{fmtNum(q.audience)}</div><div className="s">热度 +{q.buzzGain} · 名气 +{q.fameGain}</div></div>
                </div>
                <div className="row wrap" style={{ gap: 6, marginBottom: 8 }}>
                  <span className="chip gold">🔥 热度 +{q.buzzGain}</span>
                  <span className="chip gold">⭐ 名气 +{q.fameGain}</span>
                  <span className="chip green">💖 粉圈口碑 +{q.fandomDelta}</span>
                  <span className="chip green">🙂 公众口碑 +{q.publicDelta}</span>
                  <span className="chip blue">🌍 {REGION_LABEL[fest.region] ?? fest.region} 欢迎度 +{q.regionPopGain}</span>
                  <span className="chip">⚖️ 竞业半径 {q.radiusWeeks} 周（至第 {q.radiusUntilAbsWeek} 周）</span>
                  <span className="chip">⚡ 体力 −7 / 压力 +4</span>
                </div>
                <div className="row wrap" style={{ gap: 8, alignItems: 'center', marginBottom: 6 }}>
                  <button className="btn primary" disabled={s.label.cash < q.cost} onClick={play}>🎪 确认登台 {fest.name} · {q.slotName}（分成 {fmtMoney(q.companyRevenue, false)} / 净利 {fmtMoney(q.profit, false)}）</button>
                  <span className="tiny muted">现金 {fmtMoney(s.label.cash, false)} · 签约后即计入本年音乐节次数与竞业半径，确认后不可撤销。</span>
                </div>
              </>
            )}
            {artist && (artist.festivalGigs?.length ?? 0) > 0 && (
              <div style={{ marginTop: 10 }}>
                <div className="section-label">🎪 {artist.name} 的音乐节履历（{sum.count} 场 · 累计演出费 {fmtMoney(sum.totalFee, false)} · 累计净收益 {fmtMoney(sum.totalProfit, false)}）</div>
                <table className="plain">
                  <thead><tr><th>年份</th><th>音乐节</th><th>位置</th><th className="right">曝光观众</th><th className="right">演出费</th><th className="right">公司分成</th><th className="right">成本</th><th className="right">净收益</th></tr></thead>
                  <tbody>
                    {gigs.map((g, i) => (
                      <tr key={i}>
                        <td className="mono">{g.year}</td>
                        <td className="small">{g.icon} {g.name} <span className="tiny muted">{REGION_LABEL[g.region] ?? g.region}</span></td>
                        <td className="small">{FESTIVAL_SLOT_DEFS[g.slot].icon} {FESTIVAL_SLOT_DEFS[g.slot].short}</td>
                        <td className="right mono">{fmtNum(g.audience)}</td>
                        <td className="right mono">{fmtMoney(g.fee, false)}</td>
                        <td className="right mono">{fmtMoney(g.companyRevenue, false)}</td>
                        <td className="right mono">{fmtMoney(g.cost, false)}</td>
                        <td className="right mono" style={{ color: g.profit >= 0 ? 'var(--good)' : 'var(--bad)' }}>{fmtMoney(g.profit, false)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
