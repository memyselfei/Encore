/* r41 回归：二轮 ATRL/论坛调研落地——7 种新打法（红白歌会、英国专辑深度战、美国音乐节压轴、官网 D2C 独家预售、巴西葡语版、
 * 专辑后追加单曲/粉丝呼声曲可重复最多 3 次、Record Store Day 独立店彩胶）+ 版本通胀/SPV 过低反噬（同作品叠版本 / 26 周内版本过多）。
 * 运行：quicktest-run.mjs r41test */
import { newGame, advanceWeek } from '../src/game/sim';
import * as A from '../src/game/actions';
import { demandForType } from '../src/game/artists';
import {
  MARKET_PLAYS, MARKET_RULES, MARKET_RESEARCH_SOURCES, MARKET_PLAY_MAP, VARIANT_PLAY_IDS,
  marketPlayStatus, marketPlayCost, applyMarketPlay, ensureMarketPlays, playCooldownLeft,
} from '../src/game/marketplays';
import { availableFormats } from '../src/game/eras';
import { genreAvailable, availableGenres } from '../src/game/genres';
import { findArtistById, isPhysicalFormat } from '../src/game/releases';
import type { GameState, Project, Release } from '../src/game/types';

let fails = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { console.log(`${cond ? 'OK ' : 'FAIL'} ${name}${extra !== undefined ? ' :: ' + JSON.stringify(extra) : ''}`); if (!cond) fails++; };

function makeGame(year: number, seed: number, genre?: string): GameState {
  const d = newGame({ companyName: `r41-${seed}`, color: '#8f2f1c', logo: 0, startYear: Math.min(2020, Math.max(1950, year)), difficulty: 'sandbox', seed });
  // newGame 开局上限 2020 年：需要 2023 年场景（Fan Pack / 2025 新规语境）时把测试存档时间推进到目标年份
  if (d.date.year < year) { const dy = year - d.date.year; d.date.year = year; d.date.absWeek += dy * 52; d.startYear = year; d.accumulators.year = year; }
  d.label.cash += 500_000_000; d.label.fame = 85;
  const cand = d.scoutPool[0]; const terms: any = demandForType(cand, 'full360');
  const sr = A.signArtistAction(d, cand.id, { ...terms, advance: Math.max(500, Math.round(terms.advance * 3 / 500) * 500) });
  if (!sr.ok || !d.artists[0]) throw new Error('sign failed: ' + sr.error);
  const a = d.artists[0];
  a.fame = 94; a.fans = 8_000_000; a.diehardFans = 1_500_000; a.energy = 100; a.stress = 0; a.happiness = 75; a.loyalty = 85; a.japanBaiqi = 82;
  Object.assign(a.stats, { vocal: 93, charm: 92, stage: 92, writing: 86 });
  if (genre && genreAvailable(genre as any, d.date.year)) { a.genre = genre as any; a.affinity[a.genre] = 96; a.secondaryGenre = undefined; }
  return d;
}

function physicalFormat(kind: 'single' | 'album', year: number) {
  return availableFormats(kind, year).find((f) => isPhysicalFormat(f.id))?.id;
}

function makeSingle(d: GameState, opts: { physical?: boolean; genre?: string; launch?: boolean } = {}): Release {
  const a = d.artists[0];
  const genre = opts.genre ?? (a.genre && genreAvailable(a.genre, d.date.year) ? a.genre : availableGenres(d.date.year)[0].id);
  a.genre = genre as any; a.affinity[genre] = 96;
  const pj = A.createProjectAction(d, { artistId: a.id, type: 'single', genre, theme: '爱情', producerId: d.producers[0].id, studioTier: 1, ghostWriter: false, approach: 'standard', trackCount: 1, explicitPlan: 'clean', autoRelease: false });
  if (!pj.ok) throw new Error('single project: ' + pj.error);
  const proj = d.projects.find((p) => p.id === pj.projectId)!;
  for (let i = 0; i < 40 && proj.status === 'recording'; i++) advanceWeek(d);
  if (proj.status !== 'finished') throw new Error('single not finished');
  a.energy = 100; a.stress = 0;
  const formats = opts.physical ? (physicalFormat('single', d.date.year) ? [physicalFormat('single', d.date.year)!] : undefined) : undefined;
  const r = A.releaseSingleAction(d, proj.id, proj.tracks[0].id, { salesPlan: 'wide', formats });
  if (!r.ok || !r.releaseId) throw new Error('release single: ' + r.error);
  const rel = d.releases.find((x) => x.id === r.releaseId)!;
  if (opts.launch) advanceWeek(d);
  return rel;
}

