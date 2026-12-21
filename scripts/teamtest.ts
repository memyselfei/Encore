/* r55 员工扩容与团队协作回归：办公室工位/艺人容量、旧 officeLevel 兼容、同岗位多人协作、单员工数值不变、招聘上限与财务/宣传入口 */
import { newGame } from '../src/game/sim';
import { OFFICES } from '../src/game/content';
import { officeDef, staffSlotsUsed, generateStaffCandidates } from '../src/game/staff';
import { roleStaff, roleTeamInfo } from '../src/game/roles';
import { hireStaffAction, upgradeOfficeAction } from '../src/game/actions';
import { financeDiscount, defaultPromoStaffSkill } from '../src/game/releases';
import { makeRng } from '../src/game/rng';
import type { GameState, RoleId, StaffMember } from '../src/game/types';

let fails = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { console.log(`${cond ? 'OK ' : 'FAIL'} ${name}${extra !== undefined ? ' :: ' + JSON.stringify(extra) : ''}`); if (!cond) fails++; };
const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;

function mk(role: RoleId, skill: number, enabled = true, id = `${role}${skill}_${Math.random().toString(36).slice(2, 7)}`): StaffMember {
  return { id, role, name: `测试${role}${skill}`, skill, salary: 1000, trait: '敬业', bio: '', look: { skin: 0, hair: 0, hairColor: 0, outfit: 0, bg: 0 } as any, hiredAbsWeek: 0, enabled, style: '', capacity: role === 'manager' ? 3 : undefined, assignedArtistIds: role === 'manager' ? [] : undefined };
}

/* 1. 办公室容量表（保留 5 级与 officeLevel 0–4 兼容） */
check('5 级办公室与旧 officeLevel 0–4 对应', OFFICES.length === 5 && OFFICES.every((o, i) => officeDef(i) === o));
check('工位扩容 3/10/20/40/80', JSON.stringify(OFFICES.map((o) => o.staffSlots)) === JSON.stringify([3, 10, 20, 40, 80]), OFFICES.map((o) => o.staffSlots));
check('艺人容量扩容 3/6/12/24/48', JSON.stringify(OFFICES.map((o) => o.rosterCap)) === JSON.stringify([3, 6, 12, 24, 48]), OFFICES.map((o) => o.rosterCap));
check('娱乐帝国等级与旧名称/租金保留', officeDef(4).name === '娱乐帝国' && officeDef(4).rentBase === 48000 && officeDef(0).name === '车库工作室' && officeDef(0).rentBase === 700);
check('officeDef 越界钳制', officeDef(-3).name === '车库工作室' && officeDef(99).name === '娱乐帝国');

/* 2. 单员工：返回原对象、数值与旧版一致 */
const d = newGame({ companyName: '团队测试', color: '#223344', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 551 });
d.staff = [];
const single = mk('promo', 3, true, 'p_single');
d.staff.push(single);
const info1 = roleTeamInfo(d, 'promo');
check('单员工无协作加成', info1.count === 1 && info1.lead?.id === 'p_single' && info1.bonus === 0 && info1.effectiveSkill === 3, info1);
check('单员工 roleStaff 返回原对象（旧语义）', roleStaff(d, 'promo') === single);
check('单员工宣传技能仍为 3', defaultPromoStaffSkill(d) === 3);

/* 3. 多员工协作：最高星为主责，其余在岗员工每星 +0.16，停用不计，上限 +2.5 */
const p5 = mk('promo', 5, true, 'p5');
const p4 = mk('promo', 4, true, 'p4');
const pDis = mk('promo', 5, false, 'p_off');
d.staff.push(p5, p4, pDis);
const info3 = roleTeamInfo(d, 'promo');
check('主责取最高星且忽略停用员工', info3.count === 3 && info3.lead?.id === 'p5' && near(info3.bonus, 3 * 0.16 + 4 * 0.16) && near(info3.effectiveSkill, 5 + 1.12), info3);
const agg = roleStaff(d, 'promo');
check('roleStaff 聚合视图保留身份字段且不修改存档员工', !!agg && agg.id === 'p5' && agg.name === '测试promo5' && near(agg.skill, 6.12) && p5.skill === 5 && p4.skill === 4 && single.skill === 3, { aggSkill: agg?.skill, stored: p5.skill });
check('宣传入口读取团队等效星级', near(defaultPromoStaffSkill(d), 6.12));
for (const sk of [5, 5, 5, 5]) d.staff.push(mk('promo', sk));
const infoCap = roleTeamInfo(d, 'promo');
check('协作加成封顶 +2.5 星', near(infoCap.bonus, 2.5) && near(infoCap.effectiveSkill, 7.5), infoCap);

