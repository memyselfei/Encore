/* 预测式看板：发行预测（试算克隆推演）、定价建议、现金流预测、艺人职业规划预测 */
import { Artist, FinanceReport, FormatId, GameState, GenreId, Release } from './types';
import { clamp, makeRng } from './rng';
import { dollarScale } from './eras';
import { findArtistById, collectWorld, campaignWeeklyCost, suggestCampaign, createSingleRelease, createAlbumRelease, processReleaseWeek, isTouringNow, physicalPriceMult, type ReleaseConfig, type WeekCtx } from './releases';
import { computeWeeklyCharts } from './charts';
import { effectiveStats } from './conditions';
import { activeTourOf, suggestedTicketPrice } from './tours';
import { rentFor } from './staff';
import { roleStaff } from './roles';
import { GENRE_MAP } from './genres';
import { projectWeeklyBill } from './projects';

export interface WeekForecast {
  offset: number;
  year: number;
  week: number;
  units: number;
  chartUnits: number;
  streams: number;
  airplay: number;
  points: number;
  pos: number | null;
  revenue: number;
  profit: number;
  heat: number;
  certifiedUnits: number;
}

export interface ReleaseForecast {
  ok: boolean;
  error?: string;
  weeks: WeekForecast[];
  firstUnits: number;
  peakPos: number | null;
  totalRevenue: number;
  totalProfit: number;
  certUnits: number;
  estimatedCert: string;
}

function emptyReport(year: number, week: number, absWeek: number, cash: number): FinanceReport {
  return {
    absWeek, year, week, revenueTotal: 0, salesRevenue: 0, streamingRevenue: 0, bookingRevenue: 0, radioAdRevenue: 0, sponsorRevenue: 0, costTotal: 0,
    manufacturing: 0, royalties: 0, promotion: 0, production: 0, salaries: 0, rent: 0, interest: 0, otherCosts: 0, net: 0,
    cashStart: cash, cashEnd: cash, byRelease: [], notes: [],
    divisions: { management: { revenue: 0, costs: 0, profit: 0 }, label: { revenue: 0, costs: 0, profit: 0 }, corporate: { revenue: 0, costs: 0, profit: 0 } },
  };
}

function financier(s: GameState): number {
  const st = roleStaff(s, 'finance');
  return st ? Math.min(0.1, st.skill * 0.02) : 0;
}

/**
 * 发行预测：克隆当前存档快照，真实走一遍发行与榜单结算流程（不影响真实存档与随机数序列）。
 * kind='single' 时 trackId 必填；cfg 为发行向导中玩家选定/自定义的方案（格式、渠道、定价、发行节奏等）。
 */
