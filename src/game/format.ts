/* 纯格式化工具（不依赖 React / DOM，可在 Node 测试里直接导入） */

/** 榜单点数显示：完整整数 + 千分位（Billboard Hot 100 / 200 点数量级，如 35,420），绝不用 K/M 缩写 */
export function fmtPoints(n: number): string {
  if (!Number.isFinite(n)) return '0';
  return Math.round(n).toLocaleString('en-US');
}
