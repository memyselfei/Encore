/* r64：颁奖季与年度盛典（参考 Recording Academy / Billboard / ATRL 讨论）
 * 设计要点：
 * 1) 先资格筛选（作品/口碑/商业/最低参评数量）→ 第一轮投票公布 5 位提名（r92：2019 起格莱美四大通类按官方规则扩至 8 位）→ 终审投票 → 年末颁奖礼；
 *    合格参评不足 5 件/位的类别直接空缺（不再“见者有份、随便乱发”）。
 * 2) 学院派（格莱美）看口碑 + 年度成绩 + 公关；粉丝向（VMA）看视觉/粉丝热度；AMA 看纯商业成绩。
 * 3) 提名公布后由玩家在赛季中看到提名；年末按同一份提名做终审投票，允许爆冷（非领跑者夺冠）。
 * 4) 颁奖礼信息（届数、场地、主持人、颁奖嘉宾、出场顺序）随 AwardResult 保存，供颁奖礼 UI 逐封拆信封。
 */
import type {
  AccumEntry, Artist, AwardNomination, AwardNominee, AwardResult, AwardsSeason, GameState, GenreId, Release,
} from './types';
import { clamp, makeRng, type Rng } from './rng';
import { refPointScale } from './eras';
import { GENRE_MAP } from './genres';
import { findArtistById, findProjectById, findReleaseById, news } from './releases';
import { artistWroteLyrics } from './credits';
import { findRivalArtist, findRivalRelease, rivalLabelOf, RIVAL_SINGLE_STRENGTH_CAL } from './rivals';
import { aiGrammyEligible } from './aimusic';

const MIN_CANDIDATES = 5;
const GRAMMY_FROM = 1959;
const VMA_FROM = 1984;
const AMA_FROM = 1974;

interface Cand {
  key: string;
  kind: 'single' | 'album' | 'artist';
  name: string;
  artistName: string;
  artistId?: string;
  labelId: string;
  labelName: string;
  isPlayer: boolean;
  releaseId?: string;
  rivalId?: string;
  genre?: GenreId;
  pointsNorm: number; // 年度榜折算成绩 0–100（约等于冠军量级=100）
  peak: number | null;
  weeks: number;
  acclaim: number; // 学院/媒体口碑 0–100
  campaign: number; // 格莱美公关加成
  fanScore: number; // 粉丝/人气 0–100
  mvWeeks: number;
  videoStreams: number;
  videoSkew: number;
  isVideo: boolean;
  debutYear?: number;
  priorGrammyNominations: number;
  trackCount?: number;
  durationSec?: number; // r92：专辑总时长（秒）——格莱美年度专辑格式门槛：≥5 首且 ≥15 分钟，或 ≥30 分钟不限曲目数
  isEp?: boolean;
  aiOk?: boolean; // r78：格莱美 AI 资格（false = 全 AI / 仿声翻唱 / 人类贡献不足）
}

interface CandidateSets {
  singles: Cand[];
  albums: Cand[];
  artists: Cand[];
  newArtists: Cand[];
  videos: Cand[];
  videoArtists: Cand[];
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) || 1;
}

function yearRng(s: GameState, year: number, salt: string): Rng {
  return makeRng(hashSeed(`${s.seed}|${year}|${salt}|${s.date.absWeek}`));
}

function peakScore(peak: number | null): number {
  if (peak == null) return 0;
  if (peak === 1) return 100;
  if (peak <= 3) return 90;
  if (peak <= 10) return 78;
  if (peak <= 20) return 62;
  if (peak <= 40) return 45;
  if (peak <= 100) return 25;
  return 0;
}

function fanScoreForPlayerArtist(a?: Artist): number {
  if (!a) return 40;
  const fansPart = clamp((Math.log10(1 + Math.max(0, a.fans || 0)) - 2) / 5, 0, 1) * 100;
  const diehardPart = clamp((Math.log10(1 + Math.max(0, a.diehardFans || 0)) - 2) / 5, 0, 1) * 100;
  return clamp(a.fame * 0.42 + fansPart * 0.26 + diehardPart * 0.12 + (a.buzz ?? 25) * 0.12 + (a.fandomRep ?? 55) * 0.08, 0, 100);
}

function fanScoreForRivalArtist(s: GameState, artistId: string | undefined): number {
  const ra = artistId ? findRivalArtist(s, artistId) : undefined;
  if (!ra) return 42;
  const lbl = rivalLabelOf(s, ra.labelId);
  return clamp(24 + ra.tier * 18 + Math.min(16, ra.hits * 1.2) + (lbl ? lbl.prestige * 0.12 : 8), 0, 100);
}

function yearPointsNorm(points: number, year: number): number {
  return clamp((points / Math.max(1, refPointScale(year))) * 100, 0, 100);
}

function playerReleaseAcclaim(rel: Release | undefined, year: number, grammyCampaign: boolean): number {
  const media = rel?.review?.mediaScore ?? 60;
  const user = (rel?.review?.userScore ?? 6.2) * 10;
  let ac = media * 0.84 + user * 0.16;
  // r90：格莱美公关加成下调（+6 → +3），不再让公关把学院口碑直接推高一个档位
  if (grammyCampaign && rel?.awardsPushYear === year) ac += 3;
  return clamp(ac, 0, 100);
}

function isAwardAlbum(rel: Release | undefined, project?: ReturnType<typeof findProjectById>): boolean {
  if (!rel || rel.kind !== 'album' || !rel.launched) return false;
  if (rel.editionType || rel.compilation) return false;
  if (rel.category === 'dvd' || rel.category === 'live' || rel.category === 'remix') return false;
  if (project && project.type === 'single') return false;
  return true;
}

/** r92：格莱美「专辑」格式门槛（69th Grammy Rulebook / Recording Academy FAQ）：
 *  至少 5 首不同曲目且总时长 ≥15 分钟，或总时长 ≥30 分钟（不限曲目数）。
 *  旧存档 / 对手无曲目元数据时按标准专辑处理；有曲目数但无时长时按每首约 3:20（200 秒）估算。 */
export function grammyAlbumFormatOk(trackCount?: number, durationSec?: number): boolean {
  if (trackCount == null && durationSec == null) return true;
  const n = Math.max(0, trackCount ?? 0);
  const dur = durationSec != null && durationSec > 0 ? durationSec : n * 200;
  return (n >= 5 && dur >= 15 * 60) || dur >= 30 * 60;
}

/** r92：格莱美四大通类（年度专辑 / 年度制作 / 年度歌曲 / 最佳新人）提名数——第 61 届（2019）起由 5 位扩至 8 位。 */
export function grammyGeneralNomineeCount(year: number): number {
  return year >= 2019 ? 8 : 5;
}

/** r92：最佳新人「最多可报名 4 次」的近似资格窗——首次正式发行须在近 4 个资格年内（含当年）。 */
export function grammyBnaWindowOk(debutYear: number | undefined, year: number): boolean {
  return debutYear != null && year - debutYear >= 0 && year - debutYear <= 3;
}

/** r92：最佳新人最低作品量——至少 1 张合格专辑，或累计至少 5 首单曲 / 曲目（69th Rulebook：five singles/tracks or one album）。 */
export function grammyBnaBodyOk(albumCount: number, singleCount: number, trackCount = 0): boolean {
  return albumCount >= 1 || singleCount >= 5 || trackCount >= 5;
}

