/* 对手世界：竞争厂牌、AI 艺人、AI 发行品与每周榜单竞争力 */
import { CoverArt, GameState, GenreId, Release, RivalArtist, RivalLabel, RivalRelease, SalesPlan } from './types';
import { Rng, clamp, evalCurve, round } from './rng';
import { GENRES, genreFit } from './genres';
import { refPointScale, refsFor, genreFitLabel } from './eras';
import { holidaySeasonStrengthFor } from './season';
import { randomCover, randomLook } from './avatar';
import { genAlbumTitle, genArtistName, genPersonName, genSongTitle } from './names';
import { news } from './releases';

interface RivalLabelSeed {
  id: string; name: string; short: string; color: string; bio: string;
  genres: GenreId[]; prestige: number;
}

const LABEL_SEEDS: RivalLabelSeed[] = [
  { id: 'crown', name: '皇冠唱片 Crown Records', short: '皇冠唱片', color: '#c9a23a', bio: '纽约老牌主流大厂，手握一堆流行与成人抒情巨星，财大气粗。', genres: ['pop', 'rnb', 'soul', 'synthpop', 'jazz'], prestige: 72 },
  { id: 'bluebird', name: '蓝鸟音乐 Bluebird Music', short: '蓝鸟音乐', color: '#3b6fb0', bio: '纳什维尔乡村巨头，也做民谣与创作歌手，基本盘稳如磐石。', genres: ['country', 'folk', 'rock'], prestige: 62 },
  { id: 'vanguard', name: '先锋之声 Vanguard Sound', short: '先锋之声', color: '#7a4a9e', bio: '洛杉矶摇滚与另类音乐圣地，乐评人的宠儿。', genres: ['rock', 'metal', 'punk', 'grunge', 'synthpop'], prestige: 60 },
  { id: 'starlight', name: '星光娱乐 Starlight Entertainment', short: '星光娱乐', color: '#d6538f', bio: '青少年偶像与舞曲制造机，电视与电台资源无人能敌。', genres: ['pop', 'disco', 'synthpop', 'edm', 'rnb'], prestige: 68 },
  { id: 'orbit', name: '轨道唱片 Orbit Records', short: '轨道唱片', color: '#2f8f7a', bio: '从底特律与芝加哥地下走出的嘻哈/R&B 帝国。', genres: ['hiphop', 'rnb', 'funk', 'soul'], prestige: 64 },
  { id: 'velvet', name: '丝绒铁锤 Velvet Hammer', short: '丝绒铁锤', color: '#8a3b2e', bio: '硬摇滚与重金属的铁血厂牌，巡演票房惊人。', genres: ['metal', 'rock', 'punk'], prestige: 52 },
  { id: 'monarch', name: '君主集团 Monarch Group', short: '君主集团', color: '#4d5b8a', bio: '横跨多厂牌的国际娱乐巨头，什么火做什么。', genres: ['pop', 'latin', 'edm', 'hiphop', 'rock'], prestige: 74 },
  { id: 'tidalwave', name: '潮汐音乐 Tidal Wave', short: '潮汐音乐', color: '#d6832c', bio: '迈阿密起家的拉丁、雷鬼与舞曲专家。', genres: ['latin', 'reggae', 'disco', 'funk', 'edm'], prestige: 50 },
];

const TIER_STRENGTH: Record<number, [number, number]> = {
  0: [0.34, 0.58], 1: [0.52, 0.8], 2: [0.72, 1.0], 3: [0.92, 1.24],
};

export function findRivalRelease(s: GameState, kind: 'single' | 'album', id: string): RivalRelease | undefined {
  const arr = kind === 'single' ? s.rivals.activeSingles : s.rivals.activeAlbums;
  return arr.find((r) => r.id === id);
}

export function rivalArtistName(s: GameState, id: string): string {
  return s.rivals.artists.find((a) => a.id === id)?.name ?? 'Various Artists';
}

export function rivalLabelOf(s: GameState, labelId: string): RivalLabel | undefined {
  return s.rivals.labels.find((l) => l.id === labelId);
}

