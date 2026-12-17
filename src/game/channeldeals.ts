/* 渠道与平台体系（r29 校准）：实体经销商、流媒体/数字平台合作、网购/官网 D2C 电商——用分成换铺货与曝光
 * - 所有实体经销商净收入倍率 = physicalDemand × (1 − share)，确保每档付费合约都优于「自主铺货」（基准 ×0.92）
 * - 按年代解锁：流媒体/数字平台协议与电商方案只在对应年代出现，不会在 1965 年看到流媒体推荐位协议
 */
import type { GameState } from './types';
import { dollarScale } from './eras';
import { news, companyLifetimeUnits } from './releases';

export interface DistributorDef {
  id: string; name: string; icon: string; desc: string; share: number; physicalDemand: number;
  upfrontBase: number; minUnits: number; from: number;
}
export const DISTRIBUTORS: DistributorDef[] = [
  { id: 'self', name: '自主铺货', icon: '📮', desc: '默认：自己跑唱片店与线上渠道，实体抽成低（8%），覆盖有限；实体净收入约 ×0.92。', share: 0.08, physicalDemand: 1.0, upfrontBase: 0, minUnits: 0, from: 1950 },
  { id: 'regional', name: '区域经销商协议', icon: '🚚', desc: '区域经销商吃货：实体需求 +22%，经销商抽走实体收入 15%；实体净收入约 ×1.04（比自主铺货 +13%）。', share: 0.15, physicalDemand: 1.22, upfrontBase: 4000, minUnits: 0, from: 1950 },
  { id: 'national', name: '全国经销商网络', icon: '🏬', desc: '全国连锁唱片行/大卖场/电商：实体需求 +40%，抽成 18%；实体净收入约 ×1.15（比自主铺货 +25%）。', share: 0.18, physicalDemand: 1.4, upfrontBase: 35000, minUnits: 200000, from: 1955 },
  { id: 'global', name: '全球分销网络', icon: '🌐', desc: '跨国分销与海外铺货：实体需求 +60%，抽成 19%；实体净收入约 ×1.30（比自主铺货 +41%）。', share: 0.19, physicalDemand: 1.6, upfrontBase: 120000, minUnits: 1500000, from: 1960 },
];

export interface PlatformDef {
  id: string; name: string; icon: string; desc: string; streamRevMult: number; upfrontBase: number; minFame: number; from: number;
}
export const PLATFORMS: PlatformDef[] = [
  { id: 'none', name: '无特殊协议', icon: '🎧', desc: '默认上架各流媒体平台，没有额外推荐位与分成。', streamRevMult: 1.0, upfrontBase: 0, minFame: 0, from: 1950 },
  { id: 'independent', name: '独立数字分发商', icon: '📡', desc: '独立数字分发协议（2005 年起）：进入更多长尾数字/流媒体平台，流媒体收入 ×1.05。', streamRevMult: 1.05, upfrontBase: 2500, minFame: 0, from: 2005 },
  { id: 'playlist', name: '主流 DSP 推荐位协议', icon: '🎚️', desc: '付费换取首页/编辑歌单推荐位（2010 年起，需厂牌声望 ≥ 15）：流媒体收入 ×1.12。', streamRevMult: 1.12, upfrontBase: 18000, minFame: 15, from: 2010 },
  { id: 'flagship', name: '全球平台战略合作', icon: '🌟', desc: '与全球流媒体巨头战略合作（2015 年起，需厂牌声望 ≥ 45）：流媒体收入 ×1.25。', streamRevMult: 1.25, upfrontBase: 90000, minFame: 45, from: 2015 },
];

export interface EcommerceDef {
  id: string; name: string; icon: string; desc: string; webStoreMult: number; upfrontBase: number; minFame: number; from: number;
}
export const ECOMMERCE: EcommerceDef[] = [
  { id: 'd2c', name: '官网 / 邮购直营', icon: '🛒', desc: '默认：官网 D2C 上架签名版/限量版（吃死忠粉），无额外加成；1995 年起发行时勾选「官网 D2C」即可生效。', webStoreMult: 1.0, upfrontBase: 0, minFame: 0, from: 1950 },
  { id: 'flagship_store', name: '电商平台旗舰店', icon: '🏪', desc: '入驻大型电商平台开旗舰店（2004 年起）：官网/D2C 作品销量 ×1.35。', webStoreMult: 1.35, upfrontBase: 12000, minFame: 0, from: 2004 },
  { id: 'omnichannel', name: '全渠道新零售', icon: '📱', desc: '线上线下一体化新零售（2018 年起，需厂牌声望 ≥ 30；直播带货/即时零售/会员订阅）：D2C 作品销量 ×1.70。', webStoreMult: 1.7, upfrontBase: 45000, minFame: 30, from: 2018 },
];

export type ChannelKind = 'distributor' | 'platform' | 'ecommerce';

export function currentDistributor(s: GameState): DistributorDef { return DISTRIBUTORS.find((x) => x.id === (s.channelDeals?.distributor ?? 'self')) ?? DISTRIBUTORS[0]; }
export function currentPlatform(s: GameState): PlatformDef { return PLATFORMS.find((x) => x.id === (s.channelDeals?.platform ?? 'none')) ?? PLATFORMS[0]; }
export function currentEcommerce(s: GameState): EcommerceDef { return ECOMMERCE.find((x) => x.id === (s.channelDeals?.ecommerce ?? 'd2c')) ?? ECOMMERCE[0]; }

