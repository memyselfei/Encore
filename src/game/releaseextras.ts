/* 作品系统扩展：
 * - MV 分档位（0 无 / 1 DIY / 2 标准 / 3 高预算 / 4 顶级大片）+ 风格
 * - 歌词版先导（吊胃口期待值）→ 正式 MV 压后（期待值兑现或反噬）→ 现场接棒（巡演加热）
 * - Remaster 重制版（音质修复/再版/重评）与 纪念版（弃曲 + 混音）全部并入原版版本谱系
 * - 混音专辑（独立品类，进专辑榜）
 * - 影像作品：巡演现场 DVD（必须由真实巡演的选定录制场衍生，质量看那一晚的逐场记录 + 影像档位 + 附加内容）与独立影像作品（MV 合集 / 纪录片）
 */
import type { BonusTrack, CoverArt, GameState, MvPlan, Release, Track, TrackMv } from './types';
import { MV_TIERS, MV_STYLES, mvTierDef } from './mvdata';
import { mvBlocker, clampMvTier, streamingAvailable, normalizeExplicitLevel } from './mediaera';
export { MV_TIERS, MV_STYLES, mvTierDef };
import { clamp, type Rng } from './rng';
import { dollarScale, formatPrice, refsFor } from './eras';
import { effectiveStats } from './conditions';
import { findArtistById, findProjectById, news, baseRelease, type ReleaseConfig } from './releases';


export interface DvdTierDef { tier: number; name: string; costBase: number; qualityBonus: number; desc: string; }
export const DVD_TIERS: DvdTierDef[] = [
  { tier: 1, name: '基础多机位', costBase: 12000, qualityBonus: 4, desc: '固定机位 + 后期剪辑：粉丝向，画面朴素。' },
  { tier: 2, name: '专业院线级', costBase: 42000, qualityBonus: 9, desc: '十余机位 + 环绕混音 + 调色：主流演唱会 DVD 规格。' },
  { tier: 3, name: '电影级大制作', costBase: 120000, qualityBonus: 14, desc: '电影摄影机、航拍、杜比全景声与导演剪辑：收藏级现场影像。' },
];
export const DVD_EXTRAS: { id: string; name: string; bonus: number; costBase: number }[] = [
  { id: 'backstage', name: '幕后纪录片', bonus: 4, costBase: 3500 },
  { id: 'commentary', name: '评论音轨', bonus: 2, costBase: 1500 },
  { id: 'bonusTracks', name: '追加未公开现场曲目', bonus: 3, costBase: 2500 },
  { id: 'photobook', name: '写真册/收藏礼盒', bonus: 2, costBase: 4500 },
];

function randCover(rng: Rng): CoverArt {
  return { palette: rng.int(0, 15), pattern: rng.int(0, 11), font: rng.int(0, 3), shape: rng.int(0, 3) };
}

/** 某档位 MV 的基础点击量（首周估算）。r1026：2013 前没有视频流媒体，点击只按电视/影院放映曝光给小量级代理值。 */
function mvBaseViews(year: number, fame: number, hook: number, tier: number): number {
  const refs = refsFor(year);
  const tierMult = tier <= 0 ? 0 : tier === 1 ? 0.35 : tier === 2 ? 1.0 : tier === 3 ? 2.6 : 6.2;
  const fameF = Math.pow(clamp(fame, 3, 100) / 55, 1.15);
  const hookF = 0.5 + clamp(hook, 0, 100) / 150;
  if (year < 2013) {
    const tvBase = Math.max(4000, 12000 * fameF);
    return Math.round(tvBase * hookF * tierMult);
  }
  const eraBase = Math.max(250000, refs.streamsRaw * 1e6 * 0.26);
  return Math.round(eraBase * fameF * hookF * tierMult);
}

/* ------------------------------- 歌词版先导 ------------------------------- */

export function releaseLyricVideo(d: GameState, rng: Rng, releaseId: string, lyricTier: number): { ok: boolean; error?: string; message?: string } {
  const rel = d.releases.find((r) => r.id === releaseId);
  if (!rel || rel.kind !== 'single') return { ok: false, error: '只有单曲可以发行歌词版先导 MV' };
  if (!rel.launched) return { ok: false, error: '作品尚未正式发行' };
  const lyricBlock = mvBlocker(d.date.year, 'lyric');
  if (lyricBlock) return { ok: false, error: lyricBlock };
  const plan: MvPlan = rel.mvPlan ?? (rel.mvPlan = {});
  if (plan.lyricReleased) return { ok: false, error: '这首单曲已经发过歌词版先导' };
  if (plan.officialReleased) return { ok: false, error: '正式 MV 已经上线，不能再发歌词版先导' };
  const age = d.date.absWeek - rel.releaseAbsWeek;
  if (age > 10) return { ok: false, error: '发行超过 10 周，歌词版先导已经错过时机' };
  const artist = findArtistById(d, rel.artistId);
  if (!artist) return { ok: false, error: '找不到艺人' };
  const tier = clampMvTier(d.date.year, lyricTier) ?? clampMvTier(d.date.year, 1) ?? 1;
  const scale = dollarScale(d.date.year);
  const cost = Math.round((2000 + tier * 2000) * scale);
  if (d.label.cash < cost) return { ok: false, error: `现金不足：歌词版先导需要 $${cost.toLocaleString()}` };
  const proj = findProjectById(d, rel.projectId);
  const track = proj?.tracks.find((t) => t.id === rel.trackIds[0]);
  const hook = track?.hook ?? 62;
  const quality = clamp(38 + tier * 9 + hook * 0.32 + (artist.fame - 40) * 0.08 + rng.range(-6, 6), 20, 96);
  d.label.cash -= cost; d.label.totalCosts += cost; rel.totalCost += cost;
  plan.lyricReleased = true; plan.lyricAbsWeek = d.date.absWeek; plan.lyricTier = tier; plan.lyricQuality = Math.round(quality);
  plan.hype = Math.round(clamp(18 + tier * 9 + (quality - 45) * 0.45 + (artist.buzz ?? 25) * 0.12, 10, 78));
  plan.lyricViews = Math.round(mvBaseViews(d.date.year, artist.fame, hook, tier) * 0.55);
  (rel.mvList ??= []).push({
    id: `mv${d.seq++}`, trackId: rel.trackIds[0], trackTitle: rel.title, style: '歌词版先导', tier, quality: Math.round(quality),
    cost, views: plan.lyricViews, absWeek: d.date.absWeek, year: d.date.year, week: d.date.week, isLyric: true,
    note: `歌词版先导（${tier} 档）· 期待值 ${plan.hype}/100`,
  });
  plan.budgetSpent = (plan.budgetSpent ?? 0) + cost;
  if (streamingAvailable(d.date.year)) rel.totalVideoStreams = (rel.totalVideoStreams ?? 0) + plan.lyricViews;
  rel.heat = clamp(rel.heat + 2.5 + tier, 0, 100);
  rel.salesBoost = { weeksLeft: 2, mult: 1 + (plan.hype ?? 0) / 260, label: '歌词版先导：吊胃口' };
  rel.viralBoost = { weeksLeft: 2, streamMult: 1.05 + tier * 0.025, heatBoost: 0.9, label: '歌词版先导热播' };
  news(d, `🪩 ${artist.name}《${rel.title}》先导歌词版 MV 上线`, 'info', `低成本（$${cost.toLocaleString()}）的歌词版 MV 率先放出吊胃口：期待值升到 ${plan.hype}，接下来 2 周销量/流媒体小幅预热。若 2 周后再压上正式 MV，期待值将集中兑现；唱功或状态不行则可能反噬。`, 'player', '🪩');
  return { ok: true, message: `歌词版先导已上线：期待值 ${plan.hype}/100，点击约 ${plan.lyricViews.toLocaleString()}。` };
}

