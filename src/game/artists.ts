/* 艺人：特质、成员数值合成、生成、星探候选、签约条件评估、续约 */
import { Artist, ArtistMember, ArtistStats, AvatarLook, ContractType, GameState, GenreId, MemberStats, ScoutCandidate } from './types';
import { albumCommitmentForYears } from './contracts';
import { Rng, clamp, round, stateRng } from './rng';
import { GENRE_MAP, GENRES, availableGenres, genrePopularity } from './genres';
import { dollarScale } from './eras';
import { randomLook } from './avatar';
import { genArtistName, genBandName, genPersonName } from './names';
import { initRegionPop } from './global';

export interface TraitDef {
  id: string;
  name: string;
  icon: string;
  desc: string;
  tone: 'good' | 'mixed' | 'bad';
}

export const TRAITS: TraitDef[] = [
  { id: 'genius', name: '创作天才', icon: '✒️', desc: '创作 +12，写歌时灵感累积 +30%。', tone: 'good' },
  { id: 'liveking', name: '现场之王', icon: '🎙️', desc: '舞台 +12，电视打歌与现场舞台效果 +25%。', tone: 'good' },
  { id: 'perfectionist', name: '完美主义', icon: '🎯', desc: '作品质量 +5，但每个企划多花 1 周。', tone: 'mixed' },
  { id: 'workaholic', name: '工作狂', icon: '⚡', desc: '录音效率 +10%，但休整时体力恢复较慢。', tone: 'mixed' },
  { id: 'party', name: '派对动物', icon: '🪩', desc: '热衷派对与夜生活：不惧大胆尺度、派对/夜店主题更契合，但酗酒、成瘾与酒驾、绯闻风险明显上升。', tone: 'mixed' },
  { id: 'glassheart', name: '玻璃心', icon: '💔', desc: '对负面评价与压力更敏感，容易陷入焦虑与抑郁，需要细心照料。', tone: 'bad' },
  { id: 'idol', name: '偶像魅力', icon: '✨', desc: '魅力 +10，同步许可报价更高。', tone: 'good' },
  { id: 'business', name: '商业头脑', icon: '💼', desc: '签约预付金要价 -15%，续约预付金要价 -12%。', tone: 'good' },
  { id: 'drama', name: '戏精', icon: '🎭', desc: '话题不断：热度加成、事件更多，但绯闻与电台封杀风险更高。', tone: 'mixed' },
  { id: 'nightowl', name: '夜猫子', icon: '🌙', desc: '写歌时灵感累积 +25%，但接通告时体力消耗 +20%。', tone: 'good' },
  { id: 'loyal', name: '重情重义', icon: '🤝', desc: '不会被对手挖走；签约预付金 -7%、版税 -2%，续约预付金 -15%、版税 -0.8%，初始粉圈口碑 +8。', tone: 'good' },
  { id: 'pride', name: '骄傲', icon: '👑', desc: '续约预付金要价 +18%；艺术追求更高、更抗拒大胆尺度，上节目时更容易说错话。', tone: 'mixed' },
  { id: 'slowburn', name: '慢热型', icon: '🕯️', desc: '发行首周销量略低，但热度衰减更慢、榜单后劲更足。', tone: 'good' },
  { id: 'hype', name: '话题制造机', icon: '📣', desc: '作品初始热度 +5，热度自然衰减更慢。', tone: 'good' },
  { id: 'addict', name: '成瘾体质', icon: '⚠️', desc: '压力过高时容易陷入药物成瘾，需要及时休整或康复治疗。', tone: 'bad' },
  { id: 'bandsoul', name: '乐队灵魂', icon: '🎸', desc: '乐队作品质量 +5，成员更团结，内讧概率降低。', tone: 'good' },
  { id: 'stubborn', name: '固执', icon: '🪨', desc: '续约与谈判更难，创作型歌手会坚决守住词曲版权。', tone: 'mixed' },
  { id: 'prodigy', name: '早熟天才', icon: '🌟', desc: '成长速度 +40%，年轻艺人实力提升飞快。', tone: 'good' },
];

export const TRAIT_MAP: Record<string, TraitDef> = Object.fromEntries(TRAITS.map((t) => [t.id, t]));

export function genderLabel(g?: 'm' | 'f'): string {
  return g === 'm' ? '男' : g === 'f' ? '女' : '';
}

/** 青少年偶像：年轻、魅力型单人歌手（阳光少年/清纯邻家/性感魅惑人设或高魅力低创作），流行/K-Pop/J-Pop 等偶像流派；电台 DJ 不爱放他们的歌（电台听众 ×0.72），单曲更依赖粉丝盘。 */
export function isTeenIdol(a: Pick<Artist, 'age' | 'persona' | 'kind' | 'stats' | 'genre' | 'traits' | 'fame'>): boolean {
  if (a.kind === 'band') return false;
  if (a.age > 25) return false;
  if (!['pop', 'kpop', 'jpop', 'rnb', 'citypop', 'synthpop', 'disco', 'reggaeton', 'dancepop', 'teenpop', 'electropop', 'poprock', 'altpop', 'contemporaryrnb'].includes(a.genre)) return false;
  const personaIdol = a.persona === 'sunny' || a.persona === 'clean' || a.persona === 'sexy';
  const charmHeavy = a.stats.charm >= 72 && a.stats.writing < 62;
  return personaIdol || charmHeavy;
}

export function hasTrait(a: Pick<Artist, 'traits'>, id: string): boolean {
  return a.traits.includes(id);
}

const RELATED_GENRES: Record<GenreId, GenreId[]> = {
  pop: ['rnb', 'synthpop', 'disco', 'edm'],
  rock: ['folk', 'punk', 'grunge', 'metal', 'country'],
  soul: ['rnb', 'funk', 'jazz', 'disco'],
  country: ['folk', 'rock', 'pop'],
  folk: ['country', 'rock', 'jazz'],
  jazz: ['soul', 'rnb', 'funk'],
  disco: ['funk', 'soul', 'pop', 'synthpop'],
  funk: ['soul', 'disco', 'rnb', 'hiphop'],
  punk: ['rock', 'grunge', 'metal'],
  metal: ['rock', 'punk', 'grunge'],
  hiphop: ['rnb', 'funk', 'edm'],
  rnb: ['soul', 'pop', 'hiphop'],
  edm: ['pop', 'synthpop', 'disco'],
  synthpop: ['pop', 'edm', 'disco'],
  grunge: ['rock', 'punk', 'metal'],
  reggae: ['soul', 'funk', 'latin'],
  latin: ['pop', 'reggae', 'disco'],
  blues: ['rock', 'soul', 'jazz', 'country', 'rockabilly', 'americana'],
  gospel: ['soul', 'rnb', 'jazz', 'pop', 'blues'],
  classical: ['jazz', 'folk', 'synthpop', 'jpop'],
  swing: ['jazz', 'blues', 'soul', 'pop', 'country'],
  rockabilly: ['rock', 'country', 'blues', 'pop', 'folk'],
  altrock: ['rock', 'grunge', 'indie', 'punk', 'emo'],
  indie: ['altrock', 'pop', 'folk', 'synthpop', 'emo'],
  emo: ['altrock', 'punk', 'indie', 'pop', 'grunge'],
  bluegrass: ['country', 'folk', 'americana', 'gospel', 'blues'],
  americana: ['country', 'folk', 'indie', 'blues', 'bluegrass'],
  smoothjazz: ['jazz', 'soul', 'rnb', 'pop', 'citypop'],
  house: ['edm', 'disco', 'funk', 'pop', 'synthpop'],
  kpop: ['pop', 'rnb', 'hiphop', 'edm', 'jpop'],
  jpop: ['pop', 'synthpop', 'citypop', 'rock', 'kpop'],
  reggaeton: ['latin', 'reggae', 'hiphop', 'pop', 'edm'],
  citypop: ['synthpop', 'jpop', 'funk', 'jazz', 'pop'],
  trap: ['hiphop', 'rnb', 'edm', 'pop', 'reggaeton'],
  // r1022 子流派
  dancepop: ['pop', 'electropop', 'synthpop', 'disco', 'edm'],
  teenpop: ['pop', 'dancepop', 'poprock', 'kpop'],
  electropop: ['pop', 'dancepop', 'synthpop', 'edm'],
  poprock: ['pop', 'rock', 'adultpop', 'poppunk'],
  adultpop: ['pop', 'soul', 'contemporaryrnb', 'poprock'],
  altpop: ['pop', 'indie', 'synthpop', 'electropop'],
  classicrock: ['rock', 'hardrock', 'blues', 'folk'],
  hardrock: ['rock', 'metal', 'glammetal', 'punk'],
  glammetal: ['rock', 'hardrock', 'metal', 'poprock'],
  poppunk: ['rock', 'punk', 'pop', 'emo'],
  postgrunge: ['rock', 'grunge', 'metal', 'altrock'],
  contemporaryrnb: ['rnb', 'soul', 'hiphop', 'pop'],
  newjackswing: ['rnb', 'hiphop', 'funk', 'soul'],
  neosoul: ['rnb', 'soul', 'jazz', 'funk'],
  altrnb: ['rnb', 'hiphop', 'trap', 'synthpop'],
  boombap: ['hiphop', 'trap', 'soul', 'jazz'],
  gangstarap: ['hiphop', 'trap', 'rnb'],
  crunk: ['hiphop', 'trap', 'rnb', 'edm'],
  drill: ['hiphop', 'trap', 'rnb', 'edm'],
  poprap: ['hiphop', 'pop', 'rnb', 'dancepop'],
  classiccountry: ['country', 'folk', 'bluegrass', 'rockabilly'],
  neotraditional: ['country', 'classiccountry', 'countrypop', 'americana'],
  brocountry: ['country', 'countrypop', 'rock', 'classiccountry'],
  outlawcountry: ['country', 'folk', 'blues', 'americana'],
  countrypop: ['country', 'pop', 'adultpop', 'dancepop'],
  latinpop: ['latin', 'reggaeton', 'pop', 'dancepop'],
  eurodance: ['edm', 'house', 'disco', 'dancepop'],
  trance: ['edm', 'house', 'synthpop'],
  dubstep: ['edm', 'trap', 'synthpop'],
  tropicalhouse: ['edm', 'house', 'latinpop', 'dancepop'],
};

