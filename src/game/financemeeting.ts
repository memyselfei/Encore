/* r1020：年度财务大会 —— 员工部门（财务 / 宣传）给「旗下每位歌手的每个作品」做年度复盘，
 * 含已离队（alumni）歌手的作品；部门只出分析与建议，最后由老板拍板（加码 boost / 维持 hold / 收缩 cut）。
 * 年末由 processYearEnd 自动生成一份存档；老板在年终总结「财务大会」页逐项拍版或一键照准。 */
import type { GameState, FinanceMeeting, FinanceMeetingItem, Release } from './types';
import { clamp } from './rng';
import { roleTeamInfo } from './roles';
import { news } from './releases';

const fmtUsd = (n: number): string => `${n < 0 ? '-' : ''}$${Math.abs(Math.round(n)).toLocaleString()}`;

function sumYear(r: Release, year: number): { units: number; revenue: number; profit: number } {
  let units = 0, revenue = 0, profit = 0;
  for (const h of r.history ?? []) {
    if (h.year !== year) continue;
    units += h.units ?? 0;
    revenue += h.revenue ?? 0;
    profit += h.profit ?? 0;
  }
  return { units, revenue, profit };
}

const KIND_CN: Record<string, string> = { single: '单曲', album: '专辑' };

function buildNote(s: GameState, r: Release, artistName: string, active: boolean, yearUnits: number, yearRevenue: number, yearProfit: number, prevUnits: number, sinceRelease: number, finName: string, finSkill: number): { note: string; suggestion: FinanceMeetingItem['suggestion'] } {
  const lifeProfit = (r.totalRevenue ?? 0) - (r.totalCost ?? 0);
  const kind = r.category === 'dvd' ? '影像' : r.editionType ? '特别版本' : KIND_CN[r.kind] ?? '作品';
  const parts: string[] = [];
  parts.push(`${finName}（${finSkill}★）复盘：${kind}《${r.title}》（${artistName}${active ? '' : ' · 已离队'}）`);
  if (yearUnits > 0) {
    const yoy = prevUnits > 0 ? `同比${yearUnits >= prevUnits ? ' +' : ' '}${Math.round(((yearUnits - prevUnits) / prevUnits) * 100)}%` : (sinceRelease > 1 ? '（去年无出货）' : '');
    parts.push(`本年销量 ${Math.round(yearUnits).toLocaleString()}${yoy ? `（${yoy}）` : ''}，营收 ${fmtUsd(yearRevenue)}，利润 ${fmtUsd(yearProfit)}。`);
  } else if (r.launched) {
    parts.push(`本年无新增销量，只有长尾版税与少量库存；`);
  } else {
    parts.push(`尚未发行，本年在做蓄水与预热。`);
  }
  parts.push(`生涯累计 ${Math.round(r.totalUnits ?? 0).toLocaleString()} 件、总利润 ${fmtUsd(lifeProfit)}。`);

  let suggestion: FinanceMeetingItem['suggestion'] = 'hold';
  const margin = yearRevenue > 0 ? yearProfit / yearRevenue : 0;
  if (!r.launched) {
    suggestion = 'boost';
    parts.push('作品未发，建议保留预算择期上架。');
  } else if (yearProfit > 0 && yearUnits > 0) {
    const growing = prevUnits > 0 ? yearUnits >= prevUnits * 0.92 : sinceRelease <= 2;
    if (growing && margin >= 0.18) {
      suggestion = 'boost';
      parts.push('仍有赚钱能力且走势健康，建议明年继续倾斜宣传预算。');
    } else if (margin >= 0.08 && yearUnits >= 500) {
      suggestion = 'hold';
      parts.push('进入长尾稳定期，维持常规渠道即可。');
    } else {
      suggestion = 'hold';
      parts.push('体量已小，建议常规维护、避免追加投放。');
    }
  } else if (yearProfit < 0) {
    if (yearUnits > 0 && sinceRelease <= 2) {
      suggestion = 'hold';
      parts.push('本年在回本期（高投入摊薄），建议再观察一年。');
    } else {
      suggestion = 'cut';
      parts.push('持续亏损，建议收缩宣传与实体铺货。');
    }
  } else {
    if (yearUnits <= 0 && sinceRelease >= 3) {
      suggestion = 'cut';
      parts.push('发行已超三年、本年零出货，建议停止追加投入。');
    } else {
      suggestion = 'hold';
      parts.push('收支基本持平，维持现状。');
    }
  }
  return { note: parts.join(''), suggestion };
}

