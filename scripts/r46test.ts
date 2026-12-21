/* r46 回归：对手 AI 重做 —— 每局随机数量/名单的梯队公司库（巨无霸 4–6 / 大型 8–12 / 中等地区 17–23 / 初创 27–33，平均 5/10/20/30）
 * + 军备竞赛（玩家统治力 → 对手竞争力最高 +32%）+ 巨无霸王牌反击 + 小公司「天降紫微星」+ 旧存档一次性迁移。运行：quicktest-run.mjs r46test */
import { newGame, advanceWeek, healStuckProjects } from '../src/game/sim';
import { stateRng, makeRng } from '../src/game/rng';
import { GENRE_MAP } from '../src/game/genres';
import { computeIndustryStandings, PLAYER_LABEL_ID } from '../src/game/rivalsview';
import {
  LABEL_SEEDS, RIVAL_COMPANY_TIER_TARGET, RIVAL_COMPANY_TIER_RANGE, RIVAL_COMPANY_TIER_ORDER, RIVAL_COMPANY_WORLD_VERSION, RIVAL_DOMINANCE_MAX_BOOST,
  rivalLabelTier, rivalCompanyTierCounts, rivalCompetitionInfo, computePlayerDominanceSignal,
  refreshRivals, ensureRivalsUpgraded, rivalLabelOf, rollRivalCompanyCounts, makeRivalRelease, type RivalCompanyTier,
} from '../src/game/rivals';
import type { GameState, RivalRelease } from '../src/game/types';

let fails = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { console.log(`${cond ? 'OK ' : 'FAIL'} ${name}${extra !== undefined ? ' :: ' + JSON.stringify(extra) : ''}`); if (!cond) fails++; };

