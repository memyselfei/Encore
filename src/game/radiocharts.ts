/* r71：美国格式电台榜（Format Airplay Charts）——按真实电台格式分榜：
 * Pop Airplay（Top 40/CHR-Pop）、Country Airplay、Rhythmic / R&B-Hip-Hop Airplay、Rock / Alternative Airplay、
 * Adult Pop / AC Airplay、Latin Airplay、Dance/Mix Show Airplay、Gospel / Christian Airplay、Smooth Jazz / AAA / Non-Comm；
 * 口径：玩家单曲按逐台本周听众（usRadio 在播台 audienceM）汇总到所属格式；对手单曲按总电台听众 × 流派-格式亲和度权重拆分；
 * Recurrent：按 Billboard / Mediabase 格式差异（Pop/Adult/Rock/Rhythmic 20 周后前 15、Country 前 10 等）转入 Recurrent 池；
 * 旧存档缺省时下一周自动建立；只持久化最新周与轻量统计（weeks/peak/lastPos），不占大量存档空间。
 */
import type { FormatAirplayChart, FormatAirplayRow, FormatAirplayState, FormatAirplayStat, FormatChartId, GameState, GenreId, Release } from './types';
import { formatRecurrentRule } from './radioferment';
import { RADIO_FORMAT_PROFILES } from './radioformats';
import { genreAffinity } from './genres';
import { usRadioStationUniverse } from './radiopromo';
import { metricsForRivalSingle } from './charts';
import { rivalArtistName, rivalLabelOf } from './rivals';

export interface FormatChartDef {
  id: FormatChartId;
  name: string;
  short: string;
  icon: string;
  formats: string[];
  maxRows: number;
  desc: string;
}

export const FORMAT_CHART_DEFS: FormatChartDef[] = [
  {
    id: 'pop', name: 'Pop Airplay 流行电台榜', short: 'Pop', icon: '🎧', maxRows: 40,
    formats: ['Top 40 流行电台'],
    desc: 'CHR / Top 40 主流流行台（Pop Airplay）：青少年与通勤听众的主战场，大台 Power Rotation 每周 60–90 次循环。',
  },
  {
    id: 'country', name: 'Country Airplay 乡村电台榜', short: 'Country', icon: '🤠', maxRows: 60,
    formats: ['乡村电台', '经典乡村电台', '美式民谣 (Americana) 电台', '蓝草电台'],
    desc: '纳什维尔与全美乡村/根源电台（Country Airplay）：受众忠诚，单曲常在榜 20 周以上，慢热磨榜。',
  },
  {
    id: 'rhythmic', name: 'Rhythmic / R&B-Hip-Hop Airplay 节奏电台榜', short: 'Rhythmic', icon: '🎤', maxRows: 50,
    formats: ['都市当代 (Urban) 电台', '嘻哈电台', 'R&B / 灵魂乐电台', '放克电台'],
    desc: 'Urban / Hip-Hop / R&B 电台（Rhythmic 与 R&B/Hip-Hop Airplay 合并口径）：节奏与低音驱动，流媒体与电台高度联动。',
  },
  {
    id: 'rock', name: 'Rock / Alternative Airplay 摇滚电台榜', short: 'Rock', icon: '🎸', maxRows: 40,
    formats: ['经典摇滚电台', '主动摇滚电台', '另类摇滚电台', '金属电台', '朋克电台', '垃圾摇滚电台', '独立 / 校园电台', '高校电台'],
    desc: '经典摇滚 / 主动摇滚 / 另类 / 金属 / 校园电台（Rock & Alternative Airplay 合并口径）：口碑与现场型乐队的基本盘。',
  },
  {
    id: 'adult', name: 'Adult Pop / AC Airplay 成人流行榜', short: 'Adult', icon: '☕', maxRows: 40,
    formats: ['成人流行 (AC) 电台', 'Hot AC 电台', '经典流行电台', '怀旧金曲 (Oldies) 电台', '成人专辑另类 (AAA) 电台'],
    desc: 'Adult Pop（Hot AC）、AC、Classic Pop、Oldies 与 AAA：25–54 岁成人听众，长线磨榜与办公室/车载场景。',
  },
  {
    id: 'latin', name: 'Latin Airplay 拉丁电台榜', short: 'Latin', icon: '💃', maxRows: 40,
    formats: ['拉丁流行电台', '区域墨西哥 (Regional Mexican) 电台', '热带拉丁电台', '雷鬼电台'],
    desc: 'Latin Pop / Regional Mexican / Tropical / Reggae 电台（Latin Airplay）：增长最快的跨文化电台盘。',
  },
  {
    id: 'dance', name: 'Dance / Mix Show Airplay 舞曲电台榜', short: 'Dance', icon: '🪩', maxRows: 25,
    formats: ['舞曲 (Dance) 电台', '电子舞曲 (EDM) 电台', '合成器流行电台'],
    desc: 'Dance / EDM / Synth-Pop 与混音秀（Dance/Mix Show Airplay）：俱乐部与音乐节生态的电台窗口。',
  },
  {
    id: 'gospel', name: 'Gospel / Christian Airplay 福音电台榜', short: 'Gospel', icon: '🙏', maxRows: 25,
    formats: ['福音电台', '基督教 AC 电台'],
    desc: 'Gospel 与 Christian AC 电台：家庭友好、社区忠诚度高，周末与早间收听集中。',
  },
  {
    id: 'jazz', name: 'Smooth Jazz / AAA / Non-Comm 榜', short: 'Jazz/AAA', icon: '🎷', maxRows: 20,
    formats: ['爵士 / Smooth Jazz 电台', '大乐队 / 经典爵士电台', '公共广播电台'],
    desc: 'Smooth Jazz、Big Band 与公共/非商业广播（AAA / NPR 式）：小众但高学历、高收入听众。',
  },
];

