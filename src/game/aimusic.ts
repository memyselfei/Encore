/* r78：AI 音乐与流媒体治理写实（纯函数 + 状态迁移单一事实来源）。
 * 现实时间线（年份粒度，详见 docs/R78_AI_MUSIC.md）：
 *  - 2018：AI 混音 / 母带辅助工具进入商业制作流程（人类主导，不触平台 AI 惩罚）。
 *  - 2023：Suno / Udio 等文字生成音乐爆发；RIAA 2024-06 代表三大起诉（Suno 662 首、Udio 1,670 首）；
 *          Grammy 2023-06 起仅人类作者可报名（AI 素材须非 de minimis）。
 *  - 2024：Spotify 1,000 流年门槛（2024-04）与 AI 清理（一年移除 7,500 万+ 垃圾曲目）；TENNESSEE ELVIS Act（2024-07-01）生效；
 *          加州 AB 2602/1836、纽约 GIL §5-302（2025-01-01）保护声音/数字复制品；Deezer 检测工具 2025-01 投运。
 *  - 2025：Deezer 全 AI 标注（2025-06）；Spotify DDEX AI 披露（2025-09-25）与 7,500 万+ 下架；Deezer 日均全 AI 投稿从 1 万首升至 3–5 万首；
 *          UMG×Udio（2025-10-29）、Warner×Udio（2025-11-19）、Warner×Suno（2025-11-25）和解转授权；ElevenLabs Iconic Voice Marketplace（2025-08）。
 *  - 2026：Deezer 日均全 AI 投稿约 9 万首、峰值 >50%（2026-07）；Spotify AI Credits / AI Persona 徽章（2026-04 / 2026-08）与再移出 5,000 万+ 推荐；
 *          Suno v6（2026-09，授权语料）、Udio 授权平台（UMG/Merlin/Kobalt）；TIDAL 禁全 AI（2026-12-09）、YouTube 全 AI 排除订阅版税（2026-12-04）；
 *          IFPI 全球榜单原则（2026-07-30）与 ARIA 全 AI 排除（2026-08-31）；EU AI Act Art.50 透明度（2026-08-02）；中国《标识办法》（2025-09-01）。
 *  - 2027+：全 AI 剥离主榜/版税池成为常态（延续 2026 规则）。
 * 玩法约束：不追求“一刀切封杀 AI”，而是让降本、质量抽奖、标注/授权合规、平台检测/下架/罚款、榜单/格莱美门槛、
 *  AI 洪流稀释、曲库训练授权交易、未授权侵权诉讼与和解形成可计算的权衡。旧存档所有新字段均可选、懒初始化。 */

import type {
  AiCatalogLicense, AiLawsuitRecord, AiMusicState, Artist, FinanceReport, GameState, Project, Release, ReleaseAiInfo, Track,
} from './types';
import { clamp, type Rng } from './rng';
import { dollarScale } from './eras';

export const AI_ASSIST_FROM_YEAR = 2018;
export const AI_GENERATIVE_FROM_YEAR = 2023;
export const AI_LICENSED_MODEL_FROM_YEAR = 2026;
export const AI_CHART_RULE_FROM_YEAR = 2026;
export const AI_GRAMMY_HUMAN_RULE_FROM_YEAR = 2023;
export const AI_MAX_GENERATIVE_PER_YEAR = 12;
export const AI_MAX_COVERS_PER_YEAR = 8;
export const AI_LAWSUIT_EXPOSURE_THRESHOLD = 8;
export const AI_STATUTORY_PER_WORK = 150_000;

/* ---------------------------------- 模型 / 声音 / 授权交易定义 ---------------------------------- */

export interface AiProjectModelDef {
  id: string;
  name: string;
  icon: string;
  kind: 'assist' | 'cocreate';
  fromYear: number;
  setupBase: number;      // 2020 美元基准 × CPI
  weeklyMult: number;
  progressBoost: number;  // 立即推进的进度百分点
  humanShare: number;
  desc: string;
}

export const AI_PROJECT_MODELS: AiProjectModelDef[] = [
  {
    id: 'assist', name: 'AI 混音 / 母带助手', icon: '🎚️', kind: 'assist', fromYear: AI_ASSIST_FROM_YEAR,
    setupBase: 1800, weeklyMult: 0.78, progressBoost: 0, humanShare: 88,
    desc: 'AI 辅助混音、母带与和声整理（2018+）：一次接入费 $1.8K×CPI，录制周成本 −22%，成品质量 +1；人类贡献 88，属“AI 辅助且真人主导”，不触发平台 AI 惩罚，可正常进榜与参评格莱美。',
  },
  {
    id: 'cocreate', name: '生成式 AI 共创（编曲 / 词曲草案）', icon: '🧬', kind: 'cocreate', fromYear: AI_GENERATIVE_FROM_YEAR,
    setupBase: 3200, weeklyMult: 0.58, progressBoost: 12, humanShare: 65,
    desc: 'AI 生成编曲 / 词曲草案与和声（2023+）：一次接入费 $3.2K×CPI，录制周成本 −42%，立即推进 12pp 进度，成品质量每首随机 −2..+4、抓耳 +0..+2；人类贡献 65，仍按 AI 辅助处理但会小幅刺激高艺术倾向艺人。',
  },
];

export interface AiGenerativeModelDef {
  id: string;
  name: string;
  icon: string;
  fromYear: number;
  route: 'licensed' | 'unlicensed';
  costBase: number;       // 2020 美元基准 × CPI
  qualityMean: number;
  qualityVar: number;
  hookMean: number;
  hookVar: number;
  rightsShare: number;    // 授权模型从流媒体收入抽成
  humanShare: number;
  desc: string;
}

export const AI_GENERATIVE_MODELS: AiGenerativeModelDef[] = [
  {
    id: 'suno', name: 'Suno 式全生成模型', icon: '🎛️', fromYear: 2023, route: 'unlicensed', costBase: 980,
    qualityMean: 64, qualityVar: 20, hookMean: 62, hookVar: 18, rightsShare: 0, humanShare: 12,
    desc: '2023 起文字提示直接出歌：约 $980×CPI/首，质量 44–84 大幅波动；训练语料未授权（RIAA 2024 起诉原型），每首累计 3 点未授权风险，平台检测与诉讼风险高。',
  },
  {
    id: 'udio', name: 'Udio 式高保真生成模型', icon: '🎚️', fromYear: 2024, route: 'unlicensed', costBase: 1450,
    qualityMean: 69, qualityVar: 17, hookMean: 67, hookVar: 15, rightsShare: 0, humanShare: 14,
    desc: '2024 起更高保真生成：约 $1,450×CPI/首，质量 52–86、抓耳 52–82；仍未授权，每首累计 3 点未授权风险；初期质量更高但同样受平台清理。',
  },
  {
    id: 'licensed', name: '授权模型（Suno v6 / Udio 授权版）', icon: '📜', fromYear: AI_LICENSED_MODEL_FROM_YEAR, route: 'licensed', costBase: 2600,
    qualityMean: 77, qualityVar: 12, hookMean: 74, hookVar: 11, rightsShare: 0.10, humanShare: 20,
    desc: '2026 起基于 Warner / BMG / Merlin / Kobalt 等 opt-in 曲库训练的授权模型：约 $2,600×CPI/首，质量 65–89、抓耳 63–85 更稳定；流媒体收入 10% 付版权方；不触发未授权诉讼，但人类贡献仍低（全 AI）。',
  },
];

