/* r59 初始社区系统 / r60 按玩家反馈重构为 ATRL 风格「乐迷论坛」：
 * 参考 ATRL（Absolute TRL / ATRL.net）的 Charts & Sales（严肃数据版：HDD 早期/最终预测、周榜帖、Receipts 实绩档案、认证与里程碑）
 * 与 Base（粉丝讨论版：专辑/单曲 Rate 评分企划、预测楼、粉丝对线与「反噬」观察），以及 Your Top Ten 会员个人榜汇总。
 * 所有论坛、帖子、会员 ID、数据标签与事件均为游戏内虚构内容，不映射现实人物，也不使用现实黑称或人身攻击。 */
import type { Artist, AwardNomination, AwardsSeason, ChartRow, CommunityBoard, CommunityPrediction, CommunityState, CommunityThread, CommunityTea, CommunitySurvivor, GameState, PredictionGrade, Release, RivalRelease } from './types';
import { clamp, makeRng, type Rng, stateRng } from './rng';
import { dollarScale } from './eras';
import { applySalesBoost, applyStreamBoost, campaignEffects, findArtistById, findProjectById, news } from './releases';
import { RIVAL_SINGLE_STRENGTH_CAL } from './rivals';

const KIND_CN = { single: '单曲', album: '专辑' } as const;
const fmtInt = (n: number) => Math.round(Number.isFinite(n) ? n : 0).toLocaleString('en-US');

const AUTHORS = [
  'ChartWatcher', 'ReceiptsKeeper', 'BaseRegular', 'YTTAddict', 'MidweekPredictor', 'PopMetrics', 'RateHost',
  'AOTYTracker', 'StreamTrack', 'DataNerd', 'ChartsLurker', 'HDDWait', 'PopStats', 'VinylCounter',
];

export const NICKNAME_DEFS: { label: string; desc: string }[] = [
  { label: '亚军常客', desc: '多次卡在榜二却迟迟拿不到冠军（单曲 #2 至少 2 次且无冠单，或单曲/专辑 #2 累计至少 4 次）' },
  { label: '空降 Top 10', desc: '有作品发行首周直接空降 Top 10' },
  { label: '长线磨榜', desc: '有非节日单曲在榜达到 30 周以上，后劲惊人' },
  { label: '流媒大户', desc: '旗下作品累计流媒体播放量达到 5000 万' },
  { label: '实销大户', desc: '生涯累计销量达到 500 万（含实体/数字/流媒体折算）' },
  { label: '冠专未冠单', desc: '拿过冠军专辑，却还没有拿过冠军单曲' },
  { label: '首周爆发', desc: '有专辑首周销量达到 12 万，但第 2–3 周迅速跌到首周的 30% 以下' },
  { label: '舆论反噬', desc: '粉丝在 Base 开帖对线后，反噬（回旋镖）真的发生了' },
  { label: '劳模', desc: '52 周内发行 3 张及以上正式作品（不含特别版本）' },
];

export const CHART_GLOSSARY: { term: string; desc: string }[] = [
  { term: 'Charts & Sales', desc: 'ATRL 的数据版：专门讨论 Billboard 周榜、HDD 预测、认证与销量里程碑；规则要求语气比 Base 严肃、尽量附来源，预测与争论则放到 Base。' },
  { term: 'Base', desc: 'ATRL 的粉丝讨论版：艺人粉丝楼、专辑/单曲 Rate 评分企划、预测楼与粉丝对线都在这里；ATRL 的年度 Best Of 与各种论坛活动也从这里发起。' },
  { term: 'Receipts', desc: '“实绩/成绩单”：把冠军周数、Top 10 数量、认证、累计销量、流媒与巡演数据整理成帖，用来在 Base 论战时摆事实。本页「Receipts 档案」按真实生涯数据自动生成。' },
  { term: 'HDD / Midweek / Final Predictions', desc: 'Hits Daily Double 早期预测 → 周中预测 → 最终预测：每张专辑首周前都会经历几轮预测修正，开奖后预测帖常被顶上来复盘。' },
  { term: 'Rate 评分企划', desc: 'Base 经典活动：由会员给一张专辑/单曲/生涯作品逐首打分，主办方统计均分并分轮揭晓；本页专辑上线次周会自动生成 Rate 帖与会员均分。' },
  { term: 'Your Top Ten / 会员榜', desc: 'ATRL 的 Your Top Ten 版块让会员发布个人周榜；社区还会把会员个人榜汇总成 ATRL Official Chart 风格的每周会员榜。本页「Your Top Ten」按作品本周热度与榜单表现汇总。' },
  { term: '综销（消费量）', desc: 'Billboard 200 的消费量口径：实销 + TEA（单曲销量折算）+ SEA（流媒体折算）；数据党会拆开「纯销」与「含灌水综销」分别比较。' },
  { term: '实销 / 灌水', desc: '实销是纯实体 + 数字下载销量；灌水指把流媒体按比例折算成专辑销量单位计入专辑榜（本作 2014 年起计入 TEA/SEA）。' },
  { term: '卡二（Runner-up）', desc: '最高只到第 2 名、尤其多次冲冠失败；ATRL 数据楼常见的「so close」话题，也是「亚军常客」标签的来源。' },
  { term: '认证与里程碑', desc: 'RIAA 口径：金唱片 50 万、白金 100 万、钻石 1000 万；ATRL 对「每 5 万销量 / 1 亿流媒」类小里程碑有限制，只有够分量的认证与纪录才单开帖。' },
  { term: '反噬（回旋镖）', desc: '粉丝在 Base 开帖用实绩嘲对家，结果自家下一张同类型新作没打过对家名次，嘲讽原样弹回。ATRL 的 Base 论战帖里每天都在上演。' },
  { term: 'Best Of / AOTY', desc: 'ATRL 每年年末的 Best Of 与 AOTY 年度盘点：会员一人一楼盘点年度专辑/单曲，持续到次年 1 月；本页每年第 52 周自动结算 Best Of 年度票选。' },
  { term: 'ATRL Official Chart（ChartFM）', desc: '会员通过 ChartFM 提交个人周榜（每人最多 2 个活跃榜、最多 100 首），社区汇总成每周 ATRL Official Chart Top 100；本页按本周 Hot 100 表现 + 会员投票模拟 Top 10。' },
  { term: 'HDD 销量预测', desc: 'Hits Daily Double 在每张专辑首周前发布 Early → Final 销量预测；本页首周预测同时给出名次区间与 HDD 销量区间，开奖时标注命中 / 高于 / 低于预测。' },
  { term: 'Rate 规则（11 / 0 / 1–10）', desc: 'Base 的 Rate 通常按 1–10 分打分（允许 0.1 小数）、每张专辑可投 1 首 11 分、最多 5 首 0 分，禁止刷分或蓄意破坏选票；主办方按周分轮揭晓。本页 Rate 2.0 会给出逐曲评分、有效选票数与最高 / 最低曲。' },
  { term: 'Fan Base 规则', desc: 'Base 每位艺人只允许一个 Fan Base，标题只能写艺人名；禁止在粉丝楼拉踩其他艺人或组织对线。本页 Base 页签的 Fan Bases 按艺人话题度显示粉丝楼热度。' },
  { term: '版规速记', desc: 'Charts & Sales：周榜集中一楼、预测帖移步 Base、请附来源；流媒里程碑只发 1 亿 / 5 亿 / 每 10 亿，销量每 5 万可发，小市场成绩会被合并。Your Top Ten：最多 2 个活跃个人榜，4 周不更新可被接手。' },
  { term: '常卖盘 / Legs', desc: 'ATRL 数据党用 “legs（后劲）” 形容首周之后还能持续卖的作品：专辑靠口碑 / 流媒体长尾，单曲靠电台与短视频二次传播。本作对手作品也会成为常卖盘：在榜更久、尾部点数更高，且会不断用打折 / 再版等手段续命。' },
  { term: 'Payola / 盘外招', desc: 'Payola 原指电台暗箱付费，ATRL 讨论里也泛指打折、捆绑、多版本、豪华再版、混音联动、歌单截胡与黑通稿等盘外招。本作对手会主动使用这些手段保榜或狙击你；公关维护能减轻抹黑类伤害，电台拍台 / 强作品才是正面回应。' },
];

export function createCommunityState(): CommunityState {
  return {
    threads: [], predictions: [], boomerangs: [], nicknames: {}, rates: {}, bestOf: [], tea: [], survivors: {}, fanPushUses: {}, fanWarUses: {}, antiBlackUntil: {},
    seenKeys: [], lastWeekSync: -1, boomerangHits: 0, boomerangDodges: 0,
  };
}

/** 旧存档没有 community 字段时懒初始化（保持向后兼容） */
export function ensureCommunity(s: GameState): CommunityState {
  if (!s.community) s.community = createCommunityState();
  const c = s.community;
  c.threads ??= []; c.predictions ??= []; c.boomerangs ??= []; c.nicknames ??= {}; c.rates ??= {};
  if (!Array.isArray(c.bestOf)) c.bestOf = [];
  if (!Array.isArray(c.tea)) c.tea = [];
  if (!c.survivors || typeof c.survivors !== 'object') c.survivors = {};
  c.fanPushUses ??= {}; c.fanWarUses ??= {}; c.antiBlackUntil ??= {}; c.seenKeys ??= [];
  if (c.lastWeekSync == null) c.lastWeekSync = -1;
  return c;
}

function addThread(
  s: GameState, board: CommunityBoard, title: string, body: string, rng: Rng,
  opts: Partial<CommunityThread> & { replyPreview?: string[] } = {},
): CommunityThread {
  const c = ensureCommunity(s);
  const replies = opts.replies ?? rng.int(18, 260);
  const t: CommunityThread = {
    id: `th${s.seq++}`, board, title, body, author: opts.author ?? rng.pick(AUTHORS), replies,
    views: opts.views ?? Math.round(replies * rng.int(38, 95) + rng.int(300, 2200)),
    absWeek: s.date.absWeek, year: s.date.year, week: s.date.week,
    badge: opts.badge, releaseId: opts.releaseId, artistId: opts.artistId, replyPreview: opts.replyPreview ?? [],
  };
  c.threads.unshift(t);
  if (c.threads.length > 80) c.threads.length = 80;
  return t;
}

function markSeen(c: CommunityState, key: string): boolean {
  if (c.seenKeys.includes(key)) return false;
  c.seenKeys.push(key);
  if (c.seenKeys.length > 320) c.seenKeys.splice(0, c.seenKeys.length - 320);
  return true;
}

/* ============================== 首周预测贴 ============================== */

/** 按艺人当前名气/粉丝盘/死忠/话题/宣传配置估算首周落点（在发行前调用），输出预测区间与会员看好度 */
export function predictedDebutFor(s: GameState, release: Release, artist: Artist): { lo: number; hi: number; hype: number; unitsLo: number; unitsHi: number } {
  const maxChart = release.kind === 'single' ? 100 : 200;
  const cEff = campaignEffects(s, release, artist, release.kind === 'album');
  const project = release.projectId ? findProjectById(s, release.projectId) : undefined;
  const pre = project?.preHype ?? 0;
  let score = 10
    + clamp(artist.fame, 0, 100) * 0.34
    + (Math.log10(Math.max(1000, artist.fans || 1000)) - 3) * 3.6
    + (Math.log10(1000 + Math.max(0, artist.diehardFans || 0)) - 2) * 2.2
    + clamp(artist.buzz ?? 20, 0, 100) * 0.12
    + clamp(cEff.heatGain, 0, 20) * 0.32
    + pre * 0.30
    + (release.kind === 'album' ? clamp(project?.funnel ?? 0, 0, 1) * 12 : 0)
    + clamp((artist.publicRep ?? 55) - 50, -20, 20) * 0.15
    - clamp(artist.fatigue ?? 0, 0, 100) * 0.04
    + (release.campaign?.auto ? 2.5 : 0);
  if (release.isHoliday) score -= 4;
  score = clamp(score, 6, 97);
  let center: number;
  if (score >= 80) center = 1 + (98 - score) * 0.45;
  else if (score >= 60) center = 9 + (80 - score) * 1.35;
  else if (score >= 40) center = 36 + (60 - score) * 2.0;
  else center = 76 + (40 - score) * 2.15;
  if (release.kind === 'album') center *= 1.65;
  center = clamp(Math.round(center), 1, maxChart - 1);
  const rawSpread = Math.round(center * (release.kind === 'album' ? 0.42 : 0.48));
  const spread = Math.min(release.kind === 'album' ? 60 : 34, Math.max(release.kind === 'album' ? 6 : 4, rawSpread));
  const lo = Math.max(1, center - spread);
  const hi = Math.min(maxChart, center + spread);
  // r61：HDD 风格首周销量预测区间（按看好度指数估算；单位：张/等效专辑）
  const estUnits = release.kind === 'album' ? 2600 * Math.pow(1.062, score) : 900 * Math.pow(1.052, score);
  const unitsLo = Math.max(400, Math.round(estUnits * 0.82 / 100) * 100);
  const unitsHi = Math.max(unitsLo + 400, Math.round(estUnits * 1.2 / 100) * 100);
  return { lo, hi, hype: Math.round(score), unitsLo, unitsHi };
}

