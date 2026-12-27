/* 全局状态（Zustand）：存档、页面导航、模态框、提示消息、推进周 */
import { create } from 'zustand';
import type { GameState } from './game/types';
import { advanceWeek, advanceWeeksAuto, healStuckProjects, newGame, type NewGameOptions } from './game/sim';
import { saveToSlot, loadSlot, listSaveMetas, deleteSlot, SLOT_LABELS, type SaveMeta } from './save';
import { ensureYearEndSystem } from './game/charts';
import { ensureEndorsementState } from './game/endorsements';
import { ensureSyncBusiness } from './game/sync';
import { ensureFanOpsState } from './game/fanops';

export type PageId = 'dashboard' | 'charts' | 'roster' | 'scout' | 'studio' | 'releases' | 'global' | 'tours' | 'inbox' | 'company' | 'rivals' | 'community' | 'singers' | 'artistEra' | 'work';
export type PrimaryPageId = Exclude<PageId, 'work' | 'artistEra'>;

/** 独立页面窗口栈（r34）：主菜单的各功能页、作品档案与艺人 Era 都作为「桌面窗口」浮在工作台之上，
 *  支持返回（出栈）与 ✕ 关闭（整栈关闭）。栈为空时露出底层总览工作台。 */
export type WindowEntry =
  | { kind: 'page'; page: PrimaryPageId; key: string }
  | { kind: 'work'; releaseId: string; key: string }
  | { kind: 'artistEra'; artistId: string; key: string };

export type ModalState =
  | { type: 'artist'; artistId: string; tab?: string }
  | { type: 'imprintPlan'; imprintId: string; year?: number }
  | { type: 'newProject'; artistId?: string; variant?: 'live' | 'remix' }
  | { type: 'era'; projectId: string }
  | { type: 'releaseWizard'; projectId: string; kind: 'single' | 'album'; trackId?: string; lockTrack?: boolean }
  | { type: 'releaseDetail'; releaseId: string }
  | { type: 'edition'; originalReleaseId?: string }
  | { type: 'compilation'; kind: 'greatest' | 'label'; artistId?: string }
  | { type: 'videoWork'; artistId?: string }
  | { type: 'tourDvd'; tourId?: string }
  | { type: 'deluxeRemix'; deluxeReleaseId: string; bonusIndex?: number }
  | { type: 'negotiate'; candidateId: string }
  | { type: 'customArtist' }
  | { type: 'help'; section?: string }
  | { type: 'saves' }
  | { type: 'cheats' }
  | { type: 'music'; tab?: 'ost' | 'art' }
  | null;

export interface Toast {
  id: number;
  msg: string;
  tone: 'info' | 'good' | 'bad';
}

interface Store {
  state: GameState | null;
  screen: 'menu' | 'game';
  page: PageId;
  /** 独立页面窗口栈（栈顶为当前显示的窗口；底层为总览工作台） */
  stack: WindowEntry[];
  modal: ModalState;
  toasts: Toast[];
  saves: Record<string, { time: number; meta: SaveMeta | null }>;
  busy: boolean;
  // 启动时加载自动存档
  boot: () => Promise<void>;
  refreshSaves: () => Promise<void>;
  startNewGame: (opts: NewGameOptions) => void;
  continueGame: () => Promise<boolean>;
  loadFromSlot: (slot: string) => Promise<boolean>;
  saveTo: (slot: string) => Promise<void>;
  deleteSave: (slot: string) => Promise<void>;
  saveImported: (state: GameState, slot?: string) => void;
  quitToMenu: () => Promise<void>;
  setPage: (p: PageId) => void;
  /** 从侧栏 / 底部标签 / 顶栏直接打开一个独立页面窗口（重置窗口栈，只保留这一层） */
  openWindow: (p: PageId) => void;
  /** 窗口内「返回」：回到上一层窗口；已在最底层则回到总览工作台 */
  overlayBack: () => void;
  /** 点 ✕ 关闭整个独立页面窗口，回到总览工作台 */
  overlayClose: () => void;
  /** 点面包屑：跳到窗口栈中的某一层 */
  overlayJump: (index: number) => void;
  openModal: (m: ModalState) => void;
  closeModal: () => void;
  activeArtistId: string | null;
  activeReleaseId: string | null;
  /** 进入某艺人的专属 Era 工作台 */
  openArtistEra: (artistId: string) => void;
  /** 进入某作品的独立页面 */
  openWork: (releaseId: string) => void;
  toast: (msg: string, tone?: Toast['tone']) => void;
  dismissToast: (id: number) => void;
  /** 克隆状态后执行操作并保存（返回 fn 的返回值） */
  perform: <T>(fn: (draft: GameState) => T) => T;
  /** 推进一周 */
  advance: () => void;
  /** 连续推进若干周（遇到事件/年终/换时代停下） */
  advanceAuto: (weeks: number) => void;
}

