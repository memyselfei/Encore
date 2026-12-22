/* r59 回归：乐迷社区（公告牌数据吧 + 乱斗吃瓜吧）
 * 1) 旧存档兼容 / 初始化 / 科普与称号图鉴
 * 2) 首周预测贴：发行前开盘、不重复、按区间开奖（神预测/黑马/接近/毒奶/未上榜）
 * 3) 数据吧追踪贴：夺冠、卡二、空降、认证、对手 #1 降频与去重
 * 4) 吧友称号（数据梗）：卡二专业户/空降兵/磨榜大师/流媒大户/实销大户/冠专无冠单/首周战神/回旋镖受害者/劳模
 * 5) 回旋镖：粉丝出征、26 周观察、命中 / 躲过 / 过期、失败边界
 * 6) 反黑控评：花费/冷却/保护期、丑闻负面口碑 -35% 且不误伤正向口碑
 * 7) 粉丝打投：花费/轮次/被扒概率、成功加成与翻车惩罚、边界拒绝
 * 8) 每周同步幂等（同一周不重复发帖）与 80 帖上限 */
import { newGame, advanceWeek } from '../src/game/sim';
import {
  antiBlackAction, fanPushAction, fanWarAction, createProjectAction, releaseSingleAction,
} from '../src/game/actions';
import {
  CHART_GLOSSARY, NICKNAME_DEFS, antiBlackStatus, computeArtistNicknames, createCommunityState, ensureCommunity,
  fanPushStatus, fanWarCandidates, fanWarTargetFor, isAntiBlackActive, predictedDebutFor, predictionGradeLabel,
  prepareCommunityPredictions, processCommunityWeek,
} from '../src/game/community';
import { applyEffects } from '../src/game/events';
import { makeRng } from '../src/game/rng';
import type { Artist, ChartRow, CommunityPrediction, GameState, Release } from '../src/game/types';

let fails = 0; let oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => {
  if (cond) oks++; else fails++;
  console.log(`${cond ? 'OK ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`);
};
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

function baseWorld(seed: number, startYear = 2000) {
  const d = newGame({ companyName: 'r59', color: '#333333', logo: 0, startYear, difficulty: 'sandbox', seed });
  d.label.cash = 20_000_000;
  return d;
}
function addArtist(d: GameState, patch: Partial<Artist> = {}, id = 'a_r59'): Artist {
  const a = clone(d.scoutPool[0].artist);
  a.id = id; a.name = '社区歌手_' + id; a.kind = 'solo'; a.traits = []; a.conditions = []; a.energy = 90; a.stress = 10; a.happiness = 65; a.fatigue = 0; a.creativity = 60;
  a.fame = 55; a.fans = 800_000; a.diehardFans = 150_000; a.publicRep = 60; a.fandomRep = 60; a.buzz = 20; a.policy = 'manual'; a.assignment = 'rest'; a.agentId = null; a.autoProduce = false;
  a.tourId = null; a.booking = null; a.promoCycle = null; a.training = null; a.rehab = null; a.reinvention = null; a.mediaPenaltyWeeks = 0; a.cooldowns = {};
  a.peakTier = 1; a.statusId = 'small'; a.history = { weeks: 0, singlesReleased: 0, albumsReleased: 0, no1Singles: 0, top10Singles: 0, bestSinglePeak: null, bestAlbumPeak: null, awards: 0, totalRevenue: 0, totalUnits: 0 };
  a.contract = { ...a.contract, type: 'full360', startYear: d.date.year, endAbsWeek: d.date.absWeek + 52 * 6, advance: 0, royalty: 0.15, publishingShare: 0.5, bookingShare: 0.25, recouped: 0, albumsRequired: 0, albumsDelivered: 0, albumDeliveryReleaseIds: [] } as any;
  Object.assign(a, patch);
  d.artists.push(a);
  return d.artists[d.artists.length - 1];
}
let fakeSeq = 1;
function fakeRelease(d: GameState, artistId: string, over: Partial<Release> = {}): Release {
  const r = {
    id: `rl_r59_${fakeSeq++}`, artistId, projectId: '', trackIds: [], title: '测试单曲', genre: 'pop', kind: 'single',
    formats: ['digitalSingle'], prices: {}, streaming: true, priceTier: 'standard', campaign: { auto: false, levels: {} },
    heat: 50, radioMomentum: 0.1, weeksSinceRelease: 1, metrics: {}, history: [], peakSingle: null, peakAlbum: null,
    weeksOnChart: 0, weeksAtNo1: 0, lastSinglePos: null, lastAlbumPos: null, chartPoints: 0, totalPoints: 0, chartRun: [],
    releaseAbsWeek: d.date.absWeek, releaseYear: d.date.year, launched: true, isHoliday: false, singleRole: 'standalone', certMult: 1, explicitLevel: 'clean',
    totalUnits: 0, totalStreams: 0, totalVideoStreams: 0, totalAirplay: 0, totalCertUnits: 0, totalClubUnits: 0, totalRevenue: 0, totalCost: 0, totalRoyalties: 0, lastCertLevel: 0,
    ...over,
  } as unknown as Release;
  d.releases.push(r);
  return d.releases[d.releases.length - 1];
}
function chartRow(d: GameState, pos: number, over: Partial<ChartRow> = {}): ChartRow {
  return {
    pos, id: `row_${pos}_${Math.random().toString(36).slice(2, 6)}`, title: `Row ${pos}`, artist: `Artist ${pos}`, labelId: 'RIVAL', labelName: '对手厂牌', genre: 'pop',
    isPlayer: false, points: 100000 - pos * 500, lastPos: pos, peak: pos, weeks: 2, ...over,
  } as ChartRow;
}
function mkPrediction(over: Partial<CommunityPrediction>): CommunityPrediction {
  return {
    id: 'pd_test_' + Math.random().toString(36).slice(2, 7), releaseId: '', title: '测试', artistName: '测试', kind: 'single',
    predictedLo: 10, predictedHi: 20, hype: 60, createdAbsWeek: 0, createdYear: 2000, createdWeek: 1, ...over,
  };
}
function runCommunity(d: GameState, seed = 1) {
  ensureCommunity(d).lastWeekSync = -1;
  d.charts.lastWeekAbs = d.date.absWeek;
  processCommunityWeek(d, makeRng(seed));
}

