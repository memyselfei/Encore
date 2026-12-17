/* 公司深化 / 选秀 / 制造外包 / 并购深化 / 连发 / 人设转型 / 到场活动 引擎测试 */
import { newGame, advanceWeek, advanceWeeksAuto } from '../src/game/sim';
import {
  signArtistAction, setMasterAutopilot, createProjectAction, releaseSingleAction, upgradeManufacturingAction, startIdolShowAction,
  acquireTargetAction, dueDiligenceAction, divestAcquisitionAction, changePersonaAction, doAppearanceAction, startDiscountAction, setProjectCreditAction,
} from '../src/game/actions';
import { demandForType } from '../src/game/artists';
import { effectiveAcquiredIncome } from '../src/game/acquisition';
import { mfgDef, mfgUnitCostMult, idolStore } from '../src/game/companyplus';
import { activeRenpatsuOf } from '../src/game/renpatsu';
import { creditSummary } from '../src/game/credits';
import { ROLES } from '../src/game/content';

const log = (...a: unknown[]) => console.log(...a);
const d = newGame({ companyName: '深化测试', color: '#333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 9090 });
log('roles', ROLES.map((r) => r.id).join(','));
const c = d.scoutPool[0];
signArtistAction(d, c.id, { ...demandForType(c, 'full360'), advance: demandForType(c, 'full360').advance * 2 });
const a = d.artists[0];
a.fame = 66; a.fans = Math.max(a.fans, 900000); a.diehardFans = Math.max(a.diehardFans, 150000); a.energy = 92; a.japanBaiqi = 40;
d.label.cash += 40_000_000;
setMasterAutopilot(d, true);

// 制造外包
log('mfg0', mfgDef(d).name, mfgUnitCostMult(d).toFixed(3));
log('mfg lv1', upgradeManufacturingAction(d).message);
log('mfg lv2 (units 0)', upgradeManufacturingAction(d).error);
d.label.totalUnits = 2_500_000;
log('mfg lv2', upgradeManufacturingAction(d).message, 'mult', mfgUnitCostMult(d).toFixed(3));

// 选秀
log('idol', startIdolShowAction(d, 2).message);
for (let i = 0; i < 9; i++) advanceWeek(d);
log('idol hist', JSON.stringify(idolStore(d).history), 'active', !!idolStore(d).active, 'scout tiers', d.scoutPool.map((x) => x.tier).join(','));

// 并购尽调/整合/处置
const cash0 = d.label.cash;
log('dd coast', dueDiligenceAction(d, 'radio:coast').message);
log('dd coast again', dueDiligenceAction(d, 'radio:coast').error);
log('acquire coast', acquireTargetAction(d, 'radio:coast').message, 'spent', Math.round(cash0 - d.label.cash));
log('acq income week1 (ramp)', effectiveAcquiredIncome(d), 'vs catalog', d.acquiredCatalogIncome, 'friendly', d.friendlyStations);
const acqId = d.acquisitions![0].id;
log('divest', divestAcquisitionAction(d, acqId).message, 'friendly now', d.friendlyStations);

// 连发企划：连续 3 周发 3 张单曲
for (let n = 0; n < 3; n++) {
  const pj = createProjectAction(d, { artistId: a.id, type: 'single', genre: a.genre, theme: a.prefs?.themes[0] ?? '都市', producerId: d.producers[0].id, studioTier: 1, ghostWriter: false, approach: 'standard', autoRelease: false } as never);
  const proj = d.projects.find((p) => p.id === pj.projectId) ?? d.projects[d.projects.length - 1];
  // 加速完成：直接推进进度
  proj.progress = 99; proj.weeksLeft = 1;
  advanceWeek(d);
  if (proj.status === 'finished') {
    const r = releaseSingleAction(d, proj.id, proj.tracks[0].id, { salesPlan: 'wide', streaming: true, formats: ['digitalSingle', 'cdsingle'], campaignAuto: true } as never);
    if (n === 0 && r.ok) {
      // 给制作分账/折扣测试
      const pid = proj.id;
      log('credit', setProjectCreditAction(d, pid, { producerSource: 'self', writerSource: 'pool_share', writerShare: 1 }).ok, creditSummary(d, d.projects.find((p) => p.id === pid)));
    }
  }
  advanceWeek(d);
}
const plan = activeRenpatsuOf(d, a.id) ?? (d.renpatsu ?? []).slice(-1)[0];
log('renpatsu', plan ? `count ${plan.count} momentum ${plan.momentum} fatigue ${plan.fatigue.toFixed(1)} milestones ${plan.milestonesHit.join(',')} shots ${plan.shots.map((s) => `${s.trend}(${s.firstWeekUnits})`).join(' ')}` : 'none', 'baiqi', Math.round(a.japanBaiqi ?? 0));

// 折扣
const rel = [...d.releases].reverse().find((r) => r.launched && r.kind === 'single');
if (rel) {
  log('disc rel', startDiscountAction(d, { scope: 'release', releaseId: rel.id, pct: 30, weeks: 2 }).message);
  log('disc rel again', startDiscountAction(d, { scope: 'release', releaseId: rel.id, pct: 20, weeks: 2 }).error);
}
log('disc catalog', startDiscountAction(d, { scope: 'catalog', pct: 25, weeks: 2 }).message, 'merch', startDiscountAction(d, { scope: 'merch', pct: 20, weeks: 2 }).message, 'tour', startDiscountAction(d, { scope: 'tour', pct: 15, weeks: 2 }).message);
// 人设转型 & 到场
log('persona', changePersonaAction(d, a.id, 'sexy', 'synthpop').message);
log('appearance radio', doAppearanceAction(d, a.id, 'radio').message);
log('appearance radio cd', doAppearanceAction(d, a.id, 'radio').error);
a.energy = 15; a.stress = 95; a.fatigue = 85; a.publicRep = 22; a.fandomRep = 25; a.cooldowns = {};
log('appearance variety (bad state)', doAppearanceAction(d, a.id, 'variety').message);

for (let i = 0; i < 6; i++) advanceWeek(d);
log('final', d.date.year, d.date.week, 'cash', Math.round(d.label.cash), 'releases', d.releases.length, 'news0', d.news[0]?.title);
void advanceWeeksAuto;
