/* r1030 回归：
 * A 宣传主管三档（猛推/维持/性价比）、B 员工自动化不再失效、C 混音/现场专辑写实、D 卖身契更老实 + 360 违约金上调、E 唱片约/经纪约加签 360 + 主动上门求签
 */
import { newGame } from '../src/game/sim';
import { promoTierOf, baseRelease } from '../src/game/releases';
import { albumLongevityParams } from '../src/game/albumlegs';
import { contractBuyoutMult, indenturedBuyoutLocked, INDENTURED_HAPPINESS_DRAIN, INDENTURED_LOYALTY_DRAIN, INDENTURED_POACH_THRESHOLD } from '../src/game/contracts';
import { tryInboundPitch, signInboundCandidate, inboundPitchChance } from '../src/game/events';
import { upgradeTo360Action, upgradeTo360Cost } from '../src/game/actions';
import type { Artist, GameState, Release } from '../src/game/types';

let fails = 0, oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => {
  if (cond) oks++; else fails++;
  console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`);
};

function mkArtist(d: GameState, id: string, patch: Partial<Artist> = {}): Artist {
  const a: any = JSON.parse(JSON.stringify(d.scoutPool[0].artist));
  a.id = id; a.name = '测试歌手' + id; a.kind = 'solo'; a.traits = []; a.conditions = [];
  a.energy = 90; a.stress = 10; a.happiness = 70; a.loyalty = 70; a.fame = 40; a.fans = 300_000; a.diehardFans = 60_000;
  a.statusId = 'unknown'; a.peakTier = 0; a.history = { ...(a.history ?? {}), no1Singles: 0, top10Singles: 0, bestSinglePeak: 999, bestAlbumPeak: 999 };
  a.agentId = null; a.assignment = 'rest'; a.policy = 'manual'; a.autoProduce = false;
  a.contract = { ...(a.contract ?? {}), type: 'recording', signedAbsWeek: d.date.absWeek, startYear: d.date.year, endAbsWeek: d.date.absWeek + 300, advance: 0, royalty: 0.15, publishingShare: 0, bookingShare: 0, recouped: 0, totalPaid: 0, totalEarned: 0, albumsRequired: 1, albumsDelivered: 0, overdueNotified: false };
  Object.assign(a, patch);
  d.artists.push(a);
  return d.artists[d.artists.length - 1];
}

function mkRel(d: GameState, id: string, artistId: string, kind: 'single' | 'album', patch: Partial<Release> = {}): Release {
  return baseRelease(d, kind, { id, artistId, projectId: 'p_x', title: id, weeksSinceRelease: 1, heat: 20, launched: true, ...patch });
}

/* ============ A 宣传主管三档 ============ */
{
  const s = newGame({ companyName: 'r1030-A', color: '#333', logo: 0, startYear: 1995, difficulty: 'sandbox', seed: 10301 });
  const fresh = mkArtist(s, 'a_new', { fame: 18, growth: 74, statusId: 'unknown' });
  const legacy = mkArtist(s, 'a_leg', { fame: 70, peakTier: 3, statusId: 'superstar' });
  const nobody = mkArtist(s, 'a_none', { fame: 60, peakTier: 0, statusId: 'superstar' });
  const tNew = promoTierOf(s, mkRel(s, 'r1', fresh.id, 'single', { weeksSinceRelease: 1, heat: 10 }));
  const tLeg = promoTierOf(s, mkRel(s, 'r2', legacy.id, 'single', { weeksSinceRelease: 10, heat: 5, lastSinglePos: null }));
  const tNone = promoTierOf(s, mkRel(s, 'r3', nobody.id, 'single', { weeksSinceRelease: 10, heat: 5, lastSinglePos: null }));
  const tStall = promoTierOf(s, mkRel(s, 'r4', fresh.id, 'single', { weeksSinceRelease: 6, heat: 8, lastSinglePos: 88 }));
  check('A1 新人新作 → 猛推档', tNew.tier === 'push', tNew);
  check('A2 火过的（有巅峰履历）过了首发期 → 维持热度档', tLeg.tier === 'maintain', tLeg);
  check('A3 没履历、没热度 → 性价比档', tNone.tier === 'value', tNone);
  check('A4 推了几周没起色（停滞）→ 性价比档', tStall.tier === 'value', tStall);
}

/* ============ C 混音/现场专辑写实 ============ */
{
  const base = albumLongevityParams('us', 2002, 80, { hook: 80, fame: 70, genrePop: 0.9 });
  const remix = albumLongevityParams('us', 2002, 80, { hook: 80, fame: 70, genrePop: 0.9, remix: true });
  const live = albumLongevityParams('us', 2002, 80, { hook: 80, fame: 70, genrePop: 0.9, live: true });
  const rRatio = remix.weight / base.weight, lRatio = live.weight / base.weight;
  check('C1 混音专辑后劲权重只剩普通专辑约 4–5 成', rRatio > 0.3 && rRatio < 0.6, { ratio: +rRatio.toFixed(2), w: +remix.weight.toFixed(3) });
  check('C2 现场专辑后劲权重低于普通专辑', lRatio > 0.4 && lRatio < 0.9, { ratio: +lRatio.toFixed(2) });
}

/* ============ D 卖身契更老实 + 违约金 ============ */
{
  check('D1 违约金倍率：360 全约 2.2×、卖身契 3.2×、唱片约 1.2×、经纪约 0.7×、发行 0.45×',
    contractBuyoutMult('full360') === 2.2 && contractBuyoutMult('indentured') === 3.2 && contractBuyoutMult('recording') === 1.2 && contractBuyoutMult('management') === 0.7 && contractBuyoutMult('distribution') === 0.45,
    { f: contractBuyoutMult('full360'), i: contractBuyoutMult('indentured') });
  check('D2 卖身契快乐/忠诚流失放缓（0.08 / 0.06）', INDENTURED_HAPPINESS_DRAIN === 0.08 && INDENTURED_LOYALTY_DRAIN === 0.06, { h: INDENTURED_HAPPINESS_DRAIN, l: INDENTURED_LOYALTY_DRAIN });
  const a: any = { contract: { type: 'indentured', endAbsWeek: 300 } };
  check('D3 卖身契前 3/4 期锁赎买：剩余 >78 周锁、≤78 周放行', indenturedBuyoutLocked(a, 100) === true && indenturedBuyoutLocked(a, 240) === false, { lock: indenturedBuyoutLocked(a, 100), open: indenturedBuyoutLocked(a, 240) });
  check('D4 卖身契被挖角门槛 30（忠诚或快乐 ≥30 不会被挖）', INDENTURED_POACH_THRESHOLD === 30);
}

/* ============ E 主动上门求签 ============ */
{
  const s = newGame({ companyName: 'r1030-E', color: '#333', logo: 0, startYear: 2003, difficulty: 'sandbox', seed: 10305 });
  s.scoutPool = []; s.artists = []; s.pendingEvents = [];
  s.label.cash = 5_000_000;
  const ch = inboundPitchChance(s);
  check('E1 主动上门概率 >0 且随名气在 0.05–0.11', ch > 0 && ch <= 0.111, { ch: +ch.toFixed(3) });
  let hit = false;
  for (let w = 0; w < 400 && !hit; w++) { s.date.absWeek += 1; hit = tryInboundPitch(s); }
  const ev = s.pendingEvents.find((e) => e.defId === 'inbound_pitch');
  const cand = s.scoutPool.find((c) => c.inbound);
  check('E2 400 周内出现「主动上门」事件并带候选人', hit && !!ev && !!cand, { hit, ev: ev?.title });
  const chA = ev?.choices.find((c) => c.id === 'a');
  const eff = chA?.effects.find((e: any) => e.kind === 'inboundSign') as any;
  check('E3 选项 a = 按对方条件签下（inboundSign）', !!chA && !!eff && eff.candidateId === cand?.id, { eff });
  const cashBefore = s.label.cash;
  if (cand && eff) signInboundCandidate(s, eff.candidateId);
  const joined = s.artists.find((a) => a.id === cand?.artist.id);
  const ct = joined?.contract.type;
  check('E4 签下后进名册、合约类型为唱片约或经纪约、扣了预付', !!joined && (ct === 'recording' || ct === 'management') && s.label.cash < cashBefore, { ct, cash: cashBefore - s.label.cash });
  check('E5 唱片约有专辑承诺与母带/版税，经纪约只有经纪分成无唱片权',
    ct === 'recording' ? (joined!.contract.albumsRequired ?? 0) >= 1 && joined!.contract.royalty > 0 : joined!.contract.royalty === 0 && (joined!.contract.bookingShare ?? 0) > 0,
    { ct, alb: joined?.contract.albumsRequired, roy: joined?.contract.royalty, bk: joined?.contract.bookingShare });
}

/* ============ E2 唱片约/经纪约加签 360 ============ */
{
  const s = newGame({ companyName: 'r1030-E2', color: '#333', logo: 0, startYear: 2003, difficulty: 'sandbox', seed: 10306 });
  s.label.cash = 5_000_000;
  const rec = mkArtist(s, 'a_rec', { contract: { type: 'recording', signedAbsWeek: 0, startYear: 2000, endAbsWeek: s.date.absWeek + 200, advance: 10000, royalty: 0.14, publishingShare: 0.1, bookingShare: 0, recouped: 0, totalPaid: 0, totalEarned: 0, albumsRequired: 2, albumsDelivered: 0, overdueNotified: false } as any });
  const mgt = mkArtist(s, 'a_mgt', { contract: { type: 'management', signedAbsWeek: 0, startYear: 2000, endAbsWeek: s.date.absWeek + 200, advance: 5000, royalty: 0, publishingShare: 0, bookingShare: 0.15, recouped: 0, totalPaid: 0, totalEarned: 0, albumsRequired: 0, albumsDelivered: 0, overdueNotified: false } as any });
  const low = mkArtist(s, 'a_low', { happiness: 20, loyalty: 20 });
  const c1 = upgradeTo360Cost(rec, s.date.year);
  const r1 = upgradeTo360Action(s, rec.id);
  check('E6 唱片约 → 加签经纪约 → 360 全约（补上经纪分成 20%）', r1.ok && rec.contract.type === 'full360' && (rec.contract.bookingShare ?? 0) >= 0.2, { ok: r1.ok, msg: r1.ok ? r1.message.slice(0, 30) : r1.error, cost: c1 });
  const r2 = upgradeTo360Action(s, mgt.id);
  check('E7 经纪约 → 加签唱片约 → 360 全约（补上版税 16%、词曲 20%、专辑承诺）', r2.ok && mgt.contract.type === 'full360' && mgt.contract.royalty === 0.16 && (mgt.contract.publishingShare ?? 0) === 0.2 && (mgt.contract.albumsRequired ?? 0) >= 1, { ok: r2.ok, msg: r2.ok ? r2.message.slice(0, 30) : r2.error });
  const r3 = upgradeTo360Action(s, low.id);
  check('E8 信任不足（快乐/忠诚 < 35）拒绝加签', !r3.ok, r3.ok ? 'ok' : r3.error);
}

console.log(`\n==== r1030 测试结果：${oks} PASS / ${fails} FAIL ====`);
process.exit(fails === 0 ? 0 : 1);
