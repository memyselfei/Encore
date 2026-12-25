/* r58 回归：
 * 1) 写实粉丝增长：addFans 不再双重计算倍率；体量饱和与负向衰减正常
 * 2) 发行周粉丝增长公式（releaseWeeklyFanRate）：未上榜微增、上榜/高位才涨粉，单周硬上限 3.5%
 * 3) 新人发行实测：普通宣传 + 未上榜单曲不再指数级滚粉 / 不会「突然爆红」
 * 4) 巡演 / 商务通告 / 宣传涨粉收敛与知名度递减、空窗期人气退热（r91 更新预期）
 * 5) 乐坛地位：「爆红」需真实热作或话题支撑；稳固一线艺人在专辑空档期不掉回「小有名气」；「过气」有合理空窗期
 * 6) CD 专辑写实定价：标准单碟各年代区间、多碟套装 ×1.28/碟、CD+DVD 特典价、数字单曲 99 美分→1.29
 * 7) 引擎集成：超长专辑自动 2CD 默认价 ≤ $22（不是 $25+）、定价预测师提示倍数
 * 8) 旧存档兼容：缺 statusId / peakTier / bankLoan 等可选字段仍可安全结算与判定 */
import { newGame, advanceWeek } from '../src/game/sim';
import {
  createProjectAction, releaseSingleAction, releaseAlbumAction, setMasterAutopilot, signArtistAction,
} from '../src/game/actions';
import { addFans, demandForType } from '../src/game/artists';
import {
  releaseWeeklyFanRate, suggestedUnitPrice, physicalPriceMult, physicalCostMult, discTierForDuration,
} from '../src/game/releases';
import { formatPrice, FORMAT_MAP } from '../src/game/eras';
import { priceAdvisor } from '../src/game/forecast';
import { computeArtistStatus } from '../src/game/status';
import type { Artist, GameState, Release } from '../src/game/types';

let fails = 0; let oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => {
  if (cond) oks++; else fails++;
  console.log(`${cond ? 'OK ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`);
};
const near = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) < eps;
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

function baseWorld(seed: number, startYear = 1998, difficulty: 'sandbox' | 'normal' | 'hard' | 'easy' = 'sandbox') {
  return newGame({ companyName: 'r58', color: '#333333', logo: 0, startYear, difficulty, seed });
}
function addArtist(d: GameState, patch: Partial<Artist> = {}, id = 'a_r58'): Artist {
  const a = clone(d.scoutPool[0].artist);
  a.id = id; a.name = '测试歌手_' + id; a.traits = []; a.conditions = []; a.energy = 90; a.stress = 10; a.happiness = 65; a.fatigue = 0; a.creativity = 60;
  a.fame = 16; a.fans = 12_000; a.diehardFans = 2_000; a.publicRep = 58; a.fandomRep = 58; a.buzz = 18; a.policy = 'balanced'; a.assignment = 'rest'; a.agentId = null; a.autoProduce = false;
  a.tourId = null; a.booking = null; a.promoCycle = null; a.training = null; a.rehab = null; a.reinvention = null; a.mediaPenaltyWeeks = 0;
  a.contract = { ...a.contract, type: 'full360', startYear: d.date.year, endAbsWeek: d.date.absWeek + 52 * 6, advance: 0, royalty: 0.15, publishingShare: 0.5, bookingShare: 0.25, recouped: 0, albumsRequired: 0, albumsDelivered: 0, albumDeliveryReleaseIds: [] } as any;
  Object.assign(a, patch);
  d.artists.push(a);
  return d.artists[d.artists.length - 1];
}
function fakeRelease(d: GameState, artistId: string, over: Partial<Release> = {}): Release {
  const r = {
    id: 'rel_fake_' + Math.random().toString(36).slice(2, 8), artistId, projectId: '', trackIds: [], title: '测试作品', genre: 'pop', kind: 'single',
    formats: ['digitalSingle'], prices: {}, streaming: true, onSale: true, salesPlan: 'wide', releaseAbsWeek: d.date.absWeek - 10, releaseYear: d.date.year, weeksSinceRelease: 10,
    heat: 20, radioMomentum: 0.1, campaign: { auto: false, levels: {} }, metrics: {}, launchMetrics: {}, history: [], launched: true, cover: { palette: 0, pattern: 0, font: 0, shape: 0 },
    review: { mediaScore: 65, userScore: 7, quote: '', outlet: '', mediaLabel: '', userLabel: '' }, explicitLevel: 'clean', ...over,
  } as unknown as Release;
  d.releases.push(r);
  return r;
}

