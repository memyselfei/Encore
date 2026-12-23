/* r70 流媒体发现面板：编辑歌单投稿 Pitch / 算法推荐（Release Radar / Discover Weekly / Daily Mix）/ Discovery Mode / 平台分账与门槛。
 * 挂在作品独立页「🎧 歌单与发现」页签。 */
import React from 'react';
import { useStore, reportResult } from '../store';
import type { Release } from '../game/types';
import { pitchReleaseEditorialAction, toggleDiscoveryModeAction } from '../game/actions';
import {
  EDITORIAL_PITCH_FROM_YEAR, DISCOVERY_MODE_FROM_YEAR, DISCOVERY_MODE_COMMISSION, ARTIST_CENTRIC_FROM_YEAR, FAN_POWERED_FROM_YEAR,
  STREAM_MONETIZATION_FROM_YEAR, STREAM_MONETIZATION_MIN_STREAMS, SAVE_RATE_DISCOVER_THRESHOLD, PITCH_MIN_DAYS,
  editorialTierDef, editorialPitchBlocker, editorialPitchScore, editorialTierChances, editorialWeeksLeft, editorialWeekBoost,
  releaseSongStats, estimateSaveRate, weekDiscoveryBoost, discoveryModeNetMult, estimateMonthlyListeners,
  streamMonetizationEligible, fraudPolicyFor, activeEngagementOf, artistCentricPayoutMult, fanPoweredPayoutMult, type PitchInputs,
} from '../game/streaming';
import { genreFit } from '../game/genres';
import { clamp } from '../game/rng';
import { fermentLevel, streamingFermentEffects, FERMENT_MATURE_THRESHOLD } from '../game/radioferment';
import { fmtNum, fmtMoney, Bar, KPI } from './components';

const pct1 = (x: number) => `${x > 0 ? '+' : ''}${(x * 100).toFixed(1)}%`;
const pctInt = (x: number) => `${Math.round(x * 100)}%`;

