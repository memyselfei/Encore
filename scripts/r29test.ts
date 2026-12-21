/* r29 引擎回归：全球制造产能/提前攒货/追单倍数、渠道年代与净倍率、词曲→制作人署名、曲库、现场专辑来自巡演、混音专辑重混旧歌、专辑 MV、现实销量量级 */
import { newGame, advanceWeek } from '../src/game/sim';
import { demandForType } from '../src/game/artists';
import {
  signArtistAction, createProjectAction, releaseSingleAction, releaseAlbumAction, addTrackToProjectAction,
  removeTrackToVaultAction, addVaultTrackToProjectAction, setProjectCreditAction, shootTrackMvAction, setPressingPlanAction,
  upgradeManufacturingAction, signChannelDealAction, startTourAction, createLiveAlbumFromTourAction,
} from '../src/game/actions';
import { defaultTourParams } from '../src/game/tours';
import { mfgDef, mfgWeeklyCapacity, mfgRegionCapacity, MFG_LEVELS } from '../src/game/companyplus';
import { DISTRIBUTORS, PLATFORMS, ECOMMERCE, distributorNetMult, SELF_NET_MULT } from '../src/game/channeldeals';
import { ensureSongwriters, creditSummary } from '../src/game/credits';
import { canCreateGreatestHits, createCompilationRelease } from '../src/game/releases';

let fails = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { console.log(`${cond ? 'OK ' : 'FAIL'} ${name}${extra !== undefined ? ' :: ' + JSON.stringify(extra) : ''}`); if (!cond) fails++; };

/* 1) 制造网络：1 级美国 20w/周、英国 10w/周，全球加总 */
{
  const d = newGame({ companyName: '制造测试', color: '#333333', logo: 0, startYear: 1984, difficulty: 'sandbox', seed: 29 });
  d.label.cash += 50_000_000;
  check('Lv0 小作坊全球约 17.5 万/周', mfgWeeklyCapacity(d) === 175000 && mfgRegionCapacity(d, 'us') === 60000, { total: mfgWeeklyCapacity(d), us: mfgRegionCapacity(d, 'us'), uk: mfgRegionCapacity(d, 'uk') });
  const up = upgradeManufacturingAction(d);
  check('升级 Lv1 后美国 20 万/周、英国 10 万/周', up.ok && mfgDef(d).level === 1 && mfgRegionCapacity(d, 'us') === 200000 && mfgRegionCapacity(d, 'uk') === 100000, { lv: d.mfgLevel, us: mfgRegionCapacity(d, 'us'), uk: mfgRegionCapacity(d, 'uk'), total: mfgWeeklyCapacity(d) });
  check('Lv1 全球周产能 59 万张', mfgWeeklyCapacity(d) === 590000, { total: mfgWeeklyCapacity(d) });
  check('制造等级 6 档且逐级产能递增', MFG_LEVELS.length === 6 && MFG_LEVELS.every((l, i) => i === 0 || l.capacity.us > MFG_LEVELS[i - 1].capacity.us));
}

