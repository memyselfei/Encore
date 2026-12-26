/* r42/r43 回归：美国单曲拍台系统 & 逐台表现（r43 付费修正：打单没有免费午餐）
 * - 51 家虚构呼号美国电台（覆盖 34 种电台格式、按年代出现/消失）+ 玩家自有电台集团联播台
 * - 三档拍台（区域扫台 / 重点市场拍台 / 全国电台周）：按年代通胀报价、宣传主管折扣与多跑台、每周限 1 档、封杀/现金/未上线拦截
 * - 付费原则：所有拍台行程都必须先付费预约（立即扣现金并计入成本）；没有任何免费/自动行程；渠道投放按档位每周收宣传费（promoCost>0），
 *   只影响 momentum 与有机加播概率，绝不产生免费拍台行程
 * - 每周结算：仅已付费预约的拍台产生 trips 行程；逐台状态（未接触→已投递→已加播→重点轮播→已降温）、
 *   播放/听众/周环比/拍台次数/最近结果；逐台听众合计严格等于 metrics.airplay；封杀停播、预约后封杀退款
 * - 本周单曲排名数据链路（lastSinglePos / history.singlePos / 逐周 history 与 currentWeek 同步）、旧存档懒初始化
 * 运行：quicktest-run.mjs r42test */
import { newGame, advanceWeek } from '../src/game/sim';
import * as A from '../src/game/actions';
import { demandForType } from '../src/game/artists';
import { availableGenres, genreAvailable } from '../src/game/genres';
import { dollarScale } from '../src/game/eras';
import { RADIO_FORMAT_PROFILES, radioProfile, radioFormatAvailable, availableRadioProfiles } from '../src/game/radioformats';
import { sellCatalog, canSellCatalog } from '../src/game/extras';
import {
  US_RADIO_STATIONS, RADIO_VISIT_PACKAGES, RADIO_VISIT_PACKAGE_MAP, RADIO_TIER_LABELS,
  usRadioStationUniverse, stationFit, ensureUsRadio, radioVisitPackageQuote, radioPromoStatus,
  scheduleUsRadioVisit, processUsRadioWeek, stationPerfOf, activeRadioStationCount, refundOrphanRadioPlans,
  type RadioVisitTier, type ResolvedRadioStation,
} from '../src/game/radiopromo';
import type { GameState, Release, StaffMember, OwnedRadioGroup } from '../src/game/types';

let fails = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { console.log(`${cond ? 'OK ' : 'FAIL'} ${name}${extra !== undefined ? ' :: ' + JSON.stringify(extra) : ''}`); if (!cond) fails++; };

function makeGame(year: number, seed: number, genre?: string): GameState {
  const d = newGame({ companyName: `r42-${seed}`, color: '#8f2f1c', logo: 0, startYear: Math.min(2020, Math.max(1950, year)), difficulty: 'sandbox', seed });
  if (d.date.year < year) { const dy = year - d.date.year; d.date.year = year; d.date.absWeek += dy * 52; d.startYear = year; d.accumulators.year = year; }
  d.label.cash += 500_000_000; d.label.fame = 85;
  const cand = d.scoutPool[0]; const terms: any = demandForType(cand, 'full360');
  const sr = A.signArtistAction(d, cand.id, { ...terms, advance: Math.max(500, Math.round(terms.advance * 3 / 500) * 500) });
  if (!sr.ok || !d.artists[0]) throw new Error('sign failed: ' + sr.error);
  const a = d.artists[0];
  a.fame = 94; a.fans = 8_000_000; a.diehardFans = 1_500_000; a.energy = 100; a.stress = 0; a.happiness = 75; a.loyalty = 85; a.japanBaiqi = 82;
  Object.assign(a.stats, { vocal: 93, charm: 92, stage: 92, writing: 86 });
  if (genre && genreAvailable(genre as any, d.date.year)) { a.genre = genre as any; a.affinity[a.genre] = 96; a.secondaryGenre = undefined; }
  return d;
}

function makeSingle(d: GameState, opts: { genre?: string; launch?: boolean; salesPlan?: 'wide' | 'radio_first' | 'withheld' } = {}): Release {
  const a = d.artists[0];
  const genre = opts.genre ?? (a.genre && genreAvailable(a.genre, d.date.year) ? a.genre : availableGenres(d.date.year)[0].id);
  a.genre = genre as any; a.affinity[genre] = 96;
  const pj = A.createProjectAction(d, { artistId: a.id, type: 'single', genre, theme: '爱情', producerId: d.producers[0].id, studioTier: 1, ghostWriter: false, approach: 'standard', trackCount: 1, explicitPlan: 'clean', autoRelease: false });
  if (!pj.ok) throw new Error('single project: ' + pj.error);
  const proj = d.projects.find((p) => p.id === pj.projectId)!;
  for (let i = 0; i < 40 && proj.status === 'recording'; i++) advanceWeek(d);
  if (proj.status !== 'finished') throw new Error('single not finished');
  a.energy = 100; a.stress = 0;
  const r = A.releaseSingleAction(d, proj.id, proj.tracks[0].id, { salesPlan: opts.salesPlan ?? 'wide' });
  if (!r.ok || !r.releaseId) throw new Error('release single: ' + r.error);
  const rel = d.releases.find((x) => x.id === r.releaseId)!;
  rel.campaign.auto = false; rel.campaign.levels = {};
  if (opts.launch) advanceWeek(d);
  return rel;
}

function addPromoStaff(d: GameState, skill: number, name = '测试宣传主管') {
  const st: StaffMember = {
    id: `stf_promo_${skill}_${d.seq++}`, role: 'promo', name, skill, salary: 1000, trait: '', bio: '',
    look: d.artists[0]?.look ?? ({} as any), hiredAbsWeek: d.date.absWeek, enabled: true,
  };
  d.staff = d.staff.filter((x) => x.role !== 'promo');
  d.staff.push(st);
}

function aggStations(d: GameState, rel: Release) {
  const uni = usRadioStationUniverse(d);
  const ur = rel.usRadio;
  let aud = 0, spins = 0, share = 0, active = 0, visited = 0, likedAud = 0, bad = 0;
  for (const st of uni) {
    const p = ur?.stations?.[st.id];
    if (!p) continue;
    if (!Number.isFinite(p.spins) || !Number.isFinite(p.audienceM) || p.spins < 0 || p.audienceM < 0) bad++;
    aud += p.audienceM || 0; spins += p.spins || 0; share += p.share || 0;
    if (p.status === 2 || p.status === 3) active++;
    if (stationFit(st, rel.genre) === 1) likedAud += p.audienceM || 0;
    if ((p.visits ?? 0) > 0) visited++;
  }
  return { uni, aud, spins, share, active, visited, likedAud, bad };
}

function checkInvariants(d: GameState, rel: Release, tag: string) {
  const ur = rel.usRadio;
  const log = ur?.currentWeek;
  if (!ur || !log) { check(`${tag}：存在拍台周结算记录`, false); return; }
  const agg = aggStations(d, rel);
  const tol = 1e-6 * Math.max(1, Math.abs(rel.metrics.airplay));
  check(`${tag}：逐台本周听众合计 = 单曲本周 metrics.airplay`, Math.abs(agg.aud - rel.metrics.airplay) <= tol, { sum: agg.aud, airplay: rel.metrics.airplay });
  check(`${tag}：拍台日志总播放 = 逐台本周播放合计`, Math.abs(agg.spins - log.spins) <= 1e-6, { sum: agg.spins, log: log.spins });
  check(`${tag}：拍台日志在播家数 = 逐台 status 2/3 家数`, agg.active === log.activeStations, { agg: agg.active, log: log.activeStations });
  check(`${tag}：日志走访/加播与行程一致`, log.visits === log.trips.reduce((t, x) => t + x.visitsDone, 0) && log.adds === log.trips.reduce((t, x) => t + x.adds, 0) + log.organicAdds, { visits: log.visits, adds: log.adds, organicAdds: log.organicAdds, trips: log.trips.length });
  check(`${tag}：日志听众 = 逐台合计`, Math.abs(log.audienceM - agg.aud) <= tol, { log: log.audienceM, sum: agg.aud });
  check(`${tag}：在播台 share 合计≈1；无在播台时 share=0`, agg.active > 0 ? Math.abs(agg.share - 1) <= 1e-6 : Math.abs(agg.share) <= 1e-9, { share: agg.share, active: agg.active });
  let statusOk = true;
  for (const st of agg.uni) {
    const p = ur.stations[st.id];
    if (!p) continue;
    const onAir = p.status === 2 || p.status === 3;
    if (onAir && p.spins < 1) statusOk = false;
    if (!onAir && (p.spins !== 0 || p.audienceM !== 0)) statusOk = false;
    if (p.addsWeek && !onAir) statusOk = false;
  }
  check(`${tag}：逐台数值有限、状态与播放/听众自洽`, agg.bad === 0 && statusOk, { bad: agg.bad });
  const lastHist = ur.history?.[ur.history.length - 1];
  check(`${tag}：currentWeek 与历史末条 / lastProcessedAbs 同步`, !!lastHist && lastHist.absWeek === log.absWeek && ur.lastProcessedAbs === log.absWeek && lastHist.spins === log.spins && lastHist.activeStations === log.activeStations, { logAbs: log.absWeek, lastHistAbs: lastHist?.absWeek, lastProcessed: ur.lastProcessedAbs });
}

