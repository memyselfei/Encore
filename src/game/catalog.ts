/* r82：版权曲库投资与运营（Catalog Investment & Royalty Funds）
 * 纯函数 + 状态迁移单一事实来源；报告见 docs/R82_CATALOG_INVEST.md。
 * 现实依据：
 *  - 曲库按 NPS（净出版/净版税收入）倍数交易：2024–2026 普通曲库约 14–18×，经典/常青出版曲库 20–30×+；2021 低利率峰值更高，
 *    2022 起加息与流媒体增速放缓使倍数和交易量回落，市场更挑剔、更看重权利干净与现金流质量。
 *  - 尽调（DD）花钱但能发现卖方虚增流水、未披露版税/诉讼负债、美国版权终止权（§203/304）与曲目集中度风险，并据此议价。
 *  - 曲库是资本性资产（收购款不计入当期经营成本）；融资方式影响回报：自有现金 / 与版税基金联合投资（基金 40%、管理费 1.5%/年、退出 15% carry、8% hurdle）/ 50% 曲库抵押贷款（基准利率 + 3.5%，5 年 bullet，LTV 契约 60%）。
 *  - 主动运营（重制/空间音频、同步推广、短视频复兴、实体收藏再版、版权审计）可提升现金流，但有成本、冷却与失败概率；自然趋势、季度波动、利率周期与强制处置同样必须计入。
 *  - 旧存档兼容：catalogInvest 懒初始化；所有接口对缺省/异常数据安全回退。 */

import type {
  CatalogActionId, CatalogBuyoutOffer, CatalogFundingMode, CatalogHolding, CatalogInvestState, CatalogListing,
  CatalogRealizedSale, CatalogRights, CatalogSellerType, CatalogTier, FinanceReport, GameState, GenreId,
} from './types';
import { clamp, evalCurve, makeRng, stateRng, type Rng } from './rng';
import { dollarScale } from './eras';

/* ---------------------------------- 常量与定义 ---------------------------------- */

export const CATALOG_REFRESH_WEEKS = 6;       // 曲库市场每 6 周刷新一批
export const CATALOG_LISTING_COUNT = 4;       // 每批 4 个标的
export const CATALOG_MAX_HOLDINGS = 24;       // 曲库管理团队上限
export const CATALOG_CLOSING_RATE = 0.02;     // 法律 / 审计 / 交割费用（交易价的 2%）
export const CATALOG_FUND_SHARE = 0.40;       // 联合投资：基金份额 40%
export const CATALOG_FUND_MGMT_RATE = 0.015;  // 基金管理费 1.5%/年（按基金出资额）
export const CATALOG_FUND_CARRY = 0.15;       // 基金超额收益分成 15%
export const CATALOG_FUND_HURDLE = 0.08;      // 8% 年化门槛收益
export const CATALOG_DEBT_LTV = 0.50;         // 曲库抵押贷款 LTV 50%
export const CATALOG_DEBT_SPREAD = 0.035;     // 贷款利率 = 基准利率 + 3.5%
export const CATALOG_DEBT_TERM_WEEKS = 260;   // 5 年 bullet
export const CATALOG_COVENANT_LTV = 0.60;     // LTV > 60% 连续 4 周触发强制处置（研究建议硬上限 60%，ABS 才到 65%）
export const CATALOG_SELL_FEE = 0.025;        // 市场出售中介/法律费 2.5%
export const CATALOG_OFFER_FEE = 0.01;        // 战略买家报价交易费 1%
export const CATALOG_OFFER_MIN_HOLD = 26;     // 持有满 26 周后才可能收到战略收购报价
export const CATALOG_QUICK_SALE_FACTOR = 0.90; // 持有 < 52 周急售折价 10%
export const CATALOG_TERMINATION_MIN_YEAR = 1985;
export const CATALOG_BASE_MULTIPLE = 16;

export const CATALOG_RIGHTS_LABEL: Record<CatalogRights, { name: string; short: string; icon: string; note: string }> = {
  master: { name: '录制母带权', short: '母带', icon: '🎚️', note: '录音母带版权（streaming / 实体 / 同步）' },
  publishing: { name: '词曲出版权', short: '词曲', icon: '🎼', note: '词曲版权与出版分成（表演权 / 机械复制 / 同步）' },
  both: { name: '母带 + 词曲', short: '全权利', icon: '💼', note: '母带与词曲出版权打包，现金流更完整' },
};

export const CATALOG_TIER_LABEL: Record<CatalogTier, { name: string; icon: string; note: string }> = {
  standard: { name: '普通曲库', icon: '📀', note: '中小型曲库，价格较低，增长与波动分化大' },
  premium: { name: '优质曲库', icon: '💿', note: '有多首热单与稳定版税，买方竞争更充分' },
  iconic: { name: '标志性曲库', icon: '👑', note: '跨时代经典曲库，倍数高、抗周期但也可能有终止权风险' },
};

export const CATALOG_FUNDING_LABEL: Record<CatalogFundingMode, { name: string; short: string; desc: string }> = {
  cash: { name: '自有现金 100%', short: '全现金', desc: '独享 100% 现金流与升值；占用现金最多、风险自担' },
  fund: { name: '与版税基金联合投资（占 60%）', short: '基金 60/40', desc: '基金出资 40%，公司占 60%；收入按 60% 分成并付基金 1.5%/年管理费，退出时基金收 15% 超额分成（8% hurdle）' },
  debt: { name: '50% 曲库抵押贷款', short: '杠杆 50%', desc: '首付 50%，贷款利率 = 基准 + 3.5%，5 年到期还本；LTV > 60% 连续 4 周会被强制处置' },
};

export const CATALOG_SELLER_TYPE_LABEL: Record<CatalogSellerType, string> = {
  artist: '艺人本人 / 乐队', estate: '艺人遗产管理方', indie: '独立厂牌', fund: '版权基金 / 投资载体', major: '大型音乐集团',
};

const GENRE_LABEL: Record<GenreId, string> = {
  pop: '流行', rock: '摇滚', soul: '灵魂乐', country: '乡村', folk: '民谣', jazz: '爵士', disco: '迪斯科', funk: '放克',
  punk: '朋克', metal: '金属', hiphop: '嘻哈', rnb: 'R&B', edm: '电子舞曲', synthpop: '合成器流行', grunge: '垃圾摇滚',
  reggae: '雷鬼', latin: '拉丁', blues: '布鲁斯', gospel: '福音', classical: '古典', swing: '摇摆乐', rockabilly: '洛卡比里',
  altrock: '另类摇滚', indie: '独立', emo: 'Emo', bluegrass: '蓝草', americana: '美式根源', smoothjazz: '顺畅爵士',
  house: '浩室', kpop: 'K-Pop', jpop: 'J-Pop', reggaeton: '雷鬼顿', citypop: 'City Pop', trap: 'Trap',
  dancepop: '舞曲流行', teenpop: '青少年流行', electropop: '电子流行', poprock: '流行摇滚', adultpop: '成人抒情', altpop: '另类流行',
  classicrock: '经典摇滚', hardrock: '硬摇滚', glammetal: '华丽金属', poppunk: '流行朋克', postgrunge: '后垃圾摇滚',
  contemporaryrnb: '当代R&B', newjackswing: '新杰克摇摆', neosoul: '新灵魂乐', altrnb: '另类R&B',
  boombap: '老派说唱', gangstarap: '匪帮说唱', crunk: '旷克说唱', drill: '钻头说唱', poprap: '流行说唱',
  classiccountry: '传统乡村', neotraditional: '新传统乡村', brocountry: '哥们乡村', outlawcountry: '亡命乡村', countrypop: '乡村流行',
  latinpop: '拉丁流行', eurodance: '欧陆舞曲', trance: '迷幻舞曲', dubstep: '回响贝斯', tropicalhouse: '热带浩室',
};
const GENRE_IDS = Object.keys(GENRE_LABEL) as GenreId[];

export function catalogGenreName(id: GenreId): string { return GENRE_LABEL[id] ?? id; }

/* 利率环境（美联储政策利率近似）与倍数曲线：2021 低利率峰值 → 2022–2026 加息后回落企稳。
 * 倍数锚点（Shot Tower 2024 成交口径）：2024 出版普通 16.1× / 含标志性 17.5×；母带普通 13.0× / 含标志性 14.2×；不含标志性的基准曲线 + 档位加成近似还原含标志性均值。 */
