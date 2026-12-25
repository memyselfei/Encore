/* r94 深度学习回归：卖身契（indentured / 苛刻长约）合约
 * 依据：ATRL / Reddit Popheads & r/Music 讨论的「slave contract / 360 deal / 7-album deal」与 TLC $0.56/张、Little Richard $50 卖出版权等案例
 * 1) 对方期望条款：7–10 年、艺人版税 3–8%、公司词曲 50–85%、商务/周边/粉丝最高 50%、6–9 张专辑承诺、预付 1.5× 全约
 * 2) 接受度：新人/非创作型更容易接受；预付加倍提升、预付砍半下降；创作型提高词曲抽成会掉接受度
 * 3) 签约实战：扣预付、永久母带、全约 360 权利（词曲/商务/巡演/周边/粉丝）、艺人快乐/忠诚立即下降
 * 4) 惩罚性条款：卖身契买断价 2.6×（全约 1.5×）、专辑豁免 2.0×（全约 1.2×）
 * 5) 交叉抵押 recoupAdvanceFromAncillary：词曲/经纪/巡演/周边/代言/粉丝等艺人份额计入预付金回收，上限 advance；仅卖身契生效
 * 6) 离队后 7 年重录限制；每周快乐/忠诚缓慢下滑；续约仍为卖身契条款 */
import { newGame, advanceWeek } from '../src/game/sim';
import { demandForType, evaluateOffer, computeRenewalTerms } from '../src/game/artists';
import { signArtistAction, computeBuyoutPrice } from '../src/game/actions';
import {
  albumCommitmentOf, albumWaiverPrice, contractBuyoutMult, contractWaiverMult, recoupAdvanceFromAncillary,
  alumniRerecordBlocked, applyIndenturedMoraleDrain, INDENTURED_RERECORD_BAN_WEEKS,
} from '../src/game/contracts';
import { labelOwnsMasters } from '../src/game/releases';
import { fanShareFor, fanOperationBlocker } from '../src/game/superfans';
import { merchShareFor, canRunMerch, MERCH_PRODUCTS } from '../src/game/extras';
import { canCompanyTour } from '../src/game/tours';
import type { Artist, ContractOffer, GameState } from '../src/game/types';

