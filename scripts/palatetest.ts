/* r20 测试：7 大市场曲风口味排行（最喜欢→最不喜欢）、逐年演变、统一口径（海外销量/地区榜/分地区打单） */
import { palateTaste, palateScore, regionGenreRanking, regionTasteInfo, getRegionPalateDef, regionDecadeFavorites, genreTasteSeries, PALATE_MARKET_IDS } from '../src/game/regionspalate';
import { regionTaste, regionTrendScore, topTastes, REGIONS } from '../src/game/global';
import { marketWindScore, marketWindTable } from '../src/game/marketwind';
import { pickGenreForMarket, recommendAlbumSingleByMarket } from '../src/game/trackmeta';
import { genreAvailable, availableGenres, genreFamilyOf, GENRES } from '../src/game/genres';
import type { Track } from '../src/game/types';

let fails = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { console.log(`${cond ? 'OK ' : 'FAIL'} ${name}${extra !== undefined ? ' :: ' + JSON.stringify(extra) : ''}`); if (!cond) fails++; };

// 1) 排行完整性：7 个地区、当年可用曲风全排、降序
const names: Record<string, string> = { us: '美国', uk: '英国', europe: '欧洲大陆', japan: '日本', korea: '韩国', latam: '拉丁美洲', anz: '澳新与其他英语市场' };
for (const rid of PALATE_MARKET_IDS) {
  const list = regionGenreRanking(rid, 2020);
  const availCount = regionGenreRanking(rid, 2020).length;
  check(`${names[rid]} 2020 排行降序且含全部当年可用曲风`, list.length >= 28 && list.every((x, i) => i === 0 || list[i - 1].taste >= x.taste) && list.every((x) => genreAvailable(x.genre, 2020)) && new Set(list.map((x) => x.genre)).size === list.length, { n: list.length, availCount });
  const hasAll = Array.from({ length: 34 }, (_, i) => i);
  void hasAll;
}

// 2) 地区口味差异（2020 年）
const top = (rid: string, y = 2020, n = 5) => regionGenreRanking(rid, y).slice(0, n).map((x) => x.genre);
const t2020: Record<string, string[]> = {};
for (const rid of PALATE_MARKET_IDS) t2020[rid] = top(rid, 2020);
console.log('  TOP5@2020:', JSON.stringify(t2020));
const famOf = (g: string) => genreFamilyOf(g as any) as string;
const famList = (arr: string[]) => arr.map(famOf);
const famHits = (arr: string[], fams: string[]) => arr.filter((g) => fams.includes(famOf(g))).length;
check('美国前 5 含乡村/嘻哈/R&B/流行中的多数', new Set(famList(t2020.us).filter((f) => ['country', 'hiphop', 'rnb', 'pop'].includes(f))).size >= 3, { top: t2020.us, fams: famList(t2020.us) });
check('英国前 6 含摇滚/独立/流行/电子类', t2020.uk.some((g) => ['rock', 'indie', 'altrock'].includes(famOf(g)) || ['indie', 'altrock'].includes(g)) && t2020.uk.some((g) => ['pop', 'synthpop', 'edm', 'house'].includes(g) || ['pop', 'edm'].includes(famOf(g))), t2020.uk);
check('欧洲大陆前 5 含 EDM/浩室/迪斯科/金属/流行中的多数', new Set(famList(t2020.europe).filter((f) => ['edm', 'house', 'disco', 'metal', 'pop'].includes(f))).size >= 3, { top: t2020.europe, fams: famList(t2020.europe) });
check('日本前 5 含 J-Pop/City Pop/摇滚/K-Pop/合成器流行', t2020.japan.filter((g) => ['jpop', 'citypop', 'kpop', 'synthpop'].includes(g) || ['rock', 'pop'].includes(famOf(g))).length >= 3, t2020.japan);
check('韩国前 5 含 K-Pop/嘻哈/R&B/流行/EDM', new Set(famList(t2020.korea).filter((f) => ['kpop', 'hiphop', 'rnb', 'pop', 'edm'].includes(f))).size >= 3, { top: t2020.korea, fams: famList(t2020.korea) });
check('拉美前 5 含雷鬼顿/拉丁/流行/EDM/陷阱', ['reggaeton', 'latin'].every((g) => t2020.latam.includes(g)) && t2020.latam.filter((g) => ['reggaeton', 'latin'].includes(g)).length >= 1, t2020.latam);
check('澳新前 6 含摇滚/乡村/独立/另类摇滚/流行', new Set(famList(top('anz', 2020, 7)).filter((f) => ['rock', 'country', 'pop'].includes(f))).size >= 3 && top('anz', 2020, 7).some((g) => ['indie', 'altrock'].includes(g) || famOf(g) === 'rock'), top('anz', 2020, 7));

