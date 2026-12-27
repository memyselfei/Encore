/* r42 美国单曲拍台 & 逐台表现系统（r43 付费修正：打单没有免费午餐；r44：老歌重拍 4 周活跃窗口 + 电台库预计算缓存优化）：
 * - 51 家虚构呼号的美国电台（覆盖 34 种电台格式、纽约/洛杉矶/纳什维尔/亚特兰大/迈阿密等核心市场）+ 玩家收购的自有电台集团（自动作为联播台加入）。
 * - 拍台（电台扫台/节目总监会面/直播访谈/送宣传碟）：玩家可按周预约 区域扫台 / 重点市场拍台 / 全国电台周 三档；宣传主管随技能打折并多跑电台。
 *   **所有拍台行程都需付费预约（立即从现金扣费并计入公司/作品成本）；没有任何免费或自动附赠的扫台行程。**
 *   渠道投放（含「电台推广」档位等宣传渠道）按档位每周收取宣传费（计入 promoCost），只影响电台 momentum 与有机加播概率，不产生免费拍台行程。
 * - 逐台表现：每家台独立记录状态（未接触→已投递→已加播→重点轮播→已降温）、本周/上周播放次数、本周听众（百万，逐台加总 = 单曲本周电台听众）、峰值、
 *   拍台次数、首次加播周、最近拍台结果；每周根据曲风口味、知名度、热度、momentum、渠道档位、DJ 余温、自有电台联动与随机波动演化。
 * - 拍台会提高下周电台 momentum，重点/全国拍台还附带 DJ 余温（djSupportWeeks）；所有数据随存档保存，旧存档懒初始化。
 */
import type { Artist, FinanceReport, GameState, GenreId, Release } from './types';
import { Rng, clamp } from './rng';
import { dollarScale } from './eras';
import { genreAffinity } from './genres';
import { radioProfile, radioFormatAvailable, radioStationTaste, RADIO_FORMAT_PROFILES } from './radioformats';
import { roleStaff } from './roles';
import { radioRepOf, bumpRadioRep } from './artists';
import { findArtistById, releasePromoBlocker } from './releases';
import {
  calloutResearch, radioFermentStep, radioFermentEffects, spinTierOf, stationSpinCap, recurrentSpinsFor,
  shouldMoveToRecurrent, shouldDropRecurrent, FERMENT_MATURE_THRESHOLD, STATION_MAX_SPINS, fermentLevel, type CalloutResult, type FermentLevelDef,
} from './radioferment';

export type RadioStationTier = 'flagship' | 'major' | 'regional' | 'college' | 'niche';
export type StationStatus = 0 | 1 | 2 | 3 | 4; // 未接触 / 已投递 / 已加播 / 重点轮播 / 已降温
export type TripOutcome = 'added' | 'heavy' | 'increased' | 'kept' | 'no_add' | 'dropped';
export type RadioVisitTier = 'regional' | 'major' | 'national';

export interface UsRadioStationDef {
  id: string;
  callSign: string;
  freq: string;
  brand: string;
  city: string;
  region: string;
  format: string;
  audienceM: number; // 每周潜在听众（百万，用于规模/排序权重；实际本周听众见逐台表现）
  tier: RadioStationTier;
}

export interface ResolvedRadioStation extends UsRadioStationDef {
  group: string;
  likes: GenreId[];
  dislikes: GenreId[];
  owned?: boolean; // 玩家自有电台集团（联播台）
}

export interface UsRadioStationPerf {
  status: StationStatus;
  spins: number;
  spinsPrev: number;
  audienceM: number;
  audiencePrev: number;
  addsWeek: boolean; // 是否本周新加播（拍台 Add 或有机加播）
  weeksOn: number; // 累计在播周数（加播状态下逐周累加）
  visits: number; // 累计拍台次数
  lastVisitAbsWeek?: number;
  firstAddAbsWeek?: number;
  peakSpins: number;
  promoBoost?: number; // 拍台带来的短期播放加成（随后逐周衰减）
  share?: number; // 占本周全美电台听众比例 0-1
  lastOutcome?: TripOutcome | 'organic';
  lastOutcomeWeek?: number;
  // r71：旋转档位与 Recurrent 规则
  spinTier?: 'none' | 'light' | 'medium' | 'heavy' | 'power' | 'recurrent';
  downWeeks?: number; // 连续播放下滑周数
  recurrent?: boolean;
  recurrentAbsWeek?: number;
  // r72：直接买播（现金买通：4 周强制 Power；灰色高危）
  boughtUntilAbs?: number;
  boughtAtAbs?: number;
}

export interface UsRadioItineraryItem {
  stationId: string;
  stationName: string;
  city: string;
  format: string;
  tier: RadioStationTier;
  owned?: boolean;
  outcome: TripOutcome;
  note: string;
  spins?: number;
  audienceM?: number;
}

export interface UsRadioTrip {
  id: string;
  source: 'manual' | 'auto';
  label: string;
  planId?: RadioVisitTier;
  cost: number;
  visitsTarget: number;
  visitsDone: number;
  adds: number;
  items: UsRadioItineraryItem[];
}

export interface UsRadioPlan {
  tier: RadioVisitTier;
  label: string;
  icon: string;
  cost: number;
  visitsTarget: number;
  bookedWeekAbs: number;
  bookedYear: number;
  bookedWeek: number;
}

export interface UsRadioWeekLog {
  absWeek: number;
  year: number;
  week: number;
  trips: UsRadioTrip[];
  organicAdds: number;
  organicDrops: number;
  visits: number;
  adds: number;
  spins: number;
  audienceM: number;
  activeStations: number;
  totalStations: number;
  momentumBoost?: number;
  planLabel?: string;
  cost?: number;
  // r71：Radio Calls / 发酵 / 发酵计划
  ferment?: number;
  fermentCost?: number;
  calloutNet?: number;
}

export interface UsRadioHistoryPoint {
  absWeek: number;
  year: number;
  week: number;
  visits: number;
  adds: number;
  organicAdds: number;
  spins: number;
  audienceM: number;
  activeStations: number;
  cost: number;
  planLabel?: string;
  ferment?: number;
  fermentCost?: number;
  calloutNet?: number;
}

/** r71：Callout 听众测试四维报告（Favorite / Positive / Negative / Burn + Net） */
export interface RadioCalloutReport extends CalloutResult {
  absWeek: number;
  year: number;
  week: number;
}

/** r71：电台发酵计划（持续打点，按周扣费，最多 12 周） */
export interface RadioFermentPlan {
  startedAbsWeek: number;
  weeksPaid: number;
  maxWeeks: number;
  weeklyCost: number;
}

export interface ReleaseUsRadio {
  stations: Record<string, UsRadioStationPerf>;
  plan?: UsRadioPlan | null;
  currentWeek?: UsRadioWeekLog | null;
  history?: UsRadioHistoryPoint[]; // 最近 16 周汇总
  totalVisits?: number;
  totalAdds?: number;
  lastProcessedAbs?: number;
  /** r44：付费拍台行程结算后保持活跃到该周（含结算周 + 3 周跟进期），让 momentum 加成/DJ 余温与新增播台真正兑现为后续数周表现（老歌重新付费拍台也会被重新激活） */
  promotedUntilAbs?: number;
  // r71：Callout 听众测试 / 电台发酵 / 发酵计划
  callout?: RadioCalloutReport;
  ferment?: number;
  fermentPeak?: number;
  fermentMilestone?: number;
  fermentPlan?: RadioFermentPlan | null;
  // r72：直接买电台（现金买播 / Payola）：累计台次、总花费、调查热度、上次曝光周
  buyCount?: number;
  buySpent?: number;
  buyHeat?: number;
  buyScandalAbsWeek?: number;
}

export const RADIO_TIER_LABELS: Record<RadioStationTier, string> = {
  flagship: '全国旗舰', major: '大市场主力', regional: '区域重点', college: '校园/独立', niche: '小众/公共',
};

export const STATION_STATUS_LABELS: Record<StationStatus, string> = {
  0: '未接触', 1: '已投递', 2: '已加播', 3: '重点轮播', 4: '已降温',
};

export const TRIP_OUTCOME_LABELS: Record<TripOutcome | 'organic', string> = {
  added: '✅ 本周加播（Add）',
  heavy: '🔥 升为重点轮播',
  increased: '📈 播放频次上调',
  kept: '🤝 维持当前档位',
  no_add: '❌ 暂未加播',
  dropped: '📉 已降温',
  organic: '✨ 电台主动发现',
};

/* ------------------------------- 51 家美国电台（虚构呼号，取材现实市场/格式格局） ------------------------------- */
type StationSeed = [id: string, callSign: string, freq: string, brand: string, city: string, region: string, format: string, audienceM: number, tier: RadioStationTier];

