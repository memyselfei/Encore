/* r100：专辑长卖曲线（各市场/年代/质量）+ 2 年打单/豪华版窗口 + 离开艺人实时状态与回签 */
import { newGame, healStuckProjects } from '../src/game/sim';
import { makeRng } from '../src/game/rng';
import { albumLongevityParams, albumLongevityShapeAt, albumLegsRegionNote } from '../src/game/albumlegs';
import {
  RELEASE_PROMO_WINDOW_WEEKS, releasePromoWindow, releasePromoBlocker, canCreateEdition,
} from '../src/game/releases';
import { specialStatus } from '../src/game/specials';
import {
  ALUMNI_RESIGN_COOLDOWN_WEEKS, ensureAlumniLife, processAlumniWeek, alumniLifeView, alumniResignCheck,
} from '../src/game/alumni';
import { resignAlumniAction } from '../src/game/actions';

let fails = 0, oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { if (cond) oks++; else fails++; console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`); };
const makeGame = (seed: number, year = 2020) => newGame({ companyName: 'r100', color: '#333333', logo: 0, startYear: year, difficulty: 'sandbox', seed });

/* ============================== 1) 专辑长卖曲线：地区/年代/质量差异 ============================== */
{
  const opts = { diehardRatio: 0.4, fame: 75 };
  const us84 = albumLongevityParams('us', 1984, 88, opts);
  const uk84 = albumLongevityParams('uk', 1984, 88, opts);
  const eu84 = albumLongevityParams('europe', 1984, 88, opts);
  const jp98 = albumLongevityParams('japan', 1998, 88, opts);
  const kr20 = albumLongevityParams('korea', 2020, 88, opts);
  const us20 = albumLongevityParams('us', 2020, 88, opts);
  const us84low = albumLongevityParams('us', 1984, 62, opts);
  const shapeAt = (p: any, wk: number) => albumLongevityShapeAt(p, wk, 8); // 热度退到 8 后的长尾水位
  const basePeak = (p: any) => albumLongevityShapeAt(p, 0, 100);
  const r104 = shapeAt(us84, 104) / basePeak(us84);
  const r260 = shapeAt(us84, 260) / basePeak(us84);
  check('市场差异：英国/欧洲专辑比美国更慢热长卖（frontBase 更高、常卖权重更高、legsBase 更耐久）；日本首周更集中但经典长卖；韩国最首周化',
    uk84.frontBase > us84.frontBase && uk84.weight > us84.weight && uk84.legsBase > us84.legsBase
    && eu84.weight > us84.weight && eu84.frontBase > us84.frontBase
    && jp98.frontBase < us84.frontBase && jp98.legsBase > us84.legsBase
    && kr20.frontBase < us20.frontBase && kr20.weight < us20.weight && kr20.legsBase < us20.legsBase,
    { us84, uk84, jp98, kr20 });
  check('年代差异：流媒体时代（2020）比 1984 唱片时代更常卖（常卖权重与 legsBase 更高，热退后第 2 年仍有明显销量）',
    us20.weight > us84.weight && us20.legsBase > us84.legsBase && us20.frontBase > us84.frontBase
    && shapeAt(us20, 104) / shapeAt(us20, 0) > shapeAt(us84, 104) / shapeAt(us84, 0),
    { w84: +us84.weight.toFixed(3), w20: +us20.weight.toFixed(3), r104us84: +r104.toFixed(4), r104us20: +(shapeAt(us20, 104) / shapeAt(us20, 0)).toFixed(4) });
  check('质量/常卖盘：88 分高质量专辑比 62 分普通专辑长尾权重高得多；热退后第 2 年仍保留首周约 7.9% 系数、第 5 年约 1.5%（不是半年就归零）',
    us84.weight > us84low.weight * 2 && us84.legsBase > us84low.legsBase && r104 > 0.06 && r260 > 0.01,
    { wHigh: +us84.weight.toFixed(3), wLow: +us84low.weight.toFixed(3), r104: +r104.toFixed(4), r260: +r260.toFixed(4) });
  check('专辑长卖文案覆盖七大市场研究要点（UK ABBA Gold / 日本 Oricon / 韩国首周 / 美国 catalog / 流媒体）',
    albumLegsRegionNote('uk').includes('ABBA') && albumLegsRegionNote('japan').includes('Oricon') && albumLegsRegionNote('korea').includes('首周')
    && albumLegsRegionNote('us').includes('catalog') && albumLegsRegionNote('europe').includes('长尾') && albumLegsRegionNote('latam').length > 5 && albumLegsRegionNote('anz').length > 5);
}

/* ============================== 2) 发行 2 年限制：打单 / 豪华版 ============================== */
{
  const g = makeGame(1001);
  const abs = g.date.absWeek;
  const artist: any = JSON.parse(JSON.stringify(g.scoutPool[0].artist));
  artist.id = 'a100'; artist.name = '长卖测试'; artist.leftAbsWeek = undefined; artist.mastersWithCompany = true;
  artist.fame = 70; artist.contract = { ...(artist.contract ?? {}), type: 'full360', endAbsWeek: abs + 200, startYear: g.date.year, advance: 0, royalty: 0.15, publishingShare: 0.25, bookingShare: 0.2, recouped: 0, totalPaid: 0, totalEarned: 0, albumsRequired: 0, albumsDelivered: 0, overdueNotified: false };
  g.artists.push(artist);
  g.projects.push({ id: 'p100', artistId: 'a100', tracks: [] } as any);
  const mkAlbum = (id: string, weeksAgo: number, yearAgo: number) => ({
    id, kind: 'album', artistId: 'a100', projectId: 'p100', title: '长卖专辑', releaseAbsWeek: abs - weeksAgo, releaseYear: g.date.year - yearAgo,
    launched: true, soldCatalog: false, history: [], specialsUsed: {}, releaseYear_: 0,
  } as any);
  const albumWithin = mkAlbum('al_in', 20, 1);
  const albumAtEdge = mkAlbum('al_edge', RELEASE_PROMO_WINDOW_WEEKS, 2);
  const albumOver = mkAlbum('al_over', RELEASE_PROMO_WINDOW_WEEKS + 1, 2);
  check('打单/推广窗口：发行第 104 周（正好 2 年）仍可打单，第 105 周起进入目录期不可再打单',
    releasePromoWindow(g, albumAtEdge).ok && !releasePromoWindow(g, albumOver).ok && (releasePromoWindow(g, albumOver).reason ?? '').includes('超过 2 年')
    && releasePromoBlocker(g, albumWithin) === undefined && (releasePromoBlocker(g, albumOver) ?? '').includes('超过 2 年'),
    { edge: releasePromoWindow(g, albumAtEdge), over: releasePromoWindow(g, albumOver) });
  check('豪华版/改版 2 年限制：发行 20 周可发豪华版；超过 104 周豪华版与改版均被拒；周年纪念版不受此限制',
    canCreateEdition(g, albumWithin, 'deluxe').ok
    && !canCreateEdition(g, albumOver, 'deluxe').ok && (canCreateEdition(g, albumOver, 'deluxe').reason ?? '').includes('超过 2 年')
    && !canCreateEdition(g, albumOver, 'repackage').ok && (canCreateEdition(g, albumOver, 'repackage').reason ?? '').includes('超过 2 年')
    && canCreateEdition(g, mkAlbum('al_anniv', 260, 5), 'anniversary').ok,
    { within: canCreateEdition(g, albumWithin, 'deluxe'), overDeluxe: canCreateEdition(g, albumOver, 'deluxe'), overRepack: canCreateEdition(g, albumOver, 'repackage') });
  check('特别企划同样受限：超过 2 年的单曲执行「请人 Remix」被 releasePromoBlocker 拦截（reason 明确）',
    specialStatus(g, { ...albumOver, kind: 'single' }, 'remix').ok === false && (specialStatus(g, { ...albumOver, kind: 'single' }, 'remix').reason ?? '').includes('超过 2 年'),
    specialStatus(g, { ...albumOver, kind: 'single' }, 'remix'));

  // 离队但母带仍归公司：2 年内照常可打单；母带归艺人 → 不可
  artist.leftAbsWeek = abs - 30;
  const alumniRel = mkAlbum('al_alumni', 30, 1);
  const allowedOwned = releasePromoBlocker(g, alumniRel) === undefined;
  artist.mastersWithCompany = false;
  const blockedUnowned = (releasePromoBlocker(g, alumniRel) ?? '').includes('母带归艺人');
  artist.leftAbsWeek = undefined; artist.mastersWithCompany = true;
  check('离开后打单权：母带仍归公司且发行 2 年内 → 可继续打单/推广（不再因艺人离队被一刀切）；母带归艺人 → 不可',
    allowedOwned && blockedUnowned, { allowedOwned, blockedUnowned });
}

/* ============================== 3) 离开艺人实时状态 + 回签 ============================== */
{
  const g = makeGame(1002);
  const abs = g.date.absWeek;
  const alum: any = JSON.parse(JSON.stringify(g.scoutPool[0].artist));
  alum.id = 'a_alum'; alum.name = '离队歌手'; alum.fame = 62; alum.fans = 520000; alum.diehardFans = 120000;
  alum.happiness = 60; alum.loyalty = 60; alum.energy = 70; alum.stress = 30; alum.buzz = 25;
  alum.contract = { ...(alum.contract ?? {}), type: 'full360', endAbsWeek: abs - 1, startYear: g.date.year - 4, advance: 0, royalty: 0.15, publishingShare: 0.25, bookingShare: 0.2, recouped: 0, totalPaid: 0, totalEarned: 0, albumsRequired: 0, albumsDelivered: 0, overdueNotified: false };
  alum.leftAbsWeek = abs - 5; alum.mastersWithCompany = true;
  delete alum.alumniActivity; delete alum.alumniActivitySince; delete alum.alumniLastUpdateAbsWeek;
  g.alumni.push(alum);
  g.label.cash = 50_000_000;

  healStuckProjects(g);
  const afterHeal = { act: alum.alumniActivity, since: alum.alumniActivitySince, last: alum.alumniLastUpdateAbsWeek };
  const chkCooldown = alumniResignCheck(g, alum);
  check('旧存档/离队初始化：ensure 补齐自由身状态并记录实时更新基线；离队 5 周处于 12 周冷静期 → 暂不可回签',
    alum.alumniActivity === 'free_agent' && alum.alumniLastUpdateAbsWeek === abs && !chkCooldown.can
    && chkCooldown.reasons.some((x: string) => x.includes('冷静期')) && chkCooldown.cooldownLeft === ALUMNI_RESIGN_COOLDOWN_WEEKS - 5,
    { afterHeal, chk: { can: chkCooldown.can, reasons: chkCooldown.reasons, cooldownLeft: chkCooldown.cooldownLeft } });

  // 每周实时更新：fame/fans/lastUpdateAbsWeek 变化；对手合约到期自动恢复自由身
  alum.leftAbsWeek = abs - 20; alum.alumniActivity = 'free_agent'; alum.alumniActivitySince = abs - 20; alum.alumniLastUpdateAbsWeek = abs - 1;
  const fameBefore = alum.fame, fansBefore = alum.fans;
  processAlumniWeek(g, makeRng(77));
  const liveUpdated = alum.alumniLastUpdateAbsWeek === abs && alum.fame > fameBefore - 0.2 && alum.fans > fansBefore * 0.998;
  alum.alumniActivity = 'signed_rival'; alum.alumniRivalLabel = '对手厂牌X'; alum.alumniRivalUntil = abs; alum.alumniLastUpdateAbsWeek = abs - 1;
  const chkRivalBlocked = alumniResignCheck(g, alum);
  processAlumniWeek(g, makeRng(78));
  check('实时状态更新：每周更新 fame/fans/最后更新周；签约对手厂牌期间不可回签；合约到期当周自动恢复自由身',
    liveUpdated && !chkRivalBlocked.can && chkRivalBlocked.reasons.some((x: string) => x.includes('对手厂牌')) && alum.alumniActivity === 'free_agent' && !alum.alumniRivalLabel,
    { liveUpdated, rivalReasons: chkRivalBlocked.reasons, after: alum.alumniActivity });

  // 隐退与休整不可回签
  alum.alumniActivity = 'retired'; alum.retiredAbsWeek = abs - 3;
  const chkRetired = alumniResignCheck(g, alum);
  const lvRetired = alumniLifeView(g, alum);
  alum.alumniActivity = 'hiatus'; alum.retiredAbsWeek = undefined;
  const chkHiatus = alumniResignCheck(g, alum);
  check('隐退 / 休整状态不可回签并给出明确原因（已隐退永久不可；休整恢复活跃后可谈）',
    !chkRetired.can && chkRetired.reasons.some((x: string) => x.includes('隐退')) && lvRetired.label.includes('隐退')
    && !chkHiatus.can && chkHiatus.reasons.some((x: string) => x.includes('休整')),
    { retired: chkRetired.reasons, hiatus: chkHiatus.reasons });

  // 可回签状态：自由身、过冷静期、关系良好、现金充足、阵容有空位
  alum.alumniActivity = 'free_agent'; alum.alumniActivitySince = abs - 10; alum.alumniLastUpdateAbsWeek = abs;
  alum.leftAbsWeek = abs - 20; alum.happiness = 60; alum.loyalty = 60; alum.mastersWithCompany = true;
  g.label.cash = 50_000_000; g.artists = []; g.staff = g.staff.filter((x: any) => x.role !== 'manager');
  const chkOk = alumniResignCheck(g, alum);
  const lvOk = alumniLifeView(g, alum);
  check('可回签判定：自由身 + 过 12 周冷静期 + 关系正常 + 阵容/经纪人位置 + 足够预付金 → 可以回签并给出合同报价',
    chkOk.can && chkOk.reasons.length === 0 && chkOk.advance > 0 && chkOk.years >= 3 && lvOk.activity === 'free_agent',
    { can: chkOk.can, advance: chkOk.advance, years: chkOk.years, royalty: chkOk.royalty, albums: chkOk.albums });

  const cashBefore = g.label.cash;
  const res = resignAlumniAction(g, alum.id);
  const nowActive = g.artists.find((x: any) => x.id === alum.id);
  const stillAlumni = g.alumni.some((x: any) => x.id === alum.id);
  check('回签动作：扣除预付金、写回新合同并移回现役名单、清空离队/实时状态字段；再次回签会被拒',
    res.ok && !!nowActive && !stillAlumni && !alum.leftAbsWeek && !alum.alumniActivity && alum.contract.endAbsWeek > abs && Math.abs((cashBefore - g.label.cash) - chkOk.advance) < 1
    && !resignAlumniAction(g, alum.id).ok,
    { ok: res.ok, cashDelta: cashBefore - g.label.cash, advance: chkOk.advance, end: alum.contract.endAbsWeek, stillAlumni });

  // 隐退含退休标记：ensure 不应改回自由身
  const retired: any = JSON.parse(JSON.stringify(g.scoutPool[0].artist));
  retired.id = 'a_ret'; retired.leftAbsWeek = abs - 80; retired.retiredAbsWeek = abs - 80; retired.leftReason = 'retired';
  delete retired.alumniActivity;
  g.alumni.push(retired);
  ensureAlumniLife(g, retired);
  check('Farewell 隐退艺人初始化即「已隐退」，不会每周变成可回签自由身',
    retired.alumniActivity === 'retired' && !alumniResignCheck(g, retired).can, { act: retired.alumniActivity });
}

console.log(`\n==== r100 结果：${oks} PASS / ${fails} FAIL ====`);
if (fails > 0) process.exit(1);
