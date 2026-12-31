/* 主循环：新游戏、每周推进（回归企划执行、自动化、艺人周、项目、发行、巡演、周边、商务、榜单、财务、事件、年终盛典） */
import {
  Artist, ArtistAssignment, BookingOffer, Difficulty, EraSinglePlan, FinanceReport, GameState, GenreId, PendingEvent, Project, ProjectType, RadioOffer,
  Release, SalesPlan, StaffCandidate, Tour,
} from './types';
import { Rng, clamp, makeRng, round, stateRng } from './rng';
import {
  availableFormats, dollarScale, eraForYear, nextEra, refsFor, specialAvailable, SPECIAL_MAP, ERAS, formulaFor, albumModeFor, allTimeCoefficient, singleEquivalentUnits, streamMixFor,
} from './eras';
import { GENRES, GENRE_MAP, genreAffinity, genreFamilyOf, genreFit, genreMatches } from './genres';
import { APPROACH_MAP, DIFFICULTY_DEFS, OFFICES, ROLES, STUDIO_TIERS, THEMES, THEME_MAP } from './content';
import {
  addFans, agingDecayWeekly, beginWeeklyFanAccum, bumpRadioRep, computeRenewalTerms, customArtistCandidate, demandForType, evaluateOffer, flushWeeklyFanAccum, generateScoutCandidate, queueFans, radioRepOf, recomputeBandStats, statAvg,
} from './artists';
import {
  addCondition, conditionMods, driftMembers, effectiveStats, hasCondition, removeCondition, TREATMENT_MAP, weeklyConditions,
} from './conditions';
import {
  computeUpfrontCost, createProject, defaultTrackCount, estimateQuality, finalizeProject, finishOpenProject, imprintMatch, imprintNameOf, makeProducers, pickLeadTrack,
  producerFee, projectWeeklyBill, projectWeeks, rollOpenEndedTrack, unsingledTracks, isTrackSingled, type CreateProjectParams,
} from './projects';
import { albumCommitmentOf, albumWaiverPrice, applyIndenturedMoraleDrain, contractRecordingBlocker, recoupAdvanceFromAncillary } from './contracts';
import { weeklyVocalDrift } from './vocal';
import { makeSongwriters, ensureSongwriters } from './credits';
import {
  applyAwardEffects, buildDecadeArchive, buildYearArchive, checkReinventionOnRelease, computeWeeklyCharts,
} from './charts';
import {
  applySalesBoost, applyStreamBoost, buildAlbumBreakdown, campaignEffects, collectWorld, computeAlbumChart, createAlbumRelease, createCompilationRelease,
  createEditionRelease, createSingleRelease, defaultFormats, defaultPromoStaffSkill, defaultSingleSalesPlan, emptyMetrics, financeDiscount, findArtistById, findProjectById,
  findReleaseById, isTouringNow, launchRelease, news, processReleaseWeek, startOrUpdateCycle, updateCycles, suggestCampaign, competingPressure, companyLifetimeUnits,
  promoTierOf, type PromoTier,
  type ReleaseConfig, type WeekCtx, type WorldAgg,
  physicalCostMult, suggestedUnitPrice, unitCostFor, priceElasticityFactor, certLevelFromUnits, certLabelFromLevel, releaseAvgHook, PUB_RATE,
  RELEASE_PROMO_WINDOW_WEEKS, releasePromoBlocker,
} from './releases';
import { computeRivalPoints, ensureRivalsUpgraded, initRivals, refreshRivals, rivalArtistName, rivalLabelOf } from './rivals';
import { applyEffects, autoResolveEvents, resolveEventChoice, triggerWeeklyEvents } from './events';
import { archiveRegionYear, processRegionCharts, processRegionOps } from './regioncharts';
import { archiveCriticsYear } from './revieweco';
import { archiveUSYear } from './chartarchive';
import { processDiscounts } from './discounts';
import { refundOrphanRadioPlans } from './radiopromo';
import { buildFormatAirplayState } from './radiocharts';
import { RADIO_FORMAT_PROFILES, mergeRadioTaste, availableRadioProfiles } from './radioformats';
import { processChartTools } from './charttools';
import { processAiMusicWeek } from './aimusic';
import { processSuperfanWeek } from './superfans';
import { ensureYearEndSystem, freezeYearEndSnapshot } from './charts';
import { ensureCatalogState, processCatalogWeek } from './catalog';
import { autoAcceptEndorsements, ensureEndorsementState, processEndorsements, refreshEndorsementOffers } from './endorsements';
import { autoAcceptSyncBriefs, ensureSyncBusiness, generateSyncBriefs, processSyncLicenses } from './sync';
import { ensureFanOpsState, processFanOps } from './fanops';
import { processMarketPlays } from './marketplays';
import { processPressing } from './pressing';
import { accrueLoanWeek } from './loans';
import { createCommunityState, postAwardsCeremonyThread, postAwardsLonglistThread, postAwardsNominationThread, prepareCommunityPredictions, processCommunityWeek } from './community';
import { ensureAwardsLonglists, ensureAwardsSeason, publishAwardsLonglistNews, publishAwardsSeasonNews } from './awards';
import { compactStateWeekly } from './perf';
import { recordFinanceWeekly } from './finreport';
import { applyPersonaToArtist, personaName } from './artistplus';
import { processIdolShow, processManufacturing } from './companyplus';
import { effectiveAcquiredIncome, processAcquisitions } from './acquisition';
import { ensureAlumniLife, processAlumniWeek } from './alumni';
import { clampRegionCumUnits, regionBranchWeeklyCost, suggestOverseasRegions } from './global';
import { projectGenres, trackGenreOf } from './trackmeta';
import { applySpecial, putSingleOnSale, SPECIAL_KINDS, suspendSingleSale } from './specials';
import { gaffeProne, refreshArtistStatuses } from './status';
import { AGENT_STYLES, BOSS_AGENT_CAP, agentOf, feeFor, generateStaffCandidates, officeDef, rentFor, salaryFor, staffToMember, starsText, upgradeCostFor } from './staff';
import { roleEnabled, roleStaff } from './roles';
import { createTour, defaultTourParams, forecastTour, isArtistTouring, processTours, suggestedTicketPrice, TOUR_TIERS, tourTierAvailable, canCompanyTour } from './tours';
import { processArtistTraining } from './training';
import { applySyncOffer, autoMerchPass, catalogValue, createMerchLine, generateSyncOffers, MERCH_MAP, merchShareFor, processMerch, sellCatalog } from './extras';
import { randomCover, randomLook } from './avatar';
import { processCatalogRevival } from './catalogrevival'; // r1018：ATRL 案例扩充——旧作翻红 / 老歌回潮
import { applyStaffStarGrowth, staffFanEconomyPass } from './staffautopilot'; // r1020：员工自动公关/粉丝运营 + 司龄涨星
import { isDelegated, ensureArtistDelegation, labelHeadOfArtist, applyDelegationPreset } from './delegation';
import { ensureImprintAnnualPlans, ensureImprintAnnualPlanFor, planContextForArtist, nextOpenPlanSlot, planSlotForProject, planWeekAbs, planSlotAbsWeek, planYearStartAbs } from './labelplan';
import { labelSelfSigningPass } from './labelsigning';
import { buildFinanceMeeting } from './financemeeting'; // r1020：年度财务大会
import { takeoverAllManualArtists } from './staffhandover'; // r1021：员工代管默认交接
import { genAlbumTitle, genBandName, genCreatorName, genPersonName, genRadioStation, genSongTitle, genStaffName } from './names';

/* ------------------------------- 财务报告工具 ------------------------------- */

/* 可选性能剖析（仅当 globalThis.__ENCORE_PROF__ 为对象时累计各阶段耗时，正常游玩零开销） */
function profStart(): number { return typeof (globalThis as any).__ENCORE_PROF__ === 'object' && (globalThis as any).__ENCORE_PROF__ !== null ? performance.now() : 0; }
function profMark(name: string, t0: number): void { if (t0) { const pr = (globalThis as any).__ENCORE_PROF__; pr[name] = (pr[name] ?? 0) + (performance.now() - t0); } }

export function emptyFinanceReport(year: number, week: number, absWeek: number, cashStart: number): FinanceReport {
  return {
    absWeek, year, week, revenueTotal: 0, salesRevenue: 0, streamingRevenue: 0, bookingRevenue: 0, radioAdRevenue: 0, sponsorRevenue: 0, fanRevenue: 0, costTotal: 0,
    manufacturing: 0, royalties: 0, promotion: 0, production: 0, salaries: 0, rent: 0, interest: 0, loanPrincipal: 0, otherCosts: 0, distributionCost: 0, overheadCost: 0, net: 0,
    cashStart, cashEnd: cashStart, channelCuts: 0, preWeekRevenue: 0, preWeekCosts: 0, byRelease: [], notes: [],
    divisions: { management: { revenue: 0, costs: 0, profit: 0 }, label: { revenue: 0, costs: 0, profit: 0 }, corporate: { revenue: 0, costs: 0, profit: 0 } },
  };
}

export function dateLabel(year: number, week: number): string {
  return `${year} 年 · 第 ${week} 周`;
}

/* ------------------------------- 新游戏 ------------------------------- */

export interface NewGameOptions {
  companyName: string;
  color: string;
  logo: number;
  startYear: number;
  difficulty: Difficulty;
  seed?: number;
}

export const COMPANY_COLORS = ['#b3322b', '#2d466e', '#1f7a75', '#6d3f99', '#c0392b', '#d39a2c', '#b8326a', '#2f8f5b'];

export function newGame(opts: NewGameOptions): GameState {
  const seed = (opts.seed ?? Math.floor(Math.random() * 2 ** 31)) >>> 0 || 1;
  const year = clamp(Math.round(opts.startYear), 1950, 2020);
  const diff = DIFFICULTY_DEFS[opts.difficulty] ?? DIFFICULTY_DEFS.normal;
  const scale0 = dollarScale(year);
  const initialCash = Math.round((500000 * scale0 * diff.cashMult) / 1000) * 1000;
  const era = eraForYear(year);
  const rng = makeRng(seed ^ 0x9e3779b9);

  const s: GameState = {
    version: 3, saveId: `sv${Date.now().toString(36)}`, createdAt: Date.now(), seed, rngState: seed, difficulty: opts.difficulty, sandbox: opts.difficulty === 'sandbox',
    startYear: year,
    label: {
      name: opts.companyName.trim() || '星光唱片', color: opts.color, logo: opts.logo, fame: 8, cash: initialCash, totalRevenue: 0, totalCosts: 0,
      totalUnits: 0, totalNo1: 0, peakCash: initialCash,
    },
    date: { year, week: 1, absWeek: 0 }, seq: 1000,
    imprints: [{ id: 'imp_main', name: opts.companyName.trim() || '星光唱片', color: opts.color, archetype: '综合厂牌', desc: '公司的主厂牌，覆盖所有流派，没有流派限制。', specialties: [], isMain: true, createdYear: year, headStaffId: null }],
    artists: [], alumni: [], projects: [], releases: [], producers: [], producersRefreshAbsWeek: 104,
    staffCandidates: [], staff: [], officeLevel: 0,
    bookings: { offers: [], autoAcceptedThisWeek: 0 },
    radioMarket: { offers: [], owned: [], nextOfferAbsWeek: 0 },
    tours: [], merch: [], syncOffers: [], historyEvents: [],
    scoutPool: [], scoutRefreshAbsWeek: 0,
    rivals: { labels: [], artists: [], activeSingles: [], activeAlbums: [], season: 0 },
    reviews: [], news: [], pendingEvents: [], resolvedEvents: [], worldMods: [],
    automation: {
      masterAutopilot: false, managerEnabled: true, bookingEnabled: true, liveEnabled: true, promoEnabled: true, productionEnabled: true, releaseEnabled: true, financeEnabled: true,
      weeklyPromoBudget: Math.round(40000 * scale0), autoProduceBudget: Math.round(150000 * scale0), autoRenew: false, autoFollowUps: true, defaultProducePlan: 'single',
      bookingMinWeeklyFee: Math.round(15000 * scale0), autoTour: true, eraAutoMode: true, staffAutoV: 2,
    },
    charts: { lastSingles: [], lastAlbums: [], lastWeekAbs: -1, weeklyArchive: [], years: {}, decades: {}, yearEndSnapshots: {}, yearEndV2: true },
    accumulators: { year, decade: Math.floor(year / 10) * 10, singles: {}, albums: {}, decadeSingles: {}, decadeAlbums: {}, chartYearStartAbsWeek: 0, chartYearWeeks: 0 },
    allTimeSingles: {}, records: {
      no1Singles: [], no1Albums: [], bestSinglePeak: null, bestAlbumPeak: null, awards: [], totalNo1WeeksSingles: 0, totalNo1WeeksAlbums: 0,
      top10Singles: 0, top10Albums: 0, chartedSingles: 0, chartedAlbums: 0,
    },
    finance: { lastWeek: null, history: [], ledger: { cash: initialCash, costs: 0, revenue: 0 } }, summaries: [], lastSeenEraId: era.id, lastSeenSummaryYear: null, eraTransitionPending: null,
    onboarding: { dismissed: false, step: 0 }, settings: { hints: true, autosave: true }, gameOver: null, initialCash,
    community: createCommunityState(),
  };
  const prng = stateRng(s);
  s.producers = makeProducers(s, prng);
  s.songwriters = makeSongwriters(s, prng);
  s.staffCandidates = generateStaffCandidates(s, prng, 4);
  for (let i = 0; i < 5; i++) s.scoutPool.push(generateScoutCandidate(s, prng, { labelFame: s.label.fame }));
  initRivals(s, prng);
  generateRadioOffers(s, prng, true);
  ensureCatalogState(s); // r82：初始化曲库市场首批标的
  ensureEndorsementState(s); // r84：初始化品牌代言与商务经纪
  ensureSyncBusiness(s); // r85：初始化正式音乐同步授权
  ensureFanOpsState(s); // r86：初始化粉圈打投作战室
  news(s, `🎉 ${s.label.name} 正式成立！`, 'era', `${year} 年的美国唱片业正处在「${era.name}」——${era.tagline}。你带着 $${initialCash.toLocaleString()} 启动资金和一间小车库，准备在这条充满金钱、绯闻与金曲的赛道上闯出名堂。`, 'world', '🎙️');
  news(s, `📋 本周榜单规则：${formulaSummary(year)}；${albumModeFor(year) === 'pure' ? '专辑榜按纯销量排名' : '专辑榜按消费量（实销+TEA+SEA）排名'}`, 'info', `${era.desc}`, 'world', '📊');
  return s;
}

function formulaSummary(year: number): string {
  return formulaFor(year).rows.map((r) => `${r.short} ${Number.isInteger(r.divisor) ? r.divisor : r.divisor.toFixed(1)}:1`).join(' · ');
}

/* ------------------------------- 广播电台收购邀约 ------------------------------- */

function generateRadioOffers(s: GameState, rng: Rng, force = false): void {
  if (!force && s.date.absWeek < s.radioMarket.nextOfferAbsWeek) return;
  const year = s.date.year;
  const scale = dollarScale(year);
  const tierDefs: { tier: 0 | 1 | 2; tierName: string; priceBase: number; desc: string }[] = [
    { tier: 0, tierName: '地方音乐电台', priceBase: 1800000, desc: '单城音乐电台：自有电台网络的起点，为旗下所有在宣作品提供电台听众保底与主动加播意愿。' },
    { tier: 1, tierName: '区域电台集团', priceBase: 18000000, desc: '覆盖多个州的中型电台集团，保底与加播加成更可观。' },
    { tier: 2, tierName: '全国广播集团', priceBase: 320000000, desc: '全国性广播巨头的控股权：昂贵得令人咋舌，但从此你的歌在电台里拥有天然主场。' },
  ];
  const offers: RadioOffer[] = [];
  const yearProfiles = availableRadioProfiles(year);
  const pickProfiles = yearProfiles.length >= 3 ? yearProfiles : RADIO_FORMAT_PROFILES;
  for (const t of tierDefs) {
    const region = rng.pick(['东海岸', '西海岸', '中西部', '南部', '大平原', '新英格兰', '五大湖', '阳光地带']);
    const call = `${rng.pick(['K', 'W'])}${rng.pick(['Q', 'Z', 'R', 'X', 'M', 'F'])}${rng.pick(['C', 'N', 'T', 'S', 'L', 'B'])}`;
    const price = Math.round((t.priceBase * scale * rng.range(0.88, 1.14)) / 50000) * 50000;
    let format = '', formatDesc = '', likes: string[] = [], dislikes: string[] = [];
    if (t.tier === 0) {
      const p = rng.pick(pickProfiles);
      format = p.name; likes = p.likes; dislikes = p.dislikes;
      formatDesc = `单城单频：${p.desc}（受众：${p.audience}）`;
    } else if (t.tier === 1) {
      const picks = rng.shuffle([...pickProfiles]).slice(0, 2);
      const tm = mergeRadioTaste(picks);
      format = `${picks[0].short} + ${picks[1].short} 区域集团`;
      likes = tm.likes; dislikes = tm.dislikes;
      formatDesc = `区域多频集团：由「${picks[0].name}」与「${picks[1].name}」等电台整合而成，覆盖多个州与主要都会区（受众：${picks[0].audience}、${picks[1].audience}）。`;
    } else {
      const picks = rng.shuffle([...pickProfiles]).slice(0, 3);
      const tm = mergeRadioTaste(picks);
      format = `${picks[0].short} / ${picks[1].short} / ${picks[2].short} 全国广播网`;
      likes = tm.likes; dislikes = tm.dislikes;
      formatDesc = `全国联播网：整合「${picks[0].name}」「${picks[1].name}」「${picks[2].name}」等频段，覆盖全美绝大多数电台市场。`;
    }
    offers.push({
      id: `ro${s.seq++}`, name: `${call} ${region}广播集团`, tier: t.tier, tierName: t.tierName, price,
      weeklyAdIncome: Math.round(price * 0.0022), dial: `${rng.int(88, 108)}.${rng.int(1, 9)} FM`, format, formatDesc, likes, dislikes,
      desc: `${t.desc}（每周广告净收入约 $${Math.round(price * 0.0022).toLocaleString()}；所有在宣作品电台听众 +${(t.tier + 1) * 6}%，电台 momentum 目标提升）`,
    });
  }
  s.radioMarket.offers = offers;
  s.radioMarket.nextOfferAbsWeek = s.date.absWeek + 26;
}

/* ------------------------------- 回归企划执行器 ------------------------------- */

function pickAutoTourTier(artist: Artist, year: number): keyof typeof TOUR_TIERS {
  const order: (keyof typeof TOUR_TIERS)[] = ['stadium', 'arena', 'theater', 'club'];
  for (const tier of order) {
    if (tourTierAvailable(tier, year, artist).ok) {
      // 确保就算需求不高，也不要选远超粉丝盘的大场：要求预估上座率 > 0.55 才自动选该档
      const fc = forecastTourSafe(artist, tier, year);
      if (tier === 'club' || fc.fill >= 0.55) return tier;
    }
  }
  return 'club';
}

function forecastTourSafe(artist: Artist, tier: keyof typeof TOUR_TIERS, year: number): { fill: number } {
  const def = TOUR_TIERS[tier];
  const tickets = suggestedTicketPrice(tier, year, artist, 2);
  const fameIdx = clamp(artist.fame / 100, 0, 1);
  const diehardIdx = clamp(Math.pow(Math.max(0, artist.diehardFans ?? 0) / 350000, 0.28), 0.04, 1.25);
  const base = (0.3 * fameIdx + 0.27 * diehardIdx + 0.13) * 0.9;
  void tickets;
  return { fill: clamp(base * def.tierFit, 0.03, 1.05) };
}

/** 巡演与周边总监：每周自动巡演——为开启自动方针、条件合适的全约 / 经纪约艺人挑合适档期与规格筹办一轮预期盈利的巡演（每周最多启动一轮） */
function autoTourPass(s: GameState, rng: Rng): void {
  if (!s.automation.autoTour || !roleEnabled(s, 'live')) return;
  const year = s.date.year;
  for (const artist of s.artists) {
    if (!canCompanyTour(artist) || artist.rehab) continue;
    if (!isDelegated(s, artist, 'tour') || artist.policy === 'recover') continue;
    if (artist.tourId || isTouringNow(s, artist)) continue;
    // r1023：全权厂牌艺人按年度规划的巡演窗口执行——最后一张计划作品未到档 / 巡演窗口未到不抢跑，一年一巡
    const planCtx = planContextForArtist(s, artist);
    if (planCtx) {
      if (!planCtx.item.tourPlan.enabled) continue;
      const tw = planCtx.item.tourPlan.targetWeek;
      if (tw != null && s.date.absWeek < planWeekAbs(s, planCtx.plan.year, tw)) continue;
      if (planCtx.item.slots.some((sl) => planSlotAbsWeek(s, planCtx.plan, sl) > s.date.absWeek)) continue;
      const yearStart = planYearStartAbs(s, planCtx.plan.year);
      if (s.tours.some((t) => t.artistId === artist.id && t.createdAbsWeek >= yearStart)) continue;
    }
    if (artist.energy < 42 || artist.stress > 78) continue;
    if (s.projects.some((p) => p.artistId === artist.id && p.status === 'recording' && !p.paused)) continue;
    if (s.projects.some((p) => p.artistId === artist.id && p.eraPlan?.tourPlan && !p.eraPlan.tourPlan.done)) continue;
    const lastEnd = artist.cooldowns?.['lastTourEndAbs'];
    if (lastEnd != null && s.date.absWeek - lastEnd < 78) continue;
    const tier = pickAutoTourTier(artist, year);
    if (!tourTierAvailable(tier, year, artist).ok) continue;
    const params = defaultTourParams(s, artist, tier);
    params.rehearsalWeeks = 1; params.supportAct = 'none';
    const fc = forecastTour(s, artist, params);
    if (!fc.ok || fc.fillAvg < 0.5 || fc.companyProfit <= 0) continue;
    const res = createTour(s, rng, params);
    if (res.ok) {
      const live = roleStaff(s, 'live');
      if (live) news(s, `🎫 巡演与周边总监 ${live.name} 为 ${artist.name} 排定「${res.tour?.name}」`, 'info', `根据 ${artist.name} 当前知名度、死忠盘与状态，选定「${TOUR_TIERS[tier].name}」${res.tour?.totalDates} 场（预计平均上座 ${(fc.fillAvg * 100).toFixed(0)}%、公司净利约 $${Math.round(fc.companyProfit).toLocaleString()}），排练 1 周后开跑。`, 'staff', '🎫');
      break; // 每周最多自动启动一轮巡演
    }
  }
}

