/**
 * r1023：逐艺人分工（ArtistDelegation）
 *
 * 以前的自动代管只有「经营方针 manual / balanced / hit / recover + 自动企划开/关」两把大开关：
 *   - 要么整个人交给员工，要么整个人回到老板手里，没法做到「只保留发片与打单，其余交给团队」；
 *   - 招人 / 复岗 / 一键托管会遍历所有 manual 艺人统一改方针，把老板单独留下的艺人一起卷走（A 怎样 B 就怎样）；
 *   - 子厂牌只是流派加成标签，没有独立的年度规划与执行边界。
 *
 * 现在每个艺人各自存一份 9 领域分工（true = 交给员工 / 子厂牌，false = 老板亲自管）：
 *   schedule 日常排期与照料（经纪人）
 *   produce  制作企划（制作总监按预算立项、录音）
 *   release  发片与打单节奏（发行总监：发片时间、先行曲/后续单曲、电台派台→上架、回归企划执行器、自动宣传投放）
 *   pr       公关维护（反黑澄清）
 *   fan      粉丝经济（会员 / 内容 / 限定掉落 / 应援冲榜 / 合规打投）
 *   tour     巡演安排（巡演总监自动筹办）
 *   merch    周边运营（周边上新）
 *   booking  商务通告 / 品牌代言 / 音乐同步
 *   renew    合约到期自动续约
 *
 * 每个艺人的分工互相独立：改 A 不会动 B；招人 / 复岗 / 一键托管只处理没有自定义分工的艺人。
 * 把艺人划入有主理人的子厂牌 = 默认「厂牌全权」，由主理人按年度规划执行；老板保留的领域（如发片与打单）不会被厂牌碰。
 */
import type { Artist, ArtistDelegation, DelegateDomain, GameState, Imprint, StaffMember } from './types';
export type { DelegateDomain } from './types';

export const DELEGATE_DOMAINS: DelegateDomain[] = ['schedule', 'produce', 'release', 'pr', 'fan', 'tour', 'merch', 'booking', 'renew'];

export const DELEGATION_META: Record<DelegateDomain, { label: string; short: string; desc: string; icon: string }> = {
  schedule: { label: '日常排期与照料', short: '排期照料', desc: '员工按经营风格自动安排休整 / 创作 / 排练 / 宣传，并照料艺人的情绪与健康状态。', icon: '🗓️' },
  produce: { label: '制作企划', short: '制作企划', desc: '制作总监按预算自动立项、选制作人 / 录音棚并录音（老板保留发片时，录完会等老板自己安排发行）。', icon: '🎚️' },
  release: { label: '发片与打单节奏', short: '发片打单', desc: '发行总监决定什么时候发单 / 发专、打哪首先行曲或后续曲、电台派台何时上架，以及回归企划自动执行。老板保留这一项 = 发片与打单节奏由老板亲自抓（宣传渠道投放归宣传主管，不受这一项影响）。', icon: '📅' },
  pr: { label: '公关维护与宣传投放', short: '公关宣传', desc: '宣传与电台总监在出现负面新闻、路人缘偏低时自动反黑澄清；并按「猛推 / 维持热度 / 性价比」三档自动配置宣传渠道投放（新人值得推的猛推、火过的维持热度、没价值的只走性价比）。', icon: '🛡️' },
  fan: { label: '粉丝经济', short: '粉丝经济', desc: '自动开会员俱乐部、发会员内容、做 D2C 限定掉落、新作应援冲榜与合规打投。', icon: '💎' },
  tour: { label: '巡演安排', short: '巡演', desc: '巡演与周边总监按号召力自动筹办盈利巡演；全权厂牌按年度规划的巡演档期执行。', icon: '🎫' },
  merch: { label: '周边运营', short: '周边', desc: '巡演与周边总监自动上新周边并控制备货。', icon: '🛍️' },
  booking: { label: '商务通告 / 代言 / 同步', short: '商务通告', desc: '商务总监自动接下达标的商务通告、品牌代言与音乐同步授权。', icon: '💼' },
  renew: { label: '合约自动续约', short: '自动续约', desc: '合约到期前自动按续约条件续签（还需开启自动续约总开关）。', icon: '📝' },
};

