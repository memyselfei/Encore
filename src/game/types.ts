/* 金曲年代 ENCORE — 核心类型定义 */
import type { LocalSceneState } from './localscene';
import type { IdolShowStore } from './companyplus';
import type { MarketPlayStore } from './marketplays';
import type { ReleaseUsRadio } from './radiopromo';
import type { CriticsPoll, LocalBlurb } from './revieweco';

export type GenreId =
  | 'pop' | 'rock' | 'soul' | 'country' | 'folk' | 'jazz' | 'disco' | 'funk'
  | 'punk' | 'metal' | 'hiphop' | 'rnb' | 'edm' | 'synthpop' | 'grunge' | 'reggae' | 'latin'
  | 'blues' | 'gospel' | 'classical' | 'swing' | 'rockabilly' | 'altrock' | 'indie' | 'emo'
  | 'bluegrass' | 'americana' | 'smoothjazz' | 'house' | 'kpop' | 'jpop' | 'reggaeton' | 'citypop' | 'trap'
  // r1022：流派细化（子流派）
  | 'dancepop' | 'teenpop' | 'electropop' | 'poprock' | 'adultpop' | 'altpop'
  | 'classicrock' | 'hardrock' | 'glammetal' | 'poppunk' | 'postgrunge'
  | 'contemporaryrnb' | 'newjackswing' | 'neosoul' | 'altrnb'
  | 'boombap' | 'gangstarap' | 'crunk' | 'drill' | 'poprap'
  | 'classiccountry' | 'neotraditional' | 'brocountry' | 'outlawcountry' | 'countrypop'
  | 'latinpop' | 'eurodance' | 'trance' | 'dubstep' | 'tropicalhouse';

export type ChannelId =
  | 'radio' | 'press' | 'tv' | 'tvad' | 'mv' | 'tour' | 'billboard'
  | 'social' | 'creator' | 'playlist' | 'tiktok';

export type SpecialId =
  | 'tv_showcase' | 'discount' | 'payola' | 'dj_dinner' | 'radio_deal' | 'remix'
  | 'parody_collab' | 'stream_boost' | 'feat_remix' | 'tiktok_challenge' | 'streaming_buy'
  | 'itunes_takeover' | 'bundle_push' | 'ticket_bundle' | 'fan_mobilization' | 'pr_stunt';

export type EditionType = 'deluxe' | 'live' | 'anniversary' | 'repackage';

export type CompilationKind = 'greatest' | 'label' | 'remix';

export interface CompilationInfo {
  kind: CompilationKind;
  artistIds: string[];
  artistNames: string[];
  trackTitles: string[];
  avgQuality: number;
  avgHook: number;
  hitCount: number; // 收录曲目中曾进 Top 40 的数量
}

/* ------------------------------- 电台市场 ------------------------------- */

export interface RadioOffer {
  id: string;
  name: string;
  tier: 0 | 1 | 2;
  tierName: string;
  price: number;
  weeklyAdIncome: number;
  desc: string;
  dial: string;
  format?: string; // 电台分类 / 类型（Top 40 / 乡村 / Urban / 经典摇滚…）
  formatDesc?: string;
  likes?: string[]; // 喜欢的曲风（GenreId 列表）
  dislikes?: string[]; // 不喜欢的曲风
}

export interface OwnedRadioGroup {
  id: string;
  name: string;
  tier: 0 | 1 | 2;
  tierName: string;
  price: number;
  acquiredAbsWeek: number;
  weeklyAdIncome: number;
  format?: string;
  formatDesc?: string;
  likes?: string[];
  dislikes?: string[];
}

export type FormatId =
  | 'rpm78' | 'vinyl45' | 'cassingle' | 'cdsingle' | 'vinylSingle'
  | 'digitalSingle' | 'vinylLP' | 'cassetteAlbum' | 'cdAlbum' | 'cdvd' | 'digitalAlbum';

export type Difficulty = 'easy' | 'normal' | 'hard' | 'sandbox';

export type RoleId = 'manager' | 'head' | 'booking' | 'live' | 'promo' | 'production' | 'release' | 'finance' | 'ar' | 'supply';
export type DivisionId = 'management' | 'label' | 'corporate';

/* ------------------------------- 经纪业务 ------------------------------- */

export type BookingType = '商演' | '代言' | '综艺' | '跨界' | '直播' | '巡演' | '电台节目' | '合唱';

export interface BookingOffer {
  id: string;
  artistId: string;
  type: BookingType;
  icon: string;
  title: string;
  desc: string;
  weeklyFee: number;     // 每周报酬（签约后按周入账）
  durationWeeks: number; // 持续周数
  energyPerWeek: number; // 每周体力消耗
  stressPerWeek: number; // 每周压力增加
  famePerWeek: number;   // 每周知名度提升
  fansPctPerWeek: number; // 每周粉丝增长（比例）
  expiresAbsWeek: number; // 过期周
  createdAbsWeek: number;
  riskNote?: string;
}

export interface ActiveBooking {
  offerId: string;
  type: BookingType;
  icon: string;
  title: string;
  weeksLeft: number;
  totalWeeks: number;
  weeklyFee: number;
  energyPerWeek: number;
  stressPerWeek: number;
  famePerWeek: number;
  fansPctPerWeek: number;
}

/* ----------------------------- 形象 / 视觉 ----------------------------- */

export interface AvatarLook {
  skin: number;        // index
  face: number;        // 脸型 0-3
  hair: number;        // 发型 0-11
  hairColor: number;   // 发色
  eyes: number;        // 眼睛 0-4
  mouth: number;       // 嘴 0-5
  facialHair: number;  // 胡须 0-5
  glasses: number;     // 眼镜 0-4
  hat: number;         // 帽子 0-6
  outfit: number;      // 服装 0-9
  outfitColor: number; // 服装配色
  accessory: number;   // 配饰 0-6
  bodyType?: number;   // 体型 0-4（偏瘦/匀称/健美/丰腴/魁梧）
  height?: number;     // 身高 0-3（娇小/中等/高挑/超模身材）
  makeup?: number;     // 妆容 0-5（素颜/淡妆/舞台浓妆/烟熏摇滚/复古红唇/金属前卫）
  ageFeel?: number;    // 年龄感 0-3（少年感/青春/成熟/沧桑）
  bg: number;          // 背景 0-9
}

export interface CoverArt {
  palette: number;  // 0-15
  pattern: number;  // 0-11
  font: number;     // 0-3
  shape: number;    // 0-3 装饰变体
  customImage?: string; // 玩家上传的封面图片（压缩后的 dataURL）
}

/* --------------------------------- 艺人 --------------------------------- */

export interface MemberStats {
  vocal: number;    // 唱功
  writing: number;  // 创作
  instrument: number; // 演奏
  stage: number;    // 舞台
  charm: number;    // 魅力
}

export interface ArtistMember {
  id: string;
  name: string;
  role: string;
  look: AvatarLook;
  stats: MemberStats;
  loyalty: number;   // 对团队/公司的忠诚 0-100
  happiness: number; // 在团队中的快乐 0-100
  stress: number;    // 个人压力 0-100
}

/** 艺人身心/公众状态（如精疲力竭、抑郁、药物成瘾、声带受损…） */
export interface ArtistCondition {
  id: string;
  name: string;
  icon: string;
  desc: string;
  severity: 1 | 2 | 3; // 轻 / 中 / 重
  chronic?: boolean;    // 慢性：不治疗不会自行痊愈
  weeks: number;        // 已持续周数
  sinceAbsWeek: number;
  tone: 'bad' | 'good';
  treated?: boolean;    // 正在接受治疗/康复中
}

export interface ArtistPrefs {
  themes: string[]; // 偏好的专辑主题
  explicitOK: boolean; // 是否接受脏标
  artistic: number; // 艺术倾向 0-100：越高越想做“自己”的作品，越反感流水线与过度商业化
  mediaShy: number; // 对综艺/代言/直播等曝光型通告的抗拒 0-100
  openChosen?: boolean; // 大胆尺度（性感写真/造型/表达）：是否已经“想开了”（一次性决定，不会反复横跳）
  openWeek?: number; // 想开的周
  droppedThemes?: string[]; // 已经不再偏好的主题（不再反复加回）
  ideasWeek?: number; // 上次想法变化周
  ideasNote?: string; // 最近一次想法变化说明
}

export interface ReinventionState {
  archetype: string;
  targetGenre: GenreId;
  phase: 'preparing' | 'awaiting_release' | 'success' | 'backlash';
  weeksLeft: number;
  startedAbsWeek: number;
  costPaid: number;
  fanRisk: number;
  baselineReleaseCount: number; // 转型完成时已发行的作品数（用于追踪“转型后的第一张作品”）
  successReleaseId?: string; // 判定转型成功的那张作品
  targetPersona?: string; // 转型企划同步切换的外形人设（转型 = 曲风 + 外形人设）
}

export interface ArtistTraining {
  courseId: string;
  name: string;
  icon: string;
  stat: 'vocal' | 'writing' | 'stage' | 'charm' | 'all';
  weeksLeft: number;
  weeksTotal: number;
  weeklyCost: number;
  startAbsWeek: number;
}

export interface RehabPlan {
  conditionId: string;
  label: string;
  kind: 'rehab' | 'therapy' | 'surgery' | 'vacation' | 'jail';
  weeksLeft: number;
  totalWeeks: number;
  weeklyCost: number;
  desc: string;
}

export interface BonusTrack {
  title: string;
  durationSec: number;
  note?: string;
}

export interface PromoCycle {
  /** 当前打单期（专辑周期 / 单曲周期）。没有硬性倒计时：靠新鲜度经营，可长可短。 */
  projectId: string;
  anchorReleaseId: string; // 专辑发行 id，或独立单曲发行 id
  title: string;
  kind: 'single' | 'album';
  startedAbsWeek: number;
  weeksIn: number;
  freshness: number; // 0-100 周期新鲜度
  singlesReleased: number; // 本周期内已打单曲数（不含先行曲，含后续单曲）
  preSingles: number; // 专辑发行前的先行单曲数
}

export type ArtistAssignment = 'rest' | 'write' | 'rehearse' | 'promo' | 'vacation';
export type ArtistPolicy = 'manual' | 'balanced' | 'hit' | 'recover';

/** r1023：逐艺人分工领域（true = 交给员工 / 子厂牌；false = 老板亲自管） */
export type DelegateDomain = 'schedule' | 'produce' | 'release' | 'pr' | 'fan' | 'tour' | 'merch' | 'booking' | 'renew';
export type ArtistDelegation = Record<DelegateDomain, boolean>;

/** 合约类型：full360 全约(360) / recording 唱片约 / management 经纪约 / distribution 发行授权约 / indentured 卖身契（r94 苛刻长约：全部收入分成 + 永久母带 + 交叉回收） */
export type ContractType = 'full360' | 'recording' | 'management' | 'distribution' | 'indentured';

export interface ArtistContract {
  type: ContractType;
  signedAbsWeek: number;
  startYear: number;
  endAbsWeek: number;
  advance: number;          // 预付金（唱片约/全约/发行约从艺人版税中回收；经纪约无回收）
  royalty: number;          // 艺人录音版税比例（distribution 类型为艺人对唱片收入的分成，55%–72%；management 为 0）
  publishingShare: number;  // 公司享有的词曲版权收益比例 0–0.6
  bookingShare: number;     // 公司享有的经纪/商务收入分成 0–0.5（仅全约与经纪约有效）
  recouped: number;         // 已通过版税抵扣回收的预付金
  totalPaid: number;        // 累计支付给艺人的版税+分成（公司口径）
  totalEarned: number;      // 累计为公司带来的收入
  // r52：合约专辑承诺（旧存档缺省 = 0，不追溯）
  albumsRequired?: number;  // 合约期内应交付的原创录音室专辑张数
  albumsDelivered?: number; // 已交付并计入合约的专辑张数
  albumDeliveryReleaseIds?: string[]; // 已登记计入本合约的专辑发行 ID（幂等防重复计数）
  overdueNotified?: boolean; // 年限已到但专辑未交齐：是否已发过提醒
}

export interface ArtistStats {
  vocal: number;    // 唱功
  writing: number;  // 创作
  stage: number;    // 舞台
  charm: number;    // 魅力
}

/* r77：音乐节生态（Coachella / Glastonbury / Lollapalooza … 年度阵容与竞业半径条款） */
export type FestivalSlot = 'headliner' | 'sub' | 'undercard';
export interface FestivalGigRecord {
  festivalId: string;
  name: string;
  icon: string;
  region: string;
  year: number;
  slot: FestivalSlot;
  fee: number;
  companyRevenue: number;
  cost: number;
  profit: number;
  absWeek: number;
  audience: number;
  buzzGain: number;
  fameGain: number;
}

/**
 * r1021：艺人交给员工代管时留下的一份「员工安排」，供老板过目。
 * 只记录交接那一刻的员工分工与默认打法，之后在艺人档案里随时能看到并由老板点「已过目」。
 */
export interface StaffTakeover {
  absWeek: number;
  year: number;
  week: number;
  source: 'sign' | 'hire' | 'enable' | 'autopilot' | 'migrate';
  /** 交接时在岗的员工分工快照（如：经纪人 · 张三；制作主管 · 李四） */
  assignments: { role: string; roleLabel: string; staffName: string; duty: string }[];
  /** 交接时定下的默认打法 */
  plan: string[];
  seen: boolean;
  seenAbsWeek?: number;
}

