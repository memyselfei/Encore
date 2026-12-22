/* 限定组合：临时把 2–4 位旗下艺人组成一个限定组合，在活动期内录制合作单曲（全球同步发行，可排入日本连发企划）。 */
import type { GameState, Project, SpecialUnit, Track } from './types';
import { clamp, type Rng } from './rng';
import { dollarScale } from './eras';
import { news } from './releases';
import { FAN_CAP } from './artists';
import { genSongTitle } from './names';
import { randomCover } from './avatar';
import { contractRecordingBlocker } from './contracts';

export function activeUnitOf(s: GameState, artistId: string): SpecialUnit | undefined {
  return (s.units ?? []).find((u) => u.active && u.memberIds.includes(artistId));
}

export function createUnit(d: GameState, input: { name?: string; memberIds: string[]; weeks?: number }): { ok: boolean; error?: string; message?: string; unitId?: string } {
  const ids = Array.from(new Set(input.memberIds ?? []));
  if (ids.length < 2) return { ok: false, error: '限定组合至少需要 2 位旗下艺人' };
  if (ids.length > 4) return { ok: false, error: '限定组合最多 4 位成员' };
  const members = ids.map((id) => d.artists.find((a) => a.id === id)).filter((a): a is NonNullable<typeof a> => !!a);
  if (members.length !== ids.length) return { ok: false, error: '成员中有艺人已不在公司' };
  const busy = ids.find((id) => activeUnitOf(d, id));
  if (busy) return { ok: false, error: `${d.artists.find((a) => a.id === busy)?.name ?? '某位成员'} 已在活动的限定组合中，先等组合解散或到期。` };
  const cost = Math.round(20000 * dollarScale(d.date.year) / 100) * 100;
  if (d.label.cash < cost) return { ok: false, error: `现金不足：组建与宣传限定组合需要 $${cost.toLocaleString()}` };
  d.label.cash -= cost; d.label.totalCosts += cost;
  const weeks = clamp(Math.round(input.weeks ?? 26), 8, 52);
  const lead = members[0]!;
  const name = input.name?.trim() || (ids.length === 2 ? `${lead.name} & ${members[1]!.name}` : `${lead.name} 与伙伴们（限定组合）`);
  const unit: SpecialUnit = {
    id: `un${d.seq++}`, name, memberIds: ids, createdAbsWeek: d.date.absWeek, expiresAbsWeek: d.date.absWeek + weeks,
    active: true, weeks, singles: [],
  };
  (d.units ??= []).push(unit);
  for (const a of members) {
    a.buzz = clamp((a.buzz ?? 20) + 8, 0, 100);
    a.happiness = clamp(a.happiness + 4, 0, 100);
  }
  news(d, `👥 限定组合「${name}」成立！`, 'good', `${members.map((a) => a!.name).join(' × ')} 组成期间限定组合「${name}」（活动期 ${weeks} 周，组建宣传费 $${cost.toLocaleString()}）。限定组合可录制合作单曲：单曲全球同步发行（计入 Hot 100 / 各国榜单与日本 O 榜），并可作为日本连发弹次；到期自动解散。`, 'player', '👥');
  return { ok: true, unitId: unit.id, message: `限定组合「${name}」已成立！活动期 ${weeks} 周，可到日本企划页或制作企划查看并录制合作单曲。` };
}

export function disbandUnit(d: GameState, unitId: string): { ok: boolean; error?: string; message?: string } {
  const u = (d.units ?? []).find((x) => x.id === unitId);
  if (!u) return { ok: false, error: '找不到该限定组合' };
  if (!u.active) return { ok: false, error: '该限定组合已经解散' };
  u.active = false; u.endedReason = '提前解散';
  news(d, `👋 限定组合「${u.name}」提前解散`, 'info', `成员各自回归个人活动；已录制的限定单曲不受影响。`, 'player', '👋');
  return { ok: true, message: `限定组合「${u.name}」已解散。` };
}

