/* 生成 PWA / iPad 主屏幕图标（public/icons/*.png）：用 Electron 离屏渲染矢量图标并导出多尺寸 PNG */
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');

const outDir = path.join(__dirname, '..', 'public', 'icons');
fs.mkdirSync(outDir, { recursive: true });
app.commandLine.appendSwitch('disable-gpu');
app.commandLine.appendSwitch('force-device-scale-factor', '1');

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0;padding:0;background:#17120e;width:1024px;height:1024px;overflow:hidden}
.wrap{width:1024px;height:1024px;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 30% 22%, #33261b 0%, #17120e 62%)}
.vinyl{width:720px;height:720px;border-radius:50%;background:repeating-radial-gradient(circle, #1c1613 0 5px, #2a211b 5px 9px);position:relative;box-shadow:0 0 0 14px #0d0b09, 0 24px 60px rgba(0,0,0,.55)}
.vinyl:before{content:'';position:absolute;inset:30%;border-radius:50%;background:radial-gradient(circle at 36% 30%, #f7d27b, #c8412d 58%, #6d1f16);box-shadow:0 0 0 10px #17120e}
.vinyl:after{content:'';position:absolute;left:50%;top:50%;width:26px;height:26px;margin:-13px;border-radius:50%;background:#17120e;box-shadow:0 0 0 8px #f3d9a8}
.shine{position:absolute;inset:0;border-radius:50%;background:conic-gradient(from 210deg, transparent 0 12%, rgba(255,255,255,.14) 16%, transparent 22% 46%, rgba(255,255,255,.09) 50%, transparent 56% 100%)}
.ring{position:absolute;left:50%;top:50%;width:560px;height:560px;margin:-280px;border-radius:50%;border:2px solid rgba(246,236,216,.16)}
.ring.r2{width:640px;height:640px;margin:-320px}
.badge{position:absolute;bottom:84px;left:0;right:0;text-align:center;font-family:Georgia,'Times New Roman',serif;font-weight:800;letter-spacing:8px;font-size:92px;color:#f6ecd8;text-shadow:0 4px 0 rgba(0,0,0,.45)}
.badge em{color:#e9b655;font-style:normal}
</style></head><body><div class="wrap"><div class="vinyl"><div class="shine"></div><div class="ring"></div><div class="ring r2"></div></div></div><div class="badge">ENC<em>O</em>RE</div></body></html>`;

app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 1024, height: 1024, show: false, webPreferences: { offscreen: true } });
  await win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
  await new Promise((r) => setTimeout(r, 500));
  const img = await win.webContents.capturePage();
  const base = img.resize({ width: 1024, height: 1024, quality: 'best' });
  fs.writeFileSync(path.join(outDir, 'icon-1024.png'), base.toPNG());
  fs.writeFileSync(path.join(outDir, 'icon-512.png'), base.resize({ width: 512, height: 512, quality: 'best' }).toPNG());
  fs.writeFileSync(path.join(outDir, 'icon-192.png'), base.resize({ width: 192, height: 192, quality: 'best' }).toPNG());
  fs.writeFileSync(path.join(outDir, 'apple-touch-icon.png'), base.resize({ width: 180, height: 180, quality: 'best' }).toPNG());
  // maskable：内容缩小到 80% 居中，四周用主题底色填充（Android/PWA 安全区）
  const win2 = new BrowserWindow({ width: 512, height: 512, show: false, webPreferences: { offscreen: true } });
  const maskHtml = `<!doctype html><html><body style="margin:0;background:#17120e;display:flex;align-items:center;justify-content:center;width:512px;height:512px;overflow:hidden"><img src="data:image/png;base64,${base.resize({ width: 410, height: 410, quality: 'best' }).toPNG().toString('base64')}" style="width:410px;height:410px;border-radius:50%"></body></html>`;
  await win2.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(maskHtml));
  await new Promise((r) => setTimeout(r, 300));
  const img2 = await win2.webContents.capturePage();
  fs.writeFileSync(path.join(outDir, 'icon-maskable-512.png'), img2.resize({ width: 512, height: 512, quality: 'best' }).toPNG());
  console.log('icons written to', outDir, fs.readdirSync(outDir).join(', '));
  app.quit();
}).catch((e) => { console.error('ICON_ERROR', e); app.exit(1); });
