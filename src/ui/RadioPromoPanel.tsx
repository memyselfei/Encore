/* r42 美国单曲：拍台情况 + 逐台表现面板（r43 付费修正：所有拍台行程均需付费预约，无免费/自动拍台）
 * 作品独立页「📻 电台拍台」页签 & 发行档案「📻 电台拍台」页签共用 */
import React, { useMemo, useState } from 'react';
import { useStore, reportResult } from '../store';
import type { Release } from '../game/types';
import {
  RADIO_VISIT_PACKAGES, RADIO_TIER_LABELS, STATION_STATUS_LABELS, TRIP_OUTCOME_LABELS,
  radioPromoStatus, radioVisitPackageQuote, usRadioStationUniverse, stationFit, stationPerfOf, activeRadioStationCount,
  type ResolvedRadioStation, type StationStatus, type RadioVisitTier,
} from '../game/radiopromo';
import { scheduleUsRadioVisitAction } from '../game/actions';
import { campaignWeeklyCost } from '../game/releases';
import { Bar, fmtMoney, fmtNum } from './components';
import { roleStaff } from '../game/roles';
import { radioRepOf } from '../game/artists';

function fmtAudience(m: number): string {
  if (!Number.isFinite(m) || m <= 0) return '0';
  return m >= 10 ? m.toFixed(1) : m >= 1 ? m.toFixed(2) : m.toFixed(2);
}

function statusChipClass(st: StationStatus): string {
  return st === 3 ? 'gold' : st === 2 ? 'green' : st === 1 ? 'blue' : st === 4 ? 'dark' : '';
}

function deltaText(d: number, unit = ''): React.ReactNode {
  if (d > 0) return <span style={{ color: 'var(--good)' }}>▲ +{Math.abs(d).toLocaleString()}{unit}</span>;
  if (d < 0) return <span style={{ color: 'var(--bad)' }}>▼ -{Math.abs(d).toLocaleString()}{unit}</span>;
  return <span className="muted">— 持平</span>;
}

function RelRankChip({ rel, chartLabel }: { rel: Release; chartLabel: string }) {
  const pos = rel.lastSinglePos;
  const hist = rel.history;
  const prev = hist.length >= 2 ? hist[hist.length - 2].singlePos ?? null : null;
  const diff = pos != null && prev != null ? prev - pos : null;
  return (
    <span className={`chip ${pos === 1 ? 'gold' : pos && pos <= 10 ? 'red' : pos ? 'blue' : ''}`}>
      本周 {chartLabel}：{pos ? `#${pos}` : rel.recurrent ? 'Recurrent（已转出）' : '未上榜'}
      {diff != null && diff !== 0 ? ` · 较上周${diff > 0 ? `↑${diff}` : `↓${-diff}`}` : prev == null && pos ? ' · 新上榜' : ''}
    </span>
  );
}