const BENCHMARK_RATE_CURVE: [number, number][] = [
  [1950, 0.015], [1955, 0.0175], [1960, 0.03], [1965, 0.0425], [1970, 0.065], [1975, 0.075],
  [1980, 0.135], [1985, 0.085], [1990, 0.075], [1995, 0.06], [2000, 0.055], [2005, 0.035],
  [2010, 0.005], [2015, 0.005], [2020, 0.00125], [2022, 0.0425], [2023, 0.0525], [2024, 0.04375],
  [2025, 0.03625], [2026, 0.04125], [2030, 0.035],
];
const MASTER_MULTIPLE_CURVE: [number, number][] = [
  [1950, 5.5], [1960, 6], [1970, 7], [1980, 8], [1990, 9], [2000, 7.5], [2010, 10.5],
  [2015, 13], [2019, 15], [2021, 16], [2022, 16.3], [2023, 13.8], [2024, 13.0], [2025, 13.5], [2026, 14.0], [2030, 14.0],
];
const PUBLISHING_MULTIPLE_CURVE: [number, number][] = [
  [1950, 7], [1960, 7.5], [1970, 8.5], [1980, 10], [1990, 11], [2000, 9], [2010, 12.5],
  [2015, 14.5], [2019, 16.5], [2021, 18.5], [2022, 17.8], [2023, 16.7], [2024, 16.1], [2025, 15.5], [2026, 16.0], [2030, 16.0],
];

export function catalogBenchmarkRate(year: number): number {
  return evalCurve(BENCHMARK_RATE_CURVE, Number.isFinite(year) ? year : 2020);
}

export function catalogDebtRate(year: number): number {
  return Math.round(clamp(catalogBenchmarkRate(year) + CATALOG_DEBT_SPREAD, 0.04, 0.16) * 1000) / 1000;
}

/** 流派倍数微调（单位：倍数点；Citrin 2022–24 十年以上曲库：Pop/Hip-hop/Latin 溢价，Rock/Country 略折） */
export function catalogGenreAdjustment(genre?: GenreId): number {
  if (!genre) return 0;
  switch (genre) {
    case 'pop': return 0.5;
    case 'hiphop': case 'trap': return 0.4;
    case 'latin': case 'reggaeton': return 0.3;
    case 'rnb': return 0.2;
    case 'country': case 'americana': case 'bluegrass': return -0.1;
    case 'rock': case 'altrock': case 'grunge': case 'metal': case 'punk': case 'indie': case 'emo': case 'rockabilly': return -0.2;
    case 'edm': case 'house': case 'disco': case 'synthpop': return -0.3;
    default: return 0;
  }
}

/** 曲库年代微调（单位：倍数点；1970s/80s 流媒体再发现赢家溢价，2010s 后年轻曲库折价） */
export function catalogEraAdjustment(eraFrom?: number, eraTo?: number): number {
  if (eraFrom == null || eraTo == null) return 0;
  const mid = (eraFrom + eraTo) / 2;
  if (mid >= 2015) return -1.1;
  if (mid >= 2005) return -0.3;
  if (mid >= 1995) return 0.2;
  if (mid >= 1985) return 0.6;
  if (mid >= 1975) return 0.5;
  if (mid >= 1965) return 0.3;
  return 0.1;
}

/** 当前市场公允倍数（不含买方/卖方个别议价）：权利类型基础 × 年代利率周期 + 档位 + 流派/年代 + 集中度折价 + 趋势调整 */
export function catalogMarketMultiple(year: number, rights: CatalogRights, tier: CatalogTier, concentration = 0.3, trend = 0, genre?: GenreId, eraFrom?: number, eraTo?: number): number {
  const pub = evalCurve(PUBLISHING_MULTIPLE_CURVE, year);
  const master = evalCurve(MASTER_MULTIPLE_CURVE, year);
  const base = rights === 'publishing' ? pub : rights === 'master' ? master : (pub + master) / 2 + 0.6;
  const tierAdj = tier === 'iconic' ? 6.5 : tier === 'premium' ? 2.0 : 0;
  const concAdj = -Math.max(0, clamp(concentration, 0, 0.85) - 0.22) * 9.0;
  const trendAdj = clamp(trend, -0.06, 0.08) * 30;
  const genreAdj = catalogGenreAdjustment(genre);
  const eraAdj = catalogEraAdjustment(eraFrom, eraTo);
  return Math.round(clamp(base + tierAdj + concAdj + trendAdj + genreAdj + eraAdj, 4, 40) * 100) / 100;
}

/* ---------------------------------- 小工具 ---------------------------------- */

const roundTo = (v: number, unit: number): number => Math.round(v / unit) * unit;
const round1 = (v: number): number => Math.round(v * 10) / 10;
const round2 = (v: number): number => Math.round(v * 100) / 100;
const round3 = (v: number): number => Math.round(v * 1000) / 1000;
const usd = (n: number): string => '$' + Math.round(n).toLocaleString('en-US');

function cycleSeed(seed: number, cycle: number, year: number, salt = 0): number {
  let h = (Number.isFinite(seed) ? seed >>> 0 : 1) ^ Math.imul(cycle + 1, 0x9e3779b1) ^ Math.imul(year + salt, 0x85ebca6b);
  h ^= h >>> 16; h = Math.imul(h, 0x7feb352d); h ^= h >>> 15; h = Math.imul(h, 0x846ca68b); h ^= h >>> 16;
  return (h >>> 0) || 1;
}

function pushCatalogNews(s: GameState, title: string, tone: 'good' | 'info' | 'bad' | 'money', text: string, icon: string): void {
  s.news.unshift({ id: `nw${s.seq++}`, absWeek: s.date.absWeek, year: s.date.year, week: s.date.week, title, text, tone, icon, read: false, category: 'player' });
  if (s.news.length > 160) s.news.length = 160;
}

/* ---------------------------------- 市场生成 ---------------------------------- */

const NAME_ADJ = ['Velvet', 'Golden', 'Midnight', 'Neon', 'Silver', 'Emerald', 'Royal', 'Electric', 'Crimson', 'Pacific', 'Northern', 'Sunset', 'Diamond', 'Cosmic', 'Timeless', 'Starlight', 'Hidden', 'Copper'];
const NAME_NOUN = ['Horizons', 'Echoes', 'Soul', 'Avenue', 'Ballads', 'Riffs', 'Sound', 'Vault', 'Tapes', 'Melodies', 'Anthems', 'Grooves', 'Highway', 'Garden', 'Orbit', 'Legacy', 'Archive', 'Songbook'];
const NAME_SUFFIX: Record<CatalogRights, string> = { master: 'Masters', publishing: 'Publishing', both: 'Archive' };

const SELLER_NAMES: Record<CatalogSellerType, string[]> = {
  artist: ['退休主唱本人', '老牌乐队核心成员', '资深创作歌手', '巡演归来的摇滚歌手'],
  estate: ['已故巨星遗产管理方', '传奇词曲作者基金会', '艺人遗产信托', '家族版权管理会'],
  indie: ['独立厂牌清盘方', '家族式独立音乐公司', '地区独立厂牌', '黑胶时代老厂牌'],
  fund: ['到期清算的版权基金', '需要退出的曲库投资载体', '上市版税基金', '私募曲库基金'],
  major: ['大型音乐集团剥离资产', '上市公司非核心曲库', '跨国厂牌资产重组包', '唱片集团财务投资人'],
};

const BUYOUT_BUYERS = ['战略型音乐集团', '上市版权基金', '私募股权曲库基金', '流媒体平台版权部门', '家族出版公司', '退休艺人联合体'];

const RIGHTS_WEIGHTS: Record<CatalogTier, { value: CatalogRights; weight: number }[]> = {
  standard: [{ value: 'master', weight: 0.42 }, { value: 'publishing', weight: 0.36 }, { value: 'both', weight: 0.22 }],
  premium: [{ value: 'master', weight: 0.38 }, { value: 'publishing', weight: 0.36 }, { value: 'both', weight: 0.26 }],
  iconic: [{ value: 'master', weight: 0.32 }, { value: 'publishing', weight: 0.32 }, { value: 'both', weight: 0.36 }],
};

function sellerWeights(year: number): { value: CatalogSellerType; weight: number }[] {
  if (year < 1975) return [{ value: 'artist', weight: 0.34 }, { value: 'estate', weight: 0.25 }, { value: 'indie', weight: 0.23 }, { value: 'fund', weight: 0.06 }, { value: 'major', weight: 0.12 }];
  if (year < 1995) return [{ value: 'artist', weight: 0.28 }, { value: 'estate', weight: 0.22 }, { value: 'indie', weight: 0.22 }, { value: 'fund', weight: 0.14 }, { value: 'major', weight: 0.14 }];
  return [{ value: 'artist', weight: 0.20 }, { value: 'estate', weight: 0.20 }, { value: 'indie', weight: 0.18 }, { value: 'fund', weight: 0.26 }, { value: 'major', weight: 0.16 }];
}

