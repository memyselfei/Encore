/* 作品运营面板（r29 重构）：词曲/制作署名、实体制造与库存（全球工厂网络 + AI 自动补货 + 自定义倍数/追单/清仓）、
 * MV 制作（单曲歌词版先导→正式 MV；专辑曲目选歌/风格/档位拍摄与补拍）、冲榜工具、单曲返工、再版衍生、影像 DVD（与 MV 分开）。 */
import React, { useState } from 'react';
import { useStore, reportResult } from '../store';
import type { Release, Tour } from '../game/types';
import { DVD_TIERS, DVD_EXTRAS, VIDEO_WORK_TYPES, mvTierDef } from '../game/releaseextras';
import { MV_TIERS, MV_STYLES } from '../game/mvdata';
import {
  releaseLyricVideoAction, releaseOfficialMvAction, remasterReleaseAction, releaseVideoWorkAction, releaseTourDvdAction, tourRecordShowAction, buySoftArticleAction, brushScoreAction, useChartToolAction, pressingOrderAction, clearanceStockAction, reworkSingleAction, shootTrackMvAction, setPressingPlanAction, deluxeRemixSingleAction,
} from '../game/actions';
import { mfgUnitCostMult, mfgDef, mfgRegionCapacities, mfgWeeklyCapacity, mfgMonthlyCapacity, mfgSetupFee, MFG_REGIONS } from '../game/companyplus';
import { demandEstimate, orderQtyForMult, productionQueueWeeks } from '../game/pressing';
import { roleStaff } from '../game/roles';
import { localQuoteText } from '../game/revieweco';
import { CHART_TOOLS, chartToolAvailable, chartToolUses } from '../game/charttools';
import { dollarScale } from '../game/eras';
import { GENRE_MAP } from '../game/genres';
import { Tabs, fmtMoney, fmtNum } from './components';

