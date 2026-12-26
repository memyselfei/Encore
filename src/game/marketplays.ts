/* r40 市场规则与商战手段（真实音乐产业打法 × 7 大市场）：
 * - MARKET_RULES：七大市场的榜单口径、购买习惯、听众偏好、宣发主战场、常用手段、风险禁忌、年代演变（来自公开规则/行业报告/论坛社区玩家经验整理，详见 docs/MARKET_RESEARCH_R40.md）。
 * - MARKET_PLAYS：37 种真实商战打法，全部有实际游戏效果：地区销量/流媒体加成（可叠加）、全国电台 momentum、实体多版本（接入原本闲置的 regionEditions）、
 *   流媒体/销量 boost、粉丝/口碑变化、公司与艺人冷却、过度使用反噬、以及「档期正面对撞 / 精选正撞」对手联动对撞系统（滨崎步 A BEST × 宇多田光 Distance 型）。
 * - 兼容旧存档：marketPlays 懒初始化；新增 Release.regionBoosts 地区加成池按周倒计时。
 */
import type { Artist, GameState, GenreId, Release, RivalRelease } from './types';
import { clamp, stateRng, type Rng } from './rng';
import { dollarScale } from './eras';
import { applySalesBoost, applyStreamBoost, createSingleRelease, news, findArtistById, releasePromoWindow } from './releases';
import { addFans } from './artists';
import { hasPhysicalFormat, japanBaiqiOf } from './regioncharts';
import { bumpRegionPop, regionTaste, REGIONS } from './global';
import { rivalArtistName, rivalLabelOf, RIVAL_SINGLE_STRENGTH_CAL } from './rivals';
import { unsingledTracks } from './projects';

export type PlayMarketId = 'us' | 'uk' | 'europe' | 'japan' | 'korea' | 'latam' | 'anz' | 'global';

export const PLAY_MARKETS: { id: PlayMarketId; name: string; flag: string; note: string }[] = [
  { id: 'us', name: '美国', flag: '🇺🇸', note: '电台格式 + 电视首秀 + 彩胶多版本 + 惊喜空降 + Fan Pack + 同步曝光 + 纳什维尔体系' },
  { id: 'uk', name: '英国', flag: '🇬🇧', note: '圣诞冠军 + 音乐媒体战 + 音乐节压轴 + 慈善单曲 + 三格式实体单曲' },
  { id: 'europe', name: '欧洲大陆', flag: '🇪🇺', note: '欧视大赛 + 本地语言版 + 圣雷莫 + 夏季音乐节巡演' },
  { id: 'japan', name: '日本', flag: '🇯🇵', note: '握手会/特典 + 多版本 CD + 剧集动画联动 + 卡拉OK/着うた + 租赁店 + 歌番组 + 精选正撞' },
  { id: 'korea', name: '韩国', flag: '🇰🇷', note: '粉丝签售 + 小卡多版本 + 音乐节目打歌 + 音源榜先行 + K-pop 本地化出海 + 年末颁奖舞台' },
  { id: 'latam', name: '拉丁美洲', flag: '🌎', note: '双语跨界 + 短视频舞蹈挑战 + 电视综艺 + 西语电视网/电台联播' },
  { id: 'anz', name: '澳新', flag: '🌏', note: 'Triple J / Unearthed + 酒馆巡演与音乐节 + 商业电台晨间秀' },
  { id: 'global', name: '全球对撞', flag: '⚔️', note: '档期正面对撞：与对手年度大片同周硬碰硬，把话题做成全民事件' },
];

export function playMarketName(id: PlayMarketId): string {
  return PLAY_MARKETS.find((m) => m.id === id)?.name ?? id;
}
export function playMarketFlag(id: PlayMarketId): string {
  return PLAY_MARKETS.find((m) => m.id === id)?.flag ?? '🌐';
}

/* ---------------------------------- 市场规则图鉴 ---------------------------------- */

export interface MarketRuleProfile {
  id: Exclude<PlayMarketId, 'global'>;
  name: string;
  flag: string;
  tagline: string;
  chart: string;
  formulas: string;
  buying: string;
  taste: string;
  promo: string;
  tactics: string[];
  pitfalls: string[];
  eras: { label: string; text: string }[];
  community: string;
}

export const MARKET_RULES: MarketRuleProfile[] = [
  {
    id: 'us', name: '美国', flag: '🇺🇸', tagline: '全球最大的英语唱片市场：电台、流媒体、巡演与实体收藏四条腿走路，规则每一次改动都重塑行业。',
    chart: 'Hot 100 将电台、数字销量与流媒体按年代公式折算；Billboard 200 计入纯销 + TEA 10:1 + SEA（2014 起；2018 调整权重、2024 纳入官方 MV 流媒体、2026 单曲榜再改折算；2027 起专辑 SEA 1,000 付费 / 1,500 广告与视频流，YouTube 回归）。1991-05-25 至 2009-11-28 曾执行目录专辑规则（发行超过 18 个月、跌出前 100 且无在播单曲的老专辑退出主榜），2009-12-05 起取消；榜单以 Nielsen/SoundScan 条形码实销（1991 起）为基础。',
    formulas: '电台是唯一计入 Hot 100 的市场：乡村/ Americana 在乡村电台长销慢热，说唱/陷阱主要吃美国本土，青少年偶像不讨电台 DJ 喜欢。Hot 100 与 Billboard 200 均按真实消费折算，不认“纯粉丝囤货”的无限版本。ATRL 2025-12 帖确认：2026-01-17 起 Billboard 200 消费单位 = 1,000 付费 / 2,500 广告或视频流（此前 1,250/3,750），Hot 100 付费:广告流权重比从 1:3 收窄到 1:2.5，付费流 100 次 / 广告流 250 次 / 程序化被动 400 次 = 1 单位；2026 年 YouTube 因权重分歧暂停报送，视频流暂不计入 Hot 100。2026-11-09 Billboard 再宣布 2027-01-16 起付费:广告流权重收窄至 1:1.5（付费 100 / 广告 150 / 视频 150 / 被动 250），YouTube 恢复报送；专辑 SEA 1,000 付费 / 1,500 广告与视频流 = 1 张。Recurrent 规则：1991-11-30 前无强制转出；1991 启用 20 周/#20 后于 1992 年春放宽至 20 周/#50；2015-12-05 加 52 周/#25；2025-10-25 改为 20/#50、26/#25、52/#10、78/#5 四档，且只移除“下滑中”的歌曲（节日经典与仍在加播的乡村热单可留榜）。Billboard 200 目录专辑规则：1991-05-25 至 2009-11-28 期间超过 18 个月 + 跌出前 100 + 无在播单曲退出主榜，2009-12-05 起取消（无 Recurrent 强制转出）。RIAA 认证：单曲 2013-05-09 起点播流计入（2013–2015 100 流/单位，2016-02-01 起 150 流/单位）；专辑 2016-02-01 起销量×多碟 + TEA 10:1 + SEA 1,500 流/单位（此前只计销量×多碟）；程序化被动流不计。历史时间线：点唱机 1957 停刊点唱机榜、1958–59 被逐出 Hot 100（1959 起不计）；1998-12-05 起取消商业单曲限制（airplay-only / album cuts）；2005-02-12 加入数字下载；2013-03-02 加入 YouTube 视频流；2026-01 底 YouTube 暂停报送；2027-01-16 YouTube 回归。',
    buying: '1970s 黑胶/卡带 → 1980s 卡带+MTV → 1991 SoundScan 后 CD 黄金期（1999 峰值）→ 2000s 数字下载/iTunes → 2010s 流媒体 + 彩胶复兴 → 2020s 流媒体主导、黑胶与多版本实体成为超级粉丝收藏品。',
    taste: '美国是潮流策源地：摇滚、R&B/灵魂、嘻哈、乡村、流行轮番主导；00s R&B/嘻哈鼎盛，10s 流媒体与乡村回流，20s 拉丁/雷鬼与乡村持续走强。乡村有独立且忠诚的电台/卖场体系；嘻哈在流媒体和城市电台强。',
    promo: '① 电台格式集中投放（Top 40 / Country / Urban / Rock / AC / AAA）是核心，但付费换播（payola）违法；② 电视现场首秀（SNL、深夜秀、颁奖礼）；③ 电影/广告/游戏同步与原声带；④ 流媒体歌单/TikTok 挑战；⑤ 巡演与周边；⑥ 实体零售独家（Target/Walmart/独立店彩胶）。',
    tactics: ['① 全国电台格式集中投放（合法 plugger，不碰 payola）', '② 彩胶多版本 + 独立店/零售独家（2010s 起）', '③ 惊喜空降：零预热直接上线，省宣传费换流媒体爆发（2013 后）', '④ 电视现场首秀：SNL/深夜秀/颁奖礼开场', '⑤ 官方 Fan Pack：2023 起 Billboard 允许每张专辑最多 2 款“周边+实体”组合，且单件必须单独售卖', '⑥ 电影原声/广告/游戏同步曝光', '⑦ 纳什维尔体系：乡村电台巡回 + 连锁卖场堆头 + 慢热长销'],
    pitfalls: ['🚫 付费换播（payola）：1959 年国会听证后属违法，被查会毁掉电台关系', '🚫 2004 Prince《Musicology》把专辑塞进每张巡演门票 → Billboard 2004 起要求提供不含 CD 的便宜票价；2020 年 10 月起彻底取消门票/周边捆绑计入榜单（直到 2023 年才以严格限制的 Fan Pack 回归，依然不含门票）', '⚠️ 电视/电台投放成本高，新人知名度不足时转化率低', '⚠️ 惊喜空降透支粉丝期待：2018–2022 后多组巨星空降首周明显弱于传统预热，彩胶生产周期也不允许真空降'],
    eras: [
      { label: '1950s–1970s', text: '黑胶 45 转单曲 + AM/Top 40 电台；电视综艺与音乐节；巡演+单曲双轨。' },
      { label: '1981–1990s', text: 'MTV（1981）让 MV 成为单曲必需品；1983 CD 登场；1991 SoundScan 实销统计启动，CD 黄金期至 1999。' },
      { label: '2000s', text: 'Napster 后数字下载/iTunes 崛起（2003–2012），电台仍统治 Hot 100（1999 取消商业单曲限制）；彩铃与巡演成新财源；2004 门票捆绑由 Prince 带火。' },
      { label: '2010s', text: '2013 流媒体计入 Hot 100、2014 改制 Billboard 200；2018 分档计权；2012 后彩胶复兴、多版本成风；2013 Beyoncé 同名专辑定义“惊喜空降”。' },
      { label: '2020s', text: '2020 捆绑禁令；TikTok 短视频神曲；2023 Fan Pack 回归（2 款上限）；2024 官方 MV 流计入专辑榜；2025 Billboard 再收紧 D2C 数字专辑须兑换、设最低定价并限制首周中途加推独家版本，社区以 SPV（每版本销量）审视“多版本通胀”；2026 流媒体折算再提高权重；拉丁/乡村/区域音乐持续扩张。' },
    ],
    community: 'ATRL 的 Charts & Sales / Base 是全球榜单数据爱好者最大聚集地之一：每周 HDD 首周预测、Hot 100 实时点数、多版本/捆绑争议、Sales Per Variant（SPV）讨论、2025 Billboard D2C 最低定价新规与电台 adds 追踪都在这里发酵；例如“该不该禁多版本”帖里有人吐槽“21 个彩胶+15 个 CD 版本却只卖 20 万”，也有人认为“2–3 个版本刚好”；另有“Pentatonix 靠不到 300 张挡住 Demi Lovato 粉丝团购”的经典首周贴。Reddit r/popheads 对多版本/捆绑的长期争论、r/CountryMusic 关于纳什维尔电台体系的讨论、r/musicindustry 对“歌单位=现代 payola”的讨论、Billboard 官方规则公告与 Prince 案例报道。',
  },
  {
    id: 'uk', name: '英国', flag: '🇬🇧', tagline: '第三大唱片市场：媒体战、单曲榜文化、英伦摇滚与圣诞冠军全民竞猜，是“事件化发行”的圣地。',
    chart: 'Official Charts 单曲榜 = 销量/下载 + 流媒体（音频流 2014-07-06 计入；2017-01 统一 150 流=1；2018-07-06 官方视频流计入并分付费 100 / 广告 600 流=1，不计电台）。2017-07-07 起同一主艺人单周最多 3 首进榜；满 9 周后连续 3 周低于流媒体大盘下滑进入 ACR（付费 200 / 广告 1,200 流=1，仅流媒体贡献减半、销量照计；最初第 10 周可触发，3 年内涨超大盘 25 个百分点可重置，超过 3 年自动 ACR）。1995-04-02 起最多 3 个实体计榜格式（1991 年 4 个）；1998 年起单曲最多 3 首曲目 / 20 分钟。专辑榜 2015-03 起音频流 SEA-2、2023-01 起视频流同权：取最高 16 首（至少 7 首），前 2 首中和为其余均值，总流 / 1,000 = 1 张 + 纯销量。',
    formulas: '英国榜不计电台，所以媒体造势必须先转化为购买/流媒体。ACR 不是把总销量减半：在榜满 9 周（最早第 10 周）且连续 3 周周环比为负、并低于流媒体大盘变化时，付费 200 / 广告 1,200 流才折 1 单位（SCR 100 / 600 的两倍），只有流媒体贡献减半、销量照计；3 年内周涨幅超过大盘 25 个百分点可自动重置，超过 3 年的旧作自动 ACR（非圣诞旧作 3 年未进榜可重置），因此圣诞经典通常要两倍流媒体才能抵 1 单位。2017-07-07 起同一主艺人单周最多 3 首单曲进榜。专辑 SEA-2 把流媒体最高的前 2 首歌中和到其余曲目均值（取最高 16 首、至少 7 首，总流 / 1,000 = 1 张），防止一两首超级热单虚撑整张专辑；2023-01 起官方视频流同权计入。',
    buying: '英国是单曲文化大国：1952 起 NME 单曲榜、1969 起 Top of the Pops 电视打歌；1990s CD 单曲多格式（CD1/CD2/卡带/7 寸）成熟；2000s 下载与 CD 专辑；2010s 流媒体 + 彩胶复兴；2020s 流媒体主导但圣诞单曲与实体礼盒仍能冲冠。',
    taste: '摇滚、合成器流行、灵魂乐、电子与朋克的天堂；英伦摇滚（Britpop）与独立吉他乐队在 1990s 有极强媒体与榜单号召力；舞曲/俱乐部文化自 1980s 末持续影响单曲榜；流行偶像与电视选秀在 2000s 强势。',
    promo: '① 全国报纸/音乐周刊（NME、Melody Maker、Q）与 BBC Radio 1 首播；② Top of the Pops（1964–2006）与 Later… with Jools Holland 现场；③ 格拉斯顿伯里/雷丁/怀特岛音乐节压轴；④ 圣诞冠军竞猜与博彩公司赔率；⑤ 慈善单曲与群星合唱；⑥ 三格式实体单曲。',
    tactics: ['① 圣诞冠军冲刺（1970s 起每年 12 月全民事件；Band Aid 1984/2014、LadBaby 2018–2022 连续夺冠，慈善单曲 + 媒体大战）', '② 英伦媒体战：NME/Melody Maker/Radio 1 背书，吉他流派造势（1995 Blur《Country House》对 Oasis《Roll With It》同周发行，274k 对 216k，Blur 夺下首个英国冠军）', '③ 格拉斯顿伯里/音乐节压轴现场：电视直播 + 口碑长销', '④ 群星慈善单曲：公益口碑 + 全民购买（成本低、口碑高，但不宜频繁使用）', '⑤ 实体单曲三格式战：CD1/CD2/卡带/7 寸彩胶，合法利用 1995 三格式规则冲首周（2008 后式微）'],
    pitfalls: ['🚫 英国榜不计电台：只买电台不配合媒体/现场/实体转化，榜单回报有限', '⚠️ ACR（2017-07 起）：长红单曲在榜满 9 周后连续 3 周低于大盘下滑，流媒体折算比例翻倍（流媒体贡献减半、销量照计），名次可能骤降；3 年内强力回涨超大盘 25 个百分点可重置', '⚠️ 同一主艺人单周最多 3 首进英国单曲榜（2017-07-07 起），专辑曲目扎堆上榜单曲榜会被截掉', '⚠️ 圣诞冠军竞争极端拥挤，且超过 3 年的圣诞经典自动 ACR（需要两倍流媒体），需提前 5–8 周布局，单周硬冲容易陪跑', '⚠️ 慈善单曲用多了会被批“道德绑架/蹭公益”，口碑反噬'],
    eras: [
      { label: '1950s–1960s', text: 'NME 单曲榜、Radio Luxembourg、披头士与 British Invasion；Top of the Pops 1964 开播。' },
      { label: '1970s–1980s', text: '华丽摇滚/朋克/新浪潮；1981 NOW 合辑；现场与音乐报刊；圣诞冠军成固定传统。' },
      { label: '1990s', text: 'Britpop 黄金期（Blur vs Oasis 1995）；CD1/CD2/卡带三格式冲榜；1995 三格式规则；1998 三曲目规则。' },
      { label: '2000s', text: '电视选秀（Pop Idol/X Factor）与下载崛起；单曲榜日益首周化；Top of the Pops 2006 停播。' },
      { label: '2010s–2020s', text: '2014-07 音频流计入单曲榜（100 流=1）；2015-03 专辑 SEA-2 计入音频流；2017-01 单曲流媒体改 150:1，2017-07-07 启用 ACR 与主艺人 3 首上限；2018-07-06 视频流计入并分付费 100/广告 600 流=1；2023-01 专辑视频流同权；彩胶复兴、Record Store Day；圣诞冠军成社交媒体年度事件（LadBaby 2018–2022 五连冠，老圣诞经典自动 ACR）。' },
    ],
    community: 'ATRL Charts & Sales 的 UK Charts 周贴与 Base 讨论：数据党会逐周追踪“专辑榜前两首热单被中立化”如何影响专辑走势、ACR 触发后的名次骤降、以及圣诞冠军赔率；例如 Lady Gaga《MAYHEM》17 周离开英国专辑榜时，粉丝直接指出“UK 榜不计前两首热单，一首 Bruno 合作热单撑不起整张专辑”，另一帖则总结“One or two songs doing heavy lifting do not a successful album make”。Reddit r/popheads《Everything you need to know about the UK Charts》科普帖、r/LetsTalkMusic 圣诞冠军讨论、Official Charts 官方榜单战回顾（Blur vs Oasis 销售 559k vs 550k 累计）、whynow 对 1995 年战役的复盘。',
  },
  {
    id: 'europe', name: '欧洲大陆', flag: '🇪🇺', tagline: '不是一个单一市场：多语言、多电视体系、音乐节与欧视大赛把“本地化”变成核心能力。',
    chart: '欧洲大陆由德/法/意/西/北欧等市场组成，欧洲榜（European Charts）是跨市场综合榜：不计电台，实体占比高，2012–2016 陆续并入流媒体（付费高权重、广告折减、视频低权）。本地语言版本与各国电视打歌能显著放大单国销量。',
    formulas: '欧洲榜对本地语言/本地电视曝光极敏感；舞曲、迪斯科、合成器流行、金属与爵士有稳定基本盘。乡村与嘻哈相对弱势，但 2010s 后说唱在法国/德国等地明显增长。',
    buying: '德国/法国/意大利/西班牙/北欧各自有强本地厂牌与电视体系；1990s CD 与单曲；2000s 欧陆舞曲与电视选秀；2010s 流媒体普及（瑞典是 Spotify 故乡）；2020s 本地语言音乐与音乐节/黑胶并行。',
    taste: '电子舞曲、迪斯科、合成器流行是欧洲大陆主场；金属与爵士有稳定受众；意大利圣雷莫与法国香颂、德国 Schlager/Neue Deutsche Welle、北欧流行与金属各据一方。英语歌仍通行，但本地语言版往往能打进电视/电台/家庭听众。',
    promo: '① 欧洲歌唱大赛（Eurovision，1956 起）：全欧直播，冠军可带来跨市场知名度跃升（ABBA 1974、Céline Dion 1988、Måneskin 2021）；② 圣雷莫音乐节（意大利，1951 起）与各国电视打歌；③ 本地语言版本与本地封面；④ 欧洲夏季音乐节巡演（Roskilde、Reading、Exit、Rock am Ring 等）；⑤ MTV Europe（1987 起）。',
    tactics: ['① 欧洲歌唱大赛参赛：高风险高回报，语言与舞台表现决定名次（1956 起；冠军跨市场爆红，但多数参赛者只在本国受益）', '② 本地语言版本（德/法/西/意）与本地封面：同一张专辑做多语种版本，深度打开欧洲大陆', '③ 意大利圣雷莫音乐节：国民级电视音乐节，获奖者全国爆红并带动欧洲市场', '④ 欧洲夏季音乐节巡演：电视转播 + 乐评口碑 + 门票/周边联动，长销型打法'],
    pitfalls: ['⚠️ 欧洲大陆不是单一市场：只发英语版、只做泛欧英文媒体，很难打进德法意西的电视/家庭市场', '⚠️ 欧视大赛政治/语言/舞台因素大，赛前被看好的大国未必拿冠军；赛后热度衰减快', '⚠️ 圣雷莫需要意大利本地关系与舞台实力，外国艺人直接空降往往水土不服'],
    eras: [
      { label: '1950s–1960s', text: '圣雷莫（1951）与欧视（1956）成电视音乐中心；各国本地语言流行与 chanson。' },
      { label: '1970s–1980s', text: 'ABBA 1974 欧视夺冠打开全球；迪斯科/欧陆舞曲；1987 MTV Europe 开播；CD 制造集中在德国/荷兰。' },
      { label: '1990s', text: '欧陆舞曲（Eurodance）横扫单曲榜；CD 市场成熟；各国音乐节与电视选秀成型。' },
      { label: '2000s–2010s', text: '欧视半决赛改革与社交媒体放大；圣雷莫仍是意大利国民节目；2012–2016 流媒体陆续并入欧洲榜；瑞典/北欧成为流媒体试验场。' },
      { label: '2020s', text: 'Måneskin（2021）等欧视冠军打入全球；本地语言音乐与跨语种合作并进；音乐节与黑胶消费强劲。' },
    ],
    community: 'EBU 欧视影响力报告（2022：40% 参赛曲使用非英语、16 种语言）、r/Music 关于欧视“跨语言大流行歌”的讨论、欧洲音乐市场报告与各国本地化案例；ATRL 的欧视与各国榜单贴常讨论“为什么英语歌在欧陆电视体系打不过本地语言版”。',
  },
  {
    id: 'japan', name: '日本', flag: '🇯🇵', tagline: '全球第二大唱片市场、最舍得买实体的市场：Oricon 纯实体实销 + 精选集文化 + 特典/握手会商法 + 租赁店与卡拉OK。',
    chart: 'Oricon 单曲/专辑/影像榜分开排，纯实体实销（数字下载、流媒体、电台均不计），必须在日本发行实体版本才上榜；1984 起影像榜（VHS/LD→DVD/蓝光）。Billboard Japan 有综合榜，但行业与歌迷最看重的仍是 Oricon 周榜与“初动”销量。',
    formulas: '日本音乐市场 1980–1990s 是实体黄金期，1998 年前后达到顶峰（B’z《The Best "Pleasure"》5 倍百万、宇多田光《First Love》7 倍百万级）；2000s 后实体仍坚挺但市场萎缩，2010s 偶像团靠特典/抽选券冲百万单曲，2020s 实体收藏与流媒体并行。',
    buying: '日本歌迷把 CD 当“收藏品 + 活动入场券”：多版本通常盘/初回限定盘/FC 盘/店头特典、抽选券、握手会/合影会、总选举投票码；1980s–2000s 唱片租赁店（TSUTAYA/Geo，日本是主要市场里少数允许唱片租赁的国家）让歌迷先租后买；卡拉OK与手机铃声“着うた”（2002–2012）是全民传唱引擎。',
    taste: 'J-Pop、摇滚、合成器流行、城市流行（City Pop）、爵士、金属、动漫/剧集主题曲长期坚挺；嘻哈与乡村相对弱势；偶像与乐队并行；演歌/歌谣有中老年基本盘。日本人极爱精选集（ベスト盤），但精选集过多会透支歌手“卖气”。',
    promo: '① 电视剧/动画/CM 主题曲（タイアップ）——月 9、动画、饮料/汽车 CM 是单曲最大曝光；② 音乐节目打歌（Music Station、CDTV、FNS 歌谣祭、红白）；③ 精选集与多版本 CD；④ 握手会/特典商法；⑤ 唱片租赁店与卡拉 OK；⑥ 日本唱片大赏/红白出场。',
    tactics: ['① 握手会/特典抽选券（2000s 后 AKB48 式：CD 附握手券/投票码，粉丝复数购买；1M 首周销量神话；过度使用会被批“商法”）', '② 多版本 CD：通常盘 + 初回限定 A/B/C + FC 盘 + CD+DVD（1982 CD 时代起；多封面/多特典冲 Oricon 首周）', '③ 剧集/动画/CM 主题曲联动（1970s 起，Tie-in 是日本单曲最强曝光）', '④ 卡拉OK + 着うた 手机铃声（1978 卡拉OK文化；2002–2012 着うた/着メロ让单曲长红，如 2000s 百万配信）', '⑤ 唱片租赁店铺货（1975–2008，TSUTAYA/Geo 租借带动全民试听与后续购买/长销）', '⑥ 歌番组铁板打歌（Music Station 1986 起、CDTV 1989 起、FNS 歌谣祭等）', '⑦ 精选正撞：2001-03-28 滨崎步《A BEST》临时提前精选集，与宇多田光《Distance》同日对撞，首周 287.5 万 vs 300.3 万，累计 429 万 vs 447 万——两作都成史上最高首周之一，话题全民化，但精选透支卖气'],
    pitfalls: ['⚠️ 精选集在日本最好卖，但会显著消耗「卖气」（游戏内已有机制）：出太多精选后新作首周会卖不动', '⚠️ 握手券/特典商法过度使用会被媒体批“商法过度、诱导复数购买”，伤公众口碑与粉圈口碑', '⚠️ Oricon 只认日本国内实体实销：没有实体版、只靠数字/流媒体，在日本榜上等于隐形', '⚠️ 日本发行日通常周三（Oricon 周榜周一–周日结算，周三发片留足首周 5 天，也配合业内配送/电视打歌周期），档期与红白/年末商战需要提前规划'],
    eras: [
      { label: '1950s–1960s', text: '歌谣曲/演歌、黑胶 45 转与 LP；唱片行与广播；电影主题曲。' },
      { label: '1970s–1980s', text: '新音乐/City Pop/偶像黄金期；1975 唱片租赁店合法化扩张；1982 CD 登场，CD 单曲与多版本文化萌芽；1986 Music Station、1989 CDTV 开播。' },
      { label: '1990s', text: 'CD 实体黄金年代：1998 年前后千万级市场、精选集泡沫（B’z The Best 500 万、宇多田 First Love 765 万）；百万单曲成常态；1999 宇多田《Automatic》着うた前夜。' },
      { label: '2000s', text: '2001 滨崎步 vs 宇多田“光歩大戦”；着うた/着メロ爆发（2002–2008）；艾回/杰尼斯偶像商法；2005 后配信单曲与手机下载；AKB48 2009 总选举单曲开启握手券时代。' },
      { label: '2010s', text: 'AKB48/乃木坂46 等偶像团靠握手券/特典冲百万单曲；Oricon 周榜冠军常破百万；2015 后数字流媒体缓慢上升，但实体仍占大头。' },
      { label: '2020s', text: '实体 CD 多版本 + 特典 + 线上签售/抽选并存；流媒体与 Oricon 综合榜影响力上升；精选集仍是老牌歌手最稳的生意（宇多田《SCIENCE FICTION》等）。' },
    ],
    community: 'ATRL Base 的《The ULTIMATE Diva Rate: Japan Edition》与 J-pop 榜单贴会专门回顾 DISTANCE vs A BEST 的“同日对决”和 Oricon 初动数据；r/jpop 关于“为什么 J-pop 都在周三发片”与 Oricon vs Billboard Japan 差异的讨论、r/citypop 对唱片租赁店的回忆、r/utadahikaru 关于“A BEST×Distance 竞争让双方都大卖”的讨论；Nippon.com《AKB48 十年》与 Tedium 日本唱片租赁业报道。',
  },
  {
    id: 'korea', name: '韩国', flag: '🇰🇷', tagline: '全球增长最猛的实体专辑市场：Circle/Hanteo 初动、粉丝签售、随机小卡、音乐节目打歌与 K-pop 出海工业化。',
    chart: 'Circle Chart（原 Gaon）综合销量榜：单曲+EP+专辑合并一个榜，按实体出货量统计；Hanteo 榜则统计合作零售店实际销量，是粉丝追踪“初动（首周销量）”的实时风向标。音源/下载/流媒体/电台不计入实体综合榜，但有 Melon/Genie 等音源榜与音乐节目评分。',
    formulas: '韩国市场 1990s 小规模 → 2000s 起步 → 2012 后 K-pop 带动暴涨（全球第 6–7 大市场）。实体销量高度集中在首周，粉丝预售团购、多版本小卡、签售会抽选是核心；2023 年韩国消费者院调查：50 张专辑 128 个版本中 96.9% 含随机小卡，52.7% 购买者为收集特典而买，平均买 4.1 本（最高 90 本），仅 5.7% 用 CD 听歌。',
    buying: '偶像/团体粉丝按“版本 + 小卡”收集：写真集版、随机小卡、预售特典（POB）、签售会抽选、平台特典；2022 后还出现 Weverse/平台专辑（QR 数字专辑）等新形态。音源则靠 Melon/Genie 实时榜、Genie 音乐节目与短视频。',
    taste: '流行、嘻哈、R&B、电子舞曲主导，2010s 后 K-pop 成为出口王牌；摇滚/乡村相对弱势；Trot 在中老年与电视综艺有稳定市场；冬季/季节抒情曲（如《初雪》）与 OST 有国民度。',
    promo: '① 音乐节目打歌（M Countdown、Music Bank、Show! Music Core、Inkigayo、The Show）：销量/音源/MV 播放/投票/放送分综合评出“一位”；② 粉丝签售会与随机小卡；③ 音源榜实时榜与 MV 播放；④ 年末颁奖礼（MAMA、MMA、Golden Disc、首尔歌谣大赏）；⑤ 海外本地化（日文/英文版、世界巡演、Weverse）。',
    tactics: ['① 粉丝签售会 + 随机小卡：专辑内附签售抽选/小卡，粉丝买 4–8 本冲首周（2010s 起；2023 韩国公平交易委员会关注“小卡捆绑”是否不当搭售）', '② 写真集/小卡多版本：4–8 个封面版本 + 店头特典；直接放大 Circle/Hanteo 首周销量（2012 后）', '③ 音乐节目打歌回归：2–3 周音乐节目舞台 + 一位效应；Music Bank 重销量，M Countdown 重销量/投票，Inkigayo 综合音源/MV/投票', '④ 音源榜先行/数字单曲：Melon/Genie 实时榜、24 小时收听人数、MV 首日播放；音源口碑反哺专辑', '⑤ K-pop 本地化出海：日文版/英文版、日本巨蛋巡演、欧美世界巡演（2008 后）', '⑥ 年末颁奖礼舞台：MAMA/MMA/Golden Disc 压轴舞台制造年度名场面'],
    pitfalls: ['⚠️ 小卡/签售过度使用会被批“囤积销量/剥削粉丝”，公众与粉圈口碑下滑（游戏内重复使用会反噬）', '⚠️ 韩国榜只认实体出货，没有实体版本的数位单曲在 Circle 综合榜吃不开', '⚠️ 音源榜与实体榜是两套逻辑：只冲实体不抓音源/MV，音乐节目“一位”与大众认知会脱节', '⚠️ 海外粉丝团购集中首周，次周销量容易断崖；需要后续活动/巡演/特典接力'],
    eras: [
      { label: '1950s–1980s', text: ' Trot/歌谣与电视综艺；规模小；1980s 后开始引进日本/欧美唱片工业。' },
      { label: '1990s', text: '徐太志与孩子们（1992）开启现代 K-pop；偶像团体与专辑企划工业化；1999 起文化出口。' },
      { label: '2000s', text: 'H.O.T./神话/东方神起/Super Junior/少女时代；2005 起韩流出海日本；音乐节目与粉丝应援色文化。' },
      { label: '2010s', text: '2011 Circle/Gaon 榜；2012 后 EXO/BTS 带动百万级销量与初动文化；随机小卡、多版本、签售会成行业标准；2016 起 BTS 打入美国。' },
      { label: '2020s', text: 'Circle 年销量破亿（2023 约 1.157 亿张）；首周百万成常态、500 万初动出现；韩国消费者院/公平交易委员会关注小卡搭售；平台专辑与全球巡演并进。' },
    ],
    community: 'ATRL 的 K-pop 首周数据贴和 Charts & Sales 版会逐日追踪 Hanteo/Circle 初动、Spotify 首日与多版本出货，并把“小卡/签售/团购”当作解释美榜首周的重要变量；r/kpop 关于“你会买多张同专辑吗？”、“SuperM 首周与美国榜单：团购、签售、多版本”以及 2023 年公平交易委员会调查小卡新闻的讨论；Hanteo News《从百万到五百万：为什么 K-pop 粉丝执着于初动》；韩国消费者院 2023 年 3 月调查（50 张专辑/128 版本）。',
  },
  {
    id: 'latam', name: '拉丁美洲', flag: '🌎', tagline: '流媒体渗透率最高的新兴市场：拉丁/雷鬼顿是绝对主场，短视频舞蹈挑战、西语电视网与双语跨界是王牌。',
    chart: '拉丁美洲单曲/专辑榜以流媒体为主：广告/视频流权重高、短视频加成明显，实体与下载占比低，不计电台。市场规模 2010s 后随流媒体跳跃式增长（2020s 约占全球流媒体 8–10%）。',
    formulas: '拉丁（latin）与雷鬼顿（reggaeton）在拉美是 1.5–1.9 倍热度主场，英语艺人必须靠西语版/双语版或合作才能吃到核心盘；2010s 后西语歌可直接打入 Billboard Hot 100/US Latin 市场，不再必须改唱英文（Bad Bunny、Karol G 等）。',
    buying: '实体占比低，用户直接通过 YouTube/Spotify/TikTok 消费；墨西哥、巴西、哥伦比亚、阿根廷、智利是主要市场；巴西葡萄牙语、墨西哥 Regional Mexican 与雷鬼顿各有巨大本地盘；演唱会/音乐节（Vive Latino、Lollapalooza 拉美站）与粉丝社群活跃。',
    taste: '拉丁、雷鬼顿、雷鬼、拉丁流行/摇滚是主场；EDM、流行、嘻哈有市场；乡村几乎无人问津。巴西有 sertanejo/pagode/funk carioca，墨西哥有 regional mexicano（在流媒体播放量中极大），但游戏用 latin/reggaeton 等大类覆盖。',
    promo: '① 短视频舞蹈挑战（TikTok/YouTube Shorts/Reels，2016 后最大热单引擎）；② 西语电视网（Univision/Telemundo）与午间综艺；③ 西语电台横向联播（美国西语电台 + 拉美）；④ 拉美音乐节/体育场巡演；⑤ 与雷鬼顿/拉丁顶流合作 remix。',
    tactics: ['① 西英双语跨界版：1999 拉丁爆炸（Shakira《Laundry Service》等）到 2020s 西语原版直接全球爆红；一份作品同时吃拉美 + 美国 Latin + 全球流媒体', '② 短视频舞蹈挑战：2016 后 TikTok 成拉美热单最大入口；Regional Mexican 与雷鬼顿均靠短视频突破', '③ 拉美电视综艺/午间秀：Sábado Gigante/É Tudo Improviso 式全民节目，覆盖家庭观众与中老年市场', '④ 西语电视网 + 西语电台联播：Univision/Telemundo 与西语 radio 网络，美国拉丁市场反哺 Hot 100 电台分'],
    pitfalls: ['⚠️ 拉美单次流媒体收入低（市场单价约为美国 1/3），靠走量；纯英文乡村/美式摇滚很难打开拉美', '⚠️ 短视频热度来得快去得也快，需要持续投放/挑战/现场接力', '⚠️ 把拉美当成“一个市场”会踩坑：巴西说葡语、墨西哥偏好 regional、加勒比偏好 reggaeton/dembow'],
    eras: [
      { label: '1950s–1980s', text: '波萨诺瓦、拉丁摇滚、 salsa/merengue；电视综艺与本地厂牌；市场分散。' },
      { label: '1990s', text: '1999 拉丁爆炸：Santana《Supernatural》、Ricky Martin、Shakira、Enrique Iglesias；西英双语跨界成标准路径。' },
      { label: '2000s', text: '雷鬼顿从波多黎各地下走向主流（Daddy Yankee《Barrio Fino》2004）；CD 实体下滑但电视/现场仍强。' },
      { label: '2010s', text: 'YouTube/Spotify 流媒体普及；2014 后“Despacito”等西语歌统治全球；2016 TikTok 崛起；拉美市场占比从约 8% 升至 14%+。' },
      { label: '2020s', text: '拉丁流媒体占全球约 8–10%；Bad Bunny/Karol G 证明西语无需英文版；墨西哥 Regional Mexican 与巴西音乐流媒体爆发；音乐节/体育场巡演巨型化。' },
    ],
    community: 'Orphiq《Latin Music Market Guide》（2026：墨西哥主要平台 YouTube/Spotify/TikTok、Regional Mexican 靠 TikTok 爆发、西语版 profile 本地化）、r/Reggaeton 新浪潮讨论、Shakira《Laundry Service》维基条目与学院论文对拉美流媒体的数据分析；ATRL 数据党也常把西语歌的全球 Spotify/YouTube 播放与美榜 Hot 100 电台分放在一起对比。',
  },
  {
    id: 'anz', name: '澳新', flag: '🌏', tagline: '小而稳的英语市场：Triple J 电台与 Hottest 100 年度民主投票塑造独立/摇滚口碑，酒馆巡演与音乐节是现场基本盘。',
    chart: 'ARIA（澳大利亚）/ RMNZ（新西兰）单曲与专辑榜：以本地销量+流媒体（澳约 2014–2015 并入流媒体）计算，不计电台；实体与彩胶稳健；单曲榜较英美更看重本地/独立新声与长线口碑。',
    formulas: '澳新人口少、市场规模约为美国 6–7%；但英语艺人巡演与出口的“顺路站”价值高：先在澳新/英国建立口碑，再反哺美国。Triple J 的 40% 本地内容自发承诺与 Hottest 100 年度投票让独立/另类音乐有强大全国曝光。',
    buying: '实体与彩胶在澳新保持稳健（尤其独立店与 Record Store Day）；流媒体普及率高；现场音乐文化极强：pub rock 酒馆巡演、Big Day Out、Splendour in the Grass、Laneway 等音乐节；新西兰独立厂牌（Dunedin sound）有全球小众影响力。',
    taste: '口味接近英美主流：摇滚、另类/独立、流行、EDM、乡村、合成器流行都吃香；ARIA 与 Triple J 对独立/另类/舞曲接受度高；乡村在澳洲内陆与新西兰有稳定盘；拉美/嘻哈相对小。',
    promo: '① Triple J（全国青年电台）推荐、Unearthed 新人发掘与 Hottest 100 年度投票（每年 1 月 26 日）；② 商业电台晨间秀与电视早间节目（Today、Sunrise）；③ 酒馆/剧院巡演与音乐节（Big Day Out、Splendour、Laneway）；④ 独立唱片店日彩胶；⑤ 澳洲唱片工业协会 ARIA 奖。',
    tactics: ['① Triple J / Unearthed 推荐与 Hottest 100 造势：独立/另类/摇滚/电子新人最有效，口碑与长销兼得（1989 起 Hottest 100；电台 40% 本地内容）', '② 酒馆巡演与音乐节：Pub Rock 传统 + 地区巡演，把现场口碑转成唱片与粉丝', '③ 商业电台晨间秀/电视早间节目：覆盖家庭听众，流行/乡村/成人抒情有效', '④ 独立唱片店日彩胶限定：澳新独立店文化 + 彩胶复兴，冲首周与收藏溢价'],
    pitfalls: ['⚠️ 市场体量小（约为美国 6%），不能把澳新当主战场，应作为英语区口碑与巡演顺路站', '⚠️ 只跑商业电台会失去 Triple J/独立圈口碑；只做 Triple J 又难破大众盘', '⚠️ 巡演成本相对票房高，需合理排期、控制场次与制作规模'],
    eras: [
      { label: '1950s–1960s', text: '英美唱片输入为主；本地摇滚/流行起步；广播与舞厅。' },
      { label: '1970s–1980s', text: 'Pub Rock 黄金期（AC/DC、Midnight Oil、INXS）；Countdown 电视节目；独立厂牌与新西兰 Dunedin sound；1975 起 Triple J 前身 2JJ。' },
      { label: '1989–2000s', text: 'Triple J 全国化与 Hottest 100（1989 起）；1992 Big Day Out；Silverchair、Savage Garden 等出口；ARIA 榜与本地内容。' },
      { label: '2010s', text: '2014–2015 流媒体并入 ARIA 榜；Tame Impala、Gotye、Lorde 等全球出口；音乐节与彩胶复兴；Streaming 使澳新单曲更易跨境。' },
      { label: '2020s', text: 'Hottest 100 持续民主投票（2025 年本地艺人占 54 席）；Triple J 本地内容争议；独立店彩胶与大型音乐节/巡演仍是核心。' },
    ],
    community: 'Ontario Creates 澳新市场报告（Triple J 至少 40% 本地内容）、r/triplej 关于 Hottest 100 与本地艺人的讨论、ABC/Rolling Stone AU 对 Hottest 100 的报道、ARIA 榜规则；ATRL 的全球榜单贴则把澳新当作英语艺人巡演与单曲长尾的“顺路站”。',
  },
];

