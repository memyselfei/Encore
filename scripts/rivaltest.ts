/* 竞争公司 & 旗下艺人视图测试：行业榜分份额、厂牌档案、艺人档案、数据一致性、并购后退出市场 */
import { newGame, advanceWeek } from '../src/game/sim';
import { applyCheat } from '../src/game/cheats';
import { computeIndustryStandings, computeRivalLabelDetail, computeRivalArtistDetail, RIVAL_TIER_LABEL } from '../src/game/rivalsview';
import { RIVAL_COMPANY_TIER_RANGE, rivalCompanyTierCounts } from '../src/game/rivals';

let fails = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { console.log(`${cond ? 'OK ' : 'FAIL'} ${name}${extra !== undefined ? ' :: ' + JSON.stringify(extra) : ''}`); if (!cond) fails++; };

const s = newGame({ companyName: '对手测试', color: '#334455', logo: 0, startYear: 1980, difficulty: 'sandbox', seed: 88 });
s.label.cash += 50_000_000;
advanceWeek(s);
for (let i = 0; i < 4; i++) advanceWeek(s);

// 1) 行业榜分份额
const standings = computeIndustryStandings(s);
const tc = rivalCompanyTierCounts(s.rivals.labels);
const inRange = (t: 0 | 1 | 2 | 3) => tc[t] >= RIVAL_COMPANY_TIER_RANGE[t][0] && tc[t] <= RIVAL_COMPANY_TIER_RANGE[t][1];
check('行业排行包含玩家厂牌 + 随机数量梯队对手公司（巨无霸 4–6 / 大型 8–12 / 中等地区 17–23 / 初创 27–33）', standings.length === 1 + s.rivals.labels.length && standings.filter((x) => x.isPlayer).length === 1 && standings.filter((x) => !x.isPlayer).length === s.rivals.labels.length && inRange(3) && inRange(2) && inRange(1) && inRange(0), { n: standings.length, labels: s.rivals.labels.length, tc });
check('份额合计约等于 100% 且榜分/排名非负有限', Math.abs(standings.reduce((t, x) => t + x.share, 0) - 1) < 1e-6 && standings.every((x) => x.weeklyPoints >= 0 && Number.isFinite(x.weeklyPoints) && x.weeklyRank >= 1 && x.yearRank >= 1), { shareSum: standings.reduce((t, x) => t + x.share, 0) });
check('本周榜分排名 1..N 唯一连续', new Set(standings.map((x) => x.weeklyRank)).size === standings.length && Math.min(...standings.map((x) => x.weeklyRank)) === 1 && Math.max(...standings.map((x) => x.weeklyRank)) === standings.length);
const player = standings.find((x, i) => x.isPlayer)!;
check('玩家厂牌条目字段完整', player.name === s.label.name && typeof player.share === 'number' && typeof player.yearPoints === 'number', { weekly: Math.round(player.weeklyPoints), share: +(player.share * 100).toFixed(1), rank: player.weeklyRank });
const singlesSum = standings.reduce((t, x) => t + x.singlesOnChart, 0);
const albumsSum = standings.reduce((t, x) => t + x.albumsOnChart, 0);
const chartLabelIds = new Set(standings.map((x) => x.id));
const singleListed = s.charts.lastSingles.filter((r) => chartLabelIds.has(r.labelId)).length;
const albumListed = s.charts.lastAlbums.filter((r) => chartLabelIds.has(r.labelId)).length;
check('各厂牌在榜数量合计 = 周榜中属于这些厂牌的行数（其余为虚构补位/独立条目）', singlesSum === singleListed && albumsSum === albumListed && singlesSum <= 100 && albumsSum <= 200 && singlesSum >= 60 && albumsSum >= 20, { singlesSum, albumsSum, s: s.charts.lastSingles.length, a: s.charts.lastAlbums.length });

