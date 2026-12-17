/* 引擎模拟测试：验证核心循环、自动化、榜单、财务与长期稳定性 */
import { newGame, advanceWeek, advanceWeeksAuto, dateLabel } from '../src/game/sim';
import {
  addCustomCandidate, signArtistAction, startReinventionAction, createProjectAction, releaseSingleAction, releaseAlbumAction,
  applySpecialAction, applyStuntAction, startTourAction, startTreatmentAction, setMasterAutopilot, setAutomation, startMerchAction,
  buyRadioGroupAction, resolveEventChoiceAction, upgradeOfficeAction, refreshStaffCandidatesAction, hireStaffAction, createImprintAction,
  releaseCompilationAction, sellCatalogAction, acceptBookingAction,
} from '../src/game/actions';
import { demandForType } from '../src/game/artists';
import { forecastProjectRelease, forecastCashFlow, forecastCareer, priceAdvisor } from '../src/game/forecast';
import { defaultTourParams, suggestedTicketPrice, forecastTour, TOUR_TIERS, createTour } from '../src/game/tours';
import { suggestCampaign } from '../src/game/releases';
import { generateStaffCandidates } from '../src/game/staff';

function log(...args: unknown[]) { console.log(...args); }

function signBest(d: ReturnType<typeof newGame>, type: 'full360' | 'recording' | 'distribution' | 'management' = 'full360') {
  const cand = d.scoutPool[0];
  const base = demandForType(cand, type);
  const offer = { ...base, advance: Math.round(base.advance * 1.35) };
  const res = signArtistAction(d, cand.id, offer);
  log('sign', cand.artist.name, res.ok, res.error ?? res.message);
  return d.artists[d.artists.length - 1];
}

