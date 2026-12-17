/* 全品类折扣中心：单品（单曲/专辑/混音专辑/精选/特别版本/影像）+ 全店唱片 + 周边 + 官网 D2C + 捆绑 + 巡演门票 */
import React, { useState } from 'react';
import { useStore, reportResult } from '../store';
import { DISCOUNT_SCOPES, startDiscount } from '../game/discounts';
import { startDiscountAction } from '../game/actions';
import type { DiscountScope } from '../game/types';
import { releaseKindLabel } from '../game/era';
import { fmtNum } from './components';

export function DiscountPanel() {
  const { state, perform, openWork } = useStore();
  const s = state!;
  const [scope, setScope] = useState<DiscountScope>('catalog');
  const [pct, setPct] = useState(20);
  const [weeks, setWeeks] = useState(3);
  const [relId, setRelId] = useState('');
  const [relPct, setRelPct] = useState(20);
  const [relWeeks, setRelWeeks] = useState(2);
  const now = s.date.absWeek;
  const cds = s.discountCooldowns ?? {};
  const act = (fn: (d: any) => any) => { reportResult(perform((d) => fn(d) as any)); };
  const cur = DISCOUNT_SCOPES.find((x) => x.id === scope)!;
  const cdUntil = cds[scope] ?? 0;
  const activeStore = s.storeDiscounts ?? [];
  const releases = s.releases.filter((r) => r.launched && !r.soldCatalog).sort((a, b) => b.releaseAbsWeek - a.releaseAbsWeek).slice(0, 60);
  const chosen = releases.find((r) => r.id === relId) ?? releases[0];
  return (
    <div className="col" style={{ gap: 14 }}>
      <div className="card">
        <div className="card-title">🏷️ 全品类折扣中心 <span className="more">幅度 10–50% · 持续 1–8 周 · 到期进入冷却 · 弹性 ×1.6~1.7 但按折后价结算收入</span></div>
        <div className="notice small">
          所有售卖品都能打折：<b>单曲 / 专辑 / EP / 混音专辑 / 精选 / 特别版本 / 影像作品</b>（下方单品折扣）、<b>全店唱片</b>、<b>周边</b>、<b>官网 D2C</b>、<b>捆绑</b>、<b>巡演门票</b>。
          折扣会放大需求（约 ×(1 + 幅度×1.6~1.7)），但收入按折后价结算；增幅过猛会压缩利润。副作用：力度 ≥35% → 粉圈口碑下降（掉价感）；≥45% → 公众口碑下降（品牌折价）；冷却期刚过就再次打折会被吐槽“永远在促销”。
        </div>
        <div className="row wrap" style={{ gap: 6, marginTop: 8 }}>
          {DISCOUNT_SCOPES.map((sc) => {
            const on = activeStore.find((x) => x.scope === sc.id);
            const cd = (cds[sc.id] ?? 0) - now;
            return (
              <button key={sc.id} className={`btn small ${scope === sc.id ? 'dark' : ''}`} onClick={() => setScope(sc.id)}>
                {sc.icon} {sc.name}{on ? ` · 进行中 ${on.pct}%（剩 ${on.weeksLeft} 周）` : cd > 0 ? ` · 冷却 ${cd} 周` : ''}
              </button>
            );
          })}
        </div>
        <div className="notice small" style={{ marginTop: 8 }}>{cur.icon} <b>{cur.name}</b>：{cur.desc} 冷却 {cur.cooldown} 周。</div>
        <div className="row wrap" style={{ gap: 8, alignItems: 'center', marginTop: 8 }}>
          <span className="small b">幅度</span>
          <input type="range" min={10} max={50} step={5} value={pct} onChange={(e) => setPct(Number(e.target.value))} />
          <span className="chip red">{pct}% OFF</span>
          <span className="small b">持续</span>
          <div className="stepper"><button onClick={() => setWeeks(Math.max(1, weeks - 1))}>−</button><span>{weeks} 周</span><button onClick={() => setWeeks(Math.min(8, weeks + 1))}>＋</button></div>
          <span className="chip">需求约 ×{(1 + (pct / 100) * 1.6).toFixed(2)} · 实收 ×{(1 - pct / 100).toFixed(2)}</span>
          <button className="btn primary small" onClick={() => act((d) => startDiscountAction(d, { scope, pct, weeks }))}>{cur.icon} 启动「{cur.name}」</button>
        </div>
        {activeStore.length > 0 && (
          <div className="row wrap" style={{ gap: 6, marginTop: 8 }}>
            <span className="small muted">正在进行的全店类折扣：</span>
            {activeStore.map((d) => <span key={d.id} className="chip gold">{d.label} {d.pct}% · 剩 {d.weeksLeft} 周</span>)}
          </div>
        )}
      </div>

      <div className="card">
        <div className="card-title">🏷️ 单品折扣（含单曲 / 专辑 / 混音专辑 / 精选 / 特别版本 / 影像作品）</div>
        <div className="row wrap" style={{ gap: 8, alignItems: 'center' }}>
          <select className="input small" style={{ maxWidth: 360 }} value={chosen?.id ?? ''} onChange={(e) => setRelId(e.target.value)}>
            {releases.map((r) => <option key={r.id} value={r.id}>{r.title} — {r.releaseYear} · {releaseKindLabel(r)} · 销量 {fmtNum(r.totalUnits)}{r.discount && r.discount.weeksLeft > 0 ? ` · 折扣中 ${r.discount.pct}%` : ''}</option>)}
          </select>
          <span className="small b">幅度</span>
          <input type="range" min={10} max={50} step={5} value={relPct} onChange={(e) => setRelPct(Number(e.target.value))} />
          <span className="chip red">{relPct}% OFF</span>
          <span className="small b">持续</span>
          <div className="stepper"><button onClick={() => setRelWeeks(Math.max(1, relWeeks - 1))}>−</button><span>{relWeeks} 周</span><button onClick={() => setRelWeeks(Math.min(8, relWeeks + 1))}>＋</button></div>
          <button className="btn primary small" disabled={!chosen} onClick={() => { if (chosen) act((d) => startDiscountAction(d, { scope: 'release', releaseId: chosen.id, pct: relPct, weeks: relWeeks })); }}>🏷️ 给《{chosen?.title ?? '—'}》打折</button>
          {chosen && <button className="btn small ghost" onClick={() => { openWork(chosen.id); }}>打开作品页</button>}
        </div>
        <div className="row wrap" style={{ gap: 5, marginTop: 8 }}>
          {releases.filter((r) => r.discount && r.discount.weeksLeft > 0).slice(0, 24).map((r) => (
            <span key={r.id} className="chip gold">{r.title} {r.discount!.pct}% · 剩 {r.discount!.weeksLeft} 周</span>
          ))}
        </div>
        {chosen && (() => {
          const cd = (cds[`release:${chosen.id}`] ?? 0) - now;
          return (
            <div className="tiny muted" style={{ marginTop: 8 }}>
              当前选中：《{chosen.title}》· {releaseKindLabel(chosen)} · {chosen.releaseYear} 年发行 · 近期热度 {Math.round(chosen.heat)} · 累计销量 {fmtNum(chosen.totalUnits)}
              {chosen.discount && chosen.discount.weeksLeft > 0 ? ` · 折扣进行中（${chosen.discount.pct}% OFF，剩 ${chosen.discount.weeksLeft} 周）` : cd > 0 ? ` · 冷却中（还需 ${cd} 周）` : ' · 可开启折扣'}
            </div>
          );
        })()}
      </div>
    </div>
  );
}