export function forecastProjectRelease(s: GameState, projectId: string, kind: 'single' | 'album', trackId: string | undefined, cfg: ReleaseConfig, weeks = 6): ReleaseForecast {
  const fail: ReleaseForecast = { ok: false, weeks: [], firstUnits: 0, peakPos: null, totalRevenue: 0, totalProfit: 0, certUnits: 0, estimatedCert: '', error: '预测失败' };
  try {
    // structuredClone 克隆存档（保持与真实引擎一致，避免手写第二套公式失真）
    const clone: GameState = structuredClone(s);
    const rng = makeRng((s.rngState ^ (s.date.absWeek * 2654435761) ^ (s.seq * 97) ^ (kind === 'album' ? 7 : 13)) >>> 0 || 1);
    let rel: Release | undefined;
    if (kind === 'single') {
      if (!trackId) { fail.error = '请选择曲目'; return fail; }
      const res = createSingleRelease(clone, rng, projectId, trackId, { ...cfg, campaignAuto: cfg.campaignAuto ?? true, campaignLevels: {} });
      if (!res.ok || !res.release) { fail.error = res.error; return fail; }
      rel = res.release;
    } else {
      const res = createAlbumRelease(clone, rng, projectId, { ...cfg, campaignAuto: cfg.campaignAuto ?? true, campaignLevels: {} });
      if (!res.ok || !res.release) { fail.error = res.error; return fail; }
      rel = res.release;
    }
    const target = rel;
    // 如果提供了自定义渠道档位，预测前先按配置设置（否则自动建议档位，给予预算上限）
    const world = collectWorld(clone);
    const budgetCap = clone.automation.weeklyPromoBudget > 0 ? clone.automation.weeklyPromoBudget : 150000 * dollarScale(clone.date.year);
    const plan = suggestCampaign(clone, target, cfg.campaignLevels ? 1e15 : budgetCap);
    target.campaign.levels = cfg.campaignLevels ?? plan.levels;
    target.campaign.auto = true;

    const out: WeekForecast[] = [];
    let peak: number | null = null;
    let totalRevenue = 0, totalProfit = 0, certUnits = 0;
    const baseYear = clone.date.year, baseWeek = clone.date.week;
    for (let w = 0; w < weeks; w++) {
      const absWeek = clone.date.absWeek;
      const totalWeekIdx = (baseWeek - 1 + w);
      const year = baseYear + Math.floor(totalWeekIdx / 52);
      const week = (totalWeekIdx % 52) + 1;
      clone.date = { year, week, absWeek };
      const ctx: WeekCtx = {
        s: clone, rng, year, week, absWeek, scale: dollarScale(year), world, report: emptyReport(year, week, absWeek, clone.label.cash),
        financeDisc: financier(clone), promoStaffDiscount: 0,
      };
      // 预测期间假设宣传主管按建议方案持续维护投放（模拟其价值）
      processReleaseWeek(clone, target, ctx);
      // 榜单试算：只用于估算名次（会更新 target 的 lastPos 反馈）
      computeWeeklyCharts(clone, rng);
      const row = (target.kind === 'single' ? clone.charts.lastSingles : clone.charts.lastAlbums).find((r) => r.id === target.id);
      const pos = row ? row.pos : null;
      if (pos != null && (peak == null || pos < peak)) peak = pos;
      const m = target.metrics;
      out.push({
        offset: w + 1, year, week, units: m.units, chartUnits: m.chartUnits ?? m.units, streams: m.streamsTotal, airplay: m.airplay, points: m.points,
        pos, revenue: m.revenue, profit: m.profit, heat: Math.round(target.heat), certifiedUnits: m.certifiedUnits ?? 0,
      });
      totalRevenue += m.revenue; totalProfit += m.profit; certUnits += m.certifiedUnits ?? 0;
      clone.date.absWeek = absWeek + 1;
    }
    // 估算认证（仅展示，不做真实升级）
    const estCert = certUnits >= 1000000 ? `${Math.floor(certUnits / 1000000) + 1}× 白金级` : certUnits >= 500000 ? '金唱片级' : '尚未达认证线';
    return {
      ok: true, weeks: out, firstUnits: out[0]?.units ?? 0, peakPos: peak, totalRevenue, totalProfit, certUnits, estimatedCert: estCert,
    };
  } catch (err) {
    return { ...fail, error: String(err) };
  }
}

/** 发行节奏/商业方案对比：直接用预测引擎跑 4 周，供向导里的策略卡片展示 */
export function compareSalesPlans(s: GameState, projectId: string, trackId: string, baseCfg: ReleaseConfig): { plan: string; label: string; desc: string; estSingleSales: number; estPeakNote: string }[] {
  const plans: { plan: 'wide' | 'radio_first' | 'withheld'; label: string; desc: string }[] = [
    { plan: 'wide', label: '全面首发', desc: '首周开卖，冲首周销量与空降名次' },
    { plan: 'radio_first', label: '电台预热 → 择机上架', desc: '先不卖单曲只打电台（1999 前不上榜），等热度起来再上架，上架首周厚积薄发' },
    { plan: 'withheld', label: '不发售商业单曲', desc: '粉丝只能买专辑（专辑引流更快），1999 后靠电台/流媒体仍在榜' },
  ];
  return plans.map((p) => {
    const fc = forecastProjectRelease(s, projectId, 'single', trackId, { ...baseCfg, salesPlan: p.plan }, 3);
    return { plan: p.plan, label: p.label, desc: p.desc, estSingleSales: fc.firstUnits, estPeakNote: fc.ok ? `预估前 3 周销量 ${Math.round(fc.firstUnits).toLocaleString('en-US')} 张 · 收入 $${Math.round(fc.totalRevenue).toLocaleString('en-US')}` : (fc.error ?? '') };
  });
}