function testEarlyGame() {
  log('\n===== TEST 1: 1965 新游戏 + 基本循环 =====');
  const d = newGame({ companyName: '月光唱片', color: '#b3322b', logo: 0, startYear: 1965, difficulty: 'normal', seed: 19650101 });
  log('cash', d.label.cash, 'scoutPool', d.scoutPool.length, 'rivals singles', d.rivals.activeSingles.length);
  const a = signBest(d, 'full360');
  log('artist', a.name, 'genre', a.genre, 'fans', a.fans, 'diehard', a.diehardFans, 'stats', JSON.stringify(a.stats), 'prefs', JSON.stringify(a.prefs));
  // 星期推进一次
  advanceWeek(d);
  log('week1', dateLabel(d.date.year, d.date.week), 'cash', Math.round(d.label.cash), 'lastWeek net', Math.round(d.finance.lastWeek?.net ?? 0), 'singles top1', d.charts.lastSingles[0]?.title, d.charts.lastSingles[0]?.points?.toFixed(0));
  // 启动单曲
  const pr = createProjectAction(d, { artistId: a.id, type: 'single', genre: a.genre, theme: a.prefs?.themes[0] ?? '爱情', producerId: d.producers[0].id, studioTier: 0, ghostWriter: false, approach: 'standard' });
  log('project', pr.ok, pr.error ?? pr.message);
  const proj = d.projects[0];
  let guard = 0;
  while (proj.status === 'recording' && guard++ < 12) advanceWeek(d);
  log('project status', proj.status, 'tracks', proj.tracks.map((t) => `${t.title}(${t.quality}/${t.hook})`).join(', '));
  // 预测
  const fc = forecastProjectRelease(d, proj.id, 'single', proj.tracks[0].id, { salesPlan: 'wide' }, 6);
  log('forecast ok', fc.ok, fc.error ?? '', 'firstUnits', Math.round(fc.firstUnits), 'peak', fc.peakPos, 'rev', Math.round(fc.totalRevenue), 'profit', Math.round(fc.totalProfit));
  log('weeks', fc.weeks.map((w) => `w${w.offset}: units ${Math.round(w.units)} pos ${w.pos ?? '-'} pts ${Math.round(w.points)} heat ${w.heat}`).join(' | '));
  // 发行
  const rr = releaseSingleAction(d, proj.id, proj.tracks[0].id, { salesPlan: 'wide', formats: ['vinyl45'], streaming: false, campaignAuto: true });
  log('release', rr.ok, rr.error ?? rr.message);
  // 推进并查看榜单
  for (let i = 0; i < 10; i++) {
    advanceWeek(d);
    const rows = d.charts.lastSingles;
    const mine = rows.find((r) => r.isPlayer);
    const rel = d.releases[0];
    if (i < 8 || mine) log(`  +${i + 1} ${dateLabel(d.date.year, d.date.week)} cash ${Math.round(d.label.cash)} | #1 ${rows[0]?.title}(${rows[0]?.points?.toFixed(0)}) | mine ${mine ? '#' + mine.pos : '-'} pts ${mine?.points?.toFixed(0) ?? 0} units ${Math.round(rel.metrics.units)} airplay ${rel.metrics.airplay.toFixed(1)} heat ${Math.round(rel.heat)} rev ${Math.round(rel.metrics.revenue)} promo ${Math.round(rel.metrics.promoCost)} | pending ${d.pendingEvents.length}`);
  }
  log('news top5:'); for (const n of d.news.slice(0, 6)) log('  -', n.title, '|', (n.text ?? '').slice(0, 80));
  log('cashflow forecast:', JSON.stringify(forecastCashFlow(d, 4).rows.map((r) => ({ w: r.offset, cash: Math.round(r.cash), in: Math.round(r.inflow), out: Math.round(r.outflow) }))));
  log('career nextStep:', forecastCareer(d, a).nextStep, 'advice', forecastCareer(d, a).advice.map((x) => x.text.slice(0, 30)));
  // 测试自动推进：签更多艺人、开托管、推进 4 年
  log('\n===== TEST 2: 一键托管 + 自动推进 4 年 =====');
  // 升级办公室 & 雇人 & 设托管
  d.label.cash += 200000;
  const up = upgradeOfficeAction(d);
  log('upgrade', up.ok, up.error ?? up.message);
  refreshStaffCandidatesAction(d);
  for (const c of [...d.staffCandidates]) { const r = hireStaffAction(d, c.id); log('hire', c.role, c.skill, r.ok, r.error ?? ''); if (d.staff.length >= 4) break; }
  setMasterAutopilot(d, true);
  setPromoBudgetSafe(d, 45000);
  for (let i = 0; i < 3; i++) {
    try { const na = signBest(d, 'full360'); } catch (e) { log('sign err', String(e)); break; }
  }
  const start = Date.now();
  const r = advanceWeeksAuto(d, 52 * 4);
  log('auto advance result', r, 'in', Date.now() - start, 'ms', 'date', dateLabel(d.date.year, d.date.week));
  log('cash', Math.round(d.label.cash), 'artists', d.artists.map((x) => `${x.name}[${x.statusId ?? '?'}]`).join(' | '));
  log('projects', d.projects.map((p) => `${p.title}:${p.status}/${p.type}`).join(' | '));
  log('releases', d.releases.length, d.releases.slice(-6).map((x) => `${x.kind}:${x.title} peak=${x.peakSingle ?? x.peakAlbum} wk=${x.weeksOnChart} rec=${!!x.recurrent}`).join(' | '));
  log('top single', d.charts.lastSingles[0]?.title, d.charts.lastSingles[0]?.artist, d.charts.lastSingles[0]?.points?.toFixed(0));
  log('records', JSON.stringify(d.records).slice(0, 300));
  log('pendingEvents', d.pendingEvents.map((e) => e.title).join(' || '));
  log('summaries', d.summaries.map((x) => `${x.year}:${x.headline}`).join(' | '));
}

function setPromoBudgetSafe(d: ReturnType<typeof newGame>, v: number) { import('../src/game/actions').then((m) => m.setPromoBudget(d, v)); }

