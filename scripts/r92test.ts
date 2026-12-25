/* r92 深度学习回归：
 * 1) Billboard 2027 专辑 SEA 精确校准：付费 1,000 次 / 广告与视频 1,500 次 = 1 张（Billboard 2026-11-09 公告原文；旧实现误用约数 1,100/1,650）
 * 2) 格莱美四大通类提名数：第 61 届（2019）起由 5 位扩至 8 位（年度专辑 / 年度制作 / 年度歌曲 / 最佳新人）
 * 3) 格莱美年度专辑格式门槛（69th Rulebook）：≥5 首不同曲目且总时长 ≥15 分钟，或总时长 ≥30 分钟不限曲目数（取代「至少 6 首」一刀切）
 * 4) 格莱美最佳新人资格：近 4 个资格年内首次发行 + 此前未获提名 + 至少 1 张合格专辑或累计 ≥5 首单曲 / 曲目（不再要求必须当年首次发行）
 * 5) 动态：仅 5 首/15 分钟合格或 ≥30 分钟专辑进入年度专辑提名；出道 2 年前、累计 5 首单曲的艺人可进最佳新人，出道 5 年或作品不足者被排除 */
import { newGame } from '../src/game/sim';
import { albumSeaUnits, albumRuleNoteFor } from '../src/game/eras';
import { computeAlbumChart } from '../src/game/releases';
import {
  grammyAlbumFormatOk, grammyGeneralNomineeCount, grammyBnaWindowOk, grammyBnaBodyOk, buildAwardsNominations,
} from '../src/game/awards';
import type { Artist, GameState, Project, Release } from '../src/game/types';

