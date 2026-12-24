/* r83 回归：Billboard 式跨年榜期（上年 45–52 周 + 本年 1–44 周）、Top 100 单曲 / Top 200 专辑年榜、永久归档、
 * 跨年热单显示多年年榜、101/201 名不显示、全部历史年榜 + 旧存档 Top 40 重建；以及离队艺人（母带归公司）可发精选集 */
import { newGame, advanceWeek, processYearEnd } from '../src/game/sim';
import { stateRng } from '../src/game/rng';
import { workHonors } from '../src/game/era';
import { freezeYearEndSnapshot, ensureYearEndSystem } from '../src/game/charts';
import {
  YEAR_END_SINGLES_LIMIT, YEAR_END_ALBUMS_LIMIT, yearEndView, yearEndAvailableYears, chartYearLiveMeta, standardChartYearPeriod,
} from '../src/game/yearend';
import { greatestHitsEligibleArtists, canCreateGreatestHits, createCompilationRelease } from '../src/game/releases';
import { generateStaffCandidates } from '../src/game/staff';
import { artistRerecordableAlbums } from '../src/game/events';
import type { AccumEntry, Artist, GameState, Project, Release } from '../src/game/types';

let fails = 0, oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { if (cond) oks++; else fails++; console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`); };

function setup(year = 1989, seed = 8383) {
  return newGame({ companyName: 'r83年榜', color: '#2f6f68', logo: 0, startYear: year, difficulty: 'sandbox', seed });
}
function acc(id: string, title: string, points: number, over: Partial<AccumEntry> = {}): AccumEntry {
  return { id, title, artist: '测试艺人', labelId: 'rival', labelName: '测试厂牌', genre: 'pop', isPlayer: false, points, weeks: 10, peak: 1, ...over };
}
function makeSingleRel(d: GameState, id = 'rel_cross', title = '跨年热单', year = 1989): Release {
  const rel = {
    id, kind: 'single', artistId: 'a_cross', projectId: 'p_cross', trackIds: ['t1'], title, genre: 'pop', formats: ['digital'], launched: true,
    releaseAbsWeek: 0, releaseYear: year, status: 'catalog', metrics: {}, history: [], totalUnits: 0, totalStreams: 0, totalRevenue: 0, totalCost: 0,
    totalRoyalties: 0, weeksOnChart: 0, campaign: { levels: {} }, peakSingle: 3,
  } as unknown as Release;
  d.releases.push(rel);
  return rel;
}
function mapsWithRank(relId: string, title: string, rank: number, total = Math.max(rank + 15, 70)): Record<string, AccumEntry> {
  const m: Record<string, AccumEntry> = {};
  const above = Math.max(0, rank - 1);
  m[relId] = acc(relId, title, 1500, { isPlayer: true, labelId: 'PLAYER', releaseId: relId, weeks: 25, peak: 3, artist: '跨年歌手', labelName: 'r83年榜' });
  for (let i = 0; i < above; i++) m[`above_${i}`] = acc(`above_${i}`, `Above ${i}`, 3000 - i);
  for (let i = 0; i < Math.max(0, total - above - 1); i++) m[`below_${i}`] = acc(`below_${i}`, `Below ${i}`, 1400 - i);
  return m;
}
function archiveYearSynthetic(d: GameState, year: number, singles: Record<string, AccumEntry>, albums: Record<string, AccumEntry> = {}, weeks = 52) {
  d.charts.yearEndV2 = true;
  d.charts.yearEndSnapshots = {};
  d.date.year = year; d.date.week = 1; d.date.absWeek = (year - d.startYear) * 52;
  d.accumulators.year = year; d.accumulators.singles = singles; d.accumulators.albums = albums;
  const endAbs = (year - d.startYear) * 52 + 43;
  const startAbs = Math.max(0, endAbs - 51);
  freezeYearEndSnapshot(d, year, { startAbsWeek: startAbs, endAbsWeek: endAbs, weeks });
  processYearEnd(d, year, stateRng(d));
}

/* 1) 榜期口径与常量 */
{
  check('Billboard 年榜位置：年度 Hot 100 Songs 取 Top 100、Billboard 200 Albums 取 Top 200（第 101 / 201 名不进年榜）',
    YEAR_END_SINGLES_LIMIT === 100 && YEAR_END_ALBUMS_LIMIT === 200);
  const d = setup(1989, 8301);
  const p1989 = standardChartYearPeriod(d, 1989);
  const p1990 = standardChartYearPeriod(d, 1990);
  const meta0 = chartYearLiveMeta(d);
  check('榜期：开局首年 1989 只有 1–44 周（44 周）；之后每年榜期为上年 45 周 → 本年 44 周共 52 周（如 1989W45–1990W44）',
    p1989.startYear === 1989 && p1989.startWeek === 1 && p1989.endYear === 1989 && p1989.endWeek === 44 && p1989.weeks === 44
    && p1990.startYear === 1989 && p1990.startWeek === 45 && p1990.endYear === 1990 && p1990.endWeek === 44 && p1990.weeks === 52
    && meta0.year === 1989 && meta0.weeksDone === 0 && meta0.totalWeeks === 44,
    { p1989, p1990, meta0 });
  const v0 = yearEndView(d, 1989, 'single');
  check('新开局实时年榜为空且状态为 live；可选年份仅当前实时榜期', v0.status === 'live' && v0.entries.length === 0 && yearEndAvailableYears(d).join(',') === '1989', { status: v0.status, years: yearEndAvailableYears(d) });
}

/* 2) 跨年热单：1989 发行、在榜到 1991 → 三年年榜都显示（第 61 名，旧版 Top 40 会丢失） */
{
  const d = setup(1989, 8310);
  const rel = makeSingleRel(d, 'rel_cross', '跨年热单', 1989);
  for (const y of [1989, 1990, 1991]) archiveYearSynthetic(d, y, mapsWithRank(rel.id, rel.title, 61));
  const h = workHonors(d, rel);
  const yrs = h.yearRanks.map((x) => `${x.year}:#${x.pos}/${x.total}:${x.status}`).join(' ');
  check('跨年热单（1989 发行、在榜到 1991）每年榜期独立累计：1989 / 1990 / 1991 三年年榜都显示第 61 名，永久保留（旧版 Top 40 会被截掉）',
    h.yearRanks.length === 3 && h.yearRanks.map((x) => x.year).join(',') === '1989,1990,1991'
    && h.yearRanks.every((x) => x.pos === 61 && x.status === 'archived' && x.kind === 'single')
    && Object.values(d.charts.years).every((a) => a.singles.length === 76 && !!a.period),
    { yrs, archiveLens: Object.values(d.charts.years).map((a) => [a.year, a.singles.length]), honors: h.yearRanks });
}

