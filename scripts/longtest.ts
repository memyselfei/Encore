/* 长线全功能联动巡检：1990–2030 数十年，按年代节奏持续经营并逐项触发全部系统（签约/合约/制作/发行/打榜/特别企划/巡演/周边/日本/全球/公司/并购/选秀/自动化联动等），
 * 每年校验数据不变量、跨系统联动、存档体量与性能，输出未覆盖功能与失败原因。运行：quicktest-run.mjs longtest [startYear] [years] [seed] */
import { newGame, advanceWeek } from '../src/game/sim';
import * as A from '../src/game/actions';
import { demandForType } from '../src/game/artists';
import { REINVENTION_ARCHETYPES, IMPRINT_ARCHETYPES } from '../src/game/content';
import { defaultTourParams, TOUR_TIERS, tourTierAvailable, tourSponsorsForYear } from '../src/game/tours';
import { SPECIAL_KINDS } from '../src/game/specials';
import { STUNTS } from '../src/game/stunts';
import { CHART_TOOLS, chartToolAvailable } from '../src/game/charttools';
import { DISCOUNT_SCOPES } from '../src/game/discounts';
import { DJ_COLLABS } from '../src/game/djs';
import { acquisitionTargets } from '../src/game/acquisition';
import { computeIndustryStandings } from '../src/game/rivalsview';
import { recurrentRuleFor } from '../src/game/charts';
import { specialAvailable, dollarScale } from '../src/game/eras';
import { ensureSongwriters } from '../src/game/credits';
import { REGIONS } from '../src/game/global';
import { canCreateGreatestHits, canCreateLabelComp, canCreateEdition } from '../src/game/releases';
import { japanWorkPool } from '../src/game/japanplan';
import { MERCH_PRODUCTS, suggestedMerchPrice, canRunMerch } from '../src/game/extras';
import { startArtistTraining } from '../src/game/training';
import { TREATMENTS } from '../src/game/conditions';
import { applyCheat } from '../src/game/cheats';
import { getVenuePool } from '../src/game/venues';
import { getUSArchivedYear, getRegionArchivedYear, listUSWeeks, chartRetentionStats } from '../src/game/chartarchive';
import { MARKET_PLAYS, marketPlayStatus, ensureMarketPlays } from '../src/game/marketplays';
import { RADIO_VISIT_PACKAGES, usRadioStationUniverse, radioPromoStatus, activeRadioStationCount } from '../src/game/radiopromo';
import { hasPhysicalFormat } from '../src/game/regioncharts';
import type { GameState, Project, Release } from '../src/game/types';

const startYear = Number(process.argv[2] ?? 1990);
const years = Number(process.argv[3] ?? 40);
const seed = Number(process.argv[4] ?? 390);
const partialRun = process.argv[5] === 'partial'; // 早期开局长测：只要求已到达年代可用的功能覆盖，允许清单中的后期未解锁项缺失
const d: GameState = newGame({ companyName: '长线巡检', color: '#8f2f1c', logo: 0, startYear, difficulty: 'sandbox', seed });
d.label.cash += 800_000_000; d.label.fame = 85;

let absWeek = 0;
const cov: Record<string, number> = {};
const lastTry: Record<string, number> = {};
const failReason: Record<string, string> = {};
const pickIdx: Record<string, number> = {};
function throttle(key: string, gap = 4, force = false): boolean {
  if (cov[key] && !force) return false;
  const l = lastTry[key];
  if (l != null && absWeek - l < gap) return false;
  lastTry[key] = absWeek; return true;
}
function hit(key: string, res?: any): boolean {
  if (res && res.ok === false) { failReason[key] = String(res.error ?? res.reason ?? res.message ?? 'failed'); return false; }
  cov[key] = (cov[key] ?? 0) + 1; return true;
}
function attempt(key: string, fn: () => any, gap = 4): boolean {
  if (!throttle(key, gap)) return false;
  let res: any;
  try { res = fn(); } catch (e: any) { failReason[key] = 'THROW ' + String(e?.message ?? e); return false; }
  return hit(key, res);
}
function pickRot<T>(key: string, arr: T[]): T | undefined {
  if (!arr.length) return undefined;
  const i = pickIdx[key] ?? 0; pickIdx[key] = i + 1; return arr[i % arr.length];
}
const covered = (k: string) => (cov[k] ?? 0) > 0;

/* ---------------- 初始公司：升办公室、招核心员工、开子厂牌、签下四种合约艺人 ---------------- */
for (let i = 0; i < 6; i++) { const r = A.upgradeOfficeAction(d); if (r.ok) hit('office:upgrade', r); else { failReason['office:upgrade'] = r.error ?? ''; break; } }
function hireRole(role: string): boolean {
  if (covered('staff:hire:' + role)) return true;
  for (let t = 0; t < 30; t++) {
    const cand = d.staffCandidates.find((c: any) => c.role === role);
    if (cand) {
      const r = A.hireStaffAction(d, cand.id);
      if (hit('staff:hire:' + role, r)) return true;
    }
    const rr = A.refreshStaffCandidatesAction(d, role as any);
    if (absWeek === 0) hit('staff:refresh', rr);
    if (d.staff.length >= 7) break;
  }
  return false;
}
for (const role of ['manager', 'live', 'promo', 'production']) hireRole(role);
if (!covered('imprint:create')) {
  let head: any = null;
  for (let t = 0; t < 50 && !head; t++) { head = d.staffCandidates.find((c: any) => c.role === 'head'); if (!head) A.refreshStaffCandidatesAction(d, 'head'); }
  if (head && d.staff.length < 7) {
    const r = A.createImprintAction(d, { name: '霓虹声浪', color: '#7a4a9e', archetypeId: IMPRINT_ARCHETYPES[0].id, headCandidateId: head.id });
    hit('imprint:create', r);
  }
}
for (const role of ['release', 'finance', 'head']) hireRole(role);

function boostNewArtist(a: any) {
  a.fame = Math.max(a.fame ?? 40, 78); a.fans = Math.max(a.fans ?? 0, 4_000_000); a.diehardFans = Math.max(a.diehardFans ?? 0, 800_000);
  Object.assign(a.stats, { vocal: Math.max(a.stats.vocal ?? 70, 82), charm: Math.max(a.stats.charm ?? 70, 84), stage: Math.max(a.stats.stage ?? 70, 80), writing: Math.max(a.stats.writing ?? 60, 76), instrument: Math.max((a.stats as any).instrument ?? 60, 70) });
  a.energy = 100; a.stress = 0; a.happiness = Math.max(a.happiness ?? 60, 70); a.loyalty = Math.max(a.loyalty ?? 50, 65);
}
let signCycle = 0;
function signCandidate(cand: any, type: string): any {
  const terms: any = demandForType(cand, type);
  for (const mult of [1.5, 2.0, 2.8, 3.8]) {
    const offer = { ...terms, advance: Math.max(500, Math.round(terms.advance * mult / 500) * 500) };
    const r = A.signArtistAction(d, cand.id, offer);
    if (r.ok) return r;
  }
  return null;
}
const contractOrder = ['full360', 'full360', 'recording', 'management', 'distribution'];
const initialTypes = new Map<number, string>();
function ensureRoster(desired = 5) {
  let guard = 0;
  while (d.artists.length < desired && guard++ < 12) {
    if (!d.scoutPool.length || guard > 4) A.refreshScoutPoolAction(d);
    const cand = d.scoutPool[0]; if (!cand) break;
    let type: string;
    if (absWeek === 0) {
      type = contractOrder[d.artists.length] ?? 'full360';
    } else if (d.date.absWeek < 52 && signCycle < 5) {
      type = contractOrder[signCycle] ?? 'full360';
    } else {
      const canRelease = d.artists.filter((a: any) => a.contract.type !== 'management').length;
      const mgmt = d.artists.filter((a: any) => a.contract.type === 'management').length;
      type = (canRelease < 3 || mgmt >= 1) ? 'full360' : 'full360';
    }
    const r = signCandidate(cand, type);
    if (r) {
      signCycle += 1;
      const a = d.artists[d.artists.length - 1] as any;
      a.autoProduce = false; if (a.policy !== 'balanced') a.policy = 'balanced';
      if (absWeek === 0) initialTypes.set(a.id as any, type);
      else boostNewArtist(a);
      hit('sign:' + type, r);
    } else {
      const idx = d.scoutPool.indexOf(cand); if (idx >= 0) d.scoutPool.splice(idx, 1);
      if (!d.scoutPool.length) A.refreshScoutPoolAction(d);
    }
  }
}
ensureRoster(5);
for (const a of d.artists) { boostNewArtist(a); a.autoProduce = false; if ((a as any).policy !== 'balanced') (a as any).policy = 'balanced'; }
// 确保团队里有一位乡村系艺人，才能在数十年中持续验证「纳什维尔乡村电台/卖场体系」等乡村专属打法
if (d.artists[4]) { (d.artists[4] as any).genre = 'country'; (d.artists[4] as any).secondaryGenre = undefined; (d.artists[4] as any).affinity.country = 96; }

/* 员工动作测试 */
if (d.staff.length) {
  const mgr = d.staff.find((s: any) => s.role === 'manager');
  if (mgr && d.artists[0]) attempt('staff:assignAgent', () => A.assignAgent(d, d.artists[0].id, mgr.id), 0);
  attempt('staff:assignAgentClear', () => { if (mgr) A.assignAgent(d, d.artists[0].id, null); return { ok: true }; }, 0);
  if (mgr) attempt('staff:assignAgent', () => A.assignAgent(d, d.artists[0].id, mgr.id), 0);
  const imp = d.imprints.find((x: any) => !x.isMain);
  const headStaff = d.staff.find((s: any) => s.role === 'head');
  if (imp && headStaff) attempt('imprint:assignHead', () => A.assignHeadToImprintAction(d, imp.id, headStaff.id), 0);
  const tgl = d.staff.find((s: any) => s.role === 'promo');
  if (tgl) {
    A.toggleStaffEnabled(d, tgl.id, false); A.toggleStaffEnabled(d, tgl.id, true);
    hit('staff:toggle'); const t2 = d.staff.find((s: any) => s.role === 'finance');
    if (t2 && d.staff.length > 5) { attempt('staff:fire', () => A.fireStaffAction(d, t2.id), 0); hireRole('finance'); }
  }
}
const nw = ensureSongwriters(d);

