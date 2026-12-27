/* r85：正式音乐同步授权（Major Sync Licensing）写实
 * 现实依据（详见 docs/R85_SYNC_LICENSING.md）：
 *  - 同步授权（sync license）让音乐与影视 / 广告 / 游戏 / 预告片 / 综艺等画面结合；通常同时涉及录音母带权（master use license）与词曲权（sync license）。
 *    行业常见费率（2026 估算）：独立电影 $1K–$15K、流媒体剧集 $10K–$75K、电视网单集 $3K–$45K、全国电视广告 $50K–$800K、AAA 游戏 $15K–$150K、
 *    电影预告片 $100K–$1.5M；广告授权期常为 6–12 个月，影视多为长期 / 永久，全球范围（worldwide）比单一地区更贵；品类独家（如禁止竞品汽车广告使用同一首歌）需加价。
 *  - 后端表演版税（performance royalties，由 ASCAP / BMI 等 PRO 收取）与首付授权费是两笔钱：影视与全国广告反复播出时，后端版税可能远超首付。
 *  - 真实案例：Kate Bush《Running Up That Hill》因《怪奇物语》S4（2022）翻红，Billboard 估算两周美国目录收入约 $41.5 万、Luminate 估算一个月流媒体版税约 $230 万；
 *    Metallica《Master of Puppets》（1986）借同一季终集首次进入 Hot 100；Sophie Ellis-Bextor《Murder on the Dancefloor》（2001）因电影《Saltburn》（2023）重回英国榜 Top 2。
 *  - 本作把 r29 的「快速同步许可」（小额一次性买断，留在收件箱）保留为 Quick Sync；r85 新增正式 Major Sync Briefs：
 *    流媒体剧 / 院线电影 / 电视网剧 / 预告片 / 全国与区域广告 / AAA 与独立游戏 / 综艺 / 品牌联名 / 体育赛事；
 *    含授权期、地域、使用方式、品类独家、买断 vs 低首付 + 后端版税、谈判加价与曲库出售后的后端终止。
 *  - 独立派生 RNG（syncRng）不读写主 rngState，避免改变旧存档 / 旧种子的随机序列与既有系统回放。
 */
import type {
  ActiveSyncLicense, Artist, FinanceReport, GameState, Release, SyncBackendOption, SyncBusinessState, SyncExclusivity, SyncHistoryItem,
  SyncMediaKey, SyncOffer, SyncTerritory, SyncUsage,
} from './types';
import { clamp, makeRng, type Rng } from './rng';
import { dollarScale } from './eras';
import { applyStreamBoost, findArtistById, findReleaseById, news } from './releases';
import { hasTrait } from './artists';
import { roleEnabled, roleStaff } from './roles';
import { isDelegated } from './delegation';

export interface SyncMediaDef {
  key: SyncMediaKey;
  label: string;
  short: string;
  icon: string;
  fromYear: number;
  baseMult: number;      // 相对核心报价的媒体系数
  backendMult: number;   // 后端版税总额约为完整买断费的倍数（用于低首付方案）
  backendMinWeeks: number;
  backendMaxWeeks: number;
  termOptions: number[];
  defaultTerm: number;
  exclusiveChance: number;
  usageWeights: [SyncUsage, number][];
  heroChance: number;
  clients: string[];
  projects: string[];
  desc: string;
}

