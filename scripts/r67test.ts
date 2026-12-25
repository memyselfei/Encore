/* r67 回归：真实榜单历史补完 + RIAA 认证时间线 + 认证里程碑反馈 + 非名次走势序列
 * 1) RIAA 规则纯函数：单曲 2013 起 100 流/单位、2016 起 150；专辑 2016 前只计销量×多碟，2016 起 + TEA(10:1)+SEA(1500:1)
 * 2) RIAA 认证单位：官方面向点播流（付费/广告/视频）计入、程序化被动流不计、零值/NaN 安全
 * 3) computeAlbumChart：2026 视频不计（1000/2500）、2027 精确校准（r92：1000/1500 且视频回归），并与 albumSeaUnits 全年代一致
 * 4) Billboard 200 目录专辑规则：1991-05-25 至 2009-11-28 期间超过 18 个月 + 跌出前 100 + 无在播单曲则退出主榜
 * 5) 榜单结算集成：限制期老专辑被剔除（同艺人有在榜单曲豁免、恰好 78 周不剔除），2010 年不限制
 * 6) 认证里程碑反馈：专辑周结算实际走 RIAA 口径、达到金唱片时带来知名度/话题度/幸福感与粉丝脉冲
 * 7) 规则说明文案与 collapseRankTokens(rank=false) 非名次缺失显示 — 不折叠 OUT */
import { newGame, advanceWeek } from '../src/game/sim';
import { makeRng } from '../src/game/rng';
import { riaaCertRuleFor, riaaCertUnitsFor } from '../src/game/riaa';
import { certLevelFromUnits, certLabelFromLevel } from '../src/game/releases';
import { computeAlbumChart } from '../src/game/releases';
import { albumSeaUnits, albumRuleNoteFor } from '../src/game/eras';
import {
  billboard200CatalogRuleFor, billboard200CatalogExcluded, computeWeeklyCharts,
} from '../src/game/charts';
import { collapseRankTokens } from '../src/game/chartformat';
import { signArtistAction, createProjectAction, releaseAlbumAction } from '../src/game/actions';
import { demandForType } from '../src/game/artists';
import type { GameState, GenreId, Release, RivalRelease } from '../src/game/types';