/* 3) 第 101 名不进年榜（单曲）；且实时榜第 101 名也不显示 */
{
  const d = setup(1989, 8311);
  const rel = makeSingleRel(d, 'rel_101', '差一名进年榜', 1989);
  archiveYearSynthetic(d, 1989, mapsWithRank(rel.id, rel.title, 61));
  // 1990 年有 100 首更高分的单曲 → 本作第 101 名
  const m1990 = mapsWithRank(rel.id, rel.title, 101, 130);
  archiveYearSynthetic(d, 1990, m1990);
  archiveYearSynthetic(d, 1991, mapsWithRank(rel.id, rel.title, 70));
  const h = workHonors(d, rel);
  const years = h.yearRanks.map((x) => x.year);
  check('第 101 名不进 Hot 100 年榜：1989（#61）与 1991（#70）显示，1990 第 101 名不显示；1990 归档正好 100 首且不含本作',
    h.yearRanks.length === 2 && years.join(',') === '1989,1991'
    && d.charts.years['1990'].singles.length === 100 && !d.charts.years['1990'].singles.some((x) => x.releaseId === rel.id)
    && d.charts.years['1989'].singles.some((x) => x.releaseId === rel.id),
    { years, len1990: d.charts.years['1990'].singles.length, honors: h.yearRanks });

  const dLive = setup(1989, 8312);
  const relL = makeSingleRel(dLive, 'rel_live', '实时第100/101名', 1989);
  dLive.accumulators.year = 1989;
  dLive.accumulators.singles = mapsWithRank(relL.id, relL.title, 100, 110);
  const v100 = yearEndView(dLive, 1989, 'single');
  const h100 = workHonors(dLive, relL);
  dLive.accumulators.singles = mapsWithRank(relL.id, relL.title, 101, 110);
  const v101 = yearEndView(dLive, 1989, 'single');
  const h101 = workHonors(dLive, relL);
  check('实时年榜：第 100 名显示（进行中），第 101 名不显示（实时视图与作品页年榜都忽略 101+）',
    v100.entries.length === 100 && v100.entries[99]?.releaseId === relL.id && h100.yearRanks.length === 1 && h100.yearRanks[0].pos === 100 && h100.yearRanks[0].status === 'live'
    && v101.entries.length === 100 && !v101.entries.some((x) => x.releaseId === relL.id) && h101.yearRanks.length === 0,
    { h100: h100.yearRanks, h101: h101.yearRanks, live100Len: v100.entries.length, live101Len: v101.entries.length });
}

