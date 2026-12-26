/* 艺人深化：外形人设与转型（Before/After）、宣传/到场活动四档判定（名场面 / 正常 / 无效 / 翻车）
 * 判定看：状态（体力/压力/疲劳）× 口碑（公众/粉圈）× 特质（曝光抗拒/魅力/舞台）× 随机
 */
import type { Artist, GameState, GenreId } from './types';
import { clamp, type Rng } from './rng';
import { dollarScale } from './eras';
import { effectiveStats, conditionMods } from './conditions';
import { GENRE_MAP } from './genres';
import { news } from './releases';
import { FAN_CAP, bumpRadioRep } from './artists';

/* ------------------------------- 外形人设 ------------------------------- */

export const PERSONAS: { id: string; name: string; icon: string; desc: string }[] = [
  { id: 'clean', name: '清纯邻家', icon: '🌼', desc: '干净、亲切的邻家气质：路人好感高，适合流行/民谣。' },
  { id: 'sexy', name: '性感魅惑', icon: '🔥', desc: '大胆张扬的舞台魅力：话题与时尚资源多，但可能引部分保守受众反感。' },
  { id: 'cool', name: '酷飒冷艳', icon: '🖤', desc: '高冷距离感与强气场：摇滚/电子/说唱加分，综艺感偏低。' },
  { id: 'healing', name: '温柔治愈', icon: '🕊️', desc: '治愈系嗓音与气质：粉圈忠诚度高、长情。' },
  { id: 'rebel', name: '叛逆摇滚', icon: '🎸', desc: '不羁叛逆的摇滚人设：现场与死忠转化强，媒体争议也多。' },
  { id: 'luxury', name: '高级时尚', icon: '💎', desc: '高定时尚感：品牌代言与时尚媒体青睐，提升周边与票价。' },
  { id: 'avant', name: '前卫实验', icon: '🧪', desc: '先锋实验人设：乐评与艺术圈认可度高，商业受众较窄。' },
  { id: 'sunny', name: '阳光少年', icon: '☀️', desc: '元气满满的阳光感：综艺与广告宠儿，路人盘大。' },
];

export const BODY_TYPES = ['偏瘦', '匀称', '健美', '丰腴', '魁梧'];
export const HEIGHTS = ['娇小', '中等', '高挑', '超模身材'];
export const MAKEUPS = ['素颜', '淡妆', '舞台浓妆', '烟熏摇滚', '复古红唇', '金属前卫'];
export const AGE_FEELS = ['少年感', '青春', '成熟', '沧桑'];
export const ETHNICITIES = ['东亚', '欧美白人', '非裔', '拉丁裔', '南亚', '混血/其他'];

export function personaName(id?: string): string {
  return PERSONAS.find((p) => p.id === id)?.name ?? '未定人设';
}

/** 切换外形人设（含造型变化）；供独立人设转型与旧「转型企划」完成时共用 */
export function applyPersonaToArtist(a: Artist, personaId: string, absWeek?: number): { old?: string } {
  const old = a.persona;
  a.prevPersona = old; a.persona = personaId;
  if (absWeek != null) a.personaChangedAbsWeek = absWeek;
  if (a.look) a.look = { ...a.look, outfit: (a.look.outfit + 1) % 10, accessory: (a.look.accessory + 1) % 7 };
  return { old };
}

