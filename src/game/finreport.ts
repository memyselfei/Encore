/* 详细财报工具：把每周 FinanceReport 转成细项行、写入周历史快照、累计年度台账（多年可查） */
import type { FinanceReport, FinanceWeekLine, FinanceYearLedger, GameState } from './types';

/** 从周财务报告提取细项行（旧存档缺字段时自动用差值兜底，保证各项之和 = 总收入） */
export function weekLineFromReport(rep: FinanceReport): FinanceWeekLine {
  const merch = Math.round(rep.merchRevenue ?? 0);
  const tour = Math.round(rep.tourRevenue ?? 0);
  const fan = Math.round(rep.fanRevenue ?? 0);
  const bookingFee = Math.round(rep.bookingFeeRevenue ?? Math.max(0, rep.bookingRevenue - merch - tour - fan));
  const catalog = Math.round(rep.catalogIncome ?? 0);
  const sales = Math.round(rep.salesRevenue - catalog);
  const streaming = Math.round(rep.streamingRevenue);
  const sponsor = Math.round(rep.sponsorRevenue ?? 0);
  const radioAd = Math.round(rep.radioAdRevenue);
  const sumKnown = sales + catalog + streaming + bookingFee + merch + tour + fan + sponsor + radioAd + Math.round(rep.bookingRevenue - bookingFee - merch - tour - fan);
  const otherRev = Math.round(rep.revenueTotal - sumKnown);
  return {
    sales, streaming, bookingFee, merch, tour, fan, sponsor, radioAd, catalog, otherRev, channelCuts: Math.round(rep.channelCuts ?? 0),
    distribution: Math.round(rep.distributionCost ?? 0), overhead: Math.round(rep.overheadCost ?? 0),
    manufacturing: Math.round(rep.manufacturing), royalties: Math.round(rep.royalties), promotion: Math.round(rep.promotion), production: Math.round(rep.production),
    salaries: Math.round(rep.salaries), rent: Math.round(rep.rent), interest: Math.round(rep.interest), otherCosts: Math.round(rep.otherCosts + (rep.loanPrincipal ?? 0)),
    mgmtRev: Math.round(rep.divisions.management.revenue), mgmtCost: Math.round(rep.divisions.management.costs),
    labelRev: Math.round(rep.divisions.label.revenue), labelCost: Math.round(rep.divisions.label.costs),
    corpRev: Math.round(rep.divisions.corporate.revenue), corpCost: Math.round(rep.divisions.corporate.costs),
  };
}

export function emptyWeekLine(): FinanceWeekLine {
  return { sales: 0, streaming: 0, bookingFee: 0, merch: 0, tour: 0, fan: 0, sponsor: 0, radioAd: 0, catalog: 0, otherRev: 0, channelCuts: 0, distribution: 0, overhead: 0, manufacturing: 0, royalties: 0, promotion: 0, production: 0, salaries: 0, rent: 0, interest: 0, otherCosts: 0, mgmtRev: 0, mgmtCost: 0, labelRev: 0, labelCost: 0, corpRev: 0, corpCost: 0 };
}

export function addWeekLine(a: FinanceWeekLine, b: FinanceWeekLine): FinanceWeekLine {
  const out = { ...a } as any;
  for (const k of Object.keys(emptyWeekLine())) out[k] = ((a as any)[k] ?? 0) + ((b as any)[k] ?? 0);
  return out as FinanceWeekLine;
}

