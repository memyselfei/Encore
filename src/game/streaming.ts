/* r70：流媒体发现、歌单推荐与平台分账规则（纯函数单一事实来源）。
 * 真实行业时间线（年份粒度，与 r67 RIAA 一致不做同年月日切换）：
 *  - 2013：流媒体开始计入 Hot 100；平台歌单由编辑 / 电台内部排定。
 *  - 2015：Spotify Discover Weekly 上线（每周一根据收听习惯个性推荐）。
 *  - 2016：Release Radar（每周五关注艺人的新作）与 Daily Mix 上线。
 *  - 2017：Spotify for Artists 开放编辑歌单投稿：发行前至少 7 天、每张作品仅投一次、免费、投稿即进关注者 Release Radar。
 *  - 2021：Discovery Mode 上线（Radio/Autoplay/Mixes 算法加权，无预付，对推荐语境产生的录音版税抽 30% 佣金）；
 *          SoundCloud Fan-Powered Royalties（2021-04-01，按听众实际收听分配，而非全平台播放量均分）。
 *  - 2023：Deezer × UMG 宣布 artist-centric 模式（2023-09；法国 Q4 2023、2024 扩市）：月播放 ≥1,000 且独立听众 ≥500 的专业艺人双倍加权，
 *          主动搜索 / 收藏 / 点播再双倍加权，非艺人噪音内容去变现（约 7% 流量识别为欺诈）。游戏化为 2023 起流媒体分账系数。
 *  - 2024：Spotify 1,000 流年门槛（发行版税；前 12 个月不足 1,000 流的曲目不产生录音版税，出版版税不受影响）；
 *          人工刷流处罚：刷流不计版税 / 不计榜单 / 不影响推荐；情节严重每首每月 €10 罚金（约 $10–11），并可移出编辑歌单。
 *  - 2025–2026：AI 生成垃圾曲目泛滥——Spotify 一年移除 7,500 万+ 垃圾曲目、2026 年再把 5,000 万+ 移出推荐；
 *          AI Credits（2026-04）、Verified by Spotify（2026-04-30）、AI Persona 标记（2026-08）；疑似 AI 曲目掉到 1,000 流门槛以下的概率高 10 倍。
 */
import type { Artist, EditorialTier, GenreId, Project, Release, ReleaseDiscovery } from './types';
import { clamp, type Rng } from './rng';

export const DISCOVER_WEEKLY_FROM_YEAR = 2015;
export const RELEASE_RADAR_FROM_YEAR = 2016;
export const EDITORIAL_PITCH_FROM_YEAR = 2017;
export const DISCOVERY_MODE_FROM_YEAR = 2021;
export const FAN_POWERED_FROM_YEAR = 2021;
export const ARTIST_CENTRIC_FROM_YEAR = 2023;
export const STREAM_MONETIZATION_FROM_YEAR = 2024;
export const AI_CRACKDOWN_FROM_YEAR = 2025;
export const DISCOVERY_MODE_COMMISSION = 0.30;
export const STREAM_MONETIZATION_MIN_STREAMS = 1000;
export const ARTIST_CENTRIC_MIN_STREAMS_MONTH = 1000;
export const ARTIST_CENTRIC_MIN_LISTENERS = 500;
export const FRAUD_FEE_USD = 10;            // €10/首/月（2020 美元基准约 $10，实际约 $10–11）
export const FRAUD_EDITORIAL_BAN_WEEKS = 26;
export const PITCH_MIN_DAYS = 7;
export const SAVE_RATE_DISCOVER_THRESHOLD = 0.12;

/* ---------------------------------- 编辑歌单档位 ---------------------------------- */

export interface EditorialTierDef {
  id: EditorialTier;
  name: string;
  icon: string;
  label: string;
  lifespanWeeks: number;
  peakBoost: number;
  desc: string;
}

