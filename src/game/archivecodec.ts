/* 周榜年度归档编解码器（r54）：
 * 旧的 lz-string + JSON 归档在 40 年存档里占 ~35MB（全存档过半），且每年年末压缩一次要卡 0.5 秒以上。
 * 新格式改为「列式紧凑二进制 + 自研 LZ4 风格字节压缩 + Base64」：
 *   - 每首歌/每张专辑/每个地区榜条目的固定元数据（标题/艺人/厂牌/流派/封面/立绘/发行ID…）按年去重为实体表；
 *   - 每周只存「实体引用 + 本周点数 + 4 个状态数」，若上周也在榜且名次/在榜周数/最高名次可由上周递推，则连状态数也省掉；
 *   - 新归档带前缀 `1c:`（LZ 压缩）或 `1r:`（原文），旧存档的 lz-string Base64 归档仍由调用方走旧解码路径，完全兼容。
 * 解码结果与旧格式逐字段一致（WeeklyArchive / RegionChartSnapshot）。 */
import type { AvatarLook, ChartRow, CoverArt, GenreId, RegionChartEntry, RegionChartKind, RegionChartSnapshot, WeekArchive } from './types';

/* ------------------------------- 基础字节读写 ------------------------------- */

class ByteWriter {
  buf: Uint8Array;
  len = 0;
  constructor(cap = 1 << 14) { this.buf = new Uint8Array(cap); }
  private ensure(n: number): void {
    if (this.len + n <= this.buf.length) return;
    let cap = this.buf.length;
    while (cap < this.len + n) cap *= 2;
    const nb = new Uint8Array(cap);
    nb.set(this.buf.subarray(0, this.len));
    this.buf = nb;
  }
  u8(b: number): void { this.ensure(1); this.buf[this.len++] = b & 255; }
  uvar(n: number): void {
    this.ensure(8);
    let v = Math.floor(n);
    if (v < 0) v = 0;
    while (v >= 128) { this.buf[this.len++] = (v % 128) | 128; v = Math.floor(v / 128); }
    this.buf[this.len++] = v;
  }
  /** 有符号整数（ZigZag 变长）：小幅波动（点数/名次/实体索引的周变化）只占 1–2 字节 */
  ivar(n: number): void { const v = Math.round(n); this.uvar(v >= 0 ? v * 2 : -v * 2 - 1); }
  bytes(b: Uint8Array): void { this.ensure(b.length); this.buf.set(b, this.len); this.len += b.length; }
  finish(): Uint8Array { return this.buf.subarray(0, this.len); }
}

class ByteReader {
  pos = 0;
  constructor(readonly buf: Uint8Array) {}
  u8(): number { return this.buf[this.pos++]; }
  uvar(): number {
    let n = 0, m = 1, b: number;
    do { b = this.buf[this.pos++]; n += (b & 127) * m; m *= 128; } while (b & 128);
    return n;
  }
  ivar(): number { const zz = this.uvar(); return zz % 2 === 0 ? zz / 2 : -(zz + 1) / 2; }
}

const TE = new TextEncoder();
const TD = new TextDecoder();

/* ------------------------------- 通用值编码（实体表/立绘） ------------------------------- */

const T_NULL = 0, T_FALSE = 1, T_TRUE = 2, T_INT = 3, T_F64 = 4, T_NSTR = 5, T_RSTR = 6, T_ARR = 7, T_OBJ = 8;

type StrPool = { map: Map<string, number>; arr: string[] };
function newPool(): StrPool { return { map: new Map(), arr: [] }; }

function encString(w: ByteWriter, v: string, pool: StrPool): void {
  const hit = pool.map.get(v);
  if (hit !== undefined) { w.u8(T_RSTR); w.uvar(hit); return; }
  const idx = pool.arr.length; pool.arr.push(v); pool.map.set(v, idx);
  const b = TE.encode(v);
  w.u8(T_NSTR); w.uvar(b.length); w.bytes(b);
}
function decString(r: ByteReader, pool: string[]): string {
  const n = r.uvar();
  const s = TD.decode(r.buf.subarray(r.pos, r.pos + n));
  r.pos += n; pool.push(s); return s;
}

