/* r74：音乐出版、词曲版税与曲库估值（Publishing / Mechanical / Performance / Catalog NPS）
 * 纯函数单一事实来源：CreditPanel / Company 曲库交易 / releases.ts / r74test 共用。
 * 现实依据（详见 docs/R74_PUBLISHING.md）：
 * - 美国法定机械复制权费率（版权局 / CRB）：1909–1977 2¢/首；1978 2.75¢；1981 4¢ 起阶梯上调至 1997 6.95¢；
 *   1998 7.1¢ → 2005 8.5¢；2006–2022 冻结在 9.1¢/首（或 1.75¢/分钟取高）；Phonorecords IV（2022-12 定）2023 起 12¢/首（或 2.31¢/分钟）
 *   并按 CPI 年度调整，2025 约 12.7¢、2026 约 13.1¢（2.52¢/分钟）。
 * - 流媒体机械权池（Phonorecords IV，2023–2027）：占平台美国收入 15.1%（2023）→ 15.2%（2024）→ 15.25%（2025）→ 15.3%（2026）→ 15.35%（2027）；
 *   2022 年前约 11.4%（Phonorecords III）。
 * - 词曲版权收入通常由词曲作者（writer share 50%）与出版商（publisher share 50%）平分；共同出版（co-publishing）作者保留 75%（50% writer + 25% publisher）；
 *   管理协议（administration deal）作者保留版权并支付约 10%–15% 管理费；NPS = 出版收入扣除管理费等成本后的净出版收入。
 * - 曲库估值：通常按 NPS 的倍数交易。2024 年 $20M+ 曲库交易平均约 16.1× NPS；出版曲库约 15×，经典/老歌含出版权 >17×，
 *   标志性常青曲库 25–35×，年轻母带约 13.7×。
 */
import type { Artist, GameState } from './types';
import { PUB_RATE } from './economics';
import { dollarScale } from './eras';
import { clamp } from './rng';

export const STANDARD_PUB_WRITER_SHARE = 0.5;
export const STANDARD_PUB_PUBLISHER_SHARE = 0.5;
export const PUB_ADMIN_FEE_RATE = 0.12; // 管理协议常见 10%–15%，取中 12%
export const PUB_MULTIPLE_BASE = 12;
export const PUB_MULTIPLE_MIN = 8;
export const PUB_MULTIPLE_MAX = 30;

/** 美国法定机械复制权费率（实体/下载，每首作品每单位，名义美元） */
export function mechanicalRate(year: number): number {
  if (!Number.isFinite(year)) return 0.091;
  if (year < 1978) return 0.02;
  if (year < 1981) return 0.0275;
  if (year < 1998) {
    // 1981 4¢ 起接近线性升至 1997 6.95¢（实际为 1983/1985/1987/1988/1989/1991/1994/1995/1996/1997 多次上调）
    const t = clamp((year - 1981) / 16, 0, 1);
    return Math.round((0.04 + t * (0.0695 - 0.04)) * 10000) / 10000;
  }
  if (year <= 2005) {
    const t = clamp((year - 1998) / 7, 0, 1);
    return Math.round((0.071 + t * (0.085 - 0.071)) * 10000) / 10000;
  }
  if (year <= 2022) return 0.091; // 2006–2022 长期冻结 9.1¢（或 1.75¢/分钟取高）
  if (year <= 2024) return 0.12; // Phonorecords IV 2023 基准 12¢（2.31¢/分钟）
  if (year === 2025) return 0.127; // 按 CPI 年度调整约 12.7¢
  return 0.131; // 2026 起约 13.1¢（2.52¢/分钟）
}

/** 流媒体机械权池占平台收入比例（Phonorecords III / IV） */
export function streamingMechanicalRate(year: number): number {
  if (!Number.isFinite(year)) return 0.114;
  if (year < 2018) return 0.105;
  if (year <= 2022) return 0.114;
  if (year === 2023) return 0.151;
  if (year === 2024) return 0.152;
  if (year === 2025) return 0.1525;
  if (year === 2026) return 0.153;
  return 0.1535;
}

export interface PubSplit {
  writerShare: number;
  publisherShare: number;
  adminFee: number;
}