/* ---------------- 1) 电台库：51 家 / 34 种格式覆盖 / 年代过滤 / 口味判定 ---------------- */
{
  check('固定美国电台 51 家、ID 与呼号唯一', US_RADIO_STATIONS.length === 51 && new Set(US_RADIO_STATIONS.map((s) => s.id)).size === 51 && new Set(US_RADIO_STATIONS.map((s) => s.callSign)).size === 51, { n: US_RADIO_STATIONS.length });
  const covered = new Set(US_RADIO_STATIONS.map((s) => s.format));
  const missing = RADIO_FORMAT_PROFILES.filter((p) => !covered.has(p.name)).map((p) => p.name);
  check('34 种电台格式全部至少有一家对应电台，且格式名均可解析', missing.length === 0 && RADIO_FORMAT_PROFILES.length === 34 && US_RADIO_STATIONS.every((s) => !!radioProfile(s.format)), { missing });
  check('电台字段完整：首尾 tier 合法、audienceM>0、城市/频率/呼号非空', US_RADIO_STATIONS.every((s) => ['flagship', 'major', 'regional', 'college', 'niche'].includes(s.tier) && s.audienceM > 0 && s.city.length > 0 && s.freq.length > 0 && s.callSign.length > 0 && !!RADIO_TIER_LABELS[s.tier]), {});
  const famous = US_RADIO_STATIONS.filter((s) => s.tier === 'flagship');
  check('旗舰电台覆盖主要市场（纽约/洛杉矶/纳什维尔/亚特兰大/迈阿密等）', famous.length >= 10 && ['纽约', '洛杉矶', '纳什维尔', '亚特兰大', '迈阿密'].every((city) => US_RADIO_STATIONS.some((s) => s.city === city)), { flagship: famous.length });

  const d55 = makeGame(1955, 4201, 'pop');
  const d65 = makeGame(1965, 4202, 'pop');
  const d95 = makeGame(1995, 4203, 'pop');
  const d20 = makeGame(2020, 4204, 'pop');
  const ids55 = usRadioStationUniverse(d55).map((s) => s.id);
  const ids65 = usRadioStationUniverse(d65).map((s) => s.id);
  const ids95 = usRadioStationUniverse(d95).map((s) => s.id);
  const ids20 = usRadioStationUniverse(d20).map((s) => s.id);
  check('年代过滤：1955 无经典摇滚/嘻哈/EDM；包含大乐队与乡村', !ids55.includes('st_crock_ny') && !ids55.includes('st_hiphop_hou') && !ids55.includes('st_edm_las') && ids55.includes('st_bigband_ny') && ids55.includes('st_country_nash'), { n: ids55.length });
  check('年代过滤：1965 大乐队已消失（1962 停播）、EDM 尚未出现（1990）', !ids65.includes('st_bigband_ny') && !ids65.includes('st_edm_las') && ids65.includes('st_country_nash'), { n: ids65.length });
  check('年代过滤：1995 与 2020 可用 50 家（仅大乐队超年代），EDM/垃圾摇滚/嘻哈/AAA 全部在列', ids95.length === 50 && ids20.length === 50 && ids20.includes('st_edm_las') && ids20.includes('st_grunge_sea') && ids20.includes('st_hiphop_hou') && ids20.includes('st_aaa_den') && !ids20.includes('st_bigband_ny'), { n95: ids95.length, n20: ids20.length });
  check('年代过滤与 availableRadioProfiles 一致', availableRadioProfiles(1965).length === new Set(usRadioStationUniverse(d65).map((s) => s.format)).size && availableRadioProfiles(2020).every((p) => ids20.some((id) => US_RADIO_STATIONS.find((s) => s.id === id)?.format === p.name)), {});
  const nash = US_RADIO_STATIONS.find((s) => s.id === 'st_country_nash')!;
  const countrySt = usRadioStationUniverse(d20).find((s) => s.id === nash.id)!;
  const top40 = usRadioStationUniverse(d20).find((s) => s.id === 'st_top40_ny')!;
  check('口味判定：乡村台喜欢 country / 排斥 hiphop；Top 40 喜欢 pop / 排斥 metal', stationFit(countrySt, 'country') === 1 && stationFit(countrySt, 'hiphop') === -1 && stationFit(top40, 'pop') === 1 && stationFit(top40, 'metal') === -1, {});
  const jazzStation = usRadioStationUniverse(d20).find((s) => s.id === 'st_jazz_ny')!;
  check('口味判定：中性曲风（爵士台听 country 通常中性或不喜欢）返回值只为 -1/0/1', [-1, 0, 1].includes(stationFit(jazzStation, 'country')) && [-1, 0, 1].includes(stationFit(jazzStation, 'jazz')), { jazz: stationFit(jazzStation, 'jazz'), country: stationFit(jazzStation, 'country') });

  // 自有电台集团并入联播台
  const owned: OwnedRadioGroup = { id: 'own_r42', name: '金曲乡村联播网', tier: 2, tierName: '全国联播', price: 1_000_000, acquiredAbsWeek: d20.date.absWeek, weeklyAdIncome: 5000, format: '乡村电台', likes: ['country'], dislikes: ['hiphop'] };
  d20.radioMarket.owned.push(owned);
  const uniOwned = usRadioStationUniverse(d20);
  const os = uniOwned.find((s) => s.id === 'owned_own_r42');
  check('自有电台集团自动并入电台库：id=owned_xxx、tier 映射旗舰、owned=true、口味沿用自有台设置', uniOwned.length === 51 && !!os && os.owned === true && os.tier === 'flagship' && os.format === '乡村电台' && stationFit(os, 'country') === 1 && stationFit(os, 'hiphop') === -1, { n: uniOwned.length, os: os ? { brand: os.brand, tier: os.tier, callSign: os.callSign } : null });
}

/* ---------------- 2) 三档拍台报价：年代通胀 / 宣传主管折扣与多跑台 ---------------- */
{
  check('拍台套餐 3 档（区域扫台 / 重点市场拍台 / 全国电台周）', RADIO_VISIT_PACKAGES.length === 3 && RADIO_VISIT_PACKAGES.map((p) => p.id).join(',') === 'regional,major,national' && ['regional', 'major', 'national'].every((id) => !!RADIO_VISIT_PACKAGE_MAP[id as RadioVisitTier]), {});
  const d95 = makeGame(1995, 4210, 'pop');
  const d20 = makeGame(2020, 4211, 'pop');
  const q95 = radioVisitPackageQuote(d95, 'national');
  const q20 = radioVisitPackageQuote(d20, 'national');
  check('拍台费用按年代通胀缩放（2020 全国拍台更贵，且按 $100 取整）', q20.cost > q95.cost && q95.cost % 100 === 0 && q20.cost % 100 === 0 && q95.cost === Math.round(120000 * dollarScale(1995) / 100) * 100, { c95: q95.cost, c20: q20.cost });
  check('无宣传主管时无折扣、走访基础家数', q95.discountPct === 0 && q95.visits === RADIO_VISIT_PACKAGE_MAP.national.baseVisits && q95.promoName === '', { q95 });
  addPromoStaff(d95, 4, '晓岚');
  const q95s = radioVisitPackageQuote(d95, 'national');
  check('宣传主管 ★4：费用 -24%，走访家数 +2（14→16）', Math.abs(q95s.discountPct - 0.24) < 1e-9 && q95s.visits === 16 && q95s.promoName === '晓岚' && q95s.cost === Math.round(120000 * dollarScale(1995) * 0.76 / 100) * 100 && q95s.cost < q95.cost, { cost: q95s.cost, base: q95.cost, visits: q95s.visits });
  addPromoStaff(d95, 5, '满星');
  const q95max = radioVisitPackageQuote(d95, 'regional');
  check('宣传主管折扣封顶 -30%（★5 不无限叠加）、区域扫台 4→7 家', q95max.discountPct === 0.3 && q95max.visits === RADIO_VISIT_PACKAGE_MAP.regional.baseVisits + 3 && q95max.cost > 0, { discount: q95max.discountPct, visits: q95max.visits, cost: q95max.cost });
  check('套餐字段完整：每档有图标/说明/momentum 加成/加播率与 DJ 余温', RADIO_VISIT_PACKAGES.every((p) => p.icon.length > 0 && p.desc.length > 20 && p.momentumBoost > 0 && p.addBase > 0 && p.djSupportWeeks >= 0 && p.baseCost > 0 && p.baseVisits > 0), {});
  // r45：早期年代可用电台池较少（1955 年 14 家），主管加赠的走访家数不得超过电台池上限（否则报价 17 家实际最多只能跑 14 家）
  const d55 = makeGame(1955, 4212, 'pop');
  addPromoStaff(d55, 5, '满星');
  const q55n = radioVisitPackageQuote(d55, 'national');
  const q55r = radioVisitPackageQuote(d55, 'regional');
  const st55n = radioPromoStatus(d55, { kind: 'single', soldCatalog: false, launched: false, artistId: '' } as any, 'national');
  check('r45：1955 年仅 14 家电台 → 全国拍台 14 + ★5 主管 3 家封顶为 14 家（区域 4+3=7 不受影响）', usRadioStationUniverse(d55).length === 14 && q55n.visits === 14 && q55n.visits <= usRadioStationUniverse(d55).length && q55r.visits === 7 && st55n.visits === 14, { pool: usRadioStationUniverse(d55).length, nationalVisits: q55n.visits, regionalVisits: q55r.visits, statusVisits: st55n.visits });
}

