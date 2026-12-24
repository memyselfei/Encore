/* r86：流媒体时代粉圈打投作战室（Streaming-Era Fan Ops War Room）
 * 从 ATRL / Reddit r/popheads / r/kpopthoughts / Stan Twitter 等论坛长期讨论总结出的流媒体时代粉圈玩法与平台反制：
 *  - Stationhead 式集体听歌派对 / streaming party（2018 年后普及：粉丝绑定付费账号同步听歌，几千听众 = 几千次播放）；
 *  - 粉丝自制「刷流指南」：多设备、多账号、交替播放、避免同一首循环（平台将其判定为 artificial streaming 并清洗）；
 *  - 短视频加速版（sped-up）与 UGC 二创挑战（2019+）：TikTok 舞蹈 / 剪辑挑战让老歌或新歌翻红，但刷虚假 UGC 与播放会被清理；
 *  - 多版本矩阵：加速版 / 伴奏 / 混音 / D2C 限定数字版；2025-02-28 起 Billboard 对 D2C 独占数字专辑要求兑换（redeem）+ Captcha，
 *    同一专辑 D2C 独占数字版本最多 4 个（含 deluxe）、D2C 最低定价 $7.99、异常店铺可被 90 天暂停报送；
 *  - 论坛控评 / 反黑安利（数据组整理实绩、举报黑帖、控评）；雇佣水军刷好评 / 反串黑一旦被扒账目与话术重合，反噬远大于收益。
 *  - 平台反制：Spotify 人工刷流不计版税、不计榜单、不影响推荐；2024-04 起屡犯每首每月 €10 罚金并可移出编辑歌单；
 *    IFPI / 三大唱片 2024 年联合在加拿大封禁 9 个刷流操纵网站；2025+ AI 泛滥后检测加严。
 *  - 粉圈代价：组织度（站姐 / 数据组战力）随战役成长，但疲劳度会累积——连续压榨会让粉丝疲惫、控评与打投效果递减并掉粉圈口碑。
 *  - 独立派生 RNG（fanOpsRng）：不读写主 rngState，不扰动旧存档与既有种子回放。所有数值按 2020 美元 × CPI 折算。
 */
import type {
  Artist, FanOpIntensity, FanOpTacticId, FanOpsCampaign, FanOpsHistoryItem, FanOpsOrg, FanOpsState, FinanceReport, GameState, Release,
} from './types';
import { clamp, makeRng, type Rng } from './rng';
import { dollarScale } from './eras';
import { queueFans } from './artists';
import { applySalesBoost, applyStreamBoost, news } from './releases';
import { fraudPolicyFor } from './streaming';

export interface FanOpsCaughtEffect {
  publicRep: number; fandomRep: number; heat: number; buzz: number; fatigue: number; watch: number;
}

export interface FanOpsIntensityDef {
  id: FanOpIntensity;
  label: string;
  short: string;
  desc: string;
  costBase2020: number;
  weeks: number;
  stream: [number, number];
  sales: [number, number];
  heat: number; buzz: number; fame: number; fandomRep: number; publicRep: number; fansPct: number;
  orgGain: number; fatigue: number; watch: number; riskBase: number; orgReq: number; platformRisk: boolean;
  caught: FanOpsCaughtEffect; caughtLabel: string;
}

export interface FanOpsTacticDef {
  id: FanOpTacticId;
  name: string;
  icon: string;
  fromYear: number;
  needsRelease: boolean;
  desc: string;
  forumNote: string;
  intensities: Record<FanOpIntensity, FanOpsIntensityDef>;
}

export const FAN_OPS_INTENSITY_ORDER: FanOpIntensity[] = ['safe', 'aggressive', 'bot'];
export const FAN_OPS_INTENSITIES_SHORT: Record<FanOpIntensity, string> = { safe: '合规', aggressive: '激进', bot: '机器' };