function encValue(w: ByteWriter, v: any, pool: StrPool): void {
  if (v === null || v === undefined) { w.u8(T_NULL); return; }
  const t = typeof v;
  if (t === 'boolean') { w.u8(v ? T_TRUE : T_FALSE); return; }
  if (t === 'number') {
    if (Number.isSafeInteger(v) && Math.abs(v) <= 4503599627370495) {
      w.u8(T_INT); w.uvar(v >= 0 ? v * 2 : -v * 2 - 1);
    } else {
      w.u8(T_F64);
      const ab = new ArrayBuffer(8); new DataView(ab).setFloat64(0, v);
      w.bytes(new Uint8Array(ab));
    }
    return;
  }
  if (t === 'string') { encString(w, v, pool); return; }
  if (Array.isArray(v)) {
    w.u8(T_ARR); w.uvar(v.length);
    for (let i = 0; i < v.length; i++) encValue(w, v[i], pool);
    return;
  }
  w.u8(T_OBJ);
  const keys = Object.keys(v);
  w.uvar(keys.length);
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    encString(w, k, pool);
    encValue(w, v[k], pool);
  }
}

function decValue(r: ByteReader, pool: string[]): any {
  const tag = r.u8();
  switch (tag) {
    case T_NULL: return null;
    case T_FALSE: return false;
    case T_TRUE: return true;
    case T_INT: { const zz = r.uvar(); return zz % 2 === 0 ? zz / 2 : -(zz + 1) / 2; }
    case T_F64: {
      const ab = new ArrayBuffer(8);
      new Uint8Array(ab).set(r.buf.subarray(r.pos, r.pos + 8));
      r.pos += 8;
      return new DataView(ab).getFloat64(0);
    }
    case T_NSTR: return decString(r, pool);
    case T_RSTR: return pool[r.uvar()];
    case T_ARR: {
      const n = r.uvar();
      const a = new Array(n);
      for (let i = 0; i < n; i++) a[i] = decValue(r, pool);
      return a;
    }
    case T_OBJ: {
      const n = r.uvar();
      const o: Record<string, any> = {};
      for (let i = 0; i < n; i++) {
        const kt = r.u8();
        let k: string;
        if (kt === T_RSTR) k = pool[r.uvar()];
        else if (kt === T_NSTR) k = decString(r, pool);
        else throw new Error('bad key tag');
        o[k] = decValue(r, pool);
      }
      return o;
    }
    default: throw new Error('bad tag ' + tag);
  }
}

/* ------------------------------- LZ4 风格字节压缩 ------------------------------- */

/** 压缩：字面量段（255 分块长度 + 原始字节）+ 匹配（长度 − 4 的 255 分块 + 2 字节小端偏移）；解码时无匹配字节则不读偏移 */
function lzCompress(src: Uint8Array): Uint8Array {
  const n = src.length;
  const out = new Uint8Array(n * 2 + 64);
  let op = 0;
  const HT = 1 << 15;
  const head = new Int32Array(HT).fill(-1);
  let anchor = 0, ip = 0;
  const hash = (p: number): number => (((src[p] | (src[p + 1] << 8) | (src[p + 2] << 16) | (src[p + 3] << 24)) * 2654435761) >>> 17) & (HT - 1);
  const emitLit = (end: number): void => {
    let litLen = end - anchor;
    while (litLen >= 255) { out[op++] = 255; litLen -= 255; }
    out[op++] = litLen;
    if (end > anchor) { out.set(src.subarray(anchor, end), op); op += end - anchor; }
  };
  while (ip + 12 < n) {
    const h = hash(ip);
    const ref = head[h];
    head[h] = ip;
    if (ref < 0 || ip - ref > 65535 || src[ref] !== src[ip] || src[ref + 1] !== src[ip + 1] || src[ref + 2] !== src[ip + 2] || src[ref + 3] !== src[ip + 3]) { ip++; continue; }
    let mlen = 4;
    while (ip + mlen < n - 5 && src[ref + mlen] === src[ip + mlen]) mlen++;
    emitLit(ip);
    const off = ip - ref;
    let r = mlen - 4;
    while (r >= 255) { out[op++] = 255; r -= 255; }
    out[op++] = r;
    out[op++] = off & 255;
    out[op++] = (off >> 8) & 255;
    ip += mlen; anchor = ip;
  }
  emitLit(n);
  return out.slice(0, op);
}