/* ------------------------------- 正式 MV（压后兑现 / 反噬） ------------------------------- */

export function releaseOfficialMv(d: GameState, rng: Rng, releaseId: string, mvTier: number, style?: string): { ok: boolean; error?: string; message?: string } {
  const rel = d.releases.find((r) => r.id === releaseId);
  if (!rel || rel.kind !== 'single') return { ok: false, error: '只有单曲可以发行正式 MV' };
  if (!rel.launched) return { ok: false, error: '作品尚未正式发行' };
  const officialBlock = mvBlocker(d.date.year, 'official');
  if (officialBlock) return { ok: false, error: officialBlock };
  const plan: MvPlan = rel.mvPlan ?? (rel.mvPlan = {});
  if (plan.officialReleased || (rel.mvList ?? []).some((m) => !m.isLyric)) return { ok: false, error: '正式 MV 已经上线过（重拍 MV 请用「Maxi Remix / 返工」）' };
  const tier = (clampMvTier(d.date.year, mvTier) ?? 1) as 1 | 2 | 3 | 4;
  const td = mvTierDef(tier);
  const artist = findArtistById(d, rel.artistId);
  if (!artist) return { ok: false, error: '找不到艺人' };
  const scale = dollarScale(d.date.year);
  const cost = Math.round(td.costBase * scale);
  if (d.label.cash < cost) return { ok: false, error: `现金不足：${td.name} 需要 $${cost.toLocaleString()}` };
  const st = effectiveStats(artist);
  const proj = findProjectById(d, rel.projectId);
  const track = proj?.tracks.find((t) => t.id === rel.trackIds[0]);
  const hook = track?.hook ?? 62;
  const styleName = style && MV_STYLES.includes(style) ? style : MV_STYLES[rng.int(0, MV_STYLES.length - 1)];
  const quality = clamp(30 + tier * 9 + hook * 0.24 + st.stage * 0.08 + st.vocal * 0.08 + rng.range(-6, 6), 20, 98);
  d.label.cash -= cost; d.label.totalCosts += cost; rel.totalCost += cost;
  plan.budgetSpent = (plan.budgetSpent ?? 0) + cost;

  const hadLyric = !!plan.lyricReleased;
  const lyricGap = hadLyric ? d.date.absWeek - (plan.lyricAbsWeek ?? d.date.absWeek) : 0;
  let hypeResult: 'paid' | 'backlash' | null = null;
  let paidMult = 1;
  let note = '';
  if (hadLyric && (plan.hype ?? 0) >= 30 && lyricGap >= 2) {
    // 期待值兑现判定：艺人唱功/状态/现场姿态决定是否翻车
    const weakVocal = st.vocal < 42 || artist.energy < 28 || (artist.conditions ?? []).some((c) => c.id === 'vocal_damage' && c.severity >= 2);
    const touringTour = d.tours.find((t) => t.artistId === artist.id && (t.status === 'active' || t.status === 'rehearsal'));
    const faking = touringTour && (touringTour.vocalMode === 'lipsync' || touringTour.vocalMode === 'slack');
    if (weakVocal || faking) {
      hypeResult = 'backlash';
      note = faking ? 'MV 里敷衍对口型被扒出和巡演假唱/划水对上号' : '唱功或状态撑不起期待，评论区一片“就这？”';
      const hype = plan.hype ?? 40;
      artist.publicRep = clamp((artist.publicRep ?? 55) - 2.6, 0, 100);
      rel.heat = clamp(rel.heat - 4, 0, 100);
      rel.salesBoost = { weeksLeft: 3, mult: 0.94, label: 'MV 期待反噬' };
      plan.views = (plan.views ?? 0) + Math.round(mvBaseViews(d.date.year, artist.fame, hook, tier) * 0.35);
      plan.hype = Math.round(hype * 0.35);
      news(d, `😬 ${artist.name}《${rel.title}》正式 MV 口碑反噬`, 'bad', `歌词版先导把期待值拉到 ${hype}，2 周后压上的「${styleName}」正式 MV（${td.name}，花费 $${cost.toLocaleString()}）却${note}：公众口碑 -2.6，热度 -4，接下来 3 周销量小幅受挫（×0.94）。`, 'player', '😬');
    } else {
      hypeResult = 'paid';
      paidMult = 1 + clamp((plan.hype ?? 40) / 220, 0, 0.42);
      note = `等待 ${lyricGap} 周的期待值集中兑现（×${paidMult.toFixed(2)}），「${styleName}」正式 MV 引爆全网`;
      news(d, `🎬 ${artist.name}《${rel.title}》正式 MV 压后登场，期待值兑现！`, 'good', `先导歌词版吊足胃口 ${lyricGap} 周后，「${styleName}」正式 MV（${td.name}，花费 $${cost.toLocaleString()}）终于上线：播放与话题远超常规发行（×${paidMult.toFixed(2)}），歌迷直呼“等得值”。`, 'player', '🎬');
      plan.hype = Math.round((plan.hype ?? 40) * 0.25);
    }
  } else {
    if (hadLyric && lyricGap < 2) note = '歌词版与正式 MV 间隔不足 2 周，期待值尚未发酵';
    else note = `「${styleName}」正式 MV 上线`;
    news(d, `🎬 ${artist.name}《${rel.title}》正式 MV 上线`, 'info', `${td.name}（$${cost.toLocaleString()}，${styleName}）正式上线，${hadLyric ? '歌词版先导积累的期待值有限' : '未走歌词版先导路线'}：热度与流媒体获得常规拉升。`, 'player', '🎬');
  }
  plan.officialReleased = true; plan.officialAbsWeek = d.date.absWeek; plan.officialTier = tier; plan.style = styleName; plan.officialQuality = Math.round(quality);
  plan.hypePaidOff = hypeResult;
  const views = Math.round(mvBaseViews(d.date.year, artist.fame, hook, tier) * paidMult * (0.85 + quality / 300));
  plan.views = (plan.views ?? 0) + views;
  (rel.mvList ??= []).filter((m) => m.lead).forEach((m) => { m.lead = false; });
  (rel.mvList ??= []).push({
    id: `mv${d.seq++}`, trackId: rel.trackIds[0], trackTitle: rel.title, style: styleName, tier, quality: Math.round(quality),
    cost, views, absWeek: d.date.absWeek, year: d.date.year, week: d.date.week, lead: true,
    note: hypeResult === 'paid' ? '先导歌词版期待值兑现，MV 引爆全网' : hypeResult === 'backlash' ? '期待值反噬：口碑受挫' : '正式 MV 上线',
  });
  if (streamingAvailable(d.date.year)) rel.totalVideoStreams = (rel.totalVideoStreams ?? 0) + views;
  rel.heat = clamp(rel.heat + (hypeResult === 'backlash' ? 0 : 1.5 + tier * 1.4 * paidMult), 0, 100);
  if (hypeResult !== 'backlash') {
    const wk = 3 + Math.min(3, tier);
    rel.viralBoost = { weeksLeft: wk, streamMult: 1.03 + tier * 0.065 * paidMult, heatBoost: tier * 0.8 * paidMult, label: '正式 MV 热播' };
    rel.salesBoost = { weeksLeft: 3, mult: 1.04 + tier * 0.028 * paidMult, label: 'MV 带动' };
  }
  rel.campaign.levels.mv = Math.max(rel.campaign.levels.mv ?? 0, Math.min(3, tier)) as 0 | 1 | 2 | 3;
  return { ok: true, message: `正式 MV 已上线（${td.name} · ${styleName} · 质量 ${Math.round(quality)}），新增点击约 ${views.toLocaleString()}。${note ? note + '。' : ''}` };
}

