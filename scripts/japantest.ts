/* 日本连发企划 + 现场/混音专辑 + 预算/想法 引擎测试（r29：现场专辑来自巡演录制场；混音专辑重混旧歌） */
import { newGame, advanceWeek } from '../src/game/sim';
import { demandForType } from '../src/game/artists';
import { signArtistAction, createProjectAction, createJapanPlanAction, setAutoProduceBudget, releaseSingleAction, releaseAlbumAction, startTourAction, createLiveAlbumFromTourAction } from '../src/game/actions';
import { defaultTourParams } from '../src/game/tours';
import { japanWorkPool } from '../src/game/japanplan';

let fails = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { console.log(`${cond ? 'OK ' : 'FAIL'} ${name}${extra !== undefined ? ' :: ' + JSON.stringify(extra) : ''}`); if (!cond) fails++; };
const d = newGame({ companyName: '日本企划测试', color: '#333333', logo: 0, startYear: 1995, difficulty: 'sandbox', seed: 88 });
d.label.cash += 10_000_000;
const cand = d.scoutPool[0];
const base = demandForType(cand, 'full360');
check('签约', signArtistAction(d, cand.id, { ...base, advance: Math.round(base.advance * 1.5 / 500) * 500 }).ok);
const artist = d.artists[0];
const mk = (kind: 'single' | 'album' | 'remix', trackCount = 6) => {
  const res = createProjectAction(d, {
    artistId: artist.id, type: kind === 'single' ? 'single' : 'album', variant: kind === 'remix' ? 'remix' : undefined,
    genre: 'pop', theme: '爱情', producerId: d.producers[0].id, studioTier: 0, ghostWriter: false, approach: 'standard',
    trackCount: kind === 'single' ? 1 : trackCount, explicitPlan: 'clean', autoRelease: false,
  });
  return res;
};
// 1) 先发行单曲 + 专辑（旧作池）
const pSingleRes = mk('single');
const pSingle = pSingleRes.projectId!;
for (let i = 0; i < 20 && d.projects.find((p) => p.id === pSingle)!.status === 'recording'; i++) advanceWeek(d);
const tSingle = d.projects.find((p) => p.id === pSingle)!.tracks[0].id;
check('单曲发行', releaseSingleAction(d, pSingle, tSingle, {} as never).ok);
advanceWeek(d);
const pAlbumRes = mk('album', 6);
const pAlbum = pAlbumRes.projectId!;
for (let i = 0; i < 30 && d.projects.find((p) => p.id === pAlbum)!.status === 'recording'; i++) advanceWeek(d);
check('专辑发行（旧作池）', releaseAlbumAction(d, pAlbum, {} as never).ok);
advanceWeek(d);

// 2) 现场专辑：必须来自真实巡演录制场
const blindLive = createProjectAction(d, { artistId: artist.id, type: 'album', variant: 'live', genre: 'pop', theme: '爱情', producerId: d.producers[0].id, studioTier: 0, ghostWriter: false, approach: 'standard', trackCount: 8, explicitPlan: 'clean', autoRelease: false });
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
const liveAgain = createLiveAlbumFromTourAction(d, tour1.id, {});
check('同轮巡演只能制作一次现场专辑', !liveAgain.ok, liveAgain.error);

// 3) 混音专辑：只重混已发行旧歌
const beforeTitles = new Set(d.releases.flatMap((r) => [r.title]));
const pRemixRes = mk('remix', 6);
check('混音专辑企划可创建（基于旧作）', pRemixRes.ok, pRemixRes.error);
const pRemix = pRemixRes.projectId!;
check('混音专辑企划带 variant=remix', d.projects.find((p) => p.id === pRemix)?.variant === 'remix');
for (let i = 0; i < 30 && d.projects.find((p) => p.id === pRemix)!.status === 'recording'; i++) advanceWeek(d);
const remixProj = d.projects.find((p) => p.id === pRemix)!;
const remixTracks = remixProj.tracks;
check('混音专辑曲目全部是旧歌的 Mix 版本', remixTracks.length >= 5 && remixTracks.every((t) => /\((Club Mix|Extended Mix|Radio Edit|Dub Mix|12" Version|Dance Remix|House Remix|Groove Mix|Instrumental|Acoustic Remix)\)/.test(t.title)), { n: remixTracks.length, first: remixTracks[0]?.title });
check('混音专辑没有凭空写新歌', remixTracks.every((t) => t.note.includes('重混自')), { note0: remixTracks[0]?.note });
void beforeTitles;

// 4) 日本连发排期（再造一首待发行单曲作为第 1 弹）
const pS2Res = mk('single');
const pS2 = pS2Res.projectId!;
for (let i = 0; i < 20 && d.projects.find((p) => p.id === pS2)!.status === 'recording'; i++) advanceWeek(d);
const tS2 = d.projects.find((p) => p.id === pS2)!.tracks[0].id;
for (let i = 0; i < 8; i++) advanceWeek(d);
const pool = japanWorkPool(d, artist.id);
const keys = pool.map((o) => o.key);
check('作品池含单曲/现场/混音', keys.includes(`single:${pS2}:${tS2}`) && keys.includes(`live:${pLive}`) && keys.includes(`remix:${pRemix}`), { pool: pool.map((o) => `${o.kind}:${o.source}:${o.title}`) });
const planRes = createJapanPlanAction(d, { artistId: artist.id, title: '测试三连发', intervalWeeks: 2, startDelayWeeks: 1, items: [{ kind: 'single', projectId: pS2, trackId: tS2 }, { kind: 'live', projectId: pLive }, { kind: 'remix', projectId: pRemix }] });
check('启动日本连发企划', planRes.ok, planRes.error);
const abs0 = d.date.absWeek;
for (let i = 0; i < 9; i++) advanceWeek(d);
const liveRel = d.releases.find((r) => r.projectId === pLive);
const remixRel = d.releases.find((r) => r.projectId === pRemix);
const singleRel = d.releases.find((r) => r.projectId === pS2);
check('三弹按期自动发行', !!singleRel && !!liveRel && !!remixRel, { single: singleRel?.releaseAbsWeek, live: liveRel?.releaseAbsWeek, remix: remixRel?.releaseAbsWeek, abs0 });
check('现场/混音专辑品类正确', liveRel?.category === 'live' && remixRel?.category === 'remix', { live: liveRel?.category, remix: remixRel?.category });
check('企划全部已发行完成', d.japanPlans?.[0]?.active === false && d.japanPlans[0].items.every((it) => it.done && !it.cancelled), { plan: d.japanPlans?.[0]?.items.map((i) => i.note) });
const rp = [...(d.renpatsu ?? [])].reverse().find((x) => x.artistId === artist.id);
check('连发企统计到三弹（跨单曲/现场/混音）', !!rp && rp.count >= 3, { count: rp?.count, shots: rp?.shots.map((s) => s.title), rels: d.releases.filter((r) => r.artistId === artist.id).map((r) => `${r.title}|${r.kind}|${r.category ?? ''}|w${r.releaseAbsWeek}`) });
setAutoProduceBudget(d, 123000);
check('经理人企划预算可设置', d.automation.autoProduceBudget === 123000);
// 想法字段初始化（想开字段会被 evolve 初始化）
check('艺人想法字段存在', d.artists[0].prefs != null && d.artists[0].prefs!.openChosen !== undefined, { open: d.artists[0].prefs?.openChosen, note: d.artists[0].prefs?.ideasNote });
console.log(fails === 0 ? '\nALL PASS' : `\n${fails} FAILED`);
process.exit(fails === 0 ? 0 : 1);
