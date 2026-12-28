/* 对手世界（r46 重构 / r47 自查加固 / r53 全面加强 / r62 常卖盘与商业手段、盘外招）：
 * 每局从 76 家种子库随机抽取梯队化竞争公司；AI 按档位决定阵容、发片频率与打榜强度；玩家统治力越高，对手越会进入军备竞赛并由巨无霸发动王牌狙击；
 * r62：对手作品可成为「常卖盘」（legs 长尾 + 长尾衰减），并会使用打折 / 豪华再版 / 混音联动 / 短视频挑战 / 电台公关 / 捆绑等手段续命，
 * 还会对玩家使盘外招（黑通稿抹黑、电台抢档、捆绑 / 流媒狙击）；初创/中等地区公司低概率触发「天降紫微星」；玩家把对手全部并购后不再生成新作。 */
import { CoverArt, GameState, GenreId, Release, RivalArtist, RivalLabel, RivalRelease, RivalUpcoming, SalesPlan, WeekArchive } from './types';
import { getUSArchivedYear } from './chartarchive';
import { encodeUSArchive } from './archivecodec';
import { DIFFICULTY_DEFS } from './content';
import { Rng, clamp, evalCurve, makeRng, round } from './rng';
import { GENRES, GENRE_MAP, availableGenres, defaultSelectableGenre, genreAffinity, genreAvailable, genreFamilyOf, genreFit, selectableChildrenOf } from './genres';
import { artistAgingAnnualRate } from './artists';
import { refPointScale, refsFor, genreFitLabel } from './eras';
import { holidaySeasonStrengthFor } from './season';
import { randomCover, randomLook } from './avatar';
import { genAlbumTitle, genArtistName, genPersonName, genSongTitle } from './names';
import { genreRepetitionFatigue, news, releaseDateInfo } from './releases';
import { singleCurveAt, nextMomentumAdj } from './singlecurve';

export type RivalCompanyTier = 0 | 1 | 2 | 3; // 0 初创公司 / 1 中等地区公司 / 2 大型公司 / 3 巨无霸公司

export const RIVAL_COMPANY_TIER_ORDER: RivalCompanyTier[] = [3, 2, 1, 0];
export const RIVAL_COMPANY_TIER_LABEL: Record<RivalCompanyTier, string> = {
  3: '巨无霸公司', 2: '大型公司', 1: '中等地区公司', 0: '初创公司',
};
export const RIVAL_COMPANY_TIER_SHORT: Record<RivalCompanyTier, string> = {
  3: '巨无霸', 2: '大型', 1: '中等地区', 0: '初创',
};
export const RIVAL_COMPANY_TIER_ICON: Record<RivalCompanyTier, string> = {
  3: '👑', 2: '🏢', 1: '🏙️', 0: '🌱',
};
export const RIVAL_COMPANY_TIER_TARGET: Record<RivalCompanyTier, number> = { 3: 5, 2: 10, 1: 20, 0: 30 };
/** r46：每局随机公司数量区间（以 5 / 10 / 20 / 30 为中心；合计约 56–74 家，平均 65 家） */
export const RIVAL_COMPANY_TIER_RANGE: Record<RivalCompanyTier, [number, number]> = { 3: [4, 6], 2: [8, 12], 1: [17, 23], 0: [27, 33] };
export const RIVAL_COMPANY_TIER_BASE_PRESTIGE: Record<RivalCompanyTier, number> = { 3: 91, 2: 77, 1: 53, 0: 26 };
export const RIVAL_COMPANY_WORLD_VERSION = 2;
export const RIVAL_DOMINANCE_MAX_BOOST = 0.95; // r62：玩家统治力拉满时对手整体竞争力最多 +95%（r53 为 +85%，配合按玩家榜首分数定标的巨头狙击与商业手段）

interface RivalLabelSeed {
  id: string; name: string; short: string; color: string; bio: string;
  genres: GenreId[]; prestige: number;
  tier: RivalCompanyTier; region: string;
}

