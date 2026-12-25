/* r96：艺人嗓音状况（倒嗓）与演出 / 现场专辑联动
 * 现实参考：Whitney Houston / Mariah Carey 后期倒嗓，高音吃力、现场口碑与票房受损；
 * Celine Dion / Madonna 半开麦或不开麦保嗓、延长演艺寿命；Britney / Beyoncé 高强度舞蹈下预录 / 半开麦。
 * 诱因：年龄增长、巡演过密（全开麦最伤）、药物成瘾、酗酒、失眠 / 抑郁 / 过度劳累、长期作息不规律；休养 / 长假 / 戒断可恢复。 */
import type { Artist, GameState, TourVocalMode } from './types';
import { clamp } from './rng';
import { addCondition, hasCondition } from './conditions';

export function ensureVocalCondition(a: Artist): number {
  if (a.vocalCondition == null || !Number.isFinite(a.vocalCondition)) {
    const age = Number.isFinite(a.age) ? a.age : 25;
    const stress = Number.isFinite(a.stress) ? a.stress : 20;
    a.vocalCondition = clamp(Math.round(90 - Math.max(0, age - 24) * 1.15 - stress * 0.08), 32, 94);
  }
  return clamp(a.vocalCondition, 0, 100);
}

export interface VocalStateInfo { value: number; label: string; tone: 'good' | 'mid' | 'warn' | 'bad'; desc: string; }
export function vocalStateInfo(a: Artist): VocalStateInfo {
  const v = ensureVocalCondition(a);
  if (v >= 80) return { value: v, label: '嗓音清亮', tone: 'good', desc: '声带状态极佳：全开麦现场稳定，演唱会号召力强。' };
  if (v >= 62) return { value: v, label: '状态良好', tone: 'good', desc: '嗓音在线，全开麦无碍。' };
  if (v >= 45) return { value: v, label: '略有疲劳', tone: 'mid', desc: '高音与连场开始吃力，密集巡演或烟酒作息会加速倒嗓。' };
  if (v >= 30) return { value: v, label: '倒嗓边缘', tone: 'warn', desc: '声带疲劳明显：全开麦现场评分与票房下滑，建议休养或改半开麦 / 预录保嗓。' };
  return { value: v, label: '严重倒嗓', tone: 'bad', desc: '嗓音已明显受损：全开麦容易翻车、演唱会难卖，需长假 / 声带手术并考虑半开麦或不开麦。' };
}

/** 演出姿态对嗓音消耗与现场表现的修正（结合艺人当前嗓音状况） */
export function vocalLiveModifier(a: Artist, mode: TourVocalMode): { ratingMod: number; demandMult: number; strainMult: number } {
  const v = ensureVocalCondition(a);
  if (mode === 'live') {
    const ratingMod = v >= 78 ? 2 : v >= 58 ? 0 : v >= 40 ? -5 : -11;
    const demandMult = v >= 72 ? 1.04 : v >= 52 ? 1 : v >= 38 ? 0.9 : 0.76;
    return { ratingMod, demandMult, strainMult: 1 };
  }
  if (mode === 'half') {
    const ratingMod = v >= 50 ? 1 : -3;
    const demandMult = v >= 35 ? 1 : 0.93;
    return { ratingMod, demandMult, strainMult: 0.35 };
  }
  if (mode === 'lipsync') {
    return { ratingMod: v < 40 ? 2 : 0, demandMult: v >= 35 ? 0.99 : 0.95, strainMult: 0.12 };
  }
  return { ratingMod: 0, demandMult: 0.96, strainMult: 0.1 };
}

/** 每周嗓音漂移：年龄 / 巡演密度 / 演出姿态 / 成瘾与作息条件；休养恢复；过低时触发「声带受损」条件 */
export function weeklyVocalDrift(s: GameState, artist: Artist): { before: number; after: number; delta: number; damagedNow: boolean } {
  const before = ensureVocalCondition(artist);
  let delta = 0;
  const age = Number.isFinite(artist.age) ? artist.age : 25;
  // 年龄自然退化
  if (age >= 30) delta -= 0.035 * Math.sqrt(age - 28);
  else if (age >= 24) delta -= 0.01;
  // 生活方式 / 成瘾 / 作息（慢性和暂时状态）
  if (hasCondition(artist, 'addiction')) delta -= 0.28;
  if (hasCondition(artist, 'alcohol')) delta -= 0.20;
  if (hasCondition(artist, 'insomnia')) delta -= 0.10;
  if (hasCondition(artist, 'burnout') || hasCondition(artist, 'depression')) delta -= 0.07;
  if (hasCondition(artist, 'vocal_damage')) delta -= 0.05;
  if (hasCondition(artist, 'sober')) delta += 0.12;
  // 巡演：密集巡演更伤；全开麦最耗嗓，半开麦 / 预录大幅保护
  const tour: any = artist.tourId ? (s.tours ?? []).find((t: any) => t.id === artist.tourId) : undefined;
  const touring = !!tour && (tour.status === 'active' || tour.status === 'rehearsal');
  if (touring) {
    const mode: TourVocalMode = tour.vocalMode ?? 'live';
    const baseStrain = mode === 'live' ? 0.42 : mode === 'half' ? 0.12 : mode === 'lipsync' ? 0.02 : 0.0;
    const showCount = Array.isArray(tour.showLogs) ? tour.showLogs.length : 0;
    const density = clamp(1 + Math.max(0, showCount - 10) / 60 + (artist.booking ? 0.25 : 0), 0.85, 1.9);
    delta -= baseStrain * density;
  } else {
    const resting = artist.assignment === 'rest' || artist.assignment === 'vacation';
    if (resting) delta += artist.assignment === 'vacation' ? 0.42 : 0.28;
    else delta += 0.06;
    if (resting && (artist.stress ?? 0) < 30) delta += 0.08;
  }
  if (age < 27) delta += 0.06;
  const after = clamp(before + delta, 0, 100);
  artist.vocalCondition = Math.round(after * 10) / 10;
  let damagedNow = false;
  if (artist.vocalCondition < 32 && !hasCondition(artist, 'vocal_damage') && !hasCondition(artist, 'sober')) {
    addCondition(artist, 'vocal_damage', s.date.absWeek);
    damagedNow = true;
  }
  return { before, after: artist.vocalCondition, delta, damagedNow };
}