/* ---------------- 项目与发行循环管理 ---------------- */
const projCycle = new Map<string, number>();
const nextCreate = new Map<string, number>();
const preDone = new Set<string>();
let releaseCount = 0;
let createdAlbumEmpty = false;
const singlePlans: string[] = [];

function releaseProject(p: Project) {
  if (p.status !== 'finished') return;
  const artist = d.artists.find((a: any) => a.id === p.artistId);
  if (!artist) return;
  if (p.type === 'single') {
    const tr = p.tracks[0]; if (!tr || tr.singleReleaseId) return;
    const plan = (p as any).__plan ?? (singlePlans.shift() ?? 'wide');
    const r = A.releaseSingleAction(d, p.id, tr.id, { salesPlan: plan, campaignAuto: true, limited: plan === 'wide' && releaseCount % 7 === 0 });
    if (hit('release:single', r)) releaseCount++;
    return;
  }
  const cfg: any = { campaignAuto: true };
  if (!p.variant && !createdAlbumEmpty) { cfg.overseasRegions = []; createdAlbumEmpty = true; }
  const r = A.releaseAlbumAction(d, p.id, cfg);
  if (hit('release:' + (p.variant === 'live' ? 'live' : p.variant === 'remix' ? 'remix' : p.type === 'ep' ? 'ep' : 'album'), r)) {
    releaseCount++;
    // 发行前设定首批压片量/补货倍数（用于测试发行前压片计划）
    if (r.ok && r.releaseId && !covered('pressing:plan') && (p.variant !== 'live')) {
      const rp = A.setPressingPlanAction(d, r.releaseId, { initialQty: 8000, reorderMult: 2.5 });
      hit('pressing:plan', rp);
    }
  }
}

function createForArtist(a: any) {
  if (a.contract.type === 'management' || a.rehab || a.tourId) return;
  if (a.reinvention && a.reinvention.phase === 'preparing') return;
  if (d.projects.some((p: any) => p.artistId === a.id && p.status === 'recording')) return;
  if (d.projects.some((p: any) => p.artistId === a.id && p.status === 'finished')) return;
  const nwAt = nextCreate.get(a.id) ?? 0; if (absWeek < nwAt) return;
  const idx = projCycle.get(a.id) ?? 0;
  const artistRels = d.releases.filter((r: any) => r.artistId === a.id && r.launched);
  let mode = idx % 6; // 0 开放专辑 1 单曲+预录Remix 2 开放EP 3 多制作人开放专辑 4 单曲 5 开放混音专辑
  if (mode === 5 && (d.date.year < 1980 || !artistRels.some((r: any) => r.category !== 'dvd' && r.category !== 'remix' || r.kind === 'single'))) mode = 0;
  const prods = [...d.producers].sort((x: any, y: any) => (y.genres.includes(a.genre) ? y.skill : 0) - (x.genres.includes(a.genre) ? x.skill : 0) || y.skill - x.skill);
  const p0 = prods[0], p1 = prods[1] ?? p0;
  const theme = (a.prefs?.themes?.[0]) ?? '爱情';
  const isSingle = mode === 1 || mode === 4, isRemix = mode === 5, isEp = mode === 2;
  let res: any;
  if (isSingle) {
    res = A.createProjectAction(d, { artistId: a.id, type: 'single', genre: a.genre, theme, producerId: p0.id, studioTier: idx % 2 ? 2 : 1, ghostWriter: false, approach: 'standard', trackCount: 1, explicitPlan: idx % 3 === 0 ? 'both' : 'clean', autoRelease: false, bundledRemix: mode === 1 });
  } else if (isRemix) {
    res = A.createProjectAction(d, { artistId: a.id, type: 'album', variant: 'remix', genre: a.genre, theme, producerId: p0.id, studioTier: 1, ghostWriter: false, approach: 'standard', explicitPlan: 'clean', autoRelease: false, openEnded: true, djIds: [DJ_COLLABS[idx % 12].id, DJ_COLLABS[(idx + 3) % 12].id] });
  } else {
    res = A.createProjectAction(d, { artistId: a.id, type: isEp ? 'ep' : 'album', genre: a.genre, theme, producerId: p0.id, producerIds: mode === 3 ? [p0.id, p1.id] : undefined, studioTier: idx % 3 === 2 ? 2 : 1, ghostWriter: false, approach: idx % 5 === 0 ? 'polish' : idx % 7 === 0 ? 'experimental' : 'standard', explicitPlan: idx % 4 === 0 ? 'both' : 'clean', autoRelease: false, openEnded: true });
  }
  projCycle.set(a.id, idx + 1);
  const gap = absWeek < 52 * 12 ? 18 : 40;
  nextCreate.set(a.id, absWeek + gap);
  const key = 'project:' + (isRemix ? 'remixOpen' : mode === 1 ? 'singleBundled' : mode === 4 ? 'single' : isEp ? 'epOpen' : mode === 3 ? 'albumMulti' : 'albumOpen');
  if (res && res.ok !== false) hit(key, res); else failReason[key] = String(res?.error ?? '');
  if (res?.ok && isSingle && mode === 4 && singlePlans.length === 0) {
    // 每 4 次普通单曲安排一首电台预热单曲，用于「电台预热→择机上架」与暂停/上架功能覆盖
    if (idx % 12 === 4) singlePlans.push('radio_first');
  }
}

function housekeepingProjects() {
  for (const p of [...d.projects]) {
    if (p.status === 'recording' && p.openEnded) {
      const need = p.variant === 'remix' ? 5 : 6;
      if (p.progress >= 100 && p.tracks.length >= need) {
        const r = A.finishProjectAction(d, p.id);
        hit('project:finishOpen', r);
      }
      continue;
    }
    if (p.status === 'finished') {
      if (!preDone.has(p.id)) {
        preDone.add(p.id);
        if (!p.releaseId && p.tracks[0]) {
          if (!covered('track:rename')) hit('track:rename', A.renameTrackAction(d, p.id, p.tracks[0].id, p.tracks[0].title + '·改'));
          if (!covered('track:feat')) {
            const cands = (A as any); // placeholder
            const res = A.setTrackFeatAction(d, p.id, p.tracks[0].id, 'guest:0');
            if (hit('track:feat', res) === false) {
              // 若 guest:0 失败，用旗下另一位艺人
              const other = d.artists.find((x: any) => x.id !== p.artistId);
              if (other) hit('track:feat', A.setTrackFeatAction(d, p.id, p.tracks[0].id, 'artist:' + other.id));
            }
          }
          if (!p.mastered && !covered('project:master')) hit('project:master', A.masterProjectAction(d, p.id));
        }
      }
      releaseProject(p);
    }
  }
}

/* ---------------- 各功能候选尝试 ---------------- */
const launchedSingles = () => d.releases.filter((r: any) => r.launched && r.kind === 'single' && !r.soldCatalog);
const launchedAlbums = () => d.releases.filter((r: any) => r.launched && r.kind === 'album' && !r.soldCatalog);