export const EDITORIAL_TIER_DEFS: Record<EditorialTier, EditorialTierDef> = {
  flagship: {
    id: 'flagship', name: '旗舰热单歌单', icon: '🔥', label: "Today's Top Hits 级旗舰热单歌单",
    lifespanWeeks: 10, peakBoost: 0.26,
    desc: "Today's Top Hits 级全球旗舰热单歌单：首周流媒体 +26% 起，约 10 周缓慢衰减；极少给尚未证明过商业潜力的作品（需高评估分 + 足够名气）。",
  },
  new_music_friday: {
    id: 'new_music_friday', name: '新歌速递', icon: '🌟', label: 'New Music Friday 新歌速递',
    lifespanWeeks: 4, peakBoost: 0.30,
    desc: 'New Music Friday 级新歌速递：发行首周流媒体 +30% 起，4 周内快速衰减，是首周冲榜与空降的利器。',
  },
  genre: {
    id: 'genre', name: '流派旗舰歌单', icon: '🎯', label: '流派旗舰歌单',
    lifespanWeeks: 6, peakBoost: 0.16,
    desc: '流派旗舰歌单（RapCaviar / Viva Latino / Hot Country / Rock This 级）：对口听众集中，首周 +16% 起、约 6 周。',
  },
  mood: {
    id: 'mood', name: '场景 / 心情歌单', icon: '🌙', label: '场景 / 心情歌单',
    lifespanWeeks: 8, peakBoost: 0.08,
    desc: '场景与心情歌单（Chill Hits / 深夜耳机 / 通勤路上级）：首周 +8% 起、约 8 周，长尾稳定但爆发有限。',
  },
  none: {
    id: 'none', name: '未入选', icon: '—', label: '未入选编辑歌单',
    lifespanWeeks: 0, peakBoost: 0,
    desc: '编辑未选中；仍可靠 Release Radar、Discover Weekly 等算法推荐与粉丝传播自然发酵。',
  },
};

export function editorialTierDef(tier: EditorialTier | undefined | null): EditorialTierDef {
  return EDITORIAL_TIER_DEFS[tier ?? 'none'] ?? EDITORIAL_TIER_DEFS.none;
}

const GENRE_PLAYLISTS: Record<GenreId, string> = {
  pop: 'Pop Rising 流行新声', rock: 'Rock This 摇滚现场', soul: 'Soultronic 灵魂电波', country: 'Hot Country 乡村热单',
  folk: 'Fresh Folk 民谣新声', jazz: 'Jazz Vibes 爵士夜色', disco: 'Disco Fever 迪斯科狂热', funk: 'Funk Drive 放克律动',
  punk: 'All New Punk 朋克新声', metal: 'Metal Essentials 金属精选', hiphop: 'RapCaviar 说唱旗舰', trap: 'RapCaviar 说唱旗舰',
  rnb: "Feelin' Good R&B 精选", edm: 'Dance Rising 电音新声', synthpop: 'Synth Pop 合成器流行', grunge: '90s Grunge 垃圾摇滚',
  reggae: 'Reggae Now 雷鬼新声', latin: 'Viva Latino 拉丁热单', reggaeton: 'Viva Latino 拉丁热单', blues: 'Blues Drive 蓝调公路',
  gospel: 'Gospel Flow 福音新声', classical: 'Classical Now 古典新声', swing: 'Swing Time 摇摆年代', rockabilly: 'Rockabilly Classics 复古摇滚',
  altrock: 'Alternative Hits 另类热单', indie: 'Indie Bloom 独立新声', emo: 'Emo Forever 情绪摇滚', bluegrass: 'Bluegrass Junction 蓝草小站',
  americana: 'Americana Roads 美式根源', smoothjazz: 'Smooth Jazz Café 深夜爵士', house: 'House Werk 浩室舞池', kpop: 'K-Pop Rising 韩流新声',
  jpop: 'J-Pop Now 日系新声', citypop: 'City Pop 都市夜行',
  // r1022 子流派歌单
  dancepop: 'Dance Pop Hits 舞曲流行', teenpop: 'Teen Pop Throwbacks 青春流行', electropop: 'Electropop Now 电子流行',
  poprock: 'Pop Rock Radio 流行摇滚', adultpop: 'Adult Pop Ballads 成人抒情', altpop: 'Alt-Pop Rising 另类流行',
  classicrock: 'Classic Rock Essentials 经典摇滚', hardrock: 'Hard Rock Drive 硬摇滚', glammetal: '80s Hair Metal 华丽金属',
  poppunk: 'Pop Punk Forever 流行朋克', postgrunge: 'Post-Grunge Radio 后垃圾摇滚',
  contemporaryrnb: "Contemporary R&B Now 当代 R&B", newjackswing: 'New Jack Swing 90s 新杰克摇摆', neosoul: 'Neo Soul Cafe 新灵魂乐', altrnb: 'Alt-R&B After Dark 另类 R&B',
  boombap: 'Boom Bap Classics 老派说唱', gangstarap: 'Gangsta Rap West Coast 匪帮说唱', crunk: 'Crunk Club 旷克说唱', drill: 'Drill UK/USA 钻头说唱', poprap: 'Pop Rap Hits 流行说唱',
  classiccountry: 'Classic Country Roads 传统乡村', neotraditional: '90s Country 新传统乡村', brocountry: 'Bro-Country Party 哥们乡村', outlawcountry: 'Outlaw Country 亡命乡村', countrypop: 'Country Pop Hits 乡村流行',
  latinpop: 'Latin Pop Hits 拉丁流行', eurodance: '90s Eurodance 欧陆舞曲', trance: 'Trance Classics 迷幻舞曲', dubstep: 'Dubstep Drops 回响贝斯', tropicalhouse: 'Tropical House Summer 热带浩室',
};

