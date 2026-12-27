/* r69：歌曲主题多选 + 流派混搭（Genre Mix）——纯函数工具与基础加成
 * - 主题最多 3 个（第 1 个为主主题）；主题越多歌词维度越丰富，但每个额外主题略降专辑整体性。
 * - 流派最多 3 个（第 1 个为主流派，权重最高）；混搭流派按权重综合艺人亲和度、制作人匹配、市场口味与主题契合。
 * - 旧存档只有单 theme / genre 时自动退化为单元素数组，不产生 NaN、不需要迁移写库。
 * 现实参照：Old Town Road（country × trap）、Despacito（Latin pop × reggaeton × urban）、Uptown Funk（funk × pop × R&B）、
 * Havana（Latin × pop × hip-hop）等跨流派热单；以及“专辑 deep cut / B 面遗珠”现象（Silver Springs、Let Down、Running Up That Hill 等）。 */
import type { Artist, GenreId, Producer, Project, Track, VaultTrack } from './types';
import { APPROACH_MAP, STUDIO_TIERS, THEME_MAP, THEMES } from './content';
import { GENRE_MAP, availableGenres, genreAffinity, genreMatches } from './genres';

export const MAX_SONG_THEMES = 3;
export const MAX_SONG_GENRES = 3;

const HARD_GENRES: GenreId[] = ['hiphop', 'punk', 'metal', 'rock', 'rnb', 'grunge', 'hardrock', 'glammetal', 'poppunk', 'gangstarap', 'drill', 'crunk', 'boombap'];
const COMMERCIAL_GENRES: GenreId[] = ['pop', 'hiphop', 'disco', 'edm', 'dancepop', 'electropop', 'poprap', 'teenpop', 'eurodance', 'tropicalhouse', 'contemporaryrnb', 'countrypop', 'latinpop'];
const DEFAULT_GENRE: GenreId = 'adultpop';

/** 规范化主题多选：去重、过滤未知主题、最多 3 个；allowEmpty 时允许返回 [] */
export function normalizeThemes(input: unknown, fallback?: string, allowEmpty = false): string[] {
  const arr = Array.isArray(input) ? input : (typeof input === 'string' && input ? [input] : []);
  const out: string[] = [];
  for (const raw of arr) {
    if (typeof raw !== 'string') continue;
    const t = raw.trim();
    if (!t || !THEME_MAP[t] || out.includes(t)) continue;
    out.push(t);
    if (out.length >= MAX_SONG_THEMES) break;
  }
  if (out.length === 0 && fallback && THEME_MAP[fallback]) out.push(fallback);
  if (out.length === 0 && !allowEmpty) out.push(THEMES[0].name);
  return out;
}

/** 读取企划主题列表（兼容旧存档只有 theme） */
export function projectThemesOf(project: Pick<Project, 'theme' | 'themes'> | null | undefined): string[] {
  if (!project) return [];
  const raw = Array.isArray(project.themes) && project.themes.length > 0 ? project.themes : (project.theme ? [project.theme] : []);
  return normalizeThemes(raw, project.theme, true);
}

/** 读取曲目主题列表（缺省继承企划主题） */
export function trackThemesOf(project: Pick<Project, 'theme' | 'themes'> | null | undefined, track: Pick<Track, 'theme' | 'themes'> | null | undefined): string[] {
  if (track && Array.isArray(track.themes) && track.themes.length > 0) return normalizeThemes(track.themes, track.theme, true);
  if (track?.theme) return normalizeThemes([track.theme], track.theme, true);
  return projectThemesOf(project);
}

/** 规范化流派混搭：主流派固定第一，去重、已知流派、过滤不在当前年份存在的流派（可选），最多 3 个 */
export function composeGenreMix(
  primary: GenreId | undefined,
  extras?: unknown,
  opts: { year?: number | null; fallback?: GenreId } = {},
): GenreId[] {
  const p: GenreId = primary && GENRE_MAP[primary] ? primary : (opts.fallback && GENRE_MAP[opts.fallback] ? opts.fallback : 'pop');
  const out: GenreId[] = [p];
  const avail = opts.year == null ? null : new Set(availableGenres(opts.year).map((g) => g.id));
  const arr = Array.isArray(extras) ? extras : (typeof extras === 'string' ? [extras] : []);
  for (const raw of arr) {
    if (typeof raw !== 'string') continue;
    const id = raw as GenreId;
    if (!GENRE_MAP[id] || out.includes(id)) continue;
    if (avail && !avail.has(id)) continue;
    out.push(id);
    if (out.length >= MAX_SONG_GENRES) break;
  }
  return out;
}

