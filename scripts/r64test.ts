/* r64 回归：财务总监（CFO）真正管财务
 * 1) 税务稽查不再无冷却刷屏：至少间隔 52 周；CFO 在岗且启用后大幅降低稽查概率
 * 2) CFO 降低稽查罚款预估（每星 -6%，上限 -30%）、提高申诉成功率（每星 +4%，上限 72%）
 * 3) 申诉结果文本与账务效果共用同一次随机判定（不再出现“说成功却照罚”）
 * 4) 税务稽查 autoRole=finance：CFO 自动申诉代劳（需权责开启与现金安全垫）；无 CFO / 关闭权责时仍由老板拍板
 * 5) CFO 在岗时透支利息每星 -8%（上限 -40%），不降低银行贷款固定利息
 * 6) 旧存档缺 lastTaxAuditAbsWeek 字段安全；无 CFO / 托管但无 CFO 不会凭空获得 CFO 能力 */
import { newGame, advanceWeek, emptyFinanceReport } from '../src/game/sim';
import { stateRng } from '../src/game/rng';
import {
  activeFinanceStaff, autoResolveEvents, taxAuditAppealChance, taxAuditChance, taxAuditFineRelief, triggerWeeklyEvents,
} from '../src/game/events';
import type { Artist, GameState, PendingChoice, PendingEvent, RoleId, StaffMember } from '../src/game/types';
import { computeRetailMix } from '../src/game/channels';
import { ensureAwardsSeason, createAwardsSeason, finalizeAwardsSeason } from '../src/game/awards';
import { conversionRows, weightedStreams, albumSeaUnits, buildPointsBreakdown } from '../src/game/eras';
import { singleChartEligible, releaseWeeklyFanRate } from '../src/game/releases';
import { recurrentRuleFor } from '../src/game/charts';
import { radioRepOf, bumpRadioRep, addFans, demandForType } from '../src/game/artists';
import { ensureCommunity, teaAction, survivorSaveAction } from '../src/game/community';
import { setMasterAutopilot, signArtistAction } from '../src/game/actions';
import { weekLineFromReport } from '../src/game/finreport';

