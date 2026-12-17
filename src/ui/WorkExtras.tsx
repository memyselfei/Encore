/* 作品扩展面板：MV 分档位 + 歌词版先导→正式 MV 压后→现场接棒；Remaster 重制版 / 纪念版（并入原版）；混音专辑；独立影像作品；巡演现场 DVD */
import React, { useState } from 'react';
import { useStore, reportResult } from '../store';
import type { Release, Tour } from '../game/types';
import { MV_TIERS, MV_STYLES, DVD_TIERS, DVD_EXTRAS, VIDEO_WORK_TYPES, mvTierDef } from '../game/releaseextras';
import {
  releaseLyricVideoAction, releaseOfficialMvAction, remasterReleaseAction, anniversaryReleaseAction, releaseRemixAlbumAction, releaseVideoWorkAction, releaseTourDvdAction, buySoftArticleAction, brushScoreAction, useChartToolAction, pressingOrderAction, clearanceStockAction, reworkSingleAction,
} from '../game/actions';
import { mfgUnitCostMult, mfgDef } from '../game/companyplus';
import { localQuoteText } from '../game/revieweco';
import { CHART_TOOLS, chartToolAvailable, chartToolUses } from '../game/charttools';
import { dollarScale } from '../game/eras';
import { Tabs, fmtMoney, fmtNum } from './components';
import { CreditEditor } from './CreditPanel';

