/* Era（艺人当前企划周期）与作品荣誉聚合：Era 关注度、新鲜度、粉丝增减的牵绊计算；作品独立页的榜单/奖项/认证反查 */
import type { AccumEntry, AllTimeEntry, Artist, GameState, Project, Release } from './types';
import { clamp } from './rng';
import { certLabelFromLevel, certLevelFromUnits, nextCertAt } from './releases';
import { isTrackSingled } from './projects';
import { chartYearLiveMeta, yearEndAvailableYears, yearEndView } from './yearend';

export type EraCycle = 'idle' | 'standalone' | 'burst' | 'burning' | 'aging' | 'spiral' | 'recover' | 'steady';

export interface EraStateInfo {
  title: string;
  stage: 'idle' | 'recording' | 'pre_release' | 'promo' | 'tour' | 'rest';
  stageLabel: string;
  stageDesc: string;
  hasEra: boolean;
  isTouring: boolean;
  anchorProject?: Project;
  focusRelease?: Release;
  activeSingles: Release[];
  activeAlbums: Release[];
  recordingProjects: Project[];
  finishedProjects: Project[];
  recentReleases: Release[];
  attention: number;
  attentionTrend: number;
  attentionParts: { label: string; value: number }[];
  freshness: number;
  fans: number;
  diehard: number;
  prevFans: number;
  prevDiehard: number;
  casualDelta: number;
  diehardDelta: number;
  conversionEst: number;
  cycle: EraCycle;
  cycleLabel: string;
  cycleDesc: string;
  cycleTone: 'good' | 'info' | 'warn' | 'bad';
}

