/* r76：演唱会直播与影院演唱会电影（Livestream & Concert Film）——巡演录制场的二次变现
 * 纯函数单一事实来源：forecast/quote、sellLivestream、Tours UI 与 r76test 共用。
 * 现实依据（详见 docs/R76_LIVESTREAM.md）：
 * - 2020 疫情让付费直播演唱会成为主流：Billboard / MusicWatch 统计美国 2020 年直播演出收入约 $610M、1.15 亿粉丝观看；
 *   付费直播票常见约 $10–15/场（Dua Lipa《Studio 2054》2020-11-30 售出 263,264 张、500 万+观看、£8.99–13.99 票价）；
 *   平台通常抽成约 15%–30%，部分平台把票务收入 100% 给艺人；免费直播（YouTube/Super Chat/赞助）则靠巨大曝光与打赏。
 * - 影院演唱会电影：2019 年后成为大发行事件；Taylor Swift《The Eras Tour》2023 全球票房约 $261.6M（首周末北美约 $92.8M，制作预算约 $15M），
 *   发行方支付版权保底/分账并承担 P&A，艺人/厂牌拿授权费与曝光，不用自己出制作费。
 * - 2018 年 Beyoncé《Homecoming》Coachella 直播 458,000 人观看，一年后 Netflix 上线吸引 1.1M；直播/电影能把一次性现场变成长尾内容与话题。 */
import type { Artist, GameState, LivestreamDealType, Tour } from './types';
import { dollarScale } from './eras';
import { clamp } from './rng';

export interface LivestreamDealDef {
  id: LivestreamDealType;
  name: string;
  short: string;
  icon: string;
  fromYear: number;
  desc: string;
  prodCostBase: number; // 2020 美元（公司承担的直播制作成本；影院由发行方承担）
}

export const LIVESTREAM_DEAL_DEFS: Record<LivestreamDealType, LivestreamDealDef> = {
  free_stream: {
    id: 'free_stream', name: '免费直播（广告 / 打赏 / 赞助）', short: '免费直播', icon: '📡', fromYear: 2016, prodCostBase: 90_000,
    desc: 'YouTube 等平台免费直播：平台广告/打赏/品牌赞助按观看分成，公司承担制作费；直接收入有限但热度、话题与粉丝好感最高。',
  },
  ticketed_stream: {
    id: 'ticketed_stream', name: '付费直播（虚拟门票）', short: '付费直播', icon: '🎟️', fromYear: 2020, prodCostBase: 180_000,
    desc: '付费直播门票约 $14.99（2020 美元）：平台/支付抽成 30%，公司承担制作费并与艺人按巡演分成；疫情时代的主流变现方式。',
  },
  cinema_film: {
    id: 'cinema_film', name: '影院演唱会电影（版权授权）', short: '影院电影', icon: '🎬', fromYear: 2019, prodCostBase: 0,
    desc: '发行方支付版权保底/分账并承担制作与 P&A：巡演/艺人无需出制作费，按总观众与直播观看潜力获得授权金；口碑与地位提升最高。',
  },
};

export const LIVESTREAM_DEAL_LIST: LivestreamDealType[] = ['free_stream', 'ticketed_stream', 'cinema_film'];

export function livestreamDealUnlock(year: number, deal: LivestreamDealType): { ok: boolean; reason?: string } {
  const def = LIVESTREAM_DEAL_DEFS[deal] ?? LIVESTREAM_DEAL_DEFS.free_stream;
  if (!Number.isFinite(year) || year < def.fromYear) return { ok: false, reason: `${def.short}要到 ${def.fromYear} 年才出现` };
  return { ok: true };
}

export interface LivestreamQuote {
  ok: boolean;
  reason?: string;
  dealType: LivestreamDealType;
  name: string;
  short: string;
  icon: string;
  fromYear: number;
  showRating: number;
  viewers: number;
  tickets: number;
  ticketPrice: number;
  grossRevenue: number;
  companyRevenue: number;
  prodCost: number;
  profit: number;
  buzzGain: number;
  fameGain: number;
  fandomDelta: number;
  publicDelta: number;
  share: number;
}

