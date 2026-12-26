/* 唱片制造与库存台账（r29 重做，r40 加固）：
 * - 首批备货：玩家可在发行向导自定义首批压片量；留空则按首周需求自动备货（首周完整供货 + 安全库存）
 * - 周产能：Lv.0 独立小作坊全球约 17.5 万张/周（月产约 70 万张）；制造体量等级越高产能越大；供应链总监每星 +4% 排产协调
 * - 自动补货：由 AI 库存管家（或你雇佣的供应链总监）负责——按「周需求 EMA × 补货倍数」的目标水位自动排产，不磨人；
 *   补货倍数为每周需求倍数（默认单曲 2.6× / 专辑 3.0× / 影像 2.2×），玩家可在实体库存面板与发行向导自定义
 * - 多个作品共用工厂周产能，在途队列按比例公平交付
 * - 成本口径：实体单位成本随实际售出计入制造费用；每个生产批次只收一次开机/排产费，不再重复扣单位成本
 * - r40 修复：radio_first/延后上架作品在首次有实体销量的当周初始化台账并收一次开机费；已卖曲库不再占产能/自动补货；自动补货看全厂在途
 */
import type { FinanceReport, FormatId, GameState, Release } from './types';
import { clamp, type Rng } from './rng';
import { news } from './releases';
import { mfgSetupFee, mfgWeeklyCapacity } from './companyplus';
import { roleStaff } from './roles';

const PHYS: FormatId[] = ['rpm78', 'vinyl45', 'cassingle', 'cdsingle', 'vinylSingle', 'vinylLP', 'cassetteAlbum', 'cdAlbum', 'cdvd'];
function isPhys(f: FormatId): boolean { return PHYS.includes(f); }
export function hasPhysicalStockFormats(release: Release): boolean { return release.formats.some(isPhys); }

/** 默认自动补货倍数（目标库存 = 周需求 EMA × 倍数） */
export function defaultReorderMult(release: Release): number {
  // 需覆盖「下单 → 下一周末入库」的交付周期 + 需求波动：默认留足约 2–3 周需求的目标库存水位
  if (release.category === 'dvd') return 2.2;
  if (release.kind === 'single') return 2.6;
  return 3.0;
}
/** 补货倍数合法范围 */
export function clampReorderMult(v: number | undefined): number | undefined {
  if (v == null || !Number.isFinite(v)) return undefined;
  return Math.round(clamp(v, 0.5, 12) * 10) / 10;
}

/** 首批备货系数（含首周已售）——覆盖首周 + 约 2.5 周安全库存，避免第 3 周补货在途时断货造成销量曲线锯齿：
 *  首周自动备货下单被延迟到首周台账建立后，补货最早在第 2 周末排产、第 3 周末入库（第 4 周可售）；
 *  首周 1× + 第 2 周约 0.7–0.85× + 第 3 周约 0.6–0.8× 需要 2.3–2.65× 首周量。
 *  单曲 3.2×、专辑/EP 3.6×、影像 2.2×。 */
export function firstPressingFactor(release: Release): number {
  if (release.kind === 'single') return 3.2;
  if (release.category === 'dvd') return 2.2;
  return 3.6;
}

function newPressingState(s: GameState, release: Release, initialStock: number): NonNullable<Release['pressing']> {
  return {
    initialStock, stock: 0, backorder: 0, pendingQty: 0, backorderWeeks: 0,
    totalOrdered: initialStock, totalLost: 0, stockoutWeeks: 0,
    clearance: false, clearanceWeeksLeft: 0, createdAtAbsWeek: s.date.absWeek,
    demandEMA: 0, lastDemand: 0, reorderMult: clampReorderMult(release.reorderMult) ?? defaultReorderMult(release),
  };
}

/** 玩家自定首批量（提前攒货/预生产）：创建作品时就把首批量排入全球工厂生产队列，
 *  在发行前的备货周里按工厂周产能逐周交付入库（stock 累积、pendingQty 递减）；若到发行周仍未产完，余量在发行后继续交付。
 *  周产能由所有在产/备货作品共享。 */
