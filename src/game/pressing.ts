/* 唱片制造与库存台账：首批量 → 每周实体库存扣减 → 缺货欠货/流失 → 追单（交期随制造体量缩短）→ 库存积压 → 清仓特卖/下架处理
 * 与公司「制造外包」体量等级、渠道与供应链总监、体量议价联动。
 */
import type { FormatId, GameState, Release } from './types';
import { clamp, type Rng } from './rng';
import { dollarScale } from './eras';
import { news } from './releases';
import { mfgDef, mfgUnitCostMult } from './companyplus';

const PHYS: FormatId[] = ['rpm78', 'vinyl45', 'cassingle', 'cdsingle', 'vinylSingle', 'vinylLP', 'cassetteAlbum', 'cdAlbum', 'cdvd'];
function isPhys(f: FormatId): boolean { return PHYS.includes(f); }

/** 首周结算后初始化首批量：按首周实体需求 × 备货系数（一定比例作为库存结转到后续周） */
export function initFirstPressing(s: GameState, release: Release, firstWeekPhysical: number): void {
  const factor = release.kind === 'single' ? 1.2 : release.category === 'dvd' ? 0.95 : 1.36;
  const initialStock = Math.max(200, Math.round(firstWeekPhysical * factor / 50) * 50);
  release.pressing = {
    initialStock, stock: Math.max(0, initialStock - Math.round(firstWeekPhysical)), backorder: 0, pendingQty: 0, backorderWeeks: 0,
    totalOrdered: initialStock, totalLost: 0, stockoutWeeks: 0, clearance: false, clearanceWeeksLeft: 0, createdAtAbsWeek: s.date.absWeek,
  };
}

export interface PressingCapInput { formatId: FormatId; units: number; revenue: number; cost: number }
/** 在 releases.ts 周结算里对实体销量套用库存上限：缺货部分转为欠货/流失，并等比缩减实体单位、收入与成本 */
export function pressingCap(release: Release, formats: PressingCapInput[], physicalUnits: number): { physicalUnits: number; salesDelta: number; mfgDelta: number; ratio: number } {
  const press = release.pressing;
  if (!press || physicalUnits <= 0) return { physicalUnits, salesDelta: 0, mfgDelta: 0, ratio: 1 };
  const sold = Math.min(physicalUnits, press.stock);
  let salesDelta = 0, mfgDelta = 0, ratio = 1;
  if (sold < physicalUnits) {
    const unfilled = physicalUnits - sold;
    const clearing = press.clearance && (press.clearanceWeeksLeft ?? 0) > 0;
    const backlogAdd = clearing ? 0 : Math.round(Math.min(unfilled, sold * 0.5 + unfilled * 0.3));
    press.backorder = (press.backorder ?? 0) + backlogAdd;
    press.totalLost = (press.totalLost ?? 0) + Math.round(unfilled - backlogAdd);
    press.stockoutWeeks = (press.stockoutWeeks ?? 0) + 1;
    ratio = sold / physicalUnits;
    for (const fm of formats) {
      if (!isPhys(fm.formatId)) continue;
      salesDelta -= fm.revenue * (1 - ratio);
      mfgDelta -= fm.cost * (1 - ratio);
      fm.units *= ratio; fm.revenue *= ratio; fm.cost *= ratio;
    }
  }
  press.stock = Math.max(0, press.stock - sold);
  return { physicalUnits: sold, salesDelta, mfgDelta, ratio };
}

function restockLeadWeeks(s: GameState, rng: Rng): number {
  const lv = mfgDef(s).level;
  if (lv >= 3) return 1;
  if (lv >= 1) return rng.chance(0.55) ? 1 : 2;
  return rng.chance(0.45) ? 2 : 3;
}

function restockCost(s: GameState, qty: number): number {
  return Math.round(qty * 2.4 * dollarScale(s.date.year) * mfgUnitCostMult(s));
}

