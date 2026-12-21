/* 艺人身心 / 公众状态系统（抑郁、药物成瘾、声带受损、丑闻封杀…） */
import { Artist, ArtistCondition } from './types';
import { Rng, clamp } from './rng';

export interface ConditionDef {
  id: string;
  name: string;
  icon: string;
  desc: string;
  chronic: boolean;
  tone: 'bad' | 'good';
  mods: {
    vocal?: number;
    writing?: number;
    stage?: number;
    charm?: number;
    progress?: number;
    creativityDrift?: number;
    energyDrift?: number;
    stressDrift?: number;
    happinessDrift?: number;
    fanGrowth?: number;
    salesMult?: number;
    radioRisk?: number;
  };
  treatmentHint: string;
}

export const CONDITION_DEFS: ConditionDef[] = [
  {
    id: 'burnout', name: '精疲力竭', icon: '🪫', chronic: false, tone: 'bad',
    desc: '长期连轴转把身体掏空了。演出与录音都会大打折扣，需要真正的休息。',
    treatmentHint: '安排 2–4 周休整或休假即可恢复',
    mods: { stage: 0.78, vocal: 0.88, progress: 0.6, energyDrift: -1.5, happinessDrift: -1.0 },
  },
  {
    id: 'depression', name: '抑郁', icon: '🌧️', chronic: true, tone: 'bad',
    desc: '情绪的黑洞。唱功、灵感与舞台魅力都会被拖累，严重时无法工作——就像惠特尼·休斯顿晚年经历的那样，需要专业治疗与支持。',
    treatmentHint: '需要心理咨询或康复疗养，硬撑不会好转',
    mods: { vocal: 0.8, writing: 0.8, stage: 0.72, charm: 0.85, progress: 0.55, creativityDrift: -1.2, energyDrift: -0.7, happinessDrift: -1.2, fanGrowth: 0.85 },
  },
  {
    id: 'addiction', name: '药物成瘾', icon: '💊', chronic: true, tone: 'bad',
    desc: '处方药或违禁药物已经失控。状态时好时坏，丑闻与演出取消风险大增，长期下去会毁掉嗓子与事业。',
    treatmentHint: '必须进入康复中心戒断；越拖越危险',
    mods: { vocal: 0.84, stage: 0.8, charm: 0.9, progress: 0.65, energyDrift: -0.9, stressDrift: 0.5, radioRisk: 0.5, fanGrowth: 0.9 },
  },
  {
    id: 'alcohol', name: '酗酒', icon: '🥃', chronic: true, tone: 'bad',
    desc: '酒精成了日常。状态起伏不定，酒后失态、酒驾被捕的风险明显上升。',
    treatmentHint: '进入康复中心戒酒，或长期休整配合心理治疗',
    mods: { vocal: 0.9, stage: 0.85, progress: 0.75, energyDrift: -0.5, stressDrift: 0.3, radioRisk: 0.45 },
  },
  {
    id: 'vocal_damage', name: '声带受损', icon: '🩹', chronic: true, tone: 'bad',
    desc: '声带结节或出血，高音上不去、现场频频走音。继续硬唱只会更糟。',
    treatmentHint: '尽早做声带手术并休养；也可长期禁声静养（很慢）',
    mods: { vocal: 0.62, stage: 0.7, progress: 0.7, stressDrift: 0.3 },
  },
  {
    id: 'anxiety', name: '舞台焦虑', icon: '😰', chronic: false, tone: 'bad',
    desc: '一上舞台或面对镜头就心慌手抖，现场型艺人尤其致命。',
    treatmentHint: '心理咨询 + 休整可缓解',
    mods: { stage: 0.62, charm: 0.9, stressDrift: 0.4 },
  },
  {
    id: 'writer_block', name: '创作瓶颈', icon: '✏️', chronic: false, tone: 'bad',
    desc: '灵感枯竭，写出来的东西自己都看不上。适合休息、采风或找搭档。',
    treatmentHint: '休整 / 休假 / 与创作伙伴合作可打破',
    mods: { writing: 0.68, progress: 0.85, creativityDrift: -1.0 },
  },
  {
    id: 'insomnia', name: '失眠', icon: '🌙', chronic: false, tone: 'bad',
    desc: '整夜睡不着，白天精神恍惚、情绪暴躁。',
    treatmentHint: '降低工作量、休整几周可恢复',
    mods: { energyDrift: -1.2, stressDrift: 0.5, progress: 0.85, vocal: 0.94 },
  },
  {
    id: 'inspired', name: '灵感迸发', icon: '💡', chronic: false, tone: 'good',
    desc: '才思泉涌，写歌如有神助。',
    treatmentHint: '趁热打铁，赶紧进棚！',
    mods: { writing: 1.18, creativityDrift: 1.5, progress: 1.12 },
  },
  {
    id: 'in_love', name: '热恋中', icon: '💞', chronic: false, tone: 'good',
    desc: '沉浸在甜蜜恋情里，镜头前光彩照人，写情歌也格外动人。',
    treatmentHint: '顺其自然（也要小心狗仔）',
    mods: { charm: 1.12, stage: 1.06, writing: 1.06, happinessDrift: 0.6 },
  },
  {
    id: 'sober', name: '重获新生', icon: '🌅', chronic: false, tone: 'good',
    desc: '走出阴霾、重新站上舞台。公众带着敬意与同情支持你的回归，唱歌比以前更有力量。',
    treatmentHint: '康复后的宝贵礼物，好好珍惜',
    mods: { vocal: 1.06, stage: 1.08, charm: 1.08, stressDrift: -0.6, fanGrowth: 1.15, progress: 1.05 },
  },
  {
    id: 'legend', name: '传奇地位', icon: '👑', chronic: false, tone: 'good',
    desc: '你的名字已是一个时代的注脚。舞台气场与号召力无可替代。',
    treatmentHint: '保持体面，别晚节不保',
    mods: { stage: 1.1, charm: 1.1, salesMult: 1.05, fanGrowth: 1.05 },
  },
];

