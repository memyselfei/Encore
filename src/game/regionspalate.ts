/* 7 大市场曲风口味（调研校准 + 年代演变 + 周期波动）：
 * - 每个地区都有结构性的偏好（如美国乡村/嘻哈、英国摇滚/独立、欧陆 EDM/浩室、日本 J-Pop/City Pop、
 *   韩国 K-Pop/嘻哈/R&B、拉美拉丁/雷鬼顿、澳新摇滚/独立/乡村）
 * - 但口味不是固定的：叠加真实年代浪潮（如 1978 迪斯科、1991 油渍摇滚、2010s EDM、2018+ 拉丁/雷鬼顿、
 *   2020s 乡村回流、日本 City Pop 复兴等）+ 确定性慢周期，排名会随年代起伏变化
 * - 统一驱动：海外销量口味、地区榜风向、分地区打单推荐、专辑各市场选曲、向导地区卡片与地区口味图鉴
 */
import { GENRES, GENRE_MAP, genreAvailable, genreFit } from './genres';
import { evalCurve } from './rng';
import type { GenreId } from './types';

export type PalateMarketId = 'us' | 'uk' | 'europe' | 'japan' | 'korea' | 'latam' | 'anz';
export const PALATE_MARKET_IDS: PalateMarketId[] = ['us', 'uk', 'europe', 'japan', 'korea', 'latam', 'anz'];
export const ALL_GENRE_IDS: GenreId[] = GENRES.map((g) => g.id);

export interface RegionEraNote {
  from: number;
  to: number;
  label: string;
  text: string;
}

export interface RegionPalateDef {
  id: PalateMarketId | 'us';
  name: string;
  flag: string;
  overview: string;
  eras: RegionEraNote[];
  base: Partial<Record<GenreId, number>>;
  waves: Partial<Record<GenreId, [number, number][]>>;
}

const DEFAULT_BASE = 0.62;

