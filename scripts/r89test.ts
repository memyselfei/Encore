/* r89 回归：对手厂牌周榜回写修复（索引缓存指纹）· 在榜周数 / 上周名次 / 最高名次 / 走势 run / 累计点数 ·
 * 对手单曲 销量% / 流媒体% / 电台% 反推 · 旧存档（r54–r88）修复迁移 repairRivalChartHistory（含最近归档年重压包）·
 * 折算单位口径对齐 · Billboard Recurrent 出榜规则年代表 */
import { newGame, advanceWeek } from '../src/game/sim';
import type { GameState } from '../src/game/types';
import { ensureRivalsUpgraded, findRivalRelease, repairRivalChartHistory } from '../src/game/rivals';
import { metricsForRivalSingle, recurrentRuleFor } from '../src/game/charts';
import { singleEquivalentUnits } from '../src/game/eras';
import { absWeekToYearWeek, getUSArchivedYear } from '../src/game/chartarchive';
import { encodeUSArchive } from '../src/game/archivecodec';
import { fillChartRows } from '../src/game/chartfill';

let fails = 0, oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { if (cond) oks++; else fails++; console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`); };
const mk = (startYear: number, seed: number) => newGame({ companyName: 'r89实验室', color: '#7c5cff', logo: 0, startYear, difficulty: 'sandbox', seed });

/* 1) 对手单曲指标：2020 年代有流媒体 & 折算单位与玩家口径一致；1965 无流媒体 */
{
  const rv: any = { id: 'rr_x', points: 482000, isHoliday: false, skew: { sales: 1, airplay: 1, streams: 1, video: 1, jukebox: 1 } };
  const m25 = metricsForRivalSingle(rv, 2025);
  const m65 = metricsForRivalSingle(rv, 1965);
  const exp25 = singleEquivalentUnits(2025, m25.units, m25.streamsPaid + m25.streamsAd);
  check('对手单曲 metricsForRivalSingle：r100.2 等效销量 = 纯销量 + 点播音频流/150（2013+，与玩家单曲累计口径一致，不再等于点数）；1965 流媒体为 0、等效销量 = 纯销量',
    Math.abs(m25.equivalentUnits - exp25) < 1e-6 && m25.equivalentUnits > m25.units && m25.streamsTotal > 0 && m25.units > 0
    && m65.streamsTotal === 0 && m65.equivalentUnits === m65.units && m65.units > 0,
    { eq25: m25.equivalentUnits, exp25, streams25: Math.round(m25.streamsTotal), units25: Math.round(m25.units), streams65: m65.streamsTotal, units65: Math.round(m65.units), eq65: m65.equivalentUnits });
}

/* 2) 实时回写修复：连续推进 11 周，对手在榜周数 / 上周名次 / 最高名次 / 走势 run 正确累计 */
const d = mk(2020, 8901);
{
  let maxSeen = 0;
  let prevTop: Record<string, number> = {};
  let regressed = false;
  for (let w = 1; w <= 11; w++) {
    advanceWeek(d);
    const rows = d.charts.lastSingles ?? [];
    const rivalRows = rows.filter((r) => !!r.rivalId);
    if (w === 1) check('第 1 周：全部对手新进榜为 1 周（NEW）', rivalRows.every((r) => r.weeks === 1 && r.lastPos == null), { rivalRows: rivalRows.length });
    if (w >= 2) {
      const gt1 = rivalRows.filter((r) => r.weeks > 1).length;
      if (gt1 < 80) regressed = true;
      // 同一首歌的新周数不能比上周更小（缓存 bug 会让它永远重置为 1）
      for (const r of rivalRows) {
        const p = prevTop[r.id];
        if (p != null && r.weeks < p + 1) regressed = true;
        prevTop[r.id] = r.weeks;
      }
    }
    const top = rows[0];
    const rv = findRivalRelease(d, 'single', top.rivalId ?? top.id);
    if (w >= 3) {
      maxSeen = Math.max(maxSeen, top.weeks);
      check(`第 ${w} 周：榜首先前对手周数累计（在榜 ${top.weeks} 周，run ${rv?.run.length ?? 0} 条，上次 #${top.lastPos ?? 'NEW'}）`,
        top.weeks >= 2 && rv != null && rv.weeksOnChart === top.weeks && (rv.run?.length ?? 0) === Math.min(120, top.weeks) && rv.run[rv.run.length - 1].pos === top.pos && rv.lastPos === top.pos && (top.lastPos ?? null) === (rv.run.length >= 2 ? rv.run[rv.run.length - 2].pos : null),
        { w: top.weeks, run: rv?.run.length, lastPos: rv?.lastPos, rowLast: top.lastPos, peak: top.peak, rvPeak: rv?.peak });
    }
  }
  check('连续 11 周：从未出现「全部对手歌在榜重置为 1 周」的回退，榜首在榜周数随周递增', !regressed && maxSeen >= 4, { regressed, maxSeen });
  const rows = d.charts.lastSingles ?? [];
  const top = rows[0];
  const rv = findRivalRelease(d, 'single', top.rivalId ?? top.id)!;
  const last = rv.run[rv.run.length - 1], prev = rv.run[rv.run.length - 2];
  const prevM = metricsForRivalSingle({ ...rv, points: prev.points }, absWeekToYearWeek(d, prev.absWeek).year);
  check('对手走势 run 含每週名次 + 点数（可反推上周销量/流媒体/电台，计算 销量% / 流媒体% / 电台%）',
    rv.run.length >= 3 && prev.points > 0 && last.points > 0 && prevM.units > 0 && prevM.streamsTotal > 0 && prevM.airplay > 0 && last.points !== prev.points,
    { run: rv.run.length, prevPts: Math.round(prev.points), lastPts: Math.round(last.points), prevUnits: Math.round(prevM.units), prevStreams: Math.round(prevM.streamsTotal), prevAir: Math.round(prevM.airplay) });
  const upOrDown = rows.filter((r) => r.rivalId && r.lastPos != null && r.lastPos !== r.pos).length;
  const flatter = rows.filter((r) => r.rivalId && r.lastPos === r.pos).length;
  const fresh = rows.filter((r) => r.rivalId && r.lastPos == null).length;
  check('第 11 周榜单：上升/下降、持平、新进榜并存（± 列与 % 列不再全是 — / NEW）', upOrDown >= 20 && flatter >= 3 && fresh >= 1, { upOrDown, flatter, fresh });
  // 存档 JSON 往返后字段不丢
  const clone = JSON.parse(JSON.stringify(d)) as GameState;
  const rvC = clone.rivals.activeSingles.find((x) => x.id === rv.id)!;
  check('存档 JSON 往返后对手 weeksOnChart / peak / lastPos / run 完整保留', rvC.weeksOnChart === rv.weeksOnChart && rvC.peak === rv.peak && rvC.lastPos === rv.lastPos && rvC.run.length === rv.run.length, { w: rvC.weeksOnChart, run: rvC.run.length });
}