/* ---------------- 1) 随机数量梯队公司结构：巨无霸 4–6 / 大型 8–12 / 中等地区 17–23 / 初创 27–33 ---------------- */
{
  const d = newGame({ companyName: 'r46结构', color: '#334455', logo: 0, startYear: 1985, difficulty: 'sandbox', seed: 4601 });
  const labels = d.rivals.labels;
  const tc = rivalCompanyTierCounts(labels);
  const inRange = (t: RivalCompanyTier) => tc[t] >= RIVAL_COMPANY_TIER_RANGE[t][0] && tc[t] <= RIVAL_COMPANY_TIER_RANGE[t][1];
  check('新游戏每局随机公司数量：巨无霸 4–6 / 大型 8–12 / 中等地区 17–23 / 初创 27–33（合计 56–74 家，平均 65 家）', labels.length >= 56 && labels.length <= 74 && inRange(3) && inRange(2) && inRange(1) && inRange(0) && RIVAL_COMPANY_TIER_TARGET[3] === 5 && RIVAL_COMPANY_TIER_TARGET[0] === 30, { n: labels.length, tc });
  check('公司 ID / 名称 / 简称唯一，全部有档位/地区/声望/简介', new Set(labels.map((l) => l.id)).size === labels.length && new Set(labels.map((l) => l.name)).size === labels.length && new Set(labels.map((l) => l.short)).size === labels.length && labels.every((l) => l.tier === rivalLabelTier(l) && RIVAL_COMPANY_TIER_ORDER.includes(l.tier as RivalCompanyTier) && !!l.region && l.prestige >= 10 && l.prestige <= 100 && l.bio.length > 8), {});
  const seedCounts = rivalCompanyTierCounts(LABEL_SEEDS.map((s) => ({ id: s.id, tier: s.tier, prestige: s.prestige })));
  const genreBad = LABEL_SEEDS.filter((s) => !s.genres.length || s.genres.some((g) => !(GENRE_MAP as any)[g] || !(GENRE_MAP as any)[g].name));
  check('76 家种子公司库：巨无霸 6 / 大型 12 / 中等地区 24 / 初创 34 足够随机抽取，ID 唯一、曲风合法、旧 8 家全在库中', LABEL_SEEDS.length === 76 && seedCounts[3] === 6 && seedCounts[2] === 12 && seedCounts[1] === 24 && seedCounts[0] === 34 && new Set(LABEL_SEEDS.map((s) => s.id)).size === 76 && genreBad.length === 0 && ['monarch', 'crown', 'starlight', 'orbit', 'bluebird', 'vanguard', 'ember', 'horizon', 'meridian', 'velvet', 'redwood', 'tidalwave', 'neon', 'aurora', 'granite'].every((id) => LABEL_SEEDS.some((s) => s.id === id)), { seedCounts, bad: genreBad.map((s) => s.id) });
  check('新游戏写入 worldVersion=2 与初始 dominance=0 / lastCounterAbs', d.rivals.worldVersion === RIVAL_COMPANY_WORLD_VERSION && d.rivals.dominance === 0 && (d.rivals.lastCounterAbs ?? -9999) <= -9999, { v: d.rivals.worldVersion, dom: d.rivals.dominance, last: d.rivals.lastCounterAbs });
  // 阵容与初始作品池按档位分层
  const rosterCount = (tier: RivalCompanyTier) => labels.filter((l) => rivalLabelTier(l) === tier).reduce((n, l) => n + d.rivals.artists.filter((a) => a.labelId === l.id).length, 0);
  const r3 = rosterCount(3), r2 = rosterCount(2), r1 = rosterCount(1), r0 = rosterCount(0);
  check('初始艺人阵容按档位分层：各档位符合随机数量下的最小阵容规模，全部公司都有艺人', r3 >= tc[3] * 10 && r2 >= tc[2] * 6 && r1 >= tc[1] * 3 && r0 >= tc[0] * 1 && d.rivals.artists.length >= 140 && labels.every((l) => d.rivals.artists.some((a) => a.labelId === l.id)), { r3, r2, r1, r0, total: d.rivals.artists.length, tc });
  const tierActive = (tier: RivalCompanyTier) => [...d.rivals.activeSingles, ...d.rivals.activeAlbums].filter((r) => !r.ended && rivalLabelTier(rivalLabelOf(d, r.labelId)!) === tier).length;
  const a3 = tierActive(3), a2 = tierActive(2), a1 = tierActive(1), a0 = tierActive(0);
  check('初始作品池按固定档位份额铺开：巨无霸/大型/中等地区/初创都有在宣作品且数量逐级递减', a3 > a2 && a2 > a1 && a1 > a0 && a0 > 0 && d.rivals.activeSingles.filter((r) => !r.ended).length >= 120, { a3, a2, a1, a0 });
  const standalone = computeIndustryStandings(d);
  check('行业排行包含玩家 + 全部对手公司（1 + N 家）且条目带公司档位', standalone.length === 1 + labels.length && standalone.filter((x) => x.isPlayer).length === 1 && standalone.filter((x) => !x.isPlayer && (x.tier == null || !RIVAL_COMPANY_TIER_ORDER.includes(x.tier))).length === 0, { n: standalone.length, labels: labels.length });
}