/* 注：base = 结构性基础偏好（长期平均），waves = 真实年代浪潮倍率（相对基础值），周期项另加（见 cycleFactor） */
const DEFS: Record<string, RegionPalateDef> = {
  us: {
    id: 'us', name: '美国', flag: '🇺🇸',
    overview: '全球最大唱片市场与潮流策源地：乡村/Americana 有稳固基本盘，摇滚与流行跨越数代人，90 年代后嘻哈/R&B 成为主流，2010 年代后期拉丁/雷鬼顿与乡村回流并行。',
    eras: [
      { from: 1950, to: 1959, label: '1950s', text: '摇滚乐（Rock & Roll / 洛卡比里）与乡村、R&B 并起，大乐队与摇摆乐退潮；爵士仍流行。' },
      { from: 1960, to: 1969, label: '1960s', text: '英伦入侵与民谣摇滚（Folk Rock）走红，灵魂乐（Motown / Stax）与冲浪摇滚鼎盛。' },
      { from: 1970, to: 1979, label: '1970s', text: '专辑摇滚、迪斯科、放克、创作歌手与乡村流行并存；朋克在纽约/伦敦地下冒头。' },
      { from: 1980, to: 1989, label: '1980s', text: '合成器流行与流行摇滚、华丽金属盛行；嘻哈从街头崛起，R&B 回潮。' },
      { from: 1990, to: 1999, label: '1990s', text: '油渍摇滚（Grunge）与另类摇滚大爆发；嘻哈进入黄金年代，R&B 与乡村稳固。' },
      { from: 2000, to: 2009, label: '2000s', text: '嘻哈与 R&B 统治单曲榜，流行/乡村/摇滚多强并立，数字下载与彩铃时代开启。' },
      { from: 2010, to: 2019, label: '2010s', text: 'EDM 与流行巅峰，陷阱说唱崛起；后期拉丁/雷鬼顿迅速升温，乡村开始回流。' },
      { from: 2020, to: 2029, label: '2020s', text: '乡村与 Americana 强势复兴，嘻哈/陷阱与拉丁/雷鬼顿持续主流，流媒体让流派边界更模糊。' },
    ],
    base: {},
    waves: {
      rock: [[1950, 0.86], [1956, 1.0], [1965, 1.16], [1978, 1.1], [1994, 1.04], [2005, 0.9], [2020, 0.82], [2035, 0.84]],
      pop: [[1950, 1.0], [1965, 1.0], [1982, 1.12], [1998, 1.14], [2012, 1.12], [2022, 1.0], [2035, 1.0]],
      hiphop: [[1950, 0.7], [1982, 0.85], [1990, 1.06], [1998, 1.26], [2008, 1.3], [2018, 1.2], [2026, 1.06], [2035, 1.04]],
      rnb: [[1950, 0.85], [1962, 1.05], [1972, 1.02], [1992, 1.2], [2004, 1.28], [2014, 1.08], [2024, 1.14], [2035, 1.08]],
      country: [[1950, 1.12], [1962, 1.0], [1975, 0.95], [1992, 1.08], [2005, 1.02], [2018, 1.18], [2026, 1.22], [2035, 1.12]],
      disco: [[1950, 0.55], [1974, 0.95], [1978, 1.42], [1982, 1.05], [1988, 0.72], [2018, 0.95], [2026, 1.02], [2035, 0.9]],
      grunge: [[1950, 0.55], [1990, 1.0], [1993, 1.46], [1998, 1.08], [2008, 0.8], [2035, 0.8]],
      trap: [[1950, 0.45], [2012, 0.9], [2018, 1.24], [2025, 1.12], [2035, 1.04]],
      edm: [[1950, 0.45], [1990, 0.75], [2000, 0.88], [2012, 1.25], [2017, 1.16], [2025, 0.96], [2035, 0.95]],
      soul: [[1950, 0.8], [1962, 1.2], [1973, 1.16], [1985, 0.95], [2035, 0.92]],
      folk: [[1950, 0.9], [1962, 1.28], [1972, 1.08], [1998, 0.86], [2010, 0.96], [2035, 0.9]],
      reggaeton: [[1950, 0.35], [2004, 0.72], [2015, 0.98], [2020, 1.08], [2028, 1.0], [2035, 0.94]],
      latin: [[1950, 0.7], [1965, 0.85], [1999, 0.96], [2018, 1.04], [2026, 1.0], [2035, 0.96]],
      synthpop: [[1950, 0.35], [1980, 1.05], [1985, 1.22], [1992, 0.82], [2018, 0.95], [2022, 1.06], [2035, 0.92]],
      kpop: [[1950, 0.35], [2012, 0.82], [2018, 1.04], [2024, 1.12], [2035, 1.02]],
      rockabilly: [[1950, 0.7], [1956, 1.34], [1962, 1.1], [1972, 0.62], [1982, 0.78], [1992, 0.6], [2035, 0.58]],
      swing: [[1950, 1.1], [1956, 0.8], [1962, 0.4], [1998, 0.72], [2004, 0.45], [2035, 0.4]],
      smoothjazz: [[1950, 0.35], [1986, 1.0], [1994, 1.02], [2004, 0.86], [2035, 0.78]],
      metal: [[1950, 0.35], [1988, 0.9], [1992, 0.98], [2004, 0.86], [2035, 0.82]],
      punk: [[1950, 0.45], [1977, 1.12], [1983, 1.05], [1994, 1.05], [2004, 0.88], [2035, 0.82]],
      altrock: [[1950, 0.45], [1992, 0.98], [1998, 0.95], [2010, 0.88], [2035, 0.88]],
      indie: [[1950, 0.45], [1995, 0.86], [2008, 1.06], [2016, 1.0], [2035, 0.92]],
      emo: [[1950, 0.25], [2004, 1.05], [2009, 1.0], [2018, 0.82], [2035, 0.8]],
      americana: [[1950, 0.45], [2000, 0.9], [2014, 1.12], [2024, 1.15], [2035, 1.06]],
      bluegrass: [[1950, 0.9], [1960, 0.86], [2000, 0.9], [2016, 1.0], [2035, 0.94]],
      house: [[1950, 0.35], [1988, 0.86], [1996, 0.94], [2000, 0.86], [2014, 0.94], [2024, 0.9], [2035, 0.88]],
      gospel: [[1950, 1.0], [1970, 1.06], [2035, 0.98]],
      jazz: [[1950, 1.05], [1965, 1.0], [1990, 0.94], [2035, 0.92]],
      blues: [[1950, 1.04], [1970, 1.02], [2035, 0.94]],
      classical: [[1950, 0.86], [1980, 0.84], [2035, 0.82]],
      funk: [[1950, 0.5], [1972, 1.02], [1982, 0.96], [2035, 0.9]],
      reggae: [[1950, 0.3], [1976, 1.02], [1984, 1.0], [2035, 0.84]],
      jpop: [[1950, 0.45], [2035, 0.55]],
      citypop: [[1950, 0.4], [1985, 0.62], [2035, 0.5]],
    },
  },
  uk: {
    id: 'uk', name: '英国', flag: '🇬🇧',
    overview: '世界第三大唱片市场之一：摇滚、独立/另类摇滚、合成器流行、朋克、舞曲/浩室与灵魂乐是文化底色；流行常年强势，嘻哈/grime 在 2000 年代后破圈，乡村历来偏小众。',
    eras: [
      { from: 1950, to: 1959, label: '1950s', text: '传统流行与摇摆退潮，美式 Rock & Roll 与 Skiffle 传入，摇滚乐萌芽。' },
      { from: 1960, to: 1969, label: '1960s', text: '英伦入侵（Beatles / Rolling Stones）让英国摇滚席卷全球，节奏布鲁斯与迷幻摇滚盛行。' },
      { from: 1970, to: 1979, label: '1970s', text: '华丽摇滚、朋克（Sex Pistols）大爆发，雷鬼、迪斯科与电子实验并起。' },
      { from: 1980, to: 1989, label: '1980s', text: '新浪潮与合成器流行（New Order / Depeche Mode）、独立厂牌与酸性浩室/锐舞文化兴起。' },
      { from: 1990, to: 1999, label: '1990s', text: 'Britpop 与独立摇滚（Oasis / Blur）、电子舞曲与 drum & bass 主导青年文化。' },
      { from: 2000, to: 2009, label: '2000s', text: '独立摇滚/后朋克复兴与流行并立，grime 与英国嘻哈在地下成长，乡村依旧边缘。' },
      { from: 2010, to: 2019, label: '2010s', text: '流行与舞曲主导主流，英国说唱/grime 进入主流视野，合成器流行回潮。' },
      { from: 2020, to: 2029, label: '2020s', text: '流行、独立摇滚、电子与英国说唱多元并存；乡村/ Americana 仍属小众口味。' },
    ],
    base: {
      rock: 1.26, indie: 1.26, altrock: 1.18, pop: 1.18, synthpop: 1.16, punk: 1.1, edm: 1.08, house: 1.1, soul: 1.04, rnb: 1.0,
      hiphop: 0.98, grunge: 0.96, metal: 0.92, emo: 1.0, reggae: 0.92, folk: 0.96, blues: 0.88, classical: 0.88, jazz: 0.86, disco: 0.92,
      funk: 0.9, swing: 0.7, rockabilly: 0.86, americana: 0.84, country: 0.72, bluegrass: 0.55, smoothjazz: 0.74, kpop: 0.92, jpop: 0.62,
      citypop: 0.62, latin: 0.72, reggaeton: 0.88, trap: 0.92, gospel: 0.78,
    },
    waves: {
      rock: [[1950, 0.9], [1963, 1.12], [1972, 1.16], [1980, 1.06], [1995, 1.14], [2003, 1.02], [2015, 0.96], [2035, 0.96]],
      indie: [[1950, 0.45], [1990, 1.02], [1995, 1.3], [2002, 1.1], [2012, 1.12], [2022, 1.04], [2035, 1.0]],
      synthpop: [[1950, 0.45], [1979, 0.98], [1982, 1.34], [1988, 1.16], [1994, 0.86], [2019, 0.98], [2022, 1.18], [2035, 1.08]],
      punk: [[1950, 0.45], [1976, 0.98], [1978, 1.42], [1983, 1.26], [1990, 0.9], [2035, 0.84]],
      pop: [[1950, 0.92], [1965, 1.04], [1982, 1.12], [1997, 1.16], [2012, 1.14], [2035, 1.04]],
      edm: [[1950, 0.35], [1989, 0.98], [1994, 1.24], [2002, 1.08], [2013, 1.22], [2021, 1.06], [2035, 1.0]],
      house: [[1950, 0.35], [1988, 1.02], [1995, 1.2], [2004, 1.08], [2014, 1.04], [2035, 1.0]],
      rockabilly: [[1950, 0.6], [1956, 1.22], [1962, 0.9], [1982, 0.8], [2035, 0.6]],
      swing: [[1950, 0.95], [1956, 0.52], [2035, 0.45]],
      grunge: [[1950, 0.45], [1992, 1.08], [1995, 1.1], [2005, 0.82], [2035, 0.8]],
      altrock: [[1950, 0.45], [1992, 1.08], [1998, 1.1], [2010, 0.96], [2035, 0.92]],
      emo: [[1950, 0.25], [2005, 1.12], [2010, 1.02], [2020, 0.88], [2035, 0.86]],
      hiphop: [[1950, 0.45], [1992, 0.92], [2006, 1.08], [2018, 1.16], [2026, 1.06], [2035, 1.0]],
      trap: [[1950, 0.25], [2014, 0.92], [2019, 1.16], [2035, 1.0]],
      rnb: [[1950, 0.6], [1970, 0.96], [1998, 1.04], [2008, 1.14], [2020, 1.06], [2035, 1.02]],
      soul: [[1950, 0.6], [1966, 1.22], [1976, 1.08], [2035, 0.96]],
      country: [[1950, 0.72], [2005, 0.8], [2035, 0.72]],
      reggae: [[1950, 0.35], [1975, 1.02], [1982, 1.06], [2035, 0.9]],
      disco: [[1950, 0.35], [1976, 0.96], [1979, 1.16], [1984, 0.92], [2035, 0.86]],
      kpop: [[1950, 0.35], [2012, 0.9], [2022, 1.06], [2035, 0.98]],
      jazz: [[1950, 0.9], [1960, 0.98], [1985, 0.9], [2035, 0.86]],
      classical: [[1950, 0.9], [1995, 0.92], [2035, 0.88]],
      folk: [[1950, 0.8], [1965, 1.12], [1975, 0.98], [2010, 0.98], [2035, 0.94]],
      metal: [[1950, 0.35], [1986, 1.0], [1992, 1.02], [2035, 0.9]],
      funk: [[1950, 0.45], [1974, 1.08], [2035, 0.9]],
      blues: [[1950, 0.96], [1968, 1.02], [2035, 0.88]],
    },
  },
  europe: {
    id: 'europe', name: '欧洲大陆', flag: '🇪🇺',
    overview: '德/法/意/西/北欧等组成的欧洲大陆：电子舞曲、浩室、迪斯科与合成器流行是通用语言，金属与古典/爵士有稳定受众；流行常年强势，2010 年代后 K-Pop 与拉丁/雷鬼顿明显升温，乡村历来偏小众。',
    eras: [
      { from: 1950, to: 1959, label: '1950s', text: '各国本土流行、香颂与爵士/古典为主，摇摆余温尚在；洛卡比里传入。' },
      { from: 1960, to: 1969, label: '1960s', text: '摇滚与流行浪潮（法国 yé-yé、意大利/德国流行）兴起，英美摇滚席卷欧陆。' },
      { from: 1970, to: 1979, label: '1970s', text: '迪斯科与欧陆舞曲（Boney M / ABBA 效应）称霸舞池，前卫摇滚与金属成长。' },
      { from: 1980, to: 1989, label: '1980s', text: '合成器流行、Italo Disco 与欧洲金属（Iron Maiden / Scorpions）盛行。' },
      { from: 1990, to: 1999, label: '1990s', text: 'Eurodance、浩室与 Trance 大爆发（90 年代中后期起 EDM 成为大陆通用语言），金属仍强。' },
      { from: 2000, to: 2009, label: '2000s', text: 'EDM/浩室主流化，流行与摇滚并立，金属在东欧/北欧稳固，嘻哈渗透。' },
      { from: 2010, to: 2019, label: '2010s', text: 'EDM 巅峰（Tomorrowland 一代），浩室/流行强势，拉丁/雷鬼顿与 K-Pop 进入主流视野。' },
      { from: 2020, to: 2029, label: '2020s', text: 'EDM 与浩室仍强，但流行/嘻哈/拉丁与 K-Pop 升温，口味更趋多元。' },
    ],
    base: {
      edm: 1.32, house: 1.3, disco: 1.24, synthpop: 1.16, pop: 1.16, metal: 1.16, rock: 0.98, classical: 1.02, jazz: 1.0, funk: 1.0,
      latin: 0.94, reggaeton: 0.98, reggae: 0.94, hiphop: 0.9, rnb: 0.9, trap: 0.86, folk: 0.88, punk: 0.9, grunge: 0.82, altrock: 1.0,
      indie: 1.02, emo: 0.88, country: 0.56, americana: 0.52, bluegrass: 0.48, rockabilly: 0.62, blues: 0.88, gospel: 0.66, swing: 0.66,
      smoothjazz: 0.8, kpop: 1.0, jpop: 0.55, citypop: 0.62, soul: 0.92,
    },
    waves: {
      edm: [[1950, 0.35], [1974, 0.5], [1988, 0.88], [1994, 1.2], [2000, 1.08], [2012, 1.32], [2018, 1.2], [2024, 1.04], [2035, 0.98]],
      house: [[1950, 0.3], [1986, 0.7], [1992, 1.08], [2002, 1.16], [2010, 1.08], [2016, 1.16], [2024, 1.14], [2035, 1.06]],
      disco: [[1950, 0.4], [1974, 0.9], [1978, 1.5], [1982, 1.1], [1987, 0.8], [2019, 0.94], [2024, 1.04], [2035, 0.9]],
      pop: [[1950, 0.86], [1965, 1.0], [1982, 1.14], [1998, 1.14], [2012, 1.2], [2022, 1.18], [2035, 1.08]],
      synthpop: [[1950, 0.4], [1978, 0.86], [1982, 1.34], [1988, 1.16], [1994, 0.86], [2035, 0.92]],
      metal: [[1950, 0.3], [1980, 0.82], [1987, 1.36], [1996, 1.24], [2006, 1.04], [2035, 0.98]],
      rock: [[1950, 0.8], [1965, 1.08], [1978, 1.04], [1992, 1.04], [2004, 0.94], [2035, 0.92]],
      punk: [[1950, 0.4], [1978, 1.02], [1985, 0.98], [2035, 0.86]],
      hiphop: [[1950, 0.4], [1998, 0.92], [2008, 1.06], [2018, 1.12], [2028, 1.04], [2035, 1.0]],
      reggaeton: [[1950, 0.3], [2005, 0.82], [2015, 1.04], [2021, 1.1], [2030, 1.02], [2035, 0.98]],
      latin: [[1950, 0.6], [2000, 0.94], [2018, 1.04], [2026, 1.0], [2035, 0.96]],
      trap: [[1950, 0.25], [2015, 0.9], [2020, 0.96], [2035, 0.92]],
      kpop: [[1950, 0.3], [2010, 0.92], [2018, 1.06], [2024, 1.1], [2035, 1.04]],
      classical: [[1950, 1.1], [1970, 1.06], [2000, 1.0], [2035, 0.98]],
      jazz: [[1950, 1.02], [1965, 1.04], [1990, 1.0], [2035, 0.96]],
      rnb: [[1950, 0.6], [1998, 1.02], [2008, 1.08], [2020, 1.02], [2035, 0.98]],
      folk: [[1950, 0.9], [1972, 1.06], [2035, 0.9]],
      rockabilly: [[1950, 0.5], [1958, 1.12], [1965, 0.82], [2035, 0.6]],
      swing: [[1950, 1.06], [1956, 0.86], [1962, 0.5], [2035, 0.45]],
      altrock: [[1950, 0.45], [1995, 1.04], [2008, 1.08], [2035, 0.98]],
      indie: [[1950, 0.45], [1995, 1.02], [2008, 1.08], [2035, 0.98]],
      emo: [[1950, 0.25], [2006, 1.02], [2012, 0.94], [2035, 0.86]],
      blues: [[1950, 1.0], [1970, 1.02], [2035, 0.9]],
      reggae: [[1950, 0.35], [1979, 1.06], [2035, 0.92]],
      funk: [[1950, 0.45], [1974, 1.1], [2035, 0.94]],
      gospel: [[1950, 0.8], [2035, 0.7]],
    },
  },
  japan: {
    id: 'japan', name: '日本', flag: '🇯🇵',
    overview: '全球第二大唱片市场、最舍得买实体的市场：J-Pop 与摇滚长期坚挺，80 年代 City Pop 与合成器流行在 2018 年后全球回潮；爵士/古典/金属有稳定受众，K-Pop 在 2010 年代后强势，嘻哈/R&B 成长中，乡村基本不吃香。',
    eras: [
      { from: 1950, to: 1959, label: '1950s', text: '爵士/摇摆与歌谣曲前身为主，古典与蓝调有一定受众；洛卡比里随摇滚乐传入。' },
      { from: 1960, to: 1969, label: '1960s', text: 'Group Sounds 摇滚与民谣（フォーク）兴起，爵士咖啡馆文化鼎盛。' },
      { from: 1970, to: 1979, label: '1970s', text: '新音乐（New Music）、民谣与摇滚成长；爵士/融合（Fusion）黄金期。' },
      { from: 1980, to: 1989, label: '1980s', text: 'City Pop、合成器流行与偶像流行（松田圣子/中森明菜）全盛，摇滚势头强劲。' },
      { from: 1990, to: 1999, label: '1990s', text: 'J-Rock / J-Pop 黄金期（B\'z、Mr.Children、宇多田光），视觉系金属兴起，CD 销量惊人。' },
      { from: 2000, to: 2009, label: '2000s', text: 'J-Pop 与摇滚/动画歌曲主流，嘻哈与 R&B 成长，实体 CD 与多版本单曲盛行。' },
      { from: 2010, to: 2019, label: '2010s', text: '偶像团体与 K-Pop 热潮（TWICE/BTS），J-Rock 稳固；后期 City Pop 在流媒体时代被全球再发现。' },
      { from: 2020, to: 2029, label: '2020s', text: 'J-Pop 持续主流，City Pop 回潮（2018–2024 高峰），动画歌曲、摇滚与嘻哈/R&B 多元并进，K-Pop 仍强。' },
    ],
    base: {
      jpop: 1.46, citypop: 1.36, rock: 1.26, pop: 1.24, synthpop: 1.14, jazz: 1.14, classical: 1.08, metal: 1.04, edm: 1.02, disco: 1.0,
      funk: 1.0, hiphop: 0.9, rnb: 0.94, soul: 0.88, punk: 0.9, folk: 0.82, kpop: 1.1, altrock: 1.04, indie: 1.06, emo: 0.9,
      grunge: 0.82, house: 0.96, country: 0.48, americana: 0.48, bluegrass: 0.44, rockabilly: 0.56, reggae: 0.72, latin: 0.72, reggaeton: 0.78,
      trap: 0.86, blues: 0.82, gospel: 0.7, swing: 0.68, smoothjazz: 0.96,
    },
    waves: {
      jpop: [[1950, 0.55], [1965, 0.8], [1975, 1.06], [1990, 1.16], [2005, 1.12], [2018, 1.12], [2035, 1.1]],
      citypop: [[1950, 0.35], [1978, 0.6], [1982, 1.24], [1989, 1.28], [1992, 1.0], [2017, 0.98], [2020, 1.36], [2026, 1.22], [2035, 1.08]],
      rock: [[1950, 0.6], [1968, 0.94], [1985, 1.18], [1995, 1.28], [2005, 1.2], [2015, 1.08], [2035, 1.06]],
      pop: [[1950, 0.9], [1970, 1.02], [1985, 1.14], [1998, 1.2], [2012, 1.12], [2035, 1.1]],
      synthpop: [[1950, 0.3], [1978, 0.84], [1982, 1.28], [1990, 1.36], [2000, 1.18], [2010, 1.06], [2035, 0.96]],
      jazz: [[1950, 0.9], [1965, 0.96], [1978, 1.26], [1992, 1.18], [2004, 1.04], [2035, 0.98]],
      metal: [[1950, 0.3], [1984, 0.94], [1992, 1.2], [2002, 1.06], [2035, 0.98]],
      classical: [[1950, 1.0], [1980, 1.08], [2000, 1.04], [2035, 1.0]],
      kpop: [[1950, 0.35], [2004, 0.9], [2012, 1.08], [2019, 1.28], [2026, 1.18], [2035, 1.1]],
      hiphop: [[1950, 0.35], [2000, 0.88], [2014, 1.04], [2022, 1.12], [2035, 1.02]],
      rnb: [[1950, 0.5], [1998, 0.94], [2012, 1.06], [2035, 1.0]],
      edm: [[1950, 0.3], [1995, 0.9], [2012, 1.08], [2024, 1.06], [2035, 1.0]],
      disco: [[1950, 0.4], [1976, 0.96], [1979, 1.14], [1984, 1.0], [2035, 0.9]],
      rockabilly: [[1950, 0.4], [1958, 0.98], [1965, 0.7], [2035, 0.5]],
      swing: [[1950, 0.9], [1958, 0.55], [2035, 0.45]],
      folk: [[1950, 0.84], [1970, 1.06], [2035, 0.86]],
      punk: [[1950, 0.35], [1980, 1.0], [1995, 0.98], [2035, 0.88]],
      altrock: [[1950, 0.35], [1990, 1.02], [2006, 1.08], [2035, 0.98]],
      indie: [[1950, 0.35], [1998, 1.02], [2012, 1.1], [2035, 1.0]],
      reggae: [[1950, 0.35], [1980, 0.88], [2035, 0.72]],
    },
  },
  korea: {
    id: 'korea', name: '韩国', flag: '🇰🇷',
    overview: 'K-Pop 是绝对主线，2010 年代后随 BTS/Blackpink 全球化；嘻哈、R&B、EDM/浩室与抒情流行构成主流基础，独立/城市流行与拉丁/雷鬼顿在年轻听众中扩散；摇滚曾盛极一时但 2000 年代后转弱，乡村基本冷门。',
    eras: [
      { from: 1950, to: 1969, label: '1950–60s', text: '摇摆/爵士与演歌式流行（Trot）为主，美军俱乐部与西方流行影响下摇滚乐萌芽。' },
      { from: 1970, to: 1979, label: '1970s', text: '摇滚与校园民谣（포크）流行，青年文化抬头。' },
      { from: 1980, to: 1989, label: '1980s', text: '抒情流行与舞曲主导，摇滚平稳，民谣余温。' },
      { from: 1990, to: 1999, label: '1990s', text: '徐太志与孩子们带起嘻哈/新杰克摇摆，第一代偶像流行（K-Pop）诞生。' },
      { from: 2000, to: 2009, label: '2000s', text: '偶像流行扩张，R&B/嘻哈走强，K-Pop 开始走向亚洲；摇滚转弱。' },
      { from: 2010, to: 2019, label: '2010s', text: 'K-Pop 全球化（BTS/Blackpink），EDM/浩室与嘻哈/R&B 强势，R&B 抒情主流。' },
      { from: 2020, to: 2029, label: '2020s', text: 'K-Pop 与嘻哈/R&B 主导，EDM/浩室、城市流行/独立摇滚与拉丁/雷鬼顿在年轻听众中扩散；乡村仍冷门。' },
    ],
    base: {
      kpop: 1.68, pop: 1.3, rnb: 1.16, hiphop: 1.14, edm: 1.08, house: 1.04, trap: 1.06, soul: 0.98, disco: 0.94, funk: 0.92,
      rock: 0.8, metal: 0.66, punk: 0.64, altrock: 0.84, indie: 1.04, synthpop: 1.0, grunge: 0.6, folk: 0.72, country: 0.4, americana: 0.38,
      bluegrass: 0.35, rockabilly: 0.35, reggae: 0.62, latin: 0.78, reggaeton: 0.92, jazz: 0.86, classical: 0.94, blues: 0.7, gospel: 0.86,
      swing: 0.5, smoothjazz: 0.88, emo: 0.82, jpop: 0.76, citypop: 0.86,
    },
    waves: {
      kpop: [[1950, 0.25], [1992, 0.6], [1998, 1.0], [2006, 1.1], [2012, 1.24], [2019, 1.26], [2026, 1.2], [2035, 1.14]],
      pop: [[1950, 0.92], [1970, 0.9], [1985, 1.02], [1998, 1.16], [2012, 1.12], [2035, 1.08]],
      rnb: [[1950, 0.4], [1994, 0.82], [2004, 1.16], [2014, 1.24], [2024, 1.14], [2035, 1.08]],
      hiphop: [[1950, 0.3], [1996, 0.84], [2006, 1.12], [2015, 1.32], [2024, 1.24], [2035, 1.12]],
      trap: [[1950, 0.25], [2014, 0.96], [2019, 1.12], [2035, 1.04]],
      edm: [[1950, 0.25], [2008, 0.84], [2015, 1.26], [2022, 1.14], [2035, 1.06]],
      house: [[1950, 0.25], [2008, 0.98], [2016, 1.16], [2035, 1.04]],
      rock: [[1950, 0.5], [1975, 1.92], [1986, 1.3], [1998, 0.88], [2008, 0.68], [2035, 0.68]],
      metal: [[1950, 0.3], [1990, 0.84], [2000, 0.74], [2035, 0.66]],
      classical: [[1950, 0.9], [1995, 0.94], [2035, 0.92]],
      folk: [[1950, 0.78], [1972, 1.3], [1984, 1.28], [1995, 0.86], [2035, 0.74]],
      jpop: [[1950, 0.5], [1985, 0.9], [1998, 0.72], [2035, 0.76]],
      citypop: [[1950, 0.3], [1985, 0.85], [1992, 0.8], [2019, 0.95], [2035, 0.88]],
      indie: [[1950, 0.3], [1998, 0.9], [2008, 1.08], [2018, 1.12], [2035, 1.04]],
      reggaeton: [[1950, 0.3], [2015, 0.86], [2022, 1.02], [2035, 0.96]],
      latin: [[1950, 0.5], [2016, 0.88], [2035, 0.84]],
      country: [[1950, 0.5], [2000, 0.42], [2035, 0.4]],
      disco: [[1950, 0.45], [1980, 1.04], [2035, 0.94]],
      synthpop: [[1950, 0.35], [1985, 1.0], [2012, 1.0], [2035, 0.98]],
      gospel: [[1950, 0.86], [2000, 0.92], [2035, 0.86]],
    },
  },
  latam: {
    id: 'latam', name: '拉丁美洲', flag: '🌎',
    overview: '拉丁与雷鬼顿的绝对主场：拉丁流行/舞曲与雷鬼顿（2010 年代后全球爆发）长期霸榜，雷鬼、摇滚 en español、流行、迪斯科与 EDM 各有基本盘；2016 年后拉丁陷阱崛起，乡村与美式民谣几乎无人问津。',
    eras: [
      { from: 1950, to: 1959, label: '1950s', text: '拉美民谣/波莱罗/曼波等本土舞曲与流行主导，摇摆余温，洛卡比里传入。' },
      { from: 1960, to: 1969, label: '1960s', text: '拉丁流行与摇滚（英伦入侵效应）兴起，新歌运动与民谣扎根。' },
      { from: 1970, to: 1979, label: '1970s', text: '迪斯科与加勒比雷鬼浪潮（1978–82 高峰）并进，拉美民谣与摇滚成长。' },
      { from: 1980, to: 1989, label: '1980s', text: 'Rock en español 与合成器流行兴起，雷鬼（reggae en español）广泛传播。' },
      { from: 1990, to: 1999, label: '1990s', text: '拉丁流行（Latin Pop）蓄力，摇滚与雷鬼并进，舞曲与流行融合。' },
      { from: 2000, to: 2009, label: '2000s', text: 'Reggaetón 兴起（Daddy Yankee 等），拉丁流行与 Rock en español 强势。' },
      { from: 2010, to: 2019, label: '2010s', text: '拉丁/Reggaetón 全球大爆发（Despacito、Bad Bunny），EDM 与拉丁陷阱（2016+）崛起。' },
      { from: 2020, to: 2029, label: '2020s', text: 'Reggaetón / Latin 绝对主导，拉丁陷阱、流行、摇滚与电子多元并存，乡村几乎无人问津。' },
    ],
    base: {
      latin: 1.56, reggaeton: 1.62, reggae: 1.1, pop: 1.08, disco: 1.0, edm: 1.02, rock: 0.96, hiphop: 0.88, trap: 0.98, rnb: 0.86,
      funk: 0.9, soul: 0.84, synthpop: 0.9, folk: 0.86, country: 0.48, americana: 0.44, bluegrass: 0.4, rockabilly: 0.58, blues: 0.76, jazz: 0.82,
      classical: 0.82, gospel: 0.86, swing: 0.62, smoothjazz: 0.82, kpop: 0.96, jpop: 0.72, citypop: 0.56, house: 1.0, punk: 0.8, metal: 0.86,
      grunge: 0.74, altrock: 0.9, indie: 0.92, emo: 0.84,
    },
    waves: {
      latin: [[1950, 1.0], [1970, 1.02], [1999, 1.14], [2010, 1.08], [2018, 1.18], [2026, 1.16], [2035, 1.1]],
      reggaeton: [[1950, 0.18], [2004, 1.04], [2010, 1.1], [2016, 1.2], [2020, 1.36], [2028, 1.26], [2035, 1.16]],
      reggae: [[1950, 0.4], [1974, 1.1], [1979, 1.95], [1992, 1.2], [2004, 0.98], [2035, 0.92]],
      rock: [[1950, 0.7], [1980, 0.95], [1988, 1.3], [1993, 1.72], [2000, 1.45], [2008, 1.05], [2035, 0.9]],
      pop: [[1950, 0.9], [1980, 1.06], [1998, 1.12], [2012, 1.12], [2035, 1.06]],
      disco: [[1950, 0.3], [1976, 1.0], [1979, 1.62], [1985, 0.86], [2019, 0.92], [2024, 1.0], [2035, 0.9]],
      edm: [[1950, 0.25], [2008, 0.86], [2016, 1.18], [2024, 1.06], [2035, 1.0]],
      trap: [[1950, 0.2], [2015, 0.92], [2019, 1.18], [2028, 1.14], [2035, 1.06]],
      folk: [[1950, 0.9], [1970, 1.16], [1982, 1.08], [1995, 0.94], [2035, 0.88]],
      hiphop: [[1950, 0.3], [2004, 0.9], [2014, 1.04], [2035, 1.0]],
      synthpop: [[1950, 0.3], [1982, 0.98], [1988, 1.04], [1993, 0.86], [2035, 0.86]],
      rnb: [[1950, 0.5], [2000, 0.96], [2012, 1.06], [2035, 0.96]],
      kpop: [[1950, 0.3], [2012, 0.92], [2020, 1.08], [2035, 1.0]],
      house: [[1950, 0.25], [1995, 0.94], [2004, 1.04], [2016, 1.06], [2035, 1.0]],
      metal: [[1950, 0.3], [1990, 0.98], [2000, 0.96], [2035, 0.86]],
      punk: [[1950, 0.3], [1985, 0.9], [1995, 0.9], [2035, 0.8]],
      altrock: [[1950, 0.3], [1992, 0.98], [2002, 1.02], [2035, 0.9]],
      indie: [[1950, 0.3], [2002, 0.98], [2012, 1.06], [2035, 0.98]],
      emo: [[1950, 0.25], [2005, 0.96], [2012, 0.94], [2035, 0.86]],
      rockabilly: [[1950, 0.5], [1958, 1.0], [1965, 0.7], [2035, 0.55]],
      swing: [[1950, 1.0], [1956, 0.78], [1962, 0.46], [2035, 0.42]],
      soul: [[1950, 0.5], [1968, 1.0], [1976, 0.96], [2035, 0.86]],
      jazz: [[1950, 0.9], [1960, 0.96], [2035, 0.86]],
      gospel: [[1950, 0.82], [2035, 0.8]],
    },
  },
  anz: {
    id: 'anz', name: '澳新与其他英语市场', flag: '🌏',
    overview: '澳大利亚、新西兰等英语市场：口味接近英美主流，摇滚/独立摇滚与另类摇滚是文化底色，乡村/Americana 有稳定基本盘，流行、EDM、嘻哈与 R&B 各占一席；规模不大但稳定，是英语艺人巡演与出口的顺路站。',
    eras: [
      { from: 1950, to: 1959, label: '1950s', text: '乡村与 Rock & Roll / 洛卡比里流行，传统流行与摇摆余温。' },
      { from: 1960, to: 1969, label: '1960s', text: '摇滚与民谣盛行，本地摇滚乐队崭露头角（Easybeats 等）。' },
      { from: 1970, to: 1979, label: '1970s', text: 'Pub Rock 与硬摇滚（AC/DC）崛起，迪斯科与乡村并行。' },
      { from: 1980, to: 1989, label: '1980s', text: '合成器流行、摇滚与本土 Pub Rock 活跃，独立音乐与校园电台文化萌芽。' },
      { from: 1990, to: 1999, label: '1990s', text: '油渍/另类摇滚与独立摇滚（Silverchair、INXS 余波），电子/舞曲起步。' },
      { from: 2000, to: 2009, label: '2000s', text: '独立摇滚与另类摇滚（Wolfmother 等）、流行与乡村稳定，EDM 进入。' },
      { from: 2010, to: 2019, label: '2010s', text: '独立/另类摇滚（Tame Impala 等）、EDM 与流行并立，乡村与嘻哈升温。' },
      { from: 2020, to: 2029, label: '2020s', text: '摇滚/独立/乡村/EDM/流行多元并存，嘻哈、K-Pop 与拉丁温和增长。' },
    ],
    base: {
      rock: 1.22, country: 1.16, indie: 1.16, altrock: 1.14, pop: 1.1, americana: 1.06, edm: 1.04, house: 1.02, synthpop: 1.0, hiphop: 0.98,
      rnb: 0.96, soul: 0.94, folk: 1.0, blues: 0.98, grunge: 0.98, punk: 1.0, metal: 0.94, emo: 1.0, reggae: 0.92, latin: 0.8,
      reggaeton: 0.86, trap: 0.94, rockabilly: 0.96, bluegrass: 0.82, jazz: 0.86, classical: 0.86, gospel: 0.76, swing: 0.64, smoothjazz: 0.78,
      kpop: 1.0, jpop: 0.58, citypop: 0.56, disco: 0.88, funk: 0.9,
    },
    waves: {
      rock: [[1950, 0.94], [1968, 1.08], [1988, 1.16], [1998, 1.16], [2012, 1.12], [2020, 1.04], [2035, 0.98]],
      country: [[1950, 1.0], [1975, 1.04], [1998, 1.02], [2012, 1.16], [2022, 1.18], [2035, 1.08]],
      pop: [[1950, 0.9], [1995, 1.02], [2012, 1.18], [2020, 1.06], [2035, 1.0]],
      indie: [[1950, 0.3], [1995, 0.92], [2006, 1.22], [2016, 1.26], [2026, 1.06], [2035, 1.0]],
      altrock: [[1950, 0.35], [1992, 1.06], [1998, 1.16], [2010, 1.04], [2035, 0.98]],
      edm: [[1950, 0.22], [2008, 0.9], [2014, 1.26], [2020, 1.12], [2024, 1.02], [2035, 0.98]],
      grunge: [[1950, 0.3], [1991, 1.04], [1995, 1.14], [2035, 0.9]],
      rockabilly: [[1950, 0.55], [1956, 1.18], [1962, 0.92], [2035, 0.66]],
      swing: [[1950, 0.95], [1958, 0.5], [2035, 0.42]],
      folk: [[1950, 0.9], [1965, 1.1], [2035, 0.96]],
      blues: [[1950, 1.0], [1970, 1.04], [2035, 0.94]],
      synthpop: [[1950, 0.22], [1982, 1.04], [1988, 1.08], [1994, 0.88], [2020, 0.96], [2035, 0.9]],
      hiphop: [[1950, 0.25], [1995, 0.88], [2008, 1.02], [2016, 1.22], [2026, 1.02], [2035, 0.96]],
      trap: [[1950, 0.2], [2014, 0.9], [2020, 1.04], [2035, 0.96]],
      rnb: [[1950, 0.5], [2004, 0.98], [2014, 1.08], [2035, 0.98]],
      house: [[1950, 0.22], [1994, 0.96], [2004, 1.04], [2016, 1.06], [2035, 1.0]],
      emo: [[1950, 0.22], [2005, 1.08], [2012, 0.98], [2035, 0.88]],
      metal: [[1950, 0.3], [1988, 0.98], [1995, 1.02], [2035, 0.92]],
      punk: [[1950, 0.32], [1978, 1.06], [1994, 1.06], [2035, 0.92]],
      reggae: [[1950, 0.28], [1978, 1.02], [1990, 1.02], [2035, 0.9]],
      kpop: [[1950, 0.25], [2012, 0.9], [2022, 1.06], [2035, 0.96]],
      disco: [[1950, 0.28], [1977, 1.02], [1983, 0.88], [2035, 0.84]],
      americana: [[1950, 0.6], [2010, 1.04], [2022, 1.08], [2035, 1.04]],
      soul: [[1950, 0.6], [1968, 1.06], [2035, 0.94]],
      jazz: [[1950, 0.9], [1960, 0.96], [2035, 0.86]],
      classical: [[1950, 0.9], [2035, 0.86]],
      gospel: [[1950, 0.8], [2035, 0.74]],
      latin: [[1950, 0.5], [2018, 0.92], [2035, 0.84]],
      reggaeton: [[1950, 0.2], [2016, 0.9], [2024, 0.94], [2035, 0.88]],
      funk: [[1950, 0.45], [1974, 1.04], [2035, 0.9]],
    },
  },
};