/** 计算某艺人当前的 Era 状态：关注度 / 新鲜度 / 粉丝增减 / 循环阶段 */
export function computeEraState(s: GameState, artist: Artist): EraStateInfo {
  const abs = s.date.absWeek;
  const rels = s.releases.filter((r) => r.artistId === artist.id && r.launched && !r.soldCatalog);
  const activeSingles = rels
    .filter((r) => r.kind === 'single' && !r.recurrent && abs - r.releaseAbsWeek <= 60 && r.weeksSinceRelease <= 46)
    .sort((a, b) => (a.lastSinglePos ?? 999) - (b.lastSinglePos ?? 999) || b.heat - a.heat);
  const activeAlbums = rels
    .filter((r) => r.kind === 'album' && !r.recurrent && abs - r.releaseAbsWeek <= 90 && r.weeksSinceRelease <= 70)
    .sort((a, b) => (a.lastAlbumPos ?? 999) - (b.lastAlbumPos ?? 999) || b.heat - a.heat);
  const recentReleases = [...rels].sort((a, b) => b.releaseAbsWeek - a.releaseAbsWeek).slice(0, 12);
  const focusRelease = activeSingles[0] ?? activeAlbums[0] ?? recentReleases[0];
  const recordingProjects = s.projects.filter((p) => p.artistId === artist.id && p.status === 'recording');
  const finishedProjects = s.projects.filter((p) => p.artistId === artist.id && p.status === 'finished' && (p.type === 'single' ? !(p.tracks[0] && isTrackSingled(s, p, p.tracks[0])) : !p.releaseId));
  const anchorProject = (focusRelease ? s.projects.find((p) => p.id === focusRelease.projectId) : undefined) ?? recordingProjects[0] ?? finishedProjects[0];
  const tour = artist.tourId ? s.tours.find((t) => t.id === artist.tourId && (t.status === 'active' || t.status === 'rehearsal')) : undefined;
  const isTouring = !!tour;
  const hasEra = activeSingles.length > 0 || activeAlbums.length > 0 || recordingProjects.length > 0 || finishedProjects.length > 0 || !!artist.promoCycle || isTouring;

  const maxHeat = Math.max(0, ...activeSingles.map((r) => r.heat), ...activeAlbums.map((r) => r.heat), 0);
  const chartPos = focusRelease ? (focusRelease.kind === 'single' ? focusRelease.lastSinglePos : focusRelease.lastAlbumPos) : null;
  const chartScore = chartPos ? clamp((101 - chartPos) / 100, 0, 1) * 100 : 0;
  const cycleFresh = artist.promoCycle?.freshness;
  let freshness: number;
  if (cycleFresh != null) freshness = clamp(cycleFresh, 0, 100);
  else if (focusRelease && (activeSingles.length || activeAlbums.length)) freshness = clamp(72 - focusRelease.weeksSinceRelease * 1.5, 15, 72);
  else if (recordingProjects.length || finishedProjects.length) freshness = 58;
  else freshness = isTouring ? 46 : 30;

  const camp = focusRelease ? Object.values(focusRelease.campaign.levels).reduce((t: number, v) => t + (v ?? 0), 0) : 0;
  const fatigue = clamp(artist.fatigue ?? 8, 0, 100);
  const tourBoost = isTouring ? 10 : 0;
  const eraBase = activeSingles.length > 0 || activeAlbums.length > 0 || recordingProjects.length > 0 || finishedProjects.length > 0 || !!artist.promoCycle;
  let attention = clamp(
    artist.buzz * 0.30 + maxHeat * 0.22 + chartScore * 0.26 + freshness * 0.08 + (eraBase ? 8 : 3) + Math.min(10, camp * 1.3) + tourBoost - fatigue * 0.08,
    4, 100,
  );
  // 独立巡演 / 无 Era 时：关注度低（隐退巡演等特殊巡演由巡演系统另行拉高）
  if (!eraBase && isTouring) attention = clamp(artist.fame * 0.14 + artist.buzz * 0.08 + 12, 6, 34);
  if (!hasEra) attention = clamp(artist.fame * 0.12 + (artist.buzz ?? 10) * 0.06, 3, 22);
  if (!eraBase && isTouring && tour && tour.vocalMode) attention = Math.max(attention, 8);
  attention = Math.round(attention);

  const run = focusRelease?.chartRun ?? [];
  let attentionTrend = 0;
  if (run.length >= 2) {
    const last = run[run.length - 1].pos; const prev = run[run.length - 2].pos;
    attentionTrend += prev > last ? 3 : prev < last ? -3 : 0;
  }
  attentionTrend += artist.buzz >= 55 ? 1 : artist.buzz <= 25 ? -1 : 0;

  const attentionParts = [
    { label: '话题度', value: Math.round(artist.buzz * 0.30) },
    { label: '作品热度', value: Math.round(maxHeat * 0.22) },
    { label: '榜单表现', value: Math.round(chartScore * 0.26) },
    { label: '新鲜度', value: Math.round(freshness * 0.08) },
    { label: '曝光投放', value: Math.round(Math.min(10, camp * 1.3)) },
    { label: '巡演带动', value: tourBoost },
    { label: '公众疲劳', value: -Math.round(fatigue * 0.08) },
  ];

  const fans = Math.round(artist.fans);
  const diehard = Math.round(artist.diehardFans ?? fans * 0.2);
  const prevFans = Math.round(artist.prevFans ?? fans);
  const prevDiehard = Math.round(artist.prevDiehard ?? diehard);
  const casualDelta = fans - diehard - (prevFans - prevDiehard);
  const diehardDelta = diehard - prevDiehard;
  const conversionEst = Math.max(0, Math.min(Math.max(0, fans - prevFans), diehardDelta));

  let cycle: EraCycle;
  let cycleLabel: string;
  let cycleDesc: string;
  let cycleTone: 'good' | 'info' | 'warn' | 'bad' = 'info';
  if (!eraBase && isTouring) {
    cycle = 'standalone'; cycleLabel = '独立巡演期 · 关注度偏低';
    cycleDesc = '当前没有在宣 Era，独立巡演只能靠艺人自身号召力与巡演口碑卖票，Era 关注度处于低位，也不加热新作；除非是隐退巡演（Farewell）才会引爆关注。';
    cycleTone = 'warn';
  } else if (!hasEra) {
    cycle = 'idle'; cycleLabel = '空档休整期';
    cycleDesc = '没有在宣作品，Era 关注度随休整自然回落；新鲜度消耗放缓，但路人会慢慢流失。适合养精蓄锐、筹备下一张 Era 或筹划隐退巡演。';
    cycleTone = 'info';
  } else if (freshness >= 55 && attention >= 60) {
    cycle = 'burst'; cycleLabel = '爆发期 · 趁热打铁';
    cycleDesc = '关注度与新鲜度双高：首周/流媒体/巡演转化最高，适合立刻发专辑、主打单曲、安排现场名场面与 Era 巡演；记住高关注会加速消耗新鲜度。';
    cycleTone = 'good';
  } else if (attention >= 52 && freshness < 42) {
    cycle = 'burning'; cycleLabel = '见顶预警 · 注意力在消耗新鲜度';
    cycleDesc = '关注度还高，但观众对新内容开始发腻。继续重复投放效果递减——马上发后续单曲、新版本/Remix、巡演或名场面重新续新鲜度，否则会掉头向下。';
    cycleTone = 'warn';
  } else if (attention < 32 && (casualDelta < 0 || diehardDelta < 0)) {
    cycle = 'spiral'; cycleLabel = '死亡螺旋风险';
    cycleDesc = '关注度低迷、投放打不动、粉丝在流失：需要强信号重启（新 Era 先行曲、转型换人设、争议营销/黑红、大牌合作、精选或隐退巡演）。';
    cycleTone = 'bad';
  } else if (attention < 40) {
    cycle = 'aging'; cycleLabel = '老化期 · 等待重新点火';
    cycleDesc = '关注度偏低、宣传效率打折。发新单曲/返工单曲/新版本/营销或启动巡演来重燃 Era 关注度；空转只会让路人继续流失。';
    cycleTone = 'warn';
  } else if (freshness >= 60 && attentionTrend > 0) {
    cycle = 'recover'; cycleLabel = '复苏期 · 势头向上';
    cycleDesc = '新动作正在奏效：关注度回升、新鲜度充足，继续供给内容并安排首发/现场接棒，把复苏做成爆发。';
    cycleTone = 'good';
  } else {
    cycle = 'steady'; cycleLabel = '平稳运行期';
    cycleDesc = '关注度与新鲜度都在中段：保持宣传与内容供给，留意疲劳与重复曝光，等待下一个引爆节点（后续单曲、MV、巡演、地区营销）。';
    cycleTone = 'info';
  }

  let stage: EraStateInfo['stage'] = 'idle';
  let stageLabel = '休整期';
  let stageDesc = '当前没有在录企划或在宣作品。';
  if (isTouring) {
    stage = 'tour'; stageLabel = '巡演进行中'; stageDesc = '巡演会加热在宣作品并消耗体力；留意现场口碑与实时状态，安排后续 Live 影像衍生。';
  } else if (recordingProjects.length > 0 && (activeSingles.length > 0 || activeAlbums.length > 0)) {
    stage = 'promo'; stageLabel = '宣传打单中 · 边做边打'; stageDesc = '录制轨与宣传轨并行：一边打单一边做专辑，可随时查看返工/新企划，注意艺人精力与压力。';
  } else if (recordingProjects.length > 0) {
    stage = 'recording'; stageLabel = '录制中'; stageDesc = '新企划正在录制：完成后可精修母带、筹备发行或排入回归企划时间表；期间也可以先做单曲打单。';
  } else if (finishedProjects.length > 0 && activeSingles.length === 0 && activeAlbums.length === 0) {
    stage = 'pre_release'; stageLabel = '待发行'; stageDesc = '有已完成的作品等待筹备发行：先看发行向导的 6 周预测，再决定发行节奏与地区。';
  } else if (activeSingles.length > 0 || activeAlbums.length > 0) {
    stage = 'promo'; stageLabel = '宣传打单中'; stageDesc = '在宣作品需要持续经营：渠道投放、特别企划、营销、地区发行与返工；想延长 Era 可同时开新企划。';
  } else if (!hasEra) {
    stage = 'idle'; stageLabel = '空档休整期'; stageDesc = '没有在宣 Era，Era 关注度处于低位；可以休整、筹划独立巡演或隐退巡演，或开启新企划。';
  }

  const title = focusRelease
    ? `《${focusRelease.title}》${focusRelease.kind === 'single' ? '单曲 Era' : '专辑 Era'}`
    : recordingProjects[0]
      ? `《${recordingProjects[0].title}》制作期`
      : finishedProjects[0]
        ? `《${finishedProjects[0].title}》待发行期`
        : `${artist.name} 的独立期`;

  return {
    title, stage, stageLabel, stageDesc, hasEra, isTouring, anchorProject, focusRelease, activeSingles, activeAlbums,
    recordingProjects, finishedProjects, recentReleases, attention, attentionTrend, attentionParts, freshness,
    fans, diehard, prevFans, prevDiehard, casualDelta, diehardDelta, conversionEst, cycle, cycleLabel, cycleDesc, cycleTone,
  };
}