/** 在发行启动前为本周即将上线的作品建预测贴（由 sim.ts 在 processReleaseWeek 之前调用） */
export function prepareCommunityPredictions(s: GameState, absWeek: number): void {
  const c = ensureCommunity(s);
  const rng = stateRng(s);
  for (const rel of s.releases) {
    if (rel.launched || rel.editionType || rel.category === 'dvd') continue;
    if (rel.releaseAbsWeek > absWeek) continue;
    if (rel.scheduledLaunchAbsWeek && absWeek < rel.scheduledLaunchAbsWeek) continue;
    if (c.predictions.some((p) => p.releaseId === rel.id)) continue;
    const artist = findArtistById(s, rel.artistId);
    if (!artist) continue;
    const { lo, hi, hype, unitsLo, unitsHi } = predictedDebutFor(s, rel, artist);
    const pred: CommunityPrediction = {
      id: `pd${s.seq++}`, releaseId: rel.id, title: rel.title, artistName: artist.name, kind: rel.kind,
      predictedLo: lo, predictedHi: hi, hype, createdAbsWeek: absWeek, createdYear: s.date.year, createdWeek: s.date.week,
      predictedUnitsLo: unitsLo, predictedUnitsHi: unitsHi,
    };
    c.predictions.unshift(pred);
    if (c.predictions.length > 60) c.predictions.length = 60;
    const chartName = rel.kind === 'single' ? 'Hot 100' : 'Billboard 200';
    const author = rng.pick(['MidweekPredictor', 'ChartWatcher', 'ReceiptsKeeper', 'HDDWait', 'DataNerd']);
    addThread(s, 'charts', `【Charts】《${rel.title}》${chartName} 首周早期预测：空降 #${lo}–#${hi}（HDD 销量预计 ${fmtInt(unitsLo)}–${fmtInt(unitsHi)}）`,
      `${artist.name} 全新${KIND_CN[rel.kind]}《${rel.title}》即将发行。Charts & Sales 会员根据当前名气（${Math.round(artist.fame)}）、粉丝盘（${fmtInt(artist.fans)}）、死忠转化、话题度与本次宣传配置，给出 ${chartName} 首周预测：**空降 #${lo}–#${hi}**，HDD 早期销量预测 **${fmtInt(unitsLo)}–${fmtInt(unitsHi)}**，会员看好度 ${hype}%。最终预测与开奖结果将在本周榜单结算后更新。`,
      rng, {
        badge: hype >= 78 ? 'hot' : 'new', releaseId: rel.id, artistId: artist.id, author,
        replies: rng.int(35, 90) + Math.round(hype * 1.8),
        replyPreview: [
          `看好度 ${hype}%？先收藏，等首周结果出来复盘${hype >= 75 ? '，希望别是反向预测' : '，感觉还有变数'}。`,
          `HDD 预测 ${fmtInt(unitsLo)}–${fmtInt(unitsHi)} 张，#${lo}–#${hi} 算合理，但 ${artist.name} 这次宣传配置${releaseScoreNote(rel)}。`,
        ],
      });
  }
}

function releaseScoreNote(rel: Release): string {
  const lv = Object.values(rel.campaign?.levels ?? {}).filter((v) => (v ?? 0) > 0).length;
  return lv >= 4 ? '铺得挺猛，首周有冲劲' : lv >= 1 ? '中规中矩' : '偏保守，首周可能吃粉丝盘';
}

export function predictionGradeLabel(g?: PredictionGrade): string {
  switch (g) {
    case 'god': return '🎯 精准命中';
    case 'close': return '🤏 接近';
    case 'dark': return '🐎 黑马';
    case 'face': return '📉 预测失准';
    default: return '⏳ 待揭晓';
  }
}

function gradePrediction(p: CommunityPrediction, actual: number | null): { grade: PredictionGrade; comment: string; reply: string } {
  if (actual == null) {
    return { grade: 'face', comment: '爆冷未上榜！预测帖被会员顶上来复盘：“这也能预测进榜？”', reply: '经典反向预测，建议楼主下次先看粉丝盘。' };
  }
  if (actual < p.predictedLo) {
    return { grade: 'dark', comment: `黑马！实际空降 #${actual}，比会员预测的 #${p.predictedLo} 还高，排队道歉的可以开始了。`, reply: `黑马！我承认之前声音大了点，居然空降 #${actual}。` };
  }
  if (actual <= p.predictedHi) {
    return { grade: 'god', comment: `精准命中！实际空降 #${actual}，落在预测区间 #${p.predictedLo}–#${p.predictedHi} 内。`, reply: `这区间都能预测中，楼主有点东西。` };
  }
  if (actual <= p.predictedHi * 1.5 + 3) {
    return { grade: 'close', comment: `虽不中亦不远：实际空降 #${actual}，落在预测 #${p.predictedLo}–#${p.predictedHi} 之外但差距不大。`, reply: `差一点就命中，实际 #${actual}，勉强算准吧。` };
  }
  return { grade: 'face', comment: `预测失准！区间 #${p.predictedLo}–#${p.predictedHi}，实际只到 #${actual}，会员：预期拉太高了。`, reply: `这预测偏乐观，实际 #${actual}，建议楼主复盘一下。` };
}

/* ============================== 数据标签 / Receipts 标签 ============================== */

/** 根据真实数据计算该艺人当前的 Receipts 数据标签（纯数据统计，不含人身攻击） */
export function computeArtistNicknames(s: GameState, artist: Artist): string[] {
  const out: string[] = [];
  const rels = s.releases.filter((r) => r.artistId === artist.id && r.launched && !r.editionType && r.category !== 'dvd');
  const singles = rels.filter((r) => r.kind === 'single');
  const albums = rels.filter((r) => r.kind === 'album' && !r.compilation);
  const h = artist.history;
  const no1Singles = h.no1Singles ?? 0;
  const no1Albums = albums.filter((r) => r.peakAlbum === 1).length + (s.releases.filter((r) => r.artistId === artist.id && r.kind === 'album' && r.compilation && r.peakAlbum === 1 && !r.editionType).length);
  const runnerSingles = singles.filter((r) => r.peakSingle === 2).length;
  const runnerAlbums = albums.filter((r) => r.peakAlbum === 2).length;
  if ((runnerSingles >= 2 && no1Singles === 0) || (runnerSingles + runnerAlbums) >= 4) out.push('亚军常客');
  if (rels.some((r) => (r.chartRun?.[0]?.pos ?? 999) <= 10 && r.weeksOnChart >= 1)) out.push('空降 Top 10');
  if (singles.some((r) => !r.isHoliday && r.weeksOnChart >= 30)) out.push('长线磨榜');
  if (rels.reduce((t, r) => t + (r.totalStreams ?? 0), 0) >= 50_000_000) out.push('流媒大户');
  if ((h.totalUnits ?? 0) >= 5_000_000) out.push('实销大户');
  if (no1Albums >= 1 && no1Singles === 0) out.push('冠专未冠单');
  if (albums.some((r) => {
    const hh = r.history ?? [];
    const first = hh[0]?.units ?? 0;
    return hh.length >= 3 && first >= 120000 && (hh[1]?.units ?? 0) < first * 0.3 && (hh[2]?.units ?? 0) < first * 0.3;
  })) out.push('首周爆发');
  const boomerangHit = (s.community?.boomerangs ?? []).some((b) => b.status === 'hit' && b.artistId === artist.id);
  if (boomerangHit) out.push('舆论反噬');
  if (rels.filter((r) => s.date.absWeek - r.releaseAbsWeek <= 52).length >= 3) out.push('劳模');
  return out.slice(0, 5);
}

/* ============================== 每周社区同步 ============================== */

/* ============================== r64：论坛花样（Insider Tea + Album Survivor） ============================== */

