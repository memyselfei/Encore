/* r19 测试：唱片俱乐部销量（1956–2008 专辑）——走量计入销量/专辑榜/认证、薄利、8 周衰减、一次性 */
import { newGame, advanceWeek } from '../src/game/sim';
import { signArtistAction, createProjectAction, releaseAlbumAction, releaseSingleAction, startClubAction } from '../src/game/actions';
import { demandForType } from '../src/game/artists';
import { clubCampaignEstimate, CLUB_CAMPAIGN_WEEKS } from '../src/game/specials';
import type { GameState, Project, Release } from '../src/game/types';

let fails = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { console.log(`${cond ? 'OK ' : 'FAIL'} ${name}${extra !== undefined ? ' :: ' + JSON.stringify(extra) : ''}`); if (!cond) fails++; };

function setup(year: number, seed: number): GameState {
  const d = newGame({ companyName: '俱乐部测试', color: '#445566', logo: 0, startYear: year, difficulty: 'sandbox', seed });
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
function makeAlbum(d: GameState): { project: Project; rel: Release } | null {
  const artist = d.artists[0];
  const prod = d.producers.find((x) => x.genres.includes('pop')) ?? d.producers[0];
  const c = createProjectAction(d, { artistId: artist.id, type: 'album', genre: 'pop', theme: '爱情', producerId: prod.id, studioTier: 1, ghostWriter: false, approach: 'standard', trackCount: 8, explicitPlan: 'clean', autoRelease: false });
  if (!c.ok || !c.projectId) return null;
  const p = d.projects.find((x) => x.id === c.projectId)!;
  if (!finishProject(d, p)) return null;
  const ar = releaseAlbumAction(d, p.id, { overseasRegions: [] });
  if (!ar.ok || !ar.releaseId) return null;
  const rel = d.releases.find((r) => r.id === ar.releaseId)!;
  return { project: p, rel };
}

// ---------- 1) 完整 8 周铺货流程（1985） ----------
{
  const d = setup(1985, 31);
  const made = makeAlbum(d);
  check('专辑制作并筹备发行', !!made);
  const { rel } = made!;
  const year = d.date.year;
  advanceWeek(d);
  check('专辑已正式发行', rel.launched && rel.releaseAbsWeek <= d.date.absWeek);
  const preStart = startClubAction(d, rel.id);
  check('签约唱片俱乐部成功', preStart.ok, preStart.error ?? preStart.message);
  check('铺货周期 8 周且标记一次性', rel.clubCampaign?.totalWeeks === CLUB_CAMPAIGN_WEEKS && rel.clubDone === true, rel.clubCampaign);
  check('第二次签约被拒（每张专辑一次）', startClubAction(d, rel.id).ok === false);
  const base = rel.clubCampaign!.baseUnits;
  const est = clubCampaignEstimate(base);
  check('铺货量估算合理（正数且 8 周累计 > 首周）', base > 0 && est.total > est.firstWeek, { base, total: est.total });

  const weeklyClub: number[] = [];
  const totals: number[] = [];
  for (let i = 0; i < CLUB_CAMPAIGN_WEEKS; i++) {
    advanceWeek(d);
    weeklyClub.push(rel.metrics.clubUnits ?? 0);
    totals.push(rel.totalClubUnits ?? 0);
    const rec = rel.history[rel.history.length - 1];
    if (i === 0) {
      check('首周俱乐部走量 > 0 且等于 baseUnits', (rel.metrics.clubUnits ?? 0) === base, { club: rel.metrics.clubUnits, base });
      check('俱乐部走量计入本周总销量 units', rel.metrics.units >= (rel.metrics.clubUnits ?? 0) && rel.metrics.units > 0, { units: rel.metrics.units, club: rel.metrics.clubUnits });
      check('Billboard 200 口径：榜单消费量不含俱乐部走量（chartUnits = 总销量 − 俱乐部）', rel.metrics.chartUnits === rel.metrics.units - (rel.metrics.clubUnits ?? 0) && rel.metrics.points === rel.metrics.chartUnits, { chart: rel.metrics.chartUnits, units: rel.metrics.units, club: rel.metrics.clubUnits });
      const bdSum = (rel.metrics.breakdown ?? []).reduce((t, b) => t + b.points, 0);
      check('榜单点数拆解合计 = 不含俱乐部的榜单消费量（俱乐部项 0 分）', Math.abs(bdSum - (rel.metrics.chartUnits ?? 0)) < 1e-6 && (rel.metrics.breakdown ?? []).some((b) => b.key === 'club' && b.points === 0), { bdSum, chart: rel.metrics.chartUnits, parts: (rel.metrics.breakdown ?? []).map((b) => [b.key, Math.round(b.points)]) });
      check('俱乐部走量计入 RIAA 认证单位', (rel.metrics.certifiedUnits ?? 0) >= rel.metrics.units && (rel.metrics.certifiedUnits ?? 0) > (rel.metrics.chartUnits ?? 0), { cert: Math.round(rel.metrics.certifiedUnits ?? 0), units: rel.metrics.units, chart: rel.metrics.chartUnits });
      check('周历史记录 clubUnits 字段', rec?.clubUnits === (rel.metrics.clubUnits ?? 0) && rec?.units === rel.metrics.units, { histClub: rec?.clubUnits, histUnits: rec?.units });
      check('历史周销量含俱乐部走量', (rel.totalUnits ?? 0) >= rel.metrics.units);
      const row = d.charts.lastAlbums.find((r) => r.releaseId === rel.id);
      if (row) check('专辑榜行 metrics 含俱乐部走量但点数按不含俱乐部计算', (row.metrics?.clubUnits ?? 0) === (rel.metrics.clubUnits ?? 0) && row.points === rel.metrics.chartUnits, { rowClub: row.metrics?.clubUnits, rowPoints: row.points, chart: rel.metrics.chartUnits });
      // 薄利：收入与制造费接近（利润远低于正常专辑）
      check('俱乐部收入/成本入账（薄利）', rel.metrics.revenue > 0 && rel.metrics.manufacturingCost > 0 && rel.metrics.profit < rel.metrics.revenue * 0.35, { rev: Math.round(rel.metrics.revenue), mfg: Math.round(rel.metrics.manufacturingCost), profit: Math.round(rel.metrics.profit) });
    }
  }
  check('每周走量按 88% 递减', weeklyClub.every((u, i) => i === 0 || u <= weeklyClub[i - 1]) && weeklyClub[7] < weeklyClub[0], weeklyClub);
  check('8 周累计俱乐部销量 = 预期总和', (rel.totalClubUnits ?? 0) === est.total, { got: rel.totalClubUnits, est: est.total });
  check('铺货结束后 campaign 清除', !rel.clubCampaign && rel.clubDone === true);
  advanceWeek(d);
  check('结束后不再产生俱乐部销量', (rel.metrics.clubUnits ?? 0) === 0 && (rel.totalClubUnits ?? 0) === est.total, { club: rel.metrics.clubUnits ?? 0, total: rel.totalClubUnits });
  void totals; void year;
}

// ---------- 2) 确定性：相同种子相同首周铺货量 ----------
{
  const mk = () => {
    const d = setup(1982, 77);
    const made = makeAlbum(d)!;
    advanceWeek(d);
    startClubAction(d, made.rel.id);
    return made.rel.clubCampaign!.baseUnits;
  };
  const a = mk(); const b = mk();
  check('俱乐部铺货量使用确定性随机（同种子结果一致）', a === b && a > 0, { a, b });
}

// ---------- 3) 门槛与限制 ----------
{
  const d55 = setup(1955, 12);
  const m55 = makeAlbum(d55)!;
  advanceWeek(d55);
  check('1955 年不适用唱片俱乐部', startClubAction(d55, m55.rel.id).ok === false);

  const d09 = setup(2009, 13);
  const m09 = makeAlbum(d09)!;
  advanceWeek(d09);
  check('2009 年唱片俱乐部时代已结束', startClubAction(d09, m09.rel.id).ok === false);

  const d = setup(1990, 14);
  const made = makeAlbum(d)!;
  check('未正式发行前不能签约俱乐部', startClubAction(d, made.rel.id).ok === false);
  advanceWeek(d);
  // 单曲不能进俱乐部
  const artist = d.artists[0];
  const prod = d.producers.find((x) => x.genres.includes('pop')) ?? d.producers[0];
  const cs = createProjectAction(d, { artistId: artist.id, type: 'single', genre: 'pop', theme: '青春', producerId: prod.id, studioTier: 1, ghostWriter: false, approach: 'standard', trackCount: 1, explicitPlan: 'clean', autoRelease: false });
  const sp = d.projects.find((x) => x.id === cs.projectId)!;
  finishProject(d, sp);
  const sr = releaseSingleAction(d, sp.id, sp.tracks[0].id, { salesPlan: 'wide', overseasRegions: [] });
  advanceWeek(d);
  const srel = d.releases.find((r) => r.id === sr.releaseId)!;
  check('单曲不能签约唱片俱乐部', startClubAction(d, srel.id).ok === false);
  made.rel.soldCatalog = true;
  check('曲库已出售不能签约俱乐部', startClubAction(d, made.rel.id).ok === false);
  made.rel.soldCatalog = false;
}

console.log(fails === 0 ? '\nALL PASS' : `\n${fails} FAILED`);
process.exit(fails === 0 ? 0 : 1);