const GENRE_STAT_BIAS: Record<GenreId, Partial<ArtistStats>> = {
  pop: { charm: 10, stage: 5, writing: -4 },
  rock: { stage: 8, writing: 4, charm: -2 },
  soul: { vocal: 10, charm: 4 },
  country: { writing: 7, vocal: 3 },
  folk: { writing: 9, vocal: 2, stage: -3 },
  jazz: { vocal: 8, writing: 5, charm: -2 },
  disco: { stage: 8, charm: 6, writing: -3 },
  funk: { stage: 8, writing: 2 },
  punk: { stage: 9, writing: 2, charm: -3 },
  metal: { stage: 9, writing: 2, charm: -5 },
  hiphop: { writing: 11, charm: 6, vocal: -9 },
  rnb: { vocal: 9, charm: 5 },
  edm: { stage: 6, charm: 4, writing: -2 },
  synthpop: { charm: 6, stage: 4 },
  grunge: { writing: 5, stage: 4, charm: -4 },
  reggae: { stage: 6, writing: 3 },
  latin: { stage: 8, charm: 7, writing: -3 },
  blues: { writing: 6, vocal: 4, stage: 2, charm: -2 },
  gospel: { vocal: 10, charm: 5, stage: 4, writing: 2 },
  classical: { vocal: 4, writing: 4, stage: -4, charm: -2 },
  swing: { stage: 6, charm: 4, writing: 0, vocal: 0 },
  rockabilly: { stage: 8, charm: 4, writing: 0, vocal: -2 },
  altrock: { writing: 6, stage: 6, vocal: 0, charm: -2 },
  indie: { writing: 8, vocal: 2, stage: 2, charm: 0 },
  emo: { writing: 7, vocal: 4, stage: 4, charm: 0 },
  bluegrass: { writing: 5, vocal: 3, stage: 2, charm: -2 },
  americana: { writing: 9, vocal: 3, stage: 2, charm: 0 },
  smoothjazz: { vocal: 5, charm: 3, stage: 1, writing: 2 },
  house: { stage: 8, charm: 4, writing: -2, vocal: 0 },
  kpop: { charm: 10, stage: 9, vocal: 5, writing: -5 },
  jpop: { charm: 8, vocal: 6, stage: 6, writing: 0 },
  reggaeton: { stage: 8, charm: 8, writing: -3, vocal: 2 },
  citypop: { writing: 5, charm: 5, vocal: 4, stage: 2 },
  trap: { writing: 9, charm: 5, stage: 5, vocal: -6 },
  // r1022 子流派
  dancepop: { charm: 8, stage: 7, writing: -4 },
  teenpop: { charm: 12, stage: 6, vocal: -2, writing: -6 },
  electropop: { charm: 7, stage: 5, writing: 0 },
  poprock: { stage: 6, writing: 4, charm: 2 },
  adultpop: { vocal: 8, charm: 4 },
  altpop: { writing: 8, vocal: 3, charm: 2 },
  classicrock: { stage: 7, writing: 5, charm: 0 },
  hardrock: { stage: 9, writing: 2, charm: -3 },
  glammetal: { stage: 9, charm: 7, writing: -4, vocal: 1 },
  poppunk: { stage: 8, writing: 4, charm: 2 },
  postgrunge: { writing: 4, stage: 5, charm: 0 },
  contemporaryrnb: { vocal: 9, charm: 6 },
  newjackswing: { stage: 9, charm: 6, vocal: 4, writing: -2 },
  neosoul: { vocal: 7, writing: 7, charm: 2 },
  altrnb: { writing: 8, vocal: 5, charm: 3 },
  boombap: { writing: 12, vocal: -8, charm: 1 },
  gangstarap: { writing: 10, charm: 5, stage: 5, vocal: -8 },
  crunk: { stage: 10, charm: 6, writing: 2, vocal: -8 },
  drill: { writing: 9, charm: 4, vocal: -8 },
  poprap: { charm: 9, writing: 5, stage: 6, vocal: -5 },
  classiccountry: { writing: 8, vocal: 4 },
  neotraditional: { writing: 8, vocal: 4 },
  brocountry: { charm: 8, stage: 6, writing: 0, vocal: 1 },
  outlawcountry: { writing: 10, vocal: 2, charm: -2 },
  countrypop: { writing: 6, vocal: 4, charm: 5 },
  latinpop: { charm: 9, stage: 8, vocal: 2, writing: -3 },
  eurodance: { stage: 9, charm: 6, vocal: 1, writing: -4 },
  trance: { stage: 6, writing: 4, charm: 2 },
  dubstep: { stage: 7, writing: 3, charm: 1 },
  tropicalhouse: { stage: 5, charm: 5, writing: 0 },
};

const MEMBER_ROLE_BIAS: Record<string, Partial<MemberStats>> = {
  '主唱': { vocal: 12, charm: 6, stage: 4, writing: 0, instrument: -8 },
  '吉他手': { instrument: 14, stage: 6, writing: 3, vocal: -8, charm: 0 },
  '贝斯手': { instrument: 11, stage: 3, writing: 2, vocal: -10, charm: -2 },
  '鼓手': { instrument: 11, stage: 6, writing: -2, vocal: -12, charm: 0 },
  '键盘手': { instrument: 12, writing: 6, stage: 0, vocal: -8, charm: 0 },
  '歌手': { vocal: 10, charm: 6, stage: 4, writing: 0, instrument: 0 },
};

export type ScoutTier = 'rookie' | 'rising' | 'underground' | 'veteran' | 'tvstar';

export function tierLabel(tier: ScoutTier, year: number): string {
  switch (tier) {
    case 'rookie': return '素人新人';
    case 'rising': return '潜力新星';
    case 'underground': return '地下实力派';
    case 'veteran': return '昔日明星';
    case 'tvstar': return year >= 2002 ? '选秀红人' : '舞台红人';
  }
}

const CITIES = ['孟菲斯', '底特律', '纳什维尔', '新奥尔良', '洛杉矶', '纽约布鲁克林', '西雅图', '奥斯汀', '芝加哥', '费城', '亚特兰大', '迈阿密', '旧金山', '休斯敦', '波士顿', '波特兰', '伦敦', '利物浦', '曼彻斯特', '金斯敦', '圣安东尼奥', '凤凰城', '克利夫兰', '匹兹堡'];
const ORIGIN_TRAITS = ['在教会唱诗班练出了一副好嗓子', '从小泡在父亲的唱片堆里', '高中时组过三支乐队都解散了', '在街头卖唱被星探撞见', '给别人的 Demo 当和声写了三年歌', '是当地酒吧的驻唱台柱', '在音乐节后台打杂攒经验', '自学了四种乐器和编曲', '靠翻唱视频在网上攒下第一批粉丝', '从偶像选秀节目里拿到过不错的名次', '在录音棚当了两年的助理工程师', '写了几十首没人要的歌，直到今天'];

export function statAvg(a: Pick<Artist, 'stats'>): number {
  return (a.stats.vocal + a.stats.writing + a.stats.stage + a.stats.charm) / 4;
}