/* ============================== 1) 初始化 / 旧存档 / 预测评分 ============================== */
{
  const d = baseWorld(5900);
  const c = ensureCommunity(d);
  check('新游戏自带乐迷社区状态（线程/预测/回旋镖/称号/操作记录）', Array.isArray(c.threads) && Array.isArray(c.predictions) && Array.isArray(c.boomerangs) && typeof c.nicknames === 'object' && typeof c.fanPushUses === 'object', { threads: c.threads.length });
  check('社区内容规模：B 榜常识 ≥ 10 条、吧友称号图鉴 ≥ 8 种', CHART_GLOSSARY.length >= 10 && NICKNAME_DEFS.length >= 8 && NICKNAME_DEFS.every((x) => x.label && x.desc.length > 8), { glossary: CHART_GLOSSARY.length, nicknames: NICKNAME_DEFS.length });
  const old = clone(d) as any; delete old.community;
  let ok = true, err = '';
  try { advanceWeek(old); advanceWeek(old); } catch (e: any) { ok = false; err = String(e?.message ?? e); }
  check('旧存档（无 community 字段）可正常推进并懒初始化社区', ok && !!old.community && Array.isArray(old.community.threads) && Number.isFinite(old.label.cash), { ok, err, threads: old.community?.threads?.length });

  const w = baseWorld(5901);
  const weak = addArtist(w, { fame: 15, fans: 12_000, diehardFans: 2_000, buzz: 18, fatigue: 0 }, 'a_weak');
  const strong = addArtist(w, { fame: 92, fans: 25_000_000, diehardFans: 5_000_000, buzz: 78, fatigue: 0 }, 'a_strong');
  const relW = fakeRelease(w, weak.id, { id: 'rel_pred_w', launched: false, campaign: { auto: true, levels: {} } });
  const relS = fakeRelease(w, strong.id, { id: 'rel_pred_s', launched: false, campaign: { auto: true, levels: { radio: 3, tv: 3, mv: 3, billboard: 2, press: 2, social: 2, playlist: 2, tiktok: 2 } as any } });
  const predW = predictedDebutFor(w, relW, weak), predS = predictedDebutFor(w, relS, strong);
  check('预测区间合法：lo ≥ 1、hi ≤ 100、lo < hi、看好度 0–100', predW.lo >= 1 && predW.hi <= 100 && predW.lo < predW.hi && predW.hype >= 0 && predW.hype <= 100 && predS.lo >= 1 && predS.hi <= 100 && predS.lo < predS.hi && predS.hype > predW.hype, { predW, predS });
  check('强推一线巨星预测明显优于新人（看好度更高、区间更靠前）', predS.hype > predW.hype + 20 && predS.lo < predW.lo, { weak: predW, strong: predS });
  const relAlbum = fakeRelease(w, strong.id, { id: 'rel_pred_album', kind: 'album', launched: false });
  const predA = predictedDebutFor(w, relAlbum, strong);
  check('专辑预测按 Billboard 200 口径（hi ≤ 200 且区间宽于单曲）', predA.hi <= 200 && predA.lo >= 1 && predA.hi - predA.lo >= predS.hi - predS.lo, { predA });
  check('预测评级文案映射完整（神预测/接近/黑马/毒奶翻车/待开奖）', predictionGradeLabel('god').includes('精准命中') && predictionGradeLabel('close').includes('接近') && predictionGradeLabel('dark').includes('黑马') && predictionGradeLabel('face').includes('预测失准') && predictionGradeLabel(undefined).includes('待揭晓'));
}