function lzDecompress(src: Uint8Array, rawLen: number): Uint8Array {
  const out = new Uint8Array(rawLen);
  let ip = 0, op = 0;
  const sn = src.length;
  while (ip < sn) {
    let lit = 0, b: number;
    do { b = src[ip++]; lit += b; } while (b === 255 && ip < sn);
    if (lit > 0) {
      if (ip + lit > sn) throw new Error('lz literal overflow');
      out.set(src.subarray(ip, ip + lit), op);
      ip += lit; op += lit;
    }
    if (ip >= sn) break;
    let m = 0;
    do { b = src[ip++]; m += b; } while (b === 255 && ip < sn);
    m += 4;
    if (ip + 2 > sn) throw new Error('lz offset overflow');
    const off = src[ip] | (src[ip + 1] << 8); ip += 2;
    if (off <= 0 || off > op || op + m > rawLen) throw new Error('lz bad match');
    let ref = op - off;
    for (let i = 0; i < m; i++) out[op++] = out[ref++];
  }
  if (op !== rawLen) throw new Error('lz length mismatch');
  return out;
}

/* ------------------------------- Base64 ------------------------------- */

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const B64_MAP = (() => { const m = new Int16Array(128).fill(-1); for (let i = 0; i < 64; i++) m[B64.charCodeAt(i)] = i; return m; })();

function b64Encode(b: Uint8Array): string {
  const n = b.length;
  const parts: string[] = [];
  const step = 3 * 8192;
  for (let base = 0; base < n; base += step) {
    const end = Math.min(n, base + step);
    let s = '';
    let i = base;
    for (; i + 3 <= end; i += 3) {
      const x = (b[i] << 16) | (b[i + 1] << 8) | b[i + 2];
      s += B64[(x >> 18) & 63] + B64[(x >> 12) & 63] + B64[(x >> 6) & 63] + B64[x & 63];
    }
    const rem = end - i;
    if (rem === 1) { const x = b[i] << 16; s += B64[(x >> 18) & 63] + B64[(x >> 12) & 63] + '=='; }
    else if (rem === 2) { const x = (b[i] << 16) | (b[i + 1] << 8); s += B64[(x >> 18) & 63] + B64[(x >> 12) & 63] + B64[(x >> 6) & 63] + '='; }
    parts.push(s);
  }
  return parts.join('');
}

function b64Decode(s: string): Uint8Array {
  const n = s.length;
  let pad = 0;
  if (n >= 2 && s.charCodeAt(n - 2) === 61) pad = 2;
  else if (n >= 1 && s.charCodeAt(n - 1) === 61) pad = 1;
  if (n % 4 !== 0) throw new Error('bad base64 length');
  const out = new Uint8Array(((n * 3) >> 2) - pad);
  let op = 0;
  const map = B64_MAP;
  for (let i = 0; i < n; i += 4) {
    const a = map[s.charCodeAt(i)], b = map[s.charCodeAt(i + 1)];
    const c = s.charCodeAt(i + 2) === 61 ? 0 : map[s.charCodeAt(i + 2)];
    const d = s.charCodeAt(i + 3) === 61 ? 0 : map[s.charCodeAt(i + 3)];
    if (a < 0 || b < 0 || c < 0 || d < 0) throw new Error('bad base64 char');
    const x = (a << 18) | (b << 12) | (c << 6) | d;
    if (op < out.length) out[op++] = (x >> 16) & 255;
    if (op < out.length) out[op++] = (x >> 8) & 255;
    if (op < out.length) out[op++] = x & 255;
  }
  return out;
}

/* ------------------------------- 外层打包 ------------------------------- */

const PREFIX_COMPRESSED = '1c:';
const PREFIX_RAW = '1r:';

export function isPackedArchive(blob: string | undefined | null): boolean {
  return !!blob && (blob.startsWith(PREFIX_COMPRESSED) || blob.startsWith(PREFIX_RAW));
}

function packBinary(bin: Uint8Array): string {
  const comp = lzCompress(bin);
  if (comp.length < bin.length) return PREFIX_COMPRESSED + b64Encode(comp);
  return PREFIX_RAW + b64Encode(bin);
}

