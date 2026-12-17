/* 全流程压力测试：多艺人/多作品/多地区/多曲风/12 年长线推进——不变量、NaN 扫描、性能计时、作弊面板数据完整性 */
import { newGame, advanceWeek } from '../src/game/sim';
import { signArtistAction, createProjectAction, releaseSingleAction, releaseAlbumAction, addTrackToProjectAction, expandReleaseRegionsAction, startClubAction } from '../src/game/actions';
import { demandForType } from '../src/game/artists';
import { applyCheat } from '../src/game/cheats';
import type { GameState, Project } from '../src/game/types';

let fails = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { console.log(`${cond ? 'OK ' : 'FAIL'} ${name}${extra !== undefined ? ' :: ' + JSON.stringify(extra) : ''}`); if (!cond) fails++; };

function scanNonFinite(obj: unknown, skipKeys = new Set(['rngState'])): { count: number; samples: string[] } {
  const seen = new WeakSet<object>();
  let count = 0; const samples: string[] = [];
  const walk = (v: unknown, path: string, depth: number) => {
    if (count > 200 || depth > 8) return;
    if (typeof v === 'number') { if (!Number.isFinite(v)) { count++; if (samples.length < 12) samples.push(`${path}=${v}`); } return; }
    if (typeof v === 'string') { if (v === 'NaN' || v === 'undefined') { count++; if (samples.length < 12) samples.push(`${path}="${v}"`); } return; }
    if (!v || typeof v !== 'object') return;
    if (seen.has(v as object)) return; seen.add(v as object);
    if (Array.isArray(v)) { for (let i = 0; i < v.length && i < 400; i++) walk(v[i], `${path}[${i}]`, depth + 1); return; }
    for (const k of Object.keys(v as Record<string, unknown>)) { if (skipKeys.has(k)) continue; walk((v as Record<string, unknown>)[k], path ? `${path}.${k}` : k, depth + 1); }
  };
  walk(obj, '', 0);
  return { count, samples };
}

const d = newGame({ companyName: '压力测试', color: '#334455', logo: 0, startYear: 1975, difficulty: 'sandbox', seed: 20261217 });
d.label.cash += 300_000_000;
advanceWeek(d);
const state: GameState = d;
check('新游戏首周榜单：Hot 100=100 / Billboard 200=200', state.charts.lastSingles.length === 100 && state.charts.lastAlbums.length === 200, { s: state.charts.lastSingles.length, a: state.charts.lastAlbums.length });

// 1) 作弊面板：星探池（天才新人）数值完整（无 undefined/NaN）
applyCheat(state, 'super_scout');
const badStats = (state.scoutPool ?? []).flatMap((c) => Object.entries(c.artist.stats).filter(([, v]) => !Number.isFinite(v as number)).map(([k]) => `${c.artist.name}.${k}`));
check('作弊天才新人：五维数值全部为有限数字（演奏不再 undefined）', badStats.length === 0 && (state.scoutPool?.length ?? 0) >= 4, { pool: state.scoutPool?.length, badStats });
const nonFiniteCheat = scanNonFinite(state.scoutPool);
check('作弊星探池无非有限数值', nonFiniteCheat.count === 0, nonFiniteCheat.samples);

// 2) 签下 3 位艺人
for (let i = 0; i < 3; i++) {
  const cand = state.scoutPool[0];
  if (!cand) break;
  const base = demandForType(cand, 'full360');
  const before = state.artists.length;
  signArtistAction(state, cand.id, { ...base, advance: Math.round(base.advance * 1.4 / 500) * 500 });
  if (state.artists.length === before) { console.log('  skip sign', cand.artist.name); state.scoutPool.shift(); i--; continue; }
}
check('签下 3 组艺人', state.artists.length >= 3, state.artists.map((a) => `${a.name}(${a.genre})`));
const [a0, a1, a2] = state.artists;
const prodFor = (g: string) => state.producers.find((p) => p.genres.includes(g as any)) ?? state.producers[0];

// 3) 制作：专辑（多曲风 + 收歌）、单曲、EP
const albumC = createProjectAction(state, { artistId: a0.id, type: 'album', genre: a0.genre, theme: '爱情', producerId: prodFor(a0.genre).id, studioTier: 1, ghostWriter: false, approach: 'standard', trackCount: 10, explicitPlan: 'clean', autoRelease: false });
check('创建专辑企划', albumC.ok, albumC.error);
const albumP = state.projects.find((p) => p.id === albumC.projectId) as Project;
const singleC = createProjectAction(state, { artistId: a1.id, type: 'single', genre: a1.genre, theme: '青春', producerId: prodFor(a1.genre).id, studioTier: 0, ghostWriter: false, approach: 'standard', trackCount: 1, explicitPlan: 'clean', autoRelease: false });
check('创建单曲企划', singleC.ok, singleC.error);
const singleP = state.projects.find((p) => p.id === singleC.projectId) as Project;
const epC = createProjectAction(state, { artistId: a2.id, type: 'ep', genre: a2.genre, theme: '夏日', producerId: prodFor(a2.genre).id, studioTier: 0, ghostWriter: false, approach: 'standard', trackCount: 4, explicitPlan: 'clean', autoRelease: true });
check('创建 EP 企划（自动发行）', epC.ok, epC.error);
const epP = state.projects.find((p) => p.id === epC.projectId) as Project;

