/* 特别企划（冲榜工具箱）与单曲商业发售控制：付费/免费/高风险操作统一在这里结算 */
import { FinanceReport, GameState, Release, SalesPlan, SpecialId } from './types';
import type { SpecialDef } from './eras';
import { Rng, clamp, makeRng } from './rng';
import { availableFormats, dollarScale, formatAvailable, genreFitLabel, nicheFormats, refsFor, specialAvailable, specialCost, specialStrength, SPECIAL_MAP } from './eras';
import { addCondition, conditionMods, effectiveStats, hasCondition } from './conditions';
import { addFans, bumpRadioRep, hasTrait } from './artists';
import { applySalesBoost, applyStreamBoost, emptyMetrics, findArtistById, findProjectById, findReleaseById, news, releaseAvgHook, releasePromoBlocker } from './releases';
import { isArtistTouring } from './tours';
import { genCreatorName, genRadioStation } from './names';

export const SPECIAL_KINDS: Record<SpecialId, ('single' | 'album')[]> = {
  tv_showcase: ['single'],
  discount: ['single'],
  payola: ['single'],
  dj_dinner: ['single'],
  radio_deal: ['single'],
  remix: ['single'],
  parody_collab: ['single'],
  stream_boost: ['single'],
  feat_remix: ['single'],
  tiktok_challenge: ['single'],
  streaming_buy: ['single'],
  itunes_takeover: ['album'],
  bundle_push: ['single', 'album'],
  ticket_bundle: ['album'],
  fan_mobilization: ['single', 'album'],
  pr_stunt: ['single', 'album'],
};

export function specialCooldownLeft(s: GameState, release: Release, spId: SpecialId): number {
  const last = release.specialsUsed[spId];
  if (last == null) return 0;
  const cd = SPECIAL_MAP[spId].cooldown;
  return Math.max(0, cd - (s.date.absWeek - last));
}

export interface SpecialStatus {
  ok: boolean;
  reason?: string;
  cost: number;
  cooldownLeft: number;
  strength: number;
  once?: boolean;
}

export function specialStatus(s: GameState, release: Release, spId: SpecialId): SpecialStatus {
  const def = SPECIAL_MAP[spId];
  const year = s.date.year;
  const cost = specialCost(spId, year);
  const cd = specialCooldownLeft(s, release, spId);
  const strength = specialStrength(spId, year);
  const base = { cost, cooldownLeft: cd, strength };
  if (!def) return { ok: false, reason: '未知操作', ...base };
  const promoBlk = releasePromoBlocker(s, release);
  if (promoBlk) return { ok: false, reason: promoBlk, ...base };
  if (!specialAvailable(spId, year)) {
    return { ok: false, reason: year < def.from ? `要到 ${def.from} 年才可用` : `该操作已过时（${def.to} 年后不再适用）`, ...base };
  }
  if (!SPECIAL_KINDS[spId].includes(release.kind)) return { ok: false, reason: release.kind === 'album' ? '该操作只适用于单曲发行' : '该操作只适用于专辑发行', ...base };
  if (cd > 0) return { ok: false, reason: `冷却中（还需 ${cd} 周）`, ...base };
  if (spId === 'itunes_takeover' && release.kind !== 'album') return { ok: false, reason: '仅限专辑', ...base };
  if (spId === 'ticket_bundle' && release.kind !== 'album') return { ok: false, reason: '仅限专辑', ...base };
  if (s.label.cash < cost) return { ok: false, reason: `现金不足（需要 $${cost.toLocaleString()}）`, ...base };
  return { ok: true, ...base };
}

function charge(s: GameState, amount: number, report?: FinanceReport, cat: 'promotion' | 'otherCosts' = 'promotion'): void {
  if (amount <= 0) return;
  // r47：回归企划自动执行特别企划时把费用/罚款记入当周财报（宣传投放或其他费用 / 唱片事业部），周终统一结算现金
  if (report) { report[cat] += amount; report.costTotal += amount; report.divisions.label.costs += amount; }
  else { s.label.cash -= amount; s.label.totalCosts += amount; }
}

function hookOf(s: GameState, release: Release): number {
  return releaseAvgHook(s, release);
}

export interface SpecialResult {
  ok: boolean;
  error?: string;
  message?: string; // toast 文案
  outcome?: string; // 详细结果（写入新闻/弹窗）
  tone?: 'good' | 'bad' | 'info';
}

