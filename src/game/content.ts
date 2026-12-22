/* 游戏内容数据：主题、录音棚、制作方式、乐评媒体、职员与办公室定义 */
import { GenreId, ProjectApproach, RoleId, DivisionId } from './types';

/* --------------------------------- 主题 --------------------------------- */

export interface ThemeDef {
  name: string;
  desc: string;
  synergy: GenreId[];
  holiday?: boolean;
}

export const THEMES: ThemeDef[] = [
  { name: '爱情', desc: '心动、热恋与甜蜜告白——流行乐永恒的主题。', synergy: ['pop', 'rnb', 'soul', 'disco', 'synthpop', 'latin', 'funk', 'kpop', 'jpop', 'citypop', 'smoothjazz', 'reggaeton', 'swing'] },
  { name: '失恋', desc: '心碎、遗憾与放手的瞬间，最容易写出扎心副歌。', synergy: ['pop', 'rnb', 'soul', 'folk', 'country', 'rock', 'punk', 'synthpop', 'blues', 'emo'] },
  { name: '青春', desc: '校园、初恋、莽撞与长大成人。', synergy: ['pop', 'punk', 'rock', 'synthpop', 'country', 'hiphop', 'edm', 'indie', 'emo', 'kpop', 'jpop', 'rockabilly'] },
  { name: '反叛', desc: '对规则说不，把愤怒写成口号。', synergy: ['rock', 'punk', 'metal', 'hiphop', 'grunge', 'reggae', 'rockabilly', 'altrock', 'emo', 'trap'] },
  { name: '派对', desc: '舞池、霓虹与彻夜不眠。', synergy: ['disco', 'funk', 'edm', 'synthpop', 'hiphop', 'latin', 'pop', 'swing', 'house', 'kpop', 'reggaeton'] },
  { name: '公路', desc: '引擎声、车窗与远方的地平线。', synergy: ['country', 'rock', 'folk', 'metal', 'grunge', 'americana', 'bluegrass', 'rockabilly', 'blues'] },
  { name: '都市', desc: '深夜街头、地铁与一个人的霓虹。', synergy: ['synthpop', 'rnb', 'jazz', 'hiphop', 'funk', 'disco', 'pop', 'citypop', 'smoothjazz', 'house', 'kpop', 'trap'] },
  { name: '自我探索', desc: '我是谁？我要去哪里？写给成长中的自己。', synergy: ['folk', 'rock', 'rnb', 'soul', 'hiphop', 'metal', 'grunge', 'punk', 'blues', 'altrock', 'indie', 'emo', 'americana'] },
  { name: '时代呼声', desc: '战争、平权、社会议题——让音乐成为时代的注脚。', synergy: ['folk', 'rock', 'soul', 'hiphop', 'punk', 'grunge', 'metal', 'reggae', 'blues', 'gospel', 'americana', 'classical', 'emo'] },
  { name: '夏日', desc: '海风、汽水、海滩与无忧无虑的假期。', synergy: ['pop', 'country', 'reggae', 'latin', 'edm', 'disco', 'synthpop', 'citypop', 'reggaeton', 'jpop', 'house', 'kpop'] },
  { name: '怀旧', desc: '旧照片、老街道与回不去的黄金年代。', synergy: ['country', 'jazz', 'folk', 'synthpop', 'soul', 'pop', 'swing', 'citypop', 'jpop', 'blues', 'rockabilly', 'bluegrass', 'smoothjazz'] },
  { name: '梦境', desc: '超现实的意象与潜意识里的旋律。', synergy: ['synthpop', 'edm', 'jazz', 'pop', 'folk', 'classical', 'citypop', 'smoothjazz', 'house'] },
  { name: '信仰与救赎', desc: '福音、祈祷与灵魂的安宁。', synergy: ['soul', 'reggae', 'country', 'rnb', 'folk', 'gospel', 'classical', 'bluegrass'] },
  { name: '奇幻', desc: '史诗、神话与另一个世界。', synergy: ['metal', 'synthpop', 'edm', 'rock', 'classical', 'jpop', 'kpop'] },
  { name: '告别', desc: '写给离开的人，也写给过去的自己。', synergy: ['pop', 'rnb', 'folk', 'country', 'soul', 'rock', 'classical', 'emo', 'citypop', 'blues'] },
  { name: '节日', desc: '圣诞与新年——平时不温不火，每年 11–12 月自动回榜暴涨！', synergy: ['pop', 'rnb', 'soul', 'country', 'jazz', 'synthpop', 'rock', 'funk', 'gospel', 'swing', 'smoothjazz', 'jpop', 'kpop'], holiday: true },
  { name: '友情', desc: '一起长大、并肩闯荡，也吵不散的兄弟与闺蜜。', synergy: ['pop', 'rock', 'country', 'folk', 'hiphop', 'punk', 'reggae', 'indie', 'bluegrass', 'swing', 'jpop', 'kpop'] },
  { name: '暗恋', desc: '没说出口的喜欢，全藏在歌词和眼神里。', synergy: ['pop', 'rnb', 'folk', 'synthpop', 'soul', 'latin', 'indie', 'jpop', 'kpop', 'citypop', 'emo'] },
  { name: '初恋', desc: '第一次心动与笨拙的告白，连呼吸都小心翼翼。', synergy: ['pop', 'synthpop', 'country', 'rnb', 'soul', 'disco', 'rockabilly', 'jpop', 'kpop', 'indie'] },
  { name: '校园', desc: '课桌、操场、走廊里擦肩而过的身影。', synergy: ['pop', 'punk', 'rock', 'folk', 'hiphop', 'synthpop', 'country', 'indie', 'emo', 'jpop', 'kpop'] },
  { name: '毕业', desc: '散伙饭、同学录与各奔东西的夏天。', synergy: ['pop', 'rock', 'folk', 'punk', 'hiphop', 'country', 'indie', 'emo', 'jpop', 'altrock'] },
  { name: '成长', desc: '从莽撞少年到学会告别，把眼泪咽下去继续走。', synergy: ['pop', 'rock', 'folk', 'rnb', 'soul', 'hiphop', 'grunge', 'indie', 'emo', 'altrock', 'kpop', 'jpop'] },
  { name: '治愈', desc: '温柔的嗓音与慢拍，给疲惫的人一个拥抱。', synergy: ['folk', 'pop', 'rnb', 'soul', 'jazz', 'synthpop', 'smoothjazz', 'indie', 'classical', 'gospel', 'blues', 'jpop', 'citypop'] },
  { name: '孤独', desc: '一个人吃饭、听歌、看城市亮灯。', synergy: ['folk', 'rnb', 'jazz', 'synthpop', 'grunge', 'soul', 'hiphop', 'blues', 'emo', 'indie', 'trap', 'citypop', 'smoothjazz'] },
  { name: '亲情', desc: '写给父母、孩子与家的歌，笨拙却滚烫的爱。', synergy: ['country', 'folk', 'soul', 'pop', 'rock', 'rnb', 'gospel', 'bluegrass', 'americana', 'jpop'] },
  { name: '童年', desc: '老屋、蝉鸣与回不去的暑假。', synergy: ['folk', 'pop', 'country', 'jazz', 'synthpop', 'grunge', 'bluegrass', 'jpop', 'classical'] },
  { name: '梦想', desc: '小人物的大野心与不服输的执念。', synergy: ['rock', 'pop', 'hiphop', 'edm', 'punk', 'metal', 'soul', 'country', 'indie', 'kpop', 'jpop', 'house', 'trap'] },
  { name: '励志', desc: '跌倒再爬起来的战歌，副歌一响全场跟唱。', synergy: ['pop', 'rock', 'edm', 'hiphop', 'punk', 'soul', 'metal', 'kpop', 'jpop', 'gospel', 'house'] },
  { name: '奋斗', desc: '加班、房租与在大城市打拼的日日夜夜。', synergy: ['hiphop', 'rock', 'folk', 'pop', 'punk', 'country', 'trap', 'house', 'indie', 'kpop'] },
  { name: '职场', desc: '西装、咖啡、会议室里的暗流与升职加薪。', synergy: ['synthpop', 'pop', 'hiphop', 'rock', 'jazz', 'funk', 'citypop', 'smoothjazz', 'trap'] },
  { name: '金钱', desc: '暴富、欲望与纸醉金迷，钞票在空中飞舞。', synergy: ['hiphop', 'funk', 'disco', 'pop', 'rnb', 'edm', 'trap', 'house', 'kpop'] },
  { name: '夜生活', desc: '凌晨三点还不想回家，霓虹灯下继续摇摆。', synergy: ['edm', 'disco', 'funk', 'hiphop', 'synthpop', 'pop', 'latin', 'house', 'smoothjazz', 'citypop', 'trap', 'reggaeton', 'swing', 'kpop'] },
  { name: '微醺', desc: '举杯、宿醉与酒后吐出的真心话。', synergy: ['country', 'rock', 'jazz', 'folk', 'pop', 'soul', 'funk', 'blues', 'smoothjazz', 'swing', 'americana'] },
  { name: '旅行', desc: '背包、火车与未知的下一站。', synergy: ['folk', 'country', 'pop', 'rock', 'reggae', 'latin', 'indie', 'citypop', 'americana', 'jpop'] },
  { name: '秋天', desc: '落叶、围巾与渐凉的风，适合想念一个人。', synergy: ['folk', 'country', 'pop', 'rock', 'jazz', 'rnb', 'americana', 'bluegrass', 'indie', 'classical'] },
  { name: '冬天', desc: '围炉、热饮与漫长的夜，哈出的白气都是歌。', synergy: ['folk', 'pop', 'jazz', 'rnb', 'synthpop', 'rock', 'classical', 'gospel', 'smoothjazz', 'indie'] },
  { name: '雨夜', desc: '窗外的雨和没接的电话，潮湿的心事慢慢发酵。', synergy: ['rnb', 'jazz', 'synthpop', 'folk', 'pop', 'soul', 'citypop', 'smoothjazz', 'indie', 'blues', 'emo'] },
  { name: '海边', desc: '潮汐、沙滩与咸咸的风，把烦恼都交给浪花。', synergy: ['pop', 'country', 'reggae', 'latin', 'folk', 'disco', 'edm', 'citypop', 'reggaeton', 'jpop', 'house', 'kpop'] },
  { name: '宇宙', desc: '星尘、火箭与渺小的我们，向银河发送一封情书。', synergy: ['synthpop', 'edm', 'rock', 'metal', 'pop', 'folk', 'classical', 'house', 'indie', 'jpop'] },
  { name: '未来', desc: '赛博都市、机器人与数字时代的爱与疏离。', synergy: ['synthpop', 'edm', 'hiphop', 'pop', 'metal', 'rnb', 'house', 'trap', 'kpop', 'jpop', 'citypop'] },
  { name: '神话', desc: '英雄、神明与古老传说，雷霆与烈火中的史诗。', synergy: ['metal', 'rock', 'synthpop', 'edm', 'folk', 'classical', 'jpop', 'kpop'] },
  { name: '战争与和平', desc: '炮火、离别与对和平的呐喊，写给每一个普通人。', synergy: ['folk', 'rock', 'metal', 'punk', 'soul', 'hiphop', 'grunge', 'blues', 'gospel', 'classical', 'americana'] },
  { name: '复仇', desc: '被背叛之后，把疼痛磨成锋利的武器。', synergy: ['pop', 'rock', 'hiphop', 'punk', 'metal', 'rnb', 'synthpop', 'trap', 'emo', 'altrock', 'blues'] },
  { name: '黑色幽默', desc: '用玩笑拆穿荒诞世界，笑着笑着就沉默了。', synergy: ['punk', 'hiphop', 'rock', 'pop', 'folk', 'grunge', 'indie', 'trap', 'swing'] },
  { name: '秘密', desc: '不能说出口的真相、谎言与藏在抽屉里的信。', synergy: ['rnb', 'pop', 'synthpop', 'jazz', 'soul', 'folk', 'emo', 'citypop', 'smoothjazz', 'indie'] },
  { name: '重生', desc: '跌到谷底之后的涅槃，灰烬里重新开出花。', synergy: ['pop', 'rock', 'soul', 'rnb', 'edm', 'hiphop', 'metal', 'gospel', 'house', 'indie', 'kpop', 'blues'] },
  { name: '女性力量', desc: '独立、自信、不被定义，把偏见唱成勋章。', synergy: ['pop', 'rnb', 'hiphop', 'rock', 'soul', 'punk', 'latin', 'kpop', 'jpop', 'house', 'reggaeton'] },
  { name: '彩虹', desc: '爱与尊严不分性别，每一道颜色都值得被看见。', synergy: ['pop', 'soul', 'rnb', 'folk', 'punk', 'disco', 'reggae', 'hiphop', 'kpop', 'jpop', 'house', 'indie', 'gospel'] },
  { name: '故乡', desc: '小城、老树、车站与回不去的家。', synergy: ['folk', 'country', 'rock', 'pop', 'hiphop', 'soul', 'americana', 'bluegrass', 'blues', 'jpop'] },
  { name: '网络时代', desc: '热搜、点赞、已读不回，屏幕背后的热闹与孤独。', synergy: ['synthpop', 'hiphop', 'pop', 'edm', 'punk', 'rnb', 'indie', 'trap', 'house', 'kpop', 'jpop', 'citypop'] },
  { name: '社恐', desc: '不想出门、不想接电话，脑内已经演完一出大戏。', synergy: ['folk', 'pop', 'synthpop', 'rnb', 'punk', 'grunge', 'indie', 'emo', 'trap'] },
  { name: '躺平', desc: '不卷了，晒晒太阳喝杯茶，也是一种生活态度。', synergy: ['folk', 'reggae', 'pop', 'jazz', 'country', 'synthpop', 'indie', 'smoothjazz', 'citypop', 'americana'] },
  { name: '宠物', desc: '毛孩子、铲屎日常与无条件的爱。', synergy: ['pop', 'country', 'folk', 'reggae', 'synthpop', 'indie', 'jpop', 'bluegrass'] },
  { name: '美食', desc: '深夜食堂、火锅与家的味道，吃饱了才有力气追梦。', synergy: ['funk', 'jazz', 'pop', 'hiphop', 'disco', 'latin', 'country', 'swing', 'smoothjazz', 'kpop', 'jpop', 'reggaeton'] },
  { name: '热血', desc: '赛场、汗水与终场哨响，燃烧吧少年！', synergy: ['rock', 'edm', 'hiphop', 'pop', 'punk', 'metal', 'latin', 'kpop', 'jpop', 'house', 'rockabilly', 'trap'] },
  { name: '二次元', desc: '动漫、中二幻想与只属于少年的浪漫。', synergy: ['synthpop', 'edm', 'pop', 'rock', 'metal', 'punk', 'jpop', 'kpop', 'house', 'classical'] },
  { name: '游戏', desc: '开黑、排位、虚拟世界里的第二人生。', synergy: ['edm', 'synthpop', 'hiphop', 'rock', 'pop', 'punk', 'trap', 'house', 'kpop', 'jpop', 'indie'] },
  { name: '自由', desc: '远方、旷野与不被打扰的风，谁也别想束缚我。', synergy: ['rock', 'folk', 'country', 'reggae', 'punk', 'pop', 'edm', 'americana', 'indie', 'altrock', 'house', 'blues'] },
  { name: '感恩', desc: '谢谢一路同行的人，把平凡日子唱成礼物。', synergy: ['pop', 'soul', 'country', 'folk', 'rnb', 'reggae', 'gospel', 'bluegrass', 'americana', 'classical'] },
  { name: '圣诞', desc: '雪夜、铃铛、礼物与壁炉——每年 11–12 月自动回榜暴涨！', synergy: ['pop', 'rnb', 'soul', 'country', 'jazz', 'synthpop', 'rock', 'funk', 'gospel', 'swing', 'smoothjazz', 'jpop', 'kpop'], holiday: true },
];

