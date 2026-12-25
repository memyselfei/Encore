/* r80：超级粉丝经济（Superfan Economy）——会员订阅 / 专属内容 / D2C 限定掉落 / VIP 体验 / 粉丝众筹。
 * 纯函数 + 状态迁移单一事实来源；数值依据与来源见 docs/R80_SUPERFANS.md。
 * 设计原则：
 *  - 只对全约(360) / 经纪约艺人开放（公司拥有粉丝直营经营权；唱片约 / 发行授权约由艺人团队自理）。
 *  - 会员收入按“月费 × 12 / 52”周结（官方年费制按 10 个月年费 / 52 周周结，相当于 2 个月免费）。
 *  - 公司分成沿用 360 合约 bookingShare（经纪约 15%），平台 / 支付 / 履约 / 权益成本先扣。
 *  - 粉丝专属内容与艺人新作 / 巡演自动提升 engagement；不更新则 engagement 衰减、流失率上升。
 *  - 所有数据挂在 Artist.superfan 可选字段上，旧存档懒初始化、缺省按未开通处理。 */

import type {
  Artist, ArtistSuperfanState, FanCampaignRecord, FanClubChannelId, FanClubMembershipState, FanClubTierId, FanDropRecord,
  FanExperienceRecord, FinanceReport, GameState,
} from './types';
import { clamp, type Rng } from './rng';
import { dollarScale } from './eras';
import { recoupAdvanceFromAncillary } from './contracts';

/* ---------------------------------- 会员档位 / 渠道定义 ---------------------------------- */

export interface FanClubTierDef {
  id: FanClubTierId;
  name: string;
  short: string;
  icon: string;
  priceBase2020: number;
  takeRate: number;       // 占“可付费超级粉丝池”的目标渗透率
  churnWeekly: number;    // 基准周流失率
  desc: string;
}

export const FAN_TIERS: FanClubTierDef[] = [
  {
    id: 'supporter', name: '支持者 Supporter', short: '支持者', icon: '💙', priceBase2020: 4.99, takeRate: 0.42, churnWeekly: 0.0105,
    desc: '低门槛月费档（$4.99 基准×CPI）：覆盖最广、流失最低，适合刚起步或大众盘大的艺人；专属动态 / 投票 / 会员徽章。',
  },
  {
    id: 'superfan', name: '超级粉丝 Superfan', short: '超级粉丝', icon: '💎', priceBase2020: 9.99, takeRate: 0.28, churnWeekly: 0.0150,
    desc: '主力超粉档（$9.99 基准×CPI）：幕后 Vlog、Demo、会员 Q&A、提前购票码；ARPU 与规模平衡。',
  },
  {
    id: 'vip', name: 'VIP 挚爱圈 Inner Circle', short: 'VIP', icon: '👑', priceBase2020: 19.99, takeRate: 0.14, churnWeekly: 0.0240,
    desc: '高价挚爱档（$19.99 基准×CPI）：线上见面优先、签名抽选、限定实体折扣；单会员收入高，但价格敏感、流失更高。',
  },
];

export function fanTierById(id: string | undefined | null): FanClubTierDef | undefined {
  return FAN_TIERS.find((t) => t.id === id);
}

export interface FanClubChannelDef {
  id: FanClubChannelId;
  name: string;
  short: string;
  icon: string;
  fromYear: number;
  cycle: 'monthly' | 'annual';
  platformFee: number;    // 平台抽成
  paymentFee: number;     // 支付处理
  perkCost: number;       // 权益 / 履约 / 会员礼包 / 客服
  setupBase2020: number;  // 一次性开通 / 迁移成本（2020 美元×CPI）
  reachMult: number;      // 基础触达 / 转化系数（年费官方俱乐部另按日韩欢迎度加成）
  churnMult: number;      // 流失系数（年费锁客更低）
  desc: string;
}

export const FAN_CHANNELS: FanClubChannelDef[] = [
  {
    id: 'official', name: '官方粉丝俱乐部（年费制）', short: '官方年费 FC', icon: '🏯', fromYear: 1995, cycle: 'annual',
    platformFee: 0.08, paymentFee: 0.03, perkCost: 0.14, setupBase2020: 800, reachMult: 0.98, churnMult: 0.62,
    desc: '年费制官方 FC（日本 / 韩国应援会、Weverse 式会员）：年费约等于 3 个月月费（约 9 个月免费；2026 三档约 $18 / $36 / $72/年），周结按年费/52；平台+支付+会员礼包成本约 25%，但年费锁客使周流失 ×0.62；日本 / 韩国欢迎度越高触达越高。',
  },
  {
    id: 'platform', name: '第三方订阅平台（Patreon / YouTube 会员式）', short: '第三方平台', icon: '🌐', fromYear: 2013, cycle: 'monthly',
    platformFee: 0.10, paymentFee: 0.03, perkCost: 0.08, setupBase2020: 0, reachMult: 1.14, churnMult: 1.0,
    desc: '借平台流量与订阅基础设施（Patreon 2013、YouTube 频道会员 2018 式）：无开店费、触达 ×1.14；平台抽约 10% + 支付 3% + 权益成本 8%，月付流失较高。',
  },
  {
    id: 'd2c', name: '自建 D2C 会员站（Shopify 式）', short: '自建 D2C', icon: '🛍️', fromYear: 2010, cycle: 'monthly',
    platformFee: 0.00, paymentFee: 0.029, perkCost: 0.06, setupBase2020: 2500, reachMult: 0.96, churnMult: 0.84,
    desc: '自建会员站掌握粉丝数据与邮箱：无平台抽成，仅支付处理 2.9% + 权益 6%，但需一次性搭建费 $2,500×CPI；自有渠道触达略低（×0.96），流失 ×0.84。',
  },
];

export function fanChannelById(id: string | undefined | null): FanClubChannelDef | undefined {
  return FAN_CHANNELS.find((c) => c.id === id);
}

/** 心理定价：基准 2020 美元 × CPI，四舍五入后取 .99 */
export function fanPrice99(base2020: number, year: number): number {
  const raw = Math.max(0.5, base2020 * dollarScale(year));
  return Math.max(0.99, Math.round(raw) - 0.01);
}

export function fanTierPrice(tierId: FanClubTierId | string, year: number): number {
  const tier = fanTierById(tierId);
  return tier ? fanPrice99(tier.priceBase2020, year) : 0;
}

export const FAN_MIN_DIEHARD = 1000;
export const FAN_ANNUAL_PAID_MONTHS = 3; // 官方年费 FC：年费约等于 3 个月月费（约 9 个月免费；现实 STARTO 约 $34/年、Weverse $22/年）

/** 只有全约(360) / 经纪约 / 卖身契由公司经营粉丝直营；唱片约 / 发行授权约由艺人团队自理 */
export function fanOperationBlocker(artist: Artist | undefined | null): string | null {
  if (!artist) return '找不到该艺人';
  const t = artist.contract?.type;
  if (t !== 'full360' && t !== 'management' && t !== 'indentured') return '只有全约(360) / 经纪约 / 卖身契由公司经营粉丝会员与 D2C 直营；唱片约 / 发行授权约的粉丝业务由艺人团队自理';
  if ((artist.diehardFans ?? 0) < FAN_MIN_DIEHARD) return `死忠粉不足 ${FAN_MIN_DIEHARD.toLocaleString()}（当前 ${Math.round(artist.diehardFans ?? 0).toLocaleString()}），暂不适合开通付费会员 / 大额众筹`;
  return null;
}

/** 公司分成：全约按 bookingShare（缺省 20%）；经纪约 15%；其余 0 */
export function fanShareFor(artist: Artist | undefined | null): number {
  if (!artist) return 0;
  if (artist.contract?.type === 'full360' || artist.contract?.type === 'indentured') {
    const bs = artist.contract.bookingShare ?? 0.2;
    return clamp(Number.isFinite(bs) && bs > 0 ? bs : 0.2, 0, 0.8);
  }
  if (artist.contract?.type === 'management') return 0.15;
  return 0;
}

export function ensureSuperfanState(artist: Artist): ArtistSuperfanState {
  if (!artist.superfan) artist.superfan = {};
  const st = artist.superfan;
  if (!Array.isArray(st.drops)) st.drops = [];
  if (!Array.isArray(st.experiences)) st.experiences = [];
  if (!Array.isArray(st.campaigns)) st.campaigns = [];
  if (!st.cooldowns) st.cooldowns = {};
  if (!Array.isArray(st.dropWeeks)) st.dropWeeks = [];
  if (!Number.isFinite(st.totalRevenue)) st.totalRevenue = 0;
  if (!Number.isFinite(st.totalGross)) st.totalGross = 0;
  return st;
}

function fanNews(s: GameState, title: string, tone: 'good' | 'bad' | 'info' | 'money', text: string, _cat: string = 'player', icon: string = '💎'): void {
  if (!Array.isArray(s.news)) s.news = [];
  s.news.unshift({
    id: `nw${s.seq++}`, absWeek: s.date.absWeek, year: s.date.year, week: s.date.week,
    title, text, tone, icon, read: false, category: 'player',
  });
  if (s.news.length > 160) s.news.length = 160;
}

function fmtUsd(n: number): string { return `$${Math.round(n).toLocaleString('en-US')}`; }
function fmtPrice(n: number): string { return `$${n.toFixed(2)}`; }

/** 可付费超级粉丝池：死忠粉 × (10% + 粉圈口碑×0.09%)，约 10%–18% 死忠 */
export function superfanPool(s: GameState, artist: Artist): number {
  void s;
  const die = Math.max(0, artist.diehardFans ?? 0);
  const fandom = clamp(Number.isFinite(artist.fandomRep) ? artist.fandomRep : 55, 0, 100);
  const factor = clamp(0.10 + fandom * 0.0009, 0.08, 0.20);
  return Math.max(0, Math.round(die * factor));
}

function recentLaunchedRelease(s: GameState, artist: Artist, sinceAbsWeek: number) {
  let best: GameState['releases'][number] | undefined;
  for (const r of s.releases) {
    if (r.artistId !== artist.id || !r.launched || r.releaseAbsWeek < sinceAbsWeek) continue;
    if (!best || r.releaseAbsWeek > best.releaseAbsWeek) best = r;
  }
  return best;
}

