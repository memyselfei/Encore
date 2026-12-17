/* 多市场榜单配置（下一批重构的基础）：7 市场 + 全球巡演榜的榜单结构、年代口径与纯实销/流媒体规则 */
export type MarketId7 = 'us' | 'uk' | 'europe' | 'japan' | 'korea' | 'latam' | 'anz';

export interface MarketChartSpec {
  market: MarketId7;
  name: string;
  flag: string;
  charts: ('single' | 'album' | 'dvd' | 'combined')[];
  purePhysical?: boolean;     // 日本/韩国：纯实销，不吃下载/流媒体/电台
  hasRadio: boolean;          // 仅美国计电台
  videoStartYear?: number;    // 影像榜开启年份（美/英/欧 1985；日本 1984 VHS/LD）
  notes: string;
}

export const MARKET_CHARTS: MarketChartSpec[] = [
  { market: 'us', name: '美国 Billboard', flag: '🇺🇸', charts: ['single', 'album', 'dvd'], hasRadio: true, videoStartYear: 1985, notes: 'Hot 100（销量+电台+流媒体，年代折算/2026 新规）+ Billboard 200（消费量含 TEA/SEA）+ 影像榜独立。全区唯一计电台。' },
  { market: 'japan', name: '日本 Oricon', flag: '🇯🇵', charts: ['single', 'album', 'dvd'], purePhysical: true, hasRadio: false, videoStartYear: 1984, notes: '纯实体实销：单曲/专辑/影像分开排；数字下载、流媒体、电台均不计。配信空前、卖气与连发企划运作。' },
  { market: 'uk', name: '英国 Official Charts', flag: '🇬🇧', charts: ['single', 'album', 'dvd'], hasRadio: false, videoStartYear: 1985, notes: '销量/下载+流媒体（约 2004 起下载、2014 起音频流、在榜 10 周下滑触发 ACR 折算减半）；不计电台。' },
  { market: 'europe', name: '欧洲大陆 European Charts', flag: '🇪🇺', charts: ['single', 'album', 'dvd'], hasRadio: false, videoStartYear: 1986, notes: '多语言市场：实体占比高，2012–2016 陆续并入流媒体（付费高权重、广告折减、视频低权）；不计电台。' },
  { market: 'korea', name: '韩国 Circle 综合榜', flag: '🇰🇷', charts: ['combined'], purePhysical: true, hasRadio: false, notes: '单曲+EP+专辑合并 1 个榜，纯实体实销；音源/下载/流媒体/电台均不计。粉丝团购、小卡/特典推动。' },
  { market: 'latam', name: '拉丁美洲', flag: '🌎', charts: ['single', 'album'], hasRadio: false, notes: '流媒体主导（广告/视频流权重高、短视频加成），实体与下载占比低；不计电台。' },
  { market: 'anz', name: '澳新（ARIA/RMNZ）', flag: '🌏', charts: ['single', 'album'], hasRadio: false, notes: '约 2014–2015 并入流媒体（付费全权/广告折减）；实体与彩胶稳健；不计电台。' },
];

export const TOUR_CHART_SPEC = { market: 'global' as const, name: '全球巡演票房榜', flag: '🌐', charts: ['tour' as const], notes: '按每周巡演 gross 排名 + 年榜；Era 巡演/独立巡演/隐退 Farewell 巡演同榜。' };

export function marketSpec(market: string): MarketChartSpec | undefined {
  return MARKET_CHARTS.find((m) => m.market === market);
}

export function chartTitleFor(market: MarketId7, kind: 'single' | 'album' | 'dvd' | 'combined', year: number): string {
  const m = marketSpec(market);
  const name = m?.name ?? market;
  if (market === 'us') return kind === 'single' ? 'Hot 100 单曲榜' : kind === 'album' ? 'Billboard 200 专辑榜' : (year < 1997 ? '音乐录像带销量榜（VHS）' : year < 2006 ? '音乐 DVD 销量榜' : year < 2015 ? '音乐 Blu-ray / DVD 榜' : '音乐影像收藏榜');
  if (market === 'japan') return kind === 'single' ? 'Oricon 单曲周榜' : kind === 'album' ? 'Oricon 专辑周榜' : (year < 1999 ? 'Oricon 音乐录像带榜（VHS/LD）' : 'Oricon DVD/蓝光周榜');
  if (market === 'korea') return 'Circle 综合销量榜（单曲+EP+专辑）';
  if (kind === 'dvd') return `${name} · 音乐影像榜`;
  return kind === 'single' ? `${name} · 单曲榜` : `${name} · 专辑榜`;
}

/** 某市场某年的计分口径中文说明（榜单中心顶部规则卡用） */
export function marketFormulaText(market: MarketId7, year: number): string {
  if (market === 'us') return year < 1958 ? '畅销榜时代：按实体单曲销量与点唱机排。' : 'Hot 100：销量 + 电台 + 流媒体按年代折算（1999–2004 电台≈75%；2005 下载；2013 流媒体；2018 分档；2026 新规）；专辑榜按各年代消费量口径。';
  if (market === 'japan' || market === 'korea') return '纯实销口径：只计实体销量，数字下载/流媒体/电台均不计入；必须在当地发行实体版本才进榜。';
  if (market === 'uk') return year < 2004 ? '纯实体销量（+ 后续下载）。无电台成分。' : year < 2014 ? '销量 + 数字下载（流媒体尚未并入）。无电台成分。' : '销量/下载 + 音频流媒体（付费流权重高、广告流折减、视频不计；在榜 10 周后连续下滑触发 ACR 流媒体折算减半）。无电台成分。';
  if (market === 'europe') return year < 2013 ? '实体/数字销量为主（实体占比高），无电台成分。' : '销量/下载 + 流媒体（付费高权重、广告折减、视频低权/不计），实体占比高于美国；无电台成分。';
  if (market === 'latam') return year < 2012 ? '实体/下载 + 少量电台历史数据（已简化不计电台）。' : '流媒体主导（付费+广告流、视频流权重高、短视频加成）+ 少量数字销量；无电台成分。';
  return year < 2014 ? '实体/数字销量为主，无电台成分。' : '销量/下载 + 流媒体（付费全权、广告折减）；无电台成分。';
}

export function totalLocalChartCount(): number {
  return MARKET_CHARTS.reduce((t, m) => t + m.charts.length, 0);
}
