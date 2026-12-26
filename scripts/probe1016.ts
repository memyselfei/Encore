/* r1016 诊断探针：① 各年代开局第 30 周对手 #1 是多少倍参考  ② 长线 20 年里对手榜单顶部有没有跟着一起垮 */
import { newGame, advanceWeek } from '../src/game/sim';
import { rivalArtistVeteranFactor } from '../src/game/rivals';
import { refPointScale } from '../src/game/eras';

for (const y of [1995, 2008, 2012, 2020]) {
  const g = newGame({ companyName: 'diag', color: '#333', logo: 0, startYear: y, difficulty: 'normal', seed: 777 });
  for (let i = 0; i < 30; i++) advanceWeek(g);
  const top = g.charts.lastSingles.slice(0, 3);
  console.log(`\n=== ${y} 第30周 #1 点数 ${Math.round(top[0]?.points ?? 0)} / 参考 ${Math.round(refPointScale(y))} = ${((top[0]?.points ?? 0) / refPointScale(y)).toFixed(2)} ===`);
  for (const r of top) {
    const a = g.rivals.artists.find((x) => x.id === r.artistId);
    console.log(`  ${r.title} | ${a?.name} debut=${a?.debutYear} tier=${a?.tier} v=${a?.vocal} w=${a?.writing} | pts=${Math.round(r.points)} vf=${a ? rivalArtistVeteranFactor(a, y).toFixed(2) : '?'}`);
  }
  const vfs = g.rivals.artists.map((a) => rivalArtistVeteranFactor(a, y));
  console.log(`  roster n=${g.rivals.artists.length} vf<1: ${vfs.filter((v) => v < 0.999).length} vf<=0.2: ${vfs.filter((v) => v <= 0.2).length}`);
}

console.log('\n==== 长线 2000 起步跑 20 年：每年年中对手 #1 单曲点数 / 当年参考 ====');
{
  const g0 = newGame({ companyName: 'long', color: '#333', logo: 0, startYear: 2000, difficulty: 'normal', seed: 777 });
  for (let yr = 0; yr < 20; yr++) {
    for (let w = 0; w < 52; w++) advanceWeek(g0);
    const y = g0.date.year;
    const top1 = g0.charts.lastSingles[0];
    const roster = g0.rivals.artists;
    const oldShare = roster.filter((a) => y - (a.debutYear ?? y) >= 15).length / Math.max(1, roster.length);
    const oldVf = roster.filter((a) => rivalArtistVeteranFactor(a, y) <= 0.25).length / Math.max(1, roster.length);
    console.log(`  ${y}: #1 ${Math.round(top1?.points ?? 0)} / ref ${Math.round(refPointScale(y))} = ${((top1?.points ?? 0) / refPointScale(y)).toFixed(2)} | roster ${roster.length} 出道15年+ ${(oldShare * 100).toFixed(0)}% vf≤0.25 ${(oldVf * 100).toFixed(0)}%`);
  }
}