function latestLaunchedRelease(s: GameState, artist: Artist) {
  return recentLaunchedRelease(s, artist, -Infinity);
}

export function isArtistTouringNow(s: GameState, artist: Artist): boolean {
  if (!artist.tourId) return false;
  return s.tours.some((t) => t.id === artist.tourId && t.status === 'active');
}

function hasSevereCondition(artist: Artist): boolean {
  return (artist.conditions ?? []).some((c) => ['burnout', 'depression', 'addiction', 'vocal_damage', 'anxiety'].includes(c.id));
}

function jpKrMax(artist: Artist): number {
  return Math.max(
    clamp(Number.isFinite(artist.regionPop?.japan) ? (artist.regionPop?.japan as number) : 20, 0, 100),
    clamp(Number.isFinite(artist.regionPop?.korea) ? (artist.regionPop?.korea as number) : 20, 0, 100),
  );
}

/* ---------------------------------- 会员订阅 ---------------------------------- */

export interface FanClubPreview {
  ok: boolean;
  reason?: string;
  tier?: FanClubTierDef;
  channel?: FanClubChannelDef;
  price: number;
  currencyNote: string;
  cycle: 'monthly' | 'annual';
  cycleMult: number;       // 周营收相对“月费×12/52”的系数（年费=10/12）
  setupFee: number;
  companyShare: number;
  pool: number;
  targetMembers: number;
  initialMembers: number;
  monthlyGross: number;    // 按目标会员数折算的月流水（已含年费折扣）
  weeklyGross: number;
  weeklyNet: number;
  netFactor: number;       // (1 − platform − payment − perk) × companyShare
  platformFee: number;
  paymentFee: number;
  perkCost: number;
  regionReach: number;
  churnWeeklyPct: number;
  desc: string;
}

/** 渠道有效触达：官方年费 FC 受日韩欢迎度加成 */
export function fanChannelReach(artist: Artist, channel: FanClubChannelDef): number {
  if (channel.id === 'official') return channel.reachMult + (jpKrMax(artist) / 100) * 0.22;
  return channel.reachMult;
}

function fanEngagementFactor(engagement: number): number {
  return 0.72 + clamp(engagement, 0, 100) / 100 * 0.48; // 25→0.84 / 55→0.984 / 100→1.20
}

/** 在给定 engagement 下的会员目标数 */
export function fanClubTargetMembers(s: GameState, artist: Artist, tier: FanClubTierDef, channel: FanClubChannelDef, engagement: number): number {
  const pool = superfanPool(s, artist);
  return Math.max(0, Math.round(pool * tier.takeRate * fanChannelReach(artist, channel) * fanEngagementFactor(engagement)));
}

export function fanClubPreview(s: GameState, artist: Artist | undefined | null, tierId: string, channelId: string): FanClubPreview {
  const tier = fanTierById(tierId);
  const channel = fanChannelById(channelId);
  const empty: FanClubPreview = {
    ok: false, price: 0, currencyNote: '', cycle: 'monthly', cycleMult: 1, setupFee: 0, companyShare: 0, pool: 0,
    targetMembers: 0, initialMembers: 0, monthlyGross: 0, weeklyGross: 0, weeklyNet: 0, netFactor: 0,
    platformFee: 0, paymentFee: 0, perkCost: 0, regionReach: 0, churnWeeklyPct: 0, desc: '',
  };
  if (!artist) return { ...empty, reason: '找不到该艺人' };
  if (!tier) return { ...empty, reason: '找不到该会员档位' };
  if (!channel) return { ...empty, reason: '找不到该运营渠道' };
  const year = s.date.year;
  const price = fanPrice99(tier.priceBase2020, year);
  const cycleMult = channel.cycle === 'annual' ? FAN_ANNUAL_PAID_MONTHS / 12 : 1;
  const sc = dollarScale(year);
  const setupFee = Math.round(channel.setupBase2020 * sc / 50) * 50;
  const companyShare = fanShareFor(artist);
  const pool = superfanPool(s, artist);
  const regionReach = fanChannelReach(artist, channel);
  const engagement = 55; // 开通常见初始 engagement
  const targetMembers = fanClubTargetMembers(s, artist, tier, channel, engagement);
  const initialMembers = Math.max(1, Math.round(targetMembers * 0.42));
  const netAfterCosts = clamp(1 - channel.platformFee - channel.paymentFee - channel.perkCost, 0, 1);
  const weeklyGross = targetMembers * price * cycleMult * 12 / 52;
  const weeklyNet = weeklyGross * netAfterCosts * companyShare;
  const churnWeeklyPct = tier.churnWeekly * channel.churnMult * 100;
  const info: FanClubPreview = {
    ...empty, ok: false, tier, channel, price, cycle: channel.cycle, cycleMult, setupFee, companyShare, pool, targetMembers, initialMembers,
    monthlyGross: weeklyGross * 52 / 12, weeklyGross, weeklyNet, netFactor: netAfterCosts * companyShare,
    platformFee: channel.platformFee, paymentFee: channel.paymentFee, perkCost: channel.perkCost, regionReach,
    churnWeeklyPct,
    currencyNote: channel.cycle === 'annual'
      ? `${fmtPrice(price)}/月等价 × ${FAN_ANNUAL_PAID_MONTHS} 个月年费（${fmtPrice(price * FAN_ANNUAL_PAID_MONTHS)}/年，约 ${12 - FAN_ANNUAL_PAID_MONTHS} 个月免费）`
      : `${fmtPrice(price)}/月（按周折算 ×12/52）`,
    desc: tier.desc,
  };
  const blocker = fanOperationBlocker(artist);
  if (blocker) return { ...info, reason: blocker };
  if (year < channel.fromYear) return { ...info, reason: `${channel.name} 要到 ${channel.fromYear} 年才可用（当前 ${year} 年）` };
  if (companyShare <= 0) return { ...info, reason: '当前合约没有粉丝直营分成权益' };
  if (pool <= 0) return { ...info, reason: '暂无可付费超级粉丝池（需更高死忠粉 / 粉圈口碑）' };
  return { ...info, ok: true };
}

export interface FanClubLaunchResult {
  ok: boolean;
  error?: string;
  message?: string;
  preview?: FanClubPreview;
  setupFee?: number;
}

export function launchFanClub(s: GameState, artistId: string, tierId: string, channelId: string): FanClubLaunchResult {
  const artist = s.artists.find((a) => a.id === artistId);
  if (!artist) return { ok: false, error: '找不到该艺人' };
  const pv = fanClubPreview(s, artist, tierId, channelId);
  if (!pv.ok || !pv.tier || !pv.channel) return { ok: false, error: pv.reason ?? '无法开通会员俱乐部', preview: pv };
  const sf = ensureSuperfanState(artist);
  if (sf.membership?.active) return { ok: false, error: '该艺人已有进行中的会员俱乐部：请使用「切换会员方案」', preview: pv };
  if (s.label.cash < pv.setupFee) return { ok: false, error: `现金不足以支付会员开通成本 ${fmtUsd(pv.setupFee)}（当前 ${fmtUsd(s.label.cash)}）`, preview: pv };
  if (pv.setupFee > 0) {
    s.label.cash -= pv.setupFee;
    s.label.totalCosts = (s.label.totalCosts ?? 0) + pv.setupFee;
  }
  const nowAbs = s.date.absWeek;
  const mem: FanClubMembershipState = {
    active: true, tierId: pv.tier.id, channelId: pv.channel.id, price: pv.price,
    members: pv.initialMembers, startedAbsWeek: nowAbs, engagement: 55,
    lastGross: 0, lastRevenue: 0, lastChurn: 0, lastAdded: 0, totalGross: 0, totalRevenue: 0, totalChurned: 0, weeklyLog: [],
  };
  sf.membership = mem;
  fanNews(s, `💎 ${artist.name} 开通「${pv.tier.name}」会员俱乐部`, 'good',
    `${pv.channel.icon} ${pv.channel.name}：${pv.currencyNote}；目标会员约 ${pv.targetMembers.toLocaleString()} 人，开通首周先转化约 ${pv.initialMembers.toLocaleString()} 人（超级粉丝池 ${pv.pool.toLocaleString()}）。扣除平台 ${Math.round(pv.platformFee * 100)}% / 支付 ${(pv.paymentFee * 100).toFixed(1)}% / 权益 ${Math.round(pv.perkCost * 100)}% 后，再按公司 ${Math.round(pv.companyShare * 100)}% 分成；目标状态周净收入约 ${fmtUsd(pv.weeklyNet)}。${pv.setupFee > 0 ? `开通成本 ${fmtUsd(pv.setupFee)}。` : ''}记得持续发布会员专属内容、发片与巡演来维持 engagement。`, 'player', '💎');
  return {
    ok: true, preview: pv, setupFee: pv.setupFee,
    message: `已开通 ${pv.tier.name}（${pv.channel.short}）：${pv.currencyNote}，初始会员 ${pv.initialMembers.toLocaleString()} 人，目标周净收入约 ${fmtUsd(pv.weeklyNet)}。`,
  };
}

export interface FanClubPlanResult {
  ok: boolean;
  error?: string;
  message?: string;
  preview?: FanClubPreview;
}

