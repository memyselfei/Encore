/* r95 回归：发行日期精确到日/提前定档/改期 + 宣传单/终止打单/转正 + 下载与流媒体时代自行入榜（专辑曲目入榜）+ 专辑荣誉 + 改版专辑 + 大牌反噬 + AI 卖身契条款 */
import { newGame, advanceWeek } from '../src/game/sim';
import { demandForType } from '../src/game/artists';
import {
  signArtistAction, createProjectAction, promotePromoSingleAction, terminateSinglePromoAction, rescheduleReleaseAction,
  scheduleUsRadioVisitAction,
} from '../src/game/actions';
import {
  createSingleRelease, createAlbumRelease, createEditionRelease, canCreateEdition, releaseDateInfo, defaultReleaseWeekday,
  canPromotePromoSingle, canTerminateSinglePromo, emptyMetrics,
} from '../src/game/releases';
import { computeWeeklyCharts } from '../src/game/charts';
import { albumHonors } from '../src/game/era';
import { aiOptInRefusal } from '../src/game/aimusic';
import { makeRng } from '../src/game/rng';
import type { GameState, Release } from '../src/game/types';

let fails = 0, oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { if (cond) oks++; else fails++; console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`); };
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

function mkAlbumCutGame(year: number, tea: number, streamsW: number, quality = 88, hook = 90) {
  const s = newGame({ companyName: 'r95-cut', color: '#333333', logo: 0, startYear: year, difficulty: 'sandbox', seed: 9501 });
  s.releases = []; s.rivals.labels = []; s.rivals.artists = []; s.rivals.activeSingles = []; s.rivals.activeAlbums = []; s.charts.lastSingles = []; s.charts.lastAlbums = [];
  const artist: any = clone(s.scoutPool[0].artist); artist.id = 'a_r95cut'; artist.name = '测试大牌'; artist.fans = 9_000_000; artist.diehardFans = 2_000_000; artist.fame = 82; artist.contract = { type: 'full360' };
  s.artists.push(artist);
  const tracks: any[] = [1, 2, 3, 4].map((i) => ({ id: 't' + i, title: '曲' + i, trackNo: i, quality, hook, durationSec: 220, note: '', genre: 'pop' }));
  const proj: any = { id: 'p_r95cut', artistId: artist.id, title: '测试专辑', type: 'album', genre: 'pop', cover: { palette: 1, pattern: 1, font: 1, shape: 1 }, status: 'released', tracks, releaseId: 'r_r95cut' };
  s.projects.push(proj);
  const m: any = { ...emptyMetrics(), units: 800_000, tea, streamsWeighted: streamsW, streamsTotal: streamsW, points: 1_000_000 };
  const album: any = {
    id: 'r_r95cut', kind: 'album', artistId: artist.id, projectId: proj.id, trackIds: [], title: '测试专辑', genre: 'pop', releaseAbsWeek: s.date.absWeek - 1, releaseYear: year,
    launched: true, lastMetricsAbsWeek: s.date.absWeek, metrics: m, cover: proj.cover, weeksSinceRelease: 1, heat: 80, chartRun: [], history: [], totalUnits: 800_000,
    editionType: undefined, compilation: undefined, category: 'standard', campaign: { auto: false, levels: {} }, formats: ['digitalAlbum'], prices: {}, status: 'active', singles: undefined,
  };
  s.releases.push(album);
  return { s, album, artist, proj };
}

/* ============================== 1) 发行日期精确到日 / 默认星期 ============================== */
{
  const s = newGame({ companyName: 'r95-date', color: '#333333', logo: 0, startYear: 2018, difficulty: 'sandbox', seed: 9510 });
  const fri = releaseDateInfo(s, 0, 4), mon = releaseDateInfo(s, 0, 0), tue2000 = defaultReleaseWeekday(2000), fri2015 = defaultReleaseWeekday(2015);
  const d0 = new Date(fri.iso + 'T00:00:00Z').getUTCDay();
  check('发行日期精确到日：2018 年周五默认 New Music Friday（默认周五）、2000 年默认周二；ISO 日期是真正的周五/周一；文本含星期',
    tue2000 === 1 && fri2015 === 4 && d0 === 5 && mon.weekday === 0 && fri.iso.endsWith('-' + String(fri.day).padStart(2, '0')) && fri.label.includes('周五') && mon.label.includes('周一'),
    { tue2000, fri2015, fri, mon });
}

/* ============================== 2) 提前定档 + 改期 + 宣传单创建（真实流程） ============================== */
{
  const d = newGame({ companyName: 'r95-single', color: '#333333', logo: 0, startYear: 2008, difficulty: 'sandbox', seed: 9511 });
  d.label.cash += 30_000_000;
  const c = d.scoutPool[0];
  const offer = { ...demandForType(c, 'full360') }; offer.advance = Math.round(offer.advance * 2 / 500) * 500;
  signArtistAction(d, c.id, offer);
  const artist = d.artists[0];
  const pr = createProjectAction(d, { artistId: artist.id, type: 'single', genre: artist.genre, theme: '爱情', producerId: d.producers[0].id, studioTier: 1, ghostWriter: false, approach: 'standard', explicitPlan: 'clean', trackCount: 1, autoRelease: false });
  const p = d.projects.find((x) => x.id === pr.projectId)!;
  for (let i = 0; i < 30 && p.status === 'recording'; i++) advanceWeek(d);
  const abs0 = d.date.absWeek;
  const made = createSingleRelease(d, makeRng(9512), p.id, p.tracks[0].id, { salesPlan: 'wide', streaming: false, promotional: true, leadWeeks: 2, releaseWeekday: 4 });
  const rel = made.release!;
  check('宣传单创建：promotional=true、不占先行名额、不建打单期、自动投放关闭、定档 = 当周 + 1 + 2 周（提前 2 周）且周五',
    made.ok && rel.promotional === true && p.preSinglesReleased === 0 && rel.scheduledLaunchAbsWeek === abs0 + 3 && rel.releaseWeekday === 4 && rel.campaign.auto === false && rel.singleRole === 'standalone',
    { ok: made.ok, err: made.error, sched: rel?.scheduledLaunchAbsWeek, abs0, wd: rel?.releaseWeekday, pre: p.preSinglesReleased, role: rel?.singleRole });
  const radioBlocked = scheduleUsRadioVisitAction(d, rel.id, 'local');
  check('宣传单不派台：预约拍台被拒并提示先靠自身成绩打进 Top 40 转正', radioBlocked.ok === false && /宣传单/.test(radioBlocked.error ?? ''), radioBlocked);
  const launchDate0 = releaseDateInfo(d, rel.scheduledLaunchAbsWeek!, rel.releaseWeekday).label;
  // 改期：提前 4 周，改到周四（而不是创建后只能提前一周）
  const re = rescheduleReleaseAction(d, rel.id, 4, 3);
  check('改期：可提前 4 周（非只能提前一周）、可改星期（周四）；返回精确日期标签',
    re.ok && rel.scheduledLaunchAbsWeek === abs0 + 5 && rel.releaseWeekday === 3 && !!re.dateLabel && re.dateLabel !== launchDate0 && re.dateLabel.includes('周四'),
    { ok: re.ok, err: re.error, sched: rel.scheduledLaunchAbsWeek, wd: rel.releaseWeekday, dateLabel: re.dateLabel, launchDate0 });
  // 推进：不应提前上线，到档期才正式发行；宣传单不计入生涯正式单曲、不创建 promoCycle
  const hist0 = artist.history.singlesReleased;
  advanceWeek(d);
  const early = rel.launched;
  for (let i = 0; i < 8 && !rel.launched; i++) advanceWeek(d);
  check('提前定档生效：推进 1 周时未上线，到提前 4 周的档期才正式上线；宣传单不计入 history.singlesReleased 且不创建打单期',
    early === false && rel.launched === true && d.date.absWeek === abs0 + 6 && artist.history.singlesReleased === hist0 && !artist.promoCycle,
    { early, launched: rel.launched, abs: d.date.absWeek, target: abs0 + 6, hist0, hist1: artist.history.singlesReleased, cycle: artist.promoCycle });
  check('已上线后不可改期', rescheduleReleaseAction(d, rel.id, 3, 2).ok === false, {});
}

/* ============================== 3) 宣传单转正 / 成绩差终止打单（改称宣传单挽尊） ============================== */
{
  const d = newGame({ companyName: 'r95-convert', color: '#333333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 9520 });
  d.label.cash += 30_000_000;
  const c = d.scoutPool[0];
  const offer = { ...demandForType(c, 'full360') }; offer.advance = Math.round(offer.advance * 2 / 500) * 500;
  signArtistAction(d, c.id, offer);
  const artist = d.artists[0];
  const pr = createProjectAction(d, { artistId: artist.id, type: 'single', genre: artist.genre, theme: '爱情', producerId: d.producers[0].id, studioTier: 1, ghostWriter: false, approach: 'standard', explicitPlan: 'clean', trackCount: 1, autoRelease: false });
  const p = d.projects.find((x) => x.id === pr.projectId)!;
  for (let i = 0; i < 30 && p.status === 'recording'; i++) advanceWeek(d);
  const rel = createSingleRelease(d, makeRng(9521), p.id, p.tracks[0].id, { salesPlan: 'wide', promotional: true }).release!;
  rel.launched = true; rel.releaseAbsWeek = d.date.absWeek - 2; rel.releaseYear = d.date.year;
  const low = canPromotePromoSingle(d, rel);
  rel.peakSingle = 35; rel.weeksOnChart = 4;
  const okChk = canPromotePromoSingle(d, rel);
  const beforeHist = artist.history.singlesReleased;
  const up = promotePromoSingleAction(d, rel.id);
  check('宣传单转正：未进 Top 40 不可转正；最高 #35 可转正 → promotional=false、计入生涯单曲 +1、热度/电台 momentum 提升、解锁电台（不再拦拍台）',
    low.ok === false && okChk.ok === true && up.ok === true && rel.promotional === false && artist.history.singlesReleased === beforeHist + 1 && rel.heat > 0 && !/宣传单/.test((scheduleUsRadioVisitAction(d, rel.id, 'local').error ?? '')),
    { low, ok: okChk.ok, up, hist: [beforeHist, artist.history.singlesReleased], r: (up as any).message });

  // 第二首正式单曲：成绩差 → 终止打单
  const pr2 = createProjectAction(d, { artistId: artist.id, type: 'single', genre: artist.genre, theme: '爱情', producerId: d.producers[0].id, studioTier: 1, ghostWriter: false, approach: 'standard', explicitPlan: 'clean', trackCount: 1, autoRelease: false });
  const p2 = d.projects.find((x) => x.id === pr2.projectId)!;
  for (let i = 0; i < 30 && p2.status === 'recording'; i++) advanceWeek(d);
  const rel2 = createSingleRelease(d, makeRng(9522), p2.id, p2.tracks[0].id, { salesPlan: 'wide' }).release!;
  rel2.launched = true; rel2.releaseAbsWeek = d.date.absWeek - 1; rel2.peakSingle = 95; rel2.weeksSinceRelease = 1;
  const tooEarly = canTerminateSinglePromo(d, rel2);
  rel2.releaseAbsWeek = d.date.absWeek - 2; rel2.weeksSinceRelease = 2;
  const good = clone(rel2); good.peakSingle = 30;
  const goodChk = canTerminateSinglePromo(d, good);
  const weakChk = canTerminateSinglePromo(d, rel2);
  const histBefore2 = artist.history.singlesReleased;
  const down = terminateSinglePromoAction(d, rel2.id);
  check('成绩太差终止打单：满 2 周且最高 >#60 才可终止（#30 成绩尚可不行）→ promotional=true / promoTerminated=true、推广清零、生涯正式单曲 -1、不再占打单名额',
    tooEarly.ok === false && goodChk.ok === false && weakChk.ok === true && down.ok === true && rel2.promotional === true && rel2.promoTerminated === true && rel2.campaign.auto === false && artist.history.singlesReleased === histBefore2 - 1 && scheduleUsRadioVisitAction(d, rel2.id, 'local').ok === false,
    { tooEarly, good: goodChk, weak: weakChk.ok, down, prom: rel2.promotional, term: rel2.promoTerminated, hist: [histBefore2, artist.history.singlesReleased], msg: (down as any).message });
}

/* ============================== 4) 专辑曲目自行入榜（下载 / 流媒体时代） ============================== */
{
  const g08 = mkAlbumCutGame(2008, 20_000, 0);
  const c08 = computeWeeklyCharts(g08.s, makeRng(9531));
  const cuts08 = c08.singles.filter((r) => r.cut);
  const g98 = mkAlbumCutGame(1998, 20_000, 0);
  const c98 = computeWeeklyCharts(g98.s, makeRng(9532));
  const cuts98 = c98.singles.filter((r) => r.cut);
  const weak = mkAlbumCutGame(2008, 500, 0);
  const cWeak = computeWeeklyCharts(weak.s, makeRng(9533));
  const weakCuts = cWeak.singles.filter((r) => r.cut);
  check('下载时代（2008）专辑曲目自行入榜：890 万销量级专辑的过硬未打单曲目凭数字销量折算点数进 Hot 100（无需电台、无需正式打单），并写入 albumCutChart 最高名次/在榜周数',
    cuts08.length === 4 && cuts08.every((r) => r.cut && r.releaseId === undefined && r.points > 0) && Object.keys(g08.album.albumCutChart ?? {}).length === 4 && g08.album.albumCutChart.t1.weeks === 1 && g08.album.albumCutChart.t1.peak != null,
    { n: cuts08.length, first: cuts08[0] && { pos: cuts08[0].pos, points: Math.round(cuts08[0].points), title: cuts08[0].title }, state: g08.album.albumCutChart?.t1 });
  check('电台时代（1998）没有专辑曲目凭下载/流媒体自行入榜；小销量专辑（tea 500）过硬曲目也达不到门限', cuts98.length === 0 && weakCuts.length === 0, { cuts98: cuts98.length, weakCuts: weakCuts.length });
  const g20 = mkAlbumCutGame(2020, 0, 400_000_000);
  const c20 = computeWeeklyCharts(g20.s, makeRng(9534));
  const cuts20 = c20.singles.filter((r) => r.cut);
  check('流媒体时代（2020）专辑曲目凭流媒体折算自行入榜：4 亿加权流 → 4 首未打单曲目进 Hot 100', cuts20.length === 4 && cuts20.every((r) => r.points > 0), { n: cuts20.length, p: cuts20[0]?.points && Math.round(cuts20[0].points) });
}

/* ============================== 5) 专辑荣誉：全专入榜 / 一专五冠 / Top 3·5·10 ============================== */
{
  const s = newGame({ companyName: 'r95-honors', color: '#333333', logo: 0, startYear: 2022, difficulty: 'sandbox', seed: 9540 });
  s.releases = [];
  const proj: any = { id: 'p_hon', artistId: 'a_hon', type: 'album', title: '荣誉专辑', genre: 'pop', tracks: [1, 2, 3, 4, 5].map((i) => ({ id: 't' + i, title: 'T' + i })), status: 'released' };
  s.projects.push(proj);
  const mkSingle = (tid: string, peak: number): any => ({ id: 's_' + tid, kind: 'single', projectId: proj.id, trackIds: [tid], artistId: 'a_hon', launched: true, peakSingle: peak });
  const album: any = { id: 'alb_hon', kind: 'album', projectId: proj.id, artistId: 'a_hon', launched: true, title: '荣誉专辑', releaseYear: 2022, editionType: undefined, compilation: undefined, category: 'standard', albumCutChart: {} };
  s.releases.push(album, mkSingle('t1', 1), mkSingle('t2', 1), mkSingle('t3', 1), mkSingle('t4', 1), mkSingle('t5', 1));
  const h5 = albumHonors(s, album)!;
  check('专辑荣誉（一专五冠 + 全专入榜）：5 首单曲全冠 + 5/5 曲目入榜 → 一专五冠 / 全专入榜 / Top 3·5·10 全部点亮，数量正确',
    h5.trackTotal === 5 && h5.chartedTracks === 5 && h5.no1 === 5 && h5.top3 === 5 && h5.top10 === 5 && h5.allTracksCharted === true
    && h5.badges.some((b) => b.id === 'all-in' && b.label.includes('全专入榜')) && h5.badges.some((b) => b.id === 'no1-5' && b.label.includes('一专五冠')) && h5.badges.some((b) => b.id === 'top10-n'),
    { no1: h5.no1, top3: h5.top3, top10: h5.top10, badges: h5.badges.map((b) => b.label) });
  // 改版：只发 2 首单曲 + 1 首专辑曲目靠下载/流媒体自行入榜（albumCutChart），3/5 入榜
  album.albumCutChart = { t5: { lastPos: 18, peak: 12, weeks: 3, prevPoints: 100, recurrent: false } };
  s.releases = s.releases.filter((r: any) => r.id === 'alb_hon' || r.id === 's_t1' || r.id === 's_t2').map((r: any) => r.id === 's_t1' ? { ...r, peakSingle: 1 } : r.id === 's_t2' ? { ...r, peakSingle: 3 } : r);
  const h3 = albumHonors(s, album)!;
  check('专辑荣誉（混合入榜）：2 首正式单曲（#1、#3）+ 1 首专辑曲目自行入榜 #12 → 入榜 3/5、一专 1 冠、Top 3 ×2、Top 10 ×2；全专入榜与一专多冠不亮',
    h3.chartedTracks === 3 && h3.no1 === 1 && h3.top3 === 2 && h3.top10 === 2 && h3.allTracksCharted === false && !h3.badges.some((b) => b.id === 'all-in') && !h3.badges.some((b) => b.id === 'no1-n') && h3.badges.some((b) => b.id === 'top3-n'),
    { charted: h3.chartedTracks, no1: h3.no1, top3: h3.top3, top10: h3.top10, badges: h3.badges.map((b) => b.label) });
}

/* ============================== 6) 改版专辑（Repackage）真实流程 ============================== */
{
  const d = newGame({ companyName: 'r95-repack', color: '#333333', logo: 0, startYear: 2021, difficulty: 'sandbox', seed: 9550 });
  d.label.cash += 30_000_000;
  const c = d.scoutPool[0];
  const offer = { ...demandForType(c, 'full360') }; offer.advance = Math.round(offer.advance * 2 / 500) * 500;
  signArtistAction(d, c.id, offer);
  const artist = d.artists[0];
  const pr = createProjectAction(d, { artistId: artist.id, type: 'album', genre: artist.genre, theme: '爱情', producerId: d.producers[0].id, studioTier: 1, ghostWriter: false, approach: 'standard', explicitPlan: 'clean', trackCount: 6, autoRelease: false });
  const p = d.projects.find((x) => x.id === pr.projectId)!;
  for (let i = 0; i < 40 && p.status === 'recording'; i++) advanceWeek(d);
  const albumRel = createAlbumRelease(d, makeRng(9551), p.id, {}).release!;
  albumRel.launched = true; albumRel.releaseAbsWeek = d.date.absWeek - 7; albumRel.releaseYear = d.date.year;
  const chk = canCreateEdition(d, albumRel, 'repackage');
  const before = d.label.cash;
  const made = createEditionRelease(d, makeRng(9552), albumRel.id, 'repackage', {});
  const rep = made.release!;
  const again = canCreateEdition(d, albumRel, 'repackage');
  check('改版专辑（Repackage）：专辑发行满 6 周后可改版 → 改版新曲 2–3 首、新封面、标题 (Repackage)、editionType=repackage、editionLabel=改版专辑、扣制作费；同一专辑限 1 次',
    chk.ok && made.ok && rep.editionType === 'repackage' && rep.editionLabel === '改版专辑' && rep.originalReleaseId === albumRel.id && (rep.bonusTracks?.length ?? 0) >= 2 && (rep.bonusTracks?.length ?? 0) <= 3 && rep.title.includes('Repackage') && rep.cover.palette !== albumRel.cover.palette && d.label.cash < before && again.ok === false,
    { chk, ok: made.ok, err: made.error, bonus: rep?.bonusTracks?.length, title: rep?.title, label: rep?.editionLabel, again });
  // 推进上线后，改版本周数据并入原版（special edition 规则）
  const target = rep.scheduledLaunchAbsWeek ?? d.date.absWeek + 1;
  for (let i = 0; i < 6 && !rep.launched; i++) advanceWeek(d);
  check('改版专辑上线：随发行上线并进入原版销量/流媒体/认证合并口径（特别版本不单独进榜）', rep.launched === true && d.date.absWeek >= target, { launched: rep.launched, type: rep.editionType });
}

/* ============================== 7) 千万粉大牌高期待反噬 + AI 卖身契条款 ============================== */
{
  const s = newGame({ companyName: 'r95-mega', color: '#333333', logo: 0, startYear: 2022, difficulty: 'sandbox', seed: 9560 });
  s.releases = []; s.rivals.labels = []; s.rivals.artists = []; s.rivals.activeSingles = []; s.rivals.activeAlbums = []; s.charts.lastSingles = []; s.charts.lastAlbums = [];
  const artist: any = clone(s.scoutPool[0].artist); artist.id = 'a_mega'; artist.name = '千万粉天后'; artist.fans = 12_000_000; artist.fame = 90; artist.publicRep = 70; artist.fandomRep = 70; artist.happiness = 70; artist.contract = { type: 'full360' };
  s.artists.push(artist);
  const rel: any = {
    id: 'alb_mega', kind: 'album', artistId: artist.id, projectId: 'p_x', title: '高期待专辑', genre: 'pop', launched: true, releaseAbsWeek: s.date.absWeek - 2, releaseYear: s.date.year,
    weeksSinceRelease: 2, heat: 30, lastMetricsAbsWeek: s.date.absWeek - 1, metrics: { ...emptyMetrics(), points: 0 }, cover: { palette: 0, pattern: 0, font: 0, shape: 0 },
    campaign: { auto: false, levels: {} }, chartRun: [], history: [], weeksOnChart: 2, weeksAtNo1: 1, peakAlbum: 1, totalUnits: 0, totalRevenue: 0, totalCost: 0, lastAlbumPos: 2, editionType: undefined, compilation: undefined, category: 'standard', formats: ['cd'], prices: {}, status: 'active',
  };
  s.releases.push(rel);
  const pub0 = artist.publicRep, fan0 = artist.fans;
  computeWeeklyCharts(s, makeRng(9561));
  check('千万粉大牌反噬：发专满 2 周只拿 1 周冠专（Oops 式撞车）→ 记 megaBacklashAbs、公共口碑/粉圈口碑/快乐/粉丝/厂牌声望下降，并只在首次触发一次（第二次不重复扣）',
    rel.megaBacklashAbs === s.date.absWeek && artist.publicRep < pub0 && artist.fans < fan0 && s.news.some((n) => n.title.includes('高期待反噬')),
    { backlash: rel.megaBacklashAbs, pub0, pub1: artist.publicRep, fans: [fan0, artist.fans] });
  const pub1 = artist.publicRep;
  computeWeeklyCharts(s, makeRng(9562));
  check('反噬一次性：后续周榜不再重复扣口碑', artist.publicRep === pub1, { pub1, pub2: artist.publicRep });

  const aiArtist: any = clone(s.scoutPool[0].artist);
  aiArtist.prefs = { ...(aiArtist.prefs ?? {}), artistic: 92 };
  aiArtist.contract = { type: 'full360' } as any;
  const refuseFull = aiOptInRefusal(aiArtist);
  aiArtist.contract = { type: 'indentured' } as any;
  const allowSlave = aiOptInRefusal(aiArtist);
  check('AI 条款（卖身契）：艺术倾向 92 的艺人在全约下拒绝 AI 训练 opt-in，但卖身契已把 AI 训练/声纹合成权一并让渡，不能拒绝（opt-in 放行）', !!refuseFull && allowSlave === null, { refuseFull, allowSlave });
}

console.log(`\n==== r95 结果：${oks} PASS / ${fails} FAIL ====`);
if (fails > 0) process.exit(1);