export function knownNames(s: GameState): Set<string> {
  const names = new Set<string>();
  for (const a of s.artists) names.add(a.name);
  for (const a of s.alumni) names.add(a.name);
  for (const c of s.scoutPool) names.add(c.artist.name);
  for (const a of s.rivals.artists) names.add(a.name);
  for (const r of s.rivals.activeSingles) names.add(r.title);
  for (const r of s.rivals.activeAlbums) names.add(r.title);
  return names;
}

function makeArtistStats(rng: Rng, latent: number, genre: GenreId, biasScale = 1): ArtistStats {
  const bias = GENRE_STAT_BIAS[genre] ?? {};
  const out: ArtistStats = { vocal: 0, writing: 0, stage: 0, charm: 0 };
  const arr: [keyof ArtistStats, number][] = [
    ['vocal', (bias.vocal ?? 0) * biasScale],
    ['writing', (bias.writing ?? 0) * biasScale],
    ['stage', (bias.stage ?? 0) * biasScale],
    ['charm', (bias.charm ?? 0) * biasScale],
  ];
  for (const [k, b] of arr) out[k] = clamp(Math.round(latent + b + rng.range(-9, 9)), 8, 99);
  return out;
}

function makeMemberStats(rng: Rng, latent: number, genre: GenreId, role: string): MemberStats {
  const bias = GENRE_STAT_BIAS[genre] ?? {};
  const rb = MEMBER_ROLE_BIAS[role] ?? {};
  return {
    vocal: clamp(Math.round(latent + (bias.vocal ?? 0) * 0.35 + (rb.vocal ?? 0) + rng.range(-9, 9)), 6, 99),
    writing: clamp(Math.round(latent + (bias.writing ?? 0) * 0.35 + (rb.writing ?? 0) + rng.range(-9, 9)), 6, 99),
    instrument: clamp(Math.round(latent + 4 + (rb.instrument ?? 0) + rng.range(-9, 9)), 6, 99),
    stage: clamp(Math.round(latent + (bias.stage ?? 0) * 0.35 + (rb.stage ?? 0) + rng.range(-9, 9)), 6, 99),
    charm: clamp(Math.round(latent + (bias.charm ?? 0) * 0.35 + (rb.charm ?? 0) + rng.range(-9, 9)), 6, 99),
  };
}

/** 组合整体数值 = 成员数值按角色权重合成 */
export function blendMemberStats(members: Pick<ArtistMember, 'stats'>[]): ArtistStats {
  if (!members.length) return { vocal: 30, writing: 30, stage: 30, charm: 30 };
  const ms = members.map((m) => m.stats);
  const avg = (k: keyof MemberStats) => ms.reduce((t, m) => t + m[k], 0) / ms.length;
  const max = (k: keyof MemberStats) => Math.max(...ms.map((m) => m[k]));
  const top2 = (k: keyof MemberStats) => ms.map((m) => m[k]).sort((a, b) => b - a).slice(0, 2).reduce((t, v) => t + v, 0) / Math.min(2, ms.length);
  if (ms.length === 1) {
    const m = ms[0];
    return { vocal: m.vocal, writing: m.writing, stage: clamp(Math.round(m.stage * 0.82 + m.instrument * 0.2), 5, 99), charm: m.charm };
  }
  const avgInstr = avg('instrument');
  return {
    vocal: clamp(Math.round(max('vocal') * 0.62 + avg('vocal') * 0.38), 5, 99),
    writing: clamp(Math.round(top2('writing') * 0.6 + avg('writing') * 0.4 + (avgInstr - 50) * 0.04), 5, 99),
    stage: clamp(Math.round(max('stage') * 0.42 + avg('stage') * 0.58 + (avgInstr - 50) * 0.1), 5, 99),
    charm: clamp(Math.round(max('charm') * 0.55 + avg('charm') * 0.45), 5, 99),
  };
}

export function recomputeBandStats(artist: Artist): void {
  if (!artist.members.length) return;
  if (artist.members.length === 1) {
    artist.kind = 'solo';
    artist.members[0].role = '歌手';
  }
  artist.stats = blendMemberStats(artist.members);
  applyTraits(artist);
  artist.look = artist.members[0].look;
}

function applyTraits(artist: Artist): void {
  if (hasTrait(artist, 'genius')) artist.stats.writing = clamp(artist.stats.writing + 12, 1, 99);
  if (hasTrait(artist, 'liveking')) artist.stats.stage = clamp(artist.stats.stage + 12, 1, 99);
  if (hasTrait(artist, 'idol')) artist.stats.charm = clamp(artist.stats.charm + 10, 1, 99);
}

function emptyHistory() {
  return {
    weeks: 0, singlesReleased: 0, albumsReleased: 0, no1Singles: 0, top10Singles: 0,
    bestSinglePeak: null as number | null, bestAlbumPeak: null as number | null, awards: 0,
    totalRevenue: 0, totalUnits: 0,
  };
}

export interface GenerateArtistOpts {
  tier?: ScoutTier;
  langPref?: 'en' | 'zh';
  genre?: GenreId;
  labelFame?: number;
}

/** 生成艺人的个人偏好与底线（影响企划完成时的心情、做自己 vs 商业化的取舍） */
export function makeArtistPrefs(rng: Rng, genre: GenreId, traits: string[], kind: 'solo' | 'band', stats: { writing: number; charm: number }): { themes: string[]; explicitOK: boolean; artistic: number; mediaShy: number } {
  const themePool = ['爱情', '失恋', '青春', '反叛', '派对', '公路', '都市', '自我探索', '时代呼声', '夏日', '怀旧', '梦境', '信仰与救赎', '奇幻', '告别'];
  const themes: string[] = [];
  while (themes.length < 2) {
    const t = rng.pick(themePool);
    if (!themes.includes(t)) themes.push(t);
  }
  const hardcore = ['hiphop', 'punk', 'metal', 'rock', 'grunge', 'rnb'].includes(genre);
  let explicitOK = hardcore ? rng.chance(0.72) : rng.chance(0.24);
  if (traits.includes('party') || traits.includes('drama')) explicitOK = true;
  if (traits.includes('stubborn') || traits.includes('genius')) explicitOK = rng.chance(0.7) ? explicitOK : true;
  let artistic = 34 + (stats.writing - 50) * 0.55 + rng.range(-12, 16);
  if (traits.includes('genius')) artistic += 16;
  if (traits.includes('stubborn')) artistic += 12;
  if (traits.includes('pride')) artistic += 6;
  if (traits.includes('loyal')) artistic -= 4;
  if (kind === 'band') artistic += 6;
  let mediaShy = rng.range(22, 62);
  if (traits.includes('glassheart')) mediaShy += 16;
  if (traits.includes('drama')) mediaShy -= 18;
  if (traits.includes('party')) mediaShy -= 14;
  if (genre === 'folk' || genre === 'jazz' || genre === 'metal' || genre === 'grunge') mediaShy += 8;
  if (genre === 'pop' || genre === 'disco') mediaShy -= 8;
  return { themes, explicitOK, artistic: Math.round(clamp(artistic, 12, 94)), mediaShy: Math.round(clamp(mediaShy, 8, 92)) };
}

