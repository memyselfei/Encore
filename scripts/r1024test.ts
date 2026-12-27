/* r1024 验收测试：
 *  A 每位艺人 9 领域分工独立：改 A 的某一项不会联动 B；老板保留项可逐项收回
 *  B 旧方针 / 自动企划旧接口只同步对应旧字段，不把整套分工整套删掉
 *  C 一键托管 / 推进周次后 A、B 分工仍各自独立，不会重新连体
 * 跑法：node scripts/quicktest-run.mjs r1024test
 */
import { newGame, advanceWeek } from '../src/game/sim';
import {
  setArtistImprint, setArtistKeepReleaseOnlyAction, setArtistDelegationPresetAction,
  toggleArtistDelegationAction,
  setMasterAutopilot, setArtistPolicy, setArtistAutoProduce,
} from '../src/game/actions';
import { generateStaffCandidates, staffToMember } from '../src/game/staff';
import { stateRng } from '../src/game/rng';
import {
  DELEGATE_DOMAINS, isDelegated, isAllDelegated, artistPresetOf, delegationOf,
} from '../src/game/delegation';
import type { Artist, GameState, Imprint, StaffMember } from '../src/game/types';

let fails = 0;
const check = (name: string, cond: boolean, extra?: unknown) => {
  console.log(`${cond ? 'OK ' : 'FAIL'} ${name}${extra !== undefined ? ' :: ' + JSON.stringify(extra) : ''}`);
  if (!cond) fails++;
};

function mkArtist(s: GameState, idx: number, id: string, name: string): Artist {
  const src = s.scoutPool[idx % Math.max(1, s.scoutPool.length)]?.artist ?? s.scoutPool[0].artist;
  const a: any = JSON.parse(JSON.stringify(src));
  a.id = id; a.name = name; a.policy = 'manual'; a.autoProduce = false; a.agentId = null;
  a.imprintId = s.imprints.find((i) => i.isMain)?.id;
  a.fame = 66; a.fans = 620000; a.diehardFans = 160000;
  a.status = 'active'; a.statusId = 'unknown'; a.peakTier = 0; a.joinedYear = s.date.year;
  delete a.delegation; delete a.delegationPreset; delete a.staffTakeover;
  a.contract = { type: 'full360', signedAbsWeek: s.date.absWeek, startYear: s.date.year, endAbsWeek: s.date.absWeek + 400, advance: 0, royalty: 0.18, publishingShare: 0.25, bookingShare: 0.2, recouped: 0, totalPaid: 0, totalEarned: 0, albumsRequired: 0, albumsDelivered: 0, overdueNotified: false };
  a.history = a.history ?? { weeks: 0, singlesReleased: 0, albumsReleased: 0, totalUnits: 0, totalRevenue: 0, awards: 0, bestSinglePeak: 0, bestAlbumPeak: 0, grammyNominations: 0, toursCompleted: 0, totalTourAttendance: 0 };
  return a;
}

function mkStaff(s: GameState, role: any, idx = 0): StaffMember {
  const cands = generateStaffCandidates(s, stateRng(s), 1, [role]);
  const c = cands[0] ?? generateStaffCandidates(s, stateRng(s), 1, ['manager'])[0];
  c.id = `st_${role}_${idx}_${s.seq++}`;
  const m = staffToMember(c, s.date.absWeek);
  if (m.role === 'manager') { m.capacity = 3; m.assignedArtistIds = []; }
  m.enabled = true; m.skill = 4;
  return m;
}

function addImprint(s: GameState, id: string, name: string, headId: string | null, focus: Imprint['focus'] = 'balanced'): Imprint {
  const imp: Imprint = { id, name, color: '#2d466e', archetype: '流行厂牌', desc: '测试子厂牌', specialties: ['pop'], isMain: false, createdYear: s.date.year, headStaffId: headId, focus, annualPlans: [] };
  s.imprints.push(imp);
  return imp;
}

const s = newGame({ companyName: 'r1024', color: '#334455', logo: 0, startYear: 2010, difficulty: 'sandbox', seed: 10241 });
s.label.cash += 80_000_000; s.officeLevel = 3;
const head = mkStaff(s, 'head', 1);
const mgr = mkStaff(s, 'manager', 1); const prod = mkStaff(s, 'production', 1); const rel = mkStaff(s, 'release', 1);
const promo = mkStaff(s, 'promo', 1); const live = mkStaff(s, 'live', 1); const book = mkStaff(s, 'booking', 1);
s.staff.push(head, mgr, prod, rel, promo, live, book);