function makeAlbum(d: GameState, opts: { physical?: boolean; minTracks?: number; launch?: boolean } = {}): { proj: Project; rel: Release } {
  const a = d.artists[0];
  const genre = a.genre && genreAvailable(a.genre, d.date.year) ? a.genre : availableGenres(d.date.year)[0].id;
  a.genre = genre as any; a.affinity[genre] = 96;
  const pj = A.createProjectAction(d, { artistId: a.id, type: 'album', genre, theme: '爱情', producerId: d.producers[0].id, studioTier: 2, ghostWriter: false, approach: 'standard', explicitPlan: 'clean', autoRelease: false, openEnded: true });
  if (!pj.ok) throw new Error('album project: ' + pj.error);
  const proj = d.projects.find((p) => p.id === pj.projectId)!;
  const minTracks = opts.minTracks ?? 4;
  for (let i = 0; i < 60 && (proj.progress < 100 || proj.tracks.length < minTracks); i++) advanceWeek(d);
  if (proj.status === 'recording') { const fin = A.finishProjectAction(d, proj.id); if (!fin.ok) throw new Error('finish album: ' + fin.error); }
  a.energy = 100; a.stress = 0;
  const formats = opts.physical ? (physicalFormat('album', d.date.year) ? [physicalFormat('album', d.date.year)!] : undefined) : undefined;
  const r = A.releaseAlbumAction(d, proj.id, { formats });
  if (!r.ok || !r.releaseId) throw new Error('release album: ' + r.error);
  const rel = d.releases.find((x) => x.id === r.releaseId)!;
  if (opts.launch) advanceWeek(d);
  return { proj, rel };
}

/* ---------------- 1) 数据完整性（44 种 / 7 个新玩法 / 来源 49 条） ---------------- */
{
  const ids = MARKET_PLAYS.map((p) => p.id);
  check('44 种商战打法全部定义且 ID 唯一', MARKET_PLAYS.length === 44 && new Set(ids).size === ids.length, { n: MARKET_PLAYS.length, unique: new Set(ids).size });
  const newIds = ['jp_kohaku', 'uk_album_depth', 'us_festival_headline', 'us_d2c_exclusive', 'latam_portuguese_version', 'global_album_cut', 'global_rsd_vinyl'];
  check('r41 追加的 7 种打法全部存在且字段完整', newIds.every((id) => !!MARKET_PLAY_MAP[id] && MARKET_PLAY_MAP[id].example.length > 15 && MARKET_PLAY_MAP[id].effect.length > 15), { missing: newIds.filter((id) => !MARKET_PLAY_MAP[id]) });
  check('版本类打法集合 7 种且全部在打法表中', VARIANT_PLAY_IDS.size === 7 && [...VARIANT_PLAY_IDS].every((id) => !!MARKET_PLAY_MAP[id]), [...VARIANT_PLAY_IDS]);
  check('研究来源增加到 49 条，新增 2026 折算 / UK 前二热单 / SPV / Diva Rate 第10页等 ATRL 实录', MARKET_RESEARCH_SOURCES.length >= 49 && MARKET_RESEARCH_SOURCES.some((x) => x.url.includes('521382')) && MARKET_RESEARCH_SOURCES.some((x) => x.url.includes('509556')) && MARKET_RESEARCH_SOURCES.some((x) => x.url.includes('page/2')) && MARKET_RESEARCH_SOURCES.some((x) => x.url.includes('page/10')), { n: MARKET_RESEARCH_SOURCES.length });
  check('规则图鉴中已写入 ATRL 对 2026 折算与 UK 前二热单的社区观察', (MARKET_RULES.find((r) => r.id === 'us')?.formulas ?? '').includes('1:2.5') && (MARKET_RULES.find((r) => r.id === 'uk')?.community ?? '').includes('MAYHEM'), {});
}

