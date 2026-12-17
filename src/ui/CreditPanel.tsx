/* 词曲 / 制作人 署名与分账编辑器（r29：先定词曲创作，再定制作人；歌手本人、公司艺人、外援词曲作者与外援制作人均可自由选择） */
import React, { useMemo, useState } from 'react';
import { useStore, reportResult } from '../store';
import { PRODUCER_SOURCES, WRITER_KINDS, creditSummary, ensureProjectCredit, buyoutFeeFor, writerBuyoutFee, inferWriterKind, ensureSongwriters } from '../game/credits';
import { setProjectCreditAction } from '../game/actions';
import { GENRE_MAP } from '../game/genres';
import { fmtMoney } from './components';
import { Stars } from './components';

export function CreditEditor({ projectId }: { projectId: string }) {
  const { state, perform } = useStore();
  const s = state!;
  const project = s.projects.find((p) => p.id === projectId);
  const cur = project ? (project.credit ?? ensureProjectCredit(s, project)) : null;
  const curKind = cur ? inferWriterKind(cur) : 'artist';
  const artist = project ? (s.artists.find((a) => a.id === project.artistId) ?? s.alumni.find((a) => a.id === project.artistId)) : undefined;
  const roster = useMemo(() => ensureSongwriters(s), [s]);
  const otherArtists = useMemo(() => (project ? s.artists.filter((a) => a.id !== project.artistId) : []), [s, project]);
  const extWriters = roster;
  const defaultExt = (project ? roster.find((w) => w.genres.includes(project.genre)) : undefined) ?? roster[0];

  const [writerKind, setWriterKind] = useState<NonNullable<typeof curKind>>(curKind);
  const [writerTouched, setWriterTouched] = useState(false);
  const [internalWriterId, setInternalWriterId] = useState<string>(cur?.writerKind === 'internal_artist' ? (cur.writerId ?? otherArtists[0]?.id ?? '') : (otherArtists[0]?.id ?? ''));
  const [extWriterId, setExtWriterId] = useState<string>(cur?.writerKind === 'external_writer' && roster.some((w) => w.id === cur.writerId) ? (cur.writerId ?? '') : (defaultExt?.id ?? ''));
  const [writerDeal, setWriterDeal] = useState<'pool_share' | 'buyout'>(cur?.writerSource === 'buyout' ? 'buyout' : 'pool_share');
  const [share, setShare] = useState(Math.round((cur?.writerSource === 'pool_share' ? (cur?.writerShare ?? 1) : 1) * 100));
  const [src, setSrc] = useState(cur?.producerSource ?? 'external');
  const [points, setPoints] = useState(cur?.producerSource === 'self' ? 0 : (cur?.producerPoints ?? 0));
  const [internalId, setInternalId] = useState(cur?.internalArtistId ?? otherArtists[0]?.id ?? '');

  if (!project || !cur) return null;
  const rel = s.releases.find((r) => r.id === project.releaseId);
  const locked = !!rel?.launched;
  const producer = s.producers.find((p) => p.id === project.producerId);
  const selInternalWriter = otherArtists.find((a) => a.id === internalWriterId);
  const selExtWriter = roster.find((w) => w.id === extWriterId) ?? defaultExt;
  const genreName = GENRE_MAP[project.genre]?.name ?? project.genre;

  // 词曲买断费（与服务端公式保持一致）
  const buyoutFee = (() => {
    if (writerKind === 'internal_artist') return writerBuyoutFee(s, project, 'internal_artist', 2, false, 1);
    if (writerKind === 'external_writer' && selExtWriter) {
      const match = selExtWriter.genres.includes(project.genre);
      return writerBuyoutFee(s, project, 'external_writer', selExtWriter.skill, match, selExtWriter.feeMult);
    }
    return buyoutFeeFor(s, project.type);
  })();

  const apply = () => {
    const legacyBuyout = cur.writerKind == null && cur.writerSource === 'buyout';
    const writerId = writerKind === 'artist' ? artist?.id : writerKind === 'internal_artist' ? internalWriterId : (!writerTouched && legacyBuyout && writerKind === 'external_writer' ? undefined : extWriterId);
    const patch: any = {
      writerKind, writerId,
      writerSource: writerKind === 'artist' ? 'pool_share' : writerDeal,
      writerShare: share / 100,
      producerSource: src,
      producerPoints: src === 'self' ? 0 : points,
      internalArtistId: src === 'internal_artist' ? internalId : undefined,
    };
    reportResult(perform((d) => setProjectCreditAction(d, project.id, patch) as any));
  };

  return (
    <div style={{ marginTop: 8, padding: '10px 12px', background: 'var(--card-2)', borderRadius: 10, border: '1px solid var(--line)' }}>
      <div className="row wrap" style={{ gap: 6, alignItems: 'center' }}>
        <span className="small b">🎼 词曲与制作署名 · 分账</span>
        <span className="chip" style={{ whiteSpace: 'normal', height: 'auto', padding: '2px 8px' }}>{creditSummary(s, project)}</span>
      </div>
      {locked ? (
        <div className="tiny muted" style={{ marginTop: 4 }}>作品已正式发行，词曲/制作署名与分账锁定。{cur.producerSource === 'external' && (cur.producerPoints ?? 0) > 0 ? ` 制作人每笔唱片收入分走 ${cur.producerPoints}%。` : ''}{cur.writerSource === 'pool_share' ? ` 词曲作者持续分走词曲池（10%）的 ${Math.round((cur.writerShare ?? 1) * 100)}%。` : ' 词曲版权已买断归公司。'}</div>
      ) : (
        <>
          {/* ① 词曲创作 */}
          <div style={{ marginTop: 8, padding: '8px 10px', background: 'var(--card)', borderRadius: 9 }}>
            <div className="row wrap" style={{ gap: 6, alignItems: 'center' }}>
              <span className="small b" style={{ minWidth: 92 }}>① 词曲创作</span>
              {WRITER_KINDS.map((w) => <button key={w.id} className={`opt-btn ${writerKind === w.id ? 'sel' : ''}`} title={w.desc} onClick={() => { setWriterKind(w.id); setWriterTouched(true); if (w.id === 'artist') setWriterDeal('pool_share'); }}>{w.icon} {w.name}</button>)}
            </div>
            <div className="row wrap" style={{ gap: 6, alignItems: 'center', marginTop: 6 }}>
              {writerKind === 'artist' && (
                <span className="small">{artist?.name ?? '艺人'} 亲自写词作曲（写作 {Math.round(artist?.stats.writing ?? 0)} · 创作型歌手质量/抓耳加成）</span>
              )}
              {writerKind === 'internal_artist' && (
                otherArtists.length === 0 ? <span className="tiny muted">公司目前没有其他签约艺人可供稿——可以选「外援词曲作者」（名录 {extWriters.length} 人）或让歌手本人创作。</span> : (
                  <>
                    <span className="small">供稿艺人</span>
                    <select className="input small" style={{ padding: '3px 6px', width: 'auto', maxWidth: 260 }} value={internalWriterId} onChange={(e) => { setInternalWriterId(e.target.value); setWriterTouched(true); }}>
                      {otherArtists.map((a) => <option key={a.id} value={a.id}>{a.name}（写作 {Math.round(a.stats.writing)} · {a.genre === project.genre ? '主攻同曲风' : (a.affinity[project.genre] ?? 55) >= 62 ? '熟悉此曲风' : '跨曲风供稿'}）</option>)}
                    </select>
                    {selInternalWriter && <span className="tiny muted">写作水平约 {Math.min(5, Math.max(1, Math.round(selInternalWriter.stats.writing / 20)))}/5</span>}
                  </>
                )
              )}
              {writerKind === 'external_writer' && (
                <>
                  <span className="small">外援词曲作者（{extWriters.length} 人）</span>
                  <select className="input small" style={{ padding: '3px 6px', width: 'auto', maxWidth: 300 }} value={extWriterId} onChange={(e) => { setExtWriterId(e.target.value); setWriterTouched(true); }}>
                    {extWriters.map((w) => { const mt = w.genres.includes(project.genre); return <option key={w.id} value={w.id}>{w.name} · {w.title} · 水平 {w.skill}/5{mt ? ` · 擅长${genreName}` : ''}</option>; })}
                  </select>
                  {selExtWriter && <span className="row" style={{ gap: 4 }}><Stars n={selExtWriter.skill} /><span className={`chip ${selExtWriter.genres.includes(project.genre) ? 'green' : ''}`} style={{ fontSize: 10 }}>{selExtWriter.genres.includes(project.genre) ? `擅长${genreName}` : `非擅长${genreName}`}</span></span>}
                </>
              )}
            </div>
            {selExtWriter && writerKind === 'external_writer' && <div className="tiny muted" style={{ marginTop: 3 }}>{selExtWriter.bio} 擅长：{selExtWriter.genres.map((g) => GENRE_MAP[g]?.name ?? g).join(' / ')}</div>}
            {writerKind !== 'artist' && (
              <div className="row wrap" style={{ gap: 6, alignItems: 'center', marginTop: 6 }}>
                <span className="small b">词曲合作方式</span>
                <button className={`opt-btn ${writerDeal === 'pool_share' ? 'sel' : ''}`} title="词曲作者持续分走词曲池（10%）的约定比例" onClick={() => setWriterDeal('pool_share')}>📜 词曲池分成</button>
                <button className={`opt-btn ${writerDeal === 'buyout' ? 'sel' : ''}`} title="一次性买断版权，之后词曲池全归公司" onClick={() => setWriterDeal('buyout')}>💼 一次性买断（{fmtMoney(buyoutFee)}）</button>
                {writerDeal === 'pool_share' && (
                  <span className="row" style={{ gap: 4, alignItems: 'center' }}>
                    <span className="small">池分成</span>
                    <div className="stepper"><button onClick={() => setShare(Math.max(10, share - 10))}>−</button><span>{share}%</span><button onClick={() => setShare(Math.min(100, share + 10))}>＋</button></div>
                  </span>
                )}
              </div>
            )}
            {writerKind === 'artist' && (
              <div className="row wrap" style={{ gap: 6, alignItems: 'center', marginTop: 6 }}>
                <span className="small b">词曲合作方式</span>
                <span className="chip">📜 歌手本人创作 · 词曲池分成（10% 版权池中归艺人）</span>
                <span className="row" style={{ gap: 4, alignItems: 'center' }}>
                  <span className="small">池分成</span>
                  <div className="stepper"><button onClick={() => setShare(Math.max(10, share - 10))}>−</button><span>{share}%</span><button onClick={() => setShare(Math.min(100, share + 10))}>＋</button></div>
                </span>
              </div>
            )}
          </div>

          {/* ② 制作人 */}
          <div style={{ marginTop: 8, padding: '8px 10px', background: 'var(--card)', borderRadius: 9 }}>
            <div className="row wrap" style={{ gap: 6, alignItems: 'center' }}>
              <span className="small b" style={{ minWidth: 92 }}>② 制作人</span>
              {PRODUCER_SOURCES.map((p) => <button key={p.id} className={`opt-btn ${src === p.id ? 'sel' : ''}`} title={p.desc} onClick={() => { setSrc(p.id); if (p.id === 'self') setPoints(0); else if (src === 'self' && points === 0) setPoints(p.id === 'internal_artist' ? 2 : Math.max(0, cur.producerPoints ?? 2)); }}>{p.icon} {p.name}</button>)}
              {src !== 'self' && (
                <span className="row" style={{ gap: 4, alignItems: 'center' }}>
                  <span className="small">版税点数</span>
                  <div className="stepper"><button onClick={() => setPoints(Math.max(0, points - 1))}>−</button><span>{points} 点</span><button onClick={() => setPoints(Math.min(8, points + 1))}>＋</button></div>
                </span>
              )}
            </div>
            <div className="row wrap" style={{ gap: 6, alignItems: 'center', marginTop: 6 }}>
              {src === 'external' && <span className="small">企划合作制作人：<b>{producer?.name ?? cur.producerName}</b>（{producer?.title ?? '外援制作人'} · {producer?.genres?.map((g) => GENRE_MAP[g]?.name ?? g).join(' / ') || '全能'} · 擅长{genreName}：{producer?.genres?.includes(project.genre) ? '✓' : '×'}）</span>}
              {src === 'internal_artist' && (
                otherArtists.length === 0 ? <span className="tiny muted">公司目前没有其他签约艺人——可以让歌手本人亲自制作，或使用外援制作人。</span> : (
                  <>
                    <span className="small">操刀艺人</span>
                    <select className="input small" style={{ padding: '3px 6px', width: 'auto', maxWidth: 280 }} value={internalId} onChange={(e) => setInternalId(e.target.value)}>
                      {otherArtists.map((a) => {
                        const busy = s.projects.some((p) => p.artistId === a.id && p.status === 'recording' && p.id !== project.id);
                        return <option key={a.id} value={a.id} disabled={busy || a.energy < 25}>{a.name}（体力 {Math.round(a.energy)} · 快乐 {Math.round(a.happiness)} · 忠诚 {Math.round(a.loyalty)}）{busy ? ' · 录制中' : ''}</option>;
                      })}
                    </select>
                    <span className="tiny muted">返还 50% 预付外包制作费 · 支付内部劳务 · 操刀艺人快乐/忠诚/制作履历提升</span>
                  </>
                )
              )}
              {src === 'self' && <span className="small">{artist?.name ?? '艺人'} 亲自担任制作人：返还 70% 预付外包制作费、无制作人版税点数；快乐/忠诚提升、压力略增。可与上方的词曲选择自由组合。</span>}
            </div>
          </div>

          <div className="row wrap" style={{ gap: 8, alignItems: 'center', marginTop: 8 }}>
            <button className="btn small primary" onClick={apply}>✓ 应用署名与分账方案</button>
            <span className="tiny muted">顺序：先定词曲（谁写歌、买断或分成）→ 再定制作人（谁制作、版税点数）。歌手本人可只写歌、只制作，或两者都亲自参与（自写自制）。分账从作品发行后的每笔唱片/流媒体收入中自动扣除。</span>
          </div>
        </>
      )}
    </div>
  );
}