export const MARKET_RESEARCH_SOURCES: { label: string; url: string; note: string }[] = [
  { label: 'r/kpop：Purchasing Multiple Copies of an Album?', url: 'https://www.reddit.com/r/kpop/comments/d47bxo/purchasing_multiple_copies_of_an_album/', note: '粉丝为何买多版本/收小卡' },
  { label: 'r/kpop：SuperM 首周、团购、签售与多版本讨论', url: 'https://www.reddit.com/r/kpop/comments/djxctx/billboard_inside_superms_big_sales_week_how_they/', note: 'K-pop 首周打法的社区视角' },
  { label: 'Hanteo News：从百万到五百万，K-pop 为何执着初动', url: 'https://www.hanteonews.com/en/article/94269', note: '初动、团购、随机小卡、签售' },
  { label: '韩国消费者院 2023 随机小卡调查（转载整理）', url: 'https://joelin.cc/en/p/10168', note: '96.9% 含随机小卡、平均 4.1 本' },
  { label: 'r/jpop：Why are there so many Jpop releases on Wednesdays?', url: 'https://www.reddit.com/r/jpop/comments/1w5nqyg/why_are_there_so_many_jpop_releases_on_wednesdays/', note: '日本周三发片与 Oricon 周榜' },
  { label: 'r/utadahikaru：Utada Rivalries', url: 'https://www.reddit.com/r/utadahikaru/comments/1grdvc9/utada_rivalries/', note: 'A BEST×Distance 竞争让双方都大卖' },
  { label: 'Wikipedia：A Best / Distance', url: 'https://en.wikipedia.org/wiki/A_Best', note: '首周 287.5 万 vs 300.3 万；累计 429 万 vs 447 万' },
  { label: 'Nippon.com：AKB48 at its Tenth Anniversary', url: 'https://www.nippon.com/en/articles/-/14378', note: '握手会/总选举与百万单曲商法' },
  { label: 'Tedium：How Record Rentals Helped Save Japan’s Music Industry', url: 'https://tedium.co/2019/08/06/japan-record-rental-stores/', note: '日本唱片租赁店文化与规模' },
  { label: 'Soundcharts：Japan Music Market Overview', url: 'https://soundcharts.com/en/blog/japan-music-market-overview', note: '日本偶像、CD、特典与粉丝俱乐部' },
  { label: 'Official Charts：Britpop Top 50 / Blur vs Oasis', url: 'https://www.officialcharts.com/chart-news/wonderwall-by-oasis-leads-the-uk-s-official-top-50-best-selling-britpop-songs__30860/', note: 'Country House vs Roll With It 榜单战' },
  { label: 'Whynow：Why Blur won the Battle of Britpop', url: 'https://whynow.co.uk/read/battle-of-britpop-blur-beat-oasis-no-1', note: '274k vs 216k 首周' },
  { label: 'Wikipedia：UK singles chart（格式/ACR 历史）', url: 'https://en.wikipedia.org/wiki/UK_singles_chart', note: '1995 三格式、1998 三曲目、ACR' },
  { label: 'r/popheads：UK Charts FAQ', url: 'https://www.reddit.com/r/popheads/comments/q2qm72/everything_you_need_to_know_about_the_uk_charts_a/', note: 'ACR 与榜单规则科普' },
  { label: 'r/popheads：LadBaby 与圣诞冠军', url: 'https://www.reddit.com/r/popheads/comments/rrxlej/who_is_ladbaby_and_why_do_they_have_the_last_four/', note: '圣诞冠军/慈善单曲全民事件' },
  { label: 'Eurovision 官方：70 年造星史', url: 'https://www.eurovision.com/newsroom/release/70-years-of-eurovision-the-hitmaker-that-keeps-creating-stars/', note: 'ABBA/Céline Dion/Måneskin' },
  { label: 'EBU：2022 欧视影响力报告', url: 'https://www.ebu.ch/news/2022/08/new-report-shows-huge-impact-of-eurovision-song-contest-on-and-off-the-screen', note: '40% 非英语参赛曲、16 种语言' },
  { label: 'Billboard：Fan Packs 回归（2023）', url: 'https://www.billboard.com/pro/billboard-fan-packs-album-charts/', note: '每张专辑最多 2 款、须含实体、单件单独售卖、不含门票' },
  { label: 'Billboard：2020 取消周边/门票捆绑', url: 'https://www.billboard.com/pro/billboard-new-chart-rules-no-more-merch-ticket-bundles/', note: '2020-10 起捆绑不计榜；Prince 2004 案例' },
  { label: 'r/popheads：Billboard 取消捆绑讨论', url: 'https://www.reddit.com/r/popheads/comments/hqq7m7/billboards_new_chart_rules_no_more_merch_ticket/', note: '粉丝视角看捆绑与多版本' },
  { label: 'Wikipedia：Surprise album', url: 'https://en.wikipedia.org/wiki/Surprise_album', note: '2007/2013 起源与 2018 后退潮、彩胶周期限制' },
  { label: 'Orphiq：Latin Music Market Guide', url: 'https://orphiq.com/resources/latin-music-market-guide', note: '墨西哥/巴西/哥伦比亚平台与 Regional Mexican/TikTok' },
  { label: 'r/Reggaeton：拉美新浪潮讨论', url: 'https://www.reddit.com/r/Reggaeton/comments/1vqk8ou/a_little_tour_of_the_new_latin_reggaeton_wave/', note: '雷鬼顿与电子融合、音乐节' },
  { label: 'Ontario Creates：澳大利亚与新西兰市场报告', url: 'https://www.ontariocreates.ca/assets/images/research/Research-Funded/Files/Australia-and-New-Zealand-Market-Report1.pdf', note: 'Triple J 40% 本地内容与市场结构' },
  { label: 'r/triplej：Hottest 100 本地艺人讨论', url: 'https://www.reddit.com/r/triplej/comments/1ico7m4/i_think_we_received_a_perfectly_adequate_amount/', note: 'Hottest 100 民主投票与本地盘' },
  { label: 'r/CountryMusic：纳什维尔电台体系讨论', url: 'https://www.reddit.com/r/CountryMusic/comments/1ap6sam/who_are_the_nashville_establishment_the_guys_who/', note: '乡村电台与厂牌关系' },
  { label: 'r/musicindustry：Playlist placement is payola?', url: 'https://www.reddit.com/r/musicindustry/comments/1vwiolh/playlist_placement_is_payola_we_just_dont_call_it/', note: '流媒体歌单位与 payola 的边界' },
  { label: 'r/popheads：专辑多版本与捆绑争议', url: 'https://www.reddit.com/r/popheads/comments/1dgpwep/question_is_it_realistic_that_the_charts_will_ban/', note: '粉丝对多版本/捆绑的态度' },
  { label: 'ATRL Charts & Sales 论坛', url: 'https://atrl.net/forums/3-charts-sales/', note: 'HDD 首周预测、Billboard 周榜、电台 adds、全球榜单数据追踪' },
  { label: 'ATRL：Should Billboard ban variants?', url: 'https://atrl.net/forums/topic/516280-should-billboard-ban-variants/', note: '21 个彩胶 + 15 个 CD 却只卖 20 万；2–3 个版本刚好；多版本通胀争论' },
  { label: 'ATRL：Billboard 数字专辑最低定价与多版本新规（2025）', url: 'https://atrl.net/forums/topic/499624-billboard-changes-rule-regarding-digital-album-sales-minimum-album-prices-variants/', note: 'D2C 数字专辑须兑换、最低 $7.99、限 4 个 D2C 独家版、首周中途不得加推' },
  { label: 'ATRL：The rules are changing, what is your fave\'s SPV?', url: 'https://atrl.net/forums/topic/500604-the-rules-are-changing-what-is-your-faves-spv/', note: 'Sales Per Variant（每版本销量）成社区审视多版本的新指标' },
  { label: 'ATRL：Times when artists announced a promotional strategy that ultimately changed?', url: 'https://atrl.net/forums/topic/522110-times-when-artists-announced-a-promotional-strategy-that-ultimately-changed/', note: 'Camila Cabello 因 Havana 爆红临阵换掉原定 Inside Out 主打' },
  { label: 'ATRL：UK chart rule of excluding top 2 streamed songs from an album', url: 'https://atrl.net/forums/topic/509556-what-do-you-think-of-uks-chart-rule-of-excluding-top-2-streamed-songs-from-an-album/', note: '英国专辑榜把前两首热单中立化到其后 14 首均值' },
  { label: 'ATRL：The ULTIMATE Diva Rate: Japan Edition', url: 'https://atrl.net/forums/topic/511188-the-ultimate-diva-rate-japan-edition/', note: 'DISTANCE vs A BEST 同日对决与日本女歌手数据' },
  { label: 'ATRL：Pentatonix blocks Demi Lovato by less than 300 units', url: 'https://atrl.net/forums/topic/500558-tb-pentatonix-blocks-demi-lovato-by-less-than-300-units-despite-lovatics-bulk-buying/', note: '首周极接近与粉丝团购/多版本的边际效应' },
  { label: 'ATRL：US Airplay Discussion', url: 'https://atrl.net/forums/topic/125-us-airplay-discussion/', note: 'Pop/Country/Urban/Rock 电台 adds、跨格式与播放象限' },
  { label: 'ATRL：Billboard changes the Hot 100 and B200 formula, gives more weight to streaming', url: 'https://atrl.net/forums/topic/521382-billboard-changes-the-hot-100-and-b200-formula-gives-more-weight-to-streaming/', note: '流媒体折算权重变化的数据党解读' },
  { label: 'ATRL：Billboard announces new Hot 100 recurrent rules', url: 'https://atrl.net/forums/topic/517304-billboard-announces-new-hot-100-recurrent-rules/', note: '2025 Recurrent 新规与长红热单出榜讨论' },
  { label: 'ATRL：ATRL Decides: Are Variants Embarrassing or Not?', url: 'https://atrl.net/forums/topic/475941-atrl-decides-are-variants-embarrassing-or-not/', note: '只有带独占/加曲的版本才尴尬？彩胶换色/封面可以接受' },
  { label: 'ATRL：同日狙击/多版本牵制对手讨论（Taylor/Olivia）', url: 'https://atrl.net/forums/topic/536281-fantano-on-taylorolivia-shes-taking-a-nicki-minaj-approach-to-the-new-generation/', note: '同日发片/突然加推版本抢对手注意力' },
  { label: 'Official UK Album Chart Rules（2023）：前两首热单中立化', url: 'https://www.officialcharts.com/sites/default/files/legacy_images/media/663227/official-uk-album-chart-rules-january-2023.pdf', note: 'Top 2 streamed tracks neutralised to average of next 14' },
  { label: 'Billboard：2025 新规与 2026 流媒体权重调整', url: 'https://www.billboard.com/pro/billboard-charts-add-more-weight-on-demand-streaming-2026/', note: '2026 流媒体折算权重上调，更多消费量来自点播流媒体' },
  { label: 'ATRL：Billboard changes the Hot 100 and B200 formula（2026 新折算逐条解读）', url: 'https://atrl.net/forums/topic/521382-billboard-changes-the-hot-100-and-b200-formula-gives-more-weight-to-streaming/', note: '2026-01-17 起 B200 消费单位 = 1,000 付费 / 2,500 广告或视频流；Hot 100 付费:广告比由 1:3 收窄至 1:2.5；社区争论“流媒体更重后纯销专辑更快暴跌、圣诞/精选更占便宜”' },
  { label: 'ATRL：UK chart rule of excluding top 2 streamed songs（粉丝数据党实录）', url: 'https://atrl.net/forums/topic/509556-what-do-you-think-of-uks-chart-rule-of-excluding-top-2-streamed-songs-from-an-album/', note: '“One or two songs doing heavy lifting do not a successful album make”；前两首热单被排除，迫使专辑靠 3 首以上曲目深度' },
  { label: 'ATRL：Lady Gaga MAYHEM 17 周离开英国专辑榜', url: 'https://atrl.net/forums/topic/509548-lady-gagas-mayhem-departs-the-uk-albums-charts-after-only-17-weeks/', note: '粉丝以“UK 榜不计前两首热单”解释专辑走势：一首 Bruno 合作热单撑不起英国专辑榜' },
  { label: 'ATRL：Should Billboard ban variants?（第 2 页数据党盘点）', url: 'https://atrl.net/forums/topic/516280-should-billboard-ban-variants/page/2/', note: 'The Weeknd 80+、Gaga 23、Billie 20、Olivia 22 个版本；“2–3 个版本刚好，超过就是制造 FOMO”；24 小时限时版连发 57 次被批不道德' },
  { label: 'ATRL：The rules are changing, what is your fave\'s SPV?（SPV 公式与讨论）', url: 'https://atrl.net/forums/topic/500604-the-rules-are-changing-what-is-your-faves-spv/', note: 'SPV = 总销量 ÷ 版本数；100 万张 ÷ 10 版本 = 10 万；标准版 + 豪华版算 2 个版本；结论：版本越少 SPV 越高' },
  { label: 'ATRL：The ULTIMATE Diva Rate: Japan Edition（第 10 页：First Love 与 DISTANCE）', url: 'https://atrl.net/forums/topic/511188-the-ultimate-diva-rate-japan-edition/page/10/', note: '宇多田《First Love》原定单曲停在三单，因歌迷呼声在专辑后补发同名曲大爆；DISTANCE vs A BEST 25 年后仍被讨论' },
  { label: 'Billboard：2027 榜单方法论更新（付费:广告流 1:1.5、YouTube 回归）', url: 'https://www.billboard.com/pro/billboard-update-chart-methodology-2027-revenue-review/', note: '2026-11-09 公告：2027-01-16 起付费/广告流权重比 1:2.5→1:1.5；YouTube 恢复报送；专辑 SEA 1,000 付费 / 1,500 广告与视频（r92 按公告原文精确校准）；2026 年间 YouTube 暂停报送导致视频流暂不计入' },
  { label: 'Talk of the Charts：The Hot 100’s Recurrent Rules, Explained', url: 'https://talkofthecharts.org/chart-notes/hot-100-recurrent-rules-guide', note: '1991-11-30 启用 Recurrent（20 周/#20，1992 春放宽至 #50）；2015-12-05 加 52 周/#25；2025-10-25 四档 #50/20、#25/26、#10/52、#5/78；只移除“下滑中”歌曲，电台仍在加播的乡村热单可留榜' },
  { label: 'Recording Academy：Grammy Awards Voting Process', url: 'https://www.grammy.com/awards/voting-process/', note: '学院投票成员两轮投票：第一轮定提名（一般类 8–10 个提名）、终审定赢家；Deloitte 计票；资格期与作品提交审核' },
  { label: 'ATRL：US Airplay Discussion（电台 adds / callout / payola）', url: 'https://atrl.net/forums/', note: '电台口碑：节目总监 adds、power rotation、callout 正负分；payola 曝光会遭封杀与口碑反噬' },
  { label: 'ATRL：The 13th Annual ATRL Grammys | Gagamania!（ATRL Grammys 实录）', url: 'https://atrl.net/forums/topic/518804-the-13th-annual-atrl-grammys-gagamania/', note: '资格期 Aug 31–Aug 30；投稿 → 长名单 → 会员投票选提名 → 终审 → 颁奖礼；r65 游戏内两阶段长名单/提名/颁奖直播楼即源于此' },
  { label: 'ATRL：Grammys announce changes to BNA and albums, add 5 new categories（2027 规则）', url: 'https://atrl.net/forums/topic/536463-grammys-announce-changes-to-bna-and-albums-add-5-new-categories/', note: '2026-06 公告：专辑新录制内容门槛 75%→66%；最佳新人同一艺人可报名次数 3→4 次；新增最佳亚洲流行表演、最佳 R&B 合作/组合表演等 5 类；社区吐槽“分猪肉 / BNA 变成老艺人福利”' },
  { label: 'Recording Academy：Grammy Awards Voting Process（官方投票流程）', url: 'https://www.grammy.com/awards/voting-process/', note: ' Voting Members 两轮投票：First Round 定提名、Final Round 定赢家；Deloitte 计票；一般类投票与资格审核' },
  { label: 'Billboard：How the Charts Have Evolved Across Billboard’s History（Hot 100 时间线）', url: 'https://www.billboard.com/pro/billboard-chart-history-evolution-milestones/', note: '1958-08-04 Hot 100 创刊；1998-12-05 起歌曲无需商业单曲；2005-02-12 数字下载计入；2013-03-02 YouTube 数据计入' },
  { label: 'Wikipedia：Billboard Hot 100（历史与规则时间线）', url: 'https://en.wikipedia.org/wiki/Billboard_Hot_100', note: '1957 停刊点唱机榜、1959 前逐出 Hot 100；1998-12-05 专辑曲目/airplay-only 合法；2005 数字下载；2013 流媒体；后续分档权重' },
  { label: 'Billboard：Billboard Charts Legend（榜单规则与历史）', url: 'https://www.billboard.com/billboard-charts-legend/', note: 'Billboard 200 无 Recurrent 强制转出；Hot 100 按消费量每周综合折算；目录专辑定义（发行超过 18 个月）' },
  { label: 'Billboard：Billboard 200 Undergoes Makeover（2009-12-05 取消目录专辑限制）', url: 'https://www.billboard.com/pro/billboard-200-undergoes-makeover/', note: '1991-05-25 至 2009-11-28 目录专辑规则：发行超过 18 个月 + 低于 #100 + 无在播单曲退出 Billboard 200；2009-12-05 榜期起取消限制' },
  { label: 'YouTube Official Blog：YouTube & Billboard chart update（暂停报送与 2027 回归）', url: 'https://blog.youtube/news-and-events/youtube-billboard-chart-update/', note: 'YouTube 自 2026-01-16 后停止向 Billboard 报送流媒体数据；2027-01-16 起恢复报送，视频流重新计入相关折算' },
  { label: 'RIAA：Gold & Platinum Certification Criteria（认证门槛）', url: 'https://riaa.com/gold-platinum/about-awards', note: '金唱片 50 万、白金 100 万、多白金 200 万起每百万一档、钻石 1,000 万单位（认证销量与播放量按官方公式折算）' },
  { label: 'RIAA：RIAA Adds Digital Streams to Historic Gold & Platinum Awards（流媒体纳入认证）', url: 'https://www.riaa.com/riaa-adds-digital-streams-to-historic-gold-platinum-awards', note: '2013-05-09 起单曲认证计入点播流媒体（100 流=1 单位）；2016-02-01 起单曲 150 流=1 单位，专辑新增 TEA 10:1 + SEA 1,500 流=1' },
  { label: 'RIAA：Quick Submit Portal Facts（官方折算公式）', url: 'https://riaa.com/wp-content/uploads/2026/08/Quick-Submit-Portal-Facts.pdf', note: '单曲 1 单位 = 150 次点播音视频流或 1 首曲目下载；专辑 1 单位 = 10 首曲目下载或 1,500 次点播流；点播流不含程序化被动流' },
  { label: 'Official Charts：New rules to be introduced to the Official Singles Chart from July 2017（ACR 与 3 首上限）', url: 'https://www.officialcharts.com/chart-news/new-rules-to-be-introduced-to-the-official-singles-chart-from-july-2017__19501/', note: '2017-07-07 起同一主艺人最多 3 首进 Top 100；ACR 在满 9 周后连续 3 周下滑触发（当时 150→300 流=1）' },
  { label: 'Official Charts：Official UK Singles Chart Rules（2023-08 官方规则 PDF）', url: 'https://www.officialcharts.com/sites/default/files/2023-08/Official%20UK%20Singles%20Chart%20Rules%20August%202023.pdf', note: 'SCR 付费 100 / 广告 600 流=1；ACR 200 / 1,200 流=1（最早第 10 周、连续 3 周下滑低于大盘）；3 年内涨超大盘 25 个百分点重置、超过 3 年自动 ACR、圣诞旧作例外；3 主艺人上限；最多 3 实体格式+3 数字 bundle' },
  { label: 'Official Charts：Video streams enter UK Singles Chart & weighted streams（2018-07-06）', url: 'https://www.officialcharts.com/chart-news/video-to-enter-uk-s-official-singles-chart-this-summer__23212', note: '2018-07-06 起官方视频流计入单曲榜，并按付费订阅 100 流 / 广告支持 600 流=1；ACR 200 / 1,200 流=1' },
  { label: 'Official Charts：UK Albums Chart to include streaming data（2015-03 SEA-2）', url: 'https://www.officialcharts.com/chart-news/uk-s-official-albums-chart-to-include-streaming-data-for-first-time__8012/', note: '2015-03 起专辑榜计入流媒体：取播放最高 16 首中的前 2 首中和为其余均值，总流 / 1,000 = 1 张 + 纯销量' },
  { label: 'Official Charts：Official UK Album Chart Rules（2023-08 SEA-2 官方规则 PDF）', url: 'https://www.officialcharts.com/sites/default/files/2023-08/Official%20UK%20Album%20Chart%20Rules%20August%202023.pdf', note: 'SEA-2：最高 16 首（至少 7 首可流媒体曲目；5–6 首专辑须全部曲目有播放），前 2 首中和为其余均值，/1,000 成专辑流媒体单位；2023-01 起视频流同权' },
  { label: 'Music Week：UK albums chart to count video streams from 2023', url: 'https://www.musicweek.com/labels/read/uk-albums-chart-to-count-video-streams-from-2023/087134', note: '2023-01 起官方视频流纳入专辑 SEA-2；视频与音频同权，前 2 首热单仍中和' },
  { label: 'Vulture：How Fans Made Billie Eilish’s ‘Birds of a Feather’ a Hit（非主打翻红）', url: 'https://www.vulture.com/article/billie-eilish-birds-of-a-feather-hot-100.html', note: '非单曲曲目靠流媒体/粉丝传播反超主打：Birds of a Feather 发行数周后成为专辑最强热单' },
  { label: 'American Songwriter：3 Deep Cuts From Classic Albums Fans Now Love More Than the Hits', url: 'https://americansongwriter.com/3-deep-cuts-from-classic-albums-that-fans-now-love-more-than-the-hits/', note: 'Silver Springs（Rumours 时期 B 面遗珠）、Nirvana《Dumb》、Springsteen《Downbound Train》等非单曲深曲Later被乐迷奉为经典' },
  { label: 'BBC：The Night We Met, Evergreen and more 2010s songs that became sleeper hits', url: 'https://www.bbc.com/news/articles/cgj2l4e1d09o', note: 'TikTok/影视同步让旧歌与非首单多年后翻红；Evergreen 87 秒 2024 年英国榜停留 35 周' },
  { label: 'Uncut：These songs were decades old. Then they became hits again', url: 'https://www.uncut.co.uk/features/these-songs-were-decades-old-then-they-became-hits-again-156873', note: 'Bohemian Rhapsody 借电影回榜；Pavement《Harness Your Hopes》作为 B 面多年后经算法/TikTok 成为其唯一金唱片单曲' },
  { label: 'Billboard：Country’s Rap Revival（Old Town Road / A Bar Song 跨界）', url: 'https://www.billboard.com/music/country/country-rap-crossover-hits-trend-1235983104/', note: '乡村×说唱两度创 19 周冠军纪录：流媒体时代流派边界被打通，混合流派可按不同市场口味同时吃香' },
  { label: 'BMI：The Power of Hybrids（流派混搭热单）', url: 'https://www.bmi.com/advice/the-power-of-hybrids', note: 'Old Town Road（country×trap）、Uptown Funk（funk/R&B×pop）、Havana（Latin×pop×hip-hop）、Linkin Park（metal×rap×alt rock）等混合体案例' },
  { label: 'Billboard：Mark Ronson & Bruno Mars’ ‘Uptown Funk’ Songs That Defined the Decade', url: 'https://www.billboard.com/music/music-news/mark-ronson-uptown-funk-songs-that-defined-the-decade-8544133/', note: 'Uptown Funk 融合 1980s funk/R&B 与当代 pop，Hot 100 冠军 14 周并成为 2010 年代点数第一' },
  { label: 'Spotify for Artists：Pitching music and videos to Spotify playlist editors', url: 'https://support.spotify.com/us/artists/article/pitching-music-to-playlist-editors/', note: '编辑歌单投稿：发行前至少 7 天、每张作品一次、上线后不可投；按时投稿会进入关注者 Release Radar 与 This Is 置顶资格；投稿不保证入选' },
  { label: 'Spotify for Artists：Release Guide — Promotional & Engagement Best Practices', url: 'https://artists.spotify.com/blog/release-guide-promotional-engagement-best-practices', note: '建议至少提前 1 周（更早 4–6 周）向编辑投稿；完善流派/情绪/文化标签与歌曲故事提高命中率' },
  { label: 'Spotify for Artists：Using Discovery Mode in Spotify for Artists', url: 'https://support.spotify.com/us/artists/article/using-discovery-mode-in-spotify-for-artists/', note: 'Discovery Mode（2021 起）：无预付费用，对 Radio / Autoplay / Mixes 等推荐语境产生的录音版税抽 30% 佣金换取算法加权' },
  { label: 'Spotify for Artists：Royalties Guide（1,000 流门槛与人工刷流处罚）', url: 'https://artists.spotify.com/en/royalties-guide', note: '2024 起曲目须在过去 12 个月达 1,000 流才产生录音版税（约 99.5% 播放来自合格曲目）；人工刷流不计版税/不计榜单/不影响推荐，严重可移除；2025 年 Spotify 付出版税 $11B+' },
  { label: 'Spotify Newsroom：One Year In — Putting Human Artistry First on Spotify（2026-10-20）', url: 'https://newsroom.spotify.com/2026-10-20/prioritizing-human-artistry/', note: '一年移除 7,500 万+ 垃圾曲目、2026 年 5,000 万+ 移出推荐；AI Credits（2026-04）、Verified by Spotify（30 万+ 艺人）、AI Persona 标记（2026-08）；疑似 AI 曲目掉到 1,000 流门槛以下的概率高 10 倍' },
  { label: 'The Guardian：Spotify removes 75m spam tracks in past year as AI increases ability to make fake music（2025-09-25）', url: 'https://www.theguardian.com/music/2025/sep/25/spotify-removes-75m-spam-tracks-past-year-ai-increases-ability-make-fake-music', note: '2024 门槛（1,000 流）与 2025 年 7,500 万垃圾曲目清理背景' },
  { label: 'Spotify Support：Artificial streaming（人工刷流判定与处罚）', url: 'https://artists.spotify.com/en/artificial-streaming', note: '基于第三方与平台检测；刷流不计版税、不计入榜单、不影响推荐算法；屡犯每首每月 €10 罚金、移出歌单乃至下架' },
  { label: 'Deezer Newsroom：UMG & Deezer launch first comprehensive artist-centric streaming model（2023-09-06）', url: 'https://newsroom-deezer.com/2023/09/universal-music-group-and-deezer-to-launch-the-first-comprehensive-artist-centric-music-streaming-model/', note: '专业艺人（月 ≥1,000 流且 ≥500 独立听众）双倍加权、粉丝主动点播再双倍、非艺人噪音去变现；2022 年约 7% 流被识别为欺诈' },
  { label: 'SoundCloud Help：Fan-Powered Royalties（2021-04-01 用户中心分账）', url: 'https://help.soundcloud.com/hc/en-us/articles/1260801306810-Fan-Powered-Royalties', note: '按听众实际收听分配订阅与广告收入（而非全平台播放量均分），死忠盘厚的艺人分得更多' },
  { label: 'Spotify Support：Getting started with display campaigns（Marquee / Showcase）', url: 'https://support.spotify.com/us/artists/article/getting-started-with-display-campaigns/', note: '官方展示广告按点击计费、预算 $100–$10,000、约 14 天投放；与免费编辑歌单投稿是两套体系' },
  { label: 'Mediabase：Recurrent Rules（各格式下线规则）', url: 'http://mediabase.com/mmrweb/mmrhelp/RecurrentRules.htm', note: 'Country / Active Rock / AC / Hot AC / Smooth Jazz / AAA / Urban AC：连续 3 周播放下滑且跌出前 15 转 Recurrent；Alternative / CHR-Pop / CHR-Rhythmic / Rock / Urban：跌出前 25 转 Recurrent' },
  { label: 'MRC Data / Luminate：Why is my song recurrent on the airplay charts', url: 'https://support.mrc-data.com/portal/en/kb/articles/why-is-my-song-recurrent-on-the-airplay-charts', note: 'Billboard 格式电台榜 Recurrent：Country 在榜 20 周后跌出前 10；AC 在榜 20 周后跌出前 15 / 更长期限前 10；Pop 等格式 20 周后跌出前 15' },
  { label: 'Mediabase：Callout Research（听众测试口径）', url: 'http://mediabase.com/mmrweb/mmrhelp/Callout_Research.htm', note: 'Pos（Positive 喜欢）/ Neg（Negative 不喜欢）/ Net Pos（净正面）/ Favorite（最爱）/ Burn（听腻）等报告维度' },
  { label: 'Coleman Insights：Callout Summer School — Don’t Get Burned by Burn', url: 'https://colemaninsights.com/coleman-insights-blog/callout-summer-school-dont-get-burned-by-burn', note: '节目总监比较 too much（听多了）与 not enough（听不够）得分决定 Burn 是否过高并调整轮换' },
  { label: 'Radiopromo.io：What Are Radio Spins and Charts?（Mediabase / Luminate 2026）', url: 'https://radiopromo.io/blog/what-are-radio-spins-and-charts', note: '电台把在播歌曲分 Power / Heavy / Medium / Light 与 Recurrent 类别：Power 大台每周可达约 90 次播放，Light 约 15–30 次' },
  { label: 'Spin Counts：The Artist’s Guide to Radio Tracking Terms', url: 'https://spincounts.com/radio-tracking-terms-glossary', note: 'Light rotation 约每天 1 次（每周 5–10 次）到 Medium / Heavy / Power 逐级递增；Adds 逐渐累积成轮播档位' },
  { label: 'Radiopromo.io：How to Submit Music to Radio Stations Without a Publicist', url: 'https://radiopromo.io/blog/how-to-submit-music-to-radio-stations-without-a-publicist', note: '独立 radio promoter 单曲 campaign 约 $1,500–3,000/月、通常 2–3 个月；持久打点比一次性派台更常见' },
  { label: 'Nielsen：Radio reaches 92% of U.S. adults monthly（2026）', url: 'https://www.nielsen.com/insights/2026/everywhere-everyone', note: '广播电台每月触达 92% 美国成年人（约 2.42 亿）；Nielsen Audio Today 2025 显示 AM/FM 每周触达约 93% 听众，仍是最大众的音频媒介' },
  { label: 'Radio World：iHeartMedia Says Revenue Grew Slightly in 2025', url: 'https://radioworld.com/news-and-business/business-and-law/iheartmedia-says-revenue-grew-slightly-in-2025', note: 'iHeartMedia 运营约 860 家广播电台与全国电台网；Cumulus 约 400 家、Audacy 约 220 家（业整合后的三大集团格局）' },
  { label: 'MediaLandscapes：United States — Radio（行业所有制格局）', url: 'https://medialandscapes.org/static/country/united-states/media/radio.html', note: '前十大广播公司约占行业收入 50%：iHeartMedia 862 家、Cumulus 449 家、CBS/Audacy 117 家等；1996 电信法后高度整合、联播与辛迪加节目普及' },
  { label: 'FCC：Sponsorship Identification Rules（赞助披露与 Payola 禁令）', url: 'https://www.fcc.gov/consumers/guides/sponsorship-identification-rules', note: '《通信法》第 317 条与 FCC 47 CFR §73.1212：任何以金钱、服务或其他有价对价换取的广播内容必须在播出时披露赞助方；未披露的付费换播即 payola 违法' },
  { label: '47 U.S.C. § 317：Announcement of payment for broadcast', url: 'https://uscode.house.gov/us/usc/t47/s317', note: '美国法典原文：广播电台接受直接或间接对价须在播出时作出赞助披露；第 507 条要求事前向执照持有人报告，违反可刑事处罚' },
  { label: 'New York Attorney General：Sony Settles Payola Investigation（2005-07-25）', url: 'https://ag.ny.gov/press-release/2005/sony-settles-payola-investigation', note: 'Spitzer 调查揭露 Sony BMG 以度假、礼品、节目赞助等换取 airplay，达成停止 payola 的和解；2005 年四大厂牌和解合计约 $30M' },
  { label: 'FCC Enforcement Advisory DA-25-104：Covert Manipulation of Radio Airplay（2025-02-06）', url: 'https://docs.fcc.gov/public/attachments/DA-25-104A1.pdf', note: 'FCC 执法局 2025 年警示：以免费/低价演出换取更有利 airplay、或以减播威胁强迫艺人参加电台活动均违反 payola 规则；未报告可处最高 $10,000 罚款或一年监禁' },
  { label: 'Music Business Worldwide：Drake settles legal dispute with iHeartMedia over ‘Not Like Us’（2025-03-03）', url: 'https://www.musicbusinessworldwide.com/drake-reaches-settlement-with-iheartmedia-in-legal-dispute-over-kendrick-lamars-not-like-us1', note: '诉讼文件提及 UMG 涉嫌向电台支付未披露款项推广《Not Like Us》——“payola” 受《通信法》第 317 条禁止；显示流媒体时代 payola 争议仍会引爆舆论' },
  { label: 'Forbes：Drake v. UMG — The Evolution Of Payola Practices（2025-09-11）', url: 'https://www.forbes.com/sites/legalentertainment/2025/09/11/drake-v-umg-the-evolution-of-payola-practices', note: '诉状声称 2024-11 纽约电台 DJ 流传的 pop 电台播放价目表达 $350,000；电台买播代价极高且曝光即丑闻' },
  { label: 'Billboard：How Radio Charts Are Influenced by Record Labels（2023-05-18）', url: 'https://www.billboard.com/pro/radio-record-labels-payments-overnight-airplay', note: '独立 promoter 每 spin 收数百至 $1,500 的发票记录：付款周与指定电台播放增加高度吻合（30 例中 28 例），行业与监管争议不断' },
  { label: 'FTC：Rule on Unfair or Deceptive Fees Takes Effect on May 12, 2025（垃圾费用规则）', url: 'https://www.ftc.gov/news-events/news/press-releases/2025/05/ftc-rule-unfair-or-deceptive-fees-take-effect-may-12-2025', note: '现场演出票与短租必须前置展示含全部强制费用的总价（全包价 all-in pricing）：2025-05-12 起生效，不得用隐藏服务费/设施费误导消费者' },
  { label: 'GAO-18-347：Event Ticket Sales — Market Characteristics and Consumer Protection Issues（2018-03）', url: 'https://www.gao.gov/products/gao-18-347', note: '一级市场票务总费用平均为票面 27%（服务费单独平均 22%、区间 8%–37%）；二级市场总费用平均 31%，票价常高于票面' },
  { label: 'CMA：Ticketmaster consumer protection case（Oasis 动态/阶梯票价调查）', url: 'https://www.gov.uk/cma-cases/ticketmaster-consumer-protection-case', note: '2024-09 英国 CMA 对 Oasis 巡演售票启动调查：站席票分两档价格却未提前告知、队列中不显示价格变化、部分“platinum”票近标准票 2.5 倍却无额外权益' },
  { label: 'GOV.UK / CMA：CMA secures changes from Ticketmaster following Oasis tickets investigation（2025-09-25）', url: 'https://www.gov.uk/government/news/cma-secures-changes-from-ticketmaster-following-oasis-tickets-investigation', note: 'Ticketmaster 承诺提前 24 小时告知阶梯/动态票价、队列中展示价格区间与售罄更新、停止误导性 platinum 标签并定期报告；CMA 未发现算法实时调价证据' },
  { label: 'Pollstar：Mid-Year Business Analysis 2025 — average ticket prices', url: 'https://news.pollstar.com/2025/06/13/mid-year-business-analysis-average-gross-revenue-ticket-sales-up-significantly-overall-numbers-down-coldplay-shakira-kendrick-sza-have-top-tours/', note: 'Top 100 巡演平均票价：2024 年底约 $135.92、2025 年中 $120.43、2019 约 $96.17；大型巡演票价十年显著上涨，但不同口径均价随阵容波动' },
  { label: 'Ticketmaster：Face Value Exchange — Fair Secure Resale', url: 'https://business.ticketmaster.com/face-value-exchange', note: '官方原价转售：门票只能在官方平台按原价转售、限制私下转让，让去不了现场的粉丝按票面回流，压缩黄牛与二级市场加价' },
  { label: 'The New York Times：The Case of the $5,000 Springsteen Tickets（2022-07-26）', url: 'https://www.nytimes.com/2022/07/26/your-money/bruce-springsteen-tickets.html', note: 'Ticketmaster Official Platinum 动态定价按需求实时调价：Springsteen 2023 巡演部分票面从数百美元升至 $4,000–5,000，引发粉丝与监管对“官方黄牛”的强烈争议' },
  { label: 'The Guardian：Where concert ticket money goes（2017-01-30）', url: 'https://www.theguardian.com/music/2017/jan/30/where-does-concert-ticket-money-go', note: '常见主办结算结构：票房先扣场馆/制作/票务与主办费用，剩余按约 85%（艺人）/15%（主办）分成，或采用保底 vs 分成（versus deal）' },
  { label: 'Copyright Royalty Board：Determination of Royalty Rates and Terms for Making and Distributing Phonorecords (Phonorecords IV)（2022-12-30）', url: 'https://www.federalregister.gov/documents/2022/12/30/2022-28316/determination-of-royalty-rates-and-terms-for-making-and-distributing-phonorecords-phonorecords-iv', note: '2023–2027 法定机械复制权与流媒体机械权：实体/下载 2023 基准 12¢/首（2.31¢/分钟）并按 CPI 调整；流媒体机械权池占美国平台收入 15.1%（2023）→ 15.2%（2024）→ 15.25%（2025）→ 15.3%（2026）→ 15.35%（2027）' },
  { label: 'U.S. Copyright Office：Mechanical License Royalty Rates（Section 115 历史费率表）', url: 'https://www.copyright.gov/licensing/m200a.pdf', note: '机械复制权历史：1909–1977 2¢/首；1978 2.75¢ 或 0.5¢/分钟取高；1981 4¢；1998 7.1¢；2006 起 9.1¢（或 1.75¢/分钟）长期冻结' },
  { label: 'Digital Music News：CRB Ups 2026 Mechanical Royalty Rate for Physical & Downloads（2025-12-08）', url: 'https://www.digitalmusicnews.com/2025/12/08/mechanical-royalty-rate-2026-adjustment-crb/', note: '按 CPI 年度调整后：2025 约 12.7¢/首（2.45¢/分钟），2026 约 13.1¢/首（2.52¢/分钟），适用于实体唱片与永久下载' },
  { label: 'AltStreet：Music Catalog Valuation Methodologies（NPS 倍数与出版管理费）', url: 'https://altstreet.investments/reference/risk/music-catalog-valuation', note: '曲库价值通常以 NPS（扣除 10%–20% 管理费后的净出版收入）乘倍数：常规/经典/标志性曲库倍数递增；管理协议常见 10%–15%（第三方 15%–20%）' },
  { label: 'Investing in Music Royalties / Tower Capital：2024 年 $20M+ 曲库交易平均 16.1× NPS', url: 'https://investalternative.com/private-credit/investing-in-music-royalties', note: 'Billboard 统计的 2024 年 $20M+ 曲库交易平均约 16.1× 净出版收入（NPS），2025 年曲库估值继续回升；标志性常青曲库可达 25–35×' },
  { label: 'Record Store Day：Official Site（2008 年起 · 独立唱片店限定发行）', url: 'https://recordstoreday.com/', note: 'RSD 自 2008 年起每年 4 月与 11 月 Black Friday 举办：独立唱片店限定独占黑胶/彩胶、限量编号、集中发售日常常秒罄并在二级市场溢价，是实体收藏经济核心事件' },
  { label: 'Wausau Pilot & Review：Record Store Day celebrates indie retail music sellers as they ride vinyl\'s popularity wave（2024-04-20）', url: 'https://wausaupilotandreview.com/2024/04/20/record-store-day-celebrates-indie-retail-music-sellers-as-they-ride-vinyls-popularity-wave/', note: '美国黑胶唱片收入 2023 年增长约 10% 至 $1.4B，连续 17 年增长，约占实体唱片收入 71%——收藏版与独立店是黑胶复兴主力' },
  { label: 'Best Rock News：What a Seven-Month Vinyl Pressing Queue Does to a Record', url: 'https://bestrock.news/what-a-seven-month-vinyl-pressing-queue-does-to-a-record', note: '2020–2022 黑胶需求爆发使压盘排队拉长到约 7 个月甚至更久（RSD 与限定变体进一步挤占工厂产能）：限定版必须提前数月排产，错过窗口就砸在仓库里' },
  { label: 'AxioBench：Vinyl Record Sales Statistics（彩胶变体占比）', url: 'https://axiobench.com/vinyl-record-sales-statistics', note: '2024 年约 24% 的黑胶发行推出彩色变体（colored vinyl variants）：收藏者会为不同配色重复购买，是首周实体销量与二级溢价的重要来源' },
  { label: 'Variety：Dua Lipa’s ‘Studio 2054’ Livestream Draws 5 Million-Plus Views（2020-12）', url: 'https://variety.com/2020/digital/news/dua-lipa-studio-2054-livestream-5-million-views-1234842345/', note: 'Dua Lipa 2020-11-30 付费直播演唱会 Studio 2054 吸引 500 万+观看；疫情让付费直播从边缘变成主流' },
  { label: 'The Independent：Dua Lipa Studio 2054 livestream concert breaks records（2020-12-01）', url: 'https://www.independent.co.uk/arts-entertainment/music/news/dua-lipa-studio-2054-live-watch-b1764429.html', note: 'Studio 2054 官方数据：售出 263,264 张虚拟门票、500 万+观看（含中国 190 万独立登录）；票价约 £8.99–13.99 / $10–15' },
  { label: 'Billboard：Choosing A Livestream Platform — A Guide for Artists and Managers', url: 'https://www.billboard.com/pro/livestream-platforms-guide-artists-managers', note: '付费直播虚拟门票通常约 $15/场；有的平台抽成/处理费，有的平台把票务收入 100% 给艺人；免费直播依赖广告、打赏与赞助' },
  { label: 'Billboard：US Livestreams Earned $610M in 2020 — MusicWatch Study', url: 'https://www.billboard.com/pro/livestreaming-revenue-2020-musicwatch-research/', note: '2020 年美国直播演出收入约 $610M、超过 1.15 亿粉丝观看：疫情封锁把直播从补充变成主要演出形态之一' },
  { label: 'Box Office Mojo：Taylor Swift: The Eras Tour (2023)', url: 'https://www.boxofficemojo.com/release/rl4054352641/', note: 'Eras Tour 影院演唱会电影全球票房约 $261.6M、北美首周末约 $93.2M、制作预算约 $15M：发行方承担 P&A，艺人/厂牌拿授权与分成，演唱会电影成为独立大片级生意' },
  { label: 'Wristband / Cold：How Music Festivals Make Money — Tickets, Sponsors, Headliner Fees, Radius Clauses', url: 'https://wristband.cold.fyi/money', note: '音乐节收入来自票务、赞助、周边与直播版权；支出端最大项是艺人演出费（头部占大头）与制作；合约常附竞业半径条款（特定距离/时间内不得参加其他音乐节或开演出）' },
  { label: 'The City Celeb：How Music Festivals Make Money（演出费估算）', url: 'https://thecityceleb.com/editorial/how-music-festivals-make-money', note: '头部压轴音乐节演出费行业估算约 $2M–$5M/场（视阵容与权益），中腰部数十万至百万美元，新人日间舞台几千至数万美元；大牌还可拿周边/直播/冠名分成' },
  { label: 'Consequence：Music Festivals and the Pursuit of Exclusivity（2016-09）', url: 'https://consequence.net/2016/09/music-festivals-and-the-pursuit-of-exclusivity', note: 'Lollapalooza 的竞业条款曾覆盖芝加哥周边约 300 英里、活动前 6 个月至活动后 3 个月，被批限制竞争；说明头部音乐节以“独占半径”争夺稀缺压轴资源' },
  { label: 'Pollstar：Are Festivals Going Too Far In Their Radius Clauses?（2018-04-23）', url: 'https://news.pollstar.com/2018/04/23/are-festivals-going-too-far-in-their-radius-clauses/', note: '行业讨论音乐节竞业半径条款：大型音乐节对头部艺人的排他窗口越来越长，影响艺人巡演规划与中小音乐节生存' },
  { label: 'Ticket Fairy：Biggest Music Festivals of 2024 In The World', url: 'https://ticketfairy.com/word/2024/12/24/biggest-music-festivals-of-the-world/', note: '2024 年全球大型音乐节人流：Coachella 约 25 万人次（双周末）、Rock in Rio 约 70 万级、Glastonbury 约 21 万、Lollapalooza 10 万+ 等，规模差异决定曝光与演出费天花板' },
  { label: 'Spotify Newsroom：Spotify Strengthens AI Protections（2025-09-25）', url: 'https://newsroom.spotify.com/2025-09-25/spotify-strengthens-ai-protections', note: 'Spotify 过去一年移除超 7,500 万首 spam 曲目，加入 DDEX AI 披露、禁止未经授权声音克隆与冒充，并上线 music spam filter：AI 治理从“标注透明”转向“反垃圾 + 下架”' },
  { label: 'Spotify Newsroom：One Year In — Putting Human Artistry First（2026-10-20）', url: 'https://newsroom.spotify.com/2026-10-20/prioritizing-human-artistry', note: 'AI Credits（2026-04）、Verified by Spotify、AI Persona 徽章（2026-08）；2026 年再把 5,000 万+ slop / spam 曲目移出推荐，疑似 AI 曲目掉到 1,000 流门槛以下的概率高 10 倍' },
  { label: 'Deezer Newsroom：AI-generated tracks represent 44% of new uploads（2026-04-20）', url: 'https://newsroom-deezer.com/2026/04/ai-generated-tracks-represent-44-of-new-uploaded-music/', note: 'Deezer 全 AI 曲目从 2025-01 日均 1 万首（10%）升至 2026-04 日均 7.5 万首（44%）；检测标签打在专辑级，自称准确率 99.8%' },
  { label: 'Deezer Newsroom：AI music exceeds 50% of daily uploads（2026-07-21）', url: 'https://newsroom-deezer.com/2026/07/ai-music-exceeds-50-percent-daily-uploads-deezer', note: '2026-07 日均全 AI 投稿约 9 万首、峰值超过当日上传 50%；全 AI 曲目仅占总播放 1%–3%，但 2025 年这类播放最高 85% 被判定欺诈并取消版税' },
  { label: 'Music Business Worldwide：Anatomy of an AI-music licence — Udio and Suno settlements（2026-10）', url: 'https://wearethemusicmakers.co/news/2026/10/ai-music-licence-anatomy-udio-suno-settlements', note: 'UMG×Udio（2025-10-29）、Warner×Udio（2025-11-19）、Warner×Suno（2025-11-25）均为“和解 + 授权”：逐艺人 opt-in、训练授权、生成分成；公开金额与费率多未披露，新平台 2026 上线' },
  { label: 'RIAA：Record Companies Bring Landmark Cases for Responsible AI Against Suno and Udio（2024-06-24）', url: 'https://www.riaa.com/record-companies-bring-landmark-cases-for-responsible-ai-againstsuno-and-udio-in-boston-and-new-york-federal-courts-respectively/', note: 'RIAA 协调三大起诉 Suno（662 首）与 Udio（1,670 首），按故意侵权上限 $150,000/首主张：未授权模型训练与生成的核心法律风险' },
  { label: 'IFPI：Global Principles for the Eligibility of Recordings Developed Using AI in Official Charts（2026-07-30）', url: 'https://www.ifpi.org/ifpi-rolls-out-global-principles-for-the-eligibility-of-recordings-developed-using-ai-in-official-charts-worldwide', note: 'IFPI 全球榜单原则：AI 服务须合法授权、作品须实质由人创作、无操纵、遵守版权/人格权与 AI 条款、向消费者标注；ARIA 自 2026-08-31 起排除全 AI 生成曲目进入官方榜' },
  { label: 'Recording Academy：69th Grammy Awards Rules Book（2026-06）', url: 'https://media.grammy.net/uploads/2026/06/69_Rulebook_06112026-FINAL2.pdf', note: '仅人类创作者可报名/提名/获奖；含 AI 素材者须人类作者贡献“有意义且超过 de minimis”并与奖项类别相关；全 AI / 仿声翻唱不能作为人类表演或词曲主体参评' },
  { label: 'Deezer Newsroom：Deezer activates AI music filter（2026-12-21）', url: 'https://newsroom-deezer.com/2026/12/deezer-activates-ai-music-filter', note: 'Deezer 2025-06 成为首家标注全 AI 的平台，2026-07 起删除欺诈及 ≥6 个月无播放 AI 曲目，2026-12-21 上线用户一键屏蔽 AI；Ipsos 八国调查 80% 要求 AI 生成与辅助均标注、60% 反对全 AI 进主榜' },
  { label: 'YouTube Blog：YouTube AI music artist protections（2026-12-04）', url: 'https://blog.youtube/news-and-events/youtube-ai-music-artist-protections/', note: 'YouTube Music 2026-10 上线 Fully / Partly / No Gen AI 三级标签；2026-12-04 起把全 AI 曲目排除出订阅版税，并推出演唱声音 likeness detection、降低低质 AI 推荐；TIDAL 自 2026-12-09 起拒收/删除全 AI 曲目' },
  { label: 'The White House / U.S. Copyright Office：Copyright and Artificial Intelligence, Part 2（2025-01-29）', url: 'https://www.copyright.gov/ai/Copyright-and-Artificial-Intelligence-Part-2-Copyrightability-Report.pdf', note: '美国版权局：版权只保护人类作者；纯 AI 生成物不可版权，单靠 prompt 不构成充分控制；人类对输出的可感知贡献、选择/编排/修改可受保护，逐案判断' },
  { label: 'Tennessee Governor：Gov. Lee Signs ELVIS Act Into Law（2024-03-21）', url: 'https://www.tn.gov/governor/news/2024/3/21/photos--gov--lee-signs-elvis-act-into-law.html', note: '田纳西 ELVIS Act 2024-07-01 生效：将声音及 AI 模拟纳入保护，禁止以工具主要用途生成特定人声音；加州 AB 2602/1836 与纽约死后 §50-f 于 2025 起陆续生效' },
  { label: 'Goldman Sachs Research：Music in the Air 10 Years On（2026-10）', url: 'https://goldmansachs.com/pdfs/insights/goldman-sachs-research/music-in-the-air-10-years-on/report.pdf', note: 'AI 仅占版税池约 0.1%（Goldman 2025-06），基准情形 2035 年为录音版权方年增收约 10%（约 33 亿美元），但警告数百万 AI 曲目分流版税池；CISAC/PMP 预测 2028 年 AI 或使音乐创作者收入面临约 24% 风险' },
  { label: 'Music Business Worldwide：Emerging markets, superfans, and price rises — Goldman Sachs Music in the Air（2025-06-03）', url: 'https://musicbusinessworldwide.com/emerging-markets-superfans-and-price-rises-7-takeaways-from-goldman-sachs-new-music-in-the-air-report', note: 'Goldman 模型假设约 20% 付费流媒体订阅者为超级粉丝、支出约为普通订阅者 2 倍；2025E 约 1.65 亿超级粉丝；2026 年潜在年增量约 43 亿美元、2035 年约 66 亿美元（均为投行模型估算，非实测）' },
  { label: 'Music Business Worldwide：Goldman Sachs just told the music industry to sell to fans first（2026-10-30）', url: 'https://www.musicbusinessworldwide.com/goldman-sachs-just-told-the-music-industry-to-sell-to-fans-first', note: 'D2C 数字收入从“数千万美元级”向“数亿美元级”增长；近 50% 粉丝在 pay-what-you-want 店面愿支付高于最低价；Bandcamp 平均约 82% 销售款给音乐人/厂牌；J. Cole 约 60 万网站注册对应 80 万+ 巡演预售票' },
  { label: 'IFPI：Global Music Report 2026 — Global recorded music revenues grow 6.4%（2026-03）', url: 'https://www.ifpi.org/global-music-report-2026-global-recorded-music-revenues-grow-6-4-as-record-companies-drive-innovation/', note: '2025 年全球录制音乐收入 317 亿美元（+6.4%）；付费流媒体订阅账户 8.37 亿；实体收入 53 亿美元（+8.0%）、黑胶 +13.7% 连续第 19 年增长；亚洲占全球实体收入 45.1%' },
  { label: 'Spotify for Artists：Super Listeners — Your Guide for Developing Fans Who Go Deeper（2025-07-22）', url: 'https://artists.spotify.com/blog/super-listeners-your-guide-for-developing-fans-who-go-deeper', note: 'Spotify 口径 super listeners 仅占艺人月听众约 2%，却贡献 18%+ 月播放、50% 站内演唱会票销售、分享概率 9 倍、播放量为普通听众 20 倍、6 个月后仍听比例 >50%（平台自有口径）' },
  { label: 'Spotify Newsroom：How Reserved by Spotify Works（2026-06-18）', url: 'https://newsroom.spotify.com/2026-06-18/reserved-by-spotify-guide', note: 'Reserved by Spotify 为最忠诚 Premium 订阅者预留最多 2 张巡演票、专属购买窗口约 1 天，通过 Ticketmaster 结算，Spotify 不加收费用：票务权益成为订阅留存而非独立付费档' },
  { label: 'Spotify for Creators：Introducing Memberships on Spotify（2026-10-20）', url: 'https://creators.spotify.com/resources/memberships', note: 'Spotify Memberships 让播客创作者卖会员，网页结账，创作者留 90%（平台费 10% 含支付处理、外汇、打款费）——说明超级粉丝订阅产品更偏向网页结账与高到手率' },
  { label: 'Patreon Help Center：A standard platform fee for new creators（2025-08-04 起）', url: 'https://support.patreon.com/hc/en-us/articles/36426991446797-A-standard-platform-fee-for-new-creators-effective-after-August-4-2025', note: 'Patreon 新创作者标准平台费 10%，美国卡支付处理约 2.9%+$0.30：粉丝付 $10 → 平台 $1.00 + 处理 $0.59 → 创作者约 $8.41（税前）' },
  { label: 'Variety：Patreon Touts $13 Billion Paid to Creators to Date（2026-12-14）', url: 'https://variety.com/2026/digital/news/patreon-13-billion-paid-creators-jack-conte-1236972751/', note: 'Patreon 累计支付创作者 130 亿美元（2013 以来）、25M+ 付费会员、300,000+ 创作者、网络 80M+ 粉丝；第三方估算平均 ARPU 约 $6.67/月，收入分布高度头部化' },
  { label: 'TIDAL Magazine：Artists on Tidal Can Now Sell Merch and Music Directly to Their Fans with a 0% Platform Fee（2026-08-31）', url: 'https://tidal.com/magazine/article/merch-music-0-percent-platform-fee/1-99179', note: 'TIDAL 2026-08-31 起把 D2F 直接销售平台费降至 0%，只余标准支付处理费：D2C 直营的到手率成为平台竞争点' },
  { label: 'YouTube Help：YouTube partner earnings overview', url: 'https://support.google.com/youtube/answer/72902', note: '频道会员、Super Chat、Super Stickers、Super Thanks 创作者净收入分成 70%；iOS 内购先扣 App Store 费用，实际到手低于网页 / Android' },
  { label: 'Kickstarter Help：Fees — United States', url: 'https://www.kickstarter.com/help/fees', note: 'Kickstarter 平台费 5% + 支付处理 3% + $0.30；全有或全无——未达目标支持者不被扣款。音乐类历史成功率约 50.5%，78.2% 成功项目融资 <$1 万、平均约 $7,849（研究估算）' },
  { label: 'Variety：It Is “Unlikely” That PledgeMusic Artists and Creditors Will Be Paid（2019-10-22）', url: 'https://variety.com/2019/biz/news/pledgemusic-artists-creditors-not-paid-1203379599/', note: 'PledgeMusic 清算时负债约 957 万美元、资产约 2 万美元，艺术家几乎无法收回众筹欠款：未履约风险与资金隔离是粉丝众筹核心教训' },
  { label: 'Recurly：Churn Rate Benchmarks（2026-07 数据）', url: 'https://recurly.com/research/churn-rate-benchmarks', note: '数字媒体与娱乐订阅月度 churn 中位约 4.14%/月（自愿 2.55% + 非自愿 1.59%），年化约 39.8%；7%/月以上视为高风险：游戏会员周 churn 基准据此校准' },
  { label: 'California Attorney General：Consumer Alert on California’s Automatic Renewal Law（2025-09-03）', url: 'https://oag.ca.gov/news/press-releases/attorney-general-bonta-issues-consumer-alert-california%E2%80%99s-automatic-renewal-law', note: '加州自动续费法（含 AB 2863，2025-07-01 生效）要求清晰披露、同渠道便捷取消、保存同意记录；英国新订阅合同规则 2027-01-01 起、FTC 2024 一键取消规则被撤后旧规则 2026 恢复' },
  { label: 'Universal Music Group：Annual Report 2025（2026-03）', url: 'https://assets.ctfassets.net/e66ejtqbaazg/1udUsEw4KyDsBdqhT4r0B6/d953d514b1cc208068aac7e18a517b85/UMG_2025_Annual_Report.pdf', note: 'UMG FY2025 收入 €12,507M；营业成本 €7,196M（57.5%，其中艺人成本 €5,836M=46.7%、产品成本 €1,360M=10.9%）；SG&A €2,982M（23.8%）；营业利润 €1,998M=16.0%；EBITDA 20.3%、调整后 EBITDA €2,810M=22.5%；录制音乐分部调整后 EBITDA 利润率 25.6%、周边/其他 €16M/€811M=2.0%' },
  { label: 'Warner Music Group：FY2026 Results 8-K（2026-11-19）', url: 'https://www.sec.gov/Archives/edgar/data/1319161/000131916126000040/q42026ex991.htm', note: 'WMG FY2026（截至 2026-09-30）收入 $7,437M、营业成本 $3,997M（53.7%）、SG&A $1,912M（25.7%）、营业利润 $1,177M=15.8%、调整后 OIBDA $1,770M=23.8%；FY2025 受重组减值影响营业利润率 10.3%/调整后 OIBDA 21.5%；录制音乐 FY2026 营业利润率 21.8%/调整后 OIBDA 25.9%、出版 18.0%/28.9%' },
  { label: 'Sony Group：FY2026 Consolidated Financial Results / 20-F（2026-05/06）', url: 'https://www.sec.gov/Archives/edgar/data/313838/000119312526274893/d28719d20f.htm', note: 'Sony Music FY2026（截至 2026-03-31）销售 ¥2,120.1B、营业利润 ¥447.0B（约 21.1%，含 Peanuts 追加收购一次性重估收益 ¥34.7B，剔除后约 19.4%）；FY2025 销售 ¥1,842.6B、营业利润 ¥357.3B（约 19.4%）' },
  { label: 'Soundcharts：How Do Record Labels Make Money? Inside the Release Cycle（2019-12-31）', url: 'https://soundcharts.com/en/blog/splits-and-profits-record-deals-analysis', note: '行业拆解：传统唱片约 15/85 艺人/厂牌分成、营销 14% + 推广 10% 流水费率；单曲录制/混音/母带 $8K、MV $50K；中等主流发行周期约需 1.74 亿次流媒体才回本；net profit deal 为扣除全部成本后净利 40–50% 分成' },
  { label: 'Arts Law Centre of Australia：Recording Agreement Factsheet（2024-06）', url: 'https://www.artslaw.com.au/wp-content/uploads/2024/06/09_Recording_Agreement_Factsheet.pdf', note: '传统唱片约艺人版税常见 15%–25% of PPD / 批发价（新人更低）；独立厂牌 net receipts / 50-50 净利分成需先扣制作、营销、推广、出版机械等成本' },
  { label: 'Sound on Sound：Running Your Own Record Label, Part 4', url: 'https://www.soundonsound.com/music-business/running-your-own-record-label-part-4', note: '独立厂牌经验：每张专辑约 £4 收入中，营销约 25%、制造约 25%，剩余 50% 才覆盖艺人版税、出版版税与厂牌利润——完整成本后利润率远低于 70%' },
  { label: 'DiMA：2025 Streaming Report（每 $100 美国订阅收入分账）', url: 'https://dima.org/wp-content/uploads/dlm_uploads/2025/06/dima-2025-streaming-report.pdf', note: 'DSP $26.30、唱片公司 $43.28、录音艺人 $9.23、制作协作者 $2.34、词曲作者 $8.24、出版商 $3.66（未计 recoupment）——消费者每 $100 中厂牌实收约 $43，不是利润' },
  { label: 'Spotify：FY2025 20-F 与 Loud & Clear（2026）', url: 'https://www.sec.gov/Archives/edgar/data/1639920/000162828026006874/R3.htm', note: 'Spotify FY2025 收入 €17.186B、营业成本 €11.690B（68.0%）、营业利润 €2.198B（12.8%）；2024 年向权利方支付约 $10B、2025 年 >$11B（约一半流向独立艺人/厂牌）；流媒体单价因平台/地区而异，典型 Spotify 权利方毛收入约 $3.0–4.4/千次' },
  { label: 'UK CMA：Music and Streaming Market Study Final Report（2022-11）', url: 'https://www.gov.uk/government/publications/music-and-streaming-market-study-final-report/executive-summary', note: '主流厂牌录制艺人平均毛分成率 2021 年 26.3%（2017 年 25.0%）；扣制作人分点等后录制艺人约占英国流媒体总收入 16%、词曲作者约 12%；100 万次/月播放对应艺人约 £12,000/年' },
  { label: 'Billboard：A2IM 2025 会员调查（独立厂牌制作成本）', url: 'https://www.billboard.com/pro/new-law-indie-musicians-more-financial-freedom-guest-column', note: 'A2IM 2025-07：专辑制作平均近 $33,000、单曲平均近 $3,100；独立作品也需把录制/营销/发行纳入成本' },
  { label: 'Business Insider：Why Recording an Album Is So Expensive', url: 'https://www.businessinsider.com/how-much-money-record-album-independent-vs-label', note: '主流全长专辑录制常见 $250,000–$300,000；混音+母带 $2,500–$10,000/首；独立 vs 大厂牌制作预算差距决定单张回本难度' },
  { label: 'Billboard / Shot Tower Capital：Music Catalog Market to Stay Attractive Despite Slowing Industry Growth（2025-04-01）', url: 'https://www.billboard.com/pro/music-catalog-market-attractive-slower-growth-shot-tower/', note: '2024 成交：出版普通 16.1× NPS / 含标志性 17.5×（2021 峰值 19.4×）；母带普通 13.0× NLS / 含标志性 14.2×（2022 峰值 16.3×）；ABS LTV 最高 65%、银行 55%——游戏倍数曲线锚点' },
  { label: 'Billboard / Citrin Cooperman：2025 Music Catalog Valuations Top $13B（2026-04-06）', url: 'https://www.billboard.com/pro/citrin-cooperman-music-catalog-valuations-top-13-b/', note: '2025 年 566 个曲库估值近 $13B；老母带/混合 >17×、纯出版约 15×、年轻母带 13.7×；纯出版占 41%、混合约 40%——档位/年龄/权利折溢价依据' },
  { label: 'Billboard / Citrin Cooperman：Music Catalog Market Worth $20 Billion（2025-05-27）', url: 'https://www.billboard.com/pro/music-catalog-market-worth-citrin-cooperman-experts/', note: '2022–24 十年以上曲库平均倍数：Pop 17.6×、Hip-hop 17.4×、Latin 17.1×、Country 16.8×、Rock 16.7×；1970s–80s 流媒体现金流复合增速约 18%–20%——游戏流派/年代微调依据' },
  { label: 'FCA / Hipgnosis Songs Fund：Recommended Cash Acquisition by Lyra Bidco（Blackstone）Scheme Document（2024-06-13）', url: 'https://data.fca.org.uk/artefacts/NSM/Portal/NI-000099109/NI-000099109.pdf', note: 'Blackstone 1.31 美元/股、股权价值约 15.84 亿美元；较 2024-03-31 运营 NAV 1.188 美元溢价 10.3%，较 71p 收盘价溢价约 49%——NAV 与市价/收购价必须分开建模' },
  { label: 'Hipgnosis Songs Fund RNS：Shot Tower Valuation Update（2024-03-04）', url: 'https://test.hipgnosissongs.com/wp-content/uploads/2024/03/240304-Update-on-DD-revised.pdf', note: '组合公允价值较 2023-09 下调 26.3%；中值 15.9× 净版税收入、加权折现率中点 9.63%；约 65% 收入来自被动版税——曲库基金 NAV 不透明的真实风险案例' },
  { label: 'FCA / Round Hill Music Royalty Fund：Recommended Cash Acquisition by Concord（2023-09-23）', url: 'https://data.fca.org.uk/artefacts/NSM/Portal/NI-000083101/NI-000083101.pdf', note: 'Concord 1.15 美元/股、股权价值约 4.688 亿美元、51 个曲库 >15 万首歌；较 0.69 美元收盘溢价 67.3%，但较 1.30 美元经济 NAV 折价 11.5%' },
  { label: 'Federal Reserve：Open Market Operations（FOMC 目标利率 2021–2026）', url: 'https://www.federalreserve.gov/monetarypolicy/openmarket.htm', note: '政策利率 2021 年 0–0.25% → 2023-07 5.25%–5.50% → 2024 年降至 4.25%–4.50% → 2025 年 3.50%–3.75% → 2026 年 4.00%–4.25%；曲库折现率/贷款定价随周期变化' },
  { label: 'FRED / ICE BofA：10Y Treasury Constant Maturity 与 US High Yield Effective Yield', url: 'https://fred.stlouisfed.org/series/GS10', note: '10Y 美债月均 2021-12 1.47% → 2026-11 4.97%；美国高收益债有效收益率 2026-12-22 8.41%、2025 年末 6.53%——曲库 required yield 8%–12% 与 ABS 成本 5.6%–7.5% 的宏观锚' },
  { label: 'Hipgnosis Songs Fund：Annual Report FY2023 与 Shot Tower 估值更新', url: 'https://www.annualreports.com/HostedData/AnnualReports/PDF/LSE_SONG_2023.pdf', note: 'FY2023 全口径现金管理成本约净收入 20.8%（顾问费 8.5% + 行政/法律 12.4%）；catalog bonus 计提 $4,376 万；股息覆盖仅 1.07x；2024-03 独立估值下调 26.3% 至 15.9× 净收入 / 折现率 9.63%' },
  { label: 'Billboard：How Asset-Backed Securities Are Changing the Music Catalog Market（2024-06-05）', url: 'https://www.billboard.com/pro/music-catalog-market-asset-backed-securities/', note: '曲库 ABS 成为私募/大厂牌收购核心融资；ABS LTV 可到 65%、银行约 55%；曲库现金流被证券化后仍须保留服务/管理费与契约储备' },
  { label: 'Music Business Worldwide / Luminate：Global audio streams jumped 14% in 2024 to 4.8 trillion', url: 'https://www.musicbusinessworldwide.com/global-audio-streams-jumped-14-in-2024-to-4-8-trillion-as-pop-music-was-the-fastest-growing-genre-in-the-us', note: '2024 年美国 catalog 占专辑等价消费 73.3%；catalog 销量 +6.5% vs current +3.2%——曲库是流媒体大盘主要增量' },
  { label: 'Luminate：2025 Year-End Music Report（2026-01）', url: 'https://luminatedata.com/wp-content/uploads/2026/01/2025-Year-End-Music-Report-1.2026.pdf', note: '2025 美国 ODA 总盘 +4.6% 但 current（18 个月内）-1.6%；Fleetwood Mac《Dreams》（1977）仍 3.874 亿播放全美 #28；Led Zeppelin 纪录片带来持续 +16%' },
  { label: 'Billboard：Tina Turner 去世周流媒体 +1,367% 与 Stranger Things S5 老歌回潮', url: 'https://www.billboard.com/music/chart-beat/tina-turner-streaming-sales-posthomous-activity-impact-1235344953/', note: '去世/剧集同步等事件脉冲可达 +100%–+1,400%，但通常 4–8 周回落并留下 10%–30% 残留；游戏用 26–52 周临时加成 + 低概率事件表达' },
  { label: 'Billboard：Studios Are Rushing to Record Music in Hi-Def Surround Sound（Dolby Atmos 成本，2022-06-10）', url: 'https://www.billboard.com/pro/dolby-atmos-spatial-audio-recording-studios-audio-mixing-format/', note: 'Atmos mastering 约 $350/曲，叠加约 $1,200 立体声混音；整套沉浸式混音约为立体声 1.5× 成本；播放增长无公开因果，重制/空间音频收益属合理设计假设' },
  { label: 'Billboard：My Chemical Romance 20 周年再版 Billboard 200 #139→#1 与 Beatles Super Deluxe', url: 'https://www.billboard.com/music/chart-beat/my-chemical-romance-black-parade-billboard-200-number-one-1236374049/', note: 'MCR《The Black Parade》20 周年版靠 15 种黑胶 + 巡演从 #139 冲 #1；Beatles 年度 Super Deluxe（Atmos/未发行 take/demo）成为曲库再版模板——实体收藏再版可显着抬高年化 NPS' },
  { label: 'U.S. Copyright Office：17 U.S.C. §203 / §304 版权终止权（含 2026 Vetter 案海外权利影响）', url: 'https://www.copyright.gov/title17/92chap2.html', note: '§203：1978 年后转让 35 年后 5 年窗口；§304(c)：1978 年前版权 56 年后窗口；通知须提前 2–10 年；2026 第五巡回 Vetter 案将终止权延伸至海外版权，游戏用 5–12 年后年化 NPS −35%–55% 表达' },
  { label: 'Billboard Explains: The Year-End Charts（2023-12-20）', url: 'https://www.billboard.com/music/music-news/billboard-explains-year-end-charts-1235562664/', note: '年榜是“榜期（chart year）”内每周榜单表现累计，不是单周峰值/发行年；2023 榜期为 2022-11-19 至 2023-10-21；长红可压过短暂夺冠' },
  { label: 'Billboard：Morgan Wallen’s ‘I’m the Problem’ Is the Top Billboard 200 Album of 2026（2026-11-30）', url: 'https://www.billboard.com/music/chart-beat/morgan-wallen-im-the-problem-top-billboard-200-album-2026-1236387102/', note: '2026 榜期 2025-10-25–2026-10-17；2025 年发行的专辑在 2025 年榜 #2（12 周冠军计入 2025 榜期）、2026 年榜 #1（其余 2 周冠军计入 2026 榜期）——同一作品可连续多年进年榜' },
  { label: 'Billboard：Lady Gaga & Bruno Mars’ ‘Die With a Smile’ 2025 Year-End Hot 100 No. 1（2025-12-09）', url: 'https://www.billboard.com/lists/lady-gaga-bruno-mars-2025-year-end-billboard-hot-100', note: '2024-08 发行的单曲成为 2025 年度 Hot 100 冠军（2025 榜期 2024-10-26–2025-10-18；在榜 60 周、Top10 51 周）——年榜按榜期累计，不按发行年' },
  { label: 'Billboard 1990-12-22 Year In Music（World Radio History 存档 PDF）', url: 'https://www.worldradiohistory.com/Archive-All-Music/Billboard/90s/1990/Billboard-1990-12-22.pdf', note: '1990 年榜说明：按 1989-11-18 至 1990-11-17 资格期每周在榜位置的反向点数系统累计，各榜有独立点数表——历史 Billboard 年榜一直按榜期累计' },
  { label: 'Wikipedia：Billboard Year-End Hot 100 singles of 2025', url: 'https://en.wikipedia.org/wiki/Billboard_Year-End_Hot_100_singles_of_2025', note: '年度 Hot 100 固定 100 首；2025 年榜按 2024-10-26 至 2025-10-18 数据计算（2024 年发行的歌可在 2025 年榜夺冠）' },
  { label: 'Recording Academy：69th GRAMMY Awards Rulebook（2026-06）', url: 'https://media.grammy.net/uploads/2026/06/69_Rulebook_06112026-FINAL2.pdf', note: '格莱美资格期 2025-08-31–2026-08-28；首轮提名投票 + 终审投票，仅 Recording Academy 投票会员；专辑至少 5 首不同曲目且总时长 ≥15 分钟（或 ≥30 分钟不限曲目）；新录制内容占比 2027 起由 >75% 降至 >66%' },
  { label: 'Recording Academy：2027 GRAMMYs New Categories & Rule Updates（2026-06-16）', url: 'https://www.grammy.com/news/2027-grammys-new-categories-rule-updates', note: '年度专辑新录制内容门槛 75%→66%；最佳新人同一艺人最多报名次数 3→4 次且此前未获提名——游戏按“学院派苛刻”方向：提高口碑/榜单门槛、加重口碑权重、削弱公关与商业保送' },
  { label: 'Simkins：Talent Agency Agreements — key provisions（2024-02）', url: 'https://www.simkins.com/news/talent-agency-agreements-key-provisions-for-talent-and-agency', note: '经纪 / 管理佣金常见 10%–20%；独家条款（exclusive worldwide basis）是最核心谈判点——游戏沿用合约 bookingShare（10%–40%）作为商务分成' },
  { label: 'Venable：From Deal to Deliverables — Navigating Celebrity Endorsement Agreements（2026-12）', url: 'https://www.venable.com/-/media/files/events/2026/12/navigating-celebrity-endorsement-and-influencer-agreements.pdf', note: '代言合约结构：initial term（服务与独家）/ usage term（形象使用）/ option（续约）/ takedown；付费使用、品类独家、道德条款、绩效补偿（销售分成 / 里程碑奖金）' },
  { label: 'adidas：adidas terminates partnership with Ye immediately（2022-10-25）', url: 'https://www.adidas-group.com/en/media/press-releases/adidas-terminates-partnership-with-ye-immediately/', note: '反犹言论触发道德条款：立即终止 Yeezy 合作、停止生产与全部付款；游戏用「连续 2 周审查 → 解约 + 追偿 25% 签约金」表达' },
  { label: 'Reuters：Adidas ends Ye deal over hate speech（2022-10-25）', url: 'https://www.reuters.com/business/adidas-plans-end-kanye-west-partnership-after-controversies-bloomberg-news-2022-10-25', note: '解约预计冲击 adidas 2022 年净利约 $250M；名人代言风险不只是代言费，品牌方声誉与库存损失更大' },
  { label: 'Reuters：Pepsi pulls Kendall Jenner ad after social media backlash（2017-04-06）', url: 'https://www.reuters.com/article/business/pepsi-pulls-kendall-jenner-ad-after-social-media-backlash-idUSKBN17809A', note: '广告战役 24 小时内撤下并道歉：短期 campaign 同样受舆论反噬，品牌方会立即止损' },
  { label: 'NPR：Accenture Dumps Tiger Woods（2009-12-13）', url: 'https://www.npr.org/sections/thetwo-way/2009/12/accenture_dumps_tiger_woods.html', note: '丑闻爆发数日内 Accenture 立即解约、Gillette 缩减投放，而 Nike 选择继续——同一丑闻下不同品牌的道德条款执行尺度不同' },
  { label: 'NYT：How Much Do Celebrities Make From Fashion Deals?（2025-06-26）', url: 'https://www.nytimes.com/2025/06/26/t-magazine/fashion-brands-celebrity-endorsement-pay.html', note: '代言报酬从数千到数千万美元不等，取决于知名度、交付物、期限与品类；品牌大使 / 联名 / 短期 campaign 是三种主流形态' },
  { label: 'Bloomberg Law：Influencer Marketing Agreements — commercial drafting guide', url: 'https://www.bloomberglaw.com/external/document/X2FS84VO000000/commercial-drafting-guide-influencer-marketing-agreements', note: '独家条款（不得代言竞品）+ 道德 / 声誉条款（negative publicity）是品牌方标准保护；游戏量化为活跃合约品类独家与道德条款审查' },
  { label: 'Smart Music Business：Sync Licensing for Independent Artists（2026-12）', url: 'https://smartmusicbusiness.com/sync-licensing-indie-artists', note: '2026 同步授权费率区间：独立电影 $1K–$15K、流媒体剧 $10K–$75K、电视网单集 $3K–$45K、全国电视广告 $50K–$800K+、AAA 游戏 $15K–$150K、大片厂预告片 $100K–$1.5M+' },
  { label: 'Chartlex：Sync Licensing Rate Calculator 2026', url: 'http://www.chartlex.com/tools/sync-rate-calculator', note: '按媒体列 sync-only / master-only / all-in 报价基准；广告授权期常 6–12 个月，影视多为长期 / 永久，长期与全球授权显著更贵' },
  { label: 'Dynamoi：Sync Licensing Fee Benchmarks（2026-01）', url: 'https://dynamoi.com/learn/music-distribution/sync-licensing-fee-benchmarks', note: '2024 全球同步授权收入约 $6.5 亿（录制音乐收入 2.2%）、美国约 $4.126 亿；全国电视广告常见 6–12 个月期限，续约 / 延长期限需重谈' },
  { label: 'keysig：Sync License Agreement — Fees, Terms, and MFN（2026-07）', url: 'https://keysig.co/learn/sync-licensing', note: '同步授权条款：media / territory / term / use type / exclusivity / MFN；广告常 1 年、电影常为版权寿命；独家需额外加价' },
  { label: 'Heard：How Sync Royalties Work — Fees and Backend（2026-07）', url: 'https://getheard.fm/guides/how-sync-royalties-work', note: '首付授权费与后端表演版税是两笔钱：影视 / 广告播出后 PRO（ASCAP/BMI 等）按 cue sheet 持续支付后端版税，部分 placement 后端可远超首付' },
  { label: 'Billboard：Here’s What Kate Bush’s ‘Stranger Things’ Boost Is Worth（2022-06-14）', url: 'https://www.billboard.com/pro/kate-bush-revenue-stranger-things-running-up-that-hill', note: '《Running Up That Hill》因《怪奇物语》S4 翻红：两周美国目录收入约 $41.5 万（超过前 21 周合计 $24.8 万）；Luminate 估算一个月流媒体版税约 $230 万' },
  { label: 'Billboard：Metallica’s ‘Master of Puppets’ & Stranger Things（2022-07/08）', url: 'https://www.billboard.com/music/chart-beat/stranger-things-number-one-top-tv-songs-chart-metallica-1235128315', note: '1986 年旧作借《怪奇物语》S4 终集首次进入 Hot 100（最高 #35），7 月单周 4,190 万点播流 + 2.06 万下载——同步授权让旧作重新上榜' },
  { label: 'BBC News：Saltburn sends Murder on the Dancefloor back into top 10（2024-01-05）', url: 'https://www.bbc.co.uk/news/newsbeat-67881277', note: 'Sophie Ellis-Bextor 2001 年单曲因电影《Saltburn》重回英国单曲榜 Top 10（首周 #8，随后 #2），20 多年后迎来最大流媒体周' },
  { label: 'Billboard：How Metallica Got Back ‘Master of Puppets’ — Sync Masters Ownership（2022-07-07）', url: 'https://www.billboard.com/pro/metallica-master-of-puppets-stranger-things-synch-masters-ownership', note: '同步授权涉及母带权与词曲权：拥有母带的艺人 / 公司拿走 master sync 收入，词曲版权另走 publishing sync；游戏简化为公司包办并计入首付 + 后端版税' },
  { label: 'ATRL Base：Worst charts/sales/stats manipulations（2022-04-21）', url: 'https://atrl.net/forums/topic/397540-worst-chartssalesstats-manipulations', note: '论坛盘点历史榜单操纵：Tidal 假播放、粉丝集资团购、多封面 / 多版本、捆绑与刷量——r86 粉圈打投作战室与平台反制的讨论来源' },
  { label: 'ATRL Base：What really is the solution to chart manipulation?（2026-06-15）', url: 'https://atrl.net/forums/topic/536347-what-really-is-the-solution-to-chart-manipulation', note: '论坛争论刷流 / 电台 / 多版本变体（同一首歌的不同版本是否分开计数）与平台过滤；2025+ 流媒体平台加强过滤但仍难杜绝' },
  { label: 'ATRL Base：IFPI, Sony, Universal and Warner get streaming manipulation sites shut down in Canada（2024-03-16）', url: 'https://atrl.net/forums/topic/469848-ifpi-sony-universal-and-warner-get-streaming-manipulation-sites-shut-down-in-canada', note: 'IFPI 与 Music Canada / 三大唱片投诉后 9 个刷流操纵网站在加拿大下线；游戏映射为机器刷流被清算与行业联合封禁' },
  { label: 'Reddit r/kpopthoughts：Streaming experience before and after Stationhead became widespread（2023-06-25）', url: 'https://www.reddit.com/r/kpopthoughts/comments/14ikcl0/streaming_experience_before_and_after_stationhead', note: 'Stationhead 集体听歌房让粉丝绑定付费账号同步播放（4000 听众 = 4000 次播放）；2018 年后成为粉圈刷播主力 → 游戏「集体听歌派对」2018+ 效率 ×1.25' },
  { label: 'Billboard：Billboard Introduces ‘Fan Packs’ to Album Charts（2023-05-04）', url: 'https://www.billboard.com/pro/billboard-fan-packs-album-charts', note: '周边捆绑收紧：Fan Pack 只含 merch 且必须含实体专辑，不可含门票 / 见面会 / 虚拟物品，数字 + 周边组合不计榜；须提前报备 Luminate' },
  { label: 'American Songwriter：How Billboard Aims To Stop Chart Manipulation With New Rules（2025-03-18）', url: 'https://americansongwriter.com/how-billboard-aims-to-stop-chart-manipulation-with-new-rules', note: '2025-02-28 Billboard 新规：D2C 数字专辑须兑换（redeem）+ hCaptcha；同一专辑 D2C 独占数字版本最多 4 个（含 deluxe）、不得首周中途上架；最低定价 $7.99；异常 D2C 店铺可被 90 天暂停报送；游戏映射为「多版本矩阵」与 2025 D2C 新规' },
  { label: 'Spotify Support：Artificial streaming and paid 3rd-party services that guarantee streams', url: 'https://support.spotify.com/us/artists/article/third-party-services-that-guarantee-streams', note: '人工刷流不计版税 / 不计榜单 / 影响推荐；2024-04 起每首每月 €10 罚金、移出歌单乃至下架；2024 年 IFPI 联合三大唱片封禁刷流站点' },
  { label: 'Spotify for Artists：Understanding Spotify charts / Track monetization eligibility', url: 'https://support.spotify.com/us/artists/article/track-monetization-eligibility', note: '榜单流使用独立防操纵公式；2024-04 起曲目须在过去 12 个月达 1,000 流且有最低独立听众门槛才进版税池——粉圈集中刷流未必算版税' },
  { label: 'The Guardian：The music industry is engineering artist popularity – listeners are right to be angry（2024-07-29）', url: 'https://www.theguardian.com/music/article/2024/jul/29/the-music-industry-is-engineering-artist-popularity-and-listeners-are-right-to-be-angry', note: '论坛与乐评对「autoplay / 算法 / 工业造星」的质疑；popheads / ATRL 常见「payola」「industry plant」争论' },
];

