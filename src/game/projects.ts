/* 音乐制作：制作人、录音棚、制作方式、企划创建与完成（曲目生成） */
import { Artist, GameState, GenreId, Producer, Project, ProjectApproach, ProjectType, Release, Track, VaultTrack } from './types';
import { Rng, clamp, round } from './rng';
import { dollarScale } from './eras';
import { availableGenres, GENRE_MAP, genreAvailable, genreFit } from './genres';
import { APPROACH_MAP, APPROACHES, STUDIO_TIERS, THEME_MAP, THEMES } from './content';
import { hasTrait } from './artists';
import { genAlbumTitle, genSongTitle, NameLang } from './names';
import { randomCover } from './avatar';

interface ProducerArchetype {
  title: string;
  skill: number;
  genres: GenreId[];
  feeMult: number;
  bio: string;
}

export const PRODUCER_ARCHETYPES: ProducerArchetype[] = [
  { title: '旋律大师', skill: 4, genres: ['pop', 'rnb', 'synthpop', 'disco'], feeMult: 1.15, bio: '手上出过十几首电台热单，最懂怎么把副歌打磨得让人过耳不忘。' },
  { title: '节奏鬼才', skill: 4, genres: ['funk', 'hiphop', 'rnb', 'disco'], feeMult: 1.1, bio: '鼓机与采样的大师，经他手的歌没有一首不让人想跟着点头。' },
  { title: '摇滚老炮', skill: 4, genres: ['rock', 'metal', 'punk', 'grunge'], feeMult: 1.05, bio: '在无数地下俱乐部与体育馆巡演里摸爬滚打出来的老牌制作人。' },
  { title: '舞池操盘手', skill: 4, genres: ['edm', 'disco', 'synthpop', 'funk'], feeMult: 1.1, bio: '从俱乐部 DJ 转型制作人，擅长把任何歌都变成舞池炸弹。' },
  { title: '乡村金耳朵', skill: 4, genres: ['country', 'folk', 'rock'], feeMult: 1.0, bio: '纳什维尔的金牌制作人，最会捕捉木吉他与嗓音里的故事感。' },
  { title: '灵魂调音师', skill: 4, genres: ['soul', 'rnb', 'jazz', 'funk'], feeMult: 1.05, bio: '擅长用人声和声与温暖的老式设备，让录音听起来有灵魂。' },
  { title: '学院派匠人', skill: 5, genres: ['jazz', 'folk', 'soul', 'rock'], feeMult: 1.45, bio: '拿过格莱美的学院派大师，挑剔、昂贵，但作品会替你说话。' },
  { title: '新锐鬼才', skill: 3, genres: ['hiphop', 'edm', 'synthpop', 'pop', 'latin'], feeMult: 0.85, bio: '卧室里做出一堆病毒热单的年轻人，脑子里全是别人想不到的点子。' },
  { title: '独立制作人', skill: 2, genres: ['rock', 'folk', 'punk', 'grunge', 'reggae', 'latin'], feeMult: 0.7, bio: '收费便宜、活儿踏实，适合预算紧张的新人。' },
  { title: '流行流水线高手', skill: 3, genres: ['pop', 'synthpop', 'latin', 'country'], feeMult: 0.95, bio: '深谙电台与短视频口味，出活快、商业嗅觉一流。' },
  { title: '雷鬼与拉丁行家', skill: 3, genres: ['reggae', 'latin', 'funk', 'disco'], feeMult: 0.9, bio: '在金斯敦与迈阿密两地录音棚混迹多年，律动是刻在骨子里的。' },
  { title: '实验噪音艺术家', skill: 4, genres: ['punk', 'metal', 'grunge', 'edm', 'jazz'], feeMult: 1.0, bio: '不按常理出牌的声音设计师，作品要么封神要么灾难。' },
];

const PRODUCER_FIRST = ['杰克', '马库斯', '里克', '诺曼', '乔治', '莫特', '昆西', '纳什', '迈尔斯', '维尼', '昆汀', '史蒂夫', '罗伊', '菲利普', '罗德尼'];
const PRODUCER_LAST = ['莫里森', '兰格', '鲁宾', '斯佩克特', '马丁', '戈芬', '琼斯', '布朗', '哈里森', '奥布莱恩', '霍兰', '罗斯', '多夫', '罗伯茨', '凯恩'];

export function makeProducers(s: GameState, rng: Rng): Producer[] {
  const list: Producer[] = [];
  const order = rng.shuffle(PRODUCER_ARCHETYPES);
  for (let i = 0; i < 16; i++) {
    const arch = order[i % order.length];
    const skill = clamp(arch.skill + (rng.chance(0.25) ? 1 : 0) - (rng.chance(0.2) ? 1 : 0), 1, 5);
    const first = rng.pick(PRODUCER_FIRST);
    const last = rng.pick(PRODUCER_LAST);
    // 让制作人姓名随年代略有个性（中文名 occassional）
    const name = rng.chance(0.22) ? `${rng.pick(['陈', '林', '周', '李', '高', '黄'])}${rng.pick(['志远', '一鸣', '家骏', '思聪', '以父', '子谦', '宗盛'])}` : `${first}·${last}`;
    list.push({
      id: `pd${s.seq++}`,
      name,
      title: arch.title,
      skill,
      genres: arch.genres,
      feeMult: round(arch.feeMult * rng.range(0.9, 1.15), 2),
      bio: arch.bio,
    });
  }
  return list;
}

export function producerMatch(producer: Producer, genre: GenreId): number {
  return producer.genres.includes(genre) ? 1 : 0;
}

export function producerFee(s: GameState, producer: Producer, type: ProjectType): number {
  const base = type === 'single' ? 2600 : type === 'ep' ? 6500 : 13000;
  const scale = dollarScale(s.date.year);
  return Math.round(base * producer.feeMult * (0.7 + producer.skill * 0.12) * scale / 100) * 100;
}

export function ghostWriterFee(s: GameState, type: ProjectType): number {
  const base = type === 'single' ? 1500 : type === 'ep' ? 3600 : 7000;
  return Math.round(base * dollarScale(s.date.year) / 100) * 100;
}

export function projectWeeks(type: ProjectType, approach: ProjectApproach, artist?: Pick<Artist, 'traits'>): number {
  const base = type === 'single' ? 2 : type === 'ep' ? 4 : 7;
  let w = base + APPROACH_MAP[approach].weekMod;
  if (artist && artist.traits.includes('perfectionist')) w += 1;
  return Math.max(1, w);
}

export function projectWeeklyCost(s: GameState, type: ProjectType, studioTier: number, producerSkill: number, approach: ProjectApproach): number {
  const base = type === 'single' ? 1400 : type === 'ep' ? 2600 : 4400;
  const studio = STUDIO_TIERS[studioTier] ?? STUDIO_TIERS[0];
  const app = APPROACH_MAP[approach] ?? APPROACH_MAP.standard;
  const scale = dollarScale(s.date.year);
  return Math.round(base * studio.costMult * app.costMod * (0.86 + producerSkill * 0.055) * scale / 50) * 50;
}

export function defaultTrackCount(type: ProjectType, rng?: Rng): number {
  const r = rng ?? { int: (a: number, b: number) => Math.floor((a + b) / 2) } as Rng;
  if (type === 'single') return 1;
  if (type === 'ep') return r.int(4, 6);
  return r.int(9, 12);
}

export function imprintMatch(s: GameState, artist: Artist): boolean {
  if (!artist.imprintId) return false;
  const imp = s.imprints.find((i) => i.id === artist.imprintId);
  if (!imp || imp.isMain) return false;
  return imp.specialties.includes(artist.genre);
}

