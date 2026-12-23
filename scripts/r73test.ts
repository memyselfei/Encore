/* r73 回归：巡演票务写实——动态票价 / 粉丝预售 / 官方原价转售 / 全包透明价 / 粉丝费用 / 结算扣费 / 黄牛漏损
 * 1) 纯函数：年代费率曲线、场馆周边抽成、解锁条件、配置归一化、反黄牛保护、动态定价与上座弹性、隐藏费用与口碑反噬、黄牛漏损/溢价、结算。
 * 2) 预测：标准 vs 动态（增收 + 口碑代价）、全包透明价减轻反噬、情感预售/原价转售压缩黄牛、2025 FTC 全包强制、年代/粉丝门槛校验。
 * 3) 实战结算：逐周动态票价与结算台账、票房/费用/抽成精确对平、新闻触发、与预测同源；动态 vs 标准、防黄牛 vs 无保护；旧存档（无 ticketingVersion）巡演按旧规则兼容。 */
import { newGame, advanceWeek } from '../src/game/sim';
import { makeRng } from '../src/game/rng';
import { startTourAction } from '../src/game/actions';
import { defaultTourParams, forecastTour, createTour, suggestedTicketPrice, TOUR_TIERS } from '../src/game/tours';
import {
  ticketingFanFeeRate, ticketingSettlementRate, ticketingMerchCutRate, dynamicPricingUnlock, faceResaleUnlock, fanPresaleUnlock,
  ticketingAllInForced, resolveTicketingConfig, scalpProtection, planTicketingWeek, settleTourWeek, ticketingStrategyLabels,
  DYNAMIC_PRICING_FROM, FACE_RESALE_FROM, VERIFIED_FAN_FROM, ALL_IN_MANDATORY_FROM, DEFAULT_DYNAMIC_CAP,
} from '../src/game/ticketing';
import type { Artist, GameState, Release, TourParams } from '../src/game/types';

