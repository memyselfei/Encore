/* 产业扩展：周边 Merch、同步许可 Sync、曲库买卖 Catalog Sale、彩铃收入 */
import { Artist, FinanceReport, GameState, GenreId, MerchLine, Release, SyncOffer } from './types';
import { Rng, clamp, round } from './rng';
import { dollarScale, refPointScale } from './eras';
import { GENRE_MAP } from './genres';
import { addFans, hasTrait } from './artists';
import { effectiveStats } from './conditions';
import { findArtistById, news, applyStreamBoost, findReleaseById } from './releases';
import { isArtistTouring } from './tours';
import { roleEnabled, roleStaff } from './roles';
import { isDelegated } from './delegation';
import { recoupAdvanceFromAncillary } from './contracts';

/* ------------------------------- 周边 Merch ------------------------------- */

export interface MerchProductDef {
  id: string;
  name: string;
  icon: string;
  cost2020: number;
  price2020: number;
  appeal: number; // 死忠粉购买意愿倍数
  limitedAppeal: number;
  minFame: number;
  from: number;
  limitedBonusRep: number;
  desc: string;
}

export const MERCH_PRODUCTS: MerchProductDef[] = [
  { id: 'poster', name: '签名海报', icon: '🖼️', cost2020: 2.5, price2020: 15, appeal: 0.95, limitedAppeal: 1.2, minFame: 1, from: 1950, limitedBonusRep: 0.6, desc: '成本最低、走量稳定的入门周边，巡演现场与官网都好卖。' },
  { id: 'tee', name: '巡演 T 恤', icon: '👕', cost2020: 8.5, price2020: 28, appeal: 1.15, limitedAppeal: 1.0, minFame: 3, from: 1950, limitedBonusRep: 0.5, desc: '摇滚与流行演唱会的经典标配：巡演期间销量大幅提升，利润率健康。' },
  { id: 'photocard', name: '随机小卡套装', icon: '🃏', cost2020: 3.2, price2020: 16, appeal: 1.2, limitedAppeal: 1.45, minFame: 8, from: 1995, limitedBonusRep: 1.0, desc: '偶像与流行粉圈的最爱：随机款式刺激反复购买，限量版更能引爆晒卡热潮。' },
  { id: 'cap', name: '刺绣棒球帽', icon: '🧢', cost2020: 7, price2020: 25, appeal: 0.85, limitedAppeal: 1.0, minFame: 5, from: 1985, limitedBonusRep: 0.4, desc: '日常可穿戴的街头周边，受众更广，死忠购买意愿略低于服装主力款。' },
  { id: 'hoodie', name: '重磅连帽卫衣', icon: '🧥', cost2020: 14, price2020: 55, appeal: 1.05, limitedAppeal: 1.15, minFame: 10, from: 1985, limitedBonusRep: 0.6, desc: '高客单价、高毛利的秋冬主力款，嘻哈与流行艺人尤其好卖。' },
  { id: 'boxset', name: '签名彩胶礼盒', icon: '🎁', cost2020: 11, price2020: 52, appeal: 0.8, limitedAppeal: 1.5, minFame: 18, from: 2010, limitedBonusRep: 1.3, desc: '收藏级礼盒（彩胶 + 签名照 + 编号证书）：量不大但极赚，限量发售大幅提升粉圈口碑。' },
  { id: 'perfume', name: '同名香水 / 联名款', icon: '🧴', cost2020: 18, price2020: 78, appeal: 0.7, limitedAppeal: 1.0, minFame: 42, from: 1985, limitedBonusRep: 0.8, desc: '一线明星的跨界授权产品：单价与毛利最高，但只有知名度足够才卖得动。' },
];

export const MERCH_MAP: Record<string, MerchProductDef> = Object.fromEntries(MERCH_PRODUCTS.map((m) => [m.id, m]));

export function merchShareFor(artist: Artist): number {
  // 周边经营权：全约(360) / 卖身契按商务分成；经纪约公司代运营抽 15%；其余合约无周边经营权
  if (artist.contract.type === 'full360' || artist.contract.type === 'indentured') return artist.contract.bookingShare ?? 0.25;
  if (artist.contract.type === 'management') return 0.15;
  return 0;
}

