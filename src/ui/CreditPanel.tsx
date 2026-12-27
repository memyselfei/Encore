/* 词曲 / 制作人 署名与分账选择器（r36：放进「制作企划」第③步，启动制作前一次决定；启动后不可再改）
 * 两步顺序：① 词曲创作（歌手本人 / 公司其他艺人 / 外援词曲作者；词曲池分成或一次性买断）→ ② 制作人（企划合作制作人 / 公司艺人操刀 / 歌手本人制作；版税点数）。 */
import React, { useMemo } from 'react';
import type { CreditDeal, GameState, GenreId, Project, ProjectType } from '../game/types';
import { PRODUCER_SOURCES, WRITER_KINDS, writerBuyoutFee, ensureSongwriters, type CreditPatch } from '../game/credits';
import { GENRE_MAP } from '../game/genres';
import { mechanicalRate, streamingMechanicalRate, STANDARD_PUB_WRITER_SHARE, STANDARD_PUB_PUBLISHER_SHARE, PUB_ADMIN_FEE_RATE } from '../game/publishing';
import { PUB_RATE } from '../game/economics';
import { Stars, fmtMoney } from './components';

export interface CreditBase {
  artistId: string;
  genre: GenreId;
  producerId: string;
  type: ProjectType;
  ghostWriter: boolean;
}

export interface CreditDraft {
  writerKind: NonNullable<CreditDeal['writerKind']>;
  internalWriterId: string;
  extWriterId: string;
  writerDeal: 'pool_share' | 'buyout';
  share: number;                    // 词曲池分成百分比 10–100
  producerSource: CreditDeal['producerSource'];
  producerPoints: number;           // 制作人版税点数 0–8
  internalArtistId: string;
}

function otherArtistsOf(s: GameState, base: CreditBase) {
  return s.artists.filter((a) => a.id !== base.artistId);
}

/** 新企划默认署名：歌手本人写词（词曲池分成 100%）→ 企划选定的外援制作人（预付制、0 点版税，可在下一步调整） */
export function makeDefaultCreditDraft(s: GameState, base: CreditBase): CreditDraft {
  const roster = ensureSongwriters(s);
  const others = otherArtistsOf(s, base);
  const defExt = roster.find((w) => w.genres.includes(base.genre)) ?? roster[0];
  return {
    writerKind: 'artist',
    internalWriterId: others[0]?.id ?? '',
    extWriterId: defExt?.id ?? '',
    writerDeal: 'pool_share',
    share: 100,
    producerSource: 'external',
    producerPoints: 0,
    internalArtistId: others[0]?.id ?? '',
  };
}

/** 词曲一次性买断费（与游戏引擎 writerBuyoutFee 同一公式；歌手本人 / 分成 / 枪手代写时为 0） */
export function creditDraftBuyoutFee(s: GameState, base: CreditBase, draft: CreditDraft): number {
  if (base.ghostWriter || draft.writerKind === 'artist' || draft.writerDeal !== 'buyout') return 0;
  const project = { type: base.type } as Project;
  if (draft.writerKind === 'internal_artist') return writerBuyoutFee(s, project, 'internal_artist', 2, false, 1);
  const roster = ensureSongwriters(s);
  const w = roster.find((x) => x.id === draft.extWriterId);
  if (!w) return 0;
  const match = w.genres.includes(base.genre);
  return writerBuyoutFee(s, project, 'external_writer', w.skill, match, w.feeMult);
}

/** 启动前校验署名选择是否合法（不合法时禁用启动按钮并显示原因） */
export function creditDraftError(s: GameState, base: CreditBase, draft: CreditDraft): string {
  if (!s.artists.some((a) => a.id === base.artistId)) return '找不到艺人';
  if (!s.producers.some((p) => p.id === base.producerId)) return '找不到制作人';
  const others = otherArtistsOf(s, base);
  if (!base.ghostWriter) {
    if (draft.writerKind === 'internal_artist') {
      const w = others.find((a) => a.id === draft.internalWriterId);
      if (!w) return '公司目前没有其他签约艺人可供稿：请让歌手本人创作、选外援词曲作者，或把供稿人改为公司艺人。';
    } else if (draft.writerKind === 'external_writer') {
      const roster = ensureSongwriters(s);
      if (!roster.some((x) => x.id === draft.extWriterId)) return '找不到该外援词曲作者（名录可能已刷新，请重新选择）';
    }
  }
  if (draft.producerSource === 'internal_artist') {
    const internal = others.find((a) => a.id === draft.internalArtistId);
    if (!internal) return '公司目前没有其他签约艺人可操刀制作：请让歌手本人制作，或使用企划合作制作人。';
    if (s.projects.some((p) => p.artistId === internal.id && p.status === 'recording')) return `${internal.name} 自己正在录制企划，分身乏术，无法兼任本作制作人。`;
    if (internal.energy < 25) return `${internal.name} 体力不足（${Math.round(internal.energy)}），无法再兼顾制作。`;
  }
  return '';
}

