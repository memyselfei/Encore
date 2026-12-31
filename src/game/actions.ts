/* 玩家操作（CEO 拍板）：签约/续约/赎买、制作、发行、打单控制、特别企划、营销活动、巡演、周边、员工、厂牌、办公室、治疗、转型、事件等 */
import {
  Artist, ArtistPolicy, ArtistPrefs, AutomationSettings, AvatarLook, BookingOffer, ChannelId, ContractType, GameState, Imprint, Project,
  ProjectApproach, ProjectType, Release, ReleaseAiInfo, RoleId, SalesPlan, SpecialId, StaffMember, TourTier, Track,
} from './types';
import { Rng, clamp, round, stateRng } from './rng';
import { dollarScale, eraForYear, specialAvailable, specialCost, SPECIAL_MAP, albumModeFor, rollTrackDuration } from './eras';
import { GENRES, GENRE_MAP, genreMatches } from './genres';
import { applyDelegationPreset, ensureArtistDelegation, syncDelegationFlags, labelHeadOfArtist, isAllDelegated, delegationOf, isDelegated, DELEGATION_META, type DelegateDomain } from './delegation';
import { currentImprintPlan, ensureImprintAnnualPlanFor, refreshImprintPlanRoster } from './labelplan';
import { APPROACHES, IMPRINT_ARCHETYPES, OFFICES, REINVENTION_ARCHETYPES, STUDIO_TIERS, THEMES } from './content';
import {
  addFans, computeRenewalTerms, customArtistCandidate, demandForType, evaluateOffer, hasTrait, statAvg, type ContractOffer,
} from './artists';
import { addCondition, CONDITION_MAP, hasCondition, removeCondition, TREATMENT_MAP, TREATMENTS } from './conditions';
import { addRecordedSongToAlbum, addReleasedSingleToAlbum, addTrackToProject, addVaultTrackToProject, batchProduceFiller, cancelProject, collectTrackToProject, createAlbumCollection, createProject, defaultTrackCount, finishOpenProject, isRecordedSongProject, moveRecordedSongToVault, producerFee, projectQueueInfo, projectWeeklyCost, projectWeeks, recordingQueueOf, removeTrackToVault, renameAlbumCollection, renameProjectTrack, reworkFiller, setTrackFeat, type AddTrackOpts, type CreateProjectParams } from './projects';
import { createLiveAlbumProject } from './livealbum';
import {
  canCreateEdition, canCreateGreatestHits, canCreateLabelComp, canPromotePromoSingle, canTerminateSinglePromo, cancelScheduledRelease, createAlbumRelease, createCompilationRelease, createDeluxeRemixSingle, createEditionRelease, createSingleRelease,
  defaultReleaseWeekday, findArtistById, findProjectById, findReleaseById, news, releaseDateInfo, releaseDateText, releasePromoBlocker, type ReleaseConfig,
} from './releases';
import { applySpecial, putSingleOnSale, setCampaignAuto as setCampaignAutoHelper, setCampaignLevelManual, setCrossPromo, setSingleLimitedMode, startClubCampaign, suspendSingleSale, type SpecialResult } from './specials';
import { applyStunt, type StuntResult } from './stunts';
import { takeLoan, repayLoan } from './loans';
export { antiBlackAction, fanPushAction, fanWarAction } from './community';
import { createTour, TOUR_TIERS, tourTierAvailable, suggestedTicketPrice, VOCAL_MODES, tourSponsorById, VOCAL_MODE_LIST } from './tours';
import { applyStaffTakeover, assignNewArtistAgent, clearTakeover, markTakeoverSeen, onDutyTakeoverStaff, takeoverAllManualArtists } from './staffhandover';
import { createUnit, disbandUnit, recordUnitSingle } from './units';
import { acceptBooking, declineBooking } from './sim';
import { applySyncOffer as applySyncOfferFn, declineSyncOffer, createMerchLine, restockMerch, sellCatalog, canSellCatalog, canRunMerch, MERCH_MAP } from './extras';
import { sellPublishing } from './publishing';
import { dropCollectorEdition } from './collectors';
import { sellLivestream } from './livestream';
import { playFestival } from './festivals';
import {
  AI_CATALOG_OFFERS, addAiExposure, aiCatalogDealPreview, aiCoverQuote, aiGenerativeQuote, aiLawsuitFightOutcome, aiProjectQuote,
  applyAiProjectAssist, ensureAiMusicState, releaseUsesUnlicensedAi,
} from './aimusic';
import { randomCover } from './avatar';
import { genSongTitle } from './names';
import {
  changeFanClubPlan, closeFanClub, launchFanClub, offerFanExperience, publishFanContent, runFanDrop, startFanCampaign,
  type FanCampaignGoalTier,
} from './superfans';
import { BOSS_AGENT_CAP, feeFor, generateStaffCandidates, officeDef, salaryFor, staffSlotsUsed, staffToMember, upgradeCostFor } from './staff';
import { refreshArtistStatuses } from './status';
import { BRANCH_DEF, PARTNER_DEF, REGION_MARKETING_LEVELS, REGIONS, bumpRegionPop, regionBranchCost, regionBranchWeeklyCost, regionCollabCost, regionDef, regionExpandCost, regionMarketingCost, regionName, regionPartnerCost, regionTaste, topTastes } from './global';
import { japanBaiqiOf } from './regioncharts';
import { acquireTarget, dueDiligence, divestAcquisition } from './acquisition';
import { upgradeManufacturing, startIdolShow, trainIdolGraduate, sendGraduateToScout } from './companyplus';
import { changePersona, doAppearance, personaName } from './artistplus';
import { alumniResignCheck, clearAlumniLife } from './alumni';
import { buySoftArticle, brushScore } from './revieweco';
import { useChartTool, type ChartToolId } from './charttools';
import { pitchReleaseEditorial, toggleDiscoveryMode } from './streamingactions';
import { applyMarketPlay } from './marketplays';
import {
  scheduleUsRadioVisit, setRadioFermentPlan, buyRadioPackage, buyRadioStations, type RadioVisitTier, type RadioBuyPackage, type RadioBuyResult,
} from './radiopromo';
import { signChannelDeal, type ChannelKind } from './channeldeals';
import { pressingOrder, clearanceStock, setPressingPlan } from './pressing';
import { startDiscount, type StartDiscountOpts } from './discounts';
import { setProjectCredit, type CreditPatch } from './credits';
import { releaseLyricVideo, releaseOfficialMv, remasterRelease, anniversaryRelease, releaseRemixAlbum, releaseTourDvd, releaseVideoWork, shootTrackMv } from './releaseextras';
import { resolveEventChoice } from './events';
import { albumCommitmentOf, albumWaiverPrice, contractBuyoutMult, contractExitBlocker, contractRecordingBlocker, extraAlbumNegotiationCost, albumCommitmentForYears } from './contracts';

export interface ActionResult {
  ok: boolean;
  error?: string;
  message?: string;
}

const fail = (error: string): ActionResult => ({ ok: false, error });
const ok = (message?: string): ActionResult => ({ ok: true, message });

/* ------------------------------- 设置与确认 ------------------------------- */

export function ackSummary(d: GameState, year: number): void {
  d.lastSeenSummaryYear = year;
}
export function ackEra(d: GameState): void {
  if (d.eraTransitionPending) { d.lastSeenEraId = d.eraTransitionPending; d.eraTransitionPending = null; }
}
export function dismissOnboarding(d: GameState): void {
  d.onboarding.dismissed = true;
}
export function setPromoBudget(d: GameState, amount: number): void {
  d.automation.weeklyPromoBudget = Math.max(0, Math.round(amount / 500) * 500);
}

export function setAutoProduceBudget(d: GameState, amount: number): void {
  d.automation.autoProduceBudget = Math.max(0, Math.round(amount / 1000) * 1000);
}
export function setAutomation(d: GameState, patch: Partial<AutomationSettings>): void {
  d.automation = { ...d.automation, ...patch };
}
export function setMasterAutopilot(d: GameState, on: boolean): void {
  d.automation.masterAutopilot = on;
  if (on) {
    d.automation.managerEnabled = true; d.automation.bookingEnabled = true; d.automation.liveEnabled = true; d.automation.promoEnabled = true; d.automation.productionEnabled = true;
    d.automation.releaseEnabled = true; d.automation.financeEnabled = true; d.automation.autoFollowUps = true; d.automation.autoTour = true; d.automation.eraAutoMode = true;
    for (const a of d.artists) {
      // r1023：一键托管不再把「自定义分工 / 厂牌全权」的艺人卷走——A 怎样 B 就怎样的连体问题从这里断开
      if (a.delegationPreset === 'custom' || a.delegationPreset === 'imprint') continue;
      const wasManual = a.policy === 'manual' && !a.autoProduce;
      applyDelegationPreset(d, a, labelHeadOfArtist(d, a) ? 'imprint' : 'staff');
      // r1021：一键托管接管时也留一张交接单，老板能在总览里过目
      if (wasManual && !a.staffTakeover && !labelHeadOfArtist(d, a)) applyStaffTakeover(d, a, 'autopilot', { force: true });
    }
    for (const r of d.releases) {
      if (!r.launched || r.soldCatalog) continue;
      // r1030：发片与宣传两项都被老板亲自保留的艺人，不顺手把他的自动宣传投放打开（只保留发片打单的艺人宣传投放仍归宣传主管）
      const ar = d.artists.find((x) => x.id === r.artistId);
      if (ar && ar.delegation && !ar.delegation.release && !ar.delegation.pr) continue;
      r.campaign.auto = true;
    }
  }
}

export function setArtistPolicy(d: GameState, artistId: string, policy: ArtistPolicy, autoProduce?: boolean): void {
  const a = d.artists.find((x) => x.id === artistId);
  if (!a) return;
  a.policy = policy;
  if (autoProduce != null) {
    a.autoProduce = autoProduce;
    if (a.delegation) a.delegation = { ...a.delegation, produce: autoProduce };
  }
  if (policy !== 'manual' && autoProduce == null && !a.delegation) a.autoProduce = true;
  // r1024：旧接口「手动经营」兼容两套口径：全团队代管切回手动 = 整套收回；自定义分工切回手动 = 只收回日常排期，其余板块保留。
  // 逐板块分工走 setArtistDelegationPresetAction / toggleArtistDelegationAction，不会被自动流程覆盖。
  if (policy === 'manual') {
    // 从「全团队代管」切回手动 = 整套收回老板；从自定义分工切回手动 = 只收回日常排期，其余保留。
    const fullTeam = a.delegation ? isAllDelegated(a.delegation) : false;
    if (a.delegation && !fullTeam) {
      a.delegation = { ...a.delegation, schedule: false };
      syncDelegationFlags(d, a);
    } else {
      if (autoProduce == null) a.autoProduce = false;
      delete a.delegation; delete a.delegationPreset;
    }
    clearTakeover(d, artistId);
  } else if (a.delegation) {
    a.delegation = { ...a.delegation, schedule: true };
    syncDelegationFlags(d, a);
  } else {
    applyDelegationPreset(d, a, labelHeadOfArtist(d, a) ? 'imprint' : 'staff');
  }
}

export function setArtistAutoProduce(d: GameState, artistId: string, on: boolean): void {
  const a = d.artists.find((x) => x.id === artistId);
  if (a) {
    a.autoProduce = on;
    if (a.delegation) {
      a.delegation = { ...a.delegation, produce: on };
      syncDelegationFlags(d, a);
    }
    // r1021：手动经营 + 关掉自动企划 = 老板完全自己接手，撤回交接单
    if (!on && a.policy === 'manual') clearTakeover(d, artistId);
  }
}

/** r1030：把「发片 / 宣传」交给团队时，顺手把这位艺人手里压着的成品企划与在宣作品的自动投放交回给员工接手（修「下放了但员工不动」的死档） */
function handOverReleasePromo(d: GameState, a: Artist): void {
  const relDeleg = isDelegated(d, a, 'release');
  const promoDeleg = isDelegated(d, a, 'pr') || relDeleg;
  if (relDeleg) {
    for (const p of d.projects) {
      if (p.artistId !== a.id || p.status === 'abandoned' || p.status === 'released' || p.releaseId) continue;
      p.autoRelease = true;
    }
  }
  if (promoDeleg) {
    for (const r of d.releases) {
      if (r.artistId !== a.id || r.soldCatalog || !r.launched || r.campaign.auto) continue;
      if (releasePromoBlocker(d, r)) continue;
      r.campaign.auto = true;
    }
  }
}

/** r1023：切换单个艺人的分工预设（老板全管 / 公司团队代管 / 厂牌全权）——只动这一位艺人 */
export function setArtistDelegationPresetAction(d: GameState, artistId: string, preset: 'boss' | 'staff' | 'imprint'): ActionResult {
  const a = d.artists.find((x) => x.id === artistId);
  if (!a) return fail('找不到艺人');
  if (preset === 'imprint') {
    const lh = labelHeadOfArtist(d, a);
    if (!lh) return fail('厂牌全权需要先把艺人划入一个有在岗主理人的子厂牌');
    applyDelegationPreset(d, a, 'imprint');
    handOverReleasePromo(d, a);
    refreshImprintPlanRoster(d, lh.imprint, d.date.year, 'roster_change');
    ensureAgentForStaffManaged(d, a);
    return ok(`${a.name} 已改为厂牌全权：由「${lh.imprint.name}」主理人 ${lh.head.name} 按年度规划负责全部经营，老板只看规划与财报。`);
  }
  applyDelegationPreset(d, a, preset);
  if (preset === 'staff') handOverReleasePromo(d, a);
  // 仍留在子厂牌名册但把部分 / 全部板块收回老板：刷新厂牌规划，让老板保留项和待过目提示同步更新
  const lhAfter = labelHeadOfArtist(d, a);
  if (lhAfter) refreshImprintPlanRoster(d, lhAfter.imprint, d.date.year, 'roster_change');
  if (preset === 'staff' && onDutyTakeoverStaff(d).length === 0) return ok(`${a.name} 已设为公司团队代管，但当前没有在岗员工可执行——招人后自动生效。`);
  if (preset === 'staff') ensureAgentForStaffManaged(d, a);
  return ok(`${a.name} 已改为${preset === 'boss' ? '老板全管（所有板块由你亲自安排）' : '公司团队代管（所有板块交给员工，按当前方针执行）'}。`);
}

/** r1023：「只保留发片与打单节奏，其余交给团队 / 厂牌」——专治 B 类艺人（老板只抓发片和打单，其他有人管） */
export function setArtistKeepReleaseOnlyAction(d: GameState, artistId: string): ActionResult {
  const a = d.artists.find((x) => x.id === artistId);
  if (!a) return fail('找不到艺人');
  applyDelegationPreset(d, a, 'custom', { release: false });
  a.policy = a.policy === 'recover' ? 'recover' : 'balanced';
  a.autoProduce = true;
  // r1030：不再顺手关掉自动投放（宣传投放归宣传主管按三档执行）；要亲自控渠道就在各作品发行档案里取消「自动投放」
  handOverReleasePromo(d, a);
  const lh = labelHeadOfArtist(d, a);
  if (lh) refreshImprintPlanRoster(d, lh.imprint, d.date.year, 'roster_change');
  ensureAgentForStaffManaged(d, a);
  return ok(`${a.name} 已设为「只保留发片与打单节奏」：发片时机、先行曲 / 后续单曲与电台派台由老板亲自拍板，宣传渠道投放仍由宣传主管按「猛推 / 维持热度 / 性价比」三档自动执行；日常排期、制作企划、公关、粉丝经济、巡演、周边、商务与续约交给${lh ? `厂牌「${lh.imprint.name}」主理人 ${lh.head.name}` : '公司团队'}。只影响这一位艺人。`);
}

/** r1023：逐板块切换某位艺人的分工（只改这一个板块 + 这一位艺人） */
export function toggleArtistDelegationAction(d: GameState, artistId: string, domain: DelegateDomain, on: boolean): ActionResult {
  const a = d.artists.find((x) => x.id === artistId);
  if (!a) return fail('找不到艺人');
  ensureArtistDelegation(d, a);
  const oldPreset = a.delegationPreset;
  const next = { ...a.delegation!, [domain]: on };
  a.delegation = next;
  syncDelegationFlags(d, a);
  // 厂牌名下的艺人逐项收回某块时，身份仍保留为「厂牌全权 / 厂牌托管」，老板保留项单独写进规划；
  // 不要被通用全开/全关判定重新打成公司团队代管，避免 A/B 归属看起来像被换了一套。
  if (oldPreset === 'imprint' && labelHeadOfArtist(d, a)) a.delegationPreset = 'imprint';
  // r1030：收回「发片与打单节奏」只影响发片时机，不再顺带把宣传投放也掐掉（宣传投放归「公关维护与宣传投放」那一项）
  // 下放发片 / 宣传给团队时：把压着的成品企划与在宣作品的自动投放一并交回给员工接手
  if (on && (domain === 'release' || domain === 'pr')) handOverReleasePromo(d, a);
  // 厂牌规划重排（老板保留项会写进规划，提醒过目）
  const lh = labelHeadOfArtist(d, a);
  if (lh) refreshImprintPlanRoster(d, lh.imprint, d.date.year, 'roster_change');
  if (on) ensureAgentForStaffManaged(d, a);
  return ok(`已更新 ${a.name} 的分工：「${DELEGATION_META[domain].label}」${on ? '交给团队 / 厂牌' : '由老板亲自管'}。其他艺人的安排不受影响。`);
}

/** 给刚交给员工 / 厂牌的艺人补一个经纪人（若还没有） */
function ensureAgentForStaffManaged(d: GameState, a: Artist): void {
  if (a.agentId && d.staff.some((x) => x.id === a.agentId && x.enabled)) return;
  const free = d.staff.find((st) => st.role === 'manager' && st.enabled && (st.assignedArtistIds?.length ?? 0) < (st.capacity ?? 3));
  if (!free) return;
  for (const st of d.staff) if (st.assignedArtistIds?.length) st.assignedArtistIds = st.assignedArtistIds.filter((id) => id !== a.id);
  free.assignedArtistIds = [...(free.assignedArtistIds ?? []), a.id];
  a.agentId = free.id;
}

/** r1023：老板在总览 / 厂牌页点「已过目」年度厂牌规划 */
export function markImprintPlanSeenAction(d: GameState, imprintId: string): ActionResult {
  const imp = d.imprints.find((i) => i.id === imprintId);
  if (!imp) return fail('找不到厂牌');
  const plan = currentImprintPlan(d, imp, d.date.year);
  if (!plan) return fail('该厂牌今年没有年度规划');
  plan.seen = true;
  plan.seenAbsWeek = d.date.absWeek;
  return ok(`已过目：${imp.name} ${plan.year} 年度规划。执行仍由厂牌主理人全权负责。`);
}

export function setArtistAssignment(d: GameState, artistId: string, assignment: Artist['assignment']): void {
  const a = d.artists.find((x) => x.id === artistId);
  if (a) { a.assignment = assignment; if (!(a.delegation && a.delegation.schedule) && a.policy !== 'manual' && a.policy !== 'recover') a.policy = 'manual'; }
}

export function assignAgent(d: GameState, artistId: string, staffId: string | null): ActionResult {
  const a = d.artists.find((x) => x.id === artistId);
  if (!a) return fail('找不到艺人');
  if (staffId) {
    const st = d.staff.find((x) => x.id === staffId && x.role === 'manager');
    if (!st) return fail('找不到该经纪人');
    if (st.assignedArtistIds?.includes(artistId)) return ok();
    if ((st.assignedArtistIds?.length ?? 0) >= (st.capacity ?? 3)) return fail('该经纪人名下的艺人已满（最多 3 组）');
    for (const other of d.staff) if (other.assignedArtistIds) other.assignedArtistIds = other.assignedArtistIds.filter((id) => id !== artistId);
    st.assignedArtistIds = [...(st.assignedArtistIds ?? []), artistId];
    a.agentId = st.id;
    return ok(`${a.name} 现在由经纪人 ${st.name}（${'★'.repeat(st.skill)}）负责。`);
  }
  // 交回老板直管：检查直管上限
  const bossCount = d.artists.filter((x) => !x.agentId && x.id !== artistId).length;
  if (bossCount >= BOSS_AGENT_CAP) return fail(`老板最多亲自直管 ${BOSS_AGENT_CAP} 组艺人，请先雇佣经纪人。`);
  for (const other of d.staff) if (other.assignedArtistIds) other.assignedArtistIds = other.assignedArtistIds.filter((id) => id !== artistId);
  a.agentId = null;
  return ok(`${a.name} 改由老板亲自直管。`);
}

/** r99：艺人改名（有代价）——需支付更名费（随知名度上涨），并承受认知重建损失：知名度、话题度、口碑与粉丝下滑 */
export function renameArtist(d: GameState, artistId: string, name: string): ActionResult & { cost?: number } {
  const a = findArtistById(d, artistId);
  if (!a) return fail('找不到艺人');
  const nm = String(name ?? '').trim();
  if (!nm) return fail('名字不能为空');
  if (nm === a.name) return fail('新旧艺名相同，无需改名');
  if (nm.length > 24) return fail('艺名太长了（最多 24 个字符）');
  const fee = Math.round((8000 + (a.fame ?? 30) * 260) * dollarScale(d.date.year) / 500) * 500;
  if (d.label.cash < fee) return fail(`现金不足：给 ${a.name} 改名需要更名费 $${fee.toLocaleString()}`);
  d.label.cash -= fee; d.label.totalCosts += fee;
  const old = a.name;
  a.name = nm;
  if (a.members[0] && a.members[0].name === old) a.members[0].name = nm;
  const fameLoss = Math.min(6, Math.max(1, Math.round((a.fame ?? 30) * 0.05)));
  a.fame = clamp((a.fame ?? 30) - fameLoss, 0, 100);
  a.buzz = clamp((a.buzz ?? 20) - 8, 0, 100);
  a.publicRep = clamp((a.publicRep ?? 55) - 1, 0, 100);
  a.fandomRep = clamp((a.fandomRep ?? 55) - 1.5, 0, 100);
  const fanLoss = Math.round((a.fans ?? 0) * 0.02);
  a.fans = Math.max(100, Math.round((a.fans ?? 0) * 0.98));
  news(d, `🎭 艺人改名：${old} → ${nm}`, 'info', `${old} 正式改用新艺名「${nm}」（更名费 $${fee.toLocaleString()}）：乐迷、电台与平台需要重新建立认知——知名度 -${fameLoss}、话题度 -8、公共口碑 -1、粉圈口碑 -1.5、粉丝 -2%（约 ${fanLoss.toLocaleString()} 人）。`, 'player', '🎭');
  return { ok: true, cost: fee, message: `已更名「${old}」→「${nm}」：更名费 $${fee.toLocaleString()}，知名度 -${fameLoss}、话题度 -8、口碑与粉丝 -2%（损失约 ${fanLoss.toLocaleString()} 粉丝）` };
}
export function updateArtistLook(d: GameState, artistId: string, look: AvatarLook, memberId?: string): void {
  const a = findArtistById(d, artistId);
  if (!a) return;
  const m = memberId ? a.members.find((x) => x.id === memberId) : a.members[0];
  if (m) m.look = look;
  a.look = a.members[0].look;
}
export function setArtistThemePref(d: GameState, artistId: string, themes: string[]): void {
  const a = d.artists.find((x) => x.id === artistId);
  if (a?.prefs) a.prefs.themes = themes.slice(0, 4);
}
export function setArtistImprint(d: GameState, artistId: string, imprintId: string): ActionResult {
  const a = d.artists.find((x) => x.id === artistId);
  const imp = d.imprints.find((i) => i.id === imprintId);
  if (!a || !imp) return fail('找不到艺人或厂牌');
  const main = d.imprints.find((i) => i.isMain) ?? d.imprints[0];
  const oldImp = d.imprints.find((i) => i.id === (a.imprintId ?? main?.id));
  const wasImprintPreset = a.delegationPreset === 'imprint';
  a.imprintId = imp.id;
  let handoff = '';
  const lh = labelHeadOfArtist(d, a);
  if (lh) {
    // r1023：划入有主理人的子厂牌 = 默认厂牌全权；主理人按年度规划接手全部经营（不再要求老板逐项过目）
    applyDelegationPreset(d, a, 'imprint');
    ensureArtistDelegation(d, a);
    ensureAgentForStaffManaged(d, a);
    const plan = refreshImprintPlanRoster(d, lh.imprint, d.date.year, 'roster_change');
    handoff = ` 由主理人 ${lh.head.name} 全权负责，${plan?.year ?? d.date.year} 年度规划已更新并呈报过目。`;
  } else if (imp.isMain && wasImprintPreset) {
    // 从子厂牌转回主厂牌：默认回到老板直管，老板可按需再交给公司团队或自定义
    applyDelegationPreset(d, a, 'boss');
    handoff = ' 已转回主厂牌，默认由老板直管全部板块（可在艺人档案里再分配）。';
  }
  if (oldImp && !oldImp.isMain && oldImp.id !== imp.id) refreshImprintPlanRoster(d, oldImp, d.date.year, 'roster_change');
  if (!imp.isMain && oldImp && oldImp.id !== imp.id) refreshImprintPlanRoster(d, imp, d.date.year, 'roster_change');
  return ok(`${a.name} 已划归「${imp.name}」${!imp.isMain && genreMatches(imp.specialties, a.genre) ? '（流派契合，作品质量 +4、发行 +6%）' : ''}。${handoff}`);
}

