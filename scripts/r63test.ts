/* r63 回归：
 * 1) 周边售罄修复：首周售罄立即 soldOut/新闻/粉圈口碑 +1.2（每条产品线仅一次）、剩余窗口暂停不空转、旧存档已售罄自动补结算
 * 2) 周边补货：restockMerchAction 扣款/加总备货/不重置 weeksLeft/恢复销售；现金不足/结束/非法数量守卫；售罄奖励不刷
 * 3) 建议备货 suggestedMerchStock：随粉丝盘/巡演/限量/产品意愿变化，旧艺人缺字段安全
 * 4) 粉丝暴涨修复：名气软天花板 + 正向口碑漂移受饱和约束 + 周期来源每周合并软压缩，避免多作品/多来源复利滚到 6000 万
 * 5) 直接乘粉路径不越 6000 万上限；旧存档兼容 */
import { newGame, advanceWeek, emptyFinanceReport } from '../src/game/sim';
import { stateRng } from '../src/game/rng';
import { startMerchAction, restockMerchAction, changePersonaAction } from '../src/game/actions';
import {
  MERCH_MAP, createMerchLine, processMerch, restockMerch, suggestedMerchStock, suggestedMerchPrice, merchUnitCost,
} from '../src/game/extras';
import { addFans, beginWeeklyFanAccum, queueFans, flushWeeklyFanAccum, FAN_CAP } from '../src/game/artists';
import type { Artist, GameState, MerchLine, Tour } from '../src/game/types';

let fails = 0; let oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => {
  if (cond) oks++; else fails++;
  console.log(`${cond ? 'OK ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`);
};
const near = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) <= eps;
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

function baseWorld(seed: number, startYear = 2020) {
  const d = newGame({ companyName: 'r63', color: '#333333', logo: 0, startYear, difficulty: 'sandbox', seed });
  d.label.cash = 50_000_000;
  return d;
}
function addArtist(d: GameState, patch: Partial<Artist> = {}, id = 'a_r63'): Artist {
  const a = clone(d.scoutPool[0].artist);
  a.id = id; a.name = '测试歌手_' + id; a.kind = 'solo'; a.traits = []; a.conditions = []; a.energy = 90; a.stress = 10; a.happiness = 65; a.fatigue = 0; a.creativity = 60;
  a.fame = 60; a.fans = 800_000; a.diehardFans = 160_000; a.publicRep = 60; a.fandomRep = 60; a.buzz = 25; a.policy = 'manual'; a.assignment = 'rest'; a.agentId = null; a.autoProduce = false;
  a.tourId = null; a.booking = null; a.promoCycle = null; a.training = null; a.rehab = null; a.reinvention = null; a.mediaPenaltyWeeks = 0; a.cooldowns = {};
  a.persona = 'clean'; a.personaChangedAbsWeek = undefined;
  a.peakTier = 1; a.statusId = 'small';
  a.history = { weeks: 0, singlesReleased: 0, albumsReleased: 0, no1Singles: 0, top10Singles: 0, bestSinglePeak: null, bestAlbumPeak: null, awards: 0, totalRevenue: 0, totalUnits: 0 };
  a.contract = { ...a.contract, type: 'full360', startYear: d.date.year, endAbsWeek: d.date.absWeek + 52 * 6, advance: 0, royalty: 0.15, publishingShare: 0.5, bookingShare: 0.25, recouped: 0, albumsRequired: 0, albumsDelivered: 0, albumDeliveryReleasAbsWeek: 0 as any };
  Object.assign(a, patch);
  d.artists.push(a);
  return d.artists[d.artists.length - 1];
}
function mkFanArtist(patch: Partial<Artist> = {}): Artist {
  return {
    id: 'a_fan_' + Math.random().toString(36).slice(2, 7), name: '粉丝测试', fame: 60, fans: 1_000_000, diehardFans: 250_000,
    publicRep: 60, fandomRep: 60, buzz: 25, traits: [], conditions: [], energy: 90, stress: 10, happiness: 65, fatigue: 5,
    ...patch,
  } as unknown as Artist;
}
function soldOutNews(d: GameState): number {
  return d.news.filter((n) => n.title.includes('售罄')).length;
}
function mkReport(d: GameState) {
  return emptyFinanceReport(d.date.year, d.date.week, d.date.absWeek, d.label.cash);
}
function advanceMerchWeek(d: GameState) {
  const rep = mkReport(d);
  processMerch(d, stateRng(d), rep);
  return rep;
}

