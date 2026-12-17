/* 打包脚本：先编译前端（tsc + vite build），再用 @electron/packager 生成 Windows x64 可执行程序 */
const path = require('path');
const fs = require('fs');
const { spawnSync } = require('child_process');

const root = path.join(__dirname, '..');
const nodeBin = process.execPath;

/** 递归复制目录（逐文件 copyFileSync，避免 Windows 上 fs.cpSync 在含中文路径/嵌套目录时 EIO Access denied） */
function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const ent of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, ent.name);
    const d = path.join(dst, ent.name);
    if (ent.isDirectory()) copyDir(s, d);
    else if (ent.isFile()) fs.copyFileSync(s, d);
  }
}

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
      /^\/src($|\/)/, /^\/scripts($|\/)/, /^\/release($|\/)/, /^\/node_modules($|\/)/, /^\/package-lock\.json$/, /^\/dist($|\/)/,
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
  // 前端与原创配乐/画卷不塞进 app.asar：作为普通文件夹放到 resources/dist，便于查看、替换与解压
  // （r33 起 dist 约 1.7GB，主要由 68 首 WAV 配乐构成；主进程在打包态优先读取 resources/dist）
  for (const p of appPaths) {
    const distSrc = path.join(root, 'dist');
    const distDst = path.join(p, 'resources', 'dist');
    if (fs.existsSync(distSrc)) {
      console.log('\n正在复制前端与原创音画资源到 resources/dist ...');
      fs.rmSync(distDst, { recursive: true, force: true });
      copyDir(distSrc, distDst);
    }
  }
  console.log('\n打包完成：');
  for (const p of appPaths) {
    console.log('  ' + p);
    const exe = path.join(p, 'Encore.exe');
    if (fs.existsSync(exe)) console.log('  可执行文件：' + exe);
    const distDst = path.join(p, 'resources', 'dist');
    if (fs.existsSync(distDst)) console.log('  网页与原创音画资源文件夹：' + distDst);
  }
})().catch((err) => {
  console.error('打包失败：', err);
  process.exit(1);
});
