/* r98/r100.2：自然饱和曲线（渐近衰减，不到顶硬停）+ 市场购买力差异 */
import { regionCapSaturation, regionWeeklyCap, regionPurchasingPower, regionSalesCap } from '../src/game/global';
import { newGame } from '../src/game/sim';
import { applyAwardEffects } from '../src/game/charts';
let fails = 0, oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { if (cond) oks++; else fails++; console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`); };
const s0 = regionCapSaturation(0, 100), s50 = regionCapSaturation(50, 100), s90 = regionCapSaturation(90, 100), s100 = regionCapSaturation(100, 100), s120 = regionCapSaturation(120, 100), s150 = regionCapSaturation(150, 100), s200 = regionCapSaturation(200, 100);
check('r100.2 温和自然饱和曲线 exp(-0.42r²)，r>1 再乘绝对上限因子 (2-r)²：0%→1、50%→约 0.900、90%→约 0.712、100%→0.657、120%→0.349、150%→0.097、200%→0（2× 名义上限为绝对物理上限；0–100% 区间斜率平缓不会到顶腰斩，超过后平滑趋零）',
  s0 === 1 && Math.abs(s50 - 0.9003) < 0.002 && Math.abs(s90 - 0.7116) < 0.002 && Math.abs(s100 - 0.657) < 0.002 && Math.abs(s120 - 0.349) < 0.003 && Math.abs(s150 - 0.097) < 0.003 && s200 === 0 && s120 > s150 && s150 > 0,
  { s0, s50: +s50.toFixed(4), s90: +s90.toFixed(4), s100: +s100.toFixed(4), s120: +s120.toFixed(4), s150: +s150.toFixed(4), s200 });
{
  // 单周增幅达名义上限 10%（Δr=0.1）的极端爆款：0→120% 上限区间内饱和曲线导致的相邻周保留率始终 ≥70%（不腰斩）
  let worst = 1;
  for (let i = 1; i <= 12; i++) { const r = i * 0.1; const ratio = regionCapSaturation(r * 100, 100) / regionCapSaturation((r - 0.1) * 100, 100); if (ratio < worst) worst = ratio; }
  check('温和饱和：即使单周销量达名义上限 10%（Δr=0.1），r≤1.2 内相邻周因饱和造成的保留率始终 >70%；100%→110% 保留 74%、110%→120% 保留 72%（绝不腰斩）；绝对上限 2× 名义上限',
    worst > 0.70 && regionCapSaturation(110, 100) / regionCapSaturation(100, 100) > 0.72 && regionCapSaturation(120, 100) / regionCapSaturation(110, 100) > 0.70 && regionCapSaturation(200, 100) === 0,
    { worst: +worst.toFixed(4), r100to110: +(regionCapSaturation(110, 100) / regionCapSaturation(100, 100)).toFixed(4), r110to120: +(regionCapSaturation(120, 100) / regionCapSaturation(110, 100)).toFixed(4) });
}
const jpWkA = regionWeeklyCap('japan', 'album', 1998), jpWkS = regionWeeklyCap('japan', 'single', 1998), usWkA = regionWeeklyCap('us', 'album', 1998), ukWkA = regionWeeklyCap('uk', 'album', 1998);
check('各市场单周软顶不同（专辑 / 单曲分别不同）：1998 日本专辑周顶约 60 万级 → 可每周十几万–几十万磨 20+ 周；日本单曲 / 美国 / 英国周顶各不相同',
  jpWkA > 400_000 && jpWkA < 800_000 && jpWkA !== jpWkS && jpWkA !== usWkA && jpWkA !== ukWkA && usWkA > ukWkA,
  { jpWkA, jpWkS, usWkA, ukWkA });
const ppJp90 = regionPurchasingPower('japan', 1990), ppJp25 = regionPurchasingPower('japan', 2025), ppKr90 = regionPurchasingPower('korea', 1990), ppKr25 = regionPurchasingPower('korea', 2025), ppLat = regionPurchasingPower('latam', 2000), ppUs = regionPurchasingPower('us', 2000);
check('购买力因市场与年代而异：日本 CD 黄金期 1.05 > 2025 0.82；韩国 0.55→1.00；拉美 0.55 < 美国 1.00；七个市场最高销量与购买力均不同',
  ppJp90 > ppJp25 && ppKr90 < ppKr25 && ppLat < ppUs && ppJp90 > ppUs && regionSalesCap('japan', 'album', 1998) > regionSalesCap('uk', 'album', 1998),
  { ppJp90, ppJp25, ppKr90, ppKr25, ppLat, ppUs });
/* 奖项爆冷：口碑受损 + 粉丝流失 */
{
  const g = newGame({ companyName: 'r98-upset', color: '#333333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 9801 });
  const artist: any = JSON.parse(JSON.stringify(g.scoutPool[0].artist));
  artist.id = 'a_upset98'; artist.name = '爆冷歌手'; artist.publicRep = 60; artist.fandomRep = 60; artist.fans = 1_000_000; artist.fame = 70; artist.happiness = 70; artist.buzz = 30; artist.history = { ...artist.history, awards: 0 };
  g.artists.push(artist);
  const before = { pub: artist.publicRep, fan: artist.fandomRep, fans: artist.fans, labelFame: g.label.fame };
  applyAwardEffects(g, [{ id: 'aw_upset', body: 'grammy', bodyName: '格莱美大奖', category: '年度制作', winnerKind: 'single', winnerName: '冷门单曲', artistName: '爆冷歌手', labelId: 'PLAYER', labelName: '测试厂牌', isPlayer: true, artistId: 'a_upset98', detail: '爆冷夺冠', nominees: [], isUpset: true, seedLeader: '大热单曲' } as any]);
  check('奖项爆冷：夺冠歌手公共口碑 / 粉圈口碑净下降、核心粉丝 −6%、厂牌声望下降（但话题度上升）；新闻提示含金量争议',
    artist.publicRep < before.pub && artist.fandomRep < before.fan && artist.fans < before.fans * 0.97 && g.label.fame < before.labelFame && artist.buzz > 30 && g.news.some((n: any) => n.title.includes('爆冷争议')),
    { pub: [before.pub, artist.publicRep], fan: [before.fan, artist.fandomRep], fans: [before.fans, artist.fans], labelFame: [before.labelFame, g.label.fame], buzz: artist.buzz });
}

console.log(`\n==== r98 结果：${oks} PASS / ${fails} FAIL ====`);
if (fails > 0) process.exit(1);