/* ------------------------------- 星探 / 签约 ------------------------------- */

export function refreshScoutPoolAction(d: GameState): ActionResult {
  const cost = Math.round(5000 * dollarScale(d.date.year));
  if (d.label.cash < cost) return fail(`现金不足：刷新星探名单需要 $${cost.toLocaleString()}`);
  d.label.cash -= cost; d.label.totalCosts += cost;
  d.scoutPool = [];
  const rng = stateRng(d);
  for (let i = 0; i < 5; i++) {
    const c = generateScoutCandidateLocal(d, rng);
    d.scoutPool.push(c);
  }
  return ok(`已派出星探重新物色了 5 位新人（花费 $${cost.toLocaleString()}）。`);
}
import { generateScoutCandidate } from './artists';
function generateScoutCandidateLocal(d: GameState, rng: Rng) {
  return generateScoutCandidate(d, rng, { labelFame: d.label.fame });
}

export function addCustomCandidate(d: GameState, input: { name: string; kind: 'solo' | 'band'; genre: any; look: AvatarLook; archetype: 'vocal' | 'idol' | 'writer' | 'allround'; age?: number; gender?: 'm' | 'f' }): ActionResult {
  if (!input.name.trim()) return fail('请给新人起个名字');
  if (d.scoutPool.length >= 8) return fail('星探名单已满，请先签约或刷新名单');
  const rng = stateRng(d);
  const cand = customArtistCandidate(d, rng, { ...input, name: input.name.trim() });
  if (input.age != null && Number.isFinite(input.age)) cand.artist.age = clamp(Math.round(input.age), 16, 48);
  d.scoutPool.unshift(cand);
  return ok(`自创新人「${cand.artist.name}」已加入星探名单，快去和 TA 谈合约吧。`);
}

export function signArtistAction(d: GameState, candidateId: string, offer: ContractOffer): ActionResult {
  const idx = d.scoutPool.findIndex((c) => c.id === candidateId);
  if (idx < 0) return fail('候选人已离开名单');
  const cand = d.scoutPool[idx];
  const cap = officeDef(d.officeLevel).rosterCap;
  if (d.artists.length >= cap) return fail(`旗下艺人已达上限（${cap} 组）。请升级办公室以扩充容量。`);
  // 经纪人容量检查：老板直管 3 组，其余需分配给有坑位的经纪人
  const bossManaged = d.artists.filter((a) => !a.agentId).length;
  const freeAgent = d.staff.find((s) => s.role === 'manager' && s.enabled && (s.assignedArtistIds?.length ?? 0) < (s.capacity ?? 3));
  if (bossManaged >= BOSS_AGENT_CAP && !freeAgent) return fail(`老板最多亲自直管 ${BOSS_AGENT_CAP} 组艺人，且没有空闲的经纪人。请先到「公司 → 团队」雇佣经纪人（每人最多带 3 组）。`);
  const ev = evaluateOffer(cand, offer, d.label.fame);
  if (!ev.ok) return fail(`对方拒绝了报价（接受度 ${ev.acceptance}%）。${ev.advice.join('；')}`);
  if (d.label.cash < offer.advance) return fail(`现金不足：需要支付预付金 $${offer.advance.toLocaleString()}`);
  d.label.cash -= offer.advance; d.label.totalCosts += offer.advance;
  const artist = cand.artist;
  const hasAlbumCommit = offer.type === 'full360' || offer.type === 'recording' || offer.type === 'indentured';
  const albumsRequired = hasAlbumCommit ? Math.max(1, Math.round(offer.albums || 1)) : 0;
  artist.contract = {
    type: offer.type, signedAbsWeek: d.date.absWeek, startYear: d.date.year, endAbsWeek: d.date.absWeek + Math.round(offer.years * 52),
    advance: offer.advance, royalty: offer.type === 'management' ? 0 : offer.royalty,
    publishingShare: offer.type === 'full360' || offer.type === 'recording' || offer.type === 'indentured' ? offer.publishingShare : 0,
    bookingShare: offer.type === 'full360' || offer.type === 'management' || offer.type === 'indentured' ? offer.bookingShare : 0,
    recouped: 0, totalPaid: 0, totalEarned: 0,
    albumsRequired, albumsDelivered: 0, overdueNotified: false,
  };
  // r94：卖身契签字后艺人立刻意识到代价——快乐 / 忠诚下降（后续每周还有缓慢流失）
  if (offer.type === 'indentured') {
    artist.happiness = clamp(artist.happiness - 6, 0, 100);
    artist.loyalty = clamp(artist.loyalty - 4, 0, 100);
  }
  artist.joinedYear = d.date.year;
  artist.imprintId = d.imprints[0].id;
  artist.statusId = 'unknown';
  artist.peakTier = 0;
  d.artists.push(artist);
  d.scoutPool.splice(idx, 1);
  // r1021：签约就优先派给空闲经纪人（没有空闲才轮到老板直管），有员工在岗就直接交给员工代管并留交接单给老板过目
  assignNewArtistAgent(d, artist, BOSS_AGENT_CAP);
  const handedOver = applyStaffTakeover(d, artist, 'sign');
  refreshArtistStatuses(d, { silent: true });
  const typeName = { full360: '全约（360）', recording: '唱片约', management: '经纪约', distribution: '发行授权约', indentured: '卖身契（苛刻长约）' }[offer.type];
  const albumNote = albumsRequired > 0
    ? `；合约专辑承诺：${offer.years} 年内交付 ${albumsRequired} 张原创录音室专辑（年限到了没交齐不能解约；交齐后剩余年限仅可演出/商务，想继续发片需续签或谈判追加）`
    : '';
  const slaveNote = offer.type === 'indentured'
    ? `；卖身契条款：公司永久持有母带与录音版权、词曲分成 ${(artist.contract.publishingShare * 100).toFixed(0)}%、商务/周边/粉丝分成 ${(artist.contract.bookingShare * 100).toFixed(0)}%，预付金从艺人全部收入（版税 + 词曲 + 经纪/巡演/周边/代言/粉丝等）交叉回收，提前解约需支付 3.2× 惩罚性赎买金，合约前 3/4 期内艺人不会主动提赎买，离队后 7 年内不得重录旧作`
    : '';
  news(d, `✍️ ${artist.name} 正式签约 ${d.label.name}`, offer.type === 'indentured' ? 'drama' : 'good', `双方签下 ${offer.years} 年${typeName}：预付金 $${offer.advance.toLocaleString()}，艺人版税 ${(artist.contract.royalty * 100).toFixed(1)}%${artist.contract.publishingShare ? `，公司词曲分成 ${(artist.contract.publishingShare * 100).toFixed(0)}%` : ''}${artist.contract.bookingShare ? `，商务分成 ${(artist.contract.bookingShare * 100).toFixed(0)}%` : ''}${albumNote}${slaveNote}。${offer.type === 'management' ? '（经纪约无唱片发行权，只能接经纪通告）' : ''}`, 'player', '✍️');
  const nextTip = handedOver
    ? `已自动交给员工代管（均衡发展 + 自动企划，公关/粉丝经济/巡演周边/商务由在岗总监执行），员工安排已放进总览待你过目（可在艺人档案里改回手动经营）。`
    : '前往「制作」为 TA 开启第一个音乐企划吧。';
  return ok(`${artist.name} 签约成功！${offer.type === 'management' ? '这是经纪约，只能接经纪通告，不能开企划发片。' : offer.type === 'indentured' ? `这是卖身契：${offer.years} 年长约、艺人版税仅 ${(artist.contract.royalty * 100).toFixed(1)}%、公司抽走 ${(artist.contract.publishingShare * 100).toFixed(0)}% 词曲与 ${(artist.contract.bookingShare * 100).toFixed(0)}% 商务/周边/粉丝收入、永久持有母带并从全部收入交叉回收预付金；提前解约需付 3.2× 惩罚性赎买金，合约前 3/4 期内艺人不会主动提赎买（老实履行），离队后 7 年内不得重录旧作。合约要求 ${offer.years} 年内交付 ${albumsRequired} 张原创录音室专辑。${nextTip}` : `合约要求 ${offer.years} 年内交付 ${albumsRequired} 张原创录音室专辑。${nextTip}`}`);
}

export function computeBuyoutPrice(d: GameState, artist: Artist): number {
  const scale = dollarScale(d.date.year);
  const yearsLeft = Math.max(0.5, (artist.contract.endAbsWeek - d.date.absWeek) / 52);
  const typeMult = contractBuyoutMult(artist.contract.type);
  const price = (artist.fame * artist.fame * 220 + (artist.diehardFans ?? 0) * 1.8 + artist.fans * 0.22) * clamp(yearsLeft / 2.5, 0.3, 2.2) * typeMult * scale;
  return Math.max(25000 * scale, Math.min(Math.round(price / 1000) * 1000, Math.round(800_000_000 * scale)));
}

export function buyoutArtistAction(d: GameState, artistId: string): ActionResult {
  const artist = d.artists.find((a) => a.id === artistId);
  if (!artist) return fail('找不到艺人');
  const albumBlock = contractExitBlocker(artist, d.date.absWeek);
  if (albumBlock) return fail(albumBlock);
  const remain = artist.contract.endAbsWeek - d.date.absWeek;
  if (remain < 26) return fail('合约剩余不足半年，等它自然到期即可。');
  if (artist.happiness >= 66 && artist.loyalty >= 62) return fail('艺人目前很满意，没有赎买离队的打算。');
  if (d.pendingEvents.some((e) => e.defId === 'buyout_request' && e.artistId === artistId)) return fail('赎买谈判已经摆在桌面上了，请到收件箱处理。');
  const price = computeBuyoutPrice(d, artist);
  const artistName = artist.name;
  d.label.cash += price; d.label.totalRevenue += price;
  // 触发赎买（复用事件效果中的离队逻辑）
  import('./events').then(() => { /* noop for bundlers */ });
  leaveArtistInternal(d, artistId);
  const ownsMasters = artist.contract.type === 'full360' || artist.contract.type === 'recording' || artist.contract.type === 'indentured';
  news(d, `💰 ${artistName} 支付 $${price.toLocaleString()} 赎买合约离队`, 'drama', `双方达成买断协议：${artistName} 支付 $${price.toLocaleString()} 买断剩余合约，即日起离开 ${d.label.name}。${ownsMasters ? '其已发行作品的母带与录音版权仍归公司所有——旧作继续为公司产生收入，公司也可继续制作精选集 / 再版 / Remix / 影像作品或出售曲库；如果 TA 是创作型歌手，未来可能重录旧作。' : '按合约（经纪约 / 发行授权约）母带与录音版权归艺人所有。'}`, 'player', '💰');
  return ok(`已收取 $${price.toLocaleString()} 赎买金，${artistName} 离队${ownsMasters ? '；已发行作品的母带与录音版权仍归公司' : ''}。`);
}

/** r1030：加签另一半约（→360 全约）的预付金报价：按艺人当前身价 0.75 倍 */
export function upgradeTo360Cost(a: Artist, year: number): number {
  const scale = dollarScale(year);
  const avg = statAvg(a);
  const base = (8000 + Math.pow(a.fame, 1.55) * 210 + Math.pow(avg, 1.4) * 55 + (a.diehardFans ?? 0) * 0.2 + a.fans * 0.065) * scale;
  return Math.max(3000 * scale, Math.round((base * 0.75) / 500) * 500);
}

/** r1030：给「唱片约 / 经纪约」艺人加签另一半约 → 合并升级为 360 全约（经纪约补上唱片发行权，唱片约补上经纪 / 商务 / 周边 / 粉丝权）。
 *  预付费：按艺人当前身价 0.75 倍；艺人信任太低（快乐/忠诚 < 35）会拒绝。 */
export function upgradeTo360Action(d: GameState, artistId: string): ActionResult {
  const a = d.artists.find((x) => x.id === artistId);
  if (!a) return fail('找不到艺人');
  const t = a.contract.type;
  if (t !== 'recording' && t !== 'management') return fail('只有唱片约 / 经纪约艺人才需要加签另一半约（全约、卖身契、发行授权约不适用）');
  if (a.contract.endAbsWeek - d.date.absWeek < 26) return fail('合约剩余不足半年，直接等续约时改签 360 全约即可');
  if (a.happiness < 35 || a.loyalty < 35) return fail(`${a.name} 现在对公司的信任不足（快乐 ${Math.round(a.happiness)} / 忠诚 ${Math.round(a.loyalty)}），不愿意加签`);
  const cost = upgradeTo360Cost(a, d.date.year);
  if (d.label.cash < cost) return fail(`现金不足：加签需要支付预付金 $${cost.toLocaleString()}`);
  d.label.cash -= cost; d.label.totalCosts += cost;
  const yearsLeft = Math.max(1, Math.ceil((a.contract.endAbsWeek - d.date.absWeek) / 52));
  const c = a.contract;
  c.advance = (c.advance ?? 0) + cost;
  if (t === 'management') {
    // 经纪约 → 360：补上唱片权（母带归公司、艺人拿录音版税）、词曲分成与专辑承诺
    c.type = 'full360';
    c.royalty = Math.max(0.12, 0.16);
    c.publishingShare = Math.max(c.publishingShare ?? 0, 0.2);
    c.bookingShare = Math.max(c.bookingShare ?? 0, 0.15);
    if ((c.albumsRequired ?? 0) <= 0) c.albumsRequired = albumCommitmentForYears(yearsLeft, { fame: a.fame, age: a.age });
    c.albumsDelivered = Math.min(c.albumsDelivered ?? 0, Math.max(1, c.albumsRequired ?? 1));
    a.mastersWithCompany = true;
    news(d, `📝 ${a.name} 在经纪约基础上加签唱片约 → 360 全约`, 'good', `原本只有经纪权的 ${a.name} 加签了唱片约（预付 $${cost.toLocaleString()}）：合约合并为 360 全约——公司获得母带与唱片发行权（艺人录音版税 ${(c.royalty * 100).toFixed(1)}%、公司词曲分成 ${(c.publishingShare * 100).toFixed(0)}%），可以为其开企划发片；经纪 / 商务 / 周边 / 粉丝分成 ${(c.bookingShare * 100).toFixed(0)}% 维持不变，合约剩余 ${yearsLeft} 年、专辑承诺 ${c.albumsRequired} 张。`, 'player', '📝');
    return ok(`${a.name} 已加签唱片约并合并为 360 全约：现在可以为其开企划发片（母带归公司，艺人录音版税 ${(c.royalty * 100).toFixed(1)}%、公司词曲分成 ${(c.publishingShare * 100).toFixed(0)}%），经纪/商务分成 ${(c.bookingShare * 100).toFixed(0)}% 不变。`);
  }
  // 唱片约 → 360：补上经纪 / 商务 / 周边 / 粉丝权
  c.type = 'full360';
  c.bookingShare = Math.max(c.bookingShare ?? 0, 0.2);
  news(d, `📝 ${a.name} 在唱片约基础上加签经纪约 → 360 全约`, 'good', `原本只有唱片权的 ${a.name} 加签了经纪约（预付 $${cost.toLocaleString()}）：合约合并为 360 全约——公司现在可以替 TA 接商务通告、筹办巡演、经营周边与粉丝会员（经纪 / 商务分成 ${(c.bookingShare * 100).toFixed(0)}%），唱片版税 ${(c.royalty * 100).toFixed(1)}% 与专辑承诺不变。`, 'player', '📝');
  return ok(`${a.name} 已加签经纪约并合并为 360 全约：现在可以替 TA 接商务通告、办巡演、做周边与粉丝会员（公司分成 ${(c.bookingShare * 100).toFixed(0)}%），唱片约条款不变。`);
}

/** r100：回签离开艺人（实时状态允许 + 关系修复 + 阵容/经纪人位置 + 足够预付金） */
export function resignAlumniAction(d: GameState, artistId: string): ActionResult {
  const idx = d.alumni.findIndex((a) => a.id === artistId);
  if (idx < 0) return fail('找不到该离队艺人');
  const a = d.alumni[idx];
  const chk = alumniResignCheck(d, a);
  if (!chk.can) return fail(`暂时不能回签：${chk.reasons.join('；')}`);
  const offer = chk.offer;
  const pay = chk.advance;
  if (d.label.cash < pay) return fail(`现金不足：回签需要预付金 $${pay.toLocaleString()}`);
  d.label.cash -= pay; d.label.totalCosts += pay;
  const type = offer.type;
  const hasAlbumCommit = type === 'full360' || type === 'recording' || type === 'indentured';
  a.contract = {
    type, signedAbsWeek: d.date.absWeek, startYear: d.date.year, endAbsWeek: d.date.absWeek + Math.round(offer.years * 52),
    advance: pay, royalty: type === 'management' ? 0 : offer.royalty,
    publishingShare: hasAlbumCommit ? offer.publishingShare : 0,
    bookingShare: type === 'full360' || type === 'management' || type === 'indentured' ? offer.bookingShare : 0,
    recouped: 0, totalPaid: 0, totalEarned: 0,
    albumsRequired: hasAlbumCommit ? Math.max(1, Math.round(offer.albums || 1)) : 0,
    albumsDelivered: 0, albumDeliveryReleaseIds: [], overdueNotified: false,
  };
  // 从离开艺人档案恢复为现役旗下艺人
  delete a.leftAbsWeek; delete a.leftReason; delete a.mastersWithCompany; delete a.retiredAbsWeek;
  clearAlumniLife(a);
  a.status = 'active'; a.policy = 'manual'; a.promoCycle = null; a.tourId = null; a.booking = null; a.agentId = null;
  a.joinedYear = d.date.year;
  a.imprintId = (d.imprints.find((i) => i.isMain) ?? d.imprints[0])?.id ?? a.imprintId;
  a.happiness = clamp((a.happiness ?? 50) + 8, 0, 100);
  a.loyalty = clamp((a.loyalty ?? 50) + 6, 0, 100);
  a.energy = Math.max(a.energy ?? 60, 60);
  a.stress = clamp((a.stress ?? 30) - 8, 0, 100);
  a.buzz = clamp((a.buzz ?? 20) + 5, 0, 100);
  if (type === 'indentured') { a.happiness = clamp(a.happiness - 6, 0, 100); a.loyalty = clamp(a.loyalty - 4, 0, 100); }
  // r1021：回签同样优先派给空闲经纪人；有员工在岗就自动交给员工代管并留交接单
  d.artists.push(a);
  d.alumni.splice(idx, 1);
  assignNewArtistAgent(d, a, BOSS_AGENT_CAP);
  const handedOver = applyStaffTakeover(d, a, 'sign');
  refreshArtistStatuses(d, { silent: true });
  const typeName = { full360: '全约（360）', recording: '唱片约', management: '经纪约', distribution: '发行授权约', indentured: '卖身契（苛刻长约）' }[type];
  const reqAlbums = a.contract.albumsRequired ?? 0;
  news(d, `🤝 ${a.name} 重返 ${d.label.name}`, 'good', `公司与前旗下艺人 ${a.name} 完成回签：${offer.years} 年${typeName}，预付金 $${pay.toLocaleString()}，艺人版税 ${(a.contract.royalty * 100).toFixed(1)}%${reqAlbums > 0 ? `，合约专辑承诺 ${reqAlbums} 张` : ''}。`, 'player', '🤝');
  return ok(`${a.name} 已回签 ${offer.years} 年${typeName}（预付金 $${pay.toLocaleString()}${reqAlbums > 0 ? `，需交付 ${reqAlbums} 张原创录音室专辑` : ''}）！${handedOver ? '已自动交给员工代管，员工安排已放进总览待你过目。' : ''}`);
}

/** 与 events.applyEffects 中的 artistLeave 相同的离队流程（避免循环依赖而内联） */
function leaveArtistInternal(d: GameState, artistId: string): void {
  const idx = d.artists.findIndex((a) => a.id === artistId);
  if (idx < 0) return;
  const a = d.artists[idx];
  a.leftAbsWeek = d.date.absWeek;
  a.leftReason = 'buyout';
  a.mastersWithCompany = a.contract.type === 'full360' || a.contract.type === 'recording' || a.contract.type === 'indentured';
  a.retiredAbsWeek = undefined; clearAlumniLife(a);
  a.promoCycle = null; a.tourId = null; a.booking = null;
  for (const p of d.projects) if (p.artistId === a.id && (p.status === 'recording' || p.status === 'finished')) p.status = 'abandoned';
  for (const st of d.staff) if (st.assignedArtistIds) st.assignedArtistIds = st.assignedArtistIds.filter((id) => id !== a.id);
  for (const t of d.tours) if (t.artistId === a.id && (t.status === 'rehearsal' || t.status === 'active')) t.status = 'cancelled';
  d.bookings.offers = d.bookings.offers.filter((o) => o.artistId !== a.id);
  d.pendingEvents = d.pendingEvents.filter((e) => !(e.artistId === a.id && (e.defId === 'contract_renewal' || e.defId === 'contract_album_overdue')));
  d.alumni.push(a);
  d.artists.splice(idx, 1);
}