export function projectGenreMixOf(project: Pick<Project, 'genre' | 'genreMix'> | null | undefined): GenreId[] {
  if (!project) return [];
  const extras = Array.isArray(project.genreMix) && project.genreMix.length > 0 ? project.genreMix : [project.genre];
  return composeGenreMix(project.genre, extras, { fallback: project.genre });
}

export function trackGenreMixOf(project: Pick<Project, 'genre' | 'genreMix'> | null | undefined, track: Pick<Track, 'genre' | 'genreMix'> | null | undefined): GenreId[] {
  if (track && Array.isArray(track.genreMix) && track.genreMix.length > 0) return composeGenreMix(track.genreMix[0], track.genreMix, { fallback: track.genre ?? project?.genre });
  // 曲目未单独标 genreMix：若曲风等于企划主流派则继承企划混搭；否则为该曲目单流派
  if (track?.genre && track.genre === project?.genre && project?.genreMix && project.genreMix.length > 0) return projectGenreMixOf(project);
  if (track?.genre) return [track.genre];
  return projectGenreMixOf(project);
}

/** 流派权重：1 个 100%；2 个 72/28；3 个 60/25/15（主流派始终占最大权重） */
export function genreMixWeights(n: number): number[] {
  const len = Math.max(1, Math.min(MAX_SONG_GENRES, Math.round(n) || 1));
  if (len === 1) return [1];
  if (len === 2) return [0.72, 0.28];
  return [0.6, 0.25, 0.15];
}

export function genreMixWeighted(mix: GenreId[], valueFn: (g: GenreId) => number): number {
  if (!mix.length) return 0;
  const w = genreMixWeights(mix.length);
  let t = 0, sw = 0;
  for (let i = 0; i < mix.length; i++) {
    const wt = w[Math.min(i, w.length - 1)] ?? 0;
    t += (Number.isFinite(valueFn(mix[i])) ? valueFn(mix[i]) : 0) * wt;
    sw += wt;
  }
  return sw > 0 ? t / sw : 0;
}

/** 混搭流派下艺人的综合亲和度（主流派 72%/60% 权重） */
export function genreMixAffinity(artist: Pick<Artist, 'affinity'> | null | undefined, mix: GenreId[]): number {
  const list = mix.length ? mix : [DEFAULT_GENRE];
  return genreMixWeighted(list, (g) => artist?.affinity?.[g] ?? 55);
}

/** 制作人对混搭流派的匹配度（0–1；r1022 支持流派家族：精确 1 / 家族 ~0.82 / 亲缘 ~0.74 / 同家族兄弟 ~0.58） */
export function producerGenreMatch(producer: Pick<Producer, 'genres'> | null | undefined, mix: GenreId[]): number {
  const list = mix.length ? mix : [DEFAULT_GENRE];
  if (!producer) return 0;
  return genreMixWeighted(list, (g) => Math.min(1, genreAffinity(producer.genres ?? [], g) * 1.05));
}

/** 硬核流派占比（用于脏标审核：流派混搭按加权占比是否 ≥50% 判定） */
export function hardGenreShare(mix: GenreId[]): number {
  return genreMixWeighted(mix.length ? mix : [DEFAULT_GENRE], (g) => HARD_GENRES.includes(g) ? 1 : 0);
}
export function isHardGenreMix(mix: GenreId[]): boolean {
  return hardGenreShare(mix) >= 0.5;
}

/** 商业抓耳流派加成（旧：pop/hiphop/disco/edm +4 hook，单流派完全一致；混搭按权重） */
export function commercialGenreHookBonus(mix: GenreId[]): number {
  return 4 * genreMixWeighted(mix.length ? mix : [DEFAULT_GENRE], (g) => COMMERCIAL_GENRES.includes(g) ? 1 : 0);
}

/** 流派混搭的融合创意加成与整体性代价（只对 2–3 个流派生效） */
export function genreFusionBonus(mix: GenreId[]): { q: number; h: number } {
  const n = mix.length;
  if (n <= 1) return { q: 0, h: 0 };
  return n === 2 ? { q: 1.2, h: 0.6 } : { q: 1.7, h: 0.9 };
}
export function genreMixCohesionPenalty(mix: GenreId[]): number {
  return Math.max(0, mix.length - 1) * -1.2;
}

export interface ThemeMixEffect {
  themes: string[];
  primaryTheme: string;
  label: string;
  holiday: boolean;
  synergy: boolean;
  quality: number;
  hook: number;
  cohesion: number;
  note: string;
}