/** 切换会员档位 / 渠道：价格弹性导致会员留存变化；渠道迁移可能收开通费；8 周冷却 */
export function changeFanClubPlan(s: GameState, artistId: string, tierId: string, channelId: string): FanClubPlanResult {
  const artist = s.artists.find((a) => a.id === artistId);
  if (!artist) return { ok: false, error: '找不到该艺人' };
  const sf = ensureSuperfanState(artist);
  const mem = sf.membership;
  if (!mem?.active) return { ok: false, error: '尚未开通会员俱乐部' };
  const pv = fanClubPreview(s, artist, tierId, channelId);
  if (!pv.ok || !pv.tier || !pv.channel) return { ok: false, error: pv.reason ?? '无法切换方案', preview: pv };
  if (mem.tierId === pv.tier.id && mem.channelId === pv.channel.id) return { ok: false, error: '当前已是该会员方案', preview: pv };
  if ((mem.lastPlanChangeAbsWeek ?? 0) > 0 && mem.lastPlanChangeAbsWeek! > s.date.absWeek) return { ok: false, error: `会员方案冷却中：还需 ${mem.lastPlanChangeAbsWeek! - s.date.absWeek} 周才能再次切换`, preview: pv };
  const channelChanged = mem.channelId !== pv.channel.id;
  const setupFee = channelChanged ? pv.setupFee : 0;
  if (s.label.cash < setupFee) return { ok: false, error: `现金不足以支付渠道迁移成本 ${fmtUsd(setupFee)}`, preview: pv };
  // 价格弹性：会员按 (新价/旧价)^−0.55 留存；渠道迁移另 ×0.94
  const oldMonthly = Math.max(0.01, mem.price);
  const newMonthly = Math.max(0.01, pv.price);
  const priceRatio = newMonthly / oldMonthly;
  const retain = clamp(Math.pow(priceRatio, -0.55), 0.45, 1.12) * (channelChanged ? 0.94 : 1);
  const oldMembers = mem.members;
  const newMembers = Math.max(0, Math.round(oldMembers * retain));
  if (setupFee > 0) {
    s.label.cash -= setupFee;
    s.label.totalCosts = (s.label.totalCosts ?? 0) + setupFee;
  }
  const backlash = priceRatio > 1.4;
  mem.tierId = pv.tier.id;
  mem.channelId = pv.channel.id;
  mem.price = pv.price;
  mem.members = newMembers;
  mem.lastPlanChangeAbsWeek = s.date.absWeek + 8;
  if (backlash) {
    artist.fandomRep = clamp((artist.fandomRep ?? 55) - 0.6, 0, 100);
    artist.happiness = clamp((artist.happiness ?? 60) - 1.2, 0, 100);
  }
  fanNews(s, `💎 ${artist.name} 会员方案切换为「${pv.tier.name}」`, backlash ? 'info' : 'good',
    `${pv.channel.icon} ${pv.channel.short} · ${pv.currencyNote}；价格变化 ×${priceRatio.toFixed(2)}，会员由 ${oldMembers.toLocaleString()} 人调整为 ${newMembers.toLocaleString()} 人（留存 ${(retain * 100).toFixed(1)}%）${channelChanged ? '（渠道迁移流失 + 迁移成本 ' + fmtUsd(setupFee) + '）' : ''}。${backlash ? '提价超过 40%，部分粉丝不满：粉圈口碑 −0.6 / 快乐 −1.2。' : ''}8 周内不能再次切换方案。`, 'player', '💎');
  return {
    ok: true, preview: pv,
    message: `已切换到 ${pv.tier.name}（${pv.channel.short}）：会员 ${newMembers.toLocaleString()} 人（留存 ${(retain * 100).toFixed(0)}%），${backlash ? '提价引发不满，' : ''}8 周冷却。`,
  };
}

export function closeFanClub(s: GameState, artistId: string): { ok: boolean; error?: string; message?: string } {
  const artist = s.artists.find((a) => a.id === artistId);
  if (!artist) return { ok: false, error: '找不到该艺人' };
  const mem = artist.superfan?.membership;
  if (!mem?.active) return { ok: false, error: '当前没有进行中的会员俱乐部' };
  const lost = mem.members;
  mem.active = false;
  mem.members = 0;
  artist.fandomRep = clamp((artist.fandomRep ?? 55) - 0.5, 0, 100);
  artist.happiness = clamp((artist.happiness ?? 60) - 1, 0, 100);
  fanNews(s, `💔 ${artist.name} 关闭会员俱乐部`, 'bad', `停止运营付费会员，${lost.toLocaleString()} 名会员流失；粉圈口碑 −0.5 / 快乐 −1。已收收入保留，但未来不再产生订阅收入。`, 'player', '💔');
  return { ok: true, message: `已关闭会员俱乐部（${lost.toLocaleString()} 名会员流失，粉圈口碑 −0.5）。` };
}

/* ---------------------------------- 会员专属内容 ---------------------------------- */

export interface FanContentDef {
  id: string;
  name: string;
  icon: string;
  costBase2020: number;
  engagement: number;
  cooldownWeeks: number;
  energyDrain: number;
  desc: string;
}

export const FAN_CONTENT_DEFS: FanContentDef[] = [
  { id: 'behind', name: '幕后 Vlog / 花絮', icon: '🎬', costBase2020: 280, engagement: 12, cooldownWeeks: 3, energyDrain: 1, desc: '录音室 / 排练 / 拍摄幕后：成本中等，engagement +12，3 周冷却。' },
  { id: 'demo', name: '未公开 Demo / 小样', icon: '🎵', costBase2020: 120, engagement: 9, cooldownWeeks: 2, energyDrain: 0, desc: '放出一段未发行的小样或早期版本：成本低，engagement +9，2 周冷却。' },
  { id: 'qa', name: '语音 Q&A / 会员来信', icon: '🎙️', costBase2020: 80, engagement: 7, cooldownWeeks: 2, energyDrain: 1, desc: '回答会员提问、念会员来信：便宜高频，engagement +7，2 周冷却。' },
  { id: 'live', name: '会员专属直播 / 听歌会', icon: '📡', costBase2020: 750, engagement: 16, cooldownWeeks: 4, energyDrain: 3, desc: '仅会员可见的直播、线上听歌会或 Q&A：成本最高、engagement +16，4 周冷却，消耗体力。' },
  { id: 'poll', name: '投票 / 互动话题', icon: '🗳️', costBase2020: 30, engagement: 4, cooldownWeeks: 1, energyDrain: 0, desc: '低成本的日常互动：engagement +4，1 周冷却。' },
];

export function fanContentById(id: string | undefined | null): FanContentDef | undefined {
  return FAN_CONTENT_DEFS.find((x) => x.id === id);
}

export interface FanContentQuote {
  ok: boolean;
  reason?: string;
  def?: FanContentDef;
  cost: number;
  engagementGain: number;
  nextAbsWeek: number;
  desc?: string;
}

export function fanContentQuote(s: GameState, artist: Artist | undefined | null, contentId: string): FanContentQuote {
  const def = fanContentById(contentId);
  const empty: FanContentQuote = { ok: false, cost: 0, engagementGain: 0, nextAbsWeek: 0 };
  if (!artist || !def) return { ...empty, reason: '找不到该会员内容类型' };
  const mem = artist.superfan?.membership;
  const cost = Math.round(def.costBase2020 * dollarScale(s.date.year));
  const info: FanContentQuote = { ...empty, def, cost, engagementGain: def.engagement, nextAbsWeek: s.date.absWeek + def.cooldownWeeks, desc: def.desc };
  if (!mem?.active) return { ...info, reason: '尚未开通会员俱乐部' };
  const cds = artist.superfan?.cooldowns ?? {};
  const anyUntil = cds['content:any'] ?? 0;
  if (anyUntil > 0 && anyUntil > s.date.absWeek) return { ...info, reason: `本周已发布过会员内容（冷却至第 ${anyUntil} 周）` };
  const until = cds[`content:${def.id}`] ?? 0;
  if (until > 0 && until > s.date.absWeek) return { ...info, reason: `${def.name} 冷却中：还需 ${until - s.date.absWeek} 周` };
  if ((artist.energy ?? 0) < def.energyDrain + 5) return { ...info, reason: '艺人当前体力过低，无法拍摄 / 直播会员内容' };
  if (s.label.cash < cost) return { ...info, reason: `现金不足 ${fmtUsd(cost)}` };
  return { ...info, ok: true };
}

export function publishFanContent(s: GameState, artistId: string, contentId: string): { ok: boolean; error?: string; message?: string; cost?: number; engagement?: number } {
  const artist = s.artists.find((a) => a.id === artistId);
  const q = fanContentQuote(s, artist, contentId);
  if (!q.ok || !artist || !q.def) return { ok: false, error: q.reason ?? '无法发布会员内容' };
  const sf = ensureSuperfanState(artist);
  const mem = sf.membership!;
  if (q.cost > 0) {
    s.label.cash -= q.cost;
    s.label.totalCosts = (s.label.totalCosts ?? 0) + q.cost;
  }
  mem.engagement = clamp(mem.engagement + q.engagementGain, 0, 100);
  mem.lastContentAbsWeek = s.date.absWeek;
  sf.cooldowns = sf.cooldowns ?? {};
  sf.cooldowns[`content:${q.def.id}`] = q.nextAbsWeek;
  sf.cooldowns['content:any'] = s.date.absWeek + 1;
  artist.energy = clamp((artist.energy ?? 60) - q.def.energyDrain, 0, 100);
  artist.fandomRep = clamp((artist.fandomRep ?? 55) + 0.08, 0, 100);
  artist.happiness = clamp((artist.happiness ?? 60) + 0.2, 0, 100);
  fanNews(s, `💎 ${artist.name} 发布会员专属内容：${q.def.icon} ${q.def.name}`, 'info',
    `成本 ${fmtUsd(q.cost)}；engagement +${q.engagementGain} → ${Math.round(mem.engagement)}/100；${q.def.desc} 会员内容越持续，churn 越低、目标会员数越高（但每周仅 1 条，按类型冷却）。`, 'player', '💎');
  return { ok: true, cost: q.cost, engagement: mem.engagement, message: `已发布 ${q.def.name}（${fmtUsd(q.cost)}）：engagement +${q.engagementGain} → ${Math.round(mem.engagement)}/100。` };
}

/* ---------------------------------- 一次性 D2C 粉丝限定掉落 ---------------------------------- */

export interface FanDropDef {
  id: string;
  name: string;
  icon: string;
  fromYear: number;
  minFame: number;
  unitCost2020: number;
  price2020: number;
  setup2020: number;
  penetration: number;     // 占 superfanPool 需求
  fanPen: number;          // 普通粉丝额外需求系数
  qtyOptions: number[];
  selloutRep: number;
  desc: string;
}

