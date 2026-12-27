/* r1020 验收测试：歌手榜（含状态/历代作品）+ 发片预警日期表 + 全乐坛过气 + 历史总榜前100荣誉 + 年度财务大会 + 员工自动公关/粉丝运营 + 员工司龄涨星
 * 跑法：node scripts/quicktest-run.mjs r1020test
 */
import { newGame, advanceWeek } from '../src/game/sim';
import { singerPowerRanking, singerDetail, releaseCalendar, allTimeTop100 } from '../src/game/singerrank';
import { buildFinanceMeeting, ensureFinanceMeeting, setFinanceVerdict, signFinanceMeeting } from '../src/game/financemeeting';
import { applyStaffStarGrowth, staffFanEconomyPass } from '../src/game/staffautopilot';
import type { GameState } from '../src/game/types';

let fails = 0;
const check = (name: string, cond: boolean, extra?: unknown) => {
  console.log(`${cond ? 'OK ' : 'FAIL'} ${name}${extra !== undefined ? ' :: ' + JSON.stringify(extra) : ''}`);
  if (!cond) fails++;
};

const s = newGame({ companyName: 'r1020 测试厂牌', color: '#334455', logo: 0, startYear: 2004, difficulty: 'sandbox', seed: 1020 });
s.label.cash += 80_000_000;
// 给旗下塞一位签约艺人（新开档默认无艺人）
{
  const a: any = JSON.parse(JSON.stringify(s.scoutPool[0].artist));
  a.id = 'a1020'; a.name = '测试旗下歌手'; a.fame = 62; a.fans = 1_600_000; a.diehardFans = 600_000; a.buzz = 55;
  a.contract = { ...(a.contract ?? {}), type: 'full360', endAbsWeek: s.date.absWeek + 400, startYear: s.date.year, advance: 0, royalty: 0.15, publishingShare: 0.25, bookingShare: 0.2, recouped: 0, totalPaid: 0, totalEarned: 0, albumsRequired: 0, albumsDelivered: 0, overdueNotified: false };
  a.autoProduce = false; a.policy = 'manual';
  s.artists.push(a);
}

// —— 跑 3 年（156 周）对手 / 本地乐坛演化 ——
let sawUpcoming = 0, sawCalendarRival = 0, sawCalendarPlayer = 0;
for (let w = 0; w < 156; w++) {
  advanceWeek(s);
  const up = s.rivals.upcoming ?? [];
  sawUpcoming = Math.max(sawUpcoming, up.length);
  const cal = releaseCalendar(s);
  if (cal.some((c) => c.source === 'rival')) sawCalendarRival += 1;
  if (cal.some((c) => c.source === 'player')) sawCalendarPlayer += 1;
}

// 1) 大牌发片预警
const pendingUp = (s.rivals.upcoming ?? []).filter((u) => u.targetAbsWeek > s.date.absWeek);
check('对手发片预警排期存在（巨无霸/大型厂牌提前 3–10 周官宣）', sawUpcoming > 0 && pendingUp.length > 0 && pendingUp.every((u) => u.targetAbsWeek - s.date.absWeek >= 1 && u.targetAbsWeek - s.date.absWeek <= 11 && !!u.title && !!u.kind), { maxUpcoming: sawUpcoming, pending: pendingUp.length, all: (s.rivals.upcoming ?? []).length, away: pendingUp.map((u) => u.targetAbsWeek - s.date.absWeek).slice(0, 12) });
check('发片预警日期表：对手条目出现在日历中，含日期 / 星期 / 周数', sawCalendarRival > 0, { weeksWithRivalCal: sawCalendarRival });
const cal = releaseCalendar(s);
if (cal.length) {
  const c = cal[0];
  console.log('  日历样例：', JSON.stringify(c));
  check('日历行字段完整（iso 日期 / weekdayLabel / weeksAway / starTier / hype）', /^\d{4}-\d{2}-\d{2}$/.test(c.iso) && !!c.weekdayLabel && c.weeksAway >= 1 && c.starTier >= 0 && c.hype >= 0);
  check('日历按周升序', cal.every((x, i) => i === 0 || cal[i - 1].absWeek <= x.absWeek));
} else check('日历行字段完整', false, 'empty calendar');