const STATION_SEEDS: StationSeed[] = [
  // Top 40 / 流行
  ['st_top40_ny', 'WNYZ', '102.7 FM', 'Z102.7', '纽约', '东北', 'Top 40 流行电台', 21, 'flagship'],
  ['st_top40_la', 'KQLA', '96.5 FM', 'Power 96.5', '洛杉矶', '西海岸', 'Top 40 流行电台', 18, 'flagship'],
  ['st_top40_chi', 'WCHI', '103.5 FM', '103.5 The Beat', '芝加哥', '中西部', 'Top 40 流行电台', 11, 'major'],
  ['st_top40_dal', 'KDAL', '100.3 FM', '100.3 Now', '达拉斯', '南部', 'Top 40 流行电台', 6.5, 'regional'],
  ['st_ac_ny', 'WLTY', '106.7 FM', 'Lite 106.7', '纽约', '东北', '成人流行 (AC) 电台', 12, 'major'],
  ['st_ac_la', 'KLTE', '101.3 FM', 'Soft 101.3', '洛杉矶', '西海岸', '成人流行 (AC) 电台', 9.5, 'major'],
  ['st_hotac_sf', 'KSFH', '99.7 FM', 'Mix 99.7', '旧金山', '西海岸', 'Hot AC 电台', 8, 'major'],
  ['st_hotac_bos', 'WBHT', '104.1 FM', '104.1 The Mix', '波士顿', '东北', 'Hot AC 电台', 5.5, 'regional'],
  ['st_clpop_phi', 'WPHL', '98.1 FM', 'Rewind 98.1', '费城', '东北', '经典流行电台', 7, 'major'],
  ['st_oldies_det', 'WOLD', '104.3 FM', 'Oldies 104.3', '底特律', '中西部', '怀旧金曲 (Oldies) 电台', 6, 'regional'],
  // 摇滚 / 另类
  ['st_crock_ny', 'WRKQ', '104.3 FM', 'Q104.3 Rock', '纽约', '东北', '经典摇滚电台', 15, 'flagship'],
  ['st_crock_la', 'KRCK', '95.5 FM', 'Rock 95.5', '洛杉矶', '西海岸', '经典摇滚电台', 12.5, 'flagship'],
  ['st_crock_chi', 'WRCK', '97.9 FM', '97.9 The Loop', '芝加哥', '中西部', '经典摇滚电台', 9.5, 'major'],
  ['st_arock_dal', 'KAKR', '97.1 FM', '97.1 The Edge', '达拉斯', '南部', '主动摇滚电台', 7.5, 'major'],
  ['st_alt_la', 'KALT', '106.7 FM', 'Alt 106.7', '洛杉矶', '西海岸', '另类摇滚电台', 12, 'flagship'],
  ['st_alt_sea', 'KALW', '107.7 FM', '107.7 The End', '西雅图', '西北', '另类摇滚电台', 8, 'major'],
  ['st_indie_pdx', 'KPDX', '94.7 FM', '94.7 Independent', '波特兰', '西北', '独立 / 校园电台', 3.5, 'regional'],
  ['st_campus_atx', 'KAMP', '101.5 FM', 'KAMP 101.5', '奥斯汀', '南部', '高校电台', 2.5, 'college'],
  ['st_campus_nhm', 'WAMP', '92.5 FM', '92.5 The Voice', '北安普顿', '东北', '高校电台', 1.2, 'college'],
  ['st_metal_chi', 'WMTL', '105.5 FM', '105.5 Metal Zone', '芝加哥', '中西部', '金属电台', 5, 'major'],
  ['st_punk_la', 'KPUK', '96.1 FM', '96.1 Punk Radio', '洛杉矶', '西海岸', '朋克电台', 3, 'regional'],
  ['st_grunge_sea', 'KGRN', '99.9 FM', '99.9 Grunge', '西雅图', '西北', '垃圾摇滚电台', 6, 'major'],
  // 乡村 / 根源
  ['st_country_nash', 'WNSV', '97.9 FM', '97.9 Nash Country', '纳什维尔', '南部', '乡村电台', 16, 'flagship'],
  ['st_country_dal', 'KCTY', '99.5 FM', '99.5 The Wolf', '达拉斯', '南部', '乡村电台', 13, 'flagship'],
  ['st_country_hou', 'KCTH', '102.9 FM', '102.9 Country', '休斯敦', '南部', '乡村电台', 10, 'major'],
  ['st_country_atl', 'WCTY', '101.5 FM', '101.5 Bull Country', '亚特兰大', '南部', '乡村电台', 9, 'major'],
  ['st_ccountry_knx', 'WKCV', '107.7 FM', '107.7 Classic Country', '诺克斯维尔', '南部', '经典乡村电台', 4.5, 'regional'],
  ['st_americana_atx', 'KAMR', '98.9 FM', '98.9 Americana', '奥斯汀', '南部', '美式民谣 (Americana) 电台', 3.5, 'regional'],
  ['st_bluegrass_knx', 'WBLG', '91.7 FM', '91.7 Bluegrass', '诺克斯维尔', '南部', '蓝草电台', 1.8, 'college'],
  // 灵魂 / 节奏 / 嘻哈
  ['st_urban_ny', 'WUNY', '97.1 FM', 'Hot 97.1', '纽约', '东北', '都市当代 (Urban) 电台', 15, 'flagship'],
  ['st_urban_la', 'KURB', '105.9 FM', '105.9 Urban', '洛杉矶', '西海岸', '都市当代 (Urban) 电台', 13, 'flagship'],
  ['st_urban_atl', 'WATL', '107.9 FM', '107.9 The A', '亚特兰大', '南部', '都市当代 (Urban) 电台', 13.5, 'flagship'],
  ['st_rnb_chi', 'WRBZ', '106.3 FM', '106.3 Smooth R&B', '芝加哥', '中西部', 'R&B / 灵魂乐电台', 9, 'major'],
  ['st_funk_nol', 'WFNK', '100.3 FM', '100.3 Funk City', '新奥尔良', '南部', '放克电台', 3.8, 'regional'],
  ['st_hiphop_hou', 'KHIP', '97.9 FM', '97.9 The Box', '休斯敦', '南部', '嘻哈电台', 12, 'flagship'],
  ['st_hiphop_chi', 'WHIP', '107.5 FM', '107.5 Hip-Hop', '芝加哥', '中西部', '嘻哈电台', 10, 'major'],
  ['st_gospel_mem', 'WGSP', '95.7 FM', '95.7 Praise', '孟菲斯', '南部', '福音电台', 5, 'major'],
  ['st_reggae_mia', 'WREG', '96.5 FM', '96.5 Reggae Vibes', '迈阿密', '南部', '雷鬼电台', 4, 'regional'],
  // 拉丁
  ['st_latinpop_la', 'KLPZ', '105.7 FM', '105.7 Latin Pop', '洛杉矶', '西海岸', '拉丁流行电台', 13, 'flagship'],
  ['st_latinpop_mia', 'WLPM', '98.3 FM', '98.3 Latino', '迈阿密', '南部', '拉丁流行电台', 11, 'flagship'],
  ['st_rmex_sat', 'KRMX', '98.5 FM', '98.5 La Mexicana', '圣安东尼奥', '南部', '区域墨西哥 (Regional Mexican) 电台', 7, 'major'],
  ['st_rmex_hou', 'KRGM', '104.9 FM', '104.9 Regional', '休斯敦', '南部', '区域墨西哥 (Regional Mexican) 电台', 7.5, 'major'],
  ['st_tropical_sju', 'WTSJ', '99.5 FM', '99.5 Tropical', '圣胡安', '加勒比', '热带拉丁电台', 5.5, 'major'],
  // 舞曲 / 电子 / 爵士 / 公共 / 其他
  ['st_dance_mia', 'WDNC', '93.5 FM', '93.5 Club Hits', '迈阿密', '南部', '舞曲 (Dance) 电台', 9, 'flagship'],
  ['st_edm_las', 'KEDM', '101.7 FM', '101.7 Electric', '拉斯维加斯', '西海岸', '电子舞曲 (EDM) 电台', 7, 'major'],
  ['st_synth_la', 'KSYN', '98.7 FM', '98.7 Neon Wave', '洛杉矶', '西海岸', '合成器流行电台', 6, 'major'],
  ['st_jazz_ny', 'WJZZ', '101.9 FM', '101.9 Smooth Jazz', '纽约', '东北', '爵士 / Smooth Jazz 电台', 6, 'major'],
  ['st_aaa_den', 'KAAA', '101.1 FM', '101.1 AAA', '丹佛', '山地', '成人专辑另类 (AAA) 电台', 5.5, 'major'],
  ['st_public_bos', 'WPBX', '90.9 FM', '90.9 Public Radio', '波士顿', '东北', '公共广播电台', 4, 'major'],
  ['st_bigband_ny', 'WBBJ', '1560 AM', '1560 Big Band', '纽约', '东北', '大乐队 / 经典爵士电台', 1.5, 'niche'],
  ['st_christian_nash', 'WCAC', '94.1 FM', '94.1 Faith FM', '纳什维尔', '南部', '基督教 AC 电台', 5.5, 'major'],
];

export const US_RADIO_STATIONS: UsRadioStationDef[] = STATION_SEEDS.map(([id, callSign, freq, brand, city, region, format, audienceM, tier]) => ({
  id, callSign, freq, brand, city, region, format, audienceM, tier,
}));

export const US_RADIO_STATION_MAP: Record<string, UsRadioStationDef> = Object.fromEntries(US_RADIO_STATIONS.map((s) => [s.id, s]));

export function stationDisplayName(st: Pick<UsRadioStationDef, 'brand' | 'freq' | 'callSign' | 'city'>): string {
  return `${st.brand} ${st.freq}（${st.callSign} · ${st.city}）`;
}

/** r44 性能优化：固定电台的格式档案/口味与按年代过滤结果在模块级预计算并缓存，避免每周每首单曲重复 O(34) 格式查找与对象重建 */
const FORMAT_PROFILE_BY_NAME: Record<string, (typeof RADIO_FORMAT_PROFILES)[number]> = Object.fromEntries(
  RADIO_FORMAT_PROFILES.map((p) => [p.name, p]),
);
const STATION_FORMAT_PROFILE: Record<string, (typeof RADIO_FORMAT_PROFILES)[number] | undefined> = Object.fromEntries(
  US_RADIO_STATIONS.map((st) => [st.id, radioProfile(st.format)]),
);
const FIXED_UNIVERSE_CACHE = new Map<number, ResolvedRadioStation[]>();

function fixedUsRadioStations(year: number): ResolvedRadioStation[] {
  const hit = FIXED_UNIVERSE_CACHE.get(year);
  if (hit) return hit;
  const list: ResolvedRadioStation[] = [];
  for (const st of US_RADIO_STATIONS) {
    const prof = STATION_FORMAT_PROFILE[st.id];
    if (prof && !radioFormatAvailable(prof, year)) continue;
    list.push({
      ...st,
      group: prof?.group ?? '其他',
      likes: (prof?.likes ?? []) as GenreId[],
      dislikes: (prof?.dislikes ?? []) as GenreId[],
    });
  }
  FIXED_UNIVERSE_CACHE.set(year, list);
  return list;
}

/** 当前年份可用的全部电台：固定 51 家（按格式出现年代过滤，结果按年缓存）+ 玩家收购的自有电台集团（联播台，始终可用） */
export function usRadioStationUniverse(s: GameState): ResolvedRadioStation[] {
  const fixed = fixedUsRadioStations(s.date.year);
  const ownedList = s.radioMarket?.owned ?? [];
  if (!ownedList.length) return fixed.slice();
  const out = fixed.slice();
  for (const o of ownedList) {
    const baseProfile = FORMAT_PROFILE_BY_NAME[o.format ?? ''] ?? radioProfile(o.format) ?? RADIO_FORMAT_PROFILES[0];
    const taste = radioStationTaste(o);
    const tier: RadioStationTier = o.tier === 2 ? 'flagship' : o.tier === 1 ? 'major' : 'regional';
    out.push({
      id: `owned_${o.id}`,
      callSign: '自有',
      freq: o.tier === 2 ? '全国联播' : o.tier === 1 ? '区域联播' : '本地频率',
      brand: o.name,
      city: o.tier === 2 ? '全美' : o.tier === 1 ? '区域' : '本地',
      region: '自有电台',
      format: baseProfile.name,
      audienceM: o.tier === 2 ? 12 : o.tier === 1 ? 7 : 3.5,
      tier,
      group: baseProfile.group,
      likes: (taste.likes.length ? taste.likes : baseProfile.likes) as GenreId[],
      dislikes: (taste.dislikes.length ? taste.dislikes : baseProfile.dislikes) as GenreId[],
      owned: true,
    });
  }
  return out;
}

export function stationFit(st: Pick<ResolvedRadioStation, 'likes' | 'dislikes'>, genre: GenreId): -1 | 0 | 1 {
  const like = genreAffinity(st.likes, genre);
  const dislike = genreAffinity(st.dislikes, genre);
  if (like >= 0.5 && like >= dislike * 1.1) return 1;
  if (dislike >= 0.5) return -1;
  return 0;
}

/* ------------------------------- 拍台套餐 ------------------------------- */

export interface RadioVisitPackageDef {
  id: RadioVisitTier;
  name: string;
  icon: string;
  baseCost: number;
  baseVisits: number;
  momentumBoost: number;
  djSupportWeeks: number;
  addBase: number;
  desc: string;
}

export const RADIO_VISIT_PACKAGES: RadioVisitPackageDef[] = [
  {
    id: 'regional', name: '区域扫台', icon: '🚐', baseCost: 15000, baseVisits: 4, momentumBoost: 0.04, djSupportWeeks: 0, addBase: 0.36,
    desc: '宣传小组开车/飞去同区域 4 家区域、校园与小众电台：送宣传碟、做 DJ 访谈、争取本周加播；成本低，适合新歌试水或持续维护。',
  },
  {
    id: 'major', name: '重点市场拍台', icon: '🎙️', baseCost: 45000, baseVisits: 8, momentumBoost: 0.075, djSupportWeeks: 2, addBase: 0.52,
    desc: '锁定 8 家核心市场主力/区域电台（Top 40、乡村、Urban、摇滚等）：节目总监会面 + 电台直播访谈 + 现场清唱；加播率更高，并留下 2 周 DJ 主动加播余温。',
  },
  {
    id: 'national', name: '全国电台周', icon: '📡', baseCost: 120000, baseVisits: 14, momentumBoost: 0.115, djSupportWeeks: 3, addBase: 0.66,
    desc: '一周跑遍全美 14 家旗舰/主力电台：早间秀连线、卫星联播、现场清唱与全国媒体通稿；直接抬升下周 momentum，留下 3 周 DJ 余温，是冲 Hot 100 电台分的重武器。',
  },
];

export const RADIO_VISIT_PACKAGE_MAP: Record<RadioVisitTier, RadioVisitPackageDef> = Object.fromEntries(
  RADIO_VISIT_PACKAGES.map((p) => [p.id, p]),
) as Record<RadioVisitTier, RadioVisitPackageDef>;

export function ensureUsRadio(rel: Release): ReleaseUsRadio {
  if (!rel.usRadio) rel.usRadio = { stations: {}, plan: null, currentWeek: null, history: [], totalVisits: 0, totalAdds: 0 };
  const ur = rel.usRadio;
  if (!ur.stations) ur.stations = {};
  if (!ur.history) ur.history = [];
  if (ur.plan === undefined) ur.plan = null;
  if (ur.currentWeek === undefined) ur.currentWeek = null;
  if (!Number.isFinite(ur.totalVisits)) ur.totalVisits = 0;
  if (!Number.isFinite(ur.totalAdds)) ur.totalAdds = 0;
  if (ur.fermentPlan === undefined) ur.fermentPlan = null;
  if (ur.ferment != null && !Number.isFinite(ur.ferment)) ur.ferment = 0;
  if (!Number.isFinite(ur.buyCount)) ur.buyCount = 0;
  if (!Number.isFinite(ur.buySpent)) ur.buySpent = 0;
  if (!Number.isFinite(ur.buyHeat)) ur.buyHeat = 0;
  return ur;
}

function blankStationPerf(): UsRadioStationPerf {
  return { status: 0, spins: 0, spinsPrev: 0, audienceM: 0, audiencePrev: 0, addsWeek: false, weeksOn: 0, visits: 0, peakSpins: 0, downWeeks: 0 };
}

