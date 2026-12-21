/* r57：银行贷款与授信（参考 CD Market 社区反馈：「希望能贷款」「早期资金压力太大」）
 * - 授信额度：按厂牌声望 + 办公室等级计算（2020 美元基准 × 年代 CPI 折算 × 难度系数），最低 $1,000；沙盒额度 ×1.5。
 * - 年利率：按年代基准利率曲线（1950 4.5% → 1980 13% → 1990 9.5% → 2020 4.5% → 2060 7%）× 厂牌信用息差
 *   （声望 0 → ×1.22，声望 50 → ×1.01，声望 100 → ×0.80），限制在 3.5%–19%。
 * - 期限：26 / 52 / 104 周等额本息（周供向上取整到 $1，最后一期结清余款）；每周自动从现金扣款：
 *   利息计入财务简报「透支 / 贷款利息」，本金计入其他费用（loanPrincipal）。可随时提前还清剩余本金（免违约金）。
 * - 同一时间只能有一笔未还清的贷款；收入/成本难度系数不缩放贷款还款（本金与利息均按合同金额结算）。
 * - 旧存档无 bankLoan 字段 = 没有贷款，不影响任何既有逻辑。 */
import type { BankLoan, GameState } from './types';
import { clamp, evalCurve } from './rng';
import { dollarScale } from './eras';

export const LOAN_TERMS = [26, 52, 104] as const;
export type LoanTerm = (typeof LOAN_TERMS)[number];

const LOAN_BASE_APR: [number, number][] = [
  [1950, 0.045], [1960, 0.05], [1970, 0.075], [1980, 0.13], [1985, 0.105], [1990, 0.095], [1995, 0.085],
  [2000, 0.08], [2005, 0.065], [2010, 0.055], [2016, 0.048], [2020, 0.045], [2024, 0.06], [2030, 0.062],
  [2040, 0.065], [2060, 0.07],
];

export function loanBaseApr(year: number): number {
  return evalCurve(LOAN_BASE_APR, year);
}

/** 当前年利率（基准利率 × 厂牌信用息差） */
export function loanApr(s: GameState): number {
  const firm = loanBaseApr(s.date.year);
  const fame = clamp(Number.isFinite(s.label.fame) ? s.label.fame : 0, 0, 100);
  const spread = 1.22 - Math.min(0.42, fame / 240);
  return Math.round(clamp(firm * spread, 0.035, 0.19) * 1000) / 1000;
}

/** 当前授信额度（名义美元，按 $1,000 取整） */
export function loanCreditLimit(s: GameState): number {
  const diffMult = s.difficulty === 'hard' ? 0.75 : s.difficulty === 'easy' ? 1.15 : s.difficulty === 'sandbox' ? 1.5 : 1;
  const fame = clamp(Number.isFinite(s.label.fame) ? s.label.fame : 0, 0, 100);
  const office = clamp(Math.round(Number.isFinite(s.officeLevel) ? s.officeLevel : 0), 0, 4);
  const base = 150000 + fame * 18000 + office * 60000;
  const raw = base * dollarScale(s.date.year) * diffMult;
  return Math.max(1000, Math.round(raw / 1000) * 1000);
}

/** 最低借款额（按年代购买力折算，约 $10,000 2020 美元） */
export function loanMinAmount(s: GameState): number {
  return Math.max(500, Math.round((10000 * dollarScale(s.date.year)) / 500) * 500);
}

export interface LoanQuote {
  ok: boolean;
  error?: string;
  amount: number;
  termWeeks: number;
  apr: number;
  weeklyPayment: number;
  totalInterest: number;
  totalRepay: number;
  lastPayment: number;
}

function simulateSchedule(amount: number, apr: number, termWeeks: number, weeklyPayment: number): { totalInterest: number; lastPayment: number; weeks: number } {
  let bal = amount;
  let totalInterest = 0;
  let lastPayment = 0;
  let weeks = 0;
  const r = apr / 52;
  for (let w = 1; w <= termWeeks && bal > 0; w++) {
    const interest = Math.round(bal * r);
    const principal = w >= termWeeks ? bal : Math.min(bal, Math.max(1, weeklyPayment - interest));
    bal -= principal;
    totalInterest += interest;
    lastPayment = principal + interest;
    weeks = w;
  }
  return { totalInterest, lastPayment, weeks };
}

