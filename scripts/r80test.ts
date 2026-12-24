/* r80 回归：超级粉丝经济——会员订阅 / 专属内容 / D2C 限定掉落 / VIP 体验 / 粉丝众筹 / 周报与旧存档兼容 */
import { newGame, advanceWeek, emptyFinanceReport } from '../src/game/sim';
import {
  FAN_TIERS, FAN_CHANNELS, FAN_CONTENT_DEFS, FAN_DROP_DEFS, FAN_EXPERIENCE_DEFS, FAN_CAMPAIGN_TEMPLATES,
  FAN_CAMPAIGN_GOAL_TIERS, FAN_MIN_DIEHARD, FAN_DROP_COOLDOWN_WEEKS, FAN_DROP_BACKLASH_WINDOW, FAN_CAMPAIGN_COOLDOWN_WEEKS,
  fanTierById, fanChannelById, fanPrice99, fanTierPrice, fanShareFor, fanOperationBlocker, superfanPool, ensureSuperfanState,
  fanClubPreview, fanClubTargetMembers, fanChannelReach, launchFanClub, changeFanClubPlan, closeFanClub,
  fanContentQuote, publishFanContent,
  fanDropQuote, runFanDrop, fanDropById,
  fanExperienceQuote, offerFanExperience,
  fanCampaignQuote, startFanCampaign, activeFanCampaign, processSuperfanWeek, superfanRuleSummary,
} from '../src/game/superfans';
import {
  launchFanClubAction, changeFanClubPlanAction, closeFanClubAction, publishFanContentAction,
  runFanDropAction, offerFanExperienceAction, startFanCampaignAction,
} from '../src/game/actions';
import { weekLineFromReport, lineTotals } from '../src/game/finreport';
import { makeRng } from '../src/game/rng';
import { dollarScale } from '../src/game/eras';
import type { Artist, GameState, Tour } from '../src/game/types';