export function generateScoutCandidate(s: GameState, rng: Rng, opts: GenerateArtistOpts = {}): ScoutCandidate {
  const year = s.date.year;
  const used = knownNames(s);
  const lang: 'en' | 'zh' = opts.langPref ?? (rng.chance(0.82) ? 'en' : 'zh');
  const tier: ScoutTier = opts.tier ?? rng.weighted([
    { value: 'rookie' as ScoutTier, weight: 36 },
    { value: 'rising' as ScoutTier, weight: 27 + (opts.labelFame ?? 10) * 0.15 },
    { value: 'underground' as ScoutTier, weight: 16 },
    { value: 'veteran' as ScoutTier, weight: 9 },
    { value: 'tvstar' as ScoutTier, weight: 10 },
  ]);
  const kind: 'solo' | 'band' = rng.chance(tier === 'underground' ? 0.55 : 0.36) ? 'band' : 'solo';
  const genrePool = availableGenres(year);
  const genre: GenreId = opts.genre ?? rng.weighted((genrePool.length ? genrePool : GENRES).map((g) => ({ value: g.id, weight: 1.4 })));
  const related = RELATED_GENRES[genre];
  const secondary = related.length && rng.chance(0.75) ? rng.pick(related) : undefined;

  const latentRange: Record<ScoutTier, [number, number]> = {
    rookie: [26, 60], rising: [42, 76], underground: [52, 81], veteran: [46, 80], tvstar: [34, 65],
  };
  const [lo, hi] = latentRange[tier];
  const latent = rng.range(lo, hi);

  // 姓名
  let name = '';
  for (let i = 0; i < 30; i++) {
    const n = kind === 'band' ? genBandName(rng, lang) : genArtistName(rng, lang);
    if (!used.has(n)) { name = n; break; }
  }
  if (!name) name = `${genPersonName(rng, lang)} ${rng.int(2, 9)}`;
  used.add(name);

  const ageRange: Record<ScoutTier, [number, number]> = {
    rookie: [18, 26], rising: [19, 27], underground: [24, 36], veteran: [34, 50], tvstar: [19, 28],
  };
  const [alo, ahi] = ageRange[tier];
  const age = rng.int(alo, ahi);

  // 成员与数值
  const memberCount = kind === 'band' ? rng.int(3, 5) : 1;
  const roles = ['主唱', '吉他手', '贝斯手', '鼓手', '键盘手'];
  const members: ArtistMember[] = [];
  const leadGender: 'm' | 'f' = rng.chance(0.5) ? 'm' : 'f';
  const soloStats = makeArtistStats(rng, latent, genre, 1);
  for (let i = 0; i < memberCount; i++) {
    const role = kind === 'solo' ? '歌手' : roles[Math.min(i, 4)];
    const look = randomLook(rng);
    const mg = i === 0 ? leadGender : (rng.chance(0.6) ? 'm' : 'f');
    const mName = lang === 'zh' ? genPersonName(rng, 'zh', mg) : genPersonName(rng, 'en', mg);
    const mStats: MemberStats = kind === 'solo'
      ? { vocal: soloStats.vocal, writing: soloStats.writing, instrument: clamp(Math.round((soloStats.writing + soloStats.vocal) / 2 + rng.range(-8, 8)), 6, 99), stage: soloStats.stage, charm: soloStats.charm }
      : makeMemberStats(rng, latent + rng.range(-5, 6), genre, role);
    members.push({
      id: `m${s.seq++}`, name: mName, role, look, stats: mStats,
      loyalty: rng.int(42, 78), happiness: rng.int(56, 82), stress: rng.int(12, 30),
    });
  }
  const look: AvatarLook = members[0].look;

  let growth = tier === 'rookie' || tier === 'rising' || tier === 'tvstar'
    ? clamp(rng.range(55, 92) - Math.max(0, (age - 24) * 4), 15, 95)
    : tier === 'underground' ? rng.range(22, 55) : rng.range(5, 25);

  const fameRange: Record<ScoutTier, [number, number]> = {
    rookie: [2, 8], rising: [6, 16], underground: [8, 22], veteran: [26, 52], tvstar: [14, 30],
  };
  const [flo, fhi] = fameRange[tier];
  const fame = round(rng.range(flo, fhi), 1);
  const fanMult = rng.range(0.6, 1.4) * (tier === 'tvstar' ? 1.45 : 1) * (tier === 'veteran' ? 1.1 : 1);
  const fans = Math.round((500 + Math.pow(fame, 2.2) * 45) * fanMult);
  // 死忠粉比例：选秀红人路人盘大、地下/昔日明星死忠比例高
  const diehardRatio = clamp(
    { rookie: 0.17, rising: 0.2, underground: 0.31, veteran: 0.37, tvstar: 0.16 }[tier] * rng.range(0.85, 1.2),
    0.08, 0.5,
  );
  const diehardFans = Math.round(fans * diehardRatio);

  // 特质
  const traits: string[] = [];
  const traitCount = rng.chance(0.24) ? 2 : rng.chance(0.6) ? 1 : 0;
  const pool = TRAITS.filter((t) => !(tier === 'rookie' && (t.id === 'pride' || t.id === 'glassheart' || t.id === 'addict')));
  let guard = 0;
  while (traits.length < traitCount && guard++ < 20) {
    const t = rng.pick(pool).id;
    if (!traits.includes(t)) traits.push(t);
  }

  // 期望条件（全约 360 基准）
  const scale = dollarScale(year);
  const baseAdv = { rookie: 25000, rising: 70000, underground: 80000, veteran: 150000, tvstar: 100000 }[tier];
  const avg = (soloStats.vocal + soloStats.writing + soloStats.stage + soloStats.charm) / 4;
  void avg;
  const rawAvg = members.length === 1 ? (soloStats.vocal + soloStats.writing + soloStats.stage + soloStats.charm) / 4 : blendRawAvg(members);
  let advance = baseAdv * (0.7 + rawAvg / 70) * (1 + fame / 90) * rng.range(0.82, 1.22) * scale;
  if (traits.includes('business')) advance *= 0.85;
  if (traits.includes('loyal')) advance *= 0.93;
  advance = Math.max(6000 * scale, Math.round(advance / 500) * 500);
  const baseRoy = { rookie: 0.12, rising: 0.14, underground: 0.15, veteran: 0.175, tvstar: 0.15 }[tier];
  let royalty = clamp(baseRoy + rng.range(-0.025, 0.03) + (fame > 30 ? 0.01 : 0) + (traits.includes('stubborn') ? 0.015 : 0) - (traits.includes('loyal') ? 0.02 : 0), 0.07, 0.26);
  royalty = Math.round(royalty * 200) / 200;
  const years = { rookie: rng.int(4, 6), rising: rng.int(4, 5), underground: rng.int(3, 5), veteran: rng.int(2, 4), tvstar: rng.int(4, 5) }[tier];
  const expectShares = {
    publishingShare: Math.round(clamp({ rookie: 0.4, rising: 0.36, underground: 0.3, veteran: 0.25, tvstar: 0.42 }[tier] + rng.range(-0.06, 0.08), 0.15, 0.5) * 100) / 100,
    bookingShare: Math.round(clamp({ rookie: 0.28, rising: 0.26, underground: 0.2, veteran: 0.24, tvstar: 0.3 }[tier] + rng.range(-0.05, 0.06), 0.12, 0.4) * 100) / 100,
  };

  const affinity: Partial<Record<GenreId, number>> = { [genre]: rng.int(86, 100) };
  if (secondary) affinity[secondary] = rng.int(58, 84);
  for (const g of rng.shuffle(related.filter((x) => x !== secondary)).slice(0, 2)) affinity[g] = rng.int(30, 58);

  const bioCity = rng.pick(CITIES);
  const origin = rng.pick(ORIGIN_TRAITS);
  const kindZh = kind === 'band' ? `${memberCount} 人乐队` : '独唱歌手';
  const bio = `${kind === 'band' ? `来自${bioCity}的${kindZh}` : `来自${bioCity}的${age}岁${kindZh}`}，主打${GENRE_MAP[genre].name}${secondary ? `，也玩${GENRE_MAP[secondary].name}` : ''}。${origin}。`;

  const sorted = (Object.entries(soloStats) as [keyof ArtistStats, number][]).sort((a, b) => b[1] - a[1]);
  const statNames: Record<keyof ArtistStats, string> = { vocal: '唱功', writing: '创作', stage: '舞台', charm: '魅力' };
  const notePool = [
    `球探评语：${statNames[sorted[0][0]]}是最大杀器，${statNames[sorted[3][0]]}还需要时间打磨。`,
    `球探评语：${GENRE_MAP[genre].name}底子很正，${statNames[sorted[1][0]]}在同龄人里数一数二。`,
    `球探评语：上限很高——只要别被这个圈子吃掉。`,
    `球探评语：现在签下来，三年后可能就是你厂牌的招牌。`,
  ];
  let note = rng.pick(notePool);
  if (tier === 'veteran') note = `球探评语：曾经红过，死忠粉底子还在；能不能翻红，看你怎么做。`;
  if (tier === 'tvstar') note = `球探评语：电视曝光带来了一批现成粉丝（路人居多），但实力还需要作品证明。`;
  if (traits.includes('drama')) note += ' 听说这人话题很多。';
  if (traits.includes('genius')) note += ' 私下写了不少没发表的歌。';

  const artist: Artist = {
    id: `ar${s.seq++}`, name, kind, age, gender: leadGender, members, look, genre, secondaryGenre: secondary, affinity,
    stats: kind === 'solo' ? soloStats : blendMemberStats(members),
    growth, fame, fans, diehardFans, energy: 88, stress: 14, happiness: 72, creativity: rng.int(25, 65), loyalty: rng.int(45, 65),
    traits, chemistry: kind === 'band' ? clamp(rng.int(60, 84) + (traits.includes('bandsoul') ? 8 : 0), 40, 96) : 92,
    contract: { type: 'full360', signedAbsWeek: 0, startYear: year, endAbsWeek: 0, advance: 0, royalty: 0, publishingShare: 0, bookingShare: 0, recouped: 0, totalPaid: 0, totalEarned: 0 },
    assignment: 'rest', policy: 'manual', autoProduce: false, status: 'active', joinedYear: year, bio, cooldowns: {}, history: emptyHistory(),
    conditions: [], rehab: null, agentId: null, imprintId: s.imprints?.[0]?.id,
    publicRep: Math.round(clamp(48 + rng.range(-8, 10) + (tier === 'veteran' ? 6 : 0) - (traits.includes('drama') ? 8 : 0), 25, 78)),
    fandomRep: Math.round(clamp(52 + rng.range(-8, 12) + (traits.includes('loyal') ? 8 : 0) + (tier === 'underground' ? 5 : 0), 28, 82)),
    buzz: Math.round(clamp(rng.range(4, 16) + (tier === 'tvstar' ? 16 : 0) + (tier === 'veteran' ? 8 : 0) + (traits.includes('drama') ? 6 : 0), 2, 50)),
    fatigue: Math.round(rng.range(3, 12)), statusId: 'unknown', peakTier: 0, manufactured: 0,
    prefs: makeArtistPrefs(rng, genre, traits, kind, kind === 'solo' ? soloStats : blendMemberStats(members)),
    regionPop: initRegionPop(rng, fame, genre),
    japanBaiqi: Math.round(clamp(12 + fame * 0.25 + rng.range(-5, 8), 5, 45)),
  };
  applyTraits(artist);

  return {
    id: `sc${s.seq++}`, artist, tier: tierLabel(tier, year), tierDesc: tierNote(tier),
    demands: { advance, royalty, years }, expectShares, scoutNote: note,
    expiresAbsWeek: s.date.absWeek + rng.int(4, 6), addedAbsWeek: s.date.absWeek,
  };
}