const MOOD_PLAYLISTS = ['Chill Hits 轻松一下', 'Late Night Vibes 深夜耳机', 'Songs to Sing in the Shower 浴室金曲', 'Commuters 通勤路上', 'Feel Good Friday 周五好心情'];

/** 按档位与流派返回歌单名（none 返回空串） */
export function editorialPlaylistFor(tier: EditorialTier, genre: GenreId): string {
  if (tier === 'none') return '';
  if (tier === 'flagship') return "Today's Top Hits 级旗舰热单歌单";
  if (tier === 'new_music_friday') return 'New Music Friday 新歌速递（全球 / 美国）';
  if (tier === 'genre') return GENRE_PLAYLISTS[genre] ?? '流派旗舰歌单';
  let h = 0;
  for (let i = 0; i < genre.length; i++) h = (h + genre.charCodeAt(i)) % 997;
  return MOOD_PLAYLISTS[h % MOOD_PLAYLISTS.length];
}

/* ---------------------------------- 投稿评估 ---------------------------------- */

export interface PitchInputs {
  year: number;
  quality: number;
  hook: number;
  genreFit: number;       // genreFit(): 0.62（冷门）–1.15（当红）
  fame: number;           // 0–100
  buzz: number;           // 0–100
  fans: number;
  diehardRatio: number;   // 死忠 / 总粉丝 0–1
  playlistDeal: boolean;  // 是否签了主流 DSP 推荐位协议（channelDeals.platform === 'playlist'）
  priorEditorialHits: number; // 同艺人此前入选编辑歌单的作品数
}

/** 编辑歌单综合评估分（0–100）：质量/抓耳为主，其次名气、流派语境、粉丝盘与编辑关系 */
export function editorialPitchScore(c: PitchInputs): number {
  const quality = clamp(Number.isFinite(c.quality) ? c.quality : 60, 0, 100);
  const hook = clamp(Number.isFinite(c.hook) ? c.hook : 60, 0, 100);
  const fame = clamp(Number.isFinite(c.fame) ? c.fame : 0, 0, 100);
  const buzz = clamp(Number.isFinite(c.buzz) ? c.buzz : 0, 0, 100);
  const fansScore = clamp(Math.log10(Math.max(1000, Number.isFinite(c.fans) ? c.fans : 1000)) / 7 * 100, 0, 100);
  const diehardScore = clamp((Number.isFinite(c.diehardRatio) ? c.diehardRatio : 0.2) * 120, 0, 100);
  const genreScore = clamp((clamp(Number.isFinite(c.genreFit) ? c.genreFit : 0.9, 0.62, 1.15) - 0.62) / (1.15 - 0.62), 0, 1) * 100;
  const relation = clamp((c.playlistDeal ? 70 : 30) + Math.max(0, c.priorEditorialHits) * 10, 0, 100);
  const raw = 0.30 * quality + 0.26 * hook + 0.12 * fame + 0.07 * buzz + 0.06 * fansScore + 0.05 * diehardScore + 0.08 * genreScore + 0.06 * relation;
  return clamp(Math.round(raw * 10) / 10, 0, 100);
}

