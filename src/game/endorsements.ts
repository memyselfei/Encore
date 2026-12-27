/* r84：品牌代言与商务经纪写实（Brand Endorsements & Commercial Deals）
 * 现实依据：
 *  - 代言合约不是“每周发一笔钱”：常见结构 = 品牌大使（年度保底 + 签约金/分期 + 品类独家 + 形象使用权）、
 *    广告战役（短期项目制 flat fee，通常非独家）、联名/授权（保底 + 按销售额 3%–15% 提成）；经纪/管理公司一般抽 10%–20%（本作沿用合约 bookingShare）。
 *  - 品类独家（category exclusivity）是最值钱的让步：代言期间不能接竞品；毁约/丑闻触发道德条款（morals clause）可立即解约、停付并追偿。
 *  - 品牌选人看知名度、公众口碑、粉丝基本盘、话题度与流派契合；奢侈品/高定/科技旗舰对口碑与丑闻极度敏感；
 *    代言能抬升曝光与路人好感，但抗拒曝光或创作型艺人会掉快乐，过度投放也会累积疲劳。
 *  - 现实案例：Adidas 2022-10 因 Ye 反犹言论立即终止 Yeezy 合作并停止全部付款（Reuters / adidas 公告）；Tiger Woods 2009 丑闻后
 *    Accenture 立即解约、Gillette 缩减投放；Kendall Jenner × Pepsi 2017 广告因争议被撤下。
 *  - 数值全部按 2020 年美元基准 × CPI（dollarScale）折算；随机性使用独立派生 RNG（endorseRng），不消耗主 rngState，
 *    因此不影响旧存档 / 既有回放与种子复现。
 */
import type {
  ActiveEndorsement, Artist, EndorseCategory, EndorseDealType, EndorseOffer, EndorsementHistoryItem, EndorsementState,
  FinanceReport, GameState, GenreId,
} from './types';
import { clamp, makeRng, type Rng } from './rng';
import { dollarScale } from './eras';
import { queueFans } from './artists';
import { roleEnabled, roleStaff } from './roles';
import { isDelegated } from './delegation';
import { news } from './releases';
import { recoupAdvanceFromAncillary } from './contracts';
import { genreAffinity } from './genres';

export interface BrandDef {
  id: string;
  name: string;
  icon: string;
  category: EndorseCategory;
  categoryName: string;
  tier: 1 | 2 | 3;
  fromYear: number;
  minFame: number;
  minPublicRep: number;
  baseAnnual: number;  // 2020 美元基准：品牌大使年度保底（未乘艺人溢价与 CPI）
  campaignFee: number; // 2020 美元基准：短期广告战役项目费
  brandPower: number;  // 联名产品动销倍率 0.9–1.35
  collab: boolean;     // 是否开放联名/签名款合作
  genres: GenreId[];
  desc: string;
}

