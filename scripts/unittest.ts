/* 限定组合引擎测试 */
import { newGame, advanceWeek } from '../src/game/sim';
import { demandForType } from '../src/game/artists';
import { signArtistAction, createUnitAction, recordUnitSingleAction, createJapanPlanAction } from '../src/game/actions';
import { japanWorkPool } from '../src/game/japanplan';

let fails = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { console.log(`${cond ? 'OK ' : 'FAIL'} ${name}${extra !== undefined ? ' :: ' + JSON.stringify(extra) : ''}`); if (!cond) fails++; };
const d = newGame({ companyName: '限定组合测试', color: '#333333', logo: 0, startYear: 2005, difficulty: 'sandbox', seed: 55 });
d.label.cash += 5_000_000;
const c1 = d.scoutPool[0], c2 = d.scoutPool[1];
for (const c of [c1, c2]) { const b = demandForType(c, 'full360'); signArtistAction(d, c.id, { ...b, advance: Math.round(b.advance * 1.5 / 500) * 500 }); }
const [a1, a2] = d.artists;
const cu = createUnitAction(d, { name: '星夜限定', memberIds: [a1.id, a2.id], weeks: 13 });
check('成立限定组合', cu.ok, cu.error);
const unit = d.units![0];
const rs = recordUnitSingleAction(d, unit.id, '限定之歌');
check('录制限定单曲', rs.ok, rs.error);
const pj = d.projects.find((p) => p.title === '限定之歌');
check('限定单曲为已完成单曲企划', !!pj && pj.status === 'finished' && pj.type === 'single' && pj.tracks.length === 1);
const pool = japanWorkPool(d, a1.id);
check('限定单曲进入作品池', pool.some((o) => o.kind === 'single' && o.projectId === pj!.id && o.title === '限定之歌'));
const jp = createJapanPlanAction(d, { artistId: a1.id, title: '限定连发', intervalWeeks: 2, startDelayWeeks: 1, items: [{ kind: 'single', projectId: pj!.id, trackId: pj!.tracks[0].id }] });
check('限定单曲可排入日本连发', jp.ok, jp.error);
for (let i = 0; i < 15; i++) advanceWeek(d);
check('限定单曲已发行', !!d.releases.find((r) => r.projectId === pj!.id), { released: !!d.releases.find((r) => r.projectId === pj!.id) });
check('限定组合到期自动解散', unit.active === false, { active: unit.active, reason: unit.endedReason });
console.log(fails === 0 ? '\nALL PASS' : `\n${fails} FAILED`);
process.exit(fails === 0 ? 0 : 1);