/* 4) 专辑榜 Top 200：第 150 名显示，第 201 名不显示 */
{
  const d = setup(1989, 8313);
  const rel = {
    id: 'rel_alb', kind: 'album', artistId: 'a_alb', projectId: 'p_alb', trackIds: [], title: '跨年专辑', genre: 'pop', formats: ['cd'], launched: true,
    releaseAbsWeek: 0, releaseYear: 1989, status: 'catalog', metrics: {}, history: [], totalUnits: 0, totalStreams: 0, totalRevenue: 0, totalCost: 0,
    totalRoyalties: 0, weeksOnChart: 0, campaign: { levels: {} }, peakAlbum: 8,
  } as unknown as Release;
  d.releases.push(rel);
  const makeAlbums = (rank: number) => mapsWithRank(rel.id, rel.title, rank, Math.max(rank + 10, 210));
  archiveYearSynthetic(d, 1989, {}, makeAlbums(150));
  archiveYearSynthetic(d, 1990, {}, makeAlbums(201));
  const h = workHonors(d, rel);
  const v150 = d.charts.years['1989'].albums.some((x) => x.releaseId === rel.id);
  check('Billboard 200 年榜取 Top 200：1989 专辑第 150 名显示；1990 第 201 名不显示；1990 归档正好 200 张且不含本作',
    h.yearRanks.length === 1 && h.yearRanks[0].year === 1989 && h.yearRanks[0].pos === 150 && h.yearRanks[0].kind === 'album'
    && v150 && d.charts.years['1990'].albums.length === 200 && !d.charts.years['1990'].albums.some((x) => x.releaseId === rel.id),
    { honors: h.yearRanks, len1989: d.charts.years['1989'].albums.length, len1990: d.charts.years['1990'].albums.length });
}

