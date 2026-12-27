/**
 * r1023：厂牌年度规划（Imprint Annual Plan）
 *
 * 子厂牌不是「流派加成标签」，而是一家由主理人经营的小公司：
 *   - 每年年初（以及创立子厂牌 / 艺人划入转出时）由主理人排好本年度规划：
 *     每位艺人的定位、发片档期（单曲 / EP / 专辑）、每档制作预算、巡演窗口、宣传/粉丝经济重点，
 *     以及哪些板块老板亲自保留（老板保留的领域厂牌不会碰）。
 *   - 规划在总览待办 + 子厂牌矩阵 + 厂牌年度规划弹窗里提前给老板过目（只过目，不是审批）；
 *     老板可以随时在艺人档案里收回/下放某个板块，规划会自动重排并再次提醒。
 *   - 全权艺人由 autoProducePass / autoReleasePass / autoTourPass 按规划驱动：
 *     档期到了才立项、按计划类型与预算立项、到目标周才发片；不再随机乱立项、乱发片。
 *   - 只保留「发片与打单节奏」的艺人：规划照排、制作/公关/粉丝/巡演/周边/商务照常由团队管，
 *     但发片由老板亲自操作（制作完成的规划项目 autoRelease=false，等老板在制作企划 / 发行向导里发）。
 */
import type { Artist, GameState, Imprint, ImprintAnnualPlan, ImprintPlanArtist, ImprintPlanSlot, Project } from './types';
import { albumCommitmentOf } from './contracts';
import { dollarScale } from './eras';
import { DELEGATE_DOMAINS, DELEGATION_META, bossReservedDomains, delegationOf, labelHeadOfArtist } from './delegation';

const FOCUS_LABEL: Record<NonNullable<Imprint['focus']>, string> = {
  balanced: '均衡经营', hits: '金曲导向', artistic: '艺术口碑', scouting: '新星挖掘',
};

function hash01(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return (h % 100000) / 100000;
}

function roundK(n: number, k = 1000): number {
  return Math.round(n / k) * k;
}

function moneyShort(n: number): string {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1000) return `$${Math.round(n / 1000)}K`;
  return `$${Math.round(n)}`;
}

const PLAN_KEEP_YEARS = 8;

/** 计划年 startAbs（startYear 第 1 周 absWeek=0） */
export function planYearStartAbs(s: GameState, year: number): number {
  return (year - s.startYear) * 52;
}

/** 计划年某周（1–52）对应的 absWeek */
export function planWeekAbs(s: GameState, year: number, week: number): number {
  return planYearStartAbs(s, year) + Math.max(0, Math.min(51, Math.round(week) - 1));
}

export function planSlotAbsWeek(s: GameState, plan: ImprintAnnualPlan, slot: ImprintPlanSlot): number {
  return planWeekAbs(s, plan.year, slot.targetWeek);
}

function durationLabel(kind: ImprintPlanSlot['kind']): string {
  return kind === 'single' ? '单曲' : kind === 'ep' ? 'EP' : '专辑';
}

function kindBudget(kind: ImprintPlanSlot['kind'], scale: number, autoBudget: number): number {
  if (kind === 'single') return Math.max(10000 * scale, Math.min(autoBudget, 80000 * scale));
  if (kind === 'ep') return Math.max(15000 * scale, Math.min(autoBudget, 130000 * scale));
  return Math.max(20000 * scale, autoBudget);
}

