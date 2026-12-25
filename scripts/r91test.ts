/* r91 回归：艺人「人气 / 知名度」像单曲专辑热度一样会退热 + 打单持续为专辑维持热度
 * 1) nextArtistFame 纯函数：高于均衡值按 2%/周退热（半衰期约 34 周），低于均衡值缓慢回升，最终收敛到基本盘不穿底
 * 2) artistFameEquilibrium：基本盘（死忠 / 粉丝 / 历史成绩 / 巅峰档位 / 目录）+ 当红支撑（活跃作品热度与榜位、巡演、通告、打单期、代言、话题）
 * 3) 实测：高知名度艺人空窗 26 周明显回落但高于基本盘；在制企划期间不扣名气
 * 4) 打单维持专辑热度：同企划单曲按热度 / 名次 / 电台 / 发行周数为专辑每周补热（单曲越红补得越多；退热后补热下降）
 * 5) 引擎接通：真实发专 → 后续打单曲上线后专辑周历史的 heatSupport > 0 */
import { newGame, advanceWeek, artistFameEquilibrium, nextArtistFame } from '../src/game/sim';
import { albumSingleHeatSupportDetail, albumSingleHeatSupport } from '../src/game/releases';
import { demandForType } from '../src/game/artists';
import { signArtistAction, createProjectAction, releaseAlbumAction, releaseSingleAction } from '../src/game/actions';
import type { Artist, GameState, Release } from '../src/game/types';