export function renewArtistAction(d: GameState, artistId: string, mode: 'accept' | 'haggle' = 'accept'): ActionResult {
  const artist = d.artists.find((a) => a.id === artistId);
  if (!artist) return fail('找不到艺人');
  if (d.tours.some((t) => t.artistId === artist.id && t.purpose === 'farewell' && (t.status === 'rehearsal' || t.status === 'active'))) return fail('该艺人正在举行隐退 Farewell 巡演，收官后即将正式隐退，无法续约。');
  const terms = computeRenewalTerms(d, artist);
  let pay = terms.advance;
  let okHaggle = true;
  if (mode === 'haggle') {
    if (artist.loyalty >= 52) pay = Math.round(terms.advance * 0.78 / 500) * 500;
    else okHaggle = false;
  }
  if (!okHaggle) {
    artist.happiness = clamp(artist.happiness - 8, 0, 100); artist.loyalty = clamp(artist.loyalty - 8, 0, 100);
    return fail('对方觉得压价缺乏诚意，续约谈判暂时搁置（快乐与忠诚下降）。');
  }
  if (d.label.cash < pay) return fail(`现金不足：需要预付金 $${pay.toLocaleString()}`);
  d.label.cash -= pay; d.label.totalCosts += pay;
  artist.contract.endAbsWeek = Math.max(artist.contract.endAbsWeek, d.date.absWeek) + terms.years * 52;
  artist.contract.advance = pay; artist.contract.recouped = 0; artist.contract.royalty = terms.royalty;
  artist.contract.publishingShare = terms.publishingShare; artist.contract.bookingShare = terms.bookingShare;
  artist.contract.type = terms.type; artist.contract.startYear = d.date.year;
  artist.contract.albumsRequired = terms.albums; artist.contract.albumsDelivered = 0; artist.contract.albumDeliveryReleaseIds = []; artist.contract.overdueNotified = false;
  artist.loyalty = clamp(artist.loyalty + 8, 0, 100); artist.happiness = clamp(artist.happiness + 6, 0, 100);
  // 清除该艺人的待处理续约事件（含欠专辑到期谈判事件）
  d.pendingEvents = d.pendingEvents.filter((e) => !(e.artistId === artistId && (e.defId === 'contract_renewal' || e.defId === 'contract_album_overdue')));
  news(d, `📝 ${artist.name} 与公司续签 ${terms.years} 年`, 'good', `续约完成：预付金 $${pay.toLocaleString()}，艺人版税 ${(terms.royalty * 100).toFixed(1)}%${terms.albums > 0 ? `，新合约专辑承诺 ${terms.albums} 张` : ''}。`, 'player', '📝');
  return ok(`续约成功！${artist.name} 将留队至 ${Math.floor(artist.contract.endAbsWeek / 52)} 年前后${terms.albums > 0 ? `，新合约需交付 ${terms.albums} 张原创录音室专辑` : ''}。`);
}

/** r52：谈判追加 1 张录音室专辑承诺——专辑承诺已交齐但年限未到时，想继续发片需重新谈定进棚义务 */
export function negotiateExtraAlbumsAction(d: GameState, artistId: string): ActionResult {
  const artist = d.artists.find((a) => a.id === artistId);
  if (!artist) return fail('找不到艺人');
  if (artist.contract.type === 'management' || artist.contract.type === 'distribution') return fail('当前合约类型不含录音室专辑义务，无法追加专辑承诺。');
  const info = albumCommitmentOf(artist, d.date.absWeek);
  if (!info.hasCommitment) return fail('当前是旧版合约（没有专辑承诺条款），无需追加；可等合约到期后按新规续签。');
  if (info.termExpired) return fail('合约年限已到：请直接续签新约或谈判豁免解约。');
  if (!info.albumsDone) return fail(`合约还欠 ${info.left} 张录音室专辑，尚未到需要追加承诺的阶段。`);
  if (artist.happiness < 28 || artist.loyalty < 22) return fail(`艺人目前状态/信任过低（快乐 ${Math.round(artist.happiness)} / 忠诚 ${Math.round(artist.loyalty)}），不愿再进棚录新作；先改善关系或等合约到期。`);
  const cost = extraAlbumNegotiationCost(d, artist);
  if (d.label.cash < cost) return fail(`现金不足：谈判追加 1 张专辑承诺需要 $${cost.toLocaleString()}`);
  d.label.cash -= cost; d.label.totalCosts += cost;
  artist.contract.albumsRequired = info.required + 1;
  artist.contract.overdueNotified = false;
  artist.happiness = clamp(artist.happiness + 3, 0, 100); artist.loyalty = clamp(artist.loyalty + 4, 0, 100);
  news(d, `🎙️ ${artist.name} 与公司谈定追加 1 张录音室专辑`, 'good', `专辑承诺已交齐但合约期未满：公司支付 $${cost.toLocaleString()} 追加签约/激励金后，${artist.name} 同意追加 1 张原创录音室专辑（新承诺 ${artist.contract.albumsRequired} 张，已交付 ${info.delivered} 张）。`, 'player', '🎙️');
  return ok(`谈判成功：${artist.name} 同意追加 1 张录音室专辑承诺（费用 $${cost.toLocaleString()}），现在可以继续开启录音企划。`);
}

/** r52：谈判豁免剩余专辑义务并解约——只要合约还欠专辑，可由艺人/新东家补偿公司后解约 */
export function negotiateContractWaiverAction(d: GameState, artistId: string): ActionResult {
  const artist = d.artists.find((a) => a.id === artistId);
  if (!artist) return fail('找不到艺人');
  const info = albumCommitmentOf(artist, d.date.absWeek);
  if (info.left <= 0) return fail('合约专辑承诺已交齐，没有需要谈判豁免的专辑义务。');
  const price = albumWaiverPrice(d, artist);
  const name = artist.name;
  const left = info.left;
  const ownsMasters = artist.contract.type === 'full360' || artist.contract.type === 'recording' || artist.contract.type === 'indentured';
  d.label.cash += price; d.label.totalRevenue += price;
  leaveArtistInternal(d, artistId);
  news(d, `🤝 与 ${name} 谈判豁免剩余 ${left} 张专辑义务并解约`, 'money', `双方达成谈判解约：对方/新东家支付 $${price.toLocaleString()} 补偿剩余 ${left} 张录音室专辑及未履行合约义务，${name} 即日起离开 ${d.label.name}。${ownsMasters ? '其已发行作品的母带与录音版权仍归公司所有，旧作会继续为公司产生收入。' : '按合约母带与录音版权归艺人所有。'}`, 'player', '🤝');
  return ok(`谈判解约完成：收取 $${price.toLocaleString()} 补偿，${name} 离队${ownsMasters ? '（已发行作品母带与版权仍归公司）' : ''}。`);
}

/* ------------------------------- 制作与发行 ------------------------------- */

export function createProjectAction(d: GameState, params: CreateProjectParams & { credit?: CreditPatch }): ActionResult & { projectId?: string } {
  const rng = stateRng(d);
  const artist = d.artists.find((a) => a.id === params.artistId);
  if (!artist) return fail('找不到艺人');
  const res = createProject(d, rng, params);
  if (!res.ok || !res.project) return fail(res.error ?? '创建企划失败');
  const p = res.project;
  // r36：词曲 / 制作人署名与分账在「制作企划」启动时一次确定（旧接口不传 credit 时保持默认署名，由引擎惰性生成）
  let creditNote = '';
  if (params.credit) {
    const cr = setProjectCredit(d, p.id, params.credit);
    if (!cr.ok) {
      creditNote = `（署名分账未生效：${cr.error}；已按默认署名：歌手本人写词 · 外援制作人预付制执行）`;
      news(d, `⚠️ 《${p.title}》署名分账未能应用`, 'bad', `${cr.error}。已回退为默认署名：歌手本人写词 · 外援制作人预付制。`, 'player', '🎼');
    }
  }
  const kindLabel = p.variant === 'remix' ? '混音专辑' : p.type === 'single' ? '单曲' : p.type === 'ep' ? 'EP' : '专辑';
  const themeLabel = (p.themes && p.themes.length ? p.themes : [p.theme]).join(' × ');
  const genreLabel = (p.genreMix && p.genreMix.length ? p.genreMix : [p.genre]).map((g) => GENRE_MAP[g]?.name ?? g).join(' × ');
  const themeNote = p.variant === 'remix' ? `合作 DJ ${(p.djIds ?? []).length} 位` : `「${themeLabel}」主题${p.themes && p.themes.length > 1 ? `（${p.themes.length} 主题）` : ''}`;
  const qi = projectQueueInfo(d, p.id);
  if (!qi.active) {
    // r57：同一艺人可同时排多个企划，按顺序逐个录制——新企划排在队尾，前一个完成后自动开录
    news(d, `⏳ ${artist.name} 新企划《${p.title}》排入录制队列`, 'info', `${kindLabel}企划《${p.title}》已排入 ${artist.name} 的录制队列（第 ${qi.position}/${qi.total} 位）：等《${qi.prevTitle ?? qi.activeTitle ?? '前一个企划'}》录完后自动开始，排队期间不产生周成本、不消耗体力。${creditNote}`, 'player', '⏳');
    return { ok: true, message: `《${p.title}》已排入录制队列（第 ${qi.position} 位）：等前面 ${qi.aheadCount} 个企划录完后自动开始。${creditNote}`, projectId: p.id };
  }
  news(d, `🎵 ${artist.name} 启动新企划《${p.title}》`, 'info', `${kindLabel}企划《${p.title}》开始录制：${genreLabel}${p.genreMix && p.genreMix.length > 1 ? '（流派混搭）' : ''} · ${themeNote}，${p.openEnded ? `开放式录制（不预设曲目数，开工已录 ${p.tracks.length} 首，录到满意随时可完成；每周基础成本约 $${p.weeklyCost.toLocaleString()}，曲目越多越高）` : `预计 ${p.weeksTotal} 周完成，每周成本约 $${p.weeklyCost.toLocaleString()}`}${p.producerIds && p.producerIds.length > 1 ? `，合作制作人 ${p.producerIds.length} 位` : ''}${p.makeRemix ? '，并同时录制 Remix 版' : ''}。。${creditNote}`, 'player', '🎵');
  return { ok: true, message: `《${p.title}》企划已启动！${creditNote}`, projectId: p.id };
}

export function abandonProjectAction(d: GameState, projectId: string): ActionResult {
  const p = findProjectById(d, projectId);
  if (!p || p.status !== 'recording') return fail('只能放弃正在录制的企划');
  const qi = projectQueueInfo(d, projectId);
  if (!qi.active) return fail(`《${qi.activeTitle ?? '前一个企划'}》还在录制中：同一艺人的企划按顺序录制，等轮到《${p.title}》时才能操作。`);
  p.status = 'abandoned';
  p.notes.push({ absWeek: d.date.absWeek, year: d.date.year, week: d.date.week, text: '企划被老板叫停，所有前期投入打了水漂。' });
  return ok('企划已放弃。');
}

/** 完成开放式录制：当前已录曲目即为专辑曲目（不预设曲目数，玩家决定何时收工） */
export function finishProjectAction(d: GameState, projectId: string): ActionResult {
  const p = findProjectById(d, projectId);
  if (!p || p.status !== 'recording') return fail('只有正在录制的企划可以完成录制');
  const qi = projectQueueInfo(d, projectId);
  if (!qi.active) return fail(`《${qi.activeTitle ?? '前一个企划'}》还在录制中：同一艺人的企划按顺序录制，轮到《${p.title}》时才能完成录制。`);
  const artist = findArtistById(d, p.artistId);
  if (!artist) return fail('找不到艺人');
  const rng = stateRng(d);
  const res = finishOpenProject(d, rng, p, artist);
  if (!res.ok) return fail(res.error ?? '完成录制失败');
  const q = p.tracks.reduce((t, x) => t + x.quality, 0) / Math.max(1, p.tracks.length);
  const h = p.tracks.reduce((t, x) => t + x.hook, 0) / Math.max(1, p.tracks.length);
  const typeName = p.type === 'ep' ? 'EP' : p.variant === 'remix' ? '混音专辑' : '专辑';
  news(d, `🎉 ${artist.name} 的${typeName}《${p.title}》完成录制（${p.tracks.length} 首）`, 'good', `共 ${p.tracks.length} 首曲目（不预设曲目数），平均质量 ${Math.round(q)} / 抓耳度 ${Math.round(h)}，整体性 ${p.cohesion}。可先精修母带，再筹备发行或制定回归企划。`, 'player', '🎧');
  p.autoStage = undefined; p.autoMarkerAbsWeek = undefined;
  return ok(`《${p.title}》录制完成：共 ${p.tracks.length} 首曲目，整体性 ${p.cohesion}。可以精修母带或筹备发行了。`);
}

/** 自定义曲目名 */
export function renameTrackAction(d: GameState, projectId: string, trackId: string, title: string): ActionResult {
  const res = renameProjectTrack(d, projectId, trackId, title);
  return res.ok ? ok(res.message ?? '曲目已改名') : fail(res.error ?? '改名失败');
}

/* ------------------------------- r48 单曲先行工作流：录歌 → 发单曲 / 收进专辑 / 放入曲库 ------------------------------- */

export function createAlbumCollectionAction(d: GameState, params: { artistId: string; type: 'album' | 'ep'; title?: string }): ActionResult & { projectId?: string } {
  const res = createAlbumCollection(d, stateRng(d), params);
  if (!res.ok || !res.project) return fail(res.error ?? '新建专辑失败');
  const p = res.project;
  const artist = d.artists.find((a) => a.id === p.artistId);
  const typeLabel = p.type === 'ep' ? 'EP' : '专辑';
  news(d, `📀 ${artist?.name ?? '艺人'} 新建${typeLabel}企划《${p.title}》`, 'good', `把单独录好的歌曲、已发行的独立单曲（旧作新收）或曲库歌曲收进这张企划，凑齐曲目后即可整体筹备发行；专辑至少 8 首，不足 8 首自动按 EP 判定。企划本身不自动录歌、不产生周成本，每首歌的录制费都在录歌时单独结算。`, 'player', '📀');
  return { ok: true, message: `已新建${typeLabel}企划《${p.title}》：在专辑卡片点「收进歌曲 / 已发单曲 / 曲库」把歌曲收进来。`, projectId: p.id };
}

/** r49：把已发行的独立单曲以「旧作新收」收进合集专辑（原单曲发行与榜单保留） */
export function addReleasedSingleToAlbumAction(d: GameState, releaseId: string, albumProjectId: string): ActionResult & { trackId?: string; cost?: number } {
  const rel = d.releases.find((r) => r.id === releaseId);
  const title = rel?.title ?? '';
  const res = addReleasedSingleToAlbum(d, releaseId, albumProjectId);
  if (!res.ok || !res.track) return fail(res.error ?? '收进专辑失败');
  const album = d.projects.find((p) => p.id === albumProjectId);
  const artist = album ? findArtistById(d, album.artistId) : undefined;
  news(d, `📼 ${artist?.name ?? '艺人'} 把已发单曲《${title}》以「旧作新收」收进《${album?.title ?? '专辑'}》`, 'info', `${res.message ?? ''} 原独立单曲的发行记录与榜单保留；专辑正式发行时会带动这首旧单曲回温。`, 'player', '📼');
  return { ok: true, message: res.message, trackId: res.track.id, cost: res.cost };
}

/** r49：新建合集专辑 / EP 并立即旧作新收一首已发行的独立单曲（原子操作：扣费失败回滚空专辑） */
export function createAlbumAndCollectSingleAction(d: GameState, releaseId: string, params: { type: 'album' | 'ep'; title?: string }): ActionResult & { projectId?: string } {
  const rel = d.releases.find((r) => r.id === releaseId);
  if (!rel || rel.kind !== 'single' || !rel.launched) return fail('找不到可收录的已发行独立单曲（尚未上线或不存在）');
  const srcProj = d.projects.find((p) => p.id === rel.projectId);
  if (!srcProj || srcProj.type !== 'single') return fail('只能收录由独立单曲企划发行的单曲');
  const c = createAlbumCollection(d, stateRng(d), { artistId: rel.artistId, type: params.type, title: params.title });
  if (!c.ok || !c.project) return fail(c.error ?? '新建专辑失败');
  const cp = c.project;
  const added = addReleasedSingleToAlbum(d, releaseId, cp.id);
  if (!added.ok) {
    const idx = d.projects.findIndex((p) => p.id === cp.id);
    if (idx >= 0) d.projects.splice(idx, 1);
    return fail(added.error ?? '收进专辑失败');
  }
  const artist = findArtistById(d, cp.artistId);
  const typeLabel = cp.type === 'ep' ? 'EP' : '专辑';
  news(d, `📼 ${artist?.name ?? '艺人'} 新建${typeLabel}《${cp.title}》并旧作新收《${added.track?.title ?? ''}》`, 'info', `${added.message ?? ''} 可继续收歌，凑齐后筹备${typeLabel}发行。`, 'player', '📼');
  return { ok: true, message: `已新建${typeLabel}《${cp.title}》并以「旧作新收」收进《${added.track?.title ?? ''}》（第 1 首，母带重制与排期费 $${(added.cost ?? 0).toLocaleString()}）。`, projectId: cp.id };
}

/** r49：取消企划（录制中 / 已录完待发行 / 未上线定档 / 合集专辑均可；已正式上线的作品不可取消） */
export function cancelProjectAction(d: GameState, projectId: string): ActionResult & { restoredProjectIds?: string[] } {
  const p = d.projects.find((x) => x.id === projectId);
  const title = p?.title ?? '';
  const artistId = p?.artistId;
  const isCollection = !!p?.collection;
  const res = cancelProject(d, projectId);
  if (!res.ok) return fail(res.error ?? '取消企划失败');
  const artist = artistId ? findArtistById(d, artistId) : undefined;
  news(d, `🗑️ ${artist?.name ?? '艺人'} 的${isCollection ? '合集' : ''}企划《${title}》已取消`, 'info', res.message ?? '', 'player', '🗑️');
  return { ok: true, message: res.message, restoredProjectIds: res.restoredProjectIds };
}

export function addRecordedSongToAlbumAction(d: GameState, songProjectId: string, albumProjectId: string): ActionResult {
  const res = addRecordedSongToAlbum(d, songProjectId, albumProjectId);
  if (!res.ok) return fail(res.error ?? '收进专辑失败');
  const album = d.projects.find((p) => p.id === albumProjectId);
  const artist = album ? d.artists.find((a) => a.id === album.artistId) : undefined;
  news(d, `💿 ${artist?.name ?? '艺人'} 已录歌曲《${res.track?.title ?? ''}》收进《${album?.title ?? '专辑'}》`, 'good', `${res.message ?? ''} 该专辑现有 ${album?.tracks.length ?? 0} 首、累计投入 $${Math.round(album?.totalCost ?? 0).toLocaleString()}；可继续收歌，或在专辑卡片「筹备专辑发行」。`, 'player', '💿');
  return ok(res.message);
}

/** 新建专辑 / EP 合集企划并立即把一首已录歌曲收进去（原子操作，失败回滚空专辑） */
export function createAlbumAndAddSongAction(d: GameState, songProjectId: string, params: { type: 'album' | 'ep'; title?: string }): ActionResult & { projectId?: string } {
  const song = d.projects.find((p) => p.id === songProjectId);
  if (!song || !isRecordedSongProject(d, song)) return fail('找不到这首已录歌曲（可能已收进专辑或放入曲库）');
  const c = createAlbumCollection(d, stateRng(d), { artistId: song.artistId, type: params.type, title: params.title });
  if (!c.ok || !c.project) return fail(c.error ?? '新建专辑失败');
  const cp = c.project;
  const added = addRecordedSongToAlbum(d, songProjectId, cp.id);
  if (!added.ok) {
    const idx = d.projects.findIndex((p) => p.id === cp.id);
    if (idx >= 0) d.projects.splice(idx, 1);
    return fail(added.error ?? '收进专辑失败');
  }
  const artist = d.artists.find((a) => a.id === cp.artistId);
  const typeLabel = cp.type === 'ep' ? 'EP' : '专辑';
  news(d, `📀 ${artist?.name ?? '艺人'} 新建${typeLabel}《${cp.title}》并收进《${added.track?.title ?? ''}》`, 'good', `${added.message ?? ''} 可在专辑卡片继续「收进已录歌曲」或「从曲库收歌」，凑齐后筹备${typeLabel}发行。`, 'player', '📀');
  return { ok: true, message: `已新建${typeLabel}《${cp.title}》并收进《${added.track?.title ?? ''}》（第 1 首）。`, projectId: cp.id };
}

export function moveRecordedSongToVaultAction(d: GameState, songProjectId: string): ActionResult & { vaultTrackId?: string } {
  const song = d.projects.find((p) => p.id === songProjectId);
  const title = song?.tracks[0]?.title ?? song?.title ?? '';
  const artistId = song?.artistId;
  const res = moveRecordedSongToVault(d, songProjectId);
  if (!res.ok) return fail(res.error ?? '放入曲库失败');
  const artist = artistId ? d.artists.find((a) => a.id === artistId) : undefined;
  news(d, `🗄️ ${artist?.name ?? '艺人'} 已录歌曲《${title}》放入曲库`, 'info', `${res.message ?? ''} 曲库歌曲不会丢失：可在任何同艺人专辑企划里「从曲库收歌」重新收录（重制排期费），也可用于精选集 / 厂牌合辑。`, 'player', '🗄️');
  return { ok: true, message: res.message, vaultTrackId: res.vaultTrack?.id };
}

export function renameAlbumCollectionAction(d: GameState, projectId: string, title: string): ActionResult {
  const res = renameAlbumCollection(d, projectId, title);
  return res.ok ? ok(res.message ?? '专辑企划已改名') : fail(res.error ?? '改名失败');
}

/** 为某首歌选择 / 取消 Feat. 嘉宾 */
export function setTrackFeatAction(d: GameState, projectId: string, trackId: string, featId: string | null, collabType: 'feat' | 'duet' | 'and' = 'feat'): ActionResult & { cost?: number } {
  const res = setTrackFeat(d, projectId, trackId, featId, collabType);
  if (!res.ok) return fail(res.error ?? '设置 Feat. 失败');
  return { ok: true, message: res.message, cost: res.cost };
}

/** 豪华版衍生混音单曲（r50：带发行方案 cfg —— 定价/格式/版本/地区在定档前确定） */
export function deluxeRemixSingleAction(d: GameState, deluxeReleaseId: string, bonusIndex?: number, cfg: ReleaseConfig = {}): ActionResult & { releaseId?: string } {
  const rng = stateRng(d);
  const res = createDeluxeRemixSingle(d, rng, deluxeReleaseId, bonusIndex, cfg);
  if (!res.ok || !res.release) return fail(res.error ?? '衍生混音单曲失败');
  const artist = findArtistById(d, res.release.artistId);
  news(d, `💿 ${artist?.name ?? ''} 豪华版衍生混音单曲《${res.release.title}》即将发行`, 'info', `${res.message}。混音单曲以独立单曲身份进入 Hot 100 与各地区单曲榜，享有首周热度/流媒体加成。`, 'player', '💿');
  return { ok: true, message: res.message ?? '混音单曲已定档下周发行', releaseId: res.release.id };
}

export function masterProjectAction(d: GameState, projectId: string): ActionResult {
  const p = findProjectById(d, projectId);
  if (!p || p.status !== 'finished') return fail('只有已完成的作品可以精修母带');
  if (p.mastered) return fail('这张作品已经精修过母带');
  const scale = dollarScale(d.date.year);
  const cost = Math.round(p.weeklyCost * 0.9 + 4500 * scale);
  if (d.label.cash < cost) return fail(`现金不足：精修母带需要 $${cost.toLocaleString()}`);
  d.label.cash -= cost; d.label.totalCosts += cost;
  p.mastered = true; p.totalCost += cost;
  for (const t of p.tracks) { t.quality = clamp(t.quality + 4, 10, 99); }
  p.cohesion = clamp((p.cohesion ?? 75) + 3, 30, 98);
  p.notes.push({ absWeek: d.date.absWeek, year: d.date.year, week: d.date.week, text: '母带送交顶级母带工程师精修：整体质感与动态明显提升（全部曲目质量 +4，整体性 +3）。' });
  return ok(`母带精修完成（花费 $${cost.toLocaleString()}）：全部曲目质量 +4，整体性 +3。`);
}

export function addTrackToProjectAction(d: GameState, projectId: string, opts: AddTrackOpts): ActionResult & { trackId?: string; cost?: number } {
  const rng = stateRng(d);
  const res = addTrackToProject(d, rng, projectId, opts);
  if (!res.ok || !res.track) return fail(res.error ?? '收歌失败');
  const p = findProjectById(d, projectId);
  const artist = p ? findArtistById(d, p.artistId) : undefined;
  const gName = GENRE_MAP[opts.genre]?.name ?? opts.genre;
  if (p) news(d, `🎼 ${artist?.name ?? ''} 为《${p.title}》加录新歌《${res.track.title}》`, 'info', `${gName}曲风，由 ${res.track.producerName ?? '制作人'} 操刀——${res.spark ? `${res.spark.label}：` : ''}质 ${res.track.quality} / 钩 ${res.track.hook}（花费 $${(res.cost ?? 0).toLocaleString()}）。专辑曲目现共 ${p.tracks.length} 首。`, 'player', '🎼');
  return { ok: true, message: `《${res.track.title}》已加入企划！${res.spark ? `【${res.spark.label}】` : ''}质 ${res.track.quality} / 钩 ${res.track.hook}（花费 $${(res.cost ?? 0).toLocaleString()}）`, trackId: res.track.id, cost: res.cost };
}