/* ------------------------------- 通用曲目 MV（专辑曲目预拍 / 发行后补拍） ------------------------------- */

/** 预拍 MV 计划的总制作费（发行向导里结算；实际 MV 在发行当周上线） */
export function plannedMvTotalCost(planned: { tier: number }[], year: number): number {
  const scale = dollarScale(year);
  return planned.reduce((t, p) => t + Math.round(mvTierDef(p.tier).costBase * scale), 0);
}

/** 内部：为某曲目生成一支 MV（扣费由调用方处理） */
function addTrackMv(d: GameState, rng: Rng, rel: Release, artist: ReturnType<typeof findArtistById> & object, track: Track, tierRaw: number, styleRaw: string | undefined, cost: number, label: string): TrackMv {
  const tier = clamp(Math.round(tierRaw), 1, 4) as 1 | 2 | 3 | 4;
  const td = mvTierDef(tier);
  const styleName = styleRaw && MV_STYLES.includes(styleRaw) ? styleRaw : MV_STYLES[rng.int(0, MV_STYLES.length - 1)];
  const st = effectiveStats(artist);
  const quality = clamp(30 + tier * 9 + track.hook * 0.24 + st.stage * 0.08 + st.vocal * 0.08 + rng.range(-6, 6) + (rel.launched ? 0 : 2), 20, 98);
  const views = Math.round(mvBaseViews(d.date.year, artist.fame, track.hook, tier) * (0.85 + quality / 300));
  const entry: TrackMv = {
    id: `mv${d.seq++}`, trackId: track.id, trackTitle: track.title, style: styleName, tier, quality: Math.round(quality), cost, views,
    absWeek: d.date.absWeek, year: d.date.year, week: d.date.week, lead: false,
    note: `${label}：${td.name} · ${styleName}`,
  };
  (rel.mvList ??= []).push(entry);
  if (streamingAvailable(d.date.year)) rel.totalVideoStreams = (rel.totalVideoStreams ?? 0) + views;
  rel.heat = clamp((rel.heat ?? 20) + 1.5 + tier * 1.3, 0, 100);
  const wk = 3 + Math.min(3, tier);
  rel.viralBoost = { weeksLeft: wk, streamMult: 1.03 + tier * 0.06, heatBoost: tier * 0.75, label: `${label}：${styleName}` };
  rel.salesBoost = { weeksLeft: 3, mult: 1.035 + tier * 0.026, label: 'MV 带动' };
  rel.campaign.levels.mv = Math.max(rel.campaign.levels.mv ?? 0, Math.min(3, tier)) as 0 | 1 | 2 | 3;
  return entry;
}