/** 定价预测师：给定各格式实际售价与建议价，估算需求指数与给出建议 */
export function priceAdvisor(kind: 'single' | 'album', formats: FormatId[], prices: Partial<Record<FormatId, number>>, suggested: Partial<Record<FormatId, number>>, year: number, certMult = 1): { demandIdx: number; avgPriceVsSuggested: number; advice: string[] } {
  const advice: string[] = [];
  let wSum = 0, dSum = 0, pSum = 0;
  for (const f of formats) {
    const sug = suggested[f] ?? 1;
    const act = prices[f] ?? sug;
    const w = 1;
    const el = clamp(Math.pow(sug / Math.max(0.01, act), 0.9), 0.5, 1.55);
    wSum += w; dSum += w * el; pSum += w * (act / sug);
  }
  const demandIdx = wSum > 0 ? dSum / wSum : 1;
  const avgRatio = wSum > 0 ? pSum / wSum : 1;
  if (avgRatio > 1.25) advice.push(`当前定价高于建议价约 ${Math.round((avgRatio - 1) * 100)}%：需求预计下降约 ${Math.round((1 - demandIdx) * 100)}%，单张收入更高但可能影响首周冲榜与认证进度。`);
  else if (avgRatio < 0.8) advice.push(`当前定价低于建议价约 ${Math.round((1 - avgRatio) * 100)}%：需求预计上升约 ${Math.round((demandIdx - 1) * 100)}%，适合冲首周销量与榜单，但利润被压缩。`);
  else advice.push('当前定价接近建议零售价：需求与单张利润平衡，适合稳健发行。');
  if (kind === 'album' && certMult > 1) advice.push(`本作达到 ${certMult}CD 多碟规格：实体按单碟价 ×${physicalPriceMult(certMult).toFixed(2)} 计价（每多一碟 +28%）、成本相应上浮，认证按 ×${certMult} 折算。`);
  return { demandIdx, avgPriceVsSuggested: avgRatio, advice };
}

/** 现金流预测：未来 N 周（默认 8 周）的现金路径、已承诺支出与预计收入 */
export interface CashFlowRow { offset: number; year: number; week: number; inflow: number; outflow: number; net: number; cash: number; note: string; }

