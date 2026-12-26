/* r100.2 销量写实校准模拟：各年代 × 7 地区（us/uk/europe/japan/korea/latam/anz）单曲 / 专辑每周销量与等效销量。
 * 运行：node scripts/quicktest-run.mjs salescal [--years=1955,1964,...] [--weeks=104] [--json=path]
 * 输出：每个年代/作品类型/地区一行：首周、峰值周、累计纯销量、累计等效销量、市场上限与饱和度。
 * 说明：模拟对象为「强艺人」（知名度 82 / 粉丝 600 万 / 死忠 150 万 / 流行），所有海外地区均发行。 */
import { writeFileSync } from 'fs';
import { newGame, advanceWeek } from '../src/game/sim';
import { createProjectAction, releaseSingleAction, releaseAlbumAction } from '../src/game/actions';
import { regionSalesCap } from '../src/game/global';
import { refsFor } from '../src/game/eras';

const REGION_ORDER = ['us', 'uk', 'europe', 'japan', 'korea', 'latam', 'anz'] as const;
const REGION_LABEL: Record<string, string> = { us: '美国', uk: '英国', europe: '欧洲', japan: '日本', korea: '韩国', latam: '拉美', anz: '澳新' };

const DEFAULT_YEARS = [1955, 1964, 1972, 1984, 1995, 1999, 2002, 2004, 2008, 2012, 2016, 2020, 2025];

function arg(name: string): string | undefined {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : undefined;
}

function mkWorld(year: number, seed: number) {
  const d = newGame({ companyName: 'salescal', color: '#333', logo: 0, startYear: Math.min(2020, year), difficulty: 'sandbox', seed });
  // newGame 开局上限 2020（正常游戏自然推进）：2021+ 年代模拟先把存档时间推进到目标年再签艺人/发片
  if (d.date.year < year) {
    const dy = year - d.date.year;
    d.date.year = year; d.date.absWeek += dy * 52; d.startYear = year; d.accumulators.year = year;
  }
  d.label.cash += 500_000_000;
  const a: any = JSON.parse(JSON.stringify(d.scoutPool[0].artist));
  a.id = 'a_cal'; a.name = '校准歌手'; a.age = 30; a.traits = []; a.conditions = [];
  a.fame = 82; a.fans = 6_000_000; a.diehardFans = 1_500_000; a.publicRep = 72; a.fandomRep = 70; a.buzz = 45; a.radioRep = 72;
  a.happiness = 70; a.loyalty = 70; a.energy = 100; a.stress = 0; a.fatigue = 0; a.radioBanWeeks = 0; a.policy = 'manual'; a.autoProduce = false;
  a.agentId = null; a.tourId = null; a.booking = null; a.leftAbsWeek = undefined; a.genre = 'pop'; a.secondaryGenre = undefined;
  Object.assign(a.stats, { vocal: 88, charm: 90, stage: 88, writing: 84 });
  a.joinedYear = year - 2; a.peakTier = 2; a.statusId = 'breakout';
  a.contract = { ...(a.contract ?? {}), type: 'full360', signedAbsWeek: d.date.absWeek, startYear: year, endAbsWeek: d.date.absWeek + 520, advance: 0, royalty: 0.15, publishingShare: 0.25, bookingShare: 0.2, recouped: 0, totalPaid: 0, totalEarned: 0, albumsRequired: 0, albumsDelivered: 0, albumDeliveryReleaseIds: [], overdueNotified: false };
  d.artists.push(a);
  return { d, a };
}

type RegionStat = { firstPure: number; firstEq: number; peakPure: number; peakWeek: number; wk4Pure: number; wk13Pure: number; wk52Pure: number; totalPure: number; totalEq: number; cap: number; lastPure: number };
const emptyStat = (cap: number): RegionStat => ({ firstPure: 0, firstEq: 0, peakPure: 0, peakWeek: 0, wk4Pure: 0, wk13Pure: 0, wk52Pure: 0, totalPure: 0, totalEq: 0, cap, lastPure: 0 });

