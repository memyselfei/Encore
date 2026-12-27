/* 美国电台分类档案：34 种电台格式，每种都有自己喜欢的曲风、不喜欢的曲风、受众与定位；
 * 用于电台收购邀约（本地单频 / 区域多频 / 全国联播）、电台详情页、以及自有电台对旗下艺人电台表现的偏好加成。 */
import type { GenreId } from './types';
import { clamp } from './rng';
import { genreAffinity } from './genres';

export interface RadioFormatProfile {
  name: string;
  short: string;
  group: string;
  likes: GenreId[];
  dislikes: GenreId[];
  desc: string;
  audience: string;
}

export const RADIO_FORMAT_PROFILES: RadioFormatProfile[] = [
  { name: 'Top 40 流行电台', short: 'Top 40', group: '流行', likes: ['pop', 'rnb', 'kpop', 'house', 'edm'], dislikes: ['metal', 'classical', 'bluegrass'], desc: '循环播放当下最热单曲，追逐榜单与短视频热梗；对青少年偶像又爱又恨。', audience: '15–24 岁年轻听众、通勤族' },
  { name: '成人流行 (AC) 电台', short: 'AC', group: '流行', likes: ['pop', 'soul', 'rnb', 'jazz', 'smoothjazz'], dislikes: ['metal', 'trap', 'punk'], desc: '柔和编排的成人流行与抒情金曲，办公室与车载场景的主力。', audience: '25–49 岁成人听众，女性偏多' },
  { name: 'Hot AC 电台', short: 'Hot AC', group: '流行', likes: ['pop', 'altrock', 'indie', 'rnb'], dislikes: ['metal', 'classical'], desc: '比 AC 更贴近当下流行，也愿意给成人另类与独立流行留位置。', audience: '20–44 岁都市白领' },
  { name: '经典流行电台', short: 'Classic Pop', group: '流行', likes: ['pop', 'soul', 'disco', 'swing', 'rock'], dislikes: ['trap', 'metal', 'emo'], desc: '70–90 年代流行金曲轮播，兼顾怀旧与轻快舞曲。', audience: '35–55 岁怀旧听众' },
  { name: '怀旧金曲 (Oldies) 电台', short: 'Oldies', group: '流行', likes: ['rockabilly', 'soul', 'pop', 'swing', 'blues', 'rock'], dislikes: ['trap', 'emo', 'edm', 'kpop'], desc: '50–60 年代老歌与早期摇滚，复古汽车影院式的怀旧氛围。', audience: '50 岁以上及复古文化爱好者' },
  { name: '经典摇滚电台', short: 'Classic Rock', group: '摇滚', likes: ['rock', 'blues', 'folk', 'country', 'americana'], dislikes: ['kpop', 'jpop', 'trap', 'house'], desc: '60–80 年代摇滚经典与布鲁斯根源，吉他独奏是灵魂。', audience: '30–60 岁男性听众为主' },
  { name: '主动摇滚电台', short: 'Active Rock', group: '摇滚', likes: ['rock', 'metal', 'punk', 'altrock', 'grunge'], dislikes: ['kpop', 'jpop', 'pop'], desc: '重吉他、重鼓点的新派摇滚与金属，排斥偶像流行。', audience: '18–40 岁硬核摇滚乐迷' },
  { name: '另类摇滚电台', short: 'Alternative', group: '摇滚', likes: ['altrock', 'indie', 'emo', 'grunge', 'punk'], dislikes: ['country', 'pop'], desc: '主流之外的声音：另类、情绪摇滚与独立乐队。', audience: '16–35 岁另类青年' },
  { name: '独立 / 校园电台', short: 'Indie/College', group: '摇滚', likes: ['indie', 'altrock', 'emo', 'citypop', 'jazz', 'folk'], dislikes: ['pop', 'disco', 'edm'], desc: '非商业电台，DJ 自主选曲，偏爱独立与实验气质。', audience: '大学生、文艺青年与乐评人' },
  { name: '高校电台', short: 'Campus', group: '摇滚', likes: ['indie', 'emo', 'punk', 'hiphop', 'altrock', 'kpop'], dislikes: ['classical', 'smoothjazz', 'swing'], desc: '大学校园里的活力电台：从朋克到地下说唱都敢播。', audience: '18–24 岁大学生' },
  { name: '金属电台', short: 'Metal', group: '摇滚', likes: ['metal', 'rock', 'punk', 'grunge'], dislikes: ['kpop', 'jpop', 'pop', 'disco'], desc: '重金属与硬摇滚的专门频段，双踩与嘶吼是标配。', audience: '18–35 岁金属党' },
  { name: '朋克电台', short: 'Punk', group: '摇滚', likes: ['punk', 'rock', 'altrock', 'emo', 'grunge'], dislikes: ['pop', 'smoothjazz'], desc: '三和弦、快节奏与反抗精神，地下朋克与滑板文化阵地。', audience: '15–30 岁朋克与滑板青年' },
  { name: '垃圾摇滚电台', short: 'Grunge', group: '摇滚', likes: ['grunge', 'rock', 'altrock', 'metal', 'blues'], dislikes: ['kpop', 'jpop', 'disco'], desc: '90 年代西雅图之声：失真吉他、阴郁旋律与法兰绒衬衫。', audience: '25–45 岁 90 年代摇滚迷' },
  { name: '乡村电台', short: 'Country', group: '乡村/根源', likes: ['country', 'americana', 'bluegrass', 'rockabilly', 'folk'], dislikes: ['hiphop', 'trap', 'house', 'metal'], desc: '美国乡村音乐的核心阵地：新传统与流行乡村通吃，听众忠诚度极高，单曲能磨榜很久。', audience: '25–54 岁乡村听众，覆盖南部与中西部' },
  { name: '经典乡村电台', short: 'Classic Country', group: '乡村/根源', likes: ['country', 'americana', 'bluegrass', 'rockabilly', 'gospel'], dislikes: ['trap', 'house', 'edm', 'kpop'], desc: '50–90 年代经典乡村与纳什维尔之声，怀旧而保守。', audience: '45 岁以上乡村老听众' },
  { name: '美式民谣 (Americana) 电台', short: 'Americana', group: '乡村/根源', likes: ['americana', 'folk', 'country', 'blues', 'indie', 'bluegrass'], dislikes: ['edm', 'house', 'trap'], desc: '扎根传统又面向当下的根源音乐：民谣、乡村、蓝调与灵魂的交叉口。', audience: '30–55 岁文艺中年与乐评人' },
  { name: '蓝草电台', short: 'Bluegrass', group: '乡村/根源', likes: ['bluegrass', 'country', 'americana', 'folk', 'gospel'], dislikes: ['trap', 'house', 'metal', 'edm'], desc: '班卓琴、曼陀林与三声部和声的高超技艺展示场。', audience: '阿巴拉契亚与乡村传统乐迷' },
  { name: '都市当代 (Urban) 电台', short: 'Urban', group: '灵魂/节奏', likes: ['rnb', 'hiphop', 'soul', 'trap', 'gospel'], dislikes: ['country', 'rockabilly', 'bluegrass'], desc: '城市 R&B、嘻哈与灵魂乐的主阵地，节奏感与低音是核心。', audience: '18–34 岁都市听众' },
  { name: 'R&B / 灵魂乐电台', short: 'R&B/Soul', group: '灵魂/节奏', likes: ['rnb', 'soul', 'gospel', 'smoothjazz', 'jazz'], dislikes: ['metal', 'punk'], desc: '丝滑转音与深情慢板，从摩城到新灵魂乐一脉相承。', audience: '25–49 岁 R&B 与灵魂乐爱好者' },
  { name: '放克电台', short: 'Funk', group: '灵魂/节奏', likes: ['funk', 'disco', 'soul', 'house', 'blues'], dislikes: ['classical', 'bluegrass'], desc: '贝斯slap 与铜管切分，让人忍不住跟着点头的律动频段。', audience: '25–45 岁舞曲与律动爱好者' },
  { name: '嘻哈电台', short: 'Hip-Hop', group: '灵魂/节奏', likes: ['hiphop', 'trap', 'rnb', 'reggaeton'], dislikes: ['country', 'bluegrass', 'americana'], desc: '说唱与陷阱音乐的主场，美国最吃香的青年文化频段。', audience: '15–34 岁嘻哈听众' },
  { name: '福音电台', short: 'Gospel', group: '灵魂/节奏', likes: ['gospel', 'soul', 'rnb', 'blues'], dislikes: ['metal', 'punk', 'trap'], desc: '教堂合唱与赞美诗，滚烫嗓音与 uplifting 编曲。', audience: '非裔教会社区与家庭听众' },
  { name: '雷鬼电台', short: 'Reggae', group: '拉丁/世界', likes: ['reggae', 'latin', 'reggaeton'], dislikes: ['metal', 'country'], desc: '牙买加反拍节奏与加勒比海岛风情，夏日气息浓厚。', audience: '加勒比裔与雷鬼乐迷' },
  { name: '拉丁流行电台', short: 'Latin Pop', group: '拉丁/世界', likes: ['latin', 'reggaeton', 'pop', 'kpop'], dislikes: ['metal', 'country'], desc: '西班牙语与英语双语拉丁流行，年轻听众增长最快。', audience: '拉美裔及跨文化年轻听众' },
  { name: '区域墨西哥 (Regional Mexican) 电台', short: 'Regional Mexican', group: '拉丁/世界', likes: ['latin', 'reggaeton', 'americana', 'country'], dislikes: ['edm', 'house', 'trap'], desc: '墨西哥北部与美墨边境的传统与流行融合频段，班多钮与手风琴。', audience: '墨西哥裔美国人与西南部听众' },
  { name: '热带拉丁电台', short: 'Tropical Latin', group: '拉丁/世界', likes: ['latin', 'reggaeton', 'reggae', 'disco'], dislikes: ['metal', 'grunge'], desc: '萨尔萨、梅伦格与热带舞曲，派对与海滩的节拍。', audience: '拉美裔家庭与舞曲爱好者' },
  { name: '舞曲 (Dance) 电台', short: 'Dance', group: '舞曲/电子', likes: ['edm', 'house', 'disco', 'pop', 'kpop'], dislikes: ['folk', 'bluegrass', 'country'], desc: '四四拍与俱乐部热单，从迪斯科到浩室与流行舞曲。', audience: '16–30 岁夜店与派对人群' },
  { name: '电子舞曲 (EDM) 电台', short: 'EDM', group: '舞曲/电子', likes: ['edm', 'house', 'synthpop', 'trap'], dislikes: ['folk', 'country', 'jazz', 'classical'], desc: '音乐节与电音节拍，Drop 一响全场沸腾。', audience: '16–28 岁电音爱好者' },
  { name: '合成器流行电台', short: 'Synth-Pop', group: '舞曲/电子', likes: ['synthpop', 'citypop', 'pop', 'edm', 'indie'], dislikes: ['country', 'blues'], desc: '合成器音色与复古未来感，80 年代新浪潮与当代复兴。', audience: '20–40 岁复古电子乐迷' },
  { name: '爵士 / Smooth Jazz 电台', short: 'Jazz', group: '爵士/公共', likes: ['jazz', 'smoothjazz', 'soul', 'swing', 'citypop'], dislikes: ['metal', 'punk', 'trap'], desc: '从大乐队到顺畅爵士，优雅慵懒的都市夜间伴侣。', audience: '30–60 岁都市中产与爵士乐迷' },
  { name: '成人专辑另类 (AAA) 电台', short: 'AAA', group: '爵士/公共', likes: ['indie', 'americana', 'altrock', 'folk', 'citypop'], dislikes: ['edm', 'trap', 'metal'], desc: '面向成人的专辑导向另类电台：独立、 Americana 与另类摇滚。', audience: '28–50 岁成熟独立乐迷' },
  { name: '公共广播电台', short: 'Public/NPR', group: '爵士/公共', likes: ['classical', 'jazz', 'folk', 'blues', 'gospel', 'bluegrass'], dislikes: ['trap', 'edm', 'metal'], desc: '非商业公共广播：古典、爵士、民谣与文化节目为主，受众教育程度高。', audience: '高学历、中高收入听众' },
  { name: '大乐队 / 经典爵士电台', short: 'Big Band', group: '爵士/公共', likes: ['swing', 'jazz', 'classical', 'blues', 'gospel'], dislikes: ['trap', 'punk', 'edm', 'house'], desc: '摇摆大乐队与经典爵士，铜管齐鸣的黄金年代回声。', audience: '复古爵士与舞厅文化爱好者' },
  { name: '基督教 AC 电台', short: 'Christian AC', group: '其他', likes: ['gospel', 'pop', 'rnb', 'soul', 'classical'], dislikes: ['trap', 'metal', 'punk', 'hiphop'], desc: '家庭友好、信仰导向的成人当代电台，偏爱温暖正向的流行与福音。', audience: '基督徒家庭与保守听众' },
];