/** 拍台套餐报价：按年代通胀缩放；在岗宣传主管按星级打折（每星 -6%，上限 -30%）并多跑电台（每 2 星 +1 家）
 *  r45：走访家数上限为当年可用电台总数（早期年代只有 14 家电台，全国拍台 + 高星主管不会被标成走访 17 家却只跑 14 家） */
export function radioVisitPackageQuote(s: GameState, pkgId: RadioVisitTier) {
  const pkg = RADIO_VISIT_PACKAGE_MAP[pkgId] ?? RADIO_VISIT_PACKAGES[0];
  const promo = roleStaff(s, 'promo');
  const skill = promo?.skill ?? 0;
  const discountPct = Math.min(0.3, skill * 0.06);
  const cost = Math.max(100, Math.round(pkg.baseCost * dollarScale(s.date.year) * (1 - discountPct) / 100) * 100);
  const universeCap = Math.max(1, usRadioStationUniverse(s).length);
  const visits = Math.min(universeCap, pkg.baseVisits + (promo ? Math.ceil(skill / 2) : 0));
  return { pkg, cost, visits, discountPct, promoName: promo?.name ?? '', promoSkill: skill };
}

export interface RadioPromoStatus {
  ok: boolean;
  reason?: string;
  cost: number;
  visits: number;
  discountPct: number;
  promoName: string;
}

export function radioPromoStatus(s: GameState, rel: Release, pkgId: RadioVisitTier): RadioPromoStatus {
  const q = radioVisitPackageQuote(s, pkgId);
  const base = { cost: q.cost, visits: q.visits, discountPct: q.discountPct, promoName: q.promoName };
  const fail = (reason: string): RadioPromoStatus => ({ ok: false, reason, ...base });
  if (rel.kind !== 'single') return fail('仅美国单曲提供拍台与逐台表现（专辑不走单曲电台打单）');
  if (rel.soldCatalog) return fail('曲库已出售，无法再安排拍台');
  if (!rel.launched) return fail('单曲正式上线后才能安排拍台（含 radio_first 电台预热期）');
  const artist = findArtistById(s, rel.artistId);
  if (!artist) return fail('找不到艺人');
  const promoBlk = releasePromoBlocker(s, rel);
  if (promoBlk) return fail(promoBlk);
  if ((artist.radioBanWeeks ?? 0) > 0) return fail(`艺人正处于电台封杀期（还剩 ${Math.ceil(artist.radioBanWeeks ?? 0)} 周），无法安排拍台`);
  const curPlan = rel.usRadio?.plan;
  if (curPlan && curPlan.bookedWeekAbs === s.date.absWeek) return fail(`本周已预约拍台：${curPlan.label}（${curPlan.visitsTarget} 家），推进一周后结算；下周可再安排`);
  if (s.label.cash < q.cost) return fail(`现金不足：还差 $${Math.max(0, Math.ceil(q.cost - s.label.cash)).toLocaleString()}（需要 $${q.cost.toLocaleString()}）`);
  return { ok: true, ...base };
}

/** r45：退回一笔未结算的拍台预约费（现金、公司 totalCosts、作品 totalCost 一并冲回）；r47：周推进中（带 report）改为冲减当周宣传成本，随财报统一结算现金 */
function refundRadioPlan(s: GameState, release: Release, plan: UsRadioPlan, report?: FinanceReport): void {
  const refund = Number.isFinite(plan.cost) ? Math.max(0, plan.cost) : 0;
  if (refund <= 0) return;
  if (report) {
    report.promotion -= refund; report.costTotal -= refund; report.divisions.label.costs -= refund;
  } else {
    s.label.cash += refund;
    s.label.totalCosts = Math.max(0, s.label.totalCosts - refund);
  }
  release.totalCost = Math.max(0, (release.totalCost ?? 0) - refund);
}

/** 玩家预约本周拍台（立即扣费；下一次推进周结算拍台行程、加播与逐台表现） */
export function scheduleUsRadioVisit(d: GameState, releaseId: string, pkgId: RadioVisitTier): { ok: boolean; error?: string; message?: string; cost?: number; visits?: number } {
  const rel = d.releases.find((r) => r.id === releaseId);
  if (!rel) return { ok: false, error: '找不到作品' };
  const pkg = RADIO_VISIT_PACKAGE_MAP[pkgId];
  if (!pkg) return { ok: false, error: '找不到拍台套餐' };
  const st = radioPromoStatus(d, rel, pkgId);
  if (!st.ok) return { ok: false, error: st.reason ?? '当前无法安排拍台' };
  const ur = ensureUsRadio(rel);
  // r45：若存在异常遗留的过期未结算预约（例如预约后艺人离队/其他路径跳过了结算周），先原路退款再覆盖为新预约
  if (ur.plan && ur.plan.bookedWeekAbs !== d.date.absWeek) {
    if (ur.plan.bookedWeekAbs < d.date.absWeek) refundRadioPlan(d, rel, ur.plan);
    ur.plan = null;
  }
  d.label.cash -= st.cost;
  d.label.totalCosts += st.cost;
  rel.totalCost += st.cost;
  ur.plan = {
    tier: pkg.id, label: pkg.name, icon: pkg.icon, cost: st.cost, visitsTarget: st.visits,
    bookedWeekAbs: d.date.absWeek, bookedYear: d.date.year, bookedWeek: d.date.week,
  };
  return {
    ok: true, cost: st.cost, visits: st.visits,
    message: `已付费预约本周「${pkg.name}」拍台：已从现金支付 $${st.cost.toLocaleString()}（计入公司/作品成本${st.discountPct > 0 ? `，含宣传主管 ${st.promoName} 折扣 -${Math.round(st.discountPct * 100)}%` : ''}），将走访 ${st.visits} 家电台。推进一周后结算拍台行程、加播与逐台表现；同期电台 momentum 将提升。`,
  };
}

/* ------------------------------- r71：电台发酵计划 ------------------------------- */

export const RADIO_FERMENT_MAX_WEEKS = 12;
/** 持续打点/独立电台推广的每周基础成本（2020 美元；现实独立 promoter 约 $1,500–3,000/月/区域，全国持续打点约 $6.5k+/周） */
export const RADIO_FERMENT_WEEKLY_BASE = 6500;

export function radioFermentWeeklyCost(s: GameState, rel: Release): number {
  const year = s.date.year;
  const artist = findArtistById(s, rel.artistId);
  const fameMult = 1 + clamp((artist?.fame ?? 50) / 250, 0.2, 0.4);
  return Math.max(100, Math.round((RADIO_FERMENT_WEEKLY_BASE * dollarScale(year) * fameMult) / 100) * 100);
}

export interface RadioFermentStatus {
  ok: boolean;
  reason?: string;
  active: boolean;
  weeksPaid: number;
  maxWeeks: number;
  weeksLeft: number;
  weeklyCost: number;
  ferment: number;
  level: FermentLevelDef;
  effects: { spinMult: number; addMult: number; upgradeBonus: number };
  totalPaid: number;
}

export function radioFermentStatus(s: GameState, rel: Release): RadioFermentStatus {
  const cost = radioFermentWeeklyCost(s, rel);
  const artist = findArtistById(s, rel.artistId);
  const plan = rel.usRadio?.fermentPlan ?? null;
  const active = !!plan && plan.weeksPaid < plan.maxWeeks;
  const ferment = clamp(Number.isFinite(rel.usRadio?.ferment) ? (rel.usRadio!.ferment as number) : 0, 0, 100);
  const base: RadioFermentStatus = {
    ok: false, active, weeksPaid: plan?.weeksPaid ?? 0, maxWeeks: plan?.maxWeeks ?? RADIO_FERMENT_MAX_WEEKS,
    weeksLeft: plan ? Math.max(0, plan.maxWeeks - plan.weeksPaid) : RADIO_FERMENT_MAX_WEEKS, weeklyCost: cost,
    ferment, level: fermentLevel(ferment), effects: radioFermentEffects(ferment, active), totalPaid: plan ? plan.weeklyCost * plan.weeksPaid : 0,
  };
  const fail = (reason: string): RadioFermentStatus => ({ ...base, ok: false, reason });
  if (rel.kind !== 'single') return fail('仅美国单曲可开电台发酵计划（专辑不走单曲电台打单）');
  if (rel.soldCatalog) return fail('曲库已出售，无法再投放');
  if (!rel.launched) return fail('单曲上线后才能开始电台发酵（首周起安排持续打点）');
  if (!artist) return fail('找不到艺人');
  const promoBlk = releasePromoBlocker(s, rel);
  if (promoBlk) return fail(promoBlk);
  if ((artist.radioBanWeeks ?? 0) > 0) return fail(`艺人正处于电台封杀期（还剩 ${Math.ceil(artist.radioBanWeeks ?? 0)} 周）`);
  if (active && base.weeksLeft <= 0) return fail('发酵计划已完成');
  return { ...base, ok: true };
}

/** 开启 / 提前结束电台发酵计划（按周在推进周结算时扣宣传费；不预付整期） */
export function setRadioFermentPlan(d: GameState, releaseId: string, on: boolean): { ok: boolean; error?: string; message?: string; status?: RadioFermentStatus } {
  const rel = d.releases.find((r) => r.id === releaseId);
  if (!rel) return { ok: false, error: '找不到作品' };
  const st = radioFermentStatus(d, rel);
  if (!on) {
    if (!rel.usRadio?.fermentPlan) return { ok: true, message: '电台发酵计划当前未开启', status: radioFermentStatus(d, rel) };
    rel.usRadio.fermentPlan = null;
    return { ok: true, message: '已停止电台发酵计划（后续周不再扣费；已累积的发酵值会自然回落）', status: radioFermentStatus(d, rel) };
  }
  if (st.active) return { ok: true, message: `电台发酵计划进行中：已进行 ${st.weeksPaid}/${st.maxWeeks} 周，每周 ${Math.round(st.weeklyCost).toLocaleString()} 美元（下周继续从宣传费扣除）`, status: st };
  if (!st.ok) return { ok: false, error: st.reason ?? '当前无法开启电台发酵计划' };
  if (d.label.cash < st.weeklyCost * 2) return { ok: false, error: `现金不足：至少需预留 2 周发酵费（$${Math.round(st.weeklyCost * 2).toLocaleString()}）` };
  const ur = ensureUsRadio(rel);
  ur.fermentPlan = { startedAbsWeek: d.date.absWeek, weeksPaid: 0, maxWeeks: RADIO_FERMENT_MAX_WEEKS, weeklyCost: st.weeklyCost };
  return {
    ok: true,
    message: `🔥 已开启电台发酵计划：每周 $${Math.round(st.weeklyCost).toLocaleString()}（推进周计入宣传费，最多 ${RADIO_FERMENT_MAX_WEEKS} 周）。持续打点带来每周加播/播放加成并加速发酵值累积——慢热长线，适合配合流媒体发酵。`,
    status: radioFermentStatus(d, rel),
  };
}

/* ------------------------------- r72：直接买电台（现金买播 / Payola） ------------------------------- */

export type RadioBuyPackage = 'regional' | 'major' | 'national';
export const RADIO_BUY_WEEKS = 4;
export const RADIO_BUY_FINE_RATE = 0.6;
export const RADIO_BUY_LEAK_FINE_RATE = 0.35;

export interface RadioBuyPackageDef {
  id: RadioBuyPackage;
  name: string;
  icon: string;
  desc: string;
  tiers: RadioStationTier[];
  count: number;
}

export const RADIO_BUY_PACKAGES: RadioBuyPackageDef[] = [
  { id: 'regional', name: '买通区域 / 校园台', icon: '🕶️', tiers: ['regional', 'college', 'niche'], count: 6, desc: '买通 6 家区域 / 校园 / 小众台 4 周 Power 轮播：花费相对低，但同样有即时被查风险；适合中游歌硬推。' },
  { id: 'major', name: '买通重点市场大台', icon: '💼', tiers: ['flagship', 'major'], count: 8, desc: '买通 8 家纽约 / 洛杉矶等大市场旗舰 / 主力台 4 周 Power：即时听众显著拉升，媒体与对手极易盯上。' },
  { id: 'national', name: '全国集团级买播', icon: '🏦', tiers: ['flagship', 'major'], count: 14, desc: '买通 14 家旗舰 / 主力台全国 Power 轰炸：花费堪称豪赌，几乎必然招来调查与舆论反噬。' },
];

export const RADIO_BUY_PACKAGE_MAP: Record<RadioBuyPackage, RadioBuyPackageDef> = Object.fromEntries(RADIO_BUY_PACKAGES.map((p) => [p.id, p])) as Record<RadioBuyPackage, RadioBuyPackageDef>;

