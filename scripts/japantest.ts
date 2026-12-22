/* r64 日本市场 / Oricon 实体榜 / 卖气测试
 * r64 已彻底删除日本企划与连发企划：不再有 japanPlans / renpatsu / japanWorkPool；
 * 保留日本市场（Oricon 纯实体、卖气 baiqi、精选热卖伤卖气、日本营销/巡演/分公司）与现场/混音专辑引擎。 */
import { newGame, advanceWeek } from '../src/game/sim';
import { demandForType } from '../src/game/artists';
import { signArtistAction, createProjectAction, setAutoProduceBudget, releaseSingleAction, releaseAlbumAction, startTourAction, createLiveAlbumFromTourAction } from '../src/game/actions';
import { defaultTourParams } from '../src/game/tours';
import { japanBaiqiOf } from '../src/game/regioncharts';

let fails = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { console.log(`${cond ? 'OK ' : 'FAIL'} ${name}${extra !== undefined ? ' :: ' + JSON.stringify(extra) : ''}`); if (!cond) fails++; };
const d = newGame({ companyName: '日本市场测试', color: '#333333', logo: 0, startYear: 1995, difficulty: 'sandbox', seed: 88 });
d.label.cash += 20_000_000;
const cand = d.scoutPool[0];
const base = demandForType(cand, 'full360');
check('签约', signArtistAction(d, cand.id, { ...base, advance: Math.round(base.advance * 1.5 / 500) * 500 }).ok);
const artist = d.artists[0];
const mk = (kind: 'single' | 'album' | 'remix', trackCount = 6) => createProjectAction(d, {
  artistId: artist.id, type: kind === 'single' ? 'single' : 'album', variant: kind === 'remix' ? 'remix' : undefined,
  genre: 'pop', theme: '爱情', producerId: d.producers[0].id, studioTier: 0, ghostWriter: false, approach: 'standard',
  trackCount: kind === 'single' ? 1 : trackCount, explicitPlan: 'clean', autoRelease: false,
});

// 1) 旧存档残留 japanPlans / renpatsu 字段被忽略（不报错、不再产生日本企划行为）
(d as any).japanPlans = [{ id: 'legacy', artistId: artist.id, items: [], active: true }];
(d as any).renpatsu = [{ artistId: artist.id, count: 2, milestonesHit: [] }];
advanceWeek(d);
check('旧存档 japanPlans / renpatsu 字段安全忽略（无 JapanPlan 相关新闻/错误）', !d.news.some((n) => /日本企划|连发企划/.test(n.title)), { news: d.news.slice(0, 3).map((n) => n.title) });
check('新存档状态不再创建 japanPlans / renpatsu', (() => { const fresh = newGame({ companyName: 'fresh', color: '#333', logo: 0, startYear: 1995, difficulty: 'sandbox', seed: 881 }); return (fresh as any).japanPlans === undefined && (fresh as any).renpatsu === undefined; })());

// 2) 单曲 + 专辑正常发行（含日本实体市场）
const pSingle = mk('single').projectId!;
for (let i = 0; i < 20 && d.projects.find((p) => p.id === pSingle)!.status === 'recording'; i++) advanceWeek(d);
const tSingle = d.projects.find((p) => p.id === pSingle)!.tracks[0].id;
const sr = releaseSingleAction(d, pSingle, tSingle, { formats: ['cdsingle'], overseasRegions: ['japan'], streaming: false } as never);
check('单曲发行', sr.ok, sr.error);

const pAlbum = mk('album', 6).projectId!;
for (let i = 0; i < 30 && d.projects.find((p) => p.id === pAlbum)!.status === 'recording'; i++) advanceWeek(d);
const ar = releaseAlbumAction(d, pAlbum, { formats: ['cdAlbum'], overseasRegions: ['japan'], streaming: false } as never);
check('专辑发行（含日本实体）', ar.ok, ar.error);
const albumRel = d.releases.find((r) => r.projectId === pAlbum);
for (let i = 0; i < 4; i++) advanceWeek(d);
const jpUnits = albumRel?.regionCumUnits?.japan ?? albumRel?.regionWeekly?.units?.japan ?? 0;
check('日本市场销量照常结算（Oricon 实体口径，无独立日本企划也可卖）', jpUnits > 0, { jpUnits: Math.round(jpUnits), total: Math.round(albumRel?.totalUnits ?? 0) });

