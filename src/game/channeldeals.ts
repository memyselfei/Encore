/* 渠道与平台体系：实体经销商、流媒体/数字平台合作、网购/官网 D2C 电商——用分成换铺货与曝光 */
import type { GameState } from './types';
import { clamp } from './rng';
import { dollarScale } from './eras';
import { news } from './releases';

export interface DistributorDef { id: string; name: string; icon: string; desc: string; share: number; physicalDemand: number; upfrontBase: number; minUnits: number; }
export const DISTRIBUTORS: DistributorDef[] = [
  { id: 'self', name: '自主铺货', icon: '📮', desc: '默认：自己跑唱片店与线上渠道，实体抽成低（8%）但覆盖有限。', share: 0.08, physicalDemand: 1.0, upfrontBase: 0, minUnits: 0 },
  { id: 'regional', name: '区域经销商协议', icon: '🚚', desc: '区域经销商吃货：实体需求 +15%，经销商抽走实体收入 22%。', share: 0.22, physicalDemand: 1.15, upfrontBase: 8000, minUnits: 0 },
  { id: 'national', name: '全国经销商网络', icon: '🏬', desc: '全国连锁唱片行/大卖场/电商：实体需求 +30%，抽成 20%。', share: 0.2, physicalDemand: 1.3, upfrontBase: 60000, minUnits: 300000 },
  { id: 'global', name: '全球分销网络', icon: '🌐', desc: '跨国分销与海外铺货：实体需求 +48%，抽成 17%。', share: 0.17, physicalDemand: 1.48, upfrontBase: 320000, minUnits: 2000000 },
];

export interface PlatformDef { id: string; name: string; icon: string; desc: string; streamRevMult: number; upfrontBase: number; minFame: number; }
export const PLATFORMS: PlatformDef[] = [
  { id: 'none', name: '无特殊协议', icon: '🎧', desc: '默认上架各流媒体平台，没有额外推荐位与分成。', streamRevMult: 1.0, upfrontBase: 0, minFame: 0 },
  { id: 'independent', name: '独立分发商', icon: '📡', desc: '独立分发协议：进入更多长尾平台，流媒体收入 ×1.04。', streamRevMult: 1.04, upfrontBase: 3000, minFame: 0 },
  { id: 'playlist', name: '主流 DSP 推荐位协议', icon: '🎚️', desc: '付费换取首页/编辑歌单推荐位：流媒体收入 ×1.10（需知名度 ≥ 20）。', streamRevMult: 1.1, upfrontBase: 25000, minFame: 20 },
  { id: 'flagship', name: '全球平台战略合作', icon: '🌟', desc: '与全球流媒体巨头战略合作：流媒体收入 ×1.20（需知名度 ≥ 55）。', streamRevMult: 1.2, upfrontBase: 150000, minFame: 55 },
];

export interface EcommerceDef { id: string; name: string; icon: string; desc: string; webStoreMult: number; upfrontBase: number; minFame: number; }
export const ECOMMERCE: EcommerceDef[] = [
  { id: 'd2c', name: '官网直营', icon: '🛒', desc: '默认：官网 D2C 上架签名版/限量版（吃死忠粉），无额外加成。', webStoreMult: 1.0, upfrontBase: 0, minFame: 0 },
  { id: 'flagship_store', name: '电商平台旗舰店', icon: '🏪', desc: '入驻大型电商平台开旗舰店：官网/D2C 作品销量 ×1.35。', webStoreMult: 1.35, upfrontBase: 15000, minFame: 0 },
  { id: 'omnichannel', name: '全渠道新零售', icon: '📱', desc: '线上线下一体化新零售（直播带货/即时零售/会员订阅）：D2C 作品销量 ×1.70（需知名度 ≥ 35）。', webStoreMult: 1.7, upfrontBase: 80000, minFame: 35 },
];

export type ChannelKind = 'distributor' | 'platform' | 'ecommerce';

