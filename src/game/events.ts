/* 戏剧性事件系统：艺人丑闻/酒驾/入狱/赎买/重录旧作/包装露馅、世界事件、选择结算与自动化处理 */
import {
  Artist, EventEffect, FinanceReport, GameState, NewsTone, PendingChoice, PendingEvent, Release, ScoutCandidate, StaffMember, WorldModifier,
} from './types';
import { Rng, clamp, makeRng, round } from './rng';
import { dollarScale, genreFitLabel } from './eras';
import { CONDITION_DEFS, CONDITION_MAP, TREATMENTS, TREATMENT_MAP, addCondition, hasCondition, removeCondition, conditionMods } from './conditions';
import { addFans, bumpRadioRep, FAN_CAP, hasTrait, TRAITS, TRAIT_MAP, demandForType, generateScoutCandidate, statAvg } from './artists';
import { findArtistById, findProjectById, findReleaseById, news, applySalesBoost, applyStreamBoost } from './releases';
import { roleEnabled, roleStaff } from './roles';
import { GENRE_MAP } from './genres';
import { scandalHitRegions } from './global';
import { albumCommitmentOf, albumWaiverPrice, alumniRerecordBlocked, contractBuyoutMult, INDENTURED_RERECORD_BAN_WEEKS, indenturedBuyoutLocked, INDENTURED_POACH_THRESHOLD, albumCommitmentForYears } from './contracts';
import { isAntiBlackActive } from './community';
import { clearAlumniLife } from './alumni';
import { assignNewArtistAgent, applyStaffTakeover } from './staffhandover';
import { BOSS_AGENT_CAP, officeDef } from './staff';
import { refreshArtistStatuses } from './status';

/* ------------------------------- 效果执行 ------------------------------- */

export function applyEffects(s: GameState, effects: EventEffect[], sourceLabel?: string, report?: FinanceReport): void {
  const year = s.date.year;
  for (const eff of effects) {
    switch (eff.kind) {
      case 'cash':
        // r47：周推进中自动结算的事件现金收支记入当周财报（公司总部）；玩家手动拍板（无 report）仍立即入账
        if (report) {
          if (eff.amount > 0) { report.revenueTotal += eff.amount; report.divisions.corporate.revenue += eff.amount; }
          else { report.otherCosts += -eff.amount; report.costTotal += -eff.amount; report.divisions.corporate.costs += -eff.amount; }
        } else {
          s.label.cash += eff.amount;
          if (eff.amount > 0) s.label.totalRevenue += eff.amount; else s.label.totalCosts += -eff.amount;
        }
        break;
      case 'artistStat': {
        const a = findArtistById(s, eff.artistId);
        if (!a) break;
        if (eff.stat === 'fans') { a.fans = Math.min(FAN_CAP, Math.max(100, Math.round(eff.pct ? a.fans * (1 + eff.delta / 100) : a.fans + eff.delta))); a.diehardFans = Math.min(a.fans, Math.round(a.diehardFans ?? a.fans * 0.2)); }
        else if (eff.stat === 'fame') a.fame = clamp(a.fame + eff.delta, 0, 100);
        else if (eff.stat === 'stress') a.stress = clamp(a.stress + eff.delta, 0, 100);
        else if (eff.stat === 'happiness') a.happiness = clamp(a.happiness + eff.delta, 0, 100);
        else if (eff.stat === 'energy') a.energy = clamp(a.energy + eff.delta, 0, 100);
        else if (eff.stat === 'creativity') a.creativity = clamp(a.creativity + eff.delta, 0, 100);
        else if (eff.stat === 'loyalty') a.loyalty = clamp(a.loyalty + eff.delta, 0, 100);
        break;
      }
      case 'fansPct': {
        const a = findArtistById(s, eff.artistId);
        if (a) addFans(a, 1 + eff.pct / 100, eff.pct > 0 ? eff.pct / 300 : eff.pct / 200);
        break;
      }
      case 'fame': {
        const a = findArtistById(s, eff.artistId);
        if (a) a.fame = clamp(a.fame + eff.delta, 0, 100);
        break;
      }
      case 'artistTraitAdd': {
        const a = findArtistById(s, eff.artistId);
        if (a && !a.traits.includes(eff.traitId)) a.traits.push(eff.traitId);
        break;
      }
      case 'releaseHeat': {
        const r = findReleaseById(s, eff.releaseId);
        if (r) r.heat = clamp(r.heat + eff.delta, 0, 100);
        else {
          // 可能是项目预热
          const p = findProjectById(s, eff.releaseId);
          if (p) p.preHype = clamp(p.preHype + eff.delta, 0, 32);
        }
        break;
      }
      case 'releaseViral': {
        const r = findReleaseById(s, eff.releaseId);
        if (r) applyStreamBoost(r, { weeks: eff.weeks, mult: eff.mult, label: eff.label });
        break;
      }
      case 'releaseMomentum': {
        const r = findReleaseById(s, eff.releaseId);
        if (r) {
          if (eff.radio) r.radioMomentum = clamp(r.radioMomentum + eff.radio, 0, 1.25);
          if (eff.heat) r.heat = clamp(r.heat + eff.heat, 0, 100);
        }
        break;
      }
      case 'worldMod': {
        s.worldMods = s.worldMods.filter((m) => m.id !== eff.mod.id);
        s.worldMods.push({ ...eff.mod });
        break;
      }
      case 'radioBan': {
        const a = findArtistById(s, eff.artistId);
        if (a) {
          const publicRep = a.publicRep ?? 55;
          const scaled = Math.max(1, Math.round(eff.weeks * (1.25 - publicRep / 160)));
          a.radioBanWeeks = Math.max(a.radioBanWeeks ?? 0, scaled);
          a.radioBanReason = eff.reason;
          bumpRadioRep(a, -3);
          a.buzz = clamp((a.buzz ?? 25) + 8, 0, 100);
          a.publicRep = clamp(publicRep - 5, 0, 100);
          scandalHitRegions(a, 1.5);
          news(s, `📵 电台封杀 ${a.name}（${scaled} 周）`, 'bad', `受“${eff.reason}”影响，多家电台集团宣布暂停播放 ${a.name} 的所有歌曲，为期约 ${scaled} 周。`, 'player', '🚫');
        }
        break;
      }
      case 'artistAge': {
        const a = findArtistById(s, eff.artistId);
        if (a) a.happiness = clamp(a.happiness + eff.delta, 0, 100);
        break;
      }
      case 'conditionAdd': {
        const a = findArtistById(s, eff.artistId);
        if (a) addCondition(a, eff.conditionId, s.date.absWeek);
        break;
      }
      case 'conditionRemove': {
        const a = findArtistById(s, eff.artistId);
        if (a) { removeCondition(a, eff.conditionId); if (a.rehab && a.rehab.conditionId === eff.conditionId && a.rehab.kind !== 'jail') a.rehab = null; }
        break;
      }
      case 'reputation': {
        const a = findArtistById(s, eff.artistId);
        if (a) {
          // r59：反黑控评保护期内，负面口碑损伤 -35%（粉丝控评组压热搜/澄清）
          const shield = isAntiBlackActive(s, eff.artistId) ? 0.65 : 1;
          if (eff.publicRep != null) {
            const delta = eff.publicRep < 0 ? eff.publicRep * shield : eff.publicRep;
            a.publicRep = clamp((a.publicRep ?? 55) + delta, 0, 100);
            if (eff.publicRep < 0) scandalHitRegions(a, clamp(Math.abs(delta) / 5, 0.3, 1.3));
          }
          if (eff.fandomRep != null) {
            const delta = eff.fandomRep < 0 ? eff.fandomRep * shield : eff.fandomRep;
            a.fandomRep = clamp((a.fandomRep ?? 55) + delta, 0, 100);
          }
          if (eff.buzz != null) a.buzz = clamp((a.buzz ?? 25) + eff.buzz, 0, 100);
        }
        break;
      }
      case 'manufactured': {
        const a = findArtistById(s, eff.artistId);
        if (a) a.manufactured = clamp((a.manufactured ?? 0) + eff.delta, 0, 100);
        break;
      }
      case 'startRehab': {
        const a = findArtistById(s, eff.artistId);
        const def = TREATMENT_MAP[eff.treatmentId];
        if (a && def) {
          a.rehab = { conditionId: def.target[0] ?? '', label: def.name, kind: def.kind, weeksLeft: def.weeks, totalWeeks: def.weeks, weeklyCost: Math.round(def.weeklyCostBase * dollarScale(year)), desc: def.desc };
        }
        if (a && eff.treatmentId === 'rehab') { /* note: 剧中事件的康复走 startRehab 通用逻辑 */ }
        break;
      }
      case 'mediaPenalty': {
        const a = findArtistById(s, eff.artistId);
        if (a) a.mediaPenaltyWeeks = Math.max(a.mediaPenaltyWeeks ?? 0, eff.weeks);
        break;
      }
      case 'artistLeave': {
        const idx = s.artists.findIndex((a) => a.id === eff.artistId);
        if (idx >= 0) {
          const a = s.artists[idx];
          const commit = albumCommitmentOf(a, s.date.absWeek);
          if (commit.left > 0 && !eff.waivedAlbums) {
            news(s, `⛔ ${a.name} 的合约仍未履行完毕`, 'bad', `${a.name} 的合约还欠 ${commit.left} 张原创录音室专辑（已交付 ${commit.delivered}/${commit.required}），不能单方面解约；请续签新约或通过谈判豁免解决。`, 'player', '⛔');
            break;
          }
          a.leftAbsWeek = s.date.absWeek;
          a.leftReason = a.leftReason ?? (eff.waivedAlbums ? 'waived' : 'contract_expired');
          a.mastersWithCompany = a.contract.type === 'full360' || a.contract.type === 'recording' || a.contract.type === 'indentured';
          if (a.retiredAbsWeek == null) clearAlumniLife(a);
          a.status = 'active';
          a.policy = 'manual';
          a.promoCycle = null;
          a.tourId = null;
          a.booking = null;
          // 结束其进行中的计时项目与未发行的已完成企划（保留已发行作品作为厂牌曲库档案）
          for (const p of s.projects) if (p.artistId === a.id && (p.status === 'recording' || p.status === 'finished')) p.status = 'abandoned';
          for (const st of s.staff) if (st.assignedArtistIds) st.assignedArtistIds = st.assignedArtistIds.filter((id) => id !== a.id);
          // 取消未开始/进行中的巡演
          for (const t of s.tours) if (t.artistId === a.id && (t.status === 'rehearsal' || t.status === 'active')) t.status = 'cancelled';
          s.alumni.push(a);
          s.artists.splice(idx, 1);
          s.pendingEvents = s.pendingEvents.filter((e) => !(e.artistId === a.id && (e.defId === 'contract_renewal' || e.defId === 'contract_album_overdue')));
          s.bookings.offers = s.bookings.offers.filter((o) => o.artistId !== a.id);
          const ownsMasters = a.mastersWithCompany;
          news(s, `👋 ${a.name} 离开 ${s.label.name}`, 'drama', `${a.name} 与公司的合约正式终止，即日起不再属于旗下艺人。${ownsMasters
            ? '其已发行作品的母带与录音版权仍归公司所有：旧作继续为公司产生销售收入，公司也可继续制作精选集 / 再版 / 纪念版 / 混音专辑 / 影像作品，或在曲库交易中出售曲库（未发行的录制企划随离队终止）。'
            : `按本次合约（${a.contract.type === 'management' ? '经纪约' : '发行授权约'}）母带与录音版权归艺人所有：离队后公司不再拥有新的录音版权（未发行的录制企划随离队终止）。`}`, 'player', '🚪');
        }
        break;
      }
      case 'rerecord': {
        const a = findArtistById(s, eff.artistId);
        if (a) {
          a.rerecordedAbsWeek = s.date.absWeek;
          if (eff.labelCash) {
            if (report) { report.revenueTotal += eff.labelCash; report.divisions.label.revenue += eff.labelCash; }
            else { s.label.cash += eff.labelCash; s.label.totalRevenue += eff.labelCash; }
          }
        }
        break;
      }
      case 'projectHype': {
        const p = findProjectById(s, eff.projectId);
        if (p) p.preHype = clamp(p.preHype + eff.delta, 0, 32);
        break;
      }
      case 'inboundSign': {
        signInboundCandidate(s, eff.candidateId);
        break;
      }
      case 'news':
        news(s, eff.text, eff.tone ?? 'info', sourceLabel, 'player');
        break;
    }
  }
}