export function initPlannedPressing(s: GameState, release: Release, qty: number): void {
  const initialStock = Math.max(50, Math.round(clamp(qty, 50, 5_000_000) / 50) * 50);
  release.pressing = newPressingState(s, release, initialStock);
  release.pressing.stock = 0;
  release.pressing.pendingQty = initialStock;
  release.pressing.backorderWeeks = productionQueueWeeks(s, release.pressing);
}

/** 某作品当前实际可用的生产进度（备货/在途） */
export function plannedStockPreview(s: GameState, release: Release): { ready: number; pending: number; weeksToReady: number } {
  const press = release.pressing;
  if (!press) return { ready: 0, pending: 0, weeksToReady: 0 };
  return { ready: press.stock, pending: press.pendingQty ?? 0, weeksToReady: productionQueueWeeks(s, press) };
}

/** 首周结算后初始化首批量（未自定首批量时）：首周实体需求不被库存卡住，剩余部分作为安全库存进入后续周 */
export function initFirstPressing(s: GameState, release: Release, firstWeekPhysical: number): void {
  const factor = firstPressingFactor(release);
  const initialStock = Math.max(250, Math.round(firstWeekPhysical * factor / 50) * 50);
  const soldFirstWeek = Math.min(initialStock, Math.round(firstWeekPhysical));
  release.pressing = newPressingState(s, release, initialStock);
  release.pressing.stock = Math.max(0, initialStock - soldFirstWeek);
  release.pressing.demandEMA = Math.round(firstWeekPhysical);
  release.pressing.lastDemand = Math.round(firstWeekPhysical);
}

export interface PressingCapInput { formatId: FormatId; units: number; revenue: number; cost: number }
/** 在 releases.ts 周结算里对实体销量套用库存上限：缺货部分转为欠货/流失，并等比缩减实体单位、收入与成本 */
export function pressingCap(release: Release, formats: PressingCapInput[], physicalUnits: number): { physicalUnits: number; salesDelta: number; mfgDelta: number; ratio: number } {
  const press = release.pressing;
  if (!press) return { physicalUnits, salesDelta: 0, mfgDelta: 0, ratio: 1 };
  const desired = Math.max(0, physicalUnits); // 受库存限制前的真实需求
  // 即使本周实体需求为 0 也要更新需求 EMA（此前 0 需求时直接 return 导致 EMA 永不衰减，AI 会一直给滞销作品补货）
  press.lastDemand = Math.round(desired);
  press.demandEMA = Math.round(clamp((press.demandEMA && press.demandEMA > 0 ? press.demandEMA : desired) * 0.55 + desired * 0.45, 0, 5_000_000));
  if (desired <= 0) return { physicalUnits, salesDelta: 0, mfgDelta: 0, ratio: 1 };
  const soldRaw = Math.min(desired, Math.max(0, press.stock));
  const shortfall = desired - soldRaw;
  // 浮点误差容差：缺口不足 1 张视为卖罄，不记为缺货周
  const sold = shortfall < 1 ? desired : soldRaw;
  let salesDelta = 0, mfgDelta = 0, ratio = 1;
  if (shortfall >= 1) {
    const unfilled = shortfall;
    const clearing = press.clearance && (press.clearanceWeeksLeft ?? 0) > 0;
    const backlogAdd = clearing ? 0 : Math.round(Math.min(unfilled, sold * 0.5 + unfilled * 0.3));
    press.backorder = Math.min(5_000_000, (press.backorder ?? 0) + backlogAdd);
    press.totalLost = (press.totalLost ?? 0) + Math.round(unfilled - backlogAdd);
    press.stockoutWeeks = (press.stockoutWeeks ?? 0) + 1;
    ratio = sold / desired;
    for (const fm of formats) {
      if (!isPhys(fm.formatId)) continue;
      salesDelta -= fm.revenue * (1 - ratio);
      mfgDelta -= fm.cost * (1 - ratio);
      fm.units *= ratio; fm.revenue *= ratio; fm.cost *= ratio;
    }
  }
  press.stock = Math.max(0, press.stock - sold);
  if (press.stock < 1) press.stock = 0;
  return { physicalUnits: sold, salesDelta, mfgDelta, ratio };
}

