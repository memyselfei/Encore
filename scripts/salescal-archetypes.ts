/* r100.4 销量写实进阶校准：多种单曲原型模拟（大热单曲 / 逆袭单曲 / 大热歌手普通单曲 / 粉丝向空降 / 电台慢热 / 新人病毒爆款 / 节日经典）
 * 运行：node scripts/quicktest-run.mjs salescal-archetypes [--weeks=104] [--json=path]
 * 统一成熟制造产能（mfgLevel=5）、固定作品质量/抓耳；通过艺人基础盘、作品质量、曲风特征与宣传配置区分原型。 */
import { writeFileSync } from 'fs';
import { newGame, advanceWeek } from '../src/game/sim';
import { createProjectAction, releaseSingleAction } from '../src/game/actions';
import { regionSalesCap } from '../src/game/global';

function arg(name: string): string | undefined { const hit = process.argv.find((a) => a.startsWith(`--${name}=`)); return hit ? hit.slice(name.length + 3) : undefined; }
const WEEKS = Number(arg('weeks') ?? 104);

interface Archetype {
  id: string; label: string; year: number;
  fame: number; fans: number; diehard: number; buzz: number; publicRep: number; fandomRep: number; radioRep: number;
  genre: string; traits: string[];
  quality: number; hook: number;
  campaign?: Record<string, number>;
  salesPlan?: 'wide' | 'radio_first';
  streaming?: boolean;
  note: string;
}
const CASES: Archetype[] = [
  { id: 'mega_2020', label: '超级大热单曲（全球顶流 + 满分制作 + 全渠道宣发）', year: 2020, fame: 96, fans: 25_000_000, diehard: 5_000_000, buzz: 78, publicRep: 85, fandomRep: 85, radioRep: 86, genre: 'pop', traits: [], quality: 92, hook: 94, campaign: { radio: 3, tv: 2, press: 2, social: 2, mv: 3, playlist: 3, tiktok: 3, creator: 2, billboard: 2 }, note: '对标 Blinding Lights / Shape of You 级：首周高、第 2–4 周冲顶、持续 20+ 周，等效千万级但受自然饱和约束不超名义上限。' },
  { id: 'ordinary_star_2020', label: '大热歌手的普通单曲（顶流基本盘 + 平庸作品 65/65）', year: 2020, fame: 94, fans: 20_000_000, diehard: 3_000_000, buzz: 45, publicRep: 75, fandomRep: 72, radioRep: 75, genre: 'pop', traits: [], quality: 65, hook: 65, campaign: { radio: 2, press: 1, social: 1, mv: 1, playlist: 1 }, note: '对标 Taylor ME! 式：首周仍有粉丝盘（约 20–30 万等效），次周即明显走弱、后劲不足，累计量级远低于大热单曲。' },
  { id: 'sleeper_2020', label: '逆袭单曲（中等知名度 + 高口碑 88/91 + 慢热型 + 歌单/TikTok）', year: 2020, fame: 58, fans: 900_000, diehard: 110_000, buzz: 20, publicRep: 62, fandomRep: 58, radioRep: 52, genre: 'pop', traits: ['slowburn'], quality: 88, hook: 91, campaign: { radio: 2, press: 1, social: 2, mv: 2, playlist: 3, tiktok: 3, creator: 2, tour: 0 }, note: '对标 Heat Waves / Blinding Lights 慢热：首周不高（约峰值 1/4），第 4–20 周持续爬升到峰值，长尾厚、累计远高于无慢热版本。' },
  { id: 'sleeper_noTrait_2020', label: '逆袭单曲（无慢热特质，仅中等知名度 + 高口碑 + TikTok/歌单）', year: 2020, fame: 58, fans: 900_000, diehard: 110_000, buzz: 20, publicRep: 62, fandomRep: 58, radioRep: 52, genre: 'pop', traits: [], quality: 88, hook: 91, campaign: { radio: 2, press: 1, social: 2, mv: 2, playlist: 3, tiktok: 3, creator: 2 }, note: '检验非 slowburn 特质艺人靠口碑与流媒体宣发能否逆袭：能冲高但见顶更早（约第 5–8 周）、长尾明显薄于慢热型。' },
  { id: 'fanbase_spike_2020', label: '粉丝向空降单曲（顶流死忠盘 35% + 偶像型高预售、弱电台）', year: 2020, fame: 88, fans: 30_000_000, diehard: 10_500_000, buzz: 65, publicRep: 72, fandomRep: 82, radioRep: 42, genre: 'pop', traits: [], quality: 80, hook: 82, campaign: { radio: 1, social: 2, mv: 2, playlist: 2, tiktok: 2, creator: 2 }, note: '对标 K-pop / 偶像粉丝冲首周：W1 极高且即峰值，W2 回落约 45–52%，累计约 3.5–4.5× W1，不拖长尾。' },
  { id: 'viral_new_2020', label: '新人病毒爆款（低知名度 + 强抓耳 84/93 + TikTok/歌单主推）', year: 2020, fame: 32, fans: 180_000, diehard: 25_000, buzz: 25, publicRep: 55, fandomRep: 52, radioRep: 40, genre: 'pop', traits: [], quality: 84, hook: 93, campaign: { radio: 1, social: 2, mv: 2, playlist: 3, tiktok: 3, creator: 3 }, note: '对标一炮而红的病毒单曲：首周一般，凭高抓耳/短视频第 2–5 周快速冲高（峰值约 W1 的 2 倍）后较急回落。' },
  { id: 'radio_slowburn_1995', label: '电台慢热型（1995 实体/电台时代 + 慢热型 + 高口碑 + 重电台）', year: 1995, fame: 64, fans: 1_800_000, diehard: 260_000, buzz: 22, publicRep: 66, fandomRep: 58, radioRep: 70, genre: 'rock', traits: ['slowburn'], quality: 84, hook: 88, campaign: { radio: 3, press: 2, tv: 1, tour: 1 }, streaming: false, note: '对标 90s 电台慢热单曲（如 Don\'t Speak / Iris）：首周低、第 6–12 周见顶（峰值约 W1 的 2 倍）、长尾磨榜。' },
  { id: 'ordinary_star_2008', label: '2008 数字下载时代：大热歌手普通单曲（顶流 + 65/65 平庸）', year: 2008, fame: 92, fans: 16_000_000, diehard: 2_400_000, buzz: 40, publicRep: 72, fandomRep: 70, radioRep: 74, genre: 'pop', traits: [], quality: 65, hook: 65, campaign: { radio: 2, press: 1, social: 1, mv: 1 }, streaming: false, note: '对标 2008 顶流普通单曲：首周约 60 万下载，W2 回落约 45–52%，快速衰减，累计约 150–250 万。' },
];

