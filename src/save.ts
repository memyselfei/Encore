/* 存档读写：Electron 桌面版通过 IPC 写入用户目录 saves/；
 * 网页 / iPad 版使用 IndexedDB（容量大、无 localStorage 5MB 限制，直接存结构化对象免 JSON 序列化），
 * 不支持 IndexedDB 的环境回退 localStorage，并自动迁移旧的 localStorage 存档。 */
import type { GameState } from './game/types';

export interface SaveMeta {
  slot: string;
  label: string;
  companyName: string;
  year: number;
  week: number;
  cash: number;
  artists: number;
  difficulty: string;
  savedAt: number;
  version?: number;
  color?: string; // 公司代表色（旧存档可缺省）
}

export interface SaveFile {
  meta: SaveMeta;
  state: GameState;
}

declare global {
  interface Window {
    encore?: {
      isElectron: boolean;
      saveWrite: (slot: string, data: string | { meta: SaveMeta; state: GameState }, meta?: SaveMeta) => Promise<{ ok: boolean; path?: string; time?: number; error?: string }>;
      saveRead: (slot: string) => Promise<{ ok: boolean; data: string | null; time?: number; error?: string }>;
      saveMeta: () => Promise<Record<string, { time: number; size: number; meta: SaveMeta | null }>>;
      saveDelete: (slot: string) => Promise<{ ok: boolean; error?: string }>;
      exportSave: (defaultName: string, data: string) => Promise<{ ok: boolean; canceled?: boolean; path?: string }>;
      importSave: () => Promise<{ ok: boolean; canceled?: boolean; data?: string }>;
      openSavesFolder: () => Promise<{ ok: boolean }>;
      appInfo: () => Promise<{ version: string; platform: string; isPackaged: boolean; savesDir: string }>;
    };
  }
}

const LS_KEY = (slot: string) => `encore_save_${slot}`;
const SLOT_LABELS: Record<string, string> = { auto: '自动存档', slot1: '存档位 1', slot2: '存档位 2', slot3: '存档位 3' };
export const ALL_SLOTS = ['auto', 'slot1', 'slot2', 'slot3'];

export function isElectron(): boolean {
  return typeof window !== 'undefined' && !!window.encore?.isElectron;
}

/* ------------------------------- IndexedDB 封装（网页 / iPad） ------------------------------- */

const IDB_NAME = 'encore_saves';
const IDB_STORE = 'saves';
const IDB_META = 'metas';
let dbPromise: Promise<IDBDatabase> | null = null;

function idbAvailable(): boolean {
  return typeof indexedDB !== 'undefined';
}

function openIdb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE);
      if (!db.objectStoreNames.contains(IDB_META)) db.createObjectStore(IDB_META);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB 打开失败'));
    req.onblocked = () => reject(new Error('IndexedDB 被其他页面占用'));
  });
}

function getIdb(): Promise<IDBDatabase> {
  if (!dbPromise) dbPromise = openIdb().catch((e) => { dbPromise = null; throw e; });
  return dbPromise;
}

function idbPut(store: string, value: unknown, key: string): Promise<void> {
  return getIdb().then((db) => new Promise<void>((resolve, reject) => {
    const t = db.transaction(store, 'readwrite');
    t.objectStore(store).put(value, key);
    t.oncomplete = () => resolve();
    t.onerror = () => reject(t.error ?? new Error('写入失败'));
    t.onabort = () => reject(t.error ?? new Error('写入被中止'));
  }));
}

function idbGet<T>(store: string, key: string): Promise<T | undefined> {
  return getIdb().then((db) => new Promise<T | undefined>((resolve, reject) => {
    const t = db.transaction(store, 'readonly');
    const r = t.objectStore(store).get(key);
    r.onsuccess = () => resolve(r.result as T | undefined);
    r.onerror = () => reject(r.error);
  }));
}

function idbGetAll<T>(store: string): Promise<{ key: string; value: T }[]> {
  return getIdb().then((db) => new Promise<{ key: string; value: T }[]>((resolve, reject) => {
    const t = db.transaction(store, 'readonly');
    const os = t.objectStore(store);
    const out: { key: string; value: T }[] = [];
    const r = os.openCursor();
    r.onsuccess = () => {
      const cur = r.result;
      if (cur) { out.push({ key: String(cur.key), value: cur.value as T }); cur.continue(); }
      else resolve(out);
    };
    r.onerror = () => reject(r.error);
  }));
}

