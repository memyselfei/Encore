/* 音乐制作：制作人、录音棚、制作方式、企划创建与完成（曲目生成） */
import { Artist, FinanceReport, GameState, GenreId, Producer, Project, ProjectApproach, ProjectType, Release, Track, VaultTrack } from './types';
import { Rng, clamp, round } from './rng';
import { dollarScale, rollTrackDuration } from './eras';
import { availableGenres, GENRE_MAP, genreAffinity, genreAvailable, genreFamilyOf, genreFit, genreKinOf, genreMatches, normalizeGenreForYear, selectableChildrenOf } from './genres';
import { APPROACH_MAP, APPROACHES, STUDIO_TIERS, THEME_MAP, THEMES } from './content';
import { hasTrait } from './artists';
import { genAlbumTitle, genSongTitle, NameLang } from './names';
import { randomCover } from './avatar';
import { aiProjectFinalNote } from './aimusic';
import { DJ_COLLABS, djById, djFee, type DjCollab } from './djs';
import { contractRecordingBlocker } from './contracts';
import {
  MAX_SONG_THEMES, MAX_SONG_GENRES, composeGenreMix, projectThemesOf, projectGenreMixOf, trackThemesOf, trackGenreMixOf,
  themeMixEffect, genreMixAffinity, producerGenreMatch, hardGenreShare, isHardGenreMix, commercialGenreHookBonus,
  genreFusionBonus, genreMixCohesionPenalty, themePreferenceMatch, isHolidayProject, mixHighlight, projectBaseStats,
  normalizeThemes, projectMixLabel,
} from './songmix';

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
  // r1022：支持流派家族（精确 1 / 家族 ~0.82 / 亲缘 ~0.74 / 同家族兄弟 ~0.58）
  return Math.min(1, genreAffinity(producer.genres ?? [], genre) * 1.05);
}

/** r69：企划多主题里是否有任一主题与某流派契合（兼容旧单主题；r1022 支持家族匹配） */
function projectThemeSynergyFor(project: Pick<Project, 'theme' | 'themes'>, genre: GenreId): boolean {
  return projectThemesOf(project).some((name) => genreMatches(THEME_MAP[name]?.synergy ?? [], genre));
}

export function producerFee(s: GameState, producer: Producer, type: ProjectType): number {
  const base = type === 'single' ? 10000 : type === 'ep' ? 28000 : 60000;
  const scale = dollarScale(s.date.year);
  return Math.round(base * producer.feeMult * (0.7 + producer.skill * 0.12) * scale / 100) * 100;
}

export function ghostWriterFee(s: GameState, type: ProjectType): number {
  const base = type === 'single' ? 6000 : type === 'ep' ? 18000 : 42000;
  return Math.round(base * dollarScale(s.date.year) / 100) * 100;
}

export function projectWeeks(type: ProjectType, approach: ProjectApproach, artist?: Pick<Artist, 'traits'>): number {
  const base = type === 'single' ? 2 : type === 'ep' ? 4 : 7;
  let w = base + APPROACH_MAP[approach].weekMod;
  if (artist && artist.traits.includes('perfectionist')) w += 1;
  return Math.max(1, w);
}

export function projectWeeklyCost(s: GameState, type: ProjectType, studioTier: number, producerSkill: number, approach: ProjectApproach): number {
  const base = type === 'single' ? 3200 : type === 'ep' ? 5200 : 8800;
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
  return genreMatches(imp.specialties, artist.genre);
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
  const prefix = (g?.name ?? artist.genre).replace('（大类）', '');
  return `${prefix}${kind} · ${second}`;
}

export interface CreateProjectParams {
  artistId: string;
  type: ProjectType;
  title?: string;
  genre?: GenreId;
  theme: string;
  themes?: string[]; // r69：多主题（最多 3 个，[0] 为主主题）
  genreMix?: GenreId[]; // r69：流派混搭（最多 3 个，[0] 为主流派）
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
  remixSourceKeys?: string[]; // 混音专辑：选中的具体旧作 / 单曲混音版本键
  djIds?: string[]; // 混音专辑：合作 DJ（可多选，也可只选一位）
  producerIds?: string[]; // 专辑/EP：合作制作人（可多选）
  openEnded?: boolean; // 不预设曲目数
  bundledRemix?: boolean; // 单曲：同时录制 Remix 版
}

export interface RemixSourceTrack {
  key: string; // `${releaseId}:${trackId}` 或 `${releaseId}:remix...`
  releaseId: string; releaseTitle: string; releaseYear: number; trackId: string; title: string;
  quality: number; hook: number; genre: GenreId; durationSec: number;
  isRemix?: boolean; mixLabel?: string;
}

/** 混音专辑的取材池：艺人所有已发行作品（专辑/EP/单曲）里的旧歌 + 单曲已做过的混音版（含预录 Remix / Maxi Remix）——混音专辑只重混旧作，不写新歌 */
export function remixSourcePool(s: GameState, artistId: string, releaseIds?: string[], keys?: string[]): RemixSourceTrack[] {
  const out: RemixSourceTrack[] = [];
  const seen = new Set<string>();
  const keySet = keys && keys.length > 0 ? new Set(keys) : null;
  for (const rel of s.releases) {
    if (rel.artistId !== artistId || !rel.launched) continue;
    if (rel.category === 'dvd' || rel.category === 'remix' || rel.editionType || rel.compilation) continue;
    if (releaseIds && releaseIds.length > 0 && !releaseIds.includes(rel.id)) continue;
    const proj = s.projects.find((x) => x.id === rel.projectId);
    if (!proj) continue;
    for (const tid of rel.trackIds) {
      const t = proj.tracks.find((x) => x.id === tid);
      if (!t) continue;
      const key = `${rel.id}:${tid}`;
      if (keySet && !keySet.has(key)) continue;
      const titleKey = `${rel.title}|${t.title}`;
      if (seen.has(titleKey)) continue;
      seen.add(titleKey);
      const fromRemixProj = proj.variant === 'remix';
      out.push({ key, releaseId: rel.id, releaseTitle: rel.title, releaseYear: rel.releaseYear, trackId: t.id, title: t.title, quality: t.quality, hook: t.hook, genre: t.genre ?? proj.genre, durationSec: t.durationSec, ...(fromRemixProj ? { isRemix: true, mixLabel: '已发行混音版' } : {}) });
    }
    if (rel.kind === 'single') {
      const mainTrack = proj.tracks.find((x) => x.id === rel.trackIds[0]) ?? proj.tracks[0];
      if (!mainTrack) continue;
      // 预录 Remix 版（单曲录制时同时录的 Remix 版本）
      if (proj.bundledRemix) {
        const key = `${rel.id}:bundle-remix`;
        if (!keySet || keySet.has(key)) {
          const br = proj.bundledRemix;
          const titleKey = `${rel.title}|${br.title}`;
          if (!seen.has(titleKey)) {
            seen.add(titleKey);
            out.push({ key, releaseId: rel.id, releaseTitle: rel.title, releaseYear: rel.releaseYear, trackId: `${mainTrack.id}:bundle-remix`, title: br.title, quality: br.quality, hook: br.hook, genre: br.genre ?? mainTrack.genre ?? proj.genre, durationSec: br.durationSec, isRemix: true, mixLabel: br.remixStyle ?? 'Remix' });
          }
        }
      }
      // 已发行过的 Maxi Remix / 请人 Remix / Feat. Remix（并入原版的混音版本）
      const hasMaxi = (rel.versions ?? []).some((v) => v.type === 'remix' || /Maxi Remix|冲榜盘|Remix|Club Mix/.test(v.label ?? ''));
      const hasSpecialRemix = (rel.specialsUsed && ((rel.specialsUsed as any).remix || (rel.specialsUsed as any).feat_remix));
      if (hasMaxi || hasSpecialRemix) {
        const key = `${rel.id}:maxi-remix`;
        if (!keySet || keySet.has(key)) {
          const title = `${mainTrack.title} (Maxi Remix)`;
          const titleKey = `${rel.title}|${title}`;
          if (!seen.has(titleKey)) {
            seen.add(titleKey);
            out.push({ key, releaseId: rel.id, releaseTitle: rel.title, releaseYear: rel.releaseYear, trackId: `${mainTrack.id}:maxi-remix`, title, quality: clamp(mainTrack.quality + 2, 10, 99), hook: clamp(mainTrack.hook + 3, 10, 99), genre: mainTrack.genre ?? proj.genre, durationSec: Math.round(mainTrack.durationSec * 1.3), isRemix: true, mixLabel: 'Maxi Remix' });
          }
        }
      }
    }
  }
  return out.sort((a, b) => (b.hook * 0.55 + b.quality * 0.45) - (a.hook * 0.55 + a.quality * 0.45));
}

/** 项目实际参与的制作人（主制作人 + 合作制作人） */
export function projectProducers(s: GameState, project: Pick<Project, 'producerId' | 'producerIds'>): Producer[] {
  const ids = [project.producerId, ...(project.producerIds ?? [])].filter((v, i, a) => !!v && a.indexOf(v) === i);
  const list = ids.map((id) => s.producers.find((p) => p.id === id)).filter((p): p is Producer => !!p);
  if (list.length === 0) { const f = s.producers[0]; if (f) return [f]; }
  return list;
}

/** 曲目越多，每周录制成本越高：每多 1 首在基础周成本上 +8% */
export const TRACK_WEEKLY_COST_STEP = 0.08;
export function projectTrackCostMult(project: Pick<Project, 'type' | 'tracks'>): number {
  if (project.type === 'single') return 1;
  return 1 + Math.max(0, project.tracks.length - 1) * TRACK_WEEKLY_COST_STEP;
}
export function projectWeeklyBill(project: Pick<Project, 'type' | 'tracks' | 'weeklyCost'>): number {
  return Math.round(project.weeklyCost * projectTrackCostMult(project));
}

/** 单曲企划加录 Remix 版的前期附加费 */
export function singleBundledRemixCost(s: GameState, producer: Producer): number {
  return Math.round(5500 * (0.75 + producer.skill * 0.12) * producer.feeMult * dollarScale(s.date.year) / 50) * 50;
}

export interface FeatCandidate {
  id: string; name: string; artistId?: string; external: boolean;
  fee: number; bonusQ: number; bonusH: number; note: string;
}

const EXTERNAL_FEAT_POOL: { name: string; tier: number; note: string }[] = [
  { name: 'Maya Sol', tier: 3, note: '流行电台当红女声，副歌辨识度极高' },
  { name: 'Leo Vance', tier: 3, note: 'R&B 创作才子，声线丝滑、自带流媒体粉丝' },
  { name: 'Nina Blue', tier: 3, note: '独立摇滚女主唱，乐评人缘极佳' },
  { name: 'King Rocco', tier: 3, note: '说唱圈话题王，跨圈话题度拉满' },
  { name: 'Ava Lux', tier: 3, note: '舞曲天后，夜店与电台通吃' },
  { name: 'Jax Rivers', tier: 3, note: '乡村新星，南方电台的宠儿' },
  { name: '小野寺凛', tier: 3, note: '亚洲创作歌手，跨市场导流能力强' },
  { name: 'Theo Hart', tier: 2, note: '另类流行新贵，性价比高' },
  { name: 'Carmen Sol', tier: 2, note: '拉丁流行歌手，拉美市场号召力强' },
  { name: 'Dizzy Dee', tier: 2, note: '地下说唱歌手，街头口碑硬' },
];

/** 可选的 Feat. 合作嘉宾：公司其他艺人 + 外援当红歌手 */
export function featCandidates(s: GameState, mainArtistId: string): FeatCandidate[] {
  const out: FeatCandidate[] = [];
  const scale = dollarScale(s.date.year);
  for (const a of s.artists) {
    if (a.id === mainArtistId) continue;
    if (a.rehab) continue;
    const fame = clamp(a.fame ?? 40, 5, 100);
    const bonusQ = 2 + Math.round(fame / 35);
    const bonusH = 2 + Math.round(fame / 30);
    const fee = Math.round((9000 + fame * 420) * scale / 50) * 50;
    out.push({ id: `artist:${a.id}`, name: a.name, artistId: a.id, external: false, fee, bonusQ, bonusH, note: `旗下艺人跨刀，${GENRE_MAP[a.genre]?.name ?? ''}歌手` });
  }
  EXTERNAL_FEAT_POOL.forEach((g, i) => {
    const fee = Math.round((g.tier >= 3 ? 65000 : 30000) * scale / 50) * 50;
    const bonusQ = g.tier >= 3 ? 4 : 2;
    const bonusH = g.tier >= 3 ? 5 : 3;
    out.push({ id: `guest:${i}`, name: g.name, external: true, fee, bonusQ, bonusH, note: g.note });
  });
  return out;
}

/** 给某首歌安排 / 取消 Feat. 嘉宾（仅未发行企划且未打单的曲目可改） */
export function collabSplitShare(type: 'feat' | 'duet' | 'and' | undefined): number {
  return type === 'duet' ? 0.5 : type === 'and' ? 0.3 : 0.15;
}
export function setTrackFeat(s: GameState, projectId: string, trackId: string, featId: string | null, collabType: 'feat' | 'duet' | 'and' = 'feat'): { ok: boolean; error?: string; message?: string; cost?: number } {
  const project = s.projects.find((p) => p.id === projectId);
  if (!project) return { ok: false, error: '找不到企划' };
  if (project.status === 'abandoned') return { ok: false, error: '企划已放弃' };
  if (project.releaseId || project.status === 'released') return { ok: false, error: '企划已经发行，不能再修改曲目合作嘉宾' };
  if (project.type === 'single' && project.tracks[0] && isTrackSingled(s, project, project.tracks[0])) return { ok: false, error: '单曲已经发行，不能再修改合作嘉宾' };
  const track = project.tracks.find((t) => t.id === trackId);
  if (!track) return { ok: false, error: '找不到该曲目' };
  if (isTrackSingled(s, project, track)) return { ok: false, error: '这首歌已作为单曲发行，不能再修改合作嘉宾' };
  // 先撤销旧 Feat.
  if (track.feat) {
    const old = track.feat;
    track.quality = Math.round(clamp(track.quality - old.bonusQ, 10, 99));
    track.hook = Math.round(clamp(track.hook - old.bonusH, 10, 99));
    delete track.feat;
  }
  if (!featId) { syncBundledRemixTitle(project); return { ok: true, message: `已取消《${track.title}》的 Feat. 合作` }; }
  const artist = s.artists.find((a) => a.id === project.artistId);
  const cand = featCandidates(s, project.artistId).find((x) => x.id === featId);
  if (!cand) return { ok: false, error: '找不到该合作嘉宾' };
  if (cand.artistId && cand.artistId === project.artistId) return { ok: false, error: '不能和自己合作' };
  const cType = collabType === 'duet' ? 'duet' : collabType === 'and' ? 'and' : 'feat';
  const feeMult = cType === 'duet' ? 1.4 : cType === 'and' ? 1.2 : 1;
  const finalFee = Math.round(cand.fee * feeMult / 50) * 50;
  const sharePct = cType === 'duet' ? '50%（对唱平分）' : cType === 'and' ? '30%（联合署名 &）' : '15%（客串 Feat.）';
  if (s.label.cash < finalFee) return { ok: false, error: `现金不足：邀请 ${cand.name} 合作需要 $${finalFee.toLocaleString()}` };
  s.label.cash -= finalFee; s.label.totalCosts += finalFee; project.totalCost += finalFee;
  track.quality = Math.round(clamp(track.quality + cand.bonusQ, 10, 99));
  track.hook = Math.round(clamp(track.hook + cand.bonusH, 10, 99));
  track.feat = { name: cand.name, artistId: cand.artistId, bonusQ: cand.bonusQ, bonusH: cand.bonusH, fee: finalFee, external: cand.external, collabType: cType };
  syncBundledRemixTitle(project);
  track.note = `${track.note ?? ''} 🤝 ${cType === 'duet' ? 'Duet 对唱' : cType === 'and' ? '& 联合' : 'Feat. 客串'} ${cand.name}：${cand.note}（质量 +${cand.bonusQ} / 抓耳 +${cand.bonusH}，分成 ${sharePct}）。`;
  project.notes.push({ absWeek: s.date.absWeek, year: s.date.year, week: s.date.week, text: `🤝 《${track.title}》邀请 ${cand.name} 跨刀 Feat.：${cand.note}（花费 $${cand.fee.toLocaleString()}，质量 +${cand.bonusQ} / 抓耳 +${cand.bonusH}）。` });
  if (project.notes.length > 60) project.notes.shift();
  if (cand.artistId) {
    const partner = s.artists.find((a) => a.id === cand.artistId);
    if (partner) { partner.happiness = clamp(partner.happiness + 1.5, 0, 100); partner.fame = clamp(partner.fame + 0.3, 0, 100); }
  } else if (artist) {
    artist.buzz = clamp((artist.buzz ?? 25) + 3, 0, 100);
  }
  return { ok: true, cost: finalFee, message: `《${track.title}》已确定与 ${cand.name} 合作（${cType === 'duet' ? 'Duet 对唱' : cType === 'and' ? '& 联合署名' : 'Feat. 客串'}，花费 $${finalFee.toLocaleString()}：质量 +${cand.bonusQ}、抓耳 +${cand.bonusH}；合作方分走艺人版税 ${sharePct}）` };
}

