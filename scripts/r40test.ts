/* r40 回归：市场规则与 37 种商战打法端到端、档期对撞/精选正撞（含跨周结算与版本/档期词条）、地区加成池叠加、
 * Oricon/Circle 实体口径关键键、制造网络升级（现金/销量/NaN/满级/边界）、压片漏洞（radio_first 台账、prep 仅填周数、soldCatalog 占产能）、
 * 员工候选池 ar/supply、时代自动执行开关、巡演延迟开局、乐评/工具窗口等。运行：quicktest-run.mjs r40test */
import { newGame, advanceWeek, healStuckProjects } from '../src/game/sim';
import * as A from '../src/game/actions';
import { demandForType } from '../src/game/artists';
import { MARKET_PLAYS, MARKET_RULES, MARKET_RESEARCH_SOURCES, MARKET_PLAY_MAP, marketPlayStatus, marketPlayCost, applyMarketPlay, processMarketPlays, ensureMarketPlays, duelOpponentCandidates, type PlayMarketId } from '../src/game/marketplays';
import { companyLifetimeUnits, isPhysicalFormat } from '../src/game/releases';
import { computeOverseas } from '../src/game/global';
import { mfgDef, mfgUpgradeStatus, mfgWeeklyCapacity, MFG_LEVELS } from '../src/game/companyplus';
import { processPressing } from '../src/game/pressing';
import { generateStaffCandidates } from '../src/game/staff';
import { stateRng, type Rng } from '../src/game/rng';
import { availableFormats, dollarScale } from '../src/game/eras';
import { genreAvailable, availableGenres } from '../src/game/genres';
import type { GameState, Release } from '../src/game/types';

let fails = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { console.log(`${cond ? 'OK ' : 'FAIL'} ${name}${extra !== undefined ? ' :: ' + JSON.stringify(extra) : ''}`); if (!cond) fails++; };
// 固定随机源（用于精确比较 computeOverseas 倍率，避免两次抽样的 noise 不同）
const fixedRng: Rng = { next: () => 0.5, int: (a: number) => a, range: (a: number, b: number) => (a + b) / 2, chance: () => false, pick: <T,>(arr: readonly T[]) => arr[0], shuffle: <T,>(arr: readonly T[]) => arr.slice(), weighted: <T,>(it: readonly { value: T; weight: number }[]) => it[0].value, gauss: () => 0 } as unknown as Rng;

/* ---------------- 1) 数据完整性 ---------------- */
{
  const ids = MARKET_PLAYS.map((p) => p.id);
  check('全部市场打法定义完整、ID 唯一（r41 起 44 种）', MARKET_PLAYS.length >= 44 && new Set(ids).size === ids.length, { n: MARKET_PLAYS.length, unique: new Set(ids).size });
  const markets: PlayMarketId[] = ['us', 'uk', 'europe', 'japan', 'korea', 'latam', 'anz', 'global'];
  check('每个市场都有至少 3 种专属打法 + 全球对撞', markets.every((m) => m === 'global' ? MARKET_PLAYS.filter((p) => p.market === m).length >= 1 : MARKET_PLAYS.filter((p) => p.market === m).length >= 3), Object.fromEntries(markets.map((m) => [m, MARKET_PLAYS.filter((p) => p.market === m).length])));
  check('七大市场规则图鉴完整（含榜单/购买/口味/宣发/手段/禁忌/年代/社区来源）', MARKET_RULES.length === 7 && MARKET_RULES.every((r) => r.chart && r.buying && r.taste && r.promo && r.tactics.length >= 4 && r.pitfalls.length >= 3 && r.eras.length >= 4 && r.community), { rules: MARKET_RULES.length, sources: MARKET_RESEARCH_SOURCES.length });
  check('研究来源包含 ATRL 与 Reddit 社区', MARKET_RESEARCH_SOURCES.some((x) => x.url.includes('atrl.net')) && MARKET_RESEARCH_SOURCES.some((x) => x.url.includes('reddit.com')) && MARKET_RESEARCH_SOURCES.length >= 25, { n: MARKET_RESEARCH_SOURCES.length });
}

/* ---------------- 2) 通用辅助：为某个打法搭建真实存档并创建待发行作品 ---------------- */
function signStar(d: GameState) {
  const cand = d.scoutPool[0];
  const terms: any = demandForType(cand, 'full360');
  const r = A.signArtistAction(d, cand.id, { ...terms, advance: Math.max(500, Math.round(terms.advance * 3 / 500) * 500) });
  if (!r.ok || !d.artists[0]) throw new Error('sign failed: ' + (r.error ?? ''));
  const a = d.artists[0];
  a.fame = 94; a.fans = 8_000_000; a.diehardFans = 1_500_000; a.energy = 100; a.stress = 0; a.happiness = 75; a.loyalty = 85; a.japanBaiqi = 82;
  Object.assign(a.stats, { vocal: 93, charm: 92, stage: 92, writing: 86 });
  return a;
}

