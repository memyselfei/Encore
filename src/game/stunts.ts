/* 营销活动三档（大/中/小）：格莱美公关、VMA 名场面、超级碗；晨间秀、深夜秀、综艺、音乐节；商场签售、电台扫楼、校园行 */
import { Artist, GameState, Release } from './types';
import { clamp } from './rng';
import { dollarScale } from './eras';
import { addFans, hasTrait } from './artists';
import { applySalesBoost, applyStreamBoost, findArtistById, findReleaseById, news, releasePromoBlocker } from './releases';
import { gaffeProne, statusOf } from './status';

export type StuntTier = 'large' | 'medium' | 'small';

export interface StuntDef {
  id: string;
  tier: StuntTier;
  name: string;
  icon: string;
  costBase: number; // 2020 美元
  from: number;
  to: number;
  minFame: number;
  cooldown: number; // 冷却周数
  gaffeRisk: number; // 上节目类活动的翻车基础概率（乘以艺人“口无遮拦”倾向）
  target: ('single' | 'album')[];
  desc: string;
}

export const STUNT_TIER_LABEL: Record<StuntTier, string> = { large: '大事件 · 顶级舞台', medium: '中型活动 · 全国曝光', small: '小型活动 · 地面推广' };

/* r57：现场类营销活动的「目标」选择（参考 CD Market 社区反馈：新人的活动该涨知名度，已有名气的该冲销量）
 *  balanced = 原版效果（默认，保持旧行为与旧测试不变）；sales = 冲销量；awareness = 涨知名度。 */
export type StuntGoal = 'balanced' | 'sales' | 'awareness';
export const STUNT_GOAL_LABEL: Record<StuntGoal, string> = { balanced: '均衡', sales: '冲销量', awareness: '涨知名度' };
const GOAL_STUNTS = new Set(['morning_show', 'late_night', 'variety_hit', 'festival_headline', 'mall_signing', 'radio_roadshow', 'college_tour']);
/** 该营销活动是否支持选择「冲销量 / 涨知名度」目标（仅现场类中/小档活动；格莱美公关、VMA、超级碗为固定效果） */
export function stuntSupportsGoal(id: string): boolean { return GOAL_STUNTS.has(id); }