/** 生成某一年的财务大会记录（不检查是否已存在；由 processYearEnd / 手动补做调用） */
export function buildFinanceMeeting(s: GameState, year: number): FinanceMeeting {
  const fin = roleTeamInfo(s, 'finance');
  const finName = fin.lead ? fin.lead.name : '财务部（暂无CFO，由老板兼管）';
  const finSkill = fin.lead ? Math.round(fin.effectiveSkill) : 0;

  const items: FinanceMeetingItem[] = [];
  for (const r of s.releases) {
    const active = s.artists.some((a) => a.id === r.artistId);
    const artist = active ? s.artists.find((a) => a.id === r.artistId) : s.alumni.find((a) => a.id === r.artistId);
    if (!artist) continue;
    const cur = sumYear(r, year);
    const prev = sumYear(r, year - 1);
    const sinceRelease = Math.max(0, year - (r.releaseYear ?? year));
    const { note, suggestion } = buildNote(s, r, artist.name, active, cur.units, cur.revenue, cur.profit, prev.units, sinceRelease, finName, finSkill);
    const lifeProfit = (r.totalRevenue ?? 0) - (r.totalCost ?? 0);
    items.push({
      releaseId: r.id,
      title: r.title,
      kind: r.kind,
      artistId: r.artistId,
      artistName: artist.name,
      artistActive: active,
      yearUnits: Math.round(cur.units),
      yearRevenue: Math.round(cur.revenue),
      yearProfit: Math.round(cur.profit),
      lifeUnits: Math.round(r.totalUnits ?? 0),
      lifeRevenue: Math.round(r.totalRevenue ?? 0),
      lifeProfit: Math.round(lifeProfit),
      peak: r.kind === 'single' ? r.peakSingle : r.peakAlbum,
      staffNote: note,
      suggestion,
    });
  }
  // 排序：按本年营收降序，无收入的本年利润高的在前
  items.sort((a, b) => b.yearRevenue - a.yearRevenue || b.yearProfit - a.yearProfit || b.lifeRevenue - a.lifeRevenue);

  const yearRevenue = items.reduce((t, x) => t + x.yearRevenue, 0);
  const yearProfit = items.reduce((t, x) => t + x.yearProfit, 0);
  const activeN = items.filter((x) => x.artistActive).length;
  const formerN = items.length - activeN;
  const headline = `${year} 年度财务大会：复盘 ${items.length} 部作品（在役歌手 ${activeN} 部 · 离队歌手 ${formerN} 部）· 本年营收 ${fmtUsd(yearRevenue)} · 利润 ${fmtUsd(yearProfit)}`;
  return { year, headline, items, yearRevenue: Math.round(yearRevenue), yearProfit: Math.round(yearProfit) };
}

/** 确保某年的财务大会存在（年末自动调用；旧存档可手动补做） */
export function ensureFinanceMeeting(s: GameState, year: number): FinanceMeeting {
  if (!s.financeMeetings) s.financeMeetings = [];
  let m = s.financeMeetings.find((x) => x.year === year);
  if (!m) {
    m = buildFinanceMeeting(s, year);
    s.financeMeetings.push(m);
    s.financeMeetings.sort((a, b) => a.year - b.year);
  }
  return m;
}

/** 老板拍版单项：boost = 加码（热度 +6）/ hold = 维持 / cut = 收缩（热度 -6） */
export function setFinanceVerdict(s: GameState, year: number, releaseId: string, verdict: 'boost' | 'hold' | 'cut'): void {
  const m = s.financeMeetings?.find((x) => x.year === year);
  if (!m || m.signedOff) return;
  const item = m.items.find((x) => x.releaseId === releaseId);
  if (item) item.verdict = verdict;
}

function applyVerdictEffect(s: GameState, item: FinanceMeetingItem, v: 'boost' | 'hold' | 'cut'): void {
  const r = s.releases.find((x) => x.id === item.releaseId);
  if (!r || r.soldCatalog) return;
  if (v === 'boost') r.heat = clamp(r.heat + 6, 0, 100);
  else if (v === 'cut') r.heat = clamp(r.heat - 6, 0, 100);
}

/** 老板一键拍版（未单独拍板的项目按部门建议执行） */
export function signFinanceMeeting(s: GameState, year: number): { ok: boolean; message?: string } {
  const m = ensureFinanceMeeting(s, year);
  if (m.signedOff) return { ok: false, message: '本年度财务大会已经拍板过了' };
  let boost = 0, hold = 0, cut = 0;
  for (const it of m.items) {
    const v = it.verdict ?? it.suggestion;
    it.verdict = v;
    applyVerdictEffect(s, it, v);
    if (v === 'boost') boost += 1; else if (v === 'cut') cut += 1; else hold += 1;
  }
  m.signedOff = true;
  m.signedAbsWeek = s.date.absWeek;
  news(s, `🧾 ${year} 年度财务大会拍板完成：加码 ${boost} 部 · 维持 ${hold} 部 · 收缩 ${cut} 部`, 'info',
    `${m.headline}。老板已逐项拍板：加码作品热度 +6（明年倾斜资源），收缩作品热度 -6（停止追加投入），维持按常规渠道长尾运营。`, 'finance', '🧾');
  return { ok: true, message: `已拍版：加码 ${boost} 部、维持 ${hold} 部、收缩 ${cut} 部。` };
}