export const BRAND_DEFS: BrandDef[] = [
  { id: 'fizz', name: 'FizzCola 汽水', icon: '🥤', category: 'softdrink', categoryName: '碳酸饮料', tier: 1, fromYear: 1950, minFame: 28, minPublicRep: 40, baseAnnual: 380000, campaignFee: 120000, brandPower: 1.05, collab: false, genres: ['pop', 'country', 'rock'], desc: '战后婴儿潮的国民汽水，电视广告黄金年代的最大金主，偏爱大众流行与乡村摇滚。' },
  { id: 'crunch', name: 'Crunch 零食', icon: '🍿', category: 'snack', categoryName: '零食快消', tier: 1, fromYear: 1950, minFame: 25, minPublicRep: 38, baseAnnual: 300000, campaignFee: 90000, brandPower: 0.95, collab: true, genres: ['pop', 'hiphop', 'rock'], desc: '超市货架与便利店常客，喜欢用洗脑广告歌与青春偶像打电视与社媒投放。' },
  { id: 'national', name: '国民百货', icon: '🏬', category: 'retail', categoryName: '连锁百货', tier: 1, fromYear: 1950, minFame: 30, minPublicRep: 42, baseAnnual: 340000, campaignFee: 100000, brandPower: 0.95, collab: false, genres: ['pop', 'jazz', 'soul'], desc: '遍布全国的中产百货公司，节庆档期与橱窗海报是它最传统的代言形式。' },
  { id: 'veloce', name: 'Veloce 汽车', icon: '🚗', category: 'auto', categoryName: '汽车', tier: 2, fromYear: 1955, minFame: 52, minPublicRep: 50, baseAnnual: 1600000, campaignFee: 420000, brandPower: 1.2, collab: true, genres: ['rock', 'country', 'pop', 'americana'], desc: '战后公路文化与引擎广告的代表，要求代言人形象硬朗、公众口碑稳定。' },
  { id: 'lumiere', name: 'Lumière 美妆', icon: '💄', category: 'beauty', categoryName: '美妆', tier: 2, fromYear: 1955, minFame: 46, minPublicRep: 52, baseAnnual: 1400000, campaignFee: 360000, brandPower: 1.15, collab: true, genres: ['pop', 'rnb', 'soul', 'jazz'], desc: '从杂志封面走到百货专柜的美妆品牌，重视艺人的公众好感与时尚表现力。' },
  { id: 'eclat', name: 'Maison Éclat 高定', icon: '👑', category: 'fashion', categoryName: '高定时装', tier: 3, fromYear: 1960, minFame: 64, minPublicRep: 60, baseAnnual: 3800000, campaignFee: 900000, brandPower: 1.3, collab: true, genres: ['pop', 'rnb', 'jazz', 'soul'], desc: '巴黎高级定制屋：代言人必须零丑闻、红毯表现力强，合约含最严品类独家与道德条款。' },
  { id: 'aerorun', name: 'AeroRun 运动', icon: '👟', category: 'sportswear', categoryName: '运动服饰', tier: 2, fromYear: 1970, minFame: 48, minPublicRep: 48, baseAnnual: 1800000, campaignFee: 420000, brandPower: 1.22, collab: true, genres: ['pop', 'hiphop', 'rock', 'house', 'edm'], desc: '慢跑与球场文化带火的运动品牌，签歌手、球员与舞者，联名球鞋是核心生意。' },
  { id: 'denim', name: 'Denim Republic 牛仔', icon: '👖', category: 'denim', categoryName: '牛仔服饰', tier: 1, fromYear: 1970, minFame: 34, minPublicRep: 42, baseAnnual: 650000, campaignFee: 170000, brandPower: 1.05, collab: true, genres: ['rock', 'pop', 'country'], desc: '牛仔裤与青年文化的绑定者，偏爱摇滚、乡村与公路气质的艺人。' },
  { id: 'novacard', name: 'NovaCard 信用卡', icon: '💳', category: 'finance', categoryName: '金融支付', tier: 2, fromYear: 1975, minFame: 50, minPublicRep: 55, baseAnnual: 1300000, campaignFee: 320000, brandPower: 1.1, collab: false, genres: ['pop', 'rnb', 'rock'], desc: '消费金融品牌的电视与户外大牌常客，对代言人负面新闻容忍度极低。' },
  { id: 'aurum', name: 'Aurum 珠宝腕表', icon: '💎', category: 'luxury', categoryName: '奢侈珠宝腕表', tier: 3, fromYear: 1985, minFame: 66, minPublicRep: 62, baseAnnual: 4500000, campaignFee: 1050000, brandPower: 1.35, collab: true, genres: ['pop', 'rnb', 'jazz', 'soul'], desc: '瑞士与巴黎双总部的奢侈珠宝腕表屋：只签一线与传奇，代言费与解约追偿都极高。' },
  { id: 'stride', name: 'Stride 球鞋', icon: '🏀', category: 'sneaker', categoryName: '运动球鞋', tier: 2, fromYear: 1985, minFame: 54, minPublicRep: 45, baseAnnual: 2200000, campaignFee: 520000, brandPower: 1.25, collab: true, genres: ['hiphop', 'rnb', 'pop', 'house'], desc: '嘻哈与球场文化推上神坛的球鞋品牌，签名鞋联名分成是顶级合作的核心。' },
  { id: 'byte', name: 'ByteTech 电脑', icon: '💻', category: 'tech', categoryName: '消费电子', tier: 2, fromYear: 1982, minFame: 46, minPublicRep: 48, baseAnnual: 1900000, campaignFee: 460000, brandPower: 1.2, collab: true, genres: ['synthpop', 'edm', 'hiphop', 'pop'], desc: '个人电脑浪潮中的科技品牌，广告强调“酷、未来感与创造力”。' },
  { id: 'pulse', name: 'Pulse 能量饮料', icon: '⚡', category: 'energy', categoryName: '能量饮料', tier: 1, fromYear: 1995, minFame: 35, minPublicRep: 38, baseAnnual: 900000, campaignFee: 220000, brandPower: 1.15, collab: true, genres: ['rock', 'hiphop', 'edm', 'altrock', 'house'], desc: '极限运动与音乐节现场的能量饮料，喜欢高声量、强现场感的艺人。' },
  { id: 'hanstyle', name: 'HanStyle 韩妆', icon: '🌸', category: 'kbeauty', categoryName: '韩系美妆', tier: 1, fromYear: 2010, minFame: 36, minPublicRep: 48, baseAnnual: 950000, campaignFee: 230000, brandPower: 1.15, collab: true, genres: ['kpop', 'pop', 'rnb'], desc: 'K-Pop 全球化带飞的韩系美妆，重视粉丝购买力与社交平台声量。' },
  { id: 'brisa', name: 'Brisa 饮料', icon: '🍹', category: 'latam', categoryName: '拉美饮料', tier: 1, fromYear: 2005, minFame: 36, minPublicRep: 42, baseAnnual: 800000, campaignFee: 190000, brandPower: 1.05, collab: false, genres: ['latin', 'reggaeton', 'pop'], desc: '拉美与西语市场的国民饮料，偏好拉丁与雷鬼顿艺人。' },
  { id: 'nova', name: 'NovaPhone 智能手机', icon: '📱', category: 'phone', categoryName: '智能手机', tier: 3, fromYear: 2007, minFame: 60, minPublicRep: 55, baseAnnual: 4200000, campaignFee: 1000000, brandPower: 1.35, collab: true, genres: ['pop', 'hiphop', 'rnb', 'edm', 'kpop'], desc: '智能手机时代的全球旗舰品牌，广告投放覆盖电视、户外与社交平台。' },
  { id: 'echo', name: 'EchoStream 流媒体', icon: '🎧', category: 'stream', categoryName: '流媒体平台', tier: 2, fromYear: 2010, minFame: 46, minPublicRep: 50, baseAnnual: 2000000, campaignFee: 460000, brandPower: 1.2, collab: true, genres: ['pop', 'rnb', 'indie', 'hiphop', 'edm'], desc: '流媒体平台用艺人做品牌 campaign，强调歌单、现场内容与年轻听众。' },
  { id: 'loop', name: 'Loop 社交平台', icon: '📲', category: 'social', categoryName: '社交平台', tier: 3, fromYear: 2013, minFame: 60, minPublicRep: 45, baseAnnual: 3200000, campaignFee: 850000, brandPower: 1.35, collab: false, genres: ['pop', 'hiphop', 'kpop', 'latin', 'edm'], desc: '短视频与社交挑战的流量入口，看重话题度与粉丝互动，但道德条款审查极严。' },
  { id: 'glow', name: 'GlowLab D2C 美妆', icon: '🧴', category: 'dtcbeauty', categoryName: 'D2C 美妆', tier: 1, fromYear: 2015, minFame: 36, minPublicRep: 45, baseAnnual: 1100000, campaignFee: 260000, brandPower: 1.12, collab: true, genres: ['pop', 'rnb', 'kpop', 'indie'], desc: '靠社交媒体与网红测评起家的 D2C 美妆，愿意签新星并做联名款。' },
  { id: 'volta', name: 'Volta 电动车', icon: '🔋', category: 'ev', categoryName: '电动车', tier: 3, fromYear: 2018, minFame: 62, minPublicRep: 58, baseAnnual: 4000000, campaignFee: 950000, brandPower: 1.3, collab: true, genres: ['pop', 'edm', 'indie', 'synthpop'], desc: '新能源浪潮中的高端电动车品牌，强调未来感与“干净”的公众形象。' },
];