export const FAN_OPS_TACTICS: FanOpsTacticDef[] = [
  {
    id: 'stream_party', name: '集体听歌派对', icon: '🎧', fromYear: 2013, needsRelease: true,
    desc: '粉丝站组织同步听歌派对（Stationhead / 语音房式）：绑定付费账号一起播放，目标曲与间歇曲交替；2018 年后 Stationhead 普及让组织效率 ×1.25。提升流媒体与首周成绩，但多设备 / 循环刷流会被平台审计清洗。',
    forumNote: 'r/kpopthoughts 讨论：Stationhead 成为粉圈集体刷播主力——「4000 听众 = 4000 次播放」；ATRL 与 popheads 常讽刺多设备挂机与 24 小时循环歌单是「stans 的 chart 魔法」。',
    intensities: {
      safe: { id: 'safe', label: '合规派对', short: '官方应援', desc: '官方账号号召定时听歌派对，遵守平台规则、不鼓励多设备刷流；效果温和但几乎无风险。', costBase2020: 1200, weeks: 2, stream: [1.05, 1.09], sales: [1, 1], heat: 0.5, buzz: 0.7, fame: 0.02, fandomRep: 0.15, publicRep: 0.05, fansPct: 0.0012, orgGain: 1.2, fatigue: 2, watch: 0, riskBase: 0.015, orgReq: 5, platformRisk: true,
        caught: { publicRep: 0.8, fandomRep: 0.5, heat: 2, buzz: 1, fatigue: 4, watch: 15 }, caughtLabel: '平台抽查派对歌单异常循环' },
      aggressive: { id: 'aggressive', label: '刷流指南', short: '多设备挂机', desc: '数据组发布「刷流指南」：多设备、多账号、歌单穿插间歇曲，鼓励粉丝轮班挂机；播放显著提升，但异常集中度会被算法标记。', costBase2020: 4500, weeks: 2, stream: [1.09, 1.16], sales: [1, 1], heat: 0.8, buzz: 1.0, fame: 0.03, fandomRep: 0.1, publicRep: -0.02, fansPct: 0.002, orgGain: 1.8, fatigue: 5, watch: 1.5, riskBase: 0.06, orgReq: 30, platformRisk: true,
        caught: { publicRep: 2.0, fandomRep: 1.2, heat: 5, buzz: 1.5, fatigue: 8, watch: 22 }, caughtLabel: '多设备同 IP 循环播放被平台清洗' },
      bot: { id: 'bot', label: '机器刷流', short: '站姐买量', desc: '后援会直接向第三方刷流团队购买播放/歌单农场；短期暴涨最猛，但平台会判定 artificial streaming：清除播放与榜单、罚金并封禁编辑歌单。', costBase2020: 15000, weeks: 2, stream: [1.18, 1.30], sales: [1, 1], heat: 1.0, buzz: 0.8, fame: 0.02, fandomRep: -0.1, publicRep: -0.05, fansPct: 0.0025, orgGain: 0.5, fatigue: 9, watch: 5, riskBase: 0.22, orgReq: 55, platformRisk: true,
        caught: { publicRep: 3.0, fandomRep: 2.0, heat: 8, buzz: 2, fatigue: 14, watch: 30 }, caughtLabel: '第三方刷流服务被平台与唱片业协会联合封禁，播放与榜单资格清零' },
    },
  },
  {
    id: 'short_video', name: '短视频加速版二创挑战', icon: '📱', fromYear: 2019, needsRelease: true,
    desc: '上线 sped-up 加速版并发动短视频舞蹈 / 剪辑 / 二创挑战（TikTok / Reels / Shorts）：UGC 能破圈拉新并带动流媒体，2019 年后成为流媒体时代最大变量；付费投创作者属正常加热，刷虚假 UGC / 播放则被平台清理。',
    forumNote: '论坛热帖：Kate Bush《Running Up That Hill》《Murder on the Dancefloor》等旧作借影视 / 短视频重新爆红；popheads 与 ATRL 对 sped-up 版又爱又恨——「加速版能救活一首歌，也让原版榜单被分流 / 版本泛滥」。',
    intensities: {
      safe: { id: 'safe', label: '自然二创', short: '官方挑战', desc: '发布加速版与官方话题挑战，提供开放素材让粉丝与创作者自发二创；成本主要是素材与基础推广。', costBase2020: 12000, weeks: 3, stream: [1.06, 1.12], sales: [1.02, 1.05], heat: 0.8, buzz: 1.5, fame: 0.04, fandomRep: 0.1, publicRep: 0.08, fansPct: 0.0022, orgGain: 1.5, fatigue: 3, watch: 0.3, riskBase: 0.02, orgReq: 5, platformRisk: true,
        caught: { publicRep: 1.2, fandomRep: 0.8, heat: 3, buzz: 1, fatigue: 6, watch: 18 }, caughtLabel: '异常账号批量搬运挑战视频被限流' },
      aggressive: { id: 'aggressive', label: '创作者加热', short: '投流加热', desc: '上线加速版并付费批量投放中腰部创作者、买信息流加热挑战；曝光与流媒体显著放大，但预算高、内容同质化会被嘲「工业糖精」。', costBase2020: 45000, weeks: 3, stream: [1.14, 1.24], sales: [1.03, 1.08], heat: 1.2, buzz: 2.2, fame: 0.06, fandomRep: 0, publicRep: 0.05, fansPct: 0.0035, orgGain: 2.2, fatigue: 6, watch: 1.8, riskBase: 0.07, orgReq: 30, platformRisk: true,
        caught: { publicRep: 2.0, fandomRep: 1.4, heat: 6, buzz: 1.5, fatigue: 10, watch: 24 }, caughtLabel: '投流素材被判定未披露广告 / 异常流量而限流' },
      bot: { id: 'bot', label: '刷 UGC / 假播放', short: '买赞买播', desc: '采购批量小号刷挑战视频点赞、评论与播放，甚至用机器人刷 Shorts / TikTok 播放；一旦被识别，播放清零、账号封禁并牵连同曲流媒体。', costBase2020: 30000, weeks: 2, stream: [1.20, 1.32], sales: [1.02, 1.04], heat: 0.8, buzz: 1.5, fame: 0.03, fandomRep: -0.15, publicRep: -0.1, fansPct: 0.002, orgGain: 0.5, fatigue: 10, watch: 5, riskBase: 0.24, orgReq: 55, platformRisk: true,
        caught: { publicRep: 3.0, fandomRep: 2.2, heat: 9, buzz: 2, fatigue: 15, watch: 32 }, caughtLabel: '短视频平台清理机器人 UGC 与虚假播放，异常流量回滚' },
    },
  },
  {
    id: 'variants', name: '多版本矩阵', icon: '💽', fromYear: 2018, needsRelease: true,
    desc: '同一首歌的流媒体 / 数字版本矩阵：sped-up 加速版、伴奏、混音、D2C 限定数字版。能同时拉动流媒体与首周销量，但 2025-02-28 起 Billboard 要求 D2C 数字专辑兑换 + Captcha、同一专辑 D2C 独占数字版本最多 4 个（含 deluxe）且最低 $7.99；「版本太多割韭菜」也会累积粉圈疲劳。',
    forumNote: 'ATRL / popheads 常见吐槽：「21 个彩胶 + 15 个数字版」「D2C 数字版刷首周」；2025 Billboard 新规明确限制 D2C 独占版本数量并要求验证，论坛普遍叫好但也承认「官方多版本仍是首周刚需」。',
    intensities: {
      safe: { id: 'safe', label: '官方 2–3 版', short: '合规多版本', desc: '只上架加速版 + 伴奏 + 1 个混音，不搞重复封面与强制兑换；规范但销量拉动有限。', costBase2020: 6000, weeks: 2, stream: [1.05, 1.09], sales: [1.04, 1.08], heat: 0.6, buzz: 0.8, fame: 0.02, fandomRep: 0.05, publicRep: 0, fansPct: 0.001, orgGain: 1.0, fatigue: 4, watch: 0.2, riskBase: 0.02, orgReq: 5, platformRisk: true,
        caught: { publicRep: 0.8, fandomRep: 0.8, heat: 2, buzz: 1, fatigue: 6, watch: 15 }, caughtLabel: '版本合并审核导致部分计数延后' },
      aggressive: { id: 'aggressive', label: '4 版上限 + D2C 限定', short: '首周版本攻势', desc: '压线用满 4 个 D2C 独占数字版本并配合加速版 / 混音，设置预购与兑换码（2025 新规下合规但受严格审查）；首周销量明显提升，粉圈开始抱怨「割韭菜」。', costBase2020: 20000, weeks: 2, stream: [1.08, 1.14], sales: [1.08, 1.16], heat: 0.8, buzz: 1.0, fame: 0.02, fandomRep: -0.15, publicRep: -0.05, fansPct: 0.0015, orgGain: 1.2, fatigue: 8, watch: 2.2, riskBase: 0.07, orgReq: 30, platformRisk: true,
        caught: { publicRep: 1.5, fandomRep: 1.8, heat: 4, buzz: 1.5, fatigue: 11, watch: 22 }, caughtLabel: 'D2C 版本超限 / 未完成兑换验证，被 Billboard 与 Luminate 剔除计数' },
      bot: { id: 'bot', label: '超限版本 + 假兑换', short: '刷兑换冲首周', desc: '超出 2025 新规 4 版上限继续上架，或用脚本批量虚假兑换 D2C 数字专辑；短期销量冲高，但一旦审计发现，订单与版本计数作废、店铺可被暂停报送 90 天。', costBase2020: 10000, weeks: 2, stream: [1.12, 1.20], sales: [1.14, 1.22], heat: 0.8, buzz: 0.8, fame: 0.02, fandomRep: -0.3, publicRep: -0.1, fansPct: 0.0012, orgGain: 0.3, fatigue: 12, watch: 6, riskBase: 0.26, orgReq: 55, platformRisk: true,
        caught: { publicRep: 2.8, fandomRep: 2.6, heat: 7, buzz: 2, fatigue: 16, watch: 32 }, caughtLabel: '刷单 / 虚假兑换触发 D2C 审计，销量被剔除且店铺面临报送暂停' },
    },
  },
  {
    id: 'opinion_ops', name: '论坛控评与反黑', icon: '🛡️', fromYear: 2010, needsRelease: false,
    desc: '数据组与反黑站维护论坛 / 社媒舆论：整理实绩图与澄清、举报黑帖、在 ATRL / Reddit / Base 控评安利；提升粉圈口碑与公众好感。但买水军刷赞、反串黑对手一旦被扒出话术与账号重合，会引发群嘲与反噬。',
    forumNote: '论坛共识：控评能守一时口碑，但「水军味太重」会被一眼识破；ATRL / popheads 对「公关稿式发言」「复制粘贴控评」极度敏感，被抓到只会让黑帖越滚越大。',
    intensities: {
      safe: { id: 'safe', label: '数据组澄清安利', short: '官方澄清', desc: '发布时间线澄清与实绩图、集中举报违规黑帖、组织有理有据的安利帖；缓慢改善粉圈与路人观感。', costBase2020: 1500, weeks: 2, stream: [1, 1], sales: [1, 1], heat: 0, buzz: 0.4, fame: 0, fandomRep: 0.5, publicRep: 0.25, fansPct: 0.0002, orgGain: 1.5, fatigue: 1, watch: 0, riskBase: 0.015, orgReq: 5, platformRisk: false,
        caught: { publicRep: 0.5, fandomRep: 0.6, heat: 0, buzz: 1, fatigue: 3, watch: 10 }, caughtLabel: '澄清帖被对方截图反打，控评痕迹明显' },
      aggressive: { id: 'aggressive', label: '集中控评巡逻', short: '控评巡逻', desc: '组织粉丝轮班巡逻话题、集中点赞压黑评、对负面贴进行举报与反驳；舆论改善明显，但高强度控评容易引来路人反感。', costBase2020: 7000, weeks: 2, stream: [1, 1], sales: [1, 1], heat: 0, buzz: 0.7, fame: 0, fandomRep: 0.4, publicRep: 0.15, fansPct: 0.0002, orgGain: 2.0, fatigue: 3, watch: 1.0, riskBase: 0.07, orgReq: 30, platformRisk: false,
        caught: { publicRep: 2.0, fandomRep: 1.5, heat: 0, buzz: 2, fatigue: 6, watch: 15 }, caughtLabel: '控评话术高度雷同被做成合集，引发「捂嘴」反噬' },
      bot: { id: 'bot', label: '水军刷好评 / 反串', short: '水军控评', desc: '雇佣水军小号刷好评、给黑帖点灭，甚至反串黑对家；短期舆论看似占优，但账号注册时间 / 话术重合度一旦被扒，反噬最严重。', costBase2020: 18000, weeks: 2, stream: [1, 1], sales: [1, 1], heat: 0, buzz: 1.0, fame: 0, fandomRep: 0.05, publicRep: 0.3, fansPct: 0.0002, orgGain: 0.5, fatigue: 6, watch: 4, riskBase: 0.28, orgReq: 55, platformRisk: false,
        caught: { publicRep: 4.5, fandomRep: 3.2, heat: 0, buzz: 12, fatigue: 12, watch: 25 }, caughtLabel: '水军账号与控评文案被论坛扒皮，路人缘与粉圈口碑双崩' },
    },
  },
];

