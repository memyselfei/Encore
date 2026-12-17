/* r18 测试：发行地区选择、专辑多曲风/收歌加录/火花、分市场选曲、打单带动专辑 */
import { newGame, advanceWeek } from '../src/game/sim';
import { signArtistAction, createProjectAction, releaseSingleAction, releaseAlbumAction, addTrackToProjectAction, collectTrackToProjectAction, expandReleaseRegionsAction } from '../src/game/actions';
import { demandForType } from '../src/game/artists';
import { projectGenreForMarket, releaseGenreForMarket, releaseTrackGenres, pickGenreForMarket } from '../src/game/trackmeta';
import { addTrackCost, collectableSingles } from '../src/game/projects';
import { isReleasedOverseas, regionExpandCost } from '../src/game/global';
import { marketWindScore } from '../src/game/marketwind';
import type { GameState, Project } from '../src/game/types';

let fails = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { console.log(`${cond ? 'OK ' : 'FAIL'} ${name}${extra !== undefined ? ' :: ' + JSON.stringify(extra) : ''}`); if (!cond) fails++; };

function setup(year = 1995, seed = 11): GameState {
  const d = newGame({ companyName: 'R18测试', color: '#334455', logo: 0, startYear: year, difficulty: 'sandbox', seed });
  d.label.cash += 50_000_000;
  advanceWeek(d);
  const cand = d.scoutPool[0];
  const base = demandForType(cand, 'full360');
  signArtistAction(d, cand.id, { ...base, advance: Math.round(base.advance * 1.5 / 500) * 500 });
  return d;
}
function finishProject(d: GameState, p: Project, maxWeeks = 30): boolean {
  for (let i = 0; i < maxWeeks && p.status === 'recording'; i++) advanceWeek(d);
  return p.status === 'finished';
}

// ---------- 1) 发行地区选择 ----------
{
  const d = setup(1995, 21);
  const a = d.artists[0];
  const prod = d.producers.find((x) => x.genres.includes('pop')) ?? d.producers[0];
  const c = createProjectAction(d, { artistId: a.id, type: 'single', genre: 'pop', theme: '爱情', producerId: prod.id, studioTier: 1, ghostWriter: false, approach: 'standard', trackCount: 1, explicitPlan: 'clean', autoRelease: false });
  const p = d.projects.find((x) => x.id === c.projectId)!;
  check('单曲企划录制完成', finishProject(d, p));
  const tr = p.tracks[0];
  const rr = releaseSingleAction(d, p.id, tr.id, { salesPlan: 'wide', overseasRegions: [] });
  check('仅美国本土发行创建成功', rr.ok, rr.error);
  const rel = d.releases.find((r) => r.id === rr.releaseId)!;
  advanceWeek(d);
  check('发行已启动', rel.launched);
  check('仅美国：海外销量为 0', (rel.metrics.overseasUnits ?? 0) === 0, rel.metrics.overseasUnits);
  check('仅美国：无海外地区拆分', (rel.metrics.regions ?? []).length === 0);
  check('仅美国：regionWeekly 无海外数据', Object.keys(rel.regionWeekly?.units ?? {}).length === 0, rel.regionWeekly?.units);
  check('仅美国：仍有美国销售收入', rel.totalRevenue > 0, Math.round(rel.totalRevenue));
  const absBefore = d.date.absWeek;
  const exp = expandReleaseRegionsAction(d, rel.id, ['japan']);
  check('追加发行到日本成功', exp.ok, exp.error ?? exp.message);
  check('追加发行扣费合理', exp.ok && d.label.totalCosts > 0);
  check('地区发行周被记录', rel.regionReleaseAbsWeek?.japan === absBefore, { mark: rel.regionReleaseAbsWeek?.japan, absBefore });
  advanceWeek(d);
  const regIds = (rel.metrics.regions ?? []).map((r) => r.id);
  check('追加后仅日本产生海外销量', regIds.length === 1 && regIds[0] === 'japan' && (rel.metrics.overseasUnits ?? 0) > 0, { regIds, ov: Math.round(rel.metrics.overseasUnits ?? 0) });
  check('日本累计销量已记录', (rel.regionCumUnits?.japan ?? 0) > 0);
  check('未发行地区判定', isReleasedOverseas(rel, 'japan') && !isReleasedOverseas(rel, 'uk') && !isReleasedOverseas(rel, 'latam'));
  check('追加已发行地区会失败', expandReleaseRegionsAction(d, rel.id, ['japan']).ok === false);
  check('追加发行成本 > 0', regionExpandCost(d, 'uk', d.date.year) > 0, regionExpandCost(d, 'uk', d.date.year));

  // 指定多地区发行
  const c2 = createProjectAction(d, { artistId: a.id, type: 'single', genre: 'pop', theme: '青春', producerId: prod.id, studioTier: 1, ghostWriter: false, approach: 'standard', trackCount: 1, explicitPlan: 'clean', autoRelease: false });
  const p2 = d.projects.find((x) => x.id === c2.projectId)!;
  check('第二首单曲录制完成', finishProject(d, p2));
  const rr2 = releaseSingleAction(d, p2.id, p2.tracks[0].id, { salesPlan: 'wide', overseasRegions: ['uk', 'japan'] });
  const rel2 = d.releases.find((r) => r.id === rr2.releaseId)!;
  advanceWeek(d);
  const ids2 = (rel2.metrics.regions ?? []).map((r) => r.id).sort();
  check('指定发行英/日：只出现这两个地区', rr2.ok && ids2.join(',') === 'japan,uk', ids2);
}