let toastSeq = 1;
let winSeq = 1;
function nextWinKey(): string { return `win-${winSeq++}`; }

/** 把当前窗口栈顶同步成旧字段 page / activeReleaseId / activeArtistId，兼容各页面与音乐场景读取 */
function mirrorOf(stack: WindowEntry[]): { page: PageId; activeReleaseId: string | null; activeArtistId: string | null } {
  const top = stack[stack.length - 1];
  if (!top) return { page: 'dashboard', activeReleaseId: null, activeArtistId: null };
  if (top.kind === 'page') return { page: top.page, activeReleaseId: null, activeArtistId: null };
  if (top.kind === 'work') return { page: 'work', activeReleaseId: top.releaseId, activeArtistId: null };
  return { page: 'artistEra', activeReleaseId: null, activeArtistId: top.artistId };
}

function primaryOf(p: PageId): PrimaryPageId {
  if (p === 'work') return 'releases';
  if (p === 'artistEra') return 'roster';
  return p;
}

/** 浅拷贝出新的顶层状态对象作为操作草稿（嵌套对象原地修改）
 * 说明：此前每次操作/推进周都会 structuredClone 整份存档（40 年后约 20MB，单次 200–300ms，是后期点按卡顿的主因）。
 * 引擎与所有操作本身都是「原地修改传入 state」的风格（测试脚本即直接修改 draft），React 侧所有订阅都读取 st.state（新引用）即可刷新，
 * 因此这里只需浅拷贝顶层对象 + 原地修改嵌套数据：动作耗时从 O(整份存档) 降为 O(改动量)，同时避免整份状态深拷贝产生的 GC 压力。 */
function shallowDraft(cur: GameState): GameState {
  return { ...cur };
}
let autosaveTimer: ReturnType<typeof setTimeout> | null = null;
let autosaveSeq = 0;
/** r54：延迟自动存档——放到 UI 渲染之后再序列化写盘，并把连续点「推进一周」合并为一次落盘（只保存最新状态） */
function scheduleAutosave(state: GameState, delay = 600) {
  if (autosaveTimer) clearTimeout(autosaveTimer);
  autosaveTimer = setTimeout(() => {
    autosaveTimer = null;
    const seq = ++autosaveSeq;
    void saveToSlot('auto', state).then((r) => { if (r.ok && seq === autosaveSeq) void useStore.getState().refreshSaves(); });
  }, delay);
}
/** 切换/新建/读取存档前取消尚未落盘的延迟自动存档，避免旧对局状态覆盖新对局的自动存档 */
function cancelPendingAutosave() {
  if (autosaveTimer) { clearTimeout(autosaveTimer); autosaveTimer = null; }
  autosaveSeq++;
}

