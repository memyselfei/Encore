/* 公司深化面板：制造外包与体量议价 / 美国偶像式选秀 */
import React, { useState } from 'react';
import { useStore, reportResult } from '../store';
import { MFG_LEVELS, MFG_REGIONS, mfgDef, mfgUnitCostMult, mfgSetupFee, mfgRegionCapacities, mfgRegionCapacity, mfgWeeklyCapacity, mfgMonthlyCapacity, mfgUpgradeStatus, IDOL_BUDGETS, IDOL_TRAINING, idolStore } from '../game/companyplus';
import { upgradeManufacturingAction, startIdolShowAction, signChannelDealAction, trainIdolGraduateAction, sendGraduateToScoutAction } from '../game/actions';
import { DISTRIBUTORS, PLATFORMS, ECOMMERCE, currentDistributor, currentPlatform, currentEcommerce, distributorNetMult, SELF_NET_MULT } from '../game/channeldeals';
import { dollarScale } from '../game/eras';
import { roleStaff } from '../game/roles';
import { GENRE_MAP } from '../game/genres';
import { Avatar, Bar, fmtMoney, fmtNum } from './components';
import { companyLifetimeUnits } from '../game/releases';

export function ManufacturingPanel() {
  const { state, perform } = useStore();
  const s = state!;
  const cur = mfgDef(s);
  const next = MFG_LEVELS[cur.level + 1];
  const supply = roleStaff(s, 'supply');
  const act = (fn: (d: any) => any) => { reportResult(perform((d) => fn(d) as any)); };
  const regions = mfgRegionCapacities(s);
  // 含供应链总监加成的实际周产能（与 mfgWeeklyCapacity 同口径，逐厂区取整）
  const capWithSupply = (lv: typeof cur) => MFG_REGIONS.reduce((t, r) => t + Math.round(lv.capacity[r.id] * (1 + (supply?.skill ?? 0) * 0.04)), 0);
  const scaleNow = dollarScale(s.date.year);
  const capWan = (v: number) => v >= 10000 ? `${(v / 10000).toFixed(v % 10000 === 0 ? 0 : 1)} 万` : v.toLocaleString();
  return (
    <div className="col" style={{ gap: 14 }}>
      <div className="card">
        <div className="card-title">🏭 全球制造网络与体量议价 <span className="more">制造不是只有美国一家工厂：7 个厂区每周各有实体产能，所有品类（单曲 / 黑胶 / CD / 磁带 / 专辑 / DVD）共用产线</span></div>
        <div className="grid g4">
          <div className="kpi"><div className="k">当前制造体量</div><div className="v" style={{ fontSize: 18 }}>Lv.{cur.level} {cur.name}</div><div className="s">{cur.desc}</div></div>
          <div className="kpi"><div className="k">全球每周实体产能</div><div className="v">{fmtNum(mfgWeeklyCapacity(s))} 张/周</div><div className="s">月产约 {fmtNum(mfgMonthlyCapacity(s))} 张（{supply ? `供应链总监 ${supply.name} ★${supply.skill} 协调 +${supply.skill * 4}%` : '雇佣供应链总监每星 +4%'}）</div></div>
          <div className="kpi"><div className="k">实体代工单价倍率</div><div className="v">×{mfgUnitCostMult(s).toFixed(3)}</div><div className="s">等级 ×{cur.unitCostMult.toFixed(2)}{supply ? ` · 供应链总监再降 ${(supply.skill * 1.5).toFixed(1)}%` : ' · 雇佣供应链总监可再降单价'}</div></div>
          <div className="kpi"><div className="k">每批次开机 / 排产费</div><div className="v">{fmtMoney(mfgSetupFee(s))}</div><div className="s">首批与每次补货批次各收一次；公司全球累计销量（美国 + 海外各地区）{fmtNum(companyLifetimeUnits(s))} 张决定升级门槛</div></div>
        </div>

        <div className="section-label">🌐 当前 Lv.{cur.level} 各厂区周产能（张/周 · 所有实体品类共用）</div>
        <div style={{ overflowX: 'auto' }}>
          <table className="plain">
            <thead><tr><th>厂区</th><th className="right">每周产能（当前）</th><th className="right">月产约</th>{next && <th className="right">升级 Lv.{next.level} 后</th>}</tr></thead>
            <tbody>
              {regions.map((r) => (
                <tr key={r.id}>
                  <td><b>{r.flag} {r.name}</b></td>
                  <td className="right mono b">{fmtNum(r.weekly)} 张/周</td>
                  <td className="right mono">{fmtNum(r.monthly)} 张</td>
                  {next && <td className="right mono" style={{ color: 'var(--good)' }}>{fmtNum(Math.round(next.capacity[r.id] * (1 + (supply?.skill ?? 0) * 0.04)))} 张/周</td>}
                </tr>
              ))}
              <tr className="mine">
                <td><b>全球合计</b></td>
                <td className="right mono b">{fmtNum(mfgWeeklyCapacity(s))} 张/周</td>
                <td className="right mono b">{fmtNum(mfgMonthlyCapacity(s))} 张</td>
                {next && <td className="right mono b">{fmtNum(capWithSupply(next))} 张/周</td>}
              </tr>
            </tbody>
          </table>
        </div>
        <div className="notice small" style={{ marginTop: 8 }}>
          📌 <b>产能规则：</b>所有在产作品（单曲 / 黑胶 / CD / 磁带 / 专辑 / DVD）以及「提前攒货」的预订单，共用这张全球工厂网络的每周总产能；多个作品同时在途时按在途量比例公平分配每周交付。缺口靠<b>提前攒货</b>补：在「筹备发行」向导里自定首批压片量并选择提前攒货周数（发行前就能逐周用产能攒货），必要时在作品页追加急单；平时补货由 AI 库存管家 / 供应链总监按「周需求 × 自动补货倍数」自动排产，不用手动盯。例：Lv.1 美国 20 万/周 + 英国 10 万/周 + 欧洲/日本/韩国/拉美/澳新 = 全球 59 万/周；想稳定供应 Billboard 200 冠军级专辑（首周数十万张）请提前攒货或升级体量。
        </div>
      </div>
      <div className="card">
        <div className="card-title">📈 体量等级与升级</div>
        <div className="col" style={{ gap: 6 }}>
          {MFG_LEVELS.map((lv) => {
            const unlocked = lv.level <= cur.level;
            const isNext = lv.level === cur.level + 1;
            const st = mfgUpgradeStatus(s, lv);
            const cost = st.cost;
            return (
              <div key={lv.level} className="row wrap between" style={{ gap: 8, background: 'var(--card-2)', borderRadius: 9, padding: '8px 11px', opacity: lv.level > cur.level + 1 ? 0.55 : 1 }}>
                <div className="grow" style={{ minWidth: 240 }}>
                  <b>Lv.{lv.level} {lv.name}</b> <span className="chip gold">全球 {capWan(capWithSupply(lv))} 张/周</span> <span className="chip">🇺🇸 美国 {capWan(lv.capacity.us)}/周</span> <span className="chip">🇬🇧 英国 {capWan(lv.capacity.uk)}/周</span> <span className="chip">单价 ×{lv.unitCostMult}</span> <span className="chip">开机费 {fmtMoney(Math.round(lv.setupBase * scaleNow))}</span> {unlocked && <span className="chip green">已解锁</span>}
                  <div className="tiny muted" style={{ marginTop: 2 }}>{lv.desc} 需要全球累计销量 ≥ {fmtNum(lv.minUnits)} 张（含海外）。{isNext && !st.unitsOk ? ` 当前 ${st.lifeUnits.toLocaleString()} 张，还差 ${st.unitShort.toLocaleString()} 张。` : ''}</div>
                </div>
                {isNext && (
                  <div className="col" style={{ gap: 4, alignItems: 'flex-end', maxWidth: 360 }}>
                    <button className="btn small primary" disabled={!st.unitsOk || !st.cashOk} title={st.reason || '条件已满足，可签约升级'} onClick={() => { if (confirm(`投入 ${fmtMoney(cost, false)} 升级全球制造网络为「${lv.name}」？升级后全球周产能 ${fmtNum(capWithSupply(lv))} 张（美国 ${fmtNum(Math.round(lv.capacity.us * (1 + (supply?.skill ?? 0) * 0.04)))} / 英国 ${fmtNum(Math.round(lv.capacity.uk * (1 + (supply?.skill ?? 0) * 0.04)))} 张/周），单价 ×${lv.unitCostMult}、开机费 ${fmtMoney(Math.round(lv.setupBase * scaleNow))}。`)) act((d) => upgradeManufacturingAction(d)); }}>
                      {!st.unitsOk ? `销量不足（差 ${st.unitShort.toLocaleString()} 张）` : !st.cashOk ? `现金不足（差 ${fmtMoney(st.cashShort, false)}）` : `签约升级（${fmtMoney(cost, false)}）`}
                    </button>
                    <div className="tiny muted" style={{ textAlign: 'right' }}>
                      全球累计销量 {st.lifeUnits.toLocaleString()} / {lv.minUnits.toLocaleString()} 张 · 现金 {fmtMoney(s.label.cash, false)} / 需 {fmtMoney(cost, false)}
                    </div>
                    {st.reason && <div className="tiny" style={{ color: 'var(--warn-text)', textAlign: 'right' }}>{st.reason}</div>}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        {!next && <div className="notice small" style={{ marginTop: 8 }}>🏆 已达最高体量等级「全球供应链巨头」：全球周产能 {fmtNum(mfgWeeklyCapacity(s))} 张、代工单价 ×{mfgUnitCostMult(s).toFixed(3)}、每批次开机费 {fmtMoney(mfgSetupFee(s))}；无需再升级。</div>}
        <div className="tiny muted" style={{ marginTop: 6 }}>升级投入按年代通胀调整（2020 美元基准：Lv.1 $125,000；Lv.2 $400,000；Lv.3 $1,200,000；Lv.4 $3,500,000；Lv.5 $9,000,000；当前第 {s.date.year} 年系数 ×{scaleNow.toFixed(2)}）。全球累计销量统计美国 + 海外各地区实销；费用不足或销量不足时按钮会直接写明差额，不再出现“点了没反应/差 0 张”的情况。升级入口：公司与财务 → 🏭 制造与渠道 → 全球制造网络。</div>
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
  const scale = dollarScale(s.date.year); // r40 修复：此前写死 1，显示/确认金额与实际扣款（按年代通胀）不一致
  const upfrontCost = Math.round(def.upfrontBase * scale);
  const weeklyCostNow = Math.round(def.weeklyBase * scale);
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
                  {b.name} · 先期 {fmtMoney(Math.round(b.upfrontBase * scale))} + 每周 {fmtMoney(Math.round(b.weeklyBase * scale))} · {b.contestants} 位选手
                </button>
              ))}
              <button className="btn primary" disabled={s.date.absWeek < st.cooldownUntilAbsWeek || s.label.cash < upfrontCost} title={s.date.absWeek < st.cooldownUntilAbsWeek ? `休赛期还需 ${st.cooldownUntilAbsWeek - s.date.absWeek} 周` : s.label.cash < upfrontCost ? `现金不足：先期投入需要 ${fmtMoney(upfrontCost, false)}` : ''} onClick={() => { if (confirm(`举办第 ${st.nextSeason} 季《${def.name}》？先期投入 ${fmtMoney(upfrontCost, false)}，每周 ${fmtMoney(weeklyCostNow, false)}，共 8 周（合计约 ${fmtMoney(upfrontCost + weeklyCostNow * 8, false)}）。`)) act((d) => startIdolShowAction(d, budget)); }}>{s.date.absWeek < st.cooldownUntilAbsWeek ? `休赛期（还需 ${st.cooldownUntilAbsWeek - s.date.absWeek} 周）` : s.label.cash < upfrontCost ? `现金不足（需 ${fmtMoney(upfrontCost, false)}）` : `🎬 启动第 ${st.nextSeason} 季选秀`}</button>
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
  const year = s.date.year;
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
        <div className="card-title">🔌 渠道与平台合约（公司级渠道） <span className="more">实体经销商 / 流媒体平台 / 网购电商 · 用分成换铺货与曝光，合约对全部在售作品生效</span></div>
        <div className="notice small">
          当前（{year} 年）：<b>经销商</b> {curD.icon} {curD.name}——实体需求 ×{curD.physicalDemand}、抽成 {Math.round(curD.share * 100)}%，实体净收入约 <b>×{distributorNetMult(curD).toFixed(2)}</b>（自主铺货基准 ×{SELF_NET_MULT.toFixed(2)}）｜ <b>流媒体/数字</b> {curP.icon} {curP.name}（流媒体收入 ×{curP.streamRevMult}）｜ <b>电商/D2C</b> {curE.icon} {curE.name}（官网 D2C 作品销量 ×{curE.webStoreMult}）。
          <div style={{ marginTop: 4 }}>📌 <b>两套渠道不要混淆：</b>这里是<b>公司级渠道合约</b>（影响所有作品的分成/需求）；每个作品发行时在「筹备发行 → 渠道」里勾选的是<b>单作品零售/流媒体渠道</b>（决定该作品进哪些唱片店/平台，未勾选的渠道不铺货）。流媒体与数字分发协议只在对应年代出现：独立数字分发 2005+、主流 DSP 推荐位 2010+、全球平台战略合作 2015+；电商旗舰店 2004+、全渠道新零售 2018+。</div>
        </div>
      </div>
      <div className="card">
        <div className="card-title">🚚 实体经销商（影响全部实体格式：黑胶 / CD / 卡带 / 实体单曲 / DVD；净收入 = 实体需求 × (1 − 抽成)）</div>
        <div className="col" style={{ gap: 6 }}>
          {DISTRIBUTORS.map((d) => {
            const on = curD.id === d.id; const cost = Math.round(d.upfrontBase * scale); const unitsOk = companyLifetimeUnits(s) >= d.minUnits;
            const eraOk = year >= d.from;
            const net = distributorNetMult(d);
            const gainPct = Math.round((net / SELF_NET_MULT - 1) * 100);
            return (
              <div key={d.id} className="row wrap between" style={{ gap: 8, background: 'var(--card-2)', borderRadius: 9, padding: '8px 11px', opacity: eraOk ? 1 : 0.55 }}>
                <div className="grow" style={{ minWidth: 240 }}>
                  <b>{d.icon} {d.name}</b> {on && <span className="chip green">当前</span>} <span className={`chip ${net > SELF_NET_MULT ? 'gold' : ''}`}>实体净收入 ×{net.toFixed(2)}{d.id !== 'self' ? `（比自主铺货 ${gainPct >= 0 ? '+' : ''}${gainPct}%）` : '（基准）'}</span> <span className="chip">需求 ×{d.physicalDemand}</span> <span className="chip">抽成 {Math.round(d.share * 100)}%</span> {d.minUnits > 0 && <span className="chip">需累计销量 {fmtNum(d.minUnits)}</span>} {d.from > 1950 && <span className={`chip ${eraOk ? 'blue' : 'red'}`}>{eraOk ? `${d.from} 年起可用` : `${d.from} 年才出现`}</span>}
                  <div className="tiny muted" style={{ marginTop: 2 }}>{d.desc}</div>
                </div>
                {!on && <button className="btn small primary" disabled={busy || !unitsOk || !eraOk || s.label.cash < cost || cd('distributor') > 0} onClick={() => act('distributor', d.id, d.name, cost)}>{!eraOk ? `${d.from} 年开放` : cd('distributor') > 0 ? `冷却 ${cd('distributor')} 周` : !unitsOk ? '销量不足' : cost > 0 ? `签约（${fmtMoney(cost)}）` : '切换'}</button>}
              </div>
            );
          })}
        </div>
      </div>
      <div className="grid g2" style={{ gap: 12 }}>
        <div className="card">
          <div className="card-title">🎧 流媒体 / 数字分发平台合作 <span className="tiny muted" style={{ fontWeight: 400 }}>· 2005 年起陆续出现</span></div>
          <div className="col" style={{ gap: 6 }}>
            {PLATFORMS.map((p) => {
              const on = curP.id === p.id; const cost = Math.round(p.upfrontBase * scale); const fameOk = s.label.fame >= p.minFame;
              const eraOk = year >= p.from;
              return (
                <div key={p.id} style={{ background: 'var(--card-2)', borderRadius: 9, padding: '8px 11px', opacity: eraOk ? 1 : 0.55 }}>
                  <div className="row wrap between" style={{ gap: 6 }}>
                    <span><b>{p.icon} {p.name}</b> {on && <span className="chip green">当前</span>} <span className="chip">流媒体收入 ×{p.streamRevMult}</span>{p.minFame > 0 && <span className="chip">声望 ≥{p.minFame}</span>} {p.from > 1950 && <span className={`chip ${eraOk ? 'blue' : 'red'}`}>{eraOk ? `${p.from} 年起可用` : `${p.from} 年才出现`}</span>}</span>
                    {!on && <button className="btn tiny primary" disabled={busy || !fameOk || !eraOk || s.label.cash < cost || cd('platform') > 0} onClick={() => act('platform', p.id, p.name, cost)}>{!eraOk ? `${p.from} 年开放` : cd('platform') > 0 ? `冷却 ${cd('platform')} 周` : !fameOk ? '声望不足' : cost > 0 ? fmtMoney(cost) : '切换'}</button>}
                  </div>
                  <div className="tiny muted" style={{ marginTop: 2 }}>{p.desc}</div>
                </div>
              );
            })}
          </div>
          {year < 2005 && <div className="tiny muted" style={{ marginTop: 6 }}>当前 {year} 年：数字分发与流媒体平台协议还没诞生（2005 年起出现）——这个年代先把实体经销商与电台/电视宣发做好。</div>}
        </div>
        <div className="card">
          <div className="card-title">🛒 网购 / 官网 D2C 电商 <span className="tiny muted" style={{ fontWeight: 400 }}>· 电商旗舰店 2004 年起、全渠道新零售 2018 年起</span></div>
          <div className="col" style={{ gap: 6 }}>
            {ECOMMERCE.map((e) => {
              const on = curE.id === e.id; const cost = Math.round(e.upfrontBase * scale); const fameOk = s.label.fame >= e.minFame;
              const eraOk = year >= e.from;
              return (
                <div key={e.id} style={{ background: 'var(--card-2)', borderRadius: 9, padding: '8px 11px', opacity: eraOk ? 1 : 0.55 }}>
                  <div className="row wrap between" style={{ gap: 6 }}>
                    <span><b>{e.icon} {e.name}</b> {on && <span className="chip green">当前</span>} <span className="chip">D2C ×{e.webStoreMult}</span>{e.minFame > 0 && <span className="chip">声望 ≥{e.minFame}</span>} {e.from > 1950 && <span className={`chip ${eraOk ? 'blue' : 'red'}`}>{eraOk ? `${e.from} 年起可用` : `${e.from} 年才出现`}</span>}</span>
                    {!on && <button className="btn tiny primary" disabled={busy || !fameOk || !eraOk || s.label.cash < cost || cd('ecommerce') > 0} onClick={() => act('ecommerce', e.id, e.name, cost)}>{!eraOk ? `${e.from} 年开放` : cd('ecommerce') > 0 ? `冷却 ${cd('ecommerce')} 周` : !fameOk ? '声望不足' : cost > 0 ? fmtMoney(cost) : '切换'}</button>}
                  </div>
                  <div className="tiny muted" style={{ marginTop: 2 }}>{e.desc}</div>
                </div>
              );
            })}
          </div>
          {year < 2004 && <div className="tiny muted" style={{ marginTop: 6 }}>当前 {year} 年：网购电商平台尚未普及（2004 年起出现）——作品发行时勾选的「官网邮购/D2C」仍是默认直营方式。</div>}
        </div>
      </div>
    </div>
  );
}
