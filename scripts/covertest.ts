import { smartCoverFor, COVER_PALETTES } from '../src/game/avatar';
const cases: [string, string, any, number][] = [
  ['月光下的告白', '林夏', 'pop', 1995], ['Midnight Rain', 'The Night Owls', 'rock', 1985], ['盛夏的海', 'Sol Bravo', 'latin', 2019],
  ['雪之诗', '星野真绫', 'pop', 2004], ['旧时光胶片', 'The Copper Lines', 'folk', 1974], ['霓虹都市', 'NOVA WAVE', 'synthpop', 2022],
  ['Fire & Blood', 'Rebel Bastards', 'metal', 1988], ['樱花雨', '櫻庭光', 'pop', 2010], ['失恋后的第一个清晨', '慢慢', 'rnb', 2008], ['Untitled', 'Nobody', undefined as any, 0],
];
for (const [t, a, g, y] of cases) {
  const r = smartCoverFor(t, a, { genre: g, year: y });
  console.log(`${t} — ${a} (${g ?? '—'}/${y || '—'}) → palette ${r.palette} ${COVER_PALETTES[r.palette].name} · pattern ${r.pattern} · font ${r.font} · shape ${r.shape} · 主题「${r.theme}」(${r.reason})`);
}