export function WorkExtrasPanel({ rel, onEditCover }: { rel: Release; onEditCover: () => void }) {
  const { state, perform } = useStore();
  const s = state!;
  const [mvTier, setMvTier] = useState(2);
  const [mvStyle, setMvStyle] = useState(MV_STYLES[0]);
  const [lyricTier, setLyricTier] = useState(2);
  const [vtype, setVtype] = useState<'mv_collection' | 'documentary' | 'live_film'>('mv_collection');
  const [vtier, setVtier] = useState(2);
  const [vextras, setVextras] = useState<string[]>([]);
  const [vtitle, setVtitle] = useState('');
  const [sub, setSub] = useState<string>('review');
  const artist = s.artists.find((a) => a.id === rel.artistId);
  const scale = dollarScale(s.date.year);
  const now = s.date.absWeek;
  const act = (fn: (d: any) => any) => { reportResult(perform((d) => fn(d) as any)); };
  const plan = rel.mvPlan;
  const isSingle = rel.kind === 'single';
  const isDvd = rel.category === 'dvd';
  const isRemix = rel.category === 'remix';
  const toggleExtra = (id: string) => setVextras((p) => p.includes(id) ? p.filter((x) => x !== id) : [...p, id]);
  const subTabs = [
    ...(rel.review ? [{ id: 'review', label: '📝 乐评生态' }] : []),
    ...(rel.pressing ? [{ id: 'pressing', label: '🏭 实体库存' }] : []),
    { id: 'tools', label: '🎯 冲榜工具' },
    ...(isSingle ? [{ id: 'rework', label: '🛠️ 单曲返工' }, { id: 'mv', label: '🎬 MV 路线' }] : []),
    ...(!isSingle ? [{ id: 'edition', label: '💿 再版衍生' }] : []),
    ...(artist ? [{ id: 'video', label: '📀 影像作品' }] : []),
  ];
  const curSub = subTabs.some((t) => t.id === sub) ? sub : subTabs[0].id;

  // ---------- 影像作品 ----------
  if (isDvd) {
    const extras = rel.dvdExtras ?? [];
    return (
      <div className="card" style={{ marginBottom: 14 }}>
        <div className="card-title">📀 影像作品档案 <span className="more">只进各市场影像榜（VHS/LD → DVD → 蓝光 → 收藏礼盒），不进专辑榜</span></div>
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

  return (
    <div className="card" style={{ marginBottom: 14 }}>
      <div className="card-title">🎬 作品扩展 {isRemix && <span className="chip gold">混音专辑 · 独立品类 · 进专辑榜</span>}</div>
      {rel.projectId && s.projects.some((p) => p.id === rel.projectId) && <CreditEditor projectId={rel.projectId} />}
      <Tabs value={curSub} onChange={setSub} tabs={subTabs} />
      {isRemix && (
        <div className="notice small" style={{ marginBottom: 8 }}>
          🎛️ 混音专辑：媒体评分普遍偏低（不影响榜单），商业重点看「对胃口」——夜店/健身/短视频/开车等场景 × 原曲 Hook × 地区口味；流媒体长尾（播放列表/DJ）显著高于普通专辑。
        </div>
      )}

      {/* 乐评本地化生态：7 市场多语言短评 + 买软文 / 刷分 */}
      {curSub === 'review' && rel.review && (
        <div style={{ marginBottom: 12 }}>
          <div className="section-label">📝 乐评生态 · 7 大市场本地媒体多语言短评</div>
          <div className="row wrap" style={{ gap: 6, marginBottom: 6 }}>
            <span className="chip gold">综合媒体分 {rel.review.mediaScore} · {rel.review.mediaLabel}</span>
            <span className="chip">用户 {rel.review.userScore.toFixed(1)}/10 · {rel.review.userLabel}</span>
            <span className="chip">主评：{rel.review.outlet}</span>
            <button className="btn tiny" disabled={!rel.launched} onClick={() => { if (confirm(`投放软文抬媒体分？约 ${fmtMoney(Math.round(3500 * scale * (1 + (rel.reviewOps?.softUsed ?? 0) * 0.7)))}，用多了会露馅。`)) act((d) => buySoftArticleAction(d, rel.id)); }}>📰 买软文（{fmtMoney(Math.round(3500 * scale * (1 + (rel.reviewOps?.softUsed ?? 0) * 0.7)))}·已用 {rel.reviewOps?.softUsed ?? 0} 次）</button>
            <button className="btn tiny" disabled={!rel.launched} onClick={() => { if (confirm(`刷用户评分？约 ${fmtMoney(Math.round(1800 * scale * (1 + (rel.reviewOps?.brushUsed ?? 0) * 0.5)))}，被平台清算会掉分掉口碑。`)) act((d) => brushScoreAction(d, rel.id)); }}>⭐ 刷分（{fmtMoney(Math.round(1800 * scale * (1 + (rel.reviewOps?.brushUsed ?? 0) * 0.5)))}·已用 {rel.reviewOps?.brushUsed ?? 0} 次）</button>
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
      {/* 实体制造与库存台账 */}
      {curSub === 'pressing' && rel.pressing && (() => {
        const pr = rel.pressing!;
        const unitRestock = 2.4 * scale * mfgUnitCostMult(s);
        const costOf = (q: number) => fmtMoney(Math.round(Math.max(100, Math.round(q / 50) * 50) * unitRestock));
        return (
          <div style={{ marginBottom: 12 }}>
            <div className="section-label">🏭 实体制造与库存台账（首批量 → 库存扣减 → 缺货欠货 → 追单交期 → 积压清仓）</div>
            <div className="row wrap" style={{ gap: 5, marginBottom: 6 }}>
              <span className="chip">首批量 {fmtNum(pr.initialStock)}</span>
              <span className={`chip ${pr.stock <= pr.initialStock * 0.12 ? 'red' : 'green'}`}>当前库存 {fmtNum(pr.stock)}</span>
              {(pr.pendingQty ?? 0) > 0 && <span className="chip gold">在途追单 {fmtNum(pr.pendingQty)} 张 · 剩 {pr.backorderWeeks} 周到货</span>}
              {(pr.backorder ?? 0) > 0 && <span className="chip red">欠货 {fmtNum(pr.backorder)}</span>}
              <span className="chip">累计缺货流失 {fmtNum(pr.totalLost)} 张（{pr.stockoutWeeks} 周缺货）</span>
              <span className="chip">累计下单 {fmtNum(pr.totalOrdered)}</span>
              <span className="chip">制造体量 Lv.{mfgDef(s).level} {mfgDef(s).name}</span>
              {pr.clearance && <span className="chip red">清仓特卖中 · 剩 {pr.clearanceWeeksLeft} 周</span>}
            </div>
            <div className="row wrap" style={{ gap: 6, alignItems: 'center' }}>
              <button className="btn small" disabled={!!pr.clearance || (pr.pendingQty ?? 0) > 0} onClick={() => { if (confirm(`追单首批量的一半（约 ${Math.round(pr.initialStock * 0.5 / 50) * 50} 张，${costOf(pr.initialStock * 0.5)}）？1 周后到货。`)) act((d) => pressingOrderAction(d, rel.id, 'half')); }}>📦 追单 50%（{costOf(pr.initialStock * 0.5)}）</button>
              <button className="btn small" disabled={!!pr.clearance || (pr.pendingQty ?? 0) > 0} onClick={() => { if (confirm(`追单一批完整首批量（${fmtNum(pr.initialStock)} 张，${costOf(pr.initialStock)}）？1 周后到货。`)) act((d) => pressingOrderAction(d, rel.id, 'full')); }}>📦 追单 100%（{costOf(pr.initialStock)}）</button>
              <button className="btn small" disabled={!!pr.clearance} onClick={() => { if (confirm(`开启清仓特卖（3 周，35% 折扣 + 销量 ×1.35，卖不完的库存下架处理）？`)) act((d) => clearanceStockAction(d, rel.id)); }}>🏷️ 清仓特卖（3 周）</button>
              <span className="tiny muted">缺货周会按比例损失实体销量并累计欠货；不手动追单时系统会在库存告急时自动追单（交期随制造体量：Lv.0 需 2–3 周，Lv.3+ 仅 1 周）。升级「公司 → 制造外包」可缩短交期并降低追单单价。</span>
            </div>
          </div>
        );
      })()}

      {/* 冲榜工具箱 */}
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
            const disabled = !av.ok || cd > 0 || !rel.launched || (t.id === 'digital_bundle' && rel.kind !== 'single');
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

      {/* 单曲：返工 Remix / Feat. / 重拍 MV / 全面返工 */}
      {curSub === 'rework' && isSingle && (() => {
        const year = s.date.year;
        const ageW = s.date.absWeek - rel.releaseAbsWeek;
        const usedCount = rel.versions?.length ?? 0;
        const defs = [
          { mode: 'remix' as const, icon: '🎛️', name: '重混音 Remix', base: 6000, from: 1978, desc: '重新混音与母带处理：质量 +2、抓耳 +3、热度 +6，未来 2 周销量 ×1.10 / 流媒体 ×1.12' },
          { mode: 'feat' as const, icon: '🤝', name: '找人 Feat. 重录', base: 11000, from: 2000, desc: '00s 流行玩法：邀请当红歌手加入新版本——质量 +3、抓耳 +4、热度 +9、话题 +9，未来 2 周销量 ×1.16 / 流媒体 ×1.15' },
          { mode: 'mv' as const, icon: '🎬', name: '重拍 MV', base: 15000, from: 1981, desc: '重新拍摄官方 MV 并投放视频平台：热度 +12、话题 +7，未来 2 周销量 ×1.10 / 流媒体 ×1.25' },
          { mode: 'full' as const, icon: '🔁', name: '全面返工', base: 20000, from: 1950, desc: '换制作人重编曲、重录并重做宣传物料：质量 +5、抓耳 +5、热度 +10、电台 momentum +0.07，销量 ×1.22 / 流媒体 ×1.14' },
        ];
        return (
          <div style={{ marginBottom: 12 }}>
            <div className="section-label" style={{ marginTop: 0 }}>🛠️ 单曲返工（Remix / Feat. / 重拍 MV / 全面返工 · 全部成绩并入原版）</div>
            <div className="row wrap" style={{ gap: 5, marginBottom: 6 }}>
              <span className="chip">已发行 {ageW} 周（超过 20 周进入长尾不可返工）</span>
              <span className="chip">已返工 {usedCount} / 3 次</span>
              <span className="chip blue">Remix 1978+</span>
              <span className="chip blue">Feat. 2000+</span>
              <span className="chip blue">重拍 MV 1981+</span>
            </div>
            <div className="grid g2" style={{ gap: 8 }}>
              {defs.map((d) => {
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
                <span className="tiny muted">返工记录：</span>
                {(rel.versions ?? []).map((v, i) => <span key={i} className="chip" title={v.note}>{v.year}·W{v.week} {v.label}</span>)}
              </div>
            )}
            <div className="tiny muted" style={{ marginTop: 6 }}>单曲返工与「请人 Remix / Feat. Remix」特别企划不同：返工直接改原版曲目质量、抓耳、热度，并加入原版版本谱系；每次返工消耗艺人少量体力与 4 点压力。00 年代（2000 年起）可找当红歌手 Feat. 重录；Remix 自 1978 年起可用。</div>
          </div>
        );
      })()}

      {/* 单曲：MV 路线 */}
      {curSub === 'mv' && isSingle && (
        <div style={{ marginBottom: isSingle ? 12 : 0 }}>
          <div className="section-label">🎬 MV 分档位与路线（歌词版先导吊胃口 → 正式 MV 压后兑现 → 巡演现场接棒）</div>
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
              <div className="tiny muted" style={{ marginTop: 5 }}>建议节奏：先发歌词版吊胃口 → 至少隔 2 周让期待值发酵 → 压上正式 MV 集中兑现（点击/热度/流媒体倍率按期待值放大）。若艺人唱功差、体力低迷或巡演正假唱/划水，期待越高反噬越狠。之后安排巡演/现场演出接棒加热。</div>
            </>
          )}
          {rel.launched && plan?.officialReleased && (
            <div className="tiny muted">MV 路线已走完：{plan.style} · 质量 {plan.officialQuality} 分 · 点击约 {fmtNum(plan.views ?? 0)}。想重拍 MV 可用「单曲返工」并回原版。</div>
          )}
          {!rel.launched && <div className="tiny muted">作品正式发行后才能发行 MV。</div>}
        </div>
      )}

      {/* 专辑：Remaster / 纪念版 / 混音专辑 */}
      {curSub === 'edition' && !isSingle && (
        <div>
          <div className="section-label">💿 再版与衍生（Remaster 重制版、纪念版全部并入原版：销量/流媒/认证/奖项/成本收入全部累计到原版，不另开榜单项）</div>
          <div className="row wrap" style={{ gap: 6 }}>
            <button className="btn small" disabled={(rel.versions ?? []).some((v) => v.type === 'remaster')} onClick={() => { if (confirm('制作 Remaster 重制版？将修复母带、提升听感并重评，全部并入原版。')) act((d) => remasterReleaseAction(d, rel.id)); }}>{(rel.versions ?? []).some((v) => v.type === 'remaster') ? '✅ 已完成 Remaster' : `🔊 Remaster 重制版（满 26 周 · 约 ${fmtMoney(Math.round((9000 + 8 * 350) * scale))}）`}</button>
            <button className="btn small" disabled={(rel.versions ?? []).some((v) => v.type === 'anniversary')} onClick={() => { if (confirm('推出纪念版？将整理 3–5 首弃曲 Demo / 混音 Remix / 现场版附赠曲目并入原版。')) act((d) => anniversaryReleaseAction(d, rel.id)); }}>{(rel.versions ?? []).some((v) => v.type === 'anniversary') ? '✅ 已推出纪念版' : `🎁 纪念版 · 弃曲 + 混音（满 52 周 · 约 ${fmtMoney(Math.round(15000 * scale))}）`}</button>
            <button className="btn small" disabled={rel.kind !== 'album' || !rel.launched || rel.category === 'dvd'} onClick={() => { const t = window.prompt('混音专辑标题（留空使用默认「The Remixes」）', ''); if (t === null) return; act((d) => releaseRemixAlbumAction(d, rel.id, t || undefined)); }}>🎛️ 制作混音专辑（约 {fmtMoney(Math.round(9000 * scale))}）</button>
            <button className="btn small" onClick={onEditCover}>🎨 换封面</button>
          </div>
          {rel.bonusTracks && rel.bonusTracks.length > 0 && (
            <div className="tiny muted" style={{ marginTop: 6 }}>附赠曲目（{rel.bonusTracks.length} 首）：{rel.bonusTracks.slice(-6).map((b) => b.title).join('、')}</div>
          )}
        </div>
      )}

      {/* 独立影像作品 */}
      {curSub === 'video' && artist && (
        <div style={{ marginTop: 12 }}>
          <div className="section-label">📀 独立影像作品（MV 合集 / 纪录片 / 现场精选）：独立发行，只进影像榜</div>
          <div className="row wrap" style={{ gap: 6, alignItems: 'center' }}>
            {VIDEO_WORK_TYPES.map((v) => <button key={v.id} className={`opt-btn ${vtype === v.id ? 'sel' : ''}`} title={v.desc} onClick={() => setVtype(v.id)}>{v.icon} {v.name}</button>)}
            {DVD_TIERS.map((t) => <button key={t.tier} className={`opt-btn ${vtier === t.tier ? 'sel' : ''}`} title={t.desc} onClick={() => setVtier(t.tier)}>{t.tier} 档 {t.name}</button>)}
            {DVD_EXTRAS.map((e) => <button key={e.id} className={`opt-btn ${vextras.includes(e.id) ? 'sel' : ''}`} title={`+${e.bonus} 质量 · ${fmtMoney(Math.round(e.costBase * scale))}`} onClick={() => toggleExtra(e.id)}>＋{e.name}</button>)}
            <input className="input small" style={{ width: 180 }} placeholder="影像标题（可选）" value={vtitle} maxLength={30} onChange={(e) => setVtitle(e.target.value)} />
            <button className="btn small primary" onClick={() => { act((d) => releaseVideoWorkAction(d, artist.id, vtype, { title: vtitle || undefined, tier: vtier, extras: vextras })); setVtitle(''); }}>📀 制作影像作品</button>
          </div>
          <div className="tiny muted" style={{ marginTop: 4 }}>影像市场按年代演进：1985 起 VHS/LD（90s 吃香）→ 2000s DVD 黄金期 → 2010s 蓝光/收藏 → 2020s 收藏礼盒。巡演现场 DVD 请到「巡演」页在收官后由选定录制场衍生。</div>
        </div>
      )}
    </div>
  );
}

/** 已收官巡演的「衍生现场 DVD」按钮（放在巡演历史行内） */
export function TourDvdButton({ tour }: { tour: Tour }) {
  const { state, perform, toast } = useStore();
  const s = state!;
  const [open, setOpen] = useState(false);
  const [tier, setTier] = useState(tour.dvdTier ?? 2);
  const [extras, setExtras] = useState<string[]>([]);
  const [title, setTitle] = useState('');
  if (tour.status !== 'completed') return null;
  const scale = dollarScale(s.date.year);
  const idx = tour.recordedShowIndex ?? -1;
  const log = (tour.showLogs ?? []).find((g) => g.dateIndex === idx);
  const releaseBtn = () => {
    const res = perform((d) => releaseTourDvdAction(d, tour.id, { title: title || undefined, tier, extras }) as any);
    reportResult(res);
    if (res && res.ok !== false) setOpen(false);
  };
  if (tour.dvdReleased) return <span className="chip green">📀 已衍生现场 DVD</span>;
  if (!tour.recorded) return <span className="chip">未选录制场（无法衍生 DVD）</span>;
  if (!log) return <span className="chip red">录制场缺失</span>;
  if (!open) return <button className="btn tiny" onClick={() => setOpen(true)}>📀 衍生现场 DVD（第 {idx + 1} 场 · 评分 {log.rating}）</button>;
  return (
    <div className="card flat" style={{ padding: 10, marginTop: 6, width: '100%' }}>
      <div className="small" style={{ marginBottom: 6 }}>🎥 录制场：第 {idx + 1} 场 · <b>{log.venue ?? '—'}</b> · 当晚评分 {log.rating} · 上座 {(log.capacityFill * 100).toFixed(0)}% · 姿态 {log.vocalMode}{log.incident ? ` · ⚠️ ${log.incident}` : ''}{log.note ? ` · ${log.note}` : ''}</div>
      <div className="row wrap" style={{ gap: 6, alignItems: 'center' }}>
        <select className="input small" style={{ padding: '3px 6px', width: 'auto' }} value={tier} onChange={(e) => setTier(Number(e.target.value))}>
          {DVD_TIERS.map((t) => <option key={t.tier} value={t.tier}>{t.tier} 档 · {t.name}（{fmtMoney(Math.round(t.costBase * scale))}，质量 +{t.qualityBonus}）</option>)}
        </select>
        {DVD_EXTRAS.map((e) => <button key={e.id} className={`opt-btn ${extras.includes(e.id) ? 'sel' : ''}`} onClick={() => setExtras((p) => p.includes(e.id) ? p.filter((x) => x !== e.id) : [...p, e.id])}>＋{e.name}（{fmtMoney(Math.round(e.costBase * scale))}）</button>)}
        <input className="input small" style={{ width: 180 }} placeholder={`${tour.name} Live`} value={title} maxLength={30} onChange={(e) => setTitle(e.target.value)} />
        <button className="btn tiny primary" onClick={releaseBtn}>📀 制作并发行</button>
        <button className="btn tiny ghost" onClick={() => { setOpen(false); toast('已取消', 'info'); }}>收起</button>
      </div>
      <div className="tiny muted" style={{ marginTop: 5 }}>DVD 质量综合计算：录制场当晚评分 × 实时口碑 + 影像档位 + 附加内容 − 翻车扣分（假唱 -24 / 划水 -12 / 半开麦 -6）。发行后为独立影像作品，进入美/日/英/欧影像榜。</div>
    </div>
  );
}