/* ============================== 1) 周边售罄：立即结算并暂停窗口 ============================== */
{
  const d = baseWorld(6301, 2020);
  const a = addArtist(d, { fame: 80, fans: 4_000_000, diehardFans: 1_000_000, buzz: 50, publicRep: 62, fandomRep: 55 }, 'a_merch_big');
  const prod = MERCH_MAP['tee'];
  const price = suggestedMerchPrice(d, a, prod);
  const created = createMerchLine(d, { artistId: a.id, productId: 'tee', price, stock: 5000, limited: false });
  check('大粉盘艺人周边上架成功（总备货 stock=5000）', created.ok && created.line?.stock === 5000 && created.line?.weeksLeft === 10, { err: created.error, line: created.line?.id });
  const line = d.merch[d.merch.length - 1];
  const rep0 = a.fandomRep ?? 55;
  const news0 = soldOutNews(d);
  const rep = advanceMerchWeek(d);

  check('首周售罄：sold 封顶 stock=5000 且当周立即置 soldOut=true', line.sold === 5000 && line.stock === 5000 && line.soldOut === true, { sold: line.sold, stock: line.stock, soldOut: line.soldOut, weeksLeft: line.weeksLeft });
  check('售罄当周即发「售罄」新闻（不等窗口结束）并加粉圈口碑 +1.2 且只发一次', soldOutNews(d) === news0 + 1 && near(a.fandomRep ?? 0, rep0 + 1.2, 1e-6) && line.soldOutRewardGiven === true, { news: soldOutNews(d) - news0, repBefore: rep0, repAfter: a.fandomRep });
  check('售罄后剩余窗口保留 9 周（售罄周消耗 1 周），当周流水已入财报', line.weeksLeft === 9 && line.history.length === 1 && (rep.merchRevenue ?? 0) > 0 && (rep.merchRevenue ?? 0) <= line.totalRevenue + 1e-6, { weeksLeft: line.weeksLeft, hist: line.history.length, rev: rep.merchRevenue });

  const snapSold = line.sold, snapWeeks = line.weeksLeft, snapHist = line.history.length, snapRev = line.totalRevenue, snapRep = a.fandomRep ?? 0, snapNews = soldOutNews(d);
  for (let w = 0; w < 4; w++) advanceMerchWeek(d);
  check('售罄后连续 4 周暂停：不空转消耗 weeksLeft、不重复销量/流水/口碑/新闻（不再「卖一周就卡住」无状态）', line.weeksLeft === snapWeeks && line.sold === snapSold && line.history.length === snapHist && near(line.totalRevenue, snapRev, 1e-6) && near(a.fandomRep ?? 0, snapRep, 1e-6) && soldOutNews(d) === snapNews, { weeksLeft: line.weeksLeft, hist: line.history.length, news: soldOutNews(d) - snapNews });

  /* ============================== 2) 补货 ============================== */
  const cash0 = d.label.cash;
  const cost = Math.round(1000 * line.unitCost);
  const rr = restockMerchAction(d, line.id, 1000);
  check('售罄产品线补货 +1000 成功：扣生产成本、stock 变累计总备货 6000、soldOut 清除、剩余窗口不重置（仍 9 周）', rr.ok && near(d.label.cash, cash0 - cost, 0.51) && line.stock === 6000 && line.sold === 5000 && line.soldOut === false && line.weeksLeft === 9, { ok: rr.ok, msg: rr.message, cashDelta: d.label.cash - cash0, cost, stock: line.stock, sold: line.sold, weeksLeft: line.weeksLeft });
  const newsBeforeResell = soldOutNews(d);
  advanceMerchWeek(d);
  check('补货后恢复每周销售：当周再次售罄（sold=6000）、剩余窗口开始继续消耗至 8 周并追加一条售罄新闻', line.sold === 6000 && line.soldOut === true && line.weeksLeft === 8 && line.history.length === 2 && soldOutNews(d) === newsBeforeResell + 1, { sold: line.sold, soldOut: line.soldOut, weeksLeft: line.weeksLeft, hist: line.history.length, news: soldOutNews(d) - newsBeforeResell });
  check('补货后再次售罄不重复发粉圈口碑奖励（每条产品线仅首次 +1.2）', near(a.fandomRep ?? 0, snapRep, 1e-6), { rep: a.fandomRep, before: snapRep });

  // 守卫：现金不足 / 非法数量 / 销售期结束 / 未知产品线
  const cashPoor = d.label.cash;
  d.label.cash = 0;
  const poorRes = restockMerchAction(d, line.id, 5000);
  check('现金不足时补货被拒绝且不改变库存/现金', !poorRes.ok && /现金不足/.test(poorRes.error ?? '') && line.stock === 6000 && d.label.cash === 0, { ok: poorRes.ok, err: poorRes.error, stock: line.stock });
  d.label.cash = cashPoor;
  const zeroRes = restockMerchAction(d, line.id, 0);
  const unknownRes = restockMerchAction(d, 'no_such_line', 200);
  check('补货数量 ≤ 0 或产品线不存在均被拒绝', !zeroRes.ok && !unknownRes.ok && line.stock === 6000, { zero: zeroRes.error, unknown: unknownRes.error });
  const endedLine = clone(line); endedLine.id = 'ended_line'; endedLine.weeksLeft = 0; endedLine.soldOut = false; endedLine.sold = endedLine.stock; d.merch.push(endedLine);
  const endedRes = restockMerchAction(d, endedLine.id, 200);
  check('销售窗口已结束（weeksLeft=0）的产品线不可补货', !endedRes.ok && /结束/.test(endedRes.error ?? '') && endedLine.stock === endedLine.sold && endedLine.stock === 6000, { ok: endedRes.ok, err: endedRes.error });
  // restockMerch 引擎函数直调（不传 report 时同步扣现金）
  const cashDirect = d.label.cash;
  const direct = restockMerch(d, line.id, 200);
  check('restockMerch 直调：stock +200、soldOut 清除、现金扣 200×unitCost', direct.ok && direct.added === 200 && line.stock === 6200 && line.soldOut === false && near(d.label.cash, cashDirect - Math.round(200 * line.unitCost), 0.51), { ok: direct.ok, added: direct.added, stock: line.stock, cashDelta: d.label.cash - cashDirect });
}