export const FAN_DROP_DEFS: FanDropDef[] = [
  { id: 'polaroid', name: '签名拍立得套装', icon: '📸', fromYear: 2005, minFame: 10, unitCost2020: 4.5, price2020: 22, setup2020: 500, penetration: 0.028, fanPen: 0.00002, qtyOptions: [150, 300, 600, 1200], selloutRep: 0.35, desc: '亲签拍立得 / 签名照 + 保护套：中低客单、高粉丝情感价值；需预估数量，未售出库存成本沉没。' },
  { id: 'photocard', name: '会员限定随机小卡', icon: '🃏', fromYear: 2012, minFame: 15, unitCost2020: 3.2, price2020: 18, setup2020: 600, penetration: 0.045, fanPen: 0.00003, qtyOptions: [200, 500, 1000, 2500], selloutRep: 0.45, desc: '随机小卡 + 隐藏签名卡（K-pop / 偶像商法）：需求高、复购强，但频繁掉落会被批“割韭菜”。' },
  { id: 'boxset', name: 'D2C 签名典藏礼盒', icon: '🎁', fromYear: 2010, minFame: 30, unitCost2020: 24, price2020: 89, setup2020: 900, penetration: 0.011, fanPen: 0.000008, qtyOptions: [100, 250, 500, 1000], selloutRep: 0.6, desc: '编号礼盒 + 签名周边 + 独家写真：高客单、低需求，限量售罄能显著提升粉圈口碑与二级溢价。' },
  { id: 'digital', name: '数字典藏包（幕后 + 语音 + 高清现场）', icon: '📱', fromYear: 2008, minFame: 5, unitCost2020: 0, price2020: 9.99, setup2020: 200, penetration: 0.16, fanPen: 0.00012, qtyOptions: [500, 1500, 5000, 20000], selloutRep: 0.15, desc: '零边际成本数字包：需求最广、毛利高，但制作敷衍或定价过高会被批“数字空气”；无库存成本，仅一次性上架费。' },
  { id: 'zine', name: '限定摄影集 / Zine', icon: '📖', fromYear: 2000, minFame: 12, unitCost2020: 8.5, price2020: 32, setup2020: 700, penetration: 0.016, fanPen: 0.000012, qtyOptions: [150, 400, 800, 1600], selloutRep: 0.4, desc: '独立编辑摄影集 / 歌词手稿 Zine：制作成本中等，库存风险可控，适合建立“作者型”粉丝认同。' },
];

export function fanDropById(id: string | undefined | null): FanDropDef | undefined {
  return FAN_DROP_DEFS.find((d) => d.id === id);
}

export const FAN_DROP_BACKLASH_WINDOW = 26;
export const FAN_DROP_COOLDOWN_WEEKS = 4;
export const FAN_DROP_MAX_RECENT = 4;

function recentDropCount(artist: Artist, absWeek: number): number {
  const arr = artist.superfan?.dropWeeks ?? [];
  return arr.filter((w) => absWeek - w <= FAN_DROP_BACKLASH_WINDOW).length;
}

function dropFatigueMult(recentDrops: number): number {
  return [1, 0.82, 0.66, 0.50, 0.36][clamp(Math.floor(recentDrops), 0, 4)] ?? 0.36;
}

export interface FanDropQuote {
  ok: boolean;
  reason?: string;
  def?: FanDropDef;
  qty: number;
  unitPrice: number;
  unitCost: number;
  setupFee: number;
  totalCost: number;
  expectedDemand: number;
  expectedSold: number;
  expectedSellThrough: number;
  expectedGross: number;
  expectedNet: number;
  expectedCompany: number;
  expectedProfit: number;
  fatigueMult: number;
  recentDrops: number;
  companyShare: number;
  desc?: string;
}

export function fanDropQuote(s: GameState, artist: Artist | undefined | null, dropId: string, qtyRaw: number): FanDropQuote {
  const def = fanDropById(dropId);
  const qty = Math.max(0, Math.floor(Number.isFinite(qtyRaw) ? qtyRaw : 0));
  const empty: FanDropQuote = {
    ok: false, qty, unitPrice: 0, unitCost: 0, setupFee: 0, totalCost: 0, expectedDemand: 0, expectedSold: 0, expectedSellThrough: 0,
    expectedGross: 0, expectedNet: 0, expectedCompany: 0, expectedProfit: 0, fatigueMult: 1, recentDrops: 0, companyShare: 0,
  };
  if (!artist || !def) return { ...empty, reason: '找不到该掉落商品' };
  const year = s.date.year;
  const sc = dollarScale(year);
  const price = fanPrice99(def.price2020, year);
  const unitCost = def.unitCost2020 * sc;
  const setupFee = Math.round(def.setup2020 * sc / 50) * 50;
  const totalCost = Math.round(qty * unitCost + setupFee);
  const companyShare = fanShareFor(artist);
  const pool = superfanPool(s, artist);
  const recent = recentDropCount(artist, s.date.absWeek);
  const fatigueMult = dropFatigueMult(recent);
  const fandomFactor = 0.8 + clamp(Number.isFinite(artist.fandomRep) ? artist.fandomRep : 55, 0, 100) / 250;
  const memBoost = artist.superfan?.membership?.active ? 1.10 : 1;
  const expectedDemand = Math.max(0, (pool * def.penetration + Math.max(0, artist.fans ?? 0) * def.fanPen) * fandomFactor * memBoost * fatigueMult);
  const expectedSold = Math.min(qty, Math.round(expectedDemand));
  const expectedGross = expectedSold * price;
  const expectedNet = expectedGross * 0.90; // D2C 平台 + 支付 + 履约约 10%
  const expectedCompany = expectedNet * companyShare;
  const expectedProfit = expectedCompany - totalCost;
  const info: FanDropQuote = {
    ...empty, def, qty, unitPrice: price, unitCost, setupFee, totalCost, expectedDemand, expectedSold,
    expectedSellThrough: qty > 0 ? expectedSold / qty : 0, expectedGross, expectedNet, expectedCompany, expectedProfit,
    fatigueMult, recentDrops: recent, companyShare, desc: def.desc,
  };
  const blocker = fanOperationBlocker(artist);
  if (blocker) return { ...info, reason: blocker };
  if (year < def.fromYear) return { ...info, reason: `${def.name} 要到 ${def.fromYear} 年才流行（当前 ${year} 年）` };
  if ((artist.fame ?? 0) < def.minFame) return { ...info, reason: `名气不足：${def.name} 需名气 ≥ ${def.minFame}（当前 ${Math.round(artist.fame ?? 0)}）` };
  if (!def.qtyOptions.includes(qty)) return { ...info, reason: `数量需为 ${def.qtyOptions.join(' / ')} 之一` };
  const cd = artist.superfan?.cooldowns?.['drop'] ?? 0;
  if (cd > 0 && cd > s.date.absWeek) return { ...info, reason: `掉落冷却中：还需 ${cd - s.date.absWeek} 周（每 ${FAN_DROP_COOLDOWN_WEEKS} 周最多 1 次掉落）` };
  if (recent >= FAN_DROP_MAX_RECENT) return { ...info, reason: `近 ${FAN_DROP_BACKLASH_WINDOW} 周已做 ${recent} 次掉落，粉丝疲劳：需等待旧掉落过期后再办` };
  if (s.label.cash < totalCost) return { ...info, reason: `现金不足以支付备货 / 上架成本 ${fmtUsd(totalCost)}（当前 ${fmtUsd(s.label.cash)}）` };
  return { ...info, ok: true };
}

export interface FanDropResult {
  ok: boolean;
  error?: string;
  message?: string;
  record?: FanDropRecord;
  sold?: number;
  companyRevenue?: number;
  profit?: number;
}

