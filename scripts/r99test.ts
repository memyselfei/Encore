/* r99：每年专辑/单曲市场销量波动 + 当红 Feat. 合作加成（One Sweet Day 效应：销量不一定高，但电台/流媒体/榜单点数强） */
import { newGame } from '../src/game/sim';
import { annualMarketVariation, hotFeatBoost } from '../src/game/eras';
import { listenerFatigueMult } from '../src/game/releases';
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
console.log(`\n==== r99 结果：${oks} PASS / ${fails} FAIL ====`);
if (fails > 0) process.exit(1);