/* 3) 修复迁移：模拟 r54–r88 旧存档（对手字段清零 / 实时行 weeks=1）→ ensureRivalsUpgraded 一次性恢复 */
{
  const clone = JSON.parse(JSON.stringify(d)) as GameState;
  const before = (clone.charts.lastSingles ?? []).slice(0, 8).map((r) => ({ id: r.id, rivalId: r.rivalId, weeks: r.weeks, lastPos: r.lastPos, peak: r.peak }));
  const beforeObj = before.map((b) => { const rv = findRivalRelease(clone, 'single', b.rivalId ?? b.id)!; return { weeks: rv.weeksOnChart, peak: rv.peak, lastPos: rv.lastPos, run: rv.run.length }; });
  for (const r of [...clone.rivals.activeSingles, ...clone.rivals.activeAlbums]) { r.weeksOnChart = 0; r.peak = null; r.lastPos = null; r.run = []; r.weeksAtNo1 = 0; r.everNo1 = false; r.totalPoints = 0; }
  for (const row of [...(clone.charts.lastSingles ?? []), ...(clone.charts.lastAlbums ?? [])]) {
    if (row.isPlayer) continue;
    row.weeks = 1; row.lastPos = null; row.peak = row.pos;
  }
  (clone.rivals as any).chartRepairV1 = false;
  const changed = ensureRivalsUpgraded(clone);
  const after = (clone.charts.lastSingles ?? []).slice(0, 8).map((r) => ({ id: r.id, rivalId: r.rivalId, weeks: r.weeks, lastPos: r.lastPos, peak: r.peak }));
  const afterObj = before.map((b) => { const rv = findRivalRelease(clone, 'single', b.rivalId ?? b.id)!; return { weeks: rv.weeksOnChart, peak: rv.peak, lastPos: rv.lastPos, run: rv.run.length }; });
  check('旧存档修复：ensureRivalsUpgraded 回放周榜并恢复对手对象（在榜周数 / 最高 / 上周名次 / run）', changed && JSON.stringify(beforeObj) === JSON.stringify(afterObj) && afterObj.every((x) => x.weeks >= 1 && x.run === Math.min(120, x.weeks)), { beforeObj, afterObj });
  check('旧存档修复：同步修正实时 s.charts.lastSingles 对手行（weeks / lastPos / peak），解决「在榜都只有 1 周」', JSON.stringify(before) === JSON.stringify(after) && after[0].weeks >= 4, { before: before.slice(0, 2), after: after.slice(0, 2) });
  const flag = (clone.rivals as any).chartRepairV1 === true;
  const again = repairRivalChartHistory(clone);
  check('修复幂等：chartRepairV1 标记写入、重复调用不再改动', flag && again === false, { flag, again });
  // 修复后下一周继续正常累计
  const topBefore = clone.charts.lastSingles![0];
  const rvBefore = findRivalRelease(clone, 'single', topBefore.rivalId ?? topBefore.id)!;
  const wBefore = rvBefore.weeksOnChart;
  advanceWeek(clone);
  const rvNext = findRivalRelease(clone, 'single', rvBefore.id);
  check('修复后继续推进一周：对象与榜单周数正常 +1（不再回到 1）', !rvNext || rvNext.weeksOnChart === wBefore + 1 || rvNext.ended, { wBefore, after: rvNext?.weeksOnChart, ended: rvNext?.ended });
}

