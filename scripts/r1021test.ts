/* r1021 验收测试：员工代管默认值（autoTour 默认开 / 有员工在岗自动把 manual 艺人交员工代管 / 新签优先派空闲经纪人 / 招人复岗一键托管都留交接单）
 *              + 交接单过目（总览 pendingTakeovers → markTakeoverSeenAction → 老板改回手动经营撤回）
 *              + 每个子厂牌自己的财报（作品 / 巡演 / 周边 / 粉丝经济按 imprintId 归集）
 * 跑法：node scripts/quicktest-run.mjs r1021test
 */
import { newGame, advanceWeek, healStuckProjects } from '../src/game/sim';
import { signArtistAction, hireStaffAction, toggleStaffEnabled, setArtistPolicy, setArtistAutoProduce, setMasterAutopilot, markTakeoverSeenAction } from '../src/game/actions';
import { demandForType } from '../src/game/artists';
import { generateStaffCandidates, staffToMember, BOSS_AGENT_CAP } from '../src/game/staff';
import { stateRng } from '../src/game/rng';
import { pendingTakeovers, takeoverHeadline, isStaffManaged, needsStaffTakeover } from '../src/game/staffhandover';
import { buildImprintFinances, imprintIdForArtist } from '../src/game/imprintfinance';
import type { Artist, GameState, StaffMember } from '../src/game/types';

let fails = 0;
const check = (name: string, cond: boolean, extra?: unknown) => {
  console.log(`${cond ? 'OK ' : 'FAIL'} ${name}${extra !== undefined ? ' :: ' + JSON.stringify(extra) : ''}`);
  if (!cond) fails++;
};

function cloneArtist(s: GameState, id: string, name: string): Artist {
  const a: any = JSON.parse(JSON.stringify(s.scoutPool[0].artist));
  a.id = id; a.name = name; a.policy = 'manual'; a.autoProduce = false; a.agentId = null;
  a.contract = { ...(a.contract ?? {}), type: 'full360', endAbsWeek: s.date.absWeek + 400, startYear: s.date.year, advance: 0, royalty: 0.15, publishingShare: 0.25, bookingShare: 0.2, recouped: 0, totalPaid: 0, totalEarned: 0, albumsRequired: 0, albumsDelivered: 0, overdueNotified: false };
  a.history = a.history ?? { weeks: 0, singlesReleased: 0, albumsReleased: 0, totalUnits: 0, totalRevenue: 0, awards: 0, bestSinglePeak: 0, bestAlbumPeak: 0, grammyNominations: 0, toursCompleted: 0, totalTourAttendance: 0 };
  return a;
}

function mkStaff(s: GameState, role: 'manager' | 'live' | 'promo' | 'production', idx = 0): StaffMember {
  const cands = generateStaffCandidates(s, stateRng(s), 1, [role]);
  const c = cands[0];
  c.id = `st_test_${role}_${idx}`;
  const m = staffToMember(c, s.date.absWeek);
  if (m.role === 'manager') { m.capacity = 3; m.assignedArtistIds = []; }
  m.enabled = true;
  return m;
}

