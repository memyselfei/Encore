/* 公司深化面板：制造外包与体量议价 / 美国偶像式选秀 */
import React, { useState } from 'react';
import { useStore, reportResult } from '../store';
import { MFG_LEVELS, mfgDef, mfgUnitCostMult, mfgSetupFee, IDOL_BUDGETS, IDOL_TRAINING, idolStore } from '../game/companyplus';
import { upgradeManufacturingAction, startIdolShowAction, signChannelDealAction, trainIdolGraduateAction, sendGraduateToScoutAction } from '../game/actions';
import { DISTRIBUTORS, PLATFORMS, ECOMMERCE, currentDistributor, currentPlatform, currentEcommerce } from '../game/channeldeals';
import { dollarScale } from '../game/eras';
import { roleStaff } from '../game/roles';
import { GENRE_MAP } from '../game/genres';
import { Avatar, Bar, fmtMoney, fmtNum } from './components';

export function ManufacturingPanel() {
  const { state, perform } = useStore();
  const s = state!;
  const cur = mfgDef(s);
  const next = MFG_LEVELS[cur.level + 1];
  const supply = roleStaff(s, 'supply');
  const act = (fn: (d: any) => any) => { reportResult(perform((d) => fn(d) as any)); };
  return (
    <div className="col" style={{ gap: 14 }}>
      <div className="card">
        <div className="card-title">🏭 外包代工制造与体量议价 <span className="more">体量越大，单价越低、开机费越省、优先排产</span></div>
        <div className="grid g4">
          <div className="kpi"><div className="k">当前制造体量</div><div className="v" style={{ fontSize: 18 }}>Lv.{cur.level} {cur.name}</div><div className="s">{cur.desc}</div></div>
          <div className="kpi"><div className="k">实体代工单价倍率</div><div className="v">×{mfgUnitCostMult(s).toFixed(3)}</div><div className="s">等级 ×{cur.unitCostMult.toFixed(2)}{supply ? ` · 供应链总监 ${supply.name}（★${supply.skill}）再降 ${(supply.skill * 1.5).toFixed(1)}%` : ' · 雇佣渠道与供应链总监可再降单价'}</div></div>
          <div className="kpi"><div className="k">每张作品开机 / 排产费</div><div className="v">{fmtMoney(mfgSetupFee(s))}</div><div className="s">发行首周有实体销量时一次性计入制造成本</div></div>
          <div className="kpi"><div className="k">公司累计销量</div><div className="v">{fmtNum(s.label.totalUnits ?? 0)}</div><div className="s">决定能否签下更大的代工长约</div></div>
        </div>
        <div className="notice small" style={{ marginTop: 8 }}>
          代工模式：实体单曲/专辑/混音专辑/影像作品全部外包压片——单价 = 基础代工价 × 体量倍率，另收一次性开机/排产费；高体量等级还能降低「代工厂排产延误 / 爆仓加急费」等产能事件（每周小概率触发）。累计销量越大，越长约议价。
        </div>
      </div>
      <div className="card">
        <div className="card-title">📈 体量等级与升级</div>
        <div className="col" style={{ gap: 6 }}>
          {MFG_LEVELS.map((lv) => {
            const unlocked = lv.level <= cur.level;
            const isNext = lv.level === cur.level + 1;
            const unitsOk = (s.label.totalUnits ?? 0) >= lv.minUnits;
            const cost = Math.round(lv.upgradeCostBase * dollarScale(s.date.year));
            return (
              <div key={lv.level} className="row wrap between" style={{ gap: 8, background: 'var(--card-2)', borderRadius: 9, padding: '8px 11px', opacity: lv.level > cur.level + 1 ? 0.55 : 1 }}>
                <div className="grow" style={{ minWidth: 240 }}>
                  <b>Lv.{lv.level} {lv.name}</b> <span className="chip">单价 ×{lv.unitCostMult}</span> <span className="chip">开机费 {lv.setupBase}</span> {unlocked && <span className="chip green">已解锁</span>}
                  <div className="tiny muted" style={{ marginTop: 2 }}>{lv.desc} 需要累计销量 ≥ {fmtNum(lv.minUnits)}</div>
                </div>
                {isNext && (
                  <button className="btn small primary" disabled={!unitsOk || s.label.cash < cost} onClick={() => { if (confirm(`投入 ${fmtMoney(cost)} 升级制造外包为「${lv.name}」？`)) act((d) => upgradeManufacturingAction(d)); }}>
                    {unitsOk ? `签约升级（${fmtMoney(cost)}）` : `销量不足（差 ${fmtNum(lv.minUnits - (s.label.totalUnits ?? 0))}）`}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function IdolShowPanel() {
  const { state, perform } = useStore();
  const s = state!;
  const st = idolStore(s);
  const [budget, setBudget] = useState(2);
  const act = (fn: (d: any) => any) => { reportResult(perform((d) => fn(d) as any)); };
  const show = st.active;
  const sorted = show ? [...show.contestants].sort((x, y) => (Number(x.eliminated) - Number(y.eliminated)) || (y.fanVotes - x.fanVotes)) : [];
  const def = IDOL_BUDGETS[budget - 1];
  const scale = 1;
  return (
    <div className="col" style={{ gap: 14 }}>
      <div className="card">
        <div className="card-title">🎤 美国偶像式选秀 <span className="more">海选 → 好莱坞周 → 直播淘汰赛 → 总决赛；冠军与亚军进入星探池</span></div>
        {!show ? (
          <>
            <div className="notice small">休赛期 {Math.max(0, st.cooldownUntilAbsWeek - s.date.absWeek)} 周 · 下一季：第 {st.nextSeason} 季。选秀 8 周一季：先期投入 + 每周播出成本；每周根据人气票淘汰垫底选手，总决赛冠军/亚军以「选秀红人」身份进入星探池（预付金低于同等潜力新人、自带热度与粉丝盘）。A&R/选秀总监坐镇可提升选手天赋与魅力；冠军还能提升厂牌声望与旗下艺人话题。</div>
            <div className="row wrap" style={{ gap: 6, marginTop: 8 }}>
              {IDOL_BUDGETS.map((b) => (
                <button key={b.level} className={`opt-btn ${budget === b.level ? 'sel' : ''}`} title={b.desc} onClick={() => setBudget(b.level)}>
                  {b.name} · 先期 {fmtMoney(b.upfrontBase * scale)} + 每周 {fmtMoney(b.weeklyBase * scale)} · {b.contestants} 位选手
                </button>
              ))}
              <button className="btn primary" disabled={s.date.absWeek < st.cooldownUntilAbsWeek} onClick={() => { if (confirm(`举办第 ${st.nextSeason} 季《${def.name}》？先期投入 ${fmtMoney(def.upfrontBase)}，每周 ${fmtMoney(def.weeklyBase)}，共 8 周。`)) act((d) => startIdolShowAction(d, budget)); }}>🎬 启动第 {st.nextSeason} 季选秀</button>
            </div>
          </>
        ) : (
          <>
            <div className="row wrap" style={{ gap: 6 }}>
              <span className="chip red">第 {show.season} 季 · {IDOL_BUDGETS[show.budgetLevel - 1].name}</span>
              <span className="chip">{show.stage === 'auditions' ? '🎬 海选阶段' : show.stage === 'hollywood' ? '🌟 好莱坞周' : show.stage === 'live' ? '📺 直播淘汰赛' : '🏆 总决赛'}</span>
              <span className="chip">第 {show.week} / {show.totalWeeks} 周</span>
              <span className="chip">每周成本 {fmtMoney(show.weeklyCost)}</span>
              <span className="chip gold">累计投入 {fmtMoney(show.investment)}</span>
            </div>
            <div className="grid g2" style={{ gap: 8, marginTop: 10 }}>
              {sorted.map((c) => (
                <div key={c.id} className="card flat" style={{ padding: '8px 10px', background: 'var(--card-2)', opacity: c.eliminated ? 0.5 : 1 }}>
                  <div className="row" style={{ gap: 8 }}>
                    <Avatar look={c.look} size={38} />
                    <div className="grow">
                      <div className="row wrap" style={{ gap: 5 }}>
                        <b className="small">{c.name}</b>
                        <span className="chip">{GENRE_MAP[c.genre]?.name ?? c.genre}</span>
                        {c.eliminated ? <span className="chip red">第 {c.weekEliminated} 周淘汰</span> : <span className="chip green">晋级中</span>}
                      </div>
                      <div className="row wrap" style={{ gap: 4, marginTop: 3 }}>
                        <span className="chip">天赋 {c.talent}</span><span className="chip">魅力 {c.charisma}</span><span className="chip">热度 {Math.round(c.buzz)}</span><span className="chip gold">人气 {fmtNum(c.fanVotes)} 票</span>
                      </div>
                      <div style={{ marginTop: 4 }}><Bar value={c.buzz} color="#b5442c" thin /></div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
      <div className="card">
        <div className="card-title">🎓 选秀练习生养成 <span className="more">冠军/亚军继续上课训练 → 送入星探名单签约出道 · 每季最多 14 节课</span></div>
        {(st.graduates ?? []).length === 0 && <div className="empty">还没有练习生：举办一届选秀后，冠军与亚军会进入练习生池，可以继续训练并送入星探名单。</div>}
        {(st.graduates ?? []).slice().reverse().map((g) => {
          const total = g.courses.vocal + g.courses.dance + g.courses.image + g.courses.variety;
          const sc = dollarScale(s.date.year);
          return (
            <div key={g.id} className="card flat" style={{ padding: '9px 11px', background: 'var(--card-2)', marginBottom: 6 }}>
              <div className="row wrap" style={{ gap: 8 }}>
                <Avatar look={g.look} size={42} />
                <div className="grow" style={{ minWidth: 240 }}>
                  <div className="row wrap" style={{ gap: 5 }}>
                    <b>{g.name}</b>
                    <span className={`chip ${g.rank === 1 ? 'gold' : ''}`}>第 {g.season} 季{g.rank === 1 ? '冠军' : '亚军'}</span>
                    <span className="chip">{GENRE_MAP[g.genre]?.name ?? g.genre}</span>
                    {g.debutReady ? <span className="chip green">✅ 已达出道标准</span> : <span className="chip">养成中</span>}
                    {g.signedIntoScoutAt != null && g.signedIntoScoutAt >= s.date.absWeek - 26 && <span className="chip blue">已在星探名单（{g.signedIntoScoutAt === s.date.absWeek ? '本周' : `${s.date.absWeek - g.signedIntoScoutAt} 周前`}送入）</span>}
                  </div>
                  <div className="row wrap" style={{ gap: 4, marginTop: 4 }}>
                    <span className="chip">天赋/唱功 {g.talent}</span><span className="chip">魅力/舞台 {g.charisma}</span><span className="chip">热度 {Math.round(g.buzz)}</span>
                    <span className="chip">粉丝 {fmtNum(g.fans)}（死忠 {fmtNum(g.diehardFans)}）</span>
                    <span className="chip">受训 {g.trainingWeeks} 周 / {total} 节</span>
                    <span className="chip">声乐 {g.courses.vocal} · 舞蹈 {g.courses.dance} · 形象 {g.courses.image} · 综艺 {g.courses.variety}</span>
                  </div>
                </div>
                <button className="btn small primary" disabled={s.scoutPool.length >= 8} onClick={() => { if (confirm(`把 ${g.name} 送入星探名单？将按当前训练后的属性生成候选人（预付金需求随训练周数上升）。`)) act((d) => sendGraduateToScoutAction(d, g.id)); }}>{s.scoutPool.length >= 8 ? '星探名单已满（8）' : '🌟 送入星探名单签约'}</button>
              </div>
              <div className="row wrap" style={{ gap: 5, marginTop: 6 }}>
                {IDOL_TRAINING.map((t) => {
                  const cost = Math.round(t.costBase * sc * (1 + total * 0.12));
                  return <button key={t.id} className="btn tiny" title={t.desc} disabled={total >= 14 || s.label.cash < cost} onClick={() => { act((d) => trainIdolGraduateAction(d, g.id, t.id)); }}>{t.icon} {t.name} · {fmtMoney(cost)}（已上 {g.courses[t.id]} 节）</button>;
                })}
                <span className="tiny muted">同一课程边际收益递减；训练后自动从星探名单移除旧档，需要再次送入以更新属性。</span>
              </div>
            </div>
          );
        })}
      </div>
      <div className="card">
        <div className="card-title">🏆 历届选秀结果</div>
        {st.history.length === 0 && <div className="empty">还没有举办过选秀。</div>}
        {st.history.slice().reverse().map((h) => (
          <div key={h.season} className="list-row">
            <span className="chip gold">第 {h.season} 季</span>
            <div className="grow small"><b>冠军：{h.winner}</b> · 亚军：{h.runnerUp} · {GENRE_MAP[h.genre]?.name ?? h.genre} · 节目峰值热度 {h.peakBuzz} · {h.year} 年</div>
          </div>
        ))}
      </div>
    </div>
  );
}


export function ChannelDealPanel() {
  const { state, perform } = useStore();
  const s = state!;
  const [busy, setBusy] = useState(false);
  const curD = currentDistributor(s), curP = currentPlatform(s), curE = currentEcommerce(s);
  const scale = dollarScale(s.date.year);
  const cds = s.channelDealCooldown ?? {};
  const now = s.date.absWeek;
  const act = (kind: 'distributor' | 'platform' | 'ecommerce', id: string, name: string, cost: number) => {
    if (busy) return;
    if (!confirm(`确认签下「${name}」？${cost > 0 ? `需支付 $${cost.toLocaleString()}。` : ''}`)) return;
    setBusy(true);
    reportResult(perform((d) => signChannelDealAction(d, kind, id)));
    setBusy(false);
  };
  const cd = (k: string) => Math.max(0, (cds[k] ?? 0) - now);
  return (
    <div className="col" style={{ gap: 14 }}>
      <div className="card">
        <div className="card-title">🔌 渠道与平台合约 <span className="more">实体经销商 / 流媒体平台 / 网购电商 · 用分成换铺货与曝光</span></div>
        <div className="notice small">当前：<b>经销商</b> {curD.icon} {curD.name}（实体需求 ×{curD.physicalDemand}，实体收入抽成 {Math.round(curD.share * 100)}%）｜ <b>流媒体</b> {curP.icon} {curP.name}（流媒体收入 ×{curP.streamRevMult}）｜ <b>电商/D2C</b> {curE.icon} {curE.name}（官网 D2C 作品销量 ×{curE.webStoreMult}）。所有倍率即时作用于全部在售作品的每周结算。</div>
      </div>
      <div className="card">
        <div className="card-title">🚚 实体经销商（影响全部实体格式：黑胶/CD/卡带/单曲实体/影像）</div>
        <div className="col" style={{ gap: 6 }}>
          {DISTRIBUTORS.map((d) => {
            const on = curD.id === d.id; const cost = Math.round(d.upfrontBase * scale); const unitsOk = (s.label.totalUnits ?? 0) >= d.minUnits;
            return (
              <div key={d.id} className="row wrap between" style={{ gap: 8, background: 'var(--card-2)', borderRadius: 9, padding: '8px 11px' }}>
                <div className="grow" style={{ minWidth: 240 }}>
                  <b>{d.icon} {d.name}</b> {on && <span className="chip green">当前</span>} <span className="chip">实体 ×{d.physicalDemand}</span> <span className="chip">抽成 {Math.round(d.share * 100)}%</span> {d.minUnits > 0 && <span className="chip">需累计销量 {fmtNum(d.minUnits)}</span>}
                  <div className="tiny muted" style={{ marginTop: 2 }}>{d.desc}</div>
                </div>
                {!on && <button className="btn small primary" disabled={busy || !unitsOk || s.label.cash < cost || cd('distributor') > 0} onClick={() => act('distributor', d.id, d.name, cost)}>{cd('distributor') > 0 ? `冷却 ${cd('distributor')} 周` : unitsOk ? (cost > 0 ? `签约（${fmtMoney(cost)}）` : '切换') : '销量不足'}</button>}
              </div>
            );
          })}
        </div>
      </div>
      <div className="grid g2" style={{ gap: 12 }}>
        <div className="card">
          <div className="card-title">🎧 流媒体 / 数字平台合作</div>
          <div className="col" style={{ gap: 6 }}>
            {PLATFORMS.map((p) => {
              const on = curP.id === p.id; const cost = Math.round(p.upfrontBase * scale); const fameOk = s.label.fame >= p.minFame;
              return (
                <div key={p.id} style={{ background: 'var(--card-2)', borderRadius: 9, padding: '8px 11px' }}>
                  <div className="row wrap between" style={{ gap: 6 }}>
                    <span><b>{p.icon} {p.name}</b> {on && <span className="chip green">当前</span>} <span className="chip">流媒体收入 ×{p.streamRevMult}</span>{p.minFame > 0 && <span className="chip">声望 ≥{p.minFame}</span>}</span>
                    {!on && <button className="btn tiny primary" disabled={busy || !fameOk || s.label.cash < cost || cd('platform') > 0} onClick={() => act('platform', p.id, p.name, cost)}>{cd('platform') > 0 ? `冷却 ${cd('platform')} 周` : fameOk ? (cost > 0 ? fmtMoney(cost) : '切换') : '声望不足'}</button>}
                  </div>
                  <div className="tiny muted" style={{ marginTop: 2 }}>{p.desc}</div>
                </div>
              );
            })}
          </div>
        </div>
        <div className="card">
          <div className="card-title">🛒 网购 / 官网 D2C 电商</div>
          <div className="col" style={{ gap: 6 }}>
            {ECOMMERCE.map((e) => {
              const on = curE.id === e.id; const cost = Math.round(e.upfrontBase * scale); const fameOk = s.label.fame >= e.minFame;
              return (
                <div key={e.id} style={{ background: 'var(--card-2)', borderRadius: 9, padding: '8px 11px' }}>
                  <div className="row wrap between" style={{ gap: 6 }}>
                    <span><b>{e.icon} {e.name}</b> {on && <span className="chip green">当前</span>} <span className="chip">D2C ×{e.webStoreMult}</span>{e.minFame > 0 && <span className="chip">声望 ≥{e.minFame}</span>}</span>
                    {!on && <button className="btn tiny primary" disabled={busy || !fameOk || s.label.cash < cost || cd('ecommerce') > 0} onClick={() => act('ecommerce', e.id, e.name, cost)}>{cd('ecommerce') > 0 ? `冷却 ${cd('ecommerce')} 周` : fameOk ? (cost > 0 ? fmtMoney(cost) : '切换') : '声望不足'}</button>}
                  </div>
                  <div className="tiny muted" style={{ marginTop: 2 }}>{e.desc}</div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