export function imprintNameOf(s: GameState, artist: Artist): string {
  const imp = s.imprints.find((i) => i.id === artist.imprintId);
  return imp ? imp.name : s.label.name;
}

/** 依据流派与擅长维度推断职业定位标签 */
export function careerTitleFor(artist: Artist): string {
  const g = GENRE_MAP[artist.genre];
  const kind = artist.kind === 'band' ? '乐队' : '歌手';
  const s = artist.stats;
  const top = Math.max(s.vocal, s.writing, s.stage, s.charm);
  let second = '';
  if (top === s.writing) second = artist.kind === 'band' ? '创作核心' : '唱作人';
  else if (top === s.stage) second = artist.kind === 'band' ? '现场王牌' : '舞台王牌';
  else if (top === s.charm) second = artist.kind === 'band' ? '人气天团' : '偶像魅力';
  else second = artist.kind === 'band' ? '实力声线' : '实力唱将';
  const prefix = { pop: '流行', rock: '摇滚', soul: '灵魂乐', country: '乡村', folk: '民谣', jazz: '爵士', disco: '迪斯科', funk: '放克', punk: '朋克', metal: '金属', hiphop: '嘻哈', rnb: 'R&B', edm: '电子舞曲', synthpop: '合成器流行', grunge: '垃圾摇滚', reggae: '雷鬼', latin: '拉丁', blues: '布鲁斯', gospel: '福音', classical: '古典', swing: '摇摆大乐队', rockabilly: '洛卡比里', altrock: '另类摇滚', indie: '独立', emo: '情绪摇滚', bluegrass: '蓝草', americana: '美式民谣', smoothjazz: '顺畅爵士', house: '浩室', kpop: 'K-Pop', jpop: 'J-Pop', reggaeton: '雷鬼顿', citypop: '城市流行', trap: '陷阱说唱' }[artist.genre];
  void g;
  return `${prefix}${kind} · ${second}`;
}

export interface CreateProjectParams {
  artistId: string;
  type: ProjectType;
  title?: string;
  genre?: GenreId;
  theme: string;
  cover?: { palette: number; pattern: number; font: number; shape: number };
  producerId: string;
  studioTier: number;
  ghostWriter: boolean;
  approach: ProjectApproach;
  explicitPlan?: 'clean' | 'explicit' | 'both';
  trackCount?: number;
  autoRelease?: boolean;
  lang?: NameLang;
  variant?: 'live' | 'remix'; // 现场专辑 / 混音专辑（type 传 album）
  remixSourceReleaseIds?: string[]; // 混音专辑可选：指定取材的已发行作品
}

export interface RemixSourceTrack {
  releaseId: string; releaseTitle: string; releaseYear: number; trackId: string; title: string;
  quality: number; hook: number; genre: GenreId; durationSec: number;
}

