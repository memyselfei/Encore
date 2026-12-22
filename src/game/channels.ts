/* 销售与播放平台生态：实体零售渠道、数字下载商店、流媒体平台（按年代划分） */
import { Artist, GameState, GenreId, Release } from './types';
import { Rng, clamp, evalCurve, round } from './rng';
import { dollarScale, streamRates } from './eras';
import { GENRE_MAP } from './genres';

export type ChannelCategory = 'physical' | 'digital' | 'stream';

export interface RetailChannelDef {
  id: string;
  name: string;
  short: string;
  icon: string;
  category: ChannelCategory;
  from: number;
  to: number;
  share: [number, number][]; // 在同类渠道中的份额（按年代）
  priceMult?: number;        // 实体/数字：相对建议零售价的渠道加价/折扣倍率
  storeCut?: number;         // r64：零售店 / 数字平台抽成（占成交价比例；如唱片店 30%–38%、iTunes 30%）
  direct?: boolean;          // r64：直营/现场渠道（不经过经销商，不再扣 distShare）
  explicitMult?: number;     // 脏标版在该渠道的需求倍率
  holidayMult?: number;      // 11–12 月节日季需求加成
  tourMult?: number;         // 巡演期间的加成
  diehardMult?: number;      // 死忠粉导向
  streaming?: 'audio' | 'video' | 'programmed' | 'short';
  paidShare?: [number, number][]; // 流媒体平台：付费订阅占比（其余为广告支持）
  payoutMult?: number;       // 流媒体：相对标准单次播放收入的倍率
  discovery?: number;        // 流媒体：每周为热度/病毒传播带来的额外曝光
  genres?: Partial<Record<GenreId, number>>; // 流派在该渠道的额外需求倍率
  desc: string;
}

