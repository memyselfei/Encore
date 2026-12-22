/* r59：乐迷社区（公告牌数据吧 + 乱斗吃瓜吧）
 * 灵感来自国内欧美乐迷贴吧生态（Billboard 吧的追踪贴/预测贴/数据科普/认证纪录；乱斗吧的粉圈玩梗/拉踩/回旋镖/吃瓜），
 * 所有社区、帖子、吧友与称号均为游戏内虚构内容，不映射现实人物，也不使用现实黑称或人身攻击。
 * 系统：首周预测贴与开奖、榜单里程碑追踪贴、吧友称号（数据梗）、回旋镖、粉圈运营（反黑控评 / 粉丝打投 / 粉丝出征）。 */
import type { Artist, ChartRow, CommunityBoard, CommunityPrediction, CommunityState, CommunityThread, GameState, PredictionGrade, Release, RivalRelease } from './types';
import { clamp, type Rng, stateRng } from './rng';
import { dollarScale } from './eras';
import { applySalesBoost, applyStreamBoost, campaignEffects, findArtistById, findProjectById, news } from './releases';

const KIND_CN = { single: '单曲', album: '专辑' } as const;
const fmtInt = (n: number) => Math.round(Number.isFinite(n) ? n : 0).toLocaleString('en-US');

const AUTHORS = [
  '数据搬运工', '榜吧老哥', 'B榜观察员', '刘梅统计员', '吃瓜第一线', '路人甲', '吧友_0713', '实销党', '流媒党',
  '回旋镖收藏家', '乐评搬运工', '熬夜等榜人', '冷静分析帝', '卡二受害者', '贴吧包打听', '潜水签到党', '记录控',
];

export const NICKNAME_DEFS: { label: string; desc: string }[] = [
  { label: '卡二专业户', desc: '多次卡在榜二却迟迟拿不到冠军（单曲 #2 至少 2 次且无冠单，或单曲/专辑 #2 累计至少 4 次）' },
  { label: '空降兵', desc: '有作品发行首周直接空降 Top 10' },
  { label: '磨榜大师', desc: '有非节日单曲在榜达到 30 周以上，后劲惊人' },
  { label: '流媒大户', desc: '旗下作品累计流媒体播放量达到 5000 万' },
  { label: '实销大户', desc: '生涯累计销量达到 500 万（含实体/数字/流媒体折算）' },
  { label: '冠专无冠单', desc: '拿过冠军专辑，却还没有拿过冠军单曲' },
  { label: '首周战神', desc: '有专辑首周销量达到 12 万，但第 2–3 周迅速跌到首周的 30% 以下' },
  { label: '回旋镖受害者', desc: '纵容粉丝出征对家后，回旋镖真的飞回来了' },
  { label: '劳模', desc: '52 周内发行 3 张及以上正式作品（不含特别版本）' },
];

export const CHART_GLOSSARY: { term: string; desc: string }[] = [
  { term: '综销', desc: '专辑榜的消费量口径：实销 + TEA（单曲销量折算）+ SEA（流媒体折算），吧友常吐槽“灌水”。' },
  { term: '实销', desc: '纯实体 + 数字下载销量，不含任何流媒体折算；流媒时代常被拿来区分“卖碟”与“听歌”。' },
  { term: '灌水 / 折算', desc: '把流媒体播放按比例折算成专辑销量单位计入 Billboard 200；本作 2014 年起专辑榜计入 TEA/SEA。' },
  { term: '卡二', desc: '最高只到第 2 名、尤其多次冲冠失败；吧内经典永动机话题，也是“卡二专业户”称号的来源。' },
  { term: '毒奶', desc: '预测贴把成绩奶得太高，开奖后翻车被吧友顶上来“鞭尸”；与之相对的是黑马。' },
  { term: '回旋镖', desc: '当初粉丝/通稿嘲笑对家名次或销量，后来自家新作不如对方，嘲讽原样弹回自己脸上。' },
  { term: '空降', desc: '发行首周直接空降高位（Top 10 / 冠军）；空降兵的浪漫，也是首周预测贴最爱讨论的看点。' },
  { term: '粉丝打投 / 集资', desc: '后援会集资冲销量、刷流媒、冲首周；短期效果直接，但账目被扒就会变成群嘲现场。' },
  { term: '反黑控评', desc: '粉丝控评组举报黑帖、压热搜、发澄清；能减轻负面口碑损伤，但本质上仍是粉圈运营。' },
  { term: '认证', desc: '美国 RIAA 口径：金唱片 50 万、白金 100 万、钻石 1000 万（本作按累计认证单位计算，多碟按碟数折算）。' },
  { term: '追踪贴', desc: '吧友为某张作品开的长期数据帖，每周更新名次 / 销量 / 流媒 / 电台与纪录；本页数据吧帖子会随榜单自动更新。' },
];