export interface AiVoiceOptionDef {
  id: 'self' | 'licensed' | 'unlicensed';
  name: string;
  shortName: string;
  icon: string;
  fromYear: number;
  licensed: boolean;
  feeBase: number;
  royaltyShare: number;
  buzz: number;           // 前 8 周声线新鲜度流媒体倍率
  riskPoints: number;     // 创建即累计的未授权风险
  humanShare: number;
  desc: string;
}

export const AI_VOICE_OPTIONS: AiVoiceOptionDef[] = [
  {
    id: 'self', name: '本司艺人声纹（逐项目授权）', shortName: '本司声纹', icon: '🎙️', fromYear: 2023, licensed: true,
    feeBase: 450, royaltyShare: 0, buzz: 1.08, riskPoints: 0, humanShare: 60,
    desc: '用公司已签全约 / 录音约艺人的声纹做 AI 翻唱（参照 SAG-AFTRA 2024 录音守则逐项目同意）：约 $450×CPI，前 8 周流媒体 +8% 新鲜度；标注后 2026 起仍可进榜、可参评奖项。',
  },
  {
    id: 'licensed', name: '授权声音库（ElevenLabs Iconic 式）', shortName: '授权声库', icon: '🎤', fromYear: 2025, licensed: true,
    feeBase: 2200, royaltyShare: 0.15, buzz: 1.14, riskPoints: 0, humanShare: 50,
    desc: '向声音市场取得名人 / 传奇声纹授权（参照 ElevenLabs Iconic Voice Marketplace）：约 $2,200×CPI + 15% 流媒体分成，前 8 周 +14%；标注后 2026 起可进榜，无诉讼风险。',
  },
  {
    id: 'unlicensed', name: '未授权声线克隆（当红 / 已故巨星）', shortName: '未授权克隆', icon: '☠️', fromYear: 2023, licensed: false,
    feeBase: 300, royaltyShare: 0, buzz: 1.38, riskPoints: 5, humanShare: 35,
    desc: '抓取当红或已故巨星声线：前 8 周 +38% 话题爆发，但 2024 起田纳西 ELVIS Act、2025 加州 AB 1836 / 纽约死后 §50-f 生效，平台与遗产迅速下架并累加 5 点诉讼风险；2026 起未授权 AI 翻唱不进主榜。',
  },
];

export interface AiCatalogOfferDef {
  id: string;
  name: string;
  icon: string;
  fromYear: number;
  upfrontPerTrack: number;   // 2020 美元基准 × CPI
  annualPerTrack: number;
  companyShare: number;
  minTracks: number;
  desc: string;
}

export const AI_CATALOG_OFFERS: AiCatalogOfferDef[] = [
  {
    id: 'eleven_kobalt', name: 'ElevenLabs × Kobalt 式训练授权', icon: '🎙️', fromYear: 2025,
    upfrontPerTrack: 650, annualPerTrack: 140, companyShare: 0.50, minTracks: 5,
    desc: '2025 起：声音 / 训练模型仅用清权曲库，出版与录音约 50/50 对等分账；一次性授权费 + 每年生成版税池分成（约 50% 归公司）；高艺术倾向艺人可拒绝 opt-in，不纳入其作品。',
  },
  {
    id: 'spotify_remix', name: 'Spotify × UMG 式粉丝 Remix / 训练授权池', icon: '🎧', fromYear: 2026,
    upfrontPerTrack: 520, annualPerTrack: 230, companyShare: 0.55, minTracks: 8,
    desc: '2026 起：Premium 附加粉丝 AI 翻唱 / Remix + 训练引用；公司拿约 55%，年度经常性收入较高；需参与艺人逐首 opt-in。',
  },
  {
    id: 'suno_license', name: 'Suno × Warner/BMG 式授权模型训练', icon: '🎼', fromYear: 2026,
    upfrontPerTrack: 1100, annualPerTrack: 250, companyShare: 0.52, minTracks: 6,
    desc: '2026 起：和解转授权的生成模型训练 + 输出分成；一次性授权费最高、年度分成稳健；需逐艺人 opt-in。',
  },
  {
    id: 'udio_license', name: 'Udio × UMG/Merlin 式授权蒸馏平台', icon: '🧪', fromYear: 2026,
    upfrontPerTrack: 850, annualPerTrack: 210, companyShare: 0.50, minTracks: 6,
    desc: '2026 起：授权曲库重制 / 蒸馏 + 新订阅平台；一次性与年度均中等；与 Udio 授权路线匹配。',
  },
];

/* ---------------------------------- 年代政策（平台治理 + 版税池稀释） ---------------------------------- */

export interface AiPolicy {
  year: number;
  label: string;
  tier: 'pre' | 'laissez' | 'cleanup' | 'labeling' | 'licensed';
  novelty: number;                 // AI 新鲜度流媒体倍率（未标记时）
  autoLabelWeek: number;           // 未标注作品被平台强制补标的周龄（Infinity = 不检测）
  unlabeledMult: number;           // 查实隐瞒后长期流媒体 / 收入倍率
  licensedMult: number;            // 授权模型 + 主动标注
  unlicensedLabeledMult: number;   // 未授权模型 + 主动标注
  hiddenRemoveWeek: number;        // 隐瞒 AI 被下架周龄
  unlicensedRemoveWeek: number;    // 未授权模型被下架周龄
  voiceUnlicensedRemoveWeek: number; // 未授权声线克隆被下架周龄
  fine: number;                    // 隐瞒被检测时一次性罚款（当年美元）
  removeFine: number;              // 下架时一次性罚款（当年美元）
  floodFactor: number;             // AI 曲目洪流导致的全行业流媒体版税池稀释系数
  chartAllAiAllowed: boolean;      // 全 AI 是否可进官方主榜（IFPI 2026 / ARIA 2026-08）
  note: string;
}