function test2020() {
  log('\n===== TEST 3: 2020 新游戏（流媒体/渠道/营销/巡演）=====');
  const d = newGame({ companyName: '未来声浪', color: '#6d3f99', logo: 1, startYear: 2020, difficulty: 'sandbox', seed: 20200101 });
  const cand = d.scoutPool[0];
  const base = demandForType(cand, 'full360');
  const res = signArtistAction(d, cand.id, { ...base, advance: base.advance * 2 });
  log('sign', res.ok, res.error ?? '');
  const a = d.artists[0];
  log('artist', a.name, a.genre, 'fame', a.fame, 'fans', a.fans);
  setMasterAutopilot(d, true);
  // 手动走一个单曲流程看预测/榜单/渠道
  const pr = createProjectAction(d, { artistId: a.id, type: 'single', genre: a.genre, theme: a.prefs?.themes[0] ?? '都市', producerId: d.producers[0].id, studioTier: 1, ghostWriter: false, approach: 'standard', autoRelease: false });
  log('project', pr.ok, pr.error ?? pr.message);
  const proj = d.projects[0];
  let guard = 0; while (proj.status === 'recording' && guard++ < 12) advanceWeek(d);
  log('project done', proj.status, 'avgQ', Math.round(proj.tracks[0]?.quality ?? 0), 'hook', proj.tracks[0]?.hook);
  const fc = forecastProjectRelease(d, proj.id, 'single', proj.tracks[0].id, { salesPlan: 'wide', streaming: true, webStore: true, signedEdition: true, limitedEdition: true, distChannels: undefined, formats: ['digitalSingle', 'vinylSingle'] }, 8);
  log('forecast2020', fc.ok, fc.error ?? '', 'firstUnits', Math.round(fc.firstUnits), 'peak', fc.peakPos, 'rev', Math.round(fc.totalRevenue), 'profit', Math.round(fc.totalProfit), 'cert', Math.round(fc.certUnits));
  fc.weeks.forEach((w) => log(`   w${w.offset} pos=${w.pos ?? '-'} units=${Math.round(w.units)} pts=${Math.round(w.points)} streams=${(w.streams / 1e6).toFixed(2)}M rev=${Math.round(w.revenue)}`));
  const rr = releaseSingleAction(d, proj.id, proj.tracks[0].id, { salesPlan: 'wide', streaming: true, webStore: true, signedEdition: true, limitedEdition: true, campaignAuto: true });
  log('release single', rr.ok, rr.error ?? '');
  advanceWeek(d);
  const rel = d.releases[0];
  log('after release metrics: units', Math.round(rel.metrics.units), 'streams', Math.round(rel.metrics.streamsTotal), 'points', Math.round(rel.metrics.points), 'rev', Math.round(rel.metrics.revenue), 'profit', Math.round(rel.metrics.profit), 'platforms', JSON.stringify(rel.metrics.platforms?.map((p) => `${p.id}:${Math.round(p.streams / 1000)}k`).slice(0, 4)));
  log('top single', d.charts.lastSingles[0]?.title, d.charts.lastSingles[0]?.artist, Math.round(d.charts.lastSingles[0]?.points ?? 0), 'mine pos', d.charts.lastSingles.find((r) => r.isPlayer)?.pos);
  // 特别企划 & 营销 & 巡演 & 周边 & 治疗 & 转型
  for (const sp of ['tiktok_challenge', 'streaming_buy', 'dj_dinner', 'pr_stunt'] as const) {
    const r = applySpecialAction(d, rel.id, sp);
    log('special', sp, r.ok, r.error ?? r.message?.slice(0, 60));
  }
  for (const st of ['late_night', 'morning_show', 'superbowl', 'mall_signing']) {
    const r = applyStuntAction(d, rel.id, st);
    log('stunt', st, r.ok, r.error ?? r.message?.slice(0, 50));
  }
  // 巡演
  const tier: keyof typeof TOUR_TIERS = 'club';
  const tp = { artistId: a.id, tier, totalDates: 8, ticketPrice: suggestedTicketPrice(tier, 2020, a, 6), productionLevel: 6, supportAct: 'none' as const, rehearsalWeeks: 1, startDelayWeeks: 0 };
  const tf = forecastTour(d, a, tp);
  log('tour forecast', tf.ok, tf.error ?? '', 'fill', tf.fillAvg.toFixed(2), 'profit', Math.round(tf.companyProfit), 'rating', tf.avgRating, tf.warnings.slice(0, 2));
  const tr = startTourAction(d, tp);
  log('start tour', tr.ok, tr.error ?? tr.message);
  advanceWeeksAuto(d, 8);
  const tour = d.tours[0];
  log('tour status', tour?.status, 'done', tour?.datesDone, '/', tour?.totalDates, 'att', Math.round(tour?.totalAttendance ?? 0), 'rating', tour?.avgRating?.toFixed(0), 'rev', Math.round(tour?.companyRevenue ?? 0), 'profit', Math.round(tour?.companyProfit ?? 0));
  // 周边
  const mr = startMerchAction(d, { artistId: a.id, productId: 'tee', price: 30, stock: 3000, limited: false });
  log('merch', mr.ok, mr.error ?? mr.message);
  log('cashflow', forecastCashFlow(d, 4).warnings);
  log('news sample', d.news.slice(0, 10).map((n) => n.title));
}