/** 买播曝光权重：旗舰台目标最大、媒体/对手最关注 */
export const RADIO_BUY_TIER_WEIGHT: Record<'flagship' | 'major' | 'regional' | 'college' | 'niche', number> = {
  flagship: 2.4, major: 1.8, regional: 1.0, college: 0.65, niche: 0.55,
};

/** 每台 4 周 Power 买播基础价（2020 美元；再乘听众规模与 CPI） */
export const RADIO_BUY_TIER_BASE: Record<'flagship' | 'major' | 'regional' | 'college' | 'niche', number> = {
  flagship: 85000, major: 52000, regional: 26000, college: 12000, niche: 10000,
};

/** 年代风险系数：1959–60 国会听证后监管收紧；2005 Spitzer 买播调查（四大厂牌约 $30M 和解）；2020s 抖音/ATRL 舆论与 2025 FCC advisory 再度放大 */
export function radioBuyEraRisk(year: number): number {
  if (!Number.isFinite(year)) return 1;
  if (year < 1960) return 0.85;
  if (year <= 2004) return 1.0;
  if (year <= 2012) return 1.25;
  if (year <= 2020) return 1.1;
  return 1.15;
}

/** 单台 4 周 Power 买播价格：按台档基础价 × 听众规模 × CPI；旗舰大台约 $9–12 万，小众台约 $1–2 万（2020 美元） */
export function radioBuyStationCost(s: GameState, st: Pick<ResolvedRadioStation, 'tier' | 'audienceM'>): number {
  const base = RADIO_BUY_TIER_BASE[st.tier as keyof typeof RADIO_BUY_TIER_BASE] ?? 26000;
  const audF = 0.65 + clamp(Number.isFinite(st.audienceM) ? st.audienceM / 35 : 0.14, 0, 1.4);
  return Math.max(1000, Math.round((base * audF * dollarScale(s.date.year)) / 100) * 100);
}

function releaseBuyStats(s: GameState, rel: Release): { quality: number; hook: number; score: number } {
  const proj = s.projects.find((p) => p.id === rel.projectId);
  let q = 65, h = 65;
  if (proj && proj.tracks?.length) {
    if (rel.kind === 'single') {
      const t = proj.tracks.find((x) => x.id === rel.trackIds?.[0]) ?? proj.tracks[0];
      q = t?.quality ?? 65; h = t?.hook ?? 65;
    } else {
      q = proj.tracks.reduce((t, x) => t + (x.quality ?? 65), 0) / proj.tracks.length;
      h = proj.tracks.reduce((t, x) => t + (x.hook ?? 65), 0) / proj.tracks.length;
    }
  }
  q = clamp(Number.isFinite(q) ? q : 65, 0, 100); h = clamp(Number.isFinite(h) ? h : 65, 0, 100);
  return { quality: q, hook: h, score: Math.round((0.45 * q + 0.55 * h) * 10) / 10 };
}

function buyRiskCalc(s: GameState, rel: Release, artist: Artist | undefined, stations: Pick<ResolvedRadioStation, 'tier' | 'audienceM' | 'likes' | 'dislikes'>[]) {
  const eraRisk = radioBuyEraRisk(s.date.year);
  const weightSum = stations.reduce((t, st) => t + (RADIO_BUY_TIER_WEIGHT[st.tier as keyof typeof RADIO_BUY_TIER_WEIGHT] ?? 1) * (0.7 + clamp((Number.isFinite(st.audienceM) ? st.audienceM : 5) / 30, 0, 0.9)), 0);
  const bu = rel.usRadio?.buyCount ?? 0;
  const repeatPenalty = clamp(bu * 0.008, 0, 0.16);
  const stats = releaseBuyStats(s, rel);
  const weakRisk = clamp((66 - stats.score) / 100, 0, 0.16) + clamp((36 - (artist?.fame ?? 30)) / 120, 0, 0.08);
  const offFit = stations.reduce((t, st) => {
    const likes = (st as ResolvedRadioStation).likes ?? [];
    const dislikes = (st as ResolvedRadioStation).dislikes ?? [];
    if (genreAffinity(likes, rel.genre) >= 0.5) return t;
    return t + (genreAffinity(dislikes, rel.genre) >= 0.5 ? 1 : 0);
  }, 0) * 0.012;
  const riskNow = clamp(0.08 + weightSum * 0.022 * eraRisk + repeatPenalty + weakRisk + offFit, 0.05, 0.92);
  const heatAdd = clamp(weightSum * 4.2 * eraRisk + weakRisk * 30, 0, 100);
  const heatAfter = clamp((rel.usRadio?.buyHeat ?? 0) + heatAdd, 0, 100);
  const leakPerWeek = heatAfter > 0 ? clamp((heatAfter / 100) * 0.22 + 0.03, 0.01, 0.55) : 0;
  return { eraRisk, weightSum, repeatPenalty, weakRisk, offFit, riskNow, heatAdd, heatAfter, leakPerWeek };
}

export interface RadioBuyQuote {
  packageId: RadioBuyPackage;
  name: string;
  icon: string;
  desc: string;
  stations: ResolvedRadioStation[];
  stationCount: number;
  cost: number;
  riskNow: number;
  leakPerWeek: number;
  heatAdd: number;
  eraRisk: number;
  repeatPenalty: number;
  blocked?: string;
}

function buyQuoteBlocker(s: GameState, rel: Release, artist: Artist | undefined, cost: number, stations: ResolvedRadioStation[]): string | undefined {
  if (rel.kind !== 'single') return '仅美国单曲可购买电台（专辑不走单曲电台打单）';
  if (rel.soldCatalog) return '曲库已出售，无法再投放';
  if (!rel.launched) return '单曲上线后才能买播';
  if (!artist) return '找不到艺人';
  const promoBlk = releasePromoBlocker(s, rel);
  if (promoBlk) return promoBlk;
  if ((artist.radioBanWeeks ?? 0) > 0) return `艺人正处于电台封杀期（还剩 ${Math.ceil(artist.radioBanWeeks ?? 0)} 周），无人敢收钱`;
  if (stations.length === 0) return '当前没有可买通的电台（均已处于买播期、格式未出现，或已被同台同艺人限播一首规则占用）';
  if (s.label.cash < cost) return `现金不足：买播需 $${Math.round(cost).toLocaleString()}（当前 $${Math.round(s.label.cash).toLocaleString()}）`;
  return undefined;
}

/** 打包买播报价：选取对歌曲最友好/听众最大的目标台（排除已买播期内台），计算总价与即时/每周曝光风险 */
export function radioBuyQuote(s: GameState, rel: Release, pkgId: RadioBuyPackage): RadioBuyQuote {
  const def = RADIO_BUY_PACKAGE_MAP[pkgId] ?? RADIO_BUY_PACKAGES[0];
  const artist = findArtistById(s, rel.artistId);
  const abs = s.date.absWeek;
  const universe = usRadioStationUniverse(s);
  const free = universe.filter((st) => {
    if (!def.tiers.includes(st.tier)) return false;
    const p = rel.usRadio?.stations?.[st.id];
    if (p && p.boughtUntilAbs != null && p.boughtUntilAbs >= abs) return false;
    // r100 增补：同台同艺人只能播一首——已有同艺人更高/同优先级作品在播的台不能为本作买播
    const conflict = findArtistStationConflict(s, rel, st.id);
    if (conflict && !radioReleaseOutranks(rel, conflict)) return false;
    return true;
  });
  const scored = free.map((st) => {
    const fit = stationFit(st, rel.genre);
    return { st, score: (fit === 1 ? 45 : fit === -1 ? -25 : 0) + (RADIO_BUY_TIER_WEIGHT[st.tier as keyof typeof RADIO_BUY_TIER_WEIGHT] ?? 1) * 18 + st.audienceM };
  }).sort((a, b) => b.score - a.score);
  const stations = scored.slice(0, def.count).map((x) => x.st);
  const cost = stations.reduce((t, st) => t + radioBuyStationCost(s, st), 0);
  const rk = buyRiskCalc(s, rel, artist, stations);
  return {
    packageId: def.id, name: def.name, icon: def.icon, desc: def.desc, stations, stationCount: stations.length,
    cost, riskNow: Math.round(rk.riskNow * 100) / 100, leakPerWeek: Math.round(rk.leakPerWeek * 100) / 100, heatAdd: Math.round(rk.heatAdd * 10) / 10,
    eraRisk: rk.eraRisk, repeatPenalty: Math.round(rk.repeatPenalty * 100) / 100,
    blocked: buyQuoteBlocker(s, rel, artist, cost, stations),
  };
}

/** 单台报价（逐台表展开时显示按钮） */
export function radioBuyStationQuote(s: GameState, rel: Release, stationId: string): RadioBuyQuote {
  const artist = findArtistById(s, rel.artistId);
  const st = usRadioStationUniverse(s).find((x) => x.id === stationId);
  const abs = s.date.absWeek;
  if (!st) {
    return { packageId: 'regional', name: '买通此台', icon: '💸', desc: '', stations: [], stationCount: 0, cost: 0, riskNow: 0, leakPerWeek: 0, heatAdd: 0, eraRisk: radioBuyEraRisk(s.date.year), repeatPenalty: 0, blocked: '找不到该电台（年代不可用）' };
  }
  const p = rel.usRadio?.stations?.[stationId];
  const activeBought = !!(p && p.boughtUntilAbs != null && p.boughtUntilAbs >= abs);
  const cost = radioBuyStationCost(s, st);
  const rk = buyRiskCalc(s, rel, artist, [st]);
  const baseBlock = buyQuoteBlocker(s, rel, artist, cost, [st]);
  const conflict = findArtistStationConflict(s, rel, stationId);
  const conflictBlock = conflict && !radioReleaseOutranks(rel, conflict)
    ? `同台同艺人只能播一首：该台正在播 ${artist?.name ?? 'TA'} 的《${conflict.title}》，本作不能在该台同时买播`
    : undefined;
  const blocked = baseBlock ?? (activeBought ? `该台已在买播期（至第 ${p!.boughtUntilAbs} 周）` : undefined) ?? conflictBlock;
  return {
    packageId: 'regional', name: `买通 ${st.brand}（${st.city}）`, icon: '💸', desc: `${st.format} · ${st.audienceM}M 听众 · 强制 Power 4 周`,
    stations: [st], stationCount: 1, cost, riskNow: Math.round(rk.riskNow * 100) / 100, leakPerWeek: Math.round(rk.leakPerWeek * 100) / 100,
    heatAdd: Math.round(rk.heatAdd * 10) / 10, eraRisk: rk.eraRisk, repeatPenalty: Math.round(rk.repeatPenalty * 100) / 100, blocked,
  };
}

export interface RadioBuyResult {
  ok: boolean;
  error?: string;
  message?: string;
  caught?: boolean;
  cost?: number;
  fine?: number;
  riskNow?: number;
  stationCount?: number;
  stationIds?: string[];
}

function pushRadioNews(s: GameState, title: string, tone: 'good' | 'info' | 'bad', text: string, icon: string): void {
  s.news.unshift({ id: `nw${s.seq++}`, absWeek: s.date.absWeek, year: s.date.year, week: s.date.week, title, text, tone, icon, read: false, category: 'player' });
  if (s.news.length > 160) s.news.length = 160;
}

/* =============================== r100 增补：同电台同艺人只能播一首 ===============================
 * 规则：同一家电台在同一周只能播放同一艺人一首歌；新单发行周更晚者优先（同周发行按 id 字典序小者优先，保证确定性）。
 * 实现：
 *  - 新单/较新的作品尝试在某台加播（拍台 / 有机加播 / 保底 / 买播）时，若该台正在播同艺人较旧作品，旧作在该台被替换下播（status 4，释放该台时段）；
 *  - 若该台已被同艺人更新（或同周更高优先级）的作品占据，则本作不能在该台加播/买播（拍台记为 no_add 并注明原因）；
 *  - 每周 refundOrphanRadioPlans 末尾做一次全量对账，旧存档中同一台同艺人多首在播只保留优先级最高的一首。 */
export function radioReleaseOutranks(a: Release, b: Release): boolean {
  if (a.releaseAbsWeek !== b.releaseAbsWeek) return a.releaseAbsWeek > b.releaseAbsWeek;
  return a.id < b.id;
}

function activeStationPerf(r: Release, stationId: string): UsRadioStationPerf | null {
  const p = r.usRadio?.stations?.[stationId];
  return p && (p.status === 2 || p.status === 3) ? p : null;
}

