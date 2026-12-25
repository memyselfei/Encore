/* 现场专辑：必须在真实巡演/演唱会中选定录制场，等该场演完后从录制场的逐场记录制作
 * 曲目来自艺人已发行曲目 + 1–2 首现场首唱新歌；质量受当晚评分、上座率、演唱姿态（真唱/半开麦/假唱）与舞台事故影响
 */
import type { GameState, GenreId, Project, Tour, TourShowLog, Track } from './types';
import { clamp, type Rng } from './rng';
import { dollarScale, rollTrackDuration } from './eras';
import { news } from './releases';
import { THEMES, THEME_MAP, STUDIO_TIERS } from './content';
import { hasTrait } from './artists';
import { genSongTitle, type NameLang } from './names';
import { randomCover } from './avatar';
import { GENRE_MAP } from './genres';
import { ensureVocalCondition } from './vocal';

export function liveAlbumEligible(s: GameState, tour: Tour): { ok: boolean; reason?: string; log?: TourShowLog } {
  if (tour.liveAlbumProjectId) return { ok: false, reason: '这轮巡演已经制作过现场专辑（每轮巡演一次）' };
  if (tour.status === 'cancelled' && !(tour.showLogs ?? []).length) return { ok: false, reason: '巡演已取消且没有现场记录' };
  if (!tour.recorded || tour.recordedShowIndex == null) return { ok: false, reason: '这轮巡演还没有选定录制场——先在巡演实时操盘里选定要录制的场次' };
  const log = (tour.showLogs ?? []).find((g) => g.dateIndex === tour.recordedShowIndex);
  if (!log) return { ok: false, reason: '选定的录制场还没演出（需等该场演完并保留现场记录），先推进到那一天' };
  const artist = s.artists.find((a) => a.id === tour.artistId);
  if (!artist) return { ok: false, reason: '艺人已不在公司' };
  if (artist.contract.type === 'management') return { ok: false, reason: '经纪约艺人没有唱片发行权，无法制作并发行现场专辑' };
  return { ok: true, log };
}

export function liveAlbumCost(s: GameState, tour: Tour): number {
  const year = s.date.year;
  const prod = clamp(tour.productionLevel ?? 5, 1, 10);
  return Math.round((25000 + prod * 1800) * dollarScale(year) / 100) * 100;
}