/* ------------------------------- 事件构建辅助 ------------------------------- */

let pendingCounter = 0;

function mk(s: GameState, defId: string, category: PendingEvent['category'], title: string, text: string, choices: PendingChoice[], extra: Partial<PendingEvent> = {}): PendingEvent {
  pendingCounter += 1;
  return {
    id: `ev${s.seq++}_${pendingCounter}`, defId, category, title, text, absWeek: s.date.absWeek, year: s.date.year, week: s.date.week, choices, ...extra,
  };
}

function cashLabel(v: number): string {
  if (v === 0) return '无费用';
  return `${v > 0 ? '收入' : '花费'} $${Math.abs(Math.round(v)).toLocaleString()}`;
}

function eligibleArtists(s: GameState): Artist[] {
  // 休养/治疗/服刑中的艺人不参与常规周事件（此前三元表达式写反，导致健康艺人被排除、所有常规艺人事件几乎不触发）
  return s.artists.filter((a) => !a.rehab);
}

function pickReleaseForArtist(s: GameState, artistId: string, recentWeeks = 16): Release | undefined {
  const list = s.releases.filter((r) => r.artistId === artistId && r.launched && s.date.absWeek - r.releaseAbsWeek <= recentWeeks && r.heat >= 12);
  if (!list.length) return undefined;
  list.sort((a, b) => (b.kind === 'single' ? 1 : 0) - (a.kind === 'single' ? 1 : 0) || b.heat - a.heat);
  return list[0];
}

/* ------------------------------- 事件模板 ------------------------------- */

interface BuiltEvent extends PendingEvent {}

function buildBandFight(s: GameState, rng: Rng, artist: Artist): BuiltEvent {
  const member = rng.pick(artist.members.slice(1));
  const scale = dollarScale(s.date.year);
  return mk(s, 'band_fight', 'artist', `${artist.name} 排练室爆发内讧`, `据工作人员透露，${artist.name} 的${member.role} ${member.name} 与主唱在创作方向上爆发激烈争吵，排练一度中断，团队气氛降到冰点。`, [
    { id: 'a', label: '老板做东，请全队吃饭调解', hint: `${cashLabel(-3000 * scale)} · 化解矛盾，默契与成员快乐回升`, recommended: true, outcomeText: '一顿饭聊开了心结，乐队重新回到排练室，默契比之前更好。', effects: [{ kind: 'cash', amount: -Math.round(3000 * scale) }, { kind: 'artistStat', artistId: artist.id, stat: 'happiness', delta: 4 }, { kind: 'artistStat', artistId: artist.id, stat: 'stress', delta: -5 }] },
    { id: 'b', label: '力挺主唱，压下不同声音', hint: '团队默契下降 · 主唱快乐 +4', outcomeText: '主唱得到了支持，但其他成员心里憋着一口气，排练气氛变得微妙。', effects: [{ kind: 'artistStat', artistId: artist.id, stat: 'happiness', delta: 3 }, { kind: 'artistStat', artistId: artist.id, stat: 'stress', delta: 3 }, { kind: 'reputation', artistId: artist.id, fandomRep: -1 }] },
    { id: 'c', label: '冷处理，让他们自己解决', hint: '默契下滑 · 压力 +4', outcomeText: '没人出面的结果就是冷战继续，接下来的配合明显生硬。', effects: [{ kind: 'artistStat', artistId: artist.id, stat: 'stress', delta: 4 }, { kind: 'artistStat', artistId: artist.id, stat: 'happiness', delta: -3 }] },
  ], { artistId: artist.id, autoRole: 'manager', autoChoiceId: 'a' });
}

export function buildTabloidScandal(s: GameState, rng: Rng, artist: Artist): BuiltEvent {
  const scale = dollarScale(s.date.year);
  const headlines = [`${artist.name} 深夜派对失态被拍`, `${artist.name} 被曝与神秘人酒店过夜`, `${artist.name} 在采访中口无遮拦惹怒粉丝`, `${artist.name} 被前工作人员爆料耍大牌`];
  const hp = rng.pick(headlines);
  const prCost = Math.round((12000 + artist.fame * 800) * scale);
  return mk(s, 'tabloid_scandal', 'label', `绯闻缠身：${hp}`, `八卦媒体 ${hp}，话题迅速冲上热搜。品牌方与电台都在观望你的处理方式，${artist.name} 的公众口碑与粉圈口碑正面临考验。`, [
    { id: 'a', label: '立刻公开道歉 + 危机公关', hint: `${cashLabel(-prCost)} · 公众口碑 -2、粉圈口碑 -1，不遭封杀`, outcomeText: '及时的道歉与专业的公关把火苗压了下去，舆论很快转移了注意力。', effects: [{ kind: 'cash', amount: -prCost }, { kind: 'reputation', artistId: artist.id, publicRep: -2, fandomRep: -1, buzz: 4 }] },
    { id: 'b', label: '冷处理，不回应不解释', hint: '电台封杀 6 周、公众口碑 -6、粉圈口碑 -3，话题度 +10', outcomeText: '沉默被解读为默认，几家电台以“形象不符”为由暂时下架了歌曲。', effects: [{ kind: 'radioBan', artistId: artist.id, weeks: 6, reason: '绯闻缠身却拒绝回应' }, { kind: 'reputation', artistId: artist.id, publicRep: -6, fandomRep: -3, buzz: 10 }] },
    ...((hasTrait(artist, 'drama') || hasTrait(artist, 'party')) ? [
      { id: 'c', label: '借势炒作：把黑红也算流量', hint: '电台封杀 8 周、公众口碑 -8，但话题度 +18、死忠话题度拉满', outcomeText: '这波“黑红”确实带来了铺天盖地的讨论，但主流电台选择与你保持距离。', effects: [{ kind: 'radioBan' as const, artistId: artist.id, weeks: 8, reason: '负面缠身' }, { kind: 'reputation' as const, artistId: artist.id, publicRep: -8, fandomRep: 1, buzz: 18 }] as EventEffect[] },
      { id: 'd', label: '发声明怼回去，硬刚媒体', hint: '话题度 +12、粉圈口碑 +2，但公众口碑 -4、可能被电台抵制', outcomeText: '粉丝为你的硬气叫好，但路人缘和电台关系都受了点伤。', effects: [{ kind: 'reputation' as const, artistId: artist.id, publicRep: -4, fandomRep: 2, buzz: 12 }, { kind: 'radioBan' as const, artistId: artist.id, weeks: 3, reason: '与媒体公开冲突' }] as EventEffect[] },
    ] : []),
  ], { artistId: artist.id, autoRole: 'promo', autoChoiceId: 'a' });
}

function buildDui(s: GameState, rng: Rng, artist: Artist): BuiltEvent {
  const scale = dollarScale(s.date.year);
  const fine = Math.round(8000 * scale);
  const lawyer = Math.round(35000 * scale);
  const pr = Math.round(18000 * scale);
  return mk(s, 'dui_arrest', 'label', `🚨 ${artist.name} 酒驾被捕`, `${artist.name} 凌晨驾车被警方拦查，酒精测试严重超标，当场被带回警局。消息一出立刻登上各大媒体头条，电台与品牌方纷纷观望。`, [
    { id: 'a', label: '认罪认罚，公开道歉', hint: `${cashLabel(-fine - pr)} · 电台封杀 5 周、入狱 1 周，公众口碑 -5`, outcomeText: '认错态度诚恳，舆论没有继续发酵，但电台还是暂时下架了歌曲。', effects: [{ kind: 'cash', amount: -fine - pr }, { kind: 'radioBan', artistId: artist.id, weeks: 5, reason: '酒驾被捕' }, { kind: 'reputation', artistId: artist.id, publicRep: -5, fandomRep: -2, buzz: 8 }], payload: { jail: 1 } as never },
    { id: 'b', label: '花重金请顶级律师周旋', hint: `${cashLabel(-lawyer)} · 电台封杀 2 周，不入狱，公众口碑 -3`, outcomeText: '顶级律师把刑期压到了社区服务，但“花钱脱罪”的议论还是让部分电台选择了谨慎。', effects: [{ kind: 'cash', amount: -lawyer }, { kind: 'radioBan', artistId: artist.id, weeks: 2, reason: '酒驾被捕' }, { kind: 'reputation', artistId: artist.id, publicRep: -3, buzz: 6 }] },
    { id: 'c', label: '沉默应对，交给时间', hint: '电台封杀 8 周、入狱 2 周、公众口碑 -9、粉圈口碑 -4', outcomeText: '没有任何解释，节目和代言纷纷暂停合作，粉丝也感到失望。', effects: [{ kind: 'cash', amount: -fine }, { kind: 'radioBan', artistId: artist.id, weeks: 8, reason: '酒驾被捕且拒绝回应' }, { kind: 'reputation', artistId: artist.id, publicRep: -9, fandomRep: -4, buzz: 12 }] },
  ], { artistId: artist.id });
}

// 为“入狱”提供轻量封装：通过 startRehab 的变体在 applyEffects 前预处理
function normalizeEventForApply(s: GameState, ev: PendingEvent, choice: PendingChoice): void {
  // 简化：某些选项用特殊 payload 以 JSON 方式标记
  void s; void ev; void choice;
}

function buildJail(s: GameState, rng: Rng, artist: Artist): BuiltEvent {
  const scale = dollarScale(s.date.year);
  const lawyer = Math.round((90000 + artist.fame * 1400) * scale);
  const settle = Math.round((55000 + artist.fame * 650) * scale);
  const reasons = ['酒吧斗殴致人受伤', '涉毒被警方查获', '涉嫌偷逃税款', '与狗仔冲突被控伤人'];
  const reason = rng.pick(reasons);
  return mk(s, 'jail_event', 'label', `⚖️ ${artist.name} 因${reason}面临牢狱之灾`, `警方通报：${artist.name} 因${reason}被正式起诉。检方建议判处监禁，律师团队表示可以争取减刑或庭外和解。`, [
    { id: 'a', label: '天价律师团争取轻判', hint: `${cashLabel(-lawyer)} · 入狱 2 周、电台封杀 4 周、公众口碑 -4`, outcomeText: '律师团把刑期压到最短，但看守所的两周已经让巡演和通告全部停摆。', effects: [{ kind: 'cash', amount: -lawyer }, { kind: 'radioBan', artistId: artist.id, weeks: 4, reason }, { kind: 'reputation', artistId: artist.id, publicRep: -4, fandomRep: -1, buzz: 8 }], payload: { jail: 2 } as never },
    { id: 'b', label: '庭外和解，赔偿了事', hint: `${cashLabel(-settle)} · 不入狱、电台封杀 4 周、公众口碑 -5`, outcomeText: '赔了一大笔钱换来和解，但“用钱摆平”的标签还是跟着你。', effects: [{ kind: 'cash', amount: -settle }, { kind: 'radioBan', artistId: artist.id, weeks: 4, reason }, { kind: 'reputation', artistId: artist.id, publicRep: -5, buzz: 6 }] },
    { id: 'c', label: '认罪伏法，入狱服刑', hint: '入狱 8 周、电台封杀 14 周、公众口碑 -10、粉圈口碑 -6', outcomeText: '艺人被当庭收押，铁窗生涯开始，粉丝在法院外举牌声援，但主流舆论并不宽容。', effects: [{ kind: 'radioBan', artistId: artist.id, weeks: 14, reason }, { kind: 'reputation', artistId: artist.id, publicRep: -10, fandomRep: -6, buzz: 14 }], payload: { jail: 8 } as never },
  ], { artistId: artist.id });
}