/** 当前生产队列预计交付周数（按全厂在途总量与周产能估算，不再只看本作而低估共享工厂排队） */
export function productionQueueWeeks(s: GameState, press: { pendingQty?: number }): number {
  const pending = press.pendingQty ?? 0;
  if (pending <= 0) return 0;
  let totalAll = 0;
  for (const r of s.releases ?? []) {
    if (r.soldCatalog || !r.pressing || r.pressing.clearance) continue;
    totalAll += r.pressing.pendingQty ?? 0;
  }
  return Math.max(1, Math.ceil(Math.max(pending, totalAll) / Math.max(1, mfgWeeklyCapacity(s))));
}

/** 当前周需求估计（EMA 与上周真实需求取大；不再拿首批量的固定比例兜底，避免滞销作品手动追单也被建议大批量） */
export function demandEstimate(press: { demandEMA?: number; lastDemand?: number; initialStock?: number }): number {
  return Math.max(press.demandEMA ?? 0, press.lastDemand ?? 0, 50);
}

/** 按倍数估算追单量（UI 与手动追单共用）：倍数 × 当前周需求 EMA */
export function orderQtyForMult(press: { demandEMA?: number; lastDemand?: number; initialStock?: number }, mult: number): number {
  const qty = demandEstimate(press) * Math.max(0.1, mult);
  return clamp(Math.round(qty / 50) * 50, 100, 1_000_000);
}

/** 手动追加生产批次（平时由 AI/供应链总监自动补货；此功能用于急单加量）：只收开机排产费，单位成本按售出计入
 *  qtyMode: 'half' = 0.5×周需求 / 'full' = 1×周需求 / 'custom' = 自定张数（可配合 orderQtyForMult 实现自定义倍数） */
export function pressingOrder(d: GameState, releaseId: string, qtyMode: 'half' | 'full' | 'custom', customQty?: number): { ok: boolean; error?: string; message?: string } {
  const rel = d.releases.find((r) => r.id === releaseId);
  if (!rel || !rel.launched) return { ok: false, error: '作品尚未发行或没有实体库存台账' };
  const press = rel.pressing;
  if (!press) return { ok: false, error: '这张作品没有实体版本（无库存台账）' };
  if (press.clearance) return { ok: false, error: '正在清仓特卖中，不能再追单' };
  const raw = qtyMode === 'half' ? orderQtyForMult(press, 0.5) : qtyMode === 'full' ? orderQtyForMult(press, 1) : Math.round(customQty ?? orderQtyForMult(press, 1));
  const qty = clamp(Math.round(raw / 50) * 50, 100, 1_000_000);
  const fee = mfgSetupFee(d);
  if (d.label.cash < fee) return { ok: false, error: `现金不足：开机排产费 $${fee.toLocaleString()}` };
  d.label.cash -= fee; d.label.totalCosts += fee; rel.totalCost += fee;
  press.pendingQty = (press.pendingQty ?? 0) + qty;
  press.totalOrdered += qty;
  const weeks = productionQueueWeeks(d, press);
  press.backorderWeeks = weeks;
  news(d, `🏭 追单排产：《${rel.title}》追加 ${qty.toLocaleString()} 张`, 'money', `向代工厂追加生产批次（开机排产费 $${fee.toLocaleString()}）：排入生产队列，按当前周产能（${mfgWeeklyCapacity(d).toLocaleString()} 张/周）预计 ${weeks} 周内全部交付；单位制造成本按实际售出张数结算。`, 'player', '🏭');
  return { ok: true, message: `已追加 ${qty.toLocaleString()} 张进入生产队列（开机费 $${fee.toLocaleString()}），预计 ${weeks} 周内交付。` };
}

