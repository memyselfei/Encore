/* Electron 主进程：窗口管理 + 本地存档读写 */
const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');

// r96 稳定性优化：关闭硬件加速（规避部分显卡驱动 / 远程桌面 / 低端机上的白屏、卡死与 GPU 进程崩溃），并只允许单实例运行
app.disableHardwareAcceleration();
app.commandLine.appendSwitch('disable-gpu-compositing');
const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
}
app.on('second-instance', () => {
  try {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  } catch { /* ignore */ }
});

const isDev = !app.isPackaged;
let mainWindow = null;

function getSavesDir() {
  const dir = path.join(app.getPath('userData'), 'saves');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function safeSlot(slot) {
  const s = String(slot || '').replace(/[^a-zA-Z0-9_-]/g, '');
  return s || 'slot1';
}

function registerIpc() {
  ipcMain.handle('encore:save-write', async (_e, { slot, data, meta: metaArg }) => {
    try {
      const dir = getSavesDir();
      const name = safeSlot(slot);
      const file = path.join(dir, `${name}.json`);
      const tmp = `${file}.tmp`;
      // r54：渲染进程直接传入已序列化好的完整 JSON 字符串（并附带小 meta 对象），免去整份状态对象跨 IPC 的结构化克隆；
      // 兼容旧版调用：对象（主进程序列化）或字符串（从文本前缀提取 meta）。
      const isObj = data && typeof data === 'object';
      const text = isObj ? JSON.stringify(data) : String(data);
      fs.writeFileSync(tmp, text, 'utf8');
      fs.renameSync(tmp, file);
      // 旁路小文件缓存 meta：列出存档时无需 JSON.parse 整个大存档
      try {
        let meta = null;
        if (metaArg && typeof metaArg === 'object') meta = metaArg;
        else if (isObj && data.meta) meta = data.meta;
        else { const m = /"meta":(\{[^}]*\})/.exec(text.slice(0, 1200)); if (m) meta = JSON.parse(m[1]); }
        if (meta) fs.writeFileSync(path.join(dir, `${name}.meta.json`), JSON.stringify(meta), 'utf8');
      } catch { /* ignore meta cache */ }
      return { ok: true, path: file, time: Date.now() };
    } catch (err) {
      return { ok: false, error: String(err && err.message ? err.message : err) };
    }
  });

  ipcMain.handle('encore:save-read', async (_e, { slot }) => {
    try {
      const file = path.join(getSavesDir(), `${safeSlot(slot)}.json`);
      if (!fs.existsSync(file)) return { ok: true, data: null };
      return { ok: true, data: fs.readFileSync(file, 'utf8'), time: fs.statSync(file).mtimeMs };
    } catch (err) {
      return { ok: false, error: String(err && err.message ? err.message : err) };
    }
  });

  ipcMain.handle('encore:save-meta', async () => {
    const dir = getSavesDir();
    const out = {};
    for (const f of fs.readdirSync(dir)) {
      if (!f.endsWith('.json') || f.endsWith('.meta.json')) continue;
      const slot = f.slice(0, -5);
      try {
        const full = path.join(dir, f);
        const stat = fs.statSync(full);
        let meta = null;
        // 优先读旁路 meta 小文件（毫秒级）；老存档没有旁路文件时才解析主文件
        const metaFile = path.join(dir, `${slot}.meta.json`);
        try {
          if (fs.existsSync(metaFile)) meta = JSON.parse(fs.readFileSync(metaFile, 'utf8'));
          else {
            const parsed = JSON.parse(fs.readFileSync(full, 'utf8'));
            if (parsed && parsed.meta) { meta = parsed.meta; try { fs.writeFileSync(metaFile, JSON.stringify(meta), 'utf8'); } catch { /* ignore */ } }
          }
        } catch { /* ignore corrupt meta */ }
        out[slot] = { time: stat.mtimeMs, size: stat.size, meta };
      } catch { /* ignore */ }
    }
    return out;
  });

  ipcMain.handle('encore:save-delete', async (_e, { slot }) => {
    try {
      const dir = getSavesDir();
      const name = safeSlot(slot);
      const file = path.join(dir, `${name}.json`);
      if (fs.existsSync(file)) fs.unlinkSync(file);
      const metaFile = path.join(dir, `${name}.meta.json`);
      if (fs.existsSync(metaFile)) fs.unlinkSync(metaFile);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: String(err) };
    }
  });

  ipcMain.handle('encore:export-save', async (_e, { defaultName, data }) => {
    const res = await dialog.showSaveDialog(mainWindow, {
      title: '导出存档',
      defaultPath: defaultName || 'encore-save.json',
      filters: [{ name: 'Encore 存档', extensions: ['json'] }],
    });
    if (res.canceled || !res.filePath) return { ok: false, canceled: true };
    fs.writeFileSync(res.filePath, data, 'utf8');
    return { ok: true, path: res.filePath };
  });

  ipcMain.handle('encore:import-save', async () => {
    const res = await dialog.showOpenDialog(mainWindow, {
      title: '导入存档',
      properties: ['openFile'],
      filters: [{ name: 'Encore 存档', extensions: ['json'] }],
    });
    if (res.canceled || !res.filePaths[0]) return { ok: false, canceled: true };
    return { ok: true, data: fs.readFileSync(res.filePaths[0], 'utf8') };
  });

  ipcMain.handle('encore:open-saves-folder', async () => {
    await shell.openPath(getSavesDir());
    return { ok: true };
  });

  ipcMain.handle('encore:app-info', async () => ({
    version: app.getVersion(),
    platform: process.platform,
    isPackaged: app.isPackaged,
    savesDir: getSavesDir(),
  }));
}

