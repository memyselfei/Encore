/* r77：世界音乐节生态（Coachella / Glastonbury / Lollapalooza / Reading & Leeds / Fuji Rock / Rock in Rio / Tomorrowland / Primavera Sound）
 * 纯函数单一事实来源：festivalQuote、playFestival、Tours「🎪 音乐节」页与 r77test 共用。
 * 现实依据（详见 docs/R77_FESTIVALS.md）：
 * - 头部艺人压轴费：一线音乐节 headliner 约 $2M–$5M/场，超级 IP 搭配周边/直播/冠名可分到更高；中腰部 sub-headliner 数十万至百万美元；
 *   小牌日间阵容只有几千至几万美元（有的甚至 pay-to-play）。Coachella 1999 起、Glastonbury 1970 起、Lollapalooza 1991 起、
 *   Reading 1971 起、Fuji Rock 1997 起、Rock in Rio 1985 起、Tomorrowland 2005 起、Primavera Sound 2001 起。
 * - 规模：Coachella 双周末约 25 万人次（每日约 12.5 万）、Glastonbury 约 21 万、Rock in Rio 两周末约 70 万、Lollapalooza 约 10 万、
 *   Fuji Rock 约 10 万、Tomorrowland 约 20 万、Reading & Leeds 约 9 万、Primavera 约 6 万。
 * - 竞业半径条款（radius clause）：Coachella 被诉条款禁止艺人在 12/15–5/1 期间参加其他北美音乐节及南加州硬票演出；
 *   Lollapalooza 曾要求芝加哥周边 300 英里、5 个月内不得演出。签约头部音乐节意味着一段时间内不能再接竞品音乐节或开新巡演。 */
import type { Artist, FestivalGigRecord, FestivalSlot, GameState } from './types';
import { dollarScale } from './eras';
import { clamp } from './rng';
import { regionPopOf, bumpRegionPop } from './global';

export interface FestivalDef {
  id: string;
  name: string;
  icon: string;
  city: string;
  region: string;
  fromYear: number;
  eventWeek: number; // 每年举办周（近似档期）
  capacity: number; // 年总人次量级
  prestige: number;
  radiusWeeks: number; // 竞业半径条款周数
  desc: string;
}

export const FESTIVAL_DEFS: FestivalDef[] = [
  { id: 'coachella', name: 'Coachella', icon: '🌵', city: '加州印第奥', region: 'us', fromYear: 1999, eventWeek: 15, capacity: 250_000, prestige: 1.28, radiusWeeks: 12, desc: '双周末沙漠音乐节：全球社媒热度最高的阵容发布，压轴与舞台造型直接出圈；竞业半径最严。' },
  { id: 'glasto', name: 'Glastonbury', icon: '🌳', city: '英国萨默塞特', region: 'uk', fromYear: 1970, eventWeek: 26, capacity: 210_000, prestige: 1.32, radiusWeeks: 10, desc: '英国传奇音乐节：金字塔舞台压轴是乐坛地位象征，媒体口碑与电视转播影响力极高。' },
  { id: 'lolla', name: 'Lollapalooza', icon: '🎸', city: '芝加哥格兰特公园', region: 'us', fromYear: 1991, eventWeek: 31, capacity: 110_000, prestige: 1.16, radiusWeeks: 12, desc: '北美夏季综合音乐节：300 英里/5 个月竞业半径条款曾引发争议；商业赞助与直播曝光强。' },
  { id: 'reading', name: 'Reading & Leeds', icon: '🎪', city: '英国雷丁 / 利兹', region: 'uk', fromYear: 1971, eventWeek: 35, capacity: 90_000, prestige: 1.06, radiusWeeks: 8, desc: '英国摇滚/另类音乐节双城：压轴是摇滚与另类乐队的试金石，受众年轻。' },
  { id: 'fujirock', name: 'Fuji Rock', icon: '🗻', city: '日本新潟苗场', region: 'japan', fromYear: 1997, eventWeek: 30, capacity: 100_000, prestige: 1.10, radiusWeeks: 8, desc: '亚洲最具国际口碑的户外音乐节：山林舞台与全球乐队阵容，是打开日本市场的关键现场。' },
  { id: 'rockinrio', name: 'Rock in Rio', icon: '🎡', city: '里约热内卢', region: 'latam', fromYear: 1985, eventWeek: 37, capacity: 700_000, prestige: 1.22, radiusWeeks: 10, desc: '两周末巨型音乐节：单届数十万观众，拉美市场与电视转播覆盖极广，压轴费与曝光量惊人。' },
  { id: 'tomorrowland', name: 'Tomorrowland', icon: '🎹', city: '比利时博姆', region: 'europe', fromYear: 2005, eventWeek: 30, capacity: 200_000, prestige: 1.12, radiusWeeks: 8, desc: '欧洲电子音乐节朝圣地：两个周末超 20 万观众，舞美与全球直播版权是核心。' },
  { id: 'primavera', name: 'Primavera Sound', icon: '🌺', city: '巴塞罗那', region: 'europe', fromYear: 2001, eventWeek: 24, capacity: 60_000, prestige: 1.06, radiusWeeks: 6, desc: '巴塞罗那独立/另类音乐节：乐评人口碑最强，适合独立气质与新作展示。' },
];