/** 把界面选择转成 setProjectCredit 的 patch；保持默认（歌手本人 100% 分成 + 外援制作人 0 点）时返回 undefined（走引擎默认署名，不产生多余日志） */
export function creditDraftPatch(s: GameState, base: CreditBase, draft: CreditDraft): CreditPatch | undefined {
  const artist = s.artists.find((a) => a.id === base.artistId);
  const producerFields: CreditPatch = {
    producerSource: draft.producerSource,
    producerPoints: draft.producerSource === 'self' ? 0 : draft.producerPoints,
    internalArtistId: draft.producerSource === 'internal_artist' ? draft.internalArtistId : undefined,
  };
  if (base.ghostWriter) {
    // 枪手代写：词曲署名由引擎默认（外援词曲作者买断 6 折）处理，这里只处理制作人选择
    if (draft.producerSource === 'external' && draft.producerPoints === 0) return undefined;
    return producerFields;
  }
  const writerDefault = draft.writerKind === 'artist' && draft.share === 100;
  const producerDefault = draft.producerSource === 'external' && draft.producerPoints === 0;
  if (writerDefault && producerDefault) return undefined;
  if (writerDefault) return producerFields;
  const writerId = draft.writerKind === 'artist' ? (artist?.id ?? base.artistId)
    : draft.writerKind === 'internal_artist' ? draft.internalWriterId : draft.extWriterId;
  return {
    ...producerFields,
    writerKind: draft.writerKind,
    writerId,
    writerSource: draft.writerKind === 'artist' ? 'pool_share' : draft.writerDeal,
    writerShare: draft.writerKind === 'artist' || draft.writerDeal === 'pool_share' ? draft.share / 100 : 0,
  };
}

