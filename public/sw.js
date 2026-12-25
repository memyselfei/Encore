/* 金曲年代 ENCORE — Service Worker（PWA 离线缓存，供 iPad / 平板「添加到主屏幕」后离线运行）
 * 策略：页面导航 network-first（在线总是拿最新版，离线回退缓存）；同源静态资源（Vite 带 hash 的 assets）cache-first；
 * 跨域请求（联网 AI 封面等）不拦截、不缓存。 */
const CACHE = 'encore-shell-v100';

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png']).catch(() => undefined))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // 跨域请求不缓存
  // 大体积原创配乐（WAV）不做 Service Worker 缓存，直接走 HTTP 范围请求，避免占满浏览器配额
  if (/\/audio\//.test(url.pathname)) return;

  // 页面导航：network-first，离线回退 index.html
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req, { cache: 'no-store' }).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put('./index.html', copy)).catch(() => undefined);
        return res;
      }).catch(() => caches.match(req).then((hit) => hit || caches.match('./index.html')))
    );
    return;
  }

  // 静态资源：cache-first，同时后台更新新版本的 hash 资源
  event.respondWith(
    caches.match(req).then((cached) => {
      const fetchAndCache = fetch(req).then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => undefined);
        }
        return res;
      }).catch(() => cached);
      return cached || fetchAndCache;
    })
  );
});
