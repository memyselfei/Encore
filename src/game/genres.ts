import { GenreId } from './types';
import { evalCurve } from './rng';

/* r1022：流派细化——五大主流家族（流行 / 摇滚 / R&B / 嘻哈 / 乡村）改由大类 + 子流派组成，
 * 大类仅保留旧档兼容与展示（parentOnly），新企划必须落到具体子流派，各自有独立的年代兴衰曲线、
 * 可用年代窗口、地区口味与重复疲劳。这样「一直做流行」不再是一条永远不会输的安全牌。 */

export type GenreGroupKey = 'pop' | 'rock' | 'rnb' | 'hiphop' | 'country' | 'latin' | 'electronic' | 'alt' | 'heritage';

export const GENRE_GROUPS: { key: GenreGroupKey; name: string; icon: string }[] = [
  { key: 'pop', name: '流行 Pop', icon: '🎤' },
  { key: 'rock', name: '摇滚 / 金属', icon: '🎸' },
  { key: 'rnb', name: 'R&B / 灵魂 / 放克', icon: '💜' },
  { key: 'hiphop', name: '嘻哈 / 说唱', icon: '🎧' },
  { key: 'country', name: '乡村 / 根源', icon: '🤠' },
  { key: 'latin', name: '拉丁 / 世界', icon: '💃' },
  { key: 'electronic', name: '电子 / 舞曲', icon: '🔊' },
  { key: 'alt', name: '独立 / 另类', icon: '🌙' },
  { key: 'heritage', name: '爵士 / 古典 / 传统', icon: '🎺' },
];

export interface GenreDef {
  id: GenreId;
  name: string;
  nameEn: string;
  color: string;
  desc: string;
  popularity: [number, number][];
  /** 风格适合的专辑主题（用于契合度） */
  moods: string[];
  /** r1022：UI 分组 */
  group: GenreGroupKey;
  /** r1022：所属流派家族（子流派填大类 id；不填 = 自己就是家族/独立曲风） */
  family?: GenreId;
  /** r1022：大类占位（保留旧档/展示，不作为新企划可选项） */
  parentOnly?: boolean;
  /** r1022：跨家族亲缘（电台/奖项/主题匹配时的弱关联） */
  kin?: GenreId[];
}

