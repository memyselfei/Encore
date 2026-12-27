/* r1023 验收测试：
 *  A 逐艺人分工解耦（A 全权厂牌 / B 只保留发片与打单，互不连体）
 *  B 子厂牌年度规划年初生成、待过目、已过目、阵容变更重排、主理人按规划执行
 *  C 子厂牌主理人自主签人（预算/编制/定位内，直接入名册并刷新规划）
 *  D 收购其他公司后原公司艺人真正并入旗下名册（可看到、可管理）
 *  E 旧存档迁移 staffAutoV 2
 * 跑法：node scripts/quicktest-run.mjs r1023test
 */
import { newGame, advanceWeek, healStuckProjects } from '../src/game/sim';
import {
  setArtistImprint, setArtistKeepReleaseOnlyAction, setArtistDelegationPresetAction, markImprintPlanSeenAction,
  setMasterAutopilot, acquireTargetAction, divestAcquisitionAction,
} from '../src/game/actions';
import { generateStaffCandidates, staffToMember, officeDef } from '../src/game/staff';
import { stateRng } from '../src/game/rng';
import { isDelegated, isAllDelegated, isNoneDelegated, bossReservedDomains, labelHeadOfArtist } from '../src/game/delegation';
import { currentImprintPlan, pendingImprintPlans, ensureImprintAnnualPlanFor, planProgress, refreshImprintPlanRoster } from '../src/game/labelplan';
import { labelSelfSigningPass, imprintRosterCap } from '../src/game/labelsigning';
import { acquisitionTargets } from '../src/game/acquisition';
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

/* ---------------- A. 逐艺人分工：A 全权厂牌 vs B 只保留发片与打单 ---------------- */
let sharedS: GameState | null = null, sharedA: Artist | null = null, sharedB: Artist | null = null, sharedImp: Imprint | null = null;
{
  const s = newGame({ companyName: 'r1023-A', color: '#334455', logo: 0, startYear: 2010, difficulty: 'sandbox', seed: 10231 });
  s.label.cash += 80_000_000; s.officeLevel = 3;
  sharedS = s;
  const head = mkStaff(s, 'head', 1);
  s.staff.push(head);
  const mgr = mkStaff(s, 'manager', 1); const prod = mkStaff(s, 'production', 1); const rel = mkStaff(s, 'release', 1);
  const promo = mkStaff(s, 'promo', 1); const live = mkStaff(s, 'live', 1); const book = mkStaff(s, 'booking', 1);
  s.staff.push(mgr, prod, rel, promo, live, book);
  const A = mkArtist(s, 0, 'artA', '全权厂牌A'); const B = mkArtist(s, 2, 'artB', '只留发片B');
  s.artists.push(A, B); sharedA = A; sharedB = B;
  const imp = addImprint(s, 'imp_test_A', '霓虹子厂牌', head.id, 'balanced'); sharedImp = imp;

  const rA = setArtistImprint(s, A.id, imp.id);
  check('A1 A 划入有主理人的子厂牌：成功且自动变成厂牌全权', rA.ok && A.delegationPreset === 'imprint' && isAllDelegated(A.delegation!) && A.delegation && Object.values(A.delegation).every(Boolean), { ok: rA.ok, preset: A.delegationPreset, d: A.delegation });
  const plan0 = currentImprintPlan(s, imp);
  check('A2 划入艺人后子厂牌生成年度规划（待过目 / 含 A）', !!plan0 && plan0.year === s.date.year && plan0.seen === false && plan0.items.some((it) => it.artistId === A.id), plan0 ? { seen: plan0.seen, n: plan0.items.length } : null);
  check('A3 年度规划出现在老板待过目清单（pendingImprintPlans）', pendingImprintPlans(s).some((x) => x.imprint.id === imp.id && x.plan.year === s.date.year));
  check('A4 老板视角：A 的老板保留项为空、A 归属子厂牌有主理人', bossReservedDomains(s, A).length === 0 && labelHeadOfArtist(s, A)?.head.id === head.id);

  const rB = setArtistImprint(s, B.id, imp.id);
  check('A5 B 也划入同一子厂牌（默认先厂牌全权）', rB.ok && B.delegationPreset === 'imprint');
  const rKeep = setArtistKeepReleaseOnlyAction(s, B.id);
  check('A6 B 设为「只保留发片与打单」：仅 release 老板亲自，其余 8 项有人管', rKeep.ok && B.delegationPreset === 'custom' && B.delegation!.release === false && !isDelegated(s, B, 'release') && ['schedule', 'produce', 'pr', 'fan', 'tour', 'merch', 'booking', 'renew'].every((k) => isDelegated(s, B, k as any)), { preset: B.delegationPreset, d: B.delegation });
  check('A7 此时 A 不受 B 影响，仍是全厂牌 9 项全权', A.delegationPreset === 'imprint' && isAllDelegated(A.delegation!) && isDelegated(s, A, 'release'));
  check('A8 规划里分别记录：A 无老板保留，B 保留「发片与打单节奏」', (() => { const p = currentImprintPlan(s, imp)!; const ia = p.items.find((x) => x.artistId === A.id)!; const ib = p.items.find((x) => x.artistId === B.id)!; return !!ia && !!ib && ia.bossReserved.length === 0 && ib.bossReserved.includes('发片与打单节奏'); })(), currentImprintPlan(s, imp)?.items.map((x) => ({ n: x.artistName, r: x.bossReserved })));

  // 一键托管不能把两者的分工重新卷成一样
  setMasterAutopilot(s, true);
  check('A9 一键托管后 A 仍全权、B 仍只保留发片（不再连体）', A.delegationPreset === 'imprint' && isAllDelegated(A.delegation!) && B.delegationPreset === 'custom' && B.delegation!.release === false && !isDelegated(s, B, 'release'));

  // 老板过目规划
  const beforePending = pendingImprintPlans(s).length;
  const rSeen = markImprintPlanSeenAction(s, imp.id);
  check('A10 老板点「已过目」：seen=true，待办移除', beforePending > 0 && rSeen.ok && plan0!.seen === true && plan0!.seenAbsWeek === s.date.absWeek && !pendingImprintPlans(s).some((x) => x.imprint.id === imp.id), { beforePending, seen: plan0!.seen });

  // 单独切换某个领域只影响一位艺人
  const rToggle = setArtistDelegationPresetAction(s, A.id, 'imprint');
  check('A11 A 重新套厂牌全权只影响 A，B 维持 custom', rToggle.ok && isAllDelegated(A.delegation!) && B.delegationPreset === 'custom' && B.delegation!.release === false);
  void mgr; void prod; void rel; void promo; void live; void book;
}