export const FAN_OPS_TACTIC_MAP: Record<FanOpTacticId, FanOpsTacticDef> = Object.fromEntries(FAN_OPS_TACTICS.map((t) => [t.id, t])) as Record<FanOpTacticId, FanOpsTacticDef>;

export function fanOpsIntensityDef(tacticId: FanOpTacticId, intensity: FanOpIntensity): FanOpsIntensityDef {
  return FAN_OPS_TACTIC_MAP[tacticId].intensities[intensity];
}

/** 粉丝组织度默认值：死忠盘越大、粉圈口碑越好，越有成体系的后援会 / 数据组 */
export function defaultFanOpsOrg(artist: Pick<Artist, 'id' | 'diehardFans' | 'fandomRep'>): FanOpsOrg {
  const die = Math.max(0, artist.diehardFans ?? 0);
  const fanRep = artist.fandomRep ?? 55;
  const orgLevel = clamp(10 + Math.log10(1 + die) * 3 + fanRep * 0.3, 5, 80);
  return { artistId: artist.id, orgLevel, fatigue: 0, watch: 0, strikes: 0, totalSpent: 0 };
}

export function ensureFanOpsState(s: GameState): FanOpsState {
  if (!s.fanOps) {
    s.fanOps = { orgs: {}, campaigns: [], history: [], cooldowns: {}, totalSpent: 0 };
  }
  const st = s.fanOps;
  if (!st.orgs) st.orgs = {};
  if (!Array.isArray(st.campaigns)) st.campaigns = [];
  if (!Array.isArray(st.history)) st.history = [];
  if (!st.cooldowns) st.cooldowns = {};
  if (!Number.isFinite(st.totalSpent)) st.totalSpent = 0;
  for (const a of s.artists) {
    if (!st.orgs[a.id]) st.orgs[a.id] = defaultFanOpsOrg(a);
  }
  return st;
}