/* ---------------------------------- 商战手段定义 ---------------------------------- */

export interface MarketPlayDef {
  id: string;
  market: PlayMarketId;
  name: string;
  icon: string;
  fromYear: number;
  toYear?: number;
  costBase: number; // 2020 美元基准，按 dollarScale 通胀
  kinds: ('single' | 'album')[];
  requiresPhysical?: boolean;
  compilationOnly?: boolean;
  allowCompilation?: boolean;
  genres?: GenreId[];
  minFame?: number;
  pendingOnly?: boolean;
  maxAgeWeeks?: number;
  cooldownWeeks?: number; // 公司级冷却（同一打法两次之间的最小周数）
  repeatable?: boolean;   // 同一作品可重复使用（r41：专辑后追加单曲最多 3 次，每次费用 +35%）
  maxUses?: number;
  summary: string;
  effect: string;
  example: string;
  caution?: string;
}

const GUITAR: GenreId[] = ['rock', 'altrock', 'indie', 'punk', 'grunge', 'synthpop', 'pop', 'folk', 'emo'];
const JP_TIEIN: GenreId[] = ['pop', 'rock', 'synthpop', 'citypop', 'jpop', 'kpop', 'folk', 'rnb', 'edm', 'soul'];
const JP_KARAOKE: GenreId[] = ['pop', 'synthpop', 'citypop', 'jpop', 'rock', 'folk', 'soul', 'rnb', 'disco', 'funk', 'kpop'];
const KR_IDOL: GenreId[] = ['kpop', 'pop', 'hiphop', 'rnb', 'edm', 'synthpop', 'trap', 'rock'];
const KR_STAGE: GenreId[] = ['pop', 'kpop', 'hiphop', 'rnb', 'edm', 'synthpop', 'trap', 'rock', 'soul', 'funk', 'disco'];
const LATAM_CROSS: GenreId[] = ['latin', 'reggaeton', 'pop', 'rock', 'reggae', 'hiphop', 'rnb'];
const LATAM_DANCE: GenreId[] = ['latin', 'reggaeton', 'pop', 'edm', 'trap', 'hiphop', 'kpop', 'reggae'];
const LATAM_NETWORK: GenreId[] = ['latin', 'reggaeton', 'reggae', 'pop', 'rock', 'folk'];
const ANZ_ALT: GenreId[] = ['altrock', 'indie', 'rock', 'synthpop', 'pop', 'edm', 'house', 'grunge', 'emo', 'punk'];
const US_COUNTRY: GenreId[] = ['country', 'americana', 'bluegrass', 'rockabilly', 'folk'];