/* ============================== 3) 旧存档周边兼容 & 周推进集成 ============================== */
{
  const d = baseWorld(6311, 1999);
  const a = addArtist(d, { fame: 56, fans: 900_000, diehardFans: 150_000, fandomRep: 55 }, 'a_old_merch');
  const oldLine: MerchLine = {
    id: 'old_merch_1', artistId: a.id, productId: 'tee', name: '旧存档 T 恤', icon: '👕', price: 25, unitCost: 6,
    stock: 800, sold: 800, weeksTotal: 10, weeksLeft: 4, limited: false, createdAbsWeek: 0, createdYear: 1999,
    history: [{ absWeek: 0, year: 1999, week: 1, units: 800, revenue: 8000 }], totalRevenue: 8000, totalUnits: 800,
  };
  d.merch.push(oldLine);
  const news0 = soldOutNews(d);
  advanceWeek(d);
  check('旧存档已售罄但无 soldOut 字段的产品线：周推进自动补一次售罄结算并冻结剩余 4 周窗口', oldLine.soldOut === true && oldLine.soldOutRewardGiven === true && oldLine.weeksLeft === 4 && oldLine.sold === 800 && soldOutNews(d) === news0 + 1, { soldOut: oldLine.soldOut, weeksLeft: oldLine.weeksLeft, news: soldOutNews(d) - news0 });
  const news1 = soldOutNews(d);
  const rep1 = a.fandomRep ?? 0;
  advanceWeek(d); advanceWeek(d);
  check('旧存档售罄线连续推进不重复触发新闻/口碑（仅允许正常周口碑向 55 缓慢漂移）', soldOutNews(d) === news1 && Math.abs((a.fandomRep ?? 0) - rep1) < 0.05 && oldLine.weeksLeft === 4, { news: soldOutNews(d) - news1, rep: a.fandomRep, before: rep1 });
  // 旧存档在售产品线：stock 仍按总备货语义，不会出现在库 = stock 的重复计算；旧存档缺可选字段可正常结算
  const oldActive: MerchLine = {
    id: 'old_merch_2', artistId: a.id, productId: 'poster', name: '旧存档海报', icon: '🖼️', price: 15, unitCost: 2,
    stock: 500, sold: 100, weeksTotal: 10, weeksLeft: 5, limited: false, createdAbsWeek: 0, createdYear: 1999,
    history: [], totalRevenue: 1000, totalUnits: 100,
  };
  d.merch.push(oldActive);
  advanceWeek(d);
  check('旧存档在售产品线：按剩余 400 件封顶售罄（不超总备货）、周数递减、不出现负数或重复库存', oldActive.sold === 500 && oldActive.stock === 500 && oldActive.weeksLeft === 4 && oldActive.soldOut === true && oldActive.soldOutRewardGiven === true, { sold: oldActive.sold, stock: oldActive.stock, weeksLeft: oldActive.weeksLeft, soldOut: oldActive.soldOut });
}