/* ============================== 1) addFans 修复 ============================== */
{
  const mk = (fans: number, die: number) => ({ fans, diehardFans: die, publicRep: 55, fandomRep: 55 } as Artist);
  const a = mk(1_000_000, 200_000);
  addFans(a, 1.2, 0, 0);
  const gain20 = (a.fans - 1_000_000) / 1_000_000;
  check('addFans 1.2 倍不再双重计算（普通档位受软天花板约束，实际净增约 9%–16%；旧实现约 +32%）', gain20 > 0.09 && gain20 < 0.16, { gainPct: +(gain20 * 100).toFixed(2), fans: a.fans });
  const b = mk(1_000_000, 200_000);
  addFans(b, 1.05, 0, 0);
  const gain5 = (b.fans - 1_000_000) / 1_000_000;
  check('addFans 1.05 倍净增约 2%–4.5%（旧实现约 +8%+）', gain5 > 0.02 && gain5 < 0.045, { gainPct: +(gain5 * 100).toFixed(2), fans: b.fans });
  const c = mk(1_000_000, 200_000);
  addFans(c, 1.05, 0, 0);
  check('addFans 正倍率保持正增长、死忠不减少', c.fans > 1_000_000 && c.diehardFans >= 200_000, { fans: c.fans, die: c.diehardFans });
  const e = mk(1_000_000, 200_000);
  addFans(e, 0.9, 0, 0);
  check('addFans 负向倍率仍会掉粉（0.9 倍 → 约 -10% 至 -14%，路人按倍率萎缩 + 口碑护主决定死忠损失）', e.fans < 900_000 && e.fans > 830_000, { fans: e.fans, die: e.diehardFans, pct: +((e.fans / 1_000_000 - 1) * 100).toFixed(1) });
  const f = mk(59_800_000, 15_000_000);
  addFans(f, 1.4, 0.2, 0);
  check('addFans 体量饱和：接近 6000 万时正向增长趋近 0 且绝不超过上限', f.fans <= 60_000_000 && f.fans - 59_800_000 < 300_000, { delta: f.fans - 59_800_000, fans: f.fans });
}

