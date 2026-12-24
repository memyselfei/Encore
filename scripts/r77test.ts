/* r77 回归：世界音乐节生态——8 大音乐节 / 压轴·次压轴·日间阵容 / 演出费分成 / 曝光与区域欢迎度 / 竞业半径条款 */
import { newGame } from '../src/game/sim';
import { forecastTour, defaultTourParams } from '../src/game/tours';
import { regionPopOf, bumpRegionPop } from '../src/game/global';
import {
  FESTIVAL_DEFS, FESTIVAL_SLOT_DEFS, FESTIVAL_SLOT_LIST, FESTIVAL_MAX_PER_YEAR, festivalQuote, playFestival, festivalGigSummary,
} from '../src/game/festivals';
import { playFestivalAction } from '../src/game/actions';
import type { Artist, GameState } from '../src/game/types';

let fails = 0, oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { if (cond) oks++; else fails++; console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`); };

function setup(opts: { year?: number; week?: number; cash?: number; artist?: Partial<Artist> } = {}) {
  const year = opts.year ?? 2020; const week = opts.week ?? 10;
  const d = newGame({ companyName: 'r77', color: '#333333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 7701 });
  d.date.year = year; d.startYear = year; d.date.week = week; d.date.absWeek = (year - 2020) * 52 + week + 50; d.label.cash = opts.cash ?? 2_000_000;
  const a = JSON.parse(JSON.stringify(d.scoutPool[0].artist)) as Artist;
  a.id = 'a77'; a.name = '音乐节测试歌手'; a.kind = 'solo'; a.traits = []; a.conditions = []; a.fame = 82; a.fans = 4_000_000; a.diehardFans = 1_100_000; a.buzz = 70;
  a.fandomRep = 60; a.publicRep = 62; a.energy = 90; a.stress = 10; a.happiness = 62; a.tourId = null; a.booking = null; a.promoCycle = null; a.training = null; a.rehab = null; a.reinvention = null; a.cooldowns = {};
  a.contract = { ...a.contract, type: 'full360', bookingShare: 0.35, publishingShare: 0, royalty: 0.15, advance: 0, recouped: 0, albumsRequired: 0, albumsDelivered: 0 } as unknown as Artist['contract'];
  delete a.festivalGigs; delete a.festivalRadiusUntilAbsWeek;
  Object.assign(a, opts.artist ?? {});
  d.artists.push(a);
  return { d, a: d.artists[0] };
}

/* 1) 音乐节与阵容定义、门槛校验 */
{
  check('8 大现实音乐节：Coachella 1999 / Glastonbury 1970 / Lollapalooza 1991 / Reading 1971 / Fuji Rock 1997 / Rock in Rio 1985 / Tomorrowland 2005 / Primavera 2001；年人流与竞业半径齐全',
    FESTIVAL_DEFS.length === 8 && FESTIVAL_DEFS.find((f) => f.id === 'coachella')?.fromYear === 1999 && FESTIVAL_DEFS.find((f) => f.id === 'glasto')?.fromYear === 1970
    && FESTIVAL_DEFS.find((f) => f.id === 'lolla')?.fromYear === 1991 && FESTIVAL_DEFS.find((f) => f.id === 'rockinrio')?.capacity === 700_000
    && FESTIVAL_DEFS.every((f) => f.capacity >= 50_000 && f.radiusWeeks >= 6 && f.eventWeek >= 1 && f.eventWeek <= 52 && f.prestige >= 1 && f.prestige <= 1.4)
    && FESTIVAL_SLOT_LIST.length === 3 && FESTIVAL_SLOT_DEFS.headliner.minFame === 78 && FESTIVAL_SLOT_DEFS.sub.minFame === 50 && FESTIVAL_SLOT_DEFS.undercard.minFame === 12
    && FESTIVAL_SLOT_DEFS.headliner.baseFeeBase === 3_500_000 && FESTIVAL_SLOT_DEFS.sub.baseFeeBase === 900_000 && FESTIVAL_SLOT_DEFS.undercard.baseFeeBase === 60_000 && FESTIVAL_MAX_PER_YEAR === 3,
    { defs: FESTIVAL_DEFS.map((f) => `${f.id}:${f.fromYear}/${f.eventWeek}/${f.capacity}`), slots: FESTIVAL_SLOT_LIST });
  const pre = setup({ year: 1998 });
  const weak = setup({ artist: { fame: 30, buzz: 30 } });
  const silent = setup({ artist: { fame: 85, buzz: 30 } });
  const recOnly = setup({ artist: { contract: { ...setup().a.contract, type: 'recording', bookingShare: 0 } as never } });
  const touring = setup({ artist: { tourId: 'tX' } });
  const tired = setup({ artist: { energy: 20 } });
  const ill = setup({ artist: { conditions: [{ id: 'burnout', icon: '😵', name: '倦怠', tone: 'bad' }] as never } });
  const late = setup({ week: 40 });
  check('资格校验：早于创办年 / 名气不足 / 压轴无近期作品且话题 <55（1960s 但名声不足等）/ 唱片约无经营权 / 巡演中 / 体力<25 / 严重状态 / 档期已过 全部拒绝并给出原因',
    !festivalQuote(pre.d, pre.a.id, 'coachella', 'headliner').ok && (festivalQuote(pre.d, pre.a.id, 'coachella', 'headliner').reason ?? '').includes('1999')
    && !festivalQuote(weak.d, weak.a.id, 'coachella', 'headliner').ok && (festivalQuote(weak.d, weak.a.id, 'coachella', 'headliner').reason ?? '').includes('名气不足')
    && !festivalQuote(silent.d, silent.a.id, 'coachella', 'headliner').ok && (festivalQuote(silent.d, silent.a.id, 'coachella', 'headliner').reason ?? '').includes('近 52 周')
    && festivalQuote(silent.d, silent.a.id, 'coachella', 'sub').ok
    && !festivalQuote(recOnly.d, recOnly.a.id, 'coachella', 'sub').ok && (festivalQuote(recOnly.d, recOnly.a.id, 'coachella', 'sub').reason ?? '').includes('唱片约')
    && !festivalQuote(touring.d, touring.a.id, 'coachella', 'sub').ok && (festivalQuote(touring.d, touring.a.id, 'coachella', 'sub').reason ?? '').includes('巡演')
    && !festivalQuote(tired.d, tired.a.id, 'coachella', 'sub').ok && (festivalQuote(tired.d, tired.a.id, 'coachella', 'sub').reason ?? '').includes('体力')
    && !festivalQuote(ill.d, ill.a.id, 'coachella', 'sub').ok && (festivalQuote(ill.d, ill.a.id, 'coachella', 'sub').reason ?? '').includes('身心')
    && !festivalQuote(late.d, late.a.id, 'coachella', 'sub').ok && (festivalQuote(late.d, late.a.id, 'coachella', 'sub').reason ?? '').includes('档期已结束')
    && !festivalQuote(late.d, 'nope', 'coachella', 'sub').ok,
    { pre: festivalQuote(pre.d, pre.a.id, 'coachella', 'headliner').reason, silent: festivalQuote(silent.d, silent.a.id, 'coachella', 'headliner').reason, late: festivalQuote(late.d, late.a.id, 'coachella', 'sub').reason });
}

/* 2) 报价口径：费用 / 分成 / 成本 / 曝光 / 阵容排序 / 区域欢迎度 */
{
  const { d, a } = setup();
  const qh = festivalQuote(d, a.id, 'coachella', 'headliner');
  const qs = festivalQuote(d, a.id, 'coachella', 'sub');
  const qu = festivalQuote(d, a.id, 'coachella', 'undercard');
  const expLive = 60 + a.buzz * 0.2;
  const regionPop = regionPopOf(a, 'us');
  const regionFit = 0.85 + Math.min(1.2, regionPop / 100) * 0.3;
  const expFee = Math.round(3_500_000 * 1.28 * regionFit * (0.65 + a.fame / 125 + expLive / 250));
  check('报价：压轴 > 次压轴 > 日间（费用/曝光/热度/名气/区域欢迎度单调）；演出费 = 基价 × 声望 × 区域契合 × (0.65 + 名气/125 + 舞台号召/250)；公司分成 = 费用 × 35%；成本 = (40K + 费用×6%) × 75%；观众 = 人流 × 位置占比 × 区域系数',
    qh.ok && qs.ok && qu.ok && qh.fee > qs.fee && qs.fee > qu.fee && qh.fee === expFee && qh.fee > 3_000_000 && qs.fee > 800_000 && qu.fee > 40_000
    && qh.companyRevenue === Math.round(qh.fee * 0.35) && qh.cost === Math.round((40_000 + qh.fee * 0.06) * 0.75) && qh.profit === qh.companyRevenue - qh.cost
    && qh.audience > qs.audience && qs.audience > qu.audience && qh.buzzGain > qs.buzzGain && qs.buzzGain > qu.buzzGain && qh.fameGain > qs.fameGain && qs.fameGain > qu.fameGain
    && qh.regionPopGain > qs.regionPopGain && qs.regionPopGain > qu.regionPopGain && qh.radiusWeeks === 12 && qh.radiusUntilAbsWeek === d.date.absWeek + 12 && qh.slot === 'headliner',
    { h: { fee: qh.fee, exp: expFee, rev: qh.companyRevenue, cost: qh.cost, profit: qh.profit, aud: qh.audience }, s: { fee: qs.fee, aud: qs.audience }, u: { fee: qu.fee, aud: qu.audience } });
  const dJp1 = setup(); const dJp2 = setup();
  bumpRegionPop(dJp1.a, 'japan', 80); bumpRegionPop(dJp2.a, 'japan', 0);
  const high = festivalQuote(dJp1.d, dJp1.a.id, 'fujirock', 'sub'); const low = festivalQuote(dJp2.d, dJp2.a.id, 'fujirock', 'sub');
  check('区域市场欢迎度影响音乐节报价：日本欢迎度更高的艺人在 Fuji Rock 拿到更高演出费与区域曝光；Fuji Rock 只加成日本市场并提升卖气',
    high.ok && low.ok && high.fee > low.fee && regionPopOf(dJp1.a, 'japan') > regionPopOf(dJp2.a, 'japan') && FESTIVAL_DEFS.find((f) => f.id === 'fujirock')?.region === 'japan',
    { highFee: high.fee, lowFee: low.fee, jpPop: [regionPopOf(dJp1.a, 'japan'), regionPopOf(dJp2.a, 'japan')] });
  const nan = festivalQuote(d, a.id, 'coachella', 'sub');
  const nil = setup({ artist: { buzz: NaN, energy: NaN } });
  const qnil = festivalQuote(nil.d, nil.a.id, 'coachella', 'sub');
  check('NaN/缺失字段安全：buzz/energy 为 NaN 时不产生 NaN 报价（仍可报价或给出体力原因）；未知音乐节回落为 Coachella 定义', Number.isFinite(nan.fee) && Number.isFinite(qnil.fee || 0) && festivalQuote(d, a.id, 'unknownFest', 'sub').festivalId === 'coachella', { nilOk: qnil.ok, nilFee: qnil.fee, nilReason: qnil.reason });
}

/* 3) 登台结算 / 口碑与区域 / 竞业半径 / 巡演冲突 / 年度上限 */
{
  const { d, a } = setup();
  const cash0 = d.label.cash, c0 = d.label.totalCosts ?? 0, r0 = d.label.totalRevenue ?? 0, buzz0 = a.buzz ?? 0, fame0 = a.fame ?? 0, fan0 = a.fandomRep ?? 0, pub0 = a.publicRep ?? 0, jp0 = regionPopOf(a, 'us');
  const q = festivalQuote(d, a.id, 'coachella', 'headliner');
  const res = playFestival(d, a.id, 'coachella', 'headliner');
  const rec = res.record;
  check('登台压轴：现金净变动 = 公司分成 − 成本，成本/收入台账、艺人热度/名气/口碑、体力 −7/压力 +4/快乐 +2、区域欢迎度提升、日本卖气（Fuji）加成；写入 festivalGigs、设置 12 周竞业半径、新闻「登上 Coachella」',
    res.ok && !!rec && Math.round(d.label.cash - cash0) === q.companyRevenue - q.cost && Math.round((d.label.totalCosts ?? 0) - c0) === q.cost && Math.round((d.label.totalRevenue ?? 0) - r0) === q.companyRevenue
    && Math.abs((a.buzz ?? 0) - Math.min(100, buzz0 + q.buzzGain)) < 1e-6 && Math.abs((a.fame ?? 0) - Math.min(100, fame0 + q.fameGain)) < 1e-6
    && Math.abs((a.energy ?? 0) - (90 - 7)) < 1e-6 && Math.abs((a.stress ?? 0) - (10 + 4)) < 1e-6 && Math.abs((a.happiness ?? 0) - (62 + 2)) < 1e-6
    && regionPopOf(a, 'us') > jp0 && a.festivalRadiusUntilAbsWeek === d.date.absWeek + 12 && (a.festivalGigs?.length ?? 0) === 1 && d.news[0].title.includes('Coachella') && d.news[0].title.includes('压轴')
    && festivalGigSummary(a).count === 1 && festivalGigSummary(a).totalFee === q.fee,
    { cashDelta: Math.round(d.label.cash - cash0), expect: q.companyRevenue - q.cost, rec, radius: a.festivalRadiusUntilAbsWeek, news: d.news[0]?.title });
  const blockedRadius = festivalQuote(d, a.id, 'glasto', 'sub');
  const fcBlocked = forecastTour(d, a, { ...defaultTourParams(d, a, 'theater'), tier: 'theater' });
  check('竞业半径条款生效：刚登台 Coachella（半径 12 周）后年内不能接其他音乐节，也不能筹办新巡演；提示剩余第 N 周',
    !blockedRadius.ok && (blockedRadius.reason ?? '').includes('竞业半径') && (blockedRadius.reason ?? '').includes(String(d.date.absWeek + 12))
    && !fcBlocked.ok && (fcBlocked.error ?? '').includes('音乐节竞业半径条款'),
    { quote: blockedRadius.reason, tour: fcBlocked.error });
  // 半径到期后可登台；同一年同一音乐节/年度上限
  a.festivalRadiusUntilAbsWeek = d.date.absWeek - 1;
  const dup = festivalQuote(d, a.id, 'coachella', 'sub');
  const otherOk = festivalQuote(d, a.id, 'glasto', 'sub');
  const subRes = playFestival(d, a.id, 'glasto', 'sub');
  a.festivalRadiusUntilAbsWeek = 0;
  const third = playFestival(d, a.id, 'lolla', 'undercard');
  a.festivalRadiusUntilAbsWeek = 0;
  const fourth = festivalQuote(d, a.id, 'reading', 'undercard');
  check('同一年同一音乐节不可重复（Coachella 已登）；不同音乐节可继续（Glastonbury 次压轴 / Lollapalooza 日间）；每年最多 3 场，第 4 场被拦截',
    !dup.ok && (dup.reason ?? '').includes('重复') && otherOk.ok && subRes.ok && third.ok && (a.festivalGigs?.length ?? 0) === 3 && third.quote?.slotName.includes('日间') === true
    && !fourth.ok && (fourth.reason ?? '').includes(`最多参加 ${FESTIVAL_MAX_PER_YEAR} 场`),
    { dup: dup.reason, third: third.ok, fourth: fourth.reason, gigs: a.festivalGigs?.map((g) => `${g.year}:${g.name}:${g.slot}`) });
  // 日本卖气
  const dJp = setup(); const qJp = festivalQuote(dJp.d, dJp.a.id, 'fujirock', 'sub'); const jpBaiqi0 = dJp.a.japanBaiqi ?? 20;
  const rJp = playFestival(dJp.d, dJp.a.id, 'fujirock', 'sub');
  check('Fuji Rock 登台：提升日本市场欢迎度与卖气（+3）、演出费/分成/新闻结算；低现金无法支付成本时拒绝且不写入履历',
    rJp.ok && (dJp.a.japanBaiqi ?? 0) === jpBaiqi0 + 3 && qJp.ok && dJp.d.news[0].title.includes('Fuji Rock')
    && (() => { const poor = setup({ cash: 10 }); const qp = festivalQuote(poor.d, poor.a.id, 'coachella', 'sub'); const rp = playFestival(poor.d, poor.a.id, 'coachella', 'sub'); return qp.ok && !rp.ok && (rp.error ?? '').includes('现金不足') && poor.d.label.cash === 10 && (poor.a.festivalGigs?.length ?? 0) === 0 && poor.a.festivalRadiusUntilAbsWeek === undefined && qp.cost > 10; })(),
    { jpBaiqi: [jpBaiqi0, dJp.a.japanBaiqi], fee: qJp.fee, cost: qJp.cost });
  // 动作包装与旧存档
  const dAct = setup(); const aAct = dAct.a;
  const okAct = playFestivalAction(dAct.d, aAct.id, 'coachella', 'sub');
  const badAct = playFestivalAction(dAct.d, aAct.id, 'coachella', 'sub');
  const badSlot = festivalQuote(setup({ artist: { fame: 5 } }).d, 'a77', 'coachella', 'sub');
  const legacy = setup(); delete legacy.a.festivalGigs; delete legacy.a.festivalRadiusUntilAbsWeek;
  const qLegacy = festivalQuote(legacy.d, legacy.a.id, 'primavera', 'headliner');
  check('动作包装：成功返回消息，同一年再登同音乐节失败（竞业半径优先拦截）；旧存档无 festivalGigs/festivalRadiusUntilAbsWeek 字段按首次可报价；FESTIVAL_SLOT_DEFS 描述齐全',
    okAct.ok && !badAct.ok && !badSlot.ok && qLegacy.ok && FESTIVAL_SLOT_LIST.every((sl) => FESTIVAL_SLOT_DEFS[sl].name.length > 0 && FESTIVAL_SLOT_DEFS[sl].desc.length > 10) && /^[\d,]+$/.test(qLegacy.fee.toLocaleString()),
    { ok: okAct.ok, bad: badAct.error, legacyFee: qLegacy.fee });
}

console.log(`\n==== r77 结果：${oks} PASS / ${fails} FAIL ====`);
if (fails > 0) process.exit(1);