/* ---------------- A. 新档默认值 & 旧存档迁移 ---------------- */
{
  const s = newGame({ companyName: 'r1021-A', color: '#334455', logo: 0, startYear: 2006, difficulty: 'sandbox', seed: 1021 });
  check('A1 新档 autoTour 默认开启', s.automation.autoTour === true);
  check('A2 新档 staffAutoV = 2（r1023 迁移版本）', s.automation.staffAutoV === 2);

  // 旧存档：没有 staffAutoV、autoTour 关闭，公司里已有一位手动艺人 + 在岗员工
  delete (s.automation as any).staffAutoV; s.automation.autoTour = false;
  const a = cloneArtist(s, 'a_mig', '迁移测试歌手'); s.artists.push(a);
  const mgr = mkStaff(s, 'manager', 1); const live = mkStaff(s, 'live', 1);
  s.staff.push(mgr, live);
  healStuckProjects(s);
  const tk = a.staffTakeover;
  check('A3 迁移后 autoTour=true / staffAutoV=2', s.automation.autoTour === true && s.automation.staffAutoV === 2);
  check('A4 旧存档里的手动艺人自动交给员工代管（balanced + autoProduce）', a.policy === 'balanced' && a.autoProduce === true && isStaffManaged(a));
  check('A5 交接单已生成（migrate 来源 / 未过目 / 包含在岗岗位与打法规）', !!tk && tk.source === 'migrate' && tk.seen === false && tk.assignments.length >= 2 && tk.assignments.some((x) => x.role === 'manager' && x.staffName === mgr.name) && tk.assignments.some((x) => x.role === 'live' && x.staffName === live.name) && tk.plan.length >= 4, tk ? { src: tk.source, n: tk.assignments.length, plan: tk.plan.length } : null);
  check('A6 自动派空闲经纪人', a.agentId === mgr.id && (mgr.assignedArtistIds ?? []).includes(a.id), { agentId: a.agentId, mgr: mgr.id });
  check('A7 pendingTakeovers 包含这张交接单', pendingTakeovers(s).length === 1 && pendingTakeovers(s)[0].artist.id === 'a_mig');
  check('A8 takeoverHeadline 文案含员工名', takeoverHeadline(tk!).includes(mgr.name));
  const seenBefore = s.date.absWeek;
  healStuckProjects(s);
  check('A9 迁移幂等（再次 heal 不改交接时间）', a.staffTakeover!.absWeek === seenBefore && a.staffTakeover!.seen === false);
  const res = markTakeoverSeenAction(s, a.id);
  check('A10 老板点已过目：result ok / seen=true / 待办清空', res.ok === true && a.staffTakeover!.seen === true && a.staffTakeover!.seenAbsWeek === s.date.absWeek && pendingTakeovers(s).length === 0);

  setArtistPolicy(s, a.id, 'manual');
  check('A11 老板改回手动经营：撤回交接单', a.policy === 'manual' && a.staffTakeover === undefined);
  check('A12 此时 needsStaffTakeover = true（有在岗员工可接）', needsStaffTakeover(s, a) === true);
  toggleStaffEnabled(s, live.id, false);
  toggleStaffEnabled(s, live.id, true);
  check('A13 员工复岗触发代管：交接单来源 enable', !!a.staffTakeover && a.staffTakeover.source === 'enable' && a.policy === 'balanced' && a.autoProduce === true, a.staffTakeover?.source);

  // 手动经营 + 关掉自动企划 = 完全自己管，撤回交接单
  setArtistPolicy(s, a.id, 'manual');
  a.autoProduce = true; // 模拟仍在员工手里
  setArtistPolicy(s, a.id, 'balanced');
  a.staffTakeover = { absWeek: 0, year: 2000, week: 1, source: 'sign', assignments: [], plan: ['x'], seen: true };
  setArtistAutoProduce(s, a.id, false);
  setArtistPolicy(s, a.id, 'manual');
  check('A14 手动经营 + 关自动企划后撤回交接单', a.staffTakeover === undefined && a.autoProduce === false);
}

/* ---------------- B. 新签艺人优先派空闲经纪人 + 交接单 ---------------- */
{
  const s = newGame({ companyName: 'r1021-B', color: '#334455', logo: 0, startYear: 2008, difficulty: 'sandbox', seed: 1022 });
  s.label.cash += 300_000_000;
  const mgr = mkStaff(s, 'manager', 2);
  s.staff.push(mgr);
  const cand = s.scoutPool[0];
  const terms = demandForType(cand, 'full360');
  const r = signArtistAction(s, cand.id, { ...terms, advance: Math.round((terms.advance * 3) / 500) * 500 });
  const a = s.artists[s.artists.length - 1];
  check('B1 签约成功', r.ok === true, r.ok ? undefined : r.error);
  check('B2 签约优先派给空闲经纪人（老板直管不满 3 组也先派经纪人）', !!a && a.agentId === mgr.id && (mgr.assignedArtistIds ?? []).includes(a.id), { agent: a?.agentId, mgr: mgr.id, bossCap: BOSS_AGENT_CAP });
  check('B3 有员工在岗 → 新签自动交给员工代管并留交接单（sign）', !!a.staffTakeover && a.staffTakeover.source === 'sign' && a.staffTakeover.seen === false && a.policy === 'balanced' && a.autoProduce === true);
  check('B4 交接单写明经纪人负责', a.staffTakeover!.assignments.some((x) => x.role === 'manager' && x.staffName === mgr.name));
  check('B5 总览待办能看到（pendingTakeovers）', pendingTakeovers(s).some((x) => x.artist.id === a.id));
}

/* ---------------- C. 招人自动接管 ---------------- */
{
  const s = newGame({ companyName: 'r1021-C', color: '#334455', logo: 0, startYear: 2010, difficulty: 'sandbox', seed: 1023 });
  s.label.cash += 50_000_000;
  const a = cloneArtist(s, 'a_hire', '等被接管的歌手'); s.artists.push(a);
  check('C0 还没员工：needsStaffTakeover=false、不交接', needsStaffTakeover(s, a) === false);
  const promo = mkStaff(s, 'promo', 3);
  s.staffCandidates.push(promo);
  const r = hireStaffAction(s, promo.id);
  check('C1 招人成功并且顺手交接', r.ok === true && (r.message ?? '').includes('位手动经营的艺人'), r.ok ? r.message : r.error);
  check('C2 招人后自动接管（hire）+ 生成交接单', !!a.staffTakeover && a.staffTakeover.source === 'hire' && a.policy === 'balanced' && a.autoProduce === true && a.staffTakeover.assignments.some((x) => x.role === 'promo' && x.staffName === promo.name));
}