/** 曲目显示名（含 Feat.） */
export function trackDisplayTitle(t: { title: string; feat?: { name: string; collabType?: 'feat' | 'duet' | 'and' } }): string {
  if (!t.feat) return t.title;
  const ct = t.feat.collabType ?? 'feat';
  if (ct === 'duet') return `${t.title} (duet with ${t.feat.name})`;
  if (ct === 'and') return `${t.title} & ${t.feat.name}`;
  return `${t.title} (feat. ${t.feat.name})`;
}

/** 单曲主曲目改名/改 Feat. 后，同步预录 Remix 版标题 */
function syncBundledRemixTitle(project: Project): void {
  if (!project.bundledRemix) return;
  const main = project.tracks[0];
  if (!main) return;
  const style = project.bundledRemix.remixStyle ?? 'Remix';
  project.bundledRemix.title = `${trackDisplayTitle(main)} (${style})`;
}

/** 自定义曲目名：录制中/待发行/已发行专辑的未打单曲目均可改名（已发单曲会同步更新单曲标题） */
export function renameProjectTrack(s: GameState, projectId: string, trackId: string, rawTitle: string): { ok: boolean; error?: string; message?: string } {
  const project = s.projects.find((p) => p.id === projectId);
  if (!project) return { ok: false, error: '找不到企划' };
  if (project.status === 'abandoned') return { ok: false, error: '企划已放弃' };
  const track = project.tracks.find((t) => t.id === trackId);
  if (!track) return { ok: false, error: '找不到该曲目' };
  const newTitle = rawTitle.trim().slice(0, 40);
  if (!newTitle) return { ok: false, error: '曲名不能为空' };
  if (newTitle === track.title) return { ok: false, error: '新曲名与原名相同' };
  const dup = project.tracks.some((t) => t.id !== trackId && t.title.trim().toLowerCase() === newTitle.toLowerCase());
  if (dup) return { ok: false, error: '这张企划里已经有同名曲目了' };
  const old = track.title;
  track.title = newTitle;
  // r48：单曲企划只有这一首主打歌——改名时企划标题同步，避免「企划一个名、点进去另一首歌」
  if (project.type === 'single') project.title = newTitle;
  syncBundledRemixTitle(project);
  // 已作为单曲发行的曲目：同步更新对应单曲标题（若同时是专辑标题曲也更新专辑标题？保持专辑标题不动，避免打乱榜单历史）
  const rel = s.releases.find((r) => r.kind === 'single' && r.projectId === project.id && r.trackIds[0] === track.id);
  if (rel) rel.title = newTitle;
  project.notes.push({ absWeek: s.date.absWeek, year: s.date.year, week: s.date.week, text: `✏️ 曲目改名：《${old}》→《${newTitle}》。` });
  if (project.notes.length > 60) project.notes.shift();
  return { ok: true, message: `曲目已改名为《${newTitle}》` };
}

export function computeUpfrontCost(s: GameState, producer: Producer, type: ProjectType, ghost: boolean): number {
  return producerFee(s, producer, type) + (ghost ? ghostWriterFee(s, type) : 0);
}

/** 去掉曲名末尾的旧混音/版本括号后缀（如 "(DJ Nova Club Mix)" / "(Maxi Remix)" / "(Extended 12\" Mix)"），避免重混后出现重复括号 */
function stripMixSuffix(title: string): string {
  return title.replace(/\s*[（(][^()（）]*(Mix|Remix|Version|Edit|Instrumental|Dub|Jam)[^()（）]*[)）]\s*$/i, '');
}

/** 开放式录制：每周录一首新歌（专辑/EP 可跨曲风、轮换多位制作人；混音专辑按选定旧作/单曲混音与合作 DJ 出 Mix） */
export function rollOpenEndedTrack(s: GameState, rng: Rng, project: Project, artist: Artist): Track | null {
  const producers = projectProducers(s, project);
  const prod = producers[project.tracks.length % Math.max(1, producers.length)] ?? producers[0] ?? fallbackProducer(project);
  if (project.variant === 'remix') {
    const pool = remixSourcePool(s, artist.id, project.remixSourceReleaseIds, project.remixSourceKeys);
    if (pool.length === 0) return null;
    const djs = (project.djIds ?? []).map((id) => djById(id)).filter((d): d is DjCollab => !!d);
    const djsUse = djs.length > 0 ? djs : [DJ_COLLABS[0]];
    const usedTitles = new Set<string>([...s.releases.map((r) => r.title), ...s.projects.map((p) => p.title), ...project.tracks.map((t) => t.title), ...s.projects.flatMap((p) => p.tracks.map((t) => t.title))]);
    let src: RemixSourceTrack | null = null;
    let dj: DjCollab = djsUse[0];
    let style = '';
    let title = '';
    for (let tries = 0; tries < 48; tries++) {
      const idx = project.tracks.length + tries;
      const sCandidate = pool[idx % pool.length];
      const dCandidate = djsUse[(Math.floor(idx / pool.length) + tries) % djsUse.length];
      const st = dCandidate.styles[(idx + dCandidate.name.length) % dCandidate.styles.length];
      // 若素材本身已是混音版本（预录 Remix / Maxi Remix / 混音专辑单曲），去掉旧 Mix 后缀再套上新 DJ 的 Mix 名，避免出现重复括号后缀
      const baseName = stripMixSuffix(sCandidate.title);
      let t = `${baseName} (${dCandidate.name} ${st})`;
      if (tries >= 40 && usedTitles.has(t)) t = `${baseName} (${dCandidate.name} ${st} ${Math.floor(tries / 8) + 2})`;
      if (!usedTitles.has(t) || tries >= 40) { src = sCandidate; dj = dCandidate; style = st; title = t; break; }
    }
    if (!src) { src = pool[0]; dj = djsUse[0]; style = dj.styles[0]; title = `${stripMixSuffix(src.title)} (${dj.name} ${style})`; }
    const baseMain = trackBase(s, project, artist, prod, src.genre);
    const djMatch = genreAffinity(dj.genres ?? [], src.genre) >= 0.5 || genreAffinity(dj.genres ?? [], project.genre) >= 0.5;
    const q = Math.round(clamp(src.quality * 0.7 + baseMain.q * 0.3 + dj.skill * 1.5 * (djMatch ? 1.15 : 0.72) + (src.isRemix ? 2 : 0) + (project.approach === 'experimental' ? 2.5 : 0) + rng.range(-4, 4), 20, 98));
    const h = Math.round(clamp(src.hook * 0.78 + baseMain.h * 0.22 + dj.skill * 0.8 * (djMatch ? 1.1 : 0.8) + (src.isRemix ? 1 : 0) + rng.range(-3, 3), 20, 98));
    const tone = ['Club Mix', 'Extended 12" Mix', 'Dance Remix', 'House Remix', 'Groove Mix'].some((x) => style.includes(x.split(' ')[0])) ? '舞池律动强化' : style.includes('Acoustic') || style.includes('Slow') ? '原声/慢板重新编配' : style.includes('Instrumental') ? '纯器乐重编' : style.includes('Dub') ? '回声与低音空间感强化' : '电台更顺耳的结构重排';
    const mixTitle = title;
    const track: Track = {
      id: `tk${s.seq++}`, title: mixTitle, trackNo: project.tracks.length + 1, quality: q, hook: h,
      durationSec: Math.round(src.durationSec * (style.includes('Extended') || style.includes('12"') || style.includes('Club') ? rng.range(1.25, 1.6) : rng.range(0.82, 1.08))),
      note: `🎛️ 重混自《${src.releaseTitle}》（${src.releaseYear}）的《${src.title}》${src.isRemix ? '（在已有混音版本上再重混）' : ''}：${dj.name}（${dj.title}）操刀 ${style} · ${tone}${djMatch ? '' : '（DJ 非擅长曲风，重混略显生硬）'}。`,
      genre: src.genre, producerId: project.producerId, producerName: dj.name, spark: '混音改编', sparkTier: 0,
      sparkNote: `${style}：${tone}，保留原曲记忆点同时换上新律动。`, addedAbsWeek: s.date.absWeek,
    };
    project.tracks.push(track);
    project.trackCount = project.tracks.length;
    project.notes.push({ absWeek: s.date.absWeek, year: s.date.year, week: s.date.week, text: `🎛️ 新完成混音：《${mixTitle}》——${dj.name} 操刀 ${style}（质 ${q} / 钩 ${h}），重混自《${src.releaseTitle}》的《${src.title}》，当前共 ${project.tracks.length} 首。` });
    if (project.notes.length > 60) project.notes.shift();
    return track;
  }
  const isTitle = project.tracks.length === 0 && project.type !== 'single';
  let g: GenreId = project.genre;
  const year = s.date.year;
  const allowVariety = project.type !== 'single' && project.tracks.length > 0;
  const varietyChance = project.approach === 'experimental' ? 0.5 : project.approach === 'standard' ? 0.3 : 0.22;
  if (allowVariety && rng.chance(varietyChance)) {
    const usedG = new Set(project.tracks.map((t) => t.genre ?? project.genre));
    const projectMix = projectGenreMixOf(project);
    const candidates = availableGenres(year).map((x) => x.id).filter((x) => !projectMix.includes(x) && !usedG.has(x));
    if (candidates.length > 0) {
      const weightFor = (cg: GenreId): number => {
        const a = artist.affinity[cg] ?? 38;
        let w = Math.max(0.05, (a - 30) / 55);
        if (producerMatch(prod, cg)) w += 0.6;
        if (projectThemeSynergyFor(project, cg)) w += 0.35;
        w += Math.max(0, genreFit(cg, year) - 0.7) * 0.6;
        return w;
      };
      g = rng.weighted(candidates.map((cg) => ({ value: cg, weight: weightFor(cg) })));
    }
  }
  const { track } = rollProjectTrack(s, rng, project, artist, { genre: g, producer: prod, isTitle, title: isTitle ? project.title : undefined });
  project.tracks.push(track);
  project.trackCount = project.tracks.length;
  project.notes.push({ absWeek: s.date.absWeek, year: s.date.year, week: s.date.week, text: `🎼 新录一曲：《${track.title}》（${GENRE_MAP[g]?.name ?? g} · 制作人 ${prod.name}）——质 ${track.quality} / 钩 ${track.hook}${track.spark ? ` · ${track.spark}` : ''}，当前共 ${project.tracks.length} 首。` });
  if (project.notes.length > 60) project.notes.shift();
  return track;
}

/* ------------------------------- r57：同一艺人的录制企划队列 -------------------------------
 * 玩家可以同时为同一位艺人排多个录制企划：每周按创建顺序（s.projects 数组顺序）逐个录制——
 * 队首企划正常推进并计每周成本 / 体力；其余企划处于「⏳ 排队中」，不产生周成本、不耗体力，队首完成或被取消后自动接上。 */
export const RECORDING_QUEUE_MAX = 8;

/** 某艺人当前所有录制中（含排队）的企划，按创建顺序排列 */
export function recordingQueueOf(s: GameState, artistId: string): Project[] {
  return s.projects.filter((p) => p.artistId === artistId && p.status === 'recording');
}

export interface ProjectQueueInfo {
  active: boolean;      // 是否队首（正在录制）
  position: number;     // 队列位置（1 = 正在录制；0 = 不在队列里，例如已完成/已取消）
  total: number;        // 该艺人录制队列总长度
  aheadCount: number;   // 前面还有几个企划
  activeId?: string;    // 正在录制的企划 id
  activeTitle?: string; // 正在录制的企划标题
  prevTitle?: string;   // 紧挨在它前面的企划标题（轮到它之前需要等谁）
}

export function projectQueueInfo(s: GameState, projectId: string): ProjectQueueInfo {
  const p = s.projects.find((x) => x.id === projectId);
  if (!p) return { active: false, position: 0, total: 0, aheadCount: 0 };
  const q = recordingQueueOf(s, p.artistId);
  const idx = q.findIndex((x) => x.id === projectId);
  if (idx < 0) return { active: p.status === 'recording', position: 0, total: q.length, aheadCount: 0 };
  const head = q[0];
  return {
    active: idx === 0, position: idx + 1, total: q.length, aheadCount: idx,
    activeId: head.id, activeTitle: head.title, prevTitle: idx > 0 ? q[idx - 1].title : undefined,
  };
}

/** 完成开放式录制：玩家随时可点「完成录制」，当前已录曲目即为专辑曲目（不预设数量） */
export function finishOpenProject(s: GameState, rng: Rng, project: Project, artist: Artist): { ok: boolean; error?: string } {
  if (project.status !== 'recording') return { ok: false, error: '只有正在录制的企划可以完成录制' };
  const q = recordingQueueOf(s, project.artistId);
  const idx = q.findIndex((x) => x.id === project.id);
  if (idx > 0) return { ok: false, error: `《${q[0]?.title ?? '前一个企划'}》还在录制中：同一艺人的企划按顺序录制，轮到《${project.title}》时才能完成。` };
  if (project.tracks.length === 0) return { ok: false, error: '还没有录下任何曲目：先等下周录出新歌，或用「收歌/加录」录一首' };
  finalizeProject(s, project, artist, rng);
  return { ok: true };
}

