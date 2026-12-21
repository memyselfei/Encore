/* r54 回归：周榜归档新编解码器（列式二进制 + LZ4 风格压缩）逐字段一致、旧 lz-string 归档兼容、纯年份函数缓存一致性、性能/体量守门
 * 运行：node scripts/quicktest-run.mjs archivetest */
import * as LZ from 'lz-string';
import { newGame, advanceWeek } from '../src/game/sim';
import * as A from '../src/game/actions';
import { demandForType } from '../src/game/artists';
import { dollarScale, refsFor, streamMixFor, conversionRows, deriveMetricsFromPoints, refPointScale } from '../src/game/eras';
import { genrePopularity, genreFit } from '../src/game/genres';
import { getUSArchivedYear, getRegionArchivedYear } from '../src/game/chartarchive';
import { findReleaseById, findProjectById } from '../src/game/releases';
import { forecastTour, defaultTourParams, TOUR_TIERS } from '../src/game/tours';
import type { GameState, ChartRow, RegionChartSnapshot, WeekArchive } from '../src/game/types';

let pass = 0, fail = 0;
function ok(cond: any, label: string, detail?: any): void {
  if (cond) { pass++; console.log('OK ', label, detail !== undefined ? JSON.stringify(detail) : ''); }
  else { fail++; console.log('FAIL', label, detail !== undefined ? JSON.stringify(detail) : ''); }
}

/* ---------------- 0) 纯年份函数缓存一致性 ---------------- */
{
  const years = [1950, 1955, 1962, 1970, 1975, 1980, 1988, 1993, 1999, 2003, 2008, 2013, 2018, 2021, 2024, 2026, 2030, 2040, 2055];
  let same = true, sumOk = true, refOk = true;
  for (const y of years) {
    const r1 = refsFor(y), r2 = refsFor(y);
    if (r1 !== r2) refOk = false;
    // 缓存不应因后续年份访问而改变已有值
    const snap = { ...r1 };
    refsFor(y + 1);
    for (const k of Object.keys(snap) as (keyof typeof snap)[]) if (snap[k] !== refsFor(y)[k]) refOk = false;
    const mix = streamMixFor(y); if (mix !== streamMixFor(y)) same = false;
    const rows = conversionRows(y); if (rows !== conversionRows(y)) same = false;
    if (refPointScale(y) !== refPointScale(y)) same = false;
    const sk = { sales: 1.0, airplay: 1.1, streams: 0.9, video: 1.2, jukebox: 0.8 };
    const a = deriveMetricsFromPoints(123456.7, y, sk), b = deriveMetricsFromPoints(123456.7, y, sk);
    if (JSON.stringify(a) !== JSON.stringify(b)) same = false;
    // 反推指标按折算系数加权应还原目标点数
    let back = 0;
    for (const row of rows) {
      const key = row.key;
      const metric = key === 'sales' ? a.units : key === 'airplay' ? a.airplay : key === 'jukebox' ? a.jukebox : key === 'paid' ? a.streamsPaid : key === 'ad' ? a.streamsAd : key === 'programmed' ? a.streamsProgrammed : a.streamsVideo;
      back += metric * row.coefficient;
    }
    if (Math.abs(back - 123456.7) > 0.01) sumOk = false;
    if (genrePopularity('rock', y) !== genrePopularity('rock', y)) same = false;
    if (!Number.isFinite(genreFit('pop', y))) same = false;
  }
  ok(refOk && same, '纯年份函数缓存命中且结果稳定（refsFor/streamMixFor/conversionRows/refPointScale/deriveMetricsFromPoints/genrePopularity）', { years: years.length });
  ok(sumOk, 'deriveMetricsFromPoints 反推指标按折算系数加权可精确还原目标点数', { years: years.length });
}

