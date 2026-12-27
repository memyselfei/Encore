/* r1018：ATRL 案例扩充 —— 「旧作翻红 / Catalog Revival」（老歌回潮，玩家与对手同一把尺）
 *
 * ATRL 常驻话题：Kate Bush《Running Up That Hill》2022（《怪奇物语》）、Fleetwood Mac《Dreams》2020（短视频二创）、
 * Wham!《Last Christmas》2021 首发 36 年后终冠、Lady Gaga《Bloody Mary》2022（《Wednesday》剪辑）、
 * Mariah《All I Want for Christmas Is You》年年回榜……规律是：一首 3 年以上的旧作，只要曲风踩中当下风向、
 * 艺人又有话题，就可能被影视 / 短视频 / 广告重新翻出来——回榜、带动艺人热度，甚至让老将直接回春（Tina / Cher 式）。
 *
 * 实现：每年年初（week=1）结算一次，用确定性哈希（不消耗 rng，避免打乱既有种子序列）：
 *  - 玩家：发行满 3 年、曾进过 Top 40、现已冷却（heat < 25）的旧作，按「曲风当年适配 × 艺人话题度」掷概率；
 *          中了 → viralBoost（6 周流媒 ×1.25）+ 热度 +20 + 状态回到 active（下周重新进入周结算与榜单竞争）+ 话题/粉丝小涨；
 *  - 对手：有冠单、出道满 3 年的老将，按其曲风适配掷概率；中了 → 老将回春期 2 年（resurgenceUntilYear = year+2，
 *          与 r1013「老来俏」同一字段：老将折扣保底 0.70）。
 */
import { GameState, Release } from './types';
import { clamp } from './rng';
import { genreFit } from './genres';
import { news, applyStreamBoost, findArtistById } from './releases';
import { addFans } from './artists';

function catalogHash01(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return (h % 100003) / 100003;
}

export const CATALOG_REVIVAL_MIN_AGE_WEEKS = 156; // 发行满 3 年才算「旧作」
export const CATALOG_REVIVAL_BASE_CHANCE = 0.045; // 每年每首 Top 40 旧作被翻出来的基础概率
export const CATALOG_REVIVAL_RIVAL_CHANCE = 0.03; // 每年每位有冠单的老将旧作翻红的概率
export const CATALOG_REVIVAL_PLAYER_MAX_PER_YEAR = 2; // 玩家每年最多翻红 2 首（避免刷屏）

function revivalChanceFor(fit: number, buzz: number): number {
  return CATALOG_REVIVAL_BASE_CHANCE * (0.7 + 0.6 * fit) * (0.7 + clamp(buzz, 0, 100) / 100);
}

/** 每周调用；只在每年第 1 周实际结算 */
export function processCatalogRevival(s: GameState): void {
  if (s.date.week !== 1) return;
  const year = s.date.year;
  const absWeek = s.date.absWeek;

  /* ---------- 玩家旧作翻红 ---------- */
  const candidates: Release[] = [];
  for (const rel of s.releases ?? []) {
    if (!rel.launched || rel.soldCatalog || rel.isHoliday || rel.editionType) continue;
    if (absWeek - rel.releaseAbsWeek < CATALOG_REVIVAL_MIN_AGE_WEEKS) continue;
    const peak = rel.kind === 'single' ? rel.peakSingle : rel.peakAlbum;
    if (peak == null || peak > 40) continue; // 只翻「当年进过 Top 40」的旧作
    if (rel.heat >= 25) continue; // 还热着的歌不算旧作
    const artist = findArtistById(s, rel.artistId);
    if (!artist) continue;
    candidates.push(rel);
  }
  let revivedCount = 0;
  for (const rel of candidates) {
    if (revivedCount >= CATALOG_REVIVAL_PLAYER_MAX_PER_YEAR) break;
    const artist = findArtistById(s, rel.artistId)!;
    const chance = revivalChanceFor(genreFit(rel.genre, year), artist.buzz ?? 20);
    if (catalogHash01(`${rel.id}:${year}:catalogRevival`) >= chance) continue;
    revivedCount += 1;
    rel.heat = clamp(rel.heat + 30, 0, 100);
    applyStreamBoost(rel, { weeks: 8, mult: 1.35, heatBoost: 2.5, label: '旧作翻红', revival: true });
    if (rel.status === 'catalog') rel.status = 'active';
    artist.buzz = clamp((artist.buzz ?? 20) + 7, 0, 100);
    addFans(artist, 1.012, 0.4);
    const ageYears = Math.max(1, Math.round((absWeek - rel.releaseAbsWeek) / 52));
    news(s, `🔁 旧作翻红：《${rel.title}》（${ageYears} 年前）被重新翻出来`, 'good',
      `${artist.name} ${ageYears} 年前的${rel.kind === 'single' ? '单曲' : '专辑'}《${rel.title}》被剧集剪辑 / 短视频二创重新带火（ATRL 常说的老歌回潮）：热度 +30、流媒体 8 周 ×1.35，重回在售状态并重新参与榜单竞争；话题 +7。`, 'player', '🔁');
  }

  /* ---------- 对手旧作翻红（老将回春期） ---------- */
  const rivalArtists = s.rivals?.artists ?? [];
  if (!rivalArtists.length) return;
  let rivalRevived = 0;
  for (const a of rivalArtists) {
    if (rivalRevived >= 1) break; // 每年最多 1 位对手老将被旧作翻红带火
    if ((a.hits ?? 0) < 1) continue; // 只有当年有过冠单的「有地位的歌手」
    const ageYears = year - (a.debutYear ?? year);
    if (ageYears < 3) continue;
    if ((a.resurgenceUntilYear ?? -1) >= year) continue; // 已经在回春期
    const chance = CATALOG_REVIVAL_RIVAL_CHANCE * (0.7 + 0.6 * genreFit(a.genre, year));
    if (catalogHash01(`${a.id}:${year}:catalogRival`) >= chance) continue;
    a.resurgenceUntilYear = year + 2;
    rivalRevived += 1;
    news(s, `🔁 旧作翻红：${a.name} 老歌回潮带出第二春`, 'info',
      `${a.name} 出道 ${ageYears} 年，多年前的旧作被剧集 / 短视频重新翻出，带动关注度回潮——进入 2 年回春期：接下来 2 年的新作不再吃老将折扣（保底 0.70），和玩家老将的回春是同一把尺。`, 'rival', '🔁');
  }
}