export function canRunMerch(artist: Artist, year: number, product: MerchProductDef): { ok: boolean; reason?: string } {
  if (artist.contract.type !== 'full360' && artist.contract.type !== 'management' && artist.contract.type !== 'indentured') return { ok: false, reason: '只有全约(360)、经纪约与卖身契艺人由公司拥有周边经营权；唱片约/发行授权约的周边归艺人自理。' };
  if (year < product.from) return { ok: false, reason: `${product.name}要到 ${product.from} 年才流行` };
  if (artist.fame < product.minFame) return { ok: false, reason: `知名度不足（需要 ≥ ${product.minFame}，当前 ${Math.round(artist.fame)}）` };
  return { ok: true };
}

export function suggestedMerchPrice(s: GameState, artist: Artist, product: MerchProductDef): number {
  const base = product.price2020 * clamp(dollarScale(s.date.year) / (s.date.year >= 2000 ? 1.05 : 1), 0.35, 1.6) * (0.82 + clamp(artist.fame, 0, 100) / 300);
  return Math.max(2, Math.round(base));
}

export function merchUnitCost(s: GameState, product: MerchProductDef): number {
  return Math.max(0.5, product.cost2020 * clamp(dollarScale(s.date.year) / (s.date.year >= 2000 ? 1.05 : 1), 0.35, 1.6));
}

/** r63：为周边上新估算合理备货量。
 *  按当前死忠/路人盘、产品购买意愿、是否巡演、话题/粉圈口碑、季节与销售窗口（常规 10 周 / 限量 6 周）
 *  模拟每周衰减后首周新鲜度 1.35 的总需求，再打约 0.9 折留安全垫，避免默认备货固定 800 导致大粉盘艺人首周售罄或小艺人压货。 */
export function suggestedMerchStock(s: GameState, artist: Artist, product: MerchProductDef, opts?: { limited?: boolean; touring?: boolean }): number {
  const diehard = Math.max(0, artist.diehardFans ?? 0);
  const casual = Math.max(0, artist.fans - diehard);
  const limited = opts?.limited ?? false;
  const touring = opts?.touring ?? isArtistTouring(s, artist);
  const weeks = limited ? 6 : 10;
  const decay = limited ? 0.72 : 0.84;
  let factor = 0;
  for (let i = 0; i < weeks; i++) factor += (i === 0 ? 1.35 : 1) * Math.pow(decay, i);
  const buzzF = 1 + clamp((artist.buzz ?? 25) - 25, -20, 75) / 160;
  const fanRepF = 0.6 + clamp((artist.fandomRep ?? 55) / 100, 0.2, 1.1) * 0.65;
  const week = s.date.week;
  const holiday = week >= 46 || week <= 1 ? 1.25 : week <= 3 ? 0.85 : 1;
  const weekly = (diehard * 0.011 * product.appeal + casual * 0.00045) * (touring ? 1.85 : 1) * (limited ? product.limitedAppeal : 1) * buzzF * fanRepF * holiday;
  const expected = weekly * factor;
  return clamp(Math.round(Math.max(100, expected * 0.9) / 50) * 50, 100, 500000);
}

/** r63：旧产品线补货——不重置销售窗口（沿用剩余 weeksLeft），补货成本按上架时 unitCost 预付；售罄暂停的产品线补货后恢复每周结算。 */
export function restockMerch(s: GameState, lineId: string, qty: number, report?: FinanceReport): { ok: boolean; error?: string; line?: MerchLine; cost?: number; added?: number } {
  const line = s.merch.find((m) => m.id === lineId);
  if (!line) return { ok: false, error: '找不到该周边产品线' };
  if (line.weeksLeft <= 0) return { ok: false, error: '销售窗口已结束，无法补货' };
  const qtyN = Number.isFinite(qty) ? Math.round(qty) : 0;
  if (qtyN < 1) return { ok: false, error: '补货数量必须大于 0' };
  const artist = findArtistById(s, line.artistId);
  if (!artist) return { ok: false, error: '找不到艺人' };
  const product = MERCH_MAP[line.productId] ?? MERCH_PRODUCTS[0];
  const newStock = Math.min(500000, line.stock + qtyN);
  const actualAdd = newStock - line.stock;
  if (actualAdd <= 0) return { ok: false, error: '库存已达单条产品线上限（500,000 件）' };
  const unitCost = Number.isFinite(line.unitCost) ? line.unitCost : merchUnitCost(s, product);
  const cost = Math.round(actualAdd * unitCost);
  const availCash = s.label.cash + (report ? report.revenueTotal - report.costTotal : 0);
  if (availCash < cost) return { ok: false, error: `现金不足：补货 ${actualAdd.toLocaleString()} 件需生产成本 $${cost.toLocaleString()}` };
  if (report) { report.manufacturing += cost; report.costTotal += cost; report.divisions.label.costs += cost; }
  else { s.label.cash -= cost; s.label.totalCosts += cost; }
  line.stock = newStock;
  if (line.sold < line.stock) line.soldOut = false;
  news(s, `📦 ${artist.name}《${line.name}》补货 ${actualAdd.toLocaleString()} 件`, 'info', `追加备货 ${actualAdd.toLocaleString()} 件、生产成本 $${cost.toLocaleString()}（按原成本 $${unitCost.toFixed(2)}/件）；产品线恢复销售，剩余窗口 ${line.weeksLeft} 周。`, 'player', line.icon || product.icon);
  return { ok: true, line, cost, added: actualAdd };
}