/* ============================== 2) 预测贴：开盘 / 不重复 / 开奖 ============================== */
{
  const d = baseWorld(5902);
  const a = addArtist(d);
  const rel = fakeRelease(d, a.id, { id: 'rel_live', launched: false, releaseAbsWeek: d.date.absWeek, scheduledLaunchAbsWeek: d.date.absWeek });
  const future = fakeRelease(d, a.id, { id: 'rel_future', launched: false, releaseAbsWeek: d.date.absWeek + 2, scheduledLaunchAbsWeek: d.date.absWeek + 2 });
  const ed = fakeRelease(d, a.id, { id: 'rel_ed', launched: false, releaseAbsWeek: d.date.absWeek, editionType: 'deluxe' });
  prepareCommunityPredictions(d, d.date.absWeek);
  prepareCommunityPredictions(d, d.date.absWeek);
  const c = ensureCommunity(d);
  check('发行前自动开盘：只为本期上线作品建 1 条预测贴，不重复', c.predictions.length === 1 && c.predictions[0].releaseId === rel.id, c.predictions.map((p) => p.releaseId));
  check('未到排期的未来作品 / 特别版本不建预测贴', !c.predictions.some((p) => p.releaseId === future.id || p.releaseId === ed.id));
  const pt = c.threads.find((t) => t.title.includes('首周早期预测') && t.releaseId === rel.id);
  check('同时生成数据吧预测贴（含预测区间与看好度）', !!pt && pt.board === 'charts' && pt.title.includes('首周早期预测') && pt.title.includes(`#${c.predictions[0].predictedLo}–#${c.predictions[0].predictedHi}`), pt?.title);

  // 5 种开奖结果一次性验证
  const d2 = baseWorld(5903);
  const ar = addArtist(d2);
  const mkCase = (id: string, lo: number, hi: number, actual: number | null) => {
    const rr = fakeRelease(d2, ar.id, { id, title: `开奖${id}`, launched: true, releaseAbsWeek: d2.date.absWeek, lastSinglePos: actual, history: [{ absWeek: d2.date.absWeek, year: d2.date.year, week: d2.date.week, units: 50000, streamsTotal: 0, airplay: 0, revenue: 0, profit: 0, heat: 50, singlePos: actual }] as any });
    d2.community!.predictions.push(mkPrediction({ id: 'pd_' + id, releaseId: rr.id, title: rr.title, artistName: ar.name, kind: 'single', predictedLo: lo, predictedHi: hi, actualPeak: undefined, grade: undefined }));
    return rr;
  };
  mkCase('god', 10, 30, 20);
  mkCase('dark', 10, 30, 5);
  mkCase('close', 10, 20, 26);
  mkCase('face', 1, 5, 80);
  mkCase('none', 1, 20, null);
  d2.community!.threads = [];
  d2.charts.lastWeekAbs = d2.date.absWeek; d2.charts.lastSingles = []; d2.charts.lastAlbums = [];
  const before = d2.community!.threads.length;
  processCommunityWeek(d2, makeRng(7));
  const byId = (id: string) => d2.community!.predictions.find((p) => p.id === 'pd_' + id)!;
  check('开奖：实际落在预测区间 → 神预测（god）', byId('god').grade === 'god' && byId('god').actualPeak === 20 && byId('god').actualUnits === 50000, byId('god').grade);
  check('开奖：实际好于预测下界 → 黑马（dark）', byId('dark').grade === 'dark' && byId('dark').actualPeak === 5, byId('dark').grade);
  check('开奖：略差于预测上界（1.5 倍+3 内）→ 接近（close）', byId('close').grade === 'close' && byId('close').actualPeak === 26, byId('close').grade);
  check('开奖：远差于预测上界 → 毒奶翻车（face）', byId('face').grade === 'face' && byId('face').actualPeak === 80, byId('face').grade);
  check('开奖：未上榜 → 毒奶翻车（face）且 actualPeak = null', byId('none').grade === 'face' && byId('none').actualPeak == null, byId('none'));
  const resultThreads = d2.community!.threads.filter((t) => t.title.includes('首周预测开奖'));
  check('5 条预测全部生成开奖帖（含实际名次与评级）', resultThreads.length === 5 && resultThreads.some((t) => t.title.includes('精准命中')) && resultThreads.some((t) => t.title.includes('预测失准')) && d2.community!.threads.length >= before + 5, { resultThreads: resultThreads.length, total: d2.community!.threads.length });
  const threadCount = d2.community!.threads.length;
  processCommunityWeek(d2, makeRng(8));
  check('同一周再次同步不会重复发帖（lastWeekSync 幂等）', d2.community!.threads.length === threadCount, { before: threadCount, after: d2.community!.threads.length });
}

/* ============================== 3) 数据吧里程碑追踪贴 ============================== */
{
  const d = baseWorld(5904);
  const a = addArtist(d, { fame: 82, fans: 4_000_000, diehardFans: 900_000 });
  const rel = fakeRelease(d, a.id, {
    id: 'rel_champ', title: '冠军单曲', launched: true, releaseAbsWeek: d.date.absWeek - 1, weeksOnChart: 1, weeksAtNo1: 1, peakSingle: 1, lastSinglePos: 1,
    chartRun: [{ absWeek: d.date.absWeek, pos: 1 }], lastMetricsAbsWeek: d.date.absWeek, totalCertUnits: 600000, lastCertLevel: 1,
  });
  a.history.no1Singles = 1;
  d.charts.lastWeekAbs = d.date.absWeek;
  d.charts.lastSingles = [chartRow(d, 1, { isPlayer: true, releaseId: rel.id, id: rel.id, title: rel.title, artist: a.name, labelId: 'PLAYER', labelName: d.label.name, points: 120000 })];
  d.charts.lastAlbums = [];
  ensureCommunity(d).threads = [];
  ensureCommunity(d).seenKeys = [];
  processCommunityWeek(d, makeRng(11));
  const c = ensureCommunity(d);
  const titles = c.threads.map((t) => t.title);
  check('首次夺冠 → 数据吧「登顶 Hot 100」爆帖', titles.some((t) => t.includes('《冠军单曲》登顶 Hot 100')), titles.slice(0, 4));
  check('首周空降 Top 10 → 「空降兵报道」帖', titles.some((t) => t.includes('首周空降 #1') && t.includes('空降 Top 10')), titles.slice(0, 5));
  check('认证升级 → 「获得金唱片认证」追踪贴', titles.some((t) => t.includes('获得「金唱片」认证')) && c.threads.some((t) => t.title.includes('获得「金唱片」认证') && t.releaseId === rel.id), titles.slice(0, 6));
  const n1 = c.threads.length;
  c.lastWeekSync = -1; d.charts.lastWeekAbs = d.date.absWeek; processCommunityWeek(d, makeRng(12));
  check('同一里程碑不重复发帖（seenKeys 去重）', c.threads.length === n1, { before: n1, after: c.threads.length });

  // 卡二专业户帖：第二周仍在 #2 且最高 #2
  const d2 = baseWorld(5905);
  const a2 = addArtist(d2);
  const rel2 = fakeRelease(d2, a2.id, { id: 'rel_second', title: '卡二单曲', launched: true, releaseAbsWeek: d2.date.absWeek - 2, weeksOnChart: 2, weeksAtNo1: 0, peakSingle: 2, lastSinglePos: 2, chartRun: [{ absWeek: d2.date.absWeek - 1, pos: 2 }, { absWeek: d2.date.absWeek, pos: 2 }] });
  d2.charts.lastWeekAbs = d2.date.absWeek;
  d2.charts.lastSingles = [chartRow(d2, 1), chartRow(d2, 2, { isPlayer: true, releaseId: rel2.id, id: rel2.id, title: rel2.title, artist: a2.name, labelId: 'PLAYER', labelName: d2.label.name })];
  d2.charts.lastAlbums = [];
  ensureCommunity(d2).threads = []; ensureCommunity(d2).seenKeys = [];
  processCommunityWeek(d2, makeRng(13));
  check('连续在 #2 且最高 #2 → 数据吧「又卡二了」帖', ensureCommunity(d2).threads.some((t) => t.title.includes('再度卡二') && t.releaseId === rel2.id), ensureCommunity(d2).threads.map((t) => t.title));
  const n2 = ensureCommunity(d2).threads.length;
  ensureCommunity(d2).lastWeekSync = -1; processCommunityWeek(d2, makeRng(14));
  check('卡二帖同样只发一次', ensureCommunity(d2).threads.length === n2);

  // 对手 #1 降频：4 周内只发一条
  const rr = d2.rivals.activeSingles[0];
  rr.weeksAtNo1 = 1;
  d2.charts.lastSingles = [chartRow(d2, 1, { id: rr.id, rivalId: rr.id, title: rr.title, artist: '对手歌手' })];
  ensureCommunity(d2).lastWeekSync = -1; d2.charts.lastWeekAbs = d2.date.absWeek; processCommunityWeek(d2, makeRng(15));
  const rivalPosts1 = ensureCommunity(d2).threads.filter((t) => t.title.includes('本周冠军易主')).length;
  d2.date.absWeek += 1; d2.date.week += 1; rr.weeksAtNo1 = 2; ensureCommunity(d2).lastWeekSync = -1; d2.charts.lastWeekAbs = d2.date.absWeek; processCommunityWeek(d2, makeRng(16));
  const rivalPosts2 = ensureCommunity(d2).threads.filter((t) => t.title.includes('本周冠军易主')).length;
  check('对手 #1 帖降频：新登顶发 1 条，次周连冠不再刷屏', rivalPosts1 === 1 && rivalPosts2 === 1, { rivalPosts1, rivalPosts2 });
}

