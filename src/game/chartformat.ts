/* r66/r99：走势名次序列格式化工具（纯函数）——连续未上榜合并为单个 OUT（不显示 OUT×N，也不逐周重复），count 仍记录连续周数
 * r67：非名次序列（rank=false）缺失值只显示「—」，不折叠成 OUT（例如热度/收入等指标序列）。 */
export interface CollapsedRankToken { text: string; out: boolean; count: number; start: number }

export function collapseRankTokens(
  tokens: (number | string | null | undefined)[],
  format?: (v: number | string) => string,
  rank = true,
): CollapsedRankToken[] {
  const out: CollapsedRankToken[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    const missing = t == null || t === '';
    if (!rank) {
      if (missing) {
        out.push({ text: '—', out: false, count: 1, start: i });
      } else {
        const v = Number(t);
        const text = format ? format(t as number | string) : (Number.isFinite(v) ? String(Math.round(v)) : String(t));
        out.push({ text, out: false, count: 1, start: i });
      }
      continue;
    }
    const isOut = missing || t === 'OUT';
    if (isOut) {
      if (out.length && out[out.length - 1].out) {
        const prev = out[out.length - 1];
        prev.count += 1;
        // r99：连续 OUT 只显示一个 OUT（不再显示 OUT×N）
      } else {
        out.push({ text: 'OUT', out: true, count: 1, start: i });
      }
    } else {
      const v = Number(t);
      const text = format ? format(t as number | string) : (Number.isFinite(v) ? String(Math.round(v)) : String(t));
      out.push({ text, out: false, count: 1, start: i });
    }
  }
  return out;
}
