/* 冲榜工具箱（年代化手段）：数字多版本 / YouTube 买播放 / 流媒体套利 / 垃圾时段 spin / 渠道压货回购 / 粉丝团购 / 日本特典商法复数购入（无握手券）/ 韩国 사재기
 * 共同规则：花现金换短期销量或流媒体/榜单加成；有被曝光/清算的概率（随使用次数与包装依赖度上升），被抓则加成失效并掉口碑。
 */
import type { GameState } from './types';
import { clamp, type Rng } from './rng';
import { dollarScale } from './eras';
import { news, findArtistById, applySalesBoost, applyStreamBoost } from './releases';
import { japanBaiqiOf } from './regioncharts';
import { bumpRadioRep } from './artists';
import { fraudPolicyFor } from './streaming';

export type ChartToolId = 'late_night_spin' | 'channel_stuffing' | 'fan_bulk' | 'digital_bundle' | 'yt_views' | 'stream_farm' | 'jp_tokuten' | 'kr_sajaegi';

export interface ChartToolDef {
  id: ChartToolId; name: string; icon: string; fromYear: number; toYear?: number; costBase: number; cooldown: number; risk: number; desc: string;
}

export const CHART_TOOLS: ChartToolDef[] = [
  { id: 'late_night_spin', name: '垃圾时段 Spin', icon: '🌙', fromYear: 1965, toYear: 2004, costBase: 4500, cooldown: 2, risk: 0.07, desc: '给深夜/冷门时段电台 DJ 一点“辛苦费”换取额外播放：电台 momentum +0.16、余温 2 周。被 FCC/媒体盯上会吃到 payola 调查（口碑与媒体冷遇）。' },
  { id: 'channel_stuffing', name: '渠道压货回购', icon: '📦', fromYear: 1955, toYear: 2008, costBase: 40000, cooldown: 3, risk: 0.14, desc: '把唱片压给渠道并暗中回购冲首周：销量短期 ×1.28（2 周）。被审计发现则首周成绩作废风险 + 口碑受损；不爆则只是压了一仓库库存（现金消耗）。' },
  { id: 'fan_bulk', name: '粉丝团购', icon: '🛒', fromYear: 1960, costBase: 2500, cooldown: 2, risk: 0.06, desc: '粉丝站组织集中下单：按粉圈口碑与死忠盘给销量 ×1.10~1.24（1 周）。死忠少时效果差；用多了会被嘲“集资冲榜”（风险递增）。' },
  { id: 'digital_bundle', name: '数字多版本', icon: '💽', fromYear: 2005, costBase: 4000, cooldown: 2, risk: 0.05, desc: '同一首歌上线多个数字版本/混音 EP 捆绑：销量 ×1.15~1.22（1 周）。2005+ 有效；2018 年后平台限流，加成减半且风险上升。' },
  { id: 'yt_views', name: 'YouTube 买播放', icon: '▶️', fromYear: 2012, costBase: 12000, cooldown: 3, risk: 0.2, desc: '给 MV 买量：视频播放与流媒体权重短期 ×1.08~1.14（1–2 周），累计 MV 点击大涨。被 YouTube 清理虚假播放则播放清零、不痛不痒掉点口碑。' },
  { id: 'stream_farm', name: '流媒体套利', icon: '🤖', fromYear: 2013, costBase: 15000, cooldown: 4, risk: 0.3, desc: '用机器人农场/歌单农场刷播放：流媒体 ×1.16~1.24（2 周）。平台审计一旦识别，当周流媒体清空、公众口碑 -2.5、粉圈口碑 -1.5；r70：2024-04 起再罚 €10/首/月（约 $10）、编辑歌单封禁 26 周，2025+ AI 清库时代检测再 +10pp。' },
  { id: 'jp_tokuten', name: '日本特典商法·复数购入', icon: '🎌', fromYear: 1985, costBase: 6000, cooldown: 2, risk: 0.08, desc: '初回特典/店头限定/抽选券（无握手券）：日本实销 ×1.35（2 周）、卖气 +2.5。被批“商法过度”时掉点口碑，但日本市场照买不误。' },
  { id: 'kr_sajaegi', name: '韩国 사재기（囤货刷榜）', icon: '🇰🇷', fromYear: 2000, costBase: 20000, cooldown: 5, risk: 0.32, desc: '通过渠道大量囤货制造 Circle 榜高位假象：韩国实销 ×1.65（2 周）。一旦被韩国媒体/歌迷会扒出 사재기，公众口碑 -4、粉圈口碑 -3，加成立即失效并上新闻。' },
];