/* 5) 真实周推进：第 44 周末封存快照 → 第 45 周切换榜期 → 年末归档且保留 45–52 周给下一年 → 52 周完整榜期 */
{
  const d = setup(1989, 8320);
  for (let i = 0; i < 44; i++) advanceWeek(d);
  const snap1989 = d.charts.yearEndSnapshots?.['1989'];
  const pending = yearEndView(d, 1989, 'single');
  check('第 44 周结算后封存快照：1989 版期（W1–W44，44 周）进入已截榜 pending；快照含 Top 100 单曲与 Top 200 专辑候选，尚未归档但已可预展示',
    !!snap1989 && snap1989.period.startWeek === 1 && snap1989.period.endWeek === 44 && snap1989.period.weeks === 44 && d.accumulators.year === 1989 && !d.charts.years['1989']
    && pending.status === 'pending' && pending.entries.length === 100 && Object.keys(snap1989.singles).length >= 100 && Object.keys(snap1989.albums).length >= 200 && pending.period?.weeks === 44,
    { period: snap1989?.period, pending: { status: pending.status, len: pending.entries.length }, accYear: d.accumulators.year, snapS: Object.keys(snap1989?.singles ?? {}).length, snapA: Object.keys(snap1989?.albums ?? {}).length });
  advanceWeek(d); // 第 45 周
  const vPending = yearEndView(d, 1989, 'single');
  const vLive1990 = yearEndView(d, 1990, 'single');
  const yrsAvail = yearEndAvailableYears(d);
  check('第 45 周开始新榜期：accumulators.year 切到 1990（chartYearWeeks=1、起始周=第 45 周）；1989 仍可查看已截榜 pending，1990 实时累计已开始',
    d.accumulators.year === 1990 && d.accumulators.chartYearWeeks === 1 && d.accumulators.chartYearStartAbsWeek === 44
    && vPending.status === 'pending' && vPending.entries.length === 100 && vLive1990.status === 'live' && vLive1990.entries.length > 0
    && yrsAvail.includes(1989) && yrsAvail.includes(1990),
    { accYear: d.accumulators.year, weeks: d.accumulators.chartYearWeeks, start: d.accumulators.chartYearStartAbsWeek, avail: yrsAvail, liveLen: vLive1990.entries.length });
  for (let i = 0; i < 7; i++) advanceWeek(d); // 第 46–52 周
  const arch1989 = d.charts.years['1989'];
  check('1989 年末归档：永久保存 Top 100 单曲 / Top 200 专辑、榜期 W1–W44（44 周）与年度大奖；快照清理；1989 第 45–52 周（8 周）保留在 1990 榜期累计中，不被年末清空',
    !!arch1989 && arch1989.singles.length === 100 && arch1989.albums.length === 200 && arch1989.period?.startWeek === 1 && arch1989.period?.endWeek === 44 && arch1989.period?.weeks === 44
    && !d.charts.yearEndSnapshots?.['1989'] && d.accumulators.year === 1990 && d.accumulators.chartYearWeeks === 8 && Object.keys(d.accumulators.singles).length > 0
    && d.date.year === 1990 && d.date.week === 1 && !!d.charts.archiveUS?.['1989'],
    { arch: arch1989 ? { s: arch1989.singles.length, a: arch1989.albums.length, p: arch1989.period } : null, accYear: d.accumulators.year, weeks: d.accumulators.chartYearWeeks, keys: Object.keys(d.charts.yearEndSnapshots ?? {}), archiveUS: Object.keys(d.charts.archiveUS ?? {}) });

  // 旧存档迁移：把 1989 年榜退回旧版 Top 40（无 period），关闭 v2 → 载入时从已归档周榜按榜期重建 Top 100/200
  const dLegacy = JSON.parse(JSON.stringify(d)) as GameState;
  const old = dLegacy.charts.years['1989'];
  dLegacy.charts.years['1989'] = { ...old, singles: old.singles.slice(0, 40), albums: old.albums.slice(0, 40), period: undefined, rebuilt: undefined };
  dLegacy.charts.yearEndV2 = false;
  dLegacy.charts.yearEndSnapshots = {};
  ensureYearEndSystem(dLegacy);
  const rebuilt = dLegacy.charts.years['1989'];
  check('旧存档迁移：旧版 Top 40 年榜（无榜期）自动用已归档周榜按 1989 榜期重建为 Top 100 / Top 200，并写入 period + rebuilt 标记；再次迁移幂等',
    dLegacy.charts.yearEndV2 === true && rebuilt.singles.length === 100 && rebuilt.albums.length === 200 && rebuilt.rebuilt === true && !!rebuilt.period
    && rebuilt.period.startYear === 1989 && rebuilt.period.startWeek === 1 && rebuilt.period.endWeek === 44 && rebuilt.period.weeks === 44
    && !rebuilt.legacy,
    { s: rebuilt.singles.length, a: rebuilt.albums.length, p: rebuilt.period, rebuilt: rebuilt.rebuilt, legacy: rebuilt.legacy });
  const before = JSON.stringify(dLegacy.charts.years['1989']);
  ensureYearEndSystem(dLegacy);
  check('旧存档迁移幂等：已重建归档不会被再次改写', JSON.stringify(dLegacy.charts.years['1989']) === before);

  // 继续推进 44 周 → 1990 榜期满 52 周（1989W45–1990W44）
  for (let i = 0; i < 44; i++) advanceWeek(d);
  const snap1990 = d.charts.yearEndSnapshots?.['1990'];
  const pend1990 = yearEndView(d, 1990, 'single');
  check('1990 榜期满 52 周（1989 年第 45 周 – 1990 年第 44 周）：封存快照 → 已截榜 1990，包含跨年 52 周；1989 年榜归档保持不变',
    !!snap1990 && snap1990.period.startYear === 1989 && snap1990.period.startWeek === 45 && snap1990.period.endYear === 1990 && snap1990.period.endWeek === 44 && snap1990.period.weeks === 52
    && pend1990.status === 'pending' && pend1990.entries.length === 100 && d.charts.years['1989']?.singles.length === 100
    && d.accumulators.year === 1990 && d.date.year === 1990 && d.date.week === 45,
    { p1990: snap1990?.period, pend: { status: pend1990.status, len: pend1990.entries.length }, date: d.date, arch1989: d.charts.years['1989']?.singles.length });
}

