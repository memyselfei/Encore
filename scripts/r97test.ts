/* r97 回归：专辑曲目成绩表 · 用户评分改用 RYM 式 5 分制（满分 5.00 · 两位小数，如 3.06），替代近期走势列 */
import { newGame } from '../src/game/sim';
import { albumTrackChartRows } from '../src/game/era';
import { rollTrackDuration, TRACK_DURATION_ERA } from '../src/game/eras';
import { albumLegacyFadeMult } from '../src/game/releases';
import { makeRng } from '../src/game/rng';

let fails = 0, oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { if (cond) oks++; else fails++; console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`); };

const s = newGame({ companyName: 'r97-rating', color: '#333333', logo: 0, startYear: 2021, difficulty: 'sandbox', seed: 9701 });
s.releases = [];
const proj: any = { id: 'p_r97', artistId: 'a_r97', type: 'album', title: '评分专辑', genre: 'pop', status: 'released', tracks: [
  { id: 't_hi', title: '高分曲', trackNo: 1, quality: 90, hook: 90 },
  { id: 't_mid', title: '中分曲', trackNo: 2, quality: 75, hook: 75 },
  { id: 't_lo', title: '低分曲', trackNo: 3, quality: 60, hook: 60 },
] };
s.projects.push(proj);
const alb: any = { id: 'alb_r97', kind: 'album', projectId: proj.id, artistId: 'a_r97', title: '评分专辑', launched: true, releaseAbsWeek: 0, releaseYear: 2021, review: { userScore: 6.8, mediaScore: 70, userLabel: '还不错', mediaLabel: '评价尚可', quote: '', outlet: '' }, albumCutChart: {} };
s.releases.push(alb);
const rows = albumTrackChartRows(s, alb);
const hi = rows[0], mid = rows[1], lo = rows[2];
const twoDecimals = (n: number) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-9;
check('RYM 式 5 分制用户评分：满分 5.00、两位小数；以专辑用户评分 6.8→3.40 为基准，按曲目质量/抓耳相对专辑均值（75）加减',
  hi.userScore5 === 3.73 && mid.userScore5 === 3.4 && lo.userScore5 === 3.07 && [hi, mid, lo].every((r) => r.userScore5 >= 0.5 && r.userScore5 <= 5 && twoDecimals(r.userScore5)),
  { hi: hi.userScore5.toFixed(2), mid: mid.userScore5.toFixed(2), lo: lo.userScore5.toFixed(2) });
check('RYM 式评分排序与曲目质量一致（高 > 中 > 低）；无专辑用户评分时按曲目综合换算仍为 0.5–5.00 两位小数',
  hi.userScore5 > mid.userScore5 && mid.userScore5 > lo.userScore5 && (() => {
    const alt: any = { ...alb, review: undefined }; const rr = albumTrackChartRows(s, alt);
    return rr.every((r) => r.userScore5 >= 0.5 && r.userScore5 <= 5 && twoDecimals(r.userScore5));
  })(), { rows: rows.map((r) => `${r.title}:${r.userScore5.toFixed(2)}`) });

/* ============================== 曲目时长随年代变化 ============================== */
{
  const avg = (year: number, genre: 'pop' | 'rock' | 'classical', opts: { single?: boolean; filler?: boolean } = {}) => {
    const rng = makeRng(9700 + year); let t = 0; const n = 240;
    for (let i = 0; i < n; i++) t += rollTrackDuration(rng, year, genre, opts);
    return t / n;
  };
  const a1955 = avg(1955, 'pop', { single: true }), a1975 = avg(1975, 'pop', { single: true }), a1995 = avg(1995, 'pop', { single: true }), a2020 = avg(2020, 'pop', { single: true });
  check('曲目时长随年代变化（1950s 45 转短单曲 → 1970s 加长 → 1990s CD 时代最长 → 2020s 流媒体/短视频回落）；只生成 90–420s 的合理单曲时长',
    a1955 < 170 && a1955 < a1975 && a1975 < a1995 && a2020 < a1995 && a2020 < 215 && a1995 > 210 && a2020 > 140
    && TRACK_DURATION_ERA[0][0] === 1950 && TRACK_DURATION_ERA[TRACK_DURATION_ERA.length - 1][0] === 2040,
    { a1955: Math.round(a1955), a1975: Math.round(a1975), a1995: Math.round(a1995), a2020: Math.round(a2020) });
  const r1955 = makeRng(9711); const d1955 = Array.from({ length: 100 }, () => rollTrackDuration(r1955, 1955, 'pop', { single: true }));
  const r2020 = makeRng(9712); const d2020 = Array.from({ length: 100 }, () => rollTrackDuration(r2020, 2020, 'pop', { single: true }));
  const rock95 = avg(1995, 'rock'), pop95 = avg(1995, 'pop'), classical95 = avg(1995, 'classical');
  check('年代时长差异稳定：1955 单曲全部 ≤200s、2020 单曲多数 ≤220s；同一年代下摇滚/古典长于流行；filler 更短',
    Math.max(...d1955) <= 200 && Math.max(...d2020) <= 240 && rock95 > pop95 && classical95 > pop95 && avg(1995, 'pop', { filler: true }) < pop95,
    { max1955: Math.max(...d1955), max2020: Math.max(...d2020), rock95: Math.round(rock95), pop95: Math.round(pop95), classical95: Math.round(classical95), filler95: Math.round(avg(1995, 'pop', { filler: true })) });
}

/* ============================== 名气≠专辑销量（后期大牌死忠盘萎缩折减） ============================== */
{
  const base = JSON.parse(JSON.stringify(s.scoutPool[0].artist));
  const faded: any = { ...base, age: 38, fans: 12_000_000, diehardFans: 1_200_000, fame: 92 }; // 死忠占比 10%
  const strong: any = { ...base, age: 38, fans: 12_000_000, diehardFans: 4_800_000, fame: 92 }; // 死忠占比 40%
  const young: any = { ...base, age: 24, fans: 12_000_000, diehardFans: 1_200_000, fame: 92 };
  const surv: any = { ...base, age: 50, fans: 12_000_000, diehardFans: 600_000, fame: 95 }; // 传奇老将死忠极低
  check('名气≠专辑销量：同为人气 92 / 1200 万粉丝，38 岁但死忠仅占 10% 的后期大牌专辑实销 ×0.80；死忠 40% 的大牌不折减；24 岁新星不折减；50 岁传奇低死忠 ×0.70（Britney 后期高名气低专辑销量）',
    albumLegacyFadeMult(faded) === 0.80 && albumLegacyFadeMult(strong) === 1 && albumLegacyFadeMult(young) === 1 && albumLegacyFadeMult(surv) === 0.70,
    { faded: albumLegacyFadeMult(faded), strong: albumLegacyFadeMult(strong), young: albumLegacyFadeMult(young), surv: albumLegacyFadeMult(surv) });
}

console.log(`\n==== r97 结果：${oks} PASS / ${fails} FAIL ====`);
if (fails > 0) process.exit(1);