// 2) 歌手人气销量综合排名榜
const rank = singerPowerRanking(s);
const bySrc = (k: string) => rank.filter((r) => r.source === k);
check('歌手榜覆盖 3 个阵营（旗下 / 对手 / 本地）', bySrc('player').length >= 1 && bySrc('rival').length >= 10 && bySrc('local').length >= 10, { player: bySrc('player').length, rival: bySrc('rival').length, local: bySrc('local').length });
check('综合分降序、分数 0–100、综合分 = 0.55 人气 + 0.45 销量（±1 取整）', rank.every((r, i) => (i === 0 || rank[i - 1].power >= r.power) && r.power >= 0 && r.power <= 100 && Math.abs(r.power - Math.round(r.popularity * 0.55 + r.sales * 0.45)) <= 1));
check('每位歌手都有状态标签与图标', rank.every((r) => !!r.statusLabel && !!r.statusIcon));
console.log('  综合榜 Top 8：', rank.slice(0, 8).map((r) => `${r.name}(${r.source}/${r.statusLabel} ${r.power})`).join(' | '));

// 3) 全乐坛过气（对手 + 本地）
const aging = rank.filter((r) => r.statusLabel === '过气' || r.statusLabel === '走下坡');
const rivalAging = aging.filter((r) => r.source === 'rival');
const localAging = aging.filter((r) => r.source === 'local');
check('游戏里的其他歌手也会过气：对手或本地出现「走下坡 / 过气」', aging.length > 0, { aging: aging.length, rival: rivalAging.length, local: localAging.length });
const localAll = singerPowerRanking(s, { source: 'local' });
const localActiveC = localAll.filter((r) => r.careerYears >= 3);
check('本地乐坛歌手生涯销量有累计（careerUnits 累计进榜分）', localAll.some((r) => r.eqWeeks > 0), { withUnits: localAll.filter((r) => r.eqWeeks > 0).length, sample: localAll[0]?.eqWeeks });
check('本地乐坛存在进入衰退 / 退隐的歌手', localAll.some((r) => ['走下坡', '过气', '已退隐'].includes(r.statusLabel)), { dist: localAll.reduce((m: Record<string, number>, r) => { m[r.statusLabel] = (m[r.statusLabel] ?? 0) + 1; return m; }, {}) });

// 4) 对手生涯累计与历代作品
const rivalWithPoints = s.rivals.artists.filter((a) => (a.careerPoints ?? 0) > 0);
const rivalWithAlbums = s.rivals.artists.filter((a) => (a.careerAlbumPoints ?? 0) > 0);
const rivalWithWorks = s.rivals.artists.filter((a) => (a.works?.length ?? 0) > 0);
check('对手生涯单曲榜分 / 专辑累计已回写', rivalWithPoints.length > 0 && rivalWithAlbums.length > 0, { single: rivalWithPoints.length, album: rivalWithAlbums.length, total: s.rivals.artists.length });
check('对手作品结束后归档进历代作品（works）', rivalWithWorks.length > 0, { artists: rivalWithWorks.length, works: s.rivals.artists.reduce((t, a) => t + (a.works?.length ?? 0), 0) });
const rv = rivalWithWorks[0] ?? s.rivals.artists[0];
const rdet = singerDetail(s, 'rival', rv.id);
check('歌手详情：对手历代作品 + 荣誉只列历史总榜前 100', !!rdet && Array.isArray(rdet.works) && rdet.works.length > 0 && rdet.honors.every((h) => h.rank >= 1 && h.rank <= 100), { works: rdet?.works.length, honors: rdet?.honors.length });
const top100 = allTimeTop100(s);
check('历史总榜前 100 收录函数正常（≤100 条，按总分降序）', top100.length <= 100 && top100.every((t, i) => i === 0 || top100[i - 1].e.totalPoints >= t.e.totalPoints));
const playerRank = bySrc('player')[0];
const pdet = singerDetail(s, playerRank.source, playerRank.id);
check('歌手详情：旗下歌手可用（含历代作品数组）', !!pdet && Array.isArray(pdet.works));

