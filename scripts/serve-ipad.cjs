/* 金曲年代 ENCORE — iPad / 平板局域网发布服务器（零依赖）
 * 用法：先 npm run build:ipad（或 node scripts/package.cjs 已构建的 dist/），再 node scripts/serve-ipad.cjs
 * 然后在同一 Wi-Fi 下的 iPad Safari 打开终端里显示的 http://<电脑局域网IP>:8080 地址，
 * 点分享按钮「添加到主屏幕」即可像 App 一样全屏运行并离线游玩（PWA + Service Worker 缓存，存档在本机 IndexedDB）。 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const zlib = require('zlib');

const root = path.join(__dirname, '..', 'dist');
const port = Number(process.env.PORT || 8080);
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.map': 'application/json',
};

if (!fs.existsSync(path.join(root, 'index.html'))) {
  console.error('未找到 dist/index.html —— 请先运行：npm run build:ipad（或 node scripts/package.cjs）');
  process.exit(1);
}

const server = http.createServer((req, res) => {
  try {
    const u = new URL(req.url, 'http://localhost');
    let p = decodeURIComponent(u.pathname);
    if (p === '/' || p === '') p = '/index.html';
    let file = path.normalize(path.join(root, p));
    if (!file.startsWith(root)) { res.writeHead(403); res.end('forbidden'); return; }
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      if (path.extname(p) === '') file = path.join(root, 'index.html');
      else { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('404'); return; }
    }
    const ext = path.extname(file).toLowerCase();
    const isFresh = ['index.html', 'sw.js', 'manifest.webmanifest'].includes(path.basename(file));
    const stat = fs.statSync(file);
    const headers = {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Content-Length': stat.size,
      'Accept-Ranges': 'bytes',
      'Cache-Control': isFresh ? 'no-store, max-age=0' : (p.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'public, max-age=3600'),
      'Service-Worker-Allowed': '/',
    };
    // 文本类资源启用 gzip：经公网隧道访问时首屏脚本 1.4MB → 约 470KB，iPad 加载快很多
    const isText = /^(text\/|application\/(javascript|json|manifest\+json)|image\/svg)/.test(headers['Content-Type'] || '');
    const acceptGzip = /gzip/i.test(String(req.headers['accept-encoding'] || ''));
    if (isText && acceptGzip && stat.size > 1024) {
      try {
        const gz = zlib.gzipSync(fs.readFileSync(file), { level: 9 });
        res.writeHead(200, { ...headers, 'Content-Encoding': 'gzip', 'Content-Length': gz.length, 'Vary': 'Accept-Encoding' });
        if (req.method === 'HEAD') { res.end(); return; }
        res.end(gz);
        return;
      } catch { /* fall back to raw */ }
    }
    res.writeHead(200, headers);
    if (req.method === 'HEAD') { res.end(); return; }
    fs.createReadStream(file).pipe(res);
  } catch (e) {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end(String(e));
  }
});

server.listen(port, '0.0.0.0', () => {
  const ips = [];
  const ifs = os.networkInterfaces();
  for (const list of Object.values(ifs)) for (const ni of list || []) if (ni.family === 'IPv4' && !ni.internal) ips.push(ni.address);
  console.log('🎹 金曲年代 ENCORE — iPad / 平板版已就绪（局域网）');
  console.log('   本机打开：http://localhost:' + port);
  for (const ip of ips) console.log('   iPad 打开（同一 Wi-Fi）：http://' + ip + ':' + port);
  console.log('   iPad 步骤：Safari 打开上面的地址 → 点「分享」→「添加到主屏幕」→ 从主屏幕全屏启动（支持离线缓存，存档保存在 iPad 本机）。');
});