export function fanOpsOrgFor(s: GameState, artist: Artist): FanOpsOrg {
  const existing = s.fanOps?.orgs?.[artist.id];
  return existing ?? defaultFanOpsOrg(artist);
}

function ensureOrg(s: GameState, artist: Artist): FanOpsOrg {
  const st = ensureFanOpsState(s);
  if (!st.orgs[artist.id]) st.orgs[artist.id] = defaultFanOpsOrg(artist);
  return st.orgs[artist.id];
}

function hashStr(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}

/** 独立派生 RNG：不读写主 rngState */
export function fanOpsRng(s: GameState, salt: string | number): Rng {
  let h = (2166136261 ^ ((s.seed ?? 1) >>> 0)) >>> 0;
  const mix = (n: number) => { h ^= (n >>> 0); h = Math.imul(h, 16777619) >>> 0; };
  mix(s.date?.absWeek ?? 0); mix(s.date?.year ?? 0); mix(s.date?.week ?? 0);
  if (typeof salt === 'number') mix(salt); else mix(hashStr(String(salt)));
  mix(s.fanOps?.campaigns?.length ?? 0); mix(s.fanOps?.history?.length ?? 0);
  if (h === 0) h = 1;
  return makeRng(h);
}

/** 组织度 / 疲劳 / 年代效率倍率（只放大加成部分，不放大风险） */
export function fanOpsPower(s: GameState, artist: Artist, org: FanOpsOrg, tacticId: FanOpTacticId): number {
  const fanRep = artist.fandomRep ?? 55;
  const base = clamp(0.55 + org.orgLevel / 100 * 0.35 + fanRep / 100 * 0.25 - org.fatigue / 200, 0.35, 1.25);
  const era = tacticId === 'stream_party' && s.date.year >= 2018 ? 1.25 : 1;
  return base * era;
}

/** 有效加成区间（报价展示与实际取样共用）：把基础倍率与组织效率折算成实际倍率 */
export function fanOpsEffectiveRange(s: GameState, artist: Artist, org: FanOpsOrg, tacticId: FanOpTacticId, intensity: FanOpIntensity): { stream: [number, number]; sales: [number, number]; power: number } {
  const def = fanOpsIntensityDef(tacticId, intensity);
  const power = fanOpsPower(s, artist, org, tacticId);
  const scaleRange = (r: [number, number]): [number, number] => [1 + (r[0] - 1) * power, 1 + (r[1] - 1) * power];
  return { stream: scaleRange(def.stream), sales: scaleRange(def.sales), power };
}