export const THEME_MAP: Record<string, ThemeDef> = Object.fromEntries(THEMES.map((t) => [t.name, t]));

/* ------------------------------- 录音棚等级 ------------------------------- */

export interface StudioTierDef {
  name: string;
  desc: string;
  costMult: number;
  qualityMod: number;
}

export const STUDIO_TIERS: StudioTierDef[] = [
  { name: '独立地下室', desc: '便宜、粗糙，但足够做出第一张作品。', costMult: 0.65, qualityMod: -5 },
  { name: '专业录音棚', desc: '行业标准配置，质量与预算的平衡点。', costMult: 1.0, qualityMod: 0 },
  { name: '传奇录音室', desc: '顶级设备与声学设计，贵得肉疼但作品会说话。', costMult: 1.8, qualityMod: 6 },
];

/* ------------------------------- 制作方式 ------------------------------- */

export interface ApproachDef {
  id: ProjectApproach;
  name: string;
  desc: string;
  weekMod: number;
  costMod: number;
  qualityMod: number;
  variance: number;
  mediaMod: number; // 媒体分修正
  userMod: number; // 用户分修正
}

export const APPROACHES: ApproachDef[] = [
  { id: 'standard', name: '稳扎稳打', desc: '按部就班完成制作，不折腾。', weekMod: 0, costMod: 1.0, qualityMod: 0, variance: 6, mediaMod: 0, userMod: 0 },
  { id: 'polish', name: '精细打磨', desc: '多花 1 周与 20% 预算，作品质量 +6、整体性提升，媒体更买账。', weekMod: 1, costMod: 1.2, qualityMod: 6, variance: 4, mediaMod: 3, userMod: 0.15 },
  { id: 'rush', name: '赶工快发', desc: '少花 1 周、省 20% 预算，但质量 -8，容易显得敷衍。', weekMod: -1, costMod: 0.8, qualityMod: -8, variance: 8, mediaMod: -4, userMod: -0.15 },
  { id: 'experimental', name: '实验突破', desc: '多花 1 周、预算 +15%：发挥极不稳定（上下波动大），一旦成了就是口碑神作（媒体 +6）。', weekMod: 1, costMod: 1.15, qualityMod: 3, variance: 18, mediaMod: 6, userMod: -0.25 },
];

