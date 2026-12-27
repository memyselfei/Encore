/**
 * r1021：员工代管交接（Staff Takeover）
 *
 * 老板之前要自己逐项点所有事——招了人还得亲自安排巡演、周边、粉丝经济。现在统一成一条规则：
 *   · 只要公司里有在岗员工（经纪人 / 制作 / 发行 / 宣传 / 巡演周边 / 商务），
 *     还是「手动经营」的艺人就默认交给员工按「均衡发展 + 自动企划」代管；
 *   · 交接那一刻给老板留一张「员工安排交接单」（谁负责什么 + 默认打法），
 *     在总览页的待办 & 艺人档案 → 概述页都能看到，老板点「已过目」才算看完；
 *   · 老板随时可以在艺人档案里把某位艺人改回「手动经营」自己亲管。
 *
 * 同时负责：新签 / 回签 / 新招人 / 员工复岗时，优先把艺人派给空闲经纪人（不再优先让老板直管）。
 */
import type { Artist, GameState, RoleId, StaffMember, StaffTakeover } from './types';
import { applyDelegationPreset, fullDelegation, isNoneDelegated, labelHeadOfArtist } from './delegation';

export const TAKEOVER_SOURCE_LABEL: Record<StaffTakeover['source'], string> = {
  sign: '新签 / 回签时自动交接',
  hire: '新同事入职后接管',
  enable: '员工复岗后接管',
  autopilot: '一键托管接管',
  migrate: '升级后自动交接（旧存档）',
};

/** 员工岗位 → 对交给他的艺人具体负责什么（写进交接单，给老板过目） */
const DUTY_BY_ROLE: Partial<Record<RoleId, string>> = {
  manager: '日常排期（休整 / 创作 / 排练 / 宣传）、情绪与健康照料、合约到期自动续约',
  production: '按「均衡发展」自动立项新企划（单曲 / EP / 专辑），在预算内把关质量',
  release: '自动排期发片、电台派台，专辑发完后自动打后续单曲',
  promo: '自动公关 + 宣传投放 + 粉丝经济 / 粉圈运营（会员、限定掉落、打投）',
  live: '自动筹办巡演（按号召力选场馆场次）+ 自动上新 / 补货周边',
  booking: '自动筛选并接下达标的商务通告（商演 / 代言 / 综艺 / 跨界）',
};

/** 交接单与总览卡片里展示岗位的顺序 */
export const TAKEOVER_ROLE_ORDER: RoleId[] = ['manager', 'production', 'release', 'promo', 'live', 'booking'];

const ROLE_LABEL: Record<string, string> = {
  manager: '经纪人', production: '制作与企划总监', release: '发行与企划总监', promo: '宣传与电台总监',
  live: '巡演与周边总监', booking: '商务经纪总监', finance: '财务总监（CFO）', head: '厂牌主理人', ar: 'A&R / 选秀总监', supply: '渠道与供应链总监',
};

/** 当前在岗且职责对得上「艺人日常经营」的员工 */
export function onDutyTakeoverStaff(s: GameState): StaffMember[] {
  return s.staff.filter((x) => x.enabled && TAKEOVER_ROLE_ORDER.includes(x.role));
}

/** 该艺人是否已交给员工 / 厂牌代管（r1023：按分工判断；有任意领域交给团队就算代管。旧存档按旧方针兜底） */
export function isStaffManaged(a: Artist): boolean {
  if (a.delegation) return !isNoneDelegated(a.delegation);
  return a.policy !== 'manual';
}

/** 还在老板手里（手动经营）且公司里有在岗员工能接 —— 就该自动交接。
 *  r1023：已经有明确分工（哪怕是老板全管 / 自定义）的艺人不自动卷走，避免 A 怎样 B 就怎样。 */
export function needsStaffTakeover(s: GameState, a: Artist): boolean {
  if (a.status !== 'active' || a.delegation || a.policy !== 'manual') return false;
  return onDutyTakeoverStaff(s).length > 0;
}

/** 找一位空闲且启用的经纪人（每人最多带 capacity=3 组） */
export function findFreeAgent(s: GameState, excludeArtistId?: string): StaffMember | null {
  for (const st of s.staff) {
    if (st.role !== 'manager' || !st.enabled) continue;
    const ids = (st.assignedArtistIds ?? []).filter((id) => id !== excludeArtistId);
    if (ids.length < (st.capacity ?? 3)) return st;
  }
  return null;
}

/**
 * 新签 / 回签时给艺人安排经纪人：优先派给空闲经纪人；没有空闲经纪人时才轮老板直管（上限 BOSS_AGENT_CAP）。
 * 返回是否已经派到经纪人手里。
 */
export function assignNewArtistAgent(s: GameState, a: Artist, bossCap: number): boolean {
  // 先清掉旧挂靠
  for (const st of s.staff) if (st.assignedArtistIds?.length) st.assignedArtistIds = st.assignedArtistIds.filter((id) => id !== a.id);
  a.agentId = null;
  const free = findFreeAgent(s, a.id);
  if (free) {
    free.assignedArtistIds = [...(free.assignedArtistIds ?? []), a.id];
    a.agentId = free.id;
    return true;
  }
  const bossManaged = s.artists.filter((x) => !x.agentId && x.id !== a.id).length;
  if (bossManaged < bossCap) { a.agentId = null; return false; }
  // 理论上签约前已校验过不会走到这里；兜底保持 null
  return false;
}