/** 每周被抓概率：强度基础风险 + 监控热度 + 疲劳 + 前科 + 平台年代规则（2024-04 罚金 / 2025 AI 清库加严 / 2025 D2C 规则） */
export function fanOpsDetectChance(s: GameState, org: Pick<FanOpsOrg, 'orgLevel' | 'fatigue' | 'watch' | 'strikes'>, tacticId: FanOpTacticId, intensity: FanOpIntensity): number {
  const def = fanOpsIntensityDef(tacticId, intensity);
  const year = s.date.year;
  const pol = fraudPolicyFor(year);
  let p = def.riskBase + org.watch / 500 + org.fatigue / 600 + org.strikes * 0.035 - org.orgLevel / 1000;
  if (def.platformRisk) p += pol.detectBonus * (intensity === 'bot' ? 1 : intensity === 'aggressive' ? 0.5 : 0);
  if (tacticId === 'variants' && year >= 2025 && intensity !== 'safe') p += 0.04;
  if (tacticId === 'short_video' && year >= 2024 && intensity === 'bot') p += 0.03;
  return clamp(p, 0.01, 0.9);
}

export interface FanOpsQuote {
  ok: boolean;
  error?: string;
  tactic?: FanOpsTacticDef;
  intensityDef?: FanOpsIntensityDef;
  cost: number;
  weeks: number;
  streamMin: number; streamMax: number;
  salesMin: number; salesMax: number;
  riskPerWeek: number;
  cooldownWeeks: number;
  org?: FanOpsOrg;
}

/** 战役可行性 / 成本 / 加成 / 风险报价（UI 与 launch 共用） */
export function fanOpsQuote(s: GameState, artist: Artist | undefined, tacticId: FanOpTacticId, intensity: FanOpIntensity, releaseId?: string): FanOpsQuote {
  const tactic = FAN_OPS_TACTIC_MAP[tacticId];
  const empty: FanOpsQuote = { ok: false, cost: 0, weeks: 0, streamMin: 1, streamMax: 1, salesMin: 1, salesMax: 1, riskPerWeek: 0, cooldownWeeks: 0 };
  if (!tactic) return { ...empty, error: '未知的粉圈战术' };
  const def = tactic.intensities[intensity];
  const st = ensureFanOpsState(s);
  const org = artist ? fanOpsOrgFor(s, artist) : undefined;
  const year = s.date.year;
  const cost = Math.round(def.costBase2020 * dollarScale(year));
  const key = artist ? `${artist.id}:${tacticId}` : '';
  const cdUntil = artist ? (st.cooldowns[key] ?? 0) : 0;
  const cooldownWeeks = artist ? Math.max(0, cdUntil - s.date.absWeek) : 0;
  const base: FanOpsQuote = { ...empty, tactic, intensityDef: def, cost, weeks: def.weeks, riskPerWeek: artist && org ? fanOpsDetectChance(s, org, tacticId, intensity) : 0, cooldownWeeks, org };
  if (!artist) return { ...base, error: '找不到艺人' };
  if (!s.artists.some((a) => a.id === artist.id)) return { ...base, error: '艺人不在现役名单中（离队艺人无法组织粉圈战役）' };
  if (year < tactic.fromYear) return { ...base, error: `「${tactic.name}」要到 ${tactic.fromYear} 年才出现` };
  if (st.campaigns.some((c) => c.artistId === artist.id)) return { ...base, error: '该艺人已有进行中的粉圈打投战役（同一时间只能打一场）' };
  if (cooldownWeeks > 0) return { ...base, error: `同战术冷却中：还需 ${cooldownWeeks} 周才能再次发动` };
  if (org!.orgLevel < def.orgReq) return { ...base, error: `粉丝组织度不足：需要 ≥ ${def.orgReq}（当前 ${org!.orgLevel.toFixed(0)}，可通过低强度战役或涨粉提升）` };
  if (org!.fatigue >= 80) return { ...base, error: `粉圈疲劳度过高（${org!.fatigue.toFixed(0)}/100）：粉丝已被榨干，先让粉圈休整几周` };
  if (s.label.cash < cost) return { ...base, error: `现金不足：需要 $${cost.toLocaleString()}` };
  if (tactic.needsRelease) {
    const rel = releaseId ? s.releases.find((r) => r.id === releaseId) : undefined;
    if (!rel || rel.artistId !== artist.id) return { ...base, error: '请选择该艺人的已发行作品作为打投目标' };
    if (!rel.launched) return { ...base, error: '作品尚未正式发行' };
    if (rel.soldCatalog) return { ...base, error: '曲库已出售，无法再打投' };
    if (rel.editionType) return { ...base, error: '豪华 / 纪念等特别版本不能作为打投主目标，请选原版' };
    if (rel.category === 'dvd') return { ...base, error: '影像作品不适合流媒体粉圈打投' };
    if (s.date.absWeek - rel.releaseAbsWeek > 26) return { ...base, error: '作品发行已超过 26 周：粉圈打投的边际效应太低（留给下一张新作）' };
  }
  const eff = fanOpsEffectiveRange(s, artist, org!, tacticId, intensity);
  return { ...base, ok: true, streamMin: eff.stream[0], streamMax: eff.stream[1], salesMin: eff.sales[0], salesMax: eff.sales[1] };
}

export interface FanOpsActionResult { ok: boolean; error?: string; message?: string; }

