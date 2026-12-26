/* r1013 探针 C：老将黄昏 / 老来俏 —— 长线统计 */
import { newGame, advanceWeek } from '../src/game/sim';
import { rivalArtistVeteranFactor } from '../src/game/rivals';

const d = newGame({ companyName: 'probe', color: '#333', logo: 0, startYear: 1990, difficulty: 'normal', seed: 390 });
let veteranChartRows = 0, totalChartRows = 0, veteranNo1 = 0, no1Count = 0;
let resurgCount = 0; const resurgSeen = new Set<string>();
for (let y = 0; y < 30; y++) {
  for (let w = 0; w < 52; w++) {
    advanceWeek(d);
    if (w === 0 && y % 5 === 0) {
      const rows: any[] = (d.charts as any).lastSingles ?? [];
      const arts = new Map((d.rivals.artists as any[]).map((a) => [a.id, a]));
      let v = 0;
      for (const r of rows) {
        const rel = (d.rivals.activeSingles as any[]).find((x) => x.id === r.rivalId);
        if (!rel) continue;
        const a = arts.get(rel.artistId); if (!a) continue;
        if (rivalArtistVeteranFactor(a, d.date.year) < 1) v++;
        totalChartRows++;
      }
      veteranChartRows += v;
      const top = rows[0]; const trel = (d.rivals.activeSingles as any[]).find((x) => x.id === top?.rivalId);
      const ta = trel ? arts.get(trel.artistId) : undefined;
      if (ta) { no1Count++; if (rivalArtistVeteranFactor(ta, d.date.year) < 1) veteranNo1++; }
      console.log(`[${d.date.year} W${d.date.week}] #1=${top?.points?.toFixed(0)} 老将艺人(${ta?.name}, 出道${d.date.year - ta.debutYear}年) 榜内老将占比 ${(v / Math.max(1, rows.length)).toFixed(2)}`);
      // count resurgence artists
      for (const a of d.rivals.artists as any[]) if ((a.resurgenceUntilYear ?? 0) >= d.date.year) resurgSeen.add(a.id);
    }
  }
}
console.log(`\n老将占榜比例 ${(veteranChartRows / Math.max(1, totalChartRows)).toFixed(3)} | 老将拿 #1: ${veteranNo1}/${no1Count} | 回春艺人累计: ${resurgSeen.size}`);
console.log('DONE');