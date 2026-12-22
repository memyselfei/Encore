/* 乐坛地位系统：由成绩、粉丝盘、口碑、历史与近期热度动态判定（籍籍无名 → 潜力新星 → 小有名气 → 爆红 → 一线巨星 → Icon → 传奇，以及 过气 / 翻红） */
import { Artist, GameState } from './types';
import { clamp } from './rng';
import { news } from './releases';

export type ArtistStatusId = 'unknown' | 'promising' | 'small' | 'breakout' | 'superstar' | 'past' | 'icon' | 'legend';

export interface ArtistStatusDef {
  id: ArtistStatusId;
  label: string;
  tier: number; // 用于比较与“过气”判定：0 无名 → 5 传奇；过气记为 1 但保留 peakTier
  color: string;
  bg: string;
  icon: string;
  desc: string;
}

export const ARTIST_STATUSES: Record<ArtistStatusId, ArtistStatusDef> = {
  unknown: { id: 'unknown', label: '籍籍无名', tier: 0, color: '#6b6259', bg: '#ece5d8', icon: '🌱', desc: '还没有人记得你的名字。先签下 TA，做出一首能打的歌吧。' },
  promising: { id: 'promising', label: '潜力新星', tier: 1, color: '#2f6f68', bg: '#d9ece8', icon: '✨', desc: '出道不久但潜力出众，业内开始有人打听 TA 的名字。' },
  small: { id: 'small', label: '小有名气', tier: 1, color: '#3b6fb0', bg: '#dbe7f4', icon: '🌤️', desc: '有了稳定的听众盘与辨识度，电台和演出商开始愿意给机会。' },
  breakout: { id: 'breakout', label: '爆红', tier: 2, color: '#c8412d', bg: '#f7dcd5', icon: '🔥', desc: '近一年有热单/热专在手，正是全行业追捧的当红炸子鸡。' },
  superstar: { id: 'superstar', label: '一线巨星', tier: 3, color: '#9a6a14', bg: '#f5e3b8', icon: '🌟', desc: '超高知名度 + 厚实死忠盘，体育馆一票难求，代言与头条主动找上门。' },
  past: { id: 'past', label: '过气', tier: 1, color: '#7a7068', bg: '#e5dfd6', icon: '🥀', desc: '曾经红过，但近一年半没有新热作、话题度低迷。电台开始冷淡——需要用作品、现场或话题重新证明自己。' },
  icon: { id: 'icon', label: '时代偶像', tier: 4, color: '#6d3f99', bg: '#e5d8f2', icon: '👑', desc: '出道十年以上的时代面孔：多首冠军作品与重磅奖项加身，死忠盘横跨代际。' },
  legend: { id: 'legend', label: '传奇', tier: 5, color: '#b3322b', bg: '#f2d6c9', icon: '🏛️', desc: '出道近二十年、拥有多首冠单与殿堂级奖项、在历史总榜上留下名字——乐坛传奇，规则因你而改写。' },
};

/** 判断“容易说错话/翻车”的倾向（上节目、直播、电台访谈时出事概率） */
export function gaffeProne(artist: Artist): number {
  let p = 0;
  if (artist.traits.includes('drama')) p += 32;
  if (artist.traits.includes('party')) p += 24;
  if (artist.traits.includes('pride')) p += 18;
  if (artist.traits.includes('glassheart')) p += 8;
  if (artist.traits.includes('stubborn')) p += 8;
  if ((artist.prefs?.artistic ?? 50) > 70) p += 10; // 太有主见，容易在镜头前怼人
  if (artist.mediaPenaltyWeeks && artist.mediaPenaltyWeeks > 0) p += 8;
  if (artist.age > 34) p -= 8;
  if ((artist.prefs?.mediaShy ?? 40) > 60) p -= 12; // 社恐反而少说话少出错
  return clamp(p, 0, 95);
}

export function statusOf(artist: Artist): ArtistStatusDef {
  const id = (artist.statusId as ArtistStatusId | undefined) ?? 'unknown';
  return ARTIST_STATUSES[id] ?? ARTIST_STATUSES.unknown;
}

