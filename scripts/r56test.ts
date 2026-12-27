/* r56 内容/玩法逻辑审查回归：
 * 1) 岗位职责 / 难度说明 / 文档计数与实现一致；2) 商务经纪议价每星 +4% 且不改变 RNG 消耗；
 * 3) 员工候选池 10 类岗位统一加权随机 + forcedRoles 保留；
 * 4) 艺人特质文案与关键引擎效果（天才 / 夜猫子 / 现场之王 / 重情重义等）；
 * 5) 商务通告品牌 / 节目 / 场地 / 跨界项目按年代分池。 */
import { ROLES, ROLE_MAP, DIFFICULTY_DEFS } from '../src/game/content';
import { GENRES } from '../src/game/genres';
import { SPECIALS } from '../src/game/eras';
import { newGame, buildBookingOffer, applyAssignment, advanceWeek } from '../src/game/sim';
import { generateStaffCandidates } from '../src/game/staff';
import { TRAITS, TRAIT_MAP } from '../src/game/artists';
import { forecastTour, defaultTourParams } from '../src/game/tours';
import { campaignEffects } from '../src/game/releases';
import { applySpecial } from '../src/game/specials';
import { generateSyncOffers } from '../src/game/extras';
import { makeRng } from '../src/game/rng';
import type { Artist, GameState, RoleId, StaffMember } from '../src/game/types';

let fails = 0;
const check = (name: string, cond: boolean, extra?: unknown) => {
  console.log(`${cond ? 'OK ' : 'FAIL'} ${name}${extra !== undefined ? ' :: ' + JSON.stringify(extra) : ''}`);
  if (!cond) fails++;
};
const near = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) < eps;
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

function mkStaff(role: RoleId, skill: number, enabled = true, i = 0): StaffMember {
  return {
    id: `r56_${role}_${i}`, role, name: `测试${role}${i}`, skill, salary: 1000, trait: '敬业', bio: '',
    look: { skin: 0, hair: 0, hairColor: 0, outfit: 0, bg: 0 } as any, hiredAbsWeek: 0, enabled,
  };
}

/* ---------------- 1) 内容计数与岗位职责 / 难度说明 ---------------- */
check('ROLES 定义 9 项（head 主理人单列，岗位总览共 10 类，含 ar / supply）', ROLES.length === 9 && ROLES.some((r) => r.id === 'ar') && ROLES.some((r) => r.id === 'supply'), ROLES.map((r) => r.id));
check('GENRES = 64 种流派（5 大类兼容 + 59 可选子流派）', GENRES.length === 64 && GENRES.filter((g) => g.parentOnly).length === 5, GENRES.length);
check('SPECIALS = 16 种特别企划', SPECIALS.length === 16, SPECIALS.length);

const bookingDuty = ROLE_MAP.booking.duties.join(' | ');
check('商务经纪职责写明每星约 +4% 通告议价', bookingDuty.includes('每星约 +4%') && bookingDuty.includes('等效星级'), bookingDuty);

const promoDuty = ROLE_MAP.promo.duties.join(' | ');
check('宣传职责改为每星 -5% 最高 -25%（无“每级”）', promoDuty.includes('每星 -5%，最高 -25%') && !promoDuty.includes('每级') && !ROLE_MAP.promo.desc.includes('每级'), promoDuty);

const financeDuty = ROLE_MAP.finance.duties.join(' | ');
check('财务职责改为每星 -2% 最高 -10%（制作周成本 + 实体制造成本）', financeDuty.includes('每星 -2%，最高 -10%') && financeDuty.includes('制作周成本') && financeDuty.includes('实体制造成本') && !financeDuty.includes('每级') && !financeDuty.includes('所有运营'), financeDuty);

const arText = `${ROLE_MAP.ar.desc} | ${ROLE_MAP.ar.duties.join(' | ')}`;
check('A&R 岗位仅保留已实现的选秀天赋 +3.5 / 魅力 +2.1 职责，删除未实现声明', ROLE_MAP.ar.duties.length === 1 && arText.includes('天赋（每星 +3.5）') && arText.includes('魅力（每星 +2.1）') && !arText.includes('后续') && !arText.includes('星探名单') && !arText.includes('选秀周话题'), arText);