export interface Artist {
  id: string;
  name: string;
  kind: 'solo' | 'band';
  age: number;
  members: ArtistMember[];
  look: AvatarLook; // 主形象（成员[0]的快捷引用，便于展示）
  genre: GenreId;
  secondaryGenre?: GenreId;
  affinity: Partial<Record<GenreId, number>>;
  stats: ArtistStats;
  growth: number; // 潜力 0-100
  fame: number;   // 知名度 0-100
  fans: number;   // 核心粉丝数（总盘 = 死忠 + 路人）
  diehardFans: number; // 死忠粉数量（粉丝盘核心，决定首周实销、收藏品购买与巡演转化）
  booking?: ActiveBooking | null; // 进行中的经纪通告
  vocalCondition?: number; // r96：嗓音状况 0–100（旧存档缺省按年龄/压力初始化；倒嗓影响巡演与现场专辑）
  fanClub?: string; // 粉丝团昵称（趣味文本）
  promoCycle?: PromoCycle | null; // 当前打单期
  leftAbsWeek?: number; // 离队周（进入 alumni 后）
  mastersWithCompany?: boolean; // 离队时母带是否仍归公司（创作型艺人可能重录旧作）
  // r100：离开艺人实时状态（每周推进时更新；旧存档由 ensureAlumniLife 惰性初始化）
  leftReason?: 'contract_expired' | 'buyout' | 'waived' | 'fired' | 'retired' | 'other';
  retiredAbsWeek?: number; // 正式隐退周（Farewell 巡演收官或自然退休；隐退后永久不可回签）
  alumniActivity?: 'free_agent' | 'independent' | 'hiatus' | 'signed_rival' | 'retired'; // 当前在做什么
  alumniActivitySince?: number; // 当前状态开始周
  alumniLastUpdateAbsWeek?: number; // 最近一次实时更新周
  alumniRivalLabel?: string; // 已签约的对手厂牌名
  alumniRivalUntil?: number; // 对手厂牌合约到期周
  alumniHotUntilAbsWeek?: number; // 离队期间爆红 / 翻红的热度期截止周
  alumniLastEvent?: 'breakout' | 'flop'; // 离队期间最近一次大起大落（爆红 / 过气）
  alumniLastEventAbsWeek?: number;
  alumniLastEventNote?: string;
  // r74：词曲版权交易（出售公司持有的 publishingShare 份额后不再向公司支付词曲池分成；母带仍归公司）
  publishingSoldAbsWeek?: number;
  publishingSoldValue?: number;
  rerecordedAbsWeek?: number; // 发起“重录旧专辑”的周（重录旧作式反击）
  radioBanWeeks?: number; // 绯闻/丑闻导致电台封杀的剩余周数
  radioBanReason?: string;
  imprintId?: string; // 所属厂牌（imprint）
  acquiredFrom?: string; // r1023：通过并购继承的艺人——原厂牌 / 公司名（名册可筛选、档案可追溯）
  acquiredYear?: number; // r1023：并购转入年份
  careerTitle?: string; // 职业定位（如“摇滚乐队 · 现场王牌”）
  chemistry?: number; // 团队默契 0-100（组合）
  agentId?: string | null; // 负责的经纪人（null = 老板亲自带；老板最多直管 3 组）
  conditions?: ArtistCondition[]; // 当前身心/公众状态
  rehab?: RehabPlan | null; // 正在进行的治疗/休养计划
  training?: ArtistTraining | null; // 正在进行的训练课程
  formerGenres?: GenreId[]; // 曾经的主攻流派（转型前）
  reinvention?: ReinventionState | null; // 正在筹备/评估中的转型企划
  prefs?: ArtistPrefs; // 艺人个人偏好与底线
  manufactured?: number; // 包装依赖度 0-100（靠枪手/制作硬堆人设的露馅风险）
  mediaPenaltyWeeks?: number; // 丑闻后媒体冷遇剩余周数（媒体分 -6）
  publicRep: number; // 公众口碑 0-100
  fandomRep: number; // 粉圈口碑 0-100
  radioRep?: number; // r64：电台口碑（0-100，默认 50；旧存档缺省按 50 处理）——电台 DJ/节目总监/听众测试（callout）对艺人新作的信任度
  buzz: number; // 话题度 0-100（每周衰减）
  fatigue: number; // 公众疲劳度 0-100（高曝光/过度投放会累积，打折首发热度与商业表现）
  statusId?: string; // 乐坛地位（系统动态判定：unknown/promising/small/breakout/superstar/past/icon/legend）
  peakTier?: number; // 历史最高地位档位（用于判定“过气/翻红”）
  regionPop?: Record<string, number>; // 各地区欢迎度 0-100（uk/europe/japan/korea/latam/anz）
  japanBaiqi?: number; // 卖气（日本市场专属，0-100）：决定日本首周爆发、精选热度；发精选会伤卖气
  // r77：音乐节（已登台记录 + 竞业半径条款截止周；旧存档缺省安全）
  festivalGigs?: FestivalGigRecord[];
  festivalRadiusUntilAbsWeek?: number;
  // r80：超级粉丝经济（会员订阅 / 专属内容 / D2C 掉落 / VIP 体验 / 粉丝众筹；旧存档缺省安全）
  superfan?: ArtistSuperfanState;
  gender?: 'm' | 'f'; // 性别：男 / 女（自创艺人可选，随机艺人自动生成）
  trend?: { w: number; f: number; d: number; b: number; fm: number; pr: number; fr: number }[]; // 艺人周走势（粉丝/死忠/话题/知名度/公众口碑/粉圈口碑，最近 52 周）
  persona?: string; // 外形人设（清纯邻家/性感魅惑/酷飒冷艳…）
  prevPersona?: string; // 转型前的人设（Before/After 对比）
  personaChangedAbsWeek?: number; // 上次人设/转型的周
  prevFans?: number; // 上周粉丝数（用于 Era 粉丝增减面板）
  prevDiehard?: number; // 上周死忠数
  prevBuzz?: number; // 上周话题度
  tourId?: string | null; // 当前巡演
  energy: number;  // 体力 0-100
  stress: number;  // 压力 0-100
  happiness: number; // 快乐 0-100
  creativity: number; // 灵感 0-100
  loyalty: number; // 忠诚 0-100
  traits: string[];
  contract: ArtistContract;
  assignment: ArtistAssignment;
  policy: ArtistPolicy;
  autoProduce: boolean; // 是否允许制作主管自动为TA开启新企划（与 delegation.produce 同步，兼容旧存档）
  staffTakeover?: StaffTakeover; // r1021：艺人交给员工代管时留下记录，老板要过目一遍（总览待办 + 艺人档案里可确认）
  delegation?: ArtistDelegation; // r1023：逐艺人分工——哪些事交给员工/厂牌，哪些事老板亲自管；每个艺人独立
  delegationPreset?: 'boss' | 'staff' | 'imprint' | 'custom'; // r1023：分工预设（老板全管 / 团队代管 / 厂牌全权 / 自定义）
  status: 'active';
  joinedYear: number;
  bio: string;
  rehabWeeksLeft?: number;
  cooldowns: Record<string, number>;
  history: ArtistCareer;
}

export interface ArtistCareer {
  weeks: number;
  singlesReleased: number;
  albumsReleased: number;
  no1Singles: number;
  top10Singles: number;
  top10Albums?: number;
  bestSinglePeak: number | null;
  bestAlbumPeak: number | null;
  awards: number;
  totalRevenue: number;
  totalUnits: number;
  grammyNominations?: number;
  toursCompleted?: number;
  totalTourAttendance?: number;
  producedCount?: number; // 担任制作人的企划数（内部艺人履历）
}

export type TourTier = 'club' | 'theater' | 'arena' | 'stadium' | 'residency';
export type TourPricingMode = 'standard' | 'dynamic';
export type TourStatus = 'rehearsal' | 'active' | 'completed' | 'cancelled';

export interface TourWeekLog {
  absWeek: number; year: number; week: number; dates: number; attendance: number; capacityFill: number;
  gross: number; cost: number; companyRevenue: number; companyProfit: number; avgRating: number; cancelled: number;
  venues?: string[];
  // r73：票务写实（可选，旧存档日志缺省按 0）
  avgPrice?: number; allInPrice?: number; dynamicMult?: number;
  fanFees?: number; settlementFee?: number; merchCommission?: number;
  scalperRate?: number; scalperMarkup?: number;
}

/* r76：演唱会直播 / 影院演唱会电影（Livestream & Concert Film） */
export type LivestreamDealType = 'free_stream' | 'ticketed_stream' | 'cinema_film';
export interface LivestreamRecord {
  dealType: LivestreamDealType;
  name: string;
  icon: string;
  absWeek: number;
  year: number;
  showRating: number;
  viewers: number;
  tickets: number;
  grossRevenue: number;
  companyRevenue: number;
  prodCost: number;
  profit: number;
  note?: string;
}

export interface Tour {
  id: string;
  artistId: string;
  name: string;
  tier: TourTier;
  status: TourStatus;
  totalDates: number;
  datesDone: number;
  totalWeeks: number;
  weeksDone: number;
  rehearsalWeeks: number;
  rehearsalLeft: number;
  ticketPrice: number;
  suggestedPrice: number;
  productionLevel: number; // 舞美制作规格 1-10 档
  supportAct: 'none' | 'label' | 'star';
  supportArtistId?: string; // 同厂牌暖场新人
  supportName?: string;
  regions: string[]; // 包含的海外地区（美国本土始终包含）
  venuePlan?: { regionId: string; venue: string; shows: number }[]; // 玩家自选场馆排期（地区 → 现实场馆 → 场次，可同场馆连开多场）
  cities: string[];
  venues?: string[]; // 每场演出的现实场馆（“城市·场馆名”）
  createdAbsWeek: number;
  createdYear: number;
  startAbsWeek: number;
  totalAttendance: number;
  totalCapacity: number;
  totalGross: number;
  totalCost: number;
  companyRevenue: number;
  companyProfit: number;
  ratingSum: number;
  ratingCount: number;
  avgRating: number;
  lastRating: number;
  cancelledShows: number;
  weeklyLog: TourWeekLog[];
  demandBase: number;
  tourMultBase: number;
  fanGainNote?: string;
  vocalMode?: TourVocalMode; // 演出姿态（真唱/半开麦/假唱/划水）
  showsPerWeek?: number; // r99：巡演密度（每周演出场次 1–4，缺省按场馆档位）
  liveRep?: number; // 实时巡演口碑 0-100（逐场 EMA 演化，影响后续场次）
  showLogs?: TourShowLog[]; // 逐场记录（每场评分/上座/口碑变化/新闻事件）
  sponsor?: TourSponsor | null; // 巡演赞助商
  ticketHistory?: { absWeek: number; price: number }[]; // 票价调整记录
  recorded?: boolean; // 是否为本巡演录制现场（可衍生演唱会 DVD）
  purpose?: TourPurpose; // 巡演性质：Era 巡演 / 独立巡演 / 隐退 Farewell 巡演
  recordedShowIndex?: number; // 选定录制的场次序号（0 起，对应 showLogs.dateIndex）
  dvdTier?: number; // 影像制作档位 1-3
  dvdReleased?: boolean; // 是否已衍生发行现场影像作品
  liveAlbumProjectId?: string; // 已从本轮录制场制作的现场专辑企划 id
  rehearsalCostPaid?: number; // 已支付的排练成本（取消巡演时作为违约金基数）
  // r73：票务与现场经济写实（可选；旧存档巡演缺省 ticketingVersion → 按旧规则结算，不追溯扣费）
  ticketingVersion?: number; // 1 = r73 票务规则（粉丝费用 / 结算扣费 / 动态票价 / 防黄牛）
  pricingMode?: TourPricingMode; // standard=固定票面价；dynamic=动态票价（2012+）
  dynamicCap?: number; // 动态票价上限倍数（1.8 / 2.5 / 4）
  fanPresale?: boolean; // 粉丝预售 / 2017+ Verified Fan 实名防黄牛
  faceResale?: boolean; // 官方原价转售（Face Value Exchange，2019+）
  allInPricing?: boolean; // 全包透明价（费用前置；2025+ 美国 FTC 强制）
  ticketFaceGross?: number; // 累计票面票房（含动态溢价、折扣前净额）
  fanFeesTotal?: number; // 粉丝支付的票务服务/设施/手续费合计（不进艺人收入）
  settlementFeesTotal?: number; // 票务平台 / 支付 / 主办与场馆结算扣费
  merchCommissionTotal?: number; // 场馆周边抽成
  dynamicWeeks?: number; // 触发动态溢价（>1.0×）的场次数
  dynamicExtraRevenue?: number; // 动态溢价带来的额外票面收入
  avgDynamicMult?: number; // 累计平均动态倍数
  scalpLeakTickets?: number; // 估算流入二级市场的票数
  scalpMarkupWeighted?: number; // 二级溢价加权累计（用于平均）
  scalpMarkupAvg?: number; // 黄牛二级平均溢价倍数
  backlashFandomLoss?: number; // 票务争议累计粉圈口碑损失
  backlashPublicLoss?: number; // 票务争议累计公众口碑损失
  pricingNewsSent?: boolean; // 是否已发过动态票价争议新闻
  scalpNewsSent?: boolean; // 是否已发过黄牛抢票新闻
  livestream?: LivestreamRecord; // r76：已售出的演唱会直播 / 影院演唱会电影（每轮巡演限一次）
}

export interface MerchLine {
  id: string;
  artistId: string;
  productId: string;
  name: string;
  icon: string;
  price: number;
  unitCost: number;
  stock: number; // r63：语义为「累计总备货量」（含后续补货）；在库/剩余 = max(0, stock - sold)，兼容旧存档
  sold: number;
  soldOut?: boolean; // r63：本周已售罄并结算（暂停消耗 weeksLeft，补货后清除）
  soldOutRewardGiven?: boolean; // r63：售罄粉圈口碑奖励每条产品线只发一次
  weeksTotal: number;
  weeksLeft: number;
  limited: boolean;
  createdAbsWeek: number;
  createdYear: number;
  history: { absWeek: number; year: number; week: number; units: number; revenue: number }[];
  totalRevenue: number;
  totalUnits: number;
}

export type SyncMediaKey = 'film' | 'streaming' | 'tv_network' | 'trailer' | 'national_ad' | 'regional_ad' | 'game_aaa' | 'game_indie' | 'variety' | 'brand_collab' | 'sports';
export type SyncUsage = 'background' | 'featured' | 'theme' | 'trailer' | 'in_game';
export type SyncTerritory = 'us' | 'north_america' | 'worldwide';
export type SyncExclusivity = 'none' | 'category' | 'media';

export interface SyncBackendOption {
  upfront: number;      // 低首付（一次性）
  weeklyRoyalty: number; // 后端表演版税 / 周
  weeks: number;        // 后端分成持续周数（不超过授权期）
}

export interface SyncOffer {
  id: string;
  releaseId: string;
  artistId: string;
  mediaType: '影视剧插曲' | '全国广告' | '电子游戏' | '综艺主题曲' | '品牌联名';
  icon: string;
  title: string;
  desc: string;
  fee: number;
  heatBoost: number;
  buzzBoost: number;
  expiresAbsWeek: number;
  // r85：正式音乐同步授权（Major Sync Brief）可选字段；旧存档 / 旧快速同步邀约缺省时按旧逻辑处理
  mediaKey?: SyncMediaKey;
  clientName?: string;
  usage?: SyncUsage;
  usageLabel?: string;
  territory?: SyncTerritory;
  termWeeks?: number;
  exclusive?: SyncExclusivity;
  exclusiveCategory?: string;
  hero?: boolean;
  reach?: number;
  backendOption?: SyncBackendOption;
  haggleUsed?: boolean;
  originalFee?: number;
}

export interface ActiveSyncLicense {
  id: string;
  offerId: string;
  releaseId: string;
  releaseTitle: string;
  artistId: string;
  artistName: string;
  mediaKey: SyncMediaKey;
  icon: string;
  mediaTypeLabel: string;
  clientName: string;
  title: string;
  usageLabel: string;
  territory: SyncTerritory;
  territoryLabel: string;
  exclusive: SyncExclusivity;
  exclusiveCategory?: string;
  termWeeks: number;
  weeksLeft: number;
  startedAbsWeek: number;
  choice: 'buyout' | 'backend';
  upfrontFee: number;
  weeklyRoyalty: number;
  royaltyWeeksLeft: number;
  royaltyWeeksTotal: number;
  totalRoyaltyPaid: number;
  totalPaid: number;
  heatBoost: number;
  buzzBoost: number;
}

export interface SyncHistoryItem {
  id: string;
  releaseId: string;
  releaseTitle: string;
  artistId: string;
  artistName: string;
  mediaKey: SyncMediaKey;
  mediaTypeLabel: string;
  clientName: string;
  choice: 'buyout' | 'backend';
  upfrontFee: number;
  totalRoyaltyPaid: number;
  totalPaid: number;
  startedYear: number;
  endedYear: number;
  weeks: number;
  endReason: 'completed' | 'sold_catalog';
  exclusive: SyncExclusivity;
}

export interface SyncBusinessState {
  briefs: SyncOffer[];
  licenses: ActiveSyncLicense[];
  history: SyncHistoryItem[];
  totalUpfront: number;
  totalBackend: number;
  nextBriefAbsWeek: number;
  lastBriefAbsWeek: number;
}

/* ----------------------------- r86：流媒体时代粉圈打投作战室 ----------------------------- */

export type FanOpTacticId = 'stream_party' | 'short_video' | 'variants' | 'opinion_ops';
export type FanOpIntensity = 'safe' | 'aggressive' | 'bot';

export interface FanOpsOrg {
  artistId: string;
  orgLevel: number; // 粉丝组织度 / 数据组战力 0–100
  fatigue: number;  // 粉圈疲劳 / 被压榨程度 0–100
  watch: number;    // 平台 / 榜单监控热度 0–100（推高被抓概率，每周自然回落）
  strikes: number;  // 被抓 / 处罚次数
  totalSpent: number;
}

export interface FanOpsCampaign {
  id: string;
  artistId: string;
  artistName: string;
  releaseId?: string;
  releaseTitle?: string;
  tacticId: FanOpTacticId;
  tacticName: string;
  icon: string;
  intensity: FanOpIntensity;
  intensityLabel: string;
  startedAbsWeek: number;
  weeksLeft: number;
  totalWeeks: number;
  spent: number;
  orgAtLaunch: number;
  weeklyStreamMult: number;
  weeklySalesMult: number;
  heatPerWeek: number;
  buzzPerWeek: number;
  famePerWeek: number;
  fandomRepPerWeek: number;
  publicRepPerWeek: number;
  fansPctPerWeek: number;
  orgGainPerWeek: number;
  fatiguePerWeek: number;
  watchPerWeek: number;
  riskBase: number;
  effectLabel: string;
}