/** 规划档期模板：艺人层级 + 厂牌定位 + 合约专辑承诺 */
function slotPatternFor(s: GameState, a: Artist, focus: NonNullable<Imprint['focus']>, role: ImprintPlanArtist['role']): ImprintPlanSlot['kind'][] {
  if (a.contract.type === 'management') return [];
  let pat: ImprintPlanSlot['kind'][];
  if (role === 'core') {
    pat = focus === 'artistic' ? ['album']
      : focus === 'scouting' ? ['single', 'ep']
      : ['single', 'album'];
  } else if (role === 'rising') {
    pat = focus === 'artistic' ? ['ep']
      : focus === 'scouting' ? ['single', 'single']
      : ['single', 'ep'];
  } else {
    pat = focus === 'artistic' ? ['single', 'ep']
      : ['single', 'single'];
  }
  // 合约还欠专辑：本年度一定有专辑档（把最后一个档期换成专辑；没有档期就加专辑）
  const commitLeft = albumCommitmentOf(a, s.date.absWeek).left;
  if (commitLeft > 0) {
    if (!pat.includes('album')) {
      if (pat.length === 0) pat = ['album'];
      else pat[pat.length - 1] = 'album';
    }
  }
  // 当前已有在制 / 已录完待发的项目占档：少排新项目
  const busy = s.projects.filter((p) => p.artistId === a.id && p.status !== 'abandoned' && (p.type === 'single' ? p.status === 'recording' : p.status === 'recording' || p.status === 'finished')).length;
  if (busy > 0) pat = pat.slice(Math.min(busy, pat.length));
  return pat.slice(0, 2);
}

