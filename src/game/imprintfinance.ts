/**
 * r1021：子厂牌自己的财报（Imprint P&L）
 *
 * 公司现在有多个厂牌（主厂牌 + 最多 4 个子厂牌）。总部「详细财报」只给全公司口径，
 * 这里按艺人归属（artist.imprintId）把可以直接归属到厂牌的经营项目归集出来：
 *   · 💿 作品：已发行作品的每周 release.history（收入 / 利润 → 成本 = 收入 − 利润）
 *   · 🎫 巡演：tour.weeklyLog 的公司分成收入 / 公司利润
 *   · 🎽 周边：merch.history 的周收入 /（售出件数 × 单位成本）
 *   · 💎 粉丝经济：会员俱乐部周结算 net（公司分成）+ 限定掉落 companyRevenue/profit + VIP 体验 companyRevenue/profit
 *
 * 口径说明（页面也会写明）：
 *   · 只统计「直接归属」的项目；商务通告 / 代言 / 音乐同步 / 曲库并购 / 总部租金薪资等不分摊到厂牌，
 *     所以各厂牌利润相加大致等于公司「直接经营利润」，会低于公司利润表的净利（相差的就是未分摊部分）。
 *   · 会员订阅游戏内只保留最近 26 周日志，更早年份的会员收入不会出现在厂牌年度财报里。
 *   · 粉丝众筹（全有或全无）没有把公司分成写进记录，暂不计入，只在页面注明。
 */
import type { Artist, GameState, Imprint } from './types';

export interface ImprintFinanceLines {
  release: number; releaseCost: number;
  tour: number; tourCost: number;
  merch: number; merchCost: number;
  fan: number; fanCost: number;
}

export interface ImprintFinanceWork {
  releaseId: string;
  title: string;
  kind: 'single' | 'album';
  artistId: string;
  artistName: string;
  revenue: number;
  cost: number;
  profit: number;
}

export interface ImprintFinanceArtistRow {
  artistId: string;
  name: string;
  active: boolean;
  revenue: number;
  cost: number;
  profit: number;
}

export interface ImprintFinanceYear {
  /** 0 = 全时期合计 */
  year: number;
  revenue: number;
  cost: number;
  profit: number;
  margin: number;
  lines: ImprintFinanceLines;
  works: ImprintFinanceWork[];
  artists: ImprintFinanceArtistRow[];
  /** 该年有收入/成本记录的作品数 / 启动巡演数 / 周边产品线数 */
  workCount: number;
  tourCount: number;
  merchCount: number;
}

export interface ImprintFinance {
  imprint: Imprint;
  headName: string | null;
  rosterCount: number;
  rosterNames: string[];
  years: number[];
  byYear: ImprintFinanceYear[];
  total: ImprintFinanceYear;
}

interface Bucket {
  revenue: number; cost: number;
  release: number; releaseCost: number;
  tour: number; tourCost: number;
  merch: number; merchCost: number;
  fan: number; fanCost: number;
  works: Map<string, ImprintFinanceWork>;
  artists: Map<string, ImprintFinanceArtistRow>;
  releaseIds: Set<string>;
  tourIds: Set<string>;
  merchIds: Set<string>;
}

function emptyBucket(): Bucket {
  return {
    revenue: 0, cost: 0,
    release: 0, releaseCost: 0, tour: 0, tourCost: 0, merch: 0, merchCost: 0, fan: 0, fanCost: 0,
    works: new Map(), artists: new Map(), releaseIds: new Set(), tourIds: new Set(), merchIds: new Set(),
  };
}

function addArtist(b: Bucket, artistId: string, name: string, active: boolean, revenue: number, cost: number): void {
  const cur = b.artists.get(artistId) ?? { artistId, name, active, revenue: 0, cost: 0, profit: 0 };
  cur.revenue += revenue; cur.cost += cost; cur.profit = cur.revenue - cur.cost; cur.active = cur.active || active;
  b.artists.set(artistId, cur);
}

function addWork(b: Bucket, releaseId: string, title: string, kind: 'single' | 'album', artistId: string, artistName: string, revenue: number, cost: number): void {
  const cur = b.works.get(releaseId) ?? { releaseId, title, kind, artistId, artistName, revenue: 0, cost: 0, profit: 0 };
  cur.revenue += revenue; cur.cost += cost; cur.profit = cur.revenue - cur.cost;
  b.works.set(releaseId, cur);
}

