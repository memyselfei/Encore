/* 制作人 / 词曲 署名与分账编辑器（作品页内嵌）：外援 / 公司艺人 / 自写；预付 + 版税点数；词曲买断或 10% 词曲池分成 */
import React, { useState } from 'react';
import { useStore, reportResult } from '../store';
import { PRODUCER_SOURCES, WRITER_SOURCES, creditSummary, ensureProjectCredit, buyoutFeeFor } from '../game/credits';
import { setProjectCreditAction } from '../game/actions';
import { fmtMoney } from './components';
import { dollarScale } from '../game/eras';

export function CreditEditor({ projectId }: { projectId: string }) {
  const { state, perform } = useStore();
  const s = state!;
  const project = s.projects.find((p) => p.id === projectId);
  const cur = project ? (project.credit ?? ensureProjectCredit(s, project)) : null;
  const [src, setSrc] = useState(cur?.producerSource ?? 'external');
  const [points, setPoints] = useState(cur?.producerPoints ?? 2);
  const [internalId, setInternalId] = useState(cur?.internalArtistId ?? '');
  const [writerSrc, setWriterSrc] = useState(cur?.writerSource ?? 'pool_share');
  const [share, setShare] = useState(Math.round((cur?.writerShare ?? 1) * 100));
  if (!project || !cur) return null;
  const rel = s.releases.find((r) => r.id === project.releaseId);
  const locked = !!rel?.launched;
  const artist = s.artists.find((a) => a.id === project.artistId);
  const candidates = s.artists.filter((a) => a.id !== project.artistId && !s.projects.some((p) => p.artistId === a.id && p.status === 'recording' && p.id !== project.id));
  const scale = dollarScale(s.date.year);
  const apply = () => {
    const patch: any = { producerSource: src, producerPoints: points, internalArtistId: internalId || undefined, writerSource: writerSrc, writerShare: share / 100 };
    reportResult(perform((d) => setProjectCreditAction(d, project.id, patch) as any));
  };
  return (
    <div style={{ marginTop: 8, padding: '9px 11px', background: 'var(--card-2)', borderRadius: 10 }}>
      <div className="row wrap" style={{ gap: 6, alignItems: 'center' }}>
        <span className="small b">🎼 制作人 / 词曲署名与分账</span>
        <span className="chip">{creditSummary(s, project)}</span>
      </div>
      {locked ? (
        <div className="tiny muted" style={{ marginTop: 4 }}>作品已正式发行，分账与署名锁定。{project.credit?.producerSource === 'external' && (project.credit?.producerPoints ?? 0) > 0 ? ` 制作人每笔唱片收入分走 ${project.credit!.producerPoints}%。` : ''}{project.credit?.writerSource === 'pool_share' ? ` 词曲作者持续分走词曲池（10%）的 ${Math.round((project.credit?.writerShare ?? 1) * 100)}%。` : ' 词曲版权已买断归公司。'}</div>
      ) : (
        <>
          <div className="row wrap" style={{ gap: 6, alignItems: 'center', marginTop: 6 }}>
            <span className="small b">制作来源</span>
            {PRODUCER_SOURCES.map((p) => <button key={p.id} className={`opt-btn ${src === p.id ? 'sel' : ''}`} title={p.desc} onClick={() => setSrc(p.id)}>{p.icon} {p.name}</button>)}
            {(src === 'internal_artist') && (
              <select className="input small" style={{ padding: '3px 6px', width: 'auto' }} value={internalId} onChange={(e) => setInternalId(e.target.value)}>
                <option value="">选择公司艺人…</option>
                {candidates.map((a) => <option key={a.id} value={a.id}>{a.name}（体力 {Math.round(a.energy)} · 快乐 {Math.round(a.happiness)} · 忠诚 {Math.round(a.loyalty)}）</option>)}
              </select>
            )}
            {src !== 'self' && (
              <span className="row" style={{ gap: 4, alignItems: 'center' }}>
                <span className="small">版税点数</span>
                <div className="stepper"><button onClick={() => setPoints(Math.max(0, points - 1))}>−</button><span>{points} 点</span><button onClick={() => setPoints(Math.min(8, points + 1))}>＋</button></div>
              </span>
            )}
          </div>
          <div className="row wrap" style={{ gap: 6, alignItems: 'center', marginTop: 6 }}>
            <span className="small b">词曲</span>
            {WRITER_SOURCES.map((w) => <button key={w.id} className={`opt-btn ${writerSrc === w.id ? 'sel' : ''}`} title={w.desc} onClick={() => setWriterSrc(w.id)}>{w.icon} {w.name}{w.id === 'buyout' ? `（${fmtMoney(buyoutFeeFor(s, project.type))}）` : ''}</button>)}
            {writerSrc === 'pool_share' && (
              <span className="row" style={{ gap: 4, alignItems: 'center' }}>
                <span className="small">池分成</span>
                <div className="stepper"><button onClick={() => setShare(Math.max(10, share - 10))}>−</button><span>{share}%</span><button onClick={() => setShare(Math.min(100, share + 10))}>＋</button></div>
              </span>
            )}
            <button className="btn tiny primary" onClick={apply}>应用分账方案</button>
          </div>
          <div className="tiny muted" style={{ marginTop: 5 }}>
            {PRODUCER_SOURCES.find((x) => x.id === src)?.desc} {WRITER_SOURCES.find((x) => x.id === writerSrc)?.desc}
            {artist ? ` 当前唱片约艺人版税 ${(artist.contract.royalty * 100).toFixed(1)}%、词曲池公司占比 ${Math.round((artist.contract.publishingShare ?? 0) * 100)}%。` : ''} 分账从作品发行后的每笔唱片/流媒体收入中自动扣除（外部制作人/词曲作者 → 现金成本）。
          </div>
        </>
      )}
    </div>
  );
}
