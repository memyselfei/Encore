/* 原创配乐与音效管理器（r33）
 * - 34 曲风 × 2 首原创 WAV 配乐（68 首，约 2.8 小时）+ 40 个原创音效（public/audio）
 * - 按场景（主菜单 / 当前年代 / 正在看的作品或企划曲风）自动切换曲风歌单，也可在音乐播放器里自选
 * - BGM/SFX 音量与静音状态持久化到 localStorage；首次用户手势后解锁播放（适配浏览器/WebView 自动播放策略） */
import { create } from 'zustand';
import { BGM_TRACKS, type BgmTrack } from './audioManifest';

export type { BgmTrack };
export { BGM_TRACKS };
export const TRACK_BY_ID: Record<string, BgmTrack> = Object.fromEntries(BGM_TRACKS.map((t) => [t.id, t]));

export const GENRES_WITH_TRACKS: { id: string; name: string; tracks: BgmTrack[] }[] = (() => {
  const list: { id: string; name: string; tracks: BgmTrack[] }[] = [];
  for (const t of BGM_TRACKS) {
    let g = list.find((x) => x.id === t.genre);
    if (!g) { g = { id: t.genre, name: t.genreName, tracks: [] }; list.push(g); }
    g.tracks.push(t);
  }
  return list;
})();

/** 当前年代默认播放的曲风（进入游戏 / 总览时） */
export function eraBgmGenre(year: number): string {
  if (year < 1960) return 'swing';
  if (year < 1970) return 'soul';
  if (year < 1980) return 'disco';
  if (year < 1990) return 'synthpop';
  if (year < 2000) return 'hiphop';
  if (year < 2010) return 'pop';
  if (year < 2020) return 'edm';
  return 'kpop';
}

interface AudioState {
  bgmVol: number; sfxVol: number; muted: boolean; unlocked: boolean; playing: boolean;
  genre: string; trackId: string; currentTime: number; duration: number; audioMissing: boolean;
  setGenre: (genre: string, opts?: { keepTrack?: boolean }) => void;
  playTrack: (id: string) => void;
  toggle: () => void;
  next: () => void;
  prev: () => void;
  seek: (sec: number) => void;
  setBgmVol: (v: number) => void;
  setSfxVol: (v: number) => void;
  toggleMute: () => void;
  unlock: () => void;
  _sync: (p: Partial<AudioState>) => void;
}

const LS_KEY = 'encore-audio-v1';

function loadPersisted(): { bgmVol: number; sfxVol: number; muted: boolean; genre: string; trackId: string } {
  const def = { bgmVol: 0.45, sfxVol: 0.55, muted: false, genre: 'pop', trackId: 'pop-1' };
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return def;
    const p = JSON.parse(raw);
    const tk = TRACK_BY_ID[p?.trackId];
    return {
      bgmVol: typeof p?.bgmVol === 'number' ? Math.max(0, Math.min(1, p.bgmVol)) : def.bgmVol,
      sfxVol: typeof p?.sfxVol === 'number' ? Math.max(0, Math.min(1, p.sfxVol)) : def.sfxVol,
      muted: !!p?.muted,
      genre: tk ? tk.genre : (typeof p?.genre === 'string' && GENRES_WITH_TRACKS.some((g) => g.id === p.genre) ? p.genre : def.genre),
      trackId: tk ? tk.id : def.trackId,
    };
  } catch { return def; }
}

const persisted = loadPersisted();
let bgmEl: HTMLAudioElement | null = null;
let wantsPlay = false;
let pendingPlay = false;
let errorStreak = 0;
let currentSrcFile = '';
let lastSfxAt: Record<string, number> = {};

function clamp01(v: number): number { return Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0)); }

function persist(): void {
  try {
    const st = useAudio.getState();
    localStorage.setItem(LS_KEY, JSON.stringify({ bgmVol: st.bgmVol, sfxVol: st.sfxVol, muted: st.muted, genre: st.genre, trackId: st.trackId }));
  } catch { /* ignore */ }
}