// 5) 年度财务大会（年末自动生成，老板逐项拍板 / 一键拍板；含离队歌手作品）
const meetings = s.financeMeetings ?? [];
check('年末已自动生成年度财务大会（每年一份，存档留痕）', meetings.length >= 3 && meetings.every((m) => m.year >= 2004 && m.headline.includes('年度财务大会') && Array.isArray(m.items)), { years: meetings.map((m) => m.year), items: meetings.map((m) => m.items.length) });
{
  const s3 = newGame({ companyName: '财务大会测试', color: '#224466', logo: 0, startYear: 2008, difficulty: 'sandbox', seed: 33 });
  const mkArtist = (id: string, name: string) => {
    const a: any = JSON.parse(JSON.stringify(s3.scoutPool[0].artist));
    a.id = id; a.name = name;
    a.contract = { ...(a.contract ?? {}), type: 'full360', endAbsWeek: s3.date.absWeek + 400, startYear: s3.date.year, advance: 0, royalty: 0.15, publishingShare: 0.25, bookingShare: 0.2, recouped: 0, totalPaid: 0, totalEarned: 0, albumsRequired: 0, albumsDelivered: 0, overdueNotified: false };
    return a;
  };
  const active = mkArtist('a_fin_1', '在役歌手甲');
  const gone = mkArtist('a_fin_2', '离队歌手乙');
  s3.artists.push(active);
  s3.alumni.push(gone);
  const mkRel = (id: string, artistId: string, title: string, heat: number): any => ({
    id, kind: 'single', artistId, title, releaseYear: 2008, releaseAbsWeek: 0, launched: true, soldCatalog: false, editionType: undefined, category: undefined,
    history: [{ absWeek: 0, year: 2008, week: 1, units: 120000, streamsTotal: 900000, airplay: 12, revenue: 600000, profit: 180000, heat: 70 }],
    totalUnits: 400000, totalRevenue: 1_500_000, totalCost: 700_000, heat, peakSingle: 3, peakAlbum: null,
  });
  s3.releases.push(mkRel('rel_fin_1', active.id, '赚钱主打', 40), mkRel('rel_fin_2', gone.id, '离队后的长尾', 20));
  const fm = buildFinanceMeeting(s3, 2008);
  check('财务大会逐作品复盘：包含在役 + 已离队歌手的作品', fm.items.length === 2 && fm.items.some((x) => x.artistActive) && fm.items.some((x) => !x.artistActive && x.artistName === '离队歌手乙'), { items: fm.items.map((x) => `${x.artistName}《${x.title}》active=${x.artistActive}`) });
  const it = fm.items.find((x) => x.releaseId === 'rel_fin_1')!;
  check('逐作品字段完整（本年销量/营收/利润 + 生涯累计 + 部门点评 + 建议）', it.yearUnits === 120000 && it.yearRevenue === 600000 && it.yearProfit === 180000 && it.lifeUnits === 400000 && it.lifeRevenue === 1500000 && it.lifeProfit === 800000 && it.staffNote.includes('年度') === false && it.staffNote.length > 20 && ['boost', 'hold', 'cut'].includes(it.suggestion), { note: it.staffNote, suggestion: it.suggestion });
  console.log('  样例点评：', it.staffNote);
  s3.financeMeetings = [fm];
  const rel1 = s3.releases.find((r) => r.id === 'rel_fin_1')!;
  const h0 = rel1.heat;
  setFinanceVerdict(s3, 2008, 'rel_fin_1', 'boost');
  setFinanceVerdict(s3, 2008, 'rel_fin_2', 'cut');
  check('老板可逐项改判（未拍板前）', it.verdict === 'boost' && fm.items.find((x) => x.releaseId === 'rel_fin_2')!.verdict === 'cut');
  const res = signFinanceMeeting(s3, 2008);
  check('一键拍板成功并锁定（重复拍板被拒）', res.ok && fm.signedOff === true && signFinanceMeeting(s3, 2008).ok === false, res);
  check('拍板结果生效：加码作品热度 +6 / 收缩作品热度 -6', Math.abs(rel1.heat - Math.min(100, h0 + 6)) < 1e-6 && Math.abs(s3.releases.find((r) => r.id === 'rel_fin_2')!.heat - 14) < 1e-6, { before: h0, after: rel1.heat, cut: s3.releases.find((r) => r.id === 'rel_fin_2')!.heat });
  setFinanceVerdict(s3, 2008, 'rel_fin_1', 'cut');
  check('拍板后不可再改判', it.verdict === 'boost');
  const fm2007 = ensureFinanceMeeting(s3, 2007);
  check('旧年份可让财务部补做财务大会', fm2007.year === 2007 && Array.isArray(fm2007.items) && s3.financeMeetings.length === 2);
}