/** 计算艺人当前应处的乐坛地位 */
export function computeArtistStatus(s: GameState, artist: Artist): ArtistStatusId {
  const year = s.date.year;
  const absWeek = s.date.absWeek;
  const careerYears = Math.max(0, year - (artist.joinedYear ?? year));
  const h = artist.history;
  const diehard = artist.diehardFans ?? 0;
  const fans = artist.fans ?? 0;
  const buzz = artist.buzz ?? 20;
  const fatigue = artist.fatigue ?? 0;
  const peakTier = artist.peakTier ?? 0;

  // 近期作品表现（过去 78 周 / 一年半）
  let bestSingleRecent: number | null = null;
  let bestAlbumRecent: number | null = null;
  let hasRecentHit = false;
  let recentHeat = 0;
  for (const r of s.releases) {
    if (r.artistId !== artist.id || !r.launched || r.editionType) continue;
    const age = absWeek - r.releaseAbsWeek;
    if (age > 78) continue;
    if (r.kind === 'single') {
      if (r.peakSingle != null) { bestSingleRecent = bestSingleRecent == null ? r.peakSingle : Math.min(bestSingleRecent, r.peakSingle); if (r.peakSingle <= 10) hasRecentHit = true; }
      if (age <= 30) recentHeat = Math.max(recentHeat, r.heat);
    } else {
      if (r.peakAlbum != null) { bestAlbumRecent = bestAlbumRecent == null ? r.peakAlbum : Math.min(bestAlbumRecent, r.peakAlbum); if (r.peakAlbum <= 5) hasRecentHit = true; }
      if (age <= 30) recentHeat = Math.max(recentHeat, r.heat);
    }
  }
  // 过去 52 周内的“爆红指标”
  let hit52 = false;
  for (const r of s.releases) {
    if (r.artistId !== artist.id || !r.launched || r.editionType) continue;
    const age = absWeek - r.releaseAbsWeek;
    if (age > 60) continue;
    if (r.kind === 'single' && r.peakSingle != null && r.peakSingle <= 10) hit52 = true;
    if (r.kind === 'album' && r.peakAlbum != null && r.peakAlbum <= 3) hit52 = true;
  }
  const touring = !!artist.tourId;
  // r58：最近一次正式作品（单曲/专辑，不含特别版本）距今周数——用于区分「在发片期的当红」与「吃老本的沉淀地位」
  let lastReleaseAge = 99999;
  for (const r of s.releases) {
    if (r.artistId !== artist.id || !r.launched || r.editionType) continue;
    const age = absWeek - r.releaseAbsWeek;
    if (age < lastReleaseAge) lastReleaseAge = age;
  }

  // 1) 传奇
  if (careerYears >= 16 && artist.fame >= 78 && (h.no1Singles >= 5 || h.awards >= 6) && diehard >= 900000) return 'legend';
  // 2) Icon
  if (careerYears >= 8 && artist.fame >= 74 && (h.no1Singles >= 2 || h.awards >= 3) && diehard >= 420000) return 'icon';
  // 3) 一线巨星：在发片/巡演期有热作或高热度的顶尖艺人；或成绩与粉丝盘已稳固、两年半内仍有新作的天王天后（不会因为两张专辑之间的空档就掉回小有名气）
  const inCycleStar = artist.fame >= 64 && diehard >= 200000 && (
    hit52 || hasRecentHit || touring || buzz >= 40 ||
    (bestSingleRecent != null && bestSingleRecent <= 20) || (bestAlbumRecent != null && bestAlbumRecent <= 5) ||
    (fans >= 2000000 && lastReleaseAge <= 104)
  );
  const establishedStar = (artist.fame >= 70 && diehard >= 300000 && fans >= 3000000 && lastReleaseAge <= 156) ||
    (artist.fame >= 78 && diehard >= 800000 && fans >= 8000000 && lastReleaseAge <= 260) ||
    (fans >= 15000000 && diehard >= 2000000 && lastReleaseAge <= 260);
  if (inCycleStar || establishedStar) return 'superstar';
  // 3.5) 过气：曾达到爆红及以上，长时间没有热作且话题低迷、明显淡出一线（名气/死忠盘越厚，被媒体唱衰所需的空窗期越长：普通红人约 2.5 年、大牌约 4–5 年）
  const majorStar = (artist.fame >= 70 && diehard >= 400000) || (fans >= 8000000 && diehard >= 1000000);
  const idleLimit = majorStar ? 260 : ((artist.fame >= 60 && diehard >= 200000) ? 208 : 130);
  if (peakTier >= 2 && !hasRecentHit && buzz < 24 && recentHeat < 32 && lastReleaseAge > idleLimit) return 'past';
  // 4) 爆红：近一年内有真正打进主流视野的热单/热专，或话题与买气快速上升——必须有作品或话题支撑，不再仅凭虚高名气长期挂名
  if (hit52 || (hasRecentHit && artist.fame >= 26) || (buzz >= 55 && artist.fame >= 34) || (bestSingleRecent != null && bestSingleRecent <= 3 && artist.fame >= 30) || (fans >= 400000 && artist.fame >= 42 && buzz >= 32)) return 'breakout';
  // 5) 小有名气
  if (artist.fame >= 18 || diehard >= 12000 || fans >= 50000 || buzz >= 36) return 'small';
  // 6) 潜力新星
  if (careerYears <= 4 && (artist.growth ?? 0) >= 45 && artist.age <= 29) return 'promising';
  return 'unknown';
}