export function runFanDrop(s: GameState, artistId: string, dropId: string, qtyRaw: number, rng: Rng): FanDropResult {
  const artist = s.artists.find((a) => a.id === artistId);
  const def = fanDropById(dropId);
  const q = fanDropQuote(s, artist, dropId, qtyRaw);
  if (!q.ok || !artist || !def) return { ok: false, error: q.reason ?? '无法执行粉丝掉落' };
  const previousRecent = q.recentDrops;
  const totalCost = q.totalCost;
  s.label.cash -= totalCost;
  s.label.totalCosts = (s.label.totalCosts ?? 0) + totalCost;
  const sellMult = rng.range(0.85, 1.15);
  const sold = Math.min(q.qty, Math.max(0, Math.round(q.expectedDemand * sellMult)));
  const gross = sold * q.unitPrice;
  const net = gross * 0.90;
  const companyRevenue = net * q.companyShare;
  const soldOut = sold >= Math.floor(q.qty * 0.995);
  const sellThrough = q.qty > 0 ? sold / q.qty : 0;
  const cashIn = companyRevenue;
  s.label.cash += cashIn;
  s.label.totalRevenue = (s.label.totalRevenue ?? 0) + cashIn;
  artist.contract.totalEarned = (artist.contract.totalEarned ?? 0) + companyRevenue;
  recoupAdvanceFromAncillary(artist, companyRevenue, q.companyShare);
  const sf = ensureSuperfanState(artist);
  const profit = companyRevenue - totalCost;
  const rec: FanDropRecord = {
    id: `fdr${s.seq++}`, dropId: def.id, name: def.name, icon: def.icon, absWeek: s.date.absWeek, year: s.date.year,
    qty: q.qty, sold, unitPrice: q.unitPrice, unitCost: q.unitCost, gross, net, companyRevenue, profit, soldOut, backlash: false,
  };
  // 粉丝情绪：售罄且不过密 → 口碑上升；近 26 周第 3 次起被视为“割韭菜”；滞销 → 失望
  if (previousRecent >= 2) {
    rec.backlash = true;
    artist.fandomRep = clamp((artist.fandomRep ?? 55) - 0.35, 0, 100);
    artist.happiness = clamp((artist.happiness ?? 60) - 0.3, 0, 100);
  } else if (soldOut) {
    const repGain = def.selloutRep * clamp(q.fatigueMult + 0.35, 0.35, 1);
    artist.fandomRep = clamp((artist.fandomRep ?? 55) + repGain, 0, 100);
    artist.buzz = clamp((artist.buzz ?? 25) + 2, 0, 100);
    artist.happiness = clamp((artist.happiness ?? 60) + 0.6, 0, 100);
  } else if (sellThrough < 0.5) {
    artist.fandomRep = clamp((artist.fandomRep ?? 55) - 0.3, 0, 100);
    artist.happiness = clamp((artist.happiness ?? 60) - 0.5, 0, 100);
  }
  sf.drops!.push(rec);
  if (sf.drops!.length > 60) sf.drops!.shift();
  sf.dropWeeks!.push(s.date.absWeek);
  sf.dropWeeks = sf.dropWeeks!.filter((w) => s.date.absWeek - w <= 78);
  sf.cooldowns = sf.cooldowns ?? {};
  sf.cooldowns['drop'] = s.date.absWeek + FAN_DROP_COOLDOWN_WEEKS;
  sf.totalRevenue = (sf.totalRevenue ?? 0) + companyRevenue;
  sf.totalGross = (sf.totalGross ?? 0) + gross;
  const sellPct = Math.round(sellThrough * 100);
  const tone: 'good' | 'bad' | 'info' = soldOut && !rec.backlash ? 'good' : sellThrough < 0.5 ? 'bad' : 'info';
  const note = rec.backlash
    ? `近 ${FAN_DROP_BACKLASH_WINDOW} 周第 ${previousRecent + 1} 次掉落，粉丝抱怨“割韭菜”：粉圈口碑 −0.35（售罄也不再加口碑）。`
    : soldOut ? `限量售罄！粉圈口碑 +${(def.selloutRep * clamp(q.fatigueMult + 0.35, 0.35, 1)).toFixed(2)}、话题 +2；二级市场可能出现溢价。`
      : sellThrough < 0.5 ? '去化不足一半：库存积压、粉丝失望（粉圈口碑 −0.3 / 快乐 −0.5）。' : '去化尚可，未售库存转为沉没成本。';
  fanNews(s, `${def.icon} ${artist.name} D2C 限定掉落：${def.name}`, tone,
    `备货 ${q.qty.toLocaleString()} 份 · 售出 ${sold.toLocaleString()} 份（去化 ${sellPct}%）· 单价 ${fmtPrice(q.unitPrice)}。粉丝端流水 ${fmtUsd(gross)}，扣平台/支付/履约 10% 后 ${fmtUsd(net)}，公司按 ${Math.round(q.companyShare * 100)}% 分成实收 ${fmtUsd(companyRevenue)}；备货/上架成本 ${fmtUsd(totalCost)}，净收益 ${fmtUsd(profit)}。${note} 掉落冷却 ${FAN_DROP_COOLDOWN_WEEKS} 周，近 ${FAN_DROP_BACKLASH_WINDOW} 周已 ${previousRecent + 1} 次。`, 'player', def.icon);
  return {
    ok: true, record: rec, sold, companyRevenue, profit,
    message: `D2C 掉落「${def.name}」售出 ${sold.toLocaleString()}/${q.qty.toLocaleString()}（${sellPct}%）：公司实收 ${fmtUsd(companyRevenue)}，净收益 ${fmtUsd(profit)}。${note}`,
  };
}

/* ---------------------------------- VIP 粉丝体验 ---------------------------------- */

export interface FanExperiencePackageDef { id: string; label: string; slots: number; }
export interface FanExperienceDef {
  id: string;
  name: string;
  icon: string;
  fromYear: number;
  requiresTour?: boolean;
  price2020: number;
  opsBase2020: number;
  perSlotCost2020: number;
  baseEnergy: number;
  energyPerSlot: number;
  penetration: number;
  repGain: number;
  happinessGain: number;
  buzzGain: number;
  packages: FanExperiencePackageDef[];
  desc: string;
}

export const FAN_EXPERIENCE_DEFS: FanExperienceDef[] = [
  {
    id: 'video_call', name: '线上 1v1 视频通话', icon: '📹', fromYear: 2020, price2020: 180,
    opsBase2020: 500, perSlotCost2020: 6, baseEnergy: 4, energyPerSlot: 0.18, penetration: 0.045, repGain: 0.5, happinessGain: 1.8, buzzGain: 3,
    packages: [{ id: 'small', label: '10 人', slots: 10 }, { id: 'medium', label: '30 人', slots: 30 }, { id: 'large', label: '80 人', slots: 80 }],
    desc: '疫情后爆发的付费 1v1 视频见面（Cameo / Zoom 式）：每场 3–8 分钟，高情感价值、高客单；极耗精力与情绪劳动，私人信息与 parasocial（单向依恋）风险高。',
  },
  {
    id: 'group_call', name: '线上粉丝群聊 / 语音见面会', icon: '💬', fromYear: 2018, price2020: 35,
    opsBase2020: 400, perSlotCost2020: 1.2, baseEnergy: 3, energyPerSlot: 0.012, penetration: 0.14, repGain: 0.35, happinessGain: 1.2, buzzGain: 2.5,
    packages: [{ id: 'small', label: '100 人', slots: 100 }, { id: 'medium', label: '300 人', slots: 300 }, { id: 'large', label: '800 人', slots: 800 }],
    desc: 'Discord / Zoom 群聊或语音 Q&A：低客单、走量，粉丝参与感强；适合维持社群热度，收益有限。',
  },
  {
    id: 'soundcheck', name: 'Soundcheck 彩排观摩 VIP', icon: '🎤', fromYear: 1998, requiresTour: true, price2020: 120,
    opsBase2020: 1800, perSlotCost2020: 2.2, baseEnergy: 2, energyPerSlot: 0.012, penetration: 0.065, repGain: 0.4, happinessGain: 1.4, buzzGain: 2,
    packages: [{ id: 'small', label: '50 人', slots: 50 }, { id: 'medium', label: '150 人', slots: 150 }, { id: 'large', label: '400 人', slots: 400 }],
    desc: '巡演当日开放彩排 / Soundcheck 观摩（VIP 套票经典权益）：需艺人正在巡演；场地安防与动线成本高，但粉丝口碑与现场期待感强。',
  },
  {
    id: 'meet_greet', name: '线下签名 / Meet & Greet', icon: '✍️', fromYear: 1995, price2020: 95,
    opsBase2020: 1600, perSlotCost2020: 5.5, baseEnergy: 5, energyPerSlot: 0.025, penetration: 0.075, repGain: 0.45, happinessGain: 1.5, buzzGain: 2.5,
    packages: [{ id: 'small', label: '80 人', slots: 80 }, { id: 'medium', label: '250 人', slots: 250 }, { id: 'large', label: '600 人', slots: 600 }],
    desc: '线下签名会 / Meet & Greet：面对面互动最强，但场地、安保、排队与艺人疲劳成本高；场次过大易出现体验缩水与黄牛。',
  },
  {
    id: 'fan_sign', name: '签售会 / 握手会（日韩式）', icon: '🤝', fromYear: 1998, price2020: 45,
    opsBase2020: 900, perSlotCost2020: 2.2, baseEnergy: 4, energyPerSlot: 0.016, penetration: 0.16, repGain: 0.35, happinessGain: 1.2, buzzGain: 2,
    packages: [{ id: 'small', label: '200 人', slots: 200 }, { id: 'medium', label: '500 人', slots: 500 }, { id: 'large', label: '1200 人', slots: 1200 }],
    desc: '日本 / 韩国偶像产业标准的签售会 / 握手会（特典会）：低客单、高参与、提升死忠黏性；在日本 / 韩国市场欢迎度越高需求越强。',
  },
];

export function fanExperienceById(id: string | undefined | null): FanExperienceDef | undefined {
  return FAN_EXPERIENCE_DEFS.find((x) => x.id === id);
}

export interface FanExperienceQuote {
  ok: boolean;
  reason?: string;
  def?: FanExperienceDef;
  pkg?: FanExperiencePackageDef;
  slots: number;
  price: number;
  opsCost: number;
  energyCost: number;
  expectedDemand: number;
  expectedSold: number;
  expectedFill: number;
  expectedGross: number;
  expectedNet: number;
  expectedCompany: number;
  expectedProfit: number;
  companyShare: number;
  touring: boolean;
  desc?: string;
}

export function fanExperienceQuote(s: GameState, artist: Artist | undefined | null, expId: string, packageId: string): FanExperienceQuote {
  const def = fanExperienceById(expId);
  const pkg = def?.packages.find((p) => p.id === packageId);
  const empty: FanExperienceQuote = {
    ok: false, slots: pkg?.slots ?? 0, price: 0, opsCost: 0, energyCost: 0, expectedDemand: 0, expectedSold: 0, expectedFill: 0,
    expectedGross: 0, expectedNet: 0, expectedCompany: 0, expectedProfit: 0, companyShare: 0, touring: false,
  };
  if (!artist || !def || !pkg) return { ...empty, reason: '找不到该粉丝体验类型 / 场次' };
  const year = s.date.year;
  const sc = dollarScale(year);
  const price = fanPrice99(def.price2020, year);
  const opsCost = Math.round((def.opsBase2020 + def.perSlotCost2020 * pkg.slots) * sc / 50) * 50;
  const energyCost = Math.round((def.baseEnergy + def.energyPerSlot * pkg.slots) * 10) / 10;
  const companyShare = fanShareFor(artist);
  const touring = isArtistTouringNow(s, artist);
  const pool = superfanPool(s, artist);
  const fandomFactor = 0.8 + clamp(Number.isFinite(artist.fandomRep) ? artist.fandomRep : 55, 0, 100) / 250;
  const memBoost = artist.superfan?.membership?.active ? 1.10 : 1;
  const tourBoost = touring ? 1.12 : 1;
  const regionFit = def.id === 'fan_sign' ? 1 + (jpKrMax(artist) / 100) * 0.9 : 1;
  const expectedDemand = Math.max(0, pool * def.penetration * fandomFactor * memBoost * tourBoost * regionFit);
  const expectedSold = Math.min(pkg.slots, Math.round(expectedDemand));
  const expectedFill = pkg.slots > 0 ? expectedSold / pkg.slots : 0;
  const expectedGross = expectedSold * price;
  const expectedNet = expectedGross * 0.88; // 票务 / 支付 / 平台约 12%
  const expectedCompany = expectedNet * companyShare;
  const expectedProfit = expectedCompany - opsCost;
  const info: FanExperienceQuote = {
    ...empty, def, pkg, slots: pkg.slots, price, opsCost, energyCost, expectedDemand, expectedSold, expectedFill,
    expectedGross, expectedNet, expectedCompany, expectedProfit, companyShare, touring, desc: def.desc,
  };
  const blocker = fanOperationBlocker(artist);
  if (blocker) return { ...info, reason: blocker };
  if (year < def.fromYear) return { ...info, reason: `${def.name} 要到 ${def.fromYear} 年才可用（当前 ${year} 年）` };
  if (def.requiresTour && !touring) return { ...info, reason: `${def.name} 需要艺人正在巡演（进行中的巡演）` };
  if (hasSevereCondition(artist)) return { ...info, reason: '艺人有严重身心状况，不适合举办粉丝体验活动，请先治疗休养' };
  if ((artist.energy ?? 0) < energyCost + 10) return { ...info, reason: `艺人当前体力不足（${Math.round(artist.energy ?? 0)} < ${Math.ceil(energyCost + 10)}），无法完成该体验` };
  const cd = artist.superfan?.cooldowns?.[`exp:${def.id}`] ?? 0;
  if (cd > 0 && cd > s.date.absWeek) return { ...info, reason: `${def.name} 冷却中：还需 ${cd - s.date.absWeek} 周` };
  if (s.label.cash < opsCost) return { ...info, reason: `现金不足以支付活动执行成本 ${fmtUsd(opsCost)}（当前 ${fmtUsd(s.label.cash)}）` };
  return { ...info, ok: true };
}