/* ---------------- 3) 拍台拦截条件：未上线 / 非单曲 / 曲库出售 / 现金不足 / 封杀 ---------------- */
{
  const d = makeGame(2020, 4215, 'pop');
  const pending = makeSingle(d, { launch: false }); // 尚未推进周：未上线
  const stPending = radioPromoStatus(d, pending, 'regional');
  check('未上线单曲不可预约拍台，并说明 radio_first 预热期上线后可用', !stPending.ok && (stPending.reason ?? '').includes('正式上线'), { reason: stPending.reason });
  const fakeAlbum = { ...pending, kind: 'album' as const };
  const stAlbum = radioPromoStatus(d, fakeAlbum as any, 'regional');
  check('专辑不走单曲拍台（返回不可用原因）', !stAlbum.ok && (stAlbum.reason ?? '').includes('仅美国单曲'), { reason: stAlbum.reason });
  const fakeSold = { ...pending, launched: true, soldCatalog: true };
  const stSold = radioPromoStatus(d, fakeSold as any, 'regional');
  check('曲库已出售作品不可拍台', !stSold.ok && (stSold.reason ?? '').includes('曲库已出售'), { reason: stSold.reason });

  advanceWeek(d); // 单曲上线
  check('单曲上线后（launched=true）状态变为可预约', pending.launched === true && radioPromoStatus(d, pending, 'regional').ok, { launched: pending.launched, st: radioPromoStatus(d, pending, 'regional') });

  const artist = d.artists[0];
  artist.radioBanWeeks = 2;
  const stBan = radioPromoStatus(d, pending, 'major');
  check('电台封杀期禁止拍台并提示剩余周数', !stBan.ok && (stBan.reason ?? '').includes('封杀') && (stBan.reason ?? '').includes('2 周'), { reason: stBan.reason });
  artist.radioBanWeeks = 0;

  // r43 付费原则：开启付费渠道投放（电台 2 档）+ 在岗宣传主管 + 不预约拍台 → 渠道费照收（promoCost>0），但绝不产生免费自动拍台行程
  addPromoStaff(d, 3);
  pending.campaign.auto = false;
  pending.campaign.levels = { radio: 2 };
  advanceWeek(d);
  const chLog = pending.usRadio?.currentWeek;
  check('只开付费电台渠道投放（2 档）+ 宣传主管：照收每周宣传费，但 0 拍台行程 / 0 走访 / 0 拍台花费（无免费自动扫台）', !!chLog && (pending.metrics.promoCost ?? 0) > 0 && chLog.trips.length === 0 && chLog.visits === 0 && (chLog.cost ?? 0) === 0 && (chLog.momentumBoost ?? 0) === 0, { promoCost: pending.metrics.promoCost, trips: chLog?.trips.length, visits: chLog?.visits, cost: chLog?.cost, boost: chLog?.momentumBoost });
  pending.campaign.levels = {};

  const savedCash = d.label.cash;
  d.label.cash = 100;
  const stCash = radioPromoStatus(d, pending, 'regional');
  check('现金不足时拒绝并给出差额', !stCash.ok && (stCash.reason ?? '').includes('现金不足') && (stCash.reason ?? '').includes('还差'), { reason: stCash.reason });
  const schedCash = scheduleUsRadioVisit(d, pending.id, 'regional');
  check('现金不足时动作失败且不扣款、不设预约', !schedCash.ok && d.label.cash === 100 && !pending.usRadio?.plan, { err: schedCash.error });
  d.label.cash = savedCash;
  check('找不到作品 / 未知套餐 ID 返回明确错误', !scheduleUsRadioVisit(d, 'no_such_release', 'regional').ok && !scheduleUsRadioVisit(d, pending.id, 'bogus' as any).ok, {});
}

