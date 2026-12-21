/* 日本企划：独立的「日本连发企划」——玩家为旗下艺人挑选已录制好的单曲 / 专辑 / 现场专辑 / 混音专辑，
 * 按 1–4 周间隔排成第 1 弹、第 2 弹……自动连续发行，配合日本专属的连发里程碑（3/6/12 弹）与卖气系统。
 * 与回归企划（Era Plan）分开管理，避免混在一起不知道怎么用。 */
import type { GameState, JapanPlanItem, JapanRenpatsuPlan, Project, Track } from './types';
import type { Rng } from './rng';
import { clamp } from './rng';
import { news } from './releases';
import { createSingleRelease, createAlbumRelease, findReleaseById } from './releases';
import { isTrackSingled } from './projects';

export type JapanWorkKind = 'single' | 'album' | 'live' | 'remix';

export interface JapanWorkOption {
  key: string;
  kind: JapanWorkKind;
  projectId: string;
  trackId?: string;
  title: string;
  projectTitle: string;
  quality: number;
  source: string;
}

export interface JapanPlanInput {
  artistId: string;
  title?: string;
  intervalWeeks: number;
  startDelayWeeks: number;
  items: { kind: JapanWorkKind; projectId: string; trackId?: string }[];
}

const KIND_LABEL: Record<JapanWorkKind, string> = { single: '单曲', album: '专辑/EP', live: '现场专辑', remix: '混音专辑' };

function trackScore(t: Track): number {
  return Math.round((t.hook ?? 60) * 0.4 + (t.quality ?? 60) * 0.6);
}

/** 某艺人当前已录制、可用于日本连发的作品池（待发行单曲 / 待发行专辑·EP·现场·混音 / 可打单曲目） */
export function japanWorkPool(s: GameState, artistId: string): JapanWorkOption[] {
  const out: JapanWorkOption[] = [];
  for (const p of s.projects) {
    if (p.artistId !== artistId || p.status === 'abandoned' || p.status === 'recording') continue;
    const tracks = p.tracks ?? [];
    const avgQ = tracks.length ? Math.round(tracks.reduce((t, x) => t + trackScore(x), 0) / tracks.length) : 60;
    const t0 = tracks[0];
    const isSingleProject = p.type === 'single';
    if (p.status === 'finished' && isSingleProject && t0) {
      if (!isTrackSingled(s, p, t0)) out.push({ key: `single:${p.id}:${t0.id}`, kind: 'single', projectId: p.id, trackId: t0.id, title: t0.title, projectTitle: p.title, quality: trackScore(t0), source: '待发行单曲' });
      continue;
    }
    if (isSingleProject) continue;
    const albumRel = p.releaseId ? findReleaseById(s, p.releaseId) : undefined;
    const albumScheduled = !!p.releaseId;
    const albumLaunched = !!albumRel?.launched;
    // 待发行专辑 / EP / 现场专辑 / 混音专辑（尚未定档）
    if (p.status === 'finished' && !albumScheduled) {
      const kind: JapanWorkKind = p.variant === 'live' ? 'live' : p.variant === 'remix' ? 'remix' : 'album';
      const source = kind === 'live' ? '待发行现场专辑' : kind === 'remix' ? '待发行混音专辑' : p.type === 'ep' ? '待发行EP' : '待发行专辑';
      out.push({ key: `${kind}:${p.id}`, kind, projectId: p.id, title: p.title, projectTitle: p.title, quality: avgQ, source });
    }
    // 现场专辑不可拆单曲（r51 守卫）
    if (p.variant === 'live') continue;
    // 已定档未上线的专辑：不允许插入先行/后续单曲，等待上线
    if (albumScheduled && !albumLaunched) continue;
    const preCount = p.preSinglesReleased ?? 0;
    if (!albumScheduled && preCount >= 3) continue; // 先行曲名额已满
    for (const t of tracks) {
      if (isTrackSingled(s, p, t)) continue;
      const source = albumLaunched ? '后续单曲' : '先行单曲';
      out.push({ key: `single:${p.id}:${t.id}`, kind: 'single', projectId: p.id, trackId: t.id, title: t.title, projectTitle: p.title, quality: trackScore(t), source });
    }
  }
  const order: Record<string, number> = {
    '待发行单曲': 0, '待发行专辑': 1, '待发行EP': 1, '待发行现场专辑': 1, '待发行混音专辑': 1, '后续单曲': 2, '先行单曲': 3,
  };
  return out.sort((a, b) => (order[a.source] ?? 9) - (order[b.source] ?? 9));
}