export const GENRES: GenreDef[] = [
  {
    id: 'pop', name: '流行（大类）', nameEn: 'Pop', color: '#e0567a', group: 'pop', parentOnly: true,
    desc: '流行乐的总称。r1022 起细分为舞曲流行、青少年流行、电子流行、流行摇滚、成人抒情、另类流行等子流派，旧存档仍可沿用。',
    popularity: [[1950, .7], [1960, .72], [1970, .74], [1980, .78], [1990, .76], [2000, .78], [2010, .76], [2020, .72], [2030, .7]],
    moods: ['爱情', '失恋', '青春', '派对', '夏日', '都市'],
  },
  {
    id: 'rock', name: '摇滚（大类）', nameEn: 'Rock', color: '#8a3b2e', group: 'rock', parentOnly: true,
    desc: '反叛与能量的总称。r1022 起细分为经典摇滚、硬摇滚、华丽金属、流行朋克、后垃圾摇滚等子流派。',
    popularity: [[1950, .3], [1955, .85], [1958, .95], [1965, 1.0], [1972, 1.0], [1980, .95], [1990, .9], [2000, .8], [2010, .68], [2020, .55], [2030, .55]],
    moods: ['反叛', '青春', '公路', '时代呼声', '失恋', '自我探索'],
  },
  {
    id: 'soul', name: '灵魂乐', nameEn: 'Soul', color: '#b36b2c', group: 'rnb',
    desc: '源自福音与布鲁斯的深情嗓音。六十年代爆发的灵魂乐，让唱片里的每个音符都带着温度。',
    popularity: [[1950, .2], [1958, .4], [1962, .75], [1967, 1.0], [1972, 1.0], [1978, .85], [1985, .65], [1995, .6], [2005, .55], [2020, .55], [2030, .55]],
    moods: ['爱情', '失恋', '信仰与救赎', '时代呼声', '自我探索'],
  },
  {
    id: 'country', name: '乡村（大类）', nameEn: 'Country', color: '#a9793b', group: 'country', parentOnly: true,
    desc: '来自纳什维尔的故事与吉他。r1022 起细分为传统乡村、新传统乡村、乡村流行、哥们乡村、亡命乡村等子流派。',
    popularity: [[1950, .62], [1958, .6], [1968, .55], [1975, .52], [1982, .55], [1992, .62], [2000, .55], [2012, .72], [2020, .68], [2030, .64]],
    moods: ['公路', '失恋', '怀旧', '爱情', '信仰与救赎', '夏日'],
  },
  {
    id: 'folk', name: '民谣', nameEn: 'Folk', color: '#6c7d48', group: 'country',
    desc: '一把木吉他，唱尽时代与心声。六十年代的反战集会与 2010 年代的原声复兴都有它的身影。',
    popularity: [[1950, .45], [1958, .55], [1963, .85], [1968, .7], [1974, .55], [1980, .35], [1995, .3], [2008, .5], [2013, .65], [2020, .5], [2030, .45]],
    moods: ['时代呼声', '自我探索', '公路', '失恋', '怀旧', '信仰与救赎'],
  },
  {
    id: 'jazz', name: '爵士', nameEn: 'Jazz', color: '#3e5c76', group: 'heritage',
    desc: '摇摆、即兴与精致的和声。战后的黄金年代里，爵士是都市夜晚最优雅的背景音。',
    popularity: [[1950, .8], [1955, .65], [1960, .5], [1968, .4], [1975, .35], [1985, .3], [1995, .25], [2010, .25], [2020, .28], [2030, .3]],
    moods: ['都市', '爱情', '怀旧', '梦境'],
  },
  {
    id: 'disco', name: '迪斯科', nameEn: 'Disco', color: '#c44fa0', group: 'electronic', kin: ['funk', 'soul'],
    desc: '四四拍的舞池统治力。1975 年后席卷全美，也在 80 年代初的反弹中经历大起大落。',
    popularity: [[1950, .02], [1972, .1], [1975, .65], [1978, 1.05], [1979, .95], [1981, .35], [1986, .15], [1995, .1], [2005, .15], [2013, .2], [2020, .45], [2030, .4]],
    moods: ['派对', '都市', '爱情', '夏日'],
  },
  {
    id: 'funk', name: '放克', nameEn: 'Funk', color: '#d08a1e', group: 'rnb', family: 'soul', kin: ['rnb'],
    desc: '贝斯一响，谁都想跟着律动。七十年代最具律动感的黑人音乐，至今仍在被采样。',
    popularity: [[1950, .05], [1965, .2], [1970, .6], [1974, .95], [1979, .9], [1984, .65], [1990, .45], [1998, .4], [2005, .35], [2015, .35], [2020, .35], [2030, .35]],
    moods: ['派对', '都市', '爱情', '自我探索'],
  },
  {
    id: 'punk', name: '朋克', nameEn: 'Punk', color: '#b23a48', group: 'rock',
    desc: '三个和弦，满腔怒火。1977 年从地下俱乐部爆发，又在 90 年代以流行朋克之姿重返主流。',
    popularity: [[1950, .01], [1975, .1], [1977, .55], [1981, .65], [1986, .4], [1992, .3], [1994, .65], [2000, .7], [2006, .5], [2012, .3], [2020, .25], [2030, .25]],
    moods: ['反叛', '青春', '失恋', '时代呼声', '夏日'],
  },
  {
    id: 'metal', name: '金属', nameEn: 'Metal', color: '#4a4a55', group: 'rock',
    desc: '失真吉他、双踩鼓与史诗般的riff。八十年代的地下铁军，在九十年代一度主宰专辑榜。',
    popularity: [[1950, .01], [1968, .05], [1972, .25], [1980, .55], [1986, .8], [1992, .85], [2000, .6], [2008, .45], [2015, .35], [2022, .32], [2030, .32]],
    moods: ['反叛', '自我探索', '时代呼声', '奇幻', '公路'],
  },
  {
    id: 'hiphop', name: '嘻哈（大类）', nameEn: 'Hip-Hop', color: '#5b4b8a', group: 'hiphop', parentOnly: true,
    desc: '从布朗克斯街头派对出发的总称。r1022 起细分为老派说唱、匪帮说唱、旷克说唱、钻头说唱、流行说唱与陷阱说唱等子流派。',
    popularity: [[1950, 0], [1978, .02], [1982, .15], [1986, .35], [1990, .58], [1995, .75], [2000, .86], [2005, .92], [2010, .9], [2016, .95], [2020, .92], [2024, .86], [2030, .82]],
    moods: ['反叛', '都市', '自我探索', '时代呼声', '派对', '青春'],
  },
  {
    id: 'rnb', name: 'R&B（大类）', nameEn: 'R&B', color: '#9c4f6c', group: 'rnb', parentOnly: true,
    desc: '丝滑转音与性感律动的总称。r1022 起细分为当代 R&B、新杰克摇摆、新灵魂乐、另类 R&B 等子流派。',
    popularity: [[1950, .52], [1956, .65], [1962, .74], [1968, .74], [1975, .7], [1982, .68], [1988, .74], [1993, .9], [1998, .98], [2003, .94], [2008, .82], [2013, .78], [2018, .9], [2022, .86], [2030, .82]],
    moods: ['爱情', '失恋', '都市', '派对', '自我探索'],
  },
  {
    id: 'edm', name: '电子舞曲', nameEn: 'EDM', color: '#2f8f9d', group: 'electronic',
    desc: '合成器、鼓机与万人狂欢。从地下仓库派对到体育场音乐节，2010 年代它成为主流榜单的常客。',
    popularity: [[1950, 0], [1975, .05], [1982, .15], [1990, .3], [1995, .4], [2000, .45], [2008, .55], [2012, .95], [2015, 1.0], [2018, .8], [2020, .7], [2030, .7]],
    moods: ['派对', '夏日', '爱情', '青春', '梦境'],
  },
  {
    id: 'synthpop', name: '合成器流行', nameEn: 'Synth-Pop', color: '#3f7fbf', group: 'pop', family: 'pop', kin: ['edm'],
    desc: '霓虹灯般的合成器音色与抓耳副歌。八十年代定义了“未来感”，2020 年代又借复古风潮全面回潮。',
    popularity: [[1950, 0], [1978, .15], [1981, .6], [1984, .8], [1988, .55], [1993, .3], [2005, .25], [2009, .35], [2015, .4], [2019, .5], [2020, .65], [2023, .7], [2030, .6]],
    moods: ['都市', '青春', '爱情', '梦境', '夏日'],
  },
  {
    id: 'grunge', name: '垃圾摇滚', nameEn: 'Grunge', color: '#6b6f4a', group: 'rock',
    desc: '法兰绒衬衫、失真吉他与满腹愤懑。西雅图的一声怒吼在 1991 年改写了摇滚版图，却如流星般短暂。',
    popularity: [[1950, 0], [1990, .05], [1991, .5], [1992, .95], [1994, 1.0], [1996, .7], [1999, .35], [2004, .2], [2010, .15], [2020, .15], [2030, .15]],
    moods: ['反叛', '自我探索', '失恋', '时代呼声'],
  },
  {
    id: 'reggae', name: '雷鬼', nameEn: 'Reggae', color: '#4d8a3d', group: 'latin', kin: ['latin'],
    desc: '来自牙买加的反拍律动，七十年代随着拉斯特法里文化与鲍勃·马利式的歌声走向世界。',
    popularity: [[1950, 0], [1970, .08], [1974, .35], [1978, .5], [1982, .45], [1988, .3], [1995, .25], [2005, .25], [2010, .3], [2016, .3], [2020, .28], [2030, .28]],
    moods: ['夏日', '反叛', '信仰与救赎', '爱情', '派对'],
  },
  {
    id: 'latin', name: '拉丁', nameEn: 'Latin', color: '#d1602f', group: 'latin',
    desc: '曼波、萨尔萨、雷鬼顿与拉丁流行。热情的节奏每隔十几年就会卷土重来，把全美舞池点燃。',
    popularity: [[1950, .35], [1955, .55], [1960, .4], [1970, .3], [1980, .28], [1990, .3], [1999, .65], [2002, .55], [2010, .4], [2015, .35], [2017, .55], [2020, .6], [2023, .7], [2030, .7]],
    moods: ['派对', '夏日', '爱情', '都市'],
  },
  {
    id: 'blues', name: '布鲁斯', nameEn: 'Blues', color: '#3f5f8a', group: 'heritage',
    desc: '十二小节与滑棒吉他的叹息，现代流行音乐的根：摇滚、灵魂与 R&B 都从这里长出来。',
    popularity: [[1950, .62], [1958, .7], [1965, .68], [1972, .58], [1980, .46], [1990, .4], [2000, .36], [2010, .32], [2020, .33], [2030, .33]],
    moods: ['失恋', '孤独', '微醺', '公路', '治愈', '时代呼声'],
  },
  {
    id: 'gospel', name: '福音', nameEn: 'Gospel', color: '#b8862d', group: 'rnb', kin: ['soul'],
    desc: '教堂里的合唱与管风琴，滚烫的嗓音直冲屋顶；灵魂乐与 R&B 的唱腔源头。',
    popularity: [[1950, .34], [1960, .4], [1972, .42], [1985, .4], [1995, .42], [2005, .42], [2015, .4], [2025, .38], [2030, .38]],
    moods: ['信仰与救赎', '感恩', '亲情', '重生', '治愈', '时代呼声'],
  },
  {
    id: 'classical', name: '古典', nameEn: 'Classical', color: '#6b5b95', group: 'heritage',
    desc: '管弦、钢琴与室内乐：穿越数百年的结构之美，电影配乐与艺术流行取之不尽的宝库。',
    popularity: [[1950, .42], [1960, .38], [1970, .34], [1980, .3], [1990, .27], [2000, .24], [2010, .24], [2020, .25], [2030, .25]],
    moods: ['梦境', '神话', '告别', '宇宙', '爱情', '治愈'],
  },
  {
    id: 'swing', name: '摇摆大乐队', nameEn: 'Swing / Big Band', color: '#c08a3e', group: 'heritage', family: 'jazz',
    desc: '铜管齐鸣、舞厅旋转的 30–40 年代之声；90 年代新摇摆浪潮又让它回光返照。',
    popularity: [[1950, .36], [1955, .24], [1960, .12], [1970, .09], [1980, .08], [1995, .18], [2000, .12], [2015, .07], [2030, .07]],
    moods: ['派对', '爱情', '夜生活', '微醺', '怀旧', '友情'],
  },
  {
    id: 'rockabilly', name: '洛卡比里', nameEn: 'Rockabilly', color: '#8f3d4a', group: 'country', kin: ['rock', 'blues'],
    desc: '50 年代乡村与 R&B 私奔生下的野孩子：空心贝斯、回声吉他与飞机头。',
    popularity: [[1950, .2], [1955, .72], [1958, .8], [1962, .42], [1970, .24], [1980, .22], [1990, .15], [2005, .1], [2020, .08], [2030, .08]],
    moods: ['公路', '青春', '反叛', '初恋', '怀旧', '派对'],
  },
  {
    id: 'altrock', name: '另类摇滚', nameEn: 'Alternative Rock', color: '#4a5d6e', group: 'rock',
    desc: '主流之外的声音：从 80 年代大学电台到 90 年代另类爆发，吉他噪音里藏着好旋律。',
    popularity: [[1950, .02], [1970, .08], [1980, .24], [1990, .78], [1995, 1.0], [2000, .84], [2010, .62], [2020, .48], [2030, .45]],
    moods: ['反叛', '自我探索', '成长', '孤独', '网络时代', '自由'],
  },
  {
    id: 'indie', name: '独立', nameEn: 'Indie', color: '#5a8a6e', group: 'alt',
    desc: '卧室录音、DIY 精神与低保真美学：流媒体时代最旺盛的创作生态。',
    popularity: [[1950, .02], [1965, .07], [1980, .18], [1990, .34], [2000, .52], [2010, .78], [2016, .9], [2022, .82], [2030, .8]],
    moods: ['青春', '校园', '暗恋', '自我探索', '梦想', '治愈', '旅行'],
  },
  {
    id: 'emo', name: '情绪摇滚', nameEn: 'Emo', color: '#6a4a7a', group: 'alt',
    desc: '把心碎喊出来的吉他与日记本歌词：00 年代亚文化青年共同的情绪出口。',
    popularity: [[1985, .02], [1995, .28], [2000, .58], [2006, .82], [2010, .64], [2016, .46], [2022, .4], [2030, .38]],
    moods: ['失恋', '孤独', '青春', '成长', '告别', '秘密'],
  },
  {
    id: 'bluegrass', name: '蓝草', nameEn: 'Bluegrass', color: '#7a8a3e', group: 'country', kin: ['country'],
    desc: '班卓琴、曼陀林与三声部和声：来自阿巴拉契亚山地的疾速原声技艺。',
    popularity: [[1950, .24], [1960, .2], [1970, .22], [1980, .17], [1990, .15], [2000, .2], [2010, .22], [2020, .2], [2030, .2]],
    moods: ['故乡', '公路', '感恩', '秋天', '友情', '自由'],
  },
  {
    id: 'americana', name: '美式民谣', nameEn: 'Americana', color: '#8a6a4a', group: 'country', kin: ['country', 'folk'],
    desc: '乡村、民谣、蓝调与灵魂乐的交叉地带：根植传统，唱当下的人间烟火。',
    popularity: [[1950, .06], [1970, .12], [1990, .2], [2000, .34], [2010, .54], [2020, .56], [2030, .53]],
    moods: ['公路', '故乡', '秋天', '自由', '感恩', '微醺', '时代呼声'],
  },
  {
    id: 'smoothjazz', name: '顺畅爵士', nameEn: 'Smooth Jazz', color: '#3e6a80', group: 'heritage', family: 'jazz',
    desc: '萨克斯、电钢琴与慵懒节奏：80–90 年代都市成人电台的黄金底色。',
    popularity: [[1950, .01], [1975, .1], [1982, .36], [1988, .7], [1995, .6], [2003, .45], [2012, .34], [2022, .28], [2030, .28]],
    moods: ['都市', '夜生活', '微醺', '爱情', '治愈', '雨夜'],
  },
  {
    id: 'house', name: '浩室舞曲', nameEn: 'House', color: '#2f8f9d', group: 'electronic',
    desc: '芝加哥仓库里诞生的四四拍：从地下俱乐部一路统治全球舞池与流行榜单。',
    popularity: [[1950, 0], [1977, .04], [1985, .38], [1990, .74], [1996, .7], [2002, .54], [2012, .5], [2022, .52], [2030, .5]],
    moods: ['派对', '夜生活', '自由', '夏日', '爱情', '梦想'],
  },
  {
    id: 'kpop', name: 'K-Pop', nameEn: 'K-Pop', color: '#e05a8a', group: 'pop', family: 'pop',
    desc: '工业化训练、刀群舞与高概念 MV：2010 年代后席卷全球的韩国偶像流行。',
    popularity: [[1950, 0], [1980, 0], [1992, .05], [2000, .12], [2010, .34], [2016, .56], [2020, .8], [2026, .86], [2030, .82]],
    moods: ['青春', '梦想', '派对', '爱情', '暗恋', '热血'],
  },
  {
    id: 'jpop', name: 'J-Pop', nameEn: 'J-Pop', color: '#e0789a', group: 'pop', family: 'pop',
    desc: '日本流行：偶像团体、动画主题曲与乐队摇滚并存，实体单曲与精选文化的中心。',
    popularity: [[1950, .02], [1960, .05], [1970, .12], [1980, .34], [1990, .55], [2000, .62], [2010, .55], [2020, .5], [2030, .48]],
    moods: ['青春', '夏日', '暗恋', '校园', '梦想', '治愈'],
  },
  {
    id: 'reggaeton', name: '雷鬼顿', nameEn: 'Reggaeton', color: '#d1602f', group: 'latin', family: 'latin', kin: ['hiphop'],
    desc: 'Dembow 节奏与拉丁旋律：从波多黎各地下走向全球流媒体霸主。',
    popularity: [[1950, 0], [1990, .02], [2000, .12], [2005, .3], [2012, .48], [2017, .74], [2022, .86], [2030, .82]],
    moods: ['派对', '夏日', '夜生活', '爱情', '海边', '热血'],
  },
  {
    id: 'citypop', name: '城市流行', nameEn: 'City Pop', color: '#3f7fbf', group: 'pop', family: 'pop', kin: ['funk', 'jazz'],
    desc: '80 年代东京的霓虹、海滨大道与电钢琴：泡沫年代的都会浪漫，后来成为全球复古潮流。',
    popularity: [[1950, 0], [1975, .05], [1980, .38], [1985, .56], [1990, .34], [2000, .14], [2015, .2], [2020, .46], [2026, .5], [2030, .46]],
    moods: ['都市', '夏日', '夜生活', '海边', '雨夜', '怀旧', '旅行'],
  },
  {
    id: 'trap', name: '陷阱说唱', nameEn: 'Trap', color: '#5b4b8a', group: 'hiphop', family: 'hiphop',
    desc: '808 低音、踩镲滚奏与暗黑氛围：2010 年代后统治美国说唱与流媒体的核心声音。',
    popularity: [[1950, 0], [2000, .01], [2005, .12], [2010, .3], [2015, .7], [2019, .88], [2024, .84], [2030, .76]],
    moods: ['金钱', '夜生活', '反叛', '奋斗', '孤独', '社恐'],
  },

  /* ------------------------------ r1022 新增子流派：流行家族 ------------------------------ */
  {
    id: 'dancepop', name: '舞曲流行', nameEn: 'Dance-Pop', color: '#f04e7a', group: 'pop', family: 'pop', kin: ['disco', 'edm'],
    desc: '四四拍、闪亮合成器与一眼可见的副歌：从 80 年代麦当娜、00 年代布兰妮到 2010 年代凯蒂·佩里与 2020 年代 Dua Lipa，舞池流行永远会周期性回潮，也最容易被下一波潮流取代。',
    popularity: [[1975, .3], [1979, .55], [1983, .95], [1985, .9], [1988, .55], [1992, .45], [1997, .7], [1999, .98], [2001, .95], [2004, .6], [2008, .72], [2010, .92], [2013, .95], [2016, .7], [2019, .62], [2022, .78], [2024, .9], [2030, .85]],
    moods: ['爱情', '派对', '青春', '夜生活', '夏日', '都市'],
  },
  {
    id: 'teenpop', name: '青少年流行', nameEn: 'Teen Pop', color: '#ff7aa8', group: 'pop', family: 'pop',
    desc: '为青少年造星的工业化甜蜜泡泡：New Kids、后街男孩、布兰妮与迪士尼系偶像的天下。来得快、去得也快，青春期一过就被新一批少年少女取代。',
    popularity: [[1987, .25], [1989, .55], [1990, .6], [1992, .3], [1996, .4], [1998, .85], [1999, 1.02], [2000, .98], [2001, .85], [2003, .4], [2006, .35], [2008, .62], [2010, .55], [2012, .2]],
    moods: ['青春', '初恋', '校园', '爱情', '暗恋', '梦想'],
  },
  {
    id: 'electropop', name: '电子流行', nameEn: 'Electropop', color: '#4da6e0', group: 'pop', family: 'pop', kin: ['edm'],
    desc: '重合成器、Auto-Tune 与夜店节拍：80 年代新浪潮的余脉在 2009–2013 年统治电台（Gaga、Katy、Robyn），随后被更松弛的另类流行取代。',
    popularity: [[1979, .45], [1982, .6], [1985, .4], [1988, .3], [1991, .25], [2007, .35], [2009, .9], [2011, .95], [2013, .75], [2015, .5], [2018, .42], [2020, .45], [2024, .5], [2030, .46]],
    moods: ['爱情', '夜生活', '未来', '都市', '派对', '自我探索'],
  },
  {
    id: 'poprock', name: '流行摇滚', nameEn: 'Pop Rock', color: '#d96b52', group: 'pop', family: 'pop', kin: ['rock'],
    desc: '吉他与副歌兼顾的好莱坞式流行摇滚：80 年代 Journey、00 年代 Kelly Clarkson / Avril 都靠它通吃电台，2010 年代后逐渐让位给嘻哈与流媒体。',
    popularity: [[1965, .55], [1970, .62], [1975, .72], [1980, .85], [1984, .88], [1988, .8], [1993, .55], [1997, .62], [2000, .78], [2004, .85], [2008, .62], [2012, .45], [2016, .32], [2020, .3], [2026, .35], [2030, .36]],
    moods: ['青春', '失恋', '梦想', '公路', '成长', '友情'],
  },
  {
    id: 'adultpop', name: '成人抒情', nameEn: 'Adult Contemporary', color: '#c98b6b', group: 'pop', family: 'pop', kin: ['soul'],
    desc: '钢琴、弦乐与经得起循环的嗓音：从芭芭拉·史翠珊、惠特尼到 Celine Dion 与 Adele，成人抒情是电台里最耐老的一条线，但很难制造首周爆炸。',
    popularity: [[1950, .55], [1960, .65], [1970, .6], [1980, .65], [1990, .72], [1995, .78], [2000, .62], [2005, .65], [2010, .7], [2015, .78], [2018, .65], [2022, .58], [2026, .62], [2030, .6]],
    moods: ['爱情', '失恋', '治愈', '告别', '亲情', '孤独'],
  },
  {
    id: 'altpop', name: '另类流行', nameEn: 'Alt-Pop', color: '#7c6fd1', group: 'pop', family: 'pop', kin: ['indie'],
    desc: '偏暗、偏私人的流行写法：Lorde、Lana Del Rey、Billie Eilish 把卧室制作与个人叙事带进主流，2010 年代后期成为最吃香的流行分支。',
    popularity: [[2006, .25], [2009, .4], [2012, .55], [2015, .7], [2018, .82], [2020, .8], [2024, .72], [2030, .66]],
    moods: ['自我探索', '孤独', '都市', '梦境', '失恋', '成长'],
  },

  /* ------------------------------ r1022 新增子流派：摇滚家族 ------------------------------ */
  {
    id: 'classicrock', name: '经典摇滚', nameEn: 'Classic Rock', color: '#9a4a2f', group: 'rock', family: 'rock',
    desc: '60–80 年代的专辑摇滚与体育场摇滚：Led Zeppelin、Pink Floyd、Queen、Eagles。经典电台永远在放，但新作很难再复制当年的统治力。',
    popularity: [[1954, .5], [1958, .78], [1962, .7], [1965, .85], [1969, .98], [1973, 1.02], [1978, .95], [1983, .88], [1988, .72], [1992, .55], [1995, .5], [2005, .46], [2015, .42], [2026, .45], [2030, .46]],
    moods: ['公路', '反叛', '时代呼声', '青春', '友情', '怀旧'],
  },
  {
    id: 'hardrock', name: '硬摇滚', nameEn: 'Hard Rock', color: '#7a2e24', group: 'rock', family: 'rock', kin: ['metal'],
    desc: '更重的失真、更猛的鼓与更响的现场：Aerosmith、Guns N’ Roses、AC/DC 一脉。愤怒与荷尔蒙驱动，黄金期在 70–80 年代。',
    popularity: [[1967, .45], [1970, .65], [1973, .85], [1976, .8], [1980, .88], [1985, .9], [1989, .82], [1992, .72], [1995, .55], [2000, .45], [2005, .42], [2012, .38], [2020, .36], [2030, .35]],
    moods: ['反叛', '公路', '派对', '自我探索', '梦想', '失恋'],
  },
  {
    id: 'glammetal', name: '华丽金属', nameEn: 'Glam Metal', color: '#b33a5e', group: 'rock', family: 'rock', kin: ['metal'],
    desc: '长发、铆钉与电吉他 solo：Bon Jovi、Mötley Crüe、Def Leppard 统治 80 年代 MTV。随着垃圾摇滚在 1991 年崛起，它几乎一夜之间退潮。',
    popularity: [[1982, .25], [1984, .55], [1986, .85], [1988, 1.0], [1990, .85], [1991, .5], [1993, .25], [1994, .12]],
    moods: ['派对', '反叛', '夜生活', '爱情', '青春', '金钱'],
  },
  {
    id: 'poppunk', name: '流行朋克', nameEn: 'Pop-Punk', color: '#e06b3a', group: 'rock', family: 'rock', kin: ['punk', 'pop'],
    desc: '三和弦、滑板与青春期心碎：Green Day、Blink-182、Avril Lavigne 让朋克旋律化并冲上电台。2000 年代中后期退潮，2020 年代初又迎来一阵怀旧回潮。',
    popularity: [[1994, .25], [1996, .45], [1998, .6], [2000, .82], [2002, .92], [2005, .78], [2008, .5], [2009, .35], [2020, .3], [2021, .48], [2022, .55], [2024, .45], [2030, .4]],
    moods: ['青春', '失恋', '友情', '校园', '反叛', '夏日'],
  },
  {
    id: 'postgrunge', name: '后垃圾摇滚', nameEn: 'Post-Grunge', color: '#6f6a58', group: 'rock', family: 'rock', kin: ['grunge'],
    desc: '把垃圾摇滚磨平棱角再推上商业电台：Creed、Nickelback、3 Doors Down。90 年代末到 00 年代中期的美国摇滚主流，随后被看作最“公式化”的一段。',
    popularity: [[1992, .2], [1994, .45], [1996, .78], [1999, .88], [2002, .82], [2005, .6], [2008, .42], [2010, .3], [2012, .15]],
    moods: ['失恋', '孤独', '自我探索', '成长', '公路', '怀旧'],
  },

  /* ------------------------------ r1022 新增子流派：R&B 家族 ------------------------------ */
  {
    id: 'contemporaryrnb', name: '当代 R&B', nameEn: 'Contemporary R&B', color: '#a44a78', group: 'rnb', family: 'rnb', kin: ['soul'],
    desc: '鼓机、合成器与丝滑和声：从 80 年代 Whitney / Janet 到 90 年代 Mariah / Boyz II Men、00 年代 Usher / Beyoncé。当代 R&B 是主流 R&B 的常青主干。',
    popularity: [[1950, .55], [1958, .68], [1965, .75], [1972, .7], [1980, .75], [1985, .8], [1990, .9], [1995, .98], [1998, 1.02], [2002, .98], [2006, .85], [2010, .72], [2014, .68], [2018, .72], [2022, .78], [2026, .8], [2030, .78]],
    moods: ['爱情', '失恋', '都市', '夜生活', '派对', '治愈'],
  },
  {
    id: 'newjackswing', name: '新杰克摇摆', nameEn: 'New Jack Swing', color: '#c4557a', group: 'rnb', family: 'rnb', kin: ['funk', 'hiphop'],
    desc: '嘻哈鼓点混上 R&B 旋律：Teddy Riley 打造的新杰克摇摆让 Bobby Brown、Janet、TLC 在 1989–1993 年霸榜，随后迅速被更柔和的 90 年代 R&B 吞并。',
    popularity: [[1986, .25], [1988, .65], [1990, .9], [1992, .95], [1994, .7], [1996, .4], [1998, .2], [1999, .12]],
    moods: ['派对', '爱情', '都市', '青春', '夜生活', '金钱'],
  },
  {
    id: 'neosoul', name: '新灵魂乐', nameEn: 'Neo Soul', color: '#8a5a3c', group: 'rnb', family: 'rnb', kin: ['soul', 'jazz'],
    desc: '爵士和弦、现场乐器与灵魂唱腔：Erykah Badu、D’Angelo、Lauryn Hill、John Legend。销量不算爆炸，但口碑与乐评地位极高。',
    popularity: [[1994, .2], [1996, .38], [1998, .5], [2000, .62], [2003, .58], [2008, .45], [2014, .4], [2020, .45], [2026, .5], [2030, .48]],
    moods: ['自我探索', '爱情', '治愈', '都市', '信仰与救赎', '孤独'],
  },
  {
    id: 'altrnb', name: '另类 R&B', nameEn: 'Alt-R&B', color: '#6a4a8c', group: 'rnb', family: 'rnb', kin: ['trap'],
    desc: '氛围化制作、模糊人声与情绪化的夜：The Weeknd、Frank Ocean、SZA、Solange。2010 年代后成为流媒体与乐评最偏爱的 R&B 分支。',
    popularity: [[2008, .2], [2010, .35], [2012, .6], [2015, .78], [2018, .88], [2020, .85], [2024, .82], [2026, .8], [2030, .76]],
    moods: ['孤独', '夜生活', '爱情', '失恋', '自我探索', '梦境'],
  },

  /* ------------------------------ r1022 新增子流派：嘻哈家族 ------------------------------ */
  {
    id: 'boombap', name: '老派说唱', nameEn: 'Boom Bap', color: '#6b5a44', group: 'hiphop', family: 'hiphop',
    desc: '采样鼓点、刮碟与押韵技巧：80 年代末到 90 年代中期的东岸黄金年代（A Tribe Called Quest、Nas、Biggie 早期）。之后被更商业化的声音挤到地下。',
    popularity: [[1979, .25], [1982, .4], [1986, .65], [1988, .85], [1990, .92], [1993, .95], [1995, .9], [1997, .72], [1999, .55], [2001, .35], [2003, .15]],
    moods: ['都市', '反叛', '自我探索', '时代呼声', '友情', '奋斗'],
  },
  {
    id: 'gangstarap', name: '匪帮说唱', nameEn: 'Gangsta Rap', color: '#4b3b5a', group: 'hiphop', family: 'hiphop',
    desc: '街头叙事、重低音与强硬态度：N.W.A、2Pac、Snoop Dogg、Dr. Dre 把西海岸说唱推成 90 年代最大的文化现象，2000 年代后逐渐式微。',
    popularity: [[1988, .25], [1990, .45], [1992, .78], [1994, .92], [1996, .95], [1998, .85], [2000, .7], [2003, .5], [2005, .4], [2008, .22], [2010, .1]],
    moods: ['金钱', '反叛', '奋斗', '时代呼声', '都市', '友情'],
  },
  {
    id: 'crunk', name: '旷克说唱', nameEn: 'Crunk', color: '#8a3a6a', group: 'hiphop', family: 'hiphop', kin: ['rnb'],
    desc: '南方俱乐部的高能呐喊与 808 重击：Lil Jon、Ying Yang Twins、Ciara / Usher 的旷克混搭。2003–2008 年制霸单曲榜，随后被 Trap 取代。',
    popularity: [[2000, .2], [2002, .45], [2004, .72], [2006, .8], [2008, .62], [2010, .35], [2012, .12]],
    moods: ['派对', '夜生活', '金钱', '热血', '反叛', '青春'],
  },
  {
    id: 'drill', name: '钻头说唱', nameEn: 'Drill', color: '#3f3a52', group: 'hiphop', family: 'hiphop', kin: ['trap'],
    desc: '芝加哥起源、伦敦接力、纽约与拉美扩散的阴暗滑音 808：从 Chief Keef 到 Pop Smoke。2019 年后成为全球流媒体时代最有辨识度的说唱子流派之一。',
    popularity: [[2012, .1], [2015, .22], [2017, .4], [2019, .62], [2021, .78], [2023, .72], [2026, .78], [2030, .72]],
    moods: ['反叛', '金钱', '都市', '奋斗', '孤独', '夜生活'],
  },
  {
    id: 'poprap', name: '流行说唱', nameEn: 'Pop Rap', color: '#7a4a9a', group: 'hiphop', family: 'hiphop', kin: ['pop', 'rnb'],
    desc: '洗脑副歌 + 说唱段落：MC Hammer、Nelly、Flo Rida、Pitbull、Drake 的旋律说唱。最容易跨榜爆红，也最容易被乐评嫌“不够正宗”。',
    popularity: [[1988, .2], [1990, .7], [1991, .5], [1993, .35], [1997, .45], [1999, .65], [2002, .75], [2004, .82], [2007, .8], [2010, .86], [2013, .75], [2016, .58], [2019, .5], [2022, .55], [2026, .62], [2030, .58]],
    moods: ['派对', '金钱', '爱情', '夏日', '青春', '夜生活'],
  },

  /* ------------------------------ r1022 新增子流派：乡村家族 ------------------------------ */
  {
    id: 'classiccountry', name: '传统乡村', nameEn: 'Classic Country', color: '#b07a3a', group: 'country', family: 'country',
    desc: '纳什维尔之声与酒吧乡村：Hank Williams、Patsy Cline、Johnny Cash。吉他、提琴与叙事，是乡村电台永远的基本盘。',
    popularity: [[1950, .72], [1960, .75], [1965, .68], [1975, .62], [1985, .55], [1990, .45], [2000, .4], [2010, .42], [2020, .45], [2026, .48], [2030, .47]],
    moods: ['公路', '失恋', '怀旧', '信仰与救赎', '亲情', '故乡'],
  },
  {
    id: 'neotraditional', name: '新传统乡村', nameEn: 'Neo-Traditional', color: '#a66a2f', group: 'country', family: 'country',
    desc: '80 年代末反叛“都市化乡村”的复古回潮：Garth Brooks、Alan Jackson、Reba。用更现代的制作把传统乡村重新推回主流，90 年代中期最盛。',
    popularity: [[1986, .2], [1988, .45], [1990, .68], [1992, .72], [1995, .65], [1998, .5], [2002, .4], [2008, .35], [2012, .4], [2016, .42], [2022, .5], [2026, .52], [2030, .5]],
    moods: ['公路', '失恋', '亲情', '信仰与救赎', '怀旧', '微醺'],
  },
  {
    id: 'brocountry', name: '哥们乡村', nameEn: 'Bro-Country', color: '#c08a4a', group: 'country', family: 'country', kin: ['rock'],
    desc: '皮卡、啤酒、短裤与说唱式副歌：Florida Georgia Line、Luke Bryan 在 2012–2015 年把乡村榜变成派对现场，随后迅速审美疲劳。',
    popularity: [[2008, .15], [2010, .35], [2012, .7], [2014, .82], [2015, .78], [2017, .5], [2019, .2]],
    moods: ['夏日', '派对', '友情', '爱情', '公路', '青春'],
  },
  {
    id: 'outlawcountry', name: '亡命乡村', nameEn: 'Outlaw Country', color: '#8a5a34', group: 'country', family: 'country', kin: ['folk'],
    desc: '反纳什维尔工业体系、反叛又粗粝：Willie Nelson、Waylon Jennings、Johnny Cash 在 70 年代走出一条硬派乡村路线。',
    popularity: [[1970, .2], [1972, .4], [1975, .6], [1977, .65], [1980, .5], [1984, .3], [1988, .15]],
    moods: ['反叛', '公路', '时代呼声', '微醺', '孤独', '自我探索'],
  },
  {
    id: 'countrypop', name: '乡村流行', nameEn: 'Country Pop', color: '#d4944a', group: 'country', family: 'country', kin: ['pop'],
    desc: '乡村叙事配上流行制作：Dolly Parton、Shania Twain、Taylor Swift、Carrie Underwood、Morgan Wallen。最容易跨越乡村电台打进 Top 40 的子流派。',
    popularity: [[1970, .35], [1975, .55], [1978, .68], [1982, .72], [1986, .5], [1992, .42], [1998, .48], [2003, .55], [2006, .65], [2008, .78], [2011, .85], [2014, .82], [2017, .65], [2019, .6], [2022, .72], [2024, .85], [2026, .82], [2030, .78]],
    moods: ['爱情', '夏日', '青春', '公路', '失恋', '亲情'],
  },

  /* ------------------------------ r1022 新增子流派：拉丁 / 电子 ------------------------------ */
  {
    id: 'latinpop', name: '拉丁流行', nameEn: 'Latin Pop', color: '#e0603a', group: 'latin', family: 'latin', kin: ['pop'],
    desc: '西语/双语旋律与流行编曲：1999 年 Ricky Martin / Enrique 的拉丁爆炸，以及 2017 年后 Despacito 一代的全球回潮。',
    popularity: [[1995, .2], [1998, .45], [1999, .82], [2001, .85], [2003, .65], [2006, .5], [2010, .45], [2014, .42], [2017, .65], [2019, .78], [2022, .8], [2024, .78], [2026, .74], [2030, .7]],
    moods: ['爱情', '派对', '夏日', '海边', '夜生活', '梦想'],
  },
  {
    id: 'eurodance', name: '欧陆舞曲', nameEn: 'Eurodance', color: '#2f9fb8', group: 'electronic', family: 'edm', kin: ['disco'],
    desc: '90 年代欧洲俱乐部的高速节拍、女声 hook 与 rap 段落：Snap!、Ace of Base、Aqua、Vengaboys。横扫欧陆与英美电台，2000 年代初退潮。',
    popularity: [[1988, .2], [1990, .45], [1992, .65], [1994, .75], [1996, .7], [1998, .5], [2000, .35], [2002, .2], [2003, .12]],
    moods: ['派对', '夜生活', '爱情', '夏日', '青春', '梦想'],
  },
  {
    id: 'trance', name: '迷幻舞曲', nameEn: 'Trance', color: '#4a7fd1', group: 'electronic', family: 'edm',
    desc: '层层推进的合成器琶音与长 breakdown：Armin van Buuren、Tiësto、Above & Beyond。90 年代末到 00 年代初的俱乐部与音乐节主角。',
    popularity: [[1990, .1], [1994, .35], [1998, .55], [2000, .68], [2002, .62], [2005, .45], [2008, .25], [2014, .2], [2018, .3], [2022, .35], [2026, .36], [2030, .35]],
    moods: ['梦境', '派对', '宇宙', '未来', '自我探索', '夜生活'],
  },
  {
    id: 'dubstep', name: '回响贝斯', nameEn: 'Dubstep', color: '#5a4a9e', group: 'electronic', family: 'edm',
    desc: '半拍鼓、wobble 贝斯与剧烈 drop：Skrillex、Bassnectar 在 2010–2012 年把它推成北美音乐节最响的声音，随后被更大的 EDM 浪潮吞并。',
    popularity: [[2006, .1], [2008, .3], [2010, .55], [2012, .68], [2014, .4], [2015, .2]],
    moods: ['反叛', '未来', '派对', '夜生活', '梦境', '热血'],
  },
  {
    id: 'tropicalhouse', name: '热带浩室', nameEn: 'Tropical House', color: '#2fa89a', group: 'electronic', family: 'edm', kin: ['pop', 'latin'],
    desc: '马林巴/钢鼓音色、慢速四四拍与海风感：Kygo、Justin Bieber《Sorry》、Major Lazer。2015–2017 年统治夏日电台，之后迅速听腻。',
    popularity: [[2013, .15], [2015, .6], [2017, .7], [2019, .45], [2021, .15]],
    moods: ['夏日', '海边', '爱情', '派对', '旅行', '治愈'],
  },
];