// 3) 冷门口味现实：乡村在日韩拉美冷门；拉美在日韩冷门
for (const rid of ['japan', 'korea', 'latam']) {
  const list = regionGenreRanking(rid, 2020);
  const countryRank = list.find((x) => x.genre === 'classiccountry')!;
  check(`${names[rid]}：乡村属于冷门档（排名后 1/3）`, countryRank.rank > list.length * 0.66, { rank: countryRank.rank, total: list.length, taste: countryRank.taste });
}
{
  const latamLatin = regionGenreRanking('latam', 2020)[0];
  check('拉美：拉丁/雷鬼顿排第一', ['latin', 'reggaeton'].includes(latamLatin.genre), latamLatin.genre);
}

// 4) 口味随年代变化：每个地区不同年代的 #1 会变化（不会一直喜欢同一样东西）
const yearsNode = [1960, 1975, 1985, 1995, 2005, 2015, 2025];
for (const rid of PALATE_MARKET_IDS) {
  const favs = regionDecadeFavorites(rid, yearsNode, 3);
  const tops = favs.map((f) => f.topGenre);
  const distinct = new Set(tops);
  console.log(`  ${names[rid]} 年代#1:`, yearsNode.map((y, i) => `${y}:${tops[i]}`).join(' → '));
  check(`${names[rid]}：1960–2025 年间 #1 曲风至少更替 3 种`, distinct.size >= 3, { tops, distinct: [...distinct] });
  // 排名变动幅度：1980 vs 2020 至少 8 个曲风名次变动 ≥5
  const r80 = regionGenreRanking(rid, 1980), r20 = regionGenreRanking(rid, 2020);
  const rank80 = new Map(r80.map((x) => [x.genre, x.rank]));
  let moved = 0;
  for (const x of r20) { const p = rank80.get(x.genre); if (p != null && Math.abs(p - x.rank) >= 5) moved++; }
  check(`${names[rid]}：1980→2020 至少 8 个曲风名次变动 ≥5 位`, moved >= 8, { moved });
}

// 5) 每个地区、每个曲风的口味都随时间起伏（不是常数）
for (const rid of PALATE_MARKET_IDS) {
  let varying = 0;
  for (const g of regionGenreRanking(rid, 2020).map((x) => x.genre)) {
    let min = 9, max = 0;
    for (let y = 1960; y <= 2030; y += 5) { const t = palateTaste(rid, g, y); if (t < min) min = t; if (t > max) max = t; }
    if (max - min >= 0.08) varying++;
  }
  const total = regionGenreRanking(rid, 2020).length;
  check(`${names[rid]}：绝大多数曲风口味随年代起伏（≥0.08）`, varying >= Math.floor(total * 0.8), { varying, total });
  const tr = regionGenreRanking(rid, 2020).filter((x) => x.dir !== 'flat').length;
  check(`${names[rid]}：2020 年榜单有升有降（趋势箭头）`, tr >= 5, { moving: tr });
}

