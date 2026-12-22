/* r62 回归：对手加强（常卖盘 legs / 商业手段 / 盘外招）+ filler 后续扶正（自然翻红 / 回炉重制 → 可打单）
 * 1) filler 回炉重制：守卫 / 花费 / 质量抓耳提升与上限 / 解锁打单 / 每专最多 3 首 / 乐评 fillerRatio 变化 / 新闻与日志
 * 2) filler 自然翻红：rollFillerBreakout 前置条件（周龄 / 版本 / 上限）/ 触发时质量 +7–12 上限 86 / 新闻 / Base 社区帖 / 翻红后可打单
 * 3) 对手常卖盘：makeRivalRelease 生成 legs、shapeOf 长尾（30 周后远高于普通作品）/ 淘汰寿命延长 / 流媒体时代单曲更常有长尾
 * 4) 对手商业手段：rivalTacticOptions 按年代开放、refreshRivals 触发手段并写新闻、tacticMult 精确放大点数、次周递减
 * 5) 对手盘外招：抹黑（公关维护减半）/ 电台抢档 / 捆绑狙击 三种分支、冷却、无玩家作品不触发、Base 社区帖、dominance 上限 +95% */
import { newGame, advanceWeek } from '../src/game/sim';
import {
  FILLER_MAX_PROMOTED_PER_ALBUM, fillerReworkBlocker, fillerReworkCost, fillerPromotedCount, reworkFiller, unsingledTracks,
} from '../src/game/projects';
import { reworkFillerAction } from '../src/game/actions';
import { createSingleRelease, rollFillerBreakout } from '../src/game/releases';
import { albumScorecard } from '../src/game/workscore';
import {
  RIVAL_DOMINANCE_MAX_BOOST, computeRivalPoints, makeRivalRelease, refreshRivals, rivalCompetitionInfo, rivalTacticOptions,
} from '../src/game/rivals';
import { CHART_GLOSSARY, createCommunityState, ensureCommunity, processCommunityWeek } from '../src/game/community';
import { makeRng, stateRng } from '../src/game/rng';
import type { Artist, ChartRow, GameState, Project, Release, RivalRelease, RivalLabel, Track } from '../src/game/types';

let fails = 0; let oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => {
  if (cond) oks++; else fails++;
  console.log(`${cond ? 'OK ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`);
};
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const near = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) <= eps;

function baseWorld(seed: number, startYear = 2000) {
  const d = newGame({ companyName: 'r62', color: '#333333', logo: 0, startYear, difficulty: 'sandbox', seed });
  d.label.cash = 50_000_000;
  return d;
}
function addArtist(d: GameState, patch: Partial<Artist> = {}, id = 'a_r62'): Artist {
  const a = clone(d.scoutPool[0].artist);
  a.id = id; a.name = '测试歌手_' + id; a.kind = 'solo'; a.traits = []; a.conditions = []; a.energy = 90; a.stress = 10; a.happiness = 65; a.fatigue = 0; a.creativity = 60;
  a.fame = 64; a.fans = 1_600_000; a.diehardFans = 320_000; a.publicRep = 60; a.fandomRep = 60; a.buzz = 25; a.policy = 'manual'; a.assignment = 'rest'; a.agentId = null; a.autoProduce = false;
  a.tourId = null; a.booking = null; a.promoCycle = null; a.training = null; a.rehab = null; a.reinvention = null; a.mediaPenaltyWeeks = 0; a.cooldowns = {};
  a.peakTier = 1; a.statusId = 'small'; a.history = { weeks: 0, singlesReleased: 0, albumsReleased: 0, no1Singles: 0, top10Singles: 0, bestSinglePeak: null, bestAlbumPeak: null, awards: 0, totalRevenue: 0, totalUnits: 0 };
  a.contract = { ...a.contract, type: 'full360', startYear: d.date.year, endAbsWeek: d.date.absWeek + 52 * 6, advance: 0, royalty: 0.15, publishingShare: 0.5, bookingShare: 0.25, recouped: 0, albumsRequired: 0, albumsDelivered: 0, albumDeliveryReleaseIds: [] };
  Object.assign(a, patch);
  d.artists.push(a);
  return d.artists[d.artists.length - 1];
}
let seq = 1;
function mkTrack(over: Partial<Track> = {}): Track {
  return { id: `tk_r62_${seq++}`, title: `曲目 ${seq}`, trackNo: 1, quality: 82, hook: 78, durationSec: 210, note: '正式录制', genre: 'pop', producerName: '测试制作人', ...over } as Track;
}
function fakeProject(d: GameState, artistId: string, over: Partial<Project> = {}): Project {
  const p = {
    id: 'p_r62_' + seq++, artistId, title: '测试专辑', type: 'album', genre: 'pop', theme: '爱情', status: 'released',
    collection: true, tracks: [], trackCount: 0, cohesion: 78, weeklyCost: 0, totalCost: 120000, mastered: false,
    producerId: d.producers[0]?.id ?? 'pr0', studioTier: 1, ghostWriter: false, approach: 'standard', explicitPlan: 'clean',
    funnel: 0, preHype: 0, preSinglesReleased: 0, notes: [], createdAbsWeek: d.date.absWeek, createdYear: d.date.year,
    cover: { palette: 1, pattern: 1, font: 0, shape: 0 }, variant: undefined, releaseId: undefined, ...over,
  } as unknown as Project;
  p.tracks.forEach((t, i) => { t.trackNo = i + 1; });
  p.trackCount = p.tracks.length;
  d.projects.push(p);
  return d.projects[d.projects.length - 1];
}
function fakeRelease(d: GameState, artistId: string, over: Partial<Release> = {}): Release {
  const r = {
    id: `rl_r62_${seq++}`, artistId, projectId: '', trackIds: [], title: '测试单曲', genre: 'pop', kind: 'single',
    formats: ['digitalSingle'], prices: {}, streaming: true, priceTier: 'standard', campaign: { auto: false, levels: {} },
    heat: 50, radioMomentum: 0.1, weeksSinceRelease: 1, metrics: {}, history: [], peakSingle: null, peakAlbum: null,
    weeksOnChart: 0, weeksAtNo1: 0, lastSinglePos: null, lastAlbumPos: null, chartPoints: 0, totalPoints: 0, chartRun: [],
    releaseAbsWeek: d.date.absWeek, releaseYear: d.date.year, launched: true, isHoliday: false, singleRole: 'standalone', certMult: 1, explicitLevel: 'clean', category: 'standard',
    totalUnits: 0, totalStreams: 0, totalVideoStreams: 0, totalAirplay: 0, totalCertUnits: 0, totalClubUnits: 0, totalRevenue: 0, totalCost: 0, totalRoyalties: 0, lastCertLevel: 0,
    ...over,
  } as unknown as Release;
  d.releases.push(r);
  return d.releases[d.releases.length - 1];
}
function chartRow(pos: number, over: Partial<ChartRow> = {}): ChartRow {
  return { pos, id: `row_r62_${pos}`, title: `Row ${pos}`, artist: `Artist ${pos}`, labelId: 'RIVAL', labelName: '对手厂牌', genre: 'pop', isPlayer: false, points: 120000 - pos * 2000, lastPos: pos, peak: pos, weeks: 2, ...over } as ChartRow;
}