export const SYNC_MEDIA: Record<SyncMediaKey, SyncMediaDef> = {
  streaming: {
    key: 'streaming', label: '流媒体剧集', short: '流媒体', icon: '📺', fromYear: 2013, baseMult: 2.5, backendMult: 0.9, backendMinWeeks: 26, backendMaxWeeks: 52,
    termOptions: [260, 520], defaultTerm: 520, exclusiveChance: 0.08, usageWeights: [['background', 30], ['featured', 55], ['theme', 15]], heroChance: 0.5,
    clients: ['StreamFlix 流媒体', 'Maxi+ 流媒体', 'Pearl Video', 'NovaTV+'],
    projects: ['悬疑剧《雾港》', '科幻剧《星环》', '青春剧《夏日回声》', '犯罪剧《暗线》'],
    desc: '流媒体全球大剧：授权期长（5–10 年）、通常全球范围；首付 $10K–$75K，热歌 needle-drop 可更高，后端版税相对有限但曝光巨大。',
  },
  film: {
    key: 'film', label: '院线电影', short: '院线电影', icon: '🎞️', fromYear: 1950, baseMult: 2.8, backendMult: 0.5, backendMinWeeks: 13, backendMaxWeeks: 26,
    termOptions: [260, 520], defaultTerm: 520, exclusiveChance: 0.05, usageWeights: [['background', 25], ['featured', 55], ['theme', 20]], heroChance: 0.45,
    clients: ['银幕巨制影业', '独立之光影业', '银河片场'],
    projects: ['科幻大片《星际余晖》', '文艺片《雨季》', '悬疑片《无声证词》', '动作片《极速边界》'],
    desc: '院线片：首付 $20K–$500K+，通常永久 / 全球授权；影院上映与后续流媒体窗口带来后端版税，但低于全国电视广告。',
  },
  tv_network: {
    key: 'tv_network', label: '电视网剧集', short: '电视网', icon: '📡', fromYear: 1950, baseMult: 1.3, backendMult: 1.5, backendMinWeeks: 39, backendMaxWeeks: 78,
    termOptions: [156, 260], defaultTerm: 260, exclusiveChance: 0.05, usageWeights: [['background', 40], ['featured', 45], ['theme', 15]], heroChance: 0.35,
    clients: ['全国广播网', '公共电视网', '有线戏剧台'],
    projects: ['长寿医务剧《仁心》', '罪案剧《夜巡》', '家庭喜剧《屋檐下》'],
    desc: '电视网单集：首付 $3K–$45K；但剧集反复重播与联播带来长期后端表演版税，热门长寿剧的后端可能数倍于首付。',
  },
  trailer: {
    key: 'trailer', label: '电影预告片', short: '预告片', icon: '🎬', fromYear: 1950, baseMult: 3.3, backendMult: 0.3, backendMinWeeks: 8, backendMaxWeeks: 13,
    termOptions: [156, 260], defaultTerm: 260, exclusiveChance: 0.6, usageWeights: [['trailer', 100]], heroChance: 0.7,
    clients: ['大片厂预告片团队', '流媒体宣发团队', '颁奖季影片宣传方'],
    projects: ['暑期档巨制预告片', '颁奖季影片预告片', '流媒体新剧预告片'],
    desc: '预告片：首付最高档（大片厂 $100K–$1.5M+），曝光极强但后端版税有限；常要求媒体 / 品类独家并做定制剪辑。',
  },
  national_ad: {
    key: 'national_ad', label: '全国电视广告', short: '全国广告', icon: '📺', fromYear: 1950, baseMult: 3.0, backendMult: 1.6, backendMinWeeks: 26, backendMaxWeeks: 52,
    termOptions: [26, 52, 104], defaultTerm: 52, exclusiveChance: 0.62, usageWeights: [['featured', 70], ['background', 30]], heroChance: 0.4,
    clients: ['全国饮料品牌', '全国汽车集团', '全国快餐连锁', '国际美妆集团', '运动服饰巨头', '智能手机旗舰', '全国零售百货', '能量饮料品牌'],
    projects: ['夏季全国 campaign', '超级碗式大投放', '新年品牌战役', '新品上市全国广告'],
    desc: '全国电视广告：首付 $50K–$800K+（全球大牌可达 $100K–$250K+ 每侧）；授权期常 6–12 个月，排他品类独家需加价，播出期间后端版税持续不断。',
  },
  regional_ad: {
    key: 'regional_ad', label: '区域广告', short: '区域广告', icon: '📻', fromYear: 1950, baseMult: 0.7, backendMult: 0.35, backendMinWeeks: 13, backendMaxWeeks: 26,
    termOptions: [13, 26, 52], defaultTerm: 26, exclusiveChance: 0.3, usageWeights: [['background', 45], ['featured', 55]], heroChance: 0.2,
    clients: ['地方汽车经销商', '区域连锁餐厅', '本地银行', '地方啤酒品牌'],
    projects: ['区域夏季促销', '本地门店开业广告', '区域电台电视联投'],
    desc: '区域 / 本地广告：首付 $2.5K–$40K，期限较短（13 / 26 / 52 周），后端有限；适合保持曝光又不锁死歌曲。',
  },
  game_aaa: {
    key: 'game_aaa', label: 'AAA 游戏', short: 'AAA 游戏', icon: '🎮', fromYear: 1995, baseMult: 2.3, backendMult: 0.35, backendMinWeeks: 26, backendMaxWeeks: 52,
    termOptions: [260, 520], defaultTerm: 520, exclusiveChance: 0.2, usageWeights: [['in_game', 60], ['featured', 25], ['trailer', 15]], heroChance: 0.35,
    clients: ['3A 工作室', '开放世界大厂', '竞技游戏发行商'],
    projects: ['开放世界《边境线》', '射击大作《零点行动》', '奇幻 RPG《王座》'],
    desc: 'AAA 游戏：首付 $15K–$150K+，长期授权；游戏内使用与预告片曝光巨大，但游戏本身后端版税较低。',
  },
  game_indie: {
    key: 'game_indie', label: '独立游戏', short: '独立游戏', icon: '🕹️', fromYear: 1980, baseMult: 0.55, backendMult: 0.25, backendMinWeeks: 13, backendMaxWeeks: 26,
    termOptions: [156, 260], defaultTerm: 260, exclusiveChance: 0.05, usageWeights: [['in_game', 70], ['featured', 30]], heroChance: 0.2,
    clients: ['独立游戏工作室', '像素游戏团队'],
    projects: ['独立冒险游戏《灯塔》', '像素 RPG《星尘》'],
    desc: '独立游戏：首付 $500–$15K（2020 美元基准），授权期较长，曝光有限但门槛低、适合新人。',
  },
  variety: {
    key: 'variety', label: '综艺节目', short: '综艺', icon: '📺', fromYear: 1950, baseMult: 0.9, backendMult: 0.8, backendMinWeeks: 13, backendMaxWeeks: 26,
    termOptions: [52, 104], defaultTerm: 104, exclusiveChance: 0.15, usageWeights: [['theme', 45], ['background', 55]], heroChance: 0.3,
    clients: ['全国综艺频道', '流媒体真人秀', '卫视音乐节目'],
    projects: ['音乐竞演《声浪》', '旅行真人秀《在路上》', '选秀《新星计划》'],
    desc: '综艺主题曲 / 插曲：首付中等（每季 1 年或 2 年），重播带来稳定后端版税，能快速提升大众认知。',
  },
  brand_collab: {
    key: 'brand_collab', label: '品牌联名', short: '品牌联名', icon: '🤝', fromYear: 1980, baseMult: 1.6, backendMult: 0.5, backendMinWeeks: 26, backendMaxWeeks: 39,
    termOptions: [26, 52], defaultTerm: 52, exclusiveChance: 0.85, usageWeights: [['theme', 50], ['featured', 50]], heroChance: 0.3,
    clients: ['运动球鞋品牌', '美妆品牌', '潮流服饰品牌', '能量饮料品牌'],
    projects: ['联名球鞋系列', '联名彩妆盘', '夏季联名 T 恤', '联名耳机'],
    desc: '品牌联名授权：授权期 26–52 周，通常带品类独家（同一品类不能再用在竞品），首付与曝光介于广告与联名合作之间。',
  },
  sports: {
    key: 'sports', label: '体育赛事转播', short: '体育赛事', icon: '🏆', fromYear: 1960, baseMult: 1.9, backendMult: 1.1, backendMinWeeks: 26, backendMaxWeeks: 52,
    termOptions: [52, 104, 260], defaultTerm: 104, exclusiveChance: 0.45, usageWeights: [['theme', 40], ['featured', 35], ['background', 25]], heroChance: 0.35,
    clients: ['全国体育频道', '职业联盟转播方', '流媒体体育专区'],
    projects: ['职业篮球联赛宣传片', '足球联赛片头', '大赛预热短片'],
    desc: '体育赛事转播：片头 / 宣传片常用；授权期 1–5 年，赛事周复播带来可观后端版税，常带品类或媒体独家。',
  },
};

