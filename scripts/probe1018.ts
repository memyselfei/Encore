/* r1018 探针：旧作翻红 / Catalog Revival
 * ① 400 首「Top 40 旧作」里翻红命中率 ≈ 公式概率；② 翻红后的效果字段；③ 每年最多 2 首玩家 + 1 位对手；④ 对手老将回春期 */
import { newGame } from '../src/game/sim';
import * as A from '../src/game/actions';
import { demandForType } from '../src/game/artists';
import { genreFit } from '../src/game/genres';
import { processCatalogRevival, CATALOG_REVIVAL_BASE_CHANCE, CATALOG_REVIVAL_RIVAL_CHANCE } from '../src/game/catalogrevival';

const d = newGame({ companyName: 'p18', color: '#333', logo: 0, startYear: 2008, difficulty: 'sandbox', seed: 1018 });
d.label.cash += 300_000_000; d.label.fame = 85;
const c = d.scoutPool[0];
const terms: any = demandForType(c, 'full360');
const sg: any = A.signArtistAction(d, c.id, { ...terms, advance: Math.round(terms.advance * 3 / 500) * 500 });
if (!sg?.ok) console.log('sign fail:', sg?.error);
const a = d.artists[d.artists.length - 1];
a.buzz = 30;
const year = d.date.year;
const fit = genreFit('pop', year);
const chance = CATALOG_REVIVAL_BASE_CHANCE * (0.7 + 0.6 * fit) * (0.7 + 30 / 100);

const N = 400;
for (let i = 0; i < N; i++) {
  (d.releases as any[]).push({
    id: `fake${i}`, launched: true, soldCatalog: false, isHoliday: false, kind: 'single',
    releaseAbsWeek: d.date.absWeek - 200, releaseYear: year - 4, peakSingle: 5, heat: 4,
    status: 'catalog', genre: 'pop', artistId: a.id, title: `Old${i}`,
  });
}
// 不合资格的反例：没进过 Top 40 / 太新 / 还热 / 专辑没上过榜
(d.releases as any[]).push(
  { id: 'noPeak', launched: true, soldCatalog: false, isHoliday: false, kind: 'single', releaseAbsWeek: d.date.absWeek - 200, releaseYear: year - 4, peakSingle: 88, heat: 4, status: 'catalog', genre: 'pop', artistId: a.id, title: 'NeverTop40' },
  { id: 'tooNew', launched: true, soldCatalog: false, isHoliday: false, kind: 'single', releaseAbsWeek: d.date.absWeek - 60, releaseYear: year - 1, peakSingle: 3, heat: 4, status: 'catalog', genre: 'pop', artistId: a.id, title: 'Fresh' },
  { id: 'stillHot', launched: true, soldCatalog: false, isHoliday: false, kind: 'single', releaseAbsWeek: d.date.absWeek - 200, releaseYear: year - 4, peakSingle: 3, heat: 60, status: 'active', genre: 'pop', artistId: a.id, title: 'Hot' },
);

// 对手老将：hits=1、出道 10 年
(d.rivals.artists as any[]).push(
  { id: 'oldstar', name: '老将甲', labelId: d.rivals.labels[0]?.id ?? 'x', genre: 'pop', tier: 2, debutYear: year - 10, hits: 1, look: {}, vocal: 70, writing: 60 },
);
for (let i = 0; i < 60; i++) {
  (d.rivals.artists as any[]).push(
    { id: `vet${i}`, name: `老将${i}`, labelId: d.rivals.labels[0]?.id ?? 'x', genre: 'pop', tier: 1, debutYear: year - 5, hits: 1, look: {}, vocal: 60, writing: 50 },
  );
}

d.date.week = 1;
// 先不带年限上限地数「哈希通过率」，验证概率公式本身
{
  let h01 = (str: string) => { let h = 2166136261 >>> 0; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return (h % 100003) / 100003; };
  let pass = 0; for (let i = 0; i < N; i++) if (h01(`fake${i}:${year}:catalogRevival`) < chance) pass++;
  console.log(`== 哈希通过率（无上限）：${pass}/${N} = ${(pass / N * 100).toFixed(1)}% vs 公式 ${(chance * 100).toFixed(1)}%`);
}
processCatalogRevival(d);

const revived = (d.releases as any[]).filter((r) => r.viralBoost?.label === '旧作翻红');
const rivalRevived = (d.rivals.artists as any[]).filter((x) => (x.resurgenceUntilYear ?? -1) >= year);
console.log(`== 玩家：${revived.length}/${N} 首翻红（期望概率 ${(chance * 100).toFixed(1)}% → 期望 ${(N * chance).toFixed(1)} 首；每年上限 2）`);
console.log(`   命中：${revived.map((r) => r.id).join(', ')}`);
console.log(`   反例是否被误翻：noPeak=${(d.releases as any[]).find((r) => r.id === 'noPeak')?.viralBoost?.label ?? '—'} | tooNew=${(d.releases as any[]).find((r) => r.id === 'tooNew')?.viralBoost?.label ?? '—'} | stillHot=${(d.releases as any[]).find((r) => r.id === 'stillHot')?.viralBoost?.label ?? '—'}`);
const r0 = revived[0];
if (r0) console.log(`   效果样本：heat=${r0.heat} status=${r0.status} viral=${JSON.stringify(r0.viralBoost)}`);
console.log(`   艺人：buzz ${a.buzz} / fans ${a.fans}`);
console.log(`== 对手：${rivalRevived.length} 位老将进入回春期（每年上限 1）：${rivalRevived.map((x: any) => `${x.name}→${x.resurgenceUntilYear}`).join(', ') || '无'}；单人年概率 ≈ ${(CATALOG_REVIVAL_RIVAL_CHANCE * (0.7 + 0.6 * fit) * 100).toFixed(1)}%`);

// 第 2 年：给同一批 fake 再掷一次（确定性哈希按年份不同）
d.date.week = 1; d.date.year = year + 1; d.date.absWeek += 52;
processCatalogRevival(d);
console.log(`   第 2 年再掷：累计翻红 ${(d.releases as any[]).filter((r) => r.viralBoost?.label === '旧作翻红').length} 首（每年上限 2）`);