/* 4) 旧存档归档年修复：人为把 2020 归档压成 r54–r88 式错误 weeks=1，再修复并重新压包 */
{
  const d2 = mk(2020, 8902);
  for (let i = 0; i < 58; i++) advanceWeek(d2); // 2021 年，2020 已归档
  const arch = getUSArchivedYear(d2, 2020);
  check('长线推进 58 周：2020 年已归档可解码', !!arch && arch.length >= 50 && !!d2.charts.archiveUS?.['2020'], { weeks: arch?.length });
  const sampleW = arch!.find((w) => w.week === 42) ?? arch![40];
  const sampleRow = sampleW.singles.find((r) => !r.isPlayer && r.rivalId && r.weeks > 2 && r.peak < 20) ?? sampleW.singles.find((r) => !r.isPlayer && r.rivalId && r.weeks > 2);
  const expect = sampleRow ? { id: sampleRow.id, rivalId: sampleRow.rivalId, weeks: sampleRow.weeks, peak: sampleRow.peak, lastPos: sampleRow.lastPos } : null;
  check('归档样本行：对手歌曲在榜周数正常（>2，非全部 1 周）', !!expect && expect.weeks > 2, expect);
  if (expect) {
    // 人为构造错误归档（周数全改成 1、lastPos 清空、peak 改成当期名次）
    const broken = arch!.map((w) => ({ ...w, singles: w.singles.map((r) => (!r.isPlayer && r.rivalId ? { ...r, weeks: 1, lastPos: null, peak: r.pos } : r)), albums: w.albums.map((r) => (!r.isPlayer && r.rivalId ? { ...r, weeks: 1, lastPos: null, peak: r.pos } : r)) }));
    d2.charts.archiveUS!['2020'] = encodeUSArchive(2020, broken);
    const decodedBroken = getUSArchivedYear(d2, 2020)!;
    const bw = decodedBroken.find((w) => w.absWeek === sampleW.absWeek)!;
    const brow = bw.singles.find((r) => r.id === expect.id || r.rivalId === expect.rivalId);
    const brokenSnap = brow ? { weeks: brow.weeks, lastPos: brow.lastPos, peak: brow.peak } : null;
    // 模拟旧存档：对手对象清零 + 标记未修复
    for (const r of [...d2.rivals.activeSingles, ...d2.rivals.activeAlbums]) { r.weeksOnChart = 0; r.peak = null; r.lastPos = null; r.run = []; r.totalPoints = 0; }
    (d2.rivals as any).chartRepairV1 = false;
    ensureRivalsUpgraded(d2);
    const fixed = getUSArchivedYear(d2, 2020)!;
    const fw = fixed.find((w) => w.absWeek === sampleW.absWeek)!;
    const frow = fw.singles.find((r) => r.id === expect.id || r.rivalId === expect.rivalId);
    check('旧存档归档修复：最近归档年重压包后，样本对手行 weeks / peak / lastPos 与原始一致（不再是 1 周 / NEW）',
      !!brokenSnap && brokenSnap.weeks === 1 && brokenSnap.lastPos == null && !!frow && frow.weeks === expect.weeks && frow.peak === expect.peak && (frow.lastPos ?? null) === (expect.lastPos ?? null),
      { broken: brokenSnap, fixed: frow && { weeks: frow.weeks, lastPos: frow.lastPos, peak: frow.peak }, expect });
  }
}