function buildBuyout(s: GameState, rng: Rng, artist: Artist, price: number, albumComp = 0): BuiltEvent {
  const scale = dollarScale(s.date.year);
  const raise = Math.round((artist.contract.advance * 0.35 + 20000 * scale));
  const commit = albumCommitmentOf(artist, s.date.absWeek);
  const compNote = albumComp > 0 ? `赎买金中还包含未完成专辑承诺（还欠 ${commit.left} 张原创录音室专辑）的补偿 $${Math.round(albumComp).toLocaleString()}。` : '';
  return mk(s, 'buyout_request', 'label', `💰 ${artist.name} 提出赎买合约`, `${artist.name} 的团队带着一笔钱找上门来：对方希望买断剩余合约，自立门户。按合约类型、剩余年限${albumComp > 0 ? '与未完成专辑承诺' : ''}估算，赎买金约为 $${Math.round(price).toLocaleString()}。${compNote}若拒绝，艺人可能心灰意冷；若接受，公司将失去一位艺人，且其若为创作型歌手可能重录旧作。`, [
    { id: 'a', label: `接受赎买，收下 $${Math.round(price).toLocaleString()}`, hint: `入账 ${cashLabel(price)} · 艺人离队成为前旗下艺人${albumComp > 0 ? ' · 含未完成专辑补偿' : ''}`, outcomeText: `双方体面分手，$${Math.round(price).toLocaleString()} 赎买金到账。${artist.name} 正式离开公司。`, effects: [{ kind: 'cash', amount: Math.round(price) }, { kind: 'artistLeave', artistId: artist.id, waivedAlbums: true }] },
    { id: 'b', label: '拒绝赎买，合约必须履行', hint: '快乐 -10、忠诚 -12、粉圈口碑 -2', outcomeText: '你拒绝了对方。艺人表面服从，心里却已经凉了半截。', effects: [{ kind: 'artistStat', artistId: artist.id, stat: 'happiness', delta: -10 }, { kind: 'artistStat', artistId: artist.id, stat: 'loyalty', delta: -12 }, { kind: 'reputation', artistId: artist.id, fandomRep: -2 }] },
    { id: 'c', label: `提高待遇挽留（发放 $${raise.toLocaleString()} 特别奖金并承诺更多自主权）`, hint: `${cashLabel(-raise)} · 快乐 +14、忠诚 +10、粉圈口碑 +3`, recommended: true, outcomeText: '诚意留住了人：奖金与承诺让艺人团队重新坐回了谈判桌这边。', effects: [{ kind: 'cash', amount: -raise }, { kind: 'artistStat', artistId: artist.id, stat: 'happiness', delta: 14 }, { kind: 'artistStat', artistId: artist.id, stat: 'loyalty', delta: 10 }, { kind: 'reputation', artistId: artist.id, fandomRep: 3, publicRep: 1 }] },
  ], { artistId: artist.id });
}

/** 是否由歌手本人完整包办词曲署名（非枪手代写、非外援/公司其他艺人供稿）；旧存档无 credit 时按默认署名（歌手本人）处理 */
function isArtistSelfWritten(p: NonNullable<ReturnType<typeof findProjectById>>): boolean {
  if (p.ghostWriter) return false;
  const c = p.credit;
  if (!c) return true;
  const wk = c.writerKind ?? (c.writerSource === 'buyout' ? 'external_writer' : 'artist');
  return wk === 'artist';
}

/** 可被艺人“重录旧作”的旧专辑：该艺人已发行的原创录音室专辑，且确有本人完整词曲署名（枪手代写/外援供稿的旧作不算“本人重录夺权”） */
export function artistRerecordableAlbums(s: GameState, artistId: string): Release[] {
  return s.releases.filter((r) => r.kind === 'album' && r.artistId === artistId && r.launched && !r.editionType && !r.compilation
    && r.category !== 'dvd' && r.category !== 'live' && r.category !== 'remix'
    && (() => { const p = findProjectById(s, r.projectId); return !!p && p.type === 'album' && isArtistSelfWritten(p); })());
}

function buildRerecord(s: GameState, rng: Rng, artist: Artist): BuiltEvent {
  const scale = dollarScale(s.date.year);
  const legal = Math.round(25000 * scale);
  const albums = artistRerecordableAlbums(s, artist.id);
  const hasHits = albums.some((r) => r.peakAlbum != null && r.peakAlbum <= 10);
  const titles = albums.slice().sort((a, b) => (a.peakAlbum ?? 999) - (b.peakAlbum ?? 999) || a.releaseAbsWeek - b.releaseAbsWeek).slice(0, 2).map((r) => `《${r.title}》`).join('、');
  return mk(s, 'rerecord_album', 'opportunity', `🎙️ ${artist.name.replace(/^The /, '')} 宣布重录旧专辑！`, `离开公司后，${artist.name} 宣布将重新录制在公司时期发行、由本人完整包办词曲的旧专辑${titles ? `（${titles}等）` : ''}（“${artist.name}'s Version”式操作），用全新母带夺回版权话语权。你手里的原版录音仍是公司资产，但粉丝已经开始讨论“支持正版还是支持原唱本人”。${hasHits ? '其中包括几张冠军专辑，影响不容小觑。' : ''}`, [
    { id: 'a', label: '发律师函强硬维权', hint: `${cashLabel(-legal)} · 原版旧作销量/流媒体大幅下滑（约 -55%），但保住版权立场`, outcomeText: '律师函没能阻止重录，双方关系彻底破裂；原版旧作的数据明显被新版本分流。', effects: [{ kind: 'cash', amount: -legal }, { kind: 'rerecord', artistId: artist.id, damage: 0.55 }, { kind: 'news', text: `${artist.name} 的重录专辑引发热议，原版旧作播放量被明显分流。`, tone: 'drama' as NewsTone }] },
    { id: 'b', label: '谈判：抽取重录版分成并授权', hint: '原版旧作下滑约 -35%，但获得一笔授权和解金', outcomeText: '双方达成和解：你承认重录的合法性，换取新版本的部分分成与署名授权。', effects: [{ kind: 'rerecord', artistId: artist.id, damage: 0.35, labelCash: Math.round(20000 * scale) }, { kind: 'news', text: `公司与 ${artist.name} 就重录专辑达成授权和解。`, tone: 'info' as NewsTone }] },
    { id: 'c', label: '体面祝福，公开支持艺人', hint: '原版旧作仅下滑约 -15%，公司声望 +1、话题度 +6', recommended: true, outcomeText: '大气表态赢得业界与歌迷好评，原版旧作虽然被分流，但公司口碑加分不少。', effects: [{ kind: 'rerecord', artistId: artist.id, damage: 0.15 }, { kind: 'news', text: `${s.label.name} 公开祝福 ${artist.name} 重录旧作，业界称赞“体面”。`, tone: 'good' as NewsTone }] },
  ], { artistId: artist.id });
}

export function buildExpose(s: GameState, rng: Rng, artist: Artist): BuiltEvent {
  const scale = dollarScale(s.date.year);
  return mk(s, 'manufactured_expose', 'label', `📰 人设崩塌？${artist.name} 被爆“全靠枪手团队”`, `一家媒体刊发长文，直指 ${artist.name} 的高口碑作品其实由枪手与制作团队代笔，艺人本人的创作/演唱能力根本撑不起“才子/才女”人设。文中列出了录音棚内部人员的爆料与 demo 对比，话题瞬间引爆。`, [
    { id: 'a', label: '承认不足，感谢幕后团队并道歉', hint: '包装依赖度 -30 · 媒体冷遇 16 周、电台封杀 3 周、公众口碑 -4、粉圈口碑 -2', outcomeText: '坦诚的态度让风波没有继续扩大，但“才子/才女”滤镜碎了一地，乐评人短期内不会嘴下留情。', effects: [{ kind: 'manufactured', artistId: artist.id, delta: -30 }, { kind: 'mediaPenalty', artistId: artist.id, weeks: 16 }, { kind: 'radioBan', artistId: artist.id, weeks: 3, reason: '人设造假争议' }, { kind: 'reputation', artistId: artist.id, publicRep: -4, fandomRep: -2, buzz: 8 }] },
    { id: 'b', label: '坚决否认，发律师函反击媒体', hint: `${cashLabel(-40000 * scale)} · 包装依赖度 -10，话题度 +14、粉圈口碑 +3，但风险仍在`, outcomeText: '死忠粉选择相信你，话题度拉满——可如果之后再有实锤，后果会更严重。', effects: [{ kind: 'cash', amount: -Math.round(40000 * scale) }, { kind: 'manufactured', artistId: artist.id, delta: -10 }, { kind: 'reputation', artistId: artist.id, fandomRep: 3, publicRep: -3, buzz: 14 }] },
    { id: 'c', label: '甩锅前制作人，切割止损', hint: '包装依赖度 -20 · 媒体冷遇 12 周、公众口碑 -6、粉圈口碑 -4、电台封杀 2 周', outcomeText: '制作人背了锅，但圈内人都看在眼里，艺人的路人缘与粉丝信任都受了伤。', effects: [{ kind: 'manufactured', artistId: artist.id, delta: -20 }, { kind: 'mediaPenalty', artistId: artist.id, weeks: 12 }, { kind: 'radioBan', artistId: artist.id, weeks: 2, reason: '人设造假争议' }, { kind: 'reputation', artistId: artist.id, publicRep: -6, fandomRep: -4, buzz: 10 }] },
  ], { artistId: artist.id, autoRole: 'promo', autoChoiceId: 'a' });
}

function buildAddiction(s: GameState, rng: Rng, artist: Artist): BuiltEvent {
  const scale = dollarScale(s.date.year);
  const rehabCost = Math.round(65000 * scale);
  return mk(s, 'addiction_crisis', 'artist', `💊 ${artist.name} 状态告急：疑似药物依赖`, `经纪人发现 ${artist.name} 近期状态极不稳定，多次在录音棚精神恍惚。知情人士称其已对药物产生依赖。继续拖下去，声带、演出与性命都可能搭进去。`, [
    { id: 'a', label: '立即停工，送入专业康复中心', hint: `${cashLabel(-rehabCost)} · 停工康复 6 周，康复后获得「重获新生」`, recommended: true, outcomeText: '虽然眼下损失了档期，但这是把他从悬崖边拉回来的正确决定。', effects: [{ kind: 'cash', amount: -rehabCost }, { kind: 'startRehab', artistId: artist.id, treatmentId: 'rehab' }, { kind: 'reputation', artistId: artist.id, publicRep: 2, fandomRep: 3 }] },
    { id: 'b', label: '悄悄安排休假静养，先瞒着外界', hint: `${cashLabel(-8000 * scale)} · 停工 3 周 · 压力 -15，但成瘾未根治、风险仍在`, outcomeText: '短暂休整让状态好了一些，可根子上的问题还没解决。', effects: [{ kind: 'cash', amount: -Math.round(8000 * scale) }, { kind: 'startRehab', artistId: artist.id, treatmentId: 'vacation' }, { kind: 'artistStat', artistId: artist.id, stat: 'stress', delta: -10 }] },
    { id: 'c', label: '先瞒着，把巡演/通告跑完再说', hint: '公众口碑 -4、粉圈口碑 -3、压力 +10 · 省下治疗费但风险极高', outcomeText: '你选择了赌一把，艺人带着摇摇欲坠的状态继续工作，身边的人都捏着一把汗。', effects: [{ kind: 'reputation', artistId: artist.id, publicRep: -4, fandomRep: -3, buzz: 4 }, { kind: 'artistStat', artistId: artist.id, stat: 'stress', delta: 10 }, { kind: 'artistStat', artistId: artist.id, stat: 'energy', delta: -8 }] },
  ], { artistId: artist.id });
}

