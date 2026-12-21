/* 榜单历史永久留存：
 * - 美国 Hot 100 / Billboard 200 周榜（含所有上榜条目）：当年以完整结构留在 s.charts.weeklyArchive；
 *   每年年末自动打包为「字符串字典 + 紧凑数组 + LZ Base64 压缩」存入 s.charts.archiveUS[year]，可随时解码浏览任意历史周。
 * - 7 大市场 17 个本地榜 + 全球巡演榜周榜：当年留在 s.regionCharts；年末按榜单打包存入
 *   s.regionChartsArchive[`region:kind:year`]（同压缩格式）并记录周次索引 s.regionChartsWeeks。
 * - 年榜/十年榜/历史总榜/乐评榜归档不变；另在结算时累计「艺人地区榜最佳」与「地区榜冠军周数」，不受周榜快照清理影响。
 * 压缩后 40 年全部周榜仅约数 MB，且只在年末压缩一次；浏览时按年解码并做 LRU 缓存。
 */
import * as LZ from 'lz-string';
import { encodeUSArchive, decodeUSArchive, encodeRegionArchive, decodeRegionArchive, isPackedArchive } from './archivecodec';
import type { AvatarLook, ChartRow, CoverArt, GameState, GenreId, RegionChartEntry, RegionChartKind, RegionChartSnapshot, WeekArchive } from './types';

export interface WeekRef { absWeek: number; year: number; week: number; archived: boolean }

export function absWeekToYearWeek(s: GameState, absWeek: number): { year: number; week: number } {
  const idx = Math.max(0, Math.floor(absWeek / 52));
  return { year: s.startYear + idx, week: (absWeek % 52) + 1 };
}

/* ------------------------------- 字典工具 ------------------------------- */

const str = (arr: string[], i: number): string | undefined => (i >= 0 && i < arr.length ? arr[i] : undefined);

/* ------------------------------- 美国周榜（单曲 + 专辑） ------------------------------- */

function unpackCover(n: number): CoverArt | undefined {
  if (n < 0) return undefined;
  return { palette: n & 15, pattern: (n >> 4) & 15, font: (n >> 8) & 3, shape: (n >> 10) & 3 };
}

function unpackUSRow(a: number[], d: string[], looks: AvatarLook[]): ChartRow {
  const look = a[15] >= 0 ? looks[a[15]] : undefined;
  return {
    pos: 0, // 由调用方按数组顺序补
    id: str(d, a[0]) ?? '', title: str(d, a[1]) ?? '', artist: str(d, a[2]) ?? '', artistId: str(d, a[3]), labelId: str(d, a[4]) ?? 'PLAYER',
    labelName: str(d, a[5]) ?? '', genre: (str(d, a[6]) ?? 'pop') as GenreId, isPlayer: a[7] === 1, points: a[8],
    lastPos: a[9] >= 0 ? a[9] : null, peak: a[10], weeks: a[11], releaseId: str(d, a[12]), rivalId: str(d, a[13]),
    cover: unpackCover(a[14]), artistLook: look,
  };
}

const usCache = new Map<string, WeekArchive[]>();
function cacheKey(prefix: string, blob: string): string {
  // r54：新归档使用二进制压缩流，不同年份的前缀可能高度相似；用全长 FNV-1a 哈希 + 长度避免缓存键碰撞
  let h = 2166136261;
  for (let i = 0; i < blob.length; i++) { h ^= blob.charCodeAt(i); h = Math.imul(h, 16777619); }
  return `${prefix}|${blob.length}|${h >>> 0}|${blob.slice(0, 16)}`;
}
function cachePut<T>(map: Map<string, T>, key: string, val: T): void {
  map.set(key, val);
  if (map.size > 8) { const first = map.keys().next().value; if (first !== undefined) map.delete(first); }
}

/** 年末调用：把该年美国周榜全部打包压缩进 charts.archiveUS[year]，并从最近周列表移除（仍可随时解码查看）
 * r54：改用列式二进制 + LZ 字节压缩（见 archivecodec.ts），年末压缩耗时从 ~370ms 降到 ~10ms，体积约为旧格式的 1/4–1/5 */
export function archiveUSYear(s: GameState, year: number): void {
  const weeks = (s.charts.weeklyArchive ?? []).filter((w) => w.year === year);
  if (!weeks.length) return;
  weeks.sort((a, b) => a.absWeek - b.absWeek);
  if (!s.charts.archiveUS) s.charts.archiveUS = {};
  try { s.charts.archiveUS[String(year)] = encodeUSArchive(year, weeks); } catch { /* ignore */ }
  s.charts.weeklyArchive = (s.charts.weeklyArchive ?? []).filter((w) => w.year !== year);
}

