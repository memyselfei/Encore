/* r85：正式音乐同步授权面板——待答复 Briefs / 进行中授权 / 历史成交 / 媒体需求与报价基准
 * 买断 vs 低首付 + 后端版税；授权期 / 地域 / 使用方式 / 品类或媒体独家 / 谈判加价 / 曲库出售终止后端。 */
import React, { useState } from 'react';
import { useStore, reportResult } from '../store';
import { Bar, Tabs, fmtMoney } from './components';
import type { ActiveSyncLicense, SyncHistoryItem, SyncOffer } from '../game/types';
import {
  SYNC_EXCLUSIVE_LABEL, SYNC_MEDIA, SYNC_TERRITORY_LABEL, SYNC_USAGE_LABEL, acceptSyncBrief, declineSyncBrief, haggleSyncBrief, haggleSyncChance,
  syncConflict, syncEligiblePool, syncMediaListForYear,
} from '../game/sync';

type SubTab = 'offers' | 'active' | 'history' | 'media';

const SYNC_END_REASON: Record<SyncHistoryItem['endReason'], { label: string; cls: string }> = {
  completed: { label: '授权到期', cls: 'green' },
  sold_catalog: { label: '曲库出售终止', cls: 'gold' },
};

const pct = (n: number) => `${Math.round(n * 100)}%`;

