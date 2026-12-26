/* 纯格式化工具（不依赖 React / DOM，可在 Node 测试里直接导入） */

/** 紧凑数字显示（Talk of the Charts 表格口径）：≥10 亿 b、≥100 万 m、≥1,000 k（小写单位，保留 1 位小数）；<1,000 取整 */
export function fmtCompact(n: number, digits = 1): string {
  if (!Number.isFinite(n)) return '0';
  const sign = n < 0 ? '-' : '';
  const v = Math.abs(n);
  if (v >= 1e9) return `${sign}${(v / 1e9).toFixed(digits)}b`;
  if (v >= 1e6) return `${sign}${(v / 1e6).toFixed(digits)}m`;
  if (v >= 1e3) return `${sign}${(v / 1e3).toFixed(digits)}k`;
  return `${sign}${Math.round(v)}`;
}

/** 榜单点数显示：Hot 100 采用百点制（冠军约 200–400 点，如 290），<1000 显示整数；≥1000 自动用 k/m 紧凑单位（如 1.2k） */
export function fmtPoints(n: number): string {
  if (!Number.isFinite(n)) return '0';
  if (Math.abs(n) >= 1000) return fmtCompact(n, 1);
  return String(Math.round(n));
}
