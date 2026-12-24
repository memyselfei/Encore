/* r86：流媒体时代粉圈打投作战室面板——发起战役 / 进行中 / 历史 / 战术手册
 * 组织度、疲劳、平台监控、年代规则（2024 人工刷流新规 / 2025 D2C 4 版新规与检测加严）全部显性化。 */
import React, { useState } from 'react';
import { useStore, reportResult } from '../store';
import { Bar, Tabs, fmtMoney } from './components';
import type { FanOpIntensity, FanOpTacticId, FanOpsOrg } from '../game/types';
import {
  FAN_OPS_INTENSITIES_SHORT, FAN_OPS_TACTICS, FAN_OPS_TACTIC_MAP, fanOpsDetectChance, fanOpsIntensityDef, fanOpsOrgFor, fanOpsQuote,
  fanOpsReadyArtistCount, fanOpsTotalStrikes, fanOpsEffectiveRange, launchFanOp, stopFanOp,
} from '../game/fanops';

type SubTab = 'launch' | 'active' | 'history' | 'playbook';

const RESULT_LABEL: Record<string, { label: string; cls: string }> = {
  completed: { label: '顺利收官', cls: 'green' },
  caught: { label: '被抓 / 翻车', cls: 'red' },
  cancelled: { label: '中止', cls: 'gold' },
  stopped: { label: '主动叫停', cls: '' },
};

const INTENSITY_CLS: Record<FanOpIntensity, string> = { safe: 'green', aggressive: 'gold', bot: 'red' };

function orgTone(n: number, goodHigh = true): string {
  if (goodHigh) return n >= 65 ? 'var(--good)' : n <= 30 ? 'var(--bad)' : 'var(--gold, #b8860b)';
  return n >= 60 ? 'var(--bad)' : n >= 30 ? 'var(--gold, #b8860b)' : 'var(--good)';
}