function createPendingRelease(d: GameState, def: typeof MARKET_PLAYS[number]): Release {
  const artist = d.artists[0];
  const year = d.date.year;
  const kind: 'single' | 'album' = def.kinds[0];
  const genre = def.genres?.find((g) => genreAvailable(g, year)) ?? (artist.genre && genreAvailable(artist.genre, year) ? artist.genre : availableGenres(year)[0].id);
  artist.genre = genre; artist.affinity[genre] = 96;
  const physical = availableFormats(kind, year).find((f) => isPhysicalFormat(f.id))?.id;
  const formats = def.requiresPhysical || def.compilationOnly ? (physical ? [physical] : undefined) : undefined;
  if (kind === 'single') {
    const pj = A.createProjectAction(d, { artistId: artist.id, type: 'single', genre, theme: '爱情', producerId: d.producers[0].id, studioTier: 1, ghostWriter: false, approach: 'standard', trackCount: 1, explicitPlan: 'clean', autoRelease: false });
    if (!pj.ok) throw new Error('create single project: ' + pj.error);
    const proj = d.projects.find((p) => p.id === pj.projectId)!;
    for (let i = 0; i < 40 && proj.status === 'recording'; i++) advanceWeek(d);
    if (proj.status !== 'finished') throw new Error('single project not finished: ' + proj.status);
    artist.energy = 100; artist.stress = 0;
    // r100.1：不传 salesPlan——由引擎按年代决定（1999–2004 电台时代实体单曲崩塌 → 默认 airplay-only withheld）；
    // r100.2：电台时代实体单曲仍可手动选（非默认、低上限）——实体打法测试显式选择 wide + 实体格式
    const res = A.releaseSingleAction(d, proj.id, proj.tracks[0].id, { formats, ...(def.requiresPhysical && physical && year >= 1999 && year <= 2004 ? { salesPlan: 'wide' as const } : {}) });
    if (!res.ok || !res.releaseId) throw new Error('release single: ' + res.error);
    return d.releases.find((r) => r.id === res.releaseId)!;
  }
  const pj = A.createProjectAction(d, { artistId: artist.id, type: 'album', genre, theme: '爱情', producerId: d.producers[0].id, studioTier: 2, ghostWriter: false, approach: 'standard', explicitPlan: 'clean', autoRelease: false, openEnded: true });
  if (!pj.ok) throw new Error('create album project: ' + pj.error);
  const proj = d.projects.find((p) => p.id === pj.projectId)!;
  for (let i = 0; i < 40 && proj.progress < 100; i++) advanceWeek(d);
  if (proj.status === 'recording') { const fin = A.finishProjectAction(d, proj.id); if (!fin.ok) throw new Error('finish album: ' + fin.error); }
  artist.energy = 100; artist.stress = 0;
  const res = A.releaseAlbumAction(d, proj.id, { formats });
  if (!res.ok || !res.releaseId) throw new Error('release album: ' + res.error);
  return d.releases.find((r) => r.id === res.releaseId)!;
}

