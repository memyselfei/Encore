/* 旗下艺人：卡片总览 + 离队艺人 */
import React, { useState } from 'react';
import { useStore } from '../../store';
import { GENRE_MAP } from '../../game/genres';
import { Avatar, StatusBadge, fmtFans, Bar, Stars, fmtMoney } from '../components';
import { CONTRACT_LABEL } from '../labels';
import { TRAIT_MAP } from '../../game/artists';
import { albumCommitmentOf } from '../../game/contracts';
import { alumniLifeView, alumniResignCheck } from '../../game/alumni';
import { resignAlumniAction } from '../../game/actions';

export function RosterPage() {
  const { state, openModal, openArtistEra, perform, toast } = useStore();
  const [showAlumni, setShowAlumni] = useState(false);
  const [originFilter, setOriginFilter] = useState<'all' | 'acquired' | 'imprint'>('all');
  if (!state) return null;
  const s = state;
  const acquiredCount = s.artists.filter((a) => a.acquiredFrom).length;
  const list = showAlumni
    ? s.alumni
    : originFilter === 'acquired'
      ? s.artists.filter((a) => a.acquiredFrom)
      : originFilter === 'imprint'
        ? s.artists.filter((a) => !a.acquiredFrom)
        : s.artists;
  const resignable = s.alumni.filter((a) => alumniLifeView(s, a).activity !== 'retired' && alumniResignCheck(s, a).careerOk).length;
  return (
    <div>
      <div className="page-head">
        <div>
          <h2>🎤 旗下艺人</h2>
          <div className="sub">点击艺人卡片进入 TA 的专属 Era 工作台：Era 关注度、新鲜度、粉丝增减飞轮、录制/宣传双轨、返工、地区营销、巡演与完整档案{showAlumni ? '；离开艺人实时更新近况（自由身 / 独立发展 / 休整 / 签约对手厂牌 / 隐退），可能突然爆红翻红或逐渐过气，乐坛地位与回签报价按当前实时状态计算；回签后恢复为旗下艺人' : ''}</div>
        </div>
        <div className="grow" />
        <div className="seg">
          <button className={!showAlumni ? 'on' : ''} onClick={() => setShowAlumni(false)}>旗下艺人（{s.artists.length}）</button>
          <button className={showAlumni ? 'on' : ''} onClick={() => setShowAlumni(true)}>离开艺人（{s.alumni.length}{s.alumni.length > 0 ? ` · ${resignable} 可回签` : ''}）</button>
        </div>
      </div>
      {!showAlumni && acquiredCount > 0 && (
        <div className="row wrap" style={{ gap: 6, marginBottom: 10 }}>
          <span className="tiny muted">名册筛选：</span>
          <button className={`btn tiny ${originFilter === 'all' ? 'primary' : ''}`} onClick={() => setOriginFilter('all')}>全部（{s.artists.length}）</button>
          <button className={`btn tiny ${originFilter === 'acquired' ? 'primary' : ''}`} onClick={() => setOriginFilter('acquired')}>🤝 收购继承（{acquiredCount}）</button>
          <button className={`btn tiny ${originFilter === 'imprint' ? 'primary' : ''}`} onClick={() => setOriginFilter('imprint')}>自有 / 签约（{s.artists.length - acquiredCount}）</button>
        </div>
      )}
      {list.length === 0 && <div className="empty">{showAlumni ? '还没有离开的艺人。' : originFilter === 'acquired' ? '没有收购继承的艺人。' : '还没有签约艺人。去「星探与签约」签下第一位歌手吧！'}</div>}
      <div className="grid g3">
        {list.map((a) => {
          if (showAlumni) {
            const lv = alumniLifeView(s, a);
            const chk = alumniResignCheck(s, a);
            const leftYear = a.leftAbsWeek != null ? s.startYear + Math.floor(a.leftAbsWeek / 52) : null;
            const leftWeek = a.leftAbsWeek != null ? Math.floor(a.leftAbsWeek % 52) + 1 : null;
            const toneClass = lv.tone === 'good' ? 'green' : lv.tone === 'bad' ? 'red' : lv.tone === 'gold' ? 'gold' : lv.tone === 'info' ? 'blue' : '';
            const resignNow = chk.can;
            return (
              <div key={a.id} className="card artist-card" onClick={() => openModal({ type: 'artist', artistId: a.id })}>
                <div className="artist-head">
                  <Avatar look={a.look} size={62} />
                  <div className="grow">
                    <div className="row wrap" style={{ gap: 6 }}><span className="artist-name">{a.name}</span><StatusBadge artist={a} small /><span className={`chip ${toneClass}`}>{lv.icon} {lv.label}</span></div>
                    <div className="tiny muted">{a.kind === 'band' ? `乐队 ${a.members.length} 人` : '单人歌手'} · {GENRE_MAP[a.genre]?.name}{a.secondaryGenre ? ` / ${GENRE_MAP[a.secondaryGenre]?.name}` : ''} · 原合约 {CONTRACT_LABEL[a.contract.type]}{leftYear ? ` · ${leftYear} 年第 ${leftWeek} 周离队` : ''}</div>
                    <div className="row wrap" style={{ gap: 4, marginTop: 4 }}>
                      <span className="chip">状态与身价每周实时更新 · 已离队 {lv.weeksSinceLeft} 周</span>
                      {lv.hot && <span className="chip gold" title="爆红/翻红热度期：名气、粉丝与身价逆势上涨，回签更贵，也更容易被对手巨头抢签">🔥 爆红/翻红期 · 还剩 {lv.hotWeeksLeft} 周</span>}
                      {a.mastersWithCompany ? <span className="chip gold" title="离队前全约/唱片约/卖身契发行的旧作母带仍归公司；2 年内仍可打单，超过 2 年进入目录期">母带归公司</span> : <span className="chip">母带归艺人</span>}
                      {a.retiredAbsWeek != null && <span className="chip">已隐退</span>}
                    </div>
                  </div>
                </div>
                <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                  <span className="chip">知名度 {Math.round(a.fame)}</span>
                  <span className="chip">总粉 {fmtFans(a.fans)}</span>
                  <span className="chip red">死忠 {fmtFans(a.diehardFans)}</span>
                  <span className="chip" title="离队后的关系；低于门槛时暂不愿回签，休养/时间会缓慢修复">😀 {Math.round(a.happiness)} · 🤝 {Math.round(a.loyalty)}</span>
                </div>
                <div className="tiny" style={{ lineHeight: 1.55 }}>{lv.desc}</div>
                {lv.lastEventNote && (
                  <div className="tiny" style={{ lineHeight: 1.5, color: lv.lastEvent === 'breakout' ? '#8a5a00' : '#8a3b2a' }}>
                    {lv.lastEvent === 'breakout' ? '📈 爆红/翻红动态：' : '📉 过气动态：'}{lv.lastEventNote}
                    {lv.lastEventWeeksAgo != null ? `（${lv.lastEventWeeksAgo === 0 ? '本周' : `${lv.lastEventWeeksAgo} 周前`}）` : ''}
                  </div>
                )}
                <div className="tiny muted">当前乐坛地位随离队后的实时状态重算（{lv.statusIcon} {lv.statusLabel}）；回签报价按当前身价/粉丝/地位/关系评估，不再是离队那一刻的快照。</div>
                <div className="notice small" style={{ padding: '6px 8px', marginTop: 2 }}>
                  {resignNow ? (
                    <span>✅ <b>现在可以回签：</b>预计预付金 <b>{fmtMoney(chk.advance, false)}</b> · {chk.years} 年{CONTRACT_LABEL[chk.offer.type]} · 版税 {(chk.royalty * 100).toFixed(1)}%{chk.albums > 0 ? ` · 专辑承诺 ${chk.albums} 张` : ''}</span>
                  ) : (
                    <span>⛔ <b>当前不可回签：</b>{chk.reasons.slice(0, 2).join('；')}{chk.reasons.length > 2 ? ' 等' : ''}</span>
                  )}
                </div>
                <div className="row wrap" style={{ gap: 6 }}>
                  <button className="btn tiny primary" disabled={!resignNow} title={resignNow ? `回签 ${a.name}：立即支付预付金 ${fmtMoney(chk.advance, false)}` : chk.reasons.join('；')}
                    onClick={(e) => { e.stopPropagation(); if (!resignNow) return; if (!window.confirm(`回签 ${a.name}？\n\n合同：${chk.years} 年${CONTRACT_LABEL[chk.offer.type]} · 预付金 ${fmtMoney(chk.advance, false)} · 艺人版税 ${(chk.royalty * 100).toFixed(1)}%${chk.albums > 0 ? ` · 专辑承诺 ${chk.albums} 张` : ''}\n\n回签后恢复为旗下艺人。`)) return; const r = perform((d) => resignAlumniAction(d, a.id)); if (r?.ok) toast(r.message ?? '回签成功', 'good'); else toast(r?.error ?? '回签失败', 'bad'); }}>
                    🤝 回签（{fmtMoney(chk.advance, false)}）
                  </button>
                  <button className="btn tiny" onClick={(e) => { e.stopPropagation(); openModal({ type: 'artist', artistId: a.id }); }}>📂 实时档案</button>
                  <span className="tiny muted" style={{ marginLeft: 'auto' }}>上次更新：{s.date.year} 年第 {s.date.week} 周</span>
                </div>
              </div>
            );
          }
          const imp = s.imprints.find((i) => i.id === a.imprintId);
          const cycle = a.promoCycle;
          const rel = s.releases.find((r) => r.id === cycle?.anchorReleaseId) ?? s.releases.filter((r) => r.artistId === a.id && r.launched).sort((x, y) => y.releaseAbsWeek - x.releaseAbsWeek)[0];
          const dieShare = a.fans > 0 ? (a.diehardFans / a.fans) * 100 : 0;
          return (
            <div key={a.id} className="card artist-card" onClick={() => (showAlumni ? openModal({ type: 'artist', artistId: a.id }) : openArtistEra(a.id))}>
              <div className="artist-head">
                <Avatar look={a.look} size={62} />
                <div className="grow">
                  <div className="row wrap" style={{ gap: 6 }}><span className="artist-name">{a.name}</span><StatusBadge artist={a} small /></div>
                  <div className="tiny muted">{a.kind === 'band' ? `乐队 ${a.members.length} 人` : '单人歌手'} · {(a.gender === 'm' ? '男' : a.gender === 'f' ? '女' : '') ? `${a.gender === 'm' ? '男' : '女'} · ` : ''}{GENRE_MAP[a.genre]?.name}{a.secondaryGenre ? ` / ${GENRE_MAP[a.secondaryGenre]?.name}` : ''} · 年龄 {a.age}</div>
                  <div className="row wrap" style={{ gap: 4, marginTop: 4 }}>
                    <span className={`chip ${a.contract.type === 'indentured' ? 'red' : a.contract.type === 'full360' ? 'red' : a.contract.type === 'recording' ? 'blue' : a.contract.type === 'management' ? 'gold' : 'green'}`}>{CONTRACT_LABEL[a.contract.type]}</span>
                    {(() => {
                      const c = albumCommitmentOf(a, s.date.absWeek);
                      if (!c.hasCommitment) return null;
                      if (c.overdue) return <span className="chip red" title={`合约年限已到但仍欠 ${c.left} 张录音室专辑：不能单方面解约，需续签或谈判豁免`}>⏳ 欠专辑 {c.left} 张</span>;
                      if (c.exhausted) return <span className="chip gold" title={`专辑承诺已交齐 ${c.delivered}/${c.required}：年限未到前只能巡演/现场/商务，不能再开录音企划`}>✅ 专辑已交齐 {c.delivered}/{c.required}</span>;
                      return <span className="chip" title={`合约期内需交付 ${c.required} 张原创录音室专辑，已交付 ${c.delivered} 张，还欠 ${c.left} 张`}>💿 合约专辑 {c.delivered}/{c.required}</span>;
                    })()}
                    {imp && <span className="tag" style={{ background: imp.color + '22', color: imp.color }}>{imp.isMain ? '主厂牌' : imp.name}</span>}
                    {a.acquiredFrom && <span className="chip gold" title={`${a.acquiredYear ?? ''} 年随「${a.acquiredFrom}」并购转入旗下，继承原合约（预付已含在收购对价内）`}>🤝 收购自 {a.acquiredFrom}</span>}
                    {a.radioBanWeeks ? <span className="chip red">📵 封杀 {a.radioBanWeeks} 周</span> : null}
                    {a.reinvention && <span className="chip purple">🔄 转型中</span>}
                  </div>
                </div>
              </div>
              <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                <span className="chip" title="r91：知名度 / 人气也会退热——空窗期（无新作、无演出、无在制企划）会向基本盘回落；发片、打单、巡演、通告、代言维持人气">知名度 {Math.round(a.fame)}</span>
                <span className="chip">总粉 {fmtFans(a.fans)}</span>
                <span className="chip red">死忠 {fmtFans(a.diehardFans)}</span>
                <span className="chip" title="当前周期新鲜度 / 状态">😀 {Math.round(a.happiness)} · ⚡ {Math.round(a.energy)} · 😰 {Math.round(a.stress)}</span>
              </div>
              <div>
                <div className="row between tiny muted"><span>死忠占比</span><span>{dieShare.toFixed(0)}%</span></div>
                <Bar value={dieShare} color="#b5442c" thin />
              </div>
              <div className="grid" style={{ gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                <div><div className="tiny muted">公众口碑</div><div className="b small">{Math.round(a.publicRep)}</div><Bar value={a.publicRep} color="#2f6f68" thin /></div>
                <div><div className="tiny muted">粉圈口碑</div><div className="b small">{Math.round(a.fandomRep)}</div><Bar value={a.fandomRep} color="#c08a2e" thin /></div>
                <div><div className="tiny muted">话题度</div><div className="b small">{Math.round(a.buzz)}</div><Bar value={a.buzz} color="#b5442c" thin /></div>
              </div>
              {(a.conditions?.length ?? 0) > 0 && <div className="tiny">{(a.conditions ?? []).slice(0, 4).map((c) => <span key={c.id} className="tag" style={{ marginRight: 4 }} title={c.desc}>{c.icon}{c.name}</span>)}</div>}
              {a.traits.length > 0 && <div className="tiny muted">{a.traits.slice(0, 4).map((t) => <span key={t} style={{ marginRight: 6 }} title={TRAIT_MAP[t]?.desc}>{TRAIT_MAP[t]?.name ?? t}</span>)}</div>}
              {rel && (rel.launched ? (
                <div className="row between tiny" style={{ background: 'var(--card-2)', borderRadius: 8, padding: '5px 8px' }}>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>🎵 最新：{rel.title}</span>
                  <span className="mono b">{rel.kind === 'single' ? (rel.lastSinglePos ? `#${rel.lastSinglePos}` : '未上榜') : (rel.lastAlbumPos ? `#${rel.lastAlbumPos}` : '未上榜')}</span>
                </div>
              ) : null)}
              {a.policy === 'manual' && <div className="tiny muted">当前安排：{({ rest: '休整', write: '创作', rehearse: '排练', promo: '宣传', vacation: '度假' } as any)[a.assignment]}</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export { Stars };