/* ------------------------------- 作品荣誉聚合 ------------------------------- */

export interface WorkHonors {
  yearRanks: { year: number; kind: 'single' | 'album'; pos: number; total: number; entries: number; points?: number; status?: 'archived' | 'pending' | 'live' | 'none'; periodLabel?: string }[];
  decadeRanks: { decade: number; kind: 'single' | 'album'; pos: number; entries: number }[];
  allTime?: { rank: number; total: number; entry: AllTimeEntry };
  awards: { year: number; body: string; category: string; detail: string }[];
  cert: { units: number; level: number; label: string; nextLabel: string; nextAt: number; gap: number; progress: number };
}

function findInAccum(list: AccumEntry[] | undefined, rel: Release): { pos: number; entry: AccumEntry } | null {
  if (!list) return null;
  const idx = list.findIndex((e) => e.releaseId === rel.id);
  if (idx < 0) return null;
  return { pos: idx + 1, entry: list[idx] };
}

export function certInfo(rel: Release): WorkHonors['cert'] {
  const units = Math.max(0, rel.totalCertUnits ?? 0);
  const level = certLevelFromUnits(units);
  const next = nextCertAt(units);
  const nextAt = next.next;
  const prevAt = level >= 10 ? 10_000_000 : level >= 2 ? (level - 1) * 1_000_000 : level === 1 ? 500_000 : 0;
  const gap = Math.max(0, nextAt - units);
  const progress = nextAt > prevAt ? clamp((units - prevAt) / (nextAt - prevAt), 0, 1) : 1;
  return { units, level, label: level > 0 ? certLabelFromLevel(level) : '尚未认证', nextLabel: next.label, nextAt, gap, progress };
}

