/* 通用 UI 组件：头像、封面、模态框、进度条、走势图、封面设计器、形象编辑器等 */
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Artist, AvatarLook, CoverArt, GenreId, NewsItem } from '../game/types';
import {
  ACCESSORIES, BGS, COVER_PALETTES, FACES, FACIAL_HAIRS, GLASSES, HAIR_COLORS, HAIR_STYLES, HATS, MOUTHS, OUTFITS, OUTFIT_COLORS, SKINS,
  avatarSvgInner, randomCover, randomLook, smartCoverFor,
} from '../game/avatar';
import { GENRE_MAP } from '../game/genres';
import { blobToCoverDataUrl, fileIsImage, fileToCoverDataUrl, generateAiCover } from './coverTools';
import { makeRng } from '../game/rng';
import { statusOf } from '../game/status';
import { useStore } from '../store';
import { fmtPoints } from '../game/format';
export { fmtPoints };

/* ------------------------------- 格式化 ------------------------------- */

export function fmtMoney(n: number, compact = true): string {
  if (!Number.isFinite(n)) return '$0';
  const sign = n < 0 ? '-' : '';
  const v = Math.abs(n);
  if (compact) {
    if (v >= 1e9) return `${sign}$${(v / 1e9).toFixed(2)}B`;
    if (v >= 1e7) return `${sign}$${(v / 1e6).toFixed(1)}M`;
    if (v >= 1e6) return `${sign}$${(v / 1e6).toFixed(2)}M`;
    if (v >= 1e4) return `${sign}$${(v / 1e3).toFixed(1)}K`;
  }
  return `${sign}$${Math.round(v).toLocaleString('en-US')}`;
}