/** 发行时结算预拍 MV（费用已在发行向导里支付）：在发行当周上线并立即带动热度与首周销量 */
export function applyPlannedMvsOnLaunch(d: GameState, rng: Rng, rel: Release): void {
  if (!rel.plannedMvs?.length || rel.category === 'dvd') return;
  const artist = findArtistById(d, rel.artistId);
  const proj = findProjectById(d, rel.projectId);
  if (!artist || !proj) return;
  const lines: string[] = [];
  for (const pm of rel.plannedMvs) {
    const track = proj.tracks.find((t) => t.id === pm.trackId);
    if (!track) continue;
    if ((rel.mvList ?? []).some((m) => m.trackId === pm.trackId && !m.isLyric)) continue;
    // r57：同一企划下其他作品（如先行单曲）已经拍过 / 预拍过这首歌的官方 MV 时不再重复上线
    if (officialMvBlockerForTrack(d, rel.projectId, track, rel.id)) continue;
    const mv = addTrackMv(d, rng, rel, artist, track, pm.tier, pm.style, Math.round(mvTierDef(pm.tier).costBase * dollarScale(d.date.year)), '预拍 MV');
    lines.push(`《${track.title}》「${mv.style}」（${mvTierDef(mv.tier).name}）`);
  }
  // r50：单曲在发行方案里预拍的官方 MV 上线后同步写入 mvPlan，避免发行后「MV 与宣传」里再次出现「未发正式 MV」而重复发一支
  if (rel.kind === 'single') {
    const official = (rel.mvList ?? []).find((m) => !m.isLyric);
    if (official) {
      const mp = rel.mvPlan ?? (rel.mvPlan = {});
      if (!mp.officialReleased) {
        mp.officialReleased = true; mp.officialAbsWeek = official.absWeek; mp.officialTier = official.tier;
        mp.officialQuality = official.quality; mp.style = official.style;
        mp.views = (mp.views ?? 0) + (official.views ?? 0);
      }
    }
  }
  if (lines.length) {
    news(d, `🎬 ${artist.name}《${rel.title}》同步上线 ${lines.length} 支 MV`, 'good', `${lines.join('、')} 随作品发行同步首播：MV 点击与热度为发行周加码，后续数周继续带动流媒体与销量。`, 'player', '🎬');
  }
}

/** r57：某曲目是否已有官方（非歌词版）MV —— 同一企划下的已上线 MV、其他作品（单曲 / 专辑）的预拍计划都算，避免同一首歌重复拍 MV。
 *  excludeReleaseId：调用方自身（例如该作品自己的 mvList / plannedMvs 由调用方单独检查时）。 */
export function officialMvBlockerForTrack(s: GameState, projectId: string, track: Pick<Track, 'id' | 'fromReleaseId'>, excludeReleaseId?: string): { releaseId: string; releaseTitle: string; planned?: boolean } | null {
  if (!projectId || !track?.id) return null;
  // 旧作新收：沿用原独立单曲的 MV
  if (track.fromReleaseId) {
    const orig = s.releases.find((r) => r.id === track.fromReleaseId);
    if (orig && (orig.mvList ?? []).some((m) => !m.isLyric)) return { releaseId: orig.id, releaseTitle: orig.title };
  }
  const siblings = s.releases.filter((r) => r.projectId === projectId && r.id !== excludeReleaseId && r.category !== 'dvd' && !r.editionType);
  for (const r of siblings) {
    if ((r.mvList ?? []).some((m) => m.trackId === track.id && !m.isLyric)) return { releaseId: r.id, releaseTitle: r.title };
  }
  for (const r of siblings) {
    if ((r.plannedMvs ?? []).some((pm) => pm.trackId === track.id && pm.tier >= 1)) return { releaseId: r.id, releaseTitle: r.title, planned: true };
  }
  return null;
}

/** 专辑曲目 MV 拍摄 / 补拍（发行后随时可拍，可选曲目、风格与预算档位） */
export function shootTrackMv(d: GameState, rng: Rng, releaseId: string, trackId: string, mvTier: number, style?: string): { ok: boolean; error?: string; message?: string; mv?: TrackMv } {
  const rel = d.releases.find((r) => r.id === releaseId);
  if (!rel) return { ok: false, error: '找不到作品' };
  if (!rel.launched) return { ok: false, error: '作品尚未正式发行（发行前预拍请在发行向导里勾选）' };
  if (rel.category === 'dvd') return { ok: false, error: '影像作品没有 MV' };
  if (rel.kind === 'single') return { ok: false, error: '单曲请到「MV 路线」发布歌词版先导与正式 MV' };
  const trackBlock = mvBlocker(d.date.year, 'track');
  if (trackBlock) return { ok: false, error: trackBlock };
  const proj = findProjectById(d, rel.projectId);
  const track = proj?.tracks.find((t) => t.id === trackId);
  if (!proj || !track) return { ok: false, error: '找不到要拍 MV 的曲目（精选集/合集没有单曲 MV）' };
  if ((rel.mvList ?? []).some((m) => m.trackId === trackId && !m.isLyric)) return { ok: false, error: `《${track.title}》已经拍过 MV 了（想换可换别的曲目补拍）` };
  const blocker = officialMvBlockerForTrack(d, rel.projectId, track, rel.id);
  if (blocker) return { ok: false, error: `《${track.title}》已经在《${blocker.releaseTitle}》${blocker.planned ? '预拍' : '拍过'} MV 了——同一首歌只需一支官方 MV，换别的曲目补拍吧` };
  const artist = findArtistById(d, rel.artistId);
  if (!artist) return { ok: false, error: '找不到艺人' };
  const tier = (clampMvTier(d.date.year, mvTier) ?? 1) as 1 | 2 | 3 | 4;
  const td = mvTierDef(tier);
  const cost = Math.round(td.costBase * dollarScale(d.date.year));
  if (d.label.cash < cost) return { ok: false, error: `现金不足：${td.name} 需要 $${cost.toLocaleString()}` };
  d.label.cash -= cost; d.label.totalCosts += cost; rel.totalCost += cost;
  const mv = addTrackMv(d, rng, rel, artist, track, tier, style, cost, '补拍 MV');
  news(d, `🎬 ${artist.name}《${rel.title}》曲目《${track.title}》MV 上线`, 'good', `「${mv.style}」（${td.name}，花费 $${cost.toLocaleString()}）正式上线：新增点击约 ${mv.views.toLocaleString()}，质量 ${mv.quality} 分——热度与流媒体/销量获得数周拉升。`, 'player', '🎬');
  return { ok: true, message: `《${track.title}》MV 已上线（${td.name} · ${mv.style} · 质量 ${mv.quality}），新增点击约 ${mv.views.toLocaleString()}。`, mv };
}