/** 从在岗员工里拼出「谁负责哪一块」的快照 */
export function buildAssignments(s: GameState, a: Artist): StaffTakeover['assignments'] {
  const out: StaffTakeover['assignments'] = [];
  const seen = new Set<RoleId>();
  // 经纪人优先显示「负责 TA 的那位」
  for (const role of TAKEOVER_ROLE_ORDER) {
    const duty = DUTY_BY_ROLE[role] ?? '';
    let st: StaffMember | undefined;
    if (role === 'manager' && a.agentId) st = s.staff.find((x) => x.id === a.agentId && x.enabled);
    if (!st) st = s.staff.find((x) => x.role === role && x.enabled);
    if (!st) continue;
    if (seen.has(role)) continue;
    seen.add(role);
    out.push({ role, roleLabel: ROLE_LABEL[role] ?? role, staffName: st.name, duty });
  }
  return out;
}

/** 交接单的默认打法（当时代管用的方针） */
function takeoverPlan(a: Artist): string[] {
  const plan: string[] = [];
  plan.push(a.policy === 'manual' ? '经营方针：均衡发展（自动排期：休整 / 创作 / 排练 / 宣传轮转）' : `经营方针：${a.policy === 'balanced' ? '均衡发展' : a.policy === 'hit' ? '冲榜' : '回血'}`);
  plan.push(a.autoProduce ? '自动企划：开（制作主管会在预算内自动立项单曲 / EP / 专辑）' : '自动企划：关（只做经营与排期，不自动立项）');
  plan.push('发片排期 / 电台派台 / 后续单曲：发行总监自动跟进');
  plan.push('公关、宣传投放、粉丝经济与粉圈运营：宣传总监自动执行');
  plan.push('巡演与周边：巡演与周边总监按条件自动筹办 / 上新（可在「自动化」里关闭「自动巡演」）');
  plan.push('商务通告：商务总监自动接洽达标通告');
  return plan;
}

function buildTakeover(s: GameState, a: Artist, source: StaffTakeover['source']): StaffTakeover {
  return {
    absWeek: s.date.absWeek, year: s.date.year, week: s.date.week,
    source,
    assignments: buildAssignments(s, a),
    plan: takeoverPlan(a),
    seen: false,
  };
}

/**
 * 把某位艺人从「老板亲管」交给员工代管，并生成一张待过目的交接单。
 * 返回是否真的发生了交接（已经在员工手里且不强制时返回 false）。
 */
export function applyStaffTakeover(s: GameState, a: Artist, source: StaffTakeover['source'], opts?: { force?: boolean }): boolean {
  // r1023：已经有明确分工的艺人，任何自动流程都不覆盖（老板要改分工只能自己在艺人档案里改）
  if (a.delegation && !opts?.force) return false;
  const wasManaged = isStaffManaged(a);
  if (wasManaged && !opts?.force) return false;
  if (!opts?.force && onDutyTakeoverStaff(s).length === 0) return false;
  // 有主理人的子厂牌：直接归厂牌全权（由主理人按年度规划执行，不再塞员工交接单）
  const label = labelHeadOfArtist(s, a);
  if (label) {
    applyDelegationPreset(s, a, 'imprint');
    return true;
  }
  if (a.policy === 'manual') a.policy = 'balanced';
  a.autoProduce = true;
  a.delegation = fullDelegation();
  a.delegationPreset = 'staff';
  // 找一个经纪人（没有就保持老板直管）
  if (!a.agentId || !s.staff.some((x) => x.id === a.agentId && x.enabled)) {
    const free = findFreeAgent(s, a.id);
    if (free) {
      for (const st of s.staff) if (st.assignedArtistIds?.length) st.assignedArtistIds = st.assignedArtistIds.filter((id) => id !== a.id);
      free.assignedArtistIds = [...(free.assignedArtistIds ?? []), a.id];
      a.agentId = free.id;
    }
  }
  a.staffTakeover = buildTakeover(s, a, source);
  return true;
}

/** 把所有还在老板手里的艺人一次性交给员工代管（招人 / 复岗 / 一键托管时用），返回交接人数 */
export function takeoverAllManualArtists(s: GameState, source: StaffTakeover['source']): number {
  if (onDutyTakeoverStaff(s).length === 0) return 0;
  let n = 0;
  for (const a of [...s.artists]) {
    // r1023：只交接还没配置分工的旧式「手动艺人」；有自定义分工 / 已归厂牌的艺人不碰
    if (a.delegation) continue;
    if (applyStaffTakeover(s, a, source)) n += 1;
  }
  return n;
}

/** 老板点「已过目」 */
export function markTakeoverSeen(s: GameState, artistId: string, seen = true): boolean {
  const a = s.artists.find((x) => x.id === artistId);
  if (!a?.staffTakeover) return false;
  a.staffTakeover.seen = seen;
  if (seen) a.staffTakeover.seenAbsWeek = s.date.absWeek; else delete a.staffTakeover.seenAbsWeek;
  return true;
}

/** 待老板过目的交接单（只在艺人还在旗下时算） */
export function pendingTakeovers(s: GameState): { artist: Artist; takeover: StaffTakeover }[] {
  return s.artists
    .filter((a) => a.staffTakeover && !a.staffTakeover.seen)
    .map((a) => ({ artist: a, takeover: a.staffTakeover! }))
    .sort((x, y) => y.takeover.absWeek - x.takeover.absWeek);
}

/** 老板把艺人改回「手动经营」后调用：撤回代管交接单（老板已经自己接手，不需要再过目） */
export function clearTakeover(s: GameState, artistId: string): void {
  const a = s.artists.find((x) => x.id === artistId);
  if (a) delete a.staffTakeover;
}

/** 总览页待办用的一句话摘要 */
export function takeoverHeadline(t: StaffTakeover): string {
  const names = t.assignments.slice(0, 3).map((x) => `${x.roleLabel} ${x.staffName}`).join('、');
  return names ? `交给员工：${names}${t.assignments.length > 3 ? ' 等' : ''}` : '已交给员工代管';
}