/* r1027 回归：
 * 1) 专辑/EP 量产 filler：流派与主题多样化（不再全部沿用专辑主流派与单一主题），异流派曲目走单流派混搭。
 * 2) 危机公关自动化：绯闻 / 社媒翻车 / 人设崩塌由宣传（PR）岗应急处置；日常公关投放仍按 pr 分工，事件应急对齐 manager/booking/finance 角色开关、不额外卡 pr 下放；关闭开关、无在岗公关、现金安全垫不足时留给老板拍板。
 * 3) 美国口径校准：移除日本特典商法、韩国 사재기 两条非美专属冲榜工具；韩日粉丝向体验（签售/握手会）下线，官方 FC 触达不再吃日韩欢迎度加成。
 */
import { newGame, emptyFinanceReport } from '../src/game/sim';
import { makeRng } from '../src/game/rng';
import {
  batchProduceFiller, fillerBatchPreview,
} from '../src/game/projects';
import {
  autoResolveEvents, buildTabloidScandal, buildSocialScandal, buildExpose,
} from '../src/game/events';
import { CHART_TOOLS } from '../src/game/charttools';
import { FAN_CHANNELS, FAN_EXPERIENCE_DEFS, fanChannelReach } from '../src/game/superfans';
import { isDelegated } from '../src/game/delegation';
import type { Artist, GameState, PendingEvent, PendingChoice, Project, RoleId, StaffMember, Track, GenreId } from '../src/game/types';
import { GENRE_MAP } from '../src/game/genres';