function buildPoach(s: GameState, rng: Rng, artist: Artist): BuiltEvent {
  const scale = dollarScale(s.date.year);
  const rival = s.rivals.labels.length ? rng.pick(s.rivals.labels) : null;
  const rivalName = rival?.short ?? '对手厂牌';
  const bonus = Math.round((artist.contract.advance * 0.25 + 15000 * scale + artist.fame * 650 * scale));
  return mk(s, 'poach_offer', 'label', `${rivalName} 暗中接触 ${artist.name}`, `${rivalName} 的星探多次约见 ${artist.name} 的团队，开出高价挖角。艺人目前对公司的待遇颇有微词，忠诚度正在松动。`, [
    { id: 'a', label: `加薪留人：发放 $${bonus.toLocaleString()} 留任奖金`, hint: `${cashLabel(-bonus)} · 快乐 +10、忠诚 +12，对方暂缓挖角`, recommended: true, outcomeText: '真金白银的诚意起了作用，艺人团队当场表态继续合作。', effects: [{ kind: 'cash', amount: -bonus }, { kind: 'artistStat', artistId: artist.id, stat: 'happiness', delta: 10 }, { kind: 'artistStat', artistId: artist.id, stat: 'loyalty', delta: 12 }] },
    { id: 'b', label: '打感情牌：一起回顾创业历程', hint: hasTrait(artist, 'loyal') ? '重情重义的 TA 会被打动：忠诚 +8、快乐 +5' : '普通艺人不太吃这套：忠诚 -6、快乐 -3', outcomeText: hasTrait(artist, 'loyal') ? '说到一路走来的点滴，艺人红了眼眶，决定留下。' : '场面一度尴尬，艺人只是礼貌点头，心里的天平更偏向对手了。', effects: hasTrait(artist, 'loyal') ? [{ kind: 'artistStat', artistId: artist.id, stat: 'loyalty', delta: 8 }, { kind: 'artistStat', artistId: artist.id, stat: 'happiness', delta: 5 }] : [{ kind: 'artistStat', artistId: artist.id, stat: 'loyalty', delta: -6 }, { kind: 'artistStat', artistId: artist.id, stat: 'happiness', delta: -3 }] },
    { id: 'c', label: '放话：想走就按合约赔违约金', hint: '忠诚 -10、快乐 -6、粉圈口碑 -2，但保住了合约', outcomeText: '艺人暂时被合约按住，心却已经飞了。', effects: [{ kind: 'artistStat', artistId: artist.id, stat: 'loyalty', delta: -10 }, { kind: 'artistStat', artistId: artist.id, stat: 'happiness', delta: -6 }, { kind: 'reputation', artistId: artist.id, fandomRep: -2 }] },
  ], { artistId: artist.id });
}

function buildVocalCrisis(s: GameState, rng: Rng, artist: Artist): BuiltEvent {
  const scale = dollarScale(s.date.year);
  return mk(s, 'vocal_crisis', 'artist', `🩺 ${artist.name} 声带亮红灯`, `医生警告：${artist.name} 的声带已经出现明显病变，继续高强度演唱可能造成不可逆损伤，必须尽快处理。`, [
    { id: 'a', label: '立刻手术，严格禁声 5 周', hint: `${cashLabel(-(35000 * scale))} · 停工 5 周，根治声带受损`, recommended: true, outcomeText: '手术很成功。虽然要暂别舞台一个多月，但嗓子保住了。', effects: [{ kind: 'cash', amount: -Math.round(35000 * scale) }, { kind: 'startRehab', artistId: artist.id, treatmentId: 'surgery' }] },
    { id: 'b', label: '保守治疗，边休养边接轻量工作', hint: `${cashLabel(-8000 * scale)} · 压力 -8、快乐 +4，但声带隐患仍在`, outcomeText: '嗓子的刺痛暂时缓解了，可病根还埋在那里。', effects: [{ kind: 'cash', amount: -Math.round(8000 * scale) }, { kind: 'artistStat', artistId: artist.id, stat: 'stress', delta: -8 }, { kind: 'artistStat', artistId: artist.id, stat: 'happiness', delta: 4 }] },
    { id: 'c', label: '带病坚持，演出不能停', hint: '公众口碑 -3、粉圈口碑 -4、压力 +10、快乐 -6', outcomeText: '几场演出唱得声嘶力竭，歌迷心疼又失望，口碑开始松动。', effects: [{ kind: 'reputation', artistId: artist.id, publicRep: -3, fandomRep: -4 }, { kind: 'artistStat', artistId: artist.id, stat: 'stress', delta: 10 }, { kind: 'artistStat', artistId: artist.id, stat: 'happiness', delta: -6 }] },
  ], { artistId: artist.id, autoRole: 'manager', autoChoiceId: 'a' });
}

function buildRealityOffer(s: GameState, rng: Rng, artist: Artist): BuiltEvent {
  const scale = dollarScale(s.date.year);
  const fee = Math.round((10000 + artist.fame * 520) * clamp(0.5 + (s.date.year - 1990) / 60, 0.4, 1.6) * scale);
  const shy = artist.prefs?.mediaShy ?? 40;
  return mk(s, 'reality_offer', 'opportunity', `📺 综艺节目向 ${artist.name} 发出邀约`, `一档热门真人秀/脱口秀开出 $${Math.round(fee).toLocaleString()} 的出场费，邀请 ${artist.name} 担任嘉宾。曝光机会难得，但也会挤占创作与休息时间。`, [
    { id: 'a', label: '接下通告，趁热刷脸', hint: `${cashLabel(fee)} · 话题度 +8、公众口碑 +1 · ${shy > 55 ? '但艺人反感曝光：快乐 -8、粉圈口碑 -2' : '快乐 +2'}`, outcomeText: shy > 55 ? '节目效果不错，但艺人全程兴致不高，回来抱怨了很久。' : '节目播出后反响不错，路人缘更好了。', effects: [{ kind: 'cash', amount: fee }, { kind: 'reputation', artistId: artist.id, buzz: 8, publicRep: 1, fandomRep: shy > 55 ? -2 : 0 }, { kind: 'artistStat', artistId: artist.id, stat: 'happiness', delta: shy > 55 ? -8 : 2 }, { kind: 'artistStat', artistId: artist.id, stat: 'energy', delta: -5 }, ...(shy > 55 && (artist.prefs?.artistic ?? 50) > 65 ? [{ kind: 'artistStat' as const, artistId: artist.id, stat: 'happiness' as const, delta: -4 }] : [])] },
    { id: 'b', label: '婉拒，让 TA 专注音乐', hint: `艺人自主权 +：快乐 +${shy > 55 ? 8 : 2}、粉圈口碑 +1`, recommended: shy > 55, outcomeText: '推掉综艺的消息传出后，粉丝纷纷夸公司“懂艺人、不消费艺人”。', effects: [{ kind: 'artistStat', artistId: artist.id, stat: 'happiness', delta: shy > 55 ? 8 : 2 }, { kind: 'reputation', artistId: artist.id, fandomRep: 1 }] },
  ], { artistId: artist.id, autoRole: 'manager', autoChoiceId: 'b' });
}

function buildCharity(s: GameState, rng: Rng, artist: Artist): BuiltEvent {
  const scale = dollarScale(s.date.year);
  const cost = Math.round(7000 * scale);
  return mk(s, 'charity_gig', 'opportunity', `❤️ 公益义演邀请 ${artist.name} 压轴`, `一场为灾区/儿童公益筹款的义演邀请 ${artist.name} 无偿压轴，所得善款全部捐出。参加要贴钱贴时间，但这是修复公众形象的好机会。`, [
    { id: 'a', label: '参加义演，传递正能量', hint: `${cashLabel(-cost)} · 公众口碑 +5、粉圈口碑 +3、话题度 +6、快乐 +5`, recommended: true, outcomeText: '义演现场温情满满，媒体纷纷点赞，路人好感度明显提升。', effects: [{ kind: 'cash', amount: -cost }, { kind: 'reputation', artistId: artist.id, publicRep: 5, fandomRep: 3, buzz: 6 }, { kind: 'artistStat', artistId: artist.id, stat: 'happiness', delta: 5 }, { kind: 'artistStat', artistId: artist.id, stat: 'energy', delta: -4 }] },
    { id: 'b', label: '只捐款不出席', hint: `${cashLabel(-cost * 0.8)} · 公众口碑 +1`, outcomeText: '捐款到账，但少了曝光与口碑加成。', effects: [{ kind: 'cash', amount: -Math.round(cost * 0.8) }, { kind: 'reputation', artistId: artist.id, publicRep: 1 }] },
    { id: 'c', label: '婉拒', hint: '无变化（若公众口碑偏低，可能被批“冷漠”：-2）', outcomeText: '主办方表示理解；不过要是平时口碑就一般，难免被人说几句。', effects: (artist.publicRep ?? 55) < 45 ? [{ kind: 'reputation', artistId: artist.id, publicRep: -2 }] : [] },
  ], { artistId: artist.id, autoRole: 'manager', autoChoiceId: 'a' });
}

function buildInspiration(s: GameState, rng: Rng, artist: Artist): BuiltEvent {
  return mk(s, 'inspiration_burst', 'artist', `💡 ${artist.name} 灵感迸发`, `${artist.name} 最近整个人像被打开了开关，demo 一首接一首地写出来，团队都说“这张要成了”。`, [
    { id: 'a', label: '趁热打铁，马上进棚！', hint: '灵感 +15、快乐 +5、压力 +3 · 尽快开新企划', recommended: true, outcomeText: '憋着一股劲的创作欲让整个团队都兴奋起来。', effects: [{ kind: 'artistStat', artistId: artist.id, stat: 'creativity', delta: 15 }, { kind: 'artistStat', artistId: artist.id, stat: 'happiness', delta: 5 }, { kind: 'artistStat', artistId: artist.id, stat: 'stress', delta: 3 }, { kind: 'conditionAdd', artistId: artist.id, conditionId: 'inspired' }] },
    { id: 'b', label: '先把灵感存起来，安排一次短途旅行', hint: `${cashLabel(-(4000 * dollarScale(s.date.year)))} · 灵感 +10、快乐 +8、压力 -6`, outcomeText: '换个环境反而想通了很多事，回来时状态轻松又充实。', effects: [{ kind: 'cash', amount: -Math.round(4000 * dollarScale(s.date.year)) }, { kind: 'artistStat', artistId: artist.id, stat: 'creativity', delta: 10 }, { kind: 'artistStat', artistId: artist.id, stat: 'happiness', delta: 8 }, { kind: 'artistStat', artistId: artist.id, stat: 'stress', delta: -6 }] },
  ], { artistId: artist.id, autoRole: 'manager', autoChoiceId: 'a' });
}

function buildFanLetter(s: GameState, rng: Rng, artist: Artist): BuiltEvent {
  return mk(s, 'fan_moment', 'artist', `💌 一位歌迷写给 ${artist.name} 的信`, `一位与病魔抗争多年的歌迷写信说，${artist.name} 的歌陪她熬过了最难的时光。团队问你要不要回应一下。`, [
    { id: 'a', label: '安排视频连线并送签名周边', hint: `${cashLabel(-(2500 * dollarScale(s.date.year)))} · 粉圈口碑 +4、死忠粉增长、快乐 +5`, recommended: true, outcomeText: '歌迷哭着说这是她最幸福的一天，这件事传开后粉丝群一片暖心。', effects: [{ kind: 'cash', amount: -Math.round(2500 * dollarScale(s.date.year)) }, { kind: 'reputation', artistId: artist.id, fandomRep: 4, publicRep: 1, buzz: 3 }, { kind: 'fansPct', artistId: artist.id, pct: 0.4 }, { kind: 'artistStat', artistId: artist.id, stat: 'happiness', delta: 5 }] },
    { id: 'b', label: '让助理回一封标准感谢信', hint: '粉圈口碑 +1', outcomeText: '礼貌但略显官方，粉丝还是把回信裱了起来。', effects: [{ kind: 'reputation', artistId: artist.id, fandomRep: 1 }] },
  ], { artistId: artist.id, autoRole: 'manager', autoChoiceId: 'a' });
}

