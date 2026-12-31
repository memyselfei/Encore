/* 星探与签约：候选人卡片、刷新名单、自创艺人入口 */
import React from 'react';
import { useStore, reportResult } from '../../store';
import { GENRE_MAP, genrePopularity } from '../../game/genres';
import { refreshScoutPoolAction } from '../../game/actions';
import { tierLabel, statAvg, TRAIT_MAP, genderLabel } from '../../game/artists';
import { officeDef, BOSS_AGENT_CAP } from '../../game/staff';
import { Avatar, fmtFans, fmtMoney, Bar, Stars, CoverArt } from '../components';

export function ScoutPage() {
  const { state, openModal, perform, toast } = useStore();
  if (!state) return null;
  const s = state;
  const cap = officeDef(s.officeLevel).rosterCap;
  const boss = s.artists.filter((a) => !a.agentId).length;
  const freeAgentSlots = s.staff.filter((x) => x.role === 'manager' && x.enabled).reduce((t, x) => t + Math.max(0, (x.capacity ?? 3) - (x.assignedArtistIds?.length ?? 0)), 0);
  return (
    <div>
      <div className="page-head">
        <div>
          <h2>🔍 星探与签约</h2>
          <div className="sub">发现新人、创作型歌手、地下传奇与过气明星——用合适的合约把 TA 们签进公司</div>
        </div>
        <div className="grow" />
        <button className="btn" onClick={() => openModal({ type: 'customArtist' })}>✨ 自创一位新人</button>
        <button className="btn primary" onClick={() => { const r = perform((d) => refreshScoutPoolAction(d)); reportResult(r); }}>🔄 刷新星探名单（$5,000 起）</button>
      </div>

      <div className="card" style={{ marginBottom: 14, padding: '12px 16px' }}>
        <div className="row wrap" style={{ gap: 8 }}>
          <span className="chip">旗下艺人 {s.artists.length} / {cap} 组</span>
          <span className={`chip ${boss >= BOSS_AGENT_CAP ? 'red' : ''}`}>老板亲自直管 {boss} / {BOSS_AGENT_CAP} 组</span>
          <span className={`chip ${freeAgentSlots === 0 && boss >= BOSS_AGENT_CAP ? 'red' : 'green'}`}>经纪人空余坑位 {freeAgentSlots} 组</span>
          <span className="chip gold">厂牌声望 {Math.round(s.label.fame)}：声望越高，大牌越愿意听你报价</span>
          <span className="small muted" style={{ marginLeft: 'auto' }}>签约需支付预付金；新人、创作型与苛刻新人全约、创作型唱片约都可在谈判中复现</span>
        </div>
      </div>

      <div className="grid g3">
        {[...s.scoutPool].sort((x, y) => Number(!!y.inbound) - Number(!!x.inbound)).map((cand) => {
          const a = cand.artist;
          const creator = a.stats.writing >= 58 || a.traits.includes('genius') || a.traits.includes('stubborn');
          return (
            <div key={cand.id} className="card artist-card" style={{ cursor: 'default', ...(cand.inbound ? { boxShadow: '0 0 0 2px var(--gold)' } : {}) }}>
              <div className="artist-head">
                <Avatar look={a.look} size={64} />
                <div className="grow">
                  <div className="row wrap" style={{ gap: 6 }}>
                    <span className="artist-name">{a.name}</span>
                    <span className="chip red">{cand.tier}</span>
                    {cand.inbound && <span className="chip gold">🤝 主动上门 · 求签{cand.inbound.contractType === 'recording' ? '唱片约' : '经纪约'}（预付 85 折）</span>}
                    {creator && <span className="chip purple">✍️ 创作型歌手</span>}
                  </div>
                  <div className="tiny muted">{a.kind === 'band' ? `乐队 · ${a.members.length} 名成员` : '单人歌手'} · {genderLabel(a.gender) ? `${genderLabel(a.gender)} · ` : ''}{GENRE_MAP[a.genre]?.name}（今年流行度 {Math.round(genrePopularity(a.genre, s.date.year))}）· 年龄 {a.age}</div>
                  <div className="row wrap" style={{ gap: 4, marginTop: 4 }}>
                    {a.traits.slice(0, 3).map((t) => <span key={t} className="tag" title={TRAIT_MAP[t]?.desc}>{TRAIT_MAP[t]?.name ?? t}</span>)}
                  </div>
                </div>
              </div>
              <div className="small muted" style={{ lineHeight: 1.5 }}>{cand.scoutNote}</div>
              <div>
                {(['vocal', 'writing', 'instrument', 'stage', 'charm'] as const).map((k) => (
                  <div key={k} className="bar-row" style={{ gridTemplateColumns: '44px 1fr 30px' }}>
                    <span className="lbl" style={{ fontSize: 11 }}>{({ vocal: '唱功', writing: '创作', instrument: '演奏', stage: '舞台', charm: '魅力' } as any)[k]}{k === 'instrument' && a.kind === 'solo' ? '（器乐）' : ''}</span>
                    <Bar value={(a.stats as any)[k] ?? 50} color={((a.stats as any)[k] ?? 50) >= 75 ? 'var(--good)' : ((a.stats as any)[k] ?? 50) >= 55 ? 'var(--gold)' : 'var(--ink-3)'} />
                    <span className="val">{Math.round((a.stats as any)[k] ?? 50)}</span>
                  </div>
                ))}
              </div>
              <div className="row wrap" style={{ gap: 4 }}>
                <span className="chip">潜力 {Math.round(a.growth)}</span>
                <span className="chip">知名度 {Math.round(a.fame)}</span>
                <span className="chip">初始粉丝 {fmtFans(a.fans)}</span>
                <span className="chip">综合 {Math.round(statAvg(a))}</span>
              </div>
              <div className="tiny muted" style={{ background: 'var(--card-2)', borderRadius: 8, padding: '6px 8px' }}>
                <b>偏好主题：</b>{a.prefs?.themes.join('、') || '—'} ｜ <b>脏标：</b>{a.prefs?.explicitOK ? '接受' : '抗拒'} ｜ <b>艺术倾向：</b>{Math.round(a.prefs?.artistic ?? 50)} ｜ <b>抗拒曝光通告：</b>{Math.round(a.prefs?.mediaShy ?? 50)}
                <div><b>全约(360)期望：</b>预付 {fmtMoney(cand.demands.advance)} · 版税 {(cand.demands.royalty * 100).toFixed(1)}% · 词曲 {(cand.expectShares.publishingShare * 100).toFixed(0)}% · 商务 {(cand.expectShares.bookingShare * 100).toFixed(0)}% · {cand.demands.years} 年</div>
              </div>
              <div className="row" style={{ marginTop: 'auto' }}>
                <button className="btn primary block" onClick={() => openModal({ type: 'negotiate', candidateId: cand.id })}>💬 谈判并签约</button>
                <button className="btn small" title="查看形象立绘" onClick={() => openModal({ type: 'negotiate', candidateId: cand.id })}>👤</button>
              </div>
            </div>
          );
        })}
      </div>
      {s.scoutPool.length === 0 && <div className="empty">星探名单空了：点击右上角「刷新星探名单」或「自创一位新人」。</div>}
      <div className="notice" style={{ marginTop: 14 }}>
        💡 <b>合约速览</b>：<b>全约(360)</b> 母带与词曲/商务分成全归公司，预付与分成要求高；<b>唱片约</b> 只做唱片，拿不到经纪收入，创作型歌手常要求词曲 100% 归自己；<b>经纪约</b> 只赚佣金不能发片；<b>发行授权约</b> 艺人保留母带、拿走唱片收入 55–72%，预付极低，创作型歌手最青睐；<b>卖身契（r94）</b> 7–10 年苛刻长约——永久母带、公司抽走 50–85% 词曲与最高 50% 商务/周边/粉丝收入、艺人版税仅 3–8%、预付金从全部收入交叉回收，提前解约 3.2× 赎买金、合约前 3/4 期不主动提赎买、离队 7 年内不得重录；新人最容易被高预付打动，签了死约的艺人会老实履行（被挖角需忠诚与快乐都跌破 30）。预付越慷慨，对方越能接受苛刻条款（把新人签成长约低版税），但注意现金压力。
      </div>
    </div>
  );
}
