/* r100.8 回归：credit 署名 → 钱与权利的对应关系
 *   1) artistWroteLyrics：只有歌手本人词曲署名才算「本人创作」，枪手/外援/公司其他艺人都不算；
 *   2) splitPublishingPool：本人词曲 → 公司按 publishingShare 抽成、余归歌手；外援买断 → 整池归公司、歌手 0；
 *      外援池分成 → 作者拿 writerShare、余归公司、歌手 0（不再把「池 − 公司抽成」当艺人词曲分成）；
 *   3) companyPublishingNps：按署名口径重算公司词曲净值（旧存档无 credit 仍按本人创作兼容）。 */
import { newGame } from '../src/game/sim';
import { artistWroteLyrics, splitPublishingPool } from '../src/game/credits';
import { companyPublishingNps, companyPubShareFor } from '../src/game/publishing';
import { PUB_RATE } from '../src/game/economics';
import type { Artist, GameState, Project, Release } from '../src/game/types';

let fails = 0, oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { if (cond) oks++; else fails++; console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`); };
const near = (a: number, b: number, eps = 0.01) => Math.abs(a - b) <= eps;

// ---------- 1) artistWroteLyrics ----------
check('无 project → 本人创作（兼容）', artistWroteLyrics(undefined) === true);
check('无 credit → 本人创作（旧存档兼容）', artistWroteLyrics({ ghostWriter: false }) === true);
check('ghostWriter → 非本人', artistWroteLyrics({ ghostWriter: true, credit: { writerKind: 'artist' } as never }) === false);
check('外援买断 → 非本人', artistWroteLyrics({ credit: { writerSource: 'buyout', writerKind: 'external_writer' } as never }) === false);
check('买断缺 writerKind → 推断 external_writer → 非本人', artistWroteLyrics({ credit: { writerSource: 'buyout' } as never }) === false);
check('公司其他艺人供稿 → 非本人', artistWroteLyrics({ credit: { writerKind: 'internal_artist', writerSource: 'pool_share', writerShare: 0.2 } as never }) === false);
check('本人词曲署名 → 本人', artistWroteLyrics({ credit: { writerKind: 'artist', writerSource: 'pool_share', writerShare: 1 } as never }) === true);

// ---------- 2) splitPublishingPool ----------
const fakeArtist = (share: number, sold = false) => ({ id: 'a1', publishingSoldAbsWeek: sold ? 1 : undefined, contract: { publishingShare: share } } as unknown as Artist);
const pubPool = 140_000;
{
  const a = fakeArtist(0.35);
  const r = splitPublishingPool(pubPool, a, true, { writerSource: 'pool_share', writerKind: 'artist', writerShare: 1 } as never, companyPubShareFor);
  check('本人词曲：公司抽 35% = 49,000', near(r.companyShare, 49_000), r);
  check('本人词曲：歌手拿余下 91,000（只算一次，不重复计 writerShare）', near(r.artistShare, 91_000) && near(r.writerCost, 0), r);

  const r2 = splitPublishingPool(pubPool, a, false, { writerSource: 'buyout', writerKind: 'external_writer', writerShare: 0 } as never, companyPubShareFor);
  check('外援买断：整池归公司 140,000', near(r2.companyShare, pubPool) && near(r2.artistShare, 0) && near(r2.writerCost, 0), r2);

  const r3 = splitPublishingPool(pubPool, a, false, { writerSource: 'pool_share', writerKind: 'external_writer', writerShare: 0.5 } as never, companyPubShareFor);
  check('外援池分成 50%：作者 70,000 / 公司 70,000 / 歌手 0', near(r3.writerCost, 70_000) && near(r3.companyShare, 70_000) && near(r3.artistShare, 0), r3);

  const r4 = splitPublishingPool(pubPool, a, false, { writerSource: 'pool_share', writerKind: 'internal_artist', writerShare: 1 } as never, companyPubShareFor);
  check('公司其他艺人池分成 100%：作者 140,000 / 公司 0 / 歌手 0', near(r4.writerCost, pubPool) && near(r4.companyShare, 0) && near(r4.artistShare, 0), r4);

  const sold = fakeArtist(0.35, true);
  const r5 = splitPublishingPool(pubPool, sold, true, undefined, companyPubShareFor);
  check('词曲份额已售：公司 0 / 歌手（买方）整池', near(r5.companyShare, 0) && near(r5.artistShare, pubPool), r5);
}

// ---------- 3) companyPublishingNps ----------
{
  const d: GameState = newGame({ companyName: 'r1008', color: '#333333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 1008 });
  d.date.absWeek = 60; d.date.year = 2020; d.date.week = 9;
  const a = JSON.parse(JSON.stringify(d.scoutPool[0].artist)) as Artist;
  a.id = 'a1008'; a.name = '署名测试'; a.publishingSoldAbsWeek = undefined;
  a.contract = { ...a.contract, type: 'full360', publishingShare: 0.35 } as unknown as Artist['contract'];
  d.artists.push(a);
  const mkProject = (id: string, patch: Partial<Project>) => {
    d.projects.push({ id, artistId: a.id, type: 'album', title: id, ...patch } as unknown as Project);
  };
  const mkRelease = (id: string, projectId: string, rev: number, launched = true) => {
    d.releases.push({
      id, kind: 'single', artistId: a.id, projectId, title: id, genre: 'pop', releaseAbsWeek: 50, releaseYear: 2020, launched,
      heat: 10, soldCatalog: false, history: [{ absWeek: 58, units: 0, revenue: rev }], totalRevenue: rev, totalCost: 0,
      metrics: { revenue: rev, profit: rev }, campaign: { auto: false, levels: {} },
    } as unknown as Release);
  };
  // A 本人词曲；B 外援买断；C 外援池分成 50%；D 枪手（无 credit）；E 无 project 旧存档
  mkProject('pa', { credit: { writerSource: 'pool_share', writerKind: 'artist', writerShare: 1 } as never });
  mkProject('pb', { credit: { writerSource: 'buyout', writerKind: 'external_writer', writerShare: 0 } as never });
  mkProject('pc', { credit: { writerSource: 'pool_share', writerKind: 'external_writer', writerShare: 0.5 } as never });
  mkProject('pd', { ghostWriter: true } as never);
  const R = 100_000;
  mkRelease('ra', 'pa', R); mkRelease('rb', 'pb', R); mkRelease('rc', 'pc', R); mkRelease('rd', 'pd', R); mkRelease('re', 'no_such_project', R);
  // 已售曲库不计；未发行不计
  mkRelease('rf', 'pa', R); (d.releases[d.releases.length - 1] as Release).soldCatalog = true;
  mkRelease('rg', 'pa', R, false);

  const nps = companyPublishingNps(d, a, 52);
  const expected = R * PUB_RATE * (0.35 + 1 + 0.5 + 1 + 0.35);
  check('companyPublishingNps 按署名口径 = 收入×14%×(0.35/1/0.5/1/0.35)', near(nps, expected, 1), { nps: Math.round(nps), expected: Math.round(expected) });

  // 旧口径（全按 publishingShare）会明显偏低或偏高：本例 5 首中只有 2 首本人署名
  const legacy = R * PUB_RATE * 0.35 * 5;
  check('新口径 ≠ 旧口径（B/C/D 不再被按 0.35 抽）', Math.abs(nps - legacy) > 1, { legacy: Math.round(legacy) });

  // 已售词曲份额：NPS = 0
  const a2 = { ...a, publishingSoldAbsWeek: 60 } as Artist;
  check('词曲份额售出后 NPS = 0', companyPublishingNps(d, a2, 52) === 0);
}

console.log(fails === 0 ? `\nR100.8 TEST PASS (${oks} checks)` : `\nR100.8 TEST FAIL (${fails} failed / ${oks} ok)`);
process.exit(fails === 0 ? 0 : 1);