/** 录制限定组合合作单曲：立即生成一个已完成的单曲企划（进入作品池 / 可排日本连发 / 可去筹备发行） */
export function recordUnitSingle(d: GameState, rng: Rng, unitId: string, titleInput?: string): { ok: boolean; error?: string; message?: string; projectId?: string } {
  const u = (d.units ?? []).find((x) => x.id === unitId);
  if (!u) return { ok: false, error: '找不到该限定组合' };
  if (!u.active) return { ok: false, error: '限定组合已解散或到期，无法再录制合作单曲' };
  const members = u.memberIds.map((id) => d.artists.find((a) => a.id === id)).filter(Boolean) as NonNullable<ReturnType<typeof d.artists.find>>[];
  if (members.length < 2) return { ok: false, error: '限定组合成员不足' };
  // r52：合约限制同样约束限定组合录音（经纪约无唱片发行权；专辑承诺已交齐但年限未到的艺人只能参加非录音活动）
  for (const m of members) {
    const blk = contractRecordingBlocker(m, d.date.absWeek);
    if (blk) return { ok: false, error: `${m.name} 当前不能参与录音：${blk}` };
  }
  const lead = members[0];
  const year = d.date.year;
  const cost = Math.round(30000 * dollarScale(year) / 100) * 100;
  if (d.label.cash < cost) return { ok: false, error: `现金不足：录制与制作限定单曲需要 $${cost.toLocaleString()}` };
  d.label.cash -= cost; d.label.totalCosts += cost;
  const genre = lead.genre;
  const used = new Set<string>([...d.releases.map((r) => r.title), ...d.projects.map((p) => p.title)]);
  const lang = /[\u4e00-\u9fff]/.test(d.label.name) || rng.chance(0.15) ? 'zh' : 'en';
  const title = titleInput?.trim() || genSongTitle(rng, { used, lang, genre });
  const avg = (k: 'vocal' | 'writing' | 'stage' | 'charm') => members.reduce((t, a) => t + (a.stats[k] ?? 55), 0) / members.length;
  const quality = Math.round(clamp(54 + (avg('writing') + avg('vocal')) * 0.2 + rng.range(-4, 9), 38, 96));
  const hook = Math.round(clamp(52 + (avg('charm') + avg('stage')) * 0.22 + rng.range(-4, 10), 38, 96));
  const track: Track = {
    id: `tk${d.seq++}`, title, trackNo: 1, quality, hook, durationSec: rng.int(185, 265),
    note: `限定组合「${u.name}」${members.map((a) => a.name).join(' × ')} 合作曲，成员人气叠加。`,
  };
  const project: Project = {
    id: `pr${d.seq++}`, artistId: lead.id, title, type: 'single', genre, theme: '友情', cover: randomCover(rng), status: 'finished',
    createdAbsWeek: d.date.absWeek, createdYear: year, weeksTotal: 1, weeksLeft: 0, progress: 100,
    producerId: d.producers[0]?.id ?? '', studioTier: 1, ghostWriter: false, approach: 'standard', explicitPlan: 'clean',
    cohesion: 84, funnel: 0, weeklyCost: 0, totalCost: cost, energyDrain: 0,
    notes: [{ absWeek: d.date.absWeek, year, week: d.date.week, text: `限定组合「${u.name}」合作单曲《${title}》录制完成（成员：${members.map((a) => a.name).join('、')}）。单曲全球同步发行，可排入日本连发企划。` }],
    trackCount: 1, tracks: [track], mastered: true, preHype: 16, autoRelease: false, preSinglesReleased: 0, tempoLabel: '', moodLabel: '',
  };
  d.projects.push(project);
  u.singles.push(project.id);
  for (const a of members) {
    a.buzz = clamp((a.buzz ?? 20) + 6, 0, 100);
    a.fans = Math.min(FAN_CAP, Math.round(a.fans * 1.01 + 300));
  }
  news(d, `🎵 限定组合「${u.name}」合作单曲《${title}》录制完成`, 'good', `由 ${members.map((a) => a.name).join(' × ')} 合唱，质量 ${quality} / 抓耳 ${hook}（制作费 $${cost.toLocaleString()}）。已进入「日本企划 → 已录制作品池」与制作企划待发行列表：可排入日本连发企划，或直接筹备发行——作品全球同步发行，计入 Hot 100 / 各国榜单 / 日本 O 榜。`, 'player', '🎵');
  return { ok: true, projectId: project.id, message: `限定单曲《${title}》已录制完成！可在日本企划作品池中排入连发，或去制作企划筹备发行。` };
}