function releaseAlbumDurationSec(project: ReturnType<typeof findProjectById>, release: Release | undefined): number | undefined {
  if (project?.tracks?.length) {
    const sum = project.tracks.reduce((t, x) => t + (Number.isFinite(x.durationSec) ? x.durationSec : 0), 0);
    if (sum > 0) return sum;
  }
  if (release?.totalDurationSec && release.totalDurationSec > 0) return release.totalDurationSec;
  const n = project?.tracks?.length ?? release?.trackIds?.length ?? 0;
  return n > 0 ? n * 200 : undefined;
}

/** r93：第 69 届格莱美（2027）新增 5 个类别（Recording Academy 2026-06-16 公告）：
 *  最佳亚洲流行表演 / 最佳 R&B 合作或组合表演 / 最佳传统流行演唱 / 最佳传统民谣专辑 / 最佳拉丁歌曲。 */
export const GRAMMY_2027_START_YEAR = 2027;
export const GRAMMY_2027_NEW_CATEGORIES = ['最佳亚洲流行表演', '最佳 R&B 合作 / 组合表演', '最佳传统流行演唱', '最佳传统民谣专辑', '最佳拉丁歌曲'] as const;
export const GRAMMY_ASIAN_POP_GENRES: GenreId[] = ['kpop', 'jpop', 'citypop'];
export const GRAMMY_RNB_COLLAB_GENRES: GenreId[] = ['rnb', 'soul', 'contemporaryrnb', 'newjackswing', 'neosoul', 'altrnb', 'funk'];
export const GRAMMY_TRAD_POP_GENRES: GenreId[] = ['swing', 'jazz', 'smoothjazz', 'adultpop'];
export const GRAMMY_TRAD_FOLK_GENRES: GenreId[] = ['folk', 'bluegrass', 'americana', 'classiccountry', 'neotraditional', 'outlawcountry'];
export const GRAMMY_LATIN_GENRES: GenreId[] = ['latin', 'reggaeton', 'latinpop'];

/** r93：最佳 R&B 合作 / 组合表演资格——已成立的组合 / 乐队艺人，或含 Feat. 合作的作品。
 *  玩家：乐队艺人 (artist.kind === 'band') 或该单曲曲目带 feat.（feat. 字段 / 标题兜底）；对手世界无此细分字段，按行业组合作品处理。 */
