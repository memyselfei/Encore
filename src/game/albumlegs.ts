/* r100：专辑长卖曲线（常卖盘 / catalog legs）——按市场、年代与口碑质量校准专辑的「首周集中度 vs 长尾」
 *
 * 研究依据（论坛与行业资料，详见 docs/R100_ALBUM_LONGEVITY_AND_ALUMNI.md）：
 *  - 美国 Billboard 200：Dark Side of the Moon 已 1,000 周（2026-12-12）、Legend 968、Journey GH 938、Metallica 861、Thriller 747；
 *    1991-05-25 至 2009-11-28 曾执行目录专辑规则（发行 >18 个月且跌出 #100 且无在播单曲即退出主榜），2009-12-05 起取消——老专辑可凭实际消费回榜/长卖。
 *  - Adele《21》：美国 2011 年 5.82M + 2012 年 4.41M（两年 10.23M，首周 352k 仅占约 3%），最终 14× Platinum；英国首周 208k、总 5M+（首周约 4%），57 周才到 400 万。
 *  - 英国 Official Albums Chart：ABBA Gold 1,283 周、Queen Greatest Hits 1,237 周、Legend 1,264 周、Rumours 1,179 周；Top 100 允许 catalog 长卖。
 *  - 日本 Oricon：首周集中度高（Distance 首周 300 万 / 累计 447 万；Billboard Japan 统计次年周均跌至首周 17.6%），但精选/经典长卖（Southern All Stars 593 周、Karisawa 545 周等 200+ 周专辑）。
 *  - 韩国 Circle/Gaon：实体专辑高度首周/首月集中（粉丝冲首周、特典/签售），旧专多靠后续补货与收藏需求缓慢累积。
 *  - 美国 streaming 时代：catalog（>18 个月）占专辑等效消费 2022-2023 约 72%，流媒体让老专辑长尾更厚。
 *
 * 实现：原「单指数衰减」只适合单曲/首周爆发；专辑改为两段混合：
 *  - 前置段（front）：延续原衰减（首周/早期冲榜，受热度影响）；
 *  - 常卖段（legs）：按市场/年代/质量/艺人盘决定的 catalog 长尾，每周按 legsBase 缓慢衰减，热度回落后仍保留销量；
 *  - 混合比例 weight 越大越长卖；heatFloor 让 catalog 段在热度退潮后仍能出货。
 */

import { clamp } from './rng';

export type AlbumLegsRegion = 'us' | 'uk' | 'europe' | 'japan' | 'korea' | 'latam' | 'anz';

export interface AlbumLegsOptions {
  diehardRatio?: number; // 死忠占粉丝比 0–1（r1017：只影响首周，不再买长尾）
  fame?: number; // 知名度 0–100
  hook?: number; // r1017：悦耳度 / 抓耳度 0–100 —— 决定后劲的核心（缺省按 albumQuality）
  genrePop?: number; // r1017：曲风流行度 0–1.15 —— 流行性（缺省 0.85）
  lateIcon?: number; // r1017：后期封神 0–1（老将 + 厚死忠盘 + 一线地位）→ 首周好看、后劲打折
  greatest?: boolean; // 精选集（长卖）
  labelComp?: boolean; // 厂牌合集
  holiday?: boolean; // 节日专辑（季节性强、平时慢卖）
  live?: boolean; // 现场专辑
  remix?: boolean; // 混音/舞曲专辑
  dvd?: boolean; // 影像作品（销量口径极小）
  merged?: boolean; // 已并入 Remaster / 周年纪念版长尾加成
  countryFamily?: boolean; // 乡村/家族艺人长尾略高
}

export interface AlbumLongevityParams {
  region: AlbumLegsRegion;
  weight: number; // catalog 长尾占比（0–0.62；越大越常卖）
  frontBase: number; // 前置段周留存（与旧公式同口径）
  legsBase: number; // 常卖段周留存（越接近 1 越耐久）
  streamingBoost: boolean; // 2013+ 高质量专辑第 2 周后 +5% 流媒体长尾（旧口径）
}