export const RETAIL_CHANNELS: RetailChannelDef[] = [
  // ---------------- 实体渠道 ----------------
  {
    id: 'indieStores', name: '独立唱片店', short: '独立唱片店', icon: '🏪', category: 'physical', from: 1950, to: 2060,
    share: [[1950, .42], [1960, .34], [1970, .3], [1980, .24], [1990, .16], [2000, .1], [2008, .08], [2012, .1], [2018, .14], [2025, .18], [2040, .2]],
    priceMult: 1.0, storeCut: 0.30, explicitMult: 1.0, holidayMult: 1.12, tourMult: 1.0, diehardMult: 1.08,
    genres: { rock: 1.12, jazz: 1.15, folk: 1.1, punk: 1.1, metal: 1.08, grunge: 1.1, synthpop: 1.08, country: 0.95, pop: 0.92 },
    desc: '街角的老牌唱片行与黑胶店，乐迷淘碟圣地：唱片店通常抽走约 30% 零售价（寄售/批发），对脏标和实验作品友好，摇滚/爵士/独立音乐在这里更吃香。',
  },
  {
    id: 'chainRetail', name: '连锁零售与百货', short: '连锁零售', icon: '🛒', category: 'physical', from: 1950, to: 2018,
    share: [[1950, .4], [1958, .48], [1970, .52], [1985, .55], [1995, .58], [2003, .56], [2008, .5], [2012, .44], [2018, .36]],
    priceMult: 1.0, storeCut: 0.38, explicitMult: 0.72, holidayMult: 1.24, tourMult: 1.0, diehardMult: 1.0,
    genres: { pop: 1.08, country: 1.1, rnb: 1.04, rock: 0.98 },
    desc: '百货公司、购物中心与大型连锁唱片区：走量最大，但零售巨头按约 6.2 折批发进货（抽走 38% 零售价）；大型连锁常拒售脏标唱片（脏标需求 -28%）。11–12 月圣诞送礼季销量大涨。',
  },
  {
    id: 'liveVenue', name: '演出现场摊位', short: '现场摊位', icon: '🎪', category: 'physical', from: 1950, to: 2060,
    share: [[1950, .07], [1970, .08], [1985, .1], [2000, .1], [2015, .12], [2030, .12]],
    priceMult: 1.0, storeCut: 0.18, direct: true, explicitMult: 1.05, holidayMult: 1.0, tourMult: 1.6, diehardMult: 1.18,
    genres: { rock: 1.1, country: 1.08, metal: 1.15, punk: 1.12, hiphop: 1.05 },
    desc: '巡演与签售现场直接卖给歌迷：场馆/主办抽成约 18%，不经过经销商，死忠粉最爱；只有艺人正在跑巡演（巡演渠道开启）时才能发挥威力。',
  },
  {
    id: 'directStore', name: '官网 / 邮购直营', short: '官网直营', icon: '📦', category: 'physical', from: 1950, to: 2060,
    share: [[1950, .05], [1970, .06], [1995, .08], [2005, .1], [2015, .14], [2020, .2], [2030, .22]],
    priceMult: 1.30, storeCut: 0.10, direct: true, explicitMult: 1.1, holidayMult: 1.15, tourMult: 1.0, diehardMult: 1.3,
    genres: {},
    desc: '邮购广告、粉丝俱乐部与官网限量直营（签名版、多封面、彩胶）：没有中间商，但支付手续费与履约成本约占 10%；2020 年代更成为死忠粉抢购多版本的主阵地。',
  },
  // ---------------- 数字下载 ----------------
  {
    id: 'itunes', name: 'iTunes 数字商店', short: 'iTunes', icon: '🎵', category: 'digital', from: 2004, to: 2030,
    share: [[2004, .95], [2008, .9], [2010, .86], [2012, .8], [2014, .7], [2016, .58], [2018, .5], [2020, .45], [2030, .4]],
    priceMult: 1.0, storeCut: 0.30, explicitMult: 0.98, holidayMult: 1.1, diehardMult: 1.0,
    genres: { pop: 1.06, rock: 1.02, country: 1.02, hiphop: 0.98 },
    desc: '苹果 iTunes 商店：2004 年后数字下载的绝对主角，99 美分一首、9.99 美元一张；平台抽成 30%（厂牌结算约 70%）。2008–2016 年可以“包下整个 iTunes 首页”做视觉专辑式突袭。',
  },
  {
    id: 'amazonDigital', name: '亚马逊数字音乐', short: '亚马逊下载', icon: '🛍️', category: 'digital', from: 2005, to: 2030,
    share: [[2005, .05], [2008, .12], [2012, .18], [2016, .26], [2020, .3], [2030, .3]],
    priceMult: 0.9, storeCut: 0.30, explicitMult: 1.0, holidayMult: 1.15, diehardMult: 1.0,
    genres: { rock: 1.06, country: 1.06, metal: 1.05 },
    desc: '亚马逊 MP3 商店：经常打折促销，价格略低（单张收入 -10%），平台再抽 30%；适合配合限时折扣冲首周销量。',
  },
  {
    id: 'directDigital', name: '官网数字直营', short: '官网数专', icon: '💾', category: 'digital', from: 2005, to: 2060,
    share: [[2005, .04], [2010, .06], [2015, .08], [2020, .1], [2030, .1]],
    priceMult: 1.18, storeCut: 0.10, direct: true, explicitMult: 1.05, holidayMult: 1.05, diehardMult: 1.25,
    genres: {},
    desc: '通过官网或粉丝俱乐部直接售卖数字专辑/单曲（含独家附赠内容）：没有平台抽成，但支付通道手续费约占 10%，单张收入最高，只靠死忠粉走量。',
  },
  // ---------------- 流媒体平台 ----------------
  {
    id: 'spotify', name: 'Spotify（声破天）', short: 'Spotify', icon: '🟢', category: 'stream', from: 2008, to: 2060,
    share: [[2008, .06], [2010, .14], [2012, .22], [2014, .3], [2016, .36], [2018, .38], [2020, .4], [2025, .4], [2035, .4]],
    streaming: 'audio', paidShare: [[2008, .2], [2012, .22], [2014, .28], [2016, .36], [2018, .44], [2020, .5], [2024, .56], [2035, .6]],
    payoutMult: 0.92, discovery: 0.06,
    desc: '全球最大音频流媒体：付费订阅与免费广告档并存（广告档占比随年份下降）。歌单推荐与算法助推的核心战场，流媒体宣传渠道在这里效果最好。',
  },
  {
    id: 'appleMusic', name: 'Apple Music', short: 'Apple Music', icon: '🍎', category: 'stream', from: 2015, to: 2060,
    share: [[2015, .1], [2016, .16], [2018, .2], [2020, .24], [2025, .28], [2035, .3]],
    streaming: 'audio', paidShare: [[2015, 1.0], [2060, 1.0]],
    payoutMult: 1.28, discovery: 0.02,
    genres: { hiphop: 1.12, rnb: 1.1, pop: 1.06, latin: 1.05, rock: 0.96, country: 0.95 },
    desc: '苹果的全付费订阅平台：没有广告档，单次播放分成最高（×1.28），嘻哈/R&B/流行听众尤其集中；缺点是缺少免费用户的口碑扩散。',
  },
  {
    id: 'amazonMusic', name: 'Amazon Music', short: 'Amazon Music', icon: '🔊', category: 'stream', from: 2016, to: 2060,
    share: [[2016, .06], [2018, .1], [2020, .12], [2025, .12], [2035, .12]],
    streaming: 'audio', paidShare: [[2016, .65], [2020, .72], [2035, .78]],
    payoutMult: 0.95, discovery: 0.015,
    desc: '亚马逊的流媒体服务：付费占比高，与智能音箱深度绑定，单次分成略低于 Apple Music。',
  },
  {
    id: 'pandora', name: 'Pandora 类网络电台', short: 'Pandora 电台', icon: '📻', category: 'stream', from: 2013, to: 2035,
    share: [[2013, .34], [2015, .3], [2017, .22], [2018, .14], [2020, .08], [2025, .04], [2035, .02]],
    streaming: 'programmed', paidShare: [[2013, .04], [2018, .08], [2035, .1]],
    payoutMult: 0.34, discovery: 0.01,
    desc: '算法网络电台（程序化被动播放）：不能点歌，只按口味推送。2018 年起在 Hot 100 权重只有付费流的一半，单次分成很低，但能让歌曲触达被动收听人群。',
  },
  {
    id: 'youtube', name: 'YouTube', short: 'YouTube', icon: '▶️', category: 'stream', from: 2008, to: 2060,
    share: [[2008, .02], [2010, .06], [2012, .12], [2014, .18], [2016, .24], [2018, .26], [2020, .28], [2025, .3], [2035, .3]],
    streaming: 'video', paidShare: [[2008, 0], [2060, 0]],
    payoutMult: 0.72, discovery: 0.07,
    desc: '全球最大视频平台：官方 MV、歌词视频与网红恶搞/UGC 内容的主场。广告支持，单次分成很低，但覆盖极广——2010 年代计入 Hot 100 的视频权重极高，与网红合作视频、官方 MV 渠道强联动。',
  },
  {
    id: 'vevo', name: 'Vevo 官方音乐视频', short: 'Vevo', icon: '🎬', category: 'stream', from: 2009, to: 2035,
    share: [[2009, .04], [2011, .08], [2013, .12], [2015, .16], [2017, .17], [2019, .14], [2022, .1], [2035, .07]],
    streaming: 'video', paidShare: [[2009, 0], [2060, 0]],
    payoutMult: 1.02, discovery: 0.035,
    desc: '官方音乐视频平台（与 Vevo 类认证频道）：观众完整看完率高，单次分成高于普通 YouTube 视频（×1.02），需要官方 MV 投放配合。',
  },
  {
    id: 'tiktok', name: 'TikTok 短视频', short: 'TikTok', icon: '🎵', category: 'stream', from: 2018, to: 2060,
    share: [[2018, .04], [2019, .08], [2020, .15], [2021, .22], [2022, .28], [2024, .34], [2027, .38], [2035, .42]],
    streaming: 'short', paidShare: [[2018, 0], [2060, 0]],
    payoutMult: 0.16, discovery: 0.1,
    desc: '短视频平台：单次播放本身几乎不赚钱（×0.16），不算进专辑 SEA（2026 新规里属于 UGC/非官方），但它是这个时代最强的造星机器——带来额外热度、播放量与病毒式爆发（与 TikTok 营销渠道强联动）。',
  },
];