export function aiPolicyFor(yearRaw: number): AiPolicy {
  const year = Number.isFinite(yearRaw) ? Math.floor(yearRaw) : 2023;
  const sc = dollarScale(year);
  const base = {
    year,
    novelty: 1,
    autoLabelWeek: Infinity,
    unlabeledMult: 1,
    licensedMult: 1,
    unlicensedLabeledMult: 1,
    hiddenRemoveWeek: Infinity,
    unlicensedRemoveWeek: Infinity,
    voiceUnlicensedRemoveWeek: Infinity,
    fine: 0,
    removeFine: 0,
    floodFactor: 1,
    chartAllAiAllowed: true,
  };
  if (year < 2023) {
    return { ...base, tier: 'pre', label: '前生成式 AI 时代（2018–2022 仅有 AI 混音 / 母带辅助）',
      note: '生成式 AI 音乐尚未大规模进入流媒体；AI 混音 / 母带辅助（2018+）只降低制作成本与周期，不触发平台 AI 治理。' };
  }
  if (year === 2023) {
    return { ...base, tier: 'laissez', label: '2023：生成式 AI 音乐爆发（无专门平台规则）',
      novelty: 1.10,
      note: 'Suno / Udio 等文字生成歌曲出圈，RIAA 于 2024-06 起诉；2023 年平台尚无专门 AI 标签、检测或下架规则，AI 单曲享 +10% 新鲜度流量；格莱美自 2023-06 起仅人类作者可报名。' };
  }
  if (year === 2024) {
    return { ...base, tier: 'cleanup', label: '2024：平台清理 + 1,000 流门槛（Spotify 2024-04）',
      novelty: 1.04, autoLabelWeek: 2, unlabeledMult: 0.55, licensedMult: 1.0, unlicensedLabeledMult: 0.95,
      voiceUnlicensedRemoveWeek: 6, fine: 0, removeFine: 0, floodFactor: 0.985,
      note: 'Spotify 2024-04 起 1,000 流年门槛；一年移除 7,500 万+ 垃圾曲目；隐藏 AI 约第 3 周被检测并长期降流 ×0.55；未授权声线克隆 2024-07 ELVIS Act 生效后约第 6 周下架；AI 洪流开始稀释版税池（×0.985）。' };
  }
  if (year === 2025) {
    return { ...base, tier: 'labeling', label: '2025：DDEX 标注 + 反垃圾（Spotify 2025-09 / Deezer 标注 2025-06）',
      novelty: 1.0, autoLabelWeek: 1, unlabeledMult: 0.40, licensedMult: 0.98, unlicensedLabeledMult: 0.85,
      hiddenRemoveWeek: 4, unlicensedRemoveWeek: Infinity, voiceUnlicensedRemoveWeek: 3,
      fine: Math.round(120 * sc), removeFine: Math.round(200 * sc), floodFactor: 0.96,
      note: '主动标注可避免隐瞒处罚；未标注约第 2 周被平台补标，长期降流 ×0.40 并罚款；隐瞒 AI 第 4 周下架；未授权声线克隆第 3 周下架；AI 洪流稀释加深（×0.96）。UMG/Warner 与 Udio/Suno 和解转授权。' };
  }
  if (year === 2026) {
    return { ...base, tier: 'licensed', label: '2026：授权验证 / AI Persona / 全 AI 停付与榜单门槛',
      novelty: 1.0, autoLabelWeek: 0, unlabeledMult: 0.30, licensedMult: 0.90, unlicensedLabeledMult: 0.55,
      hiddenRemoveWeek: 2, unlicensedRemoveWeek: 6, voiceUnlicensedRemoveWeek: 1,
      fine: Math.round(300 * sc), removeFine: Math.round(500 * sc), floodFactor: 0.93, chartAllAiAllowed: false,
      note: '主动标注 + 授权模型：流媒体 ×0.90 并付 10% 版权分成，仍可进主榜；未标注当周补标、降流 ×0.30 并罚款，隐瞒 AI 第 2 周下架；未授权模型标注也只能拿 ×0.55、第 6 周下架；未授权声线克隆第 1 周下架；全 AI 不再进 IFPI / ARIA 式主榜；AI 洪流稀释 ×0.93。' };
  }
  return { ...base, tier: 'licensed', label: '2027+：全 AI 剥离主榜与版税池，授权模型成主流',
    novelty: 0.95, autoLabelWeek: 0, unlabeledMult: 0.20, licensedMult: 0.82, unlicensedLabeledMult: 0.35,
    hiddenRemoveWeek: 1, unlicensedRemoveWeek: 3, voiceUnlicensedRemoveWeek: 1,
    fine: Math.round(400 * sc), removeFine: Math.round(600 * sc), floodFactor: 0.915, chartAllAiAllowed: false,
    note: '平台与榜单规则常态化：主动标注 + 授权模型 ×0.82；未授权模型 ×0.35、第 3 周下架；隐瞒 AI 第 1 周下架；全 AI 不进主榜；AI 洪流稀释 ×0.915。' };
}

/** 全行业流媒体版税池被 AI 洪流稀释后的系数（2022 及以前 = 1） */
export function aiFloodPayoutFactor(year: number): number {
  return aiPolicyFor(year).floodFactor;
}

/* ---------------------------------- 懒初始化 / 通用工具 ---------------------------------- */

export function ensureAiMusicState(s: GameState): AiMusicState {
  if (!s.aiMusic) {
    s.aiMusic = { exposure: 0, licenses: [], lawsuits: [], totalTrainingIncome: 0, totalFines: 0, totalAiReleases: 0 };
  }
  if (!Array.isArray(s.aiMusic.licenses)) s.aiMusic.licenses = [];
  if (!Array.isArray(s.aiMusic.lawsuits)) s.aiMusic.lawsuits = [];
  if (!Number.isFinite(s.aiMusic.exposure)) s.aiMusic.exposure = 0;
  if (!Number.isFinite(s.aiMusic.totalTrainingIncome)) s.aiMusic.totalTrainingIncome = 0;
  if (!Number.isFinite(s.aiMusic.totalFines)) s.aiMusic.totalFines = 0;
  return s.aiMusic;
}

function pushAiNews(s: GameState, title: string, text: string, tone: 'good' | 'bad' | 'info' | 'money', icon: string): void {
  if (!Array.isArray(s.news)) s.news = [];
  s.news.unshift({
    id: `nw${s.seq++}`, absWeek: s.date.absWeek, year: s.date.year, week: s.date.week,
    title, text, tone, icon, read: false, category: 'player',
  });
  if (s.news.length > 160) s.news.length = 160;
}

function fmtUsd(n: number): string { return `$${Math.round(n).toLocaleString('en-US')}`; }

export function aiProjectModelById(id: string): AiProjectModelDef | undefined { return AI_PROJECT_MODELS.find((m) => m.id === id); }
export function aiGenerativeModelById(id: string): AiGenerativeModelDef | undefined { return AI_GENERATIVE_MODELS.find((m) => m.id === id); }
export function aiVoiceOptionById(id: string): AiVoiceOptionDef | undefined { return AI_VOICE_OPTIONS.find((v) => v.id === id); }
export function aiCatalogOfferById(id: string): AiCatalogOfferDef | undefined { return AI_CATALOG_OFFERS.find((o) => o.id === id); }

export function aiGenerativeCountThisYear(s: GameState, year?: number): number {
  const y = year ?? s.date.year;
  return s.releases.filter((r) => r.ai?.mode === 'generative' && r.releaseYear === y).length;
}

export function aiCoverCountThisYear(s: GameState, year?: number): number {
  const y = year ?? s.date.year;
  return s.releases.filter((r) => r.ai?.mode === 'voice_cover' && r.releaseYear === y).length;
}

export function releaseUsesUnlicensedAi(r: Pick<Release, 'ai'> | undefined): boolean {
  const a = r?.ai;
  if (!a || a.mode === 'assisted') return false;
  return a.route === 'unlicensed' || !!a.voice && !a.voice.licensed;
}

/** 未授权使用累计风险点；和解后的授权框架保护期内减半 */
export function addAiExposure(s: GameState, points: number): void {
  if (!Number.isFinite(points) || points <= 0) return;
  const st = ensureAiMusicState(s);
  let p = points;
  if ((st.legalShieldUntilAbsWeek ?? 0) > s.date.absWeek) p = Math.ceil(p * 0.5);
  st.exposure = Math.max(0, (st.exposure ?? 0) + p);
}

/* ---------------------------------- 制作辅助报价 / 应用 ---------------------------------- */

export interface AiProjectQuote {
  ok: boolean;
  reason?: string;
  model?: AiProjectModelDef;
  setupFee: number;
  weeklyMult: number;
  weeklySavePct: number;
  progressBoost: number;
  humanShare: number;
}