function buildPlanArtist(s: GameState, imp: Imprint, a: Artist, year: number, source: ImprintAnnualPlan['source']): ImprintPlanArtist {
  const focus = imp.focus ?? 'balanced';
  const head = labelHeadOfArtist(s, a)?.head;
  const delegation = delegationOf(s, a);
  const scale = dollarScale(year);
  const autoBudget = Math.max(20000 * scale, s.automation.autoProduceBudget ?? 150000 * scale);
  const fanScore = Math.log10(Math.max(1, a.fans)) * 5 + Math.log10(Math.max(1, a.diehardFans ?? 0)) * 2;
  const role: ImprintPlanArtist['role'] = (a.fame >= 62 || (a.diehardFans ?? 0) >= 180000 || a.fans >= 700000 || fanScore >= 38) ? 'core'
    : (a.fame >= 30 || a.fans >= 100000 || fanScore >= 27) ? 'rising' : 'developing';
  const kinds = slotPatternFor(s, a, focus, role);
  const isMidYear = planYearStartAbs(s, year) < planYearStartAbs(s, s.startYear) || (year === s.date.year && s.date.week > 4 && source !== 'start_of_year');
  const minWeek = isMidYear ? Math.min(45, s.date.week + 9) : 4;
  const slots: ImprintPlanSlot[] = [];
  const baseByIdx = (kind: ImprintPlanSlot['kind'], idx: number): number => {
    if (idx === 0) return kind === 'single' ? 14 : kind === 'ep' ? 22 : 29;
    return kind === 'album' ? 33 : 35;
  };
  kinds.forEach((kind, idx) => {
    const spread = (hash01(`${imp.id}|${a.id}|${year}|w${idx}`) - 0.5) * 8;
    let week = clampInt(Math.round(baseByIdx(kind, idx) + spread), 4, 48);
    if (week < minWeek) week = clampInt(minWeek + idx * 6, 4, 52);
    // 同一艺人两个档期至少隔开 8 周
    if (idx > 0 && slots.length && week < slots[slots.length - 1].targetWeek + 8) week = clampInt(slots[slots.length - 1].targetWeek + 8, 4, 52);
    slots.push({
      id: `${year}:${imp.id}:${a.id}:${idx}:${kind}`,
      kind,
      targetWeek: week,
      budget: roundK(kindBudget(kind, scale, autoBudget), 1000),
      note: `${durationLabel(kind)}档期 · 目标第 ${week} 周`,
    });
  });
  const canTour = a.contract.type === 'full360' || a.contract.type === 'management' || a.contract.type === 'indentured';
  const tourEnabled = canTour && (role === 'core' || (role === 'rising' && focus !== 'artistic' && focus !== 'scouting'));
  const lastSlotWeek = slots.length ? slots[slots.length - 1].targetWeek : 0;
  let tourWeek: number | undefined;
  if (tourEnabled) {
    tourWeek = lastSlotWeek > 0 ? clampInt(lastSlotWeek + 8, 20, 50) : clampInt(28 + Math.round(hash01(`${imp.id}|${a.id}|${year}|tour`) * 8), 20, 44);
  }
  const reserved = bossReservedDomains(s, a);
  const promoFocus = focus === 'hits'
    ? '主打单曲集中投电台 / 流媒体与短视频，首单优先保榜；粉圈会员与应援按周维护，不碰负面公关底线。'
    : focus === 'artistic'
      ? '控制曝光频次，宣传偏口碑、乐评与长线内容；少做打折冲量，周边以限量为主。'
      : focus === 'scouting'
        ? '低成本铺量：多跑电台 / 校园 / 短视频试水，会员俱乐部先养核心粉，不急着砸大钱。'
        : '每波发片配一轮基础宣传与电台派台；会员内容、限定掉落与周边稳定维护，现金优先留安全垫。';
  const reservedTxt = reserved.length ? `老板亲自保留：${reserved.join('、')}——厂牌不碰这些板块。` : '';
  const angle = a.contract.type === 'management'
    ? '经纪约：不排唱片发行档期，重点放在巡演、商务通告、品牌代言与粉丝经济。'
    : role === 'core' ? `${FOCUS_LABEL[focus]} · 厂牌核心艺人：${slots.length ? slots.map((x) => `${durationLabel(x.kind)}（目标第 ${x.targetWeek} 周）`).join(' + ') : '本年无新增制作档'}${tourEnabled ? '，并安排一轮巡演' : ''}。`
      : role === 'rising' ? `${FOCUS_LABEL[focus]} · 上升期：${slots.length ? slots.map((x) => `${durationLabel(x.kind)}（目标第 ${x.targetWeek} 周）`).join(' + ') : '本年无新增制作档'}，先把基本盘与口碑打稳。`
        : `${FOCUS_LABEL[focus]} · 新人培育：${slots.length ? slots.map((x) => `${durationLabel(x.kind)}（目标第 ${x.targetWeek} 周）`).join(' + ') : '本年无新增制作档'}，控制预算、多试水。`;
  const managerNote = [
    reservedTxt,
    head ? `主理人 ${head.name}（${'★'.repeat(head.skill)}）统筹；` : '',
    slots.length && !delegation.produce ? '制作企划老板亲自管：档期只是建议窗口，不自动立项；' : '',
    slots.length && delegation.produce && !delegation.release ? '发片与打单老板亲自管：厂牌只负责把作品做好，完成时间会提前在待办提醒。' : '',
    !slots.length && s.projects.some((p) => p.artistId === a.id && p.status !== 'abandoned') ? '当前在制 / 待发项目占档，本年不重复排新制作。' : '',
  ].filter(Boolean).join(' ');
  return {
    artistId: a.id, artistName: a.name, role, angle, slots,
    tourPlan: {
      enabled: tourEnabled,
      ...(tourEnabled && tourWeek != null ? { targetWeek: tourWeek } : {}),
      note: tourEnabled
        ? (slots.length ? `最后一张计划作品发行后约第 ${tourWeek} 周启动巡演，由巡演与周边总监按号召力选场馆规格。` : `年中约第 ${tourWeek} 周安排巡演，视档期与体能由巡演总监执行。`)
        : (!canTour ? '当前合约不含巡演经营权（唱片约 / 发行授权约）' : '本年不走大型巡演档期，保留粉丝经济与小型活动。'),
    },
    promoPlan: promoFocus,
    managerNote,
    bossReserved: reserved,
  };
}

function clampInt(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, Math.round(n)));
}