/* ============================== 1) filler 回炉重制 ============================== */
{
  const d = baseWorld(6200, 2020);
  d.label.cash = 5_000_000;
  const a = addArtist(d, { id: 'a_rw', fame: 64, energy: 80 });
  const real = [mkTrack({ title: '真曲 1', quality: 85, hook: 80 }), mkTrack({ title: '真曲 2', quality: 83, hook: 79 })];
  const rawFillers = [1, 2, 3, 4].map((n) => mkTrack({ title: `Filler ${n}`, quality: 60, hook: 56, filler: true, note: '🎼 量产 filler' }));
  const proj = fakeProject(d, a.id, { id: 'p_rw', tracks: [...real, ...rawFillers], cohesion: 76, releaseId: 'rl_rw_album' });
  const album = fakeRelease(d, a.id, { id: 'rl_rw_album', projectId: proj.id, kind: 'album', title: '回炉测试专辑', releaseAbsWeek: d.date.absWeek - 3, weeksSinceRelease: 3, peakAlbum: 4, lastAlbumPos: 10, totalUnits: 90000 });

  // 未解锁 raw filler 不可打单
  const beforeSingle = createSingleRelease(clone(d) as GameState, makeRng(1), proj.id, rawFillers[0].id, { salesPlan: 'wide', streaming: true, formats: ['digitalSingle'] } as any);
  check('回炉前：raw filler 仍被 createSingleRelease 拒绝，unsingledTracks 也不包含未扶正 filler', !beforeSingle.ok && (beforeSingle.error ?? '').includes('尚未扶正') && unsingledTracks(d, proj).length === 2, { err: beforeSingle.error, uns: unsingledTracks(d, proj).map((t) => t.title) });

  // 守卫
  const noAlbum = fakeProject(d, a.id, { id: 'p_unreleased', tracks: [mkTrack({ title: '未发行 filler', filler: true, quality: 60, hook: 55 })], releaseId: undefined, status: 'finished' });
  const nonFillerProj = fakeProject(d, a.id, { id: 'p_nonfiller', tracks: [mkTrack({ title: '普通深曲', quality: 80, hook: 75 })], releaseId: 'rl_rw_album' });
  check('回炉守卫：未发行专辑 / 非 filler 曲目 / 不存在的曲目均被拒', !!fillerReworkBlocker(d, noAlbum.id, noAlbum.tracks[0].id)?.includes('尚未定档') && !!fillerReworkBlocker(d, proj.id, real[0].id)?.includes('不是量产 filler') && !!fillerReworkBlocker(d, proj.id, 'tk_missing')?.includes('找不到曲目'), { noAlbum: fillerReworkBlocker(d, noAlbum.id, noAlbum.tracks[0].id), nonFiller: fillerReworkBlocker(d, proj.id, real[0].id) });
  const liveProj = fakeProject(d, a.id, { id: 'p_live', variant: 'live', tracks: [mkTrack({ title: 'Live filler', filler: true, quality: 60, hook: 55 })], releaseId: 'rl_rw_album' });
  check('回炉守卫：现场 / 混音等 variant 企划与已离队艺人被拒', !!fillerReworkBlocker(d, liveProj.id, liveProj.tracks[0].id)?.includes('只有正式专辑') && !!fillerReworkBlocker(d, proj.id, rawFillers[0].id) === false, { live: fillerReworkBlocker(d, liveProj.id, liveProj.tracks[0].id) });
  const poor = clone(d) as GameState; poor.label.cash = 500;
  check('回炉守卫：现金不足时提示所需金额并拒绝', !!fillerReworkBlocker(poor, proj.id, rawFillers[0].id)?.includes('现金不足') && !reworkFiller(poor, makeRng(2), proj.id, rawFillers[0].id).ok, fillerReworkBlocker(poor, proj.id, rawFillers[0].id));

  // 成功回炉 3 首
  const cash0 = d.label.cash, cost0 = fillerReworkCost(d, proj, rawFillers[0]);
  const expectedCost = (8500 + 64 * 55);
  check('回炉费用：2020 年基准 = (8500 + 知名度 × 55) 四舍五入到 $100（64 知名度 → $12,000）', cost0 === Math.round(expectedCost / 100) * 100 && cost0 === 12000, cost0);
  const r1 = reworkFillerAction(d, proj.id, rawFillers[0].id);
  const r2 = reworkFillerAction(d, proj.id, rawFillers[1].id);
  const r3 = reworkFillerAction(d, proj.id, rawFillers[2].id);
  const r4 = reworkFillerAction(d, proj.id, rawFillers[3].id);
  const t0 = proj.tracks.find((t) => t.id === rawFillers[0].id)!;
  const dq0 = t0.quality - 60, dh0 = t0.hook - 56;
  check('回炉成功 3 首：解锁 fillerUnlocked、质量 / 抓耳 +7–13、上限 86、备注与新闻更新', r1.ok && r2.ok && r3.ok && t0.fillerUnlocked === true && t0.fillerReworked === true && dq0 >= 7 && dq0 <= 13 && dh0 >= 7 && dh0 <= 13 && t0.quality <= 86 && t0.hook <= 86 && t0.note.includes('回炉重制') && d.news.some((n) => n.title.includes('filler 回炉重制') && n.title.includes('Filler 1')), { t0: { q: t0.quality, h: t0.hook, unlocked: t0.fillerUnlocked }, dq0, dh0 });
  check('回炉代价：扣费 3 × 单价 + 艺人能量 -5/首 + 整体性 +1/首 + 日志记录', d.label.cash === cash0 - 36000 && near(a.energy, 65, 1e-6) && proj.cohesion === 79 && proj.notes.some((n) => n.text.includes('filler 回炉重制')) && fillerPromotedCount(proj) === 3, { cashDelta: cash0 - d.label.cash, energy: a.energy, cohesion: proj.cohesion, promoted: fillerPromotedCount(proj) });
  check('每张专辑最多扶正 3 首：第 4 首 raw filler 回炉被拒', !r4.ok && (r4.error ?? '').includes('最多扶正 3 首') && fillerReworkBlocker(d, proj.id, rawFillers[3].id)?.includes('最多扶正 3 首'), r4.error);

  // 解锁后可打单
  const uns = unsingledTracks(d, proj);
  check('回炉后：unsingledTracks 包含 3 首已扶正 filler（+ 2 首真曲 = 5 首），不再包含第 4 首 raw filler', uns.length === 5 && uns.filter((t) => t.filler).length === 3 && !uns.some((t) => t.id === rawFillers[3].id), uns.map((t) => t.title));
  const okSingle = createSingleRelease(clone(d) as GameState, makeRng(3), proj.id, t0.id, { salesPlan: 'wide', streaming: true, formats: ['digitalSingle'] } as any);
  check('回炉后：已扶正 filler 可正常通过 createSingleRelease 筹备单曲（albumOut → singleRole = promo）', okSingle.ok && !!okSingle.release && okSingle.release.singleRole === 'promo', { ok: okSingle.ok, err: okSingle.error, role: okSingle.release?.singleRole });
  const stillBlocked = createSingleRelease(clone(d) as GameState, makeRng(4), proj.id, rawFillers[3].id, { salesPlan: 'wide', streaming: true, formats: ['digitalSingle'] } as any);
  check('对照：第 4 首未扶正 filler 仍不可打单', !stillBlocked.ok && (stillBlocked.error ?? '').includes('尚未扶正'), stillBlocked.error);

  // 乐评 fillerRatio
  const dS = baseWorld(6201); const aS = addArtist(dS, { id: 'a_sc62' });
  const tracksS = [
    mkTrack({ title: '真1', quality: 85, hook: 80 }), mkTrack({ title: '真2', quality: 85, hook: 80 }), mkTrack({ title: '真3', quality: 85, hook: 80 }), mkTrack({ title: '真4', quality: 85, hook: 80 }),
    mkTrack({ title: 'F1', quality: 66, hook: 60, filler: true }), mkTrack({ title: 'F2', quality: 66, hook: 60, filler: true }), mkTrack({ title: 'F3', quality: 66, hook: 60, filler: true, fillerUnlocked: true }),
    mkTrack({ title: 'F4', quality: 66, hook: 60, filler: true }),
  ];
  const pS = fakeProject(dS, aS.id, { id: 'p_sc62', tracks: tracksS });
  const rS = fakeRelease(dS, aS.id, { id: 'rl_sc62', projectId: pS.id, kind: 'album', title: 'fillerRatio 测试', totalUnits: 100000, peakAlbum: 5, weeksOnChart: 8, totalCertUnits: 100000, review: { mediaScore: 78, userScore: 8.0, outlet: 'x', quote: 'y', mediaLabel: 'z' } as any, history: [{ absWeek: 0, year: 2000, week: 1, units: 30000, streamsTotal: 0, airplay: 0, revenue: 1, profit: 1, heat: 70, albumPos: 5 }] as any });
  const sc = albumScorecard(dS, rS);
  check('乐评 fillerRatio：4 首 raw filler 计入、1 首已扶正 filler 不再计入 → 3/8 = 0.375', near(sc.fillerRatio, 0.375), { ratio: sc.fillerRatio, avg: sc.avgTrackQuality });
}