export const APPROACH_MAP: Record<ProjectApproach, ApproachDef> = Object.fromEntries(APPROACHES.map((a) => [a.id, a])) as Record<ProjectApproach, ApproachDef>;

/* ------------------------------- 乐评媒体 ------------------------------- */

export const OUTLETS = ['《滚石》', '《旋转》杂志', '《回声》周刊', '《节拍》网', '《唱片机》', '《流行前线》', '《都市之声》', '《和弦》杂志', '《黑胶时代》'];

/* ------------------------------- 办公室等级 ------------------------------- */

export interface OfficeDef {
  name: string;
  desc: string;
  rosterCap: number;
  staffSlots: number;
  upgradeCostBase: number; // 2020 美元基准
  rentBase: number; // 每周租金（2020 美元基准）
}

export const OFFICES: OfficeDef[] = [
  { name: '车库工作室', desc: '几张折叠桌、一台咖啡机和一箱旧唱片。梦想开始的地方。', rosterCap: 3, staffSlots: 3, upgradeCostBase: 0, rentBase: 700 },
  { name: '小型办公室', desc: '有了独立会议室和像样的录音监听，可以再签几个人。', rosterCap: 6, staffSlots: 10, upgradeCostBase: 150000, rentBase: 3500 },
  { name: '高层写字楼', desc: '落地窗、前台与专属电梯，客户开始主动找上门。', rosterCap: 12, staffSlots: 20, upgradeCostBase: 550000, rentBase: 9500 },
  { name: '唱片大厦', desc: '整栋大楼都是你的招牌，旗下厂牌与部门各占一层。', rosterCap: 24, staffSlots: 40, upgradeCostBase: 1800000, rentBase: 22000 },
  { name: '娱乐帝国', desc: '横跨唱片、经纪与媒体的娱乐巨舰，你已是行业规则的制定者。', rosterCap: 48, staffSlots: 80, upgradeCostBase: 6000000, rentBase: 48000 },
];