function buildListing(s: GameState, rng: Rng, cycle: number, slot: number): CatalogListing {
  const year = s.date.year;
  const scale = dollarScale(year);
  let tier: CatalogTier = 'standard';
  if (slot === 2) tier = 'premium';
  else if (slot === 3) {
    const canIconic = s.label.fame >= 42 || s.label.cash >= 5_000_000 * scale;
    tier = canIconic ? (rng.chance(0.55) ? 'iconic' : 'premium') : (rng.chance(0.10) ? 'iconic' : 'premium');
  }
  const rights = rng.weighted(RIGHTS_WEIGHTS[tier]);
  const sellerType = rng.weighted(sellerWeights(year));
  const seller = rng.pick(SELLER_NAMES[sellerType]);
  const genre = rng.pick(GENRE_IDS);
  const gLabel = GENRE_LABEL[genre];

  const npsRange: Record<CatalogTier, [number, number]> = {
    standard: [8_000, 42_000], premium: [55_000, 180_000], iconic: [260_000, 780_000],
  };
  const trueNps = Math.max(200, roundTo(rng.range(npsRange[tier][0], npsRange[tier][1]) * scale, scale < 0.25 ? 10 : 100));
  const overP = tier === 'standard' ? 0.28 : tier === 'premium' ? 0.20 : 0.10;
  const overstatement = rng.chance(overP) ? round3(rng.range(0.05, tier === 'iconic' ? 0.18 : 0.26)) : 0;
  const disclosedNps = Math.max(200, roundTo(trueNps / (1 - overstatement), scale < 0.25 ? 10 : 100));

  const ageMin = tier === 'iconic' ? 6 : 4;
  const ageMax = tier === 'iconic' ? 34 : tier === 'premium' ? 26 : 22;
  const eraTo = Math.max(1952, year - rng.int(ageMin, ageMax));
  const eraFrom = Math.max(1950, eraTo - rng.int(2, tier === 'iconic' ? 18 : 12));
  const songs = tier === 'iconic' ? rng.int(60, 220) : tier === 'premium' ? rng.int(35, 130) : rng.int(18, 75);
  const hits = tier === 'iconic' ? rng.int(5, 14) : tier === 'premium' ? rng.int(1, 6) : rng.int(0, 3);
  const trend = round3(tier === 'iconic' ? rng.range(0.005, 0.062) : tier === 'premium' ? rng.range(-0.018, 0.048) : rng.range(-0.045, 0.022));
  const concentration = round2(tier === 'iconic' ? rng.range(0.10, 0.32) : tier === 'premium' ? rng.range(0.18, 0.48) : rng.range(0.25, 0.62));
  const volatility = round3(tier === 'iconic' ? rng.range(0.02, 0.055) : tier === 'premium' ? rng.range(0.03, 0.07) : rng.range(0.04, 0.09));
  const flagship = tier === 'iconic' && rng.chance(0.6);

  const marketMult = catalogMarketMultiple(year, rights, tier, concentration, trend, genre, eraFrom, eraTo);
  const sellerAdj = sellerType === 'fund' ? -0.6 : sellerType === 'major' ? 0.3 : sellerType === 'estate' ? 0.15 : 0;
  const askMultiple = round1(clamp(marketMult + rng.range(-0.5, 0.6) + sellerAdj, 4, 40));
  const askPrice = Math.max(1000, roundTo(disclosedNps * askMultiple, 1000));

  const liabP = tier === 'standard' ? 0.14 : tier === 'premium' ? 0.10 : 0.08;
  const hiddenLiability = rng.chance(liabP) ? Math.max(1000, roundTo(askPrice * rng.range(0.03, 0.10), 1000)) : 0;
  let termination = false, terminationYears = 0, terminationShare = 0;
  if (year >= CATALOG_TERMINATION_MIN_YEAR) {
    const termP = tier === 'iconic' ? 0.15 : tier === 'premium' ? 0.12 : 0.10;
    if (rng.chance(termP)) {
      termination = true;
      terminationYears = rng.int(5, 12);
      terminationShare = round2(rng.range(0.35, 0.55));
    }
  }

  let name = `${rng.pick(NAME_ADJ)} ${rng.pick(NAME_NOUN)} ${NAME_SUFFIX[rights]}`;
  if (slot >= 2 && year >= 1990) name = `${name} ${year >= 2010 ? 'Holdings' : 'Group'}`;
  const rightsNote = CATALOG_RIGHTS_LABEL[rights].note;
  const tierFlavor = tier === 'iconic' ? '包含跨时代代表作与多首榜单热单，属于买方追逐的 trophy asset，但要警惕权利终止与高估值。'
    : tier === 'premium' ? '拥有数首可识别的热单与稳定版税流，属于机构配置型曲库。'
      : '中小型曲库，增长与波动分化较大，适合用尽调寻找错杀与运营空间。';
  const description = `${eraFrom}–${eraTo} 年${gLabel}曲库，${songs} 首曲目 / ${hits} 首热单；${rightsNote}。${tierFlavor}`;
  return {
    id: `cat-${cycle}-${slot}`, cycle, name, icon: CATALOG_RIGHTS_LABEL[rights].icon, seller, sellerType, rights, genre,
    eraFrom, eraTo, songs, hits, tier, disclosedNps, trueNps, askMultiple, askPrice, trend, concentration, volatility, flagship,
    hidden: { npsOverstatement: overstatement, hiddenLiability, termination, terminationYears, terminationShare },
    ddLevel: 0, description, expiresAbsWeek: s.date.absWeek + CATALOG_REFRESH_WEEKS,
  };
}

function refreshCatalogMarket(s: GameState, st: CatalogInvestState): void {
  const cycle = (st.cycle || 0) + 1;
  const rng = makeRng(cycleSeed(s.seed, cycle, s.date.year, 82));
  const listings: CatalogListing[] = [];
  const used = new Set<string>();
  for (let slot = 0; slot < CATALOG_LISTING_COUNT; slot++) {
    let l = buildListing(s, rng, cycle, slot);
    let guard = 0;
    while (used.has(l.name) && guard < 6) { l = buildListing(s, rng, cycle, slot); guard++; }
    if (used.has(l.name)) l.name = `${l.name} ${['II', 'III', 'IV', 'V'][Math.min(3, slot)]}`;
    used.add(l.name); listings.push(l);
  }
  st.cycle = cycle; st.listings = listings; st.nextRefreshAbsWeek = s.date.absWeek + CATALOG_REFRESH_WEEKS;
}

export function ensureCatalogState(s: GameState): CatalogInvestState {
  if (!s.catalogInvest || typeof s.catalogInvest !== 'object') {
    s.catalogInvest = { cycle: 0, nextRefreshAbsWeek: -1, listings: [], holdings: [], realized: [] };
  }
  const st = s.catalogInvest;
  if (!Array.isArray(st.listings)) st.listings = [];
  if (!Array.isArray(st.holdings)) st.holdings = [];
  if (!Array.isArray(st.realized)) st.realized = [];
  if (!Number.isFinite(st.cycle)) st.cycle = 0;
  if (!Number.isFinite(st.nextRefreshAbsWeek)) st.nextRefreshAbsWeek = -1;
  if (s.date.absWeek >= st.nextRefreshAbsWeek) refreshCatalogMarket(s, st);
  return st;
}

/* ---------------------------------- 尽调 / 定价 / 披露 ---------------------------------- */

export function catalogDdCost(s: GameState, l: CatalogListing): number {
  if (!l || l.ddLevel >= 2) return 0;
  const scale = dollarScale(s.date.year);
  const raw = l.ddLevel === 0 ? Math.max(1500 * scale, l.askPrice * 0.0025) : Math.max(6000 * scale, l.askPrice * 0.0075);
  return Math.max(100, roundTo(raw, 100));
}

/** 尽调后议价：初步 -2%；全面 -4% 基础 + 发现问题的折让（总额上限 24%），无需玩家反复讨价还价 */
export function catalogNegotiatedDiscount(l: CatalogListing): number {
  if (!l) return 0;
  if (l.ddLevel <= 0) return 0;
  if (l.ddLevel === 1) return 0.02;
  let d = 0.04;
  d += Math.min(0.10, (l.hidden.npsOverstatement || 0) * 0.6);
  if (l.hidden.hiddenLiability > 0 && l.askPrice > 0) d += Math.min(0.10, l.hidden.hiddenLiability / l.askPrice);
  if (l.hidden.termination) d += 0.06;
  return Math.min(0.24, d);
}

export function catalogEffectivePrice(s: GameState, l: CatalogListing): number {
  if (!l) return 0;
  const disc = catalogNegotiatedDiscount(l);
  return Math.max(1000, roundTo(l.askPrice * (1 - disc), 1000));
}