/* ------------------------------- Remaster 重制版（并入原版） ------------------------------- */

export function remasterRelease(d: GameState, rng: Rng, releaseId: string): { ok: boolean; error?: string; message?: string } {
  const rel = d.releases.find((r) => r.id === releaseId);
  if (!rel || rel.kind !== 'album') return { ok: false, error: '只有专辑 / EP 可以做 Remaster 重制版' };
  if (rel.category === 'dvd') return { ok: false, error: '影像作品不支持 Remaster' };
  if ((rel.versions ?? []).some((v) => v.type === 'remaster')) return { ok: false, error: '这张作品已经做过 Remaster 重制版' };
  const age = d.date.absWeek - rel.releaseAbsWeek;
  if (age < 26) return { ok: false, error: '专辑发行满 26 周（半年）后才能推出 Remaster 重制版' };
  const scale = dollarScale(d.date.year);
  const proj = findProjectById(d, rel.projectId);
  const tracks = Math.max(1, proj?.tracks.length ?? 8);
  const cost = Math.round((25000 + tracks * 1200) * scale);
  if (d.label.cash < cost) return { ok: false, error: `现金不足：Remaster 重制需要 $${cost.toLocaleString()}` };
  d.label.cash -= cost; d.label.totalCosts += cost; rel.totalCost += cost;
  // 音质修复 / 重评：媒体分小幅上调，写回原版评价
  let bump = 0;
  if (rel.review) {
    bump = Math.round(clamp(2 + rng.range(0, 3), 0, 5));
    rel.review = { ...rel.review, mediaScore: clamp(rel.review.mediaScore + bump, 0, 100), quote: `${rel.review.quote}（Remaster 重制版重评：母带修复后动态与解析力明显提升）` };
    const rec = d.reviews.find((r) => r.releaseId === rel.id);
    if (rec) Object.assign(rec, rel.review);
  }
  (rel.versions ??= []).push({
    absWeek: d.date.absWeek, year: d.date.year, week: d.date.week, type: 'remaster', label: 'Remaster 重制版', cost,
    note: `音质母带修复再版${bump ? `，媒体重评 +${bump}` : ''}；不救烂歌（仅提升听感与再版长尾，永久并入原版）`,
  });
  rel.heat = clamp(rel.heat + 8, 0, 100);
  rel.salesBoost = { weeksLeft: 6, mult: 1.18, label: 'Remaster 重制再版' };
  rel.viralBoost = { weeksLeft: 4, streamMult: 1.14, heatBoost: 0.8, label: 'Remaster 重制长尾' };
  const artist = findArtistById(d, rel.artistId);
  news(d, `💿 ${artist?.name ?? ''}《${rel.title}》推出 Remaster 重制版`, 'good', `花费 $${cost.toLocaleString()} 修复母带并重新发行：音质与听感提升${bump ? `、媒体重评 +${bump}` : ''}；全部销量/流媒/认证/奖项/成本收入继续并入原版（不另开榜单项与作品页），并获得永久长尾加成。`, 'player', '💿');
  return { ok: true, message: `Remaster 重制版已完成并并入原版（花费 $${cost.toLocaleString()}）：热度 +8、再版 6 周 ×1.18、永久长尾加成。` };
}

/* ------------------------------- 纪念版（弃曲 + 混音，并入原版） ------------------------------- */

const ANNIV_BONUS_KINDS: { key: string; label: string; titleSuffix: string[]; note: string }[] = [
  { key: 'demo', label: '弃曲 Demo', titleSuffix: ['(Early Demo)', '(Original Demo)', '(Acoustic Demo)'], note: '录音室弃曲 / 早期 Demo' },
  { key: 'remix', label: '混音 Remix', titleSuffix: ['(Club Remix)', '(Extended Mix)', '(Remix)'], note: '全新混音版' },
  { key: 'live', label: '现场版', titleSuffix: ['(Live)', '(Live at Tour)', '(Unplugged)'], note: '巡演/不插电现场录音' },
  { key: 'bside', label: 'B-side', titleSuffix: ['(B-Side)', '(Outtake)', '(Bonus Track)'], note: '当年未收录的 B 面 / 遗珠' },
];