function makeRivalArtist(s: GameState, rng: Rng, label: RivalLabel, labelSeedGenres: GenreId[], year = s.date.year): RivalArtist {
  const used = new Set<string>([...s.rivals.artists.map((a) => a.name), ...s.artists.map((a) => a.name), ...s.alumni.map((a) => a.name)]);
  let name = '';
  const lang = rng.chance(0.9) ? 'en' : 'zh';
  for (let i = 0; i < 25; i++) {
    const n = genArtistName(rng, lang);
    if (!used.has(n)) { name = n; break; }
  }
  if (!name) name = `${genPersonName(rng, 'en')} ${rng.int(2, 99)}`;
  const genre = rng.weighted(labelSeedGenres.map((g) => ({ value: g, weight: 1 })));
  // 厂牌声望越高，越容易签下高档次艺人
  const tier = rng.weighted([
    { value: 0 as const, weight: 42 - label.prestige * 0.25 },
    { value: 1 as const, weight: 28 },
    { value: 2 as const, weight: 20 + label.prestige * 0.12 },
    { value: 3 as const, weight: 4 + label.prestige * 0.13 },
  ]);
  const artist: RivalArtist = {
    id: `ra${s.seq++}`, name, labelId: label.id, genre, tier, debutYear: year, look: randomLook(rng), hits: 0,
  };
  s.rivals.artists.push(artist);
  return artist;
}

const HOLIDAY_TITLES = ['Christmas Without You', 'All I Want for Christmas Is You', 'Mistletoe Kiss', 'December Lights', 'Snowfall in New York', 'Under the Mistletoe', 'The Coziest Christmas', 'Holiday Heartbeat', 'Sleigh Ride Home', 'Wrapped in Ribbon', 'Winter Wonderland Night', 'Home for Christmas', 'Silver Bells & You', 'Eggnog & Heartbreak', 'Santa Tell Me', 'Rockin\' Around the Tree'];

function genHolidayTitle(rng: Rng, used: Set<string>): string {
  const free = HOLIDAY_TITLES.filter((t) => !used.has(t));
  const base = free.length ? rng.pick(free) : `Christmas ${genPersonName(rng, 'en')}`;
  used.add(base);
  return base;
}

export function makeRivalRelease(
  s: GameState, rng: Rng, kind: 'single' | 'album', opts: { labelId?: string; holiday?: boolean; holidayClassic?: boolean; age?: number } = {},
): RivalRelease {
  const labels = s.rivals.labels;
  const label = opts.labelId ? labels.find((l) => l.id === opts.labelId) ?? rng.pick(labels) : rng.weighted(labels.map((l) => ({ value: l, weight: 0.7 + l.prestige / 60 })));
  const seed = LABEL_SEEDS.find((x) => x.id === label.id);
  const labelGenres = seed?.genres ?? ['pop'];
  // 60% 用现有同厂牌艺人，40% 新面孔/他人
  const fitArtists = s.rivals.artists.filter((a) => a.labelId === label.id);
  let artist: RivalArtist;
  if (fitArtists.length && rng.chance(0.62)) artist = rng.pick(fitArtists);
  else if (!opts.holiday && (s.rivals.artists.length < 70 || rng.chance(0.25))) artist = makeRivalArtist(s, rng, label, labelGenres, s.date.year);
  else artist = fitArtists.length ? rng.pick(fitArtists) : makeRivalArtist(s, rng, label, labelGenres, s.date.year);

  const used = new Set<string>([...s.rivals.activeSingles.map((r) => r.title), ...s.rivals.activeAlbums.map((r) => r.title), ...s.releases.map((r) => r.title)]);
  const lang = 'en';
  let title = '';
  if (opts.holiday) title = genHolidayTitle(rng, used);
  else if (kind === 'single') title = genSongTitle(rng, { used, lang, genre: artist.genre });
  else title = genAlbumTitle(rng, { used, lang, artistName: artist.name });

  // 流派趋势：对手也会踩中时代风口
  const gf = genreFit(artist.genre, s.date.year);
  const [lo, hi] = TIER_STRENGTH[artist.tier];
  let strength = rng.range(lo, hi) * (0.86 + 0.14 * gf) * (0.92 + label.prestige / 380);
  if (kind === 'album') strength *= 0.98; // 对手专辑不再额外打折：大厂牌年度大片照样能压过玩家
  if (opts.holidayClassic) strength = rng.range(0.88, 1.08);
  strength = clamp(strength, 0.26, 1.3);

  const peakWeek = kind === 'album' ? rng.int(0, 3) : rng.int(1, 6);
  const hot = strength > 0.78;
  const decayTau = hot ? rng.range(5.5, 11) : rng.range(2.6, 6.2); // 大热单曲在榜更久
  const accent = clamp((acclaimBase(artist.genre) + rng.range(-13, 15) + (artist.tier === 0 ? 5 : 0) - (hot ? 2 : 0)), 38, 96);

  const year = s.date.year;
  const refScale = refPointScale(year);
  const rel: RivalRelease = {
    id: `rr${s.seq++}`, kind, title, artistId: artist.id, genre: artist.genre, labelId: label.id,
    releaseAbsWeek: s.date.absWeek - (opts.age ?? 0), releaseYear: year, age: opts.age ?? 0, peakWeek, decayTau, strength,
    noise: 1, skew: {
      sales: rng.range(0.65, 1.5), airplay: rng.range(0.7, 1.5), streams: rng.range(0.65, 1.7),
      video: rng.range(0.55, 1.9) * (artist.genre === 'pop' || artist.genre === 'hiphop' || artist.genre === 'latin' ? 1.15 : 1), jukebox: rng.range(0.8, 1.3),
    },
    stamina: rng.range(0.8, 1.2), lastPos: null, peak: null, weeksOnChart: 0, points: 0, totalPoints: 0, everNo1: false, ended: false,
    cover: randomCover(rng), acclaim: Math.round(accent), run: [], weeksAtNo1: 0,
    isHoliday: !!opts.holiday,
  };
  void refScale;
  return rel;
}

