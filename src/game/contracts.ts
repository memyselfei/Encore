/* 合约专辑承诺（r52）：
 * 唱片约 / 全约在签约时除了年限，还会约定合约期内应交付的「录音室专辑张数」。
 * - 年限到了但专辑没交齐：不能单方面解约，艺人必须留下继续履行（或谈判豁免/续签解决）。
 * - 专辑交齐了但年限没到：剩余合约期只能安排巡演、现场演出、商务通告等非录音活动；
 *   想继续进棚发片，必须续签新约或谈判追加专辑承诺。
 * - 现场专辑、混音专辑、精选集、再版/豪华版、巡演 DVD、单曲与 EP 都不计入合约专辑张数；
 *   只统计原创录音室专辑首发（album、非 live/remix、非 dvd）。
 * - r48 起玩家的标准专辑走「专辑合集企划」(collection=true)：同样属于原创录音室专辑，
 *   但要求专辑内超过半数为新录曲目（非「旧作新收」fromReleaseId），避免用旧单曲拼盘充当新专辑。
 * 旧存档没有这些字段时按 0 处理，保持向后兼容；新签约/续约才会写入承诺。 */
import type { Artist, GameState, Project, Release } from './types';
import { clamp } from './rng';
import { dollarScale } from './eras';

export interface AlbumCommitmentInfo {
  required: number;      // 合约要求交付的录音室专辑张数
  delivered: number;     // 已交付张数（最多计到 required）
  left: number;          // 还欠几张
  hasCommitment: boolean;
  termLeftWeeks: number; // 距合约到期还有几周（<=0 表示年限已到）
  termExpired: boolean;
  albumsDone: boolean;
  overdue: boolean;      // 年限已到但专辑没交齐：不能解约
  exhausted: boolean;    // 专辑已交齐但年限没到：只能演出/商务，不能再录新作
}

/** 读取某位艺人的合约专辑承诺状态（旧存档缺字段时安全降级为 0） */
export function albumCommitmentOf(a: Artist, absWeek: number): AlbumCommitmentInfo {
  const c = a.contract;
  const required = Math.max(0, Math.round(c.albumsRequired ?? 0));
  const delivered = clamp(Math.round(c.albumsDelivered ?? 0), 0, required);
  const left = Math.max(0, required - delivered);
  const termLeftWeeks = c.endAbsWeek - absWeek;
  const termExpired = termLeftWeeks <= 0;
  const hasCommitment = required > 0;
  const albumsDone = left <= 0;
  return {
    required, delivered, left, hasCommitment, termLeftWeeks, termExpired, albumsDone,
    overdue: hasCommitment && termExpired && left > 0,
    exhausted: hasCommitment && !termExpired && albumsDone,
  };
}

/** 签约/续约时按年限与艺人层级推荐的专辑承诺张数（玩家仍可在签约界面调整） */
export function albumCommitmentForYears(years: number, opts?: { tier?: string; fame?: number; age?: number }): number {
  const tier = opts?.tier ?? '';
  let rate = 0.75;
  if (/素人|自创/.test(tier)) rate = 0.82;
  else if (/潜力|舞台|选秀/.test(tier)) rate = 0.75;
  else if (/地下/.test(tier)) rate = 0.62;
  else if (/过气/.test(tier)) rate = 0.5;
  if ((opts?.fame ?? 0) >= 65) rate -= 0.06;
  if ((opts?.age ?? 0) >= 34) rate -= 0.06;
  rate = clamp(rate, 0.45, 0.9);
  return Math.max(1, Math.round(Math.max(1, years) * rate));
}

/** 是否为可计入合约承诺的原创录音室专辑企划 */
export function isContractAlbumProject(project: Project | undefined | null): boolean {
  if (!project) return false;
  if (project.type !== 'album') return false;
  if (project.variant === 'live' || project.variant === 'remix') return false;
  if (project.collection) {
    const tracks = project.tracks ?? [];
    if (!tracks.length) return false;
    const fresh = tracks.filter((t) => !t.fromReleaseId).length;
    if (fresh * 2 <= tracks.length) return false; // 新录原创曲目需占过半数（旧作新收旧单曲拼盘不计入）
  }
  return true;
}