/** 设置/修改作品的压片计划：首批量（发行前可改；发行后已开产锁定）与自动补货倍数（随时可改） */
export function setPressingPlan(d: GameState, releaseId: string, opts: { initialQty?: number | null; reorderMult?: number | null }): { ok: boolean; error?: string; message?: string } {
  const rel = d.releases.find((r) => r.id === releaseId);
  if (!rel) return { ok: false, error: '找不到作品' };
  let msg = '';
  if (opts.initialQty !== undefined) {
    if (rel.launched) return { ok: false, error: '作品已发行，首批量已锁定（之后靠自动补货或追加追单）' };
    const q = opts.initialQty == null || !Number.isFinite(opts.initialQty) || opts.initialQty <= 0 ? undefined : Math.round(clamp(opts.initialQty, 50, 5_000_000) / 50) * 50;
    rel.initialPressingQty = q;
    if (q) {
      initPlannedPressing(d, rel, q);
      if (!rel.scheduledLaunchAbsWeek || rel.scheduledLaunchAbsWeek <= d.date.absWeek) rel.scheduledLaunchAbsWeek = d.date.absWeek + 1 + (rel.prepWeeks ?? 0);
    } else {
      // 发行前清零首批量：同步撤销预排产与定档顺延，避免「已取消首批量却仍被排期延后」
      rel.pressing = undefined;
      rel.prepWeeks = undefined;
      rel.scheduledLaunchAbsWeek = undefined;
    }
    msg += q ? `首批压片量设为 ${q.toLocaleString()} 张（排入全球工厂生产队列，发行前逐周入库）。` : '首批压片量改回自动备货。';
  }
  if (opts.reorderMult !== undefined) {
    const m = opts.reorderMult == null ? undefined : clampReorderMult(opts.reorderMult);
    rel.reorderMult = m;
    if (rel.pressing) rel.pressing.reorderMult = m ?? defaultReorderMult(rel);
    msg += `自动补货倍数：×${(m ?? defaultReorderMult(rel)).toFixed(1)} 周需求。`;
  }
  return { ok: true, message: msg || '压片计划未变化。' };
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
  press.pendingQty = 0; press.backorderWeeks = 0;
  rel.salesBoost = { weeksLeft: 3, mult: 1.35, label: '清仓特卖' };
  rel.discount = { pct: 35, weeksLeft: 3, totalWeeks: 3 };
  news(d, `🏷️ 《${rel.title}》开启清仓特卖（3 周）`, 'info', `剩余库存 ${press.stock.toLocaleString()} 张以 35% 折扣 + 清仓热度特卖 3 周：销量 ×1.35，缺货不再欠货；3 周后未售完的库存做下架/销毁处理。`, 'player', '🏷️');
  return { ok: true, message: `清仓特卖已开启：剩余 ${press.stock.toLocaleString()} 张库存 3 周内 35% 折扣 + 销量 ×1.35。` };
}