export const STUNTS: StuntDef[] = [
  // ---------------- 大档 ----------------
  {
    id: 'grammy_campaign', tier: 'large', name: '格莱美提名公关', icon: '🏆', costBase: 250000, from: 1959, to: 2060, minFame: 22, cooldown: 40, gaffeRisk: 0, target: ['single', 'album'],
    desc: '雇佣顶级游说团队为作品举办试听会、宴请学院评委并投放行业广告：当年格莱美学院评分（媒体口碑）加成 +6，作品热度与公众口碑小幅提升。只对今年发行的作品有效。',
  },
  {
    id: 'vma_moment', tier: 'large', name: 'VMA 名场面舞台', icon: '🎤', costBase: 120000, from: 1984, to: 2060, minFame: 32, cooldown: 26, gaffeRisk: 0.12, target: ['single', 'album'],
    desc: '争取到 VMA 颁奖礼的开场/压轴表演时段，设计一个注定被反复回放的舞台：热度 +18、流媒体未来 3 周 ×1.4、话题度 +26、电台 momentum +0.1。但直播舞台有约 12% 概率弄巧成拙变成尴尬名场面（掉口碑、涨黑红话题）。',
  },
  {
    id: 'superbowl', tier: 'large', name: '超级碗中场秀', icon: '🏈', costBase: 5000000, from: 1993, to: 2060, minFame: 66, cooldown: 156, gaffeRisk: 0.1, target: ['single', 'album'],
    desc: '全美收视最高的 12 分钟舞台：热度 +35、流媒体未来 4 周 ×1.65、销量 ×1.3（2 周）、话题度 +45、公众口碑 +6、死忠粉大涨。制作费惊人；也有约 10% 概率出现争议瞬间（掉口碑、黑红话题爆炸）。',
  },
  // ---------------- 中档 ----------------
  {
    id: 'morning_show', tier: 'medium', name: '全国晨间新闻表演', icon: '☀️', costBase: 35000, from: 1975, to: 2060, minFame: 12, cooldown: 8, gaffeRisk: 0.16, target: ['single', 'album'],
    desc: '像“早安美国”那样的全国晨间直播节目现场演唱：热度 +10、电台 momentum +0.12、本周销量 ×1.15、公众口碑 +2（家庭观众好感）。直播访谈有翻车风险（取决于艺人是否口无遮拦）。',
  },
  {
    id: 'late_night', tier: 'medium', name: '深夜秀打歌', icon: '🌙', costBase: 22000, from: 1962, to: 2060, minFame: 8, cooldown: 6, gaffeRisk: 0.12, target: ['single', 'album'],
    desc: '登上全国深夜脱口秀做现场表演：热度 +12、电台 momentum +0.14、本周销量 ×1.15、话题度 +7。适合在发行期集中曝光。',
  },
  {
    id: 'variety_hit', tier: 'medium', name: '热门综艺 / 真人秀', icon: '📺', costBase: 40000, from: 1990, to: 2060, minFame: 10, cooldown: 8, gaffeRisk: 0.34, target: ['single', 'album'],
    desc: '参加当季最火的综艺或真人秀：话题度 +15、热度 +8、粉丝 +2%、公众口碑 +1。但综艺镜头会放大性格缺陷，翻车概率明显更高（口无遮拦型艺人慎用）。',
  },
  {
    id: 'festival_headline', tier: 'medium', name: '大型音乐节压轴', icon: '🎪', costBase: 180000, from: 1970, to: 2060, minFame: 20, cooldown: 12, gaffeRisk: 0, target: ['single', 'album'],
    desc: '在科切拉式大型音乐节压轴登台：热度 +10、本周销量 ×1.1、粉丝 +3%、粉圈口碑 +2、话题度 +10，现场乐迷最容易转化为死忠。',
  },
  // ---------------- 小档 ----------------
  {
    id: 'mall_signing', tier: 'small', name: '商场签售会', icon: '🛍️', costBase: 8000, from: 1950, to: 2060, minFame: 1, cooldown: 4, gaffeRisk: 0, target: ['single', 'album'],
    desc: '在大型商场中庭办签售与握手会：成本低，粉圈口碑 +1.5、本周销量 ×1.06、粉丝小幅增长——死忠就是这样一次次握手攒出来的。',
  },
  {
    id: 'radio_roadshow', tier: 'small', name: '地方电台扫楼', icon: '📻', costBase: 7000, from: 1950, to: 2060, minFame: 1, cooldown: 3, gaffeRisk: 0, target: ['single', 'album'],
    desc: '带着艺人一天连跑五家地方电台做直播与点歌互动：电台 momentum +0.09、热度 +4、公众口碑 +0.5、话题度 +3。便宜大碗的电台关系维护。',
  },
  {
    id: 'college_tour', tier: 'small', name: '大学城校园行', icon: '🎓', costBase: 12000, from: 1960, to: 2060, minFame: 3, cooldown: 5, gaffeRisk: 0, target: ['single', 'album'],
    desc: '在几所大学城做小型演出与见面会：粉丝 +2%、粉圈口碑 +0.8、热度 +6、本周销量 ×1.05。年轻听众的口碑发酵往往从校园开始。',
  },
];

export const STUNT_MAP: Record<string, StuntDef> = Object.fromEntries(STUNTS.map((x) => [x.id, x]));

export function stuntCost(s: GameState, id: string): number {
  const def = STUNT_MAP[id];
  return Math.round((def?.costBase ?? 0) * dollarScale(s.date.year));
}

export function stuntCooldownLeft(s: GameState, release: Release, id: string): number {
  const last = release.stuntsUsed?.[id];
  if (last == null) return 0;
  return Math.max(0, (STUNT_MAP[id]?.cooldown ?? 0) - (s.date.absWeek - last));
}