// 录制期间给专辑收歌两首（不同曲风 + 不同制作人）
const altGenres = ['rock', 'country', 'jazz', 'folk', 'blues', 'soul', 'pop', 'funk'].filter((g) => g !== a0.genre);
const addRes1 = addTrackToProjectAction(state, albumP.id, { genre: altGenres[0] as any, producerId: (state.producers.find((p) => p.genres.includes(altGenres[0] as any)) ?? state.producers[1]).id, title: '压力测试加录曲' });
const addRes2 = addTrackToProjectAction(state, albumP.id, { genre: altGenres[1] as any, producerId: (state.producers.find((p) => p.genres.includes(altGenres[1] as any)) ?? state.producers[2]).id });
check('录制期间收歌 2 首成功', addRes1.ok && addRes2.ok, { e1: addRes1.error, e2: addRes2.error });

let weeks = 0;
let msAcc = 0;
const advanceTimed = (label: string) => { const t0 = performance.now(); advanceWeek(state); const dt = performance.now() - t0; msAcc += dt; weeks++; return dt; };
let chartOk = true; let chartSamples: string[] = [];
const checkCharts = (wk: number) => {
  const s = state.charts.lastSingles, al = state.charts.lastAlbums;
  const ok = s.length === 100 && al.length === 200 && s.every((r, i) => r.pos === i + 1 && Number.isFinite(r.points)) && al.every((r, i) => r.pos === i + 1 && Number.isFinite(r.points));
  if (!ok && chartOk) { chartOk = false; chartSamples = [`wk${wk}`, s.length, al.length]; }
};
for (let i = 0; i < 20 && (albumP.status === 'recording' || singleP.status === 'recording' || epP.status === 'recording'); i++) { advanceTimed('record'); checkCharts(i); }
check('三张企划陆续录制完成', albumP.status === 'finished' && singleP.status === 'finished' && epP.status === 'finished', { a: albumP.status, s: singleP.status, e: epP.status });
check('录制完成保留加录曲目（10 计划 + 2 加录）', albumP.tracks.length === 12 && albumP.tracks.some((t) => t.title === '压力测试加录曲'), { n: albumP.tracks.length, genres: [...new Set(albumP.tracks.map((t) => t.genre))] });

// 4) 发行：专辑指定 2 个海外地区 → 追加地区 → 先行/后续单曲
const albumRel = releaseAlbumAction(state, albumP.id, { overseasRegions: ['uk', 'europe'] });
check('专辑筹备发行成功（英/欧）', albumRel.ok, albumRel.error);
const albumR = state.releases.find((r) => r.id === albumRel.releaseId)!;
const singleRel = releaseSingleAction(state, singleP.id, singleP.tracks[0].id, { salesPlan: 'wide', overseasRegions: [] });
check('单曲筹备发行成功（仅美国）', singleRel.ok, singleRel.error);
const singleR = state.releases.find((r) => r.id === singleRel.releaseId)!;
advanceTimed('launch'); checkCharts(0);
check('专辑与单曲启动发行', albumR.launched && singleR.launched);
check('单曲仅美国：海外销量 0', (singleR.metrics.overseasUnits ?? 0) === 0);
check('专辑英/欧：海外地区仅 uk/europe', (albumR.metrics.regions ?? []).map((r) => r.id).sort().join(',') === 'europe,uk', (albumR.metrics.regions ?? []).map((r) => r.id));
const exp = expandReleaseRegionsAction(state, albumR.id, ['japan', 'latam']);
check('专辑追加发行日/拉美成功', exp.ok, exp.error ?? exp.message);
advanceTimed('after-expand'); checkCharts(1);
check('追加后专辑海外地区含 japan/latam', ['japan', 'latam', 'uk', 'europe'].every((id) => (albumR.metrics.regions ?? []).some((r) => r.id === id)), (albumR.metrics.regions ?? []).map((r) => r.id));

// 专辑后续单曲（曲风跟随曲目）
const promoTr = albumP.tracks.find((t) => !t.singleReleaseId) ?? albumP.tracks[1];
const promoRel = releaseSingleAction(state, albumP.id, promoTr.id, { salesPlan: 'wide', overseasRegions: ['uk', 'europe', 'latam'] });
check('专辑后续单曲筹备成功', promoRel.ok, promoRel.error);
const promoR = state.releases.find((r) => r.id === promoRel.releaseId)!;
advanceTimed('promo-launch'); checkCharts(2);
check('后续单曲曲风 = 曲目曲风且已启动', promoR.launched && promoR.genre === (promoTr.genre ?? albumP.genre), { rg: promoR.genre, tg: promoTr.genre });