/** 试算一笔贷款：额度 / 最低额 / 期限 / 已有贷款校验，并给出周供、总利息与最后一期还款额 */
export function quoteLoan(s: GameState, amount: number, termWeeks: number): LoanQuote {
  const apr = loanApr(s);
  const limit = loanCreditLimit(s);
  const minLoan = loanMinAmount(s);
  const term = (LOAN_TERMS as readonly number[]).includes(termWeeks) ? termWeeks : 0;
  const amt = Math.floor((Number.isFinite(amount) ? amount : 0) / 100) * 100;
  const base: LoanQuote = { ok: false, amount: amt, termWeeks, apr, weeklyPayment: 0, totalInterest: 0, totalRepay: 0, lastPayment: 0 };
  if (s.bankLoan && s.bankLoan.outstanding > 0) return { ...base, error: '已有一笔未还清的银行贷款：请先提前还清后再借新贷' };
  if (!term) return { ...base, error: `贷款期限只能是 ${LOAN_TERMS.join(' / ')} 周` };
  if (amt < minLoan) return { ...base, error: `最低借款 $${minLoan.toLocaleString()}（当前输入 $${Math.max(0, amt).toLocaleString()}）` };
  if (amt > limit) return { ...base, error: `超过当前授信额度 $${limit.toLocaleString()}（当前输入 $${amt.toLocaleString()}）` };
  const r = apr / 52;
  const rawPayment = r > 0 ? (amt * r) / (1 - Math.pow(1 + r, -term)) : amt / term;
  const weeklyPayment = Math.ceil(rawPayment);
  const sch = simulateSchedule(amt, apr, term, weeklyPayment);
  return { ...base, ok: true, weeklyPayment, totalInterest: sch.totalInterest, totalRepay: amt + sch.totalInterest, lastPayment: sch.lastPayment };
}

/** 借入一笔贷款（校验通过后现金到账；同一时间只能有一笔未还清贷款） */
export function takeLoan(s: GameState, amount: number, termWeeks: number): { ok: boolean; error?: string; loan?: BankLoan; quote?: LoanQuote } {
  const q = quoteLoan(s, amount, termWeeks);
  if (!q.ok) return { ok: false, error: q.error };
  const loan: BankLoan = {
    principal: q.amount, outstanding: q.amount, annualRate: q.apr, weeklyPayment: q.weeklyPayment,
    weeksLeft: q.termWeeks, totalWeeks: q.termWeeks, takenAbsWeek: s.date.absWeek, totalInterestPaid: 0,
  };
  s.bankLoan = loan;
  s.label.cash += q.amount;
  return { ok: true, loan, quote: q };
}

/** 提前还清：支付剩余本金（免违约金），清空贷款 */
export function repayLoan(s: GameState): { ok: boolean; error?: string; paid?: number; interestSaved?: number } {
  const l = s.bankLoan;
  if (!l || !(l.outstanding > 0)) return { ok: false, error: '当前没有未还清的银行贷款' };
  const paid = Math.round(l.outstanding);
  // 估算省下的未来利息：按剩余期限继续供款的利息总和
  const r = l.annualRate / 52;
  let bal = l.outstanding; let remainInterest = 0;
  for (let w = 1; w <= l.weeksLeft && bal > 0; w++) {
    const interest = Math.round(bal * r);
    const principal = w >= l.weeksLeft ? bal : Math.min(bal, Math.max(1, l.weeklyPayment - interest));
    bal -= principal; remainInterest += interest;
  }
  s.label.cash -= paid;
  s.label.totalCosts += paid;
  s.bankLoan = null;
  return { ok: true, paid, interestSaved: remainInterest };
}

/** 每周还贷结算（由 advanceWeek 在财务结算阶段调用）：
 *  利息 = 剩余本金 × 年利率 / 52（四舍五入到 $1）；本金 = 周供 - 利息；最后一期结清剩余本金。
 *  closed = true 表示这是最后一期（调用方应清空 s.bankLoan 并发布还清新闻）。 */
export function accrueLoanWeek(s: GameState): { interest: number; principal: number; payment: number; closed: boolean } | null {
  const l = s.bankLoan;
  if (!l || !(l.outstanding > 0) || !(l.weeksLeft > 0)) return null;
  const total = { interest: 0, principal: 0, payment: 0 };
  const interest = Math.round(l.outstanding * (l.annualRate / 52));
  const principal = l.weeksLeft <= 1 ? Math.round(l.outstanding) : Math.min(Math.round(l.outstanding), Math.max(1, l.weeklyPayment - interest));
  l.outstanding = Math.max(0, Math.round((l.outstanding - principal) * 100) / 100);
  l.weeksLeft = Math.max(0, l.weeksLeft - 1);
  l.totalInterestPaid = Math.round((l.totalInterestPaid + interest) * 100) / 100;
  const closed = l.outstanding <= 0.5 || l.weeksLeft <= 0;
  if (closed) l.outstanding = 0;
  total.interest = interest; total.principal = principal; total.payment = interest + principal;
  return { ...total, closed };
}