export const BRAND_MAP: Record<string, BrandDef> = Object.fromEntries(BRAND_DEFS.map((b) => [b.id, b]));

export const DEAL_TYPE_META: Record<EndorseDealType, { name: string; icon: string; short: string; desc: string }> = {
  campaign: { name: '广告战役', icon: '📣', short: '短期项目制', desc: '广告片 / 平面 / 社媒投放（4–8 周）：一次性项目费为主，通常非独家；短期曝光高，但会占用体力并累积疲劳。' },
  ambassador: { name: '品牌大使', icon: '🌟', short: '年度保底 + 品类独家', desc: '52 周年度代言：签约金 + 每周保底，含品类独家与道德条款；稳定提升路人好感与品牌曝光，抗拒曝光的艺人会痛苦。' },
  collab: { name: '联名合作', icon: '🤝', short: '保底 + 销售分成', desc: '联名产品 / 签名款（26–39 周）：保底较低，但按联名销售额收取分成，粉丝基本盘越大分成越高，含品类独家。' },
};

export const TIER_LABEL: Record<1 | 2 | 3, string> = { 1: '大众品牌', 2: '高端品牌', 3: '奢侈 / 全球旗舰' };

export function brandById(id: string): BrandDef | undefined {
  return BRAND_MAP[id];
}

export function brandsForYear(year: number): BrandDef[] {
  return BRAND_DEFS.filter((b) => b.fromYear <= year);
}

export function ensureEndorsementState(s: GameState): EndorsementState {
  if (!s.endorsements) {
    s.endorsements = { offers: [], active: [], history: [], nextOfferAbsWeek: s.date?.absWeek ?? 0, lastRefreshAbsWeek: -999, totalEarned: 0 };
  }
  const st = s.endorsements;
  if (!Array.isArray(st.offers)) st.offers = [];
  if (!Array.isArray(st.active)) st.active = [];
  if (!Array.isArray(st.history)) st.history = [];
  if (!Number.isFinite(st.nextOfferAbsWeek)) st.nextOfferAbsWeek = s.date?.absWeek ?? 0;
  if (!Number.isFinite(st.lastRefreshAbsWeek)) st.lastRefreshAbsWeek = -999;
  if (!Number.isFinite(st.totalEarned)) st.totalEarned = 0;
  return st;
}

/** 独立派生 RNG：不读写主 rngState，避免 r84 功能改变旧存档 / 种子回放与其它系统的随机序列 */
function hashStr(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}

export function endorseRng(s: GameState, salt: string | number): Rng {
  let h = (2166136261 ^ ((s.seed ?? 1) >>> 0)) >>> 0;
  const mix = (n: number) => { h ^= (n >>> 0); h = Math.imul(h, 16777619) >>> 0; };
  mix(s.date?.absWeek ?? 0); mix(s.date?.year ?? 0); mix(s.date?.week ?? 0);
  if (typeof salt === 'number') mix(salt); else mix(hashStr(String(salt)));
  mix(s.endorsements?.offers?.length ?? 0); mix(s.endorsements?.active?.length ?? 0);
  if (h === 0) h = 1;
  return makeRng(h);
}

/** r89：代言限制取消——任何签约艺人都可接代言（含唱片约 / 新人 / 休养或冷遇期），不再要求全约或商务分成 */
export function canHoldEndorsement(artist: Artist | undefined): boolean {
  return !!artist;
}

/** r89：代言商务分成兜底——没有商务分成的合约（如纯唱片约）按 20% 计算，公司仍可从代言入账 */
export function endorsementShareFor(artist: Artist | undefined): number {
  const raw = artist?.contract?.bookingShare ?? 0;
  return raw > 0 ? raw : 0.2;
}

/** r89：新人判定（知名度 < 45 或尚未发行过任何单曲 / 专辑）——品牌邀约优先「带新人」 */
export function isEndorsementNewcomer(artist: Artist): boolean {
  const h = artist.history as any;
  const released = (h?.singlesReleased ?? 0) + (h?.albumsReleased ?? 0);
  return (artist.fame ?? 0) < 45 || released === 0;
}

export function brandEligibility(s: GameState, artist: Artist, brand: BrandDef, dealType?: EndorseDealType): { ok: boolean; reason?: string } {
  const year = s.date.year;
  // r89：取消全部代言门槛（合约类型 / 商务分成 / 知名度 / 公众口碑 / 休养 / 媒体冷遇 / 联名限制）；
  // 仅保留「品牌在该年尚未成立」这一时间线事实。
  if (brand.fromYear > year) return { ok: false, reason: `品牌要到 ${brand.fromYear} 年才成立` };
  if (!artist) return { ok: false, reason: '找不到艺人' };
  void dealType;
  return { ok: true };
}

/** 艺人外观 / 气质与品牌契合度（0–100） */
export function brandFitScore(artist: Artist, brand: BrandDef): number {
  const genreBonus = Math.round(12 * genreAffinity(brand.genres, artist.genre));
  const fameBonus = clamp((artist.fame - brand.minFame) * 0.35, 0, 18);
  const repBonus = clamp(((artist.publicRep ?? 55) - brand.minPublicRep) * 0.5, 0, 16);
  const fandomBonus = clamp(((artist.fandomRep ?? 55) - 45) * 0.5, -8, 10);
  const buzzBonus = clamp(((artist.buzz ?? 25) - 20) * 0.25, 0, 10);
  const artistic = artist.prefs?.artistic ?? 50;
  const artisticBonus = artistic >= 62 && (brand.tier === 3 || brand.category === 'fashion' || brand.category === 'beauty' || brand.category === 'luxury' || brand.category === 'dtcbeauty') ? 4 : 0;
  const massMismatch = brand.tier === 1 && artistic >= 70 ? -4 : 0;
  return Math.round(clamp(44 + genreBonus + fameBonus + repBonus + fandomBonus + buzzBonus + artisticBonus + massMismatch, 5, 98));
}

