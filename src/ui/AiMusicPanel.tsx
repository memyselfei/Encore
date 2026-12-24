/* r78：AI 音乐与流媒体治理页——AI 制作辅助 / 生成式 AI 单曲 / AI 翻唱与声音克隆 / 训练曲库授权 / 平台治理与诉讼 */
import React, { useState } from 'react';
import { useStore, reportResult } from '../store';
import {
  AI_CATALOG_OFFERS, AI_GENERATIVE_MODELS, AI_PROJECT_MODELS, AI_VOICE_OPTIONS,
  AI_CHART_RULE_FROM_YEAR, AI_GRAMMY_HUMAN_RULE_FROM_YEAR, AI_LAWSUIT_EXPOSURE_THRESHOLD,
  AI_MAX_COVERS_PER_YEAR, AI_MAX_GENERATIVE_PER_YEAR, AI_GENERATIVE_FROM_YEAR,
  aiCoverCountThisYear, aiCoverQuote, aiCoverSources, aiGenerativeCountThisYear, aiGenerativeQuote,
  aiPolicyFor, aiProjectQuote, aiReleaseBadges, aiRuleSummary, aiCatalogDealPreview,
} from '../game/aimusic';
import {
  applyAiAssistAction, createAiSingleAction, createAiCoverAction, signAiCatalogDealAction, resolveAiLawsuitAction,
} from '../game/actions';
import type { Release } from '../game/types';
import { fmtMoney, fmtNum, fmtStreams } from './components';

const MODE_LABEL: Record<string, string> = { assisted: 'AI 辅助', generative: '全 AI 生成', voice_cover: 'AI 翻唱' };

function aiReleaseSummary(rel: Release): string {
  const a = rel.ai;
  if (!a) return '';
  const rs: string[] = [];
  if (a.flagged) rs.push('平台已检测');
  if (a.autoLabeled) rs.push('被强制补标');
  if (a.removed) rs.push('已下架停付');
  if ((a.finesPaid ?? 0) > 0) rs.push(`累计罚款 ${fmtMoney(a.finesPaid ?? 0, false)}`);
  if (a.lastAction) rs.push(a.lastAction);
  return rs.join(' · ');
}