function stableForumHash01(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

function processTeaWeek(s: GameState, c: CommunityState, rng: Rng, absWeek: number): void {
  // 1) 结算已回应的爆料
  for (const tea of c.tea ?? []) {
    if (tea.status !== 'confirmed' && tea.status !== 'teased' && tea.status !== 'denied') {
      if (tea.status === 'ignored' && absWeek > tea.expiresAbsWeek) { tea.status = 'expired'; tea.handledAbsWeek = absWeek; tea.outcome = '冷处理后无人再提，爆料自然过期'; }
      continue;
    }
    const rel = s.releases.find((r) => r.launched && r.projectId === tea.projectId);
    const artist = findArtistById(s, tea.artistId);
    const onTime = !!rel && rel.releaseAbsWeek <= tea.expiresAbsWeek;
    if (onTime && rel) {
      if (tea.status === 'denied') {
        tea.status = 'reversed'; tea.handledAbsWeek = absWeek; tea.outcome = `否认后仍火速发行《${rel.title}》`;
        if (artist) { artist.buzz = clamp((artist.buzz ?? 25) + 5, 0, 100); artist.fandomRep = clamp((artist.fandomRep ?? 55) + 0.4, 0, 100); }
        news(s, `🤡 打脸来得太快：${tea.artistName} 刚辟谣《${tea.projectTitle}》就发行`, 'info', `Base 会员把 Insider Tea 楼顶了回来：内幕号爆料成真，官方却先否认。话题 +5、粉圈口碑 +0.4。`, 'player', '🤡');
        addThread(s, 'arena', `【Base】辟谣后光速发行！《${rel.title}》还是来了，insider 含金量上升`, `${tea.outcome}。会员：下次别说“没有这回事”了，直接遛粉吧。`, rng, { badge: 'hot', releaseId: rel.id, artistId: tea.artistId, replies: rng.int(60, 180), replyPreview: ['辟谣即官宣，典。', '内幕号这波赢麻了。'] });
      } else {
        tea.status = 'fulfilled'; tea.handledAbsWeek = absWeek; tea.outcome = `爆料成真：《${rel.title}》如期发行`;
        if (artist) { artist.buzz = clamp((artist.buzz ?? 25) + 4, 0, 100); artist.fandomRep = clamp((artist.fandomRep ?? 55) + 0.8, 0, 100); }
        news(s, `🔮 Insider 爆料成真：${tea.artistName}《${rel.title}》正式发行`, 'good', `Base 爆料楼预言成真，会员开始把该账号当“真内幕”。话题 +4、粉圈口碑 +0.8。`, 'player', '🔮');
        addThread(s, 'arena', `【Base】Insider 爆料成真：《${tea.projectTitle}》如期发行，爆料楼全员打卡`, `${tea.outcome}。原先半信半疑的会员回来打卡：以后 insider 的料先信三分。`, rng, { badge: 'boom', releaseId: rel.id, artistId: tea.artistId, replies: rng.int(70, 200), replyPreview: ['真来了，内幕号有点东西。', '已追更，蹲下一张。'] });
      }
    } else if (absWeek > tea.expiresAbsWeek) {
      if (tea.status === 'denied') { tea.status = 'expired'; tea.handledAbsWeek = absWeek; tea.outcome = '否认后项目没有发行，风波自然平息'; }
      else {
        tea.status = 'backfired'; tea.handledAbsWeek = absWeek; tea.outcome = `承诺期内《${tea.projectTitle}》没有发行，被 Base 群嘲“遛粉 / 小丑”`;
        if (artist) { artist.publicRep = clamp((artist.publicRep ?? 55) - 1.5, 0, 100); artist.fandomRep = clamp((artist.fandomRep ?? 55) - 1.0, 0, 100); artist.buzz = clamp((artist.buzz ?? 25) + 4, 0, 100); }
        news(s, `🤡 遛粉反噬：${tea.artistName}《${tea.projectTitle}》迟迟未发`, 'bad', `此前通过 Insider Tea 放出的风声到期没有兑现，Base 开嘲“clown / 遛粉”。公众口碑 -1.5、粉圈口碑 -1.0、话题 +4。`, 'player', '🤡');
        addThread(s, 'arena', `【Base】clown check：说好的《${tea.projectTitle}》呢？insider 遛粉翻车`, `${tea.outcome}。会员贴满小丑表情：下次没有母带别放料。`, rng, { badge: 'hot', artistId: tea.artistId, replies: rng.int(80, 240), replyPreview: ['小丑竟是我自己。', '所以到底什么时候发？'] });
      }
    }
  }
  // 2) 生成新的爆料茶楼（冷却 6 周；只针对已录制完成但尚未发行的企划）
  const openTea = (c.tea ?? []).some((t) => t.status === 'open');
  const cooled = c.lastTeaAbsWeek == null || absWeek - c.lastTeaAbsWeek >= 6;
  if (!openTea && cooled && rng.chance(0.38)) {
    const viable = s.projects.filter((p) => p.status === 'finished' && s.artists.some((a) => a.id === p.artistId) && !s.releases.some((r) => r.projectId === p.id && r.launched));
    if (viable.length) {
      const p = rng.pick(viable);
      const artist = findArtistById(s, p.artistId)!;
      const weeks = rng.int(4, 7);
      const kindTxt = p.type === 'single' ? '单曲' : p.type === 'ep' ? 'EP' : '专辑';
      const tea: CommunityTea = {
        id: `tea${s.seq++}`, artistId: artist.id, artistName: artist.name, projectId: p.id, projectTitle: p.title, kind: 'release_window',
        claim: `${artist.name} 的${kindTxt}《${p.title}》据传已经完工，内部正在排期，传闻 ${weeks} 周内就会正式上线。`,
        createdAbsWeek: absWeek, expiresAbsWeek: absWeek + weeks, status: 'open',
      };
      c.tea = [tea, ...(c.tea ?? [])].slice(0, 16);
      c.lastTeaAbsWeek = absWeek;
      addThread(s, 'arena', `【Base】🔮 Insider Tea：${artist.name}《${p.title}》要来了？传闻 ${weeks} 周内发行`, `${tea.claim} 爆料来自匿名内幕号，真假未知；Base 会员已经开始下注。官方尚未回应。`, rng, { badge: 'hot', artistId: artist.id, replies: rng.int(40, 140), replyPreview: ['蹲一个官宣，别又是遛粉。', '如果是真的我直接买三版。'] });
    }
  }
}

function finishSurvivor(s: GameState, c: CommunityState, surv: CommunitySurvivor, rel: Release, rng: Rng, absWeek: number): void {
  const proj = rel.projectId ? findProjectById(s, rel.projectId) : undefined;
  const winId = surv.alive[0]; const winT = proj?.tracks.find((t) => t.id === winId);
  surv.winnerTrackId = winId; surv.winnerTitle = winT?.title ?? '—'; surv.finishedAbsWeek = absWeek;
  const artist = findArtistById(s, surv.artistId);
  if (artist) { artist.fandomRep = clamp((artist.fandomRep ?? 55) + 1.2, 0, 100); artist.buzz = clamp((artist.buzz ?? 25) + 3, 0, 100); }
  rel.heat = clamp(rel.heat + 4, 0, 100);
  news(s, `🏆 ${surv.artistName}《${surv.albumTitle}》Album Survivor 冠军：《${surv.winnerTitle}》`, 'good', `ATRL Games 幸存者赛收官：经过 ${Math.max(1, surv.round - 1)} 轮投票，《${surv.winnerTitle}》成为会员心中的专辑最佳曲目（民间打单呼声上升）。粉圈口碑 +1.2、专辑热度 +4、话题 +3。`, 'player', '🏆');
  addThread(s, 'arena', `【Games】《${surv.albumTitle}》Album Survivor 冠军：《${surv.winnerTitle}》！`, `${surv.artistName} 的专辑《${surv.albumTitle}》幸存者赛结束：《${surv.winnerTitle}》击败其余曲目夺冠，成为 Base 与 Games 公认的 deep cut / 民间打单首选。${surv.log.slice(-3).join('；')}`, rng, { badge: 'boom', releaseId: surv.releaseId, artistId: surv.artistId, replies: rng.int(120, 320), replyPreview: [`冠军实至名归：《${surv.winnerTitle}》。`, '下一首单曲请打这首。'] });
}

function processSurvivorWeek(s: GameState, c: CommunityState, rng: Rng, absWeek: number): void {
  const map = (c.survivors ??= {});
  // 1) 新专辑满 1 周后开楼（只开最近 8 周内发行的专辑，避免旧存档一次性刷屏）
  for (const rel of s.releases) {
    if (rel.kind !== 'album' || !rel.launched || rel.editionType || rel.compilation || rel.category === 'dvd' || rel.category === 'live' || rel.category === 'remix') continue;
    const age = absWeek - rel.releaseAbsWeek;
    if (age < 1 || age > 8 || map[rel.id]) continue;
    const proj = rel.projectId ? findProjectById(s, rel.projectId) : undefined;
    const ids = rel.trackIds?.length ? rel.trackIds : (proj?.tracks ?? []).map((t) => t.id);
    const tracks = (proj?.tracks ?? []).filter((t) => ids.includes(t.id));
    if (tracks.length < 4) continue;
    const artist = findArtistById(s, rel.artistId);
    const surv: CommunitySurvivor = {
      id: `sv${s.seq++}`, releaseId: rel.id, artistId: rel.artistId, artistName: artist?.name ?? '歌手', albumTitle: rel.title,
      alive: tracks.map((t) => t.id), eliminated: [], round: 1, startedAbsWeek: absWeek, lastRoundAbsWeek: absWeek, log: [],
    };
    map[rel.id] = surv;
    addThread(s, 'arena', `【Games】${surv.artistName}《${rel.title}》Album Survivor 首听楼｜第 1 轮投票`, `ATRL Games 传统 Album Survivor 开赛：专辑发行满一周后开楼，逐轮投票淘汰一首曲目（每轮间隔 2 周），最后留下的曲目成为 Survivor 冠军。首听楼同步开张：哪首是 instant standout，哪首是 skip？参赛曲目：${tracks.map((t, i) => `${i + 1}. ${t.title}${t.filler && !t.fillerUnlocked ? '（filler）' : ''}`).join('；')}。`, rng, { badge: 'hot', releaseId: rel.id, artistId: rel.artistId, replies: rng.int(60, 180), replyPreview: ['首听最爱已经锁定，别给我投出去。', 'filler 能不能第一个走。'] });
  }
  // 2) 每 2 周推进一轮淘汰
  for (const surv of Object.values(map)) {
    if (surv.winnerTrackId || surv.finishedAbsWeek != null) continue;
    const rel = s.releases.find((r) => r.id === surv.releaseId);
    const proj = rel?.projectId ? findProjectById(s, rel.projectId) : undefined;
    if (!rel || !proj) continue;
    if (absWeek - surv.lastRoundAbsWeek < 2) continue;
    const tracks = proj.tracks.filter((t) => surv.alive.includes(t.id));
    if (tracks.length <= 1) { finishSurvivor(s, c, surv, rel, rng, absWeek); continue; }
    const scored = tracks.map((t) => ({
      t,
      score: t.quality * 0.62 + t.hook * 0.58 + (t.filler && !t.fillerUnlocked ? -20 : 0) + (t.fillerUnlocked ? 5 : 0) + (t.singleReleaseId ? 3 : 0) + (stableForumHash01(`${t.id}:${surv.round}`) - 0.5) * 6,
    })).sort((a, b) => a.score - b.score);
    let elim = scored[0];
    let savedNote = '';
    if (surv.savedRound === surv.round && scored.length > 1) { elim = scored[1]; savedNote = `粉丝救歌保住了《${scored[0].t.title}》`; }
    surv.alive = surv.alive.filter((id) => id !== elim.t.id);
    surv.eliminated.push({ trackId: elim.t.id, title: elim.t.title, round: surv.round });
    surv.log.push(`R${surv.round}: 《${elim.t.title}》被投票淘汰${savedNote ? `（${savedNote}）` : ''}`);
    if (surv.savedRound === surv.round) surv.savedRound = undefined;
    surv.round += 1;
    surv.lastRoundAbsWeek = absWeek;
    if (surv.alive.length === 1) finishSurvivor(s, c, surv, rel, rng, absWeek);
  }
}

/** r65：ATRL Grammys 长名单公布楼（第 44 周；每类最多 10 位，下一阶段投票选出 5 位最终提名；r92：格莱美四大通类 2019 起 8 位） */
export function postAwardsLonglistThread(s: GameState, season: AwardsSeason): void {
  const longlists = season.longlists ?? [];
  if (!longlists.length) return;
  const c = ensureCommunity(s);
  const key = `awards-long:${season.year}`;
  if (c.seenKeys.includes(key)) return;
  c.seenKeys.push(key);
  const rng = makeRng((((s.seed ^ 0x2f6e2b1) ^ Math.imul(season.year, 2654435761) ^ 0x85ebca6b) >>> 0) || 1);
  const playerLong: string[] = [];
  for (const l of longlists) for (const n of l.nominees) if (n.isPlayer) playerLong.push(`${l.category}：${n.name}`);
  const grammy = longlists.filter((l) => l.body === 'grammy');
  const lines = grammy.slice(0, 5).map((l) => `${l.category}（${l.nominees.length} 位）：${l.nominees.map((n) => n.isPlayer ? `【${n.name}】` : n.name).join(' / ')}`);
  addThread(s, 'arena',
    `【ATRL Grammys ${season.year}】长名单公布楼：每类最多 10 位，${playerLong.length ? `旗下 ${playerLong.length} 项入围长名单` : '旗下无人进长名单'}`,
    `ATRL Grammys 式两阶段投票开始：第 44 周先公布每类长名单（最多 10 位），会员在长名单里投票选出最终 5 位提名（格莱美四大通类自 2019 年第 61 届起为 8 位）。\n${lines.join('\n') || '本届无足够参评作品'}\n${playerLong.length ? `【旗下长名单】${playerLong.join('；')}。` : '【旗下】长名单查无此人，粉丝已经在 Base 开帖质问评审。'}\n第 49 周公布最终提名，年末颁奖礼揭晓；先别半场开香槟。`,
    rng, {
      badge: playerLong.length ? 'boom' : 'hot',
      replies: rng.int(80, 240),
      replyPreview: playerLong.length ? ['长名单进了，提名稳了吗？', '这届长名单含金量比去年高。'] : ['长名单都没进，笑死。', '评审又聋了。'],
    });
}

/** r65：颁奖礼直播/结果楼（年末终审颁奖后开楼，记录赢家、爆冷与旗下战绩） */
export function postAwardsCeremonyThread(s: GameState, year: number, shows: { bodyName: string; category: string; winnerName: string; artistName?: string; isPlayer: boolean; isUpset?: boolean }[]): void {
  if (!shows.length) return;
  const c = ensureCommunity(s);
  const key = `awards-ceremony:${year}`;
  if (c.seenKeys.includes(key)) return;
  c.seenKeys.push(key);
  const rng = makeRng((((s.seed ^ 0x7f4a7c15) ^ Math.imul(year, 2654435761) ^ 0xc2b2ae35) >>> 0) || 1);
  const playerWins = shows.filter((x) => x.isPlayer);
  const upsets = shows.filter((x) => x.isUpset);
  const lines = shows.map((x) => `${x.bodyName}「${x.category}」：${x.winnerName}${x.artistName && x.artistName !== x.winnerName ? `（${x.artistName}）` : ''}${x.isUpset ? ' [爆冷]' : ''}`);
  addThread(s, 'arena',
    `【颁奖礼 ${year}】ATRL Grammys 直播楼：${playerWins.length ? `旗下拿下 ${playerWins.length} 奖！` : '赢家出炉'}${upsets.length ? ` · ${upsets.length} 场爆冷` : ''}`,
    `ATRL Grammys 颁奖礼落幕，完整获奖名单：\n${lines.join('\n')}\n${playerWins.length ? `【旗下获奖】${playerWins.map((x) => `${x.category}：${x.winnerName}`).join('；')}。粉丝已经在楼里发 Receipts 庆祝。` : '【旗下】本届陪跑，Base 开始盘点“最该得奖却没得”的遗珠。'}${upsets.length ? `\n爆冷场次：${upsets.map((x) => `${x.bodyName}「${x.category}」${x.winnerName} 击败第一轮领跑者`).join('；')}。` : ''}`,
    rng, {
      badge: playerWins.length ? 'boom' : 'hot',
      replies: rng.int(160, 420),
      replyPreview: playerWins.length ? ['恭喜！今晚实至名归。', ' receipts 已更新。'] : ['又陪跑，明年再来。', '评审品味真的难懂。'],
    });
}

/** r64：颁奖季提名公布楼（每年一条，列出入围名单与旗下提名） */
export function postAwardsNominationThread(s: GameState, season: AwardsSeason): void {
  if (!season.nominations.length) return;
  const c = ensureCommunity(s);
  const key = `awards:${season.year}`;
  if (c.seenKeys.includes(key)) return;
  c.seenKeys.push(key);
  const rng = makeRng((((s.seed ^ 0x51ed270b) ^ Math.imul(season.year, 2654435761) ^ 0x9e3779b9) >>> 0) || 1);
  const playerNoms: string[] = [];
  for (const nom of season.nominations) for (const n of nom.nominees) if (n.isPlayer) playerNoms.push(`${nom.bodyName}「${nom.category}」${n.name}`);
  const grammy = season.nominations.filter((n) => n.body === 'grammy');
  const lead = (n: AwardNomination) => `${n.category}：${n.nominees.map((x) => x.isPlayer ? `【${x.name}】` : x.name).join(' / ')}`;
  const skipped = season.skipped.map((x) => `${x.bodyName}「${x.category}」`).join('、');
  const snubTxt = (season.snubs ?? []).slice(0, 3).join('；');
  addThread(s, 'arena',
    `【Awards ${season.year}】颁奖季提名公布楼：长名单投票结束，${playerNoms.length ? `旗下入围 ${playerNoms.length} 项` : '旗下颗粒无收'}`,
    `${season.year} 颁奖季提名公布（从长名单投票产生最终 5 位提名，格莱美四大通类 2019 起 8 位；年度制作 / 年度歌曲分家）：\n${grammy.slice(0, 5).map(lead).join('\n') || '格莱美本届无足够参评作品'}\n${playerNoms.length ? `【旗下提名】${playerNoms.join('；')}。` : '【旗下】本届没有作品进入提名，Base 已经在开嘲“陪跑厂牌”。'}${snubTxt ? `\n【遗珠】${snubTxt}。` : ''}${skipped ? `\n因合格参评不足而空缺：${skipped}。` : ''}\n终审投票现在开始，年末颁奖礼揭晓；论坛传统：先锁提名楼，等典礼后挖坟。`,
    rng, {
      badge: playerNoms.length ? 'boom' : 'hot',
      replies: rng.int(90, 280),
      replyPreview: playerNoms.length ? ['今年提名含金量可以，蹲一个爆冷。', '公关费没白花，提名稳了。'] : ['又是陪跑的一年。', '评审到底听没听歌？'],
    });
}

function processCommunityWeekR64Hook(s: GameState, c: CommunityState, absWeek: number): void {
  // 独立确定性随机源：避免新增论坛玩法改变既有社区事件的随机序列
  const forumRng = makeRng((((s.seed ^ 0x5f3759df) ^ Math.imul(absWeek + 1, 2654435761) ^ Math.imul(s.seq + 3, 40503)) >>> 0) || 1);
  processTeaWeek(s, c, forumRng, absWeek);
  processSurvivorWeek(s, c, forumRng, absWeek);
}

export function processCommunityWeek(s: GameState, rng: Rng): void {
  const c = ensureCommunity(s);
  const absWeek = s.date.absWeek;
  if (c.lastWeekSync === absWeek) return;
  c.lastWeekSync = absWeek;
  const chartsReady = s.charts.lastWeekAbs === absWeek;
  const chartName = (k: 'single' | 'album') => (k === 'single' ? 'Hot 100' : 'Billboard 200');

  // 1) 开奖：首周预测贴
  for (const p of c.predictions) {
    if (p.grade) continue;
    const rel = s.releases.find((r) => r.id === p.releaseId);
    if (!rel || !rel.launched) continue;
    if (absWeek < rel.releaseAbsWeek) continue;
    if (!chartsReady && absWeek <= rel.releaseAbsWeek) continue;
    const actual = p.kind === 'single' ? rel.lastSinglePos : rel.lastAlbumPos;
    const g = gradePrediction(p, actual);
    p.actualPeak = actual;
    p.actualUnits = rel.history[0]?.units ?? rel.metrics?.units ?? 0;
    p.grade = g.grade;
    p.gradedAbsWeek = absWeek;
    // r61：HDD 销量预测命中判定（旧存档预测记录无销量区间时不判定）
    let hddNote = '';
    if (p.predictedUnitsLo != null && p.predictedUnitsHi != null) {
      p.unitsGrade = p.actualUnits < p.predictedUnitsLo ? 'under' : p.actualUnits > p.predictedUnitsHi ? 'over' : 'hit';
      hddNote = ` HDD 首周销量预测 ${fmtInt(p.predictedUnitsLo)}–${fmtInt(p.predictedUnitsHi)}：${p.unitsGrade === 'hit' ? '落在预测区间内（命中）' : p.unitsGrade === 'over' ? '高于预测上限（大爆）' : '低于预测下限（不及预期）'}。`;
    }
    const badge = g.grade === 'god' ? 'boom' : g.grade === 'dark' ? 'boom' : g.grade === 'face' ? 'hot' : 'new';
    addThread(s, 'charts', `【Charts】《${p.title}》首周预测开奖：${actual != null ? `空降 #${actual}` : '未上榜'}！${predictionGradeLabel(g.grade)}`,
      `${p.artistName}《${p.title}》首周成绩出炉：${chartName(p.kind)} ${actual != null ? `最高/空降 #${actual}` : '未进榜'}，首周销量约 ${fmtInt(p.actualUnits)}。会员预测区间 #${p.predictedLo}–#${p.predictedHi}（看好度 ${p.hype}%）。${g.comment}${hddNote}`,
      rng, {
        badge, releaseId: rel.id, artistId: rel.artistId,
        replies: g.grade === 'face' ? rng.int(90, 260) : g.grade === 'god' ? rng.int(40, 120) : rng.int(60, 170),
        replyPreview: [g.reply, `首周约 ${fmtInt(p.actualUnits)} 张，预测区间 #${p.predictedLo}–#${p.predictedHi}${p.unitsGrade ? ` · HDD 销量${p.unitsGrade === 'hit' ? '命中' : p.unitsGrade === 'over' ? '低估了' : '高估了'}` : ''}，这波算什么水平？`],
      });
  }

  // 2) 回旋镖结算
  for (const b of c.boomerangs) {
    if (b.status !== 'watching') continue;
    if (absWeek <= b.createdAtAbsWeek) continue;
    const candidates = s.releases.filter((r) => r.artistId === b.artistId && r.launched && !r.editionType && r.kind === b.kind && r.category !== 'dvd' && r.releaseAbsWeek > b.createdAtAbsWeek && r.releaseAbsWeek <= b.expiresAbsWeek);
    if (!candidates.length) {
      if (absWeek > b.expiresAbsWeek) b.status = 'expired';
      continue;
    }
    const cand = candidates.sort((x, y) => x.releaseAbsWeek - y.releaseAbsWeek)[0];
    const peak = b.kind === 'single' ? cand.peakSingle : cand.peakAlbum;
    const age = absWeek - cand.releaseAbsWeek;
    let resolved: 'hit' | 'dodged' | null = null;
    if (peak != null) resolved = peak > b.targetPeak ? 'hit' : 'dodged';
    else if (age >= 6) resolved = 'hit'; // 发行 6 周仍没进榜 → 回旋镖命中
    if (!resolved) continue;
    const artist = findArtistById(s, b.artistId);
    b.nextReleaseId = cand.id;
    b.resolvedAbsWeek = absWeek;
    if (resolved === 'hit') {
      b.status = 'hit';
      c.boomerangHits = (c.boomerangHits ?? 0) + 1;
      const peakTxt = peak != null ? `最高仅 #${peak}` : '发行 6 周仍未进榜';
      if (artist) {
        artist.publicRep = clamp((artist.publicRep ?? 55) - 2, 0, 100);
        artist.fandomRep = clamp((artist.fandomRep ?? 55) - 1.2, 0, 100);
        artist.buzz = clamp((artist.buzz ?? 20) + 16, 0, 100);
      }
      news(s, `🪃 回旋镖来了！《${cand.title}》${peakTxt}`, 'bad',
        `此前 ${artist?.name ?? b.artistId} 的粉丝曾在 Base 开帖对线《${b.targetTitle}》（最高 #${b.targetPeak}）；如今自家新${KIND_CN[b.kind]}《${cand.title}》${peakTxt}，回旋镖飞了 ${absWeek - b.createdAtAbsWeek} 周后精准命中。Base 年度复盘素材 +1。`,
        'player', '🪃');
      addThread(s, 'arena', `【Base】回旋镖命中！《${cand.title}》${peakTxt}，当初可是嘲过《${b.targetTitle}》#${b.targetPeak}`,
        `${artist?.name ?? '自家艺人'} 粉丝此前在 Base 开帖对线《${b.targetTitle}》（最高 #${b.targetPeak}），结果新${KIND_CN[b.kind]}《${cand.title}》${peakTxt}。回旋镖飞行 ${absWeek - b.createdAtAbsWeek} 周后精准命中，Base 会员纷纷赶来复盘：“当初开帖太早了”“嘲笑别人之前先看看自家”。`,
        rng, {
          badge: 'boom', releaseId: cand.id, artistId: b.artistId, replies: rng.int(160, 420),
          replyPreview: ['回旋镖命中，建议加入年度复盘。', `当初对线《${b.targetTitle}》的时候可不是这个风向。`],
        });
    } else {
      b.status = 'dodged';
      c.boomerangDodges = (c.boomerangDodges ?? 0) + 1;
      if (artist) {
        artist.buzz = clamp((artist.buzz ?? 20) + 6, 0, 100);
        artist.fandomRep = clamp((artist.fandomRep ?? 55) + 0.3, 0, 100);
      }
      addThread(s, 'arena', `【Base】反噬解除！《${cand.title}》最高 #${peak}，压过当初对线的《${b.targetTitle}》#${b.targetPeak}`,
        `当初 ${artist?.name ?? ''} 粉丝对线《${b.targetTitle}》（#${b.targetPeak}）时不少人等着看回旋镖；如今新${KIND_CN[b.kind]}《${cand.title}》最高 #${peak}，稳稳接住。Base 会员：这次稳住了，反噬解除。`,
        rng, {
          badge: 'new', releaseId: cand.id, artistId: b.artistId, replies: rng.int(40, 140),
          replyPreview: ['守住了，反噬解除。', '看吧，上一张只是意外。'],
        });
    }
  }
  if (c.boomerangs.length > 40) c.boomerangs = c.boomerangs.slice(-40);

  // 3) 榜单追踪贴（仅当本周榜单已结算）
  if (chartsReady) {
    const checkPlayerRow = (row: ChartRow, kind: 'single' | 'album') => {
      if (!row.isPlayer || !row.releaseId) return;
      const rel = s.releases.find((r) => r.id === row.releaseId);
      if (!rel) return;
      const artist = findArtistById(s, rel.artistId);
      if (!artist) return;
      const peak = kind === 'single' ? rel.peakSingle : rel.peakAlbum;
      const debut = rel.chartRun?.[0]?.pos;
      if (row.pos === 1 && rel.weeksAtNo1 === 1 && markSeen(c, `no1:${kind}:${rel.id}`)) {
        addThread(s, 'charts', `【Charts】《${rel.title}》登顶 ${chartName(kind)}！${artist.name} 拿下本周冠军`,
          `${artist.name} 的${KIND_CN[kind]}《${rel.title}》本周以 ${fmtInt(row.points)} 点登顶 ${chartName(kind)}！Charts & Sales 的夺冠追踪楼已开：能否连冠、下周点数守不守得住，是接下来一周的热门话题。`,
          rng, {
            badge: 'boom', releaseId: rel.id, artistId: artist.id, replies: rng.int(140, 380),
            replyPreview: ['恭喜登顶！实至名归。', '连冠预警？下周对手有好戏看了。'],
          });
      }
      if (row.pos === 2 && peak === 2 && rel.weeksOnChart >= 2 && !rel.weeksAtNo1 && markSeen(c, `runnerup:${rel.id}`)) {
        addThread(s, 'charts', `【Charts】《${rel.title}》再度卡二：最高 #2，Charts & Sales 的 so close 讨论楼又开张了`,
          `${artist.name} 的${KIND_CN[kind]}《${rel.title}》目前在 ${chartName(kind)} 排第 2，最高也只到过 #2。会员在讨论楼里复盘：是首周宣传、发行节奏还是电台启动慢了一步？`,
          rng, {
            badge: 'hot', releaseId: rel.id, artistId: artist.id, replies: rng.int(70, 220),
            replyPreview: ['又是 #2，so close……', '下一周还有机会冲冠，先看点数差距。'],
          });
      }
      if (debut != null && debut <= 10 && rel.weeksOnChart === 1 && !s.community?.predictions.some((p) => p.releaseId === rel.id) && markSeen(c, `debut:${rel.id}`)) {
        addThread(s, 'charts', `【Charts】《${rel.title}》首周空降 #${debut}！空降 Top 10`,
          `${artist.name} 的${KIND_CN[kind]}《${rel.title}》首周直接空降 ${chartName(kind)} #${debut}，首周表现亮眼，接下来看次周守住多少。`,
          rng, { badge: 'boom', releaseId: rel.id, artistId: artist.id, replies: rng.int(80, 200), replyPreview: ['空降 Top 10，首周表现很强。', '看次周能守住多少。'] });
      }
    };
    for (const row of s.charts.lastSingles ?? []) checkPlayerRow(row, 'single');
    for (const row of s.charts.lastAlbums ?? []) checkPlayerRow(row, 'album');
    // 对手 #1
    for (const [kind, rows] of [['single', s.charts.lastSingles ?? []], ['album', s.charts.lastAlbums ?? []]] as const) {
      const top = rows[0];
      if (!top || top.isPlayer) continue;
      // 对手榜变动频繁：只在对手新登顶且距离上一条“对手夺冠”帖至少 4 周时发帖，避免Charts & Sales被对手新闻刷屏
      const rivalRel = kind === 'single' ? s.rivals.activeSingles.find((r) => r.id === top.rivalId) : s.rivals.activeAlbums.find((r) => r.id === top.rivalId);
      const freshNo1 = rivalRel ? rivalRel.weeksAtNo1 === 1 : true;
      const recentRivalThread = c.threads.some((t) => t.board === 'charts' && t.title.includes('本周冠军易主') && absWeek - t.absWeek < 4);
      if (freshNo1 && !recentRivalThread && markSeen(c, `rivalno1:${kind}:${top.id}`)) {
        addThread(s, 'charts', `【Charts】${top.artist}《${top.title}》登顶 ${chartName(kind)}！本周冠军易主`,
          `对手厂牌 ${top.labelName} 的 ${top.artist} 凭《${top.title}》以 ${fmtInt(top.points)} 点登顶本周 ${chartName(kind)}。Charts & Sales 会员开始讨论：下周谁能把 TA 拉下马？`,
          rng, {
            badge: 'hot', replies: rng.int(45, 150),
            replyPreview: ['这周确实强势。', '坐等下周巨头狙击 / 黑马逆袭。'],
          });
      }
    }
    // 认证 / 纪录追踪贴（只处理本周有结算的活跃作品）
    for (const rel of s.releases) {
      if (!rel.launched || rel.editionType || rel.lastMetricsAbsWeek !== absWeek) continue;
      const lv = rel.lastCertLevel ?? 0;
      if (lv < 1) continue;
      if (!markSeen(c, `cert:${rel.id}:${lv}`)) continue;
      const label = certLabelShort(lv);
      const artist = findArtistById(s, rel.artistId);
      addThread(s, 'charts', `【Charts】《${rel.title}》获得「${label}」认证！累计认证销量 ${fmtInt(rel.totalCertUnits ?? 0)}`,
        `${artist?.name ?? ''} 的《${rel.title}》累计认证销量达到 ${fmtInt(rel.totalCertUnits ?? 0)} 单位，拿下「${label}」认证。Charts & Sales 会员照例核对认证单位与实际销量。`,
        rng, {
          badge: 'hot', releaseId: rel.id, artistId: rel.artistId, replies: rng.int(50, 160),
          replyPreview: [`恭喜拿下${label}！`, '有认证就是硬通货。'],
        });
    }
  }

  // 3.5) ATRL Base Rate 评分企划 2.0：专辑上线次周结算会员均分 + 逐曲评分 / 有效选票数 / 最高与最低曲（11 分 / 0 分特殊票）
  for (const rel of s.releases) {
    if (!rel.launched || rel.editionType || rel.compilation || rel.kind !== 'album' || rel.category === 'dvd') continue;
    if (absWeek - rel.releaseAbsWeek !== 1 || !rel.review) continue;
    if (!markSeen(c, `rate:${rel.id}`)) continue;
    const score = clamp(Math.round(((rel.review.mediaScore / 10) * 0.45 + rel.review.userScore * 0.55) * 10) / 10, 1, 10);
    const project = rel.projectId ? findProjectById(s, rel.projectId) : undefined;
    const tracks = project?.tracks ?? [];
    const artist = findArtistById(s, rel.artistId);
    const ballots = Math.round(clamp(60 + Math.log10(1000 + Math.max(0, artist?.fans ?? 10000)) * 20 + (artist?.fame ?? 30) * 1.0 + rng.int(0, 40), 40, 480));
    const weighted = (t: { quality: number; hook: number }) => t.quality * 0.8 + t.hook * 0.2;
    const avgW = tracks.length ? tracks.reduce((tt, x) => tt + weighted(x), 0) / tracks.length : 64;
    const trackScores: NonNullable<NonNullable<CommunityState['rates']>[string]['trackScores']> = tracks.map((t) => {
      const raw = score * 0.55 + (t.quality / 10) * 0.38 + (t.hook - t.quality) * 0.008 + ((weighted(t) - avgW) / 100) * 0.6 + (t.filler ? -0.7 : 0) + rng.range(-0.22, 0.22);
      const sc = Math.round(clamp(raw, 1, 10) * 10) / 10;
      return { trackId: t.id, title: t.title, score: sc, ...(t.filler ? { filler: true } : {}) };
    });
    trackScores.sort((a, b) => b.score - a.score);
    if (trackScores.length > 0) {
      if (trackScores[0].score >= 9.2) trackScores[0].special = '11';
      const last = trackScores[trackScores.length - 1];
      if (last.score <= 4.2 || last.filler) last.special = '0';
    }
    const top = trackScores[0], low = trackScores[trackScores.length - 1];
    const fillerN = trackScores.filter((x) => x.filler).length;
    (c.rates ??= {})[rel.id] = {
      score, updatedAbsWeek: absWeek, ballots, topTrack: top?.title, topScore: top?.score, lowTrack: low?.title, lowScore: low?.score,
      ...(trackScores.length ? { trackScores } : {}),
    };
    const detail = trackScores.length
      ? ` 逐曲评分（1–10 分制、0.1 小数；本场共 ${ballots} 份有效选票）：最高《${top.title}》${top.score.toFixed(1)}${top.special === '11' ? '（收获 11 分特殊票）' : ''}，最低《${low.title}》${low.score.toFixed(1)}${low.special === '0' ? '（收到 0 分票）' : ''}。${fillerN > 0 ? `本专含 ${fillerN} 首量产 filler，被会员在 Rate 里重点点名。` : ''}`
      : '';
    addThread(s, 'arena', `【Base】《${rel.title}》Rate 评分企划结果：最终会员均分 ${score.toFixed(1)} / 10`,
      `由 RateHost 主持的《${rel.title}》专辑 Rate 结束：会员结合媒体评分 ${rel.review.mediaScore} 与用户评分 ${rel.review.userScore.toFixed(1)}，给出最终均分 **${score.toFixed(1)} / 10**。${detail}${score >= 8.2 ? '评论区一片“AOTY 预定”。' : score >= 6.8 ? '口碑稳中有升，Base 评价不算差。' : 'Base 评分偏冷，粉丝正在评论区据理力争。'}`,
      rng, {
        badge: score >= 8.2 ? 'boom' : 'hot', releaseId: rel.id, artistId: rel.artistId, replies: rng.int(80, 240),
        replyPreview: [
          `均分 ${score.toFixed(1)}（${ballots} 份选票），这波 Rate 算公允吗？`,
          top ? `最高《${top.title}》${top.score.toFixed(1)}${low ? `、最低《${low.title}》${low.score.toFixed(1)}` : ''}${fillerN ? '——filler 真的拉分了' : ''}。` : (score >= 8.2 ? '年度专辑预定。' : '高分曲和低分曲差距有点大。'),
        ],
      });
  }

  // 3.6) r62：filler 翻红 → Base 开帖（只对自然翻红，回炉重制走新闻）
  for (const rel of s.releases) {
    if (!rel.launched || rel.editionType || rel.compilation || rel.kind !== 'album' || rel.category === 'dvd') continue;
    const proj = rel.projectId ? findProjectById(s, rel.projectId) : undefined;
    if (!proj) continue;
    for (const t of proj.tracks) {
      if (!t.filler || t.fillerBreakoutAbsWeek == null || t.fillerBreakoutAbsWeek !== absWeek) continue;
      if (!markSeen(c, `fillerbreak:${proj.id}:${t.id}`)) continue;
      const art = findArtistById(s, rel.artistId);
      addThread(s, 'arena', `【Base】《${t.title}》本来只是专辑 filler？发行后翻红，已解锁打单资格！`,
        `${art?.name ?? '歌手'}《${rel.title}》发行后，原本只是量产 filler 的《${t.title}》靠专辑热度、粉丝二创与流媒体意外翻红：评分与抓耳度上调，现在可以正式作为单曲发行。Base 会员：果然好歌藏不住，deep cut 也有春天——快去 receipts 楼更新战绩。`,
        rng, {
          badge: 'boom', releaseId: rel.id, artistId: rel.artistId, replies: rng.int(90, 260),
          replyPreview: ['当初谁说它是凑数曲的？出来道歉。', 'filler 翻红成单曲，这才是专辑 deep cut 的浪漫。'],
        });
    }
  }
  // 3.7) r62：对手盘外招 → Base 讨论帖（由对手系统写入 lastDirtyTrickInfo）
  const dirtyInfo = s.rivals?.lastDirtyTrickInfo;
  if (dirtyInfo && dirtyInfo.absWeek === absWeek && markSeen(c, `dirty:${absWeek}`)) {
    addThread(s, 'arena', `【Base】${dirtyInfo.labelName} 又耍盘外招？《${dirtyInfo.targetTitle}》遭遇「${dirtyInfo.label}」`,
      `${dirtyInfo.labelName} 被曝对《${dirtyInfo.targetTitle}》使用「${dirtyInfo.label}」：${dirtyInfo.summary} Base 会员：榜单竞争靠作品，别靠盘外招；也有人提醒先护住自家公关与口碑。`,
      rng, {
        badge: 'hot', releaseId: dirtyInfo.targetReleaseId, replies: rng.int(70, 220),
        replyPreview: ['又来这套？有本事拿作品说话。', '商业竞争罢了，先把自家 PR 做好再回击。'],
      });
  }

  // 4) 数据标签（每 4 周或首次刷新）
  for (const a of s.artists) {
    const prev = c.nicknames[a.id];
    // 尚无称号的艺人每周检查一次（便于新称号及时出现）；已有称号者每 4 周刷新一次
    if (prev && prev.labels.length > 0 && absWeek - prev.updatedAbsWeek < 4) continue;
    const labels = computeArtistNicknames(s, a);
    const oldLabels = prev?.labels ?? [];
    c.nicknames[a.id] = { labels, updatedAbsWeek: absWeek };
    const added = labels.filter((l) => !oldLabels.includes(l));
    if (added.length > 0 && prev) {
      addThread(s, 'arena', `【Base】${a.name} 的 Receipts 数据标签更新：${added.join('、')}`,
        `随着最新成绩出炉，${a.name} 的 Receipts 数据标签更新为：${labels.join('、') || '暂无'}。${added.includes('亚军常客') ? '多次卡二的数据被会员做成了新标签。' : added.includes('舆论反噬') ? 'Base 论战后的回旋镖真的命中，已被记入 Receipts。' : '会员：数据不会说谎，这标签贴切。'}`,
        rng, {
          badge: 'hot', artistId: a.id, replies: rng.int(35, 120),
          replyPreview: added.includes('亚军常客') ? ['亚军常客，实至名归。', '下次一定夺冠（大概）。'] : [`${added[0]}，数据确实对得上。`, 'Receipts 不会骗人。'],
        });
    }
  }

  // 5) Base日常水帖（较低频率，保持社区活跃）
  if (s.artists.length > 0 && rng.chance(0.18)) {
    const pool = [...s.artists].sort((x, y) => (y.buzz ?? 0) - (x.buzz ?? 0) || y.fans - x.fans);
    const a = pool[Math.min(pool.length - 1, rng.int(0, Math.min(2, pool.length - 1)))];
    const templates = [
      { t: `【Base】理性讨论：${a.name} 算不算被低估的实力派？`, b: `${a.name} 最近话题度 ${Math.round(a.buzz ?? 20)}、粉丝盘 ${fmtInt(a.fans)}。会员分成两派：一派觉得实力被低估，另一派觉得只是命好。你怎么看？`, r: ['先别吹，等下一张作品说话。', '数据摆在这，确实有东西。'] },
      { t: `【Base】如果 ${a.name} 下一张专辑口碑两极分化，Base 会怎么讨论？`, b: `Base 永恒话题：首周高开低走、卡二、流媒高但实销低，每个数据点都能吵出十页。${a.name} 的新作还没发，预测楼已经翻了三页。`, r: ['论坛的预测楼已经准备好了。', '别提前唱衰，先等发了再说。'] },
      { t: `【Base】${a.name} 这周的新闻底下，路人评价居然两极分化`, b: `一边夸 ${a.name} 有作品有态度，一边嫌曝光太多看腻了。话题度与疲劳度只差一线，粉圈和路人永远不在一个频道。`, r: ['路人缘这东西玄学。', '少上点热搜比什么都强。'] },
    ];
    const tpl = rng.pick(templates);
    addThread(s, 'arena', tpl.t, tpl.b, rng, { replies: rng.int(25, 95), replyPreview: tpl.r, artistId: a.id });
  }
  // 6) r61：Best Of / ATRL Grammys 年度盘点——每年第 52 周结算（第 4 季度年尾开放，类似 ATRL Best Of 年度帖）
  if (s.date.week >= 52 && chartsReady) processBestOf(s, c, rng);
  // 6.5) r64：Insider Tea 爆料茶楼 + ATRL Games Album Survivor
  processCommunityWeekR64Hook(s, c, absWeek);
  if (c.predictions.length > 60) c.predictions.length = 60;
}

/** r61：ATRL Best Of / Grammys 年度盘点（内部）：按年度作品评分 + 对手年度基准，评选 AOTY / ROTY / SOTY / Best New Artist 并开年度帖 */
function processBestOf(s: GameState, c: CommunityState, rng: Rng): void {
  const year = s.date.year;
  c.bestOf ??= [];
  if (c.bestOf.some((b) => b.year === year)) return;
  const inYear = (r: Release) => r.launched && r.releaseYear === year && !r.editionType && !r.compilation && r.category !== 'dvd';
  const scoreRelease = (r: Release, mode: 'album' | 'record' | 'song'): number => {
    const media = r.review?.mediaScore ?? 62, user = r.review?.userScore ?? 6.5;
    const peak = r.kind === 'album' ? r.peakAlbum : r.peakSingle;
    const peakBonus = peak === 1 ? 14 : peak != null && peak <= 10 ? 8 : peak != null && peak <= 40 ? 3 : 0;
    const commercial = Math.min(10, Math.log10(Math.max(1, r.totalUnits ?? 0) + 1) * 2.2);
    const streams = r.kind === 'single' ? Math.min(6, Math.log10(Math.max(1, r.totalStreams ?? 0) + 1) * 1.1) : 0;
    if (mode === 'song') return Math.round((media * 0.5 + user * 10 * 0.38 + peakBonus * 0.7 + streams * 0.6) * 10) / 10;
    if (mode === 'record') return Math.round((media * 0.38 + user * 10 * 0.3 + peakBonus + commercial + streams) * 10) / 10;
    return Math.round((media * 0.44 + user * 10 * 0.32 + peakBonus + commercial) * 10) / 10;
  };
  const hash = (str: string) => { let h = 7; for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) % 9973; return h; };
  // 对手年度基准：优先取今年在榜的对手专辑 / 单曲，否则从对手艺人里选一位当年代表
  const rivalBench = (kind: 'album' | 'single', mode: 'album' | 'record' | 'song') => {
    const labels = s.rivals?.labels ?? []; const artists = s.rivals?.artists ?? [];
    const list = kind === 'album' ? (s.rivals?.activeAlbums ?? []) : (s.rivals?.activeSingles ?? []);
    const cands = list.filter((r) => r.releaseYear === year && r.peak != null);
    if (cands.length > 0) {
      const r = cands.slice().sort((a, b) => (a.peak ?? 999) - (b.peak ?? 999) || (b.strength ?? 0) - (a.strength ?? 0))[0];
      const art = artists.find((a) => a.id === r.artistId);
      const lbl = labels.find((l) => l.id === r.labelId);
      // r100.5：对手单曲强度按 RIVAL_SINGLE_STRENGTH_CAL 校准后，年度代表作评分还原到旧口径（封顶 1.6，紫微星不溢出）
      const benchStrength = kind === 'single' ? Math.min(1.6, (r.strength ?? 0) / RIVAL_SINGLE_STRENGTH_CAL) : (r.strength ?? 0);
      const base = 70 + (art ? art.tier * 3.5 : 0) + (r.peak === 1 ? 9 : (r.peak ?? 999) <= 10 ? 5 : 0) + benchStrength * 6;
      return { title: r.title, artist: art?.name ?? '对手歌手', label: lbl?.name ?? '', score: Math.round((mode === 'song' ? base * 0.93 : base) * 10) / 10 };
    }
    const art = artists.slice().sort((a, b) => b.tier - a.tier || b.hits - a.hits || a.debutYear - b.debutYear)[0];
    const score = 66 + (art ? art.tier * 3 : 0) + ((year * 7 + (s.seed % 23)) % 9);
    return { title: art ? `${art.name} 年度${kind === 'album' ? '专辑' : '单曲'}` : '对手年度作品', artist: art?.name ?? '对手歌手', label: '', score: Math.round((mode === 'song' ? score * 0.93 : score) * 10) / 10 };
  };
  const albums = s.releases.filter((r) => r.kind === 'album' && inYear(r)).sort((a, b) => scoreRelease(b, 'album') - scoreRelease(a, 'album') || (b.totalUnits ?? 0) - (a.totalUnits ?? 0));
  const singles = s.releases.filter((r) => r.kind === 'single' && inYear(r));
  const recSingle = singles.slice().sort((a, b) => scoreRelease(b, 'record') - scoreRelease(a, 'record') || (b.totalUnits ?? 0) - (a.totalUnits ?? 0))[0];
  const songSingle = singles.slice().sort((a, b) => scoreRelease(b, 'song') - scoreRelease(a, 'song') || (b.review?.mediaScore ?? 0) - (a.review?.mediaScore ?? 0))[0];
  const firstYearOf = (artistId: string): number | null => {
    const rs = s.releases.filter((r) => r.artistId === artistId && r.launched && !r.editionType && r.category !== 'dvd');
    if (!rs.length) return null;
    return Math.min(...rs.map((r) => r.releaseYear));
  };
  const newArtists = s.artists.filter((a) => firstYearOf(a.id) === year);
  const newbie = newArtists.slice().sort((a, b) => (b.fame + Math.log10(1 + b.fans) * 8 + (b.buzz ?? 0) * 0.2) - (a.fame + Math.log10(1 + a.fans) * 8 + (a.buzz ?? 0) * 0.2))[0];
  const picks: import('./types').CommunityBestOfPick[] = [];
  const push = (category: string, player: { title: string; artist: string; releaseId?: string; score: number; note: string } | null, rival: { title: string; artist: string; score: number; label?: string }, rivalExtra = '') => {
    const playerWins = !!player && player.score >= rival.score;
    if (playerWins && player) {
      picks.push({ category, title: player.title, artist: player.artist, releaseId: player.releaseId, isPlayer: true, score: player.score, note: `${player.note}；以 ${player.score.toFixed(1)} 对 ${rival.score.toFixed(1)} 压过对手年度代表《${rival.title}》` });
    } else {
      picks.push({ category, title: rival.title, artist: rival.artist, isPlayer: false, score: rival.score, note: `对手厂牌${rival.label ? ` ${rival.label}` : ''}年度代表${rivalExtra}，综合分 ${rival.score.toFixed(1)}${player ? `，高于你的提名《${player.title}》（${player.score.toFixed(1)}）` : '；你的厂牌今年没有该类别提名'}` });
    }
  };
  const rAlbum = rivalBench('album', 'album');
  push('Album of the Year', albums[0] ? { title: albums[0].title, artist: findArtistById(s, albums[0].artistId)?.name ?? '—', releaseId: albums[0].id, score: scoreRelease(albums[0], 'album'), note: `媒体 ${albums[0].review?.mediaScore ?? '—'} / 用户 ${albums[0].review?.userScore?.toFixed(1) ?? '—'}，专辑榜最高 #${albums[0].peakAlbum ?? '—'}` } : null, rAlbum);
  const rRecord = rivalBench('single', 'record');
  push('Record of the Year', recSingle ? { title: recSingle.title, artist: findArtistById(s, recSingle.artistId)?.name ?? '—', releaseId: recSingle.id, score: scoreRelease(recSingle, 'record'), note: `单曲榜最高 #${recSingle.peakSingle ?? '—'}，综合销量 ${fmtInt(recSingle.totalUnits ?? 0)}，流媒 ${fmtInt(recSingle.totalStreams ?? 0)}` } : null, rRecord);
  const rSong = rivalBench('single', 'song');
  push('Song of the Year', songSingle ? { title: songSingle.title, artist: findArtistById(s, songSingle.artistId)?.name ?? '—', releaseId: songSingle.id, score: scoreRelease(songSingle, 'song'), note: `媒体 ${songSingle.review?.mediaScore ?? '—'} / 用户 ${songSingle.review?.userScore?.toFixed(1) ?? '—'}，创作口碑突出` } : null, rSong);
  // Best New Artist：对手新人是今年出道 / 首作发行的对手艺人
  const rivalNewbie = (s.rivals?.artists ?? []).filter((a) => a.debutYear === year).sort((a, b) => b.tier - a.tier || b.hits - a.hits)[0] ?? (s.rivals?.artists ?? []).slice().sort((a, b) => b.tier - a.tier || b.hits - a.hits)[0];
  const rivalNewScore = rivalNewbie ? Math.round((58 + rivalNewbie.tier * 5 + Math.min(12, rivalNewbie.hits * 0.6) + ((hash(rivalNewbie.id + year) % 9))) * 10) / 10 : 62;
  push('Best New Artist', newbie ? { title: newbie.name, artist: newbie.name, score: Math.round((55 + newbie.fame * 0.25 + Math.log10(1 + newbie.fans) * 1.8 + (newbie.buzz ?? 0) * 0.1 + (hash(newbie.id + year) % 8)) * 10) / 10, note: `今年首度发片的旗下新人 · 知名度 ${Math.round(newbie.fame)} / 粉丝 ${fmtInt(newbie.fans)}` } : null,
    { title: rivalNewbie?.name ?? '对手年度新人', artist: rivalNewbie?.name ?? '对手歌手', score: rivalNewScore }, '新人');
  const playerWins = picks.filter((p) => p.isPlayer).length;
  const entry: import('./types').CommunityBestOf = { year, picks, playerWins };
  c.bestOf.push(entry);
  if (c.bestOf.length > 12) c.bestOf.shift();
  const winner = (cat: string) => picks.find((p) => p.category === cat);
  const aoty = winner('Album of the Year'), roty = winner('Record of the Year'), soty = winner('Song of the Year'), bna = winner('Best New Artist');
  const fmtPick = (w?: import('./types').CommunityBestOfPick) => w ? `${w.isPlayer ? '【你的厂牌】' : ''}《${w.title}》— ${w.artist}（${w.score.toFixed(1)}）` : '—';
  const winRelease = picks.find((p) => p.isPlayer && p.releaseId);
  addThread(s, 'arena', `【Best Of ${year}】ATRL 年度盘点：AOTY ${aoty ? `《${aoty.title}》` : '—'} · ROTY ${roty ? `《${roty.title}》` : '—'}`,
    `ATRL Best Of ${year} 年度帖开放：会员一人一楼盘点今年的专辑、单曲、新人，持续到次年 1 月。社区票选结果——\n· Album of the Year：${fmtPick(aoty)}｜${aoty?.note ?? ''}\n· Record of the Year：${fmtPick(roty)}｜${roty?.note ?? ''}\n· Song of the Year：${fmtPick(soty)}｜${soty?.note ?? ''}\n· Best New Artist：${bna ? `${bna.isPlayer ? '【你的厂牌】' : ''}${bna.title}（${bna.score.toFixed(1)}）` : '—'}｜${bna?.note ?? ''}\n对手厂牌年度基准：AOTY《${rAlbum.title}》${rAlbum.score.toFixed(1)} · ROTY《${rRecord.title}》${rRecord.score.toFixed(1)} · SOTY《${rSong.title}》${rSong.score.toFixed(1)}。\n${playerWins > 0 ? `你的厂牌今年拿下 ${playerWins} 项年度大奖，Receipts 又添一笔。` : '今年颗粒无收——明年带上更强的作品和 receipts 再来。'}`,
    rng, {
      badge: playerWins > 0 ? 'boom' : 'hot', releaseId: winRelease?.releaseId,
      replies: rng.int(180, 420),
      replyPreview: playerWins > 0 ? ['今年的 Best Of 终于有我们了！', 'AOTY 实至名归。'] : ['今年又是陪跑的一年……', '明年再来，先把 receipt 攒够。'],
    });
}