/** 解码某年美国周榜（带缓存）：新格式走二进制解码；旧存档的 lz-string 归档继续走兼容解码 */
export function getUSArchivedYear(s: GameState, year: number): WeekArchive[] | undefined {
  const blob = s.charts.archiveUS?.[String(year)];
  if (!blob) return undefined;
  const key = cacheKey(`us${year}`, blob);
  const hit = usCache.get(key); if (hit) return hit;
  try {
    let weeks: WeekArchive[];
    if (isPackedArchive(blob)) {
      weeks = decodeUSArchive(blob);
    } else {
      const p = JSON.parse(LZ.decompressFromBase64(blob)) as { y: number; s: string[]; l: AvatarLook[]; w: [number, number, number, number[][], number[][]][] };
      weeks = p.w.map(([absWeek, y, wk, sRows, aRows]) => ({
        absWeek, year: y, week: wk,
        singles: sRows.map((a, i) => ({ ...unpackUSRow(a, p.s, p.l), pos: i + 1 })),
        albums: aRows.map((a, i) => ({ ...unpackUSRow(a, p.s, p.l), pos: i + 1 })),
      }));
    }
    cachePut(usCache, key, weeks);
    return weeks;
  } catch { return undefined; }
}

/** 取某一周（absWeek）的美国周榜：优先最近周列表，否则从年度归档解码 */
export function getUSWeekByAbs(s: GameState, absWeek: number): WeekArchive | undefined {
  const cur = (s.charts.weeklyArchive ?? []).find((w) => w.absWeek === absWeek);
  if (cur) return cur;
  const { year, week } = absWeekToYearWeek(s, absWeek);
  const arch = getUSArchivedYear(s, year);
  return arch?.find((w) => w.week === week);
}

/** 所有可查看的美国周榜周次（最新在前）：最近周列表 + 各归档年份的全部周 */
export function listUSWeeks(s: GameState): WeekRef[] {
  const out: WeekRef[] = []; const seen = new Set<number>();
  for (const w of [...(s.charts.weeklyArchive ?? [])].reverse()) {
    if (seen.has(w.absWeek)) continue; seen.add(w.absWeek);
    out.push({ absWeek: w.absWeek, year: w.year, week: w.week, archived: false });
  }
  const years = Object.keys(s.charts.archiveUS ?? {}).map(Number).filter((y) => Number.isFinite(y)).sort((a, b) => b - a);
  for (const y of years) {
    for (let wk = 52; wk >= 1; wk--) {
      const absWeek = (y - s.startYear) * 52 + (wk - 1);
      if (seen.has(absWeek)) continue;
      out.push({ absWeek, year: y, week: wk, archived: true });
    }
  }
  return out;
}

/* ------------------------------- 地区榜周榜（18 张榜） ------------------------------- */

const regionCache = new Map<string, RegionChartSnapshot[]>();

/** 年末调用：把该年所有地区榜周榜打包压缩进 regionChartsArchive，并记录周次索引；已归档快照移出工作集（保留最近 1 周用于“最新周”） */
export function archiveRegionYearSnapshots(s: GameState, year: number): void {
  const snaps = (s.regionCharts ?? []).filter((x) => x.year === year);
  if (!snaps.length) return;
  if (!s.regionChartsArchive) s.regionChartsArchive = {};
  if (!s.regionChartsWeeks) s.regionChartsWeeks = {};
  const groups = new Map<string, RegionChartSnapshot[]>();
  for (const sn of snaps) {
    const k = `${sn.regionId}:${sn.kind}`;
    const arr = groups.get(k); if (arr) arr.push(sn); else groups.set(k, [sn]);
  }
  for (const [chartKey, list] of groups) {
    list.sort((a, b) => a.absWeek - b.absWeek);
    try {
      s.regionChartsArchive[`${chartKey}:${year}`] = encodeRegionArchive(year, list);
      s.regionChartsWeeks[`${chartKey}:${year}`] = list.map((x) => x.absWeek);
    } catch { /* ignore */ }
  }
  const keepFrom = s.date.absWeek - 1;
  s.regionCharts = (s.regionCharts ?? []).filter((x) => x.year !== year || x.absWeek >= keepFrom);
}

/** 解码某市场某榜某年的全部周榜快照（带缓存）：新格式走二进制解码；旧存档继续走 lz-string 兼容解码 */
export function getRegionArchivedYear(s: GameState, regionId: string, kind: RegionChartKind, year: number): RegionChartSnapshot[] | undefined {
  const key0 = `${regionId}:${kind}:${year}`;
  const blob = s.regionChartsArchive?.[key0];
  if (!blob) return undefined;
  const ck = cacheKey(`rg${key0}`, blob);
  const hit = regionCache.get(ck); if (hit) return hit;
  try {
    let snaps: RegionChartSnapshot[];
    if (isPackedArchive(blob)) {
      snaps = decodeRegionArchive(blob, regionId, kind);
    } else {
      const p = JSON.parse(LZ.decompressFromBase64(blob)) as { y: number; s: string[]; w: [number, number, number[][]][] };
      snaps = p.w.map(([absWeek, wk, rows]) => ({
        regionId, kind, absWeek, year: p.y, week: wk,
        entries: rows.map((a, i) => ({
          pos: i + 1, id: str(p.s, a[0]) ?? '', title: str(p.s, a[1]) ?? '', artist: str(p.s, a[2]) ?? '', artistId: str(p.s, a[3]),
          isPlayer: a[4] === 1, releaseId: str(p.s, a[5]), units: a[6], lastPos: a[7] >= 0 ? a[7] : null, peak: a[8], weeks: a[9],
          regionId, kind, gross: a[10] >= 0 ? a[10] : undefined, attendance: a[11] >= 0 ? a[11] : undefined,
        } as RegionChartEntry)),
      }));
    }
    cachePut(regionCache, ck, snaps);
    return snaps;
  } catch { return undefined; }
}