function dropRadioStationForConflict(rel: Release, stationId: string, absWeek: number): boolean {
  const p = rel.usRadio?.stations?.[stationId];
  if (!p || (p.status !== 2 && p.status !== 3)) return false;
  p.status = 4;
  p.lastOutcome = 'dropped';
  p.lastOutcomeWeek = absWeek;
  // r100：若该作品已在本周完成结算（同周后结算的新单替换了旧单的电台），必须保留该台本周已计入逐台合计的播放/听众，
  // 否则旧单的「逐台合计 = 当周 metrics.airplay / 周日志」不变量会被打破；只从在播台数里扣除，下周结算时再清零。
  const sameWeekSettled = rel.usRadio?.lastProcessedAbs === absWeek;
  if (sameWeekSettled) {
    const ur = rel.usRadio!;
    if (ur.currentWeek && ur.currentWeek.absWeek === absWeek) ur.currentWeek.activeStations = Math.max(0, (ur.currentWeek.activeStations ?? 0) - 1);
    const lastH = ur.history?.[ur.history.length - 1];
    if (lastH && lastH.absWeek === absWeek) lastH.activeStations = Math.max(0, (lastH.activeStations ?? 0) - 1);
  } else {
    p.spins = 0; p.audienceM = 0; p.share = 0;
  }
  p.addsWeek = false;
  p.recurrent = false; delete p.recurrentAbsWeek; p.downWeeks = 0;
  p.spinTier = 'none';
  delete p.promoBoost;
  delete p.boughtUntilAbs; delete p.boughtAtAbs;
  return true;
}

/** 找出某台当前在播的、同艺人的其它作品里优先级最高的一首（无冲突返回 null） */
export function findArtistStationConflict(s: GameState, release: Release, stationId: string): Release | null {
  let top: Release | null = null;
  for (const r of s.releases) {
    if (r.id === release.id || r.artistId !== release.artistId || r.soldCatalog) continue;
    if (!activeStationPerf(r, stationId)) continue;
    if (!top || radioReleaseOutranks(r, top)) top = r;
  }
  return top;
}

/** 尝试把 release 加入/保留在某电台：清掉优先级更低的同艺人旧歌；若被更高（或同周同级）作品占着则不让出 */
export function claimRadioStationForRelease(s: GameState, release: Release, stationId: string, absWeek: number): { allowed: boolean; blockedBy?: Release; replaced: Release[] } {
  const others: Release[] = [];
  for (const r of s.releases) {
    if (r.id === release.id || r.artistId !== release.artistId || r.soldCatalog) continue;
    if (activeStationPerf(r, stationId)) others.push(r);
  }
  if (!others.length) return { allowed: true, replaced: [] };
  const blockedBy = others.find((r) => !radioReleaseOutranks(release, r));
  if (blockedBy) {
    // 当前作品若已在该台在播（旧存档/并发冲突），也让位给优先级更高的同艺人作品
    dropRadioStationForConflict(release, stationId, absWeek);
    return { allowed: false, blockedBy, replaced: [] };
  }
  const replaced: Release[] = [];
  for (const r of others) {
    if (dropRadioStationForConflict(r, stationId, absWeek)) replaced.push(r);
  }
  return { allowed: true, replaced };
}

/** r100：同台同艺人限播一首导致「全美可用电台均被同艺人更高（或同级优先）作品占用」时，本作本周完全无台可播。
 *  用于在计算单曲周 airplay 前判断：无台可播则电台听众直接为 0（避免出现「逐台全空但顶层 airplay 仍有听众」的账实不符）。 */
export function radioBlockedByExclusivityAllStations(s: GameState, release: Release): boolean {
  if (release.kind !== 'single') return false;
  const higher: Release[] = [];
  for (const r of s.releases) {
    if (r.id === release.id || r.artistId !== release.artistId || r.kind !== 'single' || r.soldCatalog) continue;
    if (!radioReleaseOutranks(release, r)) higher.push(r);
  }
  if (!higher.length) return false;
  const universe = usRadioStationUniverse(s);
  if (!universe.length) return false;
  const covered = new Set<string>();
  for (const r of higher) {
    const stations = r.usRadio?.stations;
    if (!stations) continue;
    for (const stId of Object.keys(stations)) {
      if (activeStationPerf(r, stId)) covered.add(stId);
    }
  }
  if (covered.size < universe.length) return false;
  return universe.every((st) => covered.has(st.id));
}

/** 全量对账：同一台同艺人多首在播时只保留优先级最高的一首（旧存档迁移与周结算兜底） */
export function reconcileRadioStationExclusivity(s: GameState): number {
  if (!s?.releases) return 0;
  const absWeek = s.date?.absWeek ?? 0;
  const groups = new Map<string, { rel: Release; stationId: string }[]>();
  for (const r of s.releases) {
    if (r.soldCatalog || !r.usRadio?.stations) continue;
    for (const stId of Object.keys(r.usRadio.stations)) {
      if (!activeStationPerf(r, stId)) continue;
      const key = `${r.artistId}|${stId}`;
      const arr = groups.get(key);
      if (arr) arr.push({ rel: r, stationId: stId });
      else groups.set(key, [{ rel: r, stationId: stId }]);
    }
  }
  let dropped = 0;
  for (const arr of groups.values()) {
    if (arr.length <= 1) continue;
    arr.sort((a, b) => (radioReleaseOutranks(a.rel, b.rel) ? -1 : radioReleaseOutranks(b.rel, a.rel) ? 1 : 0));
    for (let i = 1; i < arr.length; i++) {
      if (dropRadioStationForConflict(arr[i].rel, arr[i].stationId, absWeek)) dropped++;
    }
  }
  return dropped;
}

/** 核心：直接买通指定电台 4 周 Power（立即扣巨款；即时曝光判定为第一次 RNG 调用；未曝光则写入买播状态与调查热度） */
export function buyRadioStations(d: GameState, rng: Rng, releaseId: string, stationIds: string[]): RadioBuyResult {
  const rel = d.releases.find((r) => r.id === releaseId);
  if (!rel) return { ok: false, error: '找不到作品' };
  const artist = findArtistById(d, rel.artistId);
  if (rel.kind !== 'single') return { ok: false, error: '仅美国单曲可购买电台（专辑不走单曲电台打单）' };
  if (rel.soldCatalog) return { ok: false, error: '曲库已出售，无法再投放' };
  if (!rel.launched) return { ok: false, error: '单曲上线后才能买播' };
  if (!artist) return { ok: false, error: '找不到艺人' };
  const promoBlk = releasePromoBlocker(d, rel);
  if (promoBlk) return { ok: false, error: promoBlk };
  if ((artist.radioBanWeeks ?? 0) > 0) return { ok: false, error: `艺人正处于电台封杀期（还剩 ${Math.ceil(artist.radioBanWeeks ?? 0)} 周），无人敢收钱` };
  const abs = d.date.absWeek;
  const universe = usRadioStationUniverse(d);
  const map = new Map(universe.map((st) => [st.id, st]));
  const ids = Array.from(new Set((stationIds ?? []).filter((id) => map.has(id))));
  const available = ids.filter((id) => {
    const p = rel.usRadio?.stations?.[id];
    if (p && p.boughtUntilAbs != null && p.boughtUntilAbs >= abs) return false;
    const conflict = findArtistStationConflict(d, rel, id);
    return !(conflict && !radioReleaseOutranks(rel, conflict));
  });
  if (!available.length) return { ok: false, error: '所选电台不可用、已在买播期，或已被同艺人另一首歌占用（同台同艺人只能播一首）' };
  const stations = available.map((id) => map.get(id)!);
  // 买播是强制 Power，先按同台同艺人规则完成让位/校验（正常情况下 quote 已过滤冲突台）
  for (const st of stations) {
    const claim = claimRadioStationForRelease(d, rel, st.id, abs);
    if (!claim.allowed) return { ok: false, error: `同台同艺人只能播一首：${st.brand} 正在播 ${artist.name} 的另一首优先级更高的单曲《${claim.blockedBy?.title ?? ''}》` };
  }
  const cost = stations.reduce((t, st) => t + radioBuyStationCost(d, st), 0);
  if (d.label.cash < cost) return { ok: false, error: `现金不足：买播需 $${Math.round(cost).toLocaleString()}（当前 $${Math.round(d.label.cash).toLocaleString()}）` };
  const stats = releaseBuyStats(d, rel);
  const rk = buyRiskCalc(d, rel, artist, stations);
  // 立即扣款（计入公司与作品成本，r64 会计入下一份周报）
  d.label.cash -= cost;
  d.label.totalCosts = (d.label.totalCosts ?? 0) + cost;
  rel.totalCost = (rel.totalCost ?? 0) + cost;
  const ur = ensureUsRadio(rel);
  const n = stations.length;
  ur.buyCount = (ur.buyCount ?? 0) + n;
  ur.buySpent = (ur.buySpent ?? 0) + cost;
  const caught = rng.chance(rk.riskNow);
  if (caught) {
    const fine = Math.round(cost * RADIO_BUY_FINE_RATE);
    d.label.cash -= fine;
    d.label.totalCosts = (d.label.totalCosts ?? 0) + fine;
    rel.totalCost = (rel.totalCost ?? 0) + fine;
    artist.publicRep = clamp((artist.publicRep ?? 55) - 10, 0, 100);
    artist.fandomRep = clamp((artist.fandomRep ?? 55) - 6, 0, 100);
    artist.buzz = clamp((artist.buzz ?? 25) - 5, 0, 100);
    bumpRadioRep(artist, -15);
    const banWeeks = n >= 10 ? 14 : n >= 5 ? 12 : 10;
    artist.radioBanWeeks = Math.max(artist.radioBanWeeks ?? 0, banWeeks);
    artist.radioBanReason = '买播丑闻';
    rel.heat = clamp(rel.heat - 8, 0, 100);
    rel.radioMomentum = clamp(rel.radioMomentum * 0.55, 0, 1.25);
    d.label.fame = clamp((d.label.fame ?? 50) - 2, 0, 100);
    for (const st of universe) {
      const p = ur.stations[st.id];
      if (!p) continue;
      if (p.status === 2 || p.status === 3) { p.status = 4; p.lastOutcome = 'dropped'; p.lastOutcomeWeek = abs; }
      delete p.promoBoost;
    }
    ur.buyHeat = clamp((ur.buyHeat ?? 0) + 15, 0, 100);
    ur.buyScandalAbsWeek = abs;
    const text = `《${rel.title}》刚砸下 $${cost.toLocaleString()} 买通 ${n} 家电台 4 周 Power，就被调查记者与监管顺藤摸瓜曝光！公司再遭 $${fine.toLocaleString()} 罚款，${artist.name} 公众口碑 -10 / 粉圈口碑 -6 / 电台口碑 -15，并被主要电台集团封杀 ${banWeeks} 周、在播台全部撤播。参考 2005 Spitzer 调查与 2025 FCC 买播执法 advisory：买播属违法，花费越大越容易反噬。`;
    pushRadioNews(d, `💸 买播丑闻曝光！${artist.name}《${rel.title}》遭电台封杀`, 'bad', text, '💸');
    return { ok: true, caught: true, cost, fine, riskNow: rk.riskNow, stationCount: n, stationIds: available, message: `💸 买播被媒体/监管曝光：花费 $${cost.toLocaleString()} 打水漂、追加罚款 $${fine.toLocaleString()}；公众 -10 / 粉圈 -6 / 电台口碑 -15、封杀 ${banWeeks} 周，所有在播台撤播。` };
  }
  // 未即时曝光：仍会破坏口碑（圈内风声/粉丝质疑买榜），并强制 4 周 Power
  artist.publicRep = clamp((artist.publicRep ?? 55) - clamp(0.3 + 0.06 * n, 0, 1.2), 0, 100);
  artist.fandomRep = clamp((artist.fandomRep ?? 55) - clamp(0.7 + 0.12 * n, 0, 2.2), 0, 100);
  bumpRadioRep(artist, -clamp(1.2 + 0.2 * n, 0, 4.5));
  rel.radioMomentum = clamp(rel.radioMomentum + 0.09 + 0.01 * n, 0, 1.25);
  rel.heat = clamp(rel.heat + 3 + n * 0.4, 0, 100);
  for (const st of stations) {
    let p = ur.stations[st.id];
    if (!p) { p = blankStationPerf(); ur.stations[st.id] = p; }
    if (!Number.isFinite(p.visits)) p.visits = 0;
    if (!Number.isFinite(p.weeksOn)) p.weeksOn = 0;
    if (!Number.isFinite(p.peakSpins)) p.peakSpins = 0;
    p.status = 3;
    p.boughtUntilAbs = Math.max(p.boughtUntilAbs ?? 0, abs + RADIO_BUY_WEEKS - 1);
    p.boughtAtAbs = abs;
    p.firstAddAbsWeek = p.firstAddAbsWeek ?? abs;
    p.lastOutcome = 'heavy';
    p.lastOutcomeWeek = abs;
    // 买播强制 Power：若此前已转 Recurrent（低频轮换），买播期重新拉回 Power，4 周后再按正常规则衰减
    if (p.recurrent) { p.recurrent = false; delete p.recurrentAbsWeek; p.downWeeks = 0; }
    p.spinTier = 'power';
  }
  ur.buyHeat = clamp((ur.buyHeat ?? 0) + rk.heatAdd, 0, 100);
  const weakNote = stats.score < 58 ? '歌本身口碑一般，买播更显突兀。' : '';
  pushRadioNews(d, `💸 ${artist.name}《${rel.title}》现金买通 ${n} 家电台 4 周 Power`, 'info',
    `灰色交易悄悄生效：${n} 家电台（${stations.slice(0, 3).map((x) => x.brand).join('、')}${n > 3 ? ' 等' : ''}）收钱后把《${rel.title}》直接塞进 Power 轮播 4 周，花费 $${cost.toLocaleString()}。即时被查概率 ${Math.round(rk.riskNow * 100)}%，当前调查热度 ${ur.buyHeat.toFixed(0)}/100——即使没被查，圈内也已传出“买榜”风声：公众口碑 / 粉圈口碑 / 电台口碑小幅下滑。${weakNote}`,
    '💸');
  return {
    ok: true, caught: false, cost, riskNow: rk.riskNow, stationCount: n, stationIds: available,
    message: `💸 已现金买通 ${n} 家电台 4 周 Power：花费 $${cost.toLocaleString()}；即时被查 ${Math.round(rk.riskNow * 100)}%、每周泄露风险约 ${Math.round(rk.leakPerWeek * 100)}%；口碑已小幅受损（圈内“买榜”风声），曝光即巨罚封杀。`,
  };
}