function certLabelShort(lv: number): string {
  if (lv <= 0) return '';
  if (lv === 1) return '金唱片';
  const plats = lv - 1;
  if (plats >= 10) { const dia = Math.floor(plats / 10); return dia === 1 ? '钻石唱片' : `${dia}× 钻石唱片`; }
  return plats === 1 ? '白金唱片' : `${plats}× 白金唱片`;
}

/* ============================== 粉丝运营（玩家操作：公关维护 / 粉丝应援冲榜 / Base 论战） ============================== */

export interface CommunityActionResult { ok: boolean; error?: string; message?: string; exposed?: boolean }

/** 公关维护：6 周内丑闻/翻车事件造成的负面口碑损伤 -35%，并小幅提升粉圈口碑与话题 */
export function antiBlackCost(s: GameState, artist: Artist): number {
  return Math.round((5000 + clamp(artist.fame, 0, 100) * 80) * dollarScale(s.date.year));
}

export function antiBlackStatus(s: GameState, artistId: string): { ok: boolean; error?: string; cost: number; activeLeft: number; cooldownLeft: number } {
  const c = ensureCommunity(s);
  const artist = findArtistById(s, artistId);
  if (!artist || !s.artists.some((a) => a.id === artistId)) return { ok: false, error: '需要艺人在队', cost: 0, activeLeft: 0, cooldownLeft: 0 };
  const abs = s.date.absWeek;
  const cost = antiBlackCost(s, artist);
  const activeLeft = Math.max(0, (c.antiBlackUntil[artistId] ?? 0) - abs);
  const last = artist.cooldowns?.['antiBlack'];
  const cooldownLeft = last == null ? 0 : Math.max(0, 4 - (abs - last));
  if (activeLeft > 0) return { ok: false, error: `公关维护仍在进行（剩余 ${activeLeft} 周）`, cost, activeLeft, cooldownLeft };
  if (cooldownLeft > 0) return { ok: false, error: `刚组织过一轮，${cooldownLeft} 周后再来`, cost, activeLeft, cooldownLeft };
  if (s.label.cash < cost) return { ok: false, error: `现金不足：需要 $${fmtInt(cost)}`, cost, activeLeft, cooldownLeft };
  return { ok: true, cost, activeLeft, cooldownLeft };
}