export interface CatalogReveal {
  exactNps?: number;
  npsLow?: number;
  npsHigh?: number;
  overstatement: 'unknown' | 'clear' | 'suspected' | 'confirmed';
  liability: 'unknown' | 'clear' | 'possible' | 'confirmed';
  termination: 'unknown' | 'clear' | 'possible' | 'confirmed';
  summary: string;
}

/** 根据当前尽调等级给出可安全展示的信息（DD1 只给区间与红旗；DD2 给精确值） */
export function catalogReveal(l: CatalogListing): CatalogReveal {
  if (!l || l.ddLevel <= 0) {
    return { overstatement: 'unknown', liability: 'unknown', termination: 'unknown', summary: '尚未尽调：卖方披露数据未经独立核验。' };
  }
  const h = l.hidden;
  if (l.ddLevel === 1) {
    const low = Math.max(100, Math.round(l.trueNps * 0.90));
    const high = Math.round(l.trueNps * 1.10);
    const over = h.npsOverstatement > 0.03;
    const other = h.hiddenLiability > 0 || h.termination;
    const parts: string[] = [`初步尽调：年化净收入合理区间约 ${usd(low)}–${usd(high)}（披露 ${usd(l.disclosedNps)}）。`];
    if (over) parts.push('发现流水可能被高估（红旗）。');
    if (other) parts.push('存在未决权利/版税/合约事项，需全面尽调核实。');
    if (!over && !other) parts.push('未发现明显红旗，但仍可能存在未披露事项。');
    return { npsLow: low, npsHigh: high, overstatement: over ? 'suspected' : 'clear', liability: h.hiddenLiability > 0 ? 'possible' : 'clear', termination: h.termination ? 'possible' : 'clear', summary: parts.join('') };
  }
  const parts: string[] = [`全面尽调：真实年化净收入 ${usd(l.trueNps)}（披露 ${usd(l.disclosedNps)}）。`];
  if (h.npsOverstatement > 0.03) parts.push(`卖方流水虚高约 ${(h.npsOverstatement * 100).toFixed(0)}%。`);
  if (h.hiddenLiability > 0) parts.push(`发现未披露版税/诉讼负债约 ${usd(h.hiddenLiability)}（已在议价中扣减）。`);
  if (h.termination) parts.push(`约 ${h.terminationYears} 年后可能触发美国版权终止权，届时年化 NPS 或损失约 ${(h.terminationShare * 100).toFixed(0)}%。`);
  if (h.npsOverstatement <= 0.03 && !h.hiddenLiability && !h.termination) parts.push('权利链、版税流水与合约未发现重大瑕疵。');
  return {
    exactNps: l.trueNps,
    overstatement: h.npsOverstatement > 0.03 ? 'confirmed' : 'clear',
    liability: h.hiddenLiability > 0 ? 'confirmed' : 'clear',
    termination: h.termination ? 'confirmed' : 'clear',
    summary: parts.join(''),
  };
}

/* ---------------------------------- 收购报价 / 融资方案 ---------------------------------- */

export interface CatalogAcquireQuote {
  ok: boolean;
  error?: string;
  mode: CatalogFundingMode;
  price: number;
  closingCost: number;
  debt: number;
  debtRate: number;
  fundShare: number;
  fundCapital: number;
  equityAsset: number; // 自有资金用于购买资产的部分（不计入当期经营成本）
  upfront: number;     // 期初现金支出 = 自有资产份额 + 交割费用
}

export function catalogAcquireQuote(s: GameState, l: CatalogListing, mode: CatalogFundingMode): CatalogAcquireQuote {
  const price = catalogEffectivePrice(s, l);
  const closingCost = Math.max(100, roundTo(price * CATALOG_CLOSING_RATE, 100));
  const debtRate = catalogDebtRate(s.date.year);
  let debt = 0, fundShare = 0, fundCapital = 0;
  if (mode === 'fund') { fundShare = CATALOG_FUND_SHARE; fundCapital = roundTo(price * fundShare, 100); }
  else if (mode === 'debt') { debt = roundTo(price * CATALOG_DEBT_LTV, 100); }
  else if (mode !== 'cash') return { ok: false, error: '未知融资方式', mode, price, closingCost, debt, debtRate, fundShare, fundCapital, equityAsset: 0, upfront: 0 };
  const equityAsset = Math.max(0, price - fundCapital - debt);
  return { ok: true, mode, price, closingCost, debt, debtRate, fundShare, fundCapital, equityAsset, upfront: equityAsset + closingCost };
}

export function catalogDdAction(d: GameState, listingId: string): { ok: boolean; error?: string; message?: string } {
  const st = ensureCatalogState(d);
  const l = st.listings.find((x) => x.id === listingId);
  if (!l) return { ok: false, error: '该标的已下架或被收购' };
  if (l.ddLevel >= 2) return { ok: false, error: '已完成全面尽调' };
  const cost = catalogDdCost(d, l);
  if (d.label.cash < cost) return { ok: false, error: `现金不足：${l.ddLevel === 0 ? '初步' : '全面'}尽调需 ${usd(cost)}` };
  d.label.cash -= cost; d.label.totalCosts = (d.label.totalCosts ?? 0) + cost;
  l.ddLevel = (l.ddLevel + 1) as 1 | 2;
  const reveal = catalogReveal(l);
  return { ok: true, message: `已完成${l.ddLevel === 1 ? '初步' : '全面'}尽调（费用 ${usd(cost)}）。${reveal.summary}` };
}

export function catalogAcquireAction(d: GameState, listingId: string, mode: CatalogFundingMode, ddAlreadyChecked = false): { ok: boolean; error?: string; message?: string; holdingId?: string } {
  void ddAlreadyChecked;
  const st = ensureCatalogState(d);
  if (st.holdings.length >= CATALOG_MAX_HOLDINGS) return { ok: false, error: `曲库管理团队已满（上限 ${CATALOG_MAX_HOLDINGS} 档），请先出售部分曲库` };
  const l = st.listings.find((x) => x.id === listingId);
  if (!l) return { ok: false, error: '该标的已下架或被收购' };
  const q = catalogAcquireQuote(d, l, mode);
  if (!q.ok) return { ok: false, error: q.error };
  if (d.label.cash < q.upfront) return { ok: false, error: `现金不足：${CATALOG_FUNDING_LABEL[mode].short}需首付 ${usd(q.upfront)}（含交割费 ${usd(q.closingCost)}）` };

  // 未做全面尽调：隐藏负债在交割时立即暴露并须支付；流水虚高直接体现为真实 NPS 更低；终止权仍在未来生效
  const hidden = l.hidden;
  const surpriseLiability = l.ddLevel < 2 ? Math.max(0, hidden.hiddenLiability) : 0;
  d.label.cash -= q.upfront + surpriseLiability;
  // 资产购买（自有资金部分）是资本性支出：不增加 totalCosts → r64 周报作为期初现金调整，不计经营成本
  // 交割费与隐藏负债是当期费用：计入 totalCosts → 进入下周报 otherCosts
  d.label.totalCosts = (d.label.totalCosts ?? 0) + q.closingCost + surpriseLiability;

  const absWeek = d.date.absWeek;
  const holding: CatalogHolding = {
    id: `ch${d.seq++}`, listingId: l.id, name: l.name, icon: l.icon, rights: l.rights, genre: l.genre, tier: l.tier,
    sellerType: l.sellerType, eraFrom: l.eraFrom, eraTo: l.eraTo, songs: l.songs, hits: l.hits, flagship: l.flagship,
    acquiredAbsWeek: absWeek, acquiredYear: d.date.year, weeksHeld: 0,
    purchasePrice: q.price, closingCost: q.closingCost, equityInvested: q.equityAsset + q.closingCost, fundingMode: mode,
    debt: q.debt, debtRate: q.debtRate, debtDueAbsWeek: q.debt > 0 ? absWeek + CATALOG_DEBT_TERM_WEEKS : 0,
    fundShare: q.fundShare, fundCapital: q.fundCapital,
    baseAnnualNps: l.trueNps, currentAnnualNps: l.trueNps, trend: l.trend, concentration: l.concentration, volatility: l.volatility,
    entryMultiple: Math.round((q.price / Math.max(1, l.trueNps)) * 10) / 10, ddLevel: l.ddLevel,
    totalGrossIncome: 0, totalIncome: 0, totalInterest: 0, totalFundFees: 0, totalActiveSpend: 0, totalExtraLoss: surpriseLiability,
    lastWeekIncome: 0, lastWeekGross: 0, oneTimeIncome: 0, boostPct: 0, boostUntilAbsWeek: 0,
    cooldowns: {}, terminationAbsWeek: hidden.termination ? absWeek + hidden.terminationYears * 52 : undefined,
    terminationShare: hidden.termination ? hidden.terminationShare : undefined, terminated: false, covenantWeeks: 0, buyoutOffer: null,
  };
  st.holdings.push(holding);
  st.listings = st.listings.filter((x) => x.id !== l.id);

  const annualRun = l.trueNps * (1 - q.fundShare) - q.fundCapital * CATALOG_FUND_MGMT_RATE - q.debt * q.debtRate;
  const yieldPct = holding.equityInvested > 0 ? (annualRun / holding.equityInvested) * 100 : 0;
  const hiddenNotes: string[] = [];
  if (l.ddLevel < 2) {
    if (hidden.npsOverstatement > 0.03) hiddenNotes.push(`交割审计发现卖方披露流水虚高约 ${(hidden.npsOverstatement * 100).toFixed(0)}%，真实年化 NPS 为 ${usd(l.trueNps)}`);
    if (surpriseLiability > 0) hiddenNotes.push(`还有一笔未披露的版税/诉讼负债 ${usd(surpriseLiability)} 已在交割时支付`);
    if (hidden.termination) hiddenNotes.push(`合约中存在终止权风险，预计约 ${hidden.terminationYears} 年后触发`);
  } else if (hidden.termination) {
    hiddenNotes.push(`已知约 ${hidden.terminationYears} 年后可能触发部分版权终止（年化 NPS 或损失 ${(hidden.terminationShare * 100).toFixed(0)}%）`);
  }
  const modeNote = mode === 'cash' ? '自有现金全资' : mode === 'fund' ? `与版税基金联合投资（公司 60% / 基金 40%，基金出资 ${usd(q.fundCapital)}）` : `50% 曲库抵押贷款（贷款 ${usd(q.debt)}，年利率 ${(q.debtRate * 100).toFixed(1)}%）`;
  const text = `${CATALOG_RIGHTS_LABEL[l.rights].name} · ${l.eraFrom}–${l.eraTo} ${GENRE_LABEL[l.genre]} · ${l.songs} 首曲目 / ${l.hits} 首热单。成交价 ${usd(q.price)}（${holding.entryMultiple.toFixed(1)}× 真实年化 NPS ${usd(l.trueNps)}），方式：${modeNote}；期初自有现金支出 ${usd(q.upfront + surpriseLiability)}（含交割费 ${usd(q.closingCost)}${surpriseLiability > 0 ? ` + 隐藏负债 ${usd(surpriseLiability)}` : ''}）。按当前运行率，扣除基金份额/管理费与贷款利息后，年化归母净收入约 ${usd(annualRun)}（对自有现金投入回报率约 ${yieldPct.toFixed(1)}%）。${hiddenNotes.length ? ` ⚠️ ${hiddenNotes.join('；')}。` : ''}`;
  pushCatalogNews(d, `📚 收购曲库「${l.name}」`, 'money', text, l.icon);
  return { ok: true, holdingId: holding.id, message: `已收购「${l.name}」：成交价 ${usd(q.price)}，真实 NPS ${usd(l.trueNps)}，当前年化归母净收入约 ${usd(annualRun)}。${hiddenNotes.length ? ' ⚠️ ' + hiddenNotes.join('；') + '。' : ''}` };
}