export function StreamingPanel({ rel }: { rel: Release }) {
  const { state, perform, toast } = useStore();
  const s = state!;
  const year = s.date.year;
  const now = s.date.absWeek;
  const artist = s.artists.find((a) => a.id === rel.artistId) ?? s.alumni.find((a) => a.id === rel.artistId);
  const proj = s.projects.find((p) => p.id === rel.projectId);
  const stats = releaseSongStats(proj, rel);
  const quality = stats?.quality ?? 65;
  const hook = stats?.hook ?? 65;
  const diehardRatio = artist ? clamp((artist.diehardFans ?? 0) / Math.max(1, artist.fans ?? 1), 0.03, 0.95) : 0.2;
  const saveRate = estimateSaveRate(quality, hook);
  const launchAbs = rel.scheduledLaunchAbsWeek ?? rel.releaseAbsWeek;
  const wkNow = rel.launched ? Math.max(0, rel.weeksSinceRelease) : 0;
  const disc = rel.discovery ?? {};
  const kicker = {
    year, kind: rel.kind, quality, hook, fans: artist?.fans ?? 0, diehardRatio,
    streaming: rel.streaming, discovery: rel.discovery,
  };
  const boostNow = weekDiscoveryBoost({ ...kicker, wk: wkNow, launched: rel.launched });
  const boostPreview = weekDiscoveryBoost({ ...kicker, wk: 0, launched: true });
  const fermentVal = clamp(Number.isFinite(disc.ferment) ? (disc.ferment as number) : 0, 0, 100);
  const fermentLv = fermentLevel(fermentVal);
  const fermentFx = streamingFermentEffects(fermentVal);
  const shownBoost = rel.launched ? boostNow : boostPreview;
  const tier = disc.tier ?? 'none';
  const tdef = editorialTierDef(tier);
  const strength = clamp(disc.strength ?? 0.7, 0.3, 1);
  const albumScale = rel.kind === 'album' ? 0.7 : 1;
  const nowEditorial = rel.launched ? editorialWeekBoost(tier, wkNow, strength) * albumScale : 0;
  const firstEditorial = editorialWeekBoost(tier, 0, strength) * albumScale;
  const weeksLeft = editorialWeeksLeft(tier, wkNow);
  const banLeft = Math.max(0, (disc.editorialBanUntilAbsWeek ?? 0) - now);
  const pitchBlock = editorialPitchBlocker(rel, year, now);
  const priorHits = s.releases.filter((r) => r.artistId === rel.artistId && r.id !== rel.id && r.discovery?.tier && r.discovery.tier !== 'none').length;
  const playlistDeal = s.channelDeals?.platform === 'playlist';
  const inputs: PitchInputs = {
    year, quality, hook, genreFit: genreFit(rel.genre, year), fame: artist?.fame ?? 50, buzz: artist?.buzz ?? 20,
    fans: artist?.fans ?? 0, diehardRatio, playlistDeal, priorEditorialHits: priorHits,
  };
  const score = stats ? editorialPitchScore(inputs) : 0;
  const chances = stats ? editorialTierChances(score, inputs.fame) : null;

  // 平台分账展示值
  const totalStreams = rel.totalStreams ?? 0;
  const monthlyStreams = rel.launched ? (rel.metrics?.streamsTotal ?? 0) * 4.333 : 0;
  const monthlyListeners = artist ? estimateMonthlyListeners(artist.fans, artist.diehardFans) : 0;
  const activeEng = activeEngagementOf(artist);
  const acMult = artistCentricPayoutMult(year, monthlyStreams, monthlyListeners, activeEng);
  const fpMult = fanPoweredPayoutMult(year, diehardRatio);
  const proArtist = monthlyStreams >= 1000 && monthlyListeners >= 500;
  const monetized = streamMonetizationEligible(totalStreams, year);
  const fraudPol = fraudPolicyFor(year);
  const dmBlock = year < DISCOVERY_MODE_FROM_YEAR ? `Discovery Mode 要到 ${DISCOVERY_MODE_FROM_YEAR} 年才上线`
    : (rel.compilation || rel.category === 'dvd' || rel.editionType) ? '精选集 / 合辑 / 影像作品 / 特别版本不走 Discovery Mode'
      : !rel.streaming ? '未开启流媒体发行，无法使用 Discovery Mode'
        : !rel.launched ? '作品上线后才能开启 Discovery Mode'
          : rel.soldCatalog ? '曲库已出售，无法操作'
            : banLeft > 0 ? `人工刷流处罚期间无法开启（剩 ${banLeft} 周）` : '';
  const dmUplift = rel.launched ? boostNow.upliftShare : boostPreview.upliftShare;
  const dmNet = discoveryModeNetMult(dmUplift);

  const doPitch = () => {
    if (pitchBlock) { toast(pitchBlock, 'bad'); return; }
    if (!confirm(`向平台编辑投稿《${rel.title}》？\n\n免费、每张作品仅 1 次，须在发行前至少 ${PITCH_MIN_DAYS} 天提交；按时投稿会锁定关注者 Release Radar，并进入编辑歌单评估（不保证入选）。`)) return;
    reportResult(perform((d) => pitchReleaseEditorialAction(d, rel.id)));
  };
  const doToggleDm = () => {
    if (dmBlock) { toast(dmBlock, 'bad'); return; }
    reportResult(perform((d) => toggleDiscoveryModeAction(d, rel.id)));
  };

  const boostRows: { label: string; key: keyof typeof shownBoost; note: string }[] = [
    { label: '编辑歌单', key: 'editorial', note: '2017+ 投稿入选；按档位 4–10 周衰减' },
    { label: 'Release Radar', key: 'radar', note: '2016+；发行前 ≥7 天投稿满额，未投稿仅自然关注者触达' },
    { label: 'Discover Weekly', key: 'discoverWeekly', note: '2015+；第 2–9 周，收藏率 ≥12% 才触发' },
    { label: 'Daily Mix / Radio 长尾', key: 'dailyMix', note: '2016+；第 4–27 周缓慢释放（高发酵延至 32/40 周）' },
    { label: 'Discovery Mode', key: 'discoveryMode', note: '2021+ 主动开启；Radio/Autoplay/Mixes 推荐语境额外播放' },
    { label: '🧪 流媒体发酵', key: 'ferment', note: '2015+；收藏率/周环比/歌单/短视频累积出的算法长尾，额外 +0–16% 播放' },
  ];

  return (
    <div>
      {/* 顶部总览 */}
      <div className="card" style={{ marginBottom: 14 }}>
        <div className="card-title">🎧 流媒体发现（r70 真实规则）<span className="more">编辑歌单 Pitch × 算法推荐 × Discovery Mode × 平台分账</span></div>
        <div className="row wrap" style={{ gap: 6 }}>
          <span className="chip">{year} 年</span>
          <span className="chip">{rel.kind === 'single' ? '单曲' : '专辑 / EP'}</span>
          {disc.pitchedAbsWeek != null && tier !== 'none' && <span className="chip gold">{tdef.icon} {disc.playlist ?? tdef.name}</span>}
          {disc.pitchedAbsWeek != null && tier === 'none' && <span className="chip">编辑投稿未入选</span>}
          {disc.pitchedAbsWeek == null && year >= EDITORIAL_PITCH_FROM_YEAR && <span className="chip">尚未投稿编辑歌单</span>}
          {disc.discoveryMode && <span className="chip purple">🤖 Discovery Mode 开启中</span>}
          {fermentVal > 0 && <span className={`chip ${fermentVal >= 55 ? 'gold' : fermentVal >= 30 ? 'green' : ''}`}>🧪 流媒体发酵 {fermentVal.toFixed(0)} · {fermentLv.icon}{fermentLv.label}</span>}
          <span className="chip">累计播放 {fmtNum(totalStreams)}</span>
          <span className={`chip ${shownBoost.total >= 0.2 ? 'green' : shownBoost.total >= 0.08 ? 'gold' : ''}`}>
            {rel.launched ? '本周发现加成' : '上线后首周预览'} {pct1(shownBoost.total)}
          </span>
        </div>
        <div className="tiny muted" style={{ marginTop: 6 }}>
          {year < 2013
            ? '⏳ 流媒体时代（2013+）之前没有歌单 / 算法推荐机制：2013 年流媒体计入 Hot 100，2015 年 Discover Weekly、2016 年 Release Radar、2017 年编辑歌单投稿才依次出现。'
            : `流媒体发现是 2013 年后单曲走红的主引擎：编辑歌单投稿（2017+ 免费、发行前 ≥${PITCH_MIN_DAYS} 天、每作一次）→ Release Radar（关注者）→ Discover Weekly（收藏率驱动）→ Daily Mix 长尾；2021 年起可用 Discovery Mode（30% 推荐语境佣金）；2024 年起 1,000 流年门槛生效。`}
        </div>
      </div>

      {/* r71：流媒体发酵 */}
      <div className="card" style={{ marginBottom: 14 }}>
        <div className="card-title">🧪 流媒体发酵 <span className="more">r71 慢热养成：收藏率 / 周环比留存 / 编辑歌单 / Discovery Mode / 短视频网红扩散累积算法长尾</span></div>
        <div className="row wrap" style={{ gap: 6, marginBottom: 8 }}>
          <span className={`chip ${fermentVal >= 55 ? 'gold' : fermentVal >= 30 ? 'green' : ''}`}>{fermentLv.icon} {fermentLv.label} · {fermentVal.toFixed(1)}/100</span>
          {disc.fermentPeak != null && disc.fermentPeak > 0 && <span className="chip">历史峰值 {disc.fermentPeak.toFixed(1)}</span>}
          {(disc.fermentMilestone ?? 0) >= FERMENT_MATURE_THRESHOLD && <span className="chip gold">🚀 已触发发酵成熟播报</span>}
          <span className="chip">本周收藏率预估 {pctInt(saveRate)}</span>
          {rel.launched && <span className="chip">算法长尾加成 {pct1(shownBoost.ferment)}</span>}
        </div>
        <div style={{ marginBottom: 8 }}><Bar value={fermentVal} max={100} color={fermentVal >= 55 ? '#c08a2e' : '#4f8a5b'} /></div>
        <div className="grid g4" style={{ gap: 8 }}>
          <KPI k="额外流媒体" v={pct1(fermentFx.streamLift)} s="发酵长尾直接叠加到每周播放" />
          <KPI k="Discover Weekly 最长周期" v={`${fermentFx.discoverMaxWeeks} 周`} s="基础 8 周；≥40 延至 12 周、≥70 延至 16 周" />
          <KPI k="Discover 收藏率门槛" v={pctInt(fermentFx.saveRateThreshold)} s="基础 12%；≥50 发酵降至 10%" />
          <KPI k="电台反哺加播" v={`+${(fermentFx.radioPickupBonus * 100).toFixed(1)}pp`} s="流媒体破圈后电台节目总监更愿主动加播" />
        </div>
        <div className="small" style={{ marginTop: 8, lineHeight: 1.65 }}>
          <b>怎么发酵：</b>每推进一周按「收藏率高于 12% 的幅度 + 周播放环比增长（负增长扣分）+ 编辑歌单在榜 + Discovery Mode + TikTok/网红投放 + 作品口碑」计算增量，并扣除 14% 自然衰减：
          收藏率高、周环比稳住或逆跌、歌单/短视频助推越强，发酵值越能滚大（10 萌芽 / 30 升温 / 55 破圈 / 75 爆款发酵）；歌红人不红的 sleeper hit 可靠连续 8–16 周发酵走长线，达到 70 时自动发布「流媒体发酵成熟」新闻并再 +5 热度。
          {rel.launched && (shownBoost.saveRate < 0.12 ? ' ⚠️ 当前收藏率低于 Discover Weekly 触发线，算法接手偏弱。' : '')}
        </div>
        <div className="tiny muted" style={{ marginTop: 5, lineHeight: 1.6 }}>
          现实参照：TikTok / Shorts 二次传播、Spotify 算法长尾与 sleeper hit（如 The Night We Met、Evergreen 等发行数年后靠流媒体/短视频持续发酵回榜）——流媒体发酵是「慢热好歌」在 2015 年后的主要翻红路径；与电台发酵（作品页「📻 电台拍台」）互相反哺。
        </div>
      </div>

      <div className="grid g2" style={{ gap: 14, alignItems: 'start' }}>
        {/* 编辑歌单投稿 */}
        <div className="card">
          <div className="card-title">📨 编辑歌单投稿（Pitch）<span className="more">Spotify for Artists 式免费投稿</span></div>
          {year < EDITORIAL_PITCH_FROM_YEAR ? (
            <div className="notice small">
              📅 编辑歌单公开投稿系统要到 <b>{EDITORIAL_PITCH_FROM_YEAR} 年</b>才开放（Spotify for Artists）。此前歌单由平台编辑 / 电台内部排定；
              {year >= 2015 ? ' 2015 年起 Discover Weekly、2016 年起 Release Radar 已开始自动推荐。' : ' 算法推荐要到 2015–2016 年才出现。'}
            </div>
          ) : disc.pitchedAbsWeek != null ? (
            <>
              {tier !== 'none' ? (
                <>
                  <div className="row wrap" style={{ gap: 6 }}>
                    <span className="chip gold">{tdef.icon} {tdef.name}</span>
                    <span className="chip">{disc.playlist ?? tdef.label}</span>
                    <span className="chip">评估分 {disc.pitchScore != null ? disc.pitchScore.toFixed(1) : '—'}</span>
                    <span className="chip">推荐力度 {pctInt(strength)}</span>
                  </div>
                  <div className="small" style={{ marginTop: 8 }}>{tdef.desc}</div>
                  <div className="small" style={{ marginTop: 6 }}>
                    生效周期：上线第 1 周起约 <b>{tdef.lifespanWeeks} 周</b>（专辑以主打曲投稿按 70% 计，首周约 {pct1(firstEditorial)}）。
                    {rel.launched
                      ? (weeksLeft > 0
                        ? ` 当前上线第 ${wkNow + 1} 周：本周编辑歌单加成 ${pct1(nowEditorial)}，还剩约 ${weeksLeft} 周。`
                        : ` 已结束（上线第 ${wkNow + 1} 周；歌单推荐期已过）。`)
                      : ' 发行后自动生效。'}
                  </div>
                </>
              ) : (
                <div className="notice small">
                  投稿已完成但<b>未入选编辑歌单</b>（评估分 {disc.pitchScore != null ? disc.pitchScore.toFixed(1) : '—'}）。
                  按时投稿已为关注者锁定 Release Radar；当前收藏率预估 {pctInt(saveRate)}，
                  {saveRate >= SAVE_RATE_DISCOVER_THRESHOLD ? '第 2 周起 Discover Weekly 仍可能接手推荐。' : `低于 Discover Weekly 触发线（${pctInt(SAVE_RATE_DISCOVER_THRESHOLD)}），算法接手概率低。`}
                </div>
              )}
            </>
          ) : banLeft > 0 ? (
            <div className="notice small" style={{ borderColor: 'var(--bad)' }}>
              🚫 <b>编辑歌单处罚中</b>：人工刷流被平台识别后 {fraudPol.banWeeks} 周内不能投稿 / 入选编辑歌单，还需 <b>{banLeft} 周</b>解封（累计被抓 {disc.fraudStrikes ?? 0} 次）。
            </div>
          ) : pitchBlock ? (
            <div className="notice small">⌛ {pitchBlock}。{rel.launched ? '上线后不可再投稿编辑歌单，但算法推荐仍会自动运行。' : '请在发行前至少 7 天（更早 4–6 周更佳）提交。'}</div>
          ) : (
            <>
              <div className="small">
                免费、每张作品仅 1 次，须在发行前 <b>至少 {PITCH_MIN_DAYS} 天</b>提交（建议提前 4–6 周）。按时投稿会<b>锁定关注者 Release Radar</b>，并进入编辑歌单评估——投稿不保证入选，编辑看重质量 / 抓耳、流派语境与艺人上升势头。
              </div>
              {!stats && <div className="notice small" style={{ marginTop: 8 }}>缺少曲目质量数据：无法评估投稿。旧存档或非标准作品可照常上线，但无法投稿。</div>}
              {stats && chances && (
                <>
                  <div className="grid g3" style={{ gap: 6, marginTop: 8 }}>
                    <KPI k="综合评估分" v={score.toFixed(1)} s="质量 30% + 抓耳 26% + 名气 12% + 流派 8% + 话题 7% + 粉丝 6% + 死忠 5% + 编辑关系 6%" />
                    <KPI k="收藏率预估" v={pctInt(saveRate)} s="决定 Discover Weekly 是否接手" />
                    <KPI k="编辑关系" v={playlistDeal ? '推荐位协议 ✓' : priorHits > 0 ? `曾入选 ${priorHits} 次` : '普通'} s="签约 DSP 推荐位协议 / 历史入选加分" />
                  </div>
                  <div style={{ marginTop: 8 }}>
                    {([['flagship', '旗舰热单'], ['new_music_friday', '新歌速递'], ['genre', '流派旗舰'], ['mood', '场景歌单'], ['none', '未入选']] as const).map(([k, label]) => (
                      <div key={k} className="row" style={{ gap: 8, marginBottom: 3 }}>
                        <span className="tiny" style={{ width: 62 }}>{label}</span>
                        <div className="grow"><Bar value={chances[k] * 100} max={100} color={k === 'flagship' ? '#c08a2e' : k === 'new_music_friday' ? '#b5442c' : k === 'genre' ? '#2f6f68' : k === 'mood' ? '#5b6e8a' : '#8a8a8a'} /></div>
                        <span className="tiny mono" style={{ width: 42, textAlign: 'right' }}>{(chances[k] * 100).toFixed(1)}%</span>
                      </div>
                    ))}
                  </div>
                  <div className="tiny muted" style={{ marginTop: 5 }}>概率随评估分与名气上升：评估分越高越容易进编辑歌单；旗舰热单需要足够名气（名气 &lt;35 基本无缘），新歌速递与名气正相关。</div>
                  <div className="row" style={{ gap: 8, marginTop: 10 }}>
                    <button className="btn primary" onClick={doPitch}>🎧 投稿编辑歌单（免费 · 每作一次）</button>
                    <span className="tiny muted">第 {Math.max(0, launchAbs - now)} 周后发行 · 投稿截止前仍可提交</span>
                  </div>
                </>
              )}
            </>
          )}
          {year >= EDITORIAL_PITCH_FROM_YEAR && (
            <div className="tiny muted" style={{ marginTop: 8 }}>
              规则：发行前 ≥{PITCH_MIN_DAYS} 天投稿 → 关注者 Release Radar（必得）+ 编辑歌单评估（不保证）；上线后不可再投；每作仅 1 次。
              {playlistDeal ? ' 已签主流 DSP 推荐位协议：与编辑关系更好（并带来流媒体收入 ×1.12）。' : ''}
            </div>
          )}
        </div>

        {/* 本周发现加成 */}
        <div className="card">
          <div className="card-title">📈 {rel.launched ? `本周发现加成（上线第 ${wkNow + 1} 周）` : '上线后首周预览'}<span className="more">相对基础播放的百分比增量</span></div>
          <div className="row wrap" style={{ gap: 6, marginBottom: 8 }}>
            <span className="chip gold">合计 {pct1(shownBoost.total)}</span>
            <span className="chip">收藏率预估 {pctInt(saveRate)}</span>
            {rel.launched && wkNow > 26 && <span className="chip">已进入长尾期</span>}
            {!rel.launched && <span className="chip">作品尚未上线：按发行第 1 周预览</span>}
          </div>
          <div style={{ marginBottom: 8 }}><Bar value={Math.min(60, shownBoost.total * 100)} max={60} color="#2f6f68" /></div>
          <table className="plain">
            <thead><tr><th>来源</th><th className="right">加成</th><th>规则</th></tr></thead>
            <tbody>
              {boostRows.map((r) => (
                <tr key={r.key}>
                  <td>{r.label}</td>
                  <td className="right mono">{pct1(shownBoost[r.key] as number)}</td>
                  <td className="tiny muted">{r.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="tiny muted" style={{ marginTop: 6 }}>
            收藏率预估由质量 / 抓耳决定（{pctInt(saveRate)}）：≥{pctInt(SAVE_RATE_DISCOVER_THRESHOLD)} 才会触发 Discover Weekly；每高 10 个百分点，第 2 周 Discover Weekly 约多 +3.4pp。
            算法推荐从 2015（Discover Weekly）/ 2016（Release Radar、Daily Mix）起逐年生效；编辑歌单需 2017 年后投稿入选才会出现在上表。
          </div>
          {rel.launched && (
            <div className="tiny muted" style={{ marginTop: 4 }}>
              当前周实际播放 {fmtNum(rel.metrics?.streamsTotal ?? 0)} 中包含以上发现加成；平台分账另按下方门槛与系数结算。
            </div>
          )}
        </div>

        {/* Discovery Mode */}
        <div className="card">
          <div className="card-title">🤖 Discovery Mode<span className="more">2021+ · 无预付 · 30% 推荐语境佣金</span></div>
          {year < DISCOVERY_MODE_FROM_YEAR ? (
            <div className="notice small">📅 Discovery Mode 要到 <b>{DISCOVERY_MODE_FROM_YEAR} 年</b>才上线（Spotify 2021 年起在部分市场测试：Radio / Autoplay / Mixes 算法加权，换取推荐语境录音版税 30% 佣金）。当前年份尚无此工具；同期可按作品页「🛠️ 发行与操作 → 特别企划」使用付费官方展示广告等。</div>
          ) : (
            <>
              <div className="row wrap" style={{ gap: 6 }}>
                <span className={`chip ${disc.discoveryMode ? 'gold' : ''}`}>{disc.discoveryMode ? '已开启' : '未开启'}</span>
                {disc.discoveryModeOnAbsWeek != null && rel.launched && <span className="chip">已运行 {Math.max(0, now - disc.discoveryModeOnAbsWeek)} 周</span>}
                <span className="chip">预计推荐语境播放 {pct1(dmUplift)}</span>
                <span className="chip">推荐语境净收入系数 ×{dmNet.toFixed(3)}</span>
              </div>
              <div className="small" style={{ marginTop: 8 }}>
                开启后平台把你的歌放进 <b>Radio / Autoplay / Mixes</b> 等个性化推荐语境（测算：流媒体约 <b>{pct1(dmUplift)}</b> 增量），
                <b>无任何预付费用</b>；平台只对推荐语境产生的<b>录音版税</b>抽 <b>{Math.round(DISCOVERY_MODE_COMMISSION * 100)}%</b> 佣金（其余播放照常结算，整体收入约 ×{dmNet.toFixed(3)}）。
                上线年度内可随时开关；不替代编辑歌单投稿，也不免 1,000 流年门槛。
              </div>
              {disc.discoveryMode && rel.launched && (
                <div className="tiny muted" style={{ marginTop: 6 }}>本周 Discovery Mode 贡献约 {pct1(shownBoost.discoveryMode)} 播放：这部分推荐语境产生的录音版税已按 30% 佣金计提（对整体流媒体收入的影响约为 ×{dmNet.toFixed(3)}）。</div>
              )}
              {dmBlock ? <div className="notice small" style={{ marginTop: 8 }}>⌛ {dmBlock}</div> : (
                <div className="row" style={{ gap: 8, marginTop: 10 }}>
                  <button className={`btn ${disc.discoveryMode ? '' : 'primary'}`} onClick={doToggleDm}>{disc.discoveryMode ? '关闭 Discovery Mode' : '开启 Discovery Mode'}</button>
                  <span className="tiny muted">{disc.discoveryMode ? '关闭后不再抽 30% 佣金，推荐增量随之取消。' : '开启后立即生效；想冲榜又愿意让出部分版税时使用。'}</span>
                </div>
              )}
            </>
          )}
        </div>

        {/* 平台分账与门槛 */}
        <div className="card">
          <div className="card-title">🪙 平台分账、门槛与防刷（r70）<span className="more">年度粒度规则</span></div>
          <div className="small" style={{ display: 'grid', gap: 8 }}>
            <div style={{ background: 'var(--card-2)', borderRadius: 8, padding: '8px 10px' }}>
              <b>🎚️ Spotify 1,000 流年门槛（{STREAM_MONETIZATION_FROM_YEAR} 起）</b>
              <div className="tiny muted" style={{ marginTop: 3 }}>
                曲目须在过去 12 个月达到 {fmtNum(STREAM_MONETIZATION_MIN_STREAMS)} 次播放才产生录音版税（出版版税不受影响）；门槛把不足 1,000 流曲目的版税重新分给专业艺人。
              </div>
              <div className="row wrap" style={{ gap: 6, marginTop: 5 }}>
                <span className="chip">累计播放 {fmtNum(totalStreams)}</span>
                {year < STREAM_MONETIZATION_FROM_YEAR
                  ? <span className="chip">尚未生效（2024 起）</span>
                  : monetized
                    ? <span className="chip green">已达门槛 ✓ 录音版税照常结算</span>
                    : <span className="chip red">未达 1,000 流：本周录音版税为 0</span>}
              </div>
            </div>
            <div style={{ background: 'var(--card-2)', borderRadius: 8, padding: '8px 10px' }}>
              <b>⚖️ Artist-Centric 分账（{ARTIST_CENTRIC_FROM_YEAR} 起，Deezer × UMG 式）</b>
              <div className="tiny muted" style={{ marginTop: 3 }}>
                专业艺人（月 ≥1,000 流且 ≥500 独立听众）×1.06，听众主动搜索 / 收藏 / 主动点播再 +0.04（×1.10）；未达标 / 噪音内容 ×0.94，池子向专业艺人倾斜。
              </div>
              <div className="row wrap" style={{ gap: 6, marginTop: 5 }}>
                {year < ARTIST_CENTRIC_FROM_YEAR
                  ? <span className="chip">尚未生效（2023 起）</span>
                  : !rel.launched
                    ? <span className="chip">上线后评估（当前粉圈主动收听 {pctInt(activeEng)}）</span>
                    : <>
                        <span className="chip">{proArtist ? '专业艺人 ✓' : '未达专业门槛'}</span>
                        <span className="chip">活跃点播 {pctInt(activeEng)}</span>
                        <span className={`chip ${acMult > 1 ? 'green' : 'red'}`}>本周分账系数 ×{acMult.toFixed(2)}</span>
                      </>}
              </div>
            </div>
            <div style={{ background: 'var(--card-2)', borderRadius: 8, padding: '8px 10px' }}>
              <b>💞 Fan-Powered 分账（{FAN_POWERED_FROM_YEAR} 起，SoundCloud 式）</b>
              <div className="tiny muted" style={{ marginTop: 3 }}>按听众实际收听分配（而非全平台播放量均分）：死忠盘厚的艺人更占优，普通流量略被均摊。</div>
              <div className="row wrap" style={{ gap: 6, marginTop: 5 }}>
                <span className="chip">死忠占比 {pctInt(diehardRatio)}</span>
                <span className={`chip ${fpMult >= 1 ? 'green' : ''}`}>{year < FAN_POWERED_FROM_YEAR ? '2021 年起生效' : `分账系数 ×${fpMult.toFixed(2)}`}</span>
              </div>
            </div>
            <div style={{ background: 'var(--card-2)', borderRadius: 8, padding: '8px 10px' }}>
              <b>🚨 人工刷流与 AI 垃圾曲目治理（2024+ / 2025–2026 加严）</b>
              <div className="tiny muted" style={{ marginTop: 3 }}>{fraudPol.note}</div>
              <div className="row wrap" style={{ gap: 6, marginTop: 5 }}>
                <span className={`chip ${fraudPol.active ? 'red' : ''}`}>{fraudPol.active ? `罚金 $${fraudPol.feeUsd}/首/月 + 编辑歌单封禁 ${fraudPol.banWeeks} 周` : '2024 前无固定罚金'}</span>
                {(disc.fraudStrikes ?? 0) > 0 && <span className="chip red">已被抓 {disc.fraudStrikes} 次</span>}
                {banLeft > 0 && <span className="chip red">歌单封禁剩 {banLeft} 周</span>}
                {!rel.launched && <span className="chip">疑似 AI 曲目掉到门槛以下概率 ×10（2026+ 规则背景）</span>}
              </div>
            </div>
            <div className="tiny muted">
              💳 付费展示广告（Spotify Marquee / Showcase 式：按点击计费、预算 $100–$10,000、约 14 天）属于发行档案「特别企划」里的<b>流媒体官方展示广告大推</b>——钱买不到编辑歌单，编辑歌单只能靠上面的免费 Pitch；Discovery Mode 也不是广告，而是版税换推荐。
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