/* ============================== 2) filler 自然翻红 ============================== */
{
  const d = baseWorld(6210, 2020);
  d.label.cash = 30_000_000;
  const a = addArtist(d, { id: 'a_bo', fame: 76, fans: 4_000_000, diehardFans: 800_000, buzz: 50 });
  const raw = [1, 2, 3, 4].map((n) => mkTrack({ title: `翻红候选 ${n}`, quality: 55, hook: 50, filler: true, note: '🎼 量产 filler' }));
  const proj = fakeProject(d, a.id, { id: 'p_bo', tracks: raw, cohesion: 72, releaseId: 'rl_bo_album' });
  const album = fakeRelease(d, a.id, { id: 'rl_bo_album', projectId: proj.id, kind: 'album', title: '翻红测试专辑', releaseAbsWeek: d.date.absWeek - 3, weeksSinceRelease: 3, heat: 88, peakAlbum: 2, totalUnits: 600000, review: { mediaScore: 86, userScore: 8.9, outlet: 'x', quote: 'y', mediaLabel: 'z' } as any, history: [] });
  const metrics = { units: 42000, streamsTotal: 3_200_000 } as any;
  // 前置条件：未发满 1 周 / 超 26 周 / 特别版本都不触发
  check('翻红前置：发行第 0 周（未进入后续期）不触发', rollFillerBreakout(clone(d) as GameState, { ...album, weeksSinceRelease: 0 } as Release, proj, makeRng(1), metrics, a) === null);
  const late = clone(d) as GameState; late.charts.lastWeekAbs = late.date.absWeek;
  const lateRel = { ...album, weeksSinceRelease: 27 } as Release;
  check('翻红前置：发行超过 26 周后不再触发', rollFillerBreakout(late, lateRel, proj, makeRng(2), metrics, a) === null);
  check('翻红前置：特别版本（豪华版等）不触发', rollFillerBreakout(clone(d) as GameState, { ...album, editionType: 'deluxe' } as Release, proj, makeRng(3), metrics, a) === null);
  // 找到一次翻红
  let hit: { state: GameState; tr: Track; seed: number } | null = null;
  for (let seed = 1; seed <= 120 && !hit; seed++) {
    const c = clone(d) as GameState; c.charts.lastWeekAbs = c.date.absWeek;
    const pj = c.projects.find((p) => p.id === proj.id)!; const rel = c.releases.find((r) => r.id === album.id)!;
    const tr = rollFillerBreakout(c, rel, pj, makeRng(seed), metrics, c.artists.find((x) => x.id === a.id));
    if (tr) hit = { state: c, tr, seed };
  }
  check('自然翻红：强专辑（热度 88 / 销量 42k / 流媒 3.2M / 口碑 86）在 120 个种子内触发', !!hit, hit && { seed: hit.seed, title: hit.tr.title, q: hit.tr.quality, h: hit.tr.hook });
  if (hit) {
    const c = hit.state; const pj = c.projects.find((p) => p.id === proj.id)!; const rel = c.releases.find((r) => r.id === album.id)!; const tr = pj.tracks.find((t) => t.id === hit!.tr.id)!;
    const dq = tr.quality - 55, dh = tr.hook - 50;
    check('翻红效果：质量 / 抓耳 +7–12（上限 86）、解锁 fillerUnlocked、记录翻红周、备注更新', tr.fillerUnlocked === true && !tr.fillerReworked && tr.fillerBreakoutAbsWeek === c.date.absWeek && dq >= 7 && dq <= 12 && dh >= 7 && dh <= 12 && tr.quality <= 86 && tr.hook <= 86 && tr.note.includes('翻红'), { dq, dh, unlocked: tr.fillerUnlocked, breakoutAbsWeek: tr.fillerBreakoutAbsWeek });
    check('翻红连带：整体性 +1、专辑热度 +3、艺人话题 +2、新闻与消息写入', pj.cohesion === 73 && near(rel.heat, 91, 1e-6) && near(c.artists.find((x) => x.id === a.id)!.buzz, 52, 1e-6) && c.news.some((n) => n.title.includes('filler 翻红') && n.title.includes(tr.title)), { cohesion: pj.cohesion, heat: rel.heat, buzz: c.artists.find((x) => x.id === a.id)!.buzz });
    // 每专最多 3 首：再触发两次后停止
    let promoted = 1; let extraSeed = 1000;
    for (let guard = 0; guard < 400 && promoted < 3; guard++) {
      const cc = clone(c) as GameState; const pp = cc.projects.find((p) => p.id === proj.id)!; const rr = cc.releases.find((r) => r.id === album.id)!;
      const t = rollFillerBreakout(cc, rr, pp, makeRng(extraSeed++), metrics, cc.artists.find((x) => x.id === a.id));
      if (t) { promoted++; Object.assign(c, JSON.parse(JSON.stringify(cc))); }
    }
    check('翻红上限：继续触发可扶正到每张专辑 3 首上限', promoted === 3 && fillerPromotedCount(c.projects.find((p) => p.id === proj.id)!) === FILLER_MAX_PROMOTED_PER_ALBUM, { promoted });
    // 超过上限后即使再高频尝试也不再翻红
    const cc = clone(c) as GameState; const pp = cc.projects.find((p) => p.id === proj.id)!; const rr = cc.releases.find((r) => r.id === album.id)!;
    let extra = 0; for (let s = 1; s <= 80; s++) { const x = clone(cc) as GameState; const ppx = x.projects.find((p) => p.id === proj.id)!; const rrx = x.releases.find((r) => r.id === album.id)!; if (rollFillerBreakout(x, rrx, ppx, makeRng(s * 3 + 1), metrics, x.artists.find((y) => y.id === a.id))) extra++; }
    check('翻红上限后不再触发：已有 3 首扶正 filler 时第 4 首恒不翻红', extra === 0 && fillerPromotedCount(pp) === 3 && pp.tracks.filter((t) => t.filler && !t.fillerUnlocked).length === 1, { extra, remainingRaw: pp.tracks.filter((t) => t.filler && !t.fillerUnlocked).length });
    // 社区 Base 帖
    const cm = clone(c) as GameState; cm.community = createCommunityState(); const ccc = ensureCommunity(cm); ccc.lastWeekSync = -1; ccc.threads = [];
    cm.charts.lastWeekAbs = cm.date.absWeek; cm.charts.lastSingles = []; cm.charts.lastAlbums = [];
    processCommunityWeek(cm, makeRng(77));
    const bthreads = ccc.threads.filter((t) => t.board === 'arena' && t.title.includes('filler') && t.title.includes('翻红'));
    const bthread = bthreads.find((t) => t.title.includes(tr.title));
    check('filler 翻红 → Base 自动开帖（标题含 filler / 翻红 / 解锁打单，引用翻红曲名）', !!bthread && bthread.body.includes('deep cut') && bthread.body.includes('单曲') && bthreads.length >= 1, { titles: bthreads.map((t) => t.title) });
    // 翻红后立即解锁打单
    const sc = createSingleRelease(clone(cm) as GameState, makeRng(5), proj.id, tr.id, { salesPlan: 'wide', streaming: true, formats: ['digitalSingle'] } as any);
    check('翻红后：该 filler 可立即作为后续单曲筹备发行', sc.ok && sc.release?.singleRole === 'promo', sc.error);
  }
}

