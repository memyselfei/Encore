/* r68 回归：英国 Official Charts 真实规则（Official Charts Company 官方规则 / 历史公告）
 * 1) 历史折算时间线：2014-07 音频流 100:1；2017-01 统一 150:1；2018-07 视频流 + 付费 100 / 广告 600；ACR 2017-07 起（150→300；2018-07 起 200/1200）
 * 2) 折算纯函数：SCR/ACR 流媒体单位换算、ACR 只减半流媒体贡献（销量照计）
 * 3) ACR 状态机：满 9 周最早第 10 周、连续 3 周为负且低于大盘、此前 ACR 保持、3 年内涨超大盘 25 个百分点重置、>3 年自动 ACR（旧作/圣诞例外）
 * 4) 主艺人单周 3 首上限（2017-07-07 起，feat. 次要艺人不占主艺人名额）
 * 5) 专辑 SEA-2：最高 16 首（至少 7 首；5–6 首须全曲目有播放）、前 2 首中和为其余均值、总流 /1,000；2023-01 起视频流同权
 * 6) 区域榜引擎集成：2019 年实际推进 14 周，UK 单曲榜无 NaN、单艺人 ≤3 首、meta 记录原始单位与 ACR 状态 */
import { newGame, advanceWeek } from '../src/game/sim';
import {
  ukSingleScrFor, ukSingleAcrFor, ukSingleArtistCapFor, ukFormatCapFor, ukAlbumStreamRuleFor,
  ukSingleStreamShareFor, ukAlbumStreamShareFor, ukStreamingUnits, ukAcrApply, ukAcrAdjustedUnits,
  ukApplyArtistCap, ukUpdateAcrState, ukAlbumSea2AdjustedUnits, ukAlbumSea2StreamUnits, ukChartRulesNote,
} from '../src/game/ukcharts';