/** 每周刷新所有艺人的地位，并在晋升/跌落/翻红时发新闻 */
export function refreshArtistStatuses(s: GameState, opts: { silent?: boolean } = {}): void {
  for (const artist of s.artists) {
    const prevId = artist.statusId as ArtistStatusId | undefined;
    const prevTier = artist.peakTier ?? 0;
    const nextId = computeArtistStatus(s, artist);
    const nextDef = ARTIST_STATUSES[nextId];
    if (nextId !== 'past' && nextDef.tier > (artist.peakTier ?? 0)) artist.peakTier = nextDef.tier;
    // 翻红：从过气回到爆红/一线
    const comeback = (prevId as string) === 'past' && (nextId === 'breakout' || nextId === 'superstar');
    artist.statusId = nextId;
    if (opts.silent || !prevId || prevId === nextId) continue;
    const prevDef = ARTIST_STATUSES[prevId];
    if (comeback) {
      news(s, `🔥 ${artist.name} 翻红！从「过气」重回「${nextDef.label}」`, 'good', `凭借近期的强势表现，${artist.name} 撕掉了“过气”标签，重新成为乐坛焦点。`, 'player', '🔥');
      artist.happiness = clamp(artist.happiness + 8, 0, 100);
      artist.buzz = clamp((artist.buzz ?? 25) + 12, 0, 100);
      artist.publicRep = clamp((artist.publicRep ?? 55) + 2, 0, 100);
    } else if (nextId === 'past') {
      news(s, `🥀 ${artist.name} 被媒体称为“过气明星”`, 'bad', `${artist.name} 已经一年半没有新的热作，话题度持续走低，八卦媒体毫不留情地给 TA 贴上了“过气”的标签。电台和演出商的态度开始变冷——需要用作品、现场或话题重新证明自己。`, 'player', '🥀');
      artist.happiness = clamp(artist.happiness - 8, 0, 100);
      artist.fandomRep = clamp((artist.fandomRep ?? 55) - 2, 0, 100);
    } else if (nextDef.tier > prevTier) {
      news(s, `${nextDef.icon} ${artist.name} 晋升「${nextDef.label}」！`, 'good', `随着近期成绩与影响力的积累，${artist.name} 的乐坛地位正式升格为「${nextDef.label}」：${nextDef.desc}`, 'player', nextDef.icon);
      artist.happiness = clamp(artist.happiness + 6, 0, 100);
      artist.fame = clamp(artist.fame + 0.8, 0, 100);
      artist.loyalty = clamp(artist.loyalty + 3, 0, 100);
    } else if (nextDef.tier < prevTier) {
      news(s, `📉 ${artist.name} 的乐坛地位回落为「${nextDef.label}」`, 'info', `热度消退后，${artist.name} 的行业地位回落到「${nextDef.label}」。`, 'player', '📉');
    }
  }
}

/** 地位对电台加播意愿的修正（当红/一线更受电台欢迎，过气则被冷落） */
export function statusRadioFactor(artist: Artist): number {
  switch (artist.statusId) {
    case 'legend': return 1.08;
    case 'icon': return 1.06;
    case 'superstar': return 1.05;
    case 'breakout': return 1.03;
    case 'small': return 1.0;
    case 'promising': return 0.99;
    case 'past': return 0.86;
    default: return 0.95;
  }
}

/** 地位对代言/综艺通告报价的修正 */
export function statusFeeFactor(artist: Artist): number {
  switch (artist.statusId) {
    case 'legend': return 1.3;
    case 'icon': return 1.22;
    case 'superstar': return 1.18;
    case 'breakout': return 1.08;
    case 'past': return 0.86;
    case 'small': return 0.98;
    default: return 0.94;
  }
}
