import { GameState, RoleId, SalesPlan } from './types';

export function roleEnabled(s: GameState, role: RoleId): boolean {
  const a = s.automation;
  const st = s.staff.find((x) => x.role === role && x.enabled);
  if (!st) return !!s.automation.masterAutopilot;
  let flag = false;
  switch (role) {
    case 'manager': flag = a.managerEnabled; break;
    case 'booking': flag = a.bookingEnabled; break;
    case 'live': flag = a.liveEnabled; break;
    case 'promo': flag = a.promoEnabled; break;
    case 'production': flag = a.productionEnabled; break;
    case 'release': flag = a.releaseEnabled; break;
    case 'finance': flag = a.financeEnabled; break;
    case 'head': flag = true; break;
    case 'ar': flag = true; break;
    case 'supply': flag = true; break;
  }
  if (!flag) return false;
  return true;
}

/** 非管理岗位可多人协作：主责取星级最高者，其余在岗同岗员工提供团队协作加成（每星 +0.16，合计上限 +2.5 星） */
const TEAM_BONUS_ROLES: Partial<Record<RoleId, boolean>> = { booking: true, live: true, promo: true, production: true, release: true, finance: true, ar: true, supply: true };
const TEAM_UNIT = 0.16;
const TEAM_CAP = 2.5;

export interface RoleTeamInfo { count: number; lead: import('./types').StaffMember | null; bonus: number; effectiveSkill: number }

/** 某岗位在岗团队：人数、主责、协作加成与等效星级 */
export function roleTeamInfo(s: GameState, role: RoleId): RoleTeamInfo {
  const team = !!TEAM_BONUS_ROLES[role];
  let lead: import('./types').StaffMember | null = null;
  let rawBonus = 0;
  let count = 0;
  for (const st of s.staff) {
    if (st.role !== role || !st.enabled) continue;
    count += 1;
    if (!lead) { lead = st; continue; }
    if (!team) continue;
    if (st.skill > lead.skill) { rawBonus += lead.skill * TEAM_UNIT; lead = st; }
    else rawBonus += st.skill * TEAM_UNIT;
  }
  const bonus = Math.min(TEAM_CAP, rawBonus);
  return { count, lead, bonus, effectiveSkill: lead ? lead.skill + bonus : 0 };
}

export function roleStaff(s: GameState, role: RoleId) {
  const info = roleTeamInfo(s, role);
  if (!info.lead) return null;
  if (info.bonus <= 0) return info.lead;
  // 返回聚合视图（不修改存档里的员工对象；调用方只读取技能/姓名等字段）
  return { ...info.lead, skill: info.effectiveSkill };
}

export type { SalesPlan };