let fails = 0; let oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => {
  if (cond) oks++; else fails++;
  console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`);
};
const near = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) <= eps;

interface HotOpts { seed?: number; artistPatch?: Partial<Artist>; year?: number; cash?: number }
function hotState(opts: HotOpts = {}) {
  const seed = opts.seed ?? 7301;
  const year = opts.year ?? 2020;
  const d = newGame({ companyName: 'r73', color: '#333333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed });
  d.startYear = year; d.date.year = year;
  d.label.cash = opts.cash ?? 10_000_000;
  const a = JSON.parse(JSON.stringify(d.scoutPool[0].artist)) as Artist;
  a.id = 'a_r73'; a.name = '票务测试歌手'; a.kind = 'solo'; a.traits = []; a.conditions = [];
  a.energy = 92; a.stress = 8; a.happiness = 65; a.fatigue = 0; a.creativity = 65;
  a.fame = 92; a.fans = 8_000_000; a.diehardFans = 2_000_000; a.publicRep = 62; a.fandomRep = 60; a.buzz = 72; a.radioRep = 60;
  a.genre = 'pop'; a.policy = 'manual'; a.assignment = 'rest'; a.agentId = null; a.autoProduce = false;
  a.tourId = null; a.booking = null; a.promoCycle = null; a.training = null; a.rehab = null; a.reinvention = null;
  a.mediaPenaltyWeeks = 0; a.radioBanWeeks = 0; a.cooldowns = {}; a.peakTier = 3; a.statusId = 'icon'; a.age = 34;
  a.stats = { ...a.stats, writing: 80, vocal: 86, charm: 84, stage: 88 };
  a.contract = {
    ...a.contract, type: 'full360', bookingShare: 0.35, publishingShare: 0, royalty: 0.15, advance: 0, recouped: 0,
    startAbsWeek: d.date.absWeek, endAbsWeek: d.date.absWeek + 520, albumsRequired: 0, albumsDelivered: 0,
  } as unknown as Artist['contract'];
  Object.assign(a, opts.artistPatch ?? {});
  d.artists.push(a);
  const rel = {
    id: 'rel_r73', kind: 'album', artistId: a.id, projectId: 'p_r73', title: '票务测试专辑', genre: 'pop',
    releaseAbsWeek: d.date.absWeek, releaseYear: d.date.year, launched: true, heat: 88, peakSingle: 1, peakAlbum: 1,
    totalStreams: 50_000_000, soldCatalog: false, streaming: false, campaign: { auto: false, levels: {} },
    metrics: { revenue: 0, cost: 0, profit: 0, streamsTotal: 0, airplay: 0 }, totalRevenue: 0, totalCost: 0, totalStreamsAll: 0,
  } as unknown as Release;
  d.releases.push(rel);
  return { d, a: d.artists[0] };
}
function tourParams(a: Artist, over: Partial<TourParams> = {}): TourParams {
  const tier = over.tier ?? 'club';
  const prod = over.productionLevel ?? 5;
  return {
    artistId: a.id, tier, totalDates: over.totalDates ?? 12, ticketPrice: suggestedTicketPrice(tier, 2020, a, prod),
    productionLevel: prod, supportAct: 'none', rehearsalWeeks: 0, startDelayWeeks: 0,
    pricingMode: 'standard', dynamicCap: DEFAULT_DYNAMIC_CAP, fanPresale: false, faceResale: false, allInPricing: false,
    ...over,
  };
}
function runTourToEnd(d: GameState, tourId: string, maxWeeks = 24): void {
  for (let i = 0; i < maxWeeks; i++) {
    const t = d.tours.find((x) => x.id === tourId);
    if (!t || t.status === 'completed' || t.status === 'cancelled') break;
    d.pendingEvents = [];
    advanceWeek(d);
    d.pendingEvents = [];
  }
}

/* ============================== 1) 纯函数 ============================== */
{
  check('年代费率曲线：粉丝费用 1955 4% / 1975 7% / 1995 12% / 2005 18% / 2015 24% / 2019 27%（GAO-18-347）/ 2025 29%；平台·主办·场馆结算扣费 1970 4% / 1985 6% / 2000 8% / 2010 10% / 2020 12%，NaN 安全',
    ticketingFanFeeRate(1955) === 0.04 && ticketingFanFeeRate(1975) === 0.07 && ticketingFanFeeRate(1995) === 0.12 && ticketingFanFeeRate(2005) === 0.18
    && ticketingFanFeeRate(2015) === 0.24 && ticketingFanFeeRate(2019) === 0.27 && ticketingFanFeeRate(2025) === 0.29 && ticketingFanFeeRate(NaN) === 0.15
    && ticketingSettlementRate(1970) === 0.04 && ticketingSettlementRate(1985) === 0.06 && ticketingSettlementRate(2000) === 0.08 && ticketingSettlementRate(2010) === 0.10
    && ticketingSettlementRate(2020) === 0.12 && ticketingSettlementRate(NaN) === 0.10,
    { fan: [1955, 1975, 1995, 2005, 2015, 2019, 2025].map((y) => ticketingFanFeeRate(y)), settle: [1970, 1985, 2000, 2010, 2020].map((y) => ticketingSettlementRate(y)) });
  check('场馆周边抽成：俱乐部 10% < 剧院 15% < 体育馆 22% < 体育场 25% < 驻场 28%（体育场/驻场把周边大头留给场馆）',
    ticketingMerchCutRate('club') === 0.10 && ticketingMerchCutRate('theater') === 0.15 && ticketingMerchCutRate('arena') === 0.22 && ticketingMerchCutRate('stadium') === 0.25 && ticketingMerchCutRate('residency') === 0.28);
  check('解锁条件：动态票价 2012 起、官方原价转售 2019 起、粉丝预售需 1.5 万死忠或 15 万粉或名气 ≥35；FTC 全包价 2025 起强制',
    DYNAMIC_PRICING_FROM === 2012 && FACE_RESALE_FROM === 2019 && VERIFIED_FAN_FROM === 2017 && ALL_IN_MANDATORY_FROM === 2025
    && !dynamicPricingUnlock(2011).ok && dynamicPricingUnlock(2012).ok && !faceResaleUnlock(2018).ok && faceResaleUnlock(2019).ok
    && !fanPresaleUnlock({ diehardFans: 1000, fans: 5000, fame: 20 }).ok && fanPresaleUnlock({ diehardFans: 20000, fans: 30000, fame: 20 }).ok
    && fanPresaleUnlock({ diehardFans: 1000, fans: 200000, fame: 10 }).ok && fanPresaleUnlock({ diehardFans: 0, fans: 0, fame: 40 }).ok
    && !ticketingAllInForced(2024) && ticketingAllInForced(2025) && ticketingAllInForced(2030),
    { dyn: [2011, 2012].map((y) => dynamicPricingUnlock(y).ok), face: [2018, 2019].map((y) => faceResaleUnlock(y).ok) });
  const rBadDyn = resolveTicketingConfig({ pricingMode: 'dynamic' }, { diehardFans: 99999, fans: 1e6, fame: 80 }, 2011);
  const rBadFace = resolveTicketingConfig({ faceResale: true }, { diehardFans: 99999, fans: 1e6, fame: 80 }, 2018);
  const rBadFan = resolveTicketingConfig({ fanPresale: true }, { diehardFans: 1000, fans: 5000, fame: 20 }, 2020);
  const rForced = resolveTicketingConfig({ allInPricing: false, dynamicCap: 9 }, { diehardFans: 99999, fans: 1e6, fame: 80 }, 2025);
  const rDefault = resolveTicketingConfig({}, { diehardFans: 99999, fans: 1e6, fame: 80 }, 2020);
  const rAll = resolveTicketingConfig({ pricingMode: 'dynamic', dynamicCap: 1.1, fanPresale: true, faceResale: true, allInPricing: true }, { diehardFans: 99999, fans: 1e6, fame: 80 }, 2020);
  check('配置归一化：早于年代/粉丝不足时明确报错；2025 强制全包并提示 FTC；dynamicCap 钳制 1.3–5；缺省固定票面价、无附加策略',
    !rBadDyn.ok && (rBadDyn.error ?? '').includes('2012') && !rBadFace.ok && (rBadFace.error ?? '').includes('2019') && !rBadFan.ok && (rBadFan.error ?? '').includes('死忠')
    && rForced.ok && rForced.cfg.allInPricing === true && rForced.cfg.dynamicCap === 5 && rForced.notes.some((n) => n.includes('FTC'))
    && rDefault.ok && rDefault.cfg.pricingMode === 'standard' && rDefault.cfg.allInPricing === false && rDefault.cfg.dynamicCap === 2.5
    && rAll.ok && rAll.cfg.dynamicCap === 1.3 && rAll.cfg.fanPresale && rAll.cfg.faceResale && rAll.cfg.allInPricing,
    { badDyn: rBadDyn.error, badFace: rBadFace.error, badFan: rBadFan.error, forced: rForced.cfg, notes: rForced.notes });
  check('反黄牛保护力度：2000 无 0、2016 BOTS Act 基线 0.12、粉丝预售 2010 0.40 / 2017+ 0.62、原价转售 0.55，叠加封顶 0.92',
    scalpProtection(2000, false, false) === 0 && scalpProtection(2016, false, false) === 0.12
    && scalpProtection(2010, true, false) === 0.4 && scalpProtection(2018, true, false) === 0.74
    && scalpProtection(2020, true, true) === 0.92 && scalpProtection(2020, false, true) === 0.67,
    { p2000: scalpProtection(2000, false, false), p2018fan: scalpProtection(2018, true, false), pAll: scalpProtection(2020, true, true) });

  const baseIn = { year: 2020, regions: [] as string[], tier: 'arena' as const, pricingMode: 'standard' as const, dynamicCap: 2.5, fanPresale: false, faceResale: false, allInPricing: true, basePrice: 100, suggestedPrice: 100, rawFill: 0.6 };
  const cold = planTicketingWeek(baseIn);
  const hotStd = planTicketingWeek({ ...baseIn, rawFill: 1.0 });
  const hotDyn = planTicketingWeek({ ...baseIn, pricingMode: 'dynamic', rawFill: 1.0 });
  const hotDynHidden = planTicketingWeek({ ...baseIn, pricingMode: 'dynamic', rawFill: 1.0, allInPricing: false });
  const veryHotDyn = planTicketingWeek({ ...baseIn, pricingMode: 'dynamic', dynamicCap: 4, rawFill: 1.25 });
  const dynCold = planTicketingWeek({ ...baseIn, pricingMode: 'dynamic', rawFill: 0.7 });
  check('动态票价：冷门/标准不溢价；rawFill=1.0 时 ×1+((1.0−0.78)/0.45)×1.5=×1.73（上限 2.5）、上座弹性 ×1.73^−0.22≈0.89；上限 4× 在极热时触顶 ×4；费用/结算/周边抽成率 27%/12%/22%',
    cold.dynamicMult === 1 && hotStd.dynamicMult === 1 && dynCold.dynamicMult === 1
    && near(hotDyn.dynamicMult, 1 + ((1.0 - 0.78) / 0.45) * 1.5, 0.011) && near(hotDyn.effectivePrice, 100 * hotDyn.dynamicMult, 0.01)
    && near(hotDyn.fillMult, Math.pow(hotDyn.dynamicMult, -0.22), 0.002) && veryHotDyn.dynamicMult === 4 && veryHotDyn.effectivePrice === 400
    && hotDyn.fanFeeRate === 0.27 && hotDyn.settlementRate === 0.12 && hotDyn.merchCutRate === 0.22,
    { cold: cold.dynamicMult, hotDyn: hotDyn.dynamicMult, fillMult: hotDyn.fillMult, veryHot: veryHotDyn.dynamicMult });
  const coldHiddenFee = planTicketingWeek({ ...baseIn, rawFill: 0.6, allInPricing: false });
  const coldAllInFee = planTicketingWeek({ ...baseIn, rawFill: 0.6, allInPricing: true });
  check('动态票价反噬：全包透明价把粉圈反噬 ×0.55、公众 ×0.5；未全包时更高；27% 隐藏费用在冷门时也会“刺”粉圈（0.22）/公众（0.11），全包则无；冷门动态不溢价也无反噬',
    hotDynHidden.backlashFandom > hotDyn.backlashFandom + 0.15 && hotDynHidden.backlashPublic > hotDyn.backlashPublic + 0.1
    && near(coldHiddenFee.backlashFandom, 0.22, 0.001) && near(coldHiddenFee.backlashPublic, 0.11, 0.001) && coldAllInFee.backlashFandom === 0 && cold.dynamicMult === 1 && cold.backlashFandom === 0,
    { dynAllIn: [hotDyn.backlashFandom, hotDyn.backlashPublic], dynHidden: [hotDynHidden.backlashFandom, hotDynHidden.backlashPublic], coldHidden: [coldHiddenFee.backlashFandom, coldHiddenFee.backlashPublic] });
  const leakNone = planTicketingWeek({ ...baseIn, rawFill: 1.0 });
  const leakFan = planTicketingWeek({ ...baseIn, rawFill: 1.0, fanPresale: true });
  const leakFace = planTicketingWeek({ ...baseIn, rawFill: 1.0, faceResale: true });
  const leakBoth = planTicketingWeek({ ...baseIn, rawFill: 1.0, fanPresale: true, faceResale: true });
  const leakDyn = planTicketingWeek({ ...baseIn, rawFill: 1.0, pricingMode: 'dynamic' });
  check('黄牛漏损与二级溢价：rawFill=1.0 无保护漏损约 7.7%、溢价较高；粉丝预售（Verified 0.62）/原价转售（0.55）显著压低漏损与溢价；两者叠加最低；动态票价压缩溢价并略降漏损；两者还小幅提升上座',
    leakNone.scalpLeakRate > 0.07 && leakFan.scalpLeakRate < leakNone.scalpLeakRate * 0.35 && leakFace.scalpLeakRate < leakNone.scalpLeakRate * 0.5
    && leakBoth.scalpLeakRate < 0.01 && leakBoth.scalpLeakRate < leakFan.scalpLeakRate && leakDyn.scalpLeakRate < leakNone.scalpLeakRate
    && leakNone.scalpMarkup > leakDyn.scalpMarkup && leakBoth.scalpMarkup < leakNone.scalpMarkup
    && leakFan.fillMult > leakNone.fillMult && leakFace.fillMult > leakNone.fillMult && leakBoth.fillMult > leakFan.fillMult,
    { leaks: { none: leakNone.scalpLeakRate, fan: leakFan.scalpLeakRate, face: leakFace.scalpLeakRate, both: leakBoth.scalpLeakRate, dyn: leakDyn.scalpLeakRate }, markups: { none: leakNone.scalpMarkup, dyn: leakDyn.scalpMarkup, both: leakBoth.scalpMarkup }, fills: { none: leakNone.fillMult, fan: leakFan.fillMult, face: leakFace.fillMult, both: leakBoth.fillMult } });
  const ukUndisclosed = planTicketingWeek({ ...baseIn, year: 2025, regions: ['uk'], pricingMode: 'dynamic', rawFill: 1.0, allInPricing: false });
  const ukNoRegion = planTicketingWeek({ ...baseIn, year: 2025, regions: ['japan'], pricingMode: 'dynamic', rawFill: 1.0, allInPricing: false });
  check('2025+ 英国/欧洲动态票价若未透明披露（allInPricing=false）额外粉圈/公众口碑 −0.35；仅日本站不触发 CMA/欧盟压力',
    ukUndisclosed.backlashFandom > ukNoRegion.backlashFandom + 0.25 && ukUndisclosed.backlashPublic > ukNoRegion.backlashPublic + 0.25,
    { uk: [ukUndisclosed.backlashFandom, ukUndisclosed.backlashPublic], jp: [ukNoRegion.backlashFandom, ukNoRegion.backlashPublic] });
  const settle = settleTourWeek({ ticketFaceGross: 1_000_000, merchGross: 100_000, year: 2020, tier: 'arena' });
  const settleNaN = settleTourWeek({ ticketFaceGross: NaN, merchGross: NaN, year: 2020, tier: 'club' });
  check('结算公式：2020 体育馆 票面 $1M + 周边 $100K → 粉丝费用 $270K（27%）、平台/主办/场馆扣费 $120K（12%）、周边抽成 $22K（22%）、可分成净额 $958K；NaN 安全为 0',
    near(settle.fanFees, 270000) && near(settle.settlementFee, 120000) && near(settle.merchCut, 22000) && near(settle.ticketNet, 880000) && near(settle.merchNet, 78000) && near(settle.netSettlement, 958000)
    && settleNaN.netSettlement === 0 && settleNaN.fanFees === 0,
    { settle, settleNaN });
  check('策略标签：标准=固定票面价；全开=动态票价/粉丝预售/官方原价转售/全包透明价；旧巡演无标签', ticketingStrategyLabels({ ticketingVersion: 1, pricingMode: 'dynamic', fanPresale: true, faceResale: true, allInPricing: true }).join('/') === '动态票价/粉丝预售/官方原价转售/全包透明价'
    && ticketingStrategyLabels({ ticketingVersion: 1, pricingMode: 'standard' }).join('/') === '固定票面价' && ticketingStrategyLabels({}).length === 0,
    ticketingStrategyLabels({ ticketingVersion: 1, pricingMode: 'dynamic', fanPresale: true, faceResale: true, allInPricing: true }));
}

/* ============================== 2) 预测（forecastTour） ============================== */
{
  const { d, a } = hotState({ seed: 7310 });
  const fcStd = forecastTour(d, a, tourParams(a, { tier: 'club', totalDates: 12 }));
  check('预测（标准 2020 热门俱乐部）：粉丝费用 ≈ 票面 27%、结算扣费 ≈ 票面 12%、周边抽成 ≈ 周边 10%、可分成净额 = 票面+周边−扣费；公司收入 = 净额 × 35%',
    fcStd.ok && fcStd.companyRevenue > 0 && fcStd.fanFees! > 0 && fcStd.settlementFees! > 0 && fcStd.merchCommission! > 0
    && near(fcStd.fanFees!, fcStd.ticketRevenue * 0.27, 1) && near(fcStd.settlementFees!, fcStd.ticketRevenue * 0.12, 1)
    && near(fcStd.merchCommission!, fcStd.merchRevenue * 0.10, 1)
    && near(fcStd.ticketingNet!, fcStd.ticketRevenue - fcStd.settlementFees! + fcStd.merchRevenue - fcStd.merchCommission!, 1)
    && near(fcStd.companyRevenue, fcStd.ticketingNet! * 0.35, 1) && fcStd.companyRevenue < fcStd.gross * 0.35
    && fcStd.avgDynamicMult === 1 && near(fcStd.avgFanPrice!, fcStd.avgTicketPrice! * 1.27, 0.05),
    { fill: fcStd.fillAvg.toFixed(2), gross: Math.round(fcStd.gross), fees: Math.round(fcStd.fanFees!), settle: Math.round(fcStd.settlementFees!), merchCut: Math.round(fcStd.merchCommission!), net: Math.round(fcStd.ticketingNet!), rev: Math.round(fcStd.companyRevenue), profit: Math.round(fcStd.companyProfit), warnings: fcStd.warnings.length });
  const dynParams = tourParams(a, { tier: 'club', totalDates: 12, pricingMode: 'dynamic', dynamicCap: 2.5, allInPricing: true });
  const fcDyn = forecastTour(d, a, dynParams);
  const fcDynHidden = forecastTour(d, a, { ...dynParams, allInPricing: false });
  check('预测（动态票价 ×2.5，全包）：热门俱乐部触发高溢价（均价 > ×1.8）、票面票房与公司收入显著高于标准、但粉圈/公众口碑有反噬且全包比未全包轻；警告包含动态/全包说明',
    fcDyn.ok && (fcDyn.avgDynamicMult ?? 1) > 1.8 && fcDyn.ticketRevenue > fcStd.ticketRevenue * 1.4 && fcDyn.companyRevenue > fcStd.companyRevenue * 1.2
    && (fcDyn.backlashFandom ?? 0) > 0 && (fcDyn.backlashPublic ?? 0) > 0
    && (fcDyn.backlashFandom ?? 0) < (fcDynHidden.backlashFandom ?? 0) && fcDyn.warnings.some((w) => w.includes('动态票价')) && fcDyn.warnings.some((w) => w.includes('全包透明价'))
    && fcDynHidden.warnings.some((w) => w.includes('隐藏费用')),
    { stdRev: Math.round(fcStd.companyRevenue), dynRev: Math.round(fcDyn.companyRevenue), mult: fcDyn.avgDynamicMult, backlashAllIn: fcDyn.backlashFandom, backlashHidden: fcDynHidden.backlashFandom, warns: fcDyn.warnings.slice(0, 4) });
  const protParams = { ...tourParams(a, { tier: 'arena', totalDates: 14 }), fanPresale: true, faceResale: true, allInPricing: true };
  const fcNoProt = forecastTour(d, a, tourParams(a, { tier: 'arena', totalDates: 14, allInPricing: true }));
  const fcProt = forecastTour(d, a, protParams);
  check('预测（粉丝预售 Verified Fan + 官方原价转售）：黄牛漏损大幅下降、二级溢价下降、上座与公司收入提高、口碑反噬减少；警告说明策略效果',
    fcNoProt.ok && fcProt.ok && (fcNoProt.scalpLeakPct ?? 0) > 2 && (fcProt.scalpLeakPct ?? 0) < (fcNoProt.scalpLeakPct ?? 0) * 0.45
    && (fcProt.scalperMarkup ?? 1) < (fcNoProt.scalperMarkup ?? 1) && fcProt.attendance > fcNoProt.attendance && fcProt.companyRevenue > fcNoProt.companyRevenue
    && (fcProt.backlashFandom ?? 0) < (fcNoProt.backlashFandom ?? 0) && fcProt.warnings.some((w) => w.includes('Verified Fan')) && fcProt.warnings.some((w) => w.includes('官方原价转售')),
    { noProt: { leak: fcNoProt.scalpLeakPct, markup: fcNoProt.scalperMarkup, att: Math.round(fcNoProt.attendance), rev: Math.round(fcNoProt.companyRevenue), backlash: fcNoProt.backlashFandom }, prot: { leak: fcProt.scalpLeakPct, markup: fcProt.scalperMarkup, att: Math.round(fcProt.attendance), rev: Math.round(fcProt.companyRevenue), backlash: fcProt.backlashFandom }, warns: fcProt.warnings.slice(0, 5) });
  const fcDefault = forecastTour(d, a, { ...tourParams(a), pricingMode: undefined, dynamicCap: undefined, fanPresale: undefined, faceResale: undefined, allInPricing: undefined });
  const badDyn = forecastTour(d, a, tourParams(a, { tier: 'club', pricingMode: 'dynamic' }));
  const a2011 = hotState({ seed: 7311, year: 2011 }).a;
  const d2011 = hotState({ seed: 7311, year: 2011 }).d;
  const fc2011Dyn = forecastTour(d2011, a2011, tourParams(a2011, { tier: 'club', pricingMode: 'dynamic' }));
  const d2015 = hotState({ seed: 7312, year: 2015 }).d; const a2015 = d2015.artists[0];
  const fc2015Face = forecastTour(d2015, a2015, tourParams(a2015, { tier: 'club', faceResale: true }));
  const weak = hotState({ seed: 7313, artistPatch: { diehardFans: 8000, fans: 60000, fame: 22 } });
  const fcWeakPresale = forecastTour(weak.d, weak.a, tourParams(weak.a, { tier: 'club', fanPresale: true }));
  const hs25f = hotState({ seed: 7314, year: 2025 });
  const fc2025Auto = forecastTour(hs25f.d, hs25f.a, tourParams(hs25f.a, { tier: 'club', allInPricing: false }));
  check('预测边界：缺省参数=固定票面价（动态倍 1）；2011 动态、2015 原价转售、弱粉盘粉丝预售均明确报错；2025 未选全包被自动强制并给出 FTC 提示',
    fcDefault.ok && fcDefault.avgDynamicMult === 1 && fcDefault.allInPricing === false && fcDefault.pricingMode === 'standard'
    && !fc2011Dyn.ok && !fc2015Face.ok && !fcWeakPresale.ok
    && fc2025Auto.ok && fc2025Auto.allInPricing === true && fc2025Auto.warnings.some((w) => w.includes('FTC')),
    { defaultMode: fcDefault.pricingMode, dyn2011: fc2011Dyn.error, face2015: fc2015Face.error, weakPresale: fcWeakPresale.error, auto2025: { ok: fc2025Auto.ok, allIn: fc2025Auto.allInPricing, warn: fc2025Auto.warnings[0] } });
  void badDyn;
  // 默认参数与动作校验
  const dp = defaultTourParams(d, a, 'club');
  check('defaultTourParams 含 r73 默认值（固定票面价 / 上限 2.5 / 无预售 / 无原价转售）；2020 allIn=false、2025 allIn=true；startTourAction 校验动态年代/预售门槛',
    dp.pricingMode === 'standard' && dp.dynamicCap === 2.5 && dp.fanPresale === false && dp.faceResale === false && dp.allInPricing === false
    && defaultTourParams(hotState({ seed: 7315, year: 2025 }).d, hotState({ seed: 7315, year: 2025 }).d.artists[0], 'club').allInPricing === true
    && !startTourAction(d2011, tourParams(a2011, { tier: 'club', pricingMode: 'dynamic' })).ok && !startTourAction(weak.d, tourParams(weak.a, { tier: 'club', fanPresale: true })).ok,
    { dp: { mode: dp.pricingMode, cap: dp.dynamicCap, presale: dp.fanPresale, resale: dp.faceResale, allIn: dp.allInPricing } });
}

/* ============================== 3) 实战结算（processTours / 与预测同源） ============================== */
{
  // 动态+全包+防黄牛 vs 标准无保护（同种子同艺人）
  const runOne = (over: Partial<TourParams>, seed = 7320) => {
    const hs = hotState({ seed });
    const d = hs.d; const a = hs.a;
    const params = tourParams(a, { tier: 'club', totalDates: 12, ...over });
    const cr = createTour(d, makeRng(seed + 1), params);
    if (!cr.ok || !cr.tour) return { ok: false, error: cr.error, d, a };
    d.releases = []; // 移除测试用虚构专辑（createTour 已固化 demandBase；避免 advanceWeek 结算假作品）
    const tid = cr.tour.id;
    runTourToEnd(d, tid);
    return { ok: true, d, a, tour: d.tours.find((x) => x.id === tid)! };
  };
  const dynRun = runOne({ pricingMode: 'dynamic', dynamicCap: 2.5, fanPresale: true, faceResale: true, allInPricing: true });
  const stdRun = runOne({ pricingMode: 'standard', fanPresale: false, faceResale: false, allInPricing: true });
  const stdProtRun = runOne({ pricingMode: 'standard', fanPresale: true, faceResale: true, allInPricing: true });
  const tDyn = dynRun.tour!; const tStd = stdRun.tour!; const tStdProt = stdProtRun.tour!;
  check('实战（动态×2.5 + 全包 + 粉丝预售 + 原价转售）：巡演完赛，票面票房/粉丝费用/结算扣费/周边抽成累计入账，费用=27% 与 12% 票面精确对平，动态均价 > ×1.8，逐周日志含票务字段',
    dynRun.ok && !!tDyn && tDyn.status === 'completed' && tDyn.ticketingVersion === 1 && tDyn.pricingMode === 'dynamic'
    && (tDyn.ticketFaceGross ?? 0) > 0 && near(tDyn.fanFeesTotal ?? 0, (tDyn.ticketFaceGross ?? 0) * 0.27, 2)
    && near(tDyn.settlementFeesTotal ?? 0, (tDyn.ticketFaceGross ?? 0) * 0.12, 2)
    && near(tDyn.merchCommissionTotal ?? 0, ((tDyn.totalGross ?? 0) - (tDyn.ticketFaceGross ?? 0)) * 0.10, 2)
    && (tDyn.avgDynamicMult ?? 1) > 1.8 && (tDyn.dynamicWeeks ?? 0) > 0
    && tDyn.weeklyLog.length > 0 && tDyn.weeklyLog.every((w) => typeof w.dynamicMult === 'number' && typeof w.allInPrice === 'number' && typeof w.fanFees === 'number' && typeof w.settlementFee === 'number'),
    { ok: dynRun.ok, err: dynRun.error, status: tDyn?.status, ticketFace: Math.round(tDyn?.ticketFaceGross ?? 0), fanFees: Math.round(tDyn?.fanFeesTotal ?? 0), settle: Math.round(tDyn?.settlementFeesTotal ?? 0), merchCut: Math.round(tDyn?.merchCommissionTotal ?? 0), mult: tDyn?.avgDynamicMult, dynWeeks: tDyn?.dynamicWeeks, gross: Math.round(tDyn?.totalGross ?? 0), rev: Math.round(tDyn?.companyRevenue ?? 0) });
  const sumWeekRev = tDyn.weeklyLog.reduce((t, w) => t + w.companyRevenue, 0);
  const sumWeekGross = tDyn.weeklyLog.reduce((t, w) => t + w.gross, 0);
  check('台账对平：公司累计收入 = 各周 companyRevenue 之和（无赞助），且 = (票面×0.88 + 周边×0.90) × 35%；公司净利 = 公司收入 − 总成本；平均全包价 = 平均票面 × 1.27',
    near(tDyn.companyRevenue, sumWeekRev, 2) && near(tDyn.totalGross, sumWeekGross, 2)
    && near(tDyn.companyRevenue, ((tDyn.ticketFaceGross ?? 0) * 0.88 + ((tDyn.totalGross ?? 0) - (tDyn.ticketFaceGross ?? 0)) * 0.90) * 0.35, 2.5)
    && near(tDyn.companyProfit, tDyn.companyRevenue - tDyn.totalCost, 3)
    && tDyn.weeklyLog.every((w) => near(w.allInPrice ?? 0, (w.avgPrice ?? 0) * 1.27, 0.02)),
    { revenue: Math.round(tDyn.companyRevenue), sumWeekRev: Math.round(sumWeekRev), profit: Math.round(tDyn.companyProfit), revMinusCost: Math.round(tDyn.companyRevenue - tDyn.totalCost) });
  const showWithDyn = tDyn.showLogs?.find((g) => (g.dynamicMult ?? 1) > 1.5);
  check('逐场记录写实：存在动态溢价场次（show.ticketPrice > 基础票价且 dynamicMult >1.5、allInPrice = 票价×1.27），逐场票价可随需求变化；“动态票价引发争议”新闻且仅一次',
    !!showWithDyn && (showWithDyn.dynamicMult ?? 1) > 1.5 && showWithDyn.ticketPrice > tDyn.ticketPrice + 0.5
    && near(showWithDyn.allInPrice ?? 0, showWithDyn.ticketPrice * 1.27, 0.02)
    && tDyn.pricingNewsSent === true && dynRun.d.news.filter((n) => n.title.includes('动态票价引发争议')).length === 1,
    { basePrice: tDyn.ticketPrice, show: showWithDyn && { price: showWithDyn.ticketPrice, mult: showWithDyn.dynamicMult, allIn: showWithDyn.allInPrice }, newsCount: dynRun.d.news.filter((n) => n.title.includes('动态票价引发争议')).length });
  check('动态票价 vs 标准（同种子同俱乐部热门巡演）：动态票面票房与公司收入显著更高；同保护条件下动态因口碑反噬导致粉圈口碑更低（反噬真实生效）；无保护标准场触发一次黄牛新闻，动态+预售+原价转售黄牛漏损更低、粉丝费用仍按 27% 计入',
    stdRun.ok && stdProtRun.ok && tStd.status === 'completed' && tStdProt.status === 'completed'
    && tDyn.ticketFaceGross! > tStd.ticketFaceGross! * 1.4 && tDyn.companyRevenue > tStd.companyRevenue * 1.2
    && dynRun.a.fandomRep < stdProtRun.a.fandomRep - 1 && (tDyn.backlashFandomLoss ?? 0) > 0 && (tStdProt.backlashFandomLoss ?? 0) === 0
    && (tDyn.scalpLeakTickets ?? 0) < (tStd.scalpLeakTickets ?? 0) && stdRun.d.news.filter((n) => n.title.includes('黄牛 / 抢票机器人猖獗')).length === 1
    && near(tStd.fanFeesTotal ?? 0, (tStd.ticketFaceGross ?? 0) * 0.27, 2) && stdRun.d.news.every((n) => !n.title.includes('动态票价引发争议')),
    { dyn: { face: Math.round(tDyn.ticketFaceGross!), rev: Math.round(tDyn.companyRevenue), fandom: dynRun.a.fandomRep, leak: Math.round(tDyn.scalpLeakTickets ?? 0), backlash: tDyn.backlashFandomLoss }, std: { face: Math.round(tStd.ticketFaceGross!), rev: Math.round(tStd.companyRevenue), fandom: stdRun.a.fandomRep, leak: Math.round(tStd.scalpLeakTickets ?? 0), backlash: tStd.backlashFandomLoss }, stdProtFandom: stdProtRun.a.fandomRep, stdNews: stdRun.d.news.filter((n) => n.title.includes('黄牛 / 抢票机器人猖獗')).length });
  // 防黄牛对比：同种子竞技场（不至于场场顶格）标准无保护 vs 粉丝预售+原价转售
  const protRun = runOne({ tier: 'arena', totalDates: 14, pricingMode: 'standard', fanPresale: true, faceResale: true, allInPricing: true }, 7330);
  const freeRun = runOne({ tier: 'arena', totalDates: 14, pricingMode: 'standard', fanPresale: false, faceResale: false, allInPricing: true }, 7330);
  const tProt = protRun.tour!; const tFree = freeRun.tour!;
  check('防黄牛实战（体育馆 14 场）：粉丝预售+官方原价转售让黄牛漏损票数大幅下降、口碑反噬更低、上座/观众不降，粉圈口碑不劣于无保护',
    protRun.ok && freeRun.ok && tProt.status === 'completed' && tFree.status === 'completed'
    && (tProt.scalpLeakTickets ?? 0) < (tFree.scalpLeakTickets ?? 0) * 0.45
    && (tProt.backlashFandomLoss ?? 0) < (tFree.backlashFandomLoss ?? 0)
    && tProt.totalAttendance >= tFree.totalAttendance * 1.01
    && protRun.a.fandomRep >= freeRun.a.fandomRep - 0.001,
    { prot: { leak: Math.round(tProt?.scalpLeakTickets ?? 0), backlash: tProt?.backlashFandomLoss, att: Math.round(tProt?.totalAttendance ?? 0), fandom: protRun.a.fandomRep }, free: { leak: Math.round(tFree?.scalpLeakTickets ?? 0), backlash: tFree?.backlashFandomLoss, att: Math.round(tFree?.totalAttendance ?? 0), fandom: freeRun.a.fandomRep } });
  // 旧存档巡演兼容：删除 r73 字段后按旧规则结算（无新扣费/新日志字段）
  const hsOld = hotState({ seed: 7340 }); const dOld = hsOld.d; const aOld = hsOld.a;
  const crOld = createTour(dOld, makeRng(7341), tourParams(aOld, { tier: 'club', totalDates: 9, pricingMode: 'standard', allInPricing: true }));
  dOld.releases = [];
  const legacyTour = dOld.tours[0];
  if (legacyTour) {
    delete legacyTour.ticketingVersion; delete legacyTour.pricingMode; delete legacyTour.dynamicCap; delete legacyTour.fanPresale; delete legacyTour.faceResale; delete legacyTour.allInPricing;
    delete legacyTour.ticketFaceGross; delete legacyTour.fanFeesTotal; delete legacyTour.settlementFeesTotal; delete legacyTour.merchCommissionTotal; delete legacyTour.dynamicWeeks; delete legacyTour.dynamicExtraRevenue; delete legacyTour.avgDynamicMult; delete legacyTour.scalpLeakTickets; delete legacyTour.scalpMarkupWeighted; delete legacyTour.scalpMarkupAvg; delete legacyTour.backlashFandomLoss; delete legacyTour.backlashPublicLoss;
  }
  if (legacyTour) runTourToEnd(dOld, legacyTour.id);
  check('旧存档兼容：无 ticketingVersion 的巡演按旧规则结算（不扣结算费/无新日志字段/公司收入 = 总票房 × 35%），正常收官且无 NaN',
    !!crOld.ok && !!legacyTour && legacyTour.status === 'completed' && legacyTour.weeklyLog.length > 0
    && legacyTour.weeklyLog.every((w) => w.avgPrice === undefined && w.fanFees === undefined)
    && legacyTour.fanFeesTotal === undefined && near(legacyTour.companyRevenue, legacyTour.totalGross * 0.35, 2)
    && Number.isFinite(legacyTour.companyProfit) && !/NaN/.test(JSON.stringify(legacyTour.weeklyLog)),
    { status: legacyTour?.status, gross: Math.round(legacyTour?.totalGross ?? 0), revenue: Math.round(legacyTour?.companyRevenue ?? 0), expect: Math.round((legacyTour?.totalGross ?? 0) * 0.35) });
  // 2025 全包强制：通过 startTourAction 创建巡演自动全包并生成 FTC 新闻
  const hs25 = hotState({ seed: 7350, year: 2025 }); const d25 = hs25.d; const a25 = hs25.a;
  const st25 = startTourAction(d25, tourParams(a25, { tier: 'club', totalDates: 6, allInPricing: false, pricingMode: 'dynamic', dynamicCap: 1.8 }));
  const t25 = d25.tours[0];
  check('2025 规则实战：startTourAction 创建动态票价巡演（未显式全包）→ 自动写入 allInPricing=true、版本 1，并发出 FTC 全包价新规新闻；上限/策略字段完整',
    st25.ok && !!t25 && t25.ticketingVersion === 1 && t25.allInPricing === true && t25.pricingMode === 'dynamic' && t25.dynamicCap === 1.8
    && d25.news.some((n) => n.title.includes('FTC 全包透明价强制生效')),
    { ok: st25.ok, err: st25.error, tour: t25 && { version: t25.ticketingVersion, allIn: t25.allInPricing, mode: t25.pricingMode, cap: t25.dynamicCap }, news: d25.news.slice(0, 2).map((n) => n.title) });
  // 边界：TOUR_TIERS 数量 & 非法上限安全
  check('边界：5 档巡演均可用；planTicketingWeek 对 NaN/极端 rawFill 安全（mult 1–cap、fillMult 0.3–1.5、无 NaN）；cap 低于 1.3 钳制',
    Object.keys(TOUR_TIERS).length === 5 && (() => {
      const p1 = planTicketingWeek({ year: 2020, regions: [], tier: 'club', pricingMode: 'dynamic', dynamicCap: 0.5, fanPresale: false, faceResale: false, allInPricing: true, basePrice: 50, suggestedPrice: 50, rawFill: 5 });
      const p2 = planTicketingWeek({ year: NaN, regions: [], tier: 'club', pricingMode: 'standard', dynamicCap: NaN, fanPresale: false, faceResale: false, allInPricing: true, basePrice: NaN, suggestedPrice: 50, rawFill: NaN });
      return p1.dynamicMult === 1.3 && p1.effectivePrice === 65 && Number.isFinite(p1.fillMult) && p1.backlashFandom > 0 && p2.dynamicMult === 1 && p2.effectivePrice === 1 && Number.isFinite(p2.fillMult) && Number.isFinite(p2.backlashFandom) && p2.scalpLeakRate === 0;
    })(),
    null);
}

console.log(`\n==== r73 结果：${oks} PASS / ${fails} FAIL ====`);
if (fails > 0) process.exit(1);