/** 转型/人设切换：Before/After；可同时改曲风（转型 = 曲风 + 外形人设）。变化越大，老粉流失越多、新粉与话题越多 */
export function changePersona(d: GameState, rng: Rng, artistId: string, personaId: string, newGenre?: GenreId): { ok: boolean; error?: string; message?: string } {
  const a = d.artists.find((x) => x.id === artistId);
  if (!a) return { ok: false, error: '找不到艺人' };
  const p = PERSONAS.find((x) => x.id === personaId);
  if (!p) return { ok: false, error: '未知的人设' };
  if (a.persona === personaId && (!newGenre || newGenre === a.genre)) return { ok: false, error: '人设与曲风都没有变化' };
  if (a.personaChangedAbsWeek != null && d.date.absWeek - a.personaChangedAbsWeek < 26) return { ok: false, error: `人设刚调整过，还需要 ${26 - (d.date.absWeek - a.personaChangedAbsWeek)} 周才能再次转型` };
  // 转型融合：若艺人正在进行旧的「转型企划」（筹备期），人设切换并入企划，随新曲风一起完成且不另收费
  if (a.reinvention && a.reinvention.phase === 'preparing') {
    if (a.reinvention.targetPersona === personaId) return { ok: false, error: `已经设定为随转型企划切换「${p.name}」了` };
    const oldP = a.persona;
    a.reinvention.targetPersona = personaId;
    news(d, `🦋 ${a.name} 转型企划追加外形人设：「${p.name}」`, 'info', `外形人设切换并入进行中的「${a.reinvention.archetype}」转型企划（剩 ${a.reinvention.weeksLeft} 周），将随新曲风一起亮相、不另收费。Before：「${personaName(oldP)}」× ${GENRE_MAP[a.genre]?.name} → After：「${p.name}」× ${GENRE_MAP[a.reinvention.targetGenre]?.name}。`, 'player', '🦋');
    return { ok: true, message: `已并入转型企划：${a.reinvention.weeksLeft} 周后将以${GENRE_MAP[a.reinvention.targetGenre]?.name} + 人设「${p.name}」一起亮相（不单独收费）。` };
  }
  if (a.energy < 25) return { ok: false, error: '艺人状态太差（体力 < 25），先休整再转型' };
  const genreChanged = !!newGenre && newGenre !== a.genre;
  const oldGenre = a.genre;
  const scale = dollarScale(d.date.year);
  const cost = Math.round((genreChanged ? 250000 : 100000) * scale);
  if (d.label.cash < cost) return { ok: false, error: `现金不足：${genreChanged ? '曲风+人设全面转型' : '外形人设重塑'}需要 $${cost.toLocaleString()}` };
  d.label.cash -= cost; d.label.totalCosts += cost;
  const oldPersona = a.persona;
  const drastic = genreChanged || (oldPersona && oldPersona !== personaId);
  applyPersonaToArtist(a, personaId, d.date.absWeek);
  if (genreChanged && newGenre) a.genre = newGenre;
  // 造型变化：换装/发色/配饰微调
  if (a.look) {
    a.look = { ...a.look, outfit: (a.look.outfit + 1 + rng.int(0, 8)) % 10, hairColor: (a.look.hairColor + 1 + rng.int(0, 5)) % 8, accessory: rng.int(0, 6) };
  }
  // 粉丝结构变化：老粉流失（死忠部分）与新粉流入（路人盘、话题）
  const loseCasual = drastic ? 0.06 : 0.025;
  const loseDiehard = genreChanged ? 0.09 : drastic ? 0.04 : 0.015;
  a.fans = Math.min(FAN_CAP, Math.max(500, Math.round(a.fans * (1 - loseCasual) + a.fans * (0.09 + (a.buzz ?? 25) / 1200) * (drastic ? 1.3 : 0.8))));
  a.diehardFans = Math.min(a.fans, Math.max(100, Math.round(a.diehardFans * (1 - loseDiehard) + a.fans * 0.012)));
  a.buzz = clamp((a.buzz ?? 25) + (drastic ? 12 : 6), 0, 100);
  a.fandomRep = clamp((a.fandomRep ?? 55) - (genreChanged ? 2.5 : drastic ? 1.2 : 0.4), 0, 100);
  a.publicRep = clamp((a.publicRep ?? 55) + 0.6, 0, 100);
  // r1017：换形象/换曲风 = 给公众一个「重新认识 TA」的理由 → 审美疲劳部分清零（全面转型 −60%，微调 −25%）
  a.fatigue = clamp((a.fatigue ?? 10) * (drastic ? 0.4 : 0.75), 0, 100);
  a.happiness = clamp(a.happiness + 2, 0, 100);
  a.energy = clamp(a.energy - 10, 0, 100);
  if (genreChanged && newGenre) {
    (a.regionPop ??= {})['us'] = clamp((a.regionPop?.['us'] ?? 20) + 3, 0, 100);
    news(d, `🦋 ${a.name} 官宣转型：${GENRE_MAP[oldGenre]?.name} → ${GENRE_MAP[newGenre]?.name} · 全新人设「${p.name}」`, 'drama', `Before：「${personaName(oldPersona)}」× ${GENRE_MAP[oldGenre]?.name}；After：「${p.name}」× ${GENRE_MAP[newGenre]?.name}。造型全面重塑（花费 $${cost.toLocaleString()}）：部分老粉表示“接受无能”（死忠 -${Math.round(loseDiehard * 100)}%），但话题度 +12、新粉涌入，路人盘净增。`, 'player', '🦋');
  } else {
    news(d, `✨ ${a.name} 造型焕新：人设切换为「${p.name}」`, 'info', `Before：「${personaName(oldPersona)}」→ After：「${p.name}」（花费 $${cost.toLocaleString()}）。曝光与话题度上升，粉圈出现短暂适应期。`, 'player', '✨');
  }
  return { ok: true, message: `Before「${personaName(oldPersona)}」→ After「${p.name}」${genreChanged && newGenre ? `，曲风 ${GENRE_MAP[oldGenre]?.name} → ${GENRE_MAP[newGenre]?.name}` : ''} 转型完成（花费 $${cost.toLocaleString()}）：话题 +${drastic ? 12 : 6}，路人盘扩大、部分老粉流失。` };
}

