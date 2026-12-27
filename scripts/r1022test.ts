/* r1022 回归：子流派体系 / 家族亲和度 / 同流派重复疲劳 / 词曲池 14% / 企划与发行档案封面互通 */
import {
  GENRES, GENRE_MAP, GENRE_GROUPS, availableGenres, genreAvailable, genreFamilyOf, genreKinOf,
  genreAffinity, genreMatches, selectableChildrenOf, defaultSelectableGenre, pickerGenreGroups,
} from '../src/game/genres';
import { PUB_RATE } from '../src/game/economics';
import { genreRepetitionFatigue, artistGenreFreshness } from '../src/game/releases';
import { newGame, advanceWeek } from '../src/game/sim';
import { demandForType } from '../src/game/artists';
import { signArtistAction, createProjectAction, releaseSingleAction, updateProjectCoverAction, updateReleaseMetaAction } from '../src/game/actions';

let fails = 0;
const check = (name: string, cond: boolean, extra?: unknown) => {
  console.log(`${cond ? 'OK ' : 'FAIL'} ${name}${extra !== undefined ? ' :: ' + JSON.stringify(extra) : ''}`);
  if (!cond) fails++;
};

/* 1) 流派体系：64 = 5 大类 + 59 可选子流派，分组齐全 */
check('64 流派 = 5 大类兼容 + 59 子流派', GENRES.length === 64 && GENRES.filter((g) => g.parentOnly).length === 5);
check('5 大类全部不可作为新企划选项', ['pop', 'rock', 'country', 'hiphop', 'rnb'].every((g) => GENRE_MAP[g as keyof typeof GENRE_MAP]?.parentOnly && !availableGenres(2020).some((x) => x.id === g)));
check('59 个子流派全部有 group/popularity/moods/desc，family 指向合法大类', GENRES.filter((g) => !g.parentOnly).every((g) => !!g.group && g.popularity.length >= 2 && g.moods.length > 0 && g.desc.length > 8 && (!g.family || !!GENRE_MAP[g.family])));
check('每个大类的picker分组非空且不含parentOnly', GENRE_GROUPS.every((gr) => pickerGenreGroups(2020).find((x) => x.key === gr.key)?.genres.every((g) => !g.parentOnly && genreAvailable(g.id, 2020))));
check('selectableChildrenOf(pop, 2020) 只返回当年可选流行子流派', selectableChildrenOf('pop', 2020).length >= 4 && selectableChildrenOf('pop', 2020).every((g) => g.family === 'pop' && !g.parentOnly && genreAvailable(g.id, 2020)));
check('defaultSelectableGenre 把旧档 pop 落到当年可选子流派', (() => { const g = defaultSelectableGenre('pop', 2020); return !!GENRE_MAP[g] && !GENRE_MAP[g].parentOnly && genreAvailable(g, 2020); })());
check('defaultSelectableGenre 把已消失的 teenpop 回退到 pop 家族当年可选', (() => { const g = defaultSelectableGenre('teenpop', 2020); return !!GENRE_MAP[g] && genreFamilyOf(g) === 'pop' && genreAvailable(g, 2020); })());
check('1960 可选流派不含 trap/drill/teenpop 等未出现流派', !availableGenres(1960).some((g) => ['trap', 'drill', 'kpop', 'teenpop', 'electropop', 'brocountry'].includes(g.id)));
check('2020 可选流派包含 trap/drill/electropop/altpop/contemporaryrnb/countrypop', ['trap', 'drill', 'electropop', 'altpop', 'contemporaryrnb', 'countrypop'].every((g) => availableGenres(2020).some((x) => x.id === g)));