/** 混音专辑的取材池：艺人所有已发行作品（专辑/EP/单曲）里的旧歌——混音专辑只重混旧作，不写新歌 */
export function remixSourcePool(s: GameState, artistId: string, releaseIds?: string[]): RemixSourceTrack[] {
  const out: RemixSourceTrack[] = [];
  const seen = new Set<string>();
  for (const rel of s.releases) {
    if (rel.artistId !== artistId || !rel.launched) continue;
    if (rel.category === 'dvd' || rel.category === 'remix' || rel.editionType || rel.compilation) continue;
    if (releaseIds && releaseIds.length > 0 && !releaseIds.includes(rel.id)) continue;
    const proj = s.projects.find((x) => x.id === rel.projectId);
    if (!proj) continue;
    for (const tid of rel.trackIds) {
      const t = proj.tracks.find((x) => x.id === tid);
      if (!t) continue;
      const key = `${rel.title}|${t.title}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ releaseId: rel.id, releaseTitle: rel.title, releaseYear: rel.releaseYear, trackId: t.id, title: t.title, quality: t.quality, hook: t.hook, genre: t.genre ?? proj.genre, durationSec: t.durationSec });
    }
  }
  return out.sort((a, b) => (b.hook * 0.55 + b.quality * 0.45) - (a.hook * 0.55 + a.quality * 0.45));
}

export function computeUpfrontCost(s: GameState, producer: Producer, type: ProjectType, ghost: boolean): number {
  return producerFee(s, producer, type) + (ghost ? ghostWriterFee(s, type) : 0);
}

export function createProject(s: GameState, rng: Rng, params: CreateProjectParams): { ok: boolean; error?: string; project?: Project } {
  const artist = s.artists.find((a) => a.id === params.artistId);
  if (!artist) return { ok: false, error: '找不到该艺人' };
  if (artist.contract.type === 'management') return { ok: false, error: '经纪约艺人没有唱片发行权，无法开启音乐企划。可先为其加签唱片约。' };
  if (s.projects.some((p) => p.artistId === artist.id && p.status === 'recording' && !p.paused)) {
    return { ok: false, error: '该艺人已有一个正在录制的企划，请先完成或暂停它。' };
  }
  const producer = s.producers.find((p) => p.id === params.producerId);
  if (!producer) return { ok: false, error: '找不到该制作人' };
  const theme = THEME_MAP[params.theme] ?? THEMES[0];
  const type = params.type;
  const variant = params.variant;
  if (variant === 'remix' && s.date.year < 1980) return { ok: false, error: '混音专辑（The Remixes）从 1980 年前后才开始出现，当前年份尚早。' };
  let remixPool: RemixSourceTrack[] = [];
  if (variant === 'remix') {
    remixPool = remixSourcePool(s, artist.id, params.remixSourceReleaseIds);
    if (remixPool.length < 5) return { ok: false, error: `混音专辑是把艺人已发行的旧歌拿来重混（不是写新歌）：至少需要 5 首已发行曲目，目前只有 ${remixPool.length} 首。先发行专辑或单曲再来做 Remix 吧。` };
  }
  if (variant === 'live') return { ok: false, error: '现场专辑必须在演唱会/巡演中录制：先在巡演里选定录制场，等该场演完后在巡演页制作现场专辑（或到日本企划/制作企划发行）。' };
  const genre = params.genre ?? artist.genre;
  const upfront = computeUpfrontCost(s, producer, type, params.ghostWriter);
  if (s.label.cash < upfront) return { ok: false, error: `现金不足：需要支付制作人/预付费 $${upfront.toLocaleString()}。` };
  s.label.cash -= upfront;
  s.label.totalCosts += upfront;

  const lang: NameLang = params.lang ?? (/[\u4e00-\u9fff]/.test(s.label.name) || rng.chance(0.12) ? 'zh' : 'en');
  const usedTitles = new Set<string>([...s.releases.map((r) => r.title), ...s.projects.map((p) => p.title)]);
  let title = params.title?.trim();
  if (!title) {
    if (variant === 'remix') title = `${genAlbumTitle(rng, { used: usedTitles, lang, artistName: artist.name })} (The Remixes)`;
    else title = type === 'single' ? genSongTitle(rng, { used: usedTitles, lang, genre }) : genAlbumTitle(rng, { used: usedTitles, lang, artistName: artist.name });
  }
  const maxRemix = Math.min(12, Math.max(5, remixPool.length));
  const trackCount = type === 'single' ? 1 : variant === 'remix' ? clamp(params.trackCount ?? Math.min(8, remixPool.length), 5, maxRemix) : clamp(params.trackCount ?? defaultTrackCount(type, rng), type === 'ep' ? 3 : 6, type === 'ep' ? 8 : 16);
  let weeksTotal = projectWeeks(type, params.approach, artist);
  if (variant) weeksTotal = Math.max(3, Math.round(weeksTotal * 0.75));
  let weeklyCost = projectWeeklyCost(s, type, params.studioTier, producer.skill, params.approach);
  const explicitPlan = params.explicitPlan ?? 'clean';
  if (explicitPlan === 'both') weeklyCost = Math.round(weeklyCost * 1.12);
  const energyDrain = type === 'single' ? 5 : type === 'ep' ? 8 : 11;
  const autoRelease = params.autoRelease ?? false;

  const project: Project = {
    id: `pr${s.seq++}`,
    artistId: artist.id,
    title,
    type,
    variant,
    remixSourceReleaseIds: variant === 'remix' ? Array.from(new Set(remixPool.slice(0, trackCount).map((x) => x.releaseId))) : undefined,
    genre,
    theme: theme.name,
    cover: params.cover ?? randomCover(rng),
    status: 'recording',
    createdAbsWeek: s.date.absWeek,
    createdYear: s.date.year,
    weeksTotal,
    weeksLeft: weeksTotal,
    progress: 0,
    producerId: producer.id,
    studioTier: clamp(params.studioTier, 0, 2),
    ghostWriter: params.ghostWriter,
    approach: params.approach,
    explicitPlan,
    cohesion: undefined,
    funnel: 0,
    weeklyCost,
    totalCost: upfront,
    energyDrain,
    notes: [{
      absWeek: s.date.absWeek, year: s.date.year, week: s.date.week,
      text: `企划启动：${artist.name} 携手制作人 ${producer.name}（${producer.title}），在「${STUDIO_TIERS[clamp(params.studioTier, 0, 2)].name}」开始录制${variant === 'remix' ? '混音专辑（Remix）' : `${theme.holiday ? '节日主题' : `「${theme.name}」主题`}的${type === 'single' ? '单曲' : type === 'ep' ? 'EP' : '专辑'}`}。`,
    }],
    trackCount,
    tracks: [],
    mastered: false,
    preHype: 0,
    autoRelease,
    preSinglesReleased: 0,
    tempoLabel: '',
    moodLabel: '',
  };
  // 消耗部分灵感（投入创作）
  artist.creativity = clamp(artist.creativity - 12, 0, 100);
  s.projects.push(project);
  return { ok: true, project };
}

/** 估算作品质量（用于企划向导预览） */
export function estimateQuality(s: GameState, artist: Artist, genre: GenreId, themeName: string, producer: Producer, studioTier: number, approach: ProjectApproach, ghost: boolean): { quality: number; hook: number } {
  const theme = THEME_MAP[themeName] ?? THEMES[0];
  const aff = artist.affinity[genre] ?? 55;
  const affIdx = 0.75 + 0.25 * (aff / 100);
  const writeTalent = (artist.stats.writing + (ghost ? 18 : 0)) * affIdx;
  const talent = 0.45 * writeTalent + 0.35 * artist.stats.vocal + 0.2 * artist.stats.stage;
  const hookTalent = 0.42 * artist.stats.charm + 0.3 * artist.stats.vocal + 0.18 * artist.stats.stage + 0.1 * artist.stats.writing;
  const pBonus = 3 + producer.skill * 2.1 * (producerMatch(producer, genre) ? 1.3 : 0.55);
  const pHook = 2 + producer.skill * 1.5 * (producerMatch(producer, genre) ? 1.25 : 0.55);
  const studioMod = STUDIO_TIERS[studioTier]?.qualityMod ?? 0;
  const app = APPROACH_MAP[approach] ?? APPROACH_MAP.standard;
  const synergy = theme.synergy.includes(genre) ? 4 : -2;
  const imprint = imprintMatch(s, artist) ? 4 : 0;
  const traitQ = (hasTrait(artist, 'perfectionist') ? 5 : 0) + (hasTrait(artist, 'bandsoul') && artist.kind === 'band' ? 5 : 0);
  const creatBonus = artist.creativity * 0.07;
  const quality = clamp(32 + (talent - 50) * 0.52 + (aff - 80) * 0.22 + pBonus + studioMod + app.qualityMod + synergy + imprint + traitQ + creatBonus, 15, 96);
  const hook = clamp(30 + (hookTalent - 50) * 0.5 + pHook + (theme.synergy.includes(genre) ? 2 : -2) + (genre === 'pop' || genre === 'hiphop' || genre === 'disco' || genre === 'edm' ? 4 : 0) + artist.creativity * 0.05, 15, 96);
  return { quality: Math.round(quality), hook: Math.round(hook) };
}

/** 火花判定结果：不同曲风 / 不同制作人碰撞出的化学反应 */
export interface SparkResult {
  tier: 3 | 2 | 1 | 0 | -1;
  label: string;
  q: number;
  h: number;
  note: string;
}

function fallbackProducer(project: Project): Producer {
  return { id: project.producerId, name: '制作人', title: '', skill: 2, genres: [], feeMult: 1, bio: '' };
}

/** 判定一首歌加入企划时与艺人/制作人/曲风的火花 */
export function evaluateSpark(rng: Rng, project: Project, artist: Artist, producer: Producer, genre: GenreId): SparkResult {
  const existingGenres = new Set<GenreId>(project.tracks.map((t) => t.genre ?? project.genre));
  const isNewGenre = project.tracks.length > 0 && !existingGenres.has(genre);
  const hasOtherGenre = [...existingGenres].some((g) => g !== genre);
  const isOtherProducer = producer.id !== project.producerId;
  const match = producerMatch(producer, genre) > 0;
  const aff = artist.affinity[genre] ?? 55;
  const theme = THEME_MAP[project.theme];
  const synergy = !!theme?.synergy?.includes(genre);
  let score = (aff - 58) / 70 + (match ? 0.42 : -0.28) + (artist.creativity - 50) / 260 + (synergy ? 0.18 : 0);
  if (isNewGenre) score += 0.26; // 跨流派碰撞
  if (isOtherProducer) score += match ? 0.16 : -0.08; // 制作人碰撞：擅长该曲风才有火花
  if (artist.kind === 'band' && match) score += 0.08;
  if (project.approach === 'experimental') score += 0.1;
  score += rng.range(-0.42, 0.5);
  let tier: SparkResult['tier'] = 0;
  if (score >= 0.95) tier = 3; else if (score >= 0.55) tier = 2; else if (score >= 0.15) tier = 1; else if (score < -0.2) tier = -1;
  const bonus = tier === 3 ? { q: 7, h: 6 } : tier === 2 ? { q: 4, h: 3 } : tier === 1 ? { q: 2, h: 1 } : tier === -1 ? { q: -3, h: -2 } : { q: 0, h: 0 };
  const gName = GENRE_MAP[genre]?.name ?? genre;
  const crossGenre = isNewGenre && hasOtherGenre;
  let label: string;
  let note: string;
  if (tier === 3) {
    label = crossGenre && isOtherProducer && match ? `${gName}×${producer.title} 跨界神级火花`
      : crossGenre ? `${gName} 跨流派神级火花`
      : isOtherProducer && match ? `${producer.name}×${gName} 制作人神级火花`
      : synergy ? `「${project.theme}」×${gName} 灵感神级火花` : `${gName} 神级火花`;
    note = `🌟 神级火花！${artist.name} 与制作人 ${producer.name}（${producer.title}）在${gName}里撞出了意想不到的化学反应（质量 +7 / 抓耳 +6）。`;
  } else if (tier === 2) {
    label = crossGenre && isOtherProducer && match ? `${gName}×${producer.title} 跨界火花`
      : crossGenre ? `${gName} 跨流派火花`
      : isOtherProducer && match ? `${producer.name}×${gName} 制作人火花`
      : synergy ? `「${project.theme}」×${gName} 灵感火花` : `${gName} 亮眼火花`;
    note = `✨ 亮眼火花：${gName}${isOtherProducer ? ` 与制作人 ${producer.name} 的碰撞` : ''}擦出了亮眼的灵感（质量 +4 / 抓耳 +3）。`;
  } else if (tier === 1) {
    label = crossGenre ? `${gName} 跨流派火花` : isOtherProducer ? `${producer.name} 碰撞火花` : synergy ? '主题灵感火花' : '不错火花';
    note = '🎶 不错火花：录制过程顺手，成品比预期更有火花（质量 +2 / 抓耳 +1）。';
  } else if (tier === -1) {
    label = '水土不服';
    note = `😖 水土不服：${gName}与 ${artist.name} 的气质不太合拍${isOtherProducer ? `，和新制作人 ${producer.name} 也没磨合好` : ''}（质量 -3 / 抓耳 -2）。`;
  } else {
    label = '平稳完成';
    note = '中规中矩的一次录制，没有特别惊喜也没有失误。';
  }
  return { tier, label, q: bonus.q, h: bonus.h, note };
}

/** 曲目基础质量/抓耳（按曲风、制作人、主题与录音棚计算） */
function trackBase(s: GameState, project: Project, artist: Artist, producer: Producer, genre: GenreId): { q: number; h: number } {
  const producerSkill = producer.skill ?? 2;
  const match = producerMatch(producer, genre);
  const theme = THEME_MAP[project.theme] ?? THEMES[0];
  const app = APPROACH_MAP[project.approach] ?? APPROACH_MAP.standard;
  const studioMod = STUDIO_TIERS[project.studioTier]?.qualityMod ?? 0;
  const synergy = theme.synergy.includes(genre) ? 4 : -2;
  const aff = artist.affinity[genre] ?? 55;
  const affIdx = 0.75 + 0.25 * (aff / 100);
  const ghost = project.ghostWriter ? 16 : 0;
  const talent = 0.45 * (artist.stats.writing + ghost) * affIdx + 0.35 * artist.stats.vocal * affIdx + 0.2 * artist.stats.stage;
  const q = 32 + (talent - 50) * 0.52 + (aff - 80) * 0.24
    + 3 + producerSkill * 2.1 * (match ? 1.3 : 0.55)
    + studioMod + app.qualityMod
    + synergy + (imprintMatch(s, artist) ? 4 : 0)
    + (hasTrait(artist, 'perfectionist') ? 5 : 0) + (hasTrait(artist, 'bandsoul') && artist.kind === 'band' ? 5 : 0)
    + artist.creativity * 0.07;
  const hookTalent = 0.42 * artist.stats.charm + 0.3 * artist.stats.vocal + 0.18 * artist.stats.stage + 0.1 * (artist.stats.writing + ghost);
  const h = 30 + (hookTalent - 50) * 0.5
    + 2 + producerSkill * 1.5 * (match ? 1.25 : 0.55) + artist.creativity * 0.05
    + (theme.synergy.includes(genre) ? 2 : -2)
    + ((genre === 'pop' || genre === 'hiphop' || genre === 'disco' || genre === 'edm') ? 4 : 0)
    + (project.approach === 'polish' ? 2 : 0);
  return { q, h };
}

export interface RollTrackOpts {
  genre: GenreId;
  producer: Producer;
  isTitle?: boolean;
  title?: string;
  allowSpark?: boolean;
}

/** 录制/收歌一首曲目：曲风与制作人可各自不同，并结算火花 */
export function rollProjectTrack(s: GameState, rng: Rng, project: Project, artist: Artist, opts: RollTrackOpts): { track: Track; spark: SparkResult | null } {
  const { genre, producer } = opts;
  const app = APPROACH_MAP[project.approach] ?? APPROACH_MAP.standard;
  const base = trackBase(s, project, artist, producer, genre);
  const lang: NameLang = /[\u4e00-\u9fff]/.test(project.title) || /[\u4e00-\u9fff]/.test(artist.name) ? 'zh' : 'en';
  const used = new Set<string>([...s.releases.map((r) => r.title), ...project.tracks.map((t) => t.title)]);
  if (project.type === 'single') used.add(project.title);
  let q = base.q + rng.gauss() * app.variance * 0.62 + (project.approach === 'experimental' ? rng.range(-8, 9) : 0);
  let h = base.h + rng.gauss() * app.variance * 0.58 + (project.approach === 'experimental' ? rng.range(-6, 7) : 0);
  if (opts.isTitle) { q += 2; h += 2; }
  if (rng.chance(0.12)) { q += rng.range(5, 10); h += rng.range(2, 6); }
  let spark: SparkResult | null = null;
  if (opts.allowSpark !== false) {
    spark = evaluateSpark(rng, project, artist, producer, genre);
    q += spark.q; h += spark.h;
  }
  const quality = Math.round(clamp(q, 12, 99));
  const hook = Math.round(clamp(h, 12, 99));
  const hl: string[] = [];
  if (quality >= base.q + 5) hl.push('词曲与演绎都格外动人');
  else if (quality <= base.q - 5) hl.push('略显平庸，像是凑数的曲目');
  if (hook >= base.h + 6) hl.push('副歌钩子极强，天生有打单相');
  else if (hook <= base.h - 6) hl.push('旋律偏平，不像是能打单的歌');
  if (quality >= 82) hl.push('有望成为乐评人口中的代表作');
  if (hook >= 86) hl.push('具备刷屏潜质');
  if (hl.length === 0) hl.push(rng.pick(['完成度不错的一首', '结构工整、演绎扎实', '中规中矩，放在专辑里很舒服', '有点小亮点，值得多听几遍']));
  const isTitle = !!opts.isTitle && project.type !== 'single';
  const title = opts.title?.trim() || (isTitle ? project.title : genSongTitle(rng, { used, lang, genre }));
  const track: Track = {
    id: `tk${s.seq++}`,
    title,
    trackNo: project.tracks.length + 1,
    quality,
    hook,
    durationSec: rng.int(148, 285),
    note: hl.join('，') + '。' + (spark ? ' ' + spark.note : ''),
    genre,
    producerId: producer.id,
    producerName: producer.name,
    spark: spark?.label,
    sparkTier: spark?.tier,
    sparkNote: spark?.note,
    addedAbsWeek: s.date.absWeek,
  };
  return { track, spark };
}

/** 项目完成：生成曲目、整体性与制作日志（专辑/EP 可含多曲风与火花） */
export function finalizeProject(s: GameState, project: Project, artist: Artist, rng: Rng): void {
  const producer = s.producers.find((p) => p.id === project.producerId);
  const producerSkill = producer?.skill ?? 2;
  const match = producer ? producerMatch(producer, project.genre) : 0;
  const theme = THEME_MAP[project.theme] ?? THEMES[0];
  const app = APPROACH_MAP[project.approach] ?? APPROACH_MAP.standard;
  const synergy = theme.synergy.includes(project.genre) ? 1 : 0;
  const prod = producer ?? fallbackProducer(project);

  // 整体性（专辑/EP 更重要）
  let cohesion = 74 + producerSkill * 2 + (match ? 5 : -3) + (project.studioTier * 2) + (synergy ? 8 : -5)
    + (project.approach === 'polish' ? 6 : project.approach === 'experimental' ? -5 : project.approach === 'rush' ? -4 : 0)
    + (imprintMatch(s, artist) ? 3 : 0) + rng.range(-5, 5);
  if (theme.holiday) cohesion += 3;

  const baseMain = trackBase(s, project, artist, prod, project.genre);
  const baseQuality = baseMain.q;
  const baseHook = baseMain.h;

  // 曲目生成：标题曲用主曲风；其他曲目可在「慢慢攒」中形成不同流派（受艺人亲和度 / 制作人擅长 / 主题 / 年代可用性影响）
  // 录制期间已通过「收歌/加录」加入的曲目会保留在本张专辑里（作为额外曲目排在后半张）
  const preTracks = [...project.tracks];
  const tracks: Track[] = [];
  project.tracks = tracks;
  const allowVariety = project.type !== 'single' && !project.variant && project.trackCount >= 5;
  const year = s.date.year;
  const candidateGenres = availableGenres(year).map((g) => g.id).filter((g) => g !== project.genre);
  const weightForGenre = (g: GenreId): number => {
    const a = artist.affinity[g] ?? 38;
    let w = Math.max(0.05, (a - 30) / 55);
    if (producer && producerMatch(producer, g)) w += 0.6;
    if (theme.synergy.includes(g)) w += 0.35;
    w += Math.max(0, genreFit(g, year) - 0.7) * 0.6;
    return w;
  };
  const varietyChance = project.approach === 'experimental' ? 0.6 : project.approach === 'standard' ? 0.36 : 0.28;
  let remixNote = '';
  if (project.variant === 'remix') {
    // 混音专辑：只重混艺人已发行的旧作（同一首歌最多做两个不同 Mix；不生成全新歌曲）
    const srcPool = remixSourcePool(s, artist.id, project.remixSourceReleaseIds);
    const MIX_STYLES = ['Club Mix', 'Extended Mix', 'Radio Edit', 'Dub Mix', '12" Version', 'Dance Remix', 'House Remix', 'Groove Mix', 'Instrumental', 'Acoustic Remix'];
    const usedTitle = new Set<string>([...s.releases.map((r) => r.title), ...s.projects.map((p) => p.title)]);
    const picks: { src: RemixSourceTrack; style: string }[] = [];
    const usedCount = new Map<string, number>();
    let guard = 0;
    while (picks.length < project.trackCount && srcPool.length > 0 && guard < 80) {
      guard++;
      const src = srcPool[picks.length % srcPool.length];
      const c = usedCount.get(src.trackId) ?? 0;
      if (c >= 2) continue;
      usedCount.set(src.trackId, c + 1);
      const style = MIX_STYLES[(c + picks.length + src.title.length) % MIX_STYLES.length];
      const t = `${src.title} (${style})`;
      if (usedTitle.has(t) && picks.length < 40) continue;
      usedTitle.add(t);
      picks.push({ src, style });
    }
    for (let i = 0; i < picks.length; i++) {
      const { src, style } = picks[i];
      const q = Math.round(clamp(src.quality * 0.7 + baseMain.q * 0.3 + producerSkill * 1.4 * (match ? 1.15 : 0.7) + (project.approach === 'experimental' ? 2.5 : 0) + rng.range(-4, 4), 20, 98));
      const h = Math.round(clamp(src.hook * 0.78 + baseMain.h * 0.22 + producerSkill * 0.7 + rng.range(-3, 3), 20, 98));
      const g = src.genre;
      const tone = ['Club Mix', 'Extended Mix', 'Dance Remix', 'House Remix', 'Groove Mix'].includes(style) ? '舞池律动强化' : style === 'Acoustic Remix' ? '原声重新编配' : style === 'Instrumental' ? '纯器乐重编' : '电台更顺耳的结构重排';
      tracks.push({
        id: `tk${s.seq++}`, title: `${src.title} (${style})`, trackNo: i + 1, quality: q, hook: h,
        durationSec: Math.round(src.durationSec * (style === 'Extended Mix' || style === '12" Version' || style === 'Club Mix' ? rng.range(1.25, 1.6) : rng.range(0.82, 1.08))),
        note: `🎛️ 重混自《${src.releaseTitle}》（${src.releaseYear}）的已发行旧作《${src.title}》：${style} · ${tone}${match ? '' : '（制作人非擅长曲风，重混略显生硬）'}。`,
        genre: g, producerId: prod.id, producerName: prod.name, spark: '混音改编', sparkTier: 0, sparkNote: `${style} 版本：${tone}，保留原曲记忆点同时换上新律动。`, addedAbsWeek: s.date.absWeek,
      });
    }
    remixNote = `🎛️ 混音专辑录制完成：取材自艺人已发行的 ${new Set(picks.map((x) => x.src.trackId)).size} 首旧作，重混出 ${picks.length} 首 Mix（含 ${picks.map((x) => x.src.releaseTitle).filter((v, i, a) => a.indexOf(v) === i).join('、')}）——不是全新写的新歌。`;
  }
  for (let i = 0; i < project.trackCount && project.variant !== 'remix'; i++) {
    const isTitle = i === 0 && project.type !== 'single';
    let g: GenreId = project.genre;
    if (allowVariety && !isTitle && candidateGenres.length > 0 && rng.chance(varietyChance)) {
      const usedG = new Set(tracks.map((t) => t.genre ?? project.genre));
      const fresh = candidateGenres.filter((cg) => !usedG.has(cg));
      const pool = fresh.length > 0 ? fresh : candidateGenres;
      g = rng.weighted(pool.map((cg) => ({ value: cg, weight: weightForGenre(cg) })));
    }
    const { track } = rollProjectTrack(s, rng, project, artist, { genre: g, producer: prod, isTitle, title: isTitle ? project.title : undefined });
    tracks.push(track);
    if (tracks.length >= 48) break;
  }
  // 合并录制期间通过「收歌/加录」加入的曲目（保留其自选曲风/制作人/火花），重新编号
  const allTracks = [...tracks, ...preTracks];
  allTracks.forEach((t, i) => { t.trackNo = i + 1; });
  project.tracks = allTracks;
  // 词曲作者加成：高水平/曲风对口的外援词曲作者、写作能力强的公司艺人、创作型歌手本人都会影响成品
  {
    const cr = project.credit;
    const wk = cr?.writerKind ?? (cr?.writerSource === 'buyout' ? 'external_writer' : 'artist');
    const sk = cr?.writerSkill ?? clamp(Math.round(artist.stats.writing / 20), 1, 5);
    let qb = 0, hb = 0;
    if (wk === 'external_writer') { qb = sk * 1.1 + (cr?.writerMatch ? 2 : 0) - 2; hb = sk * 0.8 + (cr?.writerMatch ? 1.5 : 0) - 1.5; }
    else if (wk === 'internal_artist') { qb = sk * 0.8 - 1 + (cr?.writerMatch ? 1 : 0); hb = sk * 0.6 - 0.8 + (cr?.writerMatch ? 0.8 : 0); }
    else if (artist.stats.writing >= 62) { qb = (artist.stats.writing - 58) * 0.08; hb = (artist.stats.writing - 58) * 0.05; }
    if (allTracks.length > 0 && (Math.abs(qb) > 0.2 || Math.abs(hb) > 0.2)) {
      for (const t of allTracks) { t.quality = Math.round(clamp(t.quality + qb, 10, 99)); t.hook = Math.round(clamp(t.hook + hb, 10, 99)); }
      const label = wk === 'external_writer' ? `外援词曲作者 ${cr?.writerName ?? ''}（水平 ${sk}/5${cr?.writerMatch ? ' · 擅长本曲风' : ''}）`
        : wk === 'internal_artist' ? `公司供稿艺人 ${cr?.writerName ?? ''}` : `创作型歌手 ${artist.name} 亲自写歌（写作 ${Math.round(artist.stats.writing)}）`;
      project.notes.push({ absWeek: s.date.absWeek, year: s.date.year, week: s.date.week, text: `✒️ 词曲加持：${label}，成品质量 ${qb >= 0 ? '+' : ''}${qb.toFixed(1)} / 抓耳度 ${hb >= 0 ? '+' : ''}${hb.toFixed(1)}。` });
    }
  }
  const distinctGenres = new Set(allTracks.map((t) => t.genre ?? project.genre));
  if (distinctGenres.size >= 2) {
    if (project.approach === 'experimental') cohesion += 2;
    else cohesion -= Math.min(8, (distinctGenres.size - 1) * 3);
    if (artist.creativity >= 70) cohesion += 2;
  }
  cohesion = clamp(Math.round(cohesion), 30, 98);
  project.cohesion = cohesion;

  project.status = 'finished';
  project.finishedAbsWeek = s.date.absWeek;
  project.weeksLeft = 0;
  project.progress = 100;
  project.trackCount = allTracks.length;
  project.energyDrain = 0;
  const extra = project.approach === 'experimental' ? '整张作品的实验色彩浓烈，评价恐怕会两极分化。' : project.approach === 'polish' ? '反复打磨的成果清晰可闻。' : '';
  const genreNote = distinctGenres.size > 1 ? ` 收录 ${distinctGenres.size} 种曲风（${[...distinctGenres].map((g) => GENRE_MAP[g]?.name ?? g).join('、')}），多面性让不同市场的听众各有所爱。` : '';
  project.notes.push({
    absWeek: s.date.absWeek, year: s.date.year, week: s.date.week,
    text: `录制完成！共 ${allTracks.length} 首曲目${preTracks.length ? `（含录制期间收歌 ${preTracks.length} 首）` : ''}，整体性 ${cohesion}。${extra}${genreNote}`,
  });
  if (remixNote) project.notes.push({ absWeek: s.date.absWeek, year: s.date.year, week: s.date.week, text: remixNote });

  // ---------- 艺人偏好权衡 / 脏标 / 包装依赖度 ----------
  const exLv = project.explicitPlan ?? 'clean';
  const hardG = ['hiphop', 'punk', 'metal', 'rock', 'rnb', 'grunge'].includes(project.genre);
  if (exLv === 'explicit' && hardG) { for (const t of tracks) { t.quality = Math.round(clamp(t.quality + 2, 10, 99)); t.hook = Math.round(clamp(t.hook + 1, 10, 99)); } }
  if (exLv === 'clean' && hardG) { for (const t of tracks) t.quality = Math.round(clamp(t.quality - 1, 10, 99)); }
  if (exLv === 'both') { for (const t of tracks) t.hook = Math.round(clamp(t.hook + 1, 10, 99)); }
  const prefThemes = artist.prefs?.themes ?? [];
  const likesTheme = prefThemes.includes(project.theme);
  const likesGenre = (artist.affinity[project.genre] ?? 60) >= 78 || project.genre === artist.genre;
  const artistic = artist.prefs?.artistic ?? 45;
  let prefNote = '';
  if (project.variant === 'remix') {
    // 混音专辑是重混旧作，不存在「主题创作」的喜欢/抵触——不套用主题偏好加成与扣分
  } else if (likesTheme) {
    for (const t of tracks) { t.quality = Math.round(clamp(t.quality + 3, 10, 99)); t.hook = Math.round(clamp(t.hook + 2, 10, 99)); }
    artist.happiness = clamp(artist.happiness + 4, 0, 100); artist.loyalty = clamp(artist.loyalty + 1.5, 0, 100);
    artist.publicRep = clamp((artist.publicRep ?? 55) + 0.4, 0, 100);
    prefNote = `这是${artist.name}真心想做的「${project.theme}」主题：作品质量 +3、抓耳度 +2，艺人快乐与口碑上升（做自己的作品口碑更好，商业爆发未必最猛）。`;
  } else if (artistic >= 62) {
    artist.happiness = clamp(artist.happiness - 3, 0, 100); artist.loyalty = clamp(artist.loyalty - 1, 0, 100);
    prefNote = `${artist.name}对「${project.theme}」主题并不感冒（艺术倾向高），强行安排让 TA 有些抵触：快乐 -3。`;
  }
  if (likesGenre && project.approach !== 'rush') { for (const t of tracks) t.quality = Math.round(clamp(t.quality + 1, 10, 99)); }
  if (artist.prefs && !artist.prefs.explicitOK && exLv === 'explicit') {
    artist.happiness = clamp(artist.happiness - 4, 0, 100); for (const t of tracks) t.quality = Math.round(clamp(t.quality - 1, 10, 99));
    prefNote += ' TA 对脏标版歌词很抗拒（快乐 -4）。';
  } else if (artist.prefs?.explicitOK && exLv === 'explicit') {
    artist.happiness = clamp(artist.happiness + 1.5, 0, 100);
  }
  if (project.ghostWriter) {
    artist.happiness = clamp(artist.happiness - 3, 0, 100); artist.loyalty = clamp(artist.loyalty - 1.5, 0, 100);
  }
  let mfg = artist.manufactured ?? 0;
  if (project.ghostWriter) mfg += 9 + (artist.stats.writing < 48 ? 6 : 0) + (artist.prefs && !likesTheme ? 2 : 0);
  else mfg = Math.max(0, mfg - 1.2);
  if (!project.ghostWriter && artist.stats.writing < 42 && producerSkill >= 4 && project.studioTier === 2) mfg += 3;
  if (project.ghostWriter) prefNote += ' 依赖枪手写歌推高了包装依赖度，过高时可能被媒体爆料人设造假（露馅丑闻）。';
  if (prefNote) project.notes.push({ absWeek: s.date.absWeek, year: s.date.year, week: s.date.week, text: `企划复盘：${prefNote}` });
  artist.manufactured = clamp(Math.round(mfg * 10) / 10, 0, 100);
  void baseQuality; void baseHook; void app;
}

export function projectQualitySummary(project: Project): { avgQ: number; avgH: number; bestTrackId?: string } {
  if (!project.tracks.length) return { avgQ: 0, avgH: 0 };
  const avgQ = project.tracks.reduce((t, x) => t + x.quality, 0) / project.tracks.length;
  const avgH = project.tracks.reduce((t, x) => t + x.hook, 0) / project.tracks.length;
  let best = project.tracks[0];
  for (const t of project.tracks) if (t.hook * 0.55 + t.quality * 0.45 > best.hook * 0.55 + best.quality * 0.45) best = t;
  return { avgQ, avgH, bestTrackId: best.id };
}

/** 选择主打歌：hook 0.55 + quality 0.45 */
export function pickLeadTrack(project: Project): Track | undefined {
  const sorted = [...project.tracks].sort((a, b) => (b.hook * 0.55 + b.quality * 0.45) - (a.hook * 0.55 + a.quality * 0.45));
  return sorted[0];
}

/** 尚未作为单曲发行的曲目 */
export function unsingledTracks(s: GameState, project: Project): Track[] {
  return project.tracks.filter((t) => {
    if (t.singleReleaseId) return false;
    const rel = s.releases.find((r) => r.id === t.singleReleaseId);
    return !rel;
  });
}

/** 检查此单曲是否可以是后续单曲（专辑已发行） */
export function canReleaseFollowUp(s: GameState, project: Project, artist: Artist): { ok: boolean; reason?: string } {
  if (!project.releaseId) return { ok: false, reason: '专辑尚未发行' };
  const album = s.releases.find((r) => r.id === project.releaseId);
  if (!album) return { ok: false, reason: '专辑尚未发行' };
  if (artist.promoCycle && artist.promoCycle.kind === 'album' && artist.promoCycle.projectId === project.id) return { ok: true };
  // 专辑周期已结束：需先开启新周期（此处允许直接发，开启新的单曲周期）
  return { ok: true };
}

export { APPROACHES };


/* ------------------------------- 收歌 / 加录（慢慢攒歌） ------------------------------- */

export interface AddTrackOpts {
  genre: GenreId;
  producerId?: string;
  title?: string;
}

export interface AddTrackResult {
  ok: boolean;
  error?: string;
  track?: Track;
  cost?: number;
  spark?: SparkResult | null;
}

/** 加录/收歌一首的成本（单曲级制作费 × 录音棚 × 制作人） */
export function addTrackCost(s: GameState, project: Project, producer: Producer): number {
  const studio = STUDIO_TIERS[clamp(project.studioTier, 0, 2)] ?? STUDIO_TIERS[0];
  const scale = dollarScale(s.date.year);
  return Math.round(1700 * studio.costMult * (0.7 + producer.skill * 0.14) * producer.feeMult * scale / 50) * 50;
}

/** 已发行的独立单曲中，尚未被收进任何专辑、可收入当前企划的曲目 */
export function collectableSingles(s: GameState, project: Project): Release[] {
  const used = new Set<string>();
  for (const p of s.projects) for (const t of p.tracks) if (t.fromReleaseId) used.add(t.fromReleaseId);
  return s.releases.filter((r) => {
    if (r.kind !== 'single' || !r.launched || r.artistId !== project.artistId) return false;
    if (used.has(r.id) || r.projectId === project.id) return false;
    const src = s.projects.find((p) => p.id === r.projectId);
    return !!src && src.type === 'single';
  }).sort((a, b) => b.releaseAbsWeek - a.releaseAbsWeek);
}

function addTrackGuard(s: GameState, project: Project, maxTracks: number): string | null {
  if (project.type === 'single') return '单曲企划只有一首歌；收歌/加录适用于专辑与 EP 企划';
  if (project.variant) return '现场专辑 / 混音专辑不支持额外收歌';
  if (project.releaseId) return '专辑已经发行，不能再改动曲目';
  if (project.status !== 'recording' && project.status !== 'finished') return '只有录制中或已完成但尚未发行的企划可以收歌';
  if (project.tracks.length >= maxTracks) return `${project.type === 'ep' ? 'EP' : '专辑'}最多收录 ${maxTracks} 首歌`;
  return null;
}

/** 新录一首歌并加入专辑/EP 企划：自选曲风与制作人，不同流派/制作人会产生不同火花 */
export function addTrackToProject(s: GameState, rng: Rng, projectId: string, opts: AddTrackOpts): AddTrackResult {
  const project = s.projects.find((p) => p.id === projectId);
  if (!project) return { ok: false, error: '找不到企划' };
  const maxTracks = project.type === 'ep' ? 8 : 16;
  const guard = addTrackGuard(s, project, maxTracks);
  if (guard) return { ok: false, error: guard };
  const artist = s.artists.find((a) => a.id === project.artistId);
  if (!artist) return { ok: false, error: '找不到艺人' };
  if (!genreAvailable(opts.genre, s.date.year)) return { ok: false, error: `「${GENRE_MAP[opts.genre]?.name ?? opts.genre}」在 ${s.date.year} 年尚未出现` };
  const producer = (opts.producerId ? s.producers.find((p) => p.id === opts.producerId) : undefined)
    ?? s.producers.find((p) => p.id === project.producerId) ?? s.producers[0];
  if (!producer) return { ok: false, error: '找不到制作人' };
  const cost = addTrackCost(s, project, producer);
  if (s.label.cash < cost) return { ok: false, error: `现金不足：加录一首需要 $${cost.toLocaleString()}` };
  s.label.cash -= cost; s.label.totalCosts += cost; project.totalCost += cost;
  const prevGenres = new Set(project.tracks.map((t) => t.genre ?? project.genre));
  const wasEmpty = project.tracks.length === 0;
  const { track, spark } = rollProjectTrack(s, rng, project, artist, { genre: opts.genre, producer, title: opts.title });
  project.tracks.push(track);
  if (project.status === 'finished') project.trackCount = project.tracks.length; // 录制中：trackCount 保留为原计划曲目数，收歌作为额外曲目
  const isNewGenre = !wasEmpty && !prevGenres.has(opts.genre);
  if (!wasEmpty) {
    project.cohesion = clamp(Math.round((project.cohesion ?? 74) + (spark && spark.tier >= 2 ? 1 : spark && spark.tier === -1 ? -2 : 0) + (isNewGenre ? 1 : 0)), 30, 98);
  }
  artist.energy = clamp(artist.energy - 4, 0, 100);
  artist.stress = clamp(artist.stress + 1.5, 0, 100);
  project.notes.push({
    absWeek: s.date.absWeek, year: s.date.year, week: s.date.week,
    text: `🎼 收歌：${GENRE_MAP[opts.genre]?.name ?? opts.genre}新曲《${track.title}》（制作人 ${producer.name}${producer.id !== project.producerId ? '，特邀不同制作人' : ''}）加入企划——${spark ? `${spark.label}：${spark.note}` : ''}（质 ${track.quality} / 钩 ${track.hook}，花费 $${cost.toLocaleString()}）`,
  });
  if (project.notes.length > 60) project.notes.shift();
  return { ok: true, track, cost, spark };
}

/** 把已发行的独立单曲收入专辑/EP 企划（旧作新收，慢慢攒成一张专辑） */
export function collectTrackToProject(s: GameState, projectId: string, releaseId: string): AddTrackResult {
  const project = s.projects.find((p) => p.id === projectId);
  if (!project) return { ok: false, error: '找不到企划' };
  const maxTracks = project.type === 'ep' ? 8 : 16;
  const guard = addTrackGuard(s, project, maxTracks);
  if (guard) return { ok: false, error: guard };
  const srcRel = s.releases.find((r) => r.id === releaseId);
  if (!srcRel || srcRel.kind !== 'single' || !srcRel.launched) return { ok: false, error: '只能收入已经发行的独立单曲' };
  const srcProj = s.projects.find((p) => p.id === srcRel.projectId);
  if (!srcProj || srcProj.type !== 'single' || srcProj.id === project.id) return { ok: false, error: '只能收入由独立单曲企划发行的单曲' };
  if (srcRel.artistId !== project.artistId) return { ok: false, error: '只能收入同一艺人的单曲' };
  if (s.projects.some((p) => p.tracks.some((t) => t.fromReleaseId === releaseId))) return { ok: false, error: '这首单曲已经收进其他专辑了' };
  const srcTrack = srcProj.tracks.find((t) => t.id === srcRel.trackIds[0]) ?? srcProj.tracks[0];
  if (!srcTrack) return { ok: false, error: '找不到单曲曲目' };
  const scale = dollarScale(s.date.year);
  const cost = Math.round(450 * scale / 50) * 50;
  if (s.label.cash < cost) return { ok: false, error: `现金不足：收录旧作需要 $${cost.toLocaleString()}` };
  s.label.cash -= cost; s.label.totalCosts += cost; project.totalCost += cost;
  const producer = s.producers.find((p) => p.id === srcProj.producerId);
  const g = srcTrack.genre ?? srcProj.genre;
  const newTrack: Track = {
    id: `tk${s.seq++}`,
    title: srcTrack.title,
    trackNo: project.tracks.length + 1,
    quality: srcTrack.quality,
    hook: srcTrack.hook,
    durationSec: srcTrack.durationSec,
    note: `${srcTrack.note}（原为 ${srcRel.releaseYear} 年独立单曲，现收进本专辑）`,
    genre: g,
    producerId: srcProj.producerId,
    producerName: producer?.name ?? srcTrack.producerName ?? '—',
    spark: '旧作新收',
    sparkTier: 0,
    sparkNote: `把 ${srcRel.releaseYear} 年发行的独立单曲《${srcRel.title}》收进专辑，自带认知度。`,
    fromReleaseId: releaseId,
    addedAbsWeek: s.date.absWeek,
  };
  project.tracks.push(newTrack);
  if (project.status === 'finished') project.trackCount = project.tracks.length; // 录制中保留计划曲目数，旧作作为额外曲目
  if (project.tracks.length > 1) project.cohesion = clamp(Math.round((project.cohesion ?? 74) - 1), 30, 98);
  project.notes.push({
    absWeek: s.date.absWeek, year: s.date.year, week: s.date.week,
    text: `📼 收录旧作：${srcRel.releaseYear} 年发行的独立单曲《${srcRel.title}》正式收进《${project.title}》（${GENRE_MAP[g]?.name ?? g}，不花录音费只付母带重制与排期 $${cost.toLocaleString()}）。`,
  });
  if (project.notes.length > 60) project.notes.shift();
  return { ok: true, track: newTrack, cost };
}

/* ------------------------------- 曲库：移出不要的歌曲 / 再从曲库收歌 ------------------------------- */

function vaultGuard(s: GameState, project: Project | undefined): string | null {
  if (!project) return '找不到企划';
  if (project.type === 'single') return '单曲企划只有一首歌，不支持移出曲库';
  if (project.variant) return '现场专辑 / 混音专辑使用专属录制流程，不支持曲目移出';
  if (project.releaseId) return '专辑已经发行，不能再改动曲目';
  if (project.status !== 'recording' && project.status !== 'finished') return '只有录制中或已完成但尚未发行的企划可以调整曲目';
  return null;
}

/** 把专辑里不满意的歌移出企划，存入艺人曲库（可再收进其他专辑，或用于精选集/厂牌合集） */
export function removeTrackToVault(s: GameState, projectId: string, trackId: string): { ok: boolean; error?: string; vaultTrack?: VaultTrack } {
  const project = s.projects.find((p) => p.id === projectId);
  const guard = vaultGuard(s, project);
  if (guard || !project) return { ok: false, error: guard ?? '找不到企划' };
  const idx = project.tracks.findIndex((t) => t.id === trackId);
  if (idx < 0) return { ok: false, error: '找不到这首曲目' };
  const track = project.tracks[idx];
  const isSingle = !!track.singleReleaseId || s.releases.some((r) => r.kind === 'single' && r.projectId === project.id && r.trackIds[0] === track.id);
  if (isSingle) return { ok: false, error: '这首歌已经作为单曲发行，不能移出专辑' };
  if (project.tracks.length <= 1) return { ok: false, error: '专辑至少保留 1 首歌' };
  const g = track.genre ?? project.genre;
  project.tracks.splice(idx, 1);
  project.tracks.forEach((t, i) => { t.trackNo = i + 1; });
  if (project.status === 'finished') project.trackCount = project.tracks.length;
  if (project.cohesion != null) project.cohesion = clamp(Math.round(project.cohesion + 1), 30, 98); // 去掉不合拍曲目，整体更紧凑
  s.songVault ??= [];
  const vt: VaultTrack = {
    id: `vt${s.seq++}`, artistId: project.artistId, title: track.title, genre: g, quality: track.quality, hook: track.hook,
    durationSec: track.durationSec, note: track.note,
    producerId: track.producerId ?? project.producerId, producerName: track.producerName,
    spark: track.spark, sparkTier: track.sparkTier, sparkNote: track.sparkNote,
    fromProjectId: project.id, fromProjectTitle: project.title,
    addedAbsWeek: track.addedAbsWeek ?? project.createdAbsWeek, vaultAbsWeek: s.date.absWeek, year: s.date.year,
  };
  s.songVault.push(vt);
  project.notes.push({
    absWeek: s.date.absWeek, year: s.date.year, week: s.date.week,
    text: `🎼 曲目调整：把《${track.title}》（${GENRE_MAP[g]?.name ?? g}，质 ${track.quality} / 钩 ${track.hook}）移出企划，存入艺人曲库——之后可收进其他专辑，或作为精选集/厂牌合集曲目发行。`,
  });
  if (project.notes.length > 60) project.notes.shift();
  return { ok: true, vaultTrack: vt };
}

/** 从曲库收歌回企划的成本（母带重制/排期费） */
export function vaultReclaimCost(s: GameState): number {
  return Math.round(300 * dollarScale(s.date.year) / 50) * 50;
}

/** 从艺人曲库选一首歌重新收进专辑/EP 企划 */
export function addVaultTrackToProject(s: GameState, projectId: string, vaultTrackId: string): AddTrackResult {
  const project = s.projects.find((p) => p.id === projectId);
  const guard = vaultGuard(s, project);
  if (guard || !project) return { ok: false, error: guard ?? '找不到企划' };
  const maxTracks = project.type === 'ep' ? 8 : 16;
  if (project.tracks.length >= maxTracks) return { ok: false, error: `${project.type === 'ep' ? 'EP' : '专辑'}最多收录 ${maxTracks} 首歌` };
  const vault = s.songVault ?? [];
  const vi = vault.findIndex((v) => v.id === vaultTrackId && v.artistId === project.artistId);
  if (vi < 0) return { ok: false, error: '曲库中找不到这首歌（只能收录同一艺人的曲库歌曲）' };
  const vt = vault[vi];
  const cost = vaultReclaimCost(s);
  if (s.label.cash < cost) return { ok: false, error: `现金不足：从曲库收歌需要 $${cost.toLocaleString()}` };
  s.label.cash -= cost; s.label.totalCosts += cost; project.totalCost += cost;
  vault.splice(vi, 1);
  const track: Track = {
    id: `tk${s.seq++}`, title: vt.title, trackNo: project.tracks.length + 1, quality: vt.quality, hook: vt.hook,
    durationSec: vt.durationSec, note: vt.note, genre: vt.genre, producerId: vt.producerId ?? project.producerId, producerName: vt.producerName,
    spark: vt.spark, sparkTier: vt.sparkTier, sparkNote: vt.sparkNote, addedAbsWeek: s.date.absWeek,
  };
  project.tracks.push(track);
  if (project.status === 'finished') project.trackCount = project.tracks.length;
  project.notes.push({
    absWeek: s.date.absWeek, year: s.date.year, week: s.date.week,
    text: `🗄️ 从曲库收歌：把《${vt.title}》（${GENRE_MAP[vt.genre]?.name ?? vt.genre}，质 ${vt.quality} / 钩 ${vt.hook}）重新收进《${project.title}》（母带重制与排期费 $${cost.toLocaleString()}）。`,
  });
  if (project.notes.length > 60) project.notes.shift();
  return { ok: true, track, cost };
}

/** 某艺人曲库中的歌曲 */
export function artistVaultTracks(s: GameState, artistId: string): VaultTrack[] {
  return (s.songVault ?? []).filter((v) => v.artistId === artistId);
}
