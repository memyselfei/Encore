/* 员工与经纪人：1–5 星职员生成、薪资/签约金、办公室定义 */
import { AvatarLook, Artist, GameState, RoleId, StaffCandidate, StaffMember, GenreId } from './types';
import { Rng, clamp, round } from './rng';
import { dollarScale } from './eras';
import { GENRES } from './genres';
import { ROLES, ROLE_MAP, OFFICES } from './content';
import { randomLook } from './avatar';
import { genStaffName } from './names';

export const AGENT_STYLES = ['稳健型', '进攻型', '创作型', '流量型'] as const;
export const HEAD_FOCUS = ['均衡经营', '金曲导向', '艺术口碑', '新星挖掘'] as const;

/** 周薪（2020 美元基准 × 当年 CPI 系数；r53 起按入职年代折算，旧存档已记录的 nominal 薪资保持不变） */
export function salaryFor(role: RoleId, skill: number, year = 2020): number {
  const base = ROLE_MAP[role]?.salaryBase ?? 2200;
  return Math.round((base * (0.55 + skill * 0.2) * dollarScale(year)) / 10) * 10;
}

export function feeFor(role: RoleId, skill: number, year: number): number {
  const base = ROLE_MAP[role]?.salaryBase ?? 2200;
  return Math.round(base * (2.2 + skill * 1.0) * dollarScale(year) / 100) * 100;
}

function staffBio(role: RoleId, skill: number, style: string, specialty?: GenreId, rng?: Rng): string {
  const stars = '★'.repeat(skill) + '☆'.repeat(5 - skill);
  const grade = skill >= 5 ? '业内传奇级' : skill === 4 ? '一线资深' : skill === 3 ? '经验丰富' : skill === 2 ? '踏实肯干' : '初出茅庐';
  if (role === 'manager') return `${stars} ${grade}经纪人，带人风格「${style}」${specialty ? `，尤其懂${GENRES.find((g) => g.id === specialty)?.name}艺人` : ''}。名下最多同时带 3 个艺人/组合。`;
  if (role === 'head') return `${stars} ${grade}厂牌主理人，经营理念「${style}」，擅长把厂牌定位转化为作品口碑与销量。`;
  if (role === 'live') return `${stars} ${grade}巡演与周边总监，操盘过无数体育馆与体育场巡演，既懂现场票房也懂粉丝周边生意。`;
  return `${stars} ${grade}${ROLE_MAP[role]?.title ?? '员工'}，${rng ? '在圈内摸爬滚打多年' : '经验丰富'}，能力随星级提升。`;
}

/** 生成职员候选人（5 星制，星级越高能力越强、薪资与签约金越高） */
export function generateStaffCandidates(s: GameState, rng: Rng, count = 4, forcedRoles?: RoleId[]): StaffCandidate[] {
  const year = s.date.year;
  const allRoles: RoleId[] = ['manager', 'head', 'booking', 'live', 'promo', 'production', 'release', 'finance', 'ar', 'supply'];
  const out: StaffCandidate[] = [];
  // 先完全按 r82 的随机消耗顺序生成候选人（保证旧存档 / 测试种子的后续随机序列不被 r83 改变）。
  for (let i = 0; i < count; i++) {
    const drawnRole: RoleId = forcedRoles?.[i] ?? rng.weighted(allRoles.map((r) => ({ value: r, weight: r === 'head' ? (s.imprints.length > 1 ? 1.2 : 0.6) : r === 'manager' ? 1.5 : 1 })));
    const skill = rng.weighted([
      { value: 1, weight: 10 }, { value: 2, weight: 24 }, { value: 3, weight: 34 }, { value: 4, weight: 22 + Math.min(8, s.label.fame * 0.12) }, { value: 5, weight: 5 + Math.min(8, s.label.fame * 0.1) },
    ]);
    const drawnStyle = drawnRole === 'manager' ? rng.pick([...AGENT_STYLES]) : drawnRole === 'head' ? rng.pick([...HEAD_FOCUS]) : '';
    const drawnSpecialty = drawnRole === 'manager' || drawnRole === 'head' || drawnRole === 'production' ? rng.pick(GENRES).id : undefined;
    const role: RoleId = drawnRole;
    const style = role === 'manager' || role === 'head' ? drawnStyle : '';
    const specialty = role === 'manager' || role === 'head' || role === 'production' ? drawnSpecialty : undefined;
    const member: StaffCandidate = {
      id: `st${s.seq++}`, role, name: genStaffName(rng), skill, salary: salaryFor(role, skill, year), trait: style || '敬业', bio: '', look: randomLook(rng) as AvatarLook,
      fee: feeFor(role, skill, year), style, capacity: role === 'manager' ? 3 : undefined, assignedArtistIds: role === 'manager' ? [] : undefined, specialtyGenre: specialty,
    };
    member.bio = staffBio(role, skill, style || '敬业', specialty, rng);
    out.push(member);
  }
  // r83：厂牌数不足 5 个时（仍可创立新子厂牌），每次 4 人人才市场保底至少 1 位「厂牌主理人」候选人，
  // 避免玩家反复刷新都招不到主理人而卡住子厂牌；专注岗位（forcedRoles）仍按传入顺序生成。
  // 保底通过确定性后处理完成（不再消耗 RNG），因此不扰动抽中主理人时的原有结果。
  if (!forcedRoles && count >= 3 && s.imprints.length < 5 && !out.some((c) => c.role === 'head')) {
    const idx = out.findIndex((c) => c.role !== 'manager');
    const pick = out[idx >= 0 ? idx : 0];
    if (pick) {
      pick.role = 'head';
      pick.style = HEAD_FOCUS[(s.date.absWeek + s.imprints.length) % HEAD_FOCUS.length];
      pick.trait = pick.style;
      pick.specialtyGenre = GENRES[(s.date.absWeek + out.indexOf(pick)) % GENRES.length].id;
      pick.salary = salaryFor('head', pick.skill, year);
      pick.fee = feeFor('head', pick.skill, year);
      pick.capacity = undefined;
      pick.assignedArtistIds = undefined;
      pick.bio = staffBio('head', pick.skill, pick.style, pick.specialtyGenre);
    }
  }
  return out;
}