/** 发起粉圈打投战役（周间操作：成本立即扣现金，按 r64 台账计入下一份周报） */
export function launchFanOp(s: GameState, artistId: string, tacticId: FanOpTacticId, intensity: FanOpIntensity, releaseId?: string): FanOpsActionResult {
  const st = ensureFanOpsState(s);
  const artist = s.artists.find((a) => a.id === artistId);
  const tactic = FAN_OPS_TACTIC_MAP[tacticId];
  if (!tactic) return { ok: false, error: '未知的粉圈战术' };
  const quote = fanOpsQuote(s, artist, tacticId, intensity, releaseId);
  if (!quote.ok) return { ok: false, error: quote.error };
  const def = tactic.intensities[intensity];
  const org = ensureOrg(s, artist!);
  const rel = tactic.needsRelease && releaseId ? s.releases.find((r) => r.id === releaseId) : undefined;
  const eff = fanOpsEffectiveRange(s, artist!, org, tacticId, intensity);
  const rng = fanOpsRng(s, `launch:${tacticId}:${intensity}:${absKey(s)}:${artistId}:${releaseId ?? ''}`);
  const streamMid = rng.range(eff.stream[0], eff.stream[1]);
  const salesMid = rng.range(eff.sales[0], eff.sales[1]);
  // 取整到 0.001，避免浮点展示噪声
  const weeklyStreamMult = Math.round(streamMid * 1000) / 1000;
  const weeklySalesMult = Math.round(salesMid * 1000) / 1000;
  const cost = quote.cost;
  s.label.cash -= cost;
  s.label.totalCosts += cost;
  st.totalSpent += cost;
  org.totalSpent += cost;
  const camp: FanOpsCampaign = {
    id: `fo${s.seq++}`, artistId: artist!.id, artistName: artist!.name, releaseId: rel?.id, releaseTitle: rel?.title,
    tacticId, tacticName: tactic.name, icon: tactic.icon, intensity, intensityLabel: def.label, startedAbsWeek: s.date.absWeek, weeksLeft: def.weeks, totalWeeks: def.weeks,
    spent: cost, orgAtLaunch: org.orgLevel, weeklyStreamMult, weeklySalesMult, heatPerWeek: def.heat, buzzPerWeek: def.buzz, famePerWeek: def.fame, fandomRepPerWeek: def.fandomRep,
    publicRepPerWeek: def.publicRep, fansPctPerWeek: def.fansPct, orgGainPerWeek: def.orgGain, fatiguePerWeek: def.fatigue, watchPerWeek: def.watch, riskBase: def.riskBase,
    effectLabel: `${tactic.id === 'opinion_ops' ? '舆论维护' : tactic.id === 'variants' ? '多版本' : tactic.id === 'short_video' ? '短视频挑战' : '听歌派对'} · ${def.label}`,
  };
  st.campaigns.push(camp);
  st.cooldowns[`${artistId}:${tacticId}`] = s.date.absWeek + def.weeks + 3;
  const boostTxt = tacticId === 'opinion_ops'
    ? `粉圈口碑 +${(def.fandomRep * def.weeks).toFixed(1)} / 公众口碑 +${(def.publicRep * def.weeks).toFixed(1)}（粉圈与路人观感预计改善）`
    : `流媒体 ${def.weeks} 周约 ×${weeklyStreamMult.toFixed(3)}${weeklySalesMult > 1.001 ? `、销量 ×${weeklySalesMult.toFixed(3)}` : ''}`;
  const msgs: Record<FanOpTacticId, string> = {
    stream_party: `🎧 ${artist!.name} 粉丝站发起「${def.label}」集体听歌派对${rel ? `，主攻《${rel.title}》` : ''}：投入 $${cost.toLocaleString()}，${boostTxt}；每周围观被平台/榜单审计抓到的概率约 ${(quote.riskPerWeek * 100).toFixed(1)}%。`,
    short_video: `📱 ${artist!.name} 上线加速版并发动「${def.label}」短视频二创挑战${rel ? `（《${rel.title}》）` : ''}：投入 $${cost.toLocaleString()}，${boostTxt}；UGC 放量同时也会推高话题度。`,
    variants: `💽 ${artist!.name} 推出「${def.label}」多版本矩阵${rel ? `（《${rel.title}》加速版 / 伴奏 / 混音 / D2C 限定）` : ''}：投入 $${cost.toLocaleString()}，${boostTxt}；2025 起 Billboard 对 D2C 独占数字版本限 4 版并须兑换验证。`,
    opinion_ops: `🛡️ ${artist!.name} 数据组启动「${def.label}」控评反黑：投入 $${cost.toLocaleString()}，${boostTxt}；若话术与水军账号被论坛扒皮，反噬会很重。`,
  };
  news(s, `${tactic.icon} ${artist!.name} 粉圈打投：${def.label}（${tactic.name}）`, 'info', msgs[tacticId], 'player', tactic.icon);
  return { ok: true, message: msgs[tacticId] };
}

function absKey(s: GameState): string { return `${s.seed ?? 0}:${s.date.absWeek}:${s.seq}`; }

