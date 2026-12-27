/* r1025 全年代探针：1958–2026 逐年输出参考量级、电台/销量/流媒体点数结构、默认单曲格式、Top 流派、模拟榜 #1 水平。
 * 跑法：node scripts/quicktest-run.mjs probe1025all [--weeks=26] [--json=path]
 */
import { writeFileSync } from 'fs';
import { newGame, advanceWeek } from '../src/game/sim';
import { refsFor, refPointScale, annualMarketVariation, buildPointsBreakdown, suggestFormats, streamMixFor } from '../src/game/eras';
import { defaultSingleSalesPlan } from '../src/game/releases';
import { trendingGenres, genreName } from '../src/game/genres';
import { SCENE_MARKETS } from '../src/game/localscene';

const k = (v: number) => (v >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : v >= 1000 ? (v / 1e3).toFixed(1) + 'k' : Math.round(v).toString());
const med = (a: number[]) => { if (!a.length) return 0; const s = [...a].sort((x, v) => x - v); return s[Math.floor(s.length / 2)]; };
const arg = (n: string) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3);
const weeks = Number(arg('weeks') ?? 26);
const jsonPath = arg('json');
const years: number[] = [];
for (let y = 1958; y <= 2026; y++) years.push(y);

const out: any[] = [];
for (const year of years) {
  const refs = refsFor(year);
  const plan = defaultSingleSalesPlan(year, 1);
  const defaults = suggestFormats('single', year);
  const avail = suggestFormats('single', year);
  const mix = streamMixFor(year);
  const refsMetrics: any = {
    units: refs.sales, airplay: refs.airplay, jukebox: 0,
    streamsPaid: refs.streamsRaw * 1e6 * mix.paid, streamsAd: refs.streamsRaw * 1e6 * mix.ad,
    streamsProgrammed: refs.streamsRaw * 1e6 * mix.programmed, streamsVideo: refs.streamsRaw * 1e6 * mix.video,
    streamsTotal: refs.streamsRaw * 1e6, streamsWeighted: refs.streamsWeighted * 1e6,
  };
  const pts = buildPointsBreakdown(refsMetrics, year);
  const byKey = Object.fromEntries(pts.breakdown.map((b) => [b.key, b.share]));
  const streamShare = (byKey.paid ?? 0) + (byKey.ad ?? 0) + (byKey.programmed ?? 0) + (byKey.video ?? 0);
  const genres = trendingGenres(year, 3).map((g) => `${genreName(g.id)} ${Math.round(g.pop * 100)}`);

  const g = newGame({ companyName: 'probe1025all', color: '#333', logo: 0, startYear: year, difficulty: 'normal', seed: 777 });
  const usS: number[] = [], usSpts: number[] = [], usAir: number[] = [], usA: number[] = [];
  const regionSingle: Record<string, number[]> = Object.fromEntries(SCENE_MARKETS.map((m) => [m, []]));
  const regionAlbum: Record<string, number[]> = Object.fromEntries(SCENE_MARKETS.map((m) => [m, []]));
  for (let w = 0; w < weeks; w++) {
    advanceWeek(g);
    if (w < 14) continue;
    const latest: Record<string, any> = {};
    for (const snap of (g.regionCharts ?? [])) latest[`${snap.regionId}:${snap.kind}`] = snap;
    const s = g.charts.lastSingles[0];
    const a = g.charts.lastAlbums[0];
    if (s) {
      usS.push(s.metrics?.equivalentUnits ?? s.metrics?.units ?? 0);
      usSpts.push(s.points ?? 0);
      usAir.push(s.metrics?.airplay ?? 0);
    }
    if (a) usA.push(a.metrics?.chartUnits ?? a.metrics?.equivalentUnits ?? a.metrics?.units ?? 0);
    for (const m of SCENE_MARKETS) {
      const rs = latest[`${m}:single`]?.entries?.[0];
      const ra = latest[`${m}:album`]?.entries?.[0];
      if (rs) regionSingle[m].push(rs.units ?? 0);
      if (ra) regionAlbum[m].push(ra.units ?? 0);
    }
  }

  const regionTop = (arr: number[]) => Math.round(med(arr));

  const row = {
    year,
    refsSales: Math.round(refs.sales),
    refsAirplay: Math.round(refs.airplay),
    refsAlbum: Math.round(refs.album),
    refsStreamsRaw: Math.round(refs.streamsRaw),
    refsPointScale: Math.round(refPointScale(year)),
    pointShare: { sales: +(byKey.sales ?? 0).toFixed(2), airplay: +(byKey.airplay ?? 0).toFixed(2), stream: +streamShare.toFixed(2), jukebox: +(byKey.jukebox ?? 0).toFixed(2) },
    salesVariation: +annualMarketVariation(year, 'single').toFixed(2),
    albumVariation: +annualMarketVariation(year, 'album').toFixed(2),
    singlePlan: plan,
    defaultFormats: defaults,
    availablePhysicalSingle: avail.filter((f) => ['vinyl45', 'cassingle', 'cdsingle', 'vinylSingle'].some((x) => x === f)),
    topGenres: genres,
    sim: {
      singleTopMedUnits: Math.round(med(usS)),
      singleTopMedPoints: Math.round(med(usSpts)),
      singleTopMedAirplay: Math.round(med(usAir)),
      albumTopMedUnits: Math.round(med(usA)),
      singleRegionTopMed: Object.fromEntries(SCENE_MARKETS.map((m) => [m, regionTop(regionSingle[m])])),
      albumRegionTopMed: Object.fromEntries(SCENE_MARKETS.map((m) => [m, regionTop(regionAlbum[m])])),
    },
  };
  out.push(row);
  console.log(`[${year}] 参考销=${k(row.refsSales)} 电台=${k(row.refsAirplay)} 专辑=${k(row.refsAlbum)} 流=${row.refsStreamsRaw}M | 点结构 销 ${(row.pointShare.sales * 100).toFixed(0)}% 电台 ${(row.pointShare.airplay * 100).toFixed(0)}% 流 ${(row.pointShare.stream * 100).toFixed(0)}% | 单曲 ${plan} ${defaults.join('+') || '—'} | Top: ${genres.join(' / ')} | 模拟#1 单 ${k(row.sim.singleTopMedUnits)} 电台 ${k(row.sim.singleTopMedAirplay)} 专 ${k(row.sim.albumTopMedUnits)} | 地区专榜 ${Object.entries(row.sim.albumRegionTopMed).map(([m, v]) => `${m}:${k(v)}`).join(' ')}`);
}
if (jsonPath) writeFileSync(jsonPath, JSON.stringify(out, null, 2));
console.log('\nDONE');