/** r89：取消代言限制——不限活跃合约份数、不限独家份数、不做品类独家冲突拦截（任何艺人都可同时接多份代言） */
export function endorsementConflict(s: GameState, artistId: string, category: EndorseCategory, exclusive: boolean, ignoreDealId?: string): string | null {
  void s; void artistId; void category; void exclusive; void ignoreDealId;
  return null;
}

function roundMoney(n: number): number { return Number.isFinite(n) && n > 0 ? Math.round(n / 100) * 100 : 0; }

/** r89：代言费整体下调系数（取消限制 + 带新人后报价全面降价） */
export const ENDORSE_PAY_SCALE = 0.62;
/** r89：新人代言费额外折扣（带新人更便宜） */
export const ENDORSE_ROOKIE_FEE_MULT = 0.75;

/** 构建品牌代言邀约（纯函数 + rng；可单独用于测试 / 续约） */
export function makeEndorsementOffer(
  s: GameState, artist: Artist, brand: BrandDef, dealType: EndorseDealType, rng: Rng, opts?: { renewal?: boolean; feeMult?: number; expiresWeeks?: number },
): EndorseOffer {
  const year = s.date.year;
  const scale = dollarScale(year);
  const fit = brandFitScore(artist, brand);
  const fitMult = 0.7 + (fit / 100) * 0.6;
  const fameMult = 0.55 + clamp(artist.fame / 100, 0, 1) * 0.9;
  const fanMult = 1 + clamp(Math.log10(1 + (artist.fans ?? 0)) / 8, 0, 1) * 0.35;
  const staffMult = (1 + (roleStaff(s, 'booking')?.skill ?? 0) * 0.03) * (opts?.feeMult ?? 1);
  const jitter = rng.range(0.88, 1.14);
  const rookieMult = isEndorsementNewcomer(artist) ? ENDORSE_ROOKIE_FEE_MULT : 1;
  // r89：代言费全面降价（ENDORSE_PAY_SCALE），新人再乘额外折扣（ENDORSE_ROOKIE_FEE_MULT）
  const common = scale * fitMult * fameMult * fanMult * staffMult * jitter * ENDORSE_PAY_SCALE * rookieMult;
  let termWeeks: number, guaranteedFee: number, signingBonus: number, weeklyFee: number, royaltyRate = 0;
  if (dealType === 'ambassador') {
    termWeeks = 52;
    guaranteedFee = roundMoney(brand.baseAnnual * common);
    signingBonus = roundMoney(guaranteedFee * 0.25);
    weeklyFee = roundMoney((guaranteedFee - signingBonus) / termWeeks);
  } else if (dealType === 'campaign') {
    termWeeks = rng.int(4, 8);
    guaranteedFee = roundMoney(brand.campaignFee * (0.8 + (fit / 100) * 0.5) * common);
    signingBonus = roundMoney(guaranteedFee * 0.6);
    weeklyFee = roundMoney((guaranteedFee - signingBonus) / termWeeks);
  } else {
    termWeeks = rng.int(26, 39);
    guaranteedFee = roundMoney(brand.baseAnnual * 0.35 * common);
    signingBonus = roundMoney(guaranteedFee * 0.15);
    weeklyFee = roundMoney((guaranteedFee - signingBonus) / termWeeks);
    royaltyRate = Math.round((0.03 + (fit / 100) * 0.04) * 1000) / 1000;
  }
  guaranteedFee = Math.max(guaranteedFee, Math.round(500 * Math.max(1, scale)));
  const meta = DEAL_TYPE_META[dealType];
  const exclusive = dealType !== 'campaign';
  const exclusivityCategory: EndorseCategory | null = exclusive ? brand.category : null;
  const stats: Record<EndorseDealType, { energy: number; stress: number; fame: number; buzz: number; fans: number; rep: number }> = {
    campaign: { energy: 2.2, stress: 1.0, fame: 0.06, buzz: 0.8, fans: 0.0025, rep: 0.03 },
    ambassador: { energy: 1.3, stress: 0.6, fame: 0.035, buzz: 0.25, fans: 0.0012, rep: 0.06 },
    collab: { energy: 2.0, stress: 0.9, fame: 0.03, buzz: 0.45, fans: 0.0015, rep: 0.02 },
  };
  const st = stats[dealType];
  const tierLabel = TIER_LABEL[brand.tier];
  const titlePrefix = opts?.renewal ? '续约 · ' : '';
  const title = dealType === 'campaign'
    ? `${titlePrefix}${brand.icon} ${brand.name} · ${artist.name} 广告战役（${termWeeks} 周）`
    : dealType === 'ambassador'
      ? `${titlePrefix}${brand.icon} ${brand.name} 品牌大使 · ${artist.name}（52 周）`
      : `${titlePrefix}${brand.icon} ${brand.name} × ${artist.name} 联名合作（${termWeeks} 周）`;
  const termText = `保底总额 $${guaranteedFee.toLocaleString()}（签约金 $${signingBonus.toLocaleString()} + 周付 $${weeklyFee.toLocaleString()} × ${termWeeks} 周）`;
  const exclText = exclusive ? `含「${brand.categoryName}」品类独家` : '非独家，可同时接其他同品类短期项目';
  const desc = dealType === 'campaign'
    ? `${brand.name}（${tierLabel}）邀请 ${artist.name} 拍摄新一轮广告战役：${termText}；${exclText}；含道德条款（丑闻可致品牌停付并解约）。品牌契合度 ${fit}。`
    : dealType === 'ambassador'
      ? `${brand.name}（${tierLabel}）拟签 ${artist.name} 为年度品牌大使：${termText}，另需出席品牌活动与社媒应援；${exclText}；含道德条款，签约金按商务分成当场入账，其余按周支付。品牌契合度 ${fit}。`
      : `${brand.name}（${tierLabel}）与 ${artist.name} 推出联名产品 / 签名款：保底 $${guaranteedFee.toLocaleString()}（签约金 $${signingBonus.toLocaleString()} + 周付 $${weeklyFee.toLocaleString()}），另按联名销售额 ${(royaltyRate * 100).toFixed(1)}% 分成；${exclText}；含道德条款。品牌契合度 ${fit}。`;
  return {
    id: `en${s.seq++}`, artistId: artist.id, brandId: brand.id, brandName: brand.name, brandIcon: brand.icon, brandTier: brand.tier,
    category: brand.category, categoryName: brand.categoryName, dealType, title, desc, termWeeks, guaranteedFee, signingBonus, weeklyFee, royaltyRate,
    exclusivityCategory, moralityClause: true, energyPerWeek: st.energy, stressPerWeek: st.stress, famePerWeek: st.fame, buzzPerWeek: st.buzz,
    fansPctPerWeek: st.fans, publicRepPerWeek: st.rep, fitScore: fit, expiresAbsWeek: s.date.absWeek + (opts?.expiresWeeks ?? rng.int(3, 5)),
    createdAbsWeek: s.date.absWeek, renewal: !!opts?.renewal,
  };
}

