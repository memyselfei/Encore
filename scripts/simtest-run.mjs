/* 用 esbuild 打包 TS 测试脚本并运行 */
import { build } from 'esbuild';
import { fileURLToPath } from 'url';
import path from 'path';
import { spawnSync } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outfile = path.join(__dirname, '.simtest.bundle.mjs');
await build({
  entryPoints: [path.join(__dirname, 'simtest.ts')],
  bundle: true,
  platform: 'node',
  format: 'esm',
  outfile,
  logLevel: 'warning',
  define: { 'process.env.NODE_ENV': '"production"' },
});
const args = process.argv.slice(2);
const res = spawnSync(process.execPath, [outfile, ...args], { stdio: 'inherit' });
process.exit(res.status ?? 0);