const fmt = (n: number) => n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e4 ? (n / 1e4).toFixed(1) + '万' : n >= 1e3 ? (n / 1e3).toFixed(0) + 'k' : String(Math.round(n));
const out: any = { generatedAt: new Date().toISOString(), weeks: WEEKS, cases: [] };

for (const cs of CASES) {
  const year = cs.year;
  const d = newGame({ companyName: 'arch', color: '#333', logo: 0, startYear: Math.min(2020, year), difficulty: 'sandbox', seed: 7700 + year });
  if (d.date.year < year) { const dy = year - d.date.year; d.date.year = year; d.date.absWeek += dy * 52; d.startYear = year; d.accumulators.year = year; }
  d.label.cash += 800_000_000; d.mfgLevel = 5; d.pendingEvents = [];
  const a: any = JSON.parse(JSON.stringify(d.scoutPool[0].artist));
  a.id = 'a_arch'; a.name = cs.label; a.age = 30; a.traits = [...cs.traits]; a.conditions = [];
  a.fame = cs.fame; a.fans = cs.fans; a.diehardFans = cs.diehard; a.buzz = cs.buzz; a.publicRep = cs.publicRep; a.fandomRep = cs.fandomRep; a.radioRep = cs.radioRep;
  a.happiness = 72; a.loyalty = 72; a.energy = 100; a.stress = 0; a.fatigue = 0; a.radioBanWeeks = 0; a.policy = 'manual'; a.autoProduce = false;
  a.agentId = null; a.tourId = null; a.booking = null; a.leftAbsWeek = undefined; a.genre = cs.genre; a.secondaryGenre = undefined;
  Object.assign(a.stats, { vocal: 84, charm: 86, stage: 82, writing: 86 });
  a.joinedYear = year - 2; a.peakTier = 2; a.statusId = 'breakout';
  a.contract = { ...(a.contract ?? {}), type: 'full360', signedAbsWeek: d.date.absWeek, startYear: year, endAbsWeek: d.date.absWeek + 520, advance: 0, royalty: 0.15, publishingShare: 0.25, bookingShare: 0.2, recouped: 0, totalPaid: 0, totalEarned: 0, albumsRequired: 0, albumsDelivered: 0, albumDeliveryReleaseIds: [], overdueNotified: false };
  d.artists.push(a);
  const pr = createProjectAction(d, { artistId: a.id, type: 'single', genre: cs.genre, theme: '爱情', producerId: d.producers[0].id, studioTier: 2, ghostWriter: false, approach: 'polish', trackCount: 1, explicitPlan: 'clean', autoRelease: false } as any);
  const proj = d.projects.find((p) => p.id === pr.projectId)!;
  for (let i = 0; i < 30 && proj.status === 'recording'; i++) advanceWeek(d);
  for (const t of proj.tracks) { t.quality = cs.quality; t.hook = cs.hook; }
  const cfg: any = { streaming: cs.streaming ?? year >= 2013 };
  if (cs.salesPlan) cfg.salesPlan = cs.salesPlan;
  if (cs.campaign) { cfg.campaignAuto = false; cfg.campaignLevels = cs.campaign; }
  const rs = releaseSingleAction(d, proj.id, proj.tracks[0].id, cfg);
  const rel = rs.releaseId ? d.releases.find((r) => r.id === rs.releaseId) : undefined;
  const pure: number[] = [], eq: number[] = [], cum: number[] = [], heat: number[] = [], radio: number[] = [], streams: number[] = [];
  for (let w = 0; w < WEEKS && rel; w++) {
    const prev = rel.lastMetricsAbsWeek;
    advanceWeek(d);
    for (const e of [...d.pendingEvents]) { const ch = e.choices.find((c: any) => c.recommended) ?? e.choices[0]; if (ch) d.pendingEvents = d.pendingEvents.filter((x) => x.id !== e.id); }
    if (rel.launched && rel.lastMetricsAbsWeek != null && rel.lastMetricsAbsWeek !== prev) {
      pure.push(rel.metrics.units ?? 0); eq.push(rel.metrics.equivalentUnits ?? 0); cum.push(rel.totalUnits);
      heat.push(rel.heat ?? 0); radio.push(rel.radioMomentum ?? 0); streams.push(rel.metrics.streamsTotal ?? 0);
    }
  }
  const cap = regionSalesCap('us', 'single', year);
  const eqTot = eq.reduce((t, x) => t + x, 0), pureTot = pure.reduce((t, x) => t + x, 0);
  const peakEq = Math.max(0, ...eq), peakIdx = eq.indexOf(peakEq);
  const w1 = eq[0] ?? 0;
  let maxDrop = 0, maxDropW = 0;
  for (let i = 1; i < Math.min(52, eq.length); i++) { if (eq[i - 1] > 0) { const dr = 1 - eq[i] / eq[i - 1]; if (dr > maxDrop) { maxDrop = dr; maxDropW = i + 1; } } }
  const rec = { ...cs, ok: rs.ok, error: rs.error, formats: rel?.formats, cap, totalPure: pureTot, totalEq: eqTot, w1, peakEq, peakWeek: peakIdx + 1, peakRatio: w1 > 0 ? peakEq / w1 : 0, w2: eq[1] ?? 0, w4: eq[3] ?? 0, w8: eq[7] ?? 0, w13: eq[12] ?? 0, w26: eq[25] ?? 0, w52: eq[51] ?? 0, maxDrop, maxDropW, peakPure: Math.max(0, ...pure), pure, eq, cum, heat, radio, streams };
  out.cases.push(rec);
  console.log(`\n=== ${cs.label} (${cs.id}, ${year}) ===`);
  console.log(`  ${rs.ok ? 'OK' : 'ERR ' + rs.error} formats=${rel?.formats?.join('+')} cap=${fmt(cap)} | 累计纯 ${fmt(pureTot)} / 等效 ${fmt(eqTot)} | W1 ${fmt(w1)} 峰值 #${peakIdx + 1} ${fmt(peakEq)} (x${(peakEq / Math.max(1, w1)).toFixed(2)}) | W2 ${fmt(eq[1] ?? 0)} W4 ${fmt(eq[3] ?? 0)} W8 ${fmt(eq[7] ?? 0)} W13 ${fmt(eq[12] ?? 0)} W26 ${fmt(eq[25] ?? 0)} W52 ${fmt(eq[51] ?? 0)} | 前52周最大单周跌幅 ${(maxDrop * 100).toFixed(0)}% (W${maxDropW})`);
  console.log(`  等效前16周: ${eq.slice(0, 16).map((x) => fmt(x)).join(' → ')}`);
  console.log(`  纯销前16周: ${pure.slice(0, 16).map((x) => fmt(x)).join(' → ')}`);
  console.log(`  热度前16周: ${heat.slice(0, 16).map((x) => Math.round(x)).join(' → ')} | 电台 ${radio.slice(0, 16).map((x) => x.toFixed(2)).join(' → ')}`);
}
const jp = arg('json'); if (jp) { writeFileSync(jp, JSON.stringify(out, null, 2)); console.log(`\nJSON 已写入 ${jp}`); }

