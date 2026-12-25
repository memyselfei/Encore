/* r84 回归：品牌代言与商务经纪写实——品牌时代/档位门槛、契合度、三种合约结构、签约金、周付、联名分成、品类独家、
 * 道德条款审查与解约追偿、提前买断、续约、自动接洽、独立派生 RNG 不扰动主 rngState、旧存档兼容 */
import { newGame, advanceWeek, emptyFinanceReport } from '../src/game/sim';
import type { Artist, FinanceReport, GameState, StaffMember } from '../src/game/types';
import { makeRng } from '../src/game/rng';
import {
  BRAND_DEFS, DEAL_TYPE_META, TIER_LABEL, acceptEndorsement, autoAcceptEndorsements, brandById, brandEligibility, brandFitScore,
  brandsForYear, collabWeeklyRoyalty, declineEndorsement, endorseRng, endorsementConflict, endorsementEligibleArtistCount,
  ensureEndorsementState, haggleChance, haggleEndorsement, makeEndorsementOffer, processEndorsements, refreshEndorsementOffers,
  terminateEndorsement,
} from '../src/game/endorsements';

let fails = 0, oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { if (cond) oks++; else fails++; console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`); };

function setup(year = 2020, seed = 8400) {
  return newGame({ companyName: 'r84代言', color: '#2f6f68', logo: 0, startYear: year, difficulty: 'sandbox', seed });
}

function addArtist(d: GameState, over: Partial<Artist> = {}): Artist {
  const base = d.scoutPool[0]?.artist ?? ({ id: 'x', name: 'x' } as Artist);
  const a = JSON.parse(JSON.stringify(base)) as Artist;
  a.id = over.id ?? 'a_brand';
  a.name = over.name ?? '品牌测试歌手';
  a.genre = over.genre ?? 'pop';
  a.fame = over.fame ?? 74;
  a.fans = over.fans ?? 8_000_000;
  a.diehardFans = over.diehardFans ?? 1_500_000;
  a.publicRep = over.publicRep ?? 66;
  a.fandomRep = over.fandomRep ?? 68;
  a.buzz = over.buzz ?? 50;
  a.energy = over.energy ?? 85;
  a.stress = over.stress ?? 12;
  a.happiness = over.happiness ?? 65;
  a.rehab = over.rehab ?? null;
  a.mediaPenaltyWeeks = over.mediaPenaltyWeeks ?? 0;
  a.radioBanWeeks = over.radioBanWeeks ?? 0;
  a.radioBanReason = over.radioBanReason;
  a.traits = over.traits ?? [];
  a.prefs = Object.assign({}, a.prefs || {}, { mediaShy: 40, artistic: 50 }, over.prefs || {});
  a.contract = Object.assign({}, a.contract, { type: 'full360', bookingShare: 0.4, endAbsWeek: d.date.absWeek + 52 * 3 }, over.contract || {});
  a.booking = null;
  a.tourId = null;
  a.energy = over.energy ?? 85;
  d.artists.push(a);
  return a;
}

function mkReport(d: GameState): FinanceReport {
  return emptyFinanceReport(d.date.year, d.date.week, d.date.absWeek, d.label.cash);
}

function offerOn(d: GameState, a: Artist, brandId: string, dealType: 'campaign' | 'ambassador' | 'collab', seed = 1, renewal = false) {
  const st = ensureEndorsementState(d);
  const brand = brandById(brandId)!;
  const offer = makeEndorsementOffer(d, a, brand, dealType, makeRng(seed), renewal ? { renewal: true } : undefined);
  st.offers.push(offer);
  return offer;
}

function addBookingStaff(d: GameState, skill = 4) {
  const st = { id: 'st_bk_r84', role: 'booking', name: '商务经纪测试', skill, enabled: true, salary: 0, fee: 0, happiness: 80, trait: '', look: {}, capacity: 0 } as unknown as StaffMember;
  d.staff.push(st);
  d.automation.masterAutopilot = true;
  d.automation.bookingEnabled = true;
  d.automation.bookingMinWeeklyFee = 0;
}

/* 1) 品牌名录 / 时代门槛 / 老存档兼容 */
{
  const b1960 = brandsForYear(1960).map((b) => b.id);
  const b2020 = brandsForYear(2020).map((b) => b.id);
  check('品牌名录时代门槛：1960 年没有智能手机 / 社交平台 / 电动车 / D2C 美妆；2020 年全部 20 个品牌可接洽且档位 / 品类齐全',
    BRAND_DEFS.length === 20 && !b1960.includes('nova') && !b1960.includes('loop') && !b1960.includes('volta') && !b1960.includes('glow')
    && b1960.includes('fizz') && b1960.includes('eclat') && b2020.length === 20 && TIER_LABEL[3].includes('奢侈') && DEAL_TYPE_META.collab.short.includes('分成'));
  const d = setup(2020, 8401);
  delete d.endorsements;
  const st = ensureEndorsementState(d);
  const rep = mkReport(d);
  processEndorsements(d, rep);
  check('旧存档无 endorsements 字段：懒初始化安全、空状态周结算 0 收入且可 JSON 序列化', st.offers.length === 0 && st.active.length === 0 && rep.bookingRevenue === 0 && rep.revenueTotal === 0 && JSON.stringify(st).length > 20);
}

/* 2) 资格门槛 / 契合度 / 三种合约结构 */
{
  const d = setup(2020, 8402);
  const star = addArtist(d, { id: 'a_star', name: '顶流歌手', genre: 'pop' });
  const rec = addArtist(d, { id: 'a_rec', name: '唱片约歌手', contract: { bookingShare: 0.4, type: 'recording' } as any });
  const lowRep = addArtist(d, { id: 'a_low', name: '口碑崩塌歌手', publicRep: 40 });
  const scandal = addArtist(d, { id: 'a_scn', name: '丑闻风波歌手', mediaPenaltyWeeks: 3 });
  const lux = brandById('eclat')!;
  // r89：取消代言限制——唱片约 / 低口碑 / 媒体冷遇 / 新人均可签任何品牌（含顶奢）
  check('代言资格取消限制（r89）：唱片约 / 低口碑 / 媒体冷遇艺人均可签顶奢品牌；品牌尚未成立仍会拒绝',
    brandEligibility(d, star, lux).ok && brandEligibility(d, rec, lux).ok && brandEligibility(d, lowRep, lux).ok && brandEligibility(d, scandal, lux).ok
    && !brandEligibility({ ...d, date: { ...d.date, year: 1960 } } as GameState, star, brandById('volta')!).ok
    && (brandEligibility({ ...d, date: { ...d.date, year: 1960 } } as GameState, star, brandById('volta')!).reason ?? '').includes('2018'));
  const popFit = brandFitScore(star, brandById('fizz')!);
  const rocker = addArtist(d, { id: 'a_rock', name: '摇滚歌手', genre: 'metal' });
  const metalFit = brandFitScore(rocker, brandById('fizz')!);
  check('品牌契合度：流派对口 / 口碑与知名度高于门槛者契合分更高', popFit > metalFit && popFit >= 60 && metalFit >= 5 && popFit <= 98, { popFit, metalFit });

  const rng = makeRng(8420);
  const amb = makeEndorsementOffer(d, star, brandById('eclat')!, 'ambassador', rng);
  const camp = makeEndorsementOffer(d, star, brandById('fizz')!, 'campaign', makeRng(8421));
  const col = makeEndorsementOffer(d, star, brandById('stride')!, 'collab', makeRng(8422));
  check('三种合约结构：品牌大使 52 周 / 25% 签约金 + 52 周周付 / 品类独家；广告战役 4–8 周 / 60% 签约金 / 非独家；联名 26–39 周 / 15% 签约金 + 3%–7% 销售分成',
    amb.termWeeks === 52 && amb.signingBonus === Math.round(amb.guaranteedFee * 0.25 / 100) * 100 && amb.weeklyFee > 0 && amb.exclusivityCategory === 'fashion' && amb.royaltyRate === 0
    && camp.termWeeks >= 4 && camp.termWeeks <= 8 && camp.signingBonus === Math.round(camp.guaranteedFee * 0.6 / 100) * 100 && camp.exclusivityCategory === null && camp.weeklyFee > 0
    && col.termWeeks >= 26 && col.termWeeks <= 39 && col.signingBonus === Math.round(col.guaranteedFee * 0.15 / 100) * 100 && col.royaltyRate >= 0.03 && col.royaltyRate <= 0.07 && col.exclusivityCategory === 'sneaker'
    && amb.guaranteedFee > 0 && camp.guaranteedFee > 0 && col.guaranteedFee > 0 && Number.isFinite(amb.weeklyFee),
    { amb: [amb.termWeeks, amb.guaranteedFee, amb.signingBonus, amb.weeklyFee], camp: [camp.termWeeks, camp.guaranteedFee, camp.signingBonus], col: [col.termWeeks, col.guaranteedFee, col.royaltyRate] });
}

/* 3) 邀约刷新（独立 RNG、确定性、不扰动主 rngState） */
{
  const d = setup(2020, 8403);
  const a = addArtist(d, { id: 'a_refresh', name: '邀约测试歌手' });
  const rng0 = d.rngState;
  refreshEndorsementOffers(d, true);
  const st = d.endorsements!;
  const offersJson = JSON.stringify(st.offers);
  check('刷新品牌邀约：有合格艺人时生成 1–6 份邀约，含品牌 / 艺人 / 类型 / 合约条款，且不消耗主 rngState',
    st.offers.length >= 1 && st.offers.length <= 6 && st.offers.every((o) => o.artistId === a.id && o.guaranteedFee > 0 && o.expiresAbsWeek > d.date.absWeek) && d.rngState === rng0,
    { n: st.offers.length, rngUnchanged: d.rngState === rng0, first: st.offers[0]?.title });
  // 冷却期内不强制刷新不增加
  const n0 = st.offers.length;
  refreshEndorsementOffers(d);
  check('刷新冷却：3 周内不重复生成新邀约', st.offers.length === n0);
  // 确定性：同一初始种子走相同刷新 → 邀约内容一致
  const d2 = setup(2020, 8403);
  addArtist(d2, { id: 'a_refresh', name: '邀约测试歌手' });
  refreshEndorsementOffers(d2, true);
  check('品牌邀约刷新使用独立派生 RNG，结果完全确定（同种子同邀约）', JSON.stringify(d2.endorsements!.offers) === offersJson);
  // 无合格艺人时不生成
  const d3 = setup(2020, 8405);
  const rec = addArtist(d3, { id: 'a_rec_only', name: '只有唱片约', contract: { bookingShare: 0.3, type: 'recording' } as any });
  refreshEndorsementOffers(d3, true);
  // r89：取消合约类型限制——只有唱片约艺人（含新人）也能收到邀约
  check('取消合约类型限制（r89）：只有唱片约艺人也能收到品牌邀约，可签艺人计数为 1',
    d3.endorsements!.offers.length >= 1 && d3.endorsements!.offers.every((o) => o.artistId === rec.id) && endorsementEligibleArtistCount(d3) === 1 && rec.contract.type === 'recording');
}

/* 4) 签约金入账 + 独家冲突 */
{
  const d = setup(2020, 8404);
  const a = addArtist(d, { id: 'a_sign', name: '签约测试歌手' });
  const st = ensureEndorsementState(d);
  const offer = offerOn(d, a, 'eclat', 'ambassador', 8406);
  const cash0 = d.label.cash;
  const rev0 = d.label.totalRevenue;
  const earned0 = a.contract.totalEarned ?? 0;
  const res = acceptEndorsement(d, offer.id);
  const expectedSigning = Math.round(offer.signingBonus * 0.4);
  check('接受品牌大使：25% 签约金按商务分成（40%）当场入账现金与累计收入；进入活跃合约并清空邀约',
    res.ok && st.active.length === 1 && st.offers.length === 0 && d.label.cash === cash0 + expectedSigning && d.label.totalRevenue === rev0 + expectedSigning
    && (a.contract.totalEarned ?? 0) === earned0 + expectedSigning && st.active[0].totalPaid === expectedSigning && st.totalEarned === expectedSigning && st.active[0].exclusivityCategory === 'fashion',
    { expectedSigning, deltaCash: d.label.cash - cash0, active: st.active[0]?.title });
  // r89：取消代言限制——不限独家份数 / 不做品类冲突拦截 / 不限活跃合约份数
  const offerCamp = offerOn(d, a, 'lumiere', 'campaign', 8407);
  const offerLux = offerOn(d, a, 'aurum', 'collab', 8408);
  const conflict1 = endorsementConflict(d, a.id, 'fashion', true);
  const resLux = acceptEndorsement(d, offerLux.id);
  const resCamp = acceptEndorsement(d, offerCamp.id);
  check('取消代言限制（r89）：同艺人可同时持有多份独家 / 同品类冲突 / 非独家合约（不再限 2 份）',
    conflict1 === null && resLux.ok && resCamp.ok && st.active.length === 3 && st.active.filter((x) => x.exclusivityCategory != null).length >= 2,
    { conflict1, errLux: resLux.error, campOk: resCamp.ok, active: st.active.length });
  const offer3 = offerOn(d, a, 'fizz', 'campaign', 8409);
  const res3 = acceptEndorsement(d, offer3.id);
  check('取消活跃合约上限（r89）：第 4 份代言也能签下', res3.ok && st.active.length === 4, { err: res3.error, active: st.active.length });
  // 谢绝（r89：offer3 已成功签下，另建一份邀约验证谢绝）
  const offerDec = offerOn(d, a, 'crunch', 'campaign', 8411);
  const declined = declineEndorsement(d, offerDec.id);
  check('谢绝邀约：从列表移除并返回 ok', declined.ok && !st.offers.some((x) => x.id === offerDec.id));
}

/* 5) 周结算：周付 + 状态变化 + 报表口径 */
{
  const d = setup(2020, 8405);
  const a = addArtist(d, { id: 'a_week', name: '周结算歌手', energy: 90, stress: 10 });
  const offer = offerOn(d, a, 'aerorun', 'ambassador', 8410); // 运动品牌 2020 可接
  acceptEndorsement(d, offer.id);
  const deal = d.endorsements!.active[0];
  const rep = mkReport(d);
  const before = { energy: a.energy, stress: a.stress, fame: a.fame, buzz: a.buzz, publicRep: a.publicRep, fans: a.fans, weeks: deal.weeksLeft, earned0: a.contract.totalEarned ?? 0 };
  const weeklyShare = Math.round(deal.weeklyFee * 0.4);
  processEndorsements(d, rep);
  check('每周代言结算：周付按商务分成计入 report.bookingRevenue / bookingFeeRevenue / management 事业部，周数递减，艺人状态按条款变化且无 NaN',
    rep.bookingRevenue === weeklyShare && rep.bookingFeeRevenue === weeklyShare && rep.revenueTotal === weeklyShare && rep.divisions.management.revenue === weeklyShare
    && deal.weeksLeft === before.weeks - 1 && deal.totalPaid === Math.round(deal.signingBonus * 0.4) + weeklyShare && (a.contract.totalEarned ?? 0) === before.earned0 + weeklyShare
    && a.energy < before.energy && a.stress > before.stress && a.fame >= before.fame && a.buzz > before.buzz && a.publicRep > before.publicRep && a.fans >= before.fans
    && !/NaN/.test(JSON.stringify(rep)),
    { weeklyShare, weeksLeft: deal.weeksLeft, totalPaid: deal.totalPaid, energy: [before.energy, a.energy], stress: [before.stress, a.stress] });
}

/* 6) 谈判加价：每份邀约限一次；成功提价 / 失败维持原价 */
{
  let successCase: any = null, failCase: any = null;
  for (let seed = 8420; seed < 8460 && (!successCase || !failCase); seed++) {
    const d = setup(2020, seed);
    const a = addArtist(d, { id: 'a_haggle', name: '谈判测试歌手' });
    const offer = offerOn(d, a, 'aerorun', 'ambassador', seed + 100);
    const before = offer.guaranteedFee;
    const chance = haggleChance(d, offer, a);
    const res = haggleEndorsement(d, offer.id);
    const second = haggleEndorsement(d, offer.id);
    const rec = { seed, before, after: offer.guaranteedFee, ok: res.ok, msg: res.message, chance, used: offer.haggleUsed, secondOk: second.ok, secondMsg: second.error };
    if (res.ok && offer.guaranteedFee > before) successCase = successCase ?? rec;
    if (res.ok && offer.guaranteedFee === before) failCase = failCase ?? rec;
    if (second.ok) { successCase = null; break; }
  }
  check('谈判加价：每份邀约只能谈一次（第二次被拒）；成功时保底提高 8%–19% 且签约金 / 周付同步重算，失败维持原价；成功率在 15%–82% 区间',
    !!successCase && !!failCase && !successCase.secondOk && successCase.after > successCase.before && successCase.after <= Math.round(successCase.before * 1.19 / 100) * 100 + 1
    && successCase.chance >= 0.15 && successCase.chance <= 0.82 && (successCase.secondMsg ?? '').includes('谈过价') && failCase.after === failCase.before,
    { successCase, failCase });
}

/* 7) 道德条款：连续 2 周触发解约 + 追偿签约金 25%；风波解除则恢复付款 */
{
  const d = setup(2020, 8406);
  const a = addArtist(d, { id: 'a_moral', name: '道德条款歌手' });
  const offer = offerOn(d, a, 'nova', 'ambassador', 8430);
  acceptEndorsement(d, offer.id);
  const deal = d.endorsements!.active[0];
  const signPaid = Math.round(offer.signingBonus * 0.4);
  a.mediaPenaltyWeeks = 2;
  const rep1 = mkReport(d);
  processEndorsements(d, rep1);
  const suspended = deal.suspended === 1 && d.endorsements!.active.length === 1 && rep1.bookingRevenue === 0 && deal.weeksLeft === 52;
  const rep2 = mkReport(d);
  const cash0 = d.label.cash;
  processEndorsements(d, rep2);
  const claw = Math.round(offer.signingBonus * 0.4 * 0.25);
  const h = d.endorsements!.history[0];
  check('道德条款解约：丑闻触发第 1 周暂停付款审查；第 2 周品牌方解约、写入 history（endReason=morality）、追偿签约金 25% 计入其他费用、公司不再收到后续周付',
    suspended && d.endorsements!.active.length === 0 && rep2.bookingRevenue === 0 && rep2.otherCosts === claw && rep2.costTotal === claw && rep2.divisions.management.costs === claw
    && !!h && h.endReason === 'morality' && h.totalPaid === signPaid && deal.totalPaid === signPaid && d.endorsements!.totalEarned === signPaid
    && d.news.some((n) => n.title.includes('依道德条款终止')),
    { suspended, claw, h: h && { reason: h.endReason, totalPaid: h.totalPaid }, rep2: { otherCosts: rep2.otherCosts, bookingRevenue: rep2.bookingRevenue } });

  // 风波 1 周后平息：审查清零并恢复付款
  const d2 = setup(2020, 8407);
  const a2 = addArtist(d2, { id: 'a_moral2', name: '风波平息歌手' });
  const offer2 = offerOn(d2, a2, 'nova', 'ambassador', 8431);
  acceptEndorsement(d2, offer2.id);
  a2.mediaPenaltyWeeks = 1;
  processEndorsements(d2, mkReport(d2));
  a2.mediaPenaltyWeeks = 0;
  const rep3 = mkReport(d2);
  processEndorsements(d2, rep3);
  check('道德条款审查可恢复：风波解除后审查计数清零并按周恢复正常付款', d2.endorsements!.active.length === 1 && d2.endorsements!.active[0].suspended === 0 && rep3.bookingRevenue > 0);
}

/* 8) 联名销售分成 */
{
  const d = setup(2020, 8408);
  const a = addArtist(d, { id: 'a_collab', name: '联名歌手', fans: 12_000_000, diehardFans: 2_500_000, buzz: 65 });
  const offer = offerOn(d, a, 'stride', 'collab', 8440);
  acceptEndorsement(d, offer.id);
  const deal = d.endorsements!.active[0];
  const rep = mkReport(d);
  const expectedRoyaltyShare = Math.round(collabWeeklyRoyalty(d, a, offer) * 0.4);
  processEndorsements(d, rep);
  const repSmallState = setup(2020, 8409);
  const small = addArtist(repSmallState, { id: 'a_small', name: '小粉丝歌手', fans: 300_000, diehardFans: 40_000, buzz: 20 });
  const rSmall = collabWeeklyRoyalty(repSmallState, small, offer);
  check('联名合作周结算：保底周付 + 联名销售分成（3%–7%）按商务分成入账 report / 累计 royaltyEarned；粉丝基本盘越大分成越高',
    deal.royaltyEarned === expectedRoyaltyShare && expectedRoyaltyShare > 0 && deal.royaltyRate === offer.royaltyRate && offer.royaltyRate > 0
    && rep.bookingFeeRevenue === Math.round(deal.weeklyFee * 0.4) + expectedRoyaltyShare && expectedRoyaltyShare > Math.round(rSmall * 0.4 * 0.5)
    && Number.isFinite(rep.bookingRevenue),
    { royaltyShare: expectedRoyaltyShare, smallRoyalty: rSmall, totalWeek: rep.bookingFeeRevenue });
}

/* 9) 提前买断：违约金入账 + 释放品类独家 */
{
  const d = setup(2020, 8410);
  const a = addArtist(d, { id: 'a_buyout', name: '买断测试歌手' });
  const offer = offerOn(d, a, 'stride', 'ambassador', 8450);
  acceptEndorsement(d, offer.id);
  const deal = d.endorsements!.active[0];
  const cost = Math.round(deal.weeklyFee * 0.4 * deal.weeksLeft * 0.2);
  const cash0 = d.label.cash, costs0 = d.label.totalCosts;
  const res = terminateEndorsement(d, deal.id);
  check('主动提前终止：立即扣现金与累计成本（剩余保底分成 × 20% 违约金），写入历史 buyout，释放品类独家',
    res.ok && d.label.cash === cash0 - cost && d.label.totalCosts === costs0 + cost && d.endorsements!.active.length === 0 && d.endorsements!.history[0].endReason === 'buyout'
    && endorsementConflict(d, a.id, 'sneaker', true) === null && cost > 0,
    { cost, cashDelta: d.label.cash - cash0 });
}

/* 10) 离队 / 休养中止与到期续约 */
{
  const d = setup(2020, 8411);
  const a = addArtist(d, { id: 'a_leave', name: '离队中断歌手' });
  const offer = offerOn(d, a, 'lumiere', 'ambassador', 8460);
  acceptEndorsement(d, offer.id);
  d.artists = d.artists.filter((x) => x.id !== a.id);
  d.alumni.push(a);
  const rep = mkReport(d);
  processEndorsements(d, rep);
  const h = d.endorsements!.history[0];
  check('艺人离队 / 被解约：代言合约自动终止、不再付款，历史记录 endReason=artist_left', d.endorsements!.active.length === 0 && rep.bookingRevenue === 0 && h.endReason === 'artist_left' && h.artistName === a.name);

  const d2 = setup(2020, 8412);
  const a2 = addArtist(d2, { id: 'a_rehab', name: '休养中止歌手' });
  const offer2 = offerOn(d2, a2, 'lumiere', 'ambassador', 8461);
  acceptEndorsement(d2, offer2.id);
  a2.rehab = { treatmentId: 'rehab', startedAbsWeek: d2.date.absWeek, weeksLeft: 4 } as any;
  const rep2 = mkReport(d2);
  processEndorsements(d2, rep2);
  const h2 = d2.endorsements!.history[0];
  check('艺人休养 / 治疗：品牌方按合约中止代言、停止付款，历史记录 endReason=artist_rehab', d2.endorsements!.active.length === 0 && rep2.bookingRevenue === 0 && h2.endReason === 'artist_rehab');

  // 到期与续约：在多组种子里至少出现一次续约邀约
  let completedOk = 0, renewalCase: any = null;
  for (let seed = 8470; seed < 8495 && !renewalCase; seed++) {
    const dd = setup(2020, seed);
    const aa = addArtist(dd, { id: 'a_done', name: '到期歌手', fame: 80, publicRep: 72, fandomRep: 72 });
    const oo = offerOn(dd, aa, 'veloce', 'ambassador', seed + 30);
    acceptEndorsement(dd, oo.id);
    const dl = dd.endorsements!.active[0];
    dl.weeksLeft = 1;
    const rp = mkReport(dd);
    processEndorsements(dd, rp);
    const hist = dd.endorsements!.history[0];
    if (dd.endorsements!.active.length === 0 && hist?.endReason === 'completed' && rp.bookingRevenue > 0) completedOk++;
    const ren = dd.endorsements!.offers.find((o) => o.renewal && o.artistId === aa.id);
    if (ren && hist?.endReason === 'completed') renewalCase = { seed, before: oo.guaranteedFee, renewalFee: ren.guaranteedFee, title: ren.title, term: ren.termWeeks };
  }
  check('代言到期：正常完成写入历史 completed、最后一期周付照常入账；合作愉快且仍满足门槛时品牌方发出加价续约邀约（约 +12%）',
    completedOk > 0 && !!renewalCase && renewalCase.renewalFee > renewalCase.before && renewalCase.title.includes('续约'),
    { completedOk, renewalCase });
}

/* 11) 自动接洽（商务经纪）+ 抗拒曝光 / 创作偏好 */
{
  const d = setup(2020, 8413);
  const a = addArtist(d, { id: 'a_auto', name: '自动接单歌手', prefs: { mediaShy: 40, artistic: 50 } });
  addBookingStaff(d, 4);
  const offer = offerOn(d, a, 'aerorun', 'ambassador', 8480);
  const repAuto = mkReport(d);
  const cashBeforeAuto = d.label.cash;
  autoAcceptEndorsements(d, repAuto);
  const autoSigning = Math.round(offer.signingBonus * 0.4);
  check('商务经纪自动接洽：开启自动接单且报价达标、状态安全时自动签下代言邀约并清空邀约（签约金进当周 report、不直接改现金，autoAcceptedThisWeek +1）',
    d.endorsements!.active.length === 1 && d.endorsements!.offers.length === 0 && d.bookings.autoAcceptedThisWeek === 1
    && repAuto.bookingRevenue === autoSigning && repAuto.bookingFeeRevenue === autoSigning && repAuto.revenueTotal === autoSigning && d.label.cash === cashBeforeAuto,
    { active: d.endorsements!.active.length, autoSigning, repRevenue: repAuto.bookingRevenue, cashDelta: d.label.cash - cashBeforeAuto });

  const d2 = setup(2020, 8414);
  const shy = addArtist(d2, { id: 'a_shy', name: '抗拒曝光歌手', prefs: { mediaShy: 80, artistic: 50 } });
  addBookingStaff(d2, 4);
  offerOn(d2, shy, 'aerorun', 'ambassador', 8481);
  autoAcceptEndorsements(d2);
  check('抗拒曝光艺人：自动接单不会替其签下品牌大使 / 广告战役（保留手动决定）', d2.endorsements!.active.length === 0 && d2.endorsements!.offers.length === 1);
}

/* 12) advanceWeek 集成：旧存档安全、邀约生成、无 NaN */
{
  const d = setup(2020, 8415);
  const a = addArtist(d, { id: 'a_adv', name: '整合测试歌手' });
  delete d.endorsements;
  advanceWeek(d);
  check('advanceWeek 集成：无 endorsements 的旧存档自动初始化并刷新邀约，周报与状态无 NaN',
    !!d.endorsements && Array.isArray(d.endorsements.offers) && d.endorsements.offers.length >= 1 && d.endorsements.offers.every((o) => o.artistId === a.id)
    && !/NaN/.test(JSON.stringify({ booking: d.finance.lastWeek?.bookingRevenue, active: d.endorsements.active.length })),
    { offers: d.endorsements?.offers?.length, active: d.endorsements?.active?.length });
}

console.log(`\n==== r84 结果：${oks} PASS / ${fails} FAIL ====`);
if (fails > 0) process.exit(1);