function recordWeek(stats: Record<string, RegionStat>, rel: any, weekIdx: number) {
  const m = rel.metrics;
  for (const rid of REGION_ORDER) {
    const rg = rid === 'us' ? null : (m.regions ?? []).find((x: any) => x.id === rid);
    const pure = rid === 'us' ? (m.units ?? 0) : (rg?.units ?? 0);
    const eq = rid === 'us' ? (m.equivalentUnits ?? m.units ?? 0) : (rg?.equivalentUnits ?? rg?.units ?? 0);
    const st = stats[rid];
    if (weekIdx === 0) { st.firstPure = pure; st.firstEq = eq; }
    if (pure > st.peakPure) { st.peakPure = pure; st.peakWeek = weekIdx + 1; }
    if (weekIdx === 3) st.wk4Pure = pure;
    if (weekIdx === 12) st.wk13Pure = pure;
    if (weekIdx === 51) st.wk52Pure = pure;
    st.totalPure += pure; st.totalEq += eq; st.lastPure = pure;
  }
}

function runSingle(year: number, weeks: number, explicitFormats?: string[]) {
  const { d, a } = mkWorld(year, 9000 + year);
  const pr = createProjectAction(d, { artistId: a.id, type: 'single', genre: 'pop', theme: '爱情', producerId: d.producers[0].id, studioTier: 2, ghostWriter: false, approach: 'polish', trackCount: 1, explicitPlan: 'clean', autoRelease: false } as any);
  const proj = d.projects.find((p) => p.id === pr.projectId)!;
  for (let i = 0; i < 24 && proj.status === 'recording'; i++) advanceWeek(d);
  const cfg: any = {};
  if (explicitFormats) { cfg.salesPlan = 'wide'; cfg.formats = explicitFormats; }
  // 1999–2004 默认 withheld；模拟玩家手动选择实体/数字单曲的情况（显式 wide + 手动格式）
  if (year >= 1999 && year <= 2004 && !explicitFormats) explicitFormats = year <= 2003 ? ['cdsingle'] : ['digitalSingle'];
  if (explicitFormats) { cfg.salesPlan = 'wide'; cfg.formats = explicitFormats; }
  const rs = releaseSingleAction(d, proj.id, proj.tracks[0].id, cfg);
  const rel = rs.releaseId ? d.releases.find((r) => r.id === rs.releaseId) : undefined;
  const caps: Record<string, number> = {};
  for (const rid of REGION_ORDER) caps[rid] = regionSalesCap(rid, 'single', year);
  const stats: Record<string, RegionStat> = Object.fromEntries(REGION_ORDER.map((rid) => [rid, emptyStat(caps[rid])]));
  let processed = 0;
  for (let w = 0; w < weeks && rel; w++) {
    const prevLast = rel.lastMetricsAbsWeek;
    advanceWeek(d);
    if (rel.launched && rel.lastMetricsAbsWeek != null && rel.lastMetricsAbsWeek !== prevLast) { recordWeek(stats, rel, processed); processed++; }
  }
  return { ok: rs.ok, error: rs.error, stats, plan: rel?.salesPlan, formats: rel?.formats ?? [], processed, pure: rel?.totalPureUnits ?? 0, eq: rel?.totalUnits ?? 0 };
}

function runAlbum(year: number, weeks: number) {
  const { d, a } = mkWorld(year, 9500 + year);
  const pr = createProjectAction(d, { artistId: a.id, type: 'album', genre: 'pop', theme: '爱情', producerId: d.producers[0].id, studioTier: 2, ghostWriter: false, approach: 'polish', trackCount: 10, explicitPlan: 'clean', autoRelease: false } as any);
  const proj = d.projects.find((p) => p.id === pr.projectId)!;
  for (let i = 0; i < 90 && proj.status === 'recording'; i++) advanceWeek(d);
  const ra = releaseAlbumAction(d, proj.id, {} as any);
  const rel = ra.releaseId ? d.releases.find((r) => r.id === ra.releaseId) : undefined;
  const caps: Record<string, number> = {};
  for (const rid of REGION_ORDER) caps[rid] = regionSalesCap(rid, 'album', year);
  const stats: Record<string, RegionStat> = Object.fromEntries(REGION_ORDER.map((rid) => [rid, emptyStat(caps[rid])]));
  let processed = 0;
  for (let w = 0; w < weeks && rel; w++) {
    const prevLast = rel.lastMetricsAbsWeek;
    advanceWeek(d);
    if (rel.launched && rel.lastMetricsAbsWeek != null && rel.lastMetricsAbsWeek !== prevLast) { recordWeek(stats, rel, processed); processed++; }
  }
  return { ok: ra.ok, error: ra.error, stats, processed, pure: rel?.totalPureUnits ?? 0, eq: rel?.totalUnits ?? 0 };
}