/** 反查作品在年榜/十年榜/历史总榜/奖项中的记录与认证进度 */
export function workHonors(s: GameState, rel: Release): WorkHonors {
  const yearRanks: WorkHonors['yearRanks'] = [];
  const decadeRanks: WorkHonors['decadeRanks'] = [];
  const awards: WorkHonors['awards'] = [];
  const seenAward = new Set<string>();
  const pushAward = (year: number, body: string, category: string, detail: string) => {
    const key = `${year}|${body}|${category}`;
    if (seenAward.has(key)) return;
    seenAward.add(key);
    awards.push({ year, body, category, detail });
  };
  // r83：遍历全部已归档年份 + 已封存待公布榜期 + 当前实时榜期；每一年只按该榜期独立累计，101 名（单曲）/201 名（专辑）及以后不显示
  const liveMeta = chartYearLiveMeta(s);
  for (const y of yearEndAvailableYears(s)) {
    const view = yearEndView(s, y, rel.kind);
    const idx = view.entries.findIndex((e) => e.releaseId === rel.id);
    if (idx < 0) continue;
    const ent = view.entries[idx];
    yearRanks.push({
      year: y, kind: rel.kind, pos: idx + 1, total: view.entries.length, entries: ent.points, points: ent.points,
      status: view.status, periodLabel: view.period?.label ?? (view.status === 'live' ? liveMeta.periodLabel : undefined),
    });
  }
  yearRanks.sort((a, b) => a.year - b.year);

  for (const d of Object.values(s.charts.decades)) {
    const single = rel.kind === 'single' ? findInAccum(d.singles, rel) : null;
    const album = rel.kind === 'album' ? findInAccum(d.albums, rel) : null;
    if (single) decadeRanks.push({ decade: d.decade, kind: 'single', pos: single.pos, entries: d.singles.length });
    if (album) decadeRanks.push({ decade: d.decade, kind: 'album', pos: album.pos, entries: d.albums.length });
  }
  decadeRanks.sort((a, b) => a.decade - b.decade);

  let allTime: WorkHonors['allTime'];
  if (rel.kind === 'single') {
    const arr = Object.values(s.allTimeSingles).sort((a, b) => b.totalPoints - a.totalPoints);
    const idx = arr.findIndex((e) => e.releaseId === rel.id);
    if (idx >= 0) allTime = { rank: idx + 1, total: arr.length, entry: arr[idx] };
  }

  // 奖项：各年归档的颁奖礼（格莱美 / VMA / AMA）+ 年度歌曲/年度专辑
  const archKeys = Object.keys(s.charts.years);
  for (const key of archKeys) {
    const y = s.charts.years[key];
    const aw = y.awards;
    if (!aw) continue;
    for (const sh of aw.shows ?? []) {
      if (!sh || !sh.isPlayer) continue;
      const matched = (sh.releaseId && sh.releaseId === rel.id) || (!sh.releaseId && sh.winnerName === rel.title);
      if (matched) pushAward(y.year, (sh as any).bodyName ?? (sh as any).body ?? '颁奖礼', sh.category, (sh as any).detail ?? sh.winnerName);
    }
    if (aw.songOfYear && rel.kind === 'single' && aw.songOfYear.isPlayer && aw.songOfYear.title === rel.title) {
      pushAward(y.year, 'Billboard 年榜', '年度单曲', `${Math.round(aw.songOfYear.points).toLocaleString()} 点`);
    }
    if (aw.albumOfYear && rel.kind === 'album' && aw.albumOfYear.isPlayer && aw.albumOfYear.title === rel.title) {
      pushAward(y.year, 'Billboard 年榜', '年度专辑', `${Math.round(aw.albumOfYear.points).toLocaleString()} 点`);
    }
  }
  // 当前年份年榜冠军（若已归档则上面已含）
  awards.sort((a, b) => b.year - a.year);
  return { yearRanks, decadeRanks, allTime, awards, cert: certInfo(rel) };
}

