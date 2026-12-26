/* r30 热度与榜单现实回归：新人专辑不会靠热度永动机长期霸榜；对手专辑池持续补新作；Billboard 200 头尾与 Hot 100 尾部均为真实量级 */
import { newGame, advanceWeek } from '../src/game/sim';
import { demandForType } from '../src/game/artists';
import { signArtistAction, createProjectAction, releaseAlbumAction } from '../src/game/actions';

let fails = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { console.log(`${cond ? 'OK ' : 'FAIL'} ${name}${extra !== undefined ? ' :: ' + JSON.stringify(extra) : ''}`); if (!cond) fails++; };

function makeAlbumGame(profile: 'new' | 'top') {
  const d = newGame({ companyName: '热度测试', color: '#333333', logo: 0, startYear: 1984, difficulty: 'normal', seed: 9 });
  d.label.cash += 20_000_000; advanceWeek(d);
  const c = d.scoutPool[0]; signArtistAction(d, c.id, { ...demandForType(c, 'full360'), advance: demandForType(c, 'full360').advance * 1.5 });
  const a = d.artists[0];
  if (profile === 'top') { a.fame = 74; a.fans = 3_000_000; a.diehardFans = 700_000; Object.assign(a.stats, { vocal: 84, charm: 86, stage: 80, writing: 74 }); }
  const prod = d.producers.filter((p) => p.genres.includes(a.genre)).sort((x, y) => y.skill - x.skill)[0] ?? d.producers[0];
  const pr = createProjectAction(d, { artistId: a.id, type: 'album', genre: a.genre, theme: '爱情', producerId: prod.id, studioTier: 2, ghostWriter: false, approach: 'polish', trackCount: 10, explicitPlan: 'clean', autoRelease: false });
  const p = d.projects.find((x) => x.id === pr.projectId)!;
  for (let i = 0; i < 30 && p.status === 'recording'; i++) advanceWeek(d);
  const rr = releaseAlbumAction(d, p.id, {});
  const rel = d.releases.find((r) => r.id === rr.releaseId)!;
  return { d, rel };
}

// 1) 新人专辑：不靠热度自嗨登顶，销量逐周衰减
{
  const { d, rel } = makeAlbumGame('new');
  const snaps: { pos: number | null; units: number; heat: number }[] = [];
  for (let i = 0; i < 46; i++) {
    advanceWeek(d);
    if (rel.launched && (snaps.length < 6 || (d.date.absWeek - rel.releaseAbsWeek) % 10 === 0)) snaps.push({ pos: rel.lastAlbumPos, units: Math.round(rel.metrics.units), heat: Math.round(rel.heat) });
  }
  const first = rel.history[0], last = rel.history[rel.history.length - 1];
  check('新人专辑不会登顶', rel.weeksAtNo1 === 0 && (rel.peakAlbum ?? 999) >= 25, { peak: rel.peakAlbum, weeksAtNo1: rel.weeksAtNo1 });
  check('新人专辑热度自然消退（不会越卖越热）', last.heat < first.heat * 0.5, { firstHeat: first.heat, lastHeat: last.heat });
  check('新人专辑销量一年内衰减到首周 15% 以下', last.units < first.units * 0.15, { first: Math.round(first.units), last: Math.round(last.units) });
  void snaps;
}

// 2) 一线艺人专辑：可高位竞争，但不会把冠军锁死一整年；热度/销量逐周回落
{
  const { d, rel } = makeAlbumGame('top');
  for (let i = 0; i < 46; i++) advanceWeek(d);
  const first = rel.history[0], wk20 = rel.history[20], wk40 = rel.history[40];
  check('一线艺人专辑能进高位（前 15）', (rel.peakAlbum ?? 999) <= 15, { peak: rel.peakAlbum });
  check('不会长期霸榜（冠军周数 ≤ 12）', rel.weeksAtNo1 <= 12, { weeksAtNo1: rel.weeksAtNo1, weeksOn: rel.weeksOnChart });
  check('专辑 40 周后销量大幅回落', wk40.units < first.units * 0.12 && wk20.units < first.units * 0.45, { w1: Math.round(first.units), w20: Math.round(wk20.units), w40: Math.round(wk40.units) });
  check('专辑热度 40 周后回到低位', wk40.heat < 20, { w1: first.heat, w20: wk20.heat, w40: wk40.heat });
}

// 3) 对手榜持续有新鲜作品：Billboard 200 头尾、Hot 100 尾部都是真实对手量级
{
  const d = newGame({ companyName: '榜单尺度', color: '#333333', logo: 0, startYear: 1984, difficulty: 'normal', seed: 3 });
  for (let i = 0; i < 40; i++) advanceWeek(d);
  const A = d.charts.lastAlbums, S = d.charts.lastSingles;
  const activeA = d.rivals.activeAlbums.filter((r) => !r.ended).length;
  check('对手活跃专辑池 ≥ 190（持续补新作）', activeA >= 190, { activeA });
  check('1984 Billboard 200 冠军点数现实（> 15 万）', A[0].points > 150000, { p1: Math.round(A[0].points), title: A[0].title });
  check('1984 Billboard 200 第 200 名不是 1 张（真实尾部署名 + 数千张量级）', !!A[199] && A[199].metrics.units > 500 && A[199].points > 800, { p200: Math.round(A[199].points), u200: Math.round(A[199].metrics.units ?? 0), isPlayer: A[199].isPlayer });
  check('1984 Hot 100 第 100 名是真实对手作品且有实体量（百点制点数 > 5、周销 > 100）', !!S[99] && S[99].metrics != null && (S[99].metrics!.units ?? 0) > 100 && S[99].points > 5, { len: S.length, p100: Math.round(S[99]?.points ?? 0), hasMetrics: S[99]?.metrics != null, u100: Math.round(S[99]?.metrics?.units ?? 0), isPlayer: S[99]?.isPlayer, title: S[99]?.title });
  check('1984 Hot 100 冠军单曲销量现实（> 5 万张/周）', S[0].metrics.units > 50000, { units: Math.round(S[0].metrics.units) });
}

console.log(fails === 0 ? '\nALL PASS' : `\n${fails} FAILED`);
process.exit(fails === 0 ? 0 : 1);
