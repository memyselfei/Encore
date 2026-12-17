/* 制作人 / 词曲署名与分账：
 * - 来源可选：外援制作人 / 公司内部艺人（劳务 + 快乐/忠诚/履历联动） / 艺人自写（self）
 * - 分钱：预付 + 制作人版税点数（占唱片收入 %）；词曲 = 买断（一次性）或 10% 词曲池版权分成（持续）
 * - 内部艺人做制作人：免掉大部分预付外包费（返还 50%），享受更低的版税点数，并提升快乐/忠诚/制作履历
 */
import type { Artist, CreditDeal, GameState, Project } from './types';
import { clamp } from './rng';
import { dollarScale } from './eras';
import { producerFee } from './projects';
import { news } from './releases';

export const PRODUCER_SOURCES: { id: CreditDeal['producerSource']; name: string; icon: string; desc: string }[] = [
  { id: 'external', name: '外援制作人', icon: '🎹', desc: '行业制作人：预付制作费照付，可谈版税点数（通常 2–5 点），能力稳定。' },
  { id: 'internal_artist', name: '公司艺人操刀', icon: '🎤', desc: '让公司内部艺人担任制作人：返还 50% 预付制作费、版税点数更低（默认 2 点），该艺人获得劳务报酬与快乐/忠诚/履历提升，同时消耗体力。' },
  { id: 'self', name: '艺人自写自制', icon: '✍️', desc: '歌手/乐队自己写歌制作：返还 70% 预付制作费、无制作人版税点数；忠实度与成就感受提升，但品质更吃艺人自身状态。' },
];

export const WRITER_SOURCES: { id: CreditDeal['writerSource']; name: string; icon: string; desc: string }[] = [
  { id: 'pool_share', name: '10% 词曲池版权分成', icon: '📜', desc: '不付买断费：词曲作者持续从每笔唱片/流媒体收入中分走词曲版权池（PUB_RATE=10%）的约定份额；若词曲作者是公司内部艺人，钱留在公司体系内但归艺人。' },
  { id: 'buyout', name: '词曲买断', icon: '💼', desc: '一次性买断词曲版权：当下付一笔买断费，此后全部词曲版权池归公司，长期更省。' },
];

export function buyoutFeeFor(s: GameState, type: Project['type']): number {
  const scale = dollarScale(s.date.year);
  return Math.round((type === 'single' ? 7000 : type === 'ep' ? 11000 : 16000) * scale);
}

export function defaultCreditDeal(s: GameState, project: Project): CreditDeal {
  const producer = s.producers.find((p) => p.id === project.producerId);
  const artist = s.artists.find((a) => a.id === project.artistId) ?? s.alumni.find((a) => a.id === project.artistId);
  return {
    producerId: project.producerId, producerName: producer?.name ?? '外援制作人', producerSource: 'external', producerPoints: 0,
    writerSource: project.ghostWriter ? 'buyout' : 'pool_share', writerName: project.ghostWriter ? '外援词曲（已买断）' : (artist?.name ?? '艺人本人'),
    writerShare: project.ghostWriter ? 0 : 1, buyoutFee: project.ghostWriter ? Math.round(buyoutFeeFor(s, project.type) * 0.6) : 0,
  };
}

export function ensureProjectCredit(s: GameState, project: Project): CreditDeal {
  if (!project.credit) project.credit = defaultCreditDeal(s, project);
  return project.credit;
}

/** 查询项目当前的署名/分账状态（供 UI 展示） */
export function creditSummary(s: GameState, project: Project | undefined): string {
  if (!project) return '';
  const c = project.credit;
  if (!c) return '尚未设置分账署名（默认外援制作人预付制；词曲按买断/自有处理）';
  const src = PRODUCER_SOURCES.find((x) => x.id === c.producerSource)?.name ?? c.producerSource;
  const wr = c.writerSource === 'buyout' ? `买断（$${c.buyoutFee.toLocaleString()}）` : `10% 词曲池分成 ×${Math.round((c.writerShare ?? 1) * 100)}%`;
  return `制作人：${c.producerName}（${src}${c.producerPoints > 0 ? ` · 版税 ${c.producerPoints} 点` : ' · 无版税'}）· 词曲：${c.writerName}（${wr}）`;
}

export interface CreditPatch { producerSource?: CreditDeal['producerSource']; producerPoints?: number; internalArtistId?: string; writerSource?: CreditDeal['writerSource']; writerShare?: number; writerName?: string }