/* ============================== 2) releaseWeeklyFanRate ============================== */
{
  const r0 = releaseWeeklyFanRate({ fansPct: 0, heat: 30, chartPos: null });
  const rCamp = releaseWeeklyFanRate({ fansPct: 0.047, inCycle: true, heat: 55, chartPos: null });
  const rTop10 = releaseWeeklyFanRate({ fansPct: 0.047, inCycle: true, heat: 70, chartPos: 8 });
  const rNo1 = releaseWeeklyFanRate({ fansPct: 0.08, inCycle: true, heat: 95, chartPos: 1 });
  const rAbsurd = releaseWeeklyFanRate({ fansPct: 99, inCycle: true, heat: 150, chartPos: 1 });
  check('r64：未投宣传、未上榜且热度低迷的发行周不再保底涨粉（直接掉粉）', r0 <= 0 && r0 > -0.002, { r0 });
  check('普通宣传 + 未上榜：周涨粉率 < 0.6%（不再每周 +8%–20%）', rCamp > 0 && rCamp < 0.006, { rCamp });
  check('宣传 + Top 10：周涨粉率明显更高但 < 2.5%', rTop10 > rCamp * 1.8 && rTop10 < 0.025, { rTop10, rCamp });
  check('冠军 + 满配宣传：封顶 ≤ 3%/周', rNo1 > 0.02 && rNo1 <= 0.03 && near(rAbsurd, 0.03), { rNo1, rAbsurd });
  const rHoliday = releaseWeeklyFanRate({ fansPct: 0.047, inCycle: true, heat: 70, chartPos: 8, isHoliday: true });
  check('节日季单曲的涨粉效率打折（×0.7）', rHoliday < rTop10, { rHoliday, rTop10 });
  const rDepressed = releaseWeeklyFanRate({ fansPct: 0.047, inCycle: true, heat: 70, chartPos: 8, fanGrowthMod: 0.85 });
  const rLegend = releaseWeeklyFanRate({ fansPct: 0.047, inCycle: true, heat: 70, chartPos: 8, fanGrowthMod: 1.15 });
  check('状态修正仍生效：重获新生/传奇 > 正常 > 抑郁', rLegend > rTop10 && rTop10 > rDepressed, { rLegend, rTop10, rDepressed });
  check('榜首热度与位置固定：公式输出完全确定、无随机', near(releaseWeeklyFanRate({ fansPct: 0.047, inCycle: true, heat: 70, chartPos: 8 }), rTop10));
}

/* ============================== 3) 新人发行实测（不再突然爆红） ============================== */
{
  const d = baseWorld(5801, 2000);
  d.label.cash = 8_000_000; d.label.fame = 20;
  const a = addArtist(d, { fame: 16, fans: 12_000, diehardFans: 2_000, states: undefined } as any);
  const pr = createProjectAction(d, {
    artistId: a.id, type: 'single', genre: a.genre, theme: a.prefs?.themes?.[0] ?? '爱情', producerId: d.producers[0].id,
    studioTier: 1, ghostWriter: false, approach: 'standard', trackCount: 1, explicitPlan: 'clean', autoRelease: false,
  } as any);
  check('新人单曲企划创建成功', pr.ok && !!pr.projectId, pr.error);
  for (let i = 0; i < 8 && d.projects.find((p) => p.id === pr.projectId)?.status === 'recording'; i++) advanceWeek(d);
  const proj = d.projects.find((p) => p.id === pr.projectId)!;
  setMasterAutopilot(d, true);
  d.automation.weeklyPromoBudget = Math.round(45000 * 0.665);
  d.automation.autoRenew = false;
  const rs = releaseSingleAction(d, proj.id, proj.tracks[0].id, { salesPlan: 'wide', streaming: true, formats: ['cdsingle', 'digitalSingle'], campaignAuto: true } as any);
  check('新人单曲发行方案创建成功', rs.ok, rs.error);
  let maxWeeklyPct = 0; let prevFans = d.artists.find((x) => x.id === a.id)?.fans ?? a.fans;
  for (let w = 0; w < 14; w++) {
    advanceWeek(d);
    const cur = [...d.artists, ...d.alumni].find((x) => x.id === a.id);
    if (!cur) break;
    maxWeeklyPct = Math.max(maxWeeklyPct, (cur.fans / prevFans - 1) * 100);
    prevFans = cur.fans;
  }
  const art = [...d.artists, ...d.alumni].find((x) => x.id === a.id)!;
  const rel = d.releases.find((r) => r.projectId === proj.id);
  check(`新人发一张未上榜单曲 14 周后不会翻倍暴涨（12,000 → ${Math.round(art.fans)}，r64：未上榜弱作不再上涨，落在 8,000–20,000）`, art.fans < 20_000 && art.fans >= 8_000, { fans: Math.round(art.fans), x: +(art.fans / 12_000).toFixed(2), peak: rel?.peakSingle ?? null });
  check('新人单周涨幅受控（最高 < 6%，旧版常见 +15%–35%/周）', maxWeeklyPct < 6, { maxWeeklyPct: +maxWeeklyPct.toFixed(2) });
  check('新人知名度不会因一轮普通宣传飙升（< 22）', art.fame < 22, { fame: +art.fame.toFixed(1) });
  check('新人未被误标为「爆红」', computeArtistStatus(d, art) !== 'breakout' && computeArtistStatus(d, art) !== 'superstar', { status: computeArtistStatus(d, art) });
}