function stressLongRun() {
  log('\n===== TEST 4: 长线压力测试（1950 → 2035，自动托管，自动处理所有事件）=====');
  const d = newGame({ companyName: '世纪唱片', color: '#2d466e', logo: 2, startYear: 1950, difficulty: 'sandbox', seed: 19500101 });
  d.label.cash = 50000000;
  // 签约 3 个
  for (let i = 0; i < 3; i++) {
    const cand = d.scoutPool[0];
    if (!cand) break;
    const base = demandForType(cand, 'full360');
    const r = signArtistAction(d, cand.id, { ...base, advance: base.advance * 3 });
    if (!r.ok) log('sign fail', r.error);
  }
  setMasterAutopilot(d, true);
  const t0 = Date.now();
  let weeks = 0;
  let yearsWithNo1 = 0;
  try {
    for (let y = 0; y < 85; y++) {
      const r = advanceWeeksAuto(d, 52);
      weeks += r.weeksRun;
      // 自动处理所有待决事件（选推荐项/第一个）
      let guard = 0;
      while (d.pendingEvents.length && guard++ < 20) {
        for (const ev of [...d.pendingEvents]) {
          const ch = ev.choices.find((c) => c.recommended) ?? ev.choices[0];
          resolveEventChoiceAction(d, ev.id, ch.id);
        }
      }
      // 偶尔补充签约
      if (d.artists.length < 2 && d.scoutPool.length && d.label.cash > 50000) {
        const cand = d.scoutPool[0];
        const base = demandForType(cand, 'full360');
        signArtistAction(d, cand.id, { ...base, advance: base.advance * 2.5 });
      }
      if (y % 10 === 0 || y >= 78) {
        log(` ${d.date.year} (${weeks}w, ${Math.round((Date.now() - t0) / 1000)}s) cash ${Math.round(d.label.cash).toLocaleString()} artists ${d.artists.length} releases ${d.releases.length} top1 ${d.charts.lastSingles[0]?.title ?? '-'} | ${d.charts.lastSingles[0]?.artist ?? '-'} pts ${Math.round(d.charts.lastSingles[0]?.points ?? 0)} | myNo1 ${d.records.no1Singles.length} atKeys ${Object.keys(d.allTimeSingles).length} news ${d.news.length}`);
      }
      if (d.gameOver) { log('GAME OVER', d.gameOver); break; }
    }
    log('long run ok. years summaries', d.summaries.length, 'decades', Object.keys(d.charts.decades), 'last summary', d.summaries[d.summaries.length - 1]?.headline);
    log('sample year-end', d.summaries[20]?.year, d.summaries[20]?.singlesTop10.slice(0, 3).map((x) => `${x.title}(${Math.round(x.points)})`).join(', '));
    log('alltime top5', Object.values(d.allTimeSingles).sort((a, b) => b.totalPoints - a.totalPoints).slice(0, 5).map((e) => `${e.title}@${e.firstYear}:${Math.round(e.totalPoints)}`).join(' | '));
    log('my artists status', d.artists.map((a) => `${a.name}[${a.statusId}] fame ${Math.round(a.fame)} fans ${Math.round(a.fans)} die ${Math.round(a.diehardFans)} fatigue ${Math.round(a.fatigue ?? 0)}`).join(' | '));
  } catch (e) {
    log('CRASH during long run at', dateLabel(d.date.year, d.date.week), e);
    console.error(e);
  }
}

const which = process.argv[2] ?? 'all';
if (which === 'all' || which === 'early') testEarlyGame();
if (which === 'all' || which === '2020') test2020();
if (which === 'all' || which === 'long') stressLongRun();
log('\nDONE');