export function aiProjectQuote(project: Project | undefined | null, modelId: string, year: number): AiProjectQuote {
  const model = aiProjectModelById(modelId);
  const base: AiProjectQuote = { ok: false, setupFee: 0, weeklyMult: 1, weeklySavePct: 0, progressBoost: 0, humanShare: 0 };
  if (!model) return { ...base, reason: '找不到该 AI 制作模型' };
  const sc = dollarScale(year);
  const setupFee = Math.round(model.setupBase * sc / 50) * 50;
  const info: AiProjectQuote = { ...base, model, setupFee, weeklyMult: model.weeklyMult, weeklySavePct: Math.round((1 - model.weeklyMult) * 100), progressBoost: model.progressBoost, humanShare: model.humanShare };
  if (!project) return { ...info, reason: '找不到企划' };
  if (year < model.fromYear) return { ...info, reason: `${model.name} 要到 ${model.fromYear} 年才可用（当前 ${year} 年）` };
  if (project.ai) return { ...info, reason: '该企划已接入 AI 制作辅助，不能重复接入' };
  if (project.status !== 'recording') return { ...info, reason: '只能对正在录制的企划接入 AI 制作辅助' };
  if (project.collection) return { ...info, reason: '曲目合集企划没有录制流程，无法接入 AI 制作辅助（请逐首在单曲企划中使用）' };
  return { ...info, ok: true };
}

export function applyAiProjectAssist(s: GameState, projectId: string, modelId: string): { ok: boolean; error?: string; message?: string; cost?: number; name?: string } {
  const p = s.projects.find((x) => x.id === projectId);
  const q = aiProjectQuote(p, modelId, s.date.year);
  if (!q.ok || !q.model || !p) return { ok: false, error: q.reason ?? '无法接入 AI 制作辅助' };
  if (s.label.cash < q.setupFee) return { ok: false, error: `现金不足以支付 AI 制作接入费 ${fmtUsd(q.setupFee)}（当前 ${fmtUsd(s.label.cash)}）` };
  s.label.cash -= q.setupFee;
  s.label.totalCosts = (s.label.totalCosts ?? 0) + q.setupFee;
  p.totalCost += q.setupFee;
  p.weeklyCost = Math.max(100, Math.round(p.weeklyCost * q.weeklyMult));
  if (q.progressBoost > 0) {
    p.progress = clamp(p.progress + q.progressBoost, 0, 99);
    p.weeksLeft = Math.max(0, Math.ceil(p.weeksTotal - (p.progress / 100) * p.weeksTotal));
  }
  const artist = s.artists.find((a) => a.id === p.artistId);
  p.ai = {
    modelId: q.model.id, modelName: q.model.name, kind: q.model.kind, route: 'licensed',
    humanShare: q.humanShare, appliedAbsWeek: s.date.absWeek, setupFee: q.setupFee, weeklyMult: q.weeklyMult,
  };
  p.notes.push({
    absWeek: s.date.absWeek, year: s.date.year, week: s.date.week,
    text: `🤖 接入 ${q.model.name}：支付接入费 ${fmtUsd(q.setupFee)}，后续录制周成本 ×${q.weeklyMult.toFixed(2)}（−${q.weeklySavePct}%），${q.progressBoost > 0 ? `录制进度立即 +${q.progressBoost}pp，` : ''}成品质量将按模型规则调整；人类贡献估算 ${q.humanShare}%。`,
  });
  if (p.notes.length > 60) p.notes.shift();
  if (artist && q.model.kind === 'cocreate' && (artist.prefs?.artistic ?? 45) >= 70) {
    artist.happiness = clamp((artist.happiness ?? 60) - 2, 0, 100);
  }
  const label = q.model.kind === 'assist' ? 'AI 混音 / 母带辅助' : '生成式 AI 共创';
  pushAiNews(s, `🤖 ${artist?.name ?? '旗下艺人'}《${p.title}》接入${label}`, `${q.model.name} 接入费 ${fmtUsd(q.setupFee)}，录制周成本降至 ${q.weeklyMult * 100 | 0}%${q.progressBoost > 0 ? `，进度立即 +${q.progressBoost}pp` : ''}；人类贡献估算 ${q.humanShare}%。最终作品会标记为 AI 辅助（assisted），不触发平台全 AI 惩罚，仍可进榜与参评格莱美。`, 'info', '🤖');
  return {
    ok: true, cost: q.setupFee,
    message: `已接入 ${q.model.name}：接入费 ${fmtUsd(q.setupFee)}，周成本 ×${q.weeklyMult.toFixed(2)}${q.progressBoost > 0 ? `、进度 +${q.progressBoost}pp` : ''}；成品质量将按模型规则结算。`,
  };
}

export function aiProjectFinalNote(project: Project): string {
  const ai = project.ai;
  if (!ai) return '';
  return ai.kind === 'assist'
    ? `🤖 AI 混音 / 母带辅助结算：全曲质量 +1；人类贡献 ${ai.humanShare}%，属 AI 辅助（assisted）。`
    : `🤖 生成式 AI 共创结算：各曲质量随机 −2..+4、抓耳 +0..+2；人类贡献 ${ai.humanShare}%，仍按 AI 辅助（assisted）处理。`;
}

/** 企划完成时把 AI 制作信息转成作品级元数据（AI 辅助永远人类主导） */
export function releaseAiFromProject(ai: Project['ai']): ReleaseAiInfo | undefined {
  if (!ai) return undefined;
  return {
    mode: 'assisted', modelId: ai.modelId, modelName: ai.modelName, route: ai.route,
    disclosure: true, humanShare: clamp(ai.humanShare, 0, 100), rightsShare: 0,
  };
}

/* ---------------------------------- 生成式单曲 / AI 翻唱报价 ---------------------------------- */

export interface AiGenerativeQuote {
  ok: boolean;
  reason?: string;
  model?: AiGenerativeModelDef;
  cost: number;
  generatedThisYear: number;
  remaining: number;
  riskPoints: number;
  rightsShare: number;
  qualityMin: number;
  qualityMax: number;
  hookMin: number;
  hookMax: number;
}

export function aiGenerativeQuote(s: GameState, artistId: string, modelId: string): AiGenerativeQuote {
  const year = s.date.year;
  const model = aiGenerativeModelById(modelId);
  const base: AiGenerativeQuote = { ok: false, cost: 0, generatedThisYear: aiGenerativeCountThisYear(s), remaining: 0, riskPoints: 0, rightsShare: 0, qualityMin: 0, qualityMax: 0, hookMin: 0, hookMax: 0 };
  if (!model) return { ...base, reason: '找不到该生成模型' };
  const sc = dollarScale(year);
  const cost = Math.round(model.costBase * sc / 50) * 50;
  const counted = aiGenerativeCountThisYear(s);
  const info: AiGenerativeQuote = {
    ...base, model, cost, generatedThisYear: counted, remaining: Math.max(0, AI_MAX_GENERATIVE_PER_YEAR - counted),
    riskPoints: model.route === 'unlicensed' ? 3 : 0, rightsShare: model.rightsShare,
    qualityMin: clamp(Math.round(model.qualityMean - model.qualityVar), 0, 100), qualityMax: clamp(Math.round(model.qualityMean + model.qualityVar), 0, 100),
    hookMin: clamp(Math.round(model.hookMean - model.hookVar), 0, 100), hookMax: clamp(Math.round(model.hookMean + model.hookVar), 0, 100),
  };
  const artist = s.artists.find((a) => a.id === artistId);
  if (!artist) return { ...info, reason: '找不到该艺人' };
  if (year < AI_GENERATIVE_FROM_YEAR) return { ...info, reason: `生成式 AI 音乐要到 ${AI_GENERATIVE_FROM_YEAR} 年才出现（Suno / Udio 爆发）` };
  if (year < model.fromYear) return { ...info, reason: `${model.name} 要到 ${model.fromYear} 年才可用` };
  if (artist.contract?.type === 'management') return { ...info, reason: '经纪约艺人没有唱片发行权，不能发行 AI 单曲' };
  if (counted >= AI_MAX_GENERATIVE_PER_YEAR) return { ...info, reason: `本年度 AI 生成单曲已达上限 ${AI_MAX_GENERATIVE_PER_YEAR} 首（平台反 spam / 投稿配额）` };
  if (model.route === 'unlicensed' && (ensureAiMusicState(s).unlicensedBanUntilAbsWeek ?? 0) > s.date.absWeek) {
    return { ...info, reason: `未授权 AI 禁令期至第 ${ensureAiMusicState(s).unlicensedBanUntilAbsWeek} 周：败诉后 52 周内不得再发行未授权 AI 作品` };
  }
  if (s.label.cash < cost) return { ...info, reason: `现金不足以支付生成成本 ${fmtUsd(cost)}（当前 ${fmtUsd(s.label.cash)}）` };
  return { ...info, ok: true };
}

