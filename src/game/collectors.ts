/* r75：实体唱片收藏版本与限量发售（彩胶 / 溅墨 / 画胶 / 卡带复兴 / RSD 唱片店日限定）
 * 纯函数单一事实来源：WorkExtras 收藏版本卡 / actions / r75test。
 * 现实依据（详见 docs/R75_COLLECTORS.md）：
 * - 彩胶变体（Colored Vinyl）：2010 年代起成为黑胶复兴核心驱动力；2024 年约 24% 黑胶发行有彩色变体，收藏者会为同一专辑买多版；
 *   供给稀缺时限定版二手溢价明显（Fan base 会为编号/限量/签名单买账）。
 * - 溅墨 / 透明胶（Splatter / Translucent）与画胶（Picture Disc）：更高压制成本与更低产量，收藏与转售溢价更高；画胶常被硬核黑胶迷吐槽音质。
 * - 卡带复兴（Cassette Revival）：2014 年后独立/流行艺人重新发行限定卡带（低成本、低产量、强粉丝向）。
 * - Record Store Day（RSD，2008 起，每年 4 月第三个周六 + 11 月 Black Friday）：独立唱片店限定独占发行，限量、发售日集中、常秒罄并在二级市场溢价；
 *   2024 年 RSD 单日帮助独立唱片店创下高额销售；2023 美国黑胶销售约 $1.4B（连续 17 年增长，占实体收入约 71%）。
 * - 黑胶压盘产能：2020–2022 需求爆发使压盘周期拉长到 6–11 个月（RSD 与限定变体进一步挤占产能）；本作把限定版抽象为一次性小批量生产 + 收藏需求去化。
 */
import type { Artist, CollectorEditionKind, CollectorEditionRecord, GameState, Release } from './types';
import { dollarScale } from './eras';
import { clamp } from './rng';

export interface CollectorEditionDef {
  kind: CollectorEditionKind;
  name: string;
  short: string;
  icon: string;
  fromYear: number;
  needVinyl: boolean;
  needVinylLP: boolean;
  unitCostBase: number; // 2020 美元/张
  priceBase: number; // 2020 美元/张
  setupBase: number; // 2020 美元一次性开版/压盘排产
  appeal: number;
  minQty: number;
  maxQty: number;
  desc: string;
}

export const COLLECTOR_EDITION_DEFS: Record<CollectorEditionKind, CollectorEditionDef> = {
  color: { kind: 'color', name: '彩胶限定版', short: '彩胶', icon: '🌈', fromYear: 2010, needVinyl: true, needVinylLP: false, unitCostBase: 9.5, priceBase: 32.98, setupBase: 800, appeal: 1.0, minQty: 250, maxQty: 5000, desc: '单色彩胶/透明彩胶限定发行：黑胶复兴主力，成本适中，收藏者愿意为配色重复购买。' },
  splatter: { kind: 'splatter', name: '溅墨彩胶限定版', short: '溅墨', icon: '🎨', fromYear: 2016, needVinyl: true, needVinylLP: false, unitCostBase: 11.5, priceBase: 37.98, setupBase: 1000, appeal: 1.15, minQty: 250, maxQty: 4000, desc: '溅墨/泼墨/双层彩胶：压制良率低、成本高，收藏溢价与晒图传播度高。' },
  picture: { kind: 'picture', name: '画胶 Picture Disc', short: '画胶', icon: '🖼️', fromYear: 2012, needVinyl: true, needVinylLP: true, unitCostBase: 14, priceBase: 42.98, setupBase: 1400, appeal: 1.25, minQty: 250, maxQty: 3000, desc: '专辑封面直接印在盘面：适合展示与收藏，限量发售后二级市场溢价高（硬核黑胶迷对音质有争议）。' },
  cassette: { kind: 'cassette', name: '卡带复兴限定版', short: '卡带', icon: '📼', fromYear: 2014, needVinyl: false, needVinylLP: false, unitCostBase: 3.2, priceBase: 14.98, setupBase: 350, appeal: 0.85, minQty: 250, maxQty: 5000, desc: '2014 年后的卡带复兴：成本极低、库存风险小，独立/流行粉圈与收藏党青睐的限量周边。' },
  rsd: { kind: 'rsd', name: 'RSD 唱片店日限定版', short: 'RSD', icon: '🎁', fromYear: 2008, needVinyl: true, needVinylLP: false, unitCostBase: 10.5, priceBase: 34.98, setupBase: 1200, appeal: 1.35, minQty: 300, maxQty: 3000, desc: 'Record Store Day 独立唱片店限定独占：每年 4 月/11 月集中发售，限量编号、话题度最高——需提前排产，容易秒罄并产生二级溢价。' },
};