/** 各地区前置衰减基准（唱片时代 / 流媒体时代）——日本、韩国更首周集中；英国/欧洲更慢热耐卖。
 *  r100.2 修订：流媒体时代前置段衰减从 0.947–0.962 下调到 0.75–0.82（旧值叠加 eraLegs/qualityLegs 后约 0.97+/周，
 *  使新专辑首周到第 13 周几乎不降、首周峰值被长尾摊平）；现首周→W4→W13 平滑回落，长尾由 legs 与流媒体 tail 承担。 */
const FRONT_BASE: Record<AlbumLegsRegion, { pre: number; stream: number }> = {
  // r100.9：pre-2013 前置段此前是 0.916–0.930（每周只跌 7–8%），顶流专辑 45 万开周后连跌 12% 就稳在 30 万+——
  // 真实 2008 专辑次周普遍 −40~−60%（Lil Wayne Tha Carter III 100.6→30.9 万、Britney Circus 50.5→20.7 万、
  // Beyoncé I Am… 48.2→19.5 万），之后每周再跌 15–25%。改为 0.50–0.63 的前置衰减，长尾交给 legs 段与流媒体 tail。
  us: { pre: 0.58, stream: 0.80 },
  uk: { pre: 0.63, stream: 0.82 },
  europe: { pre: 0.62, stream: 0.82 },
  japan: { pre: 0.52, stream: 0.77 },
  korea: { pre: 0.50, stream: 0.75 },
  latam: { pre: 0.60, stream: 0.81 },
  anz: { pre: 0.62, stream: 0.82 },
};

/** 各地区常卖段初始占比基数 */
const WEIGHT_BASE: Record<AlbumLegsRegion, number> = {
  us: 0.13, uk: 0.20, europe: 0.18, japan: 0.13, korea: 0.06, latam: 0.15, anz: 0.17,
};

/** 各地区常卖段周留存基数 */
const LEGS_BASE: Record<AlbumLegsRegion, number> = {
  us: 0.9870, uk: 0.9890, europe: 0.9880, japan: 0.9895, korea: 0.9815, latam: 0.9855, anz: 0.9870,
};

export function albumLegsRegionOf(regionId: string): AlbumLegsRegion {
  return (regionId in WEIGHT_BASE ? regionId : 'us') as AlbumLegsRegion;
}

/** 年代对常卖占比的修正：70–80 年代摇滚/流行专辑常卖；90 年代 CD 爆发略首周化；2018 后流媒体 catalog 长尾最厚 */
function eraWeightAdj(year: number): number {
  if (year < 1970) return 0.020;
  if (year < 1990) return 0.045; // 70–80 年代经典摇滚/流行常卖（Thriller / Dark Side）
  if (year < 2000) return 0.025;
  // r100.9：2000–2012 CD 崩盘 + 数字下载时代专辑「首周化」，长尾薄：
  //   Adele《21》那种首周仅占 3% 的十年一遇曲线不该按「顶流+80分」普发给所有专辑（Katy Perry《Teenage Dream》
  //   6 首冠单、专辑美国首周 19.2 万，累计约 300 万——一专多冠不等于专辑大卖）。
  if (year < 2013) return -0.030;
  if (year < 2018) return 0.015;
  return 0.040;
}

function eraLegsAdj(year: number): number {
  if (year >= 2018) return 0.0035;
  if (year >= 2013) return 0.0025;
  if (year >= 1990) return 0.0005;
  if (year >= 1970) return 0.0010;
  return 0.0;
}

