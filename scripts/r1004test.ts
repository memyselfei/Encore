/* r100.4 销量进修：单曲生命周期写实校准（大热单曲 / 逆袭慢热 / 大牌普通单曲 / 粉丝空降 / 病毒新人 / 电台慢热） */
import {
  singleEraRetention, singleWeek2Factor, singleLifecycleInfo, singleLifecycleMult, singleTailAgeMult,
} from '../src/game/singlelife';

let fails = 0, oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { if (cond) oks++; else fails++; console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`); };

const appealHigh = Math.pow(92 / 72, 2.1); // 质量 92/抓耳 94 级 ≈ 1.68
const appealMid = Math.pow(80 / 72, 2.1);  // 80/80 ≈ 1.25
const appealLow = Math.pow(65 / 72, 2.1);  // 65/65 ≈ 0.80
const base = { wk: 0, year: 2020, appealIdx: appealMid, slowburn: false, diehardRatio: 0.25, hook: 80, quality: 80, viralPush: false };
const mult = (o: Partial<typeof base>) => singleLifecycleMult({ ...base, ...o });
const seq = (o: Partial<typeof base>, n = 20) => Array.from({ length: n }, (_, wk) => mult({ ...o, wk }));

// 1) 年代留存与次周回落：流媒体时代 > 实体/电台时代；数字下载时代普通单曲衰减最快、顶流大热可长跑；同年代高口碑 > 低口碑
{
  const r20 = singleEraRetention(2020, appealMid), r08 = singleEraRetention(2008, appealMid), r95 = singleEraRetention(1995, appealMid);
  const rLow = singleEraRetention(2020, appealLow), rHigh = singleEraRetention(2020, appealHigh);
  check('周留存有界（0.77–0.98），高质量 ≥ 中等 ≥ 低质量', rLow < r20 && r20 <= rHigh && rHigh <= 0.98 && rLow >= 0.77, { rLow: +rLow.toFixed(3), r20: +r20.toFixed(3), rHigh: +rHigh.toFixed(3) });
  const r20low = singleEraRetention(2020, appealLow), r95low = singleEraRetention(1995, appealLow), r08low = singleEraRetention(2008, appealLow);
  check('普通单曲（65/65）：流媒体周留存 0.865 > 实体/电台 0.828 > 数字下载 0.82', r20low > r95low && r95low > r08low, { r20low, r95low, r08low });
  const w20 = singleWeek2Factor(2020, appealMid), w08 = singleWeek2Factor(2008, appealMid), w95 = singleWeek2Factor(1995, appealMid);
  check('次周回落：流媒体最平（mid 0.92 > 1995 0.83）；数字下载普通单曲最低（65/65 仅 0.60）；低口碑回落更狠',
    w20 > w95 && w08 > w95 && singleWeek2Factor(2008, appealLow) <= 0.62 && singleWeek2Factor(2020, appealLow) < singleWeek2Factor(2020, appealHigh),
    { w20: +w20.toFixed(3), w08: +w08.toFixed(3), w95: +w95.toFixed(3), low08: singleWeek2Factor(2008, appealLow), low20: singleWeek2Factor(2020, appealLow) });
  check('2008–2012 数字下载顶流大热可长跑：高口碑留存 ≥ 0.97、次周 ≥ 0.90（校准 2012 强艺人 5–8M）', singleEraRetention(2008, appealHigh) >= 0.97 && singleWeek2Factor(2008, appealHigh) >= 0.9,
    { r: singleEraRetention(2008, appealHigh), w2: +singleWeek2Factor(2008, appealHigh).toFixed(3) });
}

// 2) 大热单曲：首周略低、2–4 周后仍保持高位（高质量长尾缓慢回落），无粉丝空降时 W2 仍约 0.9×W1
{
  const s = seq({ appealIdx: appealHigh, hook: 94, quality: 92 }, 26);
  const peak = Math.max(...s), pi = s.indexOf(peak);
  check('大热单曲：W2/W1 ≥ 0.85、W4/W1 ≥ 0.6、W13/W1 ≥ 0.2、W26 仍 > 0（缓慢长尾）',
    s[1] / s[0] >= 0.85 && s[3] / s[0] >= 0.6 && s[12] / s[0] >= 0.2 && s[25] > 0, { w2: +(s[1] / s[0]).toFixed(2), w4: +(s[3] / s[0]).toFixed(2), w13: +(s[12] / s[0]).toFixed(2), w26: +s[25].toFixed(3) });
  check('大热单曲：峰值不晚于第 4 周（无 slowburn / 无病毒爬坡）', pi <= 3, { peakIdx: pi });
}

// 3) 大牌普通单曲：首周靠基本盘，次周起更快回落，13 周后累计远低于同年代大热单曲
{
  const good = seq({ appealIdx: appealHigh, hook: 94, quality: 92 }, 26).reduce((a, b) => a + b, 0);
  const bad = seq({ appealIdx: appealLow, hook: 65, quality: 65 }, 26).reduce((a, b) => a + b, 0);
  const s = seq({ appealIdx: appealLow, hook: 65, quality: 65 }, 13);
  check('普通单曲（65/65）：W2/W1 ≤ 0.80、W4/W1 ≤ 0.62、W13 ≤ 0.2×W1（快速走弱）',
    s[1] / s[0] <= 0.8 && s[3] / s[0] <= 0.62 && s[12] <= 0.2 * s[0], { w2: +(s[1] / s[0]).toFixed(2), w4: +(s[3] / s[0]).toFixed(2), w13: +(s[12] / s[0]).toFixed(3) });
  check('普通单曲 26 周形状总和 < 大热单曲的 55%', bad < 0.55 * good, { bad: +bad.toFixed(2), good: +good.toFixed(2), ratio: +(bad / good).toFixed(2) });
}

// 4) 慢热型：首周压低，第 4–18 周持续爬坡见顶，长尾明显厚于同口碑无慢热版
{
  const s = seq({ slowburn: true, appealIdx: appealMid, hook: 88, quality: 88 }, 30);
  const n = seq({ slowburn: false, appealIdx: appealMid, hook: 88, quality: 88 }, 30);
  const peak = Math.max(...s), pi = s.indexOf(peak);
  check('慢热型：首周倍率 ≤ 0.55，前 10 周逐周不降（持续发酵）', s[0] <= 0.55 && s.slice(0, 11).every((v, i, a) => i === 0 || v >= a[i - 1]), { w1: +s[0].toFixed(2) });
  check('慢热型：峰值出现在第 10–19 周且 ≥ 2.2× 首周', pi >= 9 && pi <= 18 && peak / s[0] >= 2.2, { peakIdx: pi, ratio: +(peak / s[0]).toFixed(2) });
  check('慢热型：第 26 周 > 同口碑无慢热版第 26 周（长尾更厚）', s[25] > n[25] * 1.3, { slow: +s[25].toFixed(2), normal: +n[25].toFixed(2) });
}

// 5) 粉丝空降：死忠占比 ≥ 0.35 时首周冲高、次周明显回落（相对普通衰减再降 ≥ 25%），且不拖长尾
{
  const plain = mult({ wk: 0, diehardRatio: 0.25, appealIdx: appealMid });
  const f1 = mult({ wk: 0, diehardRatio: 0.35, appealIdx: appealMid });
  const info1 = singleLifecycleInfo({ ...base, wk: 1, diehardRatio: 0.35 });
  const infoPlain = singleLifecycleInfo({ ...base, wk: 1, diehardRatio: 0.25 });
  check('死忠占比 0.25 不触发空降；0.35 触发（强度 > 0.5）', singleLifecycleInfo({ ...base, diehardRatio: 0.25 }).fanBurst === 0 && info1.fanBurst > 0.5, { fanBurst: info1.fanBurst });
  check('粉丝空降：首周倍率提升 ≥ 25%，次周乘数 ≤ 0.7（再叠加首周预售回落，实际 W2/W1 约 0.5）', f1 / plain >= 1.25 && info1.mult / infoPlain.mult <= 0.7, { w1Boost: +(f1 / plain).toFixed(2), w2Ratio: +(info1.mult / infoPlain.mult).toFixed(2) });
  const fanTail = mult({ wk: 26, diehardRatio: 0.35, appealIdx: appealMid });
  const plainTail = mult({ wk: 26, diehardRatio: 0.25, appealIdx: appealMid });
  check('粉丝空降：第 26 周明显低于普通回落曲线（不拖长尾）', fanTail < plainTail * 0.75, { fanTail: +fanTail.toFixed(3), plainTail: +plainTail.toFixed(3) });
}

// 6) 病毒新人：仅流媒体时代 + 高抓耳（≥85）+ TikTok/创作者推动触发，第 3–5 周冲高后较快回落
{
  const v = singleLifecycleInfo({ ...base, wk: 3, year: 2020, hook: 93, quality: 84, viralPush: true });
  const s = seq({ year: 2020, hook: 93, quality: 84, viralPush: true, appealIdx: Math.pow(86 / 72, 2.1) }, 26);
  const peak = Math.max(...s), pi = s.indexOf(peak);
  check('病毒爆款触发条件：2020 + viralPush + 抓耳 93 → 强度 > 0.8；1995 或未推 TikTok 不触发',
    v.viralStrength > 0.8 && singleLifecycleInfo({ ...base, year: 1995, hook: 93, viralPush: true }).viralStrength === 0 && singleLifecycleInfo({ ...base, year: 2020, hook: 93, viralPush: false }).viralStrength === 0,
    { viralStrength: v.viralStrength });
  check('病毒爆款：首周压低（≤ 0.75）、峰值在第 3–5 周且 ≥ 1.5× 首周、第 13 周 ≤ 0.75× 峰值、第 26 周 ≤ 0.25× 峰值',
    s[0] <= 0.75 && pi >= 2 && pi <= 4 && peak / s[0] >= 1.5 && s[12] <= 0.75 * peak && s[25] <= 0.25 * peak,
    { w1: +s[0].toFixed(2), peakIdx: pi, peakRatio: +(peak / s[0]).toFixed(2), w13: +(s[12] / peak).toFixed(2), w26: +(s[25] / peak).toFixed(2) });
}

// 7) 目录/歌单长尾随歌龄缓慢衰减：0.985^周，慢热型前期随发酵逐步打开
{
  const t0 = singleTailAgeMult(0, false), t52 = singleTailAgeMult(52, false), t104 = singleTailAgeMult(104, false);
  check('目录长尾年龄衰减：W1 = 1 > W52 > W104 > 0（0.985^周，非恒定平台）', t0 === 1 && t52 < 1 && t52 > 0.4 && t104 < t52 && t104 > 0.15, { t52: +t52.toFixed(3), t104: +t104.toFixed(3) });
  check('慢热型歌单长尾：早期逐步打开（W13 > 普通目录），后期同样衰减（W104 < W13）', singleTailAgeMult(13, true) > singleTailAgeMult(13, false) && singleTailAgeMult(104, true) < singleTailAgeMult(13, true),
    { w13: +singleTailAgeMult(13, true).toFixed(3), w104: +singleTailAgeMult(104, true).toFixed(3) });
}

console.log(`\n==== r100.4 单曲生命周期（销量进修）结果：${oks} PASS / ${fails} FAIL ====`);
if (fails > 0) process.exit(1);