/* ---------------- 2) 档位实力梯度 & 多公司争霸（玩家不操作时不是一家独大） ---------------- */
{
  const d = newGame({ companyName: 'r46梯度', color: '#334455', logo: 0, startYear: 1995, difficulty: 'sandbox', seed: 4602 });
  for (let i = 0; i < 20; i++) advanceWeek(d);
  const st = computeIndustryStandings(d);
  const rivals = st.filter((x) => !x.isPlayer);
  const shareByTier: Record<RivalCompanyTier, number> = { 3: 0, 2: 0, 1: 0, 0: 0 };
  const pointsByTier: Record<RivalCompanyTier, number> = { 3: 0, 2: 0, 1: 0, 0: 0 };
  for (const x of rivals) if (x.tier != null) { shareByTier[x.tier] += x.share; pointsByTier[x.tier] += x.weeklyPoints; }
  check('行业榜分份额按档位递减：巨无霸 > 大型 > 中等地区 > 初创（各档位都有真实份额）', shareByTier[3] > shareByTier[2] && shareByTier[2] > shareByTier[1] && shareByTier[1] > shareByTier[0] && shareByTier[3] > 0.28 && shareByTier[2] > 0.15 && shareByTier[1] > 0.08 && shareByTier[0] > 0.015, { sharePct: Object.fromEntries(Object.entries(shareByTier).map(([k, v]) => [k, +(v * 100).toFixed(1)])), points: pointsByTier });
  const top10 = rivals.slice(0, 10);
  const top20 = rivals.slice(0, 20);
  const giantCount = rivals.filter((x) => x.tier === 3).length;
  const top10Giants = top10.filter((x) => x.tier === 3).length;
  const top20Giants = top20.filter((x) => x.tier === 3).length;
  const top1Share = rivals[0]?.share ?? 0;
  check('榜单前列由多家公司分食：前 20 均为不同公司、巨无霸多数进入前 20、前 10 含多家巨无霸与挑战者，第一名份额 < 28%', new Set(top20.map((x) => x.id)).size === 20 && top20Giants >= Math.min(3, giantCount) && top10Giants >= Math.min(2, giantCount) && top10Giants <= giantCount && top10.some((x) => (x.tier ?? 9) < 3) && top1Share < 0.28, { giantCount, top10Giants, top20Giants, top1Share: +(top1Share * 100).toFixed(1), top10: top10.slice(0, 6).map((x) => `${x.short}/${x.tier}/${(x.share * 100).toFixed(1)}%`) });
  const chartingCompanies = rivals.filter((x) => x.singlesOnChart + x.albumsOnChart > 0).length;
  check('梯队金字塔下大量中小公司也有在榜作品（竞争层次丰富，第一名不垄断）', chartingCompanies >= 25 && top1Share < 0.28, { chartingCompanies, total: rivals.length, top1Share: +(top1Share * 100).toFixed(1), top10Share: +(top10.reduce((t, x) => t + x.share, 0) * 100).toFixed(1) });
  // 声望基准：巨无霸与初创的均值差距稳定且显著
  const avgPrestige = (t: RivalCompanyTier) => { const list = d.rivals.labels.filter((l) => rivalLabelTier(l) === t); return list.reduce((s, l) => s + l.prestige, 0) / Math.max(1, list.length); };
  check('声望均值保持档位梯度：巨无霸 > 大型 > 中等地区 > 初创（长期不会自动沦为小厂）', avgPrestige(3) > avgPrestige(2) + 6 && avgPrestige(2) > avgPrestige(1) + 10 && avgPrestige(1) > avgPrestige(0) + 10, { p3: +avgPrestige(3).toFixed(1), p2: +avgPrestige(2).toFixed(1), p1: +avgPrestige(1).toFixed(1), p0: +avgPrestige(0).toFixed(1) });
  const ci = rivalCompetitionInfo(d);
  check('未统治时（玩家无动作）AI 军备压力接近 0、竞争力加成为 0', ci.dominance < 0.08 && ci.boostPct === 0 && computePlayerDominanceSignal(d) < 0.08, { ci });
}

