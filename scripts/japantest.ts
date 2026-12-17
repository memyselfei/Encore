/* 日本连发企划 + 现场/混音专辑 + 预算/想法 引擎测试 */
import { newGame, advanceWeek } from '../src/game/sim';
import { demandForType } from '../src/game/artists';
import { signArtistAction, createProjectAction, createJapanPlanAction, setAutoProduceBudget } from '../src/game/actions';
import { japanWorkPool } from '../src/game/japanplan';

let fails = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { console.log(`${cond ? 'OK ' : 'FAIL'} ${name}${extra !== undefined ? ' :: ' + JSON.stringify(extra) : ''}`); if (!cond) fails++; };
const d = newGame({ companyName: '日本企划测试', color: '#333333', logo: 0, startYear: 1995, difficulty: 'sandbox', seed: 88 });
d.label.cash += 10_000_000;
const cand = d.scoutPool[0];
const base = demandForType(cand, 'full360');
check('签约', signArtistAction(d, cand.id, { ...base, advance: Math.round(base.advance * 1.5 / 500) * 500 }).ok);
const artist = d.artists[0];
const mk = (label: 'single' | 'live' | 'remix') => {
  const res = createProjectAction(d, {
    artistId: artist.id, type: label === 'single' ? 'single' : 'album', variant: label === 'live' ? 'live' : label === 'remix' ? 'remix' : undefined,
    genre: 'pop', theme: '爱情', producerId: d.producers[0].id, studioTier: 0, ghostWriter: false, approach: 'standard',
    trackCount: label === 'single' ? 1 : label === 'live' ? 8 : 6, explicitPlan: 'clean', autoRelease: false,
  });
  return res.projectId!;
};
const pSingle = mk('single');
for (let i = 0; i < 20 && d.projects.find((p) => p.id === pSingle)!.status === 'recording'; i++) advanceWeek(d);
const pLive = mk('live');
check('现场专辑企划带 variant=live', d.projects.find((p) => p.id === pLive)?.variant === 'live');
for (let i = 0; i < 30 && d.projects.find((p) => p.id === pLive)!.status === 'recording'; i++) advanceWeek(d);
const pRemix = mk('remix');
check('混音专辑企划带 variant=remix', d.projects.find((p) => p.id === pRemix)?.variant === 'remix');
for (let i = 0; i < 30 && d.projects.find((p) => p.id === pRemix)!.status === 'recording'; i++) advanceWeek(d);
const pool = japanWorkPool(d, artist.id);
const keys = pool.map((o) => o.key);
check('作品池含单曲/现场/混音', keys.includes(`single:${pSingle}:${d.projects.find((p) => p.id === pSingle)!.tracks[0].id}`) && keys.includes(`live:${pLive}`) && keys.includes(`remix:${pRemix}`), { pool: pool.map((o) => `${o.kind}:${o.source}:${o.title}`) });
const tSingle = d.projects.find((p) => p.id === pSingle)!.tracks[0].id;
const planRes = createJapanPlanAction(d, { artistId: artist.id, title: '测试三连发', intervalWeeks: 2, startDelayWeeks: 1, items: [{ kind: 'single', projectId: pSingle, trackId: tSingle }, { kind: 'live', projectId: pLive }, { kind: 'remix', projectId: pRemix }] });
check('启动日本连发企划', planRes.ok, planRes.error);
const abs0 = d.date.absWeek;
for (let i = 0; i < 9; i++) advanceWeek(d);
const liveRel = d.releases.find((r) => r.projectId === pLive);
const remixRel = d.releases.find((r) => r.projectId === pRemix);
const singleRel = d.releases.find((r) => r.projectId === pSingle);
check('三弹按期自动发行', !!singleRel && !!liveRel && !!remixRel, { single: singleRel?.releaseAbsWeek, live: liveRel?.releaseAbsWeek, remix: remixRel?.releaseAbsWeek, abs0 });
check('现场/混音专辑品类正确', liveRel?.category === 'live' && remixRel?.category === 'remix', { live: liveRel?.category, remix: remixRel?.category });
check('企划全部已发行完成', d.japanPlans?.[0]?.active === false && d.japanPlans[0].items.every((it) => it.done && !it.cancelled), { plan: d.japanPlans?.[0]?.items.map((i) => i.note) });
const rp = (d.renpatsu ?? []).find((x) => x.artistId === artist.id);
check('连发企统计到三弹（跨单曲/现场/混音）', !!rp && rp.count >= 3, { count: rp?.count, shots: rp?.shots.map((s) => s.title) });
setAutoProduceBudget(d, 123000);
check('经理人企划预算可设置', d.automation.autoProduceBudget === 123000);
// 想法字段初始化（想开字段会被 evolve 初始化）
check('艺人想法字段存在', d.artists[0].prefs != null && d.artists[0].prefs!.openChosen !== undefined, { open: d.artists[0].prefs?.openChosen, note: d.artists[0].prefs?.ideasNote });
console.log(fails === 0 ? '\nALL PASS' : `\n${fails} FAILED`);
process.exit(fails === 0 ? 0 : 1);
