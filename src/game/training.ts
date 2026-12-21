/* 艺人训练系统：给旗下艺人报班特训（声乐 / 舞台 / 写作 / 魅力 / 全能集训），按周付费、按周成长。
 * 成长受天赋潜力（growth）、当前水平（越高越难涨）、快乐度影响，并消耗少量体力、增加压力；每周自动结算并在完成时发新闻。 */
import type { Artist, FinanceReport, GameState } from './types';
import { clamp, type Rng } from './rng';
import { dollarScale } from './eras';
import { news } from './releases';

export type TrainingStat = 'vocal' | 'writing' | 'stage' | 'charm';

export interface TrainingCourseDef {
  id: string; name: string; icon: string; stat: TrainingStat | 'all'; desc: string; weeklyCostBase: number; gainBase: number; stress: number;
}

export const TRAINING_COURSES: TrainingCourseDef[] = [
  { id: 'vocal', name: '声乐特训', icon: '🎤', stat: 'vocal', desc: '系统声乐训练（气息 / 音准 / 混声）：提升唱功；唱功越高越难涨。', weeklyCostBase: 2000, gainBase: 1.25, stress: 1.4 },
  { id: 'stage', name: '舞台表现课', icon: '🕺', stat: 'stage', desc: '台风、走位与现场互动训练：提升舞台表现，巡演与现场更稳。', weeklyCostBase: 1800, gainBase: 1.2, stress: 1.6 },
  { id: 'writing', name: '词曲创作工坊', icon: '✍️', stat: 'writing', desc: '与资深词曲作者一起写歌改稿：提升创作能力，作品质量与词曲分成受益。', weeklyCostBase: 1800, gainBase: 1.15, stress: 1.2 },
  { id: 'charm', name: '魅力与形体', icon: '✨', stat: 'charm', desc: '形体、镜头感与气质训练：提升魅力，通告、代言与吸粉更强。', weeklyCostBase: 2000, gainBase: 1.15, stress: 1.5 },
  { id: 'all', name: '全能集训营', icon: '🎓', stat: 'all', desc: '唱功 / 创作 / 舞台 / 魅力四项同步特训：单项涨幅较低、费用较高，适合全面打磨新人。', weeklyCostBase: 5500, gainBase: 0.58, stress: 2.2 },
];

export function trainingCourse(id: string): TrainingCourseDef | undefined {
  return TRAINING_COURSES.find((c) => c.id === id);
}

export const TRAINING_STAT_LABEL: Record<TrainingStat | 'all', string> = { vocal: '唱功', stage: '舞台', writing: '创作', charm: '魅力', all: '全能' };
export const TRAINING_STAT_KEYS: TrainingStat[] = ['vocal', 'writing', 'stage', 'charm'];

export function trainingWeeklyCost(course: TrainingCourseDef, year: number): number {
  return Math.round(course.weeklyCostBase * dollarScale(year) / 50) * 50;
}

export function startArtistTraining(d: GameState, artistId: string, courseId: string, weeks: number): { ok: boolean; error?: string; message?: string } {
  const a = d.artists.find((x) => x.id === artistId);
  if (!a) return { ok: false, error: '找不到艺人' };
  const c = trainingCourse(courseId);
  if (!c) return { ok: false, error: '未知的训练课程' };
  if (a.rehab) return { ok: false, error: '艺人正在休养/治疗中，暂时无法参加训练' };
  if (a.training) return { ok: false, error: `${a.name} 正在上「${a.training.name}」（还剩 ${a.training.weeksLeft} 周），完成后再报新课程` };
  const w = clamp(Math.round(weeks || 4), 1, 8);
  const weeklyCost = trainingWeeklyCost(c, d.date.year);
  if (d.label.cash < weeklyCost) return { ok: false, error: `现金不足：${c.name} 每周需要 $${weeklyCost.toLocaleString()}` };
  const keys = c.stat === 'all' ? TRAINING_STAT_KEYS : [c.stat];
  if (keys.every((k) => (a.stats[k] ?? 50) >= 99)) return { ok: false, error: `${a.name} 的${TRAINING_STAT_LABEL[c.stat]}已经达到上限 99，不需要再练了` };
  a.training = { courseId: c.id, name: c.name, icon: c.icon, stat: c.stat, weeksLeft: w, weeksTotal: w, weeklyCost, startAbsWeek: d.date.absWeek };
  news(d, `${c.icon} ${a.name} 报名「${c.name}」${w} 周特训`, 'info', `公司为 ${a.name} 安排为期 ${w} 周的${c.name}（每周 $${weeklyCost.toLocaleString()}，从制作预算列支）：训练期间每周结算成长并消耗少量体力。`, 'player', c.icon);
  return { ok: true, message: `${a.name} 已报名「${c.name}」${w} 周（每周 $${weeklyCost.toLocaleString()}），从下周起每周成长。` };
}

/** 每周结算训练进度（在 advanceWeek 的艺人周中调用） */
export function processArtistTraining(s: GameState, artist: Artist, report: FinanceReport, rng: Rng): void {
  const tr = artist.training;
  if (!tr) return;
  const c = trainingCourse(tr.courseId);
  if (!c) { artist.training = null; return; }
  const cost = tr.weeklyCost;
  report.costTotal += cost; report.production += cost; report.divisions.label.costs += cost;
  const pot = clamp((artist.growth ?? 50) / 100, 0.15, 1);
  const keys = c.stat === 'all' ? TRAINING_STAT_KEYS : [c.stat];
  const parts: string[] = [];
  for (const k of keys) {
    const cur = artist.stats[k] ?? 50;
    if (cur >= 99) continue;
    const headroom = clamp(1 - cur / 104, 0.03, 1); // 越高越难涨
    const gain = Math.max(0.04, c.gainBase * (0.42 + pot * 0.58) * headroom * (0.68 + artist.happiness / 220) * (1 - clamp(artist.stress / 320, 0, 0.4)) * rng.range(0.72, 1.32));
    const next = clamp(Math.round((cur + gain) * 100) / 100, 1, 99);
    artist.stats[k] = next;
    if (artist.kind === 'band' && artist.members.length > 0) {
      const lead = artist.members[0];
      if (lead?.stats) lead.stats[k] = clamp((lead.stats[k] ?? cur) + gain * 0.8, 1, 99);
    }
    parts.push(`${TRAINING_STAT_LABEL[k]} +${gain.toFixed(2)} → ${Math.round(next)}`);
  }
  artist.energy = clamp(artist.energy - 3, 0, 100);
  artist.stress = clamp(artist.stress + c.stress, 0, 100);
  artist.happiness = clamp(artist.happiness + 0.2, 0, 100);
  tr.weeksLeft -= 1;
  if (tr.weeksLeft <= 0) {
    news(s, `🎓 ${artist.name} 完成「${c.name}」特训`, 'good', `${tr.weeksTotal} 周训练结业（每周 $${cost.toLocaleString()}，累计 $${(cost * tr.weeksTotal).toLocaleString()}）：${parts.join('，') || '各项均已接近上限'}。`, 'player', '🎓');
    artist.training = null;
  }
}