export function buyRadioPackage(d: GameState, rng: Rng, releaseId: string, pkgId: RadioBuyPackage): RadioBuyResult {
  const rel = d.releases.find((r) => r.id === releaseId);
  if (!rel) return { ok: false, error: '找不到作品' };
  const q = radioBuyQuote(d, rel, pkgId);
  if (q.blocked) return { ok: false, error: q.blocked };
  const res = buyRadioStations(d, rng, releaseId, q.stations.map((s) => s.id));
  return { ...res, riskNow: q.riskNow };
}

/* ------------------------------- 每周推演：拍台行程 + 逐台表现 ------------------------------- */

export interface UsRadioWeekCtx { absWeek: number; year: number; week: number; airplay: number; report?: FinanceReport; calloutScore?: number; quality?: number; hook?: number; }
export interface UsRadioWeekResult {
  log: UsRadioWeekLog;
  manualTrip?: UsRadioTrip;
  momentumBoost: number;
  fermentNews?: { title: string; text: string; tone: 'good' | 'info' | 'bad' };
  buyScandal?: { title: string; text: string; tone: 'bad' };
}

function tierSpinMul(tier: RadioStationTier): number {
  return tier === 'flagship' ? 1.3 : tier === 'major' ? 1.1 : tier === 'regional' ? 0.9 : tier === 'college' ? 0.75 : 0.75;
}

function tierVisitPref(pkgId: RadioVisitTier | null, tier: RadioStationTier): number {
  if (pkgId === 'regional') return tier === 'regional' ? 22 : tier === 'college' ? 20 : tier === 'niche' ? 10 : tier === 'major' ? 0 : -18;
  if (pkgId === 'major') return tier === 'major' ? 22 : tier === 'flagship' ? 14 : tier === 'regional' ? 8 : tier === 'college' ? -4 : -8;
  return tier === 'flagship' ? 24 : tier === 'major' ? 18 : tier === 'regional' ? 4 : -6; // national
}

/**
 * 每周单曲结算调用（在 metrics/heat 算完、周计数器递减之后）：
 * - 仅消费已付费预约的本周拍台套餐，产出 trips 行程与逐台结果（无任何免费/自动行程）；
 * - 未拍台的台按 momentum/热度/口味有机加播；momentum 过低或封杀则逐步降温（status 4）；
 * - 所有在播台分配本周播放次数 & 本周听众（逐台听众加总 = 单曲本周 metrics.airplay）；
 * - 拍台提升下周 radioMomentum 并写入 DJ 余温；清理过期预约。
 */