/** 在每周推进时执行回归企划排期：专辑发行日、单曲打单时间表、重点宣传节点、巡演启动 */
/** 修复旧存档：已完成且已经有发行记录（专辑 releaseId / 单曲 singleReleaseId）的企划统一标记为 released，避免一直卡在「待发行」 */
export function healStuckProjects(s: GameState): void {
  // r46：旧存档（8 家老厂牌时代）一次性迁移为随机数量的梯队竞争公司世界；新存档/已迁移存档无操作
  try { ensureRivalsUpgraded(s); } catch { /* 迁移失败不阻塞读档，推进周时 refreshRivals 会再次尝试 */ }
  // r100：旧存档的离队艺人补齐实时状态基线（自由身 / 已隐退）
  for (const a of s.alumni ?? []) ensureAlumniLife(s, a);
  for (const p of s.projects) {
    if (p.status === 'finished' && (p.type === 'single' ? !!(p.tracks[0] && isTrackSingled(s, p, p.tracks[0])) : !!p.releaseId)) p.status = 'released';
  }
  // r48：旧存档单曲命名统一——修复旧版单曲企划「企划标题一个名、点进筹备发行却是另一首歌」的错位
  for (const p of s.projects ?? []) {
    if (p.type !== 'single' || !p.tracks?.length) continue;
    const main = p.tracks[0];
    if (!main || !p.title || main.title === p.title) continue;
    const oldTrackTitle = main.title;
    const renamedByUser = (p.notes ?? []).some((n) => typeof n.text === 'string' && n.text.includes(`→《${oldTrackTitle}》`));
    const rel = (s.releases ?? []).find((r) => r.kind === 'single' && r.projectId === p.id && r.trackIds?.[0] === main.id)
      ?? (main.singleReleaseId ? (s.releases ?? []).find((r) => r.id === main.singleReleaseId) : undefined);
    const released = !!(main.singleReleaseId || rel);
    if (renamedByUser || released) {
      // 已发行或玩家改过曲目名：以主曲目名（发行名）为准，回写企划标题
      p.title = oldTrackTitle;
    } else {
      // 尚未发行且未手动改名：以老板在企划里填的标题为准，统一主曲目名（玩家当前那张 holiday 存档即走此分支）
      main.title = p.title;
      if (p.bundledRemix) p.bundledRemix.title = `${p.title} (${p.bundledRemix.remixStyle ?? 'Remix'})`;
    }
  }
  // r49：旧存档里的合集企划按曲目数自动判定规格（专辑至少 8 首，不足 8 首为 EP；已正式发行的不再改规格）；补齐合集曲目自带主题以便取消专辑时退回
  for (const p of s.projects ?? []) {
    if (!p.collection || !p.tracks?.length) continue;
    for (const t of p.tracks) { if (t.theme == null && p.theme) t.theme = p.theme; }
    const launched = (s.releases ?? []).some((r) => r.projectId === p.id && r.launched);
    if (launched) continue;
    const judged: 'album' | 'ep' = p.tracks.length >= 8 ? 'album' : 'ep';
    if (p.type !== judged) {
      p.type = judged;
      p.notes ??= [];
      p.notes.push({
        absWeek: s.date.absWeek, year: s.date.year, week: s.date.week,
        text: judged === 'ep'
          ? `💽 规格判定：合集当前只收进 ${p.tracks.length} 首歌（专辑至少 8 首）——按行业标准，本作自动按 EP 判定（收满 8 首后自动升为专辑）。`
          : `💿 规格判定：合集已收满 ${p.tracks.length} 首歌（≥8 首）——自动升格为专辑。`,
      });
      if (p.notes.length > 60) p.notes.shift();
    }
  }
  // 旧存档修复：此前公司累计销量 label.totalUnits 从未随作品销量累加（保持 0）或旧导入存档出现 NaN，导致制造升级门槛永远无法达成；
  // 先修复非有限数作品累计值，再按「全球累计销量（美国 + 海外各地区）」回填，并修正非法制造等级。
  for (const r of s.releases ?? []) {
    const kind: 'album' | 'single' = r.kind === 'single' ? 'single' : 'album';
    const ry = r.releaseYear || s.date.year;
    const hist = r.history ?? [];
    // r100.2：旧存档（没有 totalPureUnits）迁移到等效销量口径——流媒体年代作品的累计销量补上历史周流媒体/TEA/SEA 折算增量
    if (!Number.isFinite(r.totalPureUnits)) {
      let pureHist = 0, uplift = 0;
      for (const h of hist) {
        const hu = Number.isFinite(h.units) ? (h.units as number) : 0;
        pureHist += hu;
        const hy = Number.isFinite(h.year) ? (h.year as number) : ry;
        if (Number.isFinite(h.equivalentUnits)) { uplift += Math.max(0, (h.equivalentUnits as number) - hu); continue; }
        if (kind === 'single' && hy >= 2013) {
          const sm = streamMixFor(hy);
          const eq = singleEquivalentUnits(hy, hu, Math.max(0, h.streamsTotal ?? 0) * (sm.paid + sm.ad));
          uplift += Math.max(0, eq - hu);
        } else if (kind === 'album' && hy >= 2014) {
          // 旧周记录 points 即 Billboard 200 消费量（不含俱乐部）；等效销量 = 消费量 + 俱乐部，且不低于纯销量
          const eq = Math.max(hu, Number.isFinite(h.points) ? (h.points as number) : 0) + Math.max(0, h.clubUnits ?? 0);
          uplift += Math.max(0, eq - hu);
        }
      }
      r.totalPureUnits = hist.length > 0 ? pureHist : (Number.isFinite(r.totalUnits) ? r.totalUnits : 0);
      if (uplift > 0 && Number.isFinite(r.totalUnits)) {
        const oldTotal = r.totalUnits as number;
        r.totalUnits = oldTotal + uplift;
        if (r.regionCumUnits && oldTotal > 0) {
          const f = (oldTotal + uplift) / oldTotal;
          for (const rid of Object.keys(r.regionCumUnits)) {
            const v = r.regionCumUnits[rid];
            if (Number.isFinite(v)) r.regionCumUnits[rid] = (v as number) * f;
          }
        }
      }
    }
    if (!Number.isFinite(r.totalUnits)) {
      r.totalUnits = hist.reduce((t, h) => t + (Number.isFinite(h.equivalentUnits) ? (h.equivalentUnits as number) : Number.isFinite(h.units) ? (h.units as number) : 0), 0);
    }
    // r99/r100.2 修复：旧版软上限曾让英国等市场累计销量滚到几千万——读档时按发行年上限（等效销量口径）归一，修复历史显示并防止后续基数失真
    r.totalUnits = clampRegionCumUnits(r.totalUnits, 'us', kind, ry);
    if (r.regionCumUnits) {
      for (const rid of Object.keys(r.regionCumUnits)) {
        r.regionCumUnits[rid] = clampRegionCumUnits(r.regionCumUnits[rid], rid, kind, ry);
      }
    }
  }
  if (s.mfgLevel != null) {
    const ml = Number(s.mfgLevel);
    s.mfgLevel = Number.isFinite(ml) ? clamp(Math.round(ml), 0, 5) : 0;
  }
  const lifeUnits = companyLifetimeUnits(s);
  if (!Number.isFinite(s.label.totalUnits) || s.label.totalUnits < lifeUnits) s.label.totalUnits = lifeUnits;
  // 旧存档补齐「巡演与周边总监」权责开关（默认开启；空缺且未托管时仍需玩家手动操办）
  if (s.automation && s.automation.liveEnabled == null) s.automation.liveEnabled = true;
  // r1021：旧存档迁移——「自动巡演」默认打开；公司已有在岗员工时，还由老板手动经营的艺人自动交给员工代管
  // （每位艺人留一张交接单进总览待办，老板过目后才消掉；不喜欢可在艺人档案里单独改回手动经营）
  if (s.automation && !s.automation.staffAutoV) {
    s.automation.staffAutoV = 1;
    s.automation.autoTour = true;
    takeoverAllManualArtists(s, 'migrate');
  }
  // r1023：旧存档迁移到逐艺人分工（只补缺省，不覆盖已存在的自定义分工）：
  //   - 有在岗主理人的子厂牌艺人 → 厂牌全权（imprint）
  //   - 其他原本交给员工代管（非 manual 或开过自动企划）→ 团队代管（staff）
  //   - 其他原本老板手动经营 → 老板全管（boss，明确锁定，不再被招人 / 复岗 / 一键托管卷走）
  if (s.automation && (s.automation.staffAutoV ?? 0) < 2) {
    s.automation.staffAutoV = 2;
    for (const a of s.artists) ensureArtistDelegation(s, a);
    ensureImprintAnnualPlans(s, s.date.year, 'migrate');
  }
  // 旧存档修复：榜单纪录按作品去重（此前 chartedSingles / chartedAlbums / top10 每周在榜都会重复累加，导致「在榜作品」远多于实际发行过的作品）
  {
    const rec = s.records;
    let cs = 0, ca = 0, ts10 = 0, ta10 = 0, ns = 0, na = 0;
    let bestS: number | null = rec.bestSinglePeak, bestA: number | null = rec.bestAlbumPeak;
    const artistTop10S = new Map<string, number>();
    const artistTop10A = new Map<string, number>();
    for (const r of s.releases ?? []) {
      if (!r.launched) continue;
      const charted = (r.weeksOnChart ?? 0) > 0 || (r.kind === 'single' ? r.peakSingle != null : r.peakAlbum != null);
      if (!charted) continue;
      if (r.kind === 'single') {
        const pk = r.peakSingle ?? 999;
        cs += 1;
        if (pk <= 10) { ts10 += 1; r.everTop10 = true; artistTop10S.set(r.artistId, (artistTop10S.get(r.artistId) ?? 0) + 1); }
        if (pk === 1) ns += 1;
        if (bestS == null || pk < bestS) bestS = pk;
      } else {
        const pk = r.peakAlbum ?? 999;
        ca += 1;
        if (pk <= 10) { ta10 += 1; r.everTop10 = true; if (r.compilation?.kind !== 'label') artistTop10A.set(r.artistId, (artistTop10A.get(r.artistId) ?? 0) + 1); }
        if (pk === 1 && r.compilation?.kind !== 'label') na += 1;
        if (bestA == null || pk < bestA) bestA = pk;
      }
    }
    rec.chartedSingles = cs;
    rec.chartedAlbums = ca;
    rec.top10Singles = ts10;
    rec.top10Albums = ta10;
    rec.bestSinglePeak = bestS;
    rec.bestAlbumPeak = bestA;
    rec.no1SinglesTotal = Math.max(rec.no1SinglesTotal ?? 0, rec.no1Singles?.length ?? 0, ns);
    rec.no1AlbumsTotal = Math.max(rec.no1AlbumsTotal ?? 0, rec.no1Albums?.length ?? 0, na);
    for (const a of s.artists ?? []) {
      a.history.top10Singles = artistTop10S.get(a.id) ?? 0;
      a.history.top10Albums = artistTop10A.get(a.id) ?? 0;
    }
  }
}

export function executeEraPlans(s: GameState, rng: Rng, report?: FinanceReport): void {
  const { absWeek, year } = s.date;
  // r40 修复：此前关闭开关是空块（eraAutoMode=false 仍会自动发行/扣费），现在真正停用回归企划执行器
  if (s.automation.eraAutoMode === false) return;
  for (const project of s.projects) {
    if (project.status === 'abandoned') continue;
    if (project.type === 'single') {
      // 单曲企划不走回归企划/打单排期，也没有巡演计划；清理旧存档里遗留的单曲回归排期
      if (project.eraPlan) project.eraPlan = undefined;
      continue;
    }
    const plan = project.eraPlan;
    if (!plan) continue;
    const artist = findArtistById(s, project.artistId);
    const artistActive = artist && s.artists.includes(artist);
    // r1023：老板亲自保留「发片与打单节奏」的艺人——回归企划执行器不越权代发（A 怎样 B 就怎样在这里断开）
    if (!artist || !isDelegated(s, artist, 'release')) continue;
    // 1) 专辑发行日
    if (plan.albumTargetAbsWeek != null && !plan.albumDone && absWeek >= plan.albumTargetAbsWeek) {
      if (!project.releaseId) {
        if (project.variant === 'live') {
          plan.albumDone = true;
          plan.albumNote = '现场专辑不走回归企划自动发行';
        } else if (project.status === 'finished' && artistActive && !artist!.rehab) {
          const res = createAlbumRelease(s, rng, project.id, { campaignAuto: true, overseasRegions: suggestOverseasRegions(s, artist!, projectGenres(project), s.date.year) });
          if (res.ok) {
            plan.albumDone = true;
            plan.albumNote = `已按期发行专辑《${project.title}》`;
            news(s, `📅 按回归企划：《${project.title}》专辑正式发行`, 'good', `回归企划执行器按期推出《${project.title}》专辑，打单期与宣传节点将围绕它展开。`, 'player', '💿');
          } else {
            plan.albumDone = true;
            plan.albumNote = `未能按期发行：${res.error ?? '发行失败'}`;
            news(s, `⚠️ 回归企划：《${project.title}》未能按期发行`, 'bad', res.error ?? '发行失败', 'player', '⚠️');
          }
        } else {
          plan.albumTargetAbsWeek = absWeek + 1; // 项目未完成/艺人休养中：自动顺延一周
          plan.albumNote = project.status !== 'finished' && project.status !== 'released' ? '企划尚未完成，发行日自动顺延一周' : '艺人休养中，发行日自动顺延一周';
        }
      } else {
        const albumRel = findReleaseById(s, project.releaseId);
        if (!albumRel) { plan.albumDone = true; plan.albumNote = '专辑发行记录缺失，已取消排期'; }
        else if (!albumRel.launched) { plan.albumTargetAbsWeek = absWeek + 1; plan.albumNote = '专辑已定档，等待正式上线'; }
        else { plan.albumDone = true; plan.albumNote = plan.albumNote ?? '专辑已发行'; }
      }
    }
    // 2) 单曲打单时间表
    const albumRelNow = project.releaseId ? findReleaseById(s, project.releaseId) : undefined;
    const albumLaunched = !!albumRelNow?.launched;
    for (const sp of plan.singles ?? []) {
      if (sp.done || sp.cancelled || absWeek < sp.targetAbsWeek) continue;
      if (project.variant === 'live') { sp.cancelled = true; sp.resultNote = '现场专辑不可拆单曲'; continue; }
      if ((project.status !== 'finished' && project.status !== 'released') || !artistActive || artist!.rehab) { sp.targetAbsWeek = absWeek + 1; sp.resultNote = (project.status !== 'finished' && project.status !== 'released') ? '企划尚未完成，自动顺延' : '艺人休养中，自动顺延'; continue; }
      const track = project.tracks.find((t) => t.id === sp.trackId);
      if (!track) { sp.cancelled = true; sp.resultNote = '曲目不存在'; continue; }
      if (isTrackSingled(s, project, track)) { sp.cancelled = true; sp.resultNote = '该曲目已经发行过单曲'; continue; }
      if (project.releaseId && !albumLaunched) { sp.targetAbsWeek = absWeek + 1; sp.resultNote = '专辑已定档但尚未上线，后续单曲顺延'; continue; }
      const albumOut = albumLaunched;
      const role = albumOut ? 'promo' : 'pre';
      if (role === 'pre' && project.preSinglesReleased >= 3) { sp.targetAbsWeek = absWeek + 1; sp.resultNote = '先行曲已满 3 首，等待专辑发行'; continue; }
      // r100.1/r100.2：1999–2004 电台时代实体单曲崩塌后默认 withheld（airplay-only）；若旧模板显式选了 wide / radio_first 且没有任何可用格式才降级（CD 单曲现为小众可选格式，默认模板不会自动选）
      const effectivePlan: SalesPlan = sp.salesPlan !== 'withheld' && availableFormats('single', s.date.year).length === 0
        ? defaultSingleSalesPlan(s.date.year) : sp.salesPlan;
      const res = createSingleRelease(s, rng, project.id, sp.trackId, { salesPlan: effectivePlan, limited: effectivePlan === 'withheld' ? false : sp.limited, campaignAuto: true, overseasRegions: sp.overseasRegions ?? suggestOverseasRegions(s, artist!, [trackGenreOf(project, track)], s.date.year) });
      if (res.ok) {
        sp.done = true;
        sp.resultNote = `已作为${role === 'pre' ? '先行单曲' : '后续单曲'}发行`;
        news(s, `📅 按回归企划：${role === 'pre' ? '先行单曲' : role === 'promo' ? '后续单曲' : '单曲'}《${track.title}》发行`, 'good', `回归企划执行器按期推出《${track.title}》，发行节奏：${effectivePlan === 'wide' ? '全面首发' : effectivePlan === 'radio_first' ? '电台预热→择机上架' : '不发售商业单曲（airplay-only）'}${sp.limited && effectivePlan !== 'withheld' ? ' · 限量控货' : ''}。`, 'player', '🎵');
      } else {
        sp.resultNote = res.error; sp.targetAbsWeek = absWeek + 1;
      }
    }
    // 3) 重点宣传节点
    for (const spc of plan.specials ?? []) {
      if (spc.done || spc.failed || absWeek < spc.targetAbsWeek) continue;
      const allowed = SPECIAL_KINDS[spc.specialId];
      let targetRel: Release | undefined;
      if (spc.target && spc.target !== 'auto') targetRel = findReleaseById(s, spc.target);
      if (!targetRel) {
        const singles = s.releases.filter((r) => r.kind === 'single' && r.projectId === project.id && r.launched && absWeek - r.releaseAbsWeek <= 16).sort((a, b) => b.releaseAbsWeek - a.releaseAbsWeek || b.heat - a.heat);
        targetRel = singles.find((r) => allowed.includes('single'));
        if (!targetRel && allowed.includes('album') && project.releaseId) targetRel = findReleaseById(s, project.releaseId);
      }
      if (!targetRel) { spc.targetAbsWeek = absWeek + 1; spc.resultNote = '等待对应的单曲/专辑上线，自动顺延'; continue; }
      const res = applySpecial(s, targetRel.id, spc.specialId, { auto: true, report });
      if (res.ok) { spc.done = true; spc.resultNote = res.message; }
      else if ((res.error ?? '').includes('冷却') || (res.error ?? '').includes('现金') || (res.error ?? '').includes('不足')) { spc.targetAbsWeek = absWeek + 1; spc.resultNote = res.error; }
      else { spc.failed = true; spc.resultNote = res.error; }
    }
    // 4) 巡演计划（到周自动筹办；需开启自动巡演 + 巡演与周边总监在岗或托管代管）
    if (plan.tourPlan && !plan.tourPlan.done && absWeek >= plan.tourPlan.targetAbsWeek) {
      const liveOn = !!s.automation.autoTour && roleEnabled(s, 'live') && isDelegated(s, artist!, 'tour');
      if (!isDelegated(s, artist!, 'tour')) {
        plan.tourPlan.note = '巡演安排由老板亲自管：本企划不自动启动巡演';
      } else if (!liveOn) {
        plan.tourPlan.note = !s.automation.autoTour
          ? '自动巡演已关闭：请手动筹办或开启「自动巡演」权责'
          : '无人负责巡演：需雇佣巡演与周边总监（或开启一键托管），或手动筹办本轮巡演';
      } else if (!artistActive) { plan.tourPlan.done = true; plan.tourPlan.note = '艺人已离队'; }
      else if (artist!.tourId) { plan.tourPlan.done = true; plan.tourPlan.note = '该艺人已有巡演在身，跳过'; }
      else if (artist!.rehab) { plan.tourPlan.targetAbsWeek = absWeek + 2; plan.tourPlan.note = '艺人休养中，巡演自动顺延'; }
      else {
        const tier = pickAutoTourTier(artist!, year);
        const params = defaultTourParams(s, artist!, tier);
        params.rehearsalWeeks = 1; params.supportAct = 'none';
        const res = createTour(s, rng, params);
        plan.tourPlan.done = true;
        plan.tourPlan.note = res.ok ? `已按计划启动「${res.tour?.name}」（${TOUR_TIERS[tier].name}）` : (res.error ?? '无法启动');
      }
    }
  }
  void year;
}

/* ------------------------------- 商务通告（经纪业务） ------------------------------- */

// r56：通告品牌 / 节目 / 场地 / 跨界项目按年代分池，避免 1950–2000 年代出现智能手机、流媒体、直播带货等时代错位
const BRANDS_BASE = ['可口可乐式汽水', '全国运动鞋品牌', '国民快餐连锁', '时尚牛仔品牌', '豪华汽车', '碳酸饮料新口味', '运动腕表', '香水品牌', '大型零售商'];
const BRANDS_GATED: [number, string][] = [
  [1980, '能量棒'], [1980, '耳机品牌'], [1995, '能量饮料'], [2007, '新款智能手机'], [2010, '流媒体平台'], [2012, '支付 App'],
];
const SHOWS_BASE = ['周末黄金档', '音乐竞技节目', '访谈节目'];
const SHOWS_GATED: [number, string][] = [
  [1954, '深夜脱口秀'], [1960, '跨年晚会'], [1992, '真人秀'], [1998, '美食旅行综艺'], [2000, '户外挑战真人秀'], [2012, '单口喜剧大赛'], [2018, '直播带货专场'],
];
const VENUE_EVENTS_BASE = ['夏季嘉年华', '跨年演唱会', '慈善晚会', '品牌商演', '体育馆拼盘演唱会', '大学城巡演之夜'];
const VENUE_EVENTS_GATED: [number, string][] = [[1960, '州立音乐节']];
const CROSSOVER_BASE = ['热门电影客串', '电视剧原声带', '动画电影配音', '时尚周走秀', '纪录片旁白', '电影主题曲'];
const CROSSOVER_GATED: [number, string][] = [[1980, '品牌联名设计']];

/** 按年份取可用池：统一只调用一次 rng.pick，保持每次通告的随机数消耗不变 */
function eraPool<T>(year: number, base: readonly T[], gated: readonly [number, T][]): T[] {
  const out = base.slice();
  for (const [from, v] of gated) if (year >= from) out.push(v);
  return out;
}