/* 4. 管理岗（经纪人/主理人）不叠加团队加成：roleStaff 保持旧语义（首位在岗者） */
d.staff = [mk('manager', 3, true, 'm3'), mk('manager', 5, true, 'm5'), mk('head', 2, true, 'h2'), mk('head', 4, true, 'h4')];
const mi = roleTeamInfo(d, 'manager');
const hi = roleTeamInfo(d, 'head');
check('经纪人多人不叠加星级，roleStaff 仍取首位在岗者（旧语义）', mi.count === 2 && mi.lead?.id === 'm3' && mi.bonus === 0 && mi.effectiveSkill === 3 && roleStaff(d, 'manager') === d.staff[0], mi);
check('主理人多人为各自厂牌主责，不叠加星级且 roleStaff 保持旧语义', hi.count === 2 && hi.lead?.id === 'h2' && hi.bonus === 0 && hi.effectiveSkill === 2 && roleStaff(d, 'head') === d.staff[2], hi);

/* 5. 全部非管理岗位支持团队协作 */
const teamRoles: RoleId[] = ['booking', 'live', 'promo', 'production', 'release', 'finance', 'ar', 'supply'];
d.staff = [];
for (const r of teamRoles) d.staff.push(mk(r, 4, true, r + '_lead'), mk(r, 3, true, r + '_mate'));
check('8 个专业岗位均吃到协作加成', teamRoles.every((r) => { const ti = roleTeamInfo(d, r); return ti.count === 2 && near(ti.bonus, 0.48) && near(ti.effectiveSkill, 4.48) && near(roleStaff(d, r)?.skill ?? 0, 4.48); }));
d.staff.push(mk('finance', 2, false, 'fin_off'));
const fin = roleTeamInfo(d, 'finance');
check('财务停用员工不计入团队', fin.count === 2 && near(fin.bonus, 0.48), fin);

/* 6. 财务折扣与宣传折扣接入团队等效星级（并保留旧上限） */
d.staff = [mk('finance', 2, true), mk('finance', 2, true)];
check('财务双 2 星折扣 2.32×0.02=0.0464', near(financeDiscount(d), 2.32 * 0.02), financeDiscount(d));
d.staff = [mk('finance', 4, true), mk('finance', 5, true)];
check('财务团队达到 5 星后仍受 10% 上限约束', near(roleTeamInfo(d, 'finance').effectiveSkill, 5.64) && near(financeDiscount(d), 0.1), { eff: roleTeamInfo(d, 'finance').effectiveSkill, disc: financeDiscount(d) });
d.staff = [mk('promo', 1, true), mk('promo', 1, true)];
check('双 1 星宣传等效 1.16 星', near(defaultPromoStaffSkill(d), 1.16), defaultPromoStaffSkill(d));

/* 7. 招聘上限：车库 3 人、升级后小型办公室可继续招；娱乐帝国 80 人边界 */
const h = newGame({ companyName: '招聘测试', color: '#223344', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 552 });
h.label.cash = 5_000_000;
h.staff = [];
h.officeLevel = 0;
check('初始车库工位 3', staffSlotsUsed(h) === 0 && officeDef(h.officeLevel).staffSlots === 3);
h.staffCandidates = generateStaffCandidates(h, makeRng(77), 6, ['promo', 'promo', 'promo', 'promo', 'promo', 'promo']);
const c1 = h.staffCandidates[0], c2 = h.staffCandidates[1], c3 = h.staffCandidates[2], c4 = h.staffCandidates[3];
check('车库招前 3 人成功', hireStaffAction(h, c1.id).ok && hireStaffAction(h, c2.id).ok && hireStaffAction(h, c3.id).ok && h.staff.length === 3);
const fullRes = hireStaffAction(h, c4.id);
check('第 4 人因工位已满被拒', !fullRes.ok && (fullRes.error ?? '').includes('工位已满'), fullRes.error);
const upRes = upgradeOfficeAction(h);
check('升级小型办公室后工位 10 可继续招聘', upRes.ok && h.officeLevel === 1 && officeDef(1).staffSlots === 10 && hireStaffAction(h, c4.id).ok && h.staff.length === 4, upRes.error);
h.officeLevel = 4;
h.staff = Array.from({ length: 79 }, (_, i) => mk('booking', 2, true, 'b' + i));
h.staffCandidates = generateStaffCandidates(h, makeRng(78), 4, ['booking', 'booking', 'booking', 'booking']);
h.label.cash = 50_000_000;
check('娱乐帝国第 80 人可入职', hireStaffAction(h, h.staffCandidates[0].id).ok && h.staff.length === 80);
const full80 = hireStaffAction(h, h.staffCandidates[0].id);
check('娱乐帝国第 81 人被拒', !full80.ok && (full80.error ?? '').includes('80'), full80.error);

/* 8. 旧存档（officeLevel 0–4 且无新字段）读入后仍可计算容量与团队 */
const legacy = JSON.parse(JSON.stringify(d)) as GameState;
delete (legacy as any).teamInfo;
legacy.officeLevel = 2; legacy.staff = [mk('promo', 3, true), mk('promo', 4, true)];
const lg = roleTeamInfo(legacy, 'promo');
check('旧存档 officeLevel=2 与员工团队正常读取', officeDef(legacy.officeLevel).staffSlots === 20 && officeDef(legacy.officeLevel).rosterCap === 12 && lg.lead?.skill === 4 && near(lg.bonus, 0.48), lg);

console.log(fails === 0 ? '\nTEAM TEST PASS' : `\nTEAM TEST FAIL (${fails})`);
process.exit(fails === 0 ? 0 : 1);