/** 给作品页用的简版：最佳榜位/在榜周数的友好文本 */
export function releaseKindLabel(rel: Release): string {
  if (rel.kind === 'single') return rel.promotional ? '宣传单' : rel.singleRole === 'pre' ? '先行单曲' : rel.singleRole === 'promo' ? '后续打单曲' : '单曲';
  if (rel.category === 'live') return '现场专辑';
  if (rel.category === 'remix') return '混音专辑';
  if (rel.compilation) return rel.compilation.kind === 'greatest' ? '精选集' : '厂牌合集';
  if (rel.editionType === 'deluxe') return '豪华版专辑';
  if (rel.editionType === 'live') return '现场版专辑';
  if (rel.editionType === 'repackage') return '改版专辑';
  if (rel.editionType === 'anniversary') return '周年纪念版';
  return rel.certMult && rel.certMult > 1 ? `${rel.certMult}CD 多碟专辑` : '专辑';
}

/* ------------------------------- r95：专辑荣誉（全专入榜 / 一专多冠 / Top 3·5·10） ------------------------------- */

export interface AlbumHonorBadge {
  id: string;
  label: string;
  tone: 'gold' | 'red' | 'purple' | 'blue' | 'green';
  title: string;
}
export interface AlbumHonorsInfo {
  trackTotal: number;
  chartedTracks: number;
  no1: number;
  top3: number;
  top5: number;
  top10: number;
  allTracksCharted: boolean;
  badges: AlbumHonorBadge[];
}