/* 6) 离队艺人（母带仍归公司）可发精选集 */
{
  const d = setup(1990, 8330);
  const base = d.scoutPool[0]?.artist ?? ({ id: 'x', name: 'x' } as Artist);
  const al = JSON.parse(JSON.stringify(base)) as Artist;
  al.id = 'a_left_masters'; al.name = '离队仍归母带歌手'; al.leftAbsWeek = 52 * 5; al.mastersWithCompany = true;
  al.contract = { ...al.contract, type: 'full360' };
  d.alumni.push(al);
  const tracks = Array.from({ length: 9 }, (_, i) => ({ id: `tk_gh_${i}`, title: `离队金曲 ${i + 1}`, quality: 70, hook: 68, durationSec: 210, genre: 'pop' }));
  const proj = { id: 'p_left_gh', artistId: al.id, title: '离队精选素材专辑', type: 'album', genre: 'pop', status: 'finished', tracks } as unknown as Project;
  d.projects.push(proj);
  d.releases.push({ id: 'rel_left_gh', projectId: proj.id, artistId: al.id, kind: 'album', launched: true, editionType: undefined, title: proj.title } as unknown as Release);
  const list = greatestHitsEligibleArtists(d);
  const chk = canCreateGreatestHits(d, al.id);
  let compOk = false, compErr = '';
  if (chk.ok && chk.tracks && chk.tracks.length >= 8) {
    const picks = chk.tracks.slice(0, 8).map((t) => ({ projectId: t.projectId, trackId: t.trackId }));
    const comp = createCompilationRelease(d, { next: () => 0.5, int: () => 1, range: () => 0 } as never, { kind: 'greatest', artistId: al.id, picks });
    compOk = comp.ok && !!comp.release?.compilation && comp.release.compilation.trackTitles.length === 8; compErr = comp.error ?? '';
  }
  check('离队但母带仍归公司的艺人：出现在精选集可选名单、canCreateGreatestHits 通过、并实际成功创建 8 首曲目精选集（旧版 UI 下拉只列现役艺人导致无法选择）',
    list.some((a) => a.id === al.id) && chk.ok && (chk.tracks?.length ?? 0) >= 9 && compOk,
    { eligible: list.map((a) => `${a.name}${a.leftAbsWeek != null ? '(离队)' : ''}`), chkReason: chk.reason, tracks: chk.tracks?.length, cost: chk.cost, compOk, compErr });
  // 离队但母带不归公司：不可发精选，也不进入可选列表
  const al2 = JSON.parse(JSON.stringify(al)) as Artist;
  al2.id = 'a_left_nomasters'; al2.name = '离队带走母带歌手'; al2.mastersWithCompany = false; al2.leftAbsWeek = 52 * 5;
  d.alumni.push(al2);
  const list2 = greatestHitsEligibleArtists(d);
  const chk2 = canCreateGreatestHits(d, al2.id);
  check('离队且母带归艺人的歌手：不出现在精选集可选名单中，canCreateGreatestHits 明确拒绝',
    !list2.some((a) => a.id === al2.id) && !chk2.ok && !!chk2.reason?.includes('母带归艺人'),
    { reason: chk2.reason, eligibleIds: list2.map((a) => a.id) });
}

/* 7) 厂牌主理人招聘保底（旧版：未开子厂牌时 4 人池抽中至少 1 位主理人的概率仅约 22%，常招不到） */
{
  const d = setup(1990, 8340);
  let misses = 0; const sample: string[][] = [];
  for (let i = 0; i < 30; i++) {
    const list = generateStaffCandidates(d, stateRng(d), 4);
    const heads = list.filter((c) => c.role === 'head');
    if (heads.length < 1) misses++;
    if (i < 3) sample.push(list.map((c) => c.role));
  }
  check('厂牌数不足 5 个时，每次刷新 4 位人才市场候选人都保底至少 1 位「厂牌主理人」（连续 30 次 0 次缺失）', misses === 0, { misses, sample });
  // 已满 5 个厂牌后不再强制保底（仍按原权重随机出现）
  const dFull = setup(1990, 8341);
  for (let i = 1; i < 5; i++) dFull.imprints.push({ ...dFull.imprints[0], id: `imp_x${i}`, name: `子厂牌${i}`, isMain: false });
  let headCount = 0;
  for (let i = 0; i < 20; i++) headCount += generateStaffCandidates(dFull, stateRng(dFull), 4).filter((c) => c.role === 'head').length;
  check('已有 5 个厂牌（满额）时不再保底主理人，平均仍随机出现（20 次 80 位候选人中 0–20 位主理人，不强制占位）', dFull.imprints.length === 5 && headCount <= 20, { headCount });
  // 指定岗位（重点寻找）优先规则保留：forcedRoles 首位仍被尊重
  const forced = generateStaffCandidates(d, stateRng(d), 4, ['head', 'manager', 'finance', 'promo']);
  check('重点寻找岗位仍按 forcedRoles 顺序生成（首位 head 必出）', forced[0]?.role === 'head' && forced[1]?.role === 'manager' && forced[2]?.role === 'finance' && forced[3]?.role === 'promo', forced.map((c) => c.role));
}

