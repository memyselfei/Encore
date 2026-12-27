/* r1023：子厂牌主理人自主签人——有在岗主理人的子厂牌每年在预算、编制与厂牌定位内自己签 1 位新人，
 *  直接进入该厂牌名册并刷新年度规划；老板事后能在厂牌规划/财报里看到（不需要逐人审批，符合「厂牌全权交给别人」）。 */
import type { Artist, GameState, Imprint } from './types';
import { clamp, makeRng, type Rng } from './rng';
import { dollarScale } from './eras';
import { GENRE_MAP } from './genres';
import { generateScoutCandidate } from './artists';
import { BOSS_AGENT_CAP, officeDef } from './staff';
import { assignNewArtistAgent } from './staffhandover';
import { refreshImprintPlanRoster } from './labelplan';
import { emptyDelegation } from './delegation';
import { news } from './releases';

function h01(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

/** 子厂牌阵容编制上限（星探定位更能装人） */
export function imprintRosterCap(imp: Imprint): number {
  return imp.focus === 'scouting' ? 8 : 6;
}

/** 每周检查：有在岗主理人的子厂牌，每年最多自主签 1 位新人（预算内、编制内，且不能超过公司办公室总名额） */
export function labelSelfSigningPass(s: GameState): number {
  const year = s.date.year;
  const week = s.date.week;
  const scale = dollarScale(year);
  const main = s.imprints.find((i) => i.isMain) ?? s.imprints[0];
  if (!main) return 0;
  const companyCap = officeDef(s.officeLevel).rosterCap;
  let signed = 0;

  for (const imp of s.imprints) {
    if (imp.isMain) continue;
    // 只有有在岗主理人的子厂牌才有自主经营权；老板兼管的空厂牌不自动签人
    const head = s.staff.find((x) => x.id === imp.headStaffId && x.enabled);
    if (!head) continue;
    if (!imp.signings) imp.signings = [];
    if (imp.signings.some((x) => x.year === year)) continue;

    const roster = s.artists.filter((a) => a.status === 'active' && (a.imprintId ?? main.id) === imp.id);
    if (roster.length >= imprintRosterCap(imp)) continue;
    if (s.artists.length >= companyCap) continue;

    // 空厂牌会尽快补人；已有人手的厂牌在年内 14–29 周之间挑一个固定周试签，之后每 4 周复查一次预算
    const baseWeek = roster.length === 0 ? 6 + Math.floor(h01(`${imp.id}|${year}|signfirst`) * 4) : 14 + Math.floor(h01(`${imp.id}|${year}|sign`) * 16);
    if (week < baseWeek || week > 46) continue;
    if ((week - baseWeek) % 4 !== 0) continue;

    const seed = (Math.floor(h01(`${imp.id}|${year}|candseed`) * 0xffffffff) ^ (year * 2654435761)) >>> 0;
    const rng = makeRng(seed || 1);
    // 厂牌定位影响星探偏好：星探型更容易挖到高潜力苗子；艺术型更看重创作；其余偏向有商业相的新人
    const tier = imp.focus === 'scouting'
      ? rng.weighted([{ value: 'rising' as const, weight: 46 }, { value: 'rookie' as const, weight: 36 }, { value: 'underground' as const, weight: 18 }])
      : rng.weighted([{ value: 'rookie' as const, weight: 42 }, { value: 'rising' as const, weight: 30 }, { value: 'tvstar' as const, weight: 12 }, { value: 'underground' as const, weight: 16 }]);
    const cand = generateScoutCandidate(s, rng, { tier, labelFame: s.label.fame });
    const a = cand.artist;
    // 尽量按厂牌定位流派挑人：不匹配时换一位（仍不匹配就接受，补充多元阵容）
    if (imp.specialties.length > 0 && !imp.specialties.includes(a.genre)) {
      for (let tries = 0; tries < 5; tries++) {
        const alt = generateScoutCandidate(s, rng, { tier, labelFame: s.label.fame });
        if (imp.specialties.includes(alt.artist.genre)) { Object.assign(a, alt.artist); break; }
      }
    }

    const fairAdvance = Math.round(cand.demands.advance * (imp.focus === 'scouting' ? 0.62 : 0.7));
    const capAdvance = Math.round((imp.focus === 'scouting' ? 85000 : 110000) * scale);
    const advance = Math.max(0, Math.round(Math.min(fairAdvance, capAdvance) / 500) * 500);
    // 现金安全垫：留够至少 4 周日常开销 + $35k 机动，不能为了签人把公司账上掏空
    const safety = Math.round(35000 * scale);
    if (s.label.cash - advance < safety) continue;

    // 合约：子厂牌主理人直接拍板签下，全约 360（从发片、巡演、商务到周边全部由厂牌统筹）
    const years = 3 + Math.floor(h01(`${imp.id}|${year}|years`) * 2); // 3–4 年
    a.id = `art${s.seq++}`;
    a.contract = {
      type: 'full360', signedAbsWeek: s.date.absWeek, startYear: year, endAbsWeek: s.date.absWeek + years * 52,
      advance, royalty: clamp(0.17 + h01(`${imp.id}|${year}|roy`) * 0.04, 0.15, 0.24), publishingShare: 0.25, bookingShare: 0.2,
      recouped: 0, totalPaid: advance, totalEarned: 0, albumsRequired: 1, albumsDelivered: 0, overdueNotified: false,
    };
    a.joinedYear = year;
    a.imprintId = imp.id;
    a.statusId = 'unknown';
    a.peakTier = 0;
    a.policy = imp.focus === 'hits' ? 'hit' : 'balanced';
    a.autoProduce = true;
    a.delegation = { ...emptyDelegation(), schedule: true, produce: true, release: true, pr: true, fan: true, tour: true, merch: true, booking: true, renew: true };
    a.delegationPreset = 'imprint';
    delete a.staffTakeover;

    // 签下后扣预付金、进厂牌名册、尽量分配经纪人（没有空闲经纪人也不会卡住：厂牌主理人自己带）
    s.label.cash -= advance;
    s.label.totalCosts += advance;
    s.artists.push(a);
    assignNewArtistAgent(s, a, BOSS_AGENT_CAP);
    const note = `${year} 年第 ${week} 周，${imp.name} 主理人 ${head.name} 按厂牌定位与年度预算自主签下新人 ${a.name}（${GENRE_MAP[a.genre]?.name ?? a.genre}），预付金 $${advance.toLocaleString()}、${years} 年全约；已进入厂牌名册并纳入本年度规划。`;
    imp.signings.push({
      year, week, artistId: a.id, artistName: a.name, advance, genre: a.genre, note,
    });
    refreshImprintPlanRoster(s, imp, year, 'roster_change');
    news(s, `🎤 ${imp.name} 自主签下新人「${a.name}」`, 'good',
      `${note} 这是子厂牌主理人的自主经营决策（无需老板逐人审批），可在「公司 → 子厂牌」查看年度规划与签约记录。`, 'player', '🎤');
    signed++;
  }
  return signed;
}
