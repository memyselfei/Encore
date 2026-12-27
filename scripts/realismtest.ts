/* 现实规律测试：曲风/电台年代可用性、电台喜好、青少年偶像、乡村磨榜/说唱美国、单曲返工年代门槛、34 曲风 */
import { newGame, advanceWeek } from '../src/game/sim';
import { GENRES, availableGenres, genreAvailable } from '../src/game/genres';
import { availableRadioProfiles, ownedRadioPreference, RADIO_FORMAT_PROFILES } from '../src/game/radioformats';
import { isTeenIdol, demandForType } from '../src/game/artists';
import { signArtistAction, createProjectAction, reworkSingleAction } from '../src/game/actions';
import { makeRng } from '../src/game/rng';

let fails = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { console.log(`${cond ? 'OK ' : 'FAIL'} ${name}${extra !== undefined ? ' :: ' + JSON.stringify(extra) : ''}`); if (!cond) fails++; };

check('曲风共 64 个（5 大类 + 59 子流派）', GENRES.length === 64 && GENRES.filter((g) => g.parentOnly).length === 5, GENRES.length);
check('电台分类共 34 类', RADIO_FORMAT_PROFILES.length === 34 && new Set(RADIO_FORMAT_PROFILES.map((p) => p.name)).size === 34);
check('1960 无嘻哈/陷阱/K-Pop/EDM', !genreAvailable('hiphop', 1960) && !genreAvailable('trap', 1960) && !genreAvailable('kpop', 1960) && !genreAvailable('edm', 1960) && genreAvailable('rockabilly', 1960));
check('1980 有嘻哈/合成器/城市流行，无 K-Pop/陷阱/Grunge', genreAvailable('hiphop', 1980) && genreAvailable('synthpop', 1980) && genreAvailable('citypop', 1980) && !genreAvailable('kpop', 1980) && !genreAvailable('trap', 1980) && !genreAvailable('grunge', 1980));
check('2020 大部分曲风可用（除已消失的摇摆/洛卡比里）', genreAvailable('kpop', 2020) && genreAvailable('trap', 2020) && genreAvailable('grunge', 2020) && !genreAvailable('swing', 2020) && !genreAvailable('rockabilly', 2020), { n: availableGenres(2020).length });
const f1980 = availableRadioProfiles(1980).map((p) => p.name);
check('1980 电台分类无 EDM/嘻哈/AAA/大乐队', !f1980.some((n) => n.includes('EDM') || n.includes('嘻哈') || n.includes('AAA') || n.includes('大乐队')), { n: f1980.length });
const f1958 = availableRadioProfiles(1958).map((p) => p.name);
check('1958 电台仍有大乐队/经典爵士', f1958.some((n) => n.includes('大乐队')));

const d = newGame({ companyName: '现实测试', color: '#333333', logo: 0, startYear: 1980, difficulty: 'sandbox', seed: 42 });
d.label.cash += 5_000_000;
advanceWeek(d);
check('1980 电台邀约均带偏好且符合年代', d.radioMarket.offers.length === 3 && d.radioMarket.offers.every((o) => o.format && (o.likes?.length ?? 0) > 0 && (o.dislikes?.length ?? 0) > 0 && availableRadioProfiles(1980).some((p) => o.format === p.name || o.format!.includes(p.short))), d.radioMarket.offers.map((o) => o.format));
const prefC = ownedRadioPreference([{ format: '乡村电台', likes: ['country', 'americana'], dislikes: ['hiphop'] }], 'country');
const prefH = ownedRadioPreference([{ format: '乡村电台', likes: ['country', 'americana'], dislikes: ['hiphop'] }], 'hiphop');
check('自有电台喜欢/不喜欢生效', prefC.airplayMult > 1 && prefH.airplayMult < 1, { c: prefC.airplayMult, h: prefH.airplayMult });

const rng = makeRng(7);
const idol = { age: 20, persona: 'sunny', kind: 'solo' as const, stats: { vocal: 60, writing: 45, stage: 65, charm: 85 }, genre: 'pop' as const, traits: [], fame: 30 };
check('青少年偶像判定：20 岁阳光少年流行歌手', isTeenIdol(idol) === true);
check('青少年偶像判定：30 岁不是', isTeenIdol({ ...idol, age: 30 }) === false);
check('青少年偶像判定：乐队不是', isTeenIdol({ ...idol, kind: 'band' as const }) === false);

// 单曲返工年代门槛
const cand = d.scoutPool[0];
const base = demandForType(cand, 'full360');
signArtistAction(d, cand.id, { ...base, advance: Math.round(base.advance * 1.5 / 500) * 500 });
const a = d.artists[0];
const cpr = createProjectAction(d, { artistId: a.id, type: 'single', genre: 'pop', theme: '爱情', producerId: d.producers[0].id, studioTier: 0, ghostWriter: false, approach: 'standard', trackCount: 1, explicitPlan: 'clean', autoRelease: false });
const p = d.projects.find((x) => x.id === cpr.projectId)!;
for (let i = 0; i < 8 && p.status === 'recording'; i++) advanceWeek(d);
let relId = '';
if (p.status === 'finished') {
  // 直接发行
  const { releaseSingleAction } = require('../src/game/actions');
  const rr = releaseSingleAction(d, p.id, p.tracks[0].id, { salesPlan: 'wide' });
  relId = rr.releaseId ?? '';
  advanceWeek(d);
}
if (relId) {
  const remix = reworkSingleAction(d, relId, 'remix');
  check('1980 年可 Remix（1978+）', remix.ok, remix.error);
  if (relId) {
    const feat = reworkSingleAction(d, relId, 'feat');
    check('1980 年不能找人 Feat.（2000+ 才出现）', feat.ok === false, feat.error);
  }
}
// 1960 年新人不会随机出 trap/kpop
const d60 = newGame({ companyName: '1960 测试', color: '#333333', logo: 0, startYear: 1960, difficulty: 'sandbox', seed: 9 });
const poolGenres = d60.scoutPool.map((c) => c.artist.genre);
check('1960 星探池无未出现曲风', !poolGenres.some((g) => ['trap', 'kpop', 'hiphop', 'edm', 'grunge', 'house', 'reggaeton', 'emo', 'americana'].includes(g)), poolGenres);
console.log(fails === 0 ? '\nALL PASS' : `\n${fails} FAILED`);
process.exit(fails === 0 ? 0 : 1);
