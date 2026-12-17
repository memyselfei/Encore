/* 全品类折扣系统：单曲/专辑/混音专辑/精选/特别版本/影像作品（release 折扣）+ 全店唱片（catalog）+ 周边（merch）+ 官网 D2C（d2c）+ 捆绑（bundle）+ 巡演门票（tour）
 * 规则：幅度 10%–50%、持续 1–8 周、结束后进入冷却；折扣拉需求（弹性约 1.7），但按折后价结算收入（毛利被压缩）；
 * 副作用：大幅折扣（≥35%）或冷却期刚过就再次打折 → 掉价感/粉圈不满（fandomRep 下降）；频繁打折伤品牌（publicRep 小幅下降）。
 */
import type { DiscountScope, GameState, Release } from './types';
import { clamp } from './rng';
import { news } from './releases';

export const DISCOUNT_SCOPES: { id: DiscountScope; name: string; icon: string; desc: string; cooldown: number }[] = [
  { id: 'release', name: '单品折扣', icon: '🏷️', desc: '任意在售作品（单曲/专辑/混音专辑/精选/特别版本/影像作品）：降价换量、冲首周或清库存。', cooldown: 6 },
  { id: 'catalog', name: '全店唱片折扣', icon: '💿', desc: '全店所有在售作品统一打折：带动全部在榜作品销量，最适合节庆/周年大促。', cooldown: 8 },
  { id: 'merch', name: '周边折扣', icon: '🧢', desc: '周边商品全线降价：走量清库存，压缩分成收入。', cooldown: 6 },
  { id: 'd2c', name: '官网 D2C 折扣', icon: '🛒', desc: '官网直营店折扣（签名版/限量版/实体）： incentivizes webStore 作品销量，利润归公司更直接。', cooldown: 6 },
  { id: 'bundle', name: '捆绑折扣', icon: '🎁', desc: '作品 + 周边/门票捆绑打包：同时拉动周边与唱片销量，提升话题度。', cooldown: 8 },
  { id: 'tour', name: '巡演门票折扣', icon: '🎫', desc: '所有演出门票打折促销：上座率显著提升，但单张票房收入下降。', cooldown: 6 },
];

const COOLDOWN_BY_SCOPE: Record<string, number> = { release: 6, catalog: 8, merch: 6, d2c: 6, bundle: 8, tour: 6 };

export function releaseDiscountPct(rel: Release): number {
  return rel.discount && rel.discount.weeksLeft > 0 ? clamp(rel.discount.pct, 0, 60) : 0;
}

export function storeDiscountPct(s: GameState, scope: DiscountScope): number {
  const d = (s.storeDiscounts ?? []).find((x) => x.scope === scope && x.weeksLeft > 0);
  return d ? clamp(d.pct, 0, 60) : 0;
}

export interface StartDiscountOpts { scope: DiscountScope; pct: number; weeks: number; releaseId?: string; title?: string }