/** 手动追单：qtyMode='half' 追首批量的一半 / 'full' 追一批完整首批量 / 'custom' 指定数量 */
export function pressingOrder(d: GameState, releaseId: string, qtyMode: 'half' | 'full' | 'custom', customQty?: number): { ok: boolean; error?: string; message?: string } {
  const rel = d.releases.find((r) => r.id === releaseId);
  if (!rel || !rel.launched) return { ok: false, error: '作品尚未发行或没有实体库存台账' };
  const press = rel.pressing;
  if (!press) return { ok: false, error: '这张作品没有实体版本（无库存台账）' };
  if (press.clearance) return { ok: false, error: '正在清仓特卖中，不能再追单' };
  if ((press.pendingQty ?? 0) > 0) return { ok: false, error: `已有一笔 ${press.pendingQty.toLocaleString()} 张的追单在途（剩 ${press.backorderWeeks} 周到货）` };
  const raw = qtyMode === 'half' ? Math.round(press.initialStock * 0.5) : qtyMode === 'full' ? press.initialStock : Math.round(customQty ?? press.initialStock * 0.5);
  const qty = clamp(Math.round(raw / 50) * 50, 100, 500000);
  const cost = restockCost(d, qty);
  if (d.label.cash < cost) return { ok: false, error: `现金不足：追单 ${qty.toLocaleString()} 张需要 $${cost.toLocaleString()}` };
  d.label.cash -= cost; d.label.totalCosts += cost; rel.totalCost += cost;
  press.pendingQty = qty; press.backorderWeeks = 1; press.totalOrdered += qty;
  news(d, `🏭 追单排产：《${rel.title}》加印 ${qty.toLocaleString()} 张`, 'money', `向代工厂追加订单（花费 $${cost.toLocaleString()}）：预计 1 周后到货入库，可缓解缺货欠货。`, 'player', '🏭');
  void d;
  return { ok: true, message: `已追单 ${qty.toLocaleString()} 张（花费 $${cost.toLocaleString()}），1 周后到货。` };
}

/** 清仓特卖：剩余库存 3 周特卖（销量 ×1.35、缺货不再欠货），卖不完的下架处理 */
export function clearanceStock(d: GameState, releaseId: string): { ok: boolean; error?: string; message?: string } {
  const rel = d.releases.find((r) => r.id === releaseId);
  const press = rel?.pressing;
  if (!rel || !press) return { ok: false, error: '没有实体库存台账' };
  if (press.clearance) return { ok: false, error: '已经在清仓特卖中' };
  if (press.stock <= 0 && (press.pendingQty ?? 0) <= 0) return { ok: false, error: '没有剩余库存，无需清仓' };
  if (d.date.absWeek - rel.releaseAbsWeek < 4) return { ok: false, error: '发行满 4 周后才能开启清仓特卖' };
  press.clearance = true; press.clearanceWeeksLeft = 3;
  rel.salesBoost = { weeksLeft: 3, mult: 1.35, label: '清仓特卖' };
  rel.discount = { pct: 35, weeksLeft: 3, totalWeeks: 3 };
  news(d, `🏷️ 《${rel.title}》开启清仓特卖（3 周）`, 'info', `剩余库存 ${press.stock.toLocaleString()} 张${press.pendingQty ? ` + 在途 ${press.pendingQty.toLocaleString()} 张` : ''} 以 35% 折扣 + 清仓热度特卖 3 周：销量 ×1.35，缺货不再欠货；3 周后未售完的库存做下架/销毁处理。`, 'player', '🏷️');
  return { ok: true, message: `清仓特卖已开启：剩余 ${press.stock.toLocaleString()} 张库存 3 周内 35% 折扣 + 销量 ×1.35。` };
}