/** 多主题对流派契合、质量/抓耳与整体性的影响（单主题时与旧规则完全一致：契合 +4/+2，不契合 -2/-2） */
export function themeMixEffect(themesInput: unknown, genreMix: GenreId[], fallbackTheme?: string): ThemeMixEffect {
  const themes = normalizeThemes(themesInput, fallbackTheme, true);
  const mix = genreMix.length ? genreMix : [DEFAULT_GENRE];
  if (themes.length === 0) {
    return { themes: [], primaryTheme: '', label: '', holiday: false, synergy: false, quality: 0, hook: 0, cohesion: 0, note: '' };
  }
  const flags = themes.map((name) => {
    const t = THEME_MAP[name];
    return !!t && mix.some((g) => genreMatches(t.synergy, g));
  });
  const synergy = flags.some(Boolean);
  const baseQ = synergy ? 4 : -2;
  const baseH = synergy ? 2 : -2;
  let extraQ = 0, extraH = 0;
  for (let i = 1; i < themes.length; i++) {
    if (flags[i]) { extraQ += 0.8; extraH += 0.4; } else { extraQ += 0.1; }
  }
  const quality = baseQ + extraQ;
  const hook = baseH + extraH;
  const cohesion = Math.max(0, themes.length - 1) * -0.8;
  const holiday = themes.some((name) => !!THEME_MAP[name]?.holiday);
  const label = themes.join(' × ');
  const note = themes.length === 1
    ? (synergy ? `「${label}」与流派契合：质量 +4 / 抓耳 +2` : `「${label}」与流派不契合：质量 -2 / 抓耳 -2`)
    : `「${label}」多主题：${synergy ? '契合' : '不契合'}，质量 ${quality >= 0 ? '+' : ''}${quality.toFixed(1)} / 抓耳 ${hook >= 0 ? '+' : ''}${hook.toFixed(1)}；整体性 ${cohesion.toFixed(1)}`;
  return { themes, primaryTheme: themes[0], label, holiday, synergy, quality, hook, cohesion, note };
}

/** 主题偏好匹配：多主题里只要有一个是 TA 喜欢的主题就算「真心想做」（兼容旧单主题） */
export function themePreferenceMatch(themes: string[], prefThemes: string[] | undefined): boolean {
  if (!prefThemes || prefThemes.length === 0) return false;
  return themes.some((t) => prefThemes.includes(t));
}

export function isHolidayProject(project: Pick<Project, 'theme' | 'themes'> | null | undefined): boolean {
  return projectThemesOf(project).some((t) => !!THEME_MAP[t]?.holiday);
}

/** 主题/流派展示用短标签 */
export function projectMixLabel(project: Pick<Project, 'theme' | 'themes' | 'genre' | 'genreMix'> | null | undefined): string {
  if (!project) return '';
  const themes = projectThemesOf(project);
  const mix = projectGenreMixOf(project);
  const th = themes.length ? themes.join(' × ') : '';
  const ge = mix.map((g) => GENRE_MAP[g]?.name ?? g).join(' × ');
  return th ? `${th}主题 · ${ge}` : ge;
}

/** 曲目展示用主题/流派混搭标签（空则回退） */
export function trackMixBadges(project: Pick<Project, 'theme' | 'themes' | 'genre' | 'genreMix'> | null | undefined, track: Pick<Track, 'theme' | 'themes' | 'genre' | 'genreMix'> | null | undefined): { themes: string[]; genres: GenreId[]; themeLabel: string; genreLabel: string } {
  const themes = trackThemesOf(project, track);
  const genres = trackGenreMixOf(project, track);
  return {
    themes, genres,
    themeLabel: themes.join(' × '),
    genreLabel: genres.map((g) => GENRE_MAP[g]?.name ?? g).join(' × '),
  };
}

/** 主题/流派组合的“混搭标签”短句（给日志/新闻/卡片用） */
export function mixHighlight(project: Pick<Project, 'theme' | 'themes' | 'genre' | 'genreMix'>): string {
  const themes = projectThemesOf(project);
  const mix = projectGenreMixOf(project);
  const parts: string[] = [];
  if (themes.length > 1) parts.push(`${themes.length} 主题（${themes.join(' × ')}）`);
  if (mix.length > 1) parts.push(`流派混搭（${mix.map((g) => GENRE_MAP[g]?.name ?? g).join(' × ')}）`);
  return parts.join(' · ');
}

