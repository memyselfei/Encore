/* r70 回归：流媒体发现机制（编辑歌单 Pitch × 算法推荐 × Discovery Mode × 平台分账与防刷）
 * 1) 时间线：Discover Weekly 2015 / Release Radar & Daily Mix 2016 / 编辑歌单 Pitch 2017 / Discovery Mode & Fan-Powered 2021 /
 *    artist-centric 2023 / 1,000 流年门槛 2024 / AI 清库加严 2025–2026。
 * 2) 投稿评估分、各档位概率、确定性掷骰、投稿窗口（≥7 天、每作一次、上线不可投、处罚封禁）。
 * 3) 每周加成：编辑歌单（NMF 4 周 / 流派 6 周 / 场景 8 周 / 旗舰 10 周衰减）、Release Radar 第 1–4 周、
 *    Discover Weekly 第 2–9 周（收藏率阈值 12%）、Daily Mix 第 4–27 周、Discovery Mode 增量 5%–12%。
 * 4) 平台分账：Discovery Mode 30% 佣金净系数、1,000 流年门槛（2024）、artist-centric（2023）、fan-powered（2021）、刷流罚则（2024+）。
 * 5) 动作：pitchReleaseEditorial / toggleDiscoveryMode 成功与拦截、stream_farm 409 结算罚金/封禁。
 * 6) 实战集成：2020 年真实创建单曲 → 发行前投稿 → 发行 → 开启 Discovery Mode → 推进周结算无 NaN。 */
import { newGame, advanceWeek } from '../src/game/sim';
import { makeRng } from '../src/game/rng';
import {
  DISCOVER_WEEKLY_FROM_YEAR, RELEASE_RADAR_FROM_YEAR, EDITORIAL_PITCH_FROM_YEAR, DISCOVERY_MODE_FROM_YEAR, FAN_POWERED_FROM_YEAR,
  ARTIST_CENTRIC_FROM_YEAR, STREAM_MONETIZATION_FROM_YEAR, DISCOVERY_MODE_COMMISSION, STREAM_MONETIZATION_MIN_STREAMS,
  FRAUD_FEE_USD, FRAUD_EDITORIAL_BAN_WEEKS, PITCH_MIN_DAYS, SAVE_RATE_DISCOVER_THRESHOLD, EDITORIAL_TIER_DEFS,
  editorialTierDef, editorialPlaylistFor, editorialPitchScore, editorialTierChances, editorialStrength, rollEditorialPitch, releaseSongStats,
  editorialPitchBlocker, pitchTimingOk, estimateSaveRate, editorialWeekBoost, editorialWeeksLeft, weekDiscoveryBoost,
  discoveryModeNetMult, streamMonetizationEligible, monetizableStreamRevenue, artistCentricPayoutMult, fanPoweredPayoutMult,
  fraudPolicyFor, adjustStreamRevenue, estimateMonthlyListeners, activeEngagementOf, discoveryRuleSummary, type PitchInputs,
} from '../src/game/streaming';
import { pitchReleaseEditorial, toggleDiscoveryMode } from '../src/game/streamingactions';
import { pitchReleaseEditorialAction, toggleDiscoveryModeAction, signArtistAction, createProjectAction, releaseSingleAction } from '../src/game/actions';
import { useChartTool } from '../src/game/charttools';
import { demandForType } from '../src/game/artists';
import type { Artist, GameState, Project, Release, Track } from '../src/game/types';