export const FORMAT_CHART_DEF_MAP: Record<FormatChartId, FormatChartDef> = Object.fromEntries(FORMAT_CHART_DEFS.map((d) => [d.id, d])) as Record<FormatChartId, FormatChartDef>;

const FORMAT_TO_CHART = new Map<string, FormatChartId>();
for (const d of FORMAT_CHART_DEFS) for (const f of d.formats) FORMAT_TO_CHART.set(f, d.id);

export function formatChartIdForStationFormat(formatName: string): FormatChartId | undefined {
  return FORMAT_TO_CHART.get(formatName);
}

export function formatChartName(id: FormatChartId): string {
  return FORMAT_CHART_DEF_MAP[id]?.name ?? id;
}

function round2(n: number): number {
  return Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;
}

function hash01(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ((h >>> 0) % 10000) / 10000;
}

/* ------------------------------ 流派 → 格式榜亲和度（对手拆分） ------------------------------ */

const AFFINITY_CACHE = new Map<string, Record<FormatChartId, number>>();

function genreChartWeights(genre: GenreId): Record<FormatChartId, number> {
  const hit = AFFINITY_CACHE.get(genre);
  if (hit) return hit;
  const raw = {} as Record<FormatChartId, number>;
  let total = 0;
  for (const d of FORMAT_CHART_DEFS) {
    let score = 0;
    for (const fmt of d.formats) {
      const prof = RADIO_FORMAT_PROFILES.find((p) => p.name === fmt);
      if (!prof) continue;
      const la = genreAffinity(prof.likes, genre);
      const da = genreAffinity(prof.dislikes, genre);
      score += la > 0 ? la : da > 0 ? -0.6 * da : 0.15;
    }
    const w = Math.max(0.03, score / Math.max(1, d.formats.length) + 0.08);
    raw[d.id] = w; total += w;
  }
  for (const d of FORMAT_CHART_DEFS) raw[d.id] = raw[d.id] / (total || 1);
  if (AFFINITY_CACHE.size > 128) AFFINITY_CACHE.clear();
  AFFINITY_CACHE.set(genre, raw);
  return raw;
}

/* ------------------------------ 玩家单曲格式听众拆分 ------------------------------ */

export interface PlayerFormatAirplay { chartId: FormatChartId; audienceM: number; spins: number; activeStations: number; }

/** 取玩家单曲在美国各格式电台的本周听众与播放（逐台在播 status 2/3 汇总；未拍台/未加播为 0） */
export function playerFormatBreakdown(s: GameState, rel: Release): PlayerFormatAirplay[] {
  const ur = rel.usRadio;
  if (!ur?.stations) return [];
  const universe = usRadioStationUniverse(s);
  const acc = new Map<FormatChartId, { aud: number; spins: number; n: number }>();
  for (const st of universe) {
    const cid = FORMAT_TO_CHART.get(st.format);
    if (!cid) continue;
    const p = ur.stations[st.id];
    if (!p || (p.status !== 2 && p.status !== 3)) continue;
    const aud = Number.isFinite(p.audienceM) ? p.audienceM : 0;
    const sp = Number.isFinite(p.spins) ? p.spins : 0;
    if (aud <= 0 && sp <= 0) continue;
    const cur = acc.get(cid) ?? { aud: 0, spins: 0, n: 0 };
    cur.aud += aud; cur.spins += sp; cur.n += 1;
    acc.set(cid, cur);
  }
  return Array.from(acc.entries()).map(([chartId, v]) => ({ chartId, audienceM: round2(v.aud), spins: Math.round(v.spins), activeStations: v.n })).filter((x) => x.audienceM > 0.001);
}