function idbDel(store: string, key: string): Promise<void> {
  return getIdb().then((db) => new Promise<void>((resolve, reject) => {
    const t = db.transaction(store, 'readwrite');
    t.objectStore(store).delete(key);
    t.oncomplete = () => resolve();
    t.onerror = () => reject(t.error);
  }));
}

/** 旧版网页存档（localStorage）自动迁移到 IndexedDB */
async function migrateLsSlot(slot: string): Promise<SaveFile | undefined> {
  try {
    const raw = localStorage.getItem(LS_KEY(slot));
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as SaveFile;
    if (!parsed?.state?.label) return undefined;
    if (idbAvailable()) {
      const meta = parsed.meta ?? makeMeta(slot, parsed.state);
      await idbPut(IDB_STORE, { meta, state: parsed.state }, slot);
      await idbPut(IDB_META, meta, slot);
      localStorage.removeItem(LS_KEY(slot));
    }
    return parsed;
  } catch { return undefined; }
}

/* ------------------------------- 公共 API ------------------------------- */

export function makeMeta(slot: string, state: GameState): SaveMeta {
  return {
    slot, label: SLOT_LABELS[slot] ?? slot,
    companyName: state.label.name, year: state.date.year, week: state.date.week, cash: Math.round(state.label.cash),
    artists: state.artists.length, difficulty: state.difficulty, savedAt: Date.now(), version: state.version, color: state.label.color,
  };
}

export function serializeSave(slot: string, state: GameState): string {
  return JSON.stringify({ meta: makeMeta(slot, state), state });
}

export async function saveToSlot(slot: string, state: GameState): Promise<{ ok: boolean; error?: string }> {
  try {
    // r54：后期存档体积大（40 年约 30–50MB JSON），各平台统一「先序列化为一个字符串再写」：
    // - 网页 / iPad IndexedDB：存纯字符串 {meta, text}，避免浏览器对几十 MB 对象图做结构化克隆（主线程卡顿与额外内存峰值），读取时一次 JSON.parse；
    // - Electron：通过 IPC 只传字符串，主进程免去对整份状态对象的跨进程克隆，直接写盘；
    // - 旧存档 {meta, state} 对象格式仍可正常读取（见 loadSlot）。
    const text = serializeSave(slot, state);
    const meta = makeMeta(slot, state);
    if (isElectron()) {
      const r = await window.encore!.saveWrite(slot, text, meta);
      return { ok: r.ok, error: r.error };
    }
    if (idbAvailable()) {
      await idbPut(IDB_STORE, { meta, text }, slot);
      await idbPut(IDB_META, meta, slot);
      return { ok: true };
    }
    localStorage.setItem(LS_KEY(slot), text);
    return { ok: true };
  } catch (e) {
    // 极端情况（如隐私模式 IndexedDB 被禁用）：回退 localStorage
    try {
      if (!isElectron()) { localStorage.setItem(LS_KEY(slot), serializeSave(slot, state)); return { ok: true }; }
    } catch { /* ignore */ }
    return { ok: false, error: String(e) };
  }
}