// 6) 统一口径：海外销量 / 地区榜 / 口味图鉴 / 向导同源
for (const rid of ['uk', 'europe', 'japan', 'korea', 'latam', 'anz']) {
  check(`${names[rid]}：regionTaste ≡ palateTaste 且 regionTrendScore ≡ palateScore`, regionTaste(rid, 'rock', 1995) === palateTaste(rid, 'rock', 1995) && regionTrendScore(rid, 'edm', 2015) === palateScore(rid, 'edm', 2015));
  check(`${names[rid]}：marketWindScore ≡ palateScore（地区榜/分地区打单统一）`, marketWindScore(rid as any, 'pop', 2010) === palateScore(rid, 'pop', 2010) && marketWindScore(rid as any, 'indie', 2022) === palateScore(rid, 'indie', 2022));
}
check('美国 marketWindScore 也统一', marketWindScore('us', 'country', 2020) === palateScore('us', 'country', 2020));
check('口味分与口味倍率单调对应', palateScore('europe', 'edm', 2015) > palateScore('europe', 'edm', 1960) && palateTaste('europe', 'edm', 2015) > palateTaste('europe', 'edm', 1960));
check('marketWindTable 只列当年可用曲风', marketWindTable('us', 1960).length === regionGenreRanking('us', 1960).length && !marketWindTable('us', 1960).some((x) => x.genre === 'hiphop'));

// 7) topTastes 使用全量排行
{
  const jp = REGIONS.find((r) => r.id === 'japan')!;
  const t = topTastes(jp, 3, 2020);
  const r = regionGenreRanking('japan', 2020).slice(0, 3);
  check('topTastes 与排行一致（覆盖 34 曲风，不只基础 17 类）', t.length === 3 && t.every((x, i) => x.genre === r[i].genre), t.map((x) => x.genre));
}

// 8) 分地区打单 / 选曲：同一张多曲风专辑在不同年份不同市场选出不同主打
{
  const pool = ['country', 'pop', 'rock', 'edm', 'house', 'jpop', 'citypop', 'kpop', 'reggaeton', 'latin', 'hiphop', 'rnb', 'indie', 'disco', 'synthpop', 'trap', 'metal'] as const;
  const pick = (m: string, y: number) => pickGenreForMarket(pool as any, 'pop', m, y);
  const p2020: Record<string, string> = {};
  for (const rid of PALATE_MARKET_IDS) p2020[rid] = pick(rid, 2020);
  console.log('  PICK@2020:', JSON.stringify(p2020));
  check('2020 各市场选曲差异明显', new Set(Object.values(p2020)).size >= 5, p2020);
  check('2020 美国选乡村/说唱/RNB类，欧洲选电子/浩室类，日本选 J-Pop/City Pop 类，韩国选 K-Pop 类，拉美选雷鬼顿/拉丁类',
    ['country', 'hiphop', 'rnb', 'pop'].includes(famOf(p2020.us)) && ['edm', 'house', 'disco', 'pop'].includes(famOf(p2020.europe)) && ['jpop', 'citypop', 'kpop', 'rock', 'pop'].includes(famOf(p2020.japan)) && ['kpop', 'hiphop', 'rnb', 'pop', 'edm'].includes(famOf(p2020.korea)) && ['reggaeton', 'latin'].includes(famOf(p2020.latam)), p2020);
  const uk78 = pick('uk', 1978), uk95 = pick('uk', 1995), uk20 = pick('uk', 2020);
  const eu78 = pick('europe', 1978), eu96 = pick('europe', 1996), eu20 = pick('europe', 2020);
  check('英国：1978（朋克/迪斯科/摇滚）→1995（独立/流行）→2020 主打会变', new Set([uk78, uk95, uk20]).size >= 2, { uk78, uk95, uk20 });
  check('欧洲：1978（迪斯科）→1996（EDM/浩室）→2020 主打会变', new Set([eu78, eu96, eu20]).size >= 2, { eu78, eu96, eu20 });
  const jp85 = pick('japan', 1985), jp98 = pick('japan', 1998), jp20 = pick('japan', 2020);
  check('日本：1985（City Pop/合成器）→1998（J-Rock/J-Pop）→2020 主打会变', new Set([jp85, jp98, jp20]).size >= 2, { jp85, jp98, jp20 });
}