/* 压缩流格式：uvar(rawLen) + lz 字节 */
function packCompressedBlock(bin: Uint8Array): string {
  const comp = lzCompress(bin);
  if (comp.length + 4 >= bin.length) return PREFIX_RAW + b64Encode(bin);
  const w = new ByteWriter(comp.length + 8);
  w.uvar(bin.length);
  w.bytes(comp);
  return PREFIX_COMPRESSED + b64Encode(w.finish());
}
function unpackCompressedBlock(blob: string): Uint8Array {
  if (blob.startsWith(PREFIX_RAW)) return b64Decode(blob.slice(PREFIX_RAW.length));
  const bytes = b64Decode(blob.slice(PREFIX_COMPRESSED.length));
  const r = new ByteReader(bytes);
  const rawLen = r.uvar();
  return lzDecompress(bytes.subarray(r.pos), rawLen);
}

/* ------------------------------- 美国周榜归档 ------------------------------- */

function packCover(c?: CoverArt): number {
  if (!c) return -1;
  return (c.palette & 15) | ((c.pattern & 15) << 4) | ((c.font & 3) << 8) | ((c.shape & 3) << 10);
}
function unpackCover(n: number): CoverArt | undefined {
  if (n < 0) return undefined;
  return { palette: n & 15, pattern: (n >> 4) & 15, font: (n >> 8) & 3, shape: (n >> 10) & 3 };
}
const nn = (v: string | undefined | null): string | null => (v == null || v === '' ? null : v);
const strOr = (v: string | null | undefined, fb: string): string => (v == null ? fb : v);
const strOpt = (v: string | null | undefined): string | undefined => (v == null ? undefined : v);

type USEntity = [string | null, string | null, string | null, string | null, string | null, string | null, string | null, number, number, number, string | null, string | null];

function usEntityTuple(row: Omit<ChartRow, 'pos' | 'lastPos' | 'peak' | 'weeks'> & Partial<Pick<ChartRow, 'lastPos' | 'peak' | 'weeks'>>, getLookIdx: (look: AvatarLook | undefined) => number): USEntity {
  return [
    nn(row.id), nn(row.title), nn(row.artist), nn(row.artistId), nn(row.labelId), nn(row.labelName), nn(row.genre),
    row.isPlayer ? 1 : 0, packCover(row.cover), getLookIdx(row.artistLook), nn(row.releaseId), nn(row.rivalId),
  ];
}

function usMetaFromEntity(e: USEntity, looks: AvatarLook[]): { id: string; title: string; artist: string; artistId: string | undefined; labelId: string; labelName: string; genre: GenreId; isPlayer: boolean; cover: CoverArt | undefined; artistLook: AvatarLook | undefined; releaseId: string | undefined; rivalId: string | undefined } {
  return {
    id: strOr(e[0], ''), title: strOr(e[1], ''), artist: strOr(e[2], ''), artistId: strOpt(e[3]), labelId: strOr(e[4], 'PLAYER'), labelName: strOr(e[5], ''),
    genre: strOr(e[6], 'pop') as GenreId, isPlayer: e[7] === 1, cover: unpackCover(e[8]), artistLook: e[9] >= 0 ? looks[e[9]] : undefined,
    releaseId: strOpt(e[10]), rivalId: strOpt(e[11]),
  };
}