export function stuntStatus(s: GameState, release: Release, id: string): { ok: boolean; reason?: string; cost: number; cd: number } {
  const def = STUNT_MAP[id];
  const cost = stuntCost(s, id);
  const cd = stuntCooldownLeft(s, release, id);
  const base = { cost, cd };
  if (!def) return { ok: false, reason: '未知活动', ...base };
  const promoBlk = releasePromoBlocker(s, release);
  if (promoBlk) return { ok: false, reason: promoBlk, ...base };
  const year = s.date.year;
  if (year < def.from || year > def.to) return { ok: false, reason: year < def.from ? `要到 ${def.from} 年才成气候` : '该活动已过时', ...base };
  if (!def.target.includes(release.kind)) return { ok: false, reason: '不适用于该类型作品', ...base };
  const artist = findArtistById(s, release.artistId);
  if (!artist) return { ok: false, reason: '找不到艺人', ...base };
  if (artist.fame < def.minFame) return { ok: false, reason: `知名度不足（需要 ≥ ${def.minFame}，当前 ${Math.round(artist.fame)}）`, ...base };
  if (cd > 0) return { ok: false, reason: `冷却中（还需 ${cd} 周）`, ...base };
  if (s.label.cash < cost) return { ok: false, reason: `现金不足（需要 $${cost.toLocaleString()}）`, ...base };
  if (id === 'grammy_campaign' && release.releaseYear !== year) return { ok: false, reason: '格莱美公关只对当年发行的作品有效', ...base };
  return { ok: true, ...base };
}

export interface StuntResult {
  ok: boolean;
  error?: string;
  message?: string;
  outcome?: string;
  tone?: 'good' | 'bad' | 'info';
}