let fails = 0, oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { if (cond) oks++; else fails++; console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`); };
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

/* ============================== 1) 卖身契期望条款 ============================== */
{
  const d = newGame({ companyName: 'r94-terms', color: '#333333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 9401 });
  const dems = d.scoutPool.map((c) => ({ c, full: demandForType(c, 'full360'), ind: demandForType(c, 'indentured') }));
  const ok = dems.every(({ c, full, ind }) =>
    ind.type === 'indentured' && ind.years >= 7 && ind.years <= 10 && ind.royalty >= 0.03 && ind.royalty <= 0.08
    && ind.publishingShare >= 0.55 && ind.publishingShare <= 0.85 && ind.bookingShare >= 0.4 && ind.bookingShare <= 0.5
    && ind.albums >= 6 && ind.advance >= full.advance * 1.4 && ind.years >= Math.max(7, full.years));
  check('卖身契期望条款：7–10 年、版税 3–8%、词曲 55–85%、商务/周边/粉丝 40–50%、6–9 张专辑、预付 ≥1.4× 全约',
    ok, dems.map(({ c, full, ind }) => ({ tier: c.tier, years: ind.years, roy: ind.royalty, pub: ind.publishingShare, book: ind.bookingShare, albums: ind.albums, advX: +(ind.advance / Math.max(1, full.advance)).toFixed(2) })));
}

/* ============================== 2) 接受度模型 ============================== */
{
  const d = newGame({ companyName: 'r94-eval', color: '#333333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 9402 });
  d.label.fame = 45;
  const c = d.scoutPool.find((x) => evaluateOffer(x, demandForType(x, 'indentured'), 45).acceptance >= 70) ?? d.scoutPool[0];
  const base = demandForType(c, 'indentured');
  const accBase = evaluateOffer(c, base, 45).acceptance;
  const accHalf = evaluateOffer(c, { ...base, advance: Math.max(500, Math.round(base.advance * 0.4 / 500) * 500) }, 45).acceptance;
  const accDouble = evaluateOffer(c, { ...base, advance: Math.round(base.advance * 2 / 500) * 500 }, 45).acceptance;
  const accHarshPub = evaluateOffer(c, { ...base, publishingShare: 0.85 }, 45).acceptance;
  const accLong = evaluateOffer(c, { ...base, years: Math.min(10, base.years + 3), albums: base.albums + 3 }, 45).acceptance;
  const evCreator = (() => {
    const cc = d.scoutPool.find((x) => x.artist.stats.writing >= 58 || x.artist.traits.includes('genius'));
    if (!cc) return { acc: 0, harsh: 0, double: 0 };
    const b = demandForType(cc, 'indentured');
    return { acc: evaluateOffer(cc, b, 45).acceptance, harsh: evaluateOffer(cc, { ...b, publishingShare: 0.85 }, 45).acceptance, double: evaluateOffer(cc, { ...b, advance: Math.round(b.advance * 2 / 500) * 500 }, 45).acceptance };
  })();
  check('卖身契接受度：按期望价签约应 ≥70%；预付砍半显著降低接受度，预付加倍大幅提升；抽成拉到 85% / 年限与专辑加码会降低接受度',
    accBase >= 70 && accHalf < accBase - 5 && accDouble > accBase + 2 && accHarshPub <= accBase && accLong < accBase,
    { tier: c.tier, accBase, accHalf, accDouble, accHarshPub, accLong, evCreator });
  check('创作型歌手对卖身契更抗拒：提高预付可挽回接受度；词曲抽成从期望拉满到 85% 会进一步掉分',
    evCreator.acc >= 0 && evCreator.double > evCreator.acc && evCreator.harsh <= evCreator.acc, evCreator);
}

/* ============================== 3) 签约实战 + 全约权利 + 惩罚性价格 ============================== */
{
  const d = newGame({ companyName: 'r94-sign', color: '#333333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 9403 });
  d.label.cash += 50_000_000; d.label.fame = 45; advanceWeek(d);
  let picked = d.scoutPool.find((x) => evaluateOffer(x, demandForType(x, 'indentured'), d.label.fame).acceptance >= 70);
  if (!picked) { d.label.fame = 90; picked = d.scoutPool[0]; }
  const cand = picked!;
  const offer = demandForType(cand, 'indentured');
  const cash0 = d.label.cash;
  const h0 = cand.artist.happiness, l0 = cand.artist.loyalty;
  const res = signArtistAction(d, cand.id, offer);
  const a = d.artists[d.artists.length - 1];
  check('签约卖身契：接受、立即扣预付、合约类型 indentured、7–10 年 / ≥6 张专辑 / 艺人版税 3–8% / 词曲 ≥55% / 商务 ≥40%',
    res.ok && !!a && a.contract.type === 'indentured' && d.label.cash === cash0 - offer.advance
    && a.contract.endAbsWeek - d.date.absWeek >= 7 * 52 - 1 && (a.contract.albumsRequired ?? 0) >= 6
    && a.contract.royalty <= 0.08 && a.contract.publishingShare >= 0.55 && a.contract.bookingShare >= 0.4 && albumCommitmentOf(a, d.date.absWeek).hasCommitment,
    { ok: res.ok, err: res.error, contract: a?.contract, cashDelta: d.label.cash - cash0 });
  check('卖身契签约代价：签字后艺人快乐 −6、忠诚 −4（新人也会意识到代价）',
    !!a && a.happiness < h0 - 4 && a.loyalty < l0 - 2 && Math.abs(a.happiness - Math.max(0, h0 - 6)) < 0.01 && Math.abs(a.loyalty - Math.max(0, l0 - 4)) < 0.01,
    { h0, h1: a?.happiness, l0, l1: a?.loyalty });
  let rights = { masters: false, tour: false, fanBlock: null as string | null, fanShare: 0, merchShare: 0, merch: false };
  if (a) {
    a.diehardFans = Math.max(20_000, a.diehardFans ?? 0);
    rights = {
      masters: labelOwnsMasters(d, a), tour: canCompanyTour(a), fanBlock: fanOperationBlocker(a), fanShare: fanShareFor(a),
      merchShare: merchShareFor(a), merch: canRunMerch(a, 2020, MERCH_PRODUCTS[0]).ok,
    };
  }
  check('卖身契 = 全部 360 权利：公司永久持有母带、可经营巡演/周边/粉丝直营（分成 = bookingShare > 0）',
    rights.masters && rights.tour && rights.fanBlock === null && rights.fanShare > 0 && rights.merchShare > 0 && rights.merch, rights);

  if (a) {
    const full = clone(a); full.id = 'a_r94_full'; full.contract.type = 'full360'; full.contract.recouped = 0;
    d.artists.push(full);
    const buySlave = computeBuyoutPrice(d, a), buyFull = computeBuyoutPrice(d, full);
    const wSlave = albumWaiverPrice(d, a), wFull = albumWaiverPrice(d, full);
    check('惩罚性赎买 / 豁免：卖身契买断价 2.6×、专辑豁免 2.0×（全约 1.5× / 1.2×），实际金额显著高于同条件全约',
      contractBuyoutMult('indentured') === 2.6 && contractWaiverMult('indentured') === 2.0 && buySlave > buyFull * 1.5 && wSlave > wFull * 1.4,
      { buySlave, buyFull, wSlave, wFull });
    d.artists.pop(); // 还原，避免影响后续
    // 续约条款保持卖身契
    const rn = computeRenewalTerms(d, a);
    check('卖身契续约仍按苛刻长约：type=indentured、4/6 年、版税 ≤12%、词曲/商务维持高抽成、预付含 1.35× 加压',
      rn.type === 'indentured' && rn.years >= 4 && rn.years <= 6 && rn.royalty <= 0.12 && rn.publishingShare >= a.contract.publishingShare && rn.bookingShare >= a.contract.bookingShare && rn.albums >= 3 && rn.advance > 0,
      rn);
  }
}

/* ============================== 4) 交叉抵押（cross-collateralization）纯函数 ============================== */
{
  const base = { contract: { type: 'indentured', advance: 100_000, recouped: 0, royalty: 0.05, publishingShare: 0.75, bookingShare: 0.5 } } as unknown as Artist;
  const full = { contract: { type: 'full360', advance: 100_000, recouped: 0, royalty: 0.15, publishingShare: 0.4, bookingShare: 0.25 } } as unknown as Artist;
  const r1 = recoupAdvanceFromAncillary(base, 10_000, 0.5); // 艺人份额 = 10000
  const r2 = recoupAdvanceFromAncillary(base, 10_000, 0.8); // 艺人份额 ≈ 2500
  const beforeFull = full.contract.recouped;
  const rFull = recoupAdvanceFromAncillary(full, 10_000, 0.25);
  const rZero = recoupAdvanceFromAncillary(base, 10_000, 0);
  check('交叉抵押：卖身契按公司分成比例反推艺人份额回收（50% 分成 → 收 10,000；80% 分成 → 收 2,500）；全约不参与、无效分成比例不计',
    Math.abs(r1 - 10_000) < 1e-6 && Math.abs(r2 - 2_500) < 1e-6 && Math.abs(base.contract.recouped - 12_500) < 1e-6 && rFull === 0 && full.contract.recouped === beforeFull && rZero === 0,
    { r1, r2, recouped: base.contract.recouped, rFull, rZero });
  const sat = { contract: { type: 'indentured', advance: 100_000, recouped: 0, royalty: 0.05, publishingShare: 0.75, bookingShare: 0.5 } } as unknown as Artist;
  const satApplied = recoupAdvanceFromAncillary(sat, 1_000_000, 0.5);
  const extra = recoupAdvanceFromAncillary(sat, 1_000_000, 0.5);
  check('交叉抵押上限 = 预付金：足额收入回收后 recouped 封顶 advance（不超收、不出现负数）',
    satApplied === 100_000 && sat.contract.recouped === 100_000 && extra === 0, { satApplied, recouped: sat.contract.recouped, extra });
}

/* ============================== 5) 离队 7 年重录限制 ============================== */
{
  const a = { contract: { type: 'indentured' }, leftAbsWeek: 100, mastersWithCompany: true } as unknown as Artist;
  const full = { contract: { type: 'full360' }, leftAbsWeek: 100, mastersWithCompany: true } as unknown as Artist;
  check('卖身契离队后 7 年（364 周）内不得重录旧作：第 363 周仍被拦、第 464 / 364 周解禁；全约无此限制',
    INDENTURED_RERECORD_BAN_WEEKS === 364 && alumniRerecordBlocked(a, 463) === true && alumniRerecordBlocked(a, 464) === false && alumniRerecordBlocked(full, 101) === false,
    { at363: alumniRerecordBlocked(a, 463), at364: alumniRerecordBlocked(a, 464), full: alumniRerecordBlocked(full, 101) });
}

/* ============================== 6) 每周快乐 / 忠诚流失（卖身契压榨） ============================== */
{
  const mk = (type: 'indentured' | 'full360') => ({ happiness: 70, loyalty: 70, contract: { type } }) as unknown as Artist;
  const slave = mk('indentured'), normal = mk('full360');
  for (let i = 0; i < 8; i++) { applyIndenturedMoraleDrain(slave); applyIndenturedMoraleDrain(normal); }
  check('卖身契每周压榨：8 周后卖身契艺人快乐 70→68.4（−1.6）、忠诚 70→68.8（−1.2），全约不受影响（每周 −0.2 / −0.15）',
    Math.abs(slave.happiness - 68.4) < 1e-6 && Math.abs(slave.loyalty - 68.8) < 1e-6 && normal.happiness === 70 && normal.loyalty === 70,
    { slave: { h: +slave.happiness.toFixed(2), l: +slave.loyalty.toFixed(2) }, normal: { h: +normal.happiness.toFixed(2), l: +normal.loyalty.toFixed(2) } });
  // 下限保护
  const zero = { happiness: 0.1, loyalty: 0.1, contract: { type: 'indentured' } } as unknown as Artist;
  applyIndenturedMoraleDrain(zero);
  check('卖身契快乐/忠诚流失不会低于 0', zero.happiness === 0 && zero.loyalty === 0, { h: zero.happiness, l: zero.loyalty });
}

console.log(`\n==== r94 结果：${oks} PASS / ${fails} FAIL ====`);
if (fails > 0) process.exit(1);