function pickDealType(brand: BrandDef, fit: number, rng: Rng): EndorseDealType {
  const r = rng.next();
  // r89：取消联名限制——所有品牌都可联名（不再要求 brand.collab）
  if (fit >= 42 && r < 0.28) return 'collab';
  if (r < 0.72) return 'ambassador';
  void brand;
  return 'campaign';
}

/** 定期刷新品牌代言邀约（每周调用；只在满足条件时尝试生成，使用独立派生 RNG）
 *  r89：取消全部门槛（任何签约艺人都能收到邀约，不再限制合约类型 / 知名度 / 口碑 / 状态 / 活跃合约份数），
 *  并且优先「带新人」：每批邀约优先抽新人（知名度 < 45 或尚未发过作品）且新人可正常签下。 */
export function refreshEndorsementOffers(s: GameState, force = false): void {
  const st = ensureEndorsementState(s);
  const absWeek = s.date.absWeek;
  st.offers = st.offers.filter((o) => o.expiresAbsWeek > absWeek && s.artists.some((a) => a.id === o.artistId));
  if (st.offers.length >= 6) return;
  if (!force && absWeek < st.nextOfferAbsWeek) return;
  st.nextOfferAbsWeek = absWeek + 3;
  st.lastRefreshAbsWeek = absWeek;
  const year = s.date.year;
  const rng = endorseRng(s, `refresh:${absWeek}:${st.offers.length}`);
  const eligibleArtists = s.artists.filter((a) => canHoldEndorsement(a));
  if (eligibleArtists.length === 0) return;
  const newcomers = eligibleArtists.filter(isEndorsementNewcomer);
  const brands = brandsForYear(year);
  let want = rng.chance(0.8) ? (rng.chance(0.35) ? 2 : 1) : 0;
  if (st.offers.length === 0) want = Math.max(1, want);
  want = Math.min(want, 6 - st.offers.length);
  let made = 0;
  for (let attempt = 0; attempt < want * 5 && made < want; attempt++) {
    // r89 带新人：第一批优先抽新人；后续也保持较高比例抽新人
    const preferNew = newcomers.length > 0 && (st.offers.length === 0 || made === 0 || rng.chance(0.5));
    const artist = rng.pick(preferNew ? newcomers : eligibleArtists);
    const activeBrands = new Set(st.active.filter((a) => a.artistId === artist.id).map((a) => a.brandId));
    const cands = brands.filter((b) => !activeBrands.has(b.id) && !st.offers.some((o) => o.artistId === artist.id && o.brandId === b.id));
    if (!cands.length) continue;
    // 按契合度排序后从前 70% 池抽取；不再用契合度门槛淘汰新人或冷门流派
    const ranked = cands.map((b) => ({ b, fit: brandFitScore(artist, b) })).sort((a, b) => b.fit - a.fit);
    const pool = ranked.slice(0, Math.max(3, Math.ceil(ranked.length * 0.7)));
    const brand = rng.pick(pool).b;
    const fit = brandFitScore(artist, brand);
    const dealType = pickDealType(brand, fit, rng);
    const offer = makeEndorsementOffer(s, artist, brand, dealType, rng);
    st.offers.push(offer);
    made++;
  }
}

export interface EndorseActionResult { ok: boolean; error?: string; message?: string; }

export function acceptEndorsement(s: GameState, offerId: string, auto = false, byName?: string, report?: FinanceReport): EndorseActionResult {
  const st = ensureEndorsementState(s);
  const idx = st.offers.findIndex((o) => o.id === offerId);
  if (idx < 0) return { ok: false, error: '该品牌代言邀约已失效' };
  const offer = st.offers[idx];
  if (offer.expiresAbsWeek <= s.date.absWeek) { st.offers.splice(idx, 1); return { ok: false, error: '该邀约已过期' }; }
  const artist = s.artists.find((a) => a.id === offer.artistId);
  if (!artist) { st.offers.splice(idx, 1); return { ok: false, error: '找不到艺人（可能已离队）' }; }
  const brand = brandById(offer.brandId);
  if (!brand) return { ok: false, error: '找不到品牌' };
  const eligible = brandEligibility(s, artist, brand, offer.dealType);
  if (!eligible.ok) return { ok: false, error: eligible.reason };
  const conflict = endorsementConflict(s, artist.id, offer.category, offer.exclusivityCategory != null);
  if (conflict) return { ok: false, error: conflict };
  const share = endorsementShareFor(artist); // r89：无商务分成合约（如纯唱片约）按 20% 兜底
  st.offers.splice(idx, 1);
  const deal: ActiveEndorsement = {
    id: `ed${s.seq++}`, offerId: offer.id, artistId: artist.id, brandId: offer.brandId, brandName: offer.brandName, brandIcon: offer.brandIcon,
    category: offer.category, categoryName: offer.categoryName, dealType: offer.dealType, title: offer.title, termWeeks: offer.termWeeks, weeksLeft: offer.termWeeks,
    startedAbsWeek: s.date.absWeek, guaranteedFee: offer.guaranteedFee, signingBonus: offer.signingBonus, weeklyFee: offer.weeklyFee, royaltyRate: offer.royaltyRate,
    exclusivityCategory: offer.exclusivityCategory, moralityClause: offer.moralityClause, energyPerWeek: offer.energyPerWeek, stressPerWeek: offer.stressPerWeek,
    famePerWeek: offer.famePerWeek, buzzPerWeek: offer.buzzPerWeek, fansPctPerWeek: offer.fansPctPerWeek, publicRepPerWeek: offer.publicRepPerWeek, fitScore: offer.fitScore,
    totalPaid: 0, royaltyEarned: 0, suspended: 0,
  };
  st.active.push(deal);
  const companySigning = Math.round(offer.signingBonus * share);
  if (companySigning > 0) {
    if (report) {
      // 周推进内部自动接单：签约金必须进入当周报表，由周终财务统一结算现金与累计收入（不可直接改现金，否则会被报告覆盖）
      report.revenueTotal += companySigning;
      report.bookingRevenue += companySigning;
      report.bookingFeeRevenue = (report.bookingFeeRevenue ?? 0) + companySigning;
      report.divisions.management.revenue += companySigning;
    } else {
      // 玩家在周间手动签约：按 r64 周前操作台账记入现金与累计收入，下一份周报兑现
      s.label.cash += companySigning;
      s.label.totalRevenue += companySigning;
    }
    artist.contract.totalEarned = (artist.contract.totalEarned ?? 0) + companySigning;
    recoupAdvanceFromAncillary(artist, companySigning, share);
    deal.totalPaid += companySigning;
    st.totalEarned += companySigning;
  }
  const meta = DEAL_TYPE_META[offer.dealType];
  const msg = `${auto ? '【自动接单】' : ''}${artist.name} 签下「${offer.brandName}」${meta.name}：保底 $${offer.guaranteedFee.toLocaleString()}，签约金公司分成 $${companySigning.toLocaleString()} 已入账（商务分成 ${(share * 100).toFixed(0)}%）。`;
  news(s, `${offer.brandIcon} ${artist.name} 签下 ${offer.brandName} ${meta.name}`, 'money', msg + `${offer.exclusivityCategory ? ' 合约含品类独家与道德条款。' : ' 合约为非独家短期项目，含道德条款。'}`, 'player', offer.brandIcon);
  void byName;
  return { ok: true, message: msg };
}