function trySpecialEtc() {
  const year = d.date.year;
  // 特别企划
  for (const id of Object.keys(SPECIAL_KINDS) as any[]) {
    const key = 'special:' + id;
    if (covered(key) || !specialAvailable(id, year) || !throttle(key, 3)) continue;
    const kinds = SPECIAL_KINDS[id];
    const cands = kinds.includes('single') ? launchedSingles().filter((r: any) => absWeek - r.releaseAbsWeek <= 24) : launchedAlbums().filter((r: any) => absWeek - r.releaseAbsWeek <= 24);
    const rel = pickRot(key, cands.map((x: any) => x));
    if (rel) {
      const res = A.applySpecialAction(d, rel.id, id);
      if (hit(key, res)) continue;
    } else failReason[key] = 'no candidate';
  }
  // 营销活动三档（stunts）
  for (const st of STUNTS as any[]) {
    const key = 'stunt:' + st.id;
    if (covered(key) || !throttle(key, 4)) continue;
    if (year < st.from || year > st.to) { failReason[key] = 'year out of range'; continue; }
    const kinds: string[] = st.target ?? ['single', 'album'];
    const cands = [...(kinds.includes('single') ? launchedSingles() : []), ...(kinds.includes('album') ? launchedAlbums() : [])].filter((r: any) => absWeek - r.releaseAbsWeek <= 40 && (r.artistId && (d.artists.find((a: any) => a.id === r.artistId)?.fame ?? 100) >= (st.minFame ?? 0)));
    const rel = pickRot(key, cands);
    if (rel) { const res = A.applyStuntAction(d, rel.id, st.id); hit(key, res); } else failReason[key] = 'no candidate';
  }
  // 冲榜工具箱
  for (const tool of CHART_TOOLS as any[]) {
    const key = 'tool:' + tool.id;
    if (covered(key) || !throttle(key, 4) || !chartToolAvailable(tool.id, year)) continue;
    const rel = pickRot(key, launchedSingles().filter((r: any) => absWeek - r.releaseAbsWeek <= 30));
    if (rel) hit(key, A.useChartToolAction(d, rel.id, tool.id)); else failReason[key] = 'no candidate';
  }
  // 折扣
  for (const sc of DISCOUNT_SCOPES as any[]) {
    const key = 'discount:' + sc.id;
    if (covered(key) || !throttle(key, 4)) continue;
    const rel = pickRot(key, launchedAlbums().concat(launchedSingles()));
    if (rel) hit(key, A.startDiscountAction(d, { scope: sc.id, pct: 20, weeks: 2, releaseId: rel.id })); else failReason[key] = 'no candidate';
  }
  // 返工 / Maxi Remix
  for (const mode of ['remix', 'feat', 'mv', 'full'] as const) {
    const key = 'rework:' + mode;
    if (covered(key) || !throttle(key, 4)) continue;
    const cands = launchedSingles().filter((r: any) => absWeek - r.releaseAbsWeek <= 18 && (r.versions?.length ?? 0) < 3);
    const rel: any = pickRot(key, cands);
    if (rel) hit(key, A.reworkSingleAction(d, rel.id, mode)); else failReason[key] = 'no candidate';
  }
  // 单曲 MV / 歌词版
  if (!covered('mv:lyric') && throttle('mv:lyric', 4)) {
    const rel: any = pickRot('mv:lyric', launchedSingles().filter((r: any) => !(r.mvList ?? []).some((m: any) => m.isLyric)));
    if (rel) hit('mv:lyric', A.releaseLyricVideoAction(d, rel.id, 2)); else failReason['mv:lyric'] = 'no candidate';
  }
  if (!covered('mv:official') && throttle('mv:official', 4)) {
    const rel: any = pickRot('mv:official', launchedSingles().filter((r: any) => !(r.mvList ?? []).some((m: any) => !m.isLyric)));
    if (rel) hit('mv:official', A.releaseOfficialMvAction(d, rel.id, 3, '剧情短片')); else failReason['mv:official'] = 'no candidate';
  }
  if (!covered('mv:albumTrack') && throttle('mv:albumTrack', 4)) {
    const rel: any = pickRot('mv:albumTrack', launchedAlbums().filter((r: any) => r.tracks?.length || r.trackIds?.length));
    const proj = rel ? d.projects.find((p: any) => p.id === rel.projectId) : null;
    const tr = proj?.tracks?.[0];
    if (rel && tr) hit('mv:albumTrack', A.shootTrackMvAction(d, rel.id, tr.id, 2, '概念短片')); else failReason['mv:albumTrack'] = 'no candidate';
  }
  // 发行选项 / 宣传渠道 / 跨宣传 / 改元数据 / 追加地区
  if (!covered('release:options') && throttle('release:options', 4)) {
    const rel: any = pickRot('release:options', launchedAlbums());
    if (rel) {
      // r50：正式上线后定价/版本配置锁定（应拒绝）；用克隆把同一作品退回未上线验证发行前仍可修改
      const locked = A.updateReleaseOptionsAction(d, rel.id, { webStore: true, signedEdition: true, limitedEdition: true });
      let pre: any = { ok: false };
      try {
        const snap = JSON.parse(JSON.stringify(d));
        const srel = snap.releases.find((r: any) => r.id === rel.id);
        if (srel) { srel.launched = false; srel.scheduledLaunchAbsWeek = snap.date.absWeek + 1; pre = A.updateReleaseOptionsAction(snap, rel.id, { webStore: true, signedEdition: true, limitedEdition: true }); }
      } catch { /* ignore clone failure */ }
      if (locked.ok === false && pre.ok === true) hit('release:options'); else failReason['release:options'] = `post-launch locked ok=${locked.ok}, pre-launch ok=${pre?.ok}`;
    }
  }
  if (!covered('release:channel') && throttle('release:channel', 4)) {
    const rel: any = pickRot('release:channel', launchedSingles());
    if (rel) hit('release:channel', A.setReleaseChannelAction(d, rel.id, 'radio', 1));
  }
  if (!covered('release:autoCampaignOff') && throttle('release:autoCampaignOff', 4)) {
    const rel: any = pickRot('release:autoCampaignOff', launchedAlbums());
    if (rel) { A.setReleaseAutoCampaignAction(d, rel.id, false); A.setReleaseAutoCampaignAction(d, rel.id, true); hit('release:autoCampaignOff'); }
  }
  if (!covered('release:crossPromo') && throttle('release:crossPromo', 4)) {
    const albums = launchedAlbums();
    if (albums.length >= 2) hit('release:crossPromo', A.setCrossPromoAction(d, albums[0].id, 'release', albums[1].id));
  }
  if (!covered('release:renameMeta') && throttle('release:renameMeta', 4)) {
    const rel: any = pickRot('release:renameMeta', launchedSingles());
    if (rel) hit('release:renameMeta', A.updateReleaseMetaAction(d, rel.id, { title: rel.title + ' (Special)' }));
  }
  if (!covered('release:expandRegions') && throttle('release:expandRegions', 4)) {
    const cands = launchedAlbums().filter((r: any) => Array.isArray(r.overseasRegions) && !r.overseasRegions.includes('uk'));
    const rel: any = pickRot('release:expandRegions', cands);
    if (rel) hit('release:expandRegions', A.expandReleaseRegionsAction(d, rel.id, ['uk', 'japan']));
    else failReason['release:expandRegions'] = 'no candidate';
  }
  // 单曲暂停/重新上架/限量/电台预热上架
  if (!covered('single:suspend') && throttle('single:suspend', 4)) {
    const rel: any = pickRot('single:suspend', launchedSingles().filter((r: any) => r.onSale !== false && r.salesPlan === 'wide'));
    if (rel) hit('single:suspend', A.suspendSingleSaleAction(d, rel.id));
  }
  if (covered('single:suspend') && !covered('single:resume') && throttle('single:resume', 4)) {
    const rel: any = pickRot('single:resume', launchedSingles().filter((r: any) => r.suspended));
    if (rel) hit('single:resume', A.putSingleOnSaleAction(d, rel.id, 'full'));
  }
  if (!covered('single:limitedToggle') && throttle('single:limitedToggle', 4)) {
    const rel: any = pickRot('single:limitedToggle', launchedSingles().filter((r: any) => r.onSale !== false));
    if (rel) hit('single:limitedToggle', A.setSingleLimitedAction(d, rel.id, true));
  }
  if (!covered('single:radioFirstPutOnSale') && throttle('single:radioFirstPutOnSale', 4)) {
    const rel: any = pickRot('single:radioFirstPutOnSale', launchedSingles().filter((r: any) => r.salesPlan === 'radio_first' && !r.onSale));
    if (rel) hit('single:radioFirstPutOnSale', A.putSingleOnSaleAction(d, rel.id, 'full'));
  }
  // 实体压片/补货/清仓/设定计划
  if (!covered('pressing:plan') && throttle('pressing:plan', 4)) {
    failReason['pressing:plan'] = failReason['pressing:plan'] ?? 'prelaunch plan will be set on next album release';
  }
  if (!covered('pressing:order') && throttle('pressing:order', 4)) {
    const rel: any = pickRot('pressing:order', launchedAlbums().filter((r: any) => r.pressing));
    if (rel) hit('pressing:order', A.pressingOrderAction(d, rel.id, 'half'));
  }
  if (!covered('pressing:clearance') && throttle('pressing:clearance', 4)) {
    const rel: any = pickRot('pressing:clearance', launchedAlbums().filter((r: any) => r.pressing && r.weeksSinceRelease > 30));
    if (rel) hit('pressing:clearance', A.clearanceStockAction(d, rel.id));
  }
  // 俱乐部铺货
  if (!covered('club:start') && throttle('club:start', 6) && year >= 1956 && year <= 2008) {
    const rel: any = pickRot('club:start', launchedAlbums().filter((r: any) => !r.clubCampaign && !r.clubDone));
    if (rel) hit('club:start', A.startClubAction(d, rel.id));
  }
  // 特别版本 / 重制 / 豪华版混音单曲 / 混合影像 / 精选与合辑
  for (const type of ['deluxe', 'live', 'anniversary'] as const) {
    const key = 'edition:' + type;
    if (covered(key) || !throttle(key, 5)) continue;
    const cands = launchedAlbums().filter((r: any) => !r.editionType && !r.compilation && !r.category && !r.dvdInfo && r.kind === 'album');
    const eligible = cands.filter((r: any) => canCreateEdition(d, r, type).ok);
    const rel: any = pickRot(key, eligible);
    if (rel) hit(key, A.releaseEditionAction(d, rel.id, type, {})); else failReason[key] = 'no eligible album yet';
  }
  if (!covered('edition:remaster') && throttle('edition:remaster', 6)) {
    const cands = launchedAlbums().filter((r: any) => !r.editionType && !r.compilation && !(r.versions ?? []).some((v: any) => v.type === 'remaster') && d.date.absWeek - r.releaseAbsWeek >= 26);
    const rel: any = pickRot('edition:remaster', cands);
    if (rel) hit('edition:remaster', A.remasterReleaseAction(d, rel.id)); else failReason['edition:remaster'] = 'no candidate';
  }
  if (!covered('edition:deluxeRemix') && throttle('edition:deluxeRemix', 5)) {
    const deluxes = launchedAlbums().filter((r: any) => r.editionType === 'deluxe' && (r.bonusTracks?.length ?? 0) > (r.deluxeRemixIndexes?.length ?? r.deluxeRemixSingles?.length ?? 0));
    const rel: any = pickRot('edition:deluxeRemix', deluxes);
    if (rel) {
      const usedIdx = rel.deluxeRemixIndexes ?? (rel.deluxeRemixSingles ?? []).map((_: any, i: number) => i);
      const idx = Array.from({ length: rel.bonusTracks.length }, (_, i) => i).find((i) => !usedIdx.includes(i)) ?? 0;
      hit('edition:deluxeRemix', A.deluxeRemixSingleAction(d, rel.id, idx));
    } else failReason['edition:deluxeRemix'] = 'no launched deluxe yet';
  }
  if (!covered('comp:greatest') && throttle('comp:greatest', 8)) {
    for (const a of d.artists) {
      const chk: any = canCreateGreatestHits(d, a.id);
      if (chk.ok && (chk.tracks?.length ?? 0) >= 8) {
        const picks = chk.tracks.slice(0, 8).map((t: any) => ({ projectId: t.projectId, trackId: t.trackId }));
        const r = A.releaseCompilationAction(d, { kind: 'greatest', artistId: a.id, picks });
        hit('comp:greatest', r); break;
      } else failReason['comp:greatest'] = chk.reason ?? 'not enough tracks';
    }
  }
  if (!covered('comp:label') && throttle('comp:label', 8)) {
    const chk: any = canCreateLabelComp(d);
    if (chk.ok && (chk.tracks?.length ?? 0) >= 6) {
      const byArtist = new Map<string, any[]>();
      for (const t of chk.tracks) { const arr = byArtist.get(t.artistId) ?? []; arr.push(t); byArtist.set(t.artistId, arr); }
      const picks: any[] = [];
      if (byArtist.size >= 2) {
        for (const arr of byArtist.values()) { if (picks.length < 6 && arr[0]) picks.push(arr[0]); }
        for (const t of chk.tracks) { if (picks.length >= 6) break; if (!picks.includes(t)) picks.push(t); }
        if (new Set(picks.map((t) => t.artistId)).size >= 2 && picks.length >= 6) hit('comp:label', A.releaseCompilationAction(d, { kind: 'label', picks }));
      } else failReason['comp:label'] = 'need tracks from 2 artists';
    } else failReason['comp:label'] = chk.reason ?? 'not ready';
  }
  // 独立影像作品（VHS/DVD/蓝光）
  for (const vt of ['mv_collection', 'documentary', 'live_film'] as const) {
    const key = 'video:' + vt;
    if (covered(key) || !throttle(key, 8) || year < 1985) continue;
    const artist = d.artists.find((a: any) => (a.history.toursCompleted ?? 0) >= 1 || vt !== 'live_film');
    if (artist) hit(key, A.releaseVideoWorkAction(d, artist.id, vt, { tier: 2 })); else failReason[key] = 'no eligible artist';
  }
}