function blendRawAvg(members: ArtistMember[]): number {
  const b = blendMemberStats(members);
  return (b.vocal + b.writing + b.stage + b.charm) / 4;
}

function tierNote(tier: ScoutTier): string {
  switch (tier) {
    case 'rookie': return '毫无名气，但潜力与要价都低';
    case 'rising': return '小有名气的新星，成长空间大';
    case 'underground': return '有口皆碑的实力派，即战力强、死忠粉比例高';
    case 'veteran': return '过气明星，自带一批忠实的死忠粉';
    case 'tvstar': return '电视曝光捧红的新面孔，路人粉多、来得快去得也快';
  }
}

export function customArtistCandidate(
  s: GameState, rng: Rng,
  input: { name: string; kind: 'solo' | 'band'; genre: GenreId; look: AvatarLook; archetype: 'vocal' | 'idol' | 'writer' | 'allround'; memberNames?: string[]; gender?: 'm' | 'f' },
): ScoutCandidate {
  const year = s.date.year;
  const latent = rng.range(45, 62);
  const bias: Record<string, Partial<ArtistStats>> = {
    vocal: { vocal: 14, stage: 4 }, idol: { charm: 14, stage: 5, writing: -5 },
    writer: { writing: 14, vocal: -2 }, allround: { vocal: 4, writing: 4, stage: 4, charm: 4 },
  };
  const members: ArtistMember[] = [];
  const count = input.kind === 'band' ? 4 : 1;
  const roles = ['主唱', '吉他手', '贝斯手', '鼓手'];
  const leadGender: 'm' | 'f' = input.gender ?? (rng.chance(0.5) ? 'm' : 'f');
  for (let i = 0; i < count; i++) {
    const role = input.kind === 'solo' ? '歌手' : roles[Math.min(i, 3)];
    const st = makeMemberStats(rng, latent, input.genre, role);
    const b = bias[input.archetype];
    if (i === 0 || input.kind === 'solo') {
      st.vocal = clamp(st.vocal + (b.vocal ?? 0), 8, 92);
      st.writing = clamp(st.writing + (b.writing ?? 0), 8, 92);
      st.stage = clamp(st.stage + (b.stage ?? 0), 8, 92);
      st.charm = clamp(st.charm + (b.charm ?? 0), 8, 92);
    }
    members.push({
      id: `m${s.seq++}`,
      name: i === 0 ? (input.memberNames?.[0] || input.name) : (input.memberNames?.[i] || genPersonName(rng, /[\u4e00-\u9fff]/.test(input.name) ? 'zh' : 'en', i === 1 && input.kind === 'band' ? (leadGender === 'm' ? 'f' : 'm') : (rng.chance(0.6) ? 'm' : 'f'))),
      role, look: i === 0 ? input.look : randomLook(rng), stats: st, loyalty: rng.int(55, 75), happiness: rng.int(65, 82), stress: rng.int(10, 22),
    });
  }
  const related = RELATED_GENRES[input.genre];
  const secondary = rng.pick(related);
  const affinity: Partial<Record<GenreId, number>> = { [input.genre]: rng.int(88, 98), [secondary]: rng.int(58, 78) };
  const scale = dollarScale(year);
  const advance = Math.round((30000 * scale) / 500) * 500;
  const fans = rng.int(1800, 4200);
  const artist: Artist = {
    id: `ar${s.seq++}`, name: input.name, kind: input.kind, age: 21, gender: leadGender, members, look: input.look, genre: input.genre, secondaryGenre: secondary,
    affinity, stats: blendMemberStats(members), growth: rng.range(70, 92), fame: 5, fans, diehardFans: Math.round(fans * 0.2),
    energy: 90, stress: 10, happiness: 78, creativity: rng.int(40, 70), loyalty: 62,
    traits: rng.chance(0.5) ? [rng.pick(TRAITS.filter((t) => t.tone === 'good')).id] : [],
    chemistry: input.kind === 'band' ? rng.int(68, 86) : 92,
    contract: { type: 'full360', signedAbsWeek: 0, startYear: year, endAbsWeek: 0, advance: 0, royalty: 0, publishingShare: 0, bookingShare: 0, recouped: 0, totalPaid: 0, totalEarned: 0 },
    assignment: 'rest', policy: 'manual', autoProduce: false, status: 'active', joinedYear: year,
    bio: `由老板亲自发掘并定制造型的新人${input.kind === 'band' ? '乐队' : '歌手'}，主打${GENRE_MAP[input.genre].name}。未来能走多远，全看厂牌的打造。`,
    cooldowns: {}, history: emptyHistory(), conditions: [], rehab: null, agentId: null, imprintId: s.imprints?.[0]?.id,
    publicRep: rng.int(50, 64), fandomRep: rng.int(55, 70), buzz: rng.int(6, 14), fatigue: rng.int(3, 8), statusId: 'unknown', peakTier: 0, manufactured: 0,
    prefs: makeArtistPrefs(rng, input.genre, [], input.kind, blendMemberStats(members)),
    regionPop: initRegionPop(rng, 5, input.genre),
    japanBaiqi: Math.round(rng.range(12, 28)),
  };
  applyTraits(artist);
  return {
    id: `sc${s.seq++}`, artist, tier: '自创新人', tierDesc: '老板钦点的新面孔，潜力可期',
    demands: { advance, royalty: 0.13, years: 4 }, expectShares: { publishingShare: 0.32, bookingShare: 0.26 },
    scoutNote: '造型和名字都由你亲自决定——现在，用作品证明眼光吧。',
    expiresAbsWeek: s.date.absWeek + 8, addedAbsWeek: s.date.absWeek,
  };
}

export interface ContractOffer {
  type: ContractType;
  advance: number;
  royalty: number;
  publishingShare: number;
  bookingShare: number;
  years: number;
  albums: number; // 合约期内应交付的原创录音室专辑张数（经纪约/发行授权约为 0）
}

export function demandForType(cand: ScoutCandidate, type: ContractType): ContractOffer {
  const d = cand.demands;
  const ex = cand.expectShares;
  const albumsFor = (years: number) => Math.max(1, Math.round(d.albums ?? albumCommitmentForYears(years, {
    tier: cand.tier, fame: cand.artist.fame, age: cand.artist.age,
  })));
  switch (type) {
    case 'indentured': {
      // r94 卖身契：7–10 年长约、低至 3–8% 艺人版税、公司抽走大部分词曲（含作者份额）与商务/周边/粉丝收入、更多专辑承诺；
      // 预付金开得比全约高（1.5×）用来诱使新人/缺钱艺人签字，但会从全部收入交叉回收
      const years = clamp((d.years ?? 4) + 3, 7, 10);
      return {
        type, advance: roundMoney(d.advance * 1.5),
        royalty: Math.max(0.03, Math.round(d.royalty * 0.32 * 200) / 200),
        publishingShare: Math.min(0.85, Math.round((ex.publishingShare + 0.32) * 100) / 100),
        bookingShare: Math.min(0.5, Math.round((ex.bookingShare + 0.22) * 100) / 100),
        years, albums: Math.max(albumsFor(years), Math.min(10, Math.round(years * 0.9))),
      };
    }
    case 'full360':
      return { type, advance: roundMoney(d.advance), royalty: d.royalty, publishingShare: ex.publishingShare, bookingShare: ex.bookingShare, years: d.years, albums: albumsFor(d.years) };
    case 'recording':
      return { type, advance: roundMoney(d.advance * 1.28), royalty: Math.round((d.royalty + 0.025) * 200) / 200, publishingShare: 0, bookingShare: 0, years: d.years, albums: albumsFor(d.years) };
    case 'management':
      return { type, advance: roundMoney(d.advance * 0.34), royalty: 0, publishingShare: 0, bookingShare: Math.round(clamp(ex.bookingShare * 0.88, 0.10, 0.25) * 200) / 200, years: d.years, albums: 0 };
    case 'distribution':
      return { type, advance: roundMoney(d.advance * 0.2), royalty: Math.round(clamp(0.72 - (d.royalty - 0.12) * 0.9, 0.55, 0.72) * 100) / 100, publishingShare: 0, bookingShare: 0, years: Math.min(3, d.years), albums: 0 };
  }
}