export const MARKET_PLAYS: MarketPlayDef[] = [
  /* ---------- 日本 ---------- */
  {
    id: 'jp_handshake', market: 'japan', name: '握手会 / 特典抽选券', icon: '🤝', fromYear: 2000, costBase: 20000,
    kinds: ['single'], requiresPhysical: true,
    summary: 'CD 内附握手券/合影券/抽选券，偶像与粉丝面对面；粉丝为多张入场券复数购买。',
    effect: '日本实销 ×1.35（2 周）、流媒体 ×1.06；死忠 +6%、粉丝 +2%、粉圈口碑 +2。26 周内对同一艺人重复使用：效果降至 ×1.18，公众口碑 -2、粉圈口碑 -1（“商法过度”批评）。',
    example: 'AKB48 2009 年总选举单曲起把 CD 变成握手会/投票入场券，连续数十张单曲首周破百万；日本媒体也长期批评“商法过度”。',
    caution: '日本实销纯靠实体；必须带实体格式。重复压榨同一艺人会反噬口碑。',
  },
  {
    id: 'jp_multi_edition', market: 'japan', name: '多版本 CD（通常盘/初回限定/FC 盘/CD+DVD）', icon: '💿', fromYear: 1982, costBase: 28000,
    kinds: ['single', 'album'], requiresPhysical: true,
    summary: '同一作品推出通常盘 + 初回限定 A/B/C + 粉丝俱乐部盘 + CD+DVD 多封面多特典版本，直接放大 Oricon 首周。',
    effect: '日本 Oricon 榜单单位 ×1.60（多版本加权：通常盘/初回/数量限定 + 2003 后 CD+DVD）并叠加日本实销 ×1.15（2 周）、流媒体 ×1.05、粉圈口碑 +1。',
    example: '日本 CD 黄金期以来的标准冲榜动作：初回限定盘、通常盘、FC 盘、店头特典与 CD+DVD 视觉盘并行；Oricon 以实体版本数计入首周。',
    caution: '每个作品只能配置一次；实体生产与特典成本高。',
  },
  {
    id: 'jp_tie_in_drama', market: 'japan', name: '剧集 / 动画 / CM 主题曲联动', icon: '📺', fromYear: 1972, costBase: 50000,
    kinds: ['single'], genres: JP_TIEIN,
    summary: '把单曲做成月 9 剧、动画或大型 CM 的主题曲（タイアップ），借电视黄金档全国曝光。',
    effect: '日本实销 ×1.38（4 周）、流媒体 ×1.22（4 周）、热度 +12、电台 momentum +0.08、公众口碑 +1、粉圈口碑 +1.5。',
    example: '日本单曲最强的传统曝光：电视剧/动画/饮料汽车 CM 的 Tie-in 能让新人在数周内全国熟知；《美少女战士》《悠长假期》等主题曲均成国民热曲。',
    caution: '仅限适配流派的单曲；费用高昂，但长尾强。',
  },
  {
    id: 'jp_karaoke_ringtone', market: 'japan', name: '卡拉OK / 着うた 手机铃声', icon: '🎤', fromYear: 1978, costBase: 16000,
    kinds: ['single'], genres: JP_KARAOKE,
    summary: '把副歌做成卡拉OK必点曲，并在 2002–2012 年同步攻占着うた/着メロ手机铃声下载榜。',
    effect: '日本实销 ×1.10（3 周，2002–2012 着うた黄金期 ×1.18）、流媒体 ×1.20（2002–2012 ×1.40）、长尾流媒体额外 ×1.32（4 周）、热度 +7。',
    example: '1978 年后卡拉OK成为日本全民娱乐；2002–2010 着うた/着メロ让单曲在发片后数月持续爆卖，多首 2000s 单曲因此破百万配信。',
    caution: '偏旋律/副歌抓耳的流行、摇滚、演歌系；对硬核说唱/金属效果有限（已限定流派）。',
  },
  {
    id: 'jp_rental', market: 'japan', name: '唱片租赁店铺货（TSUTAYA / Geo）', icon: '📼', fromYear: 1975, toYear: 2008, costBase: 14000,
    kinds: ['album'], requiresPhysical: true,
    summary: '把专辑铺进日本独有的唱片租赁网络，让歌迷先低价租听、再买专辑与演唱会门票。',
    effect: '日本实销 ×1.12（6 周长尾）、流媒体 ×1.08（6 周）、热度 +10、日本地区欢迎度 +4。',
    example: '日本是主要市场中少数允许唱片租赁的国家：TSUTAYA/Geo 在 1980–2000s 极盛，租借文化让专辑慢热长销，也让单曲被更多人听到。',
    caution: '仅限专辑实体；进入 2009 年后租赁店式微（2008 截止）。',
  },
  {
    id: 'jp_tv_music_stage', market: 'japan', name: '歌番组铁板打歌（Music Station / CDTV / FNS）', icon: '🎶', fromYear: 1978, costBase: 30000,
    kinds: ['single', 'album'],
    summary: '连续数周登上日本主流音乐节目现场打歌，把电视曝光转成 Oricon 实体购买。',
    effect: '日本实销 ×1.22（3 周）、流媒体 ×1.12（3 周）、热度 +10、电台 momentum +0.06、公众口碑 +1、粉圈口碑 +1。',
    example: 'Music Station（1986 起）、CDTV（1989 起）、FNS 歌谣祭、红白歌会构成日本音乐节目的铁板曝光链；发片周上节目几乎是标准动作。',
    caution: '费用中等，适合发片期冲首周与次周续航。',
  },
  {
    id: 'jp_best_of_showdown', market: 'japan', name: '精选正撞（A BEST × Distance 型）', icon: '⚔️', fromYear: 1985, costBase: 60000,
    kinds: ['album'], requiresPhysical: true, compilationOnly: true, maxAgeWeeks: 1, cooldownWeeks: 10,
    summary: '让精选集与对手的年度大片同周正面对撞，把“两强相争”做成全民话题——双方都大卖。',
    effect: '启动即获日本实销 ×1.32（3 周）、销量 boost ×1.22（2 周）、热度 +14，对手同步增强 12%；按本周榜单结算：胜出额外销量 ×1.35/流媒体 ×1.25（3 周）并再次拉动日本 ×1.20/2 周，惜败也按“虽败犹荣·两张大卖”获得巨额长尾。',
    example: '2001-03-28 滨崎步临时把首张精选《A BEST》提前到与宇多田光《Distance》同日发行：首周 287.5 万 vs 300.3 万，累计 429 万 vs 447 万，双双成为日本史上最高首周专辑之一，话题效应远超普通发行。',
    caution: '仅限精选集（Greatest Hits）且带日本实体版；启动后仍会消耗日本卖气（精选的代价），但话题与销量能把损失赚回来。需在待发行或上线首周内启动。',
  },

  /* ---------- 韩国 ---------- */
  {
    id: 'kr_fansign', market: 'korea', name: '粉丝签售会 + 随机小卡', icon: '🖊️', fromYear: 2010, costBase: 28000,
    kinds: ['album'], requiresPhysical: true,
    summary: '专辑内附签售会抽选券与随机小卡，粉丝为抽中签售/集齐小卡一次买 4–8 本冲 Hanteo 初动。',
    effect: '韩国实销 ×1.48（2 周）、流媒体 ×1.08、粉圈口碑 +3、死忠 +8%、粉丝 +3%。26 周内对同一艺人重复使用：效果降至 ×1.25，公众口碑 -2、粉圈口碑 -2（“囤积销量/剥削粉丝”批评）。',
    example: '2010s 起 K-pop 专辑内附签售抽选与随机小卡，粉丝平均买多本冲初动；2023 年韩国消费者院调查 50 张专辑 128 版本中 96.9% 含随机小卡、52.7% 为特典而买。',
    caution: '必须发行实体专辑；重复压榨同一团体会反噬口碑。',
  },
  {
    id: 'kr_photocard', market: 'korea', name: '写真集 / 小卡多版本', icon: '🃏', fromYear: 2012, costBase: 32000,
    kinds: ['album'], requiresPhysical: true,
    summary: '同一张专辑推出 4 款写真封面/小卡版本 + 店头预售特典（POB），把收藏欲转成首周出货量。',
    effect: '配置 4 个封面版本：Circle 综合榜单位 ×1.21（korea coverVariants）并叠加韩国实销 ×1.22（2 周）、流媒体 ×1.10、粉圈口碑 +1.5。',
    example: 'EXO/BTS 之后“多版本写真 + 随机小卡 + 预售特典”成为 K-pop 标准配置；粉丝按版本收集，Circle 首周销量随之暴涨。',
    caution: '每张专辑只能配置一次；与粉丝签售连续使用可能被视为过度商法。',
  },
  {
    id: 'kr_music_show', market: 'korea', name: '音乐节目打歌回归', icon: '🎙️', fromYear: 1995, costBase: 22000,
    kinds: ['single', 'album'], genres: KR_STAGE,
    summary: '连续 2–3 周登上 M Countdown / Music Bank / Music Core / Inkigayo 打歌舞台，冲“一位”与大众认知。',
    effect: '韩国实销 ×1.22（3 周）、流媒体 ×1.15（2 周）、热度 +9、话题 +6、公众口碑 +0.8、粉圈口碑 +1.5；知名度 ≥55 或粉丝 ≥80 万时触发“音乐节目一位”额外涨粉。',
    example: '韩国音乐节目评分综合销量、音源、MV 播放、放送分与投票：Music Bank 重销量，M Countdown 重销量/投票，Inkigayo 综合音源与全球平台数据。“一位”是回归期最大曝光。',
    caution: '需要艺人有一定舞台实力；并非所有流派都适合打歌（已限定）。',
  },
  {
    id: 'kr_digital_release', market: 'korea', name: '音源榜先行 / Melon 实时榜', icon: '📊', fromYear: 2005, costBase: 25000,
    kinds: ['single'], genres: KR_IDOL,
    summary: '先公开数字音源并主攻 Melon/Genie 实时榜、24 小时收听与 MV 首日播放，用音源口碑反哺专辑与打歌。',
    effect: '韩国流媒体 ×1.40（3 周）、韩国实销 ×1.15（3 周）、全球流媒体 ×1.20（2 周）、热度 +10。',
    example: '韩国音源榜与实体榜是两套逻辑：音源强才能拿音乐节目一位/年末大奖；Melon 实时榜与 Genie 榜单是 K-pop 回归的核心战场。',
    caution: '仅限单曲；适合流行/K-pop/嘻哈/R&B/EDM。',
  },
  {
    id: 'kr_kpop_localization', market: 'korea', name: 'K-pop 本地化出海（日文 / 英文版）', icon: '✈️', fromYear: 2008, costBase: 70000,
    kinds: ['single', 'album'], genres: KR_IDOL,
    summary: '录制日文版/英文版、拍本地版 MV 并同步登上日本/欧美/澳新流媒体与实体榜，把韩国团做成全球团。',
    effect: '日本实销 ×1.18/流媒体 ×1.15（4 周）、英国/欧洲/澳新实销 ×1.10–1.12、美国销量 boost ×1.08（3 周）；日本/英国/欧洲/澳新欢迎度 +1–2，热度 +8。',
    example: '东方神起/少女时代 2008 后靠日文版打进 Oricon，BTS/Blackpink 后靠英文单曲、世界巡演与欧美厂牌合作打入 Hot 100；K-pop 成为韩国最大文化出口。',
    caution: '需要流派适配（K-pop/流行/嘻哈/R&B/EDM 等）；费用较高但能同时打开多个海外市场。',
  },
  {
    id: 'kr_awards_stage', market: 'korea', name: '年末颁奖礼压轴舞台（MAMA / MMA / Golden Disc）', icon: '🏆', fromYear: 2008, costBase: 45000,
    kinds: ['single', 'album'], cooldownWeeks: 12,
    summary: '为年末颁奖礼准备特别舞台与话题表演，制造年度名场面并带动音源/专辑回温。',
    effect: '韩国实销 ×1.24（3 周）、流媒体 ×1.25（3 周）、热度 +12、话题 +8、公众口碑 +1.5、粉圈口碑 +1.5。',
    example: 'MAMA、Melon Music Awards、Golden Disc 的年末压轴舞台是 K-pop 年度名场面制造机；舞台片段在 YouTube/TikTok 二次传播，带动旧作回榜。',
    caution: '公司级冷却 12 周；适合已有粉丝基础的艺人。',
  },

  /* ---------- 美国 ---------- */
  {
    id: 'us_radio_format', market: 'us', name: '全国电台格式集中投放（合法 plugger）', icon: '📻', fromYear: 1955, costBase: 150000,
    kinds: ['single', 'album'],
    summary: '按流派雇佣独立电台推广人，集中攻入 Top 40 / Country / Urban / Rock / AC 等格式电台——只做合法推广，不碰 payola。',
    effect: '美国电台 momentum +0.24、DJ 主动加播余温 3 周、销量 boost ×1.10（2 周）、热度 +6；显著拉动 Hot 100 电台分。',
    example: '美国 Hot 100 是唯一计入电台的市场；乡村电台自 1950s 起有独立体系，Top 40/Urban/Rock 各成网络。“独立推广人”合法，但给电台现金换播放（payola）自 1959 年国会听证后违法。',
    caution: '英国/欧洲等不计电台的市场回报有限；这是所有美国发片的基础动作。',
  },
  {
    id: 'us_vinyl_variants', market: 'us', name: '彩胶多版本 + 独立店/零售独家', icon: '🎨', fromYear: 2012, costBase: 30000,
    kinds: ['album'], requiresPhysical: true,
    summary: '推出 4 款彩胶/海报/零售独家版本（独立店限定、Target/Walmart 独家、官网签名版），吃彩胶复兴与超级粉丝收藏红利。',
    effect: '销量 boost ×1.24（2 周）、粉圈口碑 +1.5、热度 +8；粉丝为集齐版本复数购买，直接冲 Billboard 200 首周。',
    example: '2012 后美国彩胶销量连续增长，Taylor Swift、Olivia Rodrigo 等把多款彩胶/零售独家变成首周冲榜标配；r/popheads 对“多版本是否过度”长期争论。',
    caution: '需要实体格式；每张专辑只能做一次。2020s 粉丝与媒体开始反感“过度版本”，频繁使用其他打法可能放大争议（本作以口碑小幅下降提示）。',
  },
  {
    id: 'us_surprise_drop', market: 'us', name: '惊喜空降（Surprise Drop）', icon: '🎁', fromYear: 2013, costBase: 15000,
    kinds: ['album'], pendingOnly: true, minFame: 45,
    summary: '零预热、零先行单曲、零传统宣传，整张专辑在发行日突然上线，用“突发惊喜”换社交网络与流媒体海啸。',
    effect: '销量 boost ×1.32（发行周）、全球流媒体 ×1.48（2 周）、热度 +18、话题 +12、公众口碑 +1、粉圈口碑 +2。启动成本远低于传统预热。',
    example: 'Radiohead《In Rainbows》（2007）与 Beyoncé 同名专辑（2013）定义惊喜空降；但 2018 后因彩胶生产周期与预热机制回潮而减少，Drake《Honestly, Nevermind》（2022）首周仅为上作三分之一——所以它省成本、爆流媒体，但缺少预热铺垫。',
    caution: '必须在正式发行前启动；艺人知名度需 ≥45（太新的人“空降”没人知道）；实体彩胶提前备货不适用于超长备货周期。',
  },
  {
    id: 'us_tv_debut', market: 'us', name: '电视现场首秀（SNL / 深夜秀 / 颁奖礼）', icon: '📺', fromYear: 1975, costBase: 60000,
    kinds: ['single', 'album'], minFame: 38, cooldownWeeks: 8,
    summary: '争取 SNL、今夜秀/扣扣熊、AMA/格莱美/Billboard 颁奖礼的现场首秀，靠电视高光时刻把路人盘转成销量与电台。',
    effect: '热度 +15、电台 momentum +0.14、销量 boost ×1.22（2 周）、流媒体 ×1.25（2 周）、粉丝 +3%、死忠 +3%、公众口碑 +2、粉圈口碑 +1.5。',
    example: 'SNL 现场首秀（1975 起）与深夜秀是欧美歌手发片期最强“国民级曝光”；一次高光现场往往带来次日流媒体暴涨与电台加播。',
    caution: '需要艺人知名度 ≥38；公司级冷却 8 周；艺人状态差时现场可能翻车（本作简化为正向，但成本高昂）。',
  },
  {
    id: 'us_fan_pack', market: 'us', name: '官方 Fan Pack（周边 + 实体专辑）', icon: '📦', fromYear: 2023, costBase: 18000,
    kinds: ['album'], requiresPhysical: true,
    summary: '按 Billboard 2023 新规推出最多 2 款“卫衣+LP / T恤+CD”官方组合，单件同时单独售卖——干净合规地放大首周实体。',
    effect: '销量 boost ×1.18（2 周）、粉圈口碑 +2、死忠 +4%、热度 +5。',
    example: '2020 年 Billboard 取消门票/周边捆绑后，2023 年 6 月起以“Fan Pack”有限回归：每张专辑最多 2 款、必须含实体专辑、单件必须在同店单独售卖、不含门票或虚拟物品。',
    caution: '2023 年起可用；需要实体专辑；与 2020 年前的旧捆绑（门票捆绑等）不是同一规则。',
  },
  {
    id: 'us_sync_plug', market: 'us', name: '电影原声 / 广告 / 游戏同步曝光', icon: '🎬', fromYear: 1960, costBase: 45000,
    kinds: ['single', 'album'],
    summary: '把主打歌放进大片预告、超级碗广告或 3A 游戏预告，借画面情绪让老歌/新歌二次破圈。',
    effect: '全球流媒体 ×1.34（3 周）、销量 boost ×1.12（3 周）、热度 +10、公众口碑 +1.5。',
    example: '从 1960s 电影原声到现代广告/游戏预告，同步曝光（sync）能让一首歌在发片数周后突然翻红；游戏《GTA》《FIFA》与超级碗广告都是经典案例。',
    caution: '费用较高；需要已上线或即将上线的作品。',
  },
  {
    id: 'us_country_nashville', market: 'us', name: '纳什维尔体系：乡村电台巡回 + 连锁卖场堆头', icon: '🤠', fromYear: 1960, costBase: 85000,
    kinds: ['single', 'album'], genres: US_COUNTRY,
    summary: '走纳什维尔传统路线：逐家乡村电台拜访、Grand Ole Opry 式露脸、Walmart/Target 实体堆头与长线巡演。',
    effect: '美国电台 momentum +0.20、DJ 余温 3 周、销量 boost ×1.14（3 周）、死忠 +2%、粉圈口碑 +1、热度 +6。',
    example: '美国乡村音乐有独立而忠诚的电台/卖场/巡演体系：乡村电台愿意给新人数周时间慢热，专辑长销远超流行；r/CountryMusic 常调侃“电台放什么都是纳什维尔厂牌说了算”。',
    caution: '仅限乡村/Americana/蓝草/Rockabilly/民谣；对非乡村流派无效。',
  },

  /* ---------- 英国 ---------- */
  {
    id: 'uk_christmas_number_one', market: 'uk', name: '圣诞冠军冲刺（Christmas No.1）', icon: '🎄', fromYear: 1975, costBase: 60000,
    kinds: ['single'], cooldownWeeks: 34,
    summary: '提前数周启动圣诞冠军竞猜、博彩赔率、电视圣诞特别节目与实体礼盒，把单曲做成全民节日事件。',
    effect: '英国实销 ×1.50（3 周）、流媒体 ×1.35（3 周）、热度 +16、公众口碑 +2、粉圈口碑 +1.5、粉丝 +3%。',
    example: '英国圣诞冠军是年度全民事件：Band Aid《Do They Know It’s Christmas?》1984 起多次夺冠，LadBaby 2018–2022 靠慈善香肠卷恶搞单曲五连冠；博彩公司每年开出赔率，媒体大战提前数周开打。',
    caution: '仅限每年第 40 周后或节日单曲；公司级冷却 34 周；圣诞季竞争最拥挤，需配合实体/媒体/话题。',
  },
  {
    id: 'uk_britpop_press', market: 'uk', name: '英伦媒体战（NME / Melody Maker / Radio 1）', icon: '📰', fromYear: 1978, costBase: 25000,
    kinds: ['single', 'album'], genres: GUITAR,
    summary: '用音乐周刊封面、NME/Melody Maker 乐评、BBC Radio 1 首播与报纸造势，把发片变成英伦文化事件。',
    effect: '英国实销 ×1.24（3 周）、流媒体 ×1.16（3 周）、热度 +10、公众口碑 +1.5、粉圈口碑 +1、话题 +6。',
    example: '1995 年 Blur《Country House》对 Oasis《Roll With It》的“Britpop 之战”由 NME/媒体全面开战：同周发行，Blur 以 27.4 万 vs 21.6 万拿下首个英国冠军；媒体造势让两支乐队都成为国民话题。',
    caution: '偏吉他/合成器/独立/流行；媒体战需要作品本身有话题度。',
  },
  {
    id: 'uk_festival_headline', market: 'uk', name: '格拉斯顿伯里 / 音乐节压轴', icon: '⛺', fromYear: 1970, costBase: 85000,
    kinds: ['single', 'album'], minFame: 35,
    summary: '登上格拉斯顿伯里、雷丁/利兹、怀特岛等大型音乐节压轴或金字塔舞台，电视直播 + 乐评口碑双收。',
    effect: '英国实销 ×1.20（4 周）、流媒体 ×1.25（4 周）、热度 +12、英国欢迎度 +5、粉丝 +2.5%、死忠 +3%、公众口碑 +1.5。',
    example: '格拉斯顿伯里音乐节（1970 起）由 BBC 全程转播，压轴舞台能把乐队从小众推到国民级；英国音乐节文化深厚，现场口碑直接转化为专辑长销。',
    caution: '需要艺人知名度 ≥35；费用高但长尾长。',
  },
  {
    id: 'uk_charity_single', market: 'uk', name: '群星慈善单曲 / 公益合唱', icon: '❤️', fromYear: 1984, costBase: 25000,
    kinds: ['single'], cooldownWeeks: 26,
    summary: '联合群星录制慈善单曲或公益合唱，收益捐赠，用公益口碑与全民购买冲榜单。',
    effect: '英国实销 ×1.32（3 周）、流媒体 ×1.30（3 周）、热度 +15、公众口碑 +6、粉圈口碑 +3、粉丝 +5%、死忠 +4%。',
    example: 'Band Aid 1984《Do They Know It’s Christmas?》开启群星慈善单曲传统，英国单曲榜冠军并长卖；此后多次重录/慈善单曲（2014 等）都成为年度事件。',
    caution: '公司级冷却 26 周；成本低但收益也部分捐出（费用已含捐赠）；频繁用会被批“蹭公益”。',
  },
  {
    id: 'uk_physical_formats', market: 'uk', name: '实体单曲三格式战（CD1 / CD2 / 卡带 / 7 寸）', icon: '💽', fromYear: 1987, toYear: 2008, costBase: 18000,
    kinds: ['single'], requiresPhysical: true,
    summary: '为单曲制作 3 个合法计榜实体格式（CD1/CD2/卡带或 7 寸彩胶，各带不同 B 面/混音），利用英国单曲榜三格式规则冲首周。',
    effect: '配置 3 个封面版本：英国榜单位 ×1.14（uk coverVariants）并叠加英国实销 ×1.26（2 周）、流媒体 ×1.06、热度 +5。',
    example: '英国单曲榜 1995 年把计榜实体格式从 4 个减到 3 个，歌迷与厂牌用 CD1/CD2/卡带/7 寸“三格式”冲首周（Oasis《Some Might Say》因第 4 个 12 寸格式另列第 71 名）；2000s 后数字下载兴起、2008 年左右实体三格式式微。',
    caution: '1987–2008 限定；需要实体格式；每张单曲只能配置一次。',
  },

  /* ---------- 欧洲大陆 ---------- */
  {
    id: 'eu_eurovision', market: 'europe', name: '欧洲歌唱大赛（Eurovision）', icon: '🎆', fromYear: 1956, costBase: 70000,
    kinds: ['single'], cooldownWeeks: 46,
    summary: '代表欧洲电视网参加年度欧洲歌唱大赛：全欧直播，舞台表现、语言与歌曲记忆点决定名次，冠军可一夜跨市场爆红。',
    effect: '按艺人实力/魅力/舞台/热度/歌曲抓耳度与欧洲口味评分：🏆冠军 欧洲实销 ×1.65/流媒体 ×1.50（5 周）+ 全欧欢迎度大涨；前三 欧洲 ×1.42/流媒体 ×1.32；中游 欧洲 ×1.18；惨败则仅小涨热度，但都算全国露脸。',
    example: 'ABBA 以《Waterloo》1974 夺冠后成为全球巨星；Céline Dion 1988 代表瑞士夺冠；Måneskin 2021 夺冠后打入全球榜。2022 年 40% 参赛曲使用非英语、16 种语言，跨语言大流行歌最吃香。',
    caution: '公司级冷却 46 周（一年一次）；结果有随机性，赛前大热门未必夺冠；冠军热度衰减快，需接巡演/专辑。',
  },
  {
    id: 'eu_local_language', market: 'europe', name: '本地语言版本（德 / 法 / 西 / 意）与本地封面', icon: '🗣️', fromYear: 1960, costBase: 22000,
    kinds: ['single', 'album'],
    summary: '为德法意西等主要市场重录本地语言版、换本地封面与曲序，让歌曲进入当地电视/电台/家庭听众。',
    effect: '欧洲实销 ×1.30（4 周）、流媒体 ×1.22（4 周）、欧洲欢迎度 +3、热度 +6、粉圈口碑 +1。',
    example: '欧洲大陆不是一个单一市场：同一首歌出德语/法语/意大利语/西班牙语版本、上当地电视打歌，是 1960s 以来打开德法意西家庭市场的经典做法；流媒体时代本地语言内容再次崛起。',
    caution: '需要一定的制作费；对纯器乐/实验作品效果有限（所有主流流派均可）。',
  },
  {
    id: 'eu_sanremo', market: 'europe', name: '圣雷莫音乐节 / 意大利电视打歌', icon: '🎻', fromYear: 1955, costBase: 35000,
    kinds: ['single'], genres: ['pop', 'folk', 'latin', 'soul', 'jazz', 'rock', 'country'], cooldownWeeks: 30,
    summary: '登上意大利国民级圣雷莫音乐节（或 RAI 电视打歌），靠现场大乐队与电视黄金档赢得全国观众。',
    effect: '欧洲实销 ×1.30（3 周）、流媒体 ×1.20（3 周）、热度 +13、公众口碑 +2.5、粉圈口碑 +1、粉丝 +2%。',
    example: '圣雷莫音乐节自 1951 年举办，是意大利国民节目与欧视意大利代表选拔；获奖歌手往往全国爆红并带动欧洲市场（Måneskin 2021 圣雷莫冠军后赴欧视夺冠）。',
    caution: '公司级冷却 30 周；偏流行/民谣/拉丁/灵魂/爵士/摇滚，硬核说唱/金属不适用。',
  },
  {
    id: 'eu_festival_circuit', market: 'europe', name: '欧洲夏季音乐节巡演（Roskilde / Reading / Exit…）', icon: '🎪', fromYear: 1970, costBase: 45000,
    kinds: ['single', 'album'], minFame: 25,
    summary: '串联欧洲大陆各大夏季音乐节与电视转播，用现场口碑与乐迷社群带动唱片长销。',
    effect: '欧洲实销 ×1.20（5 周）、流媒体 ×1.22（5 周）、热度 +11、欧洲欢迎度 +4、粉丝 +2%、死忠 +2%。',
    example: '欧洲有全球最密集的夏季音乐节网络（Roskilde、Reading & Leeds、Exit、Rock am Ring、Sziget 等），电视/流媒体转播让现场口碑转化为长期唱片销量。',
    caution: '需要艺人知名度 ≥25；适合有现场实力的艺人。',
  },

  /* ---------- 拉丁美洲 ---------- */
  {
    id: 'latam_bilingual_crossover', market: 'latam', name: '西英双语跨界版', icon: '🌎', fromYear: 1999, costBase: 28000,
    kinds: ['single', 'album'], genres: LATAM_CROSS,
    summary: '把主打歌做成西英双语/Spanglish 跨界版，同时进攻拉美、美国 Latin 市场与全球流媒体。',
    effect: '拉美实销 ×1.35（4 周）、流媒体 ×1.30（4 周）、美国销量 boost ×1.14（3 周，带动全球）、拉美欢迎度 +4、热度 +10、公众口碑 +1.5。',
    example: '1999 拉丁爆炸后 Shakira 以《Laundry Service》等西英双语作品打开美国与全球；2020s 后西语原版也能直接全球爆红（Bad Bunny、Karol G），但双语版仍是同时吃透拉美与美国 Latin 盘的稳妥打法。',
    caution: '适合拉丁/雷鬼顿/流行/摇滚/雷鬼/嘻哈/R&B。',
  },
  {
    id: 'latam_dance_challenge', market: 'latam', name: '短视频舞蹈挑战（TikTok / Reels）', icon: '💃', fromYear: 2016, costBase: 20000,
    kinds: ['single'], genres: LATAM_DANCE, cooldownWeeks: 4,
    summary: '设计 15 秒舞蹈副歌，联合拉美创作者发起 TikTok/Reels 挑战赛，把视觉动作变成跨语言传播引擎。',
    effect: '全球流媒体 ×1.55（3 周，heatBoost 2）、拉美实销 ×1.28（3 周）、拉美流媒体 ×1.40（3 周）、热度 +16、话题 +12、粉丝 +2.5%。',
    example: '2016 后 TikTok 成为拉美热单最大入口：Reggaeton 与 Regional Mexican 都靠舞蹈/对口型挑战突破；r/Reggaeton 讨论的新浪潮也大量借助短视频视觉传播。',
    caution: '仅限单曲；适合拉丁/雷鬼顿/流行/EDM/陷阱/嘻哈/K-pop/雷鬼；公司级冷却 4 周。',
  },
  {
    id: 'latam_tv_variety', market: 'latam', name: '拉美电视综艺 / 午间秀打歌', icon: '📺', fromYear: 1970, costBase: 22000,
    kinds: ['single', 'album'],
    summary: '登上 Sábado Gigante / É Tudo Improviso 式全民综艺与午间秀，用家庭观众与本地主持人带动唱片与演唱会。',
    effect: '拉美实销 ×1.28（4 周）、流媒体 ×1.15（4 周）、热度 +10、拉美欢迎度 +4、公众口碑 +1。',
    example: '拉美电视综艺覆盖各年龄层：Sábado Gigante 等长寿节目能把歌手带进千家万户；墨西哥/巴西的午间与周末综艺至今是发片期必上通告。',
    caution: '覆盖广但转化较慢；需要一定舞台/综艺感。',
  },
  {
    id: 'latam_spanish_network', market: 'latam', name: '西语电视网 + 西语电台联播（Univision / Telemundo 式）', icon: '📡', fromYear: 1980, costBase: 38000,
    kinds: ['single'], genres: LATAM_NETWORK,
    summary: '联合美国西语电视网、拉美电视网与西语电台横向联播，打通美国 Latin 市场与拉美本土，并反哺 Hot 100 电台分。',
    effect: '拉美实销 ×1.22（4 周）、流媒体 ×1.25（4 周）、美国电台 momentum +0.20、DJ 余温 3 周、热度 +8、拉美欢迎度 +3。',
    example: 'Univision/Telemundo 与西语 radio 网络构成跨美国的拉丁媒体网：一首歌在美国西语电视/电台先热，能同步带动拉美本土并在 Hot 100 拿到电台分。',
    caution: '适合拉丁/雷鬼顿/雷鬼/流行/摇滚/民谣。',
  },

  /* ---------- 澳新 ---------- */
  {
    id: 'anz_triplej', market: 'anz', name: 'Triple J / Unearthed 推荐 + Hottest 100 造势', icon: '📻', fromYear: 1989, costBase: 15000,
    kinds: ['single'], genres: ANZ_ALT,
    summary: '把单曲送进 Triple J 全国青年电台与 Unearthed 新人计划，冲 Hottest 100 年度票选与独立圈口碑。',
    effect: '澳新实销 ×1.28（4 周）、流媒体 ×1.32（4 周）、热度 +9、公众口碑 +1.5、粉圈口碑 +1。',
    example: 'Triple J 自 1989 年举办 Hottest 100 年度民主投票，电台自发保证至少 40% 本地内容；独立/另类/摇滚/电子新人靠 Unearthed 被全国听见。',
    caution: '适合另类/独立/摇滚/合成器/流行/EDM/车库/朋克。',
  },
  {
    id: 'anz_pub_tour', market: 'anz', name: '酒馆巡演 + 音乐节（Pub Rock 传统）', icon: '🍺', fromYear: 1970, costBase: 18000,
    kinds: ['single', 'album'],
    summary: '走澳洲 Pub Rock 酒馆/剧院巡演与 Big Day Out/Splendour/Laneway 音乐节路线，把现场口碑转成唱片与粉丝。',
    effect: '澳新实销 ×1.22（5 周）、流媒体 ×1.15（5 周）、热度 +10、澳新欢迎度 +5、粉丝 +2.5%、死忠 +2%。',
    example: '1970–80s Pub Rock 黄金期（AC/DC、Midnight Oil、INXS）与 Big Day Out（1992 起）、Splendour in the Grass、Laneway 等音乐节塑造了澳新现场文化；巡演是英语艺人出口的顺路站。',
    caution: '长尾 5 周；需要一定现场能力。',
  },
  {
    id: 'anz_commercial_radio', market: 'anz', name: '商业电台晨间秀 / 电视早间节目', icon: '☀️', fromYear: 1975, costBase: 15000,
    kinds: ['single', 'album'],
    summary: '上 Nova/Hit/今日秀/Sunrise 等商业电台晨间秀与电视早间节目，覆盖家庭与通勤大众听众。',
    effect: '澳新实销 ×1.22（3 周）、流媒体 ×1.12（3 周）、热度 +9、澳新欢迎度 +3、公众口碑 +0.8。',
    example: '澳新商业电台晨间秀与电视早间节目（Today、Sunrise）覆盖广泛的家庭听众，是流行/乡村/成人抒情打开大众盘的通道；与 Triple J 的独立圈形成互补。',
    caution: '适合大众流行/乡村/成人抒情/摇滚；对地下另类效果一般。',
  },

  /* ---------- 全球对撞 ---------- */
  {
    id: 'global_head_to_head', market: 'global', name: '档期正面对撞（Head-to-Head）', icon: '⚔️', fromYear: 1955, costBase: 80000,
    kinds: ['single', 'album'], maxAgeWeeks: 1, cooldownWeeks: 4,
    summary: '把作品排到与对手当红新作同一周硬碰硬：提前放话、买下两地广告牌、媒体互呛，把榜单竞争做成全民事件——不管谁赢，两张大卖。',
    effect: '启动即获销量 boost ×1.20（2 周）、六海外市场实销 ×1.15（2 周）、热度 +12、话题 +10，并让对手声势增强 10%。按本周榜单结算：胜出销量 ×1.35/流媒体 ×1.25（3 周）+ 粉丝/口碑大涨；惜败触发“虽败犹荣·两张大卖”销量 ×1.24/流媒体 ×1.18（3 周）；落败也有 ×1.13 长尾。',
    example: '1995 英国 Blur《Country House》对 Oasis《Roll With It》同周发行，双方都成国民话题；2001 日本滨崎步《A BEST》对宇多田光《Distance》同日对撞，两作首周均破 287 万、累计均破 429 万——对撞把市场蛋糕做大了。',
    caution: '需在待发行或上线首周内启动；会显著增强对手，若实力差距过大可能沦为陪跑（落败仍有一定长尾）。公司级冷却 4 周。',
  },

  /* ---------- r41 追加：二轮论坛/ATRL 深度调研落地 ---------- */
  {
    id: 'jp_kohaku', market: 'japan', name: 'NHK 红白歌会出场', icon: '🎍', fromYear: 1953, costBase: 55000,
    kinds: ['single', 'album'], maxAgeWeeks: 8, cooldownWeeks: 36,
    summary: '争取登上 NHK 除夕国民节目《红白歌会》：当年热门歌手/曲目在年末压轴露脸，带动年初唱片与巡演号召力。',
    effect: '日本实销 ×1.35（4 周）、流媒体 ×1.20（4 周）、热度 +14、日本卖气 +8、公众口碑 +2、粉圈口碑 +1.5、粉丝 +2.5%。',
    example: '《NHK 红白歌会》1953 年开播，是日本除夕夜全民节目；能出场意味着“今年红过”，对年初实体销售、精选长卖与巡演抽票号召力都是强背书。',
    caution: '每年第 34 周后的年末选拔期才能启动；公司冷却 36 周；作品需在年内保持热度（发行 8 周内或待发行）。',
  },
  {
    id: 'uk_album_depth', market: 'uk', name: '专辑深度战：多首曲目同步打单', icon: '📀', fromYear: 1970, costBase: 45000,
    kinds: ['album'], maxAgeWeeks: 12,
    summary: '针对英国专辑榜把流媒体最高的前 2 首歌“中立化”的规则：不靠一首超级热单硬扛整张专辑，而是让 3 首以上曲目同时进电台/流媒体/单曲榜，用专辑整体深度取胜。',
    effect: '英国实销 ×1.28（4 周）、流媒体 ×1.18（4 周）、专辑销量 boost ×1.08（2 周）、热度 +8、粉圈口碑 +1。',
    example: 'ATRL 的 UK 榜讨论帖里，粉丝与数据党指出：英国专辑榜不把前两首热单的全额流媒体算进专辑，所以“一发屋单曲”撑不起专辑榜，愿意持续打多首单曲的艺人反而更占优——“One or two songs doing heavy lifting do not a successful album make”。',
    caution: '仅限发行 12 周内的非精选/非特别版专辑，且同一企划此前已有至少 2 首已上线单曲（连同本作形成 3 首以上曲目深度）。',
  },
  {
    id: 'us_festival_headline', market: 'us', name: '美国音乐节压轴（Coachella / Lollapalooza / Bonnaroo）', icon: '🎡', fromYear: 1999, costBase: 160000,
    kinds: ['single', 'album'], minFame: 35, maxAgeWeeks: 4, cooldownWeeks: 10,
    summary: '登上 Coachella、Lollapalooza、Bonnaroo 等美国大型音乐节压轴/主舞台，靠现场直播、乐评口碑与社媒切片把新作推成文化事件。',
    effect: '全球流媒体 ×1.28（3 周）、销量 boost ×1.15（3 周）、热度 +14、话题 +10、粉丝 +3%、死忠 +2%。',
    example: '1999 年 Coachella 创办后，美国音乐节成为新专辑/新形象的首秀场：压轴舞台的直播与短视频切片能带来数周流媒体与实体长尾；对另类/独立/嘻哈/EDM/流行都有效。',
    caution: '需要艺人知名度 ≥35；公司冷却 10 周；发行 4 周内或待发行。',
  },
  {
    id: 'us_d2c_exclusive', market: 'us', name: '官网 D2C 独家预售（签名 / 限量编号 / 官网直营）', icon: '🛒', fromYear: 2004, costBase: 20000,
    kinds: ['album'], requiresPhysical: true, maxAgeWeeks: 4, cooldownWeeks: 6,
    summary: '在官网直营店推出签名版、限量编号版与官网独家预售，吃死忠粉溢价；2025 年后按 Billboard 新规操作（D2C 数字专辑须兑换且最低 $7.99、限 4 个 D2C 独家数字版、首周中途不得加推）。',
    effect: '开启官网直营 webStore、签名版 signedEdition 与限量编号 limitedEdition 三项配置：销量 boost ×1.20（2 周）、粉圈口碑 +2、死忠 +5%、热度 +6。',
    example: '2000 年代官网 D2C 与签名限量版成为死忠粉抢购阵地；2025 年 Billboard 新规打击“首周中途突然加推 D2C 独家数字版”后，合规的实体签名/限量编号与提前开放的官网预售反而更受重视。',
    caution: '需要带实体格式的专辑；若三项 D2C 配置都已开启则无需重复使用；公司冷却 6 周。',
  },
  {
    id: 'latam_portuguese_version', market: 'latam', name: '巴西葡语版（葡萄牙语重录 / 本地封面）', icon: '🇧🇷', fromYear: 1970, costBase: 22000,
    kinds: ['single', 'album'], maxAgeWeeks: 4,
    genres: ['latin', 'reggaeton', 'pop', 'rock', 'folk', 'reggae', 'soul', 'funk', 'disco', 'edm', 'hiphop', 'rnb'],
    summary: '拉美不是单一市场：巴西讲葡萄牙语且占拉美人口/流媒体大盘极大。为巴西重录葡语版、换本地封面并主攻巴西电台/流媒体/电视。',
    effect: '拉美实销 ×1.28（4 周）、流媒体 ×1.25（4 周）、拉美欢迎度 +2、热度 +6、粉圈口碑 +1。',
    example: 'Orphiq 拉美市场指南与行业报告都强调：墨西哥讲西语、巴西讲葡语、加勒比偏好雷鬼顿——把拉美当“一个西语市场”会错失巴西；葡语重录/本地化是打进巴西的标准动作。',
    caution: '适合拉丁/雷鬼顿/流行/摇滚/民谣/雷鬼/R&B 等；发行 4 周内或待发行。',
  },
  {
    id: 'global_album_cut', market: 'global', name: '专辑后追加单曲 / 粉丝呼声曲', icon: '🎯', fromYear: 1960, costBase: 25000,
    kinds: ['album'], maxAgeWeeks: 26, cooldownWeeks: 2, repeatable: true, maxUses: 3,
    summary: '专辑发行后根据市场与歌迷反馈，从尚未打单的曲目里挑出 hook+质量最高的一首追加发行单曲：可接棒表现不佳的主打（Havana 式临阵换主打），也可延续专辑生命周期（宇多田《First Love》发片后应歌迷呼声补发同名曲）。',
    effect: '立即从该专辑未打单曲目中选出最优曲目，生成一张待发行单曲：新单曲热度 +20、销量 boost ×1.12（2 周）、流媒体 ×1.30（2 周）；专辑热度 +8、销量 boost ×1.10（3 周）。',
    example: 'ATRL 的“promotional strategy that changed”帖里，Camila Cabello 原定推《Inside Out》，看到《Havana》先爆红后临阵改推《Havana》成为全球热单；ATRL 日本女歌手 rate 也提到宇多田《First Love》原定单曲停在两首，因歌迷呼声在专辑后补发同名曲而大爆。',
    caution: '目标为正式发行 26 周内的非精选/非特别版专辑，且企划里仍有未作为单曲发行过的曲目；公司冷却 2 周。',
  },
  {
    id: 'global_rsd_vinyl', market: 'global', name: 'Record Store Day 独立店彩胶限定', icon: '💽', fromYear: 2008, costBase: 20000,
    kinds: ['single', 'album'], requiresPhysical: true, maxAgeWeeks: 4, cooldownWeeks: 4,
    summary: '为 Record Store Day 制作独立唱片店限定的彩胶/7 寸单曲（编号、独立店独家 B 面或特殊包装），把实体收藏文化与独立店客流变成首周销量。',
    effect: '销量 boost ×1.12（2 周）、英国/欧洲/澳新实销 ×1.12（2 周）、粉圈口碑 +1.5、热度 +6。',
    example: 'Record Store Day 2007 年从美国独立店发起、2008 年扩展到英国等地；限量彩胶与独立店独家成为流媒体时代实体复兴与超级粉丝收藏的重要节日，也是 ATRL 讨论“多版本/Vinyl variants”时少数被普遍认可的实体玩法。',
    caution: '需要实体格式；非精选/非特别版；公司冷却 4 周。',
  },
];