export function AiMusicPanel() {
  const { state, perform } = useStore();
  const s = state!;
  const year = s.date.year;
  const policy = aiPolicyFor(year);
  const ai = s.aiMusic;
  const licenses = ai?.licenses ?? [];
  const lawsuits = ai?.lawsuits ?? [];
  const pending = lawsuits.find((x) => x.status === 'pending');
  const exposure = ai?.exposure ?? 0;
  const shieldLeft = Math.max(0, (ai?.legalShieldUntilAbsWeek ?? 0) - s.date.absWeek);
  const banLeft = Math.max(0, (ai?.unlicensedBanUntilAbsWeek ?? 0) - s.date.absWeek);

  const allArtists = s.artists.filter((a) => a.contract?.type !== 'management');
  const recProjects = s.projects.filter((p) => p.status === 'recording' && !p.collection);

  // AI 制作辅助
  const [projId, setProjId] = useState(recProjects[0]?.id ?? '');
  const [projModelId, setProjModelId] = useState('assist');
  const selProject = recProjects.find((p) => p.id === projId) ?? recProjects[0];
  const projQuote = aiProjectQuote(selProject, projModelId, year);

  // AI 生成单曲
  const [singleArtistId, setSingleArtistId] = useState(allArtists[0]?.id ?? '');
  const [singleModelId, setSingleModelId] = useState(year >= 2026 ? 'licensed' : year >= 2024 ? 'udio' : 'suno');
  const [singleDisclosure, setSingleDisclosure] = useState(true);
  const [singleTitle, setSingleTitle] = useState('');
  const singleArtist = allArtists.find((a) => a.id === singleArtistId) ?? allArtists[0];
  const singleQuote = aiGenerativeQuote(s, singleArtist?.id ?? '', singleModelId);
  const generatedThisYear = aiGenerativeCountThisYear(s);

  // AI 翻唱
  const [coverArtistId, setCoverArtistId] = useState(allArtists[0]?.id ?? '');
  const [coverSourceId, setCoverSourceId] = useState('');
  const [coverVoiceId, setCoverVoiceId] = useState('self');
  const [coverDisclosure, setCoverDisclosure] = useState(true);
  const coverArtist = allArtists.find((a) => a.id === coverArtistId) ?? allArtists[0];
  const coverSources = coverArtist ? aiCoverSources(s, coverArtist.id) : [];
  const selSource = coverSources.find((x) => x.release.id === coverSourceId) ?? coverSources[0];
  const coverQuote = aiCoverQuote(s, coverArtist?.id ?? '', selSource?.release.id ?? '', coverVoiceId);
  const coversThisYear = aiCoverCountThisYear(s);

  const aiReleases = s.releases
    .filter((r) => r.ai)
    .slice()
    .sort((a, b) => (b.ai?.createdAbsWeek ?? b.releaseAbsWeek) - (a.ai?.createdAbsWeek ?? a.releaseAbsWeek) || b.releaseAbsWeek - a.releaseAbsWeek)
    .slice(0, 14);
  const catalogCards = AI_CATALOG_OFFERS.map((offer) => ({ offer, pv: aiCatalogDealPreview(s, offer.id) }));
  const rules = aiRuleSummary(year);

  const doAssist = () => {
    if (!selProject || !projQuote.ok) return;
    if (!confirm(`🤖 为《${selProject.title}》接入 ${projQuote.model?.name}？\n\n接入费 ${fmtMoney(projQuote.setupFee, false)}（立即扣款）；后续录制周成本 ×${projQuote.weeklyMult.toFixed(2)}（−${projQuote.weeklySavePct}%）${projQuote.progressBoost > 0 ? `；进度立即 +${projQuote.progressBoost}pp` : ''}。\n成品会标记为 AI 辅助（人类贡献估算 ${projQuote.humanShare}%），不触发平台全 AI 惩罚、可进榜与参评格莱美。`)) return;
    reportResult(perform((d) => applyAiAssistAction(d, selProject.id, projModelId)));
  };

  const doAiSingle = () => {
    if (!singleArtist || !singleQuote.ok) return;
    const m = singleQuote.model;
    if (!m) return;
    if (!confirm(`🎛️ 用 ${m.name} 为 ${singleArtist.name} 生成并发行一首全 AI 单曲？\n\n成本 ${fmtMoney(singleQuote.cost, false)}；预计质量 ${singleQuote.qualityMin}–${singleQuote.qualityMax}、抓耳 ${singleQuote.hookMin}–${singleQuote.hookMax}；人类贡献约 ${m.humanShare}%；${singleDisclosure ? '主动标注 AI' : '不标注 AI（隐瞒会被平台补标 / 降流 / 下架）'}。\n路线：${m.route === 'licensed' ? '授权模型（流媒体分成 10%，无未授权诉讼风险）' : '未授权模型（未授权风险 +3，累计到 8 点触发诉讼）'}；本年已用 ${generatedThisYear}/${AI_MAX_GENERATIVE_PER_YEAR} 首。\n不商用销售、只走流媒体（withheld）。`)) return;
    reportResult(perform((d) => createAiSingleAction(d, singleArtist.id, { modelId: singleModelId, disclosure: singleDisclosure, title: singleTitle })));
    setSingleTitle('');
  };

  const doAiCover = () => {
    if (!coverArtist || !selSource || !coverQuote.ok) return;
    const v = coverQuote.voice;
    if (!v) return;
    if (!confirm(`🎤 以《${selSource.title}》为底本，用「${v.name}」发行 AI 翻唱？\n\n制作费 ${fmtMoney(coverQuote.cost, false)}${v.royaltyShare > 0 ? `；流媒体分成 ${Math.round(v.royaltyShare * 100)}%` : ''}；预计质量 ${coverQuote.qualityMin}–${coverQuote.qualityMax}；人类贡献约 ${v.humanShare}%；${coverDisclosure ? '主动标注 AI' : '不标注 AI（另受平台隐瞒处罚）'}。\n声线：${v.licensed ? '已授权（2026 起授权 + 标注仍可进榜）' : '未授权克隆（风险 +5；ELVIS Act / AB 1836 / 纽约死后 §50-f；平台迅速下架，2026 起不进主榜）'}；本年已用 ${coversThisYear}/${AI_MAX_COVERS_PER_YEAR} 首。`)) return;
    reportResult(perform((d) => createAiCoverAction(d, coverArtist.id, selSource.release.id, { voiceId: coverVoiceId, disclosure: coverDisclosure })));
  };

  const doCatalog = (offerId: string, name: string, upfront: number, annual: number, tracks: number) => {
    if (!confirm(`🤖 与「${name}」签署 AI 训练 / 声音授权交易？\n\n纳入 ${tracks} 首曲目；一次性授权费总额按公司分成实收 ${fmtMoney(upfront, false)}（立即到账），每满 52 周年度版税池分成约 ${fmtMoney(annual, false)}（计入 catalogIncome）。仅覆盖同意 opt-in 的全约 / 录音约艺人曲目，已售曲库与全 AI / 翻唱作品不在内。`)) return;
    reportResult(perform((d) => signAiCatalogDealAction(d, offerId)));
  };

  const doLawsuit = (caseId: string, choice: 'settle' | 'fight') => {
    const rec = lawsuits.find((x) => x.id === caseId);
    if (!rec) return;
    const msg = choice === 'settle'
      ? `⚖️ 支付 ${fmtMoney(rec.settlementOffer, false)} 庭外和解？\n\n和解后：签未来授权框架，104 周内新增未授权风险点减半；已发行未授权作品仍按平台规则下架，不会自动合法化。`
      : `⚖️ 选择应诉硬扛？\n\n胜诉率约 18%（无需赔偿）；败诉将赔约 ${fmtMoney(Math.round(rec.maxStatutory * 0.22), false)}（法定上限 22%）、现存未授权 AI 作品全部下架，且 52 周内禁止再发行未授权模型 / 声线克隆作品。`;
    if (!confirm(msg)) return;
    reportResult(perform((d) => resolveAiLawsuitAction(d, caseId, choice)));
  };

  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="card">
        <div className="card-title">🤖 AI 音乐与流媒体治理（r78 写实：AI 辅助 / 全生成单曲 / 声音克隆 / 训练授权 / 平台检测与诉讼） <span className="more">2023 起开放生成式 AI · 2026 起授权模型 / 主榜门槛 · 旧存档兼容</span></div>
        <div className="notice small" style={{ marginBottom: 10, lineHeight: 1.65 }}>
          🌍 <b>现实规则：</b>全 AI 曲目已占 Deezer 新上传约 <b>44%–50%+</b>（日均约 9 万首，峰值过半），但只占收听 1%–3%，且 <b>85% 的 AI 播放被判定欺诈</b>；Spotify 一年移除 7,500 万+ 垃圾曲目、2026 年再把 5,000 万+ 移出推荐。平台从“标注透明”走向<b>限额 / 降权 / 停付 / 删除</b>：Spotify 1,000 流年门槛 + DDEX AI Credits + AI Persona；Deezer 专辑级 AI 标签 + 用户屏蔽；TIDAL 2026-12 起禁全 AI；YouTube 2026-12 起把全 AI 排除订阅版税。<b>法律：</b>RIAA 2024-06 代表三大起诉 Suno / Udio，2025-10 起 UMG / Warner 和解转授权，Sony 与 UMG 2026 二次起诉；田纳西 ELVIS Act（2024-07）、加州 AB 2602/1836 与纽约死后 §50-f（2025 起）、EU AI Act Art.50（2026-08）与《AI 生成合成内容标识办法》（2025-09）。<b>行业门槛：</b>格莱美 2023-06 起仅人类作者可报名；IFPI 2026-07 全球榜单原则 / ARIA 2026-08 起全 AI 不进官方主榜。
        </div>
        <div className={`notice ${policy.tier === 'licensed' || policy.tier === 'labeling' ? 'warn' : ''} small`} style={{ marginBottom: 10, lineHeight: 1.6 }}>
          <b>📅 {year} 年规则：</b>{policy.label}。{policy.note}
          <div className="row wrap" style={{ gap: 6, marginTop: 6 }}>
            <span className="chip">🌊 AI 洪流版税池系数 ×{policy.floodFactor.toFixed(3)}（所有作品流媒体收入）</span>
            <span className="chip">🚨 未授权风险点 {exposure}/{AI_LAWSUIT_EXPOSURE_THRESHOLD}{pending ? ' · 待处理诉讼' : ''}</span>
            {shieldLeft > 0 && <span className="chip green">🛡️ 和解授权框架保护剩 {shieldLeft} 周（新增未授权风险减半）</span>}
            {banLeft > 0 && <span className="chip red">⛔ 未授权路线禁令剩 {banLeft} 周</span>}
            <span className="chip">🎵 本年 AI 单曲 {generatedThisYear}/{AI_MAX_GENERATIVE_PER_YEAR} · 翻唱 {coversThisYear}/{AI_MAX_COVERS_PER_YEAR}</span>
            <span className="chip">📜 已签授权 {licenses.length} · 累计授权收入 {fmtMoney(ai?.totalTrainingIncome ?? 0, false)} · 累计罚款 {fmtMoney(ai?.totalFines ?? 0, false)}</span>
          </div>
        </div>
        <div className="tiny muted" style={{ lineHeight: 1.65 }}>
          {rules.map((line, i) => <div key={i}>· {line}</div>)}
        </div>
      </div>

      {/* 1) AI 制作辅助 */}
      <div className="card">
        <div className="card-title">🎚️ AI 制作辅助（录音中企划） <span className="more">2018+ AI 混音 / 母带 · 2023+ 生成式共创 · 人类主导仍可进榜 / 参评格莱美</span></div>
        <div className="row wrap" style={{ gap: 8, alignItems: 'center', marginBottom: 8 }}>
          <span className="small muted">录制中企划：</span>
          <select className="input small" style={{ padding: '4px 8px', width: 'auto', maxWidth: 300 }} value={selProject?.id ?? ''} onChange={(e) => setProjId(e.target.value)} disabled={recProjects.length === 0}>
            {recProjects.length === 0 && <option value="">（没有正在录制的企划）</option>}
            {recProjects.map((p) => <option key={p.id} value={p.id}>{p.title} · {p.type.toUpperCase()} · 进度 {Math.round(p.progress)}% · 周成本 {fmtMoney(p.weeklyCost, false)}</option>)}
          </select>
          {selProject && <span className="tiny muted">「{s.artists.find((a) => a.id === selProject.artistId)?.name}」 · 已投入 {fmtMoney(selProject.totalCost, false)}{selProject.ai ? ' · 已接入 AI' : ''}</span>}
        </div>
        <div className="row wrap" style={{ gap: 5, marginBottom: 8 }}>
          {AI_PROJECT_MODELS.map((m) => {
            const avail = year >= m.fromYear;
            return (
              <button key={m.id} className={`opt-btn ${projModelId === m.id ? 'sel' : ''}`} title={m.desc} onClick={() => setProjModelId(m.id)} disabled={!avail}>
                {m.icon} {m.name} <span style={{ opacity: .65, fontSize: 10 }}>{avail ? `周成本 ×${m.weeklyMult} · 人类 ${m.humanShare}%` : `${m.fromYear} 起`}</span>
              </button>
            );
          })}
        </div>
        {projQuote.model && (
          <div className="tiny muted" style={{ marginBottom: 8, lineHeight: 1.6 }}>{projQuote.model.desc}</div>
        )}
        {!projQuote.ok ? (
          <div className="notice small" style={{ marginBottom: 8 }}>{recProjects.length === 0 ? '当前没有正在录制的企划：请先在「制作企划」启动一张专辑 / EP / 单曲，再回来接入 AI 制作辅助。' : `✕ ${projQuote.reason}`}</div>
        ) : (
          <div className="row wrap" style={{ gap: 8, alignItems: 'center' }}>
            <span className="chip gold">接入费 {fmtMoney(projQuote.setupFee, false)}</span>
            <span className="chip green">周成本 −{projQuote.weeklySavePct}%</span>
            {projQuote.progressBoost > 0 && <span className="chip blue">进度 +{projQuote.progressBoost}pp</span>}
            <span className="chip">人类贡献 {projQuote.humanShare}%</span>
            <span className="chip">🎵 成品标记 AI 辅助（assisted）</span>
            <button className="btn primary" disabled={s.label.cash < projQuote.setupFee} onClick={doAssist}>🎚️ 接入 {projQuote.model?.name}（{fmtMoney(projQuote.setupFee, false)}）</button>
          </div>
        )}
      </div>

      {/* 2) 生成式 AI 单曲 */}
      <div className="card">
        <div className="card-title">🎛️ 生成式 AI 单曲（2023+ · 全 AI 生成 · 流媒体-only） <span className="more">每年最多 {AI_MAX_GENERATIVE_PER_YEAR} 首 · 质量抽奖 · 2026 起授权模型可选 · 全 AI 不进 2026+ 主榜 / 格莱美</span></div>
        {year < AI_GENERATIVE_FROM_YEAR ? (
          <div className="notice small">生成式 AI 音乐（Suno / Udio 式）要到 {AI_GENERATIVE_FROM_YEAR} 年才出现：当前 {year} 年只能使用 AI 制作辅助（2018+）。</div>
        ) : allArtists.length === 0 ? (
          <div className="empty">没有可发行唱片的旗下艺人（经纪约无唱片发行权）。</div>
        ) : (
          <>
            <div className="row wrap" style={{ gap: 8, alignItems: 'center', marginBottom: 8 }}>
              <span className="small muted">挂名艺人：</span>
              <select className="input small" style={{ padding: '4px 8px', width: 'auto', maxWidth: 240 }} value={singleArtist?.id ?? ''} onChange={(e) => setSingleArtistId(e.target.value)}>
                {allArtists.map((a) => <option key={a.id} value={a.id}>{a.name} · 名气 {Math.round(a.fame)} · 粉丝 {fmtNum(a.fans)}</option>)}
              </select>
              <span className="small muted">作品名（可选）：</span>
              <input className="input small" style={{ width: 180, padding: '4px 8px' }} value={singleTitle} placeholder="留空随机取名" onChange={(e) => setSingleTitle(e.target.value)} />
            </div>
            <div className="row wrap" style={{ gap: 5, marginBottom: 8 }}>
              {AI_GENERATIVE_MODELS.map((m) => {
                const avail = year >= m.fromYear;
                return (
                  <button key={m.id} className={`opt-btn ${singleModelId === m.id ? 'sel' : ''}`} title={m.desc} onClick={() => setSingleModelId(m.id)} disabled={!avail}>
                    {m.icon} {m.name} <span style={{ opacity: .65, fontSize: 10 }}>{avail ? `质 ${m.qualityMean}±${m.qualityVar} · ${m.route === 'licensed' ? '授权' : '未授权'}` : `${m.fromYear} 起`}</span>
                  </button>
                );
              })}
            </div>
            <div className="row wrap" style={{ gap: 8, alignItems: 'center', marginBottom: 8 }}>
              <span className="small muted">披露：</span>
              <button className={`opt-btn ${singleDisclosure ? 'sel' : ''}`} onClick={() => setSingleDisclosure(true)}>🏷️ 主动标注 AI（合规）</button>
              <button className={`opt-btn ${!singleDisclosure ? 'sel' : ''}`} onClick={() => setSingleDisclosure(false)}>🙈 不标注 AI（赌平台检测）</button>
              <span className="tiny muted">2025+ 隐瞒被查：补标 + 罚款 + 长期降流；2026 起隐藏 AI 第 2 周下架</span>
            </div>
            {singleQuote.model && <div className="tiny muted" style={{ marginBottom: 8, lineHeight: 1.6 }}>{singleQuote.model.desc}</div>}
            <div className="row wrap" style={{ gap: 6, marginBottom: 8 }}>
              <span className="chip">成本 {fmtMoney(singleQuote.cost, false)}</span>
              <span className="chip">质量区间 {singleQuote.qualityMin}–{singleQuote.qualityMax} / 抓耳 {singleQuote.hookMin}–{singleQuote.hookMax}</span>
              <span className="chip">人类贡献约 {singleQuote.model?.humanShare ?? 0}%</span>
              <span className={`chip ${singleQuote.model?.route === 'licensed' ? 'green' : 'red'}`}>{singleQuote.model?.route === 'licensed' ? '📜 授权模型 · 流媒体分成 10% · 无未授权诉讼' : '☠️ 未授权模型 · 风险 +3/首'}</span>
              <span className="chip">本年额度 {generatedThisYear}/{AI_MAX_GENERATIVE_PER_YEAR}</span>
              {policy.chartAllAiAllowed ? <span className="chip">📊 当前仍可进榜</span> : <span className="chip red">📊 全 AI 不进官方主榜</span>}
              <span className="chip red">🏆 全 AI 不具格莱美资格</span>
            </div>
            {!singleQuote.ok ? <div className="notice small" style={{ marginBottom: 8 }}>✕ {singleQuote.reason}</div> : (
              <button className="btn primary" onClick={doAiSingle} disabled={s.label.cash < singleQuote.cost}>🎛️ 生成并发行 AI 单曲（{fmtMoney(singleQuote.cost, false)} / 约 {singleQuote.model?.qualityMean} 分）</button>
            )}
          </>
        )}
      </div>

      {/* 3) AI 翻唱 / 声音克隆 */}
      <div className="card">
        <div className="card-title">🎤 AI 翻唱与声音克隆（2023+ · 翻唱底本限本公司已上线原创 / AI 辅助作品） <span className="more">每年最多 {AI_MAX_COVERS_PER_YEAR} 首 · 声线授权 / 未授权克隆 · 流媒体-only</span></div>
        {year < AI_GENERATIVE_FROM_YEAR ? (
          <div className="notice small">AI 翻唱 / 声音克隆要到 {AI_GENERATIVE_FROM_YEAR} 年才出现。</div>
        ) : allArtists.length === 0 ? (
          <div className="empty">没有可发行唱片的旗下艺人。</div>
        ) : (
          <>
            <div className="row wrap" style={{ gap: 8, alignItems: 'center', marginBottom: 8 }}>
              <span className="small muted">艺人：</span>
              <select className="input small" style={{ padding: '4px 8px', width: 'auto', maxWidth: 220 }} value={coverArtist?.id ?? ''} onChange={(e) => { setCoverArtistId(e.target.value); setCoverSourceId(''); }}>
                {allArtists.map((a) => <option key={a.id} value={a.id}>{a.name} · 已上线可翻唱 {aiCoverSources(s, a.id).length} 首</option>)}
              </select>
              <span className="small muted">翻唱底本：</span>
              <select className="input small" style={{ padding: '4px 8px', width: 'auto', maxWidth: 300 }} value={selSource?.release.id ?? ''} onChange={(e) => setCoverSourceId(e.target.value)} disabled={coverSources.length === 0}>
                {coverSources.length === 0 && <option value="">（该艺人暂无已上线原创 / AI 辅助作品）</option>}
                {coverSources.map((x) => <option key={x.release.id} value={x.release.id}>《{x.title}》 · {x.year} · 质 {Math.round(x.quality)} / 钩 {Math.round(x.hook)}</option>)}
              </select>
            </div>
            <div className="row wrap" style={{ gap: 5, marginBottom: 8 }}>
              {AI_VOICE_OPTIONS.map((v) => {
                const avail = year >= v.fromYear;
                return (
                  <button key={v.id} className={`opt-btn ${coverVoiceId === v.id ? 'sel' : ''}`} title={v.desc} onClick={() => setCoverVoiceId(v.id)} disabled={!avail}>
                    {v.icon} {v.shortName} <span style={{ opacity: .65, fontSize: 10 }}>{avail ? (v.licensed ? `已授权${v.royaltyShare > 0 ? ` · 分成 ${Math.round(v.royaltyShare * 100)}%` : ''}` : '未授权 · 风险 +5') : `${v.fromYear} 起`}</span>
                  </button>
                );
              })}
            </div>
            <div className="row wrap" style={{ gap: 8, alignItems: 'center', marginBottom: 8 }}>
              <span className="small muted">披露：</span>
              <button className={`opt-btn ${coverDisclosure ? 'sel' : ''}`} onClick={() => setCoverDisclosure(true)}>🏷️ 主动标注 AI</button>
              <button className={`opt-btn ${!coverDisclosure ? 'sel' : ''}`} onClick={() => setCoverDisclosure(false)}>🙈 不标注 AI</button>
              <span className="tiny muted">2026 起：授权声线 + 标注 + 人类贡献 ≥50% 才可进榜；未授权克隆第 1 周即下架</span>
            </div>
            {coverQuote.voice && <div className="tiny muted" style={{ marginBottom: 8, lineHeight: 1.6 }}>{coverQuote.voice.desc}</div>}
            <div className="row wrap" style={{ gap: 6, marginBottom: 8 }}>
              <span className="chip">制作费 {fmtMoney(coverQuote.cost, false)}</span>
              {coverQuote.royaltyShare > 0 && <span className="chip gold">声纹分成 {Math.round(coverQuote.royaltyShare * 100)}%</span>}
              {selSource && <span className="chip">底本质 {Math.round(selSource.quality)} / 钩 {Math.round(selSource.hook)} → 预计 {coverQuote.qualityMin}–{coverQuote.qualityMax}</span>}
              <span className="chip">人类贡献约 {coverQuote.voice?.humanShare ?? 0}%</span>
              <span className="chip">前 8 周声线新鲜度 ×{coverQuote.voice?.buzz ?? 1}</span>
              <span className="chip">本年额度 {coversThisYear}/{AI_MAX_COVERS_PER_YEAR}</span>
              {!coverQuote.licensed && coverQuote.voice && <span className="chip red">☠️ 未授权克隆 · 风险 +5 + 人格权风险</span>}
            </div>
            {!coverQuote.ok ? <div className="notice small" style={{ marginBottom: 8 }}>✕ {coverQuote.reason}</div> : (
              <button className="btn primary" onClick={doAiCover} disabled={s.label.cash < coverQuote.cost}>🎤 发行 AI 翻唱（{fmtMoney(coverQuote.cost, false)}）</button>
            )}
          </>
        )}
      </div>

      {/* 4) 训练曲库授权 */}
      <div className="card">
        <div className="card-title">📜 AI 训练曲库 / 声音 / 生成授权交易（2025+） <span className="more">逐艺人 opt-in · 一次性授权费 + 每 52 周年度版税池分成 · 只纳入公司母带的人工作品 / AI 辅助作品</span></div>
        <div className="notice small" style={{ marginBottom: 8, lineHeight: 1.6 }}>
          现实参照：UMG×Udio（2025-10-29）、Warner×Udio（2025-11-19）、Warner×Suno（2025-11-25）均为“和解 + 授权”，金额多未披露；Kobalt×ElevenLabs（2025-08）出版与录音约 50/50 对等分账并含最惠国条款；Spotify×UMG（2026-05）把训练、Prompt 引用与流媒体分成拆开，Merlin / Kobalt / Believe 后续加入。本作把授权费拆为<b>一次性授权费</b> + <b>每满 52 周的年度版税池分成</b>（计入曲库授权收入），并排除拒绝 opt-in 的高艺术倾向艺人（≥75）与已售曲库 / 全 AI / AI 翻唱作品。
        </div>
        <div className="grid g2" style={{ gap: 8 }}>
          {catalogCards.map(({ offer, pv }) => (
            <div key={offer.id} className="card" style={{ padding: 10, margin: 0, background: 'var(--panel-2, rgba(127,127,127,.06))' }}>
              <div className="row between wrap" style={{ gap: 6 }}>
                <b>{offer.icon} {offer.name}</b>
                <span className="chip">{offer.fromYear} 起 · 至少 {offer.minTracks} 首 · 公司分成 {Math.round(offer.companyShare * 100)}%</span>
              </div>
              <div className="tiny muted" style={{ margin: '6px 0', lineHeight: 1.55 }}>{offer.desc}</div>
              {pv.alreadySigned ? (
                <div className="notice small">✓ 已签署：纳入 {pv.trackCount} 首 · 累计已收年度分成 {fmtMoney(licenses.find((l) => l.offerId === offer.id)?.payments ?? 0, false)}</div>
              ) : (
                <>
                  <div className="row wrap" style={{ gap: 5, marginBottom: 6 }}>
                    <span className="chip gold">一次性公司实收 {fmtMoney(pv.companyUpfront, false)}</span>
                    <span className="chip green">年度分成约 {fmtMoney(pv.annualRoyalty, false)}</span>
                    <span className="chip">可授权 {pv.trackCount} 首 / {pv.eligibleArtists.length} 位艺人</span>
                  </div>
                  {pv.eligibleArtists.length > 0 && <div className="tiny muted" style={{ marginBottom: 4 }}>✓ opt-in：{pv.eligibleArtists.map((a) => `${a.name}(${a.trackCount})`).join('、')}</div>}
                  {pv.refusedArtists.length > 0 && <div className="tiny" style={{ color: 'var(--bad)', marginBottom: 4 }}>✕ 拒绝 opt-in：{pv.refusedArtists.map((a) => `${a.name}（${a.reason}）`).join('、')}</div>}
                  {!pv.ok ? <div className="notice small">✕ {pv.reason}</div> : (
                    <button className="btn small primary" onClick={() => doCatalog(offer.id, offer.name, pv.companyUpfront, pv.annualRoyalty, pv.trackCount)}>{offer.icon} 签署授权（实收 {fmtMoney(pv.companyUpfront, false)}）</button>
                  )}
                </>
              )}
            </div>
          ))}
        </div>
        {licenses.length > 0 && (
          <div style={{ marginTop: 10 }}>
            <div className="section-label">已签署的 AI 授权交易（{licenses.length}）</div>
            <table className="plain">
              <thead><tr><th>签署</th><th>交易</th><th className="right">曲目</th><th className="right">授权费总额</th><th className="right">公司实收</th><th className="right">年度分成</th><th className="right">累计已收</th></tr></thead>
              <tbody>
                {licenses.map((l) => (
                  <tr key={l.id}>
                    <td className="mono">{l.signedYear} · 第{l.signedAbsWeek}周</td>
                    <td className="small">{l.icon} {l.name}</td>
                    <td className="right mono">{l.trackCount}</td>
                    <td className="right mono">{fmtMoney(l.upfrontGross, false)}</td>
                    <td className="right mono">{fmtMoney(l.companyUpfront, false)}</td>
                    <td className="right mono">{fmtMoney(l.annualRoyalty, false)} / 年</td>
                    <td className="right mono" style={{ color: 'var(--good)' }}>{fmtMoney(l.payments, false)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 5) 治理 / 作品 / 诉讼 */}
      <div className="card">
        <div className="card-title">⚖️ 平台治理动态与未授权侵权诉讼 <span className="more">检测 / 补标 / 下架 / 罚款 · 风险点满 {AI_LAWSUIT_EXPOSURE_THRESHOLD} 触发诉讼（2024+）</span></div>
        {pending ? (
          <div className="notice warn small" style={{ marginBottom: 10, lineHeight: 1.65 }}>
            <b>⚖️ 待处理 AI 诉讼 #{pending.id}</b>（{pending.year} 年立案 · 涉诉 {pending.claims} 件作品：{pending.titles.join('、')}{pending.titles.length >= 5 ? ' 等' : ''}）
            <div style={{ marginTop: 4 }}>原告按每件 $150,000 主张法定赔偿上限 <b>{fmtMoney(pending.maxStatutory, false)}</b>。<b>庭外和解：</b>{fmtMoney(pending.settlementOffer, false)}（约上限 {(pending.settlementOffer / Math.max(1, pending.maxStatutory) * 100).toFixed(1)}%；获得 104 周授权框架保护，期内新增未授权风险点减半；已发行未授权作品仍按平台规则处理）。<b>应诉：</b>约 18% 胜诉（无需赔偿）；败诉赔约 {fmtMoney(Math.round(pending.maxStatutory * 0.22), false)}（22% 上限）、现存未授权 AI 作品全部下架，并禁未授权路线 52 周（参照 GEMA v Suno 2026-07-31 禁令 + 待算赔偿、Elvis Presley Enterprises v Suno 2026-11）。</div>
            <div className="row wrap" style={{ gap: 8, marginTop: 8 }}>
              <button className="btn primary" disabled={s.label.cash < pending.settlementOffer} onClick={() => doLawsuit(pending.id, 'settle')}>⚖️ 庭外和解（{fmtMoney(pending.settlementOffer, false)}）</button>
              <button className="btn" onClick={() => doLawsuit(pending.id, 'fight')}>🧑‍⚖️ 应诉硬扛（胜率约 18%）</button>
              <span className="tiny muted">当前现金 {fmtMoney(s.label.cash, false)} · 诉讼期间仍可正常经营，但新风险点会累计到下一案。</span>
            </div>
          </div>
        ) : (
          <div className="notice small" style={{ marginBottom: 10 }}>✅ 当前没有待处理的 AI 侵权诉讼。未授权风险点 {exposure}/{AI_LAWSUIT_EXPOSURE_THRESHOLD}（2024 年起每累计到 {AI_LAWSUIT_EXPOSURE_THRESHOLD} 点触发一案；和解后 104 周内新增风险减半）。{exposure > 0 && exposure < AI_LAWSUIT_EXPOSURE_THRESHOLD ? ` 再累计 ${AI_LAWSUIT_EXPOSURE_THRESHOLD - exposure} 点将触发诉讼。` : ''}</div>
        )}
        {lawsuits.length > 0 && (
          <div style={{ marginBottom: 10 }}>
            <div className="section-label">诉讼档案（{lawsuits.length}）</div>
            <table className="plain">
              <thead><tr><th>立案</th><th>状态</th><th className="right">涉诉作品</th><th className="right">法定上限</th><th>结果 / 备注</th></tr></thead>
              <tbody>
                {lawsuits.slice().reverse().map((l) => (
                  <tr key={l.id}>
                    <td className="mono">{l.year} · 第{l.filedAbsWeek}周</td>
                    <td><span className={`chip ${l.status === 'pending' ? 'gold' : l.status === 'won' || l.status === 'settled' ? 'green' : 'red'}`}>{l.status === 'pending' ? '待处理' : l.status === 'settled' ? '已和解' : l.status === 'won' ? '胜诉' : '败诉'}</span></td>
                    <td className="right mono">{l.claims}</td>
                    <td className="right mono">{fmtMoney(l.maxStatutory, false)}</td>
                    <td className="tiny">{l.note ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="section-label">本公司的 AI 作品记录（最近 {aiReleases.length} 部）</div>
        {aiReleases.length === 0 ? <div className="empty">还没有 AI 相关作品：可用 AI 制作辅助（2018+）或在 2023 年后生成 AI 单曲 / 翻唱。</div> : (
          <table className="plain">
            <thead><tr><th>作品</th><th>类型</th><th>标注 / 路线</th><th>人类贡献</th><th className="right">累计流媒体</th><th>治理状态</th></tr></thead>
            <tbody>
              {aiReleases.map((r) => {
                const a = r.ai!;
                return (
                  <tr key={r.id}>
                    <td><b>{r.title}</b><div className="tiny muted">{r.releaseYear} · {s.artists.find((x) => x.id === r.artistId)?.name ?? ''}</div></td>
                    <td><span className="chip">{MODE_LABEL[a.mode] ?? a.mode}</span><div className="tiny muted">{a.modelName}</div></td>
                    <td>
                      <div className="row wrap" style={{ gap: 4 }}>
                        {aiReleaseBadges(a).map((b, i) => <span key={i} className={`chip ${b.tone}`}>{b.text}</span>)}
                      </div>
                      {a.sourceTitle && <div className="tiny muted">底本：《{a.sourceTitle}》</div>}
                    </td>
                    <td className="mono">{a.humanShare}%</td>
                    <td className="right mono">{fmtStreams(r.totalStreams ?? 0)}<div className="tiny muted">{fmtMoney(r.totalRevenue ?? 0, false)}</div></td>
                    <td className="tiny">{aiReleaseSummary(r) || (a.mode === 'assisted' ? '人类主导 · 合规' : '暂无异常')}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        <div className="tiny muted" style={{ marginTop: 8, lineHeight: 1.6 }}>
          门槛速查：格莱美 {AI_GRAMMY_HUMAN_RULE_FROM_YEAR} 起仅人类作者可报名（AI 辅助人类贡献 ≥60 可报名；全 AI / 仿声翻唱不具资格）；官方主榜 {AI_CHART_RULE_FROM_YEAR} 起全 AI / 未授权翻唱不进榜（授权 + 标注 + 人类贡献 ≥50 的 AI 主导作品可获例外）。AI 洪流稀释系数对所有作品生效：×{aiPolicyFor(year).floodFactor.toFixed(3)}。旧存档缺少 AI 字段时全部按“纯人工 / 未签约 / 无诉讼”处理。
        </div>
      </div>
    </div>
  );
}