function roundMoney(v: number): number {
  return Math.max(500, Math.round(v / 500) * 500);
}

/** 评估合约报价的接受度（0–100，≥70 即接受）；预付越慷慨，对方越能容忍苛刻条款 */
export function evaluateOffer(cand: ScoutCandidate, offer: ContractOffer, labelFame: number): { acceptance: number; ok: boolean; advice: string[] } {
  const base = demandForType(cand, offer.type);
  const style = cand.tier === '自创新人' || cand.tier === '素人新人' ? 'rookie' : cand.tier === '潜力新星' || cand.tier === '舞台红人' || cand.tier === '选秀红人' ? 'rising' : 'pro';
  const isCreator = cand.artist.stats.writing >= 58 || cand.artist.traits.includes('genius') || cand.artist.traits.includes('stubborn');
  const advDemand = offer.type === 'distribution' && isCreator ? base.advance * 0.6 : base.advance;
  const advRatio = offer.advance / Math.max(1, advDemand);
  const advScore = clamp(advRatio / 1.15, 0, 1);
  // 预付金高于预期时，对方愿意在版税/分成/年限上让步；低于预期则更苛刻
  const tolerance = clamp((advRatio - 1) * 0.5, -0.12, 0.5);
  const prestige = clamp(labelFame / 100, 0, 1) * 5.5;
  let total = 0;
  const advice: string[] = [];

  const yearsScoreOf = (weight: number) => {
    const over = Math.max(0, offer.years - base.years);
    const free = Math.max(0, tolerance) * 5; // 慷慨预付可换来的年限让步
    const excess = Math.max(0, over - free);
    const score = over <= 0 ? 1 : clamp(1 - excess * 0.3 - over * 0.06, 0, 1);
    return score * weight;
  };

  if (offer.type === 'indentured') {
    // r94 卖身契：新人/缺钱艺人更容易被高额预付打动；创作型歌手与已成名艺人强烈抗拒词曲份额与长约
    const advS = clamp(offer.advance / Math.max(1, base.advance * 1.12), 0, 1.25);
    const royS = clamp(offer.royalty / Math.max(0.01, base.royalty), 0, 1.25);
    const pubS = clamp(1 - (offer.publishingShare - base.publishingShare) / 0.28, 0, 1.2);
    const bookS = clamp(1 - (offer.bookingShare - base.bookingShare) / 0.28, 0, 1.2);
    const yearS = clamp(1 - (offer.years - base.years) * 0.18, 0, 1.2);
    const offAlbums = Math.max(0, Math.round(offer.albums ?? base.albums));
    const albumS = clamp(1 - (offAlbums - base.albums) * 0.11, 0, 1.2);
    total += advS * 24 + royS * 18 + pubS * 11 + bookS * 11 + yearS * 12 + albumS * 12;
    total += prestige;
    total += style === 'rookie' ? 7 : style === 'pro' ? -7 : 0;
    if (cand.artist.fame >= 60) total -= 6;
    if (cand.artist.age >= 34) total += 3;
    if (isCreator) total -= clamp((offer.publishingShare - 0.3) * 36, 0, 15);
    if (offer.advance < base.advance * 0.85) advice.push('卖身契预付金压得太低——对方要靠这笔钱才肯交出全部权益');
    if (offer.royalty < base.royalty * 0.8) advice.push('艺人版税压得过狠，对方要求至少保留一点分成');
    if (offer.publishingShare > base.publishingShare + 0.05) advice.push('公司拿走的词曲版权比例过高（卖身契通常已抽走大半）');
    if (offer.bookingShare > base.bookingShare + 0.05) advice.push('商务/周边/粉丝分成过高，对方要求回调');
    if (offer.years > base.years + 1) advice.push('合约年限太长（7–10 年已经是卖身契级别）');
    if (offAlbums > base.albums + 1) advice.push(`专辑承诺太多（对方期望 ${base.albums} 张）`);
    if (isCreator && offer.publishingShare > 0.35) advice.push('创作型歌手极度抗拒交出击穿底线的词曲版权');
  } else if (offer.type === 'full360' || offer.type === 'recording') {
    const hasShares = offer.type === 'full360';
    const royNeed = Math.max(0.01, base.royalty * clamp(1 - tolerance * 0.5, 0.62, 1.12));
    const royRatio = offer.royalty / royNeed;
    const royScore = clamp(royRatio, 0, 1.1);
    total += advScore * 32 + royScore * 22;
    if (royRatio < 0.94) advice.push('艺人录音版税偏低，对方希望更高分成');
    if (hasShares) {
      const creatorPenalty = isCreator ? 0.16 : 0;
      const expPub = Math.max(0, base.publishingShare - tolerance * 0.6 - creatorPenalty);
      const pubScore = expPub <= 0.001
        ? (isCreator && offer.publishingShare > 0.08 ? clamp(1 - offer.publishingShare / 0.3, 0, 1) : 1)
        : clamp(1 - (offer.publishingShare - expPub) / 0.6, 0, 1.15);
      const expBook = Math.max(0, base.bookingShare - tolerance * 0.6);
      const bookScore = clamp(1 - (offer.bookingShare - expBook) / 0.6, 0, 1.15);
      total += clamp(pubScore, 0, 1.1) * 11 + clamp(bookScore, 0, 1.1) * 11;
      if (offer.publishingShare > expPub + 0.06) advice.push(isCreator ? '创作型歌手极度看重词曲版权，公司分成要价太高' : '公司拿走的词曲版权分成太高');
      if (offer.bookingShare > expBook + 0.06) advice.push('公司拿走的商务/经纪分成太高');
      if (isCreator && advRatio < 1.1) total *= 0.97;
    } else {
      const pubScore = isCreator ? clamp(1 - offer.publishingShare / 0.12, 0, 1) : clamp(1 - offer.publishingShare / 0.45, 0, 1);
      total += pubScore * (isCreator ? 12 : 6) + 0.9 * (isCreator ? 9 : 12);
      if (offer.publishingShare > 0.08) advice.push(isCreator ? '创作型歌手要求词曲版权 100% 归自己' : '唱片约通常拿不到词曲版权，硬要会降低意愿');
      if (isCreator && offer.publishingShare <= 0.08) total += 3;
    }
    total += yearsScoreOf(18) + prestige;
    if (offer.years > base.years + 1) advice.push('合约年限太长');
    // 合约专辑承诺：要求比对方期望多，接受度下降；少要一点可小幅加分
    const offeredAlbums = Math.max(0, Math.round(offer.albums ?? base.albums));
    const albumOver = Math.max(0, offeredAlbums - base.albums);
    const albumFree = Math.max(0, tolerance) * Math.max(1, base.albums) * 0.8;
    const albumExcess = Math.max(0, albumOver - albumFree);
    const albumUnder = Math.max(0, base.albums - offeredAlbums);
    if (albumOver > 0) total -= Math.min(22, albumExcess * 2.2 + albumOver * 0.6);
    if (albumUnder > 0) total += Math.min(4, albumUnder * 0.8);
    if (albumOver > 0 && albumExcess > 0.25) advice.push(`合约要求 ${offeredAlbums} 张专辑偏多（对方期望 ${base.albums} 张）`);
    else if (albumUnder > 0) advice.push(`专辑承诺偏少（对方期望至少 ${base.albums} 张），对方可能要求更多预付或更长年限`);
  } else if (offer.type === 'management') {
    const bookExp = Math.max(0.05, base.bookingShare - tolerance * 0.4);
    const bookScore = clamp(1 - (offer.bookingShare - bookExp) / 0.28, 0, 1.15);
    total += advScore * 20 + clamp(bookScore, 0, 1.08) * 48;
    total += yearsScoreOf(24) + prestige;
    if (offer.bookingShare > bookExp + 0.04) advice.push('经纪佣金抽成太高，对方希望更低');
    if (offer.advance < base.advance * 0.9) advice.push('预付金略低于对方预期');
  } else {
    const royExp = clamp(base.royalty - tolerance * 0.15, 0.5, 0.75);
    const royScore = clamp(1 - (royExp - offer.royalty) / 0.2, 0, 1.2);
    total += advScore * 26 + clamp(royScore, 0, 1.1) * 44;
    total += yearsScoreOf(18) + prestige;
    if (isCreator) total += 8;
    if (offer.royalty < royExp - 0.04) advice.push('艺人分成偏低——发行授权约通常要给艺人 55% 以上');
    if (offer.advance < advDemand * 0.9) advice.push('预付金略低于对方预期');
  }
  // 新人更难缠，老江湖更务实（卖身契已单独计入新人/老江湖系数）
  if (offer.type !== 'indentured') { if (style === 'rookie') total -= 2; else if (style === 'pro') total += 2; }
  const acceptance = clamp(Math.round(total), 0, 100);
  if (acceptance < 70 && advice.length === 0) advice.push('再拿出一点诚意（提高预付金最有效）');
  return { acceptance, ok: acceptance >= 70, advice };
}

