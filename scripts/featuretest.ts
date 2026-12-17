/* 批量回归：签约接受度 / 榜单补满 100·200 / CD 80 分钟 / 主题数量 / 训练 / 作弊 / 制造外包 / 实时年榜 */
import { newGame, advanceWeek } from '../src/game/sim';
import { demandForType, evaluateOffer } from '../src/game/artists';
import { signArtistAction, addCustomCandidate, upgradeManufacturingAction } from '../src/game/actions';
import { startArtistTraining, processArtistTraining, TRAINING_COURSES } from '../src/game/training';
import { applyCheat } from '../src/game/cheats';
import { THEMES, THEME_MAP } from '../src/game/content';
import { GENRES } from '../src/game/genres';
import { discTierForDuration } from '../src/game/releases';
import { regionLiveYearChart } from '../src/game/regioncharts';
import { listUSWeeks, getUSWeekByAbs } from '../src/game/chartarchive';
import { randomLook } from '../src/game/avatar';
import { makeRng } from '../src/game/rng';

let fails = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { console.log(`${cond ? 'OK ' : 'FAIL'} ${name}${extra !== undefined ? ' :: ' + JSON.stringify(extra) : ''}`); if (!cond) fails++; };

const d = newGame({ companyName: '回归测试', color: '#333333', logo: 0, startYear: 2005, difficulty: 'sandbox', seed: 4242 });
d.label.cash = 50_000_000;

// 1. 签约接受度
const cand = d.scoutPool[0];
const base = demandForType(cand, 'full360');
const fair = evaluateOffer(cand, base, d.label.fame);
const harsh = evaluateOffer(cand, { ...base, advance: 0, royalty: 0.03, publishingShare: 0.6, bookingShare: 0.5, years: 10 }, d.label.fame);
const mid = evaluateOffer(cand, { ...base, advance: Math.round(base.advance * 2), royalty: Math.max(0.06, base.royalty * 0.7), publishingShare: Math.min(0.55, base.publishingShare + 0.05), bookingShare: Math.min(0.45, base.bookingShare + 0.05), years: base.years + 2 }, d.label.fame);
check('公平报价接受度 >= 70', fair.acceptance >= 70, { fair: fair.acceptance });
check('苛刻报价接受度显著下降', harsh.acceptance < 40 && harsh.acceptance < fair.acceptance - 25, { harsh: harsh.acceptance, mid: mid.acceptance });
check('苛刻报价会被引擎拒绝', signArtistAction({ ...d, scoutPool: [cand] } as any, cand.id, { ...base, advance: 0, royalty: 0.03, publishingShare: 0.6, bookingShare: 0.5, years: 10 }).ok === false);

// 2. 签约一个艺人 + 训练
const signRes = signArtistAction(d, cand.id, { ...base, advance: Math.round(base.advance * 1.5 / 500) * 500 });
check('公平报价可签约', signRes.ok, signRes.error);
const artist = d.artists[0];
const beforeVocal = artist.stats.vocal;
const tr1 = startArtistTraining(d, artist.id, 'vocal', 2);
check('可报名训练', tr1.ok, tr1.error);
check('训练字段存在', !!artist.training && artist.training.weeksLeft === 2);
advanceWeek(d); advanceWeek(d);
check('训练完成并成长', !artist.training && artist.stats.vocal > beforeVocal, { beforeVocal, after: artist.stats.vocal });
const std = startArtistTraining(d, artist.id, 'all', 1);
check('全能集训可报名并结算', std.ok, std.error);
const vBefore = artist.stats.vocal; const wBefore = artist.stats.writing;
advanceWeek(d);
check('全能集训四项成长', artist.stats.vocal > vBefore && artist.stats.writing > wBefore && !artist.training);
check('训练课程数量', TRAINING_COURSES.length >= 5);

// 3. 作弊
const cashBefore = d.label.cash;
applyCheat(d, 'cash1m');
check('作弊加钱', d.label.cash === cashBefore + 1_000_000);
applyCheat(d, 'max_artists');
check('作弊拉满属性', artist.stats.vocal === 99 && artist.stats.charm === 99 && artist.fans >= 50_000_000);
applyCheat(d, 'super_scout');
check('作弊天才新人', d.scoutPool.length === 8 && d.scoutPool.every((c) => c.tier === '天才新人'), { n: d.scoutPool.length });