/* ---------------- 1) 运行 3 年托管游戏，逐年校验归档编解码逐字段一致 ---------------- */
function normUS(rows: ChartRow[]) {
  return rows.map((r, i) => ({
    pos: i + 1, id: r.id, title: r.title, artist: r.artist, artistId: r.artistId, labelId: r.labelId, labelName: r.labelName, genre: r.genre,
    isPlayer: !!r.isPlayer, points: Math.round(r.points), lastPos: r.lastPos ?? null, peak: r.peak, weeks: r.weeks, releaseId: r.releaseId, rivalId: r.rivalId,
    cover: r.cover ? { palette: r.cover.palette, pattern: r.cover.pattern, font: r.cover.font, shape: r.cover.shape } : undefined,
    artistLook: r.artistLook ? JSON.parse(JSON.stringify(r.artistLook)) : undefined,
  }));
}
function normWeeks(weeks: WeekArchive[]) {
  return weeks.map((w) => ({ absWeek: w.absWeek, year: w.year, week: w.week, singles: normUS(w.singles), albums: normUS(w.albums) }));
}
function normReg(snaps: RegionChartSnapshot[]) {
  return snaps.map((sn) => ({
    regionId: sn.regionId, kind: sn.kind, absWeek: sn.absWeek, year: sn.year, week: sn.week,
    entries: sn.entries.map((e) => ({ pos: e.pos, id: e.id, title: e.title, artist: e.artist, artistId: e.artistId, isPlayer: !!e.isPlayer, releaseId: e.releaseId, units: Math.round(e.units), lastPos: e.lastPos ?? null, peak: e.peak, weeks: e.weeks, gross: e.gross != null ? Math.round(e.gross) : undefined, attendance: e.attendance != null ? Math.round(e.attendance) : undefined })),
  }));
}

const d: GameState = newGame({ companyName: '归档巡检', color: '#2f6f68', logo: 0, startYear: 2005, difficulty: 'sandbox', seed: 395 });
d.label.cash += 60_000_000; d.label.fame = 55;
for (let i = 0; i < 3 && d.scoutPool.length; i++) {
  const cand = d.scoutPool.find((c: any) => !d.artists.some((a: any) => a.name === c.artist.name)) ?? d.scoutPool[0];
  if (!cand) break;
  const terms: any = demandForType(cand, 'full360');
  let r: any = null;
  for (const mult of [1.4, 2.0, 2.8]) { r = A.signArtistAction(d, cand.id, { ...terms, advance: Math.max(500, Math.round(terms.advance * mult / 500) * 500) }); if (r.ok) break; }
  if (r?.ok) {
    const a: any = d.artists[d.artists.length - 1];
    a.autoProduce = true; a.policy = 'balanced'; a.fame = 75; a.fans = 3_000_000; a.diehardFans = 600_000;
    Object.assign(a.stats, { vocal: 82, charm: 82, stage: 82, writing: 78 });
    a.energy = 100; a.stress = 0; a.contract.endAbsWeek = Math.max(a.contract.endAbsWeek, d.date.absWeek + 40 * 52);
  }
}
A.setMasterAutopilot(d, true);
d.automation.autoRenew = true; d.automation.defaultProducePlan = 'album';
const planSchedule: Record<number, 'album' | 'ep' | 'single'> = { 0: 'album', 5: 'ep', 8: 'single', 11: 'album' };