/* ============================== 4) 巡演 / 通告 / 知名度回落 ============================== */
{
  // 商务通告：新人 vs 巨星同样通告的知名度增量不同（越高越难涨）
  const runBooking = (fame: number) => {
    const d = baseWorld(5811, 2000);
    d.label.cash = 5_000_000;
    const a = addArtist(d, { fame, fans: 1_500_000, diehardFans: 300_000, policy: 'manual', assignment: 'rest', peakTier: 3 });
    a.statusId = 'superstar'; // 隔离「地位晋升 +0.8 知名度」，只观察通告本身的增量
    a.booking = { offerId: 'bk_r58', type: '综艺', icon: '📺', title: '测试综艺', weeksLeft: 3, totalWeeks: 3, weeklyFee: 100_000, energyPerWeek: 0, stressPerWeek: 0, famePerWeek: 0.12, fansPctPerWeek: 0.005 };
    const f0 = a.fame, fans0 = a.fans;
    advanceWeek(d);
    return { dfame: a.fame - f0, fansPct: (a.fans / fans0 - 1) * 100 };
  };
  const low = runBooking(25), high = runBooking(85);
  // r91：知名度改为「人气退热」模型——85 知名度巨星在没有新作 / 演出的空窗期，即使接通告也会按缺口向基本盘回落（每周约 −1）；25 知名度新人通告仍能涨知名度且缓慢向均衡值回升
  check('商务通告知名度：25 知名度新人小幅上升（通告 + 渐近基本盘），85 知名度空窗巨星同期按人气退热回落（净值约 −1.0，远低于新人）', low.dfame > 0.08 && low.dfame < 0.18 && high.dfame < -0.8 && high.dfame > -1.3 && low.dfame - high.dfame > 0.9, { low, high });
  check('商务通告每周涨粉收敛（新人约 0.2%–0.75%/周；巨星叠加无新作衰减，仍远低于旧版综艺 1.1%–1.2%/周）', low.fansPct > 0.05 && low.fansPct < 0.75 && high.fansPct < 0.75, { low, high });

  // r91：一整年无新作 / 无演出：知名度像作品热度一样向「基本盘」退热（26 周约 −15，不再是旧 r58 的 −1.3；也不会一年掉光，仍高于基本盘）
  const d = baseWorld(5812, 2000);
  const a = addArtist(d, { fame: 70, fans: 3_000_000, diehardFans: 600_000, policy: 'rest', assignment: 'rest', peakTier: 3 });
  a.statusId = 'superstar';
  const f0 = a.fame;
  for (let i = 0; i < 26; i++) advanceWeek(d);
  check('没有新作 / 演出 / 通告的空窗期：知名度按人气退热明显回落（26 周约 −15，远高于基本盘 ~32，不会一年掉光）', a.fame < f0 - 10 && a.fame > f0 - 22 && a.fame > 40, { before: +f0.toFixed(2), after: +a.fame.toFixed(2) });
}