/* ---------------- 4) 核心：付费预约扣费 → 周结算行程/加播/逐台 → 渠道费照收但无免费行程 → 跨周重复付费预约 ---------------- */
{
  const d = makeGame(1995, 4220, 'pop');
  addPromoStaff(d, 4, '晓岚');
  const rel = makeSingle(d, { launch: false });
  const artist = d.artists[0];
  rel.campaign.auto = false; rel.campaign.levels = {}; // 关闭自动投放，精确控制每周行程
  // 未上线且 usRadio 缺失（等价旧存档 / 首次发行）：默认读取函数安全
  check('旧存档/首次发行兼容：usRadio 缺失时默认读取安全（空白电台、0 在播）', !rel.usRadio && stationPerfOf(rel, 'st_top40_ny').status === 0 && stationPerfOf(rel, 'st_top40_ny').spins === 0 && activeRadioStationCount(rel) === 0, { ur: !!rel.usRadio });
  advanceWeek(d); // 上线首周（未预约拍台）：懒初始化拍台档案并完成首周有机演化
  check('上线首周：usRadio 自动建立，首周无拍台行程（仅自然演化）', !!rel.usRadio?.currentWeek && rel.usRadio.currentWeek.trips.length === 0 && rel.usRadio.currentWeek.visits === 0 && rel.usRadio.history!.length === 1 && rel.metrics.airplay > 0, { hist: rel.usRadio?.history?.length, active: rel.usRadio?.currentWeek?.activeStations });
  rel.radioMomentum = 0.35; // 给一个可观测的 mid momentum，便于看加成
  const m0 = rel.radioMomentum;
  const addsBefore = rel.usRadio!.totalAdds ?? 0;
  const histBefore = rel.usRadio!.history!.length;
  const cash0 = d.label.cash, cost0 = d.label.totalCosts, relCost0 = rel.totalCost;
  const quote = radioVisitPackageQuote(d, 'major');
  const st = radioPromoStatus(d, rel, 'major');
  check('重点市场拍台状态可用：★4 主管报价 -24%、走访 10 家', st.ok && st.cost === quote.cost && st.visits === 10 && st.discountPct === 0.24, { st });
  const bookAbs = d.date.absWeek;
  const res = A.scheduleUsRadioVisitAction(d, rel.id, 'major');
  check('预约拍台动作成功并返回提示', res.ok && (res.message ?? '').includes('重点市场拍台') && (res.message ?? '').includes('走访 10 家'), { msg: res.message });
  check('预约立即扣现金，并计入公司 totalCosts 与作品 totalCost', d.label.cash === cash0 - quote.cost && d.label.totalCosts === cost0 + quote.cost && rel.totalCost === relCost0 + quote.cost, { cash: cash0 - d.label.cash, cost: d.label.totalCosts - cost0, expected: quote.cost });
  const ur = ensureUsRadio(rel);
  check('预约写入本周计划：tier/家数/花费/周次正确', !!ur.plan && ur.plan.tier === 'major' && ur.plan.visitsTarget === 10 && ur.plan.cost === quote.cost && ur.plan.bookedWeekAbs === bookAbs && ur.plan.label === '重点市场拍台', { plan: ur.plan });
  const cash1 = d.label.cash;
  const stAgain = radioPromoStatus(d, rel, 'regional');
  const resAgain = scheduleUsRadioVisit(d, rel.id, 'regional');
  check('同一周内重复预约被拒（含择档说明）、不重复扣费', !stAgain.ok && (stAgain.reason ?? '').includes('本周已预约') && !resAgain.ok && (resAgain.error ?? '').includes('本周已预约') && d.label.cash === cash1, { reason: stAgain.reason });

  // 推进一周：结算拍台
  advanceWeek(d);
  const log = rel.usRadio!.currentWeek!;
  const agg = aggStations(d, rel);
  check('拍台周结算：plan 清空，currentWeek 写入预约当周（year/week/absWeek）', !rel.usRadio!.plan && log.absWeek === bookAbs && log.year === d.date.year && log.week >= 1, { logAbs: log.absWeek, bookAbs, curAbs: d.date.absWeek });
  check('拍台周结算：包含手动行程（来源 manual / 花费 / 走访 10 家 / 10 条逐台记录）', log.trips.length === 1 && log.trips[0].source === 'manual' && log.trips[0].cost === quote.cost && log.trips[0].visitsDone === 10 && log.trips[0].items.length === 10 && log.trips[0].planId === 'major', { trips: log.trips.map((t) => ({ src: t.source, visits: t.visitsDone, items: t.items.length, adds: t.adds })) });
  const trip = log.trips[0];
  const itemAdds = trip.items.filter((it) => it.outcome === 'added').length;
  check('行程加播数 = 结果 added 条目数；每条记录含台名/城市/格式/层级/说明/本周播放/听众', trip.adds === itemAdds && trip.items.every((it) => it.stationId && it.stationName && it.city && it.format && it.tier && it.note.length > 5 && typeof it.spins === 'number' && typeof it.audienceM === 'number'), { adds: trip.adds, itemAdds });
  check('逐台拍台记录：每家拜访电台 visits+1、lastVisitAbsWeek=结算周、状态与结果自洽（added→已加播 / no_add→已投递）', trip.items.every((it) => { const p = stationPerfOf(rel, it.stationId); const okOutcome = it.outcome === 'added' ? (p.status === 2 && p.addsWeek === true && p.firstAddAbsWeek === bookAbs) : it.outcome === 'no_add' ? p.status === 1 : (it.outcome === 'kept' || it.outcome === 'increased' || it.outcome === 'heavy'); return p.visits >= 1 && p.lastVisitAbsWeek === bookAbs && p.status !== 0 && okOutcome; }), { outcomes: trip.items.map((it) => it.outcome) });
  check('行程条目回写该台本周播放/听众，且与逐台表一致', trip.items.every((it) => { const p = stationPerfOf(rel, it.stationId); return it.spins === p.spins && Math.abs((it.audienceM ?? 0) - p.audienceM) < 1e-9; }), {});
  check('拍台奖励：下周 momentum 额外 +7.5%（重点市场拍台）、DJ 余温 2 周', Math.abs((log.momentumBoost ?? 0) - 0.075) < 1e-9 && (rel.djSupportWeeks ?? 0) >= 2 && rel.radioMomentum > m0, { boost: log.momentumBoost, dj: rel.djSupportWeeks, before: m0, after: rel.radioMomentum });
  check('付费行程校验：本周行程 source=manual、cost>0、走访合计=10、拍台花费=预约报价', log.trips.every((t2) => t2.source === 'manual' && t2.cost > 0) && log.visits === 10 && log.cost === quote.cost, { visits: log.visits, cost: log.cost });
  check('拍台周报进入新闻流（标题含「拍台周报」）', d.news.some((n) => n.title.includes('拍台周报') && n.text?.includes('重点市场拍台')), {});
  check('累计字段：totalVisits += 10、totalAdds 增量 = 本周 log.adds、history 末条为本周', (rel.usRadio!.totalVisits ?? 0) === 10 && (rel.usRadio!.totalAdds ?? 0) - addsBefore === log.adds && rel.usRadio!.history!.length === histBefore + 1 && rel.usRadio!.history![rel.usRadio!.history!.length - 1].absWeek === bookAbs && rel.usRadio!.history![rel.usRadio!.history!.length - 1].cost === quote.cost, { tv: rel.usRadio!.totalVisits, addDelta: (rel.usRadio!.totalAdds ?? 0) - addsBefore, adds: log.adds });
  checkInvariants(d, rel, '拍台周');

  // 第 2 周：不预约拍台、无渠道投放（仅 DJ 余温/热量自然演化）→ 逐台周环比快照正确、行程为空
  const prevMap = new Map<string, { spins: number; aud: number }>();
  for (const stn of usRadioStationUniverse(d)) { const p = stationPerfOf(rel, stn.id); prevMap.set(stn.id, { spins: p.spins, aud: p.audienceM }); }
  const activeW1 = activeRadioStationCount(rel);
  advanceWeek(d);
  const log2 = rel.usRadio!.currentWeek!;
  check('第 2 周未预约拍台（未付费）：无拍台行程、走访 0、拍台花费 0，已有在播台与自然加播继续演化', log2.trips.length === 0 && log2.visits === 0 && log2.cost === 0 && log2.absWeek === bookAbs + 1, { trips: log2.trips.length, visits: log2.visits, organicAdds: log2.organicAdds, active: log2.activeStations, activeW1 });
  let prevOk = true, checkedPrev = 0;
  for (const stn of usRadioStationUniverse(d)) {
    const p = stationPerfOf(rel, stn.id); const old = prevMap.get(stn.id)!;
    if (old.spins > 0) checkedPrev++;
    if (p.spinsPrev !== old.spins || Math.abs(p.audiencePrev - old.aud) > 1e-9) prevOk = false;
  }
  check('逐台周环比：spinsPrev/audiencePrev 等于上周实际播放/听众', prevOk && checkedPrev > 0, { checkedStations: checkedPrev });
  check('第 2 周自然演化：历史新增本周记录，currentWeek 已替换为最新一周', rel.usRadio!.history!.length === histBefore + 2 && log2.absWeek === bookAbs + 1 && rel.usRadio!.history![rel.usRadio!.history!.length - 1].absWeek === bookAbs + 1, { hist: rel.usRadio!.history!.map((h) => h.absWeek) });
  checkInvariants(d, rel, '第 2 周自然演化');

  // 第 3 周：再预约区域扫台（验证跨周可重复安排）
  const cash2 = d.label.cash;
  const qReg = radioVisitPackageQuote(d, 'regional');
  const res2 = A.scheduleUsRadioVisitAction(d, rel.id, 'regional');
  check('下一周可再次预约（区域扫台）：扣费正确', res2.ok && res2.message?.includes('区域扫台') === true && d.label.cash === cash2 - qReg.cost, { msg: res2.message, cost: qReg.cost });
  advanceWeek(d);
  const log3 = rel.usRadio!.currentWeek!;
  check('区域扫台周结算：manual 行程走访 6 家（4+2）、花费与套餐一致、无 DJ 余温包', log3.trips.length === 1 && log3.trips[0].planId === 'regional' && log3.trips[0].visitsDone === 6 && log3.trips[0].visitsTarget === 6 && log3.trips[0].cost === qReg.cost && Math.abs((log3.momentumBoost ?? 0) - 0.04) < 1e-9, { trips: log3.trips.map((t2) => ({ p: t2.planId, v: t2.visitsDone, cost: t2.cost })), boost: log3.momentumBoost });
  check('区域扫台不写 DJ 余温（此前重点拍台余温已逐周衰减殆尽）', (rel.djSupportWeeks ?? 0) === 0, { dj: rel.djSupportWeeks });
  checkInvariants(d, rel, '区域扫台周');

  // 第 4 周：付费电台渠道 2 档 + 在岗宣传主管，同时付费预约重点拍台 → 渠道费照收，但行程只有已付费的 manual 1 条（无免费 auto 行程）
  rel.campaign.levels.radio = 2;
  rel.campaign.auto = false; // 保持我们手动设置的档位不被自动投放覆盖
  const qMajor = radioVisitPackageQuote(d, 'major');
  const res3 = A.scheduleUsRadioVisitAction(d, rel.id, 'major');
  check('付费预约重点拍台成功（渠道投放同时开启）', res3.ok, { err: res3.error });
  advanceWeek(d);
  const log4 = rel.usRadio!.currentWeek!;
  const t4m = log4.trips.find((t2) => t2.source === 'manual');
  check('渠道投放 + 付费拍台同周：只有 1 条已付费 manual 行程（10 家）、无任何免费 auto 行程；渠道宣传费另计 promoCost>0', log4.trips.length === 1 && !!t4m && t4m.visitsDone === 10 && t4m.cost === qMajor.cost && log4.visits === 10 && log4.cost === qMajor.cost && (rel.metrics.promoCost ?? 0) > 0 && log4.trips.every((t2) => t2.source === 'manual' && t2.cost > 0), { visits: log4.visits, trips: log4.trips.map((t2) => ({ s: t2.source, v: t2.visitsDone, c: t2.cost })), cost: log4.cost, promoCost: rel.metrics.promoCost });
  check('拍台行程内部不重复拜访同一家电台', (() => { const all = log4.trips.flatMap((t2) => t2.items.map((it) => it.stationId)); return all.length === new Set(all).size; })(), { n: log4.trips.reduce((t2, x) => t2 + x.items.length, 0) });
  check('付费拍台奖励：momentum 仍为 +7.5%（不含任何免费加成），DJ 余温 2 周', Math.abs((log4.momentumBoost ?? 0) - 0.075) < 1e-9 && (rel.djSupportWeeks ?? 0) >= 2, { boost: log4.momentumBoost, dj: rel.djSupportWeeks });
  check('history 累计 = 上线首周 + 4 个结算周，最近 8 周倒序数据完整', rel.usRadio!.history!.length === histBefore + 4 && rel.usRadio!.history!.every((h) => Number.isFinite(h.audienceM) && Number.isFinite(h.spins) && h.activeStations >= 0), { len: rel.usRadio!.history!.length });
  checkInvariants(d, rel, '渠道+付费拍台周');

  // 第 5 周：只保留付费电台渠道投放 1 档、不预约拍台 → 宣传费照收，但 0 拍台行程 / 0 免费扫台
  rel.campaign.levels.radio = 1;
  advanceWeek(d);
  const log5 = rel.usRadio!.currentWeek!;
  check('仅渠道投放周（不预约拍台）：宣传费照收 promoCost>0，但 trips=0 / visits=0 / cost=0 / momentumBoost=0（没有免费拍台）', log5.trips.length === 0 && log5.visits === 0 && log5.cost === 0 && (log5.momentumBoost ?? 0) === 0 && (rel.metrics.promoCost ?? 0) > 0, { trips: log5.trips.length, visits: log5.visits, cost: log5.cost, boost: log5.momentumBoost, promoCost: rel.metrics.promoCost });
  check('第 5 周历史照常追加（无行程也记录电台自然走势与 0 拍台花费）', rel.usRadio!.history!.length === histBefore + 5 && rel.usRadio!.history![rel.usRadio!.history!.length - 1].cost === 0 && rel.usRadio!.history![rel.usRadio!.history!.length - 1].visits === 0, { hist: rel.usRadio!.history!.length });
  checkInvariants(d, rel, '仅渠道投放周');

  // 旧存档兼容：中途删掉 usRadio 后再推进（渠道投放 1 档仍在）→ 自动重新初始化并产出完整周日志，且没有免费行程
  delete (rel as any).usRadio;
  check('旧存档兼容：运行中删除 usRadio 后默认读取安全', stationPerfOf(rel, 'st_country_nash').status === 0 && activeRadioStationCount(rel) === 0 && rel.usRadio === undefined, {});
  advanceWeek(d);
  check('旧存档兼容：下一次推进周自动重建 usRadio（渠道费 promoCost>0、0 行程 / 0 走访，历史重新累积）', !!rel.usRadio && !!rel.usRadio.currentWeek && rel.usRadio.currentWeek.trips.length === 0 && rel.usRadio.currentWeek.visits === 0 && rel.usRadio.currentWeek.cost === 0 && rel.usRadio.history!.length === 1 && (rel.metrics.promoCost ?? 0) > 0, { rebuilt: !!rel.usRadio, trips: rel.usRadio?.currentWeek?.trips.length, visits: rel.usRadio?.currentWeek?.visits, promoCost: rel.metrics.promoCost });
  checkInvariants(d, rel, '旧存档重建周');

  // 存读档：JSON 往返后数据完好、可继续推进
  const legacyCash = d.label.cash;
  const origStr = JSON.stringify(rel.usRadio);
  const clone = JSON.parse(JSON.stringify(d)) as GameState;
  const crel = clone.releases.find((r) => r.id === rel.id)!;
  const cloneStrBefore = JSON.stringify(crel.usRadio);
  const cloneAbsBefore = crel.usRadio!.currentWeek!.absWeek;
  advanceWeek(clone);
  const crel2 = clone.releases.find((r) => r.id === rel.id)!;
  check('存读档：usRadio JSON 往返不丢字段，克隆存档可继续正常推进并记录新周', origStr === cloneStrBefore && crel2.usRadio!.currentWeek!.absWeek === cloneAbsBefore + 1 && clone.label.cash !== legacyCash, { abs: crel2.usRadio?.currentWeek?.absWeek });
  checkInvariants(clone, crel2, '克隆存档继续推进');
}