export function collectTrackToProjectAction(d: GameState, projectId: string, releaseId: string): ActionResult & { trackId?: string } {
  const res = collectTrackToProject(d, projectId, releaseId);
  if (!res.ok || !res.track) return fail(res.error ?? '收录失败');
  const p = findProjectById(d, projectId);
  const artist = p ? findArtistById(d, p.artistId) : undefined;
  if (p) news(d, `📼 ${artist?.name ?? ''} 把旧作《${res.track.title}》收进《${p.title}》`, 'info', `${GENRE_MAP[res.track.genre ?? p.genre]?.name ?? ''}曲风的已发独立单曲正式成为《${p.title}》曲目（曲目现共 ${p.tracks.length} 首）——慢慢攒下的歌终成一张专辑。`, 'player', '📼');
  return { ok: true, message: `《${res.track.title}》已收进《${p?.title ?? '专辑'}》（重制排期费 $${(res.cost ?? 0).toLocaleString()}）`, trackId: res.track.id };
}

export function removeTrackToVaultAction(d: GameState, projectId: string, trackId: string): ActionResult & { vaultTrackId?: string } {
  const res = removeTrackToVault(d, projectId, trackId);
  if (!res.ok || !res.vaultTrack) return fail(res.error ?? '移出失败');
  const vt = res.vaultTrack;
  const p = findProjectById(d, projectId);
  const artist = p ? findArtistById(d, p.artistId) : undefined;
  if (p) news(d, `🗄️ ${artist?.name ?? ''} 把《${vt.title}》移出《${p.title}》，存入艺人曲库`, 'info', `${GENRE_MAP[vt.genre]?.name ?? vt.genre} · 质 ${vt.quality} / 钩 ${vt.hook}。不再采用的歌不会消失：可在「收歌/加录」里再收进其他专辑，或用于精选集/厂牌合集。`, 'player', '🗄️');
  return { ok: true, message: `《${vt.title}》已移出企划并存入曲库（可在收歌/加录或精选集里再次使用）。`, vaultTrackId: vt.id };
}

export function addVaultTrackToProjectAction(d: GameState, projectId: string, vaultTrackId: string): ActionResult {
  const res = addVaultTrackToProject(d, projectId, vaultTrackId);
  if (!res.ok || !res.track) return fail(res.error ?? '收歌失败');
  return { ok: true, message: `已从曲库把《${res.track.title}》收进企划（花费 $${(res.cost ?? 0).toLocaleString()}，质 ${res.track.quality} / 钩 ${res.track.hook}）。` };
}

export function createLiveAlbumFromTourAction(d: GameState, tourId: string, opts: { title?: string } = {}): ActionResult & { projectId?: string } {
  const rng = stateRng(d);
  const res = createLiveAlbumProject(d, rng, tourId, opts);
  if (!res.ok || !res.project) return fail(res.error ?? '现场专辑制作失败');
  return { ok: true, message: `现场专辑企划《${res.project.title}》已制作完成（${res.project.tracks.length} 首曲目，制作费 $${(res.cost ?? 0).toLocaleString()}）。可在「制作企划 / 发行与打单」筹备发行。`, projectId: res.project.id };
}

export function expandReleaseRegionsAction(d: GameState, releaseId: string, regionIds: string[]): ActionResult {
  const rel = findReleaseById(d, releaseId);
  if (!rel) return fail('找不到发行品');
  if (rel.soldCatalog) return fail('曲库已出售，无法追加发行');
  const year = d.date.year;
  const cur = rel.overseasRegions ?? REGIONS.map((r) => r.id);
  const add = regionIds.filter((id) => REGIONS.some((r) => r.id === id) && !cur.includes(id));
  if (add.length === 0) return fail('所选地区已经发行过了');
  const total = add.reduce((t, id) => t + regionExpandCost(d, id, year), 0);
  if (d.label.cash < total) return fail(`现金不足：追加发行到 ${add.length} 个地区需要 $${total.toLocaleString()}`);
  d.label.cash -= total; d.label.totalCosts += total; rel.totalCost += total;
  rel.overseasRegions = [...cur, ...add];
  if (rel.launched) {
    rel.regionReleaseAbsWeek = { ...(rel.regionReleaseAbsWeek ?? {}) };
    for (const id of add) rel.regionReleaseAbsWeek[id] = d.date.absWeek;
  }
  const names = add.map((id) => regionName(id)).join('、');
  news(d, `📦 《${rel.title}》追加发行到 ${names}`, 'info', `补发铺货花费 $${total.toLocaleString()}：${rel.launched ? '从下周结算起' : '正式发行后'}，《${rel.title}》将在${names}上架，产生当地销量、流媒体与当地榜单成绩（首周加成按当地发行周重新计算）。`, 'player', '📦');
  return { ok: true, message: `已追加发行到：${names}（花费 $${total.toLocaleString()}）${rel.launched ? '，下周结算起生效' : ''}。` };
}

export function updateEraPlanAction(d: GameState, projectId: string, plan: Project['eraPlan']): void {
  const p = findProjectById(d, projectId);
  if (p) p.eraPlan = plan;
}

export function releaseSingleAction(d: GameState, projectId: string, trackId: string, cfg: ReleaseConfig): ActionResult & { releaseId?: string } {
  const rng = stateRng(d);
  const res = createSingleRelease(d, rng, projectId, trackId, cfg);
  if (!res.ok || !res.release) return fail(res.error ?? '发行失败');
  const rel = res.release;
  const project = findProjectById(d, projectId)!;
  const artist = findArtistById(d, project.artistId);
  const leadW = Math.max(0, (rel.scheduledLaunchAbsWeek ?? d.date.absWeek + 1) - d.date.absWeek - 1);
  const dateLbl = releaseDateText(d, rel);
  news(d, `📀 ${artist?.name ?? ''} 单曲《${rel.title}》整装待发`, 'info', `${rel.promotional ? '宣传单' : project.type !== 'single' ? (project.releaseId ? '后续单曲' : '先行单曲') : '单曲'}《${rel.title}》的发行方案已确定：${rel.salesPlan === 'wide' ? '全面首发' : rel.salesPlan === 'radio_first' ? '电台预热→择机上架' : '不发售商业单曲'}${rel.promotional ? ' · 宣传单（不占正式打单名额 / 不派台，靠单曲自身成绩自行入榜）' : ''}${rel.limited ? ' · 限量控货' : ''}${rel.webStore ? ' · 官网 D2C 上架' : ''}${rel.signedEdition ? ' · 签名版' : ''}${rel.limitedEdition ? ' · 限量编号版' : ''}。定档 ${dateLbl} 发行${leadW > 0 ? `（${leadW} 周后）` : '（下周）'}，上线前可改期。`, 'player', '📀');
  return { ok: true, message: `《${rel.title}》发行方案已确定！定档 ${dateLbl}`, releaseId: rel.id };
}

export function releaseAlbumAction(d: GameState, projectId: string, cfg: ReleaseConfig): ActionResult & { releaseId?: string } {
  const rng = stateRng(d);
  const res = createAlbumRelease(d, rng, projectId, cfg);
  if (!res.ok || !res.release) return fail(res.error ?? '发行失败');
  const rel = res.release;
  const project = findProjectById(d, projectId)!;
  const artist = d.artists.find((a) => a.id === project.artistId);
  const leadW = Math.max(0, (rel.scheduledLaunchAbsWeek ?? d.date.absWeek + 1) - d.date.absWeek - 1);
  const dateLbl = releaseDateText(d, rel);
  news(d, `💿 ${artist?.name ?? ''} 专辑《${rel.title}》整装待发`, 'info', `《${rel.title}》发行方案已确定：${rel.certMult && rel.certMult > 1 ? `${rel.certMult}CD 多碟规格 · ` : ''}${rel.webStore ? '官网 D2C · ' : ''}${rel.signedEdition ? '签名版 · ' : ''}${rel.limitedEdition ? '限量编号版 · ' : ''}定档 ${dateLbl} 正式发行${leadW > 0 ? `（提前 ${leadW} 周定档` : '（下周'}，上线前可改期）并进入打单期。`, 'player', '💿');
  return { ok: true, message: `《${rel.title}》专辑发行方案已确定！定档 ${dateLbl}`, releaseId: rel.id };
}

/** r61：量产 filler——为未发行的专辑 / EP 批量外包补录 N 首非主打曲目（立刻完成、便宜、质量偏低、不可打单） */
export function batchProduceFillerAction(d: GameState, projectId: string, count: number): ActionResult & { added?: number; cost?: number } {
  const rng = stateRng(d);
  const res = batchProduceFiller(d, rng, projectId, count);
  if (!res.ok) return fail(res.error ?? '量产 filler 失败');
  const p = d.projects.find((x) => x.id === projectId);
  if (p) {
    news(d, `🎼 《${p.title}》量产 ${res.added?.length ?? count} 首 filler`, 'info',
      `${res.message ?? ''} 提示：未扶正的 filler 不能作为单曲（先行曲 / 后续打单曲）发行，且会计入乐评 fillerRatio 惩罚并拉低专辑均质与整体性；专辑发行后它们仍可能自然翻红，或在专辑页付费「回炉重制」解锁单曲资格（每张专辑最多扶正 3 首）。`, 'player', '🎼');
  }
  return { ok: true, message: res.message, added: res.added?.length, cost: res.cost };
}

/** r62：回炉重制 filler——已发行专辑里的 raw filler 付费重新编曲补录（质量 / 抓耳 +7–13，上限 86），解锁单曲发行资格 */
export function reworkFillerAction(d: GameState, projectId: string, trackId: string): ActionResult & { cost?: number } {
  const rng = stateRng(d);
  const res = reworkFiller(d, rng, projectId, trackId);
  if (!res.ok) return fail(res.error ?? '回炉重制失败');
  const p = d.projects.find((x) => x.id === projectId);
  if (p && res.track) {
    news(d, `🎛️ filler 回炉重制：《${res.track.title}》解锁单曲资格`, 'good',
      `${res.message ?? ''} 原本只是专辑填充曲，现在可以在专辑页 / 曲目里把它作为后续单曲推出（每张专辑最多扶正 3 首 filler）。`, 'player', '🎛️');
  }
  return { ok: true, message: res.message, cost: res.cost };
}

export function releaseEditionAction(d: GameState, originalId: string, type: 'deluxe' | 'live' | 'anniversary' | 'repackage', cfg: ReleaseConfig): ActionResult & { releaseId?: string } {
  const rng = stateRng(d);
  const res = createEditionRelease(d, rng, originalId, type, cfg);
  if (!res.ok || !res.release) return fail(res.error ?? '特别版本创建失败');
  news(d, `✨ 特别版本《${res.release.title}》即将推出`, 'info', `特别版本已制作完成，定档 ${releaseDateText(d, res.release)} 发行（${res.release.certMult && res.release.certMult > 1 ? `${res.release.certMult}CD 双碟认证 · ` : ''}共收录原始曲目 + ${res.release.bonusTracks?.length ?? 0} 首附加曲目），发行后将带动原版专辑回温。`, 'player', '✨');
  return { ok: true, message: `《${res.release.title}》${res.release.editionLabel ?? '特别版本'}已就绪！`, releaseId: res.release.id };
}

/* =============================== r95：宣传单转正 / 终止打单 / 改期 =============================== */
export function promotePromoSingleAction(d: GameState, releaseId: string): ActionResult {
  const rel = findReleaseById(d, releaseId);
  if (!rel) return fail('找不到该单曲');
  const chk = canPromotePromoSingle(d, rel);
  if (!chk.ok) return fail(chk.reason ?? '暂不能转正');
  const artist = findArtistById(d, rel.artistId);
  const peak = rel.peakSingle ?? 0;
  rel.promotional = false;
  rel.promoTerminated = false;
  rel.heat = Math.min(100, (rel.heat ?? 0) + 8);
  rel.radioMomentum = Math.min(1.25, (rel.radioMomentum ?? 0) + 0.1);
  rel.salesBoost = { weeksLeft: 2, mult: 1.08, label: '宣传单转正扶持' };
  if (artist) {
    artist.history.singlesReleased += 1;
    const proj = rel.projectId ? findProjectById(d, rel.projectId) : undefined;
    if (rel.singleRole === 'pre' && proj && !proj.releaseId && proj.preSinglesReleased < 3) proj.preSinglesReleased += 1;
    const cyc = artist.promoCycle;
    const albumRel = proj && proj.releaseId ? findReleaseById(d, proj.releaseId) : undefined;
    if (proj && albumRel?.launched) {
      if (cyc && cyc.kind === 'album' && cyc.projectId === proj.id) {
        cyc.singlesReleased += 1;
        cyc.freshness = Math.min(100, cyc.freshness + 10);
      } else if (!cyc) {
        artist.promoCycle = { projectId: proj.id, anchorReleaseId: albumRel.id, title: albumRel.title, kind: 'album', startedAbsWeek: d.date.absWeek, weeksIn: 0, freshness: 88, singlesReleased: 1, preSingles: proj.preSinglesReleased ?? 0 };
      }
    } else if (!cyc) {
      artist.promoCycle = { projectId: rel.projectId || `comp:${rel.id}`, anchorReleaseId: rel.id, title: rel.title, kind: 'single', startedAbsWeek: d.date.absWeek, weeksIn: 1, freshness: 88, singlesReleased: 1, preSingles: 0 };
    } else if (cyc.kind === 'single' && cyc.anchorReleaseId === rel.id) {
      cyc.freshness = Math.min(100, cyc.freshness + 12);
      cyc.singlesReleased = Math.max(1, cyc.singlesReleased);
    }
    news(d, `✨ 宣传单《${rel.title}》转正为正式单曲！`, 'good', `《${rel.title}》此前作为宣传单，靠单曲自身销量与流媒体打进 Hot 100 最高 #${peak}（Top 40）；公司正式将其扶正为正式单曲：计入生涯单曲发行、解锁电台拍台/推广与打单期，热度 +8、电台 momentum +0.10，并获 2 周销量 +8% 转正扶持。`, 'player', '✨');
  }
  return ok(`《${rel.title}》已转正为正式单曲（Top 40 成绩获认可）；解锁电台推广与正式打单工具。`);
}

