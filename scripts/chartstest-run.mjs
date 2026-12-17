import { build } from 'esbuild';
import { fileURLToPath } from 'url';
import path from 'path';
import { spawnSync } from 'child_process';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outfile = path.join(__dirname, '.chartstest.bundle.mjs');
await build({ entryPoints: [path.join(__dirname, 'chartstest.ts')], bundle: true, platform: 'node', format: 'esm', outfile, logLevel: 'warning', define: { 'process.env.NODE_ENV': '"production"' } });
const res = spawnSync(process.execPath, [outfile, ...process.argv.slice(2)], { stdio: 'inherit' });
process.exit(res.status ?? 0);
