/* r100.5 对手单曲写实校准：把对手单曲的强度 / 销量 / 电台拉回与玩家同一把尺子
 *  1) 强度 ×RIVAL_SINGLE_STRENGTH_CAL（0.62）—— 1.0 = refPointScale = 典型冠军周；专辑不动
 *  2) 对手单曲电台听众软饱和封顶（≤ 参考电台 ×1.1，与对手专辑同口径）
 *  3) 旧存档一次性迁移（幂等）；紫微星 / 巨头狙击作 / 圣诞经典 不受影响
 *  4) 联动：大热判定线、重磅新单新闻线、对撞门槛、MV 周数、社区年度代表作评分 同口径还原
 * 运行：node scripts/quicktest-run.mjs r1005test */
import { newGame, advanceWeek } from '../src/game/sim';
import { makeRng } from '../src/game/rng';
import { refPointScale, refsFor } from '../src/game/eras';
import { metricsForRivalSingle } from '../src/game/charts';
import {
  ensureRivalsUpgraded, makeRivalRelease, RIVAL_SINGLE_STRENGTH_CAL, RIVAL_SINGLE_STRENGTH_MAX,
} from '../src/game/rivals';
import type { GameState, RivalRelease } from '../src/game/types';

let fails = 0, oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { if (cond) oks++; else fails++; console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`); };
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const near = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) <= eps;
const q = (arr: number[], p: number) => { const a = [...arr].sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.floor(a.length * p))]; };

function simGame(year: number, seed: number, weeks = 26): GameState {
  const s = newGame({ companyName: 'r1005', color: '#333333', logo: 0, startYear: year, difficulty: 'normal', seed });
  for (let i = 0; i < weeks; i++) advanceWeek(s);
  return s;
}

/* ============ 1) 常量口径 ============ */
{
  check('校准常量：RIVAL_SINGLE_STRENGTH_CAL = 0.62，单曲封顶 = 1.45（≈ 旧上限 2.30 × 0.62）',
    RIVAL_SINGLE_STRENGTH_CAL === 0.62 && RIVAL_SINGLE_STRENGTH_MAX === 1.45 && near(RIVAL_SINGLE_STRENGTH_MAX, 2.30 * RIVAL_SINGLE_STRENGTH_CAL, 0.03),
    { cal: RIVAL_SINGLE_STRENGTH_CAL, max: RIVAL_SINGLE_STRENGTH_MAX, oldMaxScaled: +(2.30 * RIVAL_SINGLE_STRENGTH_CAL).toFixed(3) });

  const s = newGame({ companyName: 'r1005a', color: '#333333', logo: 0, startYear: 2008, difficulty: 'normal', seed: 1005 });
  check('新档 initRivals 直接标记 singleCalV = 1（训练时已 ×0.62，读档迁移不会再打一次折）', s.rivals.singleCalV === 1, { singleCalV: s.rivals.singleCalV });
  const pool = s.rivals.activeSingles.filter((r) => !r.isHoliday && !r.phenom);
  check('新档初始铺池的对手单曲已按校准口径生成（强度 ≤ 1.45，中位 0.5–0.95）',
    pool.length > 10 && pool.every((r) => r.strength <= RIVAL_SINGLE_STRENGTH_MAX + 1e-9) && q(pool.map((r) => r.strength), 0.5) <= 0.95 && q(pool.map((r) => r.strength), 0.5) >= 0.45,
    { n: pool.length, p50: +q(pool.map((r) => r.strength), 0.5).toFixed(3), max: Math.max(...pool.map((r) => r.strength)).toFixed(3) });
}

/* ============ 2) 强度分布：#1 水平回到 1.0 = 典型冠军周 ============ */
const s2008 = simGame(2008, 777, 26);
{
  const ss = s2008.rivals.activeSingles.filter((r) => !r.isHoliday && !r.phenom && !r.counter).map((r) => r.strength);
  const p50 = q(ss, 0.5), p90 = q(ss, 0.9), mx = Math.max(...ss);
  check('校准后对手单曲强度分布：p50 0.5–0.8（旧 1.09）、p90 ≤ 1.15（旧 1.73）、max ≤ 1.5 —— 1.0 才是「#1 水平」',
    ss.length > 50 && p50 >= 0.5 && p50 <= 0.8 && p90 <= 1.15 && mx <= RIVAL_SINGLE_STRENGTH_MAX + 1e-9,
    { n: ss.length, p50: +p50.toFixed(3), p90: +p90.toFixed(3), max: +mx.toFixed(3) });
  // 旧口径还原：把 CAL 乘回去应当回到 r53 上调后的量级（中位 ~1.0–1.2）
  check('反推旧口径：strength / 0.62 中位落在 0.8–1.3（说明校准前确实是 r53 上调后的超冠军强度）',
    p50 / RIVAL_SINGLE_STRENGTH_CAL >= 0.8 && p50 / RIVAL_SINGLE_STRENGTH_CAL <= 1.3, { oldP50: +(p50 / RIVAL_SINGLE_STRENGTH_CAL).toFixed(3) });

  const albums = s2008.rivals.activeAlbums.filter((r) => !r.isHoliday).map((r) => r.strength);
  const ap50 = q(albums, 0.5);
  check('对手专辑强度不受本轮影响（专辑榜本来就对齐参考专辑量）：中位 0.55–1.05（含 r53 的专辑 ×0.70）',
    albums.length > 20 && ap50 >= 0.55 && ap50 <= 1.05, { n: albums.length, p50: +ap50.toFixed(3) });
}

/* ============ 3) 榜单头部：对手 #1 回到参考冠军（0.9–1.1×）而不是 1.6× ============ */
{
  const ratios: Record<string, unknown> = {};
  let topOk = true, salesOk = true;
  // r1020：r1005 的 30 周单样本断言改为「3 种子中位」——单样本随机流一旦平移就会出现 0.70 这类越界噪声，
  // 系统校准是否正常看中位数（probe1020 多种子中位 0.92–0.94；r1020 加入员工自动运营后随机流发生平移）。
  const SEEDS = [777, 1019, 2020];
  for (const y of [1995, 2008, 2012, 2020]) {
    const refs = refsFor(y);
    const prs: number[] = [], srs: number[] = [];
    for (const seed of SEEDS) {
      const g = simGame(y, seed, 30);
      const top = g.charts.lastSingles[0];
      prs.push(top.points / refPointScale(y));
      srs.push((top.metrics?.units ?? 0) / refs.sales);
    }
    const prMed = [...prs].sort((a, b) => a - b)[1];
    const srMed = [...srs].sort((a, b) => a - b)[1];
    ratios[String(y)] = { ptsRatioMed: +prMed.toFixed(2), ptsRatioSeeds: prs.map((v) => +v.toFixed(2)), unitsRatioMed: +srMed.toFixed(2) };
    if (prMed < 0.75 || prMed > 1.3) topOk = false;
    if (srMed > 1.4) salesOk = false;
  }
  check('对手 Hot 100 #1 点数中位 = 参考冠军的 0.75–1.3×（3 种子中位；旧：1.55–1.70×）', topOk, ratios);
  check('对手 Hot 100 #1 纯销量中位 ≤ 参考销量 1.4×（2008 约 68 万而不是 110 万）', salesOk, ratios);
}

/* ============ 4) 电台：软饱和封顶 ≤ 参考电台 ×1.1（不再出现 2 亿听众，也不会几十首歌卡在同一个数） ============ */
{
  const refs = refsFor(2008);
  const cap = refs.airplay * 1.1;
  const base = s2008.rivals.activeSingles.find((r) => !r.isHoliday && r.points > 0) ?? s2008.rivals.activeSingles[0];
  if (!base) { check('电台封顶：找不到可用对手单曲样本', false); }
  else {
    const mk = (points: number, airSkew: number): RivalRelease => ({
      ...clone(base), id: 'r1005_air', points, isHoliday: false,
      skew: { ...base.skew, airplay: airSkew },
    });
    const hi = metricsForRivalSingle(mk(refPointScale(2008) * 1.6, 1.5), 2008).airplay;
    const ref1 = metricsForRivalSingle(mk(refPointScale(2008), 1.0), 2008).airplay;
    const lo = metricsForRivalSingle(mk(refPointScale(2008) * 0.2, 1.0), 2008).airplay;
    check('对手单曲电台软饱和：超高点数+高电台 skew（原本 ~2 亿 + 听众）被压到 ≤ 参考电台 ×1.1，且仍高于普通单曲',
      hi <= cap + 1e-6 && hi >= refs.airplay * 0.85 && hi > ref1 && ref1 > lo,
      { hi: +(hi / refs.airplay).toFixed(2) + '×ref', ref1: +(ref1 / refs.airplay).toFixed(2) + '×ref', lo: +(lo / refs.airplay).toFixed(2) + '×ref' });
    const again = metricsForRivalSingle(mk(refPointScale(2008) * 1.6, 1.5), 2008).airplay;
    check('软饱和不会把大量歌曲压成同一个数（两次不同点数的封顶结果仍不同）',
      Math.abs(hi - metricsForRivalSingle(mk(refPointScale(2008) * 2.4, 1.5), 2008).airplay) > 1e-4 && near(again, hi),
      { hi: +hi.toFixed(3), higher: +metricsForRivalSingle(mk(refPointScale(2008) * 2.4, 1.5), 2008).airplay.toFixed(3) });
    // 整周榜单：前 100 全部 ≤ 上限
    const rows = s2008.charts.lastSingles.slice(0, 100);
    const worst = Math.max(...rows.map((r) => r.metrics?.airplay ?? 0));
    check('2008 周榜前 100 电台听众全部 ≤ 参考电台 ×1.1（104.5M）', rows.length === 100 && worst <= cap + 1e-6, { worst: +worst.toFixed(1), cap: +cap.toFixed(1) });
  }
}

/* ============ 5) 旧存档迁移：在榜旧口径单曲 ×0.62 并封顶 1.45，一次性幂等，特殊通道跳过 ============ */
{
  const s = newGame({ companyName: 'r1005m', color: '#333333', logo: 0, startYear: 2008, difficulty: 'normal', seed: 4242 });
  const tpl = s.rivals.activeSingles[0] ?? s.rivals.activeAlbums[0];
  const mk = (id: string, strength: number, extra: Partial<RivalRelease> = {}): RivalRelease => ({
    ...clone(tpl), id, kind: 'single', strength, phenom: undefined, counter: undefined, isHoliday: false, ...extra,
  });
  const plain = mk('m_plain', 1.5);
  const strong = mk('m_strong', 2.2);          // 2.2×0.62=1.364 不封顶；再验一个 2.5→1.55 被封到 1.45
  const capped = mk('m_cap', 2.5);
  const phenom = mk('m_phenom', 1.42, { phenom: true });
  const counter = mk('m_counter', 1.20, { counter: true });
  const holiday = mk('m_holiday', 1.10, { isHoliday: true });
  s.rivals.activeSingles = [plain, strong, capped, phenom, counter, holiday];
  s.rivals.singleCalV = undefined;

  const changed = ensureRivalsUpgraded(s);
  check('旧存档迁移：普通在榜单曲 ×0.62（1.5 → 0.93），并标记 singleCalV = 1',
    changed === true && near(plain.strength, 1.5 * RIVAL_SINGLE_STRENGTH_CAL, 1e-9) && near(strong.strength, 2.2 * RIVAL_SINGLE_STRENGTH_CAL, 1e-9) && s.rivals.singleCalV === 1,
    { plain: +plain.strength.toFixed(3), strong: +strong.strength.toFixed(3), v: s.rivals.singleCalV });
  check('迁移封顶：旧 2.5 → min(2.5×0.62, 1.45) = 1.45，不会漏出超高强度',
    near(capped.strength, RIVAL_SINGLE_STRENGTH_MAX, 1e-9), { capped: +capped.strength.toFixed(3) });
  check('迁移跳过特殊通道：紫微星首作 / 巨头狙击作 / 圣诞经典 强度原样保留',
    near(phenom.strength, 1.42, 1e-9) && near(counter.strength, 1.20, 1e-9) && near(holiday.strength, 1.10, 1e-9),
    { phenom: phenom.strength, counter: counter.strength, holiday: holiday.strength });
  const before = [plain.strength, strong.strength, capped.strength];
  const changed2 = ensureRivalsUpgraded(s);
  check('迁移幂等：再次调用不改任何强度、不重复打折',
    near(plain.strength, before[0], 1e-12) && near(strong.strength, before[1], 1e-12) && changed2 === false,
    { again: changed2 });
}

/* ============ 6) 特殊通道本身仍强：紫微星 / 狙击作 不乘 0.62 ============ */
{
  const d = newGame({ companyName: 'r1005p', color: '#333333', logo: 0, startYear: 2000, difficulty: 'sandbox', seed: 4606 });
  const startup = d.rivals.labels.find((l) => { const t = (l as any).tier; return t === 0 || t == null; }) ?? d.rivals.labels[d.rivals.labels.length - 1];
  const rng = makeRng(987654321);
  let phenomRel: RivalRelease | null = null;
  for (let i = 0; i < 600 && !phenomRel; i++) {
    const rel = makeRivalRelease(d, rng, 'single', { labelId: startup.id });
    if (rel.phenom) phenomRel = rel;
  }
  check('天降紫微星首作不乘校准系数：强度仍 ≥ 1.17（旧区间 1.30–1.56），仍能空降冲冠',
    !!phenomRel && phenomRel.strength >= 1.17 && phenomRel.strength <= 1.7,
    { strength: phenomRel ? +phenomRel.strength.toFixed(3) : null });

  const giant = d.rivals.labels.find((l) => (l as any).tier === 3) ?? d.rivals.labels[0];
  const rng2 = makeRng(20260101);
  const counters: number[] = [];
  for (let i = 0; i < 60; i++) {
    const rel = makeRivalRelease(d, rng2, 'single', { labelId: giant.id, counter: true });
    if (rel.counter === true) counters.push(rel.strength);
    else counters.push(-1);
  }
  const valid = counters.filter((v) => v > 0);
  check('巨头狙击作（counter）带标记且不乘 0.62：60 次中位强度 ≥ 0.9（狙击随后按玩家点数重新定标）',
    valid.length === 60 && q(valid, 0.5) >= 0.9,
    { n: valid.length, p50: +q(valid, 0.5).toFixed(3), p90: +q(valid, 0.9).toFixed(3) });

  const rng3 = makeRng(777);
  const plain: number[] = [];
  for (let i = 0; i < 60; i++) plain.push(makeRivalRelease(d, rng3, 'single', { labelId: giant.id }).strength);
  check('对照组：同厂牌普通单曲（非狙击）仍按 0.62 校准，中位 0.7–1.0、明显低于狙击作（狙击 ×1.06–1.14 且不乘 0.62）',
    q(plain, 0.5) >= 0.7 && q(plain, 0.5) <= 1.0 && q(valid, 0.5) >= q(plain, 0.5) * 1.05,
    { plainP50: +q(plain, 0.5).toFixed(3), counterP50: +q(valid, 0.5).toFixed(3) });
}

/* ============ 7) 联动判定同口径：大热线 / 新闻线 / 对撞门槛 已随校准下调 ============ */
{
  const ss = s2008.rivals.activeSingles.filter((r) => !r.isHoliday && !r.phenom && !r.counter);
  const hotShare = ss.filter((r) => r.decayTau >= 6.2).length / Math.max(1, ss.length);
  check('大热判定线同步下调：校准后仍与校准前同比例（15%–95%）的对手单曲属于「大热」（decayTau ≥ 6.2），寿命分布未塌',
    hotShare >= 0.15 && hotShare <= 0.95, { hotShare: +hotShare.toFixed(2), n: ss.length });
}

console.log(`\n==== r100.5 对手单曲写实校准结果：${oks} PASS / ${fails} FAIL ====`);
if (fails > 0) process.exit(1);