export function createMerchLine(s: GameState, params: { artistId: string; productId: string; price: number; stock: number; limited: boolean; name?: string }, report?: FinanceReport): { ok: boolean; error?: string; line?: MerchLine } {
  const artist = s.artists.find((a) => a.id === params.artistId);
  if (!artist) return { ok: false, error: '找不到艺人' };
  const product = MERCH_MAP[params.productId];
  if (!product) return { ok: false, error: '找不到产品' };
  const chk = canRunMerch(artist, s.date.year, product);
  if (!chk.ok) return { ok: false, error: chk.reason };
  const stock = clamp(Math.round(params.stock), 100, 500000);
  const unitCost = merchUnitCost(s, product);
  const upfront = Math.round(stock * unitCost);
  // r47：周推进中的自动周边上新记入当周财报（制造/备货成本）；玩家手动上新（无 report）仍立即扣款
  const availCash = s.label.cash + (report ? report.revenueTotal - report.costTotal : 0);
  if (availCash < upfront) return { ok: false, error: `现金不足：备货 ${stock.toLocaleString()} 件需预付生产成本 $${upfront.toLocaleString()}` };
  if (report) { report.manufacturing += upfront; report.costTotal += upfront; report.divisions.label.costs += upfront; }
  else { s.label.cash -= upfront; s.label.totalCosts += upfront; }
  const price = Math.max(1, params.price);
  const weeksTotal = params.limited ? 6 : 10;
  const line: MerchLine = {
    id: `mc${s.seq++}`, artistId: artist.id, productId: product.id,
    name: params.name?.trim() || `${artist.name} ${product.name}${params.limited ? '（限量版）' : ''}`,
    icon: product.icon, price, unitCost, stock, sold: 0, weeksTotal, weeksLeft: weeksTotal, limited: params.limited,
    createdAbsWeek: s.date.absWeek, createdYear: s.date.year, history: [], totalRevenue: 0, totalUnits: 0,
  };
  s.merch.push(line);
  if (params.limited) artist.fandomRep = clamp((artist.fandomRep ?? 55) + product.limitedBonusRep, 0, 100);
  news(s, `🛍️ ${artist.name} 周边上新：《${line.name}》`, 'info', `备货 ${stock.toLocaleString()} 件，定价 $${price}${params.limited ? '（限量发售，粉圈口碑提升）' : ''}。公司按合约分成 ${(merchShareFor(artist) * 100).toFixed(0)}%，生产成本 $${upfront.toLocaleString()} 已预付。`, 'player', product.icon);
  return { ok: true, line };
}

/** 巡演与周边总监：自动周边运营——为开启自动方针的全约 / 经纪约艺人定期上新畅销周边（按死忠盘估算备货，避免压货）
 *  没有巡演与周边总监在岗（且未开启托管）时不自动上新，由老板亲自在「巡演与周边」页手动上架。 */