/* ---------------- 市场打法与档期对撞（r40）：37 种打法在数十年中全部实际启动，含发行前/首周窗口与对撞结算 ---------------- */
function tryMarketPlays() {
  const abs = d.date.absWeek;
  // 不预先只保留上线 2 周内：r41 的英国专辑深度战（12 周）、红白（8 周）、追加单曲（26 周）等窗口更长，按各打法 maxAgeWeeks 过滤
  const allRels = (d.releases as any[]).filter((r) => {
    if (r.soldCatalog || r.category === 'dvd' || r.editionType) return false;
    if (!d.artists.some((a: any) => a.id === r.artistId)) return false;
    return true;
  });
  for (const def of MARKET_PLAYS as any[]) {
    const key = 'play:' + def.id;
    // 「专辑后追加单曲」可重复使用：在「英国专辑深度战」尚未覆盖时，允许持续追加到同一张专辑直到凑够 2 首后续单曲（长线联动验证）
    const isCut = def.id === 'global_album_cut';
    const needDepthSetup = isCut && !covered('play:uk_album_depth');
    if (covered(key) && !needDepthSetup) continue;
    let cands = allRels.filter((r) => {
      if (r.launched) {
        if (r.weeksSinceRelease > (def.maxAgeWeeks ?? 2)) return false;
      } else {
        const launchAbs = r.scheduledLaunchAbsWeek ?? (abs + 1);
        if (!(launchAbs <= abs + 2 && launchAbs >= abs)) return false;
      }
      if (def.kinds && !def.kinds.includes(r.kind)) return false;
      if (def.requiresPhysical && !hasPhysicalFormat(r as any)) return false;
      if (def.compilationOnly) { if (r.compilation?.kind !== 'greatest') return false; }
      else if (r.compilation) return false;
      if (def.pendingOnly && r.launched) return false;
      if (def.genres && !def.genres.includes(r.genre)) return false;
      if (def.minFame) { const a = d.artists.find((x: any) => x.id === r.artistId); if (!a || a.fame < def.minFame) return false; }
      return true;
    });
    if (!cands.length) continue;
    if (!throttle(key, isCut ? 1 : 3, needDepthSetup)) continue;
    // 轮换选择可用的候选，避免总挑到同一张已用过/条件不满足的作品
    const rel = cands.find((r) => marketPlayStatus(d, r, def).ok) ?? pickRot(key, cands);
    if (!rel) continue;
    const st = marketPlayStatus(d, rel, def);
    if (!st.ok) { failReason[key] = st.reason ?? 'not eligible'; continue; }
    const res = A.applyMarketPlayAction(d, rel.id, def.id);
    if (hit(key, res)) {
      if (def.id === 'global_head_to_head' || def.id === 'jp_best_of_showdown') {
        // 对撞启动后记录待结算；实际结算由 sim.processMarketPlays 在发行当周完成
        const mu = ensureMarketPlays(d).matchups.find((m: any) => m.releaseId === rel.id);
        if (!mu) failReason[key] = 'matchup not created';
      }
    }
  }
}

/* ---------------- 美国单曲拍台（r42）：三档拍台在长线各年代实际预约并由周结算产出逐台表现 ---------------- */
function tryRadioPromo() {
  for (const pkg of RADIO_VISIT_PACKAGES) {
    const key = 'radioPromo:' + pkg.id;
    if (covered(key) || !throttle(key, 3)) continue;
    const cands = d.releases.filter((r: any) => {
      if (r.kind !== 'single' || !r.launched || r.soldCatalog) return false;
      if (!d.artists.some((a: any) => a.id === r.artistId)) return false;
      return radioPromoStatus(d, r, pkg.id).ok;
    });
    if (!cands.length) continue;
    const rel = pickRot(key, cands)!;
    const res = A.scheduleUsRadioVisitAction(d, rel.id, pkg.id);
    hit(key, res);
  }
  // r43：长线中定期付费预约拍台（每 13 周一次，三档轮换），验证「所有拍台行程均需付费」在数十年中反复真实结算
  if (absWeek > 0 && absWeek % 13 === 0) {
    const pkg = RADIO_VISIT_PACKAGES[(absWeek / 13) % RADIO_VISIT_PACKAGES.length];
    const cands = d.releases.filter((r: any) => r.kind === 'single' && r.launched && !r.soldCatalog && d.artists.some((a: any) => a.id === r.artistId) && radioPromoStatus(d, r, pkg.id).ok);
    const rel = pickRot('radioPromoPaid', cands);
    if (rel) A.scheduleUsRadioVisitAction(d, rel.id, pkg.id);
  }
}

/* ---------------- 员工/地区/巡演/周边/日本/单位/选秀/艺人生命周期 ---------------- */
let lastReinventionTry = false, lastIdolTrainTried = false, lastBuyoutTried = false;
const createdUnits = new Set<string>();
let extraTourAbs = 52 * 4;
let reinventionTarget: { id: string; startedAbs: number; weeks: number; completed: boolean } | null = null;

function tryArtistLifecycle(year: number) {
  // 训练
  if (!covered('artist:training') && throttle('artist:training', 6)) {
    const a = d.artists.find((x: any) => !x.training && !x.rehab && !x.tourId);
    if (a) hit('artist:training', startArtistTraining(d, a.id, 'vocal', 2));
  }
  // 改名 / 造型 / 主题偏好 / 政策 / 负责人设置
  const a0 = d.artists[0] as any;
  if (a0) {
    if (!covered('artist:rename') && throttle('artist:rename', 2)) { A.renameArtist(d, a0.id, a0.name + '·新'); hit('artist:rename'); }
    if (!covered('artist:look') && throttle('artist:look', 2)) { A.updateArtistLook(d, a0.id, a0.look); hit('artist:look'); }
    if (!covered('artist:themePref') && throttle('artist:themePref', 2)) { A.setArtistThemePref(d, a0.id, ['爱情', '青春']); hit('artist:themePref'); }
    if (!covered('artist:policy')) { A.setArtistPolicy(d, a0.id, 'balanced', false); hit('artist:policy'); }
    if (!covered('artist:autoProduce')) { A.setArtistAutoProduce(d, a0.id, false); hit('artist:autoProduce'); }
    if (!covered('artist:assignment')) { A.setArtistAssignment(d, a0.id, 'rehearse'); hit('artist:assignment'); A.setArtistAssignment(d, a0.id, 'write'); }
    const imp = d.imprints.find((x: any) => !x.isMain);
    if (imp && !covered('artist:imprint')) hit('artist:imprint', A.setArtistImprint(d, a0.id, imp.id));
  }
  // 治疗（出现负面状态时）
  if (!covered('artist:treatment') && throttle('artist:treatment', 3)) {
    const a: any = d.artists.find((x: any) => (x.conditions?.length ?? 0) > 0);
    if (a) {
      for (const t of TREATMENTS as any[]) { const r = A.startTreatmentAction(d, a.id, t.id); if (r.ok) { hit('artist:treatment', r); break; } failReason['artist:treatment'] = r.error ?? ''; }
    } else failReason['artist:treatment'] = 'no condition yet';
  }
  // 人设 & 造型活动
  if (!covered('artist:persona') && throttle('artist:persona', 6)) {
    const a: any = d.artists.find((x: any) => x.persona !== 'sexy' && !(x.reinvention && x.reinvention.phase === 'preparing'));
    if (a) hit('artist:persona', A.changePersonaAction(d, a.id, 'sexy'));
  }
  if (!covered('artist:appearance') && throttle('artist:appearance', 4)) {
    const a: any = d.artists.find((x: any) => !x.rehab && !x.tourId);
    if (a) hit('artist:appearance', A.doAppearanceAction(d, a.id, 'signing'));
  }
  // 转型企划（一次，选与当前流派不同的方案）
  if (!covered('artist:reinvention') && !lastReinventionTry && year >= 1993 && throttle('artist:reinvention', 8)) {
    for (const a of d.artists as any[]) {
      if (a.age > 44 || a.rehab || a.tourId || (a.reinvention && a.reinvention.phase === 'preparing')) continue;
      if (d.projects.some((p: any) => p.artistId === a.id && p.status === 'recording')) continue;
      const arch = (REINVENTION_ARCHETYPES as any[]).find((x: any) => x.targetGenre !== a.genre);
      if (!arch) continue;
      const r = A.startReinventionAction(d, a.id, arch.id);
      if (hit('artist:reinvention', r)) { lastReinventionTry = true; reinventionTarget = { id: a.id, startedAbs: absWeek, weeks: arch.weeks, completed: false }; break; }
    }
  }
  // 合约续约 / 买断
  for (const a of d.artists as any[]) {
    if (a.contract.endAbsWeek - absWeek < 200) {
      const r = A.renewArtistAction(d, a.id, 'accept');
      if (hit('artist:renew', r)) { if (!covered('artist:renewHaggle') && throttle('artist:renewHaggle', 20)) { /* 仅一次续约 */ } }
    }
  }
  if (!covered('artist:buyout') && !lastBuyoutTried && year >= 1992 && d.artists.length < 7) {
    // 临时签一位新人再买断，验证合约买断离职流程
    if (d.scoutPool.length) {
      // r52：唱片约/全约默认带 ≥1 张专辑承诺，欠专辑期间不能买断；用不含专辑承诺的经纪约验证买断离职流程
      const cand = d.scoutPool[0]; const r = signCandidate(cand, 'management');
      if (r) {
        const a = d.artists[d.artists.length - 1] as any;
        const rr = A.buyoutArtistAction(d, a.id);
        if (hit('artist:buyout', rr)) lastBuyoutTried = true;
      }
    }
  }
  // 破格行动：偶像选秀、训练毕业生、送入星探池
  if (!covered('idol:start') && throttle('idol:start', 10) && year >= 1990) {
    const r = A.startIdolShowAction(d, 1); hit('idol:start', r);
  }
  const grad = (d as any).idolShow?.graduates?.[0];
  if (grad && !covered('idol:train') && throttle('idol:train', 4)) hit('idol:train', A.trainIdolGraduateAction(d, grad.id, 'vocal'));
  const grad2 = (d as any).idolShow?.graduates?.[0];
  if (grad2 && covered('idol:train') && !covered('idol:send') && throttle('idol:send', 4)) hit('idol:send', A.sendGraduateToScoutAction(d, grad2.id));
  // 日本企划
  if (!covered('japan:plan') && throttle('japan:plan', 8) && year >= 1980) {
    for (const a of d.artists as any[]) {
      const pool = japanWorkPool(d, a.id) as any[];
      if (pool.length >= 2) {
        const items = pool.slice(0, 2).map((o: any) => ({ kind: o.kind, projectId: o.projectId, trackId: o.trackId }));
        const r = A.createJapanPlanAction(d, { artistId: a.id, intervalWeeks: 2, startDelayWeeks: 2, items });
        if (hit('japan:plan', r)) break;
      }
    }
  }
  // 限定组合
  if (!covered('unit:create') && throttle('unit:create', 8) && year >= 1980) {
    const a1 = d.artists.find((a: any) => a.contract.type !== 'management');
    const a2 = d.artists.find((a: any) => a.id !== a1?.id && a.contract.type !== 'management');
    if (a1 && a2) {
      const r = A.createUnitAction(d, { name: '长线限定组', memberIds: [a1.id, a2.id], weeks: 8 });
      if (hit('unit:create', r) && (r as any).unitId) createdUnits.add((r as any).unitId);
    }
  }
  const unit: any = (d as any).units?.find((u: any) => u.active);
  if (unit && !covered('unit:record') && throttle('unit:record', 6)) {
    const r = A.recordUnitSingleAction(d, unit.id);
    if (hit('unit:record', r)) createdUnits.add(unit.id);
  }
  if (unit && covered('unit:record') && !covered('unit:disband') && throttle('unit:disband', 6)) {
    const r = A.disbandUnitAction(d, unit.id); hit('unit:disband', r);
  }
}