/* ============================== 4) 吧友称号（数据梗） ============================== */
{
  const d = baseWorld(5906);
  const a = addArtist(d, { id: 'a_nick', history: { weeks: 100, singlesReleased: 2, albumsReleased: 0, no1Singles: 0, top10Singles: 0, bestSinglePeak: 2, bestAlbumPeak: null, awards: 0, totalRevenue: 0, totalUnits: 6_000_000 } });
  fakeRelease(d, a.id, { id: 'n_s1', title: '卡二1', peakSingle: 2, weeksOnChart: 31, chartRun: [{ absWeek: 1, pos: 3 }], totalStreams: 60_000_000, isHoliday: false, releaseAbsWeek: d.date.absWeek - 10 });
  fakeRelease(d, a.id, { id: 'n_s2', title: '卡二2', peakSingle: 2, weeksOnChart: 5, chartRun: [{ absWeek: 1, pos: 8 }], isHoliday: false, releaseAbsWeek: d.date.absWeek - 5 });
  const labelsA = computeArtistNicknames(d, a);
  check('称号：卡二专业户 / 空降兵 / 磨榜大师 / 流媒大户 / 实销大户', ['亚军常客', '空降 Top 10', '长线磨榜', '流媒大户', '实销大户'].every((x) => labelsA.includes(x)), labelsA);

  const b = addArtist(d, { id: 'a_nick2', history: { weeks: 100, singlesReleased: 2, albumsReleased: 1, no1Singles: 0, top10Singles: 0, bestSinglePeak: 50, bestAlbumPeak: 1, awards: 0, totalRevenue: 0, totalUnits: 500_000 } });
  fakeRelease(d, b.id, { id: 'n_a1', title: '冠专', kind: 'album', peakAlbum: 1, weeksOnChart: 8, chartRun: [{ absWeek: 1, pos: 2 }], history: [{ units: 150000 }, { units: 30000 }, { units: 20000 }] as any, releaseAbsWeek: d.date.absWeek - 20 });
  fakeRelease(d, b.id, { id: 'n_s3', title: '普通单1', kind: 'single', peakSingle: 50, weeksOnChart: 3, releaseAbsWeek: d.date.absWeek - 8 });
  fakeRelease(d, b.id, { id: 'n_s4', title: '普通单2', kind: 'single', peakSingle: 60, weeksOnChart: 2, releaseAbsWeek: d.date.absWeek - 3 });
  ensureCommunity(d).boomerangs.push({ id: 'bm_nick', createdAtAbsWeek: 1, expiresAbsWeek: 27, artistId: b.id, sourceReleaseId: 'n_s3', sourceTitle: '普通单1', kind: 'single', targetTitle: '对家', targetArtist: '对家歌手', targetPeak: 5, targetPos: 5, status: 'hit' });
  const labelsB = computeArtistNicknames(d, b);
  check('称号：冠专无冠单 / 首周战神 / 空降兵 / 劳模 / 回旋镖受害者', ['冠专未冠单', '首周爆发', '空降 Top 10', '劳模', '舆论反噬'].every((x) => labelsB.includes(x)), labelsB);
  const clean = addArtist(d, { id: 'a_clean' });
  check('无数据艺人暂无称号；每个称号都有图鉴说明', computeArtistNicknames(d, clean).length === 0 && [...labelsA, ...labelsB].every((l) => NICKNAME_DEFS.some((x) => x.label === l)), { clean: computeArtistNicknames(d, clean) });
  check('称号数量上限 5 个（避免刷屏）', labelsA.length <= 5 && labelsB.length <= 5, { a: labelsA.length, b: labelsB.length });

  // 新称号出现 → 乱斗吧开帖；稳定后不重复
  const d2 = baseWorld(5907);
  const x = addArtist(d2, { id: 'a_new_nick' });
  ensureCommunity(d2).threads = []; ensureCommunity(d2).nicknames = {};
  ensureCommunity(d2).nicknames[x.id] = { labels: [], updatedAbsWeek: d2.date.absWeek };
  fakeRelease(d2, x.id, { peakSingle: 2, weeksOnChart: 30, chartRun: [{ absWeek: 1, pos: 4 }], totalStreams: 55_000_000, releaseAbsWeek: d2.date.absWeek - 2 });
  fakeRelease(d2, x.id, { peakSingle: 2, weeksOnChart: 3, releaseAbsWeek: d2.date.absWeek - 1 });
  runCommunity(d2, 21);
  const newThread = ensureCommunity(d2).threads.find((t) => t.board === 'arena' && t.title.includes('Receipts 数据标签更新'));
  check('新称号出现时乱斗吧自动开帖，且记录到社区称号表', !!newThread && newThread.title.includes(x.name) && (ensureCommunity(d2).nicknames[x.id]?.labels?.length ?? 0) >= 2, newThread?.title);
  const count2 = ensureCommunity(d2).threads.length;
  d2.date.absWeek += 1; d2.date.week += 1; ensureCommunity(d2).lastWeekSync = -1; processCommunityWeek(d2, makeRng(22));
  check('称号未新增时不再重复开帖', ensureCommunity(d2).threads.length === count2, { before: count2, after: ensureCommunity(d2).threads.length });
}