export interface AiCoverQuote {
  ok: boolean;
  reason?: string;
  voice?: AiVoiceOptionDef;
  cost: number;
  coversThisYear: number;
  remaining: number;
  sourceTitle: string;
  sourceQuality: number;
  sourceHook: number;
  qualityMin: number;
  qualityMax: number;
  riskPoints: number;
  royaltyShare: number;
  humanShare: number;
  licensed: boolean;
}

export interface AiCoverSourceInfo {
  release: Release;
  title: string;
  year: number;
  quality: number;
  hook: number;
  tracks: number;
}

/** 可作为 AI 翻唱素材的本公司已上线作品（原始人声 / AI 辅助作品；不含全 AI 作品 / 翻唱 / 特别版本 / 已售曲库） */
export function aiCoverSourceInfo(s: GameState, releaseId: string): AiCoverSourceInfo | null {
  const rel = s.releases.find((r) => r.id === releaseId);
  if (!rel || !rel.launched || rel.soldCatalog) return null;
  if (rel.editionType || rel.compilation || rel.category === 'dvd' || rel.category === 'live' || rel.category === 'remix') return null;
  if (rel.ai && (rel.ai.mode === 'generative' || rel.ai.mode === 'voice_cover')) return null;
  const project = s.projects.find((p) => p.id === rel.projectId);
  const track = project?.tracks.find((t) => t.id === rel.trackIds?.[0]);
  let quality = track?.quality ?? 64;
  let hook = track?.hook ?? 63;
  if (rel.kind === 'album' && project && project.tracks.length > 0) {
    quality = project.tracks.reduce((t, x) => t + x.quality, 0) / project.tracks.length;
    hook = project.tracks.reduce((t, x) => t + x.hook, 0) / project.tracks.length;
  }
  return { release: rel, title: rel.title, year: rel.releaseYear, quality, hook, tracks: rel.kind === 'album' ? Math.max(1, project?.tracks.length ?? rel.trackIds.length) : 1 };
}

export function aiCoverSources(s: GameState, artistId: string): AiCoverSourceInfo[] {
  return s.releases
    .filter((r) => r.artistId === artistId)
    .map((r) => aiCoverSourceInfo(s, r.id))
    .filter((x): x is AiCoverSourceInfo => !!x)
    .sort((a, b) => b.year - a.year || b.quality - a.quality);
}

export function aiCoverQuote(s: GameState, artistId: string, sourceReleaseId: string, voiceId: string): AiCoverQuote {
  const year = s.date.year;
  const voice = aiVoiceOptionById(voiceId);
  const empty: AiCoverQuote = { ok: false, cost: 0, coversThisYear: aiCoverCountThisYear(s), remaining: 0, sourceTitle: '', sourceQuality: 0, sourceHook: 0, qualityMin: 0, qualityMax: 0, riskPoints: 0, royaltyShare: 0, humanShare: 0, licensed: false };
  if (!voice) return { ...empty, reason: '找不到该声音授权选项' };
  const sc = dollarScale(year);
  const cost = Math.round(voice.feeBase * sc / 50) * 50;
  const counted = aiCoverCountThisYear(s);
  const src = aiCoverSourceInfo(s, sourceReleaseId);
  const artist = s.artists.find((a) => a.id === artistId);
  const qBoost = voice.id === 'unlicensed' ? 3 : voice.id === 'licensed' ? 1 : 0;
  const hBoost = voice.id === 'unlicensed' ? 2 : voice.id === 'licensed' ? 1 : 0;
  const info: AiCoverQuote = {
    ...empty, voice, cost, coversThisYear: counted, remaining: Math.max(0, AI_MAX_COVERS_PER_YEAR - counted),
    sourceTitle: src?.title ?? '', sourceQuality: Math.round(src?.quality ?? 0), sourceHook: Math.round(src?.hook ?? 0),
    qualityMin: clamp(Math.round((src?.quality ?? 64) + qBoost - 6), 0, 100), qualityMax: clamp(Math.round((src?.quality ?? 64) + qBoost + 6), 0, 100),
    riskPoints: voice.riskPoints, royaltyShare: voice.royaltyShare, humanShare: voice.humanShare, licensed: voice.licensed,
  };
  if (year < AI_GENERATIVE_FROM_YEAR) return { ...info, reason: `AI 翻唱 / 声音克隆要到 ${AI_GENERATIVE_FROM_YEAR} 年才出现` };
  if (year < voice.fromYear) return { ...info, reason: `${voice.name} 要到 ${voice.fromYear} 年才可用` };
  if (!artist) return { ...info, reason: '找不到艺人' };
  if (artist.contract?.type === 'management') return { ...info, reason: '经纪约艺人没有唱片发行权，不能发行 AI 翻唱' };
  if (!src) return { ...info, reason: '请选择一首本公司已上线、非全 AI 的原创 / AI 辅助作品作为翻唱底本（不含精选 / 现场 / 混音 / 特别版本 / 已售曲库）' };
  if (src.release.artistId !== artistId) return { ...info, reason: '只能翻唱该艺人自己的已上线作品（确保词曲与母带清权）' };
  if (counted >= AI_MAX_COVERS_PER_YEAR) return { ...info, reason: `本年度 AI 翻唱已达上限 ${AI_MAX_COVERS_PER_YEAR} 首` };
  const same = s.releases.some((r) => r.ai?.mode === 'voice_cover' && r.ai.sourceReleaseId === sourceReleaseId && r.ai.voice?.kind === voice.id && r.releaseYear === year);
  if (same) return { ...info, reason: `${year} 年已用「${voice.shortName}」翻唱过《${src.title}》，同底本同声线每年限 1 首` };
  if (!voice.licensed && (ensureAiMusicState(s).unlicensedBanUntilAbsWeek ?? 0) > s.date.absWeek) {
    return { ...info, reason: `未授权 AI 禁令期至第 ${ensureAiMusicState(s).unlicensedBanUntilAbsWeek} 周：败诉后 52 周内不得再发行未授权声音克隆` };
  }
  if (s.label.cash < cost) return { ...info, reason: `现金不足以支付 AI 翻唱制作费 ${fmtUsd(cost)}（当前 ${fmtUsd(s.label.cash)}）` };
  return { ...info, ok: true };
}