function acclaimBase(genre: GenreId): number {
  const map: Partial<Record<GenreId, number>> = { jazz: 80, folk: 76, grunge: 75, rock: 73, punk: 73, soul: 73, synthpop: 72, rnb: 70, country: 68, reggae: 67, funk: 69, latin: 66, hiphop: 68, metal: 66, pop: 63, disco: 61, edm: 60 };
  return map[genre] ?? 66;
}

function shapeOf(r: RivalRelease): number {
  const g = 0.42 + 0.58 * Math.min(1, (r.age + 1) / (r.peakWeek + 1));
  const d = Math.exp(-Math.max(0, r.age - r.peakWeek) / r.decayTau);
  return g * d;
}

function holidayShapeOf(week: number): number {
  const season = holidaySeasonStrengthFor(week);
  if (season < 0.035) return 0;
  // 老歌越临近圣诞越猛
  return Math.pow(season, 0.92) * (week >= 51 ? 1.0 : 0.95);
}

export function computeRivalPoints(r: RivalRelease, year: number, week: number, refScale: number): number {
  const gf = genreFitLabel(r.genre, year) * (0.8 + 0.2 * genreFit(r.genre, year));
  void gf;
  if (r.isHoliday) {
    const hs = holidayShapeOf(week);
    if (hs <= 0) return 0;
    return refScale * 0.44 * r.strength * hs * (0.9 + 0.1 * r.noise) * (0.86 + 0.14 * genreFit(r.genre, year));
  }
  return refScale * r.strength * shapeOf(r) * r.noise * (0.86 + 0.14 * genreFit(r.genre, year));
}

/** 新游戏：生成竞争厂牌、对手艺人与初始在榜作品 */
export function initRivals(s: GameState, rng: Rng): void {
  s.rivals.labels = LABEL_SEEDS.map((l) => ({ id: l.id, name: l.name, short: l.short, color: l.color, prestige: l.prestige, albumsWon: 0, bio: l.bio }));
  s.rivals.artists = [];
  s.rivals.activeSingles = [];
  s.rivals.activeAlbums = [];
  for (const label of s.rivals.labels) {
    const seed = LABEL_SEEDS.find((x) => x.id === label.id)!;
    const n = 5 + rng.int(0, 2);
    for (let i = 0; i < n; i++) makeRivalArtist(s, rng, label, seed.genres, s.date.year - rng.int(0, 8));
  }
  // 初始在榜作品池：要撑满 Hot 100 与 Billboard 200 的真实尾部（#200 不是 1 张，而是数千张量级），
  // 所以对手在榜单曲 ~94 首、在榜专辑 ~190 张，处于不同生命阶段，之后每周持续补新作。
  for (let i = 0; i < 108; i++) {
    const rel = makeRivalRelease(s, rng, 'single', { age: rng.int(0, 17) });
    rel.noise = rng.range(0.93, 1.07);
    s.rivals.activeSingles.push(rel);
  }
  for (let i = 0; i < 206; i++) {
    const rel = makeRivalRelease(s, rng, 'album', { age: rng.int(0, 24) });
    rel.noise = rng.range(0.93, 1.07);
    s.rivals.activeAlbums.push(rel);
  }
  // 史前经典节日单曲（1958 前也可以有，冬季回归）
  for (let i = 0; i < 4; i++) {
    const rel = makeRivalRelease(s, rng, 'single', { holiday: true, holidayClassic: true, age: rng.int(20, 200) });
    s.rivals.activeSingles.push(rel);
  }
  for (let i = 0; i < 2; i++) {
    const rel = makeRivalRelease(s, rng, 'album', { holiday: true, holidayClassic: true, age: rng.int(20, 200) });
    s.rivals.activeAlbums.push(rel);
  }
}

