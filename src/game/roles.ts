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

export function roleStaff(s: GameState, role: RoleId) {
  return s.staff.find((x) => x.role === role && x.enabled) ?? null;
}

export type { SalesPlan };