export const LABEL_SEEDS: RivalLabelSeed[] = [
  /* ---------------- 👑 巨无霸公司（5 家）：全球发行机器、顶级巨星与海量宣发预算 ---------------- */
  { id: 'monarch', name: '君主集团 Monarch Group', short: '君主集团', color: '#4d5b8a', tier: 3, region: '洛杉矶 · 全球', prestige: 96, genres: ['pop', 'latin', 'edm', 'hiphop', 'rock', 'reggaeton'], bio: '横跨影视、流媒体与多厂牌的全球娱乐巨头，什么火做什么，国际电台与榜单机器。' },
  { id: 'crown', name: '皇冠唱片 Crown Records', short: '皇冠唱片', color: '#c9a23a', tier: 3, region: '纽约 · 全球', prestige: 94, genres: ['pop', 'rnb', 'soul', 'synthpop', 'jazz'], bio: '纽约老牌主流大厂，手握一堆流行与成人抒情巨星，财大气粗，格莱美公关机器。' },
  { id: 'starlight', name: '星光娱乐 Starlight Entertainment', short: '星光娱乐', color: '#d6538f', tier: 3, region: '纽约/首尔 · 全球', prestige: 92, genres: ['pop', 'disco', 'synthpop', 'edm', 'rnb', 'kpop'], bio: '青少年偶像与舞曲制造机，电视、电台与短视频资源无人能敌。' },
  { id: 'orbit', name: '轨道唱片 Orbit Records', short: '轨道唱片', color: '#2f8f7a', tier: 3, region: '亚特兰大/底特律 · 全球', prestige: 90, genres: ['hiphop', 'rnb', 'funk', 'soul', 'trap'], bio: '从底特律与芝加哥地下走出的嘻哈/R&B 帝国，流媒体时代最大赢家之一。' },
  { id: 'bluebird', name: '蓝鸟音乐 Bluebird Music', short: '蓝鸟音乐', color: '#3b6fb0', tier: 3, region: '纳什维尔 · 全球', prestige: 89, genres: ['country', 'folk', 'rock', 'americana', 'rockabilly'], bio: '纳什维尔乡村巨头，也做民谣与创作歌手，美国电台与卖场基本盘稳如磐石。' },
  { id: 'zenith', name: '天顶娱乐 Zenith Entertainment', short: '天顶娱乐', color: '#8c5a3a', tier: 3, region: '伦敦/洛杉矶 · 全球', prestige: 88, genres: ['pop', 'hiphop', 'rnb', 'latin', 'edm', 'rock'], bio: '跨大西洋的全球综合娱乐巨头，靠流媒体数据与全球巡演帝国起家，专抢各国顶流。' },

  /* ---------------- 🏢 大型公司（12 家）：全国一线大厂，偶尔掀翻巨无霸 ---------------- */
  { id: 'vanguard', name: '先锋之声 Vanguard Sound', short: '先锋之声', color: '#7a4a9e', tier: 2, region: '洛杉矶', prestige: 82, genres: ['rock', 'metal', 'punk', 'grunge', 'altrock', 'synthpop'], bio: '洛杉矶摇滚与另类音乐圣地，乐评人的宠儿，巡演与电台双强。' },
  { id: 'ember', name: '余烬唱片 Ember Records', short: '余烬唱片', color: '#b5562e', tier: 2, region: '波特兰/西雅图', prestige: 80, genres: ['indie', 'altrock', 'emo', 'grunge', 'folk'], bio: '独立与另类摇滚重镇，擅长把地下乐队捧成体育场巨星。' },
  { id: 'horizon', name: '地平线娱乐 Horizon Entertainment', short: '地平线娱乐', color: '#c08a2e', tier: 2, region: '亚特兰大', prestige: 80, genres: ['hiphop', 'trap', 'rnb', 'reggae'], bio: '嘻哈与节奏蓝调新贵，流媒体与短视频嗅觉极快。' },
  { id: 'meridian', name: '子午线音乐 Meridian Music', short: '子午线音乐', color: '#4a7a8c', tier: 2, region: '纽约/伦敦', prestige: 79, genres: ['pop', 'rnb', 'soul', 'smoothjazz', 'jazz'], bio: '跨大西洋的成人流行与灵魂乐厂牌，格莱美与深夜秀常客。' },
  { id: 'velvet', name: '丝绒铁锤 Velvet Hammer', short: '丝绒铁锤', color: '#8a3b2e', tier: 2, region: '西雅图', prestige: 78, genres: ['metal', 'rock', 'punk', 'grunge'], bio: '硬摇滚与重金属的铁血厂牌，巡演票房惊人。' },
  { id: 'redwood', name: '红杉音乐 Redwood Records', short: '红杉音乐', color: '#7a5a2a', tier: 2, region: '纳什维尔/丹佛', prestige: 77, genres: ['country', 'folk', 'americana', 'bluegrass', 'rockabilly'], bio: '乡村与 Americana 实力派，靠长线磨榜和巡演卖场立足。' },
  { id: 'tidalwave', name: '潮汐音乐 Tidal Wave', short: '潮汐音乐', color: '#d6832c', tier: 2, region: '迈阿密', prestige: 76, genres: ['latin', 'reggae', 'reggaeton', 'disco', 'funk', 'edm'], bio: '迈阿密起家的拉丁、雷鬼与舞曲专家，拉美与英语市场通吃。' },
  { id: 'neon', name: '霓虹唱片 Neon Records', short: '霓虹唱片', color: '#d43b8a', tier: 2, region: '迈阿密/洛杉矶', prestige: 74, genres: ['edm', 'house', 'disco', 'synthpop', 'citypop'], bio: '夜店与电音节拍制造者，舞曲电台与短视频热单的专业户。' },
  { id: 'aurora', name: '极光音乐 Aurora Music', short: '极光音乐', color: '#5a8ac0', tier: 2, region: '东京/首尔/洛杉矶', prestige: 73, genres: ['pop', 'kpop', 'jpop', 'citypop', 'synthpop'], bio: '泛亚流行娱乐公司，偶像团体与城市流行矩阵横跨东亚与欧美。' },
  { id: 'granite', name: '花岗岩唱片 Granite Records', short: '花岗岩唱片', color: '#6b6b6b', tier: 2, region: '芝加哥', prestige: 73, genres: ['rock', 'metal', 'blues', 'grunge', 'punk'], bio: '芝加哥老牌硬摇滚与蓝调厂牌，现场演出与经典摇滚电台的常青树。' },
  { id: 'silverline', name: '银线唱片 Silverline Records', short: '银线唱片', color: '#7b8fa3', tier: 2, region: '纽约/纳什维尔', prestige: 75, genres: ['pop', 'rock', 'rnb', 'country'], bio: '横跨东西两岸的成人流行与乡村跨界大厂，拥有成熟的电台与卖场发行管线。' },
  { id: 'polaris', name: '北极星音乐 Polaris Music', short: '北极星音乐', color: '#3a6f9c', tier: 2, region: '伦敦/纽约', prestige: 72, genres: ['indie', 'altrock', 'synthpop', 'emo', 'citypop'], bio: '面向全球独立与另类青年的品味制造机，擅长把地下乐队推向体育场。' },

  /* ---------------- 🏙️ 中等地区公司（24 家）：盘踞一方市场与垂类曲风，偶有黑马冲进前列 ---------------- */
  { id: 'empire_beat', name: '帝国节拍 Empire Beat', short: '帝国节拍', color: '#8c3b3b', tier: 1, region: '纽约 · 东北', prestige: 62, genres: ['hiphop', 'trap', 'rnb'], bio: '纽约街头说唱与 R&B 的中坚力量，东海岸电台与俱乐部根基深厚。' },
  { id: 'lone_star', name: '孤星唱片 Lone Star Records', short: '孤星唱片', color: '#b5652c', tier: 1, region: '达拉斯/奥斯汀 · 德州', prestige: 61, genres: ['country', 'americana', 'rockabilly', 'folk'], bio: '德州乡村与红土摇滚代表，酒吧巡演与乡村电台网络四通八达。' },
  { id: 'delta_soul', name: '三角洲灵魂 Delta Soul Records', short: '三角洲灵魂', color: '#8a5a2b', tier: 1, region: '孟菲斯 · 美国南部', prestige: 58, genres: ['soul', 'gospel', 'rnb', 'blues'], bio: '孟菲斯灵魂乐与福音老字号，录音室乐手与教会合唱资源一流。' },
  { id: 'sunshine', name: '阳光唱片 Sunshine Records', short: '阳光唱片', color: '#d98a2b', tier: 1, region: '洛杉矶 · 西海岸', prestige: 57, genres: ['latin', 'reggaeton', 'reggae', 'pop'], bio: '洛杉矶西语流行与夏日雷鬼专家，拉美电台与西语电视网常客。' },
  { id: 'bayou', name: '沼泽之声 Bayou Sound', short: '沼泽之声', color: '#3f6b4a', tier: 1, region: '新奥尔良 · 美国南部', prestige: 56, genres: ['funk', 'soul', 'blues', 'jazz', 'reggae'], bio: '新奥尔良放克、铜管与沼泽布鲁斯的根据地，现场即兴气息浓厚。' },
  { id: 'motor_city', name: '汽车城节奏 Motor City Groove', short: '汽车城节奏', color: '#375a8c', tier: 1, region: '底特律 · 五大湖', prestige: 55, genres: ['rnb', 'funk', 'soul', 'hiphop'], bio: '底特律节奏蓝调与放克传人，中西部城市电台与舞厅的常驻厂牌。' },
  { id: 'gulf_coast', name: '墨西哥湾音乐 Gulf Coast Música', short: '墨西哥湾音乐', color: '#c06a3b', tier: 1, region: '休斯敦/圣安东尼奥 · 南部', prestige: 55, genres: ['latin', 'reggaeton', 'reggae', 'americana'], bio: '德州—墨西哥边境的拉丁与 Regional Mexican 劲旅，西南电台霸主。' },
  { id: 'lakeshore', name: '湖岸音乐 Lakeshore Music', short: '湖岸音乐', color: '#2f6f7a', tier: 1, region: '芝加哥 · 中西部', prestige: 54, genres: ['house', 'edm', 'pop', 'disco'], bio: '芝加哥浩室与电台流行厂牌，俱乐部 DJ 网络与混音文化发源地之一。' },
  { id: 'philly_groove', name: '费城灵魂 Philly Groove', short: '费城灵魂', color: '#8c5a8c', tier: 1, region: '费城 · 东北', prestige: 54, genres: ['soul', 'funk', 'disco', 'swing'], bio: '费城灵魂乐与华丽编曲传统守护者，成人 R&B 电台的稳定供应商。' },
  { id: 'northwest', name: '西北独立 Northwest Indie', short: '西北独立', color: '#4c6b57', tier: 1, region: '西雅图/波特兰 · 西北', prestige: 53, genres: ['indie', 'altrock', 'grunge', 'emo'], bio: '西雅图与波特兰独立摇滚中坚，大学电台与乐评圈影响力惊人。' },
  { id: 'praise', name: '赞美之声 Praise Records', short: '赞美之声', color: '#b58c3b', tier: 1, region: '亚特兰大 · 东南', prestige: 53, genres: ['gospel', 'soul', 'rnb', 'pop'], bio: '福音与灵歌大厂，教会合唱团与南方基督教电台的忠实盟友。' },
  { id: 'pacific', name: '太平洋唱片 Pacific Records', short: '太平洋唱片', color: '#3b6f8c', tier: 1, region: '旧金山 · 西海岸', prestige: 52, genres: ['rock', 'folk', 'indie', 'jazz'], bio: '旧金山民谣摇滚与迷幻遗产继承者，湾区电台与音乐节常客。' },
  { id: 'coral', name: '珊瑚唱片 Coral Discos', short: '珊瑚唱片', color: '#d47a7a', tier: 1, region: '迈阿密 · 拉丁', prestige: 52, genres: ['latin', 'reggaeton', 'reggae', 'disco'], bio: '迈阿密拉丁舞曲与热带流行厂牌，佛罗里达与加勒比市场根基深厚。' },
  { id: 'heartland', name: '中心地带唱片 Heartland Records', short: '中心地带唱片', color: '#946b3b', tier: 1, region: '堪萨斯城 · 中西部', prestige: 51, genres: ['country', 'rock', 'gospel', 'pop'], bio: '中部乡村与家庭友好流行老厂，卖场铺货与乡村电台网络稳固。' },
  { id: 'appalachia', name: '阿巴拉契亚之声 Appalachian Folk', short: '阿巴拉契亚之声', color: '#7a5b3a', tier: 1, region: '纳什维尔/山区 · 南部', prestige: 50, genres: ['bluegrass', 'folk', 'country', 'gospel'], bio: '蓝草、民谣与山区福音的守门人，原声乐器与和声传统纯正。' },
  { id: 'desert_rock', name: '沙漠摇滚 Desert Rock Records', short: '沙漠摇滚', color: '#a85a3b', tier: 1, region: '菲尼克斯 · 西南', prestige: 50, genres: ['rock', 'metal', 'blues', 'altrock'], bio: '西南沙漠摇滚与重型布鲁斯厂牌，公路电台与硬核摇滚节常客。' },
  { id: 'boston_sound', name: '波士顿之声 Boston Sound', short: '波士顿之声', color: '#4a5f8c', tier: 1, region: '波士顿 · 东北', prestige: 49, genres: ['indie', 'altrock', 'folk', 'emo'], bio: '波士顿学院电台与独立民谣圈的代表，文艺青年与乐评人偏爱。' },
  { id: 'rocky_mtn', name: '落基山音乐 Rocky Mountain Records', short: '落基山音乐', color: '#6b7a4a', tier: 1, region: '丹佛 · 山地', prestige: 48, genres: ['americana', 'country', 'folk', 'indie'], bio: '山地 Americana 与创作歌手厂牌，户外音乐节与滑雪小镇巡演发达。' },
  { id: 'midwest_indie', name: '中西部独立 Midwest Indie', short: '中西部独立', color: '#5a6b7a', tier: 1, region: '明尼阿波利斯 · 中西部', prestige: 47, genres: ['altrock', 'punk', 'indie', 'emo'], bio: '明尼阿波利斯朋克与另类独立厂牌，DIY 车库文化底蕴深厚。' },
  { id: 'harbor', name: '港湾唱片 Harbor Records', short: '港湾唱片', color: '#3b7a6f', tier: 1, region: '波特兰 · 西北', prestige: 45, genres: ['indie', 'citypop', 'synthpop', 'folk'], bio: '波特兰港口城市气质的小而美厂牌，独立流行与合成器复古风见长。' },
  { id: 'steel_city', name: '钢城唱片 Steel City Records', short: '钢城唱片', color: '#7a6b5a', tier: 1, region: '匹兹堡 · 五大湖', prestige: 46, genres: ['rock', 'metal', 'punk', 'grunge'], bio: '匹兹堡钢铁厂区走出的蓝领硬摇滚厂牌，重吉他现场与中西部电台铁杆基本盘。' },
  { id: 'bay_area', name: '湾区之声 Bay Area Sound', short: '湾区之声', color: '#3b6a5a', tier: 1, region: '旧金山/奥克兰 · 西海岸', prestige: 50, genres: ['hiphop', 'rnb', 'house', 'trap'], bio: '旧金山湾区说唱与电子节拍的中坚厂牌，独立气质与街头声望兼具。' },
  { id: 'lowcountry', name: '低地之声 Lowcountry Records', short: '低地之声', color: '#8a6a4a', tier: 1, region: '查尔斯顿/萨凡纳 · 东南', prestige: 47, genres: ['country', 'soul', 'gospel', 'rockabilly'], bio: '南卡罗来纳与佐治亚海岸的低地之声，南方灵魂、乡村与福音音乐的老派传承者。' },
  { id: 'prairie', name: '草原唱片 Prairie Records', short: '草原唱片', color: '#a0854a', tier: 1, region: '奥马哈/堪萨斯 · 中部', prestige: 46, genres: ['country', 'americana', 'folk', 'rock'], bio: '大平原上的家庭式乡村与 Americana 厂牌，歌手创作营与乡村集市巡演扎根很深。' },

  /* ---------------- 🌱 初创公司（34 家）：预算有限但偶尔凭一首爆款改写行业格局 ---------------- */
  { id: 'glow', name: '微光音乐 Glow Music', short: '微光音乐', color: '#e0b05a', tier: 0, region: '首尔 · 偶像', prestige: 34, genres: ['kpop', 'edm', 'house'], bio: '首尔新锐偶像与舞曲工作室，靠短视频编舞与大厂牌抢热搜。' },
  { id: 'midnight', name: '午夜唱片 Midnight Records', short: '午夜唱片', color: '#4a4a7a', tier: 0, region: '亚特兰大 · 夜店', prestige: 33, genres: ['hiphop', 'trap', 'rnb'], bio: '亚特兰大地下说唱与夜店厂牌，新人多、出歌快、爆红也快。' },
  { id: 'prism', name: '棱镜唱片 Prism Records', short: '棱镜唱片', color: '#8a9ad4', tier: 0, region: '首尔 · 偶像', prestige: 31, genres: ['kpop', 'jpop', 'pop'], bio: '首尔偶像企划公司，练习生体系与粉丝社群运营灵活。' },
  { id: 'bassline', name: '低音线 Bassline Records', short: '低音线', color: '#5a6ab0', tier: 0, region: '伦敦/芝加哥 · 浩室', prestige: 30, genres: ['house', 'edm', 'disco'], bio: '芝加哥与伦敦地下浩室小厂，DJ 混音与舞池口碑发酵见长。' },
  { id: 'cloud9', name: '九号云唱片 Cloud Nine Records', short: '九号云', color: '#8ab5d9', tier: 0, region: '互联网 · 流行', prestige: 30, genres: ['pop', 'rnb', 'synthpop'], bio: '互联网起家的卧室流行厂牌，靠歌单算法与社媒热梗迅速成长。' },
  { id: 'jazzcat', name: '爵士猫俱乐部 Jazz Cat Club', short: '爵士猫', color: '#6a6a8a', tier: 0, region: '纽约 · 爵士', prestige: 29, genres: ['jazz', 'smoothjazz', 'swing'], bio: '纽约地下室爵士俱乐部自营厂牌，小厂但乐手水准极高。' },
  { id: 'stardust', name: '星尘音乐 Stardust Music', short: '星尘音乐', color: '#b08ad0', tier: 0, region: '洛杉矶 · 电子', prestige: 28, genres: ['edm', 'synthpop', 'house'], bio: '洛杉矶电子音乐新生代，合成器音色与视觉美学前卫。' },
  { id: 'rosewater', name: '玫瑰水音乐 Rosewater Music', short: '玫瑰水', color: '#e08a8a', tier: 0, region: '洛杉矶 · 流行', prestige: 28, genres: ['pop', 'rnb', 'synthpop'], bio: '洛杉矶独立流行小厂，擅长把网络歌手包装成 Z 世代新星。' },
  { id: 'sunburst', name: '日出唱片 Sunburst Records', short: '日出唱片', color: '#d98a3a', tier: 0, region: '迈阿密 · 拉丁', prestige: 27, genres: ['latin', 'reggae', 'reggaeton'], bio: '迈阿密西语新厂，靠短视频舞蹈挑战与夏日单曲突围。' },
  { id: 'honey', name: '蜂蜜唱片 Honey Records', short: '蜂蜜唱片', color: '#d4a03a', tier: 0, region: '纳什维尔 · 流行乡村', prestige: 27, genres: ['country', 'pop', 'folk'], bio: '纳什维尔年轻创作歌手扎堆的小厂，旋律甜、故事感强。' },
  { id: 'bedroom', name: '卧室流行社 Bedroom Pop Club', short: '卧室流行社', color: '#e08a9a', tier: 0, region: '互联网 · 独立', prestige: 26, genres: ['indie', 'synthpop', 'pop'], bio: '一人卧室录音计划集合体，低预算、高辨识度、产出极快。' },
  { id: 'paperplane', name: '纸飞机唱片 Paper Plane Records', short: '纸飞机', color: '#8ab0c8', tier: 0, region: '波特兰 · 独立流行', prestige: 26, genres: ['indie', 'pop', 'folk'], bio: '波特兰独立流行小厂，手绘封面与治愈系旋律是招牌。' },
  { id: 'soulfood', name: '灵魂食堂 Soul Food Records', short: '灵魂食堂', color: '#a86a4a', tier: 0, region: '孟菲斯 · 灵魂', prestige: 26, genres: ['soul', 'funk', 'gospel'], bio: '孟菲斯家庭式灵魂乐小厂，现场录音与真乐器质感浓厚。' },
  { id: 'vhs', name: 'VHS 梦境 VHS Dreams', short: 'VHS 梦境', color: '#d46a9c', tier: 0, region: '洛杉矶 · 复古', prestige: 25, genres: ['synthpop', 'citypop', 'disco'], bio: '沉迷 80 年代录像带美学的合成器复古厂牌，流媒体算法宠儿。' },
  { id: 'rhythm', name: '节奏实验室 Rhythm Lab', short: '节奏实验室', color: '#c06a6a', tier: 0, region: '新奥尔良 · 放克', prestige: 25, genres: ['funk', 'soul', 'jazz'], bio: '新奥尔良放克实验室，铜管采样与律动混音在 TikTok 意外走红。' },
  { id: 'sunset', name: '日落大道音乐 Sunset Strip Music', short: '日落大道', color: '#d47a4a', tier: 0, region: '洛杉矶 · 摇滚', prestige: 25, genres: ['rock', 'punk', 'altrock'], bio: '洛杉矶日落大道车库摇滚新厂，俱乐部演出与地下电台积累口碑。' },
  { id: 'lofi', name: '低保真公社 Lofi Collective', short: '低保真公社', color: '#9a8cb8', tier: 0, region: '互联网 · 学习电台', prestige: 24, genres: ['indie', 'jazz', 'smoothjazz'], bio: '面向学习与通勤歌单的低保真节拍公社，节奏舒缓、更新频繁。' },
  { id: 'garage_days', name: '车库时光 Garage Days', short: '车库时光', color: '#7a8a6a', tier: 0, region: '奥斯汀 · 车库', prestige: 24, genres: ['rock', 'blues', 'rockabilly'], bio: '奥斯汀车库蓝调与复古摇滚二人组聚集地，现场生猛。' },
  { id: 'coldwave', name: '冷波唱片 Coldwave Records', short: '冷波唱片', color: '#5a8ab0', tier: 0, region: '明尼阿波利斯 · 合成器', prestige: 24, genres: ['synthpop', 'citypop', 'edm'], bio: '寒冷北地的合成器浪潮小厂，冷峻贝斯线与霓虹氛围自成一派。' },
  { id: 'cloud9b', name: '云端唱片 Cloudline Records', short: '云端唱片', color: '#7aa8c8', tier: 0, region: '西雅图 · 独立', prestige: 23, genres: ['indie', 'folk', 'pop'], bio: '西雅图独立民谣与梦幻流行小厂，靠大学电台与巡演慢慢长大。' },
  { id: 'wolfpack', name: '狼群音乐 Wolfpack Music', short: '狼群音乐', color: '#7a5a6a', tier: 0, region: '芝加哥 · 嘻哈', prestige: 23, genres: ['hiphop', 'trap', 'punk'], bio: '芝加哥地下说唱团体自营厂牌，狼群式集体创作产量惊人。' },
  { id: 'tape_deck', name: '磁带机唱片 Tape Deck Records', short: '磁带机唱片', color: '#d9a066', tier: 0, region: '底特律 · 车库', prestige: 22, genres: ['rock', 'punk', 'indie'], bio: '底特律车库摇滚小厂，实体磁带与 DIY 巡演是他们的浪漫。' },
  { id: 'static', name: '静电唱片 Static Records', short: '静电唱片', color: '#6a8a9a', tier: 0, region: '芝加哥 · 朋克', prestige: 22, genres: ['punk', 'emo', 'altrock'], bio: '芝加哥朋克与情绪摇滚小厂，三分钟快歌与地下现场文化。' },
  { id: 'echo', name: '回声唱片 Echo Records', short: '回声唱片', color: '#6a9a8a', tier: 0, region: '旧金山 · 另类', prestige: 22, genres: ['altrock', 'indie', 'emo'], bio: '旧金山另类摇滚小厂，空间感吉他与自赏氛围是标签。' },
  { id: 'rocksteady', name: '稳拍唱片 Rocksteady Records', short: '稳拍唱片', color: '#8a6a3a', tier: 0, region: '新奥尔良 · 雷鬼', prestige: 22, genres: ['reggae', 'latin', 'soul'], bio: '新奥尔良与加勒比海之间的雷鬼小厂，反拍律动与阳光气息。' },
  { id: 'bassment', name: '地下低音 Bassment Records', short: '地下低音', color: '#4a5a6a', tier: 0, region: '底特律 · 电子', prestige: 22, genres: ['house', 'edm', 'trap'], bio: '底特律地下室电子音乐厂牌，Techno 与 Bass 圈子的秘密基地。' },
  { id: 'banjo', name: '班卓小屋 Banjo Shack', short: '班卓小屋', color: '#8c7a3b', tier: 0, region: '纳什维尔 · 蓝草', prestige: 20, genres: ['bluegrass', 'folk', 'country'], bio: '纳什维尔蓝草与老式乡村小屋厂牌，家庭录音与音乐节市集起家。' },
  { id: 'basement', name: '地下室摇滚 Basement Rock Club', short: '地下室摇滚', color: '#7a6a5a', tier: 0, region: '西雅图 · 车库', prestige: 20, genres: ['grunge', 'punk', 'altrock'], bio: '西雅图车库垃圾摇滚小厂，失真吉他、法兰绒与地下室现场。' },
  { id: 'cassette', name: '卡带小厂 Cassette Tapes', short: '卡带小厂', color: '#c98a4a', tier: 0, region: '纳什维尔 · 独立', prestige: 19, genres: ['folk', 'country', 'americana'], bio: '纳什维尔独立民谣夫妻店，限量卡带与手工歌词本是特色。' },
  { id: 'campfire', name: '篝火音乐 Campfire Tunes', short: '篝火音乐', color: '#b5753a', tier: 0, region: '丹佛 · 民谣', prestige: 18, genres: ['folk', 'americana', 'country'], bio: '丹佛山地露营民谣小厂，靠国家公园巡演与口耳相传活着。' },
  { id: 'latenight', name: '深夜卧室 Late Night Bedroom', short: '深夜卧室', color: '#5a5a8c', tier: 0, region: '互联网 · 独立', prestige: 23, genres: ['indie', 'rnb', 'soul'], bio: '午夜失眠时写歌的卧室音乐人联盟，低保真氛围与私密歌词在流媒体深夜歌单走红。' },
  { id: 'pixel', name: '像素唱片 Pixel Records', short: '像素唱片', color: '#4a9a8a', tier: 0, region: '互联网 · 电子', prestige: 22, genres: ['synthpop', 'edm', 'house', 'citypop'], bio: '由游戏主播与芯片音乐玩家组成的像素风电子小厂，复古 8-bit 音色与直播社群是招牌。' },
  { id: 'mosh', name: '摩什地下 Mosh Pit Records', short: '摩什地下', color: '#8c4a4a', tier: 0, region: '费城 · 朋克', prestige: 21, genres: ['punk', 'metal', 'rock'], bio: '费城地下室硬核朋克与金属小厂，靠现场拼盘巡演与 DIY 磁带培养死忠。' },
  { id: 'golden', name: '金箔唱片 Golden Foil Records', short: '金箔唱片', color: '#c9a04a', tier: 0, region: '洛杉矶 · 流行', prestige: 24, genres: ['pop', 'disco', 'house', 'rnb'], bio: '洛杉矶新潮流行与舞曲小厂，擅长把复古迪斯科与 House 采样做成分手快乐神曲。' },
];

const SEED_BY_ID: Record<string, RivalLabelSeed> = Object.fromEntries(LABEL_SEEDS.map((s) => [s.id, s]));

/** 公司档位（兼容旧存档：没有 tier 字段时按种子或现有声望推断） */
export function rivalLabelTier(label: Pick<RivalLabel, 'id' | 'tier' | 'prestige'>): RivalCompanyTier {
  if (label.tier === 0 || label.tier === 1 || label.tier === 2 || label.tier === 3) return label.tier;
  const seed = SEED_BY_ID[label.id];
  if (seed) return seed.tier;
  const p = Number.isFinite(label.prestige) ? (label.prestige as number) : 50;
  return p >= 84 ? 3 : p >= 66 ? 2 : p >= 42 ? 1 : 0;
}

export function rivalTierBasePrestige(tier: RivalCompanyTier): number {
  return RIVAL_COMPANY_TIER_BASE_PRESTIGE[tier] ?? 50;
}

/** 每局随机抽取各档位公司数量（巨无霸 4–6 / 大型 8–12 / 中等地区 17–23 / 初创 27–33），具体名单也从 76 家种子公司库随机抽取 */
export function rollRivalCompanyCounts(rng: Rng): Record<RivalCompanyTier, number> {
  const out: Record<RivalCompanyTier, number> = { 3: 0, 2: 0, 1: 0, 0: 0 };
  for (const t of RIVAL_COMPANY_TIER_ORDER) {
    const [lo, hi] = RIVAL_COMPANY_TIER_RANGE[t];
    out[t] = rng.int(lo, hi);
  }
  return out;
}