/** 执行特别企划（扣钱、结算效果、写新闻） */
export function applySpecial(s: GameState, releaseId: string, spId: SpecialId, opts: { silent?: boolean; auto?: boolean; report?: FinanceReport } = {}): SpecialResult {
  const release = findReleaseById(s, releaseId);
  if (!release) return { ok: false, error: '找不到该发行品' };
  const st = specialStatus(s, release, spId);
  const def = SPECIAL_MAP[spId];
  const rng = (() => { let seed = (s.rngState ^ (s.date.absWeek * 2654435761) ^ (s.seq * 40503)) >>> 0; s.seq += 1; return makeLocalRng(seed); })();
  if (!st.ok) return { ok: false, error: st.reason };
  const artist = findArtistById(s, release.artistId);
  if (!artist) return { ok: false, error: '找不到艺人' };
  const year = s.date.year;
  const scale = dollarScale(year);
  const hook = hookOf(s, release);
  const mult = st.strength;
  const prevUses = release.specialUseCount?.[spId] ?? 0;
  const stats = effectiveStats(artist);
  const cmod = conditionMods(artist);

  charge(s, st.cost, opts.report);
  release.specialsUsed[spId] = s.date.absWeek;
  release.specialUseCount = { ...(release.specialUseCount ?? {}), [spId]: prevUses + 1 };

  let title = `${def.icon} ${def.name}：《${release.title}》`;
  let outcome = '';
  let tone: 'good' | 'bad' | 'info' = 'good';
  let toast = `${def.name}已执行（花费 $${st.cost.toLocaleString()}）`;
  const rep = (pub = 0, fan = 0, buzz = 0) => {
    if (pub) artist.publicRep = clamp((artist.publicRep ?? 55) + pub, 0, 100);
    if (fan) artist.fandomRep = clamp((artist.fandomRep ?? 55) + fan, 0, 100);
    if (buzz) artist.buzz = clamp((artist.buzz ?? 25) + buzz, 0, 100);
  };

  switch (spId) {
    case 'tv_showcase': {
      const energyF = clamp(0.6 + artist.energy / 160, 0.6, 1.15);
      const stageF = clamp(0.72 + 0.55 * (stats.stage / 100), 0.65, 1.32);
      const baseF = clamp(mult * stageF * energyF, 0.45, 1.6);
      const f = baseF * (hasTrait(artist, 'liveking') ? 1.25 : 1); // r56：现场之王——电视打歌舞台效果 +25%
      release.heat = clamp(release.heat + 14 * f, 0, 100);
      release.radioMomentum = clamp(release.radioMomentum + 0.17 * f, 0, 1.25);
      applySalesBoost(release, { weeks: 1, mult: 1 + 0.22 * f, label: '电视打歌舞台' });
      artist.energy = clamp(artist.energy - 8, 0, 100);
      artist.stress = clamp(artist.stress + 4 * 0.7, 0, 100);
      rep(1 + 0.5 * f, 0.5, 5 * f);
      toast = `电视打歌舞台圆满播出！（热度 +${Math.round(14 * f)}，本周销量 ×${(1 + 0.22 * f).toFixed(2)}）`;
      outcome = `${artist.name} 登上全国直播的打歌舞台，现场发挥${stats.stage >= 75 ? '堪称完美，' : '稳健，'}片段在社交平台二次传播。热度 +${Math.round(14 * f)}，电台 momentum +${(0.17 * f).toFixed(2)}，本周销量 ×${(1 + 0.22 * f).toFixed(2)}。`;
      break;
    }
    case 'discount': {
      const f = clamp(mult, 0.25, 1.4);
      applySalesBoost(release, { weeks: 1, mult: 1 + 0.32 * f, label: '打折促销' });
      release.heat = clamp(release.heat + 3 * f, 0, 100);
      rep(0, -0.4, 1.5);
      if (f < 0.5) { tone = 'info'; toast = '实体单曲市场已崩盘，打折几乎没带来销量……'; outcome = `你把单曲降到“白菜价”并买二送一，但 1999–2004 年的实体单曲市场早已崩盘，销量只象征性涨了一点（×${(1 + 0.32 * f).toFixed(2)}）。`; }
      else { toast = `打折促销上线！本周销量 ×${(1 + 0.32 * f).toFixed(2)}（单张收入变薄）`; outcome = year >= 2005 ? `数字单曲限时降价至 69 美分并配合专题推荐，本周销量 ×${(1 + 0.32 * f).toFixed(2)}，榜单销量分应声上涨（但单张收入变薄）。` : `单曲降价促销并买二送一，唱片店门口排起长队，本周销量 ×${(1 + 0.32 * f).toFixed(2)}（单张利润被压缩）。`; }
      break;
    }
    case 'payola': {
      const caughtChance = 0.22;
      const caught = rng.chance(caughtChance);
      if (caught) {
        const fine = Math.round(st.cost * 0.9);
        charge(s, fine, opts.report, 'otherCosts');
        release.heat = clamp(release.heat - 6, 0, 100);
        release.radioMomentum = Math.max(0, release.radioMomentum - 0.06);
        rep(-7, -1, 10);
        artist.radioBanWeeks = Math.max(artist.radioBanWeeks ?? 0, 2);
        artist.radioBanReason = 'Payola 丑闻';
        bumpRadioRep(artist, -4);
        tone = 'bad';
        toast = `东窗事发！电台打点被媒体曝光，额外罚款 $${fine.toLocaleString()}，艺人遭短暂电台封杀`;
        outcome = `《纽约邮报》刊出调查报道，直指 ${s.label.name} 向电台节目主管输送利益以换取播放。公司被追加罚款 $${fine.toLocaleString()}，${artist.name} 的公众口碑下滑，并被主要电台集团短暂封杀 2 周。`;
      } else {
        const f = clamp(mult, 0.8, 1.45);
        release.radioMomentum = clamp(release.radioMomentum + 0.24 * f, 0, 1.25);
        release.heat = clamp(release.heat + 6 * f, 0, 100);
        rep(0, 0, 2.5);
        toast = `打点生效：${artist.name} 的《${release.title}》立刻进入全国电台 A 级轮播（momentum +${(0.24 * f).toFixed(2)}）`;
        outcome = `几家大电台的节目主管本周起把《${release.title}》加入了高频率轮播名单（电台 momentum +${(0.24 * f).toFixed(2)}，热度 +${Math.round(6 * f)}）。没有人知道这背后发生了什么。`;
      }
      break;
    }
    case 'dj_dinner': {
      const f = clamp(mult, 0.7, 1.3);
      const station = genRadioStation(rng, s.date.year);
      release.radioMomentum = clamp(release.radioMomentum + 0.085 * f, 0, 1.25);
      release.heat = clamp(release.heat + 3, 0, 100);
      release.djSupportWeeks = Math.max(release.djSupportWeeks ?? 0, 3);
      toast = `招待 DJ 见效：未来 3 周电台主动加播意愿提升（momentum +${(0.085 * f).toFixed(2)}）`;
      outcome = `公司包下高档餐厅宴请 ${station} 的节目主管与当家 DJ，还送了限量签名黑胶。对方笑着答应“回去多放几遍”，未来 3 周电台主动加播意愿提升。`;
      break;
    }
    case 'radio_deal': {
      const f = clamp(mult, 0.75, 1.25);
      release.radioMomentum = clamp(release.radioMomentum + 0.5 * f, 0, 1.25);
      release.heat = clamp(release.heat + 8, 0, 100);
      release.radioDealWeeks = 3;
      rep(0, 0, 4);
      toast = `电台首周强推合约生效：momentum 立刻 +${(0.5 * f).toFixed(2)}！首周过后听天由命`;
      outcome = `${s.label.name} 与大型电台集团签下“首周强推”合约：《${release.title}》本周起进入全国高频轮播（电台 momentum +${(0.5 * f).toFixed(2)}，热度 +8）。但好日子只有首周——如果听众不买账、热度跟不上，一两周内电台就会把歌撤下。`;
      break;
    }
    case 'remix': {
      const f = clamp(mult, 0.8, 1.35);
      release.heat = clamp(release.heat + 9 * clamp(f, 0.85, 1.2), 0, 100);
      applySalesBoost(release, { weeks: 2, mult: 1 + 0.2 * f, label: 'Remix 多版本' });
      applyStreamBoost(release, { weeks: 2, mult: 1 + 0.16 * f, label: 'Remix 多版本' });
      release.radioMomentum = clamp(release.radioMomentum + 0.07, 0, 1.25);
      rep(0, 1, 3);
      toast = `Remix 上线！未来 2 周销量 ×${(1 + 0.2 * f).toFixed(2)}、流媒体 ×${(1 + 0.16 * f).toFixed(2)}`;
      outcome = year >= 1990 && year <= 2005 ? `多版本 Maxi 单曲与舞池混音 EP 同步上架，粉丝为收集不同混音反复购买（销量 ×${(1 + 0.2 * f).toFixed(2)}，电台 momentum +0.07）。` : `知名 DJ 打造的加长混音版上线，俱乐部与电台 DJ 纷纷加入播放列表（未来 2 周销量 ×${(1 + 0.2 * f).toFixed(2)}、流媒体上升）。`;
      break;
    }
    case 'parody_collab': {
      const creator = genCreatorName(rng);
      const chance = clamp(0.36 + (mult - 1) * 0.6 + (hook - 65) / 400, 0.22, 0.72);
      // 重感情/好歌更易被网红选中二创
      if (rng.chance(chance)) {
        applyStreamBoost(release, { weeks: 3, mult: 1.5 + Math.max(0, mult - 1) * 0.5, heatBoost: 1.2, label: '网红恶搞视频爆红' });
        release.heat = clamp(release.heat + 18, 0, 100);
        rep(1, 1, 15);
        addFans(artist, 1.03, 0.01, 0.004);
        tone = 'good';
        toast = `视频爆了！${creator} 的恶搞视频全网疯传，流媒体未来 3 周大涨`;
        outcome = `网红 ${creator} 为《${release.title}》拍摄的恶搞翻唱视频一夜之间刷屏，播放量突破千万，连带原曲流媒体暴涨（未来 3 周 ×${(1.5 + Math.max(0, mult - 1) * 0.5).toFixed(2)}），热度 +18。`;
      } else {
        applyStreamBoost(release, { weeks: 1, mult: 1.1, label: '网红合作视频' });
        release.heat = clamp(release.heat + 5, 0, 100);
        rep(0, 0, 4);
        tone = 'info';
        toast = `视频反响平平（流媒体小幅上升）`;
        outcome = `网红 ${creator} 照例拍了恶搞视频，但这一次观众并不买账，播放量不温不火，只带来一点水花。`;
      }
      break;
    }
    case 'stream_boost': {
      const catchChance = clamp(0.26 + 0.08 * prevUses, 0.26, 0.6);
      if (rng.chance(catchChance)) {
        const fine = Math.round(st.cost * 0.85);
        charge(s, fine, opts.report, 'otherCosts');
        applyStreamBoost(release, { weeks: 1, mult: 1.08, heatBoost: -0.5, label: '刷量被发现' });
        release.heat = clamp(release.heat - 8, 0, 100);
        rep(-3, -2, 8);
        tone = 'bad';
        toast = `翻车！平台审计发现异常播放，罚款 $${fine.toLocaleString()}，播放量被回滚`;
        outcome = `${year >= 2020 ? '流媒体平台' : '平台'}的内容审计团队发现《${release.title}》出现大量机器人播放，立即回滚数据并开出 $${fine.toLocaleString()} 罚单。消息传开后公众口碑下滑，热度不升反降。`;
      } else {
        const f = clamp(mult, 0.85, 1.15);
        applyStreamBoost(release, { weeks: 3, mult: 1.45 * f, heatBoost: 1, label: '数据灌水' });
        release.heat = clamp(release.heat + 8, 0, 100);
        rep(0, 0, 2);
        toast = `数据悄然飙升！未来 3 周流媒体 ×${(1.45 * f).toFixed(2)}，暂时没人发现`;
        outcome = `水军与“刷播放派对”配合默契，《${release.title}》的播放量在榜单截止前猛涨一截（未来 3 周流媒体 ×${(1.45 * f).toFixed(2)}）。平台算法甚至把它当成了“潜力新星”推上了更多人的首页。`;
      }
      break;
    }
    case 'feat_remix': {
      const hookF = clamp(0.8 + hook / 250, 0.85, 1.25);
      const f = clamp(mult, 0.95, 1.4);
      const bigChance = clamp(0.24 + (hook - 62) / 260 + (f - 1) * 0.7, 0.15, 0.62);
      if (rng.chance(bigChance)) {
        applyStreamBoost(release, { weeks: 3, mult: 1.36 + 0.14 * f, heatBoost: 2, label: 'Feat. Remix 跨圈大爆' });
        release.heat = clamp(release.heat + 20, 0, 100);
        applySalesBoost(release, { weeks: 2, mult: 1.14, label: 'Feat. Remix' });
        release.radioMomentum = clamp(release.radioMomentum + 0.08, 0, 1.25);
        rep(1, 1, 16);
        addFans(artist, 1.06, 0.01, 0.006);
        tone = 'good';
        toast = `合作新版大爆！流媒体未来 3 周 ×${(1.36 + 0.14 * f).toFixed(2)}，热度 +20`;
        outcome = `邀请到当红歌手跨刀的新版混音（Feat. Remix）上线即引发跨圈狂欢：对方粉丝涌进来循环播放，两家的讨论区都在刷屏（流媒体未来 3 周 ×${(1.36 + 0.14 * f).toFixed(2)}，销量回升）。`;
      } else {
        applyStreamBoost(release, { weeks: 3, mult: 1.22 * clamp(f, 0.95, 1.15), label: 'Feat. Remix 新版' });
        applySalesBoost(release, { weeks: 2, mult: 1.11, label: 'Feat. Remix' });
        release.heat = clamp(release.heat + 12, 0, 100);
        release.radioMomentum = clamp(release.radioMomentum + 0.06, 0, 1.25);
        rep(0, 0, 6);
        tone = 'info';
        toast = `合作新版稳中有升：热度 +12，流媒体与销量小幅回升`;
        outcome = `Feat. Remix 新版如期上线，制作精良但没能破圈，算是给老歌续了一口稳当的热度（流媒体 ×${(1.22 * clamp(f, 0.95, 1.15)).toFixed(2)}，电台 momentum +0.06）。`;
      }
      break;
    }
    case 'tiktok_challenge': {
      const hookBoost = clamp((hook - 55) / 120, 0.08, 0.5);
      const chance = clamp(0.2 + hookBoost * 0.55 + (mult - 1.25) * 0.45, 0.14, 0.72);
      if (rng.chance(chance)) {
        const weeks = rng.chance(0.5) ? 4 : 3;
        const m = 1.55 + hookBoost * 0.9 + Math.max(0, mult - 1.25) * 0.35;
        applyStreamBoost(release, { weeks, mult: m, heatBoost: 2, label: 'TikTok 挑战爆红' });
        release.heat = clamp(release.heat + 22, 0, 100);
        rep(1, 1, 18);
        addFans(artist, 1.07, 0.01, 0.008);
        tone = 'good';
        toast = `TikTok 挑战爆了！流媒体未来 ${weeks} 周 ×${m.toFixed(2)}，热度 +22`;
        outcome = `魔性的副歌动作配上挑战标签在 TikTok 上病毒式扩散，从高中生到明星都在拍同款（流媒体未来 ${weeks} 周 ×${m.toFixed(2)}，热度 +22，大批新粉丝涌入）。`;
      } else {
        applyStreamBoost(release, { weeks: 1, mult: 1.08, label: 'TikTok 挑战' });
        release.heat = clamp(release.heat + 5, 0, 100);
        rep(0, 0, 5);
        tone = 'info';
        toast = `挑战没火起来，只带来一点水花`;
        outcome = `挑战赛如期上线，但没能踩中算法推荐的风口，参与的达人寥寥，只有少量新增播放。`;
      }
      break;
    }
    case 'streaming_buy': {
      const f = clamp(mult, 0.9, 1.05);
      applyStreamBoost(release, { weeks: 3, mult: 1.62 * f, heatBoost: 1, label: '官方展示广告与推荐位' });
      release.heat = clamp(release.heat + 10, 0, 100);
      rep(0, 0, 2);
      toast = `官方展示广告上线！未来 3 周流媒体稳定 ×${(1.62 * f).toFixed(2)}`;
      outcome = `《${release.title}》买下流媒体官方展示广告（Marquee / Showcase 式按点击计费的 14 天展示活动）与首页 Banner 展示位——注意这是付费广告采买，不是编辑歌单（编辑歌单只能靠免费 Pitch，见作品页「歌单与发现」）：未来 3 周流媒体稳定 ×${(1.62 * f).toFixed(2)}，付费播放占比提升。`;
      break;
    }
    case 'itunes_takeover': {
      release.heat = clamp(release.heat + 18, 0, 100);
      applySalesBoost(release, { weeks: 2, mult: 1.55, label: '包下整个 iTunes 首页' });
      for (const r of s.releases) {
        if (r.id === release.id || r.projectId !== release.projectId || r.kind !== 'single' || !r.launched) continue;
        r.heat = clamp(r.heat + 6, 0, 100);
        applySalesBoost(r, { weeks: 1, mult: 1.12, label: 'iTunes 包场带动' });
      }
      rep(2, 1, 16);
      tone = 'good';
      toast = `iTunes 首页整周被《${release.title}》包场！首周销量 ×1.55，热度 +18`;
      outcome = `从周一到周日，打开 iTunes 首页只能看到《${release.title}》——巨幅视觉海报、独家花絮与一键预购霸占了整个页面。这种前所未见的“包场”操作引爆媒体讨论（热度 +18，销量加成持续 2 周，并带动同专辑单曲）。`;
      break;
    }
    case 'bundle_push': {
      const f = clamp(mult, 0.7, 1.35);
      const m = 1 + 0.32 * f;
      applySalesBoost(release, { weeks: 2, mult: m, label: '多版本捆绑套餐' });
      release.heat = clamp(release.heat + 6, 0, 100);
      rep(-1, -2.2 - 0.7 * prevUses, 5);
      tone = 'info';
      toast = `多版本捆绑上线：未来 2 周销量 ×${m.toFixed(2)}，但套装让利与“割韭菜”伤了粉圈口碑`;
      outcome = `《${release.title}》推出多封面实体、签名海报、随机小卡与周边套装——死忠粉为了“集齐”纷纷下单（未来 2 周实销 ×${m.toFixed(2)}，全部计入榜单与认证）。不过一些粉丝在超话里抱怨“又被割韭菜”，粉圈口碑小幅下滑。`;
      break;
    }
    case 'ticket_bundle': {
      const touring = isArtistTouring(s, artist);
      const m = 1.22 * (touring ? 1.18 : 1);
      applySalesBoost(release, { weeks: 2, mult: m, label: '巡演门票捆绑' });
      release.heat = clamp(release.heat + 5, 0, 100);
      if (!touring) rep(0, -1, 2);
      toast = `门票捆绑专辑：未来 2 周销量 ×${m.toFixed(2)}${touring ? '（巡演进行中，效果拔群）' : '（艺人未在巡演，效果一般）'}`;
      outcome = `购买巡演门票的粉丝可以捆绑获得《${release.title}》数字/实体专辑，票务系统直接把预购算进了首周销量（未来 2 周 ×${m.toFixed(2)}）。${touring ? '正好巡演正在火热进行，粉丝买票即得专辑，转化极高。' : '可惜艺人目前并没有在巡演，只能靠通用套餐硬推，部分粉丝觉得有点生硬。'}`;
      break;
    }
    case 'fan_mobilization': {
      const die = artist.diehardFans ?? 0;
      const dieIdx = clamp(Math.pow(Math.max(0, die) / 180000, 0.25), 0.3, 1.55);
      const fanRep = artist.fandomRep ?? 55;
      const repFactor = clamp(fanRep / 60, 0.35, 1.35);
      const power = clamp(dieIdx * repFactor, 0.25, 1.6);
      const saleMult = clamp(1 + 0.17 * power, 1.04, 1.34);
      const streamMult = 1.1 + 0.07 * power;
      applySalesBoost(release, { weeks: 1, mult: saleMult, label: '死忠粉集资冲榜' });
      applyStreamBoost(release, { weeks: 2, mult: streamMult, label: '粉丝刷播放派对' });
      release.heat = clamp(release.heat + 6, 0, 100);
      // 榨粉：死忠流失、粉圈口碑下降
      const drain = 0.025 + prevUses * 0.015;
      addFans(artist, 1 - drain * 0.5, -drain * 2.2, 0);
      rep(0, -(3 + prevUses * 1.5), 6);
      artist.loyalty = clamp(artist.loyalty - 1, 0, 100);
      tone = power > 0.9 ? 'good' : 'info';
      toast = `死忠粉全力冲榜！本周销量 ×${saleMult.toFixed(2)}、流媒体未来 2 周 ×${streamMult.toFixed(2)}（粉丝有些被累坏了）`;
      outcome = `粉丝站连夜组织“集资冲首周”和“刷播放派对”：${Math.round(die).toLocaleString()} 名死忠粉轮班冲量（粉圈口碑 ${Math.round(fanRep)}，战斗力 ${power > 0.9 ? '惊人' : '有限'}）。本周销量 ×${saleMult.toFixed(2)}，未来 2 周流媒体 ×${streamMult.toFixed(2)}。不过连续压榨让部分粉丝喊累，粉圈口碑下降。`;
      break;
    }
    case 'pr_stunt': {
      const successChance = clamp(0.68 - prevUses * 0.1 + (artist.prefs?.mediaShy && artist.prefs.mediaShy > 65 ? -0.08 : 0), 0.35, 0.8);
      if (rng.chance(successChance)) {
        release.heat = clamp(release.heat + 12, 0, 100);
        applyStreamBoost(release, { weeks: 2, mult: 1.2, label: '话题炒作' });
        rep(2, 0, 17);
        tone = 'good';
        toast = `炒作成功！话题霸榜，热度 +12、流媒体 ×1.2（2 周），话题度 +17`;
        outcome = `“恋情曝光”的照片恰到好处地出现在周三的八卦头条，两人牵手出街的画面被全网疯转（话题度 +17，热度 +12，流媒体未来 2 周 ×1.2）。没人知道这段缘分是从什么时候开始的——大概是从公关会议上。`;
      } else {
        release.heat = clamp(release.heat + 5, 0, 100);
        applyStreamBoost(release, { weeks: 1, mult: 1.06, label: '公关炒作' });
        rep(-3, -3, 9);
        artist.stress = clamp(artist.stress + 4, 0, 100);
        tone = 'bad';
        toast = `炒作翻车！被识破是摆拍，公众口碑与粉圈口碑受损`;
        outcome = `眼尖的网友从拍摄角度和服装品牌扒出这是一场摆拍“恋情”，嘲讽迅速盖过讨论（公众口碑 -3、粉圈口碑 -3，话题度虽涨但都是负面的）。`;
      }
      break;
    }
  }

  if (!opts.silent) news(s, title, tone, outcome, 'player', def.icon);
  if (def.tag === '灰色') void 0;
  return { ok: true, message: toast, outcome, tone };
}