/* ---------------------------------- 持仓估值与组合汇总 ---------------------------------- */

export interface CatalogHoldingMetrics {
  fairValue: number;        // 100% 权利的公允价值 = 当前年化 NPS × 当前市场倍数
  marketMultiple: number;
  share: number;            // 公司权益份额（1 或 0.6）
  equityValue: number;      // 公司权益净值 = 公允价值 × 份额 − 贷款
  annualFundFee: number;
  annualInterest: number;
  annualNetToCompany: number; // 年化归母净收入（扣基金份额、基金管理费、贷款利息）
  weeklyRunRate: number;
  totalProfit: number;      // 含累计分红、减利息/主动投入/隐藏损失 + 当前权益 − 初始自有投入
  moic: number;
  yieldOnCost: number;      // 年化归母净收入 ÷ 初始自有投入
  ltv: number;              // 贷款 ÷ 公允价值
  tempBoostPct: number;
  weeksToDebtDue: number;
}

export function catalogHoldingMetrics(s: GameState, h: CatalogHolding): CatalogHoldingMetrics {
  const absWeek = s.date.absWeek;
  const multiple = catalogMarketMultiple(s.date.year, h.rights, h.tier, h.concentration, h.trend, h.genre, h.eraFrom, h.eraTo);
  const fairValue = Math.max(0, h.currentAnnualNps * multiple);
  const share = 1 - clamp(h.fundShare ?? 0, 0, 0.9);
  const annualFundFee = h.fundShare > 0 ? h.fundCapital * CATALOG_FUND_MGMT_RATE : 0;
  const annualInterest = h.debt > 0 ? h.debt * h.debtRate : 0;
  const annualNetToCompany = h.currentAnnualNps * share - annualFundFee - annualInterest;
  const equityValue = Math.max(0, fairValue * share - Math.max(0, h.debt));
  const totalValue = h.totalIncome - h.totalInterest - h.totalActiveSpend - h.totalExtraLoss + equityValue;
  const totalProfit = totalValue - h.equityInvested;
  const moic = h.equityInvested > 0 ? totalValue / h.equityInvested : 0;
  const tempBoostPct = h.boostPct > 0 && absWeek <= h.boostUntilAbsWeek ? h.boostPct : 0;
  return {
    fairValue, marketMultiple: multiple, share, equityValue, annualFundFee, annualInterest, annualNetToCompany,
    weeklyRunRate: annualNetToCompany / 52, totalProfit, moic, yieldOnCost: h.equityInvested > 0 ? annualNetToCompany / h.equityInvested : 0,
    ltv: fairValue > 0 ? Math.max(0, h.debt) / fairValue : 0, tempBoostPct, weeksToDebtDue: h.debt > 0 ? Math.max(0, h.debtDueAbsWeek - absWeek) : 0,
  };
}

export interface CatalogPortfolioSummary {
  count: number;
  equityInvested: number;
  fairValue: number;
  equityValue: number;
  debt: number;
  annualNetToCompany: number;
  weeklyRunRate: number;
  totalIncome: number;
  totalInterest: number;
  totalActiveSpend: number;
  totalExtraLoss: number;
  totalProfit: number;
  moic: number;
  yieldOnCost: number;
  ltv: number;
  realizedCount: number;
  realizedProceeds: number;
  realizedProfit: number;
}

export function catalogPortfolioSummary(s: GameState): CatalogPortfolioSummary {
  const st = s.catalogInvest;
  const holdings = st?.holdings ?? [];
  let equityInvested = 0, fairValue = 0, equityValue = 0, debt = 0, annualNet = 0, totalIncome = 0, totalInterest = 0, totalActiveSpend = 0, totalExtraLoss = 0;
  for (const h of holdings) {
    const m = catalogHoldingMetrics(s, h);
    equityInvested += h.equityInvested; fairValue += m.fairValue; equityValue += m.equityValue; debt += Math.max(0, h.debt);
    annualNet += m.annualNetToCompany; totalIncome += h.totalIncome; totalInterest += h.totalInterest;
    totalActiveSpend += h.totalActiveSpend; totalExtraLoss += h.totalExtraLoss;
  }
  const totalValue = totalIncome - totalInterest - totalActiveSpend - totalExtraLoss + equityValue;
  const totalProfit = totalValue - equityInvested;
  const realized = st?.realized ?? [];
  return {
    count: holdings.length, equityInvested, fairValue, equityValue, debt, annualNetToCompany: annualNet, weeklyRunRate: annualNet / 52,
    totalIncome, totalInterest, totalActiveSpend, totalExtraLoss, totalProfit, moic: equityInvested > 0 ? totalValue / equityInvested : 0,
    yieldOnCost: equityInvested > 0 ? annualNet / equityInvested : 0, ltv: fairValue > 0 ? debt / fairValue : 0,
    realizedCount: realized.length, realizedProceeds: realized.reduce((t, r) => t + r.netProceeds, 0), realizedProfit: realized.reduce((t, r) => t + r.profit, 0),
  };
}

/* ---------------------------------- 主动运营动作 ---------------------------------- */

export interface CatalogActionDef {
  id: CatalogActionId;
  name: string;
  icon: string;
  desc: string;
  requiresMaster?: boolean;
  cooldownWeeks: number;
  costPct: number;
  costMin: number;
}