function buildCopyright(s: GameState, rng: Rng, artist: Artist): BuiltEvent {
  const scale = dollarScale(s.date.year);
  return mk(s, 'copyright_lawsuit', 'label', `⚖️ ${artist.name} 被诉抄袭`, `一位独立音乐人起诉 ${artist.name} 的一首热单旋律抄袭其旧作，并晒出“对比视频”冲上热搜。对方索赔 $${Math.round(60000 * scale).toLocaleString()}。`, [
    { id: 'a', label: '庭外和解，赔钱了事', hint: `${cashLabel(-60000 * scale)} · 公众口碑 -2、压力 -3`, outcomeText: '赔钱了事，风波很快过去，但“抄袭”的标签会跟着一阵子。', effects: [{ kind: 'cash', amount: -Math.round(60000 * scale) }, { kind: 'reputation', artistId: artist.id, publicRep: -2 }, { kind: 'artistStat', artistId: artist.id, stat: 'stress', delta: -3 }] },
    { id: 'b', label: '请专业律师应诉，证明清白', hint: `${cashLabel(-25000 * scale)} · 压力 +4 · 胜诉后公众口碑 +3、粉圈口碑 +2`, recommended: true, outcomeText: '法院最终认定不构成实质相似，艺人洗清了嫌疑。', effects: [{ kind: 'cash', amount: -Math.round(25000 * scale) }, { kind: 'reputation', artistId: artist.id, publicRep: 3, fandomRep: 2 }, { kind: 'artistStat', artistId: artist.id, stat: 'stress', delta: 4 }] },
    { id: 'c', label: '不理会，专心做音乐', hint: '公众口碑 -4、话题度 +6、压力 +5', outcomeText: '沉默让对方的视频越传越广，路人开始先入为主。', effects: [{ kind: 'reputation', artistId: artist.id, publicRep: -4, buzz: 6 }, { kind: 'artistStat', artistId: artist.id, stat: 'stress', delta: 5 }] },
  ], { artistId: artist.id });
}

function buildMeltdown(s: GameState, rng: Rng, artist: Artist): BuiltEvent {
  const scale = dollarScale(s.date.year);
  return mk(s, 'emotional_meltdown', 'artist', `🌧️ ${artist.name} 情绪崩溃，全面停工`, `连续高强度的行程压垮了 ${artist.name}。TA 在后台失声痛哭，表示自己“真的撑不下去了”，所有通告被迫暂停。`, [
    { id: 'a', label: '安排心理咨询疗程（停工 4 周）', hint: `${cashLabel(-(6000 * scale))} · 心理咨询 4 周，走出崩溃`, recommended: true, outcomeText: '专业的心理医生介入了。虽然需要时间，但这是让 TA 重新站起来的开始。', effects: [{ kind: 'cash', amount: -Math.round(6000 * scale) }, { kind: 'startRehab', artistId: artist.id, treatmentId: 'therapy' }] },
    { id: 'b', label: '放长假疗养（停工 3 周）', hint: `${cashLabel(-(8000 * scale))} · 长假疗养 3 周，恢复体力与灵感`, outcomeText: '离开聚光灯的三周让 TA 慢慢缓了过来。', effects: [{ kind: 'cash', amount: -Math.round(8000 * scale) }, { kind: 'startRehab', artistId: artist.id, treatmentId: 'vacation' }] },
    { id: 'c', label: '给两天假，然后继续硬撑', hint: '压力 -5，但快乐 -6、公众口碑 -2', outcomeText: '两天假杯水车薪，艺人带着疲惫重新出现在镜头前，状态肉眼可见地差。', effects: [{ kind: 'artistStat', artistId: artist.id, stat: 'stress', delta: -5 }, { kind: 'artistStat', artistId: artist.id, stat: 'happiness', delta: -6 }, { kind: 'reputation', artistId: artist.id, publicRep: -2 }] },
  ], { artistId: artist.id, autoRole: 'manager', autoChoiceId: 'a' });
}

function buildHolidayShow(s: GameState, rng: Rng, artist: Artist): BuiltEvent {
  const scale = dollarScale(s.date.year);
  const rel = pickReleaseForArtist(s, artist.id, 24);
  return mk(s, 'holiday_tv', 'opportunity', `🎄 节日特别节目邀请 ${artist.name}`, `全国直播的跨年/圣诞特别节目邀请 ${artist.name} 登台献唱，这是全年收视最高的电视舞台之一。`, [
    { id: 'a', label: '登台献唱', hint: `${cashLabel(3000 * scale)} · 话题度 +6、公众口碑 +2${rel ? '、在宣作品热度 +6' : ''}`, recommended: true, outcomeText: '节日舞台上的表演温暖了全国观众，收视率创下当晚新高。', effects: [{ kind: 'cash', amount: Math.round(3000 * scale) }, { kind: 'reputation', artistId: artist.id, publicRep: 2, buzz: 6 }, { kind: 'artistStat', artistId: artist.id, stat: 'energy', delta: -4 }, ...(rel ? [{ kind: 'releaseHeat' as const, releaseId: rel.id, delta: 6 }] : [])] },
    { id: 'b', label: '陪家人过节，婉拒', hint: '快乐 +4', outcomeText: '艺人难得陪家人吃了顿安稳的年夜饭。', effects: [{ kind: 'artistStat', artistId: artist.id, stat: 'happiness', delta: 4 }] },
  ], { artistId: artist.id, autoRole: 'manager', autoChoiceId: 'a' });
}


export function buildSocialScandal(s: GameState, rng: Rng, artist: Artist): BuiltEvent {
  const scale = dollarScale(s.date.year);
  const prCost = Math.round((7000 + artist.fame * 320) * scale);
  const posts = ['深夜连发数条火药味十足的动态又秒删，被网友截图疯传', '在评论区与黑粉对线飙脏话，随后注销账号', '转发了一条未经核实的争议谣言，一小时后才删除', '发了条阴阳怪气内涵同行的动态，被解读为公开撕破脸'];
  const what = rng.pick(posts);
  return mk(s, 'social_scandal', 'label', `📱 ${artist.name} 社交媒体发言翻车`, `${artist.name} ${what}。截图在半小时内冲上热搜，品牌方与粉丝都在等一个回应。`, [
    { id: 'a', label: '立刻删帖并诚恳道歉', hint: `${cashLabel(-prCost * 0.6)} · 公众口碑 -1、话题度 +6`, outcomeText: '道歉来得够快，舆论没有继续发酵，但截图已经全网都是了。', effects: [{ kind: 'cash', amount: -Math.round(prCost * 0.6) }, { kind: 'reputation', artistId: artist.id, publicRep: -1, buzz: 6 }, { kind: 'artistStat', artistId: artist.id, stat: 'stress', delta: 2 }] },
    { id: 'b', label: '硬刚网友：“真实的我就是这样”', hint: '公众口碑 -4、粉圈口碑 +3（死忠叫好）、话题度 +14', outcomeText: '死忠粉为你的真性情欢呼，路人却觉得“耍大牌、没素质”，双方在评论区杀成一片。', effects: [{ kind: 'reputation', artistId: artist.id, publicRep: -4, fandomRep: 3, buzz: 14 }, { kind: 'artistStat', artistId: artist.id, stat: 'stress', delta: 4 }] },
    { id: 'c', label: '装死冷处理，等下一个热搜', hint: '公众口碑 -3、粉圈口碑 -1、话题度 +10、压力 +3', outcomeText: '沉默被当成默认，截图在各路营销号手里传了好几天。', effects: [{ kind: 'reputation', artistId: artist.id, publicRep: -3, fandomRep: -1, buzz: 10 }, { kind: 'artistStat', artistId: artist.id, stat: 'stress', delta: 3 }] },
    { id: 'd', label: '甩锅“账号被盗”，让团队背锅', hint: `${cashLabel(-prCost)} · 公众口碑 -2、粉圈口碑 -2、话题度 +9`, outcomeText: '没人相信账号被盗，粉丝失望的是你把大家当傻子。', effects: [{ kind: 'cash', amount: -prCost }, { kind: 'reputation', artistId: artist.id, publicRep: -2, fandomRep: -2, buzz: 9 }] },
  ], { artistId: artist.id, autoRole: 'promo', autoChoiceId: 'a' });
}

/** r64：当前真正在岗且已启用权责的财务总监（团队等效星级）；主理人 / 托管不会凭空获得 CFO 能力 */
export function activeFinanceStaff(s: GameState): StaffMember | null {
  if (!roleEnabled(s, 'finance')) return null;
  return roleStaff(s, 'finance') ?? null;
}

/** r64：无 CFO 时每周税务稽查概率 10%（仅当周没有其他事件时判定）；CFO 星级越高，账目越规范，概率越低 */
export function taxAuditChance(s: GameState): number {
  const fin = activeFinanceStaff(s);
  if (!fin) return 0.1;
  return 0.1 * clamp(0.55 - fin.skill * 0.09, 0.08, 0.5);
}

/** r64：CFO 在岗时稽查罚款预估减免比例（按等效星级，每星 6%，上限 30%） */
export function taxAuditFineRelief(s: GameState): number {
  const fin = activeFinanceStaff(s);
  return fin ? clamp(fin.skill * 0.06, 0, 0.3) : 0;
}

/** r64：CFO 在岗时申诉成功率（基础 50%，每星 +4%，上限 72%） */
export function taxAuditAppealChance(s: GameState): number {
  const fin = activeFinanceStaff(s);
  return clamp(0.5 + (fin ? fin.skill * 0.04 : 0), 0.5, 0.72);
}

function buildTaxAudit(s: GameState, rng: Rng): BuiltEvent {
  const scale = dollarScale(s.date.year);
  const fin = activeFinanceStaff(s);
  const rawBase = Math.max(15000, Math.round(Math.abs(s.label.cash) * 0.035 * scale + 10000 * scale));
  const relief = taxAuditFineRelief(s);
  const base = Math.round(rawBase * (1 - relief));
  const appealChance = taxAuditAppealChance(s);
  const appealWin = rng.chance(appealChance);
  const appealFee = Math.round(base * 0.45);
  const finNote = fin ? ` 公司财务总监 ${fin.name} 已提前整理账目并压缩风险敞口（罚款预估 -${Math.round(relief * 100)}%，申诉成功率 ${Math.round(appealChance * 100)}%）。` : '';
  return mk(s, 'tax_audit', 'label', '🧾 税务局上门稽查', `税务部门对公司的账目展开例行稽查，指出现有制作与宣传费用票据存在不合规风险，要求补缴并处罚款 $${base.toLocaleString()}。${finNote}`, [
    { id: 'a', label: '补缴税款与罚款', hint: `${cashLabel(-base)} · 无后续影响`, outcomeText: '破财消灾，账目理清后税务部门没有再追究。', effects: [{ kind: 'cash', amount: -base }] },
    { id: 'b', label: `请会计师事务所申诉（${cashLabel(-appealFee)}）`, hint: `${Math.round(appealChance * 100)}% 概率把罚款砍到三成，但也可能维持原判`, outcomeText: appealWin ? '会计师成功据理力争，罚款被大幅削减！' : '申诉失败，不仅照罚，还多花了一笔服务费。', effects: appealWin ? [{ kind: 'cash', amount: -appealFee - Math.round(base * 0.3) }] : [{ kind: 'cash', amount: -base - appealFee }] },
    { id: 'c', label: '拖着不交，能拖一天是一天', hint: '现金 +0，但可能影响公司声誉：公众口碑通道不适用；公司声望 -2', outcomeText: '税务部门放话要加重处罚，业内也开始议论这家公司的财务不规范。', effects: [{ kind: 'cash', amount: 0 }, { kind: 'worldMod', mod: { id: 'tax_heat', name: '税务纠纷', desc: '与税务局的拉锯战让合作方变得谨慎（宣传成本 +5%）', emoji: '🧾', weeksLeft: 10, totalWeeks: 10, effects: { promoCostMult: 1.05 } } }] },
  ], { autoRole: 'finance', autoChoiceId: 'b' });
}