export const COLLECTOR_EDITION_LIST: CollectorEditionKind[] = ['color', 'splatter', 'picture', 'cassette', 'rsd'];
export const COLLECTOR_MAX_EDITIONS = 3;

function defOf(kind: CollectorEditionKind): CollectorEditionDef {
  return COLLECTOR_EDITION_DEFS[kind] ?? COLLECTOR_EDITION_DEFS.color;
}

function hasVinylFormat(rel: Release): boolean {
  const fmts = rel.formats ?? [];
  return fmts.includes('vinylLP') || fmts.includes('vinylSingle');
}

export function collectorEditionUnlock(s: GameState, rel: Release, kind: CollectorEditionKind): { ok: boolean; reason?: string } {
  const def = defOf(kind);
  if (!rel || !rel.launched) return { ok: false, reason: '作品上线后才能发售收藏版本' };
  if (rel.soldCatalog) return { ok: false, reason: '曲库已出售，无法再制作收藏版本' };
  const year = s.date.year;
  if (year < def.fromYear) return { ok: false, reason: `${def.name} 要到 ${def.fromYear} 年才出现` };
  if (def.needVinylLP && !(rel.formats ?? []).includes('vinylLP')) return { ok: false, reason: `${def.name} 仅支持黑胶唱片 LP 作品` };
  if (def.needVinyl && !hasVinylFormat(rel)) return { ok: false, reason: `${def.name} 需要作品包含黑胶格式（黑胶 LP / 7 寸彩胶单曲）` };
  const editions = rel.collectorEditions ?? [];
  if (editions.some((e) => e.kind === kind)) return { ok: false, reason: `本作已发售过${def.name}` };
  if (editions.length >= COLLECTOR_MAX_EDITIONS) return { ok: false, reason: `同一作品最多发售 ${COLLECTOR_MAX_EDITIONS} 种收藏版本（再多会被粉丝骂“割韭菜”）` };
  return { ok: true };
}

export interface CollectorEstimate {
  kind: CollectorEditionKind;
  name: string;
  icon: string;
  qty: number;
  unitCost: number;
  price: number;
  setup: number;
  cost: number;
  expectedUnits: number;
  sellRate: number;
  grossRevenue: number;
  netRevenue: number;
  profit: number;
  resaleMarkup: number;
  buzzGain: number;
  heatGain: number;
  fandomDelta: number;
  publicDelta: number;
  editionIndex: number;
}

