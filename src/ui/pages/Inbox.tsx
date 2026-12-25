/* 收件箱：待决事件拍板、商务通告、同步许可邀约、已处理事件与新闻归档 */
import React, { useState } from 'react';
import { useStore, reportResult } from '../../store';
import { resolveEventChoiceAction, acceptBookingAction, declineBookingAction, acceptSyncAction, declineSyncAction } from '../../game/actions';
import { Avatar, CoverArt, Tabs, NewsList, fmtMoney, fmtNum, fmtFans } from '../components';

export function InboxPage() {
  const { state, perform, toast, openModal } = useStore();
  const [tab, setTab] = useState('events');
  const [newsFilter, setNewsFilter] = useState('all');
  if (!state) return null;
  const s = state;
  const pending = s.pendingEvents;
  const bookings = s.bookings.offers;
  const syncs = s.syncOffers;
  const newsTones: [string, string][] = [['all', '全部'], ['player', '旗下'], ['chart', '榜单'], ['money', '财务'], ['drama', '戏剧'], ['bad', '负面'], ['good', '喜讯'], ['era', '时代'], ['info', '综合']];
  const newsShown = s.news.filter((n) => newsFilter === 'all' || n.tone === newsFilter || (newsFilter === 'player' && n.category === 'player'));
  return (
    <div>
      <div className="page-head">
        <div>
          <h2>📥 收件箱</h2>
          <div className="sub">需要你亲自拍板的突发事件、商务通告与同步许可邀约；雇佣主管或开启托管后，安全类事件会由团队自动处理</div>
        </div>
        <div className="grow" />
        <div className="row wrap" style={{ gap: 6 }}>
          {pending.length > 0 && <span className="chip red">📨 {pending.length} 件待决事件</span>}
          {bookings.length > 0 && <span className="chip gold">💼 {bookings.length} 份商务通告</span>}
          {syncs.length > 0 && <span className="chip blue">🎬 {syncs.length} 份同步许可</span>}
        </div>
      </div>
      <Tabs value={tab} onChange={setTab} tabs={[
        { id: 'events', label: `📨 待决事件 (${pending.length})` }, { id: 'bookings', label: `💼 商务通告 (${bookings.length})` },
        { id: 'sync', label: `🎬 同步许可 (${syncs.length})` }, { id: 'history', label: `📜 历史与新闻` },
      ]} />

      {tab === 'events' && (
        <div className="col">
          {pending.length === 0 && <div className="empty">目前没有需要你拍板的事件。继续推进周，新的绯闻、健康危机、挖角、续约、灵感与机会会不断出现。{s.automation.masterAutopilot ? '（托管已开启：安全事件会自动处理，只留下需要你决策的。）' : ''}</div>}
          {pending.map((ev) => {
            const a = ev.artistId ? s.artists.find((x) => x.id === ev.artistId) : undefined;
            const rel = ev.releaseId ? s.releases.find((x) => x.id === ev.releaseId) : undefined;
            return (
              <div key={ev.id} className="card" style={{ borderColor: 'rgba(181,68,44,.35)' }}>
                <div className="row top" style={{ gap: 10 }}>
                  {a && <Avatar look={a.look} size={46} />}
                  <div className="grow">
                    <div className="row wrap" style={{ gap: 6 }}>
                      <span className="artist-name" style={{ fontSize: 18 }}>{ev.title}</span>
                      <span className="chip red">{({ artist: '艺人', release: '作品', label: '公司', world: '行业', rival: '对手', opportunity: '机会' } as any)[ev.category] ?? ev.category}</span>
                      <span className="chip">{ev.year} 年第 {ev.week} 周</span>
                      {ev.autoChoiceId && <span className="chip blue">安全项：主管/托管可自动处理</span>}
                    </div>
                    {a && <div className="tiny muted">{a.name} · 快乐 {Math.round(a.happiness)} · 忠诚 {Math.round(a.loyalty)} · 公众口碑 {Math.round(a.publicRep)} · 粉圈口碑 {Math.round(a.fandomRep)} {rel ? `· 作品《${rel.title}》热度 ${Math.round(rel.heat)}` : ''}</div>}
                    <div className="small" style={{ marginTop: 8, lineHeight: 1.7 }}>{ev.text}</div>
                  </div>
                </div>
                <div className="grid g2" style={{ gap: 10, marginTop: 10 }}>
                  {ev.choices.map((ch) => (
                    <div key={ch.id} className={`pick-card ${ch.recommended ? 'sel' : ''}`} style={{ cursor: 'default' }}>
                      <div className="pick-title">{ch.label} {ch.recommended && <span className="chip green">推荐</span>}</div>
                      <div className="pick-desc">{ch.hint}</div>
                      <button className="btn small primary block" style={{ marginTop: 8 }} onClick={() => {
                        const res = perform((d) => resolveEventChoiceAction(d, ev.id, ch.id) as any);
                        if (res && res.ok === false) toast(res.error ?? '处理失败', 'bad');
                        else toast(res?.outcomeText ? `处理结果：${res.outcomeText}` : '已处理', 'good');
                      }}>拍板：{ch.label}</button>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'bookings' && (
        <div className="col">
          <div className="notice blue">💼 <b>商务通告</b>：商演 / 代言 / 综艺 / 跨界 / 直播 / 电台节目 / 合唱等经纪收入（仅对全约(360)、经纪约、卖身契艺人开放，按商务分成入账；唱片约/发行授权约不受理）。接通告会消耗体力、增加压力并提升知名度与粉丝；上节目类通告对被抗拒曝光或口无遮拦的艺人可能翻车。雇佣商务经纪并开启自动化后会按最低周报酬自动接洽。</div>
          {bookings.length === 0 && <div className="empty">目前没有待答复的商务通告邀约。</div>}
          {bookings.map((b) => {
            const a = s.artists.find((x) => x.id === b.artistId);
            const eligible = a && (a.contract.type === 'full360' || a.contract.type === 'management' || a.contract.type === 'indentured');
            return (
              <div key={b.id} className="card">
                <div className="row between wrap">
                  <div className="row" style={{ gap: 10 }}>
                    <span style={{ fontSize: 26 }}>{b.icon}</span>
                    <div>
                      <div className="row wrap" style={{ gap: 6 }}><span className="artist-name" style={{ fontSize: 17 }}>{b.title}</span><span className="chip gold">{b.type}</span><span className="chip">{a?.name ?? '—'}</span><span className="chip">持续 {b.durationWeeks} 周</span></div>
                      <div className="small muted" style={{ marginTop: 2 }}>{b.desc}</div>
                    </div>
                  </div>
                  <div className="right">
                    <div className="mono b" style={{ fontSize: 18 }}>{fmtMoney(b.weeklyFee, false)} <span className="tiny muted">/ 周</span></div>
                    <div className="tiny muted">共约 {fmtMoney(b.weeklyFee * b.durationWeeks, false)} · 公司分成 {((a?.contract.bookingShare ?? 0) * 100).toFixed(0)}%</div>
                  </div>
                </div>
                <div className="row wrap" style={{ gap: 6, marginTop: 8 }}>
                  <span className="chip">⚡ 每周体力 -{b.energyPerWeek}</span><span className="chip">😰 每周压力 +{b.stressPerWeek}</span>
                  <span className="chip">🌟 知名度 +{b.famePerWeek.toFixed(1)} / 周</span><span className="chip">👥 粉丝 +{(b.fansPctPerWeek * 100).toFixed(1)}% / 周</span>
                  {b.riskNote && <span className="chip red">⚠️ {b.riskNote}</span>}
                  {!eligible && <span className="chip red">该艺人合约类型不受理商务通告</span>}
                  {a && a.policy !== 'manual' && a.autoProduce && s.automation.bookingEnabled && <span className="chip blue">商务经纪已开启自动接洽</span>}
                </div>
                <div className="row" style={{ marginTop: 8 }}>
                  <button className="btn small primary" disabled={!eligible || !!a?.booking} onClick={() => reportResult(perform((d) => acceptBookingAction(d, b.id)))}>{a?.booking ? '该艺人已有进行中的通告' : '接洽（让艺人开拍）'}</button>
                  <button className="btn small ghost" onClick={() => { perform((d) => declineBookingAction(d, b.id)); toast('已谢绝该通告', 'info'); }}>谢绝</button>
                </div>
              </div>
            );
          })}
          <div className="card">
            <div className="card-title">🎬 进行中的通告</div>
            {s.artists.filter((a) => a.booking).length === 0 && <div className="empty">暂无进行中的通告。</div>}
            {s.artists.filter((a) => a.booking).map((a) => (
              <div key={a.id} className="list-row">
                <span style={{ fontSize: 18 }}>{a.booking!.icon}</span>
                <div className="grow"><b className="small">{a.name} · {a.booking!.title}</b><div className="tiny muted">{a.booking!.type} · 剩余 {a.booking!.weeksLeft}/{a.booking!.totalWeeks} 周 · 周报酬 {fmtMoney(a.booking!.weeklyFee, false)} · 每周体力 -{a.booking!.energyPerWeek} / 压力 +{a.booking!.stressPerWeek}</div></div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'sync' && (
        <div className="col">
          <div className="notice blue">🎬 <b>同步许可（Sync）</b>：影视剧插曲、全国广告、电子游戏、综艺主题曲、品牌联名等一次性授权邀约：立刻收取授权费，并为对应作品带来热度、流媒体曝光与话题度。商务经纪启用自动化后会自动接下报价达标的邀约；你也可以手动接单或拒绝。<b>正式大片同步 Briefs</b>（流媒体剧 / 院线电影 / 全国广告 / AAA 游戏 / 预告片，含授权期与后端版税）请到「公司与财务 → 影视与同步」处理。</div>
          {syncs.length === 0 && <div className="empty">目前没有待答复的同步许可邀约。有作品发行并在榜/有热度后，每周会陆续收到邀约。</div>}
          {syncs.map((o) => {
            const rel = s.releases.find((r) => r.id === o.releaseId);
            const a = s.artists.find((x) => x.id === o.artistId);
            return (
              <div key={o.id} className="card">
                <div className="row between wrap">
                  <div className="row" style={{ gap: 10 }}>
                    <span style={{ fontSize: 26 }}>{o.icon}</span>
                    <div>
                      <div className="row wrap" style={{ gap: 6 }}><span className="artist-name" style={{ fontSize: 17 }}>{o.title}</span><span className="chip purple">{o.mediaType}</span>{rel && <CoverArt cover={rel.cover} title={rel.title} size={26} />}<span className="chip">{rel?.title ?? '作品'} · {a?.name ?? ''}</span></div>
                      <div className="small muted" style={{ marginTop: 2 }}>{o.desc}</div>
                    </div>
                  </div>
                  <div className="right"><div className="mono b" style={{ fontSize: 18 }}>{fmtMoney(o.fee, false)}</div><div className="tiny muted">一次性授权费</div></div>
                </div>
                <div className="row wrap" style={{ gap: 6, marginTop: 8 }}>
                  <span className="chip gold">作品热度 +{o.heatBoost}</span><span className="chip">话题度 +{o.buzzBoost}</span><span className="chip">流媒体曝光加成</span>
                  {rel && rel.soldCatalog && <span className="chip red">该作品曲库已出售</span>}
                </div>
                <div className="row" style={{ marginTop: 8 }}>
                  <button className="btn small primary" onClick={() => reportResult(perform((d) => acceptSyncAction(d, o.id)))}>接受授权（收入 {fmtMoney(o.fee, false)}）</button>
                  <button className="btn small ghost" onClick={() => { perform((d) => declineSyncAction(d, o.id)); toast('已婉拒该邀约', 'info'); }}>婉拒</button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'history' && (
        <div className="grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <div className="card">
            <div className="card-title">📜 已处理事件（最近 40 件）</div>
            {s.resolvedEvents.length === 0 && <div className="empty">还没有处理过事件。</div>}
            {s.resolvedEvents.slice(0, 40).map((r, i) => (
              <div key={i} className="list-row" style={{ alignItems: 'flex-start' }}>
                <span className="chip">{r.resolvedYear}·W{r.resolvedWeek}</span>
                <div className="grow"><div className="row wrap" style={{ gap: 4 }}><b className="small">{r.title}</b>{r.auto && <span className="chip blue">主管自动处理</span>}</div><div className="tiny muted">{r.choiceLabel}：{r.outcomeText}</div></div>
              </div>
            ))}
          </div>
          <div className="card">
            <div className="card-title">📰 新闻归档</div>
            <div className="row wrap" style={{ gap: 5, marginBottom: 8 }}>
              {newsTones.map(([id, label]) => <button key={id} className={`opt-btn ${newsFilter === id ? 'sel' : ''}`} style={{ padding: '2px 8px', fontSize: 11.5 }} onClick={() => setNewsFilter(id)}>{label}</button>)}
            </div>
            <div style={{ maxHeight: 560, overflowY: 'auto' }}>
              <NewsList items={newsShown} limit={120} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