export const GENRE_MAP: Record<GenreId, GenreDef> = Object.fromEntries(GENRES.map((g) => [g.id, g])) as Record<GenreId, GenreDef>;

const GENRE_INDEX = new Map<string, number>(GENRES.map((g, i) => [g.id, i]));
// r55：按年份整表预计算（数值下标，避免高频调用时字符串键 Map 与重复 evalCurve）
const GENRE_POP_TABLES = new Map<number, Float64Array>();
function genrePopTable(year: number): Float64Array {
  let t = GENRE_POP_TABLES.get(year);
  if (t) return t;
  if (GENRE_POP_TABLES.size > 400) GENRE_POP_TABLES.clear();
  t = new Float64Array(GENRES.length);
  for (let i = 0; i < GENRES.length; i++) t[i] = evalCurve(GENRES[i].popularity, year);
  GENRE_POP_TABLES.set(year, t);
  return t;
}
export function genrePopularity(id: GenreId, year: number): number {
  const def = GENRE_MAP[id];
  if (!def) return 0.5;
  const idx = GENRE_INDEX.get(id);
  if (idx === undefined) return evalCurve(def.popularity, year);
  return genrePopTable(year)[idx];
}

/** 流派适配系数：0.62（冷门）~1.15（当红） */
export function genreFit(id: GenreId, year: number): number {
  return 0.62 + 0.48 * genrePopularity(id, year);
}