/** 直播/电影报价：需已收官巡演 + 录制场已实际演出；数值按录制场评分、巡演观众、艺人名气/受众/话题计算 */
export function livestreamQuote(s: GameState, tour: Tour | undefined, dealType: LivestreamDealType): LivestreamQuote {
  const def = LIVESTREAM_DEAL_DEFS[dealType] ?? LIVESTREAM_DEAL_DEFS.free_stream;
  const base: LivestreamQuote = {
    ok: false, dealType: def.id, name: def.name, short: def.short, icon: def.icon, fromYear: def.fromYear, showRating: 0, viewers: 0, tickets: 0, ticketPrice: 0,
    grossRevenue: 0, companyRevenue: 0, prodCost: 0, profit: 0, buzzGain: 0, fameGain: 0, fandomDelta: 0, publicDelta: 0, share: 0,
  };
  if (!tour) return { ...base, reason: '找不到巡演' };
  if (tour.livestream) return { ...base, reason: `本轮巡演已售出「${tour.livestream.name}」，每轮巡演只能选择一种直播 / 电影方案` };
  if (tour.status !== 'completed') return { ...base, reason: '巡演收官后才能出售直播 / 影院演唱会电影' };
  if (!tour.recorded || tour.recordedShowIndex == null) return { ...base, reason: '需要先在巡演里选定并演出录制场（筹办时或开演后指定）' };
  const recLog = (tour.showLogs ?? []).find((g) => g.dateIndex === tour.recordedShowIndex);
  if (!recLog) return { ...base, reason: '录制场尚未演出（没有逐场记录），无法剪辑直播 / 电影' };
  const year = s.date.year;
  const unlock = livestreamDealUnlock(year, def.id);
  if (!unlock.ok) return { ...base, reason: unlock.reason };
  const artist = s.artists.find((a) => a.id === tour.artistId) ?? (s.alumni ?? []).find((a) => a.id === tour.artistId);
  if (!artist) return { ...base, reason: '找不到艺人（艺人与曲库均已不在公司）' };
  const scale = dollarScale(year);
  const share = clamp(Number.isFinite(artist.contract?.bookingShare) ? (artist.contract.bookingShare ?? 0) : 0, 0, 1);
  const rating = clamp(Number.isFinite(recLog.rating) ? recLog.rating : 65, 10, 99);
  const fans = clamp(Number.isFinite(artist.fans) ? artist.fans : 0, 0, 60_000_000);
  const diehard = clamp(Number.isFinite(artist.diehardFans) ? artist.diehardFans : 0, 0, 30_000_000);
  const buzz = clamp(Number.isFinite(artist.buzz) ? artist.buzz : 25, 0, 100);
  const attendance = clamp(Number.isFinite(tour.totalAttendance) ? tour.totalAttendance : 0, 0, 50_000_000);
  // 观看人数潜力：粉丝盘 + 死忠 + 直播基础受众 × 录制场评分 × 话题 × 巡演热度
  const viewers = Math.round(clamp(
    (fans * 0.022 + diehard * 0.35 + 80_000) * (0.55 + rating / 150) * (0.7 + buzz / 150) * (1 + attendance / 250_000),
    20_000, 25_000_000,
  ));
  let prodCost = 0, grossRevenue = 0, companyRevenue = 0, tickets = 0, ticketPrice = 0;
  let buzzGain = 0, fameGain = 0, fandomDelta = 0, publicDelta = 0;
  let note: string | undefined;
  if (def.id === 'free_stream') {
    prodCost = Math.round(def.prodCostBase * scale);
    // 广告 + Super Chat/打赏 + 品牌赞助，平台分成后 70%
    grossRevenue = Math.round(viewers * 0.12 * scale * 0.7);
    companyRevenue = Math.round(grossRevenue * share);
    buzzGain = 12; fameGain = 1.2; fandomDelta = 0.8; publicDelta = 0.4;
    note = '免费直播：直接收入有限，但曝光/打赏/赞助与粉丝好感最高';
  } else if (def.id === 'ticketed_stream') {
    prodCost = Math.round(def.prodCostBase * scale);
    ticketPrice = Math.round(14.99 * scale * 100) / 100;
    tickets = Math.round(clamp(Math.min(viewers * 0.09, diehard * 0.32 + fans * 0.004), 0, 5_000_000));
    grossRevenue = Math.round(tickets * ticketPrice * 0.7); // 平台/支付抽 30%
    companyRevenue = Math.round(grossRevenue * share);
    buzzGain = 8; fameGain = 0.8; fandomDelta = 0.6; publicDelta = 0.25;
    note = '付费直播：平台抽 30%，票务净额按巡演分成';
  } else {
    prodCost = 0; // 发行方承担制作与 P&A
    // 版权保底/分账：总观众 + 观看潜力 + 基础保底；由发行方支付、按巡演分成
    grossRevenue = Math.round((70_000 + attendance * 5 + viewers * 0.08) * scale);
    companyRevenue = Math.round(grossRevenue * share);
    buzzGain = 5; fameGain = 1.6; fandomDelta = 0.3; publicDelta = 0.6;
    note = '影院演唱会电影：发行方承担制作/P&A，厂牌按巡演分成拿授权金；名利双收但话题/粉丝增长较直播低';
  }
  const profit = companyRevenue - prodCost;
  return {
    ok: true, dealType: def.id, name: def.name, short: def.short, icon: def.icon, fromYear: def.fromYear, showRating: Math.round(rating), viewers, tickets, ticketPrice,
    grossRevenue: Math.max(0, grossRevenue), companyRevenue: Math.max(0, companyRevenue), prodCost, profit,
    buzzGain, fameGain, fandomDelta, publicDelta, share, reason: note,
  };
}

export interface LivestreamSaleResult {
  ok: boolean;
  error?: string;
  message?: string;
  quote?: LivestreamQuote;
}