const years = (arg('years') ?? DEFAULT_YEARS.join(',')).split(',').map((x) => Number(x)).filter((x) => Number.isFinite(x));
const weeksAlbum = Number(arg('weeks') ?? 156);
const jsonPath = arg('json');
const out: any = { generatedAt: new Date().toISOString(), years: [] };
const fmtM = (n: number) => n >= 1e6 ? `${(n / 1e6).toFixed(2)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(0)}k` : String(Math.round(n));

for (const year of years) {
  const s = runSingle(year, 104);
  const a = runAlbum(year, weeksAlbum);
  const refs = refsFor(year);
  out.years.push({ year, refs, single: s, album: a });
  console.log(`\n================ ${year} 年（refs.sales=${Math.round(refs.sales)} refs.album=${Math.round(refs.album)} refs.streamsRaw=${refs.streamsRaw}M）================`);
  console.log(`单曲 ${s.ok ? 'OK' : 'ERR ' + s.error} · plan=${s.plan} formats=${s.formats.join('+') || '—'} · 处理周=${s.processed} · 美国累计纯=${fmtM(s.pure)} 等效=${fmtM(s.eq)}`);
  for (const rid of REGION_ORDER) {
    const st = s.stats[rid];
    console.log(`  S ${REGION_LABEL[rid].padEnd(2, '　')} 首周纯/等 ${fmtM(st.firstPure)}/${fmtM(st.firstEq)} · 峰周#${st.peakWeek} ${fmtM(st.peakPure)} · W4 ${fmtM(st.wk4Pure)} W13 ${fmtM(st.wk13Pure)} W52 ${fmtM(st.wk52Pure)} · 累计纯 ${fmtM(st.totalPure)} 等效 ${fmtM(st.totalEq)} · cap ${fmtM(st.cap)} (${(st.totalEq / Math.max(1, st.cap) * 100).toFixed(1)}%)`);
  }
  console.log(`专辑 ${a.ok ? 'OK' : 'ERR ' + a.error} · 处理周=${a.processed} · 美国累计纯=${fmtM(a.pure)} 等效=${fmtM(a.eq)}`);
  for (const rid of REGION_ORDER) {
    const st = a.stats[rid];
    console.log(`  A ${REGION_LABEL[rid].padEnd(2, '　')} 首周纯/等 ${fmtM(st.firstPure)}/${fmtM(st.firstEq)} · 峰周#${st.peakWeek} ${fmtM(st.peakPure)} · W4 ${fmtM(st.wk4Pure)} W13 ${fmtM(st.wk13Pure)} W52 ${fmtM(st.wk52Pure)} · 累计纯 ${fmtM(st.totalPure)} 等效 ${fmtM(st.totalEq)} · cap ${fmtM(st.cap)} (${(st.totalEq / Math.max(1, st.cap) * 100).toFixed(1)}%)`);
  }
}
if (jsonPath) { writeFileSync(jsonPath, JSON.stringify(out, null, 2)); console.log(`\nJSON 已写入 ${jsonPath}`); }