/** 合并某年该榜的归档周与仍在工作集的周（按 absWeek 去重，工作集优先） */
export function getRegionYearSnapshots(s: GameState, regionId: string, kind: RegionChartKind, year: number): RegionChartSnapshot[] {
  const arch = getRegionArchivedYear(s, regionId, kind, year) ?? [];
  const cur = (s.regionCharts ?? []).filter((x) => x.regionId === regionId && x.kind === kind && x.year === year);
  if (!cur.length) return arch;
  const map = new Map<number, RegionChartSnapshot>();
  for (const sn of arch) map.set(sn.absWeek, sn);
  for (const sn of cur) map.set(sn.absWeek, sn);
  return Array.from(map.values()).sort((a, b) => a.absWeek - b.absWeek);
}

/** 取某市场某榜某一周（absWeek）的快照：优先工作集，其次解码年度归档 */
export function getRegionWeekSnapshot(s: GameState, regionId: string, kind: RegionChartKind, absWeek: number): RegionChartSnapshot | undefined {
  const cur = (s.regionCharts ?? []).find((x) => x.regionId === regionId && x.kind === kind && x.absWeek === absWeek);
  if (cur) return cur;
  const { year, week } = absWeekToYearWeek(s, absWeek);
  const arch = getRegionArchivedYear(s, regionId, kind, year);
  return arch?.find((sn) => sn.week === week);
}

/** 所有可查看的周次（最新在前）：工作集快照 + 归档年份（依据 regionChartsWeeks 索引） */
export function regionWeekList(s: GameState, regionId: string, kind: RegionChartKind): WeekRef[] {
  const chartKey = `${regionId}:${kind}`;
  const out: WeekRef[] = []; const seen = new Set<number>();
  const cur = (s.regionCharts ?? []).filter((x) => x.regionId === regionId && x.kind === kind).sort((a, b) => b.absWeek - a.absWeek);
  for (const sn of cur) {
    if (seen.has(sn.absWeek)) continue; seen.add(sn.absWeek);
    out.push({ absWeek: sn.absWeek, year: sn.year, week: sn.week, archived: false });
  }
  const prefix = `${chartKey}:`;
  const keys = Object.keys(s.regionChartsWeeks ?? {}).filter((k) => k.startsWith(prefix)).sort().reverse();
  for (const k of keys) {
    const year = Number(k.slice(prefix.length));
    const list = [...(s.regionChartsWeeks?.[k] ?? [])].sort((a, b) => b - a);
    for (const absWeek of list) {
      if (seen.has(absWeek)) continue; seen.add(absWeek);
      const ref = absWeekToYearWeek(s, absWeek);
      out.push({ absWeek, year: ref.year, week: ref.week, archived: true });
    }
  }
  return out;
}

/** 归档诊断：已留存周数（用于界面提示） */
export function chartRetentionStats(s: GameState): { usWeeks: number; usYears: number; regionWeeks: number; regionYears: number; archiveKB: number } {
  let regionWeeks = 0; const regionYears = new Set<string>();
  for (const [k, list] of Object.entries(s.regionChartsWeeks ?? {})) { regionWeeks += list.length; regionYears.add(k.split(':')[2]); }
  const curKeys = new Set((s.regionCharts ?? []).map((x) => `${x.regionId}:${x.kind}`));
  regionWeeks += curKeys.size > 0 ? Math.max(...Array.from(curKeys).map((k) => (s.regionCharts ?? []).filter((x) => `${x.regionId}:${x.kind}` === k).length)) : 0;
  const usYears = Object.keys(s.charts.archiveUS ?? {}).length;
  const usWeeks = usYears * 52 + (s.charts.weeklyArchive?.length ?? 0);
  let archiveKB = 0;
  for (const v of Object.values(s.charts.archiveUS ?? {})) archiveKB += v.length;
  for (const v of Object.values(s.regionChartsArchive ?? {})) archiveKB += v.length;
  return { usWeeks, usYears, regionWeeks, regionYears: regionYears.size, archiveKB: Math.round(archiveKB / 1024) };
}