export function declineEndorsement(s: GameState, offerId: string): EndorseActionResult {
  const st = ensureEndorsementState(s);
  const before = st.offers.length;
  st.offers = st.offers.filter((o) => o.id !== offerId);
  return before === st.offers.length ? { ok: false, error: '该邀约已失效' } : { ok: true, message: '已谢绝该品牌代言邀约' };
}

/** 谈判加价成功概率（面板展示与实际判定共用） */
export function haggleChance(s: GameState, offer: Pick<EndorseOffer, 'fitScore' | 'brandTier'>, artist: Pick<Artist, 'fame'>): number {
  const skill = roleStaff(s, 'booking')?.skill ?? 0;
  return clamp(0.30 + offer.fitScore / 250 + artist.fame / 400 + skill * 0.04 - ((offer.brandTier ?? 2) - 1) * 0.06, 0.15, 0.82);
}

/** 谈判加价：每份邀约只能尝试一次；成功按商务经纪星级提高保底 8%–19%，失败则品牌维持原价 */
export function haggleEndorsement(s: GameState, offerId: string): EndorseActionResult {
  const st = ensureEndorsementState(s);
  const offer = st.offers.find((o) => o.id === offerId);
  if (!offer) return { ok: false, error: '该邀约已失效' };
  if (offer.haggleUsed) return { ok: false, error: '这份邀约已经谈过价了，品牌方不会再次让步' };
  const artist = s.artists.find((a) => a.id === offer.artistId);
  if (!artist) return { ok: false, error: '找不到艺人' };
  const skill = roleStaff(s, 'booking')?.skill ?? 0;
  const rng = endorseRng(s, `haggle:${offer.id}:${s.date.absWeek}`);
  const chance = haggleChance(s, offer, artist);
  offer.haggleUsed = true;
  if (!rng.chance(chance)) {
    return { ok: true, message: `品牌方拒绝了加价要求，坚持原报价 $${offer.guaranteedFee.toLocaleString()}（成功率约 ${(chance * 100).toFixed(0)}%，本邀约不可再次加价）。` };
  }
  const mult = 1.08 + skill * 0.02 + rng.range(0, 0.05);
  if (offer.originalGuaranteedFee == null) offer.originalGuaranteedFee = offer.guaranteedFee;
  offer.guaranteedFee = roundMoney(offer.guaranteedFee * mult);
  offer.signingBonus = offer.dealType === 'campaign' ? roundMoney(offer.guaranteedFee * 0.6) : offer.dealType === 'ambassador' ? roundMoney(offer.guaranteedFee * 0.25) : roundMoney(offer.guaranteedFee * 0.15);
  offer.weeklyFee = roundMoney((offer.guaranteedFee - offer.signingBonus) / Math.max(1, offer.termWeeks));
  return { ok: true, message: `谈判成功：${offer.brandName} 同意将保底提高 ${((mult - 1) * 100).toFixed(1)}% 至 $${offer.guaranteedFee.toLocaleString()}（签约金 $${offer.signingBonus.toLocaleString()}，周付 $${offer.weeklyFee.toLocaleString()}）。` };
}

/** 玩家主动提前终止代言：按剩余保底的公司分成部分支付 20% 违约金（立即扣现金，记入当期成本） */
export function terminateEndorsement(s: GameState, dealId: string): EndorseActionResult {
  const st = ensureEndorsementState(s);
  const deal = st.active.find((x) => x.id === dealId);
  if (!deal) return { ok: false, error: '找不到该代言合约' };
  const artist = s.artists.find((a) => a.id === deal.artistId);
  if (!artist) return { ok: false, error: '找不到艺人' };
  const share = endorsementShareFor(artist);
  const remaining = deal.weeklyFee * Math.max(0, deal.weeksLeft);
  const cost = Math.round(remaining * share * 0.2);
  if (cost > 0) {
    s.label.cash -= cost;
    s.label.totalCosts += cost;
  }
  st.active = st.active.filter((x) => x.id !== dealId);
  pushEndorsementHistory(s, deal, artist, 'buyout');
  const msg = `已与 ${deal.brandName} 协商提前终止「${deal.title}」${cost > 0 ? `，支付违约金 $${cost.toLocaleString()}` : ''}；该品牌品类独家解除。`;
  news(s, `📄 ${artist.name} 提前终止 ${deal.brandName} 代言`, 'info', msg, 'player', '📄');
  return { ok: true, message: msg };
}

