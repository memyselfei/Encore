/* 长线主动式自动游玩巡检：模拟一个积极经营的玩家（持续签约/发片/宣传/开巡演/做周边），模拟多年并输出每年数据，寻找逻辑异常 */
import { newGame, advanceWeek } from '../src/game/sim';
import { demandForType } from '../src/game/artists';
import { signArtistAction, setMasterAutopilot, createProjectAction, finishProjectAction, startTourAction } from '../src/game/actions';
import { dollarScale } from '../src/game/eras';
import { producerMatch } from '../src/game/projects';
import { defaultTourParams } from '../src/game/tours';
import { availableGenres } from '../src/game/genres';

const startYear = Number(process.argv[2] ?? 1980);
const years = Number(process.argv[3] ?? 12);
const seed = Number(process.argv[4] ?? 2026);
const strongMode = process.argv[5] === 'strong';
const d = newGame({ companyName: '自行游玩测试', color: '#8f2f1c', logo: 0, startYear, difficulty: 'normal', seed });
d.label.cash += 300_000; // 给一点启动资金，模拟正常经营
const signBest = () => {
  if (d.artists.length >= 4) return;
  const cands = [...d.scoutPool].sort((a, b) => (b.potential ?? 0) - (a.potential ?? 0)).slice(0, 2);
  for (const c of cands) {
    if (d.artists.length >= 4) break;
    if (d.artists.some((a) => a.name === c.name)) continue;
    const terms = demandForType(c, 'full360');
    const r = signArtistAction(d, c.id, { ...terms, advance: terms.advance });
    if (r.ok) {
      const a = d.artists[d.artists.length - 1];
      a.autoProduce = false; a.policy = 'balanced';
      a.contract.endAbsWeek = Math.max(a.contract.endAbsWeek, d.date.absWeek + 20 * 52);
      if (strongMode) {
        a.fame = 80; a.fans = 4_000_000; a.diehardFans = 800_000;
        Object.assign(a.stats, { vocal: 84, charm: 86, stage: 82, writing: 78 });
        a.energy = 100; a.stress = 0;
        a.contract.royalty = Math.min(a.contract.royalty, 0.18);
      }
    } else if (d.date.absWeek < 4) console.log('sign failed:', r.error);
  }
};

const fmtM = (n: number) => `$${(n / 1e6).toFixed(2)}M`;
const num = (n: number) => Math.abs(n) >= 1e6 ? `${(n / 1e6).toFixed(2)}M` : Math.abs(n) >= 1e3 ? `${(n / 1e3).toFixed(1)}k` : `${Math.round(n)}`;
const anomalies: string[] = [];

signBest(); signBest();
setMasterAutopilot(d, true);
let maxRivalSingle = 0, maxRivalAlbum = 0, maxPlayerSingle = 0, maxPlayerAlbum = 0;
let lastPromoYear = -1;
const releaseCycles = ['album', 'single', 'ep', 'album', 'remix', 'single'];
const cycleIdx = new Map<string, number>();