function shuffledSeedsOfTier(rng: Rng, tier: RivalCompanyTier, excludeIds?: Set<string>): RivalLabelSeed[] {
  const pool = LABEL_SEEDS.filter((s) => s.tier === tier && !(excludeIds?.has(s.id)));
  for (let i = pool.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    const tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp;
  }
  return pool;
}

export function rivalCompanyTierCounts(labels: Pick<RivalLabel, 'id' | 'tier' | 'prestige'>[]): Record<RivalCompanyTier, number> {
  const out: Record<RivalCompanyTier, number> = { 3: 0, 2: 0, 1: 0, 0: 0 };
  for (const l of labels) out[rivalLabelTier(l)] += 1;
  return out;
}

/* 对手强度（r53 全面上调：一线巨星/巨无霸压阵，Billboard 榜首需要真正的大热作品才能拿下，不能随随便便连冠）
 * r100.5：以上是「上调后」的原始档位；单曲在 makeRivalRelease 末尾统一 ×RIVAL_SINGLE_STRENGTH_CAL 回到参考冠军口径
 * （strength 1.0 = refPointScale = 各年代典型冠军周点数，见 types.ts RivalRelease.strength 注释）。专辑不动（专辑榜本就对齐参考专辑量）。 */
const TIER_STRENGTH: Record<number, [number, number]> = {
  0: [0.42, 0.68], 1: [0.64, 0.94], 2: [0.86, 1.20], 3: [1.08, 1.46],
};
/* r100.5 对手单曲写实校准：
 * r100.2–r100.4 把玩家单曲按参考冠军（refPointScale = 各年代典型冠军周点数）校准后，对手还在用 r53 上调过的强度：
 * 实测对手单曲 strength 中位 1.09、p90 1.73、上限 2.30 → Hot 100 #1 常态化在参考冠军的 1.55–1.70 倍（2008 周销 100 万+），
 * 而玩家「强艺人 80/80 单曲」峰值只有参考的 0.63–1.24 倍（只够排 #9–#33）——规则没通用。
 * ×0.62 后：中位 ≈0.68、p90 ≈1.07、常规上限 ≈1.43，#1 回到 0.9–1.1 倍的「#1 水平」，与玩家同一把尺子。
 * 天降紫微星首作（1.30–1.56）与巨头狙击作（按玩家点数定标，上限 6.5）是专属事件，不乘此系数。 */
export const RIVAL_SINGLE_STRENGTH_CAL = 0.62;
/** r100.5：常规对手单曲校准后的强度上限（≈2.30×0.62），旧存档在榜单曲一次性校准时同样封顶到此值 */
export const RIVAL_SINGLE_STRENGTH_MAX = 1.45;

/* r100.6 对手单曲「金字塔」纵深（销量异常修复）：
 * r100.5 校准后强度分布仍然太扁（中位 0.70、p90 1.05、max 1.30），换算成周榜就是 #10 还有 #1 的 0.67 倍、
 * #50 还有 0.38 倍（真实 Hot 100：#10≈0.3、#50≈0.1、#100≈0.04），谁发歌都能卖几十万。
 * 按真实榜单纵深对强度做幂律压缩：有效强度 = 1.15 × (raw/1.45)^3.6
 *   → raw 1.45→1.15（超冠）、1.30→0.78、1.05→0.36、0.90→0.20、0.70→0.08、0.50→0.025。
 * 只作用于常规对手单曲；紫微星首作（1.05–1.30）与巨头狙击作（按玩家本周点数定标）单独处理。 */
export const RIVAL_SINGLE_PYRAMID_GAMMA = 2.5;
export const RIVAL_SINGLE_PYRAMID_TOP = 2.0;
/* r100.7 金字塔底部加一条温和的低次项（0.25·x^1.6），修 r100.6 纯 x^3 把榜尾压成 0 的问题：
 * r100.6 实测 2008 #50 只有 #1 的 0.07、#100 只有 0.01（真实 Hot 100 #50≈0.10–0.13、#100≈0.03–0.05）。
 * 混合后：x=0.3 处 ≈2.0× 旧值（#60–#100 的腰部撑起来），x=0.6 处 ≈1.25×，x=1 顶点不变（仍 = TOP）。 */
export const RIVAL_SINGLE_PYRAMID_FLOOR = 0;
export const RIVAL_SINGLE_PYRAMID_FLOOR_POW = 1.6;
/* r1013 榜尾“存在感”地板（单位=TOP 的倍数）：现实 2024-09-14 期 Hot 100 第 76–100 名单曲点数 49→35 分几乎是一条平线
 * （#76=49、#90≈39、#100=35，约顶点的 0.10–0.14），说明“能进前 100 的歌”本身就有最低限度的体量；
 * 而 r100.7 的幂律曲线到 x≈0.1 只剩 0.02 倍顶点（实测周榜 #100 仅 3–17 分、#76/#100 达 6 倍），严重不符。
 * 这里给常规对手单曲加一条“榜尾地板”。
 * r1029：地板从 0.12 降到 0.09——旧值把约四成弱歌整体压在同一档 effStr 上，#50–#76 挤成一片平线；
 * 降低后弱歌沿幂律曲线继续分层，后 50 名（#51→#100）点数逐级拉开，#100 仍守在 ≈0.03–0.05×#1 的写实区间。 */
export const RIVAL_SINGLE_PYRAMID_SHELF = 0.09;
export function rivalSinglePyramid(raw: number): number {
  const x = clamp(raw / RIVAL_SINGLE_STRENGTH_MAX, 0, 1);
  const curve = RIVAL_SINGLE_PYRAMID_TOP * ((1 - RIVAL_SINGLE_PYRAMID_FLOOR) * Math.pow(x, RIVAL_SINGLE_PYRAMID_GAMMA) + RIVAL_SINGLE_PYRAMID_FLOOR * Math.pow(x, RIVAL_SINGLE_PYRAMID_FLOOR_POW));
  return Math.max(curve, RIVAL_SINGLE_PYRAMID_TOP * RIVAL_SINGLE_PYRAMID_SHELF);
}
/** r1013 老将黄昏：出道 12 年后新作号召力逐年衰减（麦当娜 / 玛丽亚·凯莉式生涯尾声）
 * 现实：Madonna《MDNA》首周 35.9 万 → 次周 −87%，《Rebel Heart》12.1 万，《Madame X》9.5 万后迅速出榜；
 * 原因：主流电台按 18–34 岁口味编排、流媒体编辑/算法不推老面孔、核心粉丝老化购买力缩水，专辑只是巡演周边。
 * 规则：出道满 12 年起，每年 ×0.87（15 年 0.77 / 20 年 0.55 / 25 年 0.37 / 30 年 0.23 / 35 年 0.16 触底），
 * 且老将新作没有长尾（legs 同比例砍），周留存封顶（粉丝首周之后就散）。 */
export const RIVAL_VETERAN_GRACE_YEARS = 12;
export const RIVAL_VETERAN_DECAY_RATE = 0.87;
export const RIVAL_VETERAN_FLOOR = 0.16;
export function rivalArtistVeteranFactor(artist: { debutYear?: number; vocal?: number; writing?: number; prodigy?: boolean; genre?: GenreId }, year: number): number {
  const yrs = year - (artist.debutYear ?? year);
  if (!Number.isFinite(yrs) || yrs <= 0) return 1;
  // r1016：与玩家艺人完全同一把尺——逐年累乘 artistAgingAnnualRate（对手按出道 21 岁推算年龄）。
  // 才艺差 / 没创作能力 / 曲风过时 → 衰减更快；prodigy（出道爆红）→ 基本盘 ×0.35 托底。
  const vocal = artist.vocal ?? 60, writing = artist.writing ?? 50;
  const startYear = year - yrs;
  let f = 1;
  for (let i = 0; i < Math.min(yrs, 70); i++) {
    f *= 1 - artistAgingAnnualRate(21 + i, vocal, writing, !!artist.prodigy, artist.genre, startYear + i);
  }
  return Math.max(RIVAL_VETERAN_FLOOR, f);
}
/* r1013 老来俏（回春）：不是所有老将都一路下坠——Tina Turner 44 岁《Private Dancer》（What's Love Got to Do with It 登顶）、
 * Cher 52 岁《Believe》拿下生涯最大单曲，Mariah 2005《We Belong Together》14 周冠、2019 圣诞神曲登顶。
 * 回春的共同点：换班底踩中当红曲风 + 大歌（Tina 换 Capitol 走新浪潮，Cher 走 Eurodance/Auto-Tune）。
 * 规则：出道 >12 年、有过冠军（hits ≥ 1）、当年其曲风正红（genreFit ≥ 1.02）→ 每次发片按确定哈希掷 RIVAL_RESURGENCE_CHANCE，
 * 中则这一张不吃老将折扣（veteranFactor = 1），并进入 6 年回春期（老将折扣保底 0.70）。
 * 注意：老将折扣只砍「新作唱片」的号召力——巡演/现场口碑是另一套账（老将演唱会场场爆满），不进这张折扣表。 */
export const RIVAL_RESURGENCE_MIN_FIT = 1.02;
export const RIVAL_RESURGENCE_CHANCE = 0.08;
export const RIVAL_RESURGENCE_YEARS = 6;
export const RIVAL_RESURGENCE_FLOOR = 0.70;
function rivalHash01(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return (h % 1000003) / 1000003;
}

/** 对手单曲进入周榜点数时的有效强度（常规单曲走金字塔；紫微星 / 狙击作 / 节日经典 / 专辑不动） */
export function rivalSingleEffectiveStrength(r: Pick<RivalRelease, 'kind' | 'strength' | 'phenom' | 'counter' | 'isHoliday'>): number {
  if (r.kind !== 'single' || r.isHoliday || r.counter) return r.strength;
  if (r.phenom) return 1.0 + clamp((r.strength - 1.30) / 0.26, 0, 1) * 0.25;
  return rivalSinglePyramid(r.strength);
}
const COMPANY_STRENGTH_MULT: Record<RivalCompanyTier, number> = { 3: 1.10, 2: 1.03, 1: 0.96, 0: 0.88 };
const RELEASE_TIER_WEIGHT: Record<RivalCompanyTier, number> = { 3: 36, 2: 28, 1: 24, 0: 12 };
const ARTIST_TIER_WEIGHTS: Record<RivalCompanyTier, [number, number, number, number]> = {
  3: [8, 20, 40, 32], 2: [14, 28, 38, 20], 1: [28, 37, 27, 8], 0: [56, 32, 11, 1],
};
const ROSTER_MIN: Record<RivalCompanyTier, number> = { 3: 10, 2: 6, 1: 3, 0: 1 };
const ROSTER_MAX: Record<RivalCompanyTier, number> = { 3: 12, 2: 7, 1: 4, 0: 2 };

/* r54 性能：对手作品/艺人/厂牌数组在后期有 200+ / 2000+ / 60+ 条，此前每周榜结算里反复 Array.find 是 O(n²) 级扫描。
 * 用 WeakMap 按数组对象缓存 id → 项 索引；数组被整体替换（并购/初始化）时自动失效。
 * r89 修复：仅检查 length 会在「pruneList 删掉若干已结束作品 + 同周补入等量新作」时长度不变、缓存继续指向旧对象，
 * 导致周榜回写（在榜周数 / 上周名次 / 最高名次 / 走势 run）全部写到过期副本上——所有对手新歌永远显示在榜 1 周。
 * 现在同时校验首尾元素 id 指纹，任何 push/splice/替换都会立即重建索引。 */
type IndexCache<T> = { len: number; first: string; last: string; map: Map<string, T> };
function cachedIndex<T extends { id: string }>(cache: WeakMap<object, IndexCache<T>>, arr: T[] | undefined): Map<string, T> | undefined {
  if (!arr) return undefined;
  const len = arr.length;
  const first = len ? arr[0].id : '';
  const last = len ? arr[len - 1].id : '';
  let c = cache.get(arr);
  if (!c || c.len !== len || c.first !== first || c.last !== last) {
    const map = new Map<string, T>();
    for (let i = 0; i < len; i++) map.set(arr[i].id, arr[i]);
    c = { len, first, last, map };
    cache.set(arr, c);
  }
  return c.map;
}
const relIndexCache = new WeakMap<object, IndexCache<RivalRelease>>();
const rivalReleaseIndex = (arr: RivalRelease[] | undefined) => cachedIndex(relIndexCache, arr);
const artistIndexCache = new WeakMap<object, IndexCache<RivalArtist>>();
const rivalArtistIndex = (arr: RivalArtist[] | undefined) => cachedIndex(artistIndexCache, arr);
const labelIndexCache = new WeakMap<object, IndexCache<RivalLabel>>();
const rivalLabelIndex = (arr: RivalLabel[] | undefined) => cachedIndex(labelIndexCache, arr);

export function findRivalRelease(s: GameState, kind: 'single' | 'album', id: string): RivalRelease | undefined {
  return rivalReleaseIndex(kind === 'single' ? s.rivals.activeSingles : s.rivals.activeAlbums)?.get(id);
}

export function findRivalArtist(s: GameState, id: string): RivalArtist | undefined {
  return rivalArtistIndex(s.rivals.artists)?.get(id);
}

export function rivalArtistName(s: GameState, id: string): string {
  return findRivalArtist(s, id)?.name ?? 'Various Artists';
}

export function rivalLabelOf(s: GameState, labelId: string): RivalLabel | undefined {
  return rivalLabelIndex(s.rivals.labels)?.get(labelId);
}

/** r1022：把厂牌的大类种子（pop/rock/rnb/hiphop/country 等）落到当年可选的子流派，避免对手艺人停在 parentOnly 大类 */
function pickRivalGenre(rng: Rng, seeds: GenreId[], year: number): GenreId {
  const pool: { value: GenreId; weight: number }[] = [];
  const add = (g: GenreId) => {
    if (pool.some((p) => p.value === g)) return;
    pool.push({ value: g, weight: Math.max(0.25, genreFit(g, year)) });
  };
  for (const seed of seeds) {
    const def = GENRE_MAP[seed];
    if (!def) continue;
    if (def.parentOnly) {
      for (const c of selectableChildrenOf(seed, year)) add(c.id);
    } else if (!genreAvailable(seed, year)) {
      for (const c of selectableChildrenOf(genreFamilyOf(seed), year)) add(c.id);
    } else {
      add(seed);
    }
  }
  if (!pool.length) {
    for (const g of availableGenres(year)) add(g.id);
  }
  if (!pool.length) return defaultSelectableGenre(undefined, year);
  return rng.weighted(pool);
}

function makeRivalArtist(s: GameState, rng: Rng, label: RivalLabel, labelSeedGenres: GenreId[], year = s.date.year, forceTier?: 0 | 1 | 2 | 3, prodigy = false): RivalArtist {
  const used = new Set<string>([...s.rivals.artists.map((a) => a.name), ...s.artists.map((a) => a.name), ...s.alumni.map((a) => a.name)]);
  let name = '';
  const lang = rng.chance(0.9) ? 'en' : 'zh';
  for (let i = 0; i < 25; i++) {
    const n = genArtistName(rng, lang);
    if (!used.has(n)) { name = n; break; }
  }
  if (!name) name = `${genPersonName(rng, 'en')} ${rng.int(2, 99)}`;
  const genre = pickRivalGenre(rng, labelSeedGenres, year);
  const companyTier = rivalLabelTier(label);
  const w = ARTIST_TIER_WEIGHTS[companyTier];
  // 档位决定新签艺人的成色：巨无霸更容易签下巨星/一线，初创公司以新人为主（但保留 1% 天才黑马）
  const tier = forceTier != null ? forceTier : rng.weighted([
    { value: 0 as const, weight: w[0] }, { value: 1 as const, weight: w[1] }, { value: 2 as const, weight: w[2] }, { value: 3 as const, weight: w[3] },
  ]);
  const artist: RivalArtist = {
    id: `ra${s.seq++}`, name, labelId: label.id, genre, tier, debutYear: year, look: randomLook(rng), hits: 0,
    prodigy: prodigy || undefined,
    // r1015：对手艺人也有才艺面板（确定哈希取值，不扰动 rng 序列）——与玩家艺人同一把尺
    ...((): { vocal: number; writing: number } => {
      const lo = tier === 3 ? 52 : tier === 2 ? 46 : tier === 1 ? 40 : 34;
      const hi = tier === 3 ? 96 : tier === 2 ? 90 : tier === 1 ? 82 : 72;
      const id = `ra${s.seq - 1}`;
      return {
        vocal: Math.round(lo + (hi - lo) * rivalHash01(`${id}:vocal`)),
        writing: Math.round((lo - 6) + (hi - lo) * rivalHash01(`${id}:writing`)),
      };
    })(),
  };
  s.rivals.artists.push(artist);
  return artist;
}