// 6) 员工自动公关 + 粉丝经济（宣传总监在岗且启用即自动执行，不用老板点）
const autoOffReport = (() => { const s2 = newGame({ companyName: '开关测试', color: '#123456', logo: 0, startYear: 2004, difficulty: 'sandbox', seed: 7 }); return staffFanEconomyPass(s2); })();
check('没有宣传总监 / 未启用时自动运营返回 null（不替老板花钱）', autoOffReport === null);
// 给主测试存档塞一个在岗宣传总监
const promoStaff: any = {
  id: 'st_promo_test', role: 'promo', name: '测试宣传总监', skill: 3, salary: 2000, trait: '', bio: '', look: s.artists[0]?.look ?? ({} as any),
  hiredAbsWeek: s.date.absWeek - 52 * 2, enabled: true,
};
s.staff.push(promoStaff);
s.automation.promoEnabled = true;
const rep = staffFanEconomyPass(s);
check('宣传总监在岗时自动公关 + 粉丝运营每套流程可运行并返回报告', rep !== null && typeof rep.spent === 'number' && rep.spent >= 0, rep);
console.log('  自动运营报告：', JSON.stringify(rep));
if (rep) {
  check('自动运营受预算约束（支出不超过本周预算上限）', rep.spent <= Math.max(1, s.label.cash) * 0.3 + 1, { spent: rep.spent });
}

// 7) 员工星级随司龄增长
const before = promoStaff.skill;
let ups = 0;
for (let yr = 2005; yr <= 2040; yr++) ups += applyStaffStarGrowth(s, yr).filter((x) => x.id === promoStaff.id).length;
check('员工星级随年限增长（司龄满后逐年判定升星，5★ 封顶）', ups > 0 && promoStaff.skill > before && promoStaff.skill <= 5 && (promoStaff.lastStarUpYear ?? 0) > 2005, { before, after: promoStaff.skill, ups, lastStarUpYear: promoStaff.lastStarUpYear });
const youngStaff: any = { ...promoStaff, id: 'st_young_test', name: '新员工', skill: 1, hiredAbsWeek: s.date.absWeek - 10, lastStarUpYear: undefined };
s.staff.push(youngStaff);
const upsYoung = applyStaffStarGrowth(s, 2041).filter((x) => x.id === 'st_young_test').length;
check('入职未满 1 年的员工不会升星', upsYoung === 0 && youngStaff.skill === 1);

console.log(fails === 0 ? '\nALL PASS' : `\n${fails} FAIL`);
if (fails > 0) process.exit(1);
void (null as unknown as GameState);