/** 编码某年美国周榜（weeks 需已按 absWeek 排序） */
export function encodeUSArchive(year: number, weeks: { absWeek: number; year: number; week: number; singles: ChartRow[]; albums: ChartRow[] }[]): string {
  // 立绘去重（与旧格式一致：同一立绘按 JSON 结构共享）。r54 优化：先按对象引用命中 WeakMap（同一艺人各行共享 look 对象），只在首次遇到新对象时做 JSON 去重/清洗
  const looks: AvatarLook[] = [];
  const lookRefMap = new WeakMap<object, number>();
  const lookStrMap = new Map<string, number>();
  const getLookIdx = (look: AvatarLook | undefined): number => {
    if (!look) return -1;
    const refHit = lookRefMap.get(look as any);
    if (refHit !== undefined) return refHit;
    const k = JSON.stringify(look); // 同时完成 JSON 清洗（去掉 undefined 属性、NaN→null）
    let idx = lookStrMap.get(k);
    if (idx === undefined) { idx = looks.length; looks.push(JSON.parse(k)); lookStrMap.set(k, idx); }
    lookRefMap.set(look as any, idx);
    return idx;
  };
  // 第一遍：实体去重（按 id 分桶 + 逐字段比较，避免每行 JSON.stringify 整条元组）
  const entities: USEntity[] = [];
  const entBuckets = new Map<string, number[]>();
  const entIdxOf = (row: Omit<ChartRow, 'pos' | 'lastPos' | 'peak' | 'weeks'> & Partial<Pick<ChartRow, 'lastPos' | 'peak' | 'weeks'>>): number => {
    const t = usEntityTuple(row, getLookIdx);
    let bucket = entBuckets.get(t[0] ?? '');
    if (!bucket) { bucket = []; entBuckets.set(t[0] ?? '', bucket); }
    for (let bi = 0; bi < bucket.length; bi++) {
      const e = entities[bucket[bi]];
      let eq = true;
      for (let k = 0; k < 12; k++) if (e[k] !== t[k]) { eq = false; break; }
      if (eq) return bucket[bi];
    }
    const idx = entities.length;
    entities.push(t); bucket.push(idx);
    return idx;
  };
  for (const w of weeks) {
    for (let i = 0; i < w.singles.length; i++) entIdxOf(w.singles[i]);
    for (let i = 0; i < w.albums.length; i++) entIdxOf(w.albums[i]);
  }
  // 第二遍：写二进制
  const wr = new ByteWriter(1 << 16);
  wr.uvar(1); // 格式版本
  wr.uvar(year);
  const pool = newPool();
  encValue(wr, entities, pool);
  encValue(wr, looks, pool);
  wr.uvar(weeks.length);
  type PrevStat = { pos: number; peak: number; weeks: number; points: number };
  const writeChartRows = (rows: ChartRow[], prevById: Map<string, PrevStat>): Map<string, PrevStat> => {
    wr.uvar(rows.length);
    const nowById = new Map<string, PrevStat>();
    let prevEnt = 0;
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const pos = i + 1;
      const ent = entIdxOf(row);
      const prev = prevById.get(row.id);
      const lastPos = row.lastPos ?? null;
      const pts = Math.round(row.points);
      const canCont = !!prev && lastPos === prev.pos && row.weeks === prev.weeks + 1 && row.peak === Math.min(prev.peak, pos);
      // 实体索引按「上一行实体索引」差分（榜单名次每周小幅变动 → 差分接近 0，1 字节即可），最低位携带续榜标志
      const delta = ent - prevEnt; prevEnt = ent;
      wr.uvar((delta >= 0 ? delta * 2 : -delta * 2 - 1) * 2 + (canCont ? 1 : 0));
      if (canCont) {
        wr.uvar(prev!.pos);
        wr.ivar(pts - prev!.points); // 点数按上周差分（走势平滑 → 多为小幅波动）
      } else {
        wr.uvar(pts);
        wr.uvar(lastPos != null && lastPos > 0 ? lastPos : 0);
        wr.uvar(row.peak);
        wr.uvar(row.weeks);
      }
      nowById.set(row.id, { pos, peak: row.peak, weeks: row.weeks, points: pts });
    }
    return nowById;
  };
  let prevS = new Map<string, PrevStat>();
  let prevA = new Map<string, PrevStat>();
  for (const w of weeks) {
    wr.uvar(w.absWeek); wr.uvar(w.year); wr.uvar(w.week);
    prevS = writeChartRows(w.singles, prevS);
    prevA = writeChartRows(w.albums, prevA);
  }
  return packCompressedBlock(wr.finish());
}