/** 版本类打法：组合/重复使用可能触发「版本通胀（SPV 过低）」争议（来自 ATRL 多版本讨论） */
export const VARIANT_PLAY_IDS = new Set<string>([
  'jp_multi_edition', 'kr_photocard', 'uk_physical_formats', 'us_vinyl_variants', 'us_fan_pack', 'us_d2c_exclusive', 'global_rsd_vinyl',
]);

export const MARKET_PLAY_MAP: Record<string, MarketPlayDef> = Object.fromEntries(MARKET_PLAYS.map((p) => [p.id, p]));

/* ---------------------------------- 运行状态类型与工具 ---------------------------------- */

export interface MarketPlayHistory {
  absWeek: number;
  year: number;
  week: number;
  playId: string;
  releaseId: string;
  title: string;
  artistId: string;
  artistName: string;
  cost: number;
  summary: string;
  outcome?: string;
  variantBacklash?: boolean; // r41：是否触发版本通胀/SPV 过低争议
}

export interface MarketMatchup {
  id: string;
  releaseId: string;
  playId: string;
  kind: 'single' | 'album';
  market: PlayMarketId;
  opponentRivalId: string;
  opponentTitle: string;
  opponentArtist: string;
  opponentLabel: string;
  opponentStrength: number;
  appliedAbsWeek: number;
  status: 'pending' | 'resolved';
  result?: 'won' | 'narrow' | 'lost';
  playerPos?: number | null;
  opponentPos?: number | null;
  marginPct?: number;
  headline?: string;
  resolvedAbsWeek?: number;
  playerTitle?: string;
  playerArtist?: string;
}