export function processUsRadioWeek(s: GameState, release: Release, artist: Artist, rng: Rng, ctx: UsRadioWeekCtx): UsRadioWeekResult {
  const { absWeek, year, week } = ctx;
  const ur = ensureUsRadio(release);
  const universe = usRadioStationUniverse(s);
  const promo = roleStaff(s, 'promo');
  const banned = (artist.radioBanWeeks ?? 0) > 0;
  const genre = release.genre;
  const weekAirplay = Number.isFinite(ctx.airplay) ? Math.max(0, ctx.airplay) : 0;

  // r71：电台发酵状态 / 发酵计划（每周扣费）/ Callout 四维听众测试
  const fermentPrev = clamp(Number.isFinite(ur.ferment) ? (ur.ferment as number) : 0, 0, 100);
  const planActiveNow = !!ur.fermentPlan && ur.fermentPlan.weeksPaid < ur.fermentPlan.maxWeeks;
  let fermentCostThisWeek = 0;
  if (planActiveNow && ur.fermentPlan && !banned) {
    const fp = ur.fermentPlan;
    const cost = Math.max(0, Number.isFinite(fp.weeklyCost) ? fp.weeklyCost : 0);
    if (cost > 0) {
      fermentCostThisWeek = cost;
      if (ctx.report) {
        ctx.report.promotion += cost; ctx.report.costTotal += cost; ctx.report.divisions.label.costs += cost;
      } else {
        s.label.cash -= cost; s.label.totalCosts = (s.label.totalCosts ?? 0) + cost;
      }
      release.totalCost = (release.totalCost ?? 0) + cost;
    }
    fp.weeksPaid += 1;
    if (fp.weeksPaid >= fp.maxWeeks) ur.fermentPlan = null;
  }
  const fEff = radioFermentEffects(fermentPrev, planActiveNow);
  const calloutReport: RadioCalloutReport | undefined = ctx.quality != null && ctx.hook != null
    ? { ...calloutResearch({ quality: ctx.quality, hook: ctx.hook, weeksSinceRelease: release.weeksSinceRelease, radioMomentum: release.radioMomentum, ferment: fermentPrev }), absWeek, year, week }
    : undefined;
  if (calloutReport) ur.callout = calloutReport;
  const calloutNet = calloutReport?.net ?? null;
  const burnNow = calloutReport?.burn ?? 0;

  const perfOf = (id: string): UsRadioStationPerf => {
    let p = ur.stations[id];
    if (!p) { p = blankStationPerf(); ur.stations[id] = p; }
    if (!Number.isFinite(p.spins)) p.spins = 0;
    if (!Number.isFinite(p.audienceM)) p.audienceM = 0;
    if (!Number.isFinite(p.spinsPrev)) p.spinsPrev = 0;
    if (!Number.isFinite(p.audiencePrev)) p.audiencePrev = 0;
    if (!Number.isFinite(p.weeksOn)) p.weeksOn = 0;
    if (!Number.isFinite(p.visits)) p.visits = 0;
    if (!Number.isFinite(p.peakSpins)) p.peakSpins = 0;
    if (!Number.isFinite(p.downWeeks)) p.downWeeks = 0;
    return p;
  };

  // 新一期开始：记录上周播放/听众作为对比基准，重置本周加播标记
  for (const st of universe) {
    const p = perfOf(st.id);
    p.spinsPrev = p.spins ?? 0;
    p.audiencePrev = p.audienceM ?? 0;
    p.addsWeek = false;
  }
  // 已退出当前年代电台池的旧格式台（例如 1962 年后的大乐队电台）：停播清零，避免残留「在播」状态
  const universeIds = new Set(universe.map((st) => st.id));
  for (const id of Object.keys(ur.stations)) {
    if (universeIds.has(id)) continue;
    const p = ur.stations[id];
    if (!p) continue;
    p.spinsPrev = p.spins ?? 0;
    p.audiencePrev = p.audienceM ?? 0;
    p.addsWeek = false;
    if (p.status === 2 || p.status === 3) { p.status = 4; p.lastOutcome = 'dropped'; p.lastOutcomeWeek = absWeek; }
    p.spins = 0; p.audienceM = 0; p.share = 0; delete p.promoBoost;
  }

  // r72：直接买播台维护——4 周强制 Power；买播到期退回普通在播；封杀时不强制
  const boughtActiveIds = new Set<string>();
  for (const st of universe) {
    const p = perfOf(st.id);
    if (p.boughtUntilAbs != null && !Number.isFinite(p.boughtUntilAbs)) { delete p.boughtUntilAbs; delete p.boughtAtAbs; }
    if (p.boughtUntilAbs != null && p.boughtUntilAbs < absWeek) {
      delete p.boughtUntilAbs; delete p.boughtAtAbs;
      if (p.status === 3) p.status = 2;
    }
    if (!banned && p.boughtUntilAbs != null && p.boughtUntilAbs >= absWeek) {
      p.status = 3;
      if (p.recurrent) { p.recurrent = false; delete p.recurrentAbsWeek; p.downWeeks = 0; }
      if (p.firstAddAbsWeek == null) p.firstAddAbsWeek = absWeek;
      boughtActiveIds.add(st.id);
    }
  }

  // r100 增补：同台同艺人只能播一首——周初先处理旧存档/并发冲突（优先级低者让位）
  for (const st of universe) {
    const p = perfOf(st.id);
    if (p.status === 2 || p.status === 3) claimRadioStationForRelease(s, release, st.id, absWeek);
  }

  // 处理本周预约（过期预约原路退款并清除；若艺人被封杀则退款并取消）
  let plan = ur.plan && ur.plan.bookedWeekAbs === absWeek ? ur.plan : null;
  if (ur.plan && ur.plan.bookedWeekAbs !== absWeek) {
    if (ur.plan.bookedWeekAbs < absWeek) { refundRadioPlan(s, release, ur.plan, ctx.report); ur.plan = null; } // r45：漏结算的过期预约不再吞钱
    else plan = null; // 尚未到预约周（正常不会出现未来预约）
  }
  if (plan && banned) {
    // 预约后突发封杀：退回拍台费用并取消预约
    refundRadioPlan(s, release, plan, ctx.report);
    ur.plan = null;
    plan = null;
  }

  const visitedThisWeek = new Set<string>();
  const visitedStationIds: string[] = [];
  const pendingBoostByStation = new Map<string, number>();

  const addTripVisit = (trip: UsRadioTrip, st: ResolvedRadioStation, pkgId: RadioVisitTier | null): void => {
    const perf = perfOf(st.id);
    visitedThisWeek.add(st.id);
    visitedStationIds.push(st.id);
    const fit = stationFit(st, genre);
    const skill = promo?.skill ?? 0;
    const alreadyActive = perf.status === 2 || perf.status === 3;
    let outcome: TripOutcome;
    let note = '';
    if (alreadyActive) {
      const heavyChance = clamp(0.34 + (pkgId === 'national' ? 0.16 : 0) + (fit === 1 ? 0.12 : fit === -1 ? -0.16 : 0) + fEff.upgradeBonus, 0.02, 0.9);
      if (perf.status === 2 && rng.chance(heavyChance)) {
        perf.status = 3; outcome = 'heavy';
        note = '节目总监把本曲升入重点轮播（Power Rotation），全天高频循环';
        pendingBoostByStation.set(st.id, Math.max(pendingBoostByStation.get(st.id) ?? 1, 1.35));
      } else if (rng.chance(clamp(0.55 + skill * 0.03, 0.3, 0.9))) {
        outcome = 'increased';
        note = 'DJ 认可本周拍台互动，节目单播放频次上调';
        pendingBoostByStation.set(st.id, Math.max(pendingBoostByStation.get(st.id) ?? 1, 1.18));
      } else {
        outcome = 'kept';
        note = '维持当前播放档位，约定下周继续观察';
        pendingBoostByStation.set(st.id, Math.max(pendingBoostByStation.get(st.id) ?? 1, 1.04));
      }
    } else {
      const base = pkgId === 'regional' ? 0.36 : pkgId === 'major' ? 0.52 : pkgId === 'national' ? 0.66 : 0.4;
      const fitBonus = fit === 1 ? 0.20 : fit === -1 ? -0.24 : 0.02;
      const callout = ctx.calloutScore;
      const visitWindow = release.weeksSinceRelease <= 8 ? 1.08 : release.weeksSinceRelease <= 20 ? 0.96 : 0.82;
      const chance = clamp(
        (base + fitBonus + (artist.fame / 100) * 0.12 + release.radioMomentum * 0.18 + skill * 0.022
          + (st.owned ? 0.16 : 0) + (release.campaign.levels.radio ?? 0) * 0.02 + (perf.status === 4 ? 0.10 : 0)
          + (radioRepOf(artist) - 50) * 0.0032
          + (callout != null ? (callout - 60) * 0.0012 : 0)
          + fEff.upgradeBonus) * visitWindow * (planActiveNow ? 1.08 : 1),
        0.03, 0.96,
      );
      if (rng.chance(chance)) {
        // r100 增补：同台同艺人只能播一首——若该台已被同艺人更高优先级单曲占据则不能加播；若本作更新则替换旧作
        const claim = claimRadioStationForRelease(s, release, st.id, absWeek);
        if (!claim.allowed) {
          perf.status = 1;
          outcome = 'no_add';
          note = `同台同艺人只能播一首：该台正在播 ${claim.blockedBy ? `同艺人更优先的单曲《${claim.blockedBy.title}》` : '同艺人的另一首单曲'}，节目总监暂不加播本曲`;
        } else {
          perf.status = 2;
          perf.firstAddAbsWeek = perf.firstAddAbsWeek ?? absWeek;
          perf.addsWeek = true;
          outcome = 'added';
          note = (st.owned ? '自有电台全力配合：本周直接加入播放列表并安排全天推荐' : '节目总监当场答应加入本周播放列表（Add）')
            + (claim.replaced.length ? `（同台同艺人限播一首：替换下旧单曲《${claim.replaced[0].title}》）` : '');
          pendingBoostByStation.set(st.id, Math.max(pendingBoostByStation.get(st.id) ?? 1, 1.25));
        }
      } else {
        perf.status = 1;
        outcome = 'no_add';
        note = '与 DJ / 节目总监会面并投递宣传碟，暂未加播（约定下周再跟进）';
      }
    }
    perf.visits = (perf.visits ?? 0) + 1;
    perf.lastVisitAbsWeek = absWeek;
    if (outcome === 'added' || outcome === 'heavy' || outcome === 'increased' || outcome === 'kept') {
      perf.lastOutcome = outcome;
      perf.lastOutcomeWeek = absWeek;
    }
    trip.items.push({
      stationId: st.id, stationName: stationDisplayName(st), city: st.city, format: st.format, tier: st.tier, owned: st.owned,
      outcome, note,
    });
  };

  const runTrip = (label: string, cost: number, visitsTarget: number, pkgId: RadioVisitTier | null): UsRadioTrip | null => {
    if (visitsTarget <= 0) return null;
    const scored = universe
      .filter((st) => !visitedThisWeek.has(st.id))
      .map((st) => {
        const p = perfOf(st.id);
        const fit = stationFit(st, genre);
        let score = fit === 1 ? 50 : fit === 0 ? 10 : -36;
        score += tierVisitPref(pkgId, st.tier);
        if (p.status === 0) score += 14; else if (p.status === 4) score += 18; else if (p.status === 1) score += 4; else score -= 24;
        if (st.owned) score += 8;
        score += rng.range(0, 9);
        return { st, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, visitsTarget);
    const trip: UsRadioTrip = {
      id: `rt${s.seq++}`, source: 'manual', label, planId: pkgId ?? undefined, cost, visitsTarget, visitsDone: 0, adds: 0, items: [],
    };
    for (const { st } of scored) {
      addTripVisit(trip, st, pkgId);
      trip.visitsDone += 1;
      if (trip.items.length && trip.items[trip.items.length - 1].outcome === 'added') trip.adds += 1;
    }
    return trip.visitsDone > 0 ? trip : null;
  };

  // 1) 仅已付费预约的手动拍台套餐会产出拍台行程（r43：没有免费/自动行程；未预约时本周不派台）
  let manualTrip: UsRadioTrip | null = null;
  if (plan) {
    const pkg = RADIO_VISIT_PACKAGE_MAP[plan.tier];
    manualTrip = runTrip(`${plan.icon ?? pkg.icon} ${plan.label}`, plan.cost, plan.visitsTarget, plan.tier);
  }

  // 2) 有机加播（不是派台）：未拍台/未加播的电台也会根据 momentum、热度、口碑与口味主动发现好歌
  let organicAdds = 0;
  if (!banned) {
    for (const st of universe) {
      if (visitedThisWeek.has(st.id)) continue;
      const p = perfOf(st.id);
      if (p.status === 2 || p.status === 3) continue;
      const fit = stationFit(st, genre);
      const callout = ctx.calloutScore;
      const ageW = release.weeksSinceRelease;
      // r71：加播有明显窗口——发行首 2 周与打单期（Add Date / Impact Week）最易被电台主动发现，老歌自然加播概率衰减
      const addWindow = ageW <= 2 ? 1.15 : ageW <= 6 ? 1.0 : ageW <= 12 ? 0.7 : ageW <= 20 ? 0.45 : ageW <= 34 ? 0.25 : 0.12;
      const streamFermentBonus = clamp((release.discovery?.ferment ?? 0) / 100, 0, 1) * 0.02;
      let chance = (fit === 1 ? 0.085 : fit === 0 ? 0.02 : 0)
        + release.radioMomentum * 0.08 + (release.heat / 100) * 0.035
        + (release.djSupportWeeks ?? 0) * 0.025 + (st.owned ? 0.10 : 0)
        + ((release.viralBoost?.weeksLeft ?? 0) > 0 ? 0.03 : 0)
        + (release.campaign.levels.radio ?? 0) * 0.008
        + (radioRepOf(artist) - 50) * 0.0012
        + (callout != null ? (callout - 58) * 0.0011 : 0)
        + clamp((artist.buzz ?? 25) - 30, 0, 70) * 0.0006;
      if (p.status === 1) chance *= 1.15; else if (p.status === 4) chance *= 0.7;
      // r71：电台发酵（+0–85% 加播概率）/ 发酵计划持续打点（×1.28）/ 流媒体发酵反哺（+0–2pp）
      chance = clamp(chance * addWindow * fEff.addMult * (planActiveNow ? 1.28 : 1) + streamFermentBonus, 0, 0.65);
      if (rng.chance(chance)) {
        // r100 增补：同台同艺人只能播一首——被更高优先级同艺人作品占据的台不能有机加播
        const claim = claimRadioStationForRelease(s, release, st.id, absWeek);
        if (!claim.allowed) continue;
        p.status = 2;
        p.firstAddAbsWeek = p.firstAddAbsWeek ?? absWeek;
        p.addsWeek = true;
        p.lastOutcome = 'organic';
        p.lastOutcomeWeek = absWeek;
        pendingBoostByStation.set(st.id, Math.max(pendingBoostByStation.get(st.id) ?? 1, 1.10));
        organicAdds++;
      }
    }
  }

  // 4) 降温/掉落：封杀立即停播；momentum 崩塌 / Callout 差评 / Burn 过高（听腻）时重点轮播降档、加播台转入已降温
  // r71：Callout Burn（听腻）与样本周数参与降档；Recurrent 台仅在 momentum 极低或 Callout 崩盘时停播
  const callout66 = ctx.calloutScore;
  let organicDrops = 0;
  for (const st of universe) {
    const p = perfOf(st.id);
    if (boughtActiveIds.has(st.id)) continue; // r72：买播期内强制 Power，不参与降温/Recurrent 判定
    if (p.addsWeek || visitedThisWeek.has(st.id)) continue;
    if (p.status === 3 && !banned && !p.recurrent && (release.radioMomentum < 0.18 || (callout66 != null && callout66 < 48) || burnNow >= 32)) {
      p.status = 2; // 重点轮播降档为普通加播（不算掉榜）
    }
    if (p.recurrent) {
      if (!banned && (shouldDropRecurrent(release.radioMomentum, callout66 ?? 55) || (release.weeksSinceRelease > 52 && release.radioMomentum < 0.14))) {
        p.status = 4; p.recurrent = false; p.lastOutcome = 'dropped'; p.lastOutcomeWeek = absWeek; organicDrops++;
      }
      continue;
    }
    if ((p.status === 2 || p.status === 3) && !banned && (release.radioMomentum < 0.09 || (callout66 != null && callout66 < 45) || burnNow >= 44) && release.weeksSinceRelease > 3) {
      p.status = 4; p.lastOutcome = 'dropped'; p.lastOutcomeWeek = absWeek; organicDrops++;
    }
  }
  if (banned) {
    for (const st of universe) {
      const p = perfOf(st.id);
      if (p.status === 2 || p.status === 3) { p.status = 4; p.lastOutcome = 'dropped'; p.lastOutcomeWeek = absWeek; organicDrops++; }
    }
  }

  // 5) 保证 airplay>0 时至少有 1 家台在播（避免顶层有听众但逐台全空）
  const hasActive = () => universe.some((st) => { const p = perfOf(st.id); return p.status === 2 || p.status === 3; });
  if (!banned && weekAirplay > 0 && !hasActive() && universe.length > 0) {
    const bestList = [...universe].sort((a, b) => {
      const fa = stationFit(a, genre), fb = stationFit(b, genre);
      return (fb - fa) || (b.owned ? 1 : 0) - (a.owned ? 1 : 0) || (b.tier === 'flagship' ? 1 : 0) - (a.tier === 'flagship' ? 1 : 0) || b.audienceM - a.audienceM;
    });
    for (const best of bestList) {
      // r100 增补：保底至少 1 家在播时同样遵守同台同艺人限播一首（跳过被更高优先级同艺人作品占据的台）
      const claim = claimRadioStationForRelease(s, release, best.id, absWeek);
      if (!claim.allowed) continue;
      const p = perfOf(best.id);
      p.status = 2; p.firstAddAbsWeek = p.firstAddAbsWeek ?? absWeek; p.addsWeek = true;
      p.lastOutcome = 'organic'; p.lastOutcomeWeek = absWeek;
      pendingBoostByStation.set(best.id, Math.max(pendingBoostByStation.get(best.id) ?? 1, 1.08));
      organicAdds++;
      break;
    }
  }

  // 6) 逐台周表现：在播台计算播放次数与听众分配（逐台听众加总 = 单曲本周 listeners）
  const activeStations = universe.map((st) => ({ st, p: perfOf(st.id) })).filter(({ p }) => p.status === 2 || p.status === 3);
  const weights = activeStations.map(({ st, p }) => {
    const fit = stationFit(st, genre);
    const bought = boughtActiveIds.has(st.id);
    const fitMul = bought ? 1.12 : (fit === 1 ? 1.25 : fit === -1 ? 0.5 : 0.9);
    const w = st.audienceM * fitMul * (p.status === 3 ? 1.5 : 1) * (p.recurrent ? 0.42 : 1) * (bought ? 1.18 : 1) * (p.promoBoost ?? 1) * (st.owned ? 1.2 : 1)
      * (0.65 + 0.35 * clamp(release.radioMomentum / 0.9, 0, 1)) * rng.range(0.93, 1.07);
    return Number.isFinite(w) && w > 0 ? w : 0.01;
  });
  const totalW = weights.reduce((t, v) => t + v, 0);
  let activeCount = 0, totalSpins = 0, totalAudience = 0;
  for (let i = 0; i < activeStations.length; i++) {
    const { st, p } = activeStations[i];
    const fit = stationFit(st, genre);
    const boughtActive = boughtActiveIds.has(st.id);
    const fitMul = boughtActive ? 1.08 : (fit === 1 ? 1.25 : fit === -1 ? 0.5 : 0.9);
    const promoBoost = pendingBoostByStation.get(st.id) ?? p.promoBoost ?? 1;
    p.promoBoost = promoBoost;
    const calloutSpin = boughtActive ? 1 : (callout66 != null ? clamp(0.84 + (callout66 - 55) * 0.005, 0.72, 1.12) : 1);
    const burnSpin = boughtActive ? 1 : clamp(1.06 - Math.max(0, burnNow - 18) * 0.009, 0.76, 1.06);
    // r71：按真实旋转档位校准播放次数（Power 约 60–90 次/周，Heavy/Medium/Light 依次递减），不再出现 150+ 次/周
    let spins: number;
    if (p.recurrent) {
      spins = recurrentSpinsFor(st.tier as keyof typeof STATION_MAX_SPINS, rng.range(0, 1));
    } else {
      const rawSpins = Math.round(
        (8 + clamp(artist.fame, 0, 100) * 0.085 + clamp(release.heat, 0, 100) * 0.11 + clamp(release.radioMomentum, 0, 1.25) * 24)
        * tierSpinMul(st.tier) * fitMul * (p.status === 3 ? 1.6 : 1) * (st.owned ? 1.28 : 1) * promoBoost * calloutSpin * burnSpin * fEff.spinMult * rng.range(0.9, 1.1),
      );
      spins = Math.min(rawSpins, stationSpinCap(st.tier as keyof typeof STATION_MAX_SPINS, p.status));
    }
    if (!Number.isFinite(spins) || spins < 1) spins = 1;
    p.spins = spins;
    p.weeksOn = (p.weeksOn ?? 0) + 1;
    p.peakSpins = Math.max(p.peakSpins ?? 0, spins);
    // r71：连续下滑周数（用于 Recurrent 判定：在播 ≥20 周且连续 3 周下滑并跌破峰值 60%）
    if (!p.recurrent) {
      if (p.spinsPrev > 0 && spins < p.spinsPrev) p.downWeeks = (p.downWeeks ?? 0) + 1;
      else p.downWeeks = 0;
    }
    p.spinTier = p.recurrent ? 'recurrent' : spinTierOf(spins);
    const share = totalW > 0 ? weights[i] / totalW : 0;
    p.share = share;
    p.audienceM = weekAirplay * share;
    // 口碑/热度够强时，口味对口的在播台自然升级为重点轮播（电台发酵提高升档机会）
    if (p.status === 2 && !p.recurrent && !boughtActive && fit === 1 && !banned && release.radioMomentum >= 0.5 && spins >= 58 && rng.chance(clamp(0.16 + fEff.upgradeBonus, 0.05, 0.5))) {
      p.status = 3;
      if (p.lastOutcomeWeek !== absWeek) { p.lastOutcome = 'heavy'; p.lastOutcomeWeek = absWeek; }
    }
    activeCount++; totalSpins += spins; totalAudience += p.audienceM;
  }
  // r71：在播 ≥20 周 + 连续 3 周下滑 + 跌破峰值 60% → 转 Recurrent 低频轮换（仍计入在播与听众）
  for (const st of universe) {
    const p = perfOf(st.id);
    if (boughtActiveIds.has(st.id)) continue;
    if ((p.status !== 2 && p.status !== 3) || p.recurrent) continue;
    if (shouldMoveToRecurrent(p)) {
      p.recurrent = true; p.recurrentAbsWeek = absWeek; p.downWeeks = 0;
      if (p.status === 3) p.status = 2;
    }
  }
  for (const st of universe) {
    const p = perfOf(st.id);
    if (p.status === 2 || p.status === 3) {
      // 拍台加成逐周衰减；未在播的台不保留加成
      if ((p.promoBoost ?? 1) > 1) {
        const next = 1 + ((p.promoBoost ?? 1) - 1) * 0.5;
        if (next < 1.02) delete p.promoBoost; else p.promoBoost = next;
      } else {
        delete p.promoBoost;
      }
    } else {
      p.spins = 0; p.audienceM = 0; p.share = 0; delete p.promoBoost;
    }
  }

  // 把本周最终播放/听众写回拍台行程条目
  if (manualTrip) {
    for (const item of manualTrip.items) {
      const p = ur.stations[item.stationId];
      if (p) { item.spins = p.spins; item.audienceM = p.audienceM; }
    }
  }

  // 7) 拍台对下周 momentum 与 DJ 余温的奖励（仅来自已付费的套餐预约）
  let momentumBoost = 0;
  if (manualTrip && plan) {
    const pkg = RADIO_VISIT_PACKAGE_MAP[plan.tier];
    momentumBoost += pkg.momentumBoost;
    if (pkg.djSupportWeeks > 0) release.djSupportWeeks = Math.max(release.djSupportWeeks ?? 0, pkg.djSupportWeeks);
  }
  if (!banned && momentumBoost > 0) release.radioMomentum = clamp(release.radioMomentum + momentumBoost, 0, 1.25);

  // r71：电台发酵每周演化（加播 / 在播覆盖 / Callout / momentum / 发酵计划）
  const rf = radioFermentStep({
    prev: fermentPrev, activeStations: activeCount, totalStations: universe.length,
    addsThisWeek: (manualTrip?.adds ?? 0) + organicAdds, momentum: release.radioMomentum,
    calloutNet: calloutNet ?? undefined, planActive: planActiveNow, weeksSinceRelease: release.weeksSinceRelease, banned,
  });
  ur.ferment = rf.value;
  ur.fermentPeak = Math.max(ur.fermentPeak ?? 0, rf.value);
  let fermentNews: UsRadioWeekResult['fermentNews'];
  if (rf.matured && (ur.fermentMilestone ?? 0) < FERMENT_MATURE_THRESHOLD) {
    ur.fermentMilestone = FERMENT_MATURE_THRESHOLD;
    fermentNews = {
      title: `🔥 ${artist.name}《${release.title}》电台发酵破圈（发酵值 ${rf.value.toFixed(0)}）`,
      text: `《${release.title}》靠连续加播与正 Callout 持续发酵（${rf.level.icon} ${rf.level.label}）：${rf.factors.slice(0, 3).join('、')}。节目总监更愿意主动加播与升级重点轮播，长线势头成形。`,
      tone: 'good',
    };
  }

  // r72：买播调查——每周泄露曝光判定；曝光则重罚、口碑崩盘、电台封杀并撤播
  let buyScandal: UsRadioWeekResult['buyScandal'];
  {
    const heat = clamp(ur.buyHeat ?? 0, 0, 100);
    const anyBoughtActive = boughtActiveIds.size > 0;
    if (heat > 0 && !banned) {
      const leakChance = clamp((heat / 100) * 0.22 + (anyBoughtActive ? 0.03 : 0), 0.01, 0.55);
      if (rng.chance(leakChance)) {
        const spent = ur.buySpent ?? 0;
        const fine = Math.round(spent * RADIO_BUY_LEAK_FINE_RATE);
        if (fine > 0) {
          if (ctx.report) { ctx.report.otherCosts += fine; ctx.report.costTotal += fine; ctx.report.divisions.label.costs += fine; }
          else { s.label.cash -= fine; s.label.totalCosts = (s.label.totalCosts ?? 0) + fine; }
          release.totalCost = (release.totalCost ?? 0) + fine;
        }
        for (const st of universe) {
          const p = perfOf(st.id);
          if (p.boughtUntilAbs != null || boughtActiveIds.has(st.id)) {
            delete p.boughtUntilAbs; delete p.boughtAtAbs;
            if (p.status === 2 || p.status === 3) { p.status = 4; p.lastOutcome = 'dropped'; p.lastOutcomeWeek = absWeek; }
            delete p.promoBoost;
          }
        }
        artist.publicRep = clamp((artist.publicRep ?? 55) - 8, 0, 100);
        artist.fandomRep = clamp((artist.fandomRep ?? 55) - 5, 0, 100);
        artist.buzz = clamp((artist.buzz ?? 25) - 4, 0, 100);
        bumpRadioRep(artist, -10);
        artist.radioBanWeeks = Math.max(artist.radioBanWeeks ?? 0, 8);
        artist.radioBanReason = '买播丑闻';
        release.heat = clamp(release.heat - 6, 0, 100);
        release.radioMomentum = clamp(release.radioMomentum * 0.65, 0, 1.25);
        ur.buyHeat = 0;
        ur.buyScandalAbsWeek = absWeek;
        buyScandal = {
          title: `💸 买播黑幕被揭发：${artist.name}《${release.title}》遭电台与媒体联合封杀`,
          text: `调查报道与监管介入坐实《${release.title}》现金买播（累计买播花费 $${Math.round(spent).toLocaleString()}）：公司再被罚 $${fine.toLocaleString()}，公众口碑 -8 / 粉圈口碑 -5 / 电台口碑 -10，${artist.name} 被主要电台集团封杀 8 周，所有买播台立即撤播。花费巨大还坏口碑——这就是买播的代价。`,
          tone: 'bad',
        };
      } else {
        const nextHeat = Math.round(heat * (anyBoughtActive ? 0.93 : 0.8) * 10) / 10;
        ur.buyHeat = nextHeat < 0.8 ? 0 : nextHeat;
      }
    }
  }

  // 8) 记录本周日志 & 历史汇总（仅保留最近 16 周）；行程必定来自已付费预约（cost>0）
  const trips: UsRadioTrip[] = [];
  if (manualTrip) trips.push(manualTrip);
  const log: UsRadioWeekLog = {
    absWeek, year, week, trips, organicAdds, organicDrops,
    visits: manualTrip?.visitsDone ?? 0,
    adds: (manualTrip?.adds ?? 0) + organicAdds,
    spins: totalSpins, audienceM: totalAudience, activeStations: activeCount, totalStations: universe.length,
    momentumBoost: momentumBoost > 0 ? momentumBoost : undefined,
    planLabel: plan?.label, cost: plan?.cost ?? 0,
    ferment: rf.value, fermentCost: fermentCostThisWeek || undefined, calloutNet: calloutNet ?? undefined,
  };
  ur.currentWeek = log;
  ur.history = [...(ur.history ?? []), {
    absWeek, year, week, visits: log.visits, adds: log.adds, organicAdds, spins: totalSpins, audienceM: totalAudience,
    activeStations: activeCount, cost: log.cost ?? 0, planLabel: log.planLabel,
    ferment: rf.value, fermentCost: fermentCostThisWeek, calloutNet: calloutNet ?? undefined,
  }].slice(-16);
  ur.totalVisits = (ur.totalVisits ?? 0) + log.visits;
  ur.totalAdds = (ur.totalAdds ?? 0) + log.adds;
  ur.lastProcessedAbs = absWeek;
  // r44：已付费拍台结算后保持活跃 4 周（结算周 + 后续 3 周跟进），让下周 momentum 加成、DJ 余温与新增播台真正兑现为后续数周电台表现；老歌重拍也会被重新激活
  if (manualTrip && plan && plan.cost > 0) ur.promotedUntilAbs = Math.max(ur.promotedUntilAbs ?? 0, absWeek + 3);
  if (plan) ur.plan = null;
  return { log, manualTrip: manualTrip ?? undefined, momentumBoost, fermentNews, buyScandal };
}

/** r45/r100：清理无法结算的孤儿拍台预约（艺人已离队且母带不归公司、曲库已售、或发行已超过 2 年打单窗口）并原路退款；在 advanceWeek 开始时调用。
 *  注意：离队但母带仍归公司且发行在 2 年内的旧作仍可正常打单，不再被「艺人离队」一刀切取消电台计划。 */
export function refundOrphanRadioPlans(s: GameState, report?: FinanceReport): number {
  let count = 0;
  for (const r of s.releases) {
    const promoBlk = releasePromoBlocker(s, r);
    if (r.usRadio?.plan && promoBlk) {
      refundRadioPlan(s, r, r.usRadio.plan, report);
      r.usRadio!.plan = null;
      if (r.usRadio) r.usRadio.promotedUntilAbs = 0;
      count++;
    }
    // r71/r100：母带不再可用 / 曲库已售 / 超过 2 年目录期 → 停止电台发酵计划扣费
    if (r.usRadio?.fermentPlan && promoBlk) r.usRadio.fermentPlan = null;
    // r72/r100：同样情况下清除残留的买播状态与调查热度（不再有在播台可撤，也不再发酵丑闻）
    if (r.usRadio && promoBlk) {
      if (r.usRadio.buyHeat) r.usRadio.buyHeat = 0;
      for (const p of Object.values(r.usRadio.stations ?? {})) {
        if (p.boughtUntilAbs != null) { delete p.boughtUntilAbs; delete p.boughtAtAbs; }
      }
    }
  }
  // r100 增补：全量对账同台同艺人只能播一首（旧存档里若同一台有多首同艺人歌在播，只保留优先级最高的一首）
  count += reconcileRadioStationExclusivity(s);
  return count;
}

/** UI 用：单个电台的本周表现（无数据时返回空白默认值） */
export function stationPerfOf(rel: Release, stationId: string): UsRadioStationPerf {
  return rel.usRadio?.stations?.[stationId] ?? blankStationPerf();
}

/** UI 用：统计当前活跃（已加播/重点轮播）的电台数。r45：可传当年可用电台 ID 集合，避免把早已退出年代池的旧格式台残留状态算进「在播」 */
export function activeRadioStationCount(rel: Release, onlyStationIds?: ReadonlySet<string>): number {
  const stations = rel.usRadio?.stations;
  if (!stations) return 0;
  let n = 0;
  for (const [id, p] of Object.entries(stations)) {
    if (!p || (p.status !== 2 && p.status !== 3)) continue;
    if (onlyStationIds && !onlyStationIds.has(id)) continue;
    n++;
  }
  return n;
}