export interface FanOpsHistoryItem {
  id: string;
  artistId: string;
  artistName: string;
  releaseId?: string;
  releaseTitle?: string;
  tacticId: FanOpTacticId;
  tacticName: string;
  icon: string;
  intensity: FanOpIntensity;
  intensityLabel: string;
  startedYear: number;
  endedYear: number;
  weeksDone: number;
  spent: number;
  result: 'completed' | 'caught' | 'cancelled' | 'stopped';
  penalty: number;
  summary: string;
}

export interface FanOpsState {
  orgs: Record<string, FanOpsOrg>;
  campaigns: FanOpsCampaign[];
  history: FanOpsHistoryItem[];
  cooldowns: Record<string, number>; // `${artistId}:${tacticId}` → 可再次发起的 absWeek
  totalSpent: number;
}

export interface TourParams {
  artistId: string;
  tier: TourTier;
  totalDates: number;
  ticketPrice: number;
  productionLevel: number; // 舞美制作规格 1-10 档
  supportAct: 'none' | 'label' | 'star';
  supportArtistId?: string;
  rehearsalWeeks: number;
  startDelayWeeks?: number; // 预约：多少周后开始排练/开跑（0=立即）
  regions?: string[]; // 海外巡演地区（region id 列表，可空 = 仅美国）
  venuePlan?: { regionId: string; venue: string; shows: number }[]; // r36：自选场馆排期；每个地区使用当地场馆库，可同一场馆多场
  name?: string;
  vocalMode?: TourVocalMode; // 演出姿态（默认 live）
  showsPerWeek?: number; // r99：巡演密度（每周演出场次 1–4；缺省按场馆档位）
  sponsor?: TourSponsor | null; // 巡演赞助商
  purpose?: TourPurpose; // 巡演性质（默认 era）
  recordedShowIndex?: number; // 预定录制场次
  dvdTier?: number; // 影像制作档位 1-3
  // r73：票务策略（可选；缺省 = 固定票面价、无粉丝预售/原价转售；2025+ 美国全包价自动强制）
  pricingMode?: TourPricingMode;
  dynamicCap?: number;
  fanPresale?: boolean;
  faceResale?: boolean;
  allInPricing?: boolean;
}

export interface ScoutCandidate {
  id: string;
  artist: Artist; // 合同字段仅作为“期望条件”的参考
  tier: string;   // 新人 / 潜力新星 / 地下传奇 / 过气明星 / 选秀红人
  tierDesc: string;
  demands: { advance: number; royalty: number; years: number; albums?: number }; // 以全约(360)为基准的期望；albums 缺省按年限/层级推荐
  expectShares: { publishingShare: number; bookingShare: number }; // 全约下对词曲分成/商务分成的底线期望
  scoutNote: string;
  expiresAbsWeek: number;
  addedAbsWeek: number;
}

/* --------------------------------- 项目 --------------------------------- */

export interface Producer {
  id: string;
  name: string;
  title: string; // 称号，如“旋律大师”
  skill: number; // 1-5
  genres: GenreId[]; // 擅长流派
  feeMult: number; // 基础费用倍率
  bio: string;
}

export type ProjectType = 'single' | 'ep' | 'album';
export type ProjectApproach = 'standard' | 'polish' | 'rush' | 'experimental';

export interface Track {
  id: string;
  title: string;
  trackNo: number;
  quality: number; // 0-100 作品质量
  hook: number;    // 0-100 抓耳度/商业潜力
  durationSec: number;
  note: string;    // 曲目亮点
  singleReleaseId?: string;
  genre?: GenreId;         // 该曲曲风（缺省 = 企划主曲风；一张专辑可以有不同的风格）
  producerId?: string;     // 该曲制作人（缺省 = 企划制作人）
  producerName?: string;
  spark?: string;          // 火花称号（如「乡村×流行 跨流派火花」）
  sparkTier?: number;      // 3 神级 / 2 亮眼 / 1 不错 / 0 平稳 / -1 水土不服
  sparkNote?: string;      // 火花说明
  fromReleaseId?: string;  // 收录自已发行的独立单曲
  addedAbsWeek?: number;   // 加入企划的周（慢慢攒歌）
  filler?: boolean;        // r61：量产 filler（批量外包补录的非主打曲目：默认不能作为单曲发行，会计入 fillerRatio）
  fillerUnlocked?: boolean;       // r62：已通过「翻红」或「回炉重制」扶正，解锁单曲发行资格
  fillerBreakoutAbsWeek?: number; // r62：自然翻红发生的绝对周（Base 社区开帖用）
  fillerReworked?: boolean;       // r62：经由回炉重制（而非自然翻红）解锁
  feat?: { name: string; artistId?: string; bonusQ: number; bonusH: number; fee: number; external?: boolean; collabType?: 'feat' | 'duet' | 'and' }; // 合唱/Feat 嘉宾（feat.=客串 15% / duet=对唱 50% / and=& 联合署名 30%）
  isRemixVersion?: boolean; // 预录 Remix 版（随单曲发行或作为混音专辑素材）
  remixStyle?: string;
  theme?: string; // r49：独立录制的歌曲收进合集专辑时保留自己的主题（取消专辑退回待发行时还原）
  themes?: string[]; // r69：主题可多选（最多 3 个，[0] 为主主题；缺省回退 theme / 企划主题）
  genreMix?: GenreId[]; // r69：流派混搭（最多 3 个，[0] 为主流派；缺省回退 genre / 企划流派）
  fillerGem?: boolean; // r69：量产 filler 中意外产出的好歌（gem；质量/抓耳明显拔高，不计入 fillerRatio）
  aiGenerated?: boolean; // r78：生成式 AI / AI 翻唱单曲曲目标记（发行作品会带 Release.ai 元数据）
}

export interface ProjectNote {
  absWeek: number;
  year: number;
  week: number;
  text: string;
}

/** 艺人曲库中的未采用歌曲：从专辑中移出的歌存到这里，可再收进其他专辑或用于精选集/厂牌合集 */
export interface VaultTrack {
  id: string;
  artistId: string;
  title: string;
  genre: GenreId;
  quality: number;
  hook: number;
  durationSec: number;
  note: string;
  producerId?: string;
  producerName?: string;
  spark?: string;
  sparkTier?: number;
  sparkNote?: string;
  fromProjectId?: string;
  fromProjectTitle?: string;
  addedAbsWeek?: number;
  vaultAbsWeek: number;
  year: number;
  theme?: string; // r48：独立录制的歌曲入曲库时保留主题
  themes?: string[]; // r69：多主题
  genreMix?: GenreId[]; // r69：流派混搭
}

export type DiscountScope = 'release' | 'catalog' | 'merch' | 'd2c' | 'bundle' | 'tour';

/** 制作人 / 词曲署名与分账约定（每企划一份） */
export interface CreditDeal {
  // ② 制作人（先定词曲，再定制作人）
  producerId: string;
  producerName: string;
  producerSource: 'external' | 'internal_artist' | 'self';
  producerPoints: number; // 制作人版税点数（占唱片收入 %，0-8）
  // ① 词曲创作
  writerSource: 'buyout' | 'pool_share';
  writerKind?: 'artist' | 'internal_artist' | 'external_writer'; // 词曲作者身份（旧存档缺省按 writerSource/writerName 推断）
  writerId?: string;        // 词曲作者 id（外援词曲作者 / 公司艺人 / 'artist'）
  writerName: string;
  writerShare: number; // 词曲池（10%）中归词曲作者的比例 0-1
  buyoutFee: number;
  internalArtistId?: string;
  internalArtistName?: string;
  writerSkill?: number;   // 外援词曲作者水平 1-5（影响成品微调与买断价）
  writerMatch?: boolean;  // 词曲作者是否擅长该企划曲风
}

/** 外援词曲作者名录（每局随机生成一批，玩家可在署名分账里挑选合作） */
export interface Songwriter {
  id: string;
  name: string;
  title: string;
  skill: number; // 1-5
  genres: GenreId[];
  feeMult: number;   // 买断/分成费用倍率
  bio: string;
}

export interface Project {
  id: string;
  artistId: string;
  title: string;
  type: ProjectType;
  variant?: 'live' | 'remix'; // 专辑变体：现场专辑 / 混音专辑（type 仍为 album，录制/发行走进阶专辑流程）
  genre: GenreId;
  theme: string;
  themes?: string[]; // r69：主题可多选（最多 3 个，[0] = theme 主主题）
  genreMix?: GenreId[]; // r69：流派混搭（最多 3 个，[0] = genre 主流派）
  cover: CoverArt;
  status: 'recording' | 'finished' | 'released' | 'abandoned';
  createdAbsWeek: number;
  createdYear: number;
  weeksTotal: number;
  weeksLeft: number;
  progress: number; // 0-100
  producerId: string;
  studioTier: number; // 0 独立地下室 1 专业录音棚 2 传奇录音室
  ghostWriter: boolean;
  approach: ProjectApproach;
  explicitPlan?: 'clean' | 'explicit' | 'both'; // 歌词尺度：洁净版 / 脏标版 / 双版本
  cohesion?: number; // 专辑整体性 0-100
  funnel: number;    // 专辑引流蓄水 0-1（由先行曲/后续曲的发行策略与热度累积）
  weeklyCost: number;
  totalCost: number;
  energyDrain: number;
  notes: ProjectNote[];
  trackCount: number;
  tracks: Track[];
  finishedAbsWeek?: number;
  mastered: boolean;
  releaseId?: string; // 专辑发行 id
  preHype: number;    // 先行单曲累积的预热
  autoRelease: boolean; // 是否允许发行主管自动发行
  planSlotId?: string; // r1023：由厂牌年度规划中的哪个发片档期驱动创建（空 = 非规划项目）
  autoStage?: 'presingle' | 'waiting_album' | 'album_out' | 'followup1' | 'followup2' | 'done';
  autoMarkerAbsWeek?: number; // 自动化阶段计时用
  preSinglesReleased: number;
  paused?: boolean;
  tempoLabel: string;
  moodLabel: string;
  eraPlan?: EraPlan; // 回归企划：打单时间表、宣传节点、巡演计划
  credit?: CreditDeal; // 制作人/词曲分账与署名
  sourceTourId?: string;   // 现场专辑：来源巡演 id（必须在演唱会录制场录制）
  recordedShowIndex?: number; // 现场专辑：录制的场次序号
  venue?: string;          // 现场专辑：录制场馆
  remixSourceReleaseIds?: string[]; // 混音专辑：取材的已发行专辑/单曲（只重混旧歌，不写新歌）
  remixSourceKeys?: string[]; // 混音专辑：具体选中的旧作曲目 / 单曲混音版本键（releaseId:trackId 或 releaseId:remix）
  djIds?: string[]; // 混音专辑：合作 DJ（可多选，也可只选一位）
  producerIds?: string[]; // 专辑/EP：合作制作人（可多选；producerId 为主制作人）
  openEnded?: boolean; // 不预设曲目数：录制期间每周录新歌，曲目越多周成本越高，由玩家决定何时完成
  bundledRemix?: Track; // 单曲企划同时录制的 Remix 版
  makeRemix?: boolean; // 单曲企划：同时录制 Remix 版
  collection?: boolean; // r48：曲目合集式专辑/EP——每首歌先在单曲企划里单独录制，再收进这里；不自动录歌、无录制周成本
  plannedMvs?: PlannedMv[]; // 预拍 MV 计划
  ai?: AiProjectInfo; // r78：AI 制作辅助（AI 编曲/混音/母带或生成式共创；旧存档缺省 = 纯人工）
}

/** 回归企划：单曲发行排期（哪一周发哪首、发行节奏与商业策略） */
export interface EraSinglePlan {
  id: string;
  trackId: string;
  targetAbsWeek: number; // 计划发行周
  salesPlan: SalesPlan;
  limited: boolean;
  overseasRegions?: string[]; // 该单曲海外发行地区（缺省由引擎按曲风/曲风口味自动推荐）
  done?: boolean;
  cancelled?: boolean;
  resultNote?: string;
}

/** 回归企划：重点宣传节点（到周自动执行特别企划） */
export interface EraSpecialPlan {
  id: string;
  specialId: SpecialId;
  targetAbsWeek: number;
  target: 'auto' | string; // auto = 当时最热/最新的同企划单曲，否则为单曲 release id
  done?: boolean;
  failed?: boolean;
  resultNote?: string;
}

/** 回归企划：巡演启动节点（到周开启巡演投放） */
export interface EraTourPlan {
  targetAbsWeek: number;
  done?: boolean;
  note?: string;
}

export interface EraPlan {
  albumTargetAbsWeek?: number | null; // 计划专辑发行周（前置：企划需完成）
  albumDone?: boolean;
  albumNote?: string; // 回归企划执行结果短讯（专辑发行日单独记录）
  singles: EraSinglePlan[];
  specials: EraSpecialPlan[];
  tourPlan?: EraTourPlan | null;
}

/* --------------------------------- 发行 --------------------------------- */

export interface ChannelState {
  level: 0 | 1 | 2 | 3; // 0 停 / 1 轻 / 2 中 / 3 重
}

export interface CampaignState {
  auto: boolean; // 是否交由宣传主管自动维护
  levels: Partial<Record<ChannelId, 0 | 1 | 2 | 3>>;
}

export interface ViralBoost {
  weeksLeft: number;
  streamMult: number; // 流媒体倍率
  heatBoost: number;  // 每周额外热度
  label: string;
  revival?: boolean;  // r1018：旧作翻红期——越过「老歌 heat 休眠线」与「在榜 52 周后的榜单年龄衰减」
}

export interface FormatWeek {
  formatId: FormatId;
  units: number;
  revenue: number;
  cost: number;
}

export interface PointsPart {
  key: string;
  label: string;
  metric: number;
  metricLabel: string;
  coefficient: number;
  points: number;
  share: number; // 0-1
}

export interface WeekMetrics {
  // 单曲 & 专辑共用
  units: number;            // 单曲：总销量（实体+数字）；专辑：纯销量（实体+数字）
  physicalUnits: number;
  digitalUnits: number;
  streamsPaid: number;       // 付费订阅主动点播流
  streamsAd: number;         // 免费广告档主动点播流（音频）
  streamsProgrammed: number; // 程序化被动播放流（Pandora 类）
  streamsVideo: number;      // 视频流媒体（YouTube 等）
  streamsTotal: number;      // 全部流媒体原始播放次数
  streamsWeighted: number;   // 按年代权重加权的等效流媒体（用于 SEA 与展示）
  equivalentUnits?: number;  // 等效销量（单曲：纯销量 + 点播音频流/100 或 150；专辑：纯销量含俱乐部 + TEA + SEA；2013/2014 前 = 纯销量）
  overseasEquivalentUnits?: number; // 海外等效销量（各地区等效销量合计；仅展示/累计，不计入美国榜）
  tea?: number;              // 曲目等价专辑
  sea?: number;              // 流媒体等价专辑
  clubUnits?: number;        // 俱乐部渠道销量（已含在 units 内）
  airplay: number;           // 电台听众（百万）
  jukebox?: number;          // 点唱机指数（百万，50-60 年代）
  revenue: number;
  storeCost?: number; // r64：本周被唱片店/数字平台/经销商抽走的渠道分成（收入已扣减，这里仅作展示）
  manufacturingCost: number;
  promoCost: number;
  royaltyCost: number;
  royaltyAccrued?: number; // r81：全成本口径应计版税（艺人全额版税 + 词曲/制作人；不因预付抵扣而消失）
  distributionCost?: number; // r71：发行 / 履约 / 版税代收（实体物流 + 数字分发）
  overheadCost?: number;     // r71：厂牌运营分摊（A&R / 宣发行政 / 法务版权）
  profit: number;
  formats: FormatWeek[];
  points: number;           // 榜单综合点数
  breakdown: PointsPart[];
  chartUnits?: number;      // 专辑用于排名的消费量
  certifiedUnits?: number;  // 本周新增认证折算销量（RIAA 口径）
  ringtoneUnits?: number;   // 彩铃/铃声下载量（2003–2008）
  platforms?: { id: string; name: string; streams: number; revenue: number }[]; // 流媒体平台明细
  overseasUnits?: number;   // 海外销量（仅计入全球总销量与收入，不计入美国榜单/RIAA 认证）
  overseasRevenue?: number;
  regions?: { id: string; name: string; flag: string; units: number; equivalentUnits?: number; streamsTotal?: number; revenue: number; taste: number }[]; // 各地区销量与等效销量/收入拆分
  // weekly metrics 结束
}