export interface EditorialTierChances {
  flagship: number;
  new_music_friday: number;
  genre: number;
  mood: number;
  none: number;
}

/** 各档位入选概率（合计 ≤ 0.90，至少 10% 未入选；名气决定旗舰/新歌速递门槛） */
export function editorialTierChances(score: number, fame: number): EditorialTierChances {
  const s = clamp(Number.isFinite(score) ? score : 0, 0, 100);
  const f = clamp(Number.isFinite(fame) ? fame : 0, 0, 100);
  const fameF = clamp((f - 35) / 45, 0, 1);
  let flagship = clamp(Math.pow(Math.max(0, s - 82) / 18, 2) * 0.10, 0, 0.10) * fameF;
  let newMusicFriday = clamp((s - 62) / 100 * 0.85, 0, 0.30) * (0.45 + 0.55 * fameF);
  let genre = clamp((s - 42) / 100 * 0.80, 0.015, 0.46);
  let mood = clamp(0.20 + (s - 60) / 400, 0.06, 0.24);
  const total = flagship + newMusicFriday + genre + mood;
  const scale = total > 0.90 ? 0.90 / total : 1;
  flagship *= scale; newMusicFriday *= scale; genre *= scale; mood *= scale;
  const none = Math.max(0.1, 1 - (flagship + newMusicFriday + genre + mood));
  return { flagship, new_music_friday: newMusicFriday, genre, mood, none };
}

export function editorialStrength(score: number): number {
  const s = clamp(Number.isFinite(score) ? score : 0, 0, 100);
  return clamp(0.55 + (s - 60) * 0.012, 0.45, 1);
}

export function rollEditorialPitch(score: number, fame: number, rng: Rng): EditorialTier {
  const c = editorialTierChances(score, fame);
  const r = rng.range(0, 1);
  if (r < c.flagship) return 'flagship';
  if (r < c.flagship + c.new_music_friday) return 'new_music_friday';
  if (r < c.flagship + c.new_music_friday + c.genre) return 'genre';
  if (r < c.flagship + c.new_music_friday + c.genre + c.mood) return 'mood';
  return 'none';
}

/** 取作品用于投稿评估的质量 / 抓耳（单曲取该曲目；专辑取曲目均值）；缺少曲目返回 null */
export function releaseSongStats(proj: Pick<Project, 'tracks'> | undefined | null, rel: Pick<Release, 'kind' | 'trackIds'>): { quality: number; hook: number } | null {
  if (!proj || !Array.isArray(proj.tracks) || proj.tracks.length === 0) return null;
  if (rel.kind === 'single') {
    const t = proj.tracks.find((x) => x.id === rel.trackIds?.[0]) ?? proj.tracks[0];
    if (!t) return null;
    return { quality: clamp(t.quality ?? 60, 0, 100), hook: clamp(t.hook ?? 60, 0, 100) };
  }
  const sq = proj.tracks.reduce((s, t) => s + (t.quality ?? 60), 0);
  const sh = proj.tracks.reduce((s, t) => s + (t.hook ?? 60), 0);
  return { quality: clamp(sq / proj.tracks.length, 0, 100), hook: clamp(sh / proj.tracks.length, 0, 100) };
}

