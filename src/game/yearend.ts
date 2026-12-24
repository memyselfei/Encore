/* r83：Billboard 式年榜（跨年榜期 + Top 100 单曲 / Top 200 专辑 + 永久归档）与历史总榜完整展示辅助
 * 现实依据：
 *  - Billboard 年终榜是“榜期（chart year）”内周榜表现的累计，而非自然年 1–12 月或发行年份：年度 Hot 100 收录该榜年每周表现最强的 100 首单曲
 *    （Billboard 200 年终榜 200 张专辑）；榜期通常约 52 周，覆盖上年 10–11 月至本年 10–11 月（例：2025 榜期 2024-10-26 至 2025-10-18，
 *    2026 榜期 2025-10-25 至 2026-10-17；2012 榜期 2011-12-03 至 2012-11-24）。
 *  - 因此跨年热单会连续出现在多个年榜：1989 年发行、在榜到 1991 年的单曲，按 1989 / 1990 / 1991 三个榜期各自累计，出现在三年的年榜里；
 *    第 101 名不进 Hot 100 年榜、第 201 名不进 Billboard 200 年榜，作品页也不显示该年名次。
 *  - 全部历史年榜永久归档（Billboard 官网可回看任意年份），本作：年度累计从上年 45 周滚动到本年 44 周（52 周），第 44 周末封存快照，
 *    年末总结时按快照冻结正式年榜（Top 100 / Top 200）；旧存档旧版 Top 40 年榜在可行时用已归档周榜按同一榜期重建。 */

import type { AccumEntry, GameState, YearArchive, YearEndPeriod } from './types';

export const YEAR_END_SINGLES_LIMIT = 100; // Year-End Hot 100 Songs
export const YEAR_END_ALBUMS_LIMIT = 200;  // Year-End Billboard 200 Albums
export const CHART_YEAR_START_WEEK = 45;   // 新榜期从上年第 45 周开始累计（上榜期约 52 周）
export const CHART_YEAR_END_WEEK = 44;     // 第 44 周结算后封存，进入年末公布期

export function yearEndLimit(kind: 'single' | 'album'): number {
  return kind === 'single' ? YEAR_END_SINGLES_LIMIT : YEAR_END_ALBUMS_LIMIT;
}

/** 把绝对周次转为游戏内年份/周次（第 1 周 = 每年年初） */
export function absWeekToDate(s: GameState, absWeek: number): { year: number; week: number } {
  const a = Math.max(0, Math.floor(Number.isFinite(absWeek) ? absWeek : 0));
  return { year: (s.startYear ?? 1950) + Math.floor(a / 52), week: (a % 52) + 1 };
}

export function makeYearEndPeriod(s: GameState, year: number, startAbsWeek: number, endAbsWeek: number, weeks: number): YearEndPeriod {
  const start = absWeekToDate(s, startAbsWeek);
  const end = absWeekToDate(s, endAbsWeek);
  const n = Math.max(1, Math.round(weeks));
  const label = `${start.year} 年第 ${start.week} 周 – ${end.year} 年第 ${end.week} 周（${n} 周）`;
  return { year, startAbsWeek, endAbsWeek, startYear: start.year, startWeek: start.week, endYear: end.year, endWeek: end.week, weeks: n, label };
}

/** 某年终榜的理论榜期（上年第 45 周 → 本年第 44 周）；开局首年从第 1 周开始，故只有 44 周 */
export function standardChartYearPeriod(s: GameState, year: number): YearEndPeriod {
  const endAbs = (year - s.startYear) * 52 + (CHART_YEAR_END_WEEK - 1);
  const rawStart = endAbs - 51;
  const startAbs = Math.max(0, rawStart);
  const weeks = Math.max(1, endAbs - startAbs + 1);
  return makeYearEndPeriod(s, year, startAbs, Math.max(startAbs, endAbs), weeks);
}

/** 当前正在累计的榜期信息（用于实时年榜 UI） */
export interface ChartYearLiveMeta {
  year: number;
  weeksDone: number;
  totalWeeks: number;
  startAbsWeek: number;
  endAbsWeek: number;
  periodLabel: string;
}

