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
import type { Artist, ContractType, GameState, Project, Release } from './types';
import { clamp } from './rng';
import { dollarScale } from './eras';

/* =============================== r94 / r1030：卖身契（indentured）合约规则 =============================== */
/** 惩罚性买断倍数（r1030 上调：全约 360 1.5→2.2、卖身契 2.6→3.2；唱片约 1.2、经纪约 0.7、发行授权约 0.45） */
export function contractBuyoutMult(type: ContractType): number {
  if (type === 'indentured') return 3.2;
  if (type === 'full360') return 2.2;
  if (type === 'recording') return 1.2;
  if (type === 'management') return 0.7;
  return 0.45;
}

/** 专辑承诺豁免补偿倍数（卖身契最高：2.0×） */
export function contractWaiverMult(type: ContractType): number {
  if (type === 'indentured') return 2.0;
  if (type === 'full360') return 1.2;
  if (type === 'recording') return 1.0;
  return 0.6;
}

/** 卖身契每周压榨造成的不满累积（r1030 下调：0.2/0.15 → 0.08/0.06——签了死约的艺人忍着，不会动不动闹情绪） */
export const INDENTURED_HAPPINESS_DRAIN = 0.08;
export const INDENTURED_LOYALTY_DRAIN = 0.06;

/** r1030：卖身契「赎买锁」——签的是死约：合约还剩 1.5 年以上时不会主动上门提赎买（老实履行）；
 *  只有进入最后 1.5 年、而且确实过得不开心才会开口（现实里被长约锁住的艺人根本付不起赎买金）。 */
export const INDENTURED_BUYOUT_LOCK_WEEKS = 78;
export function indenturedBuyoutLocked(a: Artist, absWeek: number): boolean {
  if (a.contract.type !== 'indentured') return false;
  return a.contract.endAbsWeek - absWeek > INDENTURED_BUYOUT_LOCK_WEEKS;
}

/** r1030：卖身契艺人被对手挖角的门槛——忠诚 / 快乐两项都跌破 30 才会被挖动（普通艺人 68/62 就动摇） */
export const INDENTURED_POACH_THRESHOLD = 30;

export function applyIndenturedMoraleDrain(artist: Artist): void {
  if (artist.contract?.type !== 'indentured') return;
  artist.happiness = clamp(artist.happiness - INDENTURED_HAPPINESS_DRAIN, 0, 100);
  artist.loyalty = clamp(artist.loyalty - INDENTURED_LOYALTY_DRAIN, 0, 100);
}

/** 卖身契离队后的重录限制：7 年内不得宣称重录旧专辑（“Taylor's Version”式反击被合约竞业条款挡住） */
export const INDENTURED_RERECORD_BAN_WEEKS = 7 * 52;

export function alumniRerecordBlocked(artist: Artist, absWeek: number): boolean {
  if (artist.contract?.type !== 'indentured') return false;
  if (artist.leftAbsWeek == null) return false;
  return absWeek - artist.leftAbsWeek < INDENTURED_RERECORD_BAN_WEEKS;
}

/** 卖身契交叉抵押（cross-collateralization）：
 *  预付金不只从唱片版税回收，还从艺人全部收入（词曲、经纪/通告、巡演、周边、代言、粉丝经济等）的艺人份额中扣留，
 *  直到 advance 全额回收为止。传公司分成收入 companyRevenue 与公司分成比例 companyShare，反推艺人份额计入 recouped。
 *  返回本次计入的回收金额。 */
export function recoupAdvanceFromAncillary(artist: Artist | null | undefined, companyRevenue: number, companyShare: number): number {
  if (!artist || artist.contract?.type !== 'indentured') return 0;
  const rev = Number.isFinite(companyRevenue) ? Math.max(0, companyRevenue) : 0;
  if (rev <= 0) return 0;
  const c = artist.contract;
  const advance = Math.max(0, c.advance ?? 0);
  const room = Math.max(0, advance - (c.recouped ?? 0));
  if (room <= 0) return 0;
  // 无有效分成比例（如 0 或越界）时不视为有可回收的艺人收入份额
  if (!Number.isFinite(companyShare) || companyShare <= 0.03 || companyShare >= 0.97) return 0;
  const share = clamp(companyShare, 0.05, 0.95);
  const artistPortion = rev * ((1 - share) / share);
  const applied = Math.min(room, artistPortion);
  c.recouped = clamp((c.recouped ?? 0) + applied, 0, advance);
  return applied;
}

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
  const typeMult = contractWaiverMult(a.contract.type);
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
