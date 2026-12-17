/* 作品扩展（MV 路线 / Remaster / 纪念版 / 混音专辑 / 影像作品 / 巡演 DVD）引擎测试 */
import { newGame, advanceWeek, advanceWeeksAuto } from '../src/game/sim';
import {
  signArtistAction, setMasterAutopilot, createProjectAction, releaseSingleAction, releaseAlbumAction,
  releaseLyricVideoAction, releaseOfficialMvAction, remasterReleaseAction, anniversaryReleaseAction, releaseRemixAlbumAction,
  releaseVideoWorkAction, releaseTourDvdAction, startTourAction, tourRecordShowAction, tourSetVocalModeAction,
} from '../src/game/actions';
import { demandForType } from '../src/game/artists';
import { latestRegionChart } from '../src/game/regioncharts';
import { defaultTourParams } from '../src/game/tours';

const log = (...a: unknown[]) => console.log(...a);
const d = newGame({ companyName: '扩展测试', color: '#333', logo: 0, startYear: 2018, difficulty: 'sandbox', seed: 4242 });
const c = d.scoutPool[0];
signArtistAction(d, c.id, { ...demandForType(c, 'full360'), advance: demandForType(c, 'full360').advance * 2 });
const a = d.artists[0];
a.fame = 62; a.fans = Math.max(a.fans, 800000); a.diehardFans = Math.max(a.diehardFans, 120000); a.energy = 100;
d.label.cash += 30_000_000;

// 单曲
const p1 = createProjectAction(d, { artistId: a.id, type: 'single', genre: a.genre, theme: a.prefs?.themes[0] ?? '都市', producerId: d.producers[0].id, studioTier: 2, ghostWriter: false, approach: 'standard', autoRelease: false } as never);
const proj1 = d.projects.find((p) => p.id === p1.projectId) ?? d.projects[d.projects.length - 1];
let g = 0; while (proj1.status === 'recording' && g++ < 10) advanceWeek(d);
const rel1 = releaseSingleAction(d, proj1.id, proj1.tracks[0].id, { salesPlan: 'wide', streaming: true, formats: ['digitalSingle', 'cdsingle'], campaignAuto: true } as never);
advanceWeek(d);
const single = d.releases.find((r) => r.id === rel1.releaseId)!;
log('single launched', single.title, single.launched);
log('lyric', releaseLyricVideoAction(d, single.id, 2).message);
advanceWeek(d); advanceWeek(d);
log('official MV', releaseOfficialMvAction(d, single.id, 3, '剧情电影感').message);
advanceWeek(d);
log('mvPlan', JSON.stringify(single.mvPlan), 'videoStreams', single.totalVideoStreams, 'viral', JSON.stringify(single.viralBoost));

// 专辑
const p2 = createProjectAction(d, { artistId: a.id, type: 'album', genre: a.genre, theme: a.prefs?.themes[0] ?? '都市', producerId: d.producers[0].id, studioTier: 2, ghostWriter: false, approach: 'polish', autoRelease: false } as never);
const proj2 = d.projects.find((p) => p.id === p2.projectId) ?? d.projects[d.projects.length - 1];
g = 0; while (proj2.status === 'recording' && g++ < 24) advanceWeek(d);
log('album project', proj2.status, proj2.tracks.length, 'weeks', g);
const rel2 = releaseAlbumAction(d, proj2.id, { formats: ['cdAlbum', 'vinylLP', 'digitalAlbum'], campaignAuto: true } as never);
log('album release', rel2.ok, rel2.error ?? rel2.message);
advanceWeek(d);
const album = d.releases.find((r) => r.id === rel2.releaseId)!;
log('album launched', album.title, 'units', Math.round(album.metrics.units), 'points', Math.round(album.metrics.points));
// 混音专辑
const rm = releaseRemixAlbumAction(d, album.id);
log('remix album', rm.ok, rm.error ?? rm.message);
for (let i = 0; i < 4; i++) advanceWeek(d);
const remix = d.releases.find((r) => r.id === rm.releaseId);
log('remix launched', remix?.launched, remix?.category, 'units', Math.round(remix?.metrics.units ?? 0), 'peakAlbum', remix?.peakAlbum, 'in album chart?', d.charts.lastAlbums.some((r) => r.releaseId === remix?.id));
// 影像作品（独立）
const vw = releaseVideoWorkAction(d, a.id, 'mv_collection', { tier: 2, extras: ['backstage', 'photobook'] });
log('video work', vw.ok, vw.error ?? vw.message);
for (let i = 0; i < 3; i++) advanceWeek(d);
const dvd = d.releases.find((r) => r.id === vw.releaseId);
log('dvd launched', dvd?.launched, 'units', Math.round(dvd?.metrics.units ?? 0), 'quality', dvd?.videoQuality, 'in US album chart?', d.charts.lastAlbums.some((r) => r.releaseId === dvd?.id), 'US DVD chart player?', latestRegionChart(d, 'us', 'dvd')?.entries.filter((e) => e.isPlayer).map((e) => `#${e.pos} ${e.title} ${e.units}`).join(','));

// Remaster & 纪念版：把专辑 releaseAbsWeek 回拨到一年前以测试（真实游戏里靠时间）
album.releaseAbsWeek -= 60; single.releaseAbsWeek -= 4;
log('remaster', remasterReleaseAction(d, album.id).ok, remasterReleaseAction(d, album.id).error ?? '');
log('remaster versions', JSON.stringify(album.versions?.map((v) => `${v.type}:${v.label}`)));
log('remaster dup', remasterReleaseAction(d, album.id).error);
log('anniversary', anniversaryReleaseAction(d, album.id).message);
log('anniversary dup', anniversaryReleaseAction(d, album.id).error);
log('bonusTracks', album.bonusTracks?.length, album.bonusTracks?.slice(0, 2).map((b) => b.title).join(' | '), 'versions', album.versions?.length);

// 巡演 → 录制 → 收官 → 现场 DVD
const tp = defaultTourParams(d, a, 'theater');
const tr = startTourAction(d, { ...tp, productionLevel: 5, rehearsalWeeks: 0, totalDates: 6, vocalMode: 'live', recordedShowIndex: 2, dvdTier: 2 });
log('tour', tr.ok, tr.error ?? tr.message);
g = 0; while (d.tours[0] && d.tours[0].status !== 'completed' && g++ < 14) advanceWeek(d);
log('tour done', d.tours[0]?.status, 'logs', d.tours[0]?.showLogs?.length, 'recordedShow', JSON.stringify(d.tours[0]?.showLogs?.[2]));
const td = releaseTourDvdAction(d, d.tours[0].id, { tier: 3, extras: ['backstage', 'bonusTracks'] });
log('tour dvd', td.ok, td.error ?? td.message);
for (let i = 0; i < 3; i++) advanceWeek(d);
const tdvd = d.releases.find((r) => r.id === td.releaseId);
log('tour dvd launched', tdvd?.launched, 'quality', tdvd?.videoQuality, 'JP DVD chart', latestRegionChart(d, 'japan', 'dvd')?.entries.slice(0, 6).map((e) => `${e.pos}.${e.title}${e.isPlayer ? '★' : ''} ${e.units}`).join(' | '));
log('state KB', Math.round(JSON.stringify(d).length / 1024), 'date', d.date.year, d.date.week);
void advanceWeeksAuto; void tourRecordShowAction; void tourSetVocalModeAction;
