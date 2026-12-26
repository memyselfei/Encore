/* r1015 探针：用引擎规则（agingDecayWeekly + genreObsolescenceAnnual）跑 48 位流行歌手 25→45 岁生涯轨迹 */
import { agingDecayWeekly, genreObsolescenceAnnual } from '../src/game/artists';
import { genrePopularity } from '../src/game/genres';

type Row = { name: string; vocal: number; writing: number; peakTier: number; die: number; genre: any };
const ROWS: Row[] = [
  { name: 'Britney Spears', vocal: 70, writing: 40, peakTier: 5, die: 0.30, genre: 'pop' },
  { name: 'Beyoncé', vocal: 92, writing: 80, peakTier: 5, die: 0.30, genre: 'rnb' },
  { name: 'Taylor Swift', vocal: 80, writing: 95, peakTier: 5, die: 0.35, genre: 'pop' },
  { name: 'Adele', vocal: 95, writing: 85, peakTier: 5, die: 0.30, genre: 'soul' },
  { name: 'Lady Gaga', vocal: 92, writing: 92, peakTier: 5, die: 0.30, genre: 'pop' },
  { name: 'Katy Perry', vocal: 78, writing: 72, peakTier: 5, die: 0.20, genre: 'pop' },
  { name: 'Rihanna', vocal: 80, writing: 60, peakTier: 5, die: 0.25, genre: 'rnb' },
  { name: 'Ariana Grande', vocal: 96, writing: 60, peakTier: 5, die: 0.30, genre: 'pop' },
  { name: 'Pink', vocal: 88, writing: 80, peakTier: 4, die: 0.25, genre: 'pop' },
  { name: 'Christina Aguilera', vocal: 96, writing: 65, peakTier: 5, die: 0.25, genre: 'pop' },
  { name: 'Kelly Clarkson', vocal: 88, writing: 75, peakTier: 4, die: 0.22, genre: 'pop' },
  { name: 'Justin Bieber', vocal: 78, writing: 75, peakTier: 5, die: 0.30, genre: 'pop' },
  { name: 'Usher', vocal: 85, writing: 70, peakTier: 5, die: 0.25, genre: 'rnb' },
  { name: 'Aaliyah', vocal: 82, writing: 55, peakTier: 4, die: 0.25, genre: 'rnb' },
  { name: 'Mariah Carey', vocal: 93, writing: 88, peakTier: 5, die: 0.30, genre: 'rnb' },
  { name: 'Madonna', vocal: 75, writing: 80, peakTier: 5, die: 0.25, genre: 'pop' },
  { name: 'Whitney Houston', vocal: 98, writing: 55, peakTier: 5, die: 0.30, genre: 'soul' },
  { name: 'Celine Dion', vocal: 95, writing: 40, peakTier: 5, die: 0.30, genre: 'pop' },
  { name: 'Janet Jackson', vocal: 82, writing: 65, peakTier: 5, die: 0.25, genre: 'rnb' },
  { name: 'Shania Twain', vocal: 82, writing: 90, peakTier: 4, die: 0.25, genre: 'country' },
  { name: 'Jennifer Lopez', vocal: 72, writing: 45, peakTier: 4, die: 0.20, genre: 'pop' },
  { name: 'Jessica Simpson', vocal: 62, writing: 30, peakTier: 2, die: 0.15, genre: 'pop' },
  { name: 'Ashlee Simpson', vocal: 58, writing: 35, peakTier: 2, die: 0.15, genre: 'pop' },
  { name: 'Lindsay Lohan', vocal: 55, writing: 30, peakTier: 2, die: 0.12, genre: 'pop' },
  { name: 'Hilary Duff', vocal: 60, writing: 35, peakTier: 2, die: 0.15, genre: 'pop' },
  { name: 'Paris Hilton', vocal: 40, writing: 20, peakTier: 1, die: 0.10, genre: 'pop' },
  { name: 'Mandy Moore', vocal: 65, writing: 55, peakTier: 2, die: 0.15, genre: 'pop' },
  { name: 'Cassie', vocal: 55, writing: 30, peakTier: 1, die: 0.10, genre: 'rnb' },
  { name: 'Ciara', vocal: 75, writing: 45, peakTier: 3, die: 0.20, genre: 'rnb' },
  { name: 'Backstreet Boys', vocal: 72, writing: 25, peakTier: 4, die: 0.30, genre: 'pop' },
  { name: 'NSYNC', vocal: 72, writing: 25, peakTier: 4, die: 0.30, genre: 'pop' },
  { name: '50 Cent', vocal: 60, writing: 75, peakTier: 4, die: 0.20, genre: 'hiphop' },
  { name: 'Nelly', vocal: 62, writing: 65, peakTier: 4, die: 0.20, genre: 'hiphop' },
  { name: 'Nelly Furtado', vocal: 78, writing: 70, peakTier: 3, die: 0.18, genre: 'pop' },
  { name: 'Avril Lavigne', vocal: 72, writing: 75, peakTier: 4, die: 0.22, genre: 'punk' },
  { name: 'Limp Bizkit', vocal: 55, writing: 55, peakTier: 4, die: 0.18, genre: 'metal' },
  { name: 'Linkin Park', vocal: 80, writing: 85, peakTier: 4, die: 0.25, genre: 'metal' },
  { name: 'Kesha', vocal: 68, writing: 65, peakTier: 3, die: 0.18, genre: 'edm' },
  { name: 'Miley Cyrus', vocal: 80, writing: 60, peakTier: 4, die: 0.25, genre: 'pop' },
  { name: 'Billie Eilish', vocal: 88, writing: 92, peakTier: 5, die: 0.35, genre: 'pop' },
  { name: 'Olivia Rodrigo', vocal: 85, writing: 88, peakTier: 4, die: 0.30, genre: 'pop' },
  { name: 'Dua Lipa', vocal: 80, writing: 65, peakTier: 4, die: 0.25, genre: 'pop' },
  { name: 'SZA', vocal: 85, writing: 85, peakTier: 4, die: 0.30, genre: 'rnb' },
  { name: 'The Weeknd', vocal: 88, writing: 90, peakTier: 5, die: 0.30, genre: 'rnb' },
  { name: "Ed Sheeran", vocal: 85, writing: 95, peakTier: 5, die: 0.30, genre: 'pop' },
  { name: 'Drake', vocal: 70, writing: 88, peakTier: 5, die: 0.25, genre: 'hiphop' },
  { name: 'Harry Styles', vocal: 82, writing: 65, peakTier: 4, die: 0.25, genre: 'pop' },
];

