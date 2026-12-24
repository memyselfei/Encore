/* r78 回归：AI 音乐与流媒体治理——AI 制作辅助 / 生成式单曲 / 翻唱与声音克隆 / 平台检测下架罚款 / 榜单与格莱美门槛 / 训练授权 / 未授权诉讼 / 旧存档兼容 */
import { newGame, advanceWeek, emptyFinanceReport } from '../src/game/sim';
import {
  AI_PROJECT_MODELS, AI_GENERATIVE_MODELS, AI_VOICE_OPTIONS, AI_CATALOG_OFFERS, AI_MAX_GENERATIVE_PER_YEAR, AI_MAX_COVERS_PER_YEAR,
  AI_LAWSUIT_EXPOSURE_THRESHOLD, aiPolicyFor, aiFloodPayoutFactor, aiProjectQuote, applyAiProjectAssist,
  aiGenerativeQuote, aiGenerativeCountThisYear, aiCoverQuote, aiCoverSources, aiCoverCountThisYear,
  aiCatalogDealPreview, aiCatalogTrackCount, aiOptInRefusal, aiChartEligible, aiGrammyEligible,
  evaluateAiReleaseWeek, processAiMusicWeek, addAiExposure, aiLawsuitFightOutcome, pendingAiLawsuit,
  aiReleaseBadges, aiRuleSummary, ensureAiMusicState, aiProjectFinalNote, releaseAiFromProject, releaseUsesUnlicensedAi,
} from '../src/game/aimusic';
import {
  applyAiAssistAction, createAiSingleAction, createAiCoverAction, signAiCatalogDealAction, resolveAiLawsuitAction,
} from '../src/game/actions';
import { singleChartEligible, createSingleRelease } from '../src/game/releases';
import { finalizeProject } from '../src/game/projects';
import { makeRng } from '../src/game/rng';
import { dollarScale } from '../src/game/eras';
import type { Artist, GameState, Project, Release, ReleaseAiInfo, Track } from '../src/game/types';