export const CHANNEL_DEF_MAP: Record<string, RetailChannelDef> = Object.fromEntries(RETAIL_CHANNELS.map((c) => [c.id, c]));

// r55：渠道份额 / 渠道可用集 / 渠道快照按年份表预计算（原实现每次调用都 evalCurve + filter + sort）
const CHANNEL_INDEX = new Map<string, number>(RETAIL_CHANNELS.map((c, i) => [c.id, i]));
const CHANNEL_SHARE_TABLES = new Map<number, Float64Array>();
function channelShareTable(year: number): Float64Array {
  let t = CHANNEL_SHARE_TABLES.get(year);
  if (t) return t;
  if (CHANNEL_SHARE_TABLES.size > 400) CHANNEL_SHARE_TABLES.clear();
  t = new Float64Array(RETAIL_CHANNELS.length);
  for (let i = 0; i < RETAIL_CHANNELS.length; i++) t[i] = evalCurve(RETAIL_CHANNELS[i].share, year);
  CHANNEL_SHARE_TABLES.set(year, t);
  return t;
}
const PAID_SHARE_TABLES = new Map<number, Float64Array>();
function paidShareTable(year: number): Float64Array {
  let t = PAID_SHARE_TABLES.get(year);
  if (t) return t;
  if (PAID_SHARE_TABLES.size > 400) PAID_SHARE_TABLES.clear();
  t = new Float64Array(RETAIL_CHANNELS.length);
  for (let i = 0; i < RETAIL_CHANNELS.length; i++) {
    const p = RETAIL_CHANNELS[i];
    if (p.streaming === 'audio') t[i] = evalCurve(p.paidShare ?? [[2000, 0.5]], year);
    else if (p.streaming === 'programmed') t[i] = evalCurve(p.paidShare ?? [[2000, 0.05]], year);
  }
  PAID_SHARE_TABLES.set(year, t);
  return t;
}