export function terminateSinglePromoAction(d: GameState, releaseId: string): ActionResult {
  const rel = findReleaseById(d, releaseId);
  if (!rel) return fail('找不到该单曲');
  const chk = canTerminateSinglePromo(d, rel);
  if (!chk.ok) return fail(chk.reason ?? '暂不能终止打单');
  const artist = findArtistById(d, rel.artistId);
  const age = Math.max(rel.weeksSinceRelease ?? 0, d.date.absWeek - rel.releaseAbsWeek);
  const peak = rel.peakSingle;
  rel.promotional = true;
  rel.promoTerminated = true;
  rel.campaign.auto = false;
  rel.campaign.levels = {};
  rel.radioDealWeeks = 0;
  if (artist) {
    artist.history.singlesReleased = Math.max(0, artist.history.singlesReleased - 1);
    const proj = rel.projectId ? findProjectById(d, rel.projectId) : undefined;
    const cyc = artist.promoCycle;
    if (proj && cyc && cyc.kind === 'album' && cyc.projectId === proj.id && rel.singleRole === 'promo') {
      cyc.singlesReleased = Math.max(0, cyc.singlesReleased - 1);
    }
    if (rel.singleRole === 'pre' && proj && !proj.releaseId) proj.preSinglesReleased = Math.max(0, (proj.preSinglesReleased ?? 0) - 1);
    news(d, `🛑 《${rel.title}》因成绩不佳终止打单`, 'drama', `《${rel.title}》发行 ${age} 周，最高仅${peak != null ? ` #${peak}` : '未上榜'}；公司决定立即终止打单、停止后续推广预算，并对外改称「宣传单」处理（不占正式打单名额，若日后靠自身成绩打进 Hot 100 Top 40 仍可转正）。乐迷论坛纷纷吐槽：成绩差就说是宣传单，纯属挽尊说法。`, 'player', '🛑');
  }
  return ok(`《${rel.title}》已终止打单并转为宣传单（不占正式打单名额 / 暂停推广；若日后打进 Top 40 仍可转正）。`);
}

export function rescheduleReleaseAction(d: GameState, releaseId: string, leadWeeks: number, weekday?: number): ActionResult & { dateLabel?: string } {
  const rel = findReleaseById(d, releaseId);
  if (!rel) return fail('找不到该作品');
  if (rel.launched) return fail('作品已正式上线，不能修改发行日期');
  if (!Number.isFinite(leadWeeks)) return fail('请输入有效的提前周数（0–26）');
  const lead = Math.max(0, Math.min(26, Math.round(leadWeeks)));
  const prep = Math.max(0, rel.prepWeeks ?? 0);
  if (lead < prep) return fail(`首批压片需提前 ${prep} 周攒货，最早只能定档在 ${prep} 周后`);
  rel.scheduledLaunchAbsWeek = d.date.absWeek + 1 + lead;
  rel.releaseWeekday = weekday != null && Number.isFinite(weekday) ? Math.max(0, Math.min(6, Math.round(weekday))) : (rel.releaseWeekday ?? defaultReleaseWeekday(d.date.year));
  const info = releaseDateInfo(d, rel.scheduledLaunchAbsWeek, rel.releaseWeekday);
  news(d, `📅 《${rel.title}》改档 ${info.label}`, 'info', `公司调整了《${rel.title}》的发行日期：改为 ${info.label}（${lead === 0 ? '下周' : `提前 ${lead} 周定档`}）正式发行。`, 'player', '📅');
  return { ok: true, message: `《${rel.title}》已改档至 ${info.label}`, dateLabel: info.label };
}

export function releaseCompilationAction(d: GameState, params: { kind: 'greatest' | 'label'; artistId?: string; picks: { projectId: string; trackId: string }[]; title?: string; cover?: Release['cover']; cfg?: ReleaseConfig }): ActionResult & { releaseId?: string } {
  const rng = stateRng(d);
  const res = createCompilationRelease(d, rng, params);
  if (!res.ok || !res.release) return fail(res.error ?? '合辑发行失败');
  news(d, `📀 ${params.kind === 'greatest' ? '精选集' : '厂牌合集'}《${res.release.title}》即将发行`, 'info', `共收录 ${res.release.compilation?.trackTitles.length ?? 0} 首曲目${res.release.certMult && res.release.certMult > 1 ? ` · ${res.release.certMult}CD 多碟规格` : ''}，将在下次推进周上架并冲击专辑榜。`, 'player', '📀');
  return { ok: true, message: `《${res.release.title}》已发行！`, releaseId: res.release.id };
}

/* ------------------------------- 发行后操盘 ------------------------------- */

export function applySpecialAction(d: GameState, releaseId: string, spId: SpecialId): SpecialResult {
  return applySpecial(d, releaseId, spId);
}
export function applyStuntAction(d: GameState, releaseId: string, id: string, goal?: 'balanced' | 'sales' | 'awareness'): StuntResult {
  return applyStunt(d, releaseId, id, goal ? { goal } : undefined);
}

/* ------------------------------- r57：银行贷款与授信 ------------------------------- */

export function takeLoanAction(d: GameState, amount: number, termWeeks: number): ActionResult {
  const res = takeLoan(d, amount, termWeeks);
  if (!res.ok || !res.loan || !res.quote) return fail(res.error ?? '贷款失败');
  const l = res.loan, q = res.quote;
  news(d, '🏦 银行发放贷款', 'info', `公司以获得授信额度借入 $${l.principal.toLocaleString()}：年利率 ${(l.annualRate * 100).toFixed(1)}%，${l.totalWeeks} 周等额本息，每周还款约 $${l.weeklyPayment.toLocaleString()}（最后一期约 $${q.lastPayment.toLocaleString()}），预计总利息 $${q.totalInterest.toLocaleString()}。`, 'player', '🏦');
  return ok(`贷款 $${l.principal.toLocaleString()} 已到账：年利率 ${(l.annualRate * 100).toFixed(1)}%，每周还 $${l.weeklyPayment.toLocaleString()}（共 ${l.totalWeeks} 周，预计总利息 $${q.totalInterest.toLocaleString()}）。`);
}

export function repayLoanAction(d: GameState): ActionResult {
  const res = repayLoan(d);
  if (!res.ok) return fail(res.error ?? '提前还清失败');
  news(d, '🏦 提前还清银行贷款', 'good', `公司提前还清银行贷款剩余本金 $${(res.paid ?? 0).toLocaleString()}（免违约金），后续约省下利息 $${(res.interestSaved ?? 0).toLocaleString()}。`, 'player', '🏦');
  return ok(`已提前还清贷款：支付剩余本金 $${(res.paid ?? 0).toLocaleString()}，省下后续利息约 $${(res.interestSaved ?? 0).toLocaleString()}。`);
}
export function putSingleOnSaleAction(d: GameState, releaseId: string, mode: 'full' | 'limited'): SpecialResult {
  return putSingleOnSale(d, releaseId, mode);
}
export function suspendSingleSaleAction(d: GameState, releaseId: string): SpecialResult {
  return suspendSingleSale(d, releaseId);
}
export function setSingleLimitedAction(d: GameState, releaseId: string, limited: boolean): SpecialResult {
  return setSingleLimitedMode(d, releaseId, limited);
}
export function startClubAction(d: GameState, releaseId: string): SpecialResult {
  return startClubCampaign(d, releaseId);
}
export function setCrossPromoAction(d: GameState, releaseId: string, targetKind: 'project' | 'release' | null, targetId?: string): SpecialResult {
  return setCrossPromo(d, releaseId, targetKind, targetId);
}
export function setReleaseChannelAction(d: GameState, releaseId: string, ch: ChannelId, level: 0 | 1 | 2 | 3): ActionResult {
  const res = setCampaignLevelManual(d, releaseId, ch, level);
  return res.ok ? ok() : fail(res.error ?? '设置失败');
}
export function setReleaseAutoCampaignAction(d: GameState, releaseId: string, auto: boolean): void {
  setCampaignAutoHelper(d, releaseId, auto);
}
export function updateReleaseOptionsAction(d: GameState, releaseId: string, patch: { webStore?: boolean; signedEdition?: boolean; limitedEdition?: boolean; distChannels?: string[]; prices?: Partial<Record<string, number>>; formats?: Release['formats'] }): ActionResult {
  const rel = findReleaseById(d, releaseId);
  if (!rel) return fail('找不到发行品');
  // r50：定价、格式、渠道与版本配置属于发行前企划内容——作品正式上线后全部锁定，不可再改价
  if (rel.launched) return fail('作品已经正式发行：定价、格式、渠道与版本配置在发行前已经锁定，发行后不可修改。促销可用特别企划里的「打折」或营销活动。');
  if (patch.webStore != null) rel.webStore = patch.webStore;
  if (patch.signedEdition != null) rel.signedEdition = patch.signedEdition;
  if (patch.limitedEdition != null) rel.limitedEdition = patch.limitedEdition;
  if (patch.distChannels) rel.distChannels = patch.distChannels;
  if (patch.prices) rel.prices = patch.prices as Release['prices'];
  if (patch.formats) rel.formats = patch.formats;
  return ok('已更新发行方案（仅限正式发行前；上线后定价与版本配置将锁定）。');
}

/** r50：取消已定档但尚未正式上线的发行企划（撤回未上线方案；已投入费用不退回；已正式上线不可取消） */
export function cancelScheduledReleaseAction(d: GameState, releaseId: string): ActionResult {
  const rel = d.releases.find((r) => r.id === releaseId);
  const title = rel?.title ?? '';
  const res = cancelScheduledRelease(d, releaseId);
  if (!res.ok) return fail(res.error ?? '取消定档企划失败');
  news(d, `🗑️ 已取消已定档发行企划《${title}》`, 'info', res.message ?? '', 'player', '🗑️');
  return ok(res.message);
}

/* ------------------------------- 巡演 / 周边 / 商务 / 曲库 / 电台 ------------------------------- */

export function startTourAction(d: GameState, params: Parameters<typeof createTour>[2]): ActionResult & { tourId?: string } {
  const rng = stateRng(d);
  // UI 传来的 productionLevel 可能在 1–10；校验
  const res = createTour(d, rng, params);
  if (!res.ok || !res.tour) return fail(res.error ?? '巡演创建失败');
  return { ok: true, message: `巡演「${res.tour.name}」已排定！`, tourId: res.tour.id };
}

export function cancelTourAction(d: GameState, tourId: string): ActionResult {
  const t = d.tours.find((x) => x.id === tourId);
  if (!t || (t.status !== 'rehearsal' && t.status !== 'active')) return fail('只能取消筹备中或进行中的巡演');
  const artist = findArtistById(d, t.artistId);
  const def = TOUR_TIERS[t.tier];
  const scale = dollarScale(d.date.year);
  const remaining = Math.max(0, t.totalDates - t.datesDone);
  const started = t.datesDone > 0;
  // 取消赔偿：未演场次的违约金 + 已售门票退票补偿 + 赞助商违约索赔
  const penalty = started ? Math.round(remaining * (def.prodCostBase * 0.45 + t.ticketPrice * def.capacity * 0.055) * scale + 12000 * scale) : Math.round(t.rehearsalCostPaid ?? 0);
  const sponsorClaim = t.sponsor ? Math.round(t.sponsor.upfront * 0.6) : 0;
  const totalPenalty = penalty + sponsorClaim;
  if (totalPenalty > 0) { d.label.cash -= totalPenalty; d.label.totalCosts += totalPenalty; t.totalCost += totalPenalty; t.companyProfit -= totalPenalty; }
  t.status = 'cancelled';
  if (artist) {
    if (artist.tourId === t.id) artist.tourId = null;
    artist.happiness = clamp(artist.happiness - (started ? 14 : 10), 0, 100);
    artist.fandomRep = clamp((artist.fandomRep ?? 55) - (started ? 6 : 4), 0, 100);
    artist.publicRep = clamp((artist.publicRep ?? 55) - (started ? 4 : 2), 0, 100);
    artist.cooldowns['lastTourEndAbs'] = d.date.absWeek;
  }
  const spNote = sponsorClaim > 0 ? `赞助商违约索赔 $${sponsorClaim.toLocaleString()}；` : '';
  news(d, `❌ 巡演「${t.name}」${started ? '中途' : ''}宣布取消`, 'bad', `${started ? `已完成的演出照常结算，剩余 ${remaining} 场全部取消：已购票歌迷将获得全额退款并追加补偿。` : '已购票的歌迷将获得全额退款。'}${totalPenalty > 0 ? `公司需支付违约金与退票补偿合计 $${totalPenalty.toLocaleString()}（${spNote}已从账户扣除）。` : ''}失望的粉丝在社交平台上表达了不满。`, 'player', '❌');
  return ok(`巡演已取消${totalPenalty > 0 ? `，支付违约金/补偿 $${totalPenalty.toLocaleString()}` : ''}（粉圈与公众口碑受损）。`);
}

export function startMerchAction(d: GameState, params: { artistId: string; productId: string; price: number; stock: number; limited: boolean; name?: string }): ActionResult {
  const res = createMerchLine(d, params);
  if (!res.ok) return fail(res.error ?? '周边创建失败');
  return ok(`周边《${res.line?.name}》已上架！`);
}

/** r63：为已上架的周边产品线补货（沿用剩余销售窗口；售罄暂停的产品线补货后恢复销售） */
export function restockMerchAction(d: GameState, lineId: string, qty: number): ActionResult {
  const res = restockMerch(d, lineId, qty);
  if (!res.ok) return fail(res.error ?? '补货失败');
  return ok(`已为《${res.line?.name ?? '周边'}》补货 ${(res.added ?? 0).toLocaleString()} 件，预付生产成本 $${(res.cost ?? 0).toLocaleString()}（剩余销售窗口 ${res.line?.weeksLeft ?? 0} 周）。`);
}

export function acceptBookingAction(d: GameState, offerId: string): ActionResult {
  const res = acceptBooking(d, offerId, false);
  return res.ok ? ok(res.message) : fail(res.error ?? '无法接下通告');
}
export function declineBookingAction(d: GameState, offerId: string): void {
  declineBooking(d, offerId);
}
export function acceptSyncAction(d: GameState, offerId: string): ActionResult {
  const res = applySyncOfferFn(d, offerId);
  return res.ok ? ok(res.message) : fail(res.error ?? '签约失败');
}
export function declineSyncAction(d: GameState, offerId: string): void {
  declineSyncOffer(d, offerId);
}
export function sellCatalogAction(d: GameState, artistId: string): ActionResult {
  const res = sellCatalog(d, artistId);
  return res.ok ? ok(res.message) : fail(res.error ?? '无法出售曲库');
}

/** r74：出售公司持有的词曲份额（publishingShare）：一次性获得 NPS × 倍数现金，此后该艺人词曲池分成归买方（母带仍归公司） */
export function sellPublishingAction(d: GameState, artistId: string): ActionResult {
  const res = sellPublishing(d, artistId);
  return res.ok ? ok(res.message ?? '词曲份额已售出') : fail(res.error ?? '无法出售词曲份额');
}

/** r75：发售实体收藏版本（彩胶 / 溅墨 / 画胶 / 卡带复兴 / RSD 限定）：先付制作费，再按收藏需求一次结算 */
export function dropCollectorEditionAction(d: GameState, releaseId: string, kind: 'color' | 'splatter' | 'picture' | 'cassette' | 'rsd', qty: number): ActionResult {
  const res = dropCollectorEdition(d, releaseId, kind, qty);
  if (!res.ok) return fail(res.error ?? '发售收藏版本失败');
  return ok(res.message ?? '收藏版本已发售');
}

/** r76：出售录制场的演唱会直播 / 影院演唱会电影（每轮巡演限一次） */
export function sellLivestreamAction(d: GameState, tourId: string, dealType: 'free_stream' | 'ticketed_stream' | 'cinema_film'): ActionResult {
  const res = sellLivestream(d, tourId, dealType);
  return res.ok ? ok(res.message ?? '直播/电影方案已售出') : fail(res.error ?? '无法出售直播/电影方案');
}

/** r77：签约并登台世界音乐节（压轴 / 次压轴 / 日间阵容）：一次性结算演出费分成，产生曝光与竞业半径条款 */
export function playFestivalAction(d: GameState, artistId: string, festivalId: string, slot: 'headliner' | 'sub' | 'undercard'): ActionResult {
  const res = playFestival(d, artistId, festivalId, slot);
  return res.ok ? ok(res.message ?? '已登上音乐节') : fail(res.error ?? '音乐节签约失败');
}
export function buyRadioGroupAction(d: GameState, offerId: string): ActionResult {
  const idx = d.radioMarket.offers.findIndex((o) => o.id === offerId);
  if (idx < 0) return fail('该收购邀约已过期');
  const offer = d.radioMarket.offers[idx];
  if (d.radioMarket.owned.some((o) => o.tier === offer.tier)) return fail('该档位的电台集团你已拥有一个，反垄断审查不允许再收购同档资产。');
  if (d.radioMarket.owned.length >= 3) return fail('最多持有 3 家电台集团。');
  if (d.label.cash < offer.price) return fail(`现金不足：收购需要 $${offer.price.toLocaleString()}`);
  d.label.cash -= offer.price; d.label.totalCosts += offer.price;
  d.radioMarket.owned.push({ id: offer.id, name: offer.name, tier: offer.tier, tierName: offer.tierName, price: offer.price, acquiredAbsWeek: d.date.absWeek, weeklyAdIncome: offer.weeklyAdIncome, format: offer.format, formatDesc: offer.formatDesc, likes: offer.likes, dislikes: offer.dislikes });
  d.radioMarket.offers.splice(idx, 1);
  d.label.fame = clamp(d.label.fame + (offer.tier === 2 ? 4 : offer.tier === 1 ? 2.5 : 1.2), 0, 100);
  news(d, `📡 ${d.label.name} 收购「${offer.name}」`, 'money', `公司以 $${offer.price.toLocaleString()} 完成对「${offer.name}」（${offer.tierName}）的收购。即日起旗下所有在宣作品的电台听众保底 +${(offer.tier + 1) * 6}%，并每周贡献约 $${offer.weeklyAdIncome.toLocaleString()} 广告净收入。`, 'player', '📡');
  return ok(`已收购「${offer.name}」！`);
}

/* ------------------------------- 员工 / 办公室 / 子厂牌 ------------------------------- */

export function refreshStaffCandidatesAction(d: GameState, focusRole?: RoleId): ActionResult {
  const cost = Math.round(1500 * dollarScale(d.date.year));
  d.label.cash -= cost; d.label.totalCosts += cost;
  const rng = stateRng(d);
  const list = generateStaffCandidates(d, rng, 4, focusRole ? [focusRole, ...(['manager', 'head', 'booking', 'live', 'promo', 'production', 'release', 'finance', 'ar', 'supply'].filter((r) => r !== focusRole) as RoleId[]).slice(0, 3)] : undefined);
  d.staffCandidates = list;
  return ok(`人才市场已刷新（花费 $${cost.toLocaleString()}）。`);
}

export function hireStaffAction(d: GameState, candidateId: string): ActionResult {
  const idx = d.staffCandidates.findIndex((c) => c.id === candidateId);
  if (idx < 0) return fail('候选人已不在名单中');
  const cand = d.staffCandidates[idx];
  const slots = officeDef(d.officeLevel).staffSlots;
  if (d.staff.length >= slots) return fail(`办公室工位已满（${slots} 个）。请先到「公司 → 办公室」升级办公室。`);
  if (d.label.cash < cand.fee) return fail(`现金不足：签约金需要 $${cand.fee.toLocaleString()}`);
  d.label.cash -= cand.fee; d.label.totalCosts += cand.fee;
  const member = staffToMember(cand, d.date.absWeek);
  if (member.role === 'manager') { member.capacity = 3; member.assignedArtistIds = []; }
  d.staff.push(member);
  d.staffCandidates.splice(idx, 1);
  news(d, `🧑‍💼 ${d.label.name} 迎来新同事：${member.name}`, 'staff', `${member.name} 以 ${'★'.repeat(member.skill)}${'☆'.repeat(5 - member.skill)} 的实力加入，出任${roleTitle(member.role)}。每周薪资 $${member.salary.toLocaleString()}。`, 'staff', '🧑‍💼');
  // r1021：新同事入职后，还在老板手里「手动经营」的艺人自动交给员工代管（留交接单待老板过目）
  const taken = takeoverAllManualArtists(d, 'hire');
  return ok(`${member.name} 已入职！${taken > 0 ? `已顺手把 ${taken} 位手动经营的艺人交给团队代管，交接单放在总览待你过目。` : ''}`);
}

function roleTitle(role: RoleId): string {
  return { manager: '经纪人', head: '厂牌主理人', booking: '商务经纪总监', live: '巡演与周边总监', promo: '宣传与电台总监', production: '制作与企划总监', release: '发行与企划总监', finance: '财务总监（CFO）', ar: 'A&R / 选秀总监', supply: '渠道与供应链总监' }[role] ?? role;
}

export function fireStaffAction(d: GameState, staffId: string): ActionResult {
  const idx = d.staff.findIndex((x) => x.id === staffId);
  if (idx < 0) return fail('找不到该员工');
  const st = d.staff[idx];
  if (st.role === 'manager' && (st.assignedArtistIds?.length ?? 0) > 0) {
    const bossCount = d.artists.filter((a) => !a.agentId).length;
    const remainingAgents = d.staff.find((x) => x.id !== staffId && x.role === 'manager' && (x.assignedArtistIds?.length ?? 0) < (x.capacity ?? 3));
    if (bossCount + st.assignedArtistIds!.length > BOSS_AGENT_CAP && !remainingAgents) {
      return fail('解雇该经纪人会导致部分艺人无人接管（老板最多直管 3 组）。请先雇佣其他经纪人。');
    }
    for (const id of st.assignedArtistIds!) {
      const a = d.artists.find((x) => x.id === id);
      if (!a) continue;
      const bossNow = d.artists.filter((x) => !x.agentId).length;
      if (bossNow < BOSS_AGENT_CAP) a.agentId = null;
      else if (remainingAgents) { a.agentId = remainingAgents.id; remainingAgents.assignedArtistIds = [...(remainingAgents.assignedArtistIds ?? []), a.id]; }
    }
  }
  if (st.role === 'head') for (const imp of d.imprints) if (imp.headStaffId === st.id) imp.headStaffId = null;
  const severance = st.salary * 2;
  d.label.cash -= severance; d.label.totalCosts += severance;
  d.staff.splice(idx, 1);
  news(d, `👋 ${st.name} 离开 ${d.label.name}`, 'staff', `公司支付了 $${severance.toLocaleString()} 的遣散费，${st.name} 不再担任${roleTitle(st.role)}一职。`, 'staff', '👋');
  return ok(`已解雇 ${st.name}（遣散费 $${severance.toLocaleString()}）。`);
}

export function toggleStaffEnabled(d: GameState, staffId: string, enabled: boolean): void {
  const st = d.staff.find((x) => x.id === staffId);
  if (st) st.enabled = enabled;
  // r1021：员工复岗 = 团队重新有人干活，还在手动经营的艺人交给团队代管
  if (st && enabled) takeoverAllManualArtists(d, 'enable');
}

/** r1021：老板在总览 / 艺人档案里点「已过目」，确认看过这份员工代管安排 */
export function markTakeoverSeenAction(d: GameState, artistId: string): ActionResult {
  const a = d.artists.find((x) => x.id === artistId);
  if (!a?.staffTakeover) return fail('这位艺人没有待过目的代管安排');
  markTakeoverSeen(d, artistId, true);
  return ok(`已过目：${a.name} 的员工安排已标记确认。`);
}

export function upgradeOfficeAction(d: GameState): ActionResult {
  const next = OFFICES[d.officeLevel + 1];
  if (!next) return fail('已经是最高等级的娱乐帝国了');
  const cost = upgradeCostFor(d);
  if (d.label.cash < cost) return fail(`现金不足：升级需要 $${cost.toLocaleString()}`);
  d.label.cash -= cost; d.label.totalCosts += cost;
  d.officeLevel += 1;
  news(d, `🏢 公司乔迁新址：${next.name}`, 'money', `斥资 $${cost.toLocaleString()} 升级办公室后，旗下可容纳 ${next.rosterCap} 组艺人、${next.staffSlots} 个员工工位，每周租金调整为约 $${Math.round(next.rentBase * dollarScale(d.date.year)).toLocaleString()}。${next.desc}`, 'player', '🏢');
  return ok(`已升级为「${next.name}」！`);
}

export function createImprintAction(d: GameState, params: { name: string; color: string; archetypeId: string; headCandidateId: string; focus?: Imprint['focus'] }): ActionResult {
  if (d.imprints.length >= 5) return fail('最多拥有 5 个厂牌（主厂牌 + 4 个子厂牌）');
  if (d.officeLevel < 1) return fail('需要先把办公室升级到「小型办公室」才能创立子厂牌');
  if (d.label.fame < 16) return fail('厂牌声望不足（需要 ≥ 16），业界还不太相信你能同时经营第二个厂牌');
  if (!params.name.trim()) return fail('请给子厂牌起个名字');
  const arch = IMPRINT_ARCHETYPES.find((x) => x.id === params.archetypeId) ?? IMPRINT_ARCHETYPES[0];
  if (arch.specialties.length > 2 && !['mix_dance_pop'].includes(arch.id)) return fail('定位流派过多');
  const idx = d.staffCandidates.findIndex((c) => c.id === params.headCandidateId && c.role === 'head');
  if (idx < 0) return fail('创立子厂牌需要一位主理人：请先在人才市场招募/刷新出一位「厂牌主理人」候选人');
  const cand = d.staffCandidates[idx];
  const slots = officeDef(d.officeLevel).staffSlots;
  if (d.staff.length >= slots) return fail(`员工工位已满（${slots} 个），主理人没有工位可坐。请先升级办公室或解雇其他员工。`);
  const scale = dollarScale(d.date.year);
  const launchCost = Math.round(((d.imprints.length === 1 ? 500000 : d.imprints.length === 2 ? 850000 : 1300000) * scale) / 1000) * 1000;
  const total = launchCost + cand.fee;
  if (d.label.cash < total) return fail(`现金不足：子厂牌启动费 $${launchCost.toLocaleString()} + 主理人签约金 $${cand.fee.toLocaleString()} = $${total.toLocaleString()}`);
  d.label.cash -= total; d.label.totalCosts += total;
  const head = staffToMember(cand, d.date.absWeek);
  const impId = `imp${d.seq++}`;
  head.imprintId = impId;
  d.staff.push(head);
  d.staffCandidates.splice(idx, 1);
  const imprint: Imprint = {
    id: impId, name: params.name.trim(), color: params.color, archetype: arch.name, desc: arch.desc, specialties: arch.specialties,
    isMain: false, createdYear: d.date.year, headStaffId: head.id, focus: params.focus ?? 'balanced',
  };
  d.imprints.push(imprint);
  ensureImprintAnnualPlanFor(d, imprint, d.date.year, 'label_created');
  news(d, `🎨 ${d.label.name} 创立全新子厂牌「${imprint.name}」`, 'good', `新厂牌定位为「${arch.name}」（${arch.specialties.map((g) => GENRE_MAP[g].name).join(' × ')}），由 ${'★'.repeat(head.skill)}${'☆'.repeat(5 - head.skill)} 的 ${head.name} 担任主理人。${arch.desc} 把主攻对应流派的艺人分配到该厂牌即可获得作品质量与发行加成。`, 'player', '🎨');
  return ok(`子厂牌「${imprint.name}」正式成立！主理人：${head.name}。`);
}

/** r99：取消子厂牌——旗下艺人 / 员工转回主厂牌，启动费不退还；主厂牌不可取消 */
export function cancelImprintAction(d: GameState, imprintId: string): ActionResult {
  const imp = d.imprints.find((i) => i.id === imprintId);
  if (!imp) return fail('找不到该厂牌');
  if (imp.isMain || d.imprints.length <= 1) return fail('主厂牌不能取消');
  const main = d.imprints.find((i) => i.isMain) ?? d.imprints[0];
  let moved = 0;
  for (const a of d.artists) {
    if ((a.imprintId ?? main.id) !== imp.id) continue;
    a.imprintId = main.id; moved += 1;
    // r1023：厂牌取消 → 艺人回到主厂牌，默认老板直管；老板可在艺人档案里再交给公司团队
    if (a.delegationPreset === 'imprint') applyDelegationPreset(d, a, 'boss');
  }
  for (const a of d.alumni) if (a.imprintId === imp.id) a.imprintId = main.id;
  for (const st of d.staff) if (st.imprintId === imp.id) st.imprintId = main.id;
  d.imprints = d.imprints.filter((i) => i.id !== imp.id);
  news(d, `🗑️ 子厂牌「${imp.name}」已取消`, 'info', `${imp.name} 正式停止运营，旗下 ${moved} 组艺人、员工与曲库事务全部转回主厂牌「${main.name}」；已支付的创立费与主理人签约金不退还。`, 'player', '🗑️');
  return ok(`子厂牌「${imp.name}」已取消，旗下 ${moved} 组艺人转回主厂牌「${main.name}」。`);
}

export function assignHeadToImprintAction(d: GameState, imprintId: string, staffId: string | null): ActionResult {
  const imp = d.imprints.find((i) => i.id === imprintId);
  if (!imp || imp.isMain) return fail('主厂牌由老板直接掌管');
  if (staffId) {
    const st = d.staff.find((x) => x.id === staffId && x.role === 'head');
    if (!st) return fail('找不到该主理人');
    for (const other of d.imprints) if (other.headStaffId === staffId) other.headStaffId = null;
    for (const s2 of d.staff) if (s2.role === 'head' && s2.imprintId) s2.imprintId = undefined;
    imp.headStaffId = staffId; st.imprintId = imprintId;
    // r1023：把厂牌交给主理人 = 旗下艺人默认转为厂牌全权（老板自定义保留的除外），并生成/刷新年度规划
    const main = d.imprints.find((i) => i.isMain) ?? d.imprints[0];
    for (const a of d.artists) {
      if (a.status !== 'active' || (a.imprintId ?? main?.id) !== imp.id) continue;
      if (a.delegationPreset === 'custom') { refreshImprintPlanRoster(d, imp, d.date.year, 'roster_change'); continue; }
      if (a.delegationPreset === 'boss' || !a.delegation) applyDelegationPreset(d, a, 'imprint');
    }
    const plan = refreshImprintPlanRoster(d, imp, d.date.year, 'roster_change') ?? ensureImprintAnnualPlanFor(d, imp, d.date.year, 'label_created');
    return ok(`${st.name} 现在负责「${imp.name}」；旗下艺人默认厂牌全权，${plan?.year ?? d.date.year} 年度规划已呈报过目。`);
  }
  imp.headStaffId = null;
  // 没有主理人：原本由厂牌全权的艺人回到老板直管
  const main2 = d.imprints.find((i) => i.isMain) ?? d.imprints[0];
  for (const a of d.artists) {
    if ((a.imprintId ?? main2?.id) === imp.id && a.delegationPreset === 'imprint') applyDelegationPreset(d, a, 'boss');
  }
  return ok(`「${imp.name}」暂由老板兼管（无主理人加成），原厂牌全权艺人已回到老板直管。`);
}

/* ------------------------------- 治疗与转型 ------------------------------- */

export function startTreatmentAction(d: GameState, artistId: string, treatmentId: string): ActionResult {
  const artist = d.artists.find((a) => a.id === artistId);
  const def = TREATMENT_MAP[treatmentId];
  if (!artist || !def) return fail('找不到艺人或治疗方案');
  if (artist.rehab) return fail('艺人已经在接受治疗/休养/服刑中');
  const hasTarget = (artist.conditions ?? []).some((c) => def.target.includes(c.id) && c.tone === 'bad');
  if (!hasTarget && treatmentId !== 'vacation') return fail(`该疗程针对：${def.target.map((id) => CONDITION_MAP[id]?.name ?? id).join('、')}——艺人目前没有对应状态。`);
  if (d.date.absWeek - (artist.cooldowns['lastRehabEnd'] ?? -999) < 0) return ok();
  const scale = dollarScale(d.date.year);
  const upfront = Math.round(def.upfrontCostBase * scale / 100) * 100;
  if (d.label.cash < upfront) return fail(`现金不足：${def.name} 首期费用需要 $${upfront.toLocaleString()}`);
  d.label.cash -= upfront; d.label.totalCosts += upfront;
  if (artist.booking) artist.booking = null;
  artist.rehab = { conditionId: def.target[0] ?? '', label: def.name, kind: def.kind, weeksLeft: def.weeks, totalWeeks: def.weeks, weeklyCost: Math.round(def.weeklyCostBase * scale), desc: def.desc };
  artist.happiness = clamp(artist.happiness + 2, 0, 100);
  news(d, `🏥 ${artist.name} 开始接受「${def.name}」`, 'info', `公司为 ${artist.name} 安排了${def.name}（${def.weeks} 周，首期费用 $${upfront.toLocaleString()}，每周另需约 $${artist.rehab.weeklyCost.toLocaleString()}）。治疗期间暂停所有通告与录音，${def.target.map((id) => CONDITION_MAP[id]?.name ?? id).join('、')}等状态将在疗程结束后显著改善。`, 'player', '🏥');
  return ok(`${artist.name} 已开始${def.name}（${def.weeks} 周）。`);
}

export function startReinventionAction(d: GameState, artistId: string, archetypeId: string, personaId?: string): ActionResult {
  const artist = d.artists.find((a) => a.id === artistId);
  const arch = REINVENTION_ARCHETYPES.find((x) => x.id === archetypeId);
  if (!artist || !arch) return fail('找不到艺人或转型方案');
  if (artist.reinvention && artist.reinvention.phase === 'preparing') return fail('TA 已经在筹备转型企划了');
  if (artist.rehab) return fail('艺人正在休养/治疗/服刑中，无法启动转型');
  if (artist.tourId) return fail('艺人已有巡演排期，先完成或取消巡演再转型');
  if (artist.genre === arch.targetGenre) return fail(`TA 现在就是${GENRE_MAP[arch.targetGenre].name}艺人，换一个方向吧`);
  if (artist.age > 44) return fail('艺人年龄偏大，市场不太接受此时大幅转型（可继续深耕现有风格）。');
  const scale = dollarScale(d.date.year);
  const cost = Math.round((arch.costBase + artist.fame * 1200) * scale / 500) * 500;
  if (d.label.cash < cost) return fail(`现金不足：转型企划需要 $${cost.toLocaleString()}`);
  d.label.cash -= cost; d.label.totalCosts += cost;
  artist.reinvention = {
    archetype: arch.name, targetGenre: arch.targetGenre, phase: 'preparing', weeksLeft: arch.weeks, startedAbsWeek: d.date.absWeek,
    costPaid: cost, fanRisk: 18, baselineReleaseCount: d.releases.filter((r) => r.artistId === artist.id && r.launched).length,
    targetPersona: personaId && personaId !== artist.persona ? personaId : undefined,
  };
  news(d, `🦋 ${artist.name} 启动「${arch.name}」转型企划`, 'info', `公司为 ${artist.name} 聘请造型、编舞与制作团队，筹备转向${GENRE_MAP[arch.targetGenre].name}风格（${arch.weeks} 周，花费 $${cost.toLocaleString()}）。${arch.reference} 转型有风险：老粉可能流失，首张转型作品若打进 Top 20 即宣告成功。${artist.reinvention.targetPersona ? ` 外形人设将同步切换为「${personaName(artist.reinvention.targetPersona)}」。` : ''}`, 'player', '🦋');
  return ok(`转型企划「${arch.name}」已启动，${arch.weeks} 周后完成形象切换。`);
}

/** 海外地区营销活动：按地区投放（小/中/大三档），临期提升该作品在当地销量并推高地区欢迎度 */
export function applyRegionMarketingAction(d: GameState, releaseId: string, regionId: string, level: number): ActionResult {
  const rel = findReleaseById(d, releaseId);
  const rd = regionDef(regionId);
  const artist = rel ? findArtistById(d, rel.artistId) : undefined;
  if (!rel || !rd || !artist) return fail('找不到作品或地区');
  const promoBlk = releasePromoBlocker(d, rel);
  if (promoBlk) return fail(promoBlk);
  if (level < 1 || level > 3) return fail('无效的投放档位');
  const def = REGION_MARKETING_LEVELS[level - 1];
  const opMk = d.regionOps?.[regionId];
  const mkDisc = opMk?.mode === 'branch' ? BRANCH_DEF.marketingDiscount : opMk?.mode === 'partner' ? PARTNER_DEF.marketingDiscount : 0;
  const cost = Math.round(regionMarketingCost(level, d.date.year) * (1 - mkDisc) / 100) * 100;
  if (d.label.cash < cost) return fail(`现金不足：${rd.name}${def.name}需要 $${cost.toLocaleString()}`);
  d.label.cash -= cost; d.label.totalCosts += cost;
  rel.regionMarketing = { ...(rel.regionMarketing ?? {}), [regionId]: { level, weeksLeft: def.weeks } };
  const curPop = artist.regionPop?.[regionId] ?? 0;
  const opPopBonus = opMk?.mode === 'branch' ? 3 : opMk?.mode === 'partner' ? 1.5 : 0;
  bumpRegionPop(artist, regionId, def.popGain * (curPop < 30 ? 1.25 : 1) + opPopBonus);
  if (regionId === 'japan' && artist.japanBaiqi != null) artist.japanBaiqi = clamp(artist.japanBaiqi + 1.2, 0, 100);
  artist.buzz = clamp((artist.buzz ?? 25) + 1.5, 0, 100);
  const taste = rd.tastes[rel.genre] ?? 0.62;
  const fitNote = taste >= 1.1 ? '当地听众对这类风格格外买账，反响热烈！' : taste <= 0.75 ? '不过当地对这个流派口味一般，效果打了折扣。' : '当地反响不错。';
  const year = d.date.year;
  const channelFlavor = year < 1960 ? '当地电台点播、唱片行海报与报纸乐评' : year < 1990 ? '全国性电台节目、电视打歌与连锁唱片店陈列' : year < 2010 ? '电视综艺、音乐杂志专访与户外大屏' : '流媒体平台首页、社交媒体话题与地标大屏';
  const msg = `${artist.name}《${rel.title}》在${rd.name}启动「${def.name}」（$${cost.toLocaleString()}）：${channelFlavor}全面铺开，${rd.name}欢迎度 +${def.popGain}（当前 ${Math.round(artist.regionPop?.[regionId] ?? 0)}），未来 ${def.weeks} 周当地销量预计提升 ${Math.round(def.boost * 100)}%。${fitNote}`;
  news(d, `${rd.flag} ${artist.name} 进军${rd.name}：启动「${def.name}」`, 'money', msg, 'player', rd.flag);
  return ok(`${rd.name}${def.name}已启动！未来 ${def.weeks} 周当地销量 +${Math.round(def.boost * 100)}%。`);
}


/** 当地合作企划：在地区欢迎度达到 30 后，与当地顶流歌手 / 厂牌 / 王牌节目合作，进一步打开市场 */
export function regionCollabAction(d: GameState, artistId: string, regionId: string, releaseId?: string): ActionResult {
  const artist = findArtistById(d, artistId);
  const rd = regionDef(regionId);
  if (!artist || !rd) return fail('找不到艺人或地区');
  if (artist.leftAbsWeek != null && !artist.mastersWithCompany) return fail('该艺人已离队且母带归艺人所有，无法再投入地区推广');
  const targetRel = releaseId ? findReleaseById(d, releaseId) : undefined;
  if (releaseId) {
    if (!targetRel || targetRel.artistId !== artist.id) return fail('找不到对应作品');
    const promoBlk = releasePromoBlocker(d, targetRel);
    if (promoBlk) return fail(promoBlk);
  }
  const pop = artist.regionPop?.[regionId] ?? 0;
  if (pop < 30) return fail(`在${rd.name}的欢迎度不足（需要 ≥ 30，当前 ${Math.round(pop)}）。先靠发片、地区营销或巡演把当地知名度打开。`);
  const key = `rc_${regionId}`;
  const last = artist.cooldowns?.[key];
  const opCollab = d.regionOps?.[regionId];
  const collabCd = opCollab?.mode === 'branch' ? BRANCH_DEF.collabCooldown : opCollab?.mode === 'partner' ? PARTNER_DEF.collabCooldown : 26;
  if (last != null && d.date.absWeek - last < collabCd) return fail(`刚与${rd.name}方面合作过，对方需要约 ${collabCd - (d.date.absWeek - last)} 周消化热度。`);
  const collabDisc = opCollab?.mode === 'branch' ? BRANCH_DEF.collabDiscount : opCollab?.mode === 'partner' ? PARTNER_DEF.collabDiscount : 0;
  const cost = Math.round(regionCollabCost(d.date.year) * (1 - collabDisc) / 100) * 100;
  if (d.label.cash < cost) return fail(`现金不足：当地合作企划需要 $${cost.toLocaleString()}`);
  d.label.cash -= cost; d.label.totalCosts += cost;
  artist.cooldowns = { ...(artist.cooldowns ?? {}), [key]: d.date.absWeek };
  const taste = regionTaste(regionId, artist.genre, d.date.year);
  const fitGain = taste >= 1.1 ? 4 : taste >= 0.85 ? 2 : -2;
  const opGain = opCollab?.mode === 'branch' ? 4 : opCollab?.mode === 'partner' ? 2 : 0;
  const gain = Math.max(4, 9 + fitGain) + opGain;
  bumpRegionPop(artist, regionId, gain);
  if (regionId === 'japan' && artist.japanBaiqi != null) artist.japanBaiqi = clamp(artist.japanBaiqi + 3, 0, 100);
  artist.buzz = clamp((artist.buzz ?? 25) + 9, 0, 100);
  artist.publicRep = clamp((artist.publicRep ?? 55) + (taste >= 0.8 ? 1 : -1), 0, 100);
  artist.fandomRep = clamp((artist.fandomRep ?? 55) + 0.5, 0, 100);
  artist.fatigue = clamp((artist.fatigue ?? 10) + 2, 0, 100);
  const rel = releaseId ? findReleaseById(d, releaseId) : targetRel;
  let boosted = '';
  if (rel && rel.artistId === artist.id) {
    rel.regionMarketing = { ...(rel.regionMarketing ?? {}), [regionId]: { level: 3, weeksLeft: 8 } };
    rel.heat = clamp(rel.heat + 5, 0, 100);
    boosted = `《${rel.title}》在${rd.name}获得为期 8 周的大型推广资源，当地销量预计大涨。`;
  }
  const y = d.date.year;
  const flavor = y < 1970 ? '与当地顶流歌手合作发行双语版单曲，并登上当地收视最高的音乐节目' : y < 1995 ? '与当地王牌厂牌联合发行特别版，并参加当地电视歌会' : y < 2015 ? '与当地当红歌手推出 Feat. 混音版，并做客当地王牌综艺与电台' : '与当地人气偶像推出联名单曲与 TikTok 挑战，并空降当地音乐节';
  const tasteNote = taste >= 1.1 ? `${rd.name}听众对这类风格格外买账，合作大获成功！` : taste >= 0.85 ? '合作反响稳健，当地知名度稳步提升。' : `不过当地对这种流派不算热衷，合作效果差强人意。`;
  const msg = `${artist.name} ${flavor}（花费 $${cost.toLocaleString()}）：${rd.name}欢迎度 +${gain}（当前 ${Math.round(artist.regionPop?.[regionId] ?? 0)}），话题度 +9。${tasteNote}${boosted}`;
  news(d, `${rd.flag} ${artist.name} 与${rd.name}当地顶流展开合作`, 'good', msg, 'player', rd.flag);
  return ok(`${rd.name}合作企划成功！欢迎度 +${gain}。${boosted}`);
}

const PARTNER_NAMES: Record<string, string[]> = {
  uk: ['Thames Coast Music', 'Albion Sound Group', 'Midnight Brit Records'],
  europe: ['Europa Klang GmbH', 'Continentale Musique', 'Nordic Wave Music'],
  japan: ['樱音 Creation', 'Tokyo Beat Works', '关西 Sound Partners'],
  korea: ['汉江 Entertainment', 'Seoul Sound Lab', 'K-Star Media'],
  latam: ['Sol Latino Música', 'Disco Caliente Group', 'Andes Music'],
  anz: ['Southern Cross Music', 'Kiwi Sound Collective', 'Pacific Records'],
};

/** 与当地公司合作：打开地区市场（销量 +40%、对方抽成 25%，营销/合作更省，需一次性签约费） */
export function openRegionPartnerAction(d: GameState, regionId: string): ActionResult {
  const rd = regionDef(regionId);
  if (!rd) return fail('找不到该地区');
  const cur = d.regionOps?.[regionId];
  if (cur?.mode === 'partner') return fail(`已经与${cur.name}合作中`);
  if (cur?.mode === 'branch') return fail('该地区已设有分公司，无需再找代理合作');
  const cost = regionPartnerCost(d.date.year);
  if (d.label.cash < cost) return fail(`现金不足：与${rd.name}当地公司合作需要签约费 $${cost.toLocaleString()}`);
  d.label.cash -= cost; d.label.totalCosts += cost;
  const names = PARTNER_NAMES[regionId] ?? ['Local Sound Group'];
  const partnerName = names[(d.seq + d.date.absWeek) % names.length];
  d.regionOps = { ...(d.regionOps ?? {}), [regionId]: { regionId, mode: 'partner', name: partnerName, sinceAbsWeek: d.date.absWeek, openedYear: d.date.year, invested: cost } };
  d.seq += 1;
  news(d, `${rd.flag} ${d.label.name}与${rd.name}当地公司「${partnerName}」达成合作`, 'money', `签约费 $${cost.toLocaleString()}：对方开放当地发行、电台与门店渠道。${rd.name}市场销量 +40%（对方抽成当地收入 25%），当地营销费用 -20%、当地合作企划费用 -35%。`, 'player', rd.flag);
  return ok(`${rd.name}当地合作已启动！合作方：${partnerName}（销量 +40%，营销费用 -20%）。`);
}

/** 开设当地分公司：需厂牌声望 ≥ 12 与启动资金，每周有固定开销；当地销量 +75%、收入全归公司，营销/合作/巡演全面加成 */
export function openRegionBranchAction(d: GameState, regionId: string): ActionResult {
  const rd = regionDef(regionId);
  if (!rd) return fail('找不到该地区');
  const cur = d.regionOps?.[regionId];
  if (cur?.mode === 'branch') return fail('该地区已经设有分公司');
  if (d.label.fame < BRANCH_DEF.minFame) return fail(`厂牌声望不足（需要 ≥ ${BRANCH_DEF.minFame}，当前 ${Math.round(d.label.fame)}）：先在海外打响名气再来开分公司。`);
  const cost = regionBranchCost(d.date.year);
  if (d.label.cash < cost) return fail(`现金不足：在${rd.name}开设分公司需要 $${cost.toLocaleString()}`);
  d.label.cash -= cost; d.label.totalCosts += cost;
  const branchName = `${rd.name}分公司`;
  d.regionOps = { ...(d.regionOps ?? {}), [regionId]: { regionId, mode: 'branch', name: branchName, sinceAbsWeek: d.date.absWeek, openedYear: d.date.year, invested: cost } };
  news(d, `${rd.flag} ${d.label.name}在${rd.name}设立分公司「${branchName}」`, 'good', `投资 $${cost.toLocaleString()}：当地销量 +75%、收入 100% 归公司；当地营销费用 -35%、合作企划费用 -50%、巡演号召力提升；每周固定运营开销 $${regionBranchWeeklyCost(d.date.year).toLocaleString()}，并持续培养当地欢迎度。`, 'player', rd.flag);
  return ok(`${rd.name}分公司正式成立！（每周开销 $${regionBranchWeeklyCost(d.date.year).toLocaleString()}）`);
}

/** 关闭当地合作 / 分公司 */
export function closeRegionOpAction(d: GameState, regionId: string): ActionResult {
  const cur = d.regionOps?.[regionId];
  if (!cur) return fail('该地区没有合作或分公司');
  delete d.regionOps![regionId];
  news(d, `📦 ${d.label.name}结束${regionName(regionId)}的「${cur.name}」`, 'info', cur.mode === 'branch' ? '分公司关闭，当地团队解散，相关加成与每周开销同时终止。' : '与当地公司的合作到期不再续约。', 'player', '📦');
  return ok(`已结束${regionName(regionId)}的${cur.mode === 'branch' ? '分公司' : '当地合作'}。`);
}

/* ------------------------------- 事件处理（带续约 payload 支持） ------------------------------- */

export function resolveEventChoiceAction(d: GameState, eventId: string, choiceId: string): { ok: boolean; error?: string; outcomeText?: string } {
  const ev = d.pendingEvents.find((e) => e.id === eventId);
  const choice = ev?.choices.find((c) => c.id === choiceId);
  const payload = choice ? (choice as unknown as { payload?: { renew?: ContractOffer } }).payload : undefined;
  const res = resolveEventChoice(d, eventId, choiceId, false);
  if (!res.ok) return res;
  if (payload?.renew && ev?.artistId) {
    const artist = d.artists.find((a) => a.id === ev.artistId);
    if (artist) {
      const t = payload.renew;
      artist.contract.endAbsWeek = Math.max(artist.contract.endAbsWeek, d.date.absWeek) + t.years * 52;
      artist.contract.advance = t.advance; artist.contract.recouped = 0; artist.contract.royalty = t.royalty;
      artist.contract.publishingShare = t.publishingShare; artist.contract.bookingShare = t.bookingShare; artist.contract.type = t.type; artist.contract.startYear = d.date.year;
      artist.contract.albumsRequired = t.albums ?? 0; artist.contract.albumsDelivered = 0; artist.contract.albumDeliveryReleaseIds = []; artist.contract.overdueNotified = false;
      // 续签后清除该艺人其他待处理的合约续约 / 欠专辑谈判事件，避免旧条件重复生效
      d.pendingEvents = d.pendingEvents.filter((e) => !(e.artistId === artist.id && (e.defId === 'contract_renewal' || e.defId === 'contract_album_overdue')));
      news(d, `📝 ${artist.name} 续约完成（${t.years} 年）`, 'good', `预付金 $${t.advance.toLocaleString()}，艺人版税 ${(t.royalty * 100).toFixed(1)}%${(t.albums ?? 0) > 0 ? `，新合约专辑承诺 ${t.albums} 张` : ''}。`, 'player', '📝');
    }
  }
  const optNote = (choice as unknown as { payload?: { leaveAfterWeeks?: number } })?.payload?.leaveAfterWeeks;
  void optNote;
  return res;
}

export { REGIONS, REGION_MARKETING_LEVELS, regionMarketingCost, regionName, topTastes, TOUR_TIERS, tourTierAvailable, suggestedTicketPrice, projectWeeklyCost, PARTNER_DEF, BRANCH_DEF, regionPartnerCost, regionBranchCost, regionBranchWeeklyCost, japanBaiqiOf, projectWeeks, defaultTrackCount, producerFee, canRunMerch, MERCH_MAP, canSellCatalog, canCreateEdition, canCreateGreatestHits, canCreateLabelComp, specialAvailable, specialCost, SPECIAL_MAP, albumModeFor, eraForYear, APPROACHES, THEMES, STUDIO_TIERS, salaryFor, feeFor, staffSlotsUsed };


/** 冲榜 Maxi Remix（追加混音版本打进俱乐部/电台/榜单，不算返工）与单曲返工（Feat. 2000+ / 重拍 MV 1981+ / 全面返工）：全部成绩并入原版 */
export function reworkSingleAction(d: GameState, releaseId: string, mode: 'remix' | 'feat' | 'mv' | 'full' = 'full'): ActionResult {
  const rel = findReleaseById(d, releaseId);
  if (!rel || rel.kind !== 'single') return fail('只有单曲可以做 Maxi Remix / 返工');
  if (!rel.launched) return fail('作品尚未发行，无法做 Maxi Remix / 返工');
  if (rel.soldCatalog) return fail('曲库已出售，无法再做 Maxi Remix / 返工');
  // r57：公司持有母带的离队艺人（全约 / 唱片约）仍可返工其旧作；母带归艺人的离队艺人不行
  const artist = findArtistById(d, rel.artistId);
  if (!artist) return fail('找不到艺人');
  if (artist.leftAbsWeek != null && !artist.mastersWithCompany) return fail('该艺人已离队且母带归艺人所有，公司无权再返工其作品');
  const promoBlk = releasePromoBlocker(d, rel);
  if (promoBlk) return fail(promoBlk);
  if (mode === 'remix' && d.date.year < 1978) return fail('Maxi Remix 冲榜盘（追加混音版本）从 1978 年前后才开始流行（当前年份尚早）');
  if (mode === 'feat' && d.date.year < 2000) return fail('找人 Feat. 重录是 2000 年代（00s）才流行起来的玩法（2000 年起可用）');
  if (mode === 'mv' && d.date.year < 1981) return fail('重拍 MV 要等音乐录影带时代（1981 年起）');
  const age = d.date.absWeek - rel.releaseAbsWeek;
  if (age > 20) return fail('发行超过 20 周的单曲已进入长尾，再做 Maxi Remix / 返工意义不大（建议改发新作）');
  if ((rel.versions?.length ?? 0) >= 3) return fail('这张单曲已经追加/返工 3 个版本，再改也难救（建议止损或发新作）');
  const scale = dollarScale(d.date.year);
  const isMaxi = mode === 'remix';
  const cfg = {
    remix: { name: 'Maxi Remix 冲榜盘', base: 18000, q: 2, h: 3, heat: 6, radio: 0.04, buzz: 4, sales: 1.1, stream: 1.12, note: '追加 Extended / Club / Dub / Radio Edit 等混音版本并做俱乐部与电台冲榜推广' },
    feat: { name: '加 Feat. 重录', base: 32000, q: 3, h: 4, heat: 9, radio: 0.06, buzz: 9, sales: 1.16, stream: 1.15, note: '邀请合作歌手加入新版本' },
    mv: { name: '重拍 MV', base: 45000, q: 1, h: 1, heat: 12, radio: 0.02, buzz: 7, sales: 1.1, stream: 1.25, note: '重新拍摄官方 MV 并投放视频平台' },
    full: { name: '全面返工', base: 60000, q: 5, h: 5, heat: 10, radio: 0.07, buzz: 7, sales: 1.22, stream: 1.14, note: '换制作人重编曲、重录并重做宣传物料' },
  }[mode];
  const cost = Math.round(cfg.base * scale / 100) * 100;
  if (d.label.cash < cost) return fail(`现金不足：${cfg.name}需要 $${cost.toLocaleString()}`);
  d.label.cash -= cost; d.label.totalCosts += cost;
  rel.totalCost += cost;
  const project = findProjectById(d, rel.projectId);
  const track = project?.tracks.find((t) => t.id === rel.trackIds[0]);
  if (track) {
    track.quality = Math.round(clamp(track.quality + cfg.q, 10, 99));
    track.hook = Math.round(clamp(track.hook + cfg.h, 10, 99));
    track.note = `${track.note ?? ''}（${isMaxi ? 'Maxi Remix 冲榜版' : `${cfg.name}返工`}）`;
  }
  rel.heat = clamp(rel.heat + cfg.heat, 0, 100);
  rel.radioMomentum = clamp(rel.radioMomentum + cfg.radio, 0, 1.25);
  artist.buzz = clamp((artist.buzz ?? 25) + cfg.buzz, 0, 100);
  artist.energy = clamp(artist.energy - 6, 0, 100);
  artist.stress = clamp(artist.stress + 4, 0, 100);
  if (artist.promoCycle && artist.promoCycle.anchorReleaseId === rel.id) artist.promoCycle.freshness = clamp(artist.promoCycle.freshness + 22, 0, 100);
  else if (artist.promoCycle) artist.promoCycle.freshness = clamp(artist.promoCycle.freshness + 10, 0, 100);
  const boosted = rel.salesBoost && (rel.salesBoost.weeksLeft ?? 0) > 0;
  rel.salesBoost = { weeksLeft: 2, mult: Math.max(boosted ? rel.salesBoost?.mult ?? 1 : 1, cfg.sales), label: isMaxi ? 'Maxi Remix 冲榜热度' : `${cfg.name}返工热度` };
  rel.viralBoost = { weeksLeft: 2, streamMult: Math.max(rel.viralBoost ? rel.viralBoost.streamMult : 1, cfg.stream), heatBoost: Math.max(rel.viralBoost ? rel.viralBoost.heatBoost : 0, 2), label: cfg.name };
  rel.versions = [...(rel.versions ?? []), { absWeek: d.date.absWeek, year: d.date.year, week: d.date.week, type: mode, label: isMaxi ? 'Maxi Remix 冲榜盘（并入原版）' : `${cfg.name}（并入原版）`, cost, note: `质量 +${cfg.q} · 抓耳 +${cfg.h} · ${cfg.note}` }];
  if (isMaxi) {
    news(d, `💿 ${artist.name}《${rel.title}》Maxi Remix 冲榜盘上线（并入原版）`, 'info', `公司追加投入 $${cost.toLocaleString()} 为单曲制作并发行 Maxi Remix 冲榜盘：${cfg.note}，曲目质量 +${cfg.q}、抓耳 +${cfg.h}，热度 +${cfg.heat}、电台 momentum 回升，未来两周销量与流媒体获得冲榜加成；Maxi Remix 不算返工，所有成绩继续计入原版。`, 'player', '💿');
    return ok(`《${rel.title}》已发行 Maxi Remix 冲榜盘（花费 $${cost.toLocaleString()}）：追加混音版本，质量 +${cfg.q}、抓耳 +${cfg.h}，热度 +${cfg.heat}，未来两周获得冲榜加成！`);
  }
  news(d, `🛠️ ${artist.name}《${rel.title}》${cfg.name}上线（并入原版）`, 'info', `公司追加投入 $${cost.toLocaleString()} 对单曲进行${cfg.name}：${cfg.note}，曲目质量 +${cfg.q}、抓耳 +${cfg.h}，热度与电台 momentum 回升，未来两周销量与流媒体获得返工加成；所有成绩继续计入原版。`, 'player', '🛠️');
  return ok(`《${rel.title}》已完成${cfg.name}（花费 $${cost.toLocaleString()}）：质量 +${cfg.q}、抓耳 +${cfg.h}，热度 +${cfg.heat}，未来两周获得返工加成！`);
}

/** 并购部：收购对手厂牌 / 独立厂牌 / 曲库版权公司 / 电台公司（继承曲库版权收入、自有/友好电台、艺人合约） */
export function acquireTargetAction(d: GameState, targetId: string): ActionResult {
  const res = acquireTarget(d, targetId);
  return res.ok ? ok(res.message) : fail(res.error ?? '收购失败');
}


/** 自定义已发行作品的标题与封面（公司名/艺人名/作品名/封面均可自定义） */
export function updateReleaseMetaAction(d: GameState, releaseId: string, patch: { title?: string; cover?: any }): ActionResult {
  const rel = findReleaseById(d, releaseId);
  if (!rel) return fail('找不到作品');
  if (patch.title && patch.title.trim()) {
    const old = rel.title;
    rel.title = patch.title.trim().slice(0, 30);
    const project = findProjectById(d, rel.projectId);
    const track = project?.tracks.find((t) => t.id === rel.trackIds[0]);
    if (rel.kind === 'single' && track) {
      track.title = rel.title;
      // r48：单曲作品页改名时同步企划标题与预录 Remix 版标题，保持「企划标题 = 主曲目名 = 发行标题」统一
      if (project && project.type === 'single') {
        project.title = rel.title;
        if (project.bundledRemix) project.bundledRemix.title = `${rel.title} (${project.bundledRemix.remixStyle ?? 'Remix'})`;
      }
    }
    if (rel.kind === 'album' && project && project.releaseId === rel.id && !rel.editionType && !rel.compilation) project.title = rel.title;
    if (old !== rel.title) news(d, `✏️ 作品正式定名《${rel.title}》`, 'info', `原名《${old}》已由老板更名为《${rel.title}》。`, 'player', '✏️');
  }
  if (patch.cover) {
    rel.cover = patch.cover;
    // r1022-C：已发行作品换封面时同步回制作企划，避免 Studio 项目卡片 / 后续再版仍显示旧封面
    const proj = rel.projectId ? findProjectById(d, rel.projectId) : undefined;
    if (proj && !rel.editionType && !rel.compilation && (!proj.releaseId || proj.releaseId === rel.id)) proj.cover = patch.cover;
  }
  return ok('作品信息已更新。');
}

/** r1022-C：修改制作企划封面（发行前即可改，不必等到发行；已定档/已发行时同步对应作品封面） */
export function updateProjectCoverAction(d: GameState, projectId: string, cover: any): ActionResult {
  const proj = findProjectById(d, projectId);
  if (!proj) return fail('找不到企划');
  if (!cover) return fail('缺少封面数据');
  proj.cover = cover;
  const rel = proj.releaseId ? findReleaseById(d, proj.releaseId) : undefined;
  if (rel && !rel.editionType && !rel.compilation) rel.cover = cover;
  else if (proj.type === 'single') {
    const tr = proj.tracks[0];
    const srel = tr ? d.releases.find((r) => r.projectId === proj.id && r.kind === 'single' && r.trackIds.includes(tr.id)) : undefined;
    if (srel && !srel.editionType) srel.cover = cover;
  }
  return ok('企划封面已更新。');
}


/* ------------------------------- 巡演 2.0 操作 ------------------------------- */

/** 巡演中动态调整票价（记录调价历史；涨价过猛伤粉圈口碑，降价促销拉话题） */
export function tourAdjustPriceAction(d: GameState, tourId: string, newPrice: number): ActionResult {
  const t = d.tours.find((x) => x.id === tourId);
  if (!t || (t.status !== 'rehearsal' && t.status !== 'active')) return fail('只能对筹备中或进行中的巡演调价');
  const price = Math.round(Math.max(1, Math.min(t.suggestedPrice * 3, newPrice)));
  const old = t.ticketPrice;
  if (price === old) return fail('票价没有变化');
  const artist = findArtistById(d, t.artistId);
  t.ticketPrice = price;
  (t.ticketHistory ??= []).push({ absWeek: d.date.absWeek, price });
  if (t.ticketHistory.length > 60) t.ticketHistory.shift();
  if (artist) {
    if (price > old * 1.15) {
      artist.fandomRep = clamp((artist.fandomRep ?? 55) - 0.8, 0, 100);
      artist.buzz = clamp((artist.buzz ?? 25) + 1.2, 0, 100);
      news(d, `💸 ${artist.name}「${t.name}」临时涨价引粉丝不满`, 'info', `票价由 $${old} 上调至 $${price}（建议价 $${t.suggestedPrice}）：粉圈口碑 -0.8，话题度 +1.2；接下来上座率会随票价走高而承压。`, 'player', '💸');
    } else if (price < old * 0.85) {
      artist.fandomRep = clamp((artist.fandomRep ?? 55) + 0.5, 0, 100);
      artist.buzz = clamp((artist.buzz ?? 25) + 2.5, 0, 100);
    }
  }
  return ok(`票价已调整为 $${price}（原价 $${old}，建议价 $${t.suggestedPrice}）：本周起按新票价结算上座与票房。`);
}

/** 更改演出姿态（全开麦 / 半开麦 / 假唱 / 划水），下一场起生效 */
export function tourSetVocalModeAction(d: GameState, tourId: string, mode: 'live' | 'half' | 'lipsync' | 'slack'): ActionResult {
  const t = d.tours.find((x) => x.id === tourId);
  if (!t || (t.status !== 'rehearsal' && t.status !== 'active')) return fail('只能调整筹备中或进行中的巡演');
  if (!VOCAL_MODE_LIST.includes(mode)) return fail('未知的演出姿态');
  const old = t.vocalMode ?? 'live';
  if (old === mode) return fail('演出姿态没有变化');
  t.vocalMode = mode;
  const vm = VOCAL_MODES[mode];
  const artist = findArtistById(d, t.artistId);
  news(d, `${vm.icon} ${artist?.name ?? '艺人'}「${t.name}」改为${vm.name}`, mode === 'live' ? 'good' : 'info', `演出姿态由「${VOCAL_MODES[old].name}」调整为「${vm.name}」：${vm.desc}`, 'player', vm.icon);
  return ok(`演出姿态已改为「${vm.name}」：${vm.desc}`);
}

/** 给尚未开演的巡演签赞助商（预付金立即到账；口碑不达标或翻车会被撤资索赔） */
export function tourSignSponsorAction(d: GameState, tourId: string, sponsorId: string): ActionResult {
  const t = d.tours.find((x) => x.id === tourId);
  if (!t || (t.status !== 'rehearsal' && t.status !== 'active')) return fail('只能为筹备中或进行中的巡演签赞助');
  if (t.sponsor) return fail('该巡演已有赞助商，需先等合约结束或撤资');
  const sp = tourSponsorById(sponsorId, d.date.year);
  if (!sp) return fail('找不到该赞助商');
  const artist = findArtistById(d, t.artistId);
  if (sponsorId === 'lux' && (artist?.fame ?? 0) < 60) return fail('奢侈品集团要求艺人知名度 ≥ 60');
  if (sponsorId === 'auto' && (artist?.fame ?? 0) < 45) return fail('汽车/科技冠名要求艺人知名度 ≥ 45');
  t.sponsor = sp;
  d.label.cash += sp.upfront; d.label.totalRevenue += sp.upfront;
  t.companyRevenue += sp.upfront; t.companyProfit += sp.upfront;
  news(d, `🤝 ${artist?.name ?? '艺人'}「${t.name}」签下赞助商「${sp.name}」`, 'money', `赞助合约：预付 $${sp.upfront.toLocaleString()}，每场固定 $${sp.perShow.toLocaleString()} + 口碑 ≥${sp.minRating} 分奖励 $${sp.bonusPerShow.toLocaleString()}。若假唱被抓或实时口碑崩盘，赞助商可撤资并索赔。`, 'player', sp.icon);
  return ok(`已签下「${sp.name}」：预付 $${sp.upfront.toLocaleString()} 已到账，每场赞助 $${sp.perShow.toLocaleString()}。`);
}

/** 选定巡演录制场次与影像制作档位（供后续衍生现场 DVD；质量看被录制那一场的真实现场记录） */
export function tourRecordShowAction(d: GameState, tourId: string, dateIndex: number, dvdTier: number): ActionResult {
  const t = d.tours.find((x) => x.id === tourId);
  if (!t || t.status === 'cancelled') return fail('找不到可录制的巡演');
  const idx = Math.max(0, Math.min(t.totalDates - 1, Math.round(dateIndex)));
  t.recorded = true; t.recordedShowIndex = idx; t.dvdTier = clamp(Math.round(dvdTier), 1, 3);
  const venue = t.venues?.[idx] ?? `第 ${idx + 1} 场`;
  return ok(`已选定第 ${idx + 1} 场（${venue}）为录制场，影像制作档位 ${t.dvdTier} 档。巡演结束后可在巡演页衍生发行现场 DVD。`);
}


/* ------------------------------- 作品扩展操作（MV / Remaster / 纪念版 / 混音专辑 / 影像作品） ------------------------------- */

export function releaseLyricVideoAction(d: GameState, releaseId: string, tier: number): ActionResult {
  const res = releaseLyricVideo(d, stateRng(d), releaseId, tier);
  return res.ok ? ok(res.message ?? '歌词版先导已上线') : fail(res.error ?? '发行失败');
}

export function releaseOfficialMvAction(d: GameState, releaseId: string, tier: number, style?: string): ActionResult {
  const res = releaseOfficialMv(d, stateRng(d), releaseId, tier, style);
  return res.ok ? ok(res.message ?? '正式 MV 已上线') : fail(res.error ?? '发行失败');
}

/** 专辑曲目 MV 拍摄 / 补拍（选择曲目、风格与预算档位） */
export function shootTrackMvAction(d: GameState, releaseId: string, trackId: string, tier: number, style?: string): ActionResult {
  const res = shootTrackMv(d, stateRng(d), releaseId, trackId, tier, style);
  return res.ok ? ok(res.message ?? 'MV 已上线') : fail(res.error ?? 'MV 拍摄失败');
}

/** 设置压片计划：首批量（发行前）与自动补货倍数（随时） */
export function setPressingPlanAction(d: GameState, releaseId: string, opts: { initialQty?: number | null; reorderMult?: number | null }): ActionResult {
  const res = setPressingPlan(d, releaseId, opts);
  return res.ok ? ok(res.message ?? '压片计划已更新') : fail(res.error ?? '更新失败');
}

export function remasterReleaseAction(d: GameState, releaseId: string): ActionResult {
  const res = remasterRelease(d, stateRng(d), releaseId);
  return res.ok ? ok(res.message ?? 'Remaster 已完成') : fail(res.error ?? '制作失败');
}

export function anniversaryReleaseAction(d: GameState, releaseId: string, focus?: 'demos' | 'remixes' | 'live' | 'all'): ActionResult {
  const res = anniversaryRelease(d, stateRng(d), releaseId, focus);
  return res.ok ? ok(res.message ?? '纪念版已推出') : fail(res.error ?? '制作失败');
}

export function releaseRemixAlbumAction(d: GameState, originalId: string, title?: string): ActionResult & { releaseId?: string } {
  const res = releaseRemixAlbum(d, stateRng(d), originalId, title);
  return res.ok ? { ok: true, message: res.message, releaseId: res.releaseId } : fail(res.error ?? '制作失败');
}

export function releaseTourDvdAction(d: GameState, tourId: string, opts: { title?: string; tier?: number; extras?: string[]; cfg?: ReleaseConfig } = {}): ActionResult & { releaseId?: string } {
  const res = releaseTourDvd(d, stateRng(d), tourId, opts);
  return res.ok ? { ok: true, message: res.message, releaseId: res.releaseId } : fail(res.error ?? '制作失败');
}

export function releaseVideoWorkAction(d: GameState, artistId: string, vtype: 'mv_collection' | 'documentary' | 'live_film', opts: { title?: string; tier?: number; extras?: string[]; cfg?: ReleaseConfig } = {}): ActionResult & { releaseId?: string } {
  const res = releaseVideoWork(d, stateRng(d), artistId, vtype, opts);
  return res.ok ? { ok: true, message: res.message, releaseId: res.releaseId } : fail(res.error ?? '制作失败');
}


/* ------------------------------- 全品类折扣 / 制作分账操作 ------------------------------- */

export function startDiscountAction(d: GameState, opts: StartDiscountOpts): ActionResult {
  const res = startDiscount(d, opts);
  return res.ok ? ok(res.message ?? '折扣已启动') : fail(res.error ?? '折扣启动失败');
}

export function setProjectCreditAction(d: GameState, projectId: string, patch: CreditPatch): ActionResult {
  const res = setProjectCredit(d, projectId, patch);
  return res.ok ? ok(res.message ?? '分账已更新') : fail(res.error ?? '分账更新失败');
}


/* ------------------------------- 公司深化 / 艺人与视觉 操作 ------------------------------- */

export function upgradeManufacturingAction(d: GameState): ActionResult {
  const res = upgradeManufacturing(d);
  return res.ok ? ok(res.message ?? '全球制造网络已升级') : fail(res.error ?? '升级失败');
}

/* ------------------------------- 市场打法与档期正面对撞（r40） ------------------------------- */
export function applyMarketPlayAction(d: GameState, releaseId: string, playId: string): ActionResult {
  const res = applyMarketPlay(d, releaseId, playId);
  return res.ok ? ok(res.message ?? '市场打法已启动') : fail(res.error ?? '市场打法启动失败');
}

/* ------------------------------- 美国单曲拍台（r42） ------------------------------- */
export function scheduleUsRadioVisitAction(d: GameState, releaseId: string, tier: RadioVisitTier): ActionResult {
  const rel = findReleaseById(d, releaseId);
  if (rel?.promotional) return fail('宣传单 / 已终止打单的单曲不派台（radio add）：可等它靠自身成绩打进 Top 40 转正后再正式派台。');
  const res = scheduleUsRadioVisit(d, releaseId, tier);
  return res.ok ? ok(res.message ?? '拍台已预约：推进一周后结算拍台行程与逐台表现') : fail(res.error ?? '拍台预约失败');
}

/** r71：开启 / 停止电台发酵计划（持续打点，按周在推进周计入宣传成本） */
export function setRadioFermentPlanAction(d: GameState, releaseId: string, on: boolean): ActionResult {
  const rel = findReleaseById(d, releaseId);
  if (on && rel?.promotional) return fail('宣传单 / 已终止打单的单曲不参与付费电台发酵：先靠自身销量与流媒体冲榜，打进 Top 40 转正后再投电台。');
  const res = setRadioFermentPlan(d, releaseId, on);
  return res.ok ? ok(res.message ?? '电台发酵计划已更新') : fail(res.error ?? '电台发酵计划操作失败');
}

/** r72：直接买电台（现金买播 / Payola）——买通单台或打包，巨款 + 极高曝光/口碑风险 */
export function buyRadioStationsAction(d: GameState, releaseId: string, target: { packageId?: RadioBuyPackage; stationId?: string }): ActionResult {
  const rel0 = findReleaseById(d, releaseId);
  if (rel0?.promotional) return fail('宣传单 / 已终止打单的单曲不买播冲电台：可等它靠自身成绩打进 Top 40 转正后再考虑。');
  try {
    const rng = stateRng(d);
    let res: RadioBuyResult;
    if (target?.packageId) res = buyRadioPackage(d, rng, releaseId, target.packageId);
    else if (target?.stationId) res = buyRadioStations(d, rng, releaseId, [target.stationId]);
    else return fail('未选择要买通的电台或打包');
    if (!res.ok) return fail(res.error ?? '买播失败');
    if (res.caught) return fail(res.message ?? '买播被媒体曝光，丑闻已生效');
    return ok(res.message ?? '买播已生效（灰色操作：花费巨大且随时可能反噬）');
  } catch (e) {
    return fail(e instanceof Error ? e.message : '买播失败');
  }
}

export function startIdolShowAction(d: GameState, budgetLevel: number): ActionResult {
  const res = startIdolShow(d, stateRng(d), budgetLevel);
  return res.ok ? ok(res.message ?? '选秀已启动') : fail(res.error ?? '选秀启动失败');
}

export function dueDiligenceAction(d: GameState, targetId: string): ActionResult {
  const res = dueDiligence(d, targetId);
  return res.ok ? ok(res.message ?? '尽调完成') : fail(res.error ?? '尽调失败');
}

export function divestAcquisitionAction(d: GameState, acqId: string): ActionResult {
  const res = divestAcquisition(d, acqId);
  return res.ok ? ok(res.message ?? '资产已出售') : fail(res.error ?? '处置失败');
}

export function changePersonaAction(d: GameState, artistId: string, personaId: string, newGenre?: any): ActionResult {
  const res = changePersona(d, stateRng(d), artistId, personaId, newGenre);
  return res.ok ? ok(res.message ?? '转型完成') : fail(res.error ?? '转型失败');
}

export function doAppearanceAction(d: GameState, artistId: string, typeId: string): ActionResult {
  const res = doAppearance(d, stateRng(d), artistId, typeId);
  return res.ok ? ok(res.message ?? '活动结束') : fail(res.error ?? '活动失败');
}


/* ------------------------------- 乐评生态操作：买软文 / 刷分 ------------------------------- */

export function buySoftArticleAction(d: GameState, releaseId: string): ActionResult {
  const res = buySoftArticle(d, stateRng(d), releaseId);
  return res.ok ? ok(res.message ?? '软文已投放') : fail(res.error ?? '操作失败');
}

export function brushScoreAction(d: GameState, releaseId: string): ActionResult {
  const res = brushScore(d, stateRng(d), releaseId);
  return res.ok ? ok(res.message ?? '刷分完成') : fail(res.error ?? '操作失败');
}


/* ------------------------------- 冲榜工具箱操作 ------------------------------- */

export function useChartToolAction(d: GameState, releaseId: string, toolId: ChartToolId): ActionResult {
  const res = useChartTool(d, stateRng(d), releaseId, toolId);
  return res.ok ? ok(res.message ?? '操作成功') : fail(res.error ?? '操作失败');
}

/* ------------------------------- 流媒体发现操作（r70） ------------------------------- */

export function pitchReleaseEditorialAction(d: GameState, releaseId: string): ActionResult {
  const res = pitchReleaseEditorial(d, stateRng(d), releaseId);
  return res.ok ? ok(res.message ?? '编辑歌单投稿已提交') : fail(res.error ?? '投稿失败');
}

export function toggleDiscoveryModeAction(d: GameState, releaseId: string, on?: boolean): ActionResult {
  const res = toggleDiscoveryMode(d, releaseId, on);
  return res.ok ? ok(res.message ?? 'Discovery Mode 已更新') : fail(res.error ?? 'Discovery Mode 操作失败');
}


/* ------------------------------- 渠道与平台合约操作 ------------------------------- */

export function signChannelDealAction(d: GameState, kind: ChannelKind, id: string): ActionResult {
  const res = signChannelDeal(d, kind, id);
  return res.ok ? ok(res.message ?? '渠道合约已生效') : fail(res.error ?? '签约失败');
}


/* ------------------------------- 实体制造与库存操作 ------------------------------- */

export function pressingOrderAction(d: GameState, releaseId: string, qtyMode: 'half' | 'full' | 'custom', customQty?: number): ActionResult {
  const res = pressingOrder(d, releaseId, qtyMode, customQty);
  return res.ok ? ok(res.message ?? '追单已下达') : fail(res.error ?? '追单失败');
}

export function clearanceStockAction(d: GameState, releaseId: string): ActionResult {
  const res = clearanceStock(d, releaseId);
  return res.ok ? ok(res.message ?? '清仓已开启') : fail(res.error ?? '清仓失败');
}


/* ------------------------------- 选秀练习生养成操作 ------------------------------- */

export function trainIdolGraduateAction(d: GameState, gradId: string, kind: 'vocal' | 'dance' | 'image' | 'variety'): ActionResult {
  const res = trainIdolGraduate(d, stateRng(d), gradId, kind);
  return res.ok ? ok(res.message ?? '训练完成') : fail(res.error ?? '训练失败');
}

export function sendGraduateToScoutAction(d: GameState, gradId: string): ActionResult {
  const res = sendGraduateToScout(d, gradId);
  return res.ok ? ok(res.message ?? '已送入星探名单') : fail(res.error ?? '操作失败');
}


/* ------------------------------- 限定组合 ------------------------------- */
export function createUnitAction(d: GameState, input: { name?: string; memberIds: string[]; weeks?: number }): ActionResult {
  const res = createUnit(d, input);
  return res.ok ? ok(res.message ?? '限定组合已成立') : fail(res.error ?? '成立限定组合失败');
}

export function disbandUnitAction(d: GameState, unitId: string): ActionResult {
  const res = disbandUnit(d, unitId);
  return res.ok ? ok(res.message ?? '限定组合已解散') : fail(res.error ?? '解散失败');
}

export function recordUnitSingleAction(d: GameState, unitId: string, title?: string): ActionResult {
  const res = recordUnitSingle(d, stateRng(d), unitId, title);
  return res.ok ? ok(res.message ?? '限定单曲已录制完成') : fail(res.error ?? '录制限定单曲失败');
}

/* =============================== r78：AI 音乐与流媒体治理操作 =============================== */

function aiPickTitle(d: GameState, rng: ReturnType<typeof stateRng>, artist: Artist, requested?: string): string {
  const used = new Set<string>([
    ...d.releases.map((r) => r.title),
    ...d.projects.map((p) => p.title),
    ...d.projects.flatMap((p) => p.tracks.map((t) => t.title)),
  ]);
  const custom = requested?.trim();
  if (custom) {
    let title = custom;
    let i = 2;
    while (used.has(title)) { title = `${custom} (${i})`; i++; }
    return title;
  }
  const lang = /[\u4e00-\u9fff]/.test(d.label.name) || rng.chance(0.12) ? 'zh' : 'en';
  return genSongTitle(rng, { used, lang, genre: artist.genre });
}

/** 构造一个已录完、待发行的单曲企划（用于生成式 AI / AI 翻唱；不消耗艺人灵感与体力） */
function buildAiFinishedSingle(d: GameState, rng: ReturnType<typeof stateRng>, artist: Artist, opts: {
  title: string; quality: number; hook: number; cost: number; note: string; spark: string; sparkNote: string; cover?: Project['cover'];
}): { project: Project; track: Track } {
  const producer = d.producers.find((p) => p.skill >= 2) ?? d.producers[0];
  const q = clamp(Math.round(opts.quality), 20, 97);
  const h = clamp(Math.round(opts.hook), 20, 97);
  const project: Project = {
    id: `pr${d.seq++}`, artistId: artist.id, title: opts.title, type: 'single',
    genre: artist.genre, genreMix: [artist.genre], theme: '', themes: [],
    cover: opts.cover ?? randomCover(rng), status: 'finished',
    createdAbsWeek: d.date.absWeek, createdYear: d.date.year, weeksTotal: 0, weeksLeft: 0, progress: 100,
    producerId: producer?.id ?? '', studioTier: 1, ghostWriter: false, approach: 'standard', explicitPlan: 'clean',
    cohesion: 78, funnel: 0, weeklyCost: 0, totalCost: opts.cost, energyDrain: 0,
    notes: [{ absWeek: d.date.absWeek, year: d.date.year, week: d.date.week, text: opts.note }],
    trackCount: 1, tracks: [], finishedAbsWeek: d.date.absWeek, mastered: false, preHype: 0, autoRelease: false,
    preSinglesReleased: 0, tempoLabel: '', moodLabel: '',
  };
  const track: Track = {
    id: `tk${d.seq++}`, title: opts.title, trackNo: 1, quality: q, hook: h, durationSec: rollTrackDuration(rng, d.date.year, artist.genre, { single: true }),
    note: opts.note, genre: artist.genre, genreMix: [artist.genre], producerId: producer?.id, producerName: producer?.name,
    spark: opts.spark, sparkTier: 0, sparkNote: opts.sparkNote, addedAbsWeek: d.date.absWeek, aiGenerated: true,
  };
  project.tracks = [track];
  d.projects.push(project);
  return { project, track };
}

/** r78：对正在录制的企划接入 AI 制作辅助（AI 混音 / 母带 2018+；生成式共创 2023+） */
export function applyAiAssistAction(d: GameState, projectId: string, modelId: string): ActionResult & { cost?: number } {
  const res = applyAiProjectAssist(d, projectId, modelId);
  return res.ok ? { ok: true, message: res.message ?? '已接入 AI 制作辅助', cost: res.cost } : fail(res.error ?? 'AI 制作辅助失败');
}

/** r78：用生成式模型直接生成并发行一首全 AI 单曲（2023+；2026 起可选授权模型；不商用销售、只走流媒体） */
export function createAiSingleAction(d: GameState, artistId: string, params: { modelId: string; disclosure: boolean; title?: string }): ActionResult & { releaseId?: string; cost?: number; quality?: number; hook?: number } {
  const rng = stateRng(d);
  const q = aiGenerativeQuote(d, artistId, params.modelId);
  const artist = d.artists.find((a) => a.id === artistId);
  const model = q.model;
  if (!q.ok || !model || !artist) return fail(q.reason ?? '无法生成 AI 单曲');
  if (d.label.cash < q.cost) return fail(`现金不足以支付生成成本 $${q.cost.toLocaleString()}`);
  const title = aiPickTitle(d, rng, artist, params.title);
  const quality = clamp(Math.round(model.qualityMean + rng.range(-model.qualityVar, model.qualityVar)), 24, 97);
  const hook = clamp(Math.round(model.hookMean + rng.range(-model.hookVar, model.hookVar)), 24, 97);
  const disclosure = !!params.disclosure;
  const humanShare = clamp(Math.round(model.humanShare + rng.int(-4, 4)), 0, 100);
  d.label.cash -= q.cost;
  d.label.totalCosts = (d.label.totalCosts ?? 0) + q.cost;
  const built = buildAiFinishedSingle(d, rng, artist, {
    title, quality, hook, cost: q.cost,
    note: `🤖 ${model.name} 全 AI 生成单曲：质 ${quality} / 抓耳 ${hook}；${model.route === 'licensed' ? '授权语料训练、流媒体收入 10% 付版权方' : '未授权训练路线（累计未授权风险 +3）'}；人类贡献约 ${humanShare}%；${disclosure ? '发行时主动标注 AI' : '不主动标注 AI（平台检测风险）'}。`,
    spark: model.route === 'licensed' ? '授权 AI 生成' : '未授权 AI 生成',
    sparkNote: `${model.name} 一次生成；人类贡献 ${humanShare}%，拟真度与抓耳度来自提示与随机种子，不是人工词曲创作。`,
  });
  const made = createSingleRelease(d, rng, built.project.id, built.track.id, { salesPlan: 'withheld', streaming: true });
  if (!made.ok || !made.release) return fail(made.error ?? 'AI 单曲发行失败');
  const rel = made.release;
  const info: ReleaseAiInfo = {
    mode: 'generative', modelId: model.id, modelName: model.name, route: model.route,
    disclosure, humanShare, rightsShare: model.rightsShare, createdAbsWeek: d.date.absWeek,
  };
  rel.ai = info;
  rel.heat = clamp(8 + (artist.buzz ?? 20) * 0.18 + (model.route === 'unlicensed' ? 4 : 2), 8, 45);
  if (model.route === 'unlicensed') addAiExposure(d, q.riskPoints);
  ensureAiMusicState(d).totalAiReleases = (ensureAiMusicState(d).totalAiReleases ?? 0) + 1;
  if ((artist.prefs?.artistic ?? 45) >= 65) artist.happiness = clamp((artist.happiness ?? 60) - 1.5, 0, 100);
  const tone = model.route === 'unlicensed' ? 'info' : 'good';
  news(d, `🤖 ${artist.name} 发行 AI 生成单曲《${title}》`, tone,
    `${model.name} 全生成（成本 $${q.cost.toLocaleString()}，质 ${quality} / 抓耳 ${hook}；人类贡献约 ${humanShare}%）。${disclosure ? '已主动标注 AI' : '未标注 AI：2024+ 平台检测到会强制补标、降流并罚款'}；${model.route === 'licensed' ? '授权模型，不触发未授权诉讼，但 2026 起全 AI 仍被主榜排除。' : '未授权模型：每首累计 3 点诉讼风险，2026 起平台下架并排除主榜。'}音乐产业观察：全 AI 曲目占新上传三分之一至过半，但绝大多数播放 <1,000 次。`, 'player', '🤖');
  return {
    ok: true, releaseId: rel.id, cost: q.cost, quality, hook,
    message: `已生成并定档 AI 单曲《${title}》：成本 $${q.cost.toLocaleString()}，质量 ${quality} / 抓耳 ${hook}，人类贡献约 ${humanShare}%；${disclosure ? '已标注 AI' : '未标注 AI（有检测风险）'}，${model.route === 'licensed' ? '授权模型（分成 10%）' : '未授权路线（风险 +3）'}，下周正式上线流媒体。`,
  };
}

/** r78：用已上线原创 / AI 辅助作品作底本发行 AI 翻唱（本司声纹 / 授权声音库 / 未授权克隆；仅流媒体） */
export function createAiCoverAction(d: GameState, artistId: string, sourceReleaseId: string, params: { voiceId: string; disclosure: boolean; title?: string }): ActionResult & { releaseId?: string; cost?: number; quality?: number; hook?: number } {
  const rng = stateRng(d);
  const q = aiCoverQuote(d, artistId, sourceReleaseId, params.voiceId);
  const artist = d.artists.find((a) => a.id === artistId);
  const voice = q.voice;
  const src = d.releases.find((r) => r.id === sourceReleaseId);
  if (!q.ok || !voice || !artist || !src) return fail(q.reason ?? '无法发行 AI 翻唱');
  if (d.label.cash < q.cost) return fail(`现金不足以支付 AI 翻唱制作费 $${q.cost.toLocaleString()}`);
  const baseTitle = params.title?.trim() || `${src.title} (${voice.shortName} Cover)`;
  const title = aiPickTitle(d, rng, artist, baseTitle);
  const qBoost = voice.id === 'unlicensed' ? 3 : voice.id === 'licensed' ? 1 : 0;
  const hBoost = voice.id === 'unlicensed' ? 2 : voice.id === 'licensed' ? 1 : 0;
  const quality = clamp(Math.round((q.sourceQuality || 64) + qBoost + rng.range(-5, 5)), 24, 97);
  const hook = clamp(Math.round((q.sourceHook || 63) + hBoost + rng.range(-4, 4)), 24, 97);
  const disclosure = !!params.disclosure;
  const humanShare = clamp(q.humanShare + rng.int(-3, 3), 0, 100);
  d.label.cash -= q.cost;
  d.label.totalCosts = (d.label.totalCosts ?? 0) + q.cost;
  const cover = { ...src.cover, palette: (src.cover.palette + 5) % 16, pattern: (src.cover.pattern + 3) % 12 };
  const built = buildAiFinishedSingle(d, rng, artist, {
    title, quality, hook, cost: q.cost, cover,
    note: `🎤 AI 翻唱《${src.title}》（${src.releaseYear}）· ${voice.name}：质 ${quality} / 抓耳 ${hook}；声线新鲜度首发 ×${voice.buzz}（前 8 周衰减）；${voice.licensed ? `已授权声纹${voice.royaltyShare > 0 ? `（流媒体分成 ${Math.round(voice.royaltyShare * 100)}%）` : ''}` : '未授权克隆（累计风险 +5，平台 / 遗产可迅速下架）'}；${disclosure ? '主动标注 AI' : '不标注 AI（检测风险）'}。`,
    spark: voice.licensed ? '授权 AI 翻唱' : '未授权声线克隆',
    sparkNote: `底本《${src.title}》的词曲与母带由本公司清权；AI 仅替换 / 合成声线，人类贡献约 ${humanShare}%，声线授权状态：${voice.licensed ? '已授权' : '未授权'}。`,
  });
  const made = createSingleRelease(d, rng, built.project.id, built.track.id, { salesPlan: 'withheld', streaming: true });
  if (!made.ok || !made.release) return fail(made.error ?? 'AI 翻唱发行失败');
  const rel = made.release;
  const info: ReleaseAiInfo = {
    mode: 'voice_cover', modelId: voice.id, modelName: voice.name, route: voice.licensed ? 'licensed' : 'unlicensed',
    disclosure, humanShare, rightsShare: voice.royaltyShare, sourceReleaseId: src.id, sourceTitle: src.title,
    voice: { kind: voice.id, name: voice.name, licensed: voice.licensed, royaltyShare: voice.royaltyShare },
    buzz: voice.buzz, createdAbsWeek: d.date.absWeek,
  };
  rel.ai = info;
  rel.heat = clamp(12 + (artist.buzz ?? 20) * 0.2 + (voice.buzz - 1) * 30, 10, 55);
  if (voice.riskPoints > 0) addAiExposure(d, voice.riskPoints);
  ensureAiMusicState(d).totalAiReleases = (ensureAiMusicState(d).totalAiReleases ?? 0) + 1;
  if (!voice.licensed) artist.happiness = clamp((artist.happiness ?? 60) - 3, 0, 100);
  news(d, `🎤 ${artist.name} 发行 AI 翻唱《${title}》`, voice.licensed ? 'good' : 'bad',
    `以《${src.title}》为底本，使用「${voice.name}」合成声线（成本 $${q.cost.toLocaleString()}，质 ${quality} / 抓耳 ${hook}；人类贡献约 ${humanShare}%）。${voice.licensed ? '声线已清权，标注后可正常进榜（2026 起需授权 + 人类贡献 ≥50）。' : '未授权克隆：前 8 周声线新鲜度 ×' + voice.buzz + '，但田纳西 ELVIS Act（2024-07）、加州 AB 1836 / 纽约死后 §50-f（2025 起）与平台声纹检测将迅速下架并累加 5 点诉讼风险；2026 起不进主榜。'}${disclosure ? ' 已主动标注 AI。' : ' 未标注 AI：隐瞒披露另受平台处罚。'}`, 'player', '🎤');
  return {
    ok: true, releaseId: rel.id, cost: q.cost, quality, hook,
    message: `已发行 AI 翻唱《${title}》：成本 $${q.cost.toLocaleString()}，质量 ${quality} / 抓耳 ${hook}；${voice.licensed ? '声线已授权' : '未授权克隆（风险 +5）'}，${disclosure ? '已标注 AI' : '未标注 AI'}。`,
  };
}

/** r78：与 AI 平台签署曲库训练 / 声音 / 生成授权交易（一次性授权费 + 每 52 周年度版税池分成；逐艺人 opt-in） */
export function signAiCatalogDealAction(d: GameState, offerId: string): ActionResult & { upfront?: number; annual?: number; trackCount?: number } {
  const pv = aiCatalogDealPreview(d, offerId);
  if (!pv.ok || !pv.offer) return fail(pv.reason ?? '无法签署 AI 授权交易');
  const st = ensureAiMusicState(d);
  const offer = pv.offer;
  const lic = {
    id: `aic${d.seq++}`, offerId: offer.id, name: offer.name, icon: offer.icon,
    signedAbsWeek: d.date.absWeek, signedYear: d.date.year, trackCount: pv.trackCount,
    artistIds: pv.eligibleArtists.map((a) => a.id), upfrontGross: pv.upfrontGross, companyShare: offer.companyShare,
    companyUpfront: pv.companyUpfront, annualRoyalty: pv.annualRoyalty, lastPaidAbsWeek: d.date.absWeek, payments: 0,
  };
  st.licenses.push(lic);
  d.label.cash += pv.companyUpfront;
  d.label.totalRevenue = (d.label.totalRevenue ?? 0) + pv.companyUpfront;
  const names = pv.eligibleArtists.slice(0, 4).map((a) => a.name).join('、') + (pv.eligibleArtists.length > 4 ? ` 等 ${pv.eligibleArtists.length} 位` : '');
  const refusedTxt = pv.refusedArtists.length ? ` 拒绝 opt-in：${pv.refusedArtists.slice(0, 3).map((a) => a.name).join('、')}（艺术倾向 ≥75）。` : '';
  news(d, `🤖 与「${offer.name}」签署 AI 训练 / 声音授权交易`, 'money',
    `纳入 ${pv.trackCount} 首已上线人工作品 / AI 辅助作品（${names}）；授权费总额 $${pv.upfrontGross.toLocaleString()}，按公司 ${Math.round(offer.companyShare * 100)}% 分成实收 $${pv.companyUpfront.toLocaleString()}，未来每满 52 周计入年度版税池约 $${pv.annualRoyalty.toLocaleString()}（catalogIncome）。授权仅覆盖同意的艺人 opt-in 曲目，全 AI 生成 / 翻唱与已售曲库不在内。${refusedTxt}`, 'player', '🤖');
  return {
    ok: true, upfront: pv.companyUpfront, annual: pv.annualRoyalty, trackCount: pv.trackCount,
    message: `已签署「${offer.name}」：${pv.trackCount} 首曲目，公司实收一次性授权费 $${pv.companyUpfront.toLocaleString()}（总额 $${pv.upfrontGross.toLocaleString()} × ${Math.round(offer.companyShare * 100)}%），每满 52 周另有年度分成约 $${pv.annualRoyalty.toLocaleString()}。${refusedTxt}`,
  };
}

/** r78：处理未授权 AI 侵权诉讼——和解（付费 + 104 周授权框架保护）或应诉（18% 胜诉，败诉赔 22% 上限并禁未授权路线 52 周） */
export function resolveAiLawsuitAction(d: GameState, caseId: string, choice: 'settle' | 'fight'): ActionResult & { win?: boolean; paid?: number } {
  const st = ensureAiMusicState(d);
  const rec = st.lawsuits.find((x) => x.id === caseId && x.status === 'pending');
  if (!rec) return fail('找不到待处理的 AI 诉讼（可能已结案）');
  if (choice === 'settle') {
    if (d.label.cash < rec.settlementOffer) return fail(`现金不足以支付和解金 $${rec.settlementOffer.toLocaleString()}（当前 $${Math.round(d.label.cash).toLocaleString()}）`);
    d.label.cash -= rec.settlementOffer;
    d.label.totalCosts = (d.label.totalCosts ?? 0) + rec.settlementOffer;
    rec.status = 'settled';
    rec.resolvedAbsWeek = d.date.absWeek;
    rec.note = `和解：支付 $${rec.settlementOffer.toLocaleString()}，签署未来授权框架（104 周内未授权风险点减半）`;
    st.exposure = 0;
    st.legalShieldUntilAbsWeek = Math.max(st.legalShieldUntilAbsWeek ?? 0, d.date.absWeek + 104);
    news(d, `⚖️ 庭外和解：AI 音乐侵权案支付 $${rec.settlementOffer.toLocaleString()}`, 'info',
      `就 ${rec.claims} 件涉诉作品达成和解并转授权：支付 $${rec.settlementOffer.toLocaleString()}（约法定赔偿上限 $${rec.maxStatutory.toLocaleString()} 的 ${(rec.settlementOffer / Math.max(1, rec.maxStatutory) * 100).toFixed(1)}%），获得 104 周授权框架保护——期内新增未授权风险点减半；但已发行的未授权作品仍按平台规则检测 / 下架，不会自动合法化。参照 UMG×Udio（2025-10-29）、Warner×Suno（2025-11-25）和解转授权。`, 'player', '⚖️');
    return { ok: true, paid: rec.settlementOffer, message: `已和解：支付 $${rec.settlementOffer.toLocaleString()}，获得 104 周授权框架保护（未授权风险点减半）。` };
  }
  const out = aiLawsuitFightOutcome(d.seed, rec);
  rec.resolvedAbsWeek = d.date.absWeek;
  rec.status = out.win ? 'won' : 'lost';
  st.exposure = 0;
  if (out.win) {
    rec.note = '应诉胜诉：法院未支持原告主张（合理使用 / 证据不足）';
    news(d, `⚖️ AI 音乐侵权案胜诉：${rec.claims} 件作品主张被驳回`, 'good',
      `法院认定原告未能证明实质性相似 / 合理使用成立，公司无需赔偿（${rec.claims} 件作品、法定赔偿上限 $${rec.maxStatutory.toLocaleString()}）。但 2026 起未授权模型仍受平台下架与榜单排除约束，胜诉不等于豁免平台治理。`, 'player', '⚖️');
    return { ok: true, win: true, paid: 0, message: '应诉胜诉：无需赔偿。' };
  }
  d.label.cash -= out.damages;
  d.label.totalCosts = (d.label.totalCosts ?? 0) + out.damages;
  st.unlicensedBanUntilAbsWeek = Math.max(st.unlicensedBanUntilAbsWeek ?? 0, d.date.absWeek + 52);
  let removedNow = 0;
  for (const r of d.releases) {
    if (r.ai && r.ai.mode !== 'assisted' && releaseUsesUnlicensedAi(r) && !r.ai.removed) {
      r.ai.removed = true; r.ai.removedAbsWeek = d.date.absWeek; r.ai.lastAction = '法院禁令下架（AI 侵权败诉）';
      r.ai.strikes = (r.ai.strikes ?? 0) + 1;
      removedNow++;
    }
  }
  const touched = Array.from(new Set(rec.releaseIds.map((id) => d.releases.find((r) => r.id === id)?.artistId).filter((x): x is string => !!x)));
  for (const id of touched) {
    const a = d.artists.find((x) => x.id === id);
    if (a) { a.publicRep = clamp((a.publicRep ?? 55) - 4, 0, 100); a.fandomRep = clamp((a.fandomRep ?? 55) - 2, 0, 100); }
  }
  rec.note = `败诉：赔偿 $${out.damages.toLocaleString()}（法定上限 $${rec.maxStatutory.toLocaleString()} 的 22%），未授权 AI 路线禁令 52 周，现存未授权作品 ${removedNow} 首下架`;
  news(d, `⚖️ AI 音乐侵权案败诉：赔偿 $${out.damages.toLocaleString()}，未授权路线禁 52 周`, 'bad',
    `法院认定 ${rec.claims} 件作品侵权：按法定赔偿上限 $${rec.maxStatutory.toLocaleString()} 的 22% 判赔 $${out.damages.toLocaleString()}；${removedNow} 首未授权 AI 作品被禁令下架，52 周内不得再发行未授权模型 / 声线克隆作品。参考 GEMA v Suno（2026-07-31 德国禁令 + 损害赔偿待算）与 Elvis Presley Enterprises v Suno（2026-11）。`, 'player', '⚖️');
  return { ok: true, win: false, paid: out.damages, message: `应诉败诉：赔偿 $${out.damages.toLocaleString()}，${removedNow} 首未授权作品下架，未授权路线禁 52 周。` };
}

/* =============================== r80：超级粉丝经济操作 =============================== */

/** r80：为艺人开通付费会员俱乐部（档位 × 渠道；全约 / 经纪约专属） */
export function launchFanClubAction(d: GameState, artistId: string, tierId: string, channelId: string): ActionResult & { setupFee?: number } {
  const res = launchFanClub(d, artistId, tierId, channelId);
  return res.ok ? { ok: true, message: res.message, setupFee: res.setupFee } : fail(res.error ?? '开通会员俱乐部失败');
}

/** r80：切换会员档位 / 渠道（价格弹性留存、渠道迁移成本、8 周冷却） */
export function changeFanClubPlanAction(d: GameState, artistId: string, tierId: string, channelId: string): ActionResult {
  const res = changeFanClubPlan(d, artistId, tierId, channelId);
  return res.ok ? { ok: true, message: res.message } : fail(res.error ?? '切换会员方案失败');
}

/** r80：关闭会员俱乐部（会员流失、粉圈口碑轻微受损） */
export function closeFanClubAction(d: GameState, artistId: string): ActionResult {
  const res = closeFanClub(d, artistId);
  return res.ok ? { ok: true, message: res.message } : fail(res.error ?? '关闭会员俱乐部失败');
}

/** r80：发布会员专属内容（幕后 Vlog / Demo / Q&A / 会员直播 / 投票） */
export function publishFanContentAction(d: GameState, artistId: string, contentId: string): ActionResult & { cost?: number; engagement?: number } {
  const res = publishFanContent(d, artistId, contentId);
  return res.ok ? { ok: true, message: res.message, cost: res.cost, engagement: res.engagement } : fail(res.error ?? '发布会员内容失败');
}

/** r80：执行一次性 D2C 粉丝限定掉落（拍立得 / 小卡 / 典藏礼盒 / 数字包 / Zine） */
export function runFanDropAction(d: GameState, artistId: string, dropId: string, qty: number): ActionResult & { sold?: number; companyRevenue?: number; profit?: number } {
  const res = runFanDrop(d, artistId, dropId, qty, stateRng(d));
  return res.ok ? { ok: true, message: res.message, sold: res.sold, companyRevenue: res.companyRevenue, profit: res.profit } : fail(res.error ?? '执行粉丝掉落失败');
}

/** r80：举办 VIP 粉丝体验（线上视频 / 群聊 / Soundcheck / Meet & Greet） */
export function offerFanExperienceAction(d: GameState, artistId: string, expId: string, packageId: string): ActionResult {
  const res = offerFanExperience(d, artistId, expId, packageId, stateRng(d));
  return res.ok ? { ok: true, message: res.message } : fail(res.error ?? '举办粉丝体验失败');
}

/** r80：发起粉丝众筹 / 预购（全有或全无，4 周；达标才确认收入） */
export function startFanCampaignAction(d: GameState, artistId: string, templateId: string, goalTier: FanCampaignGoalTier = 'standard'): ActionResult {
  const res = startFanCampaign(d, artistId, templateId, goalTier);
  return res.ok ? { ok: true, message: res.message } : fail(res.error ?? '发起粉丝众筹失败');
}