export function buildBookingOffer(s: GameState, rng: Rng, artist: Artist): BookingOffer {
  const year = s.date.year;
  const scale = dollarScale(year);
  const bookingSkill = roleStaff(s, 'booking')?.skill ?? 0; // r56：商务经纪议价，每星 +4% 通告报酬
  const types: BookingOffer['type'][] = ['商演', '商演', '代言', '综艺', '跨界'];
  if (year >= 1955) types.push('电台节目');
  if (year >= 1992) types.push('合唱', '合唱');
  if (year >= 2020) types.push('直播', '直播');
  else if (year >= 2017) types.push('直播');
  if (year < 1960) { types.length = 0; types.push('商演', '商演', '商演', '综艺', '电台节目', '电台节目'); }
  else if (year < 1990) { types.length = 0; types.push('商演', '商演', '代言', '综艺', '跨界', '代言', '电台节目', '合唱'); }
  const type = rng.pick(types);
  const dieIdx = clamp(Math.pow(Math.max(0, artist.diehardFans ?? 0) / 300000, 0.25), 0.25, 1.5);
  const fameIdx = clamp(artist.fame / 100, 0.03, 1);
  const typeMult: Record<BookingOffer['type'], number> = { 商演: 1.0, 代言: 1.45, 综艺: 1.15, 跨界: 1.1, 直播: 1.55, 巡演: 1.0, 电台节目: 0.72, 合唱: 0.95 };
  const eraMult: Record<BookingOffer['type'], number> = {
    商演: year < 1970 ? 0.85 : 1.0, 代言: year < 1975 ? 0.8 : year >= 1980 ? 1.15 : 1.0, 综艺: year < 1965 ? 0.7 : 1.0, 跨界: 1.0, 直播: 1.0, 巡演: 1.0, 电台节目: year < 1965 ? 0.85 : 1.0, 合唱: 1.06,
  };
  // 艺人形象影响通告质量（公众口碑好更容易拿到大品牌）
  const repF = 0.7 + clamp((artist.publicRep ?? 55) / 100, 0.2, 1.0) * 0.5;
  const fee = Math.round(((1400 + Math.pow(artist.fame, 1.35) * 190 + (artist.diehardFans ?? 0) * 0.055) * dieIdx * (0.5 + fameIdx) * typeMult[type] * eraMult[type] * repF * (1 + bookingSkill * 0.04) * rng.range(0.8, 1.3) * scale) / 100) * 100;
  const durationWeeks: Record<BookingOffer['type'], [number, number]> = { 商演: [1, 2], 代言: [4, 8], 综艺: [2, 4], 跨界: [2, 4], 直播: [1, 3], 巡演: [2, 3], 电台节目: [1, 2], 合唱: [2, 4] };
  const [dlo, dhi] = durationWeeks[type];
  const duration = rng.int(dlo, dhi);
  const energyPerWeek: Record<BookingOffer['type'], number> = { 商演: 5, 代言: 2.5, 综艺: 4, 跨界: 3.5, 直播: 4, 巡演: 6, 电台节目: 2.5, 合唱: 3.5 };
  const stressPerWeek: Record<BookingOffer['type'], number> = { 商演: 2.2, 代言: 1.0, 综艺: 2.0, 跨界: 1.8, 直播: 2.4, 巡演: 2.6, 电台节目: 1.4, 合唱: 1.2 };
  // r58：下调商务通告的每周涨粉/知名度（此前综艺 +1.1%/周、知名度 +0.28/周，自动接单连轴转时几年就能把艺人刷到 6000 万粉 / 100 知名度）
  const famePerWeek: Record<BookingOffer['type'], number> = { 商演: 0.08, 代言: 0.06, 综艺: 0.12, 跨界: 0.10, 直播: 0.10, 巡演: 0.10, 电台节目: 0.09, 合唱: 0.12 };
  const fansPct: Record<BookingOffer['type'], number> = { 商演: 0.003, 代言: 0.0015, 综艺: 0.005, 跨界: 0.003, 直播: 0.006, 巡演: 0.004, 电台节目: 0.0025, 合唱: 0.0045 };
  let title = '', desc = '', icon = '💼', riskNote: string | undefined;
  const brand = rng.pick(eraPool(year, BRANDS_BASE, BRANDS_GATED));
  const show = rng.pick(eraPool(year, SHOWS_BASE, SHOWS_GATED));
  const venue = rng.pick(eraPool(year, VENUE_EVENTS_BASE, VENUE_EVENTS_GATED));
  const cross = rng.pick(eraPool(year, CROSSOVER_BASE, CROSSOVER_GATED));
  if (type === '商演') {
    title = `${venue} · 压轴商演（${duration} 场）`;
    desc = `${artist.name} 受邀在「${venue}」压轴登台，主办方开出每周 $${fee.toLocaleString()} 的打包价（共 ${duration} 周）。现场能直接带动死忠粉增长与实体/现场摊位销量。`;
    icon = '🎪';
  } else if (type === '代言') {
    title = `${brand} 品牌代言（${duration} 周）`;
    desc = `${brand} 看中 ${artist.name} 的公众形象，希望签下为期 ${duration} 周的代言合约，每周支付 $${fee.toLocaleString()}。代言提升知名度与路人好感，但对抗拒曝光的艺人来说是折磨。`;
    icon = '🤝';
  } else if (type === '综艺') {
    title = `《${show}》常驻嘉宾（${duration} 周）`;
    desc = `${show}邀请 ${artist.name} 担任常驻嘉宾，每周报酬 $${fee.toLocaleString()}，共 ${duration} 周。综艺是涨粉与提升话题度的快车道，也很消耗创作时间与精力。`;
    icon = '📺';
  } else if (type === '跨界') {
    title = `${cross} 合作（${duration} 周）`;
    desc = `一个跨界项目找上门来：${artist.name} 将参与「${cross}」，每周报酬 $${fee.toLocaleString()}，共 ${duration} 周。能拓宽受众与话题，但需要占用档期。`;
    icon = '🎬';
  } else if (type === '电台节目') {
    title = `${show.replace('综艺', '电台')} · 电台直播访谈（${duration} 周）`;
    desc = `全国性电台的招牌节目邀请 ${artist.name} 做客直播访谈并现场演唱，每周车马费 $${fee.toLocaleString()}，共 ${duration} 周。直播没有剪辑，说话不过脑子的艺人很容易在这里出事——但表现好也能大大提升公众口碑与电台关系。`;
    icon = '🎙️';
    riskNote = '直播访谈没有剪辑，口无遮拦型艺人容易翻车';
  } else if (type === '合唱') {
    title = `跨刀 Feat. 合唱企划（${duration} 周）`;
    desc = `另一位当红歌手的制作团队邀请 ${artist.name} 跨刀合作一首合唱/Feat 单曲，每周版税保底约 $${fee.toLocaleString()}，共 ${duration} 周。合作期间会持续为 ${artist.name} 的在宣作品带来热度与话题，也能互相导流粉丝；是保持曝光、不断气的好办法。`;
    icon = '🤝';
  } else {
    title = `直播带货专场（${duration} 场）`;
    desc = `头部直播间邀请 ${artist.name} 做客带货专场，每周分成约 $${fee.toLocaleString()}，共 ${duration} 周。2020 年代最赚钱的通告之一，但过度曝光与“掉价”争议可能让部分死忠不满。`;
    icon = '📱';
    riskNote = '艺术倾向高或粉丝较真的艺人可能掉粉圈口碑';
  }
  const expiresAbsWeek = s.date.absWeek + rng.int(2, 3);
  return {
    id: `bk${s.seq++}`, artistId: artist.id, type, icon, title, desc, weeklyFee: fee, durationWeeks: duration, energyPerWeek: energyPerWeek[type],
    stressPerWeek: stressPerWeek[type], famePerWeek: famePerWeek[type], fansPctPerWeek: fansPct[type], expiresAbsWeek, createdAbsWeek: s.date.absWeek, riskNote,
  };
}

function generateBookingOffers(s: GameState, rng: Rng): void {
  s.bookings.offers = s.bookings.offers.filter((o) => o.expiresAbsWeek > s.date.absWeek);
  const eligible = s.artists.filter((a) => (a.contract.type === 'full360' || a.contract.type === 'management' || a.contract.type === 'indentured') && !a.booking && !a.rehab && !isTouringNow(s, a) && !a.tourId && a.contract.endAbsWeek > s.date.absWeek);
  if (!eligible.length) return;
  let want = 0;
  if (s.bookings.offers.length < 5 && rng.chance(0.85)) want = rng.chance(0.45) ? 2 : 1;
  want = Math.min(want, 5 - s.bookings.offers.length);
  for (let i = 0; i < want; i++) {
    const artist = rng.pick(eligible);
    if (s.bookings.offers.some((o) => o.artistId === artist.id)) continue;
    const offer = buildBookingOffer(s, rng, artist);
    s.bookings.offers.push(offer);
  }
}

/** 自动接洽商务通告（商务经纪）：接报酬达标且不会压垮艺人的邀约 */
function autoAcceptBookings(s: GameState): void {
  if (!roleEnabled(s, 'booking')) return;
  const bookingStaff = roleStaff(s, 'booking');
  const offers = [...s.bookings.offers];
  for (const offer of offers) {
    const artist = s.artists.find((a) => a.id === offer.artistId);
    if (!artist || !isDelegated(s, artist, 'booking')) continue;
    if (artist.booking || artist.rehab || isTouringNow(s, artist) || artist.tourId) continue;
    const share = artist.contract.bookingShare ?? 0;
    const minGross = s.automation.bookingMinWeeklyFee;
    // 技能越高，越会考虑艺人状态与偏好
    const skill = bookingStaff?.skill ?? 1;
    const riskOk = artist.energy >= (skill >= 4 ? 52 : 46) && artist.stress <= (skill >= 4 ? 52 : 58) && artist.policy !== 'recover';
    const dislikeHeavy = (artist.prefs?.mediaShy ?? 40) > 62 && ['综艺', '直播', '代言'].includes(offer.type);
    const artisticHeavy = (artist.prefs?.artistic ?? 50) > 68 && ['直播', '综艺'].includes(offer.type);
    const allowDislike = skill >= 4 ? !(dislikeHeavy || artisticHeavy) : !dislikeHeavy;
    const gaffeTrap = gaffeProne(artist) > 45 && ['综艺', '直播', '电台节目'].includes(offer.type);
    const allowGaffe = skill >= 4 ? !gaffeTrap : skill >= 3 ? offer.type !== '直播' && gaffeProne(artist) <= 60 : true;
    if (offer.weeklyFee >= minGross && riskOk && allowDislike && allowGaffe && share > 0) {
      acceptBooking(s, offer.id, true, bookingStaff?.name);
    }
  }
}

export function acceptBooking(s: GameState, offerId: string, auto = false, byName?: string): { ok: boolean; error?: string; message?: string } {
  const idx = s.bookings.offers.findIndex((o) => o.id === offerId);
  if (idx < 0) return { ok: false, error: '该通告邀约已失效' };
  const offer = s.bookings.offers[idx];
  const artist = s.artists.find((a) => a.id === offer.artistId);
  if (!artist) return { ok: false, error: '找不到艺人' };
  if (artist.booking) return { ok: false, error: '该艺人已有进行中的通告' };
  if (artist.rehab || isTouringNow(s, artist) || artist.tourId) return { ok: false, error: '艺人正在休养或巡演中，无法接下通告' };
  if (artist.contract.type !== 'full360' && artist.contract.type !== 'management' && artist.contract.type !== 'indentured') return { ok: false, error: '该合约没有经纪/商务权' };
  s.bookings.offers.splice(idx, 1);
  artist.booking = {
    offerId: offer.id, type: offer.type, icon: offer.icon, title: offer.title, weeksLeft: offer.durationWeeks, totalWeeks: offer.durationWeeks,
    weeklyFee: offer.weeklyFee, energyPerWeek: offer.energyPerWeek, stressPerWeek: offer.stressPerWeek, famePerWeek: offer.famePerWeek, fansPctPerWeek: offer.fansPctPerWeek,
  };
  const share = artist.contract.bookingShare ?? 0;
  const msg = `${auto ? '【自动接单】' : ''}${artist.name} 接下「${offer.title}」：每周 $${offer.weeklyFee.toLocaleString()} × ${offer.durationWeeks} 周，公司分成 ${(share * 100).toFixed(0)}%（每周约 $${Math.round(offer.weeklyFee * share).toLocaleString()}）。`;
  news(s, `💼 ${artist.name} 接下商务通告`, 'money', msg, 'player', offer.icon);
  void byName;
  return { ok: true, message: msg };
}

export function declineBooking(s: GameState, offerId: string): void {
  s.bookings.offers = s.bookings.offers.filter((o) => o.id !== offerId);
}

/* ------------------------------- 自动化（唱片事业部 / 总部） ------------------------------- */

function autoDropRadioFirst(s: GameState, rng: Rng): void {
  if (!roleEnabled(s, 'release')) return;
  const skill = roleStaff(s, 'release')?.skill ?? 2;
  for (const rel of s.releases) {
    if (rel.kind !== 'single' || !rel.launched || rel.salesPlan !== 'radio_first' || rel.onSale || rel.suspended || rel.soldCatalog) continue;
    if (rel.weeksSinceRelease < 2) continue;
    const ready = rel.weeksSinceRelease >= 5 || (rel.weeksSinceRelease >= 2 && rel.radioMomentum >= 0.52);
    if (!ready) continue;
    const project = findProjectById(s, rel.projectId);
    const artist = findArtistById(s, rel.artistId);
    if (!artist) continue;
    if (!isDelegated(s, artist, 'release')) continue;
    // 若为专辑先行曲且旗下粉丝盘大、技能高：选择限量控货，把购买力赶去专辑（布兰妮式）
    let mode: 'full' | 'limited' = 'full';
    if (project && project.type !== 'single' && !project.releaseId && skill >= 4 && (artist.diehardFans ?? 0) > 260000 && rel.weeksSinceRelease <= 4) mode = 'limited';
    const res = putSingleOnSale(s, rel.id, mode, { silent: true });
    if (res.ok) news(s, `📻 发行主管果断出手：《${rel.title}》电台预热到位，正式上架${mode === 'limited' ? '（限量控货）' : ''}`, 'good', res.message ?? '', 'staff', '🎚️');
  }
}

function autoPromoPass(s: GameState, ctx: WeekCtx): void {
  if (!roleEnabled(s, 'promo')) return;
  const year = ctx.year;
  const totalBudget = Math.max(0, s.automation.weeklyPromoBudget);
  let budget = totalBudget;
  const skill = roleStaff(s, 'promo')?.skill ?? 2;
  const candidates = s.releases.filter((r) => !r.soldCatalog && (r.launched ? ((ctx.absWeek - r.releaseAbsWeek <= 34 || r.heat > 10) && ctx.absWeek - r.releaseAbsWeek <= RELEASE_PROMO_WINDOW_WEEKS) : r.releaseAbsWeek <= ctx.absWeek));
  const prio = (r: Release): number => {
    const pos = r.kind === 'single' ? r.lastSinglePos : r.lastAlbumPos;
    let score = pos != null ? 100 - pos : 0;
    score += r.heat * 0.4;
    score += Math.max(0, 20 - (ctx.absWeek - r.releaseAbsWeek)) * 1.5;
    if (r.isHoliday && (ctx.week >= 44 || ctx.week <= 1)) score += 80;
    return score;
  };
  // r1030：先按宣传主管三档评级，再按档分预算（猛推 70% / 维持热度 25% / 性价比 5%，空档的份额让给有作品的档），
  // 档内按期望花费占比公平分配——不会再出现排第一的一首吃光全周预算、后面作品零投放。
  type Cand = { rel: Release; tier: PromoTier; prio: number; desire: number };
  const pool: Cand[] = [];
  for (const rel of candidates) {
    if (!rel.campaign.auto) continue;
    // r100：发行超过 2 年或母带不再归公司 → 自动投放立即停止并清空渠道档位
    if (releasePromoBlocker(s, rel)) { rel.campaign.auto = false; rel.campaign.levels = {}; continue; }
    const artist = findArtistById(s, rel.artistId);
    // r1030：宣传投放归宣传主管——「公关维护」或「发片与打单」有一项交给团队就照三档自动投放；两项都老板亲自保留才不动。
    //（以前只认 release：老板「只保留发片与打单」时宣传主管直接罢工，投放全部要老板自己点）
    if (!artist || (!isDelegated(s, artist, 'pr') && !isDelegated(s, artist, 'release'))) continue;
    const want = suggestCampaign(s, rel, 1e15).cost;
    pool.push({ rel, tier: promoTierOf(s, rel).tier, prio: prio(rel), desire: want });
  }
  if (!pool.length) return;
  const shareW: Record<PromoTier, number> = { push: 0.70, maintain: 0.25, value: 0.05 };
  const tiers: PromoTier[] = ['push', 'maintain', 'value'];
  const present = tiers.filter((t) => pool.some((c) => c.tier === t));
  const wSum = present.reduce((t, k) => t + shareW[k], 0) || 1;
  for (const tier of present) {
    const tierBudget = totalBudget * (shareW[tier] / wSum);
    const list = pool.filter((c) => c.tier === tier).sort((a, b) => b.prio - a.prio);
    const totalDesire = list.reduce((t, c) => t + c.desire, 0) || 1;
    for (const c of list) {
      const cap = totalDesire <= tierBudget ? c.desire : tierBudget * (c.desire / totalDesire);
      const plan = suggestCampaign(s, c.rel, Math.max(0, cap));
      c.rel.campaign.levels = plan.levels;
      budget = Math.max(0, budget - plan.cost);
    }
  }
  // 余钱先补给猛推档（把因为预算不够被砍掉的主打渠道补回来）
  if (budget > 1) {
    for (const c of pool.filter((x) => x.tier === 'push').sort((a, b) => b.prio - a.prio)) {
      const plan = suggestCampaign(s, c.rel, c.desire);
      if (plan.cost <= budget) { c.rel.campaign.levels = plan.levels; budget -= plan.cost; }
    }
  }
  void skill; void year;
}

function autoProducePass(s: GameState, rng: Rng, report: FinanceReport): void {
  if (!roleEnabled(s, 'production')) return;
  const prodStaff = roleStaff(s, 'production');
  const skill = prodStaff?.skill ?? 2;
  const scale = dollarScale(s.date.year);
  // r47：本周已记入财报但尚未在周终结算的支出/收入也要计入可用现金，避免自动立项透支
  const availCash = () => s.label.cash + report.revenueTotal - report.costTotal;
  for (const artist of s.artists) {
    // r1023：逐艺人分工——只有「制作企划」交给团队的艺人才自动立项；老板保留发片不影响制作
    if (!isDelegated(s, artist, 'produce') || artist.policy === 'recover') continue;
    if (artist.rehab || artist.tourId) continue;
    // r52：合约限制（经纪约 / 专辑承诺已交齐但年限未到）不自动开新录音企划
    if (contractRecordingBlocker(artist, s.date.absWeek)) continue;
    if (s.projects.some((p) => p.artistId === artist.id && p.status === 'recording')) continue;
    // 有已完成但未发行的作品：等待发行，不急着开新项目。
    // r1030：发片交给团队的艺人照旧等发行主管处理；若发片由老板保留、成品已压了 8 周还没发，制作主管不能永远停摆（最多攒 2 张成品等老板）
    const finishedUnreleased = s.projects.filter((p) => p.artistId === artist.id && p.status === 'finished' && (p.type === 'single' ? !(p.tracks[0] && isTrackSingled(s, p, p.tracks[0])) : !p.releaseId));
    if (finishedUnreleased.length > 0) {
      if (isDelegated(s, artist, 'release')) continue;
      const oldestWait = Math.max(...finishedUnreleased.map((p) => s.date.absWeek - (p.finishedAbsWeek ?? s.date.absWeek)));
      if (finishedUnreleased.length >= 2 || oldestWait < 8) continue;
    }
    // 有正在打单的作品且艺人状态一般时，优先休整而不是无缝进棚
    if (artist.energy < 42 || artist.stress > 70) continue;
    // 有已签的休养/治疗计划时不开新项目
    if (artist.conditions?.some((c) => ['burnout', 'depression', 'addiction', 'vocal_depression', 'vocal_damage'].includes(c.id))) continue;

    // r1023：有主理人的子厂牌艺人按年度规划立项——类型/目标周/单档预算都由主理人的规划决定
    const planCtx = planContextForArtist(s, artist);
    let planSlot: ReturnType<typeof nextOpenPlanSlot> = null;
    let type: ProjectType;
    let managerBudget: number;
    let slotId: string | undefined;
    let targetAbs: number | undefined;
    if (planCtx) {
      planSlot = nextOpenPlanSlot(s, artist);
      if (!planSlot) continue; // 规划档期已排完：厂牌不额外乱开企划
      type = planSlot.slot.kind;
      managerBudget = planSlot.slot.budget;
      slotId = planSlot.slot.id;
      targetAbs = planSlot.targetAbsWeek;
      const weeksNeed = projectWeeks(type, 'standard', artist);
      // 还没到该进棚的窗口：留出录音 + 制作余量，到点再立项，不提前占现金
      if (s.date.absWeek + weeksNeed + 5 < targetAbs) continue;
    } else {
      // 非厂牌规划艺人：保留原来自动方针的发片间隔（避免机器刷歌般周周发片）
      const gapWeeks = artist.policy === 'hit' ? 8 : 12;
      let lastLaunchAge = 9999;
      for (const r of s.releases) {
        if (r.artistId !== artist.id || !r.launched) continue;
        lastLaunchAge = Math.min(lastLaunchAge, s.date.absWeek - r.releaseAbsWeek);
      }
      if (lastLaunchAge < gapWeeks) continue;
      type = s.automation.defaultProducePlan;
      managerBudget = Math.max(0, s.automation.autoProduceBudget ?? 150000 * scale);
    }
    const genre = artist.genre;
    const theme = pickThemeForArtist(artist, genre, rng, s.date.week);
    // 规划经理人（制作主管/托管）必须按每张企划预算精打细算：只给这笔预算、在预算内挑性价比最高的制作人/录音棚组合；超预算就不开新企划。
    const approach = 'standard';
    const weeks = projectWeeks(type, approach, artist);
    const salaries = s.staff.reduce((t, x) => t + x.salary, 0);
    const cashFloor = (salaries + rentFor(s)) * 6 + 20000 * scale;
    type PlanCand = { producer: typeof s.producers[number]; studioTier: number; weekly: number; upfront: number; total: number; score: number };
    const cands: PlanCand[] = [];
    for (const p of s.producers) {
      const primaryAff = genreAffinity(p.genres, genre);
      const secondAff = artist.secondaryGenre ? genreAffinity(p.genres, artist.secondaryGenre) * 0.85 : 0;
      const match = 0.55 + Math.max(primaryAff, secondAff) * 0.8;
      for (const studioTier of [0, 1]) {
        if (studioTier === 1 && (skill < 3 || availCash() < 600000 * scale)) continue;
        const weekly = Math.round(8800 * STUDIO_TIERS[studioTier].costMult * (type === 'single' ? 0.32 : type === 'ep' ? 0.6 : 1) * (0.86 + p.skill * 0.055) * scale / 50) * 50;
        const upfront = computeUpfrontCost(s, p, type, false);
        const total = upfront + weekly * weeks;
        if (total > managerBudget) continue; // 超出经理人 / 厂牌规划的企划预算：不选
        const runway = cashFloor + upfront + weekly * weeks * 2;
        if (availCash() < runway) continue;
        // 在预算内兼顾流派契合、制作人星级、录音棚加成与性价比（花掉预算比例越高略扣分，鼓励精打细算）
        const score = p.skill * match * 10 + (studioTier === 1 ? 1.6 : 0) - (total / Math.max(1, managerBudget)) * 2.4;
        cands.push({ producer: p, studioTier, weekly, upfront, total, score });
      }
    }
    cands.sort((a, b) => b.score - a.score);
    const pick = cands[0];
    if (!pick) continue; // 预算内没有可行方案 / 现金安全垫不足：经理人选择按兵不动
    // r1023：发片与打单节奏是否交给团队/厂牌；老板保留则不自动发（制作完成后停在待发行，等老板自己发）
    const autoReleaseFlag = isDelegated(s, artist, 'release');
    const res = createProject(s, rng, {
      artistId: artist.id, type, genre, theme: theme.name, producerId: pick.producer.id, studioTier: pick.studioTier, ghostWriter: false, approach,
      trackCount: type === 'single' ? 1 : defaultTrackCount(type, rng), autoRelease: autoReleaseFlag,
    }, report);
    if (res.ok && res.project) {
      const p = res.project;
      if (slotId) p.planSlotId = slotId;
      p.autoRelease = autoReleaseFlag;
      const slotNote = planSlot ? `按厂牌年度规划第 ${planSlot.plan.year} 年第 ${planSlot.slot.targetWeek} 周「${type === 'single' ? '单曲' : type === 'ep' ? 'EP' : '专辑'}」档期立项，` : '';
      const releaseNote = autoReleaseFlag ? `${p.weeksTotal} 周后完成并自动发行` : `${p.weeksTotal} 周后完成，随后由老板亲自安排发行与打单节奏`;
      news(s, `🎚️ ${prodStaff?.name ?? '规划经理人'} 为 ${artist.name} 启动新企划《${p.title}》`, 'info', `${slotNote}${prodStaff?.name ?? '制作主管'} 精打细算：在本档预算 $${managerBudget.toLocaleString()} 内，为 ${artist.name} 挑选了制作人 ${pick.producer.name}（${pick.producer.title}，${starsText(pick.producer.skill)}）、${STUDIO_TIERS[pick.studioTier].name}与「${theme.name}」主题，本张预计总成本约 $${pick.total.toLocaleString()}（占预算 ${Math.round((pick.total / Math.max(1, managerBudget)) * 100)}%），${releaseNote}。`, 'staff', '🎚️');
    }
  }
}