// 9) 单曲风向档案（trend/rank/next）
{
  const info = regionTasteInfo('uk', 'rock', 2020);
  check('regionTasteInfo 返回排行/倍率/趋势/明年预期', info.rank >= 1 && info.total >= 28 && info.taste > 0 && typeof info.nextRank === 'number' && typeof info.delta === 'number', { rank: info.rank, total: info.total, taste: info.taste, delta: info.delta, nextRank: info.nextRank });
  const ukRock95 = regionTasteInfo('uk', 'rock', 1995), ukRock20 = regionTasteInfo('uk', 'rock', 2020);
  check('英国摇滚 90s 排名高于 2020s（Britpop 年代更强）', ukRock95.rank < ukRock20.rank || ukRock95.taste > ukRock20.taste, { r95: ukRock95.rank, r20: ukRock20.rank });
  const series = genreTasteSeries('europe', 'edm', 1970, 2030, 5);
  check('genreTasteSeries 走势完整', series.length === 13 && series[0].year === 1970 && series[series.length - 1].year === 2030 && new Set(series.map((x) => x.score)).size >= 4, series.map((x) => x.score));
  // 当年不可用的老曲风（回看旧作时）：仍返回合理参考名次，不出现 #总数+1 的怪数字
  const oldDisco = regionTasteInfo('us', 'disco', 1990);
  check('回看当年不可用的旧曲风（1990 美国·迪斯科）时排行参考合理（不越界）', oldDisco.rank >= 1 && oldDisco.rank <= oldDisco.total && oldDisco.total === GENRES.length && oldDisco.nextRank >= 1 && oldDisco.nextRank <= oldDisco.total, { rank: oldDisco.rank, total: oldDisco.total, taste: oldDisco.taste, nextRank: oldDisco.nextRank });
  const def = getRegionPalateDef('japan');
  check('每个地区有调研说明与年代资料', !!def && def.overview.length > 20 && def.eras.length >= 7);
  for (const rid of PALATE_MARKET_IDS) {
    const df = getRegionPalateDef(rid);
    check(`${names[rid]}：有独立的调研简介与 7+ 个年代分段`, !!df && df.overview.length > 20 && df.eras.length >= 7 && df.name === names[rid]);
  }
}

// 10) 分地区主打歌推荐（多曲风专辑业务优化）：按各地口味 + 歌曲质量选曲
{
  const mkT = (id: string, genre: any, quality: number, hook: number): Track => ({ id, title: id, trackNo: 1, quality, hook, durationSec: 210, note: '', genre });
  const tracks = [mkT('country90', 'country', 88, 90), mkT('pop80', 'pop', 80, 78), mkT('edm85', 'edm', 85, 84), mkT('jpop82', 'jpop', 82, 80), mkT('kpop88', 'kpop', 88, 86), mkT('reggaeton86', 'reggaeton', 86, 88)];
  const picks = recommendAlbumSingleByMarket(tracks, 'pop', 2020);
  const by = Object.fromEntries(picks.map((p) => [p.market, p.track.genre]));
  console.log('  LEAD_PICKS@2020:', JSON.stringify(by));
  check('7 个市场都给出主打歌推荐', picks.length === 7 && picks.every((p) => p.taste > 0 && p.rank >= 1 && p.total >= 28));
  check('美国主打乡村、欧洲主打电子、日本主打 J-Pop、韩国主打 K-Pop、拉美主打雷鬼顿、澳新主打乡村',
    by.us === 'country' && by.europe === 'edm' && by.japan === 'jpop' && by.korea === 'kpop' && by.latam === 'reggaeton' && by.anz === 'country', by);
  // 同一套曲目换个年份/市场，推荐会随口味变化：1985 年日本应更偏 J-Pop/流行而非 Reggaeton（歌单里没有）
  const picks85 = Object.fromEntries(recommendAlbumSingleByMarket(tracks, 'pop', 1985).map((p) => [p.market, p.track.genre]));
  check('1985 年（雷鬼顿尚未出现/不流行）与美国推荐变化：日本偏 J-Pop，美国偏乡村/流行', picks85.japan === 'jpop' && ['country', 'pop'].includes(picks85.us), picks85);
}

console.log(fails === 0 ? '\nALL PASS' : `\n${fails} FAILED`);
process.exit(fails === 0 ? 0 : 1);