export function anniversaryRelease(d: GameState, rng: Rng, releaseId: string, focus?: 'demos' | 'remixes' | 'live' | 'all'): { ok: boolean; error?: string; message?: string } {
  const rel = d.releases.find((r) => r.id === releaseId);
  if (!rel || rel.kind !== 'album') return { ok: false, error: '只有专辑 / EP 可以推出纪念版' };
  if (rel.category === 'dvd') return { ok: false, error: '影像作品不支持纪念版' };
  if ((rel.versions ?? []).some((v) => v.type === 'anniversary')) return { ok: false, error: '这张作品已经推出过纪念版' };
  const age = d.date.absWeek - rel.releaseAbsWeek;
  if (age < 52) return { ok: false, error: '专辑发行满 52 周（一周年）后才能推出纪念版' };
  const scale = dollarScale(d.date.year);
  const cost = Math.round(50000 * scale);
  if (d.label.cash < cost) return { ok: false, error: `现金不足：纪念版制作需要 $${cost.toLocaleString()}` };
  d.label.cash -= cost; d.label.totalCosts += cost; rel.totalCost += cost;
  const pool = focus === 'demos' ? ['demo', 'bside'] : focus === 'remixes' ? ['remix', 'demo'] : focus === 'live' ? ['live', 'demo'] : ['demo', 'remix', 'live', 'bside'];
  const count = rng.int(3, 5);
  const bonus: BonusTrack[] = rel.bonusTracks ?? [];
  const added: string[] = [];
  for (let i = 0; i < count; i++) {
    const kindKey = pool[rng.int(0, pool.length - 1)];
    const def = ANNIV_BONUS_KINDS.find((x) => x.key === kindKey)!;
    const title = `${rel.title} ${def.titleSuffix[rng.int(0, def.titleSuffix.length - 1)]}${i > 0 ? ` ${i + 1}` : ''}`;
    bonus.push({ title, durationSec: 150 + rng.int(0, 150), note: `纪念版 · ${def.note}` });
    added.push(title);
  }
  rel.bonusTracks = bonus;
  (rel.versions ??= []).push({
    absWeek: d.date.absWeek, year: d.date.year, week: d.date.week, type: 'anniversary', label: '纪念版（弃曲 + 混音）', cost,
    note: `新增 ${count} 首附赠曲目：弃曲 Demo / 改编混音 / 现场版；全部销量/流媒/认证/奖项继续并入原版`,
  });
  rel.heat = clamp(rel.heat + 10, 0, 100);
  rel.salesBoost = { weeksLeft: 8, mult: 1.22, label: '纪念版（弃曲+混音）再版' };
  rel.viralBoost = { weeksLeft: 5, streamMult: 1.18, heatBoost: 1.0, label: '纪念版弃曲混音热播' };
  const artist = findArtistById(d, rel.artistId);
  news(d, `🎁 ${artist?.name ?? ''}《${rel.title}》纪念版（弃曲 + 混音）上市`, 'good', `花费 $${cost.toLocaleString()} 整理出 ${count} 首附赠曲目（${added.slice(0, 3).join('、')}${added.length > 3 ? ' 等' : ''}）：全部并入原版版本谱系（不另开榜单项/作品页），原版热度 +10、再版 8 周 ×1.22，并获得永久长尾加成。`, 'player', '🎁');
  return { ok: true, message: `纪念版已并入原版：新增 ${count} 首附赠曲目（弃曲/混音/现场），热度 +10、8 周 ×1.22、永久长尾加成。` };
}

/* ------------------------------- 混音专辑（独立品类，进专辑榜） ------------------------------- */

export function releaseRemixAlbum(d: GameState, rng: Rng, originalId: string, title?: string): { ok: boolean; error?: string; message?: string; releaseId?: string } {
  const orig = d.releases.find((r) => r.id === originalId);
  if (!orig || orig.kind !== 'album' || orig.category === 'dvd') return { ok: false, error: '只能基于一张已发行的专辑/EP 制作混音专辑' };
  if (!orig.launched) return { ok: false, error: '原版尚未发行' };
  // r57：全约 / 唱片约艺人的母带留在公司——离队后公司仍可基于原版制作混音专辑（母带归艺人的离队艺人除外）
  const artist = findArtistById(d, orig.artistId);
  if (!artist) return { ok: false, error: '找不到艺人' };
  if (artist.leftAbsWeek != null && !artist.mastersWithCompany) return { ok: false, error: '该艺人已离队且母带归艺人所有，公司无权再用其作品制作混音专辑' };
  const scale = dollarScale(d.date.year);
  const cost = Math.round(30000 * scale);
  if (d.label.cash < cost) return { ok: false, error: `现金不足：混音专辑制作需要 $${cost.toLocaleString()}` };
  d.label.cash -= cost; d.label.totalCosts += cost;
  const t = (title && title.trim()) || `${orig.title} (The Remixes)`;
  const year = d.date.year;
  const rel = baseRelease(d, 'album', {
    artistId: artist.id, projectId: orig.projectId, trackIds: orig.trackIds.slice(), title: t, genre: orig.genre,
    formats: ['cdAlbum', 'digitalAlbum'], prices: { cdAlbum: formatPrice('cdAlbum', d.date.year), digitalAlbum: formatPrice('digitalAlbum', d.date.year) }, streaming: streamingAvailable(year),
    onSale: true, salesPlan: 'wide', cover: randCover(rng), heat: clamp(orig.heat * 0.45 + 14, 10, 80), launched: false, category: 'remix',
    certMult: 1, explicitLevel: normalizeExplicitLevel(orig.explicitLevel, year), campaign: { auto: true, levels: { social: 1, playlist: 1 } },
    bonusTracks: [{ title: `${orig.title} (Extended Club Mix)`, durationSec: 330, note: '混音专辑曲目' }, { title: `${orig.title} (DJ Edit)`, durationSec: 210, note: '混音专辑曲目' }],
    totalCost: cost,
  });
  d.releases.push(rel);
  rel.totalCost += cost;
  news(d, `🎛️ ${artist.name} 推出混音专辑《${t}》`, 'info', `基于《${orig.title}》重混的独立品类作品（花费 $${cost.toLocaleString()}）：不进常规企划但进入各国专辑榜；商业重点看「对胃口」——场景（夜店/健身/短视频/开车）× 原曲 Hook × 地区口味，媒体评价普遍偏低但舞池与流媒体长尾可观。`, 'player', '🎛️');
  return { ok: true, message: `混音专辑《${t}》已制作完成，将在下周结算时正式发行并进入专辑榜。`, releaseId: rel.id };
}