function pickThemeForArtist(artist: Artist, genre: GenreId, rng: Rng, week: number): typeof THEMES[number] {
  const prefThemes = artist.prefs?.themes ?? [];
  const weightOf = (t: typeof THEMES[number]) => {
    let w = 1;
    if (prefThemes.includes(t.name)) w *= 2.6;
    if (genreMatches(t.synergy, genre)) w *= 1.8;
    if (t.holiday) w = week >= 28 && week <= 40 ? 3.2 : 0.02;
    return w;
  };
  return rng.weighted(THEMES.map((t) => ({ value: t, weight: weightOf(t) })));
}

function autoPickSinglePlan(s: GameState, artist: Artist, hook: number): { salesPlan: 'wide' | 'radio_first' | 'withheld'; limited: boolean } {
  const year = s.date.year;
  const skill = roleStaff(s, 'release')?.skill ?? 2;
  // r100.1/r100.2：电台统治时代（1999–2004）实体单曲市场崩塌——发行主管默认按 airplay-only（不发售商业单曲）发行，靠电台打榜；玩家仍可手动改选 CD/磁带单曲（非默认、低上限）
  if (year >= 1999 && year <= 2004) return { salesPlan: 'withheld', limited: false };
  if (year >= 2005 && year <= 2012 && skill >= 4 && hook >= 64) return { salesPlan: 'radio_first', limited: false };
  return { salesPlan: 'wide', limited: false };
}

function autoReleasePass(s: GameState, rng: Rng): void {
  if (!roleEnabled(s, 'release')) return;
  const skill = roleStaff(s, 'release')?.skill ?? 2;
  const absWeek = s.date.absWeek;
  for (const project of s.projects) {
    if (project.status !== 'finished' || !project.autoRelease) continue;
    const artist = s.artists.find((a) => a.id === project.artistId);
    if (!artist || artist.rehab || artist.contract.type === 'management') continue;
    // r1023：老板亲自保留发片与打单节奏的艺人——即使项目带 autoRelease 也不代发（只保留已经由老板手动发起的）
    if (!isDelegated(s, artist, 'release')) continue;
    // r1023：厂牌年度规划项目按目标周发片（提前完成就蓄水等待；超期则完成即发），不再乱抢档
    const planSlot = planSlotForProject(s, project);
    const targetAbs = planSlot?.targetAbsWeek;
    if (project.type === 'single') {
      if (targetAbs != null && absWeek < targetAbs) continue;
      const track = project.tracks[0];
      if (!track || isTrackSingled(s, project, track)) continue;
      const plan = autoPickSinglePlan(s, artist, track.hook);
      const res = createSingleRelease(s, rng, project.id, track.id, { ...plan, campaignAuto: true, overseasRegions: suggestOverseasRegions(s, artist, [trackGenreOf(project, track)], s.date.year) });
      if (res.ok) news(s, `📅 发行主管为 ${artist.name} 安排单曲《${track.title}》发行`, 'info', `主打歌由发行主管从已完成企划中选出（hook ${track.hook} / 质量 ${track.quality}），采用${plan.salesPlan === 'radio_first' ? '电台预热→择机上架' : '全面首发'}。`, 'staff', '📅');
      continue;
    }
    // 专辑 / EP 的长线打单流程
    const desiredPre = project.type === 'ep' ? 1 : (project.trackCount >= 10 && skill >= 4 ? 2 : 1);
    const waitWeeks = skill >= 4 ? 2 : 3;
    const stage = project.autoStage ?? (project.preSinglesReleased > 0 ? 'presingle' : 'presingle');
    if (project.autoStage === 'done') continue;
    // 第一阶段：先打先行曲
    if (!project.releaseId && project.preSinglesReleased < desiredPre) {
      // 先行曲最多比规划目标周早 6 周开打；太早先等着，保证专辑发行时热度还在
      if (targetAbs != null && absWeek < targetAbs - 6) continue;
      const lastAge = project.autoMarkerAbsWeek != null ? absWeek - project.autoMarkerAbsWeek : 99;
      const cycleBusy = artist.promoCycle && artist.promoCycle.kind === 'single' && artist.promoCycle.projectId !== project.id && artist.promoCycle.weeksIn < 4;
      if (lastAge < 3 || cycleBusy) continue;
      const uns = unsingledTracks(s, project).filter((t) => t.hook >= 0);
      if (!uns.length) continue;
      // 先导单曲：技能高时选抓耳度最高的；否则综合
      uns.sort((a, b) => (b.hook * (skill >= 4 ? 0.8 : 0.55) + b.quality * (skill >= 4 ? 0.2 : 0.45)) - (a.hook * (skill >= 4 ? 0.8 : 0.55) + a.quality * (skill >= 4 ? 0.2 : 0.45)));
      const track = uns[0];
      const plan = autoPickSinglePlan(s, artist, track.hook);
      const res = createSingleRelease(s, rng, project.id, track.id, { ...plan, campaignAuto: true, overseasRegions: suggestOverseasRegions(s, artist, [trackGenreOf(project, track)], s.date.year) });
      if (res.ok) {
        project.autoStage = project.preSinglesReleased >= desiredPre ? 'waiting_album' : 'presingle';
        project.autoMarkerAbsWeek = absWeek;
        news(s, `📅 发行主管打出专辑先行曲《${track.title}》`, 'info', `《${project.title}》先行曲《${track.title}》正式发行（${plan.salesPlan === 'radio_first' ? '电台预热→择机上架' : '全面首发'}），为专辑预热蓄水。`, 'staff', '📅');
      }
      continue;
    }
    // 第二阶段：择机发专辑（规划项目必须等到目标周）
    if (!project.releaseId) {
      if (targetAbs != null && absWeek < targetAbs) continue;
      const lastAge = project.autoMarkerAbsWeek != null ? absWeek - project.autoMarkerAbsWeek : 99;
      if (project.autoStage !== 'waiting_album' && project.preSinglesReleased >= desiredPre) { project.autoStage = 'waiting_album'; project.autoMarkerAbsWeek = absWeek; continue; }
      if (lastAge < waitWeeks) continue;
      const res = createAlbumRelease(s, rng, project.id, { campaignAuto: true, overseasRegions: suggestOverseasRegions(s, artist, projectGenres(project), s.date.year) });
      if (res.ok) {
        project.autoStage = 'album_out'; project.autoMarkerAbsWeek = absWeek;
        news(s, `📅 发行主管正式推出专辑《${project.title}》`, 'good', `${artist.name} 的《${project.title}》在先行曲预热后正式发行，专辑打单期开始。`, 'staff', '💿');
      }
      continue;
    }
    // 第三阶段：后续单曲（延展专辑打单期）
    const album = findReleaseById(s, project.releaseId);
    if (!album || !album.launched) continue;
    const cyc = artist.promoCycle;
    if (!cyc || cyc.kind !== 'album' || cyc.projectId !== project.id) { project.autoStage = 'done'; continue; } // 专辑打单期已结束
    if (!s.automation.autoFollowUps) { project.autoStage = 'done'; continue; }
    const followUps = s.releases.filter((r) => r.kind === 'single' && r.projectId === project.id && r.singleRole === 'promo' && !r.promotional);
    const maxFollow = project.trackCount >= 10 ? 4 : 3;
    if (followUps.length >= maxFollow) { project.autoStage = 'done'; continue; }
    const lastFollow = followUps.sort((a, b) => b.releaseAbsWeek - a.releaseAbsWeek)[0];
    // 上一首后续单曲表现不佳则停止继续打单（保留余量）
    if (lastFollow && lastFollow.peakSingle == null && absWeek - lastFollow.releaseAbsWeek >= 5) { project.autoStage = 'done'; continue; }
    if (lastFollow && lastFollow.peakSingle != null && lastFollow.peakSingle > 48 && absWeek - lastFollow.releaseAbsWeek >= 6) { project.autoStage = 'done'; continue; }
    const lastAge = lastFollow ? absWeek - lastFollow.releaseAbsWeek : absWeek - (project.autoMarkerAbsWeek ?? absWeek);
    const gap = lastFollow ? (skill >= 4 ? 5 : 6) : 4;
    if (lastAge < gap) continue;
    if (cyc.freshness < 26) { project.autoStage = 'done'; continue; }
    const uns = unsingledTracks(s, project);
    if (!uns.length) { project.autoStage = 'done'; continue; }
    uns.sort((a, b) => (b.hook * 0.58 + b.quality * 0.42) - (a.hook * 0.58 + a.quality * 0.42));
    const track = uns[0];
    const plan = autoPickSinglePlan(s, artist, track.hook);
    const res = createSingleRelease(s, rng, project.id, track.id, { ...plan, campaignAuto: true, overseasRegions: suggestOverseasRegions(s, artist, [trackGenreOf(project, track)], s.date.year) });
    if (res.ok) {
      project.autoMarkerAbsWeek = absWeek;
      news(s, `📅 专辑《${project.title}》继续打单：后续单曲《${track.title}》发行`, 'info', `发行主管从专辑中挑出《${track.title}》作为第 ${followUps.length + 1} 支打单曲（专辑打单期第 ${cyc.weeksIn} 周，新鲜度 ${Math.round(cyc.freshness)}）。`, 'staff', '📅');
    }
  }
}

/* ------------------------------- 合约到期 / 续约 ------------------------------- */

function autoRenewOrPrompt(s: GameState, rng: Rng, report: FinanceReport): void {
  const absWeek = s.date.absWeek;
  const scale = dollarScale(s.date.year);
  // r47：自动续约预付金记入当周财报（艺人版税/预付 / 唱片事业部），周终统一结算现金
  const availCash = () => s.label.cash + report.revenueTotal - report.costTotal;
  for (const artist of [...s.artists]) {
    // 正在举行隐退 Farewell 巡演的艺人收官后即隐退，不再触发续约（避免续约后借隐退离队、绕开专辑承诺）
    if (artist.tourId && s.tours.some((t) => t.id === artist.tourId && t.purpose === 'farewell' && (t.status === 'rehearsal' || t.status === 'active'))) continue;
    const remain = artist.contract.endAbsWeek - absWeek;
    if (remain > 10) continue;
    const commit = albumCommitmentOf(artist, absWeek);
    // 年限已到
    if (remain <= 0) {
      // 欠专辑：不能单方面解约，艺人必须留下继续履行；定期给出续签 / 谈判豁免的选择
      if (commit.left > 0) {
        if (!artist.contract.overdueNotified) {
          artist.contract.overdueNotified = true;
          news(s, `⏳ ${artist.name} 合约年限已到，但仍欠 ${commit.left} 张录音室专辑`, 'drama', `${artist.name} 的合约期已届满，但合约约定的 ${commit.required} 张原创录音室专辑只交付了 ${commit.delivered} 张。按合约，年限到了也不能单方面解约——TA 必须留下继续履行，或由双方谈判豁免、续签新约解决。`, 'player', '⏳');
        }
        const pendingOverdue = s.pendingEvents.some((e) => e.defId === 'contract_album_overdue' && e.artistId === artist.id);
        if (pendingOverdue) continue;
        if (artist.cooldowns['renewPromptAbs'] != null && absWeek - artist.cooldowns['renewPromptAbs'] < 30) continue;
        // 清除该艺人过期未处理的普通续约提醒，避免与欠专辑谈判事件重复弹出
        s.pendingEvents = s.pendingEvents.filter((e) => !(e.artistId === artist.id && e.defId === 'contract_renewal'));
        artist.cooldowns['renewPromptAbs'] = absWeek;
        const overdueTerms = computeRenewalTerms(s, artist);
        const waiver = albumWaiverPrice(s, artist);
        const overdueEv: PendingEvent = {
          id: `ev${s.seq++}_o`, defId: 'contract_album_overdue', category: 'label',
          title: `⏳ ${artist.name} 合约年限已到，但还欠 ${commit.left} 张专辑`,
          text: `${artist.name} 的合约期已届满，但 ${commit.required} 张原创录音室专辑只交付了 ${commit.delivered} 张，还欠 ${commit.left} 张。按合约，年限到了也不能单方面解约。双方可以：① 续签新约（重置专辑承诺，预付金 $${overdueTerms.advance.toLocaleString()}，${overdueTerms.years} 年 / ${overdueTerms.albums} 张）；② 谈判豁免剩余专辑义务，由艺人/新东家补偿公司 $${waiver.toLocaleString()} 后解约；③ 暂不处理，让 TA 继续履行合约。`,
          absWeek, year: s.date.year, week: s.date.week, artistId: artist.id,
          choices: [
            {
              id: 'a', label: `续签新约（预付 $${overdueTerms.advance.toLocaleString()}，${overdueTerms.years} 年 / ${overdueTerms.albums} 张）`, hint: `支付 ${overdueTerms.advance.toLocaleString()} · 重置专辑承诺 · 忠诚 +8、快乐 +6`, recommended: true,
              outcomeText: `双方续签了 ${overdueTerms.years} 年新约，${artist.name} 的专辑承诺重置为 ${overdueTerms.albums} 张。`,
              effects: [{ kind: 'cash', amount: -overdueTerms.advance }, { kind: 'artistStat', artistId: artist.id, stat: 'loyalty', delta: 8 }, { kind: 'artistStat', artistId: artist.id, stat: 'happiness', delta: 6 }],
              payload: { renew: overdueTerms } as never,
            },
            {
              id: 'b', label: `谈判豁免剩余 ${commit.left} 张并解约（补偿 $${waiver.toLocaleString()}）`, hint: `入账 ${waiver.toLocaleString()} · 艺人离队 · 未完成专辑义务一笔勾销`,
              outcomeText: `${artist.name} 一方支付 $${waiver.toLocaleString()} 补偿未完成的 ${commit.left} 张专辑义务，双方解约。`,
              effects: [{ kind: 'cash', amount: waiver }, { kind: 'artistLeave', artistId: artist.id, waivedAlbums: true }],
            },
            { id: 'c', label: '暂不处理，让 TA 继续履行合约', hint: '艺人留在公司，仍可继续录制合约专辑；30 周内不再提醒', outcomeText: `公司决定先让 ${artist.name} 继续履行剩余的 ${commit.left} 张专辑承诺。`, effects: [] },
          ],
        };
        s.pendingEvents.push(overdueEv);
        continue;
      }
      // 专辑已交齐（或本就没有专辑承诺）：正常到期离队
      applyEffects(s, [{ kind: 'artistLeave', artistId: artist.id }, { kind: 'news', text: `${artist.name} 合约到期，正式离开 ${s.label.name}。`, tone: 'drama' }]);
      continue;
    }
    const pendingRenew = s.pendingEvents.some((e) => e.defId === 'contract_renewal' && e.artistId === artist.id);
    if (pendingRenew) continue;
    if (artist.cooldowns['renewPromptAbs'] != null && absWeek - artist.cooldowns['renewPromptAbs'] < 30) continue;
    const terms = computeRenewalTerms(s, artist);
    const managerOn = roleEnabled(s, 'manager');
    const agent = agentOf(s, artist);
    const staff = agent ?? roleStaff(s, 'manager') ?? roleStaff(s, 'head');
    // 自动续约：经纪 enabled + autoRenew + 艺人愿意留 + 现金充足
    if (s.automation.autoRenew && managerOn && isDelegated(s, artist, 'renew') && artist.happiness >= 34 && artist.loyalty >= 32 && availCash() > terms.advance * 1.6 + 6 * scale * Math.max(1, s.staff.reduce((t, x) => t + x.salary, 0))) {
      if (terms.advance > 0) { report.royalties += terms.advance; report.costTotal += terms.advance; report.divisions.label.costs += terms.advance; }
      artist.contract.advance += terms.advance; artist.contract.royalty = terms.royalty; artist.contract.publishingShare = terms.publishingShare; artist.contract.bookingShare = terms.bookingShare;
      artist.contract.endAbsWeek = absWeek + terms.years * 52; artist.contract.recouped = 0; artist.contract.startYear = s.date.year; artist.contract.type = terms.type;
      artist.contract.albumsRequired = terms.albums; artist.contract.albumsDelivered = 0; artist.contract.albumDeliveryReleaseIds = []; artist.contract.overdueNotified = false;
      artist.loyalty = clamp(artist.loyalty + 8, 0, 100); artist.happiness = clamp(artist.happiness + 6, 0, 100);
      news(s, `📝 【自动续约】${artist.name} 与公司续签 ${terms.years} 年`, 'good', `${staff?.name ?? '经纪人'} 按自动续约授权与 ${artist.name} 完成续约：预付金 $${terms.advance.toLocaleString()}，艺人版税 ${(terms.royalty * 100).toFixed(1)}%${terms.type === 'full360' || terms.type === 'indentured' ? `，词曲分成 ${(terms.publishingShare * 100).toFixed(0)}%，商务分成 ${(terms.bookingShare * 100).toFixed(0)}%` : ''}${terms.albums > 0 ? `，新合约专辑承诺 ${terms.albums} 张` : ''}。`, 'staff', '📝');
      continue;
    }
    // 否则生成续约谈判事件（留给老板 / 或未授权自动续约时）
    artist.cooldowns['renewPromptAbs'] = absWeek;
    const typeName = { full360: '全约（360）', recording: '唱片约', management: '经纪约', distribution: '发行授权约', indentured: '卖身契' }[terms.type];
    const reduceAdv = Math.round(terms.advance * 0.78 / 500) * 500;
    const ev: PendingEvent = {
      id: `ev${s.seq++}_r`, defId: 'contract_renewal', category: 'label',
      title: `📝 ${artist.name} 的合约即将到期`,
      text: `${artist.name} 的${typeName}将在约 ${remain} 周后到期（艺人快乐 ${Math.round(artist.happiness)} / 忠诚 ${Math.round(artist.loyalty)}）。对方提出的续约条件：预付金 $${terms.advance.toLocaleString()}，艺人版税 ${(terms.royalty * 100).toFixed(1)}%，年限 ${terms.years} 年${terms.albums > 0 ? `，新合约专辑承诺 ${terms.albums} 张原创录音室专辑` : ''}${terms.type === 'full360' || terms.type === 'indentured' ? `，公司词曲分成 ${(terms.publishingShare * 100).toFixed(0)}%、商务分成 ${(terms.bookingShare * 100).toFixed(0)}%` : terms.type === 'distribution' ? `（艺人保留母带，拿 ${(terms.royalty * 100).toFixed(0)}% 唱片收入分成）` : ''}。${commit.left > 0 ? `当前合约还欠 ${commit.left} 张录音室专辑（已交付 ${commit.delivered}/${commit.required}），年限到了也不能单方面解约；续签会重置专辑承诺。` : '若到期前未续约，艺人将离队；创作型歌手离队后若母带归公司，可能重录旧作。'}`,
      absWeek, year: s.date.year, week: s.date.week, artistId: artist.id,
      choices: [
        {
          id: 'a', label: `接受续约条件（预付 $${terms.advance.toLocaleString()}，${terms.years} 年）`, hint: `支付 ${terms.advance.toLocaleString()} · 忠诚 +8、快乐 +6`, recommended: true,
          outcomeText: `双方愉快地续签了 ${terms.years} 年合约，${artist.name} 吃下了定心丸。`,
          effects: [{ kind: 'cash', amount: -terms.advance }, { kind: 'artistStat', artistId: artist.id, stat: 'loyalty', delta: 8 }, { kind: 'artistStat', artistId: artist.id, stat: 'happiness', delta: 6 }],
          payload: { renew: terms } as never,
        },
        {
          id: 'b', label: `尝试压价（预付降到 $${reduceAdv.toLocaleString()}）`, hint: artist.loyalty >= 52 ? '对方大概率买账：省下一笔，但忠诚 -3' : '对方并不好糊弄：可能谈崩，快乐 -10、忠诚 -10',
          outcomeText: artist.loyalty >= 52 ? '经过一番拉锯，对方接受了略低的预付金，续约完成。' : '对方觉得公司缺乏诚意，谈判破裂，续约蒙上阴影。',
          effects: artist.loyalty >= 52
            ? [{ kind: 'cash', amount: -reduceAdv }, { kind: 'artistStat', artistId: artist.id, stat: 'loyalty', delta: -3 }]
            : [{ kind: 'artistStat', artistId: artist.id, stat: 'happiness', delta: -10 }, { kind: 'artistStat', artistId: artist.id, stat: 'loyalty', delta: -10 }],
          payload: artist.loyalty >= 52 ? { renew: { ...terms, advance: reduceAdv } } : undefined as never,
        },
        { id: 'c', label: commit.left > 0 ? '不续约，先履行完剩余专辑承诺' : '不再续约，到期后好聚好散', hint: commit.left > 0 ? `还欠 ${commit.left} 张专辑：交齐前不会离队，到期后需谈判豁免或续签` : '艺人将在约 10 周内离队（或更早：立即解约）', outcomeText: commit.left > 0 ? `公司暂不续约，${artist.name} 将先履行剩余的 ${commit.left} 张专辑承诺。` : `公司决定不再续约，${artist.name} 将在合约到期后离开。`, effects: [] },
      ],
    };
    s.pendingEvents.push(ev);
  }
}