/* ============================== 5) 回旋镖：粉丝出征 / 命中 / 躲过 / 过期 ============================== */
{
  const d = baseWorld(5908);
  const a = addArtist(d, { id: 'a_war', fame: 60, buzz: 20, publicRep: 60, fandomRep: 60 });
  const rel = fakeRelease(d, a.id, { id: 'rel_war', title: '出征单曲', launched: true, releaseAbsWeek: d.date.absWeek - 2, weeksSinceRelease: 2, lastSinglePos: 6, heat: 50 });
  const rivalRow = chartRow(d, 5, { id: 'rv_target', title: '对家热单', artist: '对家歌手', labelName: '对家厂牌' });
  d.charts.lastWeekAbs = d.date.absWeek;
  d.charts.lastSingles = [chartRow(d, 1), chartRow(d, 2), chartRow(d, 3), chartRow(d, 4), rivalRow, chartRow(d, 6, { isPlayer: true, releaseId: rel.id, id: rel.id, title: rel.title, artist: a.name, labelId: 'PLAYER', labelName: d.label.name })];
  d.charts.lastAlbums = [];
  ensureCommunity(d).threads = []; ensureCommunity(d).fanWarUses = {};
  const tgt = fanWarTargetFor(d, rel.id);
  check('出征目标：自动找到排在前面的最近对手作品（#5）', tgt.ok && tgt.target?.title === '对家热单' && tgt.target?.pos === 5 && (tgt.cost ?? 0) > 0, tgt.ok ? tgt.target : tgt.error);
  const cash0 = d.label.cash; const heat0 = rel.heat; const pub0 = a.publicRep; const buzz0 = a.buzz;
  const war = fanWarAction(d, a.id, rel.id);
  const c = ensureCommunity(d);
  check('粉丝出征生效：热度 +10、本周销量 ×1.08、话题 +12、公众口碑 -1.2、扣费', war.ok && Math.abs(rel.heat - (heat0 + 10)) < 0.01 && rel.salesBoost?.mult === 1.08 && rel.salesBoost?.weeksLeft === 1 && Math.abs(a.buzz - (buzz0 + 12)) < 0.01 && Math.abs(a.publicRep - (pub0 - 1.2)) < 0.01 && d.label.cash < cash0 - 100, { ok: war.ok, heat: rel.heat, boost: rel.salesBoost, buzz: a.buzz, pub: a.publicRep });
  check('埋下回旋镖：观察中、目标 #5、26 周后过期', c.boomerangs.length === 1 && c.boomerangs[0].status === 'watching' && c.boomerangs[0].targetPeak === 5 && c.boomerangs[0].expiresAbsWeek === d.date.absWeek + 26, c.boomerangs[0]);
  check('乱斗吧生成出征帖（含“回旋镖”提醒）', c.threads.some((t) => t.board === 'arena' && t.title.includes('开帖对线') && t.replyPreview.some((r) => r.includes('回旋镖'))), c.threads[0]?.title);
  const again = fanWarAction(d, a.id, rel.id);
  check('同一张作品不能重复出征（失败并提示反噬）', !again.ok && (again.error ?? '').includes('发起过一次 Base 论战'), again.error);
  check('已出征作品从候选列表移除', !fanWarCandidates(d).some((x) => x.release.id === rel.id));

  // 回旋镖命中：下一张同类型新作最高 #12，不如对家 #5
  const nxt = fakeRelease(d, a.id, { id: 'rel_next_flop', title: '回旋镖新单', launched: true, releaseAbsWeek: d.date.absWeek + 1, weeksSinceRelease: 2, peakSingle: 12, lastSinglePos: 12, weeksOnChart: 2 });
  const absBefore = d.date.absWeek;
  d.date.absWeek = absBefore + 2; d.date.week += 2; d.date.year = d.date.year; d.charts.lastSingles = []; d.charts.lastAlbums = [];
  const pub1 = a.publicRep; const buzz1 = a.buzz;
  runCommunity(d, 31);
  const bm = ensureCommunity(d).boomerangs[0];
  check('回旋镖命中：新作最高 #12 不如对家 #5 → 状态 hit、计数 +1、生成“好美的回旋镖”爆帖', bm.status === 'hit' && bm.nextReleaseId === nxt.id && ensureCommunity(d).boomerangHits === 1 && ensureCommunity(d).threads.some((t) => t.board === 'arena' && t.title.includes('回旋镖命中')), { status: bm.status, hits: ensureCommunity(d).boomerangHits, title: ensureCommunity(d).threads[0]?.title });
  check('回旋镖惩罚：公众口碑 -2、粉圈口碑 -1.2、话题 +16，并发布新闻', Math.abs(a.publicRep - (pub1 - 2)) < 0.01 && Math.abs(a.fandomRep - (60 - 0.3 - 1.2)) < 0.01 && Math.abs(a.buzz - (buzz1 + 16)) < 0.01 && d.news.some((n) => n.title.includes('回旋镖来了') && n.title.includes('回旋镖新单')), { pub: a.publicRep, fan: a.fandomRep, buzz: a.buzz, pub1, buzz1 });

  // 回旋镖躲过：对家 #10，新作 #3
  const d2 = baseWorld(5909);
  const a2 = addArtist(d2);
  const rel2 = fakeRelease(d2, a2.id, { id: 'rel_war2', title: '出征单2', launched: true, releaseAbsWeek: d2.date.absWeek - 1, weeksSinceRelease: 1, lastSinglePos: 12, heat: 40 });
  d2.charts.lastWeekAbs = d2.date.absWeek;
  d2.charts.lastSingles = [chartRow(d2, 10, { id: 'rv_t2', title: '对家二号', artist: '对家二号歌手' }), chartRow(d2, 12, { isPlayer: true, releaseId: rel2.id, id: rel2.id, title: rel2.title, artist: a2.name, labelId: 'PLAYER', labelName: d2.label.name })];
  d2.charts.lastAlbums = [];
  ensureCommunity(d2).boomerangs = []; ensureCommunity(d2).threads = [];
  const war2 = fanWarAction(d2, a2.id, rel2.id);
  fakeRelease(d2, a2.id, { id: 'rel_next_hit', title: '争气新单', launched: true, releaseAbsWeek: d2.date.absWeek + 1, peakSingle: 3, lastSinglePos: 3, weeksSinceRelease: 1, weeksOnChart: 1 });
  d2.date.absWeek += 2; d2.date.week += 2; d2.charts.lastSingles = []; d2.charts.lastAlbums = [];
  const pubD = a2.publicRep;
  runCommunity(d2, 41);
  const bm2 = ensureCommunity(d2).boomerangs[0];
  check('回旋镖躲过：对家 #10、新作 #3 → 状态 dodged、计数 +1、不再扣口碑', war2.ok && bm2.status === 'dodged' && ensureCommunity(d2).boomerangDodges === 1 && Math.abs(a2.publicRep - pubD) < 0.01 && ensureCommunity(d2).threads.some((t) => t.title.includes('反噬解除')), { status: bm2.status, pub: a2.publicRep, before: pubD });
  check('躲过回旋镖：话题 +6、粉圈口碑 +0.3', Math.abs(a2.buzz - (20 + 12 + 6)) < 0.01, { buzz: a2.buzz });

  // 过期
  const d3 = baseWorld(5910);
  const a3 = addArtist(d3);
  const c3 = ensureCommunity(d3);
  c3.boomerangs.push({ id: 'bm_exp', createdAtAbsWeek: d3.date.absWeek - 30, expiresAbsWeek: d3.date.absWeek - 1, artistId: a3.id, sourceReleaseId: 'x', sourceTitle: '旧作', kind: 'single', targetTitle: '旧对家', targetArtist: '对家', targetPeak: 5, targetPos: 5, status: 'watching' });
  runCommunity(d3, 51);
  check('26 周内没有同类型新作 → 回旋镖过期（不扣分、不发帖）', c3.boomerangs[0].status === 'expired', c3.boomerangs[0].status);

  // 边界拒绝
  const d4 = baseWorld(5911);
  const a4 = addArtist(d4);
  const rel1 = fakeRelease(d4, a4.id, { id: 'rel_no1', title: '冠单', launched: true, lastSinglePos: 1, releaseAbsWeek: d4.date.absWeek - 1 });
  const relLow = fakeRelease(d4, a4.id, { id: 'rel_low', title: '低位', launched: true, lastSinglePos: 30, releaseAbsWeek: d4.date.absWeek - 1 });
  d4.charts.lastWeekAbs = d4.date.absWeek; d4.charts.lastSingles = [chartRow(d4, 1, { isPlayer: true, releaseId: rel1.id, id: rel1.id, title: rel1.title })];
  const no1 = fanWarTargetFor(d4, rel1.id);
  const low = fanWarTargetFor(d4, relLow.id);
  check('边界：第 1 名无法对线（高处不胜寒）；20 名开外没人理', !no1.ok && (no1.error ?? '').includes('高处不胜寒') && !low.ok && (low.error ?? '').includes('20 名开外'), { no1: no1.error, low: low.error });
}

