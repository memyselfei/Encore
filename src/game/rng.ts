/* 确定性随机数与通用工具 */

export interface Rng {
  next(): number;
  int(min: number, max: number): number; // 含两端
  range(min: number, max: number): number;
  chance(p: number): boolean;
  pick<T>(arr: readonly T[]): T;
  shuffle<T>(arr: readonly T[]): T[];
  weighted<T>(items: readonly { value: T; weight: number }[]): T;
  gauss(): number; // 标准正态
}

function core(get: () => number, set: (v: number) => void): Rng {
  const next = (): number => {
    let s = (get() + 0x6d2b79f5) | 0;
    set(s);
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const rng: Rng = {
    next,
    int: (a, b) => Math.floor(next() * (b - a + 1)) + a,
    range: (a, b) => a + next() * (b - a),
    chance: (p) => next() < p,
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    shuffle: (arr) => {
      const out = arr.slice();
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    },
    weighted: (items) => {
      let total = 0;
      for (const it of items) total += Math.max(0, it.weight);
      let r = next() * total;
      for (const it of items) {
        r -= Math.max(0, it.weight);
        if (r <= 0) return it.value;
      }
      return items[items.length - 1].value;
    },
    gauss: () => {
      let u = 0;
      let v = 0;
      while (u === 0) u = next();
      while (v === 0) v = next();
      return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
    },
  };
  return rng;
}

export function makeRng(seed: number): Rng {
  let s = (seed >>> 0) || 1;
  return core(() => s, (v) => { s = v; });
}

/** 从存档状态中取随机数（会推进 state.rngState） */
export function stateRng(state: { rngState: number }): Rng {
  return core(() => state.rngState, (v) => { state.rngState = v; });
}

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** 线性插值取曲线值（超出两端取端点值） */
export function evalCurve(points: readonly (readonly [number, number])[], x: number): number {
  if (x <= points[0][0]) return points[0][1];
  const last = points[points.length - 1];
  if (x >= last[0]) return last[1];
  for (let i = 0; i < points.length - 1; i++) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    if (x >= x0 && x <= x1) {
      if (x1 === x0) return y1;
      return lerp(y0, y1, (x - x0) / (x1 - x0));
    }
  }
  return last[1];
}

export function sum(arr: number[]): number {
  let t = 0;
  for (const v of arr) t += v;
  return t;
}

export function round(v: number, digits = 0): number {
  const m = Math.pow(10, digits);
  return Math.round(v * m) / m;
}

export function weightedPickBy<T>(rng: Rng, arr: readonly T[], weightFn: (t: T) => number): T {
  return rng.weighted(arr.map((value) => ({ value, weight: weightFn(value) })));
}