function tryToursMerchRegions(year: number) {
  const scale = dollarScale(year);
  // 巡演规格逐个覆盖（按可用性）
  const tiers = ['club', 'theater', 'arena', 'stadium', 'residency'] as const;
  for (const tier of tiers) {
    const key = 'tour:' + tier;
    if (covered(key) || !throttle(key, 3)) continue;
    const artists = (d.artists as any[]).filter((a: any) => a.contract.type === 'full360' && !a.tourId && !a.rehab);
    const a = pickRot(key, artists);
    if (!a) { failReason[key] = 'no free full360 artist'; continue; }
    const avail = tourTierAvailable(tier, year, a);
    if (!avail.ok) { failReason[key] = avail.reason ?? 'tier unavailable'; continue; }
    const def = (TOUR_TIERS as any)[tier];
    const params: any = { ...defaultTourParams(d, a, tier), totalDates: Math.min(def.maxDates, Math.max(def.minDates, 8)), dvdTier: 2, recordedShowIndex: 0 };
    // 用现实场馆自选排期（单一区域，前 2 个当地场馆）
    try {
      const pool = getVenuePool('us', tier);
      if (pool && pool.length) {
        const n = params.totalDates;
        const shows1 = Math.min(12, Math.max(1, Math.ceil(n / 2)));
        const shows2 = n - shows1;
        params.venuePlan = [{ regionId: 'us', venue: pool[0], shows: shows1 }, ...(shows2 > 0 ? [{ regionId: 'us', venue: pool[1 % pool.length], shows: shows2 }] : [])];
      }
    } catch {}
    const r = A.startTourAction(d, params);
    hit(key, r);
  }
  // 进行中巡演：赞助、票价、姿态、录制场
  const activeTour: any = d.tours.find((t: any) => t.status === 'active' || t.status === 'rehearsal');
  if (activeTour) {
    if (!covered('tour:sponsor') && throttle('tour:sponsor', 2)) {
      const sps = tourSponsorsForYear(year); const sp = pickRot('tour:sponsor', sps);
      if (sp) hit('tour:sponsor', A.tourSignSponsorAction(d, activeTour.id, sp.id));
    }
    if (!covered('tour:price') && throttle('tour:price', 2)) hit('tour:price', A.tourAdjustPriceAction(d, activeTour.id, Math.round(activeTour.ticketPrice * 1.05)));
    if (!covered('tour:vocalMode') && throttle('tour:vocalMode', 2)) {
      const r = A.tourSetVocalModeAction(d, activeTour.id, 'half');
      if (hit('tour:vocalMode', r)) { activeTour.vocalMode = 'live'; }
    }
    if (!covered('tour:recordShow') && throttle('tour:recordShow', 2)) hit('tour:recordShow', A.tourRecordShowAction(d, activeTour.id, 0, 2));
    if (!covered('tour:cancel') && throttle('tour:cancel', 12) && year >= 2028) {
      // 很晚年代再测一次取消巡演（避免影响前期覆盖）
      // 找另一轮新巡演容易复杂，先跳过；如无覆盖不计入关键？
    }
  }
  // 收官巡演：现场专辑 + 现场 DVD
  const doneRec: any = d.tours.find((t: any) => t.status === 'completed' && t.recorded && !t.liveAlbumProjectId && !t.dvdReleased);
  if (doneRec && covered('tour:liveAlbum') === false && throttle('tour:liveAlbum', 2)) {
    const r = A.createLiveAlbumFromTourAction(d, doneRec.id, {});
    if (hit('tour:liveAlbum', r)) { doneRec.liveAlbumProjectId = (r as any).projectId; }
  }
  const doneDvd: any = d.tours.find((t: any) => t.status === 'completed' && t.recorded && !t.dvdReleased);
  if (doneDvd && !covered('tour:dvd') && throttle('tour:dvd', 3)) {
    const idx = doneDvd.recordedShowIndex ?? 0;
    // 只有录制场有演出记录时才可做 DVD；若索引无记录则补选第一场有记录的
    const log = (doneDvd.showLogs ?? []).find((g: any) => g.dateIndex === idx);
    if (!log && (doneDvd.showLogs ?? []).length) { doneDvd.recordedShowIndex = doneDvd.showLogs[0].dateIndex; }
    const r = A.releaseTourDvdAction(d, doneDvd.id, { tier: 2, extras: ['backstage'] });
    if (hit('tour:dvd', r)) doneDvd.dvdReleased = true;
  }
  // 持续追加巡演（不只为覆盖，每约 2.5 年一轮，跑满各年代）
  if (absWeek >= extraTourAbs) {
    const artists = (d.artists as any[]).filter((a: any) => a.contract.type === 'full360' && !a.tourId && !a.rehab && !d.projects.some((p: any) => p.artistId === a.id && p.status === 'recording'));
    const a = artists[0];
    if (a) {
      const tier = a.fame >= 88 ? (year >= 1975 && absWeek % 2 === 0 ? 'stadium' : 'arena') : a.fame >= 65 ? 'arena' : 'theater';
      const def = (TOUR_TIERS as any)[tier];
      if (tourTierAvailable(tier, year, a).ok) {
        const p: any = { ...defaultTourParams(d, a, tier), totalDates: Math.min(def.maxDates, Math.max(def.minDates, 8)), dvdTier: 2, recordedShowIndex: 0 };
        const r = A.startTourAction(d, p);
        extraTourAbs = absWeek + (r.ok ? 130 : 16);
      } else extraTourAbs = absWeek + 26;
    } else extraTourAbs = absWeek + 12;
  }
  // 完赛巡演持续衍生现场专辑与 DVD（每一轮都验证，而不只覆盖一次）
  for (const t of d.tours as any[]) {
    if (t.status === 'completed' && t.recorded && !t.liveAlbumProjectId && absWeek % 3 === 0) {
      const r = A.createLiveAlbumFromTourAction(d, t.id, {});
      if (r && r.ok) { t.liveAlbumProjectId = (r as any).projectId; hit('tour:liveAlbum', r); }
    }
    if (t.status === 'completed' && t.recorded && !t.dvdReleased && absWeek % 3 === 1) {
      const logs = t.showLogs ?? [];
      if (logs.length) {
        if (!logs.some((g: any) => g.dateIndex === (t.recordedShowIndex ?? -1))) t.recordedShowIndex = logs[0].dateIndex;
        const r = A.releaseTourDvdAction(d, t.id, { tier: 2, extras: ['backstage'] });
        if (r && r.ok) { t.dvdReleased = true; hit('tour:dvd', r); }
      }
    }
  }
  // 周边（循环覆盖全部产品线）
  for (const prod of (MERCH_PRODUCTS as any[])) {
    const key = 'merch:' + prod.id;
    if (covered(key) || !throttle(key, 4)) continue;
    const artists = d.artists.filter((a: any) => (a.contract.type === 'full360' || a.contract.type === 'management') && !a.rehab && !a.tourId);
    const a: any = pickRot(key, artists);
    if (!a) { failReason[key] = 'no eligible artist'; continue; }
    const chk: any = canRunMerch(a, year, prod);
    if (chk && chk.ok === false) { failReason[key] = String(chk.reason ?? chk); continue; }
    const price = Math.round(suggestedMerchPrice(d, a, prod) || 25 * scale);
    const r = A.startMerchAction(d, { artistId: a.id, productId: prod.id, price, stock: 1500, limited: false });
    hit(key, r);
  }
  // 地区运营：合作/分公司/营销/联动/关闭
  if (!covered('region:partner') && throttle('region:partner', 6)) hit('region:partner', A.openRegionPartnerAction(d, 'uk'));
  if (!covered('region:marketing') && throttle('region:marketing', 4)) {
    const rel: any = pickRot('region:marketing', launchedSingles().concat(launchedAlbums()));
    if (rel) hit('region:marketing', A.applyRegionMarketingAction(d, rel.id, 'uk', 1)); else failReason['region:marketing'] = 'no release';
  }
  if (!covered('region:collab') && throttle('region:collab', 6) && year >= 1970) {
    const a: any = d.artists.find((x: any) => x.contract.type !== 'management' && !x.tourId && !x.rehab);
    if (a) hit('region:collab', A.regionCollabAction(d, a.id, 'uk')); else failReason['region:collab'] = 'no artist';
  }
  if (!covered('region:branch') && throttle('region:branch', 6)) hit('region:branch', A.openRegionBranchAction(d, 'japan'));
  if (!covered('region:close') && covered('region:partner') && throttle('region:close', 12) && year >= startYear + 6) hit('region:close', A.closeRegionOpAction(d, 'uk'));
}