function isRnbCollabSingle(s: GameState, c: Cand): boolean {
  if (c.kind !== 'single' || !c.genre || !GRAMMY_RNB_COLLAB_GENRES.includes(c.genre)) return false;
  if (!c.isPlayer) return true;
  const artist = c.artistId ? findArtistById(s, c.artistId) : undefined;
  if (artist?.kind === 'band') return true;
  const rel = c.releaseId ? findReleaseById(s, c.releaseId) : undefined;
  if (!rel) return false;
  const proj = rel.projectId ? findProjectById(s, rel.projectId) : undefined;
  const ids = new Set(rel.trackIds ?? []);
  const tracks = (proj?.tracks ?? []).filter((t) => ids.size === 0 || ids.has(t.id));
  if (tracks.some((t) => !!t.feat)) return true;
  return /\(feat\.|feat\./i.test(rel.title ?? '');
}

/** r100.8：年度歌曲 / 最佳拉丁歌曲 这类「表彰词曲创作」的奖，领奖人是词曲作者——
 *  玩家侧未署名词曲（枪手代写 / 外援词曲 / 公司其他艺人供稿）的单曲没有资格报名；
 *  对手世界无 credit 字段，按专业词曲人供稿照常入围。 */
function isSelfWrittenForSongAward(s: GameState, c: Cand): boolean {
  if (!c.isPlayer) return true;
  const rel = c.releaseId ? findReleaseById(s, c.releaseId) : undefined;
  const proj = rel?.projectId ? findProjectById(s, rel.projectId) : undefined;
  return artistWroteLyrics(proj);
}

/** 从年度累计与发行库整理合格候选 */
function collectCandidates(s: GameState, year: number): CandidateSets {
  const singleMap = new Map<string, Cand>();
  const albumMap = new Map<string, Cand>();
  const artistMap = new Map<string, Cand>();
  const videoMap = new Map<string, Cand>();
  const releaseIdsSeen = new Set<string>();

  const addArtistAgg = (kind: 'single' | 'album', c: Cand) => {
    const key = `${c.artistId ?? c.artistName}|${c.labelId}`;
    let a = artistMap.get(key);
    if (!a) {
      a = {
        key, kind: 'artist', name: c.artistName, artistName: c.artistName, artistId: c.artistId, labelId: c.labelId, labelName: c.labelName,
        isPlayer: c.isPlayer, genre: c.genre, pointsNorm: 0, peak: c.peak, weeks: 0, acclaim: c.acclaim, campaign: c.campaign,
        fanScore: c.fanScore, mvWeeks: 0, videoStreams: 0, videoSkew: 0, isVideo: false,
        priorGrammyNominations: c.priorGrammyNominations, debutYear: c.debutYear, aiOk: c.aiOk !== false,
      };
      artistMap.set(key, a);
    }
    const weight = kind === 'single' ? 1 : 0.8;
    a.pointsNorm = Math.min(125, a.pointsNorm + c.pointsNorm * weight * 0.34);
    a.weeks = Math.max(a.weeks, c.weeks);
    a.peak = a.peak == null ? c.peak : c.peak == null ? a.peak : Math.min(a.peak, c.peak);
    a.acclaim = a.acclaim > 0 ? (a.acclaim + c.acclaim) / 2 : c.acclaim;
    a.fanScore = Math.max(a.fanScore, c.fanScore);
    a.mvWeeks = Math.max(a.mvWeeks, c.mvWeeks);
    a.videoStreams += c.videoStreams;
    a.videoSkew = Math.max(a.videoSkew, c.videoSkew);
    if (c.isVideo) a.isVideo = true;
    if (c.aiOk === true) a.aiOk = true;
  };

  const ingestEntry = (kind: 'single' | 'album', entry: AccumEntry) => {
    const isPlayer = !!entry.isPlayer;
    const release = isPlayer && entry.releaseId ? findReleaseById(s, entry.releaseId) : undefined;
    if (isPlayer && release && releaseIdsSeen.has(release.id)) return;
    if (isPlayer && release) releaseIdsSeen.add(release.id);
    let rivalRel = !isPlayer && entry.rivalId ? findRivalRelease(s, kind, entry.rivalId) : undefined;
    const project = isPlayer && release?.projectId ? findProjectById(s, release.projectId) : undefined;
    if (kind === 'album' && isPlayer && !isAwardAlbum(release, project)) return;
    if (kind === 'single' && isPlayer && (!release || !release.launched)) return;
    if (kind === 'single' && isPlayer && release?.editionType) return;
    const genre = entry.genre;
    const pointsNorm = yearPointsNorm(entry.points, year);
    const peak = entry.peak > 0 && entry.peak < 999 ? entry.peak : null;
    const weeks = entry.weeks ?? 0;
    const artist = isPlayer && entry.artistId ? findArtistById(s, entry.artistId) : undefined;
    const campaign = isPlayer && release?.awardsPushYear === year ? 3 : 0;
    // r90：对手学院资历加持——巨无霸/大型厂牌 + 有过热单的资深艺人更受录音学院青睐（rival.acclaim 基础值之外 +0–10）
    const rivalArtist = !isPlayer && entry.artistId ? findRivalArtist(s, entry.artistId) : undefined;
    const rivalLabel = !isPlayer && entry.labelId ? rivalLabelOf(s, entry.labelId) : undefined;
    const rivalAcademyBoost = !isPlayer && rivalRel
      ? Math.min(10, (rivalArtist?.tier ?? 0) * 2 + Math.min(4, (rivalArtist?.hits ?? 0) * 0.4) + (rivalLabel ? rivalLabel.prestige * 0.025 : 0))
      : 0;
    const acclaim = isPlayer ? playerReleaseAcclaim(release, year, campaign > 0) : clamp((rivalRel?.acclaim ?? 64) + rivalAcademyBoost, 35, 98);
    const fanScore = isPlayer ? fanScoreForPlayerArtist(artist) * 0.72 + clamp(Math.log10(1 + (release?.totalStreams ?? 0)) * 2.4, 0, 26) : fanScoreForRivalArtist(s, entry.artistId);
    // r100.5：对手单曲强度按 RIVAL_SINGLE_STRENGTH_CAL 校准后，MV 周数换算同比例还原（保持旧口径等价）
    const mvWeeks = isPlayer ? (release?.mvWeeks ?? 0) : (rivalRel ? Math.max(0, Math.round((rivalRel.strength ?? 0.5) * 6 * (kind === 'single' ? 1 / RIVAL_SINGLE_STRENGTH_CAL : 1))) : 0);
    const videoStreams = isPlayer ? (release?.totalVideoStreams ?? 0) : (rivalRel ? (rivalRel.skew?.video ?? 0.15) * 2_000_000 : 0);
    const videoSkew = rivalRel ? (rivalRel.skew?.video ?? 0.15) : 0.25;
    const hasMv = isPlayer
      ? (mvWeeks > 0 || videoStreams >= 100_000)
      : (videoSkew >= 0.24 || (rivalRel?.peak != null && rivalRel.peak <= 8 && weeks >= 2));
    const artistId = entry.artistId;
    const priorNom = artist?.history?.grammyNominations ?? 0;
    const aiOk = isPlayer && release?.ai ? aiGrammyEligible(release.ai, year) : true;
    const labelId = isPlayer ? 'PLAYER' : entry.labelId;
    const labelName = isPlayer ? s.label.name : (entry.labelName || '独立厂牌');
    const artistName = entry.artist || artist?.name || 'Unknown';
    const cand: Cand = {
      key: `${kind}:${isPlayer ? (release?.id ?? entry.releaseId ?? entry.id) : (entry.rivalId ?? entry.id)}`,
      kind, name: entry.title, artistName, artistId, labelId, labelName, isPlayer,
      releaseId: release?.id, rivalId: entry.rivalId, genre, pointsNorm, peak, weeks, acclaim, campaign, fanScore,
      mvWeeks, videoStreams, videoSkew, isVideo: hasMv, priorGrammyNominations: priorNom,
      trackCount: project?.tracks?.length ?? (release?.trackIds?.length ?? undefined),
      durationSec: kind === 'album' && isPlayer && release ? releaseAlbumDurationSec(project, release) : undefined,
      isEp: project?.type === 'ep', aiOk,
    };
    const map = kind === 'single' ? singleMap : albumMap;
    if (!map.has(cand.key)) map.set(cand.key, cand);
    addArtistAgg(kind, cand);
    if (kind === 'single' && hasMv) {
      videoMap.set(cand.key, { ...cand });
      // 视频贡献进艺人聚合，供 VMA 年度艺人使用
      const key = `${artistId ?? artistName}|${labelId}`;
      const a = artistMap.get(key);
      if (a) { a.videoSkew = Math.max(a.videoSkew, videoSkew); a.videoStreams += videoStreams; a.isVideo = true; a.mvWeeks = Math.max(a.mvWeeks, mvWeeks); }
    }
  };

  // r83：若该年榜期已在第 44 周封存快照（年末时 accumulators 已切换到下一榜期），大奖候选与年榜都按快照榜期口径
  const yearSnap = s.charts.yearEndSnapshots?.[String(year)];
  for (const e of Object.values(yearSnap?.singles ?? s.accumulators.singles)) ingestEntry('single', e);
  for (const e of Object.values(yearSnap?.albums ?? s.accumulators.albums)) ingestEntry('album', e);

  // 收录今年发行但未进年榜的玩家作品（学院派可以凭口碑“空降”提名，但必须有像样的口碑）
  for (const rel of s.releases) {
    if (!rel.launched || rel.releaseYear !== year || rel.editionType) continue;
    const key = `${rel.kind}:${rel.id}`;
    if (rel.kind === 'album') {
      if (albumMap.has(key)) continue;
      const project = rel.projectId ? findProjectById(s, rel.projectId) : undefined;
      if (!isAwardAlbum(rel, project)) continue;
      const acclaim = playerReleaseAcclaim(rel, year, rel.awardsPushYear === year);
      if (acclaim < 62 && !(rel.mvWeeks ?? 0)) continue;
      const artist = findArtistById(s, rel.artistId);
      const cand: Cand = {
        key, kind: 'album', name: rel.title, artistName: artist?.name ?? 'Unknown', artistId: rel.artistId, labelId: 'PLAYER', labelName: s.label.name, isPlayer: true,
        releaseId: rel.id, genre: rel.genre, pointsNorm: 0, peak: null, weeks: 0, acclaim, campaign: rel.awardsPushYear === year ? 3 : 0,
        fanScore: fanScoreForPlayerArtist(artist) * 0.75, mvWeeks: 0, videoStreams: 0, videoSkew: 0, isVideo: false,
        trackCount: project?.tracks?.length ?? rel.trackIds?.length, durationSec: releaseAlbumDurationSec(project, rel),
        isEp: project?.type === 'ep', priorGrammyNominations: artist?.history?.grammyNominations ?? 0,
        aiOk: rel.ai ? aiGrammyEligible(rel.ai, year) : true,
      };
      albumMap.set(key, cand);
      addArtistAgg('album', cand);
    } else if (rel.kind === 'single') {
      if (singleMap.has(key)) continue;
      const acclaim = playerReleaseAcclaim(rel, year, rel.awardsPushYear === year);
      const mvWeeks = rel.mvWeeks ?? 0;
      const videoStreams = rel.totalVideoStreams ?? 0;
      const hasMv = mvWeeks > 0 || videoStreams >= 100_000;
      if (acclaim < 62 && !hasMv) continue;
      const artist = findArtistById(s, rel.artistId);
      const cand: Cand = {
        key, kind: 'single', name: rel.title, artistName: artist?.name ?? 'Unknown', artistId: rel.artistId, labelId: 'PLAYER', labelName: s.label.name, isPlayer: true,
        releaseId: rel.id, genre: rel.genre, pointsNorm: 0, peak: null, weeks: 0, acclaim, campaign: rel.awardsPushYear === year ? 3 : 0,
        fanScore: fanScoreForPlayerArtist(artist) * 0.75, mvWeeks, videoStreams, videoSkew: 0.25, isVideo: hasMv,
        priorGrammyNominations: artist?.history?.grammyNominations ?? 0,
        aiOk: rel.ai ? aiGrammyEligible(rel.ai, year) : true,
      };
      singleMap.set(key, cand);
      addArtistAgg('single', cand);
      if (hasMv) {
        videoMap.set(key, { ...cand });
        const keyA = `${rel.artistId}|PLAYER`;
        const a = artistMap.get(keyA);
        if (a) { a.isVideo = true; a.mvWeeks = Math.max(a.mvWeeks, mvWeeks); a.videoStreams += videoStreams; }
      }
    }
  }

  const firstReleaseYear = new Map<string, number>();
  for (const r of s.releases) {
    if (!r.launched || r.editionType || r.category === 'dvd') continue;
    const prev = firstReleaseYear.get(r.artistId);
    if (prev == null || r.releaseYear < prev) firstReleaseYear.set(r.artistId, r.releaseYear);
  }
  // r92：最佳新人资格按 69th Rulebook 校准——此前「必须当年首次发行」过严（真实规则允许近 4 个资格年内首次发行、此前未获格莱美提名、
  // 累计 ≥5 首单曲/曲目或 ≥1 张合格专辑的艺人；同一艺人最多可报名 4 次）。
  const bodyCache = new Map<string, { albumOk: number; singles: number; tracks: number }>();
  const bodyOfWork = (artistId: string) => {
    const hit = bodyCache.get(artistId); if (hit) return hit;
    let albumOk = 0, singles = 0, tracks = 0;
    for (const rel of s.releases) {
      if (rel.artistId !== artistId || !rel.launched || rel.editionType || rel.category === 'dvd' || rel.compilation) continue;
      if (rel.kind === 'single') { singles += 1; tracks += 1; continue; }
      const p = rel.projectId ? findProjectById(s, rel.projectId) : undefined;
      const n = p?.tracks?.length ?? rel.trackIds?.length ?? 0;
      tracks += n;
      if (grammyAlbumFormatOk(n > 0 ? n : undefined, releaseAlbumDurationSec(p, rel))) albumOk += 1;
    }
    const out = { albumOk, singles, tracks };
    bodyCache.set(artistId, out);
    return out;
  };
  const newArtists: Cand[] = [];
  for (const a of artistMap.values()) {
    if (a.isPlayer && a.artistId) {
      const fy = firstReleaseYear.get(a.artistId) ?? year;
      a.debutYear = fy;
      const artist = findArtistById(s, a.artistId);
      a.priorGrammyNominations = artist?.history?.grammyNominations ?? 0;
      const body = bodyOfWork(a.artistId);
      if (grammyBnaWindowOk(fy, year) && a.priorGrammyNominations === 0 && grammyBnaBodyOk(body.albumOk, body.singles, body.tracks)) newArtists.push(a);
    } else if (a.artistId) {
      const ra = findRivalArtist(s, a.artistId);
      a.debutYear = ra?.debutYear ?? year;
      if (grammyBnaWindowOk(a.debutYear, year)) newArtists.push(a);
    }
  }
  for (const a of s.artists) {
    const fy = firstReleaseYear.get(a.id) ?? year;
    if (grammyBnaWindowOk(fy, year) && (a.history.grammyNominations ?? 0) === 0) {
      const has = newArtists.some((x) => x.artistId === a.id);
      const body = bodyOfWork(a.id);
      const hasYearRelease = s.releases.some((r) => r.artistId === a.id && r.launched && r.releaseYear === year && !r.editionType && r.category !== 'dvd');
      if (!has && hasYearRelease && grammyBnaBodyOk(body.albumOk, body.singles, body.tracks)) {
        const aiOkNew = s.releases.some((r) => r.artistId === a.id && r.launched && r.releaseYear === year && !r.editionType && (!r.ai || aiGrammyEligible(r.ai, year)));
        newArtists.push({
          key: `artist:${a.id}`, kind: 'artist', name: a.name, artistName: a.name, artistId: a.id, labelId: 'PLAYER', labelName: s.label.name, isPlayer: true,
          pointsNorm: 0, peak: null, weeks: 0, acclaim: 62, campaign: 0, fanScore: fanScoreForPlayerArtist(a), mvWeeks: 0, videoStreams: 0, videoSkew: 0, isVideo: false,
          debutYear: fy, priorGrammyNominations: 0, aiOk: aiOkNew,
        });
      }
    }
  }

  return {
    singles: [...singleMap.values()],
    albums: [...albumMap.values()],
    artists: [...artistMap.values()],
    newArtists,
    videos: [...videoMap.values()],
    videoArtists: [...artistMap.values()].filter((a) => a.isVideo && (a.mvWeeks > 0 || a.videoStreams >= 100_000 || a.videoSkew >= 0.24)),
  };
}

function nomOf(c: Cand, seedScore: number): AwardNominee {
  const peakTxt = c.peak != null ? `最高 #${c.peak}` : '未上榜';
  return {
    name: c.name, artistName: c.artistName, labelName: c.labelName, labelId: c.labelId, isPlayer: c.isPlayer,
    releaseId: c.releaseId, artistId: c.artistId,
    seedScore: Math.round(seedScore * 10) / 10,
    acclaim: Math.round(c.acclaim),
    fanScore: Math.round(c.fanScore),
    peak: c.peak, weeks: c.weeks,
    note: `${peakTxt} · 口碑 ${Math.round(c.acclaim)} · 人气 ${Math.round(c.fanScore)}`,
  };
}

function rankCandidates(cands: Cand[], scoreFn: (c: Cand) => number, n: number): { c: Cand; score: number }[] {
  return cands.map((c) => ({ c, score: scoreFn(c) })).sort((a, b) => b.score - a.score || a.c.name.localeCompare(b.c.name)).slice(0, n);
}

interface NomSet {
  nominees: AwardNominee[];
  longlist: AwardNominee[];
  seedLeader: string;
  snubs: string[];
}

function rankAndNominate(cands: Cand[], scoreFn: (c: Cand) => number, n = 5): NomSet | null {
  if (cands.length < MIN_CANDIDATES) return null;
  const longRanked = rankCandidates(cands, scoreFn, 10);
  const longlist = longRanked.map(({ c, score }) => nomOf(c, score));
  const nominees = longlist.slice(0, n);
  const snubs = longlist.slice(n).map((x) => `${x.name}${x.artistName && x.artistName !== x.name ? ` — ${x.artistName}` : ''}`);
  return { nominees, longlist, seedLeader: nominees[0]?.name ?? '', snubs };
}

/** 生成当年颁奖季候选（提名 + 长名单 + 遗珠）；纯函数，不修改 state */
export function buildAwardsNominations(s: GameState, year: number): {
  nominations: AwardNomination[];
  longlists: AwardNomination[];
  snubs: string[];
  skipped: { bodyName: string; category: string; reason: string }[];
} {
  const cs = collectCandidates(s, year);
  const nominations: AwardNomination[] = [];
  const longlists: AwardNomination[] = [];
  const snubs: string[] = [];
  const skipped: { bodyName: string; category: string; reason: string }[] = [];
  const addNom = (body: AwardNomination['body'], bodyName: string, category: string, kind: 'single' | 'album' | 'artist', res: NomSet | null, eligibleCount: number, eligibilityNote: string) => {
    if (!res) {
      skipped.push({ bodyName, category, reason: `合格参评仅 ${eligibleCount} 件/位，未达最低 ${MIN_CANDIDATES} 件/位门槛，本届空缺` });
      return;
    }
    longlists.push({ id: `long_${body}_${kind}_${category}_${year}`, body, bodyName, category, winnerKind: kind, nomineeKind: kind, eligibilityNote, eligibleCount, nominees: res.longlist });
    nominations.push({ id: `nom_${body}_${kind}_${category}_${year}`, body, bodyName, category, winnerKind: kind, nomineeKind: kind, eligibilityNote, eligibleCount, nominees: res.nominees });
    for (const sName of res.snubs.slice(0, 3)) snubs.push(`${bodyName}「${category}」：${sName}（长名单第 ${res.nominees.length + snubs.filter((x) => x.startsWith(`${bodyName}「${category}」`)).length + 1} 名，未获提名）`);
  };

  // ---------- 格莱美大奖（学院派，1959 起） ----------
  if (year >= GRAMMY_FROM) {
    // r83 / r92：格莱美更苛刻——更高学院口碑门槛 + 必须有真实榜单成绩（或极高口碑）；
    // 年度专辑格式按 69th Rulebook：≥5 首不同曲目且总时长 ≥15 分钟，或总时长 ≥30 分钟不限曲目数（不再用「至少 6 首」的一刀切）
    // 四大通类（年度专辑 / 年度制作 / 年度歌曲 / 最佳新人）自第 61 届（2019）起提名由 5 位扩至 8 位。
    const gNomN = grammyGeneralNomineeCount(year);
    const gAlbums = cs.albums.filter((c) => c.aiOk !== false && c.acclaim >= 64 && (c.weeks >= 2 || (c.peak != null && c.peak <= 30) || c.acclaim >= 80) && grammyAlbumFormatOk(c.trackCount, c.durationSec));
    addNom('grammy', '格莱美大奖', '年度专辑', 'album', rankAndNominate(gAlbums, (c) => c.acclaim * 0.68 + (c.pointsNorm * 0.62 + peakScore(c.peak) * 0.25 + Math.min(100, c.weeks * 3) * 0.13) * 0.32 + c.campaign * 0.5, gNomN), gAlbums.length,
      `年度专辑 Album of the Year：当年发行的正式专辑/EP（不含精选、现场、混音、豪华版）；专辑格式须至少 5 首不同曲目且总时长 ≥15 分钟，或总时长 ≥30 分钟（不限曲目数）；学院口碑 ≥ 64 且需有榜单成绩（在榜 ≥ 2 周或最高 ≤ #30）或口碑 ≥ 80；2027 起新录制内容门槛 75% → 66%；${year >= 2019 ? '第 61 届起通类 8 位提名' : '5 位提名'}`);

    // 年度制作 Record of the Year：表彰录音制作整体（歌手/制作人/工程师/混音师），更偏学院口碑，商业表现只是门槛
    const gRecords = cs.singles.filter((c) => c.aiOk !== false && c.acclaim >= 60 && (c.weeks >= 2 || c.pointsNorm >= 12 || (c.peak != null && c.peak <= 30) || c.acclaim >= 80));
    addNom('grammy', '格莱美大奖', '年度制作', 'single', rankAndNominate(gRecords, (c) => c.acclaim * 0.52 + (c.pointsNorm * 0.55 + peakScore(c.peak) * 0.25 + Math.min(100, c.weeks * 3) * 0.12 + c.fanScore * 0.08) * 0.48 + c.campaign * 0.5, gNomN), gRecords.length,
      `年度制作 Record of the Year：表彰录音制作整体（表演者、制作人、录音/混音/母带工程师），当年发行单曲，在榜 ≥ 2 周或年度榜成绩显著（pointsNorm ≥ 12）或最高 ≤ #30 或学院口碑 ≥ 80，且口碑 ≥ 60；重制作质感与学院口碑，区别于侧重词曲创作的年度歌曲；${year >= 2019 ? '第 61 届起通类 8 位提名' : '5 位提名'}`);

    // 年度歌曲 Song of the Year：表彰词曲创作，学院口碑与词曲完成度权重最高
    const gSingles = cs.singles.filter((c) => c.aiOk !== false && isSelfWrittenForSongAward(s, c) && c.acclaim >= 62 && (c.weeks >= 3 || (c.peak != null && c.peak <= 20) || c.acclaim >= 82));
    addNom('grammy', '格莱美大奖', '年度歌曲', 'single', rankAndNominate(gSingles, (c) => c.acclaim * 0.72 + (c.pointsNorm * 0.5 + peakScore(c.peak) * 0.36 + Math.min(100, c.weeks * 3) * 0.14) * 0.28 + c.campaign * 0.5, gNomN), gSingles.length,
      `年度歌曲 Song of the Year（词曲创作）：当年发行单曲，在榜 ≥ 3 周或最高 ≤ #20 或学院口碑 ≥ 82，且口碑 ≥ 62；更看重词曲创作而非商业热度；${year >= 2019 ? '第 61 届起通类 8 位提名' : '5 位提名'}`);

    const gNew = cs.newArtists.filter((c) => c.aiOk !== false && c.acclaim >= 55 && (c.weeks >= 2 || c.pointsNorm >= 8 || c.acclaim >= 78));
    addNom('grammy', '格莱美大奖', '最佳新人', 'artist', rankAndNominate(gNew, (c) => c.acclaim * 0.50 + (c.pointsNorm * 0.5 + Math.min(100, c.weeks * 3) * 0.2 + c.fanScore * 0.3) * 0.40 + c.fanScore * 0.10 + c.campaign * 0.5, gNomN), gNew.length,
      `最佳新人 Best New Artist：当年有正式发行、此前未获格莱美提名；首次发行在近 4 个资格年内（对应同一艺人最多可报名 4 次）；至少 1 张合格专辑或累计 5 首单曲 / 曲目；口碑 ≥ 55 且在榜 ≥ 2 周 / 年度榜成绩显著 / 口碑 ≥ 78；${year >= 2019 ? '第 61 届起通类 8 位提名' : '5 位提名'}`);

    const genrePoints = new Map<GenreId, number>();
    for (const c of [...cs.albums, ...cs.singles]) {
      if (c.pointsNorm > 0) genrePoints.set(c.genre as GenreId, (genrePoints.get(c.genre as GenreId) ?? 0) + c.pointsNorm * (c.kind === 'album' ? 0.8 : 1));
    }
    const topGenre = [...genrePoints.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    if (topGenre) {
      const genreArtists = cs.artists.filter((a) => a.aiOk !== false && a.genre === topGenre && a.acclaim >= 58 && (a.pointsNorm >= 6 || a.weeks >= 4));
      addNom('grammy', '格莱美大奖', `最佳${GENRE_MAP[topGenre].name}艺人`, 'artist', rankAndNominate(genreArtists, (c) => c.acclaim * 0.56 + (c.pointsNorm * 0.62 + peakScore(c.peak) * 0.24 + Math.min(100, c.weeks * 3) * 0.14) * 0.44 + c.campaign * 0.5), genreArtists.length,
        `最佳${GENRE_MAP[topGenre].name}艺人：当年该流派年度榜综合成绩第一的流派，合格参评艺人需口碑 ≥ 58 且年度榜积分 ≥ 6 或在榜 ≥ 4 周`);
    } else {
      skipped.push({ bodyName: '格莱美大奖', category: '最佳流派艺人', reason: `未达最低 ${MIN_CANDIDATES} 件/位门槛（今年没有形成足够规模的流派作品），本届空缺` });
    }

    // ---------- r93：第 69 届（2027）起新增 5 个格莱美类别（官方 2026-06-16 公告）----------
    if (year >= GRAMMY_2027_START_YEAR) {
      const gAsian = cs.singles.filter((c) => c.aiOk !== false && !!c.genre && GRAMMY_ASIAN_POP_GENRES.includes(c.genre) && c.acclaim >= 60 && (c.weeks >= 1 || (c.peak != null && c.peak <= 30) || c.acclaim >= 79));
      addNom('grammy', '格莱美大奖', '最佳亚洲流行表演', 'single', rankAndNominate(gAsian, (c) => c.acclaim * 0.62 + (c.pointsNorm * 0.55 + peakScore(c.peak) * 0.25 + Math.min(100, c.weeks * 3) * 0.12 + c.fanScore * 0.08) * 0.38 + c.campaign * 0.5, 5), gAsian.length,
        '最佳亚洲流行表演 Best Asian Pop Music Performance（2027 新增）：源自亚洲市场或获亚洲市场广泛认可的亚洲流行音乐表演（K-Pop / J-Pop / City Pop 等，须具意义使用亚洲语言）；当年发行单曲，口碑 ≥ 60 且有榜单表现（在榜 ≥ 1 周或最高 ≤ #30）或学院口碑 ≥ 79');

      const gRnbCollab = cs.singles.filter((c) => c.aiOk !== false && !!c.genre && GRAMMY_RNB_COLLAB_GENRES.includes(c.genre) && c.acclaim >= 58 && (c.weeks >= 1 || (c.peak != null && c.peak <= 40) || c.acclaim >= 78) && isRnbCollabSingle(s, c));
      addNom('grammy', '格莱美大奖', '最佳 R&B 合作 / 组合表演', 'single', rankAndNominate(gRnbCollab, (c) => c.acclaim * 0.58 + (c.pointsNorm * 0.55 + peakScore(c.peak) * 0.25 + Math.min(100, c.weeks * 3) * 0.12 + c.fanScore * 0.08) * 0.42 + c.campaign * 0.5, 5), gRnbCollab.length,
        '最佳 R&B 合作 / 组合表演 Best R&B Collaboration or Duo/Group Performance（2027 新增；原最佳 R&B 表演更名为最佳 R&B 独唱表演）：当代 R&B / Soul 作品，须由已成立的组合 / 乐队或艺人合作（Feat.）完成——玩家作品须为乐队艺人或含 Feat. 合作；口碑 ≥ 58 且在榜 ≥ 1 周 / 最高 ≤ #40 / 学院口碑 ≥ 78');

      const gTradPop = cs.singles.filter((c) => c.aiOk !== false && !!c.genre && GRAMMY_TRAD_POP_GENRES.includes(c.genre) && c.acclaim >= 62 && (c.weeks >= 1 || c.acclaim >= 78));
      addNom('grammy', '格莱美大奖', '最佳传统流行演唱', 'single', rankAndNominate(gTradPop, (c) => c.acclaim * 0.70 + (c.pointsNorm * 0.45 + peakScore(c.peak) * 0.20 + Math.min(100, c.weeks * 3) * 0.10 + c.fanScore * 0.08) * 0.30 + c.campaign * 0.5, 5), gTradPop.length,
        '最佳传统流行演唱 Best Traditional Pop Vocal Performance（2027 新增）：无法归入当下流行范畴的传统流行 / 标准曲目演唱单曲（游戏按 Swing / Jazz 曲风认定）；学院口碑 ≥ 62 且在榜 ≥ 1 周或口碑 ≥ 78');

      const gTradFolk = cs.albums.filter((c) => c.aiOk !== false && !!c.genre && GRAMMY_TRAD_FOLK_GENRES.includes(c.genre) && c.acclaim >= 60 && (c.weeks >= 1 || c.acclaim >= 78) && grammyAlbumFormatOk(c.trackCount, c.durationSec));
      addNom('grammy', '格莱美大奖', '最佳传统民谣专辑', 'album', rankAndNominate(gTradFolk, (c) => c.acclaim * 0.66 + (c.pointsNorm * 0.55 + peakScore(c.peak) * 0.25 + Math.min(100, c.weeks * 3) * 0.12) * 0.34 + c.campaign * 0.5, 5), gTradFolk.length,
        '最佳传统民谣专辑 Best Traditional Folk Album（2027 新增）：传统民谣 / 蓝草 / Americana 专辑（游戏按 Folk / Bluegrass / Americana 曲风认定），须符合格莱美专辑格式（≥5 首且总时长 ≥15 分钟，或 ≥30 分钟）；学院口碑 ≥ 60 且在榜 ≥ 1 周或口碑 ≥ 78');

      const gLatinSong = cs.singles.filter((c) => c.aiOk !== false && isSelfWrittenForSongAward(s, c) && !!c.genre && GRAMMY_LATIN_GENRES.includes(c.genre) && c.acclaim >= 60 && (c.weeks >= 1 || (c.peak != null && c.peak <= 30) || c.acclaim >= 80));
      addNom('grammy', '格莱美大奖', '最佳拉丁歌曲', 'single', rankAndNominate(gLatinSong, (c) => c.acclaim * 0.68 + (c.pointsNorm * 0.5 + peakScore(c.peak) * 0.30 + Math.min(100, c.weeks * 3) * 0.12 + c.fanScore * 0.06) * 0.32 + c.campaign * 0.5, 5), gLatinSong.length,
        '最佳拉丁歌曲 Best Latin Song（2027 新增）：新创作的拉丁歌曲（官方要求至少 51% 歌词为西班牙语；游戏按 Latin / Reggaeton 曲风认定），表彰词曲创作；学院口碑 ≥ 60 且有榜单表现或口碑 ≥ 80');
    }
  }

  // ---------- VMA（粉丝与视觉向，1984 起） ----------
  if (year >= VMA_FROM) {
    const vids = cs.videos.filter((c) => c.weeks >= 1 && c.isVideo && (c.mvWeeks > 0 || c.videoStreams >= 100_000 || c.videoSkew >= 0.24));
    addNom('vma', 'MTV 音乐录影带大奖 (VMA)', '年度音乐录影带', 'single', rankAndNominate(vids, (c) => (c.pointsNorm * 0.45 + peakScore(c.peak) * 0.30 + Math.min(100, c.weeks * 3) * 0.10) * 0.50 + (Math.min(100, c.mvWeeks * 14) * 0.55 + c.fanScore * 0.45) * 0.45 + Math.min(100, Math.log10(1 + c.videoStreams) * 16) * 0.05), vids.length,
      '年度音乐录影带：当年发行、有官方 MV 且在榜的单曲（视频热度 + 粉丝投票）');

    const vmaArtists = cs.videoArtists.filter((a) => a.acclaim >= 45 && a.weeks >= 1);
    addNom('vma', 'MTV 音乐录影带大奖 (VMA)', '年度艺人', 'artist', rankAndNominate(vmaArtists, (c) => (c.pointsNorm * 0.55 + peakScore(c.peak) * 0.25 + Math.min(100, c.weeks * 3) * 0.20) * 0.62 + c.fanScore * 0.38, 5), vmaArtists.length,
      '年度艺人：当年有 MV 作品且在榜的艺人，粉丝热度与视觉影响力优先');
  }

  // ---------- AMA（纯商业人气，1974 起） ----------
  if (year >= AMA_FROM) {
    const amaArtists = cs.artists.filter((a) => a.weeks >= 2 && a.pointsNorm >= 4);
    addNom('ama', '全美音乐奖 (AMA)', '年度艺人', 'artist', rankAndNominate(amaArtists, (c) => (c.pointsNorm * 0.72 + peakScore(c.peak) * 0.28) * 0.72 + c.fanScore * 0.28, 5), amaArtists.length,
      '年度艺人：完全由美国榜单销量/电台/流媒体成绩与粉丝人气决定');

    const amaSingles = cs.singles.filter((c) => c.weeks >= 2 && c.pointsNorm >= 2);
    addNom('ama', '全美音乐奖 (AMA)', '最受欢迎单曲', 'single', rankAndNominate(amaSingles, (c) => (c.pointsNorm * 0.74 + peakScore(c.peak) * 0.26) * 0.72 + c.fanScore * 0.28), amaSingles.length,
      '最受欢迎单曲：年度 Hot 100 综合成绩与粉丝人气第一');

    const amaAlbums = cs.albums.filter((c) => c.weeks >= 1 && c.pointsNorm >= 3);
    addNom('ama', '全美音乐奖 (AMA)', '最受欢迎专辑', 'album', rankAndNominate(amaAlbums, (c) => (c.pointsNorm * 0.74 + peakScore(c.peak) * 0.26) * 0.72 + c.fanScore * 0.28), amaAlbums.length,
      '最受欢迎专辑：年度 Billboard 200 综合成绩与粉丝人气第一');
  }

  return { nominations, longlists, snubs, skipped };
}

/** 生成颁奖季对象；longlistsOnly=true 时仅公布长名单、提名投票进行中（ATRL Grammys 式两阶段） */
export function createAwardsSeason(s: GameState, year: number, opts: { longlistsOnly?: boolean } = {}): AwardsSeason {
  const rng = yearRng(s, year, 'awards-season');
  void rng;
  const { nominations, longlists, snubs, skipped } = buildAwardsNominations(s, year);
  const announcedWeek = opts.longlistsOnly ? 44 : 49;
  return { year, announcedAbsWeek: s.date.absWeek, announcedWeek, nominations, longlists, snubs, skipped, nominationsAnnounced: !opts.longlistsOnly };
}

/** r65：第 44 周公布长名单（每类最多 10 位），ATRL Grammys 式进入“长名单投票选提名”阶段；写入 state.awardsSeason */
export function ensureAwardsLonglists(s: GameState, year: number): { season: AwardsSeason; created: boolean } {
  if (s.awardsSeason && s.awardsSeason.year === year) return { season: s.awardsSeason, created: false };
  if (year < AMA_FROM) {
    const empty: AwardsSeason = { year, announcedAbsWeek: s.date.absWeek, announcedWeek: 44, nominations: [], longlists: [], snubs: [], skipped: [], nominationsAnnounced: false };
    return { season: empty, created: false };
  }
  const season = createAwardsSeason(s, year, { longlistsOnly: true });
  s.awardsSeason = season;
  return { season, created: true };
}

/** 确保当年提名已公布（写入 state.awardsSeason）；已存在长名单则从长名单阶段转入提名公布 */
export function ensureAwardsSeason(s: GameState, year: number): { season: AwardsSeason; created: boolean; justAnnounced?: boolean } {
  if (year < AMA_FROM) {
    return { season: { year, announcedAbsWeek: s.date.absWeek, announcedWeek: 49, nominations: [], longlists: [], snubs: [], skipped: [], nominationsAnnounced: true }, created: false };
  }
  if (s.awardsSeason && s.awardsSeason.year === year) {
    const season = s.awardsSeason;
    if (season.nominationsAnnounced === false) {
      season.nominationsAnnounced = true;
      season.announcedWeek = 49;
      season.announcedAbsWeek = s.date.absWeek;
      return { season, created: true, justAnnounced: true };
    }
    return { season, created: false };
  }
  const season = createAwardsSeason(s, year);
  s.awardsSeason = season;
  return { season, created: true, justAnnounced: true };
}

/** r65：长名单公布时的新闻（第 44 周；只发一条） */
export function publishAwardsLonglistNews(s: GameState, season: AwardsSeason): void {
  const longlists = season.longlists ?? [];
  if (!longlists.length) return;
  const playerLong = longlists.reduce((t, l) => t + l.nominees.filter((n) => n.isPlayer).length, 0);
  const grammy = longlists.filter((l) => l.body === 'grammy');
  const leadLines = grammy.slice(0, 4).map((l) => `${l.category}长名单 #1：${l.nominees[0]?.name ?? '—'}`).join('；');
  news(s, `📜 ${season.year} 颁奖季长名单公布：ATRL Grammys 式两阶段投票开启${playerLong ? `，旗下 ${playerLong} 项进入长名单` : '，旗下无人进入长名单'}`,
    playerLong ? 'good' : 'info',
    `${leadLines}。格莱美等颁奖礼先公布每类最多 10 位的长名单（合格参评不足 5 件/位仍空缺），会员将在长名单中投票选出最终 5 位提名（格莱美四大通类自 2019 年第 61 届起为 8 位）；提名将于第 49 周公布，年末终审颁奖。`,
    'player', '📜');
}

/** 提名公布时的新闻（只发一条，不刷屏；含遗珠） */
export function publishAwardsSeasonNews(s: GameState, season: AwardsSeason): void {
  const nomCount = season.nominations.length;
  const skippedCount = season.skipped.length;
  if (nomCount === 0 && skippedCount === 0) return;
  const playerNoms: string[] = [];
  for (const nom of season.nominations) {
    for (const n of nom.nominees) {
      if (n.isPlayer) playerNoms.push(`${nom.bodyName}「${nom.category}」${n.name}${nom.nomineeKind === 'artist' ? '' : `（${n.artistName}）`}`);
    }
  }
  const first = season.nominations[0];
  const snubTxt = (season.snubs ?? []).slice(0, 3).join('；');
  const headline = `📜 ${season.year} 颁奖季提名公布：${nomCount} 个奖项入围名单出炉${playerNoms.length ? `，旗下获 ${playerNoms.length} 项提名` : '，旗下本届无缘提名'}`;
  const body = `${first ? `长名单投票结束，${first.bodyName}「${first.category}」第一轮领跑者：${first.nominees[0]?.name}。` : ''}${skippedCount ? `另有 ${skippedCount} 个类别因合格参评不足 ${MIN_CANDIDATES} 件/位而空缺。` : ''}${snubTxt ? `本届最大遗珠（长名单高排位却未获提名）：${snubTxt}。` : ''}${playerNoms.length ? `你的厂牌提名：${playerNoms.slice(0, 8).join('；')}${playerNoms.length > 8 ? ' 等' : ''}。` : '明年想进提名，先把作品口碑、榜单成绩或粉丝热度做起来。'} 终审投票即日开启，年末颁奖礼揭晓。`;
  news(s, headline, playerNoms.length ? 'good' : 'info', body, 'player', '📜');
}

const SHOW_VENUES: Record<'grammy' | 'vma' | 'ama', string[]> = {
  grammy: ['洛杉矶 Crypto.com 竞技场', '纽约麦迪逊广场花园', '洛杉矶斯台普斯中心', '拉斯维加斯 MGM 大花园竞技场', '洛杉矶神殿礼堂'],
  vma: ['纽约布鲁克林巴克莱中心', '洛杉矶论坛体育馆', '纽瓦克保德信中心', '纽约无线电城音乐厅', '迈阿密卡塞亚中心'],
  ama: ['洛杉矶微软剧院', '洛杉矶诺基亚剧院', '拉斯维加斯米高梅大花园竞技场', '洛杉矶杜比剧院'],
};
const SHOW_HOSTS: Record<'grammy' | 'vma' | 'ama', string[]> = {
  grammy: ['深夜秀主持人', '喜剧演员出身的金牌司仪', '格莱美常驻主持', '艾美奖得主主持人'],
  vma: ['流行天后主持', '喜剧明星 MC', '说唱顶流主持', '当红女演员主持'],
  ama: ['脱口秀名嘴', '乡村音乐主持人', '全能综艺主持', '资深音乐节目主持'],
};
const SHOW_PRESENTERS = ['上届年度专辑得主', '奥斯卡影后', '传奇制作人', '当红流行偶像', '摇滚名人堂成员', '百老汇明星', '格莱美常客', '新晋超模'];
const BODY_NAME: Record<'grammy' | 'vma' | 'ama', string> = { grammy: '格莱美大奖', vma: 'MTV 音乐录影带大奖 (VMA)', ama: '全美音乐奖 (AMA)' };
const CATEGORY_ORDER: Record<string, number> = {
  '最佳流派艺人': 1, '最佳新人': 2, '年度歌曲': 3, '年度制作': 4, '年度专辑': 5,
  '最受欢迎单曲': 2, '最受欢迎专辑': 3, '年度艺人': 4, '年度音乐录影带': 5,
};

function ceremonyMeta(body: 'grammy' | 'vma' | 'ama', year: number, seed: number) {
  const h = hashSeed(`${body}|${year}|${seed}`);
  const venues = SHOW_VENUES[body], hosts = SHOW_HOSTS[body];
  return {
    venue: venues[h % venues.length],
    host: hosts[(h >>> 4) % hosts.length],
    presenter: SHOW_PRESENTERS[(h >>> 8) % SHOW_PRESENTERS.length],
  };
}

export function awardsEditionLabel(body: 'grammy' | 'vma' | 'ama', year: number): string {
  if (body === 'grammy') return `第 ${Math.max(1, year - GRAMMY_FROM + 1)} 届格莱美大奖`;
  if (body === 'vma') return `第 ${Math.max(1, year - VMA_FROM + 1)} 届 MTV 音乐录影带大奖`;
  return `第 ${Math.max(1, year - AMA_FROM + 1)} 届全美音乐奖`;
}

/** 年度终审：从同一份提名名单中投票选出赢家（可能爆冷） */
export function finalizeAwardsSeason(s: GameState, year: number): { shows: AwardResult[]; skipped: { bodyName: string; category: string; reason: string }[]; season: AwardsSeason } {
  let season = s.awardsSeason && s.awardsSeason.year === year ? s.awardsSeason : undefined;
  if (!season) season = createAwardsSeason(s, year);
  const rng = makeRng(hashSeed(`${s.seed}|${year}|final-vote`));
  const shows: AwardResult[] = [];
  let playerGrammyWins = 0; // r90：同届格莱美「分票 / 审美疲劳」——已拿奖的旗下提名者后续类别加成递减
  const isPushedNominee = (n: AwardNominee): boolean => {
    if (!n.isPlayer) return false;
    if (n.releaseId) { const r = s.releases.find((x) => x.id === n.releaseId); return !!r && r.awardsPushYear === year; }
    if (n.artistId) return s.releases.some((r) => r.artistId === n.artistId && r.awardsPushYear === year);
    return false;
  };
  for (const nom of season.nominations) {
    const body = nom.body;
    const meta = ceremonyMeta(body, year, s.seed);
    const finals = nom.nominees.map((n, idx) => {
      const seed = n.seedScore ?? 50;
      const fan = clamp(n.fanScore ?? 55, 0, 100);
      const acclaim = n.acclaim ?? 60;
      let score: number;
      if (body === 'grammy') {
        // r83 / r90：格莱美更苛刻——学院口碑权重提高、公关只对真正公关过的那首歌/那位艺人且大幅减弱、终审波动加大；
        // 同一届已获奖的旗下提名者后续类别受「分票 / 疲劳」扣分，避免一家横扫全部通类；商业人气不能单独保送获奖。
        const campaignBoost = isPushedNominee(n) ? 0.8 : 0;
        const sweepFatigue = n.isPlayer ? Math.min(4.5, playerGrammyWins * 1.4) : 0;
        score = seed * 0.60 + acclaim * 0.40 + campaignBoost - sweepFatigue + rng.gauss() * 2.8;
      } else {
        score = seed * 0.78 + fan * 0.22 + rng.range(-1.4, 1.4);
      }
      return { n, idx, score };
    }).sort((a, b) => b.score - a.score);
    const win = finals[0], run = finals[1];
    if (body === 'grammy' && win.n.isPlayer) playerGrammyWins += 1;
    const seedLeader = nom.nominees[0];
    const winCand = s.releases.find((r) => r.id === win.n.releaseId);
    const isUpset = win.n !== seedLeader && win.idx > 0;
    const detailParts = [
      `${body === 'grammy' ? '学院终审' : body === 'vma' ? '粉丝投票' : '商业人气'} ${win.score.toFixed(1)} 分`,
      `第一轮领跑者：${seedLeader?.name ?? '—'}`,
    ];
    if (isUpset) detailParts.push('爆冷夺冠');
    if (winCand?.awardsPushYear === year) detailParts.push('格莱美公关奏效');
    const order = CATEGORY_ORDER[nom.category] ?? (body === 'grammy' ? 2 : body === 'vma' ? 3 : 1);
    shows.push({
      id: `aw_${body}_${nom.nomineeKind}_${nom.category}_${year}`,
      body, bodyName: BODY_NAME[body], category: nom.category, winnerKind: nom.winnerKind,
      winnerName: win.n.name, artistName: win.n.artistName, labelId: win.n.labelId ?? (win.n.isPlayer ? 'PLAYER' : 'RIVAL'), labelName: win.n.labelName ?? '独立厂牌',
      isPlayer: win.n.isPlayer, releaseId: win.n.releaseId, artistId: win.n.artistId,
      detail: detailParts.join(' · '), nominees: nom.nominees,
      isUpset, seedLeader: seedLeader?.name, winnerScore: Math.round(win.score * 10) / 10,
      runnerUpName: run?.n.name, voteMargin: Math.round((win.score - (run?.score ?? win.score)) * 10) / 10,
      ceremonyOrder: order, presenter: meta.presenter, venue: meta.venue, host: meta.host,
    });
  }
  const bodyRank = { grammy: 0, vma: 1, ama: 2 };
  shows.sort((a, b) => bodyRank[a.body] - bodyRank[b.body] || (a.ceremonyOrder ?? 0) - (b.ceremonyOrder ?? 0));
  return { shows, skipped: season.skipped ?? [], season };
}
