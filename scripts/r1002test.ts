/* r100.2 销量写实：等效销量（流媒体折算）· 专辑 SEA/TEA 年代权重 · 各市场按年代自然饱和上限（渐近衰减不硬停）· 旧存档迁移 */
import { newGame, advanceWeek, healStuckProjects } from '../src/game/sim';
import { makeRng } from '../src/game/rng';
import { createProjectAction, releaseSingleAction, releaseAlbumAction } from '../src/game/actions';
import { singleEquivalentUnits, albumSeaUnits, streamMixFor } from '../src/game/eras';
import { regionSalesCap, regionCapSaturation, clampRegionCumUnits, singleRegionShapeRatio, regionSingleRadioEraMult, usAlbumPureEraMult, regionAlbumEraMult } from '../src/game/global';
import { computeAlbumChart } from '../src/game/releases';
import type { Artist, GameState, Release } from '../src/game/types';

let fails = 0, oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { if (cond) oks++; else fails++; console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`); };
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const near = (a: number, b: number, eps = 1e-4) => Math.abs(a - b) <= eps;

function mkWorld(year: number, seed: number) {
  const d = newGame({ companyName: 'r1002', color: '#333333', logo: 0, startYear: Math.min(2020, year), difficulty: 'sandbox', seed });
  // newGame 开局上限 2020 年（正常游戏会自然推进到 2021+）：测试 2022 等未来年份时把存档时间推进到目标年
  if (d.date.year < year) {
    const dy = year - d.date.year;
    d.date.year = year; d.date.absWeek += dy * 52; d.startYear = year; d.accumulators.year = year;
  }
  d.label.cash += 300_000_000;
  const a: any = clone(d.scoutPool[0].artist);
  a.id = 'a_r1002'; a.name = '销量测试歌手'; a.age = 30; a.traits = []; a.conditions = [];
  a.fame = 82; a.fans = 6_000_000; a.diehardFans = 1_500_000; a.publicRep = 72; a.fandomRep = 70; a.buzz = 45; a.radioRep = 72;
  a.happiness = 70; a.loyalty = 70; a.energy = 100; a.stress = 0; a.fatigue = 0; a.radioBanWeeks = 0; a.policy = 'manual'; a.autoProduce = false;
  a.agentId = null; a.tourId = null; a.booking = null; a.leftAbsWeek = undefined; a.genre = 'pop'; a.secondaryGenre = undefined;
  Object.assign(a.stats, { vocal: 88, charm: 90, stage: 88, writing: 84 });
  a.joinedYear = year - 2; a.peakTier = 2; a.statusId = 'breakout';
  a.contract = { ...(a.contract ?? {}), type: 'full360', signedAbsWeek: d.date.absWeek, startYear: year, endAbsWeek: d.date.absWeek + 520, advance: 0, royalty: 0.15, publishingShare: 0.25, bookingShare: 0.2, recouped: 0, totalPaid: 0, totalEarned: 0, albumsRequired: 0, albumsDelivered: 0, albumDeliveryReleaseIds: [], overdueNotified: false };
  d.artists.push(a);
  return { d, a: a as Artist };
}

type WeekSnap = { units: number; eq: number; streamsPaid: number; streamsAd: number; streamsVideo: number; streamsTotal: number; tea: number; sea: number; chartUnits: number; overseasUnits: number; overseasEq: number; regions: { id: string; units: number; eq: number; streams: number }[] };

function snap(m: any): WeekSnap {
  return {
    units: m.units ?? 0, eq: m.equivalentUnits ?? 0, streamsPaid: m.streamsPaid ?? 0, streamsAd: m.streamsAd ?? 0, streamsVideo: m.streamsVideo ?? 0, streamsTotal: m.streamsTotal ?? 0,
    tea: m.tea ?? 0, sea: m.sea ?? 0, chartUnits: m.chartUnits ?? 0, overseasUnits: m.overseasUnits ?? 0, overseasEq: m.overseasEquivalentUnits ?? 0,
    regions: (m.regions ?? []).map((r: any) => ({ id: r.id, units: r.units ?? 0, eq: r.equivalentUnits ?? 0, streams: r.streamsTotal ?? 0 })),
  };
}

/* ============================== 1) 等效销量与 SEA 年代规则（纯函数） ============================== */
{
  check('单曲等效销量：2013–2015 每 100 次点播音频流 = 1 份（1000 销量 + 10 万流 = 2000）；2016+ 每 150 次 = 1 份（1000 + 10 万/150）；2012 前无折算 = 纯销量',
    singleEquivalentUnits(2013, 1000, 100_000) === 2000 && singleEquivalentUnits(2015, 1000, 100_000) === 2000
    && near(singleEquivalentUnits(2016, 1000, 100_000), 1000 + 100_000 / 150)
    && near(singleEquivalentUnits(2025, 1000, 100_000), 1000 + 100_000 / 150)
    && singleEquivalentUnits(2012, 1000, 100_000) === 1000,
    { y13: singleEquivalentUnits(2013, 1000, 100_000), y15: singleEquivalentUnits(2015, 1000, 100_000), y16: +singleEquivalentUnits(2016, 1000, 100_000).toFixed(2), y12: singleEquivalentUnits(2012, 1000, 100_000) });

  const s = { paid: 1_000_000, ad: 200_000, video: 300_000 };
  const sea16 = albumSeaUnits(2016, s), sea18 = albumSeaUnits(2018, s), sea20 = albumSeaUnits(2020, s), sea25 = albumSeaUnits(2025, s), sea26 = albumSeaUnits(2026, s), sea27 = albumSeaUnits(2027, s);
  check('专辑 SEA 年代权重：2014–2017 付费+广告 /1500；2018–2019 付费 /1250 + 广告 /3750（视频不计）；2020–2025 付费 /1250 +（广告+官方视频）/3750（视频计入）；2026 付费 /1000 + 广告 /2500（YouTube 暂停、视频不计）；2027 付费 /1000 +（广告+视频）/1500',
    near(sea16, 1_200_000 / 1500) && near(sea18, 1_000_000 / 1250 + 200_000 / 3750) && near(sea20, 1_000_000 / 1250 + 500_000 / 3750)
    && sea20 === sea25 && near(sea26, 1_000_000 / 1000 + 200_000 / 2500) && near(sea27, 1_000_000 / 1000 + 500_000 / 1500)
    && albumSeaUnits(2014, s) === sea16 && albumSeaUnits(2015, s) === sea16,
    { sea16, sea18: +sea18.toFixed(2), sea20: +sea20.toFixed(2), sea25: +sea25.toFixed(2), sea26: +sea26.toFixed(2), sea27: +sea27.toFixed(2) });
  check('2020–2025 起官方视频流计入专辑 SEA（旧实现 2020–2023 漏计）：同播放量下 2020 视频计入后 SEA 高于 2018（仅视频不计时）',
    sea20 > sea18 + 50_000 / 3750 && albumSeaUnits(2013, s) === 0,
    { sea18: +sea18.toFixed(2), sea20: +sea20.toFixed(2), diff: +(sea20 - sea18).toFixed(2) });

  const cc = computeAlbumChart(2022, 100_000, 50_000, { paid: 1_000_000, ad: 200_000, video: 300_000, weighted: 0 }, { paid: 0, ad: 0, video: 0, programmed: 0, total: 0, weighted: 0 }, 1);
  check('computeAlbumChart 2022：纯销量 10 万 + TEA（5 万数字单曲/10 = 5000 张）+ SEA（含视频）= 消费量；旧版把视频漏掉会少 80 张',
    near(cc.tea, 5000) && near(cc.sea, 1_000_000 / 1250 + 500_000 / 3750) && near(cc.chartUnits, 100_000 + 5000 + cc.sea),
    { tea: cc.tea, sea: +cc.sea.toFixed(2), chartUnits: +cc.chartUnits.toFixed(2) });
}

/* ============================== 2) 端到端 2020 单曲：等效销量 = 纯销量 + 点播音频流/150；海外地区同步折算；到上限归零 ============================== */
let rel2020: Release | undefined; let d2020: GameState | undefined;
{
  const { d, a } = mkWorld(2020, 10021); d2020 = d;
  const pr = createProjectAction(d, { artistId: a.id, type: 'single', genre: 'pop', theme: '爱情', producerId: d.producers[0].id, studioTier: 2, ghostWriter: false, approach: 'polish', trackCount: 1, explicitPlan: 'clean', autoRelease: false } as any);
  const proj = d.projects.find((p) => p.id === pr.projectId)!;
  for (let i = 0; i < 24 && proj.status === 'recording'; i++) advanceWeek(d);
  const rs = releaseSingleAction(d, proj.id, proj.tracks[0].id, {} as any);
  const rel = rs.releaseId ? d.releases.find((r) => r.id === rs.releaseId) : undefined;
  rel2020 = rel;
  check('2020 单曲发行成立（全面首发 + 数字/彩胶）', rs.ok && !!rel && rel.salesPlan === 'wide' && rel.launched === false, { ok: rs.ok, err: rs.error, plan: rel?.salesPlan });
  const weeks: WeekSnap[] = [];
  if (rel) {
    for (let w = 0; w < 40 && weeks.length < 16; w++) {
      const prev = rel.lastMetricsAbsWeek;
      advanceWeek(d);
      if (rel.lastMetricsAbsWeek != null && rel.lastMetricsAbsWeek !== prev) weeks.push(snap(rel.metrics));
    }
    const first = weeks[0];
    const sumUnits = weeks.reduce((t, x) => t + x.units, 0);
    const sumEq = weeks.reduce((t, x) => t + x.eq, 0);
    const sumStreams = weeks.reduce((t, x) => t + x.streamsTotal, 0);
    const eachOk = weeks.every((x) => x.eq >= x.units - 1e-6 && near(x.eq, singleEquivalentUnits(2020, x.units, x.streamsPaid + x.streamsAd), 1e-4) && near(x.overseasEq, x.regions.reduce((t, r) => t + r.eq, 0), 1e-3));
    check('2020 单曲每周：等效销量 = 纯销量 + (付费+广告)/150（不含被动/视频）；海外等效 = 各地区等效之和且 ≥ 海外纯销量',
      !!first && weeks.length >= 8 && first.units > 0 && first.streamsPaid + first.streamsAd > 0 && first.eq > first.units
      && first.overseasEq > first.overseasUnits && first.regions.length === 6 && first.regions.every((r) => r.eq >= r.units && r.streams > 0)
      && eachOk,
      { weeks: weeks.length, w1: first ? { units: Math.round(first.units), eq: Math.round(first.eq), audioStreams: Math.round(first.streamsPaid + first.streamsAd), ovUnits: Math.round(first.overseasUnits), ovEq: Math.round(first.overseasEq), regions: first.regions.map((r) => `${r.id}:${Math.round(r.units)}→${Math.round(r.eq)}`), eachOk } : null });
    check('2020 单曲累计：totalPureUnits = 各周纯销量之和；totalUnits（累计等效）= 各周等效之和（未被上限截断）；history 记录 equivalentUnits；等效显著高于纯销量',
      near(rel.totalPureUnits ?? -1, sumUnits, 1e-3) && near(rel.totalUnits, sumEq, 1e-2) && rel.totalUnits > rel.totalPureUnits! * 2
      && rel.history.slice(-weeks.length).every((h) => (h.equivalentUnits ?? 0) >= (h.units ?? 0) - 1e-6)
      && rel.history.slice(-weeks.length).some((h) => (h.equivalentUnits ?? 0) > (h.units ?? 0) + 1),
      { totalPure: Math.round(rel.totalPureUnits ?? 0), totalEq: Math.round(rel.totalUnits), sumUnits: Math.round(sumUnits), sumEq: Math.round(sumEq), totalStreams: Math.round(sumStreams), histTail: rel.history.slice(-3).map((h) => ({ u: Math.round(h.units), eq: Math.round(h.equivalentUnits ?? 0), st: Math.round(h.streamsTotal) })) });
    // 各地区累计 = 各周等效之和（未触顶）
    const regCumOk = first.regions.every((r) => near(rel.regionCumUnits?.[r.id] ?? -1, weeks.reduce((t, x) => t + (x.regions.find((q) => q.id === r.id)?.eq ?? 0), 0), 1e-2));
    check('2020 单曲海外各地区累计 regionCumUnits = 各周等效销量之和（与周五等效同步折算）；regionWeekly 同时记录纯销量与等效销量', regCumOk && !!rel.regionWeekly?.equivalentUnits && !!rel.regionWeekly?.units && Object.keys(rel.regionWeekly.equivalentUnits).length === 6, { cum: rel.regionCumUnits, weeklyEq: rel.regionWeekly?.equivalentUnits });
  }
}

/* ============================== 3) 端到端 2022 专辑：等效销量 = 纯销量 + TEA + SEA；累计按等效 ============================== */
let rel2022Album: Release | undefined; let d2022: GameState | undefined;
{
  const { d, a } = mkWorld(2022, 10022); d2022 = d;
  const pr = createProjectAction(d, { artistId: a.id, type: 'album', genre: 'pop', theme: '爱情', producerId: d.producers[0].id, studioTier: 2, ghostWriter: false, approach: 'polish', trackCount: 10, explicitPlan: 'clean', autoRelease: false } as any);
  const proj = d.projects.find((p) => p.id === pr.projectId)!;
  for (let i = 0; i < 90 && proj.status === 'recording'; i++) advanceWeek(d);
  const ra = releaseAlbumAction(d, proj.id, {} as any);
  const rel = ra.releaseId ? d.releases.find((r) => r.id === ra.releaseId) : undefined;
  rel2022Album = rel;
  check('2022 专辑发行成立', ra.ok && !!rel, { ok: ra.ok, err: ra.error });
  const weeks: WeekSnap[] = [];
  if (rel) {
    for (let w = 0; w < 60 && weeks.length < 14; w++) {
      const prev = rel.lastMetricsAbsWeek;
      advanceWeek(d);
      if (rel.lastMetricsAbsWeek != null && rel.lastMetricsAbsWeek !== prev) weeks.push(snap(rel.metrics));
    }
    const sumUnits = weeks.reduce((t, x) => t + x.units, 0);
    const sumEq = weeks.reduce((t, x) => t + x.eq, 0);
    const wOk = weeks.every((x) => near(x.eq, x.units + x.tea + x.sea, 1e-4) && near(x.chartUnits, x.eq, 1e-4) && x.eq >= x.units - 1e-6);
    const someSea = weeks.some((x) => x.sea > 0) && weeks.some((x) => x.streamsVideo > 0);
    check('2022 专辑每周：等效销量 = 纯销量 + TEA + SEA（无俱乐部时等于榜单消费量）；SEA > 0 且 2022 计入官方视频流（视频流 > 0；无同企划打单曲时 TEA 可为 0）',
      weeks.length >= 8 && wOk && someSea && weeks.some((x) => x.eq > x.units + 100),
      { weeks: weeks.length, wOk, someSea, sample: weeks.slice(0, 2).map((x) => ({ u: Math.round(x.units), tea: Math.round(x.tea), sea: Math.round(x.sea), eq: Math.round(x.eq), chart: Math.round(x.chartUnits), video: Math.round(x.streamsVideo) })) });
    check('2022 专辑累计：totalUnits（等效） = 各周等效之和 > totalPureUnits（纯销量）；history 记录等效销量',
      near(rel.totalPureUnits ?? -1, sumUnits, 1e-3) && near(rel.totalUnits, sumEq, 1e-2) && rel.totalUnits > rel.totalPureUnits! * 1.05
      && rel.history.slice(-weeks.length).every((h) => (h.equivalentUnits ?? 0) >= (h.units ?? 0) - 1e-6),
      { totalPure: Math.round(rel.totalPureUnits ?? 0), totalEq: Math.round(rel.totalUnits), sumUnits: Math.round(sumUnits), sumEq: Math.round(sumEq) });
  }
}

/* ============================== 4) 电台时代（2000）手动 CD 单曲：纯销量口径、不出现千万、接近/达到上限自然渐近衰减 ============================== */
let rel2000: Release | undefined; let d2000: GameState | undefined;
{
  const { d, a } = mkWorld(2000, 10020); d2000 = d;
  const pr = createProjectAction(d, { artistId: a.id, type: 'single', genre: 'pop', theme: '爱情', producerId: d.producers[0].id, studioTier: 2, ghostWriter: false, approach: 'polish', trackCount: 1, explicitPlan: 'clean', autoRelease: false } as any);
  const proj = d.projects.find((p) => p.id === pr.projectId)!;
  for (let i = 0; i < 24 && proj.status === 'recording'; i++) advanceWeek(d);
  const rs = releaseSingleAction(d, proj.id, proj.tracks[0].id, { salesPlan: 'wide', formats: ['cdsingle'] } as any);
  const rel = rs.releaseId ? d.releases.find((r) => r.id === rs.releaseId) : undefined;
  rel2000 = rel;
  const weeks: WeekSnap[] = [];
  if (rel) {
    for (let w = 0; w < 30 && weeks.length < 12; w++) {
      const prev = rel.lastMetricsAbsWeek;
      advanceWeek(d);
      if (rel.lastMetricsAbsWeek != null && rel.lastMetricsAbsWeek !== prev) weeks.push(snap(rel.metrics));
    }
  }
  const cap = regionSalesCap('us', 'single', 2000);
  check('2000 电台时代手动 CD 单曲：成功发售并产生纯销量；等效销量 = 纯销量（2013 前不计流媒体）；累计远低于上限（不会出现百万/千万实体单曲自动量产）',
    rs.ok && !!rel && rel.salesPlan === 'wide' && rel.formats.join(',') === 'cdsingle' && weeks.length >= 6 && weeks[0].units > 0
    && weeks.every((x) => x.eq === x.units && x.streamsTotal === 0) && rel!.totalUnits === rel!.totalPureUnits
    && rel!.totalUnits < cap * 0.9 && rel!.totalUnits < 1_000_000 && cap === 900_000,
    { ok: rs.ok, cap, total: Math.round(rel?.totalUnits ?? 0), pure: Math.round(rel?.totalPureUnits ?? 0), w1: Math.round(weeks[0]?.units ?? 0) });

  // 接近/达到名义上限：温和自然饱和——周销量只平滑放缓（不会从 85% 直坠到 45% 腰斩），仍持续产生自然长尾
  if (rel) {
    const firstUnits = weeks[0]?.units ?? 1;
    // 90% 名义上限：软饱和系数约 0.712
    rel.totalUnits = cap * 0.9;
    rel.regionCumUnits = Object.fromEntries(['uk', 'europe', 'japan', 'korea', 'latam', 'anz'].map((rid) => [rid, regionSalesCap(rid, 'single', 2000) * 0.9]));
    let prevAbs = rel.lastMetricsAbsWeek;
    advanceWeek(d);
    const p90 = rel.lastMetricsAbsWeek != null && rel.lastMetricsAbsWeek !== prevAbs;
    const m90 = snap(rel.metrics);
    const total90 = rel.totalUnits;
    // 名义上限 100%：软饱和系数 0.657（仅比 90% 时低 7.7%）——相比上一周不应腰斩，仍保留自然销量
    rel.totalUnits = cap;
    rel.regionCumUnits = Object.fromEntries(['uk', 'europe', 'japan', 'korea', 'latam', 'anz'].map((rid) => [rid, regionSalesCap(rid, 'single', 2000)]));
    prevAbs = rel.lastMetricsAbsWeek;
    advanceWeek(d);
    const p100 = rel.lastMetricsAbsWeek != null && rel.lastMetricsAbsWeek !== prevAbs;
    const m = rel.metrics;
    check('2000 单曲 90% 名义上限：周销 >0 且已低于首周（温和放缓）；达到 100% 名义上限：周销仍 >0，相比 90% 周降幅温和（> 上一周 55%，不腰斩、不硬停归零），累计 = 名义上限 + 当周销量（无硬 clamp）；各海外市场同样 >0 继续自然销售',
      p90 && m90.units > 0 && m90.units < firstUnits && near(total90, cap * 0.9 + m90.units, 1e-4)
      && p100 && (m.units ?? 0) > 0 && (m.units ?? 0) > m90.units * 0.55 && (m.units ?? 0) < m90.units * 1.05 && rel.totalUnits > cap && near(rel.totalUnits, cap + (m.units ?? 0), 1e-3)
      && (m.regions ?? []).every((r: any) => (r.units ?? 0) > 0 && (r.units ?? 0) < regionSalesCap(r.id, 'single', 2000) * 0.05)
      && rel.metrics.units === rel.metrics.equivalentUnits,
      { cap, firstUnits: Math.round(firstUnits), w90: Math.round(m90.units), total90: Math.round(total90), w100: Math.round(m.units ?? 0), ratio100_90: +((m.units ?? 0) / Math.max(1, m90.units)).toFixed(3), total100: Math.round(rel.totalUnits), regions100: (m.regions ?? []).map((r: any) => `${r.id}:${Math.round(r.units ?? 0)}`) });
  }
}

/* ============================== 5) 2020 流媒体单曲接近/达到名义上限：温和饱和（不腰斩/不硬停） ============================== */
if (rel2020 && d2020) {
  const rel = rel2020; const d = d2020;
  const cap = regionSalesCap('us', 'single', 2020);
  const prevUnits = rel.metrics.units ?? 0, prevEq = rel.metrics.equivalentUnits ?? 0, prevStreams = rel.metrics.streamsTotal ?? 0;
  rel.totalUnits = cap * 0.9;
  rel.regionCumUnits = Object.fromEntries(['uk', 'europe', 'japan', 'korea', 'latam', 'anz'].map((rid) => [rid, regionSalesCap(rid, 'single', 2020) * 0.9]));
  let prevAbs = rel.lastMetricsAbsWeek;
  advanceWeek(d);
  const p90 = rel.lastMetricsAbsWeek != null && rel.lastMetricsAbsWeek !== prevAbs;
  const m90 = snap(rel.metrics);
  rel.totalUnits = cap;
  rel.regionCumUnits = Object.fromEntries(['uk', 'europe', 'japan', 'korea', 'latam', 'anz'].map((rid) => [rid, regionSalesCap(rid, 'single', 2020)]));
  prevAbs = rel.lastMetricsAbsWeek;
  advanceWeek(d);
  const processed = rel.lastMetricsAbsWeek != null && rel.lastMetricsAbsWeek !== prevAbs;
  const m = rel.metrics;
  check('流媒体时代单曲达到名义等效销量上限（2020 美国 2200 万 / 各海外上限）：90% 与 100% 时纯销/流媒/等效仍为自然减缓的销量（>0），100% 相比 90% 不腰斩（> 上一周 55%），也比未受饱和时缓降；累计 = 名义上限 + 当周等效（不硬停、不 clamp 截断），history 同步记录；各海外市场同样 >0 继续销售',
    p90 && m90.units > 0 && m90.eq > 0 && m90.eq < prevEq * 0.95 && m90.eq > prevEq * 0.25
    && processed && (m.units ?? 0) > 0 && (m.streamsTotal ?? 0) > 0 && (m.equivalentUnits ?? 0) > 0
    && (m.equivalentUnits ?? 0) > m90.eq * 0.55 && (m.equivalentUnits ?? 0) < m90.eq * 1.05
    && (m.streamsTotal ?? 0) > prevStreams * 0.25 && (m.streamsTotal ?? 0) < prevStreams * 0.95
    && near(rel.totalUnits, cap + (m.equivalentUnits ?? 0), 1e-2)
    && (m.regions ?? []).every((r: any) => (r.units ?? 0) > 0 && (r.equivalentUnits ?? 0) > 0)
    && near(rel.history[rel.history.length - 1].equivalentUnits ?? -1, m.equivalentUnits ?? 0, 1e-6)
    && near(m.equivalentUnits, singleEquivalentUnits(2020, m.units, (m.streamsPaid ?? 0) + (m.streamsAd ?? 0)), 1e-4),
    { processed, prevUnits: Math.round(prevUnits), prevEq: Math.round(prevEq), prevStreams: Math.round(prevStreams), w90eq: Math.round(m90.eq), units: Math.round(m.units ?? 0), streams: Math.round(m.streamsTotal ?? 0), eq: Math.round(m.equivalentUnits ?? 0), ratio100_90: +((m.equivalentUnits ?? 0) / Math.max(1, m90.eq)).toFixed(3), cap, usTotal: Math.round(rel.totalUnits) });
}

/* ============================== 6) 2022 专辑达到名义上限：温和饱和（纯销量/SEA 不腰斩、不归零） ============================== */
if (rel2022Album && d2022) {
  const rel = rel2022Album; const d = d2022;
  const cap = regionSalesCap('us', 'album', rel.releaseYear ?? 2022);
  const prevUnits = rel.metrics.units ?? 0, prevEq = rel.metrics.equivalentUnits ?? 0;
  rel.totalUnits = cap;
  rel.regionCumUnits = Object.fromEntries(['uk', 'europe', 'japan', 'korea', 'latam', 'anz'].map((rid) => [rid, regionSalesCap(rid, 'album', rel.releaseYear ?? 2022)]));
  const prevAbs = rel.lastMetricsAbsWeek;
  advanceWeek(d);
  const processed = rel.lastMetricsAbsWeek != null && rel.lastMetricsAbsWeek !== prevAbs;
  const m = rel.metrics;
  check('流媒体时代专辑达到名义等效销量上限（2022 美国约 1333 万）：纯销量、SEA 与等效销量仍为自然减缓的销量（>0 且相比未饱和前期保留 35%–95%，不腰斩/不归零）；累计 = 名义上限 + 当周等效',
    processed && (m.units ?? 0) > 0 && (m.sea ?? 0) > 0 && (m.equivalentUnits ?? 0) > 0
    && (m.equivalentUnits ?? 0) > prevEq * 0.35 && (m.equivalentUnits ?? 0) < prevEq * 0.95
    && near(rel.totalUnits, cap + (m.equivalentUnits ?? 0), 1e-2),
    { processed, prevUnits: Math.round(prevUnits), prevEq: Math.round(prevEq), units: Math.round(m.units ?? 0), sea: Math.round(m.sea ?? 0), eq: Math.round(m.equivalentUnits ?? 0), ratio: +((m.equivalentUnits ?? 0) / Math.max(1, prevEq)).toFixed(3), cap, year: rel.releaseYear, usTotal: Math.round(rel.totalUnits) });
}

/* ============================== 7) 海外地区独立上限 + 旧存档迁移 ============================== */
{
  const d = newGame({ companyName: 'r1002-mig', color: '#333333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 10023 });
  d.releases = [];
  const oldSingle: any = {
    id: 'rel_old_single', kind: 'single', releaseYear: 2020, totalUnits: 100_000, history: [
      { absWeek: 1, year: 2020, week: 1, units: 60_000, streamsTotal: 12_000_000, airplay: 10, revenue: 1, profit: 1, heat: 80 },
      { absWeek: 2, year: 2020, week: 2, units: 40_000, streamsTotal: 6_000_000, airplay: 8, revenue: 1, profit: 1, heat: 70 },
    ],
    regionCumUnits: { japan: 20_000, uk: 10_000 }, regionCumRevenue: {}, launched: false,
  };
  const oldAlbum: any = {
    id: 'rel_old_album', kind: 'album', releaseYear: 2022, totalUnits: 200_000, history: [
      { absWeek: 3, year: 2022, week: 3, units: 100_000, clubUnits: 10_000, points: 100_000, streamsTotal: 30_000_000, airplay: 0, revenue: 1, profit: 1, heat: 80 },
    ],
    regionCumUnits: { japan: 30_000 }, regionCumRevenue: {}, launched: false,
  };
  d.releases.push(oldSingle, oldAlbum);
  d.label.totalUnits = 0;
  healStuckProjects(d);
  const s = d.releases.find((r) => r.id === 'rel_old_single')!;
  const a = d.releases.find((r) => r.id === 'rel_old_album')!;
  const mix20 = streamMixFor(2020);
  const expSinglePure = 100_000;
  // 旧存档 totalUnits=10 万（纯销量）；迁移补上历史音频流折算增量（单曲等效 - 纯销量），不重复计纯销量
  const expSingleEq = 100_000
    + (singleEquivalentUnits(2020, 60_000, 12_000_000 * (mix20.paid + mix20.ad)) - 60_000)
    + (singleEquivalentUnits(2020, 40_000, 6_000_000 * (mix20.paid + mix20.ad)) - 40_000);
  // 旧专辑周记录：units 10 万含俱乐部 1 万、points 10 万（榜单消费量）→ 等效近似 = max(units, points) + club = 11 万 → 补增量 1 万；旧 totalUnits 20 万 → 21 万
  const albumBase = 210_000;
  check('旧存档迁移（单曲 2020）：补 totalPureUnits = 历史纯销量之和；totalUnits 由纯销量 10 万补上历史音频流折算（按当年流媒体构成与 150 流=1）；海外累计按比例同步放大并封顶',
    s.totalPureUnits === expSinglePure && near(s.totalUnits, expSingleEq, 1) && s.totalUnits > 100_000
    && near((s.regionCumUnits!.japan ?? 0) / 20_000, s.totalUnits / 100_000, 0.001) && (s.regionCumUnits!.japan ?? 0) <= regionSalesCap('japan', 'single', 2020),
    { pure: s.totalPureUnits, total: Math.round(s.totalUnits), expEq: Math.round(expSingleEq), jp: Math.round(s.regionCumUnits?.japan ?? 0) });
  check('旧存档迁移（专辑 2022）：补 totalPureUnits；等效销量按旧周消费量/纯销量 + 俱乐部补算（不重复计、不变 NaN）；label.totalUnits 取全球累计',
    a.totalPureUnits === 100_000 && near(a.totalUnits, albumBase, 1) && near(a.regionCumUnits!.japan ?? 0, 30_000 * (albumBase / 200_000), 1)
    && Number.isFinite(d.label.totalUnits) && d.label.totalUnits >= s.totalUnits + (s.regionCumUnits?.japan ?? 0) + (s.regionCumUnits?.uk ?? 0),
    { pure: a.totalPureUnits, total: Math.round(a.totalUnits), jp: Math.round(a.regionCumUnits?.japan ?? 0), label: Math.round(d.label.totalUnits) });

  // 海外单市场独立触顶：美国仍有销量，仅日本归零
  const d2 = newGame({ companyName: 'r1002-regcap', color: '#333333', logo: 0, startYear: 1998, difficulty: 'sandbox', seed: 10024 });
  const jpCap = regionSalesCap('japan', 'album', 1998);
  d2.releases.push({ id: 'rel_regcap', kind: 'album', releaseYear: 1998, totalUnits: 1_000_000, regionCumUnits: { japan: jpCap, uk: 0, europe: 0, korea: 0, latam: 0, anz: 0 }, regionCumRevenue: {}, launched: false, history: [] } as any);
  check('海外各市场独立上限：日本 1998 专辑上限 860 万（非美上限 2500 万），clampRegionCumUnits 按市场/发行年分别封顶（旧存档修复）；温和自然饱和 0.5→0.900、0.9→0.712、1.0→0.657、1.2→0.349、1.5→0.097、2.0→0（2× 为绝对上限）',
    jpCap === 8_600_000 && regionSalesCap('us', 'album', 1998) === 25_000_000 && clampRegionCumUnits(9_999_999, 'japan', 'album', 1998) === jpCap
    && near(regionCapSaturation(jpCap * 0.5, jpCap), 0.9003, 0.002) && near(regionCapSaturation(jpCap * 0.9, jpCap), 0.7116, 0.002)
    && near(regionCapSaturation(jpCap, jpCap), 0.657, 0.002) && near(regionCapSaturation(jpCap * 1.2, jpCap), 0.349, 0.003)
    && near(regionCapSaturation(jpCap * 1.5, jpCap), 0.097, 0.003) && regionCapSaturation(jpCap * 2, jpCap) === 0
    && regionCapSaturation(jpCap * 0.5, jpCap) > regionCapSaturation(jpCap * 0.9, jpCap) && regionCapSaturation(jpCap * 0.9, jpCap) > regionCapSaturation(jpCap, jpCap) && regionCapSaturation(jpCap, jpCap) > regionCapSaturation(jpCap * 1.2, jpCap),
    { jpCap, usCap: regionSalesCap('us', 'album', 1998), sat50: +regionCapSaturation(jpCap * 0.5, jpCap).toFixed(4), sat90: +regionCapSaturation(jpCap * 0.9, jpCap).toFixed(4), sat100: +regionCapSaturation(jpCap, jpCap).toFixed(4), sat120: +regionCapSaturation(jpCap * 1.2, jpCap).toFixed(4), sat150: +regionCapSaturation(jpCap * 1.5, jpCap).toFixed(4), sat200: regionCapSaturation(jpCap * 2, jpCap) });
}

/* ============================== 9) r100.2 修订：各地区各年代真实曲线形状 / 电台时代海外需求 / 流媒体时代纯专辑 ============================== */
{
  // 单曲地区周龄形状（相对美国基准，发行首周 = 1）
  const allOneWk0 = ['us', 'uk', 'europe', 'japan', 'korea', 'latam', 'anz'].every((r) => Math.abs(singleRegionShapeRatio(r, 1995, 0) - 1) < 1e-9 && Math.abs(singleRegionShapeRatio(r, 2020, 0) - 1) < 1e-9);
  const jp98w2 = singleRegionShapeRatio('japan', 1998, 2), jp98w13 = singleRegionShapeRatio('japan', 1998, 13);
  const uk98w13 = singleRegionShapeRatio('uk', 1998, 13), eu98w13 = singleRegionShapeRatio('europe', 1998, 13);
  const jp20w2 = singleRegionShapeRatio('japan', 2020, 2), kr20w2 = singleRegionShapeRatio('korea', 2020, 2);
  const lat20w26 = singleRegionShapeRatio('latam', 2020, 26), anz20w13 = singleRegionShapeRatio('anz', 2020, 13);
  check('单曲地区曲线形状：首周=1；日本实体单曲高度首周化（1998 W3 约 0.60、W13 约 0.28，远短于美国）；英国/欧洲长跑（1998 W13 > 1.13 / > 1.2）；日本流媒体比实体略缓；韩国流媒体首周化（2020 W3 < 0.8）；拉美/澳新流媒体长尾 > 1',
    allOneWk0 && Math.abs(jp98w2 - 0.6) < 0.02 && Math.abs(jp98w13 - 0.28) < 0.02 && jp98w13 < 0.4
    && uk98w13 > 1.13 && eu98w13 > 1.2 && eu98w13 > uk98w13
    && jp20w2 > jp98w2 && kr20w2 < 0.8 && lat20w26 > 1.1 && anz20w13 > 1.05,
    { jp98w2, jp98w13, uk98w13, eu98w13, jp20w2, kr20w2, lat20w26, anz20w13 });
  // 1999–2004 电台时代本地需求倍率：抵消美国实体单曲低谷，让英/欧/日实体单曲市场保持正常；2005 起回归 1
  const uk02 = regionSingleRadioEraMult('uk', 2002), eu02 = regionSingleRadioEraMult('europe', 2002), jp04 = regionSingleRadioEraMult('japan', 2004), lat02 = regionSingleRadioEraMult('latam', 2002);
  const y2005 = ['uk', 'europe', 'japan', 'latam', 'anz', 'korea'].every((r) => regionSingleRadioEraMult(r, 2005) === 1 && regionSingleRadioEraMult(r, 2010) === 1);
  check('电台时代海外实体单曲本地需求倍率：英国 2002 >5、欧洲 2002 >3、日本 2004 >3、拉美 2002 >2；美国始终 1；2005 起所有市场回归 1（数字下载统一由 REF_SALES 驱动）',
    uk02 > 5 && eu02 > 3 && jp04 > 3 && lat02 > 2 && regionSingleRadioEraMult('us', 2002) === 1 && y2005,
    { uk02: +uk02.toFixed(2), eu02: +eu02.toFixed(2), jp04: +jp04.toFixed(2), lat02: +lat02.toFixed(2) });
  // 2013+ 纯专辑萎缩/地区分化曲线
  const usP13 = usAlbumPureEraMult(2013), usP20 = usAlbumPureEraMult(2020), usP25 = usAlbumPureEraMult(2025);
  const ukP20 = regionAlbumEraMult('uk', 2020), jpP20 = regionAlbumEraMult('japan', 2020), krP20 = regionAlbumEraMult('korea', 2020), latP20 = regionAlbumEraMult('latam', 2020);
  check('流媒体时代纯专辑地区分化：美区 2012=1 → 2020 约 1.7 → 2025 约 1.9（首周化后量级校准）；日本实体盘坚挺（2020 > 英/欧）、韩国实体复兴（2018 后上升）、拉美偏低；2012 前均为 1',
    Math.abs(usAlbumPureEraMult(2012) - 1) < 1e-9 && usP13 > 1 && usP20 > 1.5 && usP25 > 1.8
    && jpP20 > 3 && ukP20 > 2 && krP20 > 5 && latP20 > 1 && latP20 < ukP20 && regionAlbumEraMult('uk', 2012) === 1,
    { usP13, usP20, usP25, ukP20, jpP20, krP20, latP20 });
}

console.log(`\n==== r100.2 销量写实（等效销量 / 地区上限 / 迁移）结果：${oks} PASS / ${fails} FAIL ====`);
if (fails > 0) process.exit(1);