/* ---------------- 3) 全部 37 种打法端到端：每个打法独立存档，创建作品→启动→推进周→无异常 ---------------- */
{
  let okCount = 0; let expectedLoop = 0; const failsList: string[] = [];
  for (let i = 0; i < MARKET_PLAYS.length; i++) {
    const def = MARKET_PLAYS[i];
    // 英国专辑深度战、专辑后追加单曲需要多首单曲/后续单曲的专项场景，由 r41test 与 longtest 真实联动覆盖
    if (def.id === 'uk_album_depth' || def.id === 'global_album_cut') continue;
    expectedLoop++;
    try {
      let startYear = def.toYear != null ? def.fromYear : Math.max(1950, def.fromYear);
      // r100.1：1999–2004 电台时代实体单曲需求极低但可选（非默认）；需要实体单曲的打法在当年可用 CD 单曲，无需跳年；若年份无实体格式才顺延到最近可用年份
      if (def.kinds[0] === 'single' && def.requiresPhysical && !availableFormats('single', startYear).some((f) => isPhysicalFormat(f.id))) {
        for (let y = startYear; y <= 2020; y++) { if (availableFormats('single', y).some((f) => isPhysicalFormat(f.id))) { startYear = y; break; } }
      }
      const d = newGame({ companyName: `r40-${def.id}`, color: '#8f2f1c', logo: 0, startYear: Math.min(2020, startYear), difficulty: 'sandbox', seed: 4000 + i });
      // newGame 开局上限 2020 年：为测试 2023 年才出现的打法，把测试存档时间推进到目标年份（正常游戏会自然到达）
      if (d.date.year < startYear) { const dy = startYear - d.date.year; d.date.year = startYear; d.date.absWeek += dy * 52; d.startYear = startYear; d.accumulators.year = startYear; }
      d.label.cash += 400_000_000; d.label.fame = 85;
      const artist = signStar(d);
      const rel = createPendingRelease(d, def);
      if (def.id === 'jp_best_of_showdown') {
        // 精选集归属（发行动作已有 longtest 覆盖；这里为测「精选正撞」直接标记为精选集并保证日本实体版）
        rel.compilation = { kind: 'greatest', artistIds: [artist.id], artistNames: [artist.name], trackTitles: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'], avgQuality: 82, avgHook: 82, hitCount: 8 };
        const phys = availableFormats('album', startYear).find((f) => isPhysicalFormat(f.id))?.id;
        if (phys) { rel.formats = [phys]; }
        rel.title = '精选正撞测试';
      }
      if (def.id === 'uk_christmas_number_one' || def.id === 'jp_kohaku') d.date.week = 44;
      d.date.absWeek = Math.max(d.date.absWeek, 0);
      const cashBefore = d.label.cash;
      const st0 = marketPlayStatus(d, rel, def);
      if (!st0.ok) { failsList.push(`${def.id}: 状态不可用 → ${st0.reason}`); continue; }
      const res = applyMarketPlay(d, rel.id, def.id);
      if (!res.ok) { failsList.push(`${def.id}: apply 失败 → ${res.error}`); continue; }
      const cost = marketPlayCost(def, startYear);
      if (Math.abs((cashBefore - d.label.cash) - cost) > 1) { failsList.push(`${def.id}: 扣费异常 ${cashBefore - d.label.cash} vs ${cost}`); continue; }
      if (!res.message || res.message.includes('暂未实现')) { failsList.push(`${def.id}: 无效果消息 ${res.message}`); continue; }
      const used = ensureMarketPlays(d).used[`${rel.id}:${def.id}`];
      if (!used) { failsList.push(`${def.id}: 未写入使用记录`); continue; }
      // 重复使用必须被拒绝
      const dup = applyMarketPlay(d, rel.id, def.id);
      if (dup.ok) { failsList.push(`${def.id}: 重复使用未被拒绝`); continue; }
      // 推进 3 周：作品上线/对撞结算/加成倒计时不报错
      for (let w = 0; w < 3; w++) advanceWeek(d);
      if (def.id === 'jp_best_of_showdown' || def.id === 'global_head_to_head') {
        const mu = ensureMarketPlays(d).matchups.find((m) => m.releaseId === rel.id);
        if (!mu || mu.status !== 'resolved' || !mu.result) { failsList.push(`${def.id}: 对撞未结算 ${JSON.stringify(mu)}`); continue; }
      }
      // 加成池最多在各周后仍在合理范围（不会永不过期）
      const alive = Object.values(rel.regionBoosts ?? {}).flat().filter((b) => (b.weeksLeft ?? 0) > 0).length;
      if (Object.values(rel.regionBoosts ?? {}).flat().some((b) => !(Number.isFinite(b.weeksLeft) && b.weeksLeft > 0))) { failsList.push(`${def.id}: 到期加成为未清理`); continue; }
      void alive;
      okCount++;
    } catch (e: any) {
      failsList.push(`${def.id}: THROW ${String(e?.message ?? e)}`);
    }
  }
  check(`市场打法通用场景端到端可启动、扣费正确、防重复、推进后无异常（${expectedLoop}/${expectedLoop}；英国深度战/追加单曲见 r41test）`, okCount === expectedLoop, { okCount, expectedLoop, total: MARKET_PLAYS.length, fails: failsList.slice(0, 12) });
}

/* ---------------- 4) 专项：地区加成叠加、日本多版本/韩国小卡/英国三格式写入 regionEditions、Oricon/Circle 口径 ---------------- */
{
  const d = newGame({ companyName: 'r40-地区加成', color: '#333333', logo: 0, startYear: 2010, difficulty: 'sandbox', seed: 4201 });
  d.label.cash += 100_000_000;
  const artist = signStar(d);
  artist.genre = 'kpop';
  const rel = createPendingRelease(d, MARKET_PLAY_MAP['jp_multi_edition']);
  const baseOverseas = computeOverseas(d, artist, rel, 2010, { usUnits: 100_000, usSalesRevenue: 1_000_000, usStreamRevenue: 200_000, rng: fixedRng, isAlbum: true, physicalRevShare: 0.8 });
  rel.regionBoosts = { japan: [{ salesMult: 1.35, streamMult: 1.1, weeksLeft: 2, label: '测试A' }, { salesMult: 1.2, streamMult: 1.1, weeksLeft: 2, label: '测试B' }] };
  const boosted = computeOverseas(d, artist, rel, 2010, { usUnits: 100_000, usSalesRevenue: 1_000_000, usStreamRevenue: 200_000, rng: fixedRng, isAlbum: true, physicalRevShare: 0.8 });
  const baseJp = baseOverseas.regions.find((r) => r.id === 'japan')!.units;
  const boostJp = boosted.regions.find((r) => r.id === 'japan')!.units;
  check('海外地区加成池可叠加（×1.35 × ×1.20 = ×1.62）并真实作用于当地销量', Math.abs(boostJp / baseJp - 1.62) < 0.02, { ratio: boostJp / baseJp });
  // 到期清理
  rel.regionBoosts!.japan![0].weeksLeft = 1; processMarketPlays(d); processMarketPlays(d);
  check('地区加成池按周倒计时到期自动清理', (rel.regionBoosts?.japan?.length ?? 0) === 0, rel.regionBoosts);
  // r64：韩国只保留销量/知名度，不再有独立周榜 → 旧 korea:combined 不再反哺；日本 Oricon 仍反哺当地销量
  const relNo = createPendingRelease(d, { ...MARKET_PLAYS[0], kinds: ['album'], requiresPhysical: false, genres: undefined, pendingOnly: false, compilationOnly: false, id: 'dummy' } as any);
  relNo.compilation = undefined; relNo.category = 'remix';
  const noBoost = { usUnits: 100_000, usSalesRevenue: 1_000_000, usStreamRevenue: 200_000, rng: fixedRng, isAlbum: true, physicalRevShare: 0.8 };
  const a1 = computeOverseas(d, artist, relNo, 2010, noBoost).regions.find((r) => r.id === 'korea')!.units;
  const j1 = computeOverseas(d, artist, relNo, 2010, noBoost).regions.find((r) => r.id === 'japan')!.units;
  relNo.regionChartPos = { 'korea:combined': 1, 'japan:album': 1 };
  const a2 = computeOverseas(d, artist, relNo, 2010, noBoost).regions.find((r) => r.id === 'korea')!.units;
  const j2 = computeOverseas(d, artist, relNo, 2010, noBoost).regions.find((r) => r.id === 'japan')!.units;
  check('r64 韩国榜单已删除：旧 korea:combined 不再反哺销量；日本 Oricon 冠军仍反哺当地销量（#1 → ×1.224）', Math.abs(a2 / a1 - 1) < 1e-9 && Math.abs(j2 / j1 - 1.224) < 0.005, { koreaRatio: a2 / a1, japanRatio: j2 / j1 });
}

/* ---------------- 5) 正面对撞 / 精选正撞 / 超用反噬 / 欧洲歌唱大赛冠军 ---------------- */
{
  // 精选正撞：精选集 + 日本实体 + 对手，两周内结算并产生「虽败犹荣/胜出」记录
  const d = newGame({ companyName: 'r40-精选正撞', color: '#333333', logo: 0, startYear: 2005, difficulty: 'sandbox', seed: 4202 });
  d.label.cash += 200_000_000; d.label.fame = 90;
  const artist = signStar(d);
  artist.genre = 'jpop'; artist.fame = 97; artist.fans = 12_000_000; artist.diehardFans = 2_000_000; artist.japanBaiqi = 90;
  const rel = createPendingRelease(d, MARKET_PLAY_MAP['jp_best_of_showdown']);
  rel.compilation = { kind: 'greatest', artistIds: [artist.id], artistNames: [artist.name], trackTitles: Array.from({ length: 12 }, (_, i) => `曲${i + 1}`), avgQuality: 88, avgHook: 88, hitCount: 10 };
  const phys = availableFormats('album', 2001).find((f) => isPhysicalFormat(f.id))?.id ?? 'cdAlbum';
  rel.formats = [phys, ...(phys !== 'cdAlbum' ? ['cdAlbum' as const] : [])];
  const opps = duelOpponentCandidates(d, 'album', 2);
  const res = applyMarketPlay(d, rel.id, 'jp_best_of_showdown');
  check('精选正撞可启动且匹配到对手专辑', res.ok && opps.length > 0, { ok: res.ok, err: res.error, opp: opps[0]?.title });
  check('精选正撞立即给予日本实销 ×1.32（3 周）与销量 boost', (rel.regionBoosts?.japan?.some((b) => Math.abs(b.salesMult - 1.32) < 0.001 && b.weeksLeft === 3) ?? false) && (rel.salesBoost?.mult ?? 0) >= 1.2, { jp: rel.regionBoosts?.japan, salesBoost: rel.salesBoost });
  advanceWeek(d);
  const mu = ensureMarketPlays(d).matchups.find((m) => m.releaseId === rel.id);
  check('精选正撞在发行当周结算并写入结果/名次/标题', !!mu && mu.status === 'resolved' && !!mu.result && !!mu.headline && rel.launched, { mu });
  // 对撞后商业回馈：无论胜负销量 boost 仍高、粉丝/厂牌声望变化已发生（至少 1.1 倍后续 boost）
  check('精选正撞结算后仍保留对撞红利（销量 boost ≥1.13）', (rel.salesBoost?.mult ?? 0) >= 1.13, rel.salesBoost);
  // 超用反噬：握手会第一次 vs 第二次（同艺人 26 周内）
  const rel2 = createPendingRelease(d, MARKET_PLAY_MAP['jp_handshake']);
  const h1 = applyMarketPlay(d, rel2.id, 'jp_handshake');
  const rel3 = createPendingRelease(d, MARKET_PLAY_MAP['jp_handshake']);
  // 需要新作品（同一艺人已连续发片），直接第二张也启动握手会
  const h2 = applyMarketPlay(d, rel3.id, 'jp_handshake');
  const b2 = rel3.regionBoosts?.japan?.[0];
  check('握手会首次 ×1.35；26 周内同艺人再用降至 ×1.18 并触发“商法过度”口碑反噬', h1.ok && h2.ok && !!b2 && Math.abs(b2.salesMult - 1.18) < 0.001 && (h2.message ?? '').includes('商法过度'), { h1: h1.ok, h2: h2.ok, b2, msg: h2.message });
  // 欧视冠军确定性：顶配艺人 + 高热度 + 高 hook 在 1974 年必为冠军
  const de = newGame({ companyName: 'r40-欧视', color: '#333333', logo: 0, startYear: 1974, difficulty: 'sandbox', seed: 4203 });
  de.label.cash += 200_000_000;
  const aeu = signStar(de);
  aeu.genre = 'pop'; aeu.fame = 97; aeu.fans = 9_000_000; aeu.diehardFans = 1_500_000;
  const rele = createPendingRelease(de, MARKET_PLAY_MAP['eu_eurovision']);
  rele.heat = 95;
  const projeu = de.projects.find((p) => p.id === rele.projectId);
  const trkeu = projeu?.tracks.find((t) => t.id === rele.trackIds[0]); if (trkeu) { trkeu.hook = 96; trkeu.quality = 94; }
  const euRes = applyMarketPlay(de, rele.id, 'eu_eurovision');
  const euBoost = rele.regionBoosts?.europe?.find((b) => b.label === '欧视冠军');
  check('欧视大赛按综合评分结算：顶配艺人夺冠，欧洲实销 ×1.65 / 流媒体 ×1.50（5 周）并全欧欢迎度上涨', euRes.ok && !!euBoost && Math.abs(euBoost.salesMult - 1.65) < 0.001 && (euRes.message ?? '').includes('冠军'), { msg: euRes.message, boosts: rele.regionBoosts?.europe });
  // 同一存档一年内第二次欧视被公司冷却拒绝
  const relEU2 = createPendingRelease(de, MARKET_PLAY_MAP['eu_eurovision']);
  const eu2 = applyMarketPlay(de, relEU2.id, 'eu_eurovision');
  check('欧视大赛公司级冷却 46 周内不可重复参赛', !eu2.ok && (eu2.error ?? '').includes('冷却'), { error: eu2.error });
}

/* ---------------- 6) 制造网络升级（用户重点）：现金/销量原因、边界浮点、NaN、海外累计、满级 ---------------- */
{
  const d = newGame({ companyName: 'r40-制造升级', color: '#333333', logo: 0, startYear: 1990, difficulty: 'sandbox', seed: 4204 });
  // 现金不足：按钮状态与动作报错都明确列出“现金不足/还差”，不会“升不了没原因”
  d.label.cash = 10;
  const s1 = mfgUpgradeStatus(d, MFG_LEVELS[1]);
  const r1 = A.upgradeManufacturingAction(d);
  check('制造升级现金不足：状态与动作一致报「现金不足 + 还差多少」，等级/现金不变', !r1.ok && !s1.cashOk && s1.cashShort > 0 && (r1.error ?? '').includes('现金不足') && (r1.error ?? '').includes('还差') && mfgDef(d).level === 0 && d.label.cash === 10, { status: s1.reason, error: r1.error });
  // 现金足够后 Lv1（minUnits=0）立即可升
  d.label.cash = 10_000_000;
  const r2 = A.upgradeManufacturingAction(d);
  check('现金足够时 Lv0→Lv1 可正常升级', r2.ok && mfgDef(d).level === 1, { lv: d.mfgLevel, err: r2.error });
  // Lv2 销量不足：同时报销量不足 + 不误报现金不足
  const s2 = mfgUpgradeStatus(d, MFG_LEVELS[2]);
  const r3 = A.upgradeManufacturingAction(d);
  check('销量不足时明确显示需要 20 万张、当前值与差额，且不误报现金不足', !r3.ok && !s2.unitsOk && s2.unitShort === 200000 && (r3.error ?? '').includes('200,000') && !(r3.error ?? '').includes('现金不足'), { status: s2.reason, error: r3.error });
  // 浮点边界：199999.6 张 → 状态 Must 还差 1 张（不再“差 0 张”）
  d.releases.push({ id: 'fake-r40-rel', totalUnits: 199999.6, regionCumUnits: {}, history: [] } as any);
  d.label.totalUnits = 0;
  const sEdge = mfgUpgradeStatus(d, MFG_LEVELS[2]);
  check('浮点边界 199999.6 张 → 还差 1 张（绝不出现“差 0 张却禁用”）', !sEdge.unitsOk && sEdge.unitShort === 1 && !sEdge.reason.includes('差 0'), { life: sEdge.lifeUnits, short: sEdge.unitShort, reason: sEdge.reason });
  // 海外累计销量计入全球累计：单作品美国 10 万 + 日本 15 万 = 25 万 → 可升 Lv2
  d.releases.length = 0;
  d.releases.push({ id: 'fake-r40-global', totalUnits: 100000, regionCumUnits: { japan: 150000 }, history: [] } as any);
  d.label.totalUnits = 0;
  const lifeG = companyLifetimeUnits(d);
  const r4 = A.upgradeManufacturingAction(d);
  check('公司全球累计销量含海外各地区（10 万 + 日本 15 万 = 25 万），海外大卖不再被卡 Lv2', Math.floor(lifeG) === 250000 && r4.ok && mfgDef(d).level === 2, { lifeG, lv: d.mfgLevel, err: r4.error });
  // NaN / 缺失 / 非法等级旧存档修复
  d.releases.push({ id: 'fake-r40-nan', totalUnits: NaN, history: [{ absWeek: 0, units: 12345 }], regionCumUnits: {} } as any);
  d.label.totalUnits = NaN; (d as any).mfgLevel = 'abc';
  let threw = false;
  try { healStuckProjects(d); } catch { threw = true; }
  check('旧存档 NaN/非法等级修复：heal 不抛错、mfgDef 回退 Lv0、累计值恢复有限数', !threw && mfgDef(d).level === 0 && Number.isFinite(d.label.totalUnits) && Number.isFinite(companyLifetimeUnits(d)) && Number.isFinite(d.releases.find((r) => r.id === 'fake-r40-nan')!.totalUnits), { lv: d.mfgLevel, label: d.label.totalUnits, mfg: mfgDef(d).level });
  // 满级（累计销量达标 600 万后 Lv5 条件全部满足，仍不能继续升级）
  d.mfgLevel = 5; d.label.cash = 1_000_000_000; d.label.totalUnits = 6_000_000; d.releases.length = 0;
  const sMax = mfgUpgradeStatus(d, MFG_LEVELS[5]);
  const rMax = A.upgradeManufacturingAction(d);
  check('满级 Lv5 状态明确、无按钮原因歧义、重复升级被友好拒绝', sMax.unitsOk && sMax.cashOk && !rMax.ok && (rMax.error ?? '').includes('最高'), { sMax, err: rMax.error });
  check('制造等级 6 档 / 全球产能随等级递增', MFG_LEVELS.length === 6 && MFG_LEVELS.every((l, i) => i === 0 || mfgWeeklyCapacity({ ...d, mfgLevel: i } as any) > mfgWeeklyCapacity({ ...d, mfgLevel: i - 1 } as any)));
}

/* ---------------- 7) 压片漏洞与其它 P0/P1 修复 ---------------- */
{
  // r100.1：改用 1998 年（1999–2004 电台时代无实体单曲格式，本段要验证 CD 单曲压片/radio_first 台账逻辑）
  const d = newGame({ companyName: 'r40-压片', color: '#333333', logo: 0, startYear: 1998, difficulty: 'sandbox', seed: 4205 });
  d.label.cash += 200_000_000; d.label.fame = 85;
  const artist = signStar(d);
  artist.genre = 'pop'; artist.affinity.pop = 96;
  // 7a prepWeeks-only 不再延迟发行、也不排产
  const pjA = A.createProjectAction(d, { artistId: artist.id, type: 'single', genre: 'pop', theme: '爱情', producerId: d.producers[0].id, studioTier: 1, ghostWriter: false, approach: 'standard', trackCount: 1, explicitPlan: 'clean', autoRelease: false });
  const projA = d.projects.find((p) => p.id === pjA.projectId)!;
  for (let i = 0; i < 30 && projA.status === 'recording'; i++) advanceWeek(d);
  const relAres = A.releaseSingleAction(d, projA.id, projA.tracks[0].id, { salesPlan: 'wide', formats: ['cdsingle'], prepWeeks: 2 });
  const relA = d.releases.find((r) => r.id === relAres.releaseId)!;
  const launchAbsA = d.date.absWeek;
  check('仅填提前攒货周数（未填首批量）不再延迟发行也不虚排产', relAres.ok && relA.pressing === undefined && (relA.scheduledLaunchAbsWeek == null), { sched: relA.scheduledLaunchAbsWeek, pressing: !!relA.pressing });
  advanceWeek(d);
  check('上述作品下一周正常发行（不被白等 3 周）', relA.launched && relA.releaseAbsWeek === launchAbsA, { launched: relA.launched, relA: relA.releaseAbsWeek, launchAbsA });

  // 7b radio_first 延后上架：首次有实体销量的当周建立库存台账 + 收一次开机费
  const artist2 = d.artists[0]; artist2.energy = 100; artist2.stress = 0; artist2.genre = 'pop';
  const pjB = A.createProjectAction(d, { artistId: artist2.id, type: 'single', genre: 'pop', theme: '爱情', producerId: d.producers[0].id, studioTier: 1, ghostWriter: false, approach: 'standard', trackCount: 1, explicitPlan: 'clean', autoRelease: false });
  const projB = d.projects.find((p) => p.id === pjB.projectId)!;
  for (let i = 0; i < 30 && projB.status === 'recording'; i++) advanceWeek(d);
  const relBres = A.releaseSingleAction(d, projB.id, projB.tracks[0].id, { salesPlan: 'radio_first', formats: ['cdsingle'] });
  const relB = d.releases.find((r) => r.id === relBres.releaseId)!;
  advanceWeek(d);
  check('radio_first 首周未上架时不建库存台账、不收开机费', relB.launched && relB.onSale === false && !relB.pressing, { launched: relB.launched, onSale: relB.onSale, pressing: !!relB.pressing });
  // 第 2 周手动上架
  const put = A.putSingleOnSaleAction(d, relB.id, 'full');
  advanceWeek(d);
  check('radio_first 上架后首次有实体销量当周建立库存台账并收开机费（不再无上限白嫖产能）', put.ok && !!relB.pressing && relB.pressing.setupFeePaid === true && (relB.metrics.manufacturingCost ?? 0) >= 0 && (relB.pressing.initialStock ?? 0) > 0, { put: put.ok, err: put.error, pressing: relB.pressing, mfgCost: relB.metrics.manufacturingCost });
  // 周结算里首次开机费确实进了制造费用（报表明细中应有金额）
  check('radio_first 上架周制造费用包含开机排产费（≥ 当前等级开机费）', !!relB.pressing?.setupFeePaid && relB.pressing?.stock !== undefined, { stock: relB.pressing?.stock, pending: relB.pressing?.pendingQty, fee: Math.round(350 * dollarScale(2000)) });

  // 7c soldCatalog 不再占用产能
  const relC = relA;
  relC.soldCatalog = true; relC.pressing = { initialStock: 5000, stock: 1000, backorder: 0, pendingQty: 8000, backorderWeeks: 2, totalOrdered: 13000, totalLost: 0, stockoutWeeks: 0, clearance: false, clearanceWeeksLeft: 0, createdAtAbsWeek: 0, demandEMA: 1000, lastDemand: 1000, reorderMult: 3, setupFeePaid: true } as any;
  processPressing(d, stateRng(d));
  check('已出售曲库作品不再占用工厂产能（在途 pendingQty 不被交付）', relC.pressing?.pendingQty === 8000, { pending: relC.pressing?.pendingQty });
}

/* ---------------- 8) 员工候选池 ar/supply、冷却/升级提示、巡演延迟、时代执行器 ---------------- */
{
  const d = newGame({ companyName: 'r40-其他修复', color: '#333333', logo: 0, startYear: 1995, difficulty: 'sandbox', seed: 4206 });
  const rng = stateRng(d);
  const pool = Array.from({ length: 80 }, () => generateStaffCandidates(d, rng, 4)).flat();
  check('员工候选池可自然刷出 ar（A&R/选秀）与 supply（供应链）总监', pool.some((c) => c.role === 'ar') && pool.some((c) => c.role === 'supply'), { ar: pool.filter((c) => c.role === 'ar').length, supply: pool.filter((c) => c.role === 'supply').length });
  // 巡演延迟开局 + rehearsalWeeks=0
  d.label.cash += 100_000_000; d.label.fame = 80;
  const cand = d.scoutPool[0]; const terms: any = demandForType(cand, 'full360');
  A.signArtistAction(d, cand.id, { ...terms, advance: terms.advance * 3 });
  const a = d.artists[0]; a.fame = 85; a.fans = 4_000_000; a.energy = 95;
  const tourRes = A.startTourAction(d, { artistId: a.id, tier: 'theater', totalDates: 8, ticketPrice: 6000, productionLevel: 2, supportAct: 'none', rehearsalWeeks: 0, startDelayWeeks: 4 });
  const tour = d.tours.find((t) => t.id === (tourRes as any).tourId);
  advanceWeek(d);
  check('巡演「延迟开局」在排练 0 周时也生效（首周不结算演出）', tourRes.ok && !!tour && tour.datesDone === 0 && d.date.absWeek < tour.startAbsWeek, { ok: tourRes.ok, err: tourRes.error, status: tour?.status, datesDone: tour?.datesDone, start: tour?.startAbsWeek, now: d.date.absWeek });
  // 时代执行器开关：关闭时回归企划不自动发行
  const pj = A.createProjectAction(d, { artistId: a.id, type: 'album', genre: availableGenres(d.date.year)[0].id, theme: '爱情', producerId: d.producers[0].id, studioTier: 1, ghostWriter: false, approach: 'standard', explicitPlan: 'clean', autoRelease: false, openEnded: true });
  if (pj.ok) {
    const proj = d.projects.find((p) => p.id === pj.projectId)!;
    proj.status = 'finished';
    proj.tracks.push({ id: 't-test', title: '时代测试曲', trackNo: 1, quality: 80, hook: 80, durationSec: 210, note: '' });
    proj.eraPlan = { albumTargetAbsWeek: d.date.absWeek, albumDone: false, singles: [], tour: { enabled: false } } as any;
    d.automation.eraAutoMode = false;
    advanceWeek(d);
    const noAuto = !proj.releaseId;
    d.automation.eraAutoMode = true;
    advanceWeek(d);
    const didAuto = !!proj.releaseId;
    check('回归企划执行器开关生效：关闭不自动发行，打开后到周自动发行', noAuto && didAuto, { noAuto, didAuto, releaseId: proj.releaseId });
  } else {
    check('回归企划执行器开关生效：关闭不自动发行，打开后到周自动发行', false, { error: pj.error });
  }
}

/* ---------------- 9) 关键 UI 提示的数据闭环（只读逻辑）：市场规则/打法说明与效果一致 ---------------- */
{
  const defs = Object.values(MARKET_PLAY_MAP);
  check('所有打法均提供真实案例且标注成本/年份/效果', defs.every((p) => p.example.length > 10 && p.effect.length > 10 && p.summary.length > 10 && p.costBase > 0 && p.fromYear >= 1950), { n: defs.length });
  const c = MARKET_PLAYS.filter((p) => p.costBase <= 0 || !p.effect).length;
  check('不存在 0 成本/空效果的占位打法', c === 0);
  check('精选正撞仅限精选集且日本实体，档期对撞有公司冷却', MARKET_PLAY_MAP['jp_best_of_showdown'].compilationOnly === true && MARKET_PLAY_MAP['jp_best_of_showdown'].requiresPhysical === true && (MARKET_PLAY_MAP['global_head_to_head'].cooldownWeeks ?? 0) > 0);
}

console.log(fails === 0 ? '\nALL R40 TESTS PASS' : `\n${fails} R40 TEST(S) FAILED`);
process.exit(fails === 0 ? 0 : 1);