/** 主动叫停进行中的战役：无退款，记入历史 stopped */
export function stopFanOp(s: GameState, campaignId: string): FanOpsActionResult {
  const st = ensureFanOpsState(s);
  const camp = st.campaigns.find((c) => c.id === campaignId);
  if (!camp) return { ok: false, error: '找不到该打投战役' };
  const artist = s.artists.find((a) => a.id === camp.artistId);
  st.campaigns = st.campaigns.filter((c) => c.id !== campaignId);
  if (artist) { const org = ensureOrg(s, artist); org.fatigue = clamp(org.fatigue + 2, 0, 100); }
  st.history.unshift({
    id: `fh${s.seq++}`, artistId: camp.artistId, artistName: camp.artistName, releaseId: camp.releaseId, releaseTitle: camp.releaseTitle,
    tacticId: camp.tacticId, tacticName: camp.tacticName, icon: camp.icon, intensity: camp.intensity, intensityLabel: camp.intensityLabel,
    startedYear: s.startYear + Math.floor(camp.startedAbsWeek / 52), endedYear: s.date.year, weeksDone: Math.max(0, camp.totalWeeks - camp.weeksLeft),
    spent: camp.spent, result: 'stopped', penalty: 0, summary: `主动叫停「${camp.tacticName} · ${camp.intensityLabel}」（已执行 ${camp.totalWeeks - camp.weeksLeft}/${camp.totalWeeks} 周，投入不退）`,
  });
  if (st.history.length > 80) st.history.length = 80;
  const msg = `已叫停「${camp.tacticName} · ${camp.intensityLabel}」；已投入的 $${camp.spent.toLocaleString()} 不退，粉圈疲劳 +2。`;
  news(s, `⏹️ ${camp.artistName} 粉圈叫停「${camp.tacticName}」`, 'info', msg, 'player', '⏹️');
  return { ok: true, message: msg };
}