/* 2) 家族匹配亲和度 */
check('genreAffinity 精确 = 1', genreAffinity(['dancepop'], 'dancepop') === 1);
check('genreAffinity 大类→子流派 = 0.78', genreAffinity(['pop'], 'dancepop') === 0.78);
check('genreAffinity 亲缘 = 0.7（disco→dancepop）', genreAffinity(['disco'], 'dancepop') === 0.7);
check('genreAffinity 同家族兄弟 = 0.55（electropop→dancepop）', genreAffinity(['electropop'], 'dancepop') === 0.55);
check('genreAffinity 无关 = 0（drill→dancepop）', genreAffinity(['drill'], 'dancepop') === 0);
check('genreMatches 家族也算匹配', genreMatches(['pop'], 'electropop') && genreMatches(['rock'], 'poppunk') && !genreMatches(['country'], 'drill'));
check('genreKinOf 去重且包含家族/亲缘', (() => { const k = genreKinOf('dancepop'); return new Set(k).size === k.length && k.includes('dancepop') && k.includes('pop') && k.includes('disco'); })());

/* 3) 同流派重复疲劳（全游戏通用纯函数） */
check('首次做某流派：无疲劳 (mult = 1)', genreRepetitionFatigue([], 'dancepop', 1000).mult === 1);
{
  const one = genreRepetitionFatigue([{ genre: 'dancepop', absWeek: 950 }], 'dancepop', 1000);
  const three = genreRepetitionFatigue([
    { genre: 'dancepop', absWeek: 950 }, { genre: 'dancepop', absWeek: 850 }, { genre: 'dancepop', absWeek: 750 },
  ], 'dancepop', 1000);
  check('重复 1 个同曲风 era：约 ×0.85（轻度惩罚）', one.mult >= 0.80 && one.mult <= 0.90 && one.repeatEras === 1, one);
  check('连续 3 个同曲风 era（每 2 年一张）：约 ×0.65（明显惩罚）', three.mult >= 0.62 && three.mult <= 0.70 && three.repeatEras === 3, three);
  const fam = genreRepetitionFatigue([{ genre: 'electropop', absWeek: 950 }], 'dancepop', 1000);
  const kin = genreRepetitionFatigue([{ genre: 'disco', absWeek: 950 }], 'dancepop', 1000);
  check('换同家族兄弟/亲缘曲风：疲劳远小于完全重复，且亲缘（0.7）重于兄弟（0.55）', fam.mult > one.mult && fam.mult < 1 && kin.mult > one.mult && kin.mult < 1 && kin.mult < fam.mult, { fam, kin });
  check('跨大类换曲风：无疲劳', genreRepetitionFatigue([{ genre: 'drill', absWeek: 950 }], 'dancepop', 1000).mult === 1);
  check('旧 era 随时间衰减：10 年前的同曲风疲劳明显轻于最近', genreRepetitionFatigue([{ genre: 'dancepop', absWeek: 1000 - 520 }], 'dancepop', 1000).mult > genreRepetitionFatigue([{ genre: 'dancepop', absWeek: 960 }], 'dancepop', 1000).mult);
  const ep = genreRepetitionFatigue([{ genre: 'dancepop', absWeek: 950, weight: 0.45 }], 'dancepop', 1000);
  check('单曲权重 0.45 的重复惩罚轻于专辑权重 1.0', ep.mult > one.mult, { ep, one });
}
{
  const fake: any = {
    date: { absWeek: 1000 },
    releases: [
      { id: 'r1', launched: true, artistId: 'a1', projectId: 'p1', kind: 'album', genre: 'dancepop', releaseAbsWeek: 900, trackIds: ['t1', 't2', 't3', 't4', 't5', 't6', 't7', 't8', 't9'], cover: { palette: 0, pattern: 0, font: 0, shape: 0 } },
      { id: 'r2', launched: true, artistId: 'a1', projectId: 'p1', kind: 'single', genre: 'dancepop', releaseAbsWeek: 920, trackIds: ['t1'], cover: { palette: 0, pattern: 0, font: 0, shape: 0 } },
    ],
  };
  const byEra = artistGenreFreshness(fake, 'a1', 'dancepop', { beforeAbsWeek: 1000 });
  const excluded = artistGenreFreshness(fake, 'a1', 'dancepop', { beforeAbsWeek: 1000, excludeProjectId: 'p1' });
  const onlyEarlier = artistGenreFreshness(fake, 'a1', 'dancepop', { beforeAbsWeek: 900 });
  check('artistGenreFreshness 同一 era 多张作品只算一次（专辑权重）', byEra.repeatEras === 1 && byEra.mult < 0.90 && byEra.mult > 0.80, byEra);
  check('artistGenreFreshness excludeProjectId 排除当前 ERA', excluded.mult === 1 && excluded.repeatEras === 0, excluded);
  check('artistGenreFreshness beforeAbsWeek 不统计"未来"作品', onlyEarlier.mult === 1 && onlyEarlier.repeatEras === 0, onlyEarlier);
}