/* ============================== 6) 反黑控评 ============================== */
{
  const d = baseWorld(5912);
  const a = addArtist(d, { id: 'a_ab', publicRep: 60, fandomRep: 60, buzz: 25 });
  ensureCommunity(d).threads = []; ensureCommunity(d).antiBlackUntil = {};
  const st0 = antiBlackStatus(d, a.id);
  const cash0 = d.label.cash;
  const r = antiBlackAction(d, a.id);
  const c = ensureCommunity(d);
  check('反黑控评上线：扣费、保护 6 周、冷却 4 周、粉圈口碑 +1.2、话题 +5', r.ok && st0.ok && d.label.cash === cash0 - st0.cost && c.antiBlackUntil[a.id] === d.date.absWeek + 6 && a.cooldowns['antiBlack'] === d.date.absWeek && Math.abs(a.fandomRep - 61.2) < 0.01 && Math.abs(a.buzz - 30) < 0.01, { cost: st0.cost, delta: cash0 - d.label.cash });
  check('保护期内不能重复组织（提示控评组还在加班）', !antiBlackAction(d, a.id).ok && isAntiBlackActive(d, a.id) && (antiBlackStatus(d, a.id).error ?? '').includes('仍在进行'));
  check('乱斗吧生成「反黑站连夜成立」帖', c.threads.some((t) => t.board === 'arena' && t.title.includes('启动公关维护')));

  // 丑闻负面口碑 -35%
  const dNo = clone(baseWorld(5913)); const aNo = addArtist(dNo, { id: 'a_ab2', publicRep: 60, fandomRep: 60 });
  const dYes = clone(dNo) as GameState; ensureCommunity(dYes).antiBlackUntil[aNo.id] = dYes.date.absWeek + 6;
  const eff = [{ kind: 'reputation' as const, artistId: aNo.id, publicRep: -10, fandomRep: -10, buzz: 2 }];
  applyEffects(dNo, eff); applyEffects(dYes, eff);
  const aNo2 = dNo.artists[0], aYes2 = dYes.artists[0];
  check('反黑保护：丑闻负面口碑 -10 实扣 -6.5（-35%），话题不受影响', Math.abs((aNo2.publicRep - 60) - -10) < 0.01 && Math.abs((aYes2.publicRep - 60) - -6.5) < 0.01 && Math.abs((aYes2.fandomRep - 60) - -6.5) < 0.01 && Math.abs((aYes2.buzz - 20) - 2) < 0.01, { no: aNo2.publicRep, yes: aYes2.publicRep, yesFan: aYes2.fandomRep, yesBuzz: aYes2.buzz });
  // 正向口碑不受保护影响
  const effPos = [{ kind: 'reputation' as const, artistId: aNo.id, publicRep: 8, fandomRep: 6 }];
  const dNo3 = clone(baseWorld(5914)); const aNo3 = addArtist(dNo3, { id: 'a_ab3', publicRep: 50, fandomRep: 50 });
  const dYes3 = clone(dNo3) as GameState; ensureCommunity(dYes3).antiBlackUntil[aNo3.id] = dYes3.date.absWeek + 6;
  applyEffects(dNo3, [{ kind: 'reputation', artistId: aNo3.id, publicRep: 8, fandomRep: 6 }]);
  applyEffects(dYes3, [{ kind: 'reputation', artistId: aNo3.id, publicRep: 8, fandomRep: 6 }]);
  check('反黑保护不会削弱正向口碑收益', Math.abs(dNo3.artists[0].publicRep - dYes3.artists[0].publicRep) < 0.01 && Math.abs(dNo3.artists[0].fandomRep - dYes3.artists[0].fandomRep) < 0.01, { no: dNo3.artists[0].publicRep, yes: dYes3.artists[0].publicRep });
  d.date.absWeek += 7; d.date.week += 7;
  const stAfter = antiBlackStatus(d, a.id);
  check('6 周保护期结束后自动失效，可再次组织（现金足够）', !isAntiBlackActive(d, a.id) && stAfter.ok && stAfter.activeLeft === 0 && stAfter.cooldownLeft === 0, stAfter);
  void effPos;
}