/* ---------------- B. 主理人按规划执行 + B 发片被老板卡住（真实推进 36 周） ---------------- */
{
  const s = sharedS!, A = sharedA!, B = sharedB!, imp = sharedImp!;
  const main = s.imprints.find((i) => i.isMain)!;
  check('B0 A/B 都在子厂牌、B 发片仍由老板保留', (A.imprintId === imp.id) && (B.imprintId === imp.id) && !isDelegated(s, B, 'release') && A.acquiredFrom === undefined);
  // 重排一份当前规划（确保从年初开始也能按规划到周发片）
  s.date.week = 1;
  const p = ensureImprintAnnualPlanFor(s, imp, s.date.year, 'start_of_year');
  if (p) p.seen = true;
  const aSlots = p?.items.find((x) => x.artistId === A.id)?.slots ?? [];
  const bSlots = p?.items.find((x) => x.artistId === B.id)?.slots ?? [];
  check('B1 规划给 A/B 都排了发片档期', aSlots.length >= 1 && bSlots.length >= 1, { a: aSlots.map((x) => `${x.kind}@${x.targetWeek}`), b: bSlots.map((x) => `${x.kind}@${x.targetWeek}`) });

  for (let w = 0; w < 38; w++) {
    if (s.date.week >= 50) break;
    advanceWeek(s);
  }
  const aProj = s.projects.filter((x) => x.artistId === A.id && x.status !== 'abandoned');
  const bProj = s.projects.filter((x) => x.artistId === B.id && x.status !== 'abandoned');
  const aRel = s.releases.filter((x) => x.artistId === A.id);
  const bRel = s.releases.filter((x) => x.artistId === B.id);
  check('B2 A 全权厂牌：按规划自动立项（项目挂 planSlotId）', aProj.length >= 1 && aProj.some((x) => x.planSlotId), aProj.map((x) => ({ t: x.type, st: x.status, slot: x.planSlotId })));
  check('B3 B 只保留发片：其余有人管 → 也自动立项/制作', bProj.length >= 1, bProj.map((x) => ({ t: x.type, st: x.status })));
  check('B4 A 全权厂牌：主理人按规划自动发行了作品', aRel.some((x) => x.launched), aRel.map((x) => ({ k: x.kind, launched: x.launched, wk: x.releaseAbsWeek - s.startYear * 52 })));
  check('B5 B 发片被老板保留：没有任何作品被员工/厂牌自动发行', bRel.filter((x) => x.launched).length === 0, bRel.map((x) => ({ k: x.kind, launched: x.launched })));
  check('B6 38 周推进后 A/B 分工仍各自独立，没有被代管流程覆盖', A.delegationPreset === 'imprint' && isAllDelegated(A.delegation!) && B.delegationPreset === 'custom' && B.delegation!.release === false);
  const prog = p ? planProgress(s, p) : null;
  check('B7 规划进度可查（至少一条已发行或已立项）', !!prog && (prog.planned >= 2) && (prog.started >= 1 || prog.released >= 1), prog ? { planned: prog.planned, started: prog.started, released: prog.released } : null);
  void main;
}