let fails = 0; let oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => {
  if (cond) oks++; else fails++;
  console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`);
};
const near = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) <= eps;
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

/* ============================== 1) RIAA 纯函数时间线 ============================== */
{
  const s12 = riaaCertRuleFor(2012, 'single'), s14 = riaaCertRuleFor(2014, 'single'), s16 = riaaCertRuleFor(2016, 'single');
  const a15 = riaaCertRuleFor(2015, 'album'), a16 = riaaCertRuleFor(2016, 'album');
  check('RIAA 单曲：2013-05-09 前流媒体不计（2012 streamsPerUnit=null）；2013–2015 每 100 流=1；2016 起每 150 流=1',
    s12.streamsPerUnit === null && s14.streamsPerUnit === 100 && s16.streamsPerUnit === 150
    && s12.note.includes('2013-05-09') && s14.note.includes('100') && s16.note.includes('150'),
    { s12: s12.streamsPerUnit, s14: s14.streamsPerUnit, s16: s16.streamsPerUnit });
  check('RIAA 专辑：2016-02-01 前只计专辑销量×多碟（无 TEA/SEA）；2016 起 SEA 1500 流=1、TEA 10 首曲目下载=1',
    a15.streamsPerUnit === null && a15.tracksPerAlbumUnit === null && a16.streamsPerUnit === 1500 && a16.tracksPerAlbumUnit === 10
    && a15.note.includes('2016-02-01') && a16.note.includes('1,500') && a16.note.includes('10 首'),
    { a15, a16: { streamsPerUnit: a16.streamsPerUnit, tracksPerAlbumUnit: a16.tracksPerAlbumUnit } });

  const single12 = riaaCertUnitsFor(2012, 'single', { units: 500_000, onDemandStreams: 9_000_000 });
  const single14 = riaaCertUnitsFor(2014, 'single', { units: 500_000, onDemandStreams: 50_000 });
  const single16 = riaaCertUnitsFor(2016, 'single', { units: 500_000, onDemandStreams: 50_000 });
  check('RIAA 单曲认证单位：2012 忽略流媒体=500,000；2014 加 50,000/100=500；2016 加 50,000/150≈333.33',
    near(single12, 500_000) && near(single14, 500_500) && near(single16, 500_000 + 50_000 / 150),
    { single12, single14: +single14.toFixed(2), single16: +single16.toFixed(2) });

  const album15 = riaaCertUnitsFor(2015, 'album', { units: 500_000, discMult: 2, trackSales: 100_000, onDemandStreams: 1_500_000 });
  const album16 = riaaCertUnitsFor(2016, 'album', { units: 250_000, discMult: 2, trackSales: 50_000, onDemandStreams: 1_500_000 });
  check('RIAA 专辑认证单位：2015 双碟只算 500,000×2=1,000,000（曲目下载/流媒体不计）；2016 双碟=500,000 + TEA 5,000 + SEA 1,000 = 506,000',
    near(album15, 1_000_000) && near(album16, 506_000), { album15, album16 });
  check('RIAA TEA/SEA 不随多碟重复乘倍（双碟时仅专辑销量 ×discMult，TEA 20,000/10=2,000 与 SEA 3,000/1500=2 只算一次）',
    near(riaaCertUnitsFor(2016, 'album', { units: 100, discMult: 4, trackSales: 20_000, onDemandStreams: 3_000 }), 2_402)
    && near(riaaCertUnitsFor(2016, 'album', { units: 100, discMult: 1, trackSales: 20_000, onDemandStreams: 3_000 }), 2_102),
    { quad: riaaCertUnitsFor(2016, 'album', { units: 100, discMult: 4, trackSales: 20_000, onDemandStreams: 3_000 }) });
  check('认证档位阈值：50 万金 / 100 万白金 / 1000 万钻石；零值/NaN/负值安全不产生 NaN',
    certLevelFromUnits(500_000) === 1 && certLabelFromLevel(1) === '金唱片'
    && certLevelFromUnits(1_000_000) === 2 && certLabelFromLevel(2) === '白金唱片'
    && certLevelFromUnits(10_000_000) === 11 && certLabelFromLevel(11) === '钻石唱片'
    && riaaCertUnitsFor(2020, 'album', { units: NaN, onDemandStreams: NaN, trackSales: NaN, discMult: NaN }) === 0
    && riaaCertUnitsFor(2020, 'single', { units: -5, onDemandStreams: -100 }) === 0
    && Number.isFinite(riaaCertUnitsFor(2020, 'album', { units: 100, onDemandStreams: 1500 })),
    { gold: certLabelFromLevel(certLevelFromUnits(500_000)), diamond: certLabelFromLevel(certLevelFromUnits(10_000_000)) });
}

/* ============================== 2) 2026/2027 专辑 SEA 修复 ============================== */
{
  const linked = { paid: 600_000, ad: 900_000, video: 300_000, weighted: 0 };
  const own = { paid: 400_000, ad: 600_000, video: 200_000, programmed: 999_999, total: 2_100_000, weighted: 0 };
  const allStreams = { paid: linked.paid + own.paid, ad: linked.ad + own.ad, video: linked.video + own.video };
  const r26 = computeAlbumChart(2026, 5_000, 120_000, linked, own, 1);
  const r27 = computeAlbumChart(2027, 5_000, 120_000, linked, own, 1);
  const sea26 = albumSeaUnits(2026, allStreams);
  const sea27 = albumSeaUnits(2027, allStreams);
  check('2026 专辑榜 SEA：付费 1000 / 广告音频 2500，视频流不计（1,000,000/1000 + 1,500,000/2500 = 1,600）',
    near(r26.sea, 1_600) && near(r26.sea, sea26) && near(r26.chartUnits, 5_000 + 12_000 + 1_600), { sea: r26.sea, chartUnits: r26.chartUnits, sea26 });
  check('2027 专辑榜 SEA（r92 精确校准）：付费 1000 / 广告与视频 1500，YouTube 恢复报送（1,000,000/1000 + 2,000,000/1500 ≈ 2,333.33）且 computeAlbumChart=albumSeaUnits',
    near(r27.sea, 1_000_000 / 1000 + 2_000_000 / 1500, 1e-5) && near(r27.sea, sea27) && r27.sea > r26.sea + 500
    && near(r27.chartUnits, 5_000 + 12_000 + sea27), { sea27: r27.sea, expect: sea27, chartUnits: r27.chartUnits, sea26 });
  const videoOnly26 = computeAlbumChart(2026, 0, 0, { paid: 0, ad: 0, video: 30_000, weighted: 0 }, { paid: 0, ad: 0, video: 0, programmed: 0, total: 0, weighted: 0 }, 1);
  const videoOnly27 = computeAlbumChart(2027, 0, 0, { paid: 0, ad: 0, video: 30_000, weighted: 0 }, { paid: 0, ad: 0, video: 0, programmed: 0, total: 0, weighted: 0 }, 1);
  check('视频流回归对比：仅 3 万视频流 2026 年折 0 张、2027 年折 30,000/1500=20 张 SEA', near(videoOnly26.sea, 0) && near(videoOnly27.sea, 30_000 / 1500), { sea26: videoOnly26.sea, sea27: +videoOnly27.sea.toFixed(4) });

  let allMatch = true;
  const mismatches: unknown[] = [];
  for (let y = 2014; y <= 2030; y++) {
    const got = computeAlbumChart(y, 2_000, 30_000, linked, own, 1);
    const expSea = albumSeaUnits(y, allStreams);
    if (!near(got.sea, expSea, 1e-6) || !near(got.tea, 3_000) || !near(got.chartUnits, 2_000 + 3_000 + expSea, 1e-4)) {
      allMatch = false; mismatches.push({ y, got, expSea });
    }
  }
  check('2014–2030 每个年份 computeAlbumChart 的 SEA 都与 albumSeaUnits 完全一致（单一事实来源，无年代漂移）', allMatch, mismatches.slice(0, 2));
  const pure13 = computeAlbumChart(2013, 8_000, 90_000, linked, own, 1);
  check('2014 前纯实销年代专辑榜仍只算纯销量（TEA/SEA=0）', pure13.chartUnits === 8_000 && pure13.tea === 0 && pure13.sea === 0, pure13);
}

/* ============================== 3) Billboard 200 目录专辑规则（纯函数边界） ============================== */
{
  const edge = [
    billboard200CatalogRuleFor(1990, 30).restricted,
    billboard200CatalogRuleFor(1991, 20).restricted,
    billboard200CatalogRuleFor(1991, 21).restricted,
    billboard200CatalogRuleFor(1992, 1).restricted,
    billboard200CatalogRuleFor(2008, 52).restricted,
    billboard200CatalogRuleFor(2009, 1).restricted,
    billboard200CatalogRuleFor(2009, 48).restricted,
    billboard200CatalogRuleFor(2009, 49).restricted,
    billboard200CatalogRuleFor(2010, 1).restricted,
    billboard200CatalogRuleFor(2026, 30).restricted,
  ];
  check('目录规则年份/周次边界：1990 否；1991 w20 否→w21 是；1992–2008 是；2009 w48 是→w49 否；2010+/2026 否',
    JSON.stringify(edge) === JSON.stringify([false, false, true, true, true, true, true, false, false, false]), { edge });
  const r95 = billboard200CatalogRuleFor(1995, 30), r10 = billboard200CatalogRuleFor(2010, 30);
  check('目录规则豁免：恰好 78 周不剔除；79 周但前 100 不剔除；79 周跌出前 100 且无在播单曲才剔除；有在播单曲豁免；非限制年代永不剔除',
    r95.restricted && !billboard200CatalogExcluded(r95, { ageWeeks: 78, pos: 150 })
    && !billboard200CatalogExcluded(r95, { ageWeeks: 100, pos: 100 })
    && billboard200CatalogExcluded(r95, { ageWeeks: 79, pos: 101 })
    && !billboard200CatalogExcluded(r95, { ageWeeks: 150, pos: 180, hasCurrentRadioSingle: true })
    && !billboard200CatalogExcluded(r10, { ageWeeks: 500, pos: 199 }),
    { r95Age: r95.ageWeeks, r95Pos: r95.belowPos, r95Note: r95.note });
  check('目录规则说明文案：1991–2008 标出 1991-05-25；2009 标出 2009-12-05 取消限制；2010+ 说明无 Recurrent',
    billboard200CatalogRuleFor(1995).note.includes('2009') && billboard200CatalogRuleFor(2009, 49).note.includes('取消')
    && billboard200CatalogRuleFor(2010).note.includes('无 Recurrent'), {
      y95: billboard200CatalogRuleFor(1995).note, y09: billboard200CatalogRuleFor(2009, 49).note, y10: billboard200CatalogRuleFor(2010).note,
    });
}

/* ============================== 4) 榜单结算集成：目录规则实际剔除/豁免/2010 回归 ============================== */
function mkRivalRel(s: GameState, kind: 'single' | 'album', id: string, artistId: string, points: number, age: number, patch: Partial<RivalRelease> = {}): RivalRelease {
  const absWeek = s.date.absWeek;
  return {
    id, kind, title: id, artistId, genre: 'pop' as GenreId, labelId: 'rl_test', releaseAbsWeek: absWeek - age, releaseYear: s.date.year,
    age, peakWeek: 0, decayTau: 20, strength: 1, noise: 1,
    skew: { sales: 1, airplay: 1, streams: 1, video: 1, jukebox: 1 }, stamina: 1,
    lastPos: null, peak: null, weeksOnChart: 10, points, totalPoints: points * 10, everNo1: false, ended: false,
    cover: { palette: 0, pattern: 0, font: 0, shape: 0 }, acclaim: 70, run: [], weeksAtNo1: 0,
    ...patch,
  };
}
function runCatalogChart(year: number, week: number) {
  const s = newGame({ companyName: '目录规则', color: '#333333', logo: 0, startYear: Math.min(2020, Math.max(1950, year)), difficulty: 'sandbox', seed: 6701 });
  s.date.year = year; s.date.week = week;
  s.releases = [];
  s.charts.lastSingles = []; s.charts.lastAlbums = []; s.charts.weeklyArchive = [];
  s.rivals.labels = []; s.rivals.artists = []; s.rivals.activeSingles = []; s.rivals.activeAlbums = [];
  const currentSingleArtist = 'ra_radio_exempt';
  s.rivals.activeSingles.push(mkRivalRel(s, 'single', 'rs_exempt', currentSingleArtist, 400_000, 3, {
    lastPos: 12, peak: 8, weeksOnChart: 5, releaseYear: year,
  }));
  for (let i = 0; i < 105; i++) {
    s.rivals.activeAlbums.push(mkRivalRel(s, 'album', `ra_young_${i}`, `ra_y_${i}`, 500_000 - i * 1_000, 10 + (i % 20)));
  }
  const oldExcluded = mkRivalRel(s, 'album', 'ra_old_excluded', 'ra_old_plain', 300_000, 100, { weeksOnChart: 30, run: [{ absWeek: s.date.absWeek - 1, pos: 106, points: 300_000 }] });
  const oldAge78 = mkRivalRel(s, 'album', 'ra_old_age78', 'ra_old_78', 299_000, 78, { weeksOnChart: 20 });
  const oldRadio = mkRivalRel(s, 'album', 'ra_old_radio', currentSingleArtist, 298_000, 150, { weeksOnChart: 40 });
  s.rivals.activeAlbums.push(oldExcluded, oldAge78, oldRadio);
  const { albums } = computeWeeklyCharts(s, makeRng(6701));
  const posOf = (id: string) => albums.find((x) => x.id === id)?.pos ?? null;
  return { s, albums, oldExcluded, oldAge78, oldRadio, posOf };
}
{
  const restricted = runCatalogChart(1995, 30);
  check('1995 限制期结算：超过 18 个月 + 跌出前 100 + 无在播单曲的老专辑被移出 Billboard 200（补齐满 200 张）',
    restricted.albums.length === 200 && restricted.posOf('ra_old_excluded') === null
    && restricted.oldExcluded.lastPos === null && restricted.oldExcluded.weeksOnChart === 30 && restricted.oldExcluded.run.length === 1,
    { len: restricted.albums.length, pos: restricted.posOf('ra_old_excluded'), lastPos: restricted.oldExcluded.lastPos, weeks: restricted.oldExcluded.weeksOnChart });
  check('1995 限制期豁免：恰好 78 周不剔除（#106）；同艺人有在榜单曲的老专辑不剔除（#107）',
    restricted.posOf('ra_old_age78') === 106 && restricted.oldAge78.lastPos === 106 && restricted.oldAge78.weeksOnChart === 21
    && restricted.posOf('ra_old_radio') === 107 && restricted.oldRadio.lastPos === 107,
    { age78: restricted.posOf('ra_old_age78'), radio: restricted.posOf('ra_old_radio') });
  const open = runCatalogChart(2010, 30);
  check('2010 取消限制后：同一张老专辑不再被剔除，正常凭点数排进 #106 并累计在榜周数',
    open.albums.length === 200 && open.posOf('ra_old_excluded') === 106 && open.oldExcluded.lastPos === 106 && open.oldExcluded.weeksOnChart === 31
    && open.posOf('ra_old_age78') === 107 && open.posOf('ra_old_radio') === 108,
    { old: open.posOf('ra_old_excluded'), age78: open.posOf('ra_old_age78'), radio: open.posOf('ra_old_radio') });
}

/* ============================== 5) 实战结算：RIAA 口径 + 认证里程碑脉冲 ============================== */
{
  const d = newGame({ companyName: 'r67 认证', color: '#333333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 6702 });
  d.label.cash += 50_000_000;
  advanceWeek(d);
  const cand = d.scoutPool[0];
  const base = demandForType(cand, 'full360');
  signArtistAction(d, cand.id, { ...base, advance: Math.round(base.advance * 1.5 / 500) * 500 });
  const artist = d.artists[0];
  const prod = d.producers.find((x) => x.genres.includes('pop')) ?? d.producers[0];
  const created = createProjectAction(d, {
    artistId: artist.id, type: 'album', genre: 'pop', theme: '爱情', producerId: prod.id, studioTier: 1,
    ghostWriter: false, approach: 'standard', trackCount: 8, explicitPlan: 'clean', autoRelease: false,
  });
  const proj = created.ok && created.projectId ? d.projects.find((x) => x.id === created.projectId) : undefined;
  let guard = 0;
  while (proj && proj.status === 'recording' && guard++ < 30) advanceWeek(d);
  const released = proj ? releaseAlbumAction(d, proj.id, { overseasRegions: [] }) : { ok: false, error: 'create failed' };
  const rel = released.ok && released.releaseId ? d.releases.find((r) => r.id === released.releaseId) : undefined;
  for (let i = 0; i < 4 && rel && !rel.launched; i++) advanceWeek(d);
  check('实战准备：2020 年专辑正式发行并完成首周结算', !!rel && rel.launched && rel.metrics.units > 0, {
    rel: rel?.id, launched: rel?.launched, err: (released as { error?: string }).error,
  });
  if (rel && rel.launched) {
    const m = rel.metrics;
    const expectedCert = riaaCertUnitsFor(2020, 'album', {
      units: m.units, onDemandStreams: m.streamsPaid + m.streamsAd + m.streamsVideo, trackSales: 0, discMult: rel.certMult ?? 1,
    });
    check('实战结算：2020 专辑认证单位 = 销量×碟数 + (付费+广告+官方视频点播)/1500；程序化被动流不计入',
      near(m.certifiedUnits ?? NaN, expectedCert, 1e-6) && (m.streamsProgrammed ?? 0) > 0
      && expectedCert < m.units + (m.streamsTotal ?? 0) / 1500 - 1e-6,
      { cert: +(m.certifiedUnits ?? 0).toFixed(2), expect: +expectedCert.toFixed(2), prog: Math.round(m.streamsProgrammed ?? 0), totalStreams: Math.round(m.streamsTotal ?? 0) });

    const baseState = clone(d) as GameState;
    const stA = clone(baseState) as GameState, stB = clone(baseState) as GameState;
    const relA = stA.releases.find((r: Release) => r.id === rel.id)!, relB = stB.releases.find((r: Release) => r.id === rel.id)!;
    relA.totalCertUnits = 499_999; relA.lastCertLevel = 0;
    relB.totalCertUnits = 0; relB.lastCertLevel = 0;
    const artA0 = stA.artists[0], artB0 = stB.artists[0];
    advanceWeek(stA);
    advanceWeek(stB);
    const artA = stA.artists[0], artB = stB.artists[0];
    check('认证里程碑：同状态下将累计认证单位设为 49.9999 万，下周达到金唱片（50 万）触发认证新闻与小脉冲',
      (relA.lastCertLevel ?? 0) >= 1 && (relA.totalCertUnits ?? 0) >= 500_000 && (relB.lastCertLevel ?? 0) === 0
      && stA.news.some((n) => n.title.includes('金唱片') && n.title.includes(rel.title)),
      { certA: +(relA.totalCertUnits ?? 0).toFixed(0), lvA: relA.lastCertLevel, lvB: relB.lastCertLevel });
    check('认证脉冲幅度：达金唱片者比未达者额外 +0.45 知名度、+1.2 话题度、+3 幸福感，粉丝盘也略高（单周聚合不重复复利）',
      artA.fame > artB.fame + 0.35 && artA.buzz > artB.buzz + 1.0 && artA.happiness > artB.happiness + 2.5
      && artA.fans > artB.fans,
      {
        fame: [+(artA0.fame + 0.45).toFixed(2), +artA.fame.toFixed(2), +artB.fame.toFixed(2)],
        buzz: [+artA0.buzz.toFixed(2), +artA.buzz.toFixed(2), +artB.buzz.toFixed(2)],
        happy: [+artA0.happiness.toFixed(2), +artA.happiness.toFixed(2), +artB.happiness.toFixed(2)],
        fans: [artA.fans, artB.fans],
      });
  }
}

/* ============================== 6) 规则说明文案 ============================== */
{
  const n90 = albumRuleNoteFor(1990), n95 = albumRuleNoteFor(1995), n09 = albumRuleNoteFor(2009), n10 = albumRuleNoteFor(2010);
  const n26 = albumRuleNoteFor(2026), n27 = albumRuleNoteFor(2027);
  check('专辑规则说明：1990 无目录限制；1991–2008 写入 1991-05-25 目录规则；2009 写入 2009-12-05 取消；2010+ 声明无 Recurrent 可回榜长卖',
    n90.includes('无目录专辑') && n95.includes('1991-05-25') && n95.includes('18 个月') && n09.includes('2009-12-05')
    && n10.includes('无 Recurrent') && n10.includes('回榜'),
    { n90, n95, n09, n10 });
  check('专辑规则说明：保留 2026 1000/2500 视频暂不计与 2027 1000/1500 视频回归口径（r92 精确校准），并继续附带目录规则说明',
    n26.includes('1000') && n26.includes('2500') && n26.includes('YouTube') && n26.includes('2026 新规')
    && n27.includes('1000') && n27.includes('1500') && n27.includes('2027 新规') && n27.includes('无 Recurrent'),
    { n26, n27 });
}

/* ============================== 7) 非名次走势序列：— 不折叠 OUT ============================== */
{
  const rankDefault = collapseRankTokens([2, null, 'OUT', undefined, 5]);
  check('默认名次序列保持 r66/r99 行为：连续缺失/OUT 合并为单个 OUT（count=3，不显示 OUT×3），不破坏既有走势展示',
    rankDefault.map((x) => x.text).join('-') === '2-OUT-5' && rankDefault[1].out && rankDefault[1].count === 3,
    { tokens: rankDefault.map((x) => x.text) });
  const nonRank = collapseRankTokens([10, null, undefined, 0, '', 25], undefined, false);
  check('非名次序列（rank=false）：缺失显示 — 且逐个保留不折叠、不标 out；0 是有效值保留为 0',
    nonRank.map((x) => x.text).join('|') === '10|—|—|0|—|25' && nonRank.every((x) => !x.out) && nonRank.map((x) => x.count).join(',') === '1,1,1,1,1,1'
    && nonRank[1].start === 1 && nonRank[4].start === 4,
    { tokens: nonRank.map((x) => x.text), out: nonRank.map((x) => x.out) });
  const formatted = collapseRankTokens([3, null, 4], (v) => `#${v}`, false);
  check('非名次序列同样支持 format 回调；缺失项不调用 format', formatted.map((x) => x.text).join('|') === '#3|—|#4', { tokens: formatted.map((x) => x.text) });
}

console.log(fails === 0 ? `\nR67 AUDIT PASS (${oks} checks)` : `\nR67 AUDIT FAIL (${fails} failed / ${oks} ok)`);
process.exit(fails ? 1 : 0);