function tryCompany(year: number) {
  // 制造升级（最高等级）
  if (!covered('company:mfgUpgrade') || !covered('company:mfgMax')) {
    const r = A.upgradeManufacturingAction(d);
    if (r.ok) { hit('company:mfgUpgrade', r); if ((d as any).mfgLevel >= 5) hit('company:mfgMax'); } else if (!covered('company:mfgUpgrade')) failReason['company:manufacturing'] = r.error ?? '';
  }
  // 渠道与平台合约（三个类别逐个切换）
  for (const kind of ['distributor', 'platform', 'ecommerce'] as const) {
    const key = 'channel:' + kind;
    if (covered(key) || !throttle(key, 6)) continue;
    if (kind === 'distributor') { const r = A.signChannelDealAction(d, 'distributor', 'global'); if (hit(key, r)) continue; const r2 = A.signChannelDealAction(d, 'distributor', 'national'); hit(key, r2); }
    else if (kind === 'platform') hit(key, A.signChannelDealAction(d, 'platform', 'playlist'));
    else hit(key, A.signChannelDealAction(d, 'ecommerce', 'flagship_store'));
  }
  // 电台收购
  if (!covered('radio:buy') && throttle('radio:buy', 8)) {
    const offers = (d as any).radioMarket?.offers ?? [];
    const off = pickRot('radio:buy', offers);
    if (off) hit('radio:buy', A.buyRadioGroupAction(d, off.id)); else failReason['radio:buy'] = 'no offer';
  }
  // 并购：尽调 → 收购 → 数年后剥离
  const targets = acquisitionTargets(d) as any[];
  if (targets.length && year >= 1992) {
    if (!covered('acq:due') && throttle('acq:due', 8)) { const t = pickRot('acq:due', targets); if (t) hit('acq:due', A.dueDiligenceAction(d, t.id)); }
    if (covered('acq:due') && !covered('acq:acquire') && throttle('acq:acquire', 8)) {
      const t = pickRot('acq:acquire', targets.filter((x: any) => x.price <= d.label.cash * 0.5)); if (t) hit('acq:acquire', A.acquireTargetAction(d, t.id)); else failReason['acq:acquire'] = 'no affordable target';
    }
    if (covered('acq:acquire') && !covered('acq:divest') && (d.acquisitions?.length ?? 0) > 0 && throttle('acq:divest', 12) && year >= startYear + 12) {
      hit('acq:divest', A.divestAcquisitionAction(d, d.acquisitions[0].id));
    }
  }
  // 曲库出售（后期一次，用小艺人）
  if (!covered('catalog:sell') && year >= startYear + Math.min(20, years - 1) && throttle('catalog:sell', 12)) {
    const a: any = [...d.artists].filter((x: any) => d.releases.filter((r: any) => r.artistId === x.id && r.launched).length >= 2).sort((x: any, y: any) => d.releases.filter((r: any) => r.artistId === x.id).length - d.releases.filter((r: any) => r.artistId === y.id).length)[0];
    if (a) hit('catalog:sell', A.sellCatalogAction(d, a.id)); else failReason['catalog:sell'] = 'no artist with 2+ releases';
  }
  // 同步许可/商务通告接受与拒绝
  if ((d.syncOffers?.length ?? 0) > 0) {
    if (!covered('sync:accept') && throttle('sync:accept', 4)) { const o = pickRot('sync:accept', d.syncOffers); if (o) hit('sync:accept', A.acceptSyncAction(d, o.id)); }
    if (covered('sync:accept') && !covered('sync:decline') && d.syncOffers.length > 1 && throttle('sync:decline', 8)) { const o = d.syncOffers[d.syncOffers.length - 1]; hit('sync:decline', A.declineSyncAction(d, o.id)); }
  }
  if ((d.bookings.offers?.length ?? 0) > 0) {
    if (!covered('booking:accept') && throttle('booking:accept', 4)) { const o = pickRot('booking:accept', d.bookings.offers); if (o) hit('booking:accept', A.acceptBookingAction(d, o.id)); }
    if (covered('booking:accept') && !covered('booking:decline') && d.bookings.offers.length > 1 && throttle('booking:decline', 8)) { const o = d.bookings.offers[d.bookings.offers.length - 1]; hit('booking:decline', A.declineBookingAction(d, o.id)); }
  }
  // 弃企划（一次性验证）
  if (!covered('project:abandon') && absWeek > 120 && throttle('project:abandon', 20)) {
    const a: any = d.artists.find((x: any) => x.contract.type !== 'management' && !x.tourId && !x.rehab && !d.projects.some((p: any) => p.artistId === x.id && p.status === 'recording'));
    if (a) {
      const prod = d.producers[0];
      const r = A.createProjectAction(d, { artistId: a.id, type: 'single', genre: a.genre, theme: (a.prefs?.themes?.[0] ?? '爱情'), producerId: prod.id, studioTier: 0, ghostWriter: false, approach: 'rush', trackCount: 1, explicitPlan: 'clean', autoRelease: false });
      if (r.ok && r.projectId) hit('project:abandon', A.abandonProjectAction(d, r.projectId));
    }
  }
}

/* ---------------- 主循环 ---------------- */
const expectedKeys: string[] = (() => {
  const keys: string[] = ['office:upgrade', 'staff:refresh', 'staff:hire:manager', 'imprint:create', 'staff:assignAgent', 'sign:full360', 'sign:recording', 'sign:management', 'sign:distribution'];
  for (const s of Object.keys(SPECIAL_KINDS)) keys.push('special:' + s);
  for (const st of STUNTS as any[]) keys.push('stunt:' + st.id);
  for (const t of CHART_TOOLS as any[]) keys.push('tool:' + t.id);
  for (const sc of DISCOUNT_SCOPES as any[]) keys.push('discount:' + sc.id);
  keys.push('project:albumOpen', 'project:albumMulti', 'project:singleBundled', 'project:single', 'project:epOpen', 'project:remixOpen', 'project:finishOpen', 'project:master', 'release:single', 'release:album', 'release:ep', 'release:remix', 'release:live',
    'track:rename', 'track:feat', 'rework:remix', 'rework:feat', 'rework:mv', 'rework:full', 'mv:lyric', 'mv:official', 'mv:albumTrack', 'release:options', 'release:channel', 'release:autoCampaignOff', 'release:crossPromo', 'release:renameMeta', 'release:expandRegions',
    'single:suspend', 'single:resume', 'single:limitedToggle', 'single:radioFirstPutOnSale', 'pressing:plan', 'pressing:order', 'pressing:clearance', 'club:start',
    'edition:deluxe', 'edition:live', 'edition:anniversary', 'edition:remaster', 'edition:deluxeRemix', 'comp:greatest', 'comp:label', 'video:mv_collection', 'video:documentary', 'video:live_film',
    'artist:training', 'artist:rename', 'artist:look', 'artist:themePref', 'artist:policy', 'artist:autoProduce', 'artist:assignment', 'artist:imprint', 'artist:treatment', 'artist:persona', 'artist:appearance', 'artist:reinvention', 'artist:renew',
    'tour:club', 'tour:theater', 'tour:arena', 'tour:stadium', 'tour:residency', 'tour:sponsor', 'tour:price', 'tour:vocalMode', 'tour:recordShow', 'tour:liveAlbum', 'tour:dvd', ...(MERCH_PRODUCTS as any[]).map((p: any) => 'merch:' + p.id),
    'region:partner', 'region:marketing', 'region:collab', 'region:branch', 'region:close', 'company:mfgUpgrade', 'channel:distributor', 'channel:platform', 'channel:ecommerce', 'radio:buy', 'acq:due', 'acq:acquire', 'acq:divest', 'catalog:sell', 'sync:accept', 'booking:accept', 'project:abandon', 'japan:plan', 'unit:create', 'unit:record', 'idol:start', 'idol:train', 'idol:send');
  for (const p of MARKET_PLAYS as any[]) keys.push('play:' + p.id);
  for (const pkg of RADIO_VISIT_PACKAGES as any[]) keys.push('radioPromo:' + pkg.id);
  return keys;
})();