/** 某年最热的几个流派（只含当年可选曲风，排除大类占位；用于 UI 提示与对手选曲） */
export function trendingGenres(year: number, n = 4): { id: GenreId; pop: number }[] {
  return availableGenres(year).map((g) => ({ id: g.id, pop: genrePopularity(g.id, year) }))
    .sort((a, b) => b.pop - a.pop)
    .slice(0, n);
}

export function genreName(id: GenreId): string {
  return GENRE_MAP[id]?.name ?? id;
}

/** 曲风在现实年代中的存在窗口（多个区间 = 消失后到该出现的时候再出现；未列出的曲风自 1950 起一直存在） */
const GENRE_AVAILABILITY: Partial<Record<GenreId, [number, number][]>> = {
  hiphop: [[1979, 2100]],
  trap: [[2003, 2100]],
  edm: [[1985, 2100]],
  synthpop: [[1977, 1995], [2005, 2100]],
  grunge: [[1989, 2100]],
  house: [[1982, 2100]],
  kpop: [[1992, 2100]],
  jpop: [[1965, 2100]],
  citypop: [[1978, 1992], [2018, 2100]],
  reggaeton: [[1998, 2100]],
  emo: [[1994, 2100]],
  altrock: [[1978, 2100]],
  indie: [[1975, 2100]],
  americana: [[1990, 2100]],
  smoothjazz: [[1978, 2100]],
  swing: [[1950, 1962], [1995, 2005]],
  rockabilly: [[1954, 1966], [1980, 1992]],
  disco: [[1973, 1985], [2018, 2100]],
  punk: [[1975, 2100]],
  metal: [[1968, 2100]],
  reggae: [[1968, 2100]],
  soul: [[1955, 2100]],
  // r1022 子流派
  dancepop: [[1975, 2100]],
  teenpop: [[1987, 2012]],
  electropop: [[1979, 1992], [2007, 2100]],
  poprock: [[1965, 2100]],
  altpop: [[2006, 2100]],
  classicrock: [[1954, 2100]],
  hardrock: [[1967, 2100]],
  glammetal: [[1982, 1994]],
  postgrunge: [[1992, 2012]],
  poppunk: [[1994, 2009], [2020, 2100]],
  newjackswing: [[1986, 1999]],
  neosoul: [[1994, 2100]],
  altrnb: [[2008, 2100]],
  boombap: [[1979, 2003]],
  gangstarap: [[1988, 2010]],
  crunk: [[2000, 2012]],
  drill: [[2012, 2100]],
  poprap: [[1988, 2100]],
  neotraditional: [[1986, 2100]],
  brocountry: [[2008, 2019]],
  outlawcountry: [[1970, 1988]],
  countrypop: [[1970, 2100]],
  latinpop: [[1995, 2100]],
  eurodance: [[1988, 2003]],
  trance: [[1990, 2008], [2014, 2100]],
  dubstep: [[2006, 2015]],
  tropicalhouse: [[2013, 2021]],
};

