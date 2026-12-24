/* r76 回归：演唱会直播 / 影院演唱会电影（免费直播 / 付费直播 / 影院版权）——解锁、报价、结算、口碑与一次性限制 */
import { newGame } from '../src/game/sim';
import {
  LIVESTREAM_DEAL_DEFS, LIVESTREAM_DEAL_LIST, livestreamDealUnlock, livestreamQuote, sellLivestream, type LivestreamQuote,
} from '../src/game/livestream';
import { sellLivestreamAction } from '../src/game/actions';
import type { Artist, GameState, Tour } from '../src/game/types';

let fails = 0, oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { if (cond) oks++; else fails++; console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`); };

function setup(year = 2020, cash = 2_000_000, tourPatch: Partial<Tour> & Record<string, unknown> = {}) {
  const d = newGame({ companyName: 'r76', color: '#333333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 7601 });
  d.date.year = year; d.startYear = year; d.date.absWeek = 60; d.label.cash = cash;
  const a = JSON.parse(JSON.stringify(d.scoutPool[0].artist)) as Artist;
  a.id = 'a76'; a.name = '直播测试歌手'; a.kind = 'solo'; a.traits = []; a.conditions = []; a.fame = 85; a.fans = 6_000_000; a.diehardFans = 1_500_000; a.buzz = 70;
  a.fandomRep = 60; a.publicRep = 62; a.energy = 80; a.stress = 10; a.happiness = 65; a.tourId = null; a.booking = null; a.promoCycle = null; a.training = null; a.rehab = null; a.reinvention = null; a.cooldowns = {};
  a.contract = { ...a.contract, type: 'full360', bookingShare: 0.35, publishingShare: 0, royalty: 0.15, advance: 0, recouped: 0, albumsRequired: 0, albumsDelivered: 0 } as unknown as Artist['contract'];
  d.artists.push(a);
  const tour = {
    id: 't76', artistId: a.id, name: '直播测试巡演', tier: 'arena', status: 'completed', totalDates: 14, datesDone: 14, totalWeeks: 7, weeksDone: 7,
    totalAttendance: 180_000, totalGross: 18_000_000, liveRep: 82, avgRating: 85, recorded: true, recordedShowIndex: 2,
    showLogs: [{ absWeek: 58, year, week: 6, dateIndex: 2, venue: '纽约·Madison Square Garden', attendance: 14_000, capacityFill: 1, ticketPrice: 95, rating: 88, vocalMode: 'live', repDelta: 3 }],
    ...tourPatch,
  } as unknown as Tour;
  d.tours.push(tour);
  return { d, a, tour: d.tours[0] };
}

/* 1) 解锁与报价校验 */
{
  const { d, a, tour } = setup(2020);
  check('直播方案定义与年代：免费直播 2016+ / 付费直播 2020+ / 影院演唱会电影 2019+；2008 年全不可用、2017 仅免费、2019 免费+影院、2020 全开',
    LIVESTREAM_DEAL_DEFS.free_stream.fromYear === 2016 && LIVESTREAM_DEAL_DEFS.ticketed_stream.fromYear === 2020 && LIVESTREAM_DEAL_DEFS.cinema_film.fromYear === 2019
    && LIVESTREAM_DEAL_LIST.length === 3 && LIVESTREAM_DEAL_DEFS.ticketed_stream.prodCostBase === 180_000 && LIVESTREAM_DEAL_DEFS.free_stream.prodCostBase === 90_000 && LIVESTREAM_DEAL_DEFS.cinema_film.prodCostBase === 0
    && !livestreamDealUnlock(2008, 'free_stream').ok && livestreamDealUnlock(2017, 'free_stream').ok && !livestreamDealUnlock(2017, 'cinema_film').ok && !livestreamDealUnlock(2017, 'ticketed_stream').ok
    && livestreamDealUnlock(2019, 'cinema_film').ok && !livestreamDealUnlock(2019, 'ticketed_stream').ok && livestreamDealUnlock(2020, 'ticketed_stream').ok,
    { free: livestreamDealUnlock(2016, 'free_stream').ok, ticketed: livestreamDealUnlock(2020, 'ticketed_stream').ok, cinema: livestreamDealUnlock(2019, 'cinema_film').ok });
  const active = setup(2020, 2_000_000, { status: 'active' });
  const notRec = setup(2020, 2_000_000, { recorded: false });
  const noLog = setup(2020, 2_000_000, { showLogs: [] });
  const before2016 = setup(2015);
  const before2020 = setup(2019);
  const noTour = livestreamQuote(d, undefined, 'free_stream');
  check('报价校验：未收官 / 未选录制场 / 录制场未演（无逐场记录）/ 年代未到 / 找不到巡演 均明确报错；getQuote 对已售与旧存档缺 livestream 字段安全',
    !livestreamQuote(d, active.tour, 'ticketed_stream').ok && (livestreamQuote(d, active.tour, 'ticketed_stream').reason ?? '').includes('收官')
    && !livestreamQuote(d, notRec.tour, 'free_stream').ok && (livestreamQuote(d, notRec.tour, 'free_stream').reason ?? '').includes('录制场')
    && !livestreamQuote(d, noLog.tour, 'free_stream').ok && (livestreamQuote(d, noLog.tour, 'free_stream').reason ?? '').includes('尚未演出')
    && !livestreamQuote(before2016.d, before2016.tour, 'free_stream').ok && !livestreamQuote(before2020.d, before2020.tour, 'ticketed_stream').ok && livestreamQuote(before2020.d, before2020.tour, 'cinema_film').ok
    && !noTour.ok && noTour.reason !== undefined && (() => { delete (tour as unknown as Record<string, unknown>).livestream; return livestreamQuote(d, tour, 'cinema_film').ok; })(),
    { active: livestreamQuote(d, active.tour, 'ticketed_stream').reason, notRec: livestreamQuote(d, notRec.tour, 'free_stream').reason, noLog: livestreamQuote(d, noLog.tour, 'free_stream').reason, before2016: livestreamQuote(before2016.d, before2016.tour, 'free_stream').reason, before2020: livestreamQuote(before2020.d, before2020.tour, 'ticketed_stream').reason });
}

/* 2) 报价口径与评分敏感度 */
{
  const { d, tour } = setup(2020);
  const qFree = livestreamQuote(d, tour, 'free_stream');
  const qTick = livestreamQuote(d, tour, 'ticketed_stream');
  const qCin = livestreamQuote(d, tour, 'cinema_film');
  check('三方案报价：免费直播 成本 $90K、分成=观看×$0.12×70%×35%；付费直播 成本 $180K、票价 $14.99、售票=min(观看×9%, 死忠×32%+粉丝×0.4%)、平台抽 30%；影院电影 成本 0、授权金=(70K+观众×5+观看×0.08)×35%；观看人数 >100 万，各项计算一致',
    qFree.ok && qTick.ok && qCin.ok && qFree.viewers > 1_000_000 && qFree.viewers === qTick.viewers && qTick.viewers === qCin.viewers
    && qFree.prodCost === 90_000 && qFree.grossRevenue === Math.round(qFree.viewers * 0.12 * 0.7) && qFree.companyRevenue === Math.round(qFree.grossRevenue * 0.35) && qFree.profit === qFree.companyRevenue - 90_000
    && qTick.prodCost === 180_000 && qTick.ticketPrice === 14.99 && qTick.tickets === Math.round(Math.min(qTick.viewers * 0.09, 1_500_000 * 0.32 + 6_000_000 * 0.004))
    && qTick.grossRevenue === Math.round(qTick.tickets * 14.99 * 0.7) && qTick.companyRevenue === Math.round(qTick.grossRevenue * 0.35) && qTick.profit === qTick.companyRevenue - 180_000
    && qCin.prodCost === 0 && qCin.grossRevenue === Math.round(70_000 + 180_000 * 5 + qCin.viewers * 0.08) && qCin.companyRevenue === Math.round(qCin.grossRevenue * 0.35) && qCin.profit === qCin.companyRevenue && qCin.tickets === 0,
    { viewers: qFree.viewers, free: { rev: qFree.companyRevenue, profit: qFree.profit }, tick: { tickets: qTick.tickets, rev: qTick.companyRevenue, profit: qTick.profit }, cinema: { rev: qCin.companyRevenue, profit: qCin.profit } });
  const high = setup(2020, 2_000_000, { showLogs: [{ absWeek: 58, year: 2020, week: 6, dateIndex: 2, venue: 'MSQ', attendance: 14_000, capacityFill: 1, ticketPrice: 95, rating: 98, vocalMode: 'live', repDelta: 5 }] });
  const low = setup(2020, 2_000_000, { showLogs: [{ absWeek: 58, year: 2020, week: 6, dateIndex: 2, venue: 'MSQ', attendance: 14_000, capacityFill: 1, ticketPrice: 95, rating: 45, vocalMode: 'live', repDelta: -3 }] });
  const qh = livestreamQuote(high.d, high.tour, 'cinema_film');
  const ql = livestreamQuote(low.d, low.tour, 'cinema_film');
  check('录制场评分影响报价：名场面（98 分）观看与影院授权金高于低迷场（45 分）；免费直播话题/粉丝增益最高、影院电影名气/公众口碑最高、付费直播粉丝好感居中',
    qh.ok && ql.ok && qh.showRating === 98 && ql.showRating === 45 && qh.viewers > ql.viewers * 1.1 && qh.grossRevenue > ql.grossRevenue * 1.02
    && qFree.buzzGain > qTick.buzzGain && qTick.buzzGain > qCin.buzzGain && qCin.fameGain > qFree.fameGain && qFree.fameGain > qTick.fameGain
    && qCin.publicDelta > qFree.publicDelta && qFree.publicDelta > qTick.publicDelta && qFree.fandomDelta > qTick.fandomDelta && qTick.fandomDelta > qCin.fandomDelta,
    { high: { viewers: qh.viewers, fee: qh.grossRevenue, rating: qh.showRating }, low: { viewers: ql.viewers, fee: ql.grossRevenue, rating: ql.showRating }, gains: [qFree.buzzGain, qTick.buzzGain, qCin.buzzGain] });
}

/* 3) 出售结算 / 口碑 / 一次性限制 */
{
  const { d, a, tour } = setup(2020);
  const cash0 = d.label.cash, costs0 = d.label.totalCosts ?? 0, rev0 = d.label.totalRevenue ?? 0, news0 = d.news.length;
  const buzz0 = a.buzz ?? 0, fame0 = a.fame ?? 0, fan0 = a.fandomRep ?? 0, pub0 = a.publicRep ?? 0;
  const q = livestreamQuote(d, tour, 'free_stream');
  const res = sellLivestream(d, tour.id, 'free_stream');
  check('出售免费直播：现金净变动 = 公司分成 − 制作费，成本/收入台账、巡演 livestream 记录、艺人话题/名气/口碑、新闻全部同步；同一巡演再次出售任何方案均被拦截',
    res.ok && res.quote?.dealType === 'free_stream' && Math.round(d.label.cash - cash0) === q.companyRevenue - q.prodCost
    && Math.round((d.label.totalCosts ?? 0) - costs0) === q.prodCost && Math.round((d.label.totalRevenue ?? 0) - rev0) === q.companyRevenue
    && tour.livestream?.dealType === 'free_stream' && tour.livestream.viewers === q.viewers && tour.livestream.companyRevenue === q.companyRevenue && tour.livestream.prodCost === 90_000
    && Math.abs((a.buzz ?? 0) - (buzz0 + 12)) < 1e-6 && Math.abs((a.fame ?? 0) - Math.min(100, fame0 + 1.2)) < 1e-6 && Math.abs((a.fandomRep ?? 0) - (fan0 + 0.8)) < 1e-6 && Math.abs((a.publicRep ?? 0) - (pub0 + 0.4)) < 1e-6
    && d.news.length === news0 + 1 && d.news[0].title.includes('免费直播') && !livestreamQuote(d, tour, 'ticketed_stream').ok && !sellLivestream(d, tour.id, 'cinema_film').ok,
    { cashDelta: Math.round(d.label.cash - cash0), expect: q.companyRevenue - q.prodCost, news: d.news[0]?.title, locked: tour.livestream?.dealType, second: sellLivestream(d, tour.id, 'cinema_film').error });
  // 付费直播
  const t2 = setup(2020); const q2 = livestreamQuote(t2.d, t2.tour, 'ticketed_stream'); const c20 = t2.d.label.cash;
  const r2 = sellLivestream(t2.d, t2.tour.id, 'ticketed_stream');
  check('出售付费直播：售票 × $14.99 × 70% 平台后净额按 35% 分成，扣 $180K 制作费；新闻/记录正确；现金不足时拒绝且不写记录',
    r2.ok && Math.round(t2.d.label.cash - c20) === q2.companyRevenue - 180_000 && t2.tour.livestream?.dealType === 'ticketed_stream' && t2.tour.livestream.tickets === q2.tickets && t2.d.news[0].title.includes('付费直播') && t2.d.news[0].title.includes(q2.tickets.toLocaleString())
    && (() => { const p = setup(2020, 100); const fail = sellLivestream(p.d, p.tour.id, 'ticketed_stream'); return !fail.ok && (fail.error ?? '').includes('现金不足') && p.tour.livestream === undefined && p.d.label.cash === 100; })(),
    { rev: q2.companyRevenue, cost: 180_000, profit: q2.profit, tickets: q2.tickets, delta: Math.round(t2.d.label.cash - c20) });
  // 影院电影 & 低现金可用
  const t3 = setup(2020, 100); const q3 = livestreamQuote(t3.d, t3.tour, 'cinema_film'); const c30 = t3.d.label.cash; const fame30 = t3.a.fame ?? 0;
  const r3 = sellLivestream(t3.d, t3.tour.id, 'cinema_film');
  check('影院演唱会电影：发行方承担制作与 P&A（制作费 0，低现金也能卖），公司分成 = 授权金 × 35% 直接入账；名气 +1.6 / 公众 +0.6 且现金净增 = 分成',
    r3.ok && Math.round(t3.d.label.cash - c30) === q3.companyRevenue && q3.prodCost === 0 && t3.tour.livestream?.dealType === 'cinema_film' && t3.tour.livestream.prodCost === 0
    && Math.abs((t3.a.fame ?? 0) - Math.min(100, fame30 + 1.6)) < 1e-6 && t3.d.news[0].title.includes('影院演唱会电影') && (t3.d.news[0].text ?? '').includes('发行方承担制作与 P&A'),
    { rev: q3.companyRevenue, delta: Math.round(t3.d.label.cash - c30), title: t3.d.news[0]?.title });
  // 动作包装 & 边界
  const t4 = setup(2020); const wrapOk = sellLivestreamAction(t4.d, t4.tour.id, 'cinema_film'); const wrapBad = sellLivestreamAction(t4.d, 'nope', 'free_stream'); const wrapBad2 = sellLivestreamAction(t4.d, t4.tour.id, 'ticketed_stream');
  check('动作包装：成功返回消息；找不到巡演/同一巡演二次出售返回失败与原因；报价/出售对 NaN、缺失 showLogs 与旧存档无 livestream 字段安全',
    wrapOk.ok && !wrapBad.ok && !wrapBad2.ok && (wrapBad2.error ?? '').includes('已售出') && (() => { const b = setup(2020, 2_000_000, { totalAttendance: NaN, showLogs: [{ dateIndex: 2, rating: NaN } as never] }); const q = livestreamQuote(b.d, b.tour, 'free_stream'); return q.ok && Number.isFinite(q.viewers) && Number.isFinite(q.companyRevenue) && q.showRating === 65; })(),
    { wrap: wrapOk.message?.slice(0, 80), bad2: wrapBad2.error });
}

console.log(`\n==== r76 结果：${oks} PASS / ${fails} FAIL ====`);
if (fails > 0) process.exit(1);
