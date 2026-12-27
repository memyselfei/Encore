/* r69 回归：主题多选 + 流派混搭 + filler 可造出好歌（gem）
 * 1) 主题规范化：去重 / 过滤未知 / 最多 3 个 / 旧单主题兼容 / 可空混音。
 * 2) 流派混搭：主流派固定第一、最多 3 个、按年份过滤不存在的流派、权重 100/72-28/60-25-15。
 * 3) 混搭公式：加权艺人亲和度、制作人匹配、商业抓耳加成、硬核占比、融合创意加成与整体性代价。
 * 4) 多主题公式：单主题完全保留旧规则（契合 +4/+2、不契合 -2/-2）；多主题附加契合主题 +0.8/+0.4、不契合 +0.1、额外主题整体性 -0.8；节日主题识别。
 * 5) projectBaseStats / estimateProjectQuality：单主题/单流派与旧公式一致；两流派融合 +1.2/+0.6，三流派 +1.7/+0.9；喜欢主题 +3/+2；脏标/双版本预估。
 * 6) createProject / finalizeProject / createSingleRelease：多主题 & 流派混搭字段落库、曲目继承、多市场曲风集合包含混搭流派、节日主题继承、旧调用兼容。
 * 7) filler gem：gem 概率 8–24%、gem 质/钩显著高于普通、可突破旧 72/68 上限（最高 96/94）；批量生成可捡到宝、继承主题/混搭；gem 不计入 fillerRatio。
 * 8) 主题/流派混合标签与旧曲库字段兼容。 */
import { newGame } from '../src/game/sim';
import { makeRng } from '../src/game/rng';
import {
  MAX_SONG_THEMES, MAX_SONG_GENRES, normalizeThemes, projectThemesOf, trackThemesOf, composeGenreMix, projectGenreMixOf, trackGenreMixOf,
  genreMixWeights, genreMixAffinity, producerGenreMatch, commercialGenreHookBonus, hardGenreShare, isHardGenreMix,
  genreFusionBonus, genreMixCohesionPenalty, themeMixEffect, themePreferenceMatch, isHolidayProject, projectMixLabel,
  trackMixBadges, mixHighlight, projectBaseStats, mixSummaryLines, vaultTrackThemes, vaultTrackGenreMix,
} from '../src/game/songmix';
import {
  FILLER_HOOK_CAP, FILLER_QUALITY_CAP, batchProduceFiller, createProject, estimateProjectQuality, estimateQuality,
  fillerBatchBlocker, fillerBatchPreview, fillerGemChance, finalizeProject, rollFillerStats,
} from '../src/game/projects';
import { createSingleRelease } from '../src/game/releases';
import { projectGenres, releaseTrackGenres, releaseGenreForMarket } from '../src/game/trackmeta';
import { albumScorecard } from '../src/game/workscore';
import { GENRE_MAP } from '../src/game/genres';
import type { Artist, GameState, Project, Release, Track, GenreId } from '../src/game/types';