export function computeRenewalTerms(s: GameState, artist: Artist): ContractOffer {
  const scale = dollarScale(s.date.year);
  const avg = statAvg(artist);
  const c = artist.contract;
  let base = (8000 + Math.pow(artist.fame, 1.55) * 210 + Math.pow(avg, 1.4) * 55 + artist.diehardFans * 0.2 + artist.fans * 0.065) * scale;
  if (c.type === 'management') base *= 0.34;
  if (c.type === 'distribution') base *= 0.25;
  let adv = base * (1 - clamp(artist.loyalty, 0, 100) / 260);
  if (hasTrait(artist, 'loyal')) adv *= 0.85;
  if (hasTrait(artist, 'pride')) adv *= 1.18;
  if (hasTrait(artist, 'business')) adv *= 0.88;
  if (artist.happiness < 40) adv *= 1.2;
  if (c.type === 'indentured') adv *= 1.35;
  const advance = Math.max(3000 * scale, Math.round(adv / 500) * 500);
  const type = c.type;
  const years = artist.age > 33 ? 3 : 4;
  if (type === 'indentured') {
    // r94：卖身契续约仍按苛刻长约谈——版税略微上浮、公司维持高词曲/商务分成、6 年 / 4 年（年长）新约与高专辑承诺
    const royalty = Math.round(clamp(c.royalty + (artist.happiness < 45 ? 0.012 : 0.004) - (artist.loyalty > 75 ? 0.006 : 0), 0.02, 0.12) * 200) / 200;
    const publishingShare = Math.round(clamp((c.publishingShare ?? 0.6) + 0.02, 0, 0.85) * 100) / 100;
    const bookingShare = Math.round(clamp((c.bookingShare ?? 0.4) + 0.02, 0, 0.5) * 100) / 100;
    const iy = artist.age > 33 ? 4 : 6;
    const albums = Math.max(1, Math.round(iy * 0.9));
    return { type, advance, royalty, publishingShare, bookingShare, years: iy, albums };
  }
  if (type === 'management') {
    const bookingShare = Math.round(clamp(c.bookingShare + (artist.happiness < 45 ? 0.04 : 0.01) - (artist.loyalty > 75 ? 0.02 : 0), 0.08, 0.35) * 200) / 200;
    return { type, advance, royalty: 0, publishingShare: 0, bookingShare, years, albums: 0 };
  }
  if (type === 'distribution') {
    const royalty = Math.round(clamp(c.royalty - (artist.happiness < 45 ? 0.03 : 0.01) + (artist.loyalty > 75 ? 0.02 : 0), 0.5, 0.78) * 100) / 100;
    return { type, advance, royalty, publishingShare: 0, bookingShare: 0, years: 3, albums: 0 };
  }
  let royalty = c.royalty + (artist.happiness < 45 ? 0.025 : 0.008) - (artist.loyalty > 75 ? 0.012 : 0);
  if (hasTrait(artist, 'stubborn')) royalty += 0.012;
  if (hasTrait(artist, 'loyal')) royalty -= 0.008;
  royalty = Math.round(clamp(royalty, 0.08, 0.32) * 200) / 200;
  const publishingShare = type === 'full360' ? Math.round(clamp(c.publishingShare + (artist.happiness < 45 ? 0.05 : 0) - (artist.loyalty > 75 ? 0.05 : 0), 0, 0.55) * 100) / 100 : 0;
  const bookingShare = type === 'full360' ? Math.round(clamp(c.bookingShare + (artist.happiness < 45 ? 0.04 : 0) - (artist.loyalty > 75 ? 0.04 : 0), 0, 0.45) * 100) / 100 : 0;
  const albums = albumCommitmentForYears(years, { fame: artist.fame, age: artist.age });
  return { type, advance, royalty, publishingShare, bookingShare, years, albums };
}

export const FAN_CAP = 60_000_000;

/** r64：电台口碑（0–100，旧存档缺省 50）——影响电台 momentum、有机加播、拍台成功率与电台播放量 */
export function radioRepOf(artist: Pick<Artist, 'radioRep'> | null | undefined): number {
  const v = artist?.radioRep;
  return clamp(typeof v === 'number' && Number.isFinite(v) ? v : 50, 0, 100);
}

export function bumpRadioRep(artist: Artist, delta: number): void {
  artist.radioRep = Math.round(clamp(radioRepOf(artist) + delta, 0, 100) * 10) / 10;
}

interface WeeklyFanBucket { raw: number; die: number; conv: number; calls: number; }
let weeklyFanBuckets: Map<Artist, WeeklyFanBucket> | null = null;

/** r63：每次周推进开始时开启「本周涨粉聚合桶」 */
export function beginWeeklyFanAccum(): void {
  weeklyFanBuckets = new Map();
}

/** r63：周期结算类涨粉先并入本周聚合桶，周末统一合并为一次 addFans。
 *  同一周内多首在榜单曲 / 多张专辑 / 巡演 / 通告 / 自然漂移此前各自调用 addFans：
 *  每次都以「当前总盘」为基数复利、并且把 addFans 内的口碑漂移也重复执行一遍，
 *  结果每周实际涨粉率是各来源之和再复利叠加，长线几年就会滚到 6000 万上限。
 *  一次性玩家动作（市场打法、到场活动、事件等）仍然直接调用 addFans。 */
export function queueFans(artist: Artist, fansTotalMult: number, diehardExtraPct = 0, convertRate = 0): void {
  const rawMult = clamp(Number.isFinite(fansTotalMult) ? fansTotalMult : 1, 0.4, 1.4);
  if (!weeklyFanBuckets || rawMult < 1) { addFans(artist, rawMult, diehardExtraPct, convertRate); return; }
  let bucket = weeklyFanBuckets.get(artist);
  if (!bucket) { bucket = { raw: 0, die: 0, conv: 0, calls: 0 }; weeklyFanBuckets.set(artist, bucket); }
  bucket.raw += rawMult - 1;
  bucket.die += clamp(Number.isFinite(diehardExtraPct) ? diehardExtraPct : 0, -0.3, 0.3);
  bucket.conv += Number.isFinite(convertRate) ? clamp(convertRate, 0, 0.05) : 0;
  bucket.calls += 1;
}

/** r63：周末把本周所有周期涨粉合并为一次 addFans；返回各艺人本周聚合明细（供测试/调试） */
export function flushWeeklyFanAccum(): { artistId: string; calls: number; rawPct: number; fans: number }[] {
  const buckets = weeklyFanBuckets;
  weeklyFanBuckets = null;
  if (!buckets) return [];
  const out: { artistId: string; calls: number; rawPct: number; fans: number }[] = [];
  for (const [artist, b] of buckets) {
    if (b.calls <= 0) continue;
    // 多来源叠加后的整周曝光增幅做软压缩：> 3.5% 的部分只按 35% 计入；负向叠加（掉粉）照常结算
    const raw = b.raw > 0.035 ? 0.035 + (b.raw - 0.035) * 0.35 : b.raw;
    addFans(artist, 1 + raw, b.die, b.conv);
    out.push({ artistId: artist.id, calls: b.calls, rawPct: raw * 100, fans: artist.fans });
  }
  return out;
}

/**
 * 粉丝变动（口碑驱动）：
 * - 路人粉（总盘 - 死忠）：受“公众口碑”影响 —— 口碑高则新增粉丝更多、低则路人加速流失；新粉先进入路人盘。
 * - 死忠粉：增减与“路人→死忠”的转化由“粉圈口碑”驱动 —— 粉圈口碑高时转化快且抗丑闻，低于 34 时开始脱粉回踩（死忠降级为路人）。
 * 参数：fansTotalMult 总盘基础乘数（来自作品/宣传等）；diehardExtraPct 死忠直接增幅；convertRate 额外转化率（来自巡演/宠粉等）。
 */