/* ---------------- C. 子厂牌主理人自主签人 ---------------- */
{
  const s = newGame({ companyName: 'r1023-C', color: '#334455', logo: 0, startYear: 2008, difficulty: 'sandbox', seed: 10233 });
  s.label.cash += 20_000_000; s.officeLevel = 3;
  const head = mkStaff(s, 'head', 7); s.staff.push(head);
  const imp = addImprint(s, 'imp_sign', '新星厂牌', head.id, 'scouting');
  const impNoHead = addImprint(s, 'imp_nohead', '老板兼管厂牌', null, 'balanced');
  ensureImprintAnnualPlanFor(s, imp, s.date.year, 'label_created');
  // 让两个厂牌现金流充足，推进周次触发自主签人
  let signedTotal = 0;
  for (let w = 1; w <= 50; w++) {
    s.date.week = w;
    // 每次只测：有主理人的能签，没主理人的不会签
    signedTotal += labelSelfSigningPass(s);
    const noHeadRoster = s.artists.filter((a) => a.imprintId === impNoHead.id).length;
    if (noHeadRoster > 0) check('C0 无主理人的子厂牌不会自动签人', false);
  }
  const got = imp.signings ?? [];
  const newArtist = got.length ? s.artists.find((a) => a.id === got[0].artistId) : null;
  check('C1 有主理人的子厂牌在年内自主签下 1 位新人（不重复签）', signedTotal === 1 && got.length === 1, { signedTotal, got: got.map((x) => x.artistName) });
  check('C2 新人直接进入该子厂牌名册，并是完整可管理的艺人', !!newArtist && newArtist.imprintId === imp.id && newArtist.status === 'active' && newArtist.contract.type === 'full360' && newArtist.joinedYear === s.date.year, newArtist ? { imp: newArtist.imprintId, ct: newArtist.contract.type, impName: newArtist.name } : null);
  check('C3 自主签约的艺人默认厂牌全权 9 项', !!newArtist && newArtist.delegationPreset === 'imprint' && isAllDelegated(newArtist.delegation!));
  check('C4 签约扣了预付金并写入厂牌签约记录/新闻', !!newArtist && got[0].advance >= 0 && s.news.some((n) => n.title.includes(imp.name) && n.title.includes('自主签下新人')), got[0] ? { adv: got[0].advance, title: s.news[0]?.title } : null);
  check('C5 签人后本年度规划自动重排并重新标为待过目', (() => { const p = currentImprintPlan(s, imp); return !!p && p.source === 'roster_change' && p.seen === false && p.items.some((x) => x.artistId === newArtist?.id); })(), currentImprintPlan(s, imp)?.source);
  check('C6 无主理人的厂牌 0 签约、0 新人', !s.news.some((n) => n.title.includes(impNoHead.name)) && s.artists.filter((a) => a.imprintId === impNoHead.id).length === 0);
  check('C7 厂牌编制上限生效（星探型 8 人 / 其余 6 人）', imprintRosterCap(imp) === 8 && imprintRosterCap(impNoHead) === 6);

  // 预算不足不该硬签
  const s2 = newGame({ companyName: 'r1023-C2', color: '#334455', logo: 0, startYear: 2008, difficulty: 'sandbox', seed: 10234 });
  s2.label.cash = 5_000; s2.officeLevel = 3;
  const h2 = mkStaff(s2, 'head', 8); s2.staff.push(h2);
  const i2 = addImprint(s2, 'imp_poor', '穷厂牌', h2.id, 'balanced');
  let c2 = 0;
  for (let w = 1; w <= 50; w++) { s2.date.week = w; c2 += labelSelfSigningPass(s2); }
  check('C8 现金不够安全垫时主理人不会硬签（0 签约、现金不穿底）', c2 === 0 && (i2.signings ?? []).length === 0 && s2.label.cash === 5_000, { c2, cash: s2.label.cash });
}