for (let w = 0; w < years * 52; w++) {
  const year = d.date.year;
  const sc = dollarScale(year);
  if (year !== lastPromoYear) {
    lastPromoYear = year;
    d.automation.weeklyPromoBudget = Math.round(90000 * sc);
    d.automation.autoProduceBudget = Math.round(200000 * sc);
  }
  if (d.artists.length < 4 && w % 8 === 0) signBest();
  for (const a of d.artists) {
    if (a.rehab || a.tourId) continue;
    const rec = d.projects.find((p) => p.artistId === a.id && p.status === 'recording');
    if (rec) {
      if (rec.openEnded && rec.progress >= 100 && rec.tracks.length >= (rec.variant === 'remix' ? 6 : 8)) {
        finishProjectAction(d, rec.id);
      }
      continue;
    }
    const pending = d.projects.find((p) => p.artistId === a.id && p.status === 'finished' && (p.type === 'single' ? !p.tracks[0]?.singleReleaseId : !p.releaseId));
    if (pending) continue;
    const lastRel = d.releases.filter((r) => r.artistId === a.id && r.launched).sort((x, y) => y.releaseAbsWeek - x.releaseAbsWeek)[0];
    if (lastRel && d.date.absWeek - lastRel.releaseAbsWeek < 10) continue;
    if (a.energy < 45 || a.stress > 65) continue;
    if (d.label.cash < 250000) continue;
    const idx = (cycleIdx.get(a.id) ?? 0);
    cycleIdx.set(a.id, idx + 1);
    let kind = releaseCycles[idx % releaseCycles.length];
    const artistRels = d.releases.filter((r) => r.artistId === a.id && r.launched && r.category !== 'dvd' && r.category !== 'remix');
    if (kind === 'remix' && (year < 1980 || artistRels.length < 2)) kind = 'album';
    const theme = (a.prefs?.themes[0] ?? '爱情');
    const prods = [...d.producers].sort((x, y) => (producerMatch(y, a.genre) * y.skill) - (producerMatch(x, a.genre) * x.skill));
    const pids = kind === 'single' ? [prods[0].id] : idx % 2 === 0 ? [prods[0].id, prods[1]?.id].filter(Boolean) as string[] : [prods[0].id];
    const res = createProjectAction(d, {
      artistId: a.id, type: kind === 'single' ? 'single' : kind === 'ep' ? 'ep' : 'album',
      variant: kind === 'remix' ? 'remix' : undefined,
      genre: a.genre, theme, producerId: pids[0], producerIds: pids, studioTier: prods[0].skill >= 4 ? 2 : 1, ghostWriter: false, approach: 'polish',
      explicitPlan: idx % 3 === 0 ? 'both' : 'clean', autoRelease: true, openEnded: kind !== 'single',
      bundledRemix: kind === 'single' && idx % 2 === 0,
      djIds: kind === 'remix' ? ['dj_nova', 'dj_bassline', 'dj_velvet'] : undefined,
    });
    if (!res.ok) { if (w > 20) anomalies.push(`${year}W${d.date.week} create ${kind} for ${a.name} failed: ${res.error}`); }
  }
  // 发行周年后手动开一轮小巡演
  if (w % 60 === 30) {
    const a = d.artists.find((x) => !x.tourId && !x.rehab && x.fame > 45 && (x.energy ?? 100) > 55);
    if (a) {
      try {
        const tr = startTourAction(d, { ...defaultTourParams(d, a, a.fame > 72 ? 'arena' : a.fame > 55 ? 'theater' : 'club'), totalDates: 8 });
        void tr;
      } catch (e) { /* ignore */ }
    }
  }
  advanceWeek(d);
  if (d.gameOver) { anomalies.push(`gameOver at ${d.date.year}W${d.date.week}: ${d.gameOver.reason}`); break; }
  if (w % 52 === 51) {
    const y = d.date.year;
    const s1 = d.charts.lastSingles, a1 = d.charts.lastAlbums;
    const pS = s1.filter((r) => r.isPlayer), pA = a1.filter((r) => r.isPlayer);
    const rS = s1.filter((r) => !r.isPlayer), rA = a1.filter((r) => !r.isPlayer);
    maxRivalSingle = Math.max(maxRivalSingle, rS[0]?.points ?? 0);
    maxRivalAlbum = Math.max(maxRivalAlbum, rA[0]?.points ?? 0);
    maxPlayerSingle = Math.max(maxPlayerSingle, pS[0]?.points ?? 0);
    maxPlayerAlbum = Math.max(maxPlayerAlbum, pA[0]?.points ?? 0);
    const rec = d.records;
    const uniqueChartedS = d.releases.filter((r) => r.kind === 'single' && r.launched && r.weeksOnChart > 0).length;
    if (rec.chartedSingles !== uniqueChartedS) anomalies.push(`${y}: chartedSingles ${rec.chartedSingles} != unique ${uniqueChartedS}`);
    const badNum = d.releases.some((r) => !Number.isFinite(r.totalUnits) || !Number.isFinite(r.totalRevenue) || r.totalUnits < 0);
    if (badNum) anomalies.push(`${y}: invalid release numbers`);
    const activeRec = d.projects.filter((p) => p.status === 'recording').length;
    const finishedWait = d.projects.filter((p) => p.status === 'finished' && (p.type === 'single' ? !p.tracks[0]?.singleReleaseId : !p.releaseId)).length;
    console.log(`${y}: cash ${fmtM(d.label.cash)} | artists ${d.artists.length} fans ${num(d.artists.reduce((t, a) => t + a.fans, 0))} | releases ${d.releases.length} | rec ${activeRec} finWait ${finishedWait} | chartS: player ${pS.length} best #${pS[0]?.pos ?? '-'} ${num(pS[0]?.points ?? 0)} vs rival top ${num(rS[0]?.points ?? 0)} | chartA: player ${pA.length} best #${pA[0]?.pos ?? '-'} ${num(pA[0]?.points ?? 0)} vs rival top ${num(rA[0]?.points ?? 0)} | rec: cs ${rec.chartedSingles} ca ${rec.chartedAlbums} no1 ${rec.no1SinglesTotal ?? rec.no1Singles.length}/${rec.no1AlbumsTotal ?? rec.no1Albums.length}`);
  }
}
console.log('\nMAX rival single', num(maxRivalSingle), 'album', num(maxRivalAlbum), '| player single', num(maxPlayerSingle), 'album', num(maxPlayerAlbum));
console.log('Anomalies:', anomalies.length ? anomalies.slice(0, 20) : 'none');
const lastRels = d.releases.filter((r) => r.launched).slice(-8).map((r) => ({ title: r.title, kind: r.kind, cat: r.category, peak: r.kind === 'single' ? r.peakSingle : r.peakAlbum, units: Math.round(r.totalUnits), rev: Math.round(r.totalRevenue) }));
console.log('last releases:', JSON.stringify(lastRels));
console.log('rivals on chart:', d.charts.lastSingles.filter((r) => r.rivalId).length, 'rival /', d.charts.lastSingles.filter((r) => !r.isPlayer && !r.rivalId).length, 'filler /', d.charts.lastSingles.filter((r) => r.isPlayer).length, 'player');
console.log('rival albums on chart:', d.charts.lastAlbums.filter((r) => r.rivalId).length, 'rival /', d.charts.lastAlbums.filter((r) => !r.isPlayer && !r.rivalId).length, 'filler /', d.charts.lastAlbums.filter((r) => r.isPlayer).length, 'player');
const relTypes: Record<string, number> = {};
for (const r of d.releases) { const k = `${r.kind}:${r.category ?? (r.editionType ?? (r.compilation ? 'comp' : 'std'))}`; relTypes[k] = (relTypes[k] ?? 0) + 1; }
console.log('release types:', JSON.stringify(relTypes));
console.log('top artist stats:', d.artists.map((a) => `${a.name} fame${Math.round(a.fame)} fans${num(a.fans)} energy${Math.round(a.energy)}`).join(' | '));
void availableGenres;