let fails = 0, oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { if (cond) oks++; else fails++; console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`); };
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

/* ============================== 1) Billboard 2027 专辑 SEA 精确值 ============================== */
{
  const sea26 = albumSeaUnits(2026, { paid: 1000, ad: 2500, video: 99999 });
  const sea27a = albumSeaUnits(2027, { paid: 1000, ad: 250, video: 1250 });
  const sea27b = albumSeaUnits(2027, { paid: 500, ad: 1500, video: 0 });
  const note27 = albumRuleNoteFor(2027);
  const r27 = computeAlbumChart(2027, 0, 0, { paid: 10_000, ad: 10_000, video: 10_000, weighted: 0 }, { paid: 0, ad: 0, video: 0, programmed: 0, total: 0, weighted: 0 }, 1);
  check('2027 专辑 SEA：付费 1000 / 广告与视频 1500 = 1 张（1,000 付费 + 1,500 广告/视频 = 2 张；500 付费 + 1,500 广告 = 1.5 张；2026 仍 1000/2500 且不计视频）',
    Math.abs(sea26 - 2) < 1e-9 && Math.abs(sea27a - 2) < 1e-9 && Math.abs(sea27b - 1.5) < 1e-9 && Math.abs(r27.sea - albumSeaUnits(2027, { paid: 10_000, ad: 10_000, video: 10_000 })) < 1e-9,
    { sea26, sea27a, sea27b, r27: +r27.sea.toFixed(4) });
  check('2027 专辑规则说明改为精确 1000/1500（不再出现 1100/1650），且保留 YouTube 回归与目录规则说明',
    note27.includes('1000') && note27.includes('1500') && note27.includes('2027 新规') && note27.includes('YouTube') && !/1100|1650/.test(note27),
    { note27: note27.slice(0, 90) });
}

/* ============================== 2) 格莱美通类提名数 / 年度专辑格式 / 最佳新人纯函数 ============================== */
{
  check('格莱美四大通类提名数：2018 及以前 5 位；第 61 届（2019）起 8 位',
    grammyGeneralNomineeCount(1959) === 5 && grammyGeneralNomineeCount(2018) === 5 && grammyGeneralNomineeCount(2019) === 8 && grammyGeneralNomineeCount(2026) === 8,
    [1959, 2018, 2019, 2026].map((y) => grammyGeneralNomineeCount(y)));
  check('年度专辑格式门槛：5 首 + 15 分钟（900 秒）合格、899 秒不合格；3 首但 30 分钟（1800 秒）合格；4 首 1799 秒不合格；缺时长按每首约 3:20 估；无元数据旧存档 / 对手按合格处理',
    grammyAlbumFormatOk(5, 900) === true && grammyAlbumFormatOk(5, 899) === false && grammyAlbumFormatOk(3, 1800) === true
    && grammyAlbumFormatOk(4, 1799) === false && grammyAlbumFormatOk(6, undefined) === true && grammyAlbumFormatOk(4, undefined) === false
    && grammyAlbumFormatOk(undefined, undefined) === true,
    { ok5900: grammyAlbumFormatOk(5, 900), bad5899: grammyAlbumFormatOk(5, 899), ok3_1800: grammyAlbumFormatOk(3, 1800), bad4_1799: grammyAlbumFormatOk(4, 1799), est6: grammyAlbumFormatOk(6, undefined), est4: grammyAlbumFormatOk(4, undefined) });
  check('最佳新人资格辅助：首次发行须在近 4 个资格年内（含当年，year−debut ≤ 3；5 年前出道不合格）；至少 1 张合格专辑或累计 5 首单曲/曲目',
    grammyBnaWindowOk(2025, 2025) === true && grammyBnaWindowOk(2022, 2025) === true && grammyBnaWindowOk(2021, 2025) === false && grammyBnaWindowOk(undefined, 2025) === false
    && grammyBnaBodyOk(1, 0, 0) === true && grammyBnaBodyOk(0, 5, 0) === true && grammyBnaBodyOk(0, 4, 5) === true && grammyBnaBodyOk(0, 4, 4) === false,
    { win2025: grammyBnaWindowOk(2025, 2025), win2022: grammyBnaWindowOk(2022, 2025), win2021: grammyBnaWindowOk(2021, 2025), body5: grammyBnaBodyOk(0, 5, 0), body4: grammyBnaBodyOk(0, 4, 4) });
}

/* ============================== 3) 动态：年度专辑格式门槛进入真实提名流程 ============================== */
function makeArtist(d: GameState, id: string, name: string, priorNoms = 0): Artist {
  const a = clone(d.scoutPool[0].artist);
  a.id = id; a.name = name; a.fame = 40; a.fans = 300_000; a.diehardFans = 40_000;
  a.history = { ...a.history, grammyNominations: priorNoms, no1Singles: 0, top10Singles: 0, awards: 0, singlesReleased: 0, albumsReleased: 0 };
  d.artists.push(a);
  return a;
}
function addSingle(d: GameState, artistId: string, id: string, year: number, title: string, reviewScore = 86): Release {
  const rel = {
    id, kind: 'single', title, artistId, projectId: 'p_' + id, trackIds: ['t_' + id], genre: 'pop', releaseAbsWeek: 0, releaseYear: year,
    launched: true, editionType: undefined, compilation: undefined, category: 'standard', formats: ['digitalSingle'], prices: {}, streaming: true,
    review: { mediaScore: reviewScore, userScore: 9, quote: '', outlet: '', mediaLabel: '', userLabel: '' }, awardsPushYear: undefined, ai: undefined,
  } as unknown as Release;
  d.releases.push(rel);
  return rel;
}
function addAlbum(d: GameState, artistId: string, id: string, year: number, title: string, trackCount: number, eachSec: number, reviewScore = 86): Release {
  const pid = 'p_' + id;
  const tracks = Array.from({ length: trackCount }, (_, i) => ({
    id: `t_${id}_${i}`, title: `${title} Track ${i + 1}`, trackNo: i + 1, durationSec: eachSec, quality: 80, hook: 80, genre: 'pop', producerId: 'pr1', producerName: 'P', lyricist: 'L', composer: 'C', arranger: 'A', mixEngineer: 'M', note: '',
  }));
  const proj = { id: pid, artistId, title, type: 'album', variant: undefined, genre: 'pop', theme: '爱情', status: 'released', tracks, trackCount, cover: { palette: 0, pattern: 0, font: 0, shape: 0 } } as unknown as Project;
  d.projects.push(proj);
  const rel = {
    id, kind: 'album', title, artistId, projectId: pid, trackIds: tracks.map((t) => t.id), genre: 'pop', releaseAbsWeek: 0, releaseYear: year,
    launched: true, editionType: undefined, compilation: undefined, category: 'standard', formats: ['digitalAlbum'], prices: {}, streaming: true,
    review: { mediaScore: reviewScore, userScore: 9, quote: '', outlet: '', mediaLabel: '', userLabel: '' }, awardsPushYear: undefined, ai: undefined,
  } as unknown as Release;
  d.releases.push(rel);
  return rel;
}
{
  const s = newGame({ companyName: 'r92-aoty', color: '#333333', logo: 0, startYear: 2025, difficulty: 'sandbox', seed: 9201 });
  const year = s.date.year;
  s.releases = []; s.projects = [];
  // 5 张合格：A 5 首 × 180 秒 = 900 秒（正好 15 分钟）；B 4 首 × 470 秒 = 1,880 秒（超 30 分钟）
  for (let i = 0; i < 3; i++) addAlbum(s, `a_ok5_${i}`, `alb_ok5_${i}`, year, `合格专辑·五首${i}`, 5, 180);
  for (let i = 0; i < 2; i++) addAlbum(s, `a_ok30_${i}`, `alb_ok30_${i}`, year, `合格专辑·长时长${i}`, 4, 470);
  // 2 张不合格：5 首 × 150 秒 = 750 秒（12.5 分钟）；3 首 × 500 秒 = 1,500 秒（25 分钟）
  addAlbum(s, 'a_bad_short', 'alb_bad_short', year, '不合格专辑·时长不足', 5, 150);
  addAlbum(s, 'a_bad_few', 'alb_bad_few', year, '不合格专辑·曲目与时长均不足', 3, 500);
  const res = buildAwardsNominations(s, year);
  const aoty = res.nominations.find((n) => n.body === 'grammy' && n.category === '年度专辑');
  const names = aoty?.nominees.map((n) => n.name) ?? [];
  check('年度专辑格式门槛实测：5 张合格专辑（5 首/15 分钟或 ≥30 分钟）全部进入提名，5 首/12.5 分钟与 3 首/25 分钟两张被排除',
    !!aoty && aoty.eligibleCount === 5 && names.length === 5 && names.every((n) => n.startsWith('合格专辑')) && !names.some((n) => n.startsWith('不合格专辑')),
    { eligible: aoty?.eligibleCount, names, note: aoty?.eligibilityNote?.slice(0, 110) });
  check('年度专辑资格说明更新：含「至少 5 首」「≥15 分钟」「≥30 分钟」与 2019 起通类 8 位提名',
    !!aoty && aoty.eligibilityNote.includes('至少 5 首') && aoty.eligibilityNote.includes('≥15 分钟') && aoty.eligibilityNote.includes('≥30 分钟') && aoty.eligibilityNote.includes('8 位提名'),
    { note: aoty?.eligibilityNote });
}

/* ============================== 4) 动态：最佳新人资格（近 4 年首次发行 + 最低作品量 + 未获提名） ============================== */
{
  const s = newGame({ companyName: 'r92-bna', color: '#333333', logo: 0, startYear: 2025, difficulty: 'sandbox', seed: 9202 });
  const year = s.date.year;
  s.releases = []; s.projects = [];
  const singles: Record<string, any> = {};
  (s.accumulators as any).singles = singles;
  (s.accumulators as any).albums = {};
  let accN = 0;
  const addToAcc = (artist: Artist, rel: Release) => {
    singles[`acc_r92_${accN++}`] = {
      id: `acc_r92_${accN}`, title: rel.title, artist: artist.name, labelId: 'PLAYER', labelName: s.label.name, genre: 'pop', isPlayer: true,
      points: 55, weeks: 4, peak: 6, releaseId: rel.id, artistId: artist.id,
    };
  };
  // 5 位合格新人：2 年前首发 4 首 + 今年首发 1 首 = 累计 5 首单曲（旧规则「必须今年首次发行」会把 TA 们全部排除）
  for (let i = 0; i < 5; i++) {
    const a = makeArtist(s, `a_bna_ok_${i}`, `厚积薄发新人${i}`);
    for (let j = 0; j < 4; j++) addSingle(s, a.id, `old_${i}_${j}`, year - 2 + (j % 2), `旧单曲${i}-${j}`);
    const cur = addSingle(s, a.id, `cur_${i}`, year, `今年突破单曲${i}`);
    addToAcc(a, cur);
  }
  // 出道 5 年（超出 4 个资格年）：有 5 首单曲 + 今年单曲，仍应排除
  {
    const a = makeArtist(s, 'a_bna_old', '出道五年歌手');
    for (let j = 0; j < 4; j++) addSingle(s, a.id, `old5_${j}`, year - 5, `远古单曲${j}`);
    addToAcc(a, addSingle(s, a.id, 'cur_old5', year, '今年单曲·五年'));
  }
  // 出道 1 年但只有 2 首单曲：作品量不足，排除
  {
    const a = makeArtist(s, 'a_bna_few', '作品不足新人');
    addSingle(s, a.id, 'old_few', year - 1, '去年单曲');
    addToAcc(a, addSingle(s, a.id, 'cur_few', year, '今年单曲·不足'));
  }
  // 已经拿过格莱美提名：排除
  {
    const a = makeArtist(s, 'a_bna_nom', '已获提名歌手', 2);
    for (let j = 0; j < 4; j++) addSingle(s, a.id, `old_nom_${j}`, year - 1, `旧单曲nom${j}`);
    addToAcc(a, addSingle(s, a.id, 'cur_nom', year, '今年单曲·已提名'));
  }
  const res = buildAwardsNominations(s, year);
  const bna = res.nominations.find((n) => n.body === 'grammy' && n.category === '最佳新人');
  const names = bna?.nominees.map((n) => n.artistName) ?? [];
  check('最佳新人资格实测：出道 2 年、累计 5 首单曲的 5 位艺人全部进入提名；出道 5 年 / 仅 2 首单曲 / 已获格莱美提名者被排除',
    !!bna && bna.eligibleCount === 5 && names.length === 5 && names.every((n) => n.startsWith('厚积薄发新人')) && !names.some((n) => /出道五年|作品不足|已获提名/.test(n)),
    { eligible: bna?.eligibleCount, names, note: bna?.eligibilityNote?.slice(0, 120) });
  check('最佳新人资格说明更新：含「近 4 个资格年」「5 首单曲」「8 位提名」',
    !!bna && bna.eligibilityNote.includes('近 4 个资格年') && bna.eligibilityNote.includes('5 首单曲') && bna.eligibilityNote.includes('8 位提名'),
    { note: bna?.eligibilityNote });
}

console.log(`\n==== r92 结果：${oks} PASS / ${fails} FAIL ====`);
if (fails > 0) process.exit(1);