/** 艺人想法演化：根据现实参数（年龄、流派、人设、特质、知名度、时代、心情）缓慢变化；
 * “想开了”（大胆尺度/性感写真意愿）是一次性单向决定——不想脱的艺人可能某天想开了就愿意脱，但一旦想开不会反复横跳；主题偏好也会逐渐淘汰旧主题、不再加回。 */
function evolveArtistIdeas(s: GameState, artist: Artist, rng: Rng, year: number): void {
  const prefs = artist.prefs;
  if (!prefs) return;
  const abs = s.date.absWeek;
  const persona = artist.persona ?? 'clean';
  // 1) 大胆尺度意愿（一次性单向：null/未想开 → 想开）
  const openScore = 26
    + clamp((artist.fame - 20) * 0.35, -10, 22)
    + (artist.age >= 20 && artist.age <= 34 ? 14 : artist.age < 20 ? -22 : artist.age <= 42 ? 0 : -10)
    + (persona === 'sexy' ? 28 : persona === 'luxury' ? 10 : persona === 'rebel' ? 8 : persona === 'clean' ? -16 : 0)
    + ((['pop', 'disco', 'funk', 'rnb', 'latin', 'hiphop', 'edm', 'synthpop'].includes(artist.genre) || ['pop', 'rnb', 'hiphop', 'latin', 'edm'].includes(genreFamilyOf(artist.genre))) ? 12 : ['country', 'folk', 'jazz'].includes(genreFamilyOf(artist.genre)) ? -8 : 0)
    + (artist.traits.includes('party') ? 14 : 0) + (artist.traits.includes('drama') ? 8 : 0)
    + (artist.traits.includes('glassheart') ? -10 : 0) + (artist.traits.includes('pride') ? -8 : 0)
    + (year >= 1995 ? 8 : 0) + clamp((artist.happiness - 55) * 0.15, -6, 8) + (artist.fans > 500000 ? 6 : 0)
    - clamp((prefs.mediaShy - 45) * 0.1, -4, 6);
  if (prefs.openChosen == null) {
    prefs.openChosen = openScore >= 74;
    if (prefs.openChosen) prefs.openWeek = abs;
  }
  if (!prefs.openChosen && openScore >= 60 && rng.chance(0.045)) {
    prefs.openChosen = true; prefs.openWeek = abs; prefs.explicitOK = true; prefs.ideasWeek = abs;
    prefs.ideasNote = '想开了：不再抗拒大胆尺度（性感写真 / 舞台造型 / 大尺度表达）';
    artist.buzz = clamp((artist.buzz ?? 20) + 4, 0, 100);
    artist.happiness = clamp(artist.happiness + 2, 0, 100);
    news(s, `🔥 ${artist.name} 想开了：不再抗拒大胆尺度`, 'drama', `随着阅历、名气与自信增长，${artist.name} 对性感写真、大胆舞台造型与更大尺度的表达不再抗拒（“愿意脱了”），今后也更愿意接下大胆时尚资源；这种想法一旦想开不会反复，也不会再缩回去。`, 'player', '🔥');
  }
  // 2) 其他想法：每 12 周内不重复变化，26 周才考虑换偏好主题，一次只改一点
  if (prefs.ideasWeek != null && abs - prefs.ideasWeek < 12) return;
  const ageGroup = artist.age <= 24 ? 'young' : artist.age <= 34 ? 'youngadult' : artist.age <= 45 ? 'adult' : 'senior';
  const AGE_THEME_BONUS: Record<string, string[]> = {
    young: ['青春', '暗恋', '初恋', '校园', '派对', '梦想', '反叛', '热血', '二次元', '游戏', '自由', '友情', '毕业', '成长'],
    youngadult: ['爱情', '失恋', '成长', '都市', '职场', '奋斗', '夜生活', '旅行', '自我探索', '治愈', '公路', '微醺', '金钱', '网络时代', '梦想'],
    adult: ['怀旧', '故乡', '亲情', '治愈', '秋天', '冬天', '信仰与救赎', '告别', '感恩', '时代呼声', '自由', '自我探索', '旅行', '微醺', '秘密'],
    senior: ['怀旧', '故乡', '亲情', '感恩', '信仰与救赎', '告别', '秋天', '冬天', '治愈', '时代呼声', '自由', '童年'],
  };
  const bonus = AGE_THEME_BONUS[ageGroup];
  const changes: string[] = [];
  let changed = false;
  // 2a) 偏好主题：约每 2–3 年可能调整一次；淘汰一个不再合拍的主题（加入 droppedThemes 永不回加），再按参数权重加一个新主题
  if (abs - (prefs.ideasWeek ?? -999) >= 26 && rng.chance(0.32)) {
    prefs.droppedThemes ??= [];
    const cur = prefs.themes.filter((t) => THEME_MAP[t]);
    if (cur.length >= 2) {
      const dropCand = cur.slice().sort((a, b) => {
        const sa = (AGE_THEME_BONUS[ageGroup].includes(a) ? 2 : 0) + (genreMatches(THEME_MAP[a]?.synergy, artist.genre) ? 1.5 : 0);
        const sb = (AGE_THEME_BONUS[ageGroup].includes(b) ? 2 : 0) + (genreMatches(THEME_MAP[b]?.synergy, artist.genre) ? 1.5 : 0);
        return sa - sb;
      })[0];
      const options = THEMES.filter((t) => !cur.includes(t.name) && !prefs.droppedThemes!.includes(t.name) && t.name !== '节日' && t.name !== '圣诞');
      if (dropCand && options.length > 0) {
        const target = rng.weighted(options.map((t) => {
          let w = 1;
          if (genreMatches(t.synergy, artist.genre)) w += 2.2;
          if (bonus.includes(t.name)) w += 3;
          if (prefs.artistic > 65 && ['自我探索', '时代呼声', '梦境', '奇幻', '黑色幽默', '秘密', '自由', '彩虹'].includes(t.name)) w += 1.5;
          if (prefs.mediaShy < 40 && ['派对', '夜生活', '网络时代', '热血', '游戏'].includes(t.name)) w += 1;
          if (artist.traits.includes('party') && ['派对', '夜生活', '微醺'].includes(t.name)) w += 2;
          return { value: t.name, weight: w };
        }));
        prefs.themes = cur.filter((x) => x !== dropCand).concat(target).slice(0, 4);
        if (!prefs.droppedThemes.includes(dropCand)) prefs.droppedThemes.push(dropCand);
        if (prefs.droppedThemes.length > 8) prefs.droppedThemes = prefs.droppedThemes.slice(-8);
        changes.push(`不再偏爱「${dropCand}」，开始想做「${target}」主题`);
        changed = true;
      }
    }
  }
  // 2b) 艺术倾向 / 曝光抗拒：向由艺人参数决定的目标缓慢靠拢（单次最多 ±4，不来回跳）
  const targetArtistic = clamp(Math.round(40 + (artist.stats.writing - 50) * 0.5 + (artist.traits.includes('genius') ? 14 : 0) + (artist.traits.includes('stubborn') ? 10 : 0) + (artist.reinvention ? 12 : 0) + (artist.fame > 60 ? -4 : 4) + (year >= 2005 ? 4 : 0)), 12, 92);
  if (Math.abs(targetArtistic - prefs.artistic) >= 6) {
    const step = clamp(Math.round((targetArtistic - prefs.artistic) * 0.35), -4, 4) || (targetArtistic > prefs.artistic ? 1 : -1);
    prefs.artistic = clamp(prefs.artistic + step, 12, 94);
    changes.push(`艺术倾向 ${prefs.artistic - step} → ${prefs.artistic}（${step > 0 ? '更想做自己的作品' : '更愿意拥抱商业与市场'}）`);
    changed = true;
  }
  const targetShy = clamp(Math.round(44 - (artist.fame - 30) * 0.32 + (artist.age < 28 ? 6 : artist.age > 38 ? -4 : 0) + (artist.traits.includes('glassheart') ? 14 : 0) - (artist.traits.includes('drama') ? 14 : 0) + (persona === 'cool' ? 8 : 0) - (prefs.openChosen ? 8 : 0)), 8, 90);
  if (Math.abs(targetShy - prefs.mediaShy) >= 8) {
    const step = clamp(Math.round((targetShy - prefs.mediaShy) * 0.3), -4, 4) || (targetShy > prefs.mediaShy ? 1 : -1);
    prefs.mediaShy = clamp(prefs.mediaShy + step, 8, 92);
    changes.push(`对曝光型通告的抗拒 ${prefs.mediaShy - step} → ${prefs.mediaShy}（${step > 0 ? '更想保持距离' : '更愿意上节目/接通告'}）`);
    changed = true;
  }
  if (changed) {
    prefs.ideasWeek = abs;
    prefs.ideasNote = changes.join('；');
    news(s, `🎭 ${artist.name} 的想法有了变化`, 'info', `根据年龄、时代与近况：${artist.name}${changes.join('；')}。艺人的偏好与底线会随现实慢慢变化，但“想开了/不再喜欢”是一次性决定，不会反复横跳。`, 'player', '🎭');
  }
}


/** 限定组合到期自动解散 */
export function processUnits(s: GameState): void {
  for (const u of s.units ?? []) {
    if (!u.active) continue;
    if (s.date.absWeek >= u.expiresAbsWeek) {
      u.active = false; u.endedReason = '活动期满，自动解散';
      news(s, `👋 限定组合「${u.name}」活动期满解散`, 'info', `期间限定组合「${u.name}」活动期满自动解散（共录制 ${u.singles.length} 首合作单曲）；成员各自回归个人活动。`, 'player', '👋');
    }
  }
}

/* ------------------------------- 周推进主体 ------------------------------- */