export const SYNC_USAGE_LABEL: Record<SyncUsage, string> = { background: '背景插曲', featured: '重头戏 / 画面演唱', theme: '主题曲 / 片头', trailer: '预告片配乐', in_game: '游戏内使用' };
export const SYNC_TERRITORY_LABEL: Record<SyncTerritory, string> = { us: '美国', north_america: '北美', worldwide: '全球' };
export const SYNC_EXCLUSIVE_LABEL: Record<SyncExclusivity, string> = { none: '非独家', category: '品类独家', media: '媒体独家' };
export const SYNC_AD_CATEGORIES = ['碳酸饮料', '汽车', '快餐', '美妆', '运动服饰', '智能手机', '信用卡', '能量饮料', '零售百货'];

export function syncMediaAvailable(key: SyncMediaKey, year: number): boolean {
  return !!SYNC_MEDIA[key] && SYNC_MEDIA[key].fromYear <= year;
}

export function syncMediaListForYear(year: number): SyncMediaDef[] {
  return (Object.keys(SYNC_MEDIA) as SyncMediaKey[]).map((k) => SYNC_MEDIA[k]).filter((m) => m.fromYear <= year && year >= 0);
}

export function ensureSyncBusiness(s: GameState): SyncBusinessState {
  if (!s.syncBusiness) {
    s.syncBusiness = { briefs: [], licenses: [], history: [], totalUpfront: 0, totalBackend: 0, nextBriefAbsWeek: s.date?.absWeek ?? 0, lastBriefAbsWeek: -999 };
  }
  const st = s.syncBusiness;
  if (!Array.isArray(st.briefs)) st.briefs = [];
  if (!Array.isArray(st.licenses)) st.licenses = [];
  if (!Array.isArray(st.history)) st.history = [];
  if (!Number.isFinite(st.totalUpfront)) st.totalUpfront = 0;
  if (!Number.isFinite(st.totalBackend)) st.totalBackend = 0;
  if (!Number.isFinite(st.nextBriefAbsWeek)) st.nextBriefAbsWeek = s.date?.absWeek ?? 0;
  if (!Number.isFinite(st.lastBriefAbsWeek)) st.lastBriefAbsWeek = -999;
  return st;
}

function hashStr(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}

/** 独立派生 RNG：不读写主 rngState（保证 r85 不扰动旧存档 / 种子回放） */
export function syncRng(s: GameState, salt: string | number): Rng {
  let h = (2166136261 ^ ((s.seed ?? 1) >>> 0)) >>> 0;
  const mix = (n: number) => { h ^= (n >>> 0); h = Math.imul(h, 16777619) >>> 0; };
  mix(s.date?.absWeek ?? 0); mix(s.date?.year ?? 0); mix(s.date?.week ?? 0);
  if (typeof salt === 'number') mix(salt); else mix(hashStr(String(salt)));
  mix(s.syncBusiness?.briefs?.length ?? 0); mix(s.syncBusiness?.licenses?.length ?? 0);
  if (h === 0) h = 1;
  return makeRng(h);
}