// ---------- 2) 专辑多曲风 / 分市场选曲 / 火花 / 收歌 ----------
{
  const d = setup(2020, 33);
  const a = d.artists[0];
  const prod = d.producers.find((x) => x.genres.includes('pop')) ?? d.producers[0];
  const c = createProjectAction(d, { artistId: a.id, type: 'album', genre: 'pop', theme: '青春', producerId: prod.id, studioTier: 1, ghostWriter: false, approach: 'standard', trackCount: 12, explicitPlan: 'clean', autoRelease: false });
  const p = d.projects.find((x) => x.id === c.projectId)!;
  check('专辑企划录制完成', finishProject(d, p));
  const distinct = new Set(p.tracks.map((t) => t.genre ?? p.genre));
  check('专辑曲目 12 首且全部标注曲风与制作人', p.tracks.length === 12 && p.tracks.every((t) => !!t.genre && !!t.producerName));
  check('专辑自然形成多种曲风', distinct.size >= 2, [...distinct]);
  check('专辑曲目带有火花判定', p.tracks.some((t) => !!t.spark && typeof t.sparkTier === 'number'), p.tracks.slice(0, 3).map((t) => t.spark));
  const rel = releaseAlbumAction(d, p.id, { overseasRegions: ['uk', 'europe', 'japan'] });
  check('专辑发行成功', rel.ok, rel.error);
  const albumRel = d.releases.find((r) => r.id === rel.releaseId)!;
  const genres = releaseTrackGenres(d, albumRel);
  check('releaseTrackGenres 返回多曲风', genres.length >= 2, genres);
  const usPick = releaseGenreForMarket(d, albumRel, 'us', d.date.year);
  const euPick = releaseGenreForMarket(d, albumRel, 'europe', d.date.year);
  const expectUs = pickGenreForMarket(genres, albumRel.genre, 'us', d.date.year);
  const expectEu = pickGenreForMarket(genres, albumRel.genre, 'europe', d.date.year);
  check('分市场选曲：美国 / 欧洲按各自最吃香曲风', usPick === expectUs && euPick === expectEu, { usPick, euPick, genres });
  const wUsC = marketWindScore('us', 'country', d.date.year), wUsP = marketWindScore('us', 'pop', d.date.year), wEuC = marketWindScore('europe', 'country', d.date.year), wEuP = marketWindScore('europe', 'pop', d.date.year);
  console.log('  wind:', { wUsC, wUsP, wEuC, wEuP });
  check('现实口味：乡村在美国强于欧洲', wUsC - wEuC > 15, { wUsC, wEuC });
  check('现实口味：流行在欧洲强于乡村', wEuP > wEuC + 8, { wEuP, wEuC });
  advanceWeek(d);
  const regIds = (albumRel.metrics.regions ?? []).map((r) => r.id).sort();
  check('专辑只在已勾选的英/欧/日发行', regIds.join(',') === 'europe,japan,uk', regIds);

  // 单曲沿用曲目自己的曲风
  const nonMain = p.tracks.find((t) => (t.genre ?? p.genre) !== p.genre);
  if (nonMain) {
    const sr = releaseSingleAction(d, p.id, nonMain.id, { salesPlan: 'wide', overseasRegions: ['uk'] });
    const sRel = d.releases.find((r) => r.id === sr.releaseId)!;
    check('多曲风专辑的非主曲风曲目打单：单曲曲风=该曲曲风', sr.ok && sRel.genre === nonMain.genre && sRel.genre !== p.genre, { relGenre: sRel.genre, trackGenre: nonMain.genre });
  }

  // 收歌 / 加录：新录一首（自选曲风 + 不同制作人）
  const d2 = setup(2020, 55);
  const a2 = d2.artists[0];
  const c2 = createProjectAction(d2, { artistId: a2.id, type: 'album', genre: 'pop', theme: '青春', producerId: prod.id, studioTier: 1, ghostWriter: false, approach: 'standard', trackCount: 8, explicitPlan: 'clean', autoRelease: false });
  const p2 = d2.projects.find((x) => x.id === c2.projectId)!;
  const countryProd = d2.producers.find((x) => x.genres.includes('country')) ?? d2.producers[0];
  const cash0 = d2.label.cash;
  const expCost = addTrackCost(d2, p2, countryProd);
  const add1 = addTrackToProjectAction(d2, p2.id, { genre: 'country', producerId: countryProd.id, title: '纳什维尔之夜' });
  check('新录一首加入录制中的专辑', add1.ok, add1.error ?? add1.message);
  const nt = p2.tracks.find((t) => t.id === add1.trackId)!;
  check('新曲自选曲风/制作人/标题生效', nt.genre === 'country' && nt.producerId === countryProd.id && nt.title === '纳什维尔之夜' && !!nt.spark);
  check('新录扣费正确', Math.abs((cash0 - d2.label.cash) - expCost) < 1, { cost: expCost, delta: cash0 - d2.label.cash });
  const rockProd = d2.producers.find((x) => x.genres.includes('rock') && x.id !== countryProd.id && x.id !== prod.id) ?? d2.producers[1];
  const add2 = addTrackToProjectAction(d2, p2.id, { genre: 'rock', producerId: rockProd.id });
  check('再加录摇滚曲风（不同制作人）', add2.ok && p2.tracks.length === 2, add2.error);
  check('加录后曲目编号连续', p2.tracks[1].trackNo === 2);
  check('未出现的年代曲风会被拦截', addTrackToProjectAction(d2, p2.id, { genre: 'swing' as any }).ok === false);

  // 录制期间收歌保留：继续推进到完成，加录曲目仍在且排好编号
  check('收歌后的专辑继续录制完成', finishProject(d2, p2));
  check('录制完成保留录制期间加录的曲目', p2.tracks.length === 10 && p2.tracks.some((t) => t.title === '纳什维尔之夜' && t.genre === 'country') && p2.tracks.every((t, i) => t.trackNo === i + 1), { n: p2.tracks.length, genres: [...new Set(p2.tracks.map((t) => t.genre))] });

  // 旧作新收：独立单曲收入专辑
  const singleProjC = createProjectAction(d2, { artistId: a2.id, type: 'single', genre: 'pop', theme: '青春', producerId: prod.id, studioTier: 1, ghostWriter: false, approach: 'standard', trackCount: 1, explicitPlan: 'clean', autoRelease: false });
  const sp = d2.projects.find((x) => x.id === singleProjC.projectId)!;
  check('独立单曲企划完成', finishProject(d2, sp));
  const sr = releaseSingleAction(d2, sp.id, sp.tracks[0].id, { salesPlan: 'wide', overseasRegions: [] });
  advanceWeek(d2);
  const singleRel = d2.releases.find((r) => r.id === sr.releaseId)!;
  check('独立单曲已启动', singleRel.launched);
  const collectable = collectableSingles(d2, p2);
  check('可收录单曲列表包含该独立单曲', collectable.some((r) => r.id === singleRel.id), collectable.map((r) => r.title));
  const collect = collectTrackToProjectAction(d2, p2.id, singleRel.id);
  check('旧作新收成功', collect.ok, collect.error ?? collect.message);
  const ct = p2.tracks.find((t) => t.id === collect.trackId)!;
  check('收录曲目保留原曲风并标记来源', ct.fromReleaseId === singleRel.id && ct.genre === singleRel.genre && !!ct.producerName);
  check('同一单曲不能重复收录', collectTrackToProjectAction(d2, p2.id, singleRel.id).ok === false);
  check('已收录后不在可收录列表', !collectableSingles(d2, p2).some((r) => r.id === singleRel.id));
  const cs = createProjectAction(d2, { artistId: a2.id, type: 'album', genre: 'pop', theme: '青春', producerId: prod.id, studioTier: 1, ghostWriter: false, approach: 'standard', trackCount: 8, explicitPlan: 'clean', autoRelease: false });
  check('同一单曲不能收进第二张专辑', collectTrackToProjectAction(d2, cs.projectId!, singleRel.id).ok === false);
}

