/* r75 回归：实体收藏版本限定发售——彩胶 / 溅墨 / 画胶 / 卡带复兴 / RSD（年代格式门槛、估价、去化、边际递减、割韭菜反噬、现金账） */
import { newGame } from '../src/game/sim';
import { dropCollectorEdition } from '../src/game/collectors';
import { dropCollectorEditionAction } from '../src/game/actions';
import {
  COLLECTOR_EDITION_DEFS, COLLECTOR_EDITION_LIST, COLLECTOR_MAX_EDITIONS, collectorEditionUnlock, estimateCollectorEdition, dropCollectorEdition as _drop, collectorSummary,
  type CollectorEstimate,
} from '../src/game/collectors';
import type { Artist, CollectorEditionKind, GameState, Release } from '../src/game/types';

let fails = 0, oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { if (cond) oks++; else fails++; console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`); };

function baseState(year = 2020, cash = 2_000_000) {
  const d = newGame({ companyName: 'r75', color: '#333333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 7501 });
  d.date.year = year; d.startYear = year; d.date.absWeek = 60; d.label.cash = cash;
  return d;
}
function addArtist(d: GameState, patch: Partial<Artist> = {}): Artist {
  const a = JSON.parse(JSON.stringify(d.scoutPool[0].artist)) as Artist;
  a.id = 'a75'; a.name = '收藏测试歌手'; a.kind = 'solo'; a.traits = []; a.conditions = []; a.fame = 70; a.fans = 3_000_000; a.diehardFans = 900_000; a.buzz = 55; a.fandomRep = 60; a.publicRep = 62;
  a.tourId = null; a.booking = null; a.promoCycle = null; a.training = null; a.rehab = null; a.reinvention = null; a.cooldowns = {};
  Object.assign(a, patch);
  d.artists.push(a);
  return d.artists[d.artists.length - 1];
}
function addRelease(d: GameState, patch: Partial<Release> & Record<string, unknown> = {}): Release {
  const r = {
    id: 'r75', kind: 'album', artistId: 'a75', projectId: 'p75', title: '收藏测试专辑', genre: 'pop', releaseYear: d.date.year, releaseAbsWeek: d.date.absWeek - 8,
    launched: true, heat: 50, formats: ['vinylLP', 'cassetteAlbum', 'cdAlbum'], soldCatalog: false, totalRevenue: 100000, totalCost: 50000, totalUnits: 12000,
    metrics: { revenue: 0, units: 0 }, history: [], campaign: { auto: false, levels: {} },
    ...patch,
  } as unknown as Release;
  d.releases.push(r);
  return r;
}

/* 1) 年代/格式门槛与版本定义 */
{
  const d = baseState(); const a = addArtist(d); const rel = addRelease(d);
  const okAll = COLLECTOR_EDITION_LIST.every((k) => collectorEditionUnlock(d, rel, k).ok);
  const d09 = baseState(2009); const a09 = addArtist(d09); const r09 = addRelease(d09, { artistId: a09.id });
  const color09 = collectorEditionUnlock(d09, r09, 'color'); const rsd09 = collectorEditionUnlock(d09, r09, 'rsd'); const pic09 = collectorEditionUnlock(d09, r09, 'picture');
  const d11 = baseState(2011); const a11 = addArtist(d11); const r11 = addRelease(d11, { artistId: a11.id });
  const pic11 = collectorEditionUnlock(d11, r11, 'picture'); const spl11 = collectorEditionUnlock(d11, r11, 'splatter');
  const d13 = baseState(2013); const a13 = addArtist(d13); const r13 = addRelease(d13, { artistId: a13.id });
  const cas13 = collectorEditionUnlock(d13, r13, 'cassette'); const d16 = baseState(2016); const a16 = addArtist(d16); const r16 = addRelease(d16, { artistId: a16.id });
  const spl16 = collectorEditionUnlock(d16, r16, 'splatter'); const cas16 = collectorEditionUnlock(d16, r16, 'cassette');
  const digital = addRelease(d, { id: 'r75dig', formats: ['digitalSingle'] });
  check('收藏版本年代门槛：2008 RSD / 2010 彩胶 / 2012 画胶（仅黑胶 LP）/ 2014 卡带复兴 / 2016 溅墨；2020 黑胶专辑 5 种全开；数字单曲仅卡带可选',
    okAll && !color09.ok && (color09.reason ?? '').includes('2010') && rsd09.ok && !pic09.ok && !pic11.ok && !spl11.ok && !cas13.ok && spl16.ok && cas16.ok && COLLECTOR_EDITION_LIST.length === 5 && COLLECTOR_MAX_EDITIONS === 3
    && !collectorEditionUnlock(d, digital, 'color').ok && (collectorEditionUnlock(d, digital, 'color').reason ?? '').includes('黑胶') && collectorEditionUnlock(d, digital, 'cassette').ok
    && !collectorEditionUnlock(d, addRelease(d, { id: 'r75pic', formats: ['vinylSingle'] }), 'picture').ok
    && Object.values(COLLECTOR_EDITION_DEFS).every((x) => x.priceBase > x.unitCostBase && x.minQty % 50 === 0 && x.maxQty % 50 === 0),
    { color09: color09.reason, pic11: pic11.reason, cas13: cas13.reason, rsd09: rsd09.reason });
  rel.collectorEditions = [{ kind: 'color', name: '彩胶限定版', icon: '🌈', qty: 500, sold: 500, sellRate: 1, price: 32.98, unitCost: 9.5, cost: 5550, grossRevenue: 16490, netRevenue: 13192, resaleMarkup: 1.45, absWeek: 60, year: 2020 }];
  check('同版本不可重复发售；同一作品最多 3 种收藏版本；已售曲库不可再做收藏版；未上线作品不可发售',
    !collectorEditionUnlock(d, rel, 'color').ok && (collectorEditionUnlock(d, rel, 'color').reason ?? '').includes('已发售') && collectorEditionUnlock(d, rel, 'splatter').ok
    && !collectorEditionUnlock(d, addRelease(d, { id: 'r75sold', soldCatalog: true }), 'color').ok && !collectorEditionUnlock(d, addRelease(d, { id: 'r75unl', launched: false }), 'color').ok,
    { dup: collectorEditionUnlock(d, rel, 'color').reason, sold: collectorEditionUnlock(d, addRelease(d, { id: 'r75sold2', soldCatalog: true }), 'color').reason });
}

/* 2) 估价 / 去化 / 边际递减 */
{
  const d = baseState(); const a = addArtist(d); const rel = addRelease(d);
  const e1 = estimateCollectorEdition(d, rel, a, 'color', 1000);
  const e1b = estimateCollectorEdition(d, rel, a, 'color', 1000);
  const e2 = estimateCollectorEdition(d, rel, a, 'color', 3000);
  const eCas = estimateCollectorEdition(d, rel, a, 'cassette', 1000);
  const eRsd = estimateCollectorEdition(d, rel, a, 'rsd', 1000);
  const ePic = estimateCollectorEdition(d, rel, a, 'picture', 1000);
  check('估价确定可复现：1000 张彩胶 2020 → 成本 = 1000×$9.50 + $800 开版、发售价 $32.98、净回款 = 毛收入×80%；需求量 3000 张时去化率下降；卡带（低成本/低定价）、RSD（高吸引力）、画胶（高成本/高定价）符合定义',
    JSON.stringify(e1) === JSON.stringify(e1b) && e1.cost === 1000 * 9.5 + 800 && e1.price === 32.98 && e1.netRevenue === Math.round(e1.grossRevenue * 0.8) && e1.sellRate >= 0.12 && e1.sellRate <= 1
    && e2.sellRate < e1.sellRate && e2.expectedUnits > e1.expectedUnits && eCas.price === 14.98 && eCas.cost < e1.cost && eRsd.sellRate >= e1.sellRate && ePic.price === 42.98 && ePic.cost > e1.cost
    && e1.sellRate >= 0.995 && e1.resaleMarkup > 1.3 && e1.fandomDelta === 0.45 && e1.editionIndex === 0,
    { e1: { units: e1.expectedUnits, rate: e1.sellRate, cost: e1.cost, net: e1.netRevenue, profit: e1.profit, resale: e1.resaleMarkup }, e2: { rate: e2.sellRate, units: e2.expectedUnits }, cas: { cost: eCas.cost, rate: eCas.sellRate }, rsd: eRsd.sellRate, pic: ePic.cost });
  rel.collectorEditions = [{ kind: 'color', name: '彩胶限定版', icon: '🌈', qty: 1000, sold: 900, sellRate: 0.9, price: 32.98, unitCost: 9.5, cost: 10300, grossRevenue: 29682, netRevenue: 23746, resaleMarkup: 1.1, absWeek: 60, year: 2020 }];
  const second = estimateCollectorEdition(d, rel, a, 'splatter', 3000);
  const free = estimateCollectorEdition(d, addRelease(d, { id: 'r75free' }), a, 'splatter', 3000);
  check('边际递减：同作已有 1 个收藏版时第 2 版需求 ×0.82、粉圈口碑 −0.10、公众 −0.05（3000 张时去化与预计售出明显低于新作首版）；新作第 1 版仍为 +0.45；多版叠加口碑收益低于首版',
    second.editionIndex === 1 && second.sellRate < free.sellRate && second.expectedUnits < free.expectedUnits && second.fandomDelta === -0.1 && second.publicDelta === -0.05 && free.fandomDelta === 0.45 && second.buzzGain <= free.buzzGain,
    { second: { rate: second.sellRate, units: second.expectedUnits }, free: { rate: free.sellRate, units: free.expectedUnits }, fandom: [second.fandomDelta, free.fandomDelta] });
}

/* 3) 发售动作与财务/口碑/新闻/反噬 */
{
  const d = baseState(); const a = addArtist(d); const rel = addRelease(d);
  const cash0 = d.label.cash, costs0 = d.label.totalCosts ?? 0, rev0 = d.label.totalRevenue ?? 0, relRev0 = rel.totalRevenue ?? 0, relCost0 = rel.totalCost ?? 0;
  const heat0 = rel.heat ?? 0, buzz0 = a.buzz ?? 0, fan0 = a.fandomRep ?? 0, pub0 = a.publicRep ?? 0, news0 = d.news.length;
  const res = dropCollectorEdition(d, rel.id, 'color', 1000);
  const est = res.estimate!;
  check('发售彩胶 1000 张：先扣制作费、回款 80% 净额入账（现金净变动 = 净回款 − 成本），公司/作品成本收入台账与口碑/热度/新闻全部同步，记录写入 collectorEditions',
    res.ok && !!res.record && Math.round(d.label.cash - cash0) === est.netRevenue - est.cost && Math.round((d.label.totalCosts ?? 0) - costs0) === est.cost
    && Math.round((d.label.totalRevenue ?? 0) - rev0) === est.netRevenue && Math.round((rel.totalRevenue ?? 0) - relRev0) === est.netRevenue && Math.round((rel.totalCost ?? 0) - relCost0) === est.cost
    && (rel.collectorEditions?.length ?? 0) === 1 && (rel.collectorEditions?.[0].sold ?? 0) === est.expectedUnits && (rel.heat ?? 0) === Math.min(100, heat0 + est.heatGain)
    && Math.abs((a.buzz ?? 0) - Math.min(100, buzz0 + est.buzzGain)) < 1e-6 && Math.abs((a.fandomRep ?? 0) - Math.min(100, Math.max(0, fan0 + est.fandomDelta))) < 1e-6
    && d.news.length === news0 + 1 && d.news[0].title.includes('彩胶限定版') && (d.news[0].tone === 'good' || d.news[0].tone === 'info') && collectorSummary(rel).count === 1,
    { ok: res.ok, cashDelta: Math.round(d.label.cash - cash0), calc: est.netRevenue - est.cost, units: est.expectedUnits, rate: est.sellRate, news: d.news[0]?.title, msg: res.message?.slice(0, 140) });
  // 第 2、3 版
  const fanAfter1 = a.fandomRep ?? 0;
  const r2 = dropCollectorEdition(d, rel.id, 'splatter', 500);
  const fanAfter2 = a.fandomRep ?? 0;
  const r3 = dropCollectorEdition(d, rel.id, 'rsd', 500);
  const fanAfter3 = a.fandomRep ?? 0;
  const r4 = dropCollectorEdition(d, rel.id, 'cassette', 500);
  check('同作第 2 版（溅墨 500 张）正常发售且相对首版口碑轻微递减；第 3 版（RSD 500 张）计入“割韭菜”反噬粉圈 −1.6、公众 −0.55（消息含割韭菜）；第 4 版被「最多 3 版」拦截',
    r2.ok && r2.estimate?.editionIndex === 1 && r2.estimate.fandomDelta === -0.1 && r3.ok && r3.estimate?.editionIndex === 2 && r3.estimate.fandomDelta === -1.6 && r3.estimate.publicDelta < -0.5
    && fanAfter1 > fan0 && fanAfter2 < fanAfter1 && fanAfter3 < fanAfter2 - 1.0 && d.news.slice(0, 4).some((n) => (n.text ?? '').includes('割韭菜')) && !r4.ok && (r4.error ?? '').includes('最多发售 3 种') && (rel.collectorEditions?.length ?? 0) === 3,
    { r2: r2.ok, r3: r3.ok, r4: r4.error, fan: [fan0, fanAfter1, fanAfter2, fanAfter3], e2: r2.estimate && { idx: r2.estimate.editionIndex, fd: r2.estimate.fandomDelta, pd: r2.estimate.publicDelta }, e3: r3.estimate && { idx: r3.estimate.editionIndex, fd: r3.estimate.fandomDelta, pd: r3.estimate.publicDelta }, n: (rel.collectorEditions ?? []).length, nh: d.news.slice(0, 4).map((n) => (n.text ?? '').includes('割韭菜')) });
  // 校验失败路径
  const dErr = baseState(2020, 100); const aErr = addArtist(dErr); const relErr = addRelease(dErr);
  const qBad = dropCollectorEdition(dErr, relErr.id, 'color', 1001);
  const qSmall = dropCollectorEdition(dErr, relErr.id, 'color', 100);
  const poor = dropCollectorEdition(dErr, relErr.id, 'color', 1000);
  check('发售校验：数量非 50 倍数 / 低于下限报错；现金不足以支付制作费时拒绝且不扣款不写记录',
    !qBad.ok && (qBad.error ?? '').includes('50 的整数倍') && !qSmall.ok && (qSmall.error ?? '').includes('250') && !poor.ok && (poor.error ?? '').includes('现金不足') && dErr.label.cash === 100 && (relErr.collectorEditions?.length ?? 0) === 0,
    { qBad: qBad.error, qSmall: qSmall.error, poor: poor.error });
  // 动作包装
  const dAct = baseState(); const aAct = addArtist(dAct); const rAct = addRelease(dAct);
  const wrapOk = dropCollectorEditionAction(dAct, rAct.id, 'cassette', 1000);
  const wrapBad = dropCollectorEditionAction(dAct, 'nope', 'cassette', 1000);
  check('动作包装：成功返回消息，找不到作品/不可售返回失败；旧存档 Release 无 collectorEditions 字段安全（首次发售自动创建数组）', wrapOk.ok && !wrapBad.ok && (rAct.collectorEditions?.length ?? 0) === 1 && collectorSummary({ ...rAct, collectorEditions: undefined }).count === 0, { wrap: wrapOk.message?.slice(0, 100), bad: wrapBad.error });
  // 冷门艺人/低库存估价边界
  const cold = baseState(); const low = addArtist(cold, { diehardFans: 500, fame: 15, buzz: 10 }); const relLow = addRelease(cold, { heat: 5 });
  const eLow = estimateCollectorEdition(cold, relLow, low, 'color', 3000);
  const eBad = estimateCollectorEdition(cold, { ...relLow, heat: NaN }, undefined as never, 'color', NaN);
  check('边界：低热度/小死忠盘去化率触底 0.12（余货转清仓，不报错）；NaN/缺失艺人安全估算且不产生 NaN',
    eLow.sellRate >= 0.12 && eLow.sellRate <= 0.45 && eLow.expectedUnits === Math.round(3000 * eLow.sellRate) && Number.isFinite(eBad.cost) && Number.isFinite(eBad.netRevenue) && Number.isFinite(eBad.profit) && /^[\d.]+$/.test(eBad.sellRate.toString()),
    { low: { rate: eLow.sellRate, units: eLow.expectedUnits, cost: eLow.cost, profit: eLow.profit }, bad: { rate: eBad.sellRate, net: eBad.netRevenue } });
}

console.log(`\n==== r75 结果：${oks} PASS / ${fails} FAIL ====`);
if (fails > 0) process.exit(1);