let fails = 0, oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { if (cond) oks++; else fails++; console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`); };
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

function addArtist(d: GameState, patch: Partial<Artist> = {}, id = 'a_r91'): Artist {
  const a = clone(d.scoutPool[0].artist);
  a.id = id; a.name = '测试歌手_' + id; a.traits = []; a.conditions = []; a.energy = 90; a.stress = 10; a.happiness = 65; a.fatigue = 0; a.creativity = 60;
  a.fame = 16; a.fans = 12_000; a.diehardFans = 2_000; a.publicRep = 58; a.fandomRep = 58; a.buzz = 18; a.policy = 'rest'; a.assignment = 'rest'; a.agentId = null; a.autoProduce = false;
  a.tourId = null; a.booking = null; a.promoCycle = null; a.training = null; a.rehab = null; a.reinvention = null; a.mediaPenaltyWeeks = 0;
  a.contract = { ...a.contract, type: 'full360', startYear: d.date.year, endAbsWeek: d.date.absWeek + 52 * 8, advance: 0, royalty: 0.15, publishingShare: 0.5, bookingShare: 0.25, recouped: 0, albumsRequired: 0, albumsDelivered: 0, albumDeliveryReleaseIds: [] } as any;
  Object.assign(a, patch);
  d.artists.push(a);
  return d.artists[d.artists.length - 1];
}
function fakeRel(artistId: string, over: Partial<Release>): Release {
  return {
    id: 'rel_r91_' + Math.random().toString(36).slice(2, 8), artistId, projectId: '', trackIds: [], title: '测试作品', genre: 'pop', kind: 'single',
    launched: true, releaseAbsWeek: 0, releaseYear: 2000, heat: 0, lastSinglePos: null, lastAlbumPos: null, singleRole: 'standalone',
    metrics: { airplay: 0 }, editionType: undefined, compilation: undefined, category: 'standard', soldCatalog: false, ...over,
  } as unknown as Release;
}

/* ============================== 1) 人气漂移纯函数 ============================== */
{
  const hot = nextArtistFame(85, 30, true);
  const rising = nextArtistFame(30, 80, true);
  const risingIdle = nextArtistFame(30, 80, false);
  let f = 95;
  for (let i = 0; i < 600; i++) f = nextArtistFame(f, 30, false);
  check('nextArtistFame：高于均衡值按缺口 2%/周退热（85 → 83.9 @ 均衡 30）；低于均衡值缓慢回升（有支撑 0.6%/周 > 空窗 0.2%/周）',
    Math.abs(hot - 83.9) < 1e-9 && Math.abs(rising - 30.3) < 1e-9 && Math.abs(risingIdle - 30.1) < 1e-9 && rising > risingIdle,
    { hot, rising, risingIdle });
  check('nextArtistFame：长期空窗从 95 退到均衡值 30 附近收敛不穿底（600 周后 ≈ 30.0）', f <= 30.05 && f >= 29.99, { after600: +f.toFixed(4) });
}

/* ============================== 2) 均衡值构成 ============================== */
{
  const d = newGame({ companyName: 'r91eq', color: '#333333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 9101 });
  const a = addArtist(d, { fame: 80, fans: 3_000_000, diehardFans: 500_000, peakTier: 3, statusId: 'superstar' });
  d.releases = [];
  const none = artistFameEquilibrium(d, a);
  d.releases = [fakeRel(a.id, { heat: 92, lastSinglePos: 1, releaseAbsWeek: d.date.absWeek - 6 })];
  const hot = artistFameEquilibrium(d, a);
  d.releases = [fakeRel(a.id, { heat: 20, lastSinglePos: 80, releaseAbsWeek: d.date.absWeek - 40 })];
  const cold = artistFameEquilibrium(d, a);
  d.releases = [fakeRel(a.id, { heat: 0, lastSinglePos: null, releaseAbsWeek: d.date.absWeek - 120 })];
  const gone = artistFameEquilibrium(d, a);
  check('均衡值：当红 #1 新单（6 周 / 热度 92）远高于空窗（约 +55）；退热老歌（40 周 / #80 / 热度 20）支撑明显衰减；超 104 周归零',
    hot.equilibrium > none.equilibrium + 45 && hot.parts.releases > 45 && cold.parts.releases < 10 && cold.parts.releases > 0 && gone.parts.releases === 0 && none.parts.releases === 0,
    { none: +none.equilibrium.toFixed(1), hot: +hot.equilibrium.toFixed(1), cold: +cold.equilibrium.toFixed(1), gone: +gone.equilibrium.toFixed(1) });
  // 巡演 / 通告 / 打单期 / 代言 / 话题都会抬高均衡值
  const partsA = (patch: Partial<Artist>, extra?: (dd: GameState) => void) => {
    const dd = newGame({ companyName: 'r91p', color: '#333333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 9102 });
    const aa = addArtist(dd, { fame: 80, fans: 3_000_000, diehardFans: 500_000, peakTier: 3, ...patch });
    dd.releases = [];
    if (extra) extra(dd);
    return artistFameEquilibrium(dd, aa).equilibrium;
  };
  const baseEq = partsA({});
  const tourEq = partsA({ tourId: 'tour_r91' });
  const bookingEq = partsA({ booking: { offerId: 'bk', type: '综艺', icon: '📺', title: '综艺', weeksLeft: 2, totalWeeks: 2, weeklyFee: 1, energyPerWeek: 0, stressPerWeek: 0, famePerWeek: 0.1, fansPctPerWeek: 0.001 } as any });
  const cycleEq = partsA({ promoCycle: { projectId: 'p', anchorReleaseId: 'r', title: '专辑', kind: 'album', startedAbsWeek: 0, weeksIn: 2, freshness: 100, singlesReleased: 1, preSingles: 0 } as any });
  const buzzEq = partsA({ buzz: 70 });
  const endorseEq = partsA({}, (dd) => { dd.endorsements = { offers: [], active: [{ id: 'e1', artistId: 'a_r91', weeksLeft: 5 } as any], history: [], nextOfferAbsWeek: 0, lastRefreshAbsWeek: 0, totalEarned: 0 }; });
  check('均衡值支撑项：巡演 / 通告 / 打单期 / 代言 / 高话题均抬高均衡值（在制 / 曝光让名气更抗退热）',
    tourEq > baseEq + 7 && bookingEq > baseEq + 3 && cycleEq > baseEq + 5 && buzzEq > baseEq + 4 && endorseEq > baseEq + 2,
    { baseEq: +baseEq.toFixed(1), tourEq: +tourEq.toFixed(1), bookingEq: +bookingEq.toFixed(1), cycleEq: +cycleEq.toFixed(1), buzzEq: +buzzEq.toFixed(1), endorseEq: +endorseEq.toFixed(1) });
  // 基本盘：传奇（1.5M 死忠 + 冠军/奖项/目录）明显高于新人；新人保底低
  const dd = newGame({ companyName: 'r91leg', color: '#333333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 9103 });
  const rookie = addArtist(dd, { fame: 10, fans: 30_000, diehardFans: 3_000, peakTier: 0, history: { ...dd.scoutPool[0].artist.history, no1Singles: 0, top10Singles: 0, awards: 0, singlesReleased: 0, albumsReleased: 0 } }, 'a_rookie');
  const legend = addArtist(dd, { fame: 85, fans: 20_000_000, diehardFans: 1_500_000, peakTier: 5, history: { ...dd.scoutPool[0].artist.history, no1Singles: 8, top10Singles: 15, awards: 12, singlesReleased: 40, albumsReleased: 12 } }, 'a_legend');
  dd.releases = [];
  const le = artistFameEquilibrium(dd, legend), re = artistFameEquilibrium(dd, rookie);
  check('基本盘（legacy）：传奇（150 万死忠 / 5 档 / 8 冠单 / 12 奖 / 完整目录）≈ 55 上限，远高于新人（< 10）',
    le.legacy > 50 && re.legacy < 10 && le.equilibrium > re.equilibrium + 40, { legend: +le.legacy.toFixed(1), rookie: +re.legacy.toFixed(1) });
}

/* ============================== 3) 空窗退热实测 + 在制企划不扣名气 ============================== */
{
  const d = newGame({ companyName: 'r91gap', color: '#333333', logo: 0, startYear: 2000, difficulty: 'sandbox', seed: 9111 });
  const a = addArtist(d, { fame: 82, fans: 5_000_000, diehardFans: 1_000_000, peakTier: 4, statusId: 'superstar', buzz: 10 });
  const f0 = a.fame;
  const eq0 = artistFameEquilibrium(d, a);
  const snaps: number[] = [];
  for (let i = 1; i <= 52; i++) { advanceWeek(d); if (i === 13 || i === 26 || i === 52) snaps.push(+a.fame.toFixed(1)); }
  check('空窗退热实测：82 知名度一线艺人无新作 / 无演出，13 周 / 26 周 / 52 周逐步回落（约 −10 / −17 / −27），52 周后仍高于基本盘 ~40',
    snaps[0] < f0 - 7 && snaps[1] < snaps[0] - 4 && snaps[2] < snaps[1] - 6 && a.fame > eq0.legacy - 0.5 && a.fame < 65,
    { before: f0, at13: snaps[0], at26: snaps[1], at52: snaps[2], legacy: +eq0.legacy.toFixed(1), tags: a.statusId });

  // 在制企划期间不扣名气：同条件艺人挂一个在录企划，13 周后人气基本保持
  const d2 = newGame({ companyName: 'r91wip', color: '#333333', logo: 0, startYear: 2000, difficulty: 'sandbox', seed: 9112 });
  const b = addArtist(d2, { fame: 82, fans: 5_000_000, diehardFans: 1_000_000, peakTier: 4, statusId: 'superstar', buzz: 10 }, 'a_wip');
  const prod = d2.producers[0];
  const created = createProjectAction(d2, { artistId: b.id, type: 'album', genre: b.genre, theme: '爱情', producerId: prod.id, studioTier: 1, ghostWriter: false, approach: 'standard', trackCount: 8, explicitPlan: 'clean', autoRelease: false } as never);
  const proj = d2.projects.find((p) => p.id === created.projectId)!;
  proj.weeksTotal = 60; proj.weeksLeft = 60; proj.progress = 0; // 人为拉长录制周期，观察在制期间人气
  for (let i = 1; i <= 13; i++) advanceWeek(d2);
  check('在制企划期间不算空窗：录制期内不扣名气（13 周后仍 ≥ 80，对比同条件空窗艺人已掉到 ~72）',
    proj.status === 'recording' && b.fame >= 80 && b.fame > snaps[0] + 5, { wipFame: +b.fame.toFixed(1), gapFame13: snaps[0], projStatus: proj.status, prog: Math.round(proj.progress) });
}

/* ============================== 4) 打单维持专辑热度：纯函数 ============================== */
{
  const d = newGame({ companyName: 'r91heat', color: '#333333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 9121 });
  const now = d.date.absWeek;
  const album = fakeRel('x', { id: 'alb_r91', kind: 'album', projectId: 'proj_r91', releaseAbsWeek: now - 26, heat: 30 });
  album.editionType = undefined; album.compilation = undefined; album.category = 'standard';
  const mk = (id: string, heat: number, pos: number | null, age: number, air = 20, role = 'promo') => fakeRel('x', { id, title: '单曲_' + id, projectId: 'proj_r91', releaseAbsWeek: now - age, heat, lastSinglePos: pos, singleRole: role, metrics: { airplay: air } as any });
  const run = (singles: Release[]) => { d.releases = [album, ...singles]; return albumSingleHeatSupportDetail(d, album, now); };
  const zero = run([]);
  const hot = run([mk('hot', 90, 1, 5, 40)]);
  const mid = run([mk('mid', 58, 18, 12, 15)]);
  const cold = run([mk('cold', 18, null, 30, 2)]);
  const stale = run([mk('stale', 90, 1, 80, 40)]);
  const multi = run([mk('s1', 90, 1, 5, 40), mk('s2', 62, 9, 3, 18, 'pre')]);
  check('打单维持热度：无同企划单曲 = 0；#1 新单（热度 90）每周约 +6.2 补热；中位在榜单曲约 +3.5；退热单曲（热度 18 / 未上榜）仅约 +0.5；80 周老单大幅衰减',
    zero.total === 0 && hot.total > 5.8 && hot.total < 6.5 && mid.total > 2.5 && mid.total < 4.5 && cold.total < 1.2 && stale.total < hot.total * 0.5,
    { zero: zero.total, hot: +hot.total.toFixed(2), mid: +mid.total.toFixed(2), cold: +cold.total.toFixed(2), stale: +stale.total.toFixed(2) });
  check('打单维持热度：多首同企划单曲叠加（#1 + 先行曲 Top10）补热更高但受上限 +11/周 约束；albumSingleHeatSupport 与明细 total 一致；不同企划 / 特别版不计入',
    multi.total > hot.total + 1.5 && multi.total <= 11 && multi.items.length === 2 && Math.abs(albumSingleHeatSupport(d, album, now) - multi.total) < 1e-9,
    { multi: +multi.total.toFixed(2), items: multi.items.map((i) => ({ t: i.title, c: i.contribution, str: i.strength })) });
  d.releases = [album, fakeRel('x', { id: 'other', projectId: 'other_proj', kind: 'single', releaseAbsWeek: now - 3, heat: 95, lastSinglePos: 1, singleRole: 'promo' })];
  const otherProj = albumSingleHeatSupport(d, album, now);
  check('打单维持热度：不同企划的单曲不给专辑补热（只认同 projectId）', otherProj === 0, { otherProj });
}

/* ============================== 5) 引擎接通：真实发专 → 后续打单曲上线后专辑周历史记录 heatSupport ============================== */
{
  const d = newGame({ companyName: 'r91engine', color: '#333333', logo: 0, startYear: 1995, difficulty: 'sandbox', seed: 9131 });
  d.label.cash += 200_000_000; d.label.fame = 82;
  advanceWeek(d);
  const cand = d.scoutPool[0]; const terms = demandForType(cand, 'full360');
  const sr = signArtistAction(d, cand.id, { ...terms, advance: 0 });
  if (!sr.ok) signArtistAction(d, cand.id, { ...terms });
  const a = d.artists[0];
  a.fame = 86; a.fans = 7_000_000; a.diehardFans = 1_200_000; a.energy = 100; a.stress = 0; a.policy = 'manual'; a.autoProduce = false;
  const prod = d.producers.find((p) => p.genres.includes(a.genre)) ?? d.producers[0];
  const created = createProjectAction(d, { artistId: a.id, type: 'album', genre: a.genre, theme: '爱情', producerId: prod.id, studioTier: 2, ghostWriter: false, approach: 'standard', trackCount: 4, explicitPlan: 'clean', autoRelease: false } as never);
  const proj = d.projects.find((p) => p.id === created.projectId)!;
  let guard = 0; while (proj.status === 'recording' && guard++ < 40) advanceWeek(d);
  const albRes = releaseAlbumAction(d, proj.id, {});
  const albumRel = d.releases.find((r) => r.id === albRes.releaseId)!;
  for (let i = 0; i < 3 && !albumRel.launched; i++) advanceWeek(d);
  check('引擎接通准备：专辑正式发行并完成首周结算（history 记录 heatSupport = 0：尚无同企划单曲）',
    albRes.ok && albumRel.launched && albumRel.history.length >= 1 && albumRel.history[albumRel.history.length - 1].heatSupport === 0,
    { ok: albRes.ok, launched: albumRel.launched, hist: albumRel.history.length, hs: albumRel.history[albumRel.history.length - 1]?.heatSupport });
  // 后续打单曲上线
  const followRes = releaseSingleAction(d, proj.id, proj.tracks[1].id, { salesPlan: 'wide' });
  const followRel = d.releases.find((r) => r.id === followRes.releaseId)!;
  const heatBefore = albumRel.heat;
  advanceWeek(d);
  const lastRec = albumRel.history[albumRel.history.length - 1];
  const hs = lastRec?.heatSupport ?? 0;
  check('打单维持热度接通：后续单曲上线后，专辑周结算 history 记录 heatSupport > 0（同企划单曲按热度为专辑补热），且专辑热度高于同期仅衰减的结果',
    followRes.ok && followRel.launched && followRel.singleRole === 'promo' && hs > 0.5 && albumRel.heat > heatBefore * 0.65,
    { followOk: followRes.ok, hs, heatBefore: +heatBefore.toFixed(1), heatAfter: +albumRel.heat.toFixed(1), singleHeat: +followRel.heat.toFixed(1) });
  // 把单曲热度调低后下一周补热应明显下降（退热 → 专辑失去维持）
  followRel.heat = 8; followRel.lastSinglePos = null; followRel.metrics.airplay = 0;
  advanceWeek(d);
  const hsCold = albumRel.history[albumRel.history.length - 1]?.heatSupport ?? 0;
  check('单曲退热后补热随之下降：把后续单曲热度压到 8 且不在榜后，下一周专辑 heatSupport 明显低于上线当周',
    hsCold < hs && hsCold <= 1.5, { hsHot: hs, hsCold });
}

console.log(`\n==== r91 结果：${oks} PASS / ${fails} FAIL ====`);
if (fails > 0) process.exit(1);
