/* 并购部：收购对手厂牌 / 独立厂牌 / 曲库版权公司 / 电台公司；整包继承曲库版权收入、自有电台、友好电台、艺人合约并移除对手 */
import type { GameState, OwnedRadioGroup } from './types';
import { clamp, type Rng } from './rng';
import { dollarScale } from './eras';
import { news } from './releases';
import { generateStaffCandidates, staffToMember } from './staff';
import { stateRng } from './rng';
import { findArtistById } from './releases';
import { rivalLabelTier, RIVAL_COMPANY_TIER_LABEL } from './rivals';

export interface AcquisitionTarget {
  id: string;
  name: string;
  kind: 'label' | 'indie' | 'catalog' | 'radio';
  kindLabel: string;
  icon: string;
  desc: string;
  price: number;
  debt: number;
  catalogIncome: number; // 收购后每周新增曲库/版权净收入
  friendlyStations: number; // 继承的友好电台数量
  radio?: OwnedRadioGroup;
  artists: string[];
  staff: string[];
  rivalLabelId?: string;
  format?: string; formatDesc?: string; likes?: string[]; dislikes?: string[]; // 电台类目标附带的分类与曲风偏好
}

const r2 = (v: number) => Math.round(v / 100) * 100;
function acqHash01(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
/** 尽职调查：付费调查目标隐藏负债与诉讼，并据此压价 5% */
export function dueDiligence(d: GameState, targetId: string): { ok: boolean; error?: string; message?: string } {
  if ((d.acquisitions ?? []).some((a) => a.targetId === targetId)) return { ok: false, error: '该目标已被你收购' };
  const t = acquisitionTargets(d).find((x) => x.id === targetId);
  if (!t) return { ok: false, error: '找不到该收购目标' };
  if (d.ddResults?.[targetId]) return { ok: false, error: '已经完成过该目标的尽职调查' };
  const cost = Math.round(6000 * dollarScale(d.date.year));
  if (d.label.cash < cost) return { ok: false, error: `现金不足：尽职调查需要 $${cost.toLocaleString()}` };
  d.label.cash -= cost; d.label.totalCosts += cost;
  const hidden = acqHash01(`${targetId}:${d.seed}`) < 0.42 ? r2(t.price * 0.14) : 0;
  (d.ddResults ??= {})[targetId] = { hiddenDebt: hidden, absWeek: d.date.absWeek };
  news(d, `🔎 完成对「${t.name}」的尽职调查`, hidden > 0 ? 'info' : 'good', hidden > 0 ? `发现隐藏负债 / 未决诉讼约 $${hidden.toLocaleString()}：收购时须一并承接，但可据此把交易价格压低 5%。` : '未发现隐藏负债与诉讼：财务干净，可据此把交易价格压低 5%。', 'player', '🔎');
  return { ok: true, message: hidden > 0 ? `尽调完成：发现隐藏负债约 $${hidden.toLocaleString()}（收购时须承接，交易价 -5%）。` : '尽调完成：未发现隐藏负债，交易价可压低 5%。' };
}

/** 并购整合期与隐藏债务后的实际每周曲库净收入（整合期 12 周内 50%→100% 爬坡，并扣整合顾问费） */
export function effectiveAcquiredIncome(s: GameState): number {
  let total = 0;
  for (const a of s.acquisitions ?? []) {
    const until = a.integrateUntilAbsWeek;
    let ramp = 1;
    if (until && s.date.absWeek < until) {
      const total_ = 12;
      const elapsed = clamp(total_ - (until - s.date.absWeek), 0, total_);
      ramp = 0.5 + 0.5 * (elapsed / total_);
    }
    total += a.catalogIncome * ramp;
    if (until && s.date.absWeek < until) total -= a.cost * 0.008; // 整合顾问费
  }
  return Math.max(0, Math.round(total));
}

/** 每周并购整合事件 */
export function processAcquisitions(s: GameState, rng: Rng): void {
  for (const a of s.acquisitions ?? []) {
    const until = a.integrateUntilAbsWeek;
    if (until && s.date.absWeek === until - 6 && rng.chance(0.5)) {
      news(s, `🧩 「${a.name}」整合期出现文化冲突`, 'info', `并购后的团队磨合不顺，部分原班人马离职、流程重复导致效率下滑——整合期（12 周）内曲库收入只能按 50%→100% 爬坡兑现。`, 'player', '🧩');
    } else if (until && s.date.absWeek === until) {
      news(s, `✅ 「${a.name}」并购整合完成，协同效应全面释放`, 'good', `12 周整合期结束：曲库版权净收入按 100% 兑现（每周约 $${a.catalogIncome.toLocaleString()}），团队与渠道并入 ${s.label.name}。`, 'player', '✅');
    }
  }
}

/** 资产处置：出售已收购的资产，按原交易额的 65% 回笼现金，并移除其曲库收入/电台/友好电台 */
export function divestAcquisition(d: GameState, acqId: string): { ok: boolean; error?: string; message?: string } {
  const list = d.acquisitions ?? [];
  const a = list.find((x) => x.id === acqId);
  if (!a) return { ok: false, error: '找不到该收购记录' };
  const price = r2(a.cost * 0.65);
  d.label.cash += price; d.label.totalRevenue += price;
  d.acquiredCatalogIncome = Math.max(0, (d.acquiredCatalogIncome ?? 0) - a.catalogIncome);
  d.friendlyStations = Math.max(0, (d.friendlyStations ?? 0) - a.friendlyStations);
  if (a.radioName) {
    const idx = d.radioMarket.owned.findIndex((o) => o.name === a.radioName);
    if (idx >= 0) d.radioMarket.owned.splice(idx, 1);
  }
  d.acquisitions = list.filter((x) => x.id !== acqId);
  news(d, `💰 资产处置：出售「${a.name}」`, 'money', `以 65% 折价回笼现金 $${price.toLocaleString()}，移除其每周曲库净收入 $${a.catalogIncome.toLocaleString()}${a.friendlyStations ? ` 与友好电台 ${a.friendlyStations} 家` : ''}${a.radioName ? `，自有电台「${a.radioName}」一并剥离` : ''}。`, 'player', '💰');
  return { ok: true, message: `已出售「${a.name}」，回笼 $${price.toLocaleString()}。` };
}

export function acquisitionTargets(s: GameState): AcquisitionTarget[] {
  const year = s.date.year;
  const scale = dollarScale(year);
  const owned = new Set((s.acquisitions ?? []).map((a) => a.targetId));
  const out: AcquisitionTarget[] = [];
  // 1) 对手厂牌（整包收购）
  for (const lb of s.rivals.labels) {
    if (lb.short === 'PLAYER' || lb.name === 'PLAYER') continue;
    const id = `label:${lb.id}`;
    if (owned.has(id)) continue;
    const arts = s.rivals.artists.filter((a) => a.labelId === lb.id).map((a) => a.name).slice(0, 5);
    const lbTier = rivalLabelTier(lb);
    out.push({
      id, name: lb.name, kind: 'label', kindLabel: `对手厂牌 · ${RIVAL_COMPANY_TIER_LABEL[lbTier]} · 整包收购`, icon: lbTier === 3 ? '👑' : '🏢',
      desc: `【${RIVAL_COMPANY_TIER_LABEL[lbTier]}${lb.region ? ` · ${lb.region}` : ''}】${lb.bio} 收购后继承其全部艺人合约、曲库母带权与词曲版权、发行与赞助合约，并将其在榜作品与厂牌从对手名单中移除。`,
      price: r2((90000 + lb.prestige * 11000 + lb.albumsWon * 16000) * scale),
      debt: r2((lb.prestige > 70 ? 30000 : 0) * scale),
      catalogIncome: r2((260 + lb.prestige * 14 + lb.albumsWon * 20) * scale),
      friendlyStations: Math.round(clamp(lb.prestige / 22, 0, 4)),
      artists: arts, staff: ['核心制作团队', '宣传与电台关系主管', '商务经纪'], rivalLabelId: lb.id,
    });
  }
  // 2) 固定待售资产（独立厂牌 / 曲库版权公司 / 电台集团）
  const extras: AcquisitionTarget[] = [
    {
      id: 'indie:velvet', name: 'Velvet Room Records', kind: 'indie', kindLabel: '独立厂牌', icon: '🎙️',
      desc: '以独立流行与另类摇滚见长的老牌独立厂牌：艺人合约、友好电台关系与曲库版权一并打包出售。',
      price: r2(180000 * scale), debt: 0, catalogIncome: r2(520 * scale), friendlyStations: 2,
      artists: ['Vera Lux', 'The Night Owls', 'Jude Marlow'], staff: ['A&R 星探', '独立发行团队'],
    },
    {
      id: 'catalog:golden', name: 'Golden Vault Music', kind: 'catalog', kindLabel: '曲库与版权公司', icon: '💼',
      desc: '只卖版权不卖人：手握 60–90 年代灵魂乐、放克与乡村经典曲库的母带权与词曲版权，每周稳定版税现金流。',
      price: r2(620000 * scale), debt: 0, catalogIncome: r2(2100 * scale), friendlyStations: 0, artists: [], staff: ['版权管理团队'],
    },
    {
      id: 'radio:metro', name: 'Metro Radio Group', kind: 'radio', kindLabel: '电台与媒体公司', icon: '📡',
      desc: '拥有跨区域FM/Top40/Urban频道与数字电台的媒体公司：收购后成为你的自有电台，旗下在宣作品电台听众获得保底加成，并每周贡献广告净收入。',
      price: r2(980000 * scale), debt: r2(40000 * scale), catalogIncome: 0, friendlyStations: 3,
      radio: { id: 'acq_metro', name: 'Metro Radio Group', tier: 1, tierName: '区域电台集团', price: r2(980000 * scale), acquiredAbsWeek: s.date.absWeek, weeklyAdIncome: r2(4200 * scale), format: 'Urban + Top 40 都会传媒集团', formatDesc: '跨区域 FM/Top 40 与 Urban 频道及数字电台，偏爱都会流行、R&B 与嘻哈。', likes: ['pop', 'rnb', 'hiphop', 'trap', 'kpop'], dislikes: ['country', 'metal', 'bluegrass'] },
      artists: [], staff: ['电台节目主管', '广告销售团队'],
    },
    {
      id: 'radio:coast', name: 'Coastline Broadcasting', kind: 'radio', kindLabel: '友好电台网络', icon: '📻', format: 'Rock + AAA 摇滚电台网络', likes: ['rock', 'altrock', 'indie', 'americana', 'blues'], dislikes: ['kpop', 'edm', 'trap'], formatDesc: '以经典摇滚、另类与成人专辑另类为主的西海岸友好电台网络。',
      desc: '由 4 家友好电台组成的广播网络：继承后它们转为你的友好电台，投放成本更低、加播与首周强推更易获批（友好电台 +4）。',
      price: r2(260000 * scale), debt: 0, catalogIncome: 0, friendlyStations: 4, artists: [], staff: ['电台关系总监'],
    },
  ];
  for (const e of extras) if (!owned.has(e.id)) out.push(e);
  return out;
}

export function acquireTarget(d: GameState, targetId: string): { ok: boolean; error?: string; message?: string } {
  if ((d.acquisitions ?? []).some((a) => a.targetId === targetId)) return { ok: false, error: '该目标已被你收购' };
  const t = acquisitionTargets(d).find((x) => x.id === targetId);
  if (!t) return { ok: false, error: '找不到该收购目标（可能已下市）' };
  // 反垄断审查：自有电台 > 5 家或友好电台 > 8 家时，监管可能否决（电台/媒体类收购）
  if (t.kind === 'radio') {
    const ownedAfter = d.radioMarket.owned.length + (t.radio ? 1 : 0);
    const friendlyAfter = (d.friendlyStations ?? 0) + t.friendlyStations;
    if (ownedAfter > 5 || friendlyAfter > 8) return { ok: false, error: `反垄断审查未通过：收购后自有电台 ${ownedAfter} 家 / 友好电台 ${friendlyAfter} 家，超过监管上限（5 / 8）。可先处置（出售）部分资产再收购。` };
  }
  // 尽调与隐藏负债：做过尽调 → 压价 5% 并明确承接隐藏负债；没做尽调 → 交割后才发现隐藏债务
  const dd = d.ddResults?.[t.id];
  const hiddenDebt = dd ? dd.hiddenDebt : (acqHash01(`${t.id}:${d.seed}`) < 0.42 ? r2(t.price * 0.14) : 0);
  const dealPrice = dd ? r2(t.price * 0.95) : t.price;
  const total = dealPrice + t.debt + hiddenDebt;
  if (d.label.cash < total) return { ok: false, error: `现金不足：收购「${t.name}」需要 $${total.toLocaleString()}（交易价 $${dealPrice.toLocaleString()} + 承接债务 $${t.debt.toLocaleString()}${hiddenDebt > 0 ? ` + ${dd ? '尽调发现的' : '隐藏'}负债 $${hiddenDebt.toLocaleString()}` : ''}）${!dd ? '。建议先做尽职调查确认隐藏负债' : ''}` };
  d.label.cash -= total;
  d.label.fame = clamp(d.label.fame + (t.kind === 'radio' ? 3 : t.kind === 'catalog' ? 1.5 : 4), 0, 100);
  let catalogAdded = t.catalogIncome;
  let radioNote = '';
  if (t.radio) {
    if (d.radioMarket.owned.length < 6) {
      d.radioMarket.owned.push({ ...t.radio, id: `${t.radio.id}_${d.date.absWeek}`, acquiredAbsWeek: d.date.absWeek });
      radioNote = `自有电台「${t.radio.name}」并入，每周广告净收入约 $${t.radio.weeklyAdIncome.toLocaleString()}，旗下在宣作品电台听众保底 +12%。`;
    } else {
      catalogAdded += r2(t.radio.weeklyAdIncome * 30);
      radioNote = '自有电台上限已满，电台资产折现为曲库版权年金并入每周收入。';
    }
  }
  d.acquiredCatalogIncome = (d.acquiredCatalogIncome ?? 0) + catalogAdded;
  d.friendlyStations = (d.friendlyStations ?? 0) + t.friendlyStations;
  d.acquisitions = [...(d.acquisitions ?? []), {
    id: `acq${d.seq++}`, targetId: t.id, name: t.name, kind: t.kind, kindLabel: t.kindLabel, year: d.date.year, week: d.date.week,
    cost: total, catalogIncome: catalogAdded, friendlyStations: t.friendlyStations, artists: t.artists, staff: t.staff, radioName: t.radio?.name,
    integrateUntilAbsWeek: d.date.absWeek + 12, hiddenDebt,
  }];
  if (t.rivalLabelId) {
    const lid = t.rivalLabelId;
    // 先记下待继承的艺人，再从对手阵营移除（否则过滤后就取不到了）
    const rArts = d.rivals.artists.filter((a) => a.labelId === lid).slice(0, 3);
    d.rivals.labels = d.rivals.labels.filter((x) => x.id !== lid);
    const artistIds = new Set(d.rivals.artists.filter((a) => a.labelId === lid).map((a) => a.id));
    d.rivals.artists = d.rivals.artists.filter((a) => a.labelId !== lid);
    d.rivals.activeSingles = d.rivals.activeSingles.filter((r) => r.labelId !== lid);
    d.rivals.activeAlbums = d.rivals.activeAlbums.filter((r) => r.labelId !== lid);
    // 继承艺人合约：对手厂牌旗下核心艺人以「并购继承」身份进入星探池（预付金 -40%）
    const tpl = d.scoutPool[0];
    if (tpl) {
      const scaleY = dollarScale(d.date.year);
      for (const ra of rArts) {
        const clone = JSON.parse(JSON.stringify(tpl));
        clone.id = `acqinherit${d.seq++}`;
        clone.tier = '并购继承';
        clone.tierDesc = `原「${t.name}」旗下艺人，随并购转入合约`;
        clone.scoutNote = `整包收购继承的艺人合约：${ra.name}（${ra.genre}）。预付金按原合约折算 -40%，可立即谈签约。`;
        clone.addedAbsWeek = d.date.absWeek; clone.expiresAbsWeek = d.date.absWeek + 20;
        clone.artist = { ...clone.artist, id: `inheritart${d.seq++}`, name: ra.name, genre: ra.genre, fame: 42, fans: Math.max(clone.artist.fans, 40000) };
        clone.demands = { advance: Math.round(clone.demands.advance * 0.6), royalty: clone.demands.royalty, years: clone.demands.years };
        d.scoutPool.push(clone);
      }
      if (d.scoutPool.length > 9) d.scoutPool = d.scoutPool.slice(-9);
    }
    void artistIds;
  }
  // 继承员工入岗：从目标团队中接收 1–2 名员工（按资产类型匹配岗位），真实加入公司团队
  let inheritedStaffNames: string[] = [];
  try {
    const rolesWanted: ('production' | 'promo' | 'finance' | 'release' | 'supply')[] = t.kind === 'radio' ? ['promo', 'supply'] : t.kind === 'catalog' ? ['finance', 'release'] : ['production', 'promo'];
    const rngS = stateRng(d);
    const cands = generateStaffCandidates(d, rngS, Math.min(2, Math.max(1, t.staff.length)), rolesWanted as never);
    cands.forEach((c, i) => {
      c.name = `${t.staff[i] ?? c.name} · 原${t.name.split(' ')[0]}`;
      c.skill = clamp(c.skill, 2, 4) as number;
      c.bio = `随「${t.name}」整包并购加入 ${d.label.name} 的原班团队，熟悉原有渠道与客户。`;
      d.staff.push(staffToMember(c, d.date.absWeek));
      inheritedStaffNames.push(c.name);
    });
  } catch { inheritedStaffNames = []; }
  if (inheritedStaffNames.length) {
    // 并购继承员工并入收购记录
    const rec = d.acquisitions?.[d.acquisitions.length - 1];
    if (rec) rec.staff = [...rec.staff, ...inheritedStaffNames.map((n) => `${n}（已入职）`)];
  }
  news(d, `🤝 ${d.label.name} 完成对「${t.name}」的收购`, 'money',
    `交易总额 $${total.toLocaleString()}（含承接债务 $${t.debt.toLocaleString()}）：继承 ${t.artists.length ? `艺人合约 ${t.artists.join('、')}、` : ''}曲库母带权与词曲版权（每周新增净收入约 $${catalogAdded.toLocaleString()}）、友好电台 +${t.friendlyStations}${t.staff.length ? `、团队（${t.staff.join('、')}）` : ''}。${radioNote}`, 'player', '🤝');
  return { ok: true, message: `已收购「${t.name}」！每周新增收入约 $${catalogAdded.toLocaleString()}${t.friendlyStations ? `，友好电台 +${t.friendlyStations}` : ''}${t.radio ? '，电台资产并入' : ''}。` };
}