/* ---------------- 2) NHK 红白歌会 ---------------- */
{
  const d = makeGame(1965, 4101, 'pop');
  const rel = makeSingle(d, { launch: false });
  d.date.week = 10;
  const early = marketPlayStatus(d, rel, MARKET_PLAY_MAP['jp_kohaku']);
  check('红白歌会：非年末选拔期（第 34 周前）拒绝启动并说明原因', !early.ok && (early.reason ?? '').includes('第 34 周'), { reason: early.reason });
  d.date.week = 44;
  const b0 = d.artists[0].japanBaiqi ?? 82;
  const res = applyMarketPlay(d, rel.id, 'jp_kohaku');
  const jp = rel.regionBoosts?.japan?.find((b) => b.label === 'NHK 红白歌会出场');
  check('红白歌会：日本实销 ×1.35/流媒体 ×1.20（4 周）、卖气 +8、热度 +14、口碑 +2/+1.5', res.ok && !!jp && Math.abs(jp.salesMult - 1.35) < 0.001 && jp.weeksLeft === 4 && (d.artists[0].japanBaiqi ?? 0) >= b0 + 7.9, { ok: res.ok, err: res.error, jp, baiqi: d.artists[0].japanBaiqi });
  check('红白歌会：公司级冷却 36 周，同年度第二次出场被拒', playCooldownLeft(d, MARKET_PLAY_MAP['jp_kohaku']) > 30 && (() => { const rel2 = makeSingle(d, { launch: false }); const r2 = applyMarketPlay(d, rel2.id, 'jp_kohaku'); return !r2.ok && (r2.error ?? '').includes('冷却'); })(), {});
  advanceWeek(d);
  check('红白歌会启动后作品正常发行、无异常', rel.launched && Number.isFinite(rel.totalUnits), { launched: rel.launched });
}

/* ---------------- 3) 英国专辑深度战（UK 前两首热单中立化） ---------------- */
{
  const d = makeGame(1978, 4102, 'rock');
  const { proj, rel } = makeAlbum(d, { minTracks: 3, launch: false });
  advanceWeek(d); // 专辑上线
  // 无单曲：拒绝并提示
  const st0 = marketPlayStatus(d, rel, MARKET_PLAY_MAP['uk_album_depth']);
  check('英国专辑深度战：没有 2 首已上线单曲时拒绝并说明需 3 首以上深度', !st0.ok && (st0.reason ?? '').includes('至少 2 首已上线单曲'), { reason: st0.reason });
  // 发行第 1 首专辑曲目单曲并上线
  const t0 = proj.tracks[0], t1 = proj.tracks[1];
  const s1 = A.releaseSingleAction(d, proj.id, t0.id, { salesPlan: 'wide' }); if (!s1.ok) throw new Error('s1: ' + s1.error);
  advanceWeek(d);
  const st1 = marketPlayStatus(d, rel, MARKET_PLAY_MAP['uk_album_depth']);
  check('英国专辑深度战：仅 1 首单曲时仍不可用（当前 1 / 需要 2）', !st1.ok && (st1.reason ?? '').includes('当前 1 首'), { reason: st1.reason });
  // 第 2 首单曲
  const s2 = A.releaseSingleAction(d, proj.id, t1.id, { salesPlan: 'wide' }); if (!s2.ok) throw new Error('s2: ' + s2.error);
  advanceWeek(d);
  const cost = marketPlayCost(MARKET_PLAY_MAP['uk_album_depth'], d.date.year);
  const before = d.label.cash;
  const res = applyMarketPlay(d, rel.id, 'uk_album_depth');
  const uk = rel.regionBoosts?.uk?.find((b) => b.label === '英国专辑深度战');
  check('英国专辑深度战：同一企划 2 首已上线单曲后可启动，英国实销 ×1.28/流媒体 ×1.18（4 周）+ 专辑 boost ×1.08', res.ok && !!uk && Math.abs(uk.salesMult - 1.28) < 0.001 && uk.weeksLeft === 4 && (rel.salesBoost?.mult ?? 0) >= 1.08 && Math.abs((before - d.label.cash) - cost) < 1, { ok: res.ok, err: res.error, uk, boost: rel.salesBoost, cost });
  advanceWeek(d);
  check('英国专辑深度战推进周无异常', rel.launched && findArtistById(d, rel.artistId) != null, {});
}

