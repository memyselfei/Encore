/* 库存台账 / 选秀练习生养成 / 转型+人设融合 测试 */
import { newGame, advanceWeek } from '../src/game/sim';
import {
  signArtistAction, setMasterAutopilot, createProjectAction, releaseSingleAction, pressingOrderAction, clearanceStockAction,
  startIdolShowAction, trainIdolGraduateAction, sendGraduateToScoutAction, startReinventionAction,
} from '../src/game/actions';
import { demandForType } from '../src/game/artists';
import { idolStore } from '../src/game/companyplus';
import { REINVENTION_ARCHETYPES } from '../src/game/content';
import { personaName } from '../src/game/artistplus';

const log = (...a: unknown[]) => console.log(...a);
const d = newGame({ companyName: '打磨二', color: '#333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 6161 });
const c = d.scoutPool[0];
signArtistAction(d, c.id, { ...demandForType(c, 'full360'), advance: demandForType(c, 'full360').advance * 2 });
const a = d.artists[0];
a.fame = 70; a.fans = Math.max(a.fans, 1500000); a.diehardFans = Math.max(a.diehardFans, 300000); a.energy = 95; d.label.cash += 60_000_000; d.label.fame = 60; d.label.totalUnits = 800000;
setMasterAutopilot(d, true);

// ---- 1) 库存台账 ----
const pj = createProjectAction(d, { artistId: a.id, type: 'single', genre: a.genre, theme: a.prefs?.themes[0] ?? '都市', producerId: d.producers[0].id, studioTier: 1, ghostWriter: false, approach: 'standard', autoRelease: false } as never);
const proj = d.projects.find((p) => p.id === pj.projectId) ?? d.projects[d.projects.length - 1];
proj.progress = 99; proj.weeksLeft = 1; advanceWeek(d);
const rr = releaseSingleAction(d, proj.id, proj.tracks[0].id, { salesPlan: 'wide', streaming: true, formats: ['digitalSingle', 'cdsingle', 'vinyl45'], campaignAuto: true } as never);
advanceWeek(d);
const rel = d.releases.find((r) => r.id === rr.releaseId)!;
log('launch week pressing', JSON.stringify(rel.pressing), 'units', Math.round(rel.metrics.units), 'phys', Math.round(rel.metrics.physicalUnits));
for (let i = 0; i < 3; i++) advanceWeek(d);
log('after 3w pressing', JSON.stringify(rel.pressing), 'paying', Math.round(rel.metrics.physicalUnits));
log('order half', pressingOrderAction(d, rel.id, 'half').message ?? pressingOrderAction(d, rel.id, 'half').error);
advanceWeek(d); log('w+1', JSON.stringify(rel.pressing));
advanceWeek(d); log('w+2', JSON.stringify(rel.pressing));
log('order again', pressingOrderAction(d, rel.id, 'full').error ?? 'ok');
log('clearance', clearanceStockAction(d, rel.id).message ?? clearanceStockAction(d, rel.id).error);
for (let i = 0; i < 4; i++) advanceWeek(d);
log('after clearance', JSON.stringify(rel.pressing));

// ---- 2) 选秀练习生 ----
log('idol', startIdolShowAction(d, 2).message);
for (let i = 0; i < 9; i++) advanceWeek(d);
const grads = idolStore(d).graduates ?? [];
log('graduates', grads.map((g) => `${g.name}#${g.rank}:${g.talent}/${g.charisma}/${Math.round(g.buzz)}`).join(' | '));
if (grads[0]) {
  const g = grads[0];
  log('train stage', trainIdolGraduateAction(d, g.id, 'dance').message);
  log('train', trainIdolGraduateAction(d, g.id, 'dance').message);
  log('train', trainIdolGraduateAction(d, g.id, 'vocal').message);
  log('train', trainIdolGraduateAction(d, g.id, 'variety').message);
  const before = d.scoutPool.length;
  log('send scout', sendGraduateToScoutAction(d, g.id).message, 'pool', before, '->', d.scoutPool.length, d.scoutPool.slice(-1).map((x) => `${x.tier}:${x.artist.name}:${x.demands.advance}`).join());
  log('train after send', trainIdolGraduateAction(d, g.id, 'image').message);
  log('re-send', sendGraduateToScoutAction(d, g.id).message ?? sendGraduateToScoutAction(d, g.id).error);
}

// ---- 3) 转型企划 + 人设融合 ----
// 新建一个无巡演/无企划的干净艺人做转型测试
const d2 = newGame({ companyName: '融合测试', color: '#333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 6262 });
const c2 = d2.scoutPool[0];
signArtistAction(d2, c2.id, { ...demandForType(c2, 'full360'), advance: demandForType(c2, 'full360').advance * 2 });
const a2 = d2.artists[0]; d2.label.cash += 5_000_000;
const arch = REINVENTION_ARCHETYPES.find((x) => x.targetGenre !== a2.genre)!;
log('arch', arch?.id, arch?.name, arch?.targetGenre, 'weeks', arch?.weeks, 'artist genre', a2.genre, 'persona', a2.persona);
// 先独立切换人设一次，再等冷却？直接用融合：先启动转型企划带 persona 参数
const r1 = startReinventionAction(d2, a2.id, arch.id, 'cool');
log('start reinvention w/ persona', r1.ok, r1.message);
log('rv', JSON.stringify(a2.reinvention));
// 在筹备中再追加人设（更换）
const r2 = startReinventionAction(d2, a2.id, arch.id, 'sexy');
log('start again while preparing', r2.ok, r2.error);
// 直接通过 changePersona 追加/更改人设：用 actions 里的 changePersonaAction 若可用（这里直接用变更函数）
import('../src/game/artistplus').then(() => {});
let guard = 0;
while (a2.reinvention && a2.reinvention.phase === 'preparing' && guard++ < 20) { advanceWeek(d2); }
log('after reinvention', 'genre', a2.genre, 'persona', a2.persona, 'prevPersona', a2.prevPersona, 'phase', a2.reinvention?.phase, 'name', personaName(a2.persona), 'guard', guard);
log('news title', d2.news.slice(0, 3).map((n) => n.title).join(' || '));
