/* 生成 iOS App 图标与启动图（写入 Capacitor iOS 工程资源目录）
 * 运行：electron scripts/make-ios-assets.cjs */
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const assets = path.join(root, 'ios', 'App', 'App', 'Assets.xcassets');
app.commandLine.appendSwitch('disable-gpu');
app.commandLine.appendSwitch('force-device-scale-factor', '1');

const splashHtml = `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0;width:2732px;height:2732px;overflow:hidden;background:#17120e}
.wrap{width:2732px;height:2732px;display:flex;flex-direction:column;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 38%, #3a2b1e 0%, #1b140f 58%, #0f0b08 100%);font-family:Georgia,'Times New Roman',serif}
.vinyl{width:1320px;height:1320px;border-radius:50%;background:repeating-radial-gradient(circle, #1c1613 0 9px, #2b211a 9px 16px);position:relative;box-shadow:0 0 0 26px #0c0a08, 0 50px 120px rgba(0,0,0,.6)}
.vinyl:before{content:'';position:absolute;inset:30%;border-radius:50%;background:radial-gradient(circle at 36% 30%, #f7d27b, #c8412d 58%, #6d1f16);box-shadow:0 0 0 18px #17120e}
.vinyl:after{content:'';position:absolute;left:50%;top:50%;width:48px;height:48px;margin:-24px;border-radius:50%;background:#17120e;box-shadow:0 0 0 15px #f3d9a8}
.shine{position:absolute;inset:0;border-radius:50%;background:conic-gradient(from 210deg, transparent 0 12%, rgba(255,255,255,.14) 16%, transparent 22% 46%, rgba(255,255,255,.09) 50%, transparent 56% 100%)}
.ring{position:absolute;left:50%;top:50%;width:1020px;height:1020px;margin:-510px;border-radius:50%;border:3px solid rgba(246,236,216,.15)}
.ring.r2{width:1170px;height:1170px;margin:-585px}
.title{margin-top:110px;font-size:190px;font-weight:800;letter-spacing:22px;color:#f6ecd8;text-shadow:0 8px 0 rgba(0,0,0,.45)}
.title em{color:#e9b655;font-style:normal}
.sub{margin-top:30px;font-family:'Microsoft YaHei','PingFang SC',sans-serif;font-size:60px;letter-spacing:24px;color:rgba(246,236,216,.62)}
</style></head><body><div class="wrap"><div class="vinyl"><div class="shine"></div><div class="ring"></div><div class="ring r2"></div></div><div class="title">ENC<em>O</em>RE</div><div class="sub">金曲年代</div></div></body></html>`;

app.whenReady().then(async () => {
  // 1) App 图标：复制 web 的 1024 图标（不透明、无 alpha）
  const iconSrc = path.join(root, 'public', 'icons', 'icon-1024.png');
  const iconDst = path.join(assets, 'AppIcon.appiconset', 'AppIcon-512@2x.png');
  if (fs.existsSync(iconSrc)) { fs.copyFileSync(iconSrc, iconDst); console.log('app icon updated:', iconDst); }

  // 2) 启动图：直接以 2732×2732 离屏窗口渲染并截取
  const win = new BrowserWindow({ width: 2732, height: 2732, show: false, useContentSize: true, webPreferences: { offscreen: true } });
  await win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(splashHtml));
  await new Promise((r) => setTimeout(r, 700));
  let img = await win.webContents.capturePage();
  if (img.getSize().width !== 2732) img = img.resize({ width: 2732, height: 2732, quality: 'best' });
  const png = img.toPNG();
  for (const f of ['splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png']) {
    fs.writeFileSync(path.join(assets, 'Splash.imageset', f), png);
  }
  console.log('splash images updated', png.length);
  app.quit();
}).catch((e) => { console.error('IOS_ASSETS_ERROR', e); app.exit(1); });