// 轻量本地 RNG（避免在特殊企划里依赖全局存档 RNG 状态影响回放一致性）
function makeLocalRng(seed: number): Rng {
  return makeRng(seed >>> 10 || 1);
}

/* ------------------------------- 商业发售控制（蕾哈娜/布兰妮/Loud 式操盘） ------------------------------- */

export function setCampaignLevelManual(s: GameState, releaseId: string, ch: keyof Release['campaign']['levels'], level: 0 | 1 | 2 | 3): { ok: boolean; error?: string } {
  const rel = findReleaseById(s, releaseId);
  if (!rel) return { ok: false, error: '找不到发行品' };
  // r100：发行超过 2 年的作品不能继续打单投放
  const blk = releasePromoBlocker(s, rel);
  if (blk) return { ok: false, error: blk };
  rel.campaign.levels[ch] = level;
  rel.campaign.auto = false;
  return { ok: true };
}

export function setCampaignAuto(s: GameState, releaseId: string, auto: boolean): void {
  const rel = findReleaseById(s, releaseId);
  if (!rel) return;
  if (auto && releasePromoBlocker(s, rel)) { rel.campaign.auto = false; return; }
  rel.campaign.auto = auto;
}

/** 上架 / 重新上架商业单曲（全面 or 限量；radio_first 首次上架享受“厚积薄发”加成） */
export function putSingleOnSale(s: GameState, releaseId: string, mode: 'full' | 'limited', opts: { silent?: boolean } = {}): SpecialResult {
  const rel = findReleaseById(s, releaseId);
  if (!rel || rel.kind !== 'single') return { ok: false, error: '只有单曲可以进行商业发售控制' };
  if (rel.salesPlan === 'withheld') return { ok: false, error: '该单曲的发行方案是“不发售商业单曲”，无法上架' };
  if (rel.onSale) return { ok: false, error: '该单曲已经在售' };
  // r100.1/r100.2：1999–2004 电台时代实体单曲崩塌后默认 airplay-only；若玩家择机上架（radio_first）或旧存档没有可用格式，按当年最高需求的小众格式补齐（CD 单曲 / 2004 数字单曲）
  if (availableFormats('single', s.date.year).length === 0) {
    return { ok: false, error: `${s.date.year} 年没有可发售的商业单曲格式：本作只能以电台/流媒体（airplay-only）形式发行，无法择机上架` };
  }
  if (!rel.formats.some((f) => formatAvailable(f, s.date.year))) {
    const niche = nicheFormats('single', s.date.year);
    if (niche.length) rel.formats = niche;
  }
  const artist = findArtistById(s, rel.artistId);
  const wasSuspended = !!rel.suspended;
  const firstDrop = rel.commercialDropAbsWeek == null;
  rel.onSale = true;
  rel.suspended = false;
  rel.limited = mode === 'limited';
  if (firstDrop) {
    rel.commercialDropAbsWeek = s.date.absWeek;
    if (rel.salesPlan === 'radio_first') {
      const boost = 1 + 0.3 * clamp(rel.radioMomentum, 0, 1.2);
      rel.dropBoostWeeks = 2;
      rel.dropBoostMult = boost;
      rel.heat = clamp(rel.heat + 6 + 8 * clamp(rel.radioMomentum, 0, 1.2), 0, 100);
      const msg = `《${rel.title}》商业单曲正式上架（${mode === 'limited' ? '限量控货' : '全面发售'}）！前期电台热度转化为购买力：未来 2 周销量 ×${boost.toFixed(2)}，热度跳升。`;
      if (!opts.silent) news(s, `🛒 《${rel.title}》${mode === 'limited' ? '限量' : ''}上架开卖（电台预热厚积薄发）`, 'good', msg, 'player', '💽');
      return { ok: true, message: msg, outcome: msg, tone: 'good' };
    }
  }
  if (wasSuspended || rel.reissueGlow === false) {
    rel.reissueGlow = true;
    rel.heat = clamp(rel.heat + 4, 0, 100);
  }
  const msg = wasSuspended || !firstDrop
    ? `《${rel.title}》重新上架商业发售（${mode === 'limited' ? '限量控货' : '全面发售'}）：本周销量 +18%，热度回升。`
    : `《${rel.title}》商业单曲已上架（${mode === 'limited' ? '限量控货' : '全面发售'}）。`;
  if (!opts.silent) news(s, `🛒 《${rel.title}》重新上架开卖`, 'good', msg, 'player', '💽');
  void artist;
  return { ok: true, message: msg, outcome: msg, tone: 'good' };
}