/** 实体经销商净收入倍率（实体需求 × (1 − 抽成)） */
export function distributorNetMult(d: { physicalDemand: number; share: number }): number {
  return d.physicalDemand * (1 - d.share);
}
export const SELF_NET_MULT = distributorNetMult(DISTRIBUTORS[0]);

/** 供发行结算读取的渠道倍率 */
export function channelMults(s: GameState): { physicalDemand: number; distShare: number; streamRevMult: number; webStoreMult: number } {
  const d = currentDistributor(s), p = currentPlatform(s), e = currentEcommerce(s);
  return { physicalDemand: d.physicalDemand, distShare: d.share, streamRevMult: p.streamRevMult, webStoreMult: e.webStoreMult };
}

export function signChannelDeal(d: GameState, kind: ChannelKind, id: string): { ok: boolean; error?: string; message?: string } {
  const year = d.date.year;
  const scale = dollarScale(year);
  const cd = d.channelDealCooldown?.[kind];
  if (cd != null && d.date.absWeek < cd) return { ok: false, error: `刚换过${kind === 'distributor' ? '经销商' : kind === 'platform' ? '平台协议' : '电商方案'}，还需 ${cd - d.date.absWeek} 周才能再改` };
  d.channelDeals ??= {};
  d.channelDealCooldown ??= {};
  if (kind === 'distributor') {
    const def = DISTRIBUTORS.find((x) => x.id === id);
    if (!def) return { ok: false, error: '找不到该经销商' };
    if (year < def.from) return { ok: false, error: `「${def.name}」从 ${def.from} 年起才可签约` };
    if (companyLifetimeUnits(d) < def.minUnits) return { ok: false, error: `累计销量不足：签约「${def.name}」需要公司历史累计销量达到 ${def.minUnits.toLocaleString()} 张（当前 ${Math.floor(companyLifetimeUnits(d)).toLocaleString()}）` };
    const cost = Math.round(def.upfrontBase * scale);
    if (d.label.cash < cost) return { ok: false, error: `现金不足：签约金 $${cost.toLocaleString()}` };
    d.label.cash -= cost; d.label.totalCosts += cost;
    d.channelDeals.distributor = def.id; d.channelDealCooldown.distributor = d.date.absWeek + 8;
    news(d, `🚚 渠道更新：${d.label.name} 签下「${def.name}」`, 'money', `${def.desc} 签约金 $${cost.toLocaleString()}。实体需求 ×${def.physicalDemand}、抽成 ${Math.round(def.share * 100)}%（实体净收入约 ×${distributorNetMult(def).toFixed(2)}）立即生效于所有在售实体作品。`, 'player', '🚚');
    return { ok: true, message: `已切换经销商为「${def.name}」：实体需求 ×${def.physicalDemand}、抽成 ${Math.round(def.share * 100)}%，实体净收入约 ×${distributorNetMult(def).toFixed(2)}。` };
  }
  if (kind === 'platform') {
    const def = PLATFORMS.find((x) => x.id === id);
    if (!def) return { ok: false, error: '找不到该平台协议' };
    if (year < def.from) return { ok: false, error: `「${def.name}」从 ${def.from} 年起才出现（流媒体/数字分发年代）` };
    if (d.label.fame < def.minFame) return { ok: false, error: `厂牌声望不足：需要 ≥ ${def.minFame}` };
    const cost = Math.round(def.upfrontBase * scale);
    if (d.label.cash < cost) return { ok: false, error: `现金不足：需要 $${cost.toLocaleString()}` };
    d.label.cash -= cost; d.label.totalCosts += cost;
    d.channelDeals.platform = def.id; d.channelDealCooldown.platform = d.date.absWeek + 4;
    news(d, `🎧 流媒体平台合作：${d.label.name} 签下「${def.name}」`, 'money', `${def.desc} 投入 $${cost.toLocaleString()}；所有作品流媒体收入倍率 ×${def.streamRevMult}。`, 'player', '🎧');
    return { ok: true, message: `已签下「${def.name}」：流媒体收入 ×${def.streamRevMult}。` };
  }
  const def = ECOMMERCE.find((x) => x.id === id);
  if (!def) return { ok: false, error: '找不到该电商方案' };
  if (year < def.from) return { ok: false, error: `「${def.name}」从 ${def.from} 年起才出现` };
  if (d.label.fame < def.minFame) return { ok: false, error: `厂牌声望不足：需要 ≥ ${def.minFame}` };
  const cost = Math.round(def.upfrontBase * scale);
  if (d.label.cash < cost) return { ok: false, error: `现金不足：需要 $${cost.toLocaleString()}` };
  d.label.cash -= cost; d.label.totalCosts += cost;
  d.channelDeals.ecommerce = def.id; d.channelDealCooldown.ecommerce = d.date.absWeek + 4;
  news(d, `🛒 网购渠道升级：${d.label.name} 启用「${def.name}」`, 'money', `${def.desc} 投入 $${cost.toLocaleString()}；官网 D2C 作品销量倍率 ×${def.webStoreMult}。`, 'player', '🛒');
  return { ok: true, message: `已启用「${def.name}」：D2C 作品销量 ×${def.webStoreMult}。` };
}

export function channelSummary(s: GameState): string {
  const d = currentDistributor(s), p = currentPlatform(s), e = currentEcommerce(s);
  return `经销商：${d.name}（实体需求 ×${d.physicalDemand} · 抽成 ${Math.round(d.share * 100)}% · 净收入 ×${distributorNetMult(d).toFixed(2)}）｜ 平台：${p.name}（流媒体收入 ×${p.streamRevMult}）｜ 电商：${e.name}（D2C ×${e.webStoreMult}）`;
}

export function channelUpkeep(s: GameState): number { void s; return 0; }