export function createCommunityState(): CommunityState {
  return {
    threads: [], predictions: [], boomerangs: [], nicknames: {}, fanPushUses: {}, fanWarUses: {}, antiBlackUntil: {},
    seenKeys: [], lastWeekSync: -1, boomerangHits: 0, boomerangDodges: 0,
  };
}

/** 旧存档没有 community 字段时懒初始化（保持向后兼容） */
export function ensureCommunity(s: GameState): CommunityState {
  if (!s.community) s.community = createCommunityState();
  const c = s.community;
  c.threads ??= []; c.predictions ??= []; c.boomerangs ??= []; c.nicknames ??= {};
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

/** 按艺人当前名气/粉丝盘/死忠/话题/宣传配置估算首周落点（在发行前调用），输出预测区间与吧友看好度 */
export function predictedDebutFor(s: GameState, release: Release, artist: Artist): { lo: number; hi: number; hype: number } {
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
  return { lo, hi, hype: Math.round(score) };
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
    const { lo, hi, hype } = predictedDebutFor(s, rel, artist);
    const pred: CommunityPrediction = {
      id: `pd${s.seq++}`, releaseId: rel.id, title: rel.title, artistName: artist.name, kind: rel.kind,
      predictedLo: lo, predictedHi: hi, hype, createdAbsWeek: absWeek, createdYear: s.date.year, createdWeek: s.date.week,
    };
    c.predictions.unshift(pred);
    if (c.predictions.length > 60) c.predictions.length = 60;
    const chartName = rel.kind === 'single' ? 'Hot 100' : 'Billboard 200';
    const author = rng.pick(['数据搬运工', 'B榜观察员', '预测贴楼主', '熬夜等榜人', '冷静分析帝']);
    addThread(s, 'charts', `【B榜】《${rel.title}》首周预测贴：吧友预测空降 #${lo}–#${hi}（看好度 ${hype}%）`,
      `${artist.name} 全新${KIND_CN[rel.kind]}《${rel.title}》即将发行。吧内数据党根据艺人当前名气（${Math.round(artist.fame)}）、粉丝盘（${fmtInt(artist.fans)}）、死忠转化、话题度与本次宣传配置，给出 ${chartName} 首周空降预测：**#${lo}–#${hi}**，吧友看好度 ${hype}%。毒奶还是神预测？周五见分晓。`,
      rng, {
        badge: hype >= 78 ? 'hot' : 'new', releaseId: rel.id, artistId: artist.id, author,
        replies: rng.int(35, 90) + Math.round(hype * 1.8),
        replyPreview: [
          `看好度 ${hype}%？先马克，等首周开奖${hype >= 75 ? '，别毒奶' : '，感觉还有得打'}。`,
          `预测 #${lo}–#${hi} 算合理，但 ${artist.name} 这次宣传配置${releaseScoreNote(rel)}。`,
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
    case 'god': return '🎯 神预测';
    case 'close': return '🤏 接近';
    case 'dark': return '🐎 黑马';
    case 'face': return '🤡 毒奶翻车';
    default: return '⏳ 待开奖';
  }
}

function gradePrediction(p: CommunityPrediction, actual: number | null): { grade: PredictionGrade; comment: string; reply: string } {
  if (actual == null) {
    return { grade: 'face', comment: '爆冷未上榜！预测贴被吧友顶上来集体鞭尸：“这也能奶进榜？”', reply: '经典毒奶，建议楼主下次反向预测。' };
  }
  if (actual < p.predictedLo) {
    return { grade: 'dark', comment: `黑马！实际空降 #${actual}，比吧友预测的 #${p.predictedLo} 还高，排队道歉的可以开始了。`, reply: `黑马！我承认之前声音大了点，居然空降 #${actual}。` };
  }
  if (actual <= p.predictedHi) {
    return { grade: 'god', comment: `神预测！实际空降 #${actual}，精准落在预测区间 #${p.predictedLo}–#${p.predictedHi} 内。`, reply: `神预测，这区间都能奶中，楼主有点东西。` };
  }
  if (actual <= p.predictedHi * 1.5 + 3) {
    return { grade: 'close', comment: `虽不中亦不远：实际空降 #${actual}，落在预测 #${p.predictedLo}–#${p.predictedHi} 之外但差距不大。`, reply: `差一点就命中，实际 #${actual}，勉强算准吧。` };
  }
  return { grade: 'face', comment: `毒奶翻车！预测 #${p.predictedLo}–#${p.predictedHi}，实际只到 #${actual}，吧友：吹太狠了。`, reply: `这预测奶得离谱，实际 #${actual}，建议楼主出来挨打。` };
}

/* ============================== 吧友称号（数据梗） ============================== */

/** 根据真实数据计算该艺人当前拥有的吧友称号（纯数据梗，不含人身攻击） */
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
  if ((runnerSingles >= 2 && no1Singles === 0) || (runnerSingles + runnerAlbums) >= 4) out.push('卡二专业户');
  if (rels.some((r) => (r.chartRun?.[0]?.pos ?? 999) <= 10 && r.weeksOnChart >= 1)) out.push('空降兵');
  if (singles.some((r) => !r.isHoliday && r.weeksOnChart >= 30)) out.push('磨榜大师');
  if (rels.reduce((t, r) => t + (r.totalStreams ?? 0), 0) >= 50_000_000) out.push('流媒大户');
  if ((h.totalUnits ?? 0) >= 5_000_000) out.push('实销大户');
  if (no1Albums >= 1 && no1Singles === 0) out.push('冠专无冠单');
  if (albums.some((r) => {
    const hh = r.history ?? [];
    const first = hh[0]?.units ?? 0;
    return hh.length >= 3 && first >= 120000 && (hh[1]?.units ?? 0) < first * 0.3 && (hh[2]?.units ?? 0) < first * 0.3;
  })) out.push('首周战神');
  const boomerangHit = (s.community?.boomerangs ?? []).some((b) => b.status === 'hit' && b.artistId === artist.id);
  if (boomerangHit) out.push('回旋镖受害者');
  if (rels.filter((r) => s.date.absWeek - r.releaseAbsWeek <= 52).length >= 3) out.push('劳模');
  return out.slice(0, 5);
}

/* ============================== 每周社区同步 ============================== */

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
    const badge = g.grade === 'god' ? 'boom' : g.grade === 'dark' ? 'boom' : g.grade === 'face' ? 'hot' : 'new';
    addThread(s, 'charts', `【B榜】《${p.title}》首周预测开奖：${actual != null ? `空降 #${actual}` : '未上榜'}！${predictionGradeLabel(g.grade)}`,
      `${p.artistName}《${p.title}》首周成绩出炉：${chartName(p.kind)} ${actual != null ? `最高/空降 #${actual}` : '未进榜'}，首周销量约 ${fmtInt(p.actualUnits)}。吧友预测区间 #${p.predictedLo}–#${p.predictedHi}（看好度 ${p.hype}%）。${g.comment}`,
      rng, {
        badge, releaseId: rel.id, artistId: rel.artistId,
        replies: g.grade === 'face' ? rng.int(90, 260) : g.grade === 'god' ? rng.int(40, 120) : rng.int(60, 170),
        replyPreview: [g.reply, `首周约 ${fmtInt(p.actualUnits)} 张，预测区间 #${p.predictedLo}–#${p.predictedHi}，这波算什么水平？`],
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
        `此前 ${artist?.name ?? b.artistId} 的粉丝曾出征拉踩《${b.targetTitle}》（最高 #${b.targetPeak}）；如今自家新${KIND_CN[b.kind]}《${cand.title}》${peakTxt}，回旋镖飞了 ${absWeek - b.createdAtAbsWeek} 周后精准命中。吧友：好美的回旋镖。`,
        'player', '🪃');
      addThread(s, 'arena', `【乱斗】好美的回旋镖！《${cand.title}》${peakTxt}，当初可是嘲过《${b.targetTitle}》#${b.targetPeak}`,
        `${artist?.name ?? '自家艺人'} 粉丝此前出征对线《${b.targetTitle}》（最高 #${b.targetPeak}），结果新${KIND_CN[b.kind]}《${cand.title}》${peakTxt}。回旋镖飞行 ${absWeek - b.createdAtAbsWeek} 周后精准命中，吧友纷纷赶来打卡：“开香槟开早了”“嘲笑别人之前先看看自家”。`,
        rng, {
          badge: 'boom', releaseId: cand.id, artistId: b.artistId, replies: rng.int(160, 420),
          replyPreview: ['好美的回旋镖，建议纳入吧史。', `当初出征《${b.targetTitle}》的时候可不是这个风向。`],
        });
    } else {
      b.status = 'dodged';
      c.boomerangDodges = (c.boomerangDodges ?? 0) + 1;
      if (artist) {
        artist.buzz = clamp((artist.buzz ?? 20) + 6, 0, 100);
        artist.fandomRep = clamp((artist.fandomRep ?? 55) + 0.3, 0, 100);
      }
      addThread(s, 'arena', `【乱斗】回旋镖没打回来！《${cand.title}》最高 #${peak}，比当初嘲的《${b.targetTitle}》#${b.targetPeak} 还稳`,
        `当初 ${artist?.name ?? ''} 粉丝出征《${b.targetTitle}》（#${b.targetPeak}）时不少人等着看回旋镖；如今新${KIND_CN[b.kind]}《${cand.title}》最高 #${peak}，稳稳接住。吧友：这波算争气，散了散了。`,
        rng, {
          badge: 'new', releaseId: cand.id, artistId: b.artistId, replies: rng.int(40, 140),
          replyPreview: ['没打回来，散了吧。', '黑子说话！'],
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
        addThread(s, 'charts', `【B榜】《${rel.title}》登顶 ${chartName(kind)}！${artist.name} 拿下本周冠军`,
          `${artist.name} 的${KIND_CN[kind]}《${rel.title}》本周以 ${fmtInt(row.points)} 点登顶 ${chartName(kind)}！吧友：恭喜夺冠，先别急着开香槟，看看下周能不能连冠。`,
          rng, {
            badge: 'boom', releaseId: rel.id, artistId: artist.id, replies: rng.int(140, 380),
            replyPreview: ['恭喜登顶！实至名归。', '连冠预警？下周对手有好戏看了。'],
          });
      }
      if (row.pos === 2 && peak === 2 && rel.weeksOnChart >= 2 && !rel.weeksAtNo1 && markSeen(c, `runnerup:${rel.id}`)) {
        addThread(s, 'charts', `【B榜】《${rel.title}》又卡二了！最高 #2，吧友：差一口气的第 N 天`,
          `${artist.name} 的${KIND_CN[kind]}《${rel.title}》目前在 ${chartName(kind)} 排第 2，最高也只到过 #2。吧内“卡二受害者互助会”火速集合：到底差在哪一口气？`,
          rng, {
            badge: 'hot', releaseId: rel.id, artistId: artist.id, replies: rng.int(70, 220),
            replyPreview: ['又双叒卡二，吧友已经麻了。', '差的那口气可能是首周宣传，也可能是命。'],
          });
      }
      if (debut != null && debut <= 10 && rel.weeksOnChart === 1 && !s.community?.predictions.some((p) => p.releaseId === rel.id) && markSeen(c, `debut:${rel.id}`)) {
        addThread(s, 'charts', `【B榜】《${rel.title}》首周空降 #${debut}！空降兵报道`,
          `${artist.name} 的${KIND_CN[kind]}《${rel.title}》首周直接空降 ${chartName(kind)} #${debut}，表现抢眼。`,
          rng, { badge: 'boom', releaseId: rel.id, artistId: artist.id, replies: rng.int(80, 200), replyPreview: ['空降兵！首周太猛了。', '看次周能守住多少。'] });
      }
    };
    for (const row of s.charts.lastSingles ?? []) checkPlayerRow(row, 'single');
    for (const row of s.charts.lastAlbums ?? []) checkPlayerRow(row, 'album');
    // 对手 #1
    for (const [kind, rows] of [['single', s.charts.lastSingles ?? []], ['album', s.charts.lastAlbums ?? []]] as const) {
      const top = rows[0];
      if (!top || top.isPlayer) continue;
      // 对手榜变动频繁：只在对手新登顶且距离上一条“对手夺冠”帖至少 4 周时发帖，避免数据吧被对手新闻刷屏
      const rivalRel = kind === 'single' ? s.rivals.activeSingles.find((r) => r.id === top.rivalId) : s.rivals.activeAlbums.find((r) => r.id === top.rivalId);
      const freshNo1 = rivalRel ? rivalRel.weeksAtNo1 === 1 : true;
      const recentRivalThread = c.threads.some((t) => t.board === 'charts' && t.title.includes('对手来势汹汹') && absWeek - t.absWeek < 4);
      if (freshNo1 && !recentRivalThread && markSeen(c, `rivalno1:${kind}:${top.id}`)) {
        addThread(s, 'charts', `【B榜】${top.artist}《${top.title}》登顶 ${chartName(kind)}！对手来势汹汹`,
          `对手厂牌 ${top.labelName} 的 ${top.artist} 凭《${top.title}》以 ${fmtInt(top.points)} 点登顶本周 ${chartName(kind)}。吧友：下周谁能把 TA 拉下马？`,
          rng, {
            badge: 'hot', replies: rng.int(45, 150),
            replyPreview: ['对手这周确实猛。', '坐等下周巨头狙击 / 黑马逆袭。'],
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
      addThread(s, 'charts', `【B榜】《${rel.title}》获得「${label}」认证！累计认证销量 ${fmtInt(rel.totalCertUnits ?? 0)}`,
        `${artist?.name ?? ''} 的《${rel.title}》累计认证销量达到 ${fmtInt(rel.totalCertUnits ?? 0)} 单位，拿下「${label}」认证。吧友：实销/折算都算上，这认证含金量如何？`,
        rng, {
          badge: 'hot', releaseId: rel.id, artistId: rel.artistId, replies: rng.int(50, 160),
          replyPreview: [`恭喜拿下${label}！`, '有认证就是硬通货。'],
        });
    }
  }

  // 4) 吧友称号（每 4 周或首次刷新）
  for (const a of s.artists) {
    const prev = c.nicknames[a.id];
    // 尚无称号的艺人每周检查一次（便于新称号及时出现）；已有称号者每 4 周刷新一次
    if (prev && prev.labels.length > 0 && absWeek - prev.updatedAbsWeek < 4) continue;
    const labels = computeArtistNicknames(s, a);
    const oldLabels = prev?.labels ?? [];
    c.nicknames[a.id] = { labels, updatedAbsWeek: absWeek };
    const added = labels.filter((l) => !oldLabels.includes(l));
    if (added.length > 0 && prev) {
      addThread(s, 'arena', `【乱斗】吧友给 ${a.name} 起了新外号：${added.join('、')}`,
        `随着最新成绩出炉，${a.name} 的吧友称号更新为：${labels.join('、') || '暂无'}。${added.includes('卡二专业户') ? '卡二受害者互助会喜迎新成员。' : added.includes('回旋镖受害者') ? '回旋镖命中，吧友排队打卡。' : '吧友：这外号虽然损，但确实贴切。'}`,
        rng, {
          badge: 'hot', artistId: a.id, replies: rng.int(35, 120),
          replyPreview: added.includes('卡二专业户') ? ['卡二专业户，实至名归。', '下次一定夺冠（大概）。'] : [`${added[0]}，笑死但很准。`, '吧友嘴是真损，但数据没得说。'],
        });
    }
  }

  // 5) 乱斗吧日常水帖（较低频率，保持社区活跃）
  if (s.artists.length > 0 && rng.chance(0.18)) {
    const pool = [...s.artists].sort((x, y) => (y.buzz ?? 0) - (x.buzz ?? 0) || y.fans - x.fans);
    const a = pool[Math.min(pool.length - 1, rng.int(0, Math.min(2, pool.length - 1)))];
    const templates = [
      { t: `【乱斗】理性讨论：${a.name} 算不算被低估的实力派？`, b: `${a.name} 最近话题度 ${Math.round(a.buzz ?? 20)}、粉丝盘 ${fmtInt(a.fans)}。吧友分成两派：一派觉得实力被低估，另一派觉得只是命好。你怎么看？`, r: ['先别吹，等下一张作品说话。', '数据摆在这，确实有东西。'] },
      { t: `【乱斗】如果 ${a.name} 下一张专辑糊了，吧里会怎么嘲？`, b: `提前写好剧本：首周高开低走叫“首周战神”，卡二叫“卡二专业户”，流媒高销量低叫“刘梅大户”。${a.name} 的粉丝已经开始控评了。`, r: ['吧友的嘴已经准备好了。', '别贷款嘲，先等发了再说。'] },
      { t: `【乱斗】${a.name} 这周的新闻底下，路人评价居然两极分化`, b: `一边夸 ${a.name} 有作品有态度，一边嫌曝光太多看腻了。话题度与疲劳度只差一线，粉圈和路人永远不在一个频道。`, r: ['路人缘这东西玄学。', '少上点热搜比什么都强。'] },
    ];
    const tpl = rng.pick(templates);
    addThread(s, 'arena', tpl.t, tpl.b, rng, { replies: rng.int(25, 95), replyPreview: tpl.r, artistId: a.id });
  }
  if (c.predictions.length > 60) c.predictions.length = 60;
}

function certLabelShort(lv: number): string {
  if (lv <= 0) return '';
  if (lv === 1) return '金唱片';
  const plats = lv - 1;
  if (plats >= 10) { const dia = Math.floor(plats / 10); return dia === 1 ? '钻石唱片' : `${dia}× 钻石唱片`; }
  return plats === 1 ? '白金唱片' : `${plats}× 白金唱片`;
}

/* ============================== 粉圈运营（玩家操作） ============================== */

export interface CommunityActionResult { ok: boolean; error?: string; message?: string; exposed?: boolean }

/** 反黑控评：6 周内丑闻/翻车事件造成的负面口碑损伤 -35%，并小幅提升粉圈口碑与话题 */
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
  if (activeLeft > 0) return { ok: false, error: `控评组还在加班（剩余 ${activeLeft} 周）`, cost, activeLeft, cooldownLeft };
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
  news(d, `🛡️ ${artist.name} 反黑控评组上线`, 'info',
    `公司出资 $${fmtInt(st.cost)} 支持粉丝反黑站：未来 6 周内丑闻/翻车事件造成的负面口碑损伤 -35%，粉圈口碑 +1.2、话题 +5。吧友：控评组连夜加班，广场已经净化完毕。`, 'player', '🛡️');
  const rng = stateRng(d);
  addThread(d, 'arena', `【乱斗】${artist.name} 反黑站连夜成立，控评组：已截图取证`,
    `${artist.name} 的反黑控评组宣布上线，未来 6 周将集中举报黑帖、压热搜、控评澄清。吧友：有效是有效，但别控过头反噬路人缘。`,
    rng, { badge: 'new', artistId, replies: rng.int(20, 80), replyPreview: ['反黑组辛苦了。', '控评适度，别把路人缘也控没了。'] });
  return { ok: true, message: `反黑控评组已上线：6 周内负面口碑损伤 -35%（花费 $${fmtInt(st.cost)}）。` };
}

/** 丑闻/负面口碑事件是否处于反黑控评保护期 */
export function isAntiBlackActive(s: GameState, artistId?: string): boolean {
  if (!artistId || !s.community?.antiBlackUntil) return false;
  return (s.community.antiBlackUntil[artistId] ?? 0) > s.date.absWeek;
}

/** 粉丝打投冲榜：后援会集资 + 公司配资，短期冲销量/流媒/热度；重复使用或粉圈口碑差时可能被扒账目 */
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
  if (!rel.launched) return { ok: false, error: '作品尚未正式发行，打投无从谈起', ...base };
  if (rel.soldCatalog) return { ok: false, error: '曲库已出售，无法再打投', ...base };
  if (rel.category === 'dvd') return { ok: false, error: '影像作品不适合粉丝打投', ...base };
  if (s.date.absWeek - rel.releaseAbsWeek > 16) return { ok: false, error: '发行超过 16 周，打投边际效应太低（粉头建议攒钱冲下一单）', ...base };
  if (uses >= 3) return { ok: false, error: '这张作品已经打过 3 轮投，再榨粉要脱粉了', ...base };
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
    news(d, `🚨 ${artist.name} 粉丝集资打投被扒`, 'bad',
      `后援会为《${rel.title}》发起的集资打投被网友扒出账目与刷量记录，$ ${fmtInt(st.cost)} 的“冲榜套餐”反成群嘲素材：公众口碑 -2.5、粉圈口碑 -1.2、话题 +14，热度只蹭到一点黑红。`, 'player', '🚨');
    addThread(d, 'arena', `【乱斗】${artist.name} 后援会集资打投账目被扒，吧友：这不就是割韭菜？`,
      `《${rel.title}》后援会被曝集资冲榜、账目不清，公司还出了“配资”。吧友：打投有风险，集资需谨慎，这下路人缘和粉圈口碑一起跌。`,
      rng, { badge: 'boom', releaseId, artistId: artist.id, replies: rng.int(180, 420), replyPreview: ['早说了打投会被扒。', `心疼粉丝的钱包，${artist.name} 团队不出来说两句？`] });
    return { ok: true, exposed: true, message: `打投被扒：花费照付，公众口碑 -2.5、粉圈口碑 -1.2、话题 +14（第 ${c.fanPushUses[releaseId]}/3 轮）。` };
  }
  applySalesBoost(rel, { weeks: 2, mult: 1.16, label: '粉丝打投冲榜' });
  applyStreamBoost(rel, { weeks: 2, mult: 1.10, heatBoost: 1.0, label: '粉丝打投冲榜' });
  rel.heat = clamp(rel.heat + 8, 0, 100);
  rel.radioMomentum = clamp(rel.radioMomentum + 0.02, 0, 1.25);
  artist.fandomRep = clamp((artist.fandomRep ?? 55) + 0.6, 0, 100);
  artist.buzz = clamp((artist.buzz ?? 25) + 4, 0, 100);
  news(d, `📣 ${artist.name} 粉丝后援会为《${rel.title}》发起打投`, 'good',
    `后援会集资 + 公司配资共 $${fmtInt(st.cost)}：未来 2 周销量 ×1.16、流媒体 ×1.10，热度 +8、粉圈口碑 +0.6。吧友：这波打投暂时没翻车。`, 'player', '📣');
  addThread(d, 'arena', `【乱斗】${artist.name} 粉丝又开始打投了，这次连路人都被安利到了？`,
    `《${rel.title}》后援会晒出打投战报：$ ${fmtInt(st.cost)} 集资配资、销量与流媒两周加成。吧友：只要账目干净、别刷得太离谱，倒也算愿打愿挨。`,
    rng, { badge: 'hot', releaseId, artistId: artist.id, replies: rng.int(35, 140), replyPreview: ['打投战报做得比公司财报还细。', '别被扒就行。'] });
  return { ok: true, message: `粉丝打投生效：未来 2 周《${rel.title}》销量 ×1.16、流媒体 ×1.10，热度 +8（花费 $${fmtInt(st.cost)}，第 ${c.fanPushUses[releaseId]}/3 轮）。` };
}

/** 纵容粉丝出征：找最新榜单上排在自己前面的对手“对线”，短期涨热度/销量但扣口碑，并埋下回旋镖 */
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
  // 注意 absWeek 可能为 0：不能用 !!c.fanWarUses[id] 判断（0 是合法周次，会被当成未出征）
  const used = c.fanWarUses[rel.id] != null;
  if (used) return { ok: false, error: '这张作品已经出征过一次了，再撕下去只会反噬', cost, used: true, release: rel, artist };
  const rows = rel.kind === 'single' ? s.charts.lastSingles : s.charts.lastAlbums;
  const row = rows.find((r) => r.isPlayer && (r.releaseId === rel.id || r.id === rel.id));
  const pos = row?.pos ?? (rel.kind === 'single' ? rel.lastSinglePos : rel.lastAlbumPos);
  if (pos == null) return { ok: false, error: '最新榜单上没有这张作品，没法对线', cost, used: false, release: rel, artist };
  if (pos === 1) return { ok: false, error: '已经第一了，高处不胜寒，没有对家可以对线', cost, used: false, release: rel, artist };
  if (pos > 20) return { ok: false, error: `排在第 ${pos} 名，20 名开外没人理你（先打回前 20 再对线）`, cost, used: false, release: rel, artist };
  const above = rows.filter((r) => !r.isPlayer && r.pos < pos).sort((a, b) => b.pos - a.pos)[0];
  if (!above) return { ok: false, error: '上面没有对手作品，没法和空气对线', cost, used: false, release: rel, artist };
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
  applySalesBoost(rel, { weeks: 1, mult: 1.08, label: '粉丝出征热搜' });
  artist.buzz = clamp((artist.buzz ?? 25) + 12, 0, 100);
  artist.publicRep = clamp((artist.publicRep ?? 55) - 1.2, 0, 100);
  artist.fandomRep = clamp((artist.fandomRep ?? 55) - 0.3, 0, 100);
  const b: import('./types').Boomerang = {
    id: `bm${d.seq++}`, createdAtAbsWeek: abs, expiresAbsWeek: abs + 26, artistId, sourceReleaseId: releaseId, sourceTitle: rel.title,
    kind: rel.kind, targetTitle: target.title, targetArtist: target.artist, targetPeak: target.pos, targetPos: target.pos, status: 'watching',
  };
  c.boomerangs.push(b);
  if (c.boomerangs.length > 40) c.boomerangs = c.boomerangs.slice(-40);
  news(d, `🔥 ${artist.name} 粉丝出征对线《${target.title}》`, 'drama',
    `营销号联动 + 大粉带头，${artist.name} 粉丝集体出征排在前面的《${target.title}》（${target.artist}，最高 #${target.pos}）：《${rel.title}》热度 +10、本周销量 ×1.08、话题 +12；但公众口碑 -1.2、粉圈口碑 -0.3。若 26 周内自家同类型新作最高名次不如 #${target.pos}，将触发「回旋镖」。`,
    'player', '🔥');
  const rng = stateRng(d);
  addThread(d, 'arena', `【乱斗】${artist.name} 粉丝出征《${target.title}》：就这？吧友：先别急着开香槟`,
    `${artist.name} 粉丝因《${rel.title}》排在第 ${target.pos + 0 || ''} 名附近，集体出征排在前面的《${target.title}》（#${target.pos}）。吧友提醒：拉踩一时爽，回旋镖已在路上——下一张同类型作品要是没打过 #${target.pos}，今天的话都会原样弹回来。`,
    rng, {
      badge: 'hot', releaseId, artistId, replies: rng.int(120, 360),
      replyPreview: ['先别急着开香槟，回旋镖已经在路上了。', `有本事下一张也压过《${target.title}》再说。`],
    });
  return { ok: true, message: `粉丝已出征《${target.title}》（#${target.pos}）：热度 +10、本周销量 ×1.08、话题 +12；公众口碑 -1.2。26 周内自家同类型新作若打不过 #${target.pos} 将触发回旋镖（花费 $${fmtInt(st.cost)}）。` };
}

/* 供 UI 查询：粉丝出征列表中可用的作品（已上线、在榜前 20 且尚未出征） */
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