/* r1022：子流派的地区结构性口味覆盖（未列出的子流派继承家族的 base / wave；这里只写与家族不同的部分） */
const SUB_REGION_BASE: Record<string, Partial<Record<GenreId, number>>> = {
  uk: {
    dancepop: 1.22, electropop: 1.18, poprock: 1.12, teenpop: 1.1, altpop: 1.2, adultpop: 1.08,
    classicrock: 1.22, hardrock: 1.08, glammetal: 0.9, poppunk: 1.24, postgrunge: 0.95,
    contemporaryrnb: 1.02, newjackswing: 0.96, neosoul: 0.98, altrnb: 1.05,
    boombap: 0.9, gangstarap: 0.85, crunk: 0.7, drill: 1.15, poprap: 1.0,
    classiccountry: 0.7, neotraditional: 0.68, brocountry: 0.6, outlawcountry: 0.76, countrypop: 0.72,
    latinpop: 0.85, eurodance: 1.12, trance: 1.12, dubstep: 1.18, tropicalhouse: 1.15,
  },
  europe: {
    dancepop: 1.2, electropop: 1.22, eurodance: 1.38, trance: 1.34, tropicalhouse: 1.05, dubstep: 1.05,
    teenpop: 1.05, poprock: 1.0, altpop: 1.02, classicrock: 1.02, hardrock: 1.12, glammetal: 1.1,
    poppunk: 1.05, postgrunge: 0.9, contemporaryrnb: 0.9, newjackswing: 0.88, altrnb: 0.95,
    boombap: 0.85, drill: 0.95, poprap: 0.95, brocountry: 0.52, countrypop: 0.55, latinpop: 1.05,
  },
  japan: {
    electropop: 1.18, dancepop: 1.12, teenpop: 1.05, adultpop: 1.0, altpop: 0.95, poprock: 1.12,
    classicrock: 1.02, hardrock: 1.0, poppunk: 1.1, contemporaryrnb: 0.95, neosoul: 0.9, boombap: 0.9,
    latinpop: 0.85, eurodance: 1.0, trance: 0.95, dubstep: 0.85, tropicalhouse: 0.95,
    classiccountry: 0.5, countrypop: 0.5, brocountry: 0.42, neotraditional: 0.46,
  },
  korea: {
    dancepop: 1.22, electropop: 1.12, teenpop: 1.05, altpop: 1.0, poprap: 1.12,
    contemporaryrnb: 1.15, altrnb: 1.12, boombap: 0.95, gangstarap: 0.8, crunk: 0.75, drill: 0.9,
    poprock: 0.8, eurodance: 1.05, tropicalhouse: 1.05,
    classiccountry: 0.42, countrypop: 0.46, brocountry: 0.4, neotraditional: 0.42,
  },
  latam: {
    latinpop: 1.45, countrypop: 0.55, brocountry: 0.4, classiccountry: 0.45, neotraditional: 0.45,
    dancepop: 1.1, electropop: 1.0, altpop: 0.95, poprock: 1.0,
    contemporaryrnb: 1.0, altrnb: 1.0, drill: 0.95, poprap: 1.05, eurodance: 1.0, tropicalhouse: 1.15, dubstep: 0.85,
  },
  anz: {
    dancepop: 1.12, poprock: 1.1, altpop: 1.15, adultpop: 1.05,
    countrypop: 1.2, brocountry: 1.15, classiccountry: 1.05, neotraditional: 1.05,
    poprap: 1.05, hardrock: 1.05, poppunk: 1.12, postgrunge: 1.05,
    contemporaryrnb: 1.05, altrnb: 1.08, boombap: 0.95, drill: 1.05,
    eurodance: 1.05, tropicalhouse: 1.1, dubstep: 1.0,
  },
};
for (const [rid, m] of Object.entries(SUB_REGION_BASE)) {
  if (DEFS[rid]) Object.assign(DEFS[rid].base, m);
}

