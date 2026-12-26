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
  triggerAlumniBreakout, triggerAlumniFlop,
} from '../src/game/alumni';
import { resignAlumniAction } from '../src/game/actions';
import { computeArtistStatus } from '../src/game/status';
import type { GameState } from '../src/game/types';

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
  check('年代差异：流媒体时代（2020）热退第 2 年仍比 1984 唱片时代常卖（legsBase 更高、第 104 周保留系数明显更高）；2020 常卖权重保持 0.2–0.45 的合理区间（过高会把首周/前几周曲线压平）',
    us20.weight > 0.2 && us20.weight < 0.45 && us20.legsBase > us84.legsBase && shapeAt(us20, 104) / basePeak(us20) > shapeAt(us84, 104) / basePeak(us84) && shapeAt(us20, 104) / shapeAt(us20, 0) > 0.1 && shapeAt(us84, 104) / shapeAt(us84, 0) > 0.03 && shapeAt(us84, 104) / shapeAt(us84, 0) < shapeAt(us20, 104) / shapeAt(us20, 0),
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
  // r100：离队后基础漂移写实化——无公司投入时名气/粉丝会自然退热（不再几乎不降）
  const liveUpdated = alum.alumniLastUpdateAbsWeek === abs && alum.fame < fameBefore && alum.fame > fameBefore - 1 && alum.fans < fansBefore && alum.fans > fansBefore * 0.99;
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

/* ============================== 4) 离队艺人生涯起伏：过气 / 爆红 / 回签按实时状态 ============================== */
{
  const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
  const mkAlum = (g: GameState, id: string, patch: Record<string, unknown> = {}) => {
    const abs = g.date.absWeek;
    const a: any = clone(g.scoutPool[0].artist);
    a.id = id; a.name = `起伏测试_${id}`;
    a.age = 29; a.fame = 55; a.fans = 500_000; a.diehardFans = 120_000; a.buzz = 20; a.publicRep = 62; a.fandomRep = 60;
    a.happiness = 60; a.loyalty = 60; a.energy = 80; a.stress = 20; a.growth = 55; a.peakTier = 2; a.statusId = 'legend';
    a.traits = []; a.conditions = []; a.radioBanWeeks = 0; a.retiredAbsWeek = undefined;
    a.joinedYear = g.date.year - 5; a.history = { ...(a.history ?? {}), no1Singles: 0, awards: 0 };
    a.contract = { ...(a.contract ?? {}), type: 'full360', signedAbsWeek: 0, startYear: g.date.year - 5, endAbsWeek: abs - 1, advance: 0, royalty: 0.15, publishingShare: 0.25, bookingShare: 0.2, recouped: 0, totalPaid: 0, totalEarned: 0, albumsRequired: 0, albumsDelivered: 0, albumDeliveryReleaseIds: [], overdueNotified: false };
    a.leftAbsWeek = abs - 30; a.leftReason = 'buyout'; a.mastersWithCompany = true;
    a.alumniActivity = 'free_agent'; a.alumniActivitySince = abs - 30; a.alumniLastUpdateAbsWeek = abs - 1;
    a.alumniHotUntilAbsWeek = undefined; a.alumniLastEvent = undefined; a.alumniLastEventAbsWeek = undefined; a.alumniLastEventNote = undefined;
    Object.assign(a, patch);
    g.alumni.push(a);
    return a;
  };
  const fresh = (seed: number) => { const g = makeGame(seed); g.artists = []; g.label.cash = 50_000_000; g.pendingEvents = []; return g; };

  // 4a) 过气事件：名气 / 粉丝 / 死忠下滑，话题度骤降，清空热度期并记录“过气”动态
  {
    const g = fresh(1010); const abs = g.date.absWeek;
    const a = mkAlum(g, 'a_flop', { fame: 58, fans: 620_000, diehardFans: 150_000, buzz: 35 });
    const f0 = a.fame, fans0 = a.fans, die0 = a.diehardFans, b0 = a.buzz;
    triggerAlumniFlop(a, abs, makeRng(1011));
    const lv = alumniLifeView(g, a);
    check('过气事件：名气 −6 以上、粉丝 −6% 以上、死忠下滑、话题度腰斩，清空热度期并写入最近过气动态与说明',
      f0 - a.fame >= 6 && a.fans < fans0 * 0.94 && a.diehardFans < die0 && a.buzz < b0 * 0.5
      && a.alumniHotUntilAbsWeek === undefined && a.alumniLastEvent === 'flop' && a.alumniLastEventAbsWeek === abs
      && (a.alumniLastEventNote ?? '').length > 8 && lv.lastEvent === 'flop' && lv.lastEventNote === a.alumniLastEventNote && lv.lastEventWeeksAgo === 0 && !lv.hot,
      { fameBefore: f0, fameAfter: +a.fame.toFixed(1), fansRatio: +(a.fans / fans0).toFixed(3), buzzAfter: +a.buzz.toFixed(1), event: a.alumniLastEvent, note: a.alumniLastEventNote });
  }

  // 4b) 爆红 / 翻红事件：名气 / 粉丝 / 死忠 / 话题大涨，26–64 周热度期；休整中可直接独立复出
  {
    const g = fresh(1012); const abs = g.date.absWeek;
    const a = mkAlum(g, 'a_break', { fame: 50, fans: 400_000, diehardFans: 90_000, buzz: 18, alumniActivity: 'hiatus', alumniActivitySince: abs - 12 });
    triggerAlumniBreakout(a, abs, makeRng(1013));
    const lv = alumniLifeView(g, a);
    const hotLeft = (a.alumniHotUntilAbsWeek ?? 0) - abs;
    check('爆红/翻红事件：名气 +8 以上、粉丝 +18% 以上、死忠增长、话题度 ≥58，获 26–64 周热度期并记录动态；休整中直接独立复出',
      a.fame - 50 >= 8 && a.fans >= 400_000 * 1.18 && a.diehardFans > 90_000 && a.buzz >= 58
      && hotLeft >= 26 && hotLeft <= 64 && a.alumniLastEvent === 'breakout' && (a.alumniLastEventNote ?? '').length > 8
      && a.alumniActivity === 'independent' && a.alumniActivitySince === abs
      && lv.hot && lv.hotWeeksLeft === hotLeft && lv.lastEvent === 'breakout',
      { fame: +a.fame.toFixed(1), fans: Math.round(a.fans), diehard: Math.round(a.diehardFans), buzz: +a.buzz.toFixed(1), hotLeft, act: a.alumniActivity, note: a.alumniLastEventNote });
  }

  // 4c) 热度期周更逆势上涨 + 实时地位同步（不再停在离队时的旧标签）
  {
    const g = fresh(1014); const abs = g.date.absWeek;
    const a = mkAlum(g, 'a_hotweek', {
      fame: 46, fans: 450_000, diehardFans: 100_000, buzz: 72, leftAbsWeek: abs - 14, alumniActivitySince: abs - 10,
      alumniHotUntilAbsWeek: abs + 10, alumniActivity: 'independent', alumniLastUpdateAbsWeek: abs - 1, peakTier: 2, statusId: 'past',
    });
    const lv0 = alumniLifeView(g, a);
    const f0 = a.fame, fans0 = a.fans;
    processAlumniWeek(g, makeRng(1015));
    const lv1 = alumniLifeView(g, a);
    const expected = computeArtistStatus(g, a);
    check('热度期周更：名气/粉丝逆势小涨、话题度守在 48+；状态标签按当前实时状态重算为「爆红」（离开时旧标签 past 被刷新）',
      lv0.hot && lv0.hotWeeksLeft === 10 && a.alumniLastUpdateAbsWeek === abs && a.fame > f0 && a.fans > fans0 && a.buzz >= 48
      && a.statusId === 'breakout' && expected === 'breakout' && lv1.statusLabel === '爆红' && lv1.hotWeeksLeft === 10,
      { fame: +a.fame.toFixed(2), fans: Math.round(a.fans), buzz: +a.buzz.toFixed(1), status: a.statusId, lvStatus: lv1.statusLabel, hotLeft: lv1.hotWeeksLeft });
  }

  // 4d) 过气后周更 + 旧存档同步：热度期结束且话题低迷时，实时地位回落为「过气」；旧存档 ensure 也重算
  {
    const g = fresh(1016); const abs = g.date.absWeek;
    const a = mkAlum(g, 'a_pastweek', {
      fame: 24, fans: 180_000, diehardFans: 30_000, buzz: 10, leftAbsWeek: abs - 40, alumniActivitySince: abs - 30,
      alumniActivity: 'free_agent', alumniLastUpdateAbsWeek: abs - 1, peakTier: 2, statusId: 'superstar', alumniHotUntilAbsWeek: undefined,
    });
    processAlumniWeek(g, makeRng(1017));
    const lv = alumniLifeView(g, a);
    check('热度退去后实时地位回落：周更后 statusId = 过气、statusLabel = 过气（不保留离队时的 superstar 快照），peakTier 保留 2',
      a.statusId === 'past' && lv.statusLabel === '过气' && a.peakTier === 2 && !lv.hot,
      { status: a.statusId, label: lv.statusLabel, peakTier: a.peakTier, buzz: +a.buzz.toFixed(1) });

    const gOld = fresh(1018);
    const legacy = mkAlum(gOld, 'a_legacy', { statusId: 'icon', peakTier: 2, buzz: 8, fame: 20, fans: 60_000, diehardFans: 12_000, leftAbsWeek: gOld.date.absWeek - 60 });
    delete (legacy as any).alumniActivity; delete (legacy as any).alumniActivitySince; delete (legacy as any).alumniLastUpdateAbsWeek;
    ensureAlumniLife(gOld, legacy);
    check('旧存档离队艺人首次 ensure：按当前实时状态重算地位（icon 旧标签 → 过气），同时补建自由身状态基线',
      legacy.alumniActivity === 'free_agent' && legacy.statusId === 'past' && legacy.peakTier === 2,
      { act: legacy.alumniActivity, status: legacy.statusId, peakTier: legacy.peakTier });
  }

  // 4e) 回签报价随实时身价变化：爆红后更贵、过气后更便宜；回签后按当前地位回来并清理起伏字段
  {
    const gBase = fresh(1020);
    const base = mkAlum(gBase, 'a_price', {});
    const baseChk = alumniResignCheck(gBase, base);
    const gHot = clone(gBase); const hot = gHot.alumni[0];
    triggerAlumniBreakout(hot, gHot.date.absWeek, makeRng(1021));
    const hotChk = alumniResignCheck(gHot, hot);
    // 找一个过气后仍保持自由身（未转休整）的种子，验证报价
    let gCold: GameState | null = null; let cold: any = null; let coldChk: any = null;
    for (let seed = 1; seed <= 30 && !gCold; seed++) {
      const gc = clone(gBase); const c0 = gc.alumni[0];
      triggerAlumniFlop(c0, gc.date.absWeek, makeRng(seed));
      if (c0.alumniActivity === 'free_agent') { gCold = gc; cold = c0; coldChk = alumniResignCheck(gc, c0); }
    }
    check('回签报价按当前实时身价/地位重算（非离队快照）：爆红后报价明显高于原报价，过气后报价低于原报价',
      hotChk.can && hotChk.advance > baseChk.advance * 1.6 && !!coldChk && coldChk.can && coldChk.advance < baseChk.advance && hotChk.advance > coldChk.advance * 2,
      { base: baseChk.advance, hot: hotChk.advance, cold: coldChk?.advance, hotFame: +hot.fame.toFixed(1), coldFame: cold ? +cold.fame.toFixed(1) : null });

    // 回签后：继承当前实时地位（非旧快照），新的合同按当前身价成交，并清理热度期/最近动态字段
    const cashBefore = gHot.label.cash;
    const rr = resignAlumniAction(gHot, hot.id);
    const active = gHot.artists.find((x: any) => x.id === hot.id) as any;
    check('爆红后回签：按当前身价支付更高预付金并继承当前「爆红」地位（离队时 legend 快照不生效），清空热度期与起伏动态字段',
      rr.ok && !!active && active.statusId === 'breakout' && hotChk.advance > baseChk.advance * 1.6
      && Math.abs((cashBefore - gHot.label.cash) - hotChk.advance) < 1
      && active.alumniHotUntilAbsWeek === undefined && active.alumniLastEvent === undefined && active.alumniLastEventNote === undefined
      && active.alumniActivity === undefined && gHot.alumni.length === 0,
      { ok: rr.ok, err: rr.ok ? undefined : (rr as any).error, status: active?.statusId, advance: hotChk.advance, base: baseChk.advance, cashDelta: cashBefore - gHot.label.cash });
    if (gCold && cold) {
      const coldCash0 = gCold.label.cash;
      const rrCold = resignAlumniAction(gCold, cold.id);
      const activeCold = gCold.artists.find((x: any) => x.id === cold.id) as any;
      check('过气后回签：以更低的当前身价成交，回来后实时地位为「过气」（不是离队时 legend 快照），同样清空起伏字段',
        rrCold.ok && !!activeCold && activeCold.statusId === 'past' && Math.abs((coldCash0 - gCold.label.cash) - coldChk.advance) < 1 && activeCold.alumniHotUntilAbsWeek === undefined && activeCold.alumniLastEvent === undefined,
        { ok: rrCold.ok, status: activeCold?.statusId, advance: coldChk.advance, cashDelta: coldCash0 - gCold.label.cash });
    }
  }
}

console.log(`\n==== r100 结果：${oks} PASS / ${fails} FAIL ====`);
if (fails > 0) process.exit(1);