export function startDiscount(s: GameState, opts: StartDiscountOpts): { ok: boolean; error?: string; message?: string } {
  const scope = opts.scope;
  const def = DISCOUNT_SCOPES.find((x) => x.id === scope);
  if (!def) return { ok: false, error: '未知的折扣品类' };
  const pct = clamp(Math.round(opts.pct / 5) * 5, 10, 50);
  const weeks = clamp(Math.round(opts.weeks), 1, 8);
  const absWeek = s.date.absWeek;
  if (!s.discountCooldowns) s.discountCooldowns = {};
  if (!s.storeDiscounts) s.storeDiscounts = [];
  const cdKey = scope === 'release' && opts.releaseId ? `release:${opts.releaseId}` : scope;
  const cdUntil = s.discountCooldowns[cdKey] ?? 0;
  const recentlyEnded = cdUntil > absWeek && cdUntil - COOLDOWN_BY_SCOPE[scope] <= absWeek;

  if (scope === 'release') {
    const rel = s.releases.find((r) => r.id === opts.releaseId);
    if (!rel) return { ok: false, error: '找不到要打折的作品' };
    if (!rel.launched) return { ok: false, error: '作品尚未发行，暂时不能打折' };
    if (rel.soldCatalog) return { ok: false, error: '该作品曲库已出售' };
    if (rel.discount && rel.discount.weeksLeft > 0) return { ok: false, error: '该作品正在打折中' };
    if (absWeek - rel.releaseAbsWeek > 130 && rel.heat < 5) return { ok: false, error: '作品已进入长尾休眠期，打折也难以带动销量' };
    if (cdUntil > absWeek) return { ok: false, error: `该作品仍在折扣冷却期（还需 ${cdUntil - absWeek} 周）` };
    if (recentlyEnded) { // 冷却刚过立刻再打折：掉价感
      const art = s.artists.find((a) => a.id === rel.artistId);
      if (art) art.fandomRep = clamp((art.fandomRep ?? 55) - 1.0, 0, 100);
      news(s, `🏷️ ${rel.title} 冷却期刚过又打折，粉丝吐槽“永远在促销”`, 'info', `粉圈口碑 -1.0：频繁打折让早期原价购买的死忠觉得被背刺。`, 'player', '🏷️');
    }
    rel.discount = { pct, weeksLeft: weeks, totalWeeks: weeks };
    s.discountCooldowns[cdKey] = absWeek + weeks + COOLDOWN_BY_SCOPE.release;
    applyDiscountSideEffects(s, rel, pct, weeks, null);
    return { ok: true, message: `《${rel.title}》已开启 ${pct}% 折扣，持续 ${weeks} 周：预计销量弹性 ×${(1 + (pct / 100) * 1.7).toFixed(2)}，按折后价结算，${weeks + COOLDOWN_BY_SCOPE.release} 周内不可再次打折。` };
  }

  // 其他全店类折扣
  const exist = s.storeDiscounts.find((x) => x.scope === scope && x.weeksLeft > 0);
  if (exist) return { ok: false, error: `「${def.name}」正在进行中（剩 ${exist.weeksLeft} 周）` };
  if (cdUntil > absWeek) return { ok: false, error: `「${def.name}」仍在冷却期（还需 ${cdUntil - absWeek} 周）` };
  if (recentlyEnded) {
    for (const a of s.artists) a.fandomRep = clamp((a.fandomRep ?? 55) - 0.6, 0, 100);
    news(s, `🏷️ ${def.name} 冷却期刚过又开启，粉丝吐槽“永远在促销”`, 'info', `旗下艺人粉圈口碑 -0.6。`, 'player', '🏷️');
  }
  if (scope === 'catalog') {
    let n = 0;
    for (const rel of s.releases) {
      if (!rel.launched || rel.soldCatalog) continue;
      if (absWeek - rel.releaseAbsWeek > 130 && rel.heat < 5) continue;
      rel.discount = { pct, weeksLeft: weeks, totalWeeks: weeks };
      n += 1;
    }
    if (n === 0) return { ok: false, error: '目前没有在售作品可以打折' };
  }
  s.storeDiscounts.push({ id: `disc${s.seq++}`, scope, label: def.name, pct, weeksLeft: weeks, totalWeeks: weeks, startedAbsWeek: absWeek });
  s.discountCooldowns[scope] = absWeek + weeks + COOLDOWN_BY_SCOPE[scope];
  for (const a of s.artists) {
    if (pct >= 35) a.fandomRep = clamp((a.fandomRep ?? 55) - 0.35, 0, 100);
    if (pct >= 45) a.publicRep = clamp((a.publicRep ?? 55) - 0.3, 0, 100);
  }
  if (scope === 'bundle') {
    for (const a of s.artists) a.buzz = clamp((a.buzz ?? 25) + 1.5, 0, 100);
  }
  news(s, `🏷️ 全品类折扣：${def.name} ${pct}% OFF（${weeks} 周）`, 'info', `${def.desc} 折扣期间需求按弹性放大（约 ×${(1 + (pct / 100) * 1.6).toFixed(2)}），收入按折后价结算；结束后进入 ${COOLDOWN_BY_SCOPE[scope]} 周冷却。${pct >= 35 ? '折扣力度较大：品牌掉价感上升（粉圈口碑小幅下降）。' : ''}`, 'player', '🏷️');
  return { ok: true, message: `「${def.name}」${pct}% 折扣已启动，持续 ${weeks} 周（冷却 ${COOLDOWN_BY_SCOPE[scope]} 周）。` };
}

function applyDiscountSideEffects(s: GameState, rel: Release, pct: number, weeks: number, _x: null): void {
  const artist = s.artists.find((a) => a.id === rel.artistId);
  let extra = '';
  if (artist) {
    if (pct >= 35) { artist.fandomRep = clamp((artist.fandomRep ?? 55) - 0.45, 0, 100); extra += ' 力度 ≥35%：粉圈口碑 -0.45（掉价感）。'; }
    if (pct >= 45) { artist.publicRep = clamp((artist.publicRep ?? 55) - 0.35, 0, 100); extra += ' 力度 ≥45%：公众口碑 -0.35（品牌折价印象）。'; }
    artist.buzz = clamp((artist.buzz ?? 25) + (pct >= 25 ? 1.2 : 0.5), 0, 100);
  }
  rel.heat = clamp(rel.heat + (pct >= 30 ? 3 : 1.5), 0, 100);
  news(s, `🏷️ ${rel.title} 限时 ${pct}% 折扣（${weeks} 周）`, 'info', `折后价结算、需求弹性放大 ×${(1 + (pct / 100) * 1.7).toFixed(2)}；冲榜/清库存利器，但会压缩单张利润。${extra}`, 'player', '🏷️');
}

/** 每周维护：折扣倒计时与到期下架 */
export function processDiscounts(s: GameState): void {
  for (const rel of s.releases) {
    if (rel.discount) {
      rel.discount.weeksLeft -= 1;
      if (rel.discount.weeksLeft <= 0) delete rel.discount;
    }
  }
  if (s.storeDiscounts && s.storeDiscounts.length) {
    for (const d of s.storeDiscounts) d.weeksLeft -= 1;
    const expired = s.storeDiscounts.filter((d) => d.weeksLeft <= 0);
    s.storeDiscounts = s.storeDiscounts.filter((d) => d.weeksLeft > 0);
    for (const d of expired) {
      if (s.discountCooldowns) s.discountCooldowns[d.scope] = Math.max(s.discountCooldowns[d.scope] ?? 0, s.date.absWeek + COOLDOWN_BY_SCOPE[d.scope]);
    }
  }
}