export function channelShareAt(id: string, year: number): number {
  const idx = CHANNEL_INDEX.get(id);
  if (idx === undefined) return 0;
  return channelShareTable(year)[idx];
}

export function retailChannelAvailable(c: RetailChannelDef, year: number): boolean {
  const idx = CHANNEL_INDEX.get(c.id);
  return year >= c.from && year <= c.to && (idx !== undefined && channelShareTable(year)[idx] > 0.008);
}

const CATEGORY_INDEX: Record<string, number> = { physical: 0, digital: 1, stream: 2 };
interface RetailEntrySnap { c: RetailChannelDef; share: number; powShare: number }
interface RetailSnap { avail: RetailChannelDef[]; ids: string[]; entries: RetailEntrySnap[]; fullCoverage: number }
const RETAIL_SNAPSHOTS = new Map<number, (RetailSnap | undefined)[]>();
function retailSnapshot(category: ChannelCategory, year: number): RetailSnap {
  let byCat = RETAIL_SNAPSHOTS.get(year);
  if (!byCat) {
    if (RETAIL_SNAPSHOTS.size > 400) RETAIL_SNAPSHOTS.clear();
    byCat = new Array(3);
    RETAIL_SNAPSHOTS.set(year, byCat);
  }
  const ci = CATEGORY_INDEX[category] ?? 0;
  let snap = byCat[ci];
  if (snap) return snap;
  const avail = RETAIL_CHANNELS.filter((c) => c.category === category && retailChannelAvailable(c, year))
    .sort((a, b) => channelShareAt(b.id, year) - channelShareAt(a.id, year));
  let rawTotal = 0;
  for (const c of avail) rawTotal += channelShareAt(c.id, year);
  rawTotal = rawTotal || 1;
  const entries: RetailEntrySnap[] = [];
  let fullCoverage = 0;
  for (const c of avail) {
    const share = channelShareAt(c.id, year) / rawTotal;
    const powShare = Math.pow(share, 0.72);
    entries.push({ c, share, powShare });
    fullCoverage += powShare;
  }
  snap = { avail, ids: avail.map((c) => c.id), entries, fullCoverage: fullCoverage || 1 };
  byCat[ci] = snap;
  return snap;
}
export function availableRetailChannels(category: ChannelCategory, year: number): RetailChannelDef[] {
  return retailSnapshot(category, year).avail;
}

export function suggestRetailChannels(year: number): string[] {
  // 默认：所有当前可用的渠道全选（推荐配置）；玩家可手动去掉某些渠道
  return RETAIL_CHANNELS.filter((c) => retailChannelAvailable(c, year)).map((c) => c.id);
}