export function activeJapanPlanOf(s: GameState, artistId: string): JapanRenpatsuPlan | undefined {
  return (s.japanPlans ?? []).find((p) => p.artistId === artistId && p.active);
}

export function createJapanPlan(d: GameState, _rng: Rng, input: JapanPlanInput): { ok: boolean; error?: string; message?: string; plan?: JapanRenpatsuPlan } {
  const artist = d.artists.find((a) => a.id === input.artistId);
  if (!artist) return { ok: false, error: '找不到艺人' };
  if (activeJapanPlanOf(d, artist.id)) return { ok: false, error: `${artist.name} 已有进行中的日本连发企划，请等它结束或先取消。` };
  const rawItems = input.items ?? [];
  if (rawItems.length === 0) return { ok: false, error: '请至少选择 1 个作品加入连发队列' };
  if (rawItems.length > 12) return { ok: false, error: '日本连发企划最多排 12 弹（3 / 6 / 12 弹里程碑）' };
  const intervalWeeks = clamp(Math.round(input.intervalWeeks || 2), 1, 4);
  const startDelay = clamp(Math.round(input.startDelayWeeks || 1), 1, 8);
  const pool = japanWorkPool(d, artist.id);
  const poolMap = new Map(pool.map((o) => [o.key, o]));
  const seen = new Set<string>();
  const firstTarget = d.date.absWeek + startDelay;
  const items: JapanPlanItem[] = [];
  for (let i = 0; i < rawItems.length; i++) {
    const it = rawItems[i];
    const key = `${it.kind}:${it.projectId}${it.kind === 'single' ? `:${it.trackId ?? ''}` : ''}`;
    const opt = poolMap.get(key);
    if (!opt) return { ok: false, error: `第 ${i + 1} 弹不可用：对应作品可能已发行、尚未完成或曲目已经打过单。` };
    if (seen.has(key)) return { ok: false, error: `第 ${i + 1} 弹重复选择了《${opt.title}》。` };
    seen.add(key);
    items.push({
      id: `jpi${d.seq++}`, kind: opt.kind, projectId: opt.projectId, trackId: opt.trackId,
      title: opt.title, quality: opt.quality, targetAbsWeek: firstTarget + i * intervalWeeks, done: false,
    });
  }
  const plan: JapanRenpatsuPlan = {
    id: `jp${d.seq++}`, artistId: artist.id,
    title: input.title?.trim() || `${artist.name} 日本连发企划`,
    startAbsWeek: firstTarget, intervalWeeks, active: true, createdAbsWeek: d.date.absWeek, items,
  };
  (d.japanPlans ??= []).push(plan);
  news(d, `🇯🇵 ${artist.name} 启动「${plan.title}」（${items.length} 连发）`, 'info',
    `日本专属连发企划已排期：${items.map((it, i) => `第 ${i + 1} 弹《${it.title}》（${KIND_LABEL[it.kind]}·第 ${it.targetAbsWeek - d.date.absWeek} 周）`).join('、')}。每 ${intervalWeeks} 周自动发行一弹，配合 3 / 6 / 12 弹里程碑与日本卖气；间隔 ≤1 周容易被判赶工透支。`,
    'player', '🇯🇵');
  return { ok: true, plan, message: `${artist.name} 的日本连发企划已启动：共 ${items.length} 弹，第 1 弹将在 ${startDelay} 周后发行。` };
}

export function cancelJapanPlan(d: GameState, planId: string): { ok: boolean; error?: string; message?: string } {
  const plan = (d.japanPlans ?? []).find((p) => p.id === planId);
  if (!plan) return { ok: false, error: '找不到该日本企划' };
  if (!plan.active) return { ok: false, error: '该企划已经结束' };
  plan.active = false;
  plan.endedReason = '玩家取消';
  for (const it of plan.items) {
    if (!it.done) { it.done = true; it.cancelled = true; it.note = '企划已取消'; }
  }
  const artist = d.artists.find((a) => a.id === plan.artistId);
  news(d, `🚫 ${artist?.name ?? '艺人'} 取消日本连发企划「${plan.title}」`, 'info', `未发行的后续弹次已取消，已发行的作品不受影响。`, 'player', '🚫');
  return { ok: true, message: '已取消该日本连发企划。' };
}