export function advanceWeek(state: GameState): GameState {
  const s = state;
  if (s.gameOver) return s;
  ensureYearEndSystem(s); // r83：旧存档迁移 / 初始化跨年榜期字段
  beginWeeklyFanAccum();
  healStuckProjects(s);
  // 记录周初粉丝/话题度，供 Era 工作台计算本周粉丝增减
  for (const a of s.artists) { a.prevFans = a.fans; a.prevDiehard = a.diehardFans; a.prevBuzz = a.buzz; }
  const { year, week, absWeek } = s.date;
  const rng = stateRng(s);
  const scale = dollarScale(year);
  const world = collectWorld(s);
  const financeDisc = financeDiscount(s);
  const promoStaffDiscount = Math.min(0.25, (roleStaff(s, 'promo')?.skill ?? 0) * 0.05);
  // r64：玩家在周推进前进行的一次性操作（签约预付、项目制作费、营销投放、并购、周边备货等）会直接改现金与累计收支，
  // 但过去不进入任何一周财报，导致财报净利率长期虚高到 90%+。这里以上周收盘为基线，把这段“周前操作”在下一份周报中兑现。
  const prevLedger = s.finance.ledger;
  const cashAtWeekStart = s.label.cash;
  let actionCosts = 0, actionRevenue = 0, reportCashStart = cashAtWeekStart;
  if (prevLedger) {
    actionCosts = Math.max(0, (s.label.totalCosts ?? 0) - prevLedger.costs);
    actionRevenue = Math.max(0, (s.label.totalRevenue ?? 0) - prevLedger.revenue);
    const actionNet = actionRevenue - actionCosts;
    const actualCashDelta = s.label.cash - prevLedger.cash;
    const unclassified = actualCashDelta - actionNet; // 测试直接改现金 / 贷款本金等非损益现金流：只调整期初现金，不伪装成利润
    reportCashStart = prevLedger.cash + unclassified;
  } else {
    // 旧存档首次推进：以当前现金与累计收支为新基线（不追溯历史操作）
    s.finance.ledger = { cash: s.label.cash, costs: s.label.totalCosts ?? 0, revenue: s.label.totalRevenue ?? 0 };
  }
  const report = emptyFinanceReport(year, week, absWeek, reportCashStart);
  report.preWeekRevenue = actionRevenue;
  report.preWeekCosts = actionCosts;
  const ctx: WeekCtx = { s, rng, year, week, absWeek, scale, world, report, financeDisc, promoStaffDiscount };

  // 0) 重置每周计数器
  s.bookings.autoAcceptedThisWeek = 0;
  let __t = profStart();

  // 1) 回归企划执行器（排期到周自动发单/发专/执行宣传节点/启动巡演）
  executeEraPlans(s, rng, report);
  processUnits(s);

  // 2) 自动化前置：自动上架商业单曲、自动接洽同步许可、商务通告、发行主管自动发行、制作主管自动立项
  autoDropRadioFirst(s, rng);
  if (roleEnabled(s, 'booking')) {
    const offers = [...s.syncOffers];
    for (const o of offers) {
      const artist = s.artists.find((a) => a.id === o.artistId);
      const minFee = Math.round(24000 * dollarScale(year) / 12);
      if (o.fee >= minFee && artist && isDelegated(s, artist, 'booking') && !(artist.prefs?.artistic && artist.prefs.artistic > 72)) applySyncOffer(s, o.id, true, report);
    }
  }
  generateSyncOffers(s, rng);
  generateBookingOffers(s, rng);
  autoAcceptBookings(s);
  // r84：品牌代言邀约刷新与商务经纪自动接洽（独立派生 RNG，不扰动主 rngState）
  refreshEndorsementOffers(s);
  autoAcceptEndorsements(s, report);
  // r85：正式音乐同步 Briefs（独立派生 RNG）与自动接单
  generateSyncBriefs(s);
  autoAcceptSyncBriefs(s, report);
  autoRenewOrPrompt(s, rng, report);
  // r1023：有主理人的子厂牌在预算与编制内自主签人（年初规划随阵容自动重排）
  labelSelfSigningPass(s);
  autoReleasePass(s, rng);
  autoProducePass(s, rng, report);
  autoTourPass(s, rng);
  autoMerchPass(s, rng, report);
  autoPromoPass(s, ctx);

  // 3) 生成广播电台收购邀约（如到期）
  generateRadioOffers(s, rng);

  profMark('0_eraAuto', __t); __t = profStart();
  // 4) 艺人周：治疗/状态/排期/通告/合同/打单期准备/转型进度
  const absW = absWeek;
  const salaryTotal = s.staff.reduce((t, x) => t + x.salary, 0);
  for (const artist of [...s.artists]) {
    if (!s.artists.includes(artist)) continue;
    // 状态与治疗倒计时
    const condRes = weeklyConditions(s, artist, rng, isDelegated(s, artist, 'schedule') && roleEnabled(s, 'manager'));
    for (const nt of condRes.news) {
      const bad = /成瘾|抑郁|精疲力竭|声带|封杀|瓶颈|失眠|焦虑|酗酒|退队|不满|紧张/.test(nt);
      const good = /康复|好转|恢复|完成|灵感|热恋|传奇|归来|获释/.test(nt);
      const tone = bad ? (artist.conditions?.some((c) => ['addiction', 'depression', 'alcohol', 'vocal_damage'].includes(c.id)) ? 'drama' : 'bad') : good ? 'good' : 'info';
      news(s, `${bad ? '🩺' : good ? '✨' : '📋'} ${nt}`, tone, undefined, 'player', bad ? '🩺' : '✨');
    }
    // 正在进行治疗/服刑：暂停工作
    if (artist.rehab) {
      if (artist.booking) {
        artist.booking = null;
        artist.fandomRep = clamp((artist.fandomRep ?? 55) - 2, 0, 100);
        artist.publicRep = clamp((artist.publicRep ?? 55) - 0.5, 0, 100);
      }
      if (artist.reinvention && artist.reinvention.phase === 'preparing') { /* 转型筹备暂停 */ }
      continue;
    }
    processArtistTraining(s, artist, report, rng);
    evolveArtistIdeas(s, artist, rng, year);
    driftMembers(artist, rng);
    // 成员退队（快乐极低 + 忠诚极低）
    if (artist.kind === 'band' && artist.members.length > 1) {
      for (const m of [...artist.members.slice(1)]) {
        if (m.happiness < 10 && m.loyalty < 20 && rng.chance(0.14)) {
          artist.members = artist.members.filter((x) => x.id !== m.id);
          recomputeBandStats(artist);
          artist.chemistry = clamp((artist.chemistry ?? 70) + 10, 20, 95);
          artist.happiness = clamp(artist.happiness - 8, 0, 100);
          artist.stress = clamp(artist.stress + 8, 0, 100);
          artist.buzz = clamp((artist.buzz ?? 25) + 12, 0, 100);
          news(s, `💔 ${artist.name} 成员 ${m.name}（${m.role}）宣布离队`, 'drama', `${m.name} 因长期不满与创作分歧选择退出 ${artist.name}。乐队以剩余 ${artist.members.length} 人阵容继续，整体实力与团队默契都受到影响。`, 'player', '💔');
          break;
        }
      }
    }
    // 巡演中：跳过常规排期（巡演模块单独结算）；排练/演出期间录音暂停
    const touring = isTouringNow(s, artist);
    const hasRecording = s.projects.some((p) => p.artistId === artist.id && p.status === 'recording');
    if (!touring && !hasRecording) {
      const auto = isDelegated(s, artist, 'schedule') && roleEnabled(s, 'manager');
      let assignment: ArtistAssignment = artist.assignment;
      if (auto) {
        assignment = chooseAutoAssignment(s, artist, rng);
        artist.assignment = assignment;
      }
      applyAssignment(s, artist, assignment, rng, report);
      // 经纪人技能：降低压力、提高成长（若有专属经纪人）
      const agent = agentOf(s, artist);
      if (agent && agent.enabled) {
        artist.stress = clamp(artist.stress - 0.5 * agent.skill * 0.4, 0, 100);
        if (artist.happiness < 45) artist.happiness = clamp(artist.happiness + 0.3 * agent.skill * 0.5, 0, 100);
        if (agent.specialtyGenre === artist.genre) queueFans(artist, 1.0008, 0, 0);
      }
      if (s.automation.managerEnabled && isDelegated(s, artist, 'schedule')) {
        // 自动方针下的微调
      }
    }
    // 商务通告结算
    if (artist.booking) {
      const bk = artist.booking;
      const share = artist.contract.bookingShare ?? 0;
      const companyRev = bk.weeklyFee * share;
      report.revenueTotal += companyRev; report.bookingRevenue += companyRev; report.divisions.management.revenue += companyRev;
      report.bookingFeeRevenue = (report.bookingFeeRevenue ?? 0) + companyRev;
      artist.contract.totalEarned = (artist.contract.totalEarned ?? 0) + companyRev;
      recoupAdvanceFromAncillary(artist, companyRev, share);
      artist.energy = clamp(artist.energy - bk.energyPerWeek * (artist.traits.includes('nightowl') ? 1.2 : 1), 0, 100);
      artist.stress = clamp(artist.stress + bk.stressPerWeek, 0, 100);
      // r58：名气越高，常规通告带来的知名度增量越小（新人上综艺刷脸有效，巨星再上综艺不会变成「更红」）
      const bookingFameRoom = 0.2 + 0.8 * clamp(1 - artist.fame / 100, 0.08, 1);
      artist.fame = clamp(artist.fame + bk.famePerWeek * bookingFameRoom, 0, 100);
      queueFans(artist, 1 + bk.fansPctPerWeek, 0.0012, 0.0004);
      if (bk.type === '电台节目') bumpRadioRep(artist, 0.28);
      if (bk.type === '代言') artist.publicRep = clamp((artist.publicRep ?? 55) + 0.12, 0, 100);
      if (bk.type === '综艺' || bk.type === '直播') artist.buzz = clamp((artist.buzz ?? 25) + 0.25, 0, 100);
      const shy = artist.prefs?.mediaShy ?? 40;
      const artistic = artist.prefs?.artistic ?? 50;
      if (shy > 58 && ['综艺', '直播', '代言'].includes(bk.type)) {
        artist.happiness = clamp(artist.happiness - 1.1, 0, 100);
        artist.fandomRep = clamp((artist.fandomRep ?? 55) - 0.2, 0, 100);
      }
      if (artistic > 64 && ['综艺', '直播'].includes(bk.type)) {
        artist.happiness = clamp(artist.happiness - 0.9, 0, 100);
        artist.fandomRep = clamp((artist.fandomRep ?? 55) - 0.2, 0, 100);
      }
      if (bk.type === '商演' || bk.type === '巡演') artist.fandomRep = clamp((artist.fandomRep ?? 55) + 0.1, 0, 100);
      if (bk.type === '电台节目') {
        artist.publicRep = clamp((artist.publicRep ?? 55) + 0.15, 0, 100);
        const prone = gaffeProne(artist);
        if (prone > 0 && rng.chance(clamp(0.05 * (0.4 + prone / 100), 0.01, 0.12))) {
          artist.publicRep = clamp((artist.publicRep ?? 55) - 3, 0, 100);
          artist.fandomRep = clamp((artist.fandomRep ?? 55) - 1.5, 0, 100);
          artist.buzz = clamp((artist.buzz ?? 25) + 7, 0, 100);
          artist.stress = clamp(artist.stress + 3, 0, 100);
          news(s, `🎙️ ${artist.name} 在电台直播中失言翻车`, 'bad', `${artist.name} 在电台直播访谈里一句不过脑子的发言让主持人当场愣住，片段被听众录下传到网上，引发吐槽（公众口碑 -3、粉圈口碑 -1.5、话题度 +7）。`, 'player', '🎙️');
        }
      }
      if (bk.type === '合唱') {
        const active = s.releases.filter((r) => r.artistId === artist.id && r.launched && s.date.absWeek - r.releaseAbsWeek <= 16 && r.heat > 6).sort((a, b) => b.heat - a.heat)[0];
        if (active) { active.heat = clamp(active.heat + 3.2, 0, 100); active.radioMomentum = clamp(active.radioMomentum + 0.015, 0, 1.25); }
        artist.buzz = clamp((artist.buzz ?? 25) + 0.5, 0, 100);
        artist.fandomRep = clamp((artist.fandomRep ?? 55) + 0.08, 0, 100);
      }
      // 高曝光类通告累积公众疲劳
      if (bk.type === '综艺' || bk.type === '直播') artist.fatigue = clamp((artist.fatigue ?? 10) + 0.9, 0, 100);
      else if (bk.type === '电台节目' || bk.type === '跨界') artist.fatigue = clamp((artist.fatigue ?? 10) + 0.35, 0, 100);
      bk.weeksLeft -= 1;
      if (bk.weeksLeft <= 0) {
        artist.booking = null;
        const happyNote = shy > 58 && ['综艺', '直播', '代言'].includes(bk.type) ? ' 艺人终于熬完了这个通告，松了一口气。' : ' 合作愉快，双方都表示满意。';
        news(s, `✅ ${artist.name} 完成通告「${bk.title}」`, 'info', `${artist.name} 顺利完成了为期 ${bk.totalWeeks} 周的通告，酬劳与曝光都已入账。${happyNote}`, 'player', bk.icon);
      }
    }
    // 转型筹备倒计时
    if (artist.reinvention && artist.reinvention.phase === 'preparing') {
      artist.reinvention.weeksLeft -= 1;
      artist.stress = clamp(artist.stress + 0.8, 0, 100);
      if (artist.reinvention.weeksLeft <= 0) completeReinventionPreparing(s, artist, rng);
    }
    // 包装依赖度自然消退、媒体冷遇倒计时、电台封杀倒计时
    artist.manufactured = clamp((artist.manufactured ?? 0) - 0.32, 0, 100);
    if ((artist.mediaPenaltyWeeks ?? 0) > 0) { artist.mediaPenaltyWeeks = (artist.mediaPenaltyWeeks ?? 0) - 1; if (artist.mediaPenaltyWeeks <= 0) { artist.mediaPenaltyWeeks = 0; news(s, `📰 媒体对 ${artist.name} 的冷遇逐渐消退`, 'info', `时间冲淡了一切，乐评人与媒体开始重新以作品看待 ${artist.name}。`, 'player', '📰'); } }
    if ((artist.radioBanWeeks ?? 0) > 0) {
      artist.radioBanWeeks = (artist.radioBanWeeks ?? 0) - 1;
      if (artist.radioBanWeeks <= 0) { artist.radioBanWeeks = 0; artist.radioBanReason = undefined; news(s, `📻 电台解封 ${artist.name}`, 'good', `随着风波过去，各大电台恢复播放 ${artist.name} 的歌曲，封杀正式解除。`, 'player', '📻'); }
    }
    // 口碑与话题度每周漂移
    driftReputationAndFans(s, artist, rng);
    // 技能成长
    growArtistWeekly(s, artist, rng);
    // r1014：衰老衰减（全局统一）——年纪越大掉得越快；唱功差、没创作能力（纯靠公司喂）掉得最狠；出道爆红有基本盘者打三折托底
    const ageDec = agingDecayWeekly(artist, s.date.year);
    if (ageDec.fansMult < 1) {
      queueFans(artist, ageDec.fansMult, -0.0006, 0);
      artist.fame = clamp(artist.fame * ageDec.fameMult, 0, 100);
    }
    // 合约到期保护（正常在 autoRenewOrPrompt 已处理，这里再确保一次；欠专辑的艺人不能离队）
    if (artist.contract.endAbsWeek <= absW && s.artists.includes(artist)) {
      if (albumCommitmentOf(artist, absW).left <= 0) applyEffects(s, [{ kind: 'artistLeave', artistId: artist.id }]);
    }
    artist.history.weeks = (artist.history.weeks ?? 0) + 1;
  }
  // r100：离队艺人实时状态演化（自由身 / 独立发展 / 休整 / 签约对手厂牌 / 隐退）
  processAlumniWeek(s, rng);

  // 5) 录制项目推进（r57：同一艺人可同时排多个企划——按创建顺序逐个录制：队首正常推进并计入周成本/体力，其余「排队中」等待，不扣费不耗体力）
  const queueActiveArtists = new Set<string>();
  for (const project of s.projects) {
    if (project.status !== 'recording') continue;
    if (queueActiveArtists.has(project.artistId)) continue; // 该艺人已有队首企划在录，本企划排队中
    queueActiveArtists.add(project.artistId);
    const artist = s.artists.find((a) => a.id === project.artistId);
    if (!artist) continue;
    if (artist.rehab || isTouringNow(s, artist)) {
      if (!project.paused) { project.paused = true; project.notes.push({ absWeek, year, week, text: artist.rehab ? `${artist.name} 正在${artist.rehab.label}，录音计划暂缓。` : `${artist.name} 正在巡演，录音计划暂停，巡演结束后继续。` }); if (project.notes.length > 24) project.notes.shift(); }
      continue;
    }
    project.paused = false;
    // 曲目越多每周录制成本越高（旧固定曲目数企划录制期间曲目尚未生成，仍按基础周成本）
    const cost = Math.round(projectWeeklyBill(project) * (1 - financeDisc));
    project.totalCost += cost;
    report.costTotal += cost; report.production += cost; report.divisions.label.costs += cost;
    const cmod = conditionMods(artist);
    const agent = agentOf(s, artist);
    const mod = (artist.energy < 25 ? 0.55 : artist.energy < 45 ? 0.8 : 1) * (artist.stress > 80 ? 0.75 : 1) * (artist.traits.includes('workaholic') ? 1.1 : 1) * cmod.progress * (artist.kind === 'band' ? clamp(0.9 + ((artist.chemistry ?? 80) - 70) * 0.002, 0.82, 1.08) : 1) * (1 + (agent?.skill ?? 0) * 0.015);
    const step = (100 / project.weeksTotal) * mod;
    project.progress = clamp(project.progress + step, 0, 100);
    project.weeksLeft = Math.max(0, Math.ceil(project.weeksTotal - (project.progress / 100) * project.weeksTotal));
    artist.energy = clamp(artist.energy - project.energyDrain * 0.45, 0, 100);
    artist.stress = clamp(artist.stress + 1.5, 0, 100);
    if (project.openEnded) {
      // 开放式录制：不预设曲目数，每周录出一首新歌；基础周期（进度 100%）后仍可继续录，录到满意由玩家点「完成录制」
      rollOpenEndedTrack(s, rng, project, artist);
      if (project.progress >= 100 && project.autoRelease && roleEnabled(s, 'release') && isDelegated(s, artist, 'release')) {
        const fres = finishOpenProject(s, rng, project, artist);
        if (fres.ok) {
          const q = project.tracks.reduce((t, x) => t + x.quality, 0) / Math.max(1, project.tracks.length);
          const h = project.tracks.reduce((t, x) => t + x.hook, 0) / Math.max(1, project.tracks.length);
          news(s, `🎉 ${artist.name} 的《${project.title}》录制完成！`, 'good', `共 ${project.tracks.length} 首曲目（不预设曲目数），平均质量 ${Math.round(q)} / 抓耳度 ${Math.round(h)}，企划整体性 ${project.cohesion}。发行主管将按计划安排发行。`, 'player', '🎧');
          project.autoStage = undefined; project.autoMarkerAbsWeek = undefined;
        }
      }
    } else {
      // 制作日志
      if (rng.chance(0.8) && project.notes.length < 26) project.notes.push({ absWeek, year, week, text: studioNote(artist, project, artist.energy, rng) });
      if (project.progress >= 100) {
        finalizeProject(s, project, artist, rng);
        const q = project.tracks.reduce((t, x) => t + x.quality, 0) / Math.max(1, project.tracks.length);
        const h = project.tracks.reduce((t, x) => t + x.hook, 0) / Math.max(1, project.tracks.length);
        const typeName = project.type === 'single' ? '单曲' : project.type === 'ep' ? 'EP' : '专辑';
        news(s, `🎉 ${artist.name} 的${typeName}《${project.title}》录制完成！`, 'good', `共 ${project.tracks.length} 首曲目，平均质量 ${Math.round(q)} / 抓耳度 ${Math.round(h)}，企划整体性 ${project.cohesion}。${project.autoRelease && roleEnabled(s, 'release') && isDelegated(s, artist, 'release') ? '发行主管将按计划安排发行。' : '发片节奏由老板亲自拍板：前往「制作」页面筹备发行，或为其制定回归企划。'}`, 'player', '🎧');
        project.autoStage = undefined; project.autoMarkerAbsWeek = undefined;
      }
    }
  }

  profMark('1_artistsAndProduction', __t); __t = profStart();
  // 6) 周边、巡演、发行周结算
  const __tm = profStart();
  processMerch(s, rng, report);
  profMark('2a_merch', __tm);
  // r80：超级粉丝经济周结算（会员订阅 + 进行中的粉丝众筹；只写 report / 状态）
  processSuperfanWeek(s, rng, report);
  // r84：品牌代言周结算（签约金已在接受时入账；周付 + 联名分成 + 道德条款审查 + 到期 / 续约）
  processEndorsements(s, report);
  // r85：正式音乐同步授权周结算（后端版税流 + 授权期到期归档 + 曲库出售终止）
  processSyncLicenses(s, report);
  // r86：粉圈打投周结算（平台 / 论坛审计、加成生效、粉圈疲劳与监控消退）
  processFanOps(s, report);
  const __tt = profStart();
  processTours(s, rng, report, world);
  profMark('2b_tours', __tt);
  // 先单曲后专辑，保证专辑 TEA/SEA 能读到本周关联单曲数据
  // 仅结算仍活跃的作品：未发行的、发行 130 周内的、热度尚存的、仍在投放/俱乐部/地区营销的、节日季的、带临时加成的
  // （休眠作品冻结在曲库中，不再每周重复结算，大幅提升后期性能）
  const isActiveRelease = (r: Release): boolean => {
    if (r.releaseAbsWeek > absWeek) return false;
    if (!findArtistById(s, r.artistId)) return false;
    if (!r.launched) return true;
    const age = absWeek - r.releaseAbsWeek;
    if (age <= 130) return true;
    if (r.heat > 3 && age <= 312) return true; // 旧作残留热度最多按 6 年活跃期处理，避免后期数百张老作品每周重复结算
    if (Object.values(r.campaign.levels).some((v) => (v ?? 0) > 0)) return true;
    if (r.clubCampaign || (r.regionMarketing && Object.keys(r.regionMarketing).length > 0)) return true;
    if (r.isHoliday && (week >= 42 || week <= 7)) return true;
    if ((r.viralBoost?.weeksLeft ?? 0) > 0 || (r.salesBoost?.weeksLeft ?? 0) > 0) return true;
    if ((r.dropBoostWeeks ?? 0) > 0 || (r.reissueGlow ?? false)) return true;
    // r57：豪华版 / 现场版 / 周年纪念版等特别版本在售期间，原版保持活跃结算——特别版本的销量 / 榜单点数 / 认证会并入原版（原版必须每周先算完自身数据）
    if (!r.editionType && r.kind === 'album' && s.releases.some((e) => e.originalReleaseId === r.id && e.launched && !e.soldCatalog && absWeek - e.releaseAbsWeek <= 130)) return true;
    // r42/r44：已付费预约拍台的当周 + 拍台结算后的 3 周跟进期保持活跃结算（老歌重新拍台会被重新激活；已售曲库不再占用活跃结算）
    if (!r.soldCatalog && ((r.usRadio?.plan && r.usRadio.plan.bookedWeekAbs >= absWeek) || (r.usRadio?.promotedUntilAbs ?? 0) >= absWeek)) return true;
    return false;
  };
  // r45：先清理无法结算的孤儿拍台预约（预约后艺人离队/被解约）并退款，避免已付拍台费打水漂（r47：退款冲减当周宣传成本，随财报统一结算）
  refundOrphanRadioPlans(s, report);
  const dueReleases = s.releases.filter(isActiveRelease);
  // 先单曲后专辑；同专辑内原版排在特别版本之前（r57：特别版本在 processReleaseWeek 末尾把本周数据并入原版，原版必须先完成自身结算）
  dueReleases.sort((a, b) => (a.kind === b.kind ? ((a.editionType ? 1 : 0) - (b.editionType ? 1 : 0)) : a.kind === 'single' ? -1 : 1));
  // r59：乐迷社区——在本周作品正式上线前生成首周预测贴（需要发行前的艺人/宣传配置）
  prepareCommunityPredictions(s, absWeek);
  const __tr = profStart();
  for (const rel of dueReleases) {
    if (!rel.launched && rel.releaseAbsWeek > absWeek) continue;
    processReleaseWeek(s, rel, ctx);
  }
  profMark('2c_releases', __tr);
  // r78：AI 音乐周结算——训练授权年度分成到账 + 未授权风险点触发侵权诉讼（只记 report / 状态）
  processAiMusicWeek(s, report, absWeek);

  profMark('2_merchToursReleases', __t); __t = profStart();
  // 7) 对手世界刷新
  refreshRivals(s, rng);

  profMark('3_rivals', __t); __t = profStart();
  // 8) 周榜结算 + 打单期新鲜度 + 奖项外记录
  const __t3 = profStart();
  // r65：第 44 周公布长名单（ATRL Grammys 式两阶段：长名单投票 → 第 49 周公布最终提名；r92：格莱美四大通类 2019 起 8 位 → 年末终审）
  if (week >= 44 && year >= 1959) {
    const lw = ensureAwardsLonglists(s, year);
    if (lw.created) {
      publishAwardsLonglistNews(s, lw.season);
      if ((lw.season.longlists ?? []).length) postAwardsLonglistThread(s, lw.season);
    }
  }
  if (week >= 49 && year >= 1959) {
    const aw = ensureAwardsSeason(s, year);
    if (aw.created) {
      publishAwardsSeasonNews(s, aw.season);
      if (aw.season.nominations.length) postAwardsNominationThread(s, aw.season);
    }
  }
  // r98：颁奖礼按真实日期逐个揭晓（格莱美 2 月 / VMA 9 月 / AMA 11 月），不再年末同时出现
  if (s.pendingAwardCeremonies?.length) {
    const remain: typeof s.pendingAwardCeremonies = [];
    for (const pend of s.pendingAwardCeremonies) {
      if (pend.applied) continue;
      if (absWeek >= pend.targetAbsWeek) {
        pend.applied = true;
        applyAwardEffects(s, pend.shows);
        postAwardsCeremonyThread(s, pend.year, pend.shows);
      } else remain.push(pend);
    }
    s.pendingAwardCeremonies = remain;
  }
  computeWeeklyCharts(s, rng);
  // r71：格式电台榜（Pop / Country / Rhythmic / Rock / Adult / Latin / Dance / Gospel / Jazz Airplay）
  s.formatAirplay = buildFormatAirplayState(s, s.formatAirplay);
  profMark('4a_computeCharts', __t3);
  const __t2 = profStart();
  processRegionCharts(s, rng);
  profMark('4b_regionCharts', __t2);
  processRegionOps(s, rng, report);
  processMarketPlays(s);
  processDiscounts(s);
  processChartTools(s);
  processPressing(s, rng, report);
  processIdolShow(s, rng, report);
  processManufacturing(s, rng, report);
  processAcquisitions(s, rng);
  processCatalogWeek(s, rng, report); // r82：曲库投资组合周结算（收入 / 利息 / 终止权 / 强制处置 / 报价 / 市场刷新）
  updateCycles(s);
  postChartReinventionCheck(s);
  processCatalogRevival(s); // r1018：每年年初结算一次「旧作翻红 / 老歌回潮」（玩家与对手同一把尺）
  refreshArtistStatuses(s);
  // r59：乐迷社区——首周预测开奖、榜单里程碑追踪贴、回旋镖结算、吧友称号刷新
  processCommunityWeek(s, rng);
  // r1020：宣传部门（公关部）在岗时，员工自动规划并执行公关维护 + 粉丝经济（会员俱乐部 / 内容 / 掉落 / 应援 / 合规打投）
  staffFanEconomyPass(s);
  // 记录对手厂牌发行总量等平衡（略）

  profMark('4_chartsAndSystems', __t); __t = profStart();
  // 9) 总部与固定开销：薪资、租金、利息、自有电台广告收入
  const salaries = s.staff.reduce((t, x) => t + x.salary, 0);
  const rent = rentFor(s);
  const branchOverhead = Object.values(s.regionOps ?? {}).filter((o) => o.mode === 'branch').reduce((t, o) => t + regionBranchWeeklyCost(s.date.year), 0);
  // r47：海外分公司固定开销此前只计入 costTotal 未计入任何成本细项，导致详细财报成本分项之和对不上总成本；现归入其他费用
  report.salaries += salaries; report.rent += rent; report.otherCosts += branchOverhead; report.costTotal += salaries + rent + branchOverhead;
  for (const st of s.staff) {
    const div = st.role === 'manager' || st.role === 'booking' ? 'management' : st.role === 'finance' || st.role === 'head' ? 'corporate' : 'label';
    report.divisions[div].costs += st.salary;
  }
  report.divisions.corporate.costs += rent + branchOverhead;
  if (branchOverhead > 0) report.notes.push(`海外分公司每周固定运营开销 $${branchOverhead.toLocaleString()}。`);
  // 自有电台广告收入
  const radioAd = s.radioMarket.owned.reduce((t, o) => t + o.weeklyAdIncome, 0);
  if (radioAd > 0) {
    report.radioAdRevenue += radioAd; report.revenueTotal += radioAd; report.divisions.corporate.revenue += radioAd;
  }
  // 并购继承的曲库/版权净收入（含 12 周整合期爬坡与整合顾问费）
  const acqCatalog = effectiveAcquiredIncome(s);
  if (acqCatalog > 0) { report.salesRevenue += acqCatalog; report.revenueTotal += acqCatalog; report.divisions.label.revenue += acqCatalog; report.catalogIncome = (report.catalogIncome ?? 0) + acqCatalog; }
  // 现金与利息（报告净额 = 收入 - 成本；r47：本周所有收支统一走 report，周终一次结算现金）
  // 防御：若仍有未走报表的直接现金变动，归入其他收支（正常应为 0），保证现金不丢、报表与现金恒等
  const cashDrift = s.label.cash - cashAtWeekStart;
  if (Number.isFinite(cashDrift) && Math.abs(cashDrift) > 0.5) {
    if (cashDrift > 0) { report.revenueTotal += cashDrift; report.divisions.corporate.revenue += cashDrift; }
    else { report.otherCosts += -cashDrift; report.costTotal += -cashDrift; report.divisions.corporate.costs += -cashDrift; }
  }
  // r47：难度修正（轻松 收入 +12% / 成本 -6%；硬核 收入 -8% / 成本 +8%）此前只改了总收入、成本系数完全没生效；
  // 现在统一在结算前按比例缩放全部收入/成本细项、总额、事业部与单品明细，保证详细财报各分项之和仍对平总账
  const diffMod = DIFFICULTY_DEFS[s.difficulty] ?? DIFFICULTY_DEFS.normal;
  const revMult = diffMod.revMult ?? 1;
  const costMult = diffMod.costMult ?? 1;
  if (revMult !== 1) {
    for (const k of ['salesRevenue', 'streamingRevenue', 'bookingRevenue', 'fanRevenue', 'radioAdRevenue', 'sponsorRevenue', 'merchRevenue', 'tourRevenue', 'bookingFeeRevenue', 'catalogIncome'] as const) {
      if (typeof report[k] === 'number') report[k] = (report[k] as number) * revMult;
    }
    report.revenueTotal *= revMult;
    for (const d of ['management', 'label', 'corporate'] as const) report.divisions[d].revenue *= revMult;
  }
  if (costMult !== 1) {
    for (const k of ['manufacturing', 'royalties', 'promotion', 'production', 'salaries', 'rent', 'otherCosts'] as const) report[k] *= costMult;
    report.costTotal *= costMult;
    for (const d of ['management', 'label', 'corporate'] as const) report.divisions[d].costs *= costMult;
  }
  if (revMult !== 1 || costMult !== 1) {
    for (const br of report.byRelease) {
      br.revenue *= revMult; br.manufacturing *= costMult; br.royalties *= costMult; br.promo *= costMult;
      if (br.distribution != null) br.distribution *= costMult;
      if (br.overhead != null) br.overhead *= costMult;
      // r81：难度缩放后的单作品期间利润必须同步缩放发行/履约与厂牌分摊（此前漏乘导致 byRelease.profit 偏高）
      br.profit = br.revenue - br.manufacturing - br.royalties - br.promo - (br.distribution ?? 0) - (br.overhead ?? 0);
    }
  }
  // r64：把周前玩家操作的一次性收支计入本期报表（不参与难度缩放；对应累计收支已在操作发生时计入，周末不再重复累加）
  if (actionCosts > 0) {
    report.otherCosts += actionCosts;
    report.costTotal += actionCosts;
    report.divisions.corporate.costs += actionCosts;
  }
  if (actionRevenue > 0) {
    report.revenueTotal += actionRevenue;
    report.divisions.corporate.revenue += actionRevenue;
  }
  if (actionCosts > 0 || actionRevenue > 0) {
    const parts: string[] = [];
    if (actionCosts > 0) parts.push(`支出 $${Math.round(actionCosts).toLocaleString()}`);
    if (actionRevenue > 0) parts.push(`收入 $${Math.round(actionRevenue).toLocaleString()}`);
    report.notes.push(`本期含周推进前操作的一次性收支（签约预付 / 制作费 / 营销 / 并购等）：${parts.join('、')}。`);
  }
  let cashBeforeFinance = report.cashStart + (report.revenueTotal - report.costTotal) + (report.assetSales ?? 0);
  if (!Number.isFinite(cashBeforeFinance)) cashBeforeFinance = -600001 * scale;
  // r57：银行贷款周供（等额本息）——利息计入 interest、本金计入 loanPrincipal；均不受难度成本系数缩放，先于透支利息扣除
  if (s.bankLoan && s.bankLoan.outstanding > 0) {
    const due = accrueLoanWeek(s);
    if (due) {
      report.loanPrincipal = (report.loanPrincipal ?? 0) + due.principal;
      report.interest += due.interest;
      report.costTotal += due.payment;
      report.divisions.corporate.costs += due.payment;
      cashBeforeFinance -= due.payment;
      if (due.closed) {
        const closedLoan = s.bankLoan;
        s.bankLoan = null;
        news(s, '🏦 银行贷款已按期还清', 'good', `银行贷款已全部还清：本金 $${Math.round(closedLoan?.principal ?? 0).toLocaleString()}，累计支付利息 $${Math.round(closedLoan?.totalInterestPaid ?? 0).toLocaleString()}，合计 $${Math.round((closedLoan?.principal ?? 0) + (closedLoan?.totalInterestPaid ?? 0)).toLocaleString()}。`, 'player', '🏦');
      } else if (due.payment > 0) {
        report.notes.push(`银行贷款周供 $${due.payment.toLocaleString()}（其中利息 $${due.interest.toLocaleString()}、本金 $${due.principal.toLocaleString()}）；剩余本金 $${Math.round(s.bankLoan?.outstanding ?? 0).toLocaleString()}，还剩 ${s.bankLoan?.weeksLeft ?? 0} 周。`);
      }
    }
  }
  if (cashBeforeFinance < 0) {
    // r64：CFO 与银行谈授信 / 安排过桥资金，压低透支利息（每星 -8%，最高 -40%；仅透支利息，不含银行贷款固定利息）
    const fin = roleStaff(s, 'finance');
    const finRelief = roleEnabled(s, 'finance') && fin ? clamp(fin.skill * 0.08, 0, 0.4) : 0;
    const interest = Math.min(Math.round(-cashBeforeFinance * 0.015 * (1 - finRelief)), Math.round(5000 * scale));
    report.interest += interest; report.costTotal += interest; report.divisions.corporate.costs += interest;
  }
  for (const d of ['management', 'label', 'corporate'] as const) report.divisions[d].profit = report.divisions[d].revenue - report.divisions[d].costs;
  report.net = report.revenueTotal - report.costTotal;
  report.cashEnd = Number.isFinite(report.cashStart + report.net + (report.assetSales ?? 0)) ? report.cashStart + report.net + (report.assetSales ?? 0) : -999999999;
  s.label.cash = report.cashEnd;
  s.label.totalRevenue += report.revenueTotal - actionRevenue;
  s.label.totalCosts += report.costTotal - actionCosts;
  s.label.peakCash = Math.max(s.label.peakCash ?? 0, s.label.cash);
  report.byRelease.sort((a, b) => b.revenue - a.revenue);
  // 财务简报备注
  if (report.net < 0) report.notes.push(`本周净亏损 $${Math.abs(Math.round(report.net)).toLocaleString()}${report.promotion > report.revenueTotal * 0.5 ? '——宣传投放是最大支出项' : ''}。`);
  if (s.label.cash < 0) report.notes.push(`现金为负，本周利息支出 $${report.interest.toLocaleString()}（透支利息 / 贷款利息）。尽快回款或控制支出！`);
  s.finance.lastWeek = report;
  recordFinanceWeekly(s, report); // 详细财报：周历史细项 + 年度财务台账
  s.finance.ledger = { cash: s.label.cash, costs: s.label.totalCosts, revenue: s.label.totalRevenue };
  // 破产检查（沙盒模式不会破产）
  const bankruptcyLine = -600000 * scale;
  if (s.label.cash < bankruptcyLine && s.difficulty !== 'sandbox' && !s.gameOver) {
    s.gameOver = { reason: `现金跌破 $${Math.round(bankruptcyLine).toLocaleString()}，债主上门，唱片公司宣告破产。`, year, week };
    news(s, '💀 公司宣告破产', 'bad', s.gameOver.reason, 'world', '💀');
  }

  profMark('5_finance', __t); __t = profStart();
  // 10) 世界修正倒计时、事件、随机事件与自动处理
  s.worldMods = s.worldMods.filter((m) => { m.weeksLeft -= 1; return m.weeksLeft > 0; });
  triggerWeeklyEvents(s, rng);
  autoResolveEvents(s, report);

  profMark('6_events', __t); __t = profStart();
  // 11) 刷新星探市场、制作人、员工候选池
  refreshScoutPool(s, rng);
  if (absWeek >= s.producersRefreshAbsWeek) {
    // 制作人每两年更新一批，但正在录制/待发行的企划仍引用旧制作人：保留这些旧制作人直到企划发行，避免长线游玩时企划中途换人、曲目制作人丢失
    const keepIds = new Set<string>();
    for (const p of s.projects) {
      if (p.status === 'recording' || p.status === 'finished') {
        keepIds.add(p.producerId);
        for (const id of p.producerIds ?? []) keepIds.add(id);
      }
    }
    const fresh = makeProducers(s, rng);
    const kept = s.producers.filter((p) => keepIds.has(p.id) && !fresh.some((f) => f.id === p.id));
    s.producers = [...fresh, ...kept];
    s.producersRefreshAbsWeek = absWeek + 104;
  }
  if (!s.songwriters || !s.songwriters.length) ensureSongwriters(s, rng);
  if (!s.staffCandidates.length || absWeek % 26 === 0) s.staffCandidates = generateStaffCandidates(s, rng, 4);
  // 清理过期存档数据（存档瘦身：周历史/在榜追踪/本地短评/企划备注）
  compactStateWeekly(s);
  if (s.news.length > 160) s.news.length = 160;
  s.bookings.offers = s.bookings.offers.filter((o) => o.expiresAbsWeek > absWeek);

  profMark('7_poolsCompact', __t); __t = profStart();
  // r63：本周所有周期涨粉来源合并结算（每个艺人最多一次 addFans），避免多作品/多来源同周复利滚雪球
  flushWeeklyFanAccum();
  // 12) 日期推进与年终结算
  const oldEra = eraForYear(year);
  s.date.absWeek = absWeek + 1;
  if (week >= 52) {
    s.date.week = 1;
    s.date.year = year + 1;
    processYearEnd(s, year, rng);
  } else {
    s.date.week = week + 1;
  }
  profMark('8_dateYearEnd', __t);
  void oldEra;
  return s;
}