function ensureEl(): HTMLAudioElement | null {
  if (typeof Audio === 'undefined') return null;
  if (bgmEl) return bgmEl;
  const el = new Audio();
  el.preload = 'auto';
  el.muted = useAudio.getState().muted;
  el.volume = clamp01(useAudio.getState().bgmVol) * (useAudio.getState().muted ? 0 : 1);
  el.addEventListener('playing', () => { errorStreak = 0; pendingPlay = false; useAudio.getState()._sync({ playing: true, audioMissing: false }); });
  el.addEventListener('pause', () => { useAudio.getState()._sync({ playing: false }); });
  el.addEventListener('ended', () => { if (wantsPlay) useAudio.getState().next(); });
  el.addEventListener('loadedmetadata', () => { useAudio.getState()._sync({ duration: Number.isFinite(el.duration) ? el.duration : 0 }); });
  el.addEventListener('timeupdate', () => { useAudio.getState()._sync({ currentTime: el.currentTime || 0 }); });
  el.addEventListener('error', () => {
    // 资源缺失（例如未打包重型 WAV 的云端 IPA 构建）时自动尝试同曲风下一首；连续失败则停止播放并提示
    errorStreak += 1;
    const st = useAudio.getState();
    if (errorStreak <= 2) {
      const list = BGM_TRACKS.filter((t) => t.genre === st.genre);
      const idx = list.findIndex((t) => t.id === st.trackId);
      const tr = list.length > 1 ? list[(idx + 1) % list.length] : TRACK_BY_ID[st.trackId];
      currentSrcFile = '';
      if (tr) {
        if (list.length > 1) st._sync({ trackId: tr.id, currentTime: 0, duration: tr.duration });
        tryLoadTrack(tr, wantsPlay && st.unlocked);
      }
    } else {
      errorStreak = 0;
      currentSrcFile = '';
      pendingPlay = false;
      st._sync({ playing: false, audioMissing: true, currentTime: 0, duration: 0 });
    }
  });
  bgmEl = el;
  return el;
}

function tryPlayEl(): void {
  const el = ensureEl(); if (!el) return;
  pendingPlay = true;
  try {
    const p = el.play();
    if (p && typeof (p as Promise<void>).catch === 'function') {
      (p as Promise<void>).catch(() => { pendingPlay = false; });
    }
  } catch { pendingPlay = false; }
}

function tryLoadTrack(track: BgmTrack, autoplay: boolean): void {
  const el = ensureEl(); if (!el) return;
  const st = useAudio.getState();
  const file = track.file;
  if (currentSrcFile !== file) {
    currentSrcFile = file;
    el.src = `./${file}`;
    try { el.load(); } catch { /* ignore */ }
    useAudio.getState()._sync({ currentTime: 0, duration: track.duration, audioMissing: false });
  }
  el.muted = st.muted;
  el.volume = clamp01(st.bgmVol);
  if (autoplay && st.unlocked) tryPlayEl();
}

export const useAudio = create<AudioState>((set, get) => ({
  bgmVol: persisted.bgmVol, sfxVol: persisted.sfxVol, muted: persisted.muted, unlocked: false, playing: false,
  genre: persisted.genre, trackId: persisted.trackId, currentTime: 0, duration: 0, audioMissing: false,
  _sync: (p) => set(p),
  setGenre: (genre, opts) => {
    const list = BGM_TRACKS.filter((t) => t.genre === genre);
    if (list.length === 0) return;
    const cur = get();
    const curTrack = TRACK_BY_ID[cur.trackId];
    if (curTrack && curTrack.genre === genre && cur.genre === genre) {
      // 已在同一曲风：确保已加载并在解锁后尝试播放
      wantsPlay = true;
      tryLoadTrack(curTrack, true);
      return;
    }
    const pick = (!opts?.keepTrack && curTrack && curTrack.genre === genre) ? curTrack : list[0];
    wantsPlay = true;
    errorStreak = 0;
    set({ genre, trackId: pick.id });
    tryLoadTrack(pick, true);
    persist();
  },
  playTrack: (id) => {
    const track = TRACK_BY_ID[id]; if (!track) return;
    wantsPlay = true; errorStreak = 0;
    set({ genre: track.genre, trackId: track.id, currentTime: 0, duration: track.duration, audioMissing: false });
    tryLoadTrack(track, true);
    persist();
  },
  toggle: () => {
    const el = ensureEl(); if (!el) return;
    const st = get();
    if (st.playing) {
      wantsPlay = false; pendingPlay = false;
      try { el.pause(); } catch { /* ignore */ }
      set({ playing: false });
    } else {
      wantsPlay = true; errorStreak = 0;
      const track = TRACK_BY_ID[st.trackId] ?? BGM_TRACKS[0];
      if (!currentSrcFile) tryLoadTrack(track, st.unlocked); else if (st.unlocked) tryPlayEl(); else if (pendingPlay) tryPlayEl();
    }
  },
  next: () => {
    const st = get();
    const list = BGM_TRACKS.filter((t) => t.genre === st.genre);
    if (!list.length) return;
    const idx = list.findIndex((t) => t.id === st.trackId);
    const track = list[(idx + 1) % list.length];
    wantsPlay = true;
    set({ trackId: track.id, currentTime: 0, duration: track.duration, audioMissing: false });
    tryLoadTrack(track, true);
    persist();
  },
  prev: () => {
    const st = get();
    const list = BGM_TRACKS.filter((t) => t.genre === st.genre);
    if (!list.length) return;
    const idx = list.findIndex((t) => t.id === st.trackId);
    const track = list[(idx - 1 + list.length) % list.length];
    wantsPlay = true;
    set({ trackId: track.id, currentTime: 0, duration: track.duration, audioMissing: false });
    tryLoadTrack(track, true);
    persist();
  },
  seek: (sec) => {
    const el = ensureEl(); if (!el) return;
    const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : get().duration;
    const t = Math.max(0, Math.min(dur || 0, sec));
    try { el.currentTime = t; set({ currentTime: t }); } catch { /* ignore */ }
  },
  setBgmVol: (v) => {
    const vol = clamp01(v);
    const el = ensureEl(); if (el) el.volume = vol;
    set({ bgmVol: vol }); persist();
  },
  setSfxVol: (v) => { set({ sfxVol: clamp01(v) }); persist(); },
  toggleMute: () => {
    const muted = !get().muted;
    const el = ensureEl(); if (el) el.muted = muted;
    set({ muted }); persist();
  },
  unlock: () => {
    const st = get();
    if (!st.unlocked) set({ unlocked: true });
    const track = TRACK_BY_ID[st.trackId] ?? BGM_TRACKS[0];
    const el = ensureEl();
    if (!el) return;
    if (!currentSrcFile) tryLoadTrack(track, false);
    if (wantsPlay && el.paused) tryPlayEl();
  },
}));