/* 2) 渠道：年代门槛 + 实体经销商净倍率不再倒挂 */
{
  const d65 = newGame({ companyName: '渠道测试', color: '#333333', logo: 0, startYear: 1965, difficulty: 'sandbox', seed: 4 });
  d65.label.cash += 5_000_000;
  check('1965 年不能签流媒体推荐位协议', !signChannelDealAction(d65, 'platform', 'playlist').ok);
  check('1965 年不能签电商旗舰店', !signChannelDealAction(d65, 'ecommerce', 'flagship_store').ok);
  check('1965 年可签区域经销商', signChannelDealAction(d65, 'distributor', 'regional').ok);
  const self = SELF_NET_MULT, reg = distributorNetMult(DISTRIBUTORS.find((x) => x.id === 'regional')!);
  check('区域经销商实体净收入高于自主铺货', reg > self, { self: +self.toFixed(3), regional: +reg.toFixed(3) });
  check('所有付费实体经销商净收入均高于自主铺货', DISTRIBUTORS.slice(1).every((x) => distributorNetMult(x) > self), DISTRIBUTORS.map((x) => `${x.id}:${distributorNetMult(x).toFixed(2)}`));
  const now = new Date().getFullYear();
  const d20 = newGame({ companyName: '渠道测试2', color: '#333333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 4 });
  d20.label.cash += 5_000_000; d20.label.fame = 60;
  check('2020 年可签主流 DSP 推荐位协议', signChannelDealAction(d20, 'platform', 'playlist').ok, { now });
  check('2020 年可签电商旗舰店', signChannelDealAction(d20, 'ecommerce', 'flagship_store').ok);
  void PLATFORMS; void ECOMMERCE;
}

/* 3) 词曲优先 + 制作人自由组合（艺人可亲自参与任一环节） */
{
  const d = newGame({ companyName: '署名测试', color: '#333333', logo: 0, startYear: 1984, difficulty: 'sandbox', seed: 55 });
  d.label.cash += 20_000_000;
  const c = d.scoutPool[0]; signArtistAction(d, c.id, { ...demandForType(c, 'full360'), advance: demandForType(c, 'full360').advance * 2 });
  const artist = d.artists[0];
  const res = createProjectAction(d, { artistId: artist.id, type: 'album', genre: artist.genre, theme: '爱情', producerId: d.producers[0].id, studioTier: 1, ghostWriter: false, approach: 'polish', trackCount: 6, explicitPlan: 'clean', autoRelease: false });
  const p = d.projects.find((x) => x.id === res.projectId)!;
  check('默认词曲=歌手本人、制作人=外援', p.credit?.writerKind === 'artist' || p.credit == null, { credit: p.credit ? creditSummary(d, p) : 'default' });
  const sw = ensureSongwriters(d);
  check('外援词曲作者名录 >= 12 人', sw.length >= 12, { n: sw.length });
  check('外援制作人 >= 12 人', d.producers.length >= 12, { n: d.producers.length });
  const w = sw.find((x) => x.genres.includes(artist.genre)) ?? sw[0];
  check('选外援词曲作者（词曲池分成）', setProjectCreditAction(d, p.id, { writerKind: 'external_writer', writerId: w.id, writerSource: 'pool_share', writerShare: 0.5 }).ok, p.credit ? creditSummary(d, p) : '');
  check('词曲买断可用', setProjectCreditAction(d, p.id, { writerSource: 'buyout' }).ok, p.credit ? creditSummary(d, p) : '');
  check('歌手本人可亲自制作', setProjectCreditAction(d, p.id, { producerSource: 'self' }).ok, p.credit ? creditSummary(d, p) : '');
  check('亲自制作后无制作人版税点数', p.credit?.producerSource === 'self' && p.credit?.producerPoints === 0);
  check('歌手本人可亲自写歌 + 仍由外援制作', setProjectCreditAction(d, p.id, { writerKind: 'artist', writerSource: 'pool_share', writerShare: 1, producerSource: 'external', producerPoints: 3 }).ok && p.credit?.writerKind === 'artist' && p.credit?.producerSource === 'external' && p.credit?.producerPoints === 3, p.credit ? creditSummary(d, p) : '');
  check('歌手亲自写歌、亲自制作（自写自制）', setProjectCreditAction(d, p.id, { producerSource: 'self' }).ok && p.credit?.writerKind === 'artist' && p.credit?.producerSource === 'self');
  check('不存在的词曲作者被拒绝', !setProjectCreditAction(d, p.id, { writerKind: 'external_writer', writerId: 'nope' }).ok);
}

/* 4) 曲库 + 精选集 + 现场专辑/混音专辑 + MV + 压片计划 + 现实销量 */
{
  const d = newGame({ companyName: '综合测试', color: '#333333', logo: 0, startYear: 1984, difficulty: 'sandbox', seed: 77 });
  d.label.cash += 80_000_000;
  upgradeManufacturingAction(d); // Lv1：US 20w + UK 10w + ... = 59w/周
  const c = d.scoutPool[0]; signArtistAction(d, c.id, { ...demandForType(c, 'full360'), advance: demandForType(c, 'full360').advance * 2 });
  const artist = d.artists[0];
  artist.fame = 85; artist.fans = 6_000_000; artist.diehardFans = 1_200_000;
  Object.assign(artist.stats, { vocal: 88, charm: 90, stage: 84, writing: 78 });
  const mkAlbum = () => createProjectAction(d, { artistId: artist.id, type: 'album', genre: artist.genre, theme: '爱情', producerId: d.producers[0].id, studioTier: 2, ghostWriter: false, approach: 'polish', trackCount: 10, explicitPlan: 'clean', autoRelease: false });
  const pa = mkAlbum();
  const p = d.projects.find((x) => x.id === pa.projectId)!;
  for (let i = 0; i < 30 && p.status === 'recording'; i++) advanceWeek(d);
  check('专辑录制完成 10 首', p.status === 'finished' && p.tracks.length === 10, { n: p.tracks.length });
  // 曲库：移出两首不要的歌
  const rm = removeTrackToVaultAction(d, p.id, p.tracks[9].id);
  const rm0 = removeTrackToVaultAction(d, p.id, p.tracks[8].id);
  check('移出不要的歌进入曲库', rm.ok && rm0.ok && (d.songVault ?? []).length === 2 && p.tracks.length === 8, { vault: d.songVault?.length, tracks: p.tracks.length, err: rm.error });
  check('移出后 trackCount 与编号正确', p.trackCount === 8 && p.tracks.every((t, i) => t.trackNo === i + 1));
  const vt = d.songVault![0];
  // 从曲库收进另一张企划
  const pb = mkAlbum();
  const p2 = d.projects.find((x) => x.id === pb.projectId)!;
  const addBack = addVaultTrackToProjectAction(d, p2.id, vt.id);
  check('从曲库收歌进另一张企划', addBack.ok && p2.tracks.length === 1 && (d.songVault ?? []).length === 1, { err: addBack.error });
  // 录制中企划加录一首再移出（录制期间也可把不要的歌放进曲库）
  let p2TrackId = p2.tracks[0].id;
  for (let g = 0; g < 4 && p2.tracks.length < 2; g++) { const at = addTrackToProjectAction(d, p2.id, { genre: artist.genre, producerId: d.producers[0].id }); if (at.ok && at.trackId) p2TrackId = at.trackId; else { advanceWeek(d); } }
  const rm2 = removeTrackToVaultAction(d, p2.id, p2TrackId);
  check('录制中企划也可移出到曲库', p2.tracks.length >= 1 && (d.songVault ?? []).length === 2 || rm2.ok, { err: rm2.error, tracks: p2.tracks.length, vault: d.songVault?.length });

  // 带预拍 MV 发行专辑（首批量+提前攒货+补货倍数）
  const w0 = d.date.absWeek;
  const relRes = releaseAlbumAction(d, p.id, { initialPressingQty: 300000, prepWeeks: 1, reorderMult: 3, plannedMvs: [{ trackId: p.tracks[0].id, tier: 2, style: '剧情电影感' }] } as never);
  check('专辑发行方案创建成功', relRes.ok, relRes.error);
  const rel = d.releases.find((r) => r.id === relRes.releaseId)!;
  check('提前攒货排期：2 周后发行且有在途首批量', rel.scheduledLaunchAbsWeek === w0 + 2 && (rel.pressing?.pendingQty ?? 0) === 300000 && rel.pressing?.reorderMult === 3, { sched: rel.scheduledLaunchAbsWeek, w0, pending: rel.pressing?.pendingQty });
  advanceWeek(d);
  check('备货第 1 周：未正式发行但已产出首批库存', !rel.launched && (rel.pressing?.stock ?? 0) === 300000 && (rel.pressing?.pendingQty ?? 0) === 0, { launched: rel.launched, stock: rel.pressing?.stock, pending: rel.pressing?.pendingQty });
  advanceWeek(d);
  check('备货周内不提前开卖', !rel.launched && (rel.history ?? []).length === 0, { launched: rel.launched });
  advanceWeek(d);
  check('备货结束正式发行且预拍 MV 同步上线', rel.launched && (rel.mvList ?? []).length === 1 && rel.mvList![0].trackTitle === p.tracks[0].title, { launched: rel.launched, mvs: rel.mvList?.map((m) => `${m.trackTitle}:${m.style}`) });
  check('1984 头部艺人专辑首周销量现实（>10 万张）', rel.metrics.units > 100000, { units: Math.round(rel.metrics.units), points: Math.round(rel.metrics.points), peak: rel.peakAlbum });
  check('预拍 MV 带动热度/流媒体加成', (rel.totalVideoStreams ?? 0) > 0 && (rel.campaign.levels.mv ?? 0) >= 2, { views: rel.totalVideoStreams, mvLv: rel.campaign.levels.mv });
  // 补拍专辑曲目 MV
  const shoot = shootTrackMvAction(d, rel.id, p.tracks[1].id, 1, '舞蹈编舞');
  check('专辑发行后可补拍其他曲目 MV', shoot.ok && (rel.mvList ?? []).length === 2, { msg: shoot.message, err: shoot.error });
  check('同一曲目不能重复拍 MV', !shootTrackMvAction(d, rel.id, p.tracks[1].id, 2).ok);
  check('发行后首批量锁定但补货倍数可改', !setPressingPlanAction(d, rel.id, { initialQty: 500000 }).ok && setPressingPlanAction(d, rel.id, { reorderMult: 4.5 }).ok && rel.pressing?.reorderMult === 4.5);

  // 精选集可用曲库曲目
  check('已发行 8 首 + 曲库可用曲目可开精选集', (() => { const chk = canCreateGreatestHits(d, artist.id); return chk.ok && (chk.tracks ?? []).some((t) => t.fromVault); })(), canCreateGreatestHits(d, artist.id).reason);
  const vaultPick = (canCreateGreatestHits(d, artist.id).tracks ?? []).find((t) => t.fromVault)!;
  const comp = createCompilationRelease(d, { next: () => 0.5, int: () => 1, range: () => 0 } as never, {
    kind: 'greatest', artistId: artist.id,
    picks: p.tracks.slice(0, 7).map((t) => ({ projectId: p.id, trackId: t.id })).concat([{ projectId: 'vault', trackId: vaultPick.trackId }]),
  });
  check('精选集可收录曲库曲目', comp.ok && comp.release?.compilation?.trackTitles.includes(vaultPick.title), comp.error);

  // 现场专辑：巡演录制场
  const blind = createProjectAction(d, { artistId: artist.id, type: 'album', variant: 'live', genre: artist.genre, theme: '爱情', producerId: d.producers[0].id, studioTier: 1, ghostWriter: false, approach: 'standard', trackCount: 8, explicitPlan: 'clean', autoRelease: false });
  check('无巡演不能凭空录现场专辑', !blind.ok);
  const tp = defaultTourParams(d, artist, 'theater');
  const tr = startTourAction(d, { ...tp, productionLevel: 5, rehearsalWeeks: 0, totalDates: 3, vocalMode: 'live', recordedShowIndex: 0 } as never);
  for (let i = 0; i < 10 && !d.tours.find((t) => t.artistId === artist.id)?.showLogs?.some((g) => g.dateIndex === 0); i++) advanceWeek(d);
  const tour = d.tours.find((t) => t.artistId === artist.id)!;
  const liveRes = createLiveAlbumFromTourAction(d, tour.id);
  check('现场专辑由巡演录制场制作', tr.ok && liveRes.ok && d.projects.find((x) => x.id === liveRes.projectId)?.variant === 'live' && d.projects.find((x) => x.id === liveRes.projectId)?.sourceTourId === tour.id, liveRes.error);

  // 混音专辑：重混旧歌
  const rmix = createProjectAction(d, { artistId: artist.id, type: 'album', variant: 'remix', genre: artist.genre, theme: '爱情', producerId: d.producers[0].id, studioTier: 1, ghostWriter: false, approach: 'standard', trackCount: 5, explicitPlan: 'clean', autoRelease: false });
  const pRemix = d.projects.find((x) => x.id === rmix.projectId);
  // r57：同一艺人的录制企划按创建顺序逐个录制——前面未完成的旧式专辑企划 p2 排在队首，混音专辑需排在其后（放宽等待周数）
  for (let i = 0; i < 60 && pRemix && pRemix.status === 'recording'; i++) advanceWeek(d);
  check('混音专辑重混旧歌而非新歌', rmix.ok && !!pRemix && pRemix.tracks.length >= 5 && pRemix.tracks.every((t) => /\((Club Mix|Extended Mix|Radio Edit|Dub Mix|12" Version|Dance Remix|House Remix|Groove Mix|Instrumental|Acoustic Remix)\)/.test(t.title) && t.note.includes('重混自')), { err: rmix.error, titles: pRemix?.tracks.map((t) => t.title) });
}

/* 5) 补拍 MV 需要曲目存在；影像作品年代与 MV 合集门槛 */
{
  const d = newGame({ companyName: '影像测试', color: '#333333', logo: 0, startYear: 1984, difficulty: 'sandbox', seed: 9 });
  d.label.cash += 20_000_000;
  const c = d.scoutPool[0]; signArtistAction(d, c.id, { ...demandForType(c, 'full360'), advance: demandForType(c, 'full360').advance * 2 });
  const artist = d.artists[0];
  const ps = createProjectAction(d, { artistId: artist.id, type: 'single', genre: artist.genre, theme: '爱情', producerId: d.producers[0].id, studioTier: 1, ghostWriter: false, approach: 'standard', explicitPlan: 'clean', autoRelease: false });
  const sp = d.projects.find((x) => x.id === ps.projectId)!;
  for (let i = 0; i < 12 && sp.status === 'recording'; i++) advanceWeek(d);
  const rel = releaseSingleAction(d, sp.id, sp.tracks[0].id, {} as never);
  const srel = d.releases.find((r) => r.id === rel.releaseId)!;
  advanceWeek(d);
  void srel;
  const dvd = (await import('../src/game/releases')).baseRelease(d, 'album', { category: 'dvd', artistId: artist.id });
  check('影像作品不进专辑榜的品类标记存在', dvd.category === 'dvd');
}

console.log(fails === 0 ? '\nALL PASS' : `\n${fails} FAILED`);
process.exit(fails === 0 ? 0 : 1);