/* ------------------------------- 世界事件 ------------------------------- */

interface WorldEventDef {
  id: string; name: string; desc: string; emoji: string; weeks: number; from: number; to?: number;
  effects: WorldModifier['effects'];
}

const WORLD_EVENTS: WorldEventDef[] = [
  { id: 'recession', name: '经济衰退', desc: '经济下行，消费者收紧钱包，唱片整体销量下滑 6%。', emoji: '📉', weeks: 14, from: 1950, effects: { salesMult: 0.94 } },
  { id: 'boom', name: '经济繁荣', desc: '经济形势一片大好，娱乐消费升温，唱片销量整体上涨 5%。', emoji: '📈', weeks: 12, from: 1950, effects: { salesMult: 1.05 } },
  { id: 'festival_boom', name: '音乐节热潮', desc: '全美各地音乐节扎堆开票，巡演与现场活动热度 +12%。', emoji: '🎪', weeks: 10, from: 1968, effects: { tourMult: 1.12 } },
  { id: 'vinyl_shortage', name: '黑胶工厂产能紧张', desc: '订单爆满、原材料涨价，实体唱片制造成本 +15%。', emoji: '🏭', weeks: 10, from: 2010, effects: { tariffMult: 1.15 } },
  { id: 'stream_payout_up', name: '流媒体分成上调', desc: '平台与唱片公司重新谈判，流媒体播放分成 +15%。', emoji: '💰', weeks: 18, from: 2013, effects: { streamPayoutMult: 1.15 } },
  { id: 'tiktok_wave', name: '短视频神曲潮', desc: 'TikTok 热潮席卷全美，短视频营销效果 +25%。', emoji: '🌊', weeks: 10, from: 2019, effects: { tiktokMult: 1.25 } },
  { id: 'radio_shakeup', name: '电台行业震荡', desc: '电台集团裁员重组，电台推广效果 -12%。', emoji: '📡', weeks: 10, from: 1990, effects: { radioMult: 0.88 } },
  { id: 'social_boom', name: '社交网络热潮', desc: '全民刷社交平台，社交媒体营销效果 +20%。', emoji: '📱', weeks: 10, from: 2009, effects: { socialMult: 1.2 } },
  { id: 'pandemic', name: '疫情停摆', desc: '全球疫情爆发：线下演出与巡演近乎停摆（-75%），流媒体收听上涨 12%，实体制造与物流受阻。', emoji: '🦠', weeks: 26, from: 2020, to: 2021, effects: { tourMult: 0.25, streamsMult: 1.12, tariffMult: 1.1 } },
  { id: 'piracy_wave', name: '盗版浪潮', desc: 'P2P 下载软件肆虐，实体与数字销量受到冲击（数字 -12%、实体 -6%）。', emoji: '💾', weeks: 20, from: 1999, to: 2008, effects: { digitalMult: 0.88, physicalMult: 0.94 } },
  { id: 'award_season', name: '颁奖季热潮', desc: '各大奖项提名公布，乐坛关注度整体上升。', emoji: '🏆', weeks: 6, from: 1959, effects: { tvMult: 1.1 } },
];

function applyWorldEvent(s: GameState, def: WorldEventDef): void {
  const mod: WorldModifier = {
    id: def.id, name: def.name, desc: def.desc, emoji: def.emoji, weeksLeft: def.weeks, totalWeeks: def.weeks, effects: def.effects,
  };
  s.worldMods = s.worldMods.filter((m) => m.id !== def.id);
  s.worldMods.push(mod);
  news(s, `${def.emoji} 行业动态：${def.name}`, 'world', `${def.desc}（预计持续 ${def.weeks} 周）`, 'world', def.emoji);
}


/* ------------------------------- 年代史实事件（固定年份触发，带世界修正） ------------------------------- */

interface HistoryEventDef {
  id: string; year: number; week: number; title: string; text: string; mod?: WorldModifier;
}

const HISTORY_EVENTS: HistoryEventDef[] = [
  {
    id: 'disco_demolition', year: 1979, week: 30, title: '🔥 迪斯科抵制夜：体育场焚烧唱片',
    text: '芝加哥的一场“迪斯科终结之夜”活动演变成骚乱，数万张迪斯科唱片被当众销毁，电台纷纷减少迪斯科播放——反迪斯科浪潮将持续约 20 周。',
    mod: { id: 'disco_backlash', name: '迪斯科抵制潮', desc: '反迪斯科浪潮席卷电台与唱片店：迪斯科流派销量与热度 -25%。', emoji: '🔥', weeksLeft: 20, totalWeeks: 20, effects: { genreMult: { disco: 0.75 } } },
  },
  {
    id: 'mtv_launch', year: 1981, week: 31, title: '📺 MTV 正式开播：音乐录影带时代来临',
    text: '“Video Killed the Radio Star” 开启了 24 小时音乐电视时代——MV 成为超级宣传武器（音乐录影带相关投放效果 +15%，持续两年）。',
    mod: { id: 'mtv_era', name: 'MTV 时代', desc: '音乐录影带轮播让 MV 投放效果 +15%。', emoji: '📺', weeksLeft: 104, totalWeeks: 104, effects: { mvMult: 1.15 } },
  },
  {
    id: 'live_aid', year: 1985, week: 28, title: '🌍 Live Aid 世纪义演：全球摇滚为饥荒募捐',
    text: '横跨大西洋的慈善义演震撼世界，参与艺人公众口碑与形象大涨，电视与公益演出成为焦点（电视广告与舞台投放关注度 +10%，持续 12 周）。',
    mod: { id: 'live_aid_glow', name: 'Live Aid 公益热潮', desc: '慈善与电视舞台更受关注：电视投放效果 +10%。', emoji: '🌍', weeksLeft: 12, totalWeeks: 12, effects: { tvMult: 1.1 } },
  },
  {
    id: 'napster', year: 1999, week: 22, title: '💾 Napster 上线：P2P 盗版浪潮来袭',
    text: '免费的文件共享软件席卷大学校园，实体与数字销量受到冲击（数字 -12%、实体 -6%，持续 20 周），但音乐的传播速度前所未有。',
    mod: { id: 'piracy_wave', name: '盗版浪潮', desc: 'P2P 下载软件肆虐，实体与数字销量受到冲击（数字 -12%、实体 -6%）。', emoji: '💾', weeksLeft: 20, totalWeeks: 20, effects: { digitalMult: 0.88, physicalMult: 0.94 } },
  },
  {
    id: 'itunes_store', year: 2003, week: 17, title: '🎵 iTunes Music Store 上线：99 美分单曲时代开启',
    text: '苹果推出单曲按首付费下载，合法数字音乐市场正式起航（数字渠道销量 +8%，持续 26 周）。',
    mod: { id: 'itunes_boom', name: 'iTunes 数字热潮', desc: '99 美分单曲引爆数字下载：数字销量 +8%。', emoji: '🎵', weeksLeft: 26, totalWeeks: 26, effects: { digitalMult: 1.08 } },
  },
  {
    id: 'youtube_launch', year: 2005, week: 8, title: '▶️ YouTube 上线：每个人都能成为视频明星',
    text: '网络视频平台悄然上线。没人能预料到，它将在几年后彻底改写音乐传播、MV 与造星方式——2013 年起流媒体与 YouTube 视频播放将正式计入 Hot 100。',
  },
  {
    id: 'spotify_us', year: 2011, week: 29, title: '🟢 Spotify 正式登陆美国：流媒体时代加速',
    text: '按需流媒体平台进入美国市场，音乐消费正从“拥有”转向“收听”（流媒体播放 +8%，持续 26 周；2013 年起流媒体将正式计入 Hot 100）。',
    mod: { id: 'streaming_accel', name: '流媒体加速普及', desc: '流媒体平台加速被大众接受：流媒体播放 +8%。', emoji: '🟢', weeksLeft: 26, totalWeeks: 26, effects: { streamsMult: 1.08 } },
  },
  {
    id: 'tiktok_merge', year: 2018, week: 31, title: '🎵 TikTok 席卷全美：短视频造星时代',
    text: '短视频应用 TikTok 在合并 Musical.ly 后爆发式增长，15 秒的副歌片段开始决定什么歌能红（TikTok 营销效果 +15%）。',
    mod: { id: 'tiktok_era', name: 'TikTok 热潮', desc: '短视频营销效果 +15%。', emoji: '🎵', weeksLeft: 78, totalWeeks: 78, effects: { tiktokMult: 1.15 } },
  },
];

function triggerHistoryEvents(s: GameState): void {
  const { year, week } = s.date;
  for (const ev of HISTORY_EVENTS) {
    if (ev.year !== year || ev.week !== week) continue;
    if (s.historyEvents.includes(ev.id)) continue;
    s.historyEvents.push(ev.id);
    if (ev.mod) {
      const mod: WorldModifier = { ...ev.mod };
      s.worldMods = s.worldMods.filter((m) => m.id !== mod.id);
      s.worldMods.push(mod);
    }
    news(s, ev.title, 'era', `${ev.text}${ev.mod ? `（持续 ${ev.mod.weeksLeft} 周）` : ''}`, 'world', ev.mod?.emoji ?? '📰');
  }
}

/* ------------------------------- r1030：艺人主动上门求签（唱片约 / 经纪约） ------------------------------- */

export const INBOUND_PITCH_COOLDOWN_WEEKS = 8;

/** 独立随机源：不消耗主 RNG 流，避免「主动上门」打乱既有事件序列与存档还原 */
function inboundRng(s: GameState): Rng {
  const seed = ((s.seed ^ Math.imul(s.date.absWeek + 7919, 2654435761)) >>> 0) || 1;
  return makeRng(seed);
}

/** 本周触发「主动上门求签」的概率：公司名气越高越有人来投；名册 / 星探池留有空位、8 周冷却、同一时间只谈一单 */
export function inboundPitchChance(s: GameState): number {
  if (s.artists.length >= officeDef(s.officeLevel).rosterCap - 1) return 0;
  if (s.scoutPool.length >= 7) return 0;
  if (s.pendingEvents.some((e) => e.defId === 'inbound_pitch')) return 0;
  const last = s.lastInboundPitchAbsWeek;
  if (last != null && s.date.absWeek - last < INBOUND_PITCH_COOLDOWN_WEEKS) return 0;
  const fameN = clamp(s.label.fame / 100, 0, 1);
  return 0.05 + 0.06 * fameN;
}