let fails = 0; let oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => {
  if (cond) oks++; else fails++;
  console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`);
};
const near = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) <= eps;
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

function mkStaff(role: RoleId, skill: number, enabled = true, id = `${role}_${skill}`, salary = 0): StaffMember {
  return {
    id, role, name: `测试${role}${skill}`, skill, salary, trait: '敬业', bio: '',
    look: { skin: 0, hair: 0, hairColor: 0, outfit: 0, bg: 0 } as any,
    hiredAbsWeek: 0, enabled, style: role === 'manager' ? 'balanced' : undefined, capacity: 3, assignedArtistIds: [],
  };
}
function addSimpleArtist(d: GameState, id = 'a_r64', patch: Partial<Artist> = {}): Artist {
  const a = clone(d.scoutPool[0].artist) as any;
  a.id = id; a.name = '财务测试歌手'; a.kind = 'solo'; a.traits = []; a.conditions = []; a.energy = 90; a.stress = 10; a.happiness = 65; a.fatigue = 0; a.creativity = 60;
  a.fame = 30; a.fans = 500_000; a.diehardFans = 100_000; a.publicRep = 60; a.fandomRep = 60; a.buzz = 25; a.policy = 'manual'; a.assignment = 'rest'; a.agentId = null; a.autoProduce = false;
  a.tourId = null; a.booking = null; a.promoCycle = null; a.training = null; a.rehab = null; a.reinvention = null; a.mediaPenaltyWeeks = 0; a.cooldowns = {};
  a.contract = { ...a.contract, type: 'full360', startYear: 2020, endAbsWeek: d.date.absWeek + 52 * 6, advance: 0, royalty: 0.15, publishingShare: 0.5, bookingShare: 0.25, recouped: 0, albumsRequired: 0, albumsDelivered: 0 };
  Object.assign(a, patch);
  d.artists.push(a as Artist);
  return d.artists[d.artists.length - 1];
}
function mkWorld(seed: number, opts: { cfoSkill?: number; financeEnabled?: boolean; staffEnabled?: boolean; masterAutopilot?: boolean } = {}) {
  const d = newGame({ companyName: 'r64', color: '#333333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed });
  d.label.cash = 10_000_000;
  d.staff = [];
  if (opts.cfoSkill != null) d.staff.push(mkStaff('finance', opts.cfoSkill, opts.staffEnabled !== false, 'cfo_r64'));
  d.automation.financeEnabled = opts.financeEnabled !== false;
  d.automation.masterAutopilot = !!opts.masterAutopilot;
  addSimpleArtist(d);
  d.pendingEvents = [];
  return d;
}
function simulateTaxAudits(opts: { cfoSkill?: number; financeEnabled?: boolean; staffEnabled?: boolean; weeks: number; seed: number }) {
  const d = mkWorld(opts.seed, opts);
  const events: PendingEvent[] = [];
  const weeks: number[] = [];
  for (let w = 0; w < opts.weeks; w++) {
    d.date.absWeek = w;
    d.date.year = 2020;
    d.date.week = (w % 52) + 1;
    d.pendingEvents = [];
    triggerWeeklyEvents(d, stateRng(d));
    const tax = d.pendingEvents.find((e) => e.defId === 'tax_audit');
    if (tax) { weeks.push(w); events.push(tax); }
  }
  return { d, events, weeks };
}
function cashAmount(choice: PendingChoice): number {
  return choice.effects.reduce((t, e) => t + (e.kind === 'cash' ? e.amount : 0), 0);
}
function synthTaxEvent(d: GameState, withRole = true): PendingEvent {
  return {
    id: 'ev_tax_synth', defId: 'tax_audit', category: 'label', title: '🧾 税务局上门稽查', text: '测试稽查', absWeek: d.date.absWeek, year: d.date.year, week: d.date.week,
    choices: [
      { id: 'a', label: '补缴', hint: '', outcomeText: '补缴完成', effects: [{ kind: 'cash', amount: -1000 }] },
      { id: 'b', label: '申诉', hint: '', outcomeText: '申诉完成', effects: [{ kind: 'cash', amount: -450 }] },
      { id: 'c', label: '拖着', hint: '', outcomeText: '拖着', effects: [] },
    ],
    ...(withRole ? { autoRole: 'finance' as RoleId, autoChoiceId: 'b' } : {}),
  };
}

/* ============================== 1) CFO 能力与概率表 ============================== */
{
  const noCfo = mkWorld(6401);
  check('无 CFO：稽查概率 0.1 / 罚款减免 0 / 申诉率 50% / activeFinanceStaff=null',
    near(taxAuditChance(noCfo), 0.1) && taxAuditFineRelief(noCfo) === 0 && near(taxAuditAppealChance(noCfo), 0.5) && activeFinanceStaff(noCfo) === null,
    { chance: taxAuditChance(noCfo), relief: taxAuditFineRelief(noCfo), appeal: taxAuditAppealChance(noCfo) });

  const cfo3 = mkWorld(6402, { cfoSkill: 3 });
  check('3 星 CFO：稽查概率 ×0.28（0.028）/ 罚款减免 18% / 申诉率 62%',
    near(taxAuditChance(cfo3), 0.028) && near(taxAuditFineRelief(cfo3), 0.18) && near(taxAuditAppealChance(cfo3), 0.62) && activeFinanceStaff(cfo3)?.id === 'cfo_r64',
    { chance: taxAuditChance(cfo3), relief: taxAuditFineRelief(cfo3), appeal: taxAuditAppealChance(cfo3) });

  const cfo5 = mkWorld(6403, { cfoSkill: 5 });
  check('5 星 CFO：稽查概率 0.01 / 罚款减免封顶 30% / 申诉率 70%',
    near(taxAuditChance(cfo5), 0.01) && near(taxAuditFineRelief(cfo5), 0.3) && near(taxAuditAppealChance(cfo5), 0.7),
    { chance: taxAuditChance(cfo5), relief: taxAuditFineRelief(cfo5), appeal: taxAuditAppealChance(cfo5) });

  const off = mkWorld(6404, { cfoSkill: 5, financeEnabled: false });
  const disabled = mkWorld(6405, { cfoSkill: 5, staffEnabled: false });
  const autoOnly = mkWorld(6406, { masterAutopilot: true });
  check('关闭财务权责 / 停用 CFO / 仅一键托管但无 CFO：不获得 CFO 税务与申诉加成',
    activeFinanceStaff(off) === null && near(taxAuditChance(off), 0.1) && taxAuditFineRelief(off) === 0 &&
    activeFinanceStaff(disabled) === null && near(taxAuditChance(disabled), 0.1) &&
    activeFinanceStaff(autoOnly) === null && near(taxAuditChance(autoOnly), 0.1),
    { off: activeFinanceStaff(off)?.id ?? null, disabled: activeFinanceStaff(disabled)?.id ?? null, autoOnly: activeFinanceStaff(autoOnly)?.id ?? null });

  // 多 CFO 团队协作：等效星级提高，减免/申诉跟着提高但封顶
  const team = mkWorld(6407, { cfoSkill: 4 });
  team.staff.push(mkStaff('finance', 3, true, 'cfo_mate'));
  check('财务团队协作：4 星主责 + 3 星协作 → 等效 4.48 星，罚款减免 26.88% 且不超过 30%',
    near(activeFinanceStaff(team)?.skill ?? 0, 4.48) && near(taxAuditFineRelief(team), 4.48 * 0.06, 1e-9) && taxAuditFineRelief(team) <= 0.3,
    { eff: activeFinanceStaff(team)?.skill, relief: taxAuditFineRelief(team) });
}

/* ============================== 2) 稽查频率、冷却与 CFO 效果 ============================== */
{
  const WEEKS = 5200;
  const no = simulateTaxAudits({ weeks: WEEKS, seed: 6411 });
  const cfo = simulateTaxAudits({ weeks: WEEKS, seed: 6411, cfoSkill: 3 });
  const noGaps = no.weeks.slice(1).map((w, i) => w - no.weeks[i]);
  const cfoGaps = cfo.weeks.slice(1).map((w, i) => w - cfo.weeks[i]);
  check('无 CFO：5200 周内触发税务稽查且任意两次间隔 ≥ 52 周（旧版无冷却可隔周反复触发）',
    no.events.length >= 3 && noGaps.every((g) => g >= 52),
    { count: no.events.length, firstWeeks: no.weeks.slice(0, 8), minGap: noGaps.length ? Math.min(...noGaps) : null });
  check('3 星 CFO：稽查触发次数明显少于无 CFO，且同样满足 52 周冷却',
    cfo.events.length < no.events.length && cfo.events.length <= Math.ceil(no.events.length * 0.6) && cfoGaps.every((g) => g >= 52),
    { noCfo: no.events.length, cfo3: cfo.events.length, cfoWeeks: cfo.weeks.slice(0, 8), minGap: cfoGaps.length ? Math.min(...cfoGaps) : null });
  check('CFO 在岗时首笔稽查的罚款预估明显低于无 CFO（3 星约 -18%）',
    no.events.length >= 1 && cfo.events.length >= 1 && (() => {
      const baseNo = -cashAmount(no.events[0].choices.find((c) => c.id === 'a')!);
      const baseCfo = -cashAmount(cfo.events[0].choices.find((c) => c.id === 'a')!);
      return baseCfo < baseNo * 0.85 && baseCfo > baseNo * 0.78;
    })(),
    { noBase: no.events[0] ? -cashAmount(no.events[0].choices.find((c) => c.id === 'a')!) : null, cfoBase: cfo.events[0] ? -cashAmount(cfo.events[0].choices.find((c) => c.id === 'a')!) : null });

  // 关闭财务权责的 5 星 CFO：税务概率/罚款等同无 CFO（但成本折扣等被动效果不在此断言）
  const off5 = simulateTaxAudits({ weeks: 1600, seed: 6411, cfoSkill: 5, financeEnabled: false });
  const on5 = simulateTaxAudits({ weeks: 1600, seed: 6411, cfoSkill: 5 });
  check('关闭财务权责时 5 星 CFO 不减免稽查；启用后极低概率触发', on5.events.length <= off5.events.length && (off5.events.length === 0 || on5.events.length < off5.events.length || on5.events.length === 0), { off5: off5.events.length, on5: on5.events.length });
}

/* ============================== 3) 稽查事件结构 / 申诉文本与效果一致 / 罚款与 CFO 说明 ============================== */
{
  const no = simulateTaxAudits({ weeks: 5200, seed: 6411 });
  const all = no.events;
  const allHaveFinanceRole = all.length > 0 && all.every((e) => e.autoRole === 'finance' && e.autoChoiceId === 'b');
  const consistency = all.map((ev) => {
    const base = -cashAmount(ev.choices.find((c) => c.id === 'a')!);
    const b = ev.choices.find((c) => c.id === 'b')!;
    const paid = -cashAmount(b);
    const fee = Math.round(base * 0.45);
    const winText = b.outcomeText.includes('成功');
    const expected = winText ? fee + Math.round(base * 0.3) : base + fee;
    return { ok: paid === expected, winText, paid, expected, base };
  });
  check('稽查事件登记 autoRole=finance / autoChoiceId=b（可交给 CFO 自动处理）', allHaveFinanceRole, { events: all.length, sample: all[0] && { autoRole: all[0].autoRole, autoChoiceId: all[0].autoChoiceId } });
  check('申诉选项文本与账务效果完全一致（成功付 75%，失败付 145%，不再 50% 概率说一套扣一套）', consistency.length > 0 && consistency.every((x) => x.ok), { checked: consistency.length, fails: consistency.filter((x) => !x.ok).slice(0, 3) });
  check('申诉结果随机但两种结果都出现过（成功率约 50%）', consistency.some((x) => x.winText) && consistency.some((x) => !x.winText), { wins: consistency.filter((x) => x.winText).length, losses: consistency.filter((x) => !x.winText).length });

  const cfo = simulateTaxAudits({ weeks: 5200, seed: 6411, cfoSkill: 3 });
  check('CFO 稽查文本包含财务总监已整理账目 / 减免预估 / 申诉成功率说明', cfo.events.length > 0 && cfo.events.every((e) => e.text.includes('财务总监') && e.text.includes('风险敞口') && e.text.includes('申诉成功率')) && cfo.events.some((e) => (e.choices.find((c) => c.id === 'b')!.hint ?? '').includes('62%')), { count: cfo.events.length, sample: cfo.events[0]?.choices.find((c) => c.id === 'b')?.hint });
}

/* ============================== 4) CFO 自动代劳与权责开关 ============================== */
{
  // 启用 CFO / 打开财务权责 / 现金充足 → 自动选 b 并记入 resolvedEvents(autoBy=CFO 名字)
  const d = mkWorld(6421, { cfoSkill: 2 });
  d.label.cash = 5_000_000;
  d.pendingEvents = [synthTaxEvent(d)];
  const rep = emptyFinanceReport(d.date.year, d.date.week, d.date.absWeek, d.label.cash);
  autoResolveEvents(d, rep);
  const resolved = d.resolvedEvents[0];
  check('CFO 启用且现金安全垫充足：税务稽查自动由 CFO 申诉处理（auto=true / autoBy=CFO 名称 / 不再挂起）',
    d.pendingEvents.length === 0 && resolved && resolved.defId === 'tax_audit' && resolved.auto === true && resolved.autoBy === '测试finance2' && resolved.autoByName === undefined,
    { pending: d.pendingEvents.length, resolved: resolved && { defId: resolved.defId, auto: resolved.auto, autoBy: resolved.autoBy } });
  check('自动申诉成本 $450 记入当周财报其他成本且不即时改现金（周终统一结算）', rep.otherCosts === 450 && rep.costTotal === 450 && d.label.cash === 5_000_000, { other: rep.otherCosts, total: rep.costTotal, cash: d.label.cash });

  // 关闭财务权责 → 留给老板
  const off = mkWorld(6422, { cfoSkill: 2, financeEnabled: false });
  off.pendingEvents = [synthTaxEvent(off)];
  autoResolveEvents(off, emptyFinanceReport(off.date.year, off.date.week, off.date.absWeek, off.label.cash));
  check('关闭财务权责开关：CFO 不自动处理税务稽查，仍留给老板拍板', off.pendingEvents.length === 1 && off.resolvedEvents.length === 0, { pending: off.pendingEvents.length });

  // 无 CFO：即使事件带 autoRole 也需老板处理
  const none = mkWorld(6423);
  none.pendingEvents = [synthTaxEvent(none)];
  autoResolveEvents(none, emptyFinanceReport(none.date.year, none.date.week, none.date.absWeek, none.label.cash));
  check('无 CFO：税务稽查不会被凭空自动处理', none.pendingEvents.length === 1 && none.resolvedEvents.length === 0, { pending: none.pendingEvents.length });

  // 现金安全垫不足：留给老板
  const poor = mkWorld(6424, { cfoSkill: 2 });
  poor.label.cash = 1000;
  poor.pendingEvents = [synthTaxEvent(poor)];
  autoResolveEvents(poor, emptyFinanceReport(poor.date.year, poor.date.week, poor.date.absWeek, poor.label.cash));
  check('CFO 在岗但现金安全垫不足（低于 3×申诉费+$15K）：不强行自动花钱，留给老板拍板', poor.pendingEvents.length === 1 && poor.resolvedEvents.length === 0, { pending: poor.pendingEvents.length });
}

/* ============================== 5) CFO 透支利息减免 & 旧存档兼容 ============================== */
{
  const base = newGame({ companyName: 'r64-int', color: '#333333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 6431 });
  base.staff = []; base.pendingEvents = []; base.label.cash = -100_000;
  advanceWeek(base);
  const baseInterest = base.finance.lastWeek?.interest ?? 0;

  const withCfo = newGame({ companyName: 'r64-int', color: '#333333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 6431 });
  withCfo.staff = [mkStaff('finance', 3, true, 'cfo_int', 0)]; withCfo.pendingEvents = []; withCfo.label.cash = -100_000; withCfo.automation.financeEnabled = true;
  advanceWeek(withCfo);
  const cfoInterest = withCfo.finance.lastWeek?.interest ?? 0;

  const withCfoOff = newGame({ companyName: 'r64-int', color: '#333333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 6431 });
  withCfoOff.staff = [mkStaff('finance', 3, true, 'cfo_int', 0)]; withCfoOff.pendingEvents = []; withCfoOff.label.cash = -100_000; withCfoOff.automation.financeEnabled = false;
  advanceWeek(withCfoOff);
  const offInterest = withCfoOff.finance.lastWeek?.interest ?? 0;

  check('3 星 CFO 启用：现金为负时透支利息约降至 76%（每星 -8%，上限 -40%）',
    baseInterest > 0 && cfoInterest > 0 && cfoInterest < baseInterest * 0.82 && cfoInterest > baseInterest * 0.7,
    { baseInterest, cfoInterest, ratio: +(cfoInterest / baseInterest).toFixed(3) });
  check('关闭财务权责：透支利息不减免（与无 CFO 相同）', offInterest === baseInterest, { baseInterest, offInterest });

  // 旧存档缺 lastTaxAuditAbsWeek 字段：触发事件不崩溃且可正常写入冷却
  const old = mkWorld(6441);
  delete (old as any).lastTaxAuditAbsWeek;
  let ok = true, err = '';
  try { triggerWeeklyEvents(old, stateRng(old)); old.date.absWeek += 1; triggerWeeklyEvents(old, stateRng(old)); } catch (e: any) { ok = false; err = String(e?.message ?? e); }
  check('旧存档缺 lastTaxAuditAbsWeek：周事件触发安全无异常', ok, { err });
}


/* ============================== 6) 财务闭环：周前一次性操作 + 渠道/零售分成 ============================== */
{
  const d = mkWorld(6450);
  d.label.cash = 10_000_000;
  d.label.totalCosts = 0; d.label.totalRevenue = 0;
  d.finance.ledger = { cash: d.label.cash, costs: 0, revenue: 0 };
  const cand = d.scoutPool[0];
  const terms = demandForType(cand, 'full360');
  const adv = Math.round(terms.advance);
  const beforeCash = d.label.cash;
  const signRes = signArtistAction(d, cand.id, { ...terms, advance: adv });
  const cashAfterSign = d.label.cash;
  const costsAfterSign = d.label.totalCosts;
  const revAfterSign = d.label.totalRevenue;
  advanceWeek(d);
  const rep = d.finance.lastWeek!;
  check('周前签约预付（一次性操作）计入下一份周报：preWeekCosts ≥ 预付、成本/净额同步体现、累计成本不重复累加', signRes.ok && cashAfterSign <= beforeCash - adv + 1 && (rep.preWeekCosts ?? 0) >= adv - 1 && rep.costTotal >= (rep.preWeekCosts ?? 0) && Math.abs((d.label.totalCosts - costsAfterSign) - (rep.costTotal - (rep.preWeekCosts ?? 0))) < 2 && Math.abs((d.label.totalRevenue - revAfterSign) - (rep.revenueTotal - (rep.preWeekRevenue ?? 0))) < 2, { adv, pre: rep.preWeekCosts, cost: Math.round(rep.costTotal), deltaCosts: Math.round(d.label.totalCosts - costsAfterSign), reportWeekCosts: Math.round(rep.costTotal - (rep.preWeekCosts ?? 0)) });
  check('周报现金恒等：cashStart + net = cashEnd = 实际现金；周前操作后现金变动 = 净额 - 周前净额', Math.abs(rep.cashStart + rep.net - rep.cashEnd) < 0.05 && Math.abs(rep.cashEnd - d.label.cash) < 0.05 && Math.abs((d.label.cash - cashAfterSign) - (rep.net - ((rep.preWeekRevenue ?? 0) - (rep.preWeekCosts ?? 0)))) < 0.05, { start: Math.round(rep.cashStart), net: Math.round(rep.net), end: Math.round(rep.cashEnd), actual: Math.round(d.label.cash) });
  check('周报 notes 明确说明含周前一次性投入', rep.notes.some((n) => n.includes('周推进前操作') && n.includes('一次性收支')), rep.notes);
  check('周报附带扣除的渠道零售分成信息：channelCuts 已进入财务细项（≥0）且非负', (rep.channelCuts ?? 0) >= 0 && (weekLineFromReport(rep).channelCuts ?? 0) === Math.round(rep.channelCuts ?? 0), { cuts: rep.channelCuts, lineCuts: weekLineFromReport(rep).channelCuts });

  const ctx = { explicit: false, holidaySeason: false, touring: false, diehardRatio: 0.2, genre: 'pop' as const };
  const it = computeRetailMix('digital', 2020, ['itunes'], ctx);
  const chain = computeRetailMix('physical', 1995, ['chainRetail'], ctx);
  const direct = computeRetailMix('physical', 2020, ['directStore'], ctx);
  check('渠道零售分成：iTunes 抽 30%、连锁唱片店抽 38%、直营只扣 10% 手续费且不再付经销商分成', near(it.storeCut, 0.30, 0.002) && near(chain.storeCut, 0.38, 0.002) && near(chain.distShareMult, 1, 1e-9) && near(direct.storeCut, 0.10, 0.002) && near(direct.distShareMult, 0, 1e-9), { it: it.storeCut, chain: chain.storeCut, chainDist: chain.distShareMult, direct: direct.storeCut, directDist: direct.distShareMult });
  const directDig = computeRetailMix('digital', 2020, ['directDigital'], ctx);
  check('官网数字直营抽 10% 支付手续费，不再按零售全价记收入', near(directDig.storeCut, 0.10, 0.002) && near(directDig.distShareMult, 0, 1e-9), { cut: directDig.storeCut });
}

/* ============================== 7) 粉丝不再“一直涨” & 不是随便谁都能成巨星 ============================== */
{
  const f0 = releaseWeeklyFanRate({ fansPct: 0.01, heat: 10, chartPos: null });
  const f1 = releaseWeeklyFanRate({ fansPct: 0.0, heat: 5, chartPos: null });
  check('冷门/低热度且未上榜的发行周直接掉粉（不再有最低 +0.04%/周保底）', f0 < 0 && f1 < 0, { f0, f1 });

  const d = mkWorld(6460);
  d.automation.masterAutopilot = false;
  const a = d.artists[0];
  a.policy = 'manual'; a.autoProduce = false; a.assignment = 'rest'; a.fans = 500_000; a.diehardFans = 100_000; a.fame = 50; a.publicRep = 72; a.fandomRep = 68; a.peakTier = 2; a.statusId = 'breakout'; a.energy = 100; a.stress = 0;
  let maxPct = 0; let prev = a.fans;
  for (let w = 0; w < 40; w++) { d.pendingEvents = []; advanceWeek(d); maxPct = Math.max(maxPct, a.fans / prev - 1); prev = a.fans; }
  check('r64：高口碑艺人 40 周无新作/无巡演/无通告：粉丝不再躺涨，真实净流失（>5%）', a.fans < 475_000, { fans: Math.round(a.fans), changePct: +((a.fans / 500_000 - 1) * 100).toFixed(1), maxWeekPct: +(maxPct * 100).toFixed(2) });

  const neutral = { fans: 1_000_000, diehardFans: 200_000, fame: 65, peakTier: 3, publicRep: 95, fandomRep: 90 } as Artist;
  for (let i = 0; i < 8; i++) addFans(neutral, 1, 0, 0);
  check('r64：高口碑中性 addFans 不再白送涨粉（8 周总涨幅 < 0.5%）', neutral.fans <= 1_005_000, { fans: neutral.fans });

  const lowTier = { fans: 6_000_000, diehardFans: 1_000_000, fame: 75, peakTier: 0, publicRep: 60, fandomRep: 60 } as Artist;
  const highTier = { fans: 6_000_000, diehardFans: 1_000_000, fame: 75, peakTier: 3, publicRep: 60, fandomRep: 60 } as Artist;
  addFans(lowTier, 1.3, 0, 0); addFans(highTier, 1.3, 0, 0);
  const dLow = lowTier.fans - 6_000_000, dHigh = highTier.fans - 6_000_000;
  check('名气+乐坛地位双软天花板：同为 600 万粉/名气 75，未成名艺人再强曝光也涨不动，一线档（peakTier 3）才有更大空间', dLow >= 0 && dHigh > dLow * 2, { dLow: Math.round(dLow), dHigh: Math.round(dHigh) });
}

/* ============================== 8) 电台口碑 ============================== */
{
  check('旧存档艺人缺 radioRep 时按 50 处理，bump 受 0–100 夹取', radioRepOf({} as any) === 50 && radioRepOf({ radioRep: 77.7 } as any) === 77.7, { def: radioRepOf({} as any) });
  const a = { radioRep: 99 } as Artist; bumpRadioRep(a, 5); const hi = a.radioRep;
  bumpRadioRep(a, -200); const lo = a.radioRep;
  check('radiopromo / 单曲 / 封杀 / payola 共用 bumpRadioRep：高封顶 100、低封底 0', hi === 100 && lo === 0, { hi, lo });
}

/* ============================== 9) Billboard Hot 100 规则（2026 YouTube 暂停 / 2027 回归 / Recurrent 历史） ============================== */
{
  const rows25 = conversionRows(2025), rows26 = conversionRows(2026), rows27 = conversionRows(2027);
  const r26 = Object.fromEntries(rows26.map((x) => [x.key, x]));
  const r27 = Object.fromEntries(rows27.map((x) => [x.key, x]));
  check('2025 仍计视频流；2026 YouTube 暂停报送 → Hot 100 折算表没有 video 行', rows25.some((x) => x.key === 'video') && !rows26.some((x) => x.key === 'video'), rows26.map((x) => x.key));
  check('2026 新规：Hot 100 点数口径权重 1 : 2.5 : 4（付费 1250 / 广告 3125 / 被动 5000 次 = 1 点）', near(r26.paid.divisor, 1250) && near(r26.ad.divisor, 3125) && near(r26.programmed.divisor, 5000), { paid: r26.paid.divisor, ad: r26.ad.divisor, prog: r26.programmed.divisor });
  check('2027 YouTube 回归：video 行恢复、付费:广告权重收窄至 1:1.5（1250 / 1875 / 视频 1875 / 被动 3125）', !!r27.video && near(r27.paid.divisor, 1250) && near(r27.ad.divisor, 1875) && near(r27.video.divisor, 1875) && near(r27.programmed.divisor, 3125), { paid: r27.paid.divisor, ad: r27.ad.divisor, video: r27.video.divisor, prog: r27.programmed.divisor });
  const s = { paid: 100, ad: 250, programmed: 400, video: 1000 };
  check('2026 加权流忽略视频（100 付费 + 250 广告 + 400 被动 = 300 等效流）；2027 视频回归按 2/3 计权', near(weightedStreams(s, 2026), 100 + 100 + 100, 0.01) && near(weightedStreams({ paid: 100, ad: 150, programmed: 0, video: 150 }, 2027), 100 + 100 + 100, 0.05), { y26: weightedStreams(s, 2026), y27: weightedStreams({ paid: 100, ad: 150, programmed: 0, video: 150 }, 2027) });
  const b26 = buildPointsBreakdown({ units: 1000, airplay: 10, jukebox: 0, streamsPaid: 10000, streamsAd: 25000, streamsProgrammed: 40000, streamsVideo: 999999, streamsTotal: 0, streamsWeighted: 0 } as any, 2026);
  check('2026 单曲点数拆分：视频流播放量再高也不计入（无 video 分项，总分不受影响）', !b26.breakdown.some((x) => x.key === 'video') && b26.points > 0, { parts: b26.breakdown.map((x) => x.key), points: Math.round(b26.points) });
  check('专辑 SEA 2026 不计视频（1000 付费 + 2500 广告音频 = 2 张）；2027 视频回归（1000 付费 + 1500 广告/视频 = 2 张）', near(albumSeaUnits(2026, { paid: 1000, ad: 2500, video: 99999 }), 2, 0.001) && near(albumSeaUnits(2027, { paid: 1000, ad: 750, video: 750 }), 2, 0.001), { sea26: albumSeaUnits(2026, { paid: 1000, ad: 2500, video: 99999 }), sea27: albumSeaUnits(2027, { paid: 1000, ad: 750, video: 750 }) });
  check('r65 校准：1998-12-05（第 49 周）起无商业单曲也可进 Hot 100（airplay-only），此前 1997/1998 第 48 周前必须有商业单曲，1999 起全年允许', !singleChartEligible({ kind: 'single', onSale: false } as any, 1997) && !singleChartEligible({ kind: 'single', onSale: false } as any, 1998, 48) && singleChartEligible({ kind: 'single', onSale: false } as any, 1998, 49) && singleChartEligible({ kind: 'single', onSale: false } as any, 1999), {});

  const rec1990 = recurrentRuleFor(1990), rec1991 = recurrentRuleFor(1991), rec2014 = recurrentRuleFor(2014), rec2016 = recurrentRuleFor(2016), rec2025 = recurrentRuleFor(2025);
  check('Recurrent 真实历史：1991-11-30 前无强制转出（tiers 空、hardCap 9999）', rec1990.tiers?.length === 0 && rec1990.hardCapWeeks >= 9999, { tiers: rec1990.tiers, hardCap: rec1990.hardCapWeeks });
  check('Recurrent 历史：1991 启用 20 周/#20，1992–2015 只有 20 周/#50 一档（无 52 周条款），2015-12-05 起才加 52 周/#25', rec1991.ageWeeks === 20 && rec1991.belowPos === 20 && rec2014.longWeeks > 9000 && !rec2014.tiers && rec2016.longWeeks === 52 && rec2016.longBelowPos === 25 && rec2025.tiers?.length === 4, { y1991: [rec1991.belowPos], y2014: [rec2014.longWeeks], y2016: [rec2016.longWeeks, rec2016.longBelowPos] });
}

/* ============================== 10) 颁奖季：提名门槛 / 终审 / 仪式信息 ============================== */
{
  const empty = newGame({ companyName: 'awards-empty', color: '#333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 6470 });
  const es = createAwardsSeason(empty, 2020);
  check('颁奖季不随便发奖：空厂牌世界所有类别因合格参评不足 5 件/位而空缺（0 提名）', es.nominations.length === 0 && es.skipped.length >= 4 && es.skipped.every((x) => x.reason.includes('未达最低 5 件/位门槛')), { skipped: es.skipped.map((x) => x.category) });
  check('1960 年尚无 VMA/AMA：只生成格莱美提名季，不硬发未创立奖项', createAwardsSeason(newGame({ companyName: 'awards-60', color: '#333', logo: 0, startYear: 1960, difficulty: 'sandbox', seed: 6471 }), 1960).nominations.every((n) => n.body === 'grammy'));

  const aw = newGame({ companyName: 'awards-year', color: '#2f6f68', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 6472 });
  aw.label.cash = 80_000_000; aw.label.fame = 45;
  for (let i = 0; i < 2 && aw.scoutPool.length; i++) {
    const cand = aw.scoutPool[i] ?? aw.scoutPool[0];
    const terms: any = demandForType(cand, 'full360');
    let okSign: any = null;
    for (const mult of [1.5, 2.2, 3.0]) { okSign = signArtistAction(aw, cand.id, { ...terms, advance: Math.max(1000, Math.round((terms.advance * mult) / 500) * 500) }); if (okSign.ok) break; }
    if (okSign?.ok) { const a = aw.artists[aw.artists.length - 1]; a.autoProduce = true; a.policy = 'balanced'; a.energy = 100; a.stress = 0; a.fame = 62; a.fans = Math.max(a.fans, 900_000); a.diehardFans = Math.max(a.diehardFans, 180_000); }
  }
  setMasterAutopilot(aw, true); aw.automation.autoRenew = true; aw.automation.autoTour = true; aw.automation.defaultProducePlan = 'album';
  let seasonAt50: any = null;
  for (let w = 0; w < 52; w++) {
    if (aw.label.cash < 5_000_000) aw.label.cash += 15_000_000;
    aw.pendingEvents = [];
    advanceWeek(aw);
    if (aw.date.year === 2020 && aw.date.week === 50 && aw.awardsSeason) seasonAt50 = clone(aw.awardsSeason);
  }
  const sum2020 = aw.summaries.find((x) => x.year === 2020);
  check('第 49 周公布颁奖季提名并写入 state（保留至年末），年末颁奖后清空颁奖季', !!seasonAt50 && seasonAt50.year === 2020 && seasonAt50.nominations.length >= 5 && !!sum2020 && aw.awardsSeason === undefined, { seasonNoms: seasonAt50?.nominations?.length, hasSummary: !!sum2020, seasonNow: aw.awardsSeason });
  check('提名数按规则：2020 格莱美四大通类各 8 位提名（2019 第 61 届起扩至 8），格莱美流派艺人 / VMA / AMA 各 5 位，且第一轮领跑者/分数/口碑齐全', !!seasonAt50 && seasonAt50.nominations.every((n: any) => { const want = n.body === 'grammy' && ['年度专辑', '年度制作', '年度歌曲', '最佳新人'].includes(n.category) ? 8 : 5; return n.nominees.length === want && n.nominees[0].seedScore >= n.nominees[1].seedScore && typeof n.nominees[0].note === 'string' && n.eligibleCount >= 5; }), { cats: seasonAt50?.nominations?.map((n: any) => `${n.bodyName}/${n.category}:${n.nominees.length}`) });
  const shows2020 = sum2020?.awards.shows ?? [];
  check('终审颁奖：每个奖的获奖者都来自提名名单，且带颁奖礼信息（场地/主持/嘉宾/顺序）与爆冷标记', shows2020.length === (seasonAt50?.nominations.length ?? -1) && shows2020.every((sh) => sh.nominees.some((n) => n.name === sh.winnerName) && !!sh.venue && !!sh.host && !!sh.presenter && sh.ceremonyOrder != null && typeof sh.isUpset === 'boolean'), { shows: shows2020.length, sample: shows2020[0] && { cat: shows2020[0].category, win: shows2020[0].winnerName, venue: shows2020[0].venue, upset: shows2020[0].isUpset } });
  check('年度总结记录旗下提名列表 playerNominations 与获奖列表 playerAwardsWon（无提名/获奖时也有数组）', Array.isArray(sum2020?.playerNominations) && Array.isArray(sum2020?.playerAwardsWon), { noms: sum2020?.playerNominations?.length, wins: sum2020?.playerAwardsWon?.length, sampleNoms: sum2020?.playerNominations });
  const finalAgain = sum2020 ? finalizeAwardsSeason({ ...aw, awardsSeason: seasonAt50 } as GameState, 2020) : null;
  check('终审投票使用已公布提名且结果确定（不会绕过提名临时塞人）', !!finalAgain && finalAgain.shows.length === shows2020.length);
}

/* ============================== 11) 论坛 r64 新玩法：Insider Tea & Survivor 动作 ============================== */
{
  const d = mkWorld(6480);
  const a = d.artists[0];
  a.buzz = 25; a.publicRep = 55; a.fandomRep = 55;
  (d.projects as any[]).push({ id: 'p_tea', artistId: a.id, title: '茶楼测试', type: 'single', status: 'finished', preHype: 0, tracks: [] });
  const c = ensureCommunity(d);
  c.tea = [{ id: 'tea_test', artistId: a.id, artistName: a.name, projectId: 'p_tea', projectTitle: '茶楼测试', claim: '传闻', kind: 'release_window', createdAbsWeek: d.date.absWeek, expiresAbsWeek: d.date.absWeek + 4, status: 'open' }];
  const tr = teaAction(d, 'tea_test', 'confirm');
  check('Insider Tea 官宣确认：企划预热 +8、话题 +5、状态 confirmed；重复处理被拒', tr.ok && c.tea[0].status === 'confirmed' && (d.projects as any[]).find((p) => p.id === 'p_tea')!.preHype === 8 && near(a.buzz, 30, 1e-6) && !teaAction(d, 'tea_test', 'confirm').ok, { ok: tr.ok, preHype: (d.projects as any[]).find((p) => p.id === 'p_tea')!.preHype, buzz: a.buzz });
  c.survivors = { rl_test: { id: 'sv_test', releaseId: 'rl_test', artistId: a.id, artistName: a.name, albumTitle: '测试专辑', alive: ['t1', 't2', 't3'], eliminated: [], round: 1, startedAbsWeek: 0, lastRoundAbsWeek: d.date.absWeek, log: [] } };
  const cash0 = d.label.cash;
  const sr = survivorSaveAction(d, 'rl_test');
  check('Album Survivor 粉丝救歌：扣 $6,000×年代系数、记录本轮 savedRound、每轮只能救一次', sr.ok && c.survivors.rl_test.savedRound === 1 && d.label.cash < cash0 && !survivorSaveAction(d, 'rl_test').ok, { ok: sr.ok, saved: c.survivors.rl_test.savedRound, cashDelta: Math.round(d.label.cash - cash0) });
  const oldSave = { community: { threads: [], predictions: [], boomerangs: [], nicknames: {}, rates: {}, fanPushUses: {}, fanWarUses: {}, antiBlackUntil: {}, seenKeys: [], lastWeekSync: -1, boomerangHits: 0, boomerangDodges: 0 } } as any;
  const ec = ensureCommunity(oldSave);
  check('旧存档 community 缺 tea/survivors 字段：ensureCommunity 自动补空结构', Array.isArray(ec.tea) && !!ec.survivors && typeof ec.survivors === 'object', { tea: ec.tea?.length, surv: Object.keys(ec.survivors ?? {}).length });
}

console.log(fails === 0 ? `\nR64 AUDIT PASS (${oks} checks)` : `\nR64 AUDIT FAIL (${fails} failed / ${oks} ok)`);
process.exit(fails ? 1 : 0);