// 3) 现场专辑：必须来自真实巡演录制场
const blindLive = createProjectAction(d, { artistId: artist.id, type: 'album', variant: 'live', genre: 'pop', theme: '爱情', producerId: d.producers[0].id, studioTier: 0, ghostWriter: false, approach: 'standard', trackCount: 8, explicitPlan: 'clean', autoRelease: false } as never);
check('无巡演不能凭空录制现场专辑', !blindLive.ok, blindLive.error);
artist.fame = Math.max(artist.fame, 50); artist.fans = Math.max(artist.fans, 300000);
const tp = defaultTourParams(d, artist, 'theater');
const tr = startTourAction(d, { ...tp, productionLevel: 5, rehearsalWeeks: 0, totalDates: 4, vocalMode: 'live', recordedShowIndex: 1, dvdTier: 2 } as never);
check('巡演开跑', tr.ok, tr.error);
for (let i = 0; i < 12; i++) {
  const tour = d.tours.find((t) => t.artistId === artist.id);
  if (tour?.showLogs?.some((g) => g.dateIndex === 1)) break;
  advanceWeek(d);
}
const tour1 = d.tours.find((t) => t.artistId === artist.id)!;
const liveRes = createLiveAlbumFromTourAction(d, tour1.id, { title: '巡演现场实录' });
check('现场专辑只能由巡演录制场制作', liveRes.ok && !!liveRes.projectId, liveRes.error ?? liveRes.message);
const pLive = liveRes.projectId!;
const liveProj = d.projects.find((p) => p.id === pLive)!;
check('现场专辑企划带 variant=live 且曲目来自录制场', liveProj?.variant === 'live' && liveProj.tracks.length >= 8 && liveProj.sourceTourId === tour1.id, { tracks: liveProj?.tracks.length, venue: liveProj?.venue });
check('同轮巡演只能制作一次现场专辑', !createLiveAlbumFromTourAction(d, tour1.id, {}).ok);

// 4) 混音专辑：只重混已发行旧歌（不再有连发队列）
const pRemix = mk('remix', 6).projectId!;
check('混音专辑企划带 variant=remix', d.projects.find((p) => p.id === pRemix)?.variant === 'remix');
for (let i = 0; i < 30 && d.projects.find((p) => p.id === pRemix)!.status === 'recording'; i++) advanceWeek(d);
const remixProj = d.projects.find((p) => p.id === pRemix)!;
check('混音专辑曲目全部是旧歌的 Mix 版本', remixProj.tracks.length >= 5 && remixProj.tracks.every((t) => /\((Club Mix|Extended Mix|Radio Edit|Dub Mix|12" Version|Dance Remix|House Remix|Groove Mix|Instrumental|Acoustic Remix)\)/.test(t.title)), { n: remixProj.tracks.length });
check('混音专辑没有凭空写新歌', remixProj.tracks.every((t) => t.note.includes('重混自')), { note0: remixProj.tracks[0]?.note });

// 5) 卖气字段与预算/想法字段仍正常
check('日本卖气字段存在且范围 0–100', typeof japanBaiqiOf(artist) === 'number' && japanBaiqiOf(artist) >= 0 && japanBaiqiOf(artist) <= 100, { baiqi: japanBaiqiOf(artist) });
setAutoProduceBudget(d, 123000);
check('经理人企划预算可设置', d.automation.autoProduceBudget === 123000);
check('艺人想法字段存在', d.artists[0].prefs != null && d.artists[0].prefs!.openChosen !== undefined);
console.log(fails === 0 ? '\nALL PASS' : `\n${fails} FAILED`);
process.exit(fails === 0 ? 0 : 1);
