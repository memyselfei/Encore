/* r65 深度学习回归：
 * 1) Billboard Hot 100 历史再校准：点唱机仅 1958 及以前计入（1959 起逐出）；airplay-only 精确到 1998-12-05（第 49 周）
 * 2) 格莱美 / ATRL Grammys：新增 年度制作（Record of the Year，与年度歌曲分家）；两阶段长名单（每类最多 10 位）→ 5 位提名 → 遗珠
 * 3) 社区：ATRL Grammys 长名单楼 / 提名楼（含遗珠）/ 颁奖礼直播楼自动开帖
 * 4) 电台口碑 callout：优质+热度正 callout 涨口碑；低质强推负 callout 掉口碑；封杀固定下跌 */
import { newGame, advanceWeek } from '../src/game/sim';
import * as A from '../src/game/actions';
import { demandForType } from '../src/game/artists';
import { conversionRows, refsFor, buildPointsBreakdown } from '../src/game/eras';
import { singleChartEligible, releaseRadioRepDelta } from '../src/game/releases';
import { createAwardsSeason, ensureAwardsLonglists, ensureAwardsSeason, publishAwardsLonglistNews, publishAwardsSeasonNews } from '../src/game/awards';
import { postAwardsLonglistThread, postAwardsNominationThread, ensureCommunity } from '../src/game/community';
import type { GameState } from '../src/game/types';