export function autoMerchPass(s: GameState, rng: Rng, report?: FinanceReport): void {
  if (!roleEnabled(s, 'live')) return;
  const staff = roleStaff(s, 'live');
  const skill = staff?.skill ?? 1;
  if (s.merch.filter((m) => m.weeksLeft > 0 && m.sold < m.stock).length >= 6) return;
  for (const artist of s.artists) {
    if (artist.contract.type !== 'full360' && artist.contract.type !== 'management' && artist.contract.type !== 'indentured') continue;
    if (artist.rehab || artist.fame < 8) continue;
    if (!isDelegated(s, artist, 'merch') || artist.policy === 'recover') continue; // r1023：周边运营分工
    const last = artist.cooldowns?.['autoMerchAbs'];
    if (last != null && s.date.absWeek - last < 8) continue;
    // 该艺人已有健康在售产品线（剩 >2 周且未接近售罄）时不重复上新
    if (s.merch.some((m) => m.artistId === artist.id && m.weeksLeft > 2 && m.sold < m.stock && m.sold / Math.max(1, m.sold + m.stock) < 0.8)) continue;
    const year = s.date.year;
    const touring = isArtistTouring(s, artist);
    const cands = MERCH_PRODUCTS.filter((p) => canRunMerch(artist, year, p).ok);
    if (cands.length === 0) continue;
    const score = (p: MerchProductDef) => p.appeal * p.price2020 * (touring && (p.id === 'tee' || p.id === 'poster') ? 1.5 : 1) * (p.id === 'photocard' && year >= 2015 ? 1.25 : 1);
    const picked = cands.slice().sort((a, b) => score(b) - score(a))[0];
    const price = suggestedMerchPrice(s, artist, picked);
    const diehard = Math.max(0, artist.diehardFans ?? 0);
    const casual = Math.max(0, artist.fans - diehard);
    // 预估 6 周可卖量（贴合首周新鲜度 1.35 与 0.84 衰减）
    const weekly = diehard * 0.011 * picked.appeal + casual * 0.00045;
    const sixWeek = weekly * (touring ? 1.85 : 1) * (1 + (skill - 1) * 0.04) * 4.9;
    const stock = clamp(Math.round(Math.max(200, Math.min(sixWeek * 0.9, diehard * 0.08 + 300)) / 50) * 50, 100, 60000);
    const upfront = Math.round(stock * merchUnitCost(s, picked));
    const availCash = s.label.cash + (report ? report.revenueTotal - report.costTotal : 0);
    if (availCash < upfront + 6000) continue;
    const res = createMerchLine(s, { artistId: artist.id, productId: picked.id, price, stock, limited: false }, report);
    if (res.ok) {
      artist.cooldowns = { ...(artist.cooldowns ?? {}), autoMerchAbs: s.date.absWeek };
      if (staff) news(s, `🛍️ 巡演与周边总监 ${staff.name} 为 ${artist.name} 安排周边上新：《${res.line?.name ?? picked.name}》`, 'info', `按当前死忠盘与${touring ? '巡演热度' : '近期人气'}预估约 6 周销量，备货 ${stock.toLocaleString()} 件、定价 $${price}（建议价）；每星周边销量 +4%，滞销积压风险由总监按保守备货控制。`, 'staff', picked.icon);
    }
    void rng;
  }
}

/** r63：售罄结算——置 soldOut 标记并暂停消耗剩余周数；售罄新闻逐次播报，粉圈口碑 +1.2 每条产品线仅首次发放（避免补货刷口碑）。 */
function markMerchSoldOut(s: GameState, line: MerchLine, artist: Artist, product: MerchProductDef, exact: boolean): void {
  if (line.soldOut) return;
  line.soldOut = true;
  const firstReward = !line.soldOutRewardGiven;
  if (firstReward) {
    line.soldOutRewardGiven = true;
    artist.fandomRep = clamp((artist.fandomRep ?? 55) + 1.2, 0, 100);
  }
  const rev = Math.round(line.totalRevenue).toLocaleString();
  if (exact) {
    news(s, `🛍️ ${artist.name}《${line.name}》售罄！`, 'good', `备货 ${line.stock.toLocaleString()} 件在 ${Math.max(0, line.weeksTotal - line.weeksLeft)} 周内全部售罄，累计为公司带来 $${rev} 分成收入，粉丝直呼“补货”。${line.weeksLeft > 0 ? `销售窗口还剩 ${line.weeksLeft} 周，可在「巡演与周边」页补货继续售卖；售罄期间剩余周数暂停消耗。` : ''}${firstReward ? '粉圈口碑 +1.2。' : ''}`, 'player', product.icon);
  } else {
    const pct = Math.round((line.sold / Math.max(1, line.stock)) * 100);
    news(s, `🛍️ ${artist.name}《${line.name}》售罄！`, 'good', `销售窗口结束：备货 ${line.stock.toLocaleString()} 件售出 ${line.sold.toLocaleString()} 件（${pct}%），累计分成收入 $${rev}${firstReward ? '，接近售罄粉圈口碑 +1.2。' : '。'}`, 'player', product.icon);
  }
}