/** 受控的词曲 / 制作人署名选择器（制作企划第③步使用） */
export function CreditControls({ s, base, draft, onChange }: { s: GameState; base: CreditBase; draft: CreditDraft; onChange: (d: CreditDraft) => void }) {
  const roster = useMemo(() => ensureSongwriters(s), [s]);
  const others = otherArtistsOf(s, base);
  const artist = s.artists.find((a) => a.id === base.artistId);
  const producer = s.producers.find((p) => p.id === base.producerId);
  const defaultExt = roster.find((w) => w.genres.includes(base.genre)) ?? roster[0];
  const extId = roster.some((w) => w.id === draft.extWriterId) ? draft.extWriterId : (defaultExt?.id ?? '');
  const internalWId = others.some((a) => a.id === draft.internalWriterId) ? draft.internalWriterId : (others[0]?.id ?? '');
  const internalPId = others.some((a) => a.id === draft.internalArtistId) ? draft.internalArtistId : (others[0]?.id ?? '');
  const selInternalWriter = others.find((a) => a.id === internalWId);
  const selExtWriter = roster.find((w) => w.id === extId) ?? defaultExt;
  const genreName = GENRE_MAP[base.genre]?.name ?? base.genre;
  const buyoutFee = creditDraftBuyoutFee(s, base, { ...draft, extWriterId: extId });
  const upd = (patch: Partial<CreditDraft>) => onChange({ ...draft, ...patch });

  const pickWriterKind = (k: CreditDraft['writerKind']) => {
    if (k === 'artist') upd({ writerKind: k, writerDeal: 'pool_share' });
    else if (k === 'internal_artist') upd({ writerKind: k, internalWriterId: internalWId });
    else upd({ writerKind: k, extWriterId: extId });
  };
  const pickProducerSource = (p: CreditDraft['producerSource']) => {
    let pts = draft.producerPoints;
    if (p === 'self') pts = 0;
    else if ((p === 'internal_artist' && (draft.producerSource === 'self' || pts === 0)) || (p === 'external' && draft.producerSource === 'self' && pts === 0)) pts = 2;
    upd({ producerSource: p, producerPoints: pts, internalArtistId: internalPId });
  };

  return (
    <div style={{ marginTop: 2, padding: '10px 12px', background: 'var(--card-2)', borderRadius: 10, border: '1px solid var(--line)' }}>
      <div className="notice small" style={{ marginBottom: 8, lineHeight: 1.55 }}>
        🎼 <b>词曲版税参考（r74 写实）：</b>{s.date.year} 年法定机械复制权费率约 <b>{(mechanicalRate(s.date.year) * 100).toFixed(1)}¢</b> / 首（实体·下载；流媒体机械权池约占平台收入 <b>{(streamingMechanicalRate(s.date.year) * 100).toFixed(2)}%</b>）。标准出版分成 词曲作者 {Math.round(STANDARD_PUB_WRITER_SHARE * 100)}% / 出版商 {Math.round(STANDARD_PUB_PUBLISHER_SHARE * 100)}%（共同出版作者 75%、管理协议常见 10%–{Math.round(PUB_ADMIN_FEE_RATE * 100)}% 管理费）。本作词曲池按作品收入 {Math.round(PUB_RATE * 100)}% 计提、再按合约词曲份额分成；可在「公司与财务 → 曲库交易 → 词曲版权交易」按 NPS × 倍数出售公司份额套现。
      </div>
      {base.ghostWriter ? (
        <div style={{ padding: '8px 10px', background: 'var(--card)', borderRadius: 9 }}>
          <div className="row wrap" style={{ gap: 6, alignItems: 'center' }}>
            <span className="small b">① 词曲创作 · 枪手代写</span>
            <span className="chip gold">已开启枪手代写</span>
          </div>
          <div className="tiny muted" style={{ marginTop: 4 }}>词曲由外援词曲作者代写并一次性买断（买断费已按 6 折计入前期制作费），署名自动记为枪手作者，无需在此另选词曲合作方式。若不想由枪手代写，请返回上一步取消勾选。</div>
        </div>
      ) : (
        <div style={{ padding: '8px 10px', background: 'var(--card)', borderRadius: 9 }}>
          <div className="row wrap" style={{ gap: 6, alignItems: 'center' }}>
            <span className="small b" style={{ minWidth: 92 }}>① 词曲创作</span>
            {WRITER_KINDS.map((w) => <button type="button" key={w.id} className={`opt-btn ${draft.writerKind === w.id ? 'sel' : ''}`} title={w.desc} onClick={() => pickWriterKind(w.id)}>{w.icon} {w.name}</button>)}
          </div>
          <div className="row wrap" style={{ gap: 6, alignItems: 'center', marginTop: 6 }}>
            {draft.writerKind === 'artist' && (
              <span className="small">{artist?.name ?? '艺人'} 亲自写词作曲（写作 {Math.round(artist?.stats.writing ?? 0)} · 创作型歌手质量/抓耳加成）</span>
            )}
            {draft.writerKind === 'internal_artist' && (
              others.length === 0 ? <span className="tiny muted">公司目前没有其他签约艺人可供稿——可以选「外援词曲作者」（名录 {roster.length} 人）或让歌手本人创作。</span> : (
                <>
                  <span className="small">供稿艺人</span>
                  <select className="input small" style={{ padding: '3px 6px', width: 'auto', maxWidth: 260 }} value={internalWId} onChange={(e) => upd({ internalWriterId: e.target.value })}>
                    {others.map((a) => <option key={a.id} value={a.id}>{a.name}（写作 {Math.round(a.stats.writing)} · {a.genre === base.genre ? '主攻同曲风' : (a.affinity[base.genre] ?? 55) >= 62 ? '熟悉此曲风' : '跨曲风供稿'}）</option>)}
                  </select>
                  {selInternalWriter && <span className="tiny muted">写作水平约 {Math.min(5, Math.max(1, Math.round(selInternalWriter.stats.writing / 20)))}/5</span>}
                </>
              )
            )}
            {draft.writerKind === 'external_writer' && (
              <>
                <span className="small">外援词曲作者（{roster.length} 人）</span>
                <select className="input small" style={{ padding: '3px 6px', width: 'auto', maxWidth: 300 }} value={extId} onChange={(e) => upd({ extWriterId: e.target.value })}>
                  {roster.map((w) => { const mt = w.genres.includes(base.genre); return <option key={w.id} value={w.id}>{w.name} · {w.title} · 水平 {w.skill}/5{mt ? ` · 擅长${genreName}` : ''}</option>; })}
                </select>
                {selExtWriter && <span className="row" style={{ gap: 4 }}><Stars n={selExtWriter.skill} /><span className={`chip ${selExtWriter.genres.includes(base.genre) ? 'green' : ''}`} style={{ fontSize: 10 }}>{selExtWriter.genres.includes(base.genre) ? `擅长${genreName}` : `非擅长${genreName}`}</span></span>}
              </>
            )}
          </div>
          {selExtWriter && draft.writerKind === 'external_writer' && <div className="tiny muted" style={{ marginTop: 3 }}>{selExtWriter.bio} 擅长：{selExtWriter.genres.map((g) => GENRE_MAP[g]?.name ?? g).join(' / ')}</div>}
          {draft.writerKind !== 'artist' && (
            <div className="row wrap" style={{ gap: 6, alignItems: 'center', marginTop: 6 }}>
              <span className="small b">词曲合作方式</span>
              <button type="button" className={`opt-btn ${draft.writerDeal === 'pool_share' ? 'sel' : ''}`} title={`词曲作者持续分走词曲池（${Math.round(PUB_RATE * 100)}%）的约定比例`} onClick={() => upd({ writerDeal: 'pool_share' })}>📜 词曲池分成</button>
              <button type="button" className={`opt-btn ${draft.writerDeal === 'buyout' ? 'sel' : ''}`} title="一次性买断版权，之后词曲池全归公司" onClick={() => upd({ writerDeal: 'buyout' })}>💼 一次性买断（{fmtMoney(buyoutFee)}）</button>
              {draft.writerDeal === 'pool_share' && (
                <span className="row" style={{ gap: 4, alignItems: 'center' }}>
                  <span className="small">池分成</span>
                  <div className="stepper"><button type="button" onClick={() => upd({ share: Math.max(10, draft.share - 10) })}>−</button><span>{draft.share}%</span><button type="button" onClick={() => upd({ share: Math.min(100, draft.share + 10) })}>＋</button></div>
                </span>
              )}
            </div>
          )}
          {draft.writerKind === 'artist' && (
            <div className="row wrap" style={{ gap: 6, alignItems: 'center', marginTop: 6 }}>
              <span className="small b">词曲合作方式</span>
              <span className="chip">📜 歌手本人创作 · 词曲池分成（{Math.round(PUB_RATE * 100)}% 版权池中归艺人）</span>
              <span className="row" style={{ gap: 4, alignItems: 'center' }}>
                <span className="small">池分成</span>
                <div className="stepper"><button type="button" onClick={() => upd({ share: Math.max(10, draft.share - 10) })}>−</button><span>{draft.share}%</span><button type="button" onClick={() => upd({ share: Math.min(100, draft.share + 10) })}>＋</button></div>
              </span>
            </div>
          )}
        </div>
      )}

      {/* ② 制作人 */}
      <div style={{ marginTop: 8, padding: '8px 10px', background: 'var(--card)', borderRadius: 9 }}>
        <div className="row wrap" style={{ gap: 6, alignItems: 'center' }}>
          <span className="small b" style={{ minWidth: 92 }}>② 制作人</span>
          {PRODUCER_SOURCES.map((p) => (
            <button type="button" key={p.id} className={`opt-btn ${draft.producerSource === p.id ? 'sel' : ''}`} title={p.desc} disabled={p.id === 'internal_artist' && others.length === 0} onClick={() => pickProducerSource(p.id)}>{p.icon} {p.name}</button>
          ))}
          {draft.producerSource !== 'self' && (
            <span className="row" style={{ gap: 4, alignItems: 'center' }}>
              <span className="small">版税点数</span>
              <div className="stepper"><button type="button" onClick={() => upd({ producerPoints: Math.max(0, draft.producerPoints - 1) })}>−</button><span>{draft.producerPoints} 点</span><button type="button" onClick={() => upd({ producerPoints: Math.min(8, draft.producerPoints + 1) })}>＋</button></div>
            </span>
          )}
        </div>
        <div className="row wrap" style={{ gap: 6, alignItems: 'center', marginTop: 6 }}>
          {draft.producerSource === 'external' && <span className="small">企划合作制作人：<b>{producer?.name ?? '—'}</b>（{producer?.title ?? '外援制作人'} · {producer?.genres?.map((g) => GENRE_MAP[g]?.name ?? g).join(' / ') || '全能'} · 擅长{genreName}：{producer?.genres?.includes(base.genre) ? '✓' : '×'}）</span>}
          {draft.producerSource === 'internal_artist' && (
            others.length === 0 ? <span className="tiny muted">公司目前没有其他签约艺人——可以让歌手本人亲自制作，或使用外援制作人。</span> : (
              <>
                <span className="small">操刀艺人</span>
                <select className="input small" style={{ padding: '3px 6px', width: 'auto', maxWidth: 280 }} value={internalPId} onChange={(e) => upd({ internalArtistId: e.target.value })}>
                  {others.map((a) => {
                    const busy = s.projects.some((p) => p.artistId === a.id && p.status === 'recording');
                    return <option key={a.id} value={a.id} disabled={busy || a.energy < 25}>{a.name}（体力 {Math.round(a.energy)} · 快乐 {Math.round(a.happiness)} · 忠诚 {Math.round(a.loyalty)}）{busy ? ' · 录制中' : ''}</option>;
                  })}
                </select>
                <span className="tiny muted">返还 50% 预付外包制作费 · 支付内部劳务 · 操刀艺人快乐/忠诚/制作履历提升</span>
              </>
            )
          )}
          {draft.producerSource === 'self' && <span className="small">{artist?.name ?? '艺人'} 亲自担任制作人：返还 70% 预付外包制作费、无制作人版税点数；快乐/忠诚提升、压力略增。可与上方的词曲选择自由组合。</span>}
        </div>
      </div>
    </div>
  );
}