/** 每周库存维护：到货入库、自动追单（交期随制造体量）、欠货流失、清仓倒计时与积压下架 */
export function processPressing(s: GameState, rng: Rng): void {
  const absWeek = s.date.absWeek;
  const year = s.date.year;
  for (const rel of s.releases) {
    const press = rel.pressing;
    if (!press || !rel.launched) continue;
    const age = absWeek - rel.releaseAbsWeek;
    // 1) 清仓倒计时
    if (press.clearance) {
      press.clearanceWeeksLeft = (press.clearanceWeeksLeft ?? 0) - 1;
      if (press.clearanceWeeksLeft <= 0) {
        const leftover = press.stock;
        press.stock = 0; press.clearance = false; press.clearanceWeeksLeft = 0;
        if (leftover > 0) news(s, `📦 《${rel.title}》清仓结束：剩余 ${leftover.toLocaleString()} 张下架处理`, 'info', `3 周清仓特卖后仍有 ${leftover.toLocaleString()} 张未售出，转为下架/销毁处理，库存清零。`, 'player', '📦');
      }
    }
    // 2) 追单到货
    if ((press.pendingQty ?? 0) > 0) {
      press.backorderWeeks = (press.backorderWeeks ?? 0) - 1;
      if (press.backorderWeeks <= 0) {
        press.stock += press.pendingQty;
        news(s, `📦 《${rel.title}》追单到货 ${press.pendingQty.toLocaleString()} 张`, 'good', `代工厂交付追单 ${press.pendingQty.toLocaleString()} 张，库存回到 ${press.stock.toLocaleString()} 张。`, 'player', '📦');
        press.pendingQty = 0; press.backorderWeeks = 0; press.backorder = 0;
      }
    }
    // 3) 欠货老化：迟迟不追单，欠货需求逐周流失
    if (!press.clearance && (press.backorder ?? 0) > 0 && (press.pendingQty ?? 0) <= 0) {
      press.backorder = Math.round(press.backorder * 0.8);
    }
    // 4) 自动追单（体量越高交期越短）
    if (!press.clearance && (press.pendingQty ?? 0) <= 0 && age <= 78 && rel.heat > 4 && ((press.backorder ?? 0) > 0 || press.stock <= press.initialStock * 0.12)) {
      const qty = clamp(Math.round(Math.max((press.backorder ?? 0) * 1.15 + press.initialStock * 0.45, 500) / 50) * 50, 100, 300000);
      const cost = restockCost(s, qty);
      if (s.label.cash > cost * 1.3) {
        const lead = restockLeadWeeks(s, rng);
        s.label.cash -= cost; s.label.totalCosts += cost; rel.totalCost += cost;
        press.pendingQty = qty; press.backorderWeeks = lead; press.totalOrdered += qty;
        news(s, `🏭 库存告急：《${rel.title}》自动追单 ${qty.toLocaleString()} 张（交期 ${lead} 周）`, 'info', `首批 ${press.initialStock.toLocaleString()} 张几乎售罄${(press.backorder ?? 0) > 0 ? `、欠货 ${(press.backorder ?? 0).toLocaleString()} 张` : ''}；代工厂加印 ${qty.toLocaleString()} 张（$ ${cost.toLocaleString()}），按当前制造体量「${mfgDef(s).name}」交期约 ${lead} 周。在到货前仍会继续缺货流失销量——手动追单更快，升级制造外包可缩短交期。`.replace('$ ', '$'), 'player', '🏭');
      }
    }
    // 5) 长期滞销积压提醒（每张作品只在积压严重时提醒一次）
    if (!press.clearance && age > 40 && press.stock > press.initialStock * 0.6 && press.stock > 500 && !press.overstockWarned) {
      press.overstockWarned = true;
      news(s, `📦 《${rel.title}》库存积压`, 'info', `发行 ${age} 周后仓库仍压着 ${press.stock.toLocaleString()} 张（首批 ${press.initialStock.toLocaleString()} 张的 ${Math.round(press.stock / press.initialStock * 100)}%）：可考虑开启「清仓特卖」回笼现金、避免仓储与跌价损失。`, 'player', '📦');
    }
    void year;
  }
}