export function antiBlackAction(d: GameState, artistId: string): CommunityActionResult {
  const c = ensureCommunity(d);
  const st = antiBlackStatus(d, artistId);
  if (!st.ok) return { ok: false, error: st.error };
  const artist = findArtistById(d, artistId)!;
  d.label.cash -= st.cost; d.label.totalCosts += st.cost;
  const abs = d.date.absWeek;
  c.antiBlackUntil[artistId] = abs + 6;
  artist.cooldowns['antiBlack'] = abs;
  artist.fandomRep = clamp((artist.fandomRep ?? 55) + 1.2, 0, 100);
  artist.publicRep = clamp((artist.publicRep ?? 55) + 0.3, 0, 100);
  artist.buzz = clamp((artist.buzz ?? 25) + 5, 0, 100);
  news(d, `🛡️ ${artist.name} 启动公关维护（反黑与澄清）`, 'info',
    `公司出资 $${fmtInt(st.cost)} 支持公关与粉丝澄清小组：未来 6 周内丑闻/翻车事件造成的负面口碑损伤 -35%，粉圈口碑 +1.2、话题 +5。`, 'player', '🛡️');
  const rng = stateRng(d);
  addThread(d, 'arena', `【Base】${artist.name} 启动公关维护：澄清与反黑控评同步进行`,
    `${artist.name} 的公关与粉丝澄清小组上线，未来 6 周将集中回应黑帖、发布澄清与控评。会员：有效归有效，但控过头也会反噬路人缘。`,
    rng, { badge: 'new', artistId, replies: rng.int(20, 80), replyPreview: ['澄清组辛苦了。', '控评适度，别把路人缘也控没了。'] });
  return { ok: true, message: `公关维护已上线：6 周内负面口碑损伤 -35%（花费 $${fmtInt(st.cost)}）。` };
}

