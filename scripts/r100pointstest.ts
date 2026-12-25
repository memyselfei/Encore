/* r100.1：Hot 100 点数换算/显示 + 电台统治时代（1999–2004）实体单曲崩塌与 airplay-only 单曲 */
import { newGame, advanceWeek } from '../src/game/sim';
import { makeRng } from '../src/game/rng';
import {
  buildPointsBreakdown, conversionRows, formulaSummaryText, formatAvailable, formatDemand,
  refPointScale, streamMixFor, availableFormats, suggestFormats,
} from '../src/game/eras';
import {
  createSingleRelease, defaultFormats, defaultSingleSalesPlan, singleChartEligible, withheldSingleAirplayAllowed,
} from '../src/game/releases';
import { createProjectAction, releaseSingleAction } from '../src/game/actions';
import { fmtPoints } from '../src/game/format';
import type { Artist, GameState, Release } from '../src/game/types';

let fails = 0, oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { if (cond) oks++; else fails++; console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`); };
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const near = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) < eps;
const row = (year: number, key: string) => conversionRows(year).find((r) => r.key === key);

function makeArtist(d: GameState, id = 'a_pt') {
  const a: any = clone(d.scoutPool[0].artist);
  a.id = id; a.name = '点数测试歌手';
  a.fame = 72; a.fans = 3_000_000; a.diehardFans = 600_000; a.publicRep = 70; a.fandomRep = 68; a.buzz = 45; a.radioRep = 72;
  a.happiness = 70; a.loyalty = 70; a.energy = 100; a.stress = 0; a.fatigue = 0; a.radioBanWeeks = 0;
  a.leftAbsWeek = undefined; a.mastersWithCompany = true; a.policy = 'manual'; a.agentId = null; a.tourId = null; a.booking = null;
  a.traits = []; a.conditions = []; a.genre = 'pop'; a.secondaryGenre = undefined;
  a.contract = { ...(a.contract ?? {}), type: 'full360', signedAbsWeek: 0, startYear: d.date.year, endAbsWeek: d.date.absWeek + 520, advance: 0, royalty: 0.15, publishingShare: 0.25, bookingShare: 0.2, recouped: 0, totalPaid: 0, totalEarned: 0, albumsRequired: 0, albumsDelivered: 0, albumDeliveryReleaseIds: [], overdueNotified: false };
  d.artists.push(a);
  return a as Artist;
}

function makeWorld(seed: number, year: number) {
  const d = newGame({ companyName: 'r100-points', color: '#333333', logo: 0, startYear: year, difficulty: 'sandbox', seed });
  d.label.cash += 20_000_000;
  d.pendingEvents = [];
  d.rivals.activeSingles = []; d.rivals.activeAlbums = [];
  const a = makeArtist(d);
  return { d, a };
}

function finishSingleProject(d: GameState, a: Artist) {
  const prod = d.producers.find((p) => p.genres.includes(a.genre)) ?? d.producers[0];
  const pr = createProjectAction(d, {
    artistId: a.id, type: 'single', genre: a.genre, theme: '爱情', producerId: prod.id,
    studioTier: 1, ghostWriter: false, approach: 'standard', trackCount: 1, explicitPlan: 'clean', autoRelease: false,
  } as any);
  const proj = d.projects.find((p) => p.id === pr.projectId);
  if (!pr.ok || !proj) return { ok: false, error: pr.error ?? 'createProject failed', proj: undefined as any };
  for (let i = 0; i < 16 && proj.status === 'recording'; i++) advanceWeek(d);
  return { ok: proj.status === 'finished', error: proj.status, proj };
}

/* ============================== 1) Hot 100 点数换算表 ============================== */
{
  check('销量除数按 Billboard 历史：1995/1998 实体 ÷10；2005 数字计入 ÷5；2008/2012 ÷10；2013–2021 ÷5；2022 ÷7.5；2023+ ÷10',
    near(row(1995, 'sales')!.divisor, 10) && near(row(1998, 'sales')!.divisor, 10) && near(row(2005, 'sales')!.divisor, 5)
    && near(row(2008, 'sales')!.divisor, 10) && near(row(2012, 'sales')!.divisor, 10) && near(row(2013, 'sales')!.divisor, 5)
    && near(row(2021, 'sales')!.divisor, 5) && near(row(2022, 'sales')!.divisor, 7.5) && near(row(2023, 'sales')!.divisor, 10) && near(row(2026, 'sales')!.divisor, 10),
    { y1995: row(1995, 'sales')!.divisor, y2005: row(2005, 'sales')!.divisor, y2013: row(2013, 'sales')!.divisor, y2022: row(2022, 'sales')!.divisor, y2023: row(2023, 'sales')!.divisor });
  check('电台除数：1991–2012 官方 ÷10,000；2013 ÷7,500 → 2018 ÷6,000 → 2022 ÷7,000 → 2023+ ÷8,000',
    near(row(1995, 'airplay')!.divisor, 10000) && near(row(2004, 'airplay')!.divisor, 10000) && near(row(2012, 'airplay')!.divisor, 10000)
    && near(row(2013, 'airplay')!.divisor, 7500) && near(row(2018, 'airplay')!.divisor, 6000) && near(row(2022, 'airplay')!.divisor, 7000) && near(row(2023, 'airplay')!.divisor, 8000),
    { y1995: row(1995, 'airplay')!.divisor, y2013: row(2013, 'airplay')!.divisor, y2018: row(2018, 'airplay')!.divisor, y2022: row(2022, 'airplay')!.divisor, y2023: row(2023, 'airplay')!.divisor });
  check('流媒体点数公式：2013–2017 同权 ÷1250；2018–2022 付费 1250 / 广告·视频 1875 / 被动 2500；2023–2025 付费 1250 / 免费与视频 3750 / 被动 5000',
    !!row(2013, 'paid') && row(2013, 'paid')!.divisor === 1250 && row(2013, 'ad')!.divisor === 1250 && row(2013, 'video')!.divisor === 1250 && !row(2013, 'programmed')
    && row(2018, 'paid')!.divisor === 1250 && row(2018, 'ad')!.divisor === 1875 && row(2018, 'video')!.divisor === 1875 && row(2018, 'programmed')!.divisor === 2500
    && row(2022, 'ad')!.divisor === 1875 && row(2022, 'programmed')!.divisor === 2500
    && row(2023, 'paid')!.divisor === 1250 && row(2023, 'ad')!.divisor === 3750 && row(2023, 'video')!.divisor === 3750 && row(2023, 'programmed')!.divisor === 5000,
    { r18: conversionRows(2018).map((r) => `${r.key}:${r.divisor}`), r23: conversionRows(2023).map((r) => `${r.key}:${r.divisor}`) });
  check('2026/2027 新规按 Hot 100 点数口径：2026 权重 1:2.5:4（1250/3125/5000、无 video）；2027 YouTube 回归 1:2/3:0.4（1250/1875/3125/video 1875）',
    row(2026, 'paid')!.divisor === 1250 && row(2026, 'ad')!.divisor === 3125 && row(2026, 'programmed')!.divisor === 5000 && !row(2026, 'video')
    && row(2027, 'ad')!.divisor === 1875 && row(2027, 'video')!.divisor === 1875 && row(2027, 'programmed')!.divisor === 3125,
    { r26: conversionRows(2026).map((r) => `${r.key}:${r.divisor}`), r27: conversionRows(2027).map((r) => `${r.key}:${r.divisor}`) });

  const s2023 = refPointScale(2023), s1999 = refPointScale(1999), s2026 = refPointScale(2026), s1984 = refPointScale(1984);
  check('典型冠军周点数回到真实 Hot 100 量级（约 3–5 万）：2023 / 2026 / 1999 / 1984 均在 1–6 万区间',
    s2023 > 30000 && s2023 < 60000 && s2026 > 30000 && s2026 < 60000 && s1999 > 10000 && s1999 < 30000 && s1984 > 30000 && s1984 < 80000,
    { s1984: Math.round(s1984), s1999: Math.round(s1999), s2023: Math.round(s2023), s2026: Math.round(s2026) });

  // 2023 现实量级单曲：3300 万点播 + 6600 万电台听众 + 8000 销量
  const mix = streamMixFor(2023);
  const streams = 33e6;
  const b23 = buildPointsBreakdown({
    units: 8000, airplay: 66, jukebox: 0,
    streamsPaid: streams * mix.paid, streamsAd: streams * mix.ad, streamsVideo: streams * mix.video, streamsProgrammed: streams * mix.programmed,
    streamsTotal: streams, streamsWeighted: 0, formats: [],
  } as any, 2023);
  const part = (b: typeof b23, k: string) => b.breakdown.find((x) => x.key === k)?.points ?? 0;
  check('2023 现实热单（3300 万流 + 6600M 电台 + 8 千销量）约 2–4.5 万点：销量/10、电台/8000、流媒加权 ÷1250 分别约 800 / 8250 / 1.8 万',
    b23.points > 20000 && b23.points < 45000 && near(part(b23, 'sales'), 800, 1) && near(part(b23, 'airplay'), 8250, 1)
    && near(part(b23, 'paid'), 33e6 * mix.paid / 1250, 1) && near(part(b23, 'programmed'), 33e6 * mix.programmed / 5000, 1)
    && near(b23.breakdown.reduce((t, x) => t + x.points, 0), b23.points, 0.01) && near(b23.breakdown.reduce((t, x) => t + x.share, 0), 1, 1e-9),
    { points: Math.round(b23.points), breakdown: b23.breakdown.map((x) => `${x.key}:${Math.round(x.points)}`) });

  const b26 = buildPointsBreakdown({ units: 0, airplay: 0, jukebox: 0, streamsPaid: 100000, streamsAd: 250000, streamsProgrammed: 400000, streamsVideo: 0, formats: [] } as any, 2026);
  const b27 = buildPointsBreakdown({ units: 0, airplay: 0, jukebox: 0, streamsPaid: 100000, streamsAd: 250000, streamsProgrammed: 400000, streamsVideo: 250000, formats: [] } as any, 2027);
  check('2026/2027 点数口径不是 Luminate 专辑等效单位：10 万付费 + 25 万广告 + 40 万被动 = 240 点（不是 1000 SE 张）；2027 权重改为 1:2/3:0.4 且视频计入后 = 474.67 点',
    near(b26.points, 240, 0.01) && near(b27.points, 100000 / 1250 + 250000 / 1875 + 400000 / 3125 + 250000 / 1875, 0.01) && b27.breakdown.some((x) => x.key === 'video'),
    { p26: +b26.points.toFixed(2), p27: +b27.points.toFixed(2), parts27: b27.breakdown.map((x) => `${x.key}:${x.points.toFixed(1)}`) });

  check('2004 年数字单曲销量不计入 Hot 100 榜分（2005-02 前）；2005 年同量数字单曲按 ÷5 计分',
    (() => {
      const fmts = [{ formatId: 'digitalSingle', units: 50000, revenue: 0, cost: 0 }] as any;
      const m04 = buildPointsBreakdown({ units: 50000, airplay: 20, jukebox: 0, streamsPaid: 0, streamsAd: 0, streamsProgrammed: 0, streamsVideo: 0, formats: fmts } as any, 2004);
      const m05 = buildPointsBreakdown({ units: 50000, airplay: 20, jukebox: 0, streamsPaid: 0, streamsAd: 0, streamsProgrammed: 0, streamsVideo: 0, formats: fmts } as any, 2005);
      const sales04 = m04.breakdown.find((x) => x.key === 'sales')!.points;
      const sales05 = m05.breakdown.find((x) => x.key === 'sales')!.points;
      return sales04 === 0 && near(m04.points, 20 * 1e6 / 10000, 0.01) && near(sales05, 50000 / 5, 0.01) && near(m05.points, 50000 / 5 + 20 * 1e6 / 10000, 0.01);
    })(), { y04: buildPointsBreakdown({ units: 50000, airplay: 20, jukebox: 0, formats: [{ formatId: 'digitalSingle', units: 50000 }] } as any, 2004).points });

  check('折算摘要公式不再把销量写成 1:1：2023「销量 10:1 · 电台 8000:1 · 付费流 1250:1 …」；1999「销量 10:1 · 电台 10000:1」',
    formulaSummaryText(2023).includes('销量 10:1') && formulaSummaryText(2023).includes('电台 8000:1') && formulaSummaryText(2023).includes('付费流 1250:1')
    && formulaSummaryText(1999).includes('销量 10:1') && formulaSummaryText(1999).includes('电台 10000:1') && !formulaSummaryText(2023).includes('销量 1:1'),
    { t2023: formulaSummaryText(2023), t1999: formulaSummaryText(1999) });
}

/* ============================== 2) 点数显示不用 K 缩写 ============================== */
{
  check('点数显示为完整整数 + 千分位：35420 → "35,420"、291200 → "291,200"（无 K/M）、999 → "999"、四舍五入 1234.6 → "1,235"',
    fmtPoints(35420) === '35,420' && fmtPoints(291200) === '291,200' && !/K|M/i.test(fmtPoints(291200)) && fmtPoints(999) === '999' && fmtPoints(1234.6) === '1,235' && fmtPoints(0) === '0' && fmtPoints(NaN) === '0',
    { a: fmtPoints(35420), b: fmtPoints(291200), c: fmtPoints(1234.6) });
}

/* ============================== 3) 电台统治时代（1999–2004）实体单曲崩塌 ============================== */
{
  const cd99 = formatDemand('cdsingle', 1999), cd00 = formatDemand('cdsingle', 2000), cd04 = formatDemand('cdsingle', 2004), cs99 = formatDemand('cassingle', 1999);
  const avail99 = availableFormats('single', 1999).map((f) => f.id), avail00 = availableFormats('single', 2000).map((f) => f.id);
  const avail02 = availableFormats('single', 2002).map((f) => f.id), avail03 = availableFormats('single', 2003).map((f) => f.id);
  const avail98 = availableFormats('single', 1998).map((f) => f.id), avail04 = availableFormats('single', 2004).map((f) => f.id), avail05 = availableFormats('single', 2005).map((f) => f.id);
  check('1999–2004 CD/磁带单曲需求跌破阈值（< 0.02）：1999–2003 无任何可选单曲格式，2004 仅数字单曲；1998 仍有实体单曲',
    cd99 < 0.02 && cd00 < 0.02 && cd04 < 0.02 && cs99 < 0.02 && !formatAvailable('cdsingle', 2000) && !formatAvailable('cassingle', 1999)
    && [1999, 2000, 2001, 2002, 2003].every((y) => availableFormats('single', y).length === 0)
    && avail04.length === 1 && avail04[0] === 'digitalSingle' && avail98.includes('cdsingle') && avail98.includes('cassingle')
    && avail05.includes('cdsingle') && avail05.includes('digitalSingle'),
    { cd99, cd00, cd04, cs99, avail98, avail99, avail00, avail02, avail03, avail04, avail05 });
  check('suggestFormats/defaultFormats：1999–2003 单曲无默认格式；2004 默认只有数字单曲；1998 默认含 CD 单曲',
    suggestFormats('single', 2000).length === 0 && defaultFormats({} as any, 'single', 2001).length === 0
    && defaultFormats({} as any, 'single', 2004).join(',') === 'digitalSingle' && defaultFormats({} as any, 'single', 1998).includes('cdsingle'),
    { f00: suggestFormats('single', 2000), f04: defaultFormats({} as any, 'single', 2004), f98: defaultFormats({} as any, 'single', 1998) });
  check('默认发行节奏：1999–2004 单曲默认 withheld（airplay-only）；1998/2005 默认 wide；1998 第 49 周起才允许无商业单曲进榜',
    defaultSingleSalesPlan(1999) === 'withheld' && defaultSingleSalesPlan(2000) === 'withheld' && defaultSingleSalesPlan(2004) === 'withheld'
    && defaultSingleSalesPlan(1998) === 'wide' && defaultSingleSalesPlan(2005) === 'wide'
    && !withheldSingleAirplayAllowed(1997, 52) && !withheldSingleAirplayAllowed(1998, 48) && withheldSingleAirplayAllowed(1998, 49) && withheldSingleAirplayAllowed(1999, 1)
    && singleChartEligible({ kind: 'single', onSale: false } as any, 1999, 10) && singleChartEligible({ kind: 'single', onSale: false } as any, 1998, 49) && !singleChartEligible({ kind: 'single', onSale: false } as any, 1998, 48),
    { p99: defaultSingleSalesPlan(1999), p98: defaultSingleSalesPlan(1998), w98_48: withheldSingleAirplayAllowed(1998, 48), w98_49: withheldSingleAirplayAllowed(1998, 49) });
}

/* ============================== 4) 端到端：2000 默认 airplay-only 单曲 / 非法商业单曲拒绝 ============================== */
{
  // 4a) 2000 年默认发行（不传 cfg）→ withheld、无格式、无商业销量，但上线后仍在榜（airplay-only）
  const { d, a } = makeWorld(8100, 2000);
  const fin = finishSingleProject(d, a);
  check('2000 年单曲企划录制完成', fin.ok, { status: fin.error });
  if (fin.ok) {
    const rel = createSingleRelease(d, makeRng(8101), fin.proj.id, fin.proj.tracks[0].id, {});
    const r = rel.release;
    check('2000 年默认 createSingleRelease（无 cfg）：自动 withheld、onSale=false、formats 为空、无需流媒体',
      rel.ok && !!r && r.salesPlan === 'withheld' && r.onSale === false && r.formats.length === 0 && r.streaming === false,
      { ok: rel.ok, err: rel.error, plan: r?.salesPlan, onSale: r?.onSale, formats: r?.formats, streaming: r?.streaming });
    // 推进到上线并观测 4 周：电台听众带来点数，销量分项为 0
    let launchedRel: Release | undefined;
    for (let w = 0; w < 5 && rel.ok && r; w++) { advanceWeek(d); if (r.launched) launchedRel = r; }
    const bd = launchedRel ? buildPointsBreakdown(launchedRel.metrics, d.date.year) : undefined;
    const salesPts = bd?.breakdown.find((x) => x.key === 'sales')?.points ?? 0;
    check('airplay-only 单曲上线后无需商业销量即可进入 Hot 100：chartEligible、有电台听众与点数、销量分项恒为 0',
      !!launchedRel && launchedRel.chartEligible === true && launchedRel.onSale === false && (launchedRel.metrics.airplay ?? 0) > 0 && launchedRel.metrics.points > 0
      && (launchedRel.metrics.units ?? 0) === 0 && salesPts === 0,
      launchedRel ? { launched: launchedRel.launched, eligible: launchedRel.chartEligible, airplay: +(launchedRel.metrics.airplay ?? 0).toFixed(2), points: Math.round(launchedRel.metrics.points), units: launchedRel.metrics.units, salesPts } : '未上线');
  }

  // 4b) 显式选择商业首发/电台预热但无可售格式 → 明确拒绝
  const { d: d2, a: a2 } = makeWorld(8110, 2000);
  const fin2 = finishSingleProject(d2, a2);
  if (fin2.ok) {
    const tr = fin2.proj.tracks[0].id;
    const wide = createSingleRelease(d2, makeRng(8111), fin2.proj.id, tr, { salesPlan: 'wide', formats: ['cdsingle'] });
    const rf = createSingleRelease(d2, makeRng(8112), fin2.proj.id, tr, { salesPlan: 'radio_first' });
    check('1999–2003 显式 wide + cdsingle / radio_first 均被拒绝，并提示无商业单曲格式、改选不发售商业单曲（airplay-only）',
      !wide.ok && (wide.error ?? '').includes('没有可发售的商业单曲格式') && !rf.ok && (rf.error ?? '').includes('没有可发售的商业单曲格式'),
      { wide: wide.error, rf: rf.error });
  }

  // 4c) 1998 第 48 周 vs 第 49 周：withheld 无流媒体在 48 被拒，49 允许
  const { d: d98, a: a98 } = makeWorld(8120, 1998);
  const fin98 = finishSingleProject(d98, a98);
  if (fin98.ok) {
    const tr = fin98.proj.tracks[0].id;
    const w48 = clone(d98); w48.date.week = 48;
    const w49 = clone(d98); w49.date.week = 49;
    const r48 = createSingleRelease(w48, makeRng(8121), fin98.proj.id, tr, { salesPlan: 'withheld', streaming: false });
    const r49 = createSingleRelease(w49, makeRng(8122), fin98.proj.id, tr, { salesPlan: 'withheld', streaming: false });
    check('1998 第 48 周 withheld 无流媒体被拒；第 49 周（1998-12-05 airplay-only 生效）允许成立',
      !r48.ok && (r48.error ?? '').includes('不发售商业单曲') && r49.ok && r49.release?.salesPlan === 'withheld' && r49.release?.formats.length === 0,
      { w48: r48.ok ? 'ok' : r48.error, w49: r49.ok ? r49.release?.salesPlan : r49.error });
  }
}

/* ============================== 5) 端到端：2004 数字单曲可售但不计 Hot 100 销量分 ============================== */
{
  const { d, a } = makeWorld(8200, 2004);
  const fin = finishSingleProject(d, a);
  if (fin.ok) {
    const rel = createSingleRelease(d, makeRng(8201), fin.proj.id, fin.proj.tracks[0].id, { salesPlan: 'wide', formats: ['digitalSingle'], streaming: true });
    const r = rel.release;
    check('2004 年可显式发售数字单曲（wide + digitalSingle 成立，实体 CD 单曲不可用）',
      rel.ok && !!r && r.salesPlan === 'wide' && r.onSale === true && r.formats.join(',') === 'digitalSingle' && !formatAvailable('cdsingle', 2004) && rel.ok && defaultSingleSalesPlan(2004) === 'withheld',
      { ok: rel.ok, err: rel.error, plan: r?.salesPlan, formats: r?.formats });
    if (rel.ok && r) {
      // 释放前先手动给强电台热度，保证上线后有可观测的销量/榜单
      r.heat = 85; r.radioMomentum = 0.8;
      let launchedRel: Release | undefined;
      for (let w = 0; w < 4; w++) { advanceWeek(d); if (r.launched) launchedRel = r; }
      const fmts = launchedRel?.metrics.formats ?? [];
      const salesPart = launchedRel ? buildPointsBreakdown(launchedRel.metrics, d.date.year).breakdown.find((x) => x.key === 'sales')?.points ?? 0 : -1;
      check('2004 数字单曲可产生销量与收入，但 Hot 100 销量分项为 0（2005-02 前不计榜分）；总点数为 0 或仅来自电台',
        !!launchedRel && launchedRel.launched && launchedRel.onSale === true && (launchedRel.metrics.units ?? 0) > 0 && fmts.some((f) => f.formatId === 'digitalSingle' && f.units > 0)
        && salesPart === 0 && near(launchedRel.metrics.points, buildPointsBreakdown(launchedRel.metrics, d.date.year).points - salesPart, 0.01) && (launchedRel.totalRevenue ?? 0) > 0,
        launchedRel ? { units: Math.round(launchedRel.metrics.units ?? 0), revenue: Math.round(launchedRel.totalRevenue ?? 0), points: Math.round(launchedRel.metrics.points), salesPart, fmts: fmts.map((f) => `${f.formatId}:${Math.round(f.units)}`) } : '未上线');
    }
  }
}

/* ============================== 6) 端到端：2000 年发行主管/发行动作默认 withheld；商业首发非法时报错不产生半成品 ============================== */
{
  const { d, a } = makeWorld(8300, 2000);
  const fin = finishSingleProject(d, a);
  if (fin.ok) {
    const bad = releaseSingleAction(d, fin.proj.id, fin.proj.tracks[0].id, { salesPlan: 'wide', formats: ['cdsingle'] } as any);
    const good = releaseSingleAction(d, fin.proj.id, fin.proj.tracks[0].id, {} as any);
    const relGood = good.releaseId ? d.releases.find((r) => r.id === good.releaseId) : undefined;
    check('releaseSingleAction：2000 年显式 wide+cdsingle 失败且不产生发行记录；默认 {} 成功生成 withheld（airplay-only）方案',
      !bad.ok && (bad.error ?? '').includes('没有可发售的商业单曲格式') && good.ok && !!relGood && relGood.salesPlan === 'withheld' && relGood.formats.length === 0
      && d.releases.filter((r) => r.projectId === fin.proj.id).length === 1,
      { bad: bad.error, good: good.ok, plan: relGood?.salesPlan, n: d.releases.filter((r) => r.projectId === fin.proj.id).length });
  }
}

console.log(`\n==== r100.1 点数换算与电台时代市场结果：${oks} PASS / ${fails} FAIL ====`);
if (fails > 0) process.exit(1);