export interface MarketPlayStore {
  used: Record<string, { absWeek: number; outcome?: string }>;
  cooldowns: Record<string, number>;
  history: MarketPlayHistory[];
  matchups: MarketMatchup[];
}

export function ensureMarketPlays(s: GameState): MarketPlayStore {
  if (!s.marketPlays) s.marketPlays = { used: {}, cooldowns: {}, history: [], matchups: [] };
  const st = s.marketPlays;
  if (!st.used) st.used = {};
  if (!st.cooldowns) st.cooldowns = {};
  if (!st.history) st.history = [];
  if (!st.matchups) st.matchups = [];
  return st;
}

export function marketPlayCost(def: MarketPlayDef, year: number): number {
  return Math.max(100, Math.round((def.costBase * dollarScale(year)) / 100) * 100);
}

export function playCooldownLeft(s: GameState, def: MarketPlayDef): number {
  const st = ensureMarketPlays(s);
  const until = st.cooldowns[def.id] ?? 0;
  return Math.max(0, until - s.date.absWeek);
}

/** 对手对撞候选：本周/近几周发行的强档新作（用于「正面对撞」和「精选正撞」） */
export function duelOpponentCandidates(s: GameState, kind: 'single' | 'album', lim = 4): RivalRelease[] {
  const arr = kind === 'album' ? s.rivals.activeAlbums : s.rivals.activeSingles;
  // r100.5：对手单曲强度已按 RIVAL_SINGLE_STRENGTH_CAL（0.62）校准，「强档新作」门槛同比缩放（等价旧口径 0.5）
  const strongLine = kind === 'single' ? 0.5 * RIVAL_SINGLE_STRENGTH_CAL : 0.5;
  let list = arr.filter((r) => !r.ended && !r.isHoliday && r.age <= 4 && r.strength >= strongLine).sort((a, b) => b.strength - a.strength || a.age - b.age);
  if (!list.length) list = arr.filter((r) => !r.ended && !r.isHoliday).sort((a, b) => (a.age - b.age) || (b.strength - a.strength)).slice(0, lim);
  return list.slice(0, lim);
}

export function activeRegionBoosts(rel: Release, regionId: string): { sales: number; stream: number; labels: string[] } {
  let sales = 1, stream = 1;
  const labels: string[] = [];
  for (const b of rel.regionBoosts?.[regionId] ?? []) {
    if (b.weeksLeft <= 0) continue;
    sales *= b.salesMult;
    stream *= b.streamMult ?? 1;
    labels.push(b.label);
  }
  return { sales, stream, labels };
}

function addRegionBoost(rel: Release, regionId: string, label: string, salesMult: number, weeks: number, streamMult?: number): void {
  if (!rel.regionBoosts) rel.regionBoosts = {};
  const arr = rel.regionBoosts[regionId] ?? (rel.regionBoosts[regionId] = []);
  arr.push({ salesMult, streamMult, weeksLeft: Math.max(1, weeks), label });
}

function recentArtistPlayUse(s: GameState, artistId: string, playId: string, withinWeeks: number): number {
  const st = ensureMarketPlays(s);
  const cutoff = s.date.absWeek - withinWeeks;
  let n = 0;
  for (let i = st.history.length - 1; i >= 0; i--) {
    const h = st.history[i];
    if (h.absWeek < cutoff) break;
    if (h.artistId === artistId && h.playId === playId) n++;
  }
  return n;
}

/** 某个性化条件（不走通用年份/流派/实体检查的部分） */
function extraRequirement(s: GameState, rel: Release, artist: Artist, def: MarketPlayDef): string | null {
  const st = ensureMarketPlays(s);
  if (rel.editionType) return '特别版本（豪华/现场/纪念版）请用其专属发行与宣传面板';
  if (rel.compilation && !def.allowCompilation && !def.compilationOnly) return '精选集/合辑请使用专属的「精选正撞」或发行策略';
  if (def.compilationOnly && rel.compilation?.kind !== 'greatest') return '仅限精选集（Greatest Hits）使用';
  if (def.requiresPhysical && !hasPhysicalFormat(rel)) return '需要带实体格式（CD/黑胶/卡带等）的作品才能使用该实体打法';
  if (def.genres && !def.genres.includes(rel.genre)) return `该打法更适配其他曲风（当前：${rel.genre}）`;
  if (def.minFame && artist.fame < def.minFame) return `需要艺人知名度 ≥ ${def.minFame}（当前 ${Math.round(artist.fame)}）`;
  if (def.kinds.length && !def.kinds.includes(rel.kind === 'single' ? 'single' : 'album')) return def.kinds.length === 1 && def.kinds[0] === 'single' ? '仅限单曲作品' : '仅限专辑作品';
  if (rel.category === 'dvd') return '影像作品不适用该音乐市场打法';
  if (def.id === 'jp_multi_edition' && rel.regionEditions?.japan?.japanMultiCd) return '本作已经配置过日本多版本 CD';
  if (def.id === 'kr_photocard' && (rel.regionEditions?.korea?.coverVariants ?? 1) >= 4) return '本作已经配置过 4 版本写真/小卡';
  if (def.id === 'uk_physical_formats' && (rel.regionEditions?.uk?.coverVariants ?? 1) >= 3) return '本作已经配置过英国三格式实体';
  if (def.id === 'jp_best_of_showdown' && !hasPhysicalFormat(rel)) return '精选正撞需要带日本实体版（CD 等）的精选集，才能在 Oricon 引爆';
  if (def.id === 'uk_christmas_number_one' && !(s.date.week >= 40 || rel.isHoliday)) return '圣诞冠军冲刺需在每年第 40 周后启动（或发行节日主题单曲）';
  if (def.id === 'jp_kohaku' && s.date.week < 34) return '红白歌会出场只能在每年第 34 周后的年末选拔期启动';
  if (def.id === 'us_d2c_exclusive' && rel.webStore && rel.signedEdition && rel.limitedEdition) return '本作已开启全部官网 D2C 配置（直营/签名/限量），无需重复使用';
  if (def.id === 'uk_album_depth') {
    const priorSingles = s.releases.filter((r) => r.kind === 'single' && r.projectId === rel.projectId && r.launched && r.id !== rel.id).length;
    if (priorSingles < 2) return `需要同一专辑企划已有至少 2 首已上线单曲（当前 ${priorSingles} 首）：英国专辑榜会中立化前两首热单，必须靠 3 首以上曲目深度打榜`;
  }
  if (def.id === 'global_album_cut') {
    if (!rel.launched) return '需要专辑正式发行后，才能根据市场与歌迷反馈追加单曲';
    const project = s.projects.find((p) => p.id === rel.projectId);
    if (!project || !project.tracks.length) return '找不到这张专辑的企划曲目';
    if (project.variant === 'live') return '现场专辑直接整体发行，不拆单曲打单，不能追加单曲';
    const unsingled = unsingledTracks(s, project);
    if (!unsingled.length) return '这张专辑的所有曲目都已经作为单曲发行过，没有可追加的曲目';
  }
  if (def.id === 'global_head_to_head' || def.id === 'jp_best_of_showdown') {
    const cands = duelOpponentCandidates(s, rel.kind === 'single' ? 'single' : 'album', 1);
    if (!cands.length) return '当前没有合适的对手新作可对撞（等待对手发片周）';
  }
  const age = rel.weeksSinceRelease;
  if (!rel.launched) {
    const launchAbs = rel.scheduledLaunchAbsWeek ?? (s.date.absWeek + 1);
    if (launchAbs > s.date.absWeek + 2) return `作品仍在提前攒货备产中（定档约第 ${launchAbs - s.date.absWeek} 周后）：临近发行前 2 周内再启动该打法`;
    return null;
  }
  if (def.pendingOnly) return '该打法必须在正式发行前启动（空降/首秀需要发行前造势）';
  if (age > (def.maxAgeWeeks ?? 2)) return `作品已上线 ${age} 周，超过该打法的宣传窗口（最多 ${def.maxAgeWeeks ?? 2} 周内）`;
  if ((def.id === 'global_head_to_head' || def.id === 'jp_best_of_showdown') && age > 1) return '对撞只能在待发行或上线首周内启动（发行第 2 周起话题已定调）';
  void st;
  return null;
}

export interface MarketPlayStatus {
  ok: boolean;
  reason?: string;
  cost: number;
  cooldownLeft: number;
  usedBefore: boolean;
  uses: number;
}

export function marketPlayStatus(s: GameState, rel: Release, def: MarketPlayDef): MarketPlayStatus {
  const year = s.date.year;
  const st = ensureMarketPlays(s);
  const cd = playCooldownLeft(s, def);
  // 可重复打法（r41：专辑后追加单曲最多 3 次）：按已用次数递增费用；其余打法同一作品限一次
  const repeatUses = def.repeatable ? st.history.filter((h) => h.releaseId === rel.id && h.playId === def.id).length : 0;
  const priorUses = def.repeatable ? repeatUses : (st.used[`${rel.id}:${def.id}`] ? 1 : 0);
  const maxUses = def.repeatable ? (def.maxUses ?? 3) : 1;
  const baseCost = marketPlayCost(def, year);
  const cost = def.repeatable && priorUses > 0 ? Math.round(baseCost * (1 + priorUses * 0.35) / 100) * 100 : baseCost;
  const usedBefore = priorUses >= maxUses;
  const fail = (reason: string): MarketPlayStatus => ({ ok: false, reason, cost, cooldownLeft: cd, usedBefore, uses: priorUses });
  if (def.market !== 'global' && rel.compilation?.kind === 'label') return fail('厂牌合辑请使用合辑发行策略');
  if (s.date.year < def.fromYear) return fail(`${def.fromYear} 年才出现该打法`);
  if (def.toYear && s.date.year > def.toYear) return fail(`${def.toYear} 年后该打法已式微`);
  if (rel.soldCatalog) return fail('曲库已出售，无法再投入宣传');
  // r57：母带仍归公司的离队艺人（全约 / 唱片约）作品照常可投入市场打法；母带归艺人的离队艺人不行
  const artist = findArtistById(s, rel.artistId);
  if (!artist) return fail('找不到艺人');
  if (artist.leftAbsWeek != null && !artist.mastersWithCompany) return fail('该艺人已离队且母带归艺人所有，无法再投入市场打法');
  const win = releasePromoWindow(s, rel);
  if (!win.ok) return fail(win.reason ?? '发行已超过 2 年，不能再投入市场打法');
  if (priorUses >= maxUses) return fail(def.repeatable ? `本作品已追加 ${maxUses} 首单曲（达到上限）` : '本作品已经使用过该打法');
  if (cd > 0) return fail(`公司冷却中（还需 ${cd} 周）`);
  const extra = extraRequirement(s, rel, artist, def);
  if (extra) return fail(extra);
  if (s.label.cash < cost) return fail(`现金不足（需要 $${cost.toLocaleString()}，当前 $${Math.floor(s.label.cash).toLocaleString()}）`);
  return { ok: true, cost, cooldownLeft: 0, usedBefore, uses: priorUses };
}

/* ---------------------------------- 执行打法 ---------------------------------- */

export interface MarketPlayResult {
  ok: boolean;
  error?: string;
  message?: string;
}

function radioFormatForGenre(genre: GenreId, year: number): string {
  if (['country', 'americana', 'bluegrass', 'rockabilly'].includes(genre)) return 'Country';
  if (['hiphop', 'trap', 'rnb', 'soul', 'funk'].includes(genre)) return 'Urban / Rhythmic';
  if (['rock', 'altrock', 'grunge', 'punk', 'metal', 'indie', 'emo'].includes(genre)) return 'Rock / Alternative';
  if (['edm', 'house', 'disco'].includes(genre)) return 'Top 40 / Dance';
  if (['smoothjazz', 'jazz', 'folk', 'classical', 'swing'].includes(genre)) return 'AC / AAA / Smooth Jazz';
  if (genre === 'kpop' && year < 2015) return 'Top 40 / Rhythmic';
  return 'Top 40';
}

function matchupPlayerPos(rows: { releaseId?: string; rivalId?: string; pos: number; points?: number }[], relId: string, rivalId: string): { playerPos: number | null; playerPts: number; oppPos: number | null; oppPts: number } {
  const pr = rows.find((r) => r.releaseId === relId);
  const or = rows.find((r) => r.rivalId === rivalId);
  return { playerPos: pr?.pos ?? null, playerPts: pr?.points ?? 0, oppPos: or?.pos ?? null, oppPts: or?.points ?? 0 };
}

/** 结算一场对撞（在榜单计算后调用；已上线作品也可在启动时立即结算） */
function resolveMatchup(s: GameState, m: MarketMatchup, rel: Release): void {
  if (m.status === 'resolved') return;
  const rows = m.kind === 'single' ? s.charts.lastSingles : s.charts.lastAlbums;
  const artist = findArtistById(s, rel.artistId);
  const got = matchupPlayerPos(rows, rel.id, m.opponentRivalId);
  const playerPos = got.playerPos ?? 999;
  // 对手如果已经离榜（例如备货跨周），用其强度估算一个“对撞标尺”名次，避免直接白送
  const fallbackOppPos = Math.round(clamp(10 - (m.opponentStrength - 0.55) * 16, 1, 20));
  const oppPos = got.oppPos ?? fallbackOppPos;
  const marginPct = oppPos >= 999 ? 100 : Math.round(((oppPos - playerPos) / Math.max(1, oppPos)) * 1000) / 10;
  let result: 'won' | 'narrow' | 'lost';
  if (playerPos <= oppPos) result = 'won';
  else if (playerPos <= oppPos + 8 || playerPos <= 20 || (got.oppPts > 0 && got.playerPts >= got.oppPts * 0.72)) result = 'narrow';
  else result = 'lost';
  m.status = 'resolved';
  m.result = result;
  m.playerPos = got.playerPos ?? null;
  m.opponentPos = got.oppPos ?? null;
  m.marginPct = marginPct;
  m.resolvedAbsWeek = s.date.absWeek;
  m.playerTitle = rel.title;
  m.playerArtist = artist?.name ?? '';
  const bestOf = m.playId === 'jp_best_of_showdown';
  if (artist) {
    if (result === 'won') {
      applySalesBoost(rel, { weeks: 3, mult: 1.35, label: bestOf ? '精选正撞·对撞胜出' : '正面对撞·胜出' });
      applyStreamBoost(rel, { weeks: 3, mult: 1.25, heatBoost: 0, label: '对撞破圈' });
      rel.heat = clamp(rel.heat + 14, 0, 100);
      artist.buzz = clamp((artist.buzz ?? 25) + 14, 0, 100);
      artist.publicRep = clamp((artist.publicRep ?? 55) + 3, 0, 100);
      artist.fandomRep = clamp((artist.fandomRep ?? 55) + 2, 0, 100);
      addFans(artist, 1.055, 0.1, 0.004);
      s.label.fame = clamp(s.label.fame + 1.5, 0, 100);
      if (bestOf) addRegionBoost(rel, 'japan', '精选正撞·二次热卖', 1.20, 2);
    } else if (result === 'narrow') {
      applySalesBoost(rel, { weeks: 3, mult: 1.24, label: bestOf ? '精选正撞·虽败犹荣' : '对撞惜败·两张大卖' });
      applyStreamBoost(rel, { weeks: 3, mult: 1.18, heatBoost: 0, label: '对撞余温' });
      rel.heat = clamp(rel.heat + 10, 0, 100);
      artist.buzz = clamp((artist.buzz ?? 25) + 10, 0, 100);
      artist.publicRep = clamp((artist.publicRep ?? 55) + 1.5, 0, 100);
      addFans(artist, 1.035, 0.06, 0.003);
      s.label.fame = clamp(s.label.fame + 0.6, 0, 100);
      if (bestOf) addRegionBoost(rel, 'japan', '精选正撞·虽败犹荣', 1.12, 2);
    } else {
      applySalesBoost(rel, { weeks: 2, mult: 1.13, label: bestOf ? '精选正撞·陪跑长尾' : '对撞落败·余波长尾' });
      applyStreamBoost(rel, { weeks: 2, mult: 1.10, heatBoost: 0, label: '对撞余温' });
      rel.heat = clamp(rel.heat + 5, 0, 100);
      artist.buzz = clamp((artist.buzz ?? 25) + 4, 0, 100);
      artist.publicRep = clamp((artist.publicRep ?? 55) + 0.5, 0, 100);
      addFans(artist, 1.012, 0.02, 0);
      if (bestOf) addRegionBoost(rel, 'japan', '精选正撞·陪跑长尾', 1.05, 2);
    }
  }
  const resLabel = result === 'won' ? '对撞胜出' : result === 'narrow' ? '惜败但两张大卖' : '落败仍有长尾';
  m.headline = `${m.playerArtist}《${rel.title}》vs ${m.opponentArtist}《${m.opponentTitle}》：${resLabel}（第 ${playerPos >= 999 ? '榜外' : playerPos} 名 vs 第 ${oppPos >= 999 ? '榜外' : oppPos} 名）`;
  news(s, bestOf ? `🇯🇵⚔️ 精选正撞结果：${resLabel}！` : `⚔️ 档期对撞结果：${resLabel}！`, result === 'lost' ? 'info' : 'good',
    `${m.headline}。${result === 'won' ? '话题与榜单双杀：销量 boost ×1.35、流媒体 ×1.25（3 周），粉丝与厂牌声望大涨。' : result === 'narrow' ? '两强相争把蛋糕做大：虽未登顶，却收获“虽败犹荣·两张大卖”的销量 ×1.24、流媒体 ×1.18（3 周）长尾。' : '实力差距明显，但全民围观仍带来销量 ×1.13（2 周）的长尾与曝光。'}`,
    'player', '⚔️');
  if (bestOf && artist) {
    news(s, `🇯🇵 精选对撞余波：${artist.name} 卖气与话题双升`, 'info', `《${rel.title}》与 ${m.opponentArtist}《${m.opponentTitle}》的同周对撞成为年度话题，日本各大媒体连日报道；虽然精选仍会消耗部分卖气，但话题让新作与旧作同时回温。`, 'player', '💿');
  }
}

function applyPlayEffect(s: GameState, rng: Rng, rel: Release, artist: Artist, def: MarketPlayDef): { ok: boolean; message: string; outcome?: string; error?: string } {
  const raw = applyPlayEffectRaw(s, rng, rel, artist, def);
  if (raw.error) return { ok: false, message: '', error: raw.error };
  return { ok: true, message: raw.message, outcome: raw.outcome };
}