/** 出售录制场的直播 / 影院电影方案：一次性结算公司分成与制作成本，写入巡演 livestream 记录并影响口碑/热度/名气；播报新闻 */
export function sellLivestream(d: GameState, tourId: string, dealType: LivestreamDealType): LivestreamSaleResult {
  const tour = d.tours.find((t) => t.id === tourId);
  if (!tour) return { ok: false, error: '找不到巡演' };
  const q = livestreamQuote(d, tour, dealType);
  if (!q.ok) return { ok: false, error: q.reason };
  const artist = d.artists.find((a) => a.id === tour.artistId) ?? (d.alumni ?? []).find((a) => a.id === tour.artistId);
  if (!artist) return { ok: false, error: '找不到艺人' };
  if (q.prodCost > 0 && d.label.cash < q.prodCost) return { ok: false, error: `现金不足以支付直播制作费 $${q.prodCost.toLocaleString()}（当前 $${Math.round(d.label.cash).toLocaleString()}）` };
  if (q.prodCost > 0) {
    d.label.cash -= q.prodCost;
    d.label.totalCosts = (d.label.totalCosts ?? 0) + q.prodCost;
  }
  if (q.companyRevenue > 0) {
    d.label.cash += q.companyRevenue;
    d.label.totalRevenue = (d.label.totalRevenue ?? 0) + q.companyRevenue;
  }
  // 口碑、热度、名气
  artist.buzz = clamp((artist.buzz ?? 25) + q.buzzGain, 0, 100);
  artist.fame = clamp((artist.fame ?? 30) + q.fameGain, 0, 100);
  artist.fandomRep = clamp((artist.fandomRep ?? 55) + q.fandomDelta, 0, 100);
  artist.publicRep = clamp((artist.publicRep ?? 55) + q.publicDelta, 0, 100);
  const note = q.reason;
  tour.livestream = {
    dealType: q.dealType, name: q.name, icon: q.icon, absWeek: d.date.absWeek, year: d.date.year, showRating: q.showRating,
    viewers: q.viewers, tickets: q.tickets, grossRevenue: q.grossRevenue, companyRevenue: q.companyRevenue, prodCost: q.prodCost, profit: q.profit, note,
  };
  const title = q.dealType === 'free_stream' ? `📡 ${artist.name}「${tour.name}」免费直播引爆 ${Math.round(q.viewers / 10_000).toLocaleString()} 万人观看`
    : q.dealType === 'ticketed_stream' ? `🎟️ ${artist.name}「${tour.name}」付费直播售出 ${q.tickets.toLocaleString()} 张虚拟门票`
      : `🎬 ${artist.name}「${tour.name}」影院演唱会电影版权售出`;
  const text = `录制场（第 ${(tour.recordedShowIndex ?? 0) + 1} 场，评分 ${q.showRating}）改编为「${q.name}」：预计观看 ${q.viewers.toLocaleString()} 人${q.tickets > 0 ? `、售票 ${q.tickets.toLocaleString()} 张（$${q.ticketPrice.toFixed(2)}）` : ''}；${q.prodCost > 0 ? `制作费 $${q.prodCost.toLocaleString()}、` : '发行方承担制作与 P&A、'}公司分成净额 $${q.companyRevenue.toLocaleString()}、净收益 $${q.profit.toLocaleString()}。热度 +${q.buzzGain}、名气 +${q.fameGain}、粉圈口碑 +${q.fandomDelta} / 公众口碑 +${q.publicDelta}。`;
  d.news.unshift({ id: `nw${d.seq++}`, absWeek: d.date.absWeek, year: d.date.year, week: d.date.week, title, text, tone: q.profit >= 0 ? 'good' : 'info', icon: q.icon, read: false, category: 'player' });
  if (d.news.length > 160) d.news.length = 160;
  const message = q.dealType === 'free_stream' ? `📡 免费直播已上线：${q.viewers.toLocaleString()} 人观看，公司广告/打赏分成 $${q.companyRevenue.toLocaleString()}、制作费 $${q.prodCost.toLocaleString()}、净收益 $${q.profit.toLocaleString()}；热度 +${q.buzzGain}、名气 +${q.fameGain}、粉圈 +${q.fandomDelta} / 公众 +${q.publicDelta}。`
    : q.dealType === 'ticketed_stream' ? `🎟️ 付费直播售出 ${q.tickets.toLocaleString()} 张 × $${q.ticketPrice.toFixed(2)}：平台后净额 $${q.grossRevenue.toLocaleString()}、公司分成 $${q.companyRevenue.toLocaleString()}、制作费 $${q.prodCost.toLocaleString()}、净收益 $${q.profit.toLocaleString()}；热度 +${q.buzzGain}、名气 +${q.fameGain}。`
      : `🎬 影院演唱会电影版权售出：授权金 $${q.grossRevenue.toLocaleString()}、公司分成 $${q.companyRevenue.toLocaleString()}、发行方承担制作、净收益 $${q.profit.toLocaleString()}；热度 +${q.buzzGain}、名气 +${q.fameGain}、口碑 +${q.publicDelta}。`;
  return { ok: true, message, quote: q };
}