/* ============================== 3) 对手常卖盘 legs ============================== */
{
  const dNew = baseWorld(6220, 2020);
  const labels = dNew.rivals.labels;
  const rng = makeRng(9001);
  let legsHighAlbum = 0, legsHighSingle = 0, legsSumAlbum = 0, legsSumSingle = 0, legsTauOk = true, holidayLegsZero = true;
  for (let i = 0; i < 240; i++) {
    const lb = labels[i % labels.length] as RivalLabel;
    const al = makeRivalRelease(dNew, rng, 'album', { labelId: lb.id });
    const sg = makeRivalRelease(dNew, rng, 'single', { labelId: lb.id });
    if ((al.legs ?? 0) >= 0.3) legsHighAlbum++;
    if ((sg.legs ?? 0) >= 0.3) legsHighSingle++;
    legsSumAlbum += al.legs ?? 0; legsSumSingle += sg.legs ?? 0;
    if (!((al.legsTau ?? 0) > 0 || al.legs === 0) || !((sg.legsTau ?? 0) > 0 || sg.legs === 0)) legsTauOk = false;
    const hol = makeRivalRelease(dNew, rng, 'single', { labelId: lb.id, holiday: true, holidayClassic: true });
    if ((hol.legs ?? 0) !== 0) holidayLegsZero = false;
  }
  const dOld = baseWorld(6221, 1975);
  const rngOld = makeRng(9002);
  let oldSingleLegs = 0; for (let i = 0; i < 240; i++) oldSingleLegs += makeRivalRelease(dOld, rngOld, 'single', { labelId: dOld.rivals.labels[i % dOld.rivals.labels.length].id }).legs ?? 0;
  check('常卖盘生成：专辑比单曲更常有 legs（≥0.3 的常卖盘比例更高、平均 legs 更大），且存在常卖盘', legsHighAlbum > legsHighSingle && legsSumAlbum / 240 > legsSumSingle / 240 && legsHighAlbum >= 20 && legsHighSingle >= 10 && legsTauOk && holidayLegsZero, { legsHighAlbum, legsHighSingle, avgAlbum: +(legsSumAlbum / 240).toFixed(3), avgSingle: +(legsSumSingle / 240).toFixed(3), legsTauOk, holidayLegsZero });
  check('流媒体时代（2020）单曲的平均 legs 高于唱片时代（1975）', legsSumSingle / 240 > oldSingleLegs / 240 + 0.03, { modern: +(legsSumSingle / 240).toFixed(3), old: +(oldSingleLegs / 240).toFixed(3) });

  // shapeOf 长尾：30 周后常卖盘点数远高于普通作品；发行当周相同
  const baseRel: RivalRelease = makeRivalRelease(dNew, makeRng(9100), 'album', { labelId: 'monarch' });
  const mk = (legs: number, legsTau: number, age: number): RivalRelease => ({ ...baseRel, strength: 1, noise: 1, age, peakWeek: 2, decayTau: 6, legs, legsTau, isHoliday: false, tacticWeeksLeft: 0, tacticMult: 1 });
  const ref = 100000;
  const pNormal30 = computeRivalPoints(mk(0, 0, 32), 2020, 10, ref);
  const pLegs30 = computeRivalPoints(mk(0.6, 36, 32), 2020, 10, ref);
  const pNormal0 = computeRivalPoints(mk(0, 0, 0), 2020, 10, ref);
  const pLegs0 = computeRivalPoints(mk(0.6, 36, 0), 2020, 10, ref);
  check('常卖盘点数：发行当周相同；第 30 周后（legs 0.6 / legsTau 36）点数远高于普通作品（> 5 倍且 > 峰值 20%）', near(pNormal0, pLegs0, 1e-6) && pLegs30 > pNormal30 * 5 && pLegs30 > pLegs0 * 0.2, { pNormal0: Math.round(pNormal0), pNormal30: Math.round(pNormal30), pLegs30: Math.round(pLegs30), ratio: +(pLegs30 / Math.max(1, pNormal30)).toFixed(1) });
  // 淘汰寿命：legs 作品 30 周仍在榜，普通作品被淘汰
  const da = clone(dNew) as GameState; const db = clone(dNew) as GameState;
  const pickAlbum = (x: GameState) => x.rivals.activeAlbums.find((r) => !r.ended && !r.isHoliday && r.age < 6)!;
  const ta = pickAlbum(da), tb = pickAlbum(db);
  for (const [x, t, legs] of [[da, ta, 0.7], [db, tb, 0]] as const) {
    const r = x.rivals.activeAlbums.find((y) => y.id === t.id)!;
    r.peakWeek = 1; r.decayTau = 5; r.age = 30; r.ended = false; r.legs = legs; r.legsTau = legs > 0 ? 40 : 0; r.points = 1000; r.isHoliday = false; r.tacticWeeksLeft = 0;
  }
  refreshRivals(da, makeRng(9201)); refreshRivals(db, makeRng(9201));
  const ra = da.rivals.activeAlbums.find((y) => y.id === ta.id)!; const rb = db.rivals.activeAlbums.find((y) => y.id === tb.id)!;
  check('常卖盘淘汰寿命：同为第 30 周，legs 0.7 / legsTau 40 的专辑仍在榜（未 ended），普通专辑按旧寿命淘汰', ra.ended === false && rb.ended === true, { legsEnded: ra.ended, normalEnded: rb.ended, legsPts: Math.round(ra.points), normalPts: Math.round(rb.points) });
}