export function genreAvailable(id: GenreId, year: number): boolean {
  const w = GENRE_AVAILABILITY[id];
  if (!w) return true;
  for (let i = 0; i < w.length; i++) if (year >= w[i][0] && year <= w[i][1]) return true;
  return false;
}

/** r1022：新企划可选的曲风（排除大类占位与已消失的子流派） */
export function availableGenres(year: number): GenreDef[] {
  return GENRES.filter((g) => !g.parentOnly && genreAvailable(g.id, year));
}

/* ------------------------------- r1022：流派家族工具 ------------------------------- */

/** 曲风所属家族（子流派 → 大类；独立曲风 → 自己） */
export function genreFamilyOf(id: GenreId): GenreId {
  return GENRE_MAP[id]?.family ?? id;
}

/** 曲风及其家族/亲缘（去重） */
export function genreKinOf(id: GenreId): GenreId[] {
  const out: GenreId[] = [id];
  const add = (x: GenreId | undefined) => { if (x && GENRE_MAP[x] && !out.includes(x)) out.push(x); };
  const d = GENRE_MAP[id];
  if (!d) return out;
  add(d.family);
  for (const k of d.kin ?? []) { add(k); add(GENRE_MAP[k]?.family); }
  return out;
}

/** 列表（制作人/电台/奖项/主题的曲风清单）与目标曲风的亲和度：1 精确、0.78 家族、0.7 亲缘、0.55 同家族兄弟、0 无关 */
export function genreAffinity(list: readonly string[] | undefined | null, id: GenreId): number {
  if (!list || !list.length) return 0;
  if (list.includes(id)) return 1;
  const d = GENRE_MAP[id];
  if (!d) return 0;
  const fam = genreFamilyOf(id);
  if (fam !== id && list.includes(fam)) return 0.78;
  for (const k of d.kin ?? []) {
    if (list.includes(k)) return 0.7;
    const kf = genreFamilyOf(k);
    if (kf !== k && list.includes(kf)) return 0.7;
  }
  for (const x of list) {
    const xid = x as GenreId;
    if (!GENRE_MAP[xid] || xid === id) continue;
    if (genreFamilyOf(xid) === fam) return 0.55;
  }
  return 0;
}