export function createProject(s: GameState, rng: Rng, params: CreateProjectParams, report?: FinanceReport): { ok: boolean; error?: string; project?: Project } {
  const artist = s.artists.find((a) => a.id === params.artistId);
  if (!artist) return { ok: false, error: '找不到该艺人' };
  const recBlock = contractRecordingBlocker(artist, s.date.absWeek);
  if (recBlock) return { ok: false, error: recBlock };
  // r57：同一艺人可同时排多个企划，按创建顺序逐个录制（队首推进，其余排队等待）
  const queueBefore = recordingQueueOf(s, artist.id);
  if (queueBefore.length >= RECORDING_QUEUE_MAX) {
    return { ok: false, error: `该艺人的录制队列已满（最多 ${RECORDING_QUEUE_MAX} 个企划），请等前面的企划完成或取消后再排。` };
  }
  const queueNote = queueBefore.length > 0
    ? `（⏳ 排队第 ${queueBefore.length + 1} 位：等《${queueBefore[queueBefore.length - 1].title}》录完后自动开始；排队期间不产生周成本、不消耗体力）`
    : '';
  const producer = s.producers.find((p) => p.id === params.producerId) ?? s.producers.find((p) => (params.producerIds ?? []).includes(p.id));
  if (!producer) return { ok: false, error: '找不到该制作人' };
  const type = params.type;
  const variant = params.variant;
  const openEnded = !!params.openEnded && type !== 'single';
  if (variant === 'remix' && s.date.year < 1980) return { ok: false, error: '混音专辑（The Remixes）从 1980 年前后才开始出现，当前年份尚早。' };
  let remixPool: RemixSourceTrack[] = [];
  if (variant === 'remix') {
    remixPool = remixSourcePool(s, artist.id, params.remixSourceReleaseIds, params.remixSourceKeys);
    if (openEnded) {
      if (remixPool.length < 1) return { ok: false, error: '混音专辑是把旧作（或之前单曲的混音版）拿来重混：目前没有可选素材。先发行单曲/专辑再来做 Remix 吧。' };
    } else if (remixPool.length < 5) {
      return { ok: false, error: `混音专辑是把艺人已发行的旧歌拿来重混（不是写新歌）：至少需要 5 首已发行曲目，目前只有 ${remixPool.length} 首。先发行专辑或单曲再来做 Remix 吧。` };
    }
  }
  if (variant === 'live') return { ok: false, error: '现场专辑必须在演唱会/巡演中录制：先在巡演里选定录制场，等该场演完后在巡演页制作现场专辑（或到制作企划发行）。' };
  // r69：流派混搭（1–3 个，主流派占最大权重）+ 主题多选（1–3 个，第一个为主主题）
  const primaryGenreInput = params.genre ?? artist.genre;
  const genreMix = variant === 'remix'
    ? [primaryGenreInput]
    : composeGenreMix(primaryGenreInput, params.genreMix && params.genreMix.length ? params.genreMix : [primaryGenreInput], { year: s.date.year, fallback: artist.genre });
  const genre = genreMix[0];
  const rawThemes = params.themes && params.themes.length ? params.themes : [params.theme];
  const themes = variant === 'remix' ? [] : normalizeThemes(rawThemes, params.theme, false);
  // 专辑/EP 可多选制作人：主制作人 + 合作制作人；额外制作人收 50% 合作制作费
  const extraProducers = (params.producerIds ?? [])
    .map((id) => s.producers.find((p) => p.id === id))
    .filter((p): p is Producer => !!p && p.id !== producer.id)
    .filter((p, i, a) => a.findIndex((x) => x.id === p.id) === i);
  const producerIds = [producer.id, ...extraProducers.map((p) => p.id)];
  const avgSkill = producerIds.reduce((t, id) => t + (s.producers.find((p) => p.id === id)?.skill ?? producer.skill), 0) / producerIds.length;
  const coProducerFee = extraProducers.reduce((t, p) => t + Math.round(producerFee(s, p, type) * 0.5 / 100) * 100, 0);
  const remixAddon = params.bundledRemix && type === 'single' ? singleBundledRemixCost(s, producer) : 0;
  // 混音专辑：合作 DJ（可多选，也可只选一位；未选则默认一位；前期按每位 DJ 收取混音制作费）
  let djIds: string[] = [];
  let djCost = 0;
  if (variant === 'remix') {
    djIds = (params.djIds ?? []).filter((id, i, a) => !!djById(id) && a.indexOf(id) === i);
    if (djIds.length === 0) djIds = [DJ_COLLABS[0].id];
    if (params.djIds && params.djIds.length > 0) {
      djCost = djIds.reduce((t, id) => { const d = djById(id); return t + (d ? djFee(s, d) : 0); }, 0);
    }
  }
  const upfront = computeUpfrontCost(s, producer, type, params.ghostWriter) + coProducerFee + remixAddon + djCost;
  // r47：周推进中的自动立项把预付费记入当周财报（周终统一结算现金）；玩家手动立项（无 report）仍立即扣款
  const availCash = s.label.cash + (report ? report.revenueTotal - report.costTotal : 0);
  if (availCash < upfront) return { ok: false, error: `现金不足：需要支付制作人/预付费 $${upfront.toLocaleString()}。` };
  if (report) { report.production += upfront; report.costTotal += upfront; report.divisions.label.costs += upfront; }
  else { s.label.cash -= upfront; s.label.totalCosts += upfront; }

  const lang: NameLang = params.lang ?? (/[\u4e00-\u9fff]/.test(s.label.name) || rng.chance(0.12) ? 'zh' : 'en');
  const usedTitles = new Set<string>([...s.releases.map((r) => r.title), ...s.projects.map((p) => p.title), ...s.projects.flatMap((p) => p.tracks.map((t) => t.title))]);
  let title = params.title?.trim();
  if (!title) {
    if (variant === 'remix') title = `${genAlbumTitle(rng, { used: usedTitles, lang, artistName: artist.name })} (The Remixes)`;
    else title = type === 'single' ? genSongTitle(rng, { used: usedTitles, lang, genre }) : genAlbumTitle(rng, { used: usedTitles, lang, artistName: artist.name });
  }
  const maxRemix = Math.min(12, Math.max(5, remixPool.length));
  const trackCount = type === 'single' ? 1 : openEnded ? 0 : variant === 'remix' ? clamp(params.trackCount ?? Math.min(8, remixPool.length), 5, maxRemix) : clamp(params.trackCount ?? defaultTrackCount(type, rng), type === 'ep' ? 3 : 6, type === 'ep' ? 8 : 16);
  let weeksTotal = projectWeeks(type, params.approach, artist);
  if (variant) weeksTotal = Math.max(3, Math.round(weeksTotal * 0.75));
  let weeklyCost = projectWeeklyCost(s, type, params.studioTier, avgSkill, params.approach);
  if (extraProducers.length > 0) weeklyCost = Math.round(weeklyCost * (1 + 0.08 * extraProducers.length));
  const explicitPlan = params.explicitPlan ?? 'clean';
  if (explicitPlan === 'both') weeklyCost = Math.round(weeklyCost * 1.12);
  const energyDrain = type === 'single' ? 5 : type === 'ep' ? 8 : 11;
  const autoRelease = params.autoRelease ?? false;
  const selectedKeys = variant === 'remix'
    ? (openEnded
      ? (params.remixSourceKeys && params.remixSourceKeys.length > 0 ? params.remixSourceKeys.filter((k) => remixPool.some((x) => x.key === k)) : remixPool.map((x) => x.key))
      : Array.from(new Set(remixPool.slice(0, trackCount).map((x) => x.key))))
    : undefined;
  const selectedReleaseIds = variant === 'remix'
    ? Array.from(new Set(remixPool.filter((x) => (selectedKeys ?? []).includes(x.key)).map((x) => x.releaseId)))
    : undefined;
  const themeName = themes[0] ?? '';

  const project: Project = {
    id: `pr${s.seq++}`,
    artistId: artist.id,
    title,
    type,
    variant,
    remixSourceReleaseIds: selectedReleaseIds,
    remixSourceKeys: variant === 'remix' && openEnded ? selectedKeys : undefined,
    djIds: variant === 'remix' ? djIds : undefined,
    producerIds: extraProducers.length > 0 ? producerIds : undefined,
    openEnded: openEnded || undefined,
    makeRemix: type === 'single' && !!params.bundledRemix ? true : undefined,
    genre,
    theme: themeName,
    themes,
    genreMix,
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
      text: `企划启动：${artist.name} 携手制作人 ${producerIds.map((id) => s.producers.find((p) => p.id === id)?.name ?? '').filter(Boolean).join('、')}，在「${STUDIO_TIERS[clamp(params.studioTier, 0, 2)].name}」开始录制${variant === 'remix' ? `混音专辑（Remix · 合作 DJ：${djIds.map((id) => djById(id)?.name ?? '').join('、')}）` : `${themes.some((t) => THEME_MAP[t]?.holiday) ? '节日主题' : `「${themes.join(' × ') || '无'}」主题`}（${genreMix.map((g) => GENRE_MAP[g]?.name ?? g).join(' × ')}）的${type === 'single' ? '单曲' : type === 'ep' ? 'EP' : '专辑'}`}。${openEnded ? '不预设曲目数：录制期间每周录出新歌，曲目越多每周成本越高，录到满意可随时点「完成录制」。' : ''}${type === 'single' && params.bundledRemix ? ' 同时录制 Remix 版。' : ''}${queueNote}`,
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
  // 开放式录制：开工即录下第一首歌（标题曲/首支 Mix）；排队中的企划等轮到它开始录制的那一周再录第一首
  if (openEnded && queueBefore.length === 0) rollOpenEndedTrack(s, rng, project, artist);
  return { ok: true, project };
}

/** 估算作品质量（用于企划向导预览） */
export interface EstimateProjectQualityOpts {
  s: GameState; artist: Artist; producer: Producer; genre: GenreId; genreMix?: GenreId[]; themes?: string[]; themeName?: string;
  studioTier: number; approach: ProjectApproach; ghost: boolean;
  likesTheme?: boolean; explicitPlan?: 'clean' | 'explicit' | 'both';
}

/** r69：质量/抓耳预览（与 trackBase / finalizeProject 共用 songmix 的多主题与流派混搭公式） */
export function estimateProjectQuality(opts: EstimateProjectQualityOpts): { quality: number; hook: number } {
  const mix = composeGenreMix(opts.genre, opts.genreMix && opts.genreMix.length ? opts.genreMix : [opts.genre], { fallback: opts.genre });
  const themes = normalizeThemes(opts.themes && opts.themes.length ? opts.themes : [opts.themeName ?? THEMES[0].name], opts.themeName, false);
  const base = projectBaseStats({
    artist: opts.artist, producer: opts.producer, themes, genreMix: mix, studioTier: opts.studioTier, approach: opts.approach, ghost: opts.ghost,
  });
  let quality = base.q + (imprintMatch(opts.s, opts.artist) ? 4 : 0) + (opts.likesTheme ? 3 : 0);
  let hook = base.h + (opts.likesTheme ? 2 : 0);
  if (opts.explicitPlan === 'both') hook += 1;
  if (opts.explicitPlan === 'explicit' && isHardGenreMix(mix)) quality += 2;
  return { quality: Math.round(clamp(quality, 15, 97)), hook: Math.round(clamp(hook, 15, 97)) };
}

/** 旧签名兼容：单主题 + 单流派 */
export function estimateQuality(s: GameState, artist: Artist, genre: GenreId, themeName: string, producer: Producer, studioTier: number, approach: ProjectApproach, ghost: boolean): { quality: number; hook: number } {
  return estimateProjectQuality({ s, artist, producer, genre, genreMix: [genre], themes: [themeName], themeName, studioTier, approach, ghost });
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
  const trackMix = genre === project.genre ? projectGenreMixOf(project) : [genre];
  const matchW = producerGenreMatch(producer, trackMix);
  const match = matchW >= 0.5;
  const aff = genreMixAffinity(artist, trackMix);
  const themes = projectThemesOf(project);
  const themeLabel = themes.join(' × ') || project.theme;
  const synergy = themes.some((name) => genreMatches(THEME_MAP[name]?.synergy ?? [], genre));
  let score = (aff - 58) / 70 + (match ? 0.42 : matchW > 0 ? 0.1 : -0.28) + (artist.creativity - 50) / 260 + (synergy ? 0.18 : 0);
  if (isNewGenre) score += 0.26; // 跨流派碰撞
  if (trackMix.length >= 2) score += 0.12; // r69：单曲内流派混搭的融合火花
  if (isOtherProducer) score += match ? 0.16 : -0.08; // 制作人碰撞：擅长该曲风才有火花
  if (artist.kind === 'band' && match) score += 0.08;
  if (project.approach === 'experimental') score += 0.1;
  score += rng.range(-0.42, 0.5);
  let tier: SparkResult['tier'] = 0;
  if (score >= 0.95) tier = 3; else if (score >= 0.55) tier = 2; else if (score >= 0.15) tier = 1; else if (score < -0.2) tier = -1;
  const bonus = tier === 3 ? { q: 7, h: 6 } : tier === 2 ? { q: 4, h: 3 } : tier === 1 ? { q: 2, h: 1 } : tier === -1 ? { q: -3, h: -2 } : { q: 0, h: 0 };
  const gName = GENRE_MAP[genre]?.name ?? genre;
  const mixLabel = trackMix.map((g) => GENRE_MAP[g]?.name ?? g).join('×');
  const crossGenre = isNewGenre && hasOtherGenre;
  const fusion = trackMix.length >= 2;
  let label: string;
  let note: string;
  if (tier === 3) {
    label = crossGenre && isOtherProducer && match ? `${gName}×${producer.title} 跨界神级火花`
      : crossGenre ? `${gName} 跨流派神级火花`
      : fusion ? `${mixLabel} 混搭神级火花`
      : isOtherProducer && match ? `${producer.name}×${gName} 制作人神级火花`
      : synergy ? `「${themeLabel}」×${gName} 灵感神级火花` : `${gName} 神级火花`;
    note = `🌟 神级火花！${artist.name} 与制作人 ${producer.name}（${producer.title}）在${gName}里撞出了意想不到的化学反应（质量 +7 / 抓耳 +6）。`;
  } else if (tier === 2) {
    label = crossGenre && isOtherProducer && match ? `${gName}×${producer.title} 跨界火花`
      : crossGenre ? `${gName} 跨流派火花`
      : fusion ? `${mixLabel} 混搭火花`
      : isOtherProducer && match ? `${producer.name}×${gName} 制作人火花`
      : synergy ? `「${themeLabel}」×${gName} 灵感火花` : `${gName} 亮眼火花`;
    note = `✨ 亮眼火花：${gName}${isOtherProducer ? ` 与制作人 ${producer.name} 的碰撞` : ''}擦出了亮眼的灵感（质量 +4 / 抓耳 +3）。`;
  } else if (tier === 1) {
    label = crossGenre ? `${gName} 跨流派火花` : fusion ? `${mixLabel} 混搭火花` : isOtherProducer ? `${producer.name} 碰撞火花` : synergy ? `${themeLabel} 主题灵感火花` : '不错火花';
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

/** 曲目基础质量/抓耳（r69：按主题多选 × 流派混搭的加权公式；单主题/单流派与旧版一致） */
function trackBase(s: GameState, project: Project, artist: Artist, producer: Producer, genre: GenreId, genreMixOverride?: GenreId[]): { q: number; h: number } {
  const mix = genreMixOverride && genreMixOverride.length > 0
    ? genreMixOverride
    : (genre === project.genre ? projectGenreMixOf(project) : [genre]);
  const base = projectBaseStats({
    artist, producer, themes: projectThemesOf(project), genreMix: mix,
    studioTier: project.studioTier, approach: project.approach, ghost: project.ghostWriter,
  });
  return { q: base.q + (imprintMatch(s, artist) ? 4 : 0), h: base.h };
}

export interface RollTrackOpts {
  genre: GenreId;
  genreMix?: GenreId[]; // r69：指定该曲流派混搭（缺省：主流派继承企划 mix，异流派曲目为单流派）
  producer: Producer;
  isTitle?: boolean;
  title?: string;
  allowSpark?: boolean;
}

/** 录制/收歌一首曲目：曲风与制作人可各自不同，并结算火花 */
export function rollProjectTrack(s: GameState, rng: Rng, project: Project, artist: Artist, opts: RollTrackOpts): { track: Track; spark: SparkResult | null } {
  const { genre, producer } = opts;
  const trackMix = opts.genreMix && opts.genreMix.length
    ? composeGenreMix(opts.genreMix[0], opts.genreMix, { fallback: genre })
    : (genre === project.genre ? projectGenreMixOf(project) : [genre]);
  const primaryGenre = trackMix[0] ?? genre;
  const trackThemes = projectThemesOf(project);
  const app = APPROACH_MAP[project.approach] ?? APPROACH_MAP.standard;
  const base = trackBase(s, project, artist, producer, genre, trackMix);
  const lang: NameLang = /[\u4e00-\u9fff]/.test(project.title) || /[\u4e00-\u9fff]/.test(artist.name) ? 'zh' : 'en';
  const used = new Set<string>([...s.releases.map((r) => r.title), ...s.projects.map((p) => p.title), ...s.projects.flatMap((p) => p.tracks.map((t) => t.title)), ...project.tracks.map((t) => t.title)]);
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
  const title = opts.title?.trim() || (isTitle ? project.title : genSongTitle(rng, { used, lang, genre: primaryGenre }));
  const track: Track = {
    id: `tk${s.seq++}`,
    title,
    trackNo: project.tracks.length + 1,
    quality,
    hook,
    durationSec: rollTrackDuration(rng, s.date.year, primaryGenre, { single: project.type === 'single' }),
    note: hl.join('，') + '。' + (spark ? ' ' + spark.note : ''),
    genre: primaryGenre,
    genreMix: trackMix,
    theme: trackThemes[0] ?? project.theme,
    themes: trackThemes,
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
  const isRemix = project.variant === 'remix';
  // r69：多主题 × 流派混搭；混音专辑不设主题/混搭
  const themes = isRemix ? [] : projectThemesOf(project);
  const genreMix = projectGenreMixOf(project);
  const trackThemes = isRemix ? [] : themes;
  const themeFx = themeMixEffect(themes, genreMix, project.theme);
  const matchW = producer ? producerGenreMatch(producer, genreMix) : 0;
  const match = matchW >= 0.5 ? 1 : 0;
  const app = APPROACH_MAP[project.approach] ?? APPROACH_MAP.standard;
  const prod = producer ?? fallbackProducer(project);
  const themeLabel = themeFx.label || project.theme;

  // 整体性（专辑/EP 更重要）
  let cohesion = 74 + producerSkill * 2 + (match ? 5 : -3) + (project.studioTier * 2) + (themeFx.synergy ? 8 : -5)
    + themeFx.cohesion + genreMixCohesionPenalty(genreMix)
    + (project.approach === 'polish' ? 6 : project.approach === 'experimental' ? -5 : project.approach === 'rush' ? -4 : 0)
    + (imprintMatch(s, artist) ? 3 : 0) + rng.range(-5, 5);
  if (themeFx.holiday) cohesion += 3;

  const baseMain = trackBase(s, project, artist, prod, project.genre, genreMix);
  const baseQuality = baseMain.q;
  const baseHook = baseMain.h;

  // 开放式录制（不预设曲目数）：曲目在录制期间已逐首录好，这里保留全部已录曲目；
  // 旧式固定曲目数企划（AI/旧存档/测试）仍按计划曲目数在完成时批量生成。
  const preTracks = [...project.tracks];
  const open = !!project.openEnded;
  const tracks: Track[] = open ? [...preTracks] : [];
  project.tracks = tracks;
  const allowVariety = project.type !== 'single' && !project.variant && project.trackCount >= 5;
  const year = s.date.year;
  const candidateGenres = availableGenres(year).map((g) => g.id).filter((g) => g !== project.genre);
  const weightForGenre = (g: GenreId): number => {
    const a = artist.affinity[g] ?? 38;
    let w = Math.max(0.05, (a - 30) / 55);
    if (producer) w += producerMatch(producer, g) * 0.6;
    if (projectThemeSynergyFor(project, g)) w += 0.35;
    w += Math.max(0, genreFit(g, year) - 0.7) * 0.6;
    return w;
  };
  const varietyChance = project.approach === 'experimental' ? 0.6 : project.approach === 'standard' ? 0.36 : 0.28;
  let remixNote = '';
  if (open) {
    if (isRemix) {
      const relTitles = Array.from(new Set((project.remixSourceReleaseIds ?? []).map((id) => s.releases.find((r) => r.id === id)?.title).filter((x): x is string => !!x)));
      remixNote = `🎛️ 混音专辑录制完成：共重混 ${tracks.length} 首 Mix${relTitles.length ? `（含 ${relTitles.join('、')}）` : ''}——不是全新写的新歌。`;
    }
  } else {
    if (isRemix) {
      // 旧式固定曲目数混音专辑：只重混艺人已发行的旧作（含单曲混音版本；同一首歌最多做两个不同 Mix；不生成全新歌曲）
      const srcPool = remixSourcePool(s, artist.id, project.remixSourceReleaseIds, project.remixSourceKeys);
      const MIX_STYLES = ['Club Mix', 'Extended Mix', 'Radio Edit', 'Dub Mix', '12" Version', 'Dance Remix', 'House Remix', 'Groove Mix', 'Instrumental', 'Acoustic Remix'];
      const usedTitle = new Set<string>([...s.releases.map((r) => r.title), ...s.projects.map((p) => p.title)]);
      const picks: { src: RemixSourceTrack; style: string; title: string }[] = [];
      const usedCount = new Map<string, number>();
      let guard = 0;
      while (picks.length < project.trackCount && srcPool.length > 0 && guard < 80) {
        guard++;
        const src = srcPool[picks.length % srcPool.length];
        const c = usedCount.get(src.trackId) ?? 0;
        if (c >= 2) continue;
        usedCount.set(src.trackId, c + 1);
        const style = MIX_STYLES[(c + picks.length + src.title.length) % MIX_STYLES.length];
        const t = `${stripMixSuffix(src.title)} (${style})`;
        if (usedTitle.has(t) && picks.length < 40) continue;
        usedTitle.add(t);
        picks.push({ src, style, title: t });
      }
      for (let i = 0; i < picks.length; i++) {
        const { src, style, title } = picks[i];
        const q = Math.round(clamp(src.quality * 0.7 + baseMain.q * 0.3 + producerSkill * 1.4 * (match ? 1.15 : 0.7) + (project.approach === 'experimental' ? 2.5 : 0) + rng.range(-4, 4), 20, 98));
        const h = Math.round(clamp(src.hook * 0.78 + baseMain.h * 0.22 + producerSkill * 0.7 + rng.range(-3, 3), 20, 98));
        const g = src.genre;
        const tone = ['Club Mix', 'Extended Mix', 'Dance Remix', 'House Remix', 'Groove Mix'].includes(style) ? '舞池律动强化' : style === 'Acoustic Remix' ? '原声重新编配' : style === 'Instrumental' ? '纯器乐重编' : '电台更顺耳的结构重排';
        tracks.push({
          id: `tk${s.seq++}`, title, trackNo: i + 1, quality: q, hook: h,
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
      // r48：每首歌单独录制的「单曲企划」里，老板填的歌名（project.title）就是这首歌的曲名——企划标题、主曲目名、
      // 筹备发行与发行标题三处统一，不再出现「企划叫 holiday、点进去变成另一首歌」的错位；不改变原有单曲质量/抓耳加成。
      const mainTitle = isTitle || (i === 0 && project.type === 'single') ? project.title : undefined;
      const { track } = rollProjectTrack(s, rng, project, artist, { genre: g, producer: prod, isTitle, title: mainTitle });
      tracks.push(track);
      if (tracks.length >= 48) break;
    }
  }
  // 合并录制期间通过「收歌/加录」加入的曲目（保留其自选曲风/制作人/火花），重新编号
  const allTracks = open ? tracks : [...tracks, ...preTracks];
  allTracks.forEach((t, i) => {
    t.trackNo = i + 1;
    if (!t.themes) t.themes = t.theme ? [t.theme] : trackThemes;
    if (!t.theme) t.theme = t.themes[0] ?? project.theme;
    if (!t.genreMix) t.genreMix = t.genre && t.genre !== project.genre ? [t.genre] : genreMix;
  });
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
    text: `录制完成！共 ${allTracks.length} 首曲目${!open && preTracks.length ? `（含录制期间收歌 ${preTracks.length} 首）` : ''}，整体性 ${cohesion}。${extra}${genreNote}`,
  });
  if (remixNote) project.notes.push({ absWeek: s.date.absWeek, year: s.date.year, week: s.date.week, text: remixNote });

  // ---------- 艺人偏好权衡 / 脏标 / 包装依赖度 ----------
  const exLv = isRemix ? 'clean' : (project.explicitPlan ?? 'clean');
  const hardG = !isRemix && isHardGenreMix(genreMix);
  if (exLv === 'explicit' && hardG) { for (const t of allTracks) { t.quality = Math.round(clamp(t.quality + 2, 10, 99)); t.hook = Math.round(clamp(t.hook + 1, 10, 99)); } }
  if (exLv === 'clean' && hardG) { for (const t of allTracks) t.quality = Math.round(clamp(t.quality - 1, 10, 99)); }
  if (exLv === 'both') { for (const t of allTracks) t.hook = Math.round(clamp(t.hook + 1, 10, 99)); }
  const prefThemes = artist.prefs?.themes ?? [];
  const likesTheme = themePreferenceMatch(trackThemes, prefThemes);
  const mixAff = genreMixAffinity(artist, genreMix);
  const likesGenre = mixAff >= 78 || genreMix.some((g) => genreAffinity([artist.genre], g) >= 0.55);
  const artistic = artist.prefs?.artistic ?? 45;
  let prefNote = '';
  if (project.variant === 'remix') {
    // 混音专辑是重混旧作，不存在「主题创作」的喜欢/抵触——不套用主题偏好加成与扣分
  } else if (likesTheme) {
    for (const t of allTracks) { t.quality = Math.round(clamp(t.quality + 3, 10, 99)); t.hook = Math.round(clamp(t.hook + 2, 10, 99)); }
    artist.happiness = clamp(artist.happiness + 4, 0, 100); artist.loyalty = clamp(artist.loyalty + 1.5, 0, 100);
    artist.publicRep = clamp((artist.publicRep ?? 55) + 0.4, 0, 100);
    prefNote = `这是${artist.name}真心想做的「${themeLabel}」主题：作品质量 +3、抓耳度 +2，艺人快乐与口碑上升（做自己的作品口碑更好，商业爆发未必最猛）。`;
  } else if (artistic >= 62) {
    artist.happiness = clamp(artist.happiness - 3, 0, 100); artist.loyalty = clamp(artist.loyalty - 1, 0, 100);
    prefNote = `${artist.name}对「${themeLabel}」主题并不感冒（艺术倾向高），强行安排让 TA 有些抵触：快乐 -3。`;
  }
  if (likesGenre && project.approach !== 'rush') { for (const t of allTracks) t.quality = Math.round(clamp(t.quality + 1, 10, 99)); }
  if (artist.prefs && !artist.prefs.explicitOK && exLv === 'explicit') {
    artist.happiness = clamp(artist.happiness - 4, 0, 100); for (const t of allTracks) t.quality = Math.round(clamp(t.quality - 1, 10, 99));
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
  // r78：AI 制作辅助结算（assist：质量 +1；cocreate：每首质量 −2..+4、抓耳 +0..+2）；元数据在发行时写入 Release.ai
  if (project.ai) {
    if (project.ai.kind === 'assist') {
      for (const t of allTracks) t.quality = Math.round(clamp(t.quality + 1, 10, 99));
    } else {
      for (const t of allTracks) {
        t.quality = Math.round(clamp(t.quality + rng.int(-2, 4), 10, 99));
        t.hook = Math.round(clamp(t.hook + rng.int(0, 2), 10, 99));
      }
    }
    project.notes.push({ absWeek: s.date.absWeek, year: s.date.year, week: s.date.week, text: aiProjectFinalNote(project) });
  }
  // 单曲企划预录 Remix 版：正式曲确定后生成一个独立混音版本（随单曲发行作为 Maxi 版加成，也可作为之后混音专辑的素材）
  if (project.makeRemix && project.type === 'single' && allTracks[0] && !project.bundledRemix) {
    const main = allTracks[0];
    const stylePool = year < 1980 ? ['Radio Edit', 'Extended Version'] : ['Club Mix', 'Extended 12" Mix', 'Dance Remix', 'Radio Edit', 'Dub Mix', 'Groove Mix'];
    const style = stylePool[(main.title.length + year) % stylePool.length];
    const br: Track = {
      id: `tk${s.seq++}`,
      title: `${main.title} (${style})`,
      trackNo: 0,
      quality: Math.round(clamp(main.quality + rng.int(-2, 5), 15, 99)),
      hook: Math.round(clamp(main.hook + rng.int(1, 6), 15, 99)),
      durationSec: Math.round(main.durationSec * (style.includes('Extended') || style.includes('Club') ? rng.range(1.2, 1.45) : rng.range(0.95, 1.15))),
      note: `🎛️ 与正式版同期录制的 ${style}：保留原曲词曲与主唱，强化节奏组与副歌重复段，适合俱乐部/DJ 播放与流媒体循环（发行后：流媒体 +12%（3 周）、热度与电台 momentum 小幅提升）。`,
      genre: main.genre,
      genreMix: main.genreMix,
      theme: main.theme,
      themes: main.themes,
      producerId: project.producerId,
      producerName: main.producerName,
      isRemixVersion: true,
      remixStyle: style,
      spark: '预录混音版',
      sparkTier: 0,
      sparkNote: `录制单曲时同步完成的 ${style}，可视为这张单曲的 B 面 / Maxi 版第二版本。`,
      addedAbsWeek: s.date.absWeek,
    };
    project.bundledRemix = br;
    project.notes.push({ absWeek: s.date.absWeek, year: s.date.year, week: s.date.week, text: `🎛️ 单曲同时录制的 Remix 版《${br.title}》完成：质 ${br.quality} / 钩 ${br.hook}（${style}）。它会随单曲一起发行，并可作为之后混音专辑的取材。` });
  }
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

/** 曲目当前关联的单曲发行（已上线或已定档；旧作新收返回原独立单曲发行）。统一口径：singleReleaseId → 旧作新收 fromReleaseId → 同企划同曲目单曲发行 */
export function trackSingleRelease(s: GameState, project: Project, track: Track): Release | undefined {
  if (track.singleReleaseId) {
    const rel = s.releases.find((r) => r.id === track.singleReleaseId);
    if (rel) return rel;
  }
  if (track.fromReleaseId) {
    const rel = s.releases.find((r) => r.id === track.fromReleaseId);
    if (rel) return rel;
  }
  return (s.releases ?? []).find((r) => r.kind === 'single' && r.projectId === project.id && r.trackIds?.[0] === track.id);
}

/** 曲目是否已经作为单曲发行 / 已定档单曲（含旧作新收的原独立单曲） */
export function isTrackSingled(s: GameState, project: Project, track: Track): boolean {
  return !!track.singleReleaseId || !!track.fromReleaseId || (s.releases ?? []).some((r) => r.kind === 'single' && r.projectId === project.id && r.trackIds?.[0] === track.id);
}

/** 尚未作为单曲发行的曲目（旧作新收曲目、已定档单曲的曲目、历史存档中仅有 release 记录的曲目都不算可打单；
 *  r61：未扶正的量产 filler 不可打单；r62：经「翻红 / 回炉重制」解锁后的 filler 可正常打单） */
export function unsingledTracks(s: GameState, project: Project): Track[] {
  return project.tracks.filter((t) => (!t.filler || !!t.fillerUnlocked) && !isTrackSingled(s, project, t));
}

/* ============================== r61：专辑 filler 量产（外包写歌营批量补录非主打曲目） ============================== */

export const FILLER_MAX_BATCH = 8;      // 单次最多量产 8 首
export const FILLER_MAX_PROMOTED_PER_ALBUM = 3; // r62：每张专辑最多扶正（翻红 / 回炉）3 首 filler
export const FILLER_COHESION = 60;      // filler 对整体性的折算值（与已有曲目加权平均，拉低整体性）
export const FILLER_QUALITY_CAP = 96;   // r69：不再封死 72；批量写歌营偶尔也能产出好歌（gem），最高接近 96
export const FILLER_HOOK_CAP = 94;      // r69：抓耳上限 94（gem 可到 90+；普通 filler 仍集中在团队水准 85%/82% 附近）

/** 第 index 首（0 起）filler 的单价（2020 美元基准 × 年代 CPI）：按录音棚档位与已有曲目数递增，远低于单独录一首正式歌曲 */
export function fillerUnitCost(s: GameState, project: Project, index = 0): number {
  const studio = STUDIO_TIERS[clamp(project.studioTier, 0, 2)] ?? STUDIO_TIERS[0];
  const grow = 1 + Math.max(0, project.tracks.length + index) * 0.04;
  return Math.round(2400 * studio.costMult * grow * dollarScale(s.date.year) / 50) * 50;
}

/** r1027：filler 可选用的邻近流派池（主流派 + 家族兄弟 + 亲缘；按当年可用年代过滤，旧年代归一到可用流派） */
function fillerGenrePool(primary: GenreId, year: number): GenreId[] {
  const pool: GenreId[] = [];
  const push = (g: GenreId | undefined) => {
    if (!g) return;
    const n = normalizeGenreForYear(g, year);
    if (GENRE_MAP[n] && genreAvailable(n, year) && !pool.includes(n)) pool.push(n);
  };
  push(primary);
  for (const k of genreKinOf(primary)) push(k);
  for (const d of selectableChildrenOf(genreFamilyOf(primary), year)) push(d.id);
  return pool;
}

/** r1027：为该曲挑一个与流派契合的主题；优先专辑主题，其次流派 synergy 主题，回退流派 mood */
function fillerThemeForGenre(rng: Rng, genre: GenreId, albumThemes: string[]): string {
  const albumOk = albumThemes.filter((t) => genreMatches(THEME_MAP[t]?.synergy ?? [], genre));
  if (albumOk.length) return rng.pick(albumOk);
  const syn = THEMES.filter((t) => genreMatches(t.synergy, genre)).map((t) => t.name);
  if (syn.length) return rng.pick(syn);
  const mood = GENRE_MAP[genre]?.moods?.[0];
  return albumThemes[0] ?? mood ?? '爱情';
}

/** filler 质量 / 抓耳中心值（预览与生成共用；普通 filler 约团队正常水准 85%/82% + 6/4；r69：gem 出彩时另加 4–12；r1027：按该曲实际流派/混搭计基值） */
function fillerBase(s: GameState, project: Project, artist: Artist, producer: Producer, genre: GenreId, mix: GenreId[]): { q: number; h: number } {
  const base = trackBase(s, project, artist, producer, genre, mix);
  // 量产 filler 的普通中心：仍是团队正常水准的 ~85% / ~82%，只是不再把上限焊死在 72/68；gem 出彩可突破
  return {
    q: clamp(Math.round(base.q * 0.85 + 6), 26, FILLER_QUALITY_CAP),
    h: clamp(Math.round(base.h * 0.82 + 4), 24, FILLER_HOOK_CAP),
  };
}

/** r69：写歌营出彩概率（gem）：制作人/艺人创造力/实验制作方式略提高，范围 8%–24% */
export function fillerGemChance(project: Project, artist: Artist, producer: Producer): number {
  const skill = producer?.skill ?? 2;
  return clamp(
    0.1 + skill * 0.018
    + (project.approach === 'experimental' ? 0.03 : 0)
    + (artist.creativity >= 68 ? 0.015 : 0)
    + (artist.stats.writing >= 70 ? 0.015 : 0),
    0.08, 0.24,
  );
}

/** r69：单首 filler 品质掷骰（纯函数便于测试）——普通＝中心附近浮动；gem＝额外 +4–12 质 / +3–11 钩（少数再加码） */
export function rollFillerStats(base: { q: number; h: number }, gemChance: number, rng: Rng): { q: number; h: number; gem: boolean } {
  if (rng.chance(clamp(Number.isFinite(gemChance) ? gemChance : 0.1, 0, 0.5))) {
    const big = rng.chance(0.22);
    const dq = rng.range(4, 11) + (big ? rng.range(2, 5) : 0);
    const dh = rng.range(3, 9) + (big ? rng.range(1, 4) : 0);
    return {
      q: Math.round(clamp(base.q + dq + rng.gauss() * 1.6, 22, FILLER_QUALITY_CAP)),
      h: Math.round(clamp(base.h + dh + rng.gauss() * 1.5, 20, FILLER_HOOK_CAP)),
      gem: true,
    };
  }
  return {
    q: Math.round(clamp(base.q + rng.gauss() * 3.8 + rng.range(-2, 2), 22, FILLER_QUALITY_CAP)),
    h: Math.round(clamp(base.h + rng.gauss() * 3.5 + rng.range(-1.5, 1.5), 20, FILLER_HOOK_CAP)),
    gem: false,
  };
}

export function fillerBatchBlocker(s: GameState, project: Project | undefined | null, count: number): string | null {
  if (!project) return '找不到企划';
  if (project.type === 'single') return 'filler 量产只适用于专辑 / EP 企划';
  if (project.variant) return '现场专辑 / 混音专辑使用专属制作流程，不支持 filler 量产';
  if (project.releaseId) return '专辑已经定档或发行，不能再补录曲目';
  if (project.status !== 'finished') return '只有录制完成、尚未发行的专辑 / EP 可以量产 filler';
  if (!s.artists.some((a) => a.id === project.artistId)) return '找不到该艺人（可能已离队），无法补录 filler';
  const remaining = COLLECTION_ALBUM_MAX_TRACKS - project.tracks.length;
  if (remaining <= 0) return `这张专辑已收满 ${COLLECTION_ALBUM_MAX_TRACKS} 首，无法再补录`;
  if (!Number.isFinite(count) || count < 1) return '至少补录 1 首 filler';
  const maxAdd = Math.min(FILLER_MAX_BATCH, remaining);
  if (count > maxAdd) return `单次最多量产 ${FILLER_MAX_BATCH} 首，且曲目上限 ${COLLECTION_ALBUM_MAX_TRACKS} 首（当前最多可补 ${maxAdd} 首）`;
  return null;
}

export interface FillerBatchPreview {
  ok: boolean; error?: string;
  count: number; maxCount: number; remainingSlots: number;
  tracksNow: number; tracksAfter: number; typeNow: 'album' | 'ep'; typeAfter: 'album' | 'ep'; upgradesToAlbum: boolean;
  unitCostFirst: number; totalCost: number;
  estQuality: number; estHook: number; estQualityMin: number; estQualityMax: number; estHookMin: number; estHookMax: number;
  gemChance: number; estGemQuality: number;
  avgQualityNow: number; avgQualityAfter: number; avgHookNow: number; avgHookAfter: number;
  cohesionNow: number; cohesionAfter: number; fillersAfter: number; fillerRatioAfter: number;
}

/** 量产 filler 预览（UI 用）：费用、预计质量 / 抓耳区间、对均质 / 整体性 / filler 占比 / 规格的影响 */
export function fillerBatchPreview(s: GameState, project: Project | undefined | null, countRaw: number): FillerBatchPreview {
  const count = Math.max(0, Math.round(Number.isFinite(countRaw) ? countRaw : 0));
  const tracks = project?.tracks ?? [];
  const remainingSlots = project ? Math.max(0, COLLECTION_ALBUM_MAX_TRACKS - tracks.length) : 0;
  const maxCount = Math.max(1, Math.min(FILLER_MAX_BATCH, remainingSlots || 1));
  const err = fillerBatchBlocker(s, project, count);
  const p = project;
  const artist = p ? s.artists.find((a) => a.id === p.artistId) : undefined;
  const producer = p ? (s.producers.find((x) => x.id === p.producerId) ?? s.producers[0] ?? fallbackProducer(p)) : undefined;
  let estQ = 52, estH = 50, gemChance = 0.1;
  if (p && artist && producer) {
    const b = fillerBase(s, p, artist, producer, p.genre, projectGenreMixOf(p)); estQ = b.q; estH = b.h;
    gemChance = fillerGemChance(p, artist, producer);
  }
  let totalCost = 0;
  for (let i = 0; i < count; i++) totalCost += p ? fillerUnitCost(s, p, i) : 0;
  const n = tracks.length;
  const avgQNow = n ? tracks.reduce((t, x) => t + x.quality, 0) / n : 0;
  const avgHNow = n ? tracks.reduce((t, x) => t + x.hook, 0) / n : 0;
  const avgQAfter = (avgQNow * n + estQ * count) / Math.max(1, n + count);
  const avgHAfter = (avgHNow * n + estH * count) / Math.max(1, n + count);
  const cohNow = p?.cohesion ?? 80;
  const cohAfter = n + count > 0 ? clamp(Math.round((cohNow * n + FILLER_COHESION * count) / (n + count)), 35, 97) : cohNow;
  const fillersAfter = tracks.filter((t) => t.filler).length + count;
  const fillerRatioAfter = n + count > 0 ? fillersAfter / (n + count) : 0;
  const typeNow: 'album' | 'ep' = p?.type === 'ep' ? 'ep' : 'album';
  const typeAfter: 'album' | 'ep' = p ? (p.collection ? collectionTypeForCount(n + count, typeNow) : typeNow) : typeNow;
  return {
    ok: !err, error: err ?? undefined, count, maxCount, remainingSlots, tracksNow: n, tracksAfter: n + count, typeNow, typeAfter,
    upgradesToAlbum: typeNow === 'ep' && typeAfter === 'album',
    unitCostFirst: p ? fillerUnitCost(s, p, 0) : 0, totalCost,
    estQuality: estQ, estHook: estH, estQualityMin: Math.max(18, estQ - 4), estQualityMax: Math.min(FILLER_QUALITY_CAP, estQ + 15),
    estHookMin: Math.max(16, estH - 4), estHookMax: Math.min(FILLER_HOOK_CAP, estH + 13),
    gemChance: Math.round(gemChance * 100), estGemQuality: Math.min(FILLER_QUALITY_CAP, estQ + 10),
    avgQualityNow: Math.round(avgQNow * 10) / 10, avgQualityAfter: Math.round(avgQAfter * 10) / 10,
    avgHookNow: Math.round(avgHNow * 10) / 10, avgHookAfter: Math.round(avgHAfter * 10) / 10,
    cohesionNow: Math.round(cohNow * 10) / 10, cohesionAfter: clamp(Math.round(cohAfter), 35, 97),
    fillersAfter, fillerRatioAfter: Math.round(fillerRatioAfter * 100) / 100,
  };
}

/* ============================== r62：filler 后续扶正（自然翻红 / 回炉重制 → 可发单曲） ============================== */

/** 已扶正（解锁单曲发行资格）的 filler 数：每张专辑上限 3 首 */
export function fillerPromotedCount(project: Project | undefined | null): number {
  return (project?.tracks ?? []).filter((t) => t.filler && t.fillerUnlocked).length;
}

/** 回炉重制费用：把一首已随专辑发行的 raw filler 重新编曲 / 补录人声（2020 美元基准 × CPI，随艺人知名度上涨） */
export function fillerReworkCost(s: GameState, project: Project, _track?: Track): number {
  const artist = s.artists.find((a) => a.id === project.artistId);
  return Math.round((8500 + (artist?.fame ?? 50) * 55) * dollarScale(s.date.year) / 100) * 100;
}

/** 回炉重制守卫：仅已发行正式专辑 / EP 的未解锁 filler 可用；每张专辑最多扶正 3 首 */
export function fillerReworkBlocker(s: GameState, projectId: string, trackId: string): string | null {
  const project = s.projects.find((p) => p.id === projectId);
  if (!project) return '找不到企划';
  if (project.type === 'single' || project.variant) return '只有正式专辑 / EP 的 filler 支持回炉重制';
  if (!project.releaseId) return '专辑尚未定档 / 发行：未发行前请直接在专辑里管理 filler，发行后才能回炉重制';
  const rel = s.releases.find((r) => r.id === project.releaseId);
  if (!rel || !rel.launched) return '专辑尚未正式上线，发行后才能回炉重制';
  if (rel.editionType || rel.compilation || rel.category === 'dvd') return '特别版本 / 精选集 / 影像作品不支持回炉重制';
  const artist = s.artists.find((a) => a.id === project.artistId);
  if (!artist) return '需要艺人在队才能回炉重制';
  const track = project.tracks.find((t) => t.id === trackId);
  if (!track) return '找不到曲目';
  if (!track.filler) return '这首歌不是量产 filler，无需回炉重制';
  if (track.fillerUnlocked) return '这首 filler 已经翻红 / 回炉，可直接筹备单曲';
  if (fillerPromotedCount(project) >= FILLER_MAX_PROMOTED_PER_ALBUM) return `每张专辑最多扶正 ${FILLER_MAX_PROMOTED_PER_ALBUM} 首 filler（含自然翻红）`;
  const cost = fillerReworkCost(s, project, track);
  if (s.label.cash < cost) return `现金不足：回炉重制需要 $${cost.toLocaleString()}`;
  return null;
}

export interface FillerReworkResult { ok: boolean; error?: string; cost?: number; track?: Track; message?: string; dq?: number; dh?: number; }

/** 回炉重制：付费把已发行专辑里的 raw filler 重新编曲补录，质量 / 抓耳 +7–13（上限 86），解锁单曲发行资格 */
export function reworkFiller(s: GameState, rng: Rng, projectId: string, trackId: string): FillerReworkResult {
  const err = fillerReworkBlocker(s, projectId, trackId);
  if (err) return { ok: false, error: err };
  const project = s.projects.find((p) => p.id === projectId)!;
  const artist = s.artists.find((a) => a.id === project.artistId)!;
  const track = project.tracks.find((t) => t.id === trackId)!;
  const cost = fillerReworkCost(s, project, track);
  s.label.cash -= cost; s.label.totalCosts += cost; project.totalCost += cost;
  const dq = rng.int(7, 13), dh = rng.int(7, 13);
  track.quality = clamp(track.quality + dq, 10, FILLER_QUALITY_CAP);
  track.hook = clamp(track.hook + dh, 10, FILLER_HOOK_CAP);
  track.fillerUnlocked = true;
  track.fillerReworked = true;
  track.note = `${track.note ? track.note + ' ' : ''}🎛️ 回炉重制：重新编曲并补录人声（质 +${dq} / 钩 +${dh}），已解锁单曲发行资格。`;
  project.cohesion = clamp(Math.round((project.cohesion ?? 75) + 1), 35, 97);
  artist.energy = clamp(artist.energy - 5, 0, 100);
  project.notes.push({
    absWeek: s.date.absWeek, year: s.date.year, week: s.date.week,
    text: `🎛️ filler 回炉重制：《${track.title}》重新编曲 / 补录人声（质 +${dq} / 钩 +${dh}，花费 $${Math.round(cost).toLocaleString()}）——已解锁单曲发行资格（本专已扶正 ${fillerPromotedCount(project)}/${FILLER_MAX_PROMOTED_PER_ALBUM} 首）。`,
  });
  if (project.notes.length > 60) project.notes.shift();
  return { ok: true, cost, track, dq, dh, message: `《${track.title}》回炉重制完成：质量 +${dq} / 抓耳 +${dh}，已解锁单曲发行资格（花费 $${Math.round(cost).toLocaleString()}，艺人能量 -5）。` };
}

export interface FillerBatchResult { ok: boolean; error?: string; added?: Track[]; cost?: number; message?: string; }

/** 量产 filler：立刻为未发行的专辑 / EP 批量补录 N 首外包非主打曲目（质量 / 抓耳偏低、无火花、拉低整体性、不可作为单曲发行） */
export function batchProduceFiller(s: GameState, rng: Rng, projectId: string, countRaw: number): FillerBatchResult {
  const project = s.projects.find((p) => p.id === projectId);
  const count = Math.max(0, Math.round(Number.isFinite(countRaw) ? countRaw : 0));
  const err = fillerBatchBlocker(s, project, count);
  if (err) return { ok: false, error: err };
  const p = project!;
  const artist = s.artists.find((a) => a.id === p.artistId)!;
  const producer = s.producers.find((x) => x.id === p.producerId) ?? s.producers[0] ?? fallbackProducer(p);
  let totalCost = 0;
  for (let i = 0; i < count; i++) totalCost += fillerUnitCost(s, p, i);
  if (s.label.cash < totalCost) return { ok: false, error: `现金不足：量产 ${count} 首 filler 需要 $${totalCost.toLocaleString()}` };
  const gemChance = fillerGemChance(p, artist, producer);
  const used = new Set<string>([...s.releases.map((r) => r.title), ...s.projects.map((x) => x.title), ...s.projects.flatMap((x) => x.tracks.map((t) => t.title))]);
  const lang: NameLang = /[\u4e00-\u9fff]/.test(p.title) || /[\u4e00-\u9fff]/.test(artist.name) ? 'zh' : 'en';
  const flavors = ['写歌营按模板快速产出的填充曲，顺耳但缺少记忆点', '为撑满专辑时长补录的深曲，编曲完整但火花欠奉', '外包创作营批量供应的非主打，结构工整、听过即忘', '典型的专辑凑数曲：旋律平顺，副歌没有钩子', '流水线式的补曲，放在后半张刚好能听下去', '换了个相近曲风的轻量尝试，气质和主打略有不同', '一段偏氛围 / 器乐感的过场，歌词着墨不多', '偏慢板的情绪曲，用来调剂专辑前后节奏', '偏律动的短曲，适合放在中段过渡'];
  const oldCount = p.tracks.length;
  const oldCoh = p.cohesion ?? 80;
  s.label.cash -= totalCost; s.label.totalCosts += totalCost; p.totalCost += totalCost;
  const added: Track[] = [];
  const pThemes = projectThemesOf(p);
  const pGenreMix = projectGenreMixOf(p);
  // r1027：filler 不再全部沿用主流派与单一主题——多数贴近专辑主流派，少量落到家族兄弟 / 亲缘子流派，主题按流派契合度轮换
  const pool = fillerGenrePool(p.genre, s.date.year);
  const nonPrimary = pool.filter((g) => g !== p.genre);
  let qSum = 0, hSum = 0, gemCount = 0;
  for (let i = 0; i < count; i++) {
    const genre = nonPrimary.length && !rng.chance(0.62) ? rng.pick(nonPrimary) : p.genre;
    const mix = genre === p.genre ? pGenreMix : [genre];
    const theme = fillerThemeForGenre(rng, genre, pThemes);
    const base = fillerBase(s, p, artist, producer, genre, mix);
    const rolled = rollFillerStats(base, gemChance, rng);
    const q = rolled.q, h = rolled.h;
    if (rolled.gem) gemCount += 1;
    const title = genSongTitle(rng, { used, lang, genre });
    used.add(title);
    const t: Track = {
      id: `tk${s.seq++}`, title, trackNo: p.tracks.length + 1, quality: q, hook: h, durationSec: rollTrackDuration(rng, s.date.year, genre, { filler: true }),
      note: rolled.gem
        ? `🎼 量产 filler · 意外捡到宝：写歌营按模板交出的非主打意外有记忆点（${rng.pick(['副歌钩子比预期抓人', '词曲咬合意外顺滑', '编曲有灵气，不像流水线', '旋律落点很舒服'])}）；仍标为 filler，但乐评不再把它当凑数曲。`
        : `🎼 量产 filler：围绕「${theme}」的${rng.pick(flavors)}。`,
      genre, genreMix: mix, theme, themes: [theme], producerName: '外包写歌营（批量）',
      addedAbsWeek: s.date.absWeek, filler: true, ...(rolled.gem ? { fillerGem: true } : {}),
    };
    p.tracks.push(t); added.push(t); qSum += q; hSum += h;
  }
  p.trackCount = p.tracks.length;
  p.mastered = false;
  p.cohesion = oldCount > 0
    ? clamp(Math.round((oldCoh * oldCount + FILLER_COHESION * count) / (oldCount + count)), 35, 97)
    : clamp(FILLER_COHESION, 35, 97);
  artist.happiness = clamp(artist.happiness - 0.25 * count, 0, 100);
  const judged = normalizeCollectionType(s, p, true);
  const avgQ = Math.round(qSum / count), avgH = Math.round(hSum / count);
  p.notes.push({
    absWeek: s.date.absWeek, year: s.date.year, week: s.date.week,
    text: `🎼 量产 filler ×${count}：外包写歌营批量补录 ${count} 首非主打（平均质量 ${avgQ} / 抓耳 ${avgH}${gemCount > 0 ? `，其中 ${gemCount} 首意外成好歌（gem）` : ''}，花费 $${Math.round(totalCost).toLocaleString()}）；整体性降至 ${p.cohesion}。未扶正前不可作为单曲发行；gem 好歌不再计入 fillerRatio 凑数曲，其余 filler 仍按占比扣乐评。`,
  });
  if (p.notes.length > 60) p.notes.shift();
  const typeLabel = judged === 'ep' ? 'EP' : '专辑';
  return {
    ok: true, added, cost: totalCost,
    message: `《${p.title}》已量产 ${count} 首 filler（现共 ${p.tracks.length} 首，${typeLabel}；平均质 ${avgQ} / 钩 ${avgH}${gemCount > 0 ? `，其中 ${gemCount} 首意外成好歌` : ''}，整体性 ${p.cohesion}；花费 $${Math.round(totalCost).toLocaleString()}）。`,
  };
}

/** 专辑上线后可打后续单曲的企划（原始专辑/EP 正式上线；排除现场专辑、特别版本、精选集、DVD 与缺失/错配企划） */
export function albumPromoProject(s: GameState, rel: Release | undefined | null): Project | undefined {
  if (!rel || rel.kind !== 'album' || !rel.launched || rel.editionType || rel.compilation || rel.category === 'dvd') return undefined;
  const proj = s.projects.find((p) => p.id === rel.projectId);
  if (!proj || proj.releaseId !== rel.id || proj.variant === 'live') return undefined;
  return proj;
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

/** 加录/收歌一首的成本（单曲级制作费 × 录音棚 × 制作人 × 曲目递增系数：已有曲目越多，再加录一首越贵） */
export function addTrackCost(s: GameState, project: Project, producer: Producer): number {
  const studio = STUDIO_TIERS[clamp(project.studioTier, 0, 2)] ?? STUDIO_TIERS[0];
  const scale = dollarScale(s.date.year);
  const grow = 1 + Math.max(0, project.tracks.length - 1) * 0.06;
  return Math.round(4800 * studio.costMult * (0.7 + producer.skill * 0.14) * producer.feeMult * grow * scale / 50) * 50;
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

function addTrackGuard(s: GameState, project: Project, _maxTracks?: number): string | null {
  if (project.type === 'single') return '单曲企划只有一首歌；收歌/加录适用于专辑与 EP 企划';
  if (project.variant) return '现场专辑 / 混音专辑使用专属录制流程，不支持额外收歌';
  if (project.releaseId) return '专辑已经发行，不能再改动曲目';
  if (project.status !== 'recording' && project.status !== 'finished') return '只有录制中或已完成但尚未发行的企划可以收歌';
  return null; // 不设曲目数上限：想录多少首就录多少首（曲目越多成本越高）
}

/** 新录一首歌并加入专辑/EP 企划：自选曲风与制作人，不同流派/制作人会产生不同火花 */
export function addTrackToProject(s: GameState, rng: Rng, projectId: string, opts: AddTrackOpts): AddTrackResult {
  const project = s.projects.find((p) => p.id === projectId);
  if (!project) return { ok: false, error: '找不到企划' };
  const guard = addTrackGuard(s, project);
  if (guard) return { ok: false, error: guard };
  if (project.collection) return { ok: false, error: '新版合集专辑不直接加录歌曲：请用「🎙️ 录一首新歌」单独录制后收进专辑' };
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
  if (project.status === 'finished' || project.openEnded) project.trackCount = project.tracks.length; // 开放录制：曲目数随加录增长；旧固定企划录制中保留计划数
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
  const guard = addTrackGuard(s, project);
  if (guard) return { ok: false, error: guard };
  // r49：新版合集专辑统一走「旧作新收」（保留原单曲发行与榜单、付费、重置母带与规格判定）
  if (project.collection) {
    const res = addReleasedSingleToAlbum(s, releaseId, project.id);
    return res.ok ? { ok: true, track: res.track, cost: res.cost } : { ok: false, error: res.error };
  }
  const srcRel = s.releases.find((r) => r.id === releaseId);
  if (!srcRel || srcRel.kind !== 'single' || !srcRel.launched) return { ok: false, error: '只能收入已经发行的独立单曲' };
  const srcProj = s.projects.find((p) => p.id === srcRel.projectId);
  if (!srcProj || srcProj.type !== 'single' || srcProj.id === project.id) return { ok: false, error: '只能收入由独立单曲企划发行的单曲' };
  if (srcRel.artistId !== project.artistId) return { ok: false, error: '只能收入同一艺人的单曲' };
  if (s.projects.some((p) => p.tracks.some((t) => t.fromReleaseId === releaseId))) return { ok: false, error: '这首单曲已经收进其他专辑了' };
  const srcTrack = srcProj.tracks.find((t) => t.id === srcRel.trackIds[0]) ?? srcProj.tracks[0];
  if (!srcTrack) return { ok: false, error: '找不到单曲曲目' };
  const srcThemes = trackThemesOf(srcProj, srcTrack);
  const srcMix = trackGenreMixOf(srcProj, srcTrack);
  const cost = collectReleasedSingleCost(s);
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
    genreMix: srcMix,
    theme: srcThemes[0] ?? srcProj.theme,
    themes: srcThemes,
    producerId: srcProj.producerId,
    producerName: producer?.name ?? srcTrack.producerName ?? '—',
    spark: '旧作新收',
    sparkTier: 0,
    sparkNote: `把 ${srcRel.releaseYear} 年发行的独立单曲《${srcRel.title}》收进专辑，自带认知度。`,
    fromReleaseId: releaseId,
    addedAbsWeek: s.date.absWeek,
  };
  project.tracks.push(newTrack);
  if (project.status === 'finished' || project.openEnded) project.trackCount = project.tracks.length; // 开放录制：曲目数随加录增长；旧固定企划录制中保留计划数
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
  const isSingle = isTrackSingled(s, project, track);
  if (isSingle) return { ok: false, error: '这首歌已经作为单曲发行，不能移出专辑' };
  if (project.tracks.length <= 1) return { ok: false, error: '专辑至少保留 1 首歌' };
  const g = track.genre ?? project.genre;
  project.tracks.splice(idx, 1);
  project.tracks.forEach((t, i) => { t.trackNo = i + 1; });
  if (project.status === 'finished' || project.openEnded) project.trackCount = project.tracks.length;
  if (project.cohesion != null) project.cohesion = clamp(Math.round(project.cohesion + 1), 30, 98); // 去掉不合拍曲目，整体更紧凑
  s.songVault ??= [];
  if (project.collection) normalizeCollectionType(s, project, true);
  const vt: VaultTrack = {
    id: `vt${s.seq++}`, artistId: project.artistId, title: track.title, genre: g, quality: track.quality, hook: track.hook,
    durationSec: track.durationSec, note: track.note,
    producerId: track.producerId ?? project.producerId, producerName: track.producerName,
    spark: track.spark, sparkTier: track.sparkTier, sparkNote: track.sparkNote,
    fromProjectId: project.id, fromProjectTitle: project.title,
    addedAbsWeek: track.addedAbsWeek ?? project.createdAbsWeek, vaultAbsWeek: s.date.absWeek, year: s.date.year,
    theme: trackThemesOf(project, track)[0] ?? track.theme ?? project.theme,
    themes: trackThemesOf(project, track),
    genreMix: trackGenreMixOf(project, track),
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
  return Math.round(1200 * dollarScale(s.date.year) / 50) * 50;
}

/** 从艺人曲库选一首歌重新收进专辑/EP 企划 */
export function addVaultTrackToProject(s: GameState, projectId: string, vaultTrackId: string): AddTrackResult {
  const project = s.projects.find((p) => p.id === projectId);
  const guard = vaultGuard(s, project);
  if (guard || !project) return { ok: false, error: guard ?? '找不到企划' };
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
    theme: vt.theme, themes: Array.isArray(vt.themes) && vt.themes.length ? vt.themes : (vt.theme ? [vt.theme] : projectThemesOf(project)),
    genreMix: Array.isArray(vt.genreMix) && vt.genreMix.length ? vt.genreMix : [vt.genre],
  };
  project.tracks.push(track);
  if (project.status === 'finished' || project.openEnded) project.trackCount = project.tracks.length;
  if (project.collection) { project.mastered = false; normalizeCollectionType(s, project, true); }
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

/* ============================ r48 单曲先行工作流：每首歌单独录制 → 发单曲 / 收进专辑 / 放入曲库 ============================ */

export const COLLECTION_ALBUM_MAX_TRACKS = 24;
/** r49：专辑最少 8 首歌——合集/标准专辑不足 8 首一律按 EP 判定（EP 收满 8 首自动升为专辑） */
export const ALBUM_MIN_TRACKS = 8;

/** 合集规格判定：收满 8 首 = 专辑，1–7 首 = EP；空合集（0 首）保持创建时选择 */
export function collectionTypeForCount(count: number, fallback: 'album' | 'ep' = 'ep'): 'album' | 'ep' {
  if (count <= 0) return fallback;
  return count >= ALBUM_MIN_TRACKS ? 'album' : 'ep';
}

/** 按已收曲目数自动判定合集企划规格（≥8 首专辑 / <8 首 EP），规格变化时写入日志；幂等 */
export function normalizeCollectionType(s: GameState, project: Project, log = true): 'album' | 'ep' {
  if (!project.collection) return project.type === 'ep' ? 'ep' : 'album';
  const judged = collectionTypeForCount(project.tracks.length, project.type === 'ep' ? 'ep' : 'album');
  if (project.tracks.length > 0 && project.type !== judged) {
    project.type = judged;
    if (log) {
      project.notes.push({
        absWeek: s.date.absWeek, year: s.date.year, week: s.date.week,
        text: judged === 'ep'
          ? `💽 规格判定：合集当前只收进 ${project.tracks.length} 首歌（专辑至少 ${ALBUM_MIN_TRACKS} 首）——按行业标准，本作自动按 EP 判定（收满 ${ALBUM_MIN_TRACKS} 首后自动升为专辑）。`
          : `💿 规格判定：合集已收满 ${project.tracks.length} 首歌（≥${ALBUM_MIN_TRACKS} 首）——自动升格为专辑。`,
      });
      if (project.notes.length > 60) project.notes.shift();
    }
  }
  return project.type === 'ep' ? 'ep' : 'album';
}

/** 一首已经单独录完、尚未决定去向（未发行）的歌曲（以单曲企划为录制单元） */
export function isRecordedSongProject(s: GameState, project: Project | undefined | null): boolean {
  if (!project || project.type !== 'single' || project.status !== 'finished') return false;
  const main = project.tracks[0];
  if (!main || isTrackSingled(s, project, main)) return false;
  return true;
}

/** 某艺人（或全部艺人）已录完但未决定去向的歌曲，按录制完成顺序 */
export function recordedSongsOf(s: GameState, artistId?: string): Project[] {
  return s.projects.filter((p) => isRecordedSongProject(s, p) && (!artistId || p.artistId === artistId));
}

/** 新建空专辑 / EP 合集企划：每首歌单独录好后再收进来；不自动录歌、无录制周成本、无前期制作费（费用都发生在逐首录制时） */
export function createAlbumCollection(s: GameState, rng: Rng, params: { artistId: string; type: 'album' | 'ep'; title?: string; cover?: Project['cover'] }): { ok: boolean; error?: string; project?: Project } {
  const artist = s.artists.find((a) => a.id === params.artistId);
  if (!artist) return { ok: false, error: '找不到艺人' };
  const recBlock = contractRecordingBlocker(artist, s.date.absWeek);
  if (recBlock) return { ok: false, error: recBlock };
  const type: 'album' | 'ep' = params.type === 'ep' ? 'ep' : 'album';
  const usedTitles = new Set<string>([...s.releases.map((r) => r.title), ...s.projects.map((p) => p.title), ...s.projects.flatMap((p) => p.tracks.map((t) => t.title))]);
  const lang: NameLang = /[\u4e00-\u9fff]/.test(s.label.name) || rng.chance(0.12) ? 'zh' : 'en';
  let title = params.title?.trim();
  if (!title) title = genAlbumTitle(rng, { used: usedTitles, lang, artistName: artist.name });
  const scale = dollarScale(s.date.year);
  const typeLabel = type === 'ep' ? 'EP' : '专辑';
  const project: Project = {
    id: `pr${s.seq++}`, artistId: artist.id, title, type, collection: true, genre: artist.genre, genreMix: [artist.genre], theme: '', themes: [],
    cover: params.cover ?? randomCover(rng), status: 'finished',
    createdAbsWeek: s.date.absWeek, createdYear: s.date.year, weeksTotal: 0, weeksLeft: 0, progress: 100,
    producerId: s.producers[0]?.id ?? '', studioTier: 1, ghostWriter: false, approach: 'standard', explicitPlan: 'clean',
    cohesion: 80, funnel: 0, weeklyCost: Math.round(3200 * scale / 50) * 50, totalCost: 0, energyDrain: 0,
    notes: [{ absWeek: s.date.absWeek, year: s.date.year, week: s.date.week, text: `📀 新建${typeLabel}企划《${title}》：每首歌单独录制、单独计费；把已录好的歌曲（含已发行的独立单曲「旧作新收」）收进来，凑齐曲目后整体筹备发行——专辑至少 ${ALBUM_MIN_TRACKS} 首，不足 ${ALBUM_MIN_TRACKS} 首自动按 EP 判定。不想要的歌可在「待发行歌曲」里直接放入曲库。` }],
    trackCount: 0, tracks: [], finishedAbsWeek: s.date.absWeek, mastered: false, preHype: 0, autoRelease: false, preSinglesReleased: 0, tempoLabel: '', moodLabel: '',
  };
  s.projects.push(project);
  return { ok: true, project };
}

/** 把一首已录完未发行的歌曲收进同艺人的专辑 / EP 合集企划（歌曲从原单曲企划移出，原空单曲企划随之消失；歌曲保留自己的曲名/曲风/主题/制作人/质量/抓耳/火花/成本） */
export function addRecordedSongToAlbum(s: GameState, songProjectId: string, albumProjectId: string): { ok: boolean; error?: string; message?: string; track?: Track } {
  if (songProjectId === albumProjectId) return { ok: false, error: '不能把歌曲收进它自己' };
  const source = s.projects.find((p) => p.id === songProjectId);
  if (!source) return { ok: false, error: '找不到这首已录歌曲（可能已收进专辑或放入曲库）' };
  if (!isRecordedSongProject(s, source)) {
    const main = source.tracks[0];
    if (source.type === 'single' && main && isTrackSingled(s, source, main)) return { ok: false, error: `《${main.title}》已经作为单曲发行，不能再按“待发行歌曲”方式收进专辑——请在已发行单曲卡片点「📀 收进专辑…」，或在专辑的「收进歌曲」里按「旧作新收」收录` };
    return { ok: false, error: '只有录制完成且尚未发行的歌曲才能收进专辑' };
  }
  const target = s.projects.find((p) => p.id === albumProjectId);
  if (!target) return { ok: false, error: '找不到目标专辑企划' };
  if (!target.collection) return { ok: false, error: '只能收进新版「专辑企划 / EP 企划」；旧式边录边收企划请用其「收歌/加录」按钮' };
  if (target.releaseId || target.status !== 'finished') return { ok: false, error: '这张专辑已经发行或已不可编辑，不能再收歌' };
  if (target.artistId !== source.artistId) return { ok: false, error: '只能收进同一位艺人的专辑企划' };
  if (target.tracks.length >= COLLECTION_ALBUM_MAX_TRACKS) return { ok: false, error: `这张专辑最多收进 ${COLLECTION_ALBUM_MAX_TRACKS} 首歌` };
  if (!s.artists.some((a) => a.id === source.artistId)) return { ok: false, error: '找不到该艺人（可能已离队），无法继续收歌' };
  const song = source.tracks[0];
  if (target.tracks.some((t) => t.id === song.id)) return { ok: false, error: '这首歌已经在这张专辑里了' };
  const srcCost = source.totalCost || 0;
  const srcCohesion = source.cohesion ?? 80;
  const srcThemes = trackThemesOf(source, song);
  const srcMix = trackGenreMixOf(source, song);
  const srcTheme = srcThemes[0] ?? source.theme ?? '';
  // 从原单曲企划移出主曲目并清理空壳单曲企划；歌曲对象（含 Feat./制作人/火花/曲风/主题/流派混搭）原样移入专辑
  source.tracks = []; source.trackCount = 0;
  const srcIdx = s.projects.findIndex((p) => p.id === source.id);
  if (srcIdx >= 0) s.projects.splice(srcIdx, 1);
  if (song.theme == null) song.theme = srcTheme;
  if (!song.themes) song.themes = srcThemes;
  if (!song.genreMix) song.genreMix = srcMix;
  song.trackNo = target.tracks.length + 1;
  target.tracks.push(song);
  target.trackCount = target.tracks.length;
  target.totalCost += srcCost;
  target.mastered = false;
  if (target.tracks.length === 1) {
    target.genre = song.genre ?? source.genre; target.theme = srcTheme;
    target.themes = srcThemes; target.genreMix = srcMix;
  }
  const oldCohesion = target.cohesion ?? 80;
  target.cohesion = clamp(Math.round(((oldCohesion * (target.tracks.length - 1)) + srcCohesion) / target.tracks.length), 55, 97);
  const judged = normalizeCollectionType(s, target, true);
  const g = song.genre ?? source.genre;
  target.notes.push({
    absWeek: s.date.absWeek, year: s.date.year, week: s.date.week,
    text: `💿 收进已录歌曲《${song.title}》（${GENRE_MAP[g]?.name ?? g} · 原单独录制主题「${srcTheme || '无'}」· 质 ${song.quality} / 钩 ${song.hook}）：作为第 ${song.trackNo} 首；原单独录制成本 $${Math.round(srcCost).toLocaleString()} 已并入本企划累计投入。`,
  });
  if (target.notes.length > 60) target.notes.shift();
  const typeLabel = judged === 'ep' ? 'EP' : '专辑';
  return { ok: true, track: song, message: `《${song.title}》已收进${typeLabel}《${target.title}》第 ${song.trackNo} 首（现有 ${target.tracks.length} 首，累计投入 $${Math.round(target.totalCost).toLocaleString()}）。` };
}

/** 把一首已录完未发行的歌曲放入该艺人的曲库（以后可在专辑企划里「从曲库收歌」重新收录，或用于精选集 / 厂牌合辑） */
export function moveRecordedSongToVault(s: GameState, songProjectId: string): { ok: boolean; error?: string; message?: string; vaultTrack?: VaultTrack } {
  const source = s.projects.find((p) => p.id === songProjectId);
  if (!source) return { ok: false, error: '找不到这首已录歌曲（可能已收进专辑或放入曲库）' };
  if (!isRecordedSongProject(s, source)) {
    const main = source.tracks[0];
    if (source.type === 'single' && main && isTrackSingled(s, source, main)) return { ok: false, error: `《${main.title}》已经作为单曲发行，不能放入曲库` };
    return { ok: false, error: '只有录制完成且尚未发行的歌曲才能放入曲库' };
  }
  const song = source.tracks[0];
  const songThemes = trackThemesOf(source, song);
  const songMix = trackGenreMixOf(source, song);
  s.songVault ??= [];
  const vt: VaultTrack = {
    id: `vt${s.seq++}`, artistId: source.artistId, title: song.title, genre: song.genre ?? source.genre, quality: song.quality, hook: song.hook,
    durationSec: song.durationSec, note: song.note, producerId: song.producerId ?? source.producerId, producerName: song.producerName,
    spark: song.spark, sparkTier: song.sparkTier, sparkNote: song.sparkNote,
    fromProjectId: source.id, fromProjectTitle: source.title, addedAbsWeek: song.addedAbsWeek ?? source.createdAbsWeek,
    vaultAbsWeek: s.date.absWeek, year: s.date.year, theme: songThemes[0] ?? source.theme, themes: songThemes, genreMix: songMix,
  };
  s.songVault.push(vt);
  source.tracks = []; source.trackCount = 0;
  const srcIdx = s.projects.findIndex((p) => p.id === source.id);
  if (srcIdx >= 0) s.projects.splice(srcIdx, 1);
  const artistName = s.artists.find((a) => a.id === source.artistId)?.name ?? '艺人';
  return {
    ok: true, vaultTrack: vt,
    message: `《${song.title}》已放入 ${artistName} 的曲库（${GENRE_MAP[vt.genre]?.name ?? vt.genre} · 质 ${song.quality} / 钩 ${song.hook}）：之后可在专辑企划里「从曲库收歌」重新收进专辑（重制排期费 $${vaultReclaimCost(s).toLocaleString()}），或用于精选集 / 厂牌合辑。`,
  };
}

/** 新版合集专辑 / EP 企划改专辑名（发行前） */
export function renameAlbumCollection(s: GameState, projectId: string, rawTitle: string): { ok: boolean; error?: string; message?: string } {
  const project = s.projects.find((p) => p.id === projectId);
  if (!project) return { ok: false, error: '找不到企划' };
  if (!project.collection) return { ok: false, error: '只有合集式专辑 / EP 企划可以在这里改名' };
  if (project.releaseId || project.status === 'released') return { ok: false, error: '专辑已经确定发行方案，请到作品页改名' };
  const newTitle = rawTitle.trim().slice(0, 40);
  if (!newTitle) return { ok: false, error: '专辑名不能为空' };
  if (newTitle === project.title) return { ok: false, error: '新专辑名与原名相同' };
  const old = project.title;
  project.title = newTitle;
  project.notes.push({ absWeek: s.date.absWeek, year: s.date.year, week: s.date.week, text: `✏️ 专辑企划改名：《${old}》→《${newTitle}》。` });
  if (project.notes.length > 60) project.notes.shift();
  return { ok: true, message: `专辑企划已改名为《${newTitle}》` };
}

/* ============================ r49：已发单曲「旧作新收」进专辑 + 规格判定 + 取消企划 ============================ */

/** 已发行独立单曲收进合集专辑的母带重制与排期费（旧作新收，与旧式专辑收录价同档） */
export function collectReleasedSingleCost(s: GameState): number {
  return Math.round(1800 * dollarScale(s.date.year) / 50) * 50;
}

/** 某首已发行的独立单曲目前被收进了哪张合集专辑（用于 UI 显示「已收进《…》」与防重复收录） */
export function collectedSingleAlbum(s: GameState, releaseId: string): Project | undefined {
  return s.projects.find((p) => p.collection && p.tracks.some((t) => t.fromReleaseId === releaseId));
}

/** 已发行的独立单曲能否收进合集专辑（曲目数上限在 add 时按目标专辑判断；这里只检查单曲本身） */
export function releasedSingleCollectBlocker(s: GameState, releaseId: string): string | null {
  const rel = s.releases.find((r) => r.id === releaseId);
  if (!rel || rel.kind !== 'single') return '只能收录已发行的独立单曲';
  if (!rel.launched) return '这首单曲尚未正式上线（仍在定档备产中），等发行上线后才能收进专辑';
  const srcProj = s.projects.find((p) => p.id === rel.projectId);
  if (!srcProj || srcProj.type !== 'single') return '只能收录由独立单曲企划发行的单曲（专辑的先行曲/后续曲已属于专辑企划）';
  if (rel.singleRole && rel.singleRole !== 'standalone') return '只能收录以独立单曲身份发行的作品（先行曲/后续曲已属于专辑企划）';
  const used = collectedSingleAlbum(s, releaseId);
  if (used) return `这首单曲已经收进《${used.title}》了，不能重复收进第二张专辑`;
  return null;
}

/** r49：把已发行的独立单曲以「旧作新收」收进同艺人的合集专辑 / EP 企划
 *  - 原独立单曲企划、发行记录、销量与榜单全部保留不动；专辑里新增一首曲目（带 fromReleaseId / singleReleaseId 标记，防止重复打单或移出曲库）
 *  - 需付母带重制与排期费（collectReleasedSingleCost）；录制成本早已在单曲录制时结算
 *  - 收满 8 首自动升为专辑，不足 8 首自动按 EP 判定；再收歌会重置母带精修状态
 *  - 专辑正式发行时，launchRelease 会带动这些旧单曲回温（热度 +6、流媒体加成 2 周） */
export function addReleasedSingleToAlbum(s: GameState, releaseId: string, albumProjectId: string): { ok: boolean; error?: string; message?: string; track?: Track; cost?: number } {
  const target = s.projects.find((p) => p.id === albumProjectId);
  if (!target) return { ok: false, error: '找不到目标专辑企划' };
  if (!target.collection) return { ok: false, error: '只能收进新版「专辑企划 / EP 企划」；旧式边录边收企划请用其「收歌/加录」按钮' };
  if (target.releaseId || target.status !== 'finished') return { ok: false, error: '这张专辑已经定档 / 发行或已不可编辑，不能再收歌' };
  const blocker = releasedSingleCollectBlocker(s, releaseId);
  if (blocker) return { ok: false, error: blocker };
  const rel = s.releases.find((r) => r.id === releaseId)!;
  const srcProj = s.projects.find((p) => p.id === rel.projectId)!;
  if (rel.artistId !== target.artistId || srcProj.artistId !== target.artistId) return { ok: false, error: '只能把同一艺人的已发行单曲收进 TA 的专辑' };
  if (target.tracks.length >= COLLECTION_ALBUM_MAX_TRACKS) return { ok: false, error: `这张专辑最多收进 ${COLLECTION_ALBUM_MAX_TRACKS} 首歌` };
  if (!s.artists.some((a) => a.id === target.artistId)) return { ok: false, error: '找不到该艺人（可能已离队），无法继续收歌' };
  const srcTrack = srcProj.tracks.find((t) => t.id === rel.trackIds[0]) ?? srcProj.tracks[0];
  if (!srcTrack) return { ok: false, error: '找不到这首单曲的曲目' };
  const cost = collectReleasedSingleCost(s);
  if (s.label.cash < cost) return { ok: false, error: `现金不足：把已发行单曲收进专辑需要母带重制与排期费 $${cost.toLocaleString()}` };
  // 扣费：只付旧作新收的母带重制与排期费
  s.label.cash -= cost; s.label.totalCosts += cost; target.totalCost += cost;
  const producer = s.producers.find((p) => p.id === srcProj.producerId);
  const srcThemes = trackThemesOf(srcProj, srcTrack);
  const srcMix = trackGenreMixOf(srcProj, srcTrack);
  const g = srcMix[0] ?? srcTrack.genre ?? srcProj.genre ?? target.genre;
  const srcTheme = srcThemes[0] ?? srcProj.theme ?? '';
  const track: Track = {
    ...srcTrack,
    id: `tk${s.seq++}`,
    trackNo: target.tracks.length + 1,
    genre: g,
    genreMix: srcMix,
    theme: srcTheme,
    themes: srcThemes,
    producerId: srcTrack.producerId ?? srcProj.producerId,
    producerName: srcTrack.producerName ?? producer?.name ?? '—',
    note: srcTrack.note ? `${srcTrack.note}（原为 ${rel.releaseYear} 年独立单曲《${rel.title}》，旧作新收）` : `旧作新收自 ${rel.releaseYear} 年独立单曲《${rel.title}》`,
    fromReleaseId: rel.id,
    singleReleaseId: rel.id,
    addedAbsWeek: s.date.absWeek,
  };
  target.tracks.push(track);
  target.trackCount = target.tracks.length;
  target.mastered = false;
  if (target.tracks.length === 1) { target.genre = g; target.theme = srcTheme; target.themes = srcThemes; target.genreMix = srcMix; }
  const srcCohesion = srcProj.cohesion ?? 80;
  const oldCohesion = target.cohesion ?? 80;
  target.cohesion = clamp(Math.round(((oldCohesion * (target.tracks.length - 1)) + srcCohesion) / target.tracks.length), 55, 97);
  const judged = normalizeCollectionType(s, target, true);
  target.notes.push({
    absWeek: s.date.absWeek, year: s.date.year, week: s.date.week,
    text: `📼 旧作新收：把 ${rel.releaseYear} 年发行的独立单曲《${rel.title}》收进《${target.title}》作为第 ${track.trackNo} 首（${GENRE_MAP[g]?.name ?? g} · 质 ${track.quality} / 钩 ${track.hook}）；原单曲的发行记录与榜单保留，专辑发行时还会带动这首旧单曲回温。母带重制与排期费 $${cost.toLocaleString()}。`,
  });
  if (target.notes.length > 60) target.notes.shift();
  const typeLabel = judged === 'ep' ? 'EP' : '专辑';
  return {
    ok: true, track, cost,
    message: `已把《${rel.title}》以「旧作新收」收进${typeLabel}《${target.title}》第 ${track.trackNo} 首（现有 ${target.tracks.length} 首，累计投入 $${Math.round(target.totalCost).toLocaleString()}；单曲原发行与榜单保留）。`,
  };
}

export interface ProjectCancelInfo {
  ok: boolean;
  error?: string;
  pendingLaunch?: boolean;      // 有已定档但尚未正式上线/发行的方案——取消会撤回该方案
  restoresSongs?: number;       // 合集专辑取消后退回「待发行 · 已录完的歌曲」的曲目数
  dropsRolledSingles?: number;  // 合集专辑取消后随专辑移除的「已发行单曲旧作新收副本」数（原单曲发行不受影响）
}

/** 预览某企划能否取消（已正式上线的作品不可取消；合集取消会把未发行的已录歌曲退回待发行池） */
export function projectCancelInfo(s: GameState, project: Project | undefined | null): ProjectCancelInfo {
  if (!project) return { ok: false, error: '找不到企划' };
  if (project.status === 'abandoned') return { ok: false, error: '企划已经取消' };
  const rels = (s.releases ?? []).filter((r) => r.projectId === project.id);
  if (rels.some((r) => r.launched)) return { ok: false, error: '企划已经正式发行，不能取消（已上线作品会保留在曲库、榜单与历史里）' };
  if (project.status === 'recording') return { ok: true };
  const pendingLaunch = rels.length > 0 || !!project.releaseId || (project.type === 'single' && !!project.tracks[0] && isTrackSingled(s, project, project.tracks[0]));
  if (project.collection) {
    const restore = project.tracks.filter((t) => !t.fromReleaseId).length;
    return { ok: true, pendingLaunch, restoresSongs: restore, dropsRolledSingles: project.tracks.length - restore };
  }
  return { ok: true, pendingLaunch };
}

/** r49：取消企划（录制中 / 已录完待发行 / 未上线定档 / 合集专辑均可）
 *  - 已正式上线（release.launched）的作品不可取消；
 *  - 未正式上线的定档方案会被撤回（移除未上线 Release、解除曲目 singleReleaseId；已扣费用不退回）；
 *  - 合集专辑取消：未发行的已录歌曲全部退回「待发行 · 已录完的歌曲」为独立单曲企划（可重新决定去向），
 *    「旧作新收」的已发行单曲副本随专辑移除但原独立单曲的发行/榜单/企划完全保留；已投入费用不退回；
 *  - 单曲 / 旧式专辑 / 混音专辑 / 现场专辑：标为 abandoned（不进入待发行/已发行列表，保留在「全部」里可查日志）。 */
export function cancelProject(s: GameState, projectId: string): { ok: boolean; error?: string; message?: string; restoredProjectIds?: string[] } {
  const project = s.projects.find((p) => p.id === projectId);
  const info = projectCancelInfo(s, project);
  if (!info.ok || !project) return { ok: false, error: info.error ?? '企划不能取消' };
  const rels = (s.releases ?? []).filter((r) => r.projectId === project.id);
  const relIds = new Set(rels.map((r) => r.id));
  const wasRolledBack = rels.length > 0 || !!project.releaseId || (project.type === 'single' && !!project.tracks[0] && isTrackSingled(s, project, project.tracks[0]));
  if (relIds.size > 0) s.releases = s.releases.filter((r) => !relIds.has(r.id));
  if (project.releaseId) project.releaseId = undefined;
  // 撤回未上线的定档方案时，解除这些方案占用的 singleReleaseId（不会碰已发行独立单曲的标记）
  for (const p of s.projects) {
    for (const t of p.tracks) if (t.singleReleaseId && relIds.has(t.singleReleaseId)) delete t.singleReleaseId;
  }
  const head = project.type === 'single' ? '单曲企划' : project.collection ? (project.type === 'ep' ? 'EP 合集企划' : '专辑合集企划') : project.type === 'ep' ? 'EP 企划' : project.variant === 'remix' ? '混音专辑企划' : project.variant === 'live' ? '现场专辑企划' : '专辑企划';
  let message = '';
  let restoredProjectIds: string[] = [];
  if (project.collection) {
    const restored: Project[] = [];
    let dropped = 0;
    for (const t of project.tracks) {
      if (t.fromReleaseId) { dropped += 1; continue; } // 旧作新收副本：原独立单曲与发行保留
      if (isTrackSingled(s, project, t)) { dropped += 1; continue; } // 兜底：仍挂着单曲发行的曲目不复制，避免重复
      const { singleReleaseId: _sr, fromReleaseId: _fr, ...clean } = t;
      const prodSkill = s.producers.find((x) => x.id === (t.producerId ?? project.producerId))?.skill ?? 2;
      const restoredThemes = trackThemesOf(project, t);
      const restoredMix = trackGenreMixOf(project, t);
      const sp: Project = {
        id: `pr${s.seq++}`, artistId: project.artistId, title: t.title, type: 'single',
        genre: restoredMix[0] ?? t.genre ?? project.genre, genreMix: restoredMix,
        theme: restoredThemes[0] ?? t.theme ?? project.theme ?? '', themes: restoredThemes, cover: project.cover,
        status: 'finished', createdAbsWeek: s.date.absWeek, createdYear: s.date.year, weeksTotal: 0, weeksLeft: 0, progress: 100,
        producerId: t.producerId ?? project.producerId, studioTier: project.studioTier, ghostWriter: false, approach: 'standard', explicitPlan: project.explicitPlan ?? 'clean',
        cohesion: 80, funnel: 0, weeklyCost: projectWeeklyCost(s, 'single', project.studioTier, prodSkill, 'standard'),
        totalCost: 0, energyDrain: 0,
        notes: [{ absWeek: s.date.absWeek, year: s.date.year, week: s.date.week, text: `↩️ 原合集企划《${project.title}》已取消：这首单独录制的歌退回「待发行 · 已录完的歌曲」，可重新决定 💿 发单曲 / 📀 收进专辑 / 🗄️ 放入曲库（原录制投入已沉没，不退回现金）。` }],
        trackCount: 1, tracks: [{ ...clean, trackNo: 1 }], mastered: false, preHype: 0, autoRelease: false, preSinglesReleased: 0, tempoLabel: '', moodLabel: '',
      };
      restored.push(sp);
    }
    if (restored.length > 0) s.projects.push(...restored);
    restoredProjectIds = restored.map((x) => x.id);
    project.tracks = []; project.trackCount = 0;
    project.status = 'abandoned'; delete project.eraPlan; project.autoRelease = false; project.paused = false;
    const notes = [
      `🗑️ 企划取消：${head}《${project.title}》已取消（已投入 $${Math.round(project.totalCost).toLocaleString()} 不退回${wasRolledBack ? '，未上线的定档方案已撤回' : ''}）。`,
      restored.length > 0 ? `已录完的 ${restored.length} 首歌曲已退回「待发行 · 已录完的歌曲」，可重新决定发单曲 / 收进专辑 / 放入曲库。` : '',
      dropped > 0 ? `${dropped} 首「旧作新收」的已发行单曲副本随专辑移除——原独立单曲的企划、发行记录与榜单不受影响。` : '',
    ].filter(Boolean).join('');
    project.notes.push({ absWeek: s.date.absWeek, year: s.date.year, week: s.date.week, text: notes });
    message = `已取消${head}《${project.title}》` + (restored.length > 0 ? `：${restored.length} 首已录歌曲退回「待发行」池` : '') + (dropped > 0 ? `；${dropped} 首旧作新收副本已移除（原独立单曲不受影响）` : '') + `。已投入费用不退回${wasRolledBack ? '；未上线的定档方案已撤回' : ''}。`;
  } else {
    project.status = 'abandoned'; delete project.eraPlan; project.autoRelease = false; project.paused = false;
    project.notes.push({
      absWeek: s.date.absWeek, year: s.date.year, week: s.date.week,
      text: `🗑️ 企划取消：${head}《${project.title}》已取消（已投入 $${Math.round(project.totalCost).toLocaleString()} 不退回${wasRolledBack ? '，未上线的定档方案已撤回' : ''}）。`,
    });
    message = `已取消${head}《${project.title}》。已投入费用不退回${wasRolledBack ? '；未上线的定档方案已撤回' : ''}。`;
  }
  if (project.notes.length > 60) project.notes.shift();
  return { ok: true, message, restoredProjectIds };
}