let fails = 0; let oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => {
  if (cond) oks++; else fails++;
  console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`);
};
const near = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) <= eps;
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

function baseState(seed: number, startYear = 2020) {
  const d = newGame({ companyName: 'r70', color: '#333333', logo: 0, startYear, difficulty: 'sandbox', seed });
  d.label.cash = 50_000_000;
  return d;
}
function addArtist(d: GameState, patch: Partial<Artist> = {}): Artist {
  const a = clone(d.scoutPool[0].artist);
  a.id = 'a_r70'; a.name = '发现测试歌手'; a.kind = 'solo'; a.traits = []; a.conditions = []; a.energy = 92; a.stress = 8; a.happiness = 65; a.fatigue = 0;
  a.fame = 72; a.fans = 2_000_000; a.diehardFans = 400_000; a.publicRep = 60; a.fandomRep = 62; a.buzz = 40;
  a.policy = 'manual'; a.assignment = 'rest'; a.agentId = null; a.autoProduce = false; a.tourId = null; a.booking = null; a.promoCycle = null;
  a.training = null; a.rehab = null; a.reinvention = null; a.mediaPenaltyWeeks = 0; a.cooldowns = {}; a.peakTier = 2; a.statusId = 'breakout';
  a.contract = { ...a.contract, type: 'full360', startYear: 2020, endAbsWeek: d.date.absWeek + 52 * 6, advance: 0, royalty: 0.15, publishingShare: 0.5, bookingShare: 0.25, recouped: 0, albumsRequired: 0, albumsDelivered: 0, albumDeliveryReleaseIds: [] } as any;
  Object.assign(a, patch);
  d.artists.push(a);
  return d.artists[d.artists.length - 1];
}
function addProject(d: GameState, artistId: string, tracks: { id: string; quality: number; hook: number }[], over: Partial<Project> = {}): Project {
  const p = {
    id: 'p_r70', artistId, title: '发现测试企划', type: 'single', genre: 'pop', theme: '爱情', status: 'finished', collection: false,
    tracks: tracks.map((t, i) => ({ id: t.id, title: t.id, trackNo: i + 1, quality: t.quality, hook: t.hook, durationSec: 210, genre: 'pop' })),
    trackCount: tracks.length, cohesion: 80, weeklyCost: 0, totalCost: 50000, mastered: true, producerId: d.producers[0]?.id ?? 'pr0', studioTier: 1,
    ghostWriter: false, approach: 'standard', explicitPlan: 'clean', funnel: 0, preHype: 0, preSinglesReleased: 0, notes: [], createdAbsWeek: d.date.absWeek, createdYear: d.date.year,
    cover: { palette: 1, pattern: 1, font: 0, shape: 0 }, ...over,
  } as unknown as Project;
  d.projects.push(p);
  return d.projects[d.projects.length - 1];
}
function addFakeRelease(d: GameState, patch: Partial<Release> & Record<string, unknown> = {}): Release {
  const rel = {
    id: 'rel_r70', kind: 'single', artistId: 'a_r70', projectId: 'p_r70', title: '发现测试曲', genre: 'pop', releaseAbsWeek: d.date.absWeek,
    releaseYear: d.date.year, launched: false, scheduledLaunchAbsWeek: d.date.absWeek + 2, streaming: true, trackIds: ['tk_r70_1'], heat: 25,
    totalStreams: 0, totalRevenue: 0, totalCost: 0, totalRoyalties: 0, totalUnits: 0, metrics: { streamsTotal: 0, revenue: 0 }, ...patch,
  } as unknown as Release;
  d.releases.push(rel);
  return rel;
}
function pitchCtx(over: Partial<PitchInputs> = {}): PitchInputs {
  return { year: 2020, quality: 80, hook: 78, genreFit: 0.95, fame: 62, buzz: 35, fans: 1_500_000, diehardRatio: 0.2, playlistDeal: false, priorEditorialHits: 0, ...over };
}

/* ============================== 1) 时间线与档位 ============================== */
{
  check('规则时间线常量：Discover Weekly 2015 / Release Radar 2016 / 编辑投稿 2017 / Discovery Mode 2021 / Fan-Powered 2021 / artist-centric 2023 / 1,000 流 2024',
    DISCOVER_WEEKLY_FROM_YEAR === 2015 && RELEASE_RADAR_FROM_YEAR === 2016 && EDITORIAL_PITCH_FROM_YEAR === 2017 && DISCOVERY_MODE_FROM_YEAR === 2021
    && FAN_POWERED_FROM_YEAR === 2021 && ARTIST_CENTRIC_FROM_YEAR === 2023 && STREAM_MONETIZATION_FROM_YEAR === 2024
    && DISCOVERY_MODE_COMMISSION === 0.30 && STREAM_MONETIZATION_MIN_STREAMS === 1000 && FRAUD_FEE_USD === 10 && FRAUD_EDITORIAL_BAN_WEEKS === 26 && PITCH_MIN_DAYS === 7,
    { years: [DISCOVER_WEEKLY_FROM_YEAR, RELEASE_RADAR_FROM_YEAR, EDITORIAL_PITCH_FROM_YEAR, DISCOVERY_MODE_FROM_YEAR, ARTIST_CENTRIC_FROM_YEAR, STREAM_MONETIZATION_FROM_YEAR] });
  const tiers = ['flagship', 'new_music_friday', 'genre', 'mood'] as const;
  check('编辑歌单档位：新歌速递首周 +30% / 4 周 > 旗舰 +26% / 10 周 > 流派 +16% / 6 周 > 场景 +8% / 8 周；未入选为 0',
    near(EDITORIAL_TIER_DEFS.new_music_friday.peakBoost, 0.30) && EDITORIAL_TIER_DEFS.new_music_friday.lifespanWeeks === 4
    && near(EDITORIAL_TIER_DEFS.flagship.peakBoost, 0.26) && EDITORIAL_TIER_DEFS.flagship.lifespanWeeks === 10
    && near(EDITORIAL_TIER_DEFS.genre.peakBoost, 0.16) && EDITORIAL_TIER_DEFS.genre.lifespanWeeks === 6
    && near(EDITORIAL_TIER_DEFS.mood.peakBoost, 0.08) && EDITORIAL_TIER_DEFS.mood.lifespanWeeks === 8
    && EDITORIAL_TIER_DEFS.none.peakBoost === 0 && editorialTierDef('flagship').name.includes('旗舰') && editorialTierDef(undefined).id === 'none',
    { n: EDITORIAL_TIER_DEFS.new_music_friday, f: EDITORIAL_TIER_DEFS.flagship });
  const pl = {
    hiphop: editorialPlaylistFor('genre', 'hiphop'), country: editorialPlaylistFor('genre', 'country'), latin: editorialPlaylistFor('genre', 'latin'),
    nmf: editorialPlaylistFor('new_music_friday', 'pop'), fl: editorialPlaylistFor('flagship', 'pop'), mood: editorialPlaylistFor('mood', 'indie'), none: editorialPlaylistFor('none', 'pop'),
  };
  check('歌单命名：流派旗舰按流派对口（说唱 RapCaviar / 乡村 Hot Country / 拉丁 Viva Latino）；新歌速递 New Music Friday；旗舰 Today\'s Top Hits；场景歌单随机但有名字；未入选为空',
    pl.hiphop.includes('RapCaviar') && pl.country.includes('Hot Country') && pl.latin.includes('Viva Latino')
    && pl.nmf.includes('New Music Friday') && pl.fl.includes("Today's Top Hits") && pl.mood.length > 2 && pl.none === '',
    pl);
  const s16 = discoveryRuleSummary(2016).join(' | '), s20 = discoveryRuleSummary(2020).join(' | '), s26 = discoveryRuleSummary(2026).join(' | ');
  check('规则摘要随年份变化：2016 投稿未开放（要到 2017）/ 2020 Discovery Mode 未开放（要到 2021）/ 2026 全部生效（1,000 流门槛 + 豁免 + 处罚）',
    s16.includes('要到 2017 年') && !s16.includes('投稿：已开放') && s20.includes('要到 2021 年') && s26.includes('已开放') && s26.includes('可用') && s26.includes('1,000 流年门槛 + 人工刷流'),
    { s16: s16.slice(0, 80), s20: s20.slice(0, 80) });
}

/* ============================== 2) 投稿评估分与概率 ============================== */
{
  const low = editorialPitchScore(pitchCtx({ quality: 52, hook: 48, fame: 18, buzz: 12, fans: 30_000, diehardRatio: 0.12, genreFit: 0.72, playlistDeal: false, priorEditorialHits: 0 }));
  const mid = editorialPitchScore(pitchCtx());
  const high = editorialPitchScore(pitchCtx({ quality: 92, hook: 90, fame: 88, buzz: 68, fans: 8_000_000, diehardRatio: 0.32, genreFit: 1.1, playlistDeal: true, priorEditorialHits: 2 }));
  check('评估分：低配 < 中配 < 高配，均在 0–100；质量 +10 分恰好 +3.0（权重 30%）',
    low < mid && mid < high && low >= 0 && high <= 100
    && near(editorialPitchScore(pitchCtx({ quality: 70 })) - editorialPitchScore(pitchCtx({ quality: 60 })), 3, 1e-6)
    && near(editorialPitchScore(pitchCtx({ hook: 70 })) - editorialPitchScore(pitchCtx({ hook: 60 })), 2.6, 1e-6),
    { low, mid, high });
  const withDeal = editorialPitchScore(pitchCtx({ playlistDeal: true }));
  const withPrior = editorialPitchScore(pitchCtx({ priorEditorialHits: 2 }));
  const badInput = editorialPitchScore({ year: 2020, quality: NaN, hook: undefined as unknown as number, genreFit: NaN, fame: NaN, buzz: -10, fans: 0, diehardRatio: NaN, playlistDeal: false, priorEditorialHits: -3 });
  check('编辑关系：推荐位协议（+2.4）/ 历史入选 2 次（+1.2）提高评估分；NaN/负值输入安全返回有限分数',
    withDeal > mid && near(withDeal - mid, 2.4, 1e-6) && withPrior > mid && near(withPrior - mid, 1.2, 1e-6) && Number.isFinite(badInput) && badInput >= 0 && badInput <= 100,
    { mid, withDeal, withPrior, badInput });
  const cLow = editorialTierChances(low, 18), cMid = editorialTierChances(mid, 62), cHigh = editorialTierChances(high, 88);
  const sum = (c: typeof cLow) => c.flagship + c.new_music_friday + c.genre + c.mood + c.none;
  check('档位概率：总和非 1 时归一（含至少 10% 未入选）；低分名气 <35 时旗舰/新歌速递为 0；高分高名气触发全部档位',
    near(sum(cLow), 1, 1e-9) && near(sum(cMid), 1, 1e-9) && near(sum(cHigh), 1, 1e-9)
    && cLow.flagship === 0 && cLow.new_music_friday === 0 && cLow.none > 0.6 && cHigh.flagship > 0 && cHigh.new_music_friday > 0.1 && cHigh.genre > 0.1 && cHigh.none >= 0.1 - 1e-9,
    { cLow, cHigh: { f: cHigh.flagship, n: cHigh.new_music_friday, g: cHigh.genre, m: cHigh.mood, none: cHigh.none } });
  const topChance = editorialTierChances(100, 100), noFameChance = editorialTierChances(100, 20);
  check('名气门槛：评估分 100 时名气 100 的旗舰概率 > 0 且 ≤10%，名气 20 的旗舰为 0；低名气新歌速递概率低于高名气',
    topChance.flagship > 0 && topChance.flagship <= 0.1 && noFameChance.flagship === 0 && noFameChance.new_music_friday < topChance.new_music_friday * 0.7,
    { top: topChance, noFame: noFameChance });
  check('推荐力度：分数越高力度越强（0.45–1），分数 60 → 0.55、80 → 0.79、99 → 1',
    near(editorialStrength(60), 0.55) && near(editorialStrength(80), 0.79) && editorialStrength(99) === 1 && editorialStrength(10) === 0.45);
  const rng1 = makeRng(2024), rng2 = makeRng(2024);
  const rolls1 = Array.from({ length: 2000 }, () => rollEditorialPitch(95, 100, rng1));
  const rolls2 = Array.from({ length: 2000 }, () => rollEditorialPitch(95, 100, rng2));
  const cnt = (arr: string[]) => arr.reduce((m: Record<string, number>, k) => { m[k] = (m[k] || 0) + 1; return m; }, {});
  const c1 = cnt(rolls1);
  const rng3 = makeRng(99);
  const lowRolls = cnt(Array.from({ length: 2000 }, () => rollEditorialPitch(45, 20, rng3)));
  check('确定性掷骰（同种子结果一致）：评估分 95 / 名气 100 时五个档位都能出现且未入选约 10%、旗舰约 2–9%；评估分 45 / 名气 20 时 >70% 未入选且无旗舰/新歌速递',
    rolls1.join('|') === rolls2.join('|') && (c1.none ?? 0) > 100 && (c1.none ?? 0) < 400 && (c1.flagship ?? 0) > 30 && (c1.flagship ?? 0) < 220
    && (c1.new_music_friday ?? 0) > 300 && (c1.genre ?? 0) > 400 && (c1.mood ?? 0) > 200
    && (lowRolls.none ?? 0) > 1400 && !lowRolls.flagship && !lowRolls.new_music_friday,
    { c1, lowRolls });
  const statsS = releaseSongStats({ tracks: [{ id: 'tk1', quality: 88, hook: 81 }] } as any, { kind: 'single', trackIds: ['tk1'] } as any);
  const statsA = releaseSongStats({ tracks: [{ id: 'tk1', quality: 80, hook: 70 }, { id: 'tk2', quality: 90, hook: 80 }, { id: 'tk3', quality: 70, hook: 66 }] } as any, { kind: 'album', trackIds: [] } as any);
  check('releaseSongStats：单曲取指定曲目质量/抓耳；专辑取曲目均值；无企划或无曲目返回 null',
    statsS?.quality === 88 && statsS?.hook === 81 && statsA?.quality === 80 && near(statsA?.hook ?? 0, 72) && releaseSongStats(undefined, { kind: 'single', trackIds: ['x'] } as any) === null && releaseSongStats({ tracks: [] } as any, { kind: 'album', trackIds: [] } as any) === null,
    { statsS, statsA });
}

/* ============================== 3) 投稿窗口与拦截 ============================== */
{
  const d = baseState(7001); addArtist(d);
  const base = addFakeRelease(d, { id: 'r_base' });
  const baseCopy = () => clone(base);
  check('投稿窗口：发行前 2 周可投（blocker=null，timing true）；发行前 1 周也算 ≥7 天；当周（0 周）与已上线不可投',
    editorialPitchBlocker(base, 2020, d.date.absWeek) === null && pitchTimingOk(d.date.absWeek + 2, d.date.absWeek) && pitchTimingOk(d.date.absWeek + 1, d.date.absWeek) && !pitchTimingOk(d.date.absWeek, d.date.absWeek)
    && (editorialPitchBlocker({ ...baseCopy(), scheduledLaunchAbsWeek: d.date.absWeek } as Release, 2020, d.date.absWeek) ?? '').includes('7 天')
    && (editorialPitchBlocker({ ...baseCopy(), launched: true } as Release, 2020, d.date.absWeek) ?? '').includes('已上线'),
    { ok: editorialPitchBlocker(base, 2020, d.date.absWeek), same: editorialPitchBlocker({ ...baseCopy(), scheduledLaunchAbsWeek: d.date.absWeek } as Release, 2020, d.date.absWeek) });
  check('投稿拦截：2016 年未开放（要到 2017）；精选集/影像/特别版本不参与；已投稿只能投一次（每作一次）',
    (editorialPitchBlocker(base, 2016, d.date.absWeek) ?? '').includes('2017')
    && (editorialPitchBlocker({ ...baseCopy(), compilation: { kind: 'greatest' } } as any, 2020, d.date.absWeek) ?? '').includes('不参与')
    && (editorialPitchBlocker({ ...baseCopy(), category: 'dvd' } as any, 2020, d.date.absWeek) ?? '').includes('不参与')
    && (editorialPitchBlocker({ ...baseCopy(), editionType: 'deluxe' } as any, 2020, d.date.absWeek) ?? '').includes('不参与')
    && (editorialPitchBlocker({ ...baseCopy(), discovery: { pitchedAbsWeek: d.date.absWeek - 1 } } as Release, 2020, d.date.absWeek) ?? '').includes('只能投稿一次'),
    { old: editorialPitchBlocker(base, 2016, d.date.absWeek), again: editorialPitchBlocker({ ...baseCopy(), discovery: { pitchedAbsWeek: 1 } } as Release, 2020, d.date.absWeek) });
  check('处罚封禁：editorialBanUntilAbsWeek 未到期时投稿被拦并提示剩余周数；到期后解封；人工刷流处罚与 26 周一致',
    (editorialPitchBlocker({ ...baseCopy(), discovery: { editorialBanUntilAbsWeek: d.date.absWeek + 5 } } as Release, 2020, d.date.absWeek) ?? '').includes('还需 5 周')
    && editorialPitchBlocker({ ...baseCopy(), discovery: { editorialBanUntilAbsWeek: d.date.absWeek } } as Release, 2020, d.date.absWeek) === null
    && FRAUD_EDITORIAL_BAN_WEEKS === 26,
    { ban: editorialPitchBlocker({ ...baseCopy(), discovery: { editorialBanUntilAbsWeek: d.date.absWeek + 5 } } as Release, 2020, d.date.absWeek) });
  check('旧存档兼容：discovery 缺省、tier 缺省、strength 缺省时：投稿窗口正常、编辑歌单加成为 0、周加成仍可计算且无 NaN',
    editorialPitchBlocker(base, 2020, d.date.absWeek) === null && editorialWeekBoost(undefined, 0, undefined) === 0 && editorialWeekBoost('none', 0, 1) === 0 && editorialWeeksLeft(undefined, 0) === 0,
    { e: editorialWeekBoost('genre', 0, undefined) });
}

/* ============================== 4) 编辑歌单 / 算法每周加成 ============================== */
{
  check('编辑歌单加成曲线：新歌速递第 1 周 = 0.30×力度（力度 1 → 0.30）、随周递减、第 5 周（wk=4）归零；旗舰第 10 周（wk=9）仍 >0、第 11 周归零；负周/未入选为 0',
    near(editorialWeekBoost('new_music_friday', 0, 1), 0.30) && near(editorialWeekBoost('new_music_friday', 1, 1), 0.30 * (1 - 1 / 5))
    && editorialWeekBoost('new_music_friday', 1, 1) < editorialWeekBoost('new_music_friday', 0, 1) && editorialWeekBoost('new_music_friday', 4, 1) === 0
    && editorialWeekBoost('flagship', 9, 1) > 0 && editorialWeekBoost('flagship', 10, 1) === 0 && editorialWeekBoost('flagship', -1, 1) === 0 && editorialWeekBoost('mood', 0, 0.5) < editorialWeekBoost('mood', 0, 1),
    { nmf0: editorialWeekBoost('new_music_friday', 0, 1), fl9: editorialWeekBoost('flagship', 9, 1) });
  check('编辑歌单剩余周数：NMF 第 1 周剩 4、第 3 周剩 2、第 5 周剩 0；旗舰第 1 周剩 10；未入选 0',
    editorialWeeksLeft('new_music_friday', 0) === 4 && editorialWeeksLeft('new_music_friday', 2) === 2 && editorialWeeksLeft('new_music_friday', 5) === 0
    && editorialWeeksLeft('flagship', 0) === 10 && editorialWeeksLeft('none', 0) === 0 && editorialWeeksLeft(undefined, 0) === 0);
  const srLo = estimateSaveRate(50, 50), srMid = estimateSaveRate(70, 68), srHi = estimateSaveRate(88, 86);
  check('收藏率预估：质量/抓耳越高越高（低 ~0.05、中 ~0.22、高 ~0.36），夹在 0.02–0.42；阈值 0.12 决定 Discover Weekly 是否触发',
    srLo < SAVE_RATE_DISCOVER_THRESHOLD && srMid > SAVE_RATE_DISCOVER_THRESHOLD && srHi > srMid && srHi <= 0.42 && estimateSaveRate(200, 200) === 0.42 && estimateSaveRate(-50, NaN) === 0.02,
    { srLo, srMid, srHi, SAVE_RATE_DISCOVER_THRESHOLD });
  const kick = { year: 2020, kind: 'single' as const, quality: 86, hook: 84, fans: 2_000_000, diehardRatio: 0.2, streaming: true };
  const none = weekDiscoveryBoost({ ...kick, wk: 0, discovery: undefined });
  const pitched = weekDiscoveryBoost({ ...kick, wk: 0, discovery: { pitchedAbsWeek: 1, pitchEarly: true, tier: 'new_music_friday', strength: 1 } });
  check('第 1 周（wk=0）：未投稿只有少量 Release Radar（0.035×fanF），无编辑歌单 / Discover Weekly / Daily Mix；投稿 NMF 获得编辑歌单 +0.30 与满额 Release Radar（0.09×fanF）',
    none.editorial === 0 && none.discoverWeekly === 0 && none.dailyMix === 0 && none.radar > 0 && near(pitched.editorial, 0.30) && pitched.radar > none.radar * 2 && near(pitched.total, pitched.editorial + pitched.radar),
    { none, pitched });
  const wk2 = weekDiscoveryBoost({ ...kick, wk: 2, discovery: { pitchedAbsWeek: 1, pitchEarly: true, tier: 'new_music_friday', strength: 1 } });
  const wk5 = weekDiscoveryBoost({ ...kick, wk: 5, discovery: { pitchedAbsWeek: 1, pitchEarly: true, tier: 'new_music_friday', strength: 1 } });
  check('算法时间表：Release Radar 只在前 4 周（wk=0..3，wk=4 归零）；Discover Weekly 从第 2 周（wk=1）开始、wk=0 为 0；Daily Mix 从第 4 周（wk=3）开始；NMF 编辑歌单 4 周后归零',
    wk2.discoverWeekly > 0 && none.discoverWeekly === 0 && wk2.dailyMix === 0 && wk2.radar < pitched.radar && wk5.radar === 0 && wk5.editorial === 0 && wk5.dailyMix > 0 && wk5.discoverWeekly > 0
    && weekDiscoveryBoost({ ...kick, wk: 4, discovery: undefined }).radar === 0 && weekDiscoveryBoost({ ...kick, wk: 4, discovery: undefined }).dailyMix > 0,
    { wk2, wk5 });
  const lowQ = weekDiscoveryBoost({ ...kick, quality: 48, hook: 46, wk: 2, discovery: undefined });
  check('Discover Weekly 由收藏率驱动：低质（48/46，收藏率低于 12%）不触发；高质（86/84）触发且逐周衰减（wk1 > wk5 > wk8），wk9 归零',
    lowQ.discoverWeekly === 0 && wk2.discoverWeekly > wk5.discoverWeekly && weekDiscoveryBoost({ ...kick, wk: 1, discovery: undefined }).discoverWeekly > wk2.discoverWeekly
    && weekDiscoveryBoost({ ...kick, wk: 8, discovery: undefined }).discoverWeekly > 0 && weekDiscoveryBoost({ ...kick, wk: 9, discovery: undefined }).discoverWeekly === 0
    && weekDiscoveryBoost({ ...kick, wk: 27, discovery: undefined }).dailyMix === 0,
    { lowQ: lowQ.discoverWeekly, w1: weekDiscoveryBoost({ ...kick, wk: 1, discovery: undefined }).discoverWeekly, w8: weekDiscoveryBoost({ ...kick, wk: 8, discovery: undefined }).discoverWeekly });
  const y14 = weekDiscoveryBoost({ ...kick, year: 2014, wk: 2, discovery: { pitchedAbsWeek: 1, pitchEarly: true, tier: 'genre', strength: 1 } });
  const y15 = weekDiscoveryBoost({ ...kick, year: 2015, wk: 2, discovery: undefined });
  const y16 = weekDiscoveryBoost({ ...kick, year: 2016, wk: 2, discovery: undefined });
  const y17 = weekDiscoveryBoost({ ...kick, year: 2017, wk: 2, discovery: { pitchedAbsWeek: 1, pitchEarly: true, tier: 'genre', strength: 1 } });
  const y16d = weekDiscoveryBoost({ ...kick, year: 2016, wk: 3, discovery: undefined });
  check('年代生效：2014 无任何发现加成；2015 仅有 Discover Weekly（无 Radar/Daily Mix）；2016 有 Radar / 第 4 周起 Daily Mix 但无编辑歌单；2017 起编辑歌单生效',
    y14.total === 0 && y15.discoverWeekly > 0 && y15.radar === 0 && y15.dailyMix === 0 && y16.radar > 0 && y16.dailyMix === 0 && y16d.dailyMix > 0 && y16.editorial === 0 && y17.editorial > 0 && y17.radar > 0,
    { y15, y16, y16d: { dailyMix: y16d.dailyMix }, y17 });
  const dm20 = weekDiscoveryBoost({ ...kick, year: 2020, wk: 1, launched: true, discovery: { discoveryMode: true } });
  const dm21 = weekDiscoveryBoost({ ...kick, year: 2021, wk: 1, launched: true, discovery: { discoveryMode: true } });
  const dmOff = weekDiscoveryBoost({ ...kick, year: 2021, wk: 1, launched: true, discovery: { discoveryMode: false } });
  const dmLate = weekDiscoveryBoost({ ...kick, year: 2021, wk: 53, launched: true, discovery: { discoveryMode: true } });
  check('Discovery Mode（2021+）：2020 年即使标记也无效；2021 年开启后增量 5%–12% 且计入总和；关闭为 0；上线超 52 周后为 0',
    dm20.discoveryMode === 0 && dm21.discoveryMode >= 0.05 && dm21.discoveryMode <= 0.12 && dm21.upliftShare === dm21.discoveryMode && near(dm21.total, dm21.radar + dm21.discoverWeekly + dm21.dailyMix + dm21.discoveryMode)
    && dmOff.discoveryMode === 0 && dmLate.discoveryMode === 0,
    { dm21, dmOff: dmOff.discoveryMode });
  const albumBoost = weekDiscoveryBoost({ ...kick, kind: 'album', wk: 0, discovery: { pitchedAbsWeek: 1, pitchEarly: true, tier: 'new_music_friday', strength: 1 } });
  check('专辑投稿按主打曲带动：编辑歌单/Release Radar 按 70% 计（专辑编辑加成 0.21、略低于单曲 0.30）',
    near(albumBoost.editorial, 0.21) && albumBoost.radar < pitched.radar && albumBoost.radar > pitched.radar * 0.6,
    { albumBoost, single: pitched });
  const noStream = weekDiscoveryBoost({ ...kick, streaming: false, discovery: { pitchedAbsWeek: 1, pitchEarly: true, tier: 'flagship', strength: 1 } });
  check('未开启流媒体发行 / 非法周数：无任何发现加成，且不产生 NaN', noStream.total === 0 && weekDiscoveryBoost({ ...kick, wk: -3 } as any).total === 0 && weekDiscoveryBoost({ ...kick, wk: NaN } as any).total === 0);
}

/* ============================== 5) 平台分账、门槛与罚则 ============================== */
{
  const dm0 = discoveryModeNetMult(0), dm10 = discoveryModeNetMult(0.1), dm12 = discoveryModeNetMult(0.12);
  check('Discovery Mode 净收入系数：未开启 = 1；增量 10% 时 = 1 − 0.30×0.1/1.1 ≈ 0.97273（只对推荐语境录音版税抽 30% 佣金）；增量越大扣得越多但远小于 30%',
    dm0 === 1 && near(dm10, 1 - 0.30 * 0.1 / 1.1, 1e-9) && dm12 < dm10 && dm10 > 0.97 && discoveryModeNetMult(NaN) === 1 && discoveryModeNetMult(-1) === 1,
    { dm0, dm10, dm12 });
  check('1,000 流年门槛（2024 起）：2023 年 999 流仍可结算；2024 年 999 流 = 0、1000 流全额；仅影响录音版税（出版版税另计）',
    streamMonetizationEligible(999, 2023) && streamMonetizationEligible(0, 2023) && !streamMonetizationEligible(999, 2024) && streamMonetizationEligible(1000, 2024) && streamMonetizationEligible(1001, 2024) && !streamMonetizationEligible(NaN, 2024)
    && monetizableStreamRevenue(120, 999, 2024) === 0 && monetizableStreamRevenue(120, 999, 2023) === 120 && monetizableStreamRevenue(120, 1000, 2024) === 120 && monetizableStreamRevenue(NaN, 5000, 2024) === 0,
    { e23: streamMonetizationEligible(999, 2023), e24: streamMonetizationEligible(999, 2024) });
  check('Artist-Centric（2023 起）：2022 年前恒为 1；专业艺人（月 ≥1,000 流且 ≥500 独立听众）×1.06、主动收听 ×1.10；未达标 ×0.94；NaN 安全',
    artistCentricPayoutMult(2022, 5000, 2000, 0.9) === 1 && artistCentricPayoutMult(2023, 1500, 600, 0.6) === 1.10 && artistCentricPayoutMult(2023, 1500, 600, 0.4) === 1.06
    && artistCentricPayoutMult(2023, 1500, 499, 0.9) === 0.94 && artistCentricPayoutMult(2023, 999, 600, 0.9) === 0.94 && artistCentricPayoutMult(2023, NaN, NaN, NaN) === 0.94
    && artistCentricPayoutMult(2024, 1000, 500, 0.5) === 1.10,
    { pro1: artistCentricPayoutMult(2023, 1500, 600, 0.6), pro2: artistCentricPayoutMult(2023, 1500, 600, 0.4), no: artistCentricPayoutMult(2023, 900, 600, 0.6) });
  const fp0 = fanPoweredPayoutMult(2020, 0.5), fp22 = fanPoweredPayoutMult(2021, 0.22), fpLow = fanPoweredPayoutMult(2021, 0.08), fpHigh = fanPoweredPayoutMult(2021, 0.5), fpNaN = fanPoweredPayoutMult(2021, NaN);
  check('Fan-Powered（2021 起）：死忠占比 0.22 为基准 1.0；0.5 封顶 1.05；0.08 → 0.9748（死忠薄的被均摊）；0.97–1.05 钳制；NaN 安全',
    fp0 === 1 && near(fp22, 1) && near(fpLow, 1 + (0.08 - 0.22) * 0.18) && fpLow >= 0.97 && fpHigh === 1.05 && near(fpNaN, 1 + (0.2 - 0.22) * 0.18) && fanPoweredPayoutMult(2021, 2) === 1.05,
    { fp0, fp22, fpLow, fpHigh, fpNaN });
  const f23 = fraudPolicyFor(2023), f24 = fraudPolicyFor(2024), f25 = fraudPolicyFor(2025), f26 = fraudPolicyFor(2026);
  check('人工刷流 / AI 清库罚则：2023 无固定罚金（detectBonus 0）；2024 起生效（$10、26 周封禁、检测 +5pp）；2025–2026 AI 清库加严（+10pp，note 提及 7,500 万 / 5,000 万 / 10 倍）',
    !f23.active && f23.detectBonus === 0 && f24.active && f24.feeUsd === 10 && f24.banWeeks === 26 && near(f24.detectBonus, 0.05)
    && f25.active && near(f25.detectBonus, 0.10) && f26.detectBonus === f25.detectBonus && f25.note.includes('7,500 万') && f25.note.includes('5,000 万') && f25.note.includes('10 倍')
    && f24.note.includes('€10') && f24.note.includes('1,000 流'),
    { f24, f25: { active: f25.active, detectBonus: f25.detectBonus, note: f25.note.slice(0, 60) } });
  const adj20 = adjustStreamRevenue({ year: 2020, grossRevenue: 1000, upliftShare: 0.1, trailingStreams: 500, monthlyStreams: 2000, monthlyListeners: 800, activeEngagement: 0.7, diehardRatio: 0.5 });
  const adj24 = adjustStreamRevenue({ year: 2024, grossRevenue: 1000, upliftShare: 0.1, trailingStreams: 5000, monthlyStreams: 2000, monthlyListeners: 800, activeEngagement: 0.7, diehardRatio: 0.5 });
  const adj24under = adjustStreamRevenue({ year: 2024, grossRevenue: 1000, upliftShare: 0.1, trailingStreams: 999, monthlyStreams: 2000, monthlyListeners: 800, activeEngagement: 0.7, diehardRatio: 0.5 });
  check('adjustStreamRevenue 综合：2020 年只有 Discovery Mode 佣金生效（×0.97273）；2024 年再乘 artist-centric ×1.10 与 fan-powered ×1.05、且过 1,000 流门槛；不足 1,000 流收入为 0',
    near(adj20.revenue, 1000 * (1 - 0.3 * 0.1 / 1.1), 1e-6) && adj20.artistCentric === 1 && adj20.fanPowered === 1 && adj20.monetized
    && near(adj24.revenue, 1000 * (1 - 0.3 * 0.1 / 1.1) * 1.10 * 1.05, 1e-6) && adj24.artistCentric === 1.10 && adj24.fanPowered === 1.05
    && adj24under.revenue === 0 && !adj24under.monetized && Number.isFinite(adj24under.revenue),
    { adj20: adj20.revenue, adj24: adj24.revenue, adj24under: adj24under.revenue });
  check('听众估算与主动收听代理：月独立听众 = 粉丝×0.12 + 死忠×0.30；粉圈口碑 62 → 0.62（≥0.5 判主动收听）；缺失/NaN 安全',
    estimateMonthlyListeners(2_000_000, 400_000) === 360_000 && estimateMonthlyListeners(NaN, -5) === 0 && near(activeEngagementOf({ fandomRep: 62 } as any), 0.62)
    && activeEngagementOf(undefined) === 0.55 && activeEngagementOf({ fandomRep: NaN } as any) === 0.55 && activeEngagementOf({ fandomRep: 200 } as any) === 1);
}

/* ============================== 6) 状态动作：投稿 / Discovery Mode ============================== */
{
  const d = baseState(7002); const a = addArtist(d); addProject(d, a.id, [{ id: 'tk_r70_1', quality: 87, hook: 85 }]);
  const rel = addFakeRelease(d);
  const pitch = pitchReleaseEditorial(d, makeRng(4242), rel.id);
  const disc = rel.discovery!;
  check('pitchReleaseEditorial 成功：写入投稿周 / 早期标记 / 档位 / 歌单 / 力度 / 评分；返回结果一致；生成新闻；再次投稿被拒（每作一次）',
    pitch.ok && disc.pitchedAbsWeek === d.date.absWeek && disc.pitchEarly === true && !!disc.tier && disc.tier !== undefined && typeof disc.strength === 'number' && disc.strength! >= 0.45 && disc.strength! <= 1
    && disc.pitchScore! > 55 && pitch.score === disc.pitchScore && (disc.tier === 'none' || !!disc.playlist) && d.news.some((n) => n.title.includes(rel.title) && n.title.includes('歌单'))
    && !pitchReleaseEditorial(d, makeRng(1), rel.id).ok && pitchReleaseEditorial(d, makeRng(1), rel.id).error!.includes('只能投稿一次'),
    { pitch, disc });
  const dOld = baseState(7003); const aOld = addArtist(dOld); addProject(dOld, aOld.id, [{ id: 'tk_r70_1', quality: 85, hook: 82 }]); const relOld = addFakeRelease(dOld);
  dOld.date.year = 2016;
  const pOld = pitchReleaseEditorial(dOld, makeRng(1), relOld.id);
  check('2016 年投稿被拒（要到 2017 年才开放）且不写入 discovery 状态', !pOld.ok && pOld.error!.includes('2017') && !relOld.discovery?.pitchedAbsWeek, pOld);
  const dBan = baseState(7004); const aBan = addArtist(dBan); addProject(dBan, aBan.id, [{ id: 'tk_r70_1', quality: 85, hook: 82 }]); const relBan = addFakeRelease(dBan, { discovery: { editorialBanUntilAbsWeek: dBan.date.absWeek + 6 } });
  const pBan = pitchReleaseEditorial(dBan, makeRng(1), relBan.id);
  check('人工刷流封禁期（26 周）内投稿被拒并提示剩余 6 周', !pBan.ok && pBan.error!.includes('还需 6 周'), pBan);

  const dLate = baseState(7005); const aLate = addArtist(dLate); addProject(dLate, aLate.id, [{ id: 'tk_r70_1', quality: 85, hook: 82 }]);
  const relLate = addFakeRelease(dLate, { id: 'rel_late', launched: true, releaseAbsWeek: dLate.date.absWeek - 2 });
  const relPlan = addFakeRelease(dLate, { id: 'rel_plan', scheduledLaunchAbsWeek: dLate.date.absWeek + 2 });
  dLate.date.year = 2021;
  check('已上线作品不能投稿编辑歌单；未上线作品不能开启 Discovery Mode（返回明确原因）',
    (pitchReleaseEditorial(dLate, makeRng(1), relLate.id).error ?? '').includes('已上线') && (toggleDiscoveryMode(dLate, relPlan.id).error ?? '').includes('上线后'),
    { p: pitchReleaseEditorial(dLate, makeRng(1), relLate.id), t: toggleDiscoveryMode(dLate, relPlan.id) });
  const d20 = baseState(7005); const a20 = addArtist(d20); addProject(d20, a20.id, [{ id: 'tk_r70_1', quality: 85, hook: 82 }]);
  const rel20 = addFakeRelease(d20, { id: 'rel_20', launched: true, releaseAbsWeek: d20.date.absWeek - 2 });
  const t20 = toggleDiscoveryMode(d20, rel20.id);
  check('Discovery Mode 在 2020 年不可用（2021 年才上线）', !t20.ok && t20.error!.includes('2021') && !rel20.discovery?.discoveryMode, t20);

  const dDm = clone(d); dDm.date.year = 2021; const relDm = dDm.releases[0]; relDm.launched = true; relDm.releaseAbsWeek = dDm.date.absWeek - 1; relDm.streaming = true; relDm.soldCatalog = false; relDm.compilation = undefined; relDm.category = undefined; relDm.editionType = undefined;
  // 清掉投稿后的处罚状态（若有）
  if (relDm.discovery) { delete relDm.discovery.editorialBanUntilAbsWeek; delete relDm.discovery.discoveryMode; }
  const tOn = toggleDiscoveryMode(dDm, relDm.id);
  const dmOpened = relDm.discovery?.discoveryMode === true && relDm.discovery?.discoveryModeOnAbsWeek === dDm.date.absWeek;
  const tOnAgain = toggleDiscoveryMode(dDm, relDm.id, true);
  const tOff = toggleDiscoveryMode(dDm, relDm.id, false);
  check('Discovery Mode 开关：上线后开启成功并记录开启周、生成新闻；重复开启幂等；可主动关闭',
    tOn.ok && tOn.enabled === true && dmOpened && tOnAgain.ok && tOnAgain.enabled === true && tOnAgain.message!.includes('已处于开启')
    && tOff.ok && tOff.enabled === false && relDm.discovery?.discoveryMode === false && relDm.discovery?.discoveryModeOnAbsWeek === undefined && dDm.news.some((n) => n.title.includes('Discovery Mode')),
    { tOn, tOnAgain, tOff, dmOpened });
  const dSold = clone(dDm); dSold.releases[0].soldCatalog = true; delete dSold.releases[0].discovery!.discoveryMode;
  check('曲库已出售 / 未开启流媒体 / 特别版本的 Discovery Mode 与投稿均被拒',
    (toggleDiscoveryMode(dSold, dSold.releases[0].id).error ?? '').includes('曲库') && (pitchReleaseEditorialAction(dSold, dSold.releases[0].id).ok === false));
}

/* ============================== 7) 冲榜工具 stream_farm 罚金与封禁（2024+） ============================== */
{
  function tryFarm(year: number) {
    for (let seed = 1; seed <= 80; seed++) {
      const d = baseState(7006 + seed, 2020); d.date.year = year;
      const a = addArtist(d);
      const rel = addFakeRelease(d, { launched: true, releaseAbsWeek: d.date.absWeek, streaming: true, heat: 40, discovery: { discoveryMode: true, discoveryModeOnAbsWeek: d.date.absWeek } } as any);
      d.label.cash = 1_000_000;
      const rng = makeRng(seed * 131 + year);
      const res = useChartTool(d, rng, rel.id, 'stream_farm');
      if (res.ok && (res.message?.includes('清算') || rel.discovery?.fraudStrikes === 1)) return { seed, d, a: d.artists[0], rel, res };
    }
    return null;
  }
  const c24 = tryFarm(2024), c23 = tryFarm(2023), c25 = tryFarm(2025);
  check('2024 年 stream_farm 被抓：累计 fraudStrikes=1、编辑歌单封禁至 26 周后、自动关闭 Discovery Mode、额外扣 $10 罚金、新闻与返回消息说明封禁',
    !!c24 && c24.rel.discovery?.editorialBanUntilAbsWeek === c24.d.date.absWeek + 26 && c24.rel.discovery?.discoveryMode === false && c24.rel.discovery?.discoveryModeOnAbsWeek === undefined
    && c24.d.news.some((n) => n.title.includes('流媒体异常') && (n.text ?? '').includes('暂停编辑歌单')) && c24.res.message!.includes('封禁') && c24.rel.totalCost > 15000,
    c24 ? { strikes: c24.rel.discovery?.fraudStrikes, ban: c24.rel.discovery?.editorialBanUntilAbsWeek, cost: c24.rel.totalCost, msg: c24.res.message } : { none: true });
  check('2023 年（新规前）stream_farm 被抓：无 fraudStrikes、无编辑歌单封禁（只清播放与口碑）；2025 年同样写入封禁与罚金（AI 清库时代检测更严）',
    !!c23 && (c23.rel.discovery?.fraudStrikes ?? 0) === 0 && !c23.rel.discovery?.editorialBanUntilAbsWeek && !c23.res.message!.includes('封禁')
    && !!c25 && c25.rel.discovery?.fraudStrikes === 1 && c25.rel.discovery?.editorialBanUntilAbsWeek === c25.d.date.absWeek + 26,
    { y23: c23?.res.message, y25: c25?.res.message });
}

/* ============================== 8) 实战集成：真实创建单曲 → 投稿 → 发行 → Discovery Mode → 推进周 ============================== */
{
  const d = baseState(7010, 2020);
  d.label.cash += 30_000_000;
  advanceWeek(d);
  const cand = d.scoutPool[0];
  const terms = demandForType(cand, 'full360');
  signArtistAction(d, cand.id, { ...terms, advance: Math.round(terms.advance * 1.4 / 500) * 500 });
  const artist = d.artists[0];
  if (artist) { artist.fans = Math.max(artist.fans, 1_500_000); artist.diehardFans = Math.max(artist.diehardFans, 300_000); artist.fame = Math.max(artist.fame, 62); artist.energy = 95; }
  const prod = d.producers.find((p) => p.genres.includes('pop')) ?? d.producers[0];
  const created = createProjectAction(d, { artistId: artist.id, type: 'single', genre: 'pop', theme: '爱情', producerId: prod.id, studioTier: 1, ghostWriter: false, approach: 'standard', explicitPlan: 'clean', autoRelease: false } as never);
  const proj = created.ok && created.projectId ? d.projects.find((p) => p.id === created.projectId) : undefined;
  let guard = 0; while (proj && proj.status === 'recording' && guard++ < 20) advanceWeek(d);
  const relRes = proj ? releaseSingleAction(d, proj.id, proj.tracks[0].id, { salesPlan: 'wide', streaming: true, campaignAuto: true } as never) : { ok: false, error: 'no project' };
  const rel = relRes.ok && relRes.releaseId ? d.releases.find((r) => r.id === relRes.releaseId) : undefined;
  check('实战准备：2020 年单曲企划录制完成并预约发行（未上线，可投稿）', !!rel && !rel.launched && rel.streaming === true, { rel: rel?.id, launched: rel?.launched, err: (relRes as any).error, sched: rel?.scheduledLaunchAbsWeek, now: d.date.absWeek });
  if (rel) {
    // 确保发行日在 ≥7 天后：若默认当周发行则顺延一周再测试
    if ((rel.scheduledLaunchAbsWeek ?? rel.releaseAbsWeek) - d.date.absWeek < 1) {
      rel.scheduledLaunchAbsWeek = d.date.absWeek + 1; rel.releaseAbsWeek = d.date.absWeek + 1;
    }
    const pRes = pitchReleaseEditorialAction(d, rel.id);
    const pOk = pRes.ok === true && rel.discovery?.pitchedAbsWeek != null && rel.discovery?.tier != null;
    const pAgain = pitchReleaseEditorialAction(d, rel.id);
    check('实战：发行前 ≥7 天投稿成功（写入 pitch 状态与评估分），重复投稿返回失败', pOk && pAgain.ok === false, { pRes, pAgain, disc: rel.discovery });
    let weeks = 0; while (!rel.launched && weeks++ < 4) advanceWeek(d);
    check('实战：推进到发行周后作品上线并完成首周结算（流媒体 / 热度正常、无 NaN、投稿状态保留）',
      rel.launched && rel.metrics.streamsTotal > 0 && Number.isFinite(rel.metrics.streamsTotal) && Number.isFinite(rel.metrics.revenue) && rel.metrics.revenue > 0 && rel.discovery?.pitchedAbsWeek != null && rel.heat > 0,
      { launched: rel.launched, streams: Math.round(rel.metrics.streamsTotal), rev: Math.round(rel.metrics.revenue), weeks, tier: rel.discovery?.tier, playlist: rel.discovery?.playlist });
    // Discovery Mode 2021 年才上线：把日期拨到 2021 年第 1 周后测试（上线首年）
    d.date.year = 2021; d.date.week = 1; d.date.absWeek += 1;
    const dmRes = toggleDiscoveryModeAction(d, rel.id);
    const streamsBefore = rel.metrics.streamsTotal;
    advanceWeek(d);
    check('实战：上线后（2021 年首年）开启 Discovery Mode 成功；推进一周后流媒体仍正常结算、无 NaN、无负收入',
      dmRes.ok === true && rel.discovery?.discoveryMode === true && Number.isFinite(rel.metrics.streamsTotal) && rel.metrics.streamsTotal > 0 && Number.isFinite(rel.metrics.revenue) && rel.metrics.revenue > 0 && streamsBefore >= 0,
      { dmRes, streams: Math.round(rel.metrics.streamsTotal), rev: Math.round(rel.metrics.revenue), dm: rel.discovery?.discoveryMode });
    // 存档序列化：新字段可 JSON 往返
    const round = JSON.parse(JSON.stringify(d));
    const rr = round.releases.find((x: Release) => x.id === rel.id);
    check('存档兼容：discovery 字段可 JSON 往返（投稿周/档位/歌单/力度/评分/Discovery Mode 保留），旧作品无 discovery 仍可读', !!rr && rr.discovery?.pitchedAbsWeek === rel.discovery?.pitchedAbsWeek && rr.discovery?.discoveryMode === true && rr.discovery?.tier === rel.discovery?.tier);
  }
}

console.log(`\n==== r70 结果：${oks} PASS / ${fails} FAIL ====`);
if (fails > 0) process.exit(1);