const HOLIDAY_TITLES = ['Christmas Without You', 'All I Want for Christmas Is You', 'Mistletoe Kiss', 'December Lights', 'Snowfall in New York', 'Under the Mistletoe', 'The Coziest Christmas', 'Holiday Heartbeat', 'Sleigh Ride Home', 'Wrapped in Ribbon', 'Winter Wonderland Night', 'Home for Christmas', 'Silver Bells & You', 'Eggnog & Heartbreak', 'Santa Tell Me', 'Rockin\' Around the Tree'];

function genHolidayTitle(rng: Rng, used: Set<string>): string {
  const free = HOLIDAY_TITLES.filter((t) => !used.has(t));
  const base = free.length ? rng.pick(free) : `Christmas ${genPersonName(rng, 'en')}`;
  used.add(base);
  return base;
}

export interface RivalReleaseOpts {
  labelId?: string;
  holiday?: boolean;
  holidayClassic?: boolean;
  age?: number;
  tier?: RivalCompanyTier; // 指定公司档位（初始榜单填充用；正常发片按 36/28/24/12 的档位份额随机）
  counter?: boolean; // 巨无霸王牌反击新作：优先顶流艺人、更高基础强度
  artistId?: string; // r1020：大牌发片预警到期落地——指定预告里的艺人
  title?: string; // r1020：预告已公布的标题
}

function labelsOfTier(labels: RivalLabel[], tier: RivalCompanyTier): RivalLabel[] {
  return labels.filter((l) => rivalLabelTier(l) === tier);
}

function weightedLabelPick(rng: Rng, list: RivalLabel[]): RivalLabel {
  return rng.weighted(list.map((l) => ({ value: l, weight: 0.7 + clamp(l.prestige, 10, 100) / 100 })));
}

function pickLabelForRelease(s: GameState, rng: Rng, preferTier?: RivalCompanyTier): RivalLabel {
  const labels = s.rivals.labels;
  if (!labels.length) throw new Error('rivals.labels is empty');
  if (preferTier != null) {
    const same = labelsOfTier(labels, preferTier);
    if (same.length) return weightedLabelPick(rng, same);
  }
  const activeTiers = RIVAL_COMPANY_TIER_ORDER
    .map((t) => ({ tier: t, list: labelsOfTier(labels, t) }))
    .filter((x) => x.list.length > 0);
  if (!activeTiers.length) return rng.pick(labels);
  // 按 巨无霸 36% / 大型 28% / 中等地区 24% / 初创 12% 的份额抽新作归属档位
  const tier = rng.weighted(activeTiers.map((x) => ({ value: x.tier, weight: RELEASE_TIER_WEIGHT[x.tier] })));
  return weightedLabelPick(rng, labelsOfTier(labels, tier));
}

export function makeRivalRelease(
  s: GameState, rng: Rng, kind: 'single' | 'album', opts: RivalReleaseOpts = {},
): RivalRelease {
  const labels = s.rivals.labels;
  let label: RivalLabel;
  if (opts.labelId) label = labels.find((l) => l.id === opts.labelId) ?? pickLabelForRelease(s, rng, opts.tier);
  else label = pickLabelForRelease(s, rng, opts.tier);
  const seed = SEED_BY_ID[label.id];
  const labelGenres: GenreId[] = seed?.genres ?? ['pop'];
  const companyTier = rivalLabelTier(label);
  // r46 天降紫微星：初创/中等地区小公司发片时，有低概率签下一位世代级天才新人（z 世代新星）并横空出世
  // 仅在正常每周发片时触发（初始铺池/节日经典/反击新作不触发），让 40 年长线里小厂也有翻身机会
  const phenomChance = companyTier === 0 ? 0.032 : companyTier === 1 ? 0.014 : 0;
  const phenom = opts.age == null && !opts.holiday && !opts.counter && phenomChance > 0 && rng.chance(phenomChance);
  // 用现有同厂牌艺人；r46 起大厂阵容深厚，新面孔比例约 9%，让各家都有自己的台柱与新人梯队
  const fitArtists = s.rivals.artists.filter((a) => a.labelId === label.id);
  const forced = opts.artistId ? (s.rivals.artists.find((a) => a.id === opts.artistId && a.labelId === label.id) ?? null) : null;
  let artist: RivalArtist;
  if (forced && !phenom) {
    artist = forced;
  } else if (phenom) {
    // 紫微星：小厂挖到的素人天才，直接以顶流档次出道
    artist = makeRivalArtist(s, rng, label, labelGenres, s.date.year, 3, true);
  } else if (opts.counter) {
    // 巨无霸反击：优先派出该厂牌最高档的顶流艺人（必要时提拔/签下一位超级新星）
    const topFit = [...fitArtists].sort((a, b) => b.tier - a.tier || b.hits - a.hits);
    if (topFit.length && rng.chance(0.78)) {
      const pool = topFit.slice(0, Math.max(2, Math.ceil(topFit.length / 2)));
      artist = rng.weighted(pool.map((a) => ({ value: a, weight: 1 + a.tier * 2.5 })));
    } else {
      artist = makeRivalArtist(s, rng, label, labelGenres, s.date.year, 3);
    }
  } else if (fitArtists.length && rng.chance(0.68)) {
    // 旗下有紫微星的公司更常让紫微星继续发片
    // r1020：过气老将拿到新作的机会下降（权重 × 当前号召力 vitality）——厂牌更愿意把资源给正当红的艺人
    artist = rng.weighted(fitArtists.map((a) => {
      const vit = clamp(rivalArtistVeteranFactor(a, s.date.year), 0.12, 1);
      return { value: a, weight: (1 + (a.prodigy ? 2 : 0) + a.tier * 0.25) * (0.22 + 0.78 * vit) };
    }));
  } else if (!opts.holiday && (s.rivals.artists.length < 45 || rng.chance(0.28))) {
    artist = makeRivalArtist(s, rng, label, labelGenres, s.date.year);
  } else {
    artist = fitArtists.length ? rng.pick(fitArtists) : makeRivalArtist(s, rng, label, labelGenres, s.date.year);
  }

  const used = new Set<string>([...s.rivals.activeSingles.map((r) => r.title), ...s.rivals.activeAlbums.map((r) => r.title), ...s.releases.map((r) => r.title)]);
  const lang = 'en';
  let title = '';
  if (opts.title) title = opts.title;
  else if (opts.holiday) title = genHolidayTitle(rng, used);
  else if (kind === 'single') title = genSongTitle(rng, { used, lang, genre: artist.genre });
  else title = genAlbumTitle(rng, { used, lang, artistName: artist.name });

  // r1022-C：对手也会换子流派（同家族内转型）——约 72% 概率在新 era 换一个当年可选的同家族子流派；
  // 若原曲风的年代窗口已经结束（如 1993 年还在 citypop / 2013 年还在 teenpop），新作必须先强制落到当年可选曲风。
  // 否则会永远卡在同一细分曲风上，重复疲劳叠加老将衰减后把整个对手世界压哑。
  if (opts.age == null && !opts.holiday && !opts.holidayClassic && !opts.counter) {
    if (!genreAvailable(artist.genre, s.date.year)) {
      artist.genre = defaultSelectableGenre(artist.genre, s.date.year);
    }
    const fam = genreFamilyOf(artist.genre);
    const alt = selectableChildrenOf(fam, s.date.year).filter((g) => g.id !== artist.genre);
    if (alt.length && rivalHash01(`${artist.id}:${s.date.absWeek}:eraSwitch`) < 0.72) {
      const ws = alt.map((g) => Math.max(0.25, genreFit(g.id, s.date.year)));
      const total = ws.reduce((a, b) => a + b, 0);
      let roll = rivalHash01(`${artist.id}:${s.date.absWeek}:eraPick`) * total;
      let picked = alt[alt.length - 1];
      for (let i = 0; i < alt.length; i++) { roll -= ws[i]; if (roll <= 0) { picked = alt[i]; break; } }
      artist.genre = picked.id;
    }
  }

  // 流派趋势：对手也会踩中时代风口；公司档位 + 艺人档次 + 厂牌声望共同决定基本强度
  const gf = genreFit(artist.genre, s.date.year);
  const [lo, hi] = TIER_STRENGTH[artist.tier];
  let strength = rng.range(lo, hi) * (0.86 + 0.14 * gf) * (0.92 + clamp(label.prestige, 10, 100) / 360) * COMPANY_STRENGTH_MULT[companyTier];
  // 专辑基准 0.70（r53 由 0.62 上调）：一线专辑同样具备冲冠竞争力
  if (kind === 'album') strength *= 0.70;
  if (opts.counter) strength *= rng.range(1.06, 1.14);
  if (!phenom && artist.prodigy) strength *= 1.14; // 紫微星后续作品同样自带光环
  // 台柱累积人气：拿过冠军的对手艺人后续作品更强（让对手世界也有自己的“时代巨星”）
  if (!phenom && artist.hits > 0) strength *= 1 + Math.min(0.20, artist.hits * 0.01);
  // 旗舰企划：巨无霸/大型公司偶尔押注顶流制作，出现超出常规档位的爆款
  if (!opts.counter && !opts.holiday && companyTier >= 2 && rng.chance(companyTier === 3 ? 0.24 : 0.16)) strength *= rng.range(1.08, 1.22);
  if (opts.holidayClassic) strength = rng.range(0.88, 1.08) * (0.94 + clamp(label.prestige, 10, 100) / 500);
  if (phenom) {
    // 天降紫微星首作：无视小厂低倍率，直接具备冲冠级强度（专辑按 0.74 折算），并把小厂声望一次性拉高
    strength = rng.range(1.30, 1.56) * (0.9 + 0.1 * gf) * (kind === 'album' ? 0.74 : 1);
    label.prestige = clamp(clamp(label.prestige, 10, 100) + rng.range(5, 10), 20, 100);
  }
  // r100.5：非紫微星、非常年圣诞经典的单曲强度统一回落到参考冠军口径（1.0 = 典型冠军周）；狙击作随后会按玩家点数重新定标，这里不影响
  // （圣诞经典走假日季曲线，强度自带 0.88–1.08×(0.94+prestige/500)，本来就在参考口径，不再乘校准系数）
  if (!phenom && !opts.holidayClassic && kind === 'single') strength *= RIVAL_SINGLE_STRENGTH_CAL;
  // r1013 老将黄昏：出道越久，新作号召力越低（紫微星 / 圣诞经典不参与）
  let veteranFactor = (!phenom && !opts.holidayClassic && !opts.holiday) ? rivalArtistVeteranFactor(artist, s.date.year) : 1;
  // r1013 老来俏：老将踩中风向也能回春（Tina Turner 44 岁《Private Dancer》、Cher 52 岁《Believe》）
  let comeback = false;
  if (veteranFactor < 1) {
    if ((artist.resurgenceUntilYear ?? -1) >= s.date.year) {
      veteranFactor = Math.max(veteranFactor, RIVAL_RESURGENCE_FLOOR); // 回春期内不再继续掉，保底 0.70
    } else if ((artist.hits ?? 0) >= 1 && gf >= RIVAL_RESURGENCE_MIN_FIT
      && rivalHash01(`${artist.id}:${s.date.year}:comeback`) < RIVAL_RESURGENCE_CHANCE) {
      comeback = true;
      veteranFactor = 1;
      artist.resurgenceUntilYear = s.date.year + RIVAL_RESURGENCE_YEARS;
    }
  }
  const relAbsWeek = s.date.absWeek - (opts.age ?? 0);
  // r1022-C：对手同样吃「同流派重复疲劳」——连着发同曲风新 era 强度递减，换曲风/跨家族则刷新
  const eraFresh = genreRepetitionFatigue(artist.genreEraLog ?? [], artist.genre, relAbsWeek);
  strength = clamp(strength * veteranFactor * (opts.holiday || opts.holidayClassic ? 1 : eraFresh.mult), 0.24, 2.30);

  const peakWeek = kind === 'album' ? rng.int(0, 3) : rng.int(1, 6);
  // r100.5：大热判定线随单曲校准同比例下调（否则校准后几乎无「大热」，衰减曲线会集体变短）
  const hotLine = (companyTier >= 2 ? 0.76 : 0.86) * (kind === 'single' && !phenom && !opts.holidayClassic ? RIVAL_SINGLE_STRENGTH_CAL : 1);
  const hot = phenom || strength > hotLine;
  let decayTau = phenom ? rng.range(9, 15) : hot ? rng.range(6.2, 12) : rng.range(2.8, 6.6); // 大热单曲/紫微星在榜更久
  if (veteranFactor < 1) decayTau = Math.max(1.2, decayTau * (0.45 + 0.55 * veteranFactor)); // r1013：老将次周就雪崩
  const accent = clamp((acclaimBase(artist.genre) + rng.range(-13, 15) + (artist.tier === 0 ? 5 : 0) + (companyTier >= 2 ? 2 : 0) + (phenom ? 8 : 0) - (hot ? 2 : 0)), 38, 96);

  const year = s.date.year;
  // r62：常卖盘 legs —— 专辑比单曲更常有长尾；流媒体时代单曲也更耐卖；旗舰 / 紫微星 / 狙击作更可能成为常卖
  let legs = 0, legsTau = 0;
  if (!opts.holiday) {
    const streamingEra = year >= 2013;
    if (kind === 'album') {
      const longSeller = rng.chance((companyTier >= 2 ? 0.34 : companyTier === 1 ? 0.22 : 0.12) + (artist.hits > 0 ? 0.08 : 0) + (accent >= 74 ? 0.08 : 0));
      if (longSeller) { legs = rng.range(0.42, 0.78); legsTau = rng.range(28, 56); }
      else { legs = clamp((accent - 52) / 180 + companyTier * 0.035 + rng.range(0, 0.16), 0, 0.45); legsTau = rng.range(16, 34); }
    } else {
      const longSeller = rng.chance((streamingEra ? 0.26 : 0.14) + (companyTier >= 2 ? 0.06 : 0) + (phenom ? 0.2 : 0));
      if (longSeller) { legs = rng.range(0.32, 0.62); legsTau = rng.range(20, 42); }
      else { legs = rng.range(0.02, streamingEra ? 0.2 : 0.1); legsTau = rng.range(12, 26); }
    }
    if (opts.counter) { legs = Math.max(legs, 0.45); legsTau = Math.max(legsTau, 26); }
    if (phenom) { legs = Math.max(legs, 0.5); legsTau = Math.max(legsTau, 32); }
    legs = clamp(legs, 0, 0.85);
    // r1013：老将新作没有长尾——粉丝首周冲完就散
    if (veteranFactor < 1) legs = clamp(legs * veteranFactor, 0, 0.85);
  }
  // r100.6：单曲统一曲线的基础周留存（由 decayTau 与 legs 混合折算）——之后每周再由榜位动量刷新（refreshRivals）
  let retention: number | undefined;
  if (kind === 'single' && !opts.holiday) {
    const fast = Math.exp(-1 / Math.max(1.5, decayTau));
    const slow = legs > 0.01 ? Math.exp(-1 / Math.max(6, legsTau)) : fast;
    retention = clamp((1 - legs) * fast + legs * slow, 0.55, 0.95);
    if (year >= 2013) retention = Math.min(0.95, retention + 0.015);
    // r1013：踩到榜尾地板的小歌走「慢热磨榜」曲线（现实 Hot 100 第 76–100 名是长驻低位的慢歌，不是一周就消失的快闪）
    if (rivalSinglePyramid(strength) <= RIVAL_SINGLE_PYRAMID_TOP * RIVAL_SINGLE_PYRAMID_SHELF + 1e-9) {
      retention = Math.max(retention, 0.945);
    }
    // r1013：老将新单的快闪化——周留存封顶（veteranFactor=1 时 0.96，不触发）
    if (veteranFactor < 1) retention = Math.min(retention, 0.65 + 0.31 * veteranFactor);
  }
  const rel: RivalRelease = {
    id: `rr${s.seq++}`, kind, title, artistId: artist.id, genre: artist.genre, labelId: label.id,
    releaseAbsWeek: s.date.absWeek - (opts.age ?? 0), releaseYear: year, age: opts.age ?? 0, peakWeek, decayTau, strength,
    noise: 1, skew: {
      sales: rng.range(0.65, 1.5), airplay: rng.range(0.7, 1.5), streams: rng.range(0.65, 1.7),
      video: rng.range(0.55, 1.9) * (['pop', 'hiphop', 'latin'].includes(genreFamilyOf(artist.genre)) ? 1.15 : 1), jukebox: rng.range(0.8, 1.3),
    },
    stamina: rng.range(0.8, 1.2), lastPos: null, peak: null, weeksOnChart: 0, points: 0, totalPoints: 0, everNo1: false, ended: false,
    cover: randomCover(rng), acclaim: Math.round(accent), run: [], weeksAtNo1: 0,
    isHoliday: !!opts.holiday, phenom: phenom || undefined, counter: opts.counter || undefined,
    legs, legsTau, retention, momentumAdj: retention != null ? 1 : undefined,
    genreFatigueMult: eraFresh.mult,
  };
  // r1022-C：把本次 era 记入同流派历史（初始铺池/假日经典/旧作回填不计；单曲权重低于专辑，最多留 16 条）
  // 注意：初始铺池会显式传 age（即使是 0），新作传 opts.age == null —— 不能拿 age 的数值真假判断，否则 age=0 的铺池也会污染历史
  if (!opts.holiday && !opts.holidayClassic && opts.age == null) {
    artist.genreEraLog = [...(artist.genreEraLog ?? []), { genre: artist.genre, absWeek: relAbsWeek, weight: kind === 'album' ? 1 : 0.45 }].slice(-16);
  }
  // r1013 老来俏新闻：给老将回春一个可见节点（像 Tina 44 岁、Cher 52 岁）
  if (comeback) {
    const gname = GENRES.find((g) => g.id === artist.genre)?.name ?? artist.genre;
    news(s, `🌱 老来俏：${artist.name} 出道 ${year - (artist.debutYear ?? year)} 年回春`, 'info',
      `${artist.name} 换了班底、踩中当红${gname}风口，新${kind === 'single' ? '单曲' : '专辑'}《${title}》被视为「第二春」——唱片号召力重回巅峰，接下来 6 年不再吃老将折扣。`, 'rival', '🌱');
  }
  return rel;
}