function roundMoney(n: number): number { return Number.isFinite(n) && n > 0 ? Math.round(n / 100) * 100 : 0; }

/** 授权期倍率：13 周 0.70 → 520 周（约 10 年 / 长期）1.12 */
export function syncTermMult(weeks: number): number {
  const w = Math.max(1, Number.isFinite(weeks) ? weeks : 52);
  return 0.70 + 0.42 * clamp(Math.log(w / 13 + 1) / Math.log(521 / 13 + 1), 0, 1.05);
}
export function syncUsageMult(usage: SyncUsage): number {
  return ({ background: 0.65, featured: 1.0, theme: 1.25, trailer: 1.08, in_game: 0.88 } as Record<SyncUsage, number>)[usage] ?? 1;
}
export function syncTerritoryMult(territory: SyncTerritory): number {
  return ({ us: 0.72, north_america: 0.85, worldwide: 1.0 } as Record<SyncTerritory, number>)[territory] ?? 1;
}
export function syncExclusiveMult(exclusive: SyncExclusivity): number {
  return ({ none: 1.0, category: 1.32, media: 1.55 } as Record<SyncExclusivity, number>)[exclusive] ?? 1;
}

/** 作品是否仍在可授权状态：已发行、未卖断曲库、非豪华 / 纪念等特别版本；艺人可现役或离队（母带仍归公司即可授权） */
export function syncEligibleRelease(s: GameState, rel: Release | undefined): boolean {
  if (!rel || !rel.launched || rel.soldCatalog || rel.editionType) return false;
  if (!Number.isFinite(rel.releaseAbsWeek) || rel.releaseAbsWeek > s.date.absWeek) return false;
  return !!findArtistById(s, rel.artistId);
}

export function syncEligiblePool(s: GameState): { rel: Release; artist: Artist }[] {
  const out: { rel: Release; artist: Artist }[] = [];
  for (const rel of s.releases) {
    if (!syncEligibleRelease(s, rel)) continue;
    const artist = findArtistById(s, rel.artistId);
    if (artist) out.push({ rel, artist });
  }
  return out;
}

/** 正式同步排他冲突：同作品媒体独家 / 品类独家 / 同时最多 2 份正式授权 */
export function syncConflict(s: GameState, releaseId: string, exclusive: SyncExclusivity, category?: string): string | null {
  const st = ensureSyncBusiness(s);
  const mine = st.licenses.filter((x) => x.releaseId === releaseId);
  if (mine.some((x) => x.exclusive === 'media')) return '该作品已签媒体独家同步授权，授权期内不能再授权其他用途';
  if (mine.length >= 2) return '同一作品最多同时持有 2 份正式同步授权';
  if (exclusive === 'media' && mine.length > 0) return '该作品已有进行中的同步授权，无法再签媒体独家';
  const matchCat = (x: ActiveSyncLicense) => x.exclusive === 'category' && !!category && x.exclusiveCategory === category;
  if (exclusive === 'category' && category && mine.some((x) => x.exclusive === 'category' && x.exclusiveCategory === category)) return `该作品的「${category}」品类独家已被占用`;
  if (mine.some(matchCat)) return `该作品的「${category}」品类独家已被占用，不能授权竞品用途`;
  return null;
}