/** 34 个电台分类名称（与曲风 34 个一一对应作为分类体系） */
export const RADIO_FORMATS: string[] = RADIO_FORMAT_PROFILES.map((p) => p.name);

export function radioProfile(name?: string): RadioFormatProfile | undefined {
  if (!name) return undefined;
  return RADIO_FORMAT_PROFILES.find((p) => p.name === name);
}

/** 从电台记录中取喜欢/不喜欢曲风（兼容旧存档：缺 fields 时按 format 查档案） */
export function radioStationTaste(st?: { format?: string; likes?: string[]; dislikes?: string[] } | null): { likes: GenreId[]; dislikes: GenreId[] } {
  if (!st) return { likes: [], dislikes: [] };
  if ((st.likes && st.likes.length) || (st.dislikes && st.dislikes.length)) {
    return { likes: (st.likes ?? []) as GenreId[], dislikes: (st.dislikes ?? []) as GenreId[] };
  }
  const p = radioProfile(st.format);
  return { likes: p?.likes ?? [], dislikes: p?.dislikes ?? [] };
}

/** r1022：电台口味匹配分（喜欢 0~1 /  dislike 0~1；支持流派家族与亲缘） */
export function radioGenreMatchScore(st: { format?: string; likes?: string[]; dislikes?: string[] } | null | undefined, genre: GenreId): number {
  const t = radioStationTaste(st);
  const like = Math.max(genreAffinity(t.likes, genre), 0);
  const dislike = Math.max(genreAffinity(t.dislikes, genre), 0);
  return like - dislike * 1.15;
}