function acclaimBase(genre: GenreId): number {
  const map: Partial<Record<GenreId, number>> = { jazz: 80, folk: 76, grunge: 75, rock: 73, punk: 73, soul: 73, synthpop: 72, rnb: 70, country: 68, reggae: 67, funk: 69, latin: 66, hiphop: 68, metal: 66, pop: 63, disco: 61, edm: 60 };
  return map[genre] ?? map[genreFamilyOf(genre)] ?? 66;
}

/** r100.6：单曲基础周留存（新单曲用创建时写入的 retention；旧存档无该字段时按旧 decayTau/legs 折算，保证读档一致） */
export function rivalSingleRetention(r: RivalRelease): number {
  if (r.retention != null) return r.retention;
  const fast = Math.exp(-1 / Math.max(1.5, r.decayTau));
  const legs = clamp(r.legs ?? 0, 0, 0.85);
  const slow = legs > 0.01 ? Math.exp(-1 / Math.max(6, r.legsTau ?? 24)) : fast;
  let ret = clamp((1 - legs) * fast + legs * slow, 0.55, 0.95);
  if (r.releaseYear >= 2013) ret = Math.min(0.95, ret + 0.015);
  return ret;
}

function shapeOf(r: RivalRelease): number {
  if (r.kind === 'single') {
    // r100.6：与玩家同一条统一曲线（d0 0.42 → peakWeek 见顶 → retention^after），再乘榜位动量（高位磨榜 / 跌出榜加速退热）
    return singleCurveAt(r.age, { d0: 0.42, peakWk: r.peakWeek, peak: 1, retention: rivalSingleRetention(r) }) * (r.momentumAdj ?? 1);
  }
  const g = 0.42 + 0.58 * Math.min(1, (r.age + 1) / (r.peakWeek + 1));
  const after = Math.max(0, r.age - r.peakWeek);
  const legs = clamp(r.legs ?? 0, 0, 0.85);
  const fast = Math.exp(-after / r.decayTau);
  if (legs <= 0.01) return g * fast;
  // r62：常卖盘 = 常规衰减 + 一条慢衰减长尾（legs 占比越大、legsTau 越长，后劲越足）
  const slow = Math.exp(-after / Math.max(6, r.legsTau ?? 24));
  return g * ((1 - legs) * fast + legs * slow);
}

function holidayShapeOf(week: number): number {
  const season = holidaySeasonStrengthFor(week);
  if (season < 0.035) return 0;
  // 老歌越临近圣诞越猛
  return Math.pow(season, 0.92) * (week >= 51 ? 1.0 : 0.95);
}

export function computeRivalPoints(r: RivalRelease, year: number, week: number, refScale: number): number {
  const gf = genreFitLabel(r.genre, year) * (0.8 + 0.2 * genreFit(r.genre, year));
  void gf;
  if (r.isHoliday) {
    const hs = holidayShapeOf(week);
    if (hs <= 0) return 0;
    return refScale * 0.44 * r.strength * hs * (0.9 + 0.1 * r.noise) * (0.86 + 0.14 * genreFit(r.genre, year));
  }
  const base = refScale * rivalSingleEffectiveStrength(r) * shapeOf(r) * r.noise * (0.86 + 0.14 * genreFit(r.genre, year));
  // r62：对手商业手段（打折 / 再版 / 混音 / 短视频 / 电台公关 / 捆绑）在生效期内放大点数
  return (r.tacticWeeksLeft ?? 0) > 0 && (r.tacticMult ?? 1) > 1 ? base * (r.tacticMult ?? 1) : base;
}

/* ------------------------------- 玩家统治力信号 & 对手军备竞赛 ------------------------------- */

function isPlayerRow(r: { isPlayer?: boolean; labelId?: string } | undefined | null): boolean {
  return !!r && (r.isPlayer === true || r.labelId === 'PLAYER');
}

/** 从最近一周 Hot 100 + Billboard 200 计算玩家庭牌统治力信号（0-1）：榜分份额、Top10 占比与双榜冠军 */
export function computePlayerDominanceSignal(s: GameState): number {
  const cs = s.charts?.lastSingles ?? [];
  const ca = s.charts?.lastAlbums ?? [];
  let total = 0, player = 0;
  for (const r of cs) { const p = Number.isFinite(r.points) ? r.points : 0; total += p; if (isPlayerRow(r)) player += p; }
  for (const r of ca) { const p = Number.isFinite(r.points) ? r.points : 0; total += p; if (isPlayerRow(r)) player += p; }
  if (total <= 0) return 0;
  const share = player / total;
  let top10Total = 0, top10Player = 0;
  for (const rows of [cs, ca]) {
    for (let i = 0; i < Math.min(10, rows.length); i++) {
      const r = rows[i]; const p = Number.isFinite(r.points) ? r.points : 0;
      top10Total += p; if (isPlayerRow(r)) top10Player += p;
    }
  }
  const top10Share = top10Total > 0 ? top10Player / top10Total : 0;
  // 份额 8%→32% 线性、Top10 占比 12%→62% 线性，加双榜冠军奖励；独霸双榜或长期霸榜会更快触发军备竞赛
  let sig = clamp((share - 0.08) / 0.24, 0, 1) * 0.50 + clamp((top10Share - 0.12) / 0.50, 0, 1) * 0.25;
  if (isPlayerRow(cs[0])) sig += 0.15;
  if (isPlayerRow(ca[0])) sig += 0.10;
  return clamp(sig, 0, 1);
}

export interface RivalCompetitionInfo {
  dominance: number; // 0-1 对手 AI 军备压力（EMA）
  boostPct: number; // 对手当前竞争力加成百分比（0-32）
  playerShare: number; // 最近一周玩家行业榜分份额 0-1
  signal: number; // 最近一周统治力信号 0-1
}

export function rivalCompetitionInfo(s: GameState): RivalCompetitionInfo {
  const cs = s.charts?.lastSingles ?? [];
  const ca = s.charts?.lastAlbums ?? [];
  let total = 0, player = 0;
  for (const r of cs) { const p = Number.isFinite(r.points) ? r.points : 0; total += p; if (isPlayerRow(r)) player += p; }
  for (const r of ca) { const p = Number.isFinite(r.points) ? r.points : 0; total += p; if (isPlayerRow(r)) player += p; }
  const dominance = clamp(Number.isFinite(s.rivals?.dominance) ? (s.rivals.dominance as number) : 0, 0, 1);
  return {
    dominance, boostPct: Math.round(RIVAL_DOMINANCE_MAX_BOOST * dominance * 100),
    playerShare: total > 0 ? player / total : 0, signal: computePlayerDominanceSignal(s),
  };
}

/* ------------------------------- 旧存档迁移：8 家旧厂牌 → 随机梯度世界 ------------------------------- */

function rosterSizeForTier(tier: RivalCompanyTier, rng: Rng): number {
  return rng.int(ROSTER_MIN[tier], ROSTER_MAX[tier]);
}

/**
 * r89：从周榜历史（最近 3 个归档年 + 当年未归档 weeklyArchive）重建对手作品的在榜轨迹。
 * r54 的索引缓存 bug 让 r54–r88 的存档中对手作品 weeksOnChart / peak / lastPos / run 全部停在初始值；
 * 读档时一次性回放最近周榜，恢复 在榜周数 / 最高名次 / 上周名次 / 走势数组 / 累计点数，并把最近归档年重新压包。
 * 只修补对手行；玩家作品行原本就是直接回写真实对象，不受影响。幂等。
 */
export function repairRivalChartHistory(s: GameState): boolean {
  const rv = s.rivals;
  const charts = s.charts;
  if (!rv || !charts) return false;
  const targets = new Map<string, { rel: RivalRelease; kind: 'single' | 'album' }>();
  for (const r of rv.activeSingles ?? []) if (r && !targets.has(r.id)) targets.set(r.id, { rel: r, kind: 'single' });
  for (const r of rv.activeAlbums ?? []) if (r && !targets.has(r.id)) targets.set(r.id, { rel: r, kind: 'album' });
  if (!targets.size) return false;
  // 只回放最近 3 个归档年 + 当年未归档周（对手单曲最长寿命约 ≤ 90 周、run 上限 120 周，足够覆盖全部活跃作品）
  const archived: { year: number; weeks: WeekArchive[]; dirty: boolean }[] = [];
  const archYears = Object.keys(charts.archiveUS ?? {}).map((y) => Number(y)).filter((n) => Number.isFinite(n)).sort((a, b) => b - a).slice(0, 3);
  for (const y of archYears) {
    try {
      const ws = getUSArchivedYear(s, y);
      if (ws?.length) archived.push({ year: y, weeks: ws, dirty: false });
    } catch { /* 单个年份解码失败不影响其它年份 */ }
  }
  const owner = new Map<WeekArchive, { year: number; weeks: WeekArchive[]; dirty: boolean }>();
  for (const aw of archived) for (const w of aw.weeks) owner.set(w, aw);
  const all: WeekArchive[] = [];
  const seen = new Set<number>();
  for (const aw of archived) for (const w of aw.weeks) { if (!seen.has(w.absWeek)) { seen.add(w.absWeek); all.push(w); } }
  for (const w of charts.weeklyArchive ?? []) { if (!seen.has(w.absWeek)) { seen.add(w.absWeek); all.push(w); } }
  all.sort((a, b) => a.absWeek - b.absWeek);
  if (!all.length) return false;
  type St = { weeks: number; peak: number; no1: number; everNo1: boolean; total: number; run: { absWeek: number; pos: number; points: number }[]; lastPos: number | null; lastAbs: number; lastPoints: number };
  const states = new Map<string, St>();
  for (const id of targets.keys()) states.set(id, { weeks: 0, peak: 999, no1: 0, everNo1: false, total: 0, run: [], lastPos: null, lastAbs: -9999, lastPoints: 0 });
  const latestAbs = all[all.length - 1].absWeek;
  const latestFields: Record<'single' | 'album', Map<string, { weeks: number; peak: number; lastPos: number | null }>> = { single: new Map(), album: new Map() };
  for (const w of all) {
    const isLatest = w.absWeek === latestAbs;
    for (const kind of ['single', 'album'] as const) {
      const rows = (kind === 'single' ? w.singles : w.albums) ?? [];
      for (const row of rows) {
        if (row.isPlayer) continue;
        const id = row.rivalId ?? row.id;
        const t = targets.get(id);
        if (!t || t.kind !== kind) continue;
        const st = states.get(t.rel.id)!;
        const lastPos = st.lastAbs === w.absWeek - 1 ? st.lastPos : null;
        const pos = row.pos;
        const peak = Math.min(st.peak === 999 ? pos : st.peak, pos);
        const weeks = st.weeks + 1;
        const pts = Math.round(Number.isFinite(row.points) ? row.points : 0);
        if (row.weeks !== weeks || row.peak !== peak || (row.lastPos ?? null) !== lastPos) {
          const ow = owner.get(w);
          if (ow) ow.dirty = true;
        }
        row.weeks = weeks; row.peak = peak; row.lastPos = lastPos;
        st.weeks = weeks; st.peak = peak;
        if (pos === 1) { st.no1 += 1; st.everNo1 = true; }
        st.total += pts; st.lastPos = pos; st.lastAbs = w.absWeek; st.lastPoints = pts;
        st.run.push({ absWeek: w.absWeek, pos, points: pts });
        if (st.run.length > 120) st.run.shift();
        if (isLatest) latestFields[kind].set(t.rel.id, { weeks, peak, lastPos });
      }
    }
  }
  let changed = false;
  for (const { rel } of targets.values()) {
    const st = states.get(rel.id)!;
    if (!st.weeks) continue;
    const lastPos = st.lastAbs === latestAbs ? st.lastPos : null;
    if (rel.weeksOnChart !== st.weeks || rel.peak !== st.peak || (rel.lastPos ?? null) !== lastPos || (rel.run?.length ?? 0) !== st.run.length) changed = true;
    rel.weeksOnChart = st.weeks;
    rel.peak = st.peak;
    rel.weeksAtNo1 = st.no1;
    rel.everNo1 = st.everNo1;
    rel.totalPoints = st.total;
    rel.run = st.run.map((p) => ({ ...p }));
    rel.lastPos = lastPos;
    if (st.lastAbs === latestAbs && st.lastPoints > 0) rel.points = st.lastPoints;
  }
  // 同步实时榜单 s.charts.lastSingles / lastAlbums 的对手行（页面直接展示这两个数组）
  for (const kind of ['single', 'album'] as const) {
    const rows = kind === 'single' ? charts.lastSingles : charts.lastAlbums;
    const fmap = latestFields[kind];
    if (!rows) continue;
    for (const row of rows) {
      if (row.isPlayer) continue;
      const f = fmap.get(row.rivalId ?? row.id) ?? (row.rivalId ? fmap.get(row.rivalId) : undefined);
      if (!f) continue;
      row.weeks = f.weeks; row.peak = f.peak; row.lastPos = f.lastPos;
    }
  }
  // 最近归档年重新压包（当年 weeklyArchive 已是原对象，就地修正即可）
  for (const aw of archived) {
    if (!aw.dirty) continue;
    try {
      charts.archiveUS![String(aw.year)] = encodeUSArchive(aw.year, [...aw.weeks].sort((a, b) => a.absWeek - b.absWeek));
      changed = true;
    } catch { /* ignore */ }
  }
  return changed;
}

/**
 * 旧存档兼容迁移（幂等）：worldVersion < 2 的旧存档（只有 8 家老厂牌）保留全部旧厂牌，并按本次随机目标数量补齐各档位公司、
 * 补齐档位/地区与基本艺人阵容，并为新增公司生成少量初始作品；已并购的旧厂牌不会复活。迁移完成后 worldVersion=2，后续正常并购不会再触发补回。
 * r89：首次读档还会运行 repairRivalChartHistory 修复对手在榜周数 / 走势（只执行一次，结果写入 chartRepairV1 标记）。
 */