/* ============================== 4) suggestedMerchStock 建议备货 ============================== */
{
  const d = baseWorld(6321, 2020);
  const low = addArtist(d, { fame: 30, fans: 50_000, diehardFans: 10_000, buzz: 20, fandomRep: 55 }, 'a_low');
  const high = addArtist(d, { fame: 85, fans: 5_000_000, diehardFans: 1_200_000, buzz: 60, fandomRep: 60 }, 'a_high');
  const mid = addArtist(d, { fame: 65, fans: 400_000, diehardFans: 90_000, buzz: 35, fandomRep: 58 }, 'a_mid');
  const tee = MERCH_MAP['tee']; const poster = MERCH_MAP['poster'];
  const sLow = suggestedMerchStock(d, low, tee);
  const sHigh = suggestedMerchStock(d, high, tee);
  check('建议备货随粉丝盘放大：500 万粉/120 万死忠显著高于 5 万粉/1 万死忠（不再固定 800）', sHigh > sLow * 5 && sLow >= 100 && sHigh <= 500000 && Number.isFinite(sHigh), { low: sLow, high: sHigh });
  const sRegular = suggestedMerchStock(d, mid, tee, { limited: false });
  const sLimited = suggestedMerchStock(d, mid, tee, { limited: true });
  check('限量款销售窗口 6 周 < 常规 10 周：建议备货更少', sLimited < sRegular && sLimited >= 100, { regular: sRegular, limited: sLimited });
  const sNormal = suggestedMerchStock(d, mid, tee, { touring: false });
  const sTouring = suggestedMerchStock(d, mid, tee, { touring: true });
  d.tours.push({ id: 'tour_r63', artistId: mid.id, status: 'active', startAbsWeek: d.date.absWeek } as unknown as Tour);
  mid.tourId = 'tour_r63';
  const sAutoTouring = suggestedMerchStock(d, mid, tee);
  check('巡演中备货建议显著提高（auto 检测巡演状态一致）', sTouring > sNormal * 1.5 && sAutoTouring === sTouring, { normal: sNormal, touring: sTouring, auto: sAutoTouring });
  const sPoster = suggestedMerchStock(d, mid, poster, { touring: false });
  const sTeeNoTour = suggestedMerchStock(d, mid, tee, { touring: false });
  check('产品购买意愿影响备货（T 恤 appeal 1.15 > 海报 0.95）', sTeeNoTour > sPoster, { tee: sTeeNoTour, poster: sPoster });
  const minimalOld = { fans: 30_000, diehardFans: 6_000, fame: 20 } as unknown as Artist;
  const sOld = suggestedMerchStock(d, minimalOld, tee);
  check('旧存档艺人缺 buzz/fandomRep/tourId 时建议备货安全有限', Number.isFinite(sOld) && sOld >= 100 && sOld <= 500000, { sOld });
  // startMerchAction 使用建议备货可正常上架
  const price = suggestedMerchPrice(d, high, tee);
  const sm = startMerchAction(d, { artistId: high.id, productId: 'tee', price, stock: suggestedMerchStock(d, high, tee), limited: false });
  const line = d.merch[d.merch.length - 1];
  check('按建议备货上架成功，stock 与建议一致且未超 createMerchLine 上限', sm.ok && line.stock === suggestedMerchStock(d, high, tee) && line.stock <= 500000, { ok: sm.ok, stock: line?.stock, err: sm.error });
}