/** 编辑歌单投稿是否开放（不含状态检查的静态门槛）：返回 null 表示可投，否则为拦截原因 */
export function editorialPitchBlocker(rel: Release, year: number, absWeek: number): string | null {
  if (year < EDITORIAL_PITCH_FROM_YEAR) return `编辑歌单投稿（Spotify for Artists 式）要到 ${EDITORIAL_PITCH_FROM_YEAR} 年才开放；此前歌单由编辑 / 电台内部排定`;
  if (rel.compilation || rel.category === 'dvd' || rel.editionType) return '精选集 / 厂牌合集 / 影像作品 / 特别版本不参与编辑歌单投稿';
  const disc = rel.discovery;
  if (disc?.pitchedAbsWeek != null) return '每张作品只能投稿一次：本作已经投过稿了';
  if (rel.launched) return '作品已上线：编辑歌单投稿必须在发行前提交（上线后不可再投）';
  const launchAbs = rel.scheduledLaunchAbsWeek ?? rel.releaseAbsWeek;
  if (launchAbs - absWeek < 1) return `距正式发行不足 ${PITCH_MIN_DAYS} 天（本周发行）：投稿须至少提前 ${PITCH_MIN_DAYS} 天`;
  if ((disc?.editorialBanUntilAbsWeek ?? 0) > absWeek) return `平台编辑歌单处罚中：还需 ${disc!.editorialBanUntilAbsWeek! - absWeek} 周才能再投稿`;
  return null;
}

/** 投稿时间是否满足「发行前至少 7 天」（按周粒度：至少提前 1 周） */
export function pitchTimingOk(launchAbsWeek: number, currentAbsWeek: number): boolean {
  return launchAbsWeek - currentAbsWeek >= 1;
}

/* ---------------------------------- 算法推荐与每周加成 ---------------------------------- */

/** 收藏率（0.02–0.42）：质量与抓耳决定听众是否收藏/反复听，直接影响 Discover Weekly 等算法推荐 */
export function estimateSaveRate(quality: number, hook: number): number {
  const q = Number.isFinite(quality) ? quality : 60;
  const h = Number.isFinite(hook) ? hook : 60;
  return clamp(0.04 + (0.52 * q + 0.48 * h - 52) / 95, 0.02, 0.42);
}

/** 编辑歌单当周加成（相对基础流媒体的百分比增量 0–0.30）：按档位生命周期线性衰减 */
export function editorialWeekBoost(tier: EditorialTier | undefined | null, wk: number, strength: number | undefined): number {
  if (!tier || tier === 'none' || !Number.isFinite(wk) || wk < 0) return 0;
  const def = EDITORIAL_TIER_DEFS[tier];
  if (!def || def.lifespanWeeks <= 0 || wk >= def.lifespanWeeks) return 0;
  const s = clamp(Number.isFinite(strength as number) ? (strength as number) : 0.7, 0.3, 1);
  return def.peakBoost * s * (1 - wk / (def.lifespanWeeks + 1));
}

export function editorialWeeksLeft(tier: EditorialTier | undefined | null, wk: number): number {
  if (!tier || tier === 'none') return 0;
  const def = EDITORIAL_TIER_DEFS[tier];
  return Math.max(0, def.lifespanWeeks - Math.max(0, wk));
}

export interface DiscoveryWeekInput {
  year: number;
  wk: number;                 // 发行周 = 0
  kind: 'single' | 'album';
  quality: number;
  hook: number;
  fans: number;
  diehardRatio: number;
  streaming: boolean;
  discovery?: ReleaseDiscovery;
  launched?: boolean;
}

export interface DiscoveryWeekBoost {
  editorial: number;
  radar: number;
  discoverWeekly: number;
  dailyMix: number;
  discoveryMode: number;
  ferment: number; // r71：流媒体发酵加成（0–16%）
  upliftShare: number;
  total: number;
  saveRate: number;
}