export function ensureRivalsUpgraded(s: GameState): boolean {
  const rv = s.rivals;
  if (!rv) return false;
  let repaired = false;
  if (!(rv as any).chartRepairV1) {
    try { repaired = repairRivalChartHistory(s); } catch { repaired = false; }
    (rv as any).chartRepairV1 = true;
  }
  // r100.5：对手单曲强度校准迁移（一次性、幂等）：旧存档里按旧口径生成的在榜对手单曲（紫微星首作、狙击作、圣诞经典除外）
  // 强度 ×0.62 并封顶 1.45——否则读档后旧口径的 1.5–2.3 倍「巨高销量」还要在榜上挂几十周。
  if (rv.singleCalV !== 1) {
    for (const r of rv.activeSingles ?? []) {
      if (r.phenom || r.counter || r.isHoliday) continue;
      r.strength = Math.min(r.strength * RIVAL_SINGLE_STRENGTH_CAL, RIVAL_SINGLE_STRENGTH_MAX);
    }
    rv.singleCalV = 1;
    repaired = true;
  }
  const version = rv.worldVersion ?? 0;
  if (version >= RIVAL_COMPANY_WORLD_VERSION) {
    let changed = repaired;
    for (const l of rv.labels ?? []) {
      if (l.tier == null) { l.tier = rivalLabelTier(l); changed = true; }
      const seed = SEED_BY_ID[l.id];
      if (seed && !l.region) { l.region = seed.region; changed = true; }
    }
    return changed;
  }
  if (!Array.isArray(rv.labels)) rv.labels = [];
  if (!Array.isArray(rv.artists)) rv.artists = [];
  if (!Array.isArray(rv.activeSingles)) rv.activeSingles = [];
  if (!Array.isArray(rv.activeAlbums)) rv.activeAlbums = [];
  const rng = makeRng(((s.seed ?? 1) * 7919 + ((s.date?.absWeek ?? 0) * 131) + 20260413) >>> 0);
  const acquired = new Set((s.acquisitions ?? []).map((a: any) => a.targetId));
  const existedIds = new Set(rv.labels.map((l) => l.id));
  // 1) 老厂牌补档位与地区
  for (const l of rv.labels) {
    const seed = SEED_BY_ID[l.id];
    if (seed) {
      if (l.tier == null) l.tier = seed.tier;
      if (!l.region) l.region = seed.region;
      if (!Number.isFinite(l.prestige)) l.prestige = seed.prestige;
    } else if (l.tier == null) l.tier = rivalLabelTier(l);
  }
  // 2) 补齐缺失的新公司：本次迁移也按随机目标数量补齐（老厂牌全部保留；跳过已在旧存档里被玩家并购掉的种子）
  const newlyAdded: RivalLabel[] = [];
  const migrateCounts = rollRivalCompanyCounts(rng);
  const blockedSeedIds = new Set<string>(existedIds);
  for (const tid of acquired) if (typeof tid === 'string' && tid.startsWith('label:')) blockedSeedIds.add(tid.slice(6));
  for (const tier of RIVAL_COMPANY_TIER_ORDER) {
    const haveExisting = rv.labels.filter((l) => rivalLabelTier(l) === tier).length;
    const need = Math.max(0, migrateCounts[tier] - haveExisting);
    if (need <= 0) continue;
    const pool = shuffledSeedsOfTier(rng, tier, blockedSeedIds).slice(0, need);
    for (const seed of pool) {
      if (blockedSeedIds.has(seed.id)) continue;
      blockedSeedIds.add(seed.id);
      const label: RivalLabel = { id: seed.id, name: seed.name, short: seed.short, color: seed.color, prestige: seed.prestige, albumsWon: 0, bio: seed.bio, tier: seed.tier, region: seed.region };
      rv.labels.push(label);
      newlyAdded.push(label);
      const n = rosterSizeForTier(seed.tier, rng);
      for (let i = 0; i < n; i++) makeRivalArtist(s, rng, label, seed.genres, s.date.year - rng.int(0, 4));
    }
  }
  // 3) 老厂牌阵容补到档位下限（旧版每家约 5–7 人；巨无霸/大型需要更厚的阵容）
  for (const label of rv.labels) {
    const seed = SEED_BY_ID[label.id];
    if (!seed) continue;
    const have = rv.artists.filter((a) => a.labelId === label.id).length;
    const min = ROSTER_MIN[rivalLabelTier(label)];
    for (let i = have; i < min; i++) makeRivalArtist(s, rng, label, seed.genres, s.date.year - rng.int(0, 4));
  }
  // 4) 给新增公司补少量初始作品，避免旧存档读入后新公司全部空白；其余随每周新作自然进入榜单
  for (const label of newlyAdded) {
    const seed = SEED_BY_ID[label.id];
    if (!seed) continue;
    const tier = rivalLabelTier(label);
    const nS = tier === 3 ? 2 : tier === 2 ? 1 : tier === 1 && rng.chance(0.5) ? 1 : 0;
    for (let i = 0; i < nS; i++) {
      const rel = makeRivalRelease(s, rng, 'single', { labelId: label.id, age: rng.int(0, 10) });
      rel.noise = rng.range(0.93, 1.07);
      rv.activeSingles.push(rel);
    }
    const nA = tier === 3 ? 2 : tier === 2 ? 1 : tier === 1 && rng.chance(0.4) ? 1 : 0;
    for (let i = 0; i < nA; i++) {
      const rel = makeRivalRelease(s, rng, 'album', { labelId: label.id, age: rng.int(0, 14) });
      rel.noise = rng.range(0.93, 1.07);
      rv.activeAlbums.push(rel);
    }
  }
  rv.worldVersion = RIVAL_COMPANY_WORLD_VERSION;
  if (!Number.isFinite(rv.dominance)) rv.dominance = 0;
  if (rv.lastCounterAbs == null) rv.lastCounterAbs = -9999;
  return true;
}

/** 新游戏：每局随机抽取各档位公司数量与名单（从 76 家种子公司库中按 4–6 / 8–12 / 17–23 / 27–33 抽取），生成对手艺人、初始在榜作品 */
export function initRivals(s: GameState, rng: Rng): void {
  const counts = rollRivalCompanyCounts(rng);
  const chosenSeeds: RivalLabelSeed[] = [];
  for (const tier of RIVAL_COMPANY_TIER_ORDER) {
    const pool = shuffledSeedsOfTier(rng, tier);
    chosenSeeds.push(...pool.slice(0, Math.min(counts[tier], pool.length)));
  }
  s.rivals.labels = chosenSeeds.map((l) => ({
    id: l.id, name: l.name, short: l.short, color: l.color, prestige: l.prestige, albumsWon: 0, bio: l.bio, tier: l.tier, region: l.region,
  }));
  s.rivals.artists = [];
  s.rivals.activeSingles = [];
  s.rivals.activeAlbums = [];
  s.rivals.worldVersion = RIVAL_COMPANY_WORLD_VERSION;
  s.rivals.dominance = 0;
  s.rivals.lastCounterAbs = -9999;
  s.rivals.singleCalV = 1; // r100.5：新档从生成起就是校准后的单曲强度，迁移不再重复打折

  // 1) 各档位公司初始艺人阵容：巨无霸 10–12 人、大型 6–7 人、中等地区 3–4 人、初创 1–2 人
  for (const label of s.rivals.labels) {
    const seed = SEED_BY_ID[label.id];
    const genres = (seed?.genres ?? ['pop']) as GenreId[];
    const n = rosterSizeForTier(rivalLabelTier(label), rng);
    for (let i = 0; i < n; i++) makeRivalArtist(s, rng, label, genres, s.date.year - rng.int(0, 4));
  }
  // 2) 初始在榜作品池：按 36/28/24/12 的公司档位份额精确配额铺开，让 Hot 100 与 Billboard 200 头尾在开局就是真实量级竞争
  const tierQuota = (total: number): Record<RivalCompanyTier, number> => {
    const q: Record<RivalCompanyTier, number> = { 3: 0, 2: 0, 1: 0, 0: 0 };
    for (const t of RIVAL_COMPANY_TIER_ORDER) q[t] = Math.round(total * RELEASE_TIER_WEIGHT[t] / 100);
    q[0] += total - (q[3] + q[2] + q[1] + q[0]);
    return q;
  };
  const singleQuota = tierQuota(128);
  for (const tier of RIVAL_COMPANY_TIER_ORDER) {
    for (let i = 0; i < singleQuota[tier]; i++) {
      const rel = makeRivalRelease(s, rng, 'single', { age: rng.int(0, 17), tier });
      rel.noise = rng.range(0.93, 1.07);
      s.rivals.activeSingles.push(rel);
    }
  }
  const albumQuota = tierQuota(206);
  for (const tier of RIVAL_COMPANY_TIER_ORDER) {
    for (let i = 0; i < albumQuota[tier]; i++) {
      const rel = makeRivalRelease(s, rng, 'album', { age: rng.int(0, 24), tier });
      rel.noise = rng.range(0.93, 1.07);
      s.rivals.activeAlbums.push(rel);
    }
  }
  // 史前经典节日单曲（1958 前也可以有，冬季回归）
  for (let i = 0; i < 4; i++) {
    const rel = makeRivalRelease(s, rng, 'single', { holiday: true, holidayClassic: true, age: rng.int(20, 200) });
    s.rivals.activeSingles.push(rel);
  }
  for (let i = 0; i < 2; i++) {
    const rel = makeRivalRelease(s, rng, 'album', { holiday: true, holidayClassic: true, age: rng.int(20, 200) });
    s.rivals.activeAlbums.push(rel);
  }
}

/* ------------------------------- r62：对手商业手段 & 盘外招 ------------------------------- */

export interface RivalTacticDef { kind: string; label: string; lo: number; hi: number; weeks: number; weight: number; addLegs?: number; }

/** 对手可用的商业手段池（按作品类型与年代开放）：打折 / 捆绑 / 电台公关 / 豪华再版 / 多版本黑胶 / 混音联动 / 短视频挑战 */
export function rivalTacticOptions(kind: 'single' | 'album', year: number): RivalTacticDef[] {
  const out: RivalTacticDef[] = [];
  if (kind === 'album') {
    out.push({ kind: 'discount', label: '限时打折促销', lo: 1.08, hi: 1.14, weeks: 2, weight: 2 });
    out.push({ kind: 'bundle', label: '巡演 / 周边捆绑', lo: 1.10, hi: 1.16, weeks: 2, weight: 2 });
    out.push({ kind: 'radio', label: '电台重金公关', lo: 1.08, hi: 1.14, weeks: 2, weight: 1.5 });
    if (year >= 1990) out.push({ kind: 'deluxe', label: '豪华再版（加曲 + 新封面）', lo: 1.12, hi: 1.18, weeks: 3, weight: 2.5, addLegs: 0.06 });
    if (year >= 2010) out.push({ kind: 'vinyl', label: '限量多版本黑胶', lo: 1.12, hi: 1.18, weeks: 3, weight: 2, addLegs: 0.04 });
    if (year >= 2013) out.push({ kind: 'viral', label: '短视频挑战赛', lo: 1.12, hi: 1.20, weeks: 2, weight: 2.5 });
  } else {
    out.push({ kind: 'discount', label: '数字单曲限时打折', lo: 1.08, hi: 1.15, weeks: 2, weight: 2 });
    out.push({ kind: 'radio', label: '电台付费公关', lo: 1.08, hi: 1.15, weeks: 2, weight: 2 });
    out.push({ kind: 'bundle', label: '官网签名单曲捆绑', lo: 1.08, hi: 1.14, weeks: 2, weight: 1.5 });
    if (year >= 1980) out.push({ kind: 'remix', label: '合作混音版 / Feat. 助阵', lo: 1.10, hi: 1.17, weeks: 2, weight: 2.5 });
    if (year >= 2013) out.push({ kind: 'viral', label: '短视频舞蹈挑战', lo: 1.12, hi: 1.22, weeks: 2, weight: 2.5 });
  }
  return out;
}

export function pickRivalTactic(kind: 'single' | 'album', year: number, rng: Rng): RivalTacticDef {
  const opts = rivalTacticOptions(kind, year);
  return rng.weighted(opts.map((o) => ({ value: o, weight: o.weight })));
}

function launchRivalTactic(r: RivalRelease, def: RivalTacticDef, absWeek: number, rng: Rng, multOverride?: number): void {
  r.tactic = def.label; r.tacticKind = def.kind;
  r.tacticMult = Math.round((multOverride ?? rng.range(def.lo, def.hi)) * 1000) / 1000;
  r.tacticWeeksLeft = def.weeks;
  r.lastTacticAbs = absWeek;
  if (def.addLegs) {
    r.legs = clamp((r.legs ?? 0) + rng.range(0.02, def.addLegs), 0, 0.85);
    r.legsTau = Math.max(r.legsTau ?? 0, 22);
  }
}

/** 对手针对玩家的盘外招：黑通稿抹黑、电台抢档、对旗下竞品启动捆绑 / 流媒狙击（每 5 周最多一次；公关维护可减轻抹黑伤害） */
function tryRivalDirtyTrick(s: GameState, rng: Rng, dominance: number, absWeek: number): void {
  const rv = s.rivals;
  if (absWeek - (rv.lastDirtyTrickAbs ?? -9999) < 5) return;
  const cands = s.releases.filter((rel) => rel.launched && !rel.editionType && !rel.compilation && rel.category !== 'dvd' && !rel.soldCatalog && rel.releaseAbsWeek <= absWeek && absWeek - rel.releaseAbsWeek <= 12);
  let target: Release | undefined; let bestScore = -1;
  for (const rel of cands) {
    const pos = rel.kind === 'single' ? rel.lastSinglePos : rel.lastAlbumPos;
    if (pos == null || pos > (rel.kind === 'single' ? 40 : 80)) continue;
    const score = (rel.kind === 'single' ? 60 : 110) - pos + (rel.lastMetricsAbsWeek === absWeek ? 15 : 0);
    if (score > bestScore) { bestScore = score; target = rel; }
  }
  if (!target) return;
  const wasNo1 = target.kind === 'single' ? target.lastSinglePos === 1 : target.lastAlbumPos === 1;
  const chance = clamp(0.18 + dominance * 0.42 + (wasNo1 ? 0.12 : 0), 0, 0.72);
  if (!rng.chance(chance)) return;
  const labelPool = rv.labels.filter((l) => rivalLabelTier(l) >= 2);
  const pool = labelPool.length ? labelPool : rv.labels;
  if (!pool.length) return;
  const label = weightedLabelPick(rng, pool);
  const artist = s.artists.find((a) => a.id === target.artistId);
  const trickPool: string[] = ['smear'];
  if (target.kind === 'single') trickPool.push('radio_block');
  trickPool.push('bundle_war', 'bundle_war');
  const trick = rng.pick(trickPool);
  let kindLabel = ''; let newsTitle = ''; let newsText = ''; let summary = ''; let tone: 'bad' | 'drama' | 'info' = 'bad'; let icon = '📰';
  if (trick === 'smear') {
    const anti = !!(s.community?.antiBlackUntil && (s.community.antiBlackUntil[target.artistId] ?? 0) > absWeek);
    const sev = anti ? 0.5 : 1;
    const repDrop = Math.round(1.2 * sev * 10) / 10, heatDrop = Math.round(4 * sev * 10) / 10;
    if (artist) { artist.publicRep = clamp((artist.publicRep ?? 55) - repDrop, 0, 100); artist.buzz = clamp((artist.buzz ?? 20) + 4, 0, 100); }
    target.heat = clamp(target.heat - heatDrop, 6, 100);
    kindLabel = '黑通稿抹黑'; icon = '📰'; tone = 'bad';
    newsTitle = `📰 对手耍盘外招：${label.short} 放通稿抹黑《${target.title}》`;
    summary = `雇营销号与八卦号放出“数据造假 / 抄袭”通稿：${artist?.name ?? '歌手'} 公众口碑 -${repDrop}、话题 +4、《${target.title}》热度 -${heatDrop}${anti ? '（公关维护挡住一半伤害）' : '。'}`;
    newsText = `${label.name} 被指在背后推波助澜：${summary}${anti ? '' : ' 可启动公关维护（粉丝运营）或提升公众口碑来降低后续伤害。'}`;
  } else if (trick === 'radio_block') {
    target.radioMomentum = clamp(target.radioMomentum * 0.9, 0.01, 1.25);
    target.heat = clamp(target.heat - 2, 6, 100);
    kindLabel = '电台抢档'; icon = '📻'; tone = 'bad';
    newsTitle = `📻 对手耍盘外招：${label.short} 抢占电台时段，《${target.title}》电台 momentum -10%`;
    summary = `高价截胡电台黄金时段与播客资源并加码竞品点播：你的《${target.title}》电台 momentum -10%、热度 -2（可用电台拍台 / 高热度作品正面回应）。`;
    newsText = `${label.name} 本周加码电台公关与时段采买，直接挤压《${target.title}》的电台空间：momentum -10%、热度 -2。`;
  } else {
    const comp = (target.kind === 'single' ? rv.activeSingles : rv.activeAlbums).filter((r) => !r.ended && !r.isHoliday && r.points > 0).sort((a, b) => b.points - a.points)[0];
    if (comp) {
      const mult = Math.round(rng.range(1.08, 1.14) * 1000) / 1000;
      const lb = target.kind === 'single' ? '针对性流媒 / 捆绑狙击' : '针对性捆绑 + 折扣狙击';
      launchRivalTactic(comp, { kind: 'bundle_war', label: lb, lo: mult, hi: mult, weeks: 2, weight: 1 }, absWeek, rng, mult);
      kindLabel = lb; icon = '🎯'; tone = 'drama';
      const compArtist = rv.artists.find((a) => a.id === comp.artistId);
      newsTitle = `🎯 对手耍盘外招：${label.short} 用「${lb}」狙击《${target.title}》`;
      summary = `对旗下 ${compArtist?.name ?? '对手歌手'} 的《${comp.title}》启动「${lb}」（未来 2 周榜单点数 ×${mult}），正面狙击你的《${target.title}》。`;
      newsText = `${label.name} 把《${comp.title}》推上前线：${summary} 用更强的作品或宣发压回去，就是最好的回应。`;
    } else {
      target.heat = clamp(target.heat - 3, 6, 100);
      kindLabel = '营销号带节奏'; icon = '📰'; tone = 'bad';
      newsTitle = `📰 对手耍盘外招：${label.short} 买营销号带《${target.title}》节奏`;
      summary = `暂无可调动的同类型竞品，改为买营销号带节奏：《${target.title}》热度 -3。`;
      newsText = summary;
    }
  }
  rv.lastDirtyTrickAbs = absWeek;
  rv.lastDirtyTrickInfo = { absWeek, year: s.date.year, week: s.date.week, labelId: label.id, labelName: label.name, kind: trick, label: kindLabel, targetTitle: target.title, targetReleaseId: target.id, summary };
  news(s, newsTitle, tone, newsText, 'rival', icon);
}