/** 收藏版需求预估（确定式，无 RNG）：核心收藏盘（死忠/名气/热度/传播）× 版本吸引力 × 版本边际递减 × 限量稀缺性 × 价格弹性 */
export function estimateCollectorEdition(s: GameState, rel: Release, artist: Pick<Artist, 'diehardFans' | 'fame' | 'buzz' | 'fandomRep' | 'publicRep'> | undefined, kind: CollectorEditionKind, qty: number): CollectorEstimate {
  const def = defOf(kind);
  const year = s.date.year;
  const scale = dollarScale(year);
  const q = clamp(Math.round(Number.isFinite(qty) ? qty : def.minQty), def.minQty, def.maxQty);
  const unitCost = Math.round(def.unitCostBase * scale * 100) / 100;
  const price = Math.round(def.priceBase * scale * 100) / 100;
  const setup = Math.round(def.setupBase * scale);
  const cost = Math.round(q * unitCost + setup);
  const editions = rel.collectorEditions ?? [];
  const editionIndex = editions.length;
  const fanMult = [1, 0.82, 0.58][Math.min(2, editionIndex)] ?? 0.58;
  const dh = clamp(Number.isFinite(artist?.diehardFans) ? (artist?.diehardFans as number) : 0, 0, 5_000_000);
  const fame = clamp(Number.isFinite(artist?.fame) ? (artist?.fame as number) : 30, 0, 100);
  const buzz = clamp(Number.isFinite(artist?.buzz) ? (artist?.buzz as number) : 25, 0, 100);
  const heat = clamp(Number.isFinite(rel.heat) ? rel.heat : 20, 0, 100);
  const demandRaw = (180 + Math.pow(Math.max(0, dh) / 10_000, 0.4) * 85 + fame * 7 + heat * 5 + buzz * 2.5) * def.appeal * fanMult * (0.8 + buzz / 250);
  const priceF = clamp(Math.pow(def.priceBase / Math.max(1, def.priceBase), 0.8), 0.7, 1.2);
  const expected = Math.max(50, demandRaw * priceF);
  const sellRate = clamp(expected / q, 0.12, 1);
  const expectedUnits = Math.min(q, Math.round(q * sellRate));
  const grossRevenue = Math.round(expectedUnits * price);
  const netRevenue = Math.round(grossRevenue * 0.80); // 20% 渠道/支付/独立店分成与履约
  const profit = netRevenue - cost;
  const soldOut = sellRate >= 0.995;
  const resaleMarkup = soldOut ? Math.round((1 + 0.45 * def.appeal) * 100) / 100 : Math.round((1 + 0.08 * def.appeal) * 100) / 100;
  // 口碑/热度：首发版本加分，第二版轻微反噬，第三版“割韭菜”扣分
  let fandomDelta = editionIndex === 0 ? 0.45 : editionIndex === 1 ? -0.10 : -1.6;
  let publicDelta = editionIndex === 0 ? 0.10 : editionIndex === 1 ? -0.05 : -0.55;
  let buzzGain = 0.9 + def.appeal * 0.8 + (soldOut ? 0.8 : 0);
  let heatGain = 2.5 + def.appeal * 1.5 + (soldOut ? 2 : 0);
  if (kind === 'picture') publicDelta -= 0.15; // 画胶音质争议
  if (kind === 'rsd') { buzzGain += 0.5; heatGain += 2; }
  return {
    kind, name: def.name, icon: def.icon, qty: q, unitCost, price, setup, cost, expectedUnits, sellRate: Math.round(sellRate * 100) / 100,
    grossRevenue, netRevenue, profit, resaleMarkup, buzzGain: Math.round(buzzGain * 10) / 10, heatGain: Math.round(heatGain * 10) / 10,
    fandomDelta, publicDelta, editionIndex,
  };
}

export interface CollectorDropResult {
  ok: boolean;
  error?: string;
  message?: string;
  estimate?: CollectorEstimate;
  record?: CollectorEditionRecord;
}