function finishBucket(b: Bucket, year: number): ImprintFinanceYear {
  const works = Array.from(b.works.values());
  works.sort((x, y) => y.profit - x.profit || y.revenue - x.revenue);
  const artists = Array.from(b.artists.values());
  artists.sort((x, y) => y.revenue - x.revenue || y.profit - x.profit);
  const profit = b.revenue - b.cost;
  return {
    year, revenue: b.revenue, cost: b.cost, profit,
    margin: b.revenue > 0 ? profit / b.revenue : 0,
    lines: { release: b.release, releaseCost: b.releaseCost, tour: b.tour, tourCost: b.tourCost, merch: b.merch, merchCost: b.merchCost, fan: b.fan, fanCost: b.fanCost },
    works, artists,
    workCount: b.releaseIds.size, tourCount: b.tourIds.size, merchCount: b.merchIds.size,
  };
}

function mergeYearIntoBucket(target: Bucket, y: ImprintFinanceYear): void {
  target.revenue += y.revenue; target.cost += y.cost;
  target.release += y.lines.release; target.releaseCost += y.lines.releaseCost;
  target.tour += y.lines.tour; target.tourCost += y.lines.tourCost;
  target.merch += y.lines.merch; target.merchCost += y.lines.merchCost;
  target.fan += y.lines.fan; target.fanCost += y.lines.fanCost;
  for (const w of y.works) {
    const cur = target.works.get(w.releaseId) ?? { ...w, revenue: 0, cost: 0, profit: 0 };
    cur.revenue += w.revenue; cur.cost += w.cost; cur.profit = cur.revenue - cur.cost;
    target.works.set(w.releaseId, cur);
  }
  for (const a of y.artists) {
    const cur = target.artists.get(a.artistId) ?? { ...a, revenue: 0, cost: 0, profit: 0 };
    cur.revenue += a.revenue; cur.cost += a.cost; cur.profit = cur.revenue - cur.cost; cur.active = cur.active || a.active;
    target.artists.set(a.artistId, cur);
  }
  for (const id of y.works) target.releaseIds.add(id.releaseId);
}

function num(v: number | undefined | null): number {
  return Number.isFinite(v as number) ? (v as number) : 0;
}

/** 艺人现在归属哪个厂牌：找不到/无效统一归主厂牌 */
export function imprintIdForArtist(s: GameState, artistId: string): string {
  const main = (s.imprints ?? []).find((i) => i.isMain) ?? s.imprints?.[0];
  const mainId = main?.id ?? 'imp_main';
  const a = s.artists.find((x) => x.id === artistId) ?? s.alumni?.find((x) => x.id === artistId);
  const id = a?.imprintId;
  if (id && (s.imprints ?? []).some((i) => i.id === id)) return id;
  return mainId;
}