/** 构建一份正式同步 Brief（纯函数 + rng；可指定媒体 / 参数用于测试） */
export function buildSyncBrief(
  s: GameState, rel: Release, artist: Artist, mediaKey: SyncMediaKey, rng: Rng,
  opts?: { usage?: SyncUsage; territory?: SyncTerritory; termWeeks?: number; exclusive?: SyncExclusivity; exclusiveCategory?: string; hero?: boolean; clientName?: string; projectName?: string },
): SyncOffer | null {
  const def = SYNC_MEDIA[mediaKey];
  if (!def || s.date.year < def.fromYear || !syncEligibleRelease(s, rel)) return null;
  const year = s.date.year;
  const scale = dollarScale(year);
  const age = Math.max(0, s.date.absWeek - rel.releaseAbsWeek);
  const recent = Math.exp(-age / 110);
  const genreSync: Partial<Record<Release['genre'], number>> = { pop: 1.15, rnb: 1.15, rock: 1.1, hiphop: 1.12, country: 0.95, folk: 1.05, jazz: 1.0, latin: 1.06, edm: 1.12, synthpop: 1.05, soul: 1.0, disco: 0.95, funk: 1.0, punk: 0.95, metal: 0.9, grunge: 0.95, reggae: 1.0, indie: 1.03, altrock: 1.03, house: 1.05, kpop: 1.05 };
  const fansMult = 1 + clamp(Math.log10(1 + (artist.fans ?? 0)) / 8, 0, 1) * 0.35;
  const buzzMult = 1 + clamp((artist.buzz ?? 25) / 200, 0, 0.25);
  const core = (6500 + Math.pow(artist.fame, 1.35) * 210 + (rel.heat ?? 0) * 600 + (hasTrait(artist, 'idol') ? 2200 : 0))
    * scale * (0.65 + 0.35 * recent) * (genreSync[rel.genre] ?? 1) * fansMult * buzzMult * (1 + (roleStaff(s, 'booking')?.skill ?? 0) * 0.025) * rng.range(0.84, 1.24);
  const usage = opts?.usage ?? rng.weighted(def.usageWeights.map(([u, w]) => ({ value: u, weight: w })));
  const territory: SyncTerritory = opts?.territory ?? (def.key === 'regional_ad' ? 'us' : def.key === 'national_ad' || def.key === 'streaming' ? (rng.chance(0.55) ? 'worldwide' : 'north_america') : rng.chance(0.6) ? 'worldwide' : rng.chance(0.55) ? 'north_america' : 'us');
  const termWeeks = opts?.termWeeks ?? rng.pick(def.termOptions);
  const roll = rng.next();
  const exclusive: SyncExclusivity = opts?.exclusive ?? (roll < def.exclusiveChance ? (def.key === 'trailer' || def.key === 'sports' ? (rng.chance(0.35) ? 'media' : 'category') : 'category') : 'none');
  const exclusiveCategory = exclusive === 'category' ? (opts?.exclusiveCategory ?? rng.pick(SYNC_AD_CATEGORIES)) : undefined;
  const hero = opts?.hero ?? rng.chance(def.heroChance);
  const fee = roundMoney(Math.max(
    Math.round(1200 * Math.max(1, scale)),
    core * def.baseMult * syncUsageMult(usage) * syncTerritoryMult(territory) * syncTermMult(termWeeks) * syncExclusiveMult(exclusive) * (hero ? 1.12 : 0.93),
  ));
  const bw = Math.min(termWeeks, Math.max(1, rng.int(def.backendMinWeeks, def.backendMaxWeeks)));
  const backendMult = def.backendMult * rng.range(0.86, 1.14);
  const backendOption: SyncBackendOption = {
    upfront: roundMoney(fee * 0.55),
    weeklyRoyalty: Math.max(0, Math.round((fee * backendMult / bw) / 10) * 10),
    weeks: bw,
  };
  const reach = Math.round(clamp(18 + artist.fame * 0.5 + (rel.heat ?? 0) * 0.48 + (hero ? 14 : 0), 8, 100));
  const reachMult = 0.7 + (reach / 100) * 0.8;
  const baseHeat: Record<SyncMediaKey, number> = { streaming: 12, film: 14, tv_network: 8, trailer: 16, national_ad: 10, regional_ad: 4, game_aaa: 11, game_indie: 5, variety: 6, brand_collab: 7, sports: 9 };
  const baseBuzz: Record<SyncMediaKey, number> = { streaming: 9, film: 10, tv_network: 5, trailer: 12, national_ad: 9, regional_ad: 3, game_aaa: 7, game_indie: 4, variety: 6, brand_collab: 7, sports: 9 };
  const clientName = opts?.clientName ?? rng.pick(def.clients);
  const projectName = opts?.projectName ?? rng.pick(def.projects);
  const exclusiveText = exclusive === 'none' ? '非独家（可同时授权其他品牌 / 作品）' : exclusive === 'media' ? '媒体独家（授权期内该作品不能再授权其他同步用途）' : `品类独家（${exclusiveCategory}，授权期内禁止竞品使用）`;
  const usageLabel = SYNC_USAGE_LABEL[usage];
  const title = `${def.icon} ${clientName} · ${projectName} ×《${rel.title}》`;
  const backendText = `或 低首付 + 后端版税：首付 $${backendOption.upfront.toLocaleString()} + 每周 $${backendOption.weeklyRoyalty.toLocaleString()} × ${backendOption.weeks} 周（总计约 $${(backendOption.upfront + backendOption.weeklyRoyalty * backendOption.weeks).toLocaleString()}；后端合计约为买断的 ${(backendMult).toFixed(2)} 倍）`;
  const desc = `${clientName} 为${def.label}「${projectName}」选中《${rel.title}》（${artist.name}）：${usageLabel}${hero ? '，核心重头戏 / 主视觉使用' : ''}；地域 ${SYNC_TERRITORY_LABEL[territory]}；授权期 ${termWeeks} 周；${exclusiveText}。买断价 $${fee.toLocaleString()}；${backendText}。曝光强度 ${reach}/100。`;
  const offer: SyncOffer = {
    id: `sb${s.seq++}`, releaseId: rel.id, artistId: artist.id, mediaType: '影视剧插曲', icon: def.icon, title, desc, fee,
    heatBoost: Math.round(baseHeat[def.key] * reachMult), buzzBoost: Math.round(baseBuzz[def.key] * reachMult), expiresAbsWeek: s.date.absWeek + rng.int(4, 6),
    mediaKey, clientName, usage, usageLabel, territory, termWeeks, exclusive, exclusiveCategory, hero, reach, backendOption,
  };
  return offer;
}