/** 某次发行是否计入合约专辑承诺：原创录音室专辑首发（不含现场/混音/精选/再版/DVD） */
export function countsTowardAlbumCommitment(project: Project | undefined | null, release?: Release): boolean {
  if (!isContractAlbumProject(project)) return false;
  if (release) {
    if (release.kind !== 'album') return false;
    if (release.editionType) return false;
    if (release.compilation) return false;
    if (release.category === 'dvd') return false;
  }
  return true;
}

export interface AlbumDeliveryResult {
  counted: boolean;
  completedNow: boolean;
  info: AlbumCommitmentInfo;
}

/** 专辑正式上线时登记交付；返回是否计入、是否刚好交齐，以及交付后的承诺状态 */
export function recordAlbumDelivery(s: GameState, artist: Artist, project: Project | undefined | null, release: Release): AlbumDeliveryResult {
  const before = albumCommitmentOf(artist, s.date.absWeek);
  if (!countsTowardAlbumCommitment(project, release)) return { counted: false, completedNow: false, info: before };
  const required = before.required;
  const countedIds = artist.contract.albumDeliveryReleaseIds ?? [];
  if (required <= 0 || before.delivered >= required || countedIds.includes(release.id)) return { counted: false, completedNow: false, info: before };
  artist.contract.albumsDelivered = before.delivered + 1;
  artist.contract.albumDeliveryReleaseIds = [...countedIds, release.id];
  artist.contract.overdueNotified = false;
  const info = albumCommitmentOf(artist, s.date.absWeek);
  return { counted: true, completedNow: before.left > 0 && info.left === 0, info };
}

/** 新开录音室企划的合约拦截（经纪约 / 专辑承诺已交齐但年限未到） */
export function contractRecordingBlocker(a: Artist, absWeek: number): string | null {
  if (a.contract.type === 'management') return '经纪约艺人没有唱片发行权，无法开启音乐企划。可先为其加签唱片约。';
  const info = albumCommitmentOf(a, absWeek);
  if (info.exhausted) {
    const years = Math.max(0, Math.ceil(info.termLeftWeeks / 52 * 10) / 10);
    return `合约专辑承诺已完成（${info.delivered}/${info.required} 张）：剩余约 ${years} 年只能安排巡演、现场演出与商务通告等非录音活动；如需继续发片，请续签新约或谈判追加专辑承诺。`;
  }
  return null;
}

/** 解约/离队拦截：只要合约还欠专辑，就不能单方面解约（需履行、续签或谈判豁免） */
export function contractExitBlocker(a: Artist, absWeek: number): string | null {
  const info = albumCommitmentOf(a, absWeek);
  if (info.left <= 0) return null;
  return `合约仍欠 ${info.left} 张录音室专辑（已交付 ${info.delivered}/${info.required}）${info.termExpired ? '，年限虽到也不能单方面解约' : ''}；请先履行，或通过「谈判豁免」由艺人/新东家补偿后解约，也可续签新约。`;
}

/** 谈判豁免剩余专辑义务的价格：由艺人/新东家补偿公司，付清后立即解约 */
export function albumWaiverPrice(s: GameState, a: Artist): number {
  const scale = dollarScale(s.date.year);
  const info = albumCommitmentOf(a, s.date.absWeek);
  if (info.left <= 0) return 0;
  const perAlbum = (10000 + a.fame * a.fame * 55 + (a.diehardFans ?? 0) * 0.3 + (a.fans ?? 0) * 0.035) * scale;
  const typeMult = a.contract.type === 'full360' ? 1.2 : a.contract.type === 'recording' ? 1.0 : 0.6;
  const termPart = Math.max(0, info.termLeftWeeks) / 52 * perAlbum * 0.45;
  return Math.max(10000 * scale, Math.round((perAlbum * info.left * typeMult + termPart) / 1000) * 1000);
}

/** 谈判追加 1 张专辑承诺的费用（专辑已交齐、年限未到时的续录谈判） */
export function extraAlbumNegotiationCost(s: GameState, a: Artist): number {
  const scale = dollarScale(s.date.year);
  const base = (4000 + a.fame * 320 + (a.diehardFans ?? 0) * 0.12 + (a.fans ?? 0) * 0.012) * scale;
  const moodMult = a.loyalty >= 70 ? 0.85 : a.loyalty < 45 ? 1.35 : 1;
  return Math.max(4000 * scale, Math.round(base * moodMult / 500) * 500);
}