export function getRegionPalateDef(regionId: string): RegionPalateDef | undefined {
  return DEFS[regionId];
}

export function palateRegionName(regionId: string): string {
  return DEFS[regionId]?.name ?? regionId;
}

/** 确定性慢周期项（±13%）：保证每个地区每个曲风的口味都随年代起伏，不会一直不变 */
function cycleFactor(regionIdx: number, genreIdx: number, year: number): number {
  const t = year - 1950;
  const p = regionIdx * 1.71 + genreIdx * 2.13;
  const period1 = 17 + (genreIdx % 5) * 4; // 17–33 年长波
  const period2 = 8 + (genreIdx % 4) * 3;  // 8–17 年中波
  return 1 + 0.085 * Math.sin((2 * Math.PI * t) / period1 + p) + 0.045 * Math.sin((2 * Math.PI * t) / period2 + p * 1.9);
}

/* r55：按年份整表预计算（7 市场 × 34 流派，数值下标；数值与逐次计算完全一致） */
const PALATE_REGION_INDEX = new Map<string, number>(PALATE_MARKET_IDS.map((id, i) => [id, i]));
const PALATE_GENRE_INDEX = new Map<string, number>(ALL_GENRE_IDS.map((id, i) => [id, i]));
interface TasteTable { taste: Float64Array; score: Uint8Array }
const N_REGION = PALATE_MARKET_IDS.length;
const N_GENRE = ALL_GENRE_IDS.length;
const TASTE_TABLES = new Map<number, TasteTable>();
function tasteTable(year: number): TasteTable {
  let tb = TASTE_TABLES.get(year);
  if (tb) return tb;
  if (TASTE_TABLES.size > 400) TASTE_TABLES.clear();
  const taste = new Float64Array(N_REGION * N_GENRE);
  const score = new Uint8Array(N_REGION * N_GENRE);
  for (let rIdx = 0; rIdx < N_REGION; rIdx++) {
    const def = DEFS[PALATE_MARKET_IDS[rIdx]];
    if (!def) continue;
    for (let gIdx = 0; gIdx < N_GENRE; gIdx++) {
      const genre = ALL_GENRE_IDS[gIdx];
      const cyc = cycleFactor(rIdx, gIdx, year);
      // r1022：新子流派未单独定义时继承家族的地区基础偏好与年代浪潮（浪潮按 0.75 次幂弱化）
      const gd = GENRE_MAP[genre];
      const fam = gd?.family && gd.family !== genre ? gd.family : undefined;
      const ownWave = def.waves[genre];
      const famWave = fam ? def.waves[fam] : undefined;
      const wave = ownWave ? evalCurve(ownWave, year) : famWave ? Math.pow(evalCurve(famWave, year), 0.75) : 1;
      let t: number;
      if (def.id === 'us') {
        const fit = genreFit(genre, year);
        t = (0.76 + (fit - 0.62) * 1.85) * wave * cyc;
      } else {
        const base = def.base[genre] ?? (fam ? (def.base[fam] ?? DEFAULT_BASE) : DEFAULT_BASE);
        t = base * wave * cyc;
      }
      const val = Math.round(Math.min(1.9, Math.max(0.3, t)) * 1000) / 1000;
      const idx = rIdx * N_GENRE + gIdx;
      taste[idx] = val;
      score[idx] = Math.min(99, Math.max(4, Math.round(12 + (val - 0.3) * 60)));
    }
  }
  tb = { taste, score };
  TASTE_TABLES.set(year, tb);
  return tb;
}