/* ---------------- 3) 玩家统治力 → 对手军备竞赛（r53：EMA 0.72/0.28、+85% 上限）与按玩家榜首分数定标的巨头狙击 ---------------- */
{
  const d = newGame({ companyName: 'r46反击', color: '#334455', logo: 0, startYear: 1995, difficulty: 'sandbox', seed: 4603 });
  advanceWeek(d); advanceWeek(d);
  d.rivals.dominance = 0;
  d.rivals.lastCounterAbs = -9999;
  check('初始玩家无在榜作品：统治力信号与压力均为 0', computePlayerDominanceSignal(d) < 0.05 && rivalCompetitionInfo(d).boostPct === 0, { sig: computePlayerDominanceSignal(d) });
  // 构造玩家垄断双榜（全部榜行标记为玩家作品）
  for (const rows of [d.charts.lastSingles, d.charts.lastAlbums]) for (const r of rows) { r.labelId = PLAYER_LABEL_ID; r.isPlayer = true; }
  check('玩家垄断双榜：统治力信号 = 1（榜分份额/Top10/双榜冠军全部拉满）', computePlayerDominanceSignal(d) > 0.99, { sig: computePlayerDominanceSignal(d) });
  const beforeIds = new Set<string>([...d.rivals.activeSingles, ...d.rivals.activeAlbums].map((x) => x.id));
  const beforeNews = d.news.length;
  let triggered = false;
  for (let i = 0; i < 30; i++) {
    refreshRivals(d, stateRng(d));
    if (d.rivals.lastCounterAbs === d.date.absWeek) { triggered = true; break; }
  }
  const ciHigh = rivalCompetitionInfo(d);
  check('持续垄断 → 对手军备压力上升（EMA 0.72/0.28 单周即达 28%），竞争力加成显著（≥+23%）', triggered && (d.rivals.dominance ?? 0) >= 0.27 && ciHigh.dominance >= 0.27 && ciHigh.boostPct >= Math.round(RIVAL_DOMINANCE_MAX_BOOST * 0.27 * 100), { dom: d.rivals.dominance, ci: ciHigh });
  check('巨无霸发动王牌狙击：写入 lastCounterAbs、生成新王牌作品（大型/巨无霸、强度≥1.0）并发布「巨头狙击」新闻', triggered && d.rivals.lastCounterAbs === d.date.absWeek && (() => {
    const newsOk = d.news.slice(0, 30).some((n) => n.title.includes('巨头狙击') && n.category === 'rival');
    const newItems: RivalRelease[] = [...d.rivals.activeSingles, ...d.rivals.activeAlbums].filter((x) => !beforeIds.has(x.id));
    const counter = newItems.filter((x) => x.strength >= 1.0 && (() => { const lb = rivalLabelOf(d, x.labelId); return !!lb && rivalLabelTier(lb) >= 2; })());
    return newsOk && counter.length >= 1 && d.news.length > beforeNews;
  })(), { last: d.rivals.lastCounterAbs, newCount: [...d.rivals.activeSingles, ...d.rivals.activeAlbums].filter((x) => !beforeIds.has(x.id)).length, news: d.news[0]?.title });
  // 玩家不再垄断：统治力与加成逐步回落
  for (const rows of [d.charts.lastSingles, d.charts.lastAlbums]) for (const r of rows) { r.isPlayer = false; r.labelId = d.rivals.labels[0].id; }
  const domBeforeDecay = d.rivals.dominance ?? 0;
  for (let i = 0; i < 30; i++) refreshRivals(d, stateRng(d));
  check('玩家不再垄断后：统治力压力逐步回落（< 原来 5%）且加成为 0，不会只升不降', (d.rivals.dominance ?? 0) < domBeforeDecay * 0.05 && rivalCompetitionInfo(d).boostPct === 0, { before: domBeforeDecay, after: d.rivals.dominance, ci: rivalCompetitionInfo(d) });
}

