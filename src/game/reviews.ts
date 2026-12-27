/* 媒体评分与用户评分 */
import { Artist, GenreId, Project, ReviewInfo, Track } from './types';
import { Rng, clamp, round } from './rng';
import { APPROACH_MAP, OUTLETS } from './content';
import { GENRE_MAP, genrePopularity } from './genres';
import type { Project as ProjectType } from './types';

/** 媒体口碑偏好：学院派偏爱摇滚/爵士/民谣/另类，对商业舞曲与流行更挑剔 */
const CRITIC_BIAS: Record<GenreId, number> = {
  jazz: 7, folk: 6, grunge: 5, soul: 5, rock: 4, punk: 4, synthpop: 4, rnb: 3, funk: 3, country: 1, hiphop: 2,
  reggae: 1, latin: 0, metal: -1, pop: -2, disco: -3, edm: -3,
  blues: 4, gospel: 3, classical: 8, swing: 3, rockabilly: 2, altrock: 6, indie: 6, emo: 3,
  bluegrass: 4, americana: 6, smoothjazz: 1, house: 0, kpop: -1, jpop: -2, reggaeton: -2, citypop: 3, trap: 0,
  dancepop: -2, teenpop: -4, electropop: 0, poprock: 1, adultpop: 1, altpop: 4,
  classicrock: 5, hardrock: 1, glammetal: -4, poppunk: 1, postgrunge: -3,
  contemporaryrnb: 3, newjackswing: 0, neosoul: 6, altrnb: 5,
  boombap: 5, gangstarap: 2, crunk: -3, drill: -1, poprap: -3,
  classiccountry: 3, neotraditional: 1, brocountry: -4, outlawcountry: 5, countrypop: 0,
  latinpop: 0, eurodance: -3, trance: -1, dubstep: -2, tropicalhouse: -3,
};

export function mediaLabel(score: number): string {
  if (score >= 85) return '口碑爆棚';
  if (score >= 74) return '普遍好评';
  if (score >= 60) return '评价尚可';
  if (score >= 45) return '褒贬不一';
  return '恶评如潮';
}

export function userLabel(score: number): string {
  if (score >= 8.6) return '爱不释手';
  if (score >= 7.3) return '非常好听';
  if (score >= 5.9) return '还算顺耳';
  if (score >= 4.3) return '褒贬不一';
  return '差评一片';
}

function quoteFor(kind: 'single' | 'album', media: number, user: number, genre: GenreId, rng: Rng, hook: number): string {
  const g = GENRE_MAP[genre].name;
  const high: string[] = [
    `从第一个音符到最后一秒都无可挑剔，${g}的教科书级示范。`,
    `年度级别的作品——它让${g}重新变得令人心跳加速。`,
    `野心、才华与执行力兼备，几乎每首歌都值得反复播放。`,
    `一张会被反复提起的${kind === 'album' ? '专辑' : '单曲'}，时间会证明它的分量。`,
  ];
  const good: string[] = [
    `扎实的创作与鲜明的气质，几首主打足以撑起整张作品。`,
    `看得出来下了功夫：${g}的底子很正，细节也经得起推敲。`,
    `不是每首都完美，但亮眼之处足以让人记住这个名字。`,
    `旋律抓耳、制作干净，是一张诚意十足的${kind === 'album' ? '专辑' : '单曲'}。`,
  ];
  const mid: string[] = [
    `有几处亮眼，但整体略显保守，缺少真正让人记住的瞬间。`,
    `想法不少，执行平平——${g}该有的那股劲儿还没完全出来。`,
    `合格的商业作业，仅此而已。`,
    `听过就忘的旋律，或许需要一首更有杀伤力的主打。`,
  ];
  const low: string[] = [
    `像一张仓促拼凑的 Demo 合集，缺乏最基本的打磨。`,
    `创意匮乏、制作平庸，连${g}的基本盘都没守住。`,
    `让人忍不住快进的一张作品。`,
    `诚意可嘉，但结果实在难以恭维。`,
  ];
  const pool = media >= 82 ? high : media >= 68 ? good : media >= 52 ? mid : low;
  let q = rng.pick(pool);
  if (user >= 8.2 && media < 68) q += ' 不过粉丝显然很吃这一套。';
  if (media >= 78 && user < 6) q += ' 遗憾的是普通听众似乎还没准备好接受它。';
  if (hook >= 82 && media < 75) q += ` 副歌的钩子太强，电台会爱死它。`;
  return q;
}