export function buildImprintAnnualPlan(s: GameState, imp: Imprint, year: number, source: ImprintAnnualPlan['source']): ImprintAnnualPlan {
  const main = s.imprints.find((i) => i.isMain) ?? s.imprints[0];
  const roster = s.artists.filter((a) => a.status === 'active' && (a.imprintId ?? main?.id) === imp.id);
  const head = s.staff.find((x) => x.id === imp.headStaffId && x.enabled);
  const items = roster.map((a) => buildPlanArtist(s, imp, a, year, source));
  const scale = dollarScale(year);
  let rawBudget = 0;
  for (const it of items) {
    rawBudget += it.slots.reduce((t, sl) => t + sl.budget, 0);
    if (it.tourPlan.enabled) rawBudget += (it.role === 'core' ? 140000 : 70000) * scale;
    rawBudget += 25000 * scale; // 宣传 / 粉丝经济 / 周边储备
  }
  // 按公司安全现金缩放（不把规划做成空头支票）：预算口径只写计划支出，实际每笔仍受现金与周预算约束
  const cashCap = Math.max(50000 * scale, Math.max(0, s.label.cash) * 0.35);
  const ratio = rawBudget > 0 ? Math.max(0.2, Math.min(1, cashCap / rawBudget)) : 1;
  for (const it of items) {
    for (const sl of it.slots) sl.budget = Math.max(5000 * Math.round(scale), roundK(sl.budget * ratio, 1000));
  }
  const budget = items.reduce((t, it) => t + it.slots.reduce((x, sl) => x + sl.budget, 0) + (it.tourPlan.enabled ? (it.role === 'core' ? 140000 : 70000) * scale * ratio : 0) + 25000 * scale * ratio, 0);
  const nSlots = items.reduce((t, it) => t + it.slots.length, 0);
  const nTours = items.filter((it) => it.tourPlan.enabled).length;
  const focus = imp.focus ?? 'balanced';
  const headline = items.length
    ? `${imp.name} ${year} 年度规划：${items.length} 组艺人 · ${nSlots} 个发片档${nTours ? ` · ${nTours} 轮巡演` : ''} · 规划预算约 ${moneyShort(budget)}（${FOCUS_LABEL[focus]}）`
    : `${imp.name} ${year} 年度规划：当前没有旗下艺人，暂不排档期。`;
  return {
    year,
    createdAtAbsWeek: s.date.absWeek,
    createdWeek: s.date.week,
    source,
    seen: false,
    headline,
    focus,
    budget: roundK(budget, 1000),
    items,
    notes: [
      head ? `本规划由主理人 ${head.name}（${'★'.repeat(head.skill)}${'☆'.repeat(5 - head.skill)}）拟定并在年初提前呈报老板过目；老板过目不等于逐项审批，日常执行由厂牌全权负责。` : '该厂牌目前没有在岗主理人，规划仅供参考；任命主理人后由主理人接管。',
      '规划口径：制作档期预算 + 巡演储备 + 宣传 / 粉丝经济 / 周边储备；实际支出仍受公司现金、周预算上限与艺人状态约束，档期可能顺延。',
      '老板在艺人档案里保留的板块（如「发片与打单节奏」），厂牌不会越权代做；年中签约、转出、收回权限都会自动更新规划并重新提醒过目。',
    ],
  };
}

export function currentImprintPlan(s: GameState, imp: Imprint, year = s.date.year): ImprintAnnualPlan | undefined {
  return imp.annualPlans?.find((p) => p.year === year);
}

/** 为单个子厂牌确保本年度规划存在；返回是否新建 */
export function ensureImprintAnnualPlanFor(s: GameState, imp: Imprint, year = s.date.year, source: ImprintAnnualPlan['source'] = 'start_of_year'): ImprintAnnualPlan | null {
  if (imp.isMain) return null;
  if (!imp.annualPlans) imp.annualPlans = [];
  const existing = currentImprintPlan(s, imp, year);
  if (existing) return existing;
  const plan = buildImprintAnnualPlan(s, imp, year, source);
  imp.annualPlans.push(plan);
  imp.annualPlans.sort((a, b) => a.year - b.year);
  if (imp.annualPlans.length > PLAN_KEEP_YEARS) imp.annualPlans = imp.annualPlans.slice(-PLAN_KEEP_YEARS);
  return plan;
}

/** 每年年初 / 迁移：为所有有主理人的子厂牌补齐本年度规划（已有则不覆盖） */
export function ensureImprintAnnualPlans(s: GameState, year = s.date.year, source: ImprintAnnualPlan['source'] = 'start_of_year'): number {
  let n = 0;
  for (const imp of s.imprints) {
    if (imp.isMain) continue;
    const had = !!currentImprintPlan(s, imp, year);
    const plan = ensureImprintAnnualPlanFor(s, imp, year, source);
    if (plan && !had && plan.items.length > 0) n += 1;
  }
  return n;
}