/* ------------------------------- 员工角色 ------------------------------- */

export interface RoleDef {
  id: RoleId;
  title: string;
  division: DivisionId;
  divisionName: string;
  icon: string;
  desc: string;
  duties: string[];
  salaryBase: number; // 2020 美元/周（技能 3 基准）
}

export const ROLES: RoleDef[] = [
  {
    id: 'manager', title: '艺人经纪总监', division: 'management', divisionName: '经纪事业部', icon: '🧑‍💼',
    desc: '统筹艺人日常排期与身心状态，代替老板照料每位艺人。',
    duties: ['按艺人方针自动安排休整 / 创作 / 排练 / 宣传', '自动化解艺人情绪与健康类事件', '到期合约自动续约（可选）', '降低艺人压力累积速度'],
    salaryBase: 2200,
  },
  {
    id: 'booking', title: '商务经纪总监', division: 'management', divisionName: '经纪事业部', icon: '🤵',
    desc: '负责接洽商演、代言、综艺、跨界等经纪通告，为厂牌赚取唱片以外的收入（巡演与周边由巡演与周边总监负责）。',
    duties: ['自动筛选并接下报酬达标的商务通告', '评估艺人档期与体力，避免过度压榨', '提升通告报酬议价（每星约 +4%，按团队等效星级计算）'],
    salaryBase: 2000,
  },
  {
    id: 'live', title: '巡演与周边总监', division: 'management', divisionName: '经纪事业部', icon: '🎫',
    desc: '统筹现场演出与周边生意：自动筹办巡演、按艺人号召力挑选场馆与场次，并自动上新 / 补货畅销周边。',
    duties: ['自动巡演：为开启自动方针且条件合适的全约 / 经纪约艺人筹办巡演（需开启「自动巡演」）', '巡演运营加成：每星提升现场上座率约 +2%、巡演周边销量约 +4%', '周边运营加成：每星提升周边销量约 +4%', '自动周边运营：按艺人人气与合约定期上新畅销品类，不用手动盯库存'],
    salaryBase: 2400,
  },
  {
    id: 'promo', title: '宣传与电台总监', division: 'label', divisionName: '唱片事业部', icon: '📣',
    desc: '打理所有在宣作品的媒体投放与电台关系，控制每周宣传预算。',
    duties: ['在预算上限内自动维护各渠道投放强度', '按年代与打单期阶段切换主攻阵地（电台 / 电视 / YouTube / 歌单 / TikTok）', '收尾停投，避免无效烧钱', '投放成本打折（每星 -5%，最高 -25%）'],
    salaryBase: 2400,
  },
  {
    id: 'production', title: '制作与企划总监', division: 'label', divisionName: '唱片事业部', icon: '🎚️',
    desc: '企划制作负责人：为闲置艺人自动立项，挑选流派、主题、制作人与录音棚。',
    duties: ['为开启“自动企划”的艺人自动启动新项目', '按预算挑选高性价比制作人与录音棚', '规避现金流风险，账上没钱不乱开项目'],
    salaryBase: 2400,
  },
  {
    id: 'release', title: '发行与企划总监', division: 'label', divisionName: '唱片事业部', icon: '📅',
    desc: '负责发行排期与打单节奏：先行曲、专辑、后续单曲、择机上架全由 TA 操盘。',
    duties: ['自动为完成的项目筹备发行（选主打歌、格式、定价）', '专辑长线打法：先打先行曲、择机发专辑、持续打后续单曲', '1999–2012 年自动采用“电台预热→择机上架”', '电台 momentum 达标时自动上架商业单曲'],
    salaryBase: 2400,
  },
  {
    id: 'finance', title: '财务总监（CFO）', division: 'corporate', divisionName: '集团总部', icon: '🧮',
    desc: '管好钱袋子：优化成本、提示现金流风险，让每一分钱花得明白。',
    duties: ['制作周成本与实体制造成本按技能打折（每星 -2%，最高 -10%）', '每周财务简报与现金流预警', '税务合规：大幅降低税务稽查概率（每星递减，最多 -92%）；稽查罚款预估每星 -6%（上限 -30%）并可自动申诉（需权责开启）', '现金为负时与银行谈授信压低透支利息（每星 -8%，最高 -40%）', '帮助老板看清两个事业部的真实盈利'],
    salaryBase: 2200,
  },
  {
    id: 'ar', title: 'A&R / 选秀总监', division: 'label', divisionName: '唱片事业部', icon: '🎼',
    desc: '负责企划选秀节目与把控作品气质：举办选秀时提升选手的天赋与魅力。',
    duties: ['举办选秀时提升选手天赋（每星 +3.5）与魅力（每星 +2.1）'],
    salaryBase: 2600,
  },
  {
    id: 'supply', title: '渠道与供应链总监', division: 'corporate', divisionName: '集团总部', icon: '🚚',
    desc: '统管实体代工制造与库存排产：在体量议价基础上进一步压低代工单价、提升各厂区周产能，并在排产延误时降低加急费。',
    duties: ['实体代工单价在体量等级之上再降（每星 -1.5%）', '统筹全球工厂排产：各厂区周产能每星 +4%', '排产延误时加急费每星 -10%（最高 -50%）'],
    salaryBase: 2400,
  },
];