export function WorkExtrasPanel({ rel, onEditCover }: { rel: Release; onEditCover: () => void }) {
  const { state, perform, toast } = useStore();
  const s = state!;
  const [mvTier, setMvTier] = useState(2);
  const [mvStyle, setMvStyle] = useState(MV_STYLES[0]);
  const [lyricTier, setLyricTier] = useState(2);
  const [vtype, setVtype] = useState<'mv_collection' | 'documentary' | 'live_film'>('mv_collection');
  const [vtier, setVtier] = useState(2);
  const [vextras, setVextras] = useState<string[]>([]);
  const [vtitle, setVtitle] = useState('');
  const [sub, setSub] = useState<string>('mv');
  const [orderMult, setOrderMult] = useState(1);
  const [customMult, setCustomMult] = useState('');
  const [trackPick, setTrackPick] = useState('');
  const [albumMvStyle, setAlbumMvStyle] = useState(MV_STYLES[0]);
  const [albumMvTier, setAlbumMvTier] = useState(2);
  const artist = s.artists.find((a) => a.id === rel.artistId);
  const scale = dollarScale(s.date.year);
  const now = s.date.absWeek;
  const act = (fn: (d: any) => any) => { reportResult(perform((d) => fn(d) as any)); };
  const plan = rel.mvPlan;
  const isSingle = rel.kind === 'single';
  const isDvd = rel.category === 'dvd';
  const isRemix = rel.category === 'remix';
  const proj = rel.projectId ? s.projects.find((p) => p.id === rel.projectId) : undefined;
  const toggleExtra = (id: string) => setVextras((p) => p.includes(id) ? p.filter((x) => x !== id) : [...p, id]);
  const subTabs = [
    { id: 'mv', label: '🎬 MV 制作' },
    ...(rel.pressing || !rel.launched ? [{ id: 'pressing', label: '🏭 实体制造与库存' }] : [{ id: 'pressing', label: '🏭 实体制造与库存' }]),
    ...(rel.review ? [{ id: 'review', label: '📝 乐评生态' }] : []),
    { id: 'tools', label: '🎯 冲榜工具' },
    ...(isSingle ? [{ id: 'rework', label: '💿 Maxi Remix / 返工' }] : [{ id: 'edition', label: '💿 再版衍生' }]),
    ...(artist ? [{ id: 'video', label: '📀 影像 DVD' }] : []),
  ];
  const curSub = subTabs.some((t) => t.id === sub) ? sub : subTabs[0].id;

  // ---------- 影像作品档案 ----------
  if (isDvd) {
    const extras = rel.dvdExtras ?? [];
    return (
      <div className="card" style={{ marginBottom: 14 }}>
        <div className="card-title">📀 影像作品档案 <span className="more">单独售卖的演唱会/纪录片/MV 合集影像（VHS/LD → DVD → 蓝光 → 收藏礼盒）：只进各市场影像榜，不进专辑榜</span></div>
        <div className="grid g4">
          <div className="kpi"><div className="k">综合影像质量</div><div className="v">{rel.videoQuality ?? '—'} 分</div><div className="s">录制场现场 + 影像档位 + 附加内容</div></div>
          <div className="kpi"><div className="k">本周影像销量</div><div className="v">{fmtNum(rel.metrics.units)}</div><div className="s">累计 {fmtNum(rel.totalUnits)} 张</div></div>
          <div className="kpi"><div className="k">附加内容</div><div className="v" style={{ fontSize: 13 }}>{extras.length ? extras.map((id) => DVD_EXTRAS.find((e) => e.id === id)?.name ?? id).join('、') : '无'}</div><div className="s">幕后/评论音轨/追加曲目/写真礼盒</div></div>
          <div className="kpi"><div className="k">影像榜成绩</div><div className="v" style={{ fontSize: 13 }}>{Object.entries(rel.regionChartPos ?? {}).filter(([k]) => k.endsWith(':dvd')).map(([k, v]) => `${k.split(':')[0]} #${v}`).join(' · ') || '本周未上榜'}</div><div className="s">美/日/英/欧四市场影像榜</div></div>
        </div>
        {rel.dvdInfo && (
          <div className="notice small" style={{ marginTop: 8 }}>
            🎤 巡演衍生：<b>{rel.dvdInfo.tourName}</b> · 共 {rel.dvdInfo.tourDates} 场 · 巡演观众 {fmtNum(rel.dvdInfo.tourAttendance)} 人次 · 巡演均分 {rel.dvdInfo.tourRating.toFixed(0)} · 录制场演出姿态 {rel.dvdInfo.vocalMode === 'live' ? '全开麦真唱' : rel.dvdInfo.vocalMode === 'half' ? '半开麦' : rel.dvdInfo.vocalMode === 'lipsync' ? '假唱' : '划水'}。质量取决于被录制那一晚的现场发挥。
          </div>
        )}
        <div className="row wrap" style={{ gap: 6, marginTop: 8 }}>
          <button className="btn small" onClick={onEditCover}>🎨 换封面</button>
        </div>
      </div>
    );
  }

  const mvList = [...(rel.mvList ?? [])].sort((a, b) => b.absWeek - a.absWeek);
  const officialMvs = mvList.filter((m) => !m.isLyric);
  const mvdTracks = new Set(officialMvs.map((m) => m.trackId).filter(Boolean));
  const albumTracks = proj?.tracks ?? [];

  return (
    <div className="card" style={{ marginBottom: 14 }}>
      <div className="card-title">🛠️ 作品运营与发行后操作 {isRemix && <span className="chip gold">混音专辑 · 独立品类 · 进专辑榜</span>} <span className="more">制作时确定的词曲 / 制作署名与分账已锁定，详见作品概览</span></div>
      <Tabs value={curSub} onChange={setSub} tabs={subTabs} />
      {isRemix && (
        <div className="notice small" style={{ marginBottom: 8 }}>
          🎛️ 混音专辑：重混艺人已发行的旧作（不是全新写的新歌）；媒体评分普遍偏低（不影响榜单），商业重点看「对胃口」——夜店/健身/短视频/开车等场景 × 原曲 Hook × 地区口味；流媒体长尾显著高于普通专辑。
        </div>
      )}

      {/* ============================ 🎬 MV 制作 ============================ */}
      {curSub === 'mv' && (
        <div style={{ marginBottom: 12 }}>
          <div className="section-label" style={{ marginTop: 4 }}>🎬 音乐录影带（MV）<span className="tiny muted" style={{ fontWeight: 400 }}> · 宣传物料：不单独售卖，带动热度 / 流媒体 / 销量；专辑发行后可看到全部已拍 MV，未拍的歌可随时补拍</span></div>
          {isSingle ? (
            <>
              <div className="row wrap" style={{ gap: 6, marginBottom: 6 }}>
                <span className="chip">歌词版先导：{plan?.lyricReleased ? `已发 · 质量 ${plan.lyricQuality ?? '—'} · 点击 ${fmtNum(plan.lyricViews ?? 0)}` : '未发'}</span>
                <span className="chip">正式 MV：{plan?.officialReleased ? `已上线 · ${mvTierDef(plan.officialTier ?? 2).name} · ${plan.style ?? ''} · 质量 ${plan.officialQuality ?? '—'}` : '未发'}</span>
                <span className="chip gold">期待值 {plan?.hype ?? 0}/100</span>
                {plan?.hypePaidOff === 'paid' && <span className="chip green">✅ 期待值已兑现</span>}
                {plan?.hypePaidOff === 'backlash' && <span className="chip red">💥 期待值反噬</span>}
                <span className="chip">累计 MV 点击 {fmtNum((plan?.views ?? 0))}（作品视频总点击 {fmtNum(rel.totalVideoStreams ?? 0)}）</span>
                <span className="chip">已投入 {fmtMoney(plan?.budgetSpent ?? 0)}</span>
              </div>
              {rel.launched && !plan?.officialReleased && (
                <>
                  <div className="row wrap" style={{ gap: 6, alignItems: 'center' }}>
                    <span className="small b">歌词版先导</span>
                    {[1, 2, 3].map((t) => <button key={t} className={`opt-btn ${lyricTier === t ? 'sel' : ''}`} onClick={() => setLyricTier(t)}>{t === 1 ? '简笔歌词卡' : t === 2 ? '静态氛围歌词版' : '精修视觉歌词版'} · {fmtMoney(Math.round((600 + t * 900) * scale))}</button>)}
                    <button className="btn tiny primary" disabled={!!plan?.lyricReleased} onClick={() => act((d) => releaseLyricVideoAction(d, rel.id, lyricTier))}>{plan?.lyricReleased ? '已发行' : '🪩 发歌词版先导'}</button>
                  </div>
                  <div className="row wrap" style={{ gap: 6, alignItems: 'center', marginTop: 6 }}>
                    <span className="small b">正式 MV</span>
                    {MV_TIERS.filter((t) => t.tier > 0).map((t) => <button key={t.tier} className={`opt-btn ${mvTier === t.tier ? 'sel' : ''}`} title={t.desc} onClick={() => setMvTier(t.tier)}>{t.tier} 档 · {t.name} · {fmtMoney(Math.round(t.costBase * scale))}</button>)}
                    <select className="input small" style={{ padding: '3px 6px', width: 'auto' }} value={mvStyle} onChange={(e) => setMvStyle(e.target.value)}>
                      {MV_STYLES.map((st) => <option key={st} value={st}>{st}</option>)}
                    </select>
                    <button className="btn tiny primary" onClick={() => act((d) => releaseOfficialMvAction(d, rel.id, mvTier, mvStyle))}>🎬 发正式 MV</button>
                  </div>
                  <div className="tiny muted" style={{ marginTop: 5 }}>建议节奏：先发歌词版吊胃口 → 至少隔 2 周让期待值发酵 → 压上正式 MV 集中兑现（点击/热度/流媒体倍率按期待值放大）。若艺人唱功差、体力低迷或巡演正假唱/划水，期待越高反噬越狠。</div>
                </>
              )}
              {rel.launched && plan?.officialReleased && (
                <div className="tiny muted">MV 路线已走完：{plan.style} · 质量 {plan.officialQuality} 分 · 点击约 {fmtNum(plan.views ?? 0)}。想重拍 MV 可用「Maxi Remix / 返工」并回原版。</div>
              )}
              {!rel.launched && <div className="tiny muted">作品正式发行后才能发行 MV。</div>}
            </>
          ) : (
            <>
              {/* 专辑：MV 列表 + 拍摄/补拍 */}
              <div className="row wrap" style={{ gap: 6, marginBottom: 8 }}>
                <span className="chip">已上线 MV：{mvList.length} 支（正式 {officialMvs.length}{mvList.length > officialMvs.length ? ` · 歌词版 ${mvList.length - officialMvs.length}` : ''}）</span>
                <span className="chip">累计 MV 点击 {fmtNum(mvList.reduce((t, m) => t + (m.views ?? 0), 0))}（作品视频总点击 {fmtNum(rel.totalVideoStreams ?? 0)}）</span>
                {rel.plannedMvs && rel.plannedMvs.length > 0 && !rel.launched && <span className="chip gold">已预拍 {rel.plannedMvs.length} 支 · 发行当周同步上线</span>}
              </div>
              {mvList.length > 0 ? (
                <div className="grid g2" style={{ gap: 7, marginBottom: 10 }}>
                  {mvList.map((m) => (
                    <div key={m.id} className="card flat" style={{ padding: '8px 10px', borderLeft: `3px solid ${m.isLyric ? '#8b7a5b' : m.tier >= 3 ? '#b5442c' : '#2f6f68'}` }}>
                      <div className="row between" style={{ gap: 6 }}>
                        <div className="row wrap" style={{ gap: 5 }}>
                          <b className="small">《{m.trackTitle}》</b>
                          {m.isLyric ? <span className="chip" style={{ fontSize: 10 }}>歌词版先导</span> : <span className={`chip ${m.tier >= 3 ? 'red' : 'green'}`} style={{ fontSize: 10 }}>{m.tier} 档 · {mvTierDef(m.tier).name}</span>}
                          {m.lead && <span className="chip gold" style={{ fontSize: 10 }}>主打 MV</span>}
                        </div>
                        <span className="tiny muted">{m.year} 年第 {m.week} 周</span>
                      </div>
                      <div className="tiny muted" style={{ marginTop: 3 }}>风格：{m.style || '—'} · 质量 {m.quality} 分 · 累计点击 <b>{fmtNum(m.views ?? 0)}</b> · 制作费 {fmtMoney(m.cost ?? 0)}</div>
                      {m.note && <div className="tiny muted" style={{ marginTop: 2 }}>{m.note}</div>}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="tiny muted" style={{ marginBottom: 8 }}>{rel.plannedMvs?.length ? `已预拍 ${rel.plannedMvs.length} 支 MV，将在作品正式发行当周同步上线（预拍曲目：${rel.plannedMvs.map((pm) => albumTracks.find((t) => t.id === pm.trackId)?.title ?? '—').join('、')}）。` : '这张作品还没有 MV。发行前可在「筹备发行」向导里预拍；发行后可在下方选歌补拍任意曲目。'}</div>
              )}
              {rel.launched && (
                <div style={{ padding: '9px 11px', background: 'var(--card-2)', borderRadius: 10 }}>
                  <div className="small b" style={{ marginBottom: 6 }}>🎥 补拍 / 为专辑曲目拍摄 MV</div>
                  {albumTracks.length === 0 ? <div className="tiny muted">这张作品没有可拍摄的曲目（精选集/合集/混音专辑请对单曲或原专辑曲目操作）。</div> : (
                    <>
                      <div className="row wrap" style={{ gap: 6, alignItems: 'center' }}>
                        <span className="small">选曲目</span>
                        <select className="input small" style={{ padding: '3px 6px', width: 'auto', maxWidth: 280 }} value={trackPick} onChange={(e) => setTrackPick(e.target.value)}>
                          <option value="">选择一首还没拍 MV 的曲目…</option>
                          {albumTracks.map((t) => {
                            const shot = mvdTracks.has(t.id);
                            return <option key={t.id} value={t.id} disabled={shot}>{t.trackNo}. {t.title}（{GENRE_MAP[t.genre ?? proj?.genre ?? rel.genre]?.name ?? ''} · 质 {t.quality} / 钩 {t.hook}）{shot ? ' · 已拍' : ''}</option>;
                          })}
                        </select>
                        <span className="small">风格</span>
                        <select className="input small" style={{ padding: '3px 6px', width: 'auto' }} value={albumMvStyle} onChange={(e) => setAlbumMvStyle(e.target.value)}>
                          {MV_STYLES.map((st) => <option key={st} value={st}>{st}</option>)}
                        </select>
                      </div>
                      <div className="row wrap" style={{ gap: 6, alignItems: 'center', marginTop: 6 }}>
                        <span className="small">预算档位</span>
                        {MV_TIERS.filter((t) => t.tier > 0).map((t) => <button key={t.tier} className={`opt-btn ${albumMvTier === t.tier ? 'sel' : ''}`} title={t.desc} onClick={() => setAlbumMvTier(t.tier)}>{t.tier} 档 · {t.name} · {fmtMoney(Math.round(t.costBase * scale))}</button>)}
                      </div>
                      {(() => {
                        const tk = albumTracks.find((t) => t.id === trackPick);
                        const cost = Math.round(mvTierDef(albumMvTier).costBase * scale);
                        const disabled = !tk || s.label.cash < cost;
                        return (
                          <div className="row wrap" style={{ gap: 8, alignItems: 'center', marginTop: 7 }}>
                            <button className="btn small primary" disabled={disabled} title={!tk ? '先选择要拍 MV 的曲目' : s.label.cash < cost ? '现金不足' : ''} onClick={() => { if (tk && confirm(`为《${tk.title}》拍摄「${albumMvStyle}」MV（${mvTierDef(albumMvTier).name}，${fmtMoney(cost)}）？`)) act((d) => shootTrackMvAction(d, rel.id, tk.id, albumMvTier, albumMvStyle)); }}>🎬 {tk ? `为《${tk.title}》拍摄 ${mvTierDef(albumMvTier).name}（${fmtMoney(cost)}）` : `拍摄 MV（${fmtMoney(cost)}）`}</button>
                            <span className="tiny muted">MV 上线当周即拉动热度与点击，并在随后数周带动流媒体与销量；每首歌一支官方 MV。{mvTierDef(albumMvTier).desc}</span>
                          </div>
                        );
                      })()}
                    </>
                  )}
                </div>
              )}
              {!rel.launched && <div className="tiny muted" style={{ marginTop: 6 }}>作品尚未正式发行：预拍 MV 请在「筹备发行」向导的「🎬 MV 预拍」里勾选曲目、风格与档位（费用在向导里结算，发行当周同步上线）；发行后这里可继续补拍。</div>}
            </>
          )}
        </div>
      )}

      {/* ============================ 🏭 实体制造与库存 ============================ */}
      {curSub === 'pressing' && (() => {
        const pr = rel.pressing;
        const def = mfgDef(s);
        const supply = roleStaff(s, 'supply');
        const manager = supply ? `供应链总监 ${supply.name}` : 'AI 库存管家';
        const weekCap = mfgWeeklyCapacity(s);
        const regions = mfgRegionCapacities(s);
        const ema = pr ? demandEstimate(pr) : 0;
        const mult = pr?.reorderMult ?? rel.reorderMult ?? (rel.category === 'dvd' ? 2.2 : rel.kind === 'single' ? 2.6 : 3.0);
        const fee = mfgSetupFee(s);
        return (
          <div style={{ marginBottom: 12 }}>
            <div className="section-label" style={{ marginTop: 4 }}>🏭 全球制造网络与库存台账 <span className="tiny muted" style={{ fontWeight: 400 }}>· 制造不是只有美国一家工厂：美国 / 英国 / 欧洲 / 日本 / 韩国 / 拉美 / 澳新 7 个厂区每周各有产能，所有实体品类（单曲 / 黑胶 / CD / 磁带 / 专辑 / DVD）共用产线</span></div>
            <div className="row wrap" style={{ gap: 5, marginBottom: 6 }}>
              <span className="chip">制造体量 Lv.{def.level} {def.name}</span>
              <span className="chip gold">全球周产能 {fmtNum(weekCap)} 张（月产约 {fmtNum(mfgMonthlyCapacity(s))} 张）</span>
              <span className="chip green">补货负责人：{manager}</span>
              {rel.scheduledLaunchAbsWeek && !rel.launched && <span className="chip blue">⏳ 备货中 · 还有 {Math.max(0, rel.scheduledLaunchAbsWeek - now)} 周正式发行</span>}
              {pr && (<>
                <span className="chip">{rel.initialPressingQty ? '自定首批量' : '首批量'} {fmtNum(pr.initialStock)}</span>
                <span className={`chip ${pr.stock <= Math.max(500, pr.initialStock * 0.1) ? 'red' : 'green'}`}>当前库存 {fmtNum(pr.stock)}</span>
                {(pr.pendingQty ?? 0) > 0 && <span className="chip gold">生产队列 {fmtNum(pr.pendingQty)} 张 · 按当前产能约 {productionQueueWeeks(s, pr)} 周交清</span>}
                {(pr.deliversThisWeek ?? 0) > 0 && <span className="chip">本周入库 +{fmtNum(pr.deliversThisWeek ?? 0)}</span>}
                {(pr.backorder ?? 0) > 0 && <span className="chip red">欠货 {fmtNum(pr.backorder)}</span>}
                <span className="chip">累计缺货流失 {fmtNum(pr.totalLost)} 张（{pr.stockoutWeeks} 周）</span>
                <span className="chip">累计下单 {fmtNum(pr.totalOrdered)}</span>
                <span className="chip">需求 EMA ≈ {fmtNum(ema)} 张/周</span>
                <span className="chip blue">自动补货倍数 ×{mult.toFixed(1)}</span>
                {rel.launched && pr.autoReorderStopped && <span className="chip red">📉 自动补货已停止（销量走弱 · 卖完现有库存即可）</span>}
                {pr.clearance && <span className="chip red">清仓特卖中 · 剩 {pr.clearanceWeeksLeft} 周</span>}
              </>)}
            </div>
            {/* 全球厂区产能表 */}
            <div className="row wrap" style={{ gap: 5, marginBottom: 8 }}>
              {regions.map((r) => <span key={r.id} className="chip" title={`${r.name}厂区：${r.weekly.toLocaleString()} 张/周（月产约 ${r.monthly.toLocaleString()} 张）`}>{r.flag} {r.name} {r.weekly >= 10000 ? `${(r.weekly / 10000).toFixed(r.weekly % 10000 === 0 ? 0 : 1)}万` : r.weekly.toLocaleString()}/周</span>)}
              <span className="chip">开机排产费 {fmtMoney(fee)}/批次</span>
            </div>
            {!pr && !rel.scheduledLaunchAbsWeek && (
              <div className="notice small">这张作品还没有实体库存台账（可能没有选实体格式，或首批量要在发行向导里设置并提前攒货）。</div>
            )}
            {pr && !rel.launched && (
              <div className="notice small" style={{ marginBottom: 8 }}>
                ⏳ <b>提前攒货中：</b>你在发行向导定下的首批量 {fmtNum(pr.initialStock)} 张已排入全球工厂队列——目前已入库 {fmtNum(pr.stock)} 张{(pr.pendingQty ?? 0) > 0 ? `，剩余 ${fmtNum(pr.pendingQty ?? 0)} 张约需 ${productionQueueWeeks(s, pr)} 周产完（到发行周仍未产完的部分会在发行后继续交付）` : '，已全部备齐'}。
              </div>
            )}
            {pr && rel.launched && (
              <>
                <div className="row wrap" style={{ gap: 6, alignItems: 'center', marginBottom: 6 }}>
                  <span className="small b">🤖 自动补货倍数</span>
                  {[1.5, 2, 2.6, 3, 4, 6].map((v) => <button key={v} className={`opt-btn ${Math.abs(mult - v) < 0.05 ? 'sel' : ''}`} title={`目标库存 = 周需求 EMA × ${v}（按周自动排产补货）`} onClick={() => act((d) => setPressingPlanAction(d, rel.id, { reorderMult: v }))}>×{v}</button>)}
                  <input className="input small" type="number" min={0.5} max={12} step={0.5} style={{ width: 70, padding: '3px 6px' }} placeholder="自定义" value={customMult} onChange={(e) => setCustomMult(e.target.value)} />
                  <button className="btn tiny" disabled={!customMult || !(Number(customMult) > 0)} onClick={() => { act((d) => setPressingPlanAction(d, rel.id, { reorderMult: Number(customMult) })); setCustomMult(''); }}>应用倍数</button>
                  <span className="tiny muted">{pr.autoReorderStopped ? `📉 销量已走弱（需求 EMA ≈ ${fmtNum(pr.demandEMA ?? 0)} 张/周，低于动销门槛 ≈ ${fmtNum(Math.max(20, pr.initialStock * 0.003))} 张/周）：${manager} 已停止自动补货，现有库存卖完即止；日后热度回升会自动恢复，也可手动追加急单。` : `${manager} 每周按「周需求 EMA × 倍数」自动排队补产（当前目标 ≈ ${fmtNum(ema * mult)} 张）；销量走弱时会自动停止补货，卖完现有库存即可。多个作品按在途量比例公平分享全球产能。`}</span>
                </div>
                <div className="row wrap" style={{ gap: 6, alignItems: 'center', marginBottom: 6 }}>
                  <span className="small b">📦 追加急单</span>
                  <span className="tiny muted">追加</span>
                  <input className="input small" type="number" min={0.1} max={20} step={0.5} style={{ width: 70, padding: '3px 6px' }} value={orderMult} onChange={(e) => setOrderMult(Math.max(0.1, Number(e.target.value) || 0.1))} />
                  <span className="tiny muted">× 周需求（≈ {fmtNum(orderQtyForMult(pr, orderMult))} 张，开机费 {fmtMoney(fee)}）</span>
                  <button className="btn small" disabled={!!pr.clearance || s.label.cash < fee} onClick={() => { const qty = orderQtyForMult(pr, orderMult); if (confirm(`向全球工厂追加 ${qty.toLocaleString()} 张（${orderMult}× 周需求），只收开机排产费 ${fmtMoney(fee)}，按周产能排队交付？`)) act((d) => pressingOrderAction(d, rel.id, 'custom', qty)); }}>📦 追加追单（×{orderMult} 需求）</button>
                  <button className="btn small" disabled={!!pr.clearance} onClick={() => { if (confirm('开启清仓特卖（3 周，35% 折扣 + 销量 ×1.35，卖不完的库存下架处理）？')) act((d) => clearanceStockAction(d, rel.id)); }}>🏷️ 清仓特卖（3 周）</button>
                </div>
                <div className="tiny muted">
                  成本口径：实体单位制造成本按实际售出张数随周结算；每个生产批次（首批与每次补产）只收一次开机排产费，不再重复扣单位成本。缺货周按比例损失实体销量并累计欠货（欠货在长期无产出时逐周流失）。想在发行前备足货：在「筹备发行」向导里自定<b>首批压片量</b>与<b>提前攒货周数</b>（发行前就能用工厂产能逐周攒货）。想提升产能/降低单价与开机费：去「公司与财务 → 🏭 制造与渠道 → 全球制造网络」升级（Lv.0 全球 17.5 万/周 → Lv.1 59 万/周，美国 20 万 + 英国 10 万 …）。
                </div>
              </>
            )}
          </div>
        );
      })()}

      {/* ============================ 📝 乐评生态 ============================ */}
      {curSub === 'review' && rel.review && (
        <div style={{ marginBottom: 12 }}>
          <div className="section-label">📝 乐评生态 · 7 大市场本地媒体多语言短评</div>
          <div className="row wrap" style={{ gap: 6, marginBottom: 6 }}>
            <span className="chip gold">综合媒体分 {rel.review.mediaScore} · {rel.review.mediaLabel}</span>
            <span className="chip">用户 {rel.review.userScore.toFixed(1)}/10 · {rel.review.userLabel}</span>
            <span className="chip">主评：{rel.review.outlet}</span>
            {(() => {
              const age = now - rel.releaseAbsWeek;
              const softCost = Math.round(3500 * scale * (1 + (rel.reviewOps?.softUsed ?? 0) * 0.7));
              const brushCost = Math.round(1800 * scale * (1 + (rel.reviewOps?.brushUsed ?? 0) * 0.5));
              const softBlock = !rel.launched ? '作品上线后才能操作' : rel.soldCatalog ? '曲库已出售' : age > 16 ? '发行超过 16 周，媒体已不再关注' : s.label.cash < softCost ? '现金不足' : '';
              const brushBlock = !rel.launched ? '作品上线后才能操作' : rel.soldCatalog ? '曲库已出售' : age > 20 ? '发行超过 20 周，评分已定型' : s.label.cash < brushCost ? '现金不足' : '';
              return (<>
                <button className="btn tiny" disabled={!!softBlock} title={softBlock || '付费软文抬媒体分（发行 16 周内）'} onClick={() => { if (confirm(`投放软文抬媒体分？约 ${fmtMoney(softCost)}，用多了会露馅。`)) act((d) => buySoftArticleAction(d, rel.id)); }}>{softBlock ? `📰 买软文（${softBlock}）` : `📰 买软文（${fmtMoney(softCost)}·已用 ${rel.reviewOps?.softUsed ?? 0} 次）`}</button>
                <button className="btn tiny" disabled={!!brushBlock} title={brushBlock || '刷用户评分（发行 20 周内）'} onClick={() => { if (confirm(`刷用户评分？约 ${fmtMoney(brushCost)}，被平台清算会掉分掉口碑。`)) act((d) => brushScoreAction(d, rel.id)); }}>{brushBlock ? `⭐ 刷分（${brushBlock}）` : `⭐ 刷分（${fmtMoney(brushCost)}·已用 ${rel.reviewOps?.brushUsed ?? 0} 次）`}</button>
              </>);
            })()}
            {rel.reviewOps?.exposed && <span className="chip red">⚠️ 曾被曝光操作</span>}
          </div>
          {(rel.localReviews ?? []).length > 0 ? (
            <div className="grid g2" style={{ gap: 6 }}>
              {(rel.localReviews ?? []).map((lr) => (
                <div key={lr.market} className="small" style={{ background: 'var(--card-2)', borderRadius: 8, padding: '6px 9px' }}>
                  <div className="row between"><b>{lr.flag} {lr.outlet}</b><span className={`chip ${lr.score >= 78 ? 'green' : lr.score >= 60 ? 'gold' : 'red'}`}>{lr.score} 分</span></div>
                  <div className="tiny" style={{ marginTop: 3, lineHeight: 1.55 }}>“{localQuoteText(rel.title, s.artists.find((a) => a.id === rel.artistId)?.name ?? s.alumni.find((a) => a.id === rel.artistId)?.name ?? 'Artist', lr)}”</div>
                </div>
              ))}
            </div>
          ) : <div className="tiny muted">本地媒体短评将在下次发行时生成（旧存档作品暂无本地短评）。</div>}
        </div>
      )}

      {/* ============================ 🎯 冲榜工具 ============================ */}
      {curSub === 'tools' && (
        <div style={{ marginBottom: 12 }}>
          <div className="section-label">🎯 冲榜工具箱（年代化手段 · 有被曝光风险，用多了露馅概率递增）</div>
          <div className="row wrap" style={{ gap: 5 }}>
            {CHART_TOOLS.map((t) => {
              const av = chartToolAvailable(t, s.date.year);
              const last = rel.stuntsUsed?.[`ct:${t.id}`];
              const cd = last != null ? Math.max(0, t.cooldown - (s.date.absWeek - last)) : 0;
              const used = chartToolUses(s, rel.id, t.id);
              const cost = Math.round(t.costBase * scale * (1 + used * 0.35));
              const ageT = now - rel.releaseAbsWeek;
              const disabled = !av.ok || cd > 0 || !rel.launched || rel.soldCatalog || ageT > 24 || s.label.cash < cost || (t.id === 'digital_bundle' && rel.kind !== 'single');
              const blockT = !rel.launched ? '上线后才能使用' : rel.soldCatalog ? '曲库已出售' : ageT > 24 ? '发行超过 24 周，冲榜窗口已过' : s.label.cash < cost ? '现金不足' : '';
              const tip = `${t.desc} 冷却 ${t.cooldown} 周 · 基础翻车概率 ${Math.round(t.risk * 100)}%${used ? ` · 已用 ${used} 次（当前风险约 ${Math.min(85, Math.round((t.risk + used * t.risk * 0.85) * 100))}%）` : ''}${av.ok ? '' : ` · ${av.reason}`}${cd > 0 ? ` · 冷却中剩 ${cd} 周` : ''}`;
              return (
                <button key={t.id} className="btn small" disabled={disabled} title={tip} onClick={() => { if (confirm(`${t.icon} 对《${rel.title}》使用「${t.name}」（约 ${fmtMoney(cost)}）？${t.desc}`)) act((d) => useChartToolAction(d, rel.id, t.id)); }}>
                  {t.icon} {t.name} · {fmtMoney(cost)}{used > 0 ? ` ×${used}` : ''}{cd > 0 ? `（冷却 ${cd} 周）` : ''}{av.ok ? '' : `（${t.fromYear}${t.toYear ? `–${t.toYear}` : '+'}）`}
                </button>
              );
            })}
          </div>
          <div className="tiny muted" style={{ marginTop: 4 }}>当前年份 {s.date.year}：可用手段随年代出现/淘汰（深夜电台 spin 1965–2004、渠道压货 1955–2008、数字多版本 2005+、YouTube 买播放 2012+、流媒体套利 2013+、日本特典商法 1985+（无握手券）、韩国 사재기 2000+、粉丝团购 1960+）。</div>
        </div>
      )}

      {/* ============================ 💿 冲榜 Maxi Remix 与单曲返工 ============================ */}
      {curSub === 'rework' && isSingle && (() => {
        const year = s.date.year;
        const ageW = s.date.absWeek - rel.releaseAbsWeek;
        const usedCount = rel.versions?.length ?? 0;
        const maxi = { mode: 'remix' as const, icon: '💿', name: 'Maxi Remix 冲榜盘', base: 6000, from: 1978, desc: '发行多版本 Maxi Remix 单曲（Extended / Club / Dub / Radio Edit 等混音版本）+ 俱乐部与电台冲榜推广：质量 +2、抓耳 +3、热度 +6，未来 2 周销量 ×1.10 / 流媒体 ×1.12。属于冲榜 Maxi Remix，不算返工。' };
        const reworks = [
          { mode: 'feat' as const, icon: '🤝', name: '找人 Feat. 重录', base: 11000, from: 2000, desc: '00s 流行玩法：邀请当红歌手加入新版本——质量 +3、抓耳 +4、热度 +9、话题 +9，未来 2 周销量 ×1.16 / 流媒体 ×1.15' },
          { mode: 'mv' as const, icon: '🎬', name: '重拍 MV', base: 15000, from: 1981, desc: '重新拍摄官方 MV 并投放视频平台：热度 +12、话题 +7，未来 2 周销量 ×1.10 / 流媒体 ×1.25' },
          { mode: 'full' as const, icon: '🔁', name: '全面返工', base: 20000, from: 1950, desc: '换制作人重编曲、重录并重做宣传物料：质量 +5、抓耳 +5、热度 +10、电台 momentum +0.07，销量 ×1.22 / 流媒体 ×1.14' },
        ];
        const maxiCost = Math.round(maxi.base * scale / 100) * 100;
        const maxiEraOk = year >= maxi.from;
        const maxiDisabled = !rel.launched || rel.soldCatalog || ageW > 20 || usedCount >= 3 || !maxiEraOk || s.label.cash < maxiCost;
        const maxiReason = !maxiEraOk ? '需 1978 年起（Maxi Remix 单曲年代）' : ageW > 20 ? '已过 20 周冲榜 / 返工期' : usedCount >= 3 ? '追加版本与返工合计已满 3 次' : !rel.launched ? '发行后才能制作' : s.label.cash < maxiCost ? '现金不足' : '';
        return (
          <div style={{ marginBottom: 12 }}>
            <div className="section-label" style={{ marginTop: 0 }}>💿 冲榜 Maxi Remix（追加混音版本打进俱乐部 / 电台 / 榜单 · 不算返工）</div>
            <div className="row wrap" style={{ gap: 5, marginBottom: 6 }}>
              <span className="chip">已发行 {ageW} 周（超过 20 周进入长尾不可操作）</span>
              <span className="chip">已追加 Maxi / 返工版本 {usedCount} / 3 次</span>
              <span className="chip blue">Maxi Remix 1978+</span>
            </div>
            <div className="special-card" style={{ marginBottom: 10 }}>
              <div className="sp-head"><span>{maxi.icon}</span><span>{maxi.name}</span><span className="chip gold" style={{ marginLeft: 'auto' }}>{fmtMoney(maxiCost)}</span></div>
              <div className="sp-desc">{maxi.desc}</div>
              <div className="row wrap" style={{ gap: 6, alignItems: 'center' }}>
                <button className="btn small primary" disabled={maxiDisabled} title={maxiReason} onClick={() => { if (confirm(`为《${rel.title}》制作并发行「Maxi Remix 冲榜盘」（${fmtMoney(maxiCost)}）？将追加混音版本并计入冲榜加成，成绩并入原版。`)) act((dd) => reworkSingleAction(dd, rel.id, 'remix')); }}>💿 制作并发行 Maxi Remix（{fmtMoney(maxiCost)}）</button>
                {maxiReason && <span className="tiny muted">{maxiReason}</span>}
              </div>
            </div>

            <div className="section-label">🛠️ 单曲返工（Feat. 重录 / 重拍 MV / 全面返工 · 全部成绩并入原版）</div>
            <div className="row wrap" style={{ gap: 5, marginBottom: 6 }}>
              <span className="chip blue">Feat. 2000+</span>
              <span className="chip blue">重拍 MV 1981+</span>
            </div>
            <div className="grid g2" style={{ gap: 8 }}>
              {reworks.map((d) => {
                const cost = Math.round(d.base * scale / 100) * 100;
                const eraOk = year >= d.from;
                const disabled = !rel.launched || rel.soldCatalog || ageW > 20 || usedCount >= 3 || !eraOk || s.label.cash < cost;
                const reason = !eraOk ? `需 ${d.from} 年起（00s 才能找人 Feat.）` : ageW > 20 ? '已过 20 周返工期' : usedCount >= 3 ? '返工次数已满 3 次' : !rel.launched ? '发行后才能返工' : s.label.cash < cost ? '现金不足' : '';
                return (
                  <div key={d.mode} className={`special-card ${disabled ? 'disabled' : ''}`}>
                    <div className="sp-head"><span>{d.icon}</span><span>{d.name}</span><span className="chip gold" style={{ marginLeft: 'auto' }}>{fmtMoney(cost)}</span></div>
                    <div className="sp-desc">{d.desc}</div>
                    <div className="row wrap" style={{ gap: 6, alignItems: 'center' }}>
                      <button className="btn small primary" disabled={disabled} title={reason} onClick={() => { if (confirm(`对《${rel.title}》进行「${d.name}」（${fmtMoney(cost)}）？成绩并入原版。`)) act((dd) => reworkSingleAction(dd, rel.id, d.mode)); }}>{d.icon} {d.name}（{fmtMoney(cost)}）</button>
                      {reason && <span className="tiny muted">{reason}</span>}
                    </div>
                  </div>
                );
              })}
            </div>
            {(rel.versions ?? []).length > 0 && (
              <div className="row wrap" style={{ gap: 4, marginTop: 8 }}>
                <span className="tiny muted">版本记录：</span>
                {(rel.versions ?? []).map((v, i) => <span key={i} className="chip" title={v.note}>{v.year}·W{v.week} {v.label}</span>)}
              </div>
            )}
            <div className="tiny muted" style={{ marginTop: 6 }}>Maxi Remix 是追加混音版本并做俱乐部 / 电台冲榜的 Maxi 单曲（1978+，不算推倒重来的返工）；Feat. 重录（2000+）、重拍 MV（1981+）与全面返工用于回炉再造。每次操作消耗艺人少量体力与 4 点压力；追加版本与返工合计最多 3 次，发行超过 20 周或曲库已售则不可操作。</div>
          </div>
        );
      })()}

      {/* ============================ 💿 专辑：再版与衍生 ============================ */}
      {curSub === 'edition' && !isSingle && (
        <div>
          <div className="section-label" style={{ marginTop: 0 }}>💿 再版与衍生（Remaster 重制版并入原版：销量/流媒/认证/奖项/成本收入全部累计到原版；豪华版 / 现场版 / 周年纪念版为独立特别版本条目；混音专辑是独立新作，请用「制作企划」的新企划向导选择旧作/单曲混音与合作 DJ）</div>
          <div className="row wrap" style={{ gap: 6 }}>
            {(() => {
              const doneR = (rel.versions ?? []).some((v) => v.type === 'remaster');
              const ageR = now - rel.releaseAbsWeek;
              const trackN = proj?.tracks.length ?? Math.max(1, rel.trackIds.length);
              const costR = Math.round((9000 + trackN * 350) * scale);
              const blockR = doneR ? '已完成 Remaster' : ageR < 26 ? `发行满 26 周后才能重制（还有 ${26 - ageR} 周）` : rel.soldCatalog ? '曲库已出售' : s.label.cash < costR ? `现金不足（需 ${fmtMoney(costR, false)}）` : '';
              return <button className="btn small" disabled={!!blockR} title={blockR || '修复母带、提升听感并重评，全部并入原版'} onClick={() => { if (confirm(`制作 Remaster 重制版（${fmtMoney(costR, false)}）？将修复母带、提升听感并重评，全部并入原版。`)) act((d) => remasterReleaseAction(d, rel.id)); }}>{doneR ? '✅ 已完成 Remaster' : blockR ? `🔊 Remaster（${blockR}）` : `🔊 Remaster 重制版（约 ${fmtMoney(costR)}）`}</button>;
            })()}
            <button className="btn small" disabled={rel.kind !== 'album' || rel.category === 'dvd'} onClick={() => useStore.getState().openModal({ type: 'edition', originalReleaseId: rel.id })}>✨ 豪华版 / 现场版 / 周年纪念版（定档下周发行）</button>
            <button className="btn small" onClick={onEditCover}>🎨 换封面</button>
          </div>
          {rel.bonusTracks && rel.bonusTracks.length > 0 && (
            <div className="tiny muted" style={{ marginTop: 6 }}>附赠曲目（{rel.bonusTracks.length} 首）：{rel.bonusTracks.slice(-6).map((b) => b.title).join('、')}</div>
          )}
          {rel.editionType === 'deluxe' && (
            <div className="card flat" style={{ padding: 10, marginTop: 10 }}>
              <div className="card-title" style={{ fontSize: 14 }}>🎛️ 豪华版专属 · 制作混音单曲 <span className="more">从豪华版附加曲目衍生独立混音单曲（1978+，每首附加曲目可衍生一次，定档下周发行）</span></div>
              {!rel.launched ? <div className="tiny muted">豪华版正式发行后才能从中衍生混音单曲（下次推进周上架）。</div> : (() => {
                const used = rel.deluxeRemixSingles ?? [];
                const usedIdx = rel.deluxeRemixIndexes ?? used.map((_, i) => i);
                const tracks = rel.bonusTracks ?? [];
                if (tracks.length === 0) return <div className="tiny muted">这张豪华版没有附加曲目。</div>;
                return (
                  <div className="col" style={{ gap: 6 }}>
                    {tracks.map((b, i) => {
                      const done = usedIdx.includes(i);
                      return (
                        <div key={i} className="row between" style={{ gap: 8 }}>
                          <div className="grow small"><b>《{b.title}》</b> <span className="tiny muted">附加曲目 · 约 {Math.floor(b.durationSec / 60)}:{String(b.durationSec % 60).padStart(2, '0')}</span></div>
                          <button className="btn tiny primary" disabled={done || s.date.year < 1978} onClick={() => { const res = perform((d) => deluxeRemixSingleAction(d, rel.id, i) as any); if (res && res.ok !== false) { toast(res.message ?? '混音单曲已定档', 'good'); if (res.releaseId) useStore.getState().openWork(res.releaseId); } else toast((res && res.error) || '衍生失败', 'bad'); }}>{done ? '✅ 已衍生混音单曲' : s.date.year < 1978 ? '1978 年起可用' : '🎛️ 衍生混音单曲'}</button>
                        </div>
                      );
                    })}
                    <div className="tiny muted">混音单曲由合作 DJ 操刀（Club Mix / Extended / Dance Remix 等），作为独立单曲进入 Hot 100 与各地区单曲榜，带首周热度与流媒体加成。</div>
                  </div>
                );
              })()}
            </div>
          )}
          {(() => {
            const deluxeChildren = s.releases.filter((r) => r.originalReleaseId === rel.id && r.editionType === 'deluxe');
            if (deluxeChildren.length === 0) return null;
            return <div className="tiny muted" style={{ marginTop: 6 }}>已推出的豪华版：{deluxeChildren.map((c) => <button key={c.id} className="btn tiny ghost" style={{ marginLeft: 4 }} onClick={() => useStore.getState().openWork(c.id)}>打开《{c.title}》→ 可制作混音单曲</button>)}</div>;
          })()}
          <div className="tiny muted" style={{ marginTop: 6 }}>混音专辑自 1980 年起出现：请到「制作企划 → 开启新企划 → 混音专辑」，可逐首选择旧专辑曲目与单曲做过的混音版本、并多选合作 DJ（也可只选一位）做成整张 Remix 专辑。</div>
        </div>
      )}

      {/* ============================ 📀 独立影像作品（VHS/LD/DVD/蓝光） ============================ */}
      {curSub === 'video' && artist && (() => {
        const year = s.date.year;
        const eraOk = year >= 1985;
        const mvCount = s.releases.filter((r) => r.artistId === artist.id).reduce((t, r) => t + (r.mvList ?? []).filter((m) => !m.isLyric).length, 0);
        const toursDone = artist.history.toursCompleted ?? 0;
        const typeBlocked: Record<string, string> = {
          mv_collection: mvCount < 2 ? `需要至少 2 支已上线 MV（当前 ${mvCount} 支）：先在单曲/专辑里拍 MV` : '',
          live_film: toursDone < 1 ? '需要至少完成过 1 轮巡演' : '',
          documentary: '',
        };
        const td = DVD_TIERS.find((x) => x.tier === vtier)!;
        const def = VIDEO_WORK_TYPES.find((x) => x.id === vtype)!;
        const extrasCost = vextras.reduce((t, id) => t + (DVD_EXTRAS.find((e) => e.id === id)?.costBase ?? 0), 0);
        const totalCost = Math.round((td.costBase + extrasCost) * def.costMult * scale);
        const blocked = typeBlocked[vtype] || '';
        return (
          <div style={{ marginTop: 4 }}>
            <div className="section-label" style={{ marginTop: 0 }}>📀 影像作品（单独售卖的 VHS / LD / DVD / 蓝光 / 收藏礼盒）</div>
            <div className="notice small" style={{ marginBottom: 8 }}>
              📀 影像作品 = <b>单独卖钱</b>的演唱会实况 / 纪录片 / MV 合集（只在各市场影像榜排名，不进专辑榜）；<b>MV</b> 是宣传物料（在「🎬 MV 制作」里拍，不单独售卖）。巡演现场 DVD 请到「巡演」页在巡演结束后由录制场衍生。
            </div>
            {!eraOk ? (
              <div className="notice small">📼 影像作品市场要到 <b>1985 年</b>（VHS / LD 普及）后才成气候——当前 {year} 年还不能制作独立影像作品。可以先拍摄 MV 做宣传，等 1985 年后发行。</div>
            ) : (
              <>
                <div className="small b" style={{ marginBottom: 4 }}>① 类型</div>
                <div className="grid g3" style={{ gap: 7, marginBottom: 8 }}>
                  {VIDEO_WORK_TYPES.map((v) => {
                    const block = typeBlocked[v.id];
                    return (
                      <button key={v.id} className={`pick-card ${vtype === v.id ? 'sel' : ''} ${block ? 'disabled' : ''}`} style={{ padding: '7px 9px', textAlign: 'left' }} disabled={!!block} title={block || v.desc} onClick={() => setVtype(v.id)}>
                        <div className="pick-title" style={{ fontSize: 12.5 }}>{v.icon} {v.name} <span className="tiny muted" style={{ fontWeight: 400 }}>成本 ×{v.costMult}</span></div>
                        <div className="pick-desc" style={{ fontSize: 11 }}>{block || v.desc}</div>
                      </button>
                    );
                  })}
                </div>
                <div className="small b" style={{ marginBottom: 4 }}>② 制作档位</div>
                <div className="grid g3" style={{ gap: 7, marginBottom: 8 }}>
                  {DVD_TIERS.map((t) => (
                    <button key={t.tier} className={`pick-card ${vtier === t.tier ? 'sel' : ''}`} style={{ padding: '7px 9px', textAlign: 'left' }} title={t.desc} onClick={() => setVtier(t.tier)}>
                      <div className="row between"><span className="pick-title" style={{ fontSize: 12.5 }}>{t.tier} 档 · {t.name}</span><span className="tiny mono">{fmtMoney(Math.round(t.costBase * def.costMult * scale))}</span></div>
                      <div className="pick-desc" style={{ fontSize: 11 }}>影像质量 +{t.qualityBonus} · {t.desc}</div>
                    </button>
                  ))}
                </div>
                <div className="small b" style={{ marginBottom: 4 }}>③ 附加内容（可选）</div>
                <div className="row wrap" style={{ gap: 6, marginBottom: 8 }}>
                  {DVD_EXTRAS.map((e) => <button key={e.id} className={`opt-btn ${vextras.includes(e.id) ? 'sel' : ''}`} title={`影像质量 +${e.bonus} · ${fmtMoney(Math.round(e.costBase * def.costMult * scale))}`} onClick={() => toggleExtra(e.id)}>＋{e.name}（+{e.bonus} · {fmtMoney(Math.round(e.costBase * def.costMult * scale))}）</button>)}
                </div>
                <div className="row wrap" style={{ gap: 8, alignItems: 'center' }}>
                  <input className="input small" style={{ width: 200 }} placeholder="影像标题（可选）" value={vtitle} maxLength={30} onChange={(e) => setVtitle(e.target.value)} />
                  <button className="btn small primary" disabled={!!blocked || s.label.cash < totalCost} title={blocked || (s.label.cash < totalCost ? '现金不足' : '')} onClick={() => { if (confirm(`制作${def.name}《${vtitle || `${artist.name} ${def.name}`}》（${td.name}${vextras.length ? ` + ${vextras.length} 项附加内容` : ''}），合计 ${fmtMoney(totalCost)}？`)) { act((d) => releaseVideoWorkAction(d, artist.id, vtype, { title: vtitle || undefined, tier: vtier, extras: vextras })); setVtitle(''); } }}>📀 制作影像作品（{fmtMoney(totalCost)}）</button>
                  <span className="tiny muted">当前选择：{def.icon} {def.name} · {td.name}（影像质量 +{td.qualityBonus}）{vextras.length ? ` · ${vextras.length} 项附加` : ''}。下周正式发行并进入影像榜。</span>
                </div>
              </>
            )}
          </div>
        );
      })()}
    </div>
  );
}

/** 已收官巡演的「衍生现场 DVD」按钮（放在巡演历史行内） */
export function TourDvdButton({ tour }: { tour: Tour }) {
  const { state, perform } = useStore();
  const s = state!;
  const [open, setOpen] = useState(false);
  const [tier, setTier] = useState(tour.dvdTier ?? 2);
  const [extras, setExtras] = useState<string[]>([]);
  const [title, setTitle] = useState('');
  const logs = tour.showLogs ?? [];
  const [pickIdx, setPickIdx] = useState<number>(tour.recordedShowIndex ?? (logs.length ? logs[logs.length - 1].dateIndex : 0));
  if (tour.dvdReleased) return <span className="chip green">📀 已衍生现场 DVD</span>;
  if (!tour.recorded) {
    if (!open) return <button className="btn tiny" onClick={() => setOpen(true)} title="巡演已收官但尚未选录制场：从已演场次里补选一场作为现场 DVD 录制场（也可先补选，再制作）">📀 选择录制场并衍生 DVD</button>;
    if (logs.length === 0) return <span className="chip">没有逐场记录（可能全部取消），无法衍生 DVD</span>;
    return (
      <div className="row wrap" style={{ gap: 5, alignItems: 'center' }}>
        <span className="small b">补选录制场</span>
        <select className="input small" style={{ padding: '3px 6px', width: 'auto', maxWidth: 330 }} value={pickIdx} onChange={(e) => setPickIdx(Number(e.target.value))}>
          {logs.slice().sort((a, b) => b.dateIndex - a.dateIndex).map((g) => <option key={g.dateIndex} value={g.dateIndex}>第 {g.dateIndex + 1} 场 · {g.venue ?? '—'} · 评分 {g.rating} · 上座 {Math.round(g.capacityFill * 100)}%{g.incident ? ' · ⚠️翻车' : ''}</option>)}
        </select>
        <select className="input small" style={{ padding: '3px 6px', width: 'auto' }} value={tier} onChange={(e) => setTier(Number(e.target.value))}>
          {DVD_TIERS.map((t) => <option key={t.tier} value={t.tier}>影像档位 {t.tier} · {t.name}</option>)}
        </select>
        <button className="btn tiny primary" onClick={() => { reportResult(perform((d) => tourRecordShowAction(d, tour.id, pickIdx, tier) as any)); }}>✓ 选定录制场</button>
        <button className="btn tiny ghost" onClick={() => setOpen(false)}>取消</button>
        <span className="tiny muted">选定后下方会出现「衍生现场 DVD」制作选项</span>
      </div>
    );
  }
  if (!open) return <button className="btn tiny" onClick={() => setOpen(true)}>📀 衍生现场 DVD</button>;
  const scale = dollarScale(s.date.year);
  const artist = s.artists.find((a) => a.id === tour.artistId) ?? s.alumni.find((a) => a.id === tour.artistId);
  if (!artist) return null;
  const toggle = (id: string) => setExtras((p) => p.includes(id) ? p.filter((x) => x !== id) : [...p, id]);
  const cost = Math.round((DVD_TIERS.find((t) => t.tier === tier)!.costBase + extras.reduce((t, id) => t + (DVD_EXTRAS.find((e) => e.id === id)?.costBase ?? 0), 0)) * scale);
  return (
    <div className="row wrap" style={{ gap: 5, alignItems: 'center' }}>
      <select className="input small" style={{ padding: '3px 6px', width: 'auto' }} value={tier} onChange={(e) => setTier(Number(e.target.value))}>
        {DVD_TIERS.map((t) => <option key={t.tier} value={t.tier}>{t.tier} 档 {t.name}（{fmtMoney(Math.round(t.costBase * scale))}）</option>)}
      </select>
      {DVD_EXTRAS.slice(0, 3).map((e) => <button key={e.id} className={`opt-btn ${extras.includes(e.id) ? 'sel' : ''}`} style={{ fontSize: 11 }} onClick={() => toggle(e.id)}>＋{e.name}</button>)}
      <input className="input small" style={{ width: 150, padding: '3px 6px' }} placeholder="DVD 标题（可选）" value={title} maxLength={40} onChange={(e) => setTitle(e.target.value)} />
      <button className="btn tiny primary" onClick={() => {
        if (!confirm(`由第 ${(tour.recordedShowIndex ?? 0) + 1} 场录制场衍生现场 DVD《${title || `${tour.name} Live`}》（${fmtMoney(cost)}）？制作完成后下周自动发行并进入各市场影像榜。`)) return;
        const res = perform((d) => releaseTourDvdAction(d, tour.id, { title: title || undefined, tier, extras }) as any);
        reportResult(res);
        if (res && res.ok !== false) setOpen(false);
      }}>确认制作（{fmtMoney(cost)}）</button>
      <button className="btn tiny ghost" onClick={() => setOpen(false)}>取消</button>
    </div>
  );
}