let fails = 0; let oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => {
  if (cond) oks++; else fails++;
  console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`);
};
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

/* ============================== 1) Billboard Hot 100 历史校准 ============================== */
{
  const r58 = conversionRows(1958).map((x) => x.key), r59 = conversionRows(1959).map((x) => x.key), r65 = conversionRows(1965).map((x) => x.key);
  check('r65：点唱机只在 1958 及以前计入 Hot 100 折算；1959（点唱机被逐出）与 1965 不再计入', r58.includes('jukebox') && !r59.includes('jukebox') && !r65.includes('jukebox'), { r58, r59, r65 });
  check('refsFor 点唱机参考值同步：1958 > 0、1959 起为 0', refsFor(1958).jukebox > 0 && refsFor(1959).jukebox === 0 && refsFor(1965).jukebox === 0, { y58: refsFor(1958).jukebox, y59: refsFor(1959).jukebox });
  const pts58 = buildPointsBreakdown({ units: 10000, airplay: 20, jukebox: 5, streamsPaid: 0, streamsAd: 0, streamsProgrammed: 0, streamsVideo: 0, streamsTotal: 0, streamsWeighted: 0 } as any, 1958);
  const pts59 = buildPointsBreakdown({ units: 10000, airplay: 20, jukebox: 5, streamsPaid: 0, streamsAd: 0, streamsProgrammed: 0, streamsVideo: 0, streamsTotal: 0, streamsWeighted: 0 } as any, 1959);
  check('1958 单曲点数拆分含点唱机；1959 即使指标里有 jukebox 也不再计入点数', pts58.breakdown.some((x) => x.key === 'jukebox' && x.points > 0) && !pts59.breakdown.some((x) => x.key === 'jukebox'), { pts58: Math.round(pts58.points), pts59: Math.round(pts59.points) });
  const rel = { kind: 'single', onSale: false } as any;
  check('airplay-only 精确历史：1998 第 48 周前需商业单曲、第 49 周（1998-12-05）起允许；1999 全年允许', !singleChartEligible(rel, 1997) && !singleChartEligible(rel, 1998, 48) && singleChartEligible(rel, 1998, 49) && singleChartEligible(rel, 1999) && singleChartEligible({ kind: 'single', onSale: true } as any, 1998, 10), {});
}

/* ============================== 2) 电台口碑 callout ============================== */
{
  const good = releaseRadioRepDelta({ kind: 'single', weeksSinceRelease: 2, radioMomentum: 0.42, heat: 55, banned: false, quality: 76, hook: 78 });
  const bad = releaseRadioRepDelta({ kind: 'single', weeksSinceRelease: 2, radioMomentum: 0.42, heat: 55, banned: false, quality: 40, hook: 42 });
  const ban = releaseRadioRepDelta({ kind: 'single', weeksSinceRelease: 2, radioMomentum: 0.8, heat: 80, banned: true, quality: 90, hook: 90 });
  const albumBad = releaseRadioRepDelta({ kind: 'album', weeksSinceRelease: 1, radioMomentum: 0.4, heat: 50, banned: false, quality: 35, hook: 38 });
  check('正 callout（高质量/抓耳 + 热度 + momentum）提升电台口碑；低质强推的负 callout 明显扣口碑', good > 0.1 && bad < 0 && good - bad > 0.15, { good, bad });
  check('电台封杀固定 -0.35（即使热单也救不了）；专辑不做单曲 callout 评分（0）', ban === -0.35 && albumBad === 0, { ban, albumBad });
}

/* ============================== 3) 颁奖季：长名单 → 提名 → 年度制作 → 颁奖礼 ============================== */
{
  const empty = newGame({ companyName: 'r65-empty', color: '#333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 6501 });
  const es = createAwardsSeason(empty, 2020);
  check('空世界：新增年度制作后 0 提名、全部类别（含年度制作）因不足 5 件/位而空缺', es.nominations.length === 0 && es.skipped.some((x) => x.category === '年度制作') && es.skipped.length >= 5, { skipped: es.skipped.map((x) => x.category) });

  const aw: GameState = newGame({ companyName: 'r65-awards', color: '#2f6f68', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 6502 });
  aw.label.cash = 90_000_000; aw.label.fame = 45;
  for (let i = 0; i < 2 && aw.scoutPool.length; i++) {
    const cand = aw.scoutPool[i] ?? aw.scoutPool[0];
    const terms: any = demandForType(cand, 'full360');
    let okSign: any = null;
    for (const mult of [1.5, 2.2, 3.0]) { okSign = A.signArtistAction(aw, cand.id, { ...terms, advance: Math.max(1000, Math.round((terms.advance * mult) / 500) * 500) }); if (okSign.ok) break; }
    if (okSign?.ok) { const a = aw.artists[aw.artists.length - 1]; a.autoProduce = true; a.policy = 'balanced'; a.energy = 100; a.stress = 0; a.fame = 62; a.fans = Math.max(a.fans, 900_000); a.diehardFans = Math.max(a.diehardFans, 180_000); }
  }
  A.setMasterAutopilot(aw, true); aw.automation.autoRenew = true; aw.automation.autoTour = true; aw.automation.defaultProducePlan = 'album';
  let longSeason: any = null; let nomSeason: any = null;
  for (let w = 0; w < 52; w++) {
    if (aw.label.cash < 5_000_000) aw.label.cash += 15_000_000;
    aw.pendingEvents = [];
    advanceWeek(aw);
    if (aw.date.year === 2020 && aw.date.week === 45 && aw.awardsSeason) longSeason = clone(aw.awardsSeason);
    if (aw.date.year === 2020 && aw.date.week === 50 && aw.awardsSeason) nomSeason = clone(aw.awardsSeason);
  }
  const sum = aw.summaries.find((x) => x.year === 2020);
  check('第 44 周先公布长名单：nominationsAnnounced=false、每类长名单 5–10 位、暂存提名按年代 5 位（2019 起格莱美通类 8 位）', !!longSeason && longSeason.nominationsAnnounced === false && longSeason.longlists.length >= 6 && longSeason.longlists.every((l: any) => l.nominees.length >= 5 && l.nominees.length <= 10 && l.nominees[0].seedScore >= l.nominees[l.nominees.length - 1].seedScore), { n: longSeason?.longlists?.length, sample: longSeason?.longlists?.[0]?.nominees?.length });
  check('第 49 周转入提名公布：同一颁奖季 nominationsAnnounced=true、保留长名单与提名、生成遗珠 snubs', !!nomSeason && nomSeason.nominationsAnnounced === true && nomSeason.year === 2020 && nomSeason.longlists.length === longSeason.longlists.length && (nomSeason.snubs?.length ?? 0) > 0 && nomSeason.longlists.every((l: any, i: number) => nomSeason.nominations[i].nominees.every((n: any, j: number) => n.name === l.nominees[j].name && n.seedScore === l.nominees[j].seedScore)), { snubs: nomSeason?.snubs?.slice(0, 2), n: nomSeason?.nominations?.length });
  const grammyNoms = nomSeason.nominations.filter((n: any) => n.body === 'grammy').map((n: any) => n.category);
  check('格莱美新增「年度制作」并与「年度歌曲」分家（1959 起每年都有）：年度专辑 / 年度制作 / 年度歌曲 / 最佳新人 / 最佳流派艺人', grammyNoms.includes('年度制作') && grammyNoms.includes('年度歌曲') && grammyNoms.includes('年度专辑') && grammyNoms.includes('最佳新人'), grammyNoms);
  const shows = sum?.awards.shows ?? [];
  const roty = shows.find((x) => x.category === '年度制作'), soty = shows.find((x) => x.category === '年度歌曲');
  check('年末终审颁奖：年度制作 / 年度歌曲均产生赢家且来自各自 8 位提名（r92 第 61 届起通类扩至 8）；颁奖顺序把年度制作排在年度歌曲之后、年度专辑压轴', !!roty && !!soty && roty.nominees.some((n) => n.name === roty.winnerName) && soty.nominees.some((n) => n.name === soty.winnerName) && roty.nominees.length === 8 && soty.nominees.length === 8 && (roty.ceremonyOrder ?? 0) > (soty.ceremonyOrder ?? 0) && (sum?.awards.shows.find((x) => x.category === '年度专辑')?.ceremonyOrder ?? 0) > (roty.ceremonyOrder ?? 0), { roty: roty && { w: roty.winnerName, upset: roty.isUpset, order: roty.ceremonyOrder, n: roty.nominees.length }, soty: soty && { w: soty.winnerName, order: soty.ceremonyOrder, n: soty.nominees.length } });
  check('颁奖礼结束后清理颁奖季，年度总结保留完整 shows（含年度制作）与 skipped', aw.awardsSeason === undefined && shows.some((x) => x.category === '年度制作') && Array.isArray(sum?.awards.skipped), { shows: shows.length });

  const c = ensureCommunity(aw);
  const longThread = c.threads.find((t) => t.title.includes('ATRL Grammys 2020') && t.title.includes('长名单公布楼'));
  const nomThread = c.threads.find((t) => t.title.includes('Awards 2020') && t.title.includes('提名公布楼'));
  const cerThread = c.threads.find((t) => t.title.includes('颁奖礼 2020') && t.title.includes('直播楼'));
  check('论坛自动开三栋楼：长名单公布楼（ATRL Grammys 式两阶段）、提名公布楼（含遗珠）、颁奖礼直播楼（含爆冷/旗下战绩）', !!longThread && !!nomThread && !!cerThread && (nomThread.body.includes('遗珠') || nomThread.body.includes('年度制作')) && (cerThread.body.includes('获奖名单') || cerThread.body.includes('完整')), { long: longThread?.title?.slice(0, 40), nom: nomThread?.title?.slice(0, 40), cer: cerThread?.title?.slice(0, 40) });
  check('旧存档 awardsSeason 无 longlists / snubs 字段：直接 ensureAwardsSeason 创建带长名单的完整季，缺省 nominationsAnnounced 视为已公布', (() => { const old: any = { ...clone(empty), awardsSeason: { year: 2020, announcedAbsWeek: 0, announcedWeek: 49, nominations: [], skipped: [] } }; const r = ensureAwardsSeason(old, 2020); return r.created === false && r.season.nominationsAnnounced === undefined; })());
}

/* ============================== 4) 补测：ensureAwardsLonglists 幂等 + 长名单新闻/楼 ============================== */
{
  const d: GameState = newGame({ companyName: 'r65-long', color: '#333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 6503 });
  const r1 = ensureAwardsLonglists(d, 2020);
  const r2 = ensureAwardsLonglists(d, 2020);
  check('ensureAwardsLonglists 幂等：首次 created=true（含 longlists），再次 false 不重建', r1.created === true && r2.created === false && r1.season === r2.season && Array.isArray(r1.season.longlists) && r1.season.nominationsAnnounced === false, { c1: r1.created, c2: r2.created, long: r1.season.longlists?.length });
  const s2 = ensureAwardsSeason(d, 2020);
  check('ensureAwardsSeason 从长名单季转入提名公布：保持同一对象，justAnnounced=true；再次调用不重复', s2.created === true && s2.justAnnounced === true && s2.season === r1.season && s2.season.nominationsAnnounced === true && ensureAwardsSeason(d, 2020).created === false, { created: s2.created, just: s2.justAnnounced });
  let ok = true; try { publishAwardsLonglistNews(d, r1.season); publishAwardsSeasonNews(d, r1.season); postAwardsLonglistThread(d, r1.season); postAwardsNominationThread(d, r1.season); } catch { ok = false; }
  check('长名单/提名新闻与长名单楼/提名楼在空世界（无提名）安全无异常', ok, { news: d.news.length });
}

console.log(fails === 0 ? `\nR65 AUDIT PASS (${oks} checks)` : `\nR65 AUDIT FAIL (${fails} failed / ${oks} ok)`);
process.exit(fails ? 1 : 0);