/** 艺人划入 / 转出子厂牌时的规划增删（保留其他艺人的档期）；返回更新后的规划 */
export function refreshImprintPlanRoster(s: GameState, imp: Imprint, year = s.date.year, source: ImprintAnnualPlan['source'] = 'roster_change'): ImprintAnnualPlan | null {
  if (imp.isMain) return null;
  let plan: ImprintAnnualPlan | null = currentImprintPlan(s, imp, year) ?? null;
  if (!plan) plan = ensureImprintAnnualPlanFor(s, imp, year, 'label_created');
  if (!plan) return null;
  const main = s.imprints.find((i) => i.isMain) ?? s.imprints[0];
  const roster = s.artists.filter((a) => a.status === 'active' && (a.imprintId ?? main?.id) === imp.id);
  const ids = new Set(roster.map((a) => a.id));
  let changed = false;
  // 转出 / 离队：删除条目
  const before = plan.items.length;
  plan.items = plan.items.filter((it) => ids.has(it.artistId));
  if (plan.items.length !== before) changed = true;
  // 新划入：按当前状态新增条目
  for (const a of roster) {
    if (plan.items.some((it) => it.artistId === a.id)) continue;
    plan.items.push(buildPlanArtist(s, imp, a, year, source));
    changed = true;
  }
  // 已有条目：同步老板亲自保留的领域（例如把 B 改成「只保留发片与打单」后，规划要立刻写明 B 的发片归老板）
  for (const it of plan.items) {
    const a = s.artists.find((x) => x.id === it.artistId);
    if (!a) continue;
    const reserved = bossReservedDomains(s, a);
    if (reserved.join('|') !== it.bossReserved.join('|')) { it.bossReserved = reserved; changed = true; }
  }
  if (!changed) return plan;
  // 重算预算、标题，标记待过目
  const scale = dollarScale(year);
  let rawBudget = 0;
  for (const it of plan.items) {
    rawBudget += it.slots.reduce((t, sl) => t + sl.budget, 0);
    if (it.tourPlan.enabled) rawBudget += (it.role === 'core' ? 140000 : 70000) * scale;
    rawBudget += 25000 * scale;
  }
  const cashCap = Math.max(50000 * scale, Math.max(0, s.label.cash) * 0.35);
  const ratio = rawBudget > 0 ? Math.max(0.2, Math.min(1, cashCap / rawBudget)) : 1;
  for (const it of plan.items) for (const sl of it.slots) sl.budget = Math.max(5000 * Math.round(scale), roundK(sl.budget * ratio, 1000));
  plan.budget = roundK(plan.items.reduce((t, it) => t + it.slots.reduce((x, sl) => x + sl.budget, 0) + (it.tourPlan.enabled ? (it.role === 'core' ? 140000 : 70000) * scale * ratio : 0) + 25000 * scale * ratio, 0), 1000);
  const nSlots = plan.items.reduce((t, it) => t + it.slots.length, 0);
  const nTours = plan.items.filter((it) => it.tourPlan.enabled).length;
  plan.headline = plan.items.length
    ? `${imp.name} ${year} 年度规划：${plan.items.length} 组艺人 · ${nSlots} 个发片档${nTours ? ` · ${nTours} 轮巡演` : ''} · 规划预算约 ${moneyShort(plan.budget)}（${FOCUS_LABEL[plan.focus]}）`
    : `${imp.name} ${year} 年度规划：当前没有旗下艺人，暂不排档期。`;
  plan.seen = false;
  delete plan.seenAbsWeek;
  plan.createdAtAbsWeek = s.date.absWeek;
  plan.createdWeek = s.date.week;
  plan.source = source;
  if (!plan.notes.some((x) => x.includes('年中调整'))) plan.notes.push('年中调整：艺人阵容或权限发生变化，本规划已重排并重新呈报老板过目。');
  return plan;
}