/** 每周周边结算：销量由死忠粉、路人盘、话题度、巡演、节日季、限量稀缺性与定价弹性决定 */
export function processMerch(s: GameState, rng: Rng, report: FinanceReport): void {
  const year = s.date.year;
  const week = s.date.week;
  const absWeek = s.date.absWeek;
  const liveMult = 1 + (roleStaff(s, 'live')?.skill ?? 0) * 0.04; // 巡演与周边总监：每星周边销量 +4%
  for (const line of s.merch) {
    const artist = findArtistById(s, line.artistId);
    if (!artist) { line.weeksLeft = 0; continue; }
    const product = MERCH_MAP[line.productId] ?? MERCH_PRODUCTS[0];
    if (line.weeksLeft <= 0) continue;
    // r63：售罄产品线立即结算并暂停（旧存档已 sold>=stock 但没有 soldOut 标记的也在此补一次售罄结算）
    if (line.stock > 0 && line.sold >= line.stock) { markMerchSoldOut(s, line, artist, product, true); continue; }
    const share = merchShareFor({ ...artist } as Artist) || 0.15;
    const diehard = Math.max(0, artist.diehardFans ?? 0);
    const casual = Math.max(0, artist.fans - diehard);
    const age = line.weeksTotal - line.weeksLeft; // 已售周数
    const decay = Math.pow(line.limited ? 0.72 : 0.84, age);
    const fresh = line.weeksLeft === line.weeksTotal ? 1.35 : 1; // 开售首周冲劲
    const touring = isArtistTouring(s, artist) ? 1.85 : 1;
    const holiday = week >= 46 || week <= 1 ? 1.3 : week <= 3 ? 0.8 : 1;
    const buzzF = 1 + clamp((artist.buzz ?? 25) - 25, -20, 75) / 160;
    const fanRepF = 0.6 + clamp((artist.fandomRep ?? 55) / 100, 0.2, 1.1) * 0.65;
    const limitedF = line.limited ? product.limitedAppeal : 1;
    const suggested = suggestedMerchPrice(s, artist, product);
    const priceF = clamp(Math.pow(suggested / line.price, 1.0), 0.3, 1.65);
    const baseDemand = diehard * 0.011 * product.appeal + casual * 0.00045;
    const cap = line.limited ? Math.max(120, Math.round(diehard * 0.035)) : Infinity;
    const mdPct = (s.storeDiscounts ?? []).find((x) => (x.scope === 'merch' || x.scope === 'bundle') && x.weeksLeft > 0)?.pct ?? 0;
    let units = Math.round(baseDemand * decay * fresh * touring * holiday * buzzF * fanRepF * limitedF * priceF * (1 + (mdPct / 100) * 1.6) * liveMult * rng.range(0.86, 1.14));
    if (Number.isFinite(cap)) units = Math.min(units, Math.round(cap));
    units = clamp(units, 0, line.stock - line.sold);
    const revenue = units * line.price * share * (1 - mdPct / 100);
    line.sold += units;
    line.totalUnits += units;
    line.weeksLeft -= 1;
    line.totalRevenue += revenue;
    line.history.push({ absWeek, year, week, units, revenue });
    if (line.history.length > 24) line.history.shift();
    if (revenue > 0) {
      report.revenueTotal += revenue;
      report.bookingRevenue += revenue;
      report.merchRevenue = (report.merchRevenue ?? 0) + revenue;
      report.divisions.management.revenue += revenue;
      artist.contract.totalEarned = (artist.contract.totalEarned ?? 0) + revenue;
      recoupAdvanceFromAncillary(artist, revenue, merchShareFor(artist));
    }
    if (units > 0) {
      artist.happiness = clamp(artist.happiness + 0.3, 0, 100);
      if (line.limited) artist.fandomRep = clamp((artist.fandomRep ?? 55) + 0.15, 0, 100);
    }
    if (line.stock > 0 && line.sold >= line.stock) {
      // r63：当周售罄立即触发一次售罄新闻与口碑奖励；后续周不再消耗 weeksLeft，等待补货
      markMerchSoldOut(s, line, artist, product, true);
    } else if (line.weeksLeft <= 0 && line.sold > 0) {
      const rate = line.sold / line.stock;
      if (rate > 0.92) {
        markMerchSoldOut(s, line, artist, product, false);
      } else if (rate < 0.45) {
        news(s, `📦 ${artist.name}《${line.name}》库存积压`, 'info', `到期仅售出 ${Math.round(rate * 100)}%，剩余库存成了仓库里的纪念品。下次备货或定价可以更保守一些。`, 'player', '📦');
      }
    }
  }
  if (s.merch.length > 40) s.merch = s.merch.filter((m) => m.weeksLeft > 0 || m.history.length > 0).slice(-40);
}

/* ------------------------------- 同步许可 Sync ------------------------------- */

