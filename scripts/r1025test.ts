/* r1025：1999–2003 美国实体单曲崩盘——默认 airplay-only 可冲冠；手动实体只留小众收藏盘；海外实体市场不被一刀切拖垮。 */
import { refsFor, buildPointsBreakdown, suggestFormats, formatDemand } from '../src/game/eras';
import { regionSalesCap, regionSingleRadioEraMult, usPhysicalSingleEraMult, REGIONS } from '../src/game/global';

let fails = 0, oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => {
  if (cond) oks++; else fails++;
  console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`);
};

/* 1) 参考量级：00 年代前期美国实体单曲参考周销压到极低，电台参考听众仍维持冠军量级。 */
const refs = {
  1999: refsFor(1999),
  2000: refsFor(2000),
  2001: refsFor(2001),
  2002: refsFor(2002),
  2003: refsFor(2003),
  2004: refsFor(2004),
};
check('2000–2003 美国单曲参考周销低于 3.5 万（实体盘近乎停发；2004 数字下载过渡回升）',
  refs[2000].sales <= 35_000 && refs[2001].sales <= 20_000 && refs[2002].sales <= 14_000 && refs[2003].sales <= 10_000 && refs[2004].sales >= 60_000,
  Object.fromEntries(Object.entries(refs).map(([y, r]) => [y, Math.round(r.sales)])));

/* 2) 榜单点数：无实体单位时，榜单点数只能来自电台；airplay-only 强电台歌可以排冠军。 */
for (const year of [1999, 2000, 2001, 2002, 2003]) {
  const airOnly = buildPointsBreakdown({ units: 0, airplay: refs[year].airplay, jukebox: 0, streamsPaid: 0, streamsAd: 0, streamsProgrammed: 0, streamsVideo: 0, streamsTotal: 0, streamsWeighted: 0 } as any, year);
  const salesPart = airOnly.breakdown.find((b) => b.key === 'sales');
  const airPart = airOnly.breakdown.find((b) => b.key === 'airplay');
  check(`${year} airplay-only：销量点为 0，电台点 > 0`,
    (salesPart?.points ?? 0) === 0 && (airPart?.points ?? 0) > 0 && airOnly.points > 0,
    { points: Math.round(airOnly.points), air: Math.round(airPart?.points ?? 0) });
}

/* 3) 默认格式：2001–2003 不自动勾选实体单曲；实体格式需求压到接近地板。 */
for (const year of [2000, 2001, 2002, 2003]) {
  const defaults = suggestFormats('single', year);
  check(`${year} 默认不自动推荐实体单曲（airplay-only 或数字格式）`, defaults.every((f) => f === 'digitalSingle'), { defaults });
  check(`${year} CD 单曲需求 ≤ 0.10，磁带单曲不可用`,
    formatDemand('cdsingle', year) <= 0.1 && formatDemand('cassingle', year) <= 0.03,
    { cd: +formatDemand('cdsingle', year).toFixed(3), tape: +formatDemand('cassingle', year).toFixed(3) });
}

/* 4) 实体崩盘倍率压实体单位；海外 1999–2004 仍由本地倍率保护，2005 后回归 1。 */
check('美国实体单曲崩盘倍率：2001 ≈0.24、2003 ≈0.12，2005 回归 1',
  usPhysicalSingleEraMult(2001) < 0.3 && usPhysicalSingleEraMult(2003) < 0.15 && usPhysicalSingleEraMult(2005) === 1,
  { y2001: +usPhysicalSingleEraMult(2001).toFixed(2), y2003: +usPhysicalSingleEraMult(2003).toFixed(2), y2005: usPhysicalSingleEraMult(2005) });
check('海外电台时代实体倍率仍保护英/欧/日，美国始终 1',
  regionSingleRadioEraMult('uk', 2002) > 5 && regionSingleRadioEraMult('europe', 2002) > 3 && regionSingleRadioEraMult('japan', 2003) > 5 && regionSingleRadioEraMult('us', 2002) === 1,
  { uk: regionSingleRadioEraMult('uk', 2002), eu: regionSingleRadioEraMult('europe', 2002), jp: regionSingleRadioEraMult('japan', 2003) });

/* 5) 累计上限：美国 2000–2003 实体单曲上限压到几十万以内，不再出现 65 万–90 万的实体冠军盘。 */
const caps = [1999, 2000, 2001, 2002, 2003, 2004].map((y) => [y, regionSalesCap('us', 'single', y)] as const);
check('美国电台时代单曲上限：1999 80 万 → 2003 8 万 → 2004 数字过渡 65 万',
  regionSalesCap('us', 'single', 1999) === 800_000 && regionSalesCap('us', 'single', 2000) === 350_000 &&
  regionSalesCap('us', 'single', 2001) === 180_000 && regionSalesCap('us', 'single', 2002) === 120_000 &&
  regionSalesCap('us', 'single', 2003) === 80_000 && regionSalesCap('us', 'single', 2004) === 650_000,
  Object.fromEntries(caps.map(([y, v]) => [y, v])));

/* 6) 专辑曲线同样是全局口径：抽查跨年代 × 全市场专辑参考量与累计上限均为正，不做玩家/对手单边分支。 */
const albumCheckYears = [1958, 1972, 1984, 1995, 1999, 2002, 2008, 2013, 2020, 2026];
const albumGlobals = albumCheckYears.every((y) => refsFor(y).album > 0 && REGIONS.every((r) => regionSalesCap(r.id, 'album', y) > 0));
check('1958–2026 专辑参考量与各市场专辑上限均为正，专辑曲线全局复用',
  albumGlobals, { years: albumCheckYears.length, markets: REGIONS.length });

console.log(`\n==== r1025 实体单曲崩盘校准结果：${oks} PASS / ${fails} FAIL ====`);
if (fails > 0) process.exit(1);