/* ------------------------------- 演唱会现场 DVD（必须由真实巡演选定录制场衍生） ------------------------------- */

export function releaseTourDvd(d: GameState, rng: Rng, tourId: string, opts: { title?: string; tier?: number; extras?: string[]; cfg?: ReleaseConfig } = {}): { ok: boolean; error?: string; message?: string; releaseId?: string } {
  const tour = d.tours.find((t) => t.id === tourId);
  if (!tour) return { ok: false, error: '找不到该巡演' };
  if (tour.status !== 'completed') return { ok: false, error: '巡演收官后才能衍生发行现场 DVD' };
  if (tour.dvdReleased) return { ok: false, error: '这轮巡演已经发行过现场 DVD' };
  if (!tour.recorded) return { ok: false, error: '这轮巡演没有选定录制场——现场影像必须由真实巡演的录制场衍生' };
  const idx = tour.recordedShowIndex ?? -1;
  const log = (tour.showLogs ?? []).find((g) => g.dateIndex === idx);
  if (!log) return { ok: false, error: '选定的录制场没有现场记录（可能因故取消），无法制作 DVD' };
  const artist = findArtistById(d, tour.artistId) ?? d.alumni.find((a) => a.id === tour.artistId);
  if (!artist) return { ok: false, error: '找不到艺人' };
  const tier = clamp(Math.round(opts.tier ?? tour.dvdTier ?? 2), 1, 3);
  const td = DVD_TIERS.find((x) => x.tier === tier)!;
  const extras = Array.from(new Set(opts.extras ?? [])).filter((id) => DVD_EXTRAS.some((e) => e.id === id));
  const scale = dollarScale(d.date.year);
  const extrasCost = extras.reduce((t, id) => t + (DVD_EXTRAS.find((e) => e.id === id)?.costBase ?? 0), 0);
  const cost = Math.round((td.costBase + extrasCost) * scale);
  if (d.label.cash < cost) return { ok: false, error: `现金不足：现场 DVD 制作需要 $${cost.toLocaleString()}` };
  const artistName = artist.name;
  // 质量：被录制那一场的现场总体情况（逐场记录：评分/上座/姿态/翻车）+ 影像制作档位 + 附加内容
  const extrasBonus = extras.reduce((t, id) => t + (DVD_EXTRAS.find((e) => e.id === id)?.bonus ?? 0), 0);
  const incidentPenalty = log.incident === 'lipsync_caught' ? 24 : log.incident === 'slack_viral' ? 12 : log.incident === 'half_exposed' ? 6 : 0;
  const quality = clamp(log.rating * 0.74 + (tour.liveRep ?? 65) * 0.14 + td.qualityBonus + extrasBonus - incidentPenalty + rng.range(-3, 3), 12, 98);
  const year = d.date.year;
  const title = (opts.title && opts.title.trim()) || `${tour.name} Live`;
  const cfg = opts.cfg ?? {};
  const rel = baseRelease(d, 'album', {
    artistId: artist.id, projectId: '', trackIds: [], title, genre: artist.genre, formats: ['cdvd'], prices: cfg.prices ?? { cdvd: formatPrice('cdvd', d.date.year) }, streaming: false,
    onSale: true, salesPlan: 'wide', cover: cfg.cover ?? randCover(rng), heat: clamp(18 + quality * 0.3, 10, 85), launched: false, category: 'dvd',
    dvdInfo: { tourId: tour.id, tourName: tour.name, tourAttendance: Math.round(tour.totalAttendance), tourRating: tour.avgRating, tourDates: tour.totalDates, tourGross: Math.round(tour.totalGross), vocalMode: log.vocalMode },
    videoQuality: Math.round(quality), dvdExtras: extras, certMult: 1, explicitLevel: 'clean',
    webStore: cfg.webStore, signedEdition: cfg.signedEdition, limitedEdition: cfg.limitedEdition,
    distChannels: cfg.distChannels, overseasRegions: cfg.overseasRegions,
    campaign: { auto: cfg.campaignAuto ?? true, levels: cfg.campaignLevels ?? {} }, totalCost: cost,
  });
  d.label.cash -= cost; d.label.totalCosts += cost; rel.totalCost += cost;
  d.releases.push(rel);
  tour.dvdReleased = true;
  const incNote = log.incident ? `（注意：该场发生${log.incident === 'lipsync_caught' ? '假唱抓包' : log.incident === 'slack_viral' ? '划水疯传' : '半开麦被识破'}，影像质量与口碑受损 -${incidentPenalty}）` : '';
  news(d, `📀 ${artistName}「${tour.name}」现场 DVD《${title}》制作完成`, 'info', `由第 ${idx + 1} 场（${log.venue ?? '录制场'}，当晚评分 ${log.rating}、上座 ${(log.capacityFill * 100).toFixed(0)}%、姿态「${log.vocalMode}」）衍生：影像档位「${td.name}」${extras.length ? ` + 附加内容 ${extras.map((id) => DVD_EXTRAS.find((e) => e.id === id)!.name).join('、')}` : ''}，综合影像质量 ${Math.round(quality)} 分（花费 $${cost.toLocaleString()}）${incNote}。影像作品独立发行、只进各市场影像榜，不进专辑榜。`, 'player', '📀');
  return { ok: true, message: `现场 DVD《${title}》已制作完成（影像质量 ${Math.round(quality)} 分），下周正式发行并进入影像榜。`, releaseId: rel.id };
}

