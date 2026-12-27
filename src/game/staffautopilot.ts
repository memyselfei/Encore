/* r1020：员工自动运转 —— 公司里有「宣传与电台总监（promo）」在岗且启用时，由员工自动规划并执行：
 *   ① 公关维护（反黑 / 澄清）：艺人最近有负面新闻或路人缘偏低时自动上线 antiBlack；
 *   ② 粉丝经济：会员俱乐部开通 → 每周会员内容 → D2C 限定掉落 → 新作粉丝应援冲榜 → 粉圈打投战役（只走合规档）。
 * 每项都受「本周粉丝/公关预算上限」约束，不会把公司现金花穿；老板只需要在年度财务大会拍板。
 * 另有 applyStaffStarGrowth：员工星级随司龄增长（年末结算，一年最多升一星，星级越高概率越低）。 */
import type { GameState, Artist, Release, StaffMember } from './types';
import { clamp, stateRng } from './rng';
import { roleEnabled, roleTeamInfo } from './roles';
import { dollarScale } from './eras';
import { antiBlackAction, antiBlackStatus, fanPushAction, fanPushStatus } from './community';
import {
  FAN_TIERS, FAN_CHANNELS, FAN_CONTENT_DEFS, FAN_DROP_DEFS,
  fanClubPreview, launchFanClub, fanContentQuote, publishFanContent, fanDropQuote, runFanDrop,
} from './superfans';
import { FAN_OPS_TACTICS, fanOpsQuote, launchFanOp } from './fanops';
import { news } from './releases';
import { isDelegated } from './delegation';

const ROLE_CN: Record<string, string> = {
  manager: '经纪人', head: '厂牌主理人', booking: '商务经纪总监', live: '巡演与周边总监', promo: '宣传与电台总监',
  production: '制作与企划总监', release: '发行与企划总监', finance: '财务总监（CFO）', ar: 'A&R / 选秀总监', supply: '渠道与供应链总监',
};

function hash01(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return (h % 10000) / 10000;
}

export interface StaffFanReport {
  prActions: number;
  clubsLaunched: number;
  contentsPublished: number;
  dropsRun: number;
  pushes: number;
  fanOps: number;
  spent: number;
}