export const CONDITION_MAP: Record<string, ConditionDef> = Object.fromEntries(CONDITION_DEFS.map((c) => [c.id, c]));

export function hasCondition(a: Artist, id: string): boolean {
  return (a.conditions ?? []).some((c) => c.id === id);
}

export function addCondition(a: Artist, id: string, absWeek: number): ArtistCondition | null {
  const def = CONDITION_MAP[id];
  if (!def) return null;
  a.conditions = a.conditions ?? [];
  if (a.conditions.some((c) => c.id === id)) return null;
  const cond: ArtistCondition = { id, name: def.name, icon: def.icon, desc: def.desc, severity: id === 'in_love' || id === 'inspired' || id === 'legend' ? 1 : 2, chronic: def.chronic, weeks: 0, sinceAbsWeek: absWeek, tone: def.tone };
  a.conditions.push(cond);
  return cond;
}

export function removeCondition(a: Artist, id: string): void {
  if (!a.conditions) return;
  a.conditions = a.conditions.filter((c) => c.id !== id);
}

/** 状态对各项能力的综合乘数 */
export function conditionMods(a: Artist): { vocal: number; writing: number; stage: number; charm: number; progress: number; creativityDrift: number; energyDrift: number; stressDrift: number; happinessDrift: number; fanGrowth: number; salesMult: number; severe: boolean } {
  const out = { vocal: 1, writing: 1, stage: 1, charm: 1, progress: 1, creativityDrift: 0, energyDrift: 0, stressDrift: 0, happinessDrift: 0, fanGrowth: 1, salesMult: 1, severe: false };
  for (const c of a.conditions ?? []) {
    const m = CONDITION_MAP[c.id]?.mods;
    if (!m) continue;
    out.vocal *= m.vocal ?? 1;
    out.writing *= m.writing ?? 1;
    out.stage *= m.stage ?? 1;
    out.charm *= m.charm ?? 1;
    out.progress *= m.progress ?? 1;
    out.creativityDrift += m.creativityDrift ?? 0;
    out.energyDrift += m.energyDrift ?? 0;
    out.stressDrift += m.stressDrift ?? 0;
    out.happinessDrift += m.happinessDrift ?? 0;
    out.fanGrowth *= m.fanGrowth ?? 1;
    out.salesMult *= m.salesMult ?? 1;
  }
  out.severe = ['depression', 'addiction', 'alcohol', 'vocal_damage', 'burnout'].some((id) => hasCondition(a, id) && (CONDITION_MAP[id]?.tone === 'bad'));
  return out;
}

