/* 作弊模式：一键加钱、拉满艺人属性/厂牌声望/卖气/地区欢迎度、完成企划、全作品热度、补满员工与库存、塞满天才新人等。
 * 入口：侧栏底部「🧪 作弊模式」按钮（打开作弊面板，点一下立即生效）。 */
import type { GameState, RoleId, StaffCandidate } from './types';
import { clamp, stateRng } from './rng';
import { news } from './releases';
import { generateScoutPoolBoost } from './cheats_scout';
import { generateStaffCandidates, staffToMember } from './staff';
import { officeDef } from './staff';

export interface CheatDef { id: string; name: string; icon: string; desc: string; group: 'money' | 'artist' | 'label' | 'misc'; }
export const CHEATS: CheatDef[] = [
  { id: 'cash1m', name: '现金 +$100 万', icon: '💰', desc: '公司现金立即增加 $1,000,000。', group: 'money' },
  { id: 'cash10m', name: '现金 +$1000 万', icon: '💎', desc: '公司现金立即增加 $10,000,000。', group: 'money' },
  { id: 'cash100m', name: '现金 +$1 亿', icon: '🏦', desc: '公司现金立即增加 $100,000,000。', group: 'money' },
  { id: 'debt_clear', name: '清零负债', icon: '🧾', desc: '现金为负时补到 $500,000。', group: 'money' },
  { id: 'max_artists', name: '旗下艺人全属性拉满', icon: '🌟', desc: '五维属性全部 99、粉丝 5,000 万 / 死忠 800 万、知名度与双口碑 100、体力 100、压力与疲劳归零、快乐与忠诚 100。', group: 'artist' },
  { id: 'max_fame', name: '厂牌声望 / 欢迎度 / 卖气拉满', icon: '🏆', desc: '厂牌声望 100；旗下艺人各市场欢迎度与日本卖气全部 100。', group: 'label' },
  { id: 'finish_projects', name: '立即完成录制中企划', icon: '🎛️', desc: '所有录制中的企划进度直接拉满（下次推进周自动完成结算）。', group: 'label' },
  { id: 'boost_releases', name: '全部作品热度拉满', icon: '🔥', desc: '所有已发行作品热度设为 100。', group: 'label' },
  { id: 'staff_full', name: '补齐 5 星员工团队', icon: '🧑‍💼', desc: '为当前空缺的每个岗位各补 1 名 5 星员工（工资照常发放）。', group: 'label' },
  { id: 'stock_full', name: '全部实体库存补满', icon: '📦', desc: '所有有实体库存台账的作品库存补到首批量 2 倍，在途与欠货清零。', group: 'label' },
  { id: 'super_scout', name: '星探池塞满天才新人', icon: '🔍', desc: '清空现有名单并补满 8 位高潜力新人（属性高、成长高、自带粉丝）。', group: 'misc' },
  { id: 'clear_photo', name: '（娱乐）什么都不做', icon: '😴', desc: '只是来看看作弊面板。', group: 'misc' },
];

export function applyCheat(d: GameState, id: string): { ok: boolean; message?: string; error?: string } {
  const rng = stateRng(d);
  switch (id) {
    case 'cash1m': d.label.cash += 1_000_000; break;
    case 'cash10m': d.label.cash += 10_000_000; break;
    case 'cash100m': d.label.cash += 100_000_000; break;
    case 'debt_clear': if (d.label.cash < 0) d.label.cash = 500_000; break;
    case 'max_artists': {
      for (const a of d.artists) {
        a.stats = { vocal: 99, writing: 99, stage: 99, charm: 99 };
        if (a.kind === 'band') for (const m of a.members) m.stats = { vocal: 99, writing: 99, instrument: 99, stage: 99, charm: 99 };
        a.fame = 100; a.publicRep = 100; a.fandomRep = 100; a.buzz = 100; a.energy = 100; a.stress = 0; a.fatigue = 0; a.happiness = 100; a.loyalty = 100;
        a.fans = Math.max(a.fans, 50_000_000); a.diehardFans = Math.max(a.diehardFans, 8_000_000);
        a.manufactured = 0; a.mediaPenaltyWeeks = 0; a.radioBanWeeks = 0;
      }
      break;
    }
    case 'max_fame': {
      d.label.fame = 100;
      for (const a of d.artists) {
        a.japanBaiqi = 100;
        a.regionPop = { ...(a.regionPop ?? {}), uk: 100, europe: 100, japan: 100, korea: 100, latam: 100, anz: 100, us: 100 };
      }
      break;
    }
    case 'finish_projects': {
      for (const p of d.projects) {
        if (p.status === 'recording') { p.progress = 100; p.weeksLeft = 0; }
      }
      break;
    }
    case 'boost_releases': {
      for (const r of d.releases) if (r.launched) { r.heat = 100; }
      break;
    }
    case 'staff_full': {
      const allRoles: RoleId[] = ['manager', 'head', 'booking', 'live', 'promo', 'production', 'release', 'finance', 'ar', 'supply'];
      const missing = allRoles.filter((r) => !d.staff.some((x) => x.role === r && x.enabled));
      for (const role of missing) {
        const cands = generateStaffCandidates(d, rng, 1, [role]);
        const c = cands[0];
        if (!c) continue;
        c.skill = 5; c.salary = Math.round(c.salary * 1.0);
        d.staff.push(staffToMember(c, d.date.absWeek));
      }
      void officeDef;
      break;
    }
    case 'stock_full': {
      for (const rel of d.releases) {
        const pr = rel.pressing;
        if (!pr) continue;
        pr.stock = Math.max(pr.stock, pr.initialStock * 2);
        pr.pendingQty = 0; pr.backorderWeeks = 0; pr.backorder = 0; pr.clearance = false; pr.clearanceWeeksLeft = 0;
      }
      break;
    }
    case 'super_scout': {
      d.scoutPool = generateScoutPoolBoost(d, rng, 8);
      break;
    }
    case 'clear_photo': break;
    default: return { ok: false, error: '未知的作弊项' };
  }
  const def = CHEATS.find((c) => c.id === id);
  if (id !== 'clear_photo') news(d, `🧪 作弊：${def?.name ?? id}`, 'info', def?.desc ?? '', 'player', '🧪');
  return { ok: true, message: `作弊生效：${def?.name ?? id}` };
}

export type { StaffCandidate };