/** 首次用户手势解锁 BGM 自动播放（浏览器 / WKWebView 策略要求） */
export function primeAudioUnlock(): void {
  if (typeof window === 'undefined') return;
  const handler = () => { useAudio.getState().unlock(); };
  const events: (keyof WindowEventMap)[] = ['pointerdown', 'touchstart', 'keydown'];
  events.forEach((ev) => window.addEventListener(ev, handler, { passive: true }));
  // 页面初始尝试（若环境允许自动播放则立即播放）
  const st = useAudio.getState();
  wantsPlay = true;
  const track = TRACK_BY_ID[st.trackId] ?? BGM_TRACKS[0];
  tryLoadTrack(track, false);
  void handler;
}

/** 播放一次性音效（UI 点击 / 确认 / 登顶号角 / 人群欢呼等），节流重复触发 */
export function playSfx(name: string): void {
  if (typeof Audio === 'undefined') return;
  const st = useAudio.getState();
  if (st.muted || st.sfxVol <= 0.005) return;
  const now = Date.now();
  if (now - (lastSfxAt[name] ?? 0) < 45) return;
  lastSfxAt[name] = now;
  try {
    const a = new Audio(`./audio/sfx/${name}.wav`);
    a.volume = Math.min(1, clamp01(st.sfxVol) * 0.95);
    a.preload = 'auto';
    const p = a.play();
    if (p && typeof (p as Promise<void>).catch === 'function') (p as Promise<void>).catch(() => { /* ignore */ });
  } catch { /* ignore */ }
}

export const SFX_NAMES: { id: string; label: string }[] = [
  { id: 'click', label: '界面点击' }, { id: 'hover', label: '悬停' }, { id: 'pop', label: '弹出' }, { id: 'confirm', label: '确认' }, { id: 'cancel', label: '取消' },
  { id: 'error', label: '错误' }, { id: 'bell', label: '铃声' }, { id: 'chime', label: '风铃' }, { id: 'notify', label: '通知' }, { id: 'coin', label: '金币' },
  { id: 'cash', label: '收银' }, { id: 'whoosh', label: '呼啸' }, { id: 'swoosh_short', label: '短划过' }, { id: 'paper', label: '翻纸' }, { id: 'typewriter', label: '打字机' },
  { id: 'camera', label: '相机' }, { id: 'tape_insert', label: '磁带入仓' }, { id: 'disc_spin', label: '光盘转动' }, { id: 'contract_sign', label: '签约' }, { id: 'week_tick', label: '推进周' },
  { id: 'fanfare', label: '胜利号角' }, { id: 'no1_fanfare', label: '冠军登顶' }, { id: 'drumroll', label: '鼓点滚奏' }, { id: 'drum_fill', label: '架子鼓加花' }, { id: 'record_scratch', label: '搓碟' },
  { id: 'boom', label: '重击' }, { id: 'impact', label: '冲击' }, { id: 'unlock', label: '解锁' }, { id: 'levelup', label: '升级' }, { id: 'buzz', label: '蜂鸣' },
  { id: 'boing', label: '弹簧' }, { id: 'tape_stop', label: '磁带停转' }, { id: 'crowd_cheer', label: '全场欢呼' }, { id: 'crowd_ambience', label: '场馆人声' }, { id: 'applause', label: '掌声' },
  { id: 'vinyl_crackle', label: '黑胶底噪' }, { id: 'radio_static', label: '电台静电' }, { id: 'radio_jingle', label: '电台台呼' }, { id: 'news', label: '新闻提示' }, { id: 'heartbeat', label: '心跳' },
];