/** 每周刷新对手世界：计算分数、淘汰过气作品、生成新作与新面孔 */
export function refreshRivals(s: GameState, rng: Rng): void {
  const year = s.date.year;
  const week = s.date.week;
  const refScale = refPointScale(year);
  // 对手专辑点数 = 专辑消费量（纯销量/等效专辑），按年代「典型冠军专辑销量 / 综合参考点数」比例换算，
  // 不再直接用含电台/流媒体的综合点数乘 0.8（那样 1984 年冠军专辑会被高估到 40 万张、2024 年高估到 40 万消费量）
  const albumFactor = clamp((refsFor(year).album / Math.max(1, refScale)) * 1.85, 0.22, 0.84);
  const labelPrestige = (labelId: string) => s.rivals.labels.find((l) => l.id === labelId)?.prestige ?? 55;
  const singleUsed = new Set<string>(s.rivals.activeSingles.map((r) => r.title));
  const albumUsed = new Set<string>(s.rivals.activeAlbums.map((r) => r.title));

  // 1) 已存在作品的走势
  for (const r of s.rivals.activeSingles) {
    if (r.ended) { r.points = 0; continue; }
    r.noise = clamp(r.noise * 0.72 + rng.range(0.9, 1.1) * 0.28, 0.82, 1.18);
    if (!r.isHoliday) {
      // 刷新作品时长的流派趋势（保持静态）
      r.points = computeRivalPoints(r, year, week, refScale * (0.94 + labelPrestige(r.labelId) / 600) * 0.92);
    } else {
      r.points = refScale * 0.4 * r.strength * holidayShapeOf(week) * (0.9 + 0.1 * r.noise) * (0.86 + 0.14 * genreFit(r.genre, year));
    }
  }
  for (const r of s.rivals.activeAlbums) {
    if (r.ended) { r.points = 8; continue; }
    r.noise = clamp(r.noise * 0.72 + rng.range(0.9, 609 / 540) * 0.28, 0.82, 1.18);
    if (!r.isHoliday) {
      r.points = computeRivalPoints(r, year, week, refScale * (0.94 + labelPrestige(r.labelId) / 600) * albumFactor);
      // 流媒体时代专辑长尾极厚：老专辑靠流媒体仍能排在榜尾（第 200 名也是上万消费量），给尾部一个平台期地板
      if (year >= 2013) r.points = Math.max(r.points, refsFor(year).album * 0.15);
    } else {
      r.points = refScale * 0.42 * r.strength * holidayShapeOf(week) * (0.9 + 0.1 * r.noise) * (0.86 + 0.14 * genreFit(r.genre, year));
    }
  }

  // 2) 年龄推进与淘汰（在 compute 之后统一 +1，确保发行周 age=0 只结算一次）
  const pruneList = <T extends RivalRelease>(arr: T[], targetActive: number, kind: 'single' | 'album') => {
    for (const r of arr) {
      if (r.ended) continue;
      if (r.isHoliday) {
        if (r.age > 400) r.ended = false; // 节日经典永存（仅当季上榜）
        continue;
      }
      // 尾部寿命：在榜末位仍保有约 1–3 千张/份量级的点数（不会出现「第 200 名只卖 1 张」）
      if (r.age >= r.peakWeek + r.decayTau * 3.8 + 2) { r.ended = true; r.points = 0; }
    }
    // 清理太多已结束作品（保留最近有 run 的）
    const ended = arr.filter((r) => r.ended && !r.isHoliday);
    if (ended.length > 80) {
      ended.sort((a, b) => a.releaseAbsWeek - b.releaseAbsWeek);
      const remove = new Set(ended.slice(0, ended.length - 80).map((r) => r.id));
      for (let i = arr.length - 1; i >= 0; i--) if (remove.has(arr[i].id)) arr.splice(i, 1);
    }
    void targetActive; void kind;
  };
  pruneList(s.rivals.activeSingles, 86, 'single');
  pruneList(s.rivals.activeAlbums, 48, 'album');

  // 3) 生成新作
  const activeSingles = () => s.rivals.activeSingles.filter((r) => !r.ended).length;
  const activeAlbums = () => s.rivals.activeAlbums.filter((r) => !r.ended).length;
  // 候选池略大于榜位（100/200）：每周末位会被挤出主榜并结束，留出余量后尾部仍由真实对手作品构成
  // Recurrent 规则会定期让一批 20+ 周的对手单曲同时下榜；候选池留足余量，保证 Hot 100 不靠虚构补位填尾
  const targetSingles = 140;
  const targetAlbums = 208;

  let newSingles: RivalRelease[] = [];
  let guard = 0;
  while (activeSingles() < targetSingles && guard++ < 44) {
    const rel = makeRivalRelease(s, rng, 'single');
    rel.age = 0;
    rel.noise = rng.range(0.95, 1.05);
    rel.points = computeRivalPoints(rel, year, week, refScale * (0.94 + labelPrestige(rel.labelId) / 600) * 0.92);
    s.rivals.activeSingles.push(rel);
    newSingles.push(rel);
  }
  // 对手新专辑持续补货：行业每周都有新专辑发行，维持活跃在榜专辑池（此前 guard 逻辑写错导致新专辑永远不会生成，
  // 对手专辑池逐年枯竭 → 榜首点数跌到几千、玩家随便一张旧专辑都能长期霸榜，严重失真）
  let newAlbums: RivalRelease[] = [];
  guard = 0;
  while (activeAlbums() < targetAlbums && guard++ < 16) {
    const rel = makeRivalRelease(s, rng, 'album');
    rel.age = 0;
    rel.noise = rng.range(0.95, 1.055);
    rel.points = computeRivalPoints(rel, year, week, refScale * (0.94 + labelPrestige(rel.labelId) / 600) * albumFactor);
    if (year >= 2013) rel.points = Math.max(rel.points, refsFor(year).album * 0.15);
    s.rivals.activeAlbums.push(rel);
    newAlbums.push(rel);
  }

  // 4) 节日经典：每年秋末确保对手拥有足够的节日名曲
  const holidaySingles = s.rivals.activeSingles.filter((r) => r.isHoliday).length;
  if (week >= 43 && week <= 48 && holidaySingles < 6 && rng.chance(0.7)) {
    const rel = makeRivalRelease(s, rng, 'single', { holiday: true, holidayClassic: true });
    rel.age = 30;
    rel.points = refScale * 0.42 * rel.strength * holidayShapeOf(week) * (0.86 + 0.14 * genreFit(rel.genre, year));
    s.rivals.activeSingles.push(rel);
    news(s, `🎄 ${rel.title !== '' ? (s.rivals.labels.find((l) => l.id === rel.labelId)?.short ?? '') : ''} 推出圣诞单曲《${rel.title}》`, 'info', `${rivalArtistName(s, rel.artistId)} 的节日新单《${rel.title}》赶在节日季发行，直奔节日榜单。`, 'rival', '🎁', );
  }
  const holidayAlbums = s.rivals.activeAlbums.filter((r) => r.isHoliday).length;
  if (week >= 44 && week <= 48 && holidayAlbums < 4 && rng.chance(0.5)) {
    const rel = makeRivalRelease(s, rng, 'album', { holiday: true, holidayClassic: true });
    rel.age = 30;
    s.rivals.activeAlbums.push(rel);
  }

  // 5) 全部作品 age + 1（含新生成的？新生成的 age 从 0 开始，下周变 1；已存在的也 +1）
  for (const r of s.rivals.activeSingles) if (!r.ended && !r.isHoliday) r.age += 1;
  for (const r of s.rivals.activeAlbums) if (!r.ended && !r.isHoliday) r.age += 1;

  // 6) 新闻：偶尔报道对手重磅新作
  for (const rel of newSingles) {
    if (rel.strength > 0.86 && rng.chance(0.55)) {
      const label = s.rivals.labels.find((l) => l.id === rel.labelId);
      const artist = s.rivals.artists.find((a) => a.id === rel.artistId);
      news(s, `🎙️ ${label?.short ?? '对手厂牌'} 推出 ${artist?.name ?? '神秘歌手'} 新单《${rel.title}》`, 'info', `${label?.name ?? ''} 旗下${artist?.tier === 3 ? '巨星' : '当红'}艺人 ${artist?.name ?? ''} 发布全新单曲《${rel.title}》，来势汹汹。`, 'rival', '📻');
    }
  }
  void singleUsed; void albumUsed; void newSingles; void newAlbums;
}