/* ---------------- D. 一键托管 ---------------- */
{
  const s = newGame({ companyName: 'r1021-D', color: '#334455', logo: 0, startYear: 2012, difficulty: 'sandbox', seed: 1024 });
  const a = cloneArtist(s, 'a_auto', '一键托管歌手'); s.artists.push(a);
  setMasterAutopilot(s, true);
  check('D1 一键托管：留 autopilot 交接单 + 方针 balanced + autoProduce', !!a.staffTakeover && a.staffTakeover.source === 'autopilot' && a.policy === 'balanced' && a.autoProduce === true);
  check('D2 自动巡演保持开启', s.automation.autoTour === true);
}

/* ---------------- E. 厂牌财报 ---------------- */
{
  const s = newGame({ companyName: 'r1021-E', color: '#334455', logo: 0, startYear: 2004, difficulty: 'sandbox', seed: 1025 });
  s.label.cash += 20_000_000;
  s.imprints.push({ id: 'imp_sub', name: '子厂牌X', color: '#aa0000', archetype: '舞曲厂牌', desc: '', specialties: [], isMain: false, createdYear: 2004, headStaffId: null });
  const a = cloneArtist(s, 'a_sub', '子厂牌艺人'); a.imprintId = 'imp_sub'; s.artists.push(a);
  const b = cloneArtist(s, 'a_main', '主厂牌艺人'); b.imprintId = 'imp_main'; s.artists.push(b);
  // 未设置 imprintId 的艺人应归主厂牌
  const ghost = cloneArtist(s, 'a_ghost', '无归属歌手'); delete (ghost as any).imprintId; s.artists.push(ghost);
  check('E1 缺省 imprintId 归主厂牌', imprintIdForArtist(s, 'a_ghost') === 'imp_main');

  // 作品：子厂牌艺人 2 年历史（2004:12000/5000；2005:8000/2000）
  s.releases.push({
    id: 'rel_sub_1', kind: 'single', artistId: 'a_sub', title: '子厂牌单曲', launched: true, releaseYear: 2004, releaseAbsWeek: 0,
    history: [
      { absWeek: 1, year: 2004, week: 2, units: 1000, streamsTotal: 0, airplay: 0, revenue: 12000, profit: 5000, heat: 50 },
      { absWeek: 40, year: 2005, week: 40, units: 500, streamsTotal: 0, airplay: 0, revenue: 8000, profit: 2000, heat: 30 },
    ],
  } as any);
  // 主厂牌艺人的作品不应混入子厂牌
  s.releases.push({
    id: 'rel_main_1', kind: 'album', artistId: 'a_main', title: '主厂牌专辑', launched: true, releaseYear: 2004, releaseAbsWeek: 0,
    history: [{ absWeek: 1, year: 2004, week: 2, units: 100000, streamsTotal: 0, airplay: 0, revenue: 999999, profit: 500000, heat: 80 }],
  } as any);
  // 巡演：2004 年 40000 / 15000
  s.tours.push({
    id: 'tour_sub_1', artistId: 'a_sub', name: '子厂牌巡演', createdYear: 2004, startYear: 2004,
    weeklyLog: [{ absWeek: 10, year: 2004, week: 10, dates: 2, attendance: 8000, capacityFill: 0.9, gross: 100000, cost: 50000, companyRevenue: 40000, companyProfit: 15000, avgRating: 80, cancelled: 0 }],
  } as any);
  // 周边：2005 年 revenue 2000，100 件 × 成本 5 = 500
  s.merch.push({
    id: 'merch_sub_1', artistId: 'a_sub', productId: 'tee', name: '巡演T恤', icon: '👕', price: 25, unitCost: 5, stock: 500, sold: 100, weeksTotal: 20, weeksLeft: 10, limited: false, createdAbsWeek: 5, createdYear: 2004,
    history: [{ absWeek: 60, year: 2005, week: 60, units: 100, revenue: 2000 }], totalRevenue: 2000, totalUnits: 100,
  } as any);
  // 粉丝经济：2005 会员 net 700；限定掉落 companyRevenue 900 / profit 150
  (a as any).superfan = {
    membership: { weeklyLog: [{ absWeek: 60, year: 2005, week: 60, members: 100, added: 0, churned: 0, gross: 1000, net: 700, engagement: 60 }] },
    drops: [{ id: 'drop_1', dropId: 'tee', name: '限定T恤', icon: '👕', absWeek: 61, year: 2005, week: 61, qty: 50, sold: 50, unitPrice: 30, unitCost: 15, gross: 1500, net: 1200, companyRevenue: 900, profit: 150, soldOut: true, backlash: false }],
    experiences: [],
  };

  const fins = buildImprintFinances(s);
  const sub = fins.find((f) => f.imprint.id === 'imp_sub')!;
  const main = fins.find((f) => f.imprint.id === 'imp_main')!;
  const t = sub.total;
  check('E2 子厂牌总收入 = 作品 20000 + 巡演 40000 + 周边 2000 + 粉丝 1600 = 63600', Math.abs(t.revenue - 63600) < 0.01, { rev: t.revenue, lines: t.lines });
  check('E3 子厂牌总成本 = 13000 + 25000 + 500 + 750 = 39250', Math.abs(t.cost - 39250) < 0.01, { cost: t.cost, lines: t.lines });
  check('E4 子厂牌直接利润 = 24350，利润率约 38.3%', Math.abs(t.profit - 24350) < 0.01 && Math.abs(t.margin - 24350 / 63600) < 1e-6, { profit: t.profit, margin: t.margin });
  check('E5 四条业务线拆分正确', t.lines.release === 20000 && t.lines.releaseCost === 13000 && t.lines.tour === 40000 && t.lines.tourCost === 25000 && t.lines.merch === 2000 && t.lines.merchCost === 500 && t.lines.fan === 1600 && t.lines.fanCost === 750, t.lines);
  check('E6 年度拆分 [2005, 2004]，2005 年收入 11600 / 利润 4350（作品 2000 + 周边 1500 + 粉丝 850）', sub.years[0] === 2005 && sub.years[1] === 2004 && sub.byYear[0].revenue === 11600 && Math.abs(sub.byYear[0].profit - 4350) < 0.01 && sub.byYear[1].revenue === 52000, sub.byYear.map((y) => ({ y: y.year, rev: y.revenue, p: y.profit })));
  check('E7 作品排行：1 部作品 收入 20000 利润 7000', t.works.length === 1 && t.works[0].title === '子厂牌单曲' && t.works[0].revenue === 20000 && t.works[0].profit === 7000 && t.workCount === 1, t.works);
  check('E8 艺人贡献行：子厂牌艺人收入 63600（现役）', t.artists.length === 1 && t.artists[0].name === '子厂牌艺人' && t.artists[0].revenue === 63600 && t.artists[0].active === true);
  check('E9 主厂牌不混入子厂牌收入（只有主厂牌艺人 999999）', main.total.revenue === 999999 && main.total.works.every((w) => w.releaseId !== 'rel_sub_1'), { mainRev: main.total.revenue, mainWorks: main.total.works.map((w) => w.title) });
  check('E10 厂牌现役艺人数 / 名单', sub.rosterCount === 1 && sub.rosterNames[0] === '子厂牌艺人' && main.rosterCount === 2, { sub: sub.rosterNames, main: main.rosterNames });
  check('E11 巡演 / 周边 / 作品数统计', t.tourCount === 1 && t.merchCount === 1 && t.workCount === 1);
}

