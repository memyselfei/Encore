/* r96 回归：全市场按年代销量上限 + 2000s 市场衰退 + 艺人嗓音状况（倒嗓 / 半开麦保嗓 / 巡演与现场专辑联动）+ 专辑曲目在榜明细 */
import { newGame } from '../src/game/sim';
import { regionSalesCap, regionScale } from '../src/game/global';
import { ensureVocalCondition, vocalStateInfo, vocalLiveModifier, weeklyVocalDrift } from '../src/game/vocal';
import { hasCondition } from '../src/game/conditions';
import { albumTrackChartRows } from '../src/game/era';
import type { Artist, GameState, Release } from '../src/game/types';

let fails = 0, oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { if (cond) oks++; else fails++; console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`); };
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

/* ============================== 1) 全市场按年代销量上限 ============================== */
{
  const markets = ['us', 'uk', 'europe', 'japan', 'korea', 'latam', 'anz'] as const;
  const vals = markets.map((m) => ({ m, a1995: regionSalesCap(m, 'album', 1995), a2024: regionSalesCap(m, 'album', 2024), s2000: regionSalesCap(m, 'single', 2000), s2024: regionSalesCap(m, 'single', 2024) }));
  check('七大市场（美/英/欧/日/韩/拉美/澳新）都有专辑与单曲销量上限，且全部 >0、随年代变化（不是固定常数）',
    vals.every((v) => v.a1995 > 0 && v.a2024 > 0 && v.s2000 > 0 && v.s2024 > 0 && (v.a1995 !== v.a2024 || v.s2000 !== v.s2024)),
    vals);
  check('日本上限：1998 CD 黄金期 8.6M（宇多田 First Love 级，不可能卖到 1000 万张），2005 280 万、2015 后 200 万（Snow Man 年榜 158.5 万 / 初周 139.5 万）；单曲 1998 320 万（百万实体）→ 2010s 后 200 万（AKB/Snow Man 头部约 150–190 万）',
    regionSalesCap('japan', 'album', 1998) === 8_600_000 && regionSalesCap('japan', 'album', 1998) < 10_000_000
    && regionSalesCap('japan', 'album', 2005) === 2_800_000 && regionSalesCap('japan', 'album', 2015) <= 2_100_000
    && regionSalesCap('japan', 'single', 1998) === 3_200_000 && regionSalesCap('japan', 'single', 2015) === 2_000_000,
    { jp98: regionSalesCap('japan', 'album', 1998), jp05: regionSalesCap('japan', 'album', 2005), jp15: regionSalesCap('japan', 'album', 2015), s98: regionSalesCap('japan', 'single', 1998), s15: regionSalesCap('japan', 'single', 2015) });
  check('美国：Eagles 时代 1976 峰值 40M、2000 22M → 2025 约 1467 万 / 2026 1500 万；英国 Queen 级 820 万（2025，OCC 2026 实售 780 万）；韩国 Circle 实体复兴 2023 700 万 vs 2012 55 万（Super Junior 年榜 35.6 万）；欧洲 2000 1200 万 → 2025 650 万',
    regionSalesCap('us', 'album', 1976) === 40_000_000 && regionSalesCap('us', 'album', 2000) === 22_000_000 && regionSalesCap('us', 'album', 2025) === 14_666_667
    && regionSalesCap('uk', 'album', 2025) === 8_200_000 && regionSalesCap('korea', 'album', 2023) === 7_000_000 && regionSalesCap('korea', 'album', 2012) === 550_000
    && regionSalesCap('europe', 'album', 2000) === 12_000_000 && regionSalesCap('europe', 'album', 2025) === 6_500_000,
    { us76: regionSalesCap('us', 'album', 1976), us00: regionSalesCap('us', 'album', 2000), us25: regionSalesCap('us', 'album', 2025), k12: regionSalesCap('korea', 'album', 2012), k23: regionSalesCap('korea', 'album', 2023), eu00: regionSalesCap('europe', 'album', 2000), eu25: regionSalesCap('europe', 'album', 2025) });
  check('电台时代物理单曲上限低（绝不千万）：美国 1999 80 万 → 2003 8 万（2004 为数字下载过渡口径 65 万，实体格式需求仍接近地板）；英国 1999 200 万 → 2004 130 万；欧洲 1999 320 万 → 2004 110 万；全球任何市场 1999–2004 单曲上限均 < 4M',
    regionSalesCap('us', 'single', 1999) === 800_000 && regionSalesCap('us', 'single', 2003) === 80_000 && regionSalesCap('us', 'single', 2004) === 650_000
    && regionSalesCap('uk', 'single', 1999) === 2_000_000 && regionSalesCap('uk', 'single', 2004) === 1_300_000
    && regionSalesCap('europe', 'single', 1999) === 3_200_000 && regionSalesCap('europe', 'single', 2004) === 1_100_000
    && markets.every((m) => [1999, 2000, 2001, 2002, 2003, 2004].every((y) => regionSalesCap(m, 'single', y) < 4_000_000)),
    { us99: regionSalesCap('us', 'single', 1999), us03: regionSalesCap('us', 'single', 2003), us04: regionSalesCap('us', 'single', 2004), uk99: regionSalesCap('uk', 'single', 1999), eu99: regionSalesCap('europe', 'single', 1999) });
  check('2000s 后半实体市场衰退已落入市场系数：日本 1998 0.34 → 2008 0.20 → 2015 0.155；英国 2000 0.24 → 2012 0.15；欧洲 2000 0.58 → 2012 0.39；拉美 2008 0.07 → 2020 0.14（流媒体回弹）；韩国 2000 0.018 → 2023 0.15（实体复兴）',
    regionScale('japan', 1998) > regionScale('japan', 2008) && regionScale('japan', 2008) > regionScale('japan', 2015)
    && regionScale('uk', 2000) > regionScale('uk', 2012) && regionScale('europe', 2000) > regionScale('europe', 2012)
    && regionScale('latam', 2008) < regionScale('latam', 2020) && regionScale('korea', 2000) < regionScale('korea', 2023),
    { jp: [regionScale('japan', 1998), regionScale('japan', 2008), regionScale('japan', 2015)], uk: [regionScale('uk', 2000), regionScale('uk', 2012)], eu: [regionScale('europe', 2000), regionScale('europe', 2012)], latam: [regionScale('latam', 2008), regionScale('latam', 2020)], kr: [regionScale('korea', 2000), regionScale('korea', 2023)] });
}

/* ============================== 2) 嗓音状况：初始化 / 倒嗓 / 保嗓 / 休养恢复 ============================== */
{
  const s = newGame({ companyName: 'r96-vocal', color: '#333333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 9601 });
  const young: any = clone(s.scoutPool[0].artist); young.age = 24; young.vocalCondition = undefined; young.stress = 20;
  const old: any = clone(s.scoutPool[0].artist); old.age = 45; old.vocalCondition = undefined; old.stress = 20;
  const vy = ensureVocalCondition(young), vo = ensureVocalCondition(old);
  check('嗓音状况纳入艺人档案：旧存档缺省按年龄/压力初始化（24 岁高、45 岁低），显式数值保留', vy > vo && vy >= 80 && vo < 65 && (() => { young.vocalCondition = 77; return ensureVocalCondition(young) === 77; })(), { vy, vo });

  // 坏习惯 + 密集全开麦巡演 → 加速倒嗓；半开麦 / 预录保嗓；休养恢复
  const make = (patch: Partial<Artist> = {}) => { const a: any = clone(s.scoutPool[0].artist); a.id = 'a_voc'; a.age = 40; a.vocalCondition = 50; a.assignment = 'promo'; a.tourId = null; a.conditions = []; a.stress = 40; Object.assign(a, patch); return a as Artist; };
  const fakeTours = (mode: 'live' | 'half' | 'lipsync') => [{ id: 't_voc', status: 'active', vocalMode: mode, showLogs: new Array(24).fill({}) }];
  const liveA = make({ tourId: 't_voc' });
  const restA = make({ assignment: 'rest' });
  const badA = make();
  badA.conditions = [{ id: 'addiction', name: '药物成瘾', icon: '', tone: 'bad', chronic: true, sinceAbsWeek: 0 } as any, { id: 'alcohol', name: '酗酒', icon: '', tone: 'bad', chronic: true, sinceAbsWeek: 0 } as any, { id: 'insomnia', name: '失眠', icon: '', tone: 'bad', chronic: true, sinceAbsWeek: 0 } as any];
  const sLive = { ...s, tours: fakeTours('live') as any }; const sHalf = { ...s, tours: fakeTours('half') as any }; const sLip = { ...s, tours: fakeTours('lipsync') as any };
  const dLive = weeklyVocalDrift(sLive as GameState, liveA);
  const dHalf = weeklyVocalDrift(sHalf as GameState, make({ tourId: 't_voc' }));
  const dLip = weeklyVocalDrift(sLip as GameState, make({ tourId: 't_voc' }));
  const dRest = weeklyVocalDrift(s as GameState, restA);
  const dBad = weeklyVocalDrift(s as GameState, badA);
  check('倒嗓诱因：密集全开麦巡演（每周 −0.4 级）比半开麦 / 预录更伤嗓；吸毒 + 酗酒 + 失眠不规律作息加速下降；休息 / 长假恢复',
    dLive.delta < dHalf.delta && dHalf.delta < dLip.delta && dLip.delta < 0.06 && dRest.delta > 0.1 && dBad.delta < dRest.delta - 0.6 && dBad.delta < 0,
    { live: +dLive.delta.toFixed(3), half: +dHalf.delta.toFixed(3), lip: +dLip.delta.toFixed(3), rest: +dRest.delta.toFixed(3), bad: +dBad.delta.toFixed(3) });

  // 倒嗓至 32 以下触发声带受损
  const falling = make({ vocalCondition: 32.4, assignment: 'promo', tourId: 't_voc', conditions: [{ id: 'addiction', name: '', icon: '', tone: 'bad', chronic: true, sinceAbsWeek: 0 } as any] });
  const df = weeklyVocalDrift(sLive as GameState, falling);
  check('倒嗓触发：长期压榨降至 32 以下自动获得「声带受损」条件（可休养 / 戒断 / 声带手术治疗），并只触发一次',
    df.damagedNow && hasCondition(falling, 'vocal_damage') && (falling.vocalCondition ?? 100) < 32, { after: falling.vocalCondition, damagedNow: df.damagedNow });

  // 演出姿态修正：倒嗓全开麦重罚、半开麦 / 预录保底；健康全开麦有加分
  const lowA = make({ vocalCondition: 25 }); const highA = make({ vocalCondition: 86 });
  const lowLive = vocalLiveModifier(lowA, 'live'), lowHalf = vocalLiveModifier(lowA, 'half'), highLive = vocalLiveModifier(highA, 'live');
  check('现场联动：倒嗓（25）全开麦评分重罚（≤−11）且票房需求 ×0.76；改半开麦只扣 3 分、需求保持 ≥0.93（Celine / Madonna 式保嗓），预录需求 ≥0.95；健康全开麦 +2 分 / 需求 ×1.04',
    lowLive.ratingMod <= -11 && lowLive.demandMult < 0.8 && lowHalf.ratingMod === -3 && lowHalf.demandMult >= 0.93 && highLive.ratingMod === 2 && highLive.demandMult > 1 && highLive.ratingMod > lowLive.ratingMod,
    { lowLive, lowHalf, lip: vocalLiveModifier(lowA, 'lipsync'), highLive });
  check('嗓音档案状态文案：≥80 清亮 / ≥62 良好 / ≥45 疲劳 / ≥30 倒嗓边缘 / <30 严重倒嗓',
    vocalStateInfo(make({ vocalCondition: 85 })).label === '嗓音清亮' && vocalStateInfo(make({ vocalCondition: 70 })).label === '状态良好'
    && vocalStateInfo(make({ vocalCondition: 50 })).label === '略有疲劳' && vocalStateInfo(make({ vocalCondition: 35 })).label === '倒嗓边缘' && vocalStateInfo(make({ vocalCondition: 20 })).label === '严重倒嗓',
    [85, 70, 50, 35, 20].map((v) => vocalStateInfo(make({ vocalCondition: v })).label));
}

/* ============================== 3) 专辑内每首歌的在榜 / peak / 在榜周数（自行入榜不列入发行栏） ============================== */
{
  const s = newGame({ companyName: 'r96-albumtrack', color: '#333333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 9602 });
  s.releases = [];
  const proj: any = { id: 'p_trk', artistId: 'a_trk', type: 'album', title: '曲目页专辑', genre: 'pop', status: 'released', tracks: [1, 2, 3].map((i) => ({ id: 't' + i, title: '歌' + i, trackNo: i })) };
  s.projects.push(proj);
  const alb: any = { id: 'alb_trk', kind: 'album', projectId: proj.id, artistId: 'a_trk', title: '曲目页专辑', launched: true, releaseAbsWeek: 0, releaseYear: 2020, albumCutChart: { t2: { lastPos: null, peak: 12, weeks: 4, prevPoints: 10, totalPoints: 120 } } };
  const single: any = { id: 's_trk1', kind: 'single', projectId: proj.id, trackIds: ['t1'], artistId: 'a_trk', title: '歌1', launched: true, peakSingle: 5, lastSinglePos: 8, weeksOnChart: 10, recurrent: false, chartRun: [{ absWeek: 1, pos: 9 }, { absWeek: 2, pos: 8 }], totalPoints: 500 };
  s.releases.push(alb, single);
  const rows = albumTrackChartRows(s, alb);
  check('专辑页曲目榜单明细：正式单曲（歌1）当前 #8 / 最高 #5 / 在榜 10 周 / 近期走势 #9→#8；自行入榜收录曲（歌2）当前未在榜 / 最高 #12 / 在榜 4 周；未入榜歌3 显示未入榜',
    rows.length === 3 && rows[0].source === 'single' && rows[0].lastPos === 8 && rows[0].peak === 5 && rows[0].weeks === 10 && rows[0].run.join(',') === '9,8'
    && rows[1].source === 'cut' && rows[1].lastPos === null && rows[1].peak === 12 && rows[1].weeks === 4 && rows[1].releaseId === undefined && rows[2].source === null && rows[2].peak === null && rows[2].weeks === 0,
    rows);
  check('自行入榜的专辑收录曲不产生 Release 对象（不在发行栏），只存在于专辑 albumCutChart 与榜单行中', s.releases.filter((r: Release) => r.kind === 'single').length === 1 && s.releases.some((r: Release) => r.id === 'alb_trk'), { singleCount: s.releases.filter((r: Release) => r.kind === 'single').length });
}

console.log(`\n==== r96 结果：${oks} PASS / ${fails} FAIL ====`);
if (fails > 0) process.exit(1);