/** 每周调用：有概率让一位新人 / 独立音乐人主动找上门求签「唱片约」或「经纪约」——不用老板去星探池一个个翻 */
export function tryInboundPitch(s: GameState): boolean {
  const chance = inboundPitchChance(s);
  if (chance <= 0) return false;
  const irng = inboundRng(s);
  if (!irng.chance(chance)) return false;
  const cand = generateScoutCandidate(s, irng, { labelFame: s.label.fame });
  const a = cand.artist;
  const isWriter = a.stats.writing >= 56 || hasTrait(a, 'genius');
  const contractType: 'recording' | 'management' = isWriter || irng.chance(0.45) ? 'recording' : 'management';
  const base = demandForType(cand, contractType);
  const advance = Math.max(500, Math.round(base.advance * 0.85 / 500) * 500);
  const typeName = contractType === 'recording' ? '唱片约' : '经纪约';
  cand.inbound = { contractType, week: s.date.absWeek };
  cand.scoutNote = `主动上门求签：想和贵公司签一份${typeName}（预付 85 折）`;
  cand.addedAbsWeek = s.date.absWeek;
  cand.expiresAbsWeek = Math.max(cand.expiresAbsWeek, s.date.absWeek + 6);
  s.scoutPool.push(cand);
  s.lastInboundPitchAbsWeek = s.date.absWeek;
  const terms = contractType === 'recording'
    ? `唱片约：公司出预付、拿母带和唱片收入；艺人录音版税 ${(base.royalty * 100).toFixed(1)}%、合约专辑承诺 ${base.albums} 张；词曲 100% 归艺人（创作型歌手最看重这点），但公司拿不到经纪 / 商务 / 周边 / 粉丝分成`
    : `经纪约：公司拿 ${(base.bookingShare * 100).toFixed(0)}% 的经纪 / 商务佣金，负责接洽通告、巡演、周边与粉丝运营；预付只要 $${advance.toLocaleString()}，但经纪约没有唱片发行权（想发片要再加签唱片约）`;
  const text = `${a.name}（${cand.tier}，${GENRE_MAP[a.genre]?.name ?? a.genre}，${a.age} 岁，名气 ${Math.round(a.fame)} / 粉丝约 ${Math.round(a.fans / 1000)}k）主动找上 ${s.label.name} 的门，想签一份${typeName}（${base.years} 年）：对方开价预付 $${advance.toLocaleString()}（主动上门，给你打了 85 折）。${terms}。对方已进入你的星探候补名单（带「主动上门」标记），也可以在星探页面按自己的条件再谈。`;
  const ev = mk(s, 'inbound_pitch', 'opportunity', `🤝 ${a.name} 主动上门：想签一份${typeName}`, text, [
    { id: 'a', label: `按对方条件签下（${typeName}，预付 $${advance.toLocaleString()}）`, hint: `${cashLabel(-advance)} · 直接加盟旗下${contractType === 'management' ? '（经纪约，暂不能发片）' : '（唱片约，可开企划发片）'}`, recommended: true, outcomeText: `双方一拍即合，${a.name} 以${typeName}加盟 ${s.label.name}。`, effects: [{ kind: 'inboundSign', candidateId: cand.id }] },
    { id: 'b', label: '婉拒：现在不签（人留在星探名单，改天再谈）', hint: '不签 · 对方先回去等消息', outcomeText: `你婉拒了这次邀约，${a.name} 把资料留在了星探名单里。`, effects: [] },
  ]);
  s.pendingEvents.push(ev);
  return true;
}

/** 结算「按对方条件签下」：按对方开出的条件（预付 85 折）直接签约 */
export function signInboundCandidate(s: GameState, candidateId: string): void {
  const idx = s.scoutPool.findIndex((c) => c.id === candidateId);
  if (idx < 0) return;
  const cand = s.scoutPool[idx];
  const type: 'recording' | 'management' = cand.inbound?.contractType ?? 'recording';
  const base = demandForType(cand, type);
  const offer = { ...base, advance: Math.max(500, Math.round(base.advance * 0.85 / 500) * 500) };
  const typeName = type === 'recording' ? '唱片约' : '经纪约';
  const cap = officeDef(s.officeLevel).rosterCap;
  if (s.artists.length >= cap) { news(s, `⛔ 名册已满，没能签下主动上门的 ${cand.artist.name}`, 'bad', `旗下艺人已达上限（${cap} 组），${cand.artist.name} 的${typeName}邀约只能作罢。`, 'player', '⛔'); return; }
  const bossManaged = s.artists.filter((a) => !a.agentId).length;
  const freeAgent = s.staff.find((st) => st.role === 'manager' && st.enabled && (st.assignedArtistIds?.length ?? 0) < (st.capacity ?? 3));
  if (bossManaged >= BOSS_AGENT_CAP && !freeAgent) { news(s, `⛔ 经纪人已满，没能签下主动上门的 ${cand.artist.name}`, 'bad', `老板已直管 ${BOSS_AGENT_CAP} 组且没有空闲经纪人，${cand.artist.name} 的${typeName}邀约只能作罢。`, 'player', '⛔'); return; }
  if (s.label.cash < offer.advance) { news(s, `⛔ 现金不足，没能签下主动上门的 ${cand.artist.name}`, 'bad', `需要预付 $${offer.advance.toLocaleString()}，公司现金不足，${cand.artist.name} 的${typeName}邀约只能作罢。`, 'player', '⛔'); return; }
  s.label.cash -= offer.advance; s.label.totalCosts += offer.advance;
  const artist = cand.artist;
  const albumsRequired = type === 'recording' ? Math.max(1, Math.round(offer.albums || 1)) : 0;
  artist.contract = {
    type, signedAbsWeek: s.date.absWeek, startYear: s.date.year, endAbsWeek: s.date.absWeek + Math.round(offer.years * 52),
    advance: offer.advance, royalty: type === 'management' ? 0 : offer.royalty,
    publishingShare: type === 'recording' ? offer.publishingShare : 0,
    bookingShare: type === 'management' ? offer.bookingShare : 0,
    recouped: 0, totalPaid: 0, totalEarned: 0,
    albumsRequired, albumsDelivered: 0, overdueNotified: false,
  };
  artist.joinedYear = s.date.year;
  artist.imprintId = s.imprints[0].id;
  artist.statusId = 'unknown';
  artist.peakTier = 0;
  s.artists.push(artist);
  s.scoutPool.splice(idx, 1);
  assignNewArtistAgent(s, artist, BOSS_AGENT_CAP);
  applyStaffTakeover(s, artist, 'sign');
  refreshArtistStatuses(s, { silent: true });
  news(s, `✍️ ${artist.name} 主动上门签约 ${s.label.name}`, 'good', `双方签下 ${offer.years} 年${typeName}：预付金 $${offer.advance.toLocaleString()}（主动上门 85 折）${type === 'recording' ? `，艺人录音版税 ${(offer.royalty * 100).toFixed(1)}%，合约专辑承诺 ${albumsRequired} 张原创录音室专辑` : `，公司经纪 / 商务分成 ${(offer.bookingShare * 100).toFixed(0)}%（经纪约无唱片发行权）`}。`, 'player', '✍️');
}

/* ------------------------------- 每周事件触发 ------------------------------- */

