/* r70：流媒体发现相关玩家操作（编辑歌单投稿 / Discovery Mode 开关）。
 * 纯规则在 streaming.ts；这里负责读写 GameState、生成新闻与返回操作结果。 */
import type { EditorialTier, GameState } from './types';
import { clamp, type Rng } from './rng';
import { findArtistById, findReleaseById, news } from './releases';
import { genreFit } from './genres';
import {
  DISCOVERY_MODE_FROM_YEAR, editorialPitchBlocker, editorialPitchScore, editorialStrength, editorialPlaylistFor,
  rollEditorialPitch, releaseSongStats, type PitchInputs,
} from './streaming';

export interface PitchOutcome {
  ok: boolean;
  error?: string;
  message?: string;
  tier?: EditorialTier;
  playlist?: string;
  score?: number;
}

export function pitchReleaseEditorial(d: GameState, rng: Rng, releaseId: string): PitchOutcome {
  const rel = findReleaseById(d, releaseId);
  if (!rel) return { ok: false, error: '找不到作品' };
  const year = d.date.year;
  const abs = d.date.absWeek;
  const block = editorialPitchBlocker(rel, year, abs);
  if (block) return { ok: false, error: block };
  const artist = findArtistById(d, rel.artistId);
  if (!artist) return { ok: false, error: '找不到艺人' };
  const proj = d.projects.find((p) => p.id === rel.projectId);
  const stats = releaseSongStats(proj, rel);
  if (!stats) return { ok: false, error: '缺少曲目质量数据，无法进行编辑歌单投稿评估' };
  const priorHits = d.releases.filter((r) => r.artistId === rel.artistId && r.id !== rel.id && r.discovery?.tier && r.discovery.tier !== 'none').length;
  const diehardRatio = clamp((artist.diehardFans ?? 0) / Math.max(1, artist.fans ?? 1), 0.03, 0.95);
  const inputs: PitchInputs = {
    year, quality: stats.quality, hook: stats.hook, genreFit: genreFit(rel.genre, year),
    fame: artist.fame ?? 50, buzz: artist.buzz ?? 20, fans: artist.fans ?? 0, diehardRatio,
    playlistDeal: d.channelDeals?.platform === 'playlist', priorEditorialHits: priorHits,
  };
  const score = editorialPitchScore(inputs);
  const tier = rollEditorialPitch(score, inputs.fame, rng);
  const strength = editorialStrength(score);
  const playlist = editorialPlaylistFor(tier, rel.genre);
  const disc = rel.discovery ?? (rel.discovery = {});
  disc.pitchedAbsWeek = abs;
  disc.pitchEarly = true;
  disc.pitchScore = score;
  disc.tier = tier;
  disc.strength = strength;
  disc.playlist = playlist || undefined;

  if (tier === 'flagship') {
    rel.heat = clamp(rel.heat + 8, 0, 100);
    artist.buzz = clamp((artist.buzz ?? 20) + 4, 0, 100);
    artist.fandomRep = clamp((artist.fandomRep ?? 55) + 0.6, 0, 100);
    const firstWeek = Math.round(0.26 * strength * 100);
    news(d, `🔥 ${artist.name}《${rel.title}》入选 Today's Top Hits 级旗舰歌单！`, 'good',
      `编辑歌单投稿命中大奖（评估分 ${score}）：《${rel.title}》被放进全球旗舰热单歌单（${disc.playlist}），发行首周起流媒体最高约 +${firstWeek}%、持续约 10 周。热度 +8、话题与粉圈口碑小涨。`,
      'player', '🔥');
    return { ok: true, tier, playlist, score, message: `🔥 入选 ${disc.playlist}！首周流媒体约 +${firstWeek}%（持续约 10 周）` };
  }
  if (tier === 'new_music_friday') {
    rel.heat = clamp(rel.heat + 5, 0, 100);
    artist.buzz = clamp((artist.buzz ?? 20) + 2, 0, 100);
    artist.fandomRep = clamp((artist.fandomRep ?? 55) + 0.3, 0, 100);
    const firstWeek = Math.round(0.30 * strength * 100);
    news(d, `🌟 ${artist.name}《${rel.title}》入选 New Music Friday 新歌速递`, 'good',
      `编辑歌单投稿命中（评估分 ${score}）：《${rel.title}》进入 ${disc.playlist}，发行首周流媒体约 +${firstWeek}%、4 周内衰减；新歌曝光正当时。热度 +5。`,
      'player', '🌟');
    return { ok: true, tier, playlist, score, message: `🌟 入选 ${disc.playlist}！首周流媒体约 +${firstWeek}%（4 周速降）` };
  }
  if (tier === 'genre') {
    rel.heat = clamp(rel.heat + 3, 0, 100);
    artist.buzz = clamp((artist.buzz ?? 20) + 1, 0, 100);
    const firstWeek = Math.round(0.16 * strength * 100);
    news(d, `🎯 ${artist.name}《${rel.title}》入选流派旗舰歌单`, 'good',
      `编辑歌单投稿命中（评估分 ${score}）：《${rel.title}》进入 ${disc.playlist}，对口乐迷集中，发行首周流媒体约 +${firstWeek}%、约 6 周。热度 +3。`,
      'player', '🎯');
    return { ok: true, tier, playlist, score, message: `🎯 入选 ${disc.playlist}！首周流媒体约 +${firstWeek}%（约 6 周）` };
  }
  if (tier === 'mood') {
    rel.heat = clamp(rel.heat + 1, 0, 100);
    const firstWeek = Math.round(0.08 * strength * 100);
    news(d, `🌙 ${artist.name}《${rel.title}》入选场景 / 心情歌单`, 'good',
      `编辑歌单投稿命中（评估分 ${score}）：《${rel.title}》进入 ${disc.playlist}，首周流媒体约 +${firstWeek}%、约 8 周平稳长尾。热度 +1。`,
      'player', '🌙');
    return { ok: true, tier, playlist, score, message: `🌙 入选 ${disc.playlist}！首周流媒体约 +${firstWeek}%（约 8 周）` };
  }
  news(d, `🎧 ${artist.name}《${rel.title}》编辑歌单投稿未入选`, 'info',
    `投稿已评估（综合分 ${score}），这次没有进入编辑歌单。按时投稿已锁定关注者 Release Radar；只要收藏率够高，第 2 周起仍可能被 Discover Weekly 等算法推荐捡起。`,
    'player', '🎧');
  return { ok: true, tier: 'none', score, message: `未入选编辑歌单（评估分 ${score}）；已锁定 Release Radar 关注者推荐` };
}