/** 定期刷新正式同步 Briefs（使用独立派生 RNG；不消耗主 rng） */
export function generateSyncBriefs(s: GameState, force = false): void {
  const st = ensureSyncBusiness(s);
  const absWeek = s.date.absWeek;
  // 过期 / 失效清理
  st.briefs = st.briefs.filter((b) => b.expiresAbsWeek > absWeek && syncEligibleRelease(s, findReleaseById(s, b.releaseId)));
  if (st.briefs.length >= 4) return;
  if (!force && absWeek < st.nextBriefAbsWeek) return;
  st.nextBriefAbsWeek = absWeek + 2;
  st.lastBriefAbsWeek = absWeek;
  const pool = syncEligiblePool(s);
  if (!pool.length) return;
  const rng = syncRng(s, `briefs:${absWeek}:${st.briefs.length}`);
  const mediaList = syncMediaListForYear(s.date.year);
  if (!mediaList.length) return;
  const score = (x: { rel: Release; artist: Artist }) => (x.rel.heat ?? 0) * 0.55 + x.artist.fame * 0.35 + x.artist.buzz * 0.1;
  const sorted = pool.slice().sort((a, b) => score(b) - score(a));
  const top = sorted.slice(0, Math.min(8, sorted.length));
  let want = rng.chance(0.75) ? (rng.chance(0.3) ? 2 : 1) : 0;
  if (st.briefs.length === 0) want = Math.max(1, want);
  want = Math.min(want, 4 - st.briefs.length);
  let made = 0;
  for (let attempt = 0; attempt < want * 6 && made < want; attempt++) {
    const pick = rng.pick(top);
    if (st.briefs.filter((b) => b.releaseId === pick.rel.id).length >= 2) continue;
    // 每份邀约随机尝试媒体，若与已签独家冲突则换一个
    let chosen: SyncMediaDef | null = null;
    for (let k = 0; k < 3; k++) {
      const def = rng.pick(mediaList);
      const cat = rng.chance(0.5) ? rng.pick(SYNC_AD_CATEGORIES) : undefined;
      const ex: SyncExclusivity = rng.chance(def.exclusiveChance) ? (rng.chance(0.22) ? 'media' : 'category') : 'none';
      const conflict = syncConflict(s, pick.rel.id, ex, ex === 'category' ? cat : undefined);
      if (!conflict && !st.briefs.some((b) => b.releaseId === pick.rel.id && b.exclusive === 'media')) { chosen = def; break; }
    }
    if (!chosen) continue;
    const brief = buildSyncBrief(s, pick.rel, pick.artist, chosen.key, rng);
    if (!brief) continue;
    if (syncConflict(s, pick.rel.id, brief.exclusive ?? 'none', brief.exclusiveCategory)) continue;
    st.briefs.push(brief);
    made++;
  }
}

export interface SyncActionResult { ok: boolean; error?: string; message?: string; }

function pushSyncHistory(s: GameState, deal: ActiveSyncLicense, endReason: SyncHistoryItem['endReason']): void {
  const st = ensureSyncBusiness(s);
  st.history.unshift({
    id: `sh${s.seq++}`, releaseId: deal.releaseId, releaseTitle: deal.releaseTitle, artistId: deal.artistId, artistName: deal.artistName,
    mediaKey: deal.mediaKey, mediaTypeLabel: deal.mediaTypeLabel, clientName: deal.clientName, choice: deal.choice, upfrontFee: Math.round(deal.upfrontFee),
    totalRoyaltyPaid: Math.round(deal.totalRoyaltyPaid), totalPaid: Math.round(deal.totalPaid),
    startedYear: s.startYear + Math.floor(deal.startedAbsWeek / 52), endedYear: s.date.year, weeks: Math.max(0, deal.termWeeks - deal.weeksLeft),
    endReason, exclusive: deal.exclusive,
  });
  if (st.history.length > 80) st.history.length = 80;
}