/** 每周库存维护：清仓倒计时 → 共享周产能交付在途队列 → 欠货老化 → AI/供应链总监自动补货 → 积压提醒 */
export function processPressing(s: GameState, rng: Rng, report?: FinanceReport): void {
  const absWeek = s.date.absWeek;
  const supply = roleStaff(s, 'supply');
  const managerLabel = supply ? `供应链总监 ${supply.name}` : 'AI 库存管家';
  const capacity = Math.max(500, mfgWeeklyCapacity(s));
  // 已出售曲库（soldCatalog）不再占用工厂产能，也不自动补货/扣开机费
  const active = s.releases.filter((r) => r.launched && r.pressing && !r.pressing.clearance && !r.soldCatalog);

  for (const rel of s.releases) if (rel.pressing) rel.pressing.deliversThisWeek = 0;

  // 1) 清仓倒计时
  for (const rel of s.releases) {
    const press = rel.pressing;
    if (!press || !rel.launched) continue;
    if (press.clearance) {
      press.deliversThisWeek = 0;
      press.clearanceWeeksLeft = (press.clearanceWeeksLeft ?? 0) - 1;
      if (press.clearanceWeeksLeft <= 0) {
        const leftover = press.stock;
        press.stock = 0; press.clearance = false; press.clearanceWeeksLeft = 0;
        if (leftover > 0) news(s, `📦 《${rel.title}》清仓结束：剩余 ${leftover.toLocaleString()} 张下架处理`, 'info', `3 周清仓特卖后仍有 ${leftover.toLocaleString()} 张未售出，转为下架/销毁处理，库存清零。`, 'player', '📦');
      }
    }
  }

  // 2) 共享周产能交付：按在途量比例公平分配本周产能（包含尚未发行、正在提前攒货的预订单；不含已卖曲库/清仓）
  const queue = s.releases.filter((r) => !!r.pressing && !r.pressing.clearance && !r.soldCatalog && (r.pressing.pendingQty ?? 0) > 0);
  const totalPending = queue.reduce((t, r) => t + (r.pressing!.pendingQty ?? 0), 0);
  let factoryPending = totalPending;
  if (queue.length > 0 && totalPending > 0) {
    const alloc = new Map<string, number>();
    let used = 0;
    for (const rel of queue) {
      const pend = rel.pressing!.pendingQty ?? 0;
      const share = Math.min(pend, Math.floor(capacity * (pend / totalPending)));
      alloc.set(rel.id, share); used += share;
    }
    let leftover = Math.max(0, Math.floor(capacity - used));
    for (const rel of queue) {
      if (leftover <= 0) break;
      const pend = rel.pressing!.pendingQty ?? 0;
      const cur = alloc.get(rel.id) ?? 0;
      const add = Math.min(pend - cur, leftover);
      if (add > 0) { alloc.set(rel.id, cur + add); leftover -= add; }
    }
    for (const rel of queue) {
      const press = rel.pressing!;
      const delivered = Math.min(press.pendingQty ?? 0, alloc.get(rel.id) ?? 0);
      if (delivered > 0) {
        press.pendingQty -= delivered;
        press.stock += delivered;
        press.deliversThisWeek = delivered;
        press.backorder = Math.max(0, Math.round((press.backorder ?? 0) - delivered));
      }
      press.backorderWeeks = productionQueueWeeks(s, press);
      const age = absWeek - rel.releaseAbsWeek;
      if ((press.pendingQty ?? 0) <= 0) {
        press.pendingQty = 0; press.backorderWeeks = 0;
        if (delivered > 0 && rel.launched && age <= 30) news(s, `📦 《${rel.title}》生产队列全部交付`, 'good', `${managerLabel} 安排的补产批次本周交付 ${delivered.toLocaleString()} 张，当前库存 ${press.stock.toLocaleString()} 张。`, 'player', '📦');
      }
    }
  }

  // 3-5) 每张作品：欠货老化 → 自动补货 → 积压提醒
  for (const rel of active) {
    const press = rel.pressing!;
    const age = absWeek - rel.releaseAbsWeek;
    // 欠货老化：迟迟没有产出时，欠货需求逐周流失
    if ((press.backorder ?? 0) > 0 && (press.pendingQty ?? 0) <= 0) {
      press.backorder = Math.round(press.backorder * 0.75);
      if (press.backorder < 5) press.backorder = 0;
    }
    // 自动补货：AI 库存管家 / 供应链总监按「周需求 EMA × 补货倍数」目标水位自动排产（只收开机排产费）
    // r36：若销量已经走弱 / 进入长尾（周需求 EMA 跌破长尾门槛，或热度/近期需求塌缩），停止自动补货——卖完现有库存即可，不再压新货
    const ema = press.demandEMA ?? 0;
    const lastDemand = press.lastDemand ?? 0;
    const longTailFloor = Math.max(20, (press.initialStock ?? 0) * 0.003); // 首批量的 0.3%，最低 20 张/周
    const stillSelling = age <= 140 && rel.heat > 0.8 && ema >= longTailFloor && lastDemand >= longTailFloor * 0.3;
    if (stillSelling && press.createdAtAbsWeek !== absWeek) {
      // 首批台账刚建立的当周不立刻再下一批自动补货单（避免发行周/首次上架周被收两次开机费）；下周起按真实 EMA 正常补货
      if (press.autoReorderStopped) press.autoReorderStopped = false;
      const mult = clampReorderMult(press.reorderMult) ?? defaultReorderMult(rel);
      // 目标水位只按真实周需求计算：不再用 initialStock × 20% 兜底，避免弱尾部作品被硬补一大批库存
      const target = ema * mult;
      const pipeline = press.stock + (press.pendingQty ?? 0);
      // 不在工厂已排满时继续堆单：全厂在途量最多保留约 2 周全球产能（此前只按本作在途算，N 张作品会各自排到 2 周产能）
      const pendingRoom = Math.max(0, capacity * 2 - factoryPending);
      if (pipeline < target * 0.92 && pendingRoom >= 100) {
        // r99 修复：去掉自动补货每批 50 万张的硬上限——按目标水位与全厂可用产能在途空间（capacity*2 - factoryPending）决定补货量
        const maxQty = Math.max(100, Math.floor(pendingRoom / 50) * 50);
        const qty = clamp(Math.ceil(Math.min(target - pipeline, pendingRoom) / 50) * 50, 100, maxQty);
        const fee = mfgSetupFee(s);
        // r47：自动补货的开机排产费记入当周财报（制造费用 / 唱片事业部）；周终统一结算现金
        const availCash = s.label.cash + (report ? report.revenueTotal - report.costTotal : 0);
        if (availCash >= fee) {
          if (report) { report.manufacturing += fee; report.costTotal += fee; report.divisions.label.costs += fee; }
          else { s.label.cash -= fee; s.label.totalCosts += fee; }
          rel.totalCost += fee;
          press.pendingQty = (press.pendingQty ?? 0) + qty;
          factoryPending += qty;
          press.totalOrdered += qty;
          press.backorderWeeks = productionQueueWeeks(s, press);
          const weeks = press.backorderWeeks;
          const lastOrder = press.lastAutoOrderAbsWeek ?? -99;
          if (absWeek - lastOrder >= 3) {
            press.lastAutoOrderAbsWeek = absWeek;
            news(s, `🏭 ${managerLabel}自动补货：《${rel.title}》排产 ${qty.toLocaleString()} 张`, 'info', `需求约 ${Math.round(ema).toLocaleString()} 张/周，按 ×${mult.toFixed(1)} 倍补货水位目标 ${Math.round(target).toLocaleString()} 张（当前库存 ${press.stock.toLocaleString()} + 在途 ${press.pendingQty.toLocaleString()}）；按当前工厂周产能 ${capacity.toLocaleString()} 张/周预计 ${weeks} 周内交付（开机排产费 $${fee.toLocaleString()}）。`, 'player', '🏭');
          }
        }
      }
    } else if (!press.autoReorderStopped && age >= 1) {
      press.autoReorderStopped = true;
      if (age >= 2 || (press.stock > 0 || (press.pendingQty ?? 0) > 0)) {
        news(s, `📉 《${rel.title}》销量走弱：停止自动补货`, 'info', `本周需求约 ${Math.round(lastDemand).toLocaleString()} 张/周、EMA 约 ${Math.round(ema).toLocaleString()} 张/周（动销门槛 ${Math.round(longTailFloor).toLocaleString()} 张/周）。${managerLabel} 不再为这张作品安排新的补货批次：现有库存 ${press.stock.toLocaleString()} 张卖完即止${(press.pendingQty ?? 0) > 0 ? `（已排产的 ${press.pendingQty.toLocaleString()} 张仍会交付）` : ''}；如日后热度回升或你想赌一把，可随时手动追加急单。`, 'player', '📉');
      }
    }
    // 长期滞销积压提醒（每张作品只在积压严重时提醒一次）
    if (!press.clearance && age > 40 && press.stock > press.initialStock * 0.6 && press.stock > 500 && !press.overstockWarned) {
      press.overstockWarned = true;
      news(s, `📦 《${rel.title}》库存积压`, 'info', `发行 ${age} 周后仓库仍压着 ${press.stock.toLocaleString()} 张（首批 ${press.initialStock.toLocaleString()} 张的 ${Math.round(press.stock / press.initialStock * 100)}%）：可考虑开启「清仓特卖」回笼现金、避免仓储与跌价损失，或调低自动补货倍数。`, 'player', '📦');
    }
  }
  void rng;
}