export function genreMatches(list: readonly string[] | undefined | null, id: GenreId): boolean {
  return genreAffinity(list, id) > 0;
}

/** 某家族在指定年份可选的具体子流派（按当年热度降序） */
export function selectableChildrenOf(parent: GenreId, year: number): GenreDef[] {
  return GENRES.filter((g) => g.family === parent && !g.parentOnly && genreAvailable(g.id, year))
    .sort((a, b) => genrePopularity(b.id, year) - genrePopularity(a.id, year) || a.id.localeCompare(b.id));
}

/** 把大类/已消失的旧曲风落到当年可选的具体子流派（默认取当年最热的一个） */
export function defaultSelectableGenre(id: GenreId | undefined, year: number, fallback?: GenreId): GenreId {
  if (id) {
    const d = GENRE_MAP[id];
    if (d && !d.parentOnly && genreAvailable(id, year)) return id;
    if (d?.parentOnly || (d && d.family && !genreAvailable(id, year))) {
      const children = selectableChildrenOf(d.parentOnly ? id : d.family!, year);
      if (children.length) return children[0].id;
    }
  }
  if (fallback && GENRE_MAP[fallback] && !GENRE_MAP[fallback].parentOnly && genreAvailable(fallback, year)) return fallback;
  return availableGenres(year)[0]?.id ?? 'adultpop';
}

/** 新企划/对手新作用的曲风归一化：parentOnly 或当年不存在 → 落到当年可选的同家族子流派 */
export function normalizeGenreForYear(id: GenreId, year: number): GenreId {
  return defaultSelectableGenre(id, year);
}

/** UI 选曲分组（只含当年可选曲风，空组剔除） */
export function pickerGenreGroups(year: number): { key: GenreGroupKey; name: string; icon: string; genres: GenreDef[] }[] {
  const avail = availableGenres(year);
  return GENRE_GROUPS.map((g) => ({ ...g, genres: avail.filter((d) => d.group === g.key) }))
    .filter((g) => g.genres.length > 0);
}

/** 某曲风在 UI 分组中的名字（展示用） */
export function genreGroupName(id: GenreId): string {
  const key = GENRE_MAP[id]?.group;
  return GENRE_GROUPS.find((g) => g.key === key)?.name ?? '其他';
}