/** 单价显示（保留小数，不四舍五入到整美元；用于发行定价/建议价/成本） */
export function fmtPrice(n: number): string {
  if (!Number.isFinite(n)) return '$0';
  const v = Math.round(Math.abs(n) * 100) / 100;
  return `${n < 0 ? '-' : ''}$${v.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

export function fmtNum(n: number): string {
  if (!Number.isFinite(n)) return '0';
  const v = Math.abs(n);
  if (v >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
  if (v >= 1e8) return `${(n / 1e6).toFixed(0)}M`;
  if (v >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
  if (v >= 1e4) return `${(n / 1e3).toFixed(1)}K`;
  return Math.round(n).toLocaleString('en-US');
}


export function fmtFans(n: number): string {
  if (!Number.isFinite(n)) return '0';
  if (n >= 1e8) return `${(n / 1e8).toFixed(2)}亿`;
  if (n >= 1e4) return `${(n / 1e4).toFixed(n >= 1e6 ? 0 : 1)}万`;
  return Math.round(n).toLocaleString('en-US');
}

export function fmtStreams(n: number): string {
  if (!Number.isFinite(n)) return '0';
  if (n >= 1e8) return `${(n / 1e8).toFixed(2)} 亿次`;
  if (n >= 1e4) return `${(n / 1e4).toFixed(1)} 万次`;
  return `${Math.round(n).toLocaleString('en-US')} 次`;
}

export function fmtDate(year: number, week: number): string {
  return `${year} 年 · 第 ${week} 周`;
}

export function pct(v: number, digits = 0): string {
  return `${(v * 100).toFixed(digits)}%`;
}

/* ------------------------------- 头像 ------------------------------- */

export function Avatar({ look, size = 40, className = '', title }: { look?: AvatarLook; size?: number; className?: string; title?: string }) {
  const l = look ?? randomFallbackLook;
  return (
    <span className={`avatar ${className}`} style={{ width: size, height: size }} title={title}>
      <svg viewBox="0 0 120 120" width={size} height={size} dangerouslySetInnerHTML={{ __html: avatarSvgInner(l) }} />
    </span>
  );
}
const randomFallbackLook = randomLook(makeRng(7));

/* ------------------------------- 封面 ------------------------------- */

function coverPattern(pattern: number, shape: number, fg: string, accent: string, bg: string): string {
  switch (pattern % 12) {
    case 0: // 大唱片
      return `<circle cx="${70 + shape * 8}%" cy="${36 + shape * 6}%" r="46%" fill="${accent}" opacity=".9"/><circle cx="${70 + shape * 8}%" cy="${36 + shape * 6}%" r="34%" fill="none" stroke="${fg}" stroke-width="1.4" opacity=".5"/><circle cx="${70 + shape * 8}%" cy="${36 + shape * 6}%" r="24%" fill="none" stroke="${fg}" stroke-width="1.2" opacity=".45"/><circle cx="${70 + shape * 8}%" cy="${36 + shape * 6}%" r="11%" fill="${fg}" opacity=".9"/><circle cx="${70 + shape * 8}%" cy="${36 + shape * 6}%" r="3%" fill="${bg}"/>`;
    case 1: // 落日条纹
      return `<circle cx="50%" cy="42%" r="30%" fill="${accent}"/>${[0, 1, 2, 3, 4].map((i) => `<rect x="0" y="${50 + i * 7}%" width="100%" height="${3 + i * 0.8}%" fill="${bg}"/>`).join('')}<rect x="0" y="78%" width="100%" height="22%" fill="${accent}" opacity=".35"/>`;
    case 2: // 斜条纹
      return `${Array.from({ length: 14 }).map((_, i) => `<polygon points="${i * 14 - 40},0 ${i * 14 - 26},0 ${i * 14 - 62},110 ${i * 14 - 76},110" fill="${i % 2 ? accent : fg}" opacity="${i % 2 ? 0.75 : 0.22}"/>`).join('')}`;
    case 3: // 网格
      return `${Array.from({ length: 9 }).map((_, i) => `<line x1="0" y1="${i * 15}%" x2="100%" y2="${i * 15}%" stroke="${fg}" stroke-width="1" opacity=".35"/>`).join('')}${Array.from({ length: 9 }).map((_, i) => `<line x1="${i * 14}%" y1="0" x2="${i * 14}%" y2="100%" stroke="${fg}" stroke-width="1" opacity=".35"/>`).join('')}<circle cx="74%" cy="28%" r="16%" fill="${accent}"/>`;
    case 4: // 唱片波点
      return `${Array.from({ length: 7 }).map((_, r) => Array.from({ length: 7 }).map((_, c) => `<circle cx="${8 + c * 14}%" cy="${8 + r * 14}%" r="${r < 3 ? 2.4 : 1.4}%" fill="${accent}" opacity="${(r + c) % 2 ? 0.85 : 0.5}"/>`).join('')).join('')}`;
    case 5: // 声波
      return `${Array.from({ length: 22 }).map((_, i) => `<rect x="${i * 4.8}%" y="${30 + Math.sin(i * 0.9 + shape) * 16}%" width="2.8%" height="${30 + Math.cos(i * 0.7 + shape * 2) * 22}%" rx="1" fill="${i % 3 === 0 ? accent : fg}" opacity=".82"/>`).join('')}`;
    case 6: // 几何分割
      return `<polygon points="0,0 62,0 38,100 0,100" fill="${accent}"/><circle cx="72%" cy="38%" r="20%" fill="${fg}" opacity=".88"/><circle cx="72%" cy="38%" r="12%" fill="${bg}"/><rect x="56%" y="66%" width="38%" height="6%" fill="${fg}" opacity=".6"/>`;
    case 7: // 磁带
      return `<rect x="14%" y="26%" width="72%" height="46%" rx="6" fill="${fg}" opacity=".9"/><rect x="19%" y="32%" width="62%" height="22%" rx="3" fill="${bg}"/><circle cx="34%" cy="43%" r="7%" fill="${accent}"/><circle cx="66%" cy="43%" r="7%" fill="${accent}"/><rect x="30%" y="60%" width="40%" height="5%" rx="2" fill="${accent}"/>`;
    case 8: // 同心圆
      return `${[46, 36, 26, 16].map((r, i) => `<circle cx="${34 + shape * 8}%" cy="${40 + shape * 4}%" r="${r}%" fill="none" stroke="${i % 2 ? accent : fg}" stroke-width="${i % 2 ? 5 : 2}" opacity=".7"/>`).join('')}<circle cx="${34 + shape * 8}%" cy="${40 + shape * 4}%" r="6%" fill="${accent}"/>`;
    case 9: // 菱形
      return `${Array.from({ length: 7 }).map((_, i) => { const cx = 14 + i * 12; const cy = i % 2 ? 30 : 44; return `<polygon points="${cx},${cy - 13} ${cx + 9},${cy} ${cx},${cy + 13} ${cx - 9},${cy}" fill="${i % 2 ? accent : fg}" opacity=".7"/>`; }).join('')}`;
    case 10: // 巨字
      return `<text x="50%" y="56%" text-anchor="middle" font-family="Georgia,serif" font-weight="800" font-size="70" fill="${accent}" opacity=".85">${['★', '♪', '♫', '✦'][shape % 4]}</text>`;
    default: // 极简色块
      return `<rect x="0" y="0" width="100%" height="22%" fill="${accent}"/><rect x="72%" y="0" width="28%" height="100%" fill="${fg}" opacity=".18"/><circle cx="26%" cy="62%" r="12%" fill="${fg}" opacity=".9"/>`;
  }
}

export function CoverArt({ cover, title, artist, size = 56 }: { cover?: CoverArt; title: string; artist?: string; size?: number }) {
  const c: CoverArt = cover ?? randomCover(makeRng(3));
  const p = COVER_PALETTES[c.palette % COVER_PALETTES.length];
  const fontSize = Math.max(9, Math.round(size * 0.125));
  return (
    <div className={`cover f${c.font % 4}`} style={{ width: size, height: size, background: `linear-gradient(145deg, ${p.bg}, ${p.bg})` }}>
      {c.customImage ? (
        <img className="cov-art" src={c.customImage} alt="" style={{ objectFit: 'cover' }} />
      ) : (
        <svg className="cov-art" viewBox="0 0 100 100" preserveAspectRatio="none" dangerouslySetInnerHTML={{ __html: coverPattern(c.pattern, c.shape, p.fg, p.accent, p.bg) }} />
      )}
      <div className="cov-txt" style={{ color: p.fg, textShadow: '0 1px 2px rgba(0,0,0,.35)' }}>
        <div className="cov-title" style={{ fontSize }}>{title}</div>
        {artist && size >= 70 && <div className="cov-artist" style={{ fontSize: Math.max(8, fontSize * 0.68) }}>{artist}</div>}
      </div>
    </div>
  );
}

/* ------------------------------- 基础小组件 ------------------------------- */

export function Bar({ value, max = 100, color, title, thin }: { value: number; max?: number; color?: string; title?: string; thin?: boolean }) {
  const w = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div className={`bar ${thin ? 'thin' : ''}`} title={title}>
      <i style={{ width: `${w}%`, background: color }} />
    </div>
  );
}

export function BarRow({ label, value, max = 100, color, text }: { label: string; value: number; max?: number; color?: string; text?: string }) {
  return (
    <div className="bar-row">
      <span className="lbl">{label}</span>
      <Bar value={value} max={max} color={color} />
      <span className="val">{text ?? Math.round(value)}</span>
    </div>
  );
}

export function Stars({ n, max = 5, size = 12 }: { n: number; max?: number; size?: number }) {
  const v = Math.max(0, Math.min(max, Math.round(n)));
  return <span style={{ color: '#c9932c', fontSize: size, letterSpacing: 1 }} title={`${n.toFixed(1)} / ${max}`}>{'★'.repeat(v)}<span style={{ opacity: .28 }}>{'★'.repeat(max - v)}</span></span>;
}

export function StatusBadge({ artist, small }: { artist: Artist; small?: boolean }) {
  const def = statusOf(artist);
  return (
    <span className="status-badge" style={{ background: def.bg, color: def.color, fontSize: small ? 10.5 : 11.5 }} title={def.desc}>
      {def.icon} {def.label}
    </span>
  );
}

export function Sparkline({ values, width = 76, height = 22, color = '#b5442c', invert, strokeWidth = 1.6 }: { values: number[]; width?: number; height?: number; color?: string; invert?: boolean; strokeWidth?: number }) {
  if (!values || values.length === 0) return <span className="muted tiny">—</span>;
  if (values.length === 1) return <svg width={width} height={height} className="spark"><circle cx={width / 2} cy={height / 2} r={2.2} fill={color} /></svg>;
  const vs = values.slice(-24);
  const min = Math.min(...vs);
  const max = Math.max(...vs);
  const span = max - min || 1;
  const pts = vs.map((v, i) => {
    const x = (i / (vs.length - 1)) * (width - 4) + 2;
    const norm = (v - min) / span;
    const y = invert ? norm * (height - 4) + 2 : (1 - norm) * (height - 4) + 2;
    return [x, y] as const;
  });
  const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  return (
    <svg width={width} height={height} className="spark" style={{ overflow: 'visible' }}>
      <path d={d} fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r={2.2} fill={color} />
    </svg>
  );
}

export function TrendArrow({ lastPos, pos }: { lastPos: number | null | undefined; pos: number }) {
  if (lastPos == null) return <span className="mv new">NEW</span>;
  if (pos < lastPos) return <span className="mv up">▲{lastPos - pos}</span>;
  if (pos > lastPos) return <span className="mv down">▼{pos - lastPos}</span>;
  return <span className="mv same">━</span>;
}

export function Modal({ title, sub, onClose, children, footer, size = '', icon }: { title: React.ReactNode; sub?: React.ReactNode; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode; size?: '' | 'wide' | 'xwide' | 'narrow'; icon?: string }) {
  /* r57：所有弹窗统一用 Portal 挂到 document.body —— 独立页面窗口（.sw-window / .sw-page）与卡片里的 transform /
     动画会改变 position:fixed 的包含块，弹窗若内联渲染就会被困在窗口/卡片里：窄屏全屏弹窗会被裁掉半截（底部按钮看不见），
     桌面端也会被限在窗口内。Portal 后所有弹窗都以整个视口为定位基准（移动端 100dvh 全屏、桌面居中）。 */
  const node = (
    <div className="modal-mask" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`modal ${size}`}>
        <div className="modal-head">
          {icon && <span style={{ fontSize: 22 }}>{icon}</span>}
          <div>
            <h3>{title}</h3>
            {sub && <div className="sub">{sub}</div>}
          </div>
          <button className="modal-close" onClick={onClose} title="关闭">✕</button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
  if (typeof document === 'undefined' || !document.body) return node;
  return createPortal(node, document.body);
}

export function Tabs({ tabs, value, onChange }: { tabs: { id: string; label: React.ReactNode }[]; value: string; onChange: (id: string) => void }) {
  return (
    <div className="tabs">
      {tabs.map((t) => (
        <button key={t.id} className={`tab ${value === t.id ? 'active' : ''}`} onClick={() => onChange(t.id)}>{t.label}</button>
      ))}
    </div>
  );
}

export function Seg<T extends string | number>({ options, value, onChange, disabled }: { options: { value: T; label: string; disabled?: boolean; title?: string }[]; value: T; onChange: (v: T) => void; disabled?: boolean }) {
  return (
    <div className="seg">
      {options.map((o) => (
        <button key={String(o.value)} disabled={disabled || o.disabled} title={o.title} className={o.value === value ? 'on' : ''} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}

export function NewsList({ items, limit = 20 }: { items: NewsItem[]; limit?: number }) {
  const s = useStore((st) => st.state);
  return (
    <>
      {items.slice(0, limit).map((n) => (
        <div key={n.id} className={`news-item tone-${n.tone}`}>
          <span style={{ fontSize: 15 }}>{n.icon ?? '📰'}</span>
          <div className="grow">
            <div className="nt">{n.title}</div>
            {n.text && <div className="nd">{n.text}</div>}
          </div>
          <span className="nw">{n.year}·W{n.week}</span>
        </div>
      ))}
      {items.length === 0 && <div className="empty">这里还没有消息。</div>}
      {void s}
    </>
  );
}

export function KPI({ k, v, s, tone }: { k: string; v: React.ReactNode; s?: React.ReactNode; tone?: 'good' | 'bad' }) {
  return (
    <div className="kpi">
      <div className="k">{k}</div>
      <div className={`v ${tone ?? ''}`}>{v}</div>
      {s && <div className="s">{s}</div>}
    </div>
  );
}

/* ------------------------------- 封面设计器 ------------------------------- */

export function CoverDesigner({ cover, onChange, title, artist, genre, year }: { cover: CoverArt; onChange: (c: CoverArt) => void; title: string; artist?: string; genre?: GenreId; year?: number }) {
  const rng = useRef(makeRng(Date.now() % 99991)).current;
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const set = (patch: Partial<CoverArt>) => onChange({ ...cover, ...patch });

  const applyImageFile = async (file: File) => {
    if (!fileIsImage(file)) { setHint('不是图片文件'); return; }
    setHint('正在处理图片……');
    const r = await fileToCoverDataUrl(file);
    if (r.ok && r.dataUrl) { set({ customImage: r.dataUrl }); setHint('🖼️ 图片已应用为封面（自动居中裁切并压缩）'); }
    else setHint(r.error ?? '图片读取失败');
  };
  const applyBlob = async (blob: Blob) => {
    setHint('正在处理图片……');
    const r = await blobToCoverDataUrl(blob);
    if (r.ok && r.dataUrl) { set({ customImage: r.dataUrl }); setHint('📋 已把剪贴板图片粘贴为封面'); }
    else setHint(r.error ?? '剪贴板图片读取失败');
  };

  // 粘贴监听：封面设计器打开时，Ctrl+V / ⌘V 直接粘贴截图或复制的图片
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const it of Array.from(items)) {
        if (it.type.startsWith('image/')) {
          const f = it.getAsFile();
          if (f) { e.preventDefault(); void applyImageFile(f); return; }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  });

  const pasteFromClipboard = async () => {
    try {
      const cb = (navigator as any).clipboard;
      if (cb?.read) {
        const items = await cb.read();
        for (const it of items) {
          const type = it.types.find((t: string) => t.startsWith('image/'));
          if (type) { const blob = await it.getType(type); await applyBlob(blob); return; }
        }
      }
      setHint('剪贴板里没有图片：可先截图/复制图片，再点这里或直接按 Ctrl+V / ⌘V，也可以把图片拖到封面预览区 / 点「导入本地图片」。');
    } catch {
      setHint('浏览器未授权直接读取剪贴板：请直接按 Ctrl+V / ⌘V 粘贴，或把图片拖进封面预览区，或点「导入本地图片」。');
    }
  };

  const autoAdapt = () => {
    const s = smartCoverFor(title || '未命名作品', artist, { genre, year });
    onChange({ ...cover, palette: s.palette, pattern: s.pattern, font: s.font, shape: s.shape, customImage: undefined });
    setHint(`✨ 已按《${title || '未命名作品'}》${artist ? ` · ${artist}` : ''} 智能适配：${s.theme} · ${COVER_PALETTES[s.palette].name}${s.reason ? `（${s.reason}）` : ''}`);
  };

  const genAi = async () => {
    if (busy) return;
    setBusy(true);
    setHint('🌐 正在联网生成封面图（AI 绘图，约 5–25 秒，请稍候）……');
    const genreName = genre ? (GENRE_MAP[genre]?.name ?? String(genre)) : '流行';
    const r = await generateAiCover(title || '未命名作品', artist || '', genreName, year ?? new Date().getFullYear());
    setBusy(false);
    if (r.ok && r.dataUrl) {
      set({ customImage: r.dataUrl });
      setHint('🌐 联网 AI 封面已生成并应用（自动居中裁切压缩）。可再点一次换一张，或点「智能适配」换回图案封面。');
    } else {
      const s = smartCoverFor(title || '未命名作品', artist, { genre, year });
      onChange({ ...cover, palette: s.palette, pattern: s.pattern, font: s.font, shape: s.shape, customImage: undefined });
      setHint(`联网生成失败（${r.error ?? '网络不可用'}），已自动用「${s.theme}」本地智能适配兜底；也可以导入本地图片或粘贴/拖拽图片。`);
    }
  };

  return (
    <div className="row top wrap" style={{ gap: 16 }}>
      <div className="col" style={{ alignItems: 'center', gap: 8, maxWidth: 220 }}>
        <div
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => { e.preventDefault(); setDragOver(false); const f = e.dataTransfer.files?.[0]; if (f) void applyImageFile(f); }}
          style={{ padding: 6, borderRadius: 16, outline: dragOver ? '2px dashed var(--accent)' : 'none', background: dragOver ? 'rgba(181,68,44,.08)' : 'transparent', transition: 'all .12s' }}
          title="把本地图片拖到这里即可设为封面"
        >
          <CoverArt cover={cover} title={title || '未命名作品'} artist={artist} size={150} />
        </div>
        <div className="row wrap" style={{ gap: 5, justifyContent: 'center' }}>
          <button className="btn tiny primary" onClick={autoAdapt} title="根据作品名、艺人名、流派与年代自动挑选配色 / 图案 / 字体 / 版式">✨ 智能适配</button>
          <button className="btn tiny" disabled={busy} onClick={() => void genAi()} title="联网用 AI 根据作品名与艺人名生成封面图（需联网）">{busy ? '⏳ 生成中…' : '🌐 联网生成封面'}</button>
          <button className="btn tiny" onClick={() => onChange({ ...randomCover(rng), customImage: cover.customImage })}>🎲 随机</button>
          <button className="btn tiny" onClick={() => fileRef.current?.click()}>🖼️ 导入本地图片</button>
          <button className="btn tiny" onClick={() => void pasteFromClipboard()} title="读取剪贴板里的图片，或直接按 Ctrl+V / ⌘V 粘贴">📋 粘贴图片</button>
          {cover.customImage && <button className="btn tiny" onClick={() => { set({ customImage: undefined }); setHint('已切回图案封面'); }}>↩️ 恢复图案</button>}
        </div>
        <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={(e) => { const f = e.target.files?.[0]; if (f) void applyImageFile(f); e.target.value = ''; }} />
        {hint && <div className="tiny" style={{ textAlign: 'center', color: 'var(--ink-2)', background: 'var(--card-2)', borderRadius: 8, padding: '4px 8px', lineHeight: 1.5 }}>{hint}</div>}
        <div className="tiny muted" style={{ textAlign: 'center', lineHeight: 1.5 }}>支持 16 配色 · 12 图案 · 4 字体 · 4 装饰；也可 <b>联网生成 AI 封面</b> / <b>导入本地图片</b> / <b>复制图片后 Ctrl+V（⌘V）粘贴</b> / <b>拖拽图片到预览图</b>，都会自动裁切压缩成封面。</div>
      </div>
      <div className="grow" style={{ minWidth: 240 }}>
        <div className="section-label" style={{ marginTop: 0 }}>配色</div>
        <div className="row wrap" style={{ gap: 6 }}>
          {COVER_PALETTES.map((p, i) => (
            <span key={i} className={`swatch ${cover.palette === i ? 'sel' : ''}`} title={p.name} style={{ background: `linear-gradient(135deg, ${p.bg} 55%, ${p.accent} 55%)` }} onClick={() => set({ palette: i })} />
          ))}
        </div>
        <div className="section-label">图案</div>
        <div className="row wrap" style={{ gap: 6 }}>
          {Array.from({ length: 12 }).map((_, i) => {
            const p = COVER_PALETTES[cover.palette % COVER_PALETTES.length];
            return (
              <span key={i} className={`swatch ${cover.pattern === i ? 'sel' : ''}`} style={{ background: p.bg, position: 'relative', overflow: 'hidden' }} onClick={() => set({ pattern: i })} title={`图案 ${i + 1}`}>
                <svg viewBox="0 0 100 100" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} dangerouslySetInnerHTML={{ __html: coverPattern(i, cover.shape, p.fg, p.accent, p.bg) }} />
              </span>
            );
          })}
        </div>
        <div className="row wrap" style={{ gap: 18 }}>
          <div>
            <div className="section-label">字体排版</div>
            <Seg options={[{ value: 0, label: '衬线' }, { value: 1, label: '粗黑' }, { value: 2, label: '斜体' }, { value: 3, label: '等宽' }]} value={cover.font} onChange={(v) => set({ font: v })} />
          </div>
          <div>
            <div className="section-label">装饰变体</div>
            <Seg options={[{ value: 0, label: 'A' }, { value: 1, label: 'B' }, { value: 2, label: 'C' }, { value: 3, label: 'D' }]} value={cover.shape} onChange={(v) => set({ shape: v })} />
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------- 形象编辑器 ------------------------------- */

type LookKey = keyof AvatarLook;
type LookColor = { name: string; color?: string; main?: string; from?: string; to?: string };
const LOOK_TABS: { key: LookKey; label: string; options?: string[]; colors?: LookColor[]; max: number }[] = [
  { key: 'skin', label: '肤色', colors: SKINS, max: SKINS.length - 1 },
  { key: 'face', label: '脸型', options: FACES, max: FACES.length - 1 },
  { key: 'hair', label: '发型', options: HAIR_STYLES, max: HAIR_STYLES.length - 1 },
  { key: 'hairColor', label: '发色', colors: HAIR_COLORS, max: HAIR_COLORS.length - 1 },
  { key: 'eyes', label: '眼睛', options: ['自然', '温柔', '锐利', '笑眼', '魅惑'], max: 4 },
  { key: 'mouth', label: '嘴型', options: MOUTHS, max: MOUTHS.length - 1 },
  { key: 'facialHair', label: '胡须', options: FACIAL_HAIRS, max: FACIAL_HAIRS.length - 1 },
  { key: 'glasses', label: '眼镜', options: GLASSES, max: GLASSES.length - 1 },
  { key: 'hat', label: '帽子', options: HATS, max: HATS.length - 1 },
  { key: 'outfit', label: '服装', options: OUTFITS, max: OUTFITS.length - 1 },
  { key: 'outfitColor', label: '配色', colors: OUTFIT_COLORS, max: OUTFIT_COLORS.length - 1 },
  { key: 'accessory', label: '配饰', options: ACCESSORIES, max: ACCESSORIES.length - 1 },
  { key: 'bg', label: '背景', colors: BGS, max: BGS.length - 1 },
];

export function AvatarEditor({ look, onChange, size = 170 }: { look: AvatarLook; onChange: (l: AvatarLook) => void; size?: number }) {
  const [tab, setTab] = useState<LookKey>('hair');
  const cur = LOOK_TABS.find((t) => t.key === tab) ?? LOOK_TABS[0];
  const rng = useRef(makeRng(Date.now() % 99991 + 3)).current;
  return (
    <div className="editor-grid">
      <div className="editor-preview">
        <Avatar look={look} size={size} className="avatar-big" />
        <button className="btn small" onClick={() => onChange(randomLook(rng))}>🎲 随机造型</button>
        <div className="tiny muted center">调整右侧各项，实时预览<br />（立绘为扁平矢量风，非像素）</div>
      </div>
      <div>
        <div className="tabs" style={{ marginBottom: 8 }}>
          {LOOK_TABS.map((t) => (
            <button key={t.key} className={`tab ${tab === t.key ? 'active' : ''}`} style={{ padding: '4px 9px', fontSize: 12 }} onClick={() => setTab(t.key)}>{t.label}</button>
          ))}
        </div>
        {cur.colors ? (
          <div className="row wrap" style={{ gap: 8 }}>
            {cur.colors.map((c, i) => (
              <span key={i} className={`swatch ${look[cur.key] === i ? 'sel' : ''}`} title={c.name} style={{ background: c.color ?? c.main ?? `linear-gradient(135deg, ${c.from ?? '#eee'} 50%, ${c.to ?? c.from ?? '#ccc'} 50%)` }} onClick={() => onChange({ ...look, [cur.key]: i })} />
            ))}
          </div>
        ) : (
          <div className="opt-row">
            {(cur.options ?? []).map((name, i) => (
              <button key={i} className={`opt-btn ${look[cur.key] === i ? 'sel' : ''}`} onClick={() => onChange({ ...look, [cur.key]: i })}>{name}</button>
            ))}
          </div>
        )}
        <div className="tiny muted" style={{ marginTop: 10 }}>提示：发型、帽子、眼镜、胡须、服装与配饰可以自由组合；每个乐队成员都能单独换造型。</div>
      </div>
    </div>
  );
}
