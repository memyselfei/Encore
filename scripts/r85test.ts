/* r85 回归：正式音乐同步授权（Major Sync）——媒体年代门槛、授权期/地域/使用方式/独家报价倍率、Brief 刷新确定性、
 * 买断 vs 低首付 + 后端版税、每周后端版税入账、授权期到期归档、曲库出售终止、品类 / 媒体独家冲突、谈判加价、自动接洽、旧存档兼容 */
import { newGame, advanceWeek, emptyFinanceReport } from '../src/game/sim';
import type { Artist, FinanceReport, GameState, Release, StaffMember } from '../src/game/types';
import { makeRng } from '../src/game/rng';
import {
  SYNC_MEDIA, SYNC_USAGE_LABEL, SYNC_TERRITORY_LABEL, acceptSyncBrief, autoAcceptSyncBriefs, buildSyncBrief, declineSyncBrief,
  ensureSyncBusiness, generateSyncBriefs, haggleSyncBrief, processSyncLicenses, syncConflict, syncEligibleRelease, syncIncomeTotal,
  syncMediaListForYear, syncRng, syncTermMult, syncTerritoryMult, syncUsageMult, syncExclusiveMult,
} from '../src/game/sync';
import { generateSyncOffers, applySyncOffer } from '../src/game/extras';
import { weekLineFromReport } from '../src/game/finreport';

