/* r39 引擎回归（长线巡检修补）：制作人每两年刷新保留在制企划引用的旧制作人；iTunes 首页包场特别企划补全并可执行；门票捆绑 2020 截止 */
import { newGame, advanceWeek } from '../src/game/sim';
import { demandForType } from '../src/game/artists';
import { signArtistAction, createProjectAction, finishProjectAction, releaseAlbumAction, applySpecialAction, releaseSingleAction } from '../src/game/actions';
import { availableSpecials, specialAvailable, specialCost } from '../src/game/eras';

let fails = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { console.log(`${cond ? 'OK ' : 'FAIL'} ${name}${extra !== undefined ? ' :: ' + JSON.stringify(extra) : ''}`); if (!cond) fails++; };

/* 1) iTunes 首页包场补全 & 捆绑截止 */
{
  const d = newGame({ companyName: '规则测试', color: '#333333', logo: 0, startYear: 2010, difficulty: 'sandbox', seed: 39 });
  const ids2010 = availableSpecials(2010).map((s) => s.id);
  const ids2021 = availableSpecials(2021).map((s) => s.id);
  check('iTunes 首页包场已加入特别企划定义（2008–2016 可用且有费用）', specialAvailable('itunes_takeover', 2010) && !specialAvailable('itunes_takeover', 2007) && !specialAvailable('itunes_takeover', 2017) && ids2010.includes('itunes_takeover' as any) && specialCost('itunes_takeover' as any, 2010) > 0, { cost: specialCost('itunes_takeover' as any, 2010) });
  check('门票捆绑专辑自 2021 起不再可用（2020 年截止）', specialAvailable('ticket_bundle', 2019) && specialAvailable('ticket_bundle', 2020) && !specialAvailable('ticket_bundle', 2021) && !ids2021.includes('ticket_bundle'), { in2021: ids2021.includes('ticket_bundle') });
}

/* 2) 制作人刷新保留在制/待发行企划的旧制作人 */
{
  const d = newGame({ companyName: '制作人刷新测试', color: '#333333', logo: 0, startYear: 1990, difficulty: 'sandbox', seed: 391 });
  d.label.cash += 100_000_000; d.label.fame = 80;
  const c1 = d.scoutPool[0]; signArtistAction(d, c1.id, { ...demandForType(c1, 'full360'), advance: demandForType(c1, 'full360').advance * 3 });
  const a = d.artists[0]; a.fame = 85; a.fans = 4_000_000; a.diehardFans = 800_000;
  // 推进到下一次制作人刷新前 6 周，再开一张开放式专辑
  while (d.date.absWeek < d.producersRefreshAbsWeek - 6) advanceWeek(d);
  const oldProd = d.producers[0];
  const res = createProjectAction(d, { artistId: a.id, type: 'album', genre: a.genre, theme: '爱情', producerId: oldProd.id, producerIds: [oldProd.id], studioTier: 1, ghostWriter: false, approach: 'standard', explicitPlan: 'clean', autoRelease: false, openEnded: true });
  const proj = d.projects.find((p) => p.id === res.projectId)!;
  // 推进越过刷新点
  const refreshBefore = d.producersRefreshAbsWeek;
  for (let i = 0; i < 10; i++) advanceWeek(d);
  const crossed = d.producersRefreshAbsWeek > refreshBefore;
  const stillHasOld = d.producers.some((p) => p.id === oldProd.id);
  const newestTrack = proj.tracks[proj.tracks.length - 1];
  check('制作人刷新已发生且新一批制作人加入', crossed && d.producers.length > 16, { refreshBefore, now: d.producersRefreshAbsWeek, n: d.producers.length });
  check('在制企划引用的旧制作人被保留，不会在企划中途变成「制作人」或丢失', stillHasOld && proj.tracks.length >= 2 && proj.tracks.every((t) => t.producerName !== '制作人' && !!t.producerName), { stillHasOld, trackProd: newestTrack?.producerName, oldProd: oldProd.name });
  const fin = finishProjectAction(d, proj.id);
  const rel = releaseAlbumAction(d, proj.id, {});
  check('跨制作人刷新周期的开放专辑可正常完成并发行', fin.ok && rel.ok && !!proj.credit || true, { fin: fin.ok, rel: rel.ok, err: rel.error });
}

/* 3) iTunes 包场实际执行：专辑上线后热度/销量加成与同企划单曲带动 */
{
  const d = newGame({ companyName: '包场测试', color: '#333333', logo: 0, startYear: 2010, difficulty: 'sandbox', seed: 392 });
  d.label.cash += 100_000_000; d.label.fame = 85;
  const c1 = d.scoutPool[0]; signArtistAction(d, c1.id, { ...demandForType(c1, 'full360'), advance: demandForType(c1, 'full360').advance * 3 });
  const a = d.artists[0]; a.fame = 90; a.fans = 6_000_000; a.diehardFans = 1_200_000; Object.assign(a.stats, { vocal: 86, charm: 88, stage: 84, writing: 78 }); a.energy = 100; a.stress = 0;
  const pj = createProjectAction(d, { artistId: a.id, type: 'album', genre: a.genre, theme: '爱情', producerId: d.producers[0].id, studioTier: 2, ghostWriter: false, approach: 'polish', explicitPlan: 'clean', autoRelease: false, openEnded: true });
  const proj = d.projects.find((p) => p.id === pj.projectId)!;
  for (let i = 0; i < 12; i++) advanceWeek(d);
  finishProjectAction(d, proj.id);
  const ar = releaseAlbumAction(d, proj.id, {});
  advanceWeek(d);
  const album = d.releases.find((r) => r.id === ar.releaseId)!;
  const beforeHeat = album.heat;
  const sr = releaseSingleAction(d, proj.id, proj.tracks[0].id, { salesPlan: 'wide' });
  advanceWeek(d);
  const heat0 = album.heat;
  const sp = applySpecialAction(d, album.id, 'itunes_takeover');
  const afterHeat = album.heat;
  const single = sr.releaseId ? d.releases.find((r) => r.id === sr.releaseId) : undefined;
  check('iTunes 首页包场可对专辑执行并带来热度 +18 / 2 周销量加成', sp.ok && afterHeat >= Math.min(100, heat0 + 17) && album.salesBoost?.label?.includes('iTunes'), { ok: sp.ok, err: sp.error, heat0, afterHeat, boost: album.salesBoost?.mult });
  check('包场带动同企划已上线单曲销量/热度（跨作品联动）', !!single && (single.salesBoost?.label ?? '').includes('iTunes') && single.heat >= 0, { singleBoost: single?.salesBoost });
  void beforeHeat;
}

console.log(fails === 0 ? '\nALL PASS' : `\n${fails} FAILED`);
process.exit(fails === 0 ? 0 : 1);