/** 专辑荣誉：统计同企划曲目（含正式单曲 + 凭下载/流媒体自行入榜的专辑曲目）在 Hot 100 的峰值与 Top 名次，生成称号徽章 */
export function albumHonors(s: GameState, rel: Release): AlbumHonorsInfo | null {
  if (rel.kind !== 'album' || rel.editionType || rel.compilation || rel.category === 'dvd') return null;
  const proj = rel.projectId ? s.projects.find((p) => p.id === rel.projectId) : undefined;
  if (!proj || proj.type === 'single' || proj.variant === 'live') return null;
  const tracks = proj.tracks ?? [];
  const trackTotal = tracks.length;
  if (trackTotal <= 0) return null;
  let chartedTracks = 0, no1 = 0, top3 = 0, top5 = 0, top10 = 0;
  for (const tr of tracks) {
    let peak: number | null = null;
    for (const r of s.releases) {
      if (r.kind !== 'single' || !r.launched || r.editionType || r.projectId !== rel.projectId) continue;
      if (r.trackIds[0] === tr.id && r.peakSingle != null) peak = peak == null ? r.peakSingle : Math.min(peak, r.peakSingle);
    }
    const cutPeak = rel.albumCutChart?.[tr.id]?.peak;
    if (cutPeak != null) peak = peak == null ? cutPeak : Math.min(peak, cutPeak);
    if (peak == null) continue;
    chartedTracks += 1;
    if (peak === 1) no1 += 1;
    if (peak <= 3) top3 += 1;
    if (peak <= 5) top5 += 1;
    if (peak <= 10) top10 += 1;
  }
  const allTracksCharted = !!rel.launched && trackTotal >= 2 && chartedTracks >= trackTotal;
  const badges: AlbumHonorBadge[] = [];
  if (allTracksCharted) badges.push({ id: 'all-in', tone: 'gold', label: `💿 全专入榜（${chartedTracks}/${trackTotal}）`, title: `全专入榜：专辑 ${trackTotal} 首曲目全部进过 Hot 100（正式单曲 + 凭下载/流媒体自行入榜的专辑曲目）；现实原型：Taylor Swift《Midnights》20 首全进榜、Drake《Scorpion》25 首全进榜等` });
  if (no1 >= 5) badges.push({ id: 'no1-5', tone: 'red', label: `👑 一专五冠（${no1} 首冠军）`, title: `一专五冠：同一张专辑产出 ${no1} 首 Hot 100 冠军单曲；现实：Michael Jackson《Bad》与 Katy Perry《Teenage Dream》各 5 首冠军` });
  else if (no1 >= 2) badges.push({ id: 'no1-n', tone: 'red', label: `👑 一专 ${no1} 冠`, title: `同一张专辑产出 ${no1} 首 Hot 100 冠军单曲` });
  if (top3 >= 2) badges.push({ id: 'top3-n', tone: 'purple', label: `🥉 一专 ${top3} 首 Top 3`, title: `同一张专辑有 ${top3} 首曲目打进 Hot 100 Top 3` });
  if (top5 >= 3) badges.push({ id: 'top5-n', tone: 'blue', label: `🎖️ 一专 ${top5} 首 Top 5`, title: `同一张专辑有 ${top5} 首曲目打进 Hot 100 Top 5` });
  if (top10 >= 3) badges.push({ id: 'top10-n', tone: 'green', label: `🔟 一专 ${top10} 首 Top 10`, title: `同一张专辑有 ${top10} 首曲目打进 Hot 100 Top 10；现实：Taylor Swift《Midnights》《TTPD》各 10 首、Drake《Certified Lover Boy》9 首、Michael Jackson《Thriller》7 首` });
  return { trackTotal, chartedTracks, no1, top3, top5, top10, allTracksCharted, badges };
}

