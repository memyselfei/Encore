/* r1023：子厂牌年度规划弹窗——每年初由主理人排好，提前给老板过目（只过目，不是逐项审批；执行由厂牌全权负责） */
import React, { useMemo, useState } from 'react';
import { useStore, reportResult } from '../store';
import type { ImprintAnnualPlan } from '../game/types';
import { markImprintPlanSeenAction } from '../game/actions';
import { planProgress, currentImprintPlan } from '../game/labelplan';
import { Modal, fmtMoney } from './components';

const FOCUS_LABEL: Record<NonNullable<ImprintAnnualPlan['focus']>, string> = {
  balanced: '均衡经营', hits: '金曲导向', artistic: '艺术口碑', scouting: '新星挖掘',
};
const ROLE_LABEL = { core: '核心艺人', rising: '上升期', developing: '新人培育' } as const;
const KIND_LABEL = { single: '单曲', ep: 'EP', album: '专辑' } as const;
const STATUS_TONE: Record<string, string> = { '未立项': 'muted', '制作中': 'gold', '待发行': 'gold', '已发行': 'green', '已被老板发行': 'green' };

export function ImprintPlanModal({ imprintId, initialYear, onClose }: { imprintId: string; initialYear?: number; onClose: () => void }) {
  const state = useStore((st) => st.state);
  const { perform, toast } = useStore();
  const imp = state?.imprints.find((i) => i.id === imprintId);
  const plans = useMemo(() => [...(imp?.annualPlans ?? [])].sort((a, b) => b.year - a.year), [imp]);
  const [year, setYear] = useState<number>(initialYear ?? state?.date.year ?? 0);
  if (!state || !imp) return <Modal title="厂牌年度规划" onClose={onClose}><div className="empty">找不到该厂牌。</div></Modal>;
  const s = state;
  const plan = plans.find((p) => p.year === year) ?? currentImprintPlan(s, imp, s.date.year) ?? plans[0];
  if (!plan) return <Modal title={`${imp.name} · 年度规划`} onClose={onClose}><div className="empty">还没有年度规划：任命主理人并划入艺人后自动生成。</div></Modal>;
  const head = imp.headStaffId ? s.staff.find((x) => x.id === imp.headStaffId) : null;
  const prog = planProgress(s, plan);
  const isCurrentYear = plan.year === s.date.year;

  return (
    <Modal title={`📋 ${imp.name} · ${plan.year} 年度规划`}
      sub={`主理人 ${head?.name ?? '（空缺）'} ${head ? '★'.repeat(head.skill) : ''} · 定位「${imp.archetype}」 · ${FOCUS_LABEL[plan.focus]}${plan.seen ? ' · 已过目' : ' · 待老板过目'}`}
      icon="" size="wide" onClose={onClose}
      footer={<>
        <div className="grow small muted">老板过目不等于逐项审批——厂牌的日常经营仍由主理人全权负责；老板保留的板块厂牌不会碰。</div>
        {isCurrentYear && !plan.seen && <button className="btn primary" onClick={() => reportResult(perform((d) => markImprintPlanSeenAction(d, imp.id)))}>✅ 已过目</button>}
        <button className="btn ghost" onClick={onClose}>关闭</button>
      </>}>
      <div className="col" style={{ gap: 12 }}>
        <div className="row between wrap" style={{ gap: 8 }}>
          <div className="row wrap" style={{ gap: 6 }}>
            {plans.map((p) => (
              <button key={p.year} className={`opt-btn ${p.year === plan.year ? 'sel' : ''}`} onClick={() => setYear(p.year)}>
                {p.year} 年{p.year === s.date.year ? '（本年）' : ''}{!p.seen && p.items.length > 0 ? ' · 待过目' : ''}
              </button>
            ))}
          </div>
          <span className={`chip ${plan.seen ? 'green' : 'gold'}`}>
            {plan.seen ? `已过目${plan.seenAbsWeek != null ? ` · 第 ${plan.seenAbsWeek} 周` : ''}` : '待老板过目'}
          </span>
        </div>

        <div className="notice blue small" style={{ lineHeight: 1.65 }}>
          <b>{plan.headline}</b>
          <div style={{ marginTop: 4 }}>
            规划预算约 <b>{fmtMoney(plan.budget, false)}</b> · 发片档 {prog.planned} 个（已立项 {prog.started} · 已发行 {prog.released}） · 提交于 {plan.year} 年第 {plan.createdWeek} 周
            {plan.source === 'roster_change' ? ' · 年中因阵容 / 权限变化已重排' : plan.source === 'label_created' ? ' · 厂牌创立时制定' : ''}
          </div>
        </div>

        {(imp.signings ?? []).filter((x) => x.year === plan.year).length > 0 && (
          <div className="notice gold small" style={{ lineHeight: 1.65 }}>
            <b>🎤 主理人本年度自主签下的新人</b>（在预算与编制内全权决定，无需老板逐人审批；签下后自动纳入规划并重排）：
            {(imp.signings ?? []).filter((x) => x.year === plan.year).map((x) => (
              <div key={x.artistId} style={{ marginTop: 3 }}>· 第 {x.week} 周签下 <b>{x.artistName}</b> · 预付金 {fmtMoney(x.advance, false)} · {x.note}</div>
            ))}
          </div>
        )}
        {plan.items.length === 0 && <div className="empty">该厂牌当前没有旗下艺人。把艺人划入后会按需补充规划并重新提醒过目；空厂牌有主理人时，主理人会在预算内自主签人补员。</div>}

        {plan.items.map((it) => {
          const a = s.artists.find((x) => x.id === it.artistId);
          const slotRows = prog.slots.filter((x) => it.slots.some((sl) => sl.id === x.slot.id));
          return (
            <div key={it.artistId} className="card flat" style={{ padding: 12 }}>
              <div className="row between wrap" style={{ gap: 6 }}>
                <div className="row wrap" style={{ gap: 6 }}>
                  <b style={{ fontSize: 14.5 }}>{it.artistName}</b>
                  <span className="chip">{ROLE_LABEL[it.role]}</span>
                  {a && <span className="tiny muted">{a.age} 岁 · 知名度 {Math.round(a.fame)} · 粉丝 {Math.round(a.fans).toLocaleString()}</span>}
                  {a && <span className={`chip ${a.delegationPreset === 'imprint' ? 'green' : 'gold'}`}>{a.delegationPreset === 'imprint' ? '厂牌全权' : '部分板块老板保留'}</span>}
                </div>
                <button className="btn tiny" onClick={() => { onClose(); useStore.getState().openModal({ type: 'artist', artistId: it.artistId, tab: 'overview' }); }}>看艺人档案</button>
              </div>
              <div className="small" style={{ marginTop: 6, lineHeight: 1.6 }}>{it.angle}</div>
              {it.bossReserved.length > 0 && (
                <div className="notice gold tiny" style={{ marginTop: 6 }}>
                  🔒 老板亲自保留：<b>{it.bossReserved.join('、')}</b>。厂牌不会越权代做这些板块{it.bossReserved.includes('发片与打单节奏') ? '；制作完成的规划项目会停在待发行，等老板在制作 / 发行向导里亲自操作' : ''}。
                </div>
              )}
              {slotRows.length > 0 && (
                <div style={{ marginTop: 8 }}>
                  <div className="tiny muted" style={{ marginBottom: 3 }}>发片档期（主理人按规划类型 / 目标周 / 单档预算执行；档期会因在制项目、现金与艺人状态微调）</div>
                  <div className="grid" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 6 }}>
                    {slotRows.map(({ slot, status, projectId }) => (
                      <div key={slot.id} className="row between" style={{ gap: 6, padding: '6px 8px', borderRadius: 8, background: 'rgba(120,100,70,.06)' }}>
                        <div>
                          <div className="small"><b>第 {slot.targetWeek} 周</b> · {KIND_LABEL[slot.kind]} <span className="tiny muted">· 预算上限 {fmtMoney(slot.budget, false)}</span></div>
                          <div className="tiny muted">{slot.note}</div>
                        </div>
                        <span className={`chip ${STATUS_TONE[status] === 'green' ? 'green' : STATUS_TONE[status] === 'gold' ? 'gold' : ''}`}>{status}{projectId ? ' · 有企划' : ''}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {slotRows.length === 0 && (
                <div className="tiny muted" style={{ marginTop: 6 }}>今年不排新的发片档期（经纪约 / 在制项目占档 / 无制作档）。</div>
              )}
              <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 8 }}>
                <div className="tiny" style={{ lineHeight: 1.55 }}><b>🎫 巡演：</b>{it.tourPlan.note}</div>
                <div className="tiny" style={{ lineHeight: 1.55 }}><b>📣 宣传 / 粉圈：</b>{it.promoPlan}</div>
              </div>
              {it.managerNote && <div className="tiny muted" style={{ marginTop: 6, lineHeight: 1.55 }}>主理人备注：{it.managerNote}</div>}
            </div>
          );
        })}

        <div className="card flat" style={{ padding: 12 }}>
          <div className="card-title" style={{ fontSize: 14 }}>规划说明</div>
          {plan.notes.map((n, i) => <div key={i} className="tiny muted" style={{ lineHeight: 1.6 }}>· {n}</div>)}
        </div>
      </div>
    </Modal>
  );
}