/* ------------------------------- 宣传 / 到场活动四档判定 ------------------------------- */

export const APPEARANCE_TYPES: { id: string; name: string; icon: string; costBase: number; desc: string }[] = [
  { id: 'radio', name: '电台直播', icon: '📻', costBase: 3000, desc: '直播访谈 + 现场清唱：曝光快，怕说错话。' },
  { id: 'variety', name: '综艺录制', icon: '📺', costBase: 25000, desc: '热门综艺当嘉宾：路人盘大，但抗拒曝光的艺人会痛苦。' },
  { id: 'signing', name: '唱片签售会', icon: '✍️', costBase: 12000, desc: '面对面签售：死忠转化最高，对路人盘影响小。' },
  { id: 'festival', name: '音乐节站台', icon: '🎪', costBase: 18000, desc: '大型音乐节演出：舞台实力决定成败。' },
  { id: 'livehouse', name: 'Livehouse 专场', icon: '🎸', costBase: 8000, desc: '小场专场：口碑与现场能力检验场。' },
];

export const APPEARANCE_OUTCOMES = ['名场面', '正常', '无效', '翻车'] as const;
export type AppearanceOutcome = typeof APPEARANCE_OUTCOMES[number];

export function doAppearance(d: GameState, rng: Rng, artistId: string, typeId: string): { ok: boolean; error?: string; message?: string; outcome?: AppearanceOutcome } {
  const a = d.artists.find((x) => x.id === artistId);
  if (!a) return { ok: false, error: '找不到艺人' };
  const def = APPEARANCE_TYPES.find((x) => x.id === typeId);
  if (!def) return { ok: false, error: '未知的活动类型' };
  const last = a.cooldowns?.[`appearance:${typeId}`];
  if (last != null && d.date.absWeek - last < 2) return { ok: false, error: `「${def.name}」刚去过，下周再去才新鲜（冷却 2 周）` };
  const scale = dollarScale(d.date.year);
  const cost = Math.round(def.costBase * scale);
  if (d.label.cash < cost) return { ok: false, error: `现金不足：需要 $${cost.toLocaleString()}` };
  d.label.cash -= cost; d.label.totalCosts += cost;
  const st = effectiveStats(a);
  const cmod = conditionMods(a);
  const shy = a.prefs?.mediaShy ?? 40;
  const fatigue = clamp(a.fatigue ?? 10, 0, 100);
  const energy = a.energy, stress = a.stress;
  // 状态：体力/压力/疲劳/病情
  const stateScore = (energy - 50) * 0.42 - Math.max(0, stress - 50) * 0.35 - Math.max(0, fatigue - 30) * 0.45 - (cmod.severe ? 16 : 0);
  // 口碑
  const repScore = ((a.publicRep ?? 55) - 50) * 0.55 + ((a.fandomRep ?? 55) - 50) * 0.42;
  // 特质与活动匹配
  let traitScore = (st.charm - 50) * 0.3 + (st.stage - 50) * 0.22;
  if (typeId === 'variety' || typeId === 'radio') { traitScore += (55 - shy) * 0.42; if (a.traits.includes('hype') || a.traits.includes('drama')) traitScore += 7; }
  if (typeId === 'festival' || typeId === 'livehouse') { traitScore += (st.stage - 55) * 0.5 + (st.vocal - 55) * 0.25 + (a.traits.includes('workaholic') ? 3 : 0); }
  if (typeId === 'signing') { traitScore += (a.fandomRep ?? 55 - 50) * 0.3 + Math.min(10, Math.log10(1 + a.diehardFans) * 1.6); }
  const roll = stateScore + repScore + traitScore + rng.gauss() * 13 + 4;
  let outcome: AppearanceOutcome;
  if (roll >= 30) outcome = '名场面';
  else if (roll >= 8) outcome = '正常';
  else if (roll >= -10) outcome = '无效';
  else outcome = '翻车';

  a.energy = clamp(a.energy - (typeId === 'livehouse' || typeId === 'festival' ? 12 : 7), 0, 100);
  a.stress = clamp(a.stress + 3, 0, 100);
  a.cooldowns[`appearance:${typeId}`] = d.date.absWeek;
  const activeRels = d.releases.filter((r) => r.artistId === a.id && r.launched && d.date.absWeek - r.releaseAbsWeek <= 30);
  let detail = '';
  if (outcome === '名场面') {
    a.buzz = clamp((a.buzz ?? 25) + 9, 0, 100);
    a.publicRep = clamp((a.publicRep ?? 55) + 2.2, 0, 100);
    a.fandomRep = clamp((a.fandomRep ?? 55) + 2.0, 0, 100);
    if (typeId === 'radio') bumpRadioRep(a, 1.3);
    a.fans = Math.min(FAN_CAP, Math.round(a.fans * 1.018)); a.diehardFans = Math.min(a.fans, Math.round(a.diehardFans * 1.012));
    a.fame = clamp(a.fame + 0.8, 0, 100);
    for (const r of activeRels) { r.heat = clamp(r.heat + 6, 0, 100); r.salesBoost = { weeksLeft: 2, mult: 1.1, label: `名场面加持（${def.name}）` }; }
    detail = `被封为「名场面」：片段全网疯传！话题 +9、公众口碑 +2.2、粉圈口碑 +2.0、路人盘 +1.8%、死忠 +1.2%${activeRels.length ? '，在宣作品热度 +6、销量 2 周 ×1.1' : ''}。`;
    news(d, `🌟 名场面！${a.name} ${def.icon}${def.name}出圈`, 'good', `${a.name} 在「${def.name}」上的表现无可挑剔（状态 ${Math.round(energy)} · 口碑 ${Math.round(a.publicRep)} · 魅力 ${Math.round(st.charm)}）：${detail} 花费 $${cost.toLocaleString()} 物超所值。`, 'player', '🌟');
  } else if (outcome === '正常') {
    a.buzz = clamp((a.buzz ?? 25) + 3.2, 0, 100);
    a.publicRep = clamp((a.publicRep ?? 55) + 0.5, 0, 100);
    a.fandomRep = clamp((a.fandomRep ?? 55) + 0.4, 0, 100);
    if (typeId === 'radio') bumpRadioRep(a, 0.5);
    a.fans = Math.min(FAN_CAP, Math.round(a.fans * 1.005));
    for (const r of activeRels) r.heat = clamp(r.heat + 1.5, 0, 100);
    detail = `表现稳健：话题 +3.2、口碑小幅上升、路人盘 +0.5%${activeRels.length ? '，在宣作品热度 +1.5' : ''}。`;
    news(d, `${def.icon} ${a.name} 完成「${def.name}」通告`, 'info', `${a.name} 的「${def.name}」顺利播出/举办：${detail} 花费 $${cost.toLocaleString()}。`, 'player', def.icon);
  } else if (outcome === '无效') {
    a.buzz = clamp((a.buzz ?? 25) + 0.6, 0, 100);
    detail = `反响平平，几乎没有水花（话题 +0.6）：状态 ${Math.round(energy)} / 压力 ${Math.round(stress)} / 疲劳 ${Math.round(fatigue)} 与口碑没能撑起这场活动，钱基本打水漂。`;
    news(d, `${def.icon} ${a.name} 的「${def.name}」反响平平`, 'info', `${a.name} 出席了「${def.name}」，但${detail} 花费 $${cost.toLocaleString()}。状态、口碑与新鲜度都会影响到场效果——不是去了就有用。`, 'player', def.icon);
  } else {
    a.publicRep = clamp((a.publicRep ?? 55) - 3.0, 0, 100);
    a.fandomRep = clamp((a.fandomRep ?? 55) - 1.6, 0, 100);
    a.buzz = clamp((a.buzz ?? 25) + 5, 0, 100);
    bumpRadioRep(a, typeId === 'radio' ? -1.3 : -0.4);
    a.stress = clamp(a.stress + 6, 0, 100);
    for (const r of activeRels) r.heat = clamp(r.heat - 3, 0, 100);
    detail = `现场翻车：${energy < 35 ? '状态极差、精神不济' : shy > 62 && (typeId === 'variety' || typeId === 'radio') ? '抗拒曝光的 TA 在镜头前全程社恐冷场' : '言行失当/状态掉线'}，片段被剪成鬼畜疯传：公众口碑 -3.0、粉圈口碑 -1.6，话题 +5（黑红也是红），在宣作品热度 -3。`;
    news(d, `💥 翻车现场：${a.name}「${def.name}」引发群嘲`, 'drama', `${a.name} 的「${def.name}」出现失误：${detail} 花费 $${cost.toLocaleString()}。`, 'player', '💥');
  }
  return { ok: true, outcome, message: `【${def.name} · ${outcome}】${detail}` };
}