/** 解码新格式美国周榜归档 */
export function decodeUSArchive(blob: string): WeekArchive[] {
  const bytes = unpackCompressedBlock(blob);
  const r = new ByteReader(bytes);
  const ver = r.uvar();
  if (ver !== 1) throw new Error('unsupported archive version ' + ver);
  const year = r.uvar();
  const pool: string[] = [];
  const entities = decValue(r, pool) as USEntity[];
  const looks = decValue(r, pool) as AvatarLook[];
  const metas = entities.map((e) => usMetaFromEntity(e, looks));
  type PrevStat = { pos: number; peak: number; weeks: number; points: number };
  const readWeekRows = (prevById: Map<string, PrevStat>): ChartRow[] => {
    const count = r.uvar();
    const rows: ChartRow[] = new Array(count);
    const nowById = new Map<string, PrevStat>();
    let prevEnt = 0;
    for (let i = 0; i < count; i++) {
      const pos = i + 1;
      const code = r.uvar();
      const cont = (code & 1) === 1;
      const zd = Math.floor(code / 2);
      const ent = prevEnt + (zd % 2 === 0 ? zd / 2 : -(zd + 1) / 2);
      prevEnt = ent;
      const m = metas[ent];
      if (!m) throw new Error('archive bad entity index ' + ent);
      let points: number, lastPos: number | null, peak: number, weeks: number;
      if (cont) {
        const prevPos = r.uvar();
        const pd = r.ivar();
        const prev = prevById.get(m.id);
        if (!prev) throw new Error('archive continuation without previous week');
        points = prev.points + pd;
        lastPos = prevPos;
        peak = Math.min(prev.peak, pos);
        weeks = prev.weeks + 1;
      } else {
        points = r.uvar();
        const lp = r.uvar();
        lastPos = lp > 0 ? lp : null;
        peak = r.uvar();
        weeks = r.uvar();
      }
      rows[i] = {
        pos, id: m.id, title: m.title, artist: m.artist, artistId: m.artistId, labelId: m.labelId, labelName: m.labelName,
        genre: m.genre, isPlayer: m.isPlayer, points, lastPos, peak, weeks, releaseId: m.releaseId, rivalId: m.rivalId,
        cover: m.cover, artistLook: m.artistLook,
      };
      nowById.set(m.id, { pos, peak, weeks, points });
    }
    prevById.clear();
    for (const [k, v] of nowById) prevById.set(k, v);
    return rows;
  };
  const weekCount = r.uvar();
  const out: WeekArchive[] = [];
  const prevS = new Map<string, PrevStat>();
  const prevA = new Map<string, PrevStat>();
  for (let i = 0; i < weekCount; i++) {
    const absWeek = r.uvar(); const wy = r.uvar(); const wk = r.uvar();
    const singles = readWeekRows(prevS);
    const albums = readWeekRows(prevA);
    out.push({ absWeek, year: wy, week: wk, singles, albums });
  }
  void year;
  return out;
}

/* ------------------------------- 地区榜周榜归档 ------------------------------- */

type RegionEntity = [string | null, string | null, string | null, string | null, number, string | null];

function regionEntityTuple(e: RegionChartEntry): RegionEntity {
  return [nn(e.id), nn(e.title), nn(e.artist), nn(e.artistId), e.isPlayer ? 1 : 0, nn(e.releaseId)];
}

/** 编码某地区榜某年的全部周榜快照（snaps 需已按 absWeek 排序） */
export function encodeRegionArchive(year: number, snaps: RegionChartSnapshot[]): string {
  const entities: RegionEntity[] = [];
  const entBuckets = new Map<string, number[]>();
  const entIdxOf = (e: RegionChartEntry): number => {
    const t = regionEntityTuple(e);
    let bucket = entBuckets.get(t[0] ?? '');
    if (!bucket) { bucket = []; entBuckets.set(t[0] ?? '', bucket); }
    for (let bi = 0; bi < bucket.length; bi++) {
      const ex = entities[bucket[bi]];
      if (ex[0] === t[0] && ex[1] === t[1] && ex[2] === t[2] && ex[3] === t[3] && ex[4] === t[4] && ex[5] === t[5]) return bucket[bi];
    }
    const idx = entities.length;
    entities.push(t); bucket.push(idx);
    return idx;
  };
  for (const sn of snaps) for (let i = 0; i < sn.entries.length; i++) entIdxOf(sn.entries[i]);
  const wr = new ByteWriter(1 << 12);
  wr.uvar(1);
  wr.uvar(year);
  const pool = newPool();
  encValue(wr, entities, pool);
  wr.uvar(snaps.length);
  type PrevStat = { pos: number; peak: number; weeks: number; units: number };
  let prevById = new Map<string, PrevStat>();
  for (const sn of snaps) {
    wr.uvar(sn.absWeek); wr.uvar(sn.week); wr.uvar(sn.entries.length);
    const nowById = new Map<string, PrevStat>();
    let prevEnt = 0;
    for (let i = 0; i < sn.entries.length; i++) {
      const e = sn.entries[i];
      const pos = i + 1;
      const ent = entIdxOf(e);
      const prev = prevById.get(e.id);
      const lastPos = e.lastPos ?? null;
      const units = Math.round(e.units);
      const canCont = !!prev && lastPos === prev.pos && e.weeks === prev.weeks + 1 && e.peak === Math.min(prev.peak, pos);
      const delta = ent - prevEnt; prevEnt = ent;
      wr.uvar((delta >= 0 ? delta * 2 : -delta * 2 - 1) * 2 + (canCont ? 1 : 0));
      if (canCont) {
        wr.uvar(prev!.pos);
        wr.ivar(units - prev!.units);
      } else {
        wr.uvar(lastPos != null && lastPos > 0 ? lastPos : 0);
        wr.uvar(e.peak);
        wr.uvar(e.weeks);
        wr.uvar(units);
      }
      const gross = e.gross != null ? Math.round(e.gross) : -1;
      wr.uvar(gross >= 0 ? gross + 1 : 0);
      const att = e.attendance != null ? Math.round(e.attendance) : -1;
      wr.uvar(att >= 0 ? att + 1 : 0);
      nowById.set(e.id, { pos, peak: e.peak, weeks: e.weeks, units });
    }
    prevById = nowById;
  }
  return packCompressedBlock(wr.finish());
}