/* ------------------------------ 每周格式榜构建 ------------------------------ */

interface ChartEntry {
  id: string;
  isPlayer: boolean;
  releaseId?: string;
  rivalId?: string;
  title: string;
  artist: string;
  labelName: string;
  genre: GenreId;
  audienceM: number;
  spins?: number;
}

export function emptyFormatAirplayState(): FormatAirplayState {
  return { absWeek: -1, year: 0, week: 0, charts: [], stats: {} };
}

/** 用当前周（玩家 releases + 对手 activeSingles）重建全部格式电台榜，并维护在榜周数 / 最高名次 / Recurrent */
export function buildFormatAirplayState(s: GameState, prev?: FormatAirplayState): FormatAirplayState {
  const absWeek = s.date.absWeek;
  const year = s.date.year;
  const week = s.date.week;
  const stats: Record<string, FormatAirplayStat> = {};
  if (prev?.stats) {
    for (const [k, v] of Object.entries(prev.stats)) {
      if (!v || !Number.isFinite(v.weeks)) continue;
      if (absWeek - (Number.isFinite(v.lastSeenAbs) ? v.lastSeenAbs : absWeek) > 78) continue;
      stats[k] = { ...v };
    }
  }
  const entriesByChart = new Map<FormatChartId, ChartEntry[]>();
  for (const d of FORMAT_CHART_DEFS) entriesByChart.set(d.id, []);

  // 1) 玩家单曲：按逐台听众汇总
  const relByArtist = new Map(s.artists.map((a) => [a.id, a.name] as const));
  for (const a of s.alumni) if (!relByArtist.has(a.id)) relByArtist.set(a.id, a.name);
  for (const rel of s.releases) {
    if (rel.kind !== 'single' || !rel.launched || rel.soldCatalog) continue;
    const parts = playerFormatBreakdown(s, rel);
    if (!parts.length) continue;
    const artistName = relByArtist.get(rel.artistId) ?? '—';
    const imprintName = s.imprints.find((i) => i.id === s.artists.find((a) => a.id === rel.artistId)?.imprintId)?.name ?? s.label.name;
    for (const part of parts) {
      entriesByChart.get(part.chartId)?.push({
        id: rel.id, isPlayer: true, releaseId: rel.id, title: rel.title, artist: artistName, labelName: imprintName,
        genre: rel.genre, audienceM: part.audienceM, spins: part.spins,
      });
    }
  }

  // 2) 对手单曲：按总电台听众 × 流派-格式亲和度 × 稳定抖动拆分
  for (const rv of s.rivals.activeSingles) {
    if (rv.ended) continue;
    let air = 0;
    try { air = metricsForRivalSingle(rv, year).airplay ?? 0; } catch { air = 0; }
    if (!Number.isFinite(air) || air <= 0.001) continue;
    const weights = genreChartWeights(rv.genre);
    const label = rivalLabelOf(s, rv.labelId);
    for (const d of FORMAT_CHART_DEFS) {
      const jitter = 0.82 + hash01(`${rv.id}:${d.id}:${absWeek}`) * 0.36;
      const aud = air * (weights[d.id] ?? 0.05) * jitter;
      if (aud < 0.02) continue;
      entriesByChart.get(d.id)?.push({
        id: rv.id, isPlayer: false, rivalId: rv.id, title: rv.title, artist: rivalArtistName(s, rv.artistId),
        labelName: label?.name ?? label?.short ?? '对手厂牌', genre: rv.genre, audienceM: round2(aud),
      });
    }
  }

  const charts: FormatAirplayChart[] = [];
  for (const def of FORMAT_CHART_DEFS) {
    const entries = entriesByChart.get(def.id) ?? [];
    entries.sort((a, b) => b.audienceM - a.audienceM || a.id.localeCompare(b.id));
    const rule = formatRecurrentRule(def.id);
    const current: ChartEntry[] = [];
    const recurrentRows: FormatAirplayRow[] = [];
    const provisionalPos = new Map<string, number>();
    entries.forEach((e, idx) => provisionalPos.set(e.id, idx + 1));
    const seenKeys = new Set<string>();
    for (const e of entries) {
      const key = `${def.id}:${e.id}`;
      seenKeys.add(key);
      const st = stats[key];
      const prevWeeks = st?.weeks ?? 0;
      if (st?.recurrent) {
        if (e.audienceM >= 0.02) {
          st.lastSeenAbs = absWeek;
          recurrentRows.push({
            id: e.id, isPlayer: e.isPlayer, releaseId: e.releaseId, rivalId: e.rivalId, title: e.title, artist: e.artist, labelName: e.labelName, genre: e.genre,
            audienceM: e.audienceM, spins: e.spins, pos: 0, lastPos: null, peak: st.peak, weeks: st.weeks, recurrent: true,
          });
        }
        continue;
      }
      const provPos = provisionalPos.get(e.id) ?? 999;
      if (prevWeeks >= rule.weeks && provPos > rule.belowPos) {
        stats[key] = { weeks: prevWeeks + 1, peak: st?.peak ?? provPos, lastPos: provPos, lastSeenAbs: absWeek, recurrent: true };
        recurrentRows.push({
          id: e.id, isPlayer: e.isPlayer, releaseId: e.releaseId, rivalId: e.rivalId, title: e.title, artist: e.artist, labelName: e.labelName, genre: e.genre,
          audienceM: e.audienceM, spins: e.spins, pos: 0, lastPos: null, peak: st?.peak ?? provPos, weeks: prevWeeks + 1, recurrent: true,
        });
        continue;
      }
      current.push(e);
    }
    // 清理已跌出榜单的旧条目统计（它们不再出现，由 78 周裁剪自然移除；此处不新增）
    void seenKeys;
    const rows: FormatAirplayRow[] = current.slice(0, def.maxRows).map((e, idx) => {
      const pos = idx + 1;
      const key = `${def.id}:${e.id}`;
      const st = stats[key];
      const weeks = (st?.weeks ?? 0) + 1;
      const peak = Math.min(st?.peak ?? 999, pos);
      const lastPos = st?.lastPos ?? null;
      stats[key] = { weeks, peak, lastPos: pos, lastSeenAbs: absWeek };
      return {
        id: e.id, isPlayer: e.isPlayer, releaseId: e.releaseId, rivalId: e.rivalId, title: e.title, artist: e.artist, labelName: e.labelName,
        genre: e.genre, audienceM: e.audienceM, spins: e.spins, pos, lastPos, peak, weeks,
      };
    });
    recurrentRows.sort((a, b) => b.audienceM - a.audienceM);
    charts.push({
      id: def.id, name: def.name, short: def.short, icon: def.icon, desc: def.desc,
      recurrentNote: rule.note, rows, recurrent: recurrentRows.slice(0, 12),
    });
  }

  // 统计裁剪：只保留最近 78 周出现过的条目，最多 900 条
  const keys = Object.keys(stats);
  if (keys.length > 900) {
    keys.sort((a, b) => (stats[b].lastSeenAbs ?? 0) - (stats[a].lastSeenAbs ?? 0));
    for (const k of keys.slice(900)) delete stats[k];
  }
  return { absWeek, year, week, charts, stats };
}

/** 查询某玩家作品在各格式榜的名次（用于作品页 / 电台面板） */
export function releaseFormatChartStatus(s: GameState, releaseId: string): { chartId: FormatChartId; name: string; icon: string; pos: number; peak: number; weeks: number; lastPos: number | null; recurrent: boolean }[] {
  const state = s.formatAirplay;
  if (!state) return [];
  const out: { chartId: FormatChartId; name: string; icon: string; pos: number; peak: number; weeks: number; lastPos: number | null; recurrent: boolean }[] = [];
  for (const c of state.charts) {
    const row = c.rows.find((r) => r.releaseId === releaseId);
    if (row) { out.push({ chartId: c.id, name: c.name, icon: c.icon, pos: row.pos, peak: row.peak, weeks: row.weeks, lastPos: row.lastPos, recurrent: false }); continue; }
    const rec = c.recurrent.find((r) => r.releaseId === releaseId);
    if (rec) out.push({ chartId: c.id, name: c.name, icon: c.icon, pos: 0, peak: rec.peak, weeks: rec.weeks, lastPos: null, recurrent: true });
  }
  return out;
}