export function weekDiscoveryBoost(i: DiscoveryWeekInput): DiscoveryWeekBoost {
  const saveRate = estimateSaveRate(i.quality, i.hook);
  const out: DiscoveryWeekBoost = { editorial: 0, radar: 0, discoverWeekly: 0, dailyMix: 0, discoveryMode: 0, ferment: 0, upliftShare: 0, total: 0, saveRate };
  if (!i.streaming || i.year < 2013 || !Number.isFinite(i.wk) || i.wk < 0) return out;
  const d = i.discovery;
  const albumScale = i.kind === 'album' ? 0.7 : 1;
  const fermentVal = clamp(Number.isFinite(d?.ferment) ? (d!.ferment as number) : 0, 0, 100);
  // 编辑歌单（2017+ 需投稿入选）
  if (i.year >= EDITORIAL_PITCH_FROM_YEAR && d && d.pitchedAbsWeek != null && d.tier && d.tier !== 'none') {
    out.editorial = editorialWeekBoost(d.tier, i.wk, d.strength) * albumScale;
  }
  // Release Radar（2016+）：发行前 ≥7 天投稿 → 锁定关注者 Release Radar；未投稿只有很小的自然关注者触达
  if (i.year >= RELEASE_RADAR_FROM_YEAR && i.wk < 4) {
    const fanF = clamp(Math.log10(Math.max(1000, Number.isFinite(i.fans) ? i.fans : 1000)) / 6.5, 0.35, 1.25);
    const earlyPitch = !!(d && d.pitchedAbsWeek != null && d.pitchEarly !== false);
    out.radar = (earlyPitch ? 0.09 : 0.035) * fanF * (1 - i.wk / 5) * albumScale;
  }
  // Discover Weekly（2015+）：第 2–9 周按收藏率 / 完播驱动；收藏率低于阈值不触发
  // r71：流媒体发酵 ≥40 延长至 12 周、≥70 延长至 16 周；发酵 ≥50 时收藏率门槛降至 10%
  const discoverMaxWk = fermentVal >= 70 ? 16 : fermentVal >= 40 ? 12 : 8;
  const discoverThreshold = fermentVal >= 50 ? 0.10 : SAVE_RATE_DISCOVER_THRESHOLD;
  if (i.year >= DISCOVER_WEEKLY_FROM_YEAR && i.wk >= 1 && i.wk <= discoverMaxWk && saveRate >= discoverThreshold) {
    out.discoverWeekly = saveRate * 0.34 * (1 - (i.wk - 1) / (discoverMaxWk + 1));
  }
  // Daily Mix / Radio 长尾（2016+）：第 4–27 周缓慢释放；高发酵延长至 32/40 周
  const dailyMaxWk = fermentVal >= 70 ? 40 : fermentVal >= 40 ? 32 : 26;
  if (i.year >= RELEASE_RADAR_FROM_YEAR && i.wk >= 3 && i.wk <= dailyMaxWk) {
    out.dailyMix = (0.012 + saveRate * 0.10) * (1 - (i.wk - 3) / dailyMaxWk) * albumScale;
  }
  // Discovery Mode（2021+，主动开启）：Radio / Autoplay / Mixes 推荐语境带来的额外播放
  if (i.year >= DISCOVERY_MODE_FROM_YEAR && d?.discoveryMode && i.wk <= 52 && i.launched !== false) {
    out.upliftShare = clamp(0.05 + saveRate * 0.18 + (fermentVal / 100) * 0.02, 0.05, 0.12) * albumScale;
    out.discoveryMode = out.upliftShare;
  }
  // 流媒体发酵（r71）：收藏率 / 周环比 / 播放列表 / 短视频扩散累积出的算法长尾，额外 +0–16% 播放
  if (i.year >= DISCOVER_WEEKLY_FROM_YEAR) {
    out.ferment = (fermentVal / 100) * 0.16;
  }
  out.total = out.editorial + out.radar + out.discoverWeekly + out.dailyMix + out.discoveryMode + out.ferment;
  return out;
}

/* ---------------------------------- 平台分账 / 门槛 / 罚则 ---------------------------------- */

/**
 * Discovery Mode 净收入系数：平台仅对推荐语境（Radio/Autoplay/Mixes）产生的播放抽 30% 录音版税佣金。
 * 设基础播放为 S、额外推荐播放为 u·S，则总播放 (1+u)·S；总流媒体收入中推荐语境占 u/(1+u)，
 * 扣除 30% 佣金后净系数 = 1 - 0.30 × u/(1+u)。
 */
export function discoveryModeNetMult(upliftShare: number): number {
  const u = clamp(Number.isFinite(upliftShare) ? upliftShare : 0, 0, 0.5);
  if (u <= 0) return 1;
  return 1 - DISCOVERY_MODE_COMMISSION * (u / (1 + u));
}