/* ---------------- D. 收购其他公司后艺人真正并入旗下名册 ---------------- */
{
  const s = newGame({ companyName: 'r1023-D', color: '#334455', logo: 0, startYear: 2012, difficulty: 'sandbox', seed: 10235 });
  s.label.cash += 2_000_000_000; s.officeLevel = 3;
  const targets = acquisitionTargets(s);
  const labelT = targets.filter((t) => t.kind === 'label' && t.rivalLabelId).sort((a, b) => b.artists.length - a.artists.length)[0];
  const beforeRival = labelT ? s.rivals.artists.filter((a) => a.labelId === labelT.rivalLabelId).map((a) => a.name) : [];
  const beforeCount = s.artists.length;
  const r1 = labelT ? acquireTargetAction(s, labelT.id) : { ok: false, error: 'no target' };
  const acquired = s.artists.slice(beforeCount);
  check('D1 成功收购一家对手厂牌', r1.ok === true, r1.ok ? r1.message : r1.error);
  check('D2 对手厂牌全部原艺人转成旗下艺人（不再只是名字/星探池）', beforeRival.length > 0 && acquired.length === beforeRival.length && beforeRival.every((n) => s.artists.some((a) => a.name === n && a.acquiredFrom === labelT.name)), { want: beforeRival.length, got: acquired.length, names: acquired.map((a) => a.name) });
  check('D3 被收购艺人可管理：完整合约/主厂牌归属/老板直属分工', acquired.every((a) => a.contract.type === 'full360' && a.contract.endAbsWeek > s.date.absWeek && a.imprintId === s.imprints.find((i) => i.isMain)!.id && a.delegationPreset === 'boss' && isNoneDelegated(a.delegation!) && a.status === 'active'), acquired.slice(0, 2).map((a) => ({ n: a.name, preset: a.delegationPreset, end: a.contract.endAbsWeek })));
  check('D4 被收购艺人已从对手阵营移除（不会双份存在）', acquired.every((a) => !s.rivals.artists.some((ra) => ra.name === a.name)));
  check('D5 收购记录保存完整艺人名单（不只是前 5 个）', (() => { const rec = s.acquisitions?.[s.acquisitions.length - 1]; return !!rec && rec.artists.length === beforeRival.length && beforeRival.every((n) => rec.artists.includes(n)); })(), s.acquisitions?.[s.acquisitions.length - 1]?.artists);
  check('D6 收购后能马上推进周结算且艺人不丢（在名册、可发片）', (() => { advanceWeek(s); advanceWeek(s); return acquired.every((a) => s.artists.some((x) => x.id === a.id)); })());

  // 固定独立厂牌也有真实艺人
  const r2 = acquireTargetAction(s, 'indie:velvet');
  const indieArts = s.artists.filter((a) => a.acquiredFrom === 'Velvet Room Records');
  check('D7 收购独立厂牌 Velvet Room Records：3 位艺人实体化并进名册', r2.ok === true && indieArts.length === 3 && ['Vera Lux', 'The Night Owls', 'Jude Marlow'].every((n) => indieArts.some((a) => a.name === n)), indieArts.map((a) => a.name));

  // 出售资产不应把已转入的艺人合约一起变没
  const rec = s.acquisitions.find((x) => x.kind === 'label')!;
  const acqIds = acquired.map((a) => a.id);
  const r3 = divestAcquisitionAction(s, rec.id);
  check('D8 出售收购资产后，已并入名下的原公司艺人仍留在旗下可管理', r3.ok === true && acqIds.every((id) => s.artists.some((a) => a.id === id)), { ok: r3.ok });
}

/* ---------------- E. 旧档迁移与默认值 ---------------- */
{
  const s = newGame({ companyName: 'r1023-E', color: '#334455', logo: 0, startYear: 2007, difficulty: 'sandbox', seed: 10236 });
  check('E1 新档 staffAutoV = 2', s.automation.staffAutoV === 2);
  const a = mkArtist(s, 0, 'art_old', '旧档手动艺人'); s.artists.push(a);
  const mgr = mkStaff(s, 'manager', 9); s.staff.push(mgr);
  s.automation.staffAutoV = 1;
  healStuckProjects(s);
  check('E2 旧档升级：补齐逐艺人分工（不再只有旧方针）', !!a.delegation && a.delegationPreset != null && a.staffAutoV !== 0 && s.automation.staffAutoV === 2, { preset: a.delegationPreset, d: a.delegation });
  // 已有 delegation 的自定义艺人，员工复岗/招募不会覆盖
  const b = mkArtist(s, 2, 'art_custom', '自定义分工艺人'); s.artists.push(b);
  setArtistKeepReleaseOnlyAction(s, b.id);
  const promo = mkStaff(s, 'promo', 9); s.staffCandidates.push(promo);
  healStuckProjects(s);
  check('E3 已有自定义分工的艺人不会被 heal / 代管覆盖', b.delegationPreset === 'custom' && b.delegation!.release === false);
}

console.log(fails === 0 ? '\n✅ r1023 全部通过' : `\n❌ r1023 失败 ${fails} 项`);
process.exit(fails === 0 ? 0 : 1);