/** 从巡演录制场制作一张已完成的现场专辑企划（随后可正常筹备发行） */
export function createLiveAlbumProject(s: GameState, rng: Rng, tourId: string, opts: { title?: string } = {}): { ok: boolean; error?: string; project?: Project; cost?: number } {
  const tour = s.tours.find((t) => t.id === tourId);
  if (!tour) return { ok: false, error: '找不到这轮巡演' };
  const el = liveAlbumEligible(s, tour);
  if (!el.ok || !el.log) return { ok: false, error: el.reason };
  const log = el.log;
  const artist = s.artists.find((a) => a.id === tour.artistId)!;
  const year = s.date.year;
  const cost = liveAlbumCost(s, tour);
  if (s.label.cash < cost) return { ok: false, error: `现金不足：现场专辑的现场收音/混音母带与制作需要 $${cost.toLocaleString()}` };
  s.label.cash -= cost; s.label.totalCosts += cost;

  const venue = log.venue ?? tour.venues?.[log.dateIndex] ?? '演唱会现场';
  const vocalCond = ensureVocalCondition(artist);
  const vocalPerf = log.vocalMode === 'live' ? (vocalCond >= 75 ? 2 : vocalCond >= 55 ? 0 : vocalCond >= 35 ? -5 : -10) : log.vocalMode === 'half' && vocalCond < 40 ? -2 : 0;
  const perfMod = clamp(
    (log.rating - 72) * 0.32
    + (log.vocalMode === 'live' ? 4 : log.vocalMode === 'half' ? -1 : -7)
    + vocalPerf
    + (log.incident ? -4 : 0)
    + clamp((log.capacityFill - 0.8) * 12, -3, 3)
    + (hasTrait(artist, 'bandsoul') ? 1.5 : 0) + (hasTrait(artist, 'perfectionist') ? 1 : 0),
    -20, 14,
  );
  const vocalLabel = log.vocalMode === 'live' ? (vocalCond < 40 ? '全开麦真唱（倒嗓硬唱）' : '全开麦真唱') : log.vocalMode === 'half' ? '半开麦' : '假唱争议';
  const incidentLabel = log.incident === 'lipsync_caught' ? ' · ⚠️ 假唱被抓' : log.incident === 'half_exposed' ? ' · ⚠️ 半开麦穿帮' : log.incident === 'slack_viral' ? ' · ⚠️ 划水视频疯传' : '';

  // 1) 曲目池：艺人已发行作品（优先热门/高质曲目）+ 现场首唱新歌 1–2 首
  const releasedPool: { title: string; quality: number; hook: number; genre: GenreId; durationSec: number }[] = [];
  for (const p of s.projects) {
    if (p.artistId !== artist.id) continue;
    const launchedRel = s.releases.find((r) => r.projectId === p.id && r.launched && !r.editionType);
    if (!launchedRel) continue;
    for (const t of p.tracks) {
      const singleRel = s.releases.find((r) => r.kind === 'single' && r.projectId === p.id && r.trackIds[0] === t.id);
      const bonus = singleRel?.peakSingle && singleRel.peakSingle <= 10 ? 6 : singleRel?.peakSingle && singleRel.peakSingle <= 40 ? 3 : 0;
      releasedPool.push({ title: t.title, quality: t.quality + bonus, hook: t.hook + bonus, genre: t.genre ?? p.genre, durationSec: t.durationSec });
    }
  }
  releasedPool.sort((a, b) => (b.hook * 0.5 + b.quality * 0.5) - (a.hook * 0.5 + a.quality * 0.5));
  const wantTracks = parseInt(String(clamp(9 + Math.floor((tour.totalDates ?? 10) / 8), 8, 12)), 10);
  // 曲目池：优先收录已发行旧作（最多 wantTracks-2 首），再补 2 首左右现场首唱新歌；若旧作太少则用更多现场新歌补足整场长度
  const pickCount = Math.min(releasedPool.length, Math.max(0, wantTracks - 2));
  const pickReleased = releasedPool.slice(0, pickCount).map((x) => ({ ...x, isNew: false }));
  const newCount = Math.max(1, Math.min(6, wantTracks - pickReleased.length));
  const lang: NameLang = /[\u4e00-\u9fff]/.test(artist.name) || /[\u4e00-\u9fff]/.test(s.label.name) ? 'zh' : 'en';
  const usedTitles = new Set<string>([...s.releases.map((r) => r.title), ...s.projects.flatMap((p) => p.tracks.map((t) => t.title)), ...pickReleased.map((x) => x.title)]);
  const newTracks: { title: string; quality: number; hook: number; genre: GenreId; durationSec: number; isNew: boolean }[] = [];
  const freshGenres = [artist.genre, ...(artist.secondaryGenre ? [artist.secondaryGenre] : [])];
  for (let i = 0; i < newCount; i++) {
    const g = rng.pick(freshGenres);
    const baseQ = clamp(46 + (artist.stats.vocal + artist.stats.stage + artist.stats.charm + artist.stats.writing) / 8 + (artist.creativity - 50) * 0.08 + perfMod + rng.range(-4, 5), 24, 96);
    const baseH = clamp(42 + (artist.stats.charm * 0.5 + artist.stats.vocal * 0.3 + artist.stats.stage * 0.2) / 2 + (artist.creativity - 50) * 0.08 + perfMod * 0.6 + rng.range(-5, 5), 22, 96);
    newTracks.push({ title: genSongTitle(rng, { used: usedTitles, lang, genre: g }), quality: Math.round(baseQ), hook: Math.round(baseH), genre: g, durationSec: rollTrackDuration(rng, year, g), isNew: true });
    usedTitles.add(newTracks[newTracks.length - 1].title);
  }
  const setlist = [...pickReleased, ...newTracks];
  setlist.sort((a, b) => (b.hook - a.hook));
  // 打乱一点顺序但保持标题曲/新歌分布自然：用确定性 rng 洗牌后把新歌放中后段
  const shuffled = rng.shuffle(setlist);
  const ordered = [...shuffled.filter((x) => !x.isNew), ...shuffled.filter((x) => x.isNew)];

  const tracks: Track[] = ordered.map((x, i) => {
    const q = Math.round(clamp(x.quality + perfMod * 0.8 + rng.range(-3, 3) + (log.vocalMode === 'live' ? 1 : 0), 18, 98));
    const h = Math.round(clamp(x.hook + perfMod * 0.55 + rng.range(-2, 3) + clamp((log.capacityFill - 0.7) * 4, -1, 3), 18, 98));
    const sparkTier = perfMod >= 6 ? 2 : perfMod >= 1 ? 1 : perfMod <= -8 ? -1 : 0;
    const spark = perfMod >= 6 ? '现场神级发挥' : perfMod >= 1 ? '现场火花' : perfMod <= -8 ? '现场翻车' : '现场稳定';
    const sparkNote = perfMod >= 6 ? `那一晚状态爆棚：${venue}全场沸腾，演唱比录音室版本更有生命力。`
      : perfMod <= -8 ? `那一晚状态不佳${incidentLabel}，现场收音也救不回多少。`
        : `${venue}现场录音（${vocalLabel}${incidentLabel}）。`;
    return {
      id: `tk${s.seq++}`, title: x.title, trackNo: i + 1, quality: q, hook: h,
      durationSec: x.durationSec + rng.int(15, 55),
      note: `${x.isNew ? '现场首唱新歌 · ' : ''}${venue} · 当晚评分 ${log.rating} · 上座 ${(log.capacityFill * 100).toFixed(0)}% · ${vocalLabel}${incidentLabel}。`,
      genre: x.genre, producerId: '', producerName: '现场录音',
      spark, sparkTier, sparkNote, addedAbsWeek: s.date.absWeek,
    };
  });

  const theme = THEMES.find((t) => t.name === '公路')?.name ?? THEMES[0].name;
  const title = opts.title?.trim() || `${artist.name} Live at ${venue}`;
  const cohesion = clamp(Math.round(70 + perfMod * 0.7 + clamp((tour.productionLevel ?? 5), 1, 10) * 1.4 + rng.range(-4, 4)), 35, 96);
  const project: Project = {
    id: `pr${s.seq++}`, artistId: artist.id, title, type: 'album', variant: 'live', genre: artist.genre, theme,
    cover: randomCover(rng), status: 'finished', createdAbsWeek: s.date.absWeek, createdYear: year,
    weeksTotal: 1, weeksLeft: 0, progress: 100,
    producerId: s.producers[0]?.id ?? '', studioTier: 1, ghostWriter: false, approach: 'standard', explicitPlan: 'clean',
    cohesion, funnel: 0, weeklyCost: 0, totalCost: cost, energyDrain: 0,
    notes: [{
      absWeek: s.date.absWeek, year, week: s.date.week,
      text: `🎤 现场专辑《${title}》制作完成：从巡演「${tour.name}」第 ${log.dateIndex + 1} 场（${venue}）现场录音整理而来。当晚评分 ${log.rating}、上座 ${(log.capacityFill * 100).toFixed(0)}%、姿态「${vocalLabel}」${incidentLabel}；共收录 ${tracks.length} 首（含 ${newTracks.length} 首现场首唱新歌），整体性 ${cohesion}。现场母带/混音制作费 $${cost.toLocaleString()}。`,
    }],
    trackCount: tracks.length, tracks, mastered: false, preHype: clamp(Math.round(4 + (log.rating - 60) / 18), 0, 32),
    autoRelease: false, preSinglesReleased: 0, tempoLabel: '', moodLabel: '',
    sourceTourId: tour.id, recordedShowIndex: log.dateIndex, venue,
  };
  s.projects.push(project);
  tour.liveAlbumProjectId = project.id;
  news(s, `🎤 ${artist.name} 现场专辑《${title}》制作完成`, 'good', `来自巡演「${tour.name}」${venue} 录制场（当晚评分 ${log.rating}、${vocalLabel}${incidentLabel}）：共 ${tracks.length} 首曲目（含 ${newTracks.length} 首现场首唱新歌）。可前往「制作企划 / 发行与打单」筹备发行。`, 'player', '🎤');
  return { ok: true, project, cost };
}

export function liveAlbumSummaryLabel(project: Project): string {
  return `${project.venue ?? '现场'} · 现场专辑`;
}

void GENRE_MAP; void STUDIO_TIERS; void THEME_MAP;