/** 解码新格式地区榜周榜归档（返回某市场某榜某年的全部周榜快照） */
export function decodeRegionArchive(blob: string, regionId: string, kind: RegionChartKind): RegionChartSnapshot[] {
  const bytes = unpackCompressedBlock(blob);
  const r = new ByteReader(bytes);
  const ver = r.uvar();
  if (ver !== 1) throw new Error('unsupported archive version ' + ver);
  const year = r.uvar();
  const pool: string[] = [];
  const entities = decValue(r, pool) as RegionEntity[];
  const metas = entities.map((e) => ({
    id: strOr(e[0], ''), title: strOr(e[1], ''), artist: strOr(e[2], ''), artistId: strOpt(e[3]), isPlayer: e[4] === 1, releaseId: strOpt(e[5]),
  }));
  type PrevStat = { pos: number; peak: number; weeks: number; units: number };
  const weekCount = r.uvar();
  const out: RegionChartSnapshot[] = [];
  let prevById = new Map<string, PrevStat>();
  for (let wi = 0; wi < weekCount; wi++) {
    const absWeek = r.uvar(); const wk = r.uvar(); const count = r.uvar();
    const entries: RegionChartEntry[] = new Array(count);
    const nowById = new Map<string, PrevStat>();
    let prevEnt = 0;
    for (let i = 0; i < count; i++) {
      const pos = i + 1;
      const code = r.uvar();
      const cont = (code & 1) === 1;
      const zd = Math.floor(code / 2);
      const ent = prevEnt + (zd % 2 === 0 ? zd / 2 : -(zd + 1) / 2);
      prevEnt = ent;
      const m = metas[ent];
      if (!m) throw new Error('archive bad entity index ' + ent);
      let lastPos: number | null, peak: number, weeks: number, units: number;
      if (cont) {
        const prevPos = r.uvar();
        const ud = r.ivar();
        const prev = prevById.get(m.id);
        if (!prev) throw new Error('archive continuation without previous week');
        lastPos = prevPos; peak = Math.min(prev.peak, pos); weeks = prev.weeks + 1; units = prev.units + ud;
      } else {
        const lp = r.uvar();
        lastPos = lp > 0 ? lp : null; peak = r.uvar(); weeks = r.uvar(); units = r.uvar();
      }
      const gv = r.uvar(); const av = r.uvar();
      entries[i] = {
        pos, id: m.id, title: m.title, artist: m.artist, artistId: m.artistId, isPlayer: m.isPlayer, releaseId: m.releaseId,
        units, lastPos, peak, weeks, regionId, kind,
        gross: gv > 0 ? gv - 1 : undefined, attendance: av > 0 ? av - 1 : undefined,
      };
      nowById.set(m.id, { pos, peak, weeks, units });
    }
    prevById = nowById;
    out.push({ regionId, kind, absWeek, year, week: wk, entries });
  }
  return out;
}