/** 质量/抓耳预览（与 projects.trackBase / estimateProjectQuality 共用同一套主题×流派混搭公式） */
export function projectBaseStats(opts: {
  artist: Pick<Artist, 'stats' | 'affinity' | 'creativity' | 'genre' | 'kind' | 'traits'>;
  producer: Pick<Producer, 'skill' | 'genres'>;
  themes: string[];
  genreMix: GenreId[];
  studioTier: number;
  approach: keyof typeof APPROACH_MAP | string;
  ghost: boolean;
  year?: number;
}): { q: number; h: number; aff: number; match: number } {
  const { artist, producer } = opts;
  const mix = opts.genreMix.length ? opts.genreMix : [DEFAULT_GENRE];
  const themeFx = themeMixEffect(opts.themes, mix);
  const fusion = genreFusionBonus(mix);
  const aff = genreMixAffinity(artist, mix);
  const affIdx = 0.75 + 0.25 * (aff / 100);
  const match = producerGenreMatch(producer, mix);
  const qMult = 0.55 + 0.75 * match;
  const hMult = 0.55 + 0.70 * match;
  const ghost = opts.ghost ? 16 : 0;
  const talent = 0.45 * (artist.stats.writing + ghost) * affIdx + 0.35 * artist.stats.vocal * affIdx + 0.2 * artist.stats.stage;
  const pSkill = producer.skill ?? 2;
  const app = APPROACH_MAP[opts.approach as keyof typeof APPROACH_MAP] ?? APPROACH_MAP.standard;
  const studioMod = STUDIO_TIERS[opts.studioTier]?.qualityMod ?? 0;
  const traitQ = ((artist.traits ?? []).includes('perfectionist') ? 5 : 0) + ((artist.traits ?? []).includes('bandsoul') && artist.kind === 'band' ? 5 : 0);
  const q = 32 + (talent - 50) * 0.52 + (aff - 80) * 0.24
    + 3 + pSkill * 2.1 * qMult
    + studioMod + app.qualityMod
    + themeFx.quality + fusion.q + traitQ
    + artist.creativity * 0.07;
  const hookTalent = 0.42 * artist.stats.charm + 0.3 * artist.stats.vocal + 0.18 * artist.stats.stage + 0.1 * (artist.stats.writing + ghost);
  const h = 30 + (hookTalent - 50) * 0.5
    + 2 + pSkill * 1.5 * hMult + artist.creativity * 0.05
    + themeFx.hook + fusion.h + commercialGenreHookBonus(mix)
    + (opts.approach === 'polish' ? 2 : 0);
  return { q, h, aff, match };
}

/** 主题/流派混搭的完整说明（UI 用） */
export function mixSummaryLines(themes: string[], genreMix: GenreId[], artist: Pick<Artist, 'affinity'>, producer: Pick<Producer, 'genres'> | null): string[] {
  const t = themeMixEffect(themes, genreMix);
  const w = genreMixWeights(genreMix.length);
  const lines: string[] = [];
  if (themes.length > 0) lines.push(`主题：${t.label}（${t.synergy ? '契合流派' : '与流派不够契合'}；质量 ${t.quality >= 0 ? '+' : ''}${t.quality.toFixed(1)} / 抓耳 ${t.hook >= 0 ? '+' : ''}${t.hook.toFixed(1)}${themes.length > 1 ? `；额外主题整体性 ${t.cohesion.toFixed(1)}` : ''}）`);
  if (genreMix.length > 1) {
    const seg = genreMix.map((g, i) => `${GENRE_MAP[g]?.name ?? g} ${Math.round((w[i] ?? 0) * 100)}%`).join(' / ');
    lines.push(`流派混搭：${seg}；综合亲和度 ${Math.round(genreMixAffinity(artist, genreMix))}${producer ? `，制作人匹配 ${Math.round(producerGenreMatch(producer, genreMix) * 100)}%` : ''}（融合创意 质 +${genreFusionBonus(genreMix).q.toFixed(1)} / 钩 +${genreFusionBonus(genreMix).h.toFixed(1)}，整体性 ${genreMixCohesionPenalty(genreMix).toFixed(1)}）`);
  }
  return lines;
}

/** 兼容 VaultTrack：把曲库曲目转成主题/流派数组（旧曲库字段缺省时回退） */
export function vaultTrackThemes(v: Pick<VaultTrack, 'theme' | 'themes'>): string[] {
  return normalizeThemes(Array.isArray(v.themes) && v.themes.length ? v.themes : (v.theme ? [v.theme] : []), v.theme, true);
}
export function vaultTrackGenreMix(v: Pick<VaultTrack, 'genre' | 'genreMix'>, fallback?: GenreId): GenreId[] {
  return composeGenreMix(v.genreMix?.[0] ?? v.genre ?? fallback, Array.isArray(v.genreMix) && v.genreMix.length ? v.genreMix : [v.genre], { fallback: fallback ?? v.genre });
}