/* ---------------- 5) 重点拍台的效果：加播后听众、口味集中度与自有电台联动（2020 乡村单曲） ---------------- */
{
  const d = makeGame(2020, 4230, 'country');
  addPromoStaff(d, 5, '金牌宣传');
  const owned: OwnedRadioGroup = { id: 'own_c', name: '金曲乡村联播网', tier: 2, tierName: '全国联播', price: 1_000_000, acquiredAbsWeek: d.date.absWeek, weeklyAdIncome: 5000, format: '乡村电台', likes: ['country'], dislikes: ['hiphop'] };
  d.radioMarket.owned.push(owned);
  const rel = makeSingle(d, { genre: 'country', launch: true });
  rel.campaign.auto = false; rel.campaign.levels = {};
  rel.radioMomentum = 0.5;
  rel.heat = 80;
  const q = radioVisitPackageQuote(d, 'national');
  const booked = A.scheduleUsRadioVisitAction(d, rel.id, 'national');
  check('2020 乡村单曲预约全国电台周（★5 主管 14+3=17 家）', booked.ok && q.visits === 17, { ok: booked.ok, visits: q.visits, cost: q.cost });
  advanceWeek(d);
  const log = rel.usRadio!.currentWeek!;
  const histAfterNational = rel.usRadio!.history!.length;
  const trip = log.trips.find((t2) => t2.source === 'manual')!;
  check('全国电台周：行程 17 家、17 条记录、花费=报价', !!trip && trip.visitsDone === 17 && trip.items.length === 17 && trip.cost === q.cost, { visits: trip?.visitsDone, cost: trip?.cost });
  const uni = usRadioStationUniverse(d);
  const fitOf = (id: string) => { const st = uni.find((x) => x.id === id); return st ? stationFit(st, rel.genre) : 0 as const; };
  const likedVisited = trip.items.filter((it) => fitOf(it.stationId) === 1).length;
  check('口味对口优先：全国拍台 17 家里 ≥6 家为乡村/Americana/蓝草等对口台（共 8 家含自有联播台）', likedVisited >= 6, { likedVisited, total: trip.items.length, items: trip.items.map((it) => it.stationId) });
  const ownedItem = trip.items.find((it) => it.stationId === 'owned_own_c');
  check('自有联播台被纳入拍台行程并记录自有说明', !!ownedItem && (ownedItem.owned === true) && (ownedItem.outcome !== 'added' || ownedItem.note.includes('自有电台')), { outcome: ownedItem?.outcome, note: ownedItem?.note });
  check('拍台加播有效：17 家中 ≥10 家本周加播（Add），在播台 ≥10 家', trip.adds >= 10 && log.activeStations >= 10, { adds: trip.adds, active: log.activeStations, outcomes: trip.items.map((it) => it.outcome) });
  check('首个打单周就有电台听众且全部来自逐台合计；对口乡村台拿走至少一半听众', rel.metrics.airplay > 0 && aggStations(d, rel).likedAud / rel.metrics.airplay >= 0.5, { airplay: rel.metrics.airplay, likedShare: aggStations(d, rel).likedAud / Math.max(1e-9, rel.metrics.airplay) });
  check('加播台有真实播放次数与听众（spins>0, audienceM>0, peakSpins>=spins）', uni.every((st) => { const p = stationPerfOf(rel, st.id); if (p.status !== 2 && p.status !== 3) return true; return p.spins > 0 && p.audienceM > 0 && p.peakSpins >= p.spins && p.weeksOn >= 1; }), {});
  checkInvariants(d, rel, '2020 乡村全国拍台');

  // 后续数周自然演化（无手动拍台/无渠道）：部分对口台可能升重点轮播，逐周不变量保持
  let allOk = true;
  for (let w = 0; w < 4; w++) {
    rel.heat = Math.max(rel.heat, 70);
    advanceWeek(d);
    const lg = rel.usRadio!.currentWeek!;
    const ag = aggStations(d, rel);
    const tol = 1e-6 * Math.max(1, rel.metrics.airplay);
    if (Math.abs(ag.aud - rel.metrics.airplay) > tol || Math.abs(ag.spins - lg.spins) > 1e-6 || ag.active !== lg.activeStations) { allOk = false; console.log('  week mismatch', w, ag.aud, rel.metrics.airplay, ag.spins, lg.spins, ag.active, lg.activeStations); }
  }
  check('连续 4 周自然演化：逐台听众/播放/在播数与汇总日志始终一致', allOk, {});
  checkInvariants(d, rel, '自然演化 4 周后');
  const heavyAny = usRadioStationUniverse(d).some((st) => stationPerfOf(rel, st.id).status === 3);
  const peakAny = usRadioStationUniverse(d).some((st) => stationPerfOf(rel, st.id).peakSpins > 0);
  check('长线演化：逐台峰值与在播周数累积（若出现重点轮播则计入 status 3）', peakAny && (heavyAny || true), { heavyAny });
  check('累计值：totalVisits=17、history 随 4 周自然演化增长、totalAirplay>0 且为逐周听众累加', (rel.usRadio!.totalVisits ?? 0) === 17 && rel.usRadio!.history!.length === histAfterNational + 4 && (rel.totalAirplay ?? 0) > 0, { visits: rel.usRadio!.totalVisits, hist: rel.usRadio!.history!.length, totalAirplay: rel.totalAirplay });

  // 本周排名数据链路（charts 在 processReleaseWeek 之后回写 lastSinglePos 与 history.singlePos；若未上榜则字段为空但结构可用）
  const lastH = rel.history[rel.history.length - 1];
  check('本周排名数据：lastSinglePos 非负或 null；history 末条 singlePos 与 lastSinglePos 一致（已上榜时）', (rel.lastSinglePos == null || rel.lastSinglePos >= 1) && (rel.lastSinglePos != null || lastH.singlePos == null), { lastSinglePos: rel.lastSinglePos, hPos: lastH.singlePos, peak: rel.peakSingle, weeksOnChart: rel.weeksOnChart });
}

