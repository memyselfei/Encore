/* r100 增补：同电台同艺人只能播一首
 * - 优先级：新单（releaseAbsWeek 更晚）优先；同周按 release id 字典序小者优先
 * - 同台同艺人冲突：claim 可让新单替换旧单（旧单 status=4、清空该台播放/听众/买播期）；被更高优先级占台则旧作不能加播/买播/保底
 * - 买播报价/单台报价/实际买播、周结算的拍台/有机加播/保底、周对账与旧存档清理全部遵守
 */
import { newGame } from '../src/game/sim';
import { makeRng, type Rng } from '../src/game/rng';
import { baseRelease } from '../src/game/releases';
import {
  RADIO_BUY_WEEKS, buyRadioStations, claimRadioStationForRelease, ensureUsRadio, findArtistStationConflict,
  processUsRadioWeek, radioBuyQuote, radioBuyStationQuote, radioReleaseOutranks, reconcileRadioStationExclusivity,
  refundOrphanRadioPlans, usRadioStationUniverse,
} from '../src/game/radiopromo';
import type { Artist, GameState, Release } from '../src/game/types';

let fails = 0, oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { if (cond) oks++; else fails++; console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`); };
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const near = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) < eps;

function makeArtist(d: GameState, id: string, name: string): Artist {
  const a: any = clone(d.scoutPool[0].artist);
  a.id = id; a.name = name;
  a.fame = 78; a.fans = 4_000_000; a.diehardFans = 900_000; a.publicRep = 70; a.fandomRep = 68; a.buzz = 46; a.radioRep = 72;
  a.happiness = 70; a.loyalty = 70; a.energy = 95; a.stress = 10; a.fatigue = 0; a.radioBanWeeks = 0;
  a.leftAbsWeek = undefined; a.mastersWithCompany = true; a.policy = 'manual'; a.agentId = null; a.tourId = null; a.booking = null;
  a.traits = []; a.conditions = []; a.genre = 'pop'; a.secondaryGenre = undefined;
  a.contract = { ...(a.contract ?? {}), type: 'full360', signedAbsWeek: 0, startYear: d.date.year, endAbsWeek: d.date.absWeek + 520, advance: 0, royalty: 0.15, publishingShare: 0.25, bookingShare: 0.2, recouped: 0, totalPaid: 0, totalEarned: 0, albumsRequired: 0, albumsDelivered: 0, albumDeliveryReleaseIds: [], overdueNotified: false };
  d.artists.push(a);
  return a;
}

function makeWorld(seed: number) {
  const d = newGame({ companyName: 'r100-radio', color: '#333333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed });
  d.label.cash = 80_000_000;
  d.rivals.labels = []; d.rivals.artists = []; d.rivals.activeSingles = []; d.rivals.activeAlbums = [];
  d.charts.lastSingles = []; d.charts.lastAlbums = [];
  d.pendingEvents = [];
  const a = makeArtist(d, 'a_radio', '电台测试歌手');
  return { d, a };
}

function mkRel(d: GameState, a: Artist, id: string, title: string, weeksAgo: number): Release {
  const rel = baseRelease(d, 'single', {
    id, artistId: a.id, projectId: `p_${id}`, title, genre: 'pop',
    releaseAbsWeek: d.date.absWeek - weeksAgo, releaseYear: d.date.year, launched: true, onSale: true,
    weeksSinceRelease: weeksAgo, heat: 72, radioMomentum: 0.62, formats: ['digitalSingle'], streaming: true,
  });
  d.releases.push(rel);
  return rel;
}

function putActive(d: GameState, rel: Release, stationId: string, status: 2 | 3 = 2, patch: Record<string, unknown> = {}) {
  const ur = ensureUsRadio(rel);
  ur.stations[stationId] = {
    status, spins: 52, spinsPrev: 48, audienceM: 1.1, audiencePrev: 1.0, addsWeek: false, weeksOn: 3, visits: 1,
    firstAddAbsWeek: d.date.absWeek - 3, peakSpins: 60, share: 0.08, lastOutcome: 'added', lastOutcomeWeek: d.date.absWeek - 1,
    spinTier: 'medium', downWeeks: 0, recurrent: false, ...patch,
  } as any;
  return ur.stations[stationId];
}

function forceRng(seed = 7): Rng {
  const base: any = makeRng(seed);
  return { ...base, chance: () => true } as Rng;
}

function ctxOf(d: GameState, airplay = 20) {
  return { absWeek: d.date.absWeek, year: d.date.year, week: d.date.week, airplay, quality: 82, hook: 82 };
}

/* ============================== 1) 优先级 / 冲突 / 让位 ============================== */
{
  const { d, a } = makeWorld(101);
  const abs = d.date.absWeek;
  const universe = usRadioStationUniverse(d);
  const st = universe[0], st2 = universe[1];
  const old = mkRel(d, a, 'r_old', '旧单曲', 6);
  const newer = mkRel(d, a, 'r_new', '新单曲', 1);
  const tieA = mkRel(d, a, 'r_aa', '同周A', 2);
  const tieB = mkRel(d, a, 'r_bb', '同周B', 2);
  check('优先级：发行更晚者优先；同周发行按 release id 字典序小者优先（确定性）',
    radioReleaseOutranks(newer, old) && !radioReleaseOutranks(old, newer)
    && radioReleaseOutranks(tieA, tieB) && !radioReleaseOutranks(tieB, tieA) && !radioReleaseOutranks(tieA, tieA),
    { newerVsOld: radioReleaseOutranks(newer, old), tieA: radioReleaseOutranks(tieA, tieB) });

  // 旧单在播且处于买播期；新单 claim → 新单获准，旧单 status=4、播放/听众/买播期清空
  putActive(d, old, st.id, 3, { boughtUntilAbs: abs + 2, boughtAtAbs: abs - 1 });
  const claim = claimRadioStationForRelease(d, newer, st.id, abs);
  const oldP = old.usRadio!.stations[st.id];
  check('新单 claim：替换旧单（旧单 status=4、spins/audience/share=0、买播期清空、不可再被视为在播）',
    claim.allowed && claim.replaced.length === 1 && claim.replaced[0].id === old.id
    && oldP.status === 4 && oldP.spins === 0 && oldP.audienceM === 0 && oldP.share === 0 && oldP.boughtUntilAbs === undefined && oldP.boughtAtAbs === undefined
    && findArtistStationConflict(d, newer, st.id) === null,
    { allowed: claim.allowed, replaced: claim.replaced.map((r) => r.id), status: oldP.status, spins: oldP.spins, bought: oldP.boughtUntilAbs });

  // 新单占台后：旧单不能夺台；claim(旧单) 返回 blocked 并让旧单让位（即使旧单被旧存档写成在播）
  putActive(d, newer, st.id, 2);
  const conflictOld = findArtistStationConflict(d, old, st.id);
  const blocked = claimRadioStationForRelease(d, old, st.id, abs);
  check('被更高优先级占台：旧单识别冲突、claim 不获准且不替换新单；若旧单也在播则旧单被清下',
    conflictOld?.id === newer.id && !blocked.allowed && blocked.blockedBy?.id === newer.id
    && newer.usRadio!.stations[st.id].status === 2,
    { conflict: conflictOld?.id, allowed: blocked.allowed, blockedBy: blocked.blockedBy?.id, newerStatus: newer.usRadio?.stations[st.id]?.status });
  putActive(d, old, st.id, 3);
  const blocked2 = claimRadioStationForRelease(d, old, st.id, abs);
  check('同台并存（旧存档冲突）时旧单 claim 被拒并立即清下旧单，新单保持原状',
    !blocked2.allowed && old.usRadio!.stations[st.id].status === 4 && old.usRadio!.stations[st.id].spins === 0 && newer.usRadio!.stations[st.id].status === 2);

  // 同周 tie：id 小者占台，id 大者不能加播；若并存则大者被清下（先把更晚发行的 r_new 下播，单独验证同周优先）
  newer.usRadio!.stations[st.id].status = 4;
  putActive(d, tieB, st.id, 2);
  const tieReplace = claimRadioStationForRelease(d, tieA, st.id, abs);
  putActive(d, tieA, st.id, 2); // claim 只负责清退旧作；调用方随后把本作设为在播（与真实加播/买播流程一致）
  const tieBlocked = claimRadioStationForRelease(d, tieB, st.id, abs);
  check('同周发行同艺人：id 小者（r_aa）替换/压过 id 大者（r_bb），后者 claim 被拒',
    tieReplace.allowed && tieReplace.replaced.some((r) => r.id === tieB.id) && !tieBlocked.allowed && tieBlocked.blockedBy?.id === 'r_aa',
    { replaced: tieReplace.replaced.map((r) => r.id), blockedBy: tieBlocked.blockedBy?.id });

  // 其他艺人 / 已售曲库不计入冲突
  const b = makeArtist(d, 'a_other', '别家歌手');
  const otherRel = mkRel(d, b, 'r_other', '别家单曲', 3);
  putActive(d, otherRel, st2.id, 2);
  const stale = mkRel(d, a, 'r_stale', '已售曲库', 4);
  stale.soldCatalog = true;
  putActive(d, stale, st2.id, 2);
  const otherConflict = findArtistStationConflict(d, otherRel, st2.id);
  const claimOther = claimRadioStationForRelease(d, otherRel, st2.id, abs);
  check('同台同艺人规则只约束同一艺人：其他艺人可共用同台；已售曲库旧作不计入冲突',
    otherConflict === null && claimOther.allowed && stale.usRadio!.stations[st2.id].status === 2,
    { otherConflict: otherConflict?.id ?? null, allowed: claimOther.allowed });
}

/* ============================== 2) 买播报价 / 单台报价 / 实际买播 ============================== */
{
  const { d, a } = makeWorld(202);
  const abs = d.date.absWeek;
  const universe = usRadioStationUniverse(d);
  const old = mkRel(d, a, 'r_old', '旧单曲', 4);
  const newer = mkRel(d, a, 'r_new', '新单曲', 1);
  for (const st of universe) putActive(d, newer, st.id, 2);

  const sqOld = radioBuyStationQuote(d, old, universe[0].id);
  const qOld = radioBuyQuote(d, old, 'regional');
  const buyOld = buyRadioStations(d, makeRng(222), old.id, [universe[0].id]);
  const qNew = radioBuyQuote(d, newer, 'regional');
  const sqNew = radioBuyStationQuote(d, newer, universe[0].id);
  check('新单占满电台时：旧单单台报价被拦截（同台同艺人，点名在播新单）；打包报价无可用台；直接买播被拒',
    !!sqOld.blocked && sqOld.blocked.includes('同台同艺人') && sqOld.blocked.includes(newer.title)
    && qOld.stations.length === 0 && !!qOld.blocked && qOld.blocked.includes('同台同艺人')
    && !buyOld.ok && (buyOld.error ?? '').includes('同台同艺人') && near(d.label.cash, 80_000_000, 1),
    { stationBlock: sqOld.blocked, pkgStations: qOld.stations.length, pkgBlock: qOld.blocked, buyErr: buyOld.error });
  check('新单自己买播不被自己占台阻挡：打包报价有可选台且无 blocked，单台报价无 blocked',
    qNew.stations.length > 0 && !qNew.blocked && !sqNew.blocked && qNew.stationCount === qNew.stations.length,
    { newStations: qNew.stationCount, newBlock: qNew.blocked, sqNew: sqNew.blocked });
}

{
  // 新单买播可直接替换旧单买播期；旧单在该台被清下、购买花费入账
  const build = () => {
    const { d, a } = makeWorld(303);
    const abs = d.date.absWeek;
    const universe = usRadioStationUniverse(d);
    const st = universe[0].id;
    const old = mkRel(d, a, 'r_old', '旧单曲', 5);
    const newer = mkRel(d, a, 'r_new', '新单曲', 1);
    putActive(d, old, st, 3, { boughtUntilAbs: abs + 2, boughtAtAbs: abs - 1 });
    return { d, a, abs, st, old, newer };
  };
  let picked: { d: GameState; a: Artist; abs: number; st: string; old: Release; newer: Release; seed: number; res: any } | null = null;
  for (let seed = 1; seed <= 80 && !picked; seed++) {
    const w = build();
    const sq = radioBuyStationQuote(w.d, w.newer, w.st);
    if (sq.blocked) continue;
    const res = buyRadioStations(w.d, makeRng(seed), w.newer.id, [w.st]);
    if (res.ok && !res.caught) picked = { ...w, seed, res };
  }
  check('新单（更晚发行）对旧单占用的电台报价不拦截，且可直接买播成功', !!picked, picked ? { seed: picked.seed, cost: picked.res.cost } : '未找到非曝光种子');
  if (picked) {
    const { d, abs, st, old, newer, res } = picked;
    const oldP = old.usRadio!.stations[st];
    const newP = ensureUsRadio(newer).stations[st];
    check('新单买播替换旧单：旧单 status=4、买播期清空；新单获得 4 周强制 Power（boughtUntilAbs = 当前周 + 3）',
      oldP.status === 4 && oldP.boughtUntilAbs === undefined && oldP.spins === 0
      && newP.status === 3 && newP.boughtUntilAbs === abs + RADIO_BUY_WEEKS - 1 && newP.boughtAtAbs === abs
      && res.stationIds.length === 1 && res.stationIds[0] === st,
      { old: { status: oldP.status, bought: oldP.boughtUntilAbs, spins: oldP.spins }, new: { status: newP.status, bought: newP.boughtUntilAbs, at: newP.boughtAtAbs } });

    // 替换后再验报价：旧单已不能在该台买播（被新单占台）
    const sqOldAfter = radioBuyStationQuote(d, old, st);
    check('替换后旧单在该台买播报价被同台同艺人规则拦截',
      !!sqOldAfter.blocked && sqOldAfter.blocked.includes('同台同艺人'), { blocked: sqOldAfter.blocked });
  }
}

/* ============================== 3) 全量对账 / 旧存档清理 ============================== */
{
  const { d, a } = makeWorld(404);
  const universe = usRadioStationUniverse(d);
  const stA = universe[0].id, stB = universe[1].id;
  const r1 = mkRel(d, a, 'r1_old', '最早单曲', 9);
  const r2 = mkRel(d, a, 'r2_mid', '中间单曲', 5);
  const r3 = mkRel(d, a, 'r3_new', '最新单曲', 1);
  // 旧存档脏数据：stA 上三首同艺人都在播；stB 上最早与中间都在播
  putActive(d, r1, stA, 2, { spins: 30, boughtUntilAbs: d.date.absWeek + 1 });
  putActive(d, r2, stA, 3, { spins: 55 });
  putActive(d, r3, stA, 2, { spins: 40 });
  putActive(d, r1, stB, 3, { spins: 44 });
  putActive(d, r2, stB, 2, { spins: 21 });
  const dropped = reconcileRadioStationExclusivity(d);
  const activeAt = (rel: Release, sid: string) => { const p = rel.usRadio?.stations?.[sid]; return p && (p.status === 2 || p.status === 3); };
  check('全量对账：同台同艺人多首只保留优先级最高者（stA 留最新、stB 留中间；共清下 3 首），旧单播放/买播清零',
    dropped === 3 && activeAt(r3, stA) && !activeAt(r2, stA) && !activeAt(r1, stA) && activeAt(r2, stB) && !activeAt(r1, stB)
    && r1.usRadio!.stations[stA].spins === 0 && r1.usRadio!.stations[stA].boughtUntilAbs === undefined
    && r2.usRadio!.stations[stA].status === 4 && r1.usRadio!.stations[stB].status === 4,
    { dropped, stA: [r1, r2, r3].map((r) => r.usRadio?.stations[stA]?.status), stB: [r1, r2, r3].map((r) => r.usRadio?.stations[stB]?.status ?? null) });

  // 再制造冲突，通过 refundOrphanRadioPlans（周初清理入口）触发对账
  putActive(d, r1, stA, 2, { spins: 33 });
  const before = r1.usRadio!.stations[stA].status;
  const n = refundOrphanRadioPlans(d);
  check('refundOrphanRadioPlans 兜底对账：旧存档同台冲突在周初清理（r1 从 stA 清下，r3 保留）',
    before === 2 && n >= 1 && r1.usRadio!.stations[stA].status === 4 && r3.usRadio!.stations[stA].status === 2,
    { n, before, after: r1.usRadio!.stations[stA].status });
}

/* ============================== 4) 周结算：拍台 / 有机加播 / 保底全部遵守 ============================== */
{
  // 4a) 新单占满全美电台 + 强制全部成功：旧单拍台 4 站全部 no_add，有机加播 0，保底也无法上台
  const { d, a } = makeWorld(505);
  const abs = d.date.absWeek;
  const universe = usRadioStationUniverse(d);
  const old = mkRel(d, a, 'r_old', '旧单曲', 6);
  const newer = mkRel(d, a, 'r_new', '新单曲', 1);
  for (const st of universe) putActive(d, newer, st.id, 2, { spins: 45 });
  const urOld = ensureUsRadio(old);
  urOld.plan = { tier: 'regional', label: '区域扫台', icon: '🚐', cost: 1200, visitsTarget: 4, bookedWeekAbs: abs, bookedYear: d.date.year, bookedWeek: d.date.week };
  old.heat = 88; old.radioMomentum = 0.9; old.weeksSinceRelease = 6;
  const resOld = processUsRadioWeek(d, old, a, forceRng(51), ctxOf(d, 24));
  const active = (rel: Release, sid: string) => { const p = rel.usRadio?.stations?.[sid]; return p && (p.status === 2 || p.status === 3); };
  const trip = resOld.manualTrip;
  const blockedNotes = (trip?.items ?? []).filter((it) => it.outcome === 'no_add' && it.note.includes('同台同艺人'));
  const newerStillAll = universe.every((st) => active(newer, st.id));
  const oldActiveAny = universe.some((st) => active(old, st.id));
  check('周结算（旧单被新单占满电台）：拍台 4 站全部 no_add 并说明同台同艺人；有机加播 0；保底不破例；旧单 0 在播台',
    !!trip && trip.visitsDone === 4 && trip.adds === 0 && blockedNotes.length === 4
    && resOld.log.organicAdds === 0 && resOld.log.activeStations === 0 && !oldActiveAny && newerStillAll,
    { visits: trip?.visitsDone, adds: trip?.adds, blocked: blockedNotes.length, organic: resOld.log.organicAdds, activeStations: resOld.log.activeStations, oldActiveAny, newerStillAll, outcomes: trip?.items.map((x) => x.outcome) });
}

{
  // 4b) 旧单占满电台，新单拍台：新单按优先级替换旧单；结果中不能出现同台同艺人多首在播
  const { d, a } = makeWorld(606);
  const abs = d.date.absWeek;
  const universe = usRadioStationUniverse(d);
  const old = mkRel(d, a, 'r_old', '旧单曲', 7);
  const newer = mkRel(d, a, 'r_new', '新单曲', 1);
  for (const st of universe) putActive(d, old, st.id, 3, { spins: 60, boughtUntilAbs: abs + 1, boughtAtAbs: abs - 1 });
  const urNew = ensureUsRadio(newer);
  urNew.plan = { tier: 'regional', label: '区域扫台', icon: '🚐', cost: 1200, visitsTarget: 4, bookedWeekAbs: abs, bookedYear: d.date.year, bookedWeek: d.date.week };
  newer.heat = 84; newer.radioMomentum = 0.85; newer.weeksSinceRelease = 1;
  const resNew = processUsRadioWeek(d, newer, a, forceRng(61), ctxOf(d, 26));
  const active = (rel: Release, sid: string) => { const p = rel.usRadio?.stations?.[sid]; return p && (p.status === 2 || p.status === 3); };
  const overlap = universe.filter((st) => active(old, st.id) && active(newer, st.id));
  const visitedReplaced = (resNew.manualTrip?.items ?? []).filter((it) => it.outcome === 'added' && it.note.includes('替换下旧单曲'));
  const newerActive = universe.filter((st) => active(newer, st.id)).length;
  const oldActive = universe.filter((st) => active(old, st.id)).length;
  const oldReplacedStation = (resNew.manualTrip?.items ?? []).find((it) => it.outcome === 'added');
  const oldP = oldReplacedStation ? old.usRadio?.stations?.[oldReplacedStation.stationId] : undefined;
  check('周结算（新单反攻）：拍台遇到旧单的电台按新单优先替换（旧单 status=4、买播清空），全美无任何电台同台同艺人多首并存',
    resNew.log.adds > 0 && newerActive >= 4 && overlap.length === 0 && oldActive + newerActive === universe.length
    && visitedReplaced.length >= 1 && !!oldP && oldP.status === 4 && oldP.spins === 0 && oldP.boughtUntilAbs === undefined,
    { adds: resNew.log.adds, newerActive, oldActive, overlap: overlap.length, replacedNotes: visitedReplaced.length, oldP: oldP ? { status: oldP.status, spins: oldP.spins, bought: oldP.boughtUntilAbs } : null });
}

function neverRng(seed = 9): Rng {
  const base: any = makeRng(seed);
  return { ...base, chance: () => false } as Rng;
}

/* ============================== 5) 同周先后结算：旧单正在播，新单同周抢台后逐台合计仍与当周日志/听众一致 ============================== */
{
  const { d, a } = makeWorld(707);
  const abs = d.date.absWeek;
  const universe = usRadioStationUniverse(d);
  const st0 = universe[0].id, st1 = universe[1].id;
  const old = mkRel(d, a, 'r_old', '旧单曲', 4);
  const newer = mkRel(d, a, 'r_new', '新单曲', 0);
  old.radioMomentum = 0.86; old.heat = 82; old.weeksSinceRelease = 4;
  putActive(d, old, st0, 2); putActive(d, old, st1, 3);
  old.metrics.airplay = 12;
  const resOld = processUsRadioWeek(d, old, a, neverRng(71), ctxOf(d, 12));
  const sumAud = (rel: Release) => Object.values(rel.usRadio?.stations ?? {}).reduce((t, p: any) => t + (p.audienceM || 0), 0);
  const sumSpins = (rel: Release) => Object.values(rel.usRadio?.stations ?? {}).reduce((t, p: any) => t + (p.spins || 0), 0);
  const activeCount = (rel: Release) => Object.values(rel.usRadio?.stations ?? {}).filter((p: any) => p.status === 2 || p.status === 3).length;
  const beforeOk = resOld.log.activeStations === 2 && near(sumAud(old), 12, 1e-6) && old.usRadio!.lastProcessedAbs === abs;
  // 同周稍后：新单（更晚发行）抢走 st0 → 旧单该台 status=4，但本周已结算的播放/听众必须保留给逐台合计，只从在播台数扣除
  const claim = claimRadioStationForRelease(d, newer, st0, abs);
  putActive(d, newer, st0, 2);
  const oldP0: any = old.usRadio?.stations?.[st0];
  const afterOk = claim.allowed && !!oldP0 && oldP0.status === 4 && oldP0.spins > 0 && oldP0.audienceM > 0
    && near(sumAud(old), 12, 1e-6) && near(sumSpins(old), old.usRadio?.currentWeek?.spins ?? -1, 1e-6)
    && activeCount(old) === (old.usRadio?.currentWeek?.activeStations ?? -1) && old.usRadio?.currentWeek?.activeStations === 1
    && old.usRadio!.history![old.usRadio!.history!.length - 1].activeStations === 1;
  check('同周先结算旧单、后结算新单抢台：旧单 status=4 且买播/促销清空，但本周逐台听众/播放合计仍等于当周日志（在播台数同步 −1），不破坏账实一致',
    beforeOk && afterOk,
    { beforeOk, afterOk, oldP0: oldP0 ? { status: oldP0.status, spins: oldP0.spins, aud: +oldP0.audienceM.toFixed(2) } : null, sumAud: +sumAud(old).toFixed(2), logAud: 12, sumSpins: Math.round(sumSpins(old)), logSpins: Math.round(old.usRadio?.currentWeek?.spins ?? 0), logActive: old.usRadio?.currentWeek?.activeStations, activeCount: activeCount(old) });
}

console.log(`\n==== r100 电台限播规则结果：${oks} PASS / ${fails} FAIL ====`);
if (fails > 0) process.exit(1);