/** 接受正式同步 Brief：choice = buyout（全额买断）或 backend（低首付 + 后端版税） */
export function acceptSyncBrief(s: GameState, briefId: string, choice: 'buyout' | 'backend', auto = false, report?: FinanceReport): SyncActionResult {
  const st = ensureSyncBusiness(s);
  const idx = st.briefs.findIndex((b) => b.id === briefId);
  if (idx < 0) return { ok: false, error: '该同步 Brief 已失效' };
  const brief = st.briefs[idx];
  if (brief.expiresAbsWeek <= s.date.absWeek) { st.briefs.splice(idx, 1); return { ok: false, error: '该同步 Brief 已过期' }; }
  const rel = findReleaseById(s, brief.releaseId);
  if (!rel || !syncEligibleRelease(s, rel)) { st.briefs.splice(idx, 1); return { ok: false, error: '作品已不可授权（已下架 / 曲库已出售 / 未发行）' }; }
  const artist = findArtistById(s, brief.artistId);
  if (!artist) return { ok: false, error: '找不到艺人' };
  const conflict = syncConflict(s, brief.releaseId, brief.exclusive ?? 'none', brief.exclusiveCategory);
  if (conflict) return { ok: false, error: conflict };
  if (!brief.mediaKey || !brief.backendOption) return { ok: false, error: '该邀约不是正式同步 Brief（请到收件箱处理快速同步许可）' };
  const def = SYNC_MEDIA[brief.mediaKey];
  const backend = brief.backendOption;
  const upfront = choice === 'backend' ? backend.upfront : brief.fee;
  const weeklyRoyalty = choice === 'backend' ? backend.weeklyRoyalty : 0;
  const royaltyWeeks = choice === 'backend' ? backend.weeks : 0;
  const termWeeks = brief.termWeeks ?? def.defaultTerm;
  st.briefs.splice(idx, 1);
  const deal: ActiveSyncLicense = {
    id: `sl${s.seq++}`, offerId: brief.id, releaseId: rel.id, releaseTitle: rel.title, artistId: artist.id, artistName: artist.name,
    mediaKey: brief.mediaKey, icon: brief.icon, mediaTypeLabel: def.label, clientName: brief.clientName ?? def.clients[0], title: brief.title,
    usageLabel: brief.usageLabel ?? '背景插曲', territory: brief.territory ?? 'worldwide', territoryLabel: SYNC_TERRITORY_LABEL[brief.territory ?? 'worldwide'],
    exclusive: brief.exclusive ?? 'none', exclusiveCategory: brief.exclusiveCategory, termWeeks, weeksLeft: termWeeks, startedAbsWeek: s.date.absWeek,
    choice, upfrontFee: upfront, weeklyRoyalty, royaltyWeeksLeft: royaltyWeeks, royaltyWeeksTotal: royaltyWeeks, totalRoyaltyPaid: 0, totalPaid: upfront,
    heatBoost: brief.heatBoost, buzzBoost: brief.buzzBoost,
  };
  st.licenses.push(deal);
  st.totalUpfront += upfront;
  if (report) {
    report.revenueTotal += upfront;
    report.divisions.management.revenue += upfront;
  } else {
    s.label.cash += upfront;
    s.label.totalRevenue += upfront;
  }
  artist.contract.totalEarned = (artist.contract.totalEarned ?? 0) + upfront;
  // 曝光与艺人状态（与快速同步一致：立刻提升歌曲热度 / 流媒二次曝光 / 话题度）
  rel.heat = clamp((rel.heat ?? 0) + brief.heatBoost, 0, 100);
  rel.status = rel.status === 'catalog' ? 'active' : rel.status;
  if (typeof applyStreamBoost === 'function') applyStreamBoost(rel, { weeks: 3, mult: 1.10 + (brief.hero ? 0.06 : 0), label: `${def.label}同步曝光` });
  artist.buzz = clamp((artist.buzz ?? 25) + brief.buzzBoost, 0, 100);
  artist.publicRep = clamp((artist.publicRep ?? 55) + (brief.mediaKey === 'national_ad' || brief.mediaKey === 'streaming' || brief.mediaKey === 'film' ? 0.8 : 0.4), 0, 100);
  artist.happiness = clamp(artist.happiness + 2.5, 0, 100);
  if (brief.mediaKey === 'national_ad' && (artist.prefs?.artistic ?? 50) > 68) artist.happiness = clamp(artist.happiness - 1.5, 0, 100);
  const choiceLabel = choice === 'backend' ? `低首付 $${backend.upfront.toLocaleString()} + 每周后端版税 $${weeklyRoyalty.toLocaleString()} × ${royaltyWeeks} 周` : `买断 $${brief.fee.toLocaleString()}`;
  const msg = `${auto ? '【自动签约】' : ''}${artist.name}《${rel.title}》签下 ${def.label}正式同步授权：${choiceLabel}，首付款已入账；授权期 ${termWeeks} 周。`;
  news(s, `${brief.icon} 正式同步授权：${deal.clientName} ×《${rel.title}》`, 'money', msg, 'player', brief.icon);
  return { ok: true, message: msg };
}

export function declineSyncBrief(s: GameState, briefId: string): SyncActionResult {
  const st = ensureSyncBusiness(s);
  const before = st.briefs.length;
  st.briefs = st.briefs.filter((b) => b.id !== briefId);
  return before === st.briefs.length ? { ok: false, error: '该 Brief 已失效' } : { ok: true, message: '已谢绝该正式同步 Brief' };
}

/** 谈判加价成功概率（面板与判定共用）：知名高 / 歌热 / 重头戏 / 商务经纪星级越高越敢谈，品类独家客户更强势略降 */
export function haggleSyncChance(s: GameState, brief: Pick<SyncOffer, 'id' | 'releaseId' | 'hero' | 'exclusive'>, artist: Pick<Artist, 'fame'>, rel: Pick<Release, 'heat'> | undefined): number {
  const skill = roleStaff(s, 'booking')?.skill ?? 0;
  return clamp(0.28 + artist.fame / 350 + (rel?.heat ?? 0) / 400 + skill * 0.04 + (brief.hero ? 0.05 : 0) - (brief.exclusive === 'category' ? 0.04 : 0), 0.15, 0.80);
}

