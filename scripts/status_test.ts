/* 验证：专辑发行后企划状态变 released；旧存档卡住状态可自愈；后续单曲可正常发行 */
import { newGame, advanceWeek, healStuckProjects } from '../src/game/sim';
import { demandForType, evaluateOffer } from '../src/game/artists';
import { signArtistAction, createProjectAction, releaseAlbumAction, releaseSingleAction } from '../src/game/actions';
import type { Project } from '../src/game/types';

let fails = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { console.log(`${cond ? 'OK ' : 'FAIL'} ${name}${extra !== undefined ? ' :: ' + JSON.stringify(extra) : ''}`); if (!cond) fails++; };
const d = newGame({ companyName: '企划状态测试', color: '#333333', logo: 0, startYear: 1995, difficulty: 'sandbox', seed: 77 });
d.label.cash += 5_000_000;
const cand = d.scoutPool[0];
const base = demandForType(cand, 'full360');
const sign = signArtistAction(d, cand.id, { ...base, advance: Math.round(base.advance * 1.4 / 500) * 500 });
check('签约成功', sign.ok, sign.error);
const artist = d.artists[0];
const cpr = createProjectAction(d, { artistId: artist.id, type: 'album', genre: 'pop', theme: '爱情', producerId: d.producers[0].id, studioTier: 1, ghostWriter: false, approach: 'standard', trackCount: 6, explicitPlan: 'clean', autoRelease: false });
check('创建专辑企划', cpr.ok, cpr.error);
const p = d.projects.find((x) => x.id === cpr.projectId)!;
for (let i = 0; i < 16 && p.status === 'recording'; i++) advanceWeek(d);
check('专辑录制完成', p.status === 'finished', { status: p.status, tracks: p.tracks.length });
const r1 = releaseAlbumAction(d, p.id, {});
check('专辑发行成功且状态 released', r1.ok && p.status === 'released' && !!p.releaseId, { ok: r1.ok, status: p.status, err: r1.error });
// r50 起发行方案先定档，推进一周后才正式上线；r51 规定专辑上线后才能从曲目里选曲打后续单曲
advanceWeek(d);
const albumRel = d.releases.find((r) => r.id === p.releaseId)!;
check('专辑按发行方案正式上线', albumRel.launched === true, { launched: albumRel.launched });
const tid = p.tracks.find((t) => !t.singleReleaseId)!.id;
const r2 = releaseSingleAction(d, p.id, tid, { salesPlan: 'wide' });
check('专辑发行后仍可发后续单曲', r2.ok, { ok: r2.ok, err: r2.error });
// 旧存档卡住状态自愈
const stuck = { ...p, status: 'finished' } as Project;
const fake = { ...d, projects: [stuck] } as typeof d;
healStuckProjects(fake);
check('旧存档卡在 finished 的已发行企划自动修复', fake.projects[0].status === 'released');
console.log(fails === 0 ? '\nALL PASS' : `\n${fails} FAILED`);
process.exit(fails === 0 ? 0 : 1);