const SYNC_TYPES: { type: SyncOffer['mediaType']; icon: string; mult: number; heat: number; buzz: number; desc: (t: string, a: string, extra: string) => string }[] = [
  { type: '影视剧插曲', icon: '🎬', mult: 1.1, heat: 8, buzz: 6, desc: (t, a, ex) => `一部备受期待的热门${ex}剧组看中了《${t}》，希望买下同步许可作为剧中关键场景的插曲。` },
  { type: '全国广告', icon: '📺', mult: 1.3, heat: 6, buzz: 7, desc: (t, a, ex) => `某大型品牌的全新${ex}广告 campaign 选用了《${t}》作为背景音乐，将在全国电视与网络投放。` },
  { type: '电子游戏', icon: '🎮', mult: 0.95, heat: 7, buzz: 5, desc: (t, a, ex) => `一款重量级${ex}游戏希望把《${t}》收录进原声带并用于预告片。` },
  { type: '综艺主题曲', icon: '📺', mult: 0.9, heat: 7, buzz: 7, desc: (t, a, ex) => `一档收视率极高的${ex}综艺节目想用《${t}》作为本季主题曲。` },
  { type: '品牌联名', icon: '🤝', mult: 1.15, heat: 5, buzz: 6, desc: (t, a, ex) => `一个潮流${ex}品牌希望与 ${a} 联名，并把《${t}》用作联名系列的主题曲。` },
];

/** 每周生成同步许可邀约（挂在已发行的作品上） */
export function generateSyncOffers(s: GameState, rng: Rng): void {
  s.syncOffers = s.syncOffers.filter((o) => o.expiresAbsWeek > s.date.absWeek);
  if (s.syncOffers.length >= 3) return;
  if (!rng.chance(0.55)) return;
  const year = s.date.year;
  const scale = dollarScale(year);
  const pool = s.releases.filter((r) => r.launched && !r.soldCatalog && !r.editionType && findArtistById(s, r.artistId) && r.releaseAbsWeek <= s.date.absWeek);
  if (!pool.length) return;
  const rel = rng.pick(pool);
  const artist = findArtistById(s, rel.artistId)!;
  if (s.syncOffers.some((o) => o.releaseId === rel.id)) return;
  const def = rng.pick(SYNC_TYPES);
  const hot = clamp(rel.heat / 100, 0, 1);
  const recent = Math.exp(-Math.max(0, s.date.absWeek - rel.releaseAbsWeek) / 80);
  const genreSync: Partial<Record<GenreId, number>> = { pop: 1.15, rnb: 1.15, rock: 1.1, hiphop: 1.1, country: 0.95, folk: 1.05, jazz: 1.0, latin: 1.05, edm: 1.1, synthpop: 1.05, soul: 1.0, disco: 0.95, funk: 1.0, punk: 0.95, metal: 0.9, grunge: 0.95, reggae: 1.0 };
  const other = ['汽车', '饮料', '运动鞋', '手机', '时装', '快餐', '香水', '啤酒'][rng.int(0, 7)];
  const showKind = ['悬疑剧', '都市情感剧', '年代大剧', '青春剧', '科幻大片', '喜剧电影'][rng.int(0, 5)];
  const ex = def.type === '影视剧插曲' ? showKind : def.type === '电子游戏' ? rng.pick(['开放世界', '射击', '竞速', '角色扮演']) : def.type === '全国广告' ? other : def.type === '综艺主题曲' ? rng.pick(['音乐', '旅行', '美食', '竞技']) : other;
  const fee = Math.round(((3500 + Math.pow(artist.fame, 1.35) * 180 + rel.heat * 520 + (hasTrait(artist, 'idol') ? 2200 : 0)) * def.mult * (0.65 + 0.35 * recent) * (genreSync[rel.genre] ?? 1) * scale * rng.range(0.8, 1.3)) / 100) * 100;
  const offer: SyncOffer = {
    id: `sy${s.seq++}`, releaseId: rel.id, artistId: artist.id, mediaType: def.type, icon: def.icon,
    title: `${def.type} · 《${rel.title}》`,
    desc: def.desc(rel.title, artist.name, ex),
    fee: Math.max(2000, fee), heatBoost: Math.round(def.heat * (0.7 + hot * 0.6)), buzzBoost: def.buzz, expiresAbsWeek: s.date.absWeek + 3,
  };
  s.syncOffers.push(offer);
}