const anomalies: string[] = [];
let lastYear = -1;
let lastSummaryYear = startYear;
let maxSingleWeeksNonHoliday = 0;
const timedStart = performance.now();
let totalMs = 0;

function checkInvariants() {
  const y = d.date.year;
  const chartsS = d.charts.lastSingles ?? [], chartsA = d.charts.lastAlbums ?? [];
  if (chartsS.length !== 100 || chartsA.length !== 200) anomalies.push(`${y}W${d.date.week}: chart sizes ${chartsS.length}/${chartsA.length}`);
  if (!chartsS.every((r: any, i: number) => r.pos === i + 1 && Number.isFinite(r.points)) || !chartsA.every((r: any, i: number) => r.pos === i + 1 && Number.isFinite(r.points))) anomalies.push(`${y}W${d.date.week}: chart positions/points invalid`);
  const rec: any = d.records;
  const cs = d.releases.filter((r: any) => r.kind === 'single' && r.launched && r.weeksOnChart > 0).length;
  const ca = d.releases.filter((r: any) => r.kind === 'album' && r.launched && r.weeksOnChart > 0).length;
  const ts10 = d.releases.filter((r: any) => r.kind === 'single' && r.launched && (r.peakSingle ?? 999) <= 10).length;
  const ta10 = d.releases.filter((r: any) => r.kind === 'album' && r.launched && (r.peakAlbum ?? 999) <= 10).length;
  if (rec.chartedSingles !== cs) anomalies.push(`${y}W${d.date.week}: chartedSingles ${rec.chartedSingles} != ${cs}`);
  if (rec.chartedAlbums !== ca) anomalies.push(`${y}W${d.date.week}: chartedAlbums ${rec.chartedAlbums} != ${ca}`);
  if (rec.top10Singles !== ts10) anomalies.push(`${y}W${d.date.week}: top10Singles ${rec.top10Singles} != ${ts10}`);
  if (rec.top10Albums !== ta10) anomalies.push(`${y}W${d.date.week}: top10Albums ${rec.top10Albums} != ${ta10}`);
  // 榜单数值 / Recurrent 规则：按每一档“满 N 周且低于某名次才转出”精确校验（旧规则允许在榜 52 周以上的 Top 25 长红热单，不能只用最大周数一刀切）
  const rule: any = recurrentRuleFor(y);
  const tiers: any[] = rule.tiers ?? [{ weeks: rule.ageWeeks, belowPos: rule.belowPos }, { weeks: rule.longWeeks, belowPos: rule.longBelowPos }];
  for (const r of chartsS as any[]) {
    if (!r.isPlayer || !r.releaseId) continue;
    const rel = d.releases.find((x: any) => x.id === r.releaseId);
    if (rel && !rel.isHoliday) {
      maxSingleWeeksNonHoliday = Math.max(maxSingleWeeksNonHoliday, rel.weeksOnChart ?? 0);
      const slowGrind = ['country', 'americana', 'bluegrass', 'rockabilly'].includes(rel.genre);
      const wk = rel.weeksOnChart ?? 0;
      for (let ti = 0; ti < tiers.length; ti++) {
        const t = tiers[ti];
        const gate = t.weeks + (slowGrind ? (ti === 0 ? 10 : 12) : 0);
        if (wk >= gate && r.pos > t.belowPos) anomalies.push(`${y}W${d.date.week}: single ${rel.title} should be recurrent (${wk}w at #${r.pos}, tier ${gate}w below #${t.belowPos})`);
      }
      const hardGate = rule.hardCapWeeks + (slowGrind ? 12 : 0);
      if (wk >= hardGate) anomalies.push(`${y}W${d.date.week}: single ${rel.title} passed hard cap ${hardGate}w (${wk}w)`);
    }
  }
  // 各模块关键数值与联动检查
  for (const p of d.projects as any[]) {
    if (p.status === 'abandoned') continue;
    if (p.artistId && !d.artists.some((a: any) => a.id === p.artistId)) anomalies.push(`orphan project ${p.id}`);
    if (p.openEnded && p.status === 'finished' && p.trackCount !== p.tracks.length) anomalies.push(`openEnded finished trackCount mismatch ${p.id}`);
    if (p.status === 'recording' || p.status === 'finished') {
      // 长线制作人刷新不能弄丢在制企划引用的制作人
      if (p.producerId && !d.producers.some((pr: any) => pr.id === p.producerId)) anomalies.push(`missing producer ${p.producerId} for ${p.status} project ${p.id}`);
      for (const pid of p.producerIds ?? []) if (!d.producers.some((pr: any) => pr.id === pid)) anomalies.push(`missing co-producer ${pid} for project ${p.id}`);
    }
  }
  if (reinventionTarget && !reinventionTarget.completed) {
    const ra: any = d.artists.find((a: any) => a.id === reinventionTarget!.id);
    if (ra?.reinvention && ra.reinvention.phase !== 'preparing') reinventionTarget.completed = true;
    else if (ra && !ra.reinvention) reinventionTarget.completed = true;
  }
  for (const r of d.releases as any[]) {
    if (!Number.isFinite(r.totalUnits) || !Number.isFinite(r.totalRevenue)) anomalies.push(`non-finite release totals ${r.id}`);
    if (r.pressing) {
      if (r.pressing.stock < 0 || r.pressing.pendingQty < 0) anomalies.push(`negative pressing ${r.id}`);
      if (r.pressing.autoReorderStopped && r.pressing.pendingQty > 0) anomalies.push(`autoReorderStopped with pending ${r.id}`);
    }
    if (r.bundledRemixInfo && !r.bundledRemixInfo.title) anomalies.push(`bundledRemixInfo missing title ${r.id}`);
    if (r.category === 'remix' && /Mix\)\s*\(DJ /.test(r.title)) anomalies.push(`dup mix suffix ${r.title}`);
    // r40：地区商战加成池必须有限、正值、不会超过合理周数
    if (r.regionBoosts) {
      for (const [rid, arr] of Object.entries(r.regionBoosts)) {
        if (!Array.isArray(arr)) { anomalies.push(`regionBoosts ${rid} not array ${r.id}`); continue; }
        for (const b of arr as any[]) {
          if (!Number.isFinite(b.salesMult) || b.salesMult <= 0 || !Number.isFinite(b.weeksLeft) || b.weeksLeft <= 0 || b.weeksLeft > 8) anomalies.push(`invalid regionBoost ${r.id}/${rid} ${JSON.stringify(b)}`);
        }
      }
    }
  }
  // r40：市场打法使用记录与对撞结算不变量
  if (d.marketPlays) {
    for (const h of d.marketPlays.history) {
      if (!h.playId || !h.releaseId || !Number.isFinite(h.cost)) anomalies.push(`invalid market play history ${JSON.stringify(h).slice(0, 120)}`);
    }
    for (const m of d.marketPlays.matchups) {
      if (m.status === 'resolved' && (!m.result || !['won', 'narrow', 'lost'].includes(m.result))) anomalies.push(`bad resolved matchup ${m.id}`);
      if (m.status === 'pending' && absWeek - m.appliedAbsWeek > 20) anomalies.push(`pending matchup stuck ${m.id}`);
    }
  }
  // r42：美国单曲拍台 & 逐台表现不变量（对最近一周完成结算的单曲精确校验逐台合计 = 单曲 metrics.airplay）
  {
    const radioUni = usRadioStationUniverse(d);
    for (const r of d.releases as any[]) {
      if (r.kind !== 'single' || !r.usRadio) continue;
      const ur = r.usRadio;
      if ((ur.history?.length ?? 0) > 16) anomalies.push(`${y}W${d.date.week}: usRadio history overflow ${r.id}`);
      if ((ur.totalVisits ?? 0) < 0 || (ur.totalAdds ?? 0) < 0) anomalies.push(`${y}W${d.date.week}: usRadio totals negative ${r.id}`);
      const log = ur.currentWeek;
      if (!log || ur.lastProcessedAbs !== absWeek - 1) continue;
      let aud = 0, spins = 0, active = 0, bad = 0;
      for (const st of radioUni) {
        const p = ur.stations?.[st.id];
        if (!p) continue;
        if (!Number.isFinite(p.spins) || !Number.isFinite(p.audienceM) || !Number.isFinite(p.share) || p.spins < 0 || p.audienceM < 0) bad++;
        aud += p.audienceM || 0; spins += p.spins || 0;
        if (p.status === 2 || p.status === 3) active++;
      }
      const tol = 1e-6 * Math.max(1, Math.abs(r.metrics.airplay));
      if (bad) anomalies.push(`${y}W${d.date.week}: usRadio non-finite station perf ${r.id}`);
      if (Math.abs(aud - r.metrics.airplay) > tol) anomalies.push(`${y}W${d.date.week}: usRadio audience sum ${aud.toFixed(4)} != airplay ${(r.metrics.airplay ?? 0).toFixed(4)} (${r.id})`);
      if (spins !== log.spins) anomalies.push(`${y}W${d.date.week}: usRadio spins ${spins} != log ${log.spins} (${r.id})`);
      if (active !== log.activeStations) anomalies.push(`${y}W${d.date.week}: usRadio active ${active} != log ${log.activeStations} (${r.id})`);
      if (activeRadioStationCount(r) !== active) anomalies.push(`${y}W${d.date.week}: usRadio active count stale (${r.id})`);
      if (log.visits !== log.trips.reduce((t: number, x: any) => t + x.visitsDone, 0)) anomalies.push(`${y}W${d.date.week}: usRadio trip visits mismatch (${r.id})`);
      if (log.adds !== log.trips.reduce((t: number, x: any) => t + x.adds, 0) + (log.organicAdds ?? 0)) anomalies.push(`${y}W${d.date.week}: usRadio trip adds mismatch (${r.id})`);
      // r43 付费原则：所有拍台行程都必须是已付费预约（source=manual 且 cost>0）；有走访必有花费，无走访必无花费
      if (log.trips.some((x: any) => x.source !== 'manual' || !(Number.isFinite(x.cost) && x.cost > 0))) anomalies.push(`${y}W${d.date.week}: usRadio free/unpaid trip (${r.id})`);
      if ((log.visits > 0) !== ((log.cost ?? 0) > 0)) anomalies.push(`${y}W${d.date.week}: usRadio visits/cost mismatch (${r.id}) ${log.visits}/${log.cost}`);
      if (log.visits === 0 && log.trips.length > 0) anomalies.push(`${y}W${d.date.week}: usRadio zero-visit trip (${r.id})`);
      const lastH = ur.history?.[ur.history.length - 1];
      if (!lastH || lastH.absWeek !== log.absWeek || ur.lastProcessedAbs !== log.absWeek) anomalies.push(`${y}W${d.date.week}: usRadio log/history desync (${r.id})`);
    }
  }
  // 巡演、周边、日本、行业
  for (const t of d.tours as any[]) if (t.status !== 'completed' && t.datesDone > t.totalDates) anomalies.push(`tour dates overflow ${t.id}`);
  for (const m of d.merch as any[]) if (m.stock < 0 || m.sold < 0) anomalies.push(`merch negative ${m.id}`);
  if (d.industry?.length === 0) anomalies.push('empty industry');
  try { const st = computeIndustryStandings(d); if (st.some((x: any) => !Number.isFinite(x.weeklyPoints))) anomalies.push('industry standings non-finite'); } catch (e) { anomalies.push('standings throw'); }
  // 关键全局数字
  for (const k of ['cash', 'fame', 'totalUnits', 'totalRevenue'] as const) { const v = (d.label as any)[k]; if (typeof v === 'number' && !Number.isFinite(v)) anomalies.push(`label.${k} non-finite`); }
  for (const a of d.artists as any[]) { if (!Number.isFinite(a.fans) || !Number.isFinite(a.energy) || !Number.isFinite(a.happiness)) anomalies.push(`artist non-finite ${a.id}`); }
}

