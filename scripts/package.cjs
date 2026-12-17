/* 打包脚本：先编译前端（tsc + vite build），再用 @electron/packager 生成 Windows x64 可执行程序 */
const path = require('path');
const fs = require('fs');
const { spawnSync } = require('child_process');

const root = path.join(__dirname, '..');
const nodeBin = process.execPath;

function run(cmd, args, opts = {}) {
  console.log(`\n> ${cmd} ${args.join(' ')}`);
  const res = spawnSync(cmd, args, { cwd: root, stdio: 'inherit', ...opts });
  if (res.status !== 0) {
    console.error(`命令失败（退出码 ${res.status}）`);
    process.exit(res.status ?? 1);
  }
}

(async () => {
  // 1) 类型检查 + 前端构建
  run(nodeBin, [path.join(root, 'node_modules', 'typescript', 'bin', 'tsc'), '--noEmit']);
  run(nodeBin, [path.join(root, 'node_modules', 'vite', 'bin', 'vite.js'), 'build']);

  // 2) 使用已安装的 Electron 二进制打包（不重新下载）
  if (!process.env.ELECTRON_MIRROR) process.env.ELECTRON_MIRROR = 'https://npmmirror.com/mirrors/electron/';
  const packagerMod = await import('@electron/packager');
  const packager = packagerMod.default ?? packagerMod.packager ?? packagerMod;
  const outDir = path.join(root, 'release');
  const iconPath = path.join(root, 'electron', 'icon.ico');

  const opts = {
    dir: root,
    out: outDir,
    name: 'Encore',
    executableName: 'Encore',
    platform: 'win32',
    arch: 'x64',
    overwrite: true,
    asar: true,
    prune: true,
    ignore: [
      /^\/src($|\/)/, /^\/scripts($|\/)/, /^\/release($|\/)/, /^\/node_modules($|\/)/, /^\/package-lock\.json$/,
      /^\/tsconfig\.json$/, /^\/vite\.config\.ts$/, /^\/index\.html$/, /^\/README/, /^\/\.git/, /^\/ios($|\/)/, /^\/\.github($|\/)/, /^\/docs($|\/)/, /^\/capacitor\.config\.json$/, /^\/public($|\/)/,
    ],
    win32metadata: {
      CompanyName: 'Encore Studio',
      FileDescription: '金曲年代 ENCORE — 唱片公司经营模拟',
      ProductName: '金曲年代 ENCORE',
      OriginalFilename: 'Encore.exe',
      InternalName: 'Encore',
    },
  };
  if (fs.existsSync(iconPath)) opts.icon = iconPath;

  console.log('\n正在打包 Electron 应用（win32 x64）...');
  const appPaths = await packager(opts);
  console.log('\n打包完成：');
  for (const p of appPaths) {
    console.log('  ' + p);
    const exe = path.join(p, 'Encore.exe');
    if (fs.existsSync(exe)) console.log('  可执行文件：' + exe);
  }
})().catch((err) => {
  console.error('打包失败：', err);
  process.exit(1);
});