export function forecastCashFlow(s: GameState, weeks = 8): { rows: CashFlowRow[]; warnings: string[]; committedOut: number; expectedIn: number } {
  const scale = dollarScale(s.date.year);
  const rows: CashFlowRow[] = [];
  const warnings: string[] = [];
  let cash = s.label.cash;
  const salaries = s.staff.reduce((t, x) => t + x.salary, 0);
  const rent = rentFor(s);
  // r57：同一艺人排队中的企划不产生周成本——现金预测只计入每位艺人队首（正在录制）的企划
  const queueHeadSeen = new Set<string>();
  const projWeekly = s.projects.filter((p) => {
    if (p.status !== 'recording' || p.paused || queueHeadSeen.has(p.artistId)) return false;
    queueHeadSeen.add(p.artistId); return true;
  }).map((p) => ({ cost: projectWeeklyBill(p), artistId: p.artistId }));
  // 当前在宣作品的投放成本（按自动建议或当前实际档位估算）
  const activeReleases = s.releases.filter((r) => r.launched && !r.soldCatalog && s.date.absWeek - r.releaseAbsWeek <= 26 && (r.heat >= 10 || r.campaign.levels && Object.values(r.campaign.levels).some((v) => (v ?? 0) > 0)));
  const promoPlans = activeReleases.map((r) => {
    const plan = r.campaign.auto ? suggestCampaign(s, r, s.automation.weeklyPromoBudget || 150000 * scale) : { levels: r.campaign.levels, cost: campaignWeeklyCost(s, r) };
    return { releaseId: r.id, cost: plan.cost, lastRevenue: r.metrics.revenue, lastProfit: r.metrics.profit, kind: r.kind, heat: r.heat, age: s.date.absWeek - r.releaseAbsWeek };
  });
  // 巡演/周边/签约通告/自有电台的预计周收入
  const ownedAd = s.radioMarket.owned.reduce((t, o) => t + o.weeklyAdIncome, 0);
  const activeBookings = s.artists.filter((a) => a.booking).map((a) => ({ fee: (a.booking!.weeklyFee) * (a.contract.bookingShare ?? 0), weeksLeft: a.booking!.weeksLeft, id: a.id }));
  const activeTours = s.tours.filter((t) => t.status === 'active' || (t.status === 'rehearsal' && s.date.absWeek >= t.startAbsWeek));
  const tourAvgProfit = activeTours.length ? activeTours.reduce((t, tr) => {
    const logs = tr.weeklyLog;
    if (!logs.length) return t;
    return t + logs[logs.length - 1].companyProfit;
  }, 0) : 0;
  // 预测
  let totalOut = 0, totalIn = 0;
  for (let i = 0; i < weeks; i++) {
    const w = i + 1;
    let inflow = ownedAd;
    let outflow = salaries + rent;
    let note: string[] = [];
    // 项目周成本
    let projCost = 0;
    for (const p of projWeekly) {
      const a = findArtistById(s, p.artistId);
      if (a && !a.rehab && !isTouringNow(s, a)) projCost += p.cost;
    }
    outflow += projCost; if (projCost > 0) note.push('录音制作');
    // 宣传投放
    let promoCost = 0;
    for (const pr of promoPlans) {
      // 越往后热度/收入衰减，投放按每两周减半估算（假设自动收尾）
      const remaining = Math.max(0, 1 - (pr.age + i) / 14);
      const cost = pr.cost * clamp(remaining, 0, 1);
      promoCost += cost;
      const revDecay = Math.pow(pr.kind === 'single' ? 0.84 : 0.9, i + 1);
      inflow += Math.max(0, pr.lastRevenue) * revDecay;
    }
    outflow += promoCost; if (promoCost > 0) note.push('宣传投放');
    // 签约通告（商务分成）
    for (const b of activeBookings) if (i < b.weeksLeft) inflow += b.fee;
    // 巡演
    if (activeTours.length && i < 2) inflow += tourAvgProfit;
    // 电台广告收入 & 利息
    if (cash < 0) { const interest = Math.min(-cash * 0.015, 5000 * scale); outflow += interest; note.push('透支利息'); } // 与引擎一致：周息 1.5% 且设上限
    const net = inflow - outflow;
    cash += net;
    rows.push({ offset: w, year: s.date.year, week: s.date.week, inflow, outflow, net, cash, note: note.join('、') });
    totalOut += outflow; totalIn += inflow;
  }
  if (rows.some((r) => r.cash < 0)) warnings.push('按当前节奏，未来几周现金将转为负数（进入透支，每周计息）——请暂停非必要投放、暂缓新企划或考虑赎买/曲库交易。');
  if (salaries > 0 && rows[0].inflow < salaries + rent) warnings.push('每周固定薪资与租金已高于当前预计收入，注意控制团队规模。');
  if (activeTours.some((t) => t.ticketPrice > t.suggestedPrice * 1.45)) warnings.push('有巡演票价远高于建议价，可能影响上座率与粉圈口碑。');
  return { rows, warnings, committedOut: totalOut, expectedIn: totalIn };
}

/** 职业经理人预测：艺人的 12 周发展规划与风险提示 */
export interface CareerPlanForecast {
  artistId: string;
  advice: { icon: string; text: string; level: 'good' | 'warn' | 'info' }[];
  riskLevel: 'low' | 'mid' | 'high';
  projected: { stress: number; energy: number; happiness: number; fansNext12: number }[];
  nextStep: string;
}