/** 暂停商业发售（下载/实体下架，电台与流媒体照常跑）：让路给同艺人的其他单曲冲冠 */
export function suspendSingleSale(s: GameState, releaseId: string): SpecialResult {
  const rel = findReleaseById(s, releaseId);
  if (!rel || rel.kind !== 'single') return { ok: false, error: '只有单曲可以暂停商业发售' };
  if (rel.salesPlan === 'withheld') return { ok: false, error: '该单曲本来就不发售商业单曲' };
  if (!rel.onSale) return { ok: false, error: '该单曲当前并未在售' };
  rel.onSale = false;
  rel.suspended = true;
  const msg = `《${rel.title}》已暂停商业发售：下载/实体下架，但电台与流媒体照常运行、仍在榜。同艺人其他在售单曲的销量分流随之解除。`;
  news(s, `⏸️ 《${rel.title}》暂停商业发售`, 'info', msg, 'player', '⏸️');
  return { ok: true, message: msg, outcome: msg, tone: 'info' };
}

export function setSingleLimitedMode(s: GameState, releaseId: string, limited: boolean): SpecialResult {
  const rel = findReleaseById(s, releaseId);
  if (!rel || rel.kind !== 'single') return { ok: false, error: '只有单曲可以调整控货策略' };
  if (rel.salesPlan === 'withheld' || !rel.onSale) return { ok: false, error: '当前不在售' };
  rel.limited = limited;
  const msg = limited ? `《${rel.title}》已改为限量控货：单曲销量 ×0.25，粉丝被赶去买专辑（专辑引流更快）。` : `《${rel.title}》已改为全面发售：单曲销量恢复正常。`;
  news(s, `⚙️ 《${rel.title}》${limited ? '转为限量控货' : '追加全面发售'}`, 'info', msg, 'player', '⚙️');
  return { ok: true, message: msg, outcome: msg, tone: 'info' };
}