const START_AGE = 25;
const YEARS = 20; // 25 → 45 岁
let sum30 = 0, sum40 = 0, sum45 = 0;
const out: { name: string; at30: number; at35: number; at40: number; at45: number }[] = [];
for (const r of ROWS) {
  let fans = 16_000_000;
  const a: any = { age: START_AGE, stats: { vocal: r.vocal, writing: r.writing }, peakTier: r.peakTier, fans, diehardFans: fans * r.die, genre: r.genre };
  const snaps: Record<number, number> = {};
  for (let yr = 0; yr < YEARS; yr++) {
    a.age = START_AGE + yr;
    a.fans = fans;
    a.diehardFans = fans * r.die;
    let m = 1;
    for (let w = 0; w < 52; w++) m *= agingDecayWeekly(a, 2008 + yr).fansMult;
    fans *= m;
    if (yr === 4) snaps.at30 = fans;      // 30 岁
    if (yr === 9) snaps.at35 = fans;
    if (yr === 14) snaps.at40 = fans;
    if (yr === 19) snaps.at45 = fans;
  }
  out.push({ name: r.name, at30: Math.round(snaps.at30 / 1e4), at35: Math.round(snaps.at35 / 1e4), at40: Math.round(snaps.at40 / 1e4), at45: Math.round(snaps.at45 / 1e4) });
  sum30 += snaps.at30; sum40 += snaps.at40; sum45 += snaps.at45;
}
console.log('==== r1015 探针：48 位歌手 25 岁起点 1600 万粉 → 30/35/40/45 岁粉丝（万） ====');
for (const o of out) console.log(`${o.name.padEnd(18)} 30岁:${String(o.at30).padStart(5)}万  35岁:${String(o.at35).padStart(5)}万  40岁:${String(o.at40).padStart(5)}万  45岁:${String(o.at45).padStart(5)}万`);
console.log(`平均：30岁 ${(sum30 / ROWS.length / 1e4).toFixed(0)}万 / 40岁 ${(sum40 / ROWS.length / 1e4).toFixed(0)}万 / 45岁 ${(sum45 / ROWS.length / 1e4).toFixed(0)}万`);
console.log('\n==== 曲风过时：genrePopularity 抽样 ====');
for (const g of ['pop', 'rnb', 'hiphop', 'edm', 'punk', 'metal', 'disco', 'country'] as any[]) {
  console.log(g.padEnd(8), [1990, 2000, 2008, 2012, 2016, 2020, 2025].map((y) => `${y}:${genrePopularity(g, y).toFixed(2)}`).join(' '));
}