function pushEndorsementHistory(s: GameState, deal: ActiveEndorsement, artist: Artist, reason: EndorsementHistoryItem['endReason']): void {
  const st = ensureEndorsementState(s);
  st.history.unshift({
    id: `eh${s.seq++}`, brandId: deal.brandId, brandName: deal.brandName, artistId: deal.artistId, artistName: artist.name, title: deal.title,
    dealType: deal.dealType, startedYear: s.startYear + Math.floor(deal.startedAbsWeek / 52), endedYear: s.date.year,
    weeks: Math.max(0, deal.termWeeks - deal.weeksLeft), totalPaid: Math.round(deal.totalPaid), royaltyEarned: Math.round(deal.royaltyEarned),
    fitScore: deal.fitScore, endReason: reason,
  });
  if (st.history.length > 80) st.history.length = 80;
}

/** 联名产品销售分成：粉丝基本盘 × 品牌动销力 × 契合度 × 话题度 × CPI × 分成比例 */
export function collabWeeklyRoyalty(s: GameState, artist: Artist, deal: Pick<ActiveEndorsement, 'brandId' | 'fitScore' | 'royaltyRate'>): number {
  const brand = brandById(deal.brandId);
  if (!brand) return 0;
  const scale = dollarScale(s.date.year);
  const baseSales = (artist.fans ?? 0) * 0.012 + (artist.diehardFans ?? 0) * 0.22;
  const fitMult = 0.6 + clamp((deal.fitScore ?? 60) / 100, 0, 1) * 0.8;
  const buzzMult = 1 + clamp((artist.buzz ?? 25) - 20, 0, 60) * 0.005;
  const sales = baseSales * brand.brandPower * fitMult * buzzMult * scale;
  const royalty = sales * clamp(deal.royaltyRate ?? 0.04, 0, 0.15);
  return Number.isFinite(royalty) && royalty > 0 ? Math.round(royalty) : 0;
}

/** 自动接洽品牌代言（商务经纪）：接保底达标、状态安全、不违背艺人偏好与品类冲突的邀约 */
export function autoAcceptEndorsements(s: GameState, report?: FinanceReport): void {
  const st = ensureEndorsementState(s);
  if (!roleEnabled(s, 'booking')) return;
  const bookingStaff = roleStaff(s, 'booking');
  const skill = bookingStaff?.skill ?? 1;
  for (const offer of [...st.offers]) {
    const artist = s.artists.find((a) => a.id === offer.artistId);
    if (!artist || !isDelegated(s, artist, 'booking')) continue; // r1023：商务通告 / 代言分工
    if (!brandEligibility(s, artist, brandById(offer.brandId) as BrandDef, offer.dealType).ok) continue;
    if (endorsementConflict(s, artist.id, offer.category, offer.exclusivityCategory != null)) continue;
    const expectedRoyalty = offer.dealType === 'collab' ? collabWeeklyRoyalty(s, artist, { brandId: offer.brandId, fitScore: offer.fitScore, royaltyRate: offer.royaltyRate }) : 0;
    const weeklyEquivalent = offer.weeklyFee + offer.signingBonus / Math.max(1, offer.termWeeks) + expectedRoyalty;
    if (weeklyEquivalent < s.automation.bookingMinWeeklyFee) continue;
    const riskOk = artist.energy >= (skill >= 4 ? 45 : 38) && artist.stress <= (skill >= 4 ? 58 : 65) && artist.policy !== 'recover';
    const shy = (artist.prefs?.mediaShy ?? 40) > 62;
    const artistic = (artist.prefs?.artistic ?? 50) > 68;
    if (shy && (offer.dealType !== 'collab' || skill < 4)) continue;
    if (artistic && offer.dealType === 'campaign' && offer.brandTier === 1 && skill < 4) continue;
    if ((artist.prefs?.artistic ?? 50) > 70 && offer.dealType === 'ambassador' && offer.brandTier === 1) continue;
    // r89：新人 / 低知名度艺人契合度天然偏低，自动接洽门槛下调（不再把新人挡在门外）
    if (offer.fitScore < (skill >= 4 ? 32 : 38)) continue;
    if (!riskOk) continue;
    const res = acceptEndorsement(s, offer.id, true, bookingStaff?.name, report);
    if (res.ok) s.bookings.autoAcceptedThisWeek = (s.bookings.autoAcceptedThisWeek ?? 0) + 1;
  }
}

