import { FORMATS, formatDemand, formatAvailable, suggestFormats } from '../src/game/eras';
for (const y of [2005, 2010, 2015, 2018, 2020, 2023, 2025, 2026, 2030]) {
  const alb = FORMATS.filter((f) => f.kind === 'album' && formatAvailable(f.id, y)).map((f) => `${f.id}:${formatDemand(f.id, y).toFixed(2)}`).join(' ');
  const sgl = FORMATS.filter((f) => f.kind === 'single' && formatAvailable(f.id, y)).map((f) => `${f.id}:${formatDemand(f.id, y).toFixed(2)}`).join(' ');
  console.log(y, '| album:', alb, '| default:', suggestFormats('album', y).join(','), '|| single:', sgl, '| default:', suggestFormats('single', y).join(','));
}