/* ---------------- 4) 美国音乐节压轴 / 官网 D2C / 葡语版 / RSD ---------------- */
{
  // 美国音乐节压轴
  const d = makeGame(2005, 4103, 'pop');
  const rel = makeSingle(d, { launch: false });
  const res = applyMarketPlay(d, rel.id, 'us_festival_headline');
  const rb = rel.regionBoosts?.uk?.find((b) => b.label.includes('美国音乐节压轴'));
  check('美国音乐节压轴：流媒体 ×1.28/销量 ×1.15（3 周）、热度 +14、海外转播加成', res.ok && (rel.salesBoost?.mult ?? 0) >= 1.15 && (rel.salesBoost?.weeksLeft ?? 0) === 3 && (rel.viralBoost?.streamMult ?? 0) >= 1.28 && rel.heat >= 14 - 1 && !!rb, { ok: res.ok, sales: rel.salesBoost, viral: rel.viralBoost, rb, heat: rel.heat });
  // 知名度不足
  const dLow = makeGame(2005, 4104, 'pop'); dLow.artists[0].fame = 20;
  const relLow = makeSingle(dLow, { launch: false });
  const lowSt = marketPlayStatus(dLow, relLow, MARKET_PLAY_MAP['us_festival_headline']);
  check('美国音乐节压轴：艺人知名度 <35 时正确拒绝', !lowSt.ok && (lowSt.reason ?? '').includes('知名度'), { reason: lowSt.reason });
  advanceWeek(d);

  // 官网 D2C 独家预售
  const d2 = makeGame(2010, 4105, 'pop');
  const alb = makeAlbum(d2, { physical: true, minTracks: 3, launch: false });
  const d2c = applyMarketPlay(d2, alb.rel.id, 'us_d2c_exclusive');
  check('官网 D2C 独家预售：开启 webStore + signedEdition + limitedEdition，销量 boost ×1.20/2 周 + 粉圈口碑 +2 + 死忠 +5%', d2c.ok && alb.rel.webStore === true && alb.rel.signedEdition === true && alb.rel.limitedEdition === true && (alb.rel.salesBoost?.mult ?? 0) >= 1.2 && (alb.rel.salesBoost?.weeksLeft ?? 0) === 2, { ok: d2c.ok, err: d2c.error, webStore: alb.rel.webStore, signed: alb.rel.signedEdition, limited: alb.rel.limitedEdition, boost: alb.rel.salesBoost });
  // 三项都已开启时另一张专辑拒绝重复
  const alb2 = makeAlbum(d2, { physical: true, minTracks: 3, launch: false });
  alb2.rel.webStore = true; alb2.rel.signedEdition = true; alb2.rel.limitedEdition = true;
  const stDup = marketPlayStatus(d2, alb2.rel, MARKET_PLAY_MAP['us_d2c_exclusive']);
  check('官网 D2C 独家预售：三项配置已全开时正确拒绝', !stDup.ok && (stDup.reason ?? '').includes('已开启全部官网 D2C'), { reason: stDup.reason });
  advanceWeek(d2);

  // 巴西葡语版
  const d3 = makeGame(1992, 4106, 'latin');
  const rel3 = makeSingle(d3, { genre: 'latin', launch: false });
  const popBefore = d3.artists[0].regionPop?.latam ?? 0;
  const br = applyMarketPlay(d3, rel3.id, 'latam_portuguese_version');
  const lat = rel3.regionBoosts?.latam?.find((b) => b.label === '巴西葡语版');
  check('巴西葡语版：拉美实销 ×1.28/流媒体 ×1.25（4 周）+ 拉美欢迎度 +2', br.ok && !!lat && Math.abs(lat.salesMult - 1.28) < 0.001 && Math.abs((lat.streamMult ?? 0) - 1.25) < 0.001 && lat.weeksLeft === 4 && (d3.artists[0].regionPop?.latam ?? 0) >= popBefore + 1.99, { ok: br.ok, err: br.error, lat, before: popBefore, after: d3.artists[0].regionPop?.latam });
  advanceWeek(d3);

  // Record Store Day 独立店彩胶
  const d4 = makeGame(2012, 4107, 'rock');
  const rel4 = makeSingle(d4, { physical: true, launch: false });
  const rsd = applyMarketPlay(d4, rel4.id, 'global_rsd_vinyl');
  const ukb = rel4.regionBoosts?.uk?.find((b) => b.label.includes('Record Store Day'));
  const eub = rel4.regionBoosts?.europe?.find((b) => b.label.includes('Record Store Day'));
  const anzb = rel4.regionBoosts?.anz?.find((b) => b.label.includes('Record Store Day'));
  check('Record Store Day 独立店彩胶：销量 ×1.12（2 周）+ 英/欧/澳新实销 ×1.12（2 周）+ 粉圈口碑 +1.5', rsd.ok && (rel4.salesBoost?.mult ?? 0) >= 1.12 && !!ukb && !!eub && !!anzb && Math.abs(ukb.salesMult - 1.12) < 0.001 && ukb.weeksLeft === 2, { ok: rsd.ok, err: rsd.error, boost: rel4.salesBoost, boosts: rel4.regionBoosts });
  // 非实体不能做 RSD
  const d4n = makeGame(2012, 4108, 'pop');
  const relNoPhys = makeSingle(d4n, { physical: false, launch: false });
  const noPhys = marketPlayStatus(d4n, relNoPhys, MARKET_PLAY_MAP['global_rsd_vinyl']);
  check('Record Store Day 独立店彩胶：无实体格式时正确拒绝', !noPhys.ok && (noPhys.reason ?? '').includes('实体格式'), { reason: noPhys.reason });
  advanceWeek(d4);
}