export function triggerWeeklyEvents(s: GameState, rng: Rng): void {
  const year = s.date.year;
  const scale = dollarScale(year);
  const absWeek = s.date.absWeek;

  // 0) 年代史实事件（固定年份触发）
  triggerHistoryEvents(s);

  // 1) 世界事件：约每 10–16 周一次；2020 年第 10 周固定触发疫情
  if (year === 2020 && s.date.week === 10 && !s.worldMods.some((m) => m.id === 'pandemic')) {
    const def = WORLD_EVENTS.find((w) => w.id === 'pandemic')!;
    applyWorldEvent(s, def);
  } else if (rng.chance(0.085) && s.worldMods.length < 3) {
    const pool = WORLD_EVENTS.filter((w) => year >= w.from && year <= (w.to ?? 9999) && !s.worldMods.some((m) => m.id === w.id));
    if (pool.length) applyWorldEvent(s, rng.pick(pool));
  }

  // 2) 打包露馅检查（每周独立判定，若已触发过 pending 则跳过）
  for (const artist of s.artists) {
    const mfg = artist.manufactured ?? 0;
    if (mfg >= 45 && !s.pendingEvents.some((e) => e.defId === 'manufactured_expose' && e.artistId === artist.id)) {
      const rate = clamp((mfg - 35) / 100 * 0.11 * (artist.mediaPenaltyWeeks && artist.mediaPenaltyWeeks > 0 ? 0.4 : 1), 0.01, 0.22);
      if (rng.chance(rate)) {
        s.pendingEvents.push(buildExpose(s, rng, artist));
      }
    }
  }

  // 2.5) r1030：艺人 / 经纪人主动上门求签唱片约、经纪约（独立随机源，不扰动主 RNG 流；没有旗下艺人时也会发生）
  tryInboundPitch(s);

  // 3) 艺人事件池
  const candidates: (() => BuiltEvent | null)[] = [];
  const active = eligibleArtists(s);
  if (!active.length) { capPending(s); return; }
  const push = (weight: number, fn: () => BuiltEvent | null) => {
    if (weight > 0) candidates.push(() => (rng.chance(Math.min(1, weight)) ? fn() : null));
  };

  const pickArtist = (filter: (a: Artist) => boolean): Artist | null => {
    const list = active.filter(filter);
    return list.length ? rng.pick(list) : null;
  };

  // 优先保证“高危状态 → 对应事件”
  let event: BuiltEvent | null = null;
  const pendingDefIds = new Set(s.pendingEvents.map((e) => `${e.defId}:${e.artistId}`));
  const can = (a: Artist, defId: string) => !pendingDefIds.has(`${defId}:${a.id}`) && !(a.cooldowns[defId] != null && absWeek - a.cooldowns[defId] < 20);

  // A. 新出现的成瘾（addiction 条件存在 && 无 pending addiction_crisis && cooldown）
  if (!event) {
    const a = active.find((x) => hasCondition(x, 'addiction') && can(x, 'addiction_crisis') && !x.rehab && rng.chance(0.55));
    if (a) { a.cooldowns['addiction_crisis'] = absWeek; event = buildAddiction(s, rng, a); }
  }
  if (!event) {
    const a = active.find((x) => hasCondition(x, 'vocal_damage') && can(x, 'vocal_crisis') && !x.rehab && rng.chance(0.5));
    if (a) { a.cooldowns['vocal_crisis'] = absWeek; event = buildVocalCrisis(s, rng, a); }
  }
  // B. 赎买请求：名气不错但过得不开心 / 长期未续约 / 粉圈口碑低 / 有转型阵痛
  if (!event && rng.chance(0.22)) {
    const a = pickArtist((x) => x.fame >= 48 && x.contract.endAbsWeek - absWeek > 40 && !x.rehab && (x.happiness < 54 || x.loyalty < 46 || x.reinvention?.phase === 'backlash' || hasCondition(x, 'depression')) && can(x, 'buyout_request') && !indenturedBuyoutLocked(x, absWeek));
    if (a) {
      a.cooldowns['buyout_request'] = absWeek;
      const yearsLeft = Math.max(0.5, (a.contract.endAbsWeek - absWeek) / 52);
      const typeMult = contractBuyoutMult(a.contract.type);
      const price = (a.fame * a.fame * 220 + a.diehardFans * 1.8 + a.fans * 0.22) * clamp(yearsLeft / 2.5, 0.3, 2.2) * typeMult * scale;
      const albumComp = albumWaiverPrice(s, a);
      event = buildBuyout(s, rng, a, Math.max(25000 * scale, price) + albumComp, albumComp);
    }
  }
  // C. 酒驾 / 入狱（酒精、派对动物、成瘾、高压、高名气）
  if (!event && rng.chance(0.16)) {
    const a = pickArtist((x) => !x.rehab && can(x, 'dui_arrest') && ((hasCondition(x, 'alcohol') && rng.chance(0.38)) || (hasTrait(x, 'party') && x.fame > 40 && x.buzz > 45 && rng.chance(0.18)) || (x.stress > 70 && x.fame > 35 && rng.chance(0.06))));
    if (a) { a.cooldowns['dui_arrest'] = absWeek; event = buildDui(s, rng, a); }
  }
  if (!event && rng.chance(0.06)) {
    const a = pickArtist((x) => !x.rehab && can(x, 'jail_event') && (hasCondition(x, 'addiction') || hasCondition(x, 'alcohol') || (hasTrait(x, 'drama') && x.fame > 55 && x.buzz > 55)) && (x.stress > 55 || x.fame > 65));
    if (a) { a.cooldowns['jail_event'] = absWeek; event = buildJail(s, rng, a); }
  }
  // D. 其余常规事件：随机抽取一名艺人触发一个合适事件
  if (!event && rng.chance(0.62)) {
    const a = pickArtist((x) => !x.rehab);
    if (a) {
      const opts: (() => BuiltEvent | null)[] = [];
      if (a.kind === 'band' && a.members.length > 1 && can(a, 'band_fight') && ((a.chemistry ?? 80) < 78 || rng.chance(0.35))) opts.push(() => { a.cooldowns['band_fight'] = absWeek; return buildBandFight(s, rng, a); });
      if (can(a, 'tabloid_scandal') && (a.fame > 22 || hasTrait(a, 'drama'))) opts.push(() => { a.cooldowns['tabloid_scandal'] = absWeek; return buildTabloidScandal(s, rng, a); });
      // r1030：卖身契艺人签的是死约——忠诚与快乐都跌破 30 才会被对手挖动（普通艺人 68/62 就动摇）
      if (can(a, 'poach_offer') && a.fame > 38 && (a.loyalty < 68 || a.happiness < 62) && !hasTrait(a, 'loyal') && !(a.contract.type === 'indentured' && (a.loyalty >= INDENTURED_POACH_THRESHOLD || a.happiness >= INDENTURED_POACH_THRESHOLD))) opts.push(() => { a.cooldowns['poach_offer'] = absWeek; return buildPoach(s, rng, a); });
      if (can(a, 'reality_offer') && year >= 1992 && a.fame > 25) opts.push(() => { a.cooldowns['reality_offer'] = absWeek; return buildRealityOffer(s, rng, a); });
      if (can(a, 'charity_gig')) opts.push(() => { a.cooldowns['charity_gig'] = absWeek; return buildCharity(s, rng, a); });
      if (can(a, 'inspiration_burst') && (a.creativity > 55 || hasCondition(a, 'inspired'))) opts.push(() => { a.cooldowns['inspiration_burst'] = absWeek; return buildInspiration(s, rng, a); });
      if (can(a, 'fan_moment') && (a.fans > 20000 || rng.chance(0.4))) opts.push(() => { a.cooldowns['fan_moment'] = absWeek; return buildFanLetter(s, rng, a); });
      if (can(a, 'copyright_lawsuit') && a.fame > 28 && rng.chance(0.35)) opts.push(() => { a.cooldowns['copyright_lawsuit'] = absWeek; return buildCopyright(s, rng, a); });
      if (can(a, 'emotional_meltdown') && (a.stress > 82 || (a.stress > 70 && hasTrait(a, 'glassheart')))) opts.push(() => { a.cooldowns['emotional_meltdown'] = absWeek; return buildMeltdown(s, rng, a); });
      if (can(a, 'holiday_tv') && (s.date.week >= 43 && s.date.week <= 50)) opts.push(() => { a.cooldowns['holiday_tv'] = absWeek; return buildHolidayShow(s, rng, a); });
      if (can(a, 'social_scandal') && year >= 2009 && a.fame > 16 && (a.buzz ?? 0) > 28) opts.push(() => { a.cooldowns['social_scandal'] = absWeek; return buildSocialScandal(s, rng, a); });
      if (opts.length) {
        // 依据权重抽：高优先事件优先多次放入
        const weighted: (() => BuiltEvent | null)[] = [];
        for (const fn of opts) { weighted.push(fn); if (fn === opts[0]) weighted.push(fn); }
        const fn = rng.pick(weighted);
        event = fn();
      }
    }
  }
  // E. 公司级事件：税务稽查（r64：至少间隔 52 周；CFO 在岗且启用时大幅降低稽查概率）
  // 保留每周一次 RNG 消耗，避免未触发稽查时打乱既有随机序列
  if (!event) {
    const taxRoll = rng.next();
    const taxCooldownOk = s.lastTaxAuditAbsWeek == null || absWeek - s.lastTaxAuditAbsWeek >= 52;
    if (taxCooldownOk && taxRoll < taxAuditChance(s) && !s.pendingEvents.some((e) => e.defId === 'tax_audit')) {
      event = buildTaxAudit(s, rng);
      s.lastTaxAuditAbsWeek = absWeek;
    }
  }
  if (event) s.pendingEvents.push(event);

  // 4) 前艺人重录旧作（r83：除名气/创作能力外，还必须有“本人完整词曲署名”的旧专辑——枪手代写/外援供稿的旧作无权重录夺权）
  for (const al of s.alumni) {
    if (!al.mastersWithCompany || al.rerecordedAbsWeek) continue;
    // r94：卖身契含 7 年竞业重录限制——离队后 7 年内不得重录旧作，重录夺权窗口推迟到离队 7–14 年后
    if (alumniRerecordBlocked(al, absWeek)) continue;
    const slaveDeal = al.contract?.type === 'indentured';
    const sinceLeft = al.leftAbsWeek != null ? absWeek - al.leftAbsWeek : -1;
    const rerecordLo = slaveDeal ? INDENTURED_RERECORD_BAN_WEEKS : 26;
    const rerecordHi = slaveDeal ? INDENTURED_RERECORD_BAN_WEEKS + 364 : 180;
    if ((al.fame >= 48) && (al.stats.writing >= 58 || al.traits.includes('genius')) && sinceLeft >= rerecordLo && sinceLeft <= rerecordHi) {
      if (artistRerecordableAlbums(s, al.id).length === 0) continue;
      if (rng.chance(0.05) && !s.pendingEvents.some((e) => e.defId === 'rerecord_album' && e.artistId === al.id)) {
        s.pendingEvents.push(buildRerecord(s, rng, al));
      }
    }
  }

  capPending(s);
}

function capPending(s: GameState): void {
  if (s.pendingEvents.length > 6) s.pendingEvents = s.pendingEvents.slice(-6);
}

/** 结算一个待决事件的选择（玩家或自动），返回结果文本 */
export function resolveEventChoice(s: GameState, eventId: string, choiceId: string, auto = false, autoByName?: string, report?: FinanceReport): { ok: boolean; error?: string; outcomeText?: string } {
  const idx = s.pendingEvents.findIndex((e) => e.id === eventId);
  if (idx < 0) return { ok: false, error: '事件不存在或已处理' };
  const ev = s.pendingEvents[idx];
  const choice = ev.choices.find((c) => c.id === choiceId);
  if (!choice) return { ok: false, error: '无效选项' };
  s.pendingEvents.splice(idx, 1);
  applyEffects(s, choice.effects, choice.outcomeText, report);
  // 入狱等特殊 payload
  const payload = (choice as unknown as { payload?: { jail?: number } }).payload;
  if (payload?.jail) {
    const artist = ev.artistId ? findArtistById(s, ev.artistId) : undefined;
    if (artist) {
      artist.rehab = { conditionId: '', label: '入狱服刑', kind: 'jail', weeksLeft: payload.jail, totalWeeks: payload.jail, weeklyCost: 0, desc: '因刑事案件入狱服刑，期间无法参与任何演艺活动。' };
      artist.policy = 'recover';
      artist.stress = clamp(artist.stress + 15, 0, 100);
      artist.happiness = clamp(artist.happiness - 15, 0, 100);
      addFans(artist, 0.94, 0, 0);
    }
  }
  s.resolvedEvents.unshift({
    id: ev.id, defId: ev.defId, title: ev.title, outcomeTitle: ev.title, choiceLabel: choice.label, outcomeText: choice.outcomeText,
    resolvedAbsWeek: s.date.absWeek, resolvedYear: s.date.year, resolvedWeek: s.date.week, auto, autoBy: autoByName, category: ev.category, artistId: ev.artistId,
  });
  if (s.resolvedEvents.length > 80) s.resolvedEvents.length = 80;
  news(s, `${auto ? '【自动处理】' : ''}${ev.title}`, 'drama', `${choice.label} —— ${choice.outcomeText}`, 'player', '📨');
  return { ok: true, outcomeText: choice.outcomeText };
}

/** 每周自动处理：属于已授权部门的“安全类”事件由主管代劳；其余留给老板拍板 */
export function autoResolveEvents(s: GameState, report?: FinanceReport): void {
  const scale = dollarScale(s.date.year);
  const keep: PendingEvent[] = [];
  for (const ev of s.pendingEvents) {
    if (ev.autoRole && ev.autoChoiceId) {
      const st = s.staff.find((x) => x.role === ev.autoRole && x.enabled);
      const flagOk = roleEnabled(s, ev.autoRole);
      // 需要花钱的选项：确保现金充足再自动执行（否则留给老板）；r47：把当周已入账的报表收支一并计入可用现金
      const choice = ev.choices.find((c) => c.id === ev.autoChoiceId);
      const cashCost = choice ? choice.effects.reduce((t, e) => t + (e.kind === 'cash' && e.amount < 0 ? -e.amount : 0), 0) : 0;
      const availCash = s.label.cash + (report ? report.revenueTotal - report.costTotal : 0);
      const allowSpend = flagOk && availCash > cashCost * 3 + 15000 * dollarScale(s.date.year);
      const addr = (s.automation as unknown as Record<string, boolean>)[`${ev.autoRole}AutoResolve` as never];
      void addr;
      if (st && flagOk) {
        if (ev.autoRole === 'manager' && s.automation.managerEnabled) {
          if (cashCost <= 0 || allowSpend) {
            resolveEventChoice(s, ev.id, ev.autoChoiceId, true, st.name, report);
            continue;
          }
        } else if (ev.autoRole === 'booking' && s.automation.bookingEnabled) {
          resolveEventChoice(s, ev.id, ev.autoChoiceId, true, st.name, report);
          continue;
        } else if (ev.autoRole === 'finance' && s.automation.financeEnabled) {
          // r64：CFO 自动处理税务稽查——优先走申诉（成本更低、胜率更高）；现金安全垫不足时仍交给老板拍板
          const pick = ev.defId === 'tax_audit' ? (ev.choices.find((c) => c.id === 'b') ?? choice) : choice;
          const pickCost = pick ? pick.effects.reduce((t, e) => t + (e.kind === 'cash' && e.amount < 0 ? -e.amount : 0), 0) : 0;
          if (pick && (pickCost <= 0 || availCash > pickCost * 3 + 15000 * scale)) {
            resolveEventChoice(s, ev.id, pick.id, true, st.name, report);
            continue;
          }
        } else if (ev.autoRole === 'promo' && s.automation.promoEnabled) {
          // r1028：宣传 / 公关部自动应急处置丑闻与人设危机；事件应急对齐 manager / booking / finance 的角色开关，不额外卡 pr 分工
          // （日常公关投放 / 反黑澄清仍按 pr 分工走 staffautopilot，老板保留 pr 的艺人不会被越权投放）。现金安全垫不足时留给老板拍板。
          const pick = choice;
          const pickCost = pick ? pick.effects.reduce((t, e) => t + (e.kind === 'cash' && e.amount < 0 ? -e.amount : 0), 0) : 0;
          if (pick && (pickCost <= 0 || availCash > pickCost * 3 + 15000 * scale)) {
            resolveEventChoice(s, ev.id, pick.id, true, st.name, report);
            continue;
          }
        }
      }
    }
    keep.push(ev);
  }
  s.pendingEvents = keep;
}

export { CONDITION_DEFS as CONDITIONS, CONDITION_MAP, TREATMENTS, TRAIT_MAP, GENRE_MAP, conditionMods, genreFitLabel, round, pickReleaseForArtist };
export type { StaffMember, Release };