// 2) 厂牌档案
const firstLabel = s.rivals.labels[0];
const detail = computeRivalLabelDetail(s, firstLabel.id)!;
check('厂牌档案返回完整结构', !!detail && detail.label.id === firstLabel.id && !!detail.standing && Array.isArray(detail.roster) && Array.isArray(detail.activeSingles) && Array.isArray(detail.activeAlbums) && Array.isArray(detail.allTime) && Array.isArray(detail.chartSingles) && Array.isArray(detail.chartAlbums));
check('厂牌档案：阵容/作品/曲风构成有数据且数值有限', detail.roster.length > 0 && detail.topGenres.length > 0 && detail.activeSingles.concat(detail.activeAlbums).every((r) => Number.isFinite(r.points) && r.labelId === firstLabel.id), { roster: detail.roster.length, singles: detail.activeSingles.length, albums: detail.activeAlbums.length, genres: detail.topGenres.map((g) => g.genre) });
check('厂牌档案：在榜行全部属于该厂牌并按名次升序', detail.chartSingles.every((r) => r.labelId === firstLabel.id) && detail.chartAlbums.every((r) => r.labelId === firstLabel.id) && detail.chartSingles.every((r, i) => i === 0 || detail.chartSingles[i - 1].pos <= r.pos));
check('厂牌档案：历史总榜条目均属于该厂牌', detail.allTime.every((e) => e.labelId === firstLabel.id) && detail.allTime.every((e, i) => i === 0 || detail.allTime[i - 1].totalPoints >= e.totalPoints), { allTime: detail.allTime.length });
check('厂牌档案：每个艺人都有活跃作品计数与本周名次映射（无越界）', detail.roster.every((a) => (detail.artistActiveCount[a.id] ?? 0) >= 0 && (!detail.artistWeek[a.id] || (detail.artistWeek[a.id].pos >= 1 && detail.artistWeek[a.id].pos <= 200))) && RIVAL_TIER_LABEL[a0Tier(detail.roster[0])] !== undefined);
function a0Tier(a: { tier: number }) { return a.tier; }
// 各厂牌都在市场上且榜单份额分配正确
for (const l of s.rivals.labels) {
  const st = standings.find((x) => x.id === l.id)!;
  const d = computeRivalLabelDetail(s, l.id)!;
  check(`厂牌「${l.short}」：档案件数与份额一致`, !!st && d.roster.every((a) => a.labelId === l.id) && d.standing!.weeklyPoints === st.weeklyPoints, { weekly: Math.round(st.weeklyPoints), roster: d.roster.length });
}

// 3) 艺人档案
const someArtist = detail.roster[0];
const ad = computeRivalArtistDetail(s, someArtist.id)!;
check('艺人档案返回完整结构', !!ad && ad.artist.id === someArtist.id && ad.label?.id === someArtist.labelId && Array.isArray(ad.activeSingles) && Array.isArray(ad.activeAlbums) && Array.isArray(ad.allTime));
check('艺人档案：作品均属于该艺人且数值有限', [...ad.activeSingles, ...ad.activeAlbums, ...ad.endedReleases].every((r) => r.artistId === someArtist.id && Number.isFinite(r.points)) && Number.isFinite(ad.weeksAtNo1) && (ad.bestSingle == null || ad.bestSingle >= 1));
check('艺人档案：本周在榜行均属于该艺人', ad.chartSingles.every((r) => r.artistId === someArtist.id) && ad.chartAlbums.every((r) => r.artistId === someArtist.id));
// 每位对手艺人档案可计算
let artistBad = 0;
for (const a of s.rivals.artists) { const x = computeRivalArtistDetail(s, a.id); if (!x || !Number.isFinite(x.weeksAtNo1) || !Number.isFinite(a.hits)) artistBad++; }
check(`全部 ${s.rivals.artists.length} 位对手艺人档案均可计算且无异常`, artistBad === 0, { artistBad, n: s.rivals.artists.length });

// 4) 模拟并购移除一家对手厂牌后：从排行与档案中消失
const target = s.rivals.labels[0];
const lid = target.id;
s.rivals.labels = s.rivals.labels.filter((x) => x.id !== lid);
s.rivals.artists = s.rivals.artists.filter((a) => a.labelId !== lid);
s.rivals.activeSingles = s.rivals.activeSingles.filter((r) => r.labelId !== lid);
s.rivals.activeAlbums = s.rivals.activeAlbums.filter((r) => r.labelId !== lid);
const afterStand = computeIndustryStandings(s);
check('被并购厂牌退出行业排行与档案', afterStand.length === standings.length - 1 && !afterStand.some((x) => x.id === lid) && computeRivalLabelDetail(s, lid) === null, { n: afterStand.length });

// 5) 长期推进后数据依然有限（对手梯队成长/新面孔/榜单）
for (let i = 0; i < 60; i++) advanceWeek(s);
applyCheat(s, 'boost_releases');
const st2 = computeIndustryStandings(s);
check('5 年推进后行业排行仍完整且数值有限', st2.length === 1 + s.rivals.labels.length && st2.every((x) => Number.isFinite(x.weeklyPoints) && Number.isFinite(x.yearPoints) && Number.isFinite(x.share) && Number.isFinite(x.prestige ?? 0)) && Math.abs(st2.reduce((t, x) => t + x.share, 0) - 1) < 1e-6, { n: st2.length, top: st2[0]?.short, share: +(st2[0]?.share * 100).toFixed(1), year: s.date.year });
const anyLabel = s.rivals.labels[0];
const d5 = computeRivalLabelDetail(s, anyLabel.id)!;
check('推进后厂牌档案/艺人档案可正常计算', !!d5 && d5.roster.length > 0 && d5.roster.every((a) => { const x = computeRivalArtistDetail(s, a.id); return !!x && x.artist.id === a.id; }), { label: anyLabel.short, roster: d5.roster.length, activeSingles: d5.activeSingles.length });

console.log(fails === 0 ? '\nALL PASS' : `\n${fails} FAILED`);
process.exit(fails === 0 ? 0 : 1);