let rendererRecoveries = 0;
function recoverRenderer(reason) {
  try {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (rendererRecoveries >= 3) return;
    rendererRecoveries += 1;
    setTimeout(() => {
      try { if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.reload(); } catch { /* ignore */ }
    }, 700);
  } catch { /* ignore */ }
  void reason;
}

function createWindow() {
  rendererRecoveries = 0;
  mainWindow = new BrowserWindow({
    width: 1480,
    height: 920,
    minWidth: 1180,
    minHeight: 740,
    backgroundColor: '#f2e9d8',
    title: '金曲年代 ENCORE',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  let shown = false;
  const showOnce = () => { if (shown) return; shown = true; try { mainWindow && mainWindow.show(); } catch { /* ignore */ } };
  mainWindow.once('ready-to-show', showOnce);
  // 兜底：某些机器 ready-to-show 事件可能不触发 → 5 秒后强制显示，避免“打开后黑屏/像死机”
  setTimeout(showOnce, 5000);
  // r96：渲染进程无响应 / 崩溃 / 加载失败时自动重载恢复（最多 3 次），避免游戏卡死
  mainWindow.on('unresponsive', () => recoverRenderer('unresponsive'));
  mainWindow.webContents.on('render-process-gone', () => recoverRenderer('render-process-gone'));
  mainWindow.webContents.on('did-fail-load', (_e, code, desc, _url, isMainFrame) => { if (isMainFrame) recoverRenderer('did-fail-load ' + code + ' ' + desc); });
  mainWindow.webContents.on('did-finish-load', () => { rendererRecoveries = 0; });

  const devUrl = process.env.ENCORE_DEV_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else if (app.isPackaged) {
    // 打包态：优先加载 resources/dist（普通文件夹，原创配乐/画卷不塞进 asar），兼容旧版 asar 内 dist
    const loose = path.join(process.resourcesPath, 'dist', 'index.html');
    if (fs.existsSync(loose)) mainWindow.loadFile(loose);
    else mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => { mainWindow = null; });
}

app.whenReady().then(() => {
  registerIpc();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