export function FanOpsPanel() {
  const { state, perform } = useStore();
  const s = state!;
  const [tab, setTab] = useState<SubTab>('launch');
  const st = s.fanOps;
  const campaigns = st?.campaigns ?? [];
  const history = st?.history ?? [];
  const [artistId, setArtistId] = useState<string>(s.artists[0]?.id ?? '');
  const artist = s.artists.find((a) => a.id === artistId) ?? s.artists[0];
  const org: FanOpsOrg | undefined = artist ? fanOpsOrgFor(s, artist) : undefined;
  const validReleases = artist
    ? s.releases.filter((r) => r.artistId === artist.id && r.launched && !r.soldCatalog && !r.editionType && r.category !== 'dvd' && s.date.absWeek - r.releaseAbsWeek <= 26).sort((a, b) => b.releaseAbsWeek - a.releaseAbsWeek)
    : [];
  const [relSel, setRelSel] = useState<string>('');
  const releaseId = validReleases.some((r) => r.id === relSel) ? relSel : (validReleases[0]?.id ?? '');

  const doLaunch = (tacticId: FanOpTacticId, intensity: FanOpIntensity) => {
    if (!artist) return;
    const tactic = FAN_OPS_TACTIC_MAP[tacticId];
    const q = fanOpsQuote(s, artist, tacticId, intensity, tactic.needsRelease ? releaseId : undefined);
    if (!q.ok) { reportResult({ ok: false, error: q.error }); return; }
    if (!window.confirm(`对 ${artist.name} 发动「${tactic.name} · ${fanOpsIntensityDef(tacticId, intensity).label}」？\n立即花费 ${fmtMoney(q.cost)}，持续 ${q.weeks} 周，每周被抓概率约 ${(q.riskPerWeek * 100).toFixed(1)}%（随监控 / 疲劳 / 前科上升）。`)) return;
    reportResult(perform((d) => launchFanOp(d, artist.id, tacticId, intensity, tactic.needsRelease ? releaseId : undefined)));
  };
  const doStop = (id: string) => {
    if (!window.confirm('主动叫停这场粉圈打投？已投入费用不退，粉圈疲劳 +2。')) return;
    reportResult(perform((d) => stopFanOp(d, id)));
  };

  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="grid g4">
        <div className="kpi"><div className="k">进行中打投战役</div><div className="v">{campaigns.length} 项</div><div className="s">同一艺人同时只能打一场 · 每场 2–3 周 · 到期或被清算自动归档</div></div>
        <div className="kpi"><div className="k">累计粉圈投入</div><div className="v">{fmtMoney(st?.totalSpent ?? 0)}</div><div className="s">含合规应援 / 创作者加热 / 多版本制作 / 水军与机器刷量（打水漂不退）</div></div>
        <div className="kpi"><div className="k">可出战艺人</div><div className="v">{fanOpsReadyArtistCount(s)} 位</div><div className="s">组织度随死忠盘 / 粉圈口碑成长；疲劳 ≥ 80 需休整</div></div>
        <div className="kpi"><div className="k">累计被抓 / 处罚</div><div className="v">{fanOpsTotalStrikes(s)} 次</div><div className="s">被抓会清除粉圈加成、掉口碑并推高平台监控与后续被抓概率</div></div>
      </div>

      <div className="notice small" style={{ lineHeight: 1.65 }}>
        📣 <b>流媒体时代粉圈打投作战室（r86 · 从论坛深度学习）</b>：把 ATRL / Reddit r/popheads / r/kpopthoughts / Stan Twitter 常年讨论的流媒体玩法做成真实机制——
        <b>🎧 集体听歌派对</b>（Stationhead 式同步播放；2018 年后效率 ×1.25）、<b>📱 短视频加速版二创挑战</b>（2019+，TikTok / Reels / Shorts UGC）、
        <b>💽 多版本矩阵</b>（加速版 / 伴奏 / 混音 / D2C 限定数字版；2025-02-28 起 Billboard 要求 D2C 数字专辑兑换 + Captcha、同一专辑 D2C 独占数字版本最多 4 个且最低 $7.99）、
        <b>🛡️ 论坛控评与反黑</b>（数据组整理实绩 / 举报黑帖 / 控评安利）。每项战术分 <b>合规 / 激进 / 机器</b> 三档：越激进越贵、加成越高，被抓概率也越高。
        平台反制：2024-04 起 Spotify 人工刷流不计版税 / 不计榜单 / 影响推荐，屡犯每首每月 €10 罚金并移出编辑歌单 26 周；2025+ 检测加严；2025 D2C 新规会撤销超限版本计数。
        粉圈不是永动机：<b>组织度</b>随战役成长，<b>疲劳度</b>每周累积（≥ 80 无法再发动，每周缓慢回落），<b>平台监控热度</b>与前科会推高被抓概率；被抓 / 水军被扒还会掉公众与粉圈口碑。
        与「冲榜工具箱」的流媒体套利 / 粉丝团购 / 数字多版本不同：这里是粉圈组织层面的长期经营与平台博弈；与 r80 超级粉丝众筹、r59/r64 论坛应援互补。全部随机性使用独立派生 RNG（不扰动旧存档与种子回放）。
      </div>

      <Tabs
        value={tab}
        onChange={(v) => setTab(v as SubTab)}
        tabs={[
          { id: 'launch', label: '🎯 发起打投' },
          { id: 'active', label: `⚔️ 进行中 (${campaigns.length})` },
          { id: 'history', label: `📚 历史 (${history.length})` },
          { id: 'playbook', label: '🧭 战术手册与粉圈档案' },
        ]}
      />

      {tab === 'launch' && (
        <div className="col" style={{ gap: 10 }}>
          {!artist && <div className="empty">目前旗下没有艺人。先到「星探与签约」签下艺人，再组织粉圈打投。</div>}
          {artist && org && (
            <>
              <div className="card" style={{ padding: '12px 14px' }}>
                <div className="row wrap" style={{ gap: 10, alignItems: 'flex-end' }}>
                  <div className="field">
                    <label>选择出战艺人</label>
                    <select className="input" style={{ minWidth: 220 }} value={artist.id} onChange={(e) => { setArtistId(e.target.value); setRelSel(''); }}>
                      {s.artists.map((a) => { const o = fanOpsOrgFor(s, a); return <option key={a.id} value={a.id}>{a.name} · 组织度 {o.orgLevel.toFixed(0)} · 疲劳 {o.fatigue.toFixed(0)}</option>; })}
                    </select>
                  </div>
                  <div className="field">
                    <label>打投目标作品（论坛控评无需作品）</label>
                    <select className="input" style={{ minWidth: 240 }} value={releaseId} onChange={(e) => setRelSel(e.target.value)} disabled={validReleases.length === 0}>
                      {validReleases.length === 0 && <option value="">该艺人暂无发行 ≤ 26 周的可打投作品</option>}
                      {validReleases.map((r) => <option key={r.id} value={r.id}>《{r.title}》 · 发行第 {s.date.absWeek - r.releaseAbsWeek} 周 · 热度 {Math.round(r.heat ?? 0)}</option>)}
                    </select>
                  </div>
                  <div className="row wrap" style={{ gap: 6 }}>
                    <span className="chip blue">组织度 {org.orgLevel.toFixed(0)} / 100</span>
                    <span className={`chip ${org.fatigue >= 80 ? 'red' : org.fatigue >= 50 ? 'gold' : 'green'}`}>疲劳 {org.fatigue.toFixed(0)} / 100</span>
                    <span className={`chip ${org.watch >= 60 ? 'red' : org.watch >= 30 ? 'gold' : ''}`}>平台监控 {org.watch.toFixed(0)} / 100</span>
                    <span className="chip">前科 {org.strikes} 次</span>
                    <span className="chip">已投入 {fmtMoney(org.totalSpent ?? 0)}</span>
                  </div>
                </div>
                <div className="grid g3" style={{ gap: 8, marginTop: 8 }}>
                  <div><div className="tiny muted">组织度</div><Bar value={org.orgLevel} color={orgTone(org.orgLevel, true)} /></div>
                  <div><div className="tiny muted">粉圈疲劳（≥80 无法发动）</div><Bar value={org.fatigue} color={orgTone(org.fatigue, false)} /></div>
                  <div><div className="tiny muted">平台 / 榜单监控</div><Bar value={org.watch} color={orgTone(org.watch, false)} /></div>
                </div>
              </div>

              {FAN_OPS_TACTICS.map((tactic) => {
                const locked = s.date.year < tactic.fromYear;
                return (
                  <div key={tactic.id} className="card" style={{ padding: '12px 14px', opacity: locked ? 0.6 : 1 }}>
                    <div className="row between wrap" style={{ gap: 8 }}>
                      <div>
                        <div className="card-title" style={{ margin: 0 }}>{tactic.icon} {tactic.name} <span className="chip">{tactic.fromYear} 年起</span> {locked && <span className="chip red">尚未解锁（需 {tactic.fromYear} 年）</span>}</div>
                        <div className="tiny muted" style={{ marginTop: 3 }}>{tactic.needsRelease ? '需选择发行 ≤ 26 周的原版作品' : '无需作品 · 直接维护艺人 / 粉圈口碑'}</div>
                      </div>
                    </div>
                    <div className="small" style={{ margin: '6px 0', lineHeight: 1.55 }}>{tactic.desc}</div>
                    <div className="tiny muted" style={{ marginBottom: 8, lineHeight: 1.5 }}>💬 论坛观察：{tactic.forumNote}</div>
                    <div className="grid g3" style={{ gap: 8 }}>
                      {(['safe', 'aggressive', 'bot'] as FanOpIntensity[]).map((intensity) => {
                        const def = fanOpsIntensityDef(tactic.id, intensity);
                        const q = fanOpsQuote(s, artist, tactic.id, intensity, tactic.needsRelease ? releaseId : undefined);
                        const eff = fanOpsEffectiveRange(s, artist, org, tactic.id, intensity);
                        return (
                          <div key={intensity} className="card flat" style={{ padding: 10 }}>
                            <div className="row between" style={{ gap: 4 }}>
                              <b>{def.label}</b>
                              <span className={`chip ${INTENSITY_CLS[intensity]}`}>{FAN_OPS_INTENSITIES_SHORT[intensity]}</span>
                            </div>
                            <div className="tiny muted" style={{ margin: '4px 0', minHeight: 36, lineHeight: 1.5 }}>{def.desc}</div>
                            <div className="row wrap" style={{ gap: 4, marginBottom: 6 }}>
                              <span className="chip">花费 {fmtMoney(q.cost)}</span>
                              <span className="chip">{q.weeks} 周</span>
                              {tactic.id !== 'opinion_ops' && <span className="chip blue">流媒体 ×{eff.stream[0].toFixed(2)}–×{eff.stream[1].toFixed(2)}</span>}
                              {def.sales[1] > 1.001 && <span className="chip green">销量 ×{eff.sales[0].toFixed(2)}–×{eff.sales[1].toFixed(2)}</span>}
                              <span className={`chip ${q.riskPerWeek >= 0.15 ? 'red' : q.riskPerWeek >= 0.05 ? 'gold' : ''}`}>每周被抓 {(q.riskPerWeek * 100).toFixed(1)}%</span>
                              <span className="chip">组织度 ≥ {def.orgReq}</span>
                              <span className="chip">疲劳 +{def.fatigue}/周</span>
                            </div>
                            <button className="btn small primary" disabled={!q.ok} title={q.ok ? `发动「${tactic.name} · ${def.label}」` : q.error} onClick={() => doLaunch(tactic.id, intensity)}>
                              ▶ 发动「{def.label}」
                            </button>
                            {!q.ok && <div className="tiny" style={{ color: 'var(--bad)', marginTop: 4 }}>{q.error}</div>}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </>
          )}
        </div>
      )}

      {tab === 'active' && (
        <div className="col" style={{ gap: 10 }}>
          {campaigns.length === 0 && <div className="empty">目前没有进行中的粉圈打投战役。到「🎯 发起打投」选择战术后，每周结算时会自动判定是否被平台 / 论坛抓到并生效加成。</div>}
          {campaigns.map((c) => {
            const org = s.artists.find((a) => a.id === c.artistId) ? fanOpsOrgFor(s, s.artists.find((a) => a.id === c.artistId)!) : undefined;
            const done = Math.max(0, c.totalWeeks - c.weeksLeft);
            const riskNow = org ? fanOpsDetectChance(s, org, c.tacticId, c.intensity) : c.riskBase;
            const def = fanOpsIntensityDef(c.tacticId, c.intensity);
            return (
              <div key={c.id} className="card" style={{ padding: '12px 14px' }}>
                <div className="row between wrap" style={{ gap: 8 }}>
                  <div>
                    <div className="card-title" style={{ margin: 0 }}>{c.icon} {c.artistName} · {c.tacticName} <span className={`chip ${INTENSITY_CLS[c.intensity]}`}>{c.intensityLabel}</span></div>
                    <div className="tiny muted" style={{ marginTop: 3 }}>{c.releaseTitle ? `目标作品：《${c.releaseTitle}》` : '舆论维护（无需作品）'} · 已执行 {done} / {c.totalWeeks} 周 · 已投入 {fmtMoney(c.spent)}</div>
                  </div>
                  <div className="row wrap" style={{ gap: 4 }}>
                    <span className="chip blue">剩余 {c.weeksLeft} 周</span>
                    <span className="chip">组织度当时 {c.orgAtLaunch.toFixed(0)}</span>
                    <span className={`chip ${riskNow >= 0.15 ? 'red' : riskNow >= 0.05 ? 'gold' : ''}`}>本周被抓概率 {(riskNow * 100).toFixed(1)}%</span>
                  </div>
                </div>
                <div style={{ margin: '8px 0 6px' }}><Bar value={(done / Math.max(1, c.totalWeeks)) * 100} color={c.intensity === 'bot' ? '#c0392b' : c.intensity === 'aggressive' ? '#b8860b' : '#2f6f68'} /></div>
                <div className="row wrap" style={{ gap: 6, marginBottom: 6 }}>
                  <span className="chip">{c.effectLabel}</span>
                  {c.weeklyStreamMult > 1.001 && <span className="chip blue">流媒体 ×{c.weeklyStreamMult.toFixed(3)}/周</span>}
                  {c.weeklySalesMult > 1.001 && <span className="chip green">销量 ×{c.weeklySalesMult.toFixed(3)}/周</span>}
                  <span className="chip">热度 +{c.heatPerWeek}/周 · 话题 +{c.buzzPerWeek}/周</span>
                  {c.tacticId === 'opinion_ops' && <span className="chip">粉圈口碑 +{c.fandomRepPerWeek}/周 · 公众口碑 +{c.publicRepPerWeek}/周</span>}
                  <span className={`chip ${def.fatigue >= 8 ? 'red' : ''}`}>粉圈疲劳 +{c.fatiguePerWeek}/周</span>
                </div>
                <button className="btn small" onClick={() => doStop(c.id)} title="提前叫停：无退款，粉圈疲劳 +2">⏹ 叫停战役</button>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'history' && (
        <div className="card">
          <div className="card-title">📚 粉圈打投历史 <span className="more">最近 {Math.min(30, history.length)} 笔 / 共 {history.length} 笔</span></div>
          {history.length === 0 ? <div className="empty">还没有已结束的粉圈打投。完成 / 被抓 / 中止 / 叫停后会记录在这里（含花费、结果与处罚）。</div> : (
            <table className="plain">
              <thead><tr><th>艺人 / 战术</th><th>目标作品</th><th>强度</th><th>年限</th><th className="right">花费</th><th className="right">罚款</th><th>结果</th><th>说明</th></tr></thead>
              <tbody>
                {history.slice(0, 30).map((h) => (
                  <tr key={h.id}>
                    <td><b>{h.icon} {h.artistName}</b><div className="tiny muted">{h.tacticName}</div></td>
                    <td className="small">{h.releaseTitle ? `《${h.releaseTitle}》` : '—'}</td>
                    <td><span className={`chip ${INTENSITY_CLS[h.intensity]}`}>{h.intensityLabel}</span></td>
                    <td className="small">{h.startedYear}–{h.endedYear} · {h.weeksDone} 周</td>
                    <td className="right mono">{fmtMoney(h.spent)}</td>
                    <td className="right mono">{h.penalty > 0 ? fmtMoney(h.penalty) : '—'}</td>
                    <td><span className={`chip ${RESULT_LABEL[h.result].cls}`}>{RESULT_LABEL[h.result].label}</span></td>
                    <td className="tiny muted" style={{ maxWidth: 360 }}>{h.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === 'playbook' && (
        <div className="col" style={{ gap: 10 }}>
          <div className="card">
            <div className="card-title">🧭 粉圈组织档案 <span className="more">组织度由死忠盘 / 粉圈口碑初始派生 · 每场战役成长 · 疲劳每周自然回落 0.25</span></div>
            {s.artists.length === 0 ? <div className="empty">暂无艺人。</div> : (
              <table className="plain">
                <thead><tr><th>艺人</th><th className="right">死忠粉</th><th className="right">组织度</th><th className="right">粉圈疲劳</th><th className="right">平台监控</th><th className="right">前科</th><th className="right">累计粉圈投入</th></tr></thead>
                <tbody>
                  {s.artists.map((a) => {
                    const o = fanOpsOrgFor(s, a);
                    return (
                      <tr key={a.id}>
                        <td><b>{a.name}</b></td>
                        <td className="right mono">{Math.round(a.diehardFans ?? 0).toLocaleString()}</td>
                        <td className="right mono">{o.orgLevel.toFixed(0)}</td>
                        <td className="right mono" style={{ color: orgTone(o.fatigue, false) }}>{o.fatigue.toFixed(0)}</td>
                        <td className="right mono" style={{ color: orgTone(o.watch, false) }}>{o.watch.toFixed(0)}</td>
                        <td className="right mono">{o.strikes}</td>
                        <td className="right mono">{fmtMoney(o.totalSpent ?? 0)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
          <div className="card">
            <div className="card-title">📜 平台 / 榜单反制时间线（论坛学习摘要）</div>
            <ul className="small" style={{ lineHeight: 1.7, paddingLeft: 18, margin: 0 }}>
              <li><b>2013+ 集体听歌派对</b>：粉丝站组织同步播放与刷流指南——ATRL / r/kpopthoughts 长期讨论的「多设备 / 多账号 / 间歇曲歌单」玩法。</li>
              <li><b>2018+ Stationhead 普及</b>：绑定付费账号的集体听歌房成为粉圈集体刷播主力（数千听众 = 数千次播放）；本作集体听歌派对效率 ×1.25。</li>
              <li><b>2019+ 短视频加速版</b>：sped-up / 舞蹈 / 剪辑挑战成为流媒体时代最大变量；虚假 UGC 与机器人播放会被清理。</li>
              <li><b>2024-04 Spotify 人工刷流新规</b>：人工刷流不计版税、不计榜单、不影响推荐；屡犯每首每月 €10 罚金并移出编辑歌单 26 周；同年 IFPI / 三大唱片在加拿大成功封禁 9 个刷流操纵网站。</li>
              <li><b>2025-02-28 Billboard D2C 新规</b>：D2C 数字专辑须兑换（redeem）+ Captcha 验证才算榜；同一专辑 D2C 独占数字版本最多 4 个（含 deluxe）、最低定价 $7.99；异常店铺可被暂停报送 90 天。</li>
              <li><b>2025+ 检测加严</b>：AI 垃圾曲目泛滥后平台再清理数千万曲目并强化人工刷流检测（被抓概率 +10pp）；2026 Billboard 把付费 / 广告流权重由 1:3 收窄至 1:2.5，流媒体含金量继续上升。</li>
              <li><b>粉圈代价</b>：论坛普遍反感「水军控评 / 集资刷榜 / 版本割韭菜」；被抓或水军被扒会掉公众口碑与粉圈口碑，并累积疲劳 / 监控，后续战役更容易翻车。</li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