type RetailCtx = { explicit: boolean; holidaySeason: boolean; touring: boolean; diehardRatio: number; genre: GenreId };
function dmAll(c: RetailChannelDef, ctx: RetailCtx): number {
  let dm = 1;
  if (ctx.explicit && c.explicitMult != null) dm *= c.explicitMult;
  if (ctx.holidaySeason && c.holidayMult != null) dm *= 1 + (c.holidayMult - 1) * 0.7;
  if (ctx.touring && c.tourMult != null) dm *= 1 + (c.tourMult - 1) * 0.65;
  if (c.diehardMult != null) dm *= 1 + (c.diehardMult - 1) * clamp(ctx.diehardRatio / 0.25, 0.4, 1.6);
  if (c.genres && c.genres[ctx.genre]) dm *= c.genres[ctx.genre]!;
  return dm;
}
/** 汇总实体/数字下载渠道：selected 缺省视为全选。覆盖度不足会让总需求下降（铺货不全） */
export interface RetailMixLine { id: string; name: string; share: number; priceMult: number; storeCut: number; direct: boolean; demandMult: number; }
export function computeRetailMix(
  category: 'physical' | 'digital',
  year: number,
  selected: string[] | undefined,
  ctx: RetailCtx,
): { coverage: number; demandMult: number; priceMult: number; storeCut: number; distShareMult: number; lines: RetailMixLine[] } {
  const snap = retailSnapshot(category, year);
  const avail = snap.avail;
  const entries = snap.entries;
  if (!avail.length) return { coverage: 1, demandMult: 1, priceMult: 1, storeCut: 0, distShareMult: 1, lines: [] };
  const fullCoverage = snap.fullCoverage;
  const selSet = new Set(selected ?? snap.ids);
  // 全选时覆盖度为 1；少选渠道会损失部分触达（按份额^0.7 计）
  let coverageRaw = 0;
  const lines: RetailMixLine[] = [];
  const dms: number[] = new Array(entries.length);
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    const c = e.c;
    // 与原 dmAll 相同的运算顺序；同时供 lines 与 fullAvg 复用
    const dm = dmAll(c, ctx);
    dms[i] = dm;
    if (!selSet.has(c.id)) continue;
    coverageRaw += e.powShare;
    lines.push({ id: c.id, name: c.short, share: e.share, priceMult: c.priceMult ?? 1, storeCut: c.storeCut ?? 0, direct: !!c.direct, demandMult: dm });
  }
  const coverage = clamp(coverageRaw / fullCoverage, 0.3, 1);
  if (!lines.length) return { coverage: 0.3, demandMult: 0.5, priceMult: 1, storeCut: 0, distShareMult: 1, lines: [] };
  const wSum = lines.reduce((t, l) => t + l.share, 0) || 1;
  let priceMult = 0, storeCut = 0, distShareMult = 0;
  for (const l of lines) {
    // 归一化到“相对全选时的平均表现”（l.demandMult / 同一渠道的 dm 恒为 1，与原式等价）
    const w = l.share / wSum;
    priceMult += w * l.priceMult;
    storeCut += w * l.storeCut;
    distShareMult += w * (l.direct ? 0 : 1);
  }
  // 需求 = 渠道覆盖 × 已选渠道相对表现（相对全选平均）
  let fullAvg = 0;
  for (let i = 0; i < entries.length; i++) fullAvg += entries[i].share * dms[i];
  fullAvg = fullAvg || 1;
  const selAvgRaw = lines.reduce((t, l) => t + (l.share / wSum) * l.demandMult, 0);
  const relDemand = (selAvgRaw * 1) / fullAvg;
  return { coverage, demandMult: relDemand, priceMult, storeCut, distShareMult, lines };
}

/* ------------------------------- 流媒体平台分配 ------------------------------- */

export interface PlatformLine {
  id: string;
  name: string;
  icon: string;
  streams: number;
  paid: number;
  ad: number;
  programmed: number;
  video: number;
  revenue: number;
  share: number;
}

export interface StreamAllocation {
  paid: number;
  ad: number;
  programmed: number;
  video: number;
  total: number;
  revenue: number;
  discovery: number; // 平台带来的额外热度/传播系数（0..0.25）
  platformTotalShare: number; // 已选平台占全市场流媒体份额（0..1）
  lines: PlatformLine[];
}

/**
 * 将原始流媒体总播放量按已选平台分配，并计算付费/广告/被动/视频占比与播放收入。
 * 基准“媒体构成”由年代决定（mix）；平台选择会在此之上做结构性调整。
 */