export interface ReleaseWeekRecord {
  absWeek: number;
  year: number;
  week: number;
  units: number;
  equivalentUnits?: number; // r100.2：当周等效销量（单曲 = 纯销量 + 点播音频流/100 或 150；专辑 = 纯销量 + TEA + SEA；纯销年代 = units）
  clubUnits?: number; // 当周通过唱片俱乐部渠道走量的张数（已含在 units 与认证/专辑榜销量内）
  streamsTotal: number;
  airplay: number;
  revenue: number;
  profit: number;
  heat: number;
  singlePos?: number | null;
  albumPos?: number | null;
  points?: number;
  // r60：专辑每周销量中来自打单联动的加成（百分比，便于作品页每周明细与历史追踪；旧记录缺省视为 0）
  promoLiftPct?: number;   // 同企划先行曲 / 后续打单曲本周引流加成
  funnelLiftPct?: number;  // 先行曲蓄水 funnel 当周加成
  preHypeLiftPct?: number; // 先行预热 preHype 首周加成
  heatSupport?: number;    // r91：同企划活跃单曲本周为专辑维持的热度（点数/周）
}

export interface ReviewInfo {
  mediaScore: number; // 0-100 媒体评分
  userScore: number;  // 0-10 用户评分
  outlet: string;     // 媒体名
  quote: string;      // 短评
  mediaLabel: string;
  userLabel: string;
}

export interface ReviewRecord extends ReviewInfo {
  id: string;
  releaseId: string;
  kind: 'single' | 'album';
  title: string;
  artist: string;
  artistId: string;
  cover: CoverArt;
  absWeek: number;
  year: number;
  week: number;
}

/** 单曲发行节奏：wide=全面首发；radio_first=电台预热、择机上架（蕾哈娜式）；withheld=不发售商业单曲（布兰妮式专辑引流） */
export type SalesPlan = 'wide' | 'radio_first' | 'withheld';

/** 单地区发行版本配置：封面数量（1-5）+ 日本专属选项（数量限定盘 / 多版本 CD / CD+DVD） */
export interface RegionEditionPlan {
  coverVariants?: number;   // 封面版本数（1=单封面；2-5=多封面）
  japanLimited?: boolean;   // 日本：数量限定盘（限量发行，稀缺溢价、易售罄）
  japanMultiCd?: boolean;   // 日本：多版本 CD（通常盘/初回 A/B/C，多版本冲首周）
  japanCdDvd?: boolean;     // 日本：CD+DVD 视觉双碟版（偏偶像/女性向，高单价）
  limitedQty?: number;      // 数量限定盘每版本限定枚数（缺省 50000）
}

/** 地区性商战加成（可叠加）：只作用于指定海外市场的销量 / 流媒体，常用于握手会、签售、语言版、本地电台等 */
export interface ReleaseRegionBoost {
  salesMult: number;
  streamMult?: number;
  weeksLeft: number;
  label: string;
}

export interface PressingState {
  initialStock: number;       // 首批量
  stock: number;              // 当前库存（可售成品）
  backorder: number;          // 欠货（缺货未能满足的需求）
  pendingQty: number;         // 在途追单量
  backorderWeeks: number;     // 在途追单剩余交期（周）
  totalOrdered: number;       // 累计下单量（首批 + 追单）
  totalLost: number;          // 累计因缺货流失的需求
  stockoutWeeks: number;      // 发生缺货的周数
  clearance: boolean;         // 是否处于清仓特卖
  clearanceWeeksLeft: number; // 清仓剩余周数
  setupFeePaid?: boolean;     // 该批次台账的开机排产费是否已收（防止延后上架作品重复/漏收开机费）
  createdAtAbsWeek: number;   // 首批下单周
  overstockWarned?: boolean;  // 是否已提醒过库存积压
  demandEMA?: number;         // 需求指数移动平均（张/周）— AI/供应链总监自动补货依据
  lastDemand?: number;        // 上周真实实体需求（未受库存上限前）
  lastAutoOrderAbsWeek?: number; // 上次自动补货下单周（用于新闻节流）
  reorderMult?: number;       // 自动补货倍数：目标库存 = 周需求 EMA × 该倍数（玩家可自定义）
  deliversThisWeek?: number;  // 本周实际交付入库量（UI 展示）
  autoReorderStopped?: boolean; // 销量走弱/进入长尾：自动补货已停止，卖完现有库存即可
}

/** 单曲 MV 路线：歌词版先导（吊胃口期待值）→ 正式 MV 压后（期待值兑现或反噬） */
export interface MvPlan {
  lyricReleased?: boolean;
  lyricAbsWeek?: number;
  lyricTier?: number;
  lyricQuality?: number;
  lyricViews?: number;
  officialReleased?: boolean;
  officialAbsWeek?: number;
  officialTier?: number;
  style?: string;
  officialQuality?: number;
  views?: number;           // 累计 MV 点击（本作口径）
  hype?: number;            // 期待值 0-100
  hypePaidOff?: 'paid' | 'backlash' | null;
  budgetSpent?: number;
}

/** 曲目 MV 记录：单曲/专辑曲目都可拍摄（专辑发行前可预拍，发行后可补拍）；专辑页会展示全部已拍 MV */
export interface TrackMv {
  id: string;
  trackId?: string;
  trackTitle: string;
  style: string;
  tier: number;             // 1 DIY / 2 标准 / 3 高预算 / 4 顶级大片
  quality: number;
  cost: number;
  views: number;            // 累计点击
  absWeek: number;
  year: number;
  week: number;
  isLyric?: boolean;        // 歌词版先导（单曲）
  lead?: boolean;           // 主打曲 MV
  note?: string;
}

/** 预拍 MV 计划（企划完成/发行向导里勾选，随专辑发行同步上线） */
export interface PlannedMv {
  trackId: string;
  style: string;
  tier: number;
}

/** 演唱会 DVD 衍生信息（必须是已完成巡演的衍生品） */
export interface DvdReleaseInfo {
  tourId: string;
  tourName: string;
  tourAttendance: number;
  tourRating: number;
  tourDates: number;
  tourGross?: number;
  vocalMode?: TourVocalMode;
}

/** 巡演演出姿态：真唱 / 半开麦 / 假唱 / 划水（后三者省体力但损口碑、小概率上新闻） */
export type TourVocalMode = 'live' | 'half' | 'lipsync' | 'slack';
export type TourPurpose = 'era' | 'independent' | 'farewell';

export interface TourShowLog {
  absWeek: number;
  year: number;
  week: number;
  dateIndex: number;
  venue?: string;
  attendance: number;
  capacityFill: number;
  ticketPrice: number;
  rating: number;
  vocalMode: TourVocalMode;
  repDelta: number;
  incident?: 'half_exposed' | 'lipsync_caught' | 'slack_viral';
  note?: string;
  allInPrice?: number; // r73：粉丝全包价（票面 + 服务/设施/手续费）
  dynamicMult?: number; // r73：当场动态加价倍数
}

export interface TourSponsor {
  id: string;
  name: string;
  icon: string;
  upfront: number;       // 签约预付赞助费
  perShow: number;       // 每场固定赞助费
  bonusPerShow: number;  // 每场达到口碑门槛的额外奖励
  minRating: number;     // 口碑门槛
  desc: string;
}

export type EditorialTier = 'none' | 'mood' | 'genre' | 'new_music_friday' | 'flagship';
/** r70：流媒体发现状态（可选；旧存档缺省 = 未投稿编辑歌单、未开启 Discovery Mode） */
export interface ReleaseDiscovery {
  pitchedAbsWeek?: number;      // 投稿编辑歌单的 absWeek（每张作品仅一次，且须在发行前 ≥7 天）
  pitchEarly?: boolean;         // 是否满足 ≥7 天提前投稿（按时投稿即锁定粉丝 Release Radar）
  tier?: EditorialTier;         // 编辑歌单结果：none=未入选
  playlist?: string;            // 入选歌单名（New Music Friday / 流派旗舰 / 场景歌单）
  strength?: number;            // 编辑推荐力度 0.45–1
  pitchScore?: number;          // 投稿时综合评估分 0–100
  discoveryMode?: boolean;      // 是否开启 Discovery Mode（30% 佣金换 Radio/Autoplay/Mixes 算法加权）
  discoveryModeOnAbsWeek?: number;
  editorialBanUntilAbsWeek?: number; // 人工刷流被平台处罚：编辑歌单封禁至该周
  fraudStrikes?: number;        // 人工刷流被查次数（2024 起计罚金与封禁）
  // r71：流媒体发酵（慢热传播：收藏率 / 周环比 / 算法与短视频推动；持续累积后带来额外推荐与长尾）
  ferment?: number;             // 0–100 发酵值
  fermentPeak?: number;
  fermentMilestone?: number;    // 已播报的发酵里程碑（70 = 破圈成熟）
}

/* r75：实体唱片收藏版本（彩胶 / 溅墨 / 画胶 / 卡带复兴 / RSD 限定） */
export type CollectorEditionKind = 'color' | 'splatter' | 'picture' | 'cassette' | 'rsd';
export interface CollectorEditionRecord {
  kind: CollectorEditionKind;
  name: string;
  icon: string;
  qty: number;
  sold: number;
  sellRate: number;
  price: number;
  unitCost: number;
  cost: number;
  grossRevenue: number;
  netRevenue: number;
  resaleMarkup: number;
  absWeek: number;
  year: number;
  note?: string;
}

export interface AlbumCutChartState {
  lastPos: number | null;
  peak: number | null;
  weeks: number;
  prevPoints: number;
  recurrent?: boolean;
  totalPoints?: number;
}

export interface Release {
  id: string;
  kind: 'single' | 'album';
  review?: ReviewInfo;
  localReviews?: LocalBlurb[]; // 7 大市场本地媒体多语言短评（乐评本地化）
  reviewOps?: { softUsed: number; brushUsed: number; exposed: boolean }; // 买软文/刷分使用记录
  regionToolBoost?: { jp?: number; kr?: number; weeksLeft: number }; // 冲榜工具箱：日/韩地区实销加成（特典商法 / 사재기）
  pressing?: PressingState; // 实体制造与库存台账（首批量/追单/交期/积压/清仓）
  cycleWeeks?: number;
  salesPlan?: SalesPlan;       // 仅单曲
  onSale?: boolean;            // 商业单曲当前是否在售（wide 默认 true；radio_first 上架后 true）
  limited?: boolean;           // 在售时是否“限量控货”（单曲销量 ×0.25，专辑引流更快）
  commercialDropAbsWeek?: number; // radio_first 正式上架商业单曲的周
  suspended?: boolean;         // 玩家主动暂停商业发售（电台/流媒体照常跑）
  reissueGlow?: boolean;       // 暂停后重新上架：下一周销量 +18% 且热度 +5
  dropBoostWeeks?: number;     // 电台预热后首次上架的“厚积薄发”加成剩余周数
  dropBoostMult?: number;      // 厚积薄发加成倍率
  chartEligible?: boolean;     // 是否具备进入 Hot 100 的资格（1999 年前未售商业单曲则无资格）
  artistId: string;
  projectId: string;
  trackIds: string[];
  title: string;
  genre: GenreId;
  releaseAbsWeek: number;
  releaseYear: number;
  status: 'active' | 'catalog';
  formats: FormatId[];
  distChannels?: string[]; // 已选销售/流媒体渠道（缺省视为全选推荐）
  webStore?: boolean; // 官网 D2C 直营上架（实体/数字皆可，官网独家、吃死忠粉）
  signedEdition?: boolean; // 签名版（官网或实体渠道：溢价、死忠需求与粉圈口碑提升）
  limitedEdition?: boolean; // 限量编号版（尤其黑胶/彩胶：稀缺溢价）
  prices?: Partial<Record<FormatId, number>>; // 玩家自定实际售价（缺省用建议零售价）
  streaming: boolean;
  priceTier: 'low' | 'standard' | 'premium';
  campaign: CampaignState;
  heat: number;
  radioMomentum: number;
  weeksSinceRelease: number; // 发行当周为 0
  metrics: WeekMetrics;
  history: ReleaseWeekRecord[];
  peakSingle: number | null;
  peakAlbum: number | null;
  weeksOnChart: number;
  weeksAtNo1: number;
  lastSinglePos: number | null;
  lastAlbumPos: number | null;
  chartPoints: number; // 上周点数
  totalPoints: number;
  recurrent?: boolean; // 是否已转为 Recurrent（退出主榜，仅保留长尾）
  recurrentAbsWeek?: number;
  // r100.6：单曲动态退热（榜位驱动的动量倍率，见 singlecurve.ts）；周结算逐周累积
  singleMomAdj?: number;
  singleHeatRef?: number; // r100.6：单曲发行周热度基准（heatDrift = (heatIdx/heatRef)^0.35）
  soldCatalog?: boolean; // 曲库已出售（不再产生公司收入）
  chartRun: { absWeek: number; pos: number }[];
  specialsUsed: Partial<Record<SpecialId, number>>; // 上次使用的 absWeek
  viralBoost?: ViralBoost;
  salesBoost?: { weeksLeft: number; mult: number; label: string };
  djSupportWeeks?: number; // 招待 DJ 后的余温：未来数周电台更愿意主动加播
  specialUseCount?: Partial<Record<SpecialId, number>>; // 使用次数（灌水等重复风险用）
  // 专辑特别版本（豪华版 / 现场版 / 周年纪念版）
  explicitLevel?: 'clean' | 'explicit' | 'both'; // 脏标/洁净/双版本
  editionType?: EditionType;
  editionLabel?: string;
  originalReleaseId?: string;
  editionMilestone?: number; // 周年纪念版的周年数（5 / 10 / 15 …）
  // 实体内页交叉宣传：在 A 的实体专辑里夹带 B 的预告/广告
  crossPromo?: { targetKind: 'project' | 'release'; targetId: string; note?: string };
  clubCampaign?: { weeksLeft: number; totalWeeks: number; baseUnits: number }; // 唱片俱乐部铺货
  clubDone?: boolean;
  radioDealWeeks?: number; // 电台首周强推合约后的“听天由命”周数（衰减加速）
  usRadio?: ReleaseUsRadio; // r42：美国单曲拍台情况 & 逐台表现（51 家电台 + 自有联播台，逐周演化）
  stuntsUsed?: Record<string, number>; // 营销活动使用记录（冷却用）
  discovery?: ReleaseDiscovery; // r70：流媒体发现（编辑歌单投稿 / 算法推荐 / Discovery Mode / 刷流处罚）
  collectorEditions?: CollectorEditionRecord[]; // r75：实体收藏版本限定发售记录
  awardsPushYear?: number; // 格莱美/奖项公关年份（当年学院分加成）
  regionMarketing?: Record<string, { level: number; weeksLeft: number }>; // 海外各地区营销投放状态
  versions?: { absWeek: number; year: number; week: number; type: string; label: string; cost: number; note: string }[]; // 并入原版的版本记录（返工/Remaster/纪念版）
  regionChartPos?: Record<string, number>; // 上周各地区榜单名次（键：japan:single / japan:album / korea:single / korea:album）
  regionWeekly?: { absWeek: number; units: Record<string, number>; equivalentUnits?: Record<string, number> }; // 本周各地区销量（用于海外地区榜单；含 us 时用于美国 DVD 榜）；equivalentUnits 为 r100.2 等效销量
  overseasRegions?: string[]; // 已发行海外地区 id 列表（缺省 = 全部海外地区，兼容旧存档；[] = 仅美国本土）
  regionReleaseAbsWeek?: Record<string, number>; // 各地区开始发行的周（追加发行 / 地区首发周，用于首周加成与地区榜周期）
  regionEditions?: Record<string, RegionEditionPlan>; // 各地区封面数量与日本特别版本配置
  regionBoosts?: Partial<Record<string, ReleaseRegionBoost[]>>; // 地区商战加成池（市场打法/对撞，可叠加，按周倒计时）
  regionCumUnits?: Record<string, number>; // 各地区累计销量（r100.2 起 2013/2014+ 为等效销量；限量盘封顶 / 详情展示用）
  regionCumRevenue?: Record<string, number>; // 各地区累计收入
  dvdInfo?: DvdReleaseInfo; // 演唱会 DVD 衍生信息（kind 仍为 album，进专辑榜并另进 DVD 榜）
  category?: 'standard' | 'dvd' | 'remix' | 'live'; // 作品品类：dvd=独立影像作品（只进影像榜）；remix=混音专辑；live=现场专辑（进专辑榜）
  mvPlan?: MvPlan; // 单曲 MV 路线：歌词版先导 → 正式 MV 压后（期待值兑现/反噬）
  mvList?: TrackMv[]; // 已上线 MV 列表（专辑曲目预拍/补拍 + 单曲正式/歌词版）；专辑页展示
  plannedMvs?: PlannedMv[]; // 发行前预拍 MV 计划（发行时结算为 mvList）
  initialPressingQty?: number; // 玩家自定首批压片量（缺省/0 = 按首周需求自动备货）
  reorderMult?: number;        // 自动补货倍数：目标库存 = 周需求 EMA × 该倍数
  prepWeeks?: number;          // 提前攒货周数（发行前用全球工厂产能预生产的周数）
  scheduledLaunchAbsWeek?: number; // 定档发行周（默认创建后下一周；提前攒货时顺延）
  discount?: { pct: number; weeksLeft: number; totalWeeks: number }; // 全品类折扣：当前生效折扣（幅度/剩余周数）
  videoQuality?: number; // 影像作品综合质量（0-100）：录制场现场 + 影像档位 + 附加内容
  dvdExtras?: string[]; // 影像作品附加内容 id 列表
  totalCertUnits?: number; // 累计 RIAA 口径认证折算销量
  lastCertLevel?: number;  // 上次触发的认证等级
  totalClubUnits?: number;
  mvWeeks?: number; // 宣传期中投放 MV 的周数（VMA 评选用）
  totalVideoStreams?: number; // 累计视频流媒体播放
  totalAirplay?: number; // 累计电台听众（百万）
  isHoliday?: boolean; // 节日主题发行
  compilation?: CompilationInfo; // 精选集 / 厂牌合集
  isLeadSingle?: boolean;
  bonusTracks?: BonusTrack[]; // 豪华版/现场版/纪念版的附加曲目
  totalDurationSec?: number; // 专辑总时长（决定 2CD 双碟认证，单张 CD 约 80 分钟）
  certMult?: number; // 认证折算倍数（总时长 >80 分钟 = 2，>160 = 3，>240 = 4）
  singleRole?: 'pre' | 'promo' | 'standalone';
  // r95：发行日期精确到日（每回合仍按周推进）；宣传单 / 终止打单；专辑曲目自行入榜记录；大牌高期待反噬标记
  promotional?: boolean;
  promoTerminated?: boolean;
  releaseWeekday?: number; // 0=周一 … 6=周日（默认：2015 前周二，2015 起周五）
  albumCutChart?: Record<string, AlbumCutChartState>;
  megaBacklashAbs?: number;
  totalRevenue: number;
  totalCost: number;
  totalUnits: number; // 累计销量：纯销年代=纯销量；单曲 2013+/专辑 2014+ 起=等效销量（含流媒体折算）
  totalPureUnits?: number; // r100.2：累计纯销量（实体+数字+俱乐部，不含流媒体折算；旧存档缺省由 history 回填）
  totalStreams: number;
  totalRoyalties: number;
  totalRoyaltyAccrued?: number; // r81：累计应计版税（全成本口径；旧存档缺省用 totalRoyalties 回退）
  cover: CoverArt;
  // 专辑：本作所有曲目对应单曲的引用（每周结算时动态计算）
  lastMetricsAbsWeek?: number;
  albumSingleIds?: string[];
  // 标记：专辑首发时是否已经纳入排行榜统计（内部用）
  launched: boolean;
  everTop10?: boolean; // 单曲/专辑是否曾进过 Top 10（用于艺人/厂牌纪录按作品去重计数）
  bundledRemixInfo?: { title: string; style: string; quality: number; hook: number; durationSec: number; djName?: string }; // 单曲预录 Remix 版
  deluxeRemixSingles?: string[]; // 豪华版已衍生出的混音单曲发行 id
  deluxeRemixIndexes?: number[]; // 以上混音单曲各自对应豪华版第几首附加曲目（0 起）
  ai?: ReleaseAiInfo; // r78：AI 音乐元数据（AI 辅助 / 全 AI 生成 / AI 翻唱；旧存档缺省 = 纯人工）
}