/* ============================== 5) 乐坛地位 ============================== */
{
  const d = baseWorld(5821, 2000);
  const star = addArtist(d, { fame: 90, fans: 20_000_000, diehardFans: 2_000_000, peakTier: 3, buzz: 5, joinedYear: 1992 }, 'a_star');
  // 两年没有新作（旧版会掉回「小有名气」/「爆红」）
  fakeRelease(d, star.id, { kind: 'album', releaseAbsWeek: d.date.absWeek - 100, releaseYear: d.date.year - 2 });
  check('稳固一线巨星：两年专辑空档期仍为「一线巨星」而非「小有名气」', computeArtistStatus(d, star) === 'superstar', { got: computeArtistStatus(d, star), fame: star.fame, fans: star.fans });

  const veteran = clone(star); veteran.id = 'a_vet'; veteran.fame = 88; veteran.fans = 16_000_000; veteran.diehardFans = 1_500_000; veteran.peakTier = 3; veteran.buzz = 5; veteran.fatigue = 0;
  fakeRelease(d, veteran.id, { kind: 'album', releaseAbsWeek: d.date.absWeek - 120, releaseYear: d.date.year - 3 });
  check('空档 120 周（仍在大牌 260 周宽容期内）：保持「一线巨星」', computeArtistStatus(d, veteran) === 'superstar', { got: computeArtistStatus(d, veteran) });

  const faded = clone(star); faded.id = 'a_faded'; faded.fame = 82; faded.fans = 9_000_000; faded.diehardFans = 900_000; faded.peakTier = 3; faded.buzz = 5; faded.fatigue = 0;
  fakeRelease(d, faded.id, { kind: 'album', releaseAbsWeek: d.date.absWeek - 300, releaseYear: d.date.year - 6 });
  check('空档超过 5 年且话题低迷：大牌也会被媒体唱衰为「过气」', computeArtistStatus(d, faded) === 'past', { got: computeArtistStatus(d, faded) });

  const minor = addArtist(d, { fame: 52, fans: 800_000, diehardFans: 120_000, peakTier: 2, buzz: 8, joinedYear: 1995 }, 'a_minor');
  fakeRelease(d, minor.id, { kind: 'album', releaseAbsWeek: d.date.absWeek - 150, releaseYear: d.date.year - 3 });
  check('普通红人空档 150 周、话题低迷：会成为「过气」', computeArtistStatus(d, minor) === 'past', { got: computeArtistStatus(d, minor) });

  const rookie = addArtist(d, { fame: 18, fans: 15_000, diehardFans: 2_000, peakTier: 0, buzz: 12, joinedYear: d.date.year, growth: 60, age: 22 }, 'a_rookie');
  check('无热作的新人：不是「爆红」', computeArtistStatus(d, rookie) !== 'breakout' && computeArtistStatus(d, rookie) !== 'superstar', { got: computeArtistStatus(d, rookie) });

  const hitRookie = clone(rookie); hitRookie.id = 'a_hitrookie'; hitRookie.fame = 30; hitRookie.fans = 80_000; hitRookie.diehardFans = 15_000;
  fakeRelease(d, hitRookie.id, { kind: 'single', peakSingle: 6, releaseAbsWeek: d.date.absWeek - 8, releaseYear: d.date.year });
  check('新人首单真正打进 Hot 100 Top 10：可以晋升「爆红」', computeArtistStatus(d, hitRookie) === 'breakout', { got: computeArtistStatus(d, hitRookie) });
}