export const FESTIVAL_SLOT_DEFS: Record<FestivalSlot, { name: string; short: string; icon: string; minFame: number; baseFeeBase: number; audienceShare: number; buzz: number; fame: number; fandom: number; public: number; regionPop: number; desc: string }> = {
  headliner: { name: '压轴 Headliner', short: '压轴', icon: '👑', minFame: 78, baseFeeBase: 3_500_000, audienceShare: 0.85, buzz: 16, fame: 2.0, fandom: 1.0, public: 1.2, regionPop: 7, desc: '主舞台压轴：一线音乐节压轴费约 $2M–$5M+（视号召力、播出与赞助权益），巨大曝光与地位跃迁；需名气 ≥78 且有近期作品或话题。' },
  sub: { name: '次压轴 Sub-headliner', short: '次压轴', icon: '🌟', minFame: 50, baseFeeBase: 900_000, audienceShare: 0.55, buzz: 9, fame: 1.0, fandom: 0.6, public: 0.7, regionPop: 5, desc: '主舞台次压轴 / 副舞台压轴：费用与曝光兼顾的腰部主力位置，需名气 ≥50。' },
  undercard: { name: '日间阵容 Undercard', short: '日间', icon: '🌱', minFame: 12, baseFeeBase: 60_000, audienceShare: 0.30, buzz: 4, fame: 0.35, fandom: 0.2, public: 0.25, regionPop: 3, desc: '日间/新秀舞台：费用几千至几万美元，但能借音乐节标签与乐迷发现累积话题与区域欢迎度；需名气 ≥12。' },
};

export const FESTIVAL_SLOT_LIST: FestivalSlot[] = ['headliner', 'sub', 'undercard'];
export const FESTIVAL_MAX_PER_YEAR = 3;

export interface FestivalQuote {
  ok: boolean;
  reason?: string;
  artistId: string;
  festivalId: string;
  festivalName: string;
  icon: string;
  region: string;
  year: number;
  slot: FestivalSlot;
  slotName: string;
  fee: number;
  companyRevenue: number;
  cost: number;
  profit: number;
  audience: number;
  buzzGain: number;
  fameGain: number;
  fandomDelta: number;
  publicDelta: number;
  regionPopGain: number;
  radiusWeeks: number;
  radiusUntilAbsWeek: number;
  share: number;
}

function festivalById(id: string): FestivalDef | undefined { return FESTIVAL_DEFS.find((f) => f.id === id); }
function hasRecentWork(s: GameState, artist: Artist): boolean {
  if ((artist.buzz ?? 0) >= 55) return true;
  return s.releases.some((r) => r.artistId === artist.id && r.launched && s.date.absWeek - r.releaseAbsWeek <= 52);
}
function hasSevereCondition(artist: Artist): boolean {
  return (artist.conditions ?? []).some((c) => ['burnout', 'depression', 'addiction', 'vocal_damage', 'anxiety'].includes(c.id));
}
function canCompanyFestival(artist: Artist): boolean {
  return artist.contract?.type === 'full360' || artist.contract?.type === 'management' || artist.contract?.type === 'indentured';
}