export const CATALOG_ACTIONS: CatalogActionDef[] = [
  { id: 'remaster', name: '重制母带 / 空间音频', icon: '🎚️', desc: '高解析重制、Dolby Atmos 空间音频与新版母带：提升流媒体与授权收入（成功率约 80%，冷却 52 周；仅母带/全权利可用）', requiresMaster: true, cooldownWeeks: 52, costPct: 0.08, costMin: 6000 },
  { id: 'sync', name: '影视 / 广告同步推广', icon: '🎬', desc: '向音乐监督与广告公司 Pitch 曲库：成功签下同步授权可获一次性授权费并带 26 周曝光加成（成功率约 42%–62%，冷却 26 周）', cooldownWeeks: 26, costPct: 0.05, costMin: 4000 },
  { id: 'social', name: '短视频 / 歌单复兴企划', icon: '📱', desc: '策划短视频挑战、二创模板与歌单重置，争取让老歌重新病毒式传播：成功带来 26–39 周年化加成 +22%–52%（成功率约 30%–40%，冷却 26 周）', cooldownWeeks: 26, costPct: 0.04, costMin: 3000 },
  { id: 'reissue', name: '实体收藏再版', icon: '💿', desc: '周年纪念黑胶/彩胶/盒装与未发行 Demo 再版：一次性销售收入 + 小幅永久提升（成功率约 68%–82%，冷却 52 周；仅母带/全权利可用）', requiresMaster: true, cooldownWeeks: 52, costPct: 0.07, costMin: 5000 },
  { id: 'audit', name: '版权 / 版税审计', icon: '🔎', desc: '审计平台/发行商漏报与黑箱版税、清理未登记权利：追回一次性欠款并永久提升约 4% 回收率（冷却 78 周）', cooldownWeeks: 78, costPct: 0.035, costMin: 3000 },
];

export const CATALOG_ACTION_MAP: Record<CatalogActionId, CatalogActionDef> = Object.fromEntries(CATALOG_ACTIONS.map((a) => [a.id, a])) as Record<CatalogActionId, CatalogActionDef>;

export interface CatalogActionQuote { ok: boolean; reason?: string; cost: number; cooldownLeft: number; }

export function catalogActionQuote(s: GameState, h: CatalogHolding, actionId: CatalogActionId): CatalogActionQuote {
  const def = CATALOG_ACTION_MAP[actionId];
  if (!def) return { ok: false, reason: '未知的曲库运营动作', cost: 0, cooldownLeft: 0 };
  const until = h.cooldowns?.[actionId] ?? 0;
  const cd = Math.max(0, until - s.date.absWeek);
  const cost = Math.max(100, roundTo(Math.max(def.costMin * dollarScale(s.date.year), h.currentAnnualNps * def.costPct), 100));
  if (def.requiresMaster && h.rights === 'publishing') return { ok: false, reason: '仅持有词曲出版权，没有母带可重制/再版', cost, cooldownLeft: cd };
  if (cd > 0) return { ok: false, reason: `冷却中（还剩 ${cd} 周）`, cost, cooldownLeft: cd };
  if (s.label.cash < cost) return { ok: false, reason: `现金不足（需 ${usd(cost)}）`, cost, cooldownLeft: 0 };
  return { ok: true, cost, cooldownLeft: 0 };
}

export function catalogRunAction(d: GameState, holdingId: string, actionId: CatalogActionId): { ok: boolean; error?: string; message?: string } {
  const st = ensureCatalogState(d);
  const h = st.holdings.find((x) => x.id === holdingId);
  if (!h) return { ok: false, error: '找不到该曲库持仓' };
  const q = catalogActionQuote(d, h, actionId);
  if (!q.ok) return { ok: false, error: q.reason };
  const def = CATALOG_ACTION_MAP[actionId];
  const rng = stateRng(d);
  d.label.cash -= q.cost; d.label.totalCosts = (d.label.totalCosts ?? 0) + q.cost;
  h.totalActiveSpend = (h.totalActiveSpend ?? 0) + q.cost;
  h.cooldowns = { ...(h.cooldowns ?? {}), [actionId]: d.date.absWeek + def.cooldownWeeks };
  const startNps = h.currentAnnualNps;
  let msg = '';

  if (actionId === 'remaster') {
    const p = 0.80 + (h.tier === 'iconic' ? 0.04 : 0) + (h.tier === 'premium' ? 0.02 : 0);
    if (rng.chance(p)) {
      const uplift = 0.06 + rng.next() * 0.05 + (h.tier === 'iconic' ? 0.03 : 0) + (h.tier === 'premium' ? 0.01 : 0);
      h.currentAnnualNps *= 1 + uplift;
      msg = `🎚️ 「${h.name}」重制版 + 空间音频上线成功：年化 NPS 永久 +${(uplift * 100).toFixed(1)}%（${usd(startNps)} → ${usd(h.currentAnnualNps)}）。成本 ${usd(q.cost)}，冷却 ${def.cooldownWeeks} 周。`;
    } else {
      const uplift = 0.015;
      h.currentAnnualNps *= 1 + uplift;
      msg = `🎚️ 「${h.name}」重制反响平平：仅带来约 +1.5% 年化 NPS（${usd(h.currentAnnualNps)}），成本 ${usd(q.cost)}。`;
    }
  } else if (actionId === 'reissue') {
    const p = 0.68 + (h.tier === 'iconic' ? 0.10 : 0) + (d.date.year >= 2008 ? 0.04 : 0);
    if (rng.chance(p)) {
      const oneTime = h.currentAnnualNps * (0.14 + rng.next() * 0.16);
      const uplift = 0.03 + rng.next() * 0.03;
      h.oneTimeIncome = (h.oneTimeIncome ?? 0) + oneTime;
      h.currentAnnualNps *= 1 + uplift;
      msg = `💿 「${h.name}」收藏再版卖爆：一次性净销售 ${usd(oneTime)}（下周入账），年化 NPS 永久 +${(uplift * 100).toFixed(1)}% → ${usd(h.currentAnnualNps)}。成本 ${usd(q.cost)}。`;
    } else {
      const oneTime = h.currentAnnualNps * (0.035 + rng.next() * 0.025);
      h.oneTimeIncome = (h.oneTimeIncome ?? 0) + oneTime;
      msg = `💿 「${h.name}」再版去化一般：仅收回一次性净销售 ${usd(oneTime)}（下周入账），无永久提升。成本 ${usd(q.cost)}。`;
    }
  } else if (actionId === 'sync') {
    const p = 0.42 + (h.tier === 'premium' ? 0.05 : 0) + (h.tier === 'iconic' ? 0.10 : 0) + (h.flagship ? 0.05 : 0);
    if (rng.chance(p)) {
      const fee = h.currentAnnualNps * (0.22 + rng.next() * 0.35);
      const boost = 0.06 + rng.next() * 0.10;
      h.oneTimeIncome = (h.oneTimeIncome ?? 0) + fee;
      h.boostPct = Math.max(h.boostPct ?? 0, boost);
      h.boostUntilAbsWeek = Math.max(h.boostUntilAbsWeek ?? 0, d.date.absWeek + 26);
      msg = `🎬 「${h.name}」签下影视/广告同步授权：一次性授权费 ${usd(fee)}（下周入账），并带来 26 周 +${(boost * 100).toFixed(0)}% 曝光收入加成。成本 ${usd(q.cost)}。`;
    } else {
      msg = `🎬 「${h.name}」同步 Pitch 未命中：音乐监督暂未选用，Pitch 成本 ${usd(q.cost)} 沉没。冷却 ${def.cooldownWeeks} 周。`;
    }
  } else if (actionId === 'social') {
    const p = 0.30 + (h.tier === 'iconic' ? 0.06 : 0) + (h.eraTo >= 2010 ? 0.04 : 0);
    if (rng.chance(p)) {
      const boost = 0.22 + rng.next() * 0.30;
      const weeks = 26 + Math.floor(rng.next() * 14);
      h.boostPct = Math.max(h.boostPct ?? 0, boost);
      h.boostUntilAbsWeek = Math.max(h.boostUntilAbsWeek ?? 0, d.date.absWeek + weeks);
      msg = `📱 「${h.name}」短视频/歌单复兴成功：未来 ${weeks} 周年化收入加成 +${(boost * 100).toFixed(0)}%。成本 ${usd(q.cost)}。`;
    } else {
      msg = `📱 「${h.name}」短视频企划没有激起水花：成本 ${usd(q.cost)}，冷却 ${def.cooldownWeeks} 周。`;
    }
  } else if (actionId === 'audit') {
    const recovery = h.currentAnnualNps * (0.12 + rng.next() * 0.20);
    h.oneTimeIncome = (h.oneTimeIncome ?? 0) + recovery;
    h.currentAnnualNps *= 1.04;
    msg = `🔎 「${h.name}」版权/版税审计追回欠款 ${usd(recovery)}（下周入账），并堵住漏报：年化 NPS 永久 +4% → ${usd(h.currentAnnualNps)}。成本 ${usd(q.cost)}。`;
  }
  return { ok: true, message: msg };
}