export function staffToMember(c: StaffCandidate, absWeek: number): StaffMember {
  return {
    id: c.id, role: c.role, name: c.name, skill: c.skill, salary: c.salary, trait: c.trait, bio: c.bio, look: c.look,
    hiredAbsWeek: absWeek, enabled: true, style: c.style, capacity: c.capacity, assignedArtistIds: c.assignedArtistIds ?? [], imprintId: c.imprintId, specialtyGenre: c.specialtyGenre,
  };
}

/** 找到艺人的经纪人（已雇佣且在职） */
export function agentOf(s: GameState, artistOrId: string | Artist): StaffMember | null {
  const id = typeof artistOrId === 'string' ? artistOrId : artistOrId.id;
  for (const st of s.staff) {
    if (st.role === 'manager' && st.assignedArtistIds?.includes(id)) return st;
  }
  return null;
}

/** 老板亲自直管的艺人数量上限 */
export const BOSS_AGENT_CAP = 3;

export function bossManagedCount(s: GameState): number {
  return s.artists.filter((a) => !a.agentId).length;
}

/** 经纪人当前名下艺人 */
export function agentArtists(s: GameState, staffId: string): string[] {
  return s.artists.filter((a) => a.agentId === staffId).map((a) => a.id);
}

/** 某厂牌的主理人（主厂牌默认老板） */
export function headOfImprint(s: GameState, imprintId: string): StaffMember | null {
  const imp = s.imprints.find((i) => i.id === imprintId);
  if (!imp?.headStaffId) return null;
  return s.staff.find((x) => x.id === imp.headStaffId) ?? null;
}

/** 某厂牌主理人星级加成（0=老板兼任，按 0 计） */
export function imprintHeadBonus(s: GameState, imprintId: string | undefined): { quality: number; revenueMult: number } {
  if (!imprintId) return { quality: 0, revenueMult: 1 };
  const h = headOfImprint(s, imprintId);
  if (!h || !h.enabled) return { quality: 0, revenueMult: 1 };
  return { quality: h.skill * 0.6, revenueMult: 1 + h.skill * 0.012 };
}

export function starsText(skill: number): string {
  return '★'.repeat(clamp(skill, 0, 5)) + '☆'.repeat(5 - clamp(skill, 0, 5));
}

export function officeDef(level: number) {
  return OFFICES[clamp(level, 0, OFFICES.length - 1)];
}

export function rentFor(s: GameState): number {
  return Math.round(officeDef(s.officeLevel).rentBase * dollarScale(s.date.year));
}

export function upgradeCostFor(s: GameState): number {
  const next = OFFICES[s.officeLevel + 1];
  if (!next) return 0;
  return Math.round(next.upgradeCostBase * dollarScale(s.date.year) / 1000) * 1000;
}

export function staffSlotsUsed(s: GameState): number {
  return s.staff.length;
}

export function rolesSummary(): string {
  return ROLES.map((r) => r.title).join(' / ');
}