export const useStore = create<Store>((set, get) => ({
  state: null, screen: 'menu', page: 'dashboard', stack: [], modal: null, toasts: [], saves: {}, busy: false, activeArtistId: null, activeReleaseId: null,

  boot: async () => {
    await get().refreshSaves();
  },

  refreshSaves: async () => {
    const metas = await listSaveMetas();
    const saves: Record<string, { time: number; meta: SaveMeta | null }> = {};
    for (const [k, v] of Object.entries(metas)) saves[k] = { time: v.time, meta: v.meta };
    set({ saves });
  },

  startNewGame: (opts) => {
    cancelPendingAutosave();
    const state = newGame(opts);
    set({ state, screen: 'game', page: 'dashboard', stack: [], modal: null, activeArtistId: null, activeReleaseId: null });
    void saveToSlot('auto', state);
    get().toast('新公司成立！先到「星探」签下你的第一位艺人吧。', 'good');
  },

  continueGame: async () => {
    cancelPendingAutosave();
    const res = await loadSlot('auto');
    if (res.ok && res.file) {
      healStuckProjects(res.file.state);
      ensureYearEndSystem(res.file.state); // r83：旧存档年榜迁移 / 重建（若有已归档周榜）
      ensureEndorsementState(res.file.state); // r84：旧存档懒初始化品牌代言
      ensureSyncBusiness(res.file.state); // r85：旧存档懒初始化正式音乐同步
      ensureFanOpsState(res.file.state); // r86：旧存档懒初始化粉圈打投
      set({ state: res.file.state, screen: 'game', page: 'dashboard', stack: [], modal: null, activeArtistId: null, activeReleaseId: null });
      return true;
    }
    return false;
  },

  loadFromSlot: async (slot) => {
    cancelPendingAutosave();
    const res = await loadSlot(slot);
    if (res.ok && res.file) {
      healStuckProjects(res.file.state);
      ensureYearEndSystem(res.file.state);
      ensureEndorsementState(res.file.state);
      ensureSyncBusiness(res.file.state);
      ensureFanOpsState(res.file.state);
      set({ state: res.file.state, screen: 'game', page: 'dashboard', stack: [], modal: null, activeArtistId: null, activeReleaseId: null });
      if (slot !== 'auto') void saveToSlot('auto', res.file.state);
      get().toast(`已读取「${SLOT_LABELS[slot] ?? slot}」`, 'good');
      return true;
    }
    get().toast(res.error ? `读取失败：${res.error}` : '该存档位为空', 'bad');
    return false;
  },

  saveTo: async (slot) => {
    const st = get().state;
    if (!st) return;
    const r = await saveToSlot(slot, st);
    await get().refreshSaves();
    get().toast(r.ok ? `已保存到「${SLOT_LABELS[slot] ?? slot}」` : `保存失败：${r.error ?? ''}`, r.ok ? 'good' : 'bad');
  },

  deleteSave: async (slot) => {
    if (slot === 'auto') cancelPendingAutosave();
    await deleteSlot(slot);
    await get().refreshSaves();
    get().toast(`已删除「${SLOT_LABELS[slot] ?? slot}」`, 'info');
  },

  saveImported: (state, slot = 'slot1') => {
    cancelPendingAutosave();
    healStuckProjects(state);
    ensureYearEndSystem(state);
    ensureEndorsementState(state);
    ensureSyncBusiness(state);
    ensureFanOpsState(state);
    set({ state, screen: 'game', page: 'dashboard', stack: [], modal: null, activeArtistId: null, activeReleaseId: null });
    void saveToSlot(slot, state).then(() => get().refreshSaves());
    get().toast('存档导入成功！', 'good');
  },

  quitToMenu: async () => {
    cancelPendingAutosave();
    const st = get().state;
    if (st) await saveToSlot('auto', st);
    await get().refreshSaves();
    set({ screen: 'menu', modal: null, page: 'dashboard', stack: [], activeArtistId: null, activeReleaseId: null });
  },

  setPage: (p) => {
    const cur = get();
    if (p === 'dashboard') {
      set({ stack: [], ...mirrorOf([]), modal: null });
      return;
    }
    const top = cur.stack[cur.stack.length - 1];
    if (top && top.kind === 'page' && top.page === p) { set({ modal: null }); return; }
    const stack: WindowEntry[] = [...cur.stack, { kind: 'page', page: primaryOf(p), key: nextWinKey() }];
    set({ stack, ...mirrorOf(stack), modal: null });
  },

  openWindow: (p) => {
    const cur = get();
    if (p === 'dashboard') {
      set({ stack: [], ...mirrorOf([]), modal: null });
      return;
    }
    const pg = primaryOf(p);
    const top = cur.stack[cur.stack.length - 1];
    if (cur.stack.length === 1 && top && top.kind === 'page' && top.page === pg) {
      set({ modal: null });
      return;
    }
    // 侧栏 / 底部标签切换：重置窗口栈，只保留这一层窗口（底层始终是总览工作台）
    const stack: WindowEntry[] = [{ kind: 'page', page: pg, key: nextWinKey() }];
    set({ stack, ...mirrorOf(stack), modal: null });
  },

  overlayBack: () => {
    const cur = get();
    if (cur.stack.length === 0) return;
    const stack = cur.stack.slice(0, -1);
    set({ stack, ...mirrorOf(stack) });
  },

  overlayClose: () => {
    set({ stack: [], ...mirrorOf([]), modal: null });
  },

  overlayJump: (index) => {
    const cur = get();
    if (index < 0 || index >= cur.stack.length) return;
    const stack = cur.stack.slice(0, index + 1);
    set({ stack, ...mirrorOf(stack) });
  },

  openArtistEra: (artistId) => {
    const cur = get();
    const top = cur.stack[cur.stack.length - 1];
    if (top && top.kind === 'artistEra' && top.artistId === artistId) { set({ modal: null }); return; }
    const stack: WindowEntry[] = [...cur.stack, { kind: 'artistEra', artistId, key: nextWinKey() }];
    set({ stack, ...mirrorOf(stack), modal: null });
  },

  openWork: (releaseId) => {
    const cur = get();
    const top = cur.stack[cur.stack.length - 1];
    if (top && top.kind === 'work' && top.releaseId === releaseId) { set({ modal: null }); return; }
    const stack: WindowEntry[] = [...cur.stack, { kind: 'work', releaseId, key: nextWinKey() }];
    set({ stack, ...mirrorOf(stack), modal: null });
  },

  openModal: (m) => set({ modal: m }),
  closeModal: () => set({ modal: null }),

  toast: (msg, tone = 'info') => {
    const id = toastSeq++;
    set({ toasts: [...get().toasts, { id, msg, tone }].slice(-4) });
    setTimeout(() => get().dismissToast(id), 4200);
  },
  dismissToast: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),

  perform: <T,>(fn: (draft: GameState) => T): T => {
    const cur = get().state;
    if (!cur) throw new Error('no game');
    const draft = shallowDraft(cur);
    let res: T;
    try {
      res = fn(draft);
    } catch (e) {
      console.error('perform error', e);
      get().toast(`操作失败：${e instanceof Error ? e.message : String(e)}`, 'bad');
      throw e;
    }
    set({ state: draft });
    scheduleAutosave(draft);
    return res;
  },

  advance: () => {
    const cur = get().state;
    if (!cur || get().busy) return;
    if (cur.gameOver) { get().toast('公司已经破产，无法继续推进。可从主菜单重新开始。', 'bad'); return; }
    const draft = shallowDraft(cur);
    const pendingBefore = draft.pendingEvents.length;
    try {
      advanceWeek(draft);
    } catch (e) {
      console.error('advance error', e);
      get().toast(`推进出错：${e instanceof Error ? e.message : String(e)}`, 'bad');
      return;
    }
    set({ state: draft });
    scheduleAutosave(draft, 80);
    const rep = draft.finance.lastWeek;
    if (rep) {
      const net = Math.round(rep.net);
      const newPending = draft.pendingEvents.length - pendingBefore;
      if (draft.gameOver) get().toast('公司宣告破产……', 'bad');
      else if (draft.date.week === 1 && draft.eraTransitionPending && draft.eraTransitionPending !== draft.lastSeenEraId) get().toast('新时代来临，榜单规则发生变化！', 'info');
      else if (newPending > 0 && draft.pendingEvents.some((e) => e.absWeek === draft.date.absWeek - 1 || e.absWeek === (draft.date.absWeek === 0 ? 0 : draft.date.absWeek - 1))) get().toast(`有 ${newPending} 件新事件等待你拍板（收件箱）`, 'info');
      else get().toast(`第 ${rep.week} 周结算：净收入 ${net >= 0 ? '+' : '-'}$${Math.abs(net).toLocaleString()}`, net >= 0 ? 'good' : 'bad');
    }
  },

  advanceAuto: (weeks) => {
    const cur = get().state;
    if (!cur || get().busy) return;
    if (cur.gameOver) { get().toast('公司已经破产，无法继续推进。', 'bad'); return; }
    const draft = shallowDraft(cur);
    try {
      const res = advanceWeeksAuto(draft, weeks);
      set({ state: draft });
      scheduleAutosave(draft, 80);
      const msg = res.stopReason === 'decision' ? `推进了 ${res.weeksRun} 周：有事件需要你拍板，已暂停`
        : res.stopReason === 'yearEnd' ? `推进了 ${res.weeksRun} 周：新的一年来临，年度总结已生成`
          : res.stopReason === 'era' ? `推进了 ${res.weeksRun} 周：时代变了！`
            : res.stopReason === 'gameOver' ? '公司在推进途中宣告破产……'
              : `已连续推进 ${res.weeksRun} 周`;
      get().toast(msg, res.stopReason === 'gameOver' ? 'bad' : 'info');
    } catch (e) {
      console.error('advanceAuto error', e);
      get().toast(`推进出错：${e instanceof Error ? e.message : String(e)}`, 'bad');
    }
  },
}));

/** 辅助：把 ActionResult 转成提示 */
export function reportResult(res: { ok?: boolean; error?: string; message?: string } | void | undefined | null, successFallback?: string): boolean {
  const st = useStore.getState();
  if (!res) return true;
  if (res.ok === false) { st.toast(res.error ?? '操作失败', 'bad'); return false; }
  const m = res.message ?? successFallback;
  if (m) st.toast(m, 'good');
  return true;
}
