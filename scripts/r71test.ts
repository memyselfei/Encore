/* r71 回归：电台写实 + 电台/流媒体发酵 + 作品价格与利润率写实
 * 1) 价格：格式价格曲线写实、需求弹性 −1.6（提价掉量、降价走量、天价崩塌、0.5×–2× 价格带）。
 * 2) 成本与利润率：发行/履约/代收费用、厂牌运营分摊、词曲池 14%、单位成本与结算公式、财务台账新分项对平。
 * 3) 旋转档位 / Recurrent / Callout：Power 60–90 等封顶、20 周 + 3 周下滑转 Recurrent、Favorite/Positive/Negative/Burn 四维。
 * 4) 电台发酵：加播/覆盖/正 Callout/momentum/发酵计划推动，无新加播自然衰减；等级与破圈里程碑；发酵计划按周扣费与开关。
 * 5) 流媒体发酵：收藏率/周环比/歌单/短视频推动；延长 Discover Weekly 至 12/16 周、门槛降至 10%、额外 0–16% 流媒体；与周加成公式联动。
 * 6) 实战集成：2020 单曲发行 → Callout / 旋转档位上限 / 9 张格式电台榜 / 流媒体发酵 / 电台发酵计划扣费 / 财务分项。 */
import { newGame, advanceWeek } from '../src/game/sim';
import { makeRng } from '../src/game/rng';
import { demandForType } from '../src/game/artists';
import {
  signArtistAction, createProjectAction, releaseSingleAction, setRadioFermentPlanAction, resolveEventChoiceAction,
} from '../src/game/actions';
import {
  PUB_RATE, priceElasticityFactor, clampPriceToBand, distributionFeeFor, labelOverheadFor,
  PHYSICAL_DIST_RATE, DIGITAL_DIST_RATE, OVERSEAS_DIST_RATE, LABEL_OVERHEAD_RATE, PRICE_BAND_MIN, PRICE_BAND_MAX, PRICE_ELASTICITY,
} from '../src/game/economics';
import { formatPrice, PRICE_TIER_DESC } from '../src/game/eras';
import { actualPrice, suggestedUnitPrice, formatUnitPrice } from '../src/game/releases';
import {
  spinTierOf, stationSpinCap, recurrentSpinsFor, shouldMoveToRecurrent, shouldDropRecurrent, formatRecurrentRule, FORMAT_RECURRENT_RULES,
  calloutResearch, radioFermentStep, radioFermentEffects, streamingFermentStep, streamingFermentEffects, fermentLevel, FERMENT_LEVELS,
  SPIN_TIER_LABELS, FERMENT_MATURE_THRESHOLD, RECURRENT_MIN_WEEKS, RECURRENT_DOWN_WEEKS, STATION_MAX_SPINS,
} from '../src/game/radioferment';
import {
  radioFermentStatus, radioFermentWeeklyCost, RADIO_FERMENT_MAX_WEEKS, usRadioStationUniverse, stationPerfOf,
} from '../src/game/radiopromo';
import {
  FORMAT_CHART_DEFS, FORMAT_CHART_DEF_MAP, buildFormatAirplayState, releaseFormatChartStatus, playerFormatBreakdown, formatChartIdForStationFormat,
} from '../src/game/radiocharts';
import {
  weekDiscoveryBoost, estimateSaveRate, SAVE_RATE_DISCOVER_THRESHOLD, DISCOVERY_MODE_COMMISSION,
} from '../src/game/streaming';
import { weekLineFromReport, lineTotals } from '../src/game/finreport';
import type { Release } from '../src/game/types';

