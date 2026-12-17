/* 库存台账专测（专辑实体） */
import { newGame, advanceWeek } from '../src/game/sim';
import { signArtistAction, setMasterAutopilot, createProjectAction, releaseAlbumAction, pressingOrderAction, clearanceStockAction } from '../src/game/actions';
import { demandForType } from '../src/game/artists';

const log = (...a: unknown[]) => console.log(...a);
const d = newGame({ companyName: '库存测试', color: '#333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 7171 });
const c = d.scoutPool[0];
signArtistAction(d, c.id, { ...demandForType(c, 'full360'), advance: demandForType(c, 'full360').advance * 2 });
const a = d.artists[0];
a.fame = 70; a.fans = Math.max(a.fans, 1500000); a.diehardFans = Math.max(a.diehardFans, 300000); a.energy = 95; d.label.cash += 60_000_000; d.label.fame = 60;
setMasterAutopilot(d, true);
const pj = createProjectAction(d, { artistId: a.id, type: 'album', genre: a.genre, theme: a.prefs?.themes[0] ?? '都市', producerId: d.producers[0].id, studioTier: 2, ghostWriter: false, approach: 'polish', autoRelease: false } as never);
const proj = d.projects.find((p) => p.id === pj.projectId) ?? d.projects[d.projects.length - 1];
proj.progress = 99; proj.weeksLeft = 1; advanceWeek(d);
log('proj status', proj.status, 'tracks', proj.tracks.length);
const rr = releaseAlbumAction(d, proj.id, { formats: ['vinylLP', 'cdAlbum', 'cassetteAlbum', 'digitalAlbum'], campaignAuto: true } as never);
log('release album', rr.ok, rr.error ?? rr.message);
advanceWeek(d);
const rel = d.releases.find((r) => r.id === rr.releaseId)!;
log('launch week', rel.launched, 'pressing', JSON.stringify(rel.pressing), 'units', Math.round(rel.metrics.units), 'phys', Math.round(rel.metrics.physicalUnits));
for (let i = 0; i < 4; i++) {
  advanceWeek(d);
  log(`w+${i + 1}`, 'stock', rel.pressing?.stock, 'pending', rel.pressing?.pendingQty, 'bo', rel.pressing?.backorder, 'lost', rel.pressing?.totalLost, 'stockoutWk', rel.pressing?.stockoutWeeks, 'phys sold', Math.round(rel.metrics.physicalUnits), 'units', Math.round(rel.metrics.units), 'disc', rel.discount?.pct ?? 0);
}
log('order half', pressingOrderAction(d, rel.id, 'half').message ?? pressingOrderAction(d, rel.id, 'half').error);
advanceWeek(d); log('after order +1w', JSON.stringify(rel.pressing));
advanceWeek(d); log('after order +2w', JSON.stringify(rel.pressing));
log('clearance', clearanceStockAction(d, rel.id).message ?? clearanceStockAction(d, rel.id).error);
for (let i = 0; i < 4; i++) { advanceWeek(d); log(`clear+${i + 1}`, 'stock', rel.pressing?.stock, 'clear', rel.pressing?.clearance, 'phys', Math.round(rel.metrics.physicalUnits)); }
log('news', d.news.slice(0, 5).map((n) => n.title).join(' || '));