/* ============================== 5) 粉丝暴涨修复：口碑漂移与名气软天花板 ============================== */
{
  const big = mkFanArtist({ fans: 30_000_000, diehardFans: 6_000_000, fame: 60, publicRep: 100, fandomRep: 60 });
  const f0 = big.fans;
  for (let i = 0; i < 8; i++) addFans(big, 1, 0, 0);
  const gNeutral = big.fans / f0 - 1;
  check('高公众口碑正向漂移受体量饱和约束：3000 万粉/名气 60 连打 8 次中性 addFans 总涨幅 < 0.3%（旧实现约 +4.5%）', gNeutral >= 0 && gNeutral < 0.003, { gainPct: +(gNeutral * 100).toFixed(3), fans: big.fans });

  const lowFame = mkFanArtist({ fans: 20_000_000, diehardFans: 4_000_000, fame: 55, peakTier: 3, publicRep: 60, fandomRep: 60 });
  const highFame = mkFanArtist({ fans: 20_000_000, diehardFans: 4_000_000, fame: 95, peakTier: 3, publicRep: 60, fandomRep: 60 });
  addFans(lowFame, 1.05, 0, 0);
  addFans(highFame, 1.05, 0, 0);
  const dLow = lowFame.fans - 20_000_000; const dHigh = highFame.fans - 20_000_000;
  check('名气软天花板：同 2000 万粉，名气 55 的 5% 曝光增量显著低于名气 95（世界级巨星才接近 6000 万上限）', dLow > 0 && dHigh > dLow * 2.5 && dHigh < 2_000_000, { dLow: Math.round(dLow), dHigh: Math.round(dHigh), lowFans: lowFame.fans, highFans: highFame.fans });

  const nearCapLowFame = mkFanArtist({ fans: 50_000_000, diehardFans: 10_000_000, fame: 55, publicRep: 70, fandomRep: 60 });
  addFans(nearCapLowFame, 1.4, 0.2, 0);
  check('名气不足却已 5000 万粉：即使 1.4 倍强曝光也几乎不再增长且不超过 6000 万', nearCapLowFame.fans >= 50_000_000 && nearCapLowFame.fans - 50_000_000 < 80_000 && nearCapLowFame.fans <= FAN_CAP, { delta: nearCapLowFame.fans - 50_000_000, fans: nearCapLowFame.fans });
}

/* ============================== 6) 每周周期涨粉合并与软压缩 ============================== */
{
  const basePatch = { fans: 1_000_000, diehardFans: 250_000, fame: 60, publicRep: 68, fandomRep: 60 };
  const agg = mkFanArtist({ ...basePatch });
  const seq = mkFanArtist({ ...basePatch });
  beginWeeklyFanAccum();
  for (let i = 0; i < 5; i++) queueFans(agg, 1.02, 0.005, 0.001);
  const flushed = flushWeeklyFanAccum();
  for (let i = 0; i < 5; i++) addFans(seq, 1.02, 0.005, 0.001);
  const gAgg = agg.fans - 1_000_000; const gSeq = seq.fans - 1_000_000;
  check('同周 5 个来源 queueFans 合并为 1 次 addFans + >4% 软压缩：总涨粉明显小于分散调用 5 次（不再复利叠加）', flushed.length === 1 && flushed[0].calls === 5 && gAgg > 0 && gAgg < gSeq * 0.75, { aggGain: gAgg, seqGain: gSeq, ratio: +(gAgg / gSeq).toFixed(2), rawPct: +flushed[0].rawPct.toFixed(2) });
  check('flush 返回聚合明细（每艺人 1 条）且桶已清空，重复 flush 不重复加粉', flushed[0].artistId === agg.id && flushWeeklyFanAccum().length === 0, { flushed: flushed.length, second: flushWeeklyFanAccum().length });

  const a1 = mkFanArtist({ ...basePatch }); const a2 = mkFanArtist({ ...basePatch });
  beginWeeklyFanAccum();
  queueFans(a1, 1.01, 0, 0); queueFans(a2, 1.01, 0, 0);
  const f2 = flushWeeklyFanAccum();
  check('聚合桶按艺人隔离：两位艺人各结算一次，不会合到同一粉丝盘', f2.length === 2 && a1.fans > 1_000_000 && a2.fans > 1_000_000, { len: f2.length, a1: a1.fans, a2: a2.fans });

  const neg = mkFanArtist({ ...basePatch });
  beginWeeklyFanAccum();
  queueFans(neg, 0.9, 0, 0);
  const fNeg = flushWeeklyFanAccum();
  check('负向倍率（丑闻/脱粉）不受聚合延迟：立即生效且不进入正向桶', neg.fans < 1_000_000 && fNeg.length === 0, { fans: neg.fans, flushed: fNeg.length });
}