/** 丑闻/负面口碑事件是否处于公关维护保护期 */
export function isAntiBlackActive(s: GameState, artistId?: string): boolean {
  if (!artistId || !s.community?.antiBlackUntil) return false;
  return (s.community.antiBlackUntil[artistId] ?? 0) > s.date.absWeek;
}

/** 粉丝应援冲榜：后援会集资 + 公司配资，短期冲销量/流媒/热度；重复使用或粉圈口碑差时可能被扒账目 */
export function fanPushStatus(s: GameState, releaseId: string): { ok: boolean; error?: string; cost: number; uses: number; maxUses: number; exposeChance: number; release?: Release; artist?: Artist } {
  const c = ensureCommunity(s);
  const rel = s.releases.find((r) => r.id === releaseId);
  if (!rel) return { ok: false, error: '找不到作品', cost: 0, uses: 0, maxUses: 3, exposeChance: 0 };
  const artist = findArtistById(s, rel.artistId);
  const uses = c.fanPushUses[releaseId] ?? 0;
  const exposeChance = Math.round(clamp(0.10 + 0.16 * uses + ((artist?.fandomRep ?? 55) < 50 ? 0.08 : 0) - ((artist?.fandomRep ?? 55) > 75 ? 0.04 : 0) + (rel.weeksSinceRelease <= 1 ? 0.04 : 0), 0.04, 0.55) * 100);
  const cost = Math.round((6000 + clamp(artist?.fame ?? 30, 0, 100) * 60 + uses * 2500) * dollarScale(s.date.year));
  const base = { cost, uses, maxUses: 3, exposeChance, release: rel, artist };
  if (!artist || !s.artists.some((a) => a.id === artist.id)) return { ok: false, error: '需要艺人在队', ...base };
  if (!rel.launched) return { ok: false, error: '作品尚未正式发行，应援冲榜无从谈起', ...base };
  if (rel.soldCatalog) return { ok: false, error: '曲库已出售，无法再应援冲榜', ...base };
  if (rel.category === 'dvd') return { ok: false, error: '影像作品不适合粉丝应援冲榜', ...base };
  if (s.date.absWeek - rel.releaseAbsWeek > 16) return { ok: false, error: '发行超过 16 周，应援冲榜边际效应太低（建议把预算留给下一张作品）', ...base };
  if (uses >= 3) return { ok: false, error: '这张作品已经打满 3 轮应援，继续冲榜只会适得其反', ...base };
  if (s.label.cash < cost) return { ok: false, error: `现金不足：需要 $${fmtInt(cost)}`, ...base };
  return { ok: true, ...base };
}