/** 当前年度还没过目的厂牌规划（只算有在岗主理人且有艺人的子厂牌） */
export function pendingImprintPlans(s: GameState, year = s.date.year): { imprint: Imprint; plan: ImprintAnnualPlan }[] {
  const out: { imprint: Imprint; plan: ImprintAnnualPlan }[] = [];
  for (const imp of s.imprints) {
    if (imp.isMain) continue;
    const head = s.staff.find((x) => x.id === imp.headStaffId && x.enabled);
    if (!head) continue;
    const plan = currentImprintPlan(s, imp, year);
    if (plan && !plan.seen && plan.items.length > 0) out.push({ imprint: imp, plan });
  }
  return out;
}

/** 艺人当前的厂牌年度规划（只对子厂牌 + 有在岗主理人的艺人返回；老板全管的主厂牌艺人不走厂牌规划） */
export function planContextForArtist(s: GameState, a: Artist, year = s.date.year): { imprint: Imprint; plan: ImprintAnnualPlan; item: ImprintPlanArtist } | null {
  const lh = labelHeadOfArtist(s, a);
  if (!lh) return null;
  const plan = currentImprintPlan(s, lh.imprint, year);
  if (!plan) return null;
  const item = plan.items.find((x) => x.artistId === a.id);
  if (!item) return null;
  return { imprint: lh.imprint, plan, item };
}

/** 规划中第一个还没被立项（无 planSlotId 项目）的档期 */
export function nextOpenPlanSlot(s: GameState, a: Artist, year = s.date.year): { plan: ImprintAnnualPlan; item: ImprintPlanArtist; slot: ImprintPlanSlot; targetAbsWeek: number } | null {
  const pc = planContextForArtist(s, a, year);
  if (!pc) return null;
  for (const slot of pc.item.slots) {
    const used = s.projects.some((p) => p.artistId === a.id && p.status !== 'abandoned' && p.planSlotId === slot.id);
    if (!used) return { plan: pc.plan, item: pc.item, slot, targetAbsWeek: planSlotAbsWeek(s, pc.plan, slot) };
  }
  return null;
}

/** 根据项目上的 planSlotId 找回规划档期与目标周 */
export function planSlotForProject(s: GameState, project: Project): { plan: ImprintAnnualPlan; item: ImprintPlanArtist; slot: ImprintPlanSlot; targetAbsWeek: number } | null {
  if (!project.planSlotId) return null;
  const artist = s.artists.find((a) => a.id === project.artistId);
  if (!artist) return null;
  const lh = labelHeadOfArtist(s, artist);
  if (!lh) return null;
  for (const plan of lh.imprint.annualPlans ?? []) {
    for (const item of plan.items) {
      if (item.artistId !== artist.id) continue;
      const slot = item.slots.find((x) => x.id === project.planSlotId);
      if (slot) return { plan, item, slot, targetAbsWeek: planSlotAbsWeek(s, plan, slot) };
    }
  }
  return null;
}

/** 某厂牌本年度规划里已立项 / 已发行 / 已用预算（给 UI 看执行进度） */
export function planProgress(s: GameState, plan: ImprintAnnualPlan): { planned: number; started: number; released: number; slots: { slot: ImprintPlanSlot; artistName: string; projectId?: string; status: '未立项' | '制作中' | '待发行' | '已发行' | '已被老板发行' }[] } {
  const out: { slot: ImprintPlanSlot; artistName: string; projectId?: string; status: '未立项' | '制作中' | '待发行' | '已发行' | '已被老板发行' }[] = [];
  let started = 0, released = 0;
  for (const item of plan.items) {
    for (const slot of item.slots) {
      const proj = s.projects.find((p) => p.artistId === item.artistId && p.status !== 'abandoned' && p.planSlotId === slot.id);
      let status: '未立项' | '制作中' | '待发行' | '已发行' | '已被老板发行' = '未立项';
      if (proj) {
        started += 1;
        const relDone = proj.type === 'single' ? proj.tracks[0] && proj.tracks[0].singleReleaseId : !!proj.releaseId;
        if (proj.status === 'recording') status = '制作中';
        else if (relDone) { status = '已发行'; released += 1; }
        else status = '待发行';
      }
      out.push({ slot, artistName: item.artistName, projectId: proj?.id, status });
    }
  }
  return { planned: out.length, started, released, slots: out };
}