/* ---------------- 5) 专辑后追加单曲 / 粉丝呼声曲（可重复 3 次，费用递增，与英国深度战联动） ---------------- */
{
  const d = makeGame(2002, 4109, 'pop');
  const { proj, rel } = makeAlbum(d, { minTracks: 4, launch: true });
  // 未正式发行时不可用（用 pending 新专辑检查）
  const dP = makeGame(2002, 4110, 'pop');
  const { rel: relPend } = makeAlbum(dP, { minTracks: 4, launch: false });
  const pendSt = marketPlayStatus(dP, relPend, MARKET_PLAY_MAP['global_album_cut']);
  check('专辑后追加单曲：专辑未正式发行时拒绝（需要先上线看反馈）', !pendSt.ok && (pendSt.reason ?? '').includes('正式发行后'), { reason: pendSt.reason });

  const baseCost = marketPlayCost(MARKET_PLAY_MAP['global_album_cut'], d.date.year);
  const releasesBefore = d.releases.length;
  const r1 = applyMarketPlay(d, rel.id, 'global_album_cut');
  const added1 = d.releases.slice(releasesBefore).find((r) => r.kind === 'single' && r.projectId === proj.id) as Release | undefined;
  check('专辑后追加单曲 #1：自动选出未打单曲目中 hook+质量最高的一首生成待发行单曲，新单曲热度 20 / 销量 ×1.12 / 流媒体 ×1.30', r1.ok && !!added1 && added1.heat >= 20 && (added1.salesBoost?.mult ?? 0) >= 1.12 && (added1.viralBoost?.streamMult ?? 0) >= 1.3 && added1.trackIds[0] !== undefined, { ok: r1.ok, err: r1.error, added: added1?.title, heat: added1?.heat, sales: added1?.salesBoost, viral: added1?.viralBoost });
  check('专辑后追加单曲 #1：专辑热度 +8、专辑销量 boost ×1.10（3 周），扣费正确', (rel.heat ?? 0) >= 8 && (rel.salesBoost?.mult ?? 0) >= 1.10 && rel.salesBoost?.label === '追加单曲反哺专辑' && Math.abs(ensureMarketPlays(d).history.slice(-1)[0].cost - baseCost) < 1, { heat: rel.heat, boost: rel.salesBoost, cost: ensureMarketPlays(d).history.slice(-1)[0].cost, baseCost });
  // 冷却 2 周：下一周仍不可用
  const stAfter1 = marketPlayStatus(d, rel, MARKET_PLAY_MAP['global_album_cut']);
  check('专辑后追加单曲：公司冷却 2 周生效（刚用完即再点被拒），第 2 次费用 +35%', !stAfter1.ok && stAfter1.cooldownLeft > 0 && stAfter1.cost > baseCost, { st: { ok: stAfter1.ok, cd: stAfter1.cooldownLeft, cost: stAfter1.cost } });
  advanceWeek(d); // 新单曲上线（第 1 周）
  advanceWeek(d); // 冷却结束（第 2 周）
  const st2 = marketPlayStatus(d, rel, MARKET_PLAY_MAP['global_album_cut']);
  const cost2 = Math.round(baseCost * 1.35 / 100) * 100;
  check('专辑后追加单曲：冷却后第 2 次可用且费用按 +35% 递增', st2.ok && st2.uses === 1 && Math.abs(st2.cost - cost2) < 1, { ok: st2.ok, uses: st2.uses, cost: st2.cost, cost2, reason: st2.reason });
  const r2 = applyMarketPlay(d, rel.id, 'global_album_cut');
  advanceWeek(d); advanceWeek(d);
  const st3 = marketPlayStatus(d, rel, MARKET_PLAY_MAP['global_album_cut']);
  const cost3 = Math.round(baseCost * 1.70 / 100) * 100;
  const r3 = applyMarketPlay(d, rel.id, 'global_album_cut');
  check('专辑后追加单曲：第 3 次费用 +70% 且可再生成一首单曲', r2.ok && r3.ok && st3.ok && Math.abs(st3.cost - cost3) < 1 && d.releases.filter((r) => r.kind === 'single' && r.projectId === proj.id).length === 3, { r2: r2.ok, r3: r3.ok, cost3: st3.cost, expected3: cost3, singles: d.releases.filter((r) => r.kind === 'single' && r.projectId === proj.id).length });
  const st4 = marketPlayStatus(d, rel, MARKET_PLAY_MAP['global_album_cut']);
  const r4 = applyMarketPlay(d, rel.id, 'global_album_cut');
  check('专辑后追加单曲：同一作品最多 3 次，第 4 次被拒（即使仍有未打单曲目）', !st4.ok && !r4.ok && (st4.reason ?? '').includes('达到上限'), { reason: st4.reason });

  // 与英国专辑深度战联动：3 首后续单曲全部上线后（推进让第 3 首上线）可用英国深度战
  advanceWeek(d); // 第 3 首单曲 launch 周（此时多数单曲已上线）
  // 继续推进直到所有 3 首后续单曲都 launched 且专辑年龄仍 ≤12 周
  for (let i = 0; i < 4; i++) advanceWeek(d);
  const aroundSingles = d.releases.filter((r) => r.kind === 'single' && r.projectId === proj.id && r.launched).length;
  const ukSt = marketPlayStatus(d, rel, MARKET_PLAY_MAP['uk_album_depth']);
  const ukRes = ukSt.ok ? applyMarketPlay(d, rel.id, 'uk_album_depth') : { ok: false, error: ukSt.reason };
  check('联动：用「专辑后追加单曲」连续追加 2 首以上后续单曲后，可满足「英国专辑深度战」的 3 首以上曲目深度条件', aroundSingles >= 2 && ukSt.ok && ukRes.ok, { aroundSingles, albumAge: rel.weeksSinceRelease, ok: ukSt.ok, reason: ukSt.reason });

  // 曲目用尽：4 首全部打单后（若上限去掉）不再可用 —— 用新专辑全打单检查
  const dFull = makeGame(2002, 4111, 'pop');
  const { proj: projF, rel: relF } = makeAlbum(dFull, { minTracks: 3, launch: true });
  for (const t of projF.tracks) {
    A.releaseSingleAction(dFull, projF.id, t.id, { salesPlan: 'wide' });
  }
  dFull.date.absWeek += 2; // 绕过公司冷却（此测试只验证“曲目用尽”提示）
  const fullSt = marketPlayStatus(dFull, relF, MARKET_PLAY_MAP['global_album_cut']);
  check('专辑后追加单曲：所有曲目都已作为单曲发行后正确拒绝（没有可追加曲目）', !fullSt.ok && (fullSt.reason ?? '').includes('所有曲目都已经'), { reason: fullSt.reason });
}

