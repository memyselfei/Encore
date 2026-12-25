/* r66 回归：艺人粉丝热度 / 销量基本盘 / 电台联动
 * 1) audienceSignalFor：流媒体 / 电台听众 / 销量相对年代典型热单的触达信号；空值=0、随各指标单调上升、有上限
 * 2) releaseWeeklyFanRate：新增真实听众触达项——同样热度下，有真实听众的歌涨粉显著高于零触达；冷门低热仍掉粉；缺省参数保持 r58/r64 兼容
 * 3) fanPresaleBoost：死忠越多首周销量基本盘越强；首周显著高于普通周；实体时代首周 > 流媒体时代
 * 4) nextArtistBuzz：在宣热作（heat 高）托底艺人话题度，无热作自然衰减；不会无脑冲到 100
 * 5) 电台 callout：延续 r65 纯函数边界（正/负/封杀），并与 r66 热度/口碑方向一致 */
import { audienceSignalFor, fanPresaleBoost, releaseWeeklyFanRate, releaseRadioRepDelta } from '../src/game/releases';
import { nextArtistBuzz } from '../src/game/sim';
import { collapseRankTokens } from '../src/game/chartformat';
import { refsFor } from '../src/game/eras';
import type { Artist } from '../src/game/types';

let fails = 0; let oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => {
  if (cond) oks++; else fails++;
  console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`);
};
const near = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) <= eps;

/* ============================== 1) audienceSignalFor ============================== */
{
  const r20 = refsFor(2020), r95 = refsFor(1995);
  const zero = audienceSignalFor(2020, 0, 0, 0);
  const hit20 = audienceSignalFor(2020, r20.streamsRaw * 1e6 * 0.5, r20.airplay * 0.6, r20.sales * 0.5 * 0.4);
  const mid20 = audienceSignalFor(2020, r20.streamsRaw * 1e6 * 0.08, r20.airplay * 0.1, r20.sales * 0.5 * 0.2);
  const hit95 = audienceSignalFor(1995, 0, r95.airplay * 0.5, r95.sales * 0.3);
  const huge = audienceSignalFor(2020, 9e9, 999, 9e6);
  check('audienceSignalFor：零触达=0；热门单曲显著高于普通单曲；各指标单调且有上限 1.6', zero === 0 && hit20 > mid20 && mid20 > 0 && hit95 > 0 && huge <= 1.6 && hit20 <= 1.6, { zero, mid20: +mid20.toFixed(3), hit20: +hit20.toFixed(3), hit95: +hit95.toFixed(3), huge });
  check('流媒体时代流媒体触达有效、1995 年流媒体不算（只有电台/销量）', audienceSignalFor(2020, 40e6, 0, 0) > 0 && audienceSignalFor(1995, 40e6, 0, 0) === 0, { s20: audienceSignalFor(2020, 40e6, 0, 0), s95: audienceSignalFor(1995, 40e6, 0, 0) });
}

/* ============================== 2) releaseWeeklyFanRate 听众触达 ============================== */
{
  const r = refsFor(2020);
  const base = { fansPct: 0.02, heat: 72, chartPos: null, inCycle: true, fanGrowthMod: 1 };
  const noAud = releaseWeeklyFanRate({ ...base });
  const withAud = releaseWeeklyFanRate({ ...base, year: 2020, streams: r.streamsRaw * 1e6 * 0.3, airplay: r.airplay * 0.35, units: 25000 });
  const hitAud = releaseWeeklyFanRate({ ...base, year: 2020, streams: r.streamsRaw * 1e6 * 0.7, airplay: r.airplay * 0.7, units: 80000 });
  check('真实听众触达（流媒体/电台/销量）让同热度作品涨粉显著提高；触达越高涨粉越多（封顶 3%）', withAud > noAud * 1.3 && hitAud > withAud && hitAud <= 0.03, { noAud: +noAud.toFixed(5), withAud: +withAud.toFixed(5), hitAud: +hitAud.toFixed(5) });
  const cold = releaseWeeklyFanRate({ fansPct: 0, heat: 15, chartPos: null, year: 2020, streams: 50000, airplay: 0.05, units: 100 });
  check('冷门低热低触达作品仍然掉粉（新公式不是无条件涨粉）', cold < 0, { cold });
  const oldCompat = releaseWeeklyFanRate({ fansPct: 0.047, inCycle: true, heat: 70, chartPos: 8 });
  check('旧调用签名（不传 year/触达）保持原有公式行为（r58/r64 兼容）', oldCompat > 0.01 && oldCompat < 0.03, { oldCompat });
  const cap = releaseWeeklyFanRate({ fansPct: 99, heat: 150, chartPos: 1, year: 2020, streams: 9e9, airplay: 999, units: 9e6 });
  check('单周涨粉硬上限 3% 仍有效（任何触达/宣传叠加都不越界）', near(cap, 0.03), { cap });
}

/* ============================== 3) fanPresaleBoost 首周基本盘 ============================== */
{
  const small = { fans: 60_000, diehardFans: 8_000 } as Pick<Artist, 'fans' | 'diehardFans'>;
  const big = { fans: 5_000_000, diehardFans: 1_200_000 } as Pick<Artist, 'fans' | 'diehardFans'>;
  const bSmall = fanPresaleBoost(small, 1995, 0, true), bBig = fanPresaleBoost(big, 1995, 0, true), bBigLater = fanPresaleBoost(big, 1995, 5, true);
  const bBig20 = fanPresaleBoost(big, 2020, 0, true), bSingle95 = fanPresaleBoost(big, 1995, 0, false), bSingle20 = fanPresaleBoost(big, 2020, 0, false);
  check('粉丝预售基本盘：小粉丝盘首周几乎无加成；大死忠盘首周明显更高（实体时代专辑最高约 +34%）', bSmall < 1.03 && bBig > 1.3 && bBig <= 1.341, { bSmall: +bSmall.toFixed(3), bBig: +bBig.toFixed(3) });
  check('首周加成显著高于普通周（普通周只保留温和基本盘）', bBig > bBigLater + 0.2 && bBigLater > 1.03 && bBigLater < 1.07, { bBig: +bBig.toFixed(3), bBigLater: +bBigLater.toFixed(3) });
  check('流媒体时代首周粉丝基本盘低于实体时代（专辑/单曲），但仍随死忠盘增长', bBig20 < bBig && bBig20 > 1.15 && bSingle95 > bSingle20 && bSingle20 > 1.1, { bBig20: +bBig20.toFixed(3), bSingle95: +bSingle95.toFixed(3), bSingle20: +bSingle20.toFixed(3) });
}

/* ============================== 4) nextArtistBuzz 艺人话题度 ============================== */
{
  let hot = 10, cold = 10;
  for (let i = 0; i < 40; i++) { hot = nextArtistBuzz(hot, 88, 1); cold = nextArtistBuzz(cold, 25, 1); }
  const randomHot = nextArtistBuzz(50, 60, 0.01);
  const randomNone = nextArtistBuzz(50, 60, 0.5);
  check('在宣热作（heat 88）连续托底 40 周后艺人话题度稳定在约 25+，无热作（heat 25）则衰减到接近 0', hot > 24 && hot < 32 && cold < 1, { hot: +hot.toFixed(1), cold: +cold.toFixed(3) });
  check('热作退热后不会锁死：热度降到 25 时同一函数会把 30 的话题度逐步衰减；小概率话题事件 +1.2（确定性掷骰）', (() => { let b = 50; for (let i = 0; i < 30; i++) b = nextArtistBuzz(b, 25, 1); return b < 3; })() && randomHot > randomNone + 1.19, { randomHot, randomNone });
}

/* ============================== 5) 电台 callout 与 radioRep（r65→r66 连续性） ============================== */
{
  const good = releaseRadioRepDelta({ kind: 'single', weeksSinceRelease: 1, radioMomentum: 0.4, heat: 55, banned: false, quality: 80, hook: 82 });
  const bad = releaseRadioRepDelta({ kind: 'single', weeksSinceRelease: 1, radioMomentum: 0.4, heat: 55, banned: false, quality: 38, hook: 40 });
  check('r66 电台 callout 延续：高质量抓耳热单 callout 正反馈，低质强推负反馈', good > 0.1 && bad < 0, { good, bad });
}

/* ============================== 6) 走势 OUT 不重复合并 ============================== */
{
  const a = collapseRankTokens([2, 3, null, null, null, 5, undefined, '', 'OUT', 7]);
  const b = collapseRankTokens([null, null]);
  check('collapseRankTokens：连续未上榜合并为单个 OUT（不再显示 OUT×N；含 null/undefined/空串/OUT），count 仍记录连续周数，不连续 OUT 分开计数', a.map((x) => x.text).join('-') === '2-3-OUT-5-OUT-7' && b.length === 1 && b[0].text === 'OUT' && b[0].count === 2 && a[2].start === 2 && a[2].count === 3 && !a[0].out && a[2].out, { a: a.map((x) => x.text), b: b.map((x) => x.text) });
}

console.log(fails === 0 ? `\nR66 AUDIT PASS (${oks} checks)` : `\nR66 AUDIT FAIL (${fails} failed / ${oks} ok)`);
process.exit(fails ? 1 : 0);