export const ROLE_MAP: Record<RoleId, RoleDef> = Object.fromEntries(ROLES.map((r) => [r.id, r])) as Record<RoleId, RoleDef>;

/* ------------------------------- 子厂牌定位模板 ------------------------------- */

export interface ImprintArchetypeDef {
  id: string;
  name: string;
  specialties: GenreId[];
  desc: string;
  color: string;
}

export const IMPRINT_ARCHETYPES: ImprintArchetypeDef[] = [
  { id: 'pop', name: '流行偶像厂牌', specialties: ['pop', 'synthpop'], desc: '主打流行与合成器流行，吃青少年市场与电台 Top 40。', color: '#d6538f' },
  { id: 'rock', name: '摇滚厂牌', specialties: ['rock', 'punk', 'grunge', 'metal'], desc: '吉他、现场与乐评口碑，AOR 电台与音乐节宠儿。', color: '#8a3b2e' },
  { id: 'hiphop', name: '嘻哈厂牌', specialties: ['hiphop', 'rnb'], desc: '街头态度与流媒体算法霸主，Urban 电台与短视频的王者。', color: '#2f8f7a' },
  { id: 'country', name: '乡村/民谣厂牌', specialties: ['country', 'folk'], desc: '纳什维尔式叙事与忠诚听众，乡村电台与实体长销。', color: '#a9793b' },
  { id: 'rnb', name: 'R&B / 灵魂厂牌', specialties: ['rnb', 'soul', 'funk'], desc: '丝滑唱腔与律动，Urban/AC 电台与成人听众的常青树。', color: '#9c4f6c' },
  { id: 'edm', name: '电子舞曲厂牌', specialties: ['edm', 'disco', 'synthpop'], desc: '舞池与音乐节，舞曲电台与流媒体歌单的宠儿。', color: '#2f8f9d' },
  { id: 'indie', name: '独立/另类厂牌', specialties: ['rock', 'folk', 'punk', 'grunge'], desc: '乐评人最爱，低成本高口碑，容易产出学院奖黑马。', color: '#6b6f4a' },
  { id: 'latin', name: '拉丁/雷鬼厂牌', specialties: ['latin', 'reggae'], desc: '热情节奏与跨语种市场，拉丁电台与夏季榜单的常客。', color: '#d1602f' },
  { id: 'jazz', name: '爵士/成人厂牌', specialties: ['jazz', 'soul', 'folk'], desc: '优雅、长线、高口碑，适合成人抒情与经典翻唱。', color: '#3e5c76' },
  // 混合定位
  { id: 'mix_rock_folk', name: '摇滚 × 民谣（混合）', specialties: ['rock', 'folk'], desc: '带电吉他也能唱故事：另类乡村与根源摇滚。', color: '#7a6a2f' },
  { id: 'mix_pop_hiphop', name: '流行 × 嘻哈（混合）', specialties: ['pop', 'hiphop'], desc: '最主流的两种声音，电台与流媒体通吃。', color: '#5b4b8a' },
  { id: 'mix_pop_rnb', name: '流行 × R&B（混合）', specialties: ['pop', 'rnb'], desc: '旋律与转音的黄金组合，Top 40 与 Urban 双线开花。', color: '#b36b6b' },
  { id: 'mix_dance_pop', name: '舞曲 × 流行（混合）', specialties: ['edm', 'pop', 'disco'], desc: '音乐节与电台通吃的派对之声。', color: '#c44fa0' },
];