/** 有效能力值（叠加状态后，0–99） */
export function effectiveStats(a: Artist): { vocal: number; writing: number; stage: number; charm: number } {
  const m = conditionMods(a);
  return {
    vocal: clamp(Math.round(a.stats.vocal * m.vocal), 5, 99),
    writing: clamp(Math.round(a.stats.writing * m.writing), 5, 99),
    stage: clamp(Math.round(a.stats.stage * m.stage), 5, 99),
    charm: clamp(Math.round(a.stats.charm * m.charm), 5, 99),
  };
}

export interface TreatmentDef {
  id: string;
  name: string;
  icon: string;
  target: string[];
  kind: 'rehab' | 'therapy' | 'surgery' | 'vacation';
  weeks: number;
  upfrontCostBase: number; // 2020 美元
  weeklyCostBase: number;
  desc: string;
}

export const TREATMENTS: TreatmentDef[] = [
  // r57：参考玩家反馈「1970 年代戒酒治疗每周要花 1 万美元，直接拖垮公司」与美国住院戒断自费区间（30–60 天约 $30k–$60k，2020 美元）：首期 $65k + $6k/周（6 周合计约 $101k）下调为 $38k + $4k/周（合计约 $62k），效果不变
  { id: 'rehab', name: '康复中心戒断疗程', icon: '🏥', target: ['addiction', 'alcohol', 'depression'], kind: 'rehab', weeks: 6, upfrontCostBase: 38000, weeklyCostBase: 4000, desc: '停工 6 周进入专业康复中心：戒断、心理治疗与健康重建（首期 $38k + 每周 $4k，按年代通胀折算）。出营后状态大幅恢复，并获得「重获新生」正面状态。' },
  { id: 'therapy', name: '心理咨询疗程', icon: '🛋️', target: ['depression', 'anxiety', 'insomnia', 'burnout'], kind: 'therapy', weeks: 4, upfrontCostBase: 6000, weeklyCostBase: 1000, desc: '停工 4 周接受定期心理咨询与作息调整，逐步走出抑郁、焦虑与失眠。' },
  { id: 'surgery', name: '声带手术 + 禁声休养', icon: '🩺', target: ['vocal_damage'], kind: 'surgery', weeks: 5, upfrontCostBase: 35000, weeklyCostBase: 2000, desc: '停工 5 周手术并严格禁声休养，根治声带受损。' },
  { id: 'vacation', name: '长假疗养', icon: '🏝️', target: ['burnout', 'insomnia', 'anxiety', 'writer_block', 'depression'], kind: 'vacation', weeks: 3, upfrontCostBase: 8000, weeklyCostBase: 1000, desc: '停工 3 周彻底离开工作去度假采风：大幅恢复体力、缓解压力与灵感枯竭（重度抑郁/成瘾仅靠度假无效）。' },
];

export const TREATMENT_MAP: Record<string, TreatmentDef> = Object.fromEntries(TREATMENTS.map((t) => [t.id, t]));