export function fanPushAction(d: GameState, releaseId: string): CommunityActionResult {
  const c = ensureCommunity(d);
  const st = fanPushStatus(d, releaseId);
  if (!st.ok || !st.release || !st.artist) return { ok: false, error: st.error };
  const rel = st.release, artist = st.artist;
  d.label.cash -= st.cost; d.label.totalCosts += st.cost;
  c.fanPushUses[releaseId] = st.uses + 1;
  const rng = stateRng(d);
  const exposed = rng.chance(st.exposeChance / 100);
  if (exposed) {
    artist.publicRep = clamp((artist.publicRep ?? 55) - 2.5, 0, 100);
    artist.fandomRep = clamp((artist.fandomRep ?? 55) - 1.2, 0, 100);
    artist.buzz = clamp((artist.buzz ?? 25) + 14, 0, 100);
    rel.heat = clamp(rel.heat + 4, 0, 100);
    news(d, `🚨 ${artist.name} 粉丝应援集资被扒`, 'bad',
      `后援会为《${rel.title}》发起的集资应援被网友扒出账目与刷量记录，$${fmtInt(st.cost)} 的“冲榜套餐”引发争议：公众口碑 -2.5、粉圈口碑 -1.2、话题 +14，热度只蹭到一点黑红。`, 'player', '🚨');
    addThread(d, 'arena', `【Base】${artist.name} 后援会应援集资账目被扒，Base 掀起应援集资争议`,
      `《${rel.title}》后援会被曝集资冲榜、账目不清，公司还出了“配资”。会员提醒：应援冲榜有风险，集资需谨慎，这下路人缘和粉圈口碑一起跌。`,
      rng, { badge: 'boom', releaseId, artistId: artist.id, replies: rng.int(180, 420), replyPreview: ['早说了应援冲榜容易被扒。', `${artist.name} 团队不出来说明一下账目吗？`] });
    return { ok: true, exposed: true, message: `应援集资被扒：花费照付，公众口碑 -2.5、粉圈口碑 -1.2、话题 +14（第 ${c.fanPushUses[releaseId]}/3 轮）。` };
  }
  applySalesBoost(rel, { weeks: 2, mult: 1.16, label: '粉丝应援冲榜' });
  applyStreamBoost(rel, { weeks: 2, mult: 1.10, heatBoost: 1.0, label: '粉丝应援冲榜' });
  rel.heat = clamp(rel.heat + 8, 0, 100);
  rel.radioMomentum = clamp(rel.radioMomentum + 0.02, 0, 1.25);
  artist.fandomRep = clamp((artist.fandomRep ?? 55) + 0.6, 0, 100);
  artist.buzz = clamp((artist.buzz ?? 25) + 4, 0, 100);
  news(d, `📣 ${artist.name} 粉丝应援会为《${rel.title}》发起冲榜`, 'good',
    `后援会集资 + 公司配资共 $${fmtInt(st.cost)}：未来 2 周销量 ×1.16、流媒体 ×1.10，热度 +8、粉圈口碑 +0.6。Base 会员：这波应援冲榜暂时没翻车。`, 'player', '📣');
  addThread(d, 'arena', `【Base】${artist.name} 粉丝应援会发起冲榜，这次连路人都被安利到了？`,
    `《${rel.title}》后援会晒出应援战报：$${fmtInt(st.cost)} 集资配资、销量与流媒两周加成。Base 会员：只要账目干净、别刷得太离谱，倒也算愿打愿挨。`,
    rng, { badge: 'hot', releaseId, artistId: artist.id, replies: rng.int(35, 140), replyPreview: ['应援战报做得比公司财报还细。', '别被扒就行。'] });
  return { ok: true, message: `粉丝应援冲榜生效：未来 2 周《${rel.title}》销量 ×1.16、流媒体 ×1.10，热度 +8（花费 $${fmtInt(st.cost)}，第 ${c.fanPushUses[releaseId]}/3 轮）。` };
}

/** Base 论战（粉丝对线）：找最新榜单上排在自己前面的对手“对线”，短期涨热度/销量但扣口碑，并埋下回旋镖 */
export function fanWarTargetFor(s: GameState, releaseId: string): { ok: boolean; error?: string; release?: Release; artist?: Artist; target?: { title: string; artist: string; pos: number; labelName: string }; cost: number; used: boolean } {
  const c = ensureCommunity(s);
  const rel = s.releases.find((r) => r.id === releaseId);
  const cost = Math.round(3500 * dollarScale(s.date.year));
  if (!rel) return { ok: false, error: '找不到作品', cost, used: false };
  const artist = findArtistById(s, rel.artistId);
  if (!artist || !s.artists.some((a) => a.id === artist.id)) return { ok: false, error: '需要艺人在队', cost, used: false };
  if (!rel.launched) return { ok: false, error: '作品尚未正式发行', cost, used: false };
  if (rel.soldCatalog) return { ok: false, error: '曲库已出售', cost, used: false };
  if (rel.category === 'dvd') return { ok: false, error: '影像作品不参与单曲/专辑榜对线', cost, used: false };
  // 注意 absWeek 可能为 0：不能用 !!c.fanWarUses[id] 判断（0 是合法周次，会被当成未对线）
  const used = c.fanWarUses[rel.id] != null;
  if (used) return { ok: false, error: '这张作品已经发起过一次 Base 论战，再开帖只会反噬', cost, used: true, release: rel, artist };
  const rows = rel.kind === 'single' ? s.charts.lastSingles : s.charts.lastAlbums;
  const row = rows.find((r) => r.isPlayer && (r.releaseId === rel.id || r.id === rel.id));
  const pos = row?.pos ?? (rel.kind === 'single' ? rel.lastSinglePos : rel.lastAlbumPos);
  if (pos == null) return { ok: false, error: '最新榜单上没有这张作品，无法发起 Base 论战', cost, used: false, release: rel, artist };
  if (pos === 1) return { ok: false, error: '已经第一了，高处不胜寒，没有更靠前的对手可以论战', cost, used: false, release: rel, artist };
  if (pos > 20) return { ok: false, error: `排在第 ${pos} 名，20 名开外暂不建议发起 Base 论战（先打回前 20）`, cost, used: false, release: rel, artist };
  const above = rows.filter((r) => !r.isPlayer && r.pos < pos).sort((a, b) => b.pos - a.pos)[0];
  if (!above) return { ok: false, error: '前面没有对手作品，无法发起 Base 论战', cost, used: false, release: rel, artist };
  return {
    ok: true, release: rel, artist, cost, used: false,
    target: { title: above.title, artist: above.artist, pos: above.pos, labelName: above.labelName },
  };
}

export function fanWarAction(d: GameState, artistId: string, releaseId: string): CommunityActionResult {
  const c = ensureCommunity(d);
  const st = fanWarTargetFor(d, releaseId);
  if (!st.ok || !st.release || !st.artist || !st.target) return { ok: false, error: st.error };
  const rel = st.release, artist = st.artist, target = st.target;
  if (artist.id !== artistId) return { ok: false, error: '艺人与作品不匹配' };
  if (d.label.cash < st.cost) return { ok: false, error: `现金不足：需要 $${fmtInt(st.cost)}` };
  d.label.cash -= st.cost; d.label.totalCosts += st.cost;
  const abs = d.date.absWeek;
  c.fanWarUses[releaseId] = abs;
  rel.heat = clamp(rel.heat + 10, 0, 100);
  applySalesBoost(rel, { weeks: 1, mult: 1.08, label: 'Base 论战热度' });
  artist.buzz = clamp((artist.buzz ?? 25) + 12, 0, 100);
  artist.publicRep = clamp((artist.publicRep ?? 55) - 1.2, 0, 100);
  artist.fandomRep = clamp((artist.fandomRep ?? 55) - 0.3, 0, 100);
  const b: import('./types').Boomerang = {
    id: `bm${d.seq++}`, createdAtAbsWeek: abs, expiresAbsWeek: abs + 26, artistId, sourceReleaseId: releaseId, sourceTitle: rel.title,
    kind: rel.kind, targetTitle: target.title, targetArtist: target.artist, targetPeak: target.pos, targetPos: target.pos, status: 'watching',
  };
  c.boomerangs.push(b);
  if (c.boomerangs.length > 40) c.boomerangs = c.boomerangs.slice(-40);
  news(d, `🔥 ${artist.name} 粉丝在 Base 开帖对线《${target.title}》`, 'drama',
    `营销号联动 + 大粉带头，${artist.name} 粉丝在 Base 开帖用实绩对线排在前面的《${target.title}》（${target.artist}，最高 #${target.pos}）：《${rel.title}》热度 +10、本周销量 ×1.08、话题 +12；但公众口碑 -1.2、粉圈口碑 -0.3。若 26 周内自家同类型新作最高名次不如 #${target.pos}，将触发「反噬（回旋镖）」。`,
    'player', '🔥');
  const rng = stateRng(d);
  addThread(d, 'arena', `【Base】${artist.name} 粉丝开帖对线《${target.title}》：论战楼已盖起`,
    `${artist.name} 粉丝在 Base 开帖，用实绩对线排在《${rel.title}》前面的《${target.title}》（最高 #${target.pos}）。会员提醒：论战一时爽，反噬（回旋镖）已在路上——下一张同类型作品要是没打过 #${target.pos}，今天的话都会原样弹回来。`,
    rng, {
      badge: 'hot', releaseId, artistId, replies: rng.int(120, 360),
      replyPreview: ['先别开帖太早，回旋镖已经在路上了。', `下一张也压过《${target.title}》再庆祝吧。`],
    });
  return { ok: true, message: `Base 论战已开帖对线《${target.title}》（#${target.pos}）：热度 +10、本周销量 ×1.08、话题 +12；公众口碑 -1.2。26 周内自家同类型新作若打不过 #${target.pos} 将触发反噬（花费 $${fmtInt(st.cost)}）。` };
}