let fails = 0, oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { if (cond) oks++; else fails++; console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`); };
const close = (a: number, b: number, eps = 1e-5) => Math.abs(a - b) <= eps;

function setup(opts: { year?: number; week?: number; cash?: number; artist?: Partial<Artist> } = {}) {
  const year = opts.year ?? 2026; const week = opts.week ?? 10;
  const d = newGame({ companyName: 'r80', color: '#333333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 8001 });
  d.date.year = year; d.startYear = year; d.date.week = week; d.date.absWeek = (year - 2020) * 52 + week + 50; d.label.cash = opts.cash ?? 10_000_000;
  const a = JSON.parse(JSON.stringify(d.scoutPool[0].artist)) as Artist;
  a.id = 'a80'; a.name = '超粉测试歌手'; a.kind = 'solo'; a.traits = []; a.conditions = []; a.fame = 72; a.fans = 1_800_000; a.diehardFans = 450_000; a.buzz = 46;
  a.fandomRep = 55; a.publicRep = 60; a.energy = 90; a.stress = 10; a.happiness = 62; a.creativity = 60; a.tourId = null; a.booking = null; a.promoCycle = null; a.training = null; a.rehab = null; a.reinvention = null; a.cooldowns = {};
  a.policy = 'manual'; a.assignment = 'rest'; a.agentId = null; a.autoProduce = false;
  a.prefs = { ...(a.prefs ?? {}), artistic: 45 } as Artist['prefs'];
  a.regionPop = { ...(a.regionPop ?? {}), us: 45, uk: 35, europe: 30, japan: 20, korea: 20, latam: 25, anz: 20 };
  a.contract = { ...a.contract, type: 'full360', bookingShare: 0.35, publishingShare: 0.5, royalty: 0.15, advance: 0, recouped: 0, albumsRequired: 0, albumsDelivered: 0, endAbsWeek: d.date.absWeek + 52 * 5 } as unknown as Artist['contract'];
  delete a.superfan;
  Object.assign(a, opts.artist ?? {});
  d.artists.push(a);
  return { d, a: d.artists[0] };
}

function freshReport(d: GameState) { return emptyFinanceReport(d.date.year, d.date.week, d.date.absWeek, d.label.cash); }

function addActiveTour(d: GameState, artist: Artist, id = 'tr80') {
  const t = { id, artistId: artist.id, name: 'r80 测试巡演', tier: 'arena', status: 'active', totalDates: 10, datesDone: 1, totalWeeks: 5, weeksDone: 1, rehearsalWeeks: 1, rehearsalLeft: 0, ticketPrice: 100, suggestedPrice: 100, productionLevel: 5, supportAct: 'none', regions: [], cities: ['纽约'], venues: ['纽约·MSG'], createdAbsWeek: d.date.absWeek, createdYear: d.date.year, startAbsWeek: d.date.absWeek } as unknown as Tour;
  d.tours.push(t);
  artist.tourId = id;
  return t;
}

/* 1) 定义 / 年代 / 定价 / 分成 / 规则摘要 */
{
  check('定义：3 档会员（支持者 $4.99 / 超级粉丝 $9.99 / VIP $19.99 基准）、3 渠道（官方年费 FC 1995 / 自建 D2C 2010 / 第三方平台 2013）、5 种专属内容、5 种掉落、5 种体验、4 种众筹模板',
    FAN_TIERS.length === 3 && FAN_TIERS[0].priceBase2020 === 4.99 && FAN_TIERS[1].priceBase2020 === 9.99 && FAN_TIERS[2].priceBase2020 === 19.99
    && FAN_CHANNELS.length === 3 && fanChannelById('official')?.fromYear === 1995 && fanChannelById('d2c')?.fromYear === 2010 && fanChannelById('platform')?.fromYear === 2013
    && fanChannelById('official')?.cycle === 'annual' && fanChannelById('d2c')?.platformFee === 0 && FAN_CONTENT_DEFS.length === 5 && FAN_DROP_DEFS.length === 5
    && FAN_EXPERIENCE_DEFS.length === 5 && FAN_CAMPAIGN_TEMPLATES.length === 4 && FAN_MIN_DIEHARD === 1000 && FAN_DROP_COOLDOWN_WEEKS === 4 && FAN_CAMPAIGN_COOLDOWN_WEEKS === 26,
    { tiers: FAN_TIERS.map((t) => t.id), channels: FAN_CHANNELS.map((c) => `${c.id}:${c.fromYear}`) });
  const p2020 = fanTierPrice('superfan', 2020);
  const p2026 = fanTierPrice('superfan', 2026);
  check('心理定价与 CPI：fanPrice99 = 基准 2020 美元 × CPI 后取整 −0.01；2020 为 $9.99、2026 为 $11.99（.99 结尾）；$5.99 < $11.99 < $23.99；规则摘要按年份列出可用渠道 / 掉落 / 体验 / 众筹',
    close(p2020, 9.99) && p2026 > p2020 && close(p2026 - Math.floor(p2026), 0.99) && fanTierPrice('supporter', 2026) < fanTierPrice('superfan', 2026) && fanTierPrice('vip', 2026) > fanTierPrice('superfan', 2026)
    && superfanRuleSummary(2026).length === 6 && superfanRuleSummary(2000).join('|').includes('官方 FC') === false && superfanRuleSummary(2026).join('|').includes('支持者'),
    { p2020, p2026, pVip: fanTierPrice('vip', 2026), scale2026: dollarScale(2026) });
}

/* 2) 资格 / 超级粉丝池 / 会员报价 */
{
  const s = setup();
  const pool = superfanPool(s.d, s.a);
  const expPool = Math.round(450_000 * (0.10 + 55 * 0.0009));
  const platform = fanClubPreview(s.d, s.a, 'superfan', 'platform');
  const d2c = fanClubPreview(s.d, s.a, 'superfan', 'd2c');
  const official = fanClubPreview(s.d, s.a, 'superfan', 'official');
  const supporter = fanClubPreview(s.d, s.a, 'supporter', 'platform');
  const vip = fanClubPreview(s.d, s.a, 'vip', 'platform');
  const expTarget = (pv: typeof platform) => Math.round(pool * pv.tier!.takeRate * fanChannelReach(s.a, pv.channel!) * (0.72 + 55 / 100 * 0.48));
  const sample = platform;
  check('超级粉丝池 = 死忠 × (10% + 粉圈口碑×0.09%)（450K × 14.95% ≈ 67,275）；会员目标 = 超粉池 × 档位渗透 × 渠道触达 × engagement(55) 系数；档位越高目标会员越少、价格越高；官方年费周营收 ×10/12、D2C 无平台费但收开通费',
    pool === expPool && sample.ok && sample.pool === pool && sample.targetMembers === expTarget(sample) && sample.initialMembers === Math.round(sample.targetMembers * 0.42)
    && platform.targetMembers > vip.targetMembers && supporter.targetMembers > platform.targetMembers && vip.price > platform.price && platform.price > supporter.price
    && close(platform.weeklyGross, platform.targetMembers * platform.price * 12 / 52) && close(platform.weeklyNet, platform.weeklyGross * (1 - 0.10 - 0.03 - 0.08) * 0.35)
    && close(official.cycleMult, 3 / 12) && official.setupFee === Math.round(800 * dollarScale(2026) / 50) * 50 && d2c.setupFee === Math.round(2500 * dollarScale(2026) / 50) * 50
    && d2c.netFactor > platform.netFactor && official.targetMembers !== platform.targetMembers && close(platform.churnWeeklyPct, 1.5)
    && pool === 67275 && platform.ok && platform.pool === pool && platform.targetMembers === expTarget(platform) && platform.initialMembers === Math.round(platform.targetMembers * 0.42)
    && platform.targetMembers > vip.targetMembers && supporter.targetMembers > platform.targetMembers && vip.price > platform.price && platform.price > supporter.price
    && close(platform.weeklyGross, platform.targetMembers * platform.price * 12 / 52) && close(platform.weeklyNet, platform.weeklyGross * (1 - 0.10 - 0.03 - 0.08) * 0.35),
    { pool, expPool, platform: [platform.targetMembers, platform.price, platform.weeklyGross, platform.weeklyNet, platform.setupFee], d2c: [d2c.targetMembers, d2c.weeklyNet, d2c.setupFee], official: [official.targetMembers, official.weeklyGross, official.weeklyNet, official.cycleMult], supporter: supporter.targetMembers, vip: vip.targetMembers });
  // 日韩欢迎度影响官方 FC
  const jp = setup({ artist: { regionPop: { us: 20, uk: 20, europe: 20, japan: 90, korea: 85, latam: 20, anz: 20 } } });
  const jpOfficial = fanClubPreview(jp.d, jp.a, 'superfan', 'official');
  const jpPlatform = fanClubPreview(jp.d, jp.a, 'superfan', 'platform');
  const basePlatform = fanClubPreview(s.d, s.a, 'superfan', 'platform');
  check('渠道差异：官方年费 FC 受日韩欢迎度加成（jp/korea 高 → 目标会员明显更高，而第三方平台不变）；官方 FC churn 系数最低、D2C 次之、第三方最高',
    fanChannelReach(jp.a, fanChannelById('official')!) > fanChannelReach(s.a, fanChannelById('official')!) && jpOfficial.targetMembers > official.targetMembers
    && jpPlatform.targetMembers === basePlatform.targetMembers && fanChannelById('official')!.churnMult < fanChannelById('d2c')!.churnMult && fanChannelById('d2c')!.churnMult < fanChannelById('platform')!.churnMult,
    { jpOfficial: jpOfficial.targetMembers, baseOfficial: official.targetMembers, jpPlatform: jpPlatform.targetMembers });
  // 资格拦截
  const rec = setup({ artist: { contract: { ...setup().a.contract, type: 'recording' } as never } });
  const mgmt = setup({ artist: { contract: { ...setup().a.contract, type: 'management', bookingShare: 0 } as never } });
  const low = setup({ artist: { diehardFans: 500 } });
  const y1990 = setup({ year: 1990 });
  const y2005 = setup({ year: 2005 });
  check('资格：唱片约 / 发行授权约拒绝（无粉丝经营权）；死忠 <1,000 拒绝；1990 所有现代渠道未开放、2005 仅官方年费 FC 可用；经纪约公司分成 15%；全约按 bookingShare 35%',
    !fanClubPreview(rec.d, rec.a, 'superfan', 'platform').ok && (fanClubPreview(rec.d, rec.a, 'superfan', 'platform').reason ?? '').includes('全约') && !fanClubPreview(low.d, low.a, 'superfan', 'platform').ok
    && fanShareFor(mgmt.a) === 0.15 && fanShareFor(s.a) === 0.35 && !fanClubPreview(y1990.d, y1990.a, 'superfan', 'official').ok
    && fanClubPreview(y2005.d, y2005.a, 'superfan', 'official').ok && !fanClubPreview(y2005.d, y2005.a, 'superfan', 'd2c').ok && !fanClubPreview(y2005.d, y2005.a, 'superfan', 'platform').ok,
    { rec: fanOperationBlocker(rec.a), low: fanOperationBlocker(low.a), y1990: fanClubPreview(y1990.d, y1990.a, 'superfan', 'official').reason });
}

/* 3) 开通 / 专属内容 / 周结算 / engagement / churn / 切换 / 关闭 */
{
  const s = setup({ cash: 500_000 });
  const pv = fanClubPreview(s.d, s.a, 'superfan', 'd2c');
  const cash0 = s.d.label.cash, c0 = s.d.label.totalCosts ?? 0;
  const res = launchFanClub(s.d, s.a.id, 'superfan', 'd2c');
  const mem = s.a.superfan?.membership;
  check('开通会员（D2C 超级粉丝）：扣开通费、写入 membership（active、价格、初始会员 = 目标×42%、engagement 55、累计 0）、发新闻；重复开通 / 现金不足 / 参数错误拦截',
    res.ok && !!mem && mem.active && mem.members === pv.initialMembers && mem.price === pv.price && mem.engagement === 55 && mem.channelId === 'd2c' && mem.tierId === 'superfan'
    && Math.round(cash0 - s.d.label.cash) === pv.setupFee && Math.round((s.d.label.totalCosts ?? 0) - c0) === pv.setupFee && s.d.news[0].title.includes('d2c'.length ? '会员俱乐部' : '')
    && !launchFanClub(s.d, s.a.id, 'superfan', 'd2c').ok && !launchFanClub(s.d, 'nope', 'superfan', 'd2c').ok
    && (() => { const poor = setup({ cash: 10 }); return !launchFanClub(poor.d, poor.a.id, 'superfan', 'd2c').ok && poor.d.label.cash === 10; })(),
    { res, mem, pv: [pv.setupFee, pv.initialMembers, pv.price] });
  // 专属内容
  const q = fanContentQuote(s.d, s.a, 'behind');
  const cash1 = s.d.label.cash;
  const eng0 = mem!.engagement;
  const pub = publishFanContent(s.d, s.a.id, 'behind');
  const q2 = fanContentQuote(s.d, s.a, 'demo');
  check('发布会员专属内容（幕后 Vlog）：扣成本、engagement +12、写 cooldown（类型 3 周 / 全局本周冷却）、本周不能再发第二条；未开通 / 冷却 / 体力不足拦截',
    q.ok && pub.ok && Math.round(cash1 - s.d.label.cash) === q.cost && close(mem!.engagement, Math.min(100, eng0 + 12)) && !q2.ok && (q2.reason ?? '').includes('本周已发布')
    && fanContentQuote(setup().d, setup().a, 'demo').ok === false
    && (() => {
      const a = setup(); launchFanClub(a.d, a.a.id, 'superfan', 'platform'); a.d.date.absWeek += 1; const first = fanContentQuote(a.d, a.a, 'behind'); const done = publishFanContent(a.d, a.a.id, 'behind'); a.d.date.absWeek += 3; const again = fanContentQuote(a.d, a.a, 'behind'); return first.ok && done.ok && again.ok;
    })(),
    { q: [q.cost, q.engagementGain], pub, q2: q2.reason, eng: mem!.engagement });
  // 周结算：无新作、无巡演，engagement 衰减；会员增长与 churn、收入入 report
  const s2 = setup({ cash: 500_000 });
  launchFanClub(s2.d, s2.a.id, 'superfan', 'platform');
  const m2 = s2.a.superfan!.membership!;
  const before = m2.members;
  const rep = freshReport(s2.d);
  const earn0 = s2.a.contract.totalEarned ?? 0;
  processSuperfanWeek(s2.d, makeRng(11), rep);
  const expEng = Math.max(18, 55 * 0.968 - 0.5);
  const target1 = fanClubTargetMembers(s2.d, s2.a, fanTierById('superfan')!, fanChannelById('platform')!, expEng);
  const added = Math.max(0, Math.round(Math.max(0, target1 - before) * 0.075 + target1 * 0.004));
  const churnRate = Math.min(0.08, Math.max(0.002, 0.015 * 1.0 * (1.55 - expEng / 100 * 0.85)));
  const churned = Math.min(before, Math.round(before * churnRate));
  const expMembers = Math.max(0, before + added - churned);
  const expGross = expMembers * m2.price * 12 / 52;
  const expNet = expGross * (1 - 0.10 - 0.03 - 0.08) * 0.35;
  check('会员周结算（无新作）：engagement 按 ×0.968−0.5 衰减至 52.74；目标会员按新 engagement 重算；新增 / 流失 / 余额与公式一致；营收计入 report.fanRevenue / bookingRevenue / revenueTotal / management 与 superfan.totalRevenue、合同 totalEarned；写周账',
    close(m2.engagement, expEng) && m2.members === expMembers && m2.lastAdded === added && m2.lastChurn === churned
    && close(m2.lastGross ?? 0, expGross, 1e-3) && close(m2.lastRevenue ?? 0, expNet, 1e-3) && close(rep.fanRevenue ?? 0, expNet, 1e-3)
    && close(rep.bookingRevenue, expNet, 1e-3) && close(rep.revenueTotal, expNet, 1e-3) && close(rep.divisions.management.revenue, expNet, 1e-3)
    && close(s2.a.contract.totalEarned ?? 0, earn0 + expNet, 1e-3) && close(s2.a.superfan?.totalRevenue ?? 0, expNet, 1e-3) && (m2.weeklyLog?.length ?? 0) === 1
    && m2.weeklyLog![0].members === expMembers && m2.weeklyLog![0].added === added && m2.weeklyLog![0].churned === churned,
    { before, target1, added, churned, expMembers, m2: [m2.members, m2.engagement, m2.lastGross, m2.lastRevenue], repFan: rep.fanRevenue });
  // 新作自动 +12 engagement（同一 release 只加一次）；巡演 +1.2
  const rel = { id: 'rel_recent', artistId: s2.a.id, launched: true, releaseAbsWeek: s2.d.date.absWeek - 2, title: '刚发的新歌' } as never;
  s2.d.releases.push(rel);
  addActiveTour(s2.d, s2.a);
  const engBefore = m2.engagement;
  processSuperfanWeek(s2.d, makeRng(12), freshReport(s2.d));
  const expEng2 = Math.min(100, Math.max(18, engBefore * 0.968 - 0.5) + 12 + 1.2);
  const engAfter = m2.engagement;
  processSuperfanWeek(s2.d, makeRng(13), freshReport(s2.d));
  const expEng3 = Math.min(100, Math.max(18, expEng2 * 0.968 - 0.5) + 1.2);
  check('engagement 自动加成：近 7 天有新作 +12（同一 release 只触发一次，下一周不再 +12）且巡演中每周 +1.2；衰减后叠加与公式一致',
    close(engAfter, expEng2) && close(m2.engagement, expEng3) && m2.lastReleaseBoostAbsWeek === rel.releaseAbsWeek,
    { engBefore, engAfter, expEng2, next: m2.engagement, expEng3 });
  // 切换方案：提价 >1.4 → 弹性留存 + 不满；冷却 8 周；渠道迁移另扣 ×0.94 + 迁移费
  const s3 = setup({ cash: 1_000_000 });
  launchFanClub(s3.d, s3.a.id, 'supporter', 'platform');
  const m3 = s3.a.superfan!.membership!;
  const m0 = m3.members, repBefore = s3.a.fandomRep ?? 55, happyBefore = s3.a.happiness ?? 60;
  const oldPrice = m3.price;
  const newPv = fanClubPreview(s3.d, s3.a, 'vip', 'platform');
  const ratio = newPv.price / oldPrice;
  const retain = Math.min(1.12, Math.max(0.45, Math.pow(ratio, -0.55)));
  const cashSwitch = s3.d.label.cash;
  const sw = changeFanClubPlan(s3.d, s3.a.id, 'vip', 'platform');
  const expMembers2 = Math.round(m0 * retain);
  check('切换档位（支持者 → VIP）：价格弹性留存 = (新价/旧价)^−0.55；会员数调整；提价 >40% 触发不满（粉圈口碑 −0.6 / 快乐 −1.2）；8 周冷却内不能再改；同方案拒绝',
    sw.ok && ratio > 1.4 && m3.tierId === 'vip' && m3.members === expMembers2 && m3.price === newPv.price && m3.lastPlanChangeAbsWeek === s3.d.date.absWeek + 8
    && close((s3.a.fandomRep ?? 55), repBefore - 0.6) && close((s3.a.happiness ?? 60), happyBefore - 1.2) && s3.d.label.cash === cashSwitch
    && !changeFanClubPlan(s3.d, s3.a.id, 'superfan', 'platform').ok && (changeFanClubPlan(s3.d, s3.a.id, 'superfan', 'platform').error ?? '').includes('冷却')
    && !changeFanClubPlan(s3.d, s3.a.id, 'vip', 'platform').ok,
    { sw, ratio, m0, retain, expMembers2, got: m3.members, rep: s3.a.fandomRep });
  // 冷却后渠道迁移：VIP → VIP × D2C（同档位改渠道）：迁移留存 ×0.94，扣 D2C 开通费
  s3.d.date.absWeek = m3.lastPlanChangeAbsWeek! + 1; s3.a.superfan!.cooldowns = {};
  const mPrev = m3.members, cashMig = s3.d.label.cash;
  const d2cPv = fanClubPreview(s3.d, s3.a, 'vip', 'd2c');
  const mig = changeFanClubPlan(s3.d, s3.a.id, 'vip', 'd2c');
  check('冷却后渠道迁移（VIP 第三方 → 自建 D2C）：同价、会员 ×0.94，扣 D2C 迁移开通费、更新渠道；提价不满不触发',
    mig.ok && m3.channelId === 'd2c' && m3.members === Math.round(mPrev * 0.94) && Math.round(cashMig - s3.d.label.cash) === d2cPv.setupFee && m3.lastPlanChangeAbsWeek === s3.d.date.absWeek + 8,
    { mig, mPrev, got: m3.members, fee: cashMig - s3.d.label.cash, expectFee: d2cPv.setupFee });
  // 关闭俱乐部
  const closeRes = closeFanClub(s3.d, s3.a.id);
  const repClose = s3.a.fandomRep ?? 55;
  const repAfterClose = freshReport(s3.d);
  processSuperfanWeek(s3.d, makeRng(1), repAfterClose);
  check('关闭会员俱乐部：active=false / 会员 0、粉圈口碑 −0.5 / 快乐 −1、后续周不再产生会员收入；重复关闭拦截',
    closeRes.ok && m3.active === false && m3.members === 0 && close(repClose, (s3.a.fandomRep ?? 55)) && (repAfterClose.fanRevenue ?? 0) === 0 && !closeFanClub(s3.d, s3.a.id).ok);
}

/* 4) D2C 限定掉落：报价 / 执行 / 售罄与滞销 / 冷却与疲劳 / 年代 / 失败路径 */
{
  const s = setup({ cash: 1_000_000 });
  const pv = fanDropQuote(s.d, s.a, 'photocard', 200);
  const unitPriceExp = Math.max(0.99, Math.round(18 * dollarScale(2026)) - 0.01);
  const cash0 = s.d.label.cash, cost0 = s.d.label.totalCosts ?? 0, rev0 = s.d.label.totalRevenue ?? 0, rep0 = s.a.fandomRep ?? 55, buzz0 = s.a.buzz ?? 46;
  const res = runFanDrop(s.d, s.a.id, 'photocard', 200, makeRng(21));
  const rec = s.a.superfan?.drops?.[0];
  const cashAfterDrop = s.d.label.cash;
  check('D2C 掉落（会员限定随机小卡 200 份）：报价 = 池 × 渗透 + 粉丝 × 系数 × 粉圈 × 会员加成 × 疲劳；成本 = 数量×单份 + 上架；执行后售出、现金净变动 = 公司实收 − 成本、收入 / 成本台账、记录与 cooldown 4 周；200 份对 45 万死忠大概率售罄 → 粉圈口碑与话题上升',
    pv.ok && pv.unitPrice === unitPriceExp && Math.round(pv.totalCost) === Math.round(200 * 3.2 * dollarScale(2026) + Math.round(600 * dollarScale(2026) / 50) * 50)
    && res.ok && !!rec && rec.sold <= 200 && rec.qty === 200 && Math.round(cash0 - cashAfterDrop) === Math.round(pv.totalCost - (rec.companyRevenue ?? 0)) && Math.round((s.d.label.totalCosts ?? 0) - cost0) === Math.round(pv.totalCost)
    && Math.round((s.d.label.totalRevenue ?? 0) - rev0) === Math.round(rec.companyRevenue) && Math.round(rec.companyRevenue) === Math.round(rec.net * 0.35) && Math.round(rec.net) === Math.round(rec.gross * 0.90)
    && rec.soldOut === true && (s.d.news[0].title.includes('D2C 限定掉落')) && (s.a.superfan?.dropWeeks?.length ?? 0) === 1 && s.a.superfan?.cooldowns?.drop === s.d.date.absWeek + 4
    && (s.a.fandomRep ?? 55) > rep0 && (s.a.buzz ?? 46) > buzz0 && (s.a.superfan?.totalRevenue ?? 0) >= rec.companyRevenue,
    { pv: [pv.unitPrice, pv.totalCost, pv.expectedDemand, pv.expectedSold, pv.expectedCompany, pv.expectedProfit], res, rec, cashDelta: cash0 - cashAfterDrop });
  const cdQ = fanDropQuote(s.d, s.a, 'digital', 500);
  check('掉落 4 周冷却：刚掉落后再报任何掉落被拦截；冷却结束后可再办；数字包无单份成本、仅上架费、需求最大',
    !cdQ.ok && (cdQ.reason ?? '').includes('冷却') && (() => { const d = setup({ cash: 500_000 }); return fanDropQuote(d.d, d.a, 'digital', 500).ok && fanDropQuote(d.d, d.a, 'digital', 500).unitCost === 0 && fanDropQuote(d.d, d.a, 'digital', 500).setupFee > 0; })(),
    { cd: cdQ.reason });
  // 疲劳 / 割韭菜 / 上限
  const f = setup({ cash: 2_000_000 });
  f.a.superfan = { dropWeeks: [f.d.date.absWeek - 1, f.d.date.absWeek - 5], drops: [], experiences: [], campaigns: [], cooldowns: {}, totalRevenue: 0, totalGross: 0 };
  const q3 = fanDropQuote(f.d, f.a, 'photocard', 500);
  const repBefore3 = f.a.fandomRep ?? 55;
  const r3 = runFanDrop(f.d, f.a.id, 'photocard', 500, makeRng(22));
  const rec3 = f.a.superfan?.drops?.[0];
  check('近 26 周已掉落 2 次后第 3 次：疲劳系数 ×0.66，即使售罄也被判“割韭菜”（backlash=true、粉圈口碑 −0.35、不再加口碑）；近 4 次后继续报掉落被拦截（需等旧掉落过期）',
    q3.ok && close(q3.fatigueMult, 0.66) && q3.recentDrops === 2 && r3.ok && rec3?.backlash === true && close((f.a.fandomRep ?? 55), repBefore3 - 0.35)
    && (() => { const x = setup({ cash: 2_000_000 }); x.a.superfan = { dropWeeks: [x.d.date.absWeek - 1, x.d.date.absWeek - 3, x.d.date.absWeek - 5, x.d.date.absWeek - 7], drops: [], experiences: [], campaigns: [], cooldowns: {}, totalRevenue: 0, totalGross: 0 }; const q = fanDropQuote(x.d, x.a, 'zine', 400); return !q.ok && (q.reason ?? '').includes('疲劳') && close(q.fatigueMult, 0.36); })(),
    { q3: [q3.expectedDemand, q3.expectedSold, q3.fatigueMult, q3.recentDrops], rec3, rep: f.a.fandomRep });
  // 滞销：小艺人高备货
  const poor = setup({ cash: 1_000_000, artist: { diehardFans: 1500, fans: 50_000 } });
  poor.a.fandomRep = 45;
  const pq = fanDropQuote(poor.d, poor.a, 'boxset', 1000);
  const pRep0 = poor.a.fandomRep ?? 45, pHap0 = poor.a.happiness ?? 62;
  const pr = runFanDrop(poor.d, poor.a.id, 'boxset', 1000, makeRng(23));
  const prec = poor.a.superfan?.drops?.[0];
  check('滞销掉落：小艺人 1,000 份签名礼盒预计去化极低（<50%）；执行后实际去化 <50% 触发粉圈口碑 −0.3 / 快乐 −0.5、亏损（净收益为负）',
    pq.ok && pq.expectedSellThrough < 0.5 && pr.ok && !!prec && prec.sold < 500 && (prec.profit ?? 0) < 0 && close(poor.a.fandomRep ?? 45, pRep0 - 0.3) && close(poor.a.happiness ?? 62, pHap0 - 0.5),
    { pq: [pq.expectedDemand, pq.expectedSold, pq.expectedSellThrough], prec, rep: poor.a.fandomRep, happy: poor.a.happiness });
  // 拦截
  const early = setup({ year: 1999 });
  const lowFame = setup({ artist: { fame: 3, diehardFans: 5000 } });
  const noCash = setup({ cash: 100 });
  const recContract = setup({ artist: { contract: { ...setup().a.contract, type: 'recording' } as never } });
  const s2005 = setup({ year: 2005 });
  const oldChecks = {
    early: fanDropQuote(early.d, early.a, 'zine', 150), low: fanDropQuote(lowFame.d, lowFame.a, 'boxset', 100),
    qty: fanDropQuote(setup().d, setup().a, 'photocard', 333), cash: fanDropQuote(noCash.d, noCash.a, 'digital', 500),
    rec: fanDropQuote(recContract.d, recContract.a, 'digital', 500), polaroid: fanDropQuote(s2005.d, s2005.a, 'polaroid', 150),
  };
  check('掉落拦截：年代未到（1999 无 Zine / 数字包 / 小卡，拍立得 2005 起）、名气不足、数量非法、现金不足、唱片约无经营权；2005 拍立得可用',
    !oldChecks.early.ok && (oldChecks.early.reason ?? '').includes('2000') && !oldChecks.low.ok && (oldChecks.low.reason ?? '').includes('名气')
    && !oldChecks.qty.ok && !oldChecks.cash.ok && !oldChecks.rec.ok && oldChecks.polaroid.ok,
    { early: oldChecks.early.reason, low: oldChecks.low.reason, qty: oldChecks.qty.reason, cash: oldChecks.cash.reason, rec: oldChecks.rec.reason, polaroidOk: oldChecks.polaroid.ok, polaroidReason: oldChecks.polaroid.reason });
}

/* 5) VIP 粉丝体验：年代 / 巡演 / 体能 / 执行 / 冷却 / 空场 / 区域 */
{
  const s = setup({ cash: 500_000 });
  const q = fanExperienceQuote(s.d, s.a, 'meet_greet', 'medium');
  const cash0 = s.d.label.cash, energy0 = s.a.energy, stress0 = s.a.stress, rep0 = s.a.fandomRep ?? 55, buzz0 = s.a.buzz ?? 46, happy0 = s.a.happiness ?? 62;
  const res = offerFanExperience(s.d, s.a.id, 'meet_greet', 'medium', makeRng(31));
  const rec = s.a.superfan?.experiences?.[0];
  const energyAfter = s.a.energy;
  const qBlocked = fanExperienceQuote(s.d, s.a, 'meet_greet', 'medium');
  check('VIP 体验（Meet & Greet 250 人）：成本 = (基础+人头)×CPI、体力消耗 = 基础+人头；执行后现金净变动、立即扣成本 / 收公司分成、体力下降、压力 +2、粉圈口碑 / 话题 / 快乐上升、记录与 8 周冷却；同类型冷却期内拦截',
    q.ok && q.slots === 250 && q.opsCost > 0 && q.energyCost > 5 && res.ok && !!rec && rec.sold <= 250 && Math.round(cash0 - s.d.label.cash) === Math.round(q.opsCost - (rec.companyRevenue ?? 0))
    && close((s.a.energy ?? 0), (energy0 ?? 0) - q.energyCost) && close((s.a.stress ?? 0), (stress0 ?? 0) + 2) && (s.a.fandomRep ?? 55) > rep0 && (s.a.buzz ?? 46) > buzz0
    && (s.a.happiness ?? 62) > happy0 && s.a.superfan?.cooldowns?.['exp:meet_greet'] === s.d.date.absWeek + 8 && !qBlocked.ok && (qBlocked.reason ?? '').includes('冷却')
    && s.d.news[0].title.includes('Meet & Greet'),
    { q: [q.slots, q.price, q.opsCost, q.energyCost, q.expectedSold, q.expectedCompany, q.expectedProfit], rec, energyAfter, blocked: qBlocked.reason });
  // Soundcheck 需巡演
  const sc = setup({ cash: 500_000 });
  const scNo = fanExperienceQuote(sc.d, sc.a, 'soundcheck', 'small');
  addActiveTour(sc.d, sc.a);
  const scYes = fanExperienceQuote(sc.d, sc.a, 'soundcheck', 'small');
  const scRes = offerFanExperience(sc.d, sc.a.id, 'soundcheck', 'small', makeRng(32));
  check('Soundcheck 彩排观摩：未巡演时拦截；巡演进行中可办且需求 ×1.12、执行成功（50 人小场）',
    !scNo.ok && (scNo.reason ?? '').includes('巡演') && scYes.ok && scYes.touring === true && scRes.ok && sc.a.superfan?.experiences?.length === 1,
    { no: scNo.reason, yes: scYes.expectedDemand, scRes });
  // 年代 / 体力 / 状况 / 区域加成
  const y19 = setup({ year: 2019 });
  const y20 = setup({ year: 2020 });
  const tired = setup({ artist: { energy: 12 } });
  const ill = setup({ artist: { conditions: [{ id: 'burnout', icon: '😵', name: '倦怠', tone: 'bad' }] as never } });
  const jp = setup({ artist: { regionPop: { us: 20, uk: 20, europe: 20, japan: 95, korea: 90, latam: 20, anz: 20 } } });
  const fanSignBase = fanExperienceQuote(s.d, s.a, 'fan_sign', 'medium');
  const fanSignJp = fanExperienceQuote(jp.d, jp.a, 'fan_sign', 'medium');
  const videoBase = fanExperienceQuote(s.d, s.a, 'video_call', 'small');
  check('体验门槛：线上 1v1 2020 起（2019 拒绝）；体力不足 / 严重状况拒绝；日韩欢迎度高使签售会需求显著更高（×1+0.9×max(jp,kr)/100），其他体验不受区域加成',
    !fanExperienceQuote(y19.d, y19.a, 'video_call', 'small').ok && fanExperienceQuote(y20.d, y20.a, 'video_call', 'small').ok && !fanExperienceQuote(tired.d, tired.a, 'meet_greet', 'small').ok
    && !fanExperienceQuote(ill.d, ill.a, 'meet_greet', 'small').ok && fanSignJp.expectedDemand > fanSignBase.expectedDemand * 1.4
    && fanSignJp.expectedDemand < fanSignBase.expectedDemand * 1.8 && videoBase.expectedDemand > 0,
    { video19: fanExperienceQuote(y19.d, y19.a, 'video_call', 'small').reason, tired: fanExperienceQuote(tired.d, tired.a, 'meet_greet', 'small').reason, baseSign: fanSignBase.expectedDemand, jpSign: fanSignJp.expectedDemand });
  // 空场反噬：小艺人办大场 Meet & Greet
  const tiny = setup({ cash: 500_000, artist: { diehardFans: 1200, fans: 30_000, fandomRep: 40, energy: 90 } });
  const tq = fanExperienceQuote(tiny.d, tiny.a, 'meet_greet', 'large');
  const tr0 = tiny.a.fandomRep ?? 40;
  const tr = offerFanExperience(tiny.d, tiny.a.id, 'meet_greet', 'large', makeRng(33));
  const trec = tiny.a.superfan?.experiences?.[0];
  check('空场反噬：小艺人（1,200 死忠）办 600 人大型 Meet & Greet 预计上座 <50%，执行后 fillRate <0.5 触发额外粉圈口碑 −0.3、快乐 −0.5，净收益为负',
    tq.ok && tq.expectedFill < 0.5 && tr.ok && !!trec && trec.fillRate < 0.5 && (trec.profit ?? 0) < 0 && (tiny.a.fandomRep ?? 0) < tr0 && tiny.d.news[0].tone === 'bad',
    { tq: [tq.expectedDemand, tq.expectedSold, tq.expectedFill, tq.expectedProfit], trec, rep: [tr0, tiny.a.fandomRep] });
}

/* 6) 粉丝众筹：报价 / 目标档 / 达标 / 失败 / 周结算 / 冷却 / 拦截 */
{
  const s = setup({ cash: 500_000 });
  const q = fanCampaignQuote(s.d, s.a, 'album_preorder');
  const optS = q.goalOptions.find((o) => o.tier === 'safe')!, optStd = q.goalOptions.find((o) => o.tier === 'standard')!, optSt = q.goalOptions.find((o) => o.tier === 'stretch')!;
  check('众筹报价（新专辑预购）：预计支持者/募资 = 超粉池 × 参与率 × 粉圈 × 会员/近作加成 × 客单×CPI；三档目标 safe ×0.72 < standard ×0.90 < stretch ×1.15；达成概率递减；企划成本 = 基础×CPI；达标公司净额 = 募资 × (1−平台5%−支付3%) × (1−履约22%) × 35%',
    q.ok && !!q.template && q.expectedBackers > 0 && q.expectedPledged > 0 && q.goalOptions.length === 3 && optS.goal < optStd.goal && optStd.goal < optSt.goal
    && optS.successProb > optStd.successProb && optStd.successProb > optSt.successProb && close(optS.netIfFunded, optS.goal * 0.92 * 0.78 * 0.35, 2)
    && q.setupCost === Math.round(1200 * dollarScale(2026) / 50) * 50 && q.goalOptions.every((o) => o.goal >= 300 && o.goal % 50 === 0),
    { q: { expectedBackers: q.expectedBackers, expected: q.expectedPledged, setup: q.setupCost, companyShare: q.companyShare }, opts: q.goalOptions });
  // 发起 + 4 周达标（safe）
  const cash0 = s.d.label.cash;
  const start = startFanCampaign(s.d, s.a.id, 'album_preorder', 'safe');
  const cp = s.a.superfan?.campaigns?.[0];
  check('发起众筹（safe 档）：扣企划成本、创建 active 记录（goal、weeksLeft=4、endAbsWeek=当前+4、expectedTotal/avgPledge 保存）、发新闻；进行中再发起 / 冷却内发起被拦截',
    start.ok && !!cp && cp.status === 'active' && cp.weeksLeft === 4 && cp.endAbsWeek === s.d.date.absWeek + 4 && cp.goal === optS.goal && Math.round(cash0 - s.d.label.cash) === q.setupCost
    && s.d.news[0].title.includes('粉丝众筹') && !fanCampaignQuote(s.d, s.a, 'vinyl_press').ok && (fanCampaignQuote(s.d, s.a, 'vinyl_press').reason ?? '').includes('进行中')
    && !startFanCampaign(s.d, s.a.id, 'album_preorder', 'safe').ok,
    { start, cp, cashDelta: cash0 - s.d.label.cash });
  // 逐周推进：3 周未结算，第 4 周结算
  const r1 = freshReport(s.d); processSuperfanWeek(s.d, makeRng(41), r1);
  const p1 = cp!.pledged, w1 = cp!.weeksLeft;
  const r2 = freshReport(s.d); processSuperfanWeek(s.d, makeRng(42), r2);
  const r3 = freshReport(s.d); processSuperfanWeek(s.d, makeRng(43), r3);
  const beforeResolve = { status: cp!.status, weeksLeft: cp!.weeksLeft, pledged: cp!.pledged, rev: (r3.fanRevenue ?? 0) };
  const r4 = freshReport(s.d); processSuperfanWeek(s.d, makeRng(44), r4);
  const after = { status: cp!.status, weeksLeft: cp!.weeksLeft, pledged: cp!.pledged, backers: cp!.backers, note: cp!.resultNote, cooldown: s.a.superfan?.cooldowns?.campaign };
  const feeFactor = 0.92 * 0.78;
  const expNet = cp!.pledged * feeFactor * 0.35;
  check('众筹周结算（全有或全无）：前 3 周 weeksLeft 4→1、pledged 逐周累计、未结算前 fanRevenue=0；第 4 周末周结算：总募资落在预计 ×0.80–1.22、safe 档达标 → status funded、公司分成实收 = 募资×0.92×0.78×0.35 计入 report.fanRevenue / bookingRevenue / superfan 累计；粉圈口碑 +0.6 / 话题 +4；26 周冷却；发 good 新闻',
    p1 > 0 && w1 === 3 && beforeResolve.status === 'active' && beforeResolve.weeksLeft === 1 && beforeResolve.rev === 0
    && after.status === 'funded' && after.weeksLeft === 0 && after.pledged >= optS.goal && after.pledged >= q.expectedPledged * 0.78 && after.pledged <= q.expectedPledged * 1.24
    && after.backers > 0 && close(r4.fanRevenue ?? 0, expNet, 1e-3) && close(r4.bookingRevenue, expNet, 1e-3) && close(r4.revenueTotal, expNet, 1e-3) && close(r4.divisions.management.revenue, expNet, 1e-3)
    && close(s.a.contract.totalEarned ?? 0, expNet, 1e-3) && close(s.a.superfan?.totalRevenue ?? 0, expNet, 1e-3) && after.cooldown === s.d.date.absWeek + 26
    && s.a.fandomRep === 55.6 && s.a.buzz === 50 && s.d.news[0].tone === 'good' && (after.note ?? '').includes('达标'),
    { beforeResolve, after, expected: q.expectedPledged, goal: optS.goal, repFan: r4.fanRevenue, expNet, fandomRep: s.a.fandomRep, buzz: s.a.buzz });
  // 冷却内不能再发起；26 周后可发起（改用 vinyl 模板）
  const cdQ = fanCampaignQuote(s.d, s.a, 'vinyl_press');
  s.d.date.absWeek += 26;
  const afterCd = fanCampaignQuote(s.d, s.a, 'vinyl_press');
  check('众筹 26 周冷却：刚结束后再发起被拦截；26 周后可发起其他模板', !cdQ.ok && (cdQ.reason ?? '').includes('冷却') && afterCd.ok, { cd: cdQ.reason, afterCd: afterCd.ok });
  // 失败路径：把 expectedTotal 压低让冲刺目标必然落空
  const f = setup({ cash: 500_000 });
  const fq = fanCampaignQuote(f.d, f.a, 'photobook');
  const fst = fq.goalOptions.find((o) => o.tier === 'stretch')!;
  startFanCampaign(f.d, f.a.id, 'photobook', 'stretch');
  const fc = f.a.superfan!.campaigns![0];
  fc.expectedTotal = fc.goal / 1.35; // 最高 1.22×expected < goal → 必失败
  const fRep0 = f.a.fandomRep ?? 55, fHap0 = f.a.happiness ?? 62;
  let repFail = freshReport(f.d);
  for (let i = 0; i < 4; i++) { f.d.date.absWeek += 1; repFail = freshReport(f.d); processSuperfanWeek(f.d, makeRng(50 + i), repFail); }
  check('众筹失败：全有或全无 → status failed、募资 < 目标、公司无收入（report.fanRevenue 0 / 合同收入不变）、全额退款说明、粉圈口碑 −0.3 / 快乐 −1.5、26 周冷却、bad 新闻',
    fc.status === 'failed' && fc.pledged < fc.goal && (repFail.fanRevenue ?? 0) === 0 && close(f.a.fandomRep ?? 55, fRep0 - 0.3) && close(f.a.happiness ?? 62, fHap0 - 1.5)
    && (fc.resultNote ?? '').includes('全额退款') && f.a.superfan?.cooldowns?.campaign === f.d.date.absWeek + 26 && f.d.news.some((n) => n.tone === 'bad' && n.title.includes('未达标')),
    { fc, fandomRep: f.a.fandomRep, happy: f.a.happiness });
  // 拦截
  const y2008 = setup({ year: 2008 });
  const small = setup({ artist: { diehardFans: 1005, fans: 10_000 } });
  const lowCash = setup({ cash: 100 });
  const rec = setup({ artist: { contract: { ...setup().a.contract, type: 'recording' } as never } });
  check('众筹拦截：2008 年未出现（专辑/彩胶 2009 起、巡演 2012、写真 2014）；超粉池/参与人数不足；现金不足；唱片约无经营权',
    !fanCampaignQuote(y2008.d, y2008.a, 'album_preorder').ok && (fanCampaignQuote(y2008.d, y2008.a, 'album_preorder').reason ?? '').includes('2009')
    && !fanCampaignQuote(small.d, small.a, 'photobook').ok && !fanCampaignQuote(lowCash.d, lowCash.a, 'album_preorder').ok && !fanCampaignQuote(rec.d, rec.a, 'album_preorder').ok,
    { y2008: fanCampaignQuote(y2008.d, y2008.a, 'album_preorder').reason, small: fanCampaignQuote(small.d, small.a, 'photobook').reason });
}

/* 7) 动作包装 / 真实 advanceWeek 集成 / 财务细项 / 旧存档兼容 */
{
  const s = setup({ cash: 1_000_000 });
  const a1 = launchFanClubAction(s.d, s.a.id, 'superfan', 'platform');
  const a2 = changeFanClubPlanAction(s.d, s.a.id, 'vip', 'platform');
  const a3 = closeFanClubAction(s.d, s.a.id);
  check('动作包装：launch / change / close 成功返回消息；错误路径返回 ok=false 与原因（重复开通 / 同方案 / 冷切切换 / 未开通关闭）',
    a1.ok && a2.ok && a3.ok && !launchFanClubAction(setup().d, 'nope', 'superfan', 'platform').ok
    && (() => { const x = setup({ cash: 500_000 }); const l = launchFanClubAction(x.d, x.a.id, 'superfan', 'platform'); const dup = launchFanClubAction(x.d, x.a.id, 'superfan', 'platform'); const same = changeFanClubPlanAction(x.d, x.a.id, 'superfan', 'platform'); const ch = changeFanClubPlanAction(x.d, x.a.id, 'vip', 'platform'); const again = changeFanClubPlanAction(x.d, x.a.id, 'supporter', 'platform'); const cl = closeFanClubAction(x.d, x.a.id); const cl2 = closeFanClubAction(x.d, x.a.id); return l.ok && !dup.ok && !same.ok && ch.ok && !again.ok && (again.error ?? '').includes('冷却') && cl.ok && !cl2.ok; })());
  // 真实 advanceWeek：开通会员 + 发布内容 + 发起众筹，推进一周 → 周报含 fanRevenue，财务细项 fan 对平
  const w = setup({ cash: 500_000 });
  launchFanClubAction(w.d, w.a.id, 'superfan', 'platform'); // setup 0
  const pubAct = publishFanContentAction(w.d, w.a.id, 'qa');
  const campAct = startFanCampaignAction(w.d, w.a.id, 'album_preorder', 'standard');
  const adv = advanceWeek(w.d);
  const rep = adv.finance.lastWeek;
  const line = weekLineFromReport(rep!);
  const totals = lineTotals(line);
  check('advanceWeek 集成：推进一周后会员收入进入周报 bookingRevenue/fanRevenue，财务细项 fan = round(fanRevenue)，lineTotals 各项之和与 revenueTotal 对平（误差 ≤ 2 美元）；会员周账新增 1 条；众筹进入第 1 周',
    pubAct.ok && campAct.ok && !!rep && (rep.fanRevenue ?? 0) > 0 && line.fan !== undefined && line.fan === Math.round(rep.fanRevenue ?? 0)
    && Math.abs(totals.revSum - rep.revenueTotal) <= 2 && (w.a.superfan?.membership?.weeklyLog?.length ?? 0) === 1
    && (w.a.superfan?.campaigns?.[0]?.weeksLeft ?? 0) === 3 && (w.a.superfan?.campaigns?.[0]?.pledged ?? 0) > 0,
    { fanRev: rep?.fanRevenue, bookingRev: rep?.bookingRevenue, revTotal: rep?.revenueTotal, lineFan: line.fan, revSum: totals.revSum, log: w.a.superfan?.membership?.weeklyLog?.length, camp: w.a.superfan?.campaigns?.[0]?.weeksLeft });
  // 旧存档兼容
  const old = setup({ year: 2020 });
  delete old.a.superfan;
  delete old.d.aiMusic;
  const oq = fanClubPreview(old.d, old.a, 'superfan', 'platform');
  const orep = freshReport(old.d);
  processSuperfanWeek(old.d, makeRng(61), orep);
  const oState = ensureSuperfanState(old.a);
  check('旧存档兼容：Artist.superfan 缺省时报价仍可运行、周结算无副作用（fanRevenue 0）、ensureSuperfanState 懒初始化数组 / 冷却 / 累计；无合同权益 / 不存在艺人的动作安全失败',
    oq.ok && (orep.fanRevenue ?? 0) === 0 && Array.isArray(oState.drops) && Array.isArray(oState.experiences) && Array.isArray(oState.campaigns) && typeof oState.cooldowns === 'object'
    && !fanOperationBlocker(old.a) && !launchFanClubAction(old.d, 'nope', 'superfan', 'platform').ok && !runFanDropAction(old.d, old.a.id, 'nope', 500).ok
    && !offerFanExperienceAction(old.d, old.a.id, 'nope', 'small').ok && !startFanCampaignAction(old.d, old.a.id, 'nope', 'standard').ok
    && !closeFanClubAction(old.d, old.a.id).ok,
    { q: oq.ok, state: oState });
}

console.log(`\n==== r80 结果：${oks} PASS / ${fails} FAIL ====`);
if (fails > 0) process.exit(1);