/* ============================== 7) 长期每周多来源复利不再冲到 6000 万 ============================== */
{
  const a = mkFanArtist({ fans: 500_000, diehardFans: 120_000, fame: 60, publicRep: 90, fandomRep: 60 });
  let prev = a.fans; let maxWeekPct = 0;
  for (let w = 0; w < 520; w++) {
    beginWeeklyFanAccum();
    queueFans(a, 1.02, 0.002, 0.0005);
    queueFans(a, 1.015, 0.001, 0.0002);
    queueFans(a, 1.01, 0, 0.0002);
    flushWeeklyFanAccum();
    maxWeekPct = Math.max(maxWeekPct, a.fans / prev - 1);
    prev = a.fans;
  }
  check('连续 520 周（10 年）每周 3 个正向来源 + 高口碑漂移：粉丝收敛在名气软天花板内，远低于 6000 万硬上限', a.fans > 5_000_000 && a.fans < 35_000_000 && a.fans < FAN_CAP && Number.isFinite(a.diehardFans), { fans: a.fans, diehard: a.diehardFans, maxWeekPct: +(maxWeekPct * 100).toFixed(2) });
  check('长期每周最高单周涨幅受控（< 6%，不会出现一周暴涨）', maxWeekPct < 0.06 && maxWeekPct > 0, { maxWeekPct: +(maxWeekPct * 100).toFixed(2) });
}

/* ============================== 8) advanceWeek 集成：高口碑无新作不滚雪球 & 直接乘粉不越上限 ============================== */
{
  const d = baseWorld(6361, 1995);
  const a = addArtist(d, { fame: 65, fans: 30_000_000, diehardFans: 6_000_000, publicRep: 92, fandomRep: 60, policy: 'manual', assignment: 'rest' }, 'a_drift63');
  const f0 = a.fans;
  let maxJump = 0; let pf = a.fans;
  for (let w = 0; w < 12; w++) {
    advanceWeek(d);
    const cur = d.artists.find((x) => x.id === a.id) ?? d.alumni.find((x) => x.id === a.id);
    if (!cur) break;
    maxJump = Math.max(maxJump, cur.fans / pf - 1); pf = cur.fans;
  }
  const cur = d.artists.find((x) => x.id === a.id) ?? d.alumni.find((x) => x.id === a.id);
  const fansEnd = cur?.fans ?? pf;
  check('周推进集成：3000 万粉高口碑艺人 12 周无新作，不再滚向 6000 万（r64：r98 起掉粉更快：约 -5%～-12%）', !!cur && fansEnd >= f0 * 0.86 && fansEnd < f0 * 1.005 && maxJump < 0.02, { f0, fansEnd, gainPct: +((fansEnd / f0 - 1) * 100).toFixed(3), maxWeekPct: +(maxJump * 100).toFixed(3) });
  check('周推进集成无 NaN / 负粉丝 / 死忠不超总盘', Number.isFinite(fansEnd) && fansEnd >= 100 && (cur?.diehardFans ?? 0) >= 0 && (cur?.diehardFans ?? 0) <= fansEnd, { fansEnd, die: cur?.diehardFans });
}
{
  const d = baseWorld(6371, 2020);
  const a = addArtist(d, { fame: 70, fans: FAN_CAP, diehardFans: 10_000_000, buzz: 50, publicRep: 70, fandomRep: 60 }, 'a_capclamp');
  d.label.cash = 5_000_000;
  const res = changePersonaAction(d, a.id, 'sexy');
  check('直接乘粉的人设重塑路径也被限制在 6000 万硬上限内（旧版可乘到 6000 万以上）', res.ok && a.fans <= FAN_CAP && a.fans >= 100 && (a.diehardFans ?? 0) <= a.fans, { ok: res.ok, msg: res.message, fans: a.fans, die: a.diehardFans });
  check('人设重塑后粉丝/死忠数值有限、不出现 NaN', Number.isFinite(a.fans) && Number.isFinite(a.diehardFans) && Number.isFinite(a.fandomRep ?? 0), { fans: a.fans, die: a.diehardFans, rep: a.fandomRep });
}

console.log(fails === 0 ? `\nR63 AUDIT PASS (${oks} checks)` : `\nR63 AUDIT FAIL (${fails} failed / ${oks} ok)`);
process.exit(fails ? 1 : 0);