/** 每周状态演化：新增触发检查 + 自然恢复 + 倒计时 */
export function weeklyConditions(s: { date: { absWeek: number } }, a: Artist, rng: Rng, isAutoManaged: boolean): { news: string[] } {
  const abs = s.date.absWeek;
  const notes: string[] = [];
  a.conditions = a.conditions ?? [];
  for (const c of a.conditions) c.weeks += 1;

  // 处理治疗计划
  if (a.rehab) {
    a.rehab.weeksLeft -= 1;
    a.energy = clamp(a.energy + 2, 0, 100);
    a.stress = clamp(a.stress - 3, 0, 100);
    if (a.rehab.weeksLeft <= 0) {
      const plan = a.rehab;
      a.rehab = null;
      if (plan.kind === 'rehab') {
        for (const id of ['addiction', 'alcohol', 'depression']) removeCondition(a, id);
        addCondition(a, 'sober', abs);
        a.happiness = clamp(Math.max(a.happiness, 62), 0, 100);
        a.loyalty = clamp(a.loyalty + 10, 0, 100);
        a.energy = clamp(a.energy + 25, 0, 100);
        a.stress = clamp(a.stress - 25, 0, 100);
        notes.push(`${a.name} 完成康复疗程出院！状态焕然一新，获得了「重获新生」状态。`);
      } else if (plan.kind === 'therapy') {
        for (const id of ['depression', 'anxiety', 'insomnia', 'burnout']) removeCondition(a, id);
        a.happiness = clamp(a.happiness + 18, 0, 100);
        a.stress = clamp(a.stress - 20, 0, 100);
        notes.push(`${a.name} 完成了心理咨询疗程，情绪明显好转。`);
      } else if (plan.kind === 'surgery') {
        removeCondition(a, 'vocal_damage');
        a.energy = clamp(a.energy + 10, 0, 100);
        notes.push(`${a.name} 的声带手术非常成功，术后恢复良好，嗓子又能飙高音了！`);
      } else if (plan.kind === 'vacation') {
        removeCondition(a, 'burnout');
        removeCondition(a, 'insomnia');
        removeCondition(a, 'anxiety');
        removeCondition(a, 'writer_block');
        a.energy = clamp(a.energy + 30, 0, 100);
        a.stress = clamp(a.stress - 25, 0, 100);
        a.happiness = clamp(a.happiness + 15, 0, 100);
        a.creativity = clamp(a.creativity + 25, 0, 100);
        notes.push(`${a.name} 结束长假归来，精神饱满、灵感满满。`);
      } else if (plan.kind === 'jail') {
        notes.push(`${a.name} 刑满获释，重新回到公众视野。`);
        addCondition(a, 'depression', abs);
      }
    }
    return { news: notes };
  }

  // 自然恢复（非慢性状态）
  const goodMood = a.stress < 42 && a.happiness > 55 && a.energy > 50;
  for (const c of [...a.conditions]) {
    const def = CONDITION_MAP[c.id];
    if (!def) continue;
    if (def.tone === 'good') {
      const limit = c.id === 'sober' ? 26 : c.id === 'legend' ? 999 : 12;
      if (c.weeks > limit) removeCondition(a, c.id);
      continue;
    }
    if (def.chronic) continue;
    if (goodMood && c.weeks >= 3 && rng.chance(0.34)) {
      removeCondition(a, c.id);
      notes.push(`${a.name} 的状态好转，「${def.name}」已经恢复。`);
    }
  }

  // 新增检查
  const has = (id: string) => a.conditions!.some((c) => c.id === id);
  const traits = a.traits ?? [];
  const isBand = a.kind === 'band';
  // 精疲力竭
  if (!has('burnout') && a.stress >= 84 && a.energy < 28) {
    addCondition(a, 'burnout', abs);
    notes.push(`${a.name} 因长期超负荷工作陷入「精疲力竭」，必须尽快安排休息。`);
  }
  // 抑郁（高压力 + 长期不快乐 / 玻璃心 / 重大打击）
  if (!has('depression') && a.stress >= 72 && a.happiness <= 32 && rng.chance(traits.includes('glassheart') ? 0.3 : 0.14)) {
    addCondition(a, 'depression', abs);
    notes.push(`${a.name} 的情绪跌入低谷，被诊断出「抑郁」。请尽快安排心理咨询或疗养，别让悲剧重演。`);
  }
  // 药物成瘾（成瘾体质 + 高压力高名气；派对动物长期高压）
  if (!has('addiction') && a.stress >= 72 && (traits.includes('addict') ? rng.chance(0.3) : traits.includes('party') && a.fame > 45 ? rng.chance(0.1) : rng.chance(0.03))) {
    addCondition(a, 'addiction', abs);
    notes.push(`令人担忧的消息：${a.name} 疑似对药物产生依赖，状态起伏不定。`);
  }
  // 酗酒
  if (!has('alcohol') && !has('addiction') && ((traits.includes('party') && a.happiness < 45 && a.fame > 25 && rng.chance(0.12)) || (a.stress > 62 && a.happiness < 40 && rng.chance(0.06)))) {
    addCondition(a, 'alcohol', abs);
    notes.push(`${a.name} 被曝酗酒成瘾，多次在公共场合醉酒失态。`);
  }
  // 声带受损（成瘾/长期高负荷 + 低体力 + 高压力）
  if (!has('vocal_damage') && a.conditions!.length > 0 && (has('addiction') || has('alcohol') || has('burnout')) && a.energy < 35 && rng.chance(0.16)) {
    addCondition(a, 'vocal_damage', abs);
    notes.push(`${a.name} 的声带出现严重问题，医生警告必须立即减少演唱。`);
  }
  // 舞台焦虑（玻璃心 + 压力高 + 一线以上）
  if (!has('anxiety') && traits.includes('glassheart') && a.stress >= 62 && a.fame > 30 && rng.chance(0.12)) {
    addCondition(a, 'anxiety', abs);
    notes.push(`${a.name} 在大型演出前出现严重舞台焦虑，现场表现大受影响。`);
  }
  // 创作瓶颈
  if (!has('writer_block') && a.creativity < 12 && a.stress > 55 && rng.chance(0.2)) {
    addCondition(a, 'writer_block', abs);
    notes.push(`${a.name} 陷入创作瓶颈，已经好几周写不出一首满意的歌。`);
  }
  // 失眠
  if (!has('insomnia') && a.stress >= 66 && rng.chance(0.16)) {
    addCondition(a, 'insomnia', abs);
    notes.push(`${a.name} 长期失眠，精神状态令人担心。`);
  }
  // 正向：灵感迸发
  if (!has('inspired') && a.creativity >= 86 && a.stress < 45 && rng.chance(0.22)) {
    addCondition(a, 'inspired', abs);
    notes.push(`${a.name} 最近灵感爆棚，进入创作黄金期！`);
  }
  // 正向：热恋中
  if (!has('in_love') && a.happiness >= 86 && a.stress < 38 && a.fame > 20 && rng.chance(0.08)) {
    addCondition(a, 'in_love', abs);
    notes.push(`狗仔拍到 ${a.name} 与神秘恋人约会，整个人都沉浸在幸福里。`);
  }
  // 正向：传奇地位
  if (!has('legend') && a.fame >= 90 && (a.history?.weeks ?? 0) > 260 && rng.chance(0.25)) {
    addCondition(a, 'legend', abs);
    notes.push(`${a.name} 已被公认为这个时代的传奇。`);
  }
  // 组合成员状态恶化（成员退队预警只提示）
  if (isBand && a.members.length > 1) {
    const unhappy = a.members.filter((m) => m.happiness < 22 && m.loyalty < 30);
    if (unhappy.length && rng.chance(0.3)) {
      notes.push(`${a.name} 内部气氛紧张：${unhappy.map((m) => m.name).join('、')} 对现状非常不满，随时可能离队。`);
    }
  }
  // 危机公关是否能自行恢复
  if (isAutoManaged && goodMood) a.stress = clamp(a.stress - 1, 0, 100);
  return { news: notes };
}

/** 每周对成员数值做小幅漂移（默契与成员情绪） */
export function driftMembers(a: Artist, rng: Rng): void {
  if (!a.members || a.members.length <= 1) return;
  for (const m of a.members) {
    m.stress = clamp(m.stress + (a.stress - 50) * 0.04 + rng.range(-1.5, 1.5), 0, 100);
    m.happiness = clamp(m.happiness + (a.happiness - 55) * 0.03 + (m.loyalty > 60 ? 0.4 : -0.2), 0, 100);
  }
  const avgHappy = a.members.reduce((t, m) => t + m.happiness, 0) / a.members.length;
  a.chemistry = clamp((a.chemistry ?? 75) + (avgHappy - 55) * 0.03, 20, 99);
}
