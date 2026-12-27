/* r1026：年代媒介写实门禁（玩家 / 对手 / 本地乐坛共用同一套规则）。
 * 真实行业时间线（年份粒度，与 eras.ts / streaming.ts 口径一致）：
 *
 * 【MV / 宣传短片】
 *  - 1958–1964：电视综艺、剧场表演与点唱机画面为主，没有商业宣传短片（MV）概念。
 *  - 1965–1974：Beatles / Monkees 式低预算宣传短片萌芽，只能拍 1 档 DIY 式 clip。
 *  - 1975–1980：Bohemian Rhapsody 式标准 promo clip（1–2 档）。
 *  - 1981 MTV 开播：完整 MV 时代，1–4 档全部解锁。
 *  - 2005 YouTube 起：歌词版先导（lyric video）才成为常规打法；此前只有正式 promo clip。
 *
 * 【流媒体】
 *  - 2013 起流媒体播放计入 Hot 100；此前没有音频/视频流媒体结算（MV 点击只算电视/影院放映曝光）。
 *
 * 【脏标 / 版本】
 *  - 1985 PMRC 听证后 RIAA 启用脏标雏形；1990 黑白 Parental Advisory 贴纸标准化。
 *  - 1985 前没有「脏标版」商业概念，一律按洁净版；1985–1989 只能洁净/脏标单版本，无双版本。
 *  - 录制阶段选 clean、发行阶段再出脏标/双版本是允许的（电台剪辑版 / 双版本发行），但仍受上面年代门禁约束。
 */

export const STREAMING_FROM_YEAR = 2013;
export const MV_CLIP_FROM_YEAR = 1965;
export const MV_STANDARD_FROM_YEAR = 1975;
export const MTV_MV_FROM_YEAR = 1981;
export const LYRIC_VIDEO_FROM_YEAR = 2005;
export const EXPLICIT_STICKER_FROM_YEAR = 1985;
export const EXPLICIT_STANDARD_YEAR = 1990;

export type ExplicitLevel = 'clean' | 'explicit' | 'both';

/** 该年份是否存在流媒体结算（音频流 / 视频流）。 */
export function streamingAvailable(year: number): boolean {
  return year >= STREAMING_FROM_YEAR;
}

/** 该年份可用的 MV 档位（1–4）；空数组 = 当年不可拍 MV。 */
export function mvAvailableTiers(year: number): number[] {
  if (year < MV_CLIP_FROM_YEAR) return [];
  if (year < MV_STANDARD_FROM_YEAR) return [1];
  if (year < MTV_MV_FROM_YEAR) return [1, 2];
  return [1, 2, 3, 4];
}

/** MV 操作是否被年代门禁拦截；返回 null 表示允许。kind 区分歌词版先导 / 正式 MV / 曲目补拍。 */
export function mvBlocker(year: number, kind: 'lyric' | 'official' | 'track'): string | null {
  if (kind === 'lyric' && year < LYRIC_VIDEO_FROM_YEAR) {
    return `歌词版先导是 ${LYRIC_VIDEO_FROM_YEAR} 年 YouTube 时代以后的打法，此前不存在这种宣传片`;
  }
  if (year < MV_CLIP_FROM_YEAR) {
    return '当前年代还没有商业 MV / 宣传短片概念：歌手靠电视综艺与现场表演打歌';
  }
  return null;
}

/** 把请求的 MV 档位压到当年允许的区间；返回 null 表示当年不可拍 MV。 */
export function clampMvTier(year: number, tier: number): number | null {
  const allowed = mvAvailableTiers(year);
  if (!allowed.length) return null;
  const t = Math.max(1, Math.min(4, Math.round(Number.isFinite(tier) ? tier : 1)));
  return Math.min(t, allowed[allowed.length - 1]);
}

/** 该年份脏标允许的级别。 */
export function explicitAllowedLevels(year: number): ExplicitLevel[] {
  if (year < EXPLICIT_STICKER_FROM_YEAR) return ['clean'];
  if (year < EXPLICIT_STANDARD_YEAR) return ['clean', 'explicit'];
  return ['clean', 'explicit', 'both'];
}

/** 按年代门禁归一化脏标级别：不被当年允许的级别回落为 clean。 */
export function normalizeExplicitLevel(level: string | undefined | null, year: number): ExplicitLevel {
  const allowed = explicitAllowedLevels(year);
  const v: ExplicitLevel = level === 'explicit' || level === 'both' ? level : 'clean';
  return (allowed as string[]).includes(v) ? v : 'clean';
}
