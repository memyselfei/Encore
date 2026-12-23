/* 作品评价卡：专辑四维（艺术质量 / 口碑 / 商业 / 时代影响）+ 首周 vs 长尾；单曲洗脑/对口/商业 vs 乐评 */
import type { GameState, Release } from './types';
import { clamp } from './rng';
import { GENRE_MAP } from './genres';
import { marketWindScore, WIND_MARKETS, type MarketId } from './marketwind';
import { workHonors } from './era';

export interface AlbumScorecard {
  quality: number; reception: number; commercial: number; impact: number;
  avgTrackQuality: number; deepAvg: number; cohesion: number; fillerRatio: number;
  mediaScore: number; userScore: number; awards: number; yearRanks: number;
  firstWeek: number; totalUnits: number; openingRatio: number; legsRatio: number;
  weeksOnChart: number; peak: number | null;
  labels: string[]; verdict: string; legsText: string;
}

export function albumScorecard(s: GameState, rel: Release): AlbumScorecard {
  const project = s.projects.find((p) => p.id === rel.projectId);
  const tracks = project?.tracks ?? [];
  const avgTrackQuality = tracks.length ? tracks.reduce((t, x) => t + x.quality, 0) / tracks.length : (rel.compilation?.avgQuality ?? rel.review?.mediaScore ?? 62);
  const singleTrackIds = new Set(s.releases.filter((r) => r.projectId === rel.projectId && r.kind === 'single').flatMap((r) => r.trackIds));
  const deepTracks = tracks.filter((t) => !singleTrackIds.has(t.id));
  const deepAvg = deepTracks.length ? deepTracks.reduce((t, x) => t + x.quality, 0) / deepTracks.length : avgTrackQuality;
  const cohesion = project?.cohesion ?? (rel.compilation ? 70 : 72);
  // r61：量产 filler 即使质量未跌到阈值以下也明确计入 fillerRatio（乐评会点名“凑数曲”）
  // r62：已翻红 / 回炉扶正的 filler 不再算作凑数曲；未扶正的 raw filler 仍计入
  // r69：量产 filler 中的 gem 好歌不计入凑数曲 fillerRatio；普通 raw filler 与扶正前 filler 仍计入
  const fillerRatio = tracks.length ? tracks.filter((t) => (t.filler && !t.fillerUnlocked && !t.fillerGem) || t.quality < Math.max(56, avgTrackQuality - 12)).length / tracks.length : 0;
  const isComp = !!rel.compilation || !!rel.editionType;
  let quality = isComp
    ? (rel.compilation?.avgQuality ?? rel.review?.mediaScore ?? 62) - (rel.compilation?.kind === 'greatest' ? 4 : 2)
    : 0.5 * avgTrackQuality + 0.2 * cohesion + 0.15 * deepAvg + 0.15 * (avgTrackQuality * 0.5 + cohesion * 0.5) - fillerRatio * 20;
  quality = clamp(Math.round(quality), 8, 98);

  const honors = workHonors(s, rel);
  const mediaScore = rel.review?.mediaScore ?? 62;
  const userScore = rel.review?.userScore ?? 6.5;
  const awards = honors.awards.length;
  const reception = clamp(Math.round(mediaScore * 0.46 + userScore * 10 * 0.34 + Math.min(20, awards * 8 + honors.yearRanks.length * 3)), 5, 99);

  const firstWeek = rel.history[0]?.units ?? rel.totalUnits;
  const totalUnits = Math.max(0, rel.totalUnits);
  const peak = rel.peakAlbum;
  const weeks = rel.weeksOnChart;
  const certUnits = rel.totalCertUnits ?? 0;
  const commercial = clamp(Math.round(
    24 + 18 * Math.log10(Math.max(1, totalUnits / 1000)) +
    (peak ? (peak === 1 ? 12 : peak <= 10 ? 8 : peak <= 40 ? 4 : 1) : 0) +
    Math.min(8, weeks * 0.15) + Math.min(8, certUnits / 1_000_000 * 2)
  ), 4, 99);

  const yearCount = Math.max(0, s.date.year - rel.releaseYear);
  const stillAlive = rel.heat > 8 && !rel.recurrent;
  const impact = clamp(Math.round(quality * 0.36 + reception * 0.32 + commercial * 0.22 + Math.min(12, yearCount * 0.6) + (rel.recurrent || !stillAlive ? 4 : 0) + honors.decadeRanks.length * 3 + (honors.allTime ? 4 : 0)), 4, 99);

  const openingRatio = totalUnits > 0 ? firstWeek / totalUnits : 0;
  const legsRatio = firstWeek > 0 ? totalUnits / firstWeek : 1;
  const longLegs = legsRatio >= 3.5 || weeks >= 26 || rel.recurrent;
  const frontLoaded = openingRatio >= 0.45 && weeks < 12;
  let legsText = '后劲发酵中';
  if (openingRatio >= 0.55 && weeks < 8 && totalUnits > 0) legsText = '强首周型（开画猛、后劲待验证）';
  else if (longLegs && rel.recurrent) legsText = '长跑磨榜型（Recurrent 长尾）';
  else if (longLegs) legsText = '长跑型（后劲强、在榜久）';
  else if (frontLoaded) legsText = '首周驱动型（靠死忠与营销开画）';
  else if (openingRatio < 0.25 && weeks >= 12) legsText = '慢热发酵型（首周低、靠口碑长尾）';

  const labels: string[] = [];
  if (quality >= 76 && reception >= 76 && commercial >= 70) labels.push('🏆 时代经典 / 神专');
  if (commercial >= 75 && (reception < 70 || quality < 68)) labels.push('🔥 商业现象 / 热单机器');
  if (quality >= 74 && reception >= 74 && commercial >= 68 && commercial < 75) labels.push('💎 高质量商业佳作');
  if (quality >= 74 && reception >= 72 && commercial < 62) labels.push('🎨 乐评佳作 / 小众精品');
  if (frontLoaded && reception < 70 && !longLegs) labels.push('💥 首周烟花 / 粉丝向');
  if (longLegs && reception >= 68 && quality >= 68 && openingRatio < 0.35) labels.push('🌱 慢热长跑经典');
  if (labels.length === 0) labels.push(commercial >= 62 ? '热销专辑' : quality >= 68 ? '中规中矩' : '反响平平');

  const verdict = labels[0].includes('神专') ? '质量、口碑、商业、时代影响全面在线：这是可以写进厂牌历史的代表作。'
    : labels[0].includes('热单机器') ? '热单带飞、卖得极好，但媒体口碑与专辑完成度没跟上——商业成功 ≠ 好专辑，注意下一张的口碑修复。'
      : labels[0].includes('商业佳作') ? '艺术质量扎实、口碑与销量双稳，是健康的高质量商业专辑。'
        : labels[0].includes('乐评佳作') ? '口碑很好但大众没听到：靠深曲打单、流媒体歌单、巡演或纪念版去补长尾。'
          : labels[0].includes('烟花') ? '首周靠死忠和营销冲高，但作品留不住人：提升质量、深曲与整体性才能有长尾。'
            : labels[0].includes('慢热') ? '首周不炸但越卖越好：口碑与高质量深曲正在持续发酵。'
              : '表现中规中矩：还有空间靠后续单曲、版本或营销翻盘。';

  return { quality, reception, commercial, impact, avgTrackQuality: Math.round(avgTrackQuality), deepAvg: Math.round(deepAvg), cohesion: Math.round(cohesion), fillerRatio, mediaScore, userScore, awards, yearRanks: honors.yearRanks.length, firstWeek, totalUnits, openingRatio, legsRatio, weeksOnChart: weeks, peak, labels, verdict, legsText };
}