/** 发售收藏版本：先付制作成本，再按预估需求去化（一次结算）；更新口碑/热度并播报新闻 */
export function dropCollectorEdition(d: GameState, releaseId: string, kind: CollectorEditionKind, qty: number): CollectorDropResult {
  const rel = d.releases.find((r) => r.id === releaseId);
  if (!rel) return { ok: false, error: '找不到作品' };
  const def = defOf(kind);
  const unlock = collectorEditionUnlock(d, rel, kind);
  if (!unlock.ok) return { ok: false, error: unlock.reason };
  const qRaw = Number(qty);
  if (!Number.isFinite(qRaw) || qRaw < def.minQty || qRaw > def.maxQty) return { ok: false, error: `${def.short}限定数量需在 ${def.minQty}–${def.maxQty} 张之间` };
  if (qRaw % 50 !== 0) return { ok: false, error: '收藏版数量需为 50 的整数倍（压盘按 50 张一档）' };
  const q = Math.round(qRaw);
  const artist = d.artists.find((a) => a.id === rel.artistId) ?? (d.alumni ?? []).find((a) => a.id === rel.artistId);
  if (!artist) return { ok: false, error: '找不到艺人（艺人与曲库均已不在公司）' };
  const est = estimateCollectorEdition(d, rel, artist, kind, q);
  if (d.label.cash < est.cost) return { ok: false, error: `现金不足以支付制作费 $${est.cost.toLocaleString()}（当前 $${Math.round(d.label.cash).toLocaleString()}）` };
  // 制作投入
  d.label.cash -= est.cost;
  d.label.totalCosts = (d.label.totalCosts ?? 0) + est.cost;
  rel.totalCost = (rel.totalCost ?? 0) + est.cost;
  // 回款（渠道/独立店/支付分成后净额）
  d.label.cash += est.netRevenue;
  d.label.totalRevenue += est.netRevenue;
  rel.totalRevenue = (rel.totalRevenue ?? 0) + est.netRevenue;
  // 口碑/热度
  rel.heat = clamp((rel.heat ?? 0) + est.heatGain, 0, 100);
  artist.buzz = clamp((artist.buzz ?? 25) + est.buzzGain, 0, 100);
  artist.fandomRep = clamp((artist.fandomRep ?? 55) + est.fandomDelta, 0, 100);
  artist.publicRep = clamp((artist.publicRep ?? 55) + est.publicDelta, 0, 100);
  const rec: CollectorEditionRecord = {
    kind, name: def.name, icon: def.icon, qty: q, sold: est.expectedUnits, sellRate: est.sellRate, price: est.price, unitCost: est.unitCost,
    cost: est.cost, grossRevenue: est.grossRevenue, netRevenue: est.netRevenue, resaleMarkup: est.resaleMarkup,
    absWeek: d.date.absWeek, year: d.date.year,
    note: est.sellRate >= 0.995 ? `限量秒罄：二级市场溢价约 ×${est.resaleMarkup.toFixed(2)}` : est.sellRate < 0.45 ? '备货偏多，余货转入清仓渠道' : undefined,
  };
  if (!rel.collectorEditions) rel.collectorEditions = [];
  rel.collectorEditions.push(rec);
  const soldOut = est.sellRate >= 0.995;
  const title = soldOut ? `💿 ${artist.name}《${rel.title}》${def.name} ${q.toLocaleString()} 张限定秒罄！` : `💿 ${artist.name}《${rel.title}》发售${def.name}`;
  const text = `${def.name}限量 ${q.toLocaleString()} 张（发售价 $${est.price.toFixed(2)}，制作成本 $${est.cost.toLocaleString()}）：售出约 ${est.expectedUnits.toLocaleString()} 张（${Math.round(est.sellRate * 100)}% ${soldOut ? '· 秒罄' : ''}），净回款 $${est.netRevenue.toLocaleString()}（已扣 20% 渠道/支付/履约），热度和话题上升${est.editionIndex >= 2 ? '；但同作第 3 版被粉丝吐槽“割韭菜”，粉圈口碑下滑' : est.editionIndex === 1 ? '；第二版边际需求递减' : ''}。${rec.note ? rec.note + '。' : ''}`;
  d.news.unshift({ id: `nw${d.seq++}`, absWeek: d.date.absWeek, year: d.date.year, week: d.date.week, title, text, tone: soldOut ? 'good' : 'info', icon: def.icon, read: false, category: 'player' });
  if (d.news.length > 160) d.news.length = 160;
  const message = `${soldOut ? '💿 秒罄！' : '💿 '}${def.name}发售 ${q.toLocaleString()} 张：售出约 ${est.expectedUnits.toLocaleString()}（${Math.round(est.sellRate * 100)}%），制作成本 $${est.cost.toLocaleString()}、净回款 $${est.netRevenue.toLocaleString()}、净收益 $${est.profit.toLocaleString()}；热度 +${est.heatGain}、话题 +${est.buzzGain}、粉圈口碑 ${est.fandomDelta >= 0 ? '+' : ''}${est.fandomDelta.toFixed(2)} / 公众 ${est.publicDelta >= 0 ? '+' : ''}${est.publicDelta.toFixed(2)}。`;
  return { ok: true, message, estimate: est, record: rec };
}

/** UI 用：某作品已发售收藏版本汇总 */
export function collectorSummary(rel: Release): { count: number; units: number; netRevenue: number; cost: number } {
  const list = rel.collectorEditions ?? [];
  return {
    count: list.length,
    units: list.reduce((t, e) => t + e.sold, 0),
    netRevenue: list.reduce((t, e) => t + e.netRevenue, 0),
    cost: list.reduce((t, e) => t + e.cost, 0),
  };
}