/** 唱片俱乐部铺货：单周铺货量与周期（1956–2008 专辑，8 周、每周按 0.88 衰减） */
export const CLUB_CAMPAIGN_WEEKS = 8;
export const CLUB_DECAY = 0.88;
export function clubCampaignEstimate(baseUnits: number, totalWeeks = CLUB_CAMPAIGN_WEEKS): { firstWeek: number; total: number } {
  let total = 0;
  for (let i = 0; i < totalWeeks; i++) total += Math.round(baseUnits * Math.pow(CLUB_DECAY, i));
  return { firstWeek: baseUnits, total };
}

/** 订阅唱片俱乐部铺货（1956–2008，专辑）：薄利走量、计入销量与认证 */
export function startClubCampaign(s: GameState, releaseId: string): SpecialResult {
  const rel = findReleaseById(s, releaseId);
  if (!rel || rel.kind !== 'album') return { ok: false, error: '只有专辑可以进入唱片俱乐部' };
  if (rel.category === 'dvd') return { ok: false, error: '影像作品不走唱片俱乐部渠道' };
  const year = s.date.year;
  if (year < 1956 || year > 2008) return { ok: false, error: '唱片俱乐部渠道适用于 1956–2008 年（Columbia House / BMG 邮购会员时代）' };
  if (rel.soldCatalog) return { ok: false, error: '曲库已出售，无法再签约唱片俱乐部' };
  if (!rel.launched) return { ok: false, error: '作品正式发行后才能签约唱片俱乐部铺货' };
  if (rel.clubCampaign) return { ok: false, error: '该专辑正在俱乐部铺货中' };
  if (rel.clubDone) return { ok: false, error: '每张专辑只能签约一次唱片俱乐部' };
  const artist = findArtistById(s, rel.artistId);
  if (!artist) return { ok: false, error: '找不到艺人' };
  const refs = refsFor(year);
  // 确定性随机（避免 Math.random 破坏存档可复现性）
  const rng = makeLocalRng((s.rngState ^ (s.date.absWeek * 2654435761) ^ (s.seq * 40503)) >>> 0);
  s.seq += 1;
  const project = findProjectById(s, rel.projectId);
  const avgQ = project && project.tracks.length ? project.tracks.reduce((t, x) => t + x.quality, 0) / project.tracks.length : (rel.compilation?.avgQuality ?? 64);
  const qualityF = clamp(0.82 + (avgQ - 55) / 160, 0.65, 1.28);
  const heatF = 0.86 + clamp(rel.heat / 100, 0, 1) * 0.28;
  const baseUnits = Math.max(50, Math.round(refs.album * (0.04 + 0.14 * clamp(artist.fame / 100, 0, 1)) * qualityF * heatF * rng.range(0.88, 1.12)));
  rel.clubCampaign = { weeksLeft: CLUB_CAMPAIGN_WEEKS, totalWeeks: CLUB_CAMPAIGN_WEEKS, baseUnits };
  rel.clubDone = true;
  const est = clubCampaignEstimate(baseUnits);
  const msg = `《${rel.title}》进入唱片俱乐部会员目录（Columbia House / BMG 式邮购）：连续 ${CLUB_CAMPAIGN_WEEKS} 周铺货，首周约 ${est.firstWeek.toLocaleString()} 张、逐周按 ${Math.round(CLUB_DECAY * 100)}% 衰减，累计约 ${est.total.toLocaleString()} 张。按 Billboard 口径：俱乐部邮购销量不计入 Billboard 200 榜单消费量（SoundScan 不统计邮购/俱乐部销量），但全部计入 RIAA 认证与累计销量；批发价极低、利润很薄。`;
  news(s, `📬 《${rel.title}》签约唱片俱乐部铺货`, 'info', msg, 'player', '📬');
  return { ok: true, message: msg, outcome: msg, tone: 'info' };
}