/** 每周粉圈打投结算：检测审计 → 正常周加成 / 粉圈疲劳 / 平台清算或到期归档 */
export function processFanOps(s: GameState, report: FinanceReport): void {
  const st = ensureFanOpsState(s);
  const year = s.date.year;
  const scale = dollarScale(year);
  const absWeek = s.date.absWeek;
  const finish = (camp: FanOpsCampaign, result: FanOpsHistoryItem['result'], penalty: number, summary: string) => {
    st.history.unshift({
      id: `fh${s.seq++}`, artistId: camp.artistId, artistName: camp.artistName, releaseId: camp.releaseId, releaseTitle: camp.releaseTitle,
      tacticId: camp.tacticId, tacticName: camp.tacticName, icon: camp.icon, intensity: camp.intensity, intensityLabel: camp.intensityLabel,
      startedYear: s.startYear + Math.floor(camp.startedAbsWeek / 52), endedYear: s.date.year, weeksDone: Math.max(0, camp.totalWeeks - camp.weeksLeft),
      spent: camp.spent, result, penalty: Math.round(penalty), summary,
    });
    if (st.history.length > 80) st.history.length = 80;
  };
  for (const camp of [...st.campaigns]) {
    const artist = s.artists.find((a) => a.id === camp.artistId);
    const rel: Release | undefined = camp.releaseId ? s.releases.find((r) => r.id === camp.releaseId) : undefined;
    const def = fanOpsIntensityDef(camp.tacticId, camp.intensity);
    const tactic = FAN_OPS_TACTIC_MAP[camp.tacticId];
    if (!artist) {
      st.campaigns = st.campaigns.filter((c) => c.id !== camp.id);
      finish(camp, 'cancelled', 0, '艺人离队，粉圈战役自动终止（未执行周数不再生效）');
      continue;
    }
    if (tactic.needsRelease && (!rel || !rel.launched || rel.soldCatalog)) {
      st.campaigns = st.campaigns.filter((c) => c.id !== camp.id);
      finish(camp, 'cancelled', 0, '作品已不可打投（已售曲库 / 下架），粉圈战役中止');
      continue;
    }
    const org = ensureOrg(s, artist);
    const chance = fanOpsDetectChance(s, org, camp.tacticId, camp.intensity);
    const rng = fanOpsRng(s, `process:${absWeek}:${camp.id}`);
    const caught = rng.chance(chance);
    if (caught) {
      // 被抓：清除本周及此前的粉圈加成、扣口碑、记前科与平台监控；2024+ 人工刷流还会触发罚金与编辑歌单封禁
      const ce = def.caught;
      artist.publicRep = clamp((artist.publicRep ?? 55) - ce.publicRep, 0, 100);
      artist.fandomRep = clamp((artist.fandomRep ?? 55) - ce.fandomRep, 0, 100);
      artist.buzz = clamp((artist.buzz ?? 25) + ce.buzz, 0, 100);
      if (rel) {
        rel.heat = clamp((rel.heat ?? 0) - ce.heat, 0, 100);
        if (rel.viralBoost && rel.viralBoost.label.startsWith('粉圈')) rel.viralBoost = undefined;
        if (rel.salesBoost && rel.salesBoost.label.startsWith('粉圈')) rel.salesBoost = undefined;
      }
      org.watch = clamp(org.watch + ce.watch, 0, 100);
      org.fatigue = clamp(org.fatigue + ce.fatigue, 0, 100);
      org.strikes += 1;
      let fine = 0;
      let extraNote = '';
      if (def.platformRisk) {
        const pol = fraudPolicyFor(year);
        if (pol.active) {
          fine = Math.round(pol.feeUsd * scale * (camp.intensity === 'bot' ? 2 : 1) * (1 + org.strikes * 0.35));
          if (fine > 0) {
            report.otherCosts += fine;
            report.costTotal += fine;
            report.divisions.corporate.costs += fine;
            if (rel) rel.totalCost += fine;
          }
          if (rel) {
            const disc = rel.discovery ?? (rel.discovery = {});
            disc.fraudStrikes = (disc.fraudStrikes ?? 0) + 1;
            disc.editorialBanUntilAbsWeek = Math.max(disc.editorialBanUntilAbsWeek ?? 0, absWeek + pol.banWeeks);
            disc.discoveryMode = false;
            delete disc.discoveryModeOnAbsWeek;
          }
          extraNote = `；平台按${year >= 2025 ? ' 2025 年起 AI 清库加严规则' : ' 2024-04 人工刷流新规'}罚款 $${fine.toLocaleString()}，并暂停编辑歌单投稿 / 入选 ${pol.banWeeks} 周（累计第 ${org.strikes} 次被抓）`;
        }
      }
      if (camp.tacticId === 'variants' && year >= 2025 && camp.intensity !== 'safe') {
        if (rel) { rel.salesBoost = undefined; rel.heat = clamp((rel.heat ?? 0) - 2, 0, 100); }
        extraNote += '；Billboard / Luminate 依 2025 D2C 新规撤销超限 D2C 独占数字版本与重复兑换计数';
      }
      if (camp.tacticId === 'opinion_ops') {
        extraNote += '；水军账号注册时间与控评话术高度重合，被 ATRL / Reddit / Base 做成合集群嘲';
      }
      st.campaigns = st.campaigns.filter((c) => c.id !== camp.id);
      const summary = `${def.caughtLabel}：公众口碑 −${ce.publicRep}、粉圈口碑 −${ce.fandomRep}${ce.buzz ? `、话题度 +${ce.buzz}` : ''}${rel ? `、《${rel.title}》热度 −${ce.heat}` : ''}${extraNote}`;
      finish(camp, 'caught', fine, summary);
      const title = camp.tacticId === 'opinion_ops'
        ? `🚨 ${artist.name} 粉圈水军控评被扒：${def.caughtLabel}`
        : `🚨 ${artist.name} 粉圈打投翻车：${tactic.name} · ${def.label}被清算`;
      news(s, title, 'bad', summary + `（本场投入 $${camp.spent.toLocaleString()} 打了水漂）`, 'player', '🚨');
      continue;
    }
    // 未被抓：本周正常生效
    if (rel) {
      if (camp.weeklyStreamMult > 1.001) applyStreamBoost(rel, { weeks: 1, mult: camp.weeklyStreamMult, heatBoost: 0.4, label: `粉圈:${camp.tacticName}` });
      if (camp.weeklySalesMult > 1.001) applySalesBoost(rel, { weeks: 1, mult: camp.weeklySalesMult, label: `粉圈:${camp.tacticName}` });
      rel.heat = clamp((rel.heat ?? 0) + camp.heatPerWeek, 0, 100);
    }
    artist.buzz = clamp((artist.buzz ?? 25) + camp.buzzPerWeek, 0, 100);
    const fameRoom = 0.35 + 0.65 * clamp(1 - artist.fame / 100, 0.1, 1);
    artist.fame = clamp(artist.fame + camp.famePerWeek * fameRoom, 0, 100);
    artist.fandomRep = clamp((artist.fandomRep ?? 55) + camp.fandomRepPerWeek, 0, 100);
    artist.publicRep = clamp((artist.publicRep ?? 55) + camp.publicRepPerWeek, 0, 100);
    if (camp.fansPctPerWeek > 0) queueFans(artist, 1 + camp.fansPctPerWeek, 0.0004, 0.0001);
    org.orgLevel = clamp(org.orgLevel + camp.orgGainPerWeek, 0, 100);
    org.fatigue = clamp(org.fatigue + camp.fatiguePerWeek, 0, 100);
    org.watch = clamp(org.watch + camp.watchPerWeek, 0, 100);
    camp.weeksLeft -= 1;
    if (camp.weeksLeft <= 0) {
      st.campaigns = st.campaigns.filter((c) => c.id !== camp.id);
      const label = camp.tacticId === 'opinion_ops' ? '舆论维护完成' : camp.weeklySalesMult > 1.001 ? `流媒体 ×${camp.weeklyStreamMult.toFixed(3)} / 销量 ×${camp.weeklySalesMult.toFixed(3)}` : `流媒体 ×${camp.weeklyStreamMult.toFixed(3)}`;
      finish(camp, 'completed', 0, `${camp.tacticName} · ${camp.intensityLabel} 执行 ${camp.totalWeeks} 周完成（${label}），未被平台 / 论坛抓到；粉圈疲劳 +${(camp.fatiguePerWeek * camp.totalWeeks).toFixed(0)}。`);
      news(s, `✅ ${artist.name} 粉圈打投收官：${camp.tacticName} · ${camp.intensityLabel}`, 'good', `历时 ${camp.totalWeeks} 周、投入 $${camp.spent.toLocaleString()} 的「${camp.tacticName} · ${def.label}」顺利收官，未被平台或论坛抓到把柄。${camp.tacticId === 'opinion_ops' ? '粉圈口碑与路人好感有所回升。' : `《${camp.releaseTitle ?? ''}》获得持续曝光。`}`, 'player', '✅');
    }
  }
  // 每周自然消退：监控热度 / 粉圈疲劳缓慢回落（给粉圈休整窗口）
  for (const org of Object.values(st.orgs)) {
    org.watch = Math.max(0, org.watch - 0.6);
    org.fatigue = Math.max(0, org.fatigue - 0.25);
  }
}

/** 汇总可出战艺人（有组织度且非高疲劳，便于 UI 提示） */
export function fanOpsReadyArtistCount(s: GameState): number {
  return s.artists.filter((a) => fanOpsOrgFor(s, a).fatigue < 80).length;
}

/** 全公司累计被抓 / 处罚次数 */
export function fanOpsTotalStrikes(s: GameState): number {
  const st = s.fanOps;
  if (!st?.orgs) return 0;
  return Object.values(st.orgs).reduce((t, o) => t + (o.strikes ?? 0), 0);
}
