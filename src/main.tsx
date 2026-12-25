import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';
import './theme-v87.css';
import './theme-v88.css';

try { document.documentElement.dataset.theme = localStorage.getItem('encore-ui-theme') === 'light' ? 'light' : 'dark'; } catch { /* ignore */ }

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

// iPad / 平板 PWA：注册 Service Worker（仅 http/https 下，Electron 桌面版与 file:// 不注册）
if (typeof window !== 'undefined' && 'serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  let hadController = !!navigator.serviceWorker.controller;
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) { hadController = true; return; }
    if (reloading) return;
    reloading = true;
    location.reload();
  });
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').then((reg) => reg.update().catch(() => undefined)).catch(() => undefined);
  });
}

// iPad Safari：阻止双指/双击缩放页面（游戏界面按按钮时误触缩放很烦），输入框保持正常输入
if (typeof document !== 'undefined') {
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  let lastTouch = 0;
  document.addEventListener('touchend', (e) => {
    const now = Date.now();
    if (now - lastTouch <= 300) {
      const t = e.target as HTMLElement | null;
      if (t && !/INPUT|TEXTAREA|SELECT/.test(t.tagName)) e.preventDefault();
    }
    lastTouch = now;
  }, { passive: false });
}