/** 设置/清除实体内页交叉宣传目标 */
export function setCrossPromo(s: GameState, releaseId: string, targetKind: 'project' | 'release' | null, targetId?: string): SpecialResult {
  const rel = findReleaseById(s, releaseId);
  if (!rel || rel.kind !== 'album') return { ok: false, error: '只有实体专辑可以夹带内页广告/预告' };
  if (rel.prices && !rel.formats.some((f) => f !== 'digitalAlbum')) return { ok: false, error: '该专辑没有实体格式，无法夹带内页广告' };
  if (!targetKind || !targetId) {
    rel.crossPromo = undefined;
    return { ok: true, message: '已移除内页交叉宣传。' };
  }
  if (targetKind === 'project') {
    const p = findProjectById(s, targetId);
    if (!p) return { ok: false, error: '找不到目标企划' };
    if (p.id === rel.projectId) return { ok: false, error: '不能宣传同一企划' };
    rel.crossPromo = { targetKind, targetId, note: `夹带《${p.title}》预告卡` };
    return { ok: true, message: `已设置：每张实体专辑内页夹带《${p.title}》的预告卡（每张实体 +印刷费，专辑越畅销，目标企划首发热度越高）。` };
  }
  const tr = findReleaseById(s, targetId);
  if (!tr) return { ok: false, error: '找不到目标发行品' };
  if (tr.id === rel.id) return { ok: false, error: '不能宣传自己' };
  rel.crossPromo = { targetKind, targetId, note: `夹带《${tr.title}》广告页` };
  return { ok: true, message: `已设置：每张实体专辑内页夹带《${tr.title}》广告（每张实体 +印刷费，A 卖得越好，${tr.title} 热度越高）。` };
}

export type { SalesPlan };