/* --------------------------------- 榜单 --------------------------------- */

export interface ChartRow {
  pos: number;
  id: string;          // 周榜单内唯一键：单曲/专辑 -> release.id 或 rival.id
  title: string;
  artist: string;
  artistId?: string;
  labelId: string;     // 'PLAYER' 或 rival label id
  labelName: string;
  genre: GenreId;
  isPlayer: boolean;
  points: number;
  lastPos: number | null;
  peak: number;
  weeks: number;
  // 详情（仅当周生成；归档时精简）
  metrics?: WeekMetrics;
  cover?: CoverArt;
  releaseId?: string;
  cut?: { releaseId: string; trackId: string }; // r95：专辑曲目自行入榜（凭下载/流媒体点数进 Hot 100，点击指向所属专辑）
  rivalId?: string;
  artistLook?: AvatarLook;
}

export interface WeekArchive {
  absWeek: number;
  year: number;
  week: number;
  singles: ChartRow[];
  albums: ChartRow[];
}

export interface AccumEntry {
  id: string;
  title: string;
  artist: string;
  labelId: string;
  labelName: string;
  genre: GenreId;
  isPlayer: boolean;
  points: number;
  weeks: number;
  peak: number;
  releaseId?: string;
  rivalId?: string;
  artistId?: string;
  cover?: CoverArt;
  artistLook?: AvatarLook;
  history?: number[]; // 每周点数（用于折线图，仅存前若干）
  posHistory?: number[]; // 每周名次（年榜/十年榜走势）
  weeksAtNo1?: number;
}

/** 历史总榜条目（每首歌跨年代累计，点数按年代系数加权） */
export interface AllTimeEntry {
  id: string;
  title: string;
  artist: string;
  artistId?: string;
  labelId: string;
  labelName: string;
  genre: GenreId;
  isPlayer: boolean;
  cover?: CoverArt;
  artistLook?: AvatarLook;
  releaseId?: string;
  rivalId?: string;
  totalPoints: number; // 年代系数加权后的历史总分
  rawPoints: number;
  weeks: number;
  peak: number;
  weeksAtNo1: number;
  firstYear: number;
  lastYear: number;
  peakPosHistory?: number[];
}

export interface YearEndPeriod {
  year: number;
  startAbsWeek: number;
  endAbsWeek: number;
  startYear: number;
  startWeek: number;
  endYear: number;
  endWeek: number;
  weeks: number;
  label: string;
}

/** r83：Billboard 式年榜快照——第 44 周封存完整年度累计，年末据此生成正式年榜与年度大奖 */
export interface YearEndSnapshot {
  year: number;
  period: YearEndPeriod;
  singles: Record<string, AccumEntry>;
  albums: Record<string, AccumEntry>;
}

export interface YearArchive {
  year: number;
  singles: AccumEntry[]; // r83：Year-End Hot 100 Songs（Top 100；旧版为 Top 40）
  albums: AccumEntry[];  // r83：Year-End Billboard 200 Albums（Top 200；旧版为 Top 40）
  awards: YearAwards;
  period?: YearEndPeriod; // r83：榜期（上年 45 周–本年 44 周；开局首年为 1–44 周）
  legacy?: boolean;       // 旧存档 Top 40 归档且缺周榜无法重建
  rebuilt?: boolean;      // 旧存档由已归档周榜按 Billboard 榜期重建为 Top 100/200
}

export interface DecadeArchive {
  decade: number; // 起始年份 1950, 1960...
  singles: AccumEntry[]; // top 50
  albums: AccumEntry[];
}

export interface YearAwards {
  songOfYear: { title: string; artist: string; labelName: string; isPlayer: boolean; points: number };
  albumOfYear: { title: string; artist: string; labelName: string; isPlayer: boolean; points: number };
  artistOfYear: { artist: string; labelName: string; isPlayer: boolean; points: number };
  bestNewArtist: { artist: string; labelName: string; isPlayer: boolean; points: number };
  shows: AwardResult[];
  skipped?: { bodyName: string; category: string; reason: string }[];
}

/** r64：奖项提名（第一轮投票结果） */
export interface AwardNominee {
  name: string;
  artistName?: string;
  labelName?: string;
  labelId?: string;
  isPlayer: boolean;
  releaseId?: string;
  artistId?: string;
  seedScore?: number; // 第一轮学院/评委分
  acclaim?: number; // 媒体/学院口碑
  fanScore?: number; // 粉丝/人气分（VMA/AMA 终审用）
  peak?: number | null;
  weeks?: number;
  note?: string;
}

export interface AwardNomination {
  id: string;
  body: 'grammy' | 'vma' | 'ama';
  bodyName: string;
  category: string;
  winnerKind: 'single' | 'album' | 'artist';
  nomineeKind: 'single' | 'album' | 'artist';
  eligibilityNote: string;
  eligibleCount: number;
  nominees: AwardNominee[]; // 按第一轮得分排序（#1 是领跑者）
}

/** r64：颁奖季（提名公布 → 终审投票 → 年末颁奖礼），旧存档无此字段安全 */
export interface AwardsSeason {
  year: number;
  announcedAbsWeek: number;
  announcedWeek: number;
  nominations: AwardNomination[];
  skipped: { bodyName: string; category: string; reason: string }[];
  // r65：ATRL Grammys 式两阶段——先公布长名单（每类最多 10 位），再由长名单投票产生 5 位最终提名（r92：格莱美四大通类 2019 起 8 位）
  longlists?: AwardNomination[];
  nominationsAnnounced?: boolean; // false = 仅长名单已公布、提名投票进行中；缺省/true = 提名已公布
  snubs?: string[]; // 长名单第 6+ 名 / 高热度却未获提名的遗珠
  finalized?: boolean;
}

export interface AwardResult {
  id: string;
  body: 'grammy' | 'vma' | 'ama';
  bodyName: string;
  category: string;
  winnerKind: 'single' | 'album' | 'artist';
  winnerName: string; // 作品名或艺人名
  artistName?: string;
  labelId: string;
  labelName: string;
  isPlayer: boolean;
  releaseId?: string;
  artistId?: string;
  detail: string;
  nominees: AwardNominee[];
  // r64：仪式感与终审投票信息
  isUpset?: boolean; // 终审投票爆冷（非第一轮领跑者）
  seedLeader?: string; // 第一轮领跑者
  winnerScore?: number;
  runnerUpName?: string;
  voteMargin?: number;
  ceremonyOrder?: number;
  presenter?: string;
  venue?: string;
  host?: string;
}

/* --------------------------------- 对手 --------------------------------- */

export interface RivalLabel {
  id: string;
  name: string;
  short: string;
  color: string;
  prestige: number; // 0-100
  albumsWon: number;
  bio: string;
  tier?: 0 | 1 | 2 | 3; // r46 公司档位：3 巨无霸 / 2 大型公司 / 1 中等地区公司 / 0 初创公司
  region?: string; // 主要根据地 / 市场
}

export interface RivalArtist {
  id: string;
  name: string;
  labelId: string;
  genre: GenreId;
  tier: 0 | 1 | 2 | 3; // 独立 / 新星 / 一线 / 巨星
  debutYear: number;
  look: AvatarLook;
  hits: number;
  prodigy?: boolean; // r46 天降紫微星：小公司（初创/中等地区）签下的世代级天才新人，后续作品也有加成
  vocal?: number; // r1015 唱功 0–100（与玩家艺人同一把尺：老将衰减时唱功差掉得更多）
  writing?: number; // r1015 创作 0–100（没有创作能力、纯靠公司喂的老将掉得最狠）
  resurgenceUntilYear?: number; // r1013 老来俏：回春期截止年份（期间老将折扣保底 0.70）
  careerPoints?: number; // r1020：生涯累计单曲榜分（每周结算累加，供歌手榜销量分）
  careerAlbumPoints?: number; // r1020：生涯累计专辑榜分（BB200 点数即消费量）
  careerNo1Weeks?: number; // r1020：生涯冠军周数
  works?: RivalWorkLog[]; // r1020：历代作品档案（作品结束退池时归档；最多 40 张/首）
  genreEraLog?: { genre: GenreId; absWeek: number; weight: number }[]; // r1022-C：同流派重复疲劳用的历史 era 记录（最多 16 条）
}

/** r1020：对手艺人历代作品档案条目（歌手榜详情用） */
export interface RivalWorkLog {
  id: string;
  title: string;
  kind: 'single' | 'album';
  year: number; // 发行年
  peak: number | null; // 最高名次
  weeks: number; // 在榜周数
  no1Weeks: number; // 冠军周数
  points: number; // 累计榜分
  acclaim?: number; // 口碑
}

/** r1020：大牌发片预警排期（提前 3–10 周公布，到期落地为正式作品） */
export interface RivalUpcoming {
  id: string;
  kind: 'single' | 'album';
  artistId: string;
  labelId: string;
  title: string;
  targetAbsWeek: number;
  targetYear: number;
  announcedAbsWeek: number;
  hype: number; // 期待度 0–100
  starTier: 0 | 1 | 2 | 3; // 该预告的「大牌等级」
}

export interface RivalRelease {
  id: string;
  kind: 'single' | 'album';
  title: string;
  artistId: string;
  genre: GenreId;
  labelId: string;
  releaseAbsWeek: number;
  releaseYear: number;
  age: number; // 发行周 = 0
  peakWeek: number;
  decayTau: number; // 衰减时间常数
  strength: number; // 峰值点数倍率（#1 水平 ≈ 0.9-1.1）
  noise: number;
  skew: { sales: number; airplay: number; streams: number; video: number; jukebox: number };
  stamina: number; // 长寿/短命
  lastPos: number | null;
  peak: number | null;
  weeksOnChart: number;
  points: number; // 上周点数
  totalPoints: number;
  everNo1: boolean;
  ended: boolean;
  cover: CoverArt;
  acclaim: number; // 学院口碑分（格莱美评选用）
  run: { absWeek: number; pos: number; points: number }[];
  weeksAtNo1: number;
  isHoliday?: boolean; // 节日经典：每年 11–12 月回归
  phenom?: boolean; // r46 天降紫微星首作：小公司新人横空出世，强度/在榜寿命大涨并拉升厂牌声望
  counter?: boolean; // r100.5：巨头狙击作（按玩家当周点数用 target/base 单独定标，不参与单曲强度 ×RIVAL_SINGLE_STRENGTH_CAL 校准）
  // r62：常卖长尾与商业手段
  legs?: number; // 长尾占比 0–0.85（越大越常卖，指数衰减后保留的长尾比例）
  legsTau?: number; // 长尾衰减时间常数（周）
  // r100.6：单曲统一生命曲线的周留存 & 动态退热动量倍率（见 singlecurve.ts）
  retention?: number;
  momentumAdj?: number;
  momAdjWeek?: number;
  tactic?: string; // 当前生效的对手手段名称（限时打折 / 豪华再版 / 混音联动 / 短视频挑战 / 电台公关 / 捆绑等）
  tacticKind?: string;
  tacticMult?: number; // 当前手段对点数的倍率
  tacticWeeksLeft?: number;
  lastTacticAbs?: number; // 上次使用手段的绝对周（冷却）
  genreFatigueMult?: number; // r1022-C：发行时的同流派重复疲劳倍率（0.60–1.00）
}

/* --------------------------------- 员工 --------------------------------- */

export interface StaffMember {
  id: string;
  role: RoleId;
  name: string;
  skill: number; // 1-5
  salary: number; // 每周薪资
  trait: string;
  bio: string;
  look: AvatarLook;
  hiredAbsWeek: number;
  enabled: boolean;
  style?: string; // 经纪人带人风格 / 主理人风格
  capacity?: number; // 经纪人最多带 3 个艺人/组合
  assignedArtistIds?: string[]; // 经纪人名下艺人
  imprintId?: string; // 主理人负责的厂牌
  specialtyGenre?: GenreId; // 擅长的流派（经纪人/主理人）
  lastStarUpYear?: number; // r1020：上一次星级随司龄提升的年份
}

