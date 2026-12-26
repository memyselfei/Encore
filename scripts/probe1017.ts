/* r1017 探针：专辑「首周 vs 后劲（总/首周）」在不同生涯阶段/质量-悦耳度组合下长什么样 */
import { newGame, advanceWeek } from '../src/game/sim';
import * as A from '../src/game/actions';
import { demandForType } from '../src/game/artists';
import { forecastProjectRelease } from '../src/game/forecast';

interface Sc { name: string; year: number; age: number; fame: number; fans: number; diehard: number; q: number; hook: number; }

const SC: Sc[] = [
  { name: '2003 出道期 21岁 质80/耳82', year: 2003, age: 21, fame: 82, fans: 8_000_000, diehard: 1_800_000, q: 80, hook: 82 },
  { name: '2008 巅峰期 27岁 质80/耳80', year: 2008, age: 27, fame: 90, fans: 16_000_000, diehard: 6_000_000, q: 80, hook: 80 },
  { name: '2013 封神起点 32岁 质88/耳62', year: 2013, age: 32, fame: 92, fans: 16_000_000, diehard: 6_000_000, q: 88, hook: 62 },
  { name: '2016 封神 34岁 质90/耳55', year: 2016, age: 34, fame: 92, fans: 16_000_000, diehard: 6_000_000, q: 90, hook: 55 },
  { name: '2022 封神 40岁 质90/耳55', year: 2022, age: 40, fame: 92, fans: 16_000_000, diehard: 6_000_000, q: 90, hook: 55 },
  { name: '2022 封神 40岁 质90/耳85(对照)', year: 2022, age: 40, fame: 92, fans: 16_000_000, diehard: 6_000_000, q: 90, hook: 85 },
  { name: '2011 Adele21式 22岁 质88/耳85', year: 2011, age: 22, fame: 70, fans: 6_000_000, diehard: 1_500_000, q: 88, hook: 85 },
];

function run(sc: Sc) {
  const d = newGame({ companyName: 'p17', color: '#333', logo: 0, startYear: sc.year, difficulty: 'sandbox', seed: 1017 });
  d.label.cash += 300_000_000; d.label.fame = 85;
  const c = d.scoutPool[0];
  const terms: any = demandForType(c, 'full360');
  A.signArtistAction(d, c.id, { ...terms, advance: Math.round(terms.advance * 3 / 500) * 500 });
  const a = d.artists[d.artists.length - 1];
  a.age = sc.age; a.fame = sc.fame; a.fans = sc.fans; a.diehardFans = sc.diehard;
  Object.assign(a.stats, { vocal: 86, charm: 88, stage: 84, writing: 80 });
  a.energy = 100; a.stress = 0; a.fatigue = 0;
  const res = A.createProjectAction(d, {
    artistId: a.id, type: 'album', title: `Era ${sc.year}`, genre: 'pop', theme: '爱情',
    producerId: d.producers.slice().sort((x, y) => y.skill - x.skill)[0].id, studioTier: 3, ghostWriter: false, approach: 'standard',
    trackCount: 10, explicitPlan: 'clean', autoRelease: false,
  } as any);
  if (!res.ok) { console.log(sc.name, 'create fail', res.error); return; }
  const proj = d.projects.find((p) => p.id === res.projectId)!;
  let g = 0;
  while (proj.status === 'recording' && g++ < 60) advanceWeek(d);
  for (const t of proj.tracks) { (t as any).quality = sc.q; (t as any).hook = sc.hook; }
  const fc = forecastProjectRelease(d, proj.id, 'album', undefined, {}, 104);
  if (!fc.ok) { console.log(sc.name, 'forecast fail', fc.error); return; }
  const un = fc.weeks.map((w) => w.units);
  const first = un[0] ?? 0;
  const tot = un.reduce((x, y) => x + y, 0);
  const w2 = un[1] ?? 0, w13 = un[12] ?? 0, w26 = un[25] ?? 0, w52 = un[51] ?? 0;
  const sumFirst4 = un.slice(0, 4).reduce((x, y) => x + y, 0);
  console.log(`${sc.name}\n   首周 ${(first / 1000).toFixed(1)}k | W2 ${(w2 / 1000).toFixed(1)}k | W13 ${(w13 / 1000).toFixed(1)}k | W26 ${(w26 / 1000).toFixed(1)}k | W52 ${(w52 / 1000).toFixed(1)}k | 104周合计 ${(tot / 1e4).toFixed(1)}万 | 总/首周 ${(tot / Math.max(1, first)).toFixed(1)}× | 前4周占比 ${((sumFirst4 / Math.max(1, tot)) * 100).toFixed(0)}% | peak #${fc.peakPos ?? '—'}`);
  return { first, tot };
}