/** 每周刷新对手世界：计算分数、淘汰过气作品、生成新作与新面孔；玩家统治力过高时触发军备竞赛与巨无霸王牌反击 */
/* ------------------------- r1020：历代作品档案 & 大牌发片预警 ------------------------- */

/** r1020：作品结束退池时把生涯条目归档进艺人 works（供歌手榜详情「历代作品」展示） */
function archiveRivalWork(s: GameState, r: RivalRelease): void {
  if (r.isHoliday) return;
  const artist = rivalArtistIndex(s.rivals.artists)?.get(r.artistId);
  if (!artist) return;
  const works = (artist.works ??= []);
  if (works.some((w) => w.id === r.id)) return;
  works.push({
    id: r.id, title: r.title, kind: r.kind, year: r.releaseYear,
    peak: r.peak ?? null, weeks: r.weeksOnChart, no1Weeks: r.weeksAtNo1,
    points: Math.round(r.totalPoints), acclaim: r.acclaim,
  });
  if (works.length > 40) works.splice(0, works.length - 40);
}

export const RIVAL_UPCOMING_LEAD_MIN = 3;
export const RIVAL_UPCOMING_LEAD_MAX = 10;
export const RIVAL_UPCOMING_SINGLE_CAP = 8;
export const RIVAL_UPCOMING_ALBUM_CAP = 4;

/** r1020：规划一条「大牌发片预警」——巨无霸/大型厂牌 + 一线/巨星艺人（号召力还没过气），提前 3–10 周公布 */
function planRivalUpcoming(s: GameState, rng: Rng, kind: 'single' | 'album', existing: RivalUpcoming[]): RivalUpcoming | null {
  const year = s.date.year;
  const bigLabels = s.rivals.labels.filter((l) => rivalLabelTier(l) >= 2);
  if (!bigLabels.length) return null;
  const bigIds = new Set(bigLabels.map((l) => l.id));
  const busy = new Set(existing.filter((u) => u.kind === kind).map((u) => u.artistId));
  const labelById = new Map(bigLabels.map((l) => [l.id, l]));
  const cands: { a: RivalArtist; l: RivalLabel; w: number }[] = [];
  for (const a of s.rivals.artists) {
    if (!bigIds.has(a.labelId) || a.tier < 2 || busy.has(a.id)) continue;
    const vit = clamp(rivalArtistVeteranFactor(a, year), 0.12, 1);
    if (vit < 0.35) continue; // 已经过气的老将不配大牌预警（除非回春期）
    const l = labelById.get(a.labelId)!;
    cands.push({ a, l, w: (a.tier === 3 ? 3 : 1.4) * (0.35 + 0.65 * vit) * (0.7 + clamp(l.prestige, 10, 100) / 100) });
  }
  if (!cands.length) return null;
  const pick = rng.weighted(cands.map((c) => ({ value: c, weight: c.w })));
  const lead = rng.int(RIVAL_UPCOMING_LEAD_MIN, RIVAL_UPCOMING_LEAD_MAX);
  const used = new Set<string>([
    ...s.rivals.activeSingles.map((r) => r.title), ...s.rivals.activeAlbums.map((r) => r.title),
    ...existing.map((u) => u.title), ...s.releases.map((r) => r.title),
  ]);
  const title = kind === 'single'
    ? genSongTitle(rng, { used, lang: 'en', genre: pick.a.genre })
    : genAlbumTitle(rng, { used, lang: 'en', artistName: pick.a.name });
  const hype = clamp(Math.round(32 + pick.a.tier * 13 + (pick.l.prestige - 50) * 0.35 + (pick.a.prodigy ? 8 : 0)), 30, 98);
  return {
    id: `ru${s.seq++}`, kind, artistId: pick.a.id, labelId: pick.l.id, title,
    targetAbsWeek: s.date.absWeek + lead, targetYear: s.date.year, announcedAbsWeek: s.date.absWeek,
    hype, starTier: pick.a.tier,
  };
}

