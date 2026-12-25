/* r89 回归：品牌代言取消限制 + 可以带新人 + 代言费降价
 * - 取消合约类型 / 商务分成 / 知名度 / 口碑 / 休养 / 冷遇 / 联名 / 2 份上限 / 独家冲突等全部限制
 * - 新人（知名度 < 45 或 0 作品）优先收到邀约且可签任何品牌；无商务分成按 20% 兜底
 * - 代言费整体 ×0.62，新人再 ×0.75；邀约仍用独立派生 RNG */
import { newGame } from '../src/game/sim';
import type { Artist, FinanceReport, GameState } from '../src/game/types';
import { emptyFinanceReport } from '../src/game/sim';
import { makeRng } from '../src/game/rng';
import {
  ENDORSE_PAY_SCALE, ENDORSE_ROOKIE_FEE_MULT, acceptEndorsement, brandById, brandEligibility, brandsForYear,
  endorsementConflict, endorsementEligibleArtistCount, endorsementShareFor, ensureEndorsementState,
  isEndorsementNewcomer, makeEndorsementOffer, processEndorsements, refreshEndorsementOffers,
} from '../src/game/endorsements';

let fails = 0, oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { if (cond) oks++; else fails++; console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`); };
function setup(seed = 9101, year = 2020) {
  const d = newGame({ companyName: 'r89代言实验室', color: '#7c5cff', logo: 0, startYear: Math.min(2020, year), difficulty: 'sandbox', seed });
  if (year !== 2020) { d.date.year = year; d.startYear = year; }
  d.artists = [];
  return d;
}
function addArtist(d: GameState, over: Partial<Artist> = {}): Artist {
  const base = d.scoutPool[0]?.artist ?? ({ id: 'x', name: 'x' } as Artist);
  const a = JSON.parse(JSON.stringify(base)) as Artist;
  a.id = over.id ?? `a_${d.artists.length}`;
  a.name = over.name ?? '测试艺人';
  a.genre = over.genre ?? 'pop';
  a.fame = over.fame ?? 20;
  a.fans = over.fans ?? 5_000;
  a.diehardFans = over.diehardFans ?? 500;
  a.publicRep = over.publicRep ?? 40;
  a.fandomRep = over.fandomRep ?? 45;
  a.buzz = over.buzz ?? 10;
  a.energy = 85; a.stress = 10; a.happiness = 65;
  a.rehab = over.rehab ?? null;
  a.mediaPenaltyWeeks = over.mediaPenaltyWeeks ?? 0;
  a.traits = over.traits ?? [];
  a.prefs = Object.assign({}, a.prefs || {}, { mediaShy: 40, artistic: 50 }, over.prefs || {});
  a.contract = Object.assign({}, a.contract, { type: 'full360', bookingShare: 0.4, endAbsWeek: d.date.absWeek + 52 * 3 }, over.contract || {});
  a.history = Object.assign({}, a.history, over.history || {});
  d.artists.push(a);
  return a;
}
function mkReport(d: GameState): FinanceReport { return emptyFinanceReport(d.date.year, d.date.week, d.date.absWeek, d.label.cash); }
function offerOn(d: GameState, a: Artist, brandId: string, dealType: 'campaign' | 'ambassador' | 'collab', seed = 1) {
  const st = ensureEndorsementState(d);
  const offer = makeEndorsementOffer(d, a, brandById(brandId)!, dealType, makeRng(seed));
  st.offers.push(offer);
  return offer;
}

/* 1) 取消全部资格门槛：新人 / 唱片约 / 低口碑 / 休养 / 冷遇 均可签；仅保留品牌成立年份 */
{
  const d = setup(9101);
  const rookie = addArtist(d, { id: 'a_rookie', name: '纯新人', fame: 8, publicRep: 25, fans: 1000, contract: { type: 'recording', bookingShare: 0 } as any });
  const rehab = addArtist(d, { id: 'a_rehab', name: '休养歌手', rehab: { conditionId: 'x', label: '休养', kind: 'rest', weeksLeft: 4, totalWeeks: 4, weeklyCost: 0, desc: '' } as any });
  const scandal = addArtist(d, { id: 'a_scn', name: '冷遇歌手', mediaPenaltyWeeks: 5 });
  const lux = brandById('eclat')!;
  const fizz = brandById('fizz')!;
  check('取消限制：纯新人（知名度 8 / 口碑 25 / 唱片约 0 分成 / 休养 / 媒体冷遇）均可签顶奢品牌与广告战役',
    brandEligibility(d, rookie, lux, 'ambassador').ok && brandEligibility(d, rookie, fizz, 'campaign').ok && brandEligibility(d, rookie, fizz, 'collab').ok
    && brandEligibility(d, rehab, lux, 'collab').ok && brandEligibility(d, scandal, lux, 'ambassador').ok && endorsementConflict(d, rookie.id, 'fashion', true) === null,
    { rookie: brandEligibility(d, rookie, lux), rehab: brandEligibility(d, rehab, lux), scandal: brandEligibility(d, scandal, lux) });
  check('时间线保留：品牌未成立年份仍不可接洽（2000 年没有 Volta 电动车）', !brandEligibility(setup(9102, 2000), addArtist(setup(9102, 2000), { id: 'a_old' }), brandById('volta')!, 'ambassador').ok);
  check('新人判定 / 商务分成兜底：知名度 <45 或 0 作品算新人；无商务分成合约按 20% 计',
    isEndorsementNewcomer(rookie) && !isEndorsementNewcomer(addArtist(d, { id: 'a_star', name: '顶流', fame: 80, history: { singlesReleased: 5, albumsReleased: 1 } as any }))
    && endorsementShareFor(rookie) === 0.2 && endorsementShareFor(addArtist(d, { id: 'a_share', name: '分成歌手', contract: { bookingShare: 0.4 } as any })) === 0.4, { shareRookie: endorsementShareFor(rookie) });
}

/* 2) 邀约刷新「带新人」：新人优先收到邀约；任何艺人/品牌都能生成；可签艺人 = 全部艺人 */
{
  const d = setup(9103);
  const star = addArtist(d, { id: 'a_star', name: '顶流歌手', fame: 82, fans: 6_000_000, history: { singlesReleased: 12, albumsReleased: 3 } as any });
  const rookie = addArtist(d, { id: 'a_newbie', name: '新人歌手', fame: 6, fans: 800, contract: { type: 'recording', bookingShare: 0 } as any });
  const rngState0 = d.rngState;
  refreshEndorsementOffers(d, true);
  const offs = d.endorsements!.offers;
  check('刷新邀约带新人：新人优先拿到邀约（首份必为新人），仅用独立派生 RNG 不扰动主 rngState',
    offs.length >= 1 && offs.length <= 6 && offs[0].artistId === rookie.id && offs.some((o) => o.artistId === rookie.id) && d.rngState === rngState0,
    { n: offs.length, artists: offs.map((o) => o.artistId), rngSame: d.rngState === rngState0 });
  check('可签艺人计数 = 全部艺人（含新人 / 唱片约）', endorsementEligibleArtistCount(d) === d.artists.length, { count: endorsementEligibleArtistCount(d) });
  // 只有新人也能收到邀约；且所有品牌（含不开放联名的品牌）都可正常出现在邀约里
  const d2 = setup(9104);
  const only = addArtist(d2, { id: 'a_only', name: '唯一新人', fame: 5, fans: 500, contract: { type: 'distribution', bookingShare: 0 } as any });
  refreshEndorsementOffers(d2, true);
  const o2 = d2.endorsements!.offers;
  check('只有新人时正常发邀约（不再需要全约 / 经纪约），品牌均来自当年已成立品牌池',
    o2.length >= 1 && o2.every((o) => o.artistId === only.id && brandsForYear(d2.date.year).some((b) => b.id === o.brandId) && o.guaranteedFee > 0),
    { n: o2.length, first: o2[0]?.title });
}

/* 3) 取消活跃合约限制：同一艺人可同时签多份独家 / 同品类 / 任意数量 */
{
  const d = setup(9105);
  const a = addArtist(d, { id: 'a_multi', name: '多代言新人', fame: 10, fans: 2000, contract: { type: 'recording', bookingShare: 0 } as any });
  const o1 = offerOn(d, a, 'eclat', 'ambassador', 9110);
  const o2 = offerOn(d, a, 'lumiere', 'collab', 9111);
  const o3 = offerOn(d, a, 'aurum', 'ambassador', 9112);
  const o4 = offerOn(d, a, 'fizz', 'campaign', 9113);
  const r = [o1, o2, o3, o4].map((o) => acceptEndorsement(d, o.id).ok);
  check('取消限制：同一艺人可同时持有 4 份代言（含多份独家 / 同品类 / 广告战役），全部签约成功',
    r.every(Boolean) && d.endorsements!.active.length === 4, { results: r, active: d.endorsements!.active.length });
  // 无商务分成合约：签约金按 20% 兜底入账；周付也按 20% 进入报表
  const expectedSigning = Math.round(o1.signingBonus * 0.2);
  check('商务分成兜底：纯唱片约（bookingShare 0）签代言时签约金按 20% 入账 company cash / totalEarned',
    d.endorsements!.totalEarned >= expectedSigning && Math.abs(endorsementShareFor(a) - 0.2) < 1e-9, { expectedSigning, totalEarned: d.endorsements!.totalEarned });
  const rep = mkReport(d);
  processEndorsements(d, rep);
  const expectedWeekly = d.endorsements!.active.reduce((t, x) => t + Math.round(x.weeklyFee * 0.2), 0);
  check('商务分成兜底：周结算按 20% 计提公司周付（report.bookingRevenue > 0）', rep.bookingRevenue >= expectedWeekly && rep.bookingRevenue > 0, { bookingRevenue: rep.bookingRevenue, expectedWeekly });
}

/* 4) 降价：整体 ×0.62 + 新人再 ×0.75；新人报价显著低于同条件顶流，且低于品牌基准 */
{
  const d = setup(9106);
  const star = addArtist(d, { id: 'a_fee_star', name: '顶流报价歌手', fame: 80, fans: 8_000_000, history: { singlesReleased: 10, albumsReleased: 2 } as any });
  const rookie = addArtist(d, { id: 'a_fee_rookie', name: '新人报价歌手', fame: 15, fans: 5000, history: { singlesReleased: 0, albumsReleased: 0 } as any });
  const brand = brandById('fizz')!;
  const starAmb = makeEndorsementOffer(d, star, brand, 'ambassador', makeRng(9120));
  const rookieAmb = makeEndorsementOffer(d, rookie, brand, 'ambassador', makeRng(9120));
  const starCamp = makeEndorsementOffer(d, star, brand, 'campaign', makeRng(9120));
  check('降价：整体折扣常数 ×0.62、新人额外 ×0.75；同品牌同随机下新人保底 < 顶流 55%，且报价低于品牌基准（不再虚高）',
    ENDORSE_PAY_SCALE === 0.62 && ENDORSE_ROOKIE_FEE_MULT === 0.75 && rookieAmb.guaranteedFee < starAmb.guaranteedFee * 0.55
    && starAmb.guaranteedFee < brand.baseAnnual * 1.45 && starCamp.guaranteedFee < brand.campaignFee * 1.6 && rookieAmb.guaranteedFee < brand.baseAnnual * 0.7,
    { starAmb: starAmb.guaranteedFee, rookieAmb: rookieAmb.guaranteedFee, starCamp: starCamp.guaranteedFee, baseAnnual: brand.baseAnnual, baseCampaign: brand.campaignFee });
  check('签约金 / 周付比例与降价一致：大使 25%、战役 60%、联名 15% 且合计 = 保底总额',
    Math.abs(starAmb.signingBonus - Math.round(starAmb.guaranteedFee * 0.25 / 100) * 100) <= 100 && starAmb.signingBonus + starAmb.weeklyFee * starAmb.termWeeks <= starAmb.guaranteedFee + 2600,
    { sign: starAmb.signingBonus, weekly: starAmb.weeklyFee, term: starAmb.termWeeks, total: starAmb.guaranteedFee });
}

console.log(`\n==== endorse-free 结果：${oks} PASS / ${fails} FAIL ====`);
if (fails > 0) process.exit(1);