export const DELEGATION_PRESET_LABEL: Record<NonNullable<Artist['delegationPreset']>, string> = {
  boss: '老板全管',
  staff: '公司团队代管',
  imprint: '厂牌全权',
  custom: '自定义分工',
};

export function emptyDelegation(): ArtistDelegation {
  return { schedule: false, produce: false, release: false, pr: false, fan: false, tour: false, merch: false, booking: false, renew: false };
}

export function fullDelegation(): ArtistDelegation {
  return { schedule: true, produce: true, release: true, pr: true, fan: true, tour: true, merch: true, booking: true, renew: true };
}

export function isAllDelegated(d: ArtistDelegation): boolean {
  return DELEGATE_DOMAINS.every((k) => !!d[k]);
}

export function isNoneDelegated(d: ArtistDelegation): boolean {
  return DELEGATE_DOMAINS.every((k) => !d[k]);
}

/** 艺人所属厂牌（旧档缺省归主厂牌） */
export function imprintForArtist(s: GameState, a: Artist): Imprint | undefined {
  const main = s.imprints.find((i) => i.isMain) ?? s.imprints[0];
  return s.imprints.find((i) => i.id === (a.imprintId ?? main?.id)) ?? main;
}

/** 子厂牌里正在在岗的主理人（主厂牌 / 无主理人 / 主理人停用 → null） */
export function activeImprintHead(s: GameState, imp: Imprint | undefined): StaffMember | null {
  if (!imp || imp.isMain || !imp.headStaffId) return null;
  const head = s.staff.find((x) => x.id === imp.headStaffId);
  return head && head.enabled ? head : null;
}

/** 该艺人现在是否处于「有主理人的子厂牌」旗下 */
export function labelHeadOfArtist(s: GameState, a: Artist): { imprint: Imprint; head: StaffMember } | null {
  const imp = imprintForArtist(s, a);
  const head = activeImprintHead(s, imp);
  return imp && head ? { imprint: imp, head } : null;
}

/** 旧语义 → 分工（迁移 / 未初始化旧存档兜底用） */
export function deriveLegacyDelegation(s: GameState, a: Artist): { delegation: ArtistDelegation; preset: NonNullable<Artist['delegationPreset']> } {
  if (labelHeadOfArtist(s, a)) return { delegation: fullDelegation(), preset: 'imprint' };
  if (a.policy !== 'manual' || a.autoProduce) return { delegation: fullDelegation(), preset: 'staff' };
  return { delegation: emptyDelegation(), preset: 'boss' };
}

/** 保证艺人身上有明确分工；只在缺省时按旧语义补一份，已有自定义不覆盖 */
export function ensureArtistDelegation(s: GameState, a: Artist): ArtistDelegation {
  if (!a.delegation) {
    const d = deriveLegacyDelegation(s, a);
    a.delegation = d.delegation;
    if (!a.delegationPreset) a.delegationPreset = d.preset;
  }
  if (!a.delegationPreset) {
    if (isAllDelegated(a.delegation)) a.delegationPreset = labelHeadOfArtist(s, a) ? 'imprint' : 'staff';
    else if (isNoneDelegated(a.delegation)) a.delegationPreset = 'boss';
    else a.delegationPreset = 'custom';
  }
  return a.delegation;
}

/** 某领域是否交给员工 / 厂牌（读路径：不修改存档；旧存档按旧语义推导） */
export function isDelegated(s: GameState, a: Artist, domain: DelegateDomain): boolean {
  if (a.delegation) return !!a.delegation[domain];
  return deriveLegacyDelegation(s, a).delegation[domain];
}

export function delegationOf(s: GameState, a: Artist): ArtistDelegation {
  return a.delegation ?? deriveLegacyDelegation(s, a).delegation;
}