function applyPlayEffectRaw(s: GameState, rng: Rng, rel: Release, artist: Artist, def: MarketPlayDef): { message: string; outcome?: string; error?: string } {
  const year = s.date.year;
  const st = ensureMarketPlays(s);
  const title = `《${rel.title}》`;
  switch (def.id) {
    /* ---------- 日本 ---------- */
    case 'jp_handshake': {
      const repeat = recentArtistPlayUse(s, artist.id, def.id, 26);
      const heavy = repeat > 0;
      const mult = heavy ? 1.18 : 1.35;
      addRegionBoost(rel, 'japan', '握手会/特典抽选券', mult, 2, 1.06);
      addFans(artist, heavy ? 1.008 : 1.02, heavy ? 0.02 : 0.06, 0.003);
      artist.fandomRep = clamp((artist.fandomRep ?? 55) + (heavy ? -1 : 2), 0, 100);
      if (heavy) artist.publicRep = clamp((artist.publicRep ?? 55) - 2, 0, 100);
      rel.heat = clamp(rel.heat + 6, 0, 100);
      if (rel.regionEditions?.japan) { /* 已有版本配置不再重复 */ }
      news(s, heavy ? `🇯🇵 握手会商法再开，被批“过度诱导复数购买”` : `🇯🇵 ${artist.name} 握手会/特典抽选券开动`, heavy ? 'info' : 'good',
        heavy ? `${artist.name}${title} 再次以握手券/抽选券刺激销量：粉丝仍买单（日本实销 ×${mult}，2 周），但媒体与路人开始批评“商法过度”，公众口碑 -2、粉圈口碑 -1。` : `${artist.name}${title} 附赠握手券/合影抽选券：日本歌迷为多张入场券复数购买，日本实销 ×${mult}（2 周），死忠 +6%、粉圈口碑 +2。`,
        'player', '🤝');
      return { message: `握手会/特典开动：日本实销 ×${mult}（2 周）${heavy ? '；重复使用引发“商法过度”批评（口碑下滑）' : ''}。`, outcome: heavy ? '重复使用·商法争议' : '握手会/特典' };
    }
    case 'jp_multi_edition': {
      rel.regionEditions = { ...(rel.regionEditions ?? {}) };
      const cur = rel.regionEditions.japan ?? {};
      rel.regionEditions.japan = { ...cur, japanMultiCd: true, japanLimited: true, ...(year >= 2003 ? { japanCdDvd: true } : {}) };
      addRegionBoost(rel, 'japan', '多版本 CD 特典', 1.15, 2, 1.05);
      artist.fandomRep = clamp((artist.fandomRep ?? 55) + 1, 0, 100);
      rel.heat = clamp(rel.heat + 8, 0, 100);
      news(s, `🇯🇵 ${artist.name}${title} 推出多版本 CD`, 'good', `通常盘 + 初回限定 A/B 盘 + 粉丝俱乐部盘${year >= 2003 ? ' + CD+DVD 视觉盘' : ''} 多封面多特典陆续上架：Oricon 榜单实体单位按版本加权 ×1.60，并叠加日本实销 ×1.15（2 周）。`, 'player', '💿');
      return { message: `已配置日本多版本 CD（通常盘/初回限定/FC 盘${year >= 2003 ? '/CD+DVD' : ''}）：Oricon 单位 ×1.60 + 日本实销 ×1.15（2 周）。`, outcome: '多版本 CD' };
    }
    case 'jp_tie_in_drama': {
      addRegionBoost(rel, 'japan', '剧集/动画/CM 主题曲联动', 1.38, 4, 1.22);
      rel.heat = clamp(rel.heat + 12, 0, 100);
      rel.radioMomentum = clamp(rel.radioMomentum + 0.08, 0, 1.25);
      artist.publicRep = clamp((artist.publicRep ?? 55) + 1, 0, 100);
      artist.fandomRep = clamp((artist.fandomRep ?? 55) + 1.5, 0, 100);
      news(s, `🇯🇵 ${artist.name}${title} 定为剧集/动画主题曲`, 'good', `Tie-in 敲定：${title} 成为黄金档剧集/人气动画/大型 CM 主题曲，电视曝光贯穿播出期：日本实销 ×1.38、流媒体 ×1.22（4 周），热度 +12。`, 'player', '📺');
      return { message: `Tie-in 联动生效：日本实销 ×1.38、流媒体 ×1.22（4 周）、热度 +12、口碑上升。`, outcome: 'Tie-in' };
    }
    case 'jp_karaoke_ringtone': {
      const chaku = year >= 2002 && year <= 2012;
      addRegionBoost(rel, 'japan', chaku ? '着うた/卡拉OK长红' : '卡拉OK长红', chaku ? 1.18 : 1.10, 3, chaku ? 1.40 : 1.20);
      applyStreamBoost(rel, { weeks: 4, mult: 1.32, heatBoost: 0, label: chaku ? '着うた/卡拉OK余温' : '卡拉OK余温' });
      rel.heat = clamp(rel.heat + 7, 0, 100);
      news(s, `🇯🇵 ${artist.name}${title} 攻占卡拉OK${chaku ? '与着うた榜单' : ''}`, 'good', `副歌成为卡拉OK包厢必点曲${chaku ? '，并同步上线着うた/着メロ手机铃声下载榜' : ''}：日本实销 ×${chaku ? '1.18' : '1.10'}（3 周）、流媒体 ×${chaku ? '1.40' : '1.20'}，长尾流媒体 ×1.32（4 周）。`, 'player', '🎤');
      return { message: `卡拉OK${chaku ? '/着うた' : ''}打法生效：日本长尾销量与流媒体显著抬升。`, outcome: chaku ? '卡拉OK+着うた' : '卡拉OK' };
    }
    case 'jp_rental': {
      addRegionBoost(rel, 'japan', 'TSUTAYA/Geo 租赁店铺货', 1.12, 6, 1.08);
      rel.heat = clamp(rel.heat + 10, 0, 100);
      bumpRegionPop(artist, 'japan', 4);
      news(s, `🇯🇵 ${artist.name}${title} 铺进全国唱片租赁店`, 'info', `TSUTAYA/Geo 等租赁连锁全国铺货：歌迷先租后买，专辑在日本长销 6 周（实销 ×1.12、流媒体 ×1.08、欢迎度 +4、热度 +10）。`, 'player', '📼');
      return { message: `唱片租赁店铺货生效：日本实销 ×1.12（6 周长尾）、流媒体 ×1.08、欢迎度 +4。`, outcome: '租赁店铺货' };
    }
    case 'jp_tv_music_stage': {
      addRegionBoost(rel, 'japan', '歌番组铁板打歌', 1.22, 3, 1.12);
      rel.heat = clamp(rel.heat + 10, 0, 100);
      rel.radioMomentum = clamp(rel.radioMomentum + 0.06, 0, 1.25);
      artist.publicRep = clamp((artist.publicRep ?? 55) + 1, 0, 100);
      artist.fandomRep = clamp((artist.fandomRep ?? 55) + 1, 0, 100);
      news(s, `🇯🇵 ${artist.name} 连登 Music Station / CDTV 打歌`, 'good', `${title} 连续数周登上主流歌番组现场打歌，电视曝光转化为 Oricon 实体购买：日本实销 ×1.22、流媒体 ×1.12（3 周），热度 +10。`, 'player', '🎶');
      return { message: `歌番组打歌生效：日本实销 ×1.22、流媒体 ×1.12（3 周）、热度 +10。`, outcome: '歌番组打歌' };
    }
    case 'jp_best_of_showdown': {
      const opp = duelOpponentCandidates(s, 'album', 1)[0];
      if (!opp) return { message: '', error: '当前没有可对撞的对手专辑（需要竞争公司近期有同档期作品）' };
      opp.strength = clamp(opp.strength * 1.12, 0.26, 1.42);
      const oppArtist = rivalArtistName(s, opp.artistId);
      addRegionBoost(rel, 'japan', '精选正撞·话题红利', 1.32, 3, 1.15);
      applySalesBoost(rel, { weeks: 2, mult: 1.22, label: '精选正撞·对撞预热' });
      rel.heat = clamp(rel.heat + 14, 0, 100);
      artist.buzz = clamp((artist.buzz ?? 25) + 10, 0, 100);
      addFans(artist, 1.02, 0.03, 0);
      const m: MarketMatchup = {
        id: `mu${s.seq++}`, releaseId: rel.id, playId: def.id, kind: 'album', market: 'japan',
        opponentRivalId: opp.id, opponentTitle: opp.title, opponentArtist: oppArtist, opponentLabel: rivalLabelOf(s, opp.labelId)?.name ?? '对手厂牌',
        opponentStrength: opp.strength, appliedAbsWeek: s.date.absWeek, status: 'pending',
      };
      st.matchups.push(m);
      if (rel.launched) resolveMatchup(s, m, rel);
      artist.japanBaiqi = clamp(japanBaiqiOf(artist), 0, 100); // 保持卖气字段存在
      news(s, `🇯🇵⚔️ 精选正撞开战：${artist.name}《${rel.title}》对撞 ${oppArtist}《${opp.title}》！`, 'good', `滨崎步《A BEST》×宇多田光《Distance》式的同日对决再现：${artist.name}把精选集《${rel.title}》排到与 ${oppArtist} 新专辑《${opp.title}》同一周！媒体连夜开专题、双方歌迷互呛抢购，日本实销 ×1.32（3 周）+ 销量 boost ×1.22；对手声势也同步增强——不管谁赢，两张大卖。`, 'player', '⚔️');
      return { message: `精选正撞启动！对撞对手：${oppArtist}《${opp.title}》。日本实销 ×1.32（3 周）；${rel.launched ? '已按本周榜单结算。' : '将于精选发行当周结算对决结果。'}`, outcome: `对撞 ${oppArtist}《${opp.title}》` };
    }

    /* ---------- 韩国 ---------- */
    case 'kr_fansign': {
      const repeat = recentArtistPlayUse(s, artist.id, def.id, 26);
      const heavy = repeat > 0;
      const mult = heavy ? 1.25 : 1.48;
      addRegionBoost(rel, 'korea', '粉丝签售会+随机小卡', mult, 2, 1.08);
      addFans(artist, heavy ? 1.012 : 1.03, heavy ? 0.03 : 0.08, 0.002);
      artist.fandomRep = clamp((artist.fandomRep ?? 55) + (heavy ? -2 : 3), 0, 100);
      if (heavy) artist.publicRep = clamp((artist.publicRep ?? 55) - 2, 0, 100);
      rel.heat = clamp(rel.heat + 9, 0, 100);
      news(s, heavy ? `🇰🇷 签售会+小卡再开，粉丝钱包告急引争议` : `🇰🇷 ${artist.name} 粉丝签售会+随机小卡开动`, heavy ? 'info' : 'good',
        heavy ? `${title} 再次以签售抽选/随机小卡冲销量：韩国实销 ×${mult}（2 周），但“囤积销量、剥削粉丝”的批评升温（公众口碑 -2、粉圈口碑 -2）。` : `${title} 内附签售会抽选券与随机小卡：粉丝为抽签/集卡一次买 4–8 本冲 Hanteo 初动，韩国实销 ×${mult}（2 周），粉圈口碑 +3、死忠 +8%。`,
        'player', '🖊️');
      return { message: `签售会+随机小卡生效：韩国实销 ×${mult}（2 周）${heavy ? '；重复使用引发“囤积销量”批评（口碑下滑）' : ''}。`, outcome: heavy ? '重复使用·签售争议' : '签售会+小卡' };
    }
    case 'kr_photocard': {
      rel.regionEditions = { ...(rel.regionEditions ?? {}) };
      const cur = rel.regionEditions.korea ?? {};
      rel.regionEditions.korea = { ...cur, coverVariants: Math.max(cur.coverVariants ?? 1, 4) };
      addRegionBoost(rel, 'korea', '写真集/小卡多版本', 1.22, 2, 1.10);
      artist.fandomRep = clamp((artist.fandomRep ?? 55) + 1.5, 0, 100);
      rel.heat = clamp(rel.heat + 8, 0, 100);
      news(s, `🇰🇷 ${artist.name}${title} 推出 4 款写真/小卡版本`, 'good', `4 款写真封面 + 随机小卡 + 店头预售特典（POB）上线：Circle 综合榜单位按多封面加权 ×1.21，并叠加韩国实销 ×1.22（2 周）、流媒体 ×1.10。`, 'player', '🃏');
      return { message: `已配置 4 版本写真/小卡：Circle 单位 ×1.21 + 韩国实销 ×1.22（2 周）、流媒体 ×1.10。`, outcome: '小卡多版本' };
    }
    case 'kr_music_show': {
      addRegionBoost(rel, 'korea', '音乐节目打歌回归', 1.22, 3, 1.15);
      rel.heat = clamp(rel.heat + 9, 0, 100);
      artist.buzz = clamp((artist.buzz ?? 25) + 6, 0, 100);
      artist.publicRep = clamp((artist.publicRep ?? 55) + 0.8, 0, 100);
      artist.fandomRep = clamp((artist.fandomRep ?? 55) + 1.5, 0, 100);
      const win = artist.fame >= 55 || artist.fans >= 800000;
      if (win) {
        addFans(artist, 1.015, 0.02, 0.002);
        artist.fandomRep = clamp((artist.fandomRep ?? 55) + 1, 0, 100);
      }
      news(s, `🇰🇷 ${artist.name}${title} 回归打歌${win ? '，拿下音乐节目一位！' : ''}`, 'good', `连续登上 M Countdown / Music Bank / Music Core / Inkigayo 舞台：韩国实销 ×1.22（3 周）、流媒体 ×1.15（2 周），热度 +9。${win ? `凭借销量与话题拿下本周音乐节目“一位”，粉丝与话题再涨一波。` : '虽未拿到“一位”，但舞台直拍在 YouTube/TikTok 扩散，为音源与专辑续航。'}`, 'player', '🎙️');
      return { message: `音乐节目打歌生效：韩国实销 ×1.22（3 周）、流媒体 ×1.15、热度 +9${win ? '，并拿下音乐节目一位！' : ''}。`, outcome: win ? '打歌+一位' : '打歌回归' };
    }
    case 'kr_digital_release': {
      addRegionBoost(rel, 'korea', 'Melon 实时榜音源先行', 1.15, 3, 1.40);
      applyStreamBoost(rel, { weeks: 2, mult: 1.20, heatBoost: 0, label: '音源榜先行余温' });
      rel.heat = clamp(rel.heat + 10, 0, 100);
      news(s, `🇰🇷 ${artist.name}${title} 音源先行攻入 Melon 实时榜`, 'good', `数字音源先行公开，主攻 Melon/Genie 实时榜、24 小时收听与 MV 首日播放：韩国流媒体 ×1.40（3 周）、韩国实销 ×1.15、全球流媒体 ×1.20（2 周），热度 +10。`, 'player', '📊');
      return { message: `音源榜先行生效：韩国流媒体 ×1.40（3 周）、全球流媒体 ×1.20（2 周）、热度 +10。`, outcome: '音源榜先行' };
    }
    case 'kr_kpop_localization': {
      addRegionBoost(rel, 'japan', 'K-pop 日文/英文版出海', 1.18, 4, 1.15);
      addRegionBoost(rel, 'uk', 'K-pop 本地化出海', 1.10, 4, 1.12);
      addRegionBoost(rel, 'europe', 'K-pop 本地化出海', 1.10, 4, 1.12);
      addRegionBoost(rel, 'anz', 'K-pop 本地化出海', 1.12, 4, 1.12);
      applySalesBoost(rel, { weeks: 3, mult: 1.08, label: 'K-pop 出海·欧美版' });
      bumpRegionPop(artist, 'japan', 2); bumpRegionPop(artist, 'uk', 1); bumpRegionPop(artist, 'europe', 1); bumpRegionPop(artist, 'anz', 1);
      rel.heat = clamp(rel.heat + 8, 0, 100);
      news(s, `✈️ ${artist.name}${title} 推出日文/英文版，K-pop 本地化出海`, 'good', `日文版/英文版与本地版 MV 同步上线，K-pop 工业化出海：日本实销 ×1.18/流媒体 ×1.15、英美欧澳新实销 ×1.10–1.12、美国销量 boost ×1.08（3 周），多国欢迎度上升。`, 'player', '✈️');
      return { message: `K-pop 本地化出海生效：日本+英美欧澳新多市场同步加成 4 周，多国欢迎度上升。`, outcome: 'K-pop 出海' };
    }
    case 'kr_awards_stage': {
      addRegionBoost(rel, 'korea', '年末颁奖礼压轴舞台', 1.24, 3, 1.25);
      rel.heat = clamp(rel.heat + 12, 0, 100);
      artist.buzz = clamp((artist.buzz ?? 25) + 8, 0, 100);
      artist.publicRep = clamp((artist.publicRep ?? 55) + 1.5, 0, 100);
      artist.fandomRep = clamp((artist.fandomRep ?? 55) + 1.5, 0, 100);
      news(s, `🏆 ${artist.name} 年末颁奖礼（MAMA/MMA/Golden Disc）压轴舞台`, 'good', `${title} 的特别舞台成为颁奖礼名场面，片段在 YouTube/TikTok 疯传：韩国实销 ×1.24、流媒体 ×1.25（3 周），热度 +12。`, 'player', '🏆');
      return { message: `年末颁奖礼舞台生效：韩国实销 ×1.24、流媒体 ×1.25（3 周）、热度 +12。`, outcome: '颁奖礼舞台' };
    }

    /* ---------- 美国 ---------- */
    case 'us_radio_format': {
      const fmt = radioFormatForGenre(rel.genre, year);
      rel.radioMomentum = clamp(rel.radioMomentum + 0.24, 0, 1.25);
      rel.djSupportWeeks = Math.max(rel.djSupportWeeks ?? 0, 3);
      applySalesBoost(rel, { weeks: 2, mult: 1.10, label: '全国电台格式集中投放' });
      rel.heat = clamp(rel.heat + 6, 0, 100);
      news(s, `🇺🇸 ${artist.name}${title} 全国电台格式集中投放（${fmt}）`, 'good', `合法独立推广团队全面进台：瞄准 ${fmt} 格式电台，安排电台采访/现场清唱与播放列表会议（不碰 payola）。美国电台 momentum +0.24、DJ 主动加播余温 3 周、销量 boost ×1.10（2 周）、热度 +6。`, 'player', '📻');
      return { message: `电台集中投放（${fmt}）生效：电台 momentum +0.24、DJ 余温 3 周、销量 boost ×1.10（2 周）。`, outcome: `${fmt} 电台` };
    }
    case 'us_vinyl_variants': {
      applySalesBoost(rel, { weeks: 2, mult: 1.24, label: '彩胶/零售独家多版本' });
      artist.fandomRep = clamp((artist.fandomRep ?? 55) + 1.5, 0, 100);
      rel.heat = clamp(rel.heat + 8, 0, 100);
      news(s, `🎨 ${artist.name}${title} 推出 4 款彩胶/零售独家版本`, 'good', `独立店限定彩胶、Target/Walmart 独家封面、官网签名版同步上架：超级粉丝为集齐版本复数购买，销量 boost ×1.24（2 周）、热度 +8、粉圈口碑 +1.5。`, 'player', '🎨');
      return { message: `彩胶/零售独家多版本生效：销量 boost ×1.24（2 周）、热度 +8、粉圈口碑 +1.5。`, outcome: '彩胶多版本' };
    }
    case 'us_surprise_drop': {
      applySalesBoost(rel, { weeks: 1, mult: 1.32, label: '惊喜空降' });
      applyStreamBoost(rel, { weeks: 2, mult: 1.48, heatBoost: 0, label: '惊喜空降·流媒体海啸' });
      rel.heat = clamp(rel.heat + 18, 0, 100);
      artist.buzz = clamp((artist.buzz ?? 25) + 12, 0, 100);
      artist.publicRep = clamp((artist.publicRep ?? 55) + 1, 0, 100);
      artist.fandomRep = clamp((artist.fandomRep ?? 55) + 2, 0, 100);
      news(s, `🎁 ${artist.name} 惊喜空降：${title} 零预热直接上线！`, 'good', `没有先行单曲、没有预告、没有传统宣传——${title} 突然上架流媒体与数字商店，社交网络瞬间刷屏：发行周销量 boost ×1.32、全球流媒体 ×1.48（2 周）、热度 +18、粉圈口碑 +2。省下的预热费让这次空降极其划算，但缺少预热铺垫。`, 'player', '🎁');
      return { message: `惊喜空降生效：发行周销量 ×1.32、流媒体 ×1.48（2 周）、热度 +18。`, outcome: '惊喜空降' };
    }
    case 'us_tv_debut': {
      rel.heat = clamp(rel.heat + 15, 0, 100);
      rel.radioMomentum = clamp(rel.radioMomentum + 0.14, 0, 1.25);
      applySalesBoost(rel, { weeks: 2, mult: 1.22, label: '电视现场首秀' });
      applyStreamBoost(rel, { weeks: 2, mult: 1.25, heatBoost: 0, label: '电视首秀高光' });
      artist.publicRep = clamp((artist.publicRep ?? 55) + 2, 0, 100);
      artist.fandomRep = clamp((artist.fandomRep ?? 55) + 1.5, 0, 100);
      addFans(artist, 1.03, 0.03, 0.002);
      news(s, `📺 ${artist.name} 电视现场首秀：${title} 成全网热议舞台`, 'good', `SNL/深夜秀/颁奖礼级别现场首秀：唱功与舞台魅力冲上热搜，路人转粉。热度 +15、电台 momentum +0.14、销量 boost ×1.22（2 周）、流媒体 ×1.25（2 周）、粉丝 +3%、公众口碑 +2。`, 'player', '📺');
      return { message: `电视现场首秀生效：热度 +15、电台 momentum +0.14、销量 ×1.22、流媒体 ×1.25（2 周）。`, outcome: '电视首秀' };
    }
    case 'us_fan_pack': {
      applySalesBoost(rel, { weeks: 2, mult: 1.18, label: '官方 Fan Pack' });
      artist.fandomRep = clamp((artist.fandomRep ?? 55) + 2, 0, 100);
      addFans(artist, 1.008, 0.04, 0.001);
      rel.heat = clamp(rel.heat + 5, 0, 100);
      news(s, `📦 ${artist.name}${title} 推出 2 款官方 Fan Pack`, 'good', `按 Billboard 2023 新规推出“连帽卫衣+黑胶 / T恤+CD”两款 Fan Pack：每件单品也单独售卖、必须含实体专辑、不含门票或虚拟物品。销量 boost ×1.18（2 周）、粉圈口碑 +2、死忠 +4%。`, 'player', '📦');
      return { message: `官方 Fan Pack 生效：销量 boost ×1.18（2 周）、粉圈口碑 +2、死忠 +4%（符合 Billboard 2023 规则）。`, outcome: 'Fan Pack' };
    }
    case 'us_sync_plug': {
      applyStreamBoost(rel, { weeks: 3, mult: 1.34, heatBoost: 2, label: '电影/广告同步曝光' });
      applySalesBoost(rel, { weeks: 3, mult: 1.12, label: '同步曝光' });
      rel.heat = clamp(rel.heat + 10, 0, 100);
      artist.publicRep = clamp((artist.publicRep ?? 55) + 1.5, 0, 100);
      news(s, `🎬 ${artist.name}${title} 被大片预告/超级碗广告/游戏预告采用`, 'good', `电影原声/广告/游戏同步曝光：熟悉的旋律配上大片画面，老歌新歌一起翻红。全球流媒体 ×1.34（3 周）、销量 boost ×1.12（3 周）、热度 +10、公众口碑 +1.5。`, 'player', '🎬');
      return { message: `同步曝光生效：流媒体 ×1.34（3 周）、销量 ×1.12（3 周）、热度 +10。`, outcome: '同步曝光' };
    }
    case 'us_country_nashville': {
      rel.radioMomentum = clamp(rel.radioMomentum + 0.20, 0, 1.25);
      rel.djSupportWeeks = Math.max(rel.djSupportWeeks ?? 0, 3);
      applySalesBoost(rel, { weeks: 3, mult: 1.14, label: '纳什维尔乡村电台/卖场体系' });
      artist.fandomRep = clamp((artist.fandomRep ?? 55) + 1, 0, 100);
      addFans(artist, 1.008, 0.02, 0);
      rel.heat = clamp(rel.heat + 6, 0, 100);
      news(s, `🤠 ${artist.name}${title} 走纳什维尔体系：乡村电台巡回 + 连锁卖场堆头`, 'good', `逐家拜访乡村电台、Grand Ole Opry 式露脸、Walmart/Target 实体堆头与长线巡演：电台 momentum +0.20、DJ 余温 3 周、销量 boost ×1.14（3 周）、热度 +6。`, 'player', '🤠');
      return { message: `纳什维尔体系生效：电台 momentum +0.20、销量 boost ×1.14（3 周）、DJ 余温 3 周。`, outcome: '纳什维尔体系' };
    }

    /* ---------- 英国 ---------- */
    case 'uk_christmas_number_one': {
      addRegionBoost(rel, 'uk', '圣诞冠军冲刺', 1.50, 3, 1.35);
      rel.heat = clamp(rel.heat + 16, 0, 100);
      artist.publicRep = clamp((artist.publicRep ?? 55) + 2, 0, 100);
      artist.fandomRep = clamp((artist.fandomRep ?? 55) + 1.5, 0, 100);
      addFans(artist, 1.03, 0.03, 0.002);
      news(s, `🎄 ${artist.name}${title} 加入英国圣诞冠军争夺战！`, 'good', `博彩公司开出圣诞冠军赔率、报纸头版开专题、电视圣诞特别节目与实体礼盒全部就位：英国实销 ×1.50、流媒体 ×1.35（3 周），热度 +16、公众口碑 +2。`, 'player', '🎄');
      return { message: `圣诞冠军冲刺生效：英国实销 ×1.50、流媒体 ×1.35（3 周）、热度 +16。`, outcome: '圣诞冠军冲刺' };
    }
    case 'uk_britpop_press': {
      addRegionBoost(rel, 'uk', '英伦媒体战', 1.24, 3, 1.16);
      rel.heat = clamp(rel.heat + 10, 0, 100);
      artist.publicRep = clamp((artist.publicRep ?? 55) + 1.5, 0, 100);
      artist.fandomRep = clamp((artist.fandomRep ?? 55) + 1, 0, 100);
      artist.buzz = clamp((artist.buzz ?? 25) + 6, 0, 100);
      news(s, `📰 ${artist.name}${title} 登 NME 封面，英伦媒体战开打`, 'good', `NME/Melody Maker 封面专题、BBC Radio 1 首播、报纸乐评与“英伦摇滚新旗帜”式造势：英国实销 ×1.24、流媒体 ×1.16（3 周），热度 +10、公众口碑 +1.5、话题 +6。`, 'player', '📰');
      return { message: `英伦媒体战生效：英国实销 ×1.24、流媒体 ×1.16（3 周）、热度 +10、口碑上升。`, outcome: '英伦媒体战' };
    }
    case 'uk_festival_headline': {
      addRegionBoost(rel, 'uk', '格拉斯顿伯里/音乐节压轴', 1.20, 4, 1.25);
      rel.heat = clamp(rel.heat + 12, 0, 100);
      bumpRegionPop(artist, 'uk', 5);
      addFans(artist, 1.025, 0.03, 0.003);
      artist.publicRep = clamp((artist.publicRep ?? 55) + 1.5, 0, 100);
      news(s, `⛺ ${artist.name} 压轴格拉斯顿伯里/英国大型音乐节`, 'good', `压轴舞台经 BBC 全程直播，乐评与现场歌迷口碑爆棚：英国实销 ×1.20、流媒体 ×1.25（4 周），热度 +12、英国欢迎度 +5、粉丝 +2.5%、死忠 +3%。`, 'player', '⛺');
      return { message: `音乐节压轴生效：英国实销 ×1.20、流媒体 ×1.25（4 周）、欢迎度 +5、粉丝与口碑上升。`, outcome: '音乐节压轴' };
    }
    case 'uk_charity_single': {
      addRegionBoost(rel, 'uk', '群星慈善单曲', 1.32, 3, 1.30);
      rel.heat = clamp(rel.heat + 15, 0, 100);
      artist.publicRep = clamp((artist.publicRep ?? 55) + 6, 0, 100);
      artist.fandomRep = clamp((artist.fandomRep ?? 55) + 3, 0, 100);
      addFans(artist, 1.05, 0.04, 0.004);
      artist.buzz = clamp((artist.buzz ?? 25) + 8, 0, 100);
      news(s, `❤️ ${artist.name}${title} 群星慈善合唱版上线`, 'good', `联合多位艺人录制慈善单曲/公益合唱，收益捐赠公益：英国实销 ×1.32、流媒体 ×1.30（3 周），热度 +15、公众口碑 +6、粉圈口碑 +3、粉丝 +5%。`, 'player', '❤️');
      return { message: `慈善单曲生效：英国实销 ×1.32、流媒体 ×1.30（3 周）、口碑与粉丝大涨。`, outcome: '慈善单曲' };
    }
    case 'uk_physical_formats': {
      rel.regionEditions = { ...(rel.regionEditions ?? {}) };
      const cur = rel.regionEditions.uk ?? {};
      rel.regionEditions.uk = { ...cur, coverVariants: Math.max(cur.coverVariants ?? 1, 3) };
      addRegionBoost(rel, 'uk', '英国三格式实体单曲', 1.26, 2, 1.06);
      rel.heat = clamp(rel.heat + 5, 0, 100);
      news(s, `💽 ${artist.name}${title} 推出 CD1/CD2/卡带三格式实体单曲`, 'good', `为单曲制作 3 个合法计榜实体格式（各带不同 B 面/混音/海报）：英国榜单位按 3 封面加权 ×1.14，并叠加英国实销 ×1.26（2 周）、流媒体 ×1.06、热度 +5。`, 'player', '💽');
      return { message: `英国三格式实体单曲生效：英国榜单位 ×1.14 + 英国实销 ×1.26（2 周）、流媒体 ×1.06。`, outcome: '三格式实体单曲' };
    }

    /* ---------- 欧洲大陆 ---------- */
    case 'eu_eurovision': {
      const trackHook = s.projects.find((p) => p.id === rel.projectId)?.tracks.find((t) => t.id === rel.trackIds[0])?.hook ?? 68;
      const fit = regionTaste('europe', rel.genre, year);
      const score = artist.fame * 0.22 + artist.stats.vocal * 0.18 + artist.stats.stage * 0.18 + artist.stats.charm * 0.16 + rel.heat * 0.16 + trackHook * 0.10 + (fit - 1) * 25 + rng.range(-6, 8);
      const tier: 'champion' | 'top3' | 'mid' | 'flop' = score >= 80 ? 'champion' : score >= 66 ? 'top3' : score >= 50 ? 'mid' : 'flop';
      if (tier === 'champion') {
        addRegionBoost(rel, 'europe', '欧视冠军', 1.65, 5, 1.50);
        applySalesBoost(rel, { weeks: 3, mult: 1.15, label: '欧视冠军余温' });
        rel.heat = clamp(rel.heat + 24, 0, 100);
        artist.publicRep = clamp((artist.publicRep ?? 55) + 4, 0, 100);
        artist.fandomRep = clamp((artist.fandomRep ?? 55) + 3, 0, 100);
        addFans(artist, 1.06, 0.08, 0.004);
        bumpRegionPop(artist, 'europe', 10); bumpRegionPop(artist, 'uk', 3); bumpRegionPop(artist, 'anz', 2);
        s.label.fame = clamp(s.label.fame + 4, 0, 100);
        news(s, `🎆🏆 ${artist.name} 夺得欧洲歌唱大赛冠军！`, 'good', `${title} 在全欧直播的 Eurovision 决赛夺魁！全欧媒体刷屏、各国电视重播与流媒体暴增：欧洲实销 ×1.65、流媒体 ×1.50（5 周），销量 boost ×1.15（3 周），欧洲欢迎度 +10、英国 +3、澳新 +2，热度 +24、厂牌声望 +4。ABBA、Céline Dion、Måneskin 式的一夜成名机会成真。`, 'player', '🏆');
        return { message: `🏆 欧洲歌唱大赛冠军！欧洲实销 ×1.65、流媒体 ×1.50（5 周），销量 boost ×1.15、热度 +24、欧洲欢迎度 +10、厂牌声望 +4。`, outcome: '🏆 欧视冠军' };
      }
      if (tier === 'top3') {
        addRegionBoost(rel, 'europe', '欧视前三', 1.42, 4, 1.32);
        rel.heat = clamp(rel.heat + 16, 0, 100);
        artist.publicRep = clamp((artist.publicRep ?? 55) + 2.5, 0, 100);
        addFans(artist, 1.035, 0.04, 0.002);
        bumpRegionPop(artist, 'europe', 6);
        s.label.fame = clamp(s.label.fame + 2, 0, 100);
        news(s, `🎆🥈 ${artist.name} 在欧洲歌唱大赛闯入前三！`, 'good', `${title} 在 Eurovision 决赛获得前三名，全欧电视观众印象深刻：欧洲实销 ×1.42、流媒体 ×1.32（4 周），热度 +16、欧洲欢迎度 +6、厂牌声望 +2。`, 'player', '🥈');
        return { message: `🥈 欧视前三！欧洲实销 ×1.42、流媒体 ×1.32（4 周），热度 +16、欧洲欢迎度 +6。`, outcome: '🥈 欧视前三' };
      }
      if (tier === 'mid') {
        addRegionBoost(rel, 'europe', '欧视决赛中游', 1.18, 3, 1.14);
        rel.heat = clamp(rel.heat + 8, 0, 100);
        artist.publicRep = clamp((artist.publicRep ?? 55) + 1, 0, 100);
        addFans(artist, 1.01, 0.01, 0);
        bumpRegionPop(artist, 'europe', 2);
        news(s, `🎆 ${artist.name} 欧洲歌唱大赛决赛中游收官`, 'info', `${title} 在 Eurovision 决赛拿到中游名次：虽未登顶，但全欧曝光带来欧洲实销 ×1.18、流媒体 ×1.14（3 周）、热度 +8、欧洲欢迎度 +2。`, 'player', '🎤');
        return { message: `欧视决赛中游：欧洲实销 ×1.18、流媒体 ×1.14（3 周）、热度 +8、欧洲欢迎度 +2。`, outcome: '🎤 欧视中游' };
      }
      rel.heat = clamp(rel.heat + 4, 0, 100);
      artist.buzz = clamp((artist.buzz ?? 25) + 5, 0, 100);
      artist.publicRep = clamp((artist.publicRep ?? 55) - 0.5, 0, 100);
      artist.fandomRep = clamp((artist.fandomRep ?? 55) - 1, 0, 100);
      news(s, `😅 ${artist.name} 欧洲歌唱大赛惨遭滑铁卢`, 'bad', `${title} 在 Eurovision 决赛排名靠后，舞台表现被欧洲媒体吐槽“水土不服”。不过全欧露脸仍带来一点话题（热度 +4、话题 +5），只是公众口碑 -0.5、粉圈口碑 -1。`, 'player', '😅');
      return { message: '😅 欧视惨败：仅热度 +4 / 话题 +5，公众口碑 -0.5、粉圈口碑 -1（费用已付）。', outcome: '😅 欧视惨败' };
    }
    case 'eu_local_language': {
      addRegionBoost(rel, 'europe', '德/法/西/意本地语言版', 1.30, 4, 1.22);
      bumpRegionPop(artist, 'europe', 3);
      rel.heat = clamp(rel.heat + 6, 0, 100);
      artist.fandomRep = clamp((artist.fandomRep ?? 55) + 1, 0, 100);
      news(s, `🗣️ ${artist.name}${title} 推出德/法/西/意本地语言版`, 'good', `重录本地语言版 + 本地封面与曲序，同步上当地电视/电台/流媒体：欧洲实销 ×1.30、流媒体 ×1.22（4 周），欧洲欢迎度 +3、热度 +6、粉圈口碑 +1。`, 'player', '🗣️');
      return { message: `本地语言版生效：欧洲实销 ×1.30、流媒体 ×1.22（4 周）、欧洲欢迎度 +3。`, outcome: '本地语言版' };
    }
    case 'eu_sanremo': {
      addRegionBoost(rel, 'europe', '圣雷莫音乐节/意大利电视打歌', 1.30, 3, 1.20);
      rel.heat = clamp(rel.heat + 13, 0, 100);
      artist.publicRep = clamp((artist.publicRep ?? 55) + 2.5, 0, 100);
      artist.fandomRep = clamp((artist.fandomRep ?? 55) + 1, 0, 100);
      addFans(artist, 1.02, 0.01, 0.001);
      news(s, `🎻 ${artist.name} 登上圣雷莫音乐节/意大利电视打歌`, 'good', `${title} 登上意大利国民级圣雷莫音乐节（或 RAI 电视打歌），大乐队现场与黄金档收视带动全欧关注：欧洲实销 ×1.30、流媒体 ×1.20（3 周），热度 +13、公众口碑 +2.5、粉丝 +2%。`, 'player', '🎻');
      return { message: `圣雷莫/意大利电视打歌生效：欧洲实销 ×1.30、流媒体 ×1.20（3 周）、热度 +13、公众口碑 +2.5。`, outcome: '圣雷莫' };
    }
    case 'eu_festival_circuit': {
      addRegionBoost(rel, 'europe', '欧洲夏季音乐节巡演', 1.20, 5, 1.22);
      rel.heat = clamp(rel.heat + 11, 0, 100);
      bumpRegionPop(artist, 'europe', 4);
      addFans(artist, 1.02, 0.02, 0.001);
      news(s, `🎪 ${artist.name} 夏季欧洲音乐节巡演开跑`, 'good', `Roskilde/Reading/Exit 等欧洲夏季音乐节连番登台，电视与流媒体转播现场：欧洲实销 ×1.20、流媒体 ×1.22（5 周），热度 +11、欧洲欢迎度 +4、粉丝 +2%、死忠 +2%。`, 'player', '🎪');
      return { message: `欧洲夏季音乐节巡演生效：欧洲实销 ×1.20、流媒体 ×1.22（5 周长尾）、欢迎度 +4。`, outcome: '夏季音乐节' };
    }

    /* ---------- 拉丁美洲 ---------- */
    case 'latam_bilingual_crossover': {
      addRegionBoost(rel, 'latam', '西英双语跨界版', 1.35, 4, 1.30);
      applySalesBoost(rel, { weeks: 3, mult: 1.14, label: '西英双语跨界·美国 Latin' });
      bumpRegionPop(artist, 'latam', 4);
      rel.heat = clamp(rel.heat + 10, 0, 100);
      artist.publicRep = clamp((artist.publicRep ?? 55) + 1.5, 0, 100);
      news(s, `🌎 ${artist.name}${title} 推出西英双语跨界版`, 'good', `西英双语/Spanglish 跨界版同时打进拉美、美国 Latin 市场与全球流媒体：拉美实销 ×1.35、流媒体 ×1.30（4 周），美国销量 boost ×1.14（3 周，联动全球），拉美欢迎度 +4、热度 +10、公众口碑 +1.5。`, 'player', '🌎');
      return { message: `西英双语跨界版生效：拉美实销 ×1.35、流媒体 ×1.30（4 周），美国/全球销量 boost ×1.14（3 周）。`, outcome: '西英双语跨界' };
    }
    case 'latam_dance_challenge': {
      applyStreamBoost(rel, { weeks: 3, mult: 1.55, heatBoost: 2, label: '短视频舞蹈挑战' });
      addRegionBoost(rel, 'latam', 'TikTok/Reels 舞蹈挑战', 1.28, 3, 1.40);
      rel.heat = clamp(rel.heat + 16, 0, 100);
      artist.buzz = clamp((artist.buzz ?? 25) + 12, 0, 100);
      addFans(artist, 1.025, 0.02, 0.002);
      news(s, `💃 ${artist.name}${title} 短视频舞蹈挑战刷屏拉美`, 'good', `15 秒舞蹈副歌 + 拉美创作者挑战赛在 TikTok/Reels 引爆，跨语言动作传播：全球流媒体 ×1.55（3 周）、拉美实销 ×1.28（3 周）、拉美流媒体 ×1.40、热度 +16、话题 +12、粉丝 +2.5%。`, 'player', '💃');
      return { message: `短视频舞蹈挑战生效：全球流媒体 ×1.55（3 周）、拉美实销 ×1.28/流媒体 ×1.40（3 周）、热度 +16。`, outcome: '短视频舞蹈挑战' };
    }
    case 'latam_tv_variety': {
      addRegionBoost(rel, 'latam', '拉美电视综艺/午间秀', 1.28, 4, 1.15);
      rel.heat = clamp(rel.heat + 10, 0, 100);
      bumpRegionPop(artist, 'latam', 4);
      artist.publicRep = clamp((artist.publicRep ?? 55) + 1, 0, 100);
      news(s, `📺 ${artist.name} 登拉美全民电视综艺/午间秀打歌`, 'good', `Sábado Gigante / É Tudo Improviso 式全民综艺与午间秀连番亮相，全家观众跟着唱：拉美实销 ×1.28、流媒体 ×1.15（4 周），热度 +10、拉美欢迎度 +4、公众口碑 +1。`, 'player', '📺');
      return { message: `拉美电视综艺生效：拉美实销 ×1.28、流媒体 ×1.15（4 周）、欢迎度 +4。`, outcome: '电视综艺' };
    }
    case 'latam_spanish_network': {
      addRegionBoost(rel, 'latam', '西语电视网+电台联播', 1.22, 4, 1.25);
      rel.radioMomentum = clamp(rel.radioMomentum + 0.20, 0, 1.25);
      rel.djSupportWeeks = Math.max(rel.djSupportWeeks ?? 0, 3);
      rel.heat = clamp(rel.heat + 8, 0, 100);
      bumpRegionPop(artist, 'latam', 3);
      news(s, `📡 ${artist.name}${title} 西语电视网+电台横向联播`, 'good', `Univision/Telemundo 式西语电视网与西语 radio 网络横向联播：拉美实销 ×1.22、流媒体 ×1.25（4 周），美国电台 momentum +0.20、DJ 余温 3 周（反哺 Hot 100 电台分），热度 +8、拉美欢迎度 +3。`, 'player', '📡');
      return { message: `西语电视网+电台联播生效：拉美实销 ×1.22/流媒体 ×1.25（4 周）、美国电台 momentum +0.20、欢迎度 +3。`, outcome: '西语电视网联播' };
    }

    /* ---------- 澳新 ---------- */
    case 'anz_triplej': {
      addRegionBoost(rel, 'anz', 'Triple J/Unearthed 推荐', 1.28, 4, 1.32);
      rel.heat = clamp(rel.heat + 9, 0, 100);
      artist.publicRep = clamp((artist.publicRep ?? 55) + 1.5, 0, 100);
      artist.fandomRep = clamp((artist.fandomRep ?? 55) + 1, 0, 100);
      news(s, `📻 ${artist.name}${title} 获 Triple J / Unearthed 推荐`, 'good', `单曲进入 Triple J 全国青年电台与 Unearthed 新人歌单，并展开 Hottest 100 年度票选造势：澳新实销 ×1.28、流媒体 ×1.32（4 周），热度 +9、公众口碑 +1.5、粉圈口碑 +1。`, 'player', '📻');
      return { message: `Triple J 推荐生效：澳新实销 ×1.28、流媒体 ×1.32（4 周）、热度 +9、口碑上升。`, outcome: 'Triple J' };
    }
    case 'anz_pub_tour': {
      addRegionBoost(rel, 'anz', '酒馆巡演+音乐节', 1.22, 5, 1.15);
      rel.heat = clamp(rel.heat + 10, 0, 100);
      bumpRegionPop(artist, 'anz', 5);
      addFans(artist, 1.025, 0.02, 0.002);
      news(s, `🍺 ${artist.name} 澳洲酒馆巡演 + 新西兰音乐节开跑`, 'good', `Pub Rock 传统酒馆/剧院巡演 + Big Day Out/Splendour/Laneway 音乐节：澳新实销 ×1.22、流媒体 ×1.15（5 周），热度 +10、澳新欢迎度 +5、粉丝 +2.5%、死忠 +2%。`, 'player', '🍺');
      return { message: `酒馆巡演+音乐节生效：澳新实销 ×1.22、流媒体 ×1.15（5 周）、欢迎度 +5、粉丝上升。`, outcome: '酒馆巡演+音乐节' };
    }
    case 'anz_commercial_radio': {
      addRegionBoost(rel, 'anz', '商业电台晨间秀+电视早间节目', 1.22, 3, 1.12);
      rel.heat = clamp(rel.heat + 9, 0, 100);
      bumpRegionPop(artist, 'anz', 3);
      artist.publicRep = clamp((artist.publicRep ?? 55) + 0.8, 0, 100);
      news(s, `☀️ ${artist.name} 上澳新商业电台晨间秀与电视早间节目`, 'good', `Nova/Hit 晨间秀与 Today/Sunrise 早间节目连番露脸，通勤与家庭听众全盘覆盖：澳新实销 ×1.22、流媒体 ×1.12（3 周），热度 +9、澳新欢迎度 +3、公众口碑 +0.8。`, 'player', '☀️');
      return { message: `商业电台/早间节目生效：澳新实销 ×1.22、流媒体 ×1.12（3 周）、欢迎度 +3。`, outcome: '晨间节目' };
    }

    /* ---------- 全球对撞 ---------- */
    case 'global_head_to_head': {
      const opp = duelOpponentCandidates(s, rel.kind === 'single' ? 'single' : 'album', 1)[0];
      if (!opp) return { message: '', error: '当前没有可对撞的对手作品（需要竞争公司近期有同档期作品）' };
      // r100.5：对撞后对手声势 +10% 的上下限按单曲/专辑各自口径（单曲已 ×0.62 校准，上下限同比例缩放）
      const oppCal = opp.kind === 'single' ? RIVAL_SINGLE_STRENGTH_CAL : 1;
      opp.strength = clamp(opp.strength * 1.10, 0.26 * oppCal, 1.42 * oppCal);
      const oppArtist = rivalArtistName(s, opp.artistId);
      applySalesBoost(rel, { weeks: 2, mult: 1.20, label: '档期正面对撞·对撞预热' });
      for (const r of REGIONS) addRegionBoost(rel, r.id, '正面对撞·六市场话题外溢', 1.15, 2);
      rel.heat = clamp(rel.heat + 12, 0, 100);
      artist.buzz = clamp((artist.buzz ?? 25) + 10, 0, 100);
      const m: MarketMatchup = {
        id: `mu${s.seq++}`, releaseId: rel.id, playId: def.id, kind: rel.kind === 'single' ? 'single' : 'album', market: 'global',
        opponentRivalId: opp.id, opponentTitle: opp.title, opponentArtist: oppArtist, opponentLabel: rivalLabelOf(s, opp.labelId)?.name ?? '对手厂牌',
        opponentStrength: opp.strength, appliedAbsWeek: s.date.absWeek, status: 'pending',
      };
      st.matchups.push(m);
      if (rel.launched) resolveMatchup(s, m, rel);
      news(s, `⚔️ 档期正面对撞开战：${artist.name}${title} 硬碰 ${oppArtist}《${opp.title}》！`, 'good', `两大厂牌把发片日定在同一周，广告牌、电台与社交网络隔空互呛——媒体把这场对决做成全民话题：销量 boost ×1.20（2 周）+ 六大海外市场实销 ×1.15（2 周）、热度 +12，对手声势同步增强 10%。${rel.launched ? '本周榜单已结算对决结果。' : '将于作品发行当周按榜单结算，无论胜负都有对撞红利。'}`, 'player', '⚔️');
      return { message: `档期对撞启动！对手：${oppArtist}《${opp.title}》。销量 ×1.20 + 六海外市场 ×1.15（2 周）；${rel.launched ? '已按本周榜单结算。' : '发行当周结算结果。'}`, outcome: `对撞 ${oppArtist}《${opp.title}》` };
    }
    /* ---------- r41 追加 ---------- */
    case 'jp_kohaku': {
      addRegionBoost(rel, 'japan', 'NHK 红白歌会出场', 1.35, 4, 1.20);
      rel.heat = clamp(rel.heat + 14, 0, 100);
      artist.japanBaiqi = clamp(japanBaiqiOf(artist) + 8, 0, 100);
      artist.publicRep = clamp((artist.publicRep ?? 55) + 2, 0, 100);
      artist.fandomRep = clamp((artist.fandomRep ?? 55) + 1.5, 0, 100);
      addFans(artist, 1.025, 0.02, 0.002);
      news(s, `🎍 ${artist.name} 获邀登上 NHK 红白歌会！`, 'good', `${title} 成为今年红白歌会的出场曲目：除夕夜全国直播让日本年初实体与流媒体一起升温（日本实销 ×1.35、流媒体 ×1.20，4 周），热度 +14、卖气 +8、公众口碑 +2、粉圈口碑 +1.5、粉丝 +2.5%。`, 'player', '🎍');
      return { message: `红白歌会出场生效：日本实销 ×1.35、流媒体 ×1.20（4 周），热度 +14、卖气 +8、口碑与粉丝上升。`, outcome: '红白歌会出场' };
    }
    case 'uk_album_depth': {
      addRegionBoost(rel, 'uk', '英国专辑深度战', 1.28, 4, 1.18);
      applySalesBoost(rel, { weeks: 2, mult: 1.08, label: '专辑深度战' });
      rel.heat = clamp(rel.heat + 8, 0, 100);
      artist.fandomRep = clamp((artist.fandomRep ?? 55) + 1, 0, 100);
      news(s, `🇬🇧 ${artist.name}${title} 英国专辑深度战：3 首以上曲目同步打单`, 'good', `针对英国专辑榜“前 2 首热单被中立化”的规则，团队把专辑里 3 首以上曲目同步送进电台、流媒体歌单与单曲宣传，用整体深度而非一首热单撑榜：英国实销 ×1.28、流媒体 ×1.18（4 周），专辑销量 boost ×1.08（2 周）、热度 +8、粉圈口碑 +1。`, 'player', '📀');
      return { message: `英国专辑深度战生效：英国实销 ×1.28、流媒体 ×1.18（4 周），专辑 boost ×1.08、热度 +8。`, outcome: '专辑深度战' };
    }
    case 'us_festival_headline': {
      applyStreamBoost(rel, { weeks: 3, mult: 1.28, heatBoost: 2, label: '美国音乐节压轴' });
      applySalesBoost(rel, { weeks: 3, mult: 1.15, label: '美国音乐节压轴' });
      rel.heat = clamp(rel.heat + 14, 0, 100);
      artist.buzz = clamp((artist.buzz ?? 25) + 10, 0, 100);
      addFans(artist, 1.03, 0.02, 0.002);
      for (const rid of ['uk', 'europe', 'anz']) addRegionBoost(rel, rid, '美国音乐节压轴·海外转播', 1.06, 3, 1.12);
      news(s, `🎡 ${artist.name} 压轴美国音乐节（Coachella / Lollapalooza / Bonnaroo 级）`, 'good', `${title} 的主舞台压轴演出在直播与短视频平台刷屏：全球流媒体 ×1.28、销量 boost ×1.15（3 周），热度 +14、话题 +10、粉丝 +3%、死忠 +2%；英国/欧洲/澳新转播再添 3 周外溢加成。`, 'player', '🎡');
      return { message: `美国音乐节压轴生效：全球流媒体 ×1.28、销量 ×1.15（3 周），热度 +14、话题 +10，海外转播加成 3 周。`, outcome: '美国音乐节压轴' };
    }
    case 'us_d2c_exclusive': {
      rel.webStore = true; rel.signedEdition = true; rel.limitedEdition = true;
      applySalesBoost(rel, { weeks: 2, mult: 1.20, label: '官网 D2C 独家预售' });
      artist.fandomRep = clamp((artist.fandomRep ?? 55) + 2, 0, 100);
      addFans(artist, 1.01, 0.05, 0.001);
      rel.heat = clamp(rel.heat + 6, 0, 100);
      news(s, `🛒 ${artist.name}${title} 官网 D2C 独家预售：签名版 + 限量编号版`, 'good', `官网直营 webStore、签名版 signedEdition、限量编号 limitedEdition 三项配置全部开启：销量 boost ×1.20（2 周）、粉圈口碑 +2、死忠 +5%、热度 +6。按 2025 Billboard 新规：D2C 数字专辑须兑换且最低 $7.99、同一专辑最多 4 个 D2C 独家数字版、首周中途不得加推；本作只做提前开放的实体签名/限量与官网预售，合规冲首周。`, 'player', '🛒');
      return { message: `官网 D2C 独家预售生效：销量 boost ×1.20（2 周）、粉圈口碑 +2、死忠 +5%，并开启官网直营/签名/限量三项配置。`, outcome: '官网 D2C 独家' };
    }
    case 'latam_portuguese_version': {
      addRegionBoost(rel, 'latam', '巴西葡语版', 1.28, 4, 1.25);
      bumpRegionPop(artist, 'latam', 2);
      rel.heat = clamp(rel.heat + 6, 0, 100);
      artist.fandomRep = clamp((artist.fandomRep ?? 55) + 1, 0, 100);
      news(s, `🇧🇷 ${artist.name}${title} 推出巴西葡语版`, 'good', `针对巴西市场重录葡萄牙语版、换上本地封面并主攻巴西电台/流媒体/电视：拉美实销 ×1.28、流媒体 ×1.25（4 周），拉美欢迎度 +2、热度 +6、粉圈口碑 +1。巴西不是西语市场——把拉美当成一个市场的厂牌会漏掉这里最大的流媒体盘之一。`, 'player', '🇧🇷');
      return { message: `巴西葡语版生效：拉美实销 ×1.28、流媒体 ×1.25（4 周），拉美欢迎度 +2。`, outcome: '巴西葡语版' };
    }
    case 'global_album_cut': {
      const project = s.projects.find((p) => p.id === rel.projectId);
      if (!project) return { message: '', error: '找不到专辑企划，无法追加单曲' };
      const unsingled = unsingledTracks(s, project);
      if (!unsingled.length) return { message: '', error: '没有可追加的未打单曲目' };
      const best = [...unsingled].sort((a, b) => (b.hook + b.quality) - (a.hook + a.quality))[0];
      // r100.1：不写死 wide——1999–2004 电台时代由 createSingleRelease 默认 airplay-only（withheld）
      const res = createSingleRelease(s, rng, project.id, best.id, { campaignAuto: true });
      if (!res.ok || !res.release) return { message: '', error: `追加单曲失败：${res.error ?? '未知原因'}` };
      const nr = res.release;
      nr.heat = Math.max(nr.heat, 20);
      applySalesBoost(nr, { weeks: 2, mult: 1.12, label: '专辑后追加单曲' });
      applyStreamBoost(nr, { weeks: 2, mult: 1.30, heatBoost: 0, label: '专辑后追加单曲' });
      rel.heat = clamp(rel.heat + 8, 0, 100);
      applySalesBoost(rel, { weeks: 3, mult: 1.10, label: '追加单曲反哺专辑' });
      artist.fandomRep = clamp((artist.fandomRep ?? 55) + 0.8, 0, 100);
      news(s, `🎯 ${artist.name} 从《${rel.title}》追加单曲《${nr.title}》`, 'good', `团队根据市场与歌迷反馈，从专辑未打单曲目中选出 hook/质量最高的《${nr.title}》追加发行单曲：新单曲待发行，自带热度 20、销量 boost ×1.12（2 周）、流媒体 ×1.30（2 周）；专辑《${rel.title}》热度 +8、销量 boost ×1.10（3 周）。Havana 式临阵换主打 / First Love 式歌迷呼声曲，都可以这样接棒。`, 'player', '🎯');
      return { message: `追加单曲《${nr.title}》已排入下周发行：热度 20、销量 ×1.12、流媒体 ×1.30（2 周）；专辑热度 +8、销量 ×1.10（3 周）。`, outcome: `追加单曲《${nr.title}》` };
    }
    case 'global_rsd_vinyl': {
      applySalesBoost(rel, { weeks: 2, mult: 1.12, label: 'Record Store Day 独立店彩胶' });
      for (const rid of ['uk', 'europe', 'anz']) addRegionBoost(rel, rid, 'Record Store Day 独立店彩胶', 1.12, 2, 1.08);
      artist.fandomRep = clamp((artist.fandomRep ?? 55) + 1.5, 0, 100);
      rel.heat = clamp(rel.heat + 6, 0, 100);
      news(s, `💽 ${artist.name}${title} 推出 Record Store Day 独立店彩胶限定`, 'good', `为独立唱片店日制作限量编号彩胶/7 寸（独立店独家 B 面与特殊包装），全球独立店同步发售：销量 boost ×1.12（2 周）、英国/欧洲/澳新实销 ×1.12（2 周）、粉圈口碑 +1.5、热度 +6。`, 'player', '💽');
      return { message: `Record Store Day 独立店彩胶生效：销量 ×1.12（2 周）、英国/欧洲/澳新实销 ×1.12（2 周）、粉圈口碑 +1.5。`, outcome: 'Record Store Day 彩胶' };
    }
    default:
      return { message: '该打法暂未实现（请反馈）' };
  }
}

