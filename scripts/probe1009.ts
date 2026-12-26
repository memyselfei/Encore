/* r100.9 探针：死忠 356 万级的艺人 2008 单曲/专辑到底能卖多少（对照真实：布兰妮 2008 专辑首周 50.5 万 / Womanizer 首周 28.6 万下载；碧昂丝 2008 专辑 48.2 万 / Single Ladies 首周 20.4 万） */
import { newGame, advanceWeek } from '../src/game/sim';
import { createProjectAction, releaseSingleAction, releaseAlbumAction } from '../src/game/actions';

const fmt = (n: number) => n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e4 ? (n / 1e4).toFixed(1) + '万' : n >= 1e3 ? (n / 1e3).toFixed(0) + 'k' : String(Math.round(n));

interface Case { id: string; kind: 'single' | 'album'; year: number; fame: number; fans: number; diehard: number; quality: number; hook: number; note: string; campaign?: Record<string, number>; }
const CASES: Case[] = [
  { id: 's_2008_356', kind: 'single', year: 2008, fame: 90, fans: 12_000_000, diehard: 3_560_000, quality: 80, hook: 82, note: '2008 顶流 + 死忠356万 · 好单曲 80/82' },
  { id: 's_2008_356_med', kind: 'single', year: 2008, fame: 90, fans: 12_000_000, diehard: 3_560_000, quality: 65, hook: 65, note: '2008 顶流 + 死忠356万 · 平庸单曲 65/65' },
  { id: 'a_2008_356', kind: 'album', year: 2008, fame: 90, fans: 12_000_000, diehard: 3_560_000, quality: 76, hook: 76, note: '2008 顶流 + 死忠356万 · 专辑 76 分' },
  { id: 's_2008_356_max', kind: 'single', year: 2008, fame: 90, fans: 12_000_000, diehard: 3_560_000, quality: 92, hook: 94, campaign: { radio: 3, tv: 2, press: 2, social: 2, mv: 3, billboard: 2 }, note: '2008 顶流 + 死忠356万 · 满分神曲 92/94 + 全渠道宣发' },
  { id: 'a_2008_356_max', kind: 'album', year: 2008, fame: 90, fans: 12_000_000, diehard: 3_560_000, quality: 88, hook: 88, campaign: { radio: 3, tv: 2, press: 2, social: 2, mv: 3, billboard: 2 }, note: '2008 顶流 + 死忠356万 · 高口碑专辑 88 分 + 全渠道宣发' },
  { id: 's_2008_240', kind: 'single', year: 2008, fame: 92, fans: 16_000_000, diehard: 2_400_000, quality: 65, hook: 65, note: '对照：archetype 2008 大热歌手普通单曲（死忠240万）' },
  { id: 's_2020_356', kind: 'single', year: 2020, fame: 90, fans: 12_000_000, diehard: 3_560_000, quality: 80, hook: 82, note: '2020 顶流 + 死忠356万 · 好单曲' },
];

for (const cs of CASES) {
  const year = cs.year;
  const d = newGame({ companyName: 'p1009', color: '#333', logo: 0, startYear: Math.min(2020, year), difficulty: 'sandbox', seed: 7900 + year });
  if (d.date.year < year) { const dy = year - d.date.year; d.date.year = year; d.date.absWeek += dy * 52; d.startYear = year; d.accumulators.year = year; }
  d.label.cash += 800_000_000; d.mfgLevel = 5; d.pendingEvents = [];
  const a: any = JSON.parse(JSON.stringify(d.scoutPool[0].artist));
  a.id = 'a_p1009'; a.name = cs.id; a.age = 30; a.traits = []; a.conditions = [];
  a.fame = cs.fame; a.fans = cs.fans; a.diehardFans = cs.diehard; a.buzz = 50; a.publicRep = 75; a.fandomRep = 75; a.radioRep = 75; a.regionPop = { uk: 80, europe: 80, japan: 85, korea: 60, latam: 60, anz: 60 }; a.japanBaiqi = 85;
  a.happiness = 72; a.loyalty = 72; a.energy = 100; a.stress = 0; a.fatigue = 0; a.radioBanWeeks = 0; a.policy = 'manual'; a.autoProduce = false;
  a.agentId = null; a.tourId = null; a.booking = null; a.leftAbsWeek = undefined; a.genre = 'pop'; a.secondaryGenre = undefined;
  Object.assign(a.stats, { vocal: 84, charm: 86, stage: 82, writing: 86 });
  a.joinedYear = year - 2; a.peakTier = 2; a.statusId = 'breakout';
  a.contract = { ...(a.contract ?? {}), type: 'full360', signedAbsWeek: d.date.absWeek, startYear: year, endAbsWeek: d.date.absWeek + 520, advance: 0, royalty: 0.15, publishingShare: 0.25, bookingShare: 0.2, recouped: 0, totalPaid: 0, totalEarned: 0, albumsRequired: 0, albumsDelivered: 0, albumDeliveryReleaseIds: [], overdueNotified: false };
  d.artists.push(a);
  const pr = createProjectAction(d, { artistId: a.id, type: cs.kind, genre: 'pop', theme: '爱情', producerId: d.producers[0].id, studioTier: 2, ghostWriter: false, approach: 'polish', trackCount: cs.kind === 'album' ? 10 : 1, explicitPlan: 'clean', autoRelease: false } as any);
  const proj = d.projects.find((p) => p.id === pr.projectId)!;
  for (let i = 0; i < 40 && proj.status === 'recording'; i++) advanceWeek(d);
  for (const t of proj.tracks) { t.quality = cs.quality; t.hook = cs.hook; }
  const cfg: any = { streaming: year >= 2013 };
  if (cs.campaign) { cfg.campaignAuto = false; cfg.campaignLevels = cs.campaign; }
  const rs = cs.kind === 'album' ? releaseAlbumAction(d, proj.id, cfg) : releaseSingleAction(d, proj.id, proj.tracks[0].id, cfg);
  const relId = (rs as any).releaseId;
  const rel = relId ? d.releases.find((r) => r.id === relId) : undefined;
  const pure: number[] = [], eq: number[] = [];
  for (let w = 0; w < 26 && rel; w++) {
    const prev = rel.lastMetricsAbsWeek;
    advanceWeek(d);
    for (const e of [...d.pendingEvents]) { const ch = e.choices.find((c: any) => c.recommended) ?? e.choices[0]; if (ch) d.pendingEvents = d.pendingEvents.filter((x) => x.id !== e.id); }
    if (rel.launched && rel.lastMetricsAbsWeek != null && rel.lastMetricsAbsWeek !== prev) {
      pure.push(rel.metrics.units ?? 0); eq.push(rel.metrics.equivalentUnits ?? 0);
    }
  }
  console.log(`\n=== ${cs.note} [${cs.id}] ===`);
  console.log(`  ${(rs as any).ok ? 'OK' : 'ERR ' + (rs as any).error} formats=${rel?.formats?.join('+')}`);
  console.log(`  等效前14周: ${eq.slice(0, 14).map(fmt).join(' → ')}`);
  console.log(`  纯销前14周: ${pure.slice(0, 14).map(fmt).join(' → ')}`);
  console.log(`  累计等效 ${fmt(eq.reduce((t, x) => t + x, 0))} | 累计纯销 ${fmt(pure.reduce((t, x) => t + x, 0))} | 首周/峰值 ${fmt(Math.max(...eq))}`);
  console.log('  地区累计:', Object.entries(rel?.regionCumUnits ?? {}).map(([k, v]) => k + '=' + fmt(v as number)).join(' '));
}