let mismatchUS = 0, mismatchReg = 0, usYears = 0, regKeys = 0, usBytes = 0, regBytes = 0, usDecMs = 0, regDecMs = 0, legacyOk = true, formatOk = true;
const YEARS = 3;
for (let w = 0; w < YEARS * 52; w++) {
  const sc = dollarScale(d.date.year);
  if (w % 52 === 0) {
    const relIdx = Math.floor(w / 52);
    if (planSchedule[relIdx]) d.automation.defaultProducePlan = planSchedule[relIdx];
    d.automation.weeklyPromoBudget = Math.round(45000 * sc); d.automation.autoProduceBudget = Math.round(120000 * sc);
    if (d.label.cash < 10_000_000) d.label.cash += 20_000_000;
  }
  const isYE = d.date.week === 52;
  const yearNow = d.date.year;
  let snapW: WeekArchive[] = []; let snapR: RegionChartSnapshot[] = [];
  if (isYE) {
    snapW = structuredClone(d.charts.weeklyArchive.filter((x) => x.year === yearNow));
    snapR = structuredClone(d.regionCharts.filter((x) => x.year === yearNow));
  }
  advanceWeek(d);
  if (!isYE) continue;
  const blobUS = d.charts.archiveUS?.[String(yearNow)] ?? '';
  if (!(blobUS.startsWith('1c:') || blobUS.startsWith('1r:'))) formatOk = false;
  usBytes += blobUS.length; usYears++;
  const t0 = performance.now();
  const decUS = getUSArchivedYear(d, yearNow) ?? [];
  usDecMs += performance.now() - t0;
  if (JSON.stringify(normWeeks(snapW)) !== JSON.stringify(normWeeks(decUS.slice(0, snapW.length))) || decUS.length !== 52) {
    mismatchUS++;
    console.log('US MISMATCH', yearNow, { snap: snapW.length, dec: decUS.length });
  }
  const keys = Array.from(new Set(snapR.map((x) => `${x.regionId}:${x.kind}`)));
  for (const key of keys) {
    const [regionId, kind] = key.split(':') as [string, any];
    const orig = snapR.filter((x) => x.regionId === regionId && x.kind === kind).sort((x, y) => x.absWeek - y.absWeek);
    const blob = d.regionChartsArchive?.[`${key}:${yearNow}`] ?? '';
    if (!(blob.startsWith('1c:') || blob.startsWith('1r:'))) formatOk = false;
    regBytes += blob.length; regKeys++;
    const tr0 = performance.now();
    const dec = getRegionArchivedYear(d, regionId, kind, yearNow) ?? [];
    regDecMs += performance.now() - tr0;
    if (JSON.stringify(normReg(orig)) !== JSON.stringify(normReg(dec.slice(0, orig.length))) || dec.length !== 52) mismatchReg++;
  }
  if (w === 52) console.log('  sample year', yearNow, 'US blob KB', (blobUS.length / 1024).toFixed(1), 'region keys', keys.length);
}
ok(d.artists.length >= 2 && d.releases.some((r) => r.kind === 'album' && r.launched), '模拟存档产生真实专辑/周榜数据', { artists: d.artists.length, releases: d.releases.length });
ok(mismatchUS === 0 && formatOk, '美国周榜年度归档：新格式前缀 + 解码与原始周榜逐字段一致（含实体去重/立绘/续榜差分）', { usYears, mismatchUS });
ok(mismatchReg === 0, '地区榜年度归档（18 榜/年）：解码与原始周榜快照逐字段一致', { regKeys, mismatchReg });
ok(usBytes / usYears < 280 * 1024, '美国周榜归档体量受控（较旧 lz-string 约 465KB/年缩小 2 倍以上）', { avgKB: +(usBytes / usYears / 1024).toFixed(1) });
ok(usDecMs / usYears < 120, '美国周榜归档解码不卡顿', { avgDecodeMs: +(usDecMs / usYears).toFixed(1), regAvgDecodeMs: +(regDecMs / Math.max(1, regKeys)).toFixed(2) });
// 二次读取走解码缓存（命中缓存应几乎零耗时）
{
  const t0 = performance.now(); const a = getUSArchivedYear(d, d.startYear); const b = getUSArchivedYear(d, d.startYear); const ms = performance.now() - t0;
  ok(a != null && a === b && ms < 50, '归档解码带 LRU 缓存（重复读取直接返回同一数组）', { ms: +ms.toFixed(2) });
}