/** 版本通胀（SPV 过低）检查：来自 ATRL 多版本讨论——同一作品第 2 种版本类打法，或同一艺人 26 周内第 3 种版本（含豪华/特别版）会引发争议 */
function variantBacklashCheck(s: GameState, rel: Release, artist: Artist, def: MarketPlayDef): { priorRelease: number; artistVariants: number; detail: string } | null {
  if (!VARIANT_PLAY_IDS.has(def.id)) return null;
  const st = ensureMarketPlays(s);
  const cutoff = s.date.absWeek - 26;
  let priorRelease = 0, priorArtist = 0;
  for (const h of st.history) {
    if (!VARIANT_PLAY_IDS.has(h.playId)) continue;
    if (h.releaseId === rel.id) priorRelease++;
    if (h.artistId === artist.id && h.absWeek >= cutoff) priorArtist++;
  }
  // 标准版 + 豪华/现场/纪念版在 SPV 讨论里也算 2 个版本：该艺人近 26 周内的已发行特别版本也计入版本数
  const recentEditions = s.releases.filter((r) => r.artistId === artist.id && !!r.editionType && r.launched && s.date.absWeek - r.releaseAbsWeek <= 26).length;
  const artistVariants = priorArtist + recentEditions;
  if (priorRelease >= 1) return { priorRelease, artistVariants: artistVariants + 1, detail: `同一作品叠加 ${priorRelease + 1} 种版本类打法` };
  if (artistVariants >= 2) return { priorRelease, artistVariants: artistVariants + 1, detail: `26 周内该艺人已推出 ${artistVariants + 1} 种版本（含特别版本）` };
  return null;
}

/** 玩家操作入口：启动一项市场打法 */
export function applyMarketPlay(d: GameState, releaseId: string, playId: string): MarketPlayResult {
  const def = MARKET_PLAY_MAP[playId];
  if (!def) return { ok: false, error: '找不到该市场打法' };
  const rel = d.releases.find((r) => r.id === releaseId);
  if (!rel) return { ok: false, error: '找不到作品' };
  const st = ensureMarketPlays(d);
  const status = marketPlayStatus(d, rel, def);
  if (!status.ok) return { ok: false, error: status.reason ?? '当前无法使用该打法' };
  const artist = findArtistById(d, rel.artistId)!;
  // 成本（可重复打法按次数递增）
  const cost = status.cost;
  const prevCooldown = def.cooldownWeeks ? st.cooldowns[def.id] : undefined;
  d.label.cash -= cost;
  d.label.totalCosts += cost;
  rel.totalCost += cost;
  const usedKey = def.repeatable ? `${rel.id}:${def.id}#${status.uses + 1}` : `${rel.id}:${def.id}`;
  st.used[usedKey] = { absWeek: d.date.absWeek };
  if (def.cooldownWeeks) st.cooldowns[def.id] = d.date.absWeek + def.cooldownWeeks;
  const rng = stateRng(d);
  const out = applyPlayEffect(d, rng, rel, artist, def);
  if (!out.ok) {
    // r52：打法未能生效（如没有对撞对手 / 无可追加曲目）时完整回滚预扣费用、used 与冷却，不写历史、不触发版本通胀反噬
    d.label.cash += cost;
    d.label.totalCosts -= cost;
    rel.totalCost -= cost;
    delete st.used[usedKey];
    if (def.cooldownWeeks) {
      if (prevCooldown === undefined) delete st.cooldowns[def.id];
      else st.cooldowns[def.id] = prevCooldown;
    }
    return { ok: false, error: out.error ?? '该市场打法当前未能生效' };
  }
  let summary = out.message || `${def.name} 已启动`;
  let outcome = out.outcome;
  // r41：版本通胀（SPV 过低）争议——在效果结算后追加口碑反噬与新闻
  const vb = variantBacklashCheck(d, rel, artist, def);
  if (vb) {
    artist.fandomRep = clamp((artist.fandomRep ?? 55) - 2, 0, 100);
    artist.publicRep = clamp((artist.publicRep ?? 55) - 1.5, 0, 100);
    news(d, `📊 版本通胀争议：${artist.name} 被批“SPV 过低”`, 'info', `${vb.detail}——数据党与歌迷开始用 Sales Per Variant（每版本销量 = 总销量 ÷ 版本数）审视实际需求，批评“靠堆版本冲榜”。粉圈口碑 -2、公众口碑 -1.5。`, 'player', '📊');
    summary += '（⚠️ 版本通胀 / SPV 过低争议：同一作品多版本或 26 周内版本过多，粉圈口碑 -2、公众口碑 -1.5）';
    outcome = `${outcome ?? def.name} · 版本通胀争议`;
  }
  st.used[usedKey].outcome = outcome;
  st.history.push({
    absWeek: d.date.absWeek, year: d.date.year, week: d.date.week, playId: def.id,
    releaseId: rel.id, title: rel.title, artistId: artist.id, artistName: artist.name,
    cost, summary, outcome, variantBacklash: !!vb,
  });
  if (st.history.length > 100) st.history.splice(0, st.history.length - 100);
  if (st.matchups.length > 36) st.matchups.splice(0, st.matchups.length - 36);
  return { ok: true, message: summary };
}

/** 每周收尾：结算待决对撞、对地区加成池倒计时并清理；由 sim.ts 在地区榜之后调用 */
export function processMarketPlays(s: GameState): void {
  const st = ensureMarketPlays(s);
  const absWeek = s.date.absWeek;
  // 1) 待决对撞：作品已发行且处于发行周（或已上线）时按最近一期周榜结算
  for (const m of st.matchups) {
    if (m.status !== 'pending') continue;
    const rel = s.releases.find((r) => r.id === m.releaseId);
    if (!rel) { m.status = 'resolved'; m.result = 'lost'; m.headline = '作品已不存在，对撞取消'; m.resolvedAbsWeek = absWeek; continue; }
    if (!rel.launched) continue;
    if (rel.releaseAbsWeek <= absWeek) resolveMatchup(s, m, rel);
  }
  // 2) 地区加成池倒计时
  for (const rel of s.releases) {
    if (!rel.regionBoosts) continue;
    for (const rid of Object.keys(rel.regionBoosts)) {
      const arr = rel.regionBoosts[rid];
      if (!arr || !arr.length) { delete rel.regionBoosts[rid]; continue; }
      for (const b of arr) b.weeksLeft -= 1;
      const alive = arr.filter((b) => b.weeksLeft > 0);
      if (alive.length) rel.regionBoosts[rid] = alive; else delete rel.regionBoosts[rid];
    }
    if (Object.keys(rel.regionBoosts).length === 0) delete rel.regionBoosts;
  }
  // 3) 记录容量
  if (st.matchups.length > 36) st.matchups.splice(0, st.matchups.length - 36);
  if (st.history.length > 100) st.history.splice(0, st.history.length - 100);
}

/** 界面用：最近对撞 / 历史摘要 */
export function recentMatchups(s: GameState, n = 6): MarketMatchup[] {
  const st = ensureMarketPlays(s);
  return st.matchups.slice(-n).reverse();
}