/** 该艺人是否由子厂牌主理人全权负责（预设 = 厂牌全权且主理人在岗） */
export function isImprintManaged(s: GameState, a: Artist): boolean {
  if (!labelHeadOfArtist(s, a)) return false;
  if (a.delegationPreset === 'imprint') return true;
  if (a.delegationPreset == null) return isAllDelegated(delegationOf(s, a));
  return false;
}

/** 当前艺人的分工预设（补齐旧档缺省值后返回，UI 列表 / 筛选统一用这个口径） */
export function artistPresetOf(s: GameState, a: Artist): NonNullable<Artist['delegationPreset']> {
  const d = delegationOf(s, a);
  if (a.delegationPreset) return a.delegationPreset;
  if (isAllDelegated(d)) return labelHeadOfArtist(s, a) ? 'imprint' : 'staff';
  if (isNoneDelegated(d)) return 'boss';
  return 'custom';
}

/** 老板亲自保留的领域（中文标签） */
export function bossReservedDomains(s: GameState, a: Artist): string[] {
  const d = delegationOf(s, a);
  return DELEGATE_DOMAINS.filter((k) => !d[k]).map((k) => DELEGATION_META[k].label);
}

/** 一句话分工摘要（艺人卡 / 列表 / 厂牌规划用） */
export function delegationSummary(s: GameState, a: Artist): string {
  const d = delegationOf(s, a);
  const preset = a.delegationPreset ?? (isAllDelegated(d) ? (labelHeadOfArtist(s, a) ? 'imprint' : 'staff') : isNoneDelegated(d) ? 'boss' : 'custom');
  const owner = preset === 'imprint' ? `厂牌全权 · ${labelHeadOfArtist(s, a)?.head.name ?? '主理人'}` : preset === 'staff' ? '公司团队代管' : preset === 'boss' ? '老板全管' : '自定义分工';
  if (preset === 'boss' || preset === 'staff' || preset === 'imprint') return owner;
  const kept = DELEGATE_DOMAINS.filter((k) => !d[k]).map((k) => DELEGATION_META[k].short);
  const out = DELEGATE_DOMAINS.filter((k) => d[k]).map((k) => DELEGATION_META[k].short);
  return `${owner} · 老板保留：${kept.length ? kept.join('、') : '无'} · 团队负责：${out.length ? out.join('、') : '无'}`;
}

/** 把预设写成具体分工并同步旧字段（policy / autoProduce），清除过期交接单 */
export function applyDelegationPreset(s: GameState, a: Artist, preset: 'boss' | 'staff' | 'imprint' | 'custom', custom?: Partial<ArtistDelegation>): void {
  if (preset === 'custom' && custom) {
    const base = a.delegation ? { ...a.delegation } : fullDelegation();
    a.delegation = { ...base, ...custom };
  } else if (preset === 'boss') {
    a.delegation = emptyDelegation();
  } else {
    a.delegation = fullDelegation();
  }
  a.delegationPreset = preset;
  if (preset === 'boss') {
    a.policy = 'manual';
    a.autoProduce = false;
  } else {
    if (a.policy === 'manual') a.policy = 'balanced';
    a.autoProduce = !!a.delegation!.produce;
  }
  delete a.staffTakeover;
}

/** 按当前分工刷新预设（全开 / 全关 / 其余 = 自定义），同步旧字段 */
export function syncDelegationFlags(s: GameState, a: Artist): void {
  if (!a.delegation) ensureArtistDelegation(s, a);
  const d = a.delegation!;
  if (isAllDelegated(d)) a.delegationPreset = labelHeadOfArtist(s, a) ? 'imprint' : 'staff';
  else if (isNoneDelegated(d)) a.delegationPreset = 'boss';
  else a.delegationPreset = 'custom';
  if (d.schedule) {
    if (a.policy === 'manual') a.policy = 'balanced';
  } else {
    a.policy = 'manual';
  }
  a.autoProduce = !!d.produce;
  delete a.staffTakeover;
}