export function currentDistributor(s: GameState): DistributorDef { return DISTRIBUTORS.find((x) => x.id === (s.channelDeals?.distributor ?? 'self')) ?? DISTRIBUTORS[0]; }
export function currentPlatform(s: GameState): PlatformDef { return PLATFORMS.find((x) => x.id === (s.channelDeals?.platform ?? 'none')) ?? PLATFORMS[0]; }
export function currentEcommerce(s: GameState): EcommerceDef { return ECOMMERCE.find((x) => x.id === (s.channelDeals?.ecommerce ?? 'd2c')) ?? ECOMMERCE[0]; }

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
    if ((d.label.totalUnits ?? 0) < def.minUnits) return { ok: false, error: `累计销量不足：签约「${def.name}」需要 ${def.minUnits.toLocaleString()} 张` };
    const cost = Math.round(def.upfrontBase * scale);
    if (d.label.cash < cost) return { ok: false, error: `现金不足：签约金 $${cost.toLocaleString()}` };
    d.label.cash -= cost; d.label.totalCosts += cost;
    d.channelDeals.distributor = def.id; d.channelDealCooldown.distributor = d.date.absWeek + 12;
    news(d, `🚚 渠道更新：${d.label.name} 签下「${def.name}」`, 'money', `${def.desc} 签约金 $${cost.toLocaleString()}。实体分销抽成 ${Math.round(def.share * 100)}%、实体需求 ×${def.physicalDemand} 立即生效于所有在售实体作品。`, 'player', '🚚');
    return { ok: true, message: `已切换经销商为「${def.name}」：实体需求 ×${def.physicalDemand}，实体收入抽成 ${Math.round(def.share * 100)}%。` };
  }
  if (kind === 'platform') {
    const def = PLATFORMS.find((x) => x.id === id);
    if (!def) return { ok: false, error: '找不到该平台协议' };
    if (d.label.fame < def.minFame) return { ok: false, error: `厂牌声望不足：需要 ≥ ${def.minFame}` };
    const cost = Math.round(def.upfrontBase * scale);
    if (d.label.cash < cost) return { ok: false, error: `现金不足：需要 $${cost.toLocaleString()}` };
    d.label.cash -= cost; d.label.totalCosts += cost;
    d.channelDeals.platform = def.id; d.channelDealCooldown.platform = d.date.absWeek + 8;
    news(d, `🎧 流媒体平台合作：${d.label.name} 签下「${def.name}」`, 'money', `${def.desc} 投入 $${cost.toLocaleString()}；所有作品流媒体收入倍率 ×${def.streamRevMult}。`, 'player', '🎧');
    return { ok: true, message: `已签下「${def.name}」：流媒体收入 ×${def.streamRevMult}。` };
  }
  const def = ECOMMERCE.find((x) => x.id === id);
  if (!def) return { ok: false, error: '找不到该电商方案' };
  if (d.label.fame < def.minFame) return { ok: false, error: `厂牌声望不足：需要 ≥ ${def.minFame}` };
  const cost = Math.round(def.upfrontBase * scale);
  if (d.label.cash < cost) return { ok: false, error: `现金不足：需要 $${cost.toLocaleString()}` };
  d.label.cash -= cost; d.label.totalCosts += cost;
  d.channelDeals.ecommerce = def.id; d.channelDealCooldown.ecommerce = d.date.absWeek + 8;
  news(d, `🛒 网购渠道升级：${d.label.name} 启用「${def.name}」`, 'money', `${def.desc} 投入 $${cost.toLocaleString()}；官网 D2C 作品销量倍率 ×${def.webStoreMult}。`, 'player', '🛒');
  return { ok: true, message: `已启用「${def.name}」：D2C 作品销量 ×${def.webStoreMult}。` };
}

export function channelSummary(s: GameState): string {
  const d = currentDistributor(s), p = currentPlatform(s), e = currentEcommerce(s);
  return `经销商：${d.name}（实体 ×${d.physicalDemand} · 抽成 ${Math.round(d.share * 100)}%）｜ 平台：${p.name}（流媒体收入 ×${p.streamRevMult}）｜ 电商：${e.name}（D2C ×${e.webStoreMult}）`;
}

export function channelUpkeep(s: GameState): number { void s; return 0; }
clamp;