/** 宣传部门（含公关部）周自动运转：公关维护 + 粉丝经济规划与执行。返回本周执行摘要。 */
export function staffFanEconomyPass(s: GameState): StaffFanReport | null {
  if (!roleEnabled(s, 'promo')) return null;
  const team = roleTeamInfo(s, 'promo');
  const lead = team.lead;
  if (!lead) return null; // 必须有在岗的宣传总监（公关部）才有人干活
  const skill = Math.round(team.effectiveSkill);
  const year = s.date.year;
  const abs = s.date.absWeek;
  const scale = dollarScale(year);
  const salaries = s.staff.reduce((t, x) => t + x.salary, 0);
  const safe = Math.max(0, s.label.cash - salaries * 6 - 3000 * scale);
  // 一周的公关 + 粉丝经济预算上限：技能越高越敢花，但不超过安全现金的 30%
  const cap = Math.min(safe * 0.30, Math.max(1500 * scale, salaries * 3) * (0.6 + 0.12 * skill));
  let left = cap;
  const rep: StaffFanReport = { prActions: 0, clubsLaunched: 0, contentsPublished: 0, dropsRun: 0, pushes: 0, fanOps: 0, spent: 0 };
  const pay = (cost: number): boolean => {
    if (cost <= 0) return true;
    if (cost > left) return false;
    left -= cost; rep.spent += cost;
    return true;
  };

  /* ① 公关维护（反黑 / 澄清）—— 有负面新闻或路人缘偏低时自动上线 */
  for (const a of s.artists) {
    if (!isDelegated(s, a, 'pr')) continue; // r1023：老板亲自管公关的艺人，宣传部门不越权
    const status = antiBlackStatus(s, a.id);
    if (!status.ok) continue;
    const underFire = (a.publicRep ?? 55) < 48 || s.news.some((n) => n.absWeek >= abs - 3 && n.tone === 'bad'
      && (n.category === 'player' || n.category === 'world')
      && ((n.title ?? '').includes(a.name) || (n.text ?? '').includes(a.name)));
    if (!underFire) continue;
    if (!pay(status.cost)) break;
    const r = antiBlackAction(s, a.id);
    if (r.ok) rep.prActions += 1; else { left += status.cost; rep.spent -= status.cost; }
  }

  /* ② 粉丝经济：按「俱乐部 → 每周内容 → 掉落 → 应援冲榜 → 打投战役」的顺序给每个艺人规划 */
  const rng = stateRng(s);
  const artists = s.artists.filter((a) => !a.rehab && isDelegated(s, a, 'fan')); // r1023：逐艺人粉丝经济分工
  for (const a of artists) {
    const mem = a.superfan?.membership;

    // 2.1 没开会员俱乐部 → 挑每周净收入最高、开得起的一套方案自动开通
    if (!mem?.active) {
      let best: { tierId: string; channelId: string; weeklyNet: number; setupFee: number } | null = null;
      for (const ch of FAN_CHANNELS) {
        if (year < ch.fromYear) continue;
        for (const tier of FAN_TIERS) {
          const pv = fanClubPreview(s, a, tier.id, ch.id);
          if (!pv.ok || !pv.tier || !pv.channel) continue;
          if (pv.weeklyNet <= 0) continue;
          // 小艺人先开便宜档，大艺人开主力档；技能高优先高净值方案
          const score = pv.weeklyNet * (1 + skill * 0.05);
          if (!best || score > best.weeklyNet) best = { tierId: pv.tier.id, channelId: pv.channel.id, weeklyNet: pv.weeklyNet, setupFee: pv.setupFee };
        }
      }
      if (best && best.setupFee <= left && pay(best.setupFee)) {
        const r = launchFanClub(s, a.id, best.tierId, best.channelId);
        if (r.ok) rep.clubsLaunched += 1;
        else { left += best.setupFee; rep.spent -= best.setupFee; }
      }
      continue; // 本周刚开俱乐部，内容下本周再说
    }

    // 2.2 会员内容：每周最多 1 条；按「engagement 收益/成本」挑当前可用的一条（engagement 已很高时不再烧钱刷）
    if ((mem.engagement ?? 0) < 92) {
      let pick: { id: string; cost: number; gain: number } | null = null;
      for (const def of FAN_CONTENT_DEFS) {
        const q = fanContentQuote(s, a, def.id);
        if (!q.ok) continue;
        const value = q.engagementGain / Math.max(1, q.cost);
        if (!pick || value > pick.gain / Math.max(1, pick.cost)) pick = { id: def.id, cost: q.cost, gain: q.engagementGain };
        void value;
      }
      if (pick && pay(pick.cost)) {
        const r = publishFanContent(s, a.id, pick.id);
        if (r.ok) rep.contentsPublished += 1; else { left += pick.cost; rep.spent -= pick.cost; }
      }
    }

    // 2.3 D2C 限定掉落：挑期望利润最高的合法组合；只做正期望、且成本不超过预算 40% 的
    {
      let best: { dropId: string; qty: number; profit: number; cost: number } | null = null;
      for (const def of FAN_DROP_DEFS) {
        for (const qty of def.qtyOptions) {
          const q = fanDropQuote(s, a, def.id, qty);
          if (!q.ok) continue;
          if (q.expectedProfit <= 0) continue;
          if (!best || q.expectedProfit > best.profit) best = { dropId: def.id, qty, profit: q.expectedProfit, cost: q.totalCost };
        }
      }
      if (best && best.cost <= left && best.cost <= cap * 0.45 && pay(best.cost)) {
        const r = runFanDrop(s, a.id, best.dropId, best.qty, rng);
        if (r.ok) rep.dropsRun += 1; else { left += best.cost; rep.spent -= best.cost; }
      }
    }

    // 2.4 新作粉丝应援冲榜：旗下最新发行 8 周内、粉圈口碑不差、且作品确实在榜（前 40）时用一次
    {
      const rels = s.releases.filter((r) => r.artistId === a.id && r.launched && !r.soldCatalog && !r.editionType && r.category !== 'dvd'
        && abs - r.releaseAbsWeek <= 8);
      rels.sort((x, y) => y.releaseAbsWeek - x.releaseAbsWeek);
      for (const rel of rels) {
        const st = fanPushStatus(s, rel.id);
        if (!st.ok || st.cost <= 0) continue;
        const pos = rel.kind === 'single' ? (rel.lastSinglePos ?? 999) : (rel.lastAlbumPos ?? 999);
        if (pos > 40) break; // 不在榜就不烧钱
        if ((a.fandomRep ?? 55) < 55) break; // 粉圈口碑差容易被扒，员工不乱来
        if (!pay(st.cost)) break;
        const r = fanPushAction(s, rel.id);
        if (r.ok) rep.pushes += 1; else { left += st.cost; rep.spent -= st.cost; }
        break;
      }
    }

    // 2.5 粉圈打投战役：只走合规（safe）档；有当打作品就用作品类战术，否则用口碑战术
    {
      const candRel: Release | undefined = s.releases.filter((r) => r.artistId === a.id && r.launched && !r.soldCatalog && !r.editionType && r.category !== 'dvd'
        && abs - r.releaseAbsWeek <= 20).sort((x, y) => y.releaseAbsWeek - x.releaseAbsWeek)[0];
      // 优先试作品类战术，再试不需要作品的控评战术
      const order = ['stream_party', 'short_video', 'variants', 'opinion_ops'];
      for (const tid of order) {
        const def = FAN_OPS_TACTICS.find((t) => t.id === tid);
        if (!def || year < def.fromYear) continue;
        if (def.needsRelease && !candRel) continue;
        const q = fanOpsQuote(s, a, def.id, 'safe', def.needsRelease ? candRel?.id : undefined);
        if (!q.ok || q.cost <= 0) continue;
        if (q.cost > left) continue;
        // 低技能员工只在疲劳度很低时打战役，避免把粉圈榨干
        const org = q.org;
        if (org && (org.fatigue >= (skill >= 4 ? 55 : 35))) continue;
        if (!pay(q.cost)) continue;
        const r = launchFanOp(s, a.id, def.id, 'safe', def.needsRelease ? candRel?.id : undefined);
        if (r.ok) { rep.fanOps += 1; break; } else { left += q.cost; rep.spent -= q.cost; }
      }
    }
  }

  // 有执行时发一条「员工周报」汇总（不刷屏：只发一条，并标注是宣传部门自动完成）
  const totalActs = rep.prActions + rep.clubsLaunched + rep.contentsPublished + rep.dropsRun + rep.pushes + rep.fanOps;
  if (totalActs > 0) {
    const parts: string[] = [];
    if (rep.prActions) parts.push(`公关维护 ${rep.prActions} 位艺人`);
    if (rep.clubsLaunched) parts.push(`开通会员俱乐部 ${rep.clubsLaunched} 个`);
    if (rep.contentsPublished) parts.push(`发布会员内容 ${rep.contentsPublished} 条`);
    if (rep.dropsRun) parts.push(`D2C 限定掉落 ${rep.dropsRun} 场`);
    if (rep.pushes) parts.push(`粉丝应援冲榜 ${rep.pushes} 次`);
    if (rep.fanOps) parts.push(`合规打投战役 ${rep.fanOps} 场`);
    news(s, `🗂️ ${lead.name}（${ROLE_CN[lead.role] ?? lead.role} ${lead.skill}★）自动完成本周公关与粉丝运营`, 'staff',
      `宣传部门本周自动规划并执行：${parts.join('、')}；合计支出 $${Math.round(rep.spent).toLocaleString()}（未超本周预算上限 $${Math.round(cap).toLocaleString()}）。老板无需逐项点击，年末在「财务大会」拍板即可。`, 'staff', '🗂️');
  }
  return rep;
}