export function applySyncOffer(s: GameState, offerId: string, auto = false, report?: FinanceReport): { ok: boolean; error?: string; message?: string } {
  const idx = s.syncOffers.findIndex((o) => o.id === offerId);
  if (idx < 0) return { ok: false, error: '该邀约已失效' };
  const offer = s.syncOffers[idx];
  s.syncOffers.splice(idx, 1);
  const rel = findReleaseById(s, offer.releaseId);
  const artist = findArtistById(s, offer.artistId);
  // r47：周推进中自动接洽的同步许可授权费记入当周财报（其他收入 / 管理事业部）；玩家手动接受（无 report）仍立即入账
  if (report) { report.revenueTotal += offer.fee; report.divisions.management.revenue += offer.fee; }
  else { s.label.cash += offer.fee; s.label.totalRevenue += offer.fee; }
  if (artist) {
    artist.contract.totalEarned = (artist.contract.totalEarned ?? 0) + offer.fee;
    artist.happiness = clamp(artist.happiness + 3, 0, 100);
    artist.contract.totalPaid = (artist.contract.totalPaid ?? 0) + offer.fee * 0.1;
  }
  if (rel) {
    rel.heat = clamp(rel.heat + offer.heatBoost, 0, 100);
    applyStreamBoost(rel, { weeks: 2, mult: 1.12, label: `${offer.mediaType}曝光` });
    if (rel.status === 'catalog') rel.status = 'active';
  }
  if (artist) {
    artist.buzz = clamp((artist.buzz ?? 25) + offer.buzzBoost, 0, 100);
    artist.publicRep = clamp((artist.publicRep ?? 55) + (offer.mediaType === '全国广告' ? 0.5 : 1.2), 0, 100);
    if (offer.mediaType === '全国广告' && (artist.prefs?.artistic ?? 50) > 68) artist.happiness = clamp(artist.happiness - 2, 0, 100);
  }
  const msg = `${offer.title} 达成同步许可：授权费 $${offer.fee.toLocaleString()} 入账，《${rel?.title ?? ''}》热度 +${offer.heatBoost}，流媒体获得二次曝光。`;
  news(s, `${auto ? '【自动签约】' : ''}${offer.icon} ${offer.title}`, 'good', msg, 'player', offer.icon);
  return { ok: true, message: msg };
}

export function declineSyncOffer(s: GameState, offerId: string): void {
  s.syncOffers = s.syncOffers.filter((o) => o.id !== offerId);
}

/* ------------------------------- 曲库买卖 Catalog Sale ------------------------------- */

export function catalogValue(s: GameState, artistId: string): number {
  const artist = findArtistById(s, artistId);
  if (!artist) return 0;
  const scale = dollarScale(s.date.year);
  const rels = s.releases.filter((r) => r.artistId === artistId && r.launched && !r.soldCatalog);
  if (rels.length < 2) return 0;
  let val = 0;
  for (const r of rels) {
    const at = s.allTimeSingles[r.id]?.totalPoints ?? 0;
    val += r.totalRevenue * 1.8 + (r.totalCertUnits ?? 0) * 0.9 * scale + at * 0.2;
    if (r.kind === 'album') val += (r.peakAlbum != null && r.peakAlbum <= 10 ? 1 : 0) * 60000 * scale;
  }
  val += Math.pow(artist.fame, 1.5) * 2500 * scale + (artist.diehardFans ?? 0) * 1.0 * scale + (artist.history.awards ?? 0) * 60000 * scale;
  return Math.round(val / 1000) * 1000;
}

export function canSellCatalog(s: GameState, artistId: string): { ok: boolean; reason?: string; value: number } {
  const artist = findArtistById(s, artistId);
  if (!artist) return { ok: false, reason: '找不到艺人', value: 0 };
  // r57：离队艺人只有在母带 / 录音版权仍归公司（全约 / 唱片约）时，曲库才仍属公司资产、可挂牌出售
  if (artist.leftAbsWeek != null && !artist.mastersWithCompany) return { ok: false, reason: '该艺人已离队且母带归艺人所有，公司无权出售其曲库', value: 0 };
  const rels = s.releases.filter((r) => r.artistId === artistId && r.launched && !r.soldCatalog);
  if (rels.length < 2) return { ok: false, reason: '至少需要 2 张已发行作品才能挂牌出售曲库', value: 0 };
  const value = catalogValue(s, artistId);
  if (value < 500000 * dollarScale(s.date.year)) return { ok: false, reason: '曲库估值过低，暂无买家感兴趣', value };
  return { ok: true, value };
}

