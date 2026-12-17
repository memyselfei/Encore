/* 封面图片工具：本地图片/剪贴板/拖拽 → 居中裁切压缩 dataURL；联网 AI 生成封面图（失败返回错误以便回退） */

export function imageSourceToCoverDataUrl(src: string, edge = 360): Promise<{ ok: boolean; dataUrl?: string; error?: string }> {
  return new Promise((resolve) => {
    const img = new Image();
    if (/^https?:/i.test(src)) img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = edge; canvas.height = edge;
        const ctx = canvas.getContext('2d');
        if (!ctx) { resolve({ ok: false, error: '浏览器不支持画布压缩' }); return; }
        const side = Math.min(img.width || edge, img.height || edge);
        const sx = (img.width - side) / 2, sy = (img.height - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, edge, edge);
        resolve({ ok: true, dataUrl: canvas.toDataURL('image/jpeg', 0.8) });
      } catch (e) { resolve({ ok: false, error: String(e) }); }
    };
    img.onerror = () => resolve({ ok: false, error: '图片加载失败（格式不支持或链接无法跨域读取）' });
    img.src = src;
  });
}

export function fileToCoverDataUrl(file: File, edge = 360): Promise<{ ok: boolean; dataUrl?: string; error?: string }> {
  if (!file.type.startsWith('image/')) return Promise.resolve({ ok: false, error: '不是图片文件' });
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => { void imageSourceToCoverDataUrl(String(reader.result ?? ''), edge).then(resolve); };
    reader.onerror = () => resolve({ ok: false, error: '文件读取失败' });
    reader.readAsDataURL(file);
  });
}

export function blobToCoverDataUrl(blob: Blob, edge = 360): Promise<{ ok: boolean; dataUrl?: string; error?: string }> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => { void imageSourceToCoverDataUrl(String(reader.result ?? ''), edge).then(resolve); };
    reader.onerror = () => resolve({ ok: false, error: '图片读取失败' });
    reader.readAsDataURL(blob);
  });
}

export function fileIsImage(file: File): boolean { return !!file && (file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp|heic|heif)$/i.test(file.name)); }

/** 联网 AI 绘图（Pollinations 免费接口，无需 API Key；失败时返回 error，由 UI 用本地智能适配兜底） */
export async function generateAiCover(title: string, artist: string, genreName: string, year: number): Promise<{ ok: boolean; dataUrl?: string; error?: string }> {
  let seed = 0;
  for (let i = 0; i < title.length + artist.length; i++) seed = (seed * 31 + (title + artist).charCodeAt(i)) >>> 0;
  seed = (seed + Math.floor(Math.random() * 100000)) % 1000000;
  const prompt = `album cover artwork for a ${genreName} song titled "${title}" by "${artist}", ${year} era aesthetic, evocative scene matching the title, bold graphic composition, rich colors, high detail, square album sleeve art, no text, no letters, no typography, no watermark`;
  const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=512&height=512&seed=${seed}&nologo=true&model=flux`;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 45000);
    const res = await fetch(url, { signal: ctrl.signal });
    clearTimeout(timer);
    if (!res.ok) return { ok: false, error: `服务返回 HTTP ${res.status}` };
    const blob = await res.blob();
    if (!blob.type.startsWith('image/') || blob.size < 800) return { ok: false, error: '返回内容不是有效图片' };
    return await blobToCoverDataUrl(blob, 384);
  } catch (e) {
    const msg = e instanceof Error ? (e.name === 'AbortError' ? '请求超时' : e.message) : String(e);
    return { ok: false, error: msg.slice(0, 80) };
  }
}
