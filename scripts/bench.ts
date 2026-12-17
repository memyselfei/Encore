/* 后期性能基准：跑 40 年（1980→2020），测每周推进耗时、状态体积、克隆/序列化耗时与各字段占比 */
import { newGame, advanceWeeksAuto } from '../src/game/sim';
import { signArtistAction, setMasterAutopilot, resolveEventChoiceAction, refreshScoutPoolAction } from '../src/game/actions';
import { demandForType } from '../src/game/artists';

const log = (...a: unknown[]) => console.log(...a);
(globalThis as any).__ENCORE_PROF__ = {};
const d: any = newGame({ companyName: '基准测试', color: '#333', logo: 0, startYear: 1980, difficulty: 'sandbox', seed: 20250101 });
// 签 3 个艺人，模拟真实玩家阵容
for (const c of d.scoutPool.slice(0, 3)) {
  const cand = d.scoutPool.find((x: any) => x.id === c.id);
  if (!cand) continue;
  const base = demandForType(cand, 'full360');
  const r = signArtistAction(d, cand.id, { ...base, advance: base.advance * 2 });
  if (r.ok) continue;
}
setMasterAutopilot(d, true);
for (const a of d.artists) { a.fame = Math.max(a.fame, 35); a.fans = Math.max(a.fans, 200000); a.energy = 90; }
d.label.cash += 50_000_000;

const YEARS = Number(process.argv[2] || 40);
const totalWeeks = 52 * YEARS;
let handled = 0;
const t0 = performance.now();
const yearTimes: string[] = [];
const cloneSamples: { year: number; ms: number }[] = [];
let cloneMsTot = 0, stringifyMsTot = 0, cloneN = 0;
let prevYear = d.date.year, yearStart = performance.now(), weeksInYear = 0;
for (let w = 0; w < totalWeeks; w++) {
  const weekStart = performance.now();
  // 自动拍板事件
  let guard = 0;
  while (d.pendingEvents.length && guard++ < 10) {
    const ev = d.pendingEvents[0];
    const ch = (ev.choices && ev.choices[0]) || ev.options?.[0] || ev.actions?.[0];
    try { resolveEventChoiceAction(d, ev.id, ch?.id ?? ch?.key ?? 'a'); } catch { break; }
    handled++;
  }
  try { advanceWeeksAuto(d, 1); } catch (e) { log('advance error at week', d.date.year, d.date.week, String(e).slice(0, 120)); break; }
  const wkMs = performance.now() - weekStart;
  weeksInYear++;
  // 每 4 周测一次克隆 + 序列化
  if (w % 4 === 0) {
    const c0 = performance.now(); try { structuredClone(d); } catch { /* ignore */ } const cms = performance.now() - c0; cloneMsTot += cms; cloneN++; if (w % 52 === 0) cloneSamples.push({ year: d.date.year, ms: Math.round(cms) });
    const s0 = performance.now(); JSON.stringify({ meta: {}, state: d }); stringifyMsTot += performance.now() - s0;
  }
  if (d.date.year !== prevYear) {
    const avgWk = (performance.now() - yearStart) / Math.max(1, weeksInYear);
    const kb = Math.round(JSON.stringify(d).length / 1024);
    yearTimes.push(`${prevYear}: avg ${avgWk.toFixed(1)}ms/周 (末周操作 ${wkMs.toFixed(1)}ms) · JSON ${kb}KB · 艺人 ${d.artists.length} · 发行 ${d.releases.length} · 本地艺人 ${d.localScene?.artists?.length ?? 0} · 榜单快照 ${d.regionCharts?.length ?? 0}`);
    prevYear = d.date.year; yearStart = performance.now(); weeksInYear = 0;
  }
  if (d.date.year >= 1980 + YEARS) break;
  if (d.gameOver) { log('gameOver', d.gameOver); break; }
}
const total = performance.now() - t0;
log(yearTimes.filter((_, i) => i % 5 === 0 || i === yearTimes.length - 1).join('\n'));
log('总耗时', (total / 1000).toFixed(1), 's · 事件处理', handled, '· 到达', d.date.year, 'W', d.date.week);
log('平均 structuredClone', (cloneMsTot / cloneN).toFixed(1), 'ms · 平均 JSON.stringify', (stringifyMsTot / cloneN).toFixed(1), 'ms（样本', cloneN, '）');
log('各年 structuredClone 抽样:', cloneSamples.map((x) => x.year + '=' + x.ms + 'ms').join(' '));
// 字段体积排行
const sizes: [string, number][] = [];
for (const k of Object.keys(d)) {
  try { sizes.push([k, JSON.stringify(d[k]).length]); } catch { sizes.push([k, 0]); }
}
sizes.sort((a, b) => b[1] - a[1]);
log('顶层字段体积 Top12:', sizes.slice(0, 12).map(([k, v]) => `${k}=${Math.round(v / 1024)}KB`).join(' '));
log('releases 细分:', Math.round(JSON.stringify(d.releases).length / 1024), 'KB; history 条数', d.releases.reduce((t: number, r: any) => t + (r.history?.length ?? 0), 0), '; localReviews', d.releases.reduce((t: number, r: any) => t + (r.localReviews?.length ?? 0), 0));
log('regionChartsMeta keys', Object.keys(d.regionChartsMeta ?? {}).length, Math.round(JSON.stringify(d.regionChartsMeta ?? {}).length / 1024), 'KB');
log('regionYearArchives', Object.keys(d.regionYearArchives ?? {}).length, 'keys', Math.round(JSON.stringify(d.regionYearArchives ?? {}).length / 1024), 'KB');
log('charts.years', Object.keys(d.charts.years).length, Math.round(JSON.stringify(d.charts.years).length / 1024), 'KB; weeklyArchive', d.charts.weeklyArchive.length, Math.round(JSON.stringify(d.charts.weeklyArchive).length / 1024), 'KB; allTimeSingles', Object.keys(d.allTimeSingles).length, Math.round(JSON.stringify(d.allTimeSingles).length / 1024), 'KB');
log('criticsPolls', Math.round(JSON.stringify(d.criticsPolls ?? {}).length / 1024), 'KB; news', d.news.length, '; reviews', d.reviews.length, Math.round(JSON.stringify(d.reviews).length / 1024), 'KB; localScene', Math.round(JSON.stringify(d.localScene ?? {}).length / 1024), 'KB');
const prof = (globalThis as any).__ENCORE_PROF__ as Record<string, number>;
log('阶段耗时占比(累计秒):', Object.entries(prof).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}=${(v / 1000).toFixed(1)}s`).join(' '));
void refreshScoutPoolAction;