export interface AlbumTrackChartRow {
  trackId: string; trackNo: number; title: string; source: 'single' | 'cut' | null;
  lastPos: number | null; peak: number | null; weeks: number; totalPoints: number; releaseId?: string; recurrent?: boolean; run: number[];
  userScore5: number; // r97：RYM 式 5 分制用户评分（两位小数，如 3.06）
}
/** r96：专辑页每首曲目的 Hot 100 明细（正式单曲 + 无需电台自行入榜的专辑收录曲；自行入榜曲目不占发行栏） */
export function albumTrackChartRows(s: GameState, rel: Release): AlbumTrackChartRow[] {
  if (rel.kind !== 'album' || rel.editionType || rel.compilation || rel.category === 'dvd') return [];
  const proj = rel.projectId ? s.projects.find((p) => p.id === rel.projectId) : undefined;
  if (!proj || proj.type === 'single' || proj.variant === 'live') return [];
  const tracks = proj.tracks ?? [];
  const avgAppeal = tracks.length ? tracks.reduce((t, x: any) => t + ((x.quality ?? 65) * 0.55 + (x.hook ?? 65) * 0.45), 0) / tracks.length : 65;
  const albumUser = rel.review?.userScore;
  return tracks.map((tr, i) => {
    const sr = s.releases.find((r) => r.kind === 'single' && r.launched && !r.editionType && r.projectId === rel.projectId && r.trackIds[0] === tr.id);
    const cut = rel.albumCutChart?.[tr.id];
    const peakCandidates = [sr?.peakSingle, cut?.peak].filter((x): x is number => x != null);
    const peak = peakCandidates.length ? Math.min(...peakCandidates) : null;
    const source: 'single' | 'cut' | null = sr && sr.peakSingle != null ? 'single' : cut && cut.peak != null ? 'cut' : sr ? 'single' : null;
    const lastPos = sr ? (sr.recurrent ? null : sr.lastSinglePos ?? null) : (cut && !cut.recurrent ? cut.lastPos ?? null : null);
    const weeks = Math.max(sr?.weeksOnChart ?? 0, cut?.weeks ?? 0);
    const totalPoints = (sr?.totalPoints ?? 0) + (cut?.totalPoints ?? 0);
    const run = (sr?.chartRun ?? []).map((x) => x.pos).slice(-8);
    // RYM 式 5 分制用户评分：以专辑用户评分（1–9.9 换算 0.5–4.95）为基准，按曲目质量/抓耳相对专辑均值的差值加减，保留两位小数
    const trAny: any = tr;
    const appeal = (trAny.quality ?? 65) * 0.55 + (trAny.hook ?? 65) * 0.45;
    const rawScore = albumUser != null && albumUser > 0
      ? albumUser / 2 + ((appeal - avgAppeal) / 100) * 2.2
      : 0.7 + (appeal / 100) * 3.8;
    const userScore5 = Math.round(Math.min(5, Math.max(0.5, rawScore)) * 100) / 100;
    return { trackId: tr.id, trackNo: tr.trackNo ?? i + 1, title: tr.title, source, lastPos, peak, weeks, totalPoints, releaseId: sr?.id, recurrent: sr ? !!sr.recurrent : !!cut?.recurrent, run, userScore5 };
  });
}

export type { AccumEntry, AllTimeEntry };