/* ---------------------------------- 榜单 / 格莱美资格 ---------------------------------- */

/**
 * 官方主榜资格（r78）：
 *  - AI 辅助（assisted）：人类主导，始终可进榜；
 *  - 2026 起（IFPI 2026-07 全球原则 / ARIA 2026-08-31）：全 AI 生成（generative）与未授权 AI 翻唱不进主榜；
 *    只有“实质人类作者贡献（humanShare ≥ 50）+ 授权模型 / 授权声线 + 主动标注”的 AI 主导作品可获例外。
 */
export function aiChartEligible(info: ReleaseAiInfo | undefined | null, year: number): boolean {
  if (!info || info.mode === 'assisted') return true;
  if (year < AI_CHART_RULE_FROM_YEAR) return true;
  if (year >= 2027 && info.mode === 'voice_cover' && !info.voice?.licensed) return false;
  if (!info.disclosure) return false;
  if (info.humanShare < 50) return false;
  if (info.mode === 'generative') return info.route === 'licensed';
  if (info.mode === 'voice_cover') return !!info.voice?.licensed;
  return false;
}

/**
 * 格莱美 / 学院奖资格（r78）：2023-06 起仅人类创作者可报名；AI 素材须人类贡献“有意义且超过 de minimis”。
 *  - AI 辅助（assisted）：人类贡献 ≥ 60 可报名；
 *  - 全 AI 生成（generative）与仿声 / 翻唱（voice_cover）：不具格莱美报名资格（无人类表演 / 词曲主体）。
 */
export function aiGrammyEligible(info: ReleaseAiInfo | undefined | null, year: number): boolean {
  if (!info) return true;
  if (year < AI_GRAMMY_HUMAN_RULE_FROM_YEAR) return true;
  if (info.mode === 'assisted') return info.humanShare >= 60;
  return false;
}

/* ---------------------------------- 周结算：平台检测 / 强制标注 / 下架 / 罚款 ---------------------------------- */

export interface AiWeekOutcome {
  streamMult: number;
  revenueMult: number;
  fine: number;
  flaggedNow: boolean;
  removedNow: boolean;
  autoLabeledNow: boolean;
  action: string;
}

function penalizeArtist(artist: Artist | undefined, publicDelta: number, fandomDelta: number, happyDelta: number = 0): void {
  if (!artist) return;
  artist.publicRep = clamp((artist.publicRep ?? 55) + publicDelta, 0, 100);
  artist.fandomRep = clamp((artist.fandomRep ?? 55) + fandomDelta, 0, 100);
  if (happyDelta) artist.happiness = clamp((artist.happiness ?? 60) + happyDelta, 0, 100);
}

/**
 * 每周处理一首带 Release.ai 的作品（在 processReleaseWeek 内、流媒体结算之前调用）：
 *  - AI 辅助：直接返回 1/1，无平台治理动作；
 *  - 全 AI / AI 翻唱：平台补标、隐瞒检测、下架、罚款、累计风险点、口碑反噬；返回本周流量 / 收入倍率。
 * 幂等于状态字段（flagged / autoLabeled / removed），同一次违规不会重复罚款。
 */
export function evaluateAiReleaseWeek(s: GameState, release: Release, year: number, wk: number): AiWeekOutcome {
  const neutral: AiWeekOutcome = { streamMult: 1, revenueMult: 1, fine: 0, flaggedNow: false, removedNow: false, autoLabeledNow: false, action: '' };
  const info = release.ai;
  if (!info || info.mode === 'assisted') return neutral;
  const policy = aiPolicyFor(year);
  const st = ensureAiMusicState(s);
  const artist = s.artists.find((a) => a.id === release.artistId);
  if (info.removed) {
    info.lastAction = info.lastAction || '已下架';
    return { ...neutral, streamMult: 0, revenueMult: 0, action: info.lastAction };
  }
  const age = Math.max(0, Math.floor(wk));
  const unlicensedModel = info.route === 'unlicensed';
  const voiceUnlicensed = !!info.voice && !info.voice.licensed;
  const unlicensed = unlicensedModel || voiceUnlicensed;
  let fine = 0;
  let flaggedNow = false;
  let removedNow = false;
  let autoLabeledNow = false;
  const notes: string[] = [];

  // 1) 隐瞒 AI 被检测 / 强制补标
  const hidden = !info.disclosure;
  if (hidden && !info.autoLabeled && Number.isFinite(policy.autoLabelWeek) && age >= policy.autoLabelWeek) {
    info.autoLabeled = true;
    info.flagged = true;
    info.detectedAbsWeek = s.date.absWeek;
    flaggedNow = true;
    autoLabeledNow = true;
    fine += policy.fine;
    addAiExposure(s, unlicensed ? 2 : 1);
    notes.push(`平台检测到未标注 AI（DDEX / AI Credits 强制补标），罚款 ${fmtUsd(policy.fine)}，流媒体降至 ×${policy.unlabeledMult.toFixed(2)}`);
    penalizeArtist(artist, unlicensed ? -1.8 : -1.0, unlicensed ? -1.0 : -0.6);
    pushAiNews(s, `🚨 AI 检测：${artist?.name ?? '旗下艺人'}《${release.title}》未标注被平台补标`,
      `2026 年前后平台以元数据 / 听感 / 举报 / 检测器识别未披露 AI：一次罚款 ${fmtUsd(policy.fine)}，推荐与流媒体降至 ×${policy.unlabeledMult.toFixed(2)}${unlicensed ? '，并累计未授权风险 +1（声音/模型侵权）' : ''}；后续如继续违规将被下架。`, 'bad', '🚨');
  }

  // 2) 下架判定（隐瞒 AI / 未授权模型 / 未授权声线克隆）
  if (!info.removed) {
    let removeReason = '';
    if (!info.disclosure && Number.isFinite(policy.hiddenRemoveWeek) && age >= policy.hiddenRemoveWeek) removeReason = '隐瞒 AI 内容被平台清理';
    if (unlicensedModel && Number.isFinite(policy.unlicensedRemoveWeek) && age >= policy.unlicensedRemoveWeek) removeReason = '未授权模型训练 / 生成被版权方投诉下架';
    if (voiceUnlicensed && Number.isFinite(policy.voiceUnlicensedRemoveWeek) && age >= policy.voiceUnlicensedRemoveWeek) removeReason = '未授权声音克隆被下架（ELVIS Act / AB 1836 / 平台声纹检测）';
    if (removeReason) {
      info.removed = true;
      info.removedAbsWeek = s.date.absWeek;
      info.strikes = (info.strikes ?? 0) + 1;
      removedNow = true;
      fine += policy.removeFine;
      addAiExposure(s, unlicensed ? 3 : 1);
      notes.push(`${removeReason}：作品下架、停止结算，罚款 ${fmtUsd(policy.removeFine)}${unlicensed ? '，未授权风险 +3' : ''}`);
      if (voiceUnlicensed) {
        addAiExposure(s, 2); // 声音人格权独立风险（ELVIS Act / 纽约 §50-f）
        penalizeArtist(artist, -2.4, -1.6, -3);
        notes.push('未授权声音克隆触及声音人格权 / 公开权（ELVIS Act、加州 AB 1836、纽约死后 §50-f）');
      } else {
        penalizeArtist(artist, -1.6, -1.0);
      }
      pushAiNews(s, `⛔ AI 下架：${artist?.name ?? '旗下艺人'}《${release.title}》被平台移除`,
        `${removeReason}：作品从第 ${s.date.absWeek} 周起下架停付，追加罚款 ${fmtUsd(policy.removeFine)}；${unlicensed ? '未授权路线继续累计诉讼风险点，并可能引发版权方 / 遗产诉讼。' : '建议后续使用授权模型并主动标注。'}`, 'bad', '⛔');
    }
  }

  // 3) 本周流媒体 / 收入倍率
  let mult: number;
  if (hidden && info.autoLabeled) mult = policy.unlabeledMult;
  else if (unlicensed) mult = policy.unlicensedLabeledMult;
  else mult = policy.licensedMult;

  let buzzMult = 1;
  if (info.mode === 'voice_cover' && info.buzz && info.buzz > 1 && age < 8) {
    buzzMult = 1 + (info.buzz - 1) * (1 - age / 8);
  }
  const novelty = info.autoLabeled ? 1 : policy.novelty;
  info.finesPaid = (info.finesPaid ?? 0) + fine;
  st.totalFines = (st.totalFines ?? 0) + fine;
  const actionParts: string[] = [];
  if (info.lastAction) actionParts.push(info.lastAction);
  if (notes.length) actionParts.push(notes.join('；'));
  if (actionParts.length) info.lastAction = actionParts[actionParts.length - 1];
  if (info.removed) {
    return { streamMult: 0, revenueMult: 0, fine, flaggedNow, removedNow, autoLabeledNow, action: info.lastAction ?? '已下架' };
  }
  const streamMult = novelty * mult * buzzMult;
  const revenueMult = streamMult * (1 - clamp(info.rightsShare ?? 0, 0, 0.5));
  return { streamMult, revenueMult, fine, flaggedNow, removedNow, autoLabeledNow, action: info.lastAction ?? '' };
}