export function RadioPromoPanel({ rel }: { rel: Release }) {
  const s = useStore((st) => st.state);
  const perform = useStore((st) => st.perform);
  const [group, setGroup] = useState<string>('all');
  const [view, setView] = useState<'active' | 'all'>('active');
  const [sortBy, setSortBy] = useState<'audience' | 'spins' | 'visits'>('audience');
  const [expanded, setExpanded] = useState<string | null>(null);
  // r45 性能：渠道每周宣传费（需汇总世界状态）与电台库仅在游戏状态变化时重算，切换筛选/展开行等本地交互不重复计算
  const weeklyPromoCost = useMemo(() => (s ? campaignWeeklyCost(s, rel) : 0), [s, rel]);
  const universe = useMemo(() => (s ? usRadioStationUniverse(s) : []), [s]);
  if (!s) return null;

  const artist = s.artists.find((a) => a.id === rel.artistId) ?? s.alumni.find((a) => a.id === rel.artistId);
  if (rel.kind !== 'single') {
    return <div className="notice">📻 拍台与逐台表现仅针对美国单曲（专辑不走单曲电台打单，没有电台 momentum 与逐台表现）。</div>;
  }
  const chartLabel = rel.releaseYear < 1958 ? '畅销单曲榜' : 'Hot 100';
  const ur = rel.usRadio;
  const log = ur?.currentWeek ?? null;
  const plan = ur?.plan && ur.plan.bookedWeekAbs === s.date.absWeek ? ur.plan : null;
  const universeIds = new Set(universe.map((st) => st.id));
  const activeCount = activeRadioStationCount(rel, universeIds);
  const m = rel.metrics;
  const hist = rel.history;
  const prevPos = hist.length >= 2 ? hist[hist.length - 2].singlePos ?? null : null;
  const rankDiff = rel.lastSinglePos != null && prevPos != null ? prevPos - rel.lastSinglePos : null;
  const radioLevel = rel.campaign.levels.radio ?? 0;
  const promoStaff = roleStaff(s, 'promo');
  const bannedWeeks = Math.ceil(artist?.radioBanWeeks ?? 0);
  const processedWeek = log;
  const lastHist = hist.length ? hist[hist.length - 1] : null;
  const weekTag = processedWeek ? `${processedWeek.year} 年第 ${processedWeek.week} 周` : (lastHist ? `${lastHist.year} 年第 ${lastHist.week} 周` : `${s.date.year} 年第 ${s.date.week} 周`);

  const rows = universe.map((st) => ({ st, perf: stationPerfOf(rel, st.id), fit: stationFit(st, rel.genre) }))
    .filter((r) => (group === 'all' || r.st.group === group) && (view === 'all' || r.perf.status > 0 || r.perf.visits > 0 || r.perf.spins > 0))
    .sort((a, b) => {
      if (sortBy === 'spins') return (b.perf.spins - a.perf.spins) || (b.perf.audienceM - a.perf.audienceM);
      if (sortBy === 'visits') return (b.perf.visits - a.perf.visits) || (b.perf.audienceM - a.perf.audienceM);
      return (b.perf.audienceM - a.perf.audienceM) || (b.perf.spins - a.perf.spins);
    });
  const groupStats = Array.from(new Set(universe.map((st) => st.group))).map((g) => {
    const list = universe.filter((st) => st.group === g);
    let act = 0, aud = 0, vis = 0;
    for (const st of list) {
      const p = stationPerfOf(rel, st.id);
      if (p.status === 2 || p.status === 3) { act++; aud += p.audienceM; }
      vis += p.visits ?? 0;
    }
    return { group: g, active: act, total: list.length, audienceM: aud, visits: vis };
  });
  const touchedCount = universe.filter((st) => { const p = stationPerfOf(rel, st.id); return p.status > 0 || p.visits > 0; }).length;
  const bookedThisWeek = !!plan;
  const runBook = (tier: RadioVisitTier) => {
    const res = perform((d) => scheduleUsRadioVisitAction(d, rel.id, tier));
    reportResult(res);
  };
  const history = [...(ur?.history ?? [])].slice(-8).reverse();

  return (
    <div className="col" style={{ gap: 14 }}>
      {/* 顶部：本周排名 + 电台总览 */}
      <div className="card">
        <div className="card-title">📻 美国单曲拍台 &amp; 逐台表现 <span className="more">拍台 = 跑电台：节目总监会面 / DJ 访谈 / 直播清唱 / 送宣传碟，争取加播（Add）与重点轮播；逐台听众加总 = 单曲本周电台听众</span></div>
        <div className="row wrap" style={{ gap: 6, marginBottom: 10 }}>
          <RelRankChip rel={rel} chartLabel={chartLabel} />
          <span className="chip">结算周：{weekTag}</span>
          {artist && <span className="chip">🎤 {artist.name}</span>}
          {artist && <span className="chip blue" title="电台口碑影响 momentum、拍台成功率、有机加播与电台播放量；电台节目/热门单曲提升，Payola/封杀/丑闻下降">📻 电台口碑 {Math.round(radioRepOf(artist))}</span>}
          {bannedWeeks > 0 && <span className="chip red">📵 电台封杀中（还剩 {bannedWeeks} 周）</span>}
          {promoStaff && <span className="chip green">宣传主管 {promoStaff.name} ★{promoStaff.skill} 在岗：拍台 -{Math.round(Math.min(0.3, promoStaff.skill * 0.06) * 100)}% 费用、多跑 {Math.ceil(promoStaff.skill / 2)} 家</span>}
        </div>
        <div className="grid g4" style={{ gap: 10 }}>
          <div className="kpi" style={{ borderLeft: '4px solid var(--accent)' }}>
            <div className="k">本周 {chartLabel} 排名</div>
            <div className="v" style={{ fontSize: 28 }}>{rel.lastSinglePos ? `#${rel.lastSinglePos}` : rel.recurrent ? 'Recurrent' : '未上榜'}</div>
            <div className="s">
              上周 {prevPos ? `#${prevPos}` : '—'}
              {rankDiff != null && rankDiff !== 0 ? ` · ${rankDiff > 0 ? `↑${rankDiff}` : `↓${-rankDiff}`}` : (rel.lastSinglePos && prevPos == null ? ' · 新上榜' : '')}
              {' '}· 最高 #{rel.peakSingle ?? '—'} · 本周点数 {fmtNum(m.points ?? 0)}
            </div>
          </div>
          <div className="kpi">
            <div className="k">本周电台听众</div>
            <div className="v" style={{ fontSize: 24 }}>{fmtAudience(m.airplay)} M</div>
            <div className="s">全美 {universe.length} 家台口径合计 · 在播 {activeCount} 家 · 约合电台点数 {fmtNum(m.breakdown?.find((b) => b.key === 'airplay')?.points ?? 0)}</div>
          </div>
          <div className="kpi">
            <div className="k">本周付费拍台 / 加播</div>
            <div className="v" style={{ fontSize: 24 }}>{log ? `${log.visits} 家` : '—'}</div>
            <div className="s">{log ? `付费拍台加播 ${log.trips.reduce((t, tr) => t + tr.adds, 0)} 家 · 自然加播 ${log.organicAdds} 家 · 本周共 ${log.adds} 家新加播` : '尚无拍台记录：所有拍台行程都需先付费预约'}</div>
          </div>
          <div className="kpi">
            <div className="k">电台 momentum / DJ 余温</div>
            <div className="v" style={{ fontSize: 24 }}>{Math.round(rel.radioMomentum * 100)}%</div>
            <div className="s">DJ 主动加播余温 {rel.djSupportWeeks ?? 0} 周{log?.momentumBoost ? ` · 本周拍台额外 +${(log.momentumBoost * 100).toFixed(1)}%` : ''}</div>
          </div>
        </div>
        <div style={{ marginTop: 8 }}><Bar value={Math.min(100, rel.radioMomentum * 80)} color="#2f6f68" /></div>
        <div className="tiny muted" style={{ marginTop: 6, lineHeight: 1.6 }}>
          📌 <b>怎么算：</b>电台听众与 momentum 来自真实单曲周结算（Hot 100 电台分）；「拍台」是另行付费的主动派台——预约立即从现金扣费并计入公司/作品成本，不付费就不派台，没有任何免费或自动附赠的扫台行程。付费拍台行程结算后，该单曲还会在拍台当周之后的 3 周继续保持活跃结算（连同当周共 4 周；沉睡老歌会被重新激活 4 周），让 momentum 加成、DJ 余温与新增播台真正兑现为后续数周电台表现。渠道投放同样是付费宣传：当前电台推广档位 {radioLevel} 档{weeklyPromoCost > 0 ? `，全部渠道投放每周宣传费 ${fmtMoney(weeklyPromoCost, false)}（按周从公司账户扣除）` : '，当前未开启任何付费渠道投放（每周宣传费 $0）'}，只影响电台 momentum 与有机加播概率。新歌也可在 <b>radio_first 电台预热期</b>先付费拍台蓄水，再择机上架冲榜。
        </div>
      </div>

      {/* 预约拍台 */}
      <div className="card">
        <div className="card-title">🎙️ 预约本周拍台 <span className="more">每个单曲每周可预约 1 档；立即扣费，下一次推进周结算行程 / 加播 / 逐台表现；下周可继续安排</span></div>
        <div className="notice small" style={{ marginBottom: 8 }}>
          💰 <b>打单没有免费午餐：</b>所有拍台行程都需付费预约（立即从现金扣费并计入公司/作品成本）；渠道投放的每周宣传费另计、按档位每周扣除，不含任何免费扫台行程。不付费就不会产生拍台行程——电台自己愿意播好歌属于自然传播，不算派台。
        </div>
        {bookedThisWeek && plan && (
          <div className="notice good small" style={{ marginBottom: 8 }}>
            ✅ 本周已付费预约：<b>{plan.icon} {plan.label}</b> · 走访 {plan.visitsTarget} 家电台 · 已支付 {fmtMoney(plan.cost, false)}（{plan.bookedYear} 年第 {plan.bookedWeek} 周）。推进一周后下方会显示本周拍台行程、逐台加播与本周排名。
          </div>
        )}
        {!rel.launched && <div className="notice small" style={{ marginBottom: 8 }}>⏳ 单曲尚未正式上线：上线后（含 radio_first 电台预热期，未开卖也能拍台）即可预约；现在可先查看电台版图与玩法。</div>}
        {bannedWeeks > 0 && <div className="notice small" style={{ marginBottom: 8, color: 'var(--warn-text)' }}>📵 艺人正处于电台封杀期（还剩 {bannedWeeks} 周）：无法拍台，已有在播台会陆续降温停播，解封后再重新拍台。</div>}
        <div className="grid g3" style={{ gap: 10 }}>
          {RADIO_VISIT_PACKAGES.map((pkg) => {
            const st = radioPromoStatus(s, rel, pkg.id);
            const q = radioVisitPackageQuote(s, pkg.id);
            return (
              <div key={pkg.id} className="card flat" style={{ padding: 12, opacity: st.ok ? 1 : 0.9 }}>
                <div className="row between wrap" style={{ gap: 6, alignItems: 'center' }}>
                  <b>{pkg.icon} {pkg.name}</b>
                  <span className="chip gold">{fmtMoney(q.cost, false)}</span>
                </div>
                <div className="row wrap" style={{ gap: 4, marginTop: 5 }}>
                  <span className="chip">走访 {q.visits} 家</span>
                  <span className="chip">下周 momentum +{(pkg.momentumBoost * 100).toFixed(1)}%</span>
                  {pkg.djSupportWeeks > 0 && <span className="chip blue">DJ 余温 {pkg.djSupportWeeks} 周</span>}
                  {q.discountPct > 0 && <span className="chip green">宣传主管折扣 -{Math.round(q.discountPct * 100)}%</span>}
                </div>
                <div className="tiny muted" style={{ marginTop: 6, lineHeight: 1.6, minHeight: 54 }}>{pkg.desc}</div>
                <div className="row" style={{ marginTop: 8, gap: 6, alignItems: 'center' }}>
                  <button className="btn small primary" disabled={!st.ok} title={st.ok ? `立即从现金支付 ${fmtMoney(st.cost, false)} 预约「${pkg.name}」` : st.reason ?? ''} onClick={() => runBook(pkg.id)}>
                    {st.ok ? `付费预约拍台（${fmtMoney(st.cost, false)}）` : '当前不可预约'}
                  </button>
                  {!st.ok && <span className="tiny" style={{ color: 'var(--warn-text)', lineHeight: 1.4 }}>{st.reason}</span>}
                </div>
              </div>
            );
          })}
        </div>
        <div className="tiny muted" style={{ marginTop: 6 }}>
          加播率取决于：电台格式是否对口（口味 likes / dislikes）、艺人知名度、当前 momentum、宣传主管星级、是否自有电台、渠道电台档位，以及本档拍台的基础加播率；加播后口味对口的台还会随 momentum 升格为「重点轮播」。自有电台集团自动作为联播台加入下方逐台列表并更容易配合加播。
        </div>
      </div>

      {/* 本周拍台情况 */}
      <div className="card">
        <div className="card-title">🗺️ 本周拍台情况 <span className="more">{log ? `${log.year} 年第 ${log.week} 周 · 本周付费拍台行程与结果（未付费不派台）；推进一周后更新` : '尚无结算记录：付费预约拍台后推进一周查看行程与结果'}</span></div>
        {log && (
          <>
            <div className="row wrap" style={{ gap: 6, marginBottom: 8 }}>
              <span className="chip gold">本周走访 {log.visits} 家电台</span>
              <span className="chip green">付费拍台新增加播 {log.trips.reduce((t, tr) => t + tr.adds, 0)} 家</span>
              <span className="chip">自然加播 {log.organicAdds} 家</span>
              <span className="chip">在播 {log.activeStations} / {log.totalStations} 家</span>
              <span className="chip">总播放 {fmtNum(log.spins)} 次</span>
              <span className="chip">拍台花费 {fmtMoney(log.cost ?? 0, false)}</span>
              {log.organicDrops > 0 && <span className="chip red">降温/停播 {log.organicDrops} 家</span>}
              {log.momentumBoost ? <span className="chip green">下周 momentum +{(log.momentumBoost * 100).toFixed(1)}%</span> : null}
            </div>
            {log.trips.length === 0 && (
              <div className="notice small">
                本周没有付费预约拍台（{!rel.launched ? '单曲尚未上线；' : ''}{bannedWeeks > 0 ? '艺人电台封杀中；' : ''}渠道电台推广档位 {radioLevel} 档{weeklyPromoCost > 0 ? `，每周宣传费 ${fmtMoney(weeklyPromoCost, false)} 照常扣除` : '，未开启付费渠道投放'}；不含任何免费扫台行程）。{log.organicAdds > 0 ? `不过有 ${log.organicAdds} 家电台自然发现并主动加播了这首歌（非派台，见逐台表「✨ 电台主动发现」）。` : '当前逐台表现来自已有在播台与自然加播；想主动出击请在上方付费预约拍台。'}
              </div>
            )}
            {log.trips.map((trip) => (
              <div key={trip.id} className="card flat" style={{ padding: 10, marginBottom: 8, background: 'var(--card-2)' }}>
                <div className="row wrap" style={{ gap: 6, alignItems: 'center', marginBottom: 6 }}>
                  <b className="small">{trip.label}</b>
                  <span className={`chip tiny ${trip.source === 'manual' ? 'gold' : 'blue'}`}>{trip.source === 'manual' ? '已付费预约拍台' : '旧版自动扫台记录（不再产生）'}</span>
                  <span className="chip tiny">走访 {trip.visitsDone} / {trip.visitsTarget} 家</span>
                  <span className="chip tiny green">新增加播 {trip.adds} 家</span>
                  {trip.cost > 0 && <span className="chip tiny gold">已支付 {fmtMoney(trip.cost, false)}</span>}
                </div>
                <div className="grid g2" style={{ gap: 6 }}>
                  {trip.items.map((item) => (
                    <div key={item.stationId} className="small" style={{ background: 'var(--card)', borderRadius: 8, padding: '6px 9px', borderLeft: `3px solid ${item.outcome === 'added' || item.outcome === 'heavy' ? 'var(--good)' : item.outcome === 'increased' ? 'var(--warn-text)' : 'var(--line)'}` }}>
                      <div className="row between wrap" style={{ gap: 5 }}>
                        <b className="small">{item.stationName}{item.owned ? ' · 自有' : ''}</b>
                        <span className="tiny">{TRIP_OUTCOME_LABELS[item.outcome]}</span>
                      </div>
                      <div className="tiny muted" style={{ marginTop: 2 }}>{item.city} · {item.format} · {RADIO_TIER_LABELS[item.tier]}</div>
                      <div className="tiny" style={{ marginTop: 3, lineHeight: 1.5 }}>{item.note}</div>
                      <div className="tiny muted" style={{ marginTop: 2 }}>本周该台播放 <b>{fmtNum(item.spins ?? 0)}</b> 次 · 听众 <b>{fmtAudience(item.audienceM ?? 0)} M</b></div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
            {log.organicAdds > 0 && log.trips.length > 0 && (
              <div className="tiny muted" style={{ marginBottom: 4 }}>另外本周有 {log.organicAdds} 家电台在没有拍台的情况下主动加播（见下方逐台表现「✨ 电台主动发现」）。</div>
            )}
          </>
        )}
        {!log && (
          <div className="empty">
            尚无拍台记录：付费预约拍台后推进一周，这里会显示本周走访了哪些电台、每家台的结果（加播 / 升重点轮播 / 播放上调 / 暂未加播）、已支付费用与下周 momentum 加成。未付费预约不会产生任何拍台行程。
          </div>
        )}
        {history.length >= 2 && (
          <details style={{ marginTop: 8 }}>
            <summary className="small b" style={{ cursor: 'pointer' }}>展开最近 {history.length} 周拍台与电台走势</summary>
            <div style={{ overflowX: 'auto', marginTop: 6 }}>
              <table className="plain">
                <thead><tr><th>周次</th><th>拍台套餐</th><th className="right">走访</th><th className="right">新增加播</th><th className="right">有机</th><th className="right">在播台</th><th className="right">总播放</th><th className="right">本周听众</th><th className="right">花费</th></tr></thead>
                <tbody>
                  {history.map((h) => (
                    <tr key={h.absWeek}>
                      <td className="mono small">{h.year} W{h.week}</td>
                      <td className="small">{h.planLabel ?? '—'}</td>
                      <td className="right mono">{h.visits}</td>
                      <td className="right mono">{h.adds - h.organicAdds}</td>
                      <td className="right mono">{h.organicAdds}</td>
                      <td className="right mono">{h.activeStations}</td>
                      <td className="right mono">{fmtNum(h.spins)}</td>
                      <td className="right mono">{fmtAudience(h.audienceM)} M</td>
                      <td className="right mono">{fmtMoney(h.cost, false)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        )}
      </div>

      {/* 逐台表现 */}
      <div className="card">
        <div className="card-title">📡 逐台表现（点击任意电台行展开详情） <span className="more">共 {universe.length} 家可用电台（51 家固定格式台{'·按年代出现'} + 自有电台集团 {universe.filter((x) => x.owned).length} 家）· 在播 {activeCount} 家 · 已拍台/已接触 {touchedCount} 家</span></div>
        <div className="row wrap" style={{ gap: 6, marginBottom: 8 }}>
          <span className="small muted">显示：</span>
          <button className={`opt-btn ${view === 'active' ? 'sel' : ''}`} onClick={() => setView('active')}>已加播 / 已拍台（{universe.filter((st) => { const p = stationPerfOf(rel, st.id); return p.status > 0 || p.visits > 0; }).length}）</button>
          <button className={`opt-btn ${view === 'all' ? 'sel' : ''}`} onClick={() => setView('all')}>全部电台（{universe.length}）</button>
          <span className="small muted" style={{ marginLeft: 8 }}>排序：</span>
          {([['audience', '本周听众'], ['spins', '本周播放'], ['visits', '拍台次数']] as const).map(([v, label]) => (
            <button key={v} className={`opt-btn ${sortBy === v ? 'sel' : ''}`} onClick={() => setSortBy(v)}>{label}</button>
          ))}
        </div>
        <div className="row wrap" style={{ gap: 5, marginBottom: 8 }}>
          <button className={`opt-btn ${group === 'all' ? 'sel' : ''}`} onClick={() => setGroup('all')}>全部格式</button>
          {groupStats.map((g) => (
            <button key={g.group} className={`opt-btn ${group === g.group ? 'sel' : ''}`} onClick={() => setGroup(g.group)} title={`${g.group}：在播 ${g.active}/${g.total} 家 · 累计拍台 ${g.visits} 次`}>
              {g.group} <span className="muted">{g.active}/{g.total}</span>{g.audienceM > 0 ? ` · ${fmtAudience(g.audienceM)}M` : ''}
            </button>
          ))}
        </div>
        {rows.length === 0 ? (
          <div className="empty">
            当前筛选下还没有电台记录。{view === 'active' ? <>可点上方「全部电台（{universe.length}）」查看所有可拍台电台；</> : null}单曲上线后预约拍台、或保持电台渠道投放让 momentum 起来，就会有电台陆续加播。
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="plain">
              <thead>
                <tr>
                  <th>电台（呼号 · 城市 · 格式）</th>
                  <th>状态</th>
                  <th className="right">本周播放</th>
                  <th className="right">本周听众</th>
                  <th className="center">拍台次数</th>
                  <th>最近结果</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ st, perf, fit }) => {
                  const trend = perf.spins - perf.spinsPrev;
                  const open = expanded === st.id;
                  const lastVisit = perf.lastVisitAbsWeek != null ? Math.max(0, s.date.absWeek - perf.lastVisitAbsWeek) : null;
                  return (
                    <React.Fragment key={st.id}>
                      <tr onClick={() => setExpanded(open ? null : st.id)} style={{ cursor: 'pointer', background: open ? 'var(--card-2)' : undefined }}>
                        <td>
                          <div className="row wrap" style={{ gap: 5, alignItems: 'center' }}>
                            <b className="small">{st.brand}</b>
                            <span className="mono small">{st.freq}</span>
                            {st.owned && <span className="chip gold tiny">自有电台</span>}
                            <span className="chip tiny">{st.group}</span>
                          </div>
                          <div className="tiny muted">{st.callSign} · {st.city} · {st.format} · {RADIO_TIER_LABELS[st.tier]}</div>
                          <div className="tiny muted">曲风口味：{fit === 1 ? '✅ 对口（本台喜欢该曲风）' : fit === -1 ? '⛔ 不对口（本台排斥该曲风）' : '➖ 中性'} · 潜在听众盘 {st.audienceM} M</div>
                        </td>
                        <td>
                          <span className={`chip ${statusChipClass(perf.status)}`}>{STATION_STATUS_LABELS[perf.status]}</span>
                          {perf.addsWeek && <div style={{ marginTop: 3 }}><span className="chip green tiny">🆕 本周加播</span></div>}
                        </td>
                        <td className="right mono">
                          {perf.spins > 0 ? fmtNum(perf.spins) : '—'}
                          {perf.spins > 0 && perf.spinsPrev > 0 && <div className="tiny">{deltaText(trend)}</div>}
                          {perf.peakSpins > 0 && <div className="tiny muted">峰值 {fmtNum(perf.peakSpins)}</div>}
                        </td>
                        <td className="right mono">
                          {perf.audienceM > 0 ? `${fmtAudience(perf.audienceM)} M` : '—'}
                          {perf.share && perf.share > 0 ? <div className="tiny muted">占本周 {((perf.share) * 100).toFixed(1)}%</div> : null}
                        </td>
                        <td className="center mono">
                          {perf.visits > 0 ? perf.visits : '—'}
                          {lastVisit != null && <div className="tiny muted">{lastVisit === 0 ? '本周刚拍' : `${lastVisit} 周前`}</div>}
                        </td>
                        <td>
                          {perf.lastOutcome ? <span className="tiny">{TRIP_OUTCOME_LABELS[perf.lastOutcome]}</span> : <span className="tiny muted">尚无记录</span>}
                          {perf.lastOutcomeWeek != null && (() => { const ago = Math.max(0, (s.date.absWeek - 1) - perf.lastOutcomeWeek); return ago > 0 ? <div className="tiny muted">{ago} 周前</div> : null; })()}
                        </td>
                      </tr>
                      {open && (
                        <tr>
                          <td colSpan={6} style={{ background: 'var(--card-2)' }}>
                            <div className="grid g4" style={{ gap: 8 }}>
                              <div><div className="tiny muted">首次加播</div><div className="small b">{perf.firstAddAbsWeek != null ? (() => { const ago = Math.max(0, (s.date.absWeek - 1) - perf.firstAddAbsWeek); return ago === 0 ? '本周（结算周）' : `${ago} 周前`; })() : '尚未加播'}</div></div>
                              <div><div className="tiny muted">累计在播周数 / 峰值播放</div><div className="small b">{perf.weeksOn} 周 / {fmtNum(perf.peakSpins)} 次</div></div>
                              <div><div className="tiny muted">拍台次数 / 最近拍台</div><div className="small b">{perf.visits} 次{lastVisit != null ? `（${lastVisit === 0 ? '本周' : `${lastVisit} 周前`}）` : ''}</div></div>
                              <div><div className="tiny muted">上周播放 / 上周听众</div><div className="small b">{fmtNum(perf.spinsPrev)} 次 / {fmtAudience(perf.audiencePrev)} M</div></div>
                            </div>
                            <div className="tiny muted" style={{ marginTop: 6, lineHeight: 1.55 }}>
                              {st.format}（{RADIO_TIER_LABELS[st.tier]}）· 本台位于 {st.city}（{st.region}）· 本周节目表现：{STATION_STATUS_LABELS[perf.status]}
                              {perf.status === 1 ? '：已收到宣传碟/完成会面但尚未加播，下周继续跟进或加码拍台。' : perf.status === 2 ? '：已进入本周播放列表，增加拍台/保持 momentum 可升格重点轮播。' : perf.status === 3 ? '：重点轮播（Power Rotation），是本曲电台听众与 Hot 100 电台分的主力来源。' : perf.status === 4 ? '：热度/momentum 下滑或封杀后已降温停播，重新拍台或 momentum 回升可再次加播。' : '：尚未接触。'}
                              {st.owned && ' 这是你收购的自有电台，对旗下作品更友好、加播率更高。'}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="tiny muted" style={{ marginTop: 8, lineHeight: 1.6 }}>
          💡 电台玩法提示：① 乡村/ Americana 找 Country/Classic Country/Americana/Bluegrass 台，嘻哈/R&B 找 Urban/HipHop/R&B 台，摇滚找 Classic Rock/Active Rock/Alternative/Metal 台，流行找 Top 40/AC/Hot AC 台，拉丁找 Latin Pop/Regional Mexican/Tropical 台；② 口味不对口的台即使拍台也难加播；③ 收购电台集团后会作为「自有联播台」出现在列表里并自动获得更高加播与听众权重；④ 每张单曲在发行前可先走 radio_first 电台预热，用拍台把 momentum 与在播台数堆起来后再正式上架，上架首周拿「厚积薄发」销量加成。
        </div>
      </div>
    </div>
  );
}