/** 出版分账结构：全出版 50/50、共同出版 75/25、管理 deal 作者 88% / 管理费 12%、自管 100% */
export function pubSplitForDeal(deal: 'full_pub' | 'co_pub' | 'admin' | 'self'): PubSplit {
  if (deal === 'co_pub') return { writerShare: 0.75, publisherShare: 0.25, adminFee: 0 };
  if (deal === 'admin') return { writerShare: 1 - PUB_ADMIN_FEE_RATE, publisherShare: 0, adminFee: PUB_ADMIN_FEE_RATE };
  if (deal === 'self') return { writerShare: 1, publisherShare: 0, adminFee: 0 };
  return { writerShare: STANDARD_PUB_WRITER_SHARE, publisherShare: STANDARD_PUB_PUBLISHER_SHARE, adminFee: 0 };
}

/** 艺人全部在售作品过去 N 周的录制品总收入（不含已售曲库，避免出售 masters 后仍虚增估值） */
export function trailingArtistRevenue(s: GameState, artistId: string, weeks = 52): number {
  const cutoff = s.date.absWeek - weeks;
  let total = 0;
  for (const r of s.releases) {
    if (r.artistId !== artistId || !r.launched || r.soldCatalog) continue;
    for (const h of r.history ?? []) {
      if (h.absWeek > cutoff) total += Number.isFinite(h.revenue) ? h.revenue : 0;
    }
  }
  return Math.max(0, total);
}

/** 公司从某艺人作品词曲池获得的年化净出版收入（NPS 简化口径：过去 52 周录制品收入 × PUB_RATE 14% × 公司留存比例；已售词曲份额为 0）
 *  r100.8：按署名算 —— 只有歌手本人署名词曲的歌，公司才按合约 publishingShare 抽成；
 *          外援/公司其他艺人 买断 → 公司拿整池；池分成 → 公司只拿 1 − writerShare；歌手没写词曲就不再默认整池归他。 */
export function companyPublishingNps(s: GameState, artist: Artist, weeks = 52): number {
  if (!artist || artist.publishingSoldAbsWeek != null) return 0;
  const share = clamp(Number.isFinite(artist.contract?.publishingShare) ? (artist.contract.publishingShare ?? 0) : 0, 0, 1);
  if (share <= 0) return 0;
  const cutoff = s.date.absWeek - weeks;
  const projects = new Map((s.projects ?? []).map((p) => [p.id, p] as const));
  let total = 0;
  for (const r of s.releases) {
    if (r.artistId !== artist.id || !r.launched || r.soldCatalog) continue;
    const p = projects.get(r.projectId);
    const credit = p?.credit;
    const wrote = !p ? true : p.ghostWriter ? false : ((credit?.writerKind ?? (credit?.writerSource === 'buyout' ? 'external_writer' : 'artist')) === 'artist');
    let companyRate: number;
    if (wrote) companyRate = share;
    else if (credit?.writerSource === 'pool_share') companyRate = 1 - clamp(credit.writerShare ?? 1, 0, 1);
    else companyRate = 1; // 买断：池全归公司
    if (companyRate <= 0) continue;
    let rev = 0;
    for (const h of r.history ?? []) if (h.absWeek > cutoff) rev += Number.isFinite(h.revenue) ? h.revenue : 0;
    total += Math.max(0, rev) * PUB_RATE * companyRate;
  }
  return Math.max(0, total);
}

/** 公司在本周词曲池中留存的分成（releases.ts 直接调用；词曲份额售出后为 0，剩余全部计入成本/归买方） */
export function companyPubShareFor(artist: Artist, pubPool: number): number {
  if (!artist || artist.publishingSoldAbsWeek != null) return 0;
  const pool = Number.isFinite(pubPool) ? Math.max(0, pubPool) : 0;
  const share = Number.isFinite(artist.contract?.publishingShare) ? (artist.contract.publishingShare ?? 0) : 0;
  return pool * clamp(share, 0, 1);
}

/** 曲库 NPS 估值倍数（8–30×）：名气 + 获奖 + 冠军单曲/专辑 + 近一年活跃 + Top10 作品 */
export function publishingMultiple(s: GameState, artist: Artist): number {
  const fame = clamp(artist.fame ?? 0, 0, 100);
  let m = PUB_MULTIPLE_BASE - 1 + fame / 15; // 名气 0 → 11×，100 → 17.7×
  const h = artist.history;
  m += Math.min(3, h?.awards ?? 0) * 0.8;
  m += Math.min(3, (h?.no1Singles ?? 0) + (h?.bestAlbumPeak === 1 ? 1 : 0)) * 0.6;
  m += Math.min(3, h?.top10Singles ?? 0) * 0.25;
  const recent = s.releases.some((r) => r.artistId === artist.id && r.launched && !r.soldCatalog && s.date.absWeek - r.releaseAbsWeek <= 52);
  if (recent) m += 1.2;
  return Math.round(clamp(m, PUB_MULTIPLE_MIN, PUB_MULTIPLE_MAX) * 10) / 10;
}