/* 5) 早期年代长线（1962 年）：不再出现全榜 1 周；1991 前无 Recurrent，长线磨榜可超过 20 周 */
{
  const d3 = mk(1960, 8903);
  for (let i = 0; i < 118; i++) advanceWeek(d3);
  const rows = d3.charts.lastSingles ?? [];
  const multi = rows.filter((r) => r.weeks > 1).length;
  const maxW = Math.max(...rows.map((r) => r.weeks));
  const over20 = rows.filter((r) => r.weeks >= 20).length;
  check('1962 年（第 118 周）Hot 100：对手歌曲在榜周数分布正常（>95 首超过 1 周、最长 ≥20 周、仍有 ≥5 首超过 20 周）', multi >= 95 && maxW >= 20 && over20 >= 5, { multi, maxW, over20 });
  const top = rows[0];
  const rv = findRivalRelease(d3, 'single', top.rivalId ?? top.id);
  check('1962 年榜首：周数 / run / 上周名次与对象一致（早期无流媒体时销量与折算单位仍可读）', !!rv && rv.weeksOnChart === top.weeks && top.weeks > 1 && (rv.run?.length ?? 0) >= 2 && Math.abs(rv.run[rv.run.length - 1].points - top.points) < 1 && rv.lastPos === top.pos, { w: top.weeks, run: rv?.run.length, pts: Math.round(top.points), runPts: Math.round(rv?.run[rv.run.length - 1].points ?? 0), lastPos: rv?.lastPos });
}

/* 5.5) 所有单曲都有自己的名次序列：补位虚构单曲 fillRuns 逐周累计 + 套用 Recurrent 规则 */
{
  const df = mk(2000, 8904); // 2000 年：20 周 / 低于 #50 的 Recurrent 规则生效
  const fr = df.charts.fillRuns ?? (df.charts.fillRuns = {});
  const w0 = df.charts.weeklyArchive.length;
  // 直接让本周榜单空出 100 个位置 → 全部由补位虚构单曲填满（模拟无真实候选的极端情况）
  df.date.absWeek = 10; df.date.week = 11; df.date.year = 2000;
  const rows1 = fillChartRows(df, [], 'single', 100, []);
  const firstIds = rows1.map((r) => r.id);
  const run1Lens = firstIds.map((id) => fr[id]?.length ?? 0);
  df.date.absWeek = 11; df.date.week = 12;
  const prev1 = rows1.map((r) => ({ ...r }));
  const rows2 = fillChartRows(df, [], 'single', 100, prev1);
  const persisted = rows2.filter((r) => fr[r.id]?.length === 2).length;
  const newOnes = rows2.filter((r) => fr[r.id]?.length === 1).length;
  const seqOk = rows2.every((r) => { const run = fr[r.id] ?? []; return run.length >= 1 && run[run.length - 1].absWeek === 11 && run[run.length - 1].pos === r.pos && r.weeks === run.length && r.peak === Math.min(...run.map((x) => x.pos)); });
  check('补位虚构单曲：fillChartRows 为每首歌维护独立的 fillRuns 名次序列（第 1 周 100 条、第 2 周连续在榜者累计 2 条 / 新进 1 条，weeks / peak 与序列一致）',
    rows1.length === 100 && rows1.every((r, i) => run1Lens[i] === 1 && r.weeks === 1 && r.lastPos == null) && persisted >= 80 && newOnes >= 1 && seqOk, { firstLens: [...new Set(run1Lens)], persisted, newOnes, seqOk });
  // 把候选池里的某个条目伪造成「已满 20 周且低于 #50」→ 应被 Recurrent 规则挡在榜外
  const victim = rows2[rows2.length - 1].id;
  fr[victim] = Array.from({ length: 20 }, (_, i) => ({ absWeek: i, pos: 60 + (i % 5), points: 100 - i }));
  df.date.absWeek = 12; df.date.week = 13;
  const rows3 = fillChartRows(df, [], 'single', 100, rows2.map((r) => ({ ...r })));
  const victimBlocked = !rows3.some((r) => r.id === victim);
  check('补位单曲套用榜单 Recurrent 规则：虚构条目在 2000 年「满 20 周且排在前 50 之外」后不再继续在榜（被跳过）', victimBlocked && rows3.length === 100, { victim, victimBlocked, len: rows3.length });
  void w0;
}