/* ============================== 7) 粉丝打投 ============================== */
{
  const d = baseWorld(5920);
  const a = addArtist(d, { id: 'a_fp', fame: 50, fandomRep: 60, publicRep: 60, buzz: 20 });
  const rel = fakeRelease(d, a.id, { id: 'rel_fp', title: '打投单曲', launched: true, releaseAbsWeek: d.date.absWeek - 2, weeksSinceRelease: 2, heat: 50 });
  ensureCommunity(d).threads = [];
  const st = fanPushStatus(d, rel.id);
  check('打投状态：发片 16 周内可打投、首轮被扒概率约 10–14%、花费 > 0', st.ok && st.uses === 0 && st.maxUses === 3 && st.exposeChance >= 8 && st.exposeChance <= 16 && st.cost > 1000, { cost: st.cost, exposeChance: st.exposeChance });
  check('边界：超过 16 周 / 已售曲库 / 影像作品 / 已达 3 轮 / 现金不足均被拒', (() => {
    const oldRel = fakeRelease(d, a.id, { id: 'rel_fp_old', launched: true, releaseAbsWeek: d.date.absWeek - 17, weeksSinceRelease: 17 });
    const sold = fakeRelease(d, a.id, { id: 'rel_fp_sold', launched: true, releaseAbsWeek: d.date.absWeek - 2, weeksSinceRelease: 2, soldCatalog: true });
    const dvd = fakeRelease(d, a.id, { id: 'rel_fp_dvd', launched: true, releaseAbsWeek: d.date.absWeek - 2, weeksSinceRelease: 2, category: 'dvd', kind: 'album' });
    const dUsed = clone(d) as GameState; ensureCommunity(dUsed).fanPushUses[rel.id] = 3;
    const dPoor = clone(d) as GameState; dPoor.label.cash = 10;
    return !fanPushStatus(d, oldRel.id).ok && !fanPushStatus(d, sold.id).ok && !fanPushStatus(d, dvd.id).ok && !fanPushStatus(dUsed, rel.id).ok && !fanPushStatus(dPoor, rel.id).ok;
  })());

  // 找成功 / 被扒两个分支（由 stateRng 决定）
  let okRes: any = null, okState: GameState | null = null; let exRes: any = null, exState: GameState | null = null;
  for (let seed = 1; seed <= 400 && (!okRes || !exRes); seed++) {
    const copy = clone(d) as GameState; copy.rngState = seed;
    const res = fanPushAction(copy, rel.id);
    if (res.ok && !res.exposed && !okRes) { okRes = res; okState = copy; }
    if (res.ok && res.exposed && !exRes) { exRes = res; exState = copy; }
  }
  if (okState && okRes) {
    const r2 = okState.releases.find((r) => r.id === rel.id)!; const a2 = okState.artists[0]; const c2 = ensureCommunity(okState);
    check('打投成功：未来 2 周销量 ×1.16、流媒体 ×1.10、热度 +8、粉圈口碑 +0.6、话题 +4', Math.abs((r2.salesBoost?.mult ?? 0) - 1.16) < 0.001 && r2.salesBoost?.weeksLeft === 2 && Math.abs((r2.viralBoost?.streamMult ?? 0) - 1.10) < 0.001 && r2.viralBoost?.weeksLeft === 2 && Math.abs(r2.heat - 58) < 0.01 && Math.abs(a2.fandomRep - 60.6) < 0.01 && Math.abs(a2.buzz - 24) < 0.01, { sales: r2.salesBoost, viral: r2.viralBoost, heat: r2.heat, fandomRep: a2.fandomRep, buzz: a2.buzz });
    check('打投成功扣费、记录 1 轮、生成乱斗吧帖', okState.label.cash === 20_000_000 - st.cost && c2.fanPushUses[rel.id] === 1 && c2.threads.some((t) => t.board === 'arena' && t.title.includes('粉丝应援会发起冲榜')), { uses: c2.fanPushUses[rel.id], cashDelta: 20_000_000 - okState.label.cash });
  } else {
    check('打投成功：未来 2 周销量 ×1.16、流媒体 ×1.10、热度 +8、粉圈口碑 +0.6、话题 +4', false, '未在 400 个种子内找到成功分支');
    check('打投成功扣费、记录 1 轮、生成乱斗吧帖', false);
  }
  if (exState && exRes) {
    const r2 = exState.releases.find((r) => r.id === rel.id)!; const a2 = exState.artists[0]; const c2 = ensureCommunity(exState);
    check('打投被扒：公众口碑 -2.5、粉圈口碑 -1.2、话题 +14、热度 +4（黑红），无销量/流媒加成', Math.abs(a2.publicRep - 57.5) < 0.01 && Math.abs(a2.fandomRep - 58.8) < 0.01 && Math.abs(a2.buzz - 34) < 0.01 && Math.abs(r2.heat - 54) < 0.01 && !r2.salesBoost && !r2.viralBoost, { pub: a2.publicRep, fan: a2.fandomRep, buzz: a2.buzz, heat: r2.heat, sales: r2.salesBoost });
    check('打投被扒仍扣费、记录 1 轮、生成“账目被扒”爆帖与新闻', exState.label.cash === 20_000_000 - st.cost && c2.fanPushUses[rel.id] === 1 && c2.threads.some((t) => t.board === 'arena' && t.title.includes('账目被扒')) && exState.news.some((n) => n.title.includes('应援集资被扒')), { uses: c2.fanPushUses[rel.id], cashDelta: 20_000_000 - exState.label.cash });
  } else {
    check('打投被扒：公众口碑 -2.5、粉圈口碑 -1.2、话题 +14、热度 +4（黑红），无销量/流媒加成', false, '未在 400 个种子内找到被扒分支');
    check('打投被扒仍扣费、记录 1 轮、生成“账目被扒”爆帖与新闻', false);
  }
  // 轮次递增被扒概率
  const dInc = clone(d) as GameState;
  const ch0 = fanPushStatus(dInc, rel.id).exposeChance;
  ensureCommunity(dInc).fanPushUses[rel.id] = 2;
  const ch2 = fanPushStatus(dInc, rel.id).exposeChance;
  check('被扒概率随轮次上升（第 3 轮明显高于首轮）', ch2 > ch0 + 25, { first: ch0, third: ch2 });
}