/* ------------------------------- 独立影像作品（MV 合集 / 纪录片 / 现场精选） ------------------------------- */

export const VIDEO_WORK_TYPES: { id: 'mv_collection' | 'documentary' | 'live_film'; name: string; icon: string; desc: string; costMult: number }[] = [
  { id: 'mv_collection', name: 'MV 合集', icon: '🪩', desc: '收录历年 MV 与幕后花絮：成本最低，粉丝向。', costMult: 0.8 },
  { id: 'live_film', name: '现场精选', icon: '🎬', desc: '历年巡演/音乐节现场精选剪辑：需要有巡演或演出经历才能撑起片长。', costMult: 1.0 },
  { id: 'documentary', name: '纪录片', icon: '🎥', desc: '深度纪录片：成本最高，媒体与路人关注度最大，适合有故事的艺人。', costMult: 1.5 },
];

export function releaseVideoWork(d: GameState, rng: Rng, artistId: string, vtype: 'mv_collection' | 'documentary' | 'live_film', opts: { title?: string; tier?: number; extras?: string[]; cfg?: ReleaseConfig } = {}): { ok: boolean; error?: string; message?: string; releaseId?: string } {
  // r57：离队艺人的母带仍归公司（全约 / 唱片约）时，公司可继续用其历年 MV / 现场素材制作影像作品
  const artist = findArtistById(d, artistId);
  if (!artist) return { ok: false, error: '找不到艺人' };
  if (artist.leftAbsWeek != null && !artist.mastersWithCompany) return { ok: false, error: '该艺人已离队且母带归艺人所有，公司无权再用其素材制作影像作品' };
  const def = VIDEO_WORK_TYPES.find((x) => x.id === vtype);
  if (!def) return { ok: false, error: '未知的影像作品类型' };
  const year = d.date.year;
  if (year < 1985) return { ok: false, error: '音乐影像作品市场要到 1985 年（VHS/LD 普及）后才成气候' };
  if (vtype === 'live_film' && (artist.history.toursCompleted ?? 0) < 1) return { ok: false, error: '现场精选需要至少完成过 1 轮巡演' };
  if (vtype === 'mv_collection') {
    const mvCount = d.releases.filter((r) => r.artistId === artistId).reduce((t, r) => t + (r.mvList ?? []).filter((m) => !m.isLyric).length + (r.mvPlan?.officialReleased && !(r.mvList ?? []).some((m) => !m.isLyric && m.trackId === r.trackIds[0]) ? 1 : 0), 0);
    if (mvCount < 2) return { ok: false, error: `MV 合集至少需要有 2 支已上线的 MV（当前 ${mvCount} 支）：先给单曲/专辑曲目拍 MV 再来做合集` };
  }
  const tier = clamp(Math.round(opts.tier ?? 2), 1, 3);
  const td = DVD_TIERS.find((x) => x.tier === tier)!;
  const extras = Array.from(new Set(opts.extras ?? [])).filter((id) => DVD_EXTRAS.some((e) => e.id === id));
  const scale = dollarScale(year);
  const extrasCost = extras.reduce((t, id) => t + (DVD_EXTRAS.find((e) => e.id === id)?.costBase ?? 0), 0);
  const cost = Math.round((td.costBase + extrasCost) * def.costMult * scale);
  if (d.label.cash < cost) return { ok: false, error: `现金不足：需要 $${cost.toLocaleString()}` };
  const st = effectiveStats(artist);
  const extrasBonus = extras.reduce((t, id) => t + (DVD_EXTRAS.find((e) => e.id === id)?.bonus ?? 0), 0);
  const baseQ = vtype === 'documentary' ? 52 + artist.fame * 0.22 + st.stage * 0.08 : vtype === 'live_film' ? 40 + st.stage * 0.26 + st.vocal * 0.14 : 36 + artist.fame * 0.18;
  const quality = clamp(baseQ + td.qualityBonus + extrasBonus + rng.range(-5, 5), 15, 97);
  const title = (opts.title && opts.title.trim()) || `${artist.name} ${vtype === 'documentary' ? '纪录片' : vtype === 'live_film' ? '现场精选' : 'MV 合集'}`;
  const cfg = opts.cfg ?? {};
  const rel = baseRelease(d, 'album', {
    artistId: artist.id, projectId: '', trackIds: [], title, genre: artist.genre, formats: ['cdvd'], prices: cfg.prices ?? { cdvd: formatPrice('cdvd', year) }, streaming: false,
    onSale: true, salesPlan: 'wide', cover: cfg.cover ?? randCover(rng), heat: clamp(15 + quality * 0.25, 10, 80), launched: false, category: 'dvd',
    videoQuality: Math.round(quality), dvdExtras: extras, certMult: 1, explicitLevel: 'clean',
    webStore: cfg.webStore, signedEdition: cfg.signedEdition, limitedEdition: cfg.limitedEdition,
    distChannels: cfg.distChannels, overseasRegions: cfg.overseasRegions,
    campaign: { auto: cfg.campaignAuto ?? true, levels: cfg.campaignLevels ?? {} }, totalCost: cost,
  });
  d.label.cash -= cost; d.label.totalCosts += cost; rel.totalCost += cost;
  d.releases.push(rel);
  news(d, `📀 ${artist.name} 影像作品《${title}》制作完成`, 'info', `${def.icon} ${def.name} · 影像档位「${td.name}」${extras.length ? ` + ${extras.map((id) => DVD_EXTRAS.find((e) => e.id === id)!.name).join('、')}` : ''}，综合影像质量 ${Math.round(quality)} 分（花费 $${cost.toLocaleString()}）。独立发行，下周起只进各国影像榜（VHS/LD→DVD→蓝光→收藏礼盒），不进专辑榜。`, 'player', '📀');
  return { ok: true, message: `影像作品《${title}》制作完成（影像质量 ${Math.round(quality)} 分），下周发行并进入影像榜。`, releaseId: rel.id };
}