/** 谈判加价：每份 Brief 限 1 次；成功买断费 / 低首付 / 后端周版税同比例提高 10%–21%，失败维持原价 */
export function haggleSyncBrief(s: GameState, briefId: string): SyncActionResult {
  const st = ensureSyncBusiness(s);
  const brief = st.briefs.find((b) => b.id === briefId);
  if (!brief) return { ok: false, error: '该 Brief 已失效' };
  if (brief.haggleUsed) return { ok: false, error: '这份 Brief 已经谈过价了，客户不会再次让步' };
  const rel = findReleaseById(s, brief.releaseId);
  const artist = findArtistById(s, brief.artistId);
  if (!rel || !artist) return { ok: false, error: '找不到作品或艺人' };
  const rng = syncRng(s, `haggle:${brief.id}:${s.date.absWeek}`);
  const chance = haggleSyncChance(s, brief, artist, rel);
  brief.haggleUsed = true;
  if (!rng.chance(chance)) {
    return { ok: true, message: `客户拒绝了加价要求，维持原报价 $${brief.fee.toLocaleString()}（成功率约 ${(chance * 100).toFixed(0)}%，本 Brief 不可再次加价）。` };
  }
  const mult = 1.10 + (roleStaff(s, 'booking')?.skill ?? 0) * 0.025 + rng.range(0, 0.05);
  if (brief.originalFee == null) brief.originalFee = brief.fee;
  brief.fee = roundMoney(brief.fee * mult);
  if (brief.backendOption) {
    brief.backendOption = {
      upfront: roundMoney(brief.backendOption.upfront * mult),
      weeklyRoyalty: Math.round((brief.backendOption.weeklyRoyalty * mult) / 10) * 10,
      weeks: brief.backendOption.weeks,
    };
  }
  return { ok: true, message: `谈判成功：客户同意将报价提高 ${((mult - 1) * 100).toFixed(1)}%——买断 $${brief.fee.toLocaleString()}，后端方案首付 $${brief.backendOption?.upfront.toLocaleString()} + 每周 $${brief.backendOption?.weeklyRoyalty.toLocaleString()} × ${brief.backendOption?.weeks} 周。` };
}

/** 自动接洽正式同步 Brief（商务经纪；选择买断方案，首付计入当周 report） */
export function autoAcceptSyncBriefs(s: GameState, report?: FinanceReport): void {
  const st = ensureSyncBusiness(s);
  if (!roleEnabled(s, 'booking')) return;
  const minFee = Math.round(24000 * dollarScale(s.date.year) / 12);
  for (const brief of [...st.briefs]) {
    if (!brief.mediaKey || !brief.backendOption) continue;
    const rel = findReleaseById(s, brief.releaseId);
    const artist = findArtistById(s, brief.artistId);
    if (!rel || !artist || !syncEligibleRelease(s, rel)) continue;
    if (!isDelegated(s, artist, 'booking')) continue; // r1023：音乐同步授权归商务板块
    if ((artist.prefs?.artistic ?? 50) > 72) continue;
    if (brief.fee < minFee) continue;
    if (syncConflict(s, brief.releaseId, brief.exclusive ?? 'none', brief.exclusiveCategory)) continue;
    acceptSyncBrief(s, brief.id, 'buyout', true, report);
  }
}

/** 每周正式同步授权结算：后端版税（持续到 royaltyWeeksLeft 用完）、授权期到期归档、曲库出售终止后端 */
export function processSyncLicenses(s: GameState, report: FinanceReport): void {
  const st = ensureSyncBusiness(s);
  for (const deal of [...st.licenses]) {
    const rel = findReleaseById(s, deal.releaseId);
    if (!rel || rel.soldCatalog) {
      st.licenses = st.licenses.filter((x) => x.id !== deal.id);
      pushSyncHistory(s, deal, 'sold_catalog');
      news(s, `📼 ${deal.clientName} 同步授权因曲库出售终止`, 'info', `《${deal.releaseTitle}》曲库已出售，${deal.mediaTypeLabel}「${deal.title}」的正式同步授权随之终止；尚未支付的后端版税不再入账。`, 'player', '📼');
      continue;
    }
    if (deal.choice === 'backend' && deal.royaltyWeeksLeft > 0 && deal.weeklyRoyalty > 0) {
      const r = deal.weeklyRoyalty;
      report.revenueTotal += r;
      report.divisions.management.revenue += r;
      deal.totalRoyaltyPaid += r;
      deal.totalPaid += r;
      deal.royaltyWeeksLeft -= 1;
      st.totalBackend += r;
      const artist = findArtistById(s, deal.artistId);
      if (artist) artist.contract.totalEarned = (artist.contract.totalEarned ?? 0) + r;
    }
    deal.weeksLeft -= 1;
    if (deal.weeksLeft <= 0) {
      st.licenses = st.licenses.filter((x) => x.id !== deal.id);
      pushSyncHistory(s, deal, 'completed');
      news(s, `🎬 正式同步授权到期：${deal.clientName} ×《${deal.releaseTitle}》`, 'info', `「${deal.title}」${deal.termWeeks} 周授权期结束：累计入账 $${Math.round(deal.totalPaid).toLocaleString()}（首付 $${Math.round(deal.upfrontFee).toLocaleString()}${deal.totalRoyaltyPaid > 0 ? ` + 后端版税 $${Math.round(deal.totalRoyaltyPaid).toLocaleString()}` : ''}）。`, 'player', deal.icon);
    }
  }
}

/** 汇总：正式同步已入账总收入（首付 + 后端） */
export function syncIncomeTotal(s: GameState): number {
  const st = s.syncBusiness;
  return st ? Math.round((st.totalUpfront ?? 0) + (st.totalBackend ?? 0)) : 0;
}