/** Spotify 1,000 流年门槛（2024 起）：过去 12 个月不足 1,000 流的曲目不产生录音版税（出版版税不受影响） */
export function streamMonetizationEligible(trailing12mStreams: number, year: number): boolean {
  if (year < STREAM_MONETIZATION_FROM_YEAR) return true;
  const n = Number.isFinite(trailing12mStreams) ? Math.max(0, trailing12mStreams) : 0;
  return n >= STREAM_MONETIZATION_MIN_STREAMS;
}

export function monetizableStreamRevenue(grossRevenue: number, trailing12mStreams: number, year: number): number {
  if (!Number.isFinite(grossRevenue) || grossRevenue <= 0) return 0;
  return streamMonetizationEligible(trailing12mStreams, year) ? grossRevenue : 0;
}

/**
 * Deezer 式 artist-centric 分账系数（2023 起）：
 *  - 专业艺人（月播放 ≥1,000 且月独立听众 ≥500）×1.06；
 *  - 听众主动搜索 / 收藏 / 主动点播（activeEngagement ≥0.5）再 +0.04 → ×1.10；
 *  - 未达标的业余 / 噪音内容被压到 ×0.94（池子向专业艺人倾斜）。
 */
export function artistCentricPayoutMult(year: number, monthlyStreams: number, monthlyUniqueListeners: number, activeEngagement: number): number {
  if (year < ARTIST_CENTRIC_FROM_YEAR) return 1;
  const ms = Number.isFinite(monthlyStreams) ? monthlyStreams : 0;
  const ml = Number.isFinite(monthlyUniqueListeners) ? monthlyUniqueListeners : 0;
  const pro = ms >= ARTIST_CENTRIC_MIN_STREAMS_MONTH && ml >= ARTIST_CENTRIC_MIN_LISTENERS;
  if (!pro) return 0.94;
  const active = clamp(Number.isFinite(activeEngagement) ? activeEngagement : 0, 0, 1) >= 0.5;
  return active ? 1.10 : 1.06;
}

/** SoundCloud 式 Fan-Powered（2021 起，按听众实际收听分配）：死忠盘越厚越占优，普通流量略被均摊 */
export function fanPoweredPayoutMult(year: number, diehardRatio: number): number {
  if (year < FAN_POWERED_FROM_YEAR) return 1;
  const r = clamp(Number.isFinite(diehardRatio) ? diehardRatio : 0.2, 0, 1);
  return clamp(1 + (r - 0.22) * 0.18, 0.97, 1.05);
}

export interface FraudPolicy {
  active: boolean;
  feeUsd: number;
  banWeeks: number;
  detectBonus: number;
  note: string;
}

/** 人工刷流 / 机器人农场处罚规则：2024-04 起固定罚金 + 编辑歌单封禁；2025 起 AI 泛滥后再加严检测 */
export function fraudPolicyFor(year: number): FraudPolicy {
  if (year < 2024) {
    return {
      active: false, feeUsd: 0, banWeeks: 12, detectBonus: 0,
      note: '2023 年及以前：人工刷流主要靠平台 / 榜单事后清理（清除播放与口碑惩罚），尚无按曲固定罚金与 AI 大规模清库行动。',
    };
  }
  if (year === 2024) {
    return {
      active: true, feeUsd: FRAUD_FEE_USD, banWeeks: FRAUD_EDITORIAL_BAN_WEEKS, detectBonus: 0.05,
      note: '2024-04 起（Spotify）：人工刷流不计版税、不计榜单、不影响推荐；屡犯每首每月 €10 罚金（约 $10–11）并移出编辑歌单；1,000 流年门槛同步生效。',
    };
  }
  return {
    active: true, feeUsd: FRAUD_FEE_USD, banWeeks: FRAUD_EDITORIAL_BAN_WEEKS, detectBonus: 0.10,
    note: '2025–2026 AI 垃圾曲目泛滥：Spotify 一年移除 7,500 万+ 垃圾曲目、2026 年再把 5,000 万+ 移出推荐，疑似 AI 曲目掉到 1,000 流门槛以下的概率高 10 倍；人工刷流检测加严（+10pp），编辑歌单封禁 26 周。',
  };
}