/* --assert：按史实锚点核对本次模拟（供每轮数值改动后回归校准用；退出码非 0 表示某年代/地区销量失真） */
if (process.argv.includes('--assert')) {
  const errs: string[] = [];
  const R = ['us', 'uk', 'europe', 'japan', 'korea', 'latam', 'anz'];
  const byYear = new Map<number, any>(out.years.map((y: any) => [y.year, y]));
  const close = (a: number, b: number, eps: number) => Math.abs(a - b) <= eps;
  for (const y of out.years) {
    const yv = y.year;
    for (const kind of ['single', 'album'] as const) {
      const res = y[kind];
      // 整段模拟期都在流媒体折算生效前的年份：等效销量应严格等于纯销量（2012 单曲 / 2012 专辑的 104–156 周窗口会自然跨入 2013/2014，之后按当期规则计入折算）
      const capYearOk = kind === 'single' ? yv <= 2011 : yv <= 2010;
      for (const rid of R) {
        const st = res.stats[rid];
        if (st.totalEq > st.cap + 1) errs.push(`${yv} ${kind} ${rid} 超过市场上限 ${st.totalEq}>${st.cap}`);
        if (capYearOk && !close(st.totalEq, st.totalPure, 1)) errs.push(`${yv} ${kind} ${rid} 纯销年代等效应等于纯销 ${st.totalEq} vs ${st.totalPure}`);
        if (st.peakPure < 0 || st.totalPure < 0 || !Number.isFinite(st.totalEq)) errs.push(`${yv} ${kind} ${rid} 数值异常`);
      }
    }
    // 电台时代物理单曲：全部市场不得出现百万/千万级（1999–2004 手动 CD 单曲需求极低 + 上限极低）
    if (kindIsRadioYear(yv)) {
      const st = y.single.stats;
      if (st.us.totalEq >= 1_000_000) errs.push(`${yv} 电台时代物理单曲美国 ${st.us.totalEq} 过高（应 < 100 万）`);
      if (st.uk.totalEq > 350_000 || st.europe.totalEq > 700_000 || st.japan.totalEq > 500_000) errs.push(`${yv} 电台时代海外实体单曲异常偏高 uk=${st.uk.totalEq} eu=${st.europe.totalEq} jp=${st.japan.totalEq}`);
    }
  }
  // 各年代量级锚点（强艺人 104/156 周累计纯销量 / 等效销量，美国）
  const usS = (yv: number, k: 'totalPure' | 'totalEq') => byYear.get(yv)?.single.stats.us[k] ?? NaN;
  const usA = (yv: number, k: 'totalPure' | 'totalEq') => byYear.get(yv)?.album.stats.us[k] ?? NaN;
  const inRange = (v: number, lo: number, hi: number) => Number.isFinite(v) && v >= lo && v <= hi;
  if (byYear.has(1955)) {
    if (!inRange(usS(1955, 'totalPure'), 0.7e6, 1.8e6)) errs.push(`1955 单曲 ${usS(1955, 'totalPure')}`);
    if (!inRange(usA(1955, 'totalPure'), 0.7e6, 1.8e6)) errs.push(`1955 专辑 ${usA(1955, 'totalPure')}`);
  }
  if (byYear.has(1964)) {
    if (!inRange(usS(1964, 'totalPure'), 1.8e6, 3.5e6)) errs.push(`1964 单曲 ${usS(1964, 'totalPure')}`);
    if (!inRange(usA(1964, 'totalPure'), 1.8e6, 3.5e6)) errs.push(`1964 专辑 ${usA(1964, 'totalPure')}`);
  }
  if (byYear.has(1972)) {
    if (!inRange(usS(1972, 'totalPure'), 1.1e6, 2.2e6)) errs.push(`1972 单曲 ${usS(1972, 'totalPure')}`);
    if (!inRange(usA(1972, 'totalPure'), 2.2e6, 4.5e6)) errs.push(`1972 专辑 ${usA(1972, 'totalPure')}`);
  }
  if (byYear.has(1984)) {
    if (!inRange(usS(1984, 'totalPure'), 0.9e6, 1.9e6)) errs.push(`1984 单曲 ${usS(1984, 'totalPure')}`);
    if (!inRange(usA(1984, 'totalPure'), 3.0e6, 6.0e6)) errs.push(`1984 专辑 ${usA(1984, 'totalPure')}`);
  }
  if (byYear.has(1995)) {
    if (!inRange(usS(1995, 'totalPure'), 1.1e6, 2.1e6)) errs.push(`1995 单曲 ${usS(1995, 'totalPure')}`);
    if (!inRange(usA(1995, 'totalPure'), 3.0e6, 5.5e6)) errs.push(`1995 专辑 ${usA(1995, 'totalPure')}`);
  }
  if (byYear.has(1999)) {
    if (!inRange(usS(1999, 'totalPure'), 0.35e6, 0.95e6)) errs.push(`1999 物理单曲 ${usS(1999, 'totalPure')}`);
    if (!inRange(usA(1999, 'totalPure'), 3.0e6, 5.5e6)) errs.push(`1999 专辑 ${usA(1999, 'totalPure')}`);
    if (!inRange(byYear.get(1999).album.stats.japan.totalPure, 1.2e6, 3.2e6)) errs.push(`1999 日本专辑 ${byYear.get(1999).album.stats.japan.totalPure}`);
  }
  if (byYear.has(2002)) {
    if (!inRange(usS(2002, 'totalPure'), 0.08e6, 0.4e6)) errs.push(`2002 物理单曲 ${usS(2002, 'totalPure')}`);
    if (!inRange(usA(2002, 'totalPure'), 1.6e6, 3.6e6)) errs.push(`2002 专辑 ${usA(2002, 'totalPure')}`);
  }
  if (byYear.has(2004)) {
    if (!inRange(usS(2004, 'totalPure'), 0.03e6, 0.25e6)) errs.push(`2004 单曲 ${usS(2004, 'totalPure')}`);
  }
  if (byYear.has(2008)) {
    if (!inRange(usS(2008, 'totalPure'), 1.8e6, 3.6e6)) errs.push(`2008 单曲 ${usS(2008, 'totalPure')}`);
    if (!inRange(usA(2008, 'totalPure'), 1.8e6, 3.6e6)) errs.push(`2008 专辑 ${usA(2008, 'totalPure')}`);
  }
  if (byYear.has(2012)) {
    if (!inRange(usS(2012, 'totalPure'), 2.4e6, 4.6e6)) errs.push(`2012 单曲 ${usS(2012, 'totalPure')}`);
    if (!inRange(usA(2012, 'totalPure'), 2.8e6, 4.9e6)) errs.push(`2012 专辑 ${usA(2012, 'totalPure')}`);
  }
  for (const yv of [2016, 2020, 2025, 2026]) {
    const y = byYear.get(yv); if (!y) continue;
    if (!inRange(y.single.stats.us.totalPure, 0.05e6, 1.2e6)) errs.push(`${yv} 单曲纯销 ${y.single.stats.us.totalPure}`);
    if (!inRange(y.single.stats.us.totalEq, 1.2e6, 4.0e6)) errs.push(`${yv} 单曲等效 ${y.single.stats.us.totalEq}`);
    if (!(y.single.stats.us.totalEq > y.single.stats.us.totalPure * 1.5)) errs.push(`${yv} 单曲等效未明显高于纯销`);
    if (!inRange(y.album.stats.us.totalPure, 0.5e6, 1.6e6)) errs.push(`${yv} 专辑纯销 ${y.album.stats.us.totalPure}`);
    if (!inRange(y.album.stats.us.totalEq, 1.2e6, 2.4e6)) errs.push(`${yv} 专辑等效 ${y.album.stats.us.totalEq}`);
    if (!(y.album.stats.us.totalEq > y.album.stats.us.totalPure * 1.08)) errs.push(`${yv} 专辑等效未明显高于纯销`);
    const gl = R.reduce((t, r) => t + y.album.stats[r].totalEq, 0);
    const usShare = y.album.stats.us.totalEq / gl;
    if (!(usShare > 0.28 && usShare < 0.58)) errs.push(`${yv} 专辑美国全球份额 ${(usShare * 100).toFixed(1)}% 失真`);
  }
  if (errs.length) { console.error('\n❌ salescal --assert 失败：\n' + errs.map((e) => ' - ' + e).join('\n')); process.exit(1); }
  console.log('\n✅ salescal --assert 校准通过：各年代美国单曲/专辑量级、电台时代低上限、流媒体等效折算、海外份额均在现实区间。');
}
function kindIsRadioYear(yv: number): boolean { return yv >= 1999 && yv <= 2004; }
