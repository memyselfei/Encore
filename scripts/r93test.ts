/* r93 深度学习回归：第 69 届格莱美（2027）新增 5 个类别
 * 1) 2026 及以前不出现新类别；2027 起出现：最佳亚洲流行表演 / 最佳 R&B 合作或组合表演 / 最佳传统流行演唱 / 最佳传统民谣专辑 / 最佳拉丁歌曲
 * 2) 最佳亚洲流行表演：仅 K-Pop / J-Pop / City Pop 曲风；普通流行单曲（即使口碑更高）不入选
 * 3) 最佳 R&B 合作或组合表演：R&B / Soul 中「乐队艺人」或「含 Feat. 合作」的单曲；无 Feat. 的独唱 R&B 不入选
 * 4) 最佳传统流行演唱：Swing / Jazz 单曲
 * 5) 最佳传统民谣专辑：Folk / Bluegrass / Americana 专辑且须符合格莱美专辑格式（≥5 首且 ≥15 分钟，或 ≥30 分钟）；3 首短专辑不入选
 * 6) 最佳拉丁歌曲：Latin / Reggaeton 单曲；乡村单曲不入选
 * 7) 每个新类别 5 位提名、资格说明含官方口径与「2027 新增」 */
import { newGame } from '../src/game/sim';
import {
  buildAwardsNominations, GRAMMY_2027_START_YEAR, GRAMMY_2027_NEW_CATEGORIES,
  GRAMMY_ASIAN_POP_GENRES, GRAMMY_RNB_COLLAB_GENRES, GRAMMY_TRAD_POP_GENRES, GRAMMY_TRAD_FOLK_GENRES, GRAMMY_LATIN_GENRES,
} from '../src/game/awards';
import type { Artist, GameState, GenreId, Project, Release } from '../src/game/types';