export interface StreamRevenueInputs {
  year: number;
  grossRevenue: number;       // 已含编辑歌单 / 算法 / Discovery Mode 增量播放的总流媒体收入
  upliftShare?: number;       // Discovery Mode 增量播放占比
  trailingStreams: number;    // 近 12 个月 / 累计播放代理值（用于 1,000 流门槛）
  monthlyStreams: number;
  monthlyListeners: number;
  activeEngagement: number;   // 0–1（粉圈口碑 / 主动收听代理）
  diehardRatio: number;
}

export interface StreamRevenueAdjustment {
  revenue: number;
  dmMult: number;
  artistCentric: number;
  fanPowered: number;
  monetized: boolean;
}

/** 汇总流媒体收入调整：Discovery Mode 佣金 × artist-centric × fan-powered × 1,000 流门槛 */
export function adjustStreamRevenue(i: StreamRevenueInputs): StreamRevenueAdjustment {
  const dmMult = discoveryModeNetMult(i.upliftShare ?? 0);
  const artistCentric = artistCentricPayoutMult(i.year, i.monthlyStreams, i.monthlyListeners, i.activeEngagement);
  const fanPowered = fanPoweredPayoutMult(i.year, i.diehardRatio);
  const gross = Number.isFinite(i.grossRevenue) ? Math.max(0, i.grossRevenue) : 0;
  const monetized = streamMonetizationEligible(i.trailingStreams, i.year);
  const revenue = monetized ? gross * dmMult * artistCentric * fanPowered : 0;
  return { revenue, dmMult, artistCentric, fanPowered, monetized };
}

/** 估算艺人月独立听众（游戏代理）：粉丝盘与死忠盘加权 */
export function estimateMonthlyListeners(fans: number, diehardFans: number): number {
  const f = Number.isFinite(fans) ? Math.max(0, fans) : 0;
  const d = Number.isFinite(diehardFans) ? Math.max(0, diehardFans) : 0;
  return f * 0.12 + d * 0.3;
}

/** 主动收听代理（0–1）：粉圈口碑越高，越多人主动搜索 / 收藏 / 点播 */
export function activeEngagementOf(artist: Pick<Artist, 'fandomRep'> | undefined | null): number {
  return clamp(Number.isFinite(artist?.fandomRep as number) ? ((artist!.fandomRep as number) / 100) : 0.55, 0, 1);
}

/* ---------------------------------- UI / 说明辅助 ---------------------------------- */

export function discoveryRuleSummary(year: number): string[] {
  const lines: string[] = [];
  lines.push(`编辑歌单投稿：${year >= EDITORIAL_PITCH_FROM_YEAR ? '已开放（发行前 ≥7 天、每张作品仅 1 次、免费；按时投稿锁定关注者 Release Radar）' : `要到 ${EDITORIAL_PITCH_FROM_YEAR} 年才开放`}`);
  lines.push(`算法推荐：Discover Weekly ${year >= DISCOVER_WEEKLY_FROM_YEAR ? '已上线（2015+，收藏率驱动，第 2–9 周）' : `2015 年上线`}；Release Radar / Daily Mix ${year >= RELEASE_RADAR_FROM_YEAR ? '已上线（2016+）' : '2016 年上线'}`);
  lines.push(`Discovery Mode：${year >= DISCOVERY_MODE_FROM_YEAR ? '可用（2021+，30% 推荐语境录音版税佣金换 Radio/Autoplay/Mixes 加权）' : `要到 ${DISCOVERY_MODE_FROM_YEAR} 年才上线`}`);
  lines.push(`平台分账：${year >= ARTIST_CENTRIC_FROM_YEAR ? 'artist-centric 生效（专业艺人 ×1.06–1.10 / 未达标 ×0.94）' : 'artist-centric 2023 年起'}；${year >= FAN_POWERED_FROM_YEAR ? 'Fan-Powered 生效' : 'Fan-Powered 2021 年起'}；${year >= STREAM_MONETIZATION_FROM_YEAR ? '1,000 流年门槛 + 人工刷流 €10 罚金 / 26 周编辑歌单封禁生效' : '1,000 流年门槛 2024 年起'}`);
  return lines;
}
