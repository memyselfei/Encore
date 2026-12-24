/* r86 回归：流媒体时代粉圈打投作战室——组织度派生、年代门槛、合规 / 刷流 / 机器刷量、Stationhead 时代加成、
 * 多版本矩阵与 2025 D2C 新规、论坛控评反黑、独立派生 RNG（不改主 rngState）、每周加成、平台 2024+ 罚金与编辑歌单封禁、
 * 粉圈疲劳 / 监控 / 冷却 / 叫停 / 离队与曲库出售终止、旧存档兼容 */
import { newGame, advanceWeek, emptyFinanceReport } from '../src/game/sim';
import type { Artist, FinanceReport, GameState, Release } from '../src/game/types';
import { makeRng } from '../src/game/rng';
import {
  FAN_OPS_TACTICS, FAN_OPS_TACTIC_MAP, FAN_OPS_INTENSITY_ORDER, defaultFanOpsOrg, ensureFanOpsState, fanOpsDetectChance, fanOpsEffectiveRange,
  fanOpsIntensityDef, fanOpsOrgFor, fanOpsQuote, fanOpsReadyArtistCount, fanOpsTotalStrikes, launchFanOp, processFanOps, stopFanOp,
} from '../src/game/fanops';

let fails = 0, oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { if (cond) oks++; else fails++; console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`); };

function setup(year = 2020, seed = 8600) {
  const d = newGame({ companyName: 'r86粉圈', color: '#2f6f68', logo: 0, startYear: Math.min(2020, year), difficulty: 'sandbox', seed });
  if (year > 2020) { d.date.year = year; d.startYear = year; }
  return d;
}
function addArtist(d: GameState, over: Partial<Artist> = {}): Artist {
  const base = d.scoutPool[0]?.artist ?? ({ id: 'x', name: 'x' } as Artist);
  const a = JSON.parse(JSON.stringify(base)) as Artist;
  a.id = over.id ?? 'a_fan';
  a.name = over.name ?? '粉圈测试歌手';
  a.genre = over.genre ?? 'pop';
  a.fame = over.fame ?? 58;
  a.fans = over.fans ?? 2_000_000;
  a.diehardFans = over.diehardFans ?? 120_000;
  a.publicRep = over.publicRep ?? 60;
  a.fandomRep = over.fandomRep ?? 64;
  a.buzz = over.buzz ?? 40;
  a.energy = 85; a.stress = 8; a.happiness = 65;
  a.rehab = null;
  a.traits = over.traits ?? [];
  a.prefs = Object.assign({}, a.prefs || {}, { mediaShy: 40, artistic: 50 }, over.prefs || {});
  a.contract = Object.assign({}, a.contract, { type: 'full360', bookingShare: 0.3, endAbsWeek: d.date.absWeek + 52 * 3 });
  d.artists.push(a);
  return a;
}
function addRelease(d: GameState, artist: Artist, over: Partial<Release> = {}): Release {
  const rel = {
    id: over.id ?? `rel_r86_${d.releases.length}`, artistId: artist.id, projectId: 'p_r86', kind: 'single', title: over.title ?? '粉圈热单',
    genre: artist.genre, launched: true, releaseAbsWeek: over.releaseAbsWeek ?? d.date.absWeek, releaseYear: d.date.year, heat: over.heat ?? 50,
    soldCatalog: false, status: 'active', editionType: undefined, category: undefined, formats: ['digital'], campaign: { levels: {} },
    metrics: { units: 0, chartUnits: 0, streamsTotal: 0, airplay: 0, points: 0, revenue: 0, profit: 0, certifiedUnits: 0 },
  } as unknown as Release;
  Object.assign(rel, over);
  d.releases.push(rel);
  return rel;
}
function mkReport(d: GameState): FinanceReport { return emptyFinanceReport(d.date.year, d.date.week, d.date.absWeek, d.label.cash); }
function withOrg(d: GameState, artist: Artist, patch: Partial<ReturnType<typeof defaultFanOpsOrg>>) {
  const st = ensureFanOpsState(d);
  st.orgs[artist.id] = { ...fanOpsOrgFor(d, artist), ...patch };
  return st.orgs[artist.id];
}

/* 1) 初始化 / 组织度派生 */
{
  const d = setup(2020, 8601);
  delete d.fanOps;
  const st = ensureFanOpsState(d);
  const low = addArtist(d, { id: 'a_low', diehardFans: 2_000, fandomRep: 45 });
  const high = addArtist(d, { id: 'a_high', diehardFans: 1_500_000, fandomRep: 78 });
  ensureFanOpsState(d);
  const oLow = fanOpsOrgFor(d, low), oHigh = fanOpsOrgFor(d, high);
  const rep = mkReport(d);
  processFanOps(d, rep);
  check('旧存档懒初始化 fanOps：自动为现役艺人建立组织度档案，死忠盘 / 粉圈口碑越高组织度越高，可 JSON 序列化',
    st.orgs[low.id]?.orgLevel === oLow.orgLevel && st.orgs[high.id]?.orgLevel === oHigh.orgLevel && oHigh.orgLevel > oLow.orgLevel && oLow.orgLevel >= 5 && oHigh.orgLevel <= 80
    && st.totalSpent === 0 && st.campaigns.length === 0 && rep.revenueTotal === 0 && JSON.stringify(st).length > 30,
    { lowOrg: oLow.orgLevel, highOrg: oHigh.orgLevel, tactics: FAN_OPS_TACTICS.length });
}

/* 2) 战术年代门槛与成本 CPI 折算 */
{
  const d2010 = setup(2010, 8602);
  const a10 = addArtist(d2010, { id: 'a10' });
  const r10 = addRelease(d2010, a10, { id: 'r10' });
  const qVar2010 = fanOpsQuote(d2010, a10, 'variants', 'safe', r10.id);
  const qStream2010 = fanOpsQuote(d2010, a10, 'stream_party', 'safe', r10.id);
  const qOpinion2010 = fanOpsQuote(d2010, a10, 'opinion_ops', 'safe');
  const d2012 = setup(2012, 8603); const a12 = addArtist(d2012, { id: 'a12' }); const r12 = addRelease(d2012, a12, { id: 'r12' });
  const qStream2012 = fanOpsQuote(d2012, a12, 'stream_party', 'safe', r12.id);
  const d2013 = setup(2013, 8604); const a13 = addArtist(d2013, { id: 'a13' }); const r13 = addRelease(d2013, a13, { id: 'r13' });
  const qStream2013 = fanOpsQuote(d2013, a13, 'stream_party', 'safe', r13.id);
  const d2018 = setup(2018, 8605); const a18 = addArtist(d2018, { id: 'a18' }); const r18 = addRelease(d2018, a18, { id: 'r18' });
  const qVar2018 = fanOpsQuote(d2018, a18, 'variants', 'safe', r18.id);
  const d2019 = setup(2019, 8606); const a19 = addArtist(d2019, { id: 'a19' }); const r19 = addRelease(d2019, a19, { id: 'r19' });
  const qShort2018 = fanOpsQuote(d2018, a18, 'short_video', 'safe', r18.id);
  const qShort2019 = fanOpsQuote(d2019, a19, 'short_video', 'safe', r19.id);
  check('粉圈战术年代门槛：2010 只有论坛控评；2013 起集体听歌派对；2018 起多版本矩阵；2019 起短视频加速版挑战；未解锁时明确提示起始年',
    qOpinion2010.ok && !qStream2010.ok && (qStream2010.error ?? '').includes('2013') && !qVar2010.ok && (qVar2010.error ?? '').includes('2018')
    && !qStream2012.ok && qStream2013.ok && qVar2018.ok && !qShort2018.ok && (qShort2018.error ?? '').includes('2019') && qShort2019.ok);
  const d1990 = setup(2010, 8607); const a90 = addArtist(d1990, { id: 'a90' });
  const d2020 = setup(2020, 8608); const a20 = addArtist(d2020, { id: 'a20' });
  const q90 = fanOpsQuote(d1990, a90, 'opinion_ops', 'safe');
  const q20 = fanOpsQuote(d2020, a20, 'opinion_ops', 'safe');
  check('成本按 CPI 折算：同战术 2010 年成本低于 2020 年；报价含可执行标志与周数', q90.ok && q20.ok && q20.cost > q90.cost && q20.weeks === 2 && q90.weeks === 2 && q90.cost >= 100,
    { q90: [q90.ok, q90.cost, q90.error], q20: [q20.ok, q20.cost, q20.error, q20.weeks] });
}

/* 3) 资格检查：作品、年龄、组织度、疲劳、冷却、现金、双开 */
{
  const d = setup(2020, 8609);
  const a = addArtist(d, { id: 'a_req', diehardFans: 3_000, fandomRep: 50 }); // 组织度较低
  withOrg(d, a, { orgLevel: 25, fatigue: 0, watch: 0, strikes: 0 });
  const relOld = addRelease(d, a, { id: 'rel_old', releaseAbsWeek: d.date.absWeek - 30 });
  const rel = addRelease(d, a, { id: 'rel_ok', releaseAbsWeek: d.date.absWeek - 2 });
  const relEdition = addRelease(d, a, { id: 'rel_ed', editionType: 'deluxe' as any });
  const relDvd = addRelease(d, a, { id: 'rel_dvd', category: 'dvd' as any });
  const relSold = addRelease(d, a, { id: 'rel_sold', soldCatalog: true });
  const qNoRel = fanOpsQuote(d, a, 'stream_party', 'safe');
  const qOld = fanOpsQuote(d, a, 'stream_party', 'safe', relOld.id);
  const qEd = fanOpsQuote(d, a, 'stream_party', 'safe', relEdition.id);
  const qDvd = fanOpsQuote(d, a, 'stream_party', 'safe', relDvd.id);
  const qSold = fanOpsQuote(d, a, 'stream_party', 'safe', relSold.id);
  const qAgg = fanOpsQuote(d, a, 'stream_party', 'aggressive', rel.id);
  const qBot = fanOpsQuote(d, a, 'stream_party', 'bot', rel.id);
  const qOpNoRel = fanOpsQuote(d, a, 'opinion_ops', 'safe');
  const org = fanOpsOrgFor(d, a);
  check('资格门槛：目标作品必须已发行 / 未售曲库 / 非特别版 / 非影像 / 发行 ≤26 周；论坛控评无需作品；低组织度（<30）不能直接发动刷流指南或机器刷流',
    !qNoRel.ok && !qOld.ok && (qOld.error ?? '').includes('26') && !qEd.ok && !qDvd.ok && !qSold.ok && qOpNoRel.ok && org.orgLevel < 30
    && !qAgg.ok && (qAgg.error ?? '').includes('组织度') && !qBot.ok && org.orgLevel < 55,
    { orgLevel: org.orgLevel, qAggErr: qAgg.error });
  // 疲劳 / 现金 / 冷却
  const strong = addArtist(d, { id: 'a_strong', diehardFans: 900_000, fandomRep: 72 });
  const rStrong = addRelease(d, strong, { id: 'rel_strong', releaseAbsWeek: d.date.absWeek });
  withOrg(d, strong, { fatigue: 85 });
  const qFatigue = fanOpsQuote(d, strong, 'stream_party', 'safe', rStrong.id);
  withOrg(d, strong, { fatigue: 0 });
  const cash0 = d.label.cash;
  d.label.cash = 10;
  const qPoor = fanOpsQuote(d, strong, 'short_video', 'aggressive', rStrong.id);
  d.label.cash = cash0;
  check('粉圈疲劳 ≥ 80 时所有战役不可发动；现金不足时拒绝高价战役', !qFatigue.ok && (qFatigue.error ?? '').includes('疲劳') && !qPoor.ok && (qPoor.error ?? '').includes('现金'));
}

/* 4) 发起集体听歌派对：独立 RNG、扣费、冷却、不可双开 */
{
  const d = setup(2020, 8610);
  const a = addArtist(d, { id: 'a_launch', diehardFans: 600_000, fandomRep: 68 });
  const rel = addRelease(d, a, { id: 'rel_launch', releaseAbsWeek: d.date.absWeek - 1, heat: 45 });
  const rng0 = d.rngState;
  const cash0 = d.label.cash, costs0 = d.label.totalCosts;
  const q = fanOpsQuote(d, a, 'stream_party', 'safe', rel.id);
  const res = launchFanOp(d, a.id, 'stream_party', 'safe', rel.id);
  const st = d.fanOps!;
  const camp = st.campaigns[0];
  check('发起集体听歌派对（合规）：成本立即扣现金与累计成本，不改变主 rngState（独立派生 RNG），生成 2 周战役与冷却，写入新闻',
    q.ok && res.ok && d.label.cash === cash0 - q.cost && d.label.totalCosts === costs0 + q.cost && d.rngState === rng0 && st.campaigns.length === 1 && st.totalSpent === q.cost
    && camp.tacticId === 'stream_party' && camp.weeksLeft === 2 && camp.totalWeeks === 2 && camp.intensity === 'safe' && camp.spent === q.cost
    && camp.weeklyStreamMult >= q.streamMin - 1e-6 && camp.weeklyStreamMult <= q.streamMax + 1e-6 && camp.weeklySalesMult === 1
    && st.cooldowns[`${a.id}:stream_party`] === d.date.absWeek + 2 + 3 && d.news.some((n) => n.title.includes('粉圈打投')),
    { cost: q.cost, streamMult: camp?.weeklyStreamMult, range: [q.streamMin, q.streamMax], cooldown: st.cooldowns[`${a.id}:stream_party`] });
  const qAgain = fanOpsQuote(d, a, 'variants', 'safe', rel.id);
  stopFanOp(d, camp.id);
  const qSameCd = fanOpsQuote(d, a, 'stream_party', 'safe', rel.id);
  d.date.absWeek += 10;
  const qCd = fanOpsQuote(d, a, 'stream_party', 'safe', rel.id);
  d.date.absWeek -= 10;
  check('双开限制：同一艺人同一时间只能打一场粉圈战役；冷却中同战术不能再次发动（叫停后仍受冷却限制）', !qAgain.ok && (qAgain.error ?? '').includes('进行中') && !qSameCd.ok && (qSameCd.error ?? '').includes('冷却') && qCd.ok,
    { qAgain: qAgain.error, qSameCd: qSameCd.error, qCdOk: qCd.ok });
  check('战术定义完整性：4 大战术 × 3 档强度（合规 / 激进 / 机器）齐全，均含成本 / 周数 / 加成 / 风险 / 被抓效果',
    FAN_OPS_TACTICS.length === 4 && FAN_OPS_TACTICS.every((t) => FAN_OPS_INTENSITY_ORDER.every((k) => { const d2 = t.intensities[k]; return d2 && d2.costBase2020 > 0 && d2.weeks >= 2 && d2.riskBase > 0 && d2.caught && d2.orgReq > 0; })));
}

/* 5) 每周结算（未翻车路线）：流媒体 / 销量加成、热度 / 艺人状态 / 组织度 / 疲劳 / 完成历史 */
{
  const d = setup(2020, 8611);
  const a = addArtist(d, { id: 'a_week', diehardFans: 800_000, fandomRep: 70, buzz: 40, publicRep: 60 });
  const rel = addRelease(d, a, { id: 'rel_week', releaseAbsWeek: d.date.absWeek - 2, heat: 40 });
  // 提高组织度后发动短视频挑战（流媒体 + 销量）
  withOrg(d, a, { orgLevel: 70, fatigue: 0, watch: 0, strikes: 0 });
  const q = fanOpsQuote(d, a, 'short_video', 'safe', rel.id);
  launchFanOp(d, a.id, 'short_video', 'safe', rel.id);
  const camp = d.fanOps!.campaigns[0];
  const rng0 = d.rngState;
  const rep = mkReport(d);
  const org0 = fanOpsOrgFor(d, a);
  const before = { heat: rel.heat, buzz: a.buzz, fanRep: a.fandomRep, pubRep: a.publicRep, org: org0.orgLevel, fatigue: org0.fatigue, fans: a.fans };
  processFanOps(d, rep);
  const afterOrg = fanOpsOrgFor(d, a);
  const applied = rel.viralBoost && rel.viralBoost.label.startsWith('粉圈') && Math.abs(rel.viralBoost.streamMult - camp.weeklyStreamMult) < 1e-6 && rel.viralBoost.weeksLeft === 1;
  const appliedSales = rel.salesBoost && rel.salesBoost.label.startsWith('粉圈') && Math.abs(rel.salesBoost.mult - camp.weeklySalesMult) < 1e-6;
  check('每周结算：未被抓时短视频挑战立刻施加流媒体与销量加成（粉圈标签），热度 / 话题度 / 口碑 / 组织度上升、疲劳累积、授权期递减、不改变主 rngState、无 NaN',
    !!applied && !!appliedSales && rep.revenueTotal === 0 && rep.costTotal === 0 && d.rngState === rng0 && camp.weeksLeft === 2
    && rel.heat > before.heat && a.buzz > before.buzz && a.fandomRep >= before.fanRep && a.publicRep >= before.pubRep && afterOrg.orgLevel > before.org && afterOrg.fatigue > before.fatigue
    && a.fans >= before.fans && !/NaN/.test(JSON.stringify({ heat: rel.heat, org: afterOrg })),
    { mult: camp.weeklyStreamMult, salesMult: camp.weeklySalesMult, weeksLeft: camp.weeksLeft, heat: [before.heat, rel.heat] });
  // 跑完剩余 2 周（尽量找不被抓的确定状态：safe 风险极低；若某周恰被抓则换 seed 测完成路径）
  let completed: any = null;
  for (let seed = 8620; seed < 8650 && !completed; seed++) {
    const dd = setup(2020, seed);
    const aa = addArtist(dd, { id: 'a_done', diehardFans: 800_000, fandomRep: 70 });
    const rr = addRelease(dd, aa, { id: 'rel_done', releaseAbsWeek: dd.date.absWeek - 1, heat: 30 });
    withOrg(dd, aa, { orgLevel: 80, fatigue: 0, watch: 0, strikes: 0 });
    launchFanOp(dd, aa.id, 'stream_party', 'safe', rr.id);
    const c = dd.fanOps!.campaigns[0];
    for (let w = 0; w < 2; w++) processFanOps(dd, mkReport(dd));
    if (dd.fanOps!.campaigns.length === 0 && dd.fanOps!.history[0]?.result === 'completed') completed = { seed, hist: dd.fanOps!.history[0], heat: rr.heat };
  }
  check('战役到期完成：2 周结束后移入历史 completed（记录周数 / 花费 / 无罚款），不再有活跃战役，成功新闻出现', !!completed && completed.hist.weeksDone === 2 && completed.hist.spent > 0 && completed.hist.penalty === 0 && completed.hist.result === 'completed', completed && { seed: completed.seed, summary: completed.hist.summary });
}

/* 6) Stationhead 时代加成 & 组织度 / 疲劳影响 */
{
  const mk = (year: number, seed: number) => {
    const d = setup(year, seed); const a = addArtist(d, { id: 'a_era', diehardFans: 500_000, fandomRep: 65 }); const r = addRelease(d, a, { id: 'r_era' });
    withOrg(d, a, { orgLevel: 60, fatigue: 10, watch: 0, strikes: 0 });
    return { d, a, r };
  };
  const x14 = mk(2014, 8612), x20 = mk(2020, 8612);
  const q14 = fanOpsQuote(x14.d, x14.a, 'stream_party', 'aggressive', x14.r.id);
  const q20 = fanOpsQuote(x20.d, x20.a, 'stream_party', 'aggressive', x20.r.id);
  const lowOrg = mk(2020, 8613); withOrg(lowOrg.d, lowOrg.a, { orgLevel: 20, fatigue: 60 });
  const qLow = fanOpsQuote(lowOrg.d, lowOrg.a, 'stream_party', 'safe', lowOrg.r.id);
  const highOrg = mk(2020, 8613); withOrg(highOrg.d, highOrg.a, { orgLevel: 90, fatigue: 0 });
  const qHigh = fanOpsQuote(highOrg.d, highOrg.a, 'stream_party', 'safe', highOrg.r.id);
  check('组织效率：2018 年后 Stationhead 普及使集体听歌派对效率 ×1.25（2020 同条件加成高于 2014）；高组织度 / 低疲劳的加成显著高于低组织度 / 高疲劳',
    q14.ok && q20.ok && q20.streamMin > q14.streamMin && q20.streamMax > q14.streamMax && qLow.ok && qHigh.ok && (qHigh.streamMax - 1) > (qLow.streamMax - 1) * 1.8,
    { q14: [q14.streamMin, q14.streamMax], q20: [q20.streamMin, q20.streamMax], low: [qLow.streamMin, qLow.streamMax], high: [qHigh.streamMin, qHigh.streamMax] });
}

/* 7) 2025 D2C 新规 / 平台检测规则（报价风险随年代与强度递增） */
{
  const mk = (year: number, seed = 8614) => {
    const d = setup(year, seed); const a = addArtist(d, { id: 'a_risk', diehardFans: 800_000, fandomRep: 70 }); const r = addRelease(d, a, { id: 'r_risk' });
    withOrg(d, a, { orgLevel: 70, fatigue: 10, watch: 10, strikes: 0 });
    return { d, a, r };
  };
  const y24 = mk(2024), y25 = mk(2025), y15 = mk(2015);
  const v24 = fanOpsQuote(y24.d, y24.a, 'variants', 'aggressive', y24.r.id);
  const v25 = fanOpsQuote(y25.d, y25.a, 'variants', 'aggressive', y25.r.id);
  const bot24 = fanOpsQuote(y24.d, y24.a, 'stream_party', 'bot', y24.r.id);
  const bot25 = fanOpsQuote(y25.d, y25.a, 'stream_party', 'bot', y25.r.id);
  const safe25 = fanOpsQuote(y25.d, y25.a, 'variants', 'safe', y25.r.id);
  const bot15 = fanOpsQuote(y15.d, y15.a, 'stream_party', 'bot', y15.r.id);
  check('平台规则风险：同条件 2025 年多版本激进风险高于 2024（2025 D2C 4 版新规 +4pp 与检测加严）；2025 机器刷流风险高于 2024；2025 合规多版本风险最低；2015 机器刷流风险低于 2025',
    v25.ok && v24.ok && v25.riskPerWeek > v24.riskPerWeek && bot25.riskPerWeek > bot24.riskPerWeek && safe25.ok && safe25.riskPerWeek < v25.riskPerWeek && bot15.ok && bot15.riskPerWeek < bot25.riskPerWeek,
    { v24: v24.riskPerWeek, v25: v25.riskPerWeek, bot24: bot24.riskPerWeek, bot25: bot25.riskPerWeek, safe25: safe25.riskPerWeek, bot15: bot15.riskPerWeek });
  const chk = (org: any, t: any, i: any) => fanOpsDetectChance(y25.d, org, t, i);
  const baseOrg = { orgLevel: 60, fatigue: 10, watch: 10, strikes: 0 };
  check('检测概率因子：监控热度 / 疲劳 / 前科都会提高被抓概率，组织度提高会降低被抓概率，且始终 clamp 在 1%–90%',
    chk({ ...baseOrg, watch: 60 }, 'stream_party', 'safe') > chk(baseOrg, 'stream_party', 'safe')
    && chk({ ...baseOrg, fatigue: 60 }, 'stream_party', 'safe') > chk(baseOrg, 'stream_party', 'safe')
    && chk({ ...baseOrg, strikes: 3 }, 'stream_party', 'safe') > chk(baseOrg, 'stream_party', 'safe')
    && chk({ ...baseOrg, orgLevel: 90 }, 'stream_party', 'safe') < chk({ ...baseOrg, orgLevel: 20 }, 'stream_party', 'safe')
    && chk({ orgLevel: 0, fatigue: 100, watch: 100, strikes: 20 }, 'variants', 'bot') <= 0.9
    && chk({ orgLevel: 100, fatigue: 0, watch: 0, strikes: 0 }, 'stream_party', 'safe') >= 0.01);
}

/* 8) 被抓清算：平台罚款 / 编辑歌单封禁 / 加成清除 / 口碑与历史（2025 多版本新规 + 没被平台罚的论坛控评） */
{
  let caughtCase: any = null;
  for (let seed = 8670; seed < 8700 && !caughtCase; seed++) {
    const d = setup(2025, seed);
    const a = addArtist(d, { id: 'a_caught', diehardFans: 1_200_000, fandomRep: 72, publicRep: 60, buzz: 40 });
    const rel = addRelease(d, a, { id: 'rel_caught', releaseAbsWeek: d.date.absWeek, heat: 60 });
    withOrg(d, a, { orgLevel: 80, fatigue: 79, watch: 80, strikes: 8 });
    const q = fanOpsQuote(d, a, 'variants', 'bot', rel.id);
    if (!q.ok) continue;
    launchFanOp(d, a.id, 'variants', 'bot', rel.id);
    const camp = d.fanOps!.campaigns[0];
    rel.viralBoost = { weeksLeft: 1, streamMult: 1.2, heatBoost: 1, label: '粉圈:多版本矩阵' };
    rel.salesBoost = { weeksLeft: 1, mult: 1.2, label: '粉圈:多版本矩阵' };
    const rep = mkReport(d);
    const before = { pub: a.publicRep, fan: a.fandomRep, buzz: a.buzz, heat: rel.heat, org: { ...fanOpsOrgFor(d, a) } };
    processFanOps(d, rep);
    const hist = d.fanOps!.history[0];
    if (d.fanOps!.campaigns.length === 0 && hist?.result === 'caught') {
      caughtCase = {
        seed, fee: rep.otherCosts, repCostTotal: rep.costTotal, corpCosts: rep.divisions.corporate.costs, hist,
        pubDrop: before.pub - a.publicRep, fanDrop: before.fan - a.fandomRep, heatDrop: before.heat - rel.heat, buzzGain: a.buzz - before.buzz,
        orgAfter: { ...fanOpsOrgFor(d, a) }, orgBefore: before.org, viralGone: !rel.viralBoost, salesGone: !rel.salesBoost,
        banUntil: rel.discovery?.editorialBanUntilAbsWeek ?? 0, fraudStrikes: rel.discovery?.fraudStrikes ?? 0, abs: d.date.absWeek,
        newsOk: d.news.some((n) => n.title.includes('翻车') || n.title.includes('清算')),
      };
    }
  }
  check('机器刷量 / 超限多版本被抓（2025）：战役终止并记入历史 caught；清除粉圈流媒体 / 销量加成；公众与粉圈口碑、热度下跌；监控 / 疲劳 / 前科上升；平台按 2024-04 新规罚款并封禁编辑歌单 26 周；新闻曝光',
    !!caughtCase && caughtCase.fee > 0 && caughtCase.repCostTotal === caughtCase.fee && caughtCase.corpCosts === caughtCase.fee && caughtCase.pubDrop > 0 && caughtCase.fanDrop > 0 && caughtCase.heatDrop > 0
    && caughtCase.viralGone && caughtCase.salesGone && caughtCase.orgAfter.strikes === 9 && caughtCase.orgAfter.watch > caughtCase.orgBefore.watch && caughtCase.orgAfter.fatigue >= caughtCase.orgBefore.fatigue
    && caughtCase.banUntil >= caughtCase.abs + 26 && caughtCase.fraudStrikes === 1 && caughtCase.hist.penalty === caughtCase.fee && caughtCase.newsOk && (caughtCase.hist.summary ?? '').includes('D2C'),
    caughtCase && { fee: caughtCase.fee, hist: caughtCase.hist.result, pubDrop: caughtCase.pubDrop, fanDrop: caughtCase.fanDrop, heatDrop: caughtCase.heatDrop, ban: caughtCase.banUntil, orgAfter: caughtCase.orgAfter.strikes });

  let opCaught: any = null;
  for (let seed = 8710; seed < 8740 && !opCaught; seed++) {
    const d = setup(2020, seed);
    const a = addArtist(d, { id: 'a_op', diehardFans: 1_000_000, fandomRep: 65, publicRep: 60, buzz: 30 });
    withOrg(d, a, { orgLevel: 80, fatigue: 79, watch: 100, strikes: 8 });
    const q = fanOpsQuote(d, a, 'opinion_ops', 'bot');
    if (!q.ok) continue;
    launchFanOp(d, a.id, 'opinion_ops', 'bot');
    const rep = mkReport(d);
    processFanOps(d, rep);
    const hist = d.fanOps!.history[0];
    if (d.fanOps!.campaigns.length === 0 && hist?.result === 'caught') {
      opCaught = { seed, hist, pub: a.publicRep, fan: a.fandomRep, buzz: a.buzz, fine: rep.otherCosts, newsOk: d.news.some((n) => n.title.includes('水军') || n.title.includes('控评')) };
    }
  }
  check('论坛控评水军被扒：记入历史 caught、公众口碑 -4.5 / 粉圈口碑 -3.2 / 话题度 +12，不触发平台罚款，新闻点名水军控评',
    !!opCaught && opCaught.pub < 56 && opCaught.fan < 62 && opCaught.buzz > 34 && opCaught.fine === 0 && opCaught.newsOk && (opCaught.hist.summary ?? '').includes('话术'),
    opCaught && { pub: opCaught.pub, fan: opCaught.fan, buzz: opCaught.buzz, fine: opCaught.fine });
}

/* 9) 2015 机器刷流被抓不罚款 / 不封禁（2024-04 前无按曲固定罚金规则） */
{
  let oldCaught: any = null;
  for (let seed = 8750; seed < 8780 && !oldCaught; seed++) {
    const d = setup(2015, seed);
    const a = addArtist(d, { id: 'a_old', diehardFans: 800_000, fandomRep: 65 });
    const rel = addRelease(d, a, { releaseAbsWeek: d.date.absWeek });
    withOrg(d, a, { orgLevel: 80, fatigue: 79, watch: 100, strikes: 8 });
    launchFanOp(d, a.id, 'stream_party', 'bot', rel.id);
    const rep = mkReport(d);
    processFanOps(d, rep);
    if (d.fanOps!.campaigns.length === 0 && d.fanOps!.history[0]?.result === 'caught') oldCaught = { fee: rep.otherCosts, ban: rel.discovery?.editorialBanUntilAbsWeek ?? 0, strikes: rel.discovery?.fraudStrikes ?? 0 };
  }
  check('年代规则差异：2015 年机器刷流被抓只清除加成并掉口碑，不产生 2024+ 的按曲罚款、编辑歌单封禁或欺诈前科', !!oldCaught && oldCaught.fee === 0 && oldCaught.ban === 0 && oldCaught.strikes === 0, oldCaught);
}

/* 10) 论坛控评正常完成 + 提前叫停 + 离队 / 曲库出售终止 + advanceWeek 集成 */
{
  let opDone: any = null;
  for (let seed = 8790; seed < 8820 && !opDone; seed++) {
    const d = setup(2020, seed);
    const a = addArtist(d, { id: 'a_opok', diehardFans: 800_000, fandomRep: 64, publicRep: 58, buzz: 35 });
    withOrg(d, a, { orgLevel: 80, fatigue: 0, watch: 0, strikes: 0 });
    launchFanOp(d, a.id, 'opinion_ops', 'safe');
    const pub0 = a.publicRep, fan0 = a.fandomRep, org0 = fanOpsOrgFor(d, a).orgLevel;
    for (let w = 0; w < 2; w++) processFanOps(d, mkReport(d));
    const h = d.fanOps!.history[0];
    if (d.fanOps!.campaigns.length === 0 && h?.result === 'completed') opDone = { pubGain: a.publicRep - pub0, fanGain: a.fandomRep - fan0, orgGain: fanOpsOrgFor(d, a).orgLevel - org0, h };
  }
  check('论坛控评（合规）正常完成：2 周后公众口碑 / 粉圈口碑 / 组织度均上升并归档 completed（无需作品）', !!opDone && opDone.pubGain > 0 && opDone.fanGain > 0 && opDone.orgGain > 0 && opDone.h.result === 'completed' && opDone.h.releaseId === undefined, opDone && { pubGain: opDone.pubGain, fanGain: opDone.fanGain, orgGain: opDone.orgGain });

  const d = setup(2020, 8615);
  const a = addArtist(d, { id: 'a_stop', diehardFans: 800_000, fandomRep: 70 });
  const rel = addRelease(d, a, { id: 'rel_stop', releaseAbsWeek: d.date.absWeek });
  withOrg(d, a, { orgLevel: 70 });
  launchFanOp(d, a.id, 'stream_party', 'safe', rel.id);
  const stop = stopFanOp(d, d.fanOps!.campaigns[0].id);
  const rep = mkReport(d);
  processFanOps(d, rep);
  check('主动叫停战役：立即移入历史 stopped、粉圈疲劳上升（+2，随后每周自然回落）、无退款；之后周结算不再施加加成', stop.ok && d.fanOps!.campaigns.length === 0 && d.fanOps!.history[0].result === 'stopped' && fanOpsOrgFor(d, a).fatigue >= 1.5 && !rel.viralBoost, { hist: d.fanOps!.history[0].result, fatigue: fanOpsOrgFor(d, a).fatigue });

  // 离队 + 曲库出售
  const d2 = setup(2020, 8616);
  const a2 = addArtist(d2, { id: 'a_leave', diehardFans: 800_000, fandomRep: 70 });
  const rel2 = addRelease(d2, a2, { id: 'rel_leave', releaseAbsWeek: d2.date.absWeek });
  withOrg(d2, a2, { orgLevel: 70 });
  launchFanOp(d2, a2.id, 'stream_party', 'safe', rel2.id);
  d2.artists = d2.artists.filter((x) => x.id !== a2.id); d2.alumni.push(a2);
  const rep2 = mkReport(d2);
  processFanOps(d2, rep2);
  const hLeave = d2.fanOps!.history[0];
  const d3 = setup(2020, 8617);
  const a3 = addArtist(d3, { id: 'a_sold', diehardFans: 800_000, fandomRep: 70 });
  const rel3 = addRelease(d3, a3, { id: 'rel_soldr', releaseAbsWeek: d3.date.absWeek });
  withOrg(d3, a3, { orgLevel: 70 });
  launchFanOp(d3, a3.id, 'short_video', 'safe', rel3.id);
  rel3.soldCatalog = true;
  const rep3 = mkReport(d3);
  processFanOps(d3, rep3);
  const hSold = d3.fanOps!.history[0];
  check('艺人离队 / 曲库出售：进行中的粉圈战役自动中止并归档 cancelled，不再生效、不罚金', d2.fanOps!.campaigns.length === 0 && hLeave?.result === 'cancelled' && !rel2.viralBoost && d3.fanOps!.campaigns.length === 0 && hSold?.result === 'cancelled' && !rel3.viralBoost, { hLeave: hLeave?.result, hSold: hSold?.result });

  // advanceWeek 集成旧存档
  const d4 = setup(2020, 8618);
  addArtist(d4, { id: 'a_adv', diehardFans: 300_000, fandomRep: 60 });
  delete d4.fanOps;
  advanceWeek(d4);
  check('advanceWeek 集成旧存档：无 fanOps 字段自动初始化并为现役艺人建立组织度，周报无 NaN，不改变其他系统', !!d4.fanOps && !!d4.fanOps.orgs['a_adv'] && fanOpsReadyArtistCount(d4) >= 1 && fanOpsTotalStrikes(d4) === 0 && !/NaN/.test(JSON.stringify({ week: d4.finance.lastWeek?.revenueTotal, fanOps: d4.fanOps.totalSpent })) && fanOpsOrgFor(d4, d4.artists.find((x) => x.id === 'a_adv')!).orgLevel >= 5,
    { org: d4.fanOps?.orgs?.['a_adv']?.orgLevel, campaigns: d4.fanOps?.campaigns?.length });
}

console.log(`\n==== r86 结果：${oks} PASS / ${fails} FAIL ====`);
if (fails > 0) process.exit(1);