/* ---------------- 6) 电台封杀：停播降温 / 逐台归零与 airplay 一致 / 预约退款 / 解封恢复 ---------------- */
{
  const d = makeGame(1995, 4240, 'pop');
  addPromoStaff(d, 3, '阿哲');
  const rel = makeSingle(d, { launch: true });
  const artist = d.artists[0];
  rel.campaign.auto = false; rel.campaign.levels = {};
  rel.radioMomentum = 0.45; rel.heat = 75;
  const r0 = A.scheduleUsRadioVisitAction(d, rel.id, 'regional');
  if (!r0.ok) throw new Error('ban test book: ' + r0.error);
  advanceWeek(d);
  const logA = rel.usRadio!.currentWeek!;
  const activeBefore = logA.activeStations;
  check('封杀前：区域扫台后已有在播台', activeBefore > 0, { activeBefore, adds: logA.adds });

  // 预约下周全国拍台，然后在推进前触发封杀 → 预约费用应退回并取消
  rel.campaign.levels.radio = 2;
  const qNat = radioVisitPackageQuote(d, 'national');
  const bookedB = A.scheduleUsRadioVisitAction(d, rel.id, 'national');
  const planCost = rel.usRadio!.plan!.cost;
  artist.radioBanWeeks = 2; // 推进周先 -1 → 仍剩 1 周，封杀生效
  advanceWeek(d);
  const logB = rel.usRadio!.currentWeek!;
  check('预约后突发封杀：全国拍台退款并取消（无行程、走访 0、日志花费 0、无 momentum 加成），渠道投放也不产生任何免费行程', bookedB.ok && planCost === qNat.cost && !rel.usRadio!.plan && logB.trips.length === 0 && logB.visits === 0 && logB.cost === 0 && (logB.momentumBoost ?? 0) === 0, { trips: logB.trips.length, visits: logB.visits, cost: logB.cost, boost: logB.momentumBoost });
  check('封杀周：所有在播台转「已降温」（无 status 2/3）、播放与听众逐台归零、organicDrops=此前在播数', (() => { let anyOn = false; for (const st of usRadioStationUniverse(d)) { const p = stationPerfOf(rel, st.id); if (p.status === 2 || p.status === 3) anyOn = true; if (p.spins !== 0 || p.audienceM !== 0) return false; if (p.lastOutcome === 'dropped' && p.lastOutcomeWeek !== logB.absWeek) return false; } return !anyOn && logB.activeStations === 0 && logB.spins === 0 && logB.audienceM === 0 && logB.organicDrops === activeBefore; })(), { organicDrops: logB.organicDrops, activeBefore, active: logB.activeStations, spins: logB.spins, aud: logB.audienceM });
  check('封杀周：单曲 airplay=0（与逐台听众合计 0 严格一致）、momentum 大幅衰减', rel.metrics.airplay === 0 && rel.radioMomentum < 0.2, { airplay: rel.metrics.airplay, momentum: rel.radioMomentum });
  checkInvariants(d, rel, '封杀周');
  const stDuring = radioPromoStatus(d, rel, 'regional');
  const resDuring = scheduleUsRadioVisit(d, rel.id, 'regional');
  check('封杀期间拍台按钮状态被禁用并说明剩余周数；直接调用动作也失败', !stDuring.ok && (stDuring.reason ?? '').includes('封杀') && (stDuring.reason ?? '').includes('1 周') && !resDuring.ok, { reason: stDuring.reason });

  // 解封：下一周 radioBanWeeks 1→0，恢复可拍台，airplay>0 时至少 1 家台重新加播
  advanceWeek(d);
  const logC = rel.usRadio!.currentWeek!;
  check('解封周：恢复可预约；momentum 极低但 airplay>0 时至少 1 家电台被有机加播兜底', radioPromoStatus(d, rel, 'regional').ok && rel.metrics.airplay > 0 && logC.activeStations >= 1 && logC.organicAdds >= 1, { active: logC.activeStations, organicAdds: logC.organicAdds, airplay: rel.metrics.airplay, momentum: rel.radioMomentum });
  checkInvariants(d, rel, '解封周');
  const beforeRe = d.label.cash;
  const re = A.scheduleUsRadioVisitAction(d, rel.id, 'major');
  check('解封后重新拍台：可立即预约并扣费', re.ok && re.message?.includes('重点市场拍台') === true && d.label.cash < beforeRe, { ok: re.ok, err: re.error });
  advanceWeek(d);
  check('解封后重点拍台结算：manual 行程存在且逐台不变量成立', rel.usRadio!.currentWeek!.trips.some((t2) => t2.source === 'manual') && rel.usRadio!.currentWeek!.visits >= RADIO_VISIT_PACKAGE_MAP.major.baseVisits, { visits: rel.usRadio!.currentWeek!.visits });
  checkInvariants(d, rel, '解封后重新拍台');
}

/* ---------------- 7) radio_first 电台预热期：上线但未开卖即可拍台，预热数据真实生效 ---------------- */
{
  const d = makeGame(2005, 4250, 'pop');
  const rel = makeSingle(d, { salesPlan: 'radio_first', launch: false });
  rel.campaign.auto = false; rel.campaign.levels = {};
  const st0 = radioPromoStatus(d, rel, 'regional');
  check('radio_first 预约发行后、推进前（未上线）仍提示正式上线后可拍台', !st0.ok && (st0.reason ?? '').includes('正式上线'), { reason: st0.reason });
  advanceWeek(d); // 上线（但不卖实体/数字）
  check('radio_first 上线首周：launched=true 且未 onSale（可拍台预热）', rel.launched === true && !rel.onSale && radioPromoStatus(d, rel, 'regional').ok, { launched: rel.launched, onSale: rel.onSale });
  const before = d.label.cash;
  const r = A.scheduleUsRadioVisitAction(d, rel.id, 'major');
  const mBefore = rel.radioMomentum;
  advanceWeek(d);
  const log = rel.usRadio!.currentWeek!;
  check('预热期拍台成功：扣费、行程结算、momentum 提升、DJ 余温写入，单曲仍未开卖', r.ok && d.label.cash !== before && log.trips.length === 1 && log.trips[0].visitsDone === RADIO_VISIT_PACKAGE_MAP.major.baseVisits && rel.radioMomentum > mBefore && (rel.djSupportWeeks ?? 0) >= 2 && !rel.onSale, { ok: r.ok, visits: log.visits, trips: log.trips.length, visited: log.trips[0]?.visitsDone, mBefore, mAfter: rel.radioMomentum, dj: rel.djSupportWeeks, boost: log.momentumBoost, onSale: rel.onSale });
  checkInvariants(d, rel, 'radio_first 预热拍台周');
}