export interface FanExperienceResult {
  ok: boolean;
  error?: string;
  message?: string;
  record?: FanExperienceRecord;
}

export function offerFanExperience(s: GameState, artistId: string, expId: string, packageId: string, rng: Rng): FanExperienceResult {
  const artist = s.artists.find((a) => a.id === artistId);
  const q = fanExperienceQuote(s, artist, expId, packageId);
  if (!q.ok || !artist || !q.def || !q.pkg) return { ok: false, error: q.reason ?? '无法举办粉丝体验' };
  s.label.cash -= q.opsCost;
  s.label.totalCosts = (s.label.totalCosts ?? 0) + q.opsCost;
  const sold = Math.min(q.slots, Math.max(0, Math.round(q.expectedDemand * rng.range(0.85, 1.15))));
  const fill = q.slots > 0 ? sold / q.slots : 0;
  const gross = sold * q.price;
  const net = gross * 0.88;
  const companyRevenue = net * q.companyShare;
  s.label.cash += companyRevenue;
  s.label.totalRevenue = (s.label.totalRevenue ?? 0) + companyRevenue;
  artist.contract.totalEarned = (artist.contract.totalEarned ?? 0) + companyRevenue;
  recoupAdvanceFromAncillary(artist, companyRevenue, q.companyShare);
  artist.energy = clamp((artist.energy ?? 60) - q.energyCost, 0, 100);
  artist.stress = clamp((artist.stress ?? 10) + 2, 0, 100);
  artist.happiness = clamp((artist.happiness ?? 60) + q.def.happinessGain * clamp(fill + 0.2, 0.2, 1), 0, 100);
  let repDelta = q.def.repGain * clamp(fill, 0, 1);
  let note = '';
  if (fill < 0.5) { repDelta -= 0.3; note = '现场 / 场次空位多、需求不足（空场尴尬）：粉圈口碑额外 −0.3、快乐 −0.5。'; artist.happiness = clamp(artist.happiness - 0.5, 0, 100); }
  else if (fill >= 0.98) { repDelta += 0.2; note = '全部售罄、粉丝体验口碑爆棚：额外 +0.2 粉圈口碑。'; }
  artist.fandomRep = clamp((artist.fandomRep ?? 55) + repDelta, 0, 100);
  artist.buzz = clamp((artist.buzz ?? 25) + q.def.buzzGain * clamp(fill, 0.2, 1), 0, 100);
  const sf = ensureSuperfanState(artist);
  const rec: FanExperienceRecord = {
    id: `fex${s.seq++}`, experienceId: q.def.id, name: q.def.name, icon: q.def.icon, absWeek: s.date.absWeek, year: s.date.year,
    slots: q.slots, sold, price: q.price, gross, cost: q.opsCost, companyRevenue, profit: companyRevenue - q.opsCost, energyCost: q.energyCost, fillRate: fill,
  };
  sf.experiences!.push(rec);
  if (sf.experiences!.length > 60) sf.experiences!.shift();
  sf.cooldowns = sf.cooldowns ?? {};
  sf.cooldowns[`exp:${q.def.id}`] = s.date.absWeek + 8;
  sf.totalRevenue = (sf.totalRevenue ?? 0) + companyRevenue;
  sf.totalGross = (sf.totalGross ?? 0) + gross;
  const fillPct = Math.round(fill * 100);
  fanNews(s, `${q.def.icon} ${artist.name} 举办「${q.def.name}」（${q.pkg.label}）`, fill >= 0.8 ? 'good' : fill < 0.5 ? 'bad' : 'info',
    `售出 ${sold.toLocaleString()}/${q.slots.toLocaleString()}（上座 ${fillPct}%）· 单价 ${fmtPrice(q.price)}。粉丝端流水 ${fmtUsd(gross)}，平台/支付约 12% 后 ${fmtUsd(net)}，公司按 ${Math.round(q.companyShare * 100)}% 分成实收 ${fmtUsd(companyRevenue)}；活动成本 ${fmtUsd(q.opsCost)}，净收益 ${fmtUsd(companyRevenue - q.opsCost)}。体力 −${q.energyCost} / 压力 +2；粉圈口碑 ${repDelta >= 0 ? '+' : ''}${repDelta.toFixed(2)}、话题 +${(q.def.buzzGain * clamp(fill, 0.2, 1)).toFixed(1)}。${note} 同类型体验冷却 8 周。`, 'player', q.def.icon);
  return {
    ok: true, record: rec,
    message: `已举办「${q.def.name}」（${q.pkg.label}）：售出 ${sold}/${q.slots}（${fillPct}%），公司实收 ${fmtUsd(companyRevenue)}、净收益 ${fmtUsd(companyRevenue - q.opsCost)}；${note || '粉丝反馈良好。'}`,
  };
}

/* ---------------------------------- 粉丝众筹 / 预购（全有或全无） ---------------------------------- */

export interface FanCampaignTemplateDef {
  id: string;
  name: string;
  icon: string;
  fromYear: number;
  setupBase2020: number;
  participation: number; // 占 superfanPool 的参与率
  avgPledge2020: number;
  platformFee: number;
  paymentFee: number;
  fulfillmentRate: number; // 回报生产 / 履约成本占募资额
  durationWeeks: number;
  desc: string;
}

export const FAN_CAMPAIGN_TEMPLATES: FanCampaignTemplateDef[] = [
  {
    id: 'album_preorder', name: '新专辑预购众筹', icon: '💿', fromYear: 2009, setupBase2020: 1200, participation: 0.022, avgPledge2020: 45,
    platformFee: 0.05, paymentFee: 0.03, fulfillmentRate: 0.22, durationWeeks: 4,
    desc: 'Kickstarter / PledgeMusic 式专辑预购：粉丝以“数字专辑 + 签名版 + 幕后”档位预购；全有或全无（未达目标全额退款）；平台 5% + 支付 3% + 回报履约约 22%。',
  },
  {
    id: 'vinyl_press', name: '限量彩胶压盘众筹', icon: '🎨', fromYear: 2009, setupBase2020: 900, participation: 0.016, avgPledge2020: 55,
    platformFee: 0.05, paymentFee: 0.03, fulfillmentRate: 0.36, durationWeeks: 4,
    desc: '粉丝共同承担彩胶压盘与开版成本：客单价高，但回报（彩胶 + 编号 + 签名）履约成本约 36%。',
  },
  {
    id: 'tour_fund', name: '巡演 / 粉丝专场众筹', icon: '🎫', fromYear: 2012, setupBase2020: 1000, participation: 0.018, avgPledge2020: 38,
    platformFee: 0.05, paymentFee: 0.03, fulfillmentRate: 0.20, durationWeeks: 4,
    desc: '粉丝集资把巡演带到更多城市 / 办粉丝专场：参与率高、回报成本较低（优先购票 / 直播 / 感谢名单），但失败会伤粉丝信心。',
  },
  {
    id: 'photobook', name: '写真集 / 纪念册众筹', icon: '📔', fromYear: 2014, setupBase2020: 700, participation: 0.013, avgPledge2020: 42,
    platformFee: 0.05, paymentFee: 0.03, fulfillmentRate: 0.40, durationWeeks: 4,
    desc: '写真集 / 幕后纪念册：参与率最低、履约成本最高，但核心粉收藏价值强，可做高客单限定。',
  },
];

export function fanCampaignTemplateById(id: string | undefined | null): FanCampaignTemplateDef | undefined {
  return FAN_CAMPAIGN_TEMPLATES.find((t) => t.id === id);
}

export const FAN_CAMPAIGN_GOAL_TIERS = ['safe', 'standard', 'stretch'] as const;
export type FanCampaignGoalTier = typeof FAN_CAMPAIGN_GOAL_TIERS[number];
export const FAN_CAMPAIGN_GOAL_LABELS: Record<FanCampaignGoalTier, string> = { safe: '稳妥目标 ×0.72', standard: '标准目标 ×0.90', stretch: '冲刺目标 ×1.15' };
export const FAN_CAMPAIGN_COOLDOWN_WEEKS = 26;

function campaignProgressMult(tier: FanCampaignGoalTier): number {
  return tier === 'safe' ? 0.72 : tier === 'stretch' ? 1.15 : 0.90;
}

function campaignSuccessProb(goal: number, expected: number): number {
  if (expected <= 0) return 0;
  const ratio = goal / expected;
  if (ratio <= 0.80) return 0.98;
  if (ratio >= 1.22) return 0.02;
  return clamp((1.22 - ratio) / 0.42, 0.02, 0.98);
}

export interface FanCampaignGoalOption {
  tier: FanCampaignGoalTier;
  label: string;
  goal: number;
  successProb: number;
  netIfFunded: number;
}