/* 5.6) 1995 年真实模拟：对手单曲同样受 20 周 / #50 Recurrent 规则约束（修复前 weeks 永远 0，规则对对手形同虚设） */
{
  const dr = mk(1995, 8905);
  for (let i = 0; i < 46; i++) advanceWeek(dr);
  const rows = dr.charts.lastSingles ?? [];
  const slow = new Set(['country', 'americana', 'bluegrass', 'rockabilly']);
  const violations: string[] = [];
  for (const row of rows) {
    if (row.isPlayer || !row.rivalId) continue;
    if (row.weeks < 20 || row.pos <= 50) continue;
    const rv = findRivalRelease(dr, 'single', row.rivalId);
    if (!rv || rv.isHoliday || slow.has(row.genre)) continue;
    const run = rv.run ?? [];
    const prevPts = run.length >= 2 ? run[run.length - 2].points : null;
    const descending = prevPts == null || row.points < prevPts * 0.995;
    if (descending) violations.push(`${row.title}#${row.pos}/${row.weeks}w`);
  }
  const ageMax = rows.filter((r) => !!r.rivalId).reduce((m, r) => Math.max(m, r.weeks), 0);
  check('1995 年 46 周长线：对手榜内不存在「在榜 ≥20 周、低于 #50 且下滑中」却仍未被 Recurrent 转出的违规行（对手同样套用 20 周强制出榜，超 20 周者只能高于 #50 / 非下滑 / 乡村慢磨 / 节日豁免）',
    violations.length === 0 && ageMax >= 12, { violations: violations.slice(0, 3), maxWeeks: ageMax, over20Valid: rows.filter((r) => r.weeks >= 20).length });
}

/* 6) Billboard Recurrent 出榜规则年代表（r64 历史校准；r89 在详情页明示） */
{
  const r87 = recurrentRuleFor(1987);
  const r91 = recurrentRuleFor(1991);
  const r92 = recurrentRuleFor(1992);
  const r15 = recurrentRuleFor(2015, 10);
  const r16 = recurrentRuleFor(2016);
  const r25 = recurrentRuleFor(2025, 10);
  const r25late = recurrentRuleFor(2025, 45);
  check('Recurrent 规则：1991-11-30 前无强制转出（1987 年长线低位在榜合规）', r87.ageWeeks === 9999 && r87.belowPos === 0 && r87.note.includes('无 Recurrent'), r87);
  check('Recurrent 规则：1991 = 20 周 / 低于 #20；1992–2015 年初 = 20 周 / 低于 #50', r91.ageWeeks === 20 && r91.belowPos === 20 && r92.ageWeeks === 20 && r92.belowPos === 50 && r15.belowPos === 50 && r15.longWeeks === 9999, { r91: r91.note, r92: r92.note, r15: r15.note });
  check('Recurrent 规则：2016 起 20 周/#50 或 52 周/#25；2025 第 45 周起四档（20/#50、26/#25、52/#10、78/#5），此前仍是旧两档', r16.ageWeeks === 20 && r16.belowPos === 50 && r16.longWeeks === 52 && r16.longBelowPos === 25 && r25.tiers == null && r25.longWeeks === 52 && r25late.tiers?.length === 4 && r25late.tiers?.[3].weeks === 78 && r25late.tiers?.[3].belowPos === 5, { r16: r16.note, r25early: r25.note, r25tiers: r25late.tiers });
}

console.log(`\n==== r89 结果：${oks} PASS / ${fails} FAIL ====`);
if (fails > 0) process.exit(1);
