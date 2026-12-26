/* r72 回归：直接买电台（现金买播 / Payola）——花费巨大、丑闻风险高、容易坏口碑
 * 1) 报价与风险：4 周 Power、台档基础价×听众×CPI、三档打包成本/风险递增、年代风险、弱歌/重复/不对口加风险、拦截条件。
 * 2) 核心购买：未曝光 → 扣巨款、强制 Power 4 周、热度累积、仍小幅坏口碑；曝光 → 追加 60% 罚款、重创三口碑、封杀、全部撤播；单台报价。
 * 3) 每周结算：买播台强制 Power（即使口味不对口）且不参与降温/Recurrent；到期自动清除并退回普通在播；调查热度每周泄露判定 → 曝光丑闻与封杀；无 NaN。
 * 4) 旧存档兼容 / 动作包装基础校验。 */
import { newGame, advanceWeek } from '../src/game/sim';
import { makeRng } from '../src/game/rng';
import { demandForType } from '../src/game/artists';
import {
  signArtistAction, createProjectAction, releaseSingleAction, resolveEventChoiceAction, buyRadioStationsAction, setRadioFermentPlanAction,
} from '../src/game/actions';
import {
  RADIO_BUY_PACKAGES, RADIO_BUY_PACKAGE_MAP, RADIO_BUY_WEEKS, RADIO_BUY_FINE_RATE, RADIO_BUY_LEAK_FINE_RATE,
  RADIO_BUY_TIER_BASE, RADIO_BUY_TIER_WEIGHT, radioBuyEraRisk, radioBuyStationCost, radioBuyQuote, radioBuyStationQuote,
  buyRadioStations, buyRadioPackage, usRadioStationUniverse, stationPerfOf,
} from '../src/game/radiopromo';
import { radioRepOf, bumpRadioRep } from '../src/game/artists';
import { stationFit } from '../src/game/radiopromo';
import type { Artist, GameState, Project, Release } from '../src/game/types';