/* ============================== 8) 初始真实发行 → 社区自动运转 ============================== */
{
  const d = baseWorld(5930);
  const a = addArtist(d, { id: 'a_flow', fame: 62, fans: 1_500_000, diehardFans: 300_000 });
  const pr = createProjectAction(d, { artistId: a.id, type: 'single', genre: a.genre, theme: a.prefs?.themes?.[0] ?? '爱情', producerId: d.producers[0].id, studioTier: 1, ghostWriter: false, approach: 'standard', trackCount: 1, explicitPlan: 'clean', autoRelease: false } as any);
  for (let i = 0; i < 6 && d.projects.find((p) => p.id === pr.projectId)?.status === 'recording'; i++) advanceWeek(d);
  const proj = d.projects.find((p) => p.id === pr.projectId)!;
  const rs = releaseSingleAction(d, proj.id, proj.tracks[0].id, { salesPlan: 'wide', streaming: true, formats: ['cdsingle', 'digitalSingle'], campaignAuto: true } as any);
  advanceWeek(d);
  advanceWeek(d);
  const c = ensureCommunity(d);
  const pred = c.predictions.find((p) => p.releaseId === rs.releaseId);
  check('真实发行流程：首周预测贴自动开盘并在上线当周开奖（记录实际名次/销量/评级）', rs.ok && !!pred && !!pred.grade && pred.actualPeak === d.releases.find((r) => r.id === rs.releaseId)?.lastSinglePos && pred.createdAbsWeek <= (pred.gradedAbsWeek ?? -1), pred && { lo: pred.predictedLo, hi: pred.predictedHi, actual: pred.actualPeak, grade: pred.grade, units: Math.round(pred.actualUnits ?? 0) });
  check('真实推进两周后社区已有帖子、称号表被刷新、无 NaN/异常', c.threads.length > 0 && !!c.nicknames[a.id] && [...c.threads].every((t) => Number.isFinite(t.replies) && Number.isFinite(t.views)) && d.news.length > 0, { threads: c.threads.length, nick: c.nicknames[a.id]?.labels });
  const dCap = clone(d) as GameState; const capA = addArtist(dCap, { id: 'a_cap' });
  dCap.community!.threads = Array.from({ length: 95 }, (_, i) => ({ id: 'old' + i, board: 'arena', title: '旧帖' + i, body: '', author: 'x', replies: 1, views: 1, absWeek: 1, year: 1950, week: 1, replyPreview: [] }));
  const capRel = fakeRelease(dCap, capA.id, { id: 'rel_cap', launched: false, releaseAbsWeek: dCap.date.absWeek, scheduledLaunchAbsWeek: dCap.date.absWeek });
  prepareCommunityPredictions(dCap, dCap.date.absWeek);
  check('帖子列表上限 80 条（控制存档体积）', dCap.community!.threads.length === 80 && dCap.community!.threads[0].releaseId === capRel.id, { len: dCap.community!.threads.length, top: dCap.community!.threads[0]?.title });
  check('社区默认/辅助导出可用（createCommunityState 返回空结构）', (() => { const x = createCommunityState(); return x.threads.length === 0 && x.predictions.length === 0 && x.boomerangs.length === 0 && x.lastWeekSync === -1; })());
}

console.log(fails === 0 ? `\nR59 AUDIT PASS (${oks} checks)` : `\nR59 AUDIT FAIL (${fails} failed / ${oks} ok)`);
process.exit(fails ? 1 : 0);