export function SyncPanel() {
  const { state, perform } = useStore();
  const s = state!;
  const [tab, setTab] = useState<SubTab>('offers');
  const st = s.syncBusiness;
  const briefs = st?.briefs ?? [];
  const licenses = st?.licenses ?? [];
  const history = st?.history ?? [];
  const totalUpfront = st?.totalUpfront ?? 0;
  const totalBackend = st?.totalBackend ?? 0;
  const total = totalUpfront + totalBackend;
  const eligible = syncEligiblePool(s).length;
  const available = syncMediaListForYear(s.date.year);
  const allMedia = Object.values(SYNC_MEDIA);
  const relOf = (id: string) => s.releases.find((r) => r.id === id);
  const artistNameOf = (id: string) => (s.artists.find((a) => a.id === id) ?? s.alumni.find((a) => a.id === id))?.name ?? '未知艺人';

  const doAccept = (b: SyncOffer, choice: 'buyout' | 'backend') => reportResult(perform((d) => acceptSyncBrief(d, b.id, choice)));
  const doDecline = (b: SyncOffer) => { perform((d) => declineSyncBrief(d, b.id)); };
  const doHaggle = (b: SyncOffer) => reportResult(perform((d) => haggleSyncBrief(d, b.id)));

  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="grid g4">
        <div className="kpi"><div className="k">待答复正式同步 Brief</div><div className="v">{briefs.length} 份</div><div className="s">每 2 周一波 · 最高 4 份待答复 · 仅已发行且未卖断 / 非特别版作品可授权</div></div>
        <div className="kpi"><div className="k">进行中正式授权</div><div className="v">{licenses.length} 份</div><div className="s">同一作品最多 2 份；媒体独家 / 品类独家期间自动阻止冲突 Brief</div></div>
        <div className="kpi"><div className="k">累计正式同步入账</div><div className="v">{fmtMoney(total)}</div><div className="s">首付 {fmtMoney(totalUpfront)} + 后端版税 {fmtMoney(totalBackend)}（计入财报「其他收入」）</div></div>
        <div className="kpi"><div className="k">可授权作品 / 本年媒体</div><div className="v">{eligible} 首 / {available.length} 类</div><div className="s">收件箱另有「快速同步许可」小额买断 · 正式大片 Brief 在此处理</div></div>
      </div>

      <div className="notice small" style={{ lineHeight: 1.65 }}>
        🎬 <b>正式音乐同步授权写实（r85）</b>：同步授权让音乐进入影视 / 广告 / 游戏 / 预告片 / 综艺 / 体育赛事转播，通常涉及录音母带权与词曲权两侧
        （游戏内本公司包办成交与后端代收）。本面板处理「正式 Major Sync」：<b>流媒体剧集、院线电影、电视网剧、电影预告片、全国 / 区域广告、AAA / 独立游戏、综艺、品牌联名、体育赛事</b>（按年代解锁）。
        每份 Brief 含<b>使用方式</b>（背景 / 重头戏 / 主题曲 / 预告片 / 游戏内）、<b>地域</b>（美国 / 北美 / 全球）、<b>授权期</b>（13 周–10 年）、
        <b>独家</b>（非独家 / 品类独家如汽车饮料 / 媒体独家）与曝光强度——全球、重头戏、长期、独家与 hero 使用都更贵。
        <b>两种收款方案</b>：① 买断（全额首付立即入账，无后端）；② 低首付 + 后端版税（约 55% 买断价首付 + 每周后端表演版税 × 后端周数，影视 / 全国广告反复播出时后端可能远超首付）。
        后端版税每周计入周报「其他收入」；授权期到期自动归档到历史成交；<b>若作品曲库被出售，后端版税立即停止并归档</b>。
        「谈判加价」每份 Brief 限 1 次（成功报价 +10%–21%，失败维持原价）；商务经纪每星提升报价约 2.5% 与谈判成功率；创作型艺人（艺术倾向 &gt; 72）不会被自动接单签下广告 Brief。
        现实参照：Kate Bush《Running Up That Hill》因《怪奇物语》S4 翻红、Metallica《Master of Puppets》借同一季首进 Hot 100、《Saltburn》让《Murder on the Dancefloor》重回英国榜 Top 2。
      </div>

      <Tabs
        value={tab}
        onChange={(v) => setTab(v as SubTab)}
        tabs={[
          { id: 'offers', label: `📨 待答复 Brief (${briefs.length})` },
          { id: 'active', label: `📝 进行中授权 (${licenses.length})` },
          { id: 'history', label: `📚 历史成交 (${history.length})` },
          { id: 'media', label: `🎚️ 媒体需求与基准 (${available.length}/${allMedia.length})` },
        ]}
      />

      {tab === 'offers' && (
        <div className="col" style={{ gap: 10 }}>
          {briefs.length === 0 && (
            <div className="empty">
              目前没有正式同步 Brief。作品发行并积累热度 / 知名度后，每 2 周会有音乐监制、片方或品牌方发来邀约；
              正式 Brief 与收件箱的「快速同步许可（小额一次性买断）」相互独立，可同时存在。
            </div>
          )}
          {briefs.map((b) => {
            const rel = relOf(b.releaseId);
            const artist = s.artists.find((a) => a.id === b.artistId) ?? s.alumni.find((a) => a.id === b.artistId);
            const def = b.mediaKey ? SYNC_MEDIA[b.mediaKey] : null;
            const backend = b.backendOption;
            const conflict = syncConflict(s, b.releaseId, b.exclusive ?? 'none', b.exclusiveCategory);
            const sold = !!rel?.soldCatalog || !rel;
            const blockReason = sold ? '作品已不可授权（已售曲库 / 不存在）' : conflict;
            const chance = artist ? haggleSyncChance(s, b, artist, rel) : 0;
            const backendTotal = backend ? backend.upfront + backend.weeklyRoyalty * backend.weeks : 0;
            return (
              <div key={b.id} className="card" style={{ padding: '12px 14px' }}>
                <div className="row between wrap" style={{ gap: 8 }}>
                  <div>
                    <div className="card-title" style={{ margin: 0 }}>{b.title}</div>
                    <div className="tiny muted" style={{ marginTop: 3 }}>作品：《{rel?.title ?? '未知作品'}》 · 艺人：<b>{artist?.name ?? artistNameOf(b.artistId)}</b> · 客户：{b.clientName} · 媒体：{def?.label ?? b.mediaType}</div>
                  </div>
                  <div className="row wrap" style={{ gap: 4 }}>
                    <span className="chip blue">{def?.icon} {def?.label}</span>
                    <span className="chip">{b.usageLabel ?? SYNC_USAGE_LABEL[b.usage ?? 'featured']}</span>
                    <span className="chip">{SYNC_TERRITORY_LABEL[b.territory ?? 'worldwide']}</span>
                    <span className="chip">授权期 {b.termWeeks ?? def?.defaultTerm ?? 52} 周</span>
                    <span className={`chip ${(b.exclusive ?? 'none') !== 'none' ? 'gold' : ''}`}>{SYNC_EXCLUSIVE_LABEL[b.exclusive ?? 'none']}{b.exclusiveCategory ? `：${b.exclusiveCategory}` : ''}</span>
                    {b.hero && <span className="chip green">重头戏 / 主视觉</span>}
                    <span className="chip">曝光强度 {b.reach ?? 0}/100</span>
                  </div>
                </div>
                <div className="small" style={{ margin: '6px 0', lineHeight: 1.55 }}>{b.desc}</div>
                <div className="row wrap" style={{ gap: 6, marginBottom: 6 }}>
                  <span className="chip gold">买断 {fmtMoney(b.fee)} · 立即入账</span>
                  {backend && <span className="chip blue">后端方案：首付 {fmtMoney(backend.upfront)} + 每周 {fmtMoney(backend.weeklyRoyalty)} × {backend.weeks} 周（合计约 {fmtMoney(backendTotal)}）</span>}
                  <span className="chip">曝光：歌曲热度 +{b.heatBoost} · 话题度 +{b.buzzBoost} · 立即生效</span>
                </div>
                <div className="row wrap" style={{ gap: 6, alignItems: 'center' }}>
                  <button className="btn small primary" disabled={!!blockReason} title={blockReason ?? '全额买断，立即入账'} onClick={() => doAccept(b, 'buyout')}>💰 接受买断（入账 {fmtMoney(b.fee)}）</button>
                  <button className="btn small" disabled={!!blockReason || !backend || backend.weeklyRoyalty <= 0} title={blockReason ?? '首付较低，后端版税按周入账至授权期结束'} onClick={() => doAccept(b, 'backend')}>🎞️ 后端方案（首付 {backend ? fmtMoney(backend.upfront) : '—'}）</button>
                  <button className="btn small" disabled={!artist || !!b.haggleUsed} title={b.haggleUsed ? '本 Brief 已谈过价' : `成功率约 ${pct(chance)}，成功报价提高 10%–21%；失败维持原价`} onClick={() => doHaggle(b)}>📈 谈判加价（成功率 {pct(chance)}）</button>
                  <button className="btn small ghost" onClick={() => doDecline(b)}>谢绝</button>
                  {blockReason && <span className="tiny" style={{ color: 'var(--bad)' }}>不可签：{blockReason}</span>}
                  {b.haggleUsed && !blockReason && <span className="tiny muted">本 Brief 已使用过加价谈判（客户不会再让步）。</span>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'active' && (
        <div className="col" style={{ gap: 10 }}>
          {licenses.length === 0 && <div className="empty">目前没有进行中的正式同步授权。到「待答复 Brief」接受买断或后端方案后，会在这里追踪授权期与后端版税。</div>}
          {licenses.map((d) => {
            const rel = relOf(d.releaseId);
            const def = SYNC_MEDIA[d.mediaKey];
            const weeksDone = Math.max(0, d.termWeeks - d.weeksLeft);
            const progress = d.termWeeks > 0 ? (weeksDone / d.termWeeks) * 100 : 0;
            const sold = !!rel?.soldCatalog || !rel;
            return (
              <div key={d.id} className="card" style={{ padding: '12px 14px' }}>
                <div className="row between wrap" style={{ gap: 8 }}>
                  <div>
                    <div className="card-title" style={{ margin: 0 }}>{d.icon} {d.title}</div>
                    <div className="tiny muted" style={{ marginTop: 3 }}>作品：《{d.releaseTitle}》 · 艺人：<b>{d.artistName}</b> · 客户：{d.clientName} · {d.mediaTypeLabel}</div>
                  </div>
                  <div className="row wrap" style={{ gap: 4 }}>
                    <span className="chip blue">剩余 {d.weeksLeft} / {d.termWeeks} 周</span>
                    <span className="chip">{d.usageLabel}</span>
                    <span className="chip">{d.territoryLabel}</span>
                    <span className={`chip ${d.exclusive !== 'none' ? 'gold' : ''}`}>{SYNC_EXCLUSIVE_LABEL[d.exclusive]}{d.exclusiveCategory ? `：${d.exclusiveCategory}` : ''}</span>
                    <span className={`chip ${d.choice === 'backend' ? 'green' : ''}`}>{d.choice === 'backend' ? '低首付 + 后端版税' : '一次性买断'}</span>
                    {sold && <span className="chip red">曲库已出售：后端停止</span>}
                  </div>
                </div>
                <div style={{ margin: '8px 0 6px' }}><Bar value={progress} color={sold ? '#c0392b' : '#2f6f68'} /></div>
                <div className="row wrap" style={{ gap: 6 }}>
                  <span className="chip">首付 {fmtMoney(d.upfrontFee)}</span>
                  {d.choice === 'backend' ? (
                    <>
                      <span className="chip">后端版税 {fmtMoney(d.weeklyRoyalty)}/周 · 剩余 {d.royaltyWeeksLeft}/{d.royaltyWeeksTotal} 周</span>
                      <span className="chip gold">累计后端 {fmtMoney(d.totalRoyaltyPaid)}</span>
                    </>
                  ) : <span className="chip">买断方案：无后端版税</span>}
                  <span className="chip green">累计入账 {fmtMoney(d.totalPaid)}</span>
                  <span className="chip">开始于第 {d.startedAbsWeek} 周 · 已执行 {weeksDone} 周</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'history' && (
        <div className="card">
          <div className="card-title">📚 正式同步授权历史成交 <span className="more">最近 {Math.min(30, history.length)} 笔 / 共 {history.length} 笔</span></div>
          {history.length === 0 ? <div className="empty">还没有已结束的正式同步授权。授权期到期或因曲库出售终止后会记录在这里（含首付、累计后端、总入账与独家类型）。</div> : (
            <table className="plain">
              <thead><tr><th>作品 / 客户</th><th>媒体</th><th>方案</th><th>独家</th><th>年限</th><th className="right">首付</th><th className="right">累计后端</th><th className="right">总入账</th><th>结束原因</th></tr></thead>
              <tbody>
                {history.slice(0, 30).map((h) => (
                  <tr key={h.id}>
                    <td><b>《{h.releaseTitle}》</b> · {h.artistName}<div className="tiny muted">{h.clientName}</div></td>
                    <td>{SYNC_MEDIA[h.mediaKey]?.icon} {h.mediaTypeLabel}</td>
                    <td>{h.choice === 'backend' ? '低首付 + 后端' : '买断'}</td>
                    <td className="small">{SYNC_EXCLUSIVE_LABEL[h.exclusive]}</td>
                    <td className="small">{h.startedYear}–{h.endedYear} · {h.weeks} 周</td>
                    <td className="right mono">{fmtMoney(h.upfrontFee)}</td>
                    <td className="right mono">{h.totalRoyaltyPaid > 0 ? fmtMoney(h.totalRoyaltyPaid) : '—'}</td>
                    <td className="right mono b">{fmtMoney(h.totalPaid)}</td>
                    <td><span className={`chip ${SYNC_END_REASON[h.endReason].cls}`}>{SYNC_END_REASON[h.endReason].label}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === 'media' && (
        <div className="card">
          <div className="card-title">🎚️ 同步媒体需求与报价基准 · {s.date.year} 年已开放 {available.length} / {allMedia.length} 类 <span className="more">数据为相对倍率；实际报价 = 核心报价（知名度 / 歌热度 / 风格）× 媒体 × 使用方式 × 地域 × 授权期 × 独家 × hero</span></div>
          <table className="plain">
            <thead><tr><th>媒体类型</th><th>开放</th><th className="right">起始年</th><th className="right">买断基准</th><th className="right">后端倍数</th><th>常用授权期</th><th>常见独家</th><th>说明</th></tr></thead>
            <tbody>
              {allMedia.slice().sort((a, b) => a.fromYear - b.fromYear).map((m) => {
                const open = m.fromYear <= s.date.year;
                return (
                  <tr key={m.key} style={{ opacity: open ? 1 : 0.55 }}>
                    <td><b>{m.icon} {m.label}</b></td>
                    <td>{open ? <span className="chip green">已开放</span> : <span className="chip">未解锁</span>}</td>
                    <td className="right mono">{m.fromYear}</td>
                    <td className="right mono">×{m.baseMult.toFixed(2)}</td>
                    <td className="right mono">×{m.backendMult.toFixed(2)}</td>
                    <td className="small">{m.termOptions.map((w) => `${w} 周`).join(' / ')}</td>
                    <td className="small">{(m.exclusiveChance * 100).toFixed(0)}% 概率品类 / 媒体独家</td>
                    <td className="tiny muted">{m.desc}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="tiny muted" style={{ marginTop: 8 }}>
            后端方案：首付 = 买断价 × 55%；后端周版税 = 买断价 × 媒体后端倍数 × 浮动（约 0.86–1.14）÷ 后端周数；后端周数不超过授权期。
            买断方案：全额首付立即入账，无后端。后端版税每周计入周报「其他收入」；同一作品最多 2 份活跃授权；媒体独家期间不能再签任何其他正式同步、品类独家期间阻断同品类竞品用途。
          </div>
        </div>
      )}
    </div>
  );
}

export function syncLicenseSummary(d: ActiveSyncLicense): string {
  return `${d.clientName} · ${d.mediaTypeLabel} · ${d.choice === 'backend' ? `首付 ${fmtMoney(d.upfrontFee)} + 后端 ${fmtMoney(d.weeklyRoyalty)}/周` : `买断 ${fmtMoney(d.upfrontFee)}`}`;
}