const supplyText = `${ROLE_MAP.supply.desc} | ${ROLE_MAP.supply.duties.join(' | ')}`;
check('供应链岗位仅保留制造 / 排产 / 加急费实际效果，删除渠道对接与自动补货表述', supplyText.includes('每星 -1.5%') && supplyText.includes('每星 +4%') && supplyText.includes('每星 -10%（最高 -50%）') && !supplyText.includes('对接经销商') && !supplyText.includes('自动接管库存补货') && !ROLE_MAP.supply.desc.includes('发行渠道'), supplyText);

check('制作与企划总监 desc 不再自称 A&R 负责人', ROLE_MAP.production.desc.startsWith('企划制作负责人') && !ROLE_MAP.production.desc.includes('A&R'), ROLE_MAP.production.desc);

check('沙盒难度说明改为标准 12 倍（2020 年开局 $600 万）', DIFFICULTY_DEFS.sandbox.desc.includes('12 倍') && DIFFICULTY_DEFS.sandbox.desc.includes('$600 万'), DIFFICULTY_DEFS.sandbox.desc);

const dSandbox = newGame({ companyName: 'r56-沙盒', color: '#333333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 5601 });
const dNormal = newGame({ companyName: 'r56-标准', color: '#333333', logo: 0, startYear: 2020, difficulty: 'normal', seed: 5602 });
check('沙盒 2020 开局现金 $6,000,000，且恰为标准难度 12 倍', dSandbox.label.cash === 6_000_000 && dNormal.label.cash === 500_000 && dSandbox.label.cash === dNormal.label.cash * 12, { sandbox: dSandbox.label.cash, normal: dNormal.label.cash });

/* ---------------- 2) 商务经纪议价 / 10 类岗位候选池 ---------------- */
{
  const d = newGame({ companyName: 'r56-议价', color: '#333333', logo: 0, startYear: 1995, difficulty: 'sandbox', seed: 5603 });
  const artist = clone(d.scoutPool[0].artist);
  artist.fame = 65; artist.fans = 1_200_000; artist.diehardFans = 150_000; artist.publicRep = 70;
  const baseRng = makeRng(7777), skillRng = makeRng(7777), teamRng = makeRng(7777);
  const o0 = buildBookingOffer(d, baseRng, artist);
  const seq0 = [baseRng.next(), baseRng.next(), baseRng.next(), baseRng.next()];
  d.staff = [mkStaff('booking', 5, true, 1)];
  const o5 = buildBookingOffer(d, skillRng, artist);
  const seq5 = [skillRng.next(), skillRng.next(), skillRng.next(), skillRng.next()];
  const ratio5 = o5.weeklyFee / o0.weeklyFee;
  check('商务经纪 5 星通告报酬约 ×1.20（每星 +4%）', near(ratio5, 1.2, 0.012) && o5.weeklyFee > o0.weeklyFee, { base: o0.weeklyFee, skill5: o5.weeklyFee, ratio5 });
  check('商务经纪加成不改变通告类型 / 时长 / 每周消耗', o5.type === o0.type && o5.durationWeeks === o0.durationWeeks && o5.energyPerWeek === o0.energyPerWeek && o5.expiresAbsWeek === o0.expiresAbsWeek, { t0: o0.type, t5: o5.type });
  check('商务经纪加成不改变 RNG 调用次数（同 seed 后续序列完全一致）', seq0.every((v, i) => v === seq5[i]), { seq0, seq5 });
  d.staff = [mkStaff('booking', 3, true, 2), mkStaff('booking', 4, true, 3)];
  const oTeam = buildBookingOffer(d, teamRng, artist);
  const ratioTeam = oTeam.weeklyFee / o0.weeklyFee;
  const expectedTeam = 1 + (4 + 3 * 0.16) * 0.04;
  check('商务经纪按团队等效星级计算（主责 4 + 协作 0.48 → 每星 +4%）', near(ratioTeam, expectedTeam, 0.012), { ratioTeam, expectedTeam });
}

{
  const d = newGame({ companyName: 'r56-人才池', color: '#333333', logo: 0, startYear: 1995, difficulty: 'sandbox', seed: 5604 });
  const rng = makeRng(4242);
  const batches = Array.from({ length: 80 }, () => generateStaffCandidates(d, rng, 4));
  const pool = batches.flat();
  const counts: Partial<Record<RoleId, number>> = {};
  for (const c of pool) counts[c.role] = (counts[c.role] ?? 0) + 1;
  const allRoles: RoleId[] = ['manager', 'head', 'booking', 'live', 'promo', 'production', 'release', 'finance', 'ar', 'supply'];
  check('候选池 80 批 ×4 人 = 320 人，10 类岗位全部自然出现', pool.length === 320 && allRoles.every((r) => (counts[r] ?? 0) > 0), counts);
  const fixedTail = batches.filter((b) => b[2].role === 'ar' && b[3].role === 'supply').length;
  check('候选池不再固定最后两位为 ar / supply', (counts.ar ?? 0) !== 80 && (counts.supply ?? 0) !== 80 && fixedTail < 20, { ar: counts.ar, supply: counts.supply, fixedTail });
  const forced = generateStaffCandidates(d, makeRng(99), 4, ['ar', 'supply', 'promo', 'finance']);
  check('forcedRoles 指定岗位路径保留', forced.map((c) => c.role).join(',') === 'ar,supply,promo,finance', forced.map((c) => c.role));
  const forced2 = generateStaffCandidates(d, makeRng(100), 4, ['manager', 'head', 'booking', 'live']);
  check('forcedRoles 抽到经纪人/主理人时正常生成风格与专长', forced2.map((c) => c.role).join(',') === 'manager,head,booking,live' && !!forced2[0].style && !!forced2[1].style && !!forced2[0].specialtyGenre && !!forced2[1].specialtyGenre, forced2.map((c) => ({ r: c.role, s: c.style, g: c.specialtyGenre })));
}

/* ---------------- 3) 艺人特质文案 + 关键实现 ---------------- */
check('TRAITS 定义 18 项且 desc 非空', TRAITS.length === 18 && TRAITS.every((t) => !!t.desc && !!TRAIT_MAP[t.id]), TRAITS.length);
{
  const expectations: [string, string[]][] = [
    ['genius', ['创作 +12', '灵感累积 +30%']],
    ['liveking', ['舞台 +12', '+25%']],
    ['idol', ['魅力 +10', '同步许可报价更高']],
    ['business', ['-15%', '-12%']],
    ['nightowl', ['+25%', '体力消耗 +20%']],
    ['loyal', ['不会被对手挖走', '-7%', '-2%', '-15%', '-0.8%', '+8']],
    ['hype', ['初始热度 +5', '衰减更慢']],
    ['perfectionist', ['作品质量 +5', '多花 1 周']],
    ['party', ['派对/夜店', '酒驾']],
    ['pride', ['+18%', '说错话']],
  ];
  for (const [id, parts] of expectations) {
    const desc = TRAIT_MAP[id].desc;
    check(`特质 ${id} 文案与实现一致`, parts.every((p) => desc.includes(p)), desc);
  }
  check('已删除的误导文案不再出现（分享期更长 / 经纪通告报酬 / 压力上升略快）', !TRAIT_MAP.hype.desc.includes('宣传期更长') && !TRAIT_MAP.business.desc.includes('经纪通告报酬') && !TRAIT_MAP.perfectionist.desc.includes('压力上升略快') && !TRAIT_MAP.loyal.desc.includes('忠诚增长更快'), {
    hype: TRAIT_MAP.hype.desc, business: TRAIT_MAP.business.desc, perfectionist: TRAIT_MAP.perfectionist.desc, loyal: TRAIT_MAP.loyal.desc,
  });
}

// 创作天才 +30% / 夜猫子 +25% 灵感：直接用同一艺人模板调用 applyAssignment('write')
{
  const d = newGame({ companyName: 'r56-写歌', color: '#333333', logo: 0, startYear: 1995, difficulty: 'sandbox', seed: 5605 });
  const base = clone(d.scoutPool[0].artist);
  base.agentId = null;
  const gain = (traits: string[]) => {
    const a = clone(base);
    a.traits = traits; a.creativity = 20; a.energy = 80; a.stress = 10; a.happiness = 60; a.agentId = null;
    applyAssignment(d, a, 'write', makeRng(1));
    return a.creativity - 20;
  };
  const g0 = gain([]), gGenius = gain(['genius']), gNight = gain(['nightowl']), gBoth = gain(['genius', 'nightowl']);
  check('创作天才：写歌灵感 6 → 7.8（+30%）', near(g0, 6) && near(gGenius, 7.8), { g0, gGenius });
  check('夜猫子：写歌灵感 6 → 7.5（+25%）', near(gNight, 7.5), { g0, gNight });
  check('创作天才 + 夜猫子灵感加成叠加（6 + 1.8 + 1.5 = 9.3）', near(gBoth, 9.3), { gBoth });
}

// 夜猫子接通告体力消耗 +20%：同 seed 两份存档，唯一差异为 nightowl 特质
{
  const setup = (seed: number, traits: string[]): { s: GameState; a: Artist } => {
    const s = newGame({ companyName: 'r56-通告体力', color: '#333333', logo: 0, startYear: 2000, difficulty: 'sandbox', seed });
    const a = clone(s.scoutPool[0].artist);
    a.id = 'a_r56_booking'; a.name = '通告测试艺人'; a.traits = traits;
    a.energy = 80; a.stress = 10; a.happiness = 60; a.fatigue = 0; a.creativity = 20;
    a.policy = 'manual'; a.assignment = 'rest'; a.agentId = null; a.autoProduce = false;
    a.conditions = []; a.rehab = null; a.tourId = null; a.promoCycle = null; a.training = null; a.reinvention = null;
    a.contract = { ...a.contract, type: 'full360', startYear: 2000, endAbsWeek: 99999, bookingShare: 0.3, royalty: 0.15, publishingShare: 0.2, advance: 0, recouped: 0 };
    a.booking = { offerId: 'bk_r56', type: '商演', icon: '💼', title: '测试通告', weeksLeft: 2, totalWeeks: 4, weeklyFee: 10_000, energyPerWeek: 10, stressPerWeek: 0, famePerWeek: 0, fansPctPerWeek: 0 };
    s.artists.push(a);
    return { s, a };
  };
  const normal = setup(5606, []);
  const owl = setup(5606, ['nightowl']);
  advanceWeek(normal.s);
  advanceWeek(owl.s);
  const a0 = normal.s.artists.find((x) => x.id === 'a_r56_booking')!;
  const a1 = owl.s.artists.find((x) => x.id === 'a_r56_booking')!;
  check('夜猫子：接通告每周体力消耗 ×1.2（休整 +7 后 77 → 75）', near(a0.energy, 77, 0.01) && near(a1.energy, 75, 0.01) && near(a0.energy - a1.energy, 2, 0.01), { normal: a0.energy, nightowl: a1.energy });
}

// 现场之王：巡演上座 +25%（forecastTour，同一存档同一艺人仅差 liveking 特质）
{
  const d = newGame({ companyName: 'r56-现场之王', color: '#333333', logo: 0, startYear: 2000, difficulty: 'sandbox', seed: 5607 });
  const base = clone(d.scoutPool[0].artist);
  base.fame = 12; base.fans = 30_000; base.diehardFans = 3_000; base.buzz = 10; base.energy = 85; base.stress = 10;
  base.publicRep = 50; base.fandomRep = 50; base.conditions = [];
  base.stats = { ...base.stats, vocal: 45, writing: 40, stage: 45, charm: 45 };
  base.contract = { ...base.contract, type: 'full360', bookingShare: 0.25 };
  const plain = clone(base); plain.traits = [];
  const king = clone(base); king.traits = ['liveking'];
  const params = defaultTourParams(d, plain, 'club');
  const f0 = forecastTour(d, plain, params);
  const f1 = forecastTour(d, king, params);
  const ratio = f0.fillAvg > 0 ? f1.fillAvg / f0.fillAvg : 0;
  check('现场之王：俱乐部巡演预测上座率 +25%', f0.ok && f1.ok && f0.fillAvg > 0 && f0.fillAvg < 0.84 && near(ratio, 1.25, 1e-6), { ok0: f0.ok, ok1: f1.ok, err0: f0.error, err1: f1.error, fill0: f0.fillAvg, fill1: f1.fillAvg, ratio });
}

// 现场之王：电视打歌渠道（campaignEffects tv）与电视打歌舞台特别企划（tv_showcase）效果 +25%
{
  const mkCase = (seed: number, traits: string[]) => {
    const d = newGame({ companyName: 'r56-电视舞台', color: '#333333', logo: 0, startYear: 2000, difficulty: 'sandbox', seed });
    const a = clone(d.scoutPool[0].artist);
    a.id = 'a_r56_tv'; a.name = '电视舞台测试艺人'; a.traits = traits;
    a.energy = 85; a.stress = 10; a.happiness = 60; a.conditions = []; a.promoCycle = null; a.agentId = null;
    a.stats = { ...a.stats, vocal: 55, writing: 50, stage: 50, charm: 55 };
    a.contract = { ...a.contract, type: 'full360', endAbsWeek: 99999, bookingShare: 0.25 };
    const rel: any = { id: 'rel_r56_tv', artistId: a.id, kind: 'single', title: '电视舞台测试单曲', launched: true, releaseAbsWeek: d.date.absWeek, heat: 30, radioMomentum: 0.2, specialsUsed: {}, specialUseCount: {}, campaign: { auto: false, levels: { tv: 2 } } };
    d.artists.push(a); d.releases.push(rel); d.syncOffers = [];
    return { d, a, rel };
  };
  const c0 = mkCase(5609, []);
  const c1 = mkCase(5609, ['liveking']);
  const e0 = campaignEffects(c0.d, c0.rel, c0.a, false);
  const e1 = campaignEffects(c1.d, c1.rel, c1.a, false);
  const tvRatio = e0.salesMult > 0 ? e1.salesMult / e0.salesMult : 0;
  check('现场之王：电视打歌渠道销售效果 +25%（campaignEffects tv）', e0.activeChannels.includes('tv') && e0.salesMult > 0 && near(tvRatio, 1.25, 1e-6), { sales0: e0.salesMult, sales1: e1.salesMult, tvRatio });

  const r0 = applySpecial(c0.d, c0.rel.id, 'tv_showcase', { silent: true });
  const r1 = applySpecial(c1.d, c1.rel.id, 'tv_showcase', { silent: true });
  const heat0 = c0.d.releases[0].heat - 30, heat1 = c1.d.releases[0].heat - 30;
  const boost0 = c0.d.releases[0].salesBoost?.mult ?? 0, boost1 = c1.d.releases[0].salesBoost?.mult ?? 0;
  const specialRatio = heat0 > 0 ? heat1 / heat0 : 0;
  check('现场之王：电视打歌舞台特别企划热度 / 销量加成 +25%（tv_showcase）', r0.ok && r1.ok && heat0 > 0 && near(specialRatio, 1.25, 1e-6) && near(1 + (boost0 - 1) * 1.25, boost1, 1e-6), { ok0: r0.ok, ok1: r1.ok, heat0, heat1, boost0, boost1, specialRatio, msg0: r0.error, msg1: r1.error });
}

// 偶像魅力：同步许可报价更高（同 seed 同作品仅差 idol 特质）
{
  const mkSync = (traits: string[], rngSeed: number) => {
    const d = newGame({ companyName: 'r56-同步许可', color: '#333333', logo: 0, startYear: 2000, difficulty: 'sandbox', seed: 5610 });
    const a = clone(d.scoutPool[0].artist);
    a.id = 'a_r56_sync'; a.name = '同步许可测试艺人'; a.traits = traits; a.fame = 60;
    const rel: any = { id: 'rel_r56_sync', artistId: a.id, kind: 'single', genre: a.genre, title: '同步许可测试单曲', launched: true, releaseAbsWeek: d.date.absWeek, heat: 55, soldCatalog: false };
    d.artists.push(a); d.releases.push(rel); d.syncOffers = [];
    generateSyncOffers(d, makeRng(rngSeed));
    return d.syncOffers[0];
  };
  let s0 = mkSync([], 1), s1 = mkSync(['idol'], 1), syncSeed = 1;
  for (let sd = 1; sd <= 60 && !s0; sd++) { syncSeed = sd; s0 = mkSync([], sd); s1 = mkSync(['idol'], sd); }
  check('偶像魅力：同步许可报价更高（同 seed 有 idol 时报价更高）', !!s0 && !!s1 && s1.fee > s0.fee && s0.title === s1.title && s1.releaseId === s0.releaseId, { seed: syncSeed, base: s0?.fee, idol: s1?.fee, title0: s0?.title, title1: s1?.title });
}

/* ---------------- 4) 商务通告年代分池 ---------------- */
{
  const d = newGame({ companyName: 'r56-年代通告', color: '#333333', logo: 0, startYear: 1995, difficulty: 'sandbox', seed: 5608 });
  const artist = clone(d.scoutPool[0].artist);
  artist.fame = 60; artist.fans = 500_000; artist.diehardFans = 80_000; artist.publicRep = 65;
  const collect = (year: number, n: number): string => {
    d.date.year = year;
    const rng = makeRng(year * 997 + 17);
    const parts: string[] = [];
    for (let i = 0; i < n; i++) {
      const o = buildBookingOffer(d, rng, artist);
      parts.push(`${o.title} ${o.desc}`);
    }
    return parts.join('\n');
  };
  const hasAny = (text: string, words: string[]) => words.filter((w) => text.includes(w));
  const baseBrands = ['可口可乐式汽水', '全国运动鞋品牌', '国民快餐连锁', '时尚牛仔品牌', '豪华汽车', '碳酸饮料新口味', '运动腕表', '香水品牌', '大型零售商'];
  const futureFor1955 = ['能量棒', '耳机品牌', '能量饮料', '新款智能手机', '流媒体平台', '支付 App', '跨年晚会', '州立音乐节', '真人秀', '美食旅行综艺', '户外挑战真人秀', '单口喜剧大赛', '直播带货专场', '品牌联名设计'];
  const t1955 = collect(1955, 500);
  check('1955 年通告不出现 1960+ / 1980+ / 1992+ / 2007+ / 2010+ / 2018+ 品牌、节目、场地与跨界项目', hasAny(t1955, futureFor1955).length === 0, hasAny(t1955, futureFor1955));
  const baseShows = ['周末黄金档', '音乐竞技节目', '访谈节目'];
  const baseVenues = ['夏季嘉年华', '跨年演唱会', '慈善晚会', '品牌商演', '体育馆拼盘演唱会', '大学城巡演之夜'];
  check('1955 年通告仍可抽到基础节目 / 场地池（当年无代言类型，品牌不展示）', hasAny(t1955, baseShows).length > 0 && hasAny(t1955, baseVenues).length > 0, { shows: hasAny(t1955, baseShows), venues: hasAny(t1955, baseVenues).slice(0, 3) });

  const futureFor1985 = ['能量饮料', '新款智能手机', '流媒体平台', '支付 App', '真人秀', '美食旅行综艺', '户外挑战真人秀', '单口喜剧大赛', '直播带货专场'];
  const allowed1985 = ['能量棒', '耳机品牌', '品牌联名设计', '跨年晚会', '州立音乐节', '深夜脱口秀'];
  const t1985 = collect(1985, 600);
  check('1985 年通告不出现 1990+ / 1995+ / 2007+ / 2010+ / 2012+ / 2018+ 内容', hasAny(t1985, futureFor1985).length === 0, hasAny(t1985, futureFor1985));
  check('1985 年通告已可抽到 1954/1960/1980 解锁项（深夜脱口秀 / 跨年晚会 / 州立音乐节 / 能量棒 / 耳机品牌 / 品牌联名设计）', hasAny(t1985, allowed1985).length >= 4, hasAny(t1985, allowed1985));

  const futureFor2005 = ['新款智能手机', '流媒体平台', '支付 App', '单口喜剧大赛', '直播带货专场'];
  const allowed2005 = ['能量饮料', '真人秀', '美食旅行综艺', '户外挑战真人秀'];
  const t2005 = collect(2005, 700);
  check('2005 年通告不出现 2007+ / 2010+ / 2012+ / 2018+ 内容', hasAny(t2005, futureFor2005).length === 0, hasAny(t2005, futureFor2005));
  check('2005 年通告已可抽到 1992/1995/1998/2000 解锁项', hasAny(t2005, allowed2005).length >= 2, hasAny(t2005, allowed2005));

  const allGated = ['能量棒', '耳机品牌', '能量饮料', '新款智能手机', '流媒体平台', '支付 App', '深夜脱口秀', '跨年晚会', '真人秀', '美食旅行综艺', '户外挑战真人秀', '单口喜剧大赛', '直播带货专场', '州立音乐节', '品牌联名设计'];
  const t2020 = collect(2020, 2200);
  const missing2020 = allGated.filter((w) => !t2020.includes(w));
  check('2020 年通告全部年代解锁项均可抽到', missing2020.length === 0, missing2020);
}

console.log(fails === 0 ? '\nR56 CONTENT AUDIT PASS' : `\nR56 CONTENT AUDIT FAIL (${fails})`);
process.exit(fails ? 1 : 0);