let fails = 0; let oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => {
  if (cond) oks++; else fails++;
  console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`);
};
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

function mkStaff(role: RoleId, skill: number, enabled = true, id = `${role}_${skill}`): StaffMember {
  return {
    id, role, name: `测试${role}${skill}`, skill, salary: 0, trait: '敬业', bio: '',
    look: { skin: 0, hair: 0, hairColor: 0, outfit: 0, bg: 0 } as any,
    hiredAbsWeek: 0, enabled, style: role === 'manager' ? 'balanced' : undefined, capacity: 3, assignedArtistIds: [],
  };
}

function addArtist(d: GameState, id = 'a_r1027', patch: Partial<Artist> = {}): Artist {
  const a = clone(d.scoutPool[0].artist) as any;
  a.id = id; a.name = 'r1027 歌手'; a.kind = 'solo'; a.traits = []; a.conditions = []; a.energy = 90; a.stress = 10; a.happiness = 65;
  a.fatigue = 0; a.creativity = 60; a.fame = 30; a.fans = 500_000; a.diehardFans = 100_000; a.publicRep = 60; a.fandomRep = 60; a.buzz = 25;
  a.policy = 'manual'; a.assignment = 'rest'; a.agentId = null; a.autoProduce = false;
  a.tourId = null; a.booking = null; a.promoCycle = null; a.training = null; a.rehab = null; a.reinvention = null; a.mediaPenaltyWeeks = 0; a.cooldowns = {};
  a.stats = { ...a.stats, writing: 78, vocal: 78, charm: 80, stage: 74 };
  a.affinity = { ...a.affinity, pop: 92, hiphop: 88, trap: 80, rock: 54 };
  Object.assign(a, patch);
  d.artists.push(a);
  return d.artists[d.artists.length - 1];
}

function fullDelegation(over: Partial<Record<'pr' | 'fan' | 'tour' | 'release' | 'produce' | 'schedule' | 'merch' | 'booking' | 'renew', boolean>> = {}) {
  return { schedule: true, produce: true, release: true, pr: true, fan: true, tour: true, merch: true, booking: true, renew: true, ...over };
}

/* ============================== 1) filler 流派 / 主题多样化 ============================== */
{
  const d = newGame({ companyName: 'r1027', color: '#333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 102701 });
  d.label.cash = 20_000_000;
  const a = addArtist(d);
  const mkTrack = (i: number, over: Partial<Track> = {}): Track => ({
    id: `tk_base_${i}`, title: `基础曲目 ${i}`, trackNo: i, quality: 84, hook: 80, durationSec: 210,
    note: '正式录制', genre: 'pop', genreMix: ['pop', 'hiphop'], theme: '派对', themes: ['派对', '爱情'], producerId: 'pr0', producerName: '测试制作人', ...over,
  } as Track);
  const proj = {
    id: 'p_r1027', artistId: a.id, title: '多样化测试 EP', type: 'ep', genre: 'pop', theme: '派对', themes: ['派对', '爱情'],
    genreMix: ['pop', 'hiphop'], status: 'finished', collection: true, tracks: [mkTrack(1), mkTrack(2), mkTrack(3)], trackCount: 3,
    cohesion: 80, weeklyCost: 0, totalCost: 120000, mastered: false, producerId: d.producers[0]?.id ?? 'pr0', studioTier: 1,
    ghostWriter: false, approach: 'standard', explicitPlan: 'clean', funnel: 0, preHype: 0, preSinglesReleased: 0, notes: [],
    createdAbsWeek: d.date.absWeek, createdYear: d.date.year, cover: { palette: 1, pattern: 1, font: 0, shape: 0 },
  } as unknown as Project;
  d.projects.push(proj);

  const pv = fillerBatchPreview(d, proj, 8);
  check('filler 预览：仍给出成本 / 均质 / 整体性预估，且 gem 概率在 8–24% 区间',
    pv.ok && pv.gemChance >= 8 && pv.gemChance <= 24, { gemChance: pv.gemChance, estQ: pv.estQuality, reason: pv.reason });

  const res = batchProduceFiller(d, makeRng(102701), proj.id, 8);
  const added = res.ok ? res.added ?? [] : [];
  const genres = [...new Set(added.map((t) => t.genre))];
  const themes = [...new Set(added.map((t) => t.themes[0]))];
  const altMix = added.filter((t) => t.genreMix.length === 1);
  const genreValid = added.every((t) => !!GENRE_MAP[t.genre as GenreId] && t.genreMix.every((g) => !!GENRE_MAP[g as GenreId]));
  check('r1027 批量 filler：8 首全部生成，流派合法、混搭合法、主题为非空单主题',
    res.ok && added.length === 8 && genreValid,
    { ok: res.ok, error: res.error, added: added.length });
  check('r1027 批量 filler：流派不再全部沿用主流派（出现 ≥2 个流派），主题不再单一（≥2 个主题），异流派曲目走单流派混搭',
    genres.length >= 2 && themes.length >= 2 && altMix.length >= 1,
    { genres, themes, altMix: altMix.map((t) => t.genre), total: added.length });
}

/* ============================== 2) 危机事件自动角色标记 ============================== */
{
  const d = newGame({ companyName: 'r1027', color: '#333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed: 102702 });
  const a = addArtist(d);
  const builders = [
    { defId: 'tabloid_scandal', ev: buildTabloidScandal(d, makeRng(1), a) },
    { defId: 'social_scandal', ev: buildSocialScandal(d, makeRng(2), a) },
    { defId: 'manufactured_expose', ev: buildExpose(d, makeRng(3), a) },
  ];
  const allMarked = builders.every(({ ev }) => ev.autoRole === 'promo' && ev.autoChoiceId === 'a'
    && ev.artistId === a.id && !!ev.choices.find((c) => c.id === 'a'));
  check('绯闻 / 社媒翻车 / 人设崩塌三起危机事件均登记 autoRole=promo、autoChoiceId=a（可交公关部自动回应）',
    allMarked,
    builders.map(({ defId, ev }) => ({ defId, autoRole: ev.autoRole, autoChoiceId: ev.autoChoiceId, artistId: ev.artistId })));
}

/* ============================== 3) 公关自动代劳与老板保留边界 ============================== */
function mkPrWorld(seed: number, opts: { promoEnabled?: boolean; staffEnabled?: boolean; prDelegated?: boolean; cash?: number } = {}) {
  const d = newGame({ companyName: 'r1027', color: '#333', logo: 0, startYear: 2020, difficulty: 'sandbox', seed });
  d.label.cash = opts.cash ?? 5_000_000;
  d.staff = opts.staffEnabled === false ? [] : [mkStaff('promo', 2, true, 'pr_r1027')];
  d.automation.promoEnabled = opts.promoEnabled !== false;
  const a = addArtist(d, 'a_pr', { delegation: fullDelegation({ pr: opts.prDelegated !== false }) as Artist['delegation'] });
  d.pendingEvents = [];
  return d;
}
function synthScandal(d: GameState, artistId: string, cost = 1000): PendingEvent {
  return {
    id: 'ev_pr_synth', defId: 'tabloid_scandal', category: 'label', title: '绯闻缠身（合成）', text: '测试危机公关',
    absWeek: d.date.absWeek, year: d.date.year, week: d.date.week, artistId,
    choices: [
      { id: 'a', label: '道歉 + 危机公关', hint: '', outcomeText: '公关压下了风波。', effects: [{ kind: 'cash', amount: -cost }, { kind: 'reputation', artistId, publicRep: -2, fandomRep: -1, buzz: 4 }] },
      { id: 'b', label: '冷处理', hint: '', outcomeText: '沉默被解读为默认。', effects: [{ kind: 'reputation', artistId, publicRep: -6, fandomRep: -3, buzz: 10 }] },
    ],
    autoRole: 'promo' as RoleId, autoChoiceId: 'a',
  };
}
{
  // 公关在岗 + 开关开启 + pr 已下放 + 现金充足 → 自动由公关回应
  const on = mkPrWorld(102703);
  const a = on.artists[0];
  on.pendingEvents = [synthScandal(on, a.id)];
  autoResolveEvents(on, emptyFinanceReport(on.date.year, on.date.week, on.date.absWeek, on.label.cash));
  const resolved = on.resolvedEvents[on.resolvedEvents.length - 1];
  check('公关在岗、权责开启且 pr 已下放：丑闻自动由宣传岗回应（auto=true / autoBy=公关名 / 不再挂起）',
    on.pendingEvents.length === 0 && !!resolved && resolved.defId === 'tabloid_scandal' && resolved.auto === true && resolved.autoBy === '测试promo2',
    { pending: on.pendingEvents.length, resolved: resolved && { defId: resolved.defId, auto: resolved.auto, autoBy: resolved.autoBy } });

  // 关闭宣传自动化开关 → 留给老板
  const off = mkPrWorld(102704, { promoEnabled: false });
  off.pendingEvents = [synthScandal(off, off.artists[0].id)];
  autoResolveEvents(off, emptyFinanceReport(off.date.year, off.date.week, off.date.absWeek, off.label.cash));
  check('关闭宣传自动化开关：公关不自动处理，丑闻仍挂在收件箱等老板拍板', off.pendingEvents.length === 1 && off.resolvedEvents.length === 0, { pending: off.pendingEvents.length });

  // 无公关在岗 → 留给老板
  const none = mkPrWorld(102705, { staffEnabled: false });
  none.pendingEvents = [synthScandal(none, none.artists[0].id)];
  autoResolveEvents(none, emptyFinanceReport(none.date.year, none.date.week, none.date.absWeek, none.label.cash));
  check('无公关岗：丑闻不会被凭空自动处理', none.pendingEvents.length === 1 && none.resolvedEvents.length === 0, { pending: none.pendingEvents.length });

  // 老板保留 pr 权责：日常公关投放不越权；但丑闻应急仍由在岗公关部标准处置（应急对齐 manager/booking/finance，不额外卡 pr 下放）
  const kept = mkPrWorld(102706, { prDelegated: false });
  kept.pendingEvents = [synthScandal(kept, kept.artists[0].id)];
  check('委派读路径：pr 保留给老板时 isDelegated(s, artist, "pr") = false', !isDelegated(kept, kept.artists[0], 'pr'));
  autoResolveEvents(kept, emptyFinanceReport(kept.date.year, kept.date.week, kept.date.absWeek, kept.label.cash));
  const keptResolved = kept.resolvedEvents[kept.resolvedEvents.length - 1];
  check('老板保留 pr 权责：日常投放不越权；丑闻应急仍由在岗公关自动处置',
    kept.pendingEvents.length === 0 && !!keptResolved && keptResolved.auto === true && keptResolved.autoBy === '测试promo2',
    { pending: kept.pendingEvents.length, auto: keptResolved && keptResolved.auto, autoBy: keptResolved && keptResolved.autoBy });

  // 现金安全垫不足 → 留给老板
  const poor = mkPrWorld(102707, { cash: 1000 });
  poor.pendingEvents = [synthScandal(poor, poor.artists[0].id, 1000)];
  autoResolveEvents(poor, emptyFinanceReport(poor.date.year, poor.date.week, poor.date.absWeek, poor.label.cash));
  check('公关在岗但现金安全垫不足：不强行自动花钱，丑闻留给老板', poor.pendingEvents.length === 1 && poor.resolvedEvents.length === 0, { pending: poor.pendingEvents.length });
}

/* ============================== 4) 美国口径：非美工具 / 韩日粉丝体验下线 ============================== */
{
  const ids = CHART_TOOLS.map((t) => t.id);
  check('非美专属冲榜工具已移除：日本特典商法、韩国 사재기 不在工具箱内',
    !ids.includes('jp_tokuten') && !ids.includes('kr_sajaegi'), { ids });
  check('美国 / 通用冲榜工具保留：垃圾时段 spin、渠道压货回购、粉丝团购、数字多版本、YouTube 买播放、流媒体套利',
    ['late_night_spin', 'channel_stuffing', 'fan_bulk', 'digital_bundle', 'yt_views', 'stream_farm'].every((x) => ids.includes(x)), { ids });

  const expIds = FAN_EXPERIENCE_DEFS.map((e) => e.id);
  check('韩日偶像向粉丝体验（签售 / 握手会 特典会）已下线；美国式 Meet & Greet / Soundcheck 保留',
    !expIds.includes('fan_sign') && expIds.includes('meet_greet') && expIds.includes('soundcheck'), { expIds });

  const official = FAN_CHANNELS.find((c) => c.id === 'official')!;
  const a: Artist = { regionPop: { japan: 95, korea: 90, us: 40, uk: 40, other: 40 } } as Artist;
  check('官方年费 FC 触达不再吃日韩欢迎度加成（fanChannelReach 恒为基础触达系数）',
    fanChannelReach(a, official) === official.reachMult, { reach: fanChannelReach(a, official), base: official.reachMult });
}

console.log(fails === 0 ? `\nR1027 AUDIT PASS (${oks} checks)` : `\nR1027 AUDIT FAIL (${fails} failed / ${oks} ok)`);
process.exit(fails ? 1 : 0);