export function chartYearLiveMeta(s: GameState): ChartYearLiveMeta {
  const year = s.accumulators?.year ?? s.date.year;
  const std = standardChartYearPeriod(s, year);
  const startAbsWeek = s.accumulators?.chartYearStartAbsWeek ?? std.startAbsWeek;
  const endAbsWeek = std.endAbsWeek;
  const totalWeeks = Math.max(1, endAbsWeek - startAbsWeek + 1);
  const weeksDone = Math.max(0, Math.min(totalWeeks, s.accumulators?.chartYearWeeks ?? 0));
  const label = makeYearEndPeriod(s, year, startAbsWeek, endAbsWeek, totalWeeks).label;
  return { year, weeksDone, totalWeeks, startAbsWeek, endAbsWeek, periodLabel: label };
}

/** 去掉历史数组（年榜归档只保留名次/积分/峰值/周数等展示字段，减小存档） */
export function compactAccEntry(e: AccumEntry): AccumEntry {
  const { history: _h, posHistory: _p, ...rest } = e;
  const out: AccumEntry = { ...rest };
  return out;
}

export function compactAccMap(map: Record<string, AccumEntry> | undefined): Record<string, AccumEntry> {
  const out: Record<string, AccumEntry> = {};
  for (const [k, v] of Object.entries(map ?? {})) out[k] = compactAccEntry(v);
  return out;
}

export function sortAccMap(map: Record<string, AccumEntry> | undefined, limit?: number): AccumEntry[] {
  const arr = Object.values(map ?? {}).slice().sort((a, b) => b.points - a.points || a.peak - b.peak || b.weeks - a.weeks || String(a.id).localeCompare(String(b.id)));
  return (limit != null ? arr.slice(0, limit) : arr).map(compactAccEntry);
}

export interface YearEndView {
  year: number;
  kind: 'single' | 'album';
  status: 'archived' | 'pending' | 'live' | 'none';
  entries: AccumEntry[];
  limit: number;
  period?: YearEndPeriod;
  legacy?: boolean;
  archive?: YearArchive;
}

/** 年榜统一查询：已归档 > 已封存待公布（快照） > 当前实时累计；超过 Top 100 / Top 200 的不返回 */
export function yearEndView(s: GameState, year: number, kind: 'single' | 'album'): YearEndView {
  const limit = yearEndLimit(kind);
  const archived = s.charts.years?.[String(year)];
  if (archived) {
    const entries = (kind === 'single' ? archived.singles : archived.albums) ?? [];
    return { year, kind, status: 'archived', entries: entries.slice(0, limit), limit, period: archived.period, legacy: archived.legacy, archive: archived };
  }
  const snap = s.charts.yearEndSnapshots?.[String(year)];
  if (snap) {
    const src = kind === 'single' ? snap.singles : snap.albums;
    return { year, kind, status: 'pending', entries: sortAccMap(src, limit), limit, period: snap.period };
  }
  const liveYear = s.accumulators?.year ?? s.date.year;
  if (year === liveYear) {
    const src = kind === 'single' ? s.accumulators.singles : s.accumulators.albums;
    return { year, kind, status: 'live', entries: sortAccMap(src, limit), limit, period: undefined };
  }
  return { year, kind, status: 'none', entries: [], limit };
}

/** 年榜可选年份：全部已归档年份 + 已封存快照年份 + 当前实时榜期年份 */
export function yearEndAvailableYears(s: GameState): number[] {
  const set = new Set<number>();
  for (const k of Object.keys(s.charts.years ?? {})) { const n = Number(k); if (Number.isFinite(n)) set.add(n); }
  for (const k of Object.keys(s.charts.yearEndSnapshots ?? {})) { const n = Number(k); if (Number.isFinite(n)) set.add(n); }
  const live = s.accumulators?.year ?? s.date.year;
  set.add(live);
  return Array.from(set).sort((a, b) => b - a);
}