/* ---------------- F. 跑 60 周冒烟：代管艺人在员工自动化下能正常推进不崩 ---------------- */
{
  const s = newGame({ companyName: 'r1021-F', color: '#334455', logo: 0, startYear: 2006, difficulty: 'sandbox', seed: 1026 });
  s.label.cash += 200_000_000;
  s.officeLevel = 1;
  s.staff.push(mkStaff(s, 'manager', 6), mkStaff(s, 'live', 6), mkStaff(s, 'production', 6), mkStaff(s, 'release', 6), mkStaff(s, 'promo', 6));
  const cand = s.scoutPool[0];
  const terms = demandForType(cand, 'full360');
  const r = signArtistAction(s, cand.id, { ...terms, advance: Math.round((terms.advance * 3) / 500) * 500 });
  const a = s.artists[s.artists.length - 1];
  let crashed = '';
  try { for (let w = 0; w < 60; w++) advanceWeek(s); } catch (e: any) { crashed = String(e?.stack ?? e); }
  check('F1 代管艺人 + 全员工在岗跑 60 周不崩', crashed === '' && r.ok === true, crashed ? crashed.slice(0, 300) : undefined);
  check('F2 60 周后交接单仍在（老板还没过目）/ 方针仍是 balanced', !!a?.staffTakeover && a.policy === 'balanced' && pendingTakeovers(s).some((x) => x.artist.id === a.id));
  check('F3 员工在岗时经理自动给艺人排期/制作主管有动作（至少项目或宣发记录出现）', s.projects.some((p) => p.artistId === a.id) || s.news.some((n) => n.text?.includes(a.name)), { projects: s.projects.filter((p) => p.artistId === a.id).length });
}

console.log(fails === 0 ? '\n✅ r1021 全部通过' : `\n❌ r1021 失败 ${fails} 项`);
process.exit(fails === 0 ? 0 : 1);