/* ------------------------------- 周函数：艺人排期 / 状态 / 成长 ------------------------------- */

function chooseAutoAssignment(s: GameState, artist: Artist, rng: Rng): ArtistAssignment {
  const bad = (artist.conditions ?? []).filter((c) => c.tone === 'bad').map((c) => c.id);
  const severe = bad.some((id) => ['burnout', 'depression', 'addiction', 'alcohol', 'vocal_damage', 'anxiety'].includes(id));
  const scale = dollarScale(s.date.year);
  const canVacation = s.label.cash > 5000 * scale && !artist.tourId;
  if (artist.policy === 'recover') return artist.stress > 68 && canVacation ? 'vacation' : 'rest';
  if (severe && ['burnout', 'depression', 'addiction', 'vocal_damage'].some((id) => bad.includes(id))) return 'rest';
  if (artist.energy < 32 || artist.stress > 72) return artist.stress > 78 && canVacation ? 'vacation' : 'rest';
  if (artist.policy === 'hit') {
    if (artist.creativity < 24) return 'write';
    const hasHot = s.releases.some((r) => r.artistId === artist.id && r.launched && s.date.absWeek - r.releaseAbsWeek <= 12 && r.heat > 22);
    if (hasHot && artist.energy > 46) return 'promo';
    const st = effectiveStats(artist);
    return st.stage < 62 ? 'rehearse' : 'write';
  }
  // balanced
  if (artist.creativity < 34) return 'write';
  if (artist.energy < 56) return 'rest';
  const st = effectiveStats(artist);
  if (st.stage < 56 || (artist.kind === 'band' && (artist.chemistry ?? 80) < 62)) return 'rehearse';
  const r = rng.next();
  return r < 0.42 ? 'write' : r < 0.74 ? 'rehearse' : 'promo';
}

export function applyAssignment(s: GameState, artist: Artist, assignment: ArtistAssignment, rng: Rng, report?: FinanceReport): void {
  const agent = agentOf(s, artist);
  const aSkill = agent && agent.enabled ? agent.skill : 0;
  const scale = dollarScale(s.date.year);
  switch (assignment) {
    case 'rest':
      artist.energy = clamp(artist.energy + 7 * (artist.traits.includes('workaholic') ? 0.75 : 1) * (1 + aSkill * 0.03), 0, 100);
      artist.stress = clamp(artist.stress - 4.6 * (1 + aSkill * 0.04), 0, 100);
      artist.happiness = clamp(artist.happiness + 1.2, 0, 100);
      artist.creativity = clamp(artist.creativity + 0.8, 0, 100);
      artist.fatigue = clamp((artist.fatigue ?? 10) - 2.2, 0, 100);
      break;
    case 'write':
      artist.creativity = clamp(artist.creativity + (6 + (artist.traits.includes('genius') ? 1.8 : 0) + (artist.traits.includes('nightowl') ? 1.5 : 0)) * (1 + aSkill * 0.05), 0, 100);
      artist.stress = clamp(artist.stress + 1.8, 0, 100);
      artist.energy = clamp(artist.energy - 1.8, 0, 100);
      artist.happiness = clamp(artist.happiness + (artist.prefs?.artistic && artist.prefs.artistic > 60 ? 0.9 : 0.3), 0, 100);
      if (hasCondition(artist, 'writer_block') || (artist.conditions ?? []).some((c) => c.id === 'writer_block')) { if (rng.chance(0.2 + aSkill * 0.04)) { removeCondition(artist, 'writer_block'); news(s, `✏️ ${artist.name} 打破了创作瓶颈`, 'good', '在连续几周的闭关写作后，TA 终于写出了让自己满意的新歌。', 'player', '✏️'); } }
      break;
    case 'rehearse':
      artist.energy = clamp(artist.energy - 2.8, 0, 100);
      artist.stress = clamp(artist.stress + 1.2, 0, 100);
      artist.happiness = clamp(artist.happiness + 0.6, 0, 100);
      if (artist.kind === 'band') artist.chemistry = clamp((artist.chemistry ?? 80) + 0.7, 20, 99);
      // 舞台实力成长（年轻/低数值更快）
      if (artist.stats.stage < 92 && rng.chance(clamp(0.03 + (artist.growth ?? 30) / 1100 + aSkill * 0.01, 0.02, 0.16))) {
        artist.stats.stage = clamp(artist.stats.stage + 1, 5, 97);
        if (artist.members.length > 1) { const m = rng.pick(artist.members); m.stats.stage = clamp(m.stats.stage + 1, 5, 98); }
      }
      break;
    case 'promo': {
      artist.energy = clamp(artist.energy - 3, 0, 100);
      artist.stress = clamp(artist.stress + 1.8, 0, 100);
      artist.happiness = clamp(artist.happiness + ((artist.prefs?.mediaShy ?? 40) > 62 ? -0.8 : 0.5), 0, 100);
      queueFans(artist, 1.0016, 0, 0.0002);
      artist.fame = clamp(artist.fame + 0.035, 0, 100);
      artist.publicRep = clamp((artist.publicRep ?? 55) + 0.06, 0, 100);
      const active = s.releases.find((r) => r.artistId === artist.id && r.launched && s.date.absWeek - r.releaseAbsWeek <= 16 && r.heat > 8);
      if (active) { active.heat = clamp(active.heat + 0.9, 0, 100); active.radioMomentum = clamp(active.radioMomentum + 0.008, 0, 1.25); }
      break;
    }
    case 'vacation': {
      const cost = Math.round(1500 * scale);
      // r47：休养假期费用记入当周财报（其他费用 / 管理事业部），周终统一结算现金
      const availCash = s.label.cash + (report ? report.revenueTotal - report.costTotal : 0);
      if (availCash > cost * 2) {
        if (report) { report.otherCosts += cost; report.costTotal += cost; report.divisions.management.costs += cost; }
        else { s.label.cash -= cost; s.label.totalCosts += cost; }
        artist.energy = clamp(artist.energy + 13, 0, 100);
        artist.stress = clamp(artist.stress - 11, 0, 100);
        artist.happiness = clamp(artist.happiness + 8, 0, 100);
        artist.creativity = clamp(artist.creativity + 4, 0, 100);
        for (const id of ['burnout', 'insomnia', 'writer_block', 'anxiety']) if (hasCondition(artist, id)) removeCondition(artist, id);
        if (rng.chance(0.35)) artist.conditions = (artist.conditions ?? []).filter((c) => c.id !== 'inspired');
        artist.fatigue = clamp((artist.fatigue ?? 10) - 10, 0, 100);
      } else {
        artist.energy = clamp(artist.energy + 6, 0, 100); artist.stress = clamp(artist.stress - 4, 0, 100);
      }
      break;
    }
  }
}

/** r66：艺人话题度单周演化纯函数——衰减 16%/周 + 当红作品热度托底（高热在宣作品让艺人持续留在话题里） */
export function nextArtistBuzz(buzz: number, topActiveHeat: number, luckyRoll = 1): number {
  const hitBuzzFloor = topActiveHeat > 38 ? (topActiveHeat - 36) * 0.085 : 0;
  return clamp(buzz * 0.84 + hitBuzzFloor + (luckyRoll < 0.04 ? 1.2 : 0), 0, 100);
}

/** r91：艺人人气/知名度也会退热——与单曲 / 专辑热度同一套逻辑（热力学均衡模型）。
 *  - 基本盘（legacy）：死忠盘、粉丝规模、乐坛巅峰档位、历史冠单 / Top10 / 奖项、作品目录厚度——决定退热后的下限（最高 55）；
 *  - 当红支撑（activity）：近两年活跃作品的热度与榜位（越新权重越高，退热后衰减归零）+ 巡演 / 通告 / 打单期 / 代言 / 话题度；
 *  - 均衡值 equilibrium = 基本盘 + 当红支撑（上限 96）：名气高于它时按缺口比例退热，低于它时缓慢回升。
 *  没有新作、没有演出与曝光的空窗期，知名度会像作品热度一样明显回落，而不是只涨不跌。 */
export interface ArtistFameEquilibrium {
  equilibrium: number; legacy: number; activity: number;
  parts: { legacy: number; releases: number; tour: number; booking: number; cycle: number; endorse: number; buzz: number };
}
export function artistFameEquilibrium(s: GameState, artist: Artist): ArtistFameEquilibrium {
  const absNow = s.date.absWeek;
  const h = artist.history;
  const diehard = Math.max(0, artist.diehardFans ?? 0);
  const fans = Math.max(0, artist.fans ?? 0);
  const no1 = h?.no1Singles ?? 0, top10 = h?.top10Singles ?? 0, awards = h?.awards ?? 0;
  const catalogN = (h?.singlesReleased ?? 0), catalogA = (h?.albumsReleased ?? 0);
  const legacy = Math.min(55,
    4
    + Math.min(22, Math.sqrt(diehard / 1000) * 0.6)
    + Math.min(10, Math.max(0, Math.log10(1 + fans) - 4) * 2.4)
    + Math.min(12, (artist.peakTier ?? 0) * 2.6)
    + Math.min(8, no1 * 0.9 + top10 * 0.12)
    + Math.min(4, awards * 0.18)
    + Math.min(4, catalogN * 0.04 + catalogA * 0.14),
  );
  // 当红作品支撑：近两年（104 周）发行的作品，按热度 + 上周榜位综合，8 周内满权重，之后按 34 周时间常数衰减
  let top1 = 0, top2 = 0;
  for (const r of s.releases) {
    if (r.artistId !== artist.id || !r.launched || r.editionType || r.soldCatalog) continue;
    const age = absNow - r.releaseAbsWeek;
    if (age < 0 || age > 104) continue;
    const ageW = age <= 8 ? 1 : Math.exp(-(age - 8) / 34);
    const heatF = clamp((r.heat ?? 0) / 100, 0, 1);
    const pos = r.kind === 'album' ? r.lastAlbumPos : r.lastSinglePos;
    const posW = pos == null ? 0 : pos === 1 ? 0.28 : pos <= 10 ? 0.22 : pos <= 40 ? 0.12 : pos <= 100 ? 0.04 : 0;
    const score = 52 * (Math.pow(heatF, 1.05) + posW * 0.55) * ageW;
    if (score > top1) { top2 = top1; top1 = score; } else if (score > top2) top2 = score;
  }
  const releaseSupport = top1 + top2 * 0.28;
  const tour = artist.tourId ? 8 : 0;
  const booking = artist.booking ? 4 : 0;
  const cyc = artist.promoCycle;
  const cycle = cyc ? 6 * clamp((cyc.freshness ?? 0) / 100, 0, 1) : 0;
  const endorsements = (s.endorsements?.active ?? []).filter((e) => e.artistId === artist.id && (e.weeksLeft ?? 0) > 0).length;
  const endorse = Math.min(6, endorsements * 2.5);
  const buzz = Math.min(5, Math.max(0, (artist.buzz ?? 0) - 28) * 0.12);
  const activity = releaseSupport + tour + booking + cycle + endorse + buzz;
  const equilibrium = clamp(legacy + activity, 0, 96);
  return { equilibrium, legacy, activity, parts: { legacy, releases: releaseSupport, tour, booking, cycle, endorse, buzz } };
}

/** r91：艺人人气单周漂移纯函数——高于均衡值按缺口 2%/周退热（半衰期约 34 周），低于均衡值时缓慢回升（有活动支撑 0.6%/周，空窗 0.2%/周） */
export function nextArtistFame(fame: number, equilibrium: number, hasSupport = true): number {
  if (fame > equilibrium) return clamp(fame - (fame - equilibrium) * 0.02, 0, 100);
  if (fame < equilibrium) return clamp(fame + (equilibrium - fame) * (hasSupport ? 0.006 : 0.002), 0, 100);
  return clamp(fame, 0, 100);
}

function driftReputationAndFans(s: GameState, artist: Artist, rng: Rng): void {
  const absNow = s.date.absWeek;
  // r66：艺人话题度（buzz）由「衰减 + 在宣热作支撑」共同决定——当红单曲/专辑仍在高热度期时，艺人持续留在公众话题里；
  // 作品退热后话题度回落，而不是仅靠偶发新闻；无新作时仍会衰减到低位。
  const activeHotReleases = s.releases.filter((r) => r.artistId === artist.id && r.launched && !r.editionType && !r.soldCatalog && absNow - r.releaseAbsWeek <= 30);
  const topActiveHeat = activeHotReleases.reduce((mx, r) => Math.max(mx, r.heat), 0);
  artist.buzz = nextArtistBuzz(artist.buzz ?? 25, topActiveHeat, rng.next());
  // r91：知名度像作品热度一样会退热——每周向「基本盘 + 当红作品 / 演出支撑」的均衡值回归（取代 r58 每年仅 -1.5~-2.6 的象征性回落）
  // 正在录制 / 已定档待发不算空窗（新作在制期间不扣名气，避免「进棚两周先掉一圈名气」）；其它时间按均衡值演化
  const hasWorkInProgress = s.projects.some((p) => p.artistId === artist.id && p.status === 'recording')
    || s.releases.some((r) => r.artistId === artist.id && !r.launched && !r.editionType && !r.soldCatalog);
  const feq = artistFameEquilibrium(s, artist);
  artist.fame = hasWorkInProgress && artist.fame > feq.equilibrium
    ? artist.fame
    : nextArtistFame(artist.fame, feq.equilibrium, feq.activity > 1);
  const hasRecentRelease = s.releases.some((r) => r.artistId === artist.id && r.launched && !r.editionType && absNow - r.releaseAbsWeek <= 52);
  artist.publicRep = clamp((artist.publicRep ?? 55) + (52 - (artist.publicRep ?? 55)) * 0.004, 0, 100);
  artist.fandomRep = clamp((artist.fandomRep ?? 55) + (55 - (artist.fandomRep ?? 55)) * 0.003, 0, 100);
  // r64：电台口碑缓慢回归中性 50（长期无电台经营不会永远吃老本，也不会永远背锅）
  { const rr = radioRepOf(artist); artist.radioRep = Math.round(clamp(rr + (50 - rr) * 0.0025, 0, 100) * 10) / 10; }
  // 公众口碑驱动粉丝增减（r64：不再因口碑 >50 每周白送涨粉——没有新作/活动的艺人粉丝只会缓慢流失）
  const pub = artist.publicRep ?? 55;
  const touringNow = !!artist.tourId || !!artist.booking || !!artist.promoCycle;
  if (pub < 38) {
    queueFans(artist, 1 - ((38 - pub) / 100) * 0.0048, 0, 0);
  } else if (!hasRecentRelease && !touringNow) {
    // 超过一年没有新作、也没有巡演/通告：老粉热情消退，每年约流失 7%–10%
    // r98：掉粉加快——基础每周约 -0.6%，已成名（fame>60）再 -0.2%，30 岁以上再 -0.15%，无近一年新作（不活跃）再 -0.15%
  const inactiveFans = !s.releases.some((r) => r.artistId === artist.id && r.launched && absNow - r.releaseAbsWeek <= 52);
  const fanDropBase = 0.994 - (artist.fame > 60 ? 0.002 : 0) - (artist.age >= 30 ? 0.0015 : 0) - (inactiveFans ? 0.0015 : 0);
  queueFans(artist, fanDropBase, -0.0012, 0);
  } else {
    queueFans(artist, 1, 0, 0.00012);
  }
  // 公众疲劳度：高话题、密集曝光、频繁发片会累积；低曝光时自然消退
  const buzzNow = artist.buzz ?? 25;
  const recentLaunch = s.releases.filter((r) => r.artistId === artist.id && r.launched && s.date.absWeek - r.releaseAbsWeek <= 8).length;
  const heavyExposure = s.releases.some((r) => r.artistId === artist.id && r.launched && s.date.absWeek - r.releaseAbsWeek <= 6 && Object.values(r.campaign.levels).filter((v) => (v ?? 0) >= 2).length >= 3);
  // r1017：过度曝光 / 审美疲劳（Gaga 线：The Fame→Born This Way 曝光顶点→ARTPOP 首周 110.8 万→25.8 万）
  // 旧值：buzz 100 才 +0.41，加近期发片 0.55、重度投放 0.45，上限 1.41 与每周 1.35 的消退几乎打平 → 疲劳根本攒不起来，等于没有这套系统。
  // 现：高话题（buzz 70–80 → +0.55–0.77/周）+ 8 周内密集发片（+1.0/张）+ 多渠道重投（+0.8）能压过消退（1.05/周）；
  // 连轴转的顶流 2–3 年烧到 60–80 → 路人腻、销量/热度/口碑全掉；低调休整（recover 每周 −3.4）或转型才能洗掉。
  let fatigueUp = 0;
  if (buzzNow > 50) fatigueUp += ((buzzNow - 45) / 100) * 2.2;
  if (recentLaunch > 0) fatigueUp += 1.0 * Math.min(3, recentLaunch);
  if (heavyExposure) fatigueUp += 0.8;
  if (artist.policy === 'recover') artist.fatigue = clamp((artist.fatigue ?? 10) - 3.4, 0, 100);
  else artist.fatigue = clamp((artist.fatigue ?? 10) + fatigueUp - 1.05, 0, 100);
  if ((artist.fatigue ?? 0) > 68) {
    // 过度曝光：公众开始厌烦，公众口碑下滑更快
    artist.publicRep = clamp((artist.publicRep ?? 55) - 0.32, 0, 100);
    if (rng.chance(0.04)) news(s, `😮‍💨 “怎么哪都是 ${artist.name}？”——过度曝光引发公众疲劳`, 'info', `${artist.name} 近期曝光过于密集，社交媒体上开始出现“审美疲劳”“看腻了”的声音。公众疲劳度已达 ${Math.round(artist.fatigue ?? 0)}，建议减少投放与通告、让 TA 低调休整一阵，或者干脆转型换形象。`, 'player', '😮‍💨');
  }
  // r1017：审美疲劳 → 路人先腻（“怎么哪都是 TA”）：疲劳 >55 起每周掉路人盘，越高越狠（100 → 约 −0.36%/周、一年 −17%）
  if ((artist.fatigue ?? 0) > 55) {
    const fOver = clamp((artist.fatigue - 55) / 100, 0, 0.45);
    queueFans(artist, 1 - fOver * 0.008, 0, 0);
  }
  // 忠诚缓慢向 50 回归；快乐极端时影响压力
  artist.loyalty = clamp(artist.loyalty + (52 - artist.loyalty) * 0.0015, 0, 100);
  if (artist.happiness < 25) artist.stress = clamp(artist.stress + 1.2, 0, 100);
  if (artist.happiness > 80) artist.stress = clamp(artist.stress - 0.8, 0, 100);
  // r94：卖身契压榨——长期被抽走全部收入的艺人不满累积，快乐/忠诚每周缓慢流失（快乐过低会拖垮状态、创作与续约）
  applyIndenturedMoraleDrain(artist);
  const vocalDrift = weeklyVocalDrift(s, artist);
  if (vocalDrift.damagedNow) {
    news(s, `🩹 ${artist.name} 出现倒嗓 / 声带受损`, 'bad', `${artist.name} 的嗓音状况降至 ${Math.round(artist.vocalCondition ?? 0)}：年龄增长 / 高强度巡演 / 烟酒成瘾或作息不规律让声带撑不住——全开麦现场评分与演唱会号召力下滑。可安排休养、长假或声带手术疗程；也可参考 Celine / Madonna 改半开麦或不开麦保嗓、Britney / Beyoncé 预录或半开麦配高难度舞蹈。`, 'player', '🩹');
  }
  artist.energy = clamp(artist.energy, 0, 100);
}