export interface DiscoveryModeOutcome {
  ok: boolean;
  error?: string;
  message?: string;
  enabled?: boolean;
}

export function toggleDiscoveryMode(d: GameState, releaseId: string, on?: boolean): DiscoveryModeOutcome {
  const rel = findReleaseById(d, releaseId);
  if (!rel) return { ok: false, error: '找不到作品' };
  const year = d.date.year;
  if (year < DISCOVERY_MODE_FROM_YEAR) {
    return { ok: false, error: `Discovery Mode 要到 ${DISCOVERY_MODE_FROM_YEAR} 年才上线（2021 年起：接受 30% 佣金换取 Radio/Autoplay/Mixes 算法加权）` };
  }
  if (rel.compilation || rel.category === 'dvd' || rel.editionType) return { ok: false, error: '精选集 / 合辑 / 影像作品 / 特别版本不走 Discovery Mode' };
  if (!rel.streaming) return { ok: false, error: '未开启流媒体发行，无法使用 Discovery Mode' };
  if (!rel.launched) return { ok: false, error: '作品上线后才能开启 Discovery Mode' };
  if (rel.soldCatalog) return { ok: false, error: '曲库已出售，无法操作' };
  if ((rel.discovery?.editorialBanUntilAbsWeek ?? 0) > d.date.absWeek) return { ok: false, error: '人工刷流处罚期间无法开启 Discovery Mode' };
  const disc = rel.discovery ?? (rel.discovery = {});
  const want = on ?? !disc.discoveryMode;
  if (disc.discoveryMode === want) return { ok: true, enabled: want, message: `Discovery Mode 已处于${want ? '开启' : '关闭'}状态` };
  disc.discoveryMode = want;
  if (want) disc.discoveryModeOnAbsWeek = d.date.absWeek;
  else delete disc.discoveryModeOnAbsWeek;
  const artist = findArtistById(d, rel.artistId);
  if (want && artist) {
    news(d, `🎧 ${artist.name}《${rel.title}》开启 Discovery Mode`, 'info',
      `接受 30% 佣金换取 Spotify 式算法推荐加权：Radio / Autoplay / Mixes 推荐语境播放预计增加 5%–12%，平台仅对推荐语境产生的录音版税抽 30% 佣金（无预付费用）。`,
      'player', '🎧');
  }
  return {
    ok: true, enabled: want,
    message: want ? 'Discovery Mode 已开启：推荐语境播放 +5%–12%，平台对推荐语境录音版税抽 30% 佣金' : 'Discovery Mode 已关闭：不再支付 30% 推荐佣金，算法推荐增量随之取消',
  };
}