/** 音乐节资格 / 报价：按名气门槛、近期作品、巡演与竞业半径、年度次数与体力校验 */
export function festivalQuote(s: GameState, artistId: string, festivalId: string, slot: FestivalSlot): FestivalQuote {
  const fest = festivalById(festivalId) ?? FESTIVAL_DEFS[0];
  const slotDef = FESTIVAL_SLOT_DEFS[slot] ?? FESTIVAL_SLOT_DEFS.sub;
  const artist = s.artists.find((a) => a.id === artistId);
  const base: FestivalQuote = {
    ok: false, artistId, festivalId: fest.id, festivalName: `${fest.icon} ${fest.name}`, icon: fest.icon, region: fest.region, year: s.date.year, slot: slotDef === FESTIVAL_SLOT_DEFS.headliner ? 'headliner' : slot,
    slotName: slotDef.name, fee: 0, companyRevenue: 0, cost: 0, profit: 0, audience: 0, buzzGain: 0, fameGain: 0, fandomDelta: 0, publicDelta: 0, regionPopGain: 0,
    radiusWeeks: fest.radiusWeeks, radiusUntilAbsWeek: s.date.absWeek + fest.radiusWeeks, share: 0,
  };
  if (!artist) return { ...base, reason: '找不到旗下艺人' };
  if (!canCompanyFestival(artist)) return { ...base, reason: '该艺人签的是唱片约 / 发行授权约，音乐节档期由艺人团队自理，公司无经营权' };
  const year = s.date.year;
  if (year < fest.fromYear) return { ...base, reason: `${fest.name} 要到 ${fest.fromYear} 年才创办` };
  if (s.date.week > fest.eventWeek) return { ...base, reason: `${fest.name} ${year} 年档期已结束（约第 ${fest.eventWeek} 周），明年再来` };
  if ((artist.fame ?? 0) < slotDef.minFame) return { ...base, reason: `名气不足：${slotDef.name} 需名气 ≥ ${slotDef.minFame}（当前 ${Math.round(artist.fame ?? 0)}）` };
  if (slot === 'headliner' && !hasRecentWork(s, artist)) return { ...base, reason: '压轴 Headliner 需要近 52 周内发行过作品或话题度 ≥ 55' };
  if (artist.tourId) return { ...base, reason: '艺人正在巡演或已排定巡演，无法接音乐节（音乐节与个人巡演档期互斥）' };
  if (hasSevereCondition(artist)) return { ...base, reason: '艺人有严重身心状况，不适合高强度音乐节演出，请先治疗休养' };
  if ((artist.energy ?? 100) < 25) return { ...base, reason: `艺人当前体力不足（${Math.round(artist.energy ?? 0)} < 25），无法撑起音乐节演出` };
  const radiusUntil = artist.festivalRadiusUntilAbsWeek ?? 0;
  if (radiusUntil > s.date.absWeek) return { ...base, reason: `音乐节竞业半径条款：距上一场音乐节竞业期未满，需到第 ${radiusUntil} 周后才能再接音乐节 / 开新巡演` };
  const gigs = artist.festivalGigs ?? [];
  if (gigs.some((g) => g.festivalId === fest.id && g.year === year)) return { ...base, reason: `${year} 年已登过 ${fest.name}，同一年不能重复参加（避免阵容“回锅”）` };
  const yearCount = gigs.filter((g) => g.year === year).length;
  if (yearCount >= FESTIVAL_MAX_PER_YEAR) return { ...base, reason: `每年最多参加 ${FESTIVAL_MAX_PER_YEAR} 场音乐节（当前已排 ${yearCount} 场，避免过度消耗与曝光疲劳）` };

  const scale = dollarScale(year);
  const share = clamp(Number.isFinite(artist.contract?.bookingShare) ? (artist.contract.bookingShare ?? 0) : 0, 0, 1);
  const fame = clamp(artist.fame ?? 0, 0, 100);
  const regionPop = clamp(Number.isFinite(regionPopOf(artist, fest.region)) ? regionPopOf(artist, fest.region) : 0, 0, 100);
  const liveRep = clamp(60 + (artist.buzz ?? 25) * 0.2, 60, 80); // 舞台号召力近似（无巡演实时口碑字段时以话题度估）
  const regionFit = 0.85 + clamp(regionPop / 100, 0, 1.2) * 0.3;
  const fee = Math.round(slotDef.baseFeeBase * fest.prestige * regionFit * (0.65 + fame / 125 + liveRep / 250) * scale);
  const companyRevenue = Math.round(fee * share);
  const cost = Math.round((40_000 + fee * 0.06) * scale * 0.75); // 公司承担差旅 / 舞台支持 / 宣发协作
  const profit = companyRevenue - cost;
  const audience = Math.round(fest.capacity * slotDef.audienceShare * (0.9 + regionFit * 0.1));
  const p = fest.prestige;
  return {
    ...base, ok: true, slot, slotName: slotDef.name, fee, companyRevenue, cost, profit, audience,
    buzzGain: Math.round(slotDef.buzz * p * 10) / 10, fameGain: Math.round(slotDef.fame * (0.85 + p * 0.15) * 10) / 10,
    fandomDelta: slotDef.fandom, publicDelta: slotDef.public, regionPopGain: Math.round(slotDef.regionPop * (0.9 + p * 0.1) * 10) / 10,
    radiusUntilAbsWeek: s.date.absWeek + fest.radiusWeeks, share,
  };
}

export interface FestivalPlayResult {
  ok: boolean;
  error?: string;
  message?: string;
  quote?: FestivalQuote;
  record?: FestivalGigRecord;
}