/* ---------------- 4) 竞争力加成数学核对：dominance 0.8 经一周衰减 0.72 后所有对手作品点数精确 ×(1 + 0.85 × 0.576) ---------------- */
{
  const a = newGame({ companyName: 'r46加成A', color: '#334455', logo: 0, startYear: 1995, difficulty: 'sandbox', seed: 4604 });
  advanceWeek(a); advanceWeek(a);
  const b = JSON.parse(JSON.stringify(a)) as GameState;
  a.rivals.dominance = 0; b.rivals.dominance = 0.8;
  // 双榜当前均为对手作品 → 玩家统治力信号为 0
  const target = a.rivals.activeSingles.filter((r) => !r.ended && !r.isHoliday && r.age < 3 && r.points > 0).sort((x, y) => y.points - x.points)[0];
  check('加成测试前置：找到一张仍在活跃期的对手单曲', !!target, { id: target?.id, age: target?.age, pts: target?.points });
  if (target) {
    refreshRivals(a, stateRng(a));
    refreshRivals(b, stateRng(b));
    const pa = a.rivals.activeSingles.find((r) => r.id === target.id)?.points ?? 0;
    const pb = b.rivals.activeSingles.find((r) => r.id === target.id)?.points ?? 0;
    const expected = 1 + RIVAL_DOMINANCE_MAX_BOOST * 0.8 * 0.72;
    check('对手竞争力加成精确生效：dominance 0.8 经 0.72 衰减 + 0.85 上限倍率 → 作品点数精确按比值放大', pa > 0 && Math.abs(pb / pa - expected) < 1e-6 && Math.abs(expected - (1 + RIVAL_DOMINANCE_MAX_BOOST * 0.576)) < 1e-9, { pa: Math.round(pa), pb: Math.round(pb), ratio: +(pb / pa).toFixed(6), expected: +expected.toFixed(6) });
    check('高压力状态在无玩家统治信号时也会自然衰减（A=0、B=0.576）', Math.abs((a.rivals.dominance ?? 0)) < 1e-9 && Math.abs((b.rivals.dominance ?? 0) - 0.576) < 1e-9, { aDom: a.rivals.dominance, bDom: b.rivals.dominance });
  }
}