/** 构建全部厂牌的财报（按 s.imprints 顺序：主厂牌在前，子厂牌按创建顺序） */
export function buildImprintFinances(s: GameState): ImprintFinance[] {
  const imprints = s.imprints ?? [];
  if (imprints.length === 0) return [];
  const mainId = (imprints.find((i) => i.isMain) ?? imprints[0]).id;
  const buckets = new Map<string, { years: Map<number, Bucket> }>();
  for (const imp of imprints) buckets.set(imp.id, { years: new Map() });
  const getYears = (id: string) => (buckets.get(id) ?? buckets.get(mainId)!).years;
  const bucketFor = (id: string, year: number): Bucket => {
    const years = getYears(id);
    let b = years.get(year);
    if (!b) { b = emptyBucket(); years.set(year, b); }
    return b;
  };
  const artistInfo = (id: string): { name: string; active: boolean } => {
    const act = s.artists.find((a) => a.id === id);
    if (act) return { name: act.name, active: true };
    const al = s.alumni?.find((a) => a.id === id);
    return { name: al?.name ?? '—', active: false };
  };
  const add = (impId: string, year: number, rev: number, cost: number, kind: 'release' | 'tour' | 'merch' | 'fan', artistId?: string, work?: { id: string; title: string; kind: 'single' | 'album' }, tourId?: string, merchId?: string, releaseId?: string) => {
    if (!Number.isFinite(rev) && !Number.isFinite(cost)) return;
    const r = num(rev), c = num(cost);
    if (r === 0 && c === 0) return;
    const b = bucketFor(impId, year);
    b.revenue += r; b.cost += c;
    if (kind === 'release') { b.release += r; b.releaseCost += c; }
    else if (kind === 'tour') { b.tour += r; b.tourCost += c; }
    else if (kind === 'merch') { b.merch += r; b.merchCost += c; }
    else { b.fan += r; b.fanCost += c; }
    if (artistId) {
      const info = artistInfo(artistId);
      addArtist(b, artistId, info.name, info.active, r, c);
      if (work) addWork(b, work.id, work.title, work.kind, artistId, info.name, r, c);
    }
    if (releaseId) b.releaseIds.add(releaseId);
    if (tourId) b.tourIds.add(tourId);
    if (merchId) b.merchIds.add(merchId);
  };

  // 1) 作品：release.history 每周收入 / 利润
  for (const rel of s.releases ?? []) {
    if (!rel.launched) continue;
    const impId = imprintIdForArtist(s, rel.artistId);
    const kind: 'single' | 'album' = rel.kind === 'single' ? 'single' : 'album';
    let counted = false;
    for (const h of rel.history ?? []) {
      const y = Number.isFinite(h.year) ? h.year : rel.releaseYear;
      const rev = num(h.revenue);
      const profit = num(h.profit);
      add(impId, y, rev, rev - profit, 'release', rel.artistId, { id: rel.id, title: rel.title, kind }, undefined, undefined, rel.id);
      counted = true;
    }
    if (!counted && rel.releaseYear) {
      // 旧存档没有逐周记录的作品：用累计收入/利润兜底（多数旧档也没存，则跳过）
      const rev = num((rel as unknown as { totalRevenue?: number }).totalRevenue);
      if (rev > 0) add(impId, rel.releaseYear, rev, rev, 'release', rel.artistId, { id: rel.id, title: rel.title, kind }, undefined, undefined, rel.id);
    }
  }

  // 2) 巡演：公司分成收入 / 公司利润（按周）
  for (const t of s.tours ?? []) {
    const impId = imprintIdForArtist(s, t.artistId);
    const logs = t.weeklyLog ?? [];
    if (logs.length === 0) {
      const startYear = (t as unknown as { startYear?: number }).startYear ?? t.createdYear;
      if ((t as unknown as { totalCompanyRevenue?: number }).totalCompanyRevenue && startYear) {
        const rev = num((t as unknown as { totalCompanyRevenue?: number }).totalCompanyRevenue);
        add(impId, startYear, rev, rev, 'tour', t.artistId, undefined, t.id);
      }
      continue;
    }
    for (const w of logs) {
      const rev = num(w.companyRevenue);
      const profit = num(w.companyProfit);
      add(impId, w.year, rev, rev - profit, 'tour', t.artistId, undefined, t.id);
    }
  }

  // 3) 周边：周收入 −（售出件数 × 单位成本）
  for (const m of s.merch ?? []) {
    const impId = imprintIdForArtist(s, m.artistId);
    for (const h of m.history ?? []) {
      const rev = num(h.revenue);
      const cost = num(h.units) * num(m.unitCost);
      add(impId, h.year, rev, cost, 'merch', m.artistId, undefined, undefined, m.id);
    }
  }

  // 4) 粉丝经济：会员周结（net = 公司分成）+ 限定掉落 + VIP 体验
  const allArtists: Artist[] = [...(s.artists ?? []), ...(s.alumni ?? [])];
  for (const a of allArtists) {
    const sf = a.superfan;
    if (!sf) continue;
    const impId = imprintIdForArtist(s, a.id);
    for (const log of sf.membership?.weeklyLog ?? []) {
      const rev = num(log.net);
      add(impId, log.year, rev, 0, 'fan', a.id);
    }
    for (const d of sf.drops ?? []) {
      const rev = num(d.companyRevenue);
      const profit = num(d.profit);
      add(impId, d.year, rev, rev - profit, 'fan', a.id);
    }
    for (const e of sf.experiences ?? []) {
      const rev = num(e.companyRevenue);
      const profit = num(e.profit);
      add(impId, e.year, rev, rev - profit, 'fan', a.id);
    }
  }

  // 汇总成 UI 结构
  return imprints.map((imp) => {
    const yearsMap = buckets.get(imp.id)!.years;
    const yearNums = Array.from(yearsMap.keys()).sort((a, b) => b - a);
    const byYear = yearNums.map((y) => finishBucket(yearsMap.get(y)!, y));
    const totalBucket = emptyBucket();
    // 按年份升序合并，保证合计的列表一致
    for (const y of [...yearNums].sort((a, b) => a - b)) mergeYearIntoBucket(totalBucket, finishBucket(yearsMap.get(y)!, y));
    // 合计的 tourCount / merchCount 用并集去重（releaseIds 已在 mergeYearIntoBucket 里去重）
    for (const y of yearNums) {
      for (const id of yearsMap.get(y)!.tourIds) totalBucket.tourIds.add(id);
      for (const id of yearsMap.get(y)!.merchIds) totalBucket.merchIds.add(id);
    }
    const total = finishBucket(totalBucket, 0);
    const roster = (s.artists ?? []).filter((a) => a.status === 'active' && imprintIdForArtist(s, a.id) === imp.id);
    const head = imp.headStaffId ? s.staff.find((x) => x.id === imp.headStaffId)?.name ?? null : null;
    return {
      imprint: imp,
      headName: head,
      rosterCount: roster.length,
      rosterNames: roster.map((a) => a.name),
      years: yearNums,
      byYear,
      total,
    };
  });
}

export function imprintFinanceById(s: GameState, imprintId: string): ImprintFinance | null {
  const list = buildImprintFinances(s);
  return list.find((f) => f.imprint.id === imprintId) ?? list[0] ?? null;
}