/** 某地区某曲风某年的口味倍率（海外销量、地区营销、分地区打单共用；0.3 冷门 ~ 1.9 狂爱；带缓存，周结算与界面高频调用） */
export function palateTaste(regionId: string, genre: GenreId, year: number): number {
  const rIdx = PALATE_REGION_INDEX.get(regionId);
  if (rIdx === undefined) return DEFAULT_BASE;
  const gIdx = PALATE_GENRE_INDEX.get(genre);
  if (gIdx === undefined) {
    // 理论外的曲风 id：保持旧兜底语义（base 0.62，无浪潮曲线，周期按下标 0）
    const cyc = cycleFactor(rIdx, 0, year);
    const t = (regionId === 'us' ? (0.76 + (genreFit(genre, year) - 0.62) * 1.85) : DEFAULT_BASE) * cyc;
    return Math.round(Math.min(1.9, Math.max(0.3, t)) * 1000) / 1000;
  }
  return tasteTable(year).taste[rIdx * N_GENRE + gIdx];
}

/** 口味倍率换算成 0–100 的风向/排行分（12 = 极冷门，99 = 狂爱） */
export function palateScore(regionId: string, genre: GenreId, year: number): number {
  const rIdx = PALATE_REGION_INDEX.get(regionId);
  if (rIdx !== undefined) {
    const gIdx = PALATE_GENRE_INDEX.get(genre);
    if (gIdx !== undefined) return tasteTable(year).score[rIdx * N_GENRE + gIdx];
  }
  const t = palateTaste(regionId, genre, year);
  return Math.min(99, Math.max(4, Math.round(12 + (t - 0.3) * 60)));
}