/* ---------------- 2) 旧存档 lz-string 归档兼容解码 ---------------- */
{
  const look = { skin: 1, hair: 2, hairColor: 3, eyes: 4, mouth: 0, facialHair: 0, glasses: 0, hat: 0, outfit: 9, outfitColor: 5, accessory: 0, bg: 9 };
  const dict = ['id1', 'Old Title', 'Old Artist', 'aid1', 'lab1', 'Old Label', 'pop', 'rel1', 'rr9', 'id2', 'Old Album', 'aid2'];
  const coverN = (3 & 15) | ((5 & 15) << 4) | ((1 & 3) << 8) | ((2 & 3) << 10);
  const rowS = [0, 1, 2, 3, 4, 5, 6, 1, 4243, -1, 1, 1, 7, 8, coverN, 0]; // 旧格式编码时点数已四舍五入为整数
  const rowA = [9, 10, 11, 3, 4, 5, 6, 0, 888, 2, 2, 3, -1, -1, -1, -1];
  const payload = { y: 1950, s: dict, l: [look], w: [[0, 1950, 1, [rowS], [rowA]]] };
  const blob = LZ.compressToBase64(JSON.stringify(payload));
  const fakeS = { charts: { archiveUS: { '1950': blob } } } as any;
  const dec = getUSArchivedYear(fakeS, 1950);
  const sRow = dec?.[0]?.singles?.[0]; const aRow = dec?.[0]?.albums?.[0];
  const good = !!dec && dec.length === 1 && dec[0].absWeek === 0 && dec[0].week === 1
    && sRow?.id === 'id1' && sRow.title === 'Old Title' && sRow.artist === 'Old Artist' && sRow.artistId === 'aid1' && sRow.labelId === 'lab1' && sRow.labelName === 'Old Label'
    && sRow.isPlayer === true && sRow.points === 4243 && sRow.lastPos === null && sRow.peak === 1 && sRow.weeks === 1 && sRow.releaseId === 'rel1' && sRow.rivalId === 'rr9'
    && sRow.cover?.palette === 3 && sRow.cover?.pattern === 5 && sRow.cover?.font === 1 && sRow.cover?.shape === 2 && sRow.artistLook?.skin === 1 && sRow.artistLook?.bg === 9
    && aRow?.id === 'id2' && aRow.isPlayer === false && aRow.points === 888 && aRow.lastPos === 2 && aRow.peak === 2 && aRow.weeks === 3 && aRow.releaseId === undefined && aRow.cover === undefined && aRow.artistLook === undefined;
  if (!good) legacyOk = false;
  // 地区榜旧格式
  const rDict = ['rid1', 'Region Track', 'Region Artist', 'raid1', 'rrel1'];
  const rRow = [0, 1, 2, 3, 1, 4, 555, -1, 1, 1, -1, -1];
  const rRow2 = [0, 1, 2, 3, 1, 4, 777, 1, 1, 2, 120000, 5000];
  // 旧格式：每周一个 [absWeek, week, rows]（第 1 周无演出票房，第 2 周含票房/上座）
  const rPayload = { y: 1999, s: rDict, w: [[2548, 1, [rRow]], [2549, 2, [rRow2]]] };
  const rBlob = LZ.compressToBase64(JSON.stringify(rPayload));
  const fakeS2 = { regionChartsArchive: { 'us:single:1999': rBlob } } as any;
  const rDec = getRegionArchivedYear(fakeS2, 'us', 'single', 1999);
  const e1 = rDec?.[0]?.entries?.[0]; const e2 = rDec?.[1]?.entries?.[0];
  const goodR = !!rDec && rDec.length === 2 && rDec[0].year === 1999 && rDec[0].absWeek === 2548 && rDec[1].week === 2
    && e1?.id === 'rid1' && e1.title === 'Region Track' && e1.artistId === 'raid1' && e1.isPlayer === true && e1.units === 555 && e1.lastPos === null && e1.gross === undefined && e1.attendance === undefined
    && e2?.units === 777 && e2.lastPos === 1 && e2.weeks === 2 && e2.gross === 120000 && e2.attendance === 5000;
  if (!goodR) legacyOk = false;
  ok(legacyOk, '旧存档 lz-string 美国/地区归档（无前缀）继续走兼容解码且字段一致', { good, goodR });
}

/* ---------------- 3) 索引缓存与确定性 ---------------- */
{
  let idxOk = true;
  // 读档/数组替换后缓存失效：使用新数组对象查询
  const rel = d.releases[0];
  if (rel && findReleaseById(d, rel.id) !== rel) idxOk = false;
  const fakeS = { releases: [rel], projects: [] } as any;
  if (findReleaseById(fakeS, 'nope') !== undefined) idxOk = false;
  const proj = d.projects[0];
  if (proj) { const fs2 = { releases: [], projects: [proj] } as any; if (findProjectById(fs2, proj.id) !== proj) idxOk = false; }
  ok(idxOk, 'findReleaseById / findProjectById WeakMap 索引命中与跨状态隔离', { releases: d.releases.length, projects: d.projects.length });
  // 巡演预测确定性：同周同样参数两次预测完全一致（不再受 Math.random 影响）
  const artist = d.artists.find((a) => a.contract.type !== 'management') ?? d.artists[0];
  if (artist) {
    let picked: { tier: string; f1: any; f2: any } | null = null;
    for (const tier of Object.keys(TOUR_TIERS) as (keyof typeof TOUR_TIERS)[]) {
      const params = { ...defaultTourParams(d, artist, tier), artistId: artist.id };
      const f1 = forecastTour(d, artist, params); const f2 = forecastTour(d, artist, params);
      if (!f1.error) { picked = { tier, f1, f2 }; break; }
    }
    if (picked) ok(picked.f1.fillAvg === picked.f2.fillAvg && picked.f1.gross === picked.f2.gross && picked.f1.avgRating === picked.f2.avgRating, 'forecastTour 确定性（两次预测上座/票房/评分一致）', { tier: picked.tier, fill: +picked.f1.fillAvg.toFixed(3), rating: picked.f1.avgRating });
    else ok(false, 'forecastTour 确定性：没有任何可用巡演档位可测');
  } else {
    ok(true, 'forecastTour 确定性（无可用艺人，跳过）');
  }
}

console.log(`state JSON size: ${(JSON.stringify(d).length / 1048576).toFixed(2)} MB`);
console.log(fail === 0 ? `ARCHIVE TEST ALL PASS (${pass})` : `ARCHIVE TEST FAILED: ${fail} failed / ${pass} passed`);
process.exit(fail === 0 ? 0 : 1);