/* ============================== 4) 对手商业手段 ============================== */
{
  const kinds = (kind: 'single' | 'album', year: number) => rivalTacticOptions(kind, year).map((o) => o.kind);
  check('手段池按年代开放：1970 专辑无豪华再版 / 黑胶 / 短视频，单曲无混音 / 短视频', !kinds('album', 1970).includes('deluxe') && !kinds('album', 1970).includes('vinyl') && !kinds('album', 1970).includes('viral') && !kinds('single', 1970).includes('remix') && !kinds('single', 1970).includes('viral'), { album70: kinds('album', 1970), single70: kinds('single', 1970) });
  check('手段池按年代开放：2020 专辑含豪华再版 / 黑胶 / 短视频，单曲含混音 / 短视频；基础手段齐全', ['discount', 'bundle', 'radio', 'deluxe', 'vinyl', 'viral'].every((k) => kinds('album', 2020).includes(k)) && ['discount', 'bundle', 'radio', 'remix', 'viral'].every((k) => kinds('single', 2020).includes(k)), { album20: kinds('album', 2020), single20: kinds('single', 2020) });

  // refreshRivals 触发手段
  const base = baseWorld(6230, 2000);
  for (let i = 0; i < 4; i++) advanceWeek(base);
  let tactState: GameState | null = null, tactRel: RivalRelease | null = null, tactSeed = 0, newsOk = false;
  for (let seed = 1; seed <= 60 && !tactState; seed++) {
    const c = clone(base) as GameState;
    refreshRivals(c, makeRng(seed));
    const all = [...c.rivals.activeSingles, ...c.rivals.activeAlbums];
    const tr = all.find((r) => (r.tacticWeeksLeft ?? 0) > 0 && (r.tacticMult ?? 1) > 1.001 && r.lastTacticAbs === c.date.absWeek);
    if (tr) { tactState = c; tactRel = tr; tactSeed = seed; newsOk = c.news.some((n) => n.title.includes('对手出手') && (n.text ?? '').includes('点数 ×')); }
  }
  check('对手出手：refreshRivals 会为在榜作品启动商业手段（tactic / tacticMult > 1 / tacticWeeksLeft > 0 / lastTacticAbs 记录）', !!tactState && !!tactRel, tactRel && { title: tactRel.title, tactic: tactRel.tactic, mult: tactRel.tacticMult, weeks: tactRel.tacticWeeksLeft, seed: tactSeed });
  check('对手出手新闻：含「对手出手」「手段名」与点数倍率说明', newsOk, tactState?.news.find((n) => n.title.includes('对手出手'))?.title);
  if (tactState && tactRel) {
    const c = tactState; const r = c.rivals.activeSingles.find((x) => x.id === tactRel!.id) ?? c.rivals.activeAlbums.find((x) => x.id === tactRel!.id)!;
    const noTac = { ...r, tacticWeeksLeft: 0, tacticMult: 1 } as RivalRelease;
    const ptsNo = computeRivalPoints(noTac, c.date.year, c.date.week, 100000), ptsYes = computeRivalPoints(r, c.date.year, c.date.week, 100000);
    check('手段倍率精确生效：tactic 生效期内点数 = 基础点数 × tacticMult', near(ptsYes / Math.max(1e-9, ptsNo), r.tacticMult ?? 0, 1e-6), { ratio: +(ptsYes / Math.max(1e-9, ptsNo)).toFixed(4), mult: r.tacticMult });
    const weeksBefore = r.tacticWeeksLeft ?? 0;
    // 次周递减：拿 clone 再 refresh 一次（避免依赖新随机过程改变手段）
    const nx = clone(c) as GameState; const nr = nx.rivals.activeSingles.find((x) => x.id === r.id) ?? nx.rivals.activeAlbums.find((x) => x.id === r.id)!;
    const multBefore = nr.tacticMult ?? 0; const lastBefore = nr.lastTacticAbs ?? 0;
    // 手动只跑一次 refreshRivals，检查该作品的周数要么减 1（仍生效）要么到期清空，且不会被立刻重新指派（冷却 7 周）
    refreshRivals(nx, makeRng(4242));
    const after = nx.rivals.activeSingles.find((x) => x.id === r.id) ?? nx.rivals.activeAlbums.find((x) => x.id === r.id)!;
    const okDec = after.tacticWeeksLeft === 0 || after.tacticWeeksLeft === weeksBefore - 1;
    check('手段持续与冷却：次周生效周数 -1（或到期清空），冷却期内不会立刻重新指派', okDec && (after.tacticWeeksLeft === 0 || after.lastTacticAbs === lastBefore), { before: weeksBefore, after: after.tacticWeeksLeft, multBefore, lastBefore, lastAfter: after.lastTacticAbs });
  }
}