/* ---------------- 5) 旧存档迁移：8 家同级旧厂牌 → 随机数量梯队世界（幂等；不复活已并购公司） ---------------- */
{
  const fresh = newGame({ companyName: 'r46迁移', color: '#334455', logo: 0, startYear: 2005, difficulty: 'sandbox', seed: 4605 });
  const legacy = JSON.parse(JSON.stringify(fresh)) as GameState;
  // 模拟旧版 8 家同级厂牌：从当前世界取前 8 家，剥掉档位/地区/版本标记；第 8 家设为旧存档中已被并购
  const keptLabels = legacy.rivals.labels.slice(0, 8);
  const keptBeforeIds = new Set(keptLabels.map((l) => l.id));
  const acquiredId = keptLabels[7].id;
  const survivingOldIds = new Set(keptLabels.slice(0, 7).map((l) => l.id));
  legacy.rivals.labels = keptLabels.slice(0, 7);
  legacy.rivals.artists = legacy.rivals.artists.filter((a) => survivingOldIds.has(a.labelId));
  const keptArtistIds = new Set(legacy.rivals.artists.map((a) => a.id));
  legacy.rivals.activeSingles = legacy.rivals.activeSingles.filter((r) => survivingOldIds.has(r.labelId) && keptArtistIds.has(r.artistId));
  legacy.rivals.activeAlbums = legacy.rivals.activeAlbums.filter((r) => survivingOldIds.has(r.labelId) && keptArtistIds.has(r.artistId));
  for (const l of legacy.rivals.labels) { delete l.tier; delete l.region; }
  delete legacy.rivals.worldVersion; delete legacy.rivals.dominance; delete legacy.rivals.lastCounterAbs;
  (legacy.acquisitions ??= []).push({ id: 'acq_legacy', targetId: `label:${acquiredId}`, name: '测试', kind: 'label', kindLabel: '对手厂牌', year: 2004, week: 1, cost: 1, catalogIncome: 0, friendlyStations: 0, artists: [], staff: [] } as any);
  healStuckProjects(legacy); // 读档路径自动迁移
  const tc = rivalCompanyTierCounts(legacy.rivals.labels);
  const inRange = (t: RivalCompanyTier) => tc[t] >= RIVAL_COMPANY_TIER_RANGE[t][0] && tc[t] <= RIVAL_COMPANY_TIER_RANGE[t][1];
  check('旧存档读档（healStuckProjects）自动迁移：保留 7 家旧厂牌（已并购的 1 家不复活），按本次随机目标补齐各档位到区间内，档位/地区/版本号正确', legacy.rivals.worldVersion === RIVAL_COMPANY_WORLD_VERSION && legacy.rivals.labels.length >= 56 && legacy.rivals.labels.length <= 74 && !legacy.rivals.labels.some((l) => l.id === acquiredId) && [...survivingOldIds].every((id) => legacy.rivals.labels.some((l) => l.id === id)) && inRange(3) && inRange(2) && inRange(1) && inRange(0) && legacy.rivals.labels.every((l) => l.tier === rivalLabelTier(l) && !!l.region), { n: legacy.rivals.labels.length, tc, acquiredId, v: legacy.rivals.worldVersion });
  const newLabel = legacy.rivals.labels.find((l) => !keptBeforeIds.has(l.id))!;
  check('迁移为新增公司补充艺人阵容与初始作品，旧厂牌保留原 ID 与名称', !!newLabel && legacy.rivals.labels.every((l) => legacy.rivals.artists.some((a) => a.labelId === l.id)) && [...legacy.rivals.activeSingles, ...legacy.rivals.activeAlbums].some((r) => !keptBeforeIds.has(r.labelId)) && legacy.rivals.activeSingles.length + legacy.rivals.activeAlbums.length > 0 && legacy.rivals.labels.some((l) => survivingOldIds.has(l.id) && LABEL_SEEDS.some((s) => s.id === l.id && s.name === l.name)), { newLabel: newLabel?.short, newTier: newLabel ? rivalLabelTier(newLabel) : null, newArtists: newLabel ? legacy.rivals.artists.filter((a) => a.labelId === newLabel.id).length : 0, newReleases: [...legacy.rivals.activeSingles, ...legacy.rivals.activeAlbums].filter((r) => !keptBeforeIds.has(r.labelId)).length });
  check('迁移后 dominance 初始化、旧厂牌声望保留/补齐', legacy.rivals.dominance === 0 && (legacy.rivals.lastCounterAbs ?? -9999) <= -9999 && legacy.rivals.labels.every((l) => Number.isFinite(l.prestige) && l.prestige > 0), { dom: legacy.rivals.dominance });
  const nBefore = legacy.rivals.labels.length;
  const again = ensureRivalsUpgraded(legacy);
  check('迁移幂等：worldVersion=2 后再次调用不重复添加公司/艺人', again === false && legacy.rivals.labels.length === nBefore, { again, n: legacy.rivals.labels.length });
  // 迁移后再并购一家巨无霸，后续刷新不应把它复活
  const victim = legacy.rivals.labels.find((l) => rivalLabelTier(l) === 3)!;
  const victimId = victim.id;
  const victimArtists = legacy.rivals.artists.filter((a) => a.labelId === victimId).length;
  legacy.rivals.labels = legacy.rivals.labels.filter((l) => l.id !== victimId);
  legacy.rivals.artists = legacy.rivals.artists.filter((a) => a.labelId !== victimId);
  legacy.rivals.activeSingles = legacy.rivals.activeSingles.filter((r) => r.labelId !== victimId);
  legacy.rivals.activeAlbums = legacy.rivals.activeAlbums.filter((r) => r.labelId !== victimId);
  refreshRivals(legacy, stateRng(legacy));
  check('迁移后并购的巨无霸不会被后续刷新复活', !legacy.rivals.labels.some((l) => l.id === victimId) && legacy.rivals.labels.length === nBefore - 1 && victimArtists > 0 && !legacy.rivals.artists.some((a) => a.labelId === victimId), { victimId, n: legacy.rivals.labels.length });
}