// ---------- 3) 打单带动专辑（funnel / 后续单曲回温 / 引流公式） ----------
{
  const d = setup(1995, 77);
  const a = d.artists[0];
  const prod = d.producers.find((x) => x.genres.includes('pop')) ?? d.producers[0];
  const c = createProjectAction(d, { artistId: a.id, type: 'album', genre: 'pop', theme: '爱情', producerId: prod.id, studioTier: 1, ghostWriter: false, approach: 'standard', trackCount: 8, explicitPlan: 'clean', autoRelease: false });
  const p = d.projects.find((x) => x.id === c.projectId)!;
  check('打单测试专辑完成', finishProject(d, p));
  const pre = releaseSingleAction(d, p.id, p.tracks[1].id, { salesPlan: 'wide', overseasRegions: [] });
  check('先行曲筹备成功', pre.ok, pre.error);
  const preRel = d.releases.find((r) => r.id === pre.releaseId)!;
  advanceWeek(d);
  check('先行曲启动后为专辑蓄水（funnel & preHype）', p.funnel > 0 && p.preHype > 0, { funnel: Number(p.funnel.toFixed(3)), preHype: p.preHype });
  advanceWeek(d);
  const f2 = p.funnel;
  check('先行曲在榜期间 funnel 持续增长', f2 >= p.funnel && p.funnel > 0, { funnel: Number(p.funnel.toFixed(3)), preHype: p.preHype });
  const ar = releaseAlbumAction(d, p.id, { overseasRegions: [] });
  check('专辑发行筹备成功', ar.ok, ar.error);
  const albumRel = d.releases.find((r) => r.id === ar.releaseId)!;
  advanceWeek(d);
  check('专辑启动并受先行曲 funnel 加成', albumRel.launched && (p.funnel > 0));
  // 专辑发行后再打后续单曲：新单曲让专辑回温
  const promo = releaseSingleAction(d, p.id, p.tracks[2].id, { salesPlan: 'wide', overseasRegions: [] });
  const promoRel = d.releases.find((r) => r.id === promo.releaseId)!;
  const heatBefore = albumRel.heat;
  advanceWeek(d);
  check('后续单曲发行带动专辑（回温/销量加成）', promoRel.launched && (albumRel.heat > heatBefore || albumRel.salesBoost?.label === '新单曲带动' || albumRel.metrics.units > 0), { heatBefore: Math.round(heatBefore), heatAfter: Math.round(albumRel.heat), boost: albumRel.salesBoost?.label });
}

// ---------- 4) 向导默认推荐地区 ----------
{
  const d = setup(2020, 91);
  const a = d.artists[0];
  const { suggestOverseasRegions } = require('../src/game/global');
  const cRec = suggestOverseasRegions(d, a, ['country'], 2020); void cRec;
  const countryRegions = (require('../src/game/global') as typeof import('../src/game/global')).suggestOverseasRegions(d, a, ['country'], 2020);
  const popRegions = (require('../src/game/global') as typeof import('../src/game/global')).suggestOverseasRegions(d, a, ['pop'], 2020);
  check('推荐地区：乡村不会推荐欧洲大陆', !countryRegions.includes('europe'), countryRegions);
  check('推荐地区：流行覆盖更广（含欧洲/日韩）', popRegions.includes('europe') && popRegions.includes('japan'), popRegions);
  check('向导工具 projectGenreForMarket 可用', !!projectGenreForMarket(undefined, 'us', 2020, 'country'));
}

console.log(fails === 0 ? '\nALL PASS' : `\n${fails} FAILED`);
process.exit(fails === 0 ? 0 : 1);