export function radioTasteFor(st: { format?: string; likes?: string[]; dislikes?: string[] } | null | undefined, genre: GenreId): 'like' | 'dislike' | 'neutral' {
  const sc = radioGenreMatchScore(st, genre);
  if (sc >= 0.5) return 'like';
  if (sc <= -0.5) return 'dislike';
  return 'neutral';
}

/** 自有电台集团组合对某曲风的偏好加成：喜欢 → 电台听众/电台 momentum 加成；不喜欢 → 扣分 */
export function ownedRadioPreference(stations: { format?: string; likes?: string[]; dislikes?: string[] }[] | undefined, genre: GenreId): { like: number; dislike: number; airplayMult: number; momentumDelta: number } {
  let like = 0, dislike = 0;
  for (const st of stations ?? []) {
    const t = radioTasteFor(st, genre);
    if (t === 'like') like += 1; else if (t === 'dislike') dislike += 1;
  }
  return {
    like, dislike,
    airplayMult: clamp(1 + 0.05 * like - 0.06 * dislike, 0.78, 1.25),
    momentumDelta: 0.02 * like - 0.025 * dislike,
  };
}

/** 随机取 n 个不同电台档案并合并偏好（供区域多频 / 全国联播集团使用） */
export function mergeRadioTaste(profiles: RadioFormatProfile[]): { likes: GenreId[]; dislikes: GenreId[] } {
  const likes: GenreId[] = []; const dislikes: GenreId[] = [];
  for (const p of profiles) for (const g of p.likes) if (!likes.includes(g)) likes.push(g);
  for (const p of profiles) for (const g of p.dislikes) if (!dislikes.includes(g) && !likes.slice(0, 6).includes(g)) dislikes.push(g);
  return { likes: likes.slice(0, 6), dislikes: dislikes.slice(0, 4) };
}