export function setProjectCredit(d: GameState, projectId: string, patch: CreditPatch): { ok: boolean; error?: string; message?: string } {
  const project = d.projects.find((p) => p.id === projectId);
  if (!project) return { ok: false, error: '找不到企划' };
  if (project.status === 'abandoned') return { ok: false, error: '企划已放弃' };
  if (project.releaseId) {
    const rel = d.releases.find((r) => r.id === project.releaseId);
    if (rel?.launched) return { ok: false, error: '作品已正式发行，分账署名不能再改' };
  }
  const cur = ensureProjectCredit(d, project);
  const scale = dollarScale(d.date.year);
  const producer = d.producers.find((p) => p.id === project.producerId);
  const artist = d.artists.find((a) => a.id === project.artistId) ?? d.alumni.find((a) => a.id === project.artistId);
  const fee = producer ? producerFee(d, producer, project.type) : 0;
  const next: CreditDeal = { ...cur };
  let msg: string[] = [];

  if (patch.producerSource && patch.producerSource !== cur.producerSource) {
    const src = patch.producerSource;
    if (src === 'internal_artist' || src === 'self') {
      let internal: Artist | undefined;
      if (src === 'internal_artist') {
        const id = patch.internalArtistId ?? cur.internalArtistId;
        internal = d.artists.find((a) => a.id === id);
        if (!internal) return { ok: false, error: '请选择一位公司旗下艺人担任制作人' };
        if (internal.id === project.artistId) return { ok: false, error: '想让艺人自己做请选「艺人自写自制」' };
        if (d.projects.some((p) => p.artistId === internal!.id && p.status === 'recording' && p.id !== project.id)) return { ok: false, error: `${internal.name} 自己正在录制企划，分身乏术` };
        if (internal.energy < 25) return { ok: false, error: `${internal.name} 体力不足（${Math.round(internal.energy)}），无法再兼顾制作` };
      } else internal = undefined;
      // 返还预付外包制作费
      const refundRate = src === 'self' ? 0.7 : 0.5;
      const refund = cur.producerSource === 'external' ? Math.round(fee * refundRate) : 0;
      if (refund > 0) { d.label.cash += refund; d.label.totalCosts = Math.max(0, d.label.totalCosts - refund); project.totalCost = Math.max(0, project.totalCost - refund); }
      next.producerSource = src;
      next.producerPoints = clamp(Math.round(patch.producerPoints ?? (src === 'internal_artist' ? 2 : 0)), 0, 8);
      if (src === 'internal_artist' && internal) {
        next.internalArtistId = internal.id; next.internalArtistName = internal.name; next.producerName = internal.name;
        internal.happiness = clamp(internal.happiness + 4, 0, 100);
        internal.loyalty = clamp(internal.loyalty + 3, 0, 100);
        internal.energy = clamp(internal.energy - 6, 0, 100);
        internal.stress = clamp(internal.stress + 2, 0, 100);
        internal.history.producedCount = (internal.history.producedCount ?? 0) + 1;
        const labor = Math.round(1800 * scale);
        d.label.cash -= labor; d.label.totalCosts += labor; project.totalCost += labor; project.weeklyCost = Math.round(project.weeklyCost * 0.93);
        msg.push(`改由公司艺人 ${internal.name} 操刀制作：返还外包预付 $${refund.toLocaleString()}，支付内部劳务 $${labor.toLocaleString()}，版税 ${next.producerPoints} 点；${internal.name} 快乐 +4 / 忠诚 +3 / 体力 -6，制作履历 +1。`);
      } else {
        next.internalArtistId = undefined; next.internalArtistName = undefined; next.producerName = `${artist?.name ?? '艺人'}（自写自制）`;
        next.producerPoints = 0;
        if (artist) { artist.happiness = clamp(artist.happiness + 3, 0, 100); artist.loyalty = clamp(artist.loyalty + 2, 0, 100); artist.stress = clamp(artist.stress + 4, 0, 100); }
        project.weeklyCost = Math.round(project.weeklyCost * 0.9);
        msg.push(`改为艺人自写自制：返还外包预付 $${refund.toLocaleString()}，无制作人版税点数；${artist?.name ?? '艺人'} 快乐 +3 / 忠诚 +2 / 压力 +4，制作周成本 -10%。`);
      }
    } else {
      next.producerSource = 'external';
      next.producerName = producer?.name ?? '外援制作人';
      next.internalArtistId = undefined; next.internalArtistName = undefined;
      next.producerPoints = clamp(Math.round(patch.producerPoints ?? cur.producerPoints ?? 2), 0, 8);
      msg.push(`改回外援制作人 ${next.producerName}：版税 ${next.producerPoints} 点（从每周唱片收入中持续支付）；此前的返还不可追回。`);
    }
  } else if (patch.producerPoints != null) {
    if (next.producerSource === 'self') return { ok: false, error: '自写自制没有制作人版税点数' };
    next.producerPoints = clamp(Math.round(patch.producerPoints), 0, 8);
    msg.push(`制作人版税点数调整为 ${next.producerPoints} 点（占唱片收入 ${next.producerPoints}%）。`);
  }

  if (patch.writerSource && patch.writerSource !== cur.writerSource) {
    if (patch.writerSource === 'buyout') {
      const bf = buyoutFeeFor(d, project.type);
      if (d.label.cash < bf) return { ok: false, error: `现金不足：词曲买断需要 $${bf.toLocaleString()}` };
      d.label.cash -= bf; d.label.totalCosts += bf; project.totalCost += bf;
      next.writerSource = 'buyout'; next.buyoutFee = bf; next.writerShare = 0; next.writerName = '外援词曲（已买断）';
      msg.push(`词曲改为一次性买断（$${bf.toLocaleString()}）：此后 10% 词曲版权池全归公司，不再持续分成。`);
    } else {
      const share = clamp(Math.round((patch.writerShare ?? 1) * 100), 10, 100) / 100;
      next.writerSource = 'pool_share'; next.writerShare = share; next.buyoutFee = 0;
      next.writerName = patch.writerName?.trim() || (artist?.name ?? '艺人本人');
      if (artist && next.internalArtistId !== artist.id && artist.id === project.artistId) { artist.happiness = clamp(artist.happiness + 2, 0, 100); artist.loyalty = clamp(artist.loyalty + 1, 0, 100); }
      msg.push(`词曲改为版权池分成：每笔收入中词曲池（10%）的 ${Math.round(share * 100)}% 归词曲作者 ${next.writerName}（持续支付）。`);
    }
  } else if (patch.writerShare != null && next.writerSource === 'pool_share') {
    next.writerShare = clamp(Math.round(patch.writerShare * 100), 10, 100) / 100;
    msg.push(`词曲池分成比例调整为 ${Math.round(next.writerShare * 100)}%（词曲作者 ${next.writerName}）。`);
  }

  project.credit = next;
  if (msg.length) news(d, `🎼 《${project.title}》分账与署名更新`, 'info', msg.join(' '), 'player', '🎼');
  return { ok: true, message: msg.length ? msg.join(' ') : '署名/分账没有变化。' };
}