export type TasteTier = '最爱' | '热门' | '主流' | '小众' | '冷门';

export function tasteTierOf(rank: number, taste: number): TasteTier {
  if (rank <= 3) return '最爱';
  if (taste >= 1.15) return '热门';
  if (taste >= 0.85) return '主流';
  if (taste >= 0.6) return '小众';
  return '冷门';
}

export interface RegionGenreRank {
  rank: number;
  genre: GenreId;
  name: string;
  taste: number;
  score: number;
  tier: TasteTier;
  prevTaste: number;
  prevScore: number;
  delta: number;       // 分数较去年变化
  dir: 'up' | 'down' | 'flat';
  prevRank: number;
  rankChange: number;  // 正数 = 排名上升（名次数字变小）
  nextTaste: number;
  nextScore: number;
  nextRank: number;
}

const RANKING_CACHE = new Map<string, RegionGenreRank[]>();
/** 某地区某年的完整曲风口味排行（从最喜欢到最不喜欢；只含当年存在的曲风；带缓存） */
export function regionGenreRanking(regionId: string, year: number): RegionGenreRank[] {
  const cacheKey = `${regionId}:${year}`;
  const cached = RANKING_CACHE.get(cacheKey);
  if (cached) return cached;
  // r1022：口味排行只列可选的具体流派（排除 parentOnly 大类）
  const rankingIds = (y: number) => GENRES.filter((g) => !g.parentOnly && genreAvailable(g.id, y)).map((g) => g.id);
  const genres = rankingIds(year);
  const rankedNow = genres.map((g) => ({ g, taste: palateTaste(regionId, g, year) })).sort((a, b) => b.taste - a.taste || a.g.localeCompare(b.g));
  const prevList = rankingIds(year - 1).map((g) => ({ g, taste: palateTaste(regionId, g, year - 1) })).sort((a, b) => b.taste - a.taste || a.g.localeCompare(b.g));
  const nextList = rankingIds(year + 1).map((g) => ({ g, taste: palateTaste(regionId, g, year + 1) })).sort((a, b) => b.taste - a.taste || a.g.localeCompare(b.g));
  const prevRankOf = new Map<GenreId, number>(); prevList.forEach((x, i) => prevRankOf.set(x.g, i + 1));
  const nextRankOf = new Map<GenreId, number>(); nextList.forEach((x, i) => nextRankOf.set(x.g, i + 1));
  const nextTasteOf = new Map<GenreId, number>(); nextList.forEach((x) => nextTasteOf.set(x.g, x.taste));
  const prevTasteOf = new Map<GenreId, number>(); prevList.forEach((x) => prevTasteOf.set(x.g, x.taste));
  const out: RegionGenreRank[] = rankedNow.map((x, i) => {
    const score = palateScore(regionId, x.g, year);
    const prevTaste = prevTasteOf.get(x.g) ?? x.taste;
    const prevScore = Math.min(99, Math.max(4, Math.round(12 + (prevTaste - 0.3) * 60)));
    const nextTaste = nextTasteOf.get(x.g) ?? x.taste;
    const nextScore = Math.min(99, Math.max(4, Math.round(12 + (nextTaste - 0.3) * 60)));
    const delta = score - prevScore;
    const prevRank = prevRankOf.get(x.g) ?? i + 1;
    return {
      rank: i + 1, genre: x.g, name: GENRE_MAP[x.g]?.name ?? x.g, taste: x.taste, score,
      tier: tasteTierOf(i + 1, x.taste),
      prevTaste, prevScore, delta, dir: delta >= 1 ? 'up' : delta <= -1 ? 'down' : 'flat',
      prevRank, rankChange: prevRank - (i + 1),
      nextTaste, nextScore, nextRank: nextRankOf.get(x.g) ?? i + 1,
    };
  });
  if (RANKING_CACHE.size > 1600) RANKING_CACHE.clear();
  RANKING_CACHE.set(cacheKey, out);
  return out;
}