/* ---------------------------------- 训练曲库授权交易 ---------------------------------- */

export interface AiCatalogDealPreview {
  ok: boolean;
  reason?: string;
  offer?: AiCatalogOfferDef;
  alreadySigned: boolean;
  eligibleArtists: { id: string; name: string; trackCount: number }[];
  refusedArtists: { id: string; name: string; reason: string }[];
  trackCount: number;
  upfrontGross: number;
  companyUpfront: number;
  annualRoyalty: number;
  minTracks: number;
}

/** 艺人是否愿意 opt-in AI 训练授权：仅全约 / 录音约（公司拥有母带）且艺术倾向 < 75 */
export function aiOptInRefusal(artist: Artist): string | null {
  const t = artist.contract?.type;
  if (t !== 'full360' && t !== 'recording' && t !== 'indentured') return '非公司母带（仅全约 / 录音约 / 卖身契可授权）';
  // r95（论坛进修 · AI 条款）：卖身契已把 AI 训练/声纹合成权一并让渡给公司，连艺术倾向 ≥75 的艺人也不能拒绝 opt-in
  if (t === 'indentured') return null;
  if ((artist.prefs?.artistic ?? 45) >= 75) return '艺术倾向 ≥75，拒绝 AI 训练 opt-in';
  return null;
}

/** 艺人可纳入 AI 训练 / 声音授权的已上线曲目数（按企划去重，不含全 AI 生成 / AI 翻唱 / 已售曲库 / 特别版本 / 精选 / 影像） */
export function aiCatalogTrackCount(s: GameState, artistId: string): number {
  const byProject = new Map<string, number>();
  for (const r of s.releases) {
    if (r.artistId !== artistId || !r.launched || r.soldCatalog) continue;
    if (r.editionType || r.compilation || r.category === 'dvd') continue;
    if (r.ai && (r.ai.mode === 'generative' || r.ai.mode === 'voice_cover')) continue;
    const key = r.projectId || r.id;
    const proj = s.projects.find((p) => p.id === r.projectId);
    const cnt = Math.max(1, r.trackIds?.length ?? 1, proj?.tracks?.length ?? 1);
    byProject.set(key, Math.max(byProject.get(key) ?? 0, cnt));
  }
  let total = 0;
  for (const n of byProject.values()) total += n;
  return total;
}

export function aiCatalogDealPreview(s: GameState, offerId: string): AiCatalogDealPreview {
  const offer = aiCatalogOfferById(offerId);
  const empty: AiCatalogDealPreview = { ok: false, alreadySigned: false, eligibleArtists: [], refusedArtists: [], trackCount: 0, upfrontGross: 0, companyUpfront: 0, annualRoyalty: 0, minTracks: 0 };
  if (!offer) return { ...empty, reason: '找不到该 AI 授权交易' };
  const st = ensureAiMusicState(s);
  const alreadySigned = st.licenses.some((l) => l.offerId === offer.id);
  const year = s.date.year;
  const sc = dollarScale(year);
  const eligibleArtists: AiCatalogDealPreview['eligibleArtists'] = [];
  const refusedArtists: AiCatalogDealPreview['refusedArtists'] = [];
  for (const a of s.artists) {
    const count = aiCatalogTrackCount(s, a.id);
    const refusal = aiOptInRefusal(a);
    if (refusal) {
      // 只列出“本来有曲目但因 opt-in 拒绝 / 非全约”的艺人，避免列表过长：仍限制最多 12 条
      if (count > 0 && (a.contract?.type === 'full360' || a.contract?.type === 'recording' || a.contract?.type === 'indentured')) {
        refusedArtists.push({ id: a.id, name: a.name, reason: refusal });
      }
      continue;
    }
    if (count > 0) eligibleArtists.push({ id: a.id, name: a.name, trackCount: count });
  }
  const trackCount = eligibleArtists.reduce((t, x) => t + x.trackCount, 0);
  const upfrontGross = Math.round((trackCount * offer.upfrontPerTrack * sc) / 100) * 100;
  const companyUpfront = Math.round(upfrontGross * offer.companyShare);
  const annualRoyalty = Math.round(trackCount * offer.annualPerTrack * sc * offer.companyShare);
  const info: AiCatalogDealPreview = { ...empty, offer, alreadySigned, eligibleArtists, refusedArtists, trackCount, upfrontGross, companyUpfront, annualRoyalty, minTracks: offer.minTracks };
  if (alreadySigned) return { ...info, reason: '已签署该 AI 授权交易（每项交易限签一次）' };
  if (year < offer.fromYear) return { ...info, reason: `该交易要到 ${offer.fromYear} 年才出现（当前 ${year} 年）` };
  if (eligibleArtists.length === 0 || trackCount === 0) return { ...info, reason: '没有可授权的曲目：需全约 / 录音约艺人同意 opt-in 且已有已上线的人工作品 / AI 辅助作品' };
  if (trackCount < offer.minTracks) return { ...info, reason: `可授权曲目不足：至少 ${offer.minTracks} 首（当前 ${trackCount} 首）` };
  return { ...info, ok: true };
}

/* ---------------------------------- 诉讼 / 和解 ---------------------------------- */

export function pendingAiLawsuit(s: GameState): AiLawsuitRecord | undefined {
  const st = s.aiMusic;
  return st?.lawsuits?.find((l) => l.status === 'pending');
}