/* ---------------- 6) 每局随机公司数量 & 小公司「天降紫微星」 ---------------- */
{
  const totals = new Set<number>();
  const tierVals: Record<RivalCompanyTier, Set<number>> = { 3: new Set(), 2: new Set(), 1: new Set(), 0: new Set() };
  let allInRange = true;
  for (let i = 1; i <= 24; i++) {
    const c = rollRivalCompanyCounts(makeRng(i * 97 + 3));
    totals.add(c[3] + c[2] + c[1] + c[0]);
    for (const t of RIVAL_COMPANY_TIER_ORDER) {
      tierVals[t].add(c[t]);
      const [lo, hi] = RIVAL_COMPANY_TIER_RANGE[t];
      if (c[t] < lo || c[t] > hi) allInRange = false;
    }
  }
  const sortedTotals = [...totals].sort((a, b) => a - b);
  check('公司数量每局随机：每个档位都在区间内，多组种子产生多种总数与档位组合（合计 56–74 家，平均约 65 家）', allInRange && totals.size >= 5 && RIVAL_COMPANY_TIER_ORDER.every((t) => tierVals[t].size >= 2) && sortedTotals[0] >= 56 && sortedTotals[sortedTotals.length - 1] <= 74, { totals: sortedTotals, tierVals: Object.fromEntries(RIVAL_COMPANY_TIER_ORDER.map((t) => [t, [...tierVals[t]].sort((a, b) => a - b)])) });

  const d = newGame({ companyName: 'r46紫微星', color: '#334455', logo: 0, startYear: 2000, difficulty: 'sandbox', seed: 4606 });
  const startup = d.rivals.labels.find((l) => rivalLabelTier(l) === 0)!;
  const giant = d.rivals.labels.find((l) => rivalLabelTier(l) === 3)!;
  const rng = makeRng(987654321);
  const labelBefore = startup.prestige;
  let phenomRel: RivalRelease | null = null;
  let tries = 0;
  for (let i = 0; i < 600 && !phenomRel; i++) {
    const rel = makeRivalRelease(d, rng, 'single', { labelId: startup.id });
    tries++;
    if (rel.phenom) phenomRel = rel;
  }
  const phenomArtist = phenomRel ? d.rivals.artists.find((a) => a.id === phenomRel!.artistId) : undefined;
  check('天降紫微星：初创公司正常发片可触发（600 次内命中；首作强度≥1.05、在榜寿命 9–15 周、由 tier3 紫微星新人演唱）', !!phenomRel && phenomRel.strength >= 1.05 && phenomRel.decayTau >= 9 && phenomRel.decayTau <= 15 && !!phenomArtist && phenomArtist.prodigy === true && phenomArtist.tier === 3 && phenomArtist.labelId === startup.id && phenomArtist.debutYear === d.date.year, { tries, strength: phenomRel ? +phenomRel.strength.toFixed(3) : null, decayTau: phenomRel?.decayTau, artist: phenomArtist?.name, tier: phenomArtist?.tier, prodigy: phenomArtist?.prodigy });
  check('紫微星带飞小厂：触发后初创公司声望一次性上涨（约 +5~10）', !!phenomRel && startup.prestige > labelBefore + 3, { before: labelBefore, after: startup.prestige });
  let falseInit = 0, falseGiant = 0;
  for (let i = 0; i < 250; i++) { const r = makeRivalRelease(d, rng, 'single', { labelId: startup.id, age: 2 }); if (r.phenom) falseInit++; }
  for (let i = 0; i < 250; i++) { const r = makeRivalRelease(d, rng, 'single', { labelId: giant.id }); if (r.phenom) falseGiant++; }
  check('紫微星边界：带 age 的初始铺池作品与巨无霸公司发片不会触发（250 次均为 0）', falseInit === 0 && falseGiant === 0, { falseInit, falseGiant });
  check('紫微星标记写入艺人档案（Rivals 页显示 🌟 紫微星）', !!phenomArtist?.prodigy && d.rivals.artists.some((a) => a.prodigy && a.labelId === startup.id), { prodigyCount: d.rivals.artists.filter((a) => a.prodigy).length });
}

console.log(fails === 0 ? '\nR46 ALL PASS' : `\nR46 FAILS: ${fails}`);
process.exit(fails === 0 ? 0 : 1);