export function refreshRivals(s: GameState, rng: Rng): void {
  ensureRivalsUpgraded(s);
  const year = s.date.year;
  const week = s.date.week;
  const absWeek = s.date.absWeek;
  const refScale = refPointScale(year);
  // r47：玩家已把对手公司全部并购时，行业里只剩玩家——不评分/不生成新作/不触发反击，军备压力按信号 0 自然回落
  const hasRivals = s.rivals.labels.length > 0;
  // 对手 AI：根据玩家上周行业统治力更新军备压力 EMA（r53 响应更快：0.72/0.28），并等比提高对手的投入/竞争力（0% → 最高 +85%）
  const dominanceSignal = hasRivals ? computePlayerDominanceSignal(s) : 0;
  const prevDominance = clamp(Number.isFinite(s.rivals.dominance) ? (s.rivals.dominance as number) : 0, 0, 1);
  const dominance = clamp(prevDominance * 0.72 + dominanceSignal * 0.28, 0, 1);
  s.rivals.dominance = dominance;
  if (!hasRivals) { s.rivals.activeSingles = []; s.rivals.activeAlbums = []; return; }
  const aiBoost = 1 + RIVAL_DOMINANCE_MAX_BOOST * dominance;
  // r47：难度设定里的对手强度系数（轻松 0.88 / 标准 1.00 / 硬核 1.10 / 沙盒 0.95）此前未生效，现统一乘入对手点数基准
  const rivalDiffMult = clamp(DIFFICULTY_DEFS[s.difficulty]?.rivalMult ?? 1, 0.5, 1.5);
  const refScaleAi = refScale * aiBoost * rivalDiffMult;
  // r100.1：Billboard 200 点数 = 专辑消费量（张 / 等效单位），与 Hot 100 单曲点数彻底解耦；
  // 此前用「专辑参考量 / 单曲综合参考点数」换算 albumFactor，r100.1 把 Hot 100 点数校准为真实量级后该比值失真，改为直接用年度专辑参考量。
  const albumRef = refsFor(year).album;
  const albumScaleAi = albumRef * aiBoost * rivalDiffMult;
  // r1019：对手发片改为每周稳定上新后，在池专辑常年在 208–220 张（旧脉冲补货时期均值更低），
  // 头名竞争更充分——实测 Billboard 200 #1 中位 ≈ 1.15×REF_ALBUM，把系数 0.95 → 0.83 拉回 1.0×。
  const albumFactor = 0.83; // 对手专辑基准系数（对应单曲的 0.92）
  const labelPrestige = (labelId: string) => rivalLabelOf(s, labelId)?.prestige ?? 55;
  const singleUsed = new Set<string>(s.rivals.activeSingles.map((r) => r.title));
  const albumUsed = new Set<string>(s.rivals.activeAlbums.map((r) => r.title));

  // 1) 已存在作品的走势（r46：叠加上周结算后的对手竞争力加成 refScaleAi）
  for (const r of s.rivals.activeSingles) {
    if (r.ended) { r.points = 0; continue; }
    r.noise = clamp(r.noise * 0.72 + rng.range(0.9, 1.1) * 0.28, 0.82, 1.18);
    if (!r.isHoliday) {
      // r100.6：动态退热——按上周榜位刷新动量倍率（高位磨榜、跌出榜加速退热），同一周只刷一次
      if (r.retention != null && r.age >= r.peakWeek && r.weeksOnChart > 0 && r.momAdjWeek !== absWeek) {
        r.momentumAdj = nextMomentumAdj(r.momentumAdj, r.lastPos, year, r.retention);
        r.momAdjWeek = absWeek;
      }
      r.points = computeRivalPoints(r, year, week, refScaleAi * (0.94 + labelPrestige(r.labelId) / 600) * 0.92);
    } else {
      r.points = refScaleAi * 0.4 * r.strength * holidayShapeOf(week) * (0.9 + 0.1 * r.noise) * (0.86 + 0.14 * genreFit(r.genre, year));
    }
  }
  for (const r of s.rivals.activeAlbums) {
    if (r.ended) { r.points = 8; continue; }
    r.noise = clamp(r.noise * 0.72 + rng.range(0.9, 1.1) * 0.28, 0.82, 1.18);
    if (!r.isHoliday) {
      r.points = computeRivalPoints(r, year, week, albumScaleAi * (0.94 + labelPrestige(r.labelId) / 600) * albumFactor);
      // 流媒体时代专辑长尾较厚：老专辑靠流媒体仍能留在榜尾；r1029：地板系数 0.15→0.06——旧值把 #100–200
      // 整体压在同一档（实测 #100/#150/#200 同为 0.15–0.17 平线），后 50 名点数拉不开；降到 0.06 后与 2013 年前自然尾部斜率一致。
      if (year >= 2013) r.points = Math.max(r.points, refsFor(year).album * 0.06);
    } else {
      r.points = albumScaleAi * 0.42 * r.strength * holidayShapeOf(week) * (0.9 + 0.1 * r.noise) * (0.86 + 0.14 * genreFit(r.genre, year));
    }
  }

  // 2) 年龄推进与淘汰（在 compute 之后统一 +1，确保发行周 age=0 只结算一次）
  const pruneList = <T extends RivalRelease>(arr: T[], targetActive: number, kind: 'single' | 'album') => {
    for (const r of arr) {
      if (r.ended) continue;
      if (r.isHoliday) continue; // 节日经典永存（仅当季上榜，不参与淘汰与年龄推进）
      // 尾部寿命：在榜末位仍保有约 1–3 千张/份量级的点数（不会出现「第 200 名只卖 1 张」）；r62：常卖盘按长尾衰减延长在榜寿命（最多 +72 周）
      const legs = clamp(r.legs ?? 0, 0, 0.85);
      const tailLife = legs > 0.12 ? Math.min(72, (r.legsTau ?? 24) * 2.0) : 0;
      // r100.7：单曲寿命改按统一曲线的周留存折算（shape 掉到 ~1% 才收摊）：
      // 0.95 → 90 周、0.93 → 67 周、0.90 → 45 周、0.85 → 29 周、0.80 → 21 周。
      // 此前按旧 decayTau×3.8 切寿命（普通单曲 ~ 25 周），把流媒体时代 0.9+ 留存的磨榜单曲提前掐死了。
      const retLife = r.kind === 'single' && r.retention != null
        ? Math.min(110, Math.ceil(Math.log(0.01) / Math.log(clamp(r.retention, 0.55, 0.96))))
        : 0;
      if (r.age >= r.peakWeek + Math.max(r.decayTau * 3.8, tailLife, retLife) + 2) { r.ended = true; r.points = 0; archiveRivalWork(s, r); }
    }
    // 清理太多已结束作品（保留最近有 run 的）
    const ended = arr.filter((r) => r.ended && !r.isHoliday);
    if (ended.length > 80) {
      ended.sort((a, b) => a.releaseAbsWeek - b.releaseAbsWeek);
      const remove = new Set(ended.slice(0, ended.length - 80).map((r) => r.id));
      for (let i = arr.length - 1; i >= 0; i--) if (remove.has(arr[i].id)) arr.splice(i, 1);
    }
    void targetActive; void kind;
  };
  pruneList(s.rivals.activeSingles, 86, 'single');
  pruneList(s.rivals.activeAlbums, 48, 'album');

  // 3) 生成新作（按公司档位份额；使用 aiBoost 后的 refScale 计算发行周点数）
  // r1019：改为「每周稳定上新」——旧逻辑是池子见底才一次性补 20–60 首（脉冲式补货），
  // 导致 Hot 100 #1 点数/单周销量一年里锯齿式大起大落（年初 0.9× → 春季掉到 0.3× → 夏季冲到 1.4×）。
  // 现实唱片工业每周都有新单/新专上架：按「目标池 ÷ 平均在池周数」定周上新配额（单曲约 5 首/周、专辑约 3.5 张/周），
  // 只有池子真正跌破警戒线（88% / 72%）时才额外补货，保证榜单纵深不塌。
  const activeSingles = () => s.rivals.activeSingles.filter((r) => !r.ended).length;
  const activeAlbums = () => s.rivals.activeAlbums.filter((r) => !r.ended).length;
  const targetSingles = 140;
  const targetAlbums = 208;
  const curS = activeSingles();
  const curA = activeAlbums();
  let quotaSingles = 3 + (rng.chance(0.3) ? 1 : 0);
  if (curS < targetSingles * 0.88) quotaSingles += 3;
  if (curS < targetSingles * 0.72) quotaSingles += 6;
  let quotaAlbums = 2 + (rng.chance(0.5) ? 1 : 0);
  if (curA < targetAlbums * 0.9) quotaAlbums += 2;
  if (curA < targetAlbums * 0.78) quotaAlbums += 4;

  // r1020：大牌发片预警到期落地——先吃掉当周到期的预告（固定艺人/标题），剩余配额才走随机发片，每周总上新量不变
  const upAll = (s.rivals.upcoming ??= []);
  const validUpcoming = upAll.filter((u) => s.rivals.labels.some((l) => l.id === u.labelId) && s.rivals.artists.some((a) => a.id === u.artistId && a.labelId === u.labelId));
  const dueUpcoming = validUpcoming.filter((u) => u.targetAbsWeek <= absWeek).sort((a, b) => a.targetAbsWeek - b.targetAbsWeek);
  s.rivals.upcoming = validUpcoming.filter((u) => u.targetAbsWeek > absWeek);
  const dueSingles = dueUpcoming.filter((u) => u.kind === 'single');
  const dueAlbums = dueUpcoming.filter((u) => u.kind === 'album');

  let newSingles: RivalRelease[] = [];
  for (const u of dueSingles) {
    const rel = makeRivalRelease(s, rng, 'single', { labelId: u.labelId, artistId: u.artistId, title: u.title });
    rel.age = 0;
    rel.noise = rng.range(0.95, 1.05);
    rel.points = computeRivalPoints(rel, year, week, refScaleAi * (0.94 + labelPrestige(rel.labelId) / 600) * 0.92);
    s.rivals.activeSingles.push(rel);
    newSingles.push(rel);
  }
  let newAlbums: RivalRelease[] = [];
  for (const u of dueAlbums) {
    const rel = makeRivalRelease(s, rng, 'album', { labelId: u.labelId, artistId: u.artistId, title: u.title });
    rel.age = 0;
    rel.noise = rng.range(0.95, 1.055);
    rel.points = computeRivalPoints(rel, year, week, albumScaleAi * (0.94 + labelPrestige(rel.labelId) / 600) * albumFactor);
    if (year >= 2013) rel.points = Math.max(rel.points, refsFor(year).album * 0.15);
    s.rivals.activeAlbums.push(rel);
    newAlbums.push(rel);
  }
  const quotaSinglesLeft = Math.max(0, quotaSingles - dueSingles.length);
  for (let i = 0; i < quotaSinglesLeft; i++) {
    const rel = makeRivalRelease(s, rng, 'single');
    rel.age = 0;
    rel.noise = rng.range(0.95, 1.05);
    rel.points = computeRivalPoints(rel, year, week, refScaleAi * (0.94 + labelPrestige(rel.labelId) / 600) * 0.92);
    s.rivals.activeSingles.push(rel);
    newSingles.push(rel);
  }
  const quotaAlbumsLeft = Math.max(0, quotaAlbums - dueAlbums.length);
  for (let i = 0; i < quotaAlbumsLeft; i++) {
    const rel = makeRivalRelease(s, rng, 'album');
    rel.age = 0;
    rel.noise = rng.range(0.95, 1.055);
    rel.points = computeRivalPoints(rel, year, week, albumScaleAi * (0.94 + labelPrestige(rel.labelId) / 600) * albumFactor);
    if (year >= 2013) rel.points = Math.max(rel.points, refsFor(year).album * 0.15);
    s.rivals.activeAlbums.push(rel);
    newAlbums.push(rel);
  }
  void singleUsed; void albumUsed;

  // 3.4) r1020：继续排下一批「大牌发片预警」（提前 3–10 周公布；到期在 3) 里落地）
  {
    const upNow = s.rivals.upcoming;
    const upS = upNow.filter((u) => u.kind === 'single').length;
    const upA = upNow.filter((u) => u.kind === 'album').length;
    const announce = (u: RivalUpcoming) => {
      upNow.push(u);
      const artist = s.rivals.artists.find((a) => a.id === u.artistId);
      const label = s.rivals.labels.find((l) => l.id === u.labelId);
      const d = releaseDateInfo(s, u.targetAbsWeek);
      const kcn = u.kind === 'single' ? '单曲' : '专辑';
      news(s, `📅 发片预警：${label?.short ?? '大厂'} ${artist?.name ?? '顶流'} 新${kcn}《${u.title}》定档 ${d.iso}`, 'info',
        `${label?.name ?? ''} 官宣 ${artist?.name ?? ''} 的${kcn}《${u.title}》将于 ${d.iso} 发行（还有 ${Math.max(1, u.targetAbsWeek - absWeek)} 周），业内期待度 ${u.hype}%${u.starTier >= 3 ? '——顶流大牌发片，档期撞车要小心' : ''}。`, 'rival', '📅');
    };
    // r1020：预告排期用独立随机流（由周数 + seq 派生），不打乱原有对手生成的主随机流
    const upRng = makeRng((Math.imul(absWeek + 1, 2654435761) ^ Math.imul(s.seq + 1, 40503)) >>> 0);
    if (upS < RIVAL_UPCOMING_SINGLE_CAP && upRng.chance(0.45)) {
      const u = planRivalUpcoming(s, upRng, 'single', upNow);
      if (u) announce(u);
    }
    if (upA < RIVAL_UPCOMING_ALBUM_CAP && upRng.chance(0.32)) {
      const u = planRivalUpcoming(s, upRng, 'album', upNow);
      if (u) announce(u);
    }
  }

  // 3.5) r53 对手 AI 争冠体系：当玩家作品逼近/占据榜首时，巨无霸（或大型）公司按玩家本周最高榜分定标派出「王牌狙击作」，
  //      对手头牌分数会紧贴甚至压过玩家当前最高分——No.1 必须靠真正的大热作品去争，也无法靠一首歌长期霸榜。
  const counterRelIds = new Set<string>();
  const playerThreatOf = (kind: 'single' | 'album'): { pts: number; title: string; genre?: GenreId } => {
    let best: { pts: number; title: string; genre?: GenreId } = { pts: 0, title: '' };
    for (const rel of s.releases) {
      if (rel.kind !== kind || !rel.launched) continue;
      if (kind === 'album' && rel.category === 'dvd') continue;
      if (kind === 'single' && rel.recurrent) continue;
      if (rel.lastMetricsAbsWeek === absWeek && (rel.metrics?.points ?? 0) > best.pts) best = { pts: rel.metrics.points, title: rel.title, genre: rel.genre };
    }
    if (best.pts > 1) return best;
    // 本周没有新指标（例如进入停更阶段的旧作）：退回上周榜单里的玩家最高条目
    const rows = kind === 'single' ? (s.charts?.lastSingles ?? []) : (s.charts?.lastAlbums ?? []);
    for (const r of rows) if (isPlayerRow(r) && r.points > best.pts) best = { pts: r.points, title: r.title, genre: r.genre as GenreId };
    return best;
  };
  const topRivalPts = (kind: 'single' | 'album') => {
    const arr = kind === 'single' ? s.rivals.activeSingles : s.rivals.activeAlbums;
    let top = 0;
    for (const r of arr) if (!r.ended && r.points > top) top = r.points;
    return top;
  };
  const playerMega = (kind: 'single' | 'album'): boolean => {
    let bestPts = 0; let bestRel: Release | undefined;
    for (const rel of s.releases) {
      if (rel.kind !== kind || !rel.launched) continue;
      if (kind === 'album' && rel.category === 'dvd') continue;
      if (kind === 'single' && rel.recurrent) continue;
      if (rel.lastMetricsAbsWeek === absWeek && (rel.metrics?.points ?? 0) > bestPts) { bestPts = rel.metrics.points; bestRel = rel; }
    }
    const artist = bestRel ? s.artists.find((a) => a.id === bestRel!.artistId) : undefined;
    return !!artist && ((artist.fans ?? 0) >= 10_000_000 || (artist.fame ?? 0) >= 85);
  };
  const giants = labelsOfTier(s.rivals.labels, 3);
  const larges = labelsOfTier(s.rivals.labels, 2);
  const trySnipe = (kind: 'single' | 'album') => {
    const threat = playerThreatOf(kind);
    if (threat.pts <= 0) return;
    const mega = playerMega(kind); // r95：千万粉 / 顶流大牌发专，巨头更愿意派王牌撞档——大牌更容易被“砸”下冠军（仅 1 周冠专）
    const rivalTop = topRivalPts(kind);
    const lastChartTop = kind === 'single' ? s.charts?.lastSingles?.[0] : s.charts?.lastAlbums?.[0];
    const playerWasNo1 = isPlayerRow(lastChartTop);
    // 玩家作品已逼近或压过对手当前头牌（或长期统治力极高）时才会触发狙击
    const threatening = threat.pts >= rivalTop * (playerWasNo1 ? 0.86 : 0.92) || dominance >= 0.55;
    if (!threatening) return;
    const lastKindAbs = kind === 'single'
      ? (s.rivals.lastCounterSingleAbs ?? s.rivals.lastCounterAbs ?? -9999)
      : (s.rivals.lastCounterAlbumAbs ?? s.rivals.lastCounterAbs ?? -9999);
    const cd = mega ? 1 : (playerWasNo1 ? 1 : 2); // 玩家霸榜 / 大牌发专时对手每周都可能加码；否则隔 2 周
    if (absWeek - lastKindAbs < cd) return;
    const snipeChance = clamp(0.58 + dominance * 0.32 + (playerWasNo1 ? 0.2 : 0) + (mega ? 0.16 : 0), 0.58, mega ? 0.98 : 0.97);
    if (!rng.chance(snipeChance)) return;
    const hotGenre = threat.genre;
    let pool = giants.length ? giants : larges;
    const matchG = hotGenre ? giants.filter((l) => genreAffinity(SEED_BY_ID[l.id]?.genres ?? [], hotGenre) >= 0.5) : [];
    const matchL = hotGenre ? larges.filter((l) => genreAffinity(SEED_BY_ID[l.id]?.genres ?? [], hotGenre) >= 0.5) : [];
    if (matchG.length) pool = matchG;
    else if (matchL.length) pool = matchL;
    if (!pool.length) return;
    const label = weightedLabelPick(rng, pool);
    const rel = makeRivalRelease(s, rng, kind, { labelId: label.id, counter: true });
    rel.age = 0;
    rel.peakWeek = 0; // 狙击作发行当周即达峰，直接与玩家本周最高分对撞
    rel.noise = rng.range(1.0, 1.035);
    rel.decayTau = rng.range(6.5, 10.5);
    // 目标榜分 = 压过玩家当前最高分（大牌撞档 8%–22%；普通 4.5%–12%），同时不低于对手现有头牌
    const target = Math.max(threat.pts * rng.range(mega ? 1.08 : 1.045, mega ? 1.22 : 1.12), rivalTop * 1.02);
    const prestigeF = 0.94 + labelPrestige(label.id) / 600;
    const kindBase = kind === 'single' ? refScaleAi : albumScaleAi;
    const kindFactor = kind === 'single' ? 0.92 : albumFactor;
    const gf2 = 0.86 + 0.14 * genreFit(rel.genre, year);
    const base = kindBase * prestigeF * kindFactor * gf2 * rel.noise;
    rel.strength = clamp(target / Math.max(1, base), 0.9, 6.5);
    const pts = computeRivalPoints(rel, year, week, kindBase * prestigeF * kindFactor);
    rel.points = kind === 'album' && year >= 2013 ? Math.max(pts, refsFor(year).album * 0.15) : pts;
    if (kind === 'single') { s.rivals.activeSingles.push(rel); newSingles.push(rel); }
    else { s.rivals.activeAlbums.push(rel); newAlbums.push(rel); }
    s.rivals.lastCounterAbs = absWeek;
    if (kind === 'single') s.rivals.lastCounterSingleAbs = absWeek; else s.rivals.lastCounterAlbumAbs = absWeek;
    counterRelIds.add(rel.id);
    const lastNews = s.rivals.lastCounterNewsAbs ?? -9999;
    if (absWeek - lastNews >= 2 || mega) {
      s.rivals.lastCounterNewsAbs = absWeek;
      const artist = s.rivals.artists.find((a) => a.id === rel.artistId);
      news(s, `⚔️ 巨头狙击：${label.short} 推出 ${artist?.name ?? '顶流歌手'} 王牌新${kind === 'single' ? '单曲' : '专辑'}《${rel.title}》`, 'info',
        mega
          ? `${label.name} 集结顶级制作、电台与流媒体资源，趁你的千万粉大牌《${threat.title}》发${kind === 'single' ? '单曲' : '专辑'}派顶流王牌《${rel.title}》正面对撞：目标压过你当前最高榜分，大牌稍有不慎就会被砸到只拿一周冠军。`
          : `${label.name} 集结顶级制作、电台与流媒体资源正面狙击：《${rel.title}》被业内视为本周冲冠的头号种子，直接瞄准你的《${threat.title}》。`, 'rival', '⚔️');
    }
  };
  trySnipe('single');
  trySnipe('album');

  // 3.6) r62：对手商业手段——递减已有的手段周数，并让部分在榜作品启动新的手段（打折 / 再版 / 混音 / 短视频 / 电台公关 / 捆绑）
  for (const r of [...s.rivals.activeSingles, ...s.rivals.activeAlbums]) {
    if ((r.tacticWeeksLeft ?? 0) > 0) {
      r.tacticWeeksLeft = (r.tacticWeeksLeft ?? 0) - 1;
      if (r.tacticWeeksLeft <= 0) { r.tacticWeeksLeft = 0; r.tactic = undefined; r.tacticMult = undefined; r.tacticKind = undefined; }
    }
  }
  {
    const maxNewTactics = 2 + (year >= 2013 ? 1 : 0) + (dominance >= 0.5 ? 1 : 0);
    const tactPool = [...s.rivals.activeSingles, ...s.rivals.activeAlbums].filter((r) =>
      !r.ended && !r.isHoliday && !counterRelIds.has(r.id) && r.age >= 1 &&
      r.age <= (r.kind === 'album' ? 36 : 22) && (r.tacticWeeksLeft ?? 0) <= 0 &&
      absWeek - (r.lastTacticAbs ?? -9999) >= 7 && (r.points ?? 0) > 0);
    for (let n = 0; n < maxNewTactics && tactPool.length > 0; n++) {
      if (!rng.chance(0.74)) break;
      const picked = rng.weighted(tactPool.map((r) => {
        const tier = rivalLabelTier(rivalLabelOf(s, r.labelId) ?? { id: r.labelId, prestige: 50 } as RivalLabel);
        return { value: r, weight: Math.max(1, r.points) * (1 + tier * 0.35) * (r.legs && r.legs >= 0.4 ? 0.7 : 1) };
      }));
      const idx = tactPool.indexOf(picked);
      if (idx >= 0) tactPool.splice(idx, 1);
      if (!rng.chance(0.82)) continue;
      const def = pickRivalTactic(picked.kind, year, rng);
      launchRivalTactic(picked, def, absWeek, rng);
      const lbl = rivalLabelOf(s, picked.labelId);
      const art = s.rivals.artists.find((a) => a.id === picked.artistId);
      const labelTier = lbl ? rivalLabelTier(lbl) : 0;
      if (absWeek - (s.rivals.lastTacticNewsAbs ?? -9999) >= 4 && (labelTier >= 2 || picked.points > (picked.kind === 'album' ? albumScaleAi : refScaleAi) * 0.42)) {
        s.rivals.lastTacticNewsAbs = absWeek;
        news(s, `🎯 对手出手：${lbl?.short ?? '对手厂牌'} 为《${picked.title}》推出「${def.label}」`, 'drama',
          `${lbl?.name ?? '对手厂牌'} 为 ${art?.name ?? '旗下歌手'} 的${picked.kind === 'single' ? '单曲' : '专辑'}《${picked.title}》启动「${def.label}」：未来 ${def.weeks} 周榜单点数 ×${(picked.tacticMult ?? 1).toFixed(2)}${def.addLegs ? '，并进一步拉长专辑长尾（更常卖）' : ''}。对手不仅会发片，也会用商业手段保榜、续命。`, 'rival', '🎯');
      }
    }
  }

  // 3.7) r62：对手盘外招——当你的厂牌统治力上升 / 作品在榜前列时，对手会抹黑、抢电台或捆绑狙击
  tryRivalDirtyTrick(s, rng, dominance, absWeek);

  // 4) 节日经典：每年秋末确保对手拥有足够的节日名曲
  const holidaySingles = s.rivals.activeSingles.filter((r) => r.isHoliday).length;
  if (week >= 43 && week <= 48 && holidaySingles < 6 && rng.chance(0.7)) {
    const rel = makeRivalRelease(s, rng, 'single', { holiday: true, holidayClassic: true });
    rel.age = 30;
    rel.points = refScaleAi * 0.42 * rel.strength * holidayShapeOf(week) * (0.86 + 0.14 * genreFit(rel.genre, year));
    s.rivals.activeSingles.push(rel);
    news(s, `🎄 ${rel.title !== '' ? (s.rivals.labels.find((l) => l.id === rel.labelId)?.short ?? '') : ''} 推出圣诞单曲《${rel.title}》`, 'info', `${rivalArtistName(s, rel.artistId)} 的节日新单《${rel.title}》赶在节日季发行，直奔节日榜单。`, 'rival', '🎁');
  }
  const holidayAlbums = s.rivals.activeAlbums.filter((r) => r.isHoliday).length;
  if (week >= 44 && week <= 48 && holidayAlbums < 4 && rng.chance(0.5)) {
    const rel = makeRivalRelease(s, rng, 'album', { holiday: true, holidayClassic: true });
    rel.age = 30;
    s.rivals.activeAlbums.push(rel);
  }

  // 5) 全部作品 age + 1（含新生成的？新生成的 age 从 0 开始，下周变 1；已存在的也 +1）
  for (const r of s.rivals.activeSingles) if (!r.ended && !r.isHoliday) r.age += 1;
  for (const r of s.rivals.activeAlbums) if (!r.ended && !r.isHoliday) r.age += 1;

  // 6) 新闻：偶尔报道对手重磅新作（r46：门槛提高，只有真正顶级强度的新作才上新闻；反击新作与紫微星走专属新闻）
  for (const rel of [...newSingles, ...newAlbums]) {
    if (!rel.phenom || counterRelIds.has(rel.id)) continue;
    const label = s.rivals.labels.find((l) => l.id === rel.labelId);
    const artist = s.rivals.artists.find((a) => a.id === rel.artistId);
    news(s, `🌟 天降紫微星！${label?.short ?? '小厂'} 天才新人 ${artist?.name ?? '神秘新人'} 首${rel.kind === 'single' ? '单' : '专'}《${rel.title}》横空出世`, 'good',
      `${label?.name ?? '小公司'} 签下的素人新人 ${artist?.name ?? ''} 一鸣惊人：首${rel.kind === 'single' ? '支单曲' : '张专辑'}《${rel.title}》口碑与热度炸裂，大厂牌纷纷侧目；小公司也能天降紫微星！`, 'rival', '🌟');
  }
  for (const rel of newSingles) {
    // r100.5：单曲强度已按 RIVAL_SINGLE_STRENGTH_CAL 校准，「重磅新单」新闻线同比例下调（仍等价旧口径 1.05）
    if (rel.strength > 1.05 * RIVAL_SINGLE_STRENGTH_CAL && rng.chance(0.45) && !counterRelIds.has(rel.id) && !rel.phenom) {
      const label = s.rivals.labels.find((l) => l.id === rel.labelId);
      const artist = s.rivals.artists.find((a) => a.id === rel.artistId);
      news(s, `🎙️ ${label?.short ?? '对手厂牌'} 推出 ${artist?.name ?? '神秘歌手'} 新单《${rel.title}》`, 'info', `${label?.name ?? ''} 旗下${artist?.tier === 3 ? '巨星' : '当红'}艺人 ${artist?.name ?? ''} 发布全新单曲《${rel.title}》，来势汹汹。`, 'rival', '📻');
    }
  }
  void singleUsed; void albumUsed; void newSingles; void newAlbums;
}