export function aiLawsuitFightOutcome(seed: number, rec: Pick<AiLawsuitRecord, 'filedAbsWeek' | 'claims' | 'year' | 'maxStatutory'>): { win: boolean; roll: number; damages: number } {
  const sd = Number.isFinite(seed) ? Math.abs(Math.floor(seed)) : 1;
  const roll = (sd * 31 + (rec.filedAbsWeek ?? 0) * 17 + (rec.claims ?? 0) * 7 + (rec.year ?? 2024) * 13) % 100;
  const win = roll < 18;
  const damages = win ? 0 : Math.round((rec.maxStatutory ?? 0) * 0.22);
  return { win, roll, damages };
}

/**
 * 周结算：训练授权年度分成到账；未授权风险点达到阈值时由版权方 / 遗产 / 集体管理组织提起诉讼。
 * 只改 report（随周终现金结算）与 AI 状态，不直接改现金；返回无。
 */
export function processAiMusicWeek(s: GameState, report: FinanceReport, absWeek: number): void {
  const st = ensureAiMusicState(s);
  // 1) 训练 / 声音 / 生成授权年度版税池分成（每满 52 周）
  for (const lic of st.licenses) {
    let guard = 0;
    const start = lic.lastPaidAbsWeek ?? lic.signedAbsWeek;
    let last = start;
    while (absWeek - last >= 52 && guard < 4) {
      last += 52;
      guard++;
      const amt = Math.max(0, Math.round(lic.annualRoyalty));
      if (amt <= 0) continue;
      lic.lastPaidAbsWeek = last;
      lic.payments = (lic.payments ?? 0) + amt;
      st.totalTrainingIncome = (st.totalTrainingIncome ?? 0) + amt;
      report.catalogIncome = (report.catalogIncome ?? 0) + amt;
      report.salesRevenue += amt;
      report.revenueTotal += amt;
      report.divisions.label.revenue += amt;
      pushAiNews(s, `🤖 AI 授权年度分成到账：${lic.icon} ${lic.name}`, `训练 / 声音 / 生成授权第 ${lic.payments && lic.annualRoyalty > 0 ? Math.round(lic.payments / lic.annualRoyalty) : 1} 年分成到账 ${fmtUsd(amt)}（计入曲库授权收入 catalogIncome）。已签 ${lic.trackCount} 首曲目、公司分成 ${Math.round(lic.companyShare * 100)}%；累计已收 ${fmtUsd(lic.payments)}。`, 'money', '🤖');
    }
  }
  // 2) 未授权风险 → 侵权诉讼（2024 起，达到阈值且无待处理案件）
  const pending = st.lawsuits.find((l) => l.status === 'pending');
  if (!pending && s.date.year >= 2024 && (st.exposure ?? 0) >= AI_LAWSUIT_EXPOSURE_THRESHOLD) {
    const unlicensed = s.releases.filter((r) => r.ai && r.ai.mode !== 'assisted' && releaseUsesUnlicensedAi(r));
    if (unlicensed.length > 0) {
      const sc = dollarScale(s.date.year);
      const claims = Math.max(1, unlicensed.length) * 12; // 模型训练语料 + 声音 / 作品侵权的代表作品数
      const maxStatutory = claims * AI_STATUTORY_PER_WORK;
      const settlementOffer = Math.round((maxStatutory * 0.04 * sc) / 1000) * 1000;
      const rec: AiLawsuitRecord = {
        id: `ail${s.seq++}`, filedAbsWeek: absWeek, year: s.date.year, claims, maxStatutory, settlementOffer,
        status: 'pending', releaseIds: unlicensed.map((r) => r.id), titles: unlicensed.slice(0, 5).map((r) => r.title),
      };
      st.lawsuits.push(rec);
      st.exposure = 0;
      pushAiNews(s, `⚖️ AI 音乐侵权诉讼：版权方 / 声音权利人起诉本公司（${claims} 件作品）`,
        `累计未授权风险点达到阈值：原告主张 ${claims} 件作品（含 ${unlicensed.length} 首未授权 AI 发行对应的训练 / 声音侵权），按每件 $150,000 法定上限索赔 ${fmtUsd(maxStatutory)}。可到「公司与财务 → AI 与合规 → AI 实验室与治理」选择和解（${fmtUsd(settlementOffer)}，并获 104 周授权框架保护）或应诉（18% 胜诉率，败诉赔约 22% 上限并禁未授权路线 52 周）。`, 'bad', '⚖️');
    }
  }
}

/* ---------------------------------- 标签 / 规则说明（UI 共用） ---------------------------------- */

export function aiReleaseBadges(info: ReleaseAiInfo | undefined | null): { text: string; tone: string }[] {
  if (!info) return [];
  const out: { text: string; tone: string }[] = [];
  if (info.mode === 'assisted') out.push({ text: `🤖 AI 辅助 · 人类 ${info.humanShare}%`, tone: 'green' });
  else if (info.mode === 'generative') out.push({ text: `🤖 全 AI 生成 · 人类 ${info.humanShare}%`, tone: 'purple' });
  else out.push({ text: `🎤 AI 翻唱 · ${info.voice?.name ?? info.modelName}`, tone: info.voice?.licensed ? 'purple' : 'red' });
  if (info.mode !== 'assisted') {
    out.push({ text: info.disclosure || info.autoLabeled ? (info.disclosure ? '🏷️ 已标注 AI' : '🏷️ 平台强制补标') : '⚠️ 未标注 AI', tone: info.disclosure ? 'blue' : 'red' });
    out.push({ text: info.route === 'licensed' ? '📜 授权模型 / 声线' : '☠️ 未授权路线', tone: info.route === 'licensed' ? 'green' : 'red' });
    if (info.removed) out.push({ text: '⛔ 平台已下架', tone: 'red' });
    else if (info.flagged) out.push({ text: '🚨 已被平台检测', tone: 'red' });
  }
  return out;
}

/** 规则百科 / 面板摘要（按年份） */
export function aiRuleSummary(year: number): string[] {
  const p = aiPolicyFor(year);
  const lines: string[] = [];
  lines.push(`AI 制作辅助：${year >= AI_ASSIST_FROM_YEAR ? '已开放（2018+ AI 混音/母带；2023+ 生成式共创）' : `2018 年起开放（当前 ${year} 年）`}`);
  lines.push(`生成式 AI 单曲 / AI 翻唱：${year >= AI_GENERATIVE_FROM_YEAR ? '已开放（2023+；每年 12 首生成单曲 / 8 首翻唱上限；2026 起授权模型可用）' : `2023 年起开放`}`);
  lines.push(`平台治理（${year}）：${p.label}——${p.note}`);
  lines.push(`全行业流媒体版税池 AI 洪流稀释系数：×${p.floodFactor.toFixed(3)}（所有播放收入；AI 占比越高池子越薄）`);
  lines.push(`榜单资格：${year < AI_CHART_RULE_FROM_YEAR ? '2023–2025 全 AI 仍可进榜（Billboard 未禁，仅透明度倡议）' : '2026 起全 AI / 未授权 AI 翻唱不进官方主榜（IFPI 原则 / ARIA 2026-08）；授权且人类贡献 ≥50 可例外'}；格莱美：${year >= AI_GRAMMY_HUMAN_RULE_FROM_YEAR ? '仅 AI 辅助（人类贡献 ≥60）可报名，全 AI / 仿声翻唱不具资格' : '2023-06 前无专门规则'}`);
  return lines;
}