/** 单曲评分 */
export function generateSingleReview(rng: Rng, artist: Artist, track: Pick<Track, 'quality' | 'hook'>, project: ProjectType, genre: GenreId, year: number): ReviewInfo {
  const approach = APPROACH_MAP[project.approach] ?? APPROACH_MAP.standard;
  const coord = project.cohesion ?? 70;
  const expBonus = project.approach === 'experimental' ? (rng.chance(0.4) ? 6 : -4) : 0;
  let media = track.quality * 0.8 + coord * 0.1 + CRITIC_BIAS[genre] + approach.mediaMod + expBonus + (artist.fame - 40) * 0.04 + rng.gauss() * 5.2 + 4;
  // 流派当红时，媒体对“时代之声”略有加成
  media += (genrePopularity(genre, year) - 0.6) * 4;
  media = clamp(Math.round(media), 18, 99);

  const fanLove = clamp(Math.pow(artist.fans / 500000, 0.25), 0.3, 1.6);
  let user = (track.hook * 0.55 + track.quality * 0.45) / 10 + (artist.fame - 40) * 0.012 + fanLove * 0.35 + approach.userMod + rng.gauss() * 0.5 + 0.3;
  if (project.approach === 'experimental') user -= 0.25;
  user += (genrePopularity(genre, year) - 0.6) * 0.45;
  user = clamp(round(user, 1), 1.2, 9.9);

  return {
    mediaScore: media, userScore: user,
    outlet: rng.pick(OUTLETS), quote: quoteFor('single', media, user, genre, rng, track.hook),
    mediaLabel: mediaLabel(media), userLabel: userLabel(user),
  };
}

/** 专辑评分 */
export function generateAlbumReview(rng: Rng, artist: Artist, project: ProjectType, genre: GenreId, year: number): ReviewInfo {
  const tracks = project.tracks;
  const avgQ = tracks.reduce((t, x) => t + x.quality, 0) / Math.max(1, tracks.length);
  const avgH = tracks.reduce((t, x) => t + x.hook, 0) / Math.max(1, tracks.length);
  const maxH = tracks.reduce((t, x) => Math.max(t, x.hook), 0);
  const standout = maxH - avgH;
  const cohesion = project.cohesion ?? 70;
  const approach = APPROACH_MAP[project.approach] ?? APPROACH_MAP.standard;
  const expBonus = project.approach === 'experimental' ? (rng.chance(0.42) ? 7 : -5) : 0;
  let media = avgQ * 0.62 + cohesion * 0.24 + avgH * 0.1 + Math.min(6, standout * 0.25) + CRITIC_BIAS[genre] + approach.mediaMod + expBonus + (artist.fame - 40) * 0.035 + rng.gauss() * 4.6 + 3;
  media += (genrePopularity(genre, year) - 0.6) * 4;
  media = clamp(Math.round(media), 18, 99);

  const fanLove = clamp(Math.pow(artist.fans / 500000, 0.25), 0.3, 1.6);
  let user = (avgH * 0.48 + avgQ * 0.52) / 10 + Math.min(0.8, standout * 0.04) + (artist.fame - 40) * 0.012 + fanLove * 0.4 + approach.userMod + (cohesion - 70) * 0.008 + rng.gauss() * 0.45 + 0.3;
  if (project.approach === 'experimental') user -= 0.3;
  user += (genrePopularity(genre, year) - 0.6) * 0.4;
  user = clamp(round(user, 1), 1.2, 9.9);

  return {
    mediaScore: media, userScore: user,
    outlet: rng.pick(OUTLETS), quote: quoteFor('album', media, user, genre, rng, avgH),
    mediaLabel: mediaLabel(media), userLabel: userLabel(user),
  };
}
