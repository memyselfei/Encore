/* r66：走势名次序列格式化工具（纯函数）——连续未上榜合并为单个 OUT×N，避免逐周重复 OUT */
export interface CollapsedRankToken { text: string; out: boolean; count: number; start: number }

export function collapseRankTokens(tokens: (number | string | null | undefined)[], format?: (v: number | string) => string): CollapsedRankToken[] {
  const out: CollapsedRankToken[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    const isOut = t == null || t === '' || t === 'OUT';
    if (isOut) {
      if (out.length && out[out.length - 1].out) {
        const prev = out[out.length - 1];
        prev.count += 1;
        prev.text = `OUT×${prev.count}`;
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