export function albumLongevityParams(
  regionId: string,
  releaseYear: number,
  albumQuality: number,
  opts: AlbumLegsOptions = {},
): AlbumLongevityParams {
  const region = albumLegsRegionOf(regionId);
  const year = releaseYear;
  const q = clamp(Number.isFinite(albumQuality) ? albumQuality : 65, 0, 100);
  const hk = clamp(opts.hook != null && Number.isFinite(opts.hook) ? opts.hook : q, 0, 100);
  const qNorm = clamp((q - 58) / 32, 0, 1);
  const earNorm = clamp((hk - 55) / 30, 0, 1); // r1017：悦耳度 55 以下 = 0（不抓耳）；85+ = 1
  const popN = clamp((opts.genrePop ?? 0.85) / 1.0, 0, 1.15); // r1017：曲风流行度
  const fameN = clamp((opts.fame ?? 55) / 100, 0, 1);
  const lateIcon = clamp(opts.lateIcon ?? 0, 0, 1);

  // r1017：后劲 = 路人盘 × 悦耳度 × 流行性 —— 死忠比不再买长尾（死忠只买首周）；
  // 质量只占小头：只追质量、不追悦耳度和流行性的「乐评封神专」首周靠死忠撑得起来，后劲撑不起来。
  let weight = (WEIGHT_BASE[region] + eraWeightAdj(year))
    * (0.20 + 0.38 * qNorm + 0.70 * earNorm)
    * (0.80 + 0.28 * popN)
    * (0.80 + 0.45 * fameN);
  if (hk >= 80) weight += 0.05 * earNorm * earNorm; // 大抓耳（悦耳度 80+）才有额外常卖加成
  weight *= 1 - 0.74 * lateIcon; // 后期封神：首周还能靠死忠撑，后劲最多打到 2.6 折
  if (opts.greatest) weight += 0.05; // r1010：0.12→0.05（精选长尾靠老歌目录，但不能再叠加高权重重演「3457 万精选」）
  if (opts.labelComp) weight -= 0.05;
  if (opts.live) weight -= 0.04;
  // r1030：混音 / 现场专辑没有常卖长尾——歌迷要听原版，混音与现场版多是打完首周就沉底（玛丽亚·凯莉《The Remixes》#129、布兰妮《B in the Mix》#134）
  if (opts.remix) weight *= 0.45;
  if (opts.live) weight *= 0.75;
  if (opts.holiday) weight *= 0.5;
  if (opts.dvd) weight *= 0.35;
  weight = clamp(weight, 0.02, 0.55);

  // 常卖段衰减速率（r1017：按悦耳度，不按质量）
  let legsBase = LEGS_BASE[region] + eraLegsAdj(year) + clamp((hk - 65) * 0.00006, -0.0018, 0.0018);
  if (opts.greatest) legsBase += 0.0015;
  if (opts.holiday) legsBase += 0.0010;
  if (opts.live) legsBase -= 0.0015;
  if (opts.labelComp) legsBase -= 0.0010;
  if (opts.remix) legsBase -= 0.0005;
  if (opts.dvd) legsBase -= 0.0030;
  legsBase = clamp(legsBase, 0.972, 0.9940);

  // 前置段（沿用旧公式的年代/质量/合并版本加成；r1017：耐听度同样由悦耳度决定）
  const eraLegs = year >= 2013 ? 0.011 : 0;
  const qualityLegs = clamp((hk - 58) / 100, 0, 0.42) * (year >= 2013 ? 0.034 : 0.03);
  const mergedLegs = opts.merged ? 0.008 : 0;
  const countryLegs = opts.countryFamily ? 0.006 : 0;
  // r1017：前置段留存由「悦耳度 × 流行性」决定——不抓耳/曲风过时第 2 周就散人；
  // 后期封神是「事件型首发」（突袭上架/视觉话题/死忠冲首日），首周炸完热度掉得最快（Beyoncé: 61.7万→次周 −40%~−70%）
  // 注：hook 80+ 且年轻 = 慢热型（Adele 21）保留原来 0.80 附近的留存
  const frontMult = clamp(0.78 + 0.25 * earNorm - 0.42 * lateIcon + 0.10 * (popN - 0.85), 0.38, 1.08);
  const frontBase = clamp((year >= 2013 ? FRONT_BASE[region].stream : FRONT_BASE[region].pre) * frontMult + eraLegs + qualityLegs + mergedLegs + countryLegs, 0.25, 0.92);

  const streamingBoost = year >= 2013 && hk >= 76 && !opts.dvd;

  return { region, weight, frontBase, legsBase, streamingBoost };
}