let fails = 0, oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { if (cond) oks++; else fails++; console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`); };
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

function makeArtist(d: GameState, id: string, name: string, kind: 'solo' | 'band' = 'solo'): Artist {
  const a = clone(d.scoutPool[0].artist);
  a.id = id; a.name = name; a.kind = kind; a.genre = 'pop'; a.fame = 60; a.fans = 1_000_000; a.diehardFans = 200_000;
  a.history = { ...a.history, grammyNominations: 0, no1Singles: 0, top10Singles: 0, awards: 0, singlesReleased: 0, albumsReleased: 0 };
  d.artists.push(a);
  return a;
}

function mkProject(d: GameState, artistId: string, pid: string, title: string, type: 'single' | 'album', genre: GenreId, trackCount: number, eachSec: number, feat?: string): Project {
  const tracks = Array.from({ length: trackCount }, (_, i) => ({
    id: `${pid}_t${i + 1}`, title: trackCount === 1 ? title : `${title} Track ${i + 1}`, trackNo: i + 1, quality: 82, hook: 80, durationSec: eachSec, genre,
    note: '', producerId: 'pr1', producerName: '制作人', lyricist: '词曲', composer: '词曲', arranger: '编曲', mixEngineer: '混音',
    ...(i === 0 && feat ? { feat: { name: feat, bonusQ: 1, bonusH: 1, fee: 1000, external: true } } : {}),
  }));
  const p = {
    id: pid, artistId, title, type, variant: undefined, genre, theme: '爱情', status: 'released', tracks, trackCount, cohesion: 80,
    cover: { palette: 0, pattern: 0, font: 0, shape: 0 },
  } as unknown as Project;
  d.projects.push(p);
  return p;
}

function addRel(d: GameState, artistId: string, id: string, title: string, kind: 'single' | 'album', genre: GenreId, reviewScore = 86, trackCount = 1, eachSec = 180, feat?: string): Release {
  const pid = `p_${id}`;
  mkProject(d, artistId, pid, title, kind === 'single' ? 'single' : 'album', genre, kind === 'single' ? 1 : trackCount, eachSec, feat);
  const rel = {
    id: `rel_${id}`, kind, title, artistId, projectId: pid, trackIds: [`${pid}_t1`], genre,
    releaseAbsWeek: 0, releaseYear: 2026, launched: true, editionType: undefined, compilation: undefined, category: 'standard',
    formats: [kind === 'single' ? 'digitalSingle' : 'digitalAlbum'], prices: {}, streaming: true,
    review: { mediaScore: reviewScore, userScore: 9, quote: '', outlet: '', mediaLabel: '', userLabel: '' },
    awardsPushYear: undefined, ai: undefined,
  } as unknown as Release;
  d.releases.push(rel);
  const entry = {
    id: `acc_${id}`, title, artist: d.artists.find((a) => a.id === artistId)?.name ?? 'Unknown', labelId: 'PLAYER', labelName: d.label.name,
    genre, isPlayer: true, points: 50, weeks: 4, peak: 8, releaseId: rel.id, artistId,
  };
  if (kind === 'single') (d.accumulators as any).singles[`acc_${id}`] = entry;
  else (d.accumulators as any).albums[`acc_${id}`] = entry;
  return rel;
}

/* ============================== 1) 常量与年代门槛 ============================== */
{
  check('2027 新类别常量：起始年 2027，5 个新类别、5 组曲风映射与官方公告一致',
    GRAMMY_2027_START_YEAR === 2027 && GRAMMY_2027_NEW_CATEGORIES.length === 5
    && GRAMMY_2027_NEW_CATEGORIES.includes('最佳亚洲流行表演') && GRAMMY_2027_NEW_CATEGORIES.includes('最佳 R&B 合作 / 组合表演')
    && GRAMMY_2027_NEW_CATEGORIES.includes('最佳传统流行演唱') && GRAMMY_2027_NEW_CATEGORIES.includes('最佳传统民谣专辑') && GRAMMY_2027_NEW_CATEGORIES.includes('最佳拉丁歌曲')
    && GRAMMY_ASIAN_POP_GENRES.join(',') === 'kpop,jpop,citypop' && GRAMMY_RNB_COLLAB_GENRES.join(',') === 'rnb,soul'
    && GRAMMY_TRAD_POP_GENRES.join(',') === 'swing,jazz' && GRAMMY_TRAD_FOLK_GENRES.join(',') === 'folk,bluegrass,americana' && GRAMMY_LATIN_GENRES.join(',') === 'latin,reggaeton',
    { cats: GRAMMY_2027_NEW_CATEGORIES });
}

/* ============================== 2) 动态：真实提名流程 ============================== */
{
  const d = newGame({ companyName: 'r93-grammy', color: '#333333', logo: 0, startYear: 2027, difficulty: 'sandbox', seed: 9301 });
  d.releases = []; d.projects = []; d.artists = [];
  (d.accumulators as any).singles = {}; (d.accumulators as any).albums = {};

  // 最佳亚洲流行表演：5 首 K-Pop / J-Pop / City Pop（+ 1 首高口碑普通流行对照）
  const asianGenres: GenreId[] = ['kpop', 'jpop', 'citypop', 'kpop', 'jpop'];
  for (let i = 0; i < 5; i++) { const a = makeArtist(d, `a_asian_${i}`, `亚洲歌手${i}`); addRel(d, a.id, `asian_${i}`, `亚洲热单${i + 1}`, 'single', asianGenres[i]); }
  { const a = makeArtist(d, 'a_pop_ctrl', '普通流行歌手'); addRel(d, a.id, 'pop_ctrl', '流行非亚洲', 'single', 'pop', 94); }

  // 最佳 R&B 合作 / 组合表演：2 支乐队 + 3 首 Feat. 合作（+ 1 首无 Feat. 独唱 R&B 对照）
  for (let i = 0; i < 5; i++) {
    const band = i < 2;
    const a = makeArtist(d, `a_rnb_${i}`, `R&B艺人${i}`, band ? 'band' : 'solo');
    addRel(d, a.id, `rnb_${i}`, `R&B合作${i + 1}`, 'single', i % 2 === 0 ? 'rnb' : 'soul', 86, 1, 180, band ? undefined : `客座歌手${i}`);
  }
  { const a = makeArtist(d, 'a_rnb_solo', 'R&B独唱歌手', 'solo'); addRel(d, a.id, 'rnb_solo', 'R&B独唱', 'single', 'rnb', 94); }

  // 最佳传统流行演唱：5 首 Swing / Jazz 单曲
  const tradGenres: GenreId[] = ['swing', 'jazz', 'swing', 'jazz', 'swing'];
  for (let i = 0; i < 5; i++) { const a = makeArtist(d, `a_trad_${i}`, `传统流行歌手${i}`); addRel(d, a.id, `trad_${i}`, `传统流行${i + 1}`, 'single', tradGenres[i]); }

  // 最佳传统民谣专辑：5 张合格专辑（+ 1 张 3 首短专辑对照）
  const folkGenres: GenreId[] = ['folk', 'bluegrass', 'americana', 'folk', 'bluegrass'];
  for (let i = 0; i < 5; i++) { const a = makeArtist(d, `a_folk_${i}`, `民谣歌手${i}`, i === 0 ? 'band' : 'solo'); addRel(d, a.id, `folk_${i}`, `传统民谣专辑${i + 1}`, 'album', folkGenres[i], 86, 5, 180); }
  { const a = makeArtist(d, 'a_folk_short', '短专辑民谣歌手'); addRel(d, a.id, 'folk_short', '不合格民谣专辑', 'album', 'folk', 94, 3, 120); }

  // 最佳拉丁歌曲：5 首 Latin / Reggaeton 单曲（+ 1 首高口碑乡村对照）
  const latinGenres: GenreId[] = ['latin', 'reggaeton', 'latin', 'reggaeton', 'latin'];
  for (let i = 0; i < 5; i++) { const a = makeArtist(d, `a_latin_${i}`, `拉丁歌手${i}`); addRel(d, a.id, `latin_${i}`, `拉丁热单${i + 1}`, 'single', latinGenres[i]); }
  { const a = makeArtist(d, 'a_country_ctrl', '乡村歌手'); addRel(d, a.id, 'country_ctrl', '乡村非拉丁', 'single', 'country', 94); }

  const old = buildAwardsNominations(d, 2026);
  const oldCats = old.nominations.map((n) => n.category);
  check('2026 年（第 68 届）不生成 2027 新增 5 类（即使存在对应曲风作品）',
    GRAMMY_2027_NEW_CATEGORIES.every((c) => !oldCats.includes(c)),
    { grammy: oldCats.filter((c) => old.nominations.find((n) => n.category === c)?.body === 'grammy') });

  const res = buildAwardsNominations(d, 2027);
  const find = (cat: string) => res.nominations.find((n) => n.body === 'grammy' && n.category === cat);
  const names = (cat: string) => find(cat)?.nominees.map((n) => n.name) ?? [];
  check('2027 年（第 69 届）生成全部 5 个新类别，且各 5 位提名、资格说明含「2027 新增」',
    GRAMMY_2027_NEW_CATEGORIES.every((c) => { const n = find(c); return !!n && n.nominees.length === 5 && n.eligibilityNote.includes('2027 新增'); }),
    GRAMMY_2027_NEW_CATEGORIES.map((c) => ({ c, n: find(c)?.nominees.length, eligible: find(c)?.eligibleCount })));

  check('最佳亚洲流行表演：5 首 K-Pop / J-Pop / City Pop 全部入围，高口碑普通流行单曲不入选',
    names('最佳亚洲流行表演').length === 5 && names('最佳亚洲流行表演').every((n) => n.startsWith('亚洲热单')) && !names('最佳亚洲流行表演').includes('流行非亚洲'),
    names('最佳亚洲流行表演'));
  check('最佳 R&B 合作 / 组合表演：2 支 R&B 乐队 + 3 首 Feat. 合作单曲入围，无 Feat. 的独唱 R&B 不入选',
    names('最佳 R&B 合作 / 组合表演').length === 5 && names('最佳 R&B 合作 / 组合表演').every((n) => n.startsWith('R&B合作')) && !names('最佳 R&B 合作 / 组合表演').includes('R&B独唱'),
    names('最佳 R&B 合作 / 组合表演'));
  check('最佳传统流行演唱：5 首 Swing / Jazz 单曲入围',
    names('最佳传统流行演唱').length === 5 && names('最佳传统流行演唱').every((n) => n.startsWith('传统流行')), names('最佳传统流行演唱'));
  check('最佳传统民谣专辑：5 张合格 Folk / Bluegrass / Americana 专辑入围，3 首短专辑（不合专辑格式）不入选',
    names('最佳传统民谣专辑').length === 5 && names('最佳传统民谣专辑').every((n) => n.startsWith('传统民谣专辑')) && !names('最佳传统民谣专辑').includes('不合格民谣专辑'),
    names('最佳传统民谣专辑'));
  check('最佳拉丁歌曲：5 首 Latin / Reggaeton 单曲入围，乡村单曲不入选',
    names('最佳拉丁歌曲').length === 5 && names('最佳拉丁歌曲').every((n) => n.startsWith('拉丁热单')) && !names('最佳拉丁歌曲').includes('乡村非拉丁'),
    names('最佳拉丁歌曲'));

  // 旧类别不受影响：年度专辑仍按 r92 的格式 + 口碑门槛工作（5 张合格民谣专辑可进 AOTY，短专辑不进）
  check('旧类别回归：2027 年年度专辑仍正常生成，5 张合格民谣专辑可入围，3 首短专辑因格式门槛被排除',
    !!find('年度专辑') && names('年度专辑').length === 5 && !names('年度专辑').includes('不合格民谣专辑'),
    { aoty: names('年度专辑') });
}

console.log(`\n==== r93 结果：${oks} PASS / ${fails} FAIL ====`);
if (fails > 0) process.exit(1);