export interface RegionTasteInfo {
  regionId: string;
  genre: GenreId;
  year: number;
  rank: number;
  total: number;
  taste: number;
  score: number;
  tier: TasteTier;
  prevTaste: number;
  delta: number;
  dir: 'up' | 'down' | 'flat';
  rankChange: number;
  prevRank: number;
  nextScore: number;
  nextRank: number;
}

/** 单曲风在某地区的口味档案（分地区打单向导/海外卡片用）：排名、倍率、趋势、明年预期 */
export function regionTasteInfo(regionId: string, genre: GenreId, year: number): RegionTasteInfo {
  const list = regionGenreRanking(regionId, year);
  const hit = list.find((x) => x.genre === genre);
  if (hit) {
    return {
      regionId, genre, year, rank: hit.rank, total: list.length, taste: hit.taste, score: hit.score, tier: hit.tier,
      prevTaste: hit.prevTaste, delta: hit.delta, dir: hit.dir, rankChange: hit.rankChange, prevRank: hit.prevRank,
      nextScore: hit.nextScore, nextRank: hit.nextRank,
    };
  }
  // 当年不存在的新作曲风（如 1990 年回看 1978 年的迪斯科老作品）：不在“当年可用曲风排行”里，
  // 但仍给出在全部 34 个曲风中的口味倍率、参考名次与趋势，避免界面出现 #总数+1 的怪数字
  const taste = palateTaste(regionId, genre, year);
  const score = palateScore(regionId, genre, year);
  const prevTaste = palateTaste(regionId, genre, year - 1);
  const prevScore = palateScore(regionId, genre, year - 1);
  const nextScore = palateScore(regionId, genre, year + 1);
  const rankAmongAll = (y: number): number => {
    const myT = palateTaste(regionId, genre, y);
    let r = 1;
    for (const g of ALL_GENRE_IDS) { if (g === genre) continue; if (palateTaste(regionId, g, y) > myT) r++; }
    return r;
  };
  const rankAll = rankAmongAll(year);
  const prevRankAll = rankAmongAll(year - 1);
  const nextRankAll = rankAmongAll(year + 1);
  const totalAll = ALL_GENRE_IDS.length;
  return {
    regionId, genre, year, rank: rankAll, total: totalAll, taste, score, tier: tasteTierOf(rankAll, taste),
    prevTaste, delta: score - prevScore, dir: score - prevScore >= 1 ? 'up' : score - prevScore <= -1 ? 'down' : 'flat',
    rankChange: prevRankAll - rankAll, prevRank: prevRankAll, nextScore, nextRank: nextRankAll,
  };
}

/** 某曲风在某地区的口味走势序列（画 SVG 曲线用） */
export function genreTasteSeries(regionId: string, genre: GenreId, fromYear = 1950, toYear = 2035, step = 5): { year: number; taste: number; score: number }[] {
  const out: { year: number; taste: number; score: number }[] = [];
  for (let y = fromYear; y <= toYear; y += step) {
    out.push({ year: y, taste: palateTaste(regionId, genre, y), score: palateScore(regionId, genre, y) });
  }
  return out;
}

/** 某地区在若干年代节点的口味前 N 名（用于「年代口味变迁」展示） */
export function regionDecadeFavorites(regionId: string, years: number[], n = 3): { year: number; top: RegionGenreRank[]; cold: RegionGenreRank[]; topGenre: GenreId }[] {
  return years.map((y) => {
    const list = regionGenreRanking(regionId, y);
    return { year: y, top: list.slice(0, n), cold: list.slice(-n).reverse(), topGenre: list[0]?.genre ?? 'pop' };
  });
}