export interface StaffCandidate extends Omit<StaffMember, 'hiredAbsWeek' | 'enabled'> {
  fee: number; // 签约金
}

/** 子厂牌（厂牌矩阵）：拥有独立定位与艺人阵容，匹配定位可获得协同加成 */
export interface Imprint {
  id: string;
  name: string;
  color: string;
  archetype: string; // 定位名称，如“摇滚厂牌”
  desc: string;
  specialties: GenreId[]; // 定位流派（可单一，也可混合跨界）
  isMain: boolean;
  createdYear: number;
  headStaffId?: string | null; // 厂牌主理人（null = 老板兼任）
  focus?: 'balanced' | 'hits' | 'artistic' | 'scouting'; // 主理人经营风格
  annualPlans?: ImprintAnnualPlan[]; // r1023：厂牌年度规划（每年初生成、提前给老板过目、主理人按此执行）
  signings?: ImprintSigning[]; // r1023：子厂牌主理人自主签下的新人记录（老板事后可查）
}

/* r1023：子厂牌自主签约记录（有在岗主理人的子厂牌按预算与定位自己签人，无需老板逐人审批） */
export interface ImprintSigning {
  year: number;
  week: number;
  artistId: string;
  artistName: string;
  advance: number;
  genre: string;
  note: string;
}

/* r1023：厂牌年度规划（主理人在年初排好，老板提前过目；全权厂牌由主理人按规划执行） */
export interface ImprintPlanSlot {
  id: string;
  kind: 'single' | 'ep' | 'album';
  targetWeek: number; // 计划年内的周次 1–52
  budget: number; // 该档期制作预算上限
  note: string;
}
export interface ImprintPlanArtist {
  artistId: string;
  artistName: string;
  role: 'core' | 'rising' | 'developing';
  angle: string; // 年度定位与打法
  slots: ImprintPlanSlot[];
  tourPlan: { enabled: boolean; targetWeek?: number; note: string };
  promoPlan: string;
  managerNote: string;
  bossReserved: string[]; // 老板亲自管的领域（中文标签）
}
export interface ImprintAnnualPlan {
  year: number;
  createdAtAbsWeek: number;
  createdWeek: number;
  source: 'start_of_year' | 'label_created' | 'roster_change' | 'migrate';
  seen: boolean;
  seenAbsWeek?: number;
  headline: string;
  focus: NonNullable<Imprint['focus']>;
  budget: number;
  items: ImprintPlanArtist[];
  notes: string[];
}

export interface AutomationSettings {
  masterAutopilot: boolean; // 一键托管
  managerEnabled: boolean;  // 经纪：艺人日常排期与照料
  bookingEnabled: boolean;  // 经纪：商务通告/代言自动接洽
  liveEnabled: boolean;     // 经纪：巡演与周边总监（自动巡演 + 周边上新/补货）
  promoEnabled: boolean;    // 唱片：宣传主管自动维护投放
  productionEnabled: boolean; // 唱片：制作主管自动立项
  releaseEnabled: boolean;  // 唱片：发行主管自动排期
  financeEnabled: boolean;  // 总部：财务总监
  weeklyPromoBudget: number; // 每周宣传预算上限（名义美元）
  autoProduceBudget: number; // 规划经理人（制作主管/托管）每张自动企划预算上限（名义美元）——所有花费都是公司的钱，但经理人必须在预算内精打细算
  autoRenew: boolean;       // 经纪：合约到期自动续约
  autoFollowUps: boolean;   // 唱片：专辑后自动打后续单曲
  defaultProducePlan: 'single' | 'ep' | 'album';
  bookingMinWeeklyFee: number; // 自动接洽的最低周报酬门槛
  autoTour: boolean; // 巡演与周边总监自动安排巡演（需开启巡演与周边权责或托管）
  eraAutoMode: boolean; // 回归企划执行器：自动执行排期（打单/宣传节点/巡演）
  staffAutoV?: number; // r1021：员工代管默认值迁移版本（1 = 已把「有员工在岗时把 manual 艺人交给员工代管」跑过一遍）
}

/* --------------------------------- 事件 --------------------------------- */

export type EventCategory = 'artist' | 'release' | 'label' | 'world' | 'rival' | 'opportunity';

export interface PendingChoice {
  id: string;
  label: string;
  hint: string;
  recommended?: boolean;
  outcomeText: string;
  effects: EventEffect[];
  payload?: { jail?: number; renew?: { type: ContractType; advance: number; royalty: number; publishingShare: number; bookingShare: number; years: number } };
}

export type EventEffect =
  | { kind: 'cash'; amount: number }
  | { kind: 'artistStat'; artistId: string; stat: 'stress' | 'happiness' | 'energy' | 'creativity' | 'loyalty' | 'fame' | 'fans'; delta: number; pct?: boolean }
  | { kind: 'artistTraitAdd'; artistId: string; traitId: string }
  | { kind: 'releaseHeat'; releaseId: string; delta: number }
  | { kind: 'releaseViral'; releaseId: string; weeks: number; mult: number; label: string }
  | { kind: 'releaseMomentum'; releaseId: string; radio?: number; heat?: number }
  | { kind: 'worldMod'; mod: WorldModifier }
  | { kind: 'fansPct'; artistId: string; pct: number }
  | { kind: 'fame'; artistId: string; delta: number }
  | { kind: 'radioBan'; artistId: string; weeks: number; reason: string }
  | { kind: 'artistAge'; artistId: string; delta: number }
  | { kind: 'conditionAdd'; artistId: string; conditionId: string }
  | { kind: 'conditionRemove'; artistId: string; conditionId: string }
  | { kind: 'reputation'; artistId: string; publicRep?: number; fandomRep?: number; buzz?: number }
  | { kind: 'manufactured'; artistId: string; delta: number }
  | { kind: 'startRehab'; artistId: string; treatmentId: string }
  | { kind: 'mediaPenalty'; artistId: string; weeks: number }
  | { kind: 'artistLeave'; artistId: string; waivedAlbums?: boolean }
  | { kind: 'rerecord'; artistId: string; damage: number; labelCash?: number }
  | { kind: 'projectHype'; projectId: string; delta: number }
  | { kind: 'news'; text: string; tone?: NewsTone };

export interface PendingEvent {
  id: string;
  defId: string;
  category: EventCategory;
  title: string;
  text: string;
  absWeek: number;
  year: number;
  week: number;
  artistId?: string;
  releaseId?: string;
  choices: PendingChoice[];
  autoChoiceId?: string; // 若存在且对应主管启用，则自动选择
  autoRole?: RoleId;
}

export interface ResolvedEvent {
  id: string;
  defId: string;
  title: string;
  outcomeTitle: string;
  choiceLabel: string;
  outcomeText: string;
  resolvedAbsWeek: number;
  resolvedYear: number;
  resolvedWeek: number;
  auto: boolean;
  autoBy?: string;
  category: EventCategory;
  artistId?: string;
}

export type NewsTone = 'info' | 'good' | 'bad' | 'chart' | 'era' | 'money' | 'drama' | 'world' | 'staff';

export interface EraTheme {
  accent: string;
  accent2: string;
  gold: string;
  heroFrom: string;
  heroTo: string;
  chip: string;
  decor: string;
}

export interface NewsItem {
  id: string;
  absWeek: number;
  year: number;
  week: number;
  title: string;
  text?: string;
  tone: NewsTone;
  icon?: string;
  read?: boolean;
  category?: 'player' | 'rival' | 'world' | 'chart' | 'staff' | 'finance';
}

export interface WorldModifier {
  id: string;
  name: string;
  desc: string;
  emoji: string;
  weeksLeft: number;
  totalWeeks: number;
  effects: {
    salesMult?: number;
    streamsMult?: number;
    airplayMult?: number;
    digitalMult?: number;
    physicalMult?: number;
    promoCostMult?: number;
    tvMult?: number;
    radioMult?: number;
    mvMult?: number;
    tourMult?: number;
    socialMult?: number;
    creatorMult?: number;
    playlistMult?: number;
    tiktokMult?: number;
    tariffMult?: number; // 制造成本
    genreMult?: Partial<Record<GenreId, number>>;
    streamPayoutMult?: number;
  };
}

/* --------------------------------- 财务 --------------------------------- */

export interface FinanceLine {
  label: string;
  amount: number;
}

export interface ReleaseFinanceLine {
  releaseId: string;
  title: string;
  kind: 'single' | 'album';
  revenue: number;
  manufacturing: number;
  royalties: number;
  promo: number;
  distribution?: number; // r71：发行 / 履约 / 代收
  overhead?: number;     // r71：厂牌运营分摊
  profit: number;
  units: number;
}

export interface FinanceReport {
  absWeek: number;
  year: number;
  week: number;
  revenueTotal: number;
  salesRevenue: number;
  streamingRevenue: number;
  bookingRevenue: number;
  radioAdRevenue: number;
  sponsorRevenue: number;
  merchRevenue?: number; // 周边商品分成（已含在 bookingRevenue 内）
  tourRevenue?: number; // 巡演票房分成（已含在 bookingRevenue 内）
  bookingFeeRevenue?: number; // 商务通告/代言分成（已含在 bookingRevenue 内）
  fanRevenue?: number; // r80：超级粉丝会员 / 粉丝众筹分成（已含在 bookingRevenue 内）
  catalogIncome?: number; // 并购继承曲库版权收入（已含在 salesRevenue 内）
  assetSales?: number; // r82：周内强制处置曲库回款（资产处置现金流；不计入经营收入，仅增加期末现金）
  costTotal: number;
  manufacturing: number;
  royalties: number;
  promotion: number;
  production: number;
  salaries: number;
  rent: number;
  interest: number;
  loanPrincipal?: number; // r57：银行贷款本金偿还（计入其他费用；利息部分计入 interest）
  otherCosts: number;
  net: number;
  cashStart: number;
  cashEnd: number;
  channelCuts?: number; // r64：已从销售收入中扣除的零售店/平台/经销商分成（仅信息展示，收入为净额）
  distributionCost?: number; // r71：发行 / 履约 / 代收
  overheadCost?: number;     // r71：厂牌运营分摊
  preWeekRevenue?: number; // r64：周推进前玩家一次性操作带来的收入（已计本期，不再重复累计）
  preWeekCosts?: number; // r64：周推进前玩家一次性操作带来的成本（已计本期）
  byRelease: ReleaseFinanceLine[];
  notes: string[];
  divisions: {
    management: { revenue: number; costs: number; profit: number };
    label: { revenue: number; costs: number; profit: number };
    corporate: { revenue: number; costs: number; profit: number };
  };
}

/** 周财报细项行（用于详细财报 / 利润表 / 多年趋势） */
export interface FinanceWeekLine {
  sales: number; streaming: number; bookingFee: number; merch: number; tour: number; sponsor: number; radioAd: number; catalog: number; otherRev: number;
  fan?: number; // r80：超级粉丝 / 直营（会员订阅 + 粉丝众筹；旧存档缺省 0）
  channelCuts?: number; // r64：已从销售净收入中扣除的渠道/零售分成（仅展示）
  distribution?: number; // r71：发行 / 履约 / 代收
  overhead?: number;     // r71：厂牌运营分摊
  manufacturing: number; royalties: number; promotion: number; production: number; salaries: number; rent: number; interest: number; otherCosts: number;
  mgmtRev: number; mgmtCost: number; labelRev: number; labelCost: number; corpRev: number; corpCost: number;
}

/** 年度财务台账（逐周累计，多年可查） */
export interface FinanceYearLedger {
  year: number; weeks: number; revenue: number; costs: number; net: number; cashEnd: number; lines: FinanceWeekLine;
}

/* --------------------------------- 存档 --------------------------------- */

export interface YearSummary {
  year: number;
  period?: YearEndPeriod; // r83：年榜榜期
  yearEndSingle?: AccumEntry;
  yearEndAlbum?: AccumEntry;
  singlesTop10: AccumEntry[];
  albumsTop10: AccumEntry[];
  awards: YearAwards;
  cashEnd: number;
  netWorthChange: number;
  playerSinglesOnYearEnd: number;
  playerAlbumsOnYearEnd: number;
  playerBestSingle?: { title: string; artist: string; pos: number; points: number };
  playerBestAlbum?: { title: string; artist: string; pos: number; points: number };
  playerAwardsWon: string[];
  playerNominations?: string[]; // r64：旗下提名（按颁奖礼 · 类别）
  newEraName?: string;
  headline: string;
}

/** r1020：年度财务大会 —— 员工部门给「旗下每位歌手的每个作品」出年度分析，老板最后拍版（含已离队歌手的作品） */
export interface FinanceMeetingItem {
  releaseId: string;
  title: string;
  kind: 'single' | 'album';
  artistId: string;
  artistName: string;
  artistActive: boolean; // false = 已离队歌手（alumni）作品
  yearUnits: number;
  yearRevenue: number;
  yearProfit: number;
  lifeUnits: number;
  lifeRevenue: number;
  lifeProfit: number;
  peak: number | null;
  staffNote: string; // 部门点评（财务/宣发口吻）
  suggestion: 'boost' | 'hold' | 'cut';
  verdict?: 'boost' | 'hold' | 'cut'; // 老板拍版（缺省 = 未拍版）
}

export interface FinanceMeeting {
  year: number;
  headline: string;
  items: FinanceMeetingItem[];
  yearRevenue: number;
  yearProfit: number;
  signedOff?: boolean;
  signedAbsWeek?: number;
}

export interface PlayerRecords {
  no1Singles: { releaseId: string; title: string; artist: string; year: number; week: number }[];
  no1Albums: { releaseId: string; title: string; artist: string; year: number; week: number }[];
  no1SinglesTotal?: number; // 累计冠军单曲总数（no1Singles 仅保留最近 80 条展示用）
  no1AlbumsTotal?: number;
  bestSinglePeak: number | null;
  bestAlbumPeak: number | null;
  awards: { year: number; name: string; detail: string }[];
  totalNo1WeeksSingles: number;
  totalNo1WeeksAlbums: number;
  top10Singles: number;
  top10Albums: number;
  chartedSingles: number;
  chartedAlbums: number;
}

export interface RegionOp {
  regionId: string;
  mode: 'partner' | 'branch'; // 当地公司合作 / 分公司
  name: string; // 合作方名称或分公司名
  sinceAbsWeek: number;
  openedYear: number;
  invested: number;
}

export type RegionChartKind = 'single' | 'album' | 'dvd' | 'combined' | 'tour';

export interface RegionChartEntry {
  pos: number;
  id: string;
  title: string;
  artist: string;
  artistId?: string;
  isPlayer: boolean;
  releaseId?: string;
  units: number;
  lastPos: number | null;
  peak: number;
  weeks: number;
  regionId?: string;
  kind?: RegionChartKind;
  gross?: number;
  attendance?: number;
}

export interface RegionChartSnapshot {
  regionId: string;
  kind: RegionChartKind;
  absWeek: number;
  year: number;
  week: number;
  entries: RegionChartEntry[];
}

export interface SpecialUnit {
  id: string;
  name: string;
  memberIds: string[];
  createdAbsWeek: number;
  expiresAbsWeek: number;
  weeks: number;
  active: boolean;
  endedReason?: string;
  singles: string[]; // 已录制的限定合作单曲 projectId 列表
}

/** r57：银行贷款（单笔、等额本息周供；旧存档无此字段 = 无贷款） */
export interface BankLoan {
  principal: number;           // 借款本金
  outstanding: number;         // 剩余本金
  annualRate: number;          // 年利率（如 0.045 = 4.5%）
  weeklyPayment: number;       // 每周还款额（等额本息，最后一期结清余款）
  weeksLeft: number;           // 剩余还款周数
  totalWeeks: number;          // 合同期限（26 / 52 / 104 周）
  takenAbsWeek: number;        // 放款周
  totalInterestPaid: number;   // 累计已付利息
}