export interface PublishingQuote {
  ok: boolean;
  reason?: string;
  artistId: string;
  share: number;
  trailingRevenue: number;
  annualNps: number;
  multiple: number;
  minMultiple: number;
  maxMultiple: number;
  value: number;
}

/** 词曲份额收购报价：NPS × 倍数（2024 年市场化 16.1× 均值；区间展示常规/经典） */
export function publishingCatalogQuote(s: GameState, artistId: string): PublishingQuote {
  const artist = s.artists.find((a) => a.id === artistId) ?? (s.alumni ?? []).find((a) => a.id === artistId);
  const base: PublishingQuote = { ok: false, artistId, share: 0, trailingRevenue: 0, annualNps: 0, multiple: PUB_MULTIPLE_BASE, minMultiple: 12, maxMultiple: 18, value: 0 };
  if (!artist) return { ...base, reason: '找不到艺人' };
  const share = clamp(Number.isFinite(artist.contract?.publishingShare) ? (artist.contract.publishingShare ?? 0) : 0, 0, 1);
  const trailingRevenue = trailingArtistRevenue(s, artistId, 52);
  const annualNps = Math.round(companyPublishingNps(s, artist, 52));
  const multiple = publishingMultiple(s, artist);
  const minMultiple = Math.max(PUB_MULTIPLE_MIN, Math.round((multiple - 3) * 10) / 10);
  const maxMultiple = Math.min(PUB_MULTIPLE_MAX, Math.round((multiple + 4) * 10) / 10);
  const value = annualNps > 0 ? Math.round((annualNps * multiple) / 1000) * 1000 : 0;
  const info = { ...base, share, trailingRevenue: Math.round(trailingRevenue), annualNps, multiple, minMultiple, maxMultiple, value };
  if (artist.publishingSoldAbsWeek != null) return { ...info, reason: `词曲份额已于第 ${artist.publishingSoldAbsWeek} 周出售（成交 ${Math.round(artist.publishingSoldValue ?? 0).toLocaleString()}）` };
  if (share <= 0) return { ...info, reason: '公司未持有该艺人的词曲份额（唱片约 / 发行授权约 publishingShare = 0）' };
  if (annualNps < 500) return { ...info, reason: '过去 52 周词曲分成流水不足（NPS < $500），暂无出版商报价' };
  const minValue = 50_000 * dollarScale(s.date.year);
  if (value < minValue) return { ...info, reason: `估值过低（约 $${value.toLocaleString()}），暂无出版商接手` };
  return { ...info, ok: true };
}

/** 出售公司持有的词曲池份额（publishingShare）：一次性获得 NPS × 倍数现金；此后该艺人作品的公司词曲分成归买方（0） */
export function sellPublishing(d: GameState, artistId: string): { ok: boolean; error?: string; message?: string; value?: number } {
  const q = publishingCatalogQuote(d, artistId);
  if (!q.ok) return { ok: false, error: q.reason ?? '当前无法出售词曲份额' };
  const artist = d.artists.find((a) => a.id === artistId) ?? (d.alumni ?? []).find((a) => a.id === artistId);
  if (!artist) return { ok: false, error: '找不到艺人' };
  const value = q.value;
  d.label.cash += value;
  d.label.totalRevenue += value;
  artist.publishingSoldAbsWeek = d.date.absWeek;
  artist.publishingSoldValue = value;
  const msg = `出版商以 $${value.toLocaleString()} 收购 ${artist.name} 的词曲份额（年化 NPS $${q.annualNps.toLocaleString()} × ${q.multiple.toFixed(1)}×，公司原词曲份额 ${Math.round(q.share * 100)}%）。一次性现金到账；此后该艺人作品的词曲池分成归买方，公司不再入账（录音母带仍归公司）。`;
  d.news.unshift({ id: `nw${d.seq++}`, absWeek: d.date.absWeek, year: d.date.year, week: d.date.week, title: `🎼 词曲版权交易：${artist.name} 出版份额以 $${value.toLocaleString()} 售出`, text: msg, tone: 'money', icon: '🎼', read: false, category: 'player' });
  if (d.news.length > 160) d.news.length = 160;
  return { ok: true, message: msg, value };
}