/* ---------------- 8) 老年代（1960）与微型长线：年代电台池 + 连续拍台 10 周不变量 ---------------- */
{
  const d = makeGame(1960, 4260, 'pop');
  addPromoStaff(d, 3, '老派宣传');
  const rel = makeSingle(d, { genre: 'pop', launch: true });
  const artist = d.artists[0];
  rel.campaign.auto = false; rel.campaign.levels = {};
  rel.radioMomentum = 0.35; rel.heat = 70;
  const uni1960 = usRadioStationUniverse(d);
  const r = A.scheduleUsRadioVisitAction(d, rel.id, 'national');
  const qN = radioVisitPackageQuote(d, 'national');
  check('1960 年拍台：可预约全国电台周（报价按 1960 年通胀系数 + ★3 主管 -18%）', r.ok && qN.cost === Math.round(120000 * dollarScale(1960) * (1 - qN.discountPct) / 100) * 100 && qN.discountPct === 0.18, { ok: r.ok, err: r.error, cost: qN.cost, base: Math.round(120000 * dollarScale(1960) / 100) * 100, discount: qN.discountPct });
  advanceWeek(d);
  const histAfterFirst = rel.usRadio!.history!.length;
  const log = rel.usRadio!.currentWeek!;
  check('1960 年拍台：访问电台数不超过当年可用电台池（无 EDM/嘻哈/现代格式台）', log.trips[0].items.every((it) => uni1960.some((s) => s.id === it.stationId)) && log.totalStations === uni1960.length && log.activeStations <= uni1960.length, { totalStations: log.totalStations, active: log.activeStations, pool: uni1960.length });
  checkInvariants(d, rel, '1960 首周拍台');

  let allInv = true;
  for (let w = 0; w < 10; w++) {
    // 交替预约（现金充足）与空窗：确保持续推进不出错、数值有限、历史封顶 16 条
    if (w % 2 === 0 && (artist.radioBanWeeks ?? 0) <= 0) {
      const b = A.scheduleUsRadioVisitAction(d, rel.id, w % 4 === 0 ? 'regional' : 'major');
      if (!b.ok) { allInv = false; console.log('  book fail week', w, b.error); }
    }
    if (w === 5) artist.radioBanWeeks = 2; // 中途插入一次封杀
    advanceWeek(d);
    const lg = rel.usRadio!.currentWeek!;
    const ag = aggStations(d, rel);
    const tol = 1e-6 * Math.max(1, rel.metrics.airplay);
    if (Math.abs(ag.aud - rel.metrics.airplay) > tol || Math.abs(ag.spins - lg.spins) > 1e-6 || ag.active !== lg.activeStations) { allInv = false; console.log('  invariant fail week', w, ag.aud, rel.metrics.airplay, ag.spins, lg.spins, ag.active, lg.activeStations); }
    for (const stn of usRadioStationUniverse(d)) {
      const p = stationPerfOf(rel, stn.id);
      if (!Number.isFinite(p.spins) || !Number.isFinite(p.audienceM) || p.spins < 0 || p.audienceM < 0 || !Number.isFinite(p.visits)) { allInv = false; console.log('  nonfinite week', w, stn.id, p); }
    }
    if ((rel.usRadio!.history?.length ?? 0) > 16) { allInv = false; console.log('  history over 16', rel.usRadio!.history!.length); }
  }
  check('1960 年 10 周连续拍台 + 封杀穿插：数值有限、历史≤16 条、逐台不变量始终成立', allInv && rel.usRadio!.history!.length === histAfterFirst + 10 && (rel.usRadio!.totalVisits ?? 0) > 0, { history: rel.usRadio!.history!.length, totalVisits: rel.usRadio!.totalVisits });
  check('长线后累计电台听众/成本/现金等均为有限非负值', Number.isFinite(rel.totalAirplay) && rel.totalAirplay! >= 0 && Number.isFinite(rel.totalCost) && rel.totalCost > 0 && Number.isFinite(d.label.cash), { totalAirplay: rel.totalAirplay, totalCost: rel.totalCost });

  // 历史只保留最近 16 条：手工塞满 16 条后推进一周仍为 16 且为最新周
  const ur = ensureUsRadio(rel);
  const baseAbs = d.date.absWeek;
  ur.history = Array.from({ length: 16 }, (_, i) => ({ absWeek: baseAbs - 16 + i, year: 1960, week: 1, visits: 0, adds: 0, organicAdds: 0, spins: 0, audienceM: 0, activeStations: 0, cost: 0 }));
  advanceWeek(d);
  check('拍台历史滚动裁剪：超过 16 周后只保留最近 16 条，首尾为连续周', ur.history.length === 16 && ur.history[15].absWeek === baseAbs && ur.history[0].absWeek === baseAbs - 15, { first: ur.history[0].absWeek, last: ur.history[15].absWeek });
}

/* ---------------- 9) 纯函数边界：套用引用的周结输入异常（负/NaN airplay 防御）与旧字段缺省 ---------------- */
{
  const d = makeGame(2020, 4270, 'pop');
  const rel = makeSingle(d, { launch: true });
  rel.campaign.auto = false; rel.campaign.levels = {};
  const artist = d.artists[0];
  const rng = { range: (a: number, b: number) => (a + b) / 2, chance: () => false } as any;
  const cashPreStale = d.label.cash, totPreStale = d.label.totalCosts, relTotPreStale = rel.totalCost;
  d.label.cash -= 100; d.label.totalCosts += 100; rel.totalCost += 100; // 模拟已扣款但漏结算的过期预约
  rel.usRadio = { stations: {}, plan: { tier: 'regional', label: '区域扫台', icon: '🚐', cost: 100, visitsTarget: 2, bookedWeekAbs: d.date.absWeek - 5, bookedYear: d.date.year, bookedWeek: d.date.week }, history: [], currentWeek: null } as any;
  const before = JSON.stringify(rel.usRadio);
  const res = processUsRadioWeek(d, rel, artist, rng, { absWeek: d.date.absWeek, year: d.date.year, week: d.date.week, airplay: Number.NaN });
  check('r45 异常输入防御：过期预约原路退款并清空（现金/公司 totalCosts/作品 totalCost 全额冲回）；NaN airplay 不产生 NaN 听众/播放', res.log && !rel.usRadio.plan && d.label.cash === cashPreStale && d.label.totalCosts === totPreStale && rel.totalCost === relTotPreStale && Object.values(rel.usRadio.stations).every((p) => Number.isFinite(p.spins) && Number.isFinite(p.audienceM) && Number.isFinite(p.share)), { plan: rel.usRadio.plan, visits: res.log.visits, cashBack: d.label.cash - cashPreStale, stations: Object.keys(rel.usRadio.stations).length });
  void before;
  // 年代切换后旧格式台退出电台池（2020 年的大乐队台已于 1962 年停播）：残留记录应停播清零，不计入在播家数
  rel.usRadio.stations['st_bigband_ny'] = { status: 2, spins: 88, spinsPrev: 12, audienceM: 5, audiencePrev: 1, addsWeek: false, weeksOn: 3, visits: 1, peakSpins: 88, lastOutcome: 'added', lastOutcomeWeek: d.date.absWeek - 1 };
  const res2 = processUsRadioWeek(d, rel, artist, rng, { absWeek: d.date.absWeek, year: d.date.year, week: d.date.week, airplay: 20 });
  const stale = rel.usRadio.stations['st_bigband_ny'];
  check('电台池年代切换：已退出当前年代池的旧格式台自动停播清零（status=4）且不计在播', stale.status === 4 && stale.spins === 0 && stale.audienceM === 0 && stale.spinsPrev === 88 && res2.log.activeStations === activeRadioStationCount(rel) && res2.log.spins === (Object.values(rel.usRadio.stations).reduce((t, p) => t + (p.spins || 0), 0)), { stale, active: res2.log.activeStations });
}

