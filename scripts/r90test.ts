/* r90 回归：Billboard Recurrent 周次级切换（1991 第 48 周 / 1992 第 14 周 / 2015 第 49 周 / 2025 第 45 周）·
 * Recurrent 歌曲重新打进 Top 50 可回榜（清 recurrent 标记），#51–100 不回榜 · 格莱美终审不再一家横扫 / 公关只作用于被公关的作品或艺人 */
import { newGame } from '../src/game/sim';
import type { AccumEntry, Artist, GameState, Release } from '../src/game/types';
import { computeWeeklyCharts, recurrentRuleFor } from '../src/game/charts';
import { emptyMetrics } from '../src/game/releases';
import { makeRng } from '../src/game/rng';
import { finalizeAwardsSeason } from '../src/game/awards';

let fails = 0, oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { if (cond) oks++; else fails++; console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`); };

/* 1) Recurrent 周次级时间线 */
{
  const r91early = recurrentRuleFor(1991, 10), r91late = recurrentRuleFor(1991, 48);
  const r92early = recurrentRuleFor(1992, 5), r92late = recurrentRuleFor(1992, 14);
  const r15early = recurrentRuleFor(2015, 10), r15late = recurrentRuleFor(2015, 49);
  const r25early = recurrentRuleFor(2025, 10), r25late = recurrentRuleFor(2025, 45);
  check('周次级时间线：1991 第 48 周前无 Recurrent；第 48 周起 20 周/#20；1992 年初 20 周/#40、第 14 周起 20 周/#50',
    r91early.ageWeeks === 9999 && r91late.ageWeeks === 20 && r91late.belowPos === 20 && r92early.ageWeeks === 20 && r92early.belowPos === 40 && r92late.belowPos === 50,
    { r91early: r91early.ageWeeks, r91late: r91late.belowPos, r92early: r92early.belowPos, r92late: r92late.belowPos });
  check('周次级时间线：2015 第 49 周起加入 52 周/#25；2025 第 45 周（2026 榜期首周）起才启用四档新规（此前仍是旧两档）',
    r15early.longWeeks === 9999 && r15late.longWeeks === 52 && r15late.longBelowPos === 25 && r25early.tiers == null && r25early.longWeeks === 52
    && r25late.tiers?.length === 4 && r25late.tiers[3].weeks === 78 && r25late.tiers[3].belowPos === 5,
    { r15early: r15early.longWeeks, r15late: [r15late.longWeeks, r15late.longBelowPos], r25early: [r25early.longWeeks, r25early.longBelowPos], r25late: r25late.tiers });
}

/* 2) Recurrent 歌曲回榜：只有重新打进 Top 50 才能回榜并清除 Recurrent；#51–100 拦截 */
function reentryCase(rivalPoints: number, playerPoints: number) {
  const s = newGame({ companyName: 'r90回榜', color: '#7c5cff', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 9001 });
  s.artists = [];
  const a = JSON.parse(JSON.stringify(s.scoutPool[0].artist)) as Artist;
  a.id = 'a_r90'; a.name = '回榜歌手'; a.genre = 'pop'; a.fame = 72; a.fans = 2_000_000; a.diehardFans = 200_000;
  a.history = Object.assign({}, a.history, { singlesReleased: 3, albumsReleased: 1, no1Singles: 1, top10Singles: 2 });
  s.artists.push(a);
  s.date.year = 2020; s.date.week = 30; s.date.absWeek = 29;
  const m = emptyMetrics();
  m.units = 30000; m.chartUnits = 30000; m.streamsTotal = 80_000_000; m.streamsPaid = 50_000_000; m.streamsAd = 30_000_000; m.streamsWeighted = 60_000_000;
  m.airplay = 80; m.points = playerPoints; m.equivalentUnits = playerPoints; m.revenue = 100000; m.profit = 40000;
  const rel = {
    id: 'rel_r90_ret', kind: 'single', title: '回榜测试单曲', artistId: a.id, projectId: '', trackIds: ['t1'], genre: 'pop', launched: true,
    releaseAbsWeek: 4, releaseYear: 2020, lastMetricsAbsWeek: 29, metrics: m, cover: { palette: 1, pattern: 1, font: 0, shape: 0 },
    formats: ['digital'], prices: {}, streaming: true, onSale: true, salesPlan: 'wide', campaign: { auto: false, levels: {} }, heat: 60,
    history: [], chartRun: [], recurrent: true, recurrentAbsWeek: 15, weeksOnChart: 19, weeksAtNo1: 0, peakSingle: 1, lastSinglePos: null,
    chartPoints: playerPoints, totalPoints: 1_000_000, totalUnits: 100000, totalRevenue: 500000, everTop10: true, totalStreams: 80_000_000,
    isHoliday: false, priceTier: 'standard', radioMomentum: 0.4, ai: undefined,
  } as unknown as Release;
  s.releases = [rel];
  // 只保留对手池作为榜单竞争对手：前 60 首一起按给定点数排在玩家前面，制造玩家 #61 的处境
  s.rivals.activeSingles = s.rivals.activeSingles.slice(0, 70);
  s.rivals.activeSingles.forEach((r, i) => { r.ended = false; r.points = i < 60 ? Math.max(1, rivalPoints - i * 500) : 1; r.weeksOnChart = 0; r.run = []; r.lastPos = null; r.peak = null; });
  s.rivals.activeAlbums = [];
  s.charts.lastSingles = [];
  s.charts.lastAlbums = [];
  s.charts.weeklyArchive = [];
  computeWeeklyCharts(s, makeRng(9001));
  const rows = s.charts.lastSingles;
  const mine = rows.find((r) => r.id === rel.id);
  return { mine, rel, rows, pos: mine?.pos ?? null };
}
{
  const blocked = reentryCase(1_000_000, 500_000);
  check('Recurrent 回榜门槛：在 #51–100 区间（这里 #61）即使点数够也不回榜，保持 recurrent=true 且不写入当周榜单',
    !blocked.mine && blocked.rel.recurrent === true && blocked.rel.lastSinglePos == null, { pos: blocked.pos, recurrent: blocked.rel.recurrent });
  const allowed = reentryCase(1_000_000, 5_000_000);
  check('Recurrent 回榜：重新打进 Top 50（这里 #1）可回榜，清除 recurrent 标记并恢复在榜周数 / 上周名次空（NEW）',
    !!allowed.mine && allowed.mine.pos === 1 && allowed.rel.recurrent === false && allowed.rel.weeksOnChart === 20 && allowed.mine.weeks === 20 && allowed.mine.lastPos == null,
    { pos: allowed.pos, recurrent: allowed.rel.recurrent, weeks: allowed.rel.weeksOnChart });
}

/* 3) 格莱美终审：强 player（五项通类全拿 75 分）不再稳横扫；同届分票/疲劳 + 噪声让爆冷成为常态 */
{
  const year = 2025;
  let totalWins = 0, sweeps = 0, zeroWins = 0;
  const N = 80;
  for (let seed = 1; seed <= N; seed++) {
    const s = newGame({ companyName: 'grammy-r90', color: '#333333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed });
    s.date.year = year;
    const mkNom = (name: string, isPlayer: boolean, seedScore: number, acclaim: number) => ({
      name, artistName: name, labelName: isPlayer ? '玩家厂牌' : '对手厂牌', labelId: isPlayer ? 'PLAYER' : 'RIVAL',
      isPlayer, seedScore, acclaim, fanScore: 70, peak: 1, weeks: 24, note: '',
    });
    const cats = ['年度专辑', '年度制作', '年度歌曲', '最佳新人', '最佳流行艺人'];
    s.awardsSeason = {
      year, announcedAbsWeek: s.date.absWeek, announcedWeek: 49, nominationsAnnounced: true, longlists: [], snubs: [], skipped: [],
      nominations: cats.map((cat, k) => ({
        id: `nom_g_${k}`, body: 'grammy', bodyName: '格莱美大奖', category: cat, winnerKind: 'album', nomineeKind: 'album', eligibilityNote: '', eligibleCount: 12,
        nominees: [
          mkNom(`Player Hit ${k}`, true, 75, 75),
          mkNom('Rival A', false, 74, 74), mkNom('Rival B', false, 73.5, 73.5), mkNom('Rival C', false, 72, 73), mkNom('Rival D', false, 71, 72),
        ],
      })),
    } as any;
    const out = finalizeAwardsSeason(s, year);
    const g = out.shows.filter((x) => x.body === 'grammy');
    const wins = g.filter((x) => x.isPlayer).length;
    totalWins += wins;
    if (wins === g.length && g.length > 0) sweeps++;
    if (wins === 0) zeroWins++;
  }
  const avg = totalWins / N;
  check('格莱美终审更写实：五项全提名的强 player 平均获奖 1.2–3.3 项、全横扫率 < 45%、也有颗粒无收的年份（分票/疲劳 + 学院口碑权重 + 噪声）',
    avg >= 1.2 && avg <= 3.3 && sweeps / N < 0.45 && zeroWins >= 1, { avg: Math.round(avg * 100) / 100, sweeps, zeroWins, N });
}

console.log(`\n==== r90 结果：${oks} PASS / ${fails} FAIL ====`);
if (fails > 0) process.exit(1);