/* ---------------------------------- 退出 / 战略报价 / 强制处置 ---------------------------------- */

export interface CatalogSaleProceeds {
  gross: number;       // 扣交易费后的资产总回款
  fundProceeds: number;
  carry: number;       // 基金 GP（公司）获得的超额收益分成
  debtPaid: number;
  netProceeds: number; // 归公司现金
}

export function catalogSaleProceeds(h: CatalogHolding, saleValue: number, feeRate: number): CatalogSaleProceeds {
  const gross = Math.max(0, saleValue * (1 - clamp(feeRate, 0, 1)));
  const fundShare = clamp(h.fundShare ?? 0, 0, 0.9);
  let grossToPlayer = gross * (1 - fundShare);
  let carry = 0;
  let fundProceeds = 0;
  if (fundShare > 0) {
    fundProceeds = gross * fundShare;
    const years = Math.max(0, (h.weeksHeld ?? 0) / 52);
    const hurdle = h.fundCapital * (Math.pow(1 + CATALOG_FUND_HURDLE, years) - 1);
    const fundProfit = fundProceeds - h.fundCapital;
    carry = CATALOG_FUND_CARRY * Math.max(0, fundProfit - hurdle);
    grossToPlayer += carry;
  }
  const debtPaid = Math.min(Math.max(0, h.debt), Math.max(0, grossToPlayer));
  const netProceeds = Math.max(0, grossToPlayer - debtPaid);
  return { gross, fundProceeds, carry, debtPaid, netProceeds };
}

function realizeHolding(
  s: GameState, st: CatalogInvestState, h: CatalogHolding, saleValue: number, feeRate: number,
  reason: CatalogRealizedSale['reason'], note?: string,
): { realized: CatalogRealizedSale; proceeds: CatalogSaleProceeds } {
  const proceeds = catalogSaleProceeds(h, saleValue, feeRate);
  const totalValue = proceeds.netProceeds + h.totalIncome - h.totalInterest - h.totalActiveSpend - h.totalExtraLoss;
  const profit = totalValue - h.equityInvested;
  const moic = h.equityInvested > 0 ? totalValue / h.equityInvested : 0;
  const realized: CatalogRealizedSale = {
    id: h.id, name: h.name, icon: h.icon, rights: h.rights, tier: h.tier, acquiredYear: h.acquiredYear, soldYear: s.date.year,
    heldWeeks: Math.max(0, h.weeksHeld ?? 0), purchasePrice: h.purchasePrice, equityInvested: h.equityInvested, saleValue,
    netProceeds: proceeds.netProceeds, totalIncome: h.totalIncome, totalInterest: h.totalInterest, totalActiveSpend: h.totalActiveSpend,
    totalExtraLoss: h.totalExtraLoss, profit, moic, reason, note,
  };
  st.realized.push(realized);
  if (st.realized.length > 30) st.realized.splice(0, st.realized.length - 30);
  return { realized, proceeds };
}

export function catalogSellHoldingAction(d: GameState, holdingId: string, useOffer = false): { ok: boolean; error?: string; message?: string; holdingId?: string } {
  const st = ensureCatalogState(d);
  const h = st.holdings.find((x) => x.id === holdingId);
  if (!h) return { ok: false, error: '找不到该曲库持仓' };
  const m = catalogHoldingMetrics(d, h);
  let saleValue: number, feeRate: number, reason: CatalogRealizedSale['reason'], label: string;
  if (useOffer) {
    const offer = h.buyoutOffer;
    if (!offer || (offer.expiresAbsWeek ?? 0) <= d.date.absWeek) return { ok: false, error: '战略收购报价已过期或不存在' };
    saleValue = offer.price; feeRate = CATALOG_OFFER_FEE; reason = 'offer'; label = `接受「${offer.buyer}」战略收购报价`;
  } else {
    const quick = (h.weeksHeld ?? 0) < 52;
    saleValue = m.fairValue * (quick ? CATALOG_QUICK_SALE_FACTOR : 1);
    feeRate = CATALOG_SELL_FEE; reason = 'market'; label = quick ? '市场急售（持有不足 52 周，折价 10%）' : '市场出售';
  }
  saleValue = Math.max(0, roundTo(saleValue, 100));
  const { realized, proceeds } = realizeHolding(d, st, h, saleValue, feeRate, reason, label);
  // 资产处置回款是资本性现金流入：不增加 totalRevenue → r64 周报作为期初现金调整，不计经营收入
  d.label.cash += proceeds.netProceeds;
  st.holdings = st.holdings.filter((x) => x.id !== holdingId);
  const profitTone: 'good' | 'bad' = realized.profit >= 0 ? 'good' : 'bad';
  pushCatalogNews(d, `💰 出售曲库「${h.name}」`, 'money',
    `${label}：交易价 ${usd(saleValue)}，扣交易费${proceeds.carry > 0 ? `、基金分成后，公司获 15% 超额收益分成 ${usd(proceeds.carry)}，` : '、'}${proceeds.debtPaid > 0 ? `偿还贷款 ${usd(proceeds.debtPaid)}，` : ''}净回款 ${usd(proceeds.netProceeds)}。持有 ${realized.heldWeeks} 周：累计分红 ${usd(h.totalIncome)}，利息 ${usd(h.totalInterest)}，主动运营 ${usd(h.totalActiveSpend)}，隐藏损失 ${usd(h.totalExtraLoss)} → 实现利润 ${usd(realized.profit)}（MOIC ${realized.moic.toFixed(2)}×）。`,
    h.icon);
  return { ok: true, message: `已出售「${h.name}」：净回款 ${usd(proceeds.netProceeds)}，实现利润 ${usd(realized.profit)}（MOIC ${realized.moic.toFixed(2)}×）。`, holdingId };
}

/* ---------------------------------- 周结算 ---------------------------------- */

/** 曲库每周结算：市场刷新 / 自然增长与波动 / 终止权 / 收入与基金费 / 贷款利息 / 到期与 LTV 强制处置 / 战略报价
 *  注意：强制处置回款记入 report.assetSales（计算期末现金时加入），不计入经营收入；主动/到期处置已在 action 走现金调整。 */