/** r60：Your Top Ten / ATRL Official Chart 风格的每周会员榜：按本周单曲榜名次、热度、电台与流媒综合汇总前 5（纯展示，不改数值）。 */
export function weeklyYTT(s: GameState): { releaseId: string; title: string; artistName: string; pos: number | null; points: number; votes: number }[] {
  return s.releases
    .filter((r) => r.launched && !r.soldCatalog && !r.editionType && r.kind === 'single' && r.category !== 'dvd' && s.date.absWeek - r.releaseAbsWeek >= 0 && s.date.absWeek - r.releaseAbsWeek <= 26)
    .map((r) => {
      const artist = findArtistById(s, r.artistId);
      const pos = r.lastSinglePos;
      const posScore = pos == null ? 0 : Math.max(0, 101 - pos) / 100;
      const score = posScore * 55 + clamp(r.heat, 0, 100) * 0.35 + clamp(r.metrics?.airplay ?? 0, 0, 80) * 0.15 + clamp(Math.log10(1 + (r.metrics?.streamsTotal ?? 0)) / 7, 0, 1) * 8;
      return { releaseId: r.id, title: r.title, artistName: artist?.name ?? '—', pos, points: Math.round(score * 10) / 10, votes: Math.round(score * 17 + 42) };
    })
    .sort((a, b) => b.points - a.points || b.votes - a.votes)
    .slice(0, 5);
}

/* ============================== r64：Insider Tea / Album Survivor 玩家动作 ============================== */

/** 回应 Insider Tea 爆料：confirm=官宣确认 / tease=暧昧遛粉 / deny=辟谣 / ignore=冷处理 */
export function teaAction(d: GameState, teaId: string, action: 'confirm' | 'tease' | 'deny' | 'ignore'): CommunityActionResult {
  const c = ensureCommunity(d);
  const tea = (c.tea ?? []).find((t) => t.id === teaId && t.status === 'open');
  if (!tea) return { ok: false, error: '这条爆料已经处理或不存在' };
  const proj = findProjectById(d, tea.projectId);
  const artist = findArtistById(d, tea.artistId);
  let msg = '';
  if (action === 'confirm') {
    tea.status = 'confirmed';
    if (proj) proj.preHype = clamp((proj.preHype ?? 0) + 8, 0, 32);
    if (artist) artist.buzz = clamp((artist.buzz ?? 25) + 5, 0, 100);
    tea.outcome = '官方确认 / 暗示爆料属实';
    msg = `已官宣确认：企划预热 +8、话题 +5。若承诺期内未发行，会被 Base 群嘲“遛粉 / 小丑”，公众口碑与粉圈口碑下滑。`;
  } else if (action === 'tease') {
    tea.status = 'teased';
    if (proj) proj.preHype = clamp((proj.preHype ?? 0) + 4, 0, 32);
    if (artist) artist.buzz = clamp((artist.buzz ?? 25) + 6, 0, 100);
    tea.outcome = '官方暧昧遛粉，不置可否';
    msg = `暧昧遛粉：企划预热 +4、话题 +6。粉丝会盯着你的承诺期——到期不发同样会反噬。`;
  } else if (action === 'deny') {
    tea.status = 'denied';
    if (proj) proj.preHype = clamp((proj.preHype ?? 0) - 1, 0, 32);
    if (artist) { artist.publicRep = clamp((artist.publicRep ?? 55) + 0.3, 0, 100); artist.fandomRep = clamp((artist.fandomRep ?? 55) + 0.3, 0, 100); }
    tea.outcome = '官方否认爆料';
    msg = `已辟谣否认：企划预热 -1、公众/粉圈口碑 +0.3。若之后在承诺期内仍发行，会被会员调侃“打脸但真香”（话题 +5、粉圈口碑 +0.4）。`;
  } else {
    tea.status = 'ignored';
    if (artist) artist.buzz = clamp((artist.buzz ?? 25) + 1, 0, 100);
    tea.outcome = '冷处理，不回应';
    msg = `冷处理：话题 +1，爆料自然发酵但不作承诺；到期无后续。`;
  }
  tea.handledAbsWeek = d.date.absWeek;
  return { ok: true, message: msg };
}

/** 为正在进行的 Album Survivor 救歌：花小钱让本轮最低分曲目免于淘汰（每轮一次） */
export function survivorSaveAction(d: GameState, releaseId: string): CommunityActionResult {
  const c = ensureCommunity(d);
  const surv = c.survivors?.[releaseId];
  if (!surv || surv.finishedAbsWeek != null) return { ok: false, error: '该专辑没有进行中的 Survivor' };
  if (surv.savedRound === surv.round) return { ok: false, error: '本轮已经粉丝救歌过了，每轮只能救一次' };
  const cost = Math.round(6000 * dollarScale(d.date.year));
  if (d.label.cash < cost) return { ok: false, error: `现金不足：粉丝救歌需要 $${cost.toLocaleString()}` };
  d.label.cash -= cost; d.label.totalCosts += cost;
  const artist = findArtistById(d, surv.artistId);
  if (artist) artist.fandomRep = clamp((artist.fandomRep ?? 55) + 0.3, 0, 100);
  surv.savedRound = surv.round;
  const frng = makeRng((((d.seed ^ 0x9e3779b1) ^ Math.imul(d.date.absWeek + 3, 2654435761) ^ Math.imul(d.seq + 7, 40503)) >>> 0) || 1);
  addThread(d, 'arena', `【Games】粉丝救歌！《${surv.albumTitle}》Survivor 第 ${surv.round} 轮`, `粉丝站集资 $${cost.toLocaleString()} 为本轮垫底曲目拉票保歌：这一轮得票最低的曲目会被救下，改淘汰次低曲。会员：官方下场了？`, frng, { badge: 'new', releaseId, artistId: surv.artistId, replies: frng.int(25, 80), replyPreview: ['官方救歌，这轮稳了。', '钞能力也是实力。'] });
  return { ok: true, message: `粉丝救歌成功（花费 $${cost.toLocaleString()}）：本轮得票最低的曲目将被保住，粉圈口碑 +0.3。` };
}

export interface SurvivorSummary {
  releaseId: string; artistName: string; albumTitle: string; round: number; alive: string[]; eliminated: { trackId: string; title: string; round: number }[];
  winnerTrackId?: string; winnerTitle?: string; finishedAbsWeek?: number; savedRound?: number; lastRoundAbsWeek: number; log: string[];
}

/** UI：当前可展示的 Survivor（按最近活动排序） */
export function activeSurvivors(s: GameState): SurvivorSummary[] {
  const c = ensureCommunity(s);
  return Object.values(c.survivors ?? {}).sort((a, b) => (b.finishedAbsWeek ?? b.lastRoundAbsWeek) - (a.finishedAbsWeek ?? a.lastRoundAbsWeek)).slice(0, 6).map((v) => ({
    releaseId: v.releaseId, artistName: v.artistName, albumTitle: v.albumTitle, round: v.round, alive: v.alive, eliminated: v.eliminated,
    winnerTrackId: v.winnerTrackId, winnerTitle: v.winnerTitle, finishedAbsWeek: v.finishedAbsWeek, savedRound: v.savedRound, lastRoundAbsWeek: v.lastRoundAbsWeek, log: v.log,
  }));
}

/* ============================== r61：ATRL 深度版 UI 数据（周榜讨论楼 / Official Chart / Fan Bases） ============================== */

export interface BillboardWeekTop { weekLabel: string; settled: boolean; singles: ChartRow[]; albums: ChartRow[]; }
/** 本周 Billboard 周榜楼数据：Hot 100 与 Billboard 200 的前 10（玩家作品会被 UI 高亮） */
export function weeklyBillboardTop(s: GameState): BillboardWeekTop {
  const settled = s.charts.lastWeekAbs === s.date.absWeek && ((s.charts.lastSingles ?? []).length > 0 || (s.charts.lastAlbums ?? []).length > 0);
  const weekLabel = settled ? `${s.date.year} 年第 ${s.date.week} 周` : '等待本周榜单结算';
  return { weekLabel, settled, singles: (s.charts.lastSingles ?? []).slice(0, 10), albums: (s.charts.lastAlbums ?? []).slice(0, 10) };
}

export interface OfficialChartEntry { rank: number; billboardPos: number; title: string; artist: string; isPlayer: boolean; releaseId?: string; votes: number; points: number; }
/** ATRL Official Chart（ChartFM 风格）Top 10：以本周 Hot 100 前 20 为候选池，叠加会员票数后按社区积分排名（可能与 Billboard 名次不同） */
export function weeklyOfficialChart(s: GameState): OfficialChartEntry[] {
  const rows = (s.charts.lastSingles ?? []).slice(0, 20);
  if (!rows.length) return [];
  const mapped = rows.map((r) => {
    let h = 7;
    for (let i = 0; i < r.title.length; i++) h = (h * 31 + r.title.charCodeAt(i)) % 9973;
    const votes = Math.round(180 + (h % 320) + (r.isPlayer ? 70 : 0) + (r.weeks <= 2 ? 40 : 0));
    const points = Math.round(((21 - r.pos) * 3.2 + Math.log10(1 + Math.max(0, r.points) * 150) * 3.2 + votes * 0.11 + (r.isPlayer ? 3 : 0)) * 10) / 10;
    return { billboardPos: r.pos, title: r.title, artist: r.artist, isPlayer: r.isPlayer, releaseId: r.releaseId, votes, points };
  });
  mapped.sort((a, b) => b.points - a.points || a.billboardPos - b.billboardPos);
  return mapped.slice(0, 10).map((x, i) => ({ ...x, rank: i + 1 }));
}

export interface ArtistFanBase { artistId: string; name: string; replies: number; views: number; pages: number; active: boolean; topics: string[]; }
/** Base 粉丝楼（Fan Base）：每位艺人一个，标题只写艺人名（ATRL Base 版规），回复 / 浏览按粉丝盘与话题度估算 */
export function artistFanBases(s: GameState): ArtistFanBase[] {
  return s.artists.map((a) => {
    const rels = s.releases.filter((r) => r.artistId === a.id && r.launched && !r.editionType && r.category !== 'dvd').sort((x, y) => y.releaseAbsWeek - x.releaseAbsWeek);
    const latest = rels[0];
    const fanIdx = Math.max(0, Math.log10(1000 + Math.max(0, a.fans)) - 3);
    const replies = Math.round(clamp(220 + fanIdx * 900 + (a.fame ?? 40) * 35 + (a.buzz ?? 20) * 18 + rels.length * 25, 60, 30000));
    const views = Math.round(replies * (34 + (a.fame ?? 40) * 0.25));
    const topics: string[] = [];
    topics.push(latest ? (latest.kind === 'album' ? `新专《${latest.title}》追踪` : `单曲《${latest.title}》追踪`) : '等待新作');
    if (latest && (latest.peakSingle === 1 || latest.peakAlbum === 1)) topics.push('👑 冠军周数实录');
    if (latest && latest.peakSingle != null && latest.peakSingle <= 10) topics.push(`《${latest.title}》#${latest.peakSingle} 在榜楼`);
    if ((a.buzz ?? 0) >= 45) topics.push('热搜与通告汇总');
    if (topics.length < 3) topics.push('日常安利 / 数据打卡');
    return {
      artistId: a.id, name: a.name, replies, views, pages: Math.max(1, Math.ceil(replies / 25)),
      active: (latest ? s.date.absWeek - latest.releaseAbsWeek <= 52 : false) || (a.buzz ?? 0) >= 40,
      topics: topics.slice(0, 3),
    };
  }).sort((x, y) => y.replies - x.replies).slice(0, 6);
}

/* 供 UI 查询：Base 论战列表中可用的作品（已上线、在榜前 20 且尚未对线） */
export interface FanWarCandidate {
  release: Release; artist: Artist; target: { title: string; artist: string; pos: number; labelName: string }; cost: number;
}
export function fanWarCandidates(s: GameState): FanWarCandidate[] {
  const out: FanWarCandidate[] = [];
  for (const rel of s.releases) {
    if (!rel.launched || rel.editionType) continue;
    const st = fanWarTargetFor(s, rel.id);
    if (st.ok && st.release && st.artist && st.target) out.push({ release: st.release, artist: st.artist, target: st.target, cost: st.cost });
  }
  return out.sort((a, b) => b.release.releaseAbsWeek - a.release.releaseAbsWeek).slice(0, 6);
}

/** 综合追踪贴摘要（UI 用）：取最近活跃作品 */
export function activeTrackerReleases(s: GameState): Release[] {
  return s.releases
    .filter((r) => r.launched && !r.editionType && !r.soldCatalog && (s.date.absWeek - r.releaseAbsWeek <= 26 || r.lastSinglePos != null || r.lastAlbumPos != null))
    .sort((a, b) => b.releaseAbsWeek - a.releaseAbsWeek)
    .slice(0, 4);
}

void ({} as RivalRelease | ChartRow | CommunityState | CommunityThread | Rng | undefined);