export interface SingleScorecard {
  hook: number; quality: number; commercial: number; mediaScore: number; userScore: number;
  fits: { market: MarketId; name: string; flag: string; score: number }[];
  bestMarket: { name: string; flag: string; score: number };
  tag: string; verdict: string;
}

export function singleScorecard(s: GameState, rel: Release): SingleScorecard {
  const project = s.projects.find((p) => p.id === rel.projectId);
  const track = project?.tracks.find((t) => t.id === rel.trackIds[0]);
  const hook = track?.hook ?? 60;
  const quality = track?.quality ?? 60;
  const fits = WIND_MARKETS.map((m) => ({ market: m.id, name: m.name, flag: m.flag, score: marketWindScore(m.id, rel.genre, rel.releaseYear) })).sort((a, b) => b.score - a.score);
  const bestMarket = fits[0] ?? { name: '美国', flag: '🇺🇸', score: 60 };
  const firstWeek = rel.history[0]?.units ?? rel.totalUnits;
  const totalUnits = Math.max(0, rel.totalUnits);
  const peak = rel.peakSingle;
  const weeks = rel.weeksOnChart;
  const commercial = clamp(Math.round(
    24 + 18 * Math.log10(Math.max(1, totalUnits / 1000)) +
    (peak ? (peak === 1 ? 12 : peak <= 10 ? 8 : peak <= 40 ? 4 : 1) : 0) + Math.min(8, weeks * 0.2) + Math.min(6, (rel.totalStreams ?? 0) / 5_000_000) + (rel.weeksAtNo1 > 0 ? 4 : 0)
  ), 3, 99);
  const mediaScore = rel.review?.mediaScore ?? 62;
  const userScore = rel.review?.userScore ?? 6.5;
  let tag = '表现平稳';
  if (commercial >= 68 && mediaScore < 62) tag = '🎵 洗脑神曲 / 口碑分化热单';
  else if (commercial >= 68 && mediaScore >= 70 && hook >= 72) tag = '🏆 经典热单';
  else if (mediaScore >= 70 && commercial < 60) tag = '🎨 乐评宠儿 / 曲高和寡';
  else if (commercial >= 68 && hook >= 76) tag = '🔥 洗脑热单';
  else if (commercial >= 68) tag = '热销单曲';
  else if (hook >= 72 && bestMarket.score >= 62) tag = '对口但缺宣发（换市场/加投放可救）';
  const verdict = tag.includes('洗脑神曲') ? '媒体不爱、听众诚实：洗脑 + 对胃口 = 商业照样好；把它当作赚钱与流量的武器，但别让低口碑累积成艺人标签。'
    : tag.includes('经典热单') ? '洗脑、对胃口、口碑也好：商业与奖项双收的标杆单曲。'
      : tag.includes('曲高和寡') ? '乐评喜欢但不够洗脑/没踩中市场胃口：商业一般，可考虑换市场投放、TikTok 挑战或 Remix 来激活。'
        : tag.includes('洗脑热单') ? '副歌极抓耳、对口度高，属于标准商业热单。'
          : tag.includes('对口但缺宣发') ? `在${bestMarket.flag} ${bestMarket.name}最对胃口（风向 ${bestMarket.score}）：加大当地营销/电台/歌单投放与短视频挑战，有翻盘空间。`
            : '成绩一般：检查洗脑度、目标市场对口度与宣传投放，或考虑返工/换市场。';
  void firstWeek;
  return { hook, quality, commercial, mediaScore, userScore, fits, bestMarket, tag, verdict };
}