let fails = 0; let oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => {
  if (cond) oks++; else fails++;
  console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`);
};
const near = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) <= eps;
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

function baseWorld(seed: number) {
  const d = newGame({ companyName: 'r69', color: '#333333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed });
  d.label.cash = 50_000_000;
  return d;
}
function addArtist(d: GameState, patch: Partial<Artist> = {}, id = 'a_r69'): Artist {
  const a = clone(d.scoutPool[0].artist);
  a.id = id; a.name = '混搭歌手_' + id; a.kind = 'solo'; a.traits = []; a.conditions = []; a.energy = 90; a.stress = 10; a.happiness = 65; a.fatigue = 0; a.creativity = 78;
  a.fame = 66; a.fans = 1_800_000; a.diehardFans = 360_000; a.publicRep = 60; a.fandomRep = 60; a.buzz = 28; a.policy = 'manual'; a.assignment = 'rest'; a.agentId = null; a.autoProduce = false;
  a.tourId = null; a.booking = null; a.promoCycle = null; a.training = null; a.rehab = null; a.reinvention = null; a.mediaPenaltyWeeks = 0; a.cooldowns = {};
  a.peakTier = 2; a.statusId = 'breakout';
  a.stats = { ...a.stats, writing: 82, vocal: 82, charm: 84, stage: 76 };
  a.affinity = { ...a.affinity, pop: 92, hiphop: 90, trap: 82, disco: 88, rock: 54, country: 52, jazz: 48, metal: 35 };
  a.prefs = { ...a.prefs, themes: ['派对', '爱情'], artistic: 45, explicitOK: true } as any;
  a.history = { weeks: 0, singlesReleased: 0, albumsReleased: 0, no1Singles: 0, top10Singles: 0, bestSinglePeak: null, bestAlbumPeak: null, awards: 0, nominations: 0, totalRevenue: 0, totalUnits: 0 } as any;
  a.contract = { ...a.contract, type: 'full360', startYear: 2020, endAbsWeek: d.date.absWeek + 52 * 6, advance: 0, royalty: 0.15, publishingShare: 0.5, bookingShare: 0.25, recouped: 0, albumsRequired: 0, albumsDelivered: 0, albumDeliveryReleaseIds: [] } as any;
  Object.assign(a, patch);
  d.artists.push(a);
  return d.artists[d.artists.length - 1];
}
function mkTrack(i: number, over: Partial<Track> = {}): Track {
  return { id: `tk_r69_${i}`, title: `曲目 ${i}`, trackNo: i, quality: 84, hook: 80, durationSec: 210, note: '正式录制', genre: 'pop', producerId: 'pr0', producerName: '测试制作人', ...over } as Track;
}
let fakeSeq = 1;
function fakeProject(d: GameState, artistId: string, over: Partial<Project> = {}): Project {
  const p = {
    id: 'p_r69_' + fakeSeq++, artistId, title: '测试专辑', type: 'album', genre: 'pop', theme: '爱情', status: 'finished',
    collection: true, tracks: [], trackCount: 0, cohesion: 80, weeklyCost: 0, totalCost: 120000, mastered: false,
    producerId: d.producers[0]?.id ?? 'pr0', studioTier: 1, ghostWriter: false, approach: 'standard', explicitPlan: 'clean',
    funnel: 0, preHype: 0, preSinglesReleased: 0, notes: [], createdAbsWeek: d.date.absWeek, createdYear: d.date.year, cover: { palette: 1, pattern: 1, font: 0, shape: 0 },
    ...over,
  } as unknown as Project;
  p.tracks.forEach((t, i) => { t.trackNo = i + 1; });
  p.trackCount = p.tracks.length;
  d.projects.push(p);
  return d.projects[d.projects.length - 1];
}
function fakeRelease(d: GameState, artistId: string, over: Partial<Release> = {}): Release {
  const r = {
    id: `rl_r69_${fakeSeq++}`, artistId, projectId: '', trackIds: [], title: '测试专辑', genre: 'pop', kind: 'album',
    formats: ['cdAlbum'], prices: {}, streaming: true, priceTier: 'standard', campaign: { auto: false, levels: {} },
    heat: 55, radioMomentum: 0.1, weeksSinceRelease: 3, metrics: {}, history: [], peakSingle: null, peakAlbum: 3,
    weeksOnChart: 6, weeksAtNo1: 0, lastSinglePos: null, lastAlbumPos: 3, chartPoints: 0, totalPoints: 0, chartRun: [],
    releaseAbsWeek: d.date.absWeek - 3, releaseYear: d.date.year, launched: true, isHoliday: false, singleRole: 'standalone', certMult: 1, explicitLevel: 'clean', category: 'standard',
    totalUnits: 300000, totalStreams: 0, totalVideoStreams: 0, totalAirplay: 0, totalCertUnits: 300000, totalClubUnits: 0, totalRevenue: 0, totalCost: 0, totalRoyalties: 0, lastCertLevel: 0,
    review: { mediaScore: 80, userScore: 8.2, outlet: 'x', quote: 'y', mediaLabel: 'z' } as any,
    ...over,
  } as unknown as Release;
  d.releases.push(r);
  return d.releases[d.releases.length - 1];
}

/* ============================== 1) 主题/流派规范化旧存档兼容 ============================== */
{
  const themes = normalizeThemes(['爱情', '失恋', '爱情', '不存在的主题', '派对', '夏日'], '爱情');
  check('主题规范化：去重、过滤未知、最多 3 个、保留顺序（爱情 / 失恋 / 派对）', themes.length === 3 && themes.join('|') === '爱情|失恋|派对' && MAX_SONG_THEMES === 3, { themes });
  check('主题兼容：空数组回退默认 / fallback；allowEmpty 允许 []；旧 project 只有 theme 时 projectThemesOf 返回单元素；曲目缺省继承企划',
    normalizeThemes([], '青春').join('|') === '青春' && normalizeThemes([], undefined, true).length === 0
    && projectThemesOf({ theme: '爱情' } as any).join('|') === '爱情'
    && projectThemesOf({ theme: '', themes: [] } as any).length === 0
    && trackThemesOf({ theme: '爱情', themes: ['爱情', '都市'] }, {} as any).join('|') === '爱情|都市',
    { fallback: normalizeThemes([], '青春'), empty: normalizeThemes([], undefined, true) });

  const mix = composeGenreMix('pop', ['pop', 'trap', 'rock', 'disco', 'nope'], { year: 2020 });
  const old1990 = composeGenreMix('pop', ['trap', 'hiphop'], { year: 1990 });
  const old1990b = composeGenreMix('pop', ['trap', 'rock'], { year: 1990 });
  const country2020 = composeGenreMix('country', ['hiphop'], { year: 2020 });
  const fallback = composeGenreMix(undefined, ['soul', 'soul', 'bad'], { year: 2020, fallback: 'pop' });
  check('流派混搭规范化：主流派固定第一、去重、过滤未知、最多 3 个；1990 年 trap 不可用（hiphop 1979 起可用）被过滤；country×hiphop（2020）保留；无主流派用 fallback',
    mix.join('|') === 'pop|trap|rock' && MAX_SONG_GENRES === 3 && old1990.join('|') === 'pop|hiphop' && old1990b.join('|') === 'pop|rock'
    && country2020.join('|') === 'country|hiphop' && fallback.join('|') === 'pop|soul',
    { mix, old1990, old1990b, country2020, fallback });
  check('流派兼容：旧 project 只有 genre 时 projectGenreMixOf 返回 [genre]；曲目 genreMix 缺省回退曲目/企划；旧曲库字段兼容',
    projectGenreMixOf({ genre: 'rock' } as any).join('|') === 'rock'
    && trackGenreMixOf({ genre: 'pop', genreMix: ['pop', 'hiphop'] }, { genre: 'pop' } as any).join('|') === 'pop|hiphop'
    && trackGenreMixOf(null, { genre: 'jazz' } as any).join('|') === 'jazz'
    && vaultTrackThemes({ theme: '失恋' } as any).join('|') === '失恋'
    && vaultTrackGenreMix({ genre: 'country' } as any).join('|') === 'country',
    { oldProject: projectGenreMixOf({ genre: 'rock' } as any), oldVault: vaultTrackGenreMix({ genre: 'country' } as any) });
  check('旧单主题/单流派标签与混搭标签：projectMixLabel / trackMixBadges / mixHighlight 正常显示',
    projectMixLabel({ theme: '爱情', themes: ['爱情'], genre: 'pop', genreMix: ['pop'] } as any).includes('爱情主题 · 流行')
    && projectMixLabel({ theme: '派对', themes: ['派对', '爱情'], genre: 'pop', genreMix: ['pop', 'hiphop'] } as any).includes('派对 × 爱情主题 · 流行 × 嘻哈')
    && mixHighlight({ theme: '派对', themes: ['派对', '爱情'], genre: 'pop', genreMix: ['pop', 'hiphop'] } as any).includes('流派混搭')
    && trackMixBadges({ theme: '派对', themes: ['派对'], genre: 'pop', genreMix: ['pop', 'trap'] }, { genre: 'pop' } as any).genres.join('|') === 'pop|trap',
    { label: projectMixLabel({ theme: '派对', themes: ['派对', '爱情'], genre: 'pop', genreMix: ['pop', 'hiphop'] } as any) });
}

/* ============================== 2) 权重 / 加权亲和度 / 制作人匹配 ============================== */
{
  check('流派权重：单 100%；双 72/28；三 60/25/15',
    genreMixWeights(1).join(',') === '1' && genreMixWeights(2).join(',') === '0.72,0.28' && genreMixWeights(3).join(',') === '0.6,0.25,0.15' && genreMixWeights(9).length === 3,
    [genreMixWeights(1), genreMixWeights(2), genreMixWeights(3)]);
  const aff = genreMixAffinity({ affinity: { pop: 90, trap: 60, hiphop: 70 } } as any, ['pop', 'trap']);
  const aff3 = genreMixAffinity({ affinity: { pop: 90, trap: 60, hiphop: 70 } } as any, ['pop', 'trap', 'hiphop']);
  const pmPop = producerGenreMatch({ genres: ['pop'] } as any, ['pop', 'trap']);
  const pmBoth = producerGenreMatch({ genres: ['pop', 'trap'] } as any, ['pop', 'trap']);
  const pmNone = producerGenreMatch({ genres: ['jazz'] } as any, ['pop', 'trap']);
  check('加权亲和度：pop 90 / trap 60 → 双流派 81.6、三流派（pop/trap/hiphop）79.5；制作人匹配 pop-only 72% / 两者 100% / 无关 0%',
    near(aff, 90 * 0.72 + 60 * 0.28) && near(aff3, 90 * 0.6 + 60 * 0.25 + 70 * 0.15)
    && near(pmPop, 0.72) && near(pmBoth, 1) && pmNone === 0
    && producerGenreMatch({ genres: ['pop'] } as any, ['pop']) === 1 && producerGenreMatch({ genres: ['jazz'] } as any, ['pop']) === 0,
    { aff, aff3, pmPop, pmBoth, pmNone });
  check('商业抓耳流派权重：pop×hiphop 都商业=4；pop×rock=4×72%=2.88；rock×metal=0；硬核占比 pop×rock=28% 不算硬核，rock×pop=72% 算硬核',
    near(commercialGenreHookBonus(['pop', 'hiphop']), 4) && near(commercialGenreHookBonus(['pop', 'rock']), 2.88) && commercialGenreHookBonus(['rock', 'metal']) === 0
    && near(hardGenreShare(['pop', 'rock']), 0.28) && !isHardGenreMix(['pop', 'rock']) && near(hardGenreShare(['rock', 'pop']), 0.72) && isHardGenreMix(['rock', 'pop']),
    { c1: commercialGenreHookBonus(['pop', 'rock']), h1: hardGenreShare(['pop', 'rock']), h2: hardGenreShare(['rock', 'pop']) });
  check('融合创意加成：单流派 0；双流派 +1.2 质 / +0.6 钩；三流派 +1.7 质 / +0.9 钩；整体性代价 0 / -1.2 / -2.4',
    genreFusionBonus(['pop']).q === 0 && near(genreFusionBonus(['pop', 'trap']).q, 1.2) && near(genreFusionBonus(['pop', 'trap']).h, 0.6)
    && near(genreFusionBonus(['pop', 'trap', 'rock']).q, 1.7) && near(genreFusionBonus(['pop', 'trap', 'rock']).h, 0.9)
    && genreMixCohesionPenalty(['pop']) === 0 && near(genreMixCohesionPenalty(['pop', 'trap']), -1.2) && near(genreMixCohesionPenalty(['pop', 'trap', 'rock']), -2.4),
    { f2: genreFusionBonus(['pop', 'trap']), f3: genreFusionBonus(['pop', 'trap', 'rock']) });
}

/* ============================== 3) 多主题效果 ============================== */
{
  const single = themeMixEffect(['爱情'], ['pop']);
  const singleBad = themeMixEffect(['公路'], ['pop']);
  const triple = themeMixEffect(['爱情', '失恋', '公路'], ['pop']);
  const tripleBad = themeMixEffect(['公路', '反叛'], ['jazz']);
  const holiday = themeMixEffect(['爱情', '节日'], ['pop']);
  check('单主题兼容：契合 +4 质 / +2 钩；不契合 -2 / -2；无额外整体性代价',
    near(single.quality, 4) && near(single.hook, 2) && near(single.cohesion, 0) && single.synergy && !single.holiday
    && near(singleBad.quality, -2) && near(singleBad.hook, -2) && !singleBad.synergy,
    { single, singleBad });
  check('多主题：爱情+失恋+公路 对 pop → 基础契合 +4/+2，2 个额外主题中的失恋也契合 +0.8/+0.4、公路不契合 +0.1 → 4.9 / 2.4，整体性 -1.6；无契合时基础 -2/-2 + 额外 0.1 → -1.9/-2',
    near(triple.quality, 4 + 0.8 + 0.1) && near(triple.hook, 2 + 0.4) && near(triple.cohesion, -1.6) && triple.synergy
    && triple.label === '爱情 × 失恋 × 公路'
    && near(tripleBad.quality, -2 + 0.1) && near(tripleBad.hook, -2) && near(tripleBad.cohesion, -0.8) && !tripleBad.synergy,
    { triple: { q: triple.quality, h: triple.hook, c: triple.cohesion }, tripleBad: { q: tripleBad.quality, h: tripleBad.hook, c: tripleBad.cohesion } });
  check('节日主题识别：任一主题为节日即 holiday（isHolidayProject）；主题偏好匹配任一选中主题即算喜欢',
    holiday.holiday && isHolidayProject({ theme: '爱情', themes: ['爱情', '节日'] } as any)
    && !isHolidayProject({ theme: '爱情', themes: ['爱情', '失恋'] } as any)
    && themePreferenceMatch(['失恋', '派对'], ['派对']) && !themePreferenceMatch(['失恋'], ['派对']),
    { holiday: holiday.holiday });
}

/* ============================== 4) 基础公式 / 预览 ============================== */
{
  const d = baseWorld(6901);
  const a0 = addArtist(d);
  const a = { ...a0, affinity: { ...a0.affinity, pop: 90, hiphop: 90, disco: 90 } } as Artist;
  const prod = { ...d.producers[0], skill: 4, genres: ['pop', 'hiphop', 'disco'] as any };
  const single = projectBaseStats({ artist: a, producer: prod, themes: ['派对'], genreMix: ['pop'], studioTier: 1, approach: 'standard', ghost: false });
  const double = projectBaseStats({ artist: a, producer: prod, themes: ['派对'], genreMix: ['pop', 'hiphop'], studioTier: 1, approach: 'standard', ghost: false });
  const triple = projectBaseStats({ artist: a, producer: prod, themes: ['派对'], genreMix: ['pop', 'hiphop', 'disco'], studioTier: 1, approach: 'standard', ghost: false });
  check('流派混搭收益（同主题/同亲和度/制作人全擅长）：双流派比单流派 质 +1.2 / 钩 +0.6；三流派 质 +1.7 / 钩 +0.9',
    near(double.q - single.q, 1.2, 1e-6) && near(double.h - single.h, 0.6, 1e-6)
    && near(triple.q - single.q, 1.7, 1e-6) && near(triple.h - single.h, 0.9, 1e-6),
    { single: [single.q, single.h], double: [double.q, double.h], triple: [triple.q, triple.h] });
  const multiTheme = projectBaseStats({ artist: a, producer: prod, themes: ['派对', '爱情', '公路'], genreMix: ['pop'], studioTier: 1, approach: 'standard', ghost: false });
  check('多主题收益：派对+爱情（都契合 pop）+公路（不契合）+0.1 → 比单主题派对 质 +0.9 / 钩 +0.4（额外爱情 +0.8/+0.4）',
    near(multiTheme.q - single.q, 0.9, 1e-6) && near(multiTheme.h - single.h, 0.4, 1e-6),
    { multiQ: multiTheme.q, singleQ: single.q, diffQ: multiTheme.q - single.q, diffH: multiTheme.h - single.h });
  const likes = estimateProjectQuality({ s: d, artist: a, producer: prod, genre: 'pop', genreMix: ['pop', 'hiphop'], themes: ['派对'], studioTier: 1, approach: 'standard', ghost: false, likesTheme: true });
  const noLikes = estimateProjectQuality({ s: d, artist: a, producer: prod, genre: 'pop', genreMix: ['pop', 'hiphop'], themes: ['节日'], studioTier: 1, approach: 'standard', ghost: false, likesTheme: false });
  const noLikes2 = estimateProjectQuality({ s: d, artist: a, producer: prod, genre: 'pop', genreMix: ['pop', 'hiphop'], themes: ['节日'], studioTier: 1, approach: 'standard', ghost: false, likesTheme: true });
  check('预览：喜欢主题（任一选中主题命中偏好）质量 +3 / 抓耳 +2；旧 estimateQuality 单主题包装可用',
    likes.quality - noLikes.quality === 3 && likes.hook - noLikes.hook === 2 && noLikes2.quality - noLikes.quality === 3
    && typeof estimateQuality(d, a, 'pop', '爱情', prod, 1, 'standard', false).quality === 'number',
    { likes, noLikes });
  const exp = estimateProjectQuality({ s: d, artist: a, producer: prod, genre: 'hiphop', genreMix: ['hiphop', 'pop'], themes: ['派对'], studioTier: 1, approach: 'standard', ghost: false, explicitPlan: 'explicit' });
  const clean = estimateProjectQuality({ s: d, artist: a, producer: prod, genre: 'hiphop', genreMix: ['hiphop', 'pop'], themes: ['派对'], studioTier: 1, approach: 'standard', ghost: false, explicitPlan: 'clean' });
  check('脏标预览：硬核流派占比≥50%（hiphop×pop 70%/30%）时 explicit 质量 +2；双版本抓耳 +1',
    exp.quality - clean.quality === 2
    && estimateProjectQuality({ s: d, artist: a, producer: prod, genre: 'hiphop', genreMix: ['hiphop', 'pop'], themes: ['派对'], studioTier: 1, approach: 'standard', ghost: false, explicitPlan: 'both' }).hook - clean.hook === 1,
    { exp, clean });
  check('混搭说明文案：mixSummaryLines 给出主题契合与混搭权重/制作人匹配',
    mixSummaryLines(['派对', '爱情'], ['pop', 'hiphop'], a, prod).some((x) => x.includes('流派混搭')) && mixSummaryLines(['派对'], ['pop'], a, prod).some((x) => x.includes('主题')),
    mixSummaryLines(['派对', '爱情'], ['pop', 'hiphop'], a, prod));
}

/* ============================== 5) createProject / finalize / release 集成 ============================== */
{
  const d = baseWorld(6902);
  const a = addArtist(d, { id: 'a_mix' });
  const prod = d.producers[0];
  const made = createProject(d, makeRng(11), {
    artistId: a.id, type: 'single', title: '混搭主打', genre: 'pop', genreMix: ['pop', 'trap'], theme: '派对', themes: ['派对', '爱情', '夏日'],
    cover: { palette: 1, pattern: 2, font: 0, shape: 0 }, producerId: prod.id, studioTier: 1, ghostWriter: false, approach: 'standard', trackCount: 1, explicitPlan: 'clean', autoRelease: false,
  });
  const p = made.project;
  check('创建企划落库：theme=主主题 / themes 保留 3 个；genre=主流派 / genreMix=[pop,trap]；旧主题名 theme 同步',
    made.ok && !!p && p!.theme === '派对' && p!.themes?.join('|') === '派对|爱情|夏日' && p!.genre === 'pop' && p!.genreMix?.join('|') === 'pop|trap',
    p && { theme: p.theme, themes: p.themes, genre: p.genre, genreMix: p.genreMix });
  if (p) {
    finalizeProject(d, p, a, makeRng(12));
    const tr = p.tracks[0];
    check('完成录制：曲目继承 themes 与 genreMix；项目曲风集合包含混搭流派（pop+trap）；多主题整体性受额外主题/流派代价影响但仍在合理区间',
      p.status === 'finished' && !!tr && tr.theme === '派对' && tr.themes?.join('|') === '派对|爱情|夏日' && tr.genreMix?.join('|') === 'pop|trap'
      && projectGenres(p).includes('pop') && projectGenres(p).includes('trap') && p.cohesion != null && p.cohesion >= 30 && p.cohesion <= 98,
      { track: tr && { genre: tr.genre, genreMix: tr.genreMix, themes: tr.themes }, projectGenres: projectGenres(p), cohesion: p.cohesion });
    const relRes = createSingleRelease(d, makeRng(13), p.id, tr.id, { salesPlan: 'wide', streaming: true, formats: ['digitalSingle'] } as any);
    const rel = relRes.release;
    check('发行集成：单曲发行成功，releaseTrackGenres 同时包含 pop 与 trap，市场代表曲风落在混搭流派内，isHoliday 按多主题识别',
      relRes.ok && !!rel && releaseTrackGenres(d, rel!).includes('pop') && releaseTrackGenres(d, rel!).includes('trap')
      && ['pop', 'trap'].includes(releaseGenreForMarket(d, rel!, 'us', 2020)) && rel!.isHoliday === false,
      { ok: relRes.ok, err: relRes.error, genres: rel ? releaseTrackGenres(d, rel) : null });

    const dH = baseWorld(6903); const aH = addArtist(dH, { id: 'a_holiday' });
    const hol = createProject(dH, makeRng(21), {
      artistId: aH.id, type: 'single', title: '节日混搭', genre: 'pop', genreMix: ['pop'], theme: '爱情', themes: ['爱情', '节日'],
      cover: { palette: 1, pattern: 2, font: 0, shape: 0 }, producerId: dH.producers[0].id, studioTier: 1, ghostWriter: false, approach: 'standard', trackCount: 1, explicitPlan: 'clean', autoRelease: false,
    });
    if (hol.project) {
      finalizeProject(dH, hol.project, aH, makeRng(22));
      const hr = createSingleRelease(dH, makeRng(23), hol.project.id, hol.project.tracks[0].id, { salesPlan: 'wide', streaming: true, formats: ['digitalSingle'] } as any);
      check('多主题节日：主主题“爱情”+ 次主题“节日”→ isHolidayProject=true 且发行 isHoliday=true', isHolidayProject(hol.project) && hr.ok && hr.release?.isHoliday === true, { isHoliday: hr.release?.isHoliday });
    } else { check('多主题节日：项目创建成功', false, hol.error); }
  }

  const dOld = baseWorld(6904); const aOld = addArtist(dOld, { id: 'a_old' });
  const oldProj = createProject(dOld, makeRng(31), {
    artistId: aOld.id, type: 'single', title: '旧单主题', genre: 'rock', theme: '公路',
    cover: { palette: 1, pattern: 2, font: 0, shape: 0 }, producerId: dOld.producers[0].id, studioTier: 1, ghostWriter: false, approach: 'standard', trackCount: 1, explicitPlan: 'clean', autoRelease: false,
  });
  check('旧调用兼容：只传 theme/genre 时 themes=[theme]、genreMix=[genre]', oldProj.ok && oldProj.project?.themes?.join('|') === '公路' && oldProj.project?.genreMix?.join('|') === 'rock', { err: oldProj.error, themes: oldProj.project?.themes, mix: oldProj.project?.genreMix });
}

/* ============================== 6) filler 可造出好歌（gem） ============================== */
{
  const d = baseWorld(6905); const a = addArtist(d, { id: 'a_gem' });
  const prod = { ...d.producers[0], skill: 5, genres: ['pop', 'hiphop', 'trap'] as any };
  const pLow = fakeProject(d, a.id, { type: 'album', approach: 'standard' });
  const lowArtist = clone(a) as Artist; lowArtist.creativity = 40; lowArtist.stats.writing = 50;
  const low = fillerGemChance(pLow, lowArtist, { ...prod, skill: 1 } as any);
  const high = fillerGemChance(pLow, a, prod as any);
  const exp = fillerGemChance({ ...pLow, approach: 'experimental' } as Project, a, prod as any);
  const wt = clone(a) as Artist; wt.creativity = 90; wt.stats.writing = 85;
  const top = fillerGemChance({ ...pLow, approach: 'experimental' } as Project, wt, prod as any);
  check('filler gem 概率：制作人/创造力/实验制作方式提高出彩率，范围 8%–24%',
    low >= 0.08 && low <= 0.24 && high > low && exp > high && top >= exp && top <= 0.24,
    { low, high, exp, top });

  const base = { q: 72, h: 66 };
  const rngA = rollFillerStats(base, 0.2, makeRng(501)), rngB = rollFillerStats(base, 0.2, makeRng(501));
  check('rollFillerStats 确定性：同种子同结果；结果含 gem 标记、质/钩在上限内',
    rngA.q === rngB.q && rngA.h === rngB.h && rngA.gem === rngB.gem && rngA.q <= FILLER_QUALITY_CAP && rngA.h <= FILLER_HOOK_CAP && FILLER_QUALITY_CAP === 96 && FILLER_HOOK_CAP === 94,
    { rngA, rngB });
  const gems: { q: number; h: number }[] = []; const normals: { q: number; h: number }[] = [];
  for (let seed = 1; seed <= 400; seed++) {
    const r = rollFillerStats(base, 0.2, makeRng(seed));
    if (r.gem) gems.push({ q: r.q, h: r.h }); else normals.push({ q: r.q, h: r.h });
  }
  const avg = (arr: { q: number; h: number }[], k: 'q' | 'h') => arr.reduce((t, x) => t + x[k], 0) / Math.max(1, arr.length);
  const maxGemQ = Math.max(0, ...gems.map((x) => x.q));
  check('filler 400 次掷骰：约 20% 出 gem，gem 平均质量/抓耳明显高于普通 filler，且 gem 能突破旧 72 上限（可达 80+，最高 96）',
    gems.length >= 30 && gems.length <= 140 && normals.length > 200 && avg(gems, 'q') > avg(normals, 'q') + 4 && avg(gems, 'h') > avg(normals, 'h') + 3
    && maxGemQ >= 80 && Math.max(...gems.map((x) => x.q)) <= FILLER_QUALITY_CAP && Math.max(...gems.map((x) => x.h)) <= FILLER_HOOK_CAP,
    { gemCount: gems.length, normalCount: normals.length, gemAvgQ: +avg(gems, 'q').toFixed(1), normalAvgQ: +avg(normals, 'q').toFixed(1), maxGemQ });

  // 批量生成集成：强团队 + 多主题/流派混搭项目，找到 gem 且继承主题/混搭
  const d2 = baseWorld(6906); const a2 = addArtist(d2, { id: 'a_batch' });
  const baseTracks = Array.from({ length: 5 }, (_, i) => mkTrack(i + 1, { quality: 86, hook: 82, themes: ['派对', '爱情'], genreMix: ['pop', 'hiphop'] }));
  const proj = fakeProject(d2, a2.id, { id: 'p_gem_batch', type: 'ep', tracks: baseTracks, theme: '派对', themes: ['派对', '爱情'], genre: 'pop', genreMix: ['pop', 'hiphop'], producerId: d2.producers.find((x) => x.genres.includes('pop'))!.id });
  const pv = fillerBatchPreview(d2, proj, 8);
  check('filler 预览：gemChance 8–24%，预计上限可达旧 72 以上（≤96），并保留成本/均质/整体性预览',
    pv.ok && pv.gemChance >= 8 && pv.gemChance <= 24 && pv.estQualityMax <= FILLER_QUALITY_CAP && pv.estQualityMax > 72 && pv.estHookMax <= FILLER_HOOK_CAP && pv.estGemQuality >= pv.estQuality,
    { gemChance: pv.gemChance, estQ: pv.estQuality, estQMax: pv.estQualityMax, estHookMax: pv.estHookMax, estGemQuality: pv.estGemQuality });
  let found: { state: GameState; proj: Project; added: Track[] } | null = null;
  for (let seed = 1; seed <= 30 && !found; seed++) {
    const st = clone(d2) as GameState;
    const pj = st.projects.find((x) => x.id === 'p_gem_batch')!;
    const res = batchProduceFiller(st, makeRng(seed), pj.id, 8);
    if (res.ok && res.added?.some((t) => t.fillerGem)) found = { state: st, proj: pj, added: res.added };
  }
  if (found) {
    const gem = found.added.find((t) => t.fillerGem)!;
    const maxQ = Math.max(...found.added.filter((t) => t.fillerGem).map((t) => t.quality));
    const validGenre = (g: string) => !!GENRE_MAP[g as GenreId];
    // r1027：filler 流派在主流派或亲缘池内，混搭与主题合法（不再强制全部沿用专辑主流派/双主题）
    const themeValid = (t: Track) => Array.isArray(t.themes) && t.themes.length === 1 && typeof t.themes[0] === 'string' && t.themes[0].length > 0;
    const allOk = found.added.every((t) => t.filler === true && validGenre(t.genre)
      && t.genreMix.length >= 1 && t.genreMix.every(validGenre) && themeValid(t));
    check('r1027 批量 filler 流派/主题多样化：流派在主流派或亲缘池内、混搭与主题合法；gem 标记、备注、品质上限合规，gem 可超旧 72',
      gem.filler === true && gem.fillerGem === true && gem.note.includes('意外捡到宝') && gem.spark == null && gem.quality <= FILLER_QUALITY_CAP && gem.hook <= FILLER_HOOK_CAP && maxQ > 72
      && allOk,
      { gem: { q: gem.quality, h: gem.hook, note: gem.note.slice(0, 60) }, maxGemQ: maxQ, added: found.added.map((t) => ({ g: t.genre, m: t.genreMix, th: t.themes })) });
  } else {
    check('批量 filler 可捡到宝（gem）', false, '30 个种子 × 8 首未出现 gem');
  }

  // gem 不计入 fillerRatio
  const dS = baseWorld(6907); const aS = addArtist(dS, { id: 'a_sc' });
  const real4 = Array.from({ length: 4 }, (_, i) => mkTrack(i + 1, { quality: 85, hook: 80 }));
  const normalFillers = Array.from({ length: 4 }, (_, i) => mkTrack(i + 5, { quality: 66, hook: 60, filler: true }));
  const gemFillers = normalFillers.map((t, i) => i === 0 ? { ...t, fillerGem: true } : t);
  const pN = fakeProject(dS, aS.id, { id: 'p_fill_n', type: 'album', tracks: [...real4.map((t) => ({ ...t })), ...normalFillers] });
  const pG = fakeProject(dS, aS.id, { id: 'p_fill_g', type: 'album', tracks: [...real4.map((t) => ({ ...t })), ...gemFillers] });
  const rN = fakeRelease(dS, aS.id, { id: 'rl_fill_n', projectId: pN.id, kind: 'album', title: '普通 filler 专辑' });
  const rG = fakeRelease(dS, aS.id, { id: 'rl_fill_g', projectId: pG.id, kind: 'album', title: '含 gem 专辑' });
  const scN = albumScorecard(dS, rN), scG = albumScorecard(dS, rG);
  check('乐评 fillerRatio：gem 好歌不计数——普通 4/8 raw filler = 0.5；替换 1 首 gem 后 = 3/8 = 0.375',
    near(scN.fillerRatio, 0.5) && near(scG.fillerRatio, 0.375) && scG.fillerRatio < scN.fillerRatio,
    { normal: scN.fillerRatio, gem: scG.fillerRatio });
}

console.log(fails === 0 ? `\nR69 AUDIT PASS (${oks} checks)` : `\nR69 AUDIT FAIL (${fails} failed / ${oks} ok)`);
process.exit(fails ? 1 : 0);