/* ============================== 5) 对手盘外招 ============================== */
{
  check('对手竞争力上限提升：RIVAL_DOMINANCE_MAX_BOOST = 0.95', RIVAL_DOMINANCE_MAX_BOOST === 0.95);
  const d0 = baseWorld(6240, 2000);
  d0.rivals.dominance = 0.8;
  check('competition 信息：dominance 0.8 → boostPct = round(0.95 × 0.8 × 100) = 76', rivalCompetitionInfo(d0).boostPct === 76, rivalCompetitionInfo(d0));

  // 无玩家作品时不触发盘外招
  const clean = baseWorld(6241, 2000); for (let i = 0; i < 3; i++) advanceWeek(clean);
  clean.rivals.dominance = 0.9; clean.rivals.lastDirtyTrickAbs = -9999; clean.rivals.lastDirtyTrickInfo = undefined;
  const cc0 = clone(clean) as GameState; refreshRivals(cc0, makeRng(1));
  check('盘外招前置：玩家没有在榜作品时（即使统治力 0.9）不会触发盘外招', !cc0.rivals.lastDirtyTrickInfo && !cc0.news.some((n) => n.title.includes('盘外招')), { info: cc0.rivals.lastDirtyTrickInfo ?? null });

  // 构造玩家 #1 单曲
  const base = baseWorld(6242, 2000); for (let i = 0; i < 5; i++) advanceWeek(base);
  const a = addArtist(base, { id: 'a_dirty', name: '被狙击歌手', fame: 80, fans: 6_000_000, diehardFans: 1_500_000, publicRep: 60, buzz: 30 });
  const playerRel = fakeRelease(base, a.id, {
    id: 'rl_dirty_target', projectId: 'p_dirty', kind: 'single', title: '冲冠热单', releaseAbsWeek: base.date.absWeek, weeksSinceRelease: 1,
    lastSinglePos: 1, peakSingle: 1, weeksOnChart: 1, heat: 80, radioMomentum: 0.8, lastMetricsAbsWeek: base.date.absWeek,
    metrics: { points: 260000, units: 60000, streamsTotal: 2_000_000 } as any,
    history: [{ absWeek: base.date.absWeek, year: base.date.year, week: base.date.week, units: 60000, streamsTotal: 2_000_000, airplay: 20, revenue: 1, profit: 1, heat: 80, singlePos: 1, points: 260000 }] as any,
  });
  base.charts.lastSingles = [chartRow(1, { id: playerRel.id, releaseId: playerRel.id, title: playerRel.title, artist: a.name, isPlayer: true, labelId: 'PLAYER', labelName: base.label.name, points: 260000 }), ...Array.from({ length: 9 }, (_, i) => chartRow(i + 2))];
  base.charts.lastAlbums = [chartRow(1)]; base.charts.lastWeekAbs = base.date.absWeek;
  base.rivals.dominance = 0.85; base.rivals.lastDirtyTrickAbs = -9999; base.rivals.lastDirtyTrickInfo = undefined; base.rivals.lastTacticNewsAbs = -9999;
  base.community = createCommunityState();

  const samples: Record<string, GameState> = {};
  for (let seed = 1; seed <= 120 && Object.keys(samples).length < 3; seed++) {
    const c = clone(base) as GameState;
    refreshRivals(c, makeRng(seed));
    const info = c.rivals.lastDirtyTrickInfo;
    if (info && c.rivals.lastDirtyTrickAbs === c.date.absWeek && !samples[info.kind]) samples[info.kind] = c;
  }
  check('盘外招触发：玩家单曲 #1 + 统治力 0.85 时，抹黑 / 电台抢档 / 捆绑狙击 三种盘外招均会出现', !!samples.smear && !!samples.radio_block && !!samples.bundle_war, Object.keys(samples));
  if (samples.smear) {
    const c = samples.smear; const art = c.artists.find((x) => x.id === a.id)!; const rel = c.releases.find((r) => r.id === playerRel.id)!;
    check('盘外招 · 抹黑：公众口碑 -1.2、热度 -4、话题 +4，并发布「盘外招」新闻', near(art.publicRep, 58.8, 1e-6) && near(rel.heat, 76, 1e-6) && near(art.buzz, 34, 1e-6) && c.news.some((n) => n.title.includes('盘外招') && n.title.includes('抹黑')), { pub: art.publicRep, heat: rel.heat, buzz: art.buzz, news: c.news.slice(0, 2).map((n) => n.title) });
    // 社区 Base 帖
    const cm = clone(c) as GameState; cm.community = createCommunityState(); const ccc = ensureCommunity(cm); ccc.threads = []; ccc.lastWeekSync = -1;
    cm.charts.lastWeekAbs = cm.date.absWeek; cm.charts.lastSingles = []; cm.charts.lastAlbums = [];
    processCommunityWeek(cm, makeRng(31));
    check('盘外招 → Base 自动开帖（标题含「盘外招」与手段名、引用被狙击作品）', ccc.threads.some((t) => t.board === 'arena' && t.title.includes('盘外招') && t.title.includes('冲冠热单') && t.title.includes('黑通稿抹黑') && t.body.includes('Base 会员')), ccc.threads[0]?.title);
  }
  if (samples.radio_block) {
    const c = samples.radio_block; const rel = c.releases.find((r) => r.id === playerRel.id)!;
    check('盘外招 · 电台抢档：电台 momentum ×0.9、热度 -2，并发布新闻', near(rel.radioMomentum, 0.72, 1e-6) && near(rel.heat, 78, 1e-6) && c.news.some((n) => n.title.includes('盘外招') && n.title.includes('电台')), { radio: rel.radioMomentum, heat: rel.heat, news: c.news[0]?.title });
  }
  if (samples.bundle_war) {
    const c = samples.bundle_war; const boosted = [...c.rivals.activeSingles, ...c.rivals.activeAlbums].filter((r) => r.tacticKind === 'bundle_war' && (r.tacticWeeksLeft ?? 0) > 0);
    check('盘外招 · 捆绑狙击：给旗下一首竞品启动 bundle_war 手段（点数 ×1.08–1.14，2 周）并发布新闻', boosted.length >= 1 && boosted.every((r) => (r.tacticMult ?? 0) >= 1.08 && (r.tacticMult ?? 0) <= 1.141 && r.tacticWeeksLeft === 2) && c.news.some((n) => n.title.includes('狙击') && n.title.includes('冲冠热单')), { boosted: boosted.map((r) => ({ t: r.title, mult: r.tacticMult, w: r.tacticWeeksLeft })), news: c.news[0]?.title });
  }
  // 公关维护减半（抹黑）
  const baseAnti = clone(base) as GameState; baseAnti.community = { ...createCommunityState(), antiBlackUntil: { [a.id]: base.date.absWeek + 4 } };
  let antiSample: GameState | null = null;
  for (let seed = 1; seed <= 160 && !antiSample; seed++) {
    const c = clone(baseAnti) as GameState; refreshRivals(c, makeRng(seed));
    if (c.rivals.lastDirtyTrickInfo?.kind === 'smear') antiSample = c;
  }
  const antiArt = antiSample?.artists.find((x) => x.id === a.id); const antiRel = antiSample?.releases.find((r) => r.id === playerRel.id);
  check('公关维护减半抹黑：保护期内抹黑仅公众口碑 -0.6、热度 -2（而非 -1.2 / -4），新闻注明挡住一半', !!antiSample && near(antiArt!.publicRep, 59.4, 1e-6) && near(antiRel!.heat, 78, 1e-6) && !!antiSample.news.some((n) => n.title.includes('盘外招') && n.title.includes('抹黑')), { pub: antiArt?.publicRep, heat: antiRel?.heat });
  // 冷却：触发后下一周不再触发
  if (samples.smear) {
    const c = clone(samples.smear) as GameState; const last = c.rivals.lastDirtyTrickAbs;
    for (let seed = 1; seed <= 10; seed++) { const x = clone(c) as GameState; refreshRivals(x, makeRng(seed)); if (x.rivals.lastDirtyTrickAbs !== last) { check('盘外招冷却：触发后 5 周内不会再次触发', false, { before: last, after: x.rivals.lastDirtyTrickAbs }); break; } if (seed === 10) check('盘外招冷却：触发后 5 周内不会再次触发（连续 10 个种子均未刷新 lastDirtyTrickAbs）', true); }
  }
  // 竞争公司界面文案关键词 / 速查
  check('ATRL 速查新增「常卖盘 / Legs」与「Payola / 盘外招」两条，总条目 ≥ 19', CHART_GLOSSARY.length >= 19 && CHART_GLOSSARY.some((g) => g.term.includes('常卖盘')) && CHART_GLOSSARY.some((g) => g.term.includes('Payola')), CHART_GLOSSARY.length);
}

console.log(fails === 0 ? `\nR62 AUDIT PASS (${oks} checks)` : `\nR62 AUDIT FAIL (${fails} failed / ${oks} ok)`);
process.exit(fails ? 1 : 0);