/** 各电台分类在现实中的出现 / 消失年代（[起始年, 结束年?]；没有结束年则持续存在；未列出的自 1950 起一直存在） */
const FORMAT_YEARS: Record<string, [number, number?]> = {
  'Top 40 流行电台': [1950], '成人流行 (AC) 电台': [1961], 'Hot AC 电台': [1983], '经典流行电台': [1970], '怀旧金曲 (Oldies) 电台': [1970],
  '经典摇滚电台': [1980], '主动摇滚电台': [1981], '另类摇滚电台': [1978], '独立 / 校园电台': [1975], '高校电台': [1960],
  '金属电台': [1980], '朋克电台': [1976], '垃圾摇滚电台': [1991], '乡村电台': [1950], '经典乡村电台': [1980],
  '美式民谣 (Americana) 电台': [1990], '蓝草电台': [1950], '都市当代 (Urban) 电台': [1972], 'R&B / 灵魂乐电台': [1950], '放克电台': [1968],
  '嘻哈电台': [1986], '福音电台': [1950], '雷鬼电台': [1972], '拉丁流行电台': [1980], '区域墨西哥 (Regional Mexican) 电台': [1960],
  '热带拉丁电台': [1965], '舞曲 (Dance) 电台': [1975], '电子舞曲 (EDM) 电台': [1990], '合成器流行电台': [1979], '爵士 / Smooth Jazz 电台': [1950],
  '成人专辑另类 (AAA) 电台': [1990], '公共广播电台': [1950], '大乐队 / 经典爵士电台': [1950, 1962], '基督教 AC 电台': [1970],
};

export function radioFormatAvailable(p: RadioFormatProfile, year: number): boolean {
  const r = FORMAT_YEARS[p.name];
  if (!r) return true;
  return year >= r[0] && (r[1] == null || year <= r[1]);
}

export function availableRadioProfiles(year: number): RadioFormatProfile[] {
  return RADIO_FORMAT_PROFILES.filter((p) => radioFormatAvailable(p, year));
}