for (const sc of SC) run(sc);

/* ---------- Part 2：过度曝光 → 审美疲劳 → 转型重置 ---------- */
import { makeRng } from '../src/game/rng';
import { completeReinventionPreparing } from '../src/game/sim';

function overexposureRun(tag: string, buzzHold: number, releaseEvery: number, heavy: boolean, years: number) {
  const d = newGame({ companyName: 'p17b', color: '#333', logo: 0, startYear: 2010, difficulty: 'sandbox', seed: 1017 });
  d.label.cash += 300_000_000; d.label.fame = 85;
  const c = d.scoutPool[0];
  const terms: any = demandForType(c, 'full360');
  A.signArtistAction(d, c.id, { ...terms, advance: Math.round(terms.advance * 3 / 500) * 500 });
  const a = d.artists[d.artists.length - 1];
  a.age = 26; a.fame = 88; a.fans = 14_000_000; a.diehardFans = 5_000_000; a.buzz = buzzHold; a.fatigue = 8; a.assignment = 'promo';
  const marks: string[] = [];
  let cooldown = 0;
  for (let w = 1; w <= years * 52; w++) {
    a.buzz = Math.max(a.buzz ?? 0, buzzHold); // 顶流常驻热搜
    a.energy = Math.max(a.energy, 75); a.stress = Math.min(a.stress, 35); // 后台团队兜底体力/压力，只看曝光本身
    const busy = d.projects.some((p) => p.artistId === a.id && (p.status === 'recording' || p.status === 'mixing'));
    if (cooldown <= 0 && !busy) {
      const res = A.createProjectAction(d, { artistId: a.id, type: 'single', title: `S${w}`, genre: 'pop', theme: '爱情', producerId: d.producers.slice().sort((x, y) => y.skill - x.skill)[0].id, studioTier: 3, ghostWriter: false, approach: 'standard', trackCount: 1, explicitPlan: 'clean', autoRelease: false } as any);
      if (res.ok) {
        const p = d.projects.find((x) => x.id === res.projectId)!;
        let g = 0; while (p.status === 'recording' && g++ < 30) advanceWeek(d);
        const rel = A.releaseSingleAction(d, p.id, p.tracks[0].id, { salesPlan: 'wide', streaming: true, webStore: true, formats: ['digitalSingle'], campaignAuto: true } as never);
        if (rel.ok && heavy && rel.releaseId) {
          try { for (const ch of ['tv', 'radio', 'press', 'social'] as const) A.setReleaseChannelAction(d, rel.releaseId, ch as any, 3); } catch { /* 渠道名可能不同，忽略 */ }
        }
        cooldown = releaseEvery;
      }
    }
    cooldown--;
    advanceWeek(d);
    if (w % 26 === 0) marks.push(`W${w}: 疲劳 ${Math.round(a.fatigue ?? 0)} / 口碑 ${Math.round(a.publicRep ?? 0)} / 粉丝 ${(a.fans / 1e6).toFixed(1)}M`);
  }
  console.log(`${tag} [发片 ${d.releases.filter((r) => r.artistId === a.id && r.launched).length} 首 | policy=${a.policy} | buzz=${Math.round(a.buzz ?? 0)}]\n   ${marks.join(' | ')}`);
  return { d, a };
}

const r1 = overexposureRun('A 顶流常驻热搜但不怎么发片（buzz 85）', 85, 999, false, 2);
const r2 = overexposureRun('B 顶流每 8 周 1 首 + buzz 85', 85, 8, false, 3);
const r3 = overexposureRun('C 顶流每 8 周 1 首 + 全渠道重投 + buzz 90（Gaga 线）', 90, 8, true, 3);
// 疲劳对销量/热度的惩罚（同一条公式）
for (const f of [10, 35, 50, 65, 80, 100]) console.log(`   疲劳 ${f} → 销量 ×${(1 - (Math.max(0, Math.min(65, f - 35)) / 65) * 0.55).toFixed(2)} / 初始热度 −${(f * 0.16).toFixed(1)}`);
// 转型重置
{
  const a = r3.a, d = r3.d;
  const before = Math.round(a.fatigue ?? 0);
  a.reinvention = { archetype: '形象重塑', targetGenre: (a.genre === 'pop' ? 'rock' : 'pop') as any, phase: 'preparing', weeksLeft: 0, startedAbsWeek: d.date.absWeek, costPaid: 0, fanRisk: 0, baselineReleaseCount: 0 };
  completeReinventionPreparing(d, a, makeRng(7));
  console.log(`   D 转型企划落地：疲劳 ${before} → ${Math.round(a.fatigue ?? 0)}（打对折封顶 25）`);
}
console.log('DONE');