/* ============================== 6) CD 专辑写实定价 ============================== */
{
  const years = [1983, 1990, 1995, 1998, 2000, 2005, 2010, 2012, 2018, 2020, 2025, 2030];
  const rows = years.map((y) => ({ y, one: suggestedUnitPrice('cdAlbum', y, 1), two: suggestedUnitPrice('cdAlbum', y, 2), three: suggestedUnitPrice('cdAlbum', y, 3), four: suggestedUnitPrice('cdAlbum', y, 4), cdvd: y <= 2022 ? suggestedUnitPrice('cdvd', y, 1) : 0 }));
  check('标准单碟 CD 专辑：各年代建议零售价在 $11.9–$16.1（无 $25 单张 CD）', rows.every((r) => r.one >= 11.9 && r.one <= 16.1), rows.map((r) => `${r.y}:$${r.one}`).join(' '));
  check('2CD 套装：各年代 ≤ $21.0（1998 约 $20.45、2025 约 $17.89）', rows.every((r) => r.two <= 21.0) && near(rows.find((r) => r.y === 1998)!.two, 20.45, 0.011) && near(rows.find((r) => r.y === 2025)!.two, 17.89, 0.011), rows.map((r) => `${r.y}:$${r.two}`).join(' '));
  check('3CD 套装：1998 约 $24.93、2025 约 $21.81（均 ≤ $25.5）', rows.every((r) => r.three <= 25.5) && near(rows.find((r) => r.y === 1998)!.three, 24.93, 0.011) && near(rows.find((r) => r.y === 2025)!.three, 21.81, 0.011), rows.map((r) => `${r.y}:$${r.three}`).join(' '));
  check('4CD 套装：1998 约 $29.40、2025 约 $25.73（多碟套装按倍数计价）', rows.find((r) => r.y === 1998)!.four > 29 && rows.find((r) => r.y === 2025)!.four < 26.2, rows.map((r) => `${r.y}:$${r.four}`).join(' '));
  check('CD+DVD 双碟特典版：各年代 $19.9–$23.0（明确区别于单碟 CD）', rows.filter((r) => r.y <= 2022 && r.y >= 2003).every((r) => r.cdvd >= 19.9 && r.cdvd <= 23.0), rows.filter((r) => r.y <= 2022 && r.y >= 2003).map((r) => `${r.y}:$${r.cdvd}`).join(' '));
  check('多碟价格倍数：×1.28 / ×1.56 / ×1.84，成本倍数 ×1.55 / ×2.10 / ×2.65', near(physicalPriceMult(2), 1.28) && near(physicalPriceMult(3), 1.56) && near(physicalPriceMult(4), 1.84) && near(physicalCostMult(2), 1.55) && near(physicalCostMult(3), 2.10) && near(physicalCostMult(4), 2.65), { p: [physicalPriceMult(2), physicalPriceMult(3), physicalPriceMult(4)], c: [physicalCostMult(2), physicalCostMult(3), physicalCostMult(4)] });
  check('格式更名：cdAlbum =「CD 专辑（标准单碟）」，cdvd =「CD+DVD 双碟特典版」', FORMAT_MAP.cdAlbum.name.includes('标准单碟') && !FORMAT_MAP.cdAlbum.name.includes('收藏') && FORMAT_MAP.cdvd.name.includes('双碟特典'), { cd: FORMAT_MAP.cdAlbum.name, cdvd: FORMAT_MAP.cdvd.name });
  check('数字单曲：2004–2008 为 99 美分，2010 年后为 $1.29', formatPrice('digitalSingle', 2004) === 0.99 && formatPrice('digitalSingle', 2008) === 0.99 && formatPrice('digitalSingle', 2010) === 1.29 && formatPrice('digitalSingle', 2020) === 1.29, [2004, 2008, 2010, 2020].map((y) => formatPrice('digitalSingle', y)));
  const adv = priceAdvisor('album', ['cdAlbum'], { cdAlbum: 20.45 }, { cdAlbum: 20.45 }, 1998, 2);
  check('定价预测师对 2CD 明确说明「单碟价 ×1.28」而非笼统「多碟加价」', adv.advice.some((x) => x.includes('单碟价 ×1.28')), adv.advice);
}