// 早期加入唱片俱乐部（1975 合法）→ 验证 Billboard 200 不含俱乐部 & 认证含俱乐部
const clubRes = startClubAction(state, albumR.id);
check('1975 年专辑可签约唱片俱乐部', clubRes.ok, clubRes.error);
advanceTimed('club-week'); checkCharts(3);
check('俱乐部周：榜单消费量 = 总销量 − 俱乐部走量', (albumR.metrics.clubUnits ?? 0) > 0 && (albumR.metrics.chartUnits ?? 0) === albumR.metrics.units - (albumR.metrics.clubUnits ?? 0), { club: Math.round(albumR.metrics.clubUnits ?? 0), units: Math.round(albumR.metrics.units), chart: Math.round(albumR.metrics.chartUnits ?? 0) });
check('俱乐部周：认证单位包含俱乐部走量', (albumR.metrics.certifiedUnits ?? 0) >= albumR.metrics.units);

// 5) 长线推进 12 年（约 624 周）检查不变量与性能
const startAbs = state.date.absWeek; const startYear = state.date.year;
const weeksTarget = 52 * 12;
const timings: number[] = [];
let badWeeks = 0; let chartBadWeeks = 0; let firstBad: unknown = null;
for (let i = 0; i < weeksTarget; i++) {
  const dt = advanceTimed('long');
  timings.push(dt);
  if (i % 13 === 0) {
    checkCharts(i);
    if (!chartOk) chartBadWeeks++;
    const cashOk = Number.isFinite(state.label.cash);
    const relOk = state.releases.every((r) => Number.isFinite(r.totalUnits) && r.totalUnits >= 0 && Number.isFinite(r.totalRevenue) && r.totalUnits >= 0);
    if (!cashOk || !relOk) { badWeeks++; if (!firstBad) firstBad = { i, cash: state.label.cash, nRel: state.releases.length }; }
  }
}
const avgFirst = timings.slice(0, 52).reduce((t, x) => t + x, 0) / 52;
const avgLast = timings.slice(-52).reduce((t, x) => t + x, 0) / 52;
console.log(`  TIMING: weeks=${weeksTarget} avgFirstYear=${avgFirst.toFixed(1)}ms avgLastYear=${avgLast.toFixed(1)}ms max=${Math.max(...timings).toFixed(1)}ms total=${(timings.reduce((t, x) => t + x, 0) / 1000).toFixed(1)}s`);
check('12 年（624 周）长线推进不崩溃', weeks >= weeksTarget, { weeks, endYear: state.date.year, startYear });
check('长线推进每周榜单始终 100/200 且点数有限', chartOk && chartBadWeeks === 0, { chartSamples, chartBadWeeks });
check('长线推进现金与作品数据保持有限非负', badWeeks === 0, { badWeeks, firstBad });
check('长线推进平均周耗时可接受（< 250ms/周）', avgLast < 250, { avgFirst: Math.round(avgFirst), avgLast: Math.round(avgLast) });
check('跨 12 年后仍保留全部历史周档案与年榜归档', Object.keys(state.charts.archiveUS ?? {}).length >= 6 && Object.keys(state.charts.years ?? {}).length >= 6 && Object.keys(state.regionChartsArchive ?? {}).length > 0 && Object.keys(state.regionYearArchives ?? {}).length > 0, { years: Object.keys(state.charts.years ?? {}).length, usArchiveKeys: Object.keys(state.charts.archiveUS ?? {}).length, regionArch: Object.keys(state.regionChartsArchive ?? {}).length, regionYearKeys: Object.keys(state.regionYearArchives ?? {}).length });
check('跨 12 年后历史总榜与累计数据存在', Object.keys(state.allTimeSingles ?? {}).length > 100, { allTime: Object.keys(state.allTimeSingles ?? {}).length });
const nf = scanNonFinite(state);
check('12 年后全状态扫描无非有限数值 / NaN 字符串', nf.count === 0, nf);
check('旗下艺人属性在长线推进后保持有限', state.artists.every((a) => Object.values(a.stats).every((v) => Number.isFinite(v)) && Number.isFinite(a.energy) && Number.isFinite(a.happiness) && Number.isFinite(a.fame)), { artists: state.artists.length });
console.log(`  FINAL: year=${state.date.year} artists=${state.artists.length} releases=${state.releases.length} cash=${Math.round(state.label.cash)}`);

console.log(fails === 0 ? '\nALL PASS' : `\n${fails} FAILED`);
process.exit(fails === 0 ? 0 : 1);