let fails = 0, oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { if (cond) oks++; else fails++; console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`); };

function setup(year = 2020, seed = 8500) {
  return newGame({ companyName: 'r85同步', color: '#2f6f68', logo: 0, startYear: year, difficulty: 'sandbox', seed });
}
function addArtist(d: GameState, over: Partial<Artist> = {}): Artist {
  const base = d.scoutPool[0]?.artist ?? ({ id: 'x', name: 'x' } as Artist);
  const a = JSON.parse(JSON.stringify(base)) as Artist;
  a.id = over.id ?? 'a_sync';
  a.name = over.name ?? '同步测试歌手';
  a.genre = over.genre ?? 'pop';
  a.fame = over.fame ?? 72;
  a.fans = over.fans ?? 6_000_000;
  a.diehardFans = over.diehardFans ?? 900_000;
  a.publicRep = over.publicRep ?? 62;
  a.fandomRep = over.fandomRep ?? 64;
  a.buzz = over.buzz ?? 48;
  a.energy = 85; a.stress = 10; a.happiness = 60;
  a.rehab = null;
  a.traits = over.traits ?? [];
  a.prefs = Object.assign({}, a.prefs || {}, { mediaShy: 40, artistic: 50 }, over.prefs || {});
  a.contract = Object.assign({}, a.contract, { type: 'full360', bookingShare: 0.3, endAbsWeek: d.date.absWeek + 52 * 3 });
  a.booking = null; a.tourId = null;
  d.artists.push(a);
  return a;
}
function addRelease(d: GameState, artist: Artist, over: Partial<Release> = {}): Release {
  const rel = {
    id: over.id ?? `rel_sync_${d.releases.length}`, artistId: artist.id, kind: 'single', title: over.title ?? '同步测试热单', genre: artist.genre,
    launched: true, releaseAbsWeek: (over.releaseAbsWeek ?? d.date.absWeek) as number, releaseYear: d.date.year, heat: over.heat ?? 58, soldCatalog: false,
    status: over.status ?? 'active', editionType: undefined, campaign: { levels: {} },
  } as unknown as Release;
  Object.assign(rel, over);
  d.releases.push(rel);
  return rel;
}
function mkReport(d: GameState): FinanceReport { return emptyFinanceReport(d.date.year, d.date.week, d.date.absWeek, d.label.cash); }
const buildOpts = (over: any = {}) => ({
  usage: 'featured' as const, territory: 'worldwide' as const, termWeeks: 52, exclusive: 'none' as const, exclusiveCategory: undefined,
  hero: false, clientName: '测试客户', projectName: '测试项目', ...over,
});
function pushBrief(d: GameState, rel: Release, artist: Artist, mediaKey: any, seed = 1, opts: any = {}) {
  const st = ensureSyncBusiness(d);
  const b = buildSyncBrief(d, rel, artist, mediaKey, makeRng(seed), opts);
  if (b) st.briefs.push(b);
  return b!;
}
function addBookingStaff(d: GameState, skill = 4) {
  const st = { id: 'st_sync_r85', role: 'booking', name: '商务经纪同步测试', skill, enabled: true, salary: 0, fee: 0, happiness: 80, trait: '', look: {}, capacity: 0 } as unknown as StaffMember;
  d.staff.push(st);
  d.automation.bookingEnabled = true;
}

/* 1) 初始化 / 媒体年代门槛 / 倍率表 */
{
  const d = setup(1960, 8501);
  delete d.syncBusiness;
  const st = ensureSyncBusiness(d);
  const rep = mkReport(d);
  processSyncLicenses(d, rep);
  const list60 = syncMediaListForYear(1960).map((m) => m.key);
  const list2020 = syncMediaListForYear(2020).map((m) => m.key);
  check('旧存档懒初始化：无 syncBusiness 字段时自动补空结构，空状态周结算 0 收入、可序列化', st.briefs.length === 0 && st.licenses.length === 0 && rep.revenueTotal === 0 && JSON.stringify(st).length > 20);
  check('同步媒体年代门槛：1960 年无流媒体剧 / AAA 游戏 / 独立游戏 / 品牌联名，有院线电影、电视网、预告片、全国与区域广告、综艺、体育赛事；2020 年 11 类全开',
    list60.includes('film') && list60.includes('tv_network') && list60.includes('trailer') && list60.includes('national_ad') && list60.includes('sports') && list60.includes('variety')
    && !list60.includes('streaming') && !list60.includes('game_aaa') && !list60.includes('game_indie') && !list60.includes('brand_collab') && list2020.length === 11
    && syncMediaListForYear(1990).some((m) => m.key === 'game_indie') && syncMediaListForYear(1995).some((m) => m.key === 'game_aaa') && syncMediaListForYear(2013).some((m) => m.key === 'streaming'));
  check('报价倍率表：全球 > 北美 > 美国；重头戏 > 背景；品类独家 > 非独家、媒体独家 > 品类独家；越长期越贵',
    syncTerritoryMult('worldwide') > syncTerritoryMult('north_america') && syncTerritoryMult('north_america') > syncTerritoryMult('us')
    && syncUsageMult('theme') > syncUsageMult('featured') && syncUsageMult('featured') > syncUsageMult('background')
    && syncExclusiveMult('media') > syncExclusiveMult('category') && syncExclusiveMult('category') > syncExclusiveMult('none')
    && syncTermMult(520) > syncTermMult(260) && syncTermMult(260) > syncTermMult(52) && syncTermMult(52) > syncTermMult(26) && SYNC_USAGE_LABEL.theme.includes('主题曲') && SYNC_TERRITORY_LABEL.worldwide === '全球');
}

/* 2) buildSyncBrief 报价维度 + 买断 / 后端方案 */
{
  const d = setup(2020, 8502);
  const a = addArtist(d, { id: 'a_fee', name: '报价歌手' });
  const rel = addRelease(d, a, { id: 'rel_fee', title: '报价热单', heat: 60 });
  const mk = (mediaKey: any, opts: any = {}) => buildSyncBrief(d, rel, a, mediaKey, makeRng(85), buildOpts(opts))!;
  const base = mk('national_ad');
  const us = mk('national_ad', { territory: 'us' });
  const bg = mk('national_ad', { usage: 'background' });
  const cat = mk('national_ad', { exclusive: 'category', exclusiveCategory: '汽车' });
  const media = mk('national_ad', { exclusive: 'media' });
  const short = mk('national_ad', { termWeeks: 26 });
  const hero = mk('national_ad', { hero: true });
  const regional = mk('regional_ad');
  const trailer = mk('trailer', { usage: 'trailer' });
  const gameAaa = mk('game_aaa', { usage: 'in_game' });
  check('正式同步报价：全球 > 美国、重头戏 > 背景、品类独家 > 非独家、媒体独家 > 品类独家、长期 > 短期、hero > 非 hero、全国广告 > 区域广告',
    base.fee > us.fee && base.fee > bg.fee && cat.fee > base.fee && media.fee > cat.fee && base.fee > short.fee && hero.fee > base.fee && base.fee > regional.fee
    && base.mediaKey === 'national_ad' && trailer.mediaKey === 'trailer' && gameAaa.mediaKey === 'game_aaa' && base.backendOption && base.backendOption.weeklyRoyalty > 0 && base.backendOption.weeks >= 26 && base.backendOption.upfront < base.fee && base.exclusive === 'none' && base.exclusiveCategory === undefined,
    { base: base.fee, us: us.fee, bg: bg.fee, cat: cat.fee, media: media.fee, short: short.fee, hero: hero.fee, regional: regional.fee, backend: base.backendOption });
  check('Brief 含真实字段：媒体标签 / 客户 / 项目 / 使用方式 / 地域 / 授权期 / 独家 / 曝光强度 / 后端方案（首付约 55% 买断价 + 周版税 × 周数）',
    base.usage === 'featured' && base.territory === 'worldwide' && base.termWeeks === 52 && base.reach! >= 8 && base.reach! <= 100
    && !!base.backendOption && base.backendOption.upfront === Math.round(base.fee * 0.55 / 100) * 100 && base.hero === false && base.clientName === '测试客户' && base.expiresAbsWeek > d.date.absWeek,
    { title: base.title, backend: base.backendOption, reach: base.reach });
}

/* 3) Brief 刷新（独立 RNG、确定性、冷却、过滤已售 / 特别版本） */
{
  const d = setup(2020, 8503);
  const a = addArtist(d, { id: 'a_ref', name: '刷新歌手' });
  const rel = addRelease(d, a, { id: 'rel_ref', title: '刷新热单', heat: 70 });
  addRelease(d, a, { id: 'rel_sold', title: '已售曲库', heat: 90, soldCatalog: true });
  addRelease(d, a, { id: 'rel_deluxe', title: '豪华版', heat: 90, editionType: 'deluxe' as any });
  addRelease(d, a, { id: 'rel_unlaunched', title: '未发行', launched: false });
  const rng0 = d.rngState;
  generateSyncBriefs(d, true);
  const st = d.syncBusiness!;
  const json = JSON.stringify(st.briefs);
  check('正式同步 Brief 刷新：从合格作品（已发行、未卖断、非特别版）生成 1–4 份，使用独立派生 RNG 不改变主 rngState，并带媒体 / 期限 / 后端条款',
    st.briefs.length >= 1 && st.briefs.length <= 4 && st.briefs.every((b) => b.releaseId === rel.id && !!b.mediaKey && !!b.backendOption && b.fee > 0) && d.rngState === rng0,
    { n: st.briefs.length, rngUnchanged: d.rngState === rng0, titles: st.briefs.map((b) => b.title) });
  const d2 = setup(2020, 8503);
  const a2 = addArtist(d2, { id: 'a_ref', name: '刷新歌手' });
  addRelease(d2, a2, { id: 'rel_ref', title: '刷新热单', heat: 70 });
  addRelease(d2, a2, { id: 'rel_sold', title: '已售曲库', heat: 90, soldCatalog: true });
  addRelease(d2, a2, { id: 'rel_deluxe', title: '豪华版', heat: 90, editionType: 'deluxe' as any });
  addRelease(d2, a2, { id: 'rel_unlaunched', title: '未发行', launched: false });
  generateSyncBriefs(d2, true);
  check('正式同步 Brief 确定性：同种子同池子生成完全相同的邀约内容', JSON.stringify(d2.syncBusiness!.briefs) === json);
  const n0 = st.briefs.length;
  generateSyncBriefs(d);
  check('Brief 刷新冷却：2 周内不重复生成；没有合格作品时不生成', st.briefs.length === n0);
  const dEmpty = setup(2020, 8504);
  generateSyncBriefs(dEmpty, true);
  check('没有任何已发行作品时，不生成正式同步 Brief', dEmpty.syncBusiness!.briefs.length === 0);
  check('资格判断：已售曲库 / 未发行 / 豪华版不可作为同步授权标的', !syncEligibleRelease(d, d.releases.find((r) => r.id === 'rel_sold')!) && !syncEligibleRelease(d, d.releases.find((r) => r.id === 'rel_unlaunched')!) && !syncEligibleRelease(d, d.releases.find((r) => r.id === 'rel_deluxe')!) && syncEligibleRelease(d, rel));
}

/* 4) 接受买断 + 独家冲突 */
{
  const d = setup(2020, 8505);
  const a = addArtist(d, { id: 'a_buy', name: '买断歌手', fame: 74 });
  const rel = addRelease(d, a, { id: 'rel_buy', title: '买断热单', heat: 64 });
  const brief = pushBrief(d, rel, a, 'national_ad', 8601, buildOpts({ exclusive: 'category', exclusiveCategory: '汽车', clientName: '全国汽车集团', termWeeks: 52 }));
  const cash0 = d.label.cash, rev0 = d.label.totalRevenue, heat0 = rel.heat, buzz0 = a.buzz;
  const res = acceptSyncBrief(d, brief.id, 'buyout');
  const deal = d.syncBusiness!.licenses[0];
  check('接受买断：全额首付立即入账（现金 + 累计收入 + 艺人累计收入），Brief 移除，作品热度 / 艺人话题度与口碑即时提升，活跃授权生成',
    res.ok && d.label.cash === cash0 + brief.fee && d.label.totalRevenue === rev0 + brief.fee && d.syncBusiness!.briefs.length === 0
    && deal.choice === 'buyout' && deal.upfrontFee === brief.fee && deal.weeklyRoyalty === 0 && deal.royaltyWeeksLeft === 0 && deal.termWeeks === 52 && deal.weeksLeft === 52
    && deal.exclusive === 'category' && deal.exclusiveCategory === '汽车' && d.syncBusiness!.totalUpfront === brief.fee && syncIncomeTotal(d) === brief.fee
    && (a.contract.totalEarned ?? 0) >= brief.fee && rel.heat! > heat0 && a.buzz! > buzz0 && !!rel.viralBoost && d.news.some((n) => n.title.includes('正式同步授权')),
    { fee: brief.fee, cashDelta: d.label.cash - cash0, deal: { choice: deal.choice, weekly: deal.weeklyRoyalty, term: deal.weeksLeft }, heatDelta: rel.heat! - heat0 });
  // 品类独家冲突：同作品同品类（汽车）无论独家还是非独家都不能签；不同品类可以
  const conflictSame = syncConflict(d, rel.id, 'none', '汽车');
  const conflictCat = syncConflict(d, rel.id, 'category', '汽车');
  const diffCatBrief = pushBrief(d, rel, a, 'streaming', 8602, buildOpts({ exclusive: 'none', clientName: 'StreamFlix 流媒体', termWeeks: 260 }));
  const resDiff = acceptSyncBrief(d, diffCatBrief.id, 'buyout');
  const mediaBrief = pushBrief(d, rel, a, 'tv_network', 8603, buildOpts({ exclusive: 'media' }));
  const resMedia = acceptSyncBrief(d, mediaBrief.id, 'buyout');
  check('品类独家 / 媒体独家：汽车品类独家后同作品不能再签汽车用途（含非独家），但不同品类非独家流媒体可签；已有合约时不能签媒体独家、最多 2 份活跃正式授权',
    !!conflictSame && !!conflictCat && (conflictSame ?? '').includes('汽车') && resDiff.ok && !resMedia.ok && d.syncBusiness!.licenses.length === 2 && d.syncBusiness!.licenses.some((x) => x.mediaKey === 'streaming'),
    { conflictSame, resDiff: resDiff.ok, errMedia: resMedia.error, active: d.syncBusiness!.licenses.length });
  // 媒体独家：新作品签媒体独家后任何其他同步均被阻止
  const d3 = setup(2020, 8506);
  const a3 = addArtist(d3, { id: 'a_media', name: '媒体独家歌手' });
  const r3 = addRelease(d3, a3, { id: 'rel_media', title: '媒体独家热单', heat: 55 });
  const mb = pushBrief(d3, r3, a3, 'trailer', 8604, buildOpts({ exclusive: 'media', usage: 'trailer', clientName: '大片厂预告片团队', termWeeks: 260 }));
  const mbAccept = acceptSyncBrief(d3, mb.id, 'buyout');
  const other = pushBrief(d3, r3, a3, 'regional_ad', 8605, buildOpts({ exclusive: 'none' }));
  const otherAccept = acceptSyncBrief(d3, other.id, 'buyout');
  check('媒体独家：预告片媒体独家生效后，同作品任何其他同步 Brief 均被拒绝（作品锁定期内只此一份）', mbAccept.ok && !otherAccept.ok && (otherAccept.error ?? '').includes('媒体独家') && d3.syncBusiness!.licenses.length === 1);
}

/* 5) 后端方案：低首付 + 每周后端版税，按周入账 report 其他收入，到期归档 */
{
  const d = setup(2020, 8507);
  const a = addArtist(d, { id: 'a_back', name: '后端歌手', fame: 76 });
  const rel = addRelease(d, a, { id: 'rel_back', title: '后端热单', heat: 66 });
  const brief = pushBrief(d, rel, a, 'tv_network', 8610, buildOpts({ exclusive: 'none', usage: 'featured', termWeeks: 13, clientName: '全国广播网' }));
  const back = brief.backendOption!;
  const cash0 = d.label.cash;
  const res = acceptSyncBrief(d, brief.id, 'backend');
  const deal = d.syncBusiness!.licenses[0];
  check('后端方案签约：首付仅为买断价 55% 左右（立即入账现金），后端周版税 × 周数 ≤ 授权期，授信累计 totalUpfront 只记首付',
    res.ok && d.label.cash === cash0 + back.upfront && deal.choice === 'backend' && deal.upfrontFee === back.upfront && deal.weeklyRoyalty === back.weeklyRoyalty
    && deal.royaltyWeeksLeft === back.weeks && deal.royaltyWeeksTotal === back.weeks && back.weeks <= 13 && d.syncBusiness!.totalUpfront === back.upfront && d.syncBusiness!.totalBackend === 0 && deal.totalPaid === back.upfront,
    { upfront: back.upfront, weekly: back.weeklyRoyalty, weeks: back.weeks, fee: brief.fee });
  // 第 1 周：后端版税进入 report（非 bookingRevenue），进 fins 其他收入
  const rep1 = mkReport(d);
  processSyncLicenses(d, rep1);
  const line = weekLineFromReport(rep1);
  check('每周后端版税：processSyncLicenses 把后端周版税计入 report 其他收入 / 管理事业部（不进 bookingRevenue），累计 totalBackend / totalRoyaltyPaid 递增，授权期递减',
    rep1.revenueTotal === back.weeklyRoyalty && rep1.divisions.management.revenue === back.weeklyRoyalty && rep1.bookingRevenue === 0 && line.otherRev >= back.weeklyRoyalty && line.bookingFee === 0
    && deal.totalRoyaltyPaid === back.weeklyRoyalty && deal.totalPaid === back.upfront + back.weeklyRoyalty && d.syncBusiness!.totalBackend === back.weeklyRoyalty && deal.weeksLeft === 12 && deal.royaltyWeeksLeft === back.weeks - 1,
    { weekly: back.weeklyRoyalty, rev: rep1.revenueTotal, otherRev: line.otherRev, weeksLeft: deal.weeksLeft, royaltyLeft: deal.royaltyWeeksLeft });
  // 推进到授权期结束
  let totalBackend = d.syncBusiness!.totalBackend;
  for (let i = 0; i < 12; i++) { const r = mkReport(d); processSyncLicenses(d, r); totalBackend += r.revenueTotal; }
  const hist = d.syncBusiness!.history[0];
  check('后端授权到期：13 周授权期结束移入历史成交（completed），累计后端版税 = 周版税 × 后端周数，总入账 = 首付 + 后端，之后不再产生收入',
    d.syncBusiness!.licenses.length === 0 && !!hist && hist.endReason === 'completed' && hist.choice === 'backend' && hist.weeks === 13
    && hist.totalRoyaltyPaid === back.weeklyRoyalty * back.weeks && hist.totalPaid === back.upfront + back.weeklyRoyalty * back.weeks && totalBackend === back.weeklyRoyalty * back.weeks
    && d.syncBusiness!.totalBackend === hist.totalRoyaltyPaid && syncIncomeTotal(d) === back.upfront + hist.totalRoyaltyPaid,
    { hist: hist && { weeks: hist.weeks, totalRoyaltyPaid: hist.totalRoyaltyPaid, totalPaid: hist.totalPaid, endReason: hist.endReason }, totalBackend });
  // 再次结算不产生收入
  const repAfter = mkReport(d);
  processSyncLicenses(d, repAfter);
  check('授权结束后再结算：不再产生后端版税（0 收入）', repAfter.revenueTotal === 0 && d.syncBusiness!.licenses.length === 0);
}

/* 6) 买断到期归档 & 曲库出售终止后端 */
{
  const d = setup(2020, 8508);
  const a = addArtist(d, { id: 'a_done', name: '到期歌手' });
  const rel = addRelease(d, a, { id: 'rel_done', title: '到期热单', heat: 50 });
  const brief = pushBrief(d, rel, a, 'film', 8620, buildOpts({ termWeeks: 5, exclusive: 'none', usage: 'featured', clientName: '银幕巨制影业' }));
  acceptSyncBrief(d, brief.id, 'buyout');
  for (let i = 0; i < 5; i++) { const r = mkReport(d); processSyncLicenses(d, r); if (i < 4) check(`买断第 ${i + 1} 周不产生后端版税`, r.revenueTotal === 0); }
  const h = d.syncBusiness!.history[0];
  check('买断授权到期：无每周后端版税、到期后写入历史 complete，totalPaid = 买断费，授权期 5 周', d.syncBusiness!.licenses.length === 0 && !!h && h.choice === 'buyout' && h.totalRoyaltyPaid === 0 && h.totalPaid === brief.fee && h.weeks === 5 && h.endReason === 'completed');

  const d2 = setup(2020, 8509);
  const a2 = addArtist(d2, { id: 'a_sold', name: '售出曲库歌手' });
  const rel2 = addRelease(d2, a2, { id: 'rel_sold2', title: '待售热单', heat: 60 });
  const b2 = pushBrief(d2, rel2, a2, 'streaming', 8621, buildOpts({ exclusive: 'none', usage: 'featured', termWeeks: 260, clientName: 'StreamFlix 流媒体' }));
  acceptSyncBrief(d2, b2.id, 'backend');
  rel2.soldCatalog = true;
  const rep2 = mkReport(d2);
  processSyncLicenses(d2, rep2);
  const h2 = d2.syncBusiness!.history[0];
  check('曲库出售：已签后端授权的作品一旦出售曲库，后端版税立即停止并归档（endReason=sold_catalog），不支付当周后端', d2.syncBusiness!.licenses.length === 0 && rep2.revenueTotal === 0 && !!h2 && h2.endReason === 'sold_catalog' && h2.totalRoyaltyPaid === 0 && !!d2.news.find((n) => n.title.includes('曲库出售终止')));
}

/* 7) 谈判加价：每份 Brief 限一次，成功提价 / 失败维持原价 */
{
  let successCase: any = null, failCase: any = null;
  for (let seed = 8630; seed < 8675 && (!successCase || !failCase); seed++) {
    const d = setup(2020, seed);
    const a = addArtist(d, { id: 'a_hag', name: '谈判歌手', fame: 74 });
    const rel = addRelease(d, a, { id: 'rel_hag', title: '谈判热单', heat: 60 });
    const brief = pushBrief(d, rel, a, 'national_ad', seed + 300, buildOpts({ exclusive: 'category', exclusiveCategory: '饮料', clientName: '全国饮料品牌' }));
    const before = { fee: brief.fee, up: brief.backendOption!.upfront, wk: brief.backendOption!.weeklyRoyalty };
    const res = haggleSyncBrief(d, brief.id);
    const second = haggleSyncBrief(d, brief.id);
    const rec = { seed, before, after: { fee: brief.fee, up: brief.backendOption!.upfront, wk: brief.backendOption!.weeklyRoyalty }, ok: res.ok, msg: res.message, used: brief.haggleUsed, secondOk: second.ok, secondMsg: second.error };
    if (second.ok) break;
    if (res.ok && brief.fee > before.fee) successCase = successCase ?? rec;
    if (res.ok && brief.fee === before.fee) failCase = failCase ?? rec;
  }
  check('同步 Brief 谈判加价：每份限 1 次（第二次被拒）；成功买断 / 后端首付 / 周版税同步提高 10%–21%；失败维持原价',
    !!successCase && !!failCase && !successCase.secondOk && successCase.after.fee > successCase.before.fee && successCase.after.fee <= Math.round(successCase.before.fee * 1.21 / 100) * 100 + 100
    && successCase.after.up > successCase.before.up && successCase.after.wk >= successCase.before.wk && (successCase.secondMsg ?? '').includes('谈过价')
    && failCase.after.fee === failCase.before.fee && failCase.after.up === failCase.before.up,
    { successCase, failCase });
}

/* 8) 自动接洽 + 创作型艺人跳过 + 谢绝过期 */
{
  const d = setup(2020, 8510);
  const a = addArtist(d, { id: 'a_auto', name: '自动同步歌手', fame: 74, prefs: { mediaShy: 40, artistic: 50 } });
  const rel = addRelease(d, a, { id: 'rel_auto', title: '自动热单', heat: 66 });
  addBookingStaff(d, 4);
  const brief = pushBrief(d, rel, a, 'streaming', 8680, buildOpts({ exclusive: 'none', usage: 'featured', termWeeks: 260, clientName: 'Maxi+ 流媒体' }));
  const rep = mkReport(d);
  const cash0 = d.label.cash;
  autoAcceptSyncBriefs(d, rep);
  const deal = d.syncBusiness!.licenses[0];
  check('商务经纪自动接洽正式同步 Brief：选择买断并把首付计入当周 report（不直接改现金），清空 Brief 并生成活跃授权',
    d.syncBusiness!.briefs.length === 0 && !!deal && deal.choice === 'buyout' && rep.revenueTotal === brief.fee && rep.divisions.management.revenue === brief.fee && d.label.cash === cash0,
    { active: d.syncBusiness!.licenses.length, repRev: rep.revenueTotal, fee: brief.fee });

  const d2 = setup(2020, 8511);
  const art = addArtist(d2, { id: 'a_art', name: '创作型歌手', prefs: { mediaShy: 40, artistic: 82 } });
  const r2 = addRelease(d2, art, { id: 'rel_art', title: '创作热单', heat: 62 });
  addBookingStaff(d2, 4);
  pushBrief(d2, r2, art, 'national_ad', 8681, buildOpts({ exclusive: 'none', clientName: '全国饮料品牌' }));
  autoAcceptSyncBriefs(d2, mkReport(d2));
  check('创作型艺人（artistic > 72）：自动接单不会替其签下商业广告类正式同步 Brief（保留手动决定）', d2.syncBusiness!.briefs.length === 1 && d2.syncBusiness!.licenses.length === 0);

  const d3 = setup(2020, 8512);
  const a3 = addArtist(d3, { id: 'a_dec', name: '谢绝歌手' });
  const r3 = addRelease(d3, a3, { id: 'rel_dec', title: '谢绝热单', heat: 40 });
  const b3 = pushBrief(d3, r3, a3, 'variety', 8682, buildOpts({ exclusive: 'none' }));
  b3.expiresAbsWeek = d3.date.absWeek - 1;
  const expired = acceptSyncBrief(d3, b3.id, 'buyout');
  const b4 = pushBrief(d3, r3, a3, 'variety', 8683, buildOpts({ exclusive: 'none' }));
  const dec = declineSyncBrief(d3, b4.id);
  check('过期的正式同步 Brief 无法接受；谢绝会从待答复列表移除', !expired.ok && (expired.error ?? '').includes('过期') && dec.ok && d3.syncBusiness!.briefs.length === 0);
}

/* 9) 旧快速同步许可保持兼容；advanceWeek 集成旧存档；主 rngState 不变 */
{
  const d = setup(2020, 8513);
  const a = addArtist(d, { id: 'a_legacy', name: '旧同步歌手', fame: 65 });
  const rel = addRelease(d, a, { id: 'rel_legacy', title: '旧同步热单', heat: 55 });
  generateSyncOffers(d, makeRng(8685));
  const quick = d.syncOffers[0];
  let legacyOk = false;
  if (quick) {
    const c0 = d.label.cash;
    const ar = applySyncOffer(d, quick.id);
    legacyOk = ar.ok && d.label.cash === c0 + quick.fee;
  }
  check('旧「快速同步许可」保留兼容：r56 生成函数与 applySyncOffer 一次性买断仍正常入账，不被 r85 破坏', !!quick && legacyOk, { fee: quick?.fee });

  const d2 = setup(2020, 8514);
  const a2 = addArtist(d2, { id: 'a_adv', name: '整合歌手' });
  d2.syncOffers = [];
  delete d2.syncBusiness;
  const before = d2.rngState;
  generateSyncBriefs(d2, true);
  const afterDerived = d2.rngState;
  advanceWeek(d2);
  check('generateSyncBriefs 使用独立派生 RNG，不改变主 rngState；advanceWeek 集成旧存档自动初始化 syncBusiness 且周报无 NaN',
    before === afterDerived && !!d2.syncBusiness && Array.isArray(d2.syncBusiness.briefs) && Number.isFinite(d2.syncBusiness.totalUpfront) && Number.isFinite(d2.syncBusiness.totalBackend)
    && !/NaN/.test(JSON.stringify({ rev: d2.finance.lastWeek?.revenueTotal, up: d2.syncBusiness.totalUpfront })),
    { rngUnchanged: before === afterDerived, briefs: d2.syncBusiness?.briefs?.length, lastRev: d2.finance.lastWeek?.revenueTotal, artist: a2.id });
}

console.log(`\n==== r85 结果：${oks} PASS / ${fails} FAIL ====`);
if (fails > 0) process.exit(1);