let fails = 0; let oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => {
  if (cond) oks++; else fails++;
  console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`);
};
const near = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) <= eps;

/* ============================== 1) 时间线：SCR / ACR / 主艺人上限 / 实体格式 / 专辑 SEA-2 ============================== */
{
  const p13 = ukSingleScrFor(2013), p14a = ukSingleScrFor(2014, 26), p14b = ukSingleScrFor(2014, 27);
  const p16 = ukSingleScrFor(2016), p17 = ukSingleScrFor(2017), p18a = ukSingleScrFor(2018, 26), p18b = ukSingleScrFor(2018, 27), p26 = ukSingleScrFor(2026);
  check('单曲 SCR 时间线：2014-07-06 前不计流媒体；2014-07 起统一 100 流=1；2017-01 改统一 150:1；2018-07-06 起分付费 100 / 广告 600 流=1',
    p13.premium === null && p14a.premium === null && p14b.premium === 100 && p14b.unified && p16.premium === 100
    && p17.premium === 150 && p17.unified && p18a.premium === 150 && p18a.unified
    && p18b.premium === 100 && p18b.adFunded === 600 && !p18b.unified && p26.premium === 100 && p26.adFunded === 600,
    { p13, p14b, p17, p18a, p18b });

  const a17a = ukSingleAcrFor(2017, 26), a17b = ukSingleAcrFor(2017, 27), a18a = ukSingleAcrFor(2018, 26), a18b = ukSingleAcrFor(2018, 27);
  check('单曲 ACR 时间线：2017-07-07 前未启用；2017-07 起统一 300 流=1（原 150）；2018-07-06 起付费 200 / 广告 1,200 流=1',
    !a17a.enabled && a17b.enabled && a17b.premium === 300 && a17b.unified
    && a18a.enabled && a18a.premium === 300 && a18b.enabled && a18b.premium === 200 && a18b.adFunded === 1200 && !a18b.unified,
    { a17a, a17b, a18b });

  check('主艺人单周 3 首上限自 2017-07-07（第 27 周近似）起：2017 W26=无、W27=3、2026=3',
    ukSingleArtistCapFor(2017, 26) === null && ukSingleArtistCapFor(2017, 27) === 3 && ukSingleArtistCapFor(2026) === 3,
    [ukSingleArtistCapFor(2017, 26), ukSingleArtistCapFor(2017, 27), ukSingleArtistCapFor(2026)]);
  check('实体单曲计榜格式历史：1990 前 5 → 1991 起 4 → 1995-04-02 起 3（1995+ 3）',
    ukFormatCapFor(1990) === 5 && ukFormatCapFor(1991) === 4 && ukFormatCapFor(1994) === 4 && ukFormatCapFor(1995) === 3 && ukFormatCapFor(2020) === 3,
    [1990, 1991, 1994, 1995, 2020].map((y) => ukFormatCapFor(y)));

  const al14 = ukAlbumStreamRuleFor(2014), al15 = ukAlbumStreamRuleFor(2015), al22 = ukAlbumStreamRuleFor(2022), al23 = ukAlbumStreamRuleFor(2023);
  check('专辑 SEA-2 时间线：2014 不计流媒体；2015-03 起音频流（16 首/中和前 2/至少 7 首/1,000 流=1 张）；2023-01 起官方视频流同权',
    !al14.sea2 && al15.audio && al15.sea2 && !al15.video && al15.ratio === 1000 && al15.topTracks === 16 && al15.neutralisedTracks === 2 && al15.minTracks === 7
    && !al22.video && al23.audio && al23.video && al23.sea2,
    { al14, al15, al23 });
}

/* ============================== 2) SCR / ACR 折算纯函数 ============================== */
{
  const noStream = ukStreamingUnits(1000, 1000, ukSingleScrFor(2013));
  const y14 = ukStreamingUnits(100, 0, ukSingleScrFor(2014, 27));
  const y17 = ukStreamingUnits(300, 0, ukSingleScrFor(2017));
  const scr = ukSingleScrFor(2026), acr = ukSingleAcrFor(2026);
  const scrMix = ukStreamingUnits(100, 600, scr), acrMix = ukStreamingUnits(100, 600, acr);
  const zero = ukStreamingUnits(NaN, -50, scr), huge = ukStreamingUnits(0, 0, acr);
  check('SCR 流媒体换算：2014 前不计流媒体（null）；2014 的 100 流=1；2017 统一 150 后 300 流=2；2018+ 100 付费 + 600 广告=2',
    noStream === null && near(y14 as number, 1) && near(y17 as number, 2) && near(scrMix, 2) && near(scrMix, scrMix),
    { noStream, y14, y17, scrMix });
  check('ACR 同一组流（100 付费 + 600 广告）从 2 单位降到 1 单位（流媒体贡献减半，且只影响流媒体部分）；NaN/负值安全',
    near(acrMix, 1) && near(scrMix, acrMix * 2) && zero === 0 && huge === 0 && !Number.isNaN(zero),
    { scrMix, acrMix, zero });

  const adjNo = ukAcrApply(1000, 0.8, false), adjAcr = ukAcrApply(1000, 0.8, true);
  check('ACR 不是把总销量减半：流媒体占比 0.8 时 1000 单位只降到 1000×(1−0.8×0.5)=600；销量部分 200 仍保留',
    near(adjNo, 1000) && near(adjAcr, 600) && adjAcr > 500,
    { adjNo, adjAcr });
  const share2017 = ukSingleStreamShareFor(2017), share2020 = ukSingleStreamShareFor(2020), share2026 = ukSingleStreamShareFor(2026);
  check('ACR 年代调整：2017+ 流媒体占比 0.78→0.90 递增；2016 前 ACR=true 也不生效；异常占比安全',
    share2017 === 0.78 && share2020 === 0.89 && share2026 === 0.9
    && near(ukAcrAdjustedUnits(1000, 2016, true), 1000) && near(ukAcrAdjustedUnits(1000, 2026, true), 550)
    && ukAcrApply(1000, NaN, true) === 1000 && ukAcrAdjustedUnits(1000, 2026, false) === 1000,
    { share2017, share2020, share2026, adj2026: ukAcrAdjustedUnits(1000, 2026, true) });
}

/* ============================== 3) ACR 状态机 ============================== */
{
  const base = {
    year: 2020, weeksOnChart: 10, prevUnits: 100, currentUnits: 90, marketWow: -0.05,
    prevDeclineStreak: 2, prevAcr: false, ageWeeks: 20, isHoliday: false,
  };
  const before = ukUpdateAcrState({ ...base, year: 2017, week: 26 });
  const week9 = ukUpdateAcrState({ ...base, weeksOnChart: 9 });
  const week10 = ukUpdateAcrState({ ...base, weeksOnChart: 10 });
  check('ACR 启用前不触发（2017 W26）；在榜第 9 周即使连续 3 周下滑也不触发（最早第 10 周）；第 10 周连续 3 周下滑触发',
    !before.acr && before.reason === 'before-acr' && !week9.acr && week9.declineStreak === 3
    && week10.acr && week10.reason === 'acr-decline' && week10.declineStreak === 3,
    { before: before.reason, week9: [week9.acr, week9.declineStreak], week10: [week10.acr, week10.reason] });

  const carry = ukUpdateAcrState({ ...base, weeksOnChart: 10, prevDeclineStreak: 3, currentUnits: 100, marketWow: 0 });
  check('前一周已连续 3 周下滑但停在第 9 周：第 10 周即使本周未继续下滑也进入 ACR（补足 9 周门槛）',
    carry.acr && carry.reason === 'acr-decline', { acr: carry.acr, reason: carry.reason, wow: carry.wow });

  const aboveMarket = ukUpdateAcrState({ ...base, currentUnits: 96, marketWow: -0.05, prevDeclineStreak: 2 });
  const positive = ukUpdateAcrState({ ...base, currentUnits: 101, marketWow: -0.05, prevDeclineStreak: 2 });
  const belowNegMarket = ukUpdateAcrState({ ...base, currentUnits: 90, marketWow: -0.02, prevDeclineStreak: 2 });
  check('下滑必须同时满足“周环比为负”且“低于流媒体大盘变化”：-4% vs 大盘 -5% 不算下滑；+1% 不算；-10% vs -2% 才算',
    !aboveMarket.acr && aboveMarket.declineStreak === 0 && !positive.acr && positive.declineStreak === 0
    && belowNegMarket.acr && belowNegMarket.declineStreak === 3,
    { above: [aboveMarket.declined, aboveMarket.declineStreak], positive: [positive.declined, positive.declineStreak], below: [belowNegMarket.declined, belowNegMarket.acr] });

  const persist = ukUpdateAcrState({ ...base, prevAcr: true, prevDeclineStreak: 0, currentUnits: 95, marketWow: -0.03 });
  const reset3y = ukUpdateAcrState({ ...base, prevAcr: true, prevDeclineStreak: 0, prevUnits: 100, currentUnits: 130, marketWow: 0.05, ageWeeks: 156 });
  const noReset = ukUpdateAcrState({ ...base, prevAcr: true, prevDeclineStreak: 0, prevUnits: 100, currentUnits: 125, marketWow: 0.05, ageWeeks: 20 });
  check('ACR 状态会保持，不会因一周未下滑自动回 SCR；3 年内周涨幅超大盘 25 个百分点（如 +30% vs +5%）才自动重置，20pp 不够',
    persist.acr && persist.reason === 'acr-persist' && !reset3y.acr && reset3y.reset && reset3y.reason === 'reset'
    && !noReset.acr === false && noReset.reset === false && noReset.acr,
    { persist: persist.reason, reset3y: [reset3y.acr, reset3y.reset], noReset: [noReset.acr, noReset.reset] });

  const oldAuto = ukUpdateAcrState({ ...base, weeksOnChart: 1, prevUnits: null, prevDeclineStreak: 0, ageWeeks: 157 });
  const exactly3y = ukUpdateAcrState({ ...base, weeksOnChart: 1, prevUnits: null, prevDeclineStreak: 0, ageWeeks: 156 });
  const oldHoliday = ukUpdateAcrState({ ...base, prevAcr: true, prevDeclineStreak: 0, prevUnits: 100, currentUnits: 200, marketWow: 0, ageWeeks: 300, isHoliday: true, oldResetEligible: true });
  const oldEligible = ukUpdateAcrState({ ...base, prevAcr: true, prevDeclineStreak: 0, prevUnits: 100, currentUnits: 130, marketWow: 0, ageWeeks: 300, isHoliday: false, oldResetEligible: true });
  const oldNotEligible = ukUpdateAcrState({ ...base, prevAcr: true, prevDeclineStreak: 0, prevUnits: 100, currentUnits: 130, marketWow: 0, ageWeeks: 300, isHoliday: false });
  check('超过 3 年（>156 周）自动 ACR（恰好 156 周不自动）；圣诞老歌不可走旧作重置；非圣诞旧作须满足 3 年未进榜（oldResetEligible）才可重置',
    oldAuto.acr && oldAuto.reason === 'acr-older-3y' && !exactly3y.acr
    && oldHoliday.acr && !oldHoliday.reset && oldEligible.reset && !oldEligible.acr && oldNotEligible.acr && !oldNotEligible.reset,
    { oldAuto: [oldAuto.acr, oldAuto.reason], oldHoliday: [oldHoliday.acr, oldHoliday.reset], oldEligible: [oldEligible.acr, oldEligible.reset], oldNotEligible: [oldNotEligible.acr, oldNotEligible.reset] });
}

/* ============================== 4) 主艺人单周 3 首上限 ============================== */
{
  const items = [
    { id: 'a1', artistId: 'A', artist: '甲' }, { id: 'b1', artistId: 'B', artist: '乙' },
    { id: 'a2', artistId: 'A', artist: '甲' }, { id: 'a3', artistId: 'A', artist: '甲' },
    { id: 'b2', artistId: 'B', artist: '乙' }, { id: 'a4', artistId: 'A', artist: '甲' },
    { id: 'b3', artistId: 'B', artist: '乙' }, { id: 'b4', artistId: 'B', artist: '乙' }, { id: 'c1', artistId: 'C', artist: '丙' },
  ];
  const kept = ukApplyArtistCap(items, 3);
  const counts = new Map<string, number>();
  for (const k of kept) counts.set(k.artistId!, (counts.get(k.artistId!) ?? 0) + 1);
  check('主艺人 3 首上限：A/B 各保留前 3 首、第 4 首截掉，C 保留；保持榜分降序输入顺序',
    kept.map((x) => x.id).join(',') === 'a1,b1,a2,a3,b2,b3,c1' && counts.get('A') === 3 && counts.get('B') === 3 && counts.get('C') === 1,
    { kept: kept.map((x) => x.id) });
  const fallback = ukApplyArtistCap([{ artist: '无ID', id: '1' }, { artist: '无ID', id: '2' }, { artist: '无ID', id: '3' }, { artist: '无ID', id: '4' }], 3);
  check('无 artistId 时按 artist 名回退计数；cap=null（2017-07-07 前）不限制',
    fallback.length === 3 && ukApplyArtistCap(items, null).length === items.length && ukApplyArtistCap(items, 3).length === 7,
    { fallback: fallback.map((x) => x.id), noCap: ukApplyArtistCap(items, null).length });
}

/* ============================== 5) 专辑 SEA-2 官方公式与游戏建模 ============================== */
{
  const equal = ukAlbumSea2StreamUnits(Array(16).fill(1000));
  const concentrated = ukAlbumSea2StreamUnits([10000, 8000, ...Array(14).fill(1000)]);
  const five = ukAlbumSea2StreamUnits(Array(5).fill(100));
  const sixWithZero = ukAlbumSea2StreamUnits([100, 100, 100, 100, 100, 0]);
  const sixAllPos = ukAlbumSea2StreamUnits(Array(6).fill(100));
  const four = ukAlbumSea2StreamUnits(Array(4).fill(100));
  check('SEA-2 精确公式：16 首均等=16 张（不改变）；[10000,8000,14×1000] 前两首中和为 1000 均值 → 16 张（原 32 张的 50%），中和 2 首/计 16 首',
    equal.applied && near(equal.streamUnits, 16) && equal.countedTracks === 16 && equal.neutralisedTracks === 2
    && near(concentrated.streamUnits, 16) && concentrated.countedTracks === 16 && concentrated.neutralisedTracks === 2,
    { equal: equal.streamUnits, concentrated: concentrated.streamUnits, counted: concentrated.countedTracks });
  check('SEA-2 曲目数门槛：至少 7 首可流媒体曲目；5–6 首专辑须 100% 曲目有播放才计入（5 首全正=计入、6 首含 0=不计入、6 首全正=计入、4 首=不计入）',
    five.applied && sixAllPos.applied && near(sixAllPos.streamUnits, 0.6) && !sixWithZero.applied && sixWithZero.streamUnits === 0 && !four.applied,
    { five: [five.applied, five.streamUnits], sixZero: [sixWithZero.applied, sixWithZero.streamUnits], sixPos: [sixAllPos.applied, sixAllPos.streamUnits], four: four.applied });

  const zeroStreams = ukAlbumSea2StreamUnits([10000, 5000, 1000, 1000, 1000, 1000, 0]);
  check('SEA-2 零播放曲目不计入均值（9.2）：7 首中 1 首 0 播放时按其余 6 首正播放计，前两首中和为其余均值 1000 → 6 张',
    zeroStreams.applied && near(zeroStreams.streamUnits, 6) && zeroStreams.countedTracks === 6 && zeroStreams.neutralisedTracks === 2,
    { streamUnits: zeroStreams.streamUnits, counted: zeroStreams.countedTracks });
  const moreThan16 = ukAlbumSea2StreamUnits(Array(20).fill(500));
  check('SEA-2 只取流媒体最高的前 16 首：20 首均 500 → 计 16 首 = 8 张',
    moreThan16.countedTracks === 16 && near(moreThan16.streamUnits, 8), { counted: moreThan16.countedTracks, units: moreThan16.streamUnits });

  const album2014 = ukAlbumSea2AdjustedUnits(1000, 2014, 0.5);
  const album2020 = ukAlbumSea2AdjustedUnits(1000, 2020, 0.7);
  const album2020No = ukAlbumSea2AdjustedUnits(1000, 2020, 1);
  const badFactor = ukAlbumSea2AdjustedUnits(1000, 2020, NaN);
  check('游戏 SEA-2 建模只作用于流媒体部分：2014 前无影响；2020 流媒体占比 0.73、热单中和因子 0.7 → 1000×(1−0.73×0.3)=781；因子 1 不扣；NaN 安全',
    album2014 === 1000 && near(album2020, 781) && album2020No === 1000 && near(badFactor, 1000)
    && ukAlbumStreamShareFor(2014) === 0 && ukAlbumStreamShareFor(2020) === 0.73 && ukAlbumStreamShareFor(2026) === 0.9,
    { album2014, album2020, album2020No, badFactor });
}

/* ============================== 6) 规则说明文案 ============================== */
{
  const n1990 = ukChartRulesNote(1990), n2014 = ukChartRulesNote(2014), n2015 = ukChartRulesNote(2015);
  const n2017 = ukChartRulesNote(2017), n2018 = ukChartRulesNote(2018), n2020 = ukChartRulesNote(2020), n2023 = ukChartRulesNote(2023);
  check('规则文案按年代：1990 实体格式 5 个；2014 标明 2014-07-06 音频流；2015 标明 2015-03 专辑 SEA-2；2017 标明 ACR 与主艺人 3 首上限',
    n1990.includes('实体单曲计榜格式上限 5') && n1990.includes('流媒体不计')
    && n2014.includes('2014-07-06') && n2014.includes('100 流')
    && n2015.includes('2015-03') && n2015.includes('SEA-2') && n2015.includes('1,000')
    && n2017.includes('2017-07-07') && n2017.includes('最多 3 首') && n2017.includes('ACR'),
    { n1990, n2014: n2014.slice(0, 80), n2015: n2015.slice(0, 80), n2017: n2017.slice(0, 90) });
  check('规则文案现行口径：2018 标明 2018-07-06 付费 100/广告 600；2020/2023 含 ACR 200/1,200、25 个百分点、超过 3 年自动 ACR、专辑 SEA-2、2023 视频流同权',
    n2018.includes('2018-07-06') && n2018.includes('600') && n2020.includes('ACR') && n2020.includes('200') && n2020.includes('1,200')
    && n2020.includes('25 个百分点') && n2020.includes('超过 3 年自动 ACR') && n2020.includes('SEA-2') && n2020.includes('1,000')
    && n2023.includes('2023-01') && n2023.includes('视频流同权'),
    { n2020: n2020.slice(0, 160), n2023: n2023.slice(0, 160) });
}

/* ============================== 7) 引擎集成：2019 年实际推进 14 周 ============================== */
{
  const d = newGame({ companyName: 'r68 UK', color: '#333333', logo: 0, startYear: 2019, difficulty: 'sandbox', seed: 6801 });
  for (let i = 0; i < 14; i++) advanceWeek(d);
  const snaps = (d.regionCharts ?? []).filter((x) => x.regionId === 'uk' && x.kind === 'single');
  const latest = snaps[snaps.length - 1];
  const counts = new Map<string, number>();
  for (const e of latest?.entries ?? []) {
    const k = e.artistId || e.artist;
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  const maxPerArtist = Math.max(0, ...counts.values());
  const finiteUnits = (latest?.entries ?? []).every((e) => Number.isFinite(e.units) && e.units >= 0);
  const meta = d.regionChartsMeta ?? {};
  const ukKeys = Object.keys(meta).filter((k) => k.startsWith('uk:single:'));
  const metaHasUnits = ukKeys.some((k) => typeof meta[k].units === 'number' && Number.isFinite(meta[k].units));
  const metaHasAcr = ukKeys.some((k) => typeof meta[k].ukAcr === 'boolean');
  check('2019 年推进 14 周：UK 单曲榜快照存在、榜分有限无 NaN、同一主艺人 ≤3 首；meta 记录原始单位 units 与 ACR 状态（r68）',
    snaps.length >= 10 && !!latest && latest.entries.length > 0 && finiteUnits && maxPerArtist <= 3 && metaHasUnits && metaHasAcr,
    { snaps: snaps.length, entries: latest?.entries.length, maxPerArtist, metaKeys: ukKeys.length, metaHasUnits, metaHasAcr });
}

console.log(fails === 0 ? `\nR68 AUDIT PASS (${oks} checks)` : `\nR68 AUDIT FAIL (${fails} failed / ${oks} ok)`);
process.exit(fails ? 1 : 0);