/** 每周执行：到期的弹次自动发行单曲 / 专辑 / 现场专辑 / 混音专辑 */
export function executeJapanPlans(s: GameState, rng: Rng): void {
  const plans = s.japanPlans;
  if (!plans || plans.length === 0) return;
  const absWeek = s.date.absWeek;
  for (const plan of plans) {
    if (!plan.active) continue;
    const artist = s.artists.find((a) => a.id === plan.artistId);
    if (!artist) { plan.active = false; plan.endedReason = '艺人已离队'; continue; }
    if (artist.rehab) {
      for (const it of plan.items) if (!it.done && !it.cancelled && it.targetAbsWeek <= absWeek) it.targetAbsWeek = absWeek + 1;
      continue;
    }
    for (const it of plan.items) {
      if (it.done || it.cancelled || it.targetAbsWeek > absWeek) continue;
      const p = s.projects.find((x) => x.id === it.projectId);
      if (!p) { it.done = true; it.cancelled = true; it.note = '企划不存在，已取消'; continue; }
      if (it.kind === 'single') {
        if (p.status !== 'finished' && p.status !== 'released') { it.targetAbsWeek = absWeek + 1; it.note = '企划尚未完成，顺延 1 周'; continue; }
        const res = createSingleRelease(s, rng, p.id, it.trackId ?? '', { salesPlan: 'wide', campaignAuto: true });
        if (res.ok && res.release) {
          it.done = true; it.releaseId = res.release.id; it.title = res.release.title;
          const shotNo = plan.items.filter((x) => x.done && !x.cancelled).length;
          it.note = `已作为第 ${shotNo} 弹发行`;
          news(s, `🇯🇵 日本连发企划「${plan.title}」第 ${shotNo} 弹：《${res.release.title}》发行`, 'good',
            `${artist.name} 的日本连发企划按排期推出第 ${shotNo} 弹（${KIND_LABEL[it.kind]}）《${res.release.title}》。4 周内连续发行会计入同一连发企划，冲击 3 / 6 / 12 弹里程碑；注意别赶工透支卖气。`,
            'player', '🇯🇵');
        } else {
          it.done = true; it.cancelled = true; it.note = `发行失败：${res.error ?? '未知原因'}`;
          news(s, `⚠️ 日本连发企划「${plan.title}」弹次未能发行`, 'bad', `《${it.title}》自动发行失败：${res.error ?? '未知原因'}。该弹已跳过。`, 'player', '⚠️');
        }
      } else {
        if (p.releaseId) { it.done = true; it.cancelled = true; it.note = '该专辑已发行过，已跳过'; continue; }
        if (p.status !== 'finished') { it.targetAbsWeek = absWeek + 1; it.note = '企划尚未完成，顺延 1 周'; continue; }
        const res = createAlbumRelease(s, rng, p.id, { campaignAuto: true });
        if (res.ok && res.release) {
          it.done = true; it.releaseId = res.release.id; it.title = res.release.title;
          const shotNo = plan.items.filter((x) => x.done && !x.cancelled).length;
          it.note = `已作为第 ${shotNo} 弹发行`;
          news(s, `🇯🇵 日本连发企划「${plan.title}」第 ${shotNo} 弹：《${res.release.title}》发行`, 'good',
            `${artist.name} 的日本连发企划按排期推出第 ${shotNo} 弹（${KIND_LABEL[it.kind]}）《${res.release.title}》。4 周内连续发行会计入同一连发企划，冲击 3 / 6 / 12 弹里程碑；注意别赶工透支卖气。`,
            'player', '🇯🇵');
        } else {
          it.done = true; it.cancelled = true; it.note = `发行失败：${res.error ?? '未知原因'}`;
          news(s, `⚠️ 日本连发企划「${plan.title}」弹次未能发行`, 'bad', `《${it.title}》自动发行失败：${res.error ?? '未知原因'}。该弹已跳过。`, 'player', '⚠️');
        }
      }
    }
    const pending = plan.items.filter((it) => !it.done && !it.cancelled).length;
    if (pending === 0) {
      const okCount = plan.items.filter((it) => it.done && !it.cancelled).length;
      plan.active = false;
      plan.endedReason = okCount > 0 ? '全部连发作品已发行' : '没有成功发行的弹次';
      news(s, `🏁 ${artist.name}「${plan.title}」${plan.endedReason}`, okCount > 0 ? 'good' : 'info', `共排期 ${plan.items.length} 弹，成功发行 ${okCount} 弹。日本连发纪录与卖气变化可在「日本企划」页查看。`, 'player', '🏁');
    }
  }
  if (plans.length > 30) s.japanPlans = plans.slice(-30);
}