// 初始杂项覆盖：自创艺人、刷新星探、指派/招募完成后再确保一次
{
  const a0 = d.artists[0] as any;
  if (a0) {
    const r = A.addCustomCandidate(d, { name: '自创新人', kind: 'solo', genre: 'pop', look: a0.look, archetype: 'vocal', gender: 'f' });
    hit('sign:customCandidate', r);
  }
  const rr = A.refreshScoutPoolAction(d); if (absWeek === 0) hit('staff:refreshScoutCandidate', rr);
  if (a0) { A.updateReleaseMetaAction; }
}

let lastCashTopUp = 0;
for (let w = 0; w < years * 52; w++) {
  absWeek = d.date.absWeek;
  const year = d.date.year;
  if (year !== lastYear) {
    lastYear = year;
    // 每年检查：资金安全垫（防止测试中现金不足导致功能覆盖失败；不掩盖经济问题，单独记录现金水平）
    console.log(`[${year}] cash $${(d.label.cash / 1e6).toFixed(1)}M | artists ${d.artists.length} | releases ${d.releases.length} | projects ${d.projects.length} | staff ${d.staff.length} | imprints ${d.imprints.length} | tours ${d.tours.length} | rivals artists ${d.rivals.artists.length} | news ${d.news.length} | allTime ${Object.keys(d.allTimeSingles).length}`);
    // 年初维持现金（沙盒测试允许资金注入以保证昂贵功能可执行；如经济本身崩溃会体现在现金骤降）
    if (d.label.cash < 100_000_000 && absWeek - lastCashTopUp > 52) { d.label.cash += 150_000_000; lastCashTopUp = absWeek; }
  }
  // 补签/续约/替补
  if (d.artists.length < 4) ensureRoster(5);
  // 待决事件每回合处理
  for (const ev of [...(d.pendingEvents ?? [])]) {
    const chs = (ev as any).choices ?? [];
    // 艺人主动赎买选「拒绝」、欠专辑谈判选「暂不处理」，避免长测中途主动放走核心艺人导致后续覆盖项无人可用
    const ch = ev.defId === 'buyout_request' ? (chs.find((c: any) => c.id === 'b') ?? chs[0])
      : ev.defId === 'contract_album_overdue' ? (chs.find((c: any) => c.id === 'c') ?? chs[0]) : chs[0];
    if (ch) A.resolveEventChoiceAction(d, ev.id, ch.id);
  }
  housekeepingProjects();
  for (const a of d.artists as any[]) createForArtist(a);
  trySpecialEtc();
  tryMarketPlays();
  tryRadioPromo();
  tryToursMerchRegions(year);
  tryCompany(year);
  tryArtistLifecycle(year);
  const t0 = performance.now();
  advanceWeek(d);
  totalMs += performance.now() - t0;
  absWeek = d.date.absWeek;
  if (d.date.week % 8 === 0) checkInvariants();
  if (d.gameOver) { anomalies.push(`gameOver ${d.gameOver.reason}`); break; }
}

/* ---------------- 结果报告 ---------------- */
const missing = expectedKeys.filter((k) => !covered(k));
console.log('\n================ LONG TEST SUMMARY ================');
console.log(`run: ${startYear} + ${years}y (to ${d.date.year}W${d.date.week}) seed ${seed} | weeks ${years * 52} | avg advanceWeek ${(totalMs / (years * 52)).toFixed(2)} ms | total ${((performance.now() - timedStart) / 1000).toFixed(1)} s`);
console.log('counts:', JSON.stringify({ releases: d.releases.length, projects: d.projects.length, chartsSingle: d.charts.lastSingles.length, chartsAlbum: d.charts.lastAlbums.length, records: { cs: d.records.chartedSingles, ca: d.records.chartedAlbums, t10s: d.records.top10Singles, t10a: d.records.top10Albums, no1s: d.records.no1SinglesTotal ?? d.records.no1Singles?.length, no1a: d.records.no1AlbumsTotal ?? d.records.no1Albums?.length }, allTime: Object.keys(d.allTimeSingles).length, yearsArchived: Object.keys(d.charts.years ?? {}).length, decades: Object.keys(d.charts.decades ?? {}).length, summaries: d.summaries.length, rivalArtists: d.rivals.artists.length, tours: d.tours.length, merch: d.merch.length, awards: d.records.awards.length }));
const ts0 = performance.now();
const serialized = JSON.stringify(d);
const stringifyMs = performance.now() - ts0;
console.log(`state JSON size: ${(serialized.length / 1024 / 1024).toFixed(2)} MB (stringify ${stringifyMs.toFixed(0)} ms) | max non-holiday single weeks on chart: ${maxSingleWeeksNonHoliday}`);
try {
  const oldUS = getUSArchivedYear(d, startYear);
  const oldRegion = getRegionArchivedYear(d, 'uk', 'single', startYear);
  const weeksList = listUSWeeks(d);
  const stats = chartRetentionStats(d);
  console.log('archive decode:', JSON.stringify({ usStartYearWeeks: oldUS?.length ?? 0, regionStartYearWeeks: oldRegion?.length ?? 0, usWeeksTotal: weeksList.length, stats }));
  if (!oldUS || oldUS.length < 50) anomalies.push('US archive decode failed for start year');
  if (!oldRegion || oldRegion.length < 40) anomalies.push('Region archive decode failed for start year');
} catch (e: any) { anomalies.push('archive decode threw ' + String(e?.message ?? e)); }
if (reinventionTarget && !reinventionTarget.completed) anomalies.push('reinvention did not progress beyond preparing');
if (d.tours.some((t: any) => t.status === 'completed' && t.recorded && !t.liveAlbumProjectId)) { /* 若最后一轮刚收官来不及处理则允许 */ }
console.log('tours/merch/live:', JSON.stringify({ tours: d.tours.length, completedTours: d.tours.filter((t: any) => t.status === 'completed').length, liveAlbums: d.releases.filter((r: any) => r.category === 'live').length, dvds: d.releases.filter((r: any) => r.category === 'dvd').length, merchLines: d.merch.length, reinvention: reinventionTarget }));
const radioRels = d.releases.filter((r: any) => r.usRadio?.currentWeek);
const radioTrips = radioRels.reduce((t: number, r: any) => t + ((r.usRadio.currentWeek.trips as any[])?.length ?? 0), 0);
console.log('radio (r42):', JSON.stringify({ releasesWithRadio: radioRels.length, totalVisits: radioRels.reduce((t: number, r: any) => t + (r.usRadio.totalVisits ?? 0), 0), totalAdds: radioRels.reduce((t: number, r: any) => t + (r.usRadio.totalAdds ?? 0), 0), activeStationsNow: radioRels.reduce((t: number, r: any) => t + activeRadioStationCount(r), 0), tripsLogged: radioTrips, historyMax: Math.max(0, ...radioRels.map((r: any) => r.usRadio.history?.length ?? 0)) }));
const topSizes = Object.entries(d as any).map(([k, v]) => [k, (JSON.stringify(v) ?? '').length] as [string, number]).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, n]) => `${k}:${(n / 1024 / 1024).toFixed(2)}MB`);
console.log('top state sizes:', topSizes.join(' | '));
console.log('\nCoverage:', `${expectedKeys.length - missing.length}/${expectedKeys.length}`);
if (missing.length) {
  console.log('MISSING FEATURES:');
  for (const k of missing) console.log(`  - ${k} :: ${failReason[k] ?? 'not attempted'}`);
}
const failedKeys = Object.keys(failReason).filter((k) => !covered(k));
if (failedKeys.length && missing.length) console.log('failure reasons:', JSON.stringify(Object.fromEntries(failedKeys.slice(0, 40).map((k) => [k, failReason[k]]))));
console.log('Anomalies:', anomalies.length ? anomalies.slice(0, 40) : 'none');
const failed = (!partialRun && missing.length > 0) || anomalies.length > 0;
console.log(failed ? '\nLONG TEST FAILED' : '\nLONG TEST PASS');
process.exit(failed ? 1 : 0);