// r100.4：原型形状硬断言（--assert）——大热长跑 / 普通单曲快落 / 慢热后置见顶 / 粉丝空降首周即峰 / 病毒快起快落 / 电台慢热 / 数字下载时代
if (process.argv.includes('--assert')) {
  const byId = new Map<string, any>(out.cases.map((c: any) => [c.id, c]));
  const errs: string[] = [];
  const need = (id: string, cond: boolean, msg: string) => { if (!cond) errs.push(`${id}: ${msg}`); };
  const drop26 = (c: any) => {
    let m = 0;
    for (let i = 1; i < Math.min(26, c.eq.length); i++) if (c.eq[i - 1] > 0) m = Math.max(m, 1 - (c.eq[i] ?? 0) / c.eq[i - 1]);
    return m;
  };
  for (const c of out.cases) {
    need(c.id, c.ok, `发行失败 ${c.error ?? ''}`);
    need(c.id, drop26(c) <= 0.56, `前 26 周单周跌幅 ${(drop26(c) * 100).toFixed(0)}% > 56%`);
  }
  const mega = byId.get('mega_2020'), ord = byId.get('ordinary_star_2020');
  const slp = byId.get('sleeper_2020'), slpN = byId.get('sleeper_noTrait_2020');
  const fan = byId.get('fanbase_spike_2020'), vir = byId.get('viral_new_2020');
  const rad = byId.get('radio_slowburn_1995'), ord08 = byId.get('ordinary_star_2008');
  if (mega) {
    need('mega_2020', mega.totalEq <= mega.cap, `累计等效 ${fmt(mega.totalEq)} 超过名义上限 ${fmt(mega.cap)}（自然饱和失效）`);
    need('mega_2020', mega.peakWeek >= 2 && mega.peakWeek <= 6, `峰值第 ${mega.peakWeek} 周，应在 2–6 周`);
    need('mega_2020', mega.totalEq >= 8e6, `累计等效 ${fmt(mega.totalEq)} 偏低`);
    need('mega_2020', mega.w13 >= 0.3 * mega.peakEq && mega.w26 > 0, `W13 ${fmt(mega.w13)} / W26 ${fmt(mega.w26)} 长尾不足`);
  }
  if (ord) {
    need('ordinary_star_2020', ord.peakWeek === 1, `峰值应在首周，实际第 ${ord.peakWeek} 周`);
    need('ordinary_star_2020', ord.w2 <= 0.8 * ord.w1, `W2/W1=${(ord.w2 / ord.w1).toFixed(2)} 应 ≤0.80（普通单曲次周应明显回落）`);
    need('ordinary_star_2020', ord.totalEq >= 0.8e6 && ord.totalEq <= 3.5e6, `累计等效 ${fmt(ord.totalEq)} 超出 0.8–3.5M`);
    if (mega) need('ordinary_star_2020', ord.totalEq <= 0.25 * mega.totalEq, `普通单曲累计应 ≤ 大热单曲的 25%（实际 ${(ord.totalEq / mega.totalEq * 100).toFixed(1)}%）`);
  }
  if (slp) {
    need('sleeper_2020', slp.peakWeek >= 8, `慢热型峰值第 ${slp.peakWeek} 周，应明显晚于第 4 周`);
    need('sleeper_2020', slp.peakEq >= 2.5 * slp.w1, `峰值/首周仅 ${(slp.peakEq / slp.w1).toFixed(2)}×，应 ≥2.5×`);
    need('sleeper_2020', slp.w26 >= 0.3 * slp.peakEq, `W26 ${fmt(slp.w26)} 长尾不足（应 ≥30% 峰值）`);
    if (slpN) need('sleeper_2020', slp.totalEq >= 1.3 * slpN.totalEq, `慢热型累计 ${fmt(slp.totalEq)} 应 ≥1.3× 无慢热版 ${fmt(slpN.totalEq)}`);
  }
  if (slpN) {
    need('sleeper_noTrait_2020', slpN.peakWeek >= 4 && slpN.peakWeek <= 10, `无慢热版峰值第 ${slpN.peakWeek} 周，应在 4–10 周`);
    if (slp) need('sleeper_noTrait_2020', slpN.peakWeek < slp.peakWeek, `无慢热版应比慢热型更早见顶（${slpN.peakWeek} vs ${slp.peakWeek}）`);
  }
  if (fan) {
    need('fanbase_spike_2020', fan.peakWeek === 1, `粉丝空降峰值应在首周（实际第 ${fan.peakWeek} 周）`);
    const r2 = fan.w2 / fan.w1, rt = fan.totalEq / fan.w1;
    need('fanbase_spike_2020', r2 >= 0.4 && r2 <= 0.62, `W2/W1=${r2.toFixed(2)} 应在 0.40–0.62`);
    need('fanbase_spike_2020', rt >= 3.0 && rt <= 5.0, `累计/W1=${rt.toFixed(2)}× 应在 3.0–5.0×`);
    need('fanbase_spike_2020', fan.w13 <= 0.12 * fan.w1, `W13/W1=${(fan.w13 / fan.w1).toFixed(3)} 应 ≤0.12（不拖长尾）`);
  }
  if (vir) {
    need('viral_new_2020', vir.peakWeek >= 3 && vir.peakWeek <= 6, `病毒爆款峰值第 ${vir.peakWeek} 周，应在 3–6 周`);
    need('viral_new_2020', vir.peakEq >= 1.8 * vir.w1, `峰值/首周仅 ${(vir.peakEq / vir.w1).toFixed(2)}×，应 ≥1.8×`);
    need('viral_new_2020', vir.w13 <= 0.75 * vir.peakEq && vir.w26 <= 0.2 * vir.peakEq, `W13/峰值=${(vir.w13 / vir.peakEq).toFixed(2)}、W26/峰值=${(vir.w26 / vir.peakEq).toFixed(2)} 回落偏慢`);
    need('viral_new_2020', vir.totalEq >= 1e6 && vir.totalEq <= 3e6, `累计等效 ${fmt(vir.totalEq)} 超出 1–3M`);
  }
  if (rad) {
    need('radio_slowburn_1995', rad.peakWeek >= 6 && rad.peakWeek <= 14, `电台慢热峰值第 ${rad.peakWeek} 周，应在 6–14 周`);
    need('radio_slowburn_1995', rad.peakEq >= 1.5 * rad.w1, `峰值/首周仅 ${(rad.peakEq / rad.w1).toFixed(2)}×，应 ≥1.5×`);
    need('radio_slowburn_1995', rad.w1 <= 0.1 * rad.totalEq, `W1 占总累计 ${(rad.w1 / rad.totalEq * 100).toFixed(1)}%，应 ≤10%（首周不应过高）`);
    need('radio_slowburn_1995', rad.totalEq <= rad.cap, `累计 ${fmt(rad.totalEq)} 超过名义上限 ${fmt(rad.cap)}`);
    need('radio_slowburn_1995', rad.w26 >= 0.1 * rad.peakEq, `W26 ${fmt(rad.w26)} 应保持长尾`);
  }
  if (ord08) {
    const r2 = ord08.w2 / ord08.w1;
    need('ordinary_star_2008', ord08.peakWeek <= 2, `数字下载时代峰值第 ${ord08.peakWeek} 周，应 ≤2`);
    need('ordinary_star_2008', r2 >= 0.42 && r2 <= 0.62, `W2/W1=${r2.toFixed(2)} 应在 0.42–0.62`);
    need('ordinary_star_2008', ord08.totalEq >= 1.2e6 && ord08.totalEq <= 2.5e6, `累计 ${fmt(ord08.totalEq)} 超出 1.2–2.5M`);
  }
  if (errs.length) { console.log('\n❌ salescal-archetypes --assert 失败：'); for (const e of errs) console.log(' - ' + e); process.exit(1); }
  console.log('\n✅ salescal-archetypes --assert 通过：8 种单曲原型的首周/峰值时机/回落速度/长尾/累计量与自然饱和均在现实区间。');
}