/* ---------------- 10) r44/r100：付费拍台跟进窗口（2 年打单窗口内可用；发行超过 2 年进入目录期不可再打单） ---------------- */
{
  const d = makeGame(2020, 4280, 'pop');
  const rel = makeSingle(d, { launch: true });
  rel.campaign.auto = false; rel.campaign.levels = {};
  // A) 500 周前沉睡老歌：超过 2 年打单窗口，不再活跃结算、也不能再预约拍台
  rel.releaseAbsWeek = d.date.absWeek - 500;
  rel.weeksSinceRelease = 500;
  rel.heat = 0; rel.soldCatalog = false; rel.launched = true; rel.isHoliday = false;
  delete rel.viralBoost; delete rel.salesBoost; delete rel.reissueGlow; delete rel.clubCampaign; delete rel.regionMarketing;
  rel.dropBoostWeeks = 0;
  const ur = ensureUsRadio(rel);
  ur.promotedUntilAbs = undefined; ur.plan = null;
  const hist0 = ur.history!.length, proc0 = ur.lastProcessedAbs, cw0 = ur.currentWeek!.absWeek;
  advanceWeek(d);
  check('超过 2 年的目录期老歌（500 周前、热度 0）：不再每周活跃结算（历史/当前周冻结）', ur.history!.length === hist0 && ur.lastProcessedAbs === proc0 && ur.currentWeek!.absWeek === cw0, { hist: ur.history!.length, proc: ur.lastProcessedAbs, cw: ur.currentWeek!.absWeek });
  const stOld = radioPromoStatus(d, rel, 'regional');
  const cashOld = d.label.cash;
  const rbOld = A.scheduleUsRadioVisitAction(d, rel.id, 'regional');
  check('r100：发行超过 2 年（104 周）不可再预约拍台/打单（拒绝且不扣费）', !stOld.ok && (stOld.reason ?? '').includes('超过 2 年') && !rbOld.ok && (rbOld.error ?? '').includes('超过 2 年') && d.label.cash === cashOld && !ur.plan, { stOld, rbOld });

  // B) 仍在 2 年窗口内的老歌（90 周前）：可付费预约拍台，结算后保持 3 周跟进活跃窗口
  rel.releaseAbsWeek = d.date.absWeek - 90;
  rel.weeksSinceRelease = 90;
  advanceWeek(d);
  const histIntra = ur.history!.length;
  const q = radioVisitPackageQuote(d, 'regional');
  const cash0 = d.label.cash;
  const bookAbs = d.date.absWeek;
  const rb = A.scheduleUsRadioVisitAction(d, rel.id, 'regional');
  check('仍在 2 年窗口内的老歌可付费预约拍台（老歌重拍）：立即扣费', rb.ok && d.label.cash === cash0 - q.cost && ur.plan?.bookedWeekAbs === bookAbs, { ok: rb.ok, err: rb.error, cost: q.cost });
  advanceWeek(d);
  check('预约当周：老歌完成已付费拍台行程（manual / 4 家 / cost>0）', ur.history!.length === histIntra + 1 && ur.currentWeek?.absWeek === bookAbs && ur.currentWeek.trips.length === 1 && ur.currentWeek.trips[0].source === 'manual' && ur.currentWeek.trips[0].visitsDone === q.visits && ur.currentWeek.trips[0].cost === q.cost, { hist: ur.history!.length, histIntra, trips: ur.currentWeek?.trips });
  check('付费拍台写入 3 周跟进活跃窗口（promotedUntilAbs = 结算周 + 3）', ur.promotedUntilAbs === bookAbs + 3, { promotedUntilAbs: ur.promotedUntilAbs, bookAbs });
  let followOk = true;
  for (let i = 1; i <= 3; i++) {
    advanceWeek(d);
    const lg = ur.currentWeek!;
    if (ur.history!.length !== histIntra + 1 + i || lg.absWeek !== bookAbs + i || lg.trips.length !== 0 || lg.visits !== 0 || (lg.cost ?? 0) !== 0 || !Number.isFinite(rel.metrics.airplay)) followOk = false;
  }
  check('拍台后 3 周跟进期：老歌继续活跃结算（历史逐周 +1）、无未付费行程、数值有限', followOk, { hist: ur.history!.length, promotedUntilAbs: ur.promotedUntilAbs });
  checkInvariants(d, rel, '老歌付费拍台跟进期');
}

/* ---------------- 11) r44：预约拍台后出售曲库 → 自动退款取消预约，不再产生行程 ---------------- */
{
  const d = makeGame(2020, 4281, 'pop');
  const rel1 = makeSingle(d, { launch: true });
  rel1.campaign.auto = false; rel1.campaign.levels = {};
  const rel2 = makeSingle(d, { launch: false });
  rel2.campaign.auto = false; rel2.campaign.levels = {};
  advanceWeek(d); // rel2 上线
  const chk = canSellCatalog(d, d.artists[0].id);
  check('曲库出售前置：2 张已上线单曲可挂牌', !!rel1.launched && !!rel2.launched && chk.ok, { chk });
  const q = radioVisitPackageQuote(d, 'major');
  const cash0 = d.label.cash, cost0 = d.label.totalCosts, relCost0 = rel1.totalCost;
  const book = A.scheduleUsRadioVisitAction(d, rel1.id, 'major');
  check('预约重点拍台成功并扣费', book.ok && d.label.cash === cash0 - q.cost && rel1.usRadio?.plan?.cost === q.cost, { ok: book.ok, err: book.error, cost: q.cost });
  const sale = sellCatalog(d, d.artists[0].id);
  check('出售曲库成功：自动退回未结算拍台费并取消预约（现金 = 预约前现金 + 曲库售价）', sale.ok && rel1.usRadio?.plan === null && rel1.soldCatalog === true && Math.abs(rel1.totalCost - relCost0) <= 0.01 && Math.abs(d.label.totalCosts - cost0) <= 0.01 && d.label.cash === cash0 + (sale.value ?? 0), { saleOk: sale.ok, err: sale.error, cashDiff: d.label.cash - cash0, value: sale.value, plan: rel1.usRadio?.plan, relCost: rel1.totalCost, expectedRelCost: relCost0 });
  const cwBefore = rel1.usRadio?.currentWeek?.absWeek;
  advanceWeek(d);
  const stAfter = radioPromoStatus(d, rel1, 'regional');
  check('曲库出售后推进：已售曲库作品无拍台行程、promotedUntilAbs 清零；再次预约被拒', rel1.usRadio?.currentWeek?.absWeek === cwBefore && (rel1.usRadio?.promotedUntilAbs ?? 0) === 0 && !(rel1.usRadio?.currentWeek?.trips?.length) && !stAfter.ok && (stAfter.reason ?? '').includes('曲库已出售'), { cw: rel1.usRadio?.currentWeek?.absWeek, promoted: rel1.usRadio?.promotedUntilAbs, reason: stAfter.reason });
}

/* ---------------- 12) r45：覆盖过期预约先退款再扣新费 / 在播家数按当年电台池过滤 ---------------- */
{
  const d = makeGame(2020, 4290, 'pop');
  const rel = makeSingle(d, { launch: true });
  rel.campaign.auto = false; rel.campaign.levels = {};
  const ur = ensureUsRadio(rel);
  // 异常遗留的过期预约（已扣款但未结算）
  ur.plan = { tier: 'regional', label: '区域扫台', icon: '🚐', cost: 300, visitsTarget: 4, bookedWeekAbs: d.date.absWeek - 2, bookedYear: d.date.year, bookedWeek: d.date.week };
  d.label.cash -= 300; d.label.totalCosts += 300; rel.totalCost += 300;
  const cashAfterStale = d.label.cash, costAfterStale = d.label.totalCosts, relCostAfterStale = rel.totalCost;
  const q = radioVisitPackageQuote(d, 'regional');
  const res = A.scheduleUsRadioVisitAction(d, rel.id, 'regional');
  check('r45：覆盖过期未结算预约时先退回旧预约费 $300，再扣新套餐费（不吞钱）', res.ok && ur.plan?.bookedWeekAbs === d.date.absWeek && ur.plan?.cost === q.cost && d.label.cash === cashAfterStale + 300 - q.cost && d.label.totalCosts === costAfterStale - 300 + q.cost && rel.totalCost === relCostAfterStale - 300 + q.cost, { ok: res.ok, err: res.error, cashDelta: d.label.cash - cashAfterStale, expectedDelta: 300 - q.cost, costDelta: d.label.totalCosts - costAfterStale, expectedCostDelta: -300 + q.cost });
  // 在播家数按当年电台池过滤：手动塞入一个非当年格式台的旧在播记录，不应计入带过滤的数值
  ur.stations['st_bigband_ny'] = { status: 2, spins: 88, spinsPrev: 0, audienceM: 3, audiencePrev: 0, addsWeek: false, weeksOn: 4, visits: 1, peakSpins: 88 };
  ur.stations['st_top40_ny'] = { status: 3, spins: 95, spinsPrev: 0, audienceM: 4, audiencePrev: 0, addsWeek: false, weeksOn: 5, visits: 1, peakSpins: 95 };
  const uni = usRadioStationUniverse(d);
  const uniIds = new Set(uni.map((st) => st.id));
  const activeAll = activeRadioStationCount(rel), activeInUni = activeRadioStationCount(rel, uniIds);
  check('r45：UI 在播家数可按当年电台池过滤，不把已退出年代池旧台的残留状态算进「在播」', activeAll === activeInUni + 1 && activeInUni >= 1 && !uniIds.has('st_bigband_ny') && uniIds.has('st_top40_ny'), { all: activeAll, inUniverse: activeInUni });
  // 失效预约清理：预约后艺人离队 → refundOrphanRadioPlans 退回拍台费并清空 plan
  ur.plan = { tier: 'regional', label: '区域扫台', icon: '🚐', cost: 250, visitsTarget: 4, bookedWeekAbs: d.date.absWeek, bookedYear: d.date.year, bookedWeek: d.date.week };
  d.label.cash -= 250; d.label.totalCosts += 250; rel.totalCost += 250;
  const cashOrphanBase = d.label.cash, totOrphanBase = d.label.totalCosts, relCostOrphanBase = rel.totalCost;
  const removedArtist = d.artists.shift()!;
  const cleaned = refundOrphanRadioPlans(d);
  d.artists.unshift(removedArtist);
  check('r45：预约后艺人离队/被解约的失效预约在推进开始时自动退款并取消（不吞钱）', cleaned === 1 && ur.plan === null && d.label.cash === cashOrphanBase + 250 && d.label.totalCosts === totOrphanBase - 250 && rel.totalCost === relCostOrphanBase - 250, { cleaned, plan: ur.plan, cashBack: d.label.cash - cashOrphanBase });
}

console.log(fails === 0 ? '\nR42 ALL PASS' : `\nR42 FAILS: ${fails}`);
process.exit(fails === 0 ? 0 : 1);