export interface FanCampaignQuote {
  ok: boolean;
  reason?: string;
  template?: FanCampaignTemplateDef;
  expectedPledged: number;
  expectedBackers: number;
  setupCost: number;
  goalOptions: FanCampaignGoalOption[];
  netIfFunded: number;
  companyShare: number;
  desc?: string;
}

export function fanCampaignQuote(s: GameState, artist: Artist | undefined | null, templateId: string): FanCampaignQuote {
  const tpl = fanCampaignTemplateById(templateId);
  const empty: FanCampaignQuote = { ok: false, expectedPledged: 0, expectedBackers: 0, setupCost: 0, goalOptions: [], netIfFunded: 0, companyShare: 0 };
  if (!artist || !tpl) return { ...empty, reason: '找不到该众筹模板' };
  const year = s.date.year;
  const sc = dollarScale(year);
  const setupCost = Math.round(tpl.setupBase2020 * sc / 50) * 50;
  const pool = superfanPool(s, artist);
  const fandomFactor = 0.8 + clamp(Number.isFinite(artist.fandomRep) ? artist.fandomRep : 55, 0, 100) / 250;
  const memBoost = artist.superfan?.membership?.active ? 1.08 : 1;
  const recentRel = recentLaunchedRelease(s, artist, s.date.absWeek - 52);
  const activityBoost = recentRel ? 1.08 : 1;
  const expectedBackers = Math.max(0, Math.round(pool * tpl.participation * fandomFactor * memBoost * activityBoost));
  const expectedPledged = expectedBackers * tpl.avgPledge2020 * sc * fandomFactor * memBoost * activityBoost;
  const companyShare = fanShareFor(artist);
  const feeFactor = clamp(1 - tpl.platformFee - tpl.paymentFee, 0, 1) * (1 - tpl.fulfillmentRate);
  const netIfFunded = expectedPledged * feeFactor * companyShare;
  const goalOptions: FanCampaignGoalOption[] = FAN_CAMPAIGN_GOAL_TIERS.map((tier) => {
    const mult = campaignProgressMult(tier);
    const rawGoal = expectedPledged * mult;
    const step = rawGoal >= 20000 ? 500 : rawGoal >= 5000 ? 100 : 50;
    const goal = Math.max(300, Math.round(rawGoal / step) * step);
    return { tier, label: FAN_CAMPAIGN_GOAL_LABELS[tier], goal, successProb: campaignSuccessProb(goal, expectedPledged), netIfFunded: goal * feeFactor * companyShare };
  });
  const info: FanCampaignQuote = { ...empty, template: tpl, expectedPledged: Math.round(expectedPledged), expectedBackers, setupCost, goalOptions, netIfFunded, companyShare, desc: tpl.desc };
  const blocker = fanOperationBlocker(artist);
  if (blocker) return { ...info, reason: blocker };
  if (year < tpl.fromYear) return { ...info, reason: `${tpl.name} 要到 ${tpl.fromYear} 年才出现（当前 ${year} 年）` };
  const sf = artist.superfan;
  if (sf?.campaigns?.some((c) => c.status === 'active')) return { ...info, reason: '该艺人已有一场进行中的粉丝众筹（同一时间只能 1 场）' };
  const cd = sf?.cooldowns?.['campaign'] ?? 0;
  if (cd > 0 && cd > s.date.absWeek) return { ...info, reason: `众筹冷却中：还需 ${cd - s.date.absWeek} 周才能再发起` };
  if (expectedBackers < 5 || expectedPledged < 300) return { ...info, reason: '超级粉丝池太小，预计参与人数不足，尚不适合发起众筹' };
  if (s.label.cash < setupCost) return { ...info, reason: `现金不足以支付众筹企划 / 拍摄成本 ${fmtUsd(setupCost)}` };
  return { ...info, ok: true };
}

export interface FanCampaignStartResult {
  ok: boolean;
  error?: string;
  message?: string;
  campaign?: FanCampaignRecord;
}

export function startFanCampaign(s: GameState, artistId: string, templateId: string, goalTier: FanCampaignGoalTier = 'standard'): FanCampaignStartResult {
  const artist = s.artists.find((a) => a.id === artistId);
  const q = fanCampaignQuote(s, artist, templateId);
  if (!q.ok || !artist || !q.template) return { ok: false, error: q.reason ?? '无法发起粉丝众筹' };
  const opt = q.goalOptions.find((o) => o.tier === goalTier);
  if (!opt) return { ok: false, error: '找不到该众筹目标档位' };
  if (s.label.cash < q.setupCost) return { ok: false, error: `现金不足以支付众筹企划成本 ${fmtUsd(q.setupCost)}` };
  s.label.cash -= q.setupCost;
  s.label.totalCosts = (s.label.totalCosts ?? 0) + q.setupCost;
  const sf = ensureSuperfanState(artist);
  const now = s.date.absWeek;
  const rec: FanCampaignRecord = {
    id: `fcp${s.seq++}`, templateId: q.template.id, name: q.template.name, icon: q.template.icon, absWeek: now, year: s.date.year,
    startAbsWeek: now, endAbsWeek: now + q.template.durationWeeks, weeksLeft: q.template.durationWeeks,
    goal: opt.goal, pledged: 0, backers: 0, status: 'active', setupCost: q.setupCost,
    platformFee: q.template.platformFee, fulfillmentRate: q.template.fulfillmentRate,
    expectedTotal: q.expectedPledged, avgPledge: q.template.avgPledge2020 * dollarScale(s.date.year), durationWeeks: q.template.durationWeeks,
  };
  sf.campaigns!.push(rec);
  fanNews(s, `${q.template.icon} ${artist.name} 发起「${q.template.name}」粉丝众筹`, 'info',
    `目标 ${fmtUsd(opt.goal)}（${opt.label}，平台估算达成概率约 ${Math.round(opt.successProb * 100)}%），为期 ${q.template.durationWeeks} 周，全有或全无（未达目标全额退款）。预计支持者约 ${q.expectedBackers.toLocaleString()} 人 / 预计募资约 ${fmtUsd(q.expectedPledged)}；达标后扣平台 ${Math.round(q.template.platformFee * 100)}% + 支付 ${Math.round(q.template.paymentFee * 100)}% + 回报履约 ${Math.round(q.template.fulfillmentRate * 100)}%，再按公司 ${Math.round(q.companyShare * 100)}% 分成。企划 / 拍摄成本 ${fmtUsd(q.setupCost)} 已支付。`, 'player', q.template.icon);
  return {
    ok: true, campaign: rec,
    message: `已发起「${q.template.name}」：目标 ${fmtUsd(opt.goal)}（达成概率约 ${Math.round(opt.successProb * 100)}%），${q.template.durationWeeks} 周后结算（全有或全无），企划成本 ${fmtUsd(q.setupCost)}。`,
  };
}

export function activeFanCampaign(artist: Artist | undefined | null): FanCampaignRecord | undefined {
  return artist?.superfan?.campaigns?.find((c) => c.status === 'active');
}

/* ---------------------------------- 周结算 ---------------------------------- */

function addFanReport(s: GameState, artist: Artist, report: FinanceReport, gross: number, net: number): void {
  if (net <= 0) return;
  report.fanRevenue = (report.fanRevenue ?? 0) + net;
  report.bookingRevenue += net;
  report.revenueTotal += net;
  report.divisions.management.revenue += net;
  artist.contract.totalEarned = (artist.contract.totalEarned ?? 0) + net;
  recoupAdvanceFromAncillary(artist, net, fanShareFor(artist) || 0.2);
  const sf = ensureSuperfanState(artist);
  sf.totalRevenue = (sf.totalRevenue ?? 0) + net;
  sf.totalGross = (sf.totalGross ?? 0) + gross;
}