export function processCatalogWeek(s: GameState, rng: Rng, report: FinanceReport): void {
  const st = ensureCatalogState(s);
  const absWeek = s.date.absWeek;
  const year = s.date.year;
  let totalIncome = 0, totalInterest = 0, forcedCount = 0;
  const keep: CatalogHolding[] = [];

  for (const h of st.holdings) {
    h.weeksHeld = (h.weeksHeld ?? 0) + 1;
    if (h.buyoutOffer && h.buyoutOffer.expiresAbsWeek <= absWeek) h.buyoutOffer = null;

    // 1) 美国版权终止权窗口（§203/304）：到期后部分权利回归艺人/遗产方，年化 NPS 永久下降
    if (!h.terminated && h.terminationAbsWeek != null && absWeek >= h.terminationAbsWeek) {
      const share = clamp(h.terminationShare ?? 0.4, 0, 0.9);
      h.terminated = true; h.currentAnnualNps *= 1 - share; h.boostPct = 0; h.boostUntilAbsWeek = 0;
      pushCatalogNews(s, `⚖️ 曲库「${h.name}」触发版权终止权`, 'bad',
        `美国版权法终止权窗口到期：约 ${(share * 100).toFixed(0)}% 权利回归原艺人/词作者遗产方，年化 NPS 降至 ${usd(h.currentAnnualNps)}。若组合有贷款，LTV 可能触发强制处置。`, '⚖️');
    }

    // 2) 季度重定价（每 13 周）：自然趋势 + 季度波动（均值附近随机）
    const ageWeeks = absWeek - h.acquiredAbsWeek;
    if (!h.terminated && ageWeeks > 0 && ageWeeks % 13 === 0) {
      const noise = (rng.next() * 2 - 1) * (h.volatility ?? 0.05) * 0.5;
      const g = clamp((h.trend ?? 0) / 4 + noise, -0.12, 0.12);
      h.currentAnnualNps = Math.max(200, h.currentAnnualNps * (1 + g));
    }

    // 3) 临时加成到期
    if (h.boostUntilAbsWeek && absWeek > h.boostUntilAbsWeek) { h.boostPct = 0; h.boostUntilAbsWeek = 0; }

    // 4) 本周收入：年化运行率 / 52 × 季节 × 微波动 × 临时加成 + 一次性收入
    const week = s.date.week;
    const seasonal = week >= 44 ? 1.06 : week <= 7 ? 0.97 : 1;
    const weeklyNoise = 1 + (rng.next() * 2 - 1) * 0.02;
    const boostMult = h.boostPct > 0 && absWeek <= h.boostUntilAbsWeek ? 1 + h.boostPct : 1;
    const regular = Math.max(0, h.currentAnnualNps) / 52 * seasonal * weeklyNoise * boostMult;
    const oneTime = Math.max(0, h.oneTimeIncome ?? 0);
    const gross = regular + oneTime;
    h.oneTimeIncome = 0;
    const fundShare = clamp(h.fundShare ?? 0, 0, 0.9);
    const mgmtFee = fundShare > 0 ? h.fundCapital * CATALOG_FUND_MGMT_RATE / 52 : 0;
    const companyIncome = Math.max(0, gross * (1 - fundShare) - mgmtFee);
    const interest = h.debt > 0 ? h.debt * h.debtRate / 52 : 0;
    h.totalGrossIncome = (h.totalGrossIncome ?? 0) + gross;
    h.totalIncome = (h.totalIncome ?? 0) + companyIncome;
    h.totalInterest = (h.totalInterest ?? 0) + interest;
    h.totalFundFees = (h.totalFundFees ?? 0) + mgmtFee;
    h.lastWeekGross = gross; h.lastWeekIncome = companyIncome;
    totalIncome += companyIncome; totalInterest += interest;

    // 4b) 低概率外部爆款事件（传记片/纪录片/影视同步/短视频二创/游戏联动）：带来 26–52 周临时加成，需持有满 8 周
    if (!h.terminated && h.weeksHeld >= 8 && !(h.boostPct > 0 && absWeek <= h.boostUntilAbsWeek)) {
      const eventP = h.tier === 'iconic' ? 0.0015 : h.tier === 'premium' ? 0.0008 : 0.0003;
      if (rng.chance(eventP)) {
        const bp = round2(rng.range(0.25, h.tier === 'iconic' ? 0.85 : 0.65));
        const wks = rng.int(26, 52);
        h.boostPct = bp; h.boostUntilAbsWeek = absWeek + wks;
        const kind = rng.pick(['传记片 / 纪录片上线', '影视剧集同步出圈', '短视频二创爆红', '游戏联动 / 预告采用', '周年纪念 / 精选再版']);
        pushCatalogNews(s, `✨ 曲库「${h.name}」迎来外部爆款事件`, 'good',
          `${kind}：曲库关注度骤升，未来 ${wks} 周年化收入临时加成 +${(bp * 100).toFixed(0)}%（基准年化 NPS ${usd(h.currentAnnualNps)}）。临时加成不计入公允价值，但会实打实变成周收入；可在加成期高位出售或持有收租。`, '✨');
      }
    }

    // 5) 贷款到期或 LTV 契约违约 → 强制处置（资产回款进入 report.assetSales，不计经营收入）
    const fairValue = Math.max(0, h.currentAnnualNps * catalogMarketMultiple(year, h.rights, h.tier, h.concentration, h.trend, h.genre, h.eraFrom, h.eraTo));
    let forcedReason: CatalogRealizedSale['reason'] | '' = '';
    if (h.debt > 0) {
      if (absWeek >= h.debtDueAbsWeek) forcedReason = 'maturity';
      else {
        const ltv = fairValue > 0 ? h.debt / fairValue : 1;
        h.covenantWeeks = ltv > CATALOG_COVENANT_LTV ? (h.covenantWeeks ?? 0) + 1 : 0;
        if ((h.covenantWeeks ?? 0) >= 4) forcedReason = 'covenant';
      }
    }
    if (forcedReason) {
      const factor = forcedReason === 'maturity' ? 0.94 : 0.92;
      const saleValue = Math.max(0, roundTo(fairValue * factor, 100));
      const label = forcedReason === 'maturity' ? '贷款到期强制处置（5 年 bullet）' : `LTV 超过 ${(CATALOG_COVENANT_LTV * 100).toFixed(0)}% 连续 4 周，触发契约强制处置`;
      const { realized, proceeds } = realizeHolding(s, st, h, saleValue, 0.015, forcedReason, label);
      report.assetSales = (report.assetSales ?? 0) + proceeds.netProceeds;
      report.notes.push(`曲库「${h.name}」强制处置：${label}，净回款 ${usd(proceeds.netProceeds)}（资产处置现金流，不计经营收入），实现利润 ${usd(realized.profit)}。`);
      pushCatalogNews(s, `🏦 曲库「${h.name}」被强制处置`, 'bad',
        `${label}：以 ${usd(saleValue)} 出售，扣交易费与贷款后公司净回款 ${usd(proceeds.netProceeds)}；持有 ${realized.heldWeeks} 周，实现利润 ${usd(realized.profit)}（MOIC ${realized.moic.toFixed(2)}×）。`, '🏦');
      forcedCount++;
      continue;
    }

    // 6) 战略收购报价（持有满 26 周后每周小概率出现，4 周有效）
    if (!h.buyoutOffer && h.weeksHeld >= CATALOG_OFFER_MIN_HOLD && rng.chance(0.004)) {
      const basePrem = h.tier === 'iconic' ? rng.range(0.15, 0.38) : h.tier === 'premium' ? rng.range(0.12, 0.30) : rng.range(0.10, 0.25);
      const premium = round2(basePrem);
      const price = Math.max(1000, roundTo(fairValue * (1 + premium), 1000));
      const offer: CatalogBuyoutOffer = { price, buyer: rng.pick(BUYOUT_BUYERS), expiresAbsWeek: absWeek + 4, premium };
      h.buyoutOffer = offer;
      pushCatalogNews(s, `📨 「${h.name}」收到战略收购报价`, 'info',
        `${offer.buyer} 报价 ${usd(price)}（较当前公允价值 ${usd(fairValue)} 溢价 ${(premium * 100).toFixed(0)}%，约 ${(price / Math.max(1, h.currentAnnualNps)).toFixed(1)}× 年化 NPS），4 周内有效。可在「公司与财务 → 版权曲库」接受或拒绝。`, '📨');
    }
    keep.push(h);
  }
  st.holdings = keep;

  if (totalIncome > 0) {
    report.catalogIncome = (report.catalogIncome ?? 0) + totalIncome;
    report.salesRevenue += totalIncome;
    report.revenueTotal += totalIncome;
    report.divisions.label.revenue += totalIncome;
  }
  if (totalInterest > 0) {
    report.interest += totalInterest;
    report.costTotal += totalInterest;
    report.divisions.corporate.costs += totalInterest;
  }
  if (forcedCount > 0) report.notes.push(`本周有 ${forcedCount} 档曲库被强制处置（原因见上方备注）。`);
}

/* ---------------------------------- 规则摘要（规则百科/UI 用） ---------------------------------- */

export function catalogRuleSummary(year: number): string {
  return `曲库市场每 ${CATALOG_REFRESH_WEEKS} 周刷新 ${CATALOG_LISTING_COUNT} 档（普通/优质/标志性；母带权、词曲出版权、母带+词曲打包）；当期基准倍数：母带约 ${evalCurve(MASTER_MULTIPLE_CURVE, year).toFixed(1)}×、出版约 ${evalCurve(PUBLISHING_MULTIPLE_CURVE, year).toFixed(1)}× 年化 NPS，优质 +2.0×、标志性 +6.5×；流派 ±0.5×、1970s–80s 曲库 +0.5× 左右、2010s 后年轻曲库 -1.1×；Top 曲目集中度超过 22% 后每 +1pp 折价约 0.09×；趋势每 +1% 调整约 +0.30×。2021 出版倍数峰值 19.4× → 2024 普通 16.1× / 母带 13.0×。`
    + ` 尽调：初步 ${'0.25%'} 要价 / 全面 0.75% 要价；全面尽调揭示真实 NPS、隐藏负债与版权终止权（美国 §203/304），并按问题议价（基础 -4%，最高 -24%）。`
    + ` 融资：自有现金 / 版税基金 60/40（基金 1.5%/年管理费 + 15% carry、8% hurdle）/ 50% 抵押贷款（基准 ${(catalogBenchmarkRate(year) * 100).toFixed(1)}% + 3.5% = ${(catalogDebtRate(year) * 100).toFixed(1)}%，5 年 bullet，LTV > ${(CATALOG_COVENANT_LTV * 100).toFixed(0)}% 连续 4 周强平）。`
    + ` 主动运营：重制/空间音频、同步推广、短视频/歌单复兴、实体收藏再版、版权审计；成本约年化 NPS 的 3.5%–8%，有冷却与失败概率。收购款按资本性支出（不进入当期经营成本）；处置回款不计经营收入，贷款利息计入财务费用；公允价值按当前市场倍数逐周盯市（未实现）。`;
}