/** r59：乐迷社区（公告牌数据吧 + 乱斗吃瓜吧）——所有帖子与称号均为游戏内虚构内容 */
export type CommunityBoard = 'charts' | 'arena';
export type PredictionGrade = 'god' | 'close' | 'dark' | 'face';
export interface CommunityThread {
  id: string;
  board: CommunityBoard;
  title: string;
  body: string;
  author: string;
  replies: number;
  views: number;
  badge?: 'hot' | 'boom' | 'pin' | 'new';
  absWeek: number;
  year: number;
  week: number;
  releaseId?: string;
  artistId?: string;
  replyPreview: string[];
}

/** r64：Base「Insider Tea / 爆料茶楼」——匿名内幕号放料，玩家可官宣确认 / 辟谣 / 暧昧遛粉 / 冷处理 */
export interface CommunityTea {
  id: string;
  artistId: string;
  artistName: string;
  projectId: string;
  projectTitle: string;
  claim: string;
  kind: 'release_window';
  createdAbsWeek: number;
  expiresAbsWeek: number;
  status: 'open' | 'confirmed' | 'teased' | 'denied' | 'ignored' | 'fulfilled' | 'backfired' | 'reversed' | 'expired';
  handledAbsWeek?: number;
  outcome?: string;
}

/** r64：ATRL Games「Album Survivor / 金曲幸存者」——专辑发行满 1 周后逐轮投票淘汰曲目，最后留下的曲目成为冠军 */
export interface CommunitySurvivor {
  id: string;
  releaseId: string;
  artistId: string;
  artistName: string;
  albumTitle: string;
  alive: string[];
  eliminated: { trackId: string; title: string; round: number }[];
  round: number;
  startedAbsWeek: number;
  lastRoundAbsWeek: number;
  savedRound?: number;
  winnerTrackId?: string;
  winnerTitle?: string;
  finishedAbsWeek?: number;
  log: string[];
}
export interface CommunityPrediction {
  id: string;
  releaseId: string;
  title: string;
  artistName: string;
  kind: 'single' | 'album';
  predictedLo: number;
  predictedHi: number;
  hype: number;
  createdAbsWeek: number;
  createdYear: number;
  createdWeek: number;
  actualPeak?: number | null;
  actualUnits?: number;
  grade?: PredictionGrade;
  gradedAbsWeek?: number;
  // r61：HDD 风格首周销量预测区间（旧存档预测记录缺省视为未记录）
  predictedUnitsLo?: number;
  predictedUnitsHi?: number;
  unitsGrade?: 'hit' | 'over' | 'under';
}
export interface Boomerang {
  id: string;
  createdAtAbsWeek: number;
  expiresAbsWeek: number;
  artistId: string;
  sourceReleaseId: string;
  sourceTitle: string;
  kind: 'single' | 'album';
  targetTitle: string;
  targetArtist: string;
  targetPeak: number;
  targetPos: number;
  status: 'watching' | 'hit' | 'dodged' | 'expired';
  nextReleaseId?: string;
  resolvedAbsWeek?: number;
}
export interface CommunityBestOfPick {
  category: string; // Album of the Year / Record of the Year / Song of the Year / Best New Artist
  title: string; artist: string; releaseId?: string; isPlayer: boolean; score: number; note: string;
}
export interface CommunityBestOf { year: number; picks: CommunityBestOfPick[]; playerWins: number; }

export interface CommunityState {
  threads: CommunityThread[];
  predictions: CommunityPrediction[];
  boomerangs: Boomerang[];
  nicknames: Record<string, { labels: string[]; updatedAbsWeek: number }>;
  rates?: Record<string, {
    score: number; updatedAbsWeek: number;
    // r61：Rate 2.0——逐曲评分 / 有效选票数 / 最高与最低曲（旧存档只含 score / updatedAbsWeek，缺省字段安全忽略）
    ballots?: number; topTrack?: string; topScore?: number; lowTrack?: string; lowScore?: number;
    trackScores?: { trackId: string; title: string; score: number; filler?: boolean; special?: '11' | '0' }[];
  }>;
  bestOf?: CommunityBestOf[]; // r61：每年第 52 周结算的 ATRL Best Of / Grammys 年度盘点
  tea?: CommunityTea[]; // r64：Insider Tea 爆料楼
  survivors?: Record<string, CommunitySurvivor>; // r64：Album Survivor（key: releaseId）
  lastTeaAbsWeek?: number; // r64：上次生成爆料茶楼的周（冷却）
  fanPushUses: Record<string, number>;
  fanWarUses: Record<string, number>;
  antiBlackUntil: Record<string, number>;
  seenKeys: string[];
  lastWeekSync?: number;
  boomerangHits?: number;
  boomerangDodges?: number;
}

/* ------------------------------- 格式电台榜（r71） ------------------------------- */

export type FormatChartId = 'pop' | 'country' | 'rhythmic' | 'rock' | 'adult' | 'latin' | 'dance' | 'gospel' | 'jazz';

export interface FormatAirplayRow {
  id: string;            // releaseId（玩家）或 rivalId（对手）
  isPlayer: boolean;
  releaseId?: string;
  rivalId?: string;
  title: string;
  artist: string;
  labelName: string;
  genre: GenreId;
  audienceM: number;     // 本周该格式电台听众（百万）
  spins?: number;        // 玩家：逐台合计播放次数（对手仅估算听众）
  pos: number;
  lastPos: number | null;
  peak: number;
  weeks: number;
  recurrent?: boolean;
}

export interface FormatAirplayChart {
  id: FormatChartId;
  name: string;
  short: string;
  icon: string;
  desc: string;
  recurrentNote: string;
  rows: FormatAirplayRow[];
  recurrent: FormatAirplayRow[];
}

export interface FormatAirplayStat {
  weeks: number;
  peak: number;
  lastPos: number | null;
  lastSeenAbs: number;
  recurrent?: boolean;
}

export interface FormatAirplayState {
  absWeek: number;
  year: number;
  week: number;
  charts: FormatAirplayChart[];
  stats: Record<string, FormatAirplayStat>;
}

/* --------------------------------- r78：AI 音乐与流媒体治理 --------------------------------- */

/** 企划上的 AI 制作辅助信息（r78：AI 编曲/混音/母带辅助与生成式共创；旧存档缺省 = 纯人工） */
export interface AiProjectInfo {
  modelId: string;
  modelName: string;
  kind: 'assist' | 'cocreate';
  route: 'licensed';
  humanShare: number;      // 0–100 人类贡献估算
  appliedAbsWeek: number;
  setupFee: number;
  weeklyMult: number;      // 应用后周成本相对原预算的系数（已写入 project.weeklyCost，仅展示）
}

/** AI 翻唱使用的声音/声纹授权信息 */
export interface AiVoiceInfo {
  kind: 'self' | 'licensed' | 'unlicensed';
  name: string;
  licensed: boolean;
  royaltyShare: number;    // 声音授权分成（占流媒体收入）
}

/** 作品级 AI 元数据（r78：AI 辅助 / 全 AI 生成 / AI 翻唱；旧存档缺省 = 纯人工作品） */
export interface ReleaseAiInfo {
  mode: 'assisted' | 'generative' | 'voice_cover';
  modelId: string;
  modelName: string;
  route: 'licensed' | 'unlicensed';
  disclosure: boolean;     // 发行时是否主动标注 AI（DDEX / 平台 AI Credits）
  humanShare: number;      // 0–100 人类作者贡献估算（格莱美/榜单门槛）
  rightsShare: number;     // 授权模型 / 声音池分成（从流媒体收入中扣除）
  sourceReleaseId?: string;
  sourceTitle?: string;
  voice?: AiVoiceInfo;
  buzz?: number;           // AI 翻唱声线新鲜度倍率（前 8 周衰减）
  createdAbsWeek?: number;
  flagged?: boolean;       // 是否被平台检测/标记
  autoLabeled?: boolean;   // 被平台强制补标（隐瞒披露）
  detectedAbsWeek?: number;
  removed?: boolean;       // 被平台下架 / 停付
  removedAbsWeek?: number;
  strikes?: number;
  finesPaid?: number;
  lastAction?: string;
}

/** 已签署的 AI 训练/声音/生成授权交易（r78） */
export interface AiCatalogLicense {
  id: string;
  offerId: string;
  name: string;
  icon: string;
  signedAbsWeek: number;
  signedYear: number;
  trackCount: number;
  artistIds: string[];
  upfrontGross: number;
  companyShare: number;
  companyUpfront: number;
  annualRoyalty: number;
  lastPaidAbsWeek: number;
  payments: number;
}

/** AI 音乐侵权/声音克隆诉讼（r78：未授权路线累计风险触发；和解或应诉） */
export interface AiLawsuitRecord {
  id: string;
  filedAbsWeek: number;
  year: number;
  claims: number;          // 涉诉作品数
  maxStatutory: number;    // 法定赔偿上限（每首 $150,000）
  settlementOffer: number;
  status: 'pending' | 'settled' | 'won' | 'lost';
  releaseIds: string[];
  titles: string[];
  resolvedAbsWeek?: number;
  note?: string;
}

/** r78：AI 音乐全局状态（旧存档懒初始化） */
export interface AiMusicState {
  exposure: number;        // 未授权 AI 使用累计风险点（达到阈值触发诉讼）
  licenses: AiCatalogLicense[];
  lawsuits: AiLawsuitRecord[];
  totalTrainingIncome: number;
  totalFines: number;
  legalShieldUntilAbsWeek?: number; // 和解后的授权框架保护期（风险点减半）
  unlicensedBanUntilAbsWeek?: number; // 败诉禁令期（禁止再发行未授权 AI 作品）
  totalAiReleases?: number;
}

/* --------------------------------- r80：超级粉丝经济（会员订阅 / D2C 掉落 / VIP 体验 / 粉丝众筹） --------------------------------- */

export type FanClubTierId = 'supporter' | 'superfan' | 'vip';
export type FanClubChannelId = 'official' | 'platform' | 'd2c';

export interface FanClubWeeklyLog {
  absWeek: number; year: number; week: number;
  members: number; added: number; churned: number; gross: number; net: number; engagement: number;
}

/** 艺人会员俱乐部（按月费/年费折算的周结算；旧存档缺省 = 未开通） */
export interface FanClubMembershipState {
  active: boolean;
  tierId: FanClubTierId;
  channelId: FanClubChannelId;
  price: number;              // 当前月费等价（当年美元，保留 .99 心理定价）
  members: number;            // 付费会员数
  startedAbsWeek: number;
  engagement: number;         // 0–100 专属内容/互动新鲜度
  lastContentAbsWeek?: number;
  lastReleaseBoostAbsWeek?: number; // 最近一次因新作自动加 engagement 的 releaseAbsWeek（避免重复）
  lastPlanChangeAbsWeek?: number;
  lastGross?: number;
  lastRevenue?: number;
  lastChurn?: number;
  lastAdded?: number;
  totalGross?: number;
  totalRevenue?: number;
  totalChurned?: number;
  weeklyLog?: FanClubWeeklyLog[];
}

/** 一次性 D2C 粉丝限定掉落记录 */
export interface FanDropRecord {
  id: string;
  dropId: string;
  name: string;
  icon: string;
  absWeek: number;
  year: number;
  qty: number;
  sold: number;
  unitPrice: number;
  unitCost: number;
  gross: number;
  net: number;          // 扣除平台/支付/履约后的分成前净额
  companyRevenue: number;
  profit: number;       // companyRevenue − 制作成本
  soldOut: boolean;
  backlash: boolean;
}

/** 一次性 VIP 粉丝体验记录 */
export interface FanExperienceRecord {
  id: string;
  experienceId: string;
  name: string;
  icon: string;
  absWeek: number;
  year: number;
  slots: number;
  sold: number;
  price: number;
  gross: number;
  cost: number;
  companyRevenue: number;
  profit: number;
  energyCost: number;
  fillRate: number;
}

/** 粉丝众筹 / 预购活动（全有或全无） */
export interface FanCampaignRecord {
  id: string;
  templateId: string;
  name: string;
  icon: string;
  absWeek: number;
  year: number;
  startAbsWeek: number;
  endAbsWeek: number;
  weeksLeft: number;
  goal: number;
  pledged: number;
  backers: number;
  weeklyPledge?: number;
  status: 'active' | 'funded' | 'failed';
  resolvedAbsWeek?: number;
  setupCost: number;
  platformFee: number;
  fulfillmentRate: number;
  resultNote?: string;
  expectedTotal?: number;
  avgPledge?: number;
  durationWeeks?: number;
}

/** 艺人级超级粉丝状态（懒初始化；旧存档缺省安全） */
export interface ArtistSuperfanState {
  membership?: FanClubMembershipState | null;
  drops?: FanDropRecord[];
  experiences?: FanExperienceRecord[];
  campaigns?: FanCampaignRecord[];
  cooldowns?: Record<string, number>;
  dropWeeks?: number[];
  totalRevenue?: number;   // 公司实收累计（会员 + 掉落 + 体验 + 众筹）
  totalGross?: number;     // 粉丝端流水累计
}

/* --------------------------------- r82：版权曲库投资与运营 --------------------------------- */

export type CatalogRights = 'master' | 'publishing' | 'both';
export type CatalogTier = 'standard' | 'premium' | 'iconic';
export type CatalogFundingMode = 'cash' | 'fund' | 'debt';
export type CatalogSellerType = 'artist' | 'estate' | 'indie' | 'fund' | 'major';
export type CatalogActionId = 'remaster' | 'sync' | 'social' | 'reissue' | 'audit';

/** 曲库隐藏问题：未做全面尽调时不会提前暴露，交割后按真实情况结算 */
export interface CatalogHiddenIssues {
  npsOverstatement: number; // 卖方虚增年化净收入比例（0–0.30）
  hiddenLiability: number;  // 未披露版税 / 诉讼 / 补缴负债（美元）
  termination: boolean;     // 美国版权终止权（§203/304）风险
  terminationYears: number; // 收购后多少年触发
  terminationShare: number; // 触发后损失的年化 NPS 比例（0.35–0.55）
}

export interface CatalogListing {
  id: string;
  cycle: number;
  name: string;
  icon: string;
  seller: string;
  sellerType: CatalogSellerType;
  rights: CatalogRights;
  genre: GenreId;
  eraFrom: number;
  eraTo: number;
  songs: number;
  hits: number;
  tier: CatalogTier;
  disclosedNps: number; // 卖方披露年化净收入（可能虚增）
  trueNps: number;      // 真实年化净收入（全面尽调后可见）
  askMultiple: number;  // 卖方要价倍数（相对披露 NPS）
  askPrice: number;     // 卖方要价
  trend: number;        // 年化自然趋势（-0.05..+0.06）
  concentration: number; // Top 曲目收入集中度（0.12..0.65）
  volatility: number;   // 季度波动
  flagship?: boolean;
  hidden: CatalogHiddenIssues;
  ddLevel: 0 | 1 | 2;
  description: string;
  expiresAbsWeek: number;
}

export interface CatalogBuyoutOffer {
  price: number;
  buyer: string;
  expiresAbsWeek: number;
  premium: number; // 相对当前公允价值的溢价
}

export interface CatalogHolding {
  id: string;
  listingId: string;
  name: string;
  icon: string;
  rights: CatalogRights;
  genre: GenreId;
  tier: CatalogTier;
  sellerType: CatalogSellerType;
  eraFrom: number;
  eraTo: number;
  songs: number;
  hits: number;
  flagship?: boolean;
  acquiredAbsWeek: number;
  acquiredYear: number;
  weeksHeld: number;
  purchasePrice: number; // 资产交易价（100% 权利）
  closingCost: number;   // 法律 / 尽调 / 交割费用（当期费用）
  equityInvested: number; // 公司自有现金投入（首付 + 交割费）
  fundingMode: CatalogFundingMode;
  debt: number;          // 曲库抵押贷款余额
  debtRate: number;      // 年利率
  debtDueAbsWeek: number; // 贷款到期周（5 年 bullet）
  fundShare: number;     // 联合投资时基金份额（0.4）
  fundCapital: number;   // 基金出资额
  baseAnnualNps: number; // 收购时真实年化净收入
  currentAnnualNps: number; // 当前年化运行率（含永久提升，不含临时 boost）
  trend: number;
  concentration: number;
  volatility: number;
  entryMultiple: number; // 交易价 ÷ 真实年化 NPS
  ddLevel: 0 | 1 | 2;
  totalGrossIncome: number;
  totalIncome: number;    // 公司累计收到的曲库净收入（已扣基金分成与管理费，未扣贷款利息）
  totalInterest: number;
  totalFundFees: number;
  totalActiveSpend: number;
  totalExtraLoss: number; // 隐藏负债等一次性损失
  lastWeekIncome: number;
  lastWeekGross: number;
  oneTimeIncome: number;  // 已确认待下周入账的一次性收入（同步/再版等）
  boostPct: number;       // 临时收入加成
  boostUntilAbsWeek: number;
  cooldowns?: Partial<Record<CatalogActionId, number>>;
  terminationAbsWeek?: number;
  terminationShare?: number;
  terminated?: boolean;
  covenantWeeks?: number;
  buyoutOffer?: CatalogBuyoutOffer | null;
}