export function addFans(artist: Artist, fansTotalMult: number, diehardExtraPct = 0, convertRate = 0): void {
  const pub = artist.publicRep ?? 55;
  const fanRep = artist.fandomRep ?? 55;
  const oldTotal = clamp(Number.isFinite(artist.fans) ? artist.fans : 100, 100, FAN_CAP);
  const oldDie = clamp(artist.diehardFans ?? oldTotal * 0.2, 0, oldTotal);
  // r64：体量饱和与「名气 + 真实乐坛地位」双挂钩——普通艺人 / 新人只能积累有限粉丝盘，
  // 只有真正达到爆红 / 一线 / Icon 档才逐步打开天花板（避免“随便谁都能成巨星”、也避免一直涨）。
  const fame = clamp(Number.isFinite(artist.fame) ? artist.fame : 50, 0, 100);
  const tier = clamp(artist.peakTier ?? 0, 0, 5);
  const tierFactor = tier >= 4 ? 1 : tier === 3 ? 0.95 : tier === 2 ? 0.78 : tier === 1 ? 0.55 : 0.32;
  const softCeiling = FAN_CAP * (0.012 + 0.988 * Math.pow(fame / 100, 2.2) * tierFactor);
  const room = clamp(1 - oldTotal / softCeiling, 0, 1);
  const damp = clamp(Math.pow(room, 1.45), 0.0003, 1);
  const rawMult = clamp(Number.isFinite(fansTotalMult) ? fansTotalMult : 1, 0.4, 1.4);
  // r58 修复：此前把同一倍率同时乘在路人盘上、又按 (oldTotal × (倍率-1)) 再加一遍新粉，1.2 倍实际变成 +30%+，每周复利滚雪球。
  // 现在倍率只代表「本周曝光带来的新增粉丝比例」：新增粉丝按公众口碑留存后一次性加入，存量路人盘不再被重复乘倍。
  // r63：周期来源先经 queueFans 合并，避免多来源同周重复复利与重复口碑漂移。
  const effNewPct = rawMult >= 1 ? (rawMult - 1) * damp : (rawMult - 1);
  const rawNew = Math.max(0, oldTotal * Math.max(0, effNewPct));
  diehardExtraPct = clamp(diehardExtraPct, -0.3, 0.3) * (diehardExtraPct >= 0 ? damp : 1);
  let casual = Math.max(0, oldTotal - oldDie);
  // 1) 存量路人盘不再因“口碑高于 50”自动上涨；只有差口碑/长期无曝光的流失（新增粉丝必须来自作品、宣传或巡演）
  // r64：此前 pub > 50 每周白送 +0.022% 复利，导致艺人躺平也一直涨粉。
  const pubDriftPct = Math.min(0, ((pub - 50) / 100) * 0.012);
  const pubDrift = 1 + pubDriftPct;
  casual *= pubDrift;
  // 新增路人（由作品 / 曝光吸引）按公众口碑决定有多少愿意留下来成为路人粉
  const retention = clamp(0.55 + pub / 200, 0.35, 1.05);
  casual += rawNew * retention;
  // 2) 死忠自然增减：粉圈口碑低于 50 会脱粉；口碑高不再每周白送增长（涨幅来自新增转化与死忠额外增幅）
  const dieRepPct = Math.min(0, ((fanRep - 50) / 100) * 0.011);
  let die = oldDie * (1 + diehardExtraPct) * (1 + dieRepPct);
  // 3) 路人 → 死忠转化：转化率由粉圈口碑与本周曝光驱动（无曝光时自然转化显著下调）
  const convBase = (0.0003 + (fanRep / 100) * 0.0024 + convertRate) * clamp(0.35 + Math.max(0, rawMult - 1) * 25, 0.35, 1.3);
  if (casual > 0 && convBase > 0) {
    const conv = casual * clamp(convBase * 0.32, 0, 0.035);
    casual -= conv; die += conv;
  }
  // 死忠也会随时间流失热情（缓慢回到路人盘）
  { const cool = die * 0.0006; die -= cool; casual += cool; }
  // 4) 粉圈口碑过低：死忠脱粉回踩（降级为路人）
  if (fanRep < 34) {
    const leave = oldDie * ((34 - fanRep) / 100) * 0.004;
    die = Math.max(0, die - leave);
    casual += leave;
  }
  // 5) 丑闻/总盘大幅下降：死忠按粉圈口碑决定损失多少（口碑越高越护主）
  // r64：任何负向波动（含长期无新作的缓慢掉粉）都会按比例流失路人；大幅冲击另按护主系数扣死忠
  if (rawMult < 1) {
    const casualLoss = clamp(1 + (rawMult - 1) * 1.25, 0.4, 1);
    casual *= casualLoss;
    if (rawMult < 0.985) {
      const loyaltyShield = clamp(fanRep / 100, 0.1, 0.9);
      const loss = (1 - rawMult) * (1.45 - loyaltyShield * 0.95);
      die *= clamp(1 - loss, 0, 1);
    }
  }
  const totalNew = clamp(Number.isFinite(casual + die) ? casual + die : oldTotal, 100, FAN_CAP);
  artist.fans = Math.max(100, Math.round(totalNew));
  artist.diehardFans = Math.round(clamp(Number.isFinite(die) ? die : oldDie, 40, artist.fans));
}

/** r1016：曲风过时（全游戏同一把尺）——艺人绑定的曲风流行度跌破 0.45 时，每年额外掉粉，最多 25%/年。
 *  全游戏玩家艺人（agingDecayWeekly）与对手（rivalArtistVeteranFactor）共用。 */
export function genreObsolescenceAnnual(genre: GenreId | undefined, year: number): number {
  if (!genre) return 0;
  const pop = genrePopularity(genre, year);
  if (pop >= 0.45) return 0;
  return ((0.45 - pop) / 0.45) * 0.25;
}

/** r1016：衰老/才艺/曲风「年衰减率」（0–1）——玩家与对手共用同一把尺。
 *  现实锚点：Ciara 2006《The Evolution》首周 33.8 万 → 2009《Fantasy Ride》8.1 万 → 2010《Basic Instinct》3.7 万（4 年掉到 1/9）；
 *  Jessica Simpson 2003 巅峰 → 2008 首周 6.6 万。r1014 的 1.5%/4%/7%/10% 一年只掉几个点，太轻。
 *  新基数：<26 不衰减 / 26–30 3% / 31–35 8% / 36–40 13% / 41–50 18% / 51+ 22%；
 *  才艺系数 = 1 + 1.6×唱功缺口 + 2.2×创作缺口（vocal<70、writing<65 才算缺口）。
 *  基本盘（peakTier≥4 且死忠≥12%，Britney 型）→ 系数 ×0.35 托底。 */
export function artistAgingAnnualRate(age: number, vocal: number, writing: number, hasBasePlate: boolean, genre: GenreId | undefined, year: number): number {
  const obs = genreObsolescenceAnnual(genre, year);
  const base = age < 26 ? 0 : age < 31 ? 0.03 : age < 36 ? 0.08 : age < 41 ? 0.13 : age < 51 ? 0.18 : 0.22;
  if (base <= 0 && obs <= 0) return 0;
  const vocalLow = clamp((70 - vocal) / 50, 0, 1);
  const writeLow = clamp((65 - writing) / 50, 0, 1);
  let mult = 1 + 1.6 * vocalLow + 2.2 * writeLow;
  if (hasBasePlate) mult *= 0.35;
  return clamp(base * mult + obs, 0, 0.75);
}

export function agingDecayWeekly(artist: Artist, year?: number): { fansMult: number; fameMult: number } {
  const age = artist.age ?? 0;
  const dieRatio = artist.fans > 0 ? (artist.diehardFans ?? 0) / artist.fans : 0;
  const hasBasePlate = (artist.peakTier ?? 0) >= 4 && dieRatio >= 0.12;
  const total = artistAgingAnnualRate(age, artist.stats?.vocal ?? 60, artist.stats?.writing ?? 50, hasBasePlate, artist.genre as GenreId, year ?? 2000);
  if (total <= 0) return { fansMult: 1, fameMult: 1 };
  return { fansMult: 1 - total / 52, fameMult: 1 - (total * 0.6) / 52 };
}

export function fanSplitText(a: Pick<Artist, 'fans' | 'diehardFans'>): string {
  const die = Math.min(a.fans, Math.round(a.diehardFans ?? a.fans * 0.2));
  const casual = Math.max(0, a.fans - die);
  return `死忠 ${fmtCompact(die)} · 路人 ${fmtCompact(casual)}`;
}

function fmtCompact(n: number): string {
  if (n >= 100000000) return `${(n / 100000000).toFixed(2)}亿`;
  if (n >= 10000) return `${(n / 10000).toFixed(n >= 1000000 ? 0 : 1)}万`;
  return String(Math.round(n));
}

export { stateRng };