let fails = 0; let oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => {
  if (cond) oks++; else fails++;
  console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`);
};
const near = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) <= eps;
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

function baseState(seed = 7201) {
  const d = newGame({ companyName: 'r72', color: '#333333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed });
  d.label.cash = 50_000_000;
  return d;
}
function addArtist(d: GameState, patch: Partial<Artist> = {}): Artist {
  const a = clone(d.scoutPool[0].artist);
  a.id = 'a_r72'; a.name = '买播测试歌手'; a.kind = 'solo'; a.traits = []; a.conditions = []; a.energy = 92; a.stress = 8; a.happiness = 65; a.fatigue = 0;
  a.fame = 65; a.fans = 2_000_000; a.diehardFans = 400_000; a.publicRep = 60; a.fandomRep = 60; a.buzz = 35; a.radioRep = 55;
  a.policy = 'manual'; a.assignment = 'rest'; a.agentId = null; a.autoProduce = false; a.tourId = null; a.booking = null; a.promoCycle = null;
  a.training = null; a.rehab = null; a.reinvention = null; a.mediaPenaltyWeeks = 0; a.radioBanWeeks = 0; a.radioBanReason = undefined; a.cooldowns = {};
  a.peakTier = 2; a.statusId = 'breakout'; a.genre = 'pop';
  a.stats = { ...a.stats, writing: 76, vocal: 78, charm: 76, stage: 72 };
  Object.assign(a, patch);
  d.artists.push(a);
  return d.artists[d.artists.length - 1];
}
function addProject(d: GameState, artistId: string, quality = 78, hook = 80): Project {
  const p = {
    id: 'p_r72', artistId, title: '买播测试企划', type: 'single', genre: 'pop', theme: '爱情', status: 'finished', collection: false,
    tracks: [{ id: 'tk_r72_1', title: '买播测试曲', trackNo: 1, quality, hook, durationSec: 210, genre: 'pop' }],
    trackCount: 1, cohesion: 80, weeklyCost: 0, totalCost: 50000, mastered: true, producerId: d.producers[0]?.id ?? 'pr0', studioTier: 1,
    ghostWriter: false, approach: 'standard', explicitPlan: 'clean', funnel: 0, preHype: 0, preSinglesReleased: 0, notes: [], createdAbsWeek: d.date.absWeek, createdYear: d.date.year,
    cover: { palette: 1, pattern: 1, font: 0, shape: 0 },
  } as unknown as Project;
  d.projects.push(p);
  return d.projects[d.projects.length - 1];
}
function addFakeRelease(d: GameState, patch: Partial<Release> & Record<string, unknown> = {}): Release {
  const rel = {
    id: 'rel_r72', kind: 'single', artistId: 'a_r72', projectId: 'p_r72', title: '买播测试曲', genre: 'pop', releaseAbsWeek: d.date.absWeek,
    releaseYear: d.date.year, launched: true, scheduledLaunchAbsWeek: d.date.absWeek, streaming: true, trackIds: ['tk_r72_1'], heat: 25, radioMomentum: 0.3,
    totalStreams: 0, totalRevenue: 0, totalCost: 0, totalRoyalties: 0, totalUnits: 0, metrics: { streamsTotal: 0, revenue: 0 },
    campaign: { auto: false, levels: {} }, soldCatalog: false, ...patch,
  } as unknown as Release;
  d.releases.push(rel);
  return d.releases[d.releases.length - 1];
}
function setupFake(seed = 7201) {
  const d = baseState(seed); const a = addArtist(d); addProject(d, a.id); const rel = addFakeRelease(d);
  return { d, a, rel };
}

/* ============================== 1) 报价 / 成本 / 风险 ============================== */
{
  const { d, a, rel } = setupFake();
  const uni = usRadioStationUniverse(d);
  const stFlag = uni.find((s) => s.tier === 'flagship')!;
  const stMajor = uni.find((s) => s.tier === 'major')!;
  const stReg = uni.find((s) => s.tier === 'regional')!;
  const stCol = uni.find((s) => s.tier === 'college')!;
  check('买播套餐定义：3 档（区域 6 台 / 重点 8 台 / 全国 14 台），全部 4 周 Power；单台基础价旗舰 $85K > 大台 $52K > 区域 $26K > 校园 $12K',
    RADIO_BUY_PACKAGES.length === 3 && RADIO_BUY_PACKAGE_MAP.regional.count === 6 && RADIO_BUY_PACKAGE_MAP.major.count === 8 && RADIO_BUY_PACKAGE_MAP.national.count === 14
    && RADIO_BUY_WEEKS === 4 && RADIO_BUY_TIER_BASE.flagship === 85000 && RADIO_BUY_TIER_BASE.major === 52000 && RADIO_BUY_TIER_BASE.regional === 26000
    && RADIO_BUY_TIER_BASE.college === 12000 && RADIO_BUY_TIER_WEIGHT.flagship > RADIO_BUY_TIER_WEIGHT.major && RADIO_BUY_TIER_WEIGHT.major > RADIO_BUY_TIER_WEIGHT.regional,
    { pkgs: RADIO_BUY_PACKAGES.map((p) => `${p.id}:${p.count}`) });
  const cf = radioBuyStationCost(d, stFlag), cm = radioBuyStationCost(d, stMajor), cr = radioBuyStationCost(d, stReg), cc = radioBuyStationCost(d, stCol);
  const cf1995 = radioBuyStationCost({ date: { year: 1995 } } as never, stFlag);
  check('单台买播价按台档 × 听众 × CPI：旗舰约 $9–12 万、大台约 $4–7 万、区域 $2–3 万、校园 $1–2 万；1995 年同台名义价约 59%（CPI 折算）',
    cf >= 90000 && cf <= 125000 && cm >= 40000 && cm <= 80000 && cr >= 18000 && cr <= 32000 && cc >= 8000 && cc <= 18000
    && cf > cm && cm > cr && cr > cc && cf1995 < cf * 0.7 && cf1995 > cf * 0.5,
    { cf, cm, cr, cc, cf1995 });
  check('年代风险：1959 前 0.85 < 1960–2004 1.0 < 2005–2012 Spitzer 1.25；2013–2020 1.1、2021+ 1.15；NaN 安全为 1',
    radioBuyEraRisk(1955) === 0.85 && radioBuyEraRisk(1975) === 1.0 && radioBuyEraRisk(2007) === 1.25 && radioBuyEraRisk(2015) === 1.1 && radioBuyEraRisk(2024) === 1.15 && radioBuyEraRisk(NaN) === 1,
    [1955, 1975, 2007, 2015, 2024].map((y) => radioBuyEraRisk(y)));

  const qReg = radioBuyQuote(d, rel, 'regional'), qMajor = radioBuyQuote(d, rel, 'major'), qNat = radioBuyQuote(d, rel, 'national');
  check('打包报价（2020）：选台数 6 / 8 / 14（覆盖旗舰+主力），花费巨大且递增——区域 >$5 万、重点 >$25 万、全国 >$65 万，全国 > 区域 ×5',
    qReg.stationCount === 6 && qMajor.stationCount === 8 && qNat.stationCount === 14
    && qReg.cost > 50000 && qMajor.cost > 250000 && qNat.cost > 650000 && qNat.cost > qReg.cost * 5 && qMajor.cost > qReg.cost * 1.5
    && qReg.stations.every((st) => ['regional', 'college', 'niche'].includes(st.tier)) && qMajor.stations.every((st) => ['flagship', 'major'].includes(st.tier)),
    { qReg: qReg.cost, qMajor: qMajor.cost, qNat: qNat.cost, n: [qReg.stationCount, qMajor.stationCount, qNat.stationCount] });
  check('即时被查 & 每周泄露风险随规模上升：区域 < 重点 < 全国；全国即时被查 ≥55% 且 ≤92%；区域 ≤45%；每周泄露全国 > 区域',
    qReg.riskNow > 0.05 && qReg.riskNow < 0.45 && qMajor.riskNow > qReg.riskNow + 0.08 && qNat.riskNow > qMajor.riskNow + 0.15
    && qNat.riskNow >= 0.55 && qNat.riskNow <= 0.92 && qNat.leakPerWeek > qReg.leakPerWeek && qNat.heatAdd > qReg.heatAdd && qNat.repeatPenalty === 0,
    { risks: [qReg.riskNow, qMajor.riskNow, qNat.riskNow], leaks: [qReg.leakPerWeek, qMajor.leakPerWeek, qNat.leakPerWeek], heat: [qReg.heatAdd, qMajor.heatAdd, qNat.heatAdd] });
  const weak = clone(d); addArtist; weak.projects[0].tracks[0].quality = 48; weak.projects[0].tracks[0].hook = 46;
  const qWeak = radioBuyQuote(weak, weak.releases[0], 'major');
  const rep = clone(d); (rep.releases[0] as any).usRadio = { stations: {}, buyCount: 12, buyHeat: 40, buySpent: 300000 };
  const qRep = radioBuyQuote(rep, rep.releases[0], 'major');
  check('风险加成：低质歌（48/46）买播更易被听众/媒体质疑（风险更高）；此前已买过 12 台次（repeat +0.096、热度 40）再次买播风险与每周泄露更高',
    qWeak.riskNow > qMajor.riskNow + 0.03 && qRep.riskNow > qMajor.riskNow + 0.05 && qRep.leakPerWeek > qMajor.leakPerWeek && qRep.repeatPenalty > 0.08,
    { base: qMajor.riskNow, weak: qWeak.riskNow, repeat: qRep.riskNow, repLeak: qRep.leakPerWeek });
  const bAlbum = radioBuyQuote(d, { ...clone(rel), kind: 'album' } as Release, 'regional');
  const bUn = radioBuyQuote(d, { ...clone(rel), launched: false } as Release, 'regional');
  const bSold = radioBuyQuote(d, { ...clone(rel), soldCatalog: true } as Release, 'regional');
  const dBan = clone(d); dBan.artists[0].radioBanWeeks = 6;
  const bBan = radioBuyQuote(dBan, dBan.releases[0], 'regional');
  const dPoor = clone(d); dPoor.label.cash = 1000;
  const bPoor = radioBuyQuote(dPoor, dPoor.releases[0], 'major');
  check('买播拦截：专辑 / 未上线 / 曲库已售 / 电台封杀期 / 现金不足均有明确原因（不报价可执行）',
    (bAlbum.blocked ?? '').includes('仅美国单曲') && (bUn.blocked ?? '').includes('上线后') && (bSold.blocked ?? '').includes('曲库')
    && (bBan.blocked ?? '').includes('封杀') && (bPoor.blocked ?? '').includes('现金不足'),
    { album: bAlbum.blocked, un: bUn.blocked, sold: bSold.blocked, ban: bBan.blocked, poor: bPoor.blocked });
  const bq = radioBuyStationQuote(d, rel, stFlag.id);
  const bq2 = clone(d); (bq2.releases[0] as any).usRadio = { stations: { [stFlag.id]: { status: 3, boughtUntilAbs: d.date.absWeek + 2, boughtAtAbs: d.date.absWeek } } };
  const bqAct = radioBuyStationQuote(bq2, bq2.releases[0], stFlag.id);
  check('单台报价：价格 = radioBuyStationCost、风险低于打包；已在买播期的台被拦截；不存在电台也安全拦截',
    bq.stationCount === 1 && bq.cost === cf && bq.riskNow > 0 && bq.riskNow < qReg.riskNow && qReg.blocked === undefined
    && (bqAct.blocked ?? '').includes('买播期') && (radioBuyStationQuote(d, rel, 'nope_st').blocked ?? '').includes('找不到'),
    { bq: { cost: bq.cost, risk: bq.riskNow, blocked: bq.blocked }, bqAct: bqAct.blocked });
}

/* ============================== 2) 核心购买：未曝光 vs 曝光 ============================== */
{
  const base = setupFake(7202);
  const { d, rel } = base; const a = d.artists[0];
  const q = radioBuyQuote(d, rel, 'major');
  const ids = q.stations.map((s) => s.id);
  // 找到未曝光 / 曝光种子（核心第一次 RNG 调用即 chance(riskNow)）
  let safeSeed = 0, caughtSeed = 0;
  for (let seed = 1; seed <= 200 && (!safeSeed || !caughtSeed); seed++) {
    const t = clone(d); const res = buyRadioStations(t, makeRng(seed), 'rel_r72', ids);
    if (res.ok && res.caught && !caughtSeed) caughtSeed = seed;
    if (res.ok && !res.caught && !safeSeed) safeSeed = seed;
  }
  const cash0 = d.label.cash, tot0 = d.label.totalCosts, relCost0 = rel.totalCost;
  const pub0 = a.publicRep, fan0 = a.fandomRep, rep0 = radioRepOf(a), heat0 = rel.heat, mom0 = rel.radioMomentum, news0 = d.news.length;
  const rSafe = buyRadioStations(d, makeRng(safeSeed), 'rel_r72', ids);
  check('未曝光购买：扣款 = 报价（巨款）、计入公司与作品成本、8 家台强制 Power 4 周写入 boughtUntilAbs=本周+3、累计买通 8 台/花费入账',
    rSafe.ok && rSafe.caught === false && rSafe.cost === q.cost && near(d.label.cash, cash0 - q.cost, 1) && near(d.label.totalCosts, tot0 + q.cost, 1) && near(rel.totalCost, relCost0 + q.cost, 1)
    && rel.usRadio?.buyCount === 8 && rel.usRadio?.buySpent === q.cost && (rel.usRadio?.buyHeat ?? 0) > 0 && rel.usRadio?.buyHeat! <= 100
    && ids.every((id) => { const p = stationPerfOf(rel, id); return p.status === 3 && p.boughtUntilAbs === d.date.absWeek + 3 && p.boughtAtAbs === d.date.absWeek; }),
    { safeSeed, cost: rSafe.cost, buyCount: rel.usRadio?.buyCount, heat: rel.usRadio?.buyHeat, cash: Math.round(d.label.cash) });
  check('未曝光仍然坏口碑：公众/粉圈/电台口碑立即小幅下降、热度/电台 momentum 上升但有限；发「现金买通」新闻；无 NaN',
    a.publicRep < pub0 && pub0 - a.publicRep <= 1.5 && a.fandomRep < fan0 && fan0 - a.fandomRep <= 2.5 && radioRepOf(a) < rep0 && rep0 - radioRepOf(a) <= 5
    && rel.heat > heat0 && rel.radioMomentum > mom0 && d.news.length === news0 + 1 && d.news[0].title.includes('现金买通') && d.news[0].tone === 'info'
    && Number.isFinite(d.label.cash) && Number.isFinite(rel.totalCost),
    { pub: [pub0, a.publicRep], fan: [fan0, a.fandomRep], radio: [rep0, radioRepOf(a)], heat: [heat0, rel.heat], mom: [mom0, rel.radioMomentum], news: d.news[0]?.title });

  const dc = clone(base.d); const relc = dc.releases[0]; const ac = dc.artists[0];
  // 重置上一步？base.d 未改（clone 备份），但 base.d 的 rel 已被买过；重新用独立 setup 做曝光分支
  const b2 = setupFake(7203); const db = b2.d; const relb = db.releases[0]; const ab = db.artists[0];
  const qb = radioBuyQuote(db, relb, 'major'); const idsb = qb.stations.map((s) => s.id);
  let cSeed = 0;
  for (let seed = 1; seed <= 300 && !cSeed; seed++) {
    const t = clone(db); const res = buyRadioStations(t, makeRng(seed), 'rel_r72', idsb);
    if (res.ok && res.caught) cSeed = seed;
  }
  const c0 = db.label.cash, tc0 = db.label.totalCosts, rc0 = relb.totalCost;
  const p0 = ab.publicRep, f0 = ab.fandomRep, r0 = radioRepOf(ab), h0 = relb.heat, m0 = relb.radioMomentum, fameL0 = db.label.fame ?? 50;
  const rCatch = buyRadioStations(db, makeRng(cSeed), 'rel_r72', idsb);
  check('曝光购买（常见结局）：买播款照扣 + 追加 60% 罚款（约 $36 万级）、公众 -10 / 粉圈 -6 / 电台口碑 -15、封杀 12 周（买 5 台以上）、厂牌声望 -2',
    rCatch.ok && rCatch.caught === true && rCatch.cost === qb.cost && rCatch.fine === Math.round(qb.cost * RADIO_BUY_FINE_RATE)
    && near(db.label.cash, c0 - qb.cost - (rCatch.fine ?? 0), 1) && near(db.label.totalCosts, tc0 + qb.cost + (rCatch.fine ?? 0), 1) && near(relb.totalCost, rc0 + qb.cost + (rCatch.fine ?? 0), 1)
    && near(ab.publicRep, Math.max(0, p0 - 10), 0.01) && near(ab.fandomRep, Math.max(0, f0 - 6), 0.01) && near(radioRepOf(ab), Math.max(0, r0 - 15), 0.01)
    && ab.radioBanWeeks === 12 && (ab.radioBanReason ?? '').includes('买播') && near(db.label.fame ?? 50, Math.max(0, fameL0 - 2), 0.01) && RADIO_BUY_FINE_RATE === 0.6,
    { cSeed, cost: rCatch.cost, fine: rCatch.fine, cash: Math.round(db.label.cash), ban: ab.radioBanWeeks, reps: [ab.publicRep, ab.fandomRep, radioRepOf(ab)], fame: db.label.fame });
  check('曝光后果：无任何台被写入买播状态、已买播/在播台全部撤播、买播热度 +15 并记录曝光周、新闻为 bad「买播丑闻曝光」、热度与 momentum 下滑',
    idsb.every((id) => { const p = stationPerfOf(relb, id); return p.boughtUntilAbs == null && p.status === 0; })
    && (relb.usRadio?.buyHeat ?? 0) >= 15 && relb.usRadio?.buyScandalAbsWeek === db.date.absWeek && relb.usRadio?.buyCount === 8 && relb.usRadio?.buySpent === qb.cost
    && relb.radioMomentum < m0 && relb.heat < h0 && db.news[0]?.tone === 'bad' && db.news[0]?.title.includes('买播丑闻曝光'),
    { buyCount: relb.usRadio?.buyCount, heat: relb.usRadio?.buyHeat, scandal: relb.usRadio?.buyScandalAbsWeek, news: db.news[0]?.title });
  check('买播曝光封杀后：普通拍台预约与再买播均被拦截（无人敢收钱）',
    (buyRadioStations(db, makeRng(1), 'rel_r72', idsb).error ?? '').includes('封杀') && (radioBuyQuote(db, relb, 'regional').blocked ?? '').includes('封杀'),
    { action: buyRadioStations(db, makeRng(1), 'rel_r72', idsb), quote: radioBuyQuote(db, relb, 'regional').blocked });
  void dc; void relc; void ac;
  // 买播可复活已转 Recurrent 的旧台：清除 Recurrent 标记并拉回 Power
  {
    const br = setupFake(7205); const relr = br.rel; const uniR = usRadioStationUniverse(br.d);
    const sid = uniR.find((st) => stationFit(st, relr.genre) === 1)?.id ?? uniR[0].id;
    (relr as any).usRadio = { stations: { [sid]: { status: 2, spins: 10, spinsPrev: 12, audienceM: 0.5, audiencePrev: 0.6, addsWeek: false, weeksOn: 25, visits: 0, peakSpins: 45, downWeeks: 3, recurrent: true, recurrentAbsWeek: br.d.date.absWeek - 1, spinTier: 'recurrent' } }, plan: null, currentWeek: null, history: [], totalVisits: 0, totalAdds: 0 };
    let okSeed = 0;
    for (let seed = 1; seed <= 120 && !okSeed; seed++) {
      const t = clone(br.d); const r = buyRadioStations(t, makeRng(seed), 'rel_r72', [sid]);
      if (r.ok && !r.caught) okSeed = seed;
    }
    const rBuy = buyRadioStations(br.d, makeRng(okSeed), 'rel_r72', [sid]);
    const pr = stationPerfOf(relr, sid);
    check('买播可买通已转 Recurrent 的低频旧台：未曝光成功，Recurrent 标记清除、spinTier=power、status 3（重新强制 Power 4 周）',
      rBuy.ok && !rBuy.caught && pr.recurrent === false && pr.spinTier === 'power' && pr.status === 3 && pr.boughtUntilAbs === br.d.date.absWeek + 3,
      { okSeed, recurrent: pr.recurrent, tier: pr.spinTier, status: pr.status, until: pr.boughtUntilAbs });
  }
  // 动作包装基础校验
  const wrapEmpty = buyRadioStationsAction(setupFake(7204).d, 'rel_r72', {});
  check('动作包装：未选择目标时返回失败；对不存在作品返回失败', !wrapEmpty.ok && (wrapEmpty.error ?? '').includes('未选择'), wrapEmpty);
}

/* ============================== 3) 实战周结算：强制 Power / 到期 / 泄露丑闻 ============================== */
{
  const d = newGame({ companyName: 'r72实战', color: '#333333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 7210 });
  d.label.cash = 40_000_000;
  advanceWeek(d);
  const cand = d.scoutPool[0]; const terms = demandForType(cand, 'full360');
  const sr = signArtistAction(d, cand.id, { ...terms });
  const a = d.artists[0];
  a.fame = 66; a.fans = 2_000_000; a.diehardFans = 420_000; a.energy = 92; a.stress = 8; a.happiness = 65; a.genre = 'pop'; a.policy = 'manual'; a.autoProduce = false;
  a.stats = { ...a.stats, writing: 76, vocal: 78, charm: 76, stage: 72 };
  d.automation.masterAutopilot = true;
  const prod = d.producers.find((p) => p.genres.includes('pop')) ?? d.producers[0];
  const created = createProjectAction(d, { artistId: a.id, type: 'single', genre: 'pop', theme: '爱情', producerId: prod.id, studioTier: 1, ghostWriter: false, approach: 'standard', explicitPlan: 'clean', autoRelease: false } as never);
  const proj = d.projects.find((p) => p.id === created.projectId)!;
  let guard = 0; while (proj.status === 'recording' && guard++ < 20) advanceWeek(d);
  const relRes = releaseSingleAction(d, proj.id, proj.tracks[0].id, { salesPlan: 'wide', streaming: true, campaignAuto: true } as never);
  const rel = d.releases.find((r) => r.id === relRes.releaseId)!;
  for (let i = 0; i < 4 && !rel.launched; i++) advanceWeek(d);
  const resolveAll = () => { for (const e of [...d.pendingEvents]) { const ch = e.choices.find((c: any) => c.recommended) ?? e.choices[0]; resolveEventChoiceAction(d, e.id, (ch as any).id); } };
  resolveAll();
  check('实战准备：2020 单曲上线且已生成 usRadio（至少 1 台在播）', rel.launched && !!rel.usRadio && Object.keys(rel.usRadio.stations ?? {}).length > 0, { launched: rel.launched });
  const uni = usRadioStationUniverse(d);
  // 故意买一家“排斥 pop”的台，验证买播强制 Power 无视口味
  const stBad = uni.find((s) => stationFit(s, rel.genre) === -1) ?? uni[0];
  const qs = radioBuyStationQuote(d, rel, stBad.id);
  let safeSeed = 0;
  for (let seed = 1; seed <= 80 && !safeSeed; seed++) {
    const t = clone(d); const r = buyRadioStations(t, makeRng(seed), rel.id, [stBad.id]);
    if (r.ok && !r.caught) safeSeed = seed;
  }
  const cashP = d.label.cash;
  const buyRes = buyRadioStations(d, makeRng(safeSeed), rel.id, [stBad.id]);
  check('实战单台买播：未曝光成功，扣款 = 单台价（约 $5–12 万），该不对口台立即写入 Power 买播状态（boughtUntilAbs=本周+3）、买播热度增加',
    buyRes.ok && !buyRes.caught && near(d.label.cash, cashP - qs.cost, 1) && stationPerfOf(rel, stBad.id).status === 3
    && stationPerfOf(rel, stBad.id).boughtUntilAbs === d.date.absWeek + 3 && (rel.usRadio?.buyHeat ?? 0) > 0 && stBad.id === qs.stations[0].id && stationFit(stBad, rel.genre) === -1,
    { safeSeed, station: `${stBad.brand}/${stBad.format}`, fit: stationFit(stBad, rel.genre), cost: qs.cost, risk: qs.riskNow, buy: buyRes.message });
  const boughtAbs = d.date.absWeek, untilAbs = stationPerfOf(rel, stBad.id).boughtUntilAbs!;
  const spinsBefore = stationPerfOf(rel, stBad.id).spins;
  advanceWeek(d); resolveAll();
  const p1 = stationPerfOf(rel, stBad.id);
  check('第 1 周结算：不对口台仍被强制 Power（status 3），本週有真实播放与听众（spins>0 / audienceM>0，spins ≤ 该台档位上限），买播标记保留、热度缓慢衰减，无 NaN',
    p1.status === 3 && p1.spins > 0 && p1.audienceM > 0 && p1.spins <= Math.max(90, stationPerfOf(rel, stBad.id).peakSpins) && p1.boughtUntilAbs === untilAbs
    && (rel.usRadio?.buyHeat ?? 0) > 0 && Number.isFinite(rel.metrics.revenue) && Number.isFinite(rel.metrics.airplay) && p1.spins > 0 && p1.peakSpins >= p1.spins,
    { status: p1.status, spins: p1.spins, prev: spinsBefore, aud: p1.audienceM, heat: rel.usRadio?.buyHeat, until: p1.boughtUntilAbs });
  // 再推进 4 周（本周起连续 4 周买播计数，碰到下一新周结算时自动清除）
  for (let i = 0; i < 4; i++) { advanceWeek(d); resolveAll(); }
  const pExp = stationPerfOf(rel, stBad.id);
  check('买播 4 周到期自动清除：第 5 周结算时 boughtUntilAbs / boughtAtAbs 清空、Power（status 3）退回普通在播 / 已降温，不再强制；购买热度仍在（等待衰减或泄露）',
    d.date.absWeek >= untilAbs + 2 && pExp.boughtUntilAbs == null && pExp.boughtAtAbs == null && pExp.status !== 3 && (rel.usRadio?.buyHeat ?? 0) >= 0,
    { abs: d.date.absWeek, until: untilAbs, status: pExp.status, bought: pExp.boughtUntilAbs, heat: rel.usRadio?.buyHeat });
  // 强制调查热度 100 → 每周按概率泄露，最多 24 周必被曝光（清空待决事件与前面购播阶段可能已产生的旧曝光状态，确保验证的是本次清零后新触发的曝光）
  d.pendingEvents = [];
  rel.usRadio!.buyScandalAbsWeek = undefined;
  rel.usRadio!.buyHeat = 0;
  a.radioBanWeeks = 0; a.radioBanReason = undefined;
  rel.usRadio!.buyHeat = 100;
  let caughtWeek = 0;
  let snapBeforeCatch = { pub: a.publicRep, fan: a.fandomRep, radio: radioRepOf(a), heat: rel.heat, mom: rel.radioMomentum };
  for (let w = 1; w <= 60; w++) {
    // r100.2：数值轮次会改变周 RNG 序列；原版依赖随机序列在 24 周内必然命中（实际每周热度按 ×0.8 衰减，数学上并非必中）。
    // 此处在每周结算前保持调查热度 100（验证「热度 100 时每周 22% 泄露、迟早曝光」的机制），并放宽窗口至 60 周（未命中概率 < 1e-6）。
    rel.usRadio!.buyHeat = 100;
    snapBeforeCatch = { pub: a.publicRep, fan: a.fandomRep, radio: radioRepOf(a), heat: rel.heat, mom: rel.radioMomentum };
    advanceWeek(d);
    if (rel.usRadio?.buyScandalAbsWeek != null) { caughtWeek = w; break; }
  }
  const pubDrop = snapBeforeCatch.pub - a.publicRep, fanDrop = snapBeforeCatch.fan - a.fandomRep, radioDrop = snapBeforeCatch.radio - radioRepOf(a);
  check('调查热度 100 持续泄露判定：数周内必被曝光——记录 buyScandalAbsWeek、buyHeat 清零、公众 −8 / 粉圈 −5 / 电台口碑 −10（容差含周常通告/漂移）、封杀 8 周、热度与 momentum 下滑、发黑幕新闻、无 NaN',
    caughtWeek > 0 && rel.usRadio?.buyScandalAbsWeek != null && (rel.usRadio?.buyHeat ?? 0) === 0
    && pubDrop >= 6 && pubDrop <= 9.5 && fanDrop >= 3.5 && fanDrop <= 6.5 && radioDrop >= 8 && radioDrop <= 11.5
    && (a.radioBanWeeks ?? 0) >= 8 && (a.radioBanReason ?? '').includes('买播') && rel.radioMomentum <= snapBeforeCatch.mom + 0.02 && rel.heat < snapBeforeCatch.heat
    && d.news.some((n) => n.title.includes('买播黑幕')) && Number.isFinite(d.label.cash) && !/NaN/.test(JSON.stringify(rel.metrics)),
    { caughtWeek, scandal: rel.usRadio?.buyScandalAbsWeek, ban: a.radioBanWeeks, drops: { pubDrop, fanDrop, radioDrop }, reps: [a.publicRep, a.fandomRep, radioRepOf(a)], snap: snapBeforeCatch, news: d.news.find((n) => n.title.includes('买播'))?.title });

  // 旧存档兼容：缺 buy* 字段 / boughtUntilAbs 的旧 usRadio 安全
  const oldRel = rel; delete (oldRel.usRadio as any).buyCount; delete (oldRel.usRadio as any).buySpent; delete (oldRel.usRadio as any).buyHeat; delete (oldRel.usRadio as any).buyScandalAbsWeek;
  const qOld = radioBuyQuote(d, oldRel, 'regional');
  check('旧存档兼容：usRadio 缺少 buyCount/buySpent/buyHeat 等字段时报价与逻辑安全（按 0 处理、无 NaN），受封杀拦截正常',
    qOld.cost > 0 && Number.isFinite(qOld.riskNow) && (qOld.blocked ?? '').includes('封杀'),
    { blocked: qOld.blocked, risk: qOld.riskNow });
}

console.log(`\n==== r72 结果：${oks} PASS / ${fails} FAIL ====`);
if (fails > 0) process.exit(1);