function processMembershipWeek(s: GameState, artist: Artist, rng: Rng, report: FinanceReport, absWeek: number, year: number, week: number): void {
  const sf = ensureSuperfanState(artist);
  const mem = sf.membership;
  if (!mem?.active) return;
  const tier = fanTierById(mem.tierId);
  const channel = fanChannelById(mem.channelId);
  if (!tier || !channel) return;
  const sc = dollarScale(year);
  // 1) engagement 衰减 + 新作 / 巡演自动加成
  let eng = Math.max(18, mem.engagement * 0.968 - 0.5);
  const latest = latestLaunchedRelease(s, artist);
  if (latest && absWeek - latest.releaseAbsWeek <= 7 && mem.lastReleaseBoostAbsWeek !== latest.releaseAbsWeek) {
    eng = clamp(eng + 12, 0, 100);
    mem.lastReleaseBoostAbsWeek = latest.releaseAbsWeek;
  }
  if (isArtistTouringNow(s, artist)) eng = clamp(eng + 1.2, 0, 100);
  mem.engagement = clamp(eng, 0, 100);
  // 2) 目标会员 / 增长 / 流失
  const target = fanClubTargetMembers(s, artist, tier, channel, mem.engagement);
  const added = Math.max(0, Math.round(Math.max(0, target - mem.members) * 0.075 + target * 0.004));
  const engChurnMult = clamp(1.55 - mem.engagement / 100 * 0.85, 0.70, 1.5);
  const churnRate = clamp(tier.churnWeekly * channel.churnMult * engChurnMult, 0.002, 0.08);
  const churned = Math.min(mem.members, Math.round(mem.members * churnRate));
  const before = mem.members;
  mem.members = Math.max(0, mem.members + added - churned);
  // 3) 收入：公司分成前扣平台 + 支付 + 权益；年费按 10/12 折算
  const cycleMult = channel.cycle === 'annual' ? FAN_ANNUAL_PAID_MONTHS / 12 : 1;
  const gross = mem.members * mem.price * cycleMult * 12 / 52;
  const netFactor = clamp(1 - channel.platformFee - channel.paymentFee - channel.perkCost, 0, 1) * fanShareFor(artist);
  const net = gross * netFactor;
  mem.lastGross = gross; mem.lastRevenue = net; mem.lastChurn = churned; mem.lastAdded = added;
  mem.totalGross = (mem.totalGross ?? 0) + gross;
  mem.totalRevenue = (mem.totalRevenue ?? 0) + net;
  mem.totalChurned = (mem.totalChurned ?? 0) + churned;
  addFanReport(s, artist, report, gross, net);
  if (mem.engagement >= 65) artist.fandomRep = clamp((artist.fandomRep ?? 55) + 0.03, 0, 100);
  else if (mem.engagement < 35) artist.fandomRep = clamp((artist.fandomRep ?? 55) - 0.02, 0, 100);
  mem.weeklyLog = mem.weeklyLog ?? [];
  mem.weeklyLog.push({ absWeek, year, week, members: mem.members, added, churned, gross: Math.round(gross), net: Math.round(net), engagement: Math.round(mem.engagement * 10) / 10 });
  if (mem.weeklyLog.length > 26) mem.weeklyLog.shift();
  // 4) 里程碑新闻
  if (before < 1000 && mem.members >= 1000) {
    fanNews(s, `🎉 ${artist.name} 会员俱乐部突破 1,000 人`, 'good', `付费会员达到 ${mem.members.toLocaleString()} 人；本周订阅流水 ${fmtUsd(gross)}，公司分成 ${fmtUsd(net)}（engagement ${Math.round(mem.engagement)}/100，目标 ${target.toLocaleString()} 人）。`, 'player', '💎');
  } else if (before < 10000 && mem.members >= 10000) {
    fanNews(s, `🎉 ${artist.name} 会员俱乐部突破 10,000 人`, 'good', `付费会员达到 ${mem.members.toLocaleString()} 人；本周订阅流水 ${fmtUsd(gross)}，公司分成 ${fmtUsd(net)}。`, 'player', '💎');
  } else if (before < 100000 && mem.members >= 100000) {
    fanNews(s, `🏆 ${artist.name} 会员俱乐部突破 100,000 人`, 'good', `付费会员达到 ${mem.members.toLocaleString()} 人；本周订阅流水 ${fmtUsd(gross)}，公司分成 ${fmtUsd(net)}。`, 'player', '💎');
  } else if (before >= 500 && mem.members < before * 0.93 && churned > added) {
    fanNews(s, `📉 ${artist.name} 会员流失加快（−${(before - mem.members).toLocaleString()} 人）`, 'bad', `本周新增 ${added.toLocaleString()} / 流失 ${churned.toLocaleString()}（周流失率 ${(churnRate * 100).toFixed(1)}%）；engagement ${Math.round(mem.engagement)}/100。发布会员专属内容、发片或巡演可拉回增长。`, 'player', '💎');
  }
}

function processCampaignWeek(s: GameState, artist: Artist, campaign: FanCampaignRecord, rng: Rng, report: FinanceReport, absWeek: number): void {
  const tpl = fanCampaignTemplateById(campaign.templateId);
  if (!tpl) { campaign.status = 'failed'; campaign.weeksLeft = 0; return; }
  const totalWeeks = Math.max(1, campaign.durationWeeks ?? tpl.durationWeeks);
  const expected = Math.max(0, campaign.expectedTotal ?? 0);
  const avgPledge = Math.max(1, campaign.avgPledge ?? tpl.avgPledge2020 * dollarScale(s.date.year));
  const baseWeekly = expected / totalWeeks;
  const noise = rng.range(0.68, 1.32);
  const lastWeek = (campaign.weeksLeft ?? 1) <= 1;
  // 末周收敛：让总募资落在 expected × [0.80, 1.22]，与报价成功概率一致
  let pledge: number;
  if (lastWeek) {
    const targetTotal = expected * rng.range(0.80, 1.22);
    pledge = Math.max(0, Math.round(targetTotal - campaign.pledged));
  } else {
    const cap = Math.max(0, expected * 1.24 - campaign.pledged);
    pledge = Math.min(cap, Math.round(baseWeekly * noise));
  }
  campaign.pledged += pledge;
  campaign.weeklyPledge = pledge;
  campaign.backers += Math.max(0, Math.round(pledge / avgPledge));
  campaign.weeksLeft = Math.max(0, (campaign.weeksLeft ?? 1) - 1);
  if (campaign.weeksLeft > 0) return;
  // 结算：全有或全无
  const companyShare = fanShareFor(artist);
  const feeFactor = clamp(1 - campaign.platformFee - tpl.paymentFee, 0, 1) * (1 - campaign.fulfillmentRate);
  const sf = ensureSuperfanState(artist);
  sf.cooldowns = sf.cooldowns ?? {};
  sf.cooldowns['campaign'] = absWeek + FAN_CAMPAIGN_COOLDOWN_WEEKS;
  campaign.resolvedAbsWeek = absWeek;
  if (campaign.pledged >= campaign.goal) {
    campaign.status = 'funded';
    const net = campaign.pledged * feeFactor * companyShare;
    addFanReport(s, artist, report, campaign.pledged, net);
    artist.fandomRep = clamp((artist.fandomRep ?? 55) + 0.6, 0, 100);
    artist.happiness = clamp((artist.happiness ?? 60) + 1.5, 0, 100);
    artist.buzz = clamp((artist.buzz ?? 25) + 4, 0, 100);
    campaign.resultNote = `达标！募资 ${fmtUsd(campaign.pledged)} / 目标 ${fmtUsd(campaign.goal)} · ${campaign.backers.toLocaleString()} 位支持者；扣平台/支付/履约后公司分成实收 ${fmtUsd(net)}；粉圈口碑 +0.6 / 快乐 +1.5 / 话题 +4。`;
    fanNews(s, `🎉 ${artist.name}「${campaign.name}」众筹达标：募资 ${fmtUsd(campaign.pledged)}`, 'good',
      `目标 ${fmtUsd(campaign.goal)}，最终 ${fmtUsd(campaign.pledged)}（${Math.round(campaign.pledged / Math.max(1, campaign.goal) * 100)}%），${campaign.backers.toLocaleString()} 位支持者。粉丝众筹不是纯收入：平台 ${Math.round(campaign.platformFee * 100)}% + 支付 ${Math.round(tpl.paymentFee * 100)}% + 回报生产 / 履约 ${Math.round(campaign.fulfillmentRate * 100)}% 后，剩余 ${fmtUsd(campaign.pledged * feeFactor)}，公司按 ${Math.round(companyShare * 100)}% 分成实收 ${fmtUsd(net)}。粉圈口碑 +0.6、快乐 +1.5、话题 +4。`, 'player', campaign.icon);
  } else {
    campaign.status = 'failed';
    const shortfall = campaign.goal - campaign.pledged;
    artist.fandomRep = clamp((artist.fandomRep ?? 55) - 0.3, 0, 100);
    artist.happiness = clamp((artist.happiness ?? 60) - 1.5, 0, 100);
    campaign.resultNote = `未达标：募资 ${fmtUsd(campaign.pledged)} / 目标 ${fmtUsd(campaign.goal)}（差 ${fmtUsd(shortfall)}），全有或全无 → 全额退款、公司无收入；粉圈口碑 −0.3 / 快乐 −1.5。`;
    fanNews(s, `💔 ${artist.name}「${campaign.name}」众筹未达标：全额退款`, 'bad',
      `最终募资 ${fmtUsd(campaign.pledged)} / 目标 ${fmtUsd(campaign.goal)}（${Math.round(campaign.pledged / Math.max(1, campaign.goal) * 100)}%，差 ${fmtUsd(shortfall)}）；全有或全无规则下所有支持者全额退款，公司无收入（企划成本已沉没），粉圈口碑 −0.3 / 快乐 −1.5。`, 'player', campaign.icon);
  }
  if (!campaign.resultNote) campaign.resultNote = '';
  void rng;
}

/** 周结算：会员订阅（engagement、增长、流失、收入）+ 进行中的粉丝众筹（末周结算） */
export function processSuperfanWeek(s: GameState, rng: Rng, report: FinanceReport): void {
  for (const artist of s.artists) {
    const sf = artist.superfan;
    if (!sf) continue;
    if (sf.membership?.active) processMembershipWeek(s, artist, rng, report, s.date.absWeek, s.date.year, s.date.week);
    const campaign = sf.campaigns?.find((c) => c.status === 'active');
    if (campaign) processCampaignWeek(s, artist, campaign, rng, report, s.date.absWeek);
  }
}

/* ---------------------------------- 规则 / 摘要 ---------------------------------- */

export function superfanRuleSummary(year: number): string[] {
  const lines: string[] = [];
  const availChannels = FAN_CHANNELS.filter((c) => year >= c.fromYear).map((c) => c.short);
  const availDrops = FAN_DROP_DEFS.filter((d) => year >= d.fromYear).map((d) => d.name);
  const availExps = FAN_EXPERIENCE_DEFS.filter((e) => year >= e.fromYear).map((e) => e.name);
  const availCampaigns = FAN_CAMPAIGN_TEMPLATES.filter((c) => year >= c.fromYear).map((c) => c.name);
  lines.push(`会员渠道（${year}）：${availChannels.length ? availChannels.join(' / ') : '尚无现代会员渠道（官方 FC 1995 起、D2C 2010 起、订阅平台 2013 起）'}`);
  lines.push(`会员档位：支持者 / 超级粉丝 / VIP（基准 $4.99 / $9.99 / $19.99 × CPI，取 .99）；公司按 360 合约 bookingShare 或经纪约 15% 分成`);
  lines.push(`D2C 限定掉落：${availDrops.length ? availDrops.join(' / ') : '尚无开放商品'}；4 周冷却、近 26 周最多 4 次，第 3 次起“割韭菜”反噬`);
  lines.push(`VIP 粉丝体验：${availExps.length ? availExps.join(' / ') : '尚无开放体验'}；同类型 8 周冷却，Soundcheck 需正在巡演`);
  lines.push(`粉丝众筹：${availCampaigns.length ? availCampaigns.join(' / ') : '尚无开放模板'}；全有或全无、为期 4 周、达标才收钱并扣平台 5% + 支付 3% + 履约 20%–40%`);
  lines.push(`专属内容：${FAN_CONTENT_DEFS.map((c) => c.name).join(' / ')}；每周最多 1 条，提升 engagement、降低 churn`);
  return lines;
}