export function forecastCareer(s: GameState, artist: Artist): CareerPlanForecast {
  const advice: { icon: string; text: string; level: 'good' | 'warn' | 'info' }[] = [];
  const autoMode = artist.policy !== 'manual' && s.automation.managerEnabled;
  const inTour = isTouringNow(s, artist);
  const cycle = artist.rehab;
  let stress = artist.stress, energy = artist.energy, happiness = artist.happiness;
  const projected: CareerPlanForecast['projected'] = [];
  const severe = (artist.conditions ?? []).filter((c) => c.tone === 'bad');
  let risk: 'low' | 'mid' | 'high' = 'low';
  if (artist.rehab) {
    advice.push({ icon: '🏥', text: `正在${artist.rehab.label}（剩余 ${artist.rehab.weeksLeft} 周）：期间不排通告、不推进录音，安心恢复。`, level: 'warn' });
    risk = 'mid';
  }
  if (severe.length) {
    advice.push({ icon: '⚠️', text: `存在状态：${severe.map((c) => c.name).join('、')}。${severe.some((c) => ['depression', 'addiction', 'alcohol', 'vocal_damage'].includes(c.id)) ? '建议尽快安排专业治疗，硬撑可能引发更严重的丑闻或取消演出。' : '适当休整即可恢复。'}`, level: 'warn' });
    risk = stress > 72 || severe.some((c) => c.chronic) ? 'high' : 'mid';
  }
  if (stress > 78) { advice.push({ icon: '🔥', text: '压力接近临界点：建议立刻安排休假/心理疏导，并减少通告；高压下容易触发精疲力竭、抑郁甚至成瘾事件。', level: 'warn' }); risk = 'high'; }
  else if (energy < 38) { advice.push({ icon: '🔋', text: '体力偏低：让艺人休整几周（或开启“休整恢复”方针），否则录音进度与现场表现都会打折。', level: 'warn' }); risk = risk === 'high' ? 'high' : 'mid'; }
  if (artist.happiness < 42) advice.push({ icon: '💔', text: '快乐值偏低：检查是否被安排了 TA 不喜欢的企划/通告，或合约待遇偏苛刻；长期低落可能提出赎买合约或被对手挖角。', level: 'warn' });
  if ((artist.fandomRep ?? 55) < 36) advice.push({ icon: '💔', text: '粉圈口碑告急：停止过度“割韭菜”（捆绑/动员/高价票），多安排宠粉互动、高质量作品或限量惊喜来修复。', level: 'warn' });
  if ((artist.publicRep ?? 55) < 38) advice.push({ icon: '📰', text: '公众口碑偏低：多做公益、体面公关与高质量现场，避免丑闻与炒作，否则电台与品牌会保持距离。', level: 'warn' });
  if ((artist.manufactured ?? 0) > 45) advice.push({ icon: '🎭', text: '包装依赖度偏高：人设靠枪手/制作硬撑，随时可能被媒体爆料露馅。让艺人更多参与真实创作、少用枪手，用现场证明实力。', level: 'warn' });
  if (artist.reinvention) {
    const rv = artist.reinvention;
    if (rv.phase === 'preparing') advice.push({ icon: '🦋', text: `转型企划「${rv.archetype}」筹备中（还需 ${rv.weeksLeft} 周）：完成后主攻流派将转为${GENRE_LABEL(rv.targetGenre)}。`, level: 'info' });
    else if (rv.phase === 'awaiting_release') advice.push({ icon: '🦋', text: `转型待验证：尽快以${GENRE_LABEL(rv.targetGenre)}风格推出新作并打进 Top 20，即可完成“转型成功”；久无起色会陷入阵痛。`, level: 'info' });
  }
  const hasRecording = s.projects.some((p) => p.artistId === artist.id && p.status === 'recording');
  const hasFinished = s.projects.some((p) => p.artistId === artist.id && p.status === 'finished' && (p.type === 'single' || !p.releaseId));
  if (hasFinished) advice.push({ icon: '💿', text: '有已完成的作品等待发行：尽快筹备发行（或开启自动发行）以抢占市场窗口。', level: 'info' });
  if (!hasRecording && !hasFinished && !artist.rehab && !inTour) {
    advice.push({ icon: '🎵', text: aloneAdvice(artist), level: 'info' });
  }
  if (inTour) {
    const t = activeTourOf(s, artist);
    if (t) advice.push({ icon: '🎤', text: `巡演「${t.name}」进行中（${t.datesDone}/${t.totalDates} 场，平均评分 ${t.avgRating.toFixed(0)}）：注意体力，巡演期间无法推进录音；实体现场摊位销量大增。`, level: 'info' });
  }
  if (!inTour && !artist.rehab && artist.fame >= 26 && artist.energy > 55 && artist.stress < 55) {
    const last = artist.cooldowns?.['lastTourEndAbs'];
    if (last == null || s.date.absWeek - last > 110) advice.push({ icon: '🎫', text: '目前没有在跑巡演：以 TA 的知名度与体力，可以考虑筹办一轮巡演（俱乐部/剧院/体育馆），既能赚票房又能把路人粉转化为死忠。', level: 'good' });
  }
  if (artist.contract.endAbsWeek - s.date.absWeek < 52 && artist.contract.endAbsWeek > s.date.absWeek) {
    advice.push({ icon: '📝', text: `合约将在约 ${Math.round((artist.contract.endAbsWeek - s.date.absWeek) / 52 * 12)} 个月后到期：留意续约谈判或赎买动向。`, level: 'info' });
  }
  if ((artist.policy === 'manual' || !artist.autoProduce) && s.staff.some((x) => x.role === 'manager' && x.enabled)) {
    advice.push({ icon: '🤖', text: '尚未交给职业经理人自动规划：把方针切到“均衡/冲榜/休整”并开启自动企划，经纪人会按时代与艺人状态自动安排排期、立项与发片节奏。', level: 'info' });
  }
  // 12 周简单推演
  for (let w = 0; w < 12; w++) {
    if (artist.rehab) { stress = clamp(stress - 2.2, 0, 100); energy = clamp(energy + 2, 0, 100); happiness += 0.6; }
    else if (autoMode || artist.assignment === 'rest' || artist.assignment === 'vacation') {
      stress = clamp(stress - (artist.policy === 'hit' ? 0.8 : 2.5), 0, 100); energy = clamp(energy + 2.6, 0, 100); happiness = clamp(happiness + 0.5, 0, 100);
      if (energy > 86) energy = clamp(energy - 1.2, 0, 100);
    } else {
      stress = clamp(stress + 0.8, 0, 100); energy = clamp(energy - 1.4, 0, 100);
    }
    projected.push({ stress: Math.round(stress), energy: Math.round(energy), happiness: Math.round(happiness), fansNext12: Math.round(artist.fans * Math.pow(1 + ((artist.publicRep ?? 55) > 62 ? 0.0015 : 0) + (happiness > 65 ? 0.001 : 0), w + 1)) });
  }
  let nextStep = '保持当前节奏';
  if (artist.rehab) nextStep = `安心完成${artist.rehab.label}`;
  else if (stress > 75 || energy < 28) nextStep = '优先休整恢复（开启“休整恢复”方针或手动休假）';
  else if (severe.length) nextStep = '安排治疗/疗养并暂停高强度工作';
  else if (hasFinished) nextStep = '筹备发行现有作品，配合回归企划打单';
  else if (hasRecording) nextStep = '推进录音项目，同时用低成本渠道维持曝光';
  else if (artist.fame >= 28 && (artist.cooldowns?.['lastTourEndAbs'] == null || s.date.absWeek - artist.cooldowns['lastTourEndAbs'] > 110)) nextStep = '筹办巡演：票房 + 死忠转化 + 带动新作热度';
  else if (artist.policy === 'manual' && s.staff.length) nextStep = '切换为自动方针，让职业经理人代管日常排期';
  else nextStep = artist.policy === 'recover' ? '再休整到压力 < 30、体力 > 75 后切回“均衡发展”' : '开启新企划（单曲/EP/专辑），趁热打铁';
  return { artistId: artist.id, advice, riskLevel: risk, projected, nextStep };
}

function GENRE_LABEL(g: GenreId): string {
  return GENRE_MAP[g]?.name ?? g;
}
function aloneAdvice(a: Artist): string {
  const st = effectiveStats(a);
  if (a.creativity < 28) return '目前没有在录的作品、灵感也偏低：先让 TA 创作/休整几周积累灵感，再开启新企划质量更高。';
  if (a.energy < 45) return '目前没有在录的作品：先休整恢复体力，再开新企划进度与质量都更有保障。';
  if (st.writing >= 55) return '创作力在线且档期空闲：适合开启一张专辑或 EP，把灵感变成代表作。';
  return '档期空闲：建议开启新企划（新人可先发单曲试水，积累热度后再做专辑）。';
}