// 4. 制造外包升级
const lvBefore = d.mfgLevel ?? 0;
const upRes = upgradeManufacturingAction(d);
check('制造外包升级可用', upRes.ok && (d.mfgLevel ?? 0) === lvBefore + 1, { lvBefore, lvAfter: d.mfgLevel, err: upRes.error });

// 5. 主题 / CD
const genreIds = new Set(GENRES.map((g) => g.id));
const badSyn = THEMES.filter((t) => t.synergy.some((g) => !genreIds.has(g)) || t.synergy.length === 0);
check('主题总数 >= 55', THEMES.length >= 55, { n: THEMES.length });
check('主题流派均合法', badSyn.length === 0, badSyn.map((t) => t.name));
check('节日/圣诞为 holiday', !!THEME_MAP['节日']?.holiday && !!THEME_MAP['圣诞']?.holiday);
check('CD 80 分钟分碟', discTierForDuration(80 * 60) === 1 && discTierForDuration(80 * 60 + 1) === 2 && discTierForDuration(160 * 60 + 1) === 3 && discTierForDuration(240 * 60 + 1) === 4);

// 6. 榜单补满 + 实时年榜 + 历史周榜归档
const wrap = newGame({ companyName: '榜单测试', color: '#333333', logo: 0, startYear: 2005, difficulty: 'sandbox', seed: 99 });
for (let i = 0; i < 54; i++) advanceWeek(wrap);
const lastS = wrap.charts.lastSingles ?? [];
const lastA = wrap.charts.lastAlbums ?? [];
check('Hot 100 满 100 首', lastS.length === 100, { n: lastS.length });
check('Billboard 200 满 200 张', lastA.length === 200, { n: lastA.length });
const seqOk = (rows: typeof lastS) => rows.every((r, i) => r.pos === i + 1 && (i === 0 || rows[i - 1].points >= r.points)) && new Set(rows.map((r) => r.id)).size === rows.length;
check('单曲榜名次/点数/ID 单调唯一', seqOk(lastS));
check('专辑榜名次/点数/ID 单调唯一', seqOk(lastA));
// r30：对手作品池扩大后 Hot 100 / Billboard 200 尾部由真实对手作品填满（虚构补位只在候选不足时兜底）
check('榜单尾部为真实作品（不依赖虚构补位）', lastS.length === 100 && lastA.length === 200 && lastS[99]?.labelId !== 'FILLER' && lastA[199]?.labelId !== 'FILLER', { s100: lastS[99]?.title, a200: lastA[199]?.title });
const refs = listUSWeeks(wrap);
const archived = refs.find((r) => r.archived);
if (archived) {
  const snap = getUSWeekByAbs(wrap, archived.absWeek);
  check('归档周榜解码仍有 100/200 条', !!snap && snap.singles.length === 100 && snap.albums.length === 200, { s: snap?.singles.length, a: snap?.albums.length });
} else {
  check('存在归档周榜', false, { refs: refs.length });
}
const liveRegion = regionLiveYearChart(wrap, 'us', 'single');
check('实时地区年榜函数返回数组', Array.isArray(liveRegion));
check('年份累计包含 100 首', Object.keys(wrap.accumulators.singles).length >= 100, { n: Object.keys(wrap.accumulators.singles).length });

// 7. 自创艺人性别
const custom = addCustomCandidate(wrap, { name: '测试新人', kind: 'solo', genre: 'pop', look: randomLook(makeRng(1)), archetype: 'vocal', age: 20, gender: 'm' });
check('自创艺人可指定性别', custom.ok !== false && wrap.scoutPool.some((c) => c.artist.name === '测试新人' && c.artist.gender === 'm'));

console.log(fails === 0 ? '\nALL PASS' : `\n${fails} FAILED`);
process.exit(fails === 0 ? 0 : 1);