const A = mkArtist(s, 0, 'artA', '独立厂牌A');
const B = mkArtist(s, 2, 'artB', '只留发片B');
s.artists.push(A, B);
const imp = addImprint(s, 'imp_test', '独立子厂牌', head.id, 'balanced');

const rA = setArtistImprint(s, A.id, imp.id);
check('A1 A 划入子厂牌后默认厂牌全权', rA.ok && artistPresetOf(s, A) === 'imprint' && isAllDelegated(delegationOf(s, A)));
const rB = setArtistImprint(s, B.id, imp.id);
const rKeep = setArtistKeepReleaseOnlyAction(s, B.id);
check('A2 B 设为只保留发片与打单：仅 release 老板保留', rB.ok && rKeep.ok && delegationOf(s, B).release === false && ['schedule', 'produce', 'pr', 'fan', 'tour', 'merch', 'booking', 'renew'].every((k) => isDelegated(s, B, k as any)));

// 逐项改 A，B 不能跟着变
const rPr = toggleArtistDelegationAction(s, A.id, 'pr', false);
check('B1 收回 A 的公关：A.pr=false，B.pr 仍为 true', rPr.ok && !isDelegated(s, A, 'pr') && isDelegated(s, B, 'pr'));
const rTour = toggleArtistDelegationAction(s, B.id, 'tour', false);
check('B2 收回 B 的巡演：B.tour=false，A.tour 仍为 true', rTour.ok && !isDelegated(s, B, 'tour') && isDelegated(s, A, 'tour'));
check('B3 其余领域仍各自保持：A 保留 pr / B 保留 tour，其余不串', (() => {
  const da = delegationOf(s, A); const db = delegationOf(s, B);
  return da.pr === false && da.tour === true && db.tour === false && db.pr === true && db.release === false;
})(), { a: delegationOf(s, A), b: delegationOf(s, B) });

// 旧方针接口只收回排期，不删整套分工
setArtistPolicy(s, B.id, 'manual');
check('C1 方针切手动：只收回 schedule，B 的 release/produce/tour/merch 保留', (() => {
  const d = delegationOf(s, B);
  return d.schedule === false && d.release === false && d.produce === true && d.tour === false && d.merch === true && d.booking === true;
})(), delegationOf(s, B));
setArtistPolicy(s, B.id, 'balanced');
check('C2 方针切回均衡：schedule 交回团队，其他保留不变', (() => {
  const d = delegationOf(s, B);
  return d.schedule === true && d.release === false && d.tour === false && d.merch === true;
})(), delegationOf(s, B));

// 旧自动企划接口只同步制作企划
setArtistAutoProduce(s, B.id, false);
check('C3 关闭自动企划：B.produce=false，不影响 release/pr/fan/merch/booking', (() => {
  const d = delegationOf(s, B);
  return d.produce === false && d.release === false && d.pr === true && d.fan === true && d.merch === true && d.booking === true;
})(), delegationOf(s, B));

// 一键托管不把两人重新卷成一套
setMasterAutopilot(s, true);
check('D1 一键托管后 A/B 仍各自独立', artistPresetOf(s, A) === 'imprint' && delegationOf(s, A).pr === false && artistPresetOf(s, B) === 'custom' && delegationOf(s, B).release === false && delegationOf(s, B).produce === false);

// 推进若干周后分工不被代管流程覆盖
for (let w = 0; w < 12; w++) {
  if (s.date.week >= 50) break;
  advanceWeek(s);
}
check('D2 推进后 A 仍厂牌全权（除 pr），B 仍自定义保留 release/produce/tour', (() => {
  const da = delegationOf(s, A); const db = delegationOf(s, B);
  return artistPresetOf(s, A) === 'imprint' && da.pr === false && artistPresetOf(s, B) === 'custom' && db.release === false && db.produce === false && db.tour === false;
})(), { a: delegationOf(s, A), b: delegationOf(s, B) });

// 预设按钮只作用于当前艺人
const rStaff = setArtistDelegationPresetAction(s, B.id, 'staff');
check('D3 B 改团队代管只影响 B：A 仍是厂牌全权', rStaff.ok && artistPresetOf(s, B) === 'staff' && artistPresetOf(s, A) === 'imprint' && isAllDelegated(delegationOf(s, B)));

console.log(fails === 0 ? '\n✅ r1024 全部通过' : `\n❌ r1024 失败 ${fails} 项`);
process.exit(fails === 0 ? 0 : 1);