/** 出售某位艺人的全部曲库：一次性获得巨额现金，但以后这些作品不再为公司产生收入 */
export function sellCatalog(s: GameState, artistId: string): { ok: boolean; error?: string; message?: string; value?: number } {
  const chk = canSellCatalog(s, artistId);
  if (!chk.ok) return { ok: false, error: chk.reason };
  const artist = findArtistById(s, artistId)!;
  const value = chk.value;
  s.label.cash += value;
  s.label.totalRevenue += value;
  const count = s.releases.filter((r) => r.artistId === artistId && r.launched && !r.soldCatalog).length;
  for (const r of s.releases) if (r.artistId === artistId && r.launched) {
    // r44：若已付费预约本周拍台但尚未推进周结算，曲库出售时自动退回拍台费并取消预约，避免付了钱却没行程
    if (r.usRadio?.plan) {
      const refund = r.usRadio.plan.cost ?? 0;
      if (refund > 0) {
        s.label.cash += refund;
        s.label.totalCosts = Math.max(0, s.label.totalCosts - refund);
        r.totalCost = Math.max(0, r.totalCost - refund);
      }
      r.usRadio.plan = null;
    }
    if (r.usRadio) r.usRadio.promotedUntilAbs = 0;
    r.soldCatalog = true;
    if (r.campaign) r.campaign.levels = {};
  }
  artist.happiness = clamp(artist.happiness + 6, 0, 100);
  artist.fame = clamp(artist.fame + 1, 0, 100);
  const msg = `投资机构以 $${value.toLocaleString()} 收购了 ${artist.name} 名下 ${count} 张作品的录音曲库。一次性现金到账，此后这些作品在流媒体与榜单上的收入归买方所有（仍会作为历史作品在榜）。`;
  news(s, `💼 曲库交易：${artist.name} 曲库以 $${value.toLocaleString()} 成交`, 'money', msg, 'player', '💼');
  return { ok: true, message: msg, value };
}

/** 彩铃/铃声下载（2003–2008）：流派与副歌抓耳度驱动的额外收入流 */
const RINGTONE_FIT: Record<GenreId, number> = {
  hiphop: 1.32, rnb: 1.28, pop: 1.2, edm: 1.12, latin: 1.1, country: 0.98, rock: 0.9, soul: 1.0, funk: 1.0, synthpop: 1.02, disco: 0.86, punk: 0.82, reggae: 0.9, folk: 0.62, jazz: 0.55, metal: 0.68, grunge: 0.7,
  blues: 0.7, gospel: 0.95, classical: 0.35, swing: 0.5, rockabilly: 0.8, altrock: 0.88, indie: 0.9, emo: 1.05,
  bluegrass: 0.5, americana: 0.85, smoothjazz: 0.7, house: 1.05, kpop: 1.3, jpop: 1.18, reggaeton: 1.22, citypop: 0.95, trap: 1.28,
  dancepop: 1.24, teenpop: 1.26, electropop: 1.12, poprock: 0.92, adultpop: 0.9, altpop: 0.95,
  classicrock: 0.82, hardrock: 0.78, glammetal: 0.72, poppunk: 1.02, postgrunge: 0.82,
  contemporaryrnb: 1.3, newjackswing: 1.18, neosoul: 0.9, altrnb: 1.08,
  boombap: 1.08, gangstarap: 1.05, crunk: 1.3, drill: 1.22, poprap: 1.3,
  classiccountry: 0.92, neotraditional: 0.95, brocountry: 1.04, outlawcountry: 0.78, countrypop: 1.08,
  latinpop: 1.18, eurodance: 1.16, trance: 1.04, dubstep: 1.0, tropicalhouse: 1.08,
};

export function calcRingtone(s: GameState, release: Release, hook: number, appealIdx: number, heatIdx: number, rng: Rng): { units: number; revenue: number } {
  const year = s.date.year;
  if (release.kind !== 'single' || year < 2003 || year > 2008) return { units: 0, revenue: 0 };
  const artist = findArtistById(s, release.artistId);
  if (!artist) return { units: 0, revenue: 0 };
  const scale = dollarScale(year);
  const fameIdx = 0.16 + 0.84 * Math.pow(clamp(artist.fame, 0, 100) / 100, 0.9);
  const fit = RINGTONE_FIT[release.genre] ?? 1;
  const units = Math.max(0, 9000 * Math.pow(fameIdx, 1.0) * fit * Math.pow(hook / 65, 1.6) * Math.pow(appealIdx, 1.1) * heatIdx * (0.8 + (year - 2003) * 0.06) * rng.range(0.8, 1.2));
  const revenue = units * 1.35 * clamp(scale / 0.95, 0.8, 1.25);
  return { units, revenue };
}

export { roleEnabled, round, GENRE_MAP, refPointScale, effectiveStats, addFans };