/* ------------------------------- 员工星级随司龄增长 ------------------------------- */

/** 年末结算：司龄满 1 年的员工有概率升 1 星（技能越低越容易升、司龄越长概率越高；5 星封顶） */
export function applyStaffStarGrowth(s: GameState, finishedYear: number): StaffMember[] {
  const ups: StaffMember[] = [];
  const abs = s.date.absWeek; // 已切到新一年第 1 周
  for (const st of s.staff) {
    if (!st.enabled) continue;
    if (st.skill >= 5) continue;
    const tenure = Math.floor(Math.max(0, abs - (st.hiredAbsWeek ?? abs)) / 52);
    if (tenure < 1) continue;
    if ((st.lastStarUpYear ?? 0) >= finishedYear) continue;
    const chance = clamp(0.08 + 0.05 * tenure + (st.skill <= 2 ? 0.08 : st.skill === 3 ? 0.03 : 0), 0, 0.55);
    if (hash01(`${st.id}|${finishedYear}|${st.skill}`) >= chance) continue;
    const old = st.skill;
    st.skill = Math.min(5, st.skill + 1);
    st.lastStarUpYear = finishedYear;
    ups.push(st);
    news(s, `⭐ 员工成长：${st.name}（${ROLE_CN[st.role] ?? st.role}）${old}★ → ${st.skill}★`, 'good',
      `${st.name} 入职已满 ${tenure} 年，在实战中积累经验、星级提升：能力更强、岗位加成更高（星级随司龄增长，一年最多升一星）。`, 'staff', '⭐');
  }
  return ups;
}