/** 每周品牌代言结算：支付周款 / 联名分成、艺人状态、道德条款审查、到期与续约、历史记录 */
export function processEndorsements(s: GameState, report: FinanceReport): void {
  const st = ensureEndorsementState(s);
  const scale = dollarScale(s.date.year);
  for (const deal of [...st.active]) {
    const artist = s.artists.find((a) => a.id === deal.artistId);
    if (!artist) {
      // 艺人离队 / 被解约：合约自动终止，不再付款（历史记录保留已入账金额）
      st.active = st.active.filter((x) => x.id !== deal.id);
      const left = s.alumni.find((a) => a.id === deal.artistId);
      pushEndorsementHistory(s, deal, left ?? ({ name: '离队艺人' } as Artist), 'artist_left');
      continue;
    }
    if (artist.rehab) {
      st.active = st.active.filter((x) => x.id !== deal.id);
      pushEndorsementHistory(s, deal, artist, 'artist_rehab');
      news(s, `🏥 ${deal.brandName} 暂停与 ${artist.name} 的代言合作`, 'bad', `${artist.name} 因健康 / 休养原因暂停工作，品牌方依照合约中止「${deal.title}」，后续款项暂停支付。`, 'player', '🏥');
      continue;
    }
    const brand = brandById(deal.brandId);
    const share = endorsementShareFor(artist);
    // 道德条款审查：丑闻 / 媒体冷遇 / 电台封杀 / 口碑崩塌触发品牌方审查，连续 2 周则解约并追偿
    const scandal = (artist.mediaPenaltyWeeks ?? 0) > 0 || ((artist.radioBanWeeks ?? 0) > 0 && !!artist.radioBanReason) || (artist.publicRep ?? 55) < 28 || (artist.fandomRep ?? 55) < 20;
    if (deal.moralityClause && scandal) {
      deal.suspended = (deal.suspended ?? 0) + 1;
      if (deal.suspended >= 2) {
        const clawback = Math.round(deal.signingBonus * share * 0.25);
        st.active = st.active.filter((x) => x.id !== deal.id);
        pushEndorsementHistory(s, deal, artist, 'morality');
        if (clawback > 0) {
          report.otherCosts += clawback;
          report.costTotal += clawback;
          report.divisions.management.costs += clawback;
        }
        news(s, `🚫 ${deal.brandName} 依道德条款终止 ${artist.name} 代言`, 'drama', `${artist.name} 近期丑闻 / 舆论风波持续发酵，${deal.brandName} 宣布立即终止「${deal.title}」并停止支付后续款项${clawback > 0 ? `，追偿已付签约金 $${clawback.toLocaleString()}（计入本周费用）` : ''}。`, 'player', '🚫');
      } else {
        news(s, `⚠️ ${deal.brandName} 对 ${artist.name} 启动道德条款审查`, 'bad', `${artist.name} 的负面舆情触发 ${deal.brandName} 合约中的道德条款：品牌方暂停本周投放与付款，若风波持续将立即解约并追偿。`, 'player', '⚠️');
      }
      continue;
    }
    deal.suspended = 0;
    const companyFee = Math.round(deal.weeklyFee * share);
    const royalty = deal.dealType === 'collab' ? Math.round(collabWeeklyRoyalty(s, artist, deal) * share) : 0;
    const total = companyFee + royalty;
    if (total > 0) {
      report.revenueTotal += total;
      report.bookingRevenue += total;
      report.bookingFeeRevenue = (report.bookingFeeRevenue ?? 0) + total;
      report.divisions.management.revenue += total;
      deal.totalPaid += total;
      deal.royaltyEarned += royalty;
      st.totalEarned += total;
      artist.contract.totalEarned = (artist.contract.totalEarned ?? 0) + total;
      recoupAdvanceFromAncillary(artist, total, share);
    }
    // 艺人状态：代言抬曝光但占精力；抗拒曝光者痛苦，联名受创作型欢迎
    artist.energy = clamp(artist.energy - deal.energyPerWeek, 0, 100);
    artist.stress = clamp(artist.stress + deal.stressPerWeek, 0, 100);
    const fameRoom = 0.25 + 0.75 * clamp(1 - artist.fame / 100, 0.1, 1);
    artist.fame = clamp(artist.fame + deal.famePerWeek * fameRoom, 0, 100);
    artist.buzz = clamp((artist.buzz ?? 25) + deal.buzzPerWeek, 0, 100);
    artist.publicRep = clamp((artist.publicRep ?? 55) + deal.publicRepPerWeek, 0, 100);
    const shy = artist.prefs?.mediaShy ?? 40;
    if (shy > 60 && deal.dealType !== 'collab') {
      artist.happiness = clamp(artist.happiness - 0.5, 0, 100);
      artist.fandomRep = clamp((artist.fandomRep ?? 55) - 0.1, 0, 100);
    } else if (deal.dealType === 'collab') {
      artist.happiness = clamp(artist.happiness + 0.2, 0, 100);
      artist.fandomRep = clamp((artist.fandomRep ?? 55) + 0.04, 0, 100);
    }
    if (deal.dealType === 'campaign') artist.fatigue = clamp((artist.fatigue ?? 10) + 0.25, 0, 100);
    else if (deal.dealType === 'collab') artist.fatigue = clamp((artist.fatigue ?? 10) + 0.1, 0, 100);
    else artist.fatigue = clamp((artist.fatigue ?? 10) + 0.05, 0, 100);
    queueFans(artist, 1 + deal.fansPctPerWeek, 0.0006, 0.0002);
    deal.weeksLeft -= 1;
    if (deal.weeksLeft <= 0) {
      st.active = st.active.filter((x) => x.id !== deal.id);
      pushEndorsementHistory(s, deal, artist, 'completed');
      const meta = DEAL_TYPE_META[deal.dealType];
      news(s, `✅ ${artist.name} 完成 ${deal.brandName} ${meta.name}`, 'good', `${artist.name} 与 ${deal.brandName} 的「${deal.title}」合约到期：累计按商务分成为公司带来 $${Math.round(deal.totalPaid).toLocaleString()}${deal.royaltyEarned > 0 ? `（其中联名分成 $${Math.round(deal.royaltyEarned).toLocaleString()}）` : ''}。`, 'player', meta.icon);
      // 续约：合作愉快且艺人仍满足门槛时，品牌方发出加价续约邀约（独立 RNG）
      const rng = endorseRng(s, `renew:${deal.id}:${s.date.absWeek}`);
      if (brand && !artist.rehab && brandEligibility(s, artist, brand, deal.dealType).ok && !endorsementConflict(s, artist.id, deal.category, deal.exclusivityCategory != null) && st.offers.length < 8 && rng.chance(0.6)) {
        const renewalDealType = deal.dealType;
        const offer = makeEndorsementOffer(s, artist, brand, renewalDealType, rng, { renewal: true, feeMult: 1.12, expiresWeeks: 4 });
        st.offers.push(offer);
        news(s, `🔁 ${deal.brandName} 向 ${artist.name} 发出续约邀约`, 'money', `${deal.brandName} 对合作效果满意，愿意以提高约 12% 的新条件续签「${meta.name}」——请到「公司与财务 → 商务与代言」处理。`, 'player', '🔁');
      }
    }
  }
  void scale;
}

/** 汇总：当前公司从品牌代言获得的已入账收入（含签约金 / 周付 / 联名分成） */
export function endorsementIncomeTotal(s: GameState): number {
  const st = s.endorsements;
  if (!st) return 0;
  return Math.round(st.totalEarned ?? 0);
}

/** 可签代言的艺人数量（UI 提示用）；r89：取消限制后全部签约艺人（含新人）都可签 */
export function endorsementEligibleArtistCount(s: GameState): number {
  return s.artists.filter((a) => canHoldEndorsement(a)).length;
}