/** 登台音乐节：一次性结算演出费分成与公司成本，改变热度/名气/口碑/区域欢迎度，设置竞业半径条款并写入艺人音乐节履历 */
export function playFestival(d: GameState, artistId: string, festivalId: string, slot: FestivalSlot): FestivalPlayResult {
  const fest = festivalById(festivalId);
  if (!fest) return { ok: false, error: '找不到该音乐节' };
  const q = festivalQuote(d, artistId, festivalId, slot);
  if (!q.ok) return { ok: false, error: q.reason };
  const artist = d.artists.find((a) => a.id === artistId);
  if (!artist) return { ok: false, error: '找不到旗下艺人' };
  if (d.label.cash < q.cost) return { ok: false, error: `现金不足以支付音乐节差旅 / 舞台支持成本 $${q.cost.toLocaleString()}（当前 $${Math.round(d.label.cash).toLocaleString()}）` };
  d.label.cash -= q.cost;
  d.label.totalCosts = (d.label.totalCosts ?? 0) + q.cost;
  d.label.cash += q.companyRevenue;
  d.label.totalRevenue = (d.label.totalRevenue ?? 0) + q.companyRevenue;
  artist.buzz = clamp((artist.buzz ?? 25) + q.buzzGain, 0, 100);
  artist.fame = clamp((artist.fame ?? 30) + q.fameGain, 0, 100);
  artist.fandomRep = clamp((artist.fandomRep ?? 55) + q.fandomDelta, 0, 100);
  artist.publicRep = clamp((artist.publicRep ?? 55) + q.publicDelta, 0, 100);
  artist.energy = clamp((artist.energy ?? 80) - 7, 0, 100);
  artist.stress = clamp((artist.stress ?? 10) + 4, 0, 100);
  artist.happiness = clamp((artist.happiness ?? 60) + 2, 0, 100);
  try { bumpRegionPop(artist, fest.region, q.regionPopGain); } catch { /* 区域不存在时忽略 */ }
  if (fest.region === 'japan') artist.japanBaiqi = clamp((artist.japanBaiqi ?? 20) + 3, 0, 100);
  artist.festivalRadiusUntilAbsWeek = Math.max(artist.festivalRadiusUntilAbsWeek ?? 0, q.radiusUntilAbsWeek);
  const rec: FestivalGigRecord = {
    festivalId: fest.id, name: fest.name, icon: fest.icon, region: fest.region, year: d.date.year, slot: slot as FestivalSlot,
    fee: q.fee, companyRevenue: q.companyRevenue, cost: q.cost, profit: q.profit, absWeek: d.date.absWeek, audience: q.audience, buzzGain: q.buzzGain, fameGain: q.fameGain,
  };
  if (!artist.festivalGigs) artist.festivalGigs = [];
  artist.festivalGigs.push(rec);
  const headline = slot === 'headliner' ? '压轴' : slot === 'sub' ? '次压轴' : '日间阵容';
  const title = `🎪 ${artist.name} 登上 ${fest.name} ${d.date.year} ${headline}！`;
  const text = `${fest.city} · 预计曝光观众 ${q.audience.toLocaleString()} 人；演出费 $${q.fee.toLocaleString()}（公司按 ${Math.round(q.share * 100)}% 分成 $${q.companyRevenue.toLocaleString()}，差旅/舞台支持成本 $${q.cost.toLocaleString()}，净收益 $${q.profit.toLocaleString()}）。热度 +${q.buzzGain}、名气 +${q.fameGain}、粉圈口碑 +${q.fandomDelta} / 公众口碑 +${q.publicDelta}、${fest.region.toUpperCase()} 区域欢迎度 +${q.regionPopGain}。竞业半径条款：接下来 ${q.radiusWeeks} 周（至第 ${q.radiusUntilAbsWeek} 周）不能接其他音乐节或开新巡演。`;
  d.news.unshift({ id: `nw${d.seq++}`, absWeek: d.date.absWeek, year: d.date.year, week: d.date.week, title, text, tone: 'good', icon: fest.icon, read: false, category: 'player' });
  if (d.news.length > 160) d.news.length = 160;
  const message = `🎪 已确认 ${fest.name} ${headline}：演出费 $${q.fee.toLocaleString()} → 公司分成 $${q.companyRevenue.toLocaleString()}、成本 $${q.cost.toLocaleString()}、净收益 $${q.profit.toLocaleString()}；曝光 ${q.audience.toLocaleString()} 人，热度 +${q.buzzGain}、名气 +${q.fameGain}、口碑 +${q.publicDelta}、区域欢迎度 +${q.regionPopGain}；竞业半径至第 ${q.radiusUntilAbsWeek} 周。`;
  return { ok: true, message, quote: q, record: rec };
}

/** UI 用：艺人音乐节履历汇总 */
export function festivalGigSummary(artist: Pick<Artist, 'festivalGigs'> | undefined): { count: number; totalFee: number; totalProfit: number; lastYear?: number } {
  const list = artist?.festivalGigs ?? [];
  return { count: list.length, totalFee: list.reduce((t, g) => t + g.fee, 0), totalProfit: list.reduce((t, g) => t + g.profit, 0), lastYear: list.length ? list[list.length - 1].year : undefined };
}