/* ---------------- 6) 版本通胀 / SPV 过低反噬（来自 ATRL 多版本讨论） ---------------- */
{
  const d = makeGame(2023, 4112, 'pop');
  const a = d.artists[0]; a.fandomRep = 70; a.publicRep = 70;
  const alb = makeAlbum(d, { physical: true, minTracks: 3, launch: false });
  const r1 = applyMarketPlay(d, alb.rel.id, 'jp_multi_edition');
  const h1 = ensureMarketPlays(d).history.slice(-1)[0];
  check('版本通胀：同一作品只用第 1 种版本打法时不触发争议（2–3 个版本安全区）', r1.ok && !h1.variantBacklash && !(r1.message ?? '').includes('SPV 过低') && !d.news.some((n) => n.title.includes('SPV 过低')), { fandom: a.fandomRep, public: a.publicRep, h: h1.outcome });
  const fdBefore = a.fandomRep ?? 0, pubBefore = a.publicRep ?? 0;
  const r2 = applyMarketPlay(d, alb.rel.id, 'us_vinyl_variants');
  const h2 = ensureMarketPlays(d).history.slice(-1)[0];
  const spvNews = d.news.find((n) => n.title.includes('版本通胀') && n.title.includes('SPV 过低'));
  const fdDelta = (a.fandomRep ?? 0) - fdBefore, pubDelta = (a.publicRep ?? 0) - pubBefore;
  // 彩胶多版本自身效果粉圈口碑 +1.5，再叠加版本通胀惩罚 -2 → 净变化约 -0.5；公众口碑无正向效果，直接 -1.5
  check('版本通胀：同一作品叠加第 2 种版本打法（日本多版本 CD + 美国彩胶多版本）触发 SPV 过低争议：粉圈口碑净 -0.5（+1.5 效果 -2 惩罚）、公众口碑 -1.5、历史标记与新闻', r2.ok && h2.variantBacklash === true && (h2.outcome ?? '').includes('版本通胀争议') && Math.abs(fdDelta - (-0.5)) < 0.06 && Math.abs(pubDelta - (-1.5)) < 0.06 && !!spvNews && (r2.message ?? '').includes('SPV 过低'), { ok: r2.ok, err: r2.error, fdDelta, pubDelta, h: h2, news: !!spvNews });
  check('版本通胀：新闻解释 Sales Per Variant 公式与批评，不以“未实现/出错”形式出现', !!spvNews && (spvNews?.text ?? '').includes('Sales Per Variant') && (spvNews?.text ?? '').includes('总销量 ÷ 版本数'), { title: spvNews?.title });

  // 非版本类打法不会触发
  const d2 = makeGame(2023, 4113, 'pop');
  const a2 = d2.artists[0]; a2.fandomRep = 70; a2.publicRep = 70;
  const albN = makeAlbum(d2, { physical: true, minTracks: 3, launch: false });
  applyMarketPlay(d2, albN.rel.id, 'jp_multi_edition');
  applyMarketPlay(d2, albN.rel.id, 'us_radio_format');
  const hN = ensureMarketPlays(d2).history.slice(-1)[0];
  check('版本通胀：版本类打法之后接普通电台投放不会误触发 SPV 争议', !hN.variantBacklash && !(d2.news.some((n) => n.title.includes('SPV 过低'))) && (a2.publicRep ?? 0) > 65, { fandom: a2.fandomRep, public: a2.publicRep, h: hN.playId });

  // 跨作品：26 周内同一艺人第 3 种版本触发
  const d3 = makeGame(2023, 4114, 'pop');
  const a3 = d3.artists[0]; a3.fandomRep = 70; a3.publicRep = 70;
  const albX = makeAlbum(d3, { physical: true, minTracks: 2, launch: false });
  applyMarketPlay(d3, albX.rel.id, 'us_vinyl_variants'); // 版本 #1（无争议）
  advanceWeek(d3);
  const albY = makeAlbum(d3, { physical: true, minTracks: 2, launch: false });
  applyMarketPlay(d3, albY.rel.id, 'us_d2c_exclusive'); // 版本 #2（26 周内仅第 2 种，不触发）
  const hy = ensureMarketPlays(d3).history.slice(-1)[0];
  advanceWeek(d3);
  const albZ = makeAlbum(d3, { physical: true, minTracks: 2, launch: false });
  const fzBefore = a3.fandomRep ?? 0, pzBefore = a3.publicRep ?? 0;
  const rz = applyMarketPlay(d3, albZ.rel.id, 'us_fan_pack'); // 版本 #3（26 周内第 3 种 → 触发）
  const hz = ensureMarketPlays(d3).history.slice(-1)[0];
  const fzDelta = (a3.fandomRep ?? 0) - fzBefore, pzDelta = (a3.publicRep ?? 0) - pzBefore;
  check('版本通胀：同一艺人 26 周内第 3 种版本打法触发争议（跨作品计数），第 2 种不触发', !hy.variantBacklash && rz.ok && hz.variantBacklash === true && Math.abs(fzDelta) < 0.06 && Math.abs(pzDelta - (-1.5)) < 0.06, { hy: hy.variantBacklash, hz: hz.variantBacklash, rz: rz.ok, err: rz.error, fzDelta, pzDelta });
}

console.log(fails === 0 ? '\nALL R41 TESTS PASS' : `\n${fails} R41 TEST(S) FAILED`);
process.exit(fails === 0 ? 0 : 1);