/** 每周调用（在 report 计算完毕、写入 lastWeek 后）：写入周历史细项 + 累计年度台账 */
export function recordFinanceWeekly(s: GameState, rep: FinanceReport): void {
  const line = weekLineFromReport(rep);
  s.finance.history.push({
    absWeek: rep.absWeek, year: rep.year, week: rep.week, cash: Math.round(rep.cashEnd), net: Math.round(rep.net),
    revenue: Math.round(rep.revenueTotal), costs: Math.round(rep.costTotal), lines: line,
  });
  if (s.finance.history.length > 180) s.finance.history.shift();
  const yearly = (s.finance.yearly ??= []);
  let y = yearly.find((x) => x.year === rep.year);
  if (!y) {
    y = { year: rep.year, weeks: 0, revenue: 0, costs: 0, net: 0, cashEnd: 0, lines: emptyWeekLine() };
    yearly.push(y);
    if (yearly.length > 90) yearly.shift();
  }
  y.weeks += 1;
  y.revenue = Math.round(y.revenue + rep.revenueTotal);
  y.costs = Math.round(y.costs + rep.costTotal);
  y.net = Math.round(y.net + rep.net);
  y.cashEnd = Math.round(rep.cashEnd);
  y.lines = addWeekLine(y.lines, line);
}

/** 汇总年度台账为可展示结构（+ 派生字段） */
export interface FinanceSummary {
  label: string;
  weeks: number;
  revenue: number;
  costs: number;
  net: number;
  line: FinanceWeekLine;
  cashStart?: number;
  cashEnd?: number;
}

export function summarizeLine(label: string, weeks: number, line: FinanceWeekLine, revenue: number, costs: number, net: number): FinanceSummary {
  return { label, weeks, revenue, costs, net, line };
}

export function lineTotals(line: FinanceWeekLine): { revItems: { key: string; name: string; value: number; icon: string }[]; costItems: { key: string; name: string; value: number; icon: string }[]; revSum: number; costSum: number } {
  const revItems = [
    { key: 'sales', name: '唱片销售（实体+数字）', value: line.sales, icon: '💿' },
    { key: 'streaming', name: '流媒体收入', value: line.streaming, icon: '🎧' },
    { key: 'bookingFee', name: '商务通告 / 代言分成', value: line.bookingFee, icon: '🤵' },
    { key: 'merch', name: '周边商品分成', value: line.merch, icon: '🧢' },
    { key: 'fan', name: '超级粉丝 / 粉丝众筹分成', value: line.fan ?? 0, icon: '💎' },
    { key: 'tour', name: '巡演票房分成', value: line.tour, icon: '🎫' },
    { key: 'sponsor', name: '巡演 / 项目赞助', value: line.sponsor, icon: '🤝' },
    { key: 'radioAd', name: '自有电台广告', value: line.radioAd, icon: '📡' },
    { key: 'catalog', name: '曲库 / 版权收入（曲库投资 / 并购 / AI 授权）', value: line.catalog, icon: '💼' },
    { key: 'otherRev', name: '其他收入（同步授权等）', value: line.otherRev, icon: '✨' },
  ];
  const costItems = [
    { key: 'manufacturing', name: '制造 / 压片 / 印刷', value: line.manufacturing, icon: '🏭' },
    { key: 'distribution', name: '发行 / 履约 / 版税代收（实体物流与数字分发）', value: line.distribution ?? 0, icon: '🚚' },
    { key: 'overhead', name: '厂牌运营分摊（A&R / 宣发行政 / 法务版权）', value: line.overhead ?? 0, icon: '🏛️' },
    { key: 'production', name: '企划制作 / 录音 / 排练', value: line.production, icon: '🎛️' },
    { key: 'royalties', name: '艺人版税 / 词曲 / 制作分账', value: line.royalties, icon: '📜' },
    { key: 'promotion', name: '宣传投放 / 营销', value: line.promotion, icon: '📣' },
    { key: 'salaries', name: '员工薪资', value: line.salaries, icon: '🧑‍💼' },
    { key: 'rent', name: '办公室租金', value: line.rent, icon: '🏢' },
    { key: 'interest', name: '透支 / 贷款利息', value: line.interest, icon: '🏦' },
    { key: 'otherCosts', name: '其他费用（一次性投入 / 巡演 / 海外 / 并购 / 贷款本金等）', value: line.otherCosts, icon: '📦' },
  ];
  return { revItems, costItems, revSum: revItems.reduce((t, x) => t + x.value, 0), costSum: costItems.reduce((t, x) => t + x.value, 0) };
}