function growArtistWeekly(s: GameState, artist: Artist, rng: Rng): void {
  if (artist.age > 36) {
    // 年龄增长后的自然衰退（概率随年龄增加）
    if (artist.age >= 40 && rng.chance(0.025 + (artist.age - 40) * 0.004)) {
      const keys: ('vocal' | 'writing' | 'stage' | 'charm')[] = ['vocal', 'writing', 'stage', 'charm'];
      const k = rng.pick(keys);
      if (artist.stats[k] > 40) artist.stats[k] -= 1;
    }
    return;
  }
  const p = clamp(((artist.growth ?? 30) / 100) * 0.06 * (artist.traits.includes('prodigy') ? 1.4 : 1), 0.004, 0.07);
  if (rng.chance(p)) {
    const keys: ('vocal' | 'writing' | 'stage' | 'charm')[] = ['vocal', 'writing', 'stage', 'charm'];
    const k = rng.pick(keys);
    if (artist.stats[k] < 94) {
      artist.stats[k] += 1;
      artist.growth = Math.max(5, (artist.growth ?? 30) - 0.8);
      if (artist.members.length > 1) { const m = rng.pick(artist.members); m.stats[k] = clamp(m.stats[k] + 1, 5, 98); }
    }
  }
}

function studioNote(artist: Artist, project: Project, energy: number, rng: Rng): string {
  const low = energy < 32;
  const pool = low
    ? [`${artist.name} 状态不佳，录了两遍就喊停，制作人建议先休息一天。`, `棚里的气氛有点沉闷，大家都能看出 ${artist.name} 很疲惫。`]
    : [
      `今天录了《${project.title}》的器乐部分，${rng.pick(['鼓手一条过', '贝斯线格外带感', '弦乐铺底让人起鸡皮疙瘩', '吉他 riff 录了七遍才满意'])}。`,
      `制作人拉着 ${artist.name} 反复打磨某一段和声，直到深夜才收工。`,
      `${artist.name} 突然有了新想法，当场改了第二段的编曲，效果出奇地好。`,
      `录音棚里点了外卖，团队边吃边聊副歌的旋律，${rng.pick(['最后定下了一个更抓耳的版本', '大家一致觉得现在这版最对味'])}。`,
      `${artist.name} 在休息室哼了一段没写完的旋律，被制作人偷偷录了下来。`,
    ];
  return rng.pick(pool);
}

/* ------------------------------- 转型企划进度 ------------------------------- */

export function completeReinventionPreparing(s: GameState, artist: Artist, rng: Rng): void {
  const rv = artist.reinvention;
  if (!rv || rv.phase !== 'preparing') return;
  const oldGenre = artist.genre;
  artist.formerGenres = [...new Set([...(artist.formerGenres ?? []), oldGenre])];
  if (artist.secondaryGenre && artist.secondaryGenre !== rv.targetGenre) { /* 保留旧副修 */ }
  artist.secondaryGenre = oldGenre;
  artist.genre = rv.targetGenre;
  artist.affinity[rv.targetGenre] = Math.max(artist.affinity[rv.targetGenre] ?? 0, rng.int(88, 95));
  artist.affinity[oldGenre] = Math.max(artist.affinity[oldGenre] ?? 0, 80);
  rv.phase = 'awaiting_release';
  rv.weeksLeft = 0;
  rv.baselineReleaseCount = s.releases.filter((r) => r.artistId === artist.id && r.launched).length;
  // 形象转变初期：部分老粉观望/流失，但话题度上升
  addFans(artist, 0.95, -0.05, 0);
  artist.publicRep = clamp((artist.publicRep ?? 55) + 1, 0, 100);
  artist.buzz = clamp((artist.buzz ?? 25) + 14, 0, 100);
  // r1017：转型企划落地 = 给公众一个「重新认识 TA」的理由 → 审美疲劳打对折并封顶 25（Gaga：ARTPOP 被腻 → Cheek to Cheek / Joanne 换赛道洗审美）
  artist.fatigue = clamp(Math.min((artist.fatigue ?? 10) * 0.5, 25), 0, 100);
  artist.happiness = clamp(artist.happiness + 4, 0, 100);
  artist.stress = clamp(artist.stress - 3, 0, 100);
  let personaNote = '';
  if (rv.targetPersona) {
    applyPersonaToArtist(artist, rv.targetPersona, s.date.absWeek);
    personaNote = ` 外形人设同步切换为「${personaName(rv.targetPersona)}」（Before → After 完整落地）。`;
    news(s, `✨ ${artist.name} 转型造型揭晓：人设切换为「${personaName(rv.targetPersona)}」`, 'info', `Before：「${personaName(artist.prevPersona)}」× ${GENRE_MAP[oldGenre].name} → After：「${personaName(rv.targetPersona)}」× ${GENRE_MAP[rv.targetGenre].name}；造型、曲风一并焕新，话题与路人盘看涨。`, 'player', '✨');
  }
  news(s, `🦋 ${artist.name} 以全新形象回归：转型为${GENRE_MAP[rv.targetGenre].name}！`, 'good', `${artist.name} 完成了「${rv.archetype}」转型企划，从${GENRE_MAP[oldGenre].name}转向${GENRE_MAP[rv.targetGenre].name}。新风格首张作品若能在榜单打入 Top 20，转型即告成功；如果遇冷，可能陷入阵痛。眼下部分老粉还在观望。${personaNote}`, 'player', '🦋');
}

export function postChartReinventionCheck(s: GameState): void {
  for (const artist of s.artists) {
    const rv = artist.reinvention;
    if (!rv || rv.phase !== 'awaiting_release') continue;
    if (rv.successReleaseId) continue;
    // 转型企划完成后该艺人发行的第一张同流派作品，若 16 周内未进 Top 40 → 转型阵痛
    const launched = s.releases.filter((r) => r.artistId === artist.id && r.launched && !r.editionType && r.releaseAbsWeek >= rv.startedAbsWeek && r.genre === rv.targetGenre).sort((a, b) => a.releaseAbsWeek - b.releaseAbsWeek);
    if (!launched.length) {
      if (s.date.absWeek - rv.startedAbsWeek > 90) { rv.phase = 'backlash'; news(s, `🦋 ${artist.name} 的转型迟迟没有下文`, 'bad', '转型企划完成后太久没有推出新作，话题度消耗殆尽，粉丝开始流失。', 'player', '🦋'); addFans(artist, 0.94, -0.05, 0); }
      continue;
    }
    const first = launched[0];
    const pos = first.kind === 'single' ? first.peakSingle : first.peakAlbum;
    if (pos != null && pos <= 20) { checkReinventionOnRelease(s, artist, first, pos); continue; }
    const age = s.date.absWeek - first.releaseAbsWeek;
    const bestPos = pos ?? 999;
    if (age >= 14 && bestPos > 40) {
      rv.phase = 'backlash';
      addFans(artist, 0.92, -0.08, 0);
      artist.fandomRep = clamp((artist.fandomRep ?? 55) - 4, 0, 100);
      artist.publicRep = clamp((artist.publicRep ?? 55) - 2, 0, 100);
      artist.happiness = clamp(artist.happiness - 10, 0, 100);
      artist.stress = clamp(artist.stress + 8, 0, 100);
      artist.buzz = clamp((artist.buzz ?? 25) - 8, 0, 100);
      news(s, `😞 ${artist.name} 转型遇冷：首张转型作品最高仅第 ${bestPos > 100 ? '榜外' : bestPos} 名`, 'bad', `「${rv.archetype}」转型后的首张作品没能打动市场，部分老粉表示“怀念以前的 TA”，死忠粉流失、压力上升。或许需要重新思考方向。`, 'player', '🦋');
    }
  }
}

/* ------------------------------- 星探市场刷新 ------------------------------- */

function refreshScoutPool(s: GameState, rng: Rng): void {
  const absWeek = s.date.absWeek;
  s.scoutPool = s.scoutPool.filter((c) => c.expiresAbsWeek > absWeek);
  let guard = 0;
  while (s.scoutPool.length < 5 && guard++ < 8) {
    s.scoutPool.push(generateScoutCandidate(s, rng, { labelFame: s.label.fame }));
  }
}

/* ------------------------------- 年终结算 ------------------------------- */

export function processYearEnd(s: GameState, finishedYear: number, rng: Rng): void {
  ensureYearEndSystem(s);
  archiveRegionYear(s, finishedYear); // 多市场年榜归档（永久保留）
  // r83：年榜按第 44 周末封存的榜期快照生成（Billboard 式上年 45 周–本年 44 周；Top 100 单曲 / Top 200 专辑）
  if (!s.charts.yearEndSnapshots?.[String(finishedYear)] && s.accumulators.year === finishedYear) {
    const startAbs = s.accumulators.chartYearStartAbsWeek ?? Math.max(0, (finishedYear - s.startYear) * 52);
    const endAbs = Math.max(startAbs, Math.min(s.charts.lastWeekAbs ?? ((finishedYear - s.startYear) * 52 + 43), (finishedYear - s.startYear) * 52 + 43));
    freezeYearEndSnapshot(s, finishedYear, { startAbsWeek: startAbs, endAbsWeek: endAbs, weeks: s.accumulators.chartYearWeeks ?? Math.max(1, endAbs - startAbs + 1) });
  }
  const { archive, summary } = buildYearArchive(s, finishedYear, rng);
  s.charts.years[String(finishedYear)] = archive;
  if (s.charts.yearEndSnapshots) delete s.charts.yearEndSnapshots[String(finishedYear)];
  archiveUSYear(s, finishedYear); // 把该年 Hot 100 / Billboard 200 全部周榜压缩归档（永久留存）
  archiveCriticsYear(s, finishedYear);
  // r98：按真实颁奖礼日期错开生效（不再年末同一天全部出现）：格莱美 2 月（次年第 6 周）/ VMA 9 月（第 36 周）/ AMA 11 月（第 47 周）
  const pends = s.pendingAwardCeremonies ?? (s.pendingAwardCeremonies = []);
  const newYearStartAbs = s.date.absWeek; // 此刻已切到新年 week 1
  for (const body of ['grammy', 'vma', 'ama'] as const) {
    const bodyShows = (archive.awards.shows ?? []).filter((x) => x.body === body);
    if (!bodyShows.length) continue;
    const offset = body === 'grammy' ? 5 : body === 'vma' ? 35 : 46;
    pends.push({ year: finishedYear, body, shows: bodyShows, targetAbsWeek: newYearStartAbs + offset, applied: false });
  }
  s.awardsSeason = undefined; // 颁奖季提名结束，下一年重新开启长名单与提名季
  s.summaries.push(summary);
  if (s.summaries.length > 80) s.summaries.shift();
  // r1020：年度财务大会 —— 员工部门给旗下每位歌手的每个作品（含已离队歌手）出年度复盘与建议，老板随后在年终总结里拍板
  if (!s.financeMeetings) s.financeMeetings = [];
  if (!s.financeMeetings.some((m) => m.year === finishedYear)) {
    s.financeMeetings.push(buildFinanceMeeting(s, finishedYear));
    s.financeMeetings.sort((a, b) => a.year - b.year);
    if (s.financeMeetings.length > 60) s.financeMeetings.shift();
  }
  // 十年榜
  if (finishedYear % 10 === 9) {
    const start = finishedYear - 9;
    s.charts.decades[String(start)] = buildDecadeArchive(s, start);
    s.accumulators.decadeSingles = {}; s.accumulators.decadeAlbums = {};
    s.accumulators.decade = finishedYear + 1;
    const top = s.charts.decades[String(start)].singles[0];
    if (top) news(s, `🏆 ${start} 年代十年榜出炉：《${top.title}》（${top.artist}）登顶十年单曲榜`, 'chart', `跨越十年的竞争落下帷幕，${top.labelName} 的《${top.title}》成为 ${start} 年代综合成绩最高的单曲。完整榜单请前往「榜单 → 十年榜」查看。`, 'chart', '📜');
  }
  // 重置年度累计：r83 已在第 45 周切换到下一榜期，45–52 周已计入新榜期，年末不再清空
  const newYear = finishedYear + 1;
  if (s.accumulators.year !== newYear) {
    // 旧存档/非正常路径兜底：未经历第 45 周切换时，从此处开始新榜期
    s.accumulators.singles = {}; s.accumulators.albums = {};
    s.accumulators.year = newYear;
    s.accumulators.chartYearStartAbsWeek = s.date.absWeek;
    s.accumulators.chartYearWeeks = 0;
  }
  // 年度总结新闻
  const soY = summary.yearEndSingle;
  const aoY = summary.yearEndAlbum;
  news(s, `📅 ${finishedYear} 年度总结：${summary.headline}`, 'chart',
    `${soY ? `年度冠军单曲：${soY.artist}《${soY.title}》；` : ''}${aoY ? `年度冠军专辑：${aoY.artist}《${aoY.title}》。` : ''} 你的厂牌全年共有 ${summary.playerSinglesOnYearEnd} 首单曲、${summary.playerAlbumsOnYearEnd} 张专辑进入年榜；${summary.playerAwardsWon.length ? `斩获 ${summary.playerAwardsWon.length} 项年度大奖：${summary.playerAwardsWon.slice(0, 4).join('、')}${summary.playerAwardsWon.length > 4 ? ' 等' : ''}。` : '本年度未获大奖，明年再战。'}`, 'chart', '📅');
  // 艺人年龄增长与自然变化
  const ageAll = [...s.artists, ...s.alumni];
  for (const a of ageAll) { a.age += 1; }
  for (const st of [...s.staff]) { st.salary = Math.round(st.salary * 1.015 / 10) * 10; }
  // r1020：员工星级随司龄增长（年末结算：入职满 1 年起、技能越低越容易升、一年最多升一星）
  applyStaffStarGrowth(s, finishedYear);
  // r1023：新年度子厂牌规划——主理人在年初排好全年规划（艺人档期 / 预算 / 巡演 / 宣传重点），提前给老板过目
  const newPlans = ensureImprintAnnualPlans(s, newYear, 'start_of_year');
  if (newPlans > 0) {
    news(s, `📋 ${newPlans} 个子厂牌已提交 ${newYear} 年度规划`, 'info', `各子厂牌主理人已把 ${newYear} 年的艺人发片档期、制作预算、巡演窗口与宣传重点排好，并提前呈报老板过目。规划明细在「总览 → 待过目」和「公司 → 子厂牌矩阵」查看；老板过目不等于逐项审批，执行由厂牌全权负责。`, 'staff', '📋');
  }
  // 预算按通胀同步上调
  const ratio = dollarScale(newYear) / dollarScale(finishedYear);
  s.automation.weeklyPromoBudget = Math.round((s.automation.weeklyPromoBudget * ratio) / 500) * 500;
  s.automation.autoProduceBudget = Math.round(((s.automation.autoProduceBudget ?? 60000 * dollarScale(finishedYear)) * ratio) / 1000) * 1000;
  s.automation.bookingMinWeeklyFee = Math.round((s.automation.bookingMinWeeklyFee * ratio) / 100) * 100;
  // 新年代章节切换提醒
  const newEra = eraForYear(newYear);
  const oldEra = eraForYear(finishedYear);
  if (newEra.id !== oldEra.id) {
    s.eraTransitionPending = newEra.id;
    news(s, `🎬 时代变了：进入「${newEra.name}」`, 'era', `${newEra.tagline}——${newEra.desc}`, 'world', '🎬');
  }
  // 榜单/折算规则改制的年份提示
  const ruleNews: Record<number, string> = {
    1977: '本年代起历史总榜系数进入 1.6–1.7 区间；点唱机计分已彻底退出。',
    1991: 'SoundScan 条形码实销统计全面启用（基准 1.0 年代开启）；Billboard 200 自 1991-05-25 起执行目录专辑规则：发行超过 18 个月的专辑跌出前 100 且无在播单曲时退出主榜。',
    1999: 'Hot 100 进入电台统治时代：无商业单曲的电台热歌也可进榜，电台权重升至约四分之三。',
    2005: '数字下载销量首次计入 Hot 100，与电台分庭抗礼；彩铃收入成为单曲新财源。',
    2009: 'Billboard 200 自 2009-12-05 榜期起取消目录专辑限制：老专辑可凭实际消费量回榜长卖，无 Recurrent 强制转出。',
    2013: '流媒体首次计入 Hot 100（YouTube 视频与音频同权）；历史总榜系数从 0.9 起逐年下调。',
    2014: 'Billboard 200 改制：专辑榜采用消费量（纯销 + TEA 10:1 + SEA 1500 次点播音频流 = 1 张，视频/被动播放不计）；英国单曲榜 2014-07-06 起计入音频流媒体（当时统一 100 流 = 1）。',
    2015: '英国 Official Charts 专辑榜 2015-03 起计入音频流媒体（SEA-2：取最高 16 首、至少 7 首，前 2 首中和为其余均值，总流 / 1,000 = 1 张 + 纯销量）。',
    2017: '英国 Official Charts 单曲榜 2017-07-07 起：同一主艺人单周最多 3 首进榜；在榜满 9 周后连续 3 周低于流媒体大盘下滑进入 ACR（付费/广告流折算比例翻倍，仅流媒体贡献减半、销量照计）。',
    2018: 'Hot 100 分档计权：付费流 1.0 / 广告流 2/3 / 程序化被动流 1/2；Billboard 200 改为付费音频 1250、广告音频 3750 = 1 张（视频与被动播放不计）；英国单曲榜 2018-07-06 起官方视频流计入并分付费 100 / 广告 600 流 = 1（SCR），ACR 为 200 / 1,200 流 = 1。',
    2020: '历史总榜系数进入 0.75 → 0.5 的逐年下调通道（推测值）；疫情冲击线下演出。',
    2023: '英国 Official Charts 专辑榜 2023-01 起官方视频流同权计入 SEA-2（音频与视频流合并取最高 16 首，前 2 首中和为其余均值）。',
    2024: '官方音乐视频流正式计入 Billboard 200 的 SEA 折算（付费 1250 / 广告支持与视频 3750 = 1 张）。',
    2026: '2026 新规（2026-01-17 起）：Luminate 将付费/广告流权重比收窄至 1:2.5——付费流 100 次 = 1 单位、广告流 250 次 = 1 单位、程序化被动流 400 次 = 1 单位；YouTube 因权重分歧自 2026-01 底暂停报送数据，视频流暂不计入 Hot 100。专辑 SEA：付费 1000 次 / 广告音频 2500 次 = 1 张（视频流同样暂不计入）。',
    2027: '2027 新规（2027-01-16 起）：Billboard 与 YouTube 和解，YouTube 恢复报送；付费/广告流权重比由 1:2.5 收窄至 1:1.5——付费流 100 次、广告流 150 次、视频流 150 次、程序化被动流 250 次 = 1 单位。专辑 SEA：付费 1000 次 / 广告与视频 1500 次 = 1 张。',
  };
  if (ruleNews[newYear]) news(s, `📊 ${newYear} 年榜单与折算规则更新`, 'era', ruleNews[newYear], 'world', '📊');
}

/* ------------------------------- 连续推进（自动跑 N 周，遇到需要拍板的事件/年终/换时代停下） ------------------------------- */

export interface AutoAdvanceResult {
  weeksRun: number;
  stopReason: 'maxWeeks' | 'decision' | 'yearEnd' | 'era' | 'gameOver';
}

export function advanceWeeksAuto(state: GameState, maxWeeks: number): AutoAdvanceResult {
  const s = state;
  const startYear = s.date.year;
  const startPending = s.pendingEvents.length;
  let run = 0;
  for (let i = 0; i < maxWeeks; i++) {
    if (s.gameOver) return { weeksRun: run, stopReason: 'gameOver' };
    const beforeEraPending = s.eraTransitionPending && s.eraTransitionPending !== s.lastSeenEraId ? s.eraTransitionPending : null;
    advanceWeek(s);
    run += 1;
    if (s.gameOver) return { weeksRun: run, stopReason: 'gameOver' };
    if (s.pendingEvents.length > startPending && s.pendingEvents.length > 0 && !allPendingAuto(s)) return { weeksRun: run, stopReason: 'decision' };
    if (s.date.year > startYear) {
      if (s.eraTransitionPending && s.eraTransitionPending !== s.lastSeenEraId) return { weeksRun: run, stopReason: 'era' };
      return { weeksRun: run, stopReason: 'yearEnd' };
    }
    const afterEraPending = s.eraTransitionPending && s.eraTransitionPending !== s.lastSeenEraId ? s.eraTransitionPending : null;
    if (afterEraPending && afterEraPending !== beforeEraPending) return { weeksRun: run, stopReason: 'era' };
  }
  return { weeksRun: run, stopReason: 'maxWeeks' };
}

function allPendingAuto(s: GameState): boolean {
  return s.pendingEvents.every((e) => !e.choices.some((c) => !e.autoChoiceId));
}