/* 4) 版权口径：词曲池单一事实来源 14%，文案随 PUB_RATE 显示而不是 10% */
check('PUB_RATE 统一为 14%', Math.abs(PUB_RATE - 0.14) < 1e-9, PUB_RATE);

/* 5) 企划封面可改：动作生效，且与已发行作品封面双向同步 */
{
  const d = newGame({ companyName: 'r1022 封面测试', color: '#333333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 33 });
  d.label.cash += 5_000_000;
  advanceWeek(d);
  const cand = d.scoutPool[0];
  const base = demandForType(cand, 'full360');
  signArtistAction(d, cand.id, { ...base, advance: Math.round(base.advance * 1.5 / 500) * 500 });
  const a = d.artists[0];
  check('测试前置：成功签下艺人', !!a, a?.name);
  const cpr = createProjectAction(d, {
    artistId: a.id, type: 'single', genre: 'dancepop', theme: '爱情', producerId: d.producers[0].id,
    studioTier: 0, ghostWriter: false, approach: 'standard', trackCount: 1, explicitPlan: 'clean', autoRelease: false,
  } as any);
  const p = d.projects.find((x) => x.id === cpr.projectId);
  check('测试前置：用子流派 dancepop 成功开企划', !!p && cpr.ok !== false, { ok: cpr.ok, err: cpr.error });
  if (p) {
    const oldCover = JSON.stringify(p.cover);
    const c1 = { palette: 7, pattern: 4, font: 2, shape: 1 };
    const res1 = updateProjectCoverAction(d, p.id, c1);
    check('制作中企划可直接改封面', res1.ok && p.cover.palette === 7 && p.cover.pattern === 4 && JSON.stringify(p.cover) !== oldCover, p.cover);
    for (let i = 0; i < 20 && p.status === 'recording'; i++) advanceWeek(d);
    check('测试前置：单曲企划完成录制', p.status === 'finished', p.status);
    if (p.status === 'finished') {
      const rel = releaseSingleAction(d, p.id, p.tracks[0].id, { salesPlan: 'wide' });
      const r = rel.releaseId ? d.releases.find((x) => x.id === rel.releaseId) : undefined;
      check('测试前置：单曲成功发行', !!r, { ok: rel.ok, err: rel.error });
      if (r) {
        const c2 = { palette: 11, pattern: 2, font: 0, shape: 3 };
        const res2 = updateReleaseMetaAction(d, r.id, { cover: c2 } as any);
        check('发行档案换封面：作品与制作企划同步更新', res2.ok && r.cover.palette === 11 && p.cover.palette === 11, { rel: r.cover, proj: p.cover });
        const c3 = { palette: 2, pattern: 9, font: 1, shape: 2 };
        const res3 = updateProjectCoverAction(d, p.id, c3);
        check('制作企划再换封面：已发行作品同步更新', res3.ok && p.cover.palette === 2 && r.cover.palette === 2, { rel: r.cover, proj: p.cover });
      }
    }
  }
}

console.log(fails === 0 ? '\nR1022 ALL PASS' : `\n${fails} FAILED`);
process.exit(fails === 0 ? 0 : 1);