let fails = 0, oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { if (cond) oks++; else fails++; console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`); };
const close = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) <= eps;

function setup(opts: { year?: number; week?: number; cash?: number; artist?: Partial<Artist> } = {}) {
  const year = opts.year ?? 2026; const week = opts.week ?? 10;
  const d = newGame({ companyName: 'r78', color: '#333333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 7801 });
  d.date.year = year; d.startYear = year; d.date.week = week; d.date.absWeek = (year - 2020) * 52 + week + 50; d.label.cash = opts.cash ?? 10_000_000;
  const a = JSON.parse(JSON.stringify(d.scoutPool[0].artist)) as Artist;
  a.id = 'a78'; a.name = 'AI 测试歌手'; a.kind = 'solo'; a.traits = []; a.conditions = []; a.fame = 70; a.fans = 2_000_000; a.diehardFans = 450_000; a.buzz = 48;
  a.fandomRep = 60; a.publicRep = 62; a.energy = 85; a.stress = 12; a.happiness = 62; a.tourId = null; a.booking = null; a.promoCycle = null; a.training = null; a.rehab = null; a.reinvention = null; a.cooldowns = {};
  a.prefs = { ...(a.prefs ?? {}), artistic: 45 } as Artist['prefs'];
  a.contract = { ...a.contract, type: 'full360', bookingShare: 0.35, publishingShare: 0, royalty: 0.15, advance: 0, recouped: 0, albumsRequired: 0, albumsDelivered: 0 } as unknown as Artist['contract'];
  Object.assign(a, opts.artist ?? {});
  d.artists.push(a);
  return { d, a: d.artists[0] };
}

function dummyProject(over: Partial<Project> = {}): Project {
  const t: Track = { id: 'tk_base', title: 'Base Track', trackNo: 1, quality: 60, hook: 60, durationSec: 200, note: 'base', genre: 'pop' };
  return {
    id: 'pr_base', artistId: 'a78', title: 'Base Project', type: 'single', genre: 'pop', theme: '测试', cover: { palette: 1, pattern: 1, font: 0, shape: 0 },
    status: 'recording', createdAbsWeek: 0, createdYear: 2026, weeksTotal: 4, weeksLeft: 4, progress: 0, producerId: 'p0', studioTier: 1,
    ghostWriter: false, approach: 'standard', explicitPlan: 'clean', cohesion: 70, funnel: 0, weeklyCost: 1000, totalCost: 1000, energyDrain: 4,
    notes: [], trackCount: 1, tracks: [], mastered: false, preHype: 0, autoRelease: false, preSinglesReleased: 0, tempoLabel: '', moodLabel: '', ...over,
  };
}

function addHumanRelease(setupObj: { d: GameState; a: Artist }, opts: { id?: string; title?: string; tracks?: number; year?: number; soldCatalog?: boolean; album?: boolean; launched?: boolean; ai?: ReleaseAiInfo } = {}) {
  const { d, a } = setupObj;
  const n = opts.tracks ?? 1;
  const id = opts.id ?? `rel_h${d.releases.length + 1}`;
  const pid = `pr_h${d.projects.length + 1}`;
  const tracks: Track[] = Array.from({ length: n }, (_, i) => ({ id: `tk_${id}_${i}`, title: `${opts.title ?? 'Human Song'} ${i + 1}`, trackNo: i + 1, quality: 80 - i, hook: 78 - i, durationSec: 200, note: 'human', genre: a.genre }));
  const project: Project = dummyProject({ id: pid, artistId: a.id, title: opts.title ?? 'Human Song', type: n > 1 || opts.album ? 'album' : 'single', status: 'released', tracks, trackCount: n });
  const rel = {
    id, kind: n > 1 || opts.album ? 'album' : 'single', artistId: a.id, projectId: pid, trackIds: tracks.map((t) => t.id), title: opts.title ?? 'Human Song', genre: a.genre,
    releaseAbsWeek: d.date.absWeek - 10, releaseYear: opts.year ?? d.date.year, launched: opts.launched ?? true, soldCatalog: !!opts.soldCatalog,
    cover: { palette: 2, pattern: 2, font: 0, shape: 0 }, totalStreams: 0, totalRevenue: 0, ai: opts.ai,
  } as unknown as Release;
  d.projects.push(project);
  d.releases.push(rel);
  return { project, rel };
}

function freshReport(d: GameState) {
  return emptyFinanceReport(d.date.year, d.date.week, d.date.absWeek, d.label.cash);
}

/* 1) 时间线 / 模型定义 / 政策与洪流系数 */
{
  check('模型与年代：AI 混音 2018 起、生成式共创 2023 起；Suno 2023 / Udio 2024 / 授权模型 2026；声线授权 2023/2025/2023；4 项训练授权交易（2025 起 1 项 + 2026 起 3 项）',
    AI_PROJECT_MODELS.length === 2 && AI_PROJECT_MODELS[0].fromYear === 2018 && AI_PROJECT_MODELS[0].weeklyMult < 1 && AI_PROJECT_MODELS[1].fromYear === 2023 && AI_PROJECT_MODELS[1].progressBoost === 12
    && AI_GENERATIVE_MODELS.find((m) => m.id === 'suno')?.fromYear === 2023 && AI_GENERATIVE_MODELS.find((m) => m.id === 'udio')?.fromYear === 2024
    && AI_GENERATIVE_MODELS.find((m) => m.id === 'licensed')?.fromYear === 2026 && AI_GENERATIVE_MODELS.find((m) => m.id === 'licensed')?.route === 'licensed'
    && AI_VOICE_OPTIONS.length === 3 && AI_VOICE_OPTIONS.find((v) => v.id === 'licensed')?.fromYear === 2025 && AI_VOICE_OPTIONS.find((v) => v.id === 'unlicensed')?.riskPoints === 5
    && AI_CATALOG_OFFERS.length === 4 && AI_CATALOG_OFFERS.filter((o) => o.fromYear >= 2026).length === 3 && AI_MAX_GENERATIVE_PER_YEAR === 12 && AI_MAX_COVERS_PER_YEAR === 8 && AI_LAWSUIT_EXPOSURE_THRESHOLD === 8,
    { models: AI_GENERATIVE_MODELS.map((m) => `${m.id}:${m.fromYear}:${m.route}`), offers: AI_CATALOG_OFFERS.map((o) => `${o.id}:${o.fromYear}`) });
  const p22 = aiPolicyFor(2022), p23 = aiPolicyFor(2023), p24 = aiPolicyFor(2024), p25 = aiPolicyFor(2025), p26 = aiPolicyFor(2026), p27 = aiPolicyFor(2027);
  check('平台治理政策阶梯：2023 无检测+新鲜度 1.10；2024 第 3 周补标 ×0.55；2025 第 2 周补标 ×0.40 + 罚款 / 第 4 周隐藏下架 / 克隆第 3 周下架；2026 当周补标 ×0.30 / 隐藏第 2 周下架 / 未授权模型第 6 周下架 / 克隆第 1 周下架 / 全 AI 不进榜；2027+ 更严',
    p22.autoLabelWeek === Infinity && close(p23.novelty, 1.10) && p23.autoLabelWeek === Infinity && p23.fine === 0
    && p24.autoLabelWeek === 2 && close(p24.unlabeledMult, 0.55) && p24.voiceUnlicensedRemoveWeek === 6 && p24.hiddenRemoveWeek === Infinity && p24.fine === 0
    && p25.autoLabelWeek === 1 && close(p25.unlabeledMult, 0.40) && p25.hiddenRemoveWeek === 4 && p25.voiceUnlicensedRemoveWeek === 3 && p25.fine > 0 && p25.removeFine > 0
    && p26.autoLabelWeek === 0 && close(p26.unlabeledMult, 0.30) && close(p26.licensedMult, 0.90) && close(p26.unlicensedLabeledMult, 0.55) && p26.hiddenRemoveWeek === 2 && p26.unlicensedRemoveWeek === 6 && p26.voiceUnlicensedRemoveWeek === 1 && p26.chartAllAiAllowed === false && p26.fine > p25.fine
    && p27.chartAllAiAllowed === false && p27.licensedMult < p26.licensedMult && p27.unlicensedRemoveWeek < p26.unlicensedRemoveWeek,
    { p24: [p24.autoLabelWeek, p24.unlabeledMult], p25: [p25.autoLabelWeek, p25.unlabeledMult, p25.fine, p25.hiddenRemoveWeek], p26: [p26.autoLabelWeek, p26.unlabeledMult, p26.licensedMult, p26.unlicensedLabeledMult, p26.fine] });
  check('AI 洪流稀释系数：2022 及以前 = 1；2023 1.0 → 2024 0.985 → 2025 0.96 → 2026 0.93 → 2027 0.915（单调递减）；所有年份规则摘要可生成',
    close(aiFloodPayoutFactor(2022), 1) && close(aiFloodPayoutFactor(2023), 1) && close(aiFloodPayoutFactor(2024), 0.985) && close(aiFloodPayoutFactor(2025), 0.96) && close(aiFloodPayoutFactor(2026), 0.93) && close(aiFloodPayoutFactor(2027), 0.915)
    && aiRuleSummary(2026).length === 5 && aiRuleSummary(2020).join('|').includes('2018'),
    { flood: [2022, 2023, 2024, 2025, 2026, 2027].map((y) => aiFloodPayoutFactor(y)) });
}

/* 2) AI 制作辅助：报价 / 应用 / 拦截 / 完成加成 / 元数据 */
{
  const old = setup({ year: 2017 });
  const qOld = aiProjectQuote(dummyProject(), 'assist', 2017);
  const s18 = setup({ year: 2018, cash: 30_000 }); s18.d.projects.push(dummyProject()); const q18 = aiProjectQuote(s18.d.projects[0], 'assist', 2018);
  const s23 = setup({ year: 2023, cash: 40_000 }); s23.d.projects.push(dummyProject({ progress: 20, weeklyCost: 2000 })); const q23 = aiProjectQuote(s23.d.projects[0], 'cocreate', 2023);
  const noCocreate = aiProjectQuote(dummyProject(), 'cocreate', 2022);
  check('制作辅助报价：2018 前 assist / 2023 前 cocreate 拒绝；非录制中 / 重复 / 合集拒绝；2018 assist 约 $2K×CPI、周成本 ×0.78；2023 cocreate 约 $3.2K×CPI、周成本 ×0.58、进度 +12pp、人类 65',
    !qOld.ok && (qOld.reason ?? '').includes('2018') && q18.ok && q18.weeklyMult === 0.78 && q18.humanShare === 88 && q18.setupFee > 0
    && q23.ok && q23.weeklyMult === 0.58 && q23.progressBoost === 12 && q23.humanShare === 65 && !noCocreate.ok
    && !aiProjectQuote(dummyProject({ status: 'finished' }), 'assist', 2023).ok && !aiProjectQuote(dummyProject({ ai: { modelId: 'assist', modelName: 'x', kind: 'assist', route: 'licensed', humanShare: 88, appliedAbsWeek: 1, setupFee: 100, weeklyMult: 0.78 } }), 'assist', 2023).ok
    && !aiProjectQuote(dummyProject({ collection: true }), 'assist', 2023).ok,
    { q18: [q18.setupFee, q18.weeklyMult], q23: [q23.setupFee, q23.weeklyMult, q23.progressBoost] });
  const { d, a } = setup({ year: 2023, cash: 50_000 }); d.projects.push(dummyProject({ id: 'pr_ai', progress: 20, weeklyCost: 2000, totalCost: 1500 }));
  const cash0 = d.label.cash, c0 = d.label.totalCosts ?? 0, p = d.projects[0];
  const res = applyAiProjectAssist(d, 'pr_ai', 'cocreate');
  check('应用 AI 共创：扣接入费、累计成本、周成本 ×0.58、进度 +12pp（并重算 weeksLeft）、写入项目 ai 与日志、新闻；重复接入 / 现金不足 / 不存在拦截',
    res.ok && res.cost === q23.setupFee && Math.round(cash0 - d.label.cash) === q23.setupFee && Math.round((d.label.totalCosts ?? 0) - c0) === q23.setupFee
    && p.weeklyCost === Math.round(2000 * 0.58) && p.progress === 32 && p.ai?.kind === 'cocreate' && p.ai.humanShare === 65 && p.notes.some((n) => n.text.includes('生成式 AI 共创'))
    && d.news[0].title.includes('AI 共创') && !applyAiProjectAssist(d, 'pr_ai', 'cocreate').ok && !applyAiProjectAssist(d, 'nope', 'assist').ok
    && (() => { const poor = setup({ year: 2023, cash: 100 }); poor.d.projects.push(dummyProject()); return !applyAiProjectAssist(poor.d, 'pr_base', 'assist').ok; })()
    && Math.abs((a.happiness ?? 60) - 62) < 1e-6, // 艺术倾向 45 不扣快乐
    { res, weeklyCost: p.weeklyCost, progress: p.progress, ai: p.ai, happy: a.happiness });
  // 高艺术倾向 cocreate 扣快乐；assist 不扣
  const art = setup({ year: 2023, cash: 90_000, artist: { prefs: { ...setup().a.prefs, artistic: 80 } as Artist['prefs'] } });
  art.d.projects.push(dummyProject({ id: 'p1' }), dummyProject({ id: 'p2' }));
  const h0 = art.a.happiness ?? 60;
  applyAiProjectAssist(art.d, 'p1', 'cocreate');
  const afterCo = art.a.happiness ?? 60;
  art.d.projects.push(dummyProject({ id: 'p3' }));
  applyAiProjectAssist(art.d, 'p3', 'assist');
  check('高艺术倾向艺人（≥70）接入生成式共创：快乐 −2；AI 混音辅助不扣快乐；AI 项目元数据可转 assisted 作品信息（人类 65 ≥60 → 可报名格莱美）',
    Math.abs((h0 - 2) - afterCo) < 1e-6 && Math.abs(afterCo - (art.a.happiness ?? 60)) < 1e-6 && releaseAiFromProject(art.d.projects[0].ai)?.mode === 'assisted'
    && releaseAiFromProject(art.d.projects[0].ai)?.humanShare === 65 && aiGrammyEligible(releaseAiFromProject(art.d.projects[0].ai), 2026) === true && aiChartEligible(releaseAiFromProject(art.d.projects[0].ai), 2026) === true
    && aiProjectFinalNote(art.d.projects[0]).includes('生成式 AI 共创'),
    { h0, afterCo, afterAssist: art.a.happiness });
  // 真实完成项目：用同一随机种子对照纯人工 / assist / cocreate 的 finalizeProject 结果
  const runFin = (kind: 'none' | 'assist' | 'cocreate') => {
    const s = setup({ year: 2026, cash: 1_000_000 });
    const p = dummyProject({ id: `pr_fin_${kind}`, title: `最终曲 ${kind}`, status: 'recording', genre: s.a.genre, trackCount: 1 });
    if (kind !== 'none') p.ai = { modelId: kind, modelName: kind === 'assist' ? 'AI 混音 / 母带助手' : '生成式 AI 共创（编曲 / 词曲草案）', kind, route: 'licensed', humanShare: kind === 'assist' ? 88 : 65, appliedAbsWeek: s.d.date.absWeek, setupFee: 1000, weeklyMult: kind === 'assist' ? 0.78 : 0.58 };
    s.d.projects.push(p);
    finalizeProject(s.d, p, s.a, makeRng(4242));
    return { s, p };
  };
  const finBase = runFin('none'), finAssist = runFin('assist'), finCo = runFin('cocreate');
  const baseQ = finBase.p.tracks[0].quality, assistQ = finAssist.p.tracks[0].quality, coQ = finCo.p.tracks[0].quality;
  const finRel = createSingleRelease(finAssist.s.d, makeRng(7), finAssist.p.id, finAssist.p.tracks[0].id, { salesPlan: 'wide' });
  check('真实 finalizeProject：AI 混音辅助使成品质量较同种子纯人工 +1、AI 共创质量变化在 −2..+4 / 抓耳 +0..+2、日志记录；单曲发行后 Release.ai = assisted（人类 88、可进榜 / 可报名格莱美）',
    finBase.p.status === 'finished' && finAssist.p.status === 'released' && finCo.p.status === 'finished'
    && assistQ === Math.min(99, baseQ + 1) && coQ >= baseQ - 2 && coQ <= baseQ + 4
    && finCo.p.tracks[0].hook >= finBase.p.tracks[0].hook && finCo.p.tracks[0].hook <= finBase.p.tracks[0].hook + 2
    && finAssist.p.notes.some((n) => n.text.includes('AI 混音 / 母带辅助结算')) && finCo.p.notes.some((n) => n.text.includes('生成式 AI 共创结算'))
    && finRel.ok && finRel.release?.ai?.mode === 'assisted' && finRel.release.ai.humanShare === 88 && aiChartEligible(finRel.release.ai, 2026) && aiGrammyEligible(finRel.release.ai, 2026),
    { baseQ, assistQ, coQ, baseH: finBase.p.tracks[0].hook, coH: finCo.p.tracks[0].hook, ai: finRel.release?.ai });
}

/* 3) 生成式 AI 单曲（2023 / 2026 授权；上限；拦截；真实发行 + 每周治理） */
{
  const before = setup({ year: 2022, cash: 5_000_000 });
  const q22 = aiGenerativeQuote(before.d, before.a.id, 'suno');
  const s24 = setup({ year: 2024, cash: 5_000_000 });
  const q24 = aiGenerativeQuote(s24.d, s24.a.id, 'suno');
  const q26Lic = aiGenerativeQuote(s24.d, s24.a.id, 'licensed');
  const s26 = setup({ year: 2026, cash: 5_000_000 });
  const q26 = aiGenerativeQuote(s26.d, s26.a.id, 'suno');
  const q26L = aiGenerativeQuote(s26.d, s26.a.id, 'licensed');
  const mgmt = setup({ year: 2026, cash: 5_000_000, artist: { contract: { ...setup().a.contract, type: 'management' } as never } });
  const poor = setup({ year: 2026, cash: 100 });
  check('生成式单曲报价：2022 拒绝；2024 可用 Suno 但不能用 2026 授权模型；2026 可用授权模型（成本更高、风险 0、分成 10%）；经纪约 / 现金不足拒绝；成本按 CPI',
    !q22.ok && (q22.reason ?? '').includes('2023') && q24.ok && q24.cost > 0 && q24.riskPoints === 3 && !q26Lic.ok && (q26Lic.reason ?? '').includes('2026')
    && q26.ok && q26L.ok && q26L.cost > q26.cost && q26L.riskPoints === 0 && q26L.rightsShare === 0.10 && q26.generatedThisYear === 0 && q26.remaining === 12
    && !aiGenerativeQuote(mgmt.d, mgmt.a.id, 'suno').ok && !aiGenerativeQuote(poor.d, poor.a.id, 'suno').ok,
    { q24: [q24.cost, q24.riskPoints], q26: [q26.cost, q26.riskPoints], q26L: [q26L.cost, q26L.riskPoints, q26L.rightsShare], pre: q22.reason });
  // 真实 action 创建：2026 licensed 标注
  const s = setup({ year: 2026, cash: 2_000_000 });
  const cash0 = s.d.label.cash, rev0 = s.d.label.totalRevenue ?? 0, rel0 = s.d.releases.length, pj0 = s.d.projects.length, ex0 = s.d.aiMusic?.exposure ?? 0;
  const act = createAiSingleAction(s.d, s.a.id, { modelId: 'licensed', disclosure: true, title: '授权生成曲' });
  const rel = s.d.releases[s.d.releases.length - 1];
  const tk = s.d.projects[s.d.projects.length - 1].tracks[0];
  check('createAiSingleAction（2026 授权模型 + 标注）：扣成本、新增 finished 单曲企划 + 全 AI 单曲（withheld / streaming / 未上架）、Release.ai 完整、人类贡献 16–24%、无未授权风险、年度计数 +1、新闻与消息',
    act.ok && !!act.releaseId && s.d.releases.length === rel0 + 1 && s.d.projects.length === pj0 + 1 && Math.round(cash0 - s.d.label.cash) === act.cost && Math.round((s.d.label.totalRevenue ?? 0) - rev0) === 0
    && rel.id === act.releaseId && rel.ai?.mode === 'generative' && rel.ai.modelId === 'licensed' && rel.ai.route === 'licensed' && rel.ai.disclosure === true && rel.ai.rightsShare === 0.10 && rel.ai.humanShare >= 16 && rel.ai.humanShare <= 24
    && rel.onSale === false && rel.salesPlan === 'withheld' && rel.streaming === true && tk.aiGenerated === true && tk.quality >= 65 && tk.quality <= 89 && s.d.projects[s.d.projects.length - 1].status === 'released'
    && (s.d.aiMusic?.exposure ?? 0) === ex0 && (s.d.aiMusic?.totalAiReleases ?? 0) === 1 && aiGenerativeCountThisYear(s.d) === 1 && s.d.news[0].title.includes('AI 生成单曲')
    && aiReleaseBadges(rel.ai).some((b) => b.text.includes('全 AI')) && aiReleaseBadges(rel.ai).some((b) => b.text.includes('授权模型')) && aiReleaseBadges(rel.ai).some((b) => b.text.includes('已标注')),
    { act, ai: rel.ai, quality: tk.quality, hook: tk.hook, cashDelta: cash0 - s.d.label.cash });
  check('AI 单曲资格：2026 授权全 AI 仍不进主榜（人类贡献 <50）、不具格莱美资格；singleChartEligible 返回 false；2025 同曲仍可进榜',
    singleChartEligible(rel, 2026) === false && singleChartEligible({ ...rel, ai: { ...rel.ai!, humanShare: 20 } } as Release, 2025) === true && aiGrammyEligible(rel.ai, 2026) === false && aiChartEligible(rel.ai, 2026) === false);
  // 推进一周：上线 + 有流媒体收入
  const weeks = [advanceWeek(s.d)];
  const relAfter = weeks[0].releases.find((r) => r.id === rel.id)!;
  check('AI 单曲推进一周：正式上线、登录流媒体并产生播放（授权模型 ×0.90 × 洪流 0.93 × 0.90 分成；2026 流媒体池系数生效），历史记录写入，无隐藏检测',
    relAfter.launched === true && relAfter.history.length === 1 && (relAfter.totalStreams ?? 0) > 0 && relAfter.ai?.flagged !== true && relAfter.ai?.removed !== true
    && (relAfter.totalRevenue ?? 0) > 0,
    { launched: relAfter.launched, streams: relAfter.totalStreams, rev: relAfter.totalRevenue, metrics: relAfter.metrics?.streamsTotal, ai: relAfter.ai });
  // 2023 unlicensed 标注：风险 +3，并验证上限与禁令
  const old = setup({ year: 2023, cash: 2_000_000 });
  const r1 = createAiSingleAction(old.d, old.a.id, { modelId: 'suno', disclosure: true });
  let okCount = r1.ok; let guard = 0;
  while (okCount && guard < 20) { const rr = createAiSingleAction(old.d, old.a.id, { modelId: 'suno', disclosure: false }); if (!rr.ok) break; okCount = true; guard++; }
  const over = createAiSingleAction(old.d, old.a.id, { modelId: 'suno', disclosure: true });
  check('2023 Suno 单曲：未授权风险 +3/首、未标注允许（2023 无检测）；年度上限 12 首（第 13 首拒绝）；未授权禁令期内创建未授权单曲被拦截（但授权模型仍可）',
    r1.ok && (old.d.aiMusic?.exposure ?? 0) >= 3 && aiGenerativeCountThisYear(old.d) === 12 && !over.ok && (over.error ?? '').includes('上限 12')
    && (() => {
      const b = setup({ year: 2026, cash: 5_000_000 });
      ensureAiMusicState(b.d).unlicensedBanUntilAbsWeek = b.d.date.absWeek + 20;
      const qU = aiGenerativeQuote(b.d, b.a.id, 'suno'); const qL = aiGenerativeQuote(b.d, b.a.id, 'licensed');
      const actU = createAiSingleAction(b.d, b.a.id, { modelId: 'suno', disclosure: true });
      const actL = createAiSingleAction(b.d, b.a.id, { modelId: 'licensed', disclosure: true });
      return !qU.ok && (qU.reason ?? '').includes('禁令') && !actU.ok && qL.ok && actL.ok;
    })(),
    { exposure: old.d.aiMusic?.exposure, count: aiGenerativeCountThisYear(old.d), over: over.error });
}

/* 4) 平台治理周结算：补标 / 降流 / 下架 / 罚款 / 去重 */
{
  const mk = (year: number, ai: ReleaseAiInfo) => {
    const s = setup({ year });
    const rel = { id: `r_${year}_${ai.mode}_${ai.route}_${ai.disclosure}`, title: '测试 AI 曲', artistId: s.a.id, ai } as unknown as Release;
    s.d.releases.push(rel);
    return { ...s, rel };
  };
  const baseAi: ReleaseAiInfo = { mode: 'generative', modelId: 'suno', modelName: 'Suno', route: 'unlicensed', disclosure: false, humanShare: 12, rightsShare: 0 };
  const w23 = mk(2023, { ...baseAi });
  const o23 = evaluateAiReleaseWeek(w23.d, w23.rel, 2023, 0);
  const w24 = mk(2024, { ...baseAi });
  const o24a = evaluateAiReleaseWeek(w24.d, w24.rel, 2024, 0);
  const o24b = evaluateAiReleaseWeek(w24.d, w24.rel, 2024, 2);
  const o24c = evaluateAiReleaseWeek(w24.d, w24.rel, 2024, 3);
  check('2023 未标注全 AI：无检测、新鲜度 ×1.10；2024 第 1–2 周不罚，第 3 周（wk=2）被强制补标 ×0.55 并进入 flagged，之后不重复罚、状态保持',
    o23.flaggedNow === false && close(o23.streamMult, 1.10) && o23.fine === 0 && !w23.rel.ai?.flagged
    && o24a.flaggedNow === false && close(o24a.streamMult, 1.04 * 0.95) && o24b.flaggedNow === true && o24b.autoLabeledNow === true && close(o24b.streamMult, 0.55) && w24.rel.ai?.flagged === true && w24.rel.ai?.autoLabeled === true
    && o24c.flaggedNow === false && close(o24c.streamMult, 0.55),
    { o23, o24a, o24b, o24c, ai: w24.rel.ai });
  const w25 = mk(2025, { ...baseAi });
  const p25 = aiPolicyFor(2025);
  const o25a = evaluateAiReleaseWeek(w25.d, w25.rel, 2025, 0);
  const o25b = evaluateAiReleaseWeek(w25.d, w25.rel, 2025, 1);
  const o25c = evaluateAiReleaseWeek(w25.d, w25.rel, 2025, 1);
  const beforeRemove = w25.rel.ai?.removed;
  const o25d = evaluateAiReleaseWeek(w25.d, w25.rel, 2025, 4);
  const o25e = evaluateAiReleaseWeek(w25.d, w25.rel, 2025, 5);
  check('2025 隐瞒全 AI：第 1 周无罚，第 2 周（wk=1）强制补标 + 降流 ×0.40 + 罚款（仅一次），第 5 周（wk=4）下架停付 + 追加罚款，之后持续 0；strikes +1',
    o25a.flaggedNow === false && close(o25a.streamMult, 0.85) && o25b.flaggedNow === true && o25b.fine === p25.fine && close(o25b.streamMult, 0.40) && o25c.flaggedNow === false && o25c.fine === 0
    && beforeRemove !== true && o25d.removedNow === true && o25d.streamMult === 0 && o25d.fine === p25.removeFine && w25.rel.ai?.removed === true && o25e.streamMult === 0 && o25e.fine === 0 && (w25.rel.ai?.strikes ?? 0) === 1
    && (w25.d.aiMusic?.totalFines ?? 0) === p25.fine + p25.removeFine,
    { p25: [p25.fine, p25.removeFine], o25a, o25b, o25d, o25e, beforeRemove, totalFines: w25.d.aiMusic?.totalFines, ai: w25.rel.ai });
  // 2026 授权标注 vs 未授权标注 vs 隐瞒
  const lic = mk(2026, { mode: 'generative', modelId: 'licensed', modelName: '授权', route: 'licensed', disclosure: true, humanShare: 20, rightsShare: 0.10 });
  const licOut = evaluateAiReleaseWeek(lic.d, lic.rel, 2026, 0);
  const licRemoved = evaluateAiReleaseWeek(lic.d, lic.rel, 2026, 6);
  const unlic = mk(2026, { ...baseAi, disclosure: true });
  const unlicOut = evaluateAiReleaseWeek(unlic.d, unlic.rel, 2026, 0);
  const unlicRemoved = evaluateAiReleaseWeek(unlic.d, unlic.rel, 2026, 6);
  const hid = mk(2026, { ...baseAi, disclosure: false });
  const hid0 = evaluateAiReleaseWeek(hid.d, hid.rel, 2026, 0);
  const hid2 = evaluateAiReleaseWeek(hid.d, hid.rel, 2026, 2);
  check('2026 三路线：授权+标注（×0.90、收入 ×0.81，不下架）；未授权+标注（×0.55，第 7 周 wk=6 下架）；隐瞒（当周补标 ×0.30 + 罚款，第 3 周 wk=2 下架）',
    close(licOut.streamMult, 0.90) && close(licOut.revenueMult, 0.90 * 0.90) && licOut.flaggedNow === false && licRemoved.streamMult > 0 && !lic.rel.ai?.flagged
    && close(unlicOut.streamMult, 0.55) && unlicOut.flaggedNow === false && unlicRemoved.removedNow === true && unlicRemoved.streamMult === 0
    && hid0.flaggedNow === true && close(hid0.streamMult, 0.30) && hid0.fine === aiPolicyFor(2026).fine && hid2.removedNow === true && hid2.streamMult === 0,
    { lic: licOut, unlicOut, unlicRemoved, hid0, hid2 });
  // 未授权声线克隆：即使标注，2026 第 2 周下架；授权声音库可活；新鲜度衰减
  const uv = mk(2026, { mode: 'voice_cover', modelId: 'unlicensed', modelName: '未授权克隆', route: 'unlicensed', disclosure: true, humanShare: 35, rightsShare: 0, voice: { kind: 'unlicensed', name: '未授权声线克隆', licensed: false, royaltyShare: 0 }, buzz: 1.38 });
  const uv0 = evaluateAiReleaseWeek(uv.d, uv.rel, 2026, 0);
  const uv1 = evaluateAiReleaseWeek(uv.d, uv.rel, 2026, 1);
  const lv = mk(2026, { mode: 'voice_cover', modelId: 'licensed', modelName: '授权声音库', route: 'licensed', disclosure: true, humanShare: 50, rightsShare: 0.15, voice: { kind: 'licensed', name: '授权声音库', licensed: true, royaltyShare: 0.15 }, buzz: 1.14 });
  const lv0 = evaluateAiReleaseWeek(lv.d, lv.rel, 2026, 0);
  const lv7 = evaluateAiReleaseWeek(lv.d, lv.rel, 2026, 7);
  const lv8 = evaluateAiReleaseWeek(lv.d, lv.rel, 2026, 8);
  check('AI 翻唱治理：未授权克隆标注后第 1 周仍带新鲜度 ×1.38（再乘未授权 ×0.55），第 2 周（wk=1）立即下架 + 人格权风险点；授权声线 + 标注正常存活、收入扣 15% 分成、前 8 周新鲜度线性衰减（第 9 周 wk=8 回到 ×0.90）',
    close(uv0.streamMult, 0.55 * 1.38) && uv0.removedNow === false && uv1.removedNow === true && uv1.streamMult === 0 && (uv.d.aiMusic?.exposure ?? 0) > 0
    && close(lv0.streamMult, 0.90 * 1.14) && close(lv0.revenueMult, 0.90 * 1.14 * 0.85) && lv7.streamMult > 0 && lv7.removedNow === false && close(lv7.streamMult, 0.90 * 1.0175) && close(lv8.streamMult, 0.90),
    { uv0, uv1, lv0, lv7, lv8, exposure: uv.d.aiMusic?.exposure });
  // AI 辅助项目永远中性
  const ass = mk(2026, { mode: 'assisted', modelId: 'assist', modelName: '混音', route: 'licensed', disclosure: true, humanShare: 88, rightsShare: 0 });
  const assOut = evaluateAiReleaseWeek(ass.d, ass.rel, 2026, 0);
  check('AI 辅助作品任何年代均中性（×1 / 无罚款 / 无检测），不受平台全 AI 治理影响', assOut.streamMult === 1 && assOut.revenueMult === 1 && assOut.fine === 0 && !ass.rel.ai?.flagged);
}

/* 5) 榜单 / 格莱美资格与资格矩阵 */
{
  const ai = (over: Partial<ReleaseAiInfo>): ReleaseAiInfo => ({ mode: 'generative', modelId: 'x', modelName: 'x', route: 'unlicensed', disclosure: true, humanShare: 12, rightsShare: 0, ...over });
  check('主榜资格：2025 及以前全 AI 可进榜；2026 起全 AI（人类 <50）不进榜，授权+标注+人类 ≥50 可例外；未授权 AI 翻唱不进榜，授权声线+人类 ≥50 可进；AI 辅助始终可进',
    aiChartEligible(ai({}), 2025) === true && aiChartEligible(ai({}), 2026) === false && aiChartEligible(ai({ route: 'licensed', humanShare: 60 }), 2026) === true
    && aiChartEligible(ai({ route: 'licensed', humanShare: 60, disclosure: false }), 2026) === false && aiChartEligible(ai({ route: 'licensed', humanShare: 20 }), 2026) === false
    && aiChartEligible(ai({ mode: 'voice_cover', route: 'unlicensed', humanShare: 60, voice: { kind: 'unlicensed', name: 'x', licensed: false, royaltyShare: 0 } }), 2026) === false
    && aiChartEligible(ai({ mode: 'voice_cover', route: 'licensed', humanShare: 50, voice: { kind: 'licensed', name: 'x', licensed: true, royaltyShare: 0 } }), 2026) === true
    && aiChartEligible(ai({ mode: 'assisted', humanShare: 65 }), 2026) === true);
  check('格莱美资格：2023 前无 AI 限制；2023 起 AI 辅助人类贡献 ≥60 可报名（assist 88 / cocreate 65 均合格；人类 <60 不合格）；全 AI 生成与 AI 翻唱一律不具资格',
    aiGrammyEligible(ai({}), 2022) === true && aiGrammyEligible(ai({ mode: 'assisted', humanShare: 88 }), 2023) === true && aiGrammyEligible(ai({ mode: 'assisted', humanShare: 65 }), 2026) === true
    && aiGrammyEligible(ai({ mode: 'assisted', humanShare: 55 }), 2026) === false && aiGrammyEligible(ai({}), 2026) === false && aiGrammyEligible(ai({ mode: 'voice_cover', humanShare: 60, voice: { kind: 'licensed', name: 'x', licensed: true, royaltyShare: 0 } }), 2026) === false);
}

/* 6) AI 翻唱报价 / 发行 / 底本约束 / 同底本同声线限额 */
{
  const s = setup({ year: 2026, cash: 5_000_000 });
  const human = addHumanRelease(s, { title: '人类原曲', tracks: 1 });
  const album = addHumanRelease(s, { title: '人类专辑', tracks: 8, album: true });
  const sold = addHumanRelease(s, { title: '已售曲库', tracks: 1, soldCatalog: true });
  const aiGen = addHumanRelease(s, { title: '全 AI 原创', tracks: 1 });
  aiGen.rel.ai = { mode: 'generative', modelId: 'suno', modelName: 'Suno', route: 'unlicensed', disclosure: true, humanShare: 12, rightsShare: 0 };
  // 无用但确保引用
  void sold;
  const sources = aiCoverSources(s.d, s.a.id);
  const qSelf = aiCoverQuote(s.d, s.a.id, human.rel.id, 'self');
  const qU = aiCoverQuote(s.d, s.a.id, human.rel.id, 'unlicensed');
  const qBadSold = aiCoverQuote(s.d, s.a.id, sold.rel.id, 'self');
  const qBadAi = aiCoverQuote(s.d, s.a.id, aiGen.rel.id, 'self');
  const qAlbum = aiCoverQuote(s.d, s.a.id, album.rel.id, 'self');
  check('翻唱素材：只列已上线原创 / AI 辅助（排除已售曲库、全 AI 原创）；报价按底本质/钩（专辑取均）与声线加成、成本、风险、人类贡献；无可用底本 / 未到年代 / 经济约 / 现金不足拒绝',
    sources.length === 2 && sources.every((x) => x.release.id === human.rel.id || x.release.id === album.rel.id) && qSelf.ok && qSelf.cost > 0 && qSelf.humanShare === 60 && qSelf.riskPoints === 0 && qSelf.licensed === true
    && qU.ok && qU.riskPoints === 5 && qU.cost < qSelf.cost && qU.humanShare === 35 && qU.licensed === false && !qBadSold.ok && !qBadAi.ok && qAlbum.ok && qAlbum.sourceQuality === 77
    && !aiCoverQuote(setup({ year: 2022 }).d, 'a78', human.rel.id, 'self').ok,
    { sources: sources.map((x) => [x.title, x.quality, x.hook]), qSelf: [qSelf.cost, qSelf.sourceQuality, qSelf.qualityMin, qSelf.qualityMax], qU: [qU.cost, qU.riskPoints], sold: qBadSold.reason, ai: qBadAi.reason });
  // 实际发行：未授权克隆 + 标注（2026 第 1 周下架）
  const cash0 = s.d.label.cash, ex0 = s.d.aiMusic?.exposure ?? 0;
  const act = createAiCoverAction(s.d, s.a.id, human.rel.id, { voiceId: 'unlicensed', disclosure: true });
  const rel = s.d.releases[s.d.releases.length - 1];
  const dup = createAiCoverAction(s.d, s.a.id, human.rel.id, { voiceId: 'unlicensed', disclosure: true });
  check('createAiCoverAction（未授权克隆）：扣费、Release.ai 记底本 / 声线 / 风险 +5、未授权 +5 暴露；同底本同声线同年重复被拒；授权声线（self）可再发；新闻 / 年度计数正确',
    act.ok && rel.ai?.mode === 'voice_cover' && rel.ai.sourceReleaseId === human.rel.id && rel.ai.voice?.kind === 'unlicensed' && rel.ai.route === 'unlicensed' && rel.ai.buzz === 1.38
    && Math.round(cash0 - s.d.label.cash) === act.cost && (s.d.aiMusic?.exposure ?? 0) === ex0 + 5 && !dup.ok && (dup.error ?? '').includes('同底本同声线')
    && act.quality !== undefined && act.quality >= 24 && act.hook !== undefined && aiCoverCountThisYear(s.d) === 1 && s.d.news[0].title.includes('AI 翻唱'),
    { act, ai: rel.ai, exposure: s.d.aiMusic?.exposure, dup: dup.error });
  const actSelf = createAiCoverAction(s.d, s.a.id, human.rel.id, { voiceId: 'self', disclosure: true });
  check('授权本司声纹翻唱：可发行（人类贡献 60、授权、标注 → 2026 主榜可进、仍不具格莱美资格）；成本低于未授权克隆加价？本司声纹 $450×CPI；无未授权风险增加',
    actSelf.ok && aiCoverCountThisYear(s.d) === 2 && (s.d.aiMusic?.exposure ?? 0) === ex0 + 5
    && (() => { const r2 = s.d.releases[s.d.releases.length - 1]; return r2.ai?.route === 'licensed' && r2.ai.voice?.kind === 'self' && aiChartEligible(r2.ai, 2026) === true && aiGrammyEligible(r2.ai, 2026) === false; })(),
    { actSelf, exposure: s.d.aiMusic?.exposure });
  // 2025 授权声线选项开放；2023 不开放
  const s23 = setup({ year: 2023, cash: 5_000_000 }); const h23 = addHumanRelease(s23, { title: '23 原曲' });
  const q23LicVoice = aiCoverQuote(s23.d, s23.a.id, h23.rel.id, 'licensed');
  const s25 = setup({ year: 2025, cash: 5_000_000 }); const h25 = addHumanRelease(s25, { title: '25 原曲' });
  const q25LicVoice = aiCoverQuote(s25.d, s25.a.id, h25.rel.id, 'licensed');
  check('授权声音库（ElevenLabs Iconic 式）2025 起可用、15% 流媒体分成；2023 拒绝（成本 $2.2K×CPI）', !q23LicVoice.ok && q25LicVoice.ok && q25LicVoice.royaltyShare === 0.15 && q25LicVoice.cost > qSelf.cost && q25LicVoice.licensed === true, { q23: q23LicVoice.reason, q25: q25LicVoice.cost });
}

/* 7) 训练曲库授权交易：预览 / opt-in / 计数 / 签约 / 年度分成 */
{
  const s = setup({ year: 2026, cash: 1_000_000 });
  const h1 = addHumanRelease(s, { title: '单曲 A', tracks: 1 });
  addHumanRelease(s, { title: '专辑 B', tracks: 8, album: true });
  addHumanRelease(s, { title: '已售 C', tracks: 1, soldCatalog: true });
  const aiRel = addHumanRelease(s, { title: 'AI 单曲 D', tracks: 1 });
  aiRel.rel.ai = { mode: 'generative', modelId: 'suno', modelName: 'Suno', route: 'unlicensed', disclosure: true, humanShare: 12, rightsShare: 0 };
  // 另一艺人：艺术倾向 80 拒绝 opt-in，但仍有 5 首
  const a2 = JSON.parse(JSON.stringify(s.a)) as Artist; a2.id = 'a78_no'; a2.name = '拒绝 opt-in 歌手'; a2.prefs = { ...(a2.prefs ?? {}), artistic: 80 } as Artist['prefs'];
  s.d.artists.push(a2);
  const p2 = addHumanRelease({ d: s.d, a: a2 }, { title: '拒绝者专辑', tracks: 5, album: true });
  // 经纪约艺人：非公司母带
  const a3 = JSON.parse(JSON.stringify(s.a)) as Artist; a3.id = 'a78_mgmt'; a3.name = '经纪约歌手'; a3.contract = { ...a3.contract, type: 'management' } as never; s.d.artists.push(a3);
  addHumanRelease({ d: s.d, a: a3 }, { title: '经纪约专辑', tracks: 6, album: true });
  // 单曲项目重复计数的去重（同一 project 有单曲+专辑时按最大计）
  const bProject = s.d.projects.find((p) => p.title === '专辑 B')!;
  const dup2 = addHumanRelease(s, { title: '专辑 B', tracks: 8, album: true, id: 'rel_dup_album' });
  dup2.project.id = bProject.id;
  dup2.project.tracks = bProject.tracks;
  dup2.rel.projectId = bProject.id;
  const cnt = aiCatalogTrackCount(s.d, s.a.id);
  const pv = aiCatalogDealPreview(s.d, 'suno_license');
  check('曲库授权预览：按公司母带企划去重计 9 首（单曲 1 + 专辑 8，排除已售 / 全 AI / 经纪约）；仅 opt-in 艺人纳入；艺术倾向 ≥75 拒绝；授权费总额 / 公司分成 52% / 年度版税计算正确；曲目不足拒绝',
    cnt === 9 && pv.ok && pv.trackCount === 9 && pv.eligibleArtists.length === 1 && pv.eligibleArtists[0].id === s.a.id && pv.refusedArtists.some((x) => x.id === 'a78_no' && x.reason.includes('艺术倾向')) && pv.refusedArtists.every((x) => x.id !== 'a78_mgmt')
    && pv.upfrontGross === Math.round((9 * 1100 * dollarScale(2026)) / 100) * 100
    && pv.upfrontGross > 0 && pv.companyUpfront === Math.round(pv.upfrontGross * 0.52) && pv.annualRoyalty > 0
    && !pv.alreadySigned && aiOptInRefusal(a2).includes('艺术倾向') && aiOptInRefusal(a3).includes('非公司母带')
    && (() => { const small = setup({ year: 2026, cash: 500_000 }); addHumanRelease(small, { title: '只有一首', tracks: 1 }); const pp = aiCatalogDealPreview(small.d, 'suno_license'); return !pp.ok && (pp.reason ?? '').includes('至少 6 首'); })()
    && (() => { const early = setup({ year: 2024, cash: 500_000 }); addHumanRelease(early, { title: '六首专辑', tracks: 6, album: true }); const pp = aiCatalogDealPreview(early.d, 'suno_license'); return !pp.ok && (pp.reason ?? '').includes('2026'); })(),
    { cnt, pv: { ok: pv.ok, trackCount: pv.trackCount, upfrontGross: pv.upfrontGross, companyUpfront: pv.companyUpfront, annual: pv.annualRoyalty, eligible: pv.eligibleArtists, refused: pv.refusedArtists } });
  // 正式签约 + 年度分成
  const cash0 = s.d.label.cash, rev0 = s.d.label.totalRevenue ?? 0;
  const signed = signAiCatalogDealAction(s.d, 'suno_license');
  const lic = s.d.aiMusic?.licenses?.[0];
  const dupSign = signAiCatalogDealAction(s.d, 'suno_license');
  const rep51 = freshReport(s.d); s.d.date.absWeek += 51; processAiMusicWeek(s.d, rep51, s.d.date.absWeek);
  const noPay51 = (rep51.catalogIncome ?? 0);
  const rep52 = freshReport(s.d); s.d.date.absWeek += 1; processAiMusicWeek(s.d, rep52, s.d.date.absWeek);
  const pay52 = rep52.catalogIncome ?? 0;
  const rep53 = freshReport(s.d); processAiMusicWeek(s.d, rep53, s.d.date.absWeek);
  const pay53 = rep53.catalogIncome ?? 0;
  check('签约训练授权：一次性授权费实收进现金 / 总收入；每项限签一次；第 51 周无分成、第 52 周计入 catalogIncome（并计入 salesRevenue / label.revenue），不重复发；累计授权收入 / 消息记录',
    signed.ok && !!lic && Math.round(s.d.label.cash - (cash0 + (lic?.companyUpfront ?? 0))) === 0 && Math.round((s.d.label.totalRevenue ?? 0) - (rev0 + (lic?.companyUpfront ?? 0))) === 0
    && Math.round(s.d.label.cash - cash0) === lic?.companyUpfront && !dupSign.ok && noPay51 === 0 && pay52 === lic?.annualRoyalty && pay53 === 0
    && rep52.salesRevenue >= (lic?.annualRoyalty ?? 0) && rep52.divisions.label.revenue >= (lic?.annualRoyalty ?? 0) && rep52.revenueTotal >= (lic?.annualRoyalty ?? 0)
    && lic?.payments === lic?.annualRoyalty && (s.d.aiMusic?.totalTrainingIncome ?? 0) === lic?.annualRoyalty && s.d.news.some((n) => n.title.includes('年度分成到账')),
    { signed, lic, noPay51, pay52, pay53, cash: s.d.label.cash, totalPlus: cash0 + (lic?.companyUpfront ?? 0) });
}

/* 8) 未授权诉讼：阈值触发 / 和解 / 应诉胜败 / 禁令 */
{
  const s = setup({ year: 2026, cash: 3_000_000 });
  ensureAiMusicState(s.d).exposure = AI_LAWSUIT_EXPOSURE_THRESHOLD;
  const ai1 = addHumanRelease(s, { title: '未授权曲 1', tracks: 1 });
  ai1.rel.ai = { mode: 'generative', modelId: 'suno', modelName: 'Suno', route: 'unlicensed', disclosure: true, humanShare: 12, rightsShare: 0 };
  const ai2 = addHumanRelease(s, { title: '未授权曲 2', tracks: 1 });
  ai2.rel.ai = { mode: 'voice_cover', modelId: 'unlicensed', modelName: '未授权克隆', route: 'unlicensed', disclosure: true, humanShare: 35, rightsShare: 0, voice: { kind: 'unlicensed', name: '未授权克隆', licensed: false, royaltyShare: 0 } };
  const rep = freshReport(s.d);
  processAiMusicWeek(s.d, rep, s.d.date.absWeek);
  const caseRec = pendingAiLawsuit(s.d);
  check('风险点满 8 且 2024+：触发待处理诉讼（按未授权发行数 ×12 件作品、每件 $150,000 法定上限、和解报价约 4%×CPI）；触发后 exposure 清零、发 bad 新闻',
    !!caseRec && caseRec.status === 'pending' && caseRec.claims === 24 && caseRec.maxStatutory === 24 * 150_000 && caseRec.settlementOffer > 0 && caseRec.settlementOffer < caseRec.maxStatutory * 0.1
    && caseRec.releaseIds.length === 2 && (s.d.aiMusic?.exposure ?? 1) === 0 && s.d.news[0].title.includes('AI 音乐侵权诉讼'),
    { caseRec, exposure: s.d.aiMusic?.exposure });
  // 和解
  const cash0 = s.d.label.cash, c0 = s.d.label.totalCosts ?? 0;
  const settle = resolveAiLawsuitAction(s.d, caseRec!.id, 'settle');
  const settled = s.d.aiMusic?.lawsuits.find((x) => x.id === caseRec!.id);
  check('和解：扣和解金（现金 / 累计成本），案件 → settled，exposure 0，获得 104 周授权框架保护；此后 addAiExposure 风险点减半（3 → 2）；和解后不能重复处理',
    settle.ok && Math.round(cash0 - s.d.label.cash) === caseRec!.settlementOffer && Math.round((s.d.label.totalCosts ?? 0) - c0) === caseRec!.settlementOffer && settled?.status === 'settled'
    && (s.d.aiMusic?.legalShieldUntilAbsWeek ?? 0) === s.d.date.absWeek + 104 && !resolveAiLawsuitAction(s.d, caseRec!.id, 'fight').ok
    && (() => { ensureAiMusicState(s.d).exposure = 0; addAiExposure(s.d, 3); return s.d.aiMusic?.exposure === 2; })(),
    { settle, settled, exposure: s.d.aiMusic?.exposure, shield: s.d.aiMusic?.legalShieldUntilAbsWeek });
  // 应诉胜败：纯函数搜索 seed
  const mockRec = { filedAbsWeek: 100, claims: 24, year: 2026, maxStatutory: 3_600_000 };
  const winSeed = Array.from({ length: 200 }, (_, i) => i + 1).find((sd) => aiLawsuitFightOutcome(sd, mockRec).win)!;
  const loseSeed = Array.from({ length: 200 }, (_, i) => i + 1).find((sd) => !aiLawsuitFightOutcome(sd, mockRec).win)!;
  const winOut = aiLawsuitFightOutcome(winSeed, mockRec), loseOut = aiLawsuitFightOutcome(loseSeed, mockRec);
  check('应诉判定纯函数：18% 胜诉率（搜索到胜 / 负 seed）；胜诉赔偿 0；败诉赔偿 = 法定上限 ×22%', winOut.win && winOut.damages === 0 && !loseOut.win && loseOut.damages === Math.round(mockRec.maxStatutory * 0.22), { winSeed, winOut, loseSeed, loseOut });
  // 败诉路径
  const l = setup({ year: 2026, cash: 3_000_000 });
  ensureAiMusicState(l.d).exposure = 8;
  const lr = addHumanRelease(l, { title: '败诉曲', tracks: 1 });
  lr.rel.ai = { mode: 'generative', modelId: 'suno', modelName: 'Suno', route: 'unlicensed', disclosure: true, humanShare: 12, rightsShare: 0 };
  l.d.seed = loseSeed;
  processAiMusicWeek(l.d, freshReport(l.d), l.d.date.absWeek);
  const lc = pendingAiLawsuit(l.d)!;
  l.d.seed = Array.from({ length: 500 }, (_, i) => i + 1).find((sd) => !aiLawsuitFightOutcome(sd, lc).win)!;
  const lc0 = l.d.label.cash;
  const fight = resolveAiLawsuitAction(l.d, lc.id, 'fight');
  const lCashAfterFight = l.d.label.cash;
  const lLossNews = l.d.news.some((n) => n.title.includes('败诉'));
  check('应诉败诉：按 22% 上限赔偿、案件 → lost、现存未授权 AI 下架（removed）、未授权路线禁 52 周；后续未授权生成 / 翻唱被拦截，授权模型仍可发行；新闻 bad',
    fight.ok && fight.win === false && Math.round(lc0 - lCashAfterFight) === Math.round(lc.maxStatutory * 0.22) && l.d.aiMusic?.lawsuits[0].status === 'lost'
    && l.d.aiMusic?.unlicensedBanUntilAbsWeek === l.d.date.absWeek + 52 && lr.rel.ai?.removed === true && lr.rel.ai?.lastAction?.includes('法院禁令')
    && aiLawsuitFightOutcome(l.d.seed, lc).win === false && lLossNews
    && !createAiSingleAction(l.d, l.a.id, { modelId: 'suno', disclosure: true }).ok && createAiSingleAction(l.d, l.a.id, { modelId: 'licensed', disclosure: true }).ok,
    { fight, cashDelta: lc0 - lCashAfterFight, expect: Math.round(lc.maxStatutory * 0.22), ban: l.d.aiMusic?.unlicensedBanUntilAbsWeek, ai: lr.rel.ai });
  // 胜诉路径
  const w = setup({ year: 2026, cash: 1_000_000 });
  ensureAiMusicState(w.d).exposure = 8;
  const wr = addHumanRelease(w, { title: '胜诉曲', tracks: 1 });
  wr.rel.ai = { mode: 'generative', modelId: 'suno', modelName: 'Suno', route: 'unlicensed', disclosure: true, humanShare: 12, rightsShare: 0 };
  w.d.seed = winSeed;
  processAiMusicWeek(w.d, freshReport(w.d), w.d.date.absWeek);
  const wc = pendingAiLawsuit(w.d)!;
  w.d.seed = Array.from({ length: 500 }, (_, i) => i + 1).find((sd) => aiLawsuitFightOutcome(sd, wc).win)!;
  const w0 = w.d.label.cash;
  const wfight = resolveAiLawsuitAction(w.d, wc.id, 'fight');
  check('应诉胜诉：无需赔偿（现金不变）、案件 → won、作品保留、不设禁令、曝光清零', wfight.ok && wfight.win === true && w.d.label.cash === w0 && w.d.aiMusic?.lawsuits[0].status === 'won' && wr.rel.ai?.removed !== true && !(w.d.aiMusic?.unlicensedBanUntilAbsWeek) && (w.d.aiMusic?.exposure ?? 1) === 0, { wfight, ai: wr.rel.ai });
  // 和解金不足
  const poor = setup({ year: 2026, cash: 100 });
  ensureAiMusicState(poor.d).exposure = 8;
  const pr = addHumanRelease(poor, { title: '穷曲', tracks: 1 });
  pr.rel.ai = { mode: 'generative', modelId: 'suno', modelName: 'Suno', route: 'unlicensed', disclosure: true, humanShare: 12, rightsShare: 0 };
  processAiMusicWeek(poor.d, freshReport(poor.d), poor.d.date.absWeek);
  const pc = pendingAiLawsuit(poor.d)!;
  check('和解拦截：现金不足时拒绝且案件仍 pending、现金不变', !resolveAiLawsuitAction(poor.d, pc.id, 'settle').ok && pc.status === 'pending' && poor.d.label.cash === 100);
}

/* 9) 旧存档兼容 / 懒初始化 / 新闻与动作包装 */
{
  const s = setup({ year: 2024, cash: 2_000_000 });
  delete (s.d as Partial<GameState>).aiMusic;
  for (const r of s.d.releases) delete r.ai;
  for (const p of s.d.projects) delete p.ai;
  const rep = freshReport(s.d);
  processAiMusicWeek(s.d, rep, s.d.date.absWeek);
  const q = aiGenerativeQuote(s.d, s.a.id, 'suno');
  const pv = aiCatalogDealPreview(s.d, 'eleven_kobalt');
  check('旧存档兼容：缺 aiMusic / Release.ai / Project.ai 时懒初始化（exposure 0、空 licenses / lawsuits），报价与交易预览可运行；无 AI 字段作品在 evaluate 与 releaseUsesUnlicensedAi 安全返回中性 / false',
    !!s.d.aiMusic && s.d.aiMusic.exposure === 0 && s.d.aiMusic.licenses.length === 0 && s.d.aiMusic.lawsuits.length === 0 && q.ok && pv.ok === false
    && releaseUsesUnlicensedAi(undefined) === false && releaseUsesUnlicensedAi({ ai: undefined } as unknown as Release) === false && ensureAiMusicState(s.d) === s.d.aiMusic
    && releaseAiFromProject(undefined) === undefined && aiReleaseBadges(undefined).length === 0 && aiRuleSummary(2010).length === 5,
    { q: q.ok, pv: pv.reason, ai: s.d.aiMusic });
  // 真实动作包装：applyAiAssistAction 对无项目失败、createAiSingleAction 在 2022 失败
  const e = setup({ year: 2022, cash: 100_000 });
  check('动作包装：错误路径返回 ok=false 与中文原因（无项目 / 2022 生成式 / 无底本翻唱 / 已签交易 / 无诉讼）',
    !applyAiAssistAction(e.d, 'nope', 'assist').ok && !createAiSingleAction(e.d, e.a.id, { modelId: 'suno', disclosure: true }).ok
    && !createAiCoverAction(e.d, e.a.id, 'nope', { voiceId: 'self', disclosure: true }).ok && !signAiCatalogDealAction(e.d, 'suno_license').ok && !signAiCatalogDealAction(e.d, 'nope').ok
    && !resolveAiLawsuitAction(e.d, 'nope', 'settle').ok && !resolveAiLawsuitAction(e.d, 'nope', 'fight').ok);
}

console.log(`\n==== r78 结果：${oks} PASS / ${fails} FAIL ====`);
if (fails > 0) process.exit(1);