let fails = 0; let oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => {
  if (cond) oks++; else fails++;
  console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`);
};
const near = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) <= eps;

/* ============================== 1) 价格与弹性 ============================== */
{
  check('格式价格写实：7 寸彩胶 2012 $6.98 / 2020 $10.98 / 2025 $12.98；黑胶 LP 2020 $24.98 / 2024 $27.98；CD 专辑 2021+ $13.98；数字专辑 $9.99；CD 单曲 1996 $5.99',
    formatPrice('vinylSingle', 2012) === 6.98 && formatPrice('vinylSingle', 2020) === 10.98 && formatPrice('vinylSingle', 2025) === 12.98
    && formatPrice('vinylLP', 2020) === 24.98 && formatPrice('vinylLP', 2024) === 27.98
    && formatPrice('cdAlbum', 2021) === 13.98 && formatPrice('digitalAlbum', 2020) === 9.99
    && formatPrice('cdsingle', 1996) === 5.99 && formatPrice('digitalSingle', 2004) === 0.99 && formatPrice('digitalSingle', 2010) === 1.29
    && PRICE_TIER_DESC.low.includes('32%') && PRICE_TIER_DESC.premium.includes('25%'),
    { v12: formatPrice('vinylSingle', 2012), v20: formatPrice('vinylSingle', 2020), lp20: formatPrice('vinylLP', 2020), cd21: formatPrice('cdAlbum', 2021) });
  const sug = 10;
  const fUp = priceElasticityFactor(12, sug), fDn = priceElasticityFactor(8.4, sug), fBig = priceElasticityFactor(30, sug), fCheap = priceElasticityFactor(2.5, sug);
  check('价格弹性 −1.6：提价 20% 需求 ×0.747（收入 ×0.896 下降）；降价 16% 需求 ×1.322（收入 ×1.11 上升）；3× 价需求 ×0.172；2.5 折需求封顶 ×1.9',
    PRICE_ELASTICITY === 1.6 && near(fUp, Math.pow(1.2, -1.6), 1e-9) && near(fUp * 12 / 10, 0.896, 0.01)
    && near(fDn, Math.pow(0.84, -1.6), 1e-9) && near(fDn * 8.4 / 10, 11.1 / 10, 0.001)
    && near(fBig, Math.pow(3, -1.6), 1e-9) && near(fCheap, 1.9, 1e-9) && priceElasticityFactor(NaN, sug) === 1 && priceElasticityFactor(-5, sug) === 1 && priceElasticityFactor(10, 0) === 1,
    { fUp, revUp: fUp * 12, fDn, revDn: fDn * 8.4, fBig, fCheap });
  const f10 = priceElasticityFactor(100, 10), fHuge = priceElasticityFactor(1000, 10);
  check('天价不再保底：10× 建议价（$100 卖 $10 唱片）需求约 2.5%、收入仅约 25%；100× 时触发下限 0.02、收入仅 2%——不再有「提价仍卖一半」的漏洞',
    near(f10, Math.pow(10, -1.6), 1e-9) && f10 * 100 < 2.6 && near(fHuge, 0.02, 1e-9) && fHuge * 1000 === 20 && PRICE_BAND_MIN === 0.5 && PRICE_BAND_MAX === 2,
    { f10, rev: f10 * 100, fHuge, revHuge: fHuge * 1000 });
  check('价格带钳制：0.1× → 0.5×、5× → 2×、NaN/负 → 建议价、两位小数；实际售价助手 actualPrice 同样钳制',
    clampPriceToBand(1, 13.98) === 6.99 && clampPriceToBand(999, 13.98) === 27.96 && clampPriceToBand(NaN, 9.99) === 9.99 && clampPriceToBand(-1, 9.99) === 9.99
    && actualPrice({ prices: { cdAlbum: 999 } } as unknown as Release, 'cdAlbum', 13.98) === 27.96
    && actualPrice({ prices: { cdAlbum: 1 } } as unknown as Release, 'cdAlbum', 13.98) === 6.99
    && actualPrice({} as Release, 'cdAlbum', 13.98) === 13.98
    && formatUnitPrice({} as never, { prices: { vinylLP: 500 }, certMult: 1 } as never, 'vinylLP', 2020) === 49.96,
    { low: clampPriceToBand(1, 13.98), high: clampPriceToBand(999, 13.98) });
}

/* ============================== 2) 成本 / 利润率 ============================== */
{
  const fee = distributionFeeFor({ physicalNetSales: 1000, digitalNetSales: 500, streamingRevenue: 500, overseasSalesNet: 1000 });
  const bad = distributionFeeFor({ physicalNetSales: NaN, digitalNetSales: -50, streamingRevenue: NaN, overseasSalesNet: -1 });
  check('发行/履约/代收费用：实体 10% + 数字与流媒体 10% + 海外销售 8% → 1000×.10 + 1000×.10 + 1000×.08 = 280；NaN/负值安全为 0',
    near(fee, 1000 * PHYSICAL_DIST_RATE + 1000 * DIGITAL_DIST_RATE + 1000 * OVERSEAS_DIST_RATE) && near(fee, 280)
    && PHYSICAL_DIST_RATE === 0.10 && DIGITAL_DIST_RATE === 0.10 && OVERSEAS_DIST_RATE === 0.08 && bad === 0,
    { fee, bad });
  check('厂牌运营分摊 8%：收入 1000 → 80；NaN/负收入安全 0；词曲版权池 PUB_RATE 10% → 14%；弹性常数导出',
    LABEL_OVERHEAD_RATE === 0.08 && near(labelOverheadFor(1000), 80) && labelOverheadFor(NaN) === 0 && labelOverheadFor(-5) === 0 && PUB_RATE === 0.14,
    { PUB_RATE, overhead: labelOverheadFor(1000) });
}

/* ============================== 3) 旋转档位 / Recurrent / Callout ============================== */
{
  check('旋转档位阈值：0 未在播 / 5 Light / 30 Medium / 50 Heavy / 70 Power；Recurrent 优先；NaN 安全',
    spinTierOf(0) === 'none' && spinTierOf(5) === 'light' && spinTierOf(30) === 'medium' && spinTierOf(50) === 'heavy' && spinTierOf(70) === 'power'
    && spinTierOf(80, true) === 'recurrent' && spinTierOf(NaN) === 'none' && spinTierOf(-1) === 'none' && SPIN_TIER_LABELS.power.includes('Power'),
    { t: [0, 5, 30, 50, 70].map((x) => spinTierOf(x)) });
  check('台档封顶：旗舰 Power 90 / 普通 52；大台 78；区域 58；校园 42；小众 36；status2 约 58%、status3 满额',
    STATION_MAX_SPINS.flagship === 90 && stationSpinCap('flagship', 3) === 90 && stationSpinCap('flagship', 2) === 52
    && stationSpinCap('major', 3) === 78 && stationSpinCap('regional', 3) === 58 && stationSpinCap('college', 3) === 42 && stationSpinCap('niche', 3) === 36
    && stationSpinCap('flagship', 0) === 20,
    { caps: [stationSpinCap('flagship', 3), stationSpinCap('flagship', 2), stationSpinCap('regional', 3), stationSpinCap('college', 3)] });
  const r1 = recurrentSpinsFor('flagship', 0), r2 = recurrentSpinsFor('flagship', 1), r3 = recurrentSpinsFor('college', 0);
  check('Recurrent 回放每次约 6–18 次/周（旗舰高于校园）', r1 >= 4 && r2 <= 18 && r2 > r1 && r3 >= 4 && r3 < r2, { r1, r2, r3 });
  check('Recurrent 判定（Mediabase 式近似）：满 20 周 + 连续 3 周下滑 + 跌破峰值 60%；未满周数 / 下滑不足 / 未跌破 / 已是 Recurrent / NaN 均不触发',
    !shouldMoveToRecurrent({ weeksOn: 19, downWeeks: 3, spins: 10, peakSpins: 60 })
    && !shouldMoveToRecurrent({ weeksOn: 20, downWeeks: 2, spins: 10, peakSpins: 60 })
    && !shouldMoveToRecurrent({ weeksOn: 20, downWeeks: 3, spins: 50, peakSpins: 60 })
    && shouldMoveToRecurrent({ weeksOn: 20, downWeeks: 3, spins: 30, peakSpins: 60 })
    && shouldMoveToRecurrent({ weeksOn: 22, downWeeks: 4, spins: 8, peakSpins: 45 })
    && !shouldMoveToRecurrent({ weeksOn: 25, downWeeks: 4, spins: 5, peakSpins: 40, recurrent: true })
    && !shouldMoveToRecurrent({ weeksOn: NaN, downWeeks: NaN, spins: NaN, peakSpins: NaN })
    && RECURRENT_MIN_WEEKS === 20 && RECURRENT_DOWN_WEEKS === 3,
    { a: shouldMoveToRecurrent({ weeksOn: 20, downWeeks: 3, spins: 30, peakSpins: 60 }) });
  check('Recurrent 停播：momentum <0.06 或 Callout <38；正常不回退；格式榜 Recurrent 规则 Pop 20/15、Country 20/10、Dance/Gospel/Jazz 10、未知默认 15',
    shouldDropRecurrent(0.05, 60) && shouldDropRecurrent(0.3, 37) && !shouldDropRecurrent(0.3, 55) && !shouldDropRecurrent(NaN, 55)
    && formatRecurrentRule('pop').belowPos === 15 && formatRecurrentRule('country').belowPos === 10 && formatRecurrentRule('country').weeks === 20
    && formatRecurrentRule('dance').belowPos === 10 && formatRecurrentRule('gospel').belowPos === 10 && formatRecurrentRule('jazz').belowPos === 10 && formatRecurrentRule('nope').belowPos === 15
    && Object.keys(FORMAT_RECURRENT_RULES).length === 9,
    { pop: formatRecurrentRule('pop'), country: formatRecurrentRule('country') });
  const hi = calloutResearch({ quality: 86, hook: 84, weeksSinceRelease: 1, radioMomentum: 0.8 });
  const lo = calloutResearch({ quality: 50, hook: 48, weeksSinceRelease: 1, radioMomentum: 0.2 });
  const old = calloutResearch({ quality: 86, hook: 84, weeksSinceRelease: 36, radioMomentum: 0.8 });
  const first = calloutResearch({ quality: 86, hook: 84, weeksSinceRelease: 0, radioMomentum: 0.8 });
  const badC = calloutResearch({ quality: NaN, hook: -50, weeksSinceRelease: NaN, radioMomentum: NaN, ferment: NaN });
  check('Callout 四维：高质歌 Favorite/Positive/Net 高于低质歌、Negative 低于低质歌；高质歌 Net 为正、低质歌为负；测试周数 = 发行周 +1',
    hi.favorite > lo.favorite && hi.positive > lo.positive && hi.negative < lo.negative && hi.net > lo.net && hi.net > 20 && lo.net < 0
    && hi.testedWeeks === 2 && first.testedWeeks === 1 && hi.note.includes('Callout'),
    { hi, lo: { fav: lo.favorite, pos: lo.positive, neg: lo.negative, burn: lo.burn, net: lo.net } });
  check('Burn（听腻）随时在电台时长累积：老歌 Burn 高于新歌并触发「听腻」提示；输出均有限 0–100；NaN 安全',
    old.burn > hi.burn && old.burn > first.burn + 20 && old.burn >= 30 && old.note.includes('Burn') && hi.burn >= 3 && hi.favorite <= 24 && lo.net >= -46
    && Number.isFinite(badC.net) && badC.favorite >= 1 && badC.burn >= 3,
    { firstBurn: first.burn, nowBurn: hi.burn, oldBurn: old.burn, oldNote: old.note });
  check('发酵等级：<10 冷启动 / 10 萌芽 / 30 升温 / 55 破圈 / 75 爆款发酵；NaN 冷启动', fermentLevel(0).id === 'cold' && fermentLevel(9.9).id === 'cold' && fermentLevel(10).id === 'sprout'
    && fermentLevel(30).id === 'warm' && fermentLevel(55).id === 'breakout' && fermentLevel(75).id === 'sensation' && fermentLevel(NaN).id === 'cold' && FERMENT_LEVELS.length === 5 && FERMENT_MATURE_THRESHOLD === 70,
    { l: [0, 15, 40, 60, 80].map((x) => fermentLevel(x).label) });
}

/* ============================== 4) 电台发酵 ============================== */
{
  const fresh = radioFermentStep({ prev: 0, activeStations: 2, totalStations: 51, addsThisWeek: 1, momentum: 0.2, calloutNet: 10, weeksSinceRelease: 1 });
  const planned = radioFermentStep({ prev: 0, activeStations: 2, totalStations: 51, addsThisWeek: 1, momentum: 0.2, calloutNet: 10, weeksSinceRelease: 1, planActive: true });
  const decay = radioFermentStep({ prev: 50, activeStations: 1, totalStations: 51, addsThisWeek: 0, momentum: 0, calloutNet: -20, weeksSinceRelease: 30 });
  const banned = radioFermentStep({ prev: 60, activeStations: 10, totalStations: 51, addsThisWeek: 5, momentum: 0.8, weeksSinceRelease: 5, banned: true });
  const strong = radioFermentStep({ prev: 65, activeStations: 20, totalStations: 51, addsThisWeek: 4, momentum: 0.8, calloutNet: 30, weeksSinceRelease: 5, planActive: true });
  const nan = radioFermentStep({ prev: NaN, activeStations: NaN, totalStations: NaN, addsThisWeek: NaN, momentum: NaN, weeksSinceRelease: NaN });
  check('电台发酵：新增加播/覆盖/正 Callout/momentum 推动上升（首周约 +7）；开启发酵计划后加播计分 ×3.2 且另有 +3.5 → 合计 +4.3（约 11.6）',
    fresh.value > 5 && fresh.value < 12 && near(planned.value - fresh.value, 4.3, 0.11) && fresh.delta === fresh.value && fresh.factors.length >= 3 && fresh.factors.some((x) => x.includes('自然衰减')),
    { fresh: fresh.value, planned: planned.value, factors: fresh.factors });
  check('电台发酵：无新增加播 + 负 Callout + 低 moment 时自然衰减（50 → 约 41）；封杀直接 ×0.5（60 → 30）；NaN 安全为有限值',
    decay.value < 50 && decay.value > 35 && decay.delta < -8 && banned.value === 30 && Number.isFinite(nan.value) && nan.value >= 0,
    { decay: decay.value, banned: banned.value, nan: nan.value });
  check('电台发酵：强加播/覆盖/正 Callout 推动破圈（prev<70 → ≥70 → matured=true）；发酵效果随值提升（×1.32 播放 / ×1.85 加播 / +8pp 升档），发酵计划额外 +0.35 加播 / +0.08 播放',
    strong.value >= 70 && strong.matured === true && (strong.level.id === 'breakout' || strong.level.id === 'sensation') && near(strong.value, Math.min(100, 65 * 0.84 + (4 * 3.2 + 1.6 + (20 / 51) * 5 + Math.min(8, 20 * 0.32) + 30 * 0.16 + 0.8 * 4.5 + 3.5)), 0.11)
    && near(radioFermentEffects(100, false).spinMult, 1.32) && near(radioFermentEffects(100, false).addMult, 1.85) && near(radioFermentEffects(100, false).upgradeBonus, 0.08)
    && near(radioFermentEffects(100, true).addMult, 2.2) && radioFermentEffects(NaN, false).spinMult === 1,
    { strong: strong.value, level: strong.level.label, eff: radioFermentEffects(100, true) });
  const week0 = radioFermentStep({ prev: 0, activeStations: 1, totalStations: 51, addsThisWeek: 0, momentum: 0.05, weeksSinceRelease: 0 });
  check('电台发酵起步低：无加播仅 1 台在播时首周仅约 2–4（不会凭空滚大）', week0.value > 0 && week0.value < 6, week0.value);
}

/* ============================== 5) 流媒体发酵与周加成联动 ============================== */
{
  let strongPrev = 0, weakPrev = 0;
  let strongStreams = 10_000_000, weakStreams = 2_000_000, prevStrong = 0, prevWeak = 0;
  for (let wk = 0; wk < 8; wk++) {
    const sf = streamingFermentStep({
      prev: strongPrev, weeksSinceRelease: wk, weekStreams: strongStreams, prevWeekStreams: wk > 0 ? prevStrong : undefined,
      saveRate: 0.38, quality: 86, hook: 84, editorialActive: wk < 4, editorialTier: 'new_music_friday',
      tiktokOn: wk >= 2, viralActive: wk === 4,
    });
    strongPrev = sf.value;
    prevStrong = strongStreams; strongStreams *= 0.9;
    const wf = streamingFermentStep({
      prev: weakPrev, weeksSinceRelease: wk, weekStreams: weakStreams, prevWeekStreams: wk > 0 ? prevWeak : undefined,
      saveRate: 0.07, quality: 52, hook: 50,
    });
    weakPrev = wf.value;
    prevWeak = weakStreams; weakStreams *= 0.72;
  }
  const decayed = streamingFermentStep({ prev: 60, weeksSinceRelease: 20, weekStreams: 1_000_000, prevWeekStreams: 1_500_000, saveRate: 0.1, quality: 60, hook: 60 });
  const matured = streamingFermentStep({ prev: 66, weeksSinceRelease: 3, weekStreams: 12_000_000, prevWeekStreams: 10_000_000, saveRate: 0.4, quality: 90, hook: 88, editorialActive: true, editorialTier: 'flagship', discoveryMode: true, tiktokOn: true, viralActive: true });
  const nanF = streamingFermentStep({ prev: NaN, weeksSinceRelease: NaN, weekStreams: NaN, saveRate: NaN, quality: NaN, hook: NaN });
  check('流媒体发酵：优质歌（收藏率 38% + 编辑歌单 + TikTok/病毒扩散）8 周滚到 40+；弱歌（52/50、收藏率 7%、播放下滑）停在低位；NaN 安全',
    strongPrev > 40 && strongPrev <= 100 && weakPrev < 8 && Number.isFinite(nanF.value) && nanF.value >= 0,
    { strongPrev, weakPrev, nan: nanF.value });
  check('流媒体发酵：无新支持且周环比下滑 33% 时自然回落（60 → <55）；强扩散时跨过 70 → matured=true',
    decayed.value < 60 && decayed.value > 35 && decayed.delta < 0 && matured.value >= 70 && matured.matured === true,
    { decayed: decayed.value, matured: matured.value });
  const fx0 = streamingFermentEffects(0), fx45 = streamingFermentEffects(45), fx75 = streamingFermentEffects(75);
  check('流媒体发酵效果：0 → +0% / 8 周 / 12% 门槛 / +0pp；45 → +7.2% / 12 周 / 12% / +0.9pp；75 → +12% / 16 周 / 10% / +1.5pp',
    near(fx0.streamLift, 0) && fx0.discoverMaxWeeks === 8 && fx0.saveRateThreshold === 0.12 && fx0.radioPickupBonus === 0
    && near(fx45.streamLift, 0.072) && fx45.discoverMaxWeeks === 12 && fx45.saveRateThreshold === 0.12 && near(fx45.radioPickupBonus, 0.009)
    && near(fx75.streamLift, 0.12) && fx75.discoverMaxWeeks === 16 && fx75.saveRateThreshold === 0.10 && near(fx75.radioPickupBonus, 0.015),
    { fx45, fx75 });
  const kick = { year: 2020, kind: 'single' as const, quality: 86, hook: 84, fans: 2_000_000, diehardRatio: 0.2, streaming: true };
  const basePitch = { pitchedAbsWeek: 1, pitchEarly: true, tier: 'genre' as const, strength: 1 };
  const f75 = weekDiscoveryBoost({ ...kick, wk: 10, discovery: { ...basePitch, ferment: 75 } });
  const f0 = weekDiscoveryBoost({ ...kick, wk: 10, discovery: { ...basePitch, ferment: 0 } });
  const d30 = weekDiscoveryBoost({ ...kick, wk: 30, discovery: { ...basePitch, ferment: 75 } });
  const d30no = weekDiscoveryBoost({ ...kick, wk: 30, discovery: { ...basePitch, ferment: 0 } });
  check('周加成联动（一）：发酵 75 在 wk10 仍有 Discover Weekly（基础 8 周后归零），wk30 仍有 Daily Mix 长尾（基础 26 周后归零），且发酵本身加 +12% 播放、合计包含 ferment',
    f75.discoverWeekly > 0 && f0.discoverWeekly === 0 && d30.dailyMix > 0 && d30no.dailyMix === 0
    && near(f75.ferment, 0.12) && f75.total > f0.total && near(f75.total, f75.editorial + f75.radar + f75.discoverWeekly + f75.dailyMix + f75.discoveryMode + f75.ferment),
    { f75, f0: { dw: f0.discoverWeekly, total: f0.total }, d30: d30.dailyMix, d30no: d30no.dailyMix });
  const lowSaveQuality = 59, lowSaveHook = 58;
  const sr = estimateSaveRate(lowSaveQuality, lowSaveHook);
  const lowKick = { ...kick, quality: lowSaveQuality, hook: lowSaveHook };
  const lowBase = weekDiscoveryBoost({ ...lowKick, wk: 2, discovery: { ...basePitch, ferment: 0 } });
  const lowFerm = weekDiscoveryBoost({ ...lowKick, wk: 2, discovery: { ...basePitch, ferment: 50 } });
  check('周加成联动（二）：收藏率约 11%（低于基础 12% 门槛）时，基础不触发 Discover Weekly；发酵 ≥50 将门槛降至 10% → 触发',
    sr < SAVE_RATE_DISCOVER_THRESHOLD && sr >= 0.10 && lowBase.discoverWeekly === 0 && lowFerm.discoverWeekly > 0,
    { sr, lowBase: lowBase.discoverWeekly, lowFerm: lowFerm.discoverWeekly });
}

/* ============================== 6) 实战集成（2020 单曲） ============================== */
{
  const d = newGame({ companyName: 'r71', color: '#333333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 7101 });
  d.label.cash = 30_000_000;
  advanceWeek(d);
  const cand = d.scoutPool[0];
  const terms = demandForType(cand, 'full360');
  const sr = signArtistAction(d, cand.id, { ...terms, advance: 0 });
  if (!sr.ok) { // advance 0 可能被拒：回退默认条款
    signArtistAction(d, cand.id, { ...terms });
  }
  const a = d.artists[0];
  a.fame = 68; a.fans = 2_200_000; a.diehardFans = 450_000; a.energy = 92; a.stress = 8; a.happiness = 65; a.genre = 'pop'; a.policy = 'manual'; a.autoProduce = false;
  a.stats = { ...a.stats, writing: 76, vocal: 78, charm: 76, stage: 72 };
  d.automation.masterAutopilot = true;
  const prod = d.producers.find((p) => p.genres.includes('pop')) ?? d.producers[0];
  const created = createProjectAction(d, { artistId: a.id, type: 'single', genre: 'pop', theme: '爱情', producerId: prod.id, studioTier: 1, ghostWriter: false, approach: 'standard', explicitPlan: 'clean', autoRelease: false } as never);
  const proj = d.projects.find((p) => p.id === created.projectId)!;
  let guard = 0; while (proj.status === 'recording' && guard++ < 20) advanceWeek(d);
  const relRes = releaseSingleAction(d, proj.id, proj.tracks[0].id, { salesPlan: 'wide', streaming: true, campaignAuto: true } as never);
  const rel = d.releases.find((r) => r.id === relRes.releaseId)!;
  for (let i = 0; i < 4 && !rel.launched; i++) advanceWeek(d);
  for (const e of [...d.pendingEvents]) { const ch = e.choices.find((c: any) => c.recommended) ?? e.choices[0]; resolveEventChoiceAction(d, e.id, (ch as any).id); }
  check('实战：2020 单曲正式发行并完成首周结算（流媒体>0、电台听众>0、无 NaN）', rel.launched && rel.metrics.streamsTotal > 0 && rel.metrics.airplay > 0 && Number.isFinite(rel.metrics.revenue) && rel.metrics.revenue > 0,
    { launched: rel.launched, streams: Math.round(rel.metrics.streamsTotal), airplay: rel.metrics.airplay, rev: Math.round(rel.metrics.revenue) });

  const m = rel.metrics;
  const expProfit = m.revenue - m.manufacturingCost - m.promoCost - m.royaltyCost - (m.distributionCost ?? 0) - (m.overheadCost ?? 0);
  check('实战成本（r71）：发行/履约/代收 >0、厂牌运营分摊 = 收入×8%、利润已扣除两项新成本且与分项对平；版税占比提升（词曲池 14%）',
    (m.distributionCost ?? 0) > 0 && (m.overheadCost ?? 0) > 0 && near(m.overheadCost ?? 0, m.revenue * LABEL_OVERHEAD_RATE, 1) && near(m.profit, expProfit, 1)
    && near(m.profit / Math.max(1, m.revenue), expProfit / Math.max(1, m.revenue), 1e-6) && m.royaltyCost / Math.max(1, m.revenue) > 0.18
    && m.profit < m.revenue - m.manufacturingCost - m.promoCost - m.royaltyCost,
    { rev: Math.round(m.revenue), dist: Math.round(m.distributionCost ?? 0), overhead: Math.round(m.overheadCost ?? 0), roy: Math.round(m.royaltyCost), profit: Math.round(m.profit), margin: +(m.profit / m.revenue * 100).toFixed(1) });

  const lastFin = d.finance.history[d.finance.history.length - 1];
  const finLine = lastFin?.lines;
  const yLedger = d.finance.yearly?.[d.finance.yearly.length - 1];
  check('实战财务台账：周报细项含 distribution / overhead 且成本分项之和与总成本对平（误差 ≤ 5）',
    !!finLine && (finLine.distribution ?? 0) >= 0 && (finLine.overhead ?? 0) >= 0 && !!yLedger && Math.abs(lineTotals(yLedger.lines).costSum - yLedger.costs) <= 5,
    { finDist: finLine?.distribution, finOverhead: finLine?.overhead, yDiff: yLedger ? Math.round(lineTotals(yLedger.lines).costSum - yLedger.costs) : null });

  const ur = rel.usRadio!;
  check('实战 Callout & 电台发酵首周：Callout 报告字段齐全（Favorite/Positive/Negative/Burn/Net/测试周）；电台发酵值已生成并记录新闻/历史字段',
    !!ur.callout && ur.callout.testedWeeks >= 1 && ur.callout.favorite >= 1 && ur.callout.positive > 0 && ur.callout.negative > 0 && ur.callout.burn >= 3
    && Number.isFinite(ur.callout.net) && ur.ferment != null && ur.ferment >= 0 && (ur.fermentPeak ?? 0) >= ur.ferment && ur.currentWeek?.ferment === ur.ferment,
    { callout: ur.callout, ferment: ur.ferment, peak: ur.fermentPeak });

  const universe = usRadioStationUniverse(d);
  let activeCount = 0, capOk = true, tierOk = true, badSpins = 0;
  for (const st of universe) {
    const p = stationPerfOf(rel, st.id);
    if (p.status !== 2 && p.status !== 3) continue;
    activeCount++;
    if (p.recurrent) { if (p.spins > 18) capOk = false; if (p.spinTier !== 'recurrent') tierOk = false; continue; }
    const cap = stationSpinCap(st.tier, p.status);
    if (p.spins > cap) { capOk = false; badSpins++; }
    if (!p.spinTier || p.spinTier !== spinTierOf(p.spins)) tierOk = false;
  }
  check('实战旋转档位与真实播放上限：在播台 spins ≤ 各档位上限（旗舰 Power ≤90 / 普通 ≤52），spinTier 与 spins 一致',
    activeCount > 0 && capOk && tierOk && badSpins === 0,
    { activeCount, capOk, tierOk, badSpins });

  const fa = d.formatAirplay;
  const fmtStatus = releaseFormatChartStatus(d, rel.id);
  const popChart = fa?.charts.find((c) => c.id === 'pop');
  const rivalRows = popChart?.rows.filter((r) => !r.isPlayer).length ?? 0;
  const statKeys = fa ? Object.keys(fa.stats).length : 0;
  check('实战格式电台榜（r71）：9 张格式榜生成（Pop/Country/Rhythmic/Rock/Adult/Latin/Dance/Gospel/Jazz）；旗下单曲在榜（名次/峰值/听众 >0）；同榜有对手作品；统计表已建立',
    !!fa && fa.charts.length === 9 && FORMAT_CHART_DEFS.length === 9 && !!FORMAT_CHART_DEF_MAP.pop && formatChartIdForStationFormat('Top 40 流行电台') === 'pop'
    && fmtStatus.length >= 1 && fmtStatus.some((f) => f.pos >= 1 || f.recurrent)
    && !!popChart && popChart.rows.length > 0 && rivalRows > 0 && statKeys > 0 && playerFormatBreakdown(d, rel).length >= 1
    && fa.charts.some((c) => c.rows.some((r) => r.isPlayer && r.releaseId === rel.id && r.pos >= 1 && r.audienceM > 0 && r.peak >= r.pos && r.weeks >= 1)),
    { charts: fa?.charts.length, status: fmtStatus, popRows: popChart?.rows.length, rivalRows, statKeys, breakdown: playerFormatBreakdown(d, rel) });

  const sf0 = rel.discovery?.ferment ?? 0;
  check('实战流媒体发酵：发行后写入 ferment（0–100）与峰值/里程碑字段安全，未开启流媒体前不产生 NaN',
    rel.discovery != null && Number.isFinite(sf0) && sf0 >= 0 && sf0 <= 100 && (rel.discovery.fermentPeak ?? 0) >= 0,
    { ferment: sf0, peak: rel.discovery?.fermentPeak, tier: rel.discovery?.tier, playlist: rel.discovery?.playlist });

  // 电台发酵计划：开启 → 推进周扣宣传费 & 发酵/进度推进 → 停止
  const stBefore = radioFermentStatus(d, rel);
  const weekly = radioFermentWeeklyCost(d, rel);
  const totalCost0 = rel.totalCost;
  const onRes = setRadioFermentPlanAction(d, rel.id, true);
  const planNow = rel.usRadio?.fermentPlan;
  check('电台发酵计划开启：状态可开启、每周费用合理（$5k–$12k 区间）、计划写入（最多 12 周、从 0 周开始）；单曲已上线',
    stBefore.ok && weekly >= 5000 && weekly <= 12000 && onRes.ok === true && !!planNow && planNow.maxWeeks === RADIO_FERMENT_MAX_WEEKS && planNow.maxWeeks === 12 && planNow.weeksPaid === 0 && planNow.weeklyCost === weekly,
    { stBefore: { ok: stBefore.ok, cost: stBefore.weeklyCost, ferment: stBefore.ferment }, onRes, planNow });
  advanceWeek(d);
  for (const e of [...d.pendingEvents]) { const ch = e.choices.find((c: any) => c.recommended) ?? e.choices[0]; resolveEventChoiceAction(d, e.id, (ch as any).id); }
  const histLast = rel.usRadio?.history?.[rel.usRadio.history.length - 1];
  const planAfter = rel.usRadio?.fermentPlan;
  check('电台发酵计划推进一周：本周宣传成本已扣（history.fermentCost = 周费）、计划进度 +1（或满 12 周清空）、作品总成本增加 ≥ 周费、发酵/流媒体发酵更新',
    histLast?.fermentCost === weekly && (planAfter ? planAfter.weeksPaid >= 1 : true) && rel.totalCost >= totalCost0 + weekly - 1
    && Number.isFinite(rel.usRadio?.ferment) && (rel.usRadio?.ferment ?? 0) >= 0 && Number.isFinite(rel.discovery?.ferment) && (rel.discovery?.ferment ?? 0) >= 0,
    { fermentCost: histLast?.fermentCost, plan: planAfter, ferment: rel.usRadio?.ferment, streamFerment: rel.discovery?.ferment, costDelta: Math.round(rel.totalCost - totalCost0) });
  const offRes = setRadioFermentPlanAction(d, rel.id, false);
  const offAgain = setRadioFermentPlanAction(d, rel.id, false);
  check('电台发酵计划可停止（清空计划；重复停止幂等成功）', offRes.ok && !rel.usRadio?.fermentPlan && offAgain.ok, { offRes, offAgain });

  // 价格带钳制在实战里的表现：把已上线作品价格改超高无效（上线锁定），用纯函数再验证一次实时定价
  const sug = suggestedUnitPrice('cdAlbum', 2020, 1);
  check('实战建议价同口径：CD 专辑 2020 约 $13.6–14.0（旧 r58 $12–13 区间已按现实物价抬升）', sug >= 13.5 && sug <= 14.2, { sug });
}

console.log(`\n==== r71 结果：${oks} PASS / ${fails} FAIL ====`);
if (fails > 0) process.exit(1);