/** 执行营销活动：扣费、结算效果、判定直播翻车风险、写新闻 */
export function applyStunt(s: GameState, releaseId: string, id: string, opts: { silent?: boolean; goal?: StuntGoal } = {}): StuntResult {
  const rel = findReleaseById(s, releaseId);
  if (!rel) return { ok: false, error: '找不到该作品' };
  const st = stuntStatus(s, rel, id);
  if (!st.ok) return { ok: false, error: st.reason };
  const def = STUNT_MAP[id];
  const artist = findArtistById(s, rel.artistId);
  if (!artist) return { ok: false, error: '找不到艺人' };
  // r57：活动目标修正（不改变随机数调用顺序；balanced 时全部乘数为 1，与旧版逐项一致）
  const goal: StuntGoal = opts.goal && GOAL_STUNTS.has(id) ? opts.goal : 'balanced';
  const gHeat = (v: number) => goal === 'awareness' ? v * 1.3 : goal === 'sales' ? v * 0.85 : v;
  const gRep = (v: number) => goal === 'awareness' ? v * 1.5 : goal === 'sales' ? v * 0.5 : v;
  const gBuzz = (v: number) => goal === 'awareness' ? v * 1.6 : goal === 'sales' ? v * 0.5 : v;
  const gSales = (mult: number) => 1 + (mult - 1) * (goal === 'sales' ? 1.6 : goal === 'awareness' ? 0.35 : 1);
  const gRadio = (v: number) => goal === 'sales' ? v * 1.15 : goal === 'awareness' ? v * 0.8 : v;
  const gFans = (totalMult: number, diehardExtra: number, convert: number): [number, number, number] => (
    goal === 'sales' ? [1 + (totalMult - 1) * 0.45, diehardExtra * 0.45, convert * 0.6]
      : goal === 'awareness' ? [1 + (totalMult - 1) * 1.8, diehardExtra * 1.5, convert * 1.3]
        : [totalMult, diehardExtra, convert]
  );
  const goalNote = goal === 'sales' ? '（冲销量向：本周销量与电台加成更高，涨粉与口碑收益减半）' : goal === 'awareness' ? '（涨知名度向：涨粉、口碑与话题更高，销量加成减弱）' : '';
  // 本地轻量随机（由存档种子与周数、seq 派生）
  let seed = ((s.rngState ^ Math.imul(s.date.absWeek + 17, 2654435761) ^ Math.imul(s.seq + 7, 40503)) >>> 0) || 1;
  s.seq += 1;
  const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  s.label.cash -= st.cost;
  s.label.totalCosts += st.cost;
  rel.stuntsUsed = { ...(rel.stuntsUsed ?? {}), [id]: s.date.absWeek };

  const rep = (pub = 0, fan = 0, buzz = 0) => {
    if (pub) artist.publicRep = clamp((artist.publicRep ?? 55) + pub, 0, 100);
    if (fan) artist.fandomRep = clamp((artist.fandomRep ?? 55) + fan, 0, 100);
    if (buzz) artist.buzz = clamp((artist.buzz ?? 25) + buzz, 0, 100);
    if (pub || fan) artist.fatigue = clamp((artist.fatigue ?? 10) + 2, 0, 100);
  };
  const gaffe = (base: number): boolean => {
    const prone = gaffeProne(artist);
    if (prone <= 0 || base <= 0) return false;
    const chance = clamp(base * (0.35 + prone / 100) * (1 - clamp(((artist.publicRep ?? 55) - 55) / 200, -0.2, 0.3)), 0.01, 0.62);
    return rnd() < chance;
  };
  let title = `${def.icon} ${def.name}：《${rel.title}》`;
  let outcome = '';
  let toast = `${def.name}顺利执行（花费 $${st.cost.toLocaleString()}）`;
  let tone: 'good' | 'bad' | 'info' = 'good';

  switch (id) {
    case 'grammy_campaign': {
      rel.awardsPushYear = s.date.year;
      rel.heat = clamp(rel.heat + 6, 0, 100);
      rep(2, 0.5, 8);
      outcome = `公关团队为《${rel.title}》举办了多场学院试听会，在行业媒体投放“For Your Consideration”广告，并安排评委私宴。乐评人与学院成员对这张作品的好感度明显上升（本年度格莱美学院评分 +6），公众口碑与话题度同步走高。`;
      toast = `格莱美公关启动：本年度学院评分加成 +6，热度 +6、话题度 +8`;
      break;
    }
    case 'vma_moment': {
      if (gaffe(0.16)) {
        rel.heat = clamp(rel.heat + 8, 0, 100);
        applyStreamBoost(rel, { weeks: 2, mult: 1.12, label: 'VMA 尴尬名场面' });
        rep(-4, -2, 20);
        tone = 'bad';
        toast = `弄巧成拙！VMA 舞台成了尴尬名场面，口碑受损但黑红话题爆了`;
        outcome = `${artist.name} 在 VMA 的表演设计过度用力，直播镜头里的失误瞬间被做成表情包全网疯传（公众口碑 -4、粉圈口碑 -2、话题度 +20）。热度确实有了，但都是看笑话的。`;
      } else {
        rel.heat = clamp(rel.heat + 18, 0, 100);
        applyStreamBoost(rel, { weeks: 3, mult: 1.4, label: 'VMA 名场面' });
        rel.radioMomentum = clamp(rel.radioMomentum + 0.1, 0, 1.25);
        rep(3, 2, 26);
        addFans(artist, 1.03, 0.01, 0.004);
        outcome = `${artist.name} 在 VMA 的开场表演成为当晚最大亮点：高难度舞台、精心设计的视觉与全场大合唱的副歌，让《${rel.title}》的片段在社交平台被反复回放（热度 +18、流媒体未来 3 周 ×1.4、话题度 +26）。`;
        toast = `VMA 名场面诞生！热度 +18、流媒体 3 周 ×1.4、话题度 +26`;
      }
      break;
    }
    case 'superbowl': {
      if (gaffe(0.1)) {
        rel.heat = clamp(rel.heat + 22, 0, 100);
        applyStreamBoost(rel, { weeks: 3, mult: 1.35, label: '超级碗争议时刻' });
        rep(-4, -1, 38);
        tone = 'bad';
        toast = `超级碗舞台出现争议瞬间：口碑受损、话题度爆炸，流媒体仍是暴涨`;
        outcome = `超级碗中场秀的某个即兴瞬间引发巨大争议，保守观众与媒体口诛笔伐，但全网都在回放那 12 分钟（公众口碑 -4、话题度 +38、流媒体 ×1.35）。`;
      } else {
        rel.heat = clamp(rel.heat + 35, 0, 100);
        applyStreamBoost(rel, { weeks: 4, mult: 1.65, label: '超级碗中场秀' });
        applySalesBoost(rel, { weeks: 2, mult: 1.3, label: '超级碗中场秀' });
        rel.radioMomentum = clamp(rel.radioMomentum + 0.2, 0, 1.25);
        rep(6, 4, 45);
        addFans(artist, 1.08, 0.03, 0.008);
        outcome = `超级碗中场秀！${artist.name} 用 12 分钟征服了全美观众：经典串烧、惊喜嘉宾与致敬桥段刷屏全网（热度 +35、流媒体未来 4 周 ×1.65、销量 2 周 ×1.3、话题度 +45、公众口碑 +6），连平时不听歌的路人都在搜《${rel.title}》。`;
        toast = `超级碗中场秀大获成功！热度 +35、流媒体 4 周 ×1.65、死忠粉大涨`;
      }
      break;
    }
    case 'morning_show': {
      rel.heat = clamp(rel.heat + gHeat(10), 0, 100);
      rel.radioMomentum = clamp(rel.radioMomentum + gRadio(0.12), 0, 1.25);
      applySalesBoost(rel, { weeks: 1, mult: gSales(1.15), label: '晨间新闻表演' });
      rep(gRep(2), gRep(0.5), gBuzz(8));
      if (gaffe(0.16)) {
        rep(-3, -2, 5);
        tone = 'bad';
        toast = `晨间直播访谈翻车：艺人口无遮拦引发争议，口碑受损`;
        outcome = `现场演唱很稳，但随后的直播访谈里 ${artist.name} 一句没经过大脑的话让演播室瞬间安静，片段被疯狂转发（公众口碑 -3、粉圈口碑 -2）。`;
      } else {
        outcome = `${artist.name} 在全国晨间直播节目上献唱《${rel.title}》，家庭观众好感度大涨（热度 +10、电台 momentum +0.12、本周销量 ×1.15、公众口碑 +2）。`;
        toast = `晨间新闻表演成功！热度 +10、本周销量 ×1.15、电台 momentum +0.12`;
      }
      break;
    }
    case 'late_night': {
      rel.heat = clamp(rel.heat + gHeat(12), 0, 100);
      rel.radioMomentum = clamp(rel.radioMomentum + gRadio(0.14), 0, 1.25);
      applySalesBoost(rel, { weeks: 1, mult: gSales(1.15), label: '深夜秀打歌' });
      rep(gRep(0.5), gRep(0.5), gBuzz(7));
      if (gaffe(0.1)) {
        rep(-2, -1, 5);
        tone = 'info';
        outcome = `表演本身没问题，但 ${artist.name} 在访谈环节的冷场发言被网友做成了吐槽合集（公众口碑 -2）。`;
        toast = `深夜秀表现中规中矩，访谈略有冷场`;
      } else {
        outcome = `${artist.name} 在深夜秀献上《${rel.title}》的电视首演，实力现场圈了一波粉（热度 +12、电台 momentum +0.14、本周销量 ×1.15）。`;
        toast = `深夜秀打歌成功！热度 +12、本周销量 ×1.15`;
      }
      break;
    }
    case 'variety_hit': {
      rel.heat = clamp(rel.heat + gHeat(8), 0, 100);
      rep(gRep(1), gRep(0.5), gBuzz(15));
      { const [fm, fd, fc] = gFans(1.02, 0, 0.0008); addFans(artist, fm, fd, fc); }
      if (gaffe(0.34)) {
        rep(-4, -3, 6);
        tone = 'bad';
        toast = `综艺翻车！艺人表现被批“耍大牌/低情商”，口碑下滑`;
        outcome = `${artist.name} 在热门综艺里的表现引发群嘲：剪辑放大了 TA 的不耐烦与口无遮拦，相关话题冲上热搜（公众口碑 -4、粉圈口碑 -3、话题度 +6）。`;
      } else {
        outcome = `${artist.name} 在当季最火的综艺里展现了讨喜的一面，路人缘与话题度双双上升（话题度 +15、热度 +8、粉丝 +2%）。`;
        toast = `综艺效果不错！话题度 +15、热度 +8、粉丝 +2%`;
      }
      break;
    }
    case 'festival_headline': {
      rel.heat = clamp(rel.heat + gHeat(10), 0, 100);
      applySalesBoost(rel, { weeks: 1, mult: gSales(1.1), label: '音乐节压轴' });
      rep(gRep(1), gRep(2), gBuzz(10));
      { const [fm, fd, fc] = gFans(1.03, 0.015, 0.006); addFans(artist, fm, fd, fc); }
      outcome = `${artist.name} 压轴登上大型音乐节主舞台，数万乐迷在落日下合唱《${rel.title}》（热度 +10、粉丝 +3%、粉圈口碑 +2、本周销量 ×1.1）。现场体验让许多路人当场转粉。`;
      toast = `音乐节压轴成功！热度 +10、粉丝 +3%、粉圈口碑 +2`;
      break;
    }
    case 'mall_signing': {
      applySalesBoost(rel, { weeks: 1, mult: gSales(1.06), label: '商场签售会' });
      rel.heat = clamp(rel.heat + gHeat(4), 0, 100);
      rep(gRep(0.5), gRep(1.5), gBuzz(2));
      { const [fm, fd, fc] = gFans(1.008, 0.004, 0.0012); addFans(artist, fm, fd, fc); }
      outcome = `周末的商场签售会排起了长队，${artist.name} 给每位歌迷签名合影（粉圈口碑 +1.5、本周销量 ×1.06、粉丝小幅增长）。`;
      toast = `商场签售会顺利！粉圈口碑 +1.5、本周销量 ×1.06`;
      break;
    }
    case 'radio_roadshow': {
      rel.radioMomentum = clamp(rel.radioMomentum + gRadio(0.09), 0, 1.25);
      rel.heat = clamp(rel.heat + gHeat(4), 0, 100);
      rep(gRep(0.5), 0, gBuzz(3));
      outcome = `${artist.name} 一天连跑五家地方电台，做直播、接听众热线、现场清唱（电台 momentum +0.09、热度 +4、公众口碑 +0.5）。`;
      toast = `电台扫楼完成！电台 momentum +0.09、热度 +4`;
      break;
    }
    case 'college_tour': {
      rel.heat = clamp(rel.heat + gHeat(6), 0, 100);
      applySalesBoost(rel, { weeks: 1, mult: gSales(1.05), label: '大学城校园行' });
      rep(gRep(0.5), gRep(0.8), gBuzz(4));
      { const [fm, fd, fc] = gFans(1.02, 0.006, 0.002); addFans(artist, fm, fd, fc); }
      outcome = `${artist.name} 在几所大学城开唱并参加校园电台采访，年轻听众的反响热烈（粉丝 +2%、热度 +6、粉圈口碑 +0.8）。`;
      toast = `校园行顺利！粉丝 +2%、热度 +6、粉圈口碑 +0.8`;
      break;
    }
  }
  // 通用：高曝光会累积公众疲劳
  artist.fatigue = clamp((artist.fatigue ?? 10) + (def.tier === 'large' ? 7 : def.tier === 'medium' ? 3 : 1), 0, 100);
  if (goalNote) { outcome += goalNote; toast += goalNote; }
  const badge = statusOf(artist);
  if (!opts.silent) news(s, title, tone, outcome, 'player', def.icon);
  void badge; void hasTrait;
  return { ok: true, message: toast, outcome, tone };
}