/* 8) 重录旧作资格：艺人必须对旧专辑有本人完整词曲署名（枪手代写 / 外援或公司其他艺人供稿的旧作不能“本人重录夺权”） */
{
  const d = setup(1990, 8350);
  const base = d.scoutPool[0]?.artist ?? ({ id: 'x', name: 'x' } as Artist);
  const al = JSON.parse(JSON.stringify(base)) as Artist;
  al.id = 'a_rerecord'; al.name = '重录测试歌手'; al.fame = 70; al.stats.writing = 80; al.mastersWithCompany = true; al.leftAbsWeek = 52 * 4;
  d.alumni.push(al);
  const mkAlbum = (pid: string, rid: string, title: string, credit: unknown, ghost = false) => {
    const p = { id: pid, artistId: al.id, title, type: 'album', genre: 'pop', ghostWriter: ghost, credit } as unknown as Project;
    const r = { id: rid, projectId: pid, artistId: al.id, kind: 'album', launched: true, title, releaseAbsWeek: 10, releaseYear: 1990, editionType: undefined, compilation: undefined, category: undefined } as unknown as Release;
    d.projects.push(p); d.releases.push(r);
  };
  mkAlbum('p_ext', 'r_ext', '外援代写专辑', { producerId: 'x', producerName: 'x', producerSource: 'external', producerPoints: 0, writerKind: 'external_writer', writerSource: 'pool_share', writerName: '外援词人', writerShare: 0.5, buyoutFee: 0 });
  mkAlbum('p_buy', 'r_buy', '买断外援专辑', { producerId: 'x', producerName: 'x', producerSource: 'external', producerPoints: 0, writerSource: 'buyout', writerName: '外援词人', writerShare: 0, buyoutFee: 1000 });
  mkAlbum('p_ghost', 'r_ghost', '枪手专辑', { producerId: 'x', producerName: 'x', producerSource: 'external', producerPoints: 0, writerKind: 'artist', writerSource: 'pool_share', writerName: al.name, writerShare: 1, buyoutFee: 0 }, true);
  mkAlbum('p_internal', 'r_internal', '公司艺人供稿专辑', { producerId: 'x', producerName: 'x', producerSource: 'external', producerPoints: 0, writerKind: 'internal_artist', writerSource: 'pool_share', writerName: '供稿艺人', writerShare: 0.4, buyoutFee: 0 });
  const before = artistRerecordableAlbums(d, al.id).length;
  check('没有本人完整词曲署名的旧专辑（外援代写 / 买断外援 / 枪手 / 公司其他艺人供稿）不计入可重录旧作', before === 0, { before });
  mkAlbum('p_self', 'r_self', '本人词曲专辑', { producerId: 'x', producerName: 'x', producerSource: 'external', producerPoints: 0, writerKind: 'artist', writerSource: 'pool_share', writerName: al.name, writerShare: 1, buyoutFee: 0 });
  mkAlbum('p_legacy', 'r_legacy', '旧存档默认署名专辑', undefined);
  const okAlbums = artistRerecordableAlbums(d, al.id).map((r) => r.title);
  check('本人完整词曲署名的旧专辑才可重录（含旧存档无 credit 字段时按默认歌手本人署名兼容）', okAlbums.length === 2 && okAlbums.includes('本人词曲专辑') && okAlbums.includes('旧存档默认署名专辑'), { okAlbums });
}

console.log(`\n==== r83 结果：${oks} PASS / ${fails} FAIL ====`);
if (fails > 0) process.exit(1);
