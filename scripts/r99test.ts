/* r99：每年专辑/单曲市场销量波动 + 当红 Feat. 合作加成（One Sweet Day 效应：销量不一定高，但电台/流媒体/榜单点数强） */
import { newGame, healStuckProjects } from '../src/game/sim';
import { annualMarketVariation, hotFeatBoost } from '../src/game/eras';
import { listenerFatigueMult } from '../src/game/releases';
import { clampRegionCumUnits, regionCapSaturation, regionSalesCap } from '../src/game/global';
let fails = 0, oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { if (cond) oks++; else fails++; console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`); };

const a1995 = annualMarketVariation(1995, 'album'), a2000 = annualMarketVariation(2000, 'album'), a2008 = annualMarketVariation(2008, 'album'), a2020 = annualMarketVariation(2020, 'album');
const s1995 = annualMarketVariation(1995, 'single'), s2000 = annualMarketVariation(2000, 'single');
check('每年专辑/单曲市场销量波动不同：1995/2000/2008/2020 专辑系数彼此不同、单曲也有独立波动；全部落在 0.84–1.14',
  a1995 !== a2000 && a2000 !== a2008 && a2008 !== a2020 && a1995 !== s1995 && a2000 !== s2000 && [a1995, a2000, a2008, a2020, s1995, s2000].every((x) => x >= 0.84 && x <= 1.14),
  { album: [a1995, a2000, a2008, a2020], single: [s1995, s2000] });

const g = newGame({ companyName: 'r99-feat', color: '#333333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 9901 });
const hot: any = JSON.parse(JSON.stringify(g.scoutPool[0].artist)); hot.id = 'a_hot99'; hot.name = '当红歌手'; hot.fame = 85; g.artists.push(hot);
const cold: any = JSON.parse(JSON.stringify(g.scoutPool[0].artist)); cold.id = 'a_cold99'; cold.name = '过气歌手'; cold.fame = 35; g.artists.push(cold);
const me: any = JSON.parse(JSON.stringify(g.scoutPool[0].artist)); me.id = 'a_me99'; me.name = '主唱';
const noFeat = hotFeatBoost(g, me, { feat: undefined } as any, 1995);
const hotFeat = hotFeatBoost(g, me, { feat: { name: '当红歌手', artistId: 'a_hot99', bonusQ: 2, bonusH: 2, fee: 20000 } } as any, 1995);
const coldFeat = hotFeatBoost(g, me, { feat: { name: '过气歌手', artistId: 'a_cold99', bonusQ: 1, bonusH: 1, fee: 3000 } } as any, 1995);
const rivalHot: any = { feat: { name: '顶流对手', artistId: 'ra_live99', bonusQ: 2, bonusH: 2, fee: 0 } };
g.rivals.activeSingles.push({ id: 'rs99', artistId: 'ra_live99', ended: false } as any);
const rivalBoost = hotFeatBoost(g, me, rivalHot as any, 1995);
check('One Sweet Day 效应：Feat. 当红歌手 → 电台 ×1.22、流媒体 ×1.12、销量 ×1.00（销量不一定暴涨）；普通过气合作仅小幅电台/流媒体加成；无 Feat. 为 1',
  noFeat.radioMult === 1 && noFeat.streamMult === 1 && hotFeat.hot === true && hotFeat.radioMult === 1.22 && hotFeat.streamMult === 1.12 && hotFeat.salesMult === 1 && coldFeat.hot === false && coldFeat.radioMult < hotFeat.radioMult && coldFeat.salesMult >= 1 && rivalBoost.hot && rivalBoost.radioMult === 1.22,
  { noFeat, hotFeat, coldFeat, rivalBoost });
check('歌曲听腻退热：发行 6 周内系数 1；第 20 周高热歌曲（heat 90）系数明显下降；低热（heat 40）降得慢；最低保底 0.35（再硬的歌也会听腻）',
  listenerFatigueMult({ weeksSinceRelease: 4, heat: 95 } as any) === 1
  && listenerFatigueMult({ weeksSinceRelease: 20, heat: 90 } as any) < 0.8
  && listenerFatigueMult({ weeksSinceRelease: 20, heat: 90 } as any) < listenerFatigueMult({ weeksSinceRelease: 20, heat: 40 } as any)
  && listenerFatigueMult({ weeksSinceRelease: 100, heat: 100 } as any) >= 0.35,
  { wk4: listenerFatigueMult({ weeksSinceRelease: 4, heat: 95 } as any), wk20hot: +listenerFatigueMult({ weeksSinceRelease: 20, heat: 90 } as any).toFixed(3), wk20cool: +listenerFatigueMult({ weeksSinceRelease: 20, heat: 40 } as any).toFixed(3), floor: +listenerFatigueMult({ weeksSinceRelease: 100, heat: 100 } as any).toFixed(3) });
/* 市场累计销量：旧版英国 8800 万修复 + r100.2 达到上限后销量归零（卖到上限就卖不了了） */
{
  const ukCap97 = regionSalesCap('uk', 'album', 1997);
  const euCap97 = regionSalesCap('europe', 'album', 1997);
  const usCap97 = regionSalesCap('us', 'album', 1997);
  const clampedUk = clampRegionCumUnits(88_000_000, 'uk', 'album', 1997);
  const clampedSmall = clampRegionCumUnits(12_345, 'uk', 'album', 1997);
  const satAtCap = regionCapSaturation(ukCap97, ukCap97);
  const satOverCap = regionCapSaturation(ukCap97 * 20, ukCap97);
  const gFix = newGame({ companyName: 'r99-cap', color: '#333333', logo: 0, startYear: 1997, difficulty: 'sandbox', seed: 9902 });
  gFix.releases.push({ id: 'rel_cap99', kind: 'album', releaseYear: 1997, totalUnits: 120_000_000, history: [], regionCumUnits: { uk: 88_000_000, europe: 99_000_000 }, regionCumRevenue: {}, launched: false } as any);
  healStuckProjects(gFix);
  const fixed = gFix.releases.find((r) => r.id === 'rel_cap99')!;
  check('市场累计封顶按发行年锁定：1997 英国专辑累计 8800 万 → 归一为当年英国上限；美国累计同样封顶；旧存档读档自动修复；名义上限处温和自然饱和仍保留约 65.7% 周销量（不腰斩/硬停），远超上限（20×）后趋近 0',
    clampedUk === ukCap97 && clampedSmall === 12_345 && satAtCap > 0.63 && satAtCap < 0.68 && satOverCap < 0.001 && satOverCap < satAtCap
    && fixed.totalUnits === usCap97 && fixed.regionCumUnits!.uk === ukCap97 && fixed.regionCumUnits!.europe === euCap97,
    { ukCap97, euCap97, usCap97, clampedUk, satAtCap: +satAtCap.toFixed(4), fixedUs: fixed.totalUnits, fixedUk: fixed.regionCumUnits!.uk, fixedEu: fixed.regionCumUnits!.europe });
}
console.log(`\n==== r99 结果：${oks} PASS / ${fails} FAIL ====`);
if (fails > 0) process.exit(1);
