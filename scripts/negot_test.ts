import { newGame } from '../src/game/sim';
import { demandForType, evaluateOffer } from '../src/game/artists';

const d = newGame({ companyName: '谈判测试', color: '#333333', logo: 0, startYear: 1995, difficulty: 'sandbox', seed: 123 });
for (const cand of d.scoutPool.slice(0, 6)) {
  const a = cand.artist;
  console.log(`\n== ${a.name} tier=${cand.tier} writing=${Math.round(a.stats.writing)} traits=${a.traits.join(',')} fame=${a.fame}`);
  for (const type of ['full360', 'recording', 'management', 'distribution'] as const) {
    const base = demandForType(cand, type);
    const fair = evaluateOffer(cand, base, d.label.fame);
    const harsh = evaluateOffer(cand, { ...base, advance: 0, royalty: 0.03, publishingShare: 0.6, bookingShare: 0.5, years: 10 }, d.label.fame);
    const harsh2 = evaluateOffer(cand, { ...base, advance: 500, royalty: 0.05, publishingShare: 0.2, bookingShare: 0.2, years: 8 }, d.label.fame);
    const harshFull = evaluateOffer(cand, { type: 'full360', advance: Math.round(base.advance * 2.2 / 500) * 500, royalty: Math.max(0.06, Math.round(base.royalty * 0.7 * 200) / 200), publishingShare: Math.min(0.55, Math.round((base.publishingShare + 0.07) * 100) / 100), bookingShare: Math.min(0.45, Math.round((base.bookingShare + 0.05) * 100) / 100), years: Math.min(10, Math.floor(base.years) + 2) }, d.label.fame);
    const rich = evaluateOffer(cand, { ...base, advance: Math.round(base.advance * 1.5 / 500) * 500, royalty: Math.max(0.03, base.royalty - 0.02), publishingShare: base.publishingShare + 0.05, bookingShare: base.bookingShare + 0.05, years: base.years + 1 }, d.label.fame);
    console.log(`  ${type}: fair=${fair.acceptance} harshFull=${harshFull.acceptance} rich=${rich.acceptance} harsh=${harsh.acceptance} harsh2=${harsh2.acceptance}`);
  }
}