export function chartToolDef(id: string): ChartToolDef | undefined {
  return CHART_TOOLS.find((x) => x.id === id);
}

/** 某工具对当前年份是否可用 */
export function chartToolAvailable(def: ChartToolDef, year: number): { ok: boolean; reason?: string } {
  if (year < def.fromYear) return { ok: false, reason: `${def.fromYear} 年起才有这种操作` };
  if (def.toYear && year > def.toYear) return { ok: false, reason: `${def.toYear} 年后渠道/规则变化，已失效` };
  return { ok: true };
}

export function chartToolUses(s: GameState, releaseId: string, toolId: string): number {
  return s.chartToolsUsed?.[`${releaseId}:${toolId}`] ?? 0;
}

export function useChartTool(d: GameState, rng: Rng, releaseId: string, toolId: ChartToolId): { ok: boolean; error?: string; message?: string } {
  const rel = d.releases.find((r) => r.id === releaseId);
  if (!rel || !rel.launched) return { ok: false, error: '只能对已发行的作品使用冲榜手段' };
  if (rel.soldCatalog) return { ok: false, error: '作品曲库已出售' };
  const def = chartToolDef(toolId);
  if (!def) return { ok: false, error: '未知的冲榜手段' };
  const year = d.date.year;
  const av = chartToolAvailable(def, year);
  if (!av.ok) return { ok: false, error: av.reason };
  if (toolId === 'digital_bundle' && rel.kind !== 'single') return { ok: false, error: '数字多版本只适用于单曲' };
  if ((toolId === 'yt_views' || toolId === 'stream_farm' || toolId === 'jp_tokuten' || toolId === 'kr_sajaegi') && rel.kind !== 'single' && rel.kind !== 'album') return { ok: false, error: '不适用于该作品类型' };
  const age = d.date.absWeek - rel.releaseAbsWeek;
  if (age > 24) return { ok: false, error: '作品发行超过 24 周，冲榜手段已过窗口期' };
  const last = rel.stuntsUsed?.[`ct:${toolId}`];
  if (last != null && d.date.absWeek - last < def.cooldown) return { ok: false, error: `「${def.name}」还需冷却 ${def.cooldown - (d.date.absWeek - last)} 周` };
  const artist = findArtistById(d, rel.artistId);
  if (!artist) return { ok: false, error: '找不到艺人' };
  const scale = dollarScale(year);
  const key = `${rel.id}:${toolId}`;
  const used = chartToolUses(d, rel.id, toolId);
  const cost = Math.round(def.costBase * scale * (1 + used * 0.35));
  if (d.label.cash < cost) return { ok: false, error: `现金不足：需要 $${cost.toLocaleString()}` };
  d.label.cash -= cost; d.label.totalCosts += cost; rel.totalCost += cost;
  rel.stuntsUsed = { ...(rel.stuntsUsed ?? {}), [`ct:${toolId}`]: d.date.absWeek };
  (d.chartToolsUsed ??= {})[key] = used + 1;
  const fraudPol = fraudPolicyFor(year);
  const pCaught = clamp(def.risk + used * def.risk * 0.85 + ((artist.manufactured ?? 0) / 550) + ((artist.mediaPenaltyWeeks ?? 0) > 0 ? 0.06 : 0) + (toolId === 'stream_farm' ? fraudPol.detectBonus : 0), 0.02, 0.9);
  const caught = rng.chance(pCaught);
  const r01 = rng.range(0, 1);
  let msg = '';
  let newsTitle = '';
  let newsTone: 'good' | 'info' | 'bad' = 'info';

  const fail = (detail: string, pub: number, fan: number) => {
    artist.publicRep = clamp((artist.publicRep ?? 55) - pub, 0, 100);
    artist.fandomRep = clamp((artist.fandomRep ?? 55) - fan, 0, 100);
    news(d, `🚨 ${def.icon} ${def.name}被曝光：${artist.name}《${rel.title}》遭反噬`, 'bad', `${detail}（花费 $${cost.toLocaleString()} 打了水漂）。公众口碑 -${pub}、粉圈口碑 -${fan}。${used + 1 >= 2 ? '同样的手段用多了，圈内早就在盯着。' : ''}`, 'player', '🚨');
    msg = `${def.name}翻车被曝光！${detail}；公众口碑 -${pub}、粉圈口碑 -${fan}。`;
    newsTone = 'bad'; newsTitle = '';
  };

  switch (toolId) {
    case 'late_night_spin': {
      if (caught) { artist.mediaPenaltyWeeks = Math.max(artist.mediaPenaltyWeeks ?? 0, 2); rel.radioMomentum = clamp(rel.radioMomentum * 0.7, 0, 1.25); bumpRadioRep(artist, -2.5); fail('电台被曝收受好处安排垃圾时段播放，监管介入调查', 2.2, 0.8); break; }
      rel.radioMomentum = clamp(rel.radioMomentum + 0.16, 0, 1.25); rel.djSupportWeeks = Math.max(rel.djSupportWeeks ?? 0, 2); rel.heat = clamp(rel.heat + 2, 0, 100); bumpRadioRep(artist, 0.35);
      news(d, `🌙 ${artist.name}《${rel.title}》深夜电台悄然多播了几轮`, 'info', `几张“辛苦费”（$${cost.toLocaleString()}）让垃圾时段的 spin 多了起来：电台 momentum +0.16、DJ 余温 2 周、热度 +2。成功没被盯上。`, 'player', '🌙');
      msg = `垃圾时段 Spin 生效：电台 momentum +0.16、DJ 余温 2 周。`; break;
    }
    case 'channel_stuffing': {
      if (caught) { artist.publicRep = clamp((artist.publicRep ?? 55) - 1.5, 0, 100); rel.heat = clamp(rel.heat - 4, 0, 100); fail('渠道审计发现大量回流唱片指向公司关联账户，首周成绩被打上问号', 1.5, 0.8); break; }
      const mult = rel.kind === 'single' ? 1.28 + r01 * 0.08 : 1.18 + r01 * 0.08;
      applySalesBoost(rel, { weeks: 2, mult, label: '渠道压货回购' });
      rel.heat = clamp(rel.heat + 2, 0, 100);
      news(d, `📦 ${artist.name}《${rel.title}》渠道首批订单异常凶猛`, 'info', `大量唱片被压进渠道并部分由关联账户回购（$${cost.toLocaleString()}）：销量 2 周 ×${mult.toFixed(2)}，首周/次周榜单冲劲十足。只是仓库里还堆着不少货。`, 'player', '📦');
      msg = `渠道压货成功：销量 2 周 ×${mult.toFixed(2)}（花了 $${cost.toLocaleString()}，仓库压力自担）。`; break;
    }
    case 'fan_bulk': {
      if (caught) { artist.fandomRep = clamp((artist.fandomRep ?? 55) - 1.0, 0, 100); fail('粉丝站集资金额与下单地址高度雷同，被路人扒出“集资冲榜”', 0.8, 1.0); break; }
      const diehardIdx = clamp(Math.pow(Math.max(0, artist.diehardFans) / 120000, 0.25), 0.2, 1.4);
      const repIdx = 0.7 + clamp((artist.fandomRep ?? 55) / 100, 0.2, 1.2) * 0.45;
      const mult = clamp(1.04 + 0.12 * diehardIdx * repIdx + r01 * 0.05, 1.04, 1.26);
      applySalesBoost(rel, { weeks: 1, mult, label: '粉丝团购' });
      artist.fandomRep = clamp((artist.fandomRep ?? 55) + 0.4, 0, 100);
      news(d, `🛒 ${artist.name} 粉丝站发起团购冲榜`, 'info', `死忠盘 ${Math.round(artist.diehardFans).toLocaleString()} 人的粉丝站集资集中下单（公司补贴 $${cost.toLocaleString()}）：本周销量 ×${mult.toFixed(2)}，粉圈口碑 +0.4。`, 'player', '🛒');
      msg = `粉丝团购成功：本周销量 ×${mult.toFixed(2)}，粉圈口碑 +0.4。`; break;
    }
    case 'digital_bundle': {
      const late = year >= 2018;
      if (caught) { fail(late ? '平台按新规把多版本捆绑订单合并去重，刷量当场缩水' : '多个数字版本的购买账户高度重合，被榜单审计剔除', 0.6, 0.6); break; }
      const mult = 1 + ((1.15 + r01 * 0.07) - 1) * (late ? 0.5 : 1);
      applySalesBoost(rel, { weeks: 1, mult, label: '数字多版本' });
      rel.heat = clamp(rel.heat + 1.5, 0, 100);
      news(d, `💽 ${artist.name}《${rel.title}》数字多版本上线`, 'info', `同一首歌 4 个数字版本 + 混音 EP 打包上架（$${cost.toLocaleString()}）：本周销量 ×${mult.toFixed(2)}。${late ? '2018 年后 Billboard 对数字捆绑有折算限制，效果已打折。' : '2005 年后数字单曲时代的标准冲榜操作。'}`, 'player', '💽');
      msg = `数字多版本生效：本周销量 ×${mult.toFixed(2)}。`; break;
    }
    case 'yt_views': {
      const views = Math.round((1500000 + r01 * 2500000) * Math.pow(clamp(artist.fame, 5, 100) / 55, 1.1) * scale * 0.6);
      if (caught) { fail('YouTube 识别出异常播放来源并清理，播放量被回滚', 0.8, 0.4); break; }
      rel.totalVideoStreams = (rel.totalVideoStreams ?? 0) + views;
      applyStreamBoost(rel, { weeks: 2, mult: 1.08 + r01 * 0.06, heatBoost: 0.6, label: 'MV 买量' });
      rel.heat = clamp(rel.heat + 2, 0, 100);
      news(d, `▶️ ${artist.name}《${rel.title}》MV 点击一夜暴涨`, 'info', `买了约 ${views.toLocaleString()} 次播放（$${cost.toLocaleString()}）：MV 累计点击大涨，流媒体 2 周 ×1.08~1.14、热度 +2。`, 'player', '▶️');
      msg = `YouTube 买播放成功：新增约 ${views.toLocaleString()} 点击，流媒体 2 周小幅加成。`; break;
    }
    case 'stream_farm': {
      if (caught) {
        artist.publicRep = clamp((artist.publicRep ?? 55) - 2.5, 0, 100); artist.fandomRep = clamp((artist.fandomRep ?? 55) - 1.5, 0, 100); rel.heat = clamp(rel.heat - 4, 0, 100);
        let extra = '';
        if (fraudPol.active) {
          // r70：2024-04 起人工刷流固定 €10/首/月罚金 + 编辑歌单封禁 26 周（2025+ AI 清库时代检测加严）
          const fine = Math.round(fraudPol.feeUsd * scale);
          d.label.cash -= fine; d.label.totalCosts += fine; rel.totalCost += fine;
          const disc = rel.discovery ?? (rel.discovery = {});
          disc.fraudStrikes = (disc.fraudStrikes ?? 0) + 1;
          disc.editorialBanUntilAbsWeek = Math.max(disc.editorialBanUntilAbsWeek ?? 0, d.date.absWeek + fraudPol.banWeeks);
          disc.discoveryMode = false;
          delete disc.discoveryModeOnAbsWeek;
          extra = ` 平台按${year >= 2025 ? ' 2025 年起 AI 清库加严后的新规' : ' 2024-04 新规'}另罚 €10/首/月（约 $${fine.toLocaleString()}），并暂停编辑歌单投稿 / 入选 ${fraudPol.banWeeks} 周、自动关闭 Discovery Mode（累计第 ${disc.fraudStrikes} 次被抓）。`;
        }
        news(d, `🤖 平台审计曝光 ${artist.name}《${rel.title}》流媒体异常`, 'bad', `Spotify/Apple 等平台在周度审计中发现大量来自同一 IP 段的循环播放并予以剔除（$${cost.toLocaleString()} 打水漂）：公众口碑 -2.5、粉圈口碑 -1.5、热度 -4。${extra}`, 'player', '🤖');
        msg = `流媒体套利被平台审计清算：加成失效，公众口碑 -2.5、粉圈口碑 -1.5。${fraudPol.active ? `另罚 $${Math.round(fraudPol.feeUsd * scale).toLocaleString()} 并封禁编辑歌单 ${fraudPol.banWeeks} 周。` : ''}`;
        break;
      }
      applyStreamBoost(rel, { weeks: 2, mult: 1.16 + r01 * 0.08, heatBoost: 1.0, label: '流媒体套利' });
      news(d, `🤖 ${artist.name}《${rel.title}》播放列表“莫名”多了一堆听众`, 'info', `流媒体农场悄悄开工（$${cost.toLocaleString()}）：流媒体 2 周 ×1.16~1.24、热度 +1。希望平台没发现。`, 'player', '🤖');
      msg = `流媒体套利生效：2 周流媒体 ×1.16~1.24。`; break;
    }
    case 'jp_tokuten': {
      if (caught) { artist.japanBaiqi = clamp(japanBaiqiOf(artist) - 1.5, 0, 100); fail('日本媒体批评“商法过度、特典诱导复数购入”，公司被点名', 0.9, 0.6); break; }
      const tb = rel.regionToolBoost ?? { weeksLeft: 0 };
      rel.regionToolBoost = { ...tb, jp: Math.max(tb.weeksLeft > 0 ? tb.jp ?? 1 : 1, 1.35), weeksLeft: Math.max(tb.weeksLeft ?? 0, 2) };
      artist.japanBaiqi = clamp(japanBaiqiOf(artist) + 2.5, 0, 100);
      rel.heat = clamp(rel.heat + 2, 0, 100);
      news(d, `🎌 ${artist.name}《${rel.title}》日本特典商法开动：初回限定 + 店头特典`, 'info', `初回限定盘、店头特典与抽选券（无握手券）陆续放出（$${cost.toLocaleString()}）：日本实销 2 周 ×1.35、卖气 +2.5。日本歌迷为了特典复数购入，Oricon 榜位看涨。`, 'player', '🎌');
      msg = `日本特典商法生效：日本实销 2 周 ×1.35、卖气 +2.5。`; break;
    }
    case 'kr_sajaegi': {
      if (caught) { artist.publicRep = clamp((artist.publicRep ?? 55) - 4, 0, 100); artist.fandomRep = clamp((artist.fandomRep ?? 55) - 3, 0, 100); rel.heat = clamp(rel.heat - 6, 0, 100); rel.regionToolBoost = undefined; news(d, `🇰🇷 韩媒曝光 ${artist.name}《${rel.title}》사재기（囤货刷榜）`, 'bad', `韩国歌迷会与媒体扒出大量未拆封专辑集中流向同一渠道， Circle 榜方介入调查（$${cost.toLocaleString()} 打水漂）：公众口碑 -4、粉圈口碑 -3、热度 -6，韩国榜位将受重创。`, 'player', '🇰🇷'); msg = '사재기 被韩媒扒出：公众口碑 -4、粉圈口碑 -3，加成失效。'; break; }
      const tb = rel.regionToolBoost ?? { weeksLeft: 0 };
      rel.regionToolBoost = { ...tb, kr: Math.max(tb.weeksLeft > 0 ? tb.kr ?? 1 : 1, 1.65), weeksLeft: Math.max(tb.weeksLeft ?? 0, 2) };
      rel.heat = clamp(rel.heat + 3, 0, 100);
      news(d, `🇰🇷 ${artist.name}《${rel.title}》韩国首周订单“爆仓”`, 'info', `渠道端大量备货（$${cost.toLocaleString()}）让 Circle 综合销量榜首周数字非常好看：韩国实销 2 周 ×1.65。不过韩国歌迷的眼睛是雪亮的，사재기 一旦坐实后果严重。`, 'player', '🇰🇷');
      msg = `사재기 生效：韩国实销 2 周 ×1.65（风险 32%+，慎用）。`; break;
    }
    default: return { ok: false, error: '未知的冲榜手段' };
  }
  void newsTitle; void newsTone;
  return { ok: true, message: msg };
}

/** 每周维护：区域工具加成倒计时 */
export function processChartTools(s: GameState): void {
  for (const rel of s.releases) {
    if (rel.regionToolBoost) {
      rel.regionToolBoost.weeksLeft -= 1;
      if (rel.regionToolBoost.weeksLeft <= 0) delete rel.regionToolBoost;
    }
  }
}