/* ------------------------------- 转型企划模板 ------------------------------- */

export interface ReinventionArchetypeDef {
  id: string;
  name: string;
  emoji: string;
  targetGenre: GenreId;
  desc: string;
  reference: string; // 真实案例参考
  costBase: number; // 2020 美元
  weeks: number;
  fanRisk: string;
}

export const REINVENTION_ARCHETYPES: ReinventionArchetypeDef[] = [
  { id: 'mature_rnb', name: '甜心蜕变 · 成熟 R&B', emoji: '💋', targetGenre: 'rnb', costBase: 140000, weeks: 4, reference: '参考：布兰妮《I\'m a Slave 4 U》从少女偶像转向成熟流行/R&B；麦粒《Bangerz》撕掉迪士尼标签。', desc: '从青春/偶像形象转向更成熟、性感的 R&B 与流行，造型与曲风全面升级。', fanRisk: '部分老粉与家长群可能一时难以接受，初期死忠与路人盘会小幅流失。' },
  { id: 'vocal_diva', name: '实力唱将', emoji: '🎙️', targetGenre: 'soul', costBase: 125000, weeks: 5, reference: '参考：克里斯蒂娜·阿奎莱拉《Stripped》式实力派转身。', desc: '从偶像/流行转向灵魂乐与实力唱功路线，用现场与作品说话。', fanRisk: '转型较温和，粉丝流失少，但需要舞台与唱功撑得住。' },
  { id: 'rock_rebel', name: '摇滚叛逆', emoji: '🎸', targetGenre: 'rock', costBase: 110000, weeks: 3, reference: '参考：麦粒《Plastic Hearts》摇滚化；无数流行偶像的“叛逆期”。', desc: '甩掉甜美包装，换上皮夹克与电吉他，转向摇滚。', fanRisk: '死忠可能分裂，但容易赢得乐评人与摇滚电台的好感。' },
  { id: 'pop_crossover', name: '主流流行化', emoji: '🌟', targetGenre: 'pop', costBase: 140000, weeks: 3, reference: '参考：乡村歌手转向流行、无数独立乐队的主流化。', desc: '把原有的摇滚/民谣/乡村底色装进更抓耳的流行制作里，冲击 Top 40 与流媒体。', fanRisk: '老乐迷可能指责“商业化了”，但大众市场会明显变宽。' },
  { id: 'art_experimental', name: '艺术实验转身', emoji: '🔮', targetGenre: 'synthpop', costBase: 150000, weeks: 5, reference: '参考：麦当娜《Ray of Light》；电台司令《Kid A》式电子/合成器转向。', desc: '转向合成器流行与实验电子，追求乐评口碑与概念完整性。', fanRisk: '大众可能一时跟不上，死忠中的保守派会流失。' },
  { id: 'country_cross', name: '乡村跨界', emoji: '🤠', targetGenre: 'country', costBase: 105000, weeks: 4, reference: '参考：多位流行歌手的纳什维尔转身；乡村电台的庞大基本盘。', desc: '转向乡村与民谣叙事，吃下忠诚的乡村听众与实体长销。', fanRisk: '原粉丝群可能觉得突兀，但换来的是乡村电台与稳定的实体盘。' },
  { id: 'hiphop_switch', name: '嘻哈态度', emoji: '🎤', targetGenre: 'hiphop', costBase: 125000, weeks: 3, reference: '参考：流行/R&B 歌手全面拥抱说唱与 Trap 制作。', desc: '转向嘻哈与说唱，拥抱流媒体与短视频时代的最大流派。', fanRisk: '若本人缺乏说唱实力或街头气质，容易被质疑“硬蹭”。' },
  { id: 'dance_queen', name: '舞曲天后', emoji: '🪩', targetGenre: 'disco', costBase: 145000, weeks: 4, reference: '参考：凯莉·米洛、杜阿·利帕式迪斯科复兴；舞池与 TikTok 的双重红利。', desc: '转向迪斯科/舞曲，用华丽舞美与洗脑节拍统治舞池与短视频。', fanRisk: '容易被说“没有灵魂的舞曲”，但路人盘与话题度会大涨。' },
];

export const DIFFICULTY_DEFS = {
  easy: { name: '轻松', desc: '起始资金充裕，收入 +12%，成本 -6%，对手温和。适合熟悉玩法。', cashMult: 1.6, revMult: 1.12, costMult: 0.94, rivalMult: 0.88 },
  normal: { name: '标准', desc: '推荐体验。资金刚好够起步，每个决定都要精打细算。', cashMult: 1.0, revMult: 1.0, costMult: 1.0, rivalMult: 1.0 },
  hard: { name: '硬核', desc: '起始资金紧张，收入 -8%，成本 +8%，对手更强势。献给老练的唱片大亨。', cashMult: 0.65, revMult: 0.92, costMult: 1.08, rivalMult: 1.1 },
  sandbox: { name: '沙盒', desc: '起始资金为标准难度的 12 倍（2020 年开局 $600 万），不会破产，随便折腾你的音乐帝国。', cashMult: 12, revMult: 1.0, costMult: 1.0, rivalMult: 0.95 },
};

export type DifficultyKey = keyof typeof DIFFICULTY_DEFS;