const STREAM_PLATFORM_CACHE = new Map<number, { platforms: RetailChannelDef[]; shares: Float64Array; paidShares: Float64Array }>();
function streamPlatformsOf(year: number): { platforms: RetailChannelDef[]; shares: Float64Array; paidShares: Float64Array } {
  let c = STREAM_PLATFORM_CACHE.get(year);
  if (c) return c;
  if (STREAM_PLATFORM_CACHE.size > 400) STREAM_PLATFORM_CACHE.clear();
  // 渠道顺序 = 份额降序（r54 语义）；streaming 字段在流媒体类别中恒存在
  const platforms = retailSnapshot('stream', year).avail.filter((p) => p.streaming);
  const shareTbl = channelShareTable(year);
  const shares = new Float64Array(platforms.length);
  const paidShares = paidShareTable(year);
  const ps = new Float64Array(platforms.length);
  for (let i = 0; i < platforms.length; i++) {
    const idx = CHANNEL_INDEX.get(platforms[i].id)!;
    shares[i] = shareTbl[idx];
    ps[i] = paidShares[idx];
  }
  c = { platforms, shares, paidShares: ps };
  STREAM_PLATFORM_CACHE.set(year, c);
  return c;
}

export function allocateStreams(
  year: number,
  rawTotal: number,
  selected: string[] | undefined,
  mixBase: { paid: number; ad: number; video: number; programmed: number },
  ctx: { playlistBonus: number; videoBonus: number; mvOn: boolean; tiktokOn: boolean; creatorOn: boolean },
): StreamAllocation {
  const rates = streamRates(year);
  const sp = streamPlatformsOf(year);
  const streamPlatforms = sp.platforms;
  const empty: StreamAllocation = { paid: 0, ad: 0, programmed: 0, video: 0, total: rawTotal, revenue: 0, discovery: 0, platformTotalShare: 1, lines: [] };
  if (year < 2013 || !streamPlatforms.length || rawTotal <= 0) return empty;

  const n = streamPlatforms.length;
  const rawShares = new Float64Array(n);
  const inner = new Float64Array(n);
  let sumShare = 0;
  for (let i = 0; i < n; i++) {
    const p = streamPlatforms[i];
    let sh = sp.shares[i];
    // 歌单/短视频/网红/MV 渠道对对应平台的加成
    if (p.id === 'spotify') sh *= 1 + ctx.playlistBonus * 0.18;
    if (p.id === 'appleMusic') sh *= 1 + ctx.playlistBonus * 0.06;
    if (p.id === 'tiktok') sh *= 1 + (ctx.tiktokOn ? 1 : 0) * 0.55 + ctx.videoBonus * 0.06;
    if (p.id === 'youtube') sh *= 1 + (ctx.creatorOn ? 1 : 0) * 0.22 + ctx.videoBonus * 0.12;
    if (p.id === 'vevo') sh *= 1 + (ctx.mvOn ? 0.35 : 0) + ctx.videoBonus * 0.1;
    if (p.id === 'pandora') sh *= 1;
    sh = Math.max(0, sh);
    rawShares[i] = sh;
    sumShare += sh;
  }
  // 内部份额（已含渠道加成）
  const sumDen = sumShare || 1;
  for (let i = 0; i < n; i++) inner[i] = rawShares[i] / sumDen;
  // 玩家已选平台的内部覆盖比例：缺省视为全选
  let selSet: Set<string>;
  if (selected) selSet = new Set(selected);
  else { selSet = new Set(); for (let i = 0; i < n; i++) selSet.add(streamPlatforms[i].id); }
  let selInner = 0;
  for (let i = 0; i < n; i++) if (selSet.has(streamPlatforms[i].id)) selInner += inner[i];
  if (selInner <= 0) return empty;

  // 基准构成的总量（paid+ad+video+programmed = rawTotal）；平台选择决定各类型权重与变现
  const baseAudioFrac = mixBase.paid + mixBase.ad;
  const baseVideoFrac = mixBase.video;
  const baseProgFrac = mixBase.programmed;
  // 计算各平台的“类别贡献权重”
  type Row = { p: RetailChannelDef; w: number; group: 'audio' | 'programmed' | 'video'; paidShare: number };
  const rows: Row[] = [];
  let wAudio = 0, wProg = 0, wVideo = 0;
  let fAudio = 0, fProg = 0, fVideo = 0;
  for (let i = 0; i < n; i++) {
    const p = streamPlatforms[i];
    const w = inner[i];
    // 全选时各组总量（供 targetMix 归一化）
    if (p.streaming === 'audio') fAudio += w;
    else if (p.streaming === 'programmed') fProg += w;
    else fVideo += w;
    if (!selSet.has(p.id)) continue;
    if (p.streaming === 'audio') { rows.push({ p, w, group: 'audio', paidShare: sp.paidShares[i] }); wAudio += w; }
    else if (p.streaming === 'programmed') { rows.push({ p, w, group: 'programmed', paidShare: sp.paidShares[i] }); wProg += w; }
    else { rows.push({ p, w, group: 'video', paidShare: 0 }); wVideo += w; }
  }
  // 覆盖度：已选平台占全市场（全选=1）
  const platformTotalShare = clamp(selInner, 0.15, 1);
  // 总量因“只上架部分平台”而减少（粉丝找不到歌）——以平台总份额为基数的 0.85 次方
  const coverage = clamp(Math.pow(platformTotalShare, 0.82) * 1.0, 0.25, 1);
  // 若全选，类别占比 = mixBase；若部分选择，按全选时该组总权重与当前组权重的比例缩放（保留基准年代的 paid/ad 结构修正）
  fAudio = fAudio || 1; fProg = fProg || 1; fVideo = fVideo || 1;
  const targetMix = {
    audio: baseAudioFrac * (wAudio / fAudio),
    prog: baseProgFrac * (wProg / fProg),
    video: baseVideoFrac * (wVideo / fVideo),
  };
  const tSum = targetMix.audio + targetMix.prog + targetMix.video || 1;
  const totalAvail = rawTotal * coverage;
  const audioTotal = totalAvail * (targetMix.audio / tSum);
  const progTotal = totalAvail * (targetMix.prog / tSum);
  const videoTotal = totalAvail * (targetMix.video / tSum);

  // 各平台内部分配 & 音频平台的付费/广告拆分（以 Spotify/Amazon 等的 paidShare 加权，Apple 全付费）
  let paid = 0, ad = 0, programmed = 0, video = 0, revenue = 0, discovery = 0;
  const lines: PlatformLine[] = [];
  const audioSelW = wAudio || 1, progSelW = wProg || 1, vidSelW = wVideo || 1;
  const basePaidRatio = baseAudioFrac > 0 ? mixBase.paid / baseAudioFrac : 0.5;
  for (const r of rows) {
    let str = 0, pPaid = 0, pAd = 0, pProg = 0, pVid = 0;
    if (r.group === 'audio') {
      str = audioTotal * (r.w / audioSelW);
      // 付费占比：平台自身 paidShare 与年代基准 paid 比例的中点，防止完全脱离年代
      const ratio = clamp(r.paidShare * 0.72 + basePaidRatio * 0.28, 0.05, 1);
      pPaid = str * ratio;
      pAd = str - pPaid;
    } else if (r.group === 'programmed') {
      str = progTotal * (r.w / progSelW);
      pProg = str * (1 - 0.08);
      pAd = str * 0.08;
    } else {
      str = videoTotal * (r.w / vidSelW);
      pVid = str;
    }
    paid += pPaid; ad += pAd; programmed += pProg; video += pVid;
    // 播放收入：按该平台 payoutMult（Pandora 的程序化播放以广告费率计）
    let rev = 0;
    if (r.group === 'programmed') rev = (pProg * rates.ad * 0.75 + pAd * rates.ad) * (r.p.payoutMult ?? 0.5);
    else rev = (pPaid * rates.paid + pAd * rates.ad + pVid * rates.video) * (r.p.payoutMult ?? 1);
    revenue += rev;
    const disc = (r.p.discovery ?? 0) * (r.p.id === 'spotify' ? 1 + ctx.playlistBonus * 0.6 : r.p.id === 'tiktok' ? 1 + (ctx.tiktokOn ? 1 : 0) * 0.8 : 1);
    discovery += disc * (str / (rawTotal * coverage || 1));
    lines.push({ id: r.p.id, name: r.p.short, icon: r.p.icon, streams: str, paid: pPaid, ad: pAd, programmed: pProg, video: pVid, revenue: rev, share: str / (totalAvail || 1) });
  }
  return { paid, ad, programmed, video, total: paid + ad + programmed + video, revenue, discovery, platformTotalShare, lines };
}

export const STREAM_PLATFORM_NOTE = '平台分成与付费占比按年代变化：Spotify 有免费广告档，Apple Music 全付费且单次分成最高，YouTube/Vevo 是视频广告分成，Pandora 为程序化被动播放，TikTok 几乎不直接赚钱但能带来爆炸性传播。';