export interface CatalogRealizedSale {
  id: string;
  name: string;
  icon: string;
  rights: CatalogRights;
  tier: CatalogTier;
  acquiredYear: number;
  soldYear: number;
  heldWeeks: number;
  purchasePrice: number;
  equityInvested: number;
  saleValue: number;
  netProceeds: number;
  totalIncome: number;
  totalInterest: number;
  totalActiveSpend: number;
  totalExtraLoss: number;
  profit: number;
  moic: number;
  reason: 'market' | 'offer' | 'maturity' | 'covenant';
  note?: string;
}

export interface CatalogInvestState {
  cycle: number;
  nextRefreshAbsWeek: number;
  listings: CatalogListing[];
  holdings: CatalogHolding[];
  realized: CatalogRealizedSale[];
}

/* ----------------------------- r84：品牌代言与商务经纪 ----------------------------- */

export type EndorseCategory = 'softdrink' | 'snack' | 'retail' | 'auto' | 'beauty' | 'fashion' | 'sportswear' | 'denim' | 'finance' | 'tech' | 'energy' | 'phone' | 'stream' | 'social' | 'dtcbeauty' | 'ev' | 'luxury' | 'sneaker' | 'kbeauty' | 'latam';
export type EndorseDealType = 'campaign' | 'ambassador' | 'collab';

export interface EndorseOffer {
  id: string;
  artistId: string;
  brandId: string;
  brandName: string;
  brandIcon: string;
  brandTier: 1 | 2 | 3;
  category: EndorseCategory;
  categoryName: string;
  dealType: EndorseDealType;
  title: string;
  desc: string;
  termWeeks: number;
  guaranteedFee: number; // 合约保底总额（代言费 / 广告战役制作费 / 联名保底；年代美元）
  signingBonus: number;  // 签约时一次性支付（按公司商务分成入账）
  weeklyFee: number;     // 每周支付（公司分成前）
  royaltyRate: number;   // 联名销售分成比例（campaign/ambassador 为 0）
  exclusivityCategory: EndorseCategory | null; // 品类独家；广告战役非独家
  moralityClause: boolean; // 道德条款
  energyPerWeek: number;
  stressPerWeek: number;
  famePerWeek: number;
  buzzPerWeek: number;
  fansPctPerWeek: number;
  publicRepPerWeek: number;
  fitScore: number;
  expiresAbsWeek: number;
  createdAbsWeek: number;
  haggleUsed?: boolean;
  originalGuaranteedFee?: number;
  renewal?: boolean;
}

export interface ActiveEndorsement {
  id: string;
  offerId: string;
  artistId: string;
  brandId: string;
  brandName: string;
  brandIcon: string;
  category: EndorseCategory;
  categoryName: string;
  dealType: EndorseDealType;
  title: string;
  termWeeks: number;
  weeksLeft: number;
  startedAbsWeek: number;
  guaranteedFee: number;
  signingBonus: number;
  weeklyFee: number;
  royaltyRate: number;
  exclusivityCategory: EndorseCategory | null;
  moralityClause: boolean;
  energyPerWeek: number;
  stressPerWeek: number;
  famePerWeek: number;
  buzzPerWeek: number;
  fansPctPerWeek: number;
  publicRepPerWeek: number;
  fitScore: number;
  totalPaid: number;     // 已按公司分成实际入账（含联名分成）
  royaltyEarned: number; // 其中联名销售分成（公司入账）
  suspended?: number;    // 道德条款审查累计周数；连续 2 周触发品牌方解约
}

export interface EndorsementHistoryItem {
  id: string;
  brandId: string;
  brandName: string;
  artistId: string;
  artistName: string;
  title: string;
  dealType: EndorseDealType;
  startedYear: number;
  endedYear: number;
  weeks: number;
  totalPaid: number;
  royaltyEarned: number;
  fitScore: number;
  endReason: 'completed' | 'morality' | 'artist_left' | 'artist_rehab' | 'buyout';
}

export interface EndorsementState {
  offers: EndorseOffer[];
  active: ActiveEndorsement[];
  history: EndorsementHistoryItem[];
  nextOfferAbsWeek: number;
  lastRefreshAbsWeek: number;
  totalEarned: number;
}

export interface GameState {
  version: number;
  bankLoan?: BankLoan | null; // r57：银行授信与贷款（同一时间最多一笔未还清）
  community?: CommunityState; // r59：乐迷社区（旧存档缺省时懒初始化）
  formatAirplay?: FormatAirplayState; // r71：美国格式电台榜（Pop/Country/Rhythmic/Rock/Adult/Latin/Dance/Gospel/Jazz Airplay）
  lastTaxAuditAbsWeek?: number; // r64：上一次税务稽查触发的绝对周（52 周冷却；旧存档缺省安全）
  saveId: string;
  createdAt: number;
  seed: number;
  rngState: number;
  difficulty: Difficulty;
  sandbox: boolean;
  startYear: number;
  label: {
    name: string;
    color: string;
    logo: number;
    fame: number; // 厂牌声望 0-100
    cash: number;
    totalRevenue: number;
    totalCosts: number;
    totalUnits: number;
    totalNo1: number;
    peakCash: number;
  };
  date: { year: number; week: number; absWeek: number };
  seq: number;
  imprints: Imprint[];
  artists: Artist[];
  alumni: Artist[];
  projects: Project[];
  releases: Release[];
  producers: Producer[];
  producersRefreshAbsWeek: number;
  staffCandidates: StaffCandidate[];
  staff: StaffMember[];
  officeLevel: number;
  bookings: {
    offers: BookingOffer[];
    autoAcceptedThisWeek: number;
  };
  radioMarket: {
    offers: RadioOffer[];
    owned: OwnedRadioGroup[];
    nextOfferAbsWeek: number;
  };
  tours: Tour[];
  merch: MerchLine[];
  syncOffers: SyncOffer[];
  historyEvents: string[]; // 已触发的年代史实事件 id
  scoutPool: ScoutCandidate[];
  scoutRefreshAbsWeek: number;
  rivals: {
    labels: RivalLabel[];
    artists: RivalArtist[];
    activeSingles: RivalRelease[];
    activeAlbums: RivalRelease[];
    season: number;
    worldVersion?: number; // r46：对手世界版本（2 = 5 巨无霸 / 10 大型 / 20 中等地区 / 30 初创 梯队世界，用于旧存档一次迁移）
    singleCalV?: number; // r100.5：对手单曲强度校准版本（旧存档在榜对手单曲一次性 ×0.62 并封顶 1.45；新档生成即为 1）
    dominance?: number; // r46：对手 AI 对玩家行业统治力的响应压力 EMA（0-1，越高越会加大投入并由巨无霸发动王牌反击）
    lastCounterAbs?: number; // r46：上次巨无霸王牌反击的绝对周（冷却用）
    lastCounterSingleAbs?: number; // r53：上次针对玩家单曲榜的巨头狙击周
    lastCounterAlbumAbs?: number; // r53：上次针对玩家专辑榜的巨头狙击周
    lastCounterNewsAbs?: number; // r53：上次巨头狙击新闻周（避免连续每周刷屏）
    // r62：对手商业手段与盘外招
    lastTacticNewsAbs?: number; // 上次对手手段新闻周（冷却，避免刷屏）
    lastDirtyTrickAbs?: number; // 上次针对玩家的盘外招周（冷却）
    lastDirtyTrickInfo?: { absWeek: number; year: number; week: number; labelId: string; labelName: string; kind: string; label: string; targetTitle: string; targetReleaseId?: string; summary: string };
    upcoming?: RivalUpcoming[]; // r1020：大牌发片预警排期（3–10 周后落地）
  };
  reviews: ReviewRecord[];
  news: NewsItem[];
  pendingEvents: PendingEvent[];
  resolvedEvents: ResolvedEvent[];
  worldMods: WorldModifier[];
  automation: AutomationSettings;
  charts: {
    lastSingles: ChartRow[];
    lastAlbums: ChartRow[];
    lastWeekAbs: number;
    weeklyArchive: WeekArchive[];
    archiveUS?: Record<string, string>; // 美国 Hot 100 / Billboard 200 周榜年度归档（紧凑字典编码 + LZ Base64 压缩，永久留存全部周榜）
    fillRuns?: Record<string, { absWeek: number; pos: number; points: number }[]>; // r89：补满榜位的虚构单曲 / 专辑也各自保存名次 + 点数序列（最多 120 周）
    years: Record<string, YearArchive>;
    decades: Record<string, DecadeArchive>;
    yearEndSnapshots?: Record<string, YearEndSnapshot>; // r83：已封存待年末公布的榜期快照（年末归档后删除）
    yearEndV2?: boolean; // r83：Billboard 式跨年榜期与 Top 100/200 年榜迁移标记
  };
  accumulators: {
    year: number;
    decade: number;
    singles: Record<string, AccumEntry>;
    albums: Record<string, AccumEntry>;
    decadeSingles: Record<string, AccumEntry>;
    decadeAlbums: Record<string, AccumEntry>;
    chartYearStartAbsWeek?: number; // r83：当前榜期起始 absWeek
    chartYearWeeks?: number;        // r83：当前榜期已累计周数
  };
  allTimeSingles: Record<string, AllTimeEntry>; // Hot 100 历史总榜（1958 年起）
  records: PlayerRecords;
  finance: {
    lastWeek: FinanceReport | null;
    history: { absWeek: number; year: number; week: number; cash: number; net: number; revenue: number; costs: number; lines?: FinanceWeekLine }[];
    yearly?: FinanceYearLedger[]; // 年度财务台账（详细财报 / 历年走势）
    monthToDateNet?: number;
    ledger?: { cash: number; costs: number; revenue: number }; // r64：上周收盘时的现金/累计收支基线，用于把玩家在周推进前的一次性支出（签约/制作/营销等）计入下周财报
  };
  summaries: YearSummary[];
  financeMeetings?: FinanceMeeting[]; // r1020：年度财务大会记录（每年一份，老板可拍版/修改）
  regionOps?: Record<string, RegionOp>; // 各地区当地合作 / 分公司
  regionCharts?: RegionChartSnapshot[]; // 日本 Oricon 与韩国销量榜的周榜历史（保留最近约 3 年）
  regionChartsMeta?: Record<string, { lastPos: number; lastAbs: number; peak: number; weeks: number; units?: number; ukDecline?: number; ukAcr?: boolean; ukFirstAbs?: number }>; // 地区榜在榜追踪（r68：units 存上周原始榜分、uk* 为 UK ACR 状态）
  regionSeason?: Record<string, Record<string, { t: string; a: string; u: number; w: number; p: number; pl?: 1; rid?: string; ai?: string; g?: number; at?: number }>>; // 地区榜年内累计（供年末年榜归档）
  regionChartsArchive?: Record<string, string>; // 7 市场 18 榜周榜年度归档（key: region:kind:year，LZ 压缩紧凑编码，永久留存）
  regionChartsWeeks?: Record<string, number[]>; // 各榜各年归档的周次 absWeek 索引（key: region:kind:year）
  regionArtistBest?: Record<string, { title: string; artist: string; isPlayer: boolean; peak: number; weeks: number; units: number; year: number }>; // 各艺人各地区榜历史最佳（不受周榜归档影响）
  regionNo1Weeks?: Record<string, number>; // 旗下作品各地区榜冠军周数（key: region:kind）
  regionSeasonYear?: number;
  regionChartSeason?: Record<string, Record<string, number>>; // 各地区榜单年内累计（key: region:kind:releaseId -> points）
  regionChartPeaks?: Record<string, { title: string; artist: string; artistId?: string; isPlayer: boolean; peak: number; weeks: number; year: number }>; // 年内最佳
  lastSeenEraId: string;
  lastSeenSummaryYear: number | null;
  eraTransitionPending?: string | null;
  onboarding: { dismissed: boolean; step: number };
  settings: { hints: boolean; autosave: boolean };
  gameOver?: { reason: string; year: number; week: number } | null;
  initialCash: number;
  acquisitions?: { id: string; targetId: string; name: string; kind: string; kindLabel: string; year: number; week: number; cost: number; catalogIncome: number; friendlyStations: number; artists: string[]; staff: string[]; radioName?: string; integrateUntilAbsWeek?: number; hiddenDebt?: number }[]; // 并购记录
  acquiredCatalogIncome?: number; // 并购继承的曲库版权每周净收入
  friendlyStations?: number; // 继承的友好电台数量
  localScene?: LocalSceneState; // 本地乐坛持续推演状态（7 市场本地艺人/厂牌/作品）
  regionYearArchives?: Record<string, RegionChartEntry[]>; // 各地区榜单年榜归档（key: region:kind:year）
  storeDiscounts?: { id: string; scope: DiscountScope; label: string; pct: number; weeksLeft: number; totalWeeks: number; startedAbsWeek: number }[]; // 全品类折扣（周边/D2C/捆绑/巡演/全店）
  discountCooldowns?: Record<string, number>; // 折扣冷却到期周（key: scope 或 release:id）
  // 旧存档兼容：japanPlans / renpatsu（r64 已移除日本连发企划，旧字段忽略不读取）
  units?: SpecialUnit[]; // 限定组合（2–4 位旗下艺人临时组队，活动期内录制全球发行的合作单曲）
  ddResults?: Record<string, { hiddenDebt: number; absWeek: number }>; // 并购尽职调查结果
  mfgLevel?: number; // 外包代工制造体量等级 0-5（体量议价）
  idolShow?: IdolShowStore; // 美国偶像式选秀
  criticsPolls?: Record<string, CriticsPoll>; // 年度乐评榜归档（按年份）
  awardsSeason?: AwardsSeason; // r64：当年颁奖季（提名已公布、年末颁奖礼待揭晓）
  pendingAwardCeremonies?: { year: number; body: 'grammy' | 'vma' | 'ama'; shows: AwardResult[]; targetAbsWeek: number; applied?: boolean }[]; // r98：按真实日期错开颁奖礼（格莱美 2 月 / VMA 9 月 / AMA 11 月），不再年末同时揭晓
  chartToolsUsed?: Record<string, number>; // 冲榜工具箱使用次数（key: releaseId:toolId）
  channelDeals?: { distributor?: string; platform?: string; ecommerce?: string }; // 渠道与平台合约：实体经销商 / 流媒体平台 / 网购电商
  channelDealCooldown?: Record<string, number>; // 渠道更换冷却（到期周）
  songVault?: VaultTrack[]; // 艺人曲库：从专辑移出的未采用歌曲（可再收录/用于精选集）
  songwriters?: Songwriter[]; // 外援词曲作者名录（懒生成，兼容旧存档）
  marketPlays?: MarketPlayStore; // 市场打法与档期正面对撞记录（r40；懒初始化，兼容旧存档）
  aiMusic?: AiMusicState; // r78：AI 音乐与流媒体治理（懒初始化，旧存档兼容）
  catalogInvest?: CatalogInvestState; // r82：版权曲库投资与运营（懒初始化，旧存档兼容）
  endorsements?: EndorsementState; // r84：品牌代言与商务经纪（懒初始化，旧存档兼容）
  syncBusiness?: SyncBusinessState; // r85：正式音乐同步授权（Major Sync Briefs / 授权期 / 后端版税 / 品类独家）
  fanOps?: FanOpsState; // r86：流媒体时代粉圈打投作战室（组织度 / 疲劳 / 平台监控 / 论坛打法）
}
