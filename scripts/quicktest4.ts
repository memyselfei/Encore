/* 乐评生态 / 冲榜工具箱 / 渠道平台 / 继承员工 / 年评榜 测试 */
import { newGame, advanceWeek, advanceWeeksAuto } from '../src/game/sim';
import {
  signArtistAction, setMasterAutopilot, createProjectAction, releaseSingleAction, buySoftArticleAction, brushScoreAction, useChartToolAction,
  signChannelDealAction, acquireTargetAction, dueDiligenceAction,
} from '../src/game/actions';
import { demandForType } from '../src/game/artists';
import { acquisitionTargets } from '../src/game/acquisition';
import { channelSummary } from '../src/game/channeldeals';

const log = (...a: unknown[]) => console.log(...a);
const d = newGame({ companyName: '打磨测试', color: '#333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 5555 });
const c = d.scoutPool[0];
signArtistAction(d, c.id, { ...demandForType(c, 'full360'), advance: demandForType(c, 'full360').advance * 2 });
const a = d.artists[0];
a.fame = 70; a.fans = Math.max(a.fans, 900000); a.diehardFans = Math.max(a.diehardFans, 200000); a.energy = 95; d.label.cash += 80_000_000; d.label.fame = 62; d.label.totalUnits = 1_500_000;
setMasterAutopilot(d, true);
const pj = createProjectAction(d, { artistId: a.id, type: 'single', genre: a.genre, theme: a.prefs?.themes[0] ?? '都市', producerId: d.producers[0].id, studioTier: 2, ghostWriter: false, approach: 'standard', autoRelease: false } as never);
const proj = d.projects.find((p) => p.id === pj.projectId) ?? d.projects[d.projects.length - 1];
proj.progress = 99; proj.weeksLeft = 1; advanceWeek(d);
const relR = releaseSingleAction(d, proj.id, proj.tracks[0].id, { salesPlan: 'wide', streaming: true, webStore: true, formats: ['digitalSingle', 'cdsingle'], campaignAuto: true } as never);
advanceWeek(d);
const rel = d.releases.find((r) => r.id === relR.releaseId)!;
log('launched', rel.launched, 'units', Math.round(rel.metrics.units), 'localReviews', rel.localReviews?.length, rel.localReviews?.map((l) => `${l.flag}${l.outlet}:${l.score}`).join(' '));
log('JP quote:', rel.localReviews?.find((l) => l.market === 'japan')?.quote);
log('KR quote:', rel.localReviews?.find((l) => l.market === 'korea')?.quote);
log('FR quote:', rel.localReviews?.find((l) => l.market === 'europe')?.quote);

log('soft', buySoftArticleAction(d, rel.id).message);
log('brush', brushScoreAction(d, rel.id).message);
log('tools digital', useChartToolAction(d, rel.id, 'digital_bundle').message);
log('tools chstuff', useChartToolAction(d, rel.id, 'channel_stuffing').message);
log('tools fan', useChartToolAction(d, rel.id, 'fan_bulk').message);
log('tools yt', useChartToolAction(d, rel.id, 'yt_views').message);
log('tools stream', useChartToolAction(d, rel.id, 'stream_farm').message);
log('tools jp', useChartToolAction(d, rel.id, 'jp_tokuten').message, JSON.stringify(rel.regionToolBoost));
log('tools kr', useChartToolAction(d, rel.id, 'kr_sajaegi').message, JSON.stringify(rel.regionToolBoost));
log('tools cd', useChartToolAction(d, rel.id, 'jp_tokuten').error);
const u0 = Math.round(rel.metrics.units);
advanceWeek(d);
log('next week units', u0, '->', Math.round(rel.metrics.units), 'boost', rel.salesBoost?.label ?? '—', 'viral', rel.viralBoost?.label ?? '—');

// 渠道
log('channel', signChannelDealAction(d, 'platform', 'playlist').message, '|', signChannelDealAction(d, 'ecommerce', 'flagship_store').message, '|', signChannelDealAction(d, 'distributor', 'regional').message);
log('summary', channelSummary(d));
log('channel cd', signChannelDealAction(d, 'platform', 'flagship').error);

// 并购（含继承员工/艺人）
const tl = acquisitionTargets(d).find((t) => t.kind === 'label')!;
log('target', tl.name, 'staff', tl.staff.join('/'), 'artists', tl.artists.join('/'));
log('dd', dueDiligenceAction(d, tl.id).message);
const staffBefore = d.staff.length; const scoutBefore = d.scoutPool.length;
log('acquire', acquireTargetAction(d, tl.id).message, 'staff', staffBefore, '->', d.staff.length, 'names', d.staff.slice(staffBefore).map((x) => `${x.name}(${x.role}`).join(' '), '| scout +', d.scoutPool.length - scoutBefore, d.scoutPool.slice(scoutBefore).map((x) => `${x.tier}:${x.artist.name}`).join(','));

// 跑一年测试年评榜
advanceWeeksAuto(d, 56);
log('date', d.date.year, d.date.week, 'criticsPoll2020', !!d.criticsPolls?.['2020'], d.criticsPolls?.['2020']?.albums.slice(0, 3).map((e) => `${e.pos}.${e.title}(${e.artist}) ${e.score}`).join(' | '));
log('critics singles top3', d.criticsPolls?.['2020']?.singles.slice(0, 3).map((e) => `${e.pos}.${e.title} ${e.score}`).join(' | '));
log('KB', Math.round(JSON.stringify(d).length / 1024));
