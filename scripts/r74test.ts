/* r74 回归：音乐出版与词曲版权写实——法定机械复制权费率 / 流媒体机械池 / 出版分账 / NPS 估值 / 词曲版权交易 */
import { newGame } from '../src/game/sim';
import { makeRng } from '../src/game/rng';
import { sellPublishingAction } from '../src/game/actions';
import {
  mechanicalRate, streamingMechanicalRate, pubSplitForDeal, companyPubShareFor, companyPublishingNps, trailingArtistRevenue,
  publishingMultiple, publishingCatalogQuote, sellPublishing, STANDARD_PUB_WRITER_SHARE, STANDARD_PUB_PUBLISHER_SHARE,
  PUB_ADMIN_FEE_RATE, PUB_MULTIPLE_MIN, PUB_MULTIPLE_MAX,
} from '../src/game/publishing';
import type { Artist, GameState, Release } from '../src/game/types';

let fails = 0, oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { if (cond) oks++; else fails++; console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`); };
const near = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) <= eps;

function makeArtist(d: GameState, id: string, name: string, patch: Partial<Artist> = {}): Artist {
  const a = JSON.parse(JSON.stringify(d.scoutPool[0].artist)) as Artist;
  a.id = id; a.name = name; a.kind = 'solo'; a.traits = []; a.conditions = []; a.fame = 82; a.fans = 3_000_000; a.diehardFans = 800_000; a.buzz = 50;
  a.tourId = null; a.booking = null; a.promoCycle = null; a.training = null; a.rehab = null; a.reinvention = null; a.cooldowns = {};
  a.contract = { ...a.contract, type: 'full360', publishingShare: 0.35, bookingShare: 0.3, royalty: 0.15, advance: 0, recouped: 0, albumsRequired: 0, albumsDelivered: 0, startAbsWeek: 0, endAbsWeek: 520 } as unknown as Artist['contract'];
  a.history = { ...a.history, awards: 2, no1Singles: 2, top10Singles: 4, bestAlbumPeak: 1, bestSinglePeak: 1 };
  Object.assign(a, patch);
  d.artists.push(a);
  return d.artists[d.artists.length - 1];
}
function addRelease(d: GameState, id: string, artistId: string, patch: Partial<Release> & Record<string, unknown> = {}): Release {
  const rel = {
    id, kind: 'album', artistId, projectId: 'p74', title: id, genre: 'pop', releaseAbsWeek: 20, releaseYear: 2020, launched: true, heat: 30,
    soldCatalog: false, history: [], totalRevenue: 0, totalCost: 0, metrics: { revenue: 0, profit: 0 }, campaign: { auto: false, levels: {} },
    ...patch,
  } as unknown as Release;
  d.releases.push(rel);
  return rel;
}
function baseState(): GameState {
  const d = newGame({ companyName: 'r74', color: '#333333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 7401 });
  d.date.absWeek = 60; d.date.year = 2020; d.date.week = 9; d.label.cash = 1_000_000;
  return d;
}
function hist(weeksFrom: number, weeksTo: number, revenue: number) {
  return Array.from({ length: Math.max(0, weeksTo - weeksFrom + 1) }, (_, i) => ({ absWeek: weeksFrom + i, year: 2020, week: ((weeksFrom + i - 1) % 52) + 1, units: 100, revenue, cost: 10 }));
}

/* 1) 法定费率与分账 */
{
  check('法定机械复制权费率史：1909–1977 2.0¢、1978 2.75¢、1981 4.0¢、1997 6.95¢、1998 7.1¢、2005 8.5¢、2006–2022 9.1¢、2023 12.0¢、2025 12.7¢、2026 13.1¢；NaN 安全',
    mechanicalRate(1960) === 0.02 && mechanicalRate(1978) === 0.0275 && mechanicalRate(1981) === 0.04 && mechanicalRate(1997) === 0.0695
    && mechanicalRate(1998) === 0.071 && mechanicalRate(2005) === 0.085 && mechanicalRate(2010) === 0.091 && mechanicalRate(2022) === 0.091
    && mechanicalRate(2023) === 0.12 && mechanicalRate(2025) === 0.127 && mechanicalRate(2026) === 0.131 && mechanicalRate(NaN) === 0.091,
    { rates: [1960, 1978, 1981, 1997, 1998, 2005, 2022, 2023, 2025, 2026].map((y) => mechanicalRate(y)) });
  check('流媒体机械权池：2015 10.5% / 2018–2022 11.4% / 2023 15.1% / 2024 15.2% / 2025 15.25% / 2026 15.3% / 2027 15.35%（CRB Phonorecords III→IV）',
    streamingMechanicalRate(2015) === 0.105 && streamingMechanicalRate(2018) === 0.114 && streamingMechanicalRate(2022) === 0.114 && streamingMechanicalRate(2023) === 0.151
    && streamingMechanicalRate(2024) === 0.152 && streamingMechanicalRate(2025) === 0.1525 && streamingMechanicalRate(2026) === 0.153 && streamingMechanicalRate(2027) === 0.1535,
    [2015, 2022, 2023, 2026, 2027].map((y) => streamingMechanicalRate(y)));
  const full = pubSplitForDeal('full_pub'), co = pubSplitForDeal('co_pub'), admin = pubSplitForDeal('admin'), self = pubSplitForDeal('self');
  check('出版分账：全出版 50/50、共同出版 75/25、管理协议 88/12（12% 管理费）、自管 100%；标准常量 50/50、管理费 12%',
    STANDARD_PUB_WRITER_SHARE === 0.5 && STANDARD_PUB_PUBLISHER_SHARE === 0.5 && PUB_ADMIN_FEE_RATE === 0.12
    && near(full.writerShare, 0.5) && near(full.publisherShare, 0.5) && near(co.writerShare, 0.75) && near(co.publisherShare, 0.25)
    && near(admin.writerShare, 0.88) && near(admin.adminFee, 0.12) && near(self.writerShare, 1) && self.publisherShare === 0,
    { full, co, admin, self });
}

/* 2) NPS / 估值 / 交易 */
{
  const d = baseState();
  const a = makeArtist(d, 'a74', '词曲测试歌手');
  addRelease(d, 'r74_main', a.id, { releaseAbsWeek: 20, history: hist(1, 60, 100_000) }); // 窗口 abs>8 → 52 周 × 100k = 5.2M
  addRelease(d, 'r74_sold', a.id, { soldCatalog: true, releaseAbsWeek: 5, history: hist(9, 60, 900_000) }); // 已售不应计入
  const b = makeArtist(d, 'b74', '无词曲份额歌手', { contract: { ...a.contract, publishingShare: 0 } });
  addRelease(d, 'r74_b', b.id, { history: hist(1, 60, 100_000) });
  const c = makeArtist(d, 'c74', '无流水歌手');
  addRelease(d, 'r74_c', c.id, { history: [] });

  const tr = trailingArtistRevenue(d, a.id, 52);
  const nps = companyPublishingNps(d, a);
  const mult = publishingMultiple(d, a);
  check('过去 52 周流水只统计窗口内未售曲库（5.2M，不含已售曲库 52×900k）；公司年化 NPS = 5.2M × 14% × 35% = $254,800；已售词曲份额后 NPS=0',
    near(tr, 5_200_000, 1) && Math.round(nps) === 254_800 && near(companyPublishingNps(d, b), 0) && companyPublishingNps(d, c) === 0
    && near(companyPubShareFor(a, 1_000_000), 350_000) && near(companyPubShareFor(b, 1_000_000), 0),
    { tr, nps: Math.round(nps), mult, shareBefore: companyPubShareFor(a, 1_000_000) });
  const lowMult = (() => { const d2 = baseState(); const x = makeArtist(d2, 'x', 'x', { fame: 20, history: { awards: 0, no1Singles: 0, top10Singles: 0, bestAlbumPeak: null, bestSinglePeak: null } as never }); return publishingMultiple(d2, x); })();
  const highMult = (() => { const d2 = baseState(); const x = makeArtist(d2, 'y', 'y', { fame: 98, history: { awards: 3, no1Singles: 3, top10Singles: 3, bestAlbumPeak: 1, bestSinglePeak: 1 } as never }); return publishingMultiple(d2, x); })();
  check('词曲曲库倍数：名气 82 + 2 奖 + 冠军单曲/专辑 + Top10 + 近一年发片 → 21.8×；低名气/无荣誉约 12×、顶级 30× 封顶，区间 8–30×',
    mult > 20 && mult < 24 && PUB_MULTIPLE_MIN === 8 && PUB_MULTIPLE_MAX === 30 && lowMult >= 8 && lowMult < 15 && highMult > 22 && highMult <= 30,
    { mult, lowMult, highMult });
  const q = publishingCatalogQuote(d, a.id);
  check('词曲报价：NPS $254,800 × 21.8× ≈ $5,555,000（按千取整），区间 [mult−3, mult+4] 钳制；无份额/无流水/已售/找不到艺人分别给出明确原因',
    q.ok && q.share === 0.35 && Math.round(q.annualNps) === 254_800 && Math.abs(q.multiple - mult) < 1e-9 && q.value === Math.round(Math.round(nps) * mult / 1000) * 1000
    && q.value > 5_000_000 && q.minMultiple >= 8 && q.maxMultiple <= 30
    && (publishingCatalogQuote(d, b.id).reason ?? '').includes('未持有') && (publishingCatalogQuote(d, c.id).reason ?? '').includes('流水不足')
    && (publishingCatalogQuote(d, 'nope').reason ?? '').includes('找不到'),
    { ok: q.ok, nps: q.annualNps, mult: q.multiple, value: q.value, range: [q.minMultiple, q.maxMultiple], b: publishingCatalogQuote(d, b.id).reason, c: publishingCatalogQuote(d, c.id).reason });

  const cash0 = d.label.cash, rev0 = d.label.totalRevenue, n0 = d.news.length;
  const r1 = sellPublishingAction(d, a.id);
  const after = d.artists.find((x) => x.id === a.id)!;
  check('出售词曲份额：一次性现金 + 总收入增加 = 报价、标记 publishingSoldAbsWeek / Value、发「🎼 词曲版权交易」新闻；此后词曲池留存 = 0（releases 成本口径）且再卖报错',
    r1.ok && near(d.label.cash, cash0 + q.value, 1) && near(d.label.totalRevenue, rev0 + q.value, 1) && after.publishingSoldAbsWeek === 60 && after.publishingSoldValue === q.value
    && d.news.length === n0 + 1 && d.news[0].title.includes('词曲版权交易') && companyPubShareFor(after, 1_000_000) === 0 && Math.round(companyPublishingNps(d, after)) === 0
    && r1.message?.includes('21.8') === true,
    { ok: r1.ok, cashDelta: Math.round(d.label.cash - cash0), value: q.value, flag: after.publishingSoldAbsWeek, msg: r1.message?.slice(0, 90) });
  const r2 = sellPublishingAction(d, a.id);
  const q2 = publishingCatalogQuote(d, a.id);
  check('重复出售被拦截；已售报价返回原因与已售周/成交额；母带仍保留（模拟旧存档无 publishing* 字段时 companyPubShareFor 正常给份额，安全兼容）',
    !r2.ok && (r2.error ?? '').includes('出售') && !q2.ok && (q2.reason ?? '').includes('已') && r2.error !== undefined
    && (() => { const old = makeArtist(baseState(), 'old', '旧档歌手'); delete (old as unknown as Record<string, unknown>).publishingSoldAbsWeek; delete (old as unknown as Record<string, unknown>).publishingSoldValue; return near(companyPubShareFor(old, 200_000), 70_000, 1e-6); })(),
    { r2: r2.error, q2: q2.reason });
  // 低流水/低估值边界
  const dLow = baseState(); const low = makeArtist(dLow, 'low', '小透明', { fame: 20 }); addRelease(dLow, 'rl', low.id, { history: hist(58, 60, 1000) });
  const qLow = publishingCatalogQuote(dLow, low.id);
  check('低流水 / 低估值边界：NPS < $500 或估值低于当年 $50K 门槛时无报价并说明原因',
    !qLow.ok && ((qLow.reason ?? '').includes('流水不足') || (qLow.reason ?? '').includes('估值过低')), { nps: qLow.annualNps, value: qLow.value, reason: qLow.reason });
  // 纯函数 sellPublishing 与未找到
  const dBad = baseState();
  check('sellPublishing 对不存在艺人安全失败；publishingCatalogQuote NaN/空历史安全', !sellPublishing(dBad, 'nope').ok && publishingCatalogQuote(dBad, 'nope').value === 0);
  void makeRng;
}

console.log(`\n==== r74 结果：${oks} PASS / ${fails} FAIL ====`);
if (fails > 0) process.exit(1);