/* ============================== 7) 引擎集成：超长专辑自动 2CD 默认价 < $22 ============================== */
{
  const d = baseWorld(5831, 1998);
  d.label.cash = 20_000_000;
  const a = addArtist(d, { fame: 60, fans: 1_500_000, diehardFans: 300_000, policy: 'manual', assignment: 'rest' });
  const mkAlbum = (durSec: number, trackCount: number) => {
    const pr = createProjectAction(d, {
      artistId: a.id, type: 'album', genre: a.genre, theme: a.prefs?.themes?.[0] ?? '爱情', producerId: d.producers[0].id,
      studioTier: 1, ghostWriter: false, approach: 'standard', trackCount, explicitPlan: 'clean', autoRelease: false,
    } as any);
    const proj = d.projects.find((p) => p.id === pr.projectId)!;
    proj.status = 'finished'; proj.mastered = true; proj.progress = 100;
    proj.tracks = Array.from({ length: trackCount }, (_, i) => ({ id: `${proj.id}_t${i}`, title: `曲目${i + 1}`, trackNo: i + 1, quality: 70, hook: 65, durationSec: durSec, note: '' }));
    return proj;
  };
  const longProj = mkAlbum(430, 12); // 5160 秒 = 86 分钟 → 2CD
  const rr = releaseAlbumAction(d, longProj.id, { formats: ['cdAlbum'], campaignAuto: false } as any);
  const rel = d.releases.find((r) => r.id === rr.releaseId)!;
  check('超过 80 分钟的专辑自动为 2CD 多碟规格', rr.ok && rel.certMult === 2 && discTierForDuration(86 * 60) === 2, { ok: rr.ok, err: rr.error, certMult: rel.certMult, dur: longProj.tracks.reduce((s, t) => s + t.durationSec, 0) });
  check('1998 年 2CD 默认定价 = $20.45（< $22，不再出现 $25+ 的 CD 专辑）', near(rel.prices.cdAlbum ?? 0, suggestedUnitPrice('cdAlbum', 1998, 2), 0.011) && (rel.prices.cdAlbum ?? 0) < 22 && (rel.prices.cdAlbum ?? 0) > 19, { price: rel.prices.cdAlbum, suggest: suggestedUnitPrice('cdAlbum', 1998, 2) });
  const normalProj = mkAlbum(220, 10); // 2200 秒 = 36.7 分钟 → 单碟
  const rr2 = releaseAlbumAction(d, normalProj.id, { formats: ['cdAlbum'], campaignAuto: false } as any);
  const rel2 = d.releases.find((r) => r.id === rr2.releaseId)!;
  check('普通 10 首专辑为单碟 CD，1998 默认定价 $15.98', rr2.ok && rel2.certMult === 1 && near(rel2.prices.cdAlbum ?? 0, 15.98, 0.011), { certMult: rel2.certMult, price: rel2.prices.cdAlbum });
}

/* ============================== 8) 旧存档兼容 & 稳定性 ============================== */
{
  const d = baseWorld(5841, 1998);
  d.label.cash = 10_000_000;
  const a = addArtist(d, { fame: 55, fans: 900_000, diehardFans: 180_000, policy: 'manual', assignment: 'rest' });
  const old = clone(d) as any;
  delete old.bankLoan;
  for (const x of [...old.artists, ...old.alumni]) { delete x.statusId; delete x.peakTier; delete x.peakTier; }
  let ok = true, err = '';
  try {
    advanceWeek(old);
    advanceWeek(old);
  } catch (e: any) { ok = false; err = String(e?.message ?? e); }
  const nums = [old.label.cash, old.label.fame, ...old.artists.flatMap((x: any) => [x.fans, x.diehardFans, x.fame])];
  check('旧存档（缺 statusId / peakTier / bankLoan）可正常推进两周且无 NaN', ok && nums.every((n) => Number.isFinite(n)), { ok, err, nums: nums.map((n) => Math.round(n)) });
  check('旧存档艺人缺 diehardFans 时 addFans 仍安全（按 20% 推算）', (() => { const x = { fans: 50_000, publicRep: 55, fandomRep: 55 } as any; addFans(x, 1.05, 0, 0); return Number.isFinite(x.fans) && x.fans > 50_000 && x.diehardFans >= 40; })());
  void signArtistAction; void demandForType; void addArtist;
}

console.log(fails === 0 ? `\nR58 AUDIT PASS (${oks} checks)` : `\nR58 AUDIT FAIL (${fails} failed / ${oks} ok)`);
process.exit(fails ? 1 : 0);