export async function loadSlot(slot: string): Promise<{ ok: boolean; file?: SaveFile; error?: string }> {
  try {
    if (isElectron()) {
      const r = await window.encore!.saveRead(slot);
      if (!r.ok) return { ok: false, error: r.error };
      if (!r.data) return { ok: true, file: undefined };
      const parsed = JSON.parse(r.data) as SaveFile;
      if (!parsed?.state || !parsed.state.label) return { ok: false, error: '存档格式无效' };
      return { ok: true, file: parsed };
    }
    if (idbAvailable()) {
      try {
        // 兼容三种 IndexedDB 记录：r54 起 {meta, text}（JSON 字符串）；旧版 {meta, state}（对象）；旧版 localStorage 迁移
        const rec = await idbGet<{ meta?: SaveMeta; state?: GameState; text?: string }>(IDB_STORE, slot);
        if (!rec) {
          const migrated = await migrateLsSlot(slot);
          if (migrated) return { ok: true, file: migrated };
          return { ok: true, file: undefined };
        }
        if (typeof rec.text === 'string') {
          const parsed = JSON.parse(rec.text) as SaveFile;
          if (!parsed?.state || !parsed.state.label) return { ok: false, error: '存档格式无效' };
          return { ok: true, file: { meta: rec.meta ?? parsed.meta ?? makeMeta(slot, parsed.state), state: parsed.state } };
        }
        if (!rec.state || !rec.state.label) return { ok: false, error: '存档格式无效' };
        return { ok: true, file: { meta: rec.meta ?? makeMeta(slot, rec.state), state: rec.state } };
      } catch {
        const raw = localStorage.getItem(LS_KEY(slot));
        if (!raw) return { ok: true, file: undefined };
        const parsed = JSON.parse(raw) as SaveFile;
        if (!parsed?.state || !parsed.state.label) return { ok: false, error: '存档格式无效' };
        return { ok: true, file: parsed };
      }
    }
    const raw = localStorage.getItem(LS_KEY(slot));
    if (!raw) return { ok: true, file: undefined };
    const parsed = JSON.parse(raw) as SaveFile;
    if (!parsed?.state || !parsed.state.label) return { ok: false, error: '存档格式无效' };
    return { ok: true, file: parsed };
  } catch (e) {
    return { ok: false, error: String(e) };
  }
}

export async function deleteSlot(slot: string): Promise<void> {
  try {
    if (isElectron()) { await window.encore!.saveDelete(slot); return; }
    if (idbAvailable()) { await idbDel(IDB_STORE, slot).catch(() => undefined); await idbDel(IDB_META, slot).catch(() => undefined); }
    localStorage.removeItem(LS_KEY(slot));
  } catch { /* ignore */ }
}

export async function listSaveMetas(): Promise<Record<string, { time: number; size: number; meta: SaveMeta | null }>> {
  if (isElectron()) {
    try { return await window.encore!.saveMeta(); } catch { return {}; }
  }
  const out: Record<string, { time: number; size: number; meta: SaveMeta | null }> = {};
  if (idbAvailable()) {
    try {
      const rows = await idbGetAll<SaveMeta>(IDB_META);
      for (const { key, value } of rows) {
        if (value) out[key] = { time: value.savedAt ?? Date.now(), size: 0, meta: value };
      }
      // 迁移尚未迁移的 localStorage 旧存档
      if (typeof localStorage !== 'undefined') {
        for (const slot of ALL_SLOTS) {
          if (out[slot]) continue;
          if (localStorage.getItem(LS_KEY(slot))) {
            const f = await migrateLsSlot(slot);
            if (f) out[slot] = { time: f.meta?.savedAt ?? Date.now(), size: 0, meta: f.meta ?? null };
          }
        }
      }
      return out;
    } catch { /* fall through to localStorage */ }
  }
  for (const slot of ALL_SLOTS) {
    const raw = localStorage.getItem(LS_KEY(slot));
    if (!raw) continue;
    try { const parsed = JSON.parse(raw) as SaveFile; out[slot] = { time: parsed.meta?.savedAt ?? Date.now(), size: raw.length, meta: parsed.meta ?? null }; } catch { /* ignore */ }
  }
  return out;
}

export async function exportSaveFile(slot: string, state: GameState): Promise<boolean> {
  const data = serializeSave(slot, state);
  const name = `${state.label.name}-${state.date.year}年第${state.date.week}周.json`;
  if (isElectron()) {
    const r = await window.encore!.exportSave(name, data);
    return !!r.ok;
  }
  const blob = new Blob([data], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
  return true;
}

export async function importSaveFile(): Promise<{ ok: boolean; file?: SaveFile; error?: string }> {
  try {
    let raw: string | undefined;
    if (isElectron()) {
      const r = await window.encore!.importSave();
      if (r.canceled) return { ok: false };
      raw = r.data;
    } else {
      raw = await new Promise<string | undefined>((resolve) => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json,application/json';
        input.onchange = () => {
          const f = input.files?.[0];
          if (!f) { resolve(undefined); return; }
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result ?? ''));
          reader.readAsText(f);
        };
        input.click();
      });
    }
    if (!raw) return { ok: false };
    const parsed = JSON.parse(raw) as SaveFile;
    if (!parsed?.state?.label) return { ok: false, error: '文件不是有效的存档' };
    return { ok: true, file: parsed };
  } catch (e) {
    return { ok: false, error: String(e) };
  }
}

export { SLOT_LABELS };