/** r1017：后期封神指数 0–1 —— 老将（30 岁起算，42 岁拉满）+ 厚死忠基本盘 + 一线地位。
 *  现实锚点：Beyoncé《Beyoncé》2013（32 岁，61.7 万首周）→《Lemonade》48.5 万 →《Renaissance》33.2 万 →《Cowboy Carter》40.7 万；
 *  首周 20 年不坠（死忠 + 事件营销），但后劲（总/首周）明显不如同级别的年轻慢热大碟——首周只剩「事件」的钱。 */
export function lateCareerIconFactor(age: number, diehardRatio: number, fame: number, peakTier: number): number {
  const ageF = clamp((age - 30) / 12, 0, 1);
  const baseF = clamp((diehardRatio - 0.12) / 0.18, 0, 1);
  const fameF = clamp((fame - 55) / 30, 0, 1);
  const tierF = peakTier >= 3 ? 1 : peakTier >= 2 ? 0.5 : 0.25;
  return clamp(ageF * baseF * fameF * tierF, 0, 1);
}

/** 专辑某周的相对销量系数（相对发行首周热度 100 时为 1）：
 *  前置段仍吃当前热度（0.08 + 0.92×热度）；常卖段只受当前热度轻微影响（0.62 + 0.38×热度），
 *  所以专辑热度退潮后 catalog 仍能稳定出货——不会像旧模型那样半年跌没。 */
export function albumLongevityShapeAt(p: AlbumLongevityParams, weeks: number, heat: number): number {
  const wk = Math.max(0, weeks);
  const front = Math.pow(p.frontBase, Math.min(wk, 260)) * (wk > 2 && p.streamingBoost ? 1.05 : 1);
  const legs = Math.pow(p.legsBase, Math.min(wk, 1040));
  const h = clamp(heat, 0, 100) / 100;
  const frontHeat = 0.08 + 0.92 * h;
  const catalogHeat = 0.62 + 0.38 * h;
  return (1 - p.weight) * front * frontHeat + p.weight * legs * catalogHeat;
}

export interface AlbumLongevityCtx {
  releaseYear: number;
  quality: number;
  wk: number;
  heat: number;
  opts: AlbumLegsOptions;
  usParams: AlbumLongevityParams;
}

/** 某市场相对美国同周的专辑长尾倍率（用于 computeOverseas：把美国口径的本周销量换算成当地市场曲线） */
export function albumRegionShapeRatio(
  regionId: string,
  usParams: AlbumLongevityParams,
  releaseYear: number,
  albumQuality: number,
  weeks: number,
  heat: number,
  opts: AlbumLegsOptions = {},
): number {
  const usShape = albumLongevityShapeAt(usParams, weeks, heat);
  if (!(usShape > 1e-9)) return 1;
  const rp = albumLongevityParams(regionId, releaseYear, albumQuality, opts);
  const rShape = albumLongevityShapeAt(rp, weeks, heat);
  return clamp(rShape / usShape, 0.35, 2.6);
}

/** 规则百科/UI 用的市场长卖标签 */
export function albumLegsRegionNote(regionId: string): string {
  switch (albumLegsRegionOf(regionId)) {
    case 'us': return '美国：Billboard 200 长卖盘多（Thriller 747 周、Dark Side 1,000 周）；流媒体时代 catalog 占约 72%';
    case 'uk': return '英国：Top 100 长期容纳经典老专（ABBA Gold 1,283 周、Queen GH 1,237 周），专辑后劲最长';
    case 'europe': return '欧洲大陆：英式/欧陆长卖盘慢热，专辑榜长尾仅次于英国';
    case 'japan': return '日本：首周高度集中（Distance 首周约 67%），但经典/精选极长卖（多张 Oricon 200+ 周）';
    case 'korea': return '韩国：实体专辑最吃首周/首月（粉丝冲首周、特典签售），旧专长尾偏薄';
    case 'latam': return '拉美：流媒体时代 catalog 长尾增强，实体时代偏首周型';
    default: return '澳新：英语市场，长尾接近英国但规模较小';
  }
}
