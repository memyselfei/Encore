/* 制作企划页（r48 单曲先行 + r49 旧作新收/取消/EP判定 + r50 全品类企划化）：所有作品都是企划——单曲/专辑/合集、精选集、厂牌合辑、特别版本、影像作品、现场DVD、混音专辑；发行前定价定档，上线后定价与版本锁定 */
import React, { useMemo, useState } from 'react';
import { useStore, reportResult } from '../../store';
import type { GenreId, Project, Release, Track } from '../../game/types';
import { availableGenres, GENRE_MAP, genreFit } from '../../game/genres';
import { STUDIO_TIERS, APPROACH_MAP, THEMES, THEME_MAP } from '../../game/content';
import {
  cancelProjectAction, masterProjectAction, addTrackToProjectAction, collectTrackToProjectAction, removeTrackToVaultAction,
  addVaultTrackToProjectAction, finishProjectAction, renameTrackAction, setTrackFeatAction,
  createAlbumCollectionAction, addRecordedSongToAlbumAction, createAlbumAndAddSongAction, moveRecordedSongToVaultAction, renameAlbumCollectionAction,
  addReleasedSingleToAlbumAction, createAlbumAndCollectSingleAction, cancelScheduledReleaseAction, updateProjectCoverAction,
} from '../../game/actions';
import {
  addTrackCost, collectableSingles, projectQualitySummary, pickLeadTrack, unsingledTracks, albumPromoProject, producerMatch, artistVaultTracks, vaultReclaimCost, trackSingleRelease, isTrackSingled,
  projectWeeklyBill, TRACK_WEEKLY_COST_STEP, featCandidates, trackDisplayTitle, recordedSongsOf, COLLECTION_ALBUM_MAX_TRACKS, ALBUM_MIN_TRACKS,
  collectReleasedSingleCost, collectedSingleAlbum, releasedSingleCollectBlocker, projectCancelInfo, projectQueueInfo, recordingQueueOf, RECORDING_QUEUE_MAX,
} from '../../game/projects';
import { projectGenres, sparkIcon, trackGenreOf } from '../../game/trackmeta';
import { projectThemesOf, projectGenreMixOf, trackGenreMixOf, trackThemesOf, themeMixEffect, vaultTrackGenreMix, vaultTrackThemes } from '../../game/songmix';
import { contractRecordingBlocker } from '../../game/contracts';
import { dollarScale, FORMAT_MAP } from '../../game/eras';
import { actualPrice, greatestHitsEligibleArtists, suggestedUnitPrice } from '../../game/releases';
import { Avatar, CoverArt, CoverDesigner, Modal, Seg, Stars, Tabs, fmtMoney, fmtNum, fmtPrice } from '../components';
import { EraPlanModal, ProjectWizardModal } from '../wizards';
import { FillerBatchModal } from '../FillerBatchModal';

function projTypeLabel(p: Project): string {
  return p.type === 'single' ? '单曲' : p.type === 'ep' ? 'EP' : p.variant === 'live' ? '现场专辑' : p.variant === 'remix' ? '混音专辑' : '专辑';
}

function releasePlanTypeLabel(r: Release, s: { projects: Project[] }): string {
  if (r.kind === 'single') return r.singleRole === 'pre' ? '先行单曲' : r.singleRole === 'promo' ? '后续打单曲' : '单曲';
  if (r.editionType) return r.editionLabel ?? '特别版本';
  if (r.compilation) return r.compilation.kind === 'greatest' ? '精选集' : '厂牌合辑';
  if (r.category === 'dvd') return r.dvdInfo ? '巡演现场 DVD' : '影像作品';
  if (r.category === 'remix') return '混音专辑';
  const p = s.projects.find((x) => x.id === r.projectId);
  return p?.type === 'ep' ? 'EP' : '专辑';
}

function projectProducersLabel(s: { producers: { id: string; name: string }[] }, p: Project): string {
  const ids = [p.producerId, ...(p.producerIds ?? [])].filter((v, i, a) => !!v && a.indexOf(v) === i);
  return ids.map((id) => s.producers.find((x) => x.id === id)?.name).filter(Boolean).join('、') || '—';
}

export function StudioPage() {
  const { state, openModal, perform, toast } = useStore();
  const initFilter = (): 'active' | 'finished' | 'released' | 'all' => {
    const st = useStore.getState().state;
    if (!st) return 'active';
    if (st.projects.some((p) => p.status === 'recording')) return 'active';
    if (st.releases.some((r) => !r.launched)) return 'finished';
    if (st.projects.some((p) => p.status === 'finished' && (p.type === 'single' ? !(p.tracks[0] && isTrackSingled(st, p, p.tracks[0])) : !p.releaseId))) return 'finished';
    return 'active';
  };
  const [filter, setFilter] = useState<'active' | 'finished' | 'released' | 'all'>(initFilter);
  const [logId, setLogId] = useState<string | null>(null);
  const [eraId, setEraId] = useState<string | null>(null);
  const [wizardArtist, setWizardArtist] = useState<string | undefined | null>(null);
  const [collectId, setCollectId] = useState<string | null>(null);
  const [albumPicker, setAlbumPicker] = useState<{ songId: string | null; releaseId?: string | null } | null>(null);
  const [shelfId, setShelfId] = useState<string | null>(null);
  const [fillerId, setFillerId] = useState<string | null>(null);
  const [coverId, setCoverId] = useState<string | null>(null);
  if (!state) return null;
  const s = state;
  const scale = dollarScale(s.date.year);
  const recordable = s.artists.filter((a) => !contractRecordingBlocker(a, s.date.absWeek));
  const anyRecordable = recordable.length > 0;
  const ghArtists = greatestHitsEligibleArtists(s);
  const recordBlockTitle = !anyRecordable && s.artists.length > 0
    ? (() => {
      const names = s.artists.slice(0, 3).map((a) => `${a.name}：${contractRecordingBlocker(a, s.date.absWeek) ?? '不可开启录音企划'}`).join('；');
      return s.artists.length > 3 ? `${names} 等共 ${s.artists.length} 位艺人` : names;
    })()
    : '';
  const primaryRelOf = (p: Project): Release | undefined => {
    if (p.type === 'single') {
      const tr = p.tracks[0];
      return tr ? trackSingleRelease(s, p, tr) : undefined;
    }
    const own = s.releases.filter((r) => r.kind === 'album' && r.projectId === p.id && !r.editionType);
    return own.find((r) => r.id === p.releaseId) ?? own.slice().sort((a, b) => b.releaseAbsWeek - a.releaseAbsWeek)[0];
  };
  const isProjReleased = (p: Project) => {
    const r = primaryRelOf(p);
    if (r) return r.launched;
    return p.status === 'released';
  };
  const scheduledReleases = s.releases.filter((r) => !r.launched);
  const recording = s.projects.filter((p) => p.status === 'recording');
  const finished = s.projects.filter((p) => p.status === 'finished' && !isProjReleased(p) && !primaryRelOf(p));
  const finishedSongs = finished.filter((p) => p.type === 'single');
  const finishedAlbums = finished.filter((p) => p.type !== 'single');
  const released = s.projects.filter((p) => isProjReleased(p));
  const list = (filter === 'active' ? recording : filter === 'finished' ? finished : filter === 'released' ? released : [...s.projects].reverse());
  const logProject = logId ? s.projects.find((p) => p.id === logId) : null;
  const eraProject = eraId ? s.projects.find((p) => p.id === eraId) : null;
  const collectProject = collectId ? s.projects.find((p) => p.id === collectId) : null;
  const shelfProject = shelfId ? s.projects.find((p) => p.id === shelfId) : null;

  const needsRelease = (p: Project) => p.status === 'finished' && (p.type === 'single' ? !(p.tracks[0] && isTrackSingled(s, p, p.tracks[0])) : !p.releaseId);
  const masterCost = (p: Project) => Math.round(p.weeklyCost * 0.9 + 4500 * scale);
  const doCancelProject = (p: Project) => {
    const info = projectCancelInfo(s, p);
    if (!info.ok) { toast(info.error ?? '企划不能取消', 'bad'); return; }
    const lines: string[] = [`确定取消企划《${p.title}》吗？`];
    if (info.restoresSongs) lines.push(`已收进的 ${info.restoresSongs} 首未发行歌曲会退回「✅ 待发行 · 已录完的歌曲」，可重新决定发单曲 / 收进专辑 / 放入曲库。`);
    if (info.dropsRolledSingles) lines.push(`${info.dropsRolledSingles} 首「旧作新收」的已发行单曲副本会随专辑移除（原独立单曲与榜单不受影响）。`);
    if (info.pendingLaunch) lines.push('未正式上线的定档发行方案会被撤回。');
    lines.push(`已投入的 ${fmtMoney(p.totalCost)} 不退回。`);
    if (confirm(lines.join('\n'))) reportResult(perform((d) => cancelProjectAction(d, p.id) as any));
  };

  const renderScheduledCard = (r: Release) => {
    const artist = s.artists.find((a) => a.id === r.artistId) ?? s.alumni.find((a) => a.id === r.artistId);
    const typeLabel = releasePlanTypeLabel(r, s);
    const launchAbs = r.scheduledLaunchAbsWeek ?? r.releaseAbsWeek;
    const weeksLeft = launchAbs - s.date.absWeek;
    const pricesTxt = r.formats.map((f) => `${FORMAT_MAP[f]?.short ?? f} ${fmtPrice(actualPrice(r, f, suggestedUnitPrice(f, r.releaseYear, r.certMult ?? 1)))}`).join(' / ');
    const hasOv = Array.isArray(r.overseasRegions);
    return (
      <div key={r.id} className="card" style={{ marginBottom: 10 }}>
        <div className="row top" style={{ gap: 12 }}>
          <CoverArt cover={r.cover} title={r.title} artist={artist?.name} size={64} />
          <div className="grow">
            <div className="row wrap" style={{ gap: 6 }}>
              <span className="artist-name" style={{ fontSize: 16 }}>{r.title}</span>
              <span className="chip gold">⏳ 已定档 · {typeLabel}</span>
              <span className="chip">{weeksLeft <= 0 ? '下次推进周正式上线' : `第 ${weeksLeft} 周后上线`}</span>
              {r.webStore && <span className="chip green">官网 D2C</span>}
              {r.signedEdition && <span className="chip green">签名版</span>}
              {r.limitedEdition && <span className="chip green">限量编号版</span>}
              {r.plannedMvs?.length ? <span className="chip purple">🎬 预拍 MV ×{r.plannedMvs.length}</span> : null}
            </div>
            <div className="row wrap" style={{ gap: 6, marginTop: 5 }}>
              {artist && <span className="row" style={{ gap: 4 }}><Avatar look={artist.look} size={20} /><span className="small">{artist.name}</span></span>}
              <span className="chip">{GENRE_MAP[r.genre]?.name ?? r.genre}</span>
              <span className="chip">定价：{pricesTxt || '—'}</span>
              <span className="chip">🇺🇸 美国本土{hasOv ? ((r.overseasRegions ?? []).length > 0 ? ` + ${(r.overseasRegions ?? []).length} 个海外地区` : '（无海外）') : ' + 全部海外'}</span>
            </div>
            <div className="tiny muted" style={{ marginTop: 4 }}>🔒 发行方案（定价 / 格式 / 版本配置 / 发行地区）已在企划里确定；<b>正式上线前</b>还能点「查看 / 调整方案」修改，<b>上线后立即锁定不可改价</b>。</div>
            <div className="row wrap" style={{ gap: 6, marginTop: 8 }}>
              <button className="btn tiny" onClick={() => openModal({ type: 'releaseDetail', releaseId: r.id })}>📋 查看 / 调整方案（上线前）</button>
              <button className="btn tiny ghost" title="撤回未上线的定档发行方案（已投入费用不退回；关联企划回到待发行可重新筹备）" onClick={() => { if (confirm(`取消已定档企划《${r.title}》？\n未上线的发行方案会撤回（关联企划回到待发行，可重新改定价后再筹备）；已投入费用不退回。`)) reportResult(perform((d) => cancelScheduledReleaseAction(d, r.id) as any)); }}>🗑️ 取消定档企划</button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderProjectCard = (p: Project) => {
    const artist = s.artists.find((a) => a.id === p.artistId);
    const producer = s.producers.find((x) => x.id === p.producerId);
    const q = p.tracks.length ? projectQualitySummary(p) : null;
    const done = isProjReleased(p);
    const lead = pickLeadTrack(p);
    const collectionEmpty = !!p.collection && p.tracks.length === 0;
    const epTypeLabel = p.type === 'ep' ? 'EP' : '专辑';
    const primaryRel = primaryRelOf(p);
    const mainRel = p.type === 'single' ? primaryRel : undefined;
    const collectedAlbum = p.type === 'single' && mainRel ? collectedSingleAlbum(s, mainRel.id) : undefined;
    const canCollectReleased = done && p.type === 'single' && !!mainRel && mainRel.launched && (!mainRel.singleRole || mainRel.singleRole === 'standalone') && !collectedAlbum;
    const unsingled = p.type !== 'single' ? unsingledTracks(s, p) : [];
    const albumPromoReady = !!primaryRel && albumPromoProject(s, primaryRel)?.id === p.id;
    const cancelInfo = projectCancelInfo(s, p);
    // r57：同一艺人可同时排多个企划——队首「录制中」，其余「⏳ 排队中 · 第 n/total 位」
    const qInfo = p.status === 'recording' ? projectQueueInfo(s, p.id) : null;
    const queued = !!qInfo && qInfo.total > 1 && !qInfo.active;
    const statusLabel = p.status === 'recording'
      ? (queued ? `⏳ 排队中 · 第 ${qInfo!.position}/${qInfo!.total} 位` : (p.openEnded ? `录制中 · ${p.progress >= 100 ? '可完成' : `基础周期剩 ${p.weeksLeft} 周`} · 已录 ${p.tracks.length} 首` : `录制中 · 剩 ${p.weeksLeft} 周`))
      : done ? '已发行' : p.status === 'finished' ? (collectionEmpty ? '待收歌 · 未发行' : '已完成 · 待发行') : '已取消';
    return (
      <div className={p.status === 'recording' ? 'card' : 'card'} style={{ marginBottom: 12 }}>
        <div className="row top" style={{ gap: 12 }}>
          <CoverArt cover={p.cover} title={p.title} artist={artist?.name} size={84} />
          <div className="grow">
            <div className="row wrap" style={{ gap: 6 }}>
              <span className="artist-name" style={{ fontSize: 17 }}>{p.title}</span>
              {p.collection ? <span className="chip purple">🎼 {projTypeLabel(p)}合集</span> : <span className="chip red">{projTypeLabel(p)}</span>}
              {(!p.collection || p.tracks.length > 0) && projectGenres(p).map((g) => <span key={g} className={`chip ${g !== p.genre ? 'blue' : ''}`}>{GENRE_MAP[g]?.name}</span>)}
              {(!p.collection || p.tracks.length > 0) && projectGenres(p).length > 1 && <span className="chip purple">多曲风 ×{projectGenres(p).length}</span>}
              {p.variant !== 'remix' && !p.collection && p.theme && <span className="chip">{(p.themes?.length ? p.themes : [p.theme]).join(' × ')}主题{projectThemesOf(p).some((t) => THEME_MAP[t]?.holiday) ? ' 🎄' : ''}{p.themes && p.themes.length > 1 ? ` ×${p.themes.length}` : ''}</span>}
              {p.variant === 'remix' && <span className="chip">🎛️ 合作 DJ {p.djIds?.length ?? 0} 位 · 不设主题</span>}
              <span className={`chip ${p.status === 'recording' ? (queued ? 'gold' : 'blue') : done ? 'gold' : p.status === 'finished' ? 'green' : ''}`}>{statusLabel}</span>
              {p.mastered && <span className="chip gold">✨ 已精修母带</span>}
              {p.makeRemix && <span className="chip purple">🎛️ 含预录 Remix 版</span>}
              {p.producerIds && p.producerIds.length > 1 && <span className="chip blue">制作人 ×{p.producerIds.length}</span>}
              {p.explicitPlan && p.explicitPlan !== 'clean' && <span className="chip dark">{p.explicitPlan === 'explicit' ? '脏标 Explicit' : '双版本 Clean+Explicit'}</span>}
            </div>
            <div className="row wrap" style={{ gap: 6, marginTop: 5 }}>
              {artist && <span className="row" style={{ gap: 4 }}><Avatar look={artist.look} size={20} /><span className="small">{artist.name}</span></span>}
              {p.collection ? (
                <span className="small muted">合集企划：每首歌单独录制、单独计费（不自动录歌、无录制周成本）· 专辑至少 {ALBUM_MIN_TRACKS} 首，不足 {ALBUM_MIN_TRACKS} 首按 EP 判定 · 已收 {p.tracks.length}/{COLLECTION_ALBUM_MAX_TRACKS} 首（当前 {epTypeLabel}）· 收进后整体筹备发行</span>
              ) : (
                <span className="small muted">制作人 {projectProducersLabel(s, p)}（{producer?.title ?? '—'}）· {STUDIO_TIERS[p.studioTier]?.name} · {APPROACH_MAP[p.approach]?.name}{p.ghostWriter ? ' · 🕶️ 枪手代写' : ''}</span>
              )}
            </div>
            {p.status === 'recording' && queued && qInfo ? (
              <div style={{ marginTop: 8 }}>
                <div className="tiny" style={{ color: 'var(--warn-text)' }}>⏳ <b>排队中（第 {qInfo.position}/{qInfo.total} 位）</b>：等《{qInfo.prevTitle ?? qInfo.activeTitle}》录完后自动开始录制（同一艺人的企划按创建顺序逐个录制）。排队期间不产生周成本、不消耗体力；启动时已支付的前期制作费 {fmtMoney(p.totalCost)} 不退。</div>
              </div>
            ) : p.status === 'recording' ? (
              <div style={{ marginTop: 8 }}>
                <div className="row between small"><span>录制进度 {Math.round(p.progress)}%{p.openEnded ? ` · 已录 ${p.tracks.length} 首（不预设曲目数）` : ''}</span><span className="muted">已投入 {fmtMoney(p.totalCost)} · 每周 {fmtMoney(projectWeeklyBill(p))}{p.openEnded && p.tracks.length > 1 ? `（含曲目递增 +${Math.round((projectWeeklyBill(p) / Math.max(1, p.weeklyCost) - 1) * 100)}%）` : ''}</span></div>
                <div className="bar" style={{ marginTop: 4 }}><i style={{ width: `${Math.min(100, p.progress)}%` }} /></div>
                {p.openEnded && <div className="tiny muted" style={{ marginTop: 3 }}>🎼 旧式开放录制企划：开工已录 1 首，之后每周自动录出 1 首新歌；可随时「收歌/加录」，录到满意点「✅ 完成录制」。</div>}
                {p.type === 'single' && <div className="tiny muted" style={{ marginTop: 3 }}>🎙️ 这首歌单独录制中，完成后进入「✅ 待发行」，由你决定：💿 发单曲、📀 收进专辑，或 🗄️ 不需要就放入曲库。</div>}
              </div>
            ) : (
              <div className="row wrap" style={{ gap: 6, marginTop: 7 }}>
                {q && <span className="chip">平均质量 {q.avgQ}</span>}
                {q && <span className="chip">平均抓耳 {q.avgH}</span>}
                {p.cohesion != null && !collectionEmpty && <span className="chip">整体性 {Math.round(p.cohesion)}</span>}
                <span className="chip">{p.collection ? `已收 ${p.tracks.length}/${COLLECTION_ALBUM_MAX_TRACKS} 首` : `曲目 ${p.trackCount} 首`}</span>
                {(p.preHype > 0 || (p.funnel ?? 0) > 0) && (() => {
                  const f = Math.min(1, Math.max(0, p.funnel ?? 0)), ph = Math.max(0, p.preHype);
                  const firstBoost = ((1 + 0.5 * f) * (1 + Math.min(0.25, ph * 0.008)) - 1) * 100;
                  return <span className="chip gold" title={`先行曲蓄水 funnel ${Math.round(f * 100)}%、先行预热 ${Math.round(ph)} → 专辑首周销量加成约 +${firstBoost.toFixed(0)}%（funnel 之后每周 ×0.95 衰减，同时作用于专辑早期销量与流媒体）`}>先行蓄水 {Math.round(f * 100)}% · 预热 {Math.round(ph)}</span>;
                })()}
                <span className="chip">总投入 {fmtMoney(p.totalCost)}</span>
                {p.eraPlan && (p.eraPlan.singles.length + p.eraPlan.specials.length + (p.eraPlan.albumTargetAbsWeek != null ? 1 : 0)) > 0 && <span className="chip purple">📅 回归企划已排期</span>}
              </div>
            )}
            {(p.tracks.length > 0 || p.bundledRemix) && (
              <div className="row wrap" style={{ gap: 4, marginTop: 8 }}>
                {p.tracks.slice(0, p.collection ? p.tracks.length : 12).map((t) => {
                  const trRel = p.type !== 'single' ? trackSingleRelease(s, p, t) : undefined;
                  return (
                    <span key={t.id} className={`chip ${t.fromReleaseId || trRel ? 'gold' : ''}`} title={t.note} style={{ fontSize: 11 }}>
                      {t.trackNo}. {t.title}{p.collection ? ` · ${GENRE_MAP[t.genre ?? p.genre]?.name ?? ''} · 质 ${t.quality} / 钩 ${t.hook}` : ''}{t.filler ? (t.fillerUnlocked ? (t.fillerReworked ? ' · 🎛️ filler 已回炉' : ' · 🔥 filler 翻红') : ' · 🎼 filler') : t.fromReleaseId ? ' · 📼旧作新收' : (trRel ? (trRel.launched ? ' · 已打单' : ' · 单曲已定档') : '')}
                    </span>
                  );
                })}
                {p.tracks.length > 12 && <span className="chip" style={{ fontSize: 11 }}>… 共 {p.tracks.length} 首（见制作日志）</span>}
                {p.bundledRemix && <span className="chip purple" style={{ fontSize: 11 }} title={p.bundledRemix.note}>🎛️ 预录 Remix：{p.bundledRemix.title} · 质 {p.bundledRemix.quality} / 钩 {p.bundledRemix.hook}</span>}
              </div>
            )}
            {collectionEmpty && p.status === 'finished' && !p.releaseId && (
              <div className="tiny muted" style={{ marginTop: 8 }}>这张{epTypeLabel}还没有歌曲：点下方「🎼 收进歌曲 / 已发单曲 / 曲库」把已录好的歌曲收进来，或先点右上角「🎙️ 录一首新歌」录好再收进来。专辑至少 {ALBUM_MIN_TRACKS} 首，不足 {ALBUM_MIN_TRACKS} 首自动按 EP 判定。</div>
            )}
            <div className="row wrap" style={{ gap: 6, marginTop: 10 }}>
              {p.tracks.length > 0 && <button className="btn tiny" onClick={() => setLogId(p.id)}>📖 制作日志与曲目</button>}
              {p.type !== 'single' && !p.variant && !p.collection && (p.status === 'finished' || (p.status === 'recording' && !queued)) && !p.releaseId && (
                <button className="btn tiny teal" onClick={() => setCollectId(p.id)} title="旧式专辑企划：新录一首或把已发行的独立单曲收进专辑（新流程请用「🎙️ 录一首新歌」+「📀 收进专辑」）">🎼 收歌/加录（{p.tracks.length} 首）</button>
              )}
              {p.type !== 'single' && !p.variant && p.status === 'finished' && !p.releaseId && p.tracks.length < COLLECTION_ALBUM_MAX_TRACKS && (
                <button className="btn tiny" onClick={() => setFillerId(p.id)} title="r69：量产 filler——外包写歌营批量补录非主打曲目，立刻完成、便宜；普通产出偏低但不能打单，每首有概率出彩成 gem 好歌（免计 fillerRatio、更容易翻红）">🎼 量产 filler</button>
              )}
              {p.collection && p.status === 'finished' && !p.releaseId && (
                <>
                  <button className="btn tiny teal" onClick={() => setShelfId(p.id)} title="把「待发行」里已录好的歌曲、已发行的独立单曲（旧作新收）、或艺人曲库里的歌曲收进这张专辑 / EP">🎼 收进歌曲 / 已发单曲 / 曲库（{p.tracks.length} 首）</button>
                  <button className="btn tiny ghost" onClick={() => { const nt = window.prompt('输入新的专辑名', p.title); if (nt != null && nt.trim() && nt.trim() !== p.title) reportResult(perform((d) => renameAlbumCollectionAction(d, p.id, nt.trim()))); }}>✏️ 改专辑名</button>
                </>
              )}
              {p.status === 'recording' && (
                <>
                  {p.openEnded && !queued && <button className="btn tiny primary" disabled={p.tracks.length === 0} title="当前已录曲目即为专辑曲目，不再自动生成更多歌；完成后可精修母带并筹备发行" onClick={() => { if (confirm(`完成《${p.title}》的录制？\n当前已录 ${p.tracks.length} 首曲目将作为最终曲目。完成后仍可在发行前继续收歌/加录。`)) reportResult(perform((d) => finishProjectAction(d, p.id))); }}>✅ 完成录制（当前 {p.tracks.length} 首）</button>}
                  {p.tracks.length === 0 && <button className="btn tiny" onClick={() => setLogId(p.id)}>查看日志</button>}
                  <button className="btn tiny ghost" title={queued ? '取消排队中的企划（已投入费用不退回；后面的企划会自动补位）' : '取消录制中的企划（已投入费用不退回；企划会标为已取消并保留日志，排队中的下一个企划会自动接上）'} onClick={() => doCancelProject(p)}>🗑️ 取消企划</button>
                </>
              )}
              {p.status === 'finished' && !done && (
                <>
                  {!p.mastered && p.tracks.length > 0 && <button className="btn tiny teal" title="全部曲目质量 +4、整体性 +3" onClick={() => reportResult(perform((d) => masterProjectAction(d, p.id)))}>✨ 精修母带（{fmtMoney(masterCost(p))}）</button>}
                  {p.type === 'single' ? (
                    <>
                      <button className="btn tiny primary" disabled={!!(p.tracks[0] && isTrackSingled(s, p, p.tracks[0]))} title="把这首歌直接作为单曲发行（筹备发行向导）" onClick={() => openModal({ type: 'releaseWizard', projectId: p.id, kind: 'single', trackId: p.tracks[0]?.id })}>{p.tracks[0] && isTrackSingled(s, p, p.tracks[0]) ? '已筹备发行' : '💿 发单曲（筹备单曲发行）'}</button>
                      <button className="btn tiny teal" title="把这首歌收进某张已有专辑 / EP 企划，或新建一张专辑并收进来（歌曲保留自己的曲风/主题/制作人/质量）" onClick={() => setAlbumPicker({ songId: p.id })}>📀 收进专辑…</button>
                      <button className="btn tiny ghost" title="这张 era 用不上 / 不想要这首歌：放入艺人曲库留待以后用（可再收进专辑或精选集）" onClick={() => { if (confirm(`把已录歌曲《${p.title}》放入 ${artist?.name ?? '艺人'} 的曲库？\n放入后不会丢：可在专辑企划里「从曲库收歌」重新收进专辑（重制排期费），也可用于精选集 / 厂牌合辑。`)) reportResult(perform((d) => moveRecordedSongToVaultAction(d, p.id) as any)); }}>🗄️ 放入曲库</button>
                    </>
                  ) : (
                    <button className="btn tiny primary" disabled={!!p.releaseId || collectionEmpty} title={collectionEmpty ? `${epTypeLabel}里还没有歌曲：先收进已录歌曲 / 已发单曲 / 曲库歌曲再筹备发行` : `筹备${epTypeLabel}发行（可在向导里选择整体发行，或先从${epTypeLabel}里挑一首作为先行单曲）`} onClick={() => openModal({ type: 'releaseWizard', projectId: p.id, kind: 'album' })}>{collectionEmpty ? '先收进歌曲再筹备发行' : (p.variant === 'live' ? (p.releaseId ? '现场专辑已发行' : '🎤 现场专辑 · 直接筹备发行') : p.variant === 'remix' ? (p.releaseId ? '混音专辑已发行' : '🎛️ 筹备混音专辑发行') : (p.releaseId ? `${epTypeLabel}已发行` : `💿 筹备${epTypeLabel}发行（可先发先行曲）`))}</button>
                  )}
                  {cancelInfo.ok && <button className="btn tiny ghost" title="取消这个未发行的企划（已投入费用不退回；合集企划的未发行歌曲会退回「待发行」池）" onClick={() => doCancelProject(p)}>🗑️ 取消企划</button>}
                </>
              )}
              {done && p.type === 'single' && mainRel && (
                collectedAlbum
                  ? <span className="chip purple">📀 已收进《{collectedAlbum.title}》</span>
                  : canCollectReleased
                    ? <button className="btn tiny teal" title="已发行的独立单曲也能「旧作新收」进专辑 / EP 企划（原单曲的发行记录与榜单保留，专辑发行时带动旧单曲回温）" onClick={() => setAlbumPicker({ songId: null, releaseId: mainRel.id })}>📀 收进专辑…</button>
                    : (!mainRel.launched && (!mainRel.singleRole || mainRel.singleRole === 'standalone')) ? <span className="tiny muted">⏳ 单曲定档中：正式上线后可「旧作新收」进专辑</span> : null
              )}
              {done && cancelInfo.ok && <button className="btn tiny ghost" title="未正式上线的定档方案可撤回并取消企划" onClick={() => doCancelProject(p)}>🗑️ 取消企划（撤回定档）</button>}
              {albumPromoReady && (
                unsingled.length > 0
                  ? <button className="btn tiny primary" title={`从已发行的《${p.title}》里选曲发后续单曲（还剩 ${unsingled.length} 首未打单）：每首歌只能打单一次，后续单曲上线当周带动专辑热度 +6、3 周销量 +12%、企划蓄水 funnel +3.5%，在榜期间还会持续为专辑引流`} onClick={() => openModal({ type: 'releaseWizard', projectId: p.id, kind: 'single', trackId: unsingled[0].id })}>🎵 选曲打单（后续单曲 · 剩 {unsingled.length} 首）</button>
                  : <span className="chip" style={{ fontSize: 11 }}>🎵 全部曲目已打单</span>
              )}
              {p.status !== 'abandoned' && <button className="btn tiny" title="修改这张企划的专辑/单曲封面（发行前也能改；实时生效，并同步到已定档/已发行的对应作品）" onClick={() => setCoverId(coverId === p.id ? null : p.id)}>🎨 改封面</button>}
              {primaryRel && <button className="btn tiny" title="打开发行档案：商业发售控制、渠道投放、特别企划、营销活动、电台拍台（单曲）与财务数据" onClick={() => openModal({ type: 'releaseDetail', releaseId: primaryRel.id })}>📂 发行档案</button>}
              {(p.status === 'recording' || p.status === 'finished' || (done && p.type !== 'single')) && p.variant !== 'live' && p.type !== 'single' && !p.collection && <button className="btn tiny" onClick={() => setEraId(p.id)}>📅 回归企划（排期/宣传节点/巡演）</button>}
              {p.variant === 'live' && <span className="chip gold">🎤 现场专辑不打单 · 直接筹备发行</span>}
              {p.status === 'finished' && needsRelease(p) && lead && <span className="tiny muted">{p.type === 'single' ? `歌曲：《${lead.title}》` : `主打候选：《${lead.title}》`}（质 {lead.quality} / 钩 {lead.hook}）</span>}
            </div>
            {coverId === p.id && (
              <div className="card flat" style={{ marginTop: 8, padding: 10 }}>
                <div className="row between" style={{ marginBottom: 4 }}>
                  <b className="small">🎨 修改《{p.title}》封面（发行前/后同步生效）</b>
                  <button className="btn tiny ghost" onClick={() => setCoverId(null)}>收起</button>
                </div>
                <CoverDesigner cover={p.cover} onChange={(c) => { const r = perform((d) => updateProjectCoverAction(d, p.id, c)); if (r && r.ok === false) toast(r.error ?? '封面修改失败', 'bad'); }} title={p.title} artist={artist?.name} genre={p.genre} year={s.date.year} />
              </div>
            )}
          </div>
        </div>
        {p.notes.length > 0 && !done && (
          <div className="tiny muted" style={{ marginTop: 8, background: 'var(--card-2)', borderRadius: 8, padding: '6px 10px' }}>
            🗒️ 最新日志（第 {p.createdYear} 年）：{p.notes[p.notes.length - 1].text}
          </div>
        )}
      </div>
    );
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <h2>🎛️ 制作企划</h2>
          <div className="sub">所有作品都是企划：🎙️ 每首歌单独录制 → 录完在「待发行」决定 💿 发单曲 / 📀 收进专辑或 EP 企划 / 🗄️ 放入曲库（已发单曲可旧作新收；专辑至少 {ALBUM_MIN_TRACKS} 首否则按 EP 判定）→ 筹备发行时定好定价 / 格式 / 版本 / 地区并定档；精选集、厂牌合辑、特别版本、影像作品、现场 DVD 也都在右侧「🧩 企划工坊」按同样流程筹备。<b>发行前定价、上线后定价与版本锁定；未上线的企划与定档方案都可取消。</b></div>
        </div>
        <div className="grow" />
        <div className="row wrap studio-actions" style={{ gap: 6, alignItems: 'center' }}>
          <button className="btn pa-sec" disabled={ghArtists.length === 0} onClick={() => openModal({ type: 'compilation', kind: 'greatest', artistId: ghArtists[0]?.id })} title="精选集企划：选曲 → 发行方案（定价/格式/版本/地区）→ 定档（至少 8 首、距上张专辑 5 年；日本热卖但伤卖气；离队但母带归公司的艺人也可发）">📀 发精选集</button>
          <button className="btn pa-sec" disabled={s.artists.length < 2} onClick={() => openModal({ type: 'compilation', kind: 'label' })} title="厂牌合辑企划：选曲 → 发行方案（定价/格式/版本/地区）→ 定档（至少 2 位艺人、6–24 首，每两年一张）">🏢 发合辑</button>
          <button className="btn pa-album" disabled={s.artists.length === 0 || !anyRecordable} onClick={() => setAlbumPicker({ songId: null })} title={!anyRecordable && s.artists.length > 0 ? `⛔ ${recordBlockTitle}` : '新建空专辑 / EP 合集企划：把已单独录好的歌曲、已发行的独立单曲（旧作新收）或曲库歌曲收进来；专辑至少 8 首，不足 8 首自动按 EP 判定（不自动录歌、无录制周成本、不收费）'}>📀 新建专辑 / EP</button>
          <button className="btn primary big pa-primary" disabled={s.artists.length === 0 || !anyRecordable} onClick={() => setWizardArtist(recordable[0]?.id)} title={s.artists.length === 0 ? '请先签约艺人' : !anyRecordable ? `⛔ ${recordBlockTitle}` : '每首歌单独录制：选流派、主题、制作人、录音棚、脏标与封面，录完再决定发单曲 / 收进专辑 / 放入曲库'}>🎙️ 录一首新歌</button>
        </div>
      </div>
      {s.artists.length > 0 && !anyRecordable && (
        <div className="notice warn small" style={{ marginBottom: 10 }}>⛔ <b>当前没有可以开启录音企划的艺人：</b>{recordBlockTitle} 仍可安排巡演、现场演出、商务通告等非录音活动；合约问题可到「艺人档案 → 合约」续签或谈判。</div>
      )}

      <div className="grid" style={{ gridTemplateColumns: '1fr 320px', gap: 14 }}>
        <div className="col">
          <Tabs value={filter} onChange={(v) => setFilter(v as any)} tabs={[
            { id: 'active', label: `🎚️ 录制 / 排队 (${recording.length})` }, { id: 'finished', label: `✅ 待发行 (${finished.length + scheduledReleases.length})` },
            { id: 'released', label: `📀 已发行 (${released.length})` }, { id: 'all', label: `全部 (${s.projects.length})` },
          ]} />
          {filter === 'active' && recording.length > 0 && (() => {
            const queues = Array.from(new Set(recording.map((p) => p.artistId))).map((aid) => ({ aid, q: recordingQueueOf(s, aid) })).filter((x) => x.q.length > 0);
            const waiting = queues.reduce((t, x) => t + Math.max(0, x.q.length - 1), 0);
            return (
              <div className="tiny muted" style={{ marginBottom: 8 }}>
                🎙️ 正在录制 <b>{queues.length}</b> 位艺人（队首共 {queues.length} 个企划）· ⏳ 排队中 <b>{waiting}</b> 个企划 —— 同一艺人可同时排多个企划（最多 {RECORDING_QUEUE_MAX} 个），按创建顺序逐个录制：前一个完成或取消后，下一个自动开录。
              </div>
            );
          })()}
          {filter === 'finished' ? (
            <>
              <div className="section-label" style={{ marginTop: 0 }}>📅 已定档待上线企划（{scheduledReleases.length} 个）<span className="tiny muted" style={{ fontWeight: 400, textTransform: 'none', letterSpacing: 0 }}> · 所有作品（单曲 / 专辑 / 精选集 / 特别版本 / 影像作品 / 现场 DVD…）都在发行前定好定价与版本方案，上线后锁定</span></div>
              {scheduledReleases.length === 0 && <div className="empty" style={{ marginBottom: 14 }}>还没有已定档的发行方案：录完歌或建好专辑后点「筹备发行」定好定价 / 格式 / 版本 / 地区；精选集、厂牌合辑、特别版本、影像作品（MV 合集 / 纪录片 / 现场精选）、巡演现场 DVD 从右侧「🧩 企划工坊」筹备——它们同样会在这里显示为已定档企划。</div>}
              {scheduledReleases.map(renderScheduledCard)}
              <div className="section-label" style={{ marginTop: 14 }}>🎙️ 已录完的歌曲（{finishedSongs.length} 首）<span className="tiny muted" style={{ fontWeight: 400, textTransform: 'none', letterSpacing: 0 }}> · 逐首决定去向：💿 发单曲 / 📀 收进专辑 / 🗄️ 放入曲库</span></div>
              {finishedSongs.length === 0 && <div className="empty">还没有等待决定的已录歌曲：点右上角「🎙️ 录一首新歌」去录一首；录完后在这里决定发单曲、收进专辑或放入曲库。</div>}
              {finishedSongs.map((p) => <React.Fragment key={p.id}>{renderProjectCard(p)}</React.Fragment>)}
              <div className="section-label" style={{ marginTop: 14 }}>📀 专辑 / EP 企划（{finishedAlbums.length} 张）<span className="tiny muted" style={{ fontWeight: 400, textTransform: 'none', letterSpacing: 0 }}> · 把已录歌曲收进来，凑齐后整体筹备专辑发行</span></div>
              {finishedAlbums.length === 0 && <div className="empty">还没有专辑企划：点右上角「📀 新建专辑 / EP」，或在一首已录歌曲上点「📀 收进专辑…」新建并收进。</div>}
              {finishedAlbums.map((p) => <React.Fragment key={p.id}>{renderProjectCard(p)}</React.Fragment>)}
            </>
          ) : (
            list.length === 0 ? <div className="empty">{filter === 'active' ? (finished.length > 0 ? `目前没有正在录制的企划，但有 ${finished.length} 个已录歌曲 / 专辑企划等待决定去向——请点击上方「✅ 待发行」标签。` : '目前没有正在录制的企划。点击右上角「🎙️ 录一首新歌」开始制作音乐！') : filter === 'released' ? '还没有已发行的作品。' : '这个分类下还没有企划。'}</div>
            : list.map((p) => <React.Fragment key={p.id}>{renderProjectCard(p)}</React.Fragment>)
          )}
        </div>

        <div className="col">
          <div className="card flat" style={{ padding: 12 }}>
            <div className="card-title" style={{ fontSize: 14 }}>🧩 企划工坊 <span className="more">所有作品都是企划 · 发行前定价</span></div>
            <div className="tiny muted" style={{ marginBottom: 8 }}>不只是单曲和专辑——精选集、厂牌合辑、特别版本、影像作品（MV 合集 / 现场精选 / 纪录片）、巡演现场 DVD、豪华版混音单曲都是独立企划：先定内容与制作档位，再定发行定价 / 格式 / 版本 / 地区，提交后定档并统一显示在「待发行 → 已定档待上线企划」里。正式上线后定价与版本配置锁定。</div>
            <div className="grid g2" style={{ gap: 6 }}>
              <button className="btn tiny" disabled={ghArtists.length === 0} title="艺人精选集企划：选曲 → 发行定价方案 → 定档（含离队但母带归公司的艺人）" onClick={() => openModal({ type: 'compilation', kind: 'greatest', artistId: ghArtists[0]?.id })}>📀 艺人精选集</button>
              <button className="btn tiny" disabled={s.artists.length < 2} title="厂牌合辑企划：汇集旗下多位艺人已发行曲目 → 发行定价方案 → 定档" onClick={() => openModal({ type: 'compilation', kind: 'label' })}>🏢 厂牌合辑</button>
              <button className="btn tiny" title="豪华版 / 现场版 / 周年纪念版企划：选原专辑与版本 → 发行定价方案 → 定档" onClick={() => openModal({ type: 'edition' })}>✨ 特别版本企划</button>
              <button className="btn tiny" disabled={s.artists.length === 0} title="影像作品企划：MV 合集 / 现场精选 / 纪录片 → 制作档位与发行定价方案 → 定档" onClick={() => openModal({ type: 'videoWork', artistId: s.artists[0]?.id })}>📼 影像作品企划</button>
              <button className="btn tiny" title="巡演现场 DVD 企划：选已收官巡演的录制场 → 制作档位与发行定价方案 → 定档" onClick={() => openModal({ type: 'tourDvd' })}>🎥 现场 DVD 企划</button>
              <button className="btn tiny" disabled={s.artists.length === 0 || !anyRecordable} title={!anyRecordable && s.artists.length > 0 ? `⛔ ${recordBlockTitle}` : '混音专辑企划：重混艺人已发行旧作，走完整录制与筹备发行方案'} onClick={() => openModal({ type: 'newProject', variant: 'remix', artistId: recordable[0]?.id })}>🎛️ 混音专辑</button>
            </div>
          </div>
          <details className="card flat" style={{ padding: 12 }}>
            <summary style={{ cursor: 'pointer', fontFamily: 'var(--font-d)', fontWeight: 700, fontSize: 15 }}>🎚️ 制作人行情（{s.date.year} 年）<span className="tiny muted" style={{ fontWeight: 400, fontFamily: 'var(--font-b)' }}> · 点击展开 / 收起</span></summary>
            <div style={{ marginTop: 8 }}>
              {s.producers.map((p) => (
                <div key={p.id} className="list-row">
                  <div className="grow"><div className="row between"><b className="small">{p.name}</b><Stars n={p.skill} /></div><div className="tiny muted">{p.title} · 擅长：{p.genres?.map((g) => GENRE_MAP[g]?.name ?? g).join(' / ') || '全能'} · 费用倍率 ×{p.feeMult}</div></div>
                </div>
              ))}
              <div className="tiny muted" style={{ marginTop: 4 }}>制作人每季度更换；星级越高加成越大、费用越贵，擅长流派的加成 ×1.3。</div>
            </div>
          </details>
          <div className="card flat" style={{ padding: 12 }}>
            <div className="card-title" style={{ fontSize: 14 }}>🗄️ 艺人曲库 <span className="more">待定 / 不用的歌都存这里</span></div>
            {(() => {
              const vault = s.songVault ?? [];
              if (vault.length === 0) return <div className="tiny muted">曲库是空的。已录完但暂时不要的歌在「✅ 待发行」里点【🗄️ 放入曲库】；专辑里不合拍的歌可在制作日志点【移出到曲库】。之后可随时从曲库收进专辑，或用作精选集 / 厂牌合辑曲目。</div>;
              const artists = Array.from(new Set(vault.map((v) => v.artistId)));
              return (
                <>
                  {artists.map((aid) => {
                    const a = s.artists.find((x) => x.id === aid) ?? s.alumni.find((x) => x.id === aid);
                    const list = vault.filter((v) => v.artistId === aid);
                    return (
                      <div key={aid} style={{ marginBottom: 8 }}>
                        <div className="small b">{a?.name ?? '已离队艺人'} · {list.length} 首</div>
                        {list.slice(-8).reverse().map((v) => (
                          <div key={v.id} className="tiny" style={{ padding: '3px 0', borderBottom: '1px dashed var(--line)' }}>
                            <b>《{v.title}》</b> <span className="muted">{GENRE_MAP[v.genre]?.name} · 质 {v.quality} / 钩 {v.hook}</span>
                            <div className="muted">{v.fromProjectTitle ? `来自《${v.fromProjectTitle}》 · ` : ''}{v.year} 年入库</div>
                          </div>
                        ))}
                        {list.length > 8 && <div className="tiny muted">… 等共 {list.length} 首</div>}
                      </div>
                    );
                  })}
                  <div className="tiny muted" style={{ marginTop: 4 }}>在任意新版专辑企划点「🎼 收进歌曲 / 已发单曲 / 曲库」即可把曲库歌曲收回专辑；旧式企划用「收歌/加录」；发精选集（≥8 首）或厂牌合辑（≥6 首）时也可直接挑选曲库曲目。</div>
                </>
              );
            })()}
          </div>
          <div className="card flat" style={{ padding: 12 }}>
            <div className="card-title" style={{ fontSize: 14 }}>💡 制作要诀</div>
            <div className="small muted" style={{ lineHeight: 1.7 }}>
              <div>• <b>全品类企划化（r50）</b>：所有独立发行作品——单曲 / 专辑 / EP、精选集、厂牌合辑、特别版本、影像作品（MV 合集 / 现场精选 / 纪录片）、巡演现场 DVD、豪华版混音单曲——都是「企划」：先在企划里确定内容与「发行方案」（格式 / 定价 / 版本配置 / 渠道 / 发行地区 / MV 预拍预算），提交后定档并在「已定档待上线企划」里统一管理，上线前还能调整方案或取消定档；<b>正式上线后定价与版本配置锁定，不可再调价</b>（促销用特别企划里的打折与营销活动）。</div>
              <div>• <b>单曲先行（r49）</b>：每首歌在「🎙️ 录一首新歌」里单独录制；录完在「✅ 待发行」逐首决定：💿 发单曲、📀 收进专辑/EP 企划，或 🗄️ 不需要就放入曲库。已发行的独立单曲也能在已发行卡片点「📀 收进专辑…」或在专辑里「📼 旧作新收」（付母带重制与排期费，原单曲与榜单保留）。专辑合集/标准专辑至少 {ALBUM_MIN_TRACKS} 首，不足 {ALBUM_MIN_TRACKS} 首自动按 EP 判定；未发行的企划都能在卡片或制作日志里「🗑️ 取消企划」（合集取消时未发行歌曲退回待发行池）。</div>
              <div>• <b>流派混搭 & 主题多选（r69）</b>：制作企划时可把最多 3 个流派混搭（主流派权重 72% / 三流派 60/25/15，综合艺人亲和度、制作人匹配、主题契合与市场口味；融合创意 质 +1.2/钩 +0.6，三流派 +1.7/+0.9；每个额外流派整体性 -1.2），也可多选最多 3 个主题（任一主题与混搭流派契合即可触发契合 +4 质/+2 钩；每个额外契合主题再 +0.8/+0.4，不契合仅 +0.1 质；每个额外主题整体性 -0.8）。混搭流派会进入多市场选曲口味，旧存档单主题/单流派自动兼容。</div>
              <div>• <b>量产 filler（r61 / r69 可出好歌）</b>：未发行的专辑 / EP 卡片上有「🎼 量产 filler」——外包写歌营立刻批量补录非主打曲目（单次最多 8 首、上限 24 首，单价约 $2,400 起随曲目数递增）；普通产出仍偏低（中心约团队正常水准 85% / 82%），拉低均质与整体性；但 <b>r69 起不再把上限焊死在 72 / 68</b>——每首有 <b>{'8%–24%'}</b> 概率意外出彩成 gem 好歌（质量/抓耳 +4–12，最高 96 / 94，常见 80+），gem 不计入 fillerRatio 且更容易自然翻红。未扶正前<b>不能作为单曲（先行曲 / 后续打单曲）发行</b>；翻红或回炉后可解锁打单。适合补到 {ALBUM_MIN_TRACKS} 首升格专辑、加厚后半张或低成本抽 gem。</div>
              <div>• <b>制作方式</b>：稳扎稳打最稳；精细打磨 +6 质量、多 1 周；赶工省时省钱但质量 -8；实验突破波动大、成则口碑神作。</div>
              <div>• <b>枪手代写</b>：质量与抓耳大涨，但艺人掉快乐并累积包装依赖度，太高会被媒体爆料露馅。</div>
              <div>• <b>母带精修</b>：完成后花小钱让全部曲目 +4 质量、整体性 +3，性价比极高（专辑收完歌后再精修更划算）。</div>
              <div>• <b>专辑合集</b>：歌收进专辑后仍可在「筹备专辑发行」里先挑一首作为先行单曲，或直接整体发行；收满 {ALBUM_MIN_TRACKS} 首自动升为专辑、不足 {ALBUM_MIN_TRACKS} 首自动按 EP 判定；旧式专辑企划的回归企划（先行曲/后续单曲/宣传节点）仍可在旧存档里继续用。</div>
            </div>
          </div>
          <div className="card flat" style={{ padding: 12 }}>
            <div className="card-title" style={{ fontSize: 14 }}>🏷️ 今年当红流派</div>
            {(['pop', 'hiphop', 'rnb', 'rock', 'country', 'edm', 'latin', 'synthpop'] as const).map((g) => {
              const fit = genreFit(g, s.date.year);
              return <div key={g} className="bar-row" style={{ gridTemplateColumns: '70px 1fr 34px' }}><span className="lbl">{GENRE_MAP[g]?.name}</span><div className="bar thin"><i style={{ width: `${Math.min(100, fit * 80)}%` }} /></div><span className="val">{Math.round(fit * 100)}</span></div>;
            })}
          </div>
        </div>
      </div>

      {wizardArtist !== null && <ProjectWizardModal initialArtistId={wizardArtist} onClose={() => setWizardArtist(null)} />}
      {collectProject && <CollectSongsModal project={collectProject} onClose={() => setCollectId(null)} />}
      {logProject && <ProjectLogModal project={logProject} onClose={() => setLogId(null)} />}
      {eraProject && <EraPlanModal projectId={eraProject.id} onClose={() => setEraId(null)} />}
      {albumPicker && <AlbumPickerModal songId={albumPicker.songId} releaseId={albumPicker.releaseId ?? null} onClose={() => setAlbumPicker(null)} />}
      {shelfProject && shelfProject.collection && <ShelfPickerModal project={shelfProject} onClose={() => setShelfId(null)} />}
      {fillerId && <FillerBatchModal projectId={fillerId} onClose={() => setFillerId(null)} />}
    </div>
  );
}

function ProjectLogModal({ project, onClose }: { project: Project; onClose: () => void }) {
  const s = useStore((st) => st.state)!;
  const { openModal, perform } = useStore();
  const [featTrackId, setFeatTrackId] = useState<string | null>(null);
  const artist = s.artists.find((a) => a.id === project.artistId);
  const unsingled = unsingledTracks(s, project);
  const albumLaunched = project.type !== 'single' && project.variant !== 'live' && !!project.releaseId && s.releases.some((r) => r.id === project.releaseId && r.launched);
  const canVaultEdit = project.type !== 'single' && !project.variant && !project.releaseId && (project.status === 'recording' || project.status === 'finished');
  const canEditMeta = project.status !== 'abandoned';
  const canFeatEdit = !project.releaseId && project.status !== 'released';
  const cancelInfo = projectCancelInfo(s, project);
  const qInfo = project.status === 'recording' ? projectQueueInfo(s, project.id) : null;
  const queued = !!qInfo && qInfo.total > 1 && !qInfo.active;
  const featTrack = featTrackId ? project.tracks.find((t) => t.id === featTrackId) ?? null : null;
  const subParts = project.collection
    ? [artist?.name ?? '', `${projTypeLabel(project)}合集（每首歌单独录制后收入）`, `已收 ${project.tracks.length}/${COLLECTION_ALBUM_MAX_TRACKS} 首`]
    : [artist?.name ?? '', projTypeLabel(project), projectGenreMixOf(project).map((g) => GENRE_MAP[g]?.name ?? g).join(' × '), project.variant === 'remix' ? `合作 DJ ${(project.djIds ?? []).length} 位 · 不设主题` : `${projectThemesOf(project).join(' × ') || project.theme}主题`, `制作人 ${projectProducersLabel(s, project)}`];
  return (
    <>
    <Modal title={`📖 《${project.title}》制作日志与曲目`} sub={subParts.filter(Boolean).join(' · ')} icon="📖" size="xwide" onClose={onClose}
      footer={<>
        {project.status === 'recording' && project.openEnded && !queued && <button className="btn primary" disabled={project.tracks.length === 0} onClick={() => { if (confirm(`完成《${project.title}》的录制？当前已录 ${project.tracks.length} 首曲目将作为最终曲目；完成后仍可在发行前继续收歌/加录。`)) { reportResult(perform((d) => finishProjectAction(d, project.id))); onClose(); } }}>✅ 完成录制（当前 {project.tracks.length} 首）</button>}
        <div className="grow" />
        {albumLaunched && (unsingled.length > 0
          ? <button className="btn" title={`从已发行的专辑《${project.title}》里选曲发后续单曲（还剩 ${unsingled.length} 首未打单）`} onClick={() => { onClose(); openModal({ type: 'releaseWizard', projectId: project.id, kind: 'single', trackId: unsingled[0].id }); }}>🎵 选曲打后续单曲（剩 {unsingled.length} 首）</button>
          : <span className="chip">🎵 全部曲目已打单</span>)}
        {project.status !== 'abandoned' && cancelInfo.ok && <button className="btn ghost" title="取消企划（已正式上线的作品不可取消；合集取消时未发行歌曲退回「待发行」池）" onClick={() => { const lines = [`确定取消企划《${project.title}》吗？`]; if (cancelInfo.restoresSongs) lines.push(`${cancelInfo.restoresSongs} 首未发行歌曲会退回「待发行」池，可重新决定去向。`); if (cancelInfo.dropsRolledSingles) lines.push(`${cancelInfo.dropsRolledSingles} 首「旧作新收」副本会随专辑移除（原独立单曲与榜单不受影响）。`); if (cancelInfo.pendingLaunch) lines.push('未正式上线的定档发行方案会被撤回。'); lines.push(`已投入的 ${fmtMoney(project.totalCost)} 不退回。`); if (confirm(lines.join('\n'))) { reportResult(perform((d) => cancelProjectAction(d, project.id) as any)); onClose(); } }}>🗑️ 取消企划</button>}
        {project.status === 'finished' && (project.type === 'single' ? !(project.tracks[0] && isTrackSingled(s, project, project.tracks[0])) : !project.releaseId) ? <button className="btn primary" disabled={!!project.collection && project.tracks.length === 0} title={project.collection && project.tracks.length === 0 ? '专辑里还没有歌曲：先在专辑卡片「收进歌曲 / 已发单曲 / 曲库」收歌' : ''} onClick={() => { onClose(); openModal({ type: 'releaseWizard', projectId: project.id, kind: project.type === 'single' ? 'single' : 'album', trackId: project.tracks[0]?.id }); }}>去筹备发行 →</button> : null}
      </>}>
      <div className="grid" style={{ gridTemplateColumns: '1fr 1.25fr', gap: 14 }}>
        <div>
          <div className="section-label" style={{ marginTop: 0 }}>制作日志</div>
          <div className="col" style={{ gap: 6, maxHeight: 440, overflowY: 'auto' }}>
            {project.notes.slice().reverse().map((n, i) => (
              <div key={i} className="notice small" style={{ padding: '7px 10px' }}>
                <span className="tiny muted" style={{ marginRight: 6 }}>{n.year} 年第 {n.week} 周</span>{n.text}
              </div>
            ))}
            {project.notes.length === 0 && <div className="empty">暂无日志。</div>}
          </div>
          <div className="notice" style={{ marginTop: 10 }}>
            <div className="kv">
              <span className="k">企划状态</span><span className="v">{project.status === 'recording' ? (queued ? `⏳ 排队中 · 第 ${qInfo!.position}/${qInfo!.total} 位（等《${qInfo!.prevTitle ?? qInfo!.activeTitle}》录完后自动开始）` : (project.openEnded ? `录制中 · 已录 ${project.tracks.length} 首（不预设曲目数）` : '录制中')) : project.status === 'finished' ? '已完成' : project.status === 'released' ? '已发行' : '已取消'}</span>
              <span className="k">开工 / 完成</span><span className="v">{project.createdYear} 年 · 基础工期 {project.weeksTotal} 周{project.openEnded ? '（开放录制）' : ''}</span>
              <span className="k">录音棚 / 方式</span><span className="v">{STUDIO_TIERS[project.studioTier]?.name} · {APPROACH_MAP[project.approach]?.name}</span>
              <span className="k">脏标尺度</span><span className="v">{project.explicitPlan === 'explicit' ? '脏标 Explicit' : project.explicitPlan === 'both' ? '双版本' : '洁净版'}</span>
              <span className="k">枪手 / 母带精修</span><span className="v">{project.ghostWriter ? '是' : '否'} / {project.mastered ? '已精修' : '未精修'}</span>
              <span className="k">整体性</span><span className="v">{project.cohesion ?? '—'}</span>
              <span className="k">总投入</span><span className="v">{fmtMoney(project.totalCost)}</span>
              {project.status === 'recording' && !queued && <><span className="k">当前每周成本</span><span className="v">{fmtMoney(projectWeeklyBill(project))}</span></>}
              {project.status === 'recording' && queued && <><span className="k">排队期间成本</span><span className="v">$0 / 周（轮到后 {fmtMoney(projectWeeklyBill(project))} / 周）</span></>}
            </div>
          </div>
        </div>
        <div>
          <div className="section-label" style={{ marginTop: 0 }}>曲目列表（{project.tracks.length} 首{project.bundledRemix ? ' + 预录 Remix 1 首' : ''} · 可打单未发行 {unsingled.length} 首{canEditMeta ? ' · 可改名 / 安排 Feat.' : ''}{canVaultEdit ? ' / 移出到曲库' : ''}）</div>
          {project.tracks.length === 0 ? <div className="empty">{project.collection ? '这张专辑还没有歌曲：关闭日志后在专辑卡片点「🎼 收进歌曲 / 已发单曲 / 曲库」把已录好的歌曲收进来。' : project.status === 'recording' && project.openEnded ? '还没有录下曲目。' : '企划完成后生成曲目。'}{project.status === 'recording' && !project.openEnded ? `预计还需 ${project.weeksLeft} 周。` : ''}</div> : (
            <div style={{ overflowX: 'auto', maxHeight: 470, overflowY: 'auto' }}>
            <table className="plain">
              <thead><tr><th>#</th><th>曲名 / Feat.</th><th>曲风 / 制作人</th><th className="right">质 / 钩 / 时长</th><th>火花</th><th>备注</th>{(canVaultEdit || canEditMeta) && <th>操作</th>}</tr></thead>
              <tbody>
                {project.tracks.map((t) => {
                  const tg = trackGenreOf(project, t);
                  const tMix = trackGenreMixOf(project, t);
                  const outRel = trackSingleRelease(s, project, t);
                  const isSingleOut = isTrackSingled(s, project, t);
                  return (
                    <tr key={t.id}>
                      <td>{t.trackNo}</td>
                      <td>
                        <b>{t.title}</b>
                        {t.feat && <span className="chip purple" style={{ marginLeft: 4, fontSize: 10 }}>🤝 Feat. {t.feat.name}</span>}
                        {t.filler ? (t.fillerUnlocked ? <span className="chip gold" style={{ marginLeft: 4 }} title="r62：已通过翻红 / 回炉重制解锁单曲发行资格；不再计入 fillerRatio">🔥 {t.fillerReworked ? '已回炉' : '翻红'} · 可打单</span> : (t.fillerGem ? <span className="chip gold" style={{ marginLeft: 4 }} title="r69 量产 filler 的 gem 好歌：意外有记忆点，不计入 fillerRatio，更容易自然翻红；未扶正前仍不可打单">✨ filler gem · 不可打单</span> : <span className="chip" style={{ marginLeft: 4 }} title="r61/r69 量产 filler：外包批量补录的非主打曲目；发行后可能自然翻红，或付费回炉重制解锁单曲资格">🎼 filler · 不可打单</span>)) : t.fromReleaseId ? <span className="chip gold" style={{ marginLeft: 4 }}>📼 旧作新收（已发单曲）</span> : isSingleOut ? <span className={`chip ${outRel?.launched ? 'red' : 'gold'}`} style={{ marginLeft: 4 }}>{outRel && !outRel.launched ? '单曲已定档 · 待上线' : '已打单'}</span> : null}
                      </td>
                      <td className="tiny"><span className={`chip ${tg !== project.genre ? 'blue' : ''}`} style={{ fontSize: 10, padding: '0 5px' }} title={tMix.length > 1 ? `流派混搭：${tMix.map((g) => GENRE_MAP[g]?.name ?? g).join(' × ')}` : undefined}>{tMix.map((g) => GENRE_MAP[g]?.name ?? g).join(' × ')}</span><div className="muted" style={{ marginTop: 2 }}>{t.producerName ?? s.producers.find((x) => x.id === (t.producerId ?? project.producerId))?.name ?? '—'}</div></td>
                      <td className="right mono">{t.quality} / {t.hook}<div className="tiny muted" style={{ fontWeight: 400 }}>{Math.floor(t.durationSec / 60)}:{String(t.durationSec % 60).padStart(2, '0')}</div></td>
                      <td>{t.spark ? <span className={`chip ${t.sparkTier && t.sparkTier >= 2 ? 'gold' : t.sparkTier === -1 ? 'red' : t.sparkTier === 1 ? 'green' : ''}`} style={{ fontSize: 10 }}>{sparkIcon(t.sparkTier)} {t.spark}</span> : <span className="tiny muted">—</span>}</td>
                      <td className="tiny muted" style={{ minWidth: 150, maxWidth: 260 }}>{t.note}</td>
                      {(canVaultEdit || canEditMeta) && (
                        <td style={{ minWidth: 120 }}>
                          <div className="col" style={{ gap: 4 }}>
                            {albumLaunched && !isSingleOut && (!t.filler || t.fillerUnlocked) && <button className="btn tiny primary" title={`从已发行的《${project.title}》里选《${t.title}》发后续单曲（筹备发行方案）`} onClick={() => { onClose(); openModal({ type: 'releaseWizard', projectId: project.id, kind: 'single', trackId: t.id, lockTrack: true }); }}>🎵 以此曲打单</button>}
                            {canEditMeta && <button className="btn tiny ghost" title="自己修改曲目名（已作为单曲发行的曲目会同步改名）" onClick={() => { const nt = window.prompt(`输入《${t.title}》的新曲名`, t.title); if (nt != null && nt.trim() && nt.trim() !== t.title) reportResult(perform((d) => renameTrackAction(d, project.id, t.id, nt.trim()) as any)); }}>✏️ 改名</button>}
                            {canFeatEdit && !isSingleOut && <button className="btn tiny" title="选择哪些歌与旗下/外援歌手 Feat. 合唱（未发行前可安排）" onClick={() => setFeatTrackId(t.id)}>🤝 {t.feat ? '换 Feat.' : '加 Feat.'}</button>}
                            {canVaultEdit && (() => {
                              const disabled = isSingleOut || project.tracks.length <= 1;
                              const tip = isSingleOut ? (t.fromReleaseId ? '已发行的独立单曲（旧作新收）不能移出专辑；如不想保留可取消未发行的企划重来' : '已作为单曲发行，不能移出专辑') : project.tracks.length <= 1 ? '专辑至少保留 1 首歌' : '把这首歌移出企划并存入艺人曲库（可再收进其他专辑，或用于精选集/厂牌合辑）';
                              return <button className="btn tiny ghost" disabled={disabled} title={tip} onClick={() => { if (confirm(`把《${t.title}》移出《${project.title}》并存入 ${artist?.name ?? '艺人'} 的曲库？\n它不会消失：之后可在「收歌/加录」里收进其他专辑，或用于精选集/厂牌合辑。`)) reportResult(perform((d) => removeTrackToVaultAction(d, project.id, t.id) as any)); }}>🗄️ 移出到曲库</button>;
                            })()}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </div>
          )}
          {project.bundledRemix && (
            <div className="notice small" style={{ marginTop: 8 }}>
              🎛️ <b>预录 Remix 版《{project.bundledRemix.title}》</b>：质 {project.bundledRemix.quality} / 钩 {project.bundledRemix.hook} · {Math.floor(project.bundledRemix.durationSec / 60)}:{String(project.bundledRemix.durationSec % 60).padStart(2, '0')}——随单曲一起发行（流媒体/销量/热度加成），之后也可作为混音专辑的取材。
            </div>
          )}
          {project.tracks.length > 0 && (
            <div className="notice" style={{ marginTop: 10 }}>
              <b>评分预估：</b>媒体评分更看重高质量与「精细打磨 / 实验突破」及高乐评制作人；用户评分更看抓耳度与艺人魅力。发行前记得去「发行与打单」用<b>预测看板</b>对比不同发行节奏与定价方案。
            </div>
          )}
        </div>
      </div>
    </Modal>
    {featTrack && <FeatPickerModal project={project} track={featTrack} onClose={() => setFeatTrackId(null)} />}
    </>
  );
}

function FeatPickerModal({ project, track, onClose }: { project: Project; track: Track; onClose: () => void }) {
  const s = useStore((st) => st.state)!;
  const { perform, toast } = useStore();
  const cands = featCandidates(s, project.artistId);
  const [collabType, setCollabType] = React.useState<'feat' | 'duet' | 'and'>(track.feat?.collabType ?? 'feat');
  const feeMult = collabType === 'duet' ? 1.4 : collabType === 'and' ? 1.2 : 1;
  const apply = (featId: string | null, ct: 'feat' | 'duet' | 'and' = collabType) => {
    const res = perform((d) => setTrackFeatAction(d, project.id, track.id, featId, ct) as any);
    if (res && res.ok !== false) { toast(res.message ?? '已更新合作', 'good'); onClose(); }
    else toast((res && res.error) || '设置合作失败', 'bad');
  };
  return (
    <Modal title={`🤝 安排 Feat. 合唱 · 《${track.title}》`} sub={`当前：${track.feat ? `Feat. ${track.feat.name}` : '无合作嘉宾'} · 可在未发行前为专辑/单曲里的任意歌曲单独安排或取消 Feat.`} icon="🤝" size="wide" onClose={onClose}
      footer={<><div className="grow small muted">同一首歌只能有一位 Feat. 嘉宾；专辑里可以选择哪些歌 Feat.、哪些歌不 Feat.。取消 Feat. 会退回已加的质量/抓耳加成（不退还邀请费）。</div>{track.feat && <button className="btn ghost" onClick={() => apply(null)}>取消当前 Feat.</button>}<button className="btn" onClick={onClose}>关闭</button></>}>
      <div className="row wrap" style={{ gap: 6, marginBottom: 10 }}>
        {([['feat', '🎤 Feat. 客串（分成 15%）'], ['duet', '🎭 Duet 对唱（分成 50%）'], ['and', '🤝 & 联合署名（分成 30%）']] as const).map(([id, lbl]) => (
          <button key={id} className={`btn small ${collabType === id ? 'primary' : ''}`} onClick={() => setCollabType(id)}>{lbl}</button>
        ))}
        <span className="tiny muted" style={{ alignSelf: 'center' }}>合作费用 ×{feeMult} · 合作方分走艺人版税：{collabType === 'duet' ? '50%' : collabType === 'and' ? '30%' : '15%'}（均需现金）</span>
      </div>
      <div className="grid g2" style={{ gap: 8, maxHeight: 430, overflowY: 'auto' }}>
        {cands.map((c) => (
          <div key={c.id} className={`pick-card ${track.feat?.name === c.name ? 'sel' : ''}`} style={{ cursor: 'pointer', padding: '8px 10px' }} onClick={() => apply(c.id)}>
            <div className="row between"><span className="pick-title" style={{ fontSize: 13 }}>{c.external ? '🌍 ' : '🎤 '}{c.name}</span><span className="chip gold">{fmtMoney(Math.round(c.fee * feeMult / 50) * 50)}</span></div>
            <div className="tiny muted" style={{ marginTop: 2 }}>{c.external ? '外援嘉宾' : '旗下艺人'} · {c.note}</div>
            <div className="row wrap" style={{ gap: 4, marginTop: 4 }}><span className="chip green" style={{ fontSize: 10 }}>质量 +{c.bonusQ}</span><span className="chip green" style={{ fontSize: 10 }}>抓耳 +{c.bonusH}</span><span className="chip blue" style={{ fontSize: 10 }}>跨粉丝导流 / 话题加成</span></div>
          </div>
        ))}
      </div>
    </Modal>
  );
}

function CollectSongsModal({ project, onClose }: { project: Project; onClose: () => void }) {
  const s = useStore((st) => st.state)!;
  const { perform, toast } = useStore();
  const artist = s.artists.find((a) => a.id === project.artistId);
  const year = s.date.year;
  const genres = useMemo(() => availableGenres(year), [year]);
  const existingGenres = new Set(project.tracks.map((t) => t.genre ?? project.genre));
  const [genre, setGenre] = useState<GenreId>(project.genre);
  const [producerId, setProducerId] = useState<string>(project.producerId);
  const [title, setTitle] = useState('');
  const producers = [...s.producers].sort((a, b) => (producerMatch(b, genre) - producerMatch(a, genre)) || (b.skill - a.skill));
  const producer = s.producers.find((p) => p.id === producerId) ?? s.producers.find((p) => p.id === project.producerId) ?? s.producers[0];
  const cost = producer ? addTrackCost(s, project, producer) : 0;
  const collectable = collectableSingles(s, project);
  const collectCost = collectReleasedSingleCost(s);
  const vaultList = artistVaultTracks(s, project.artistId);
  const vaultCost = vaultReclaimCost(s);
  if (!artist) return null;
  const submitAdd = () => {
    if (!producer) return;
    if (s.label.cash < cost) { toast(`现金不足：加录一首需要 $${cost.toLocaleString()}`, 'bad'); return; }
    const res = perform((d) => addTrackToProjectAction(d, project.id, { genre, producerId: producer.id, title: title.trim() || undefined }) as any);
    if (reportResult(res, '已加录一首歌')) setTitle('');
  };
  const submitCollect = (rid: string) => {
    reportResult(perform((d) => collectTrackToProjectAction(d, project.id, rid) as any), '已收录旧作');
  };
  return (
    <Modal title={`🎼 收歌与加录 · 《${project.title}》`} sub={`${artist.name} · ${project.type === 'ep' ? 'EP' : '专辑'} · 已有 ${project.tracks.length} 首（不设曲目上限，曲目越多成本越高）· 慢慢攒歌：每首歌可以有自己的曲风与制作人`} icon="🎼" size="xwide" onClose={onClose}
      footer={<div className="grow small muted">不同曲风 / 不同制作人 / 主题契合会触发不同「火花」：🌟 神级（质 +7 钩 +6）、✨ 亮眼（+4/+3）、🎶 不错（+2/+1）或 😖 水土不服（-3/-2）。每次加录/收歌的单价随已有曲目数递增（当前已有 {project.tracks.length} 首；录制期间每多 1 首每周成本 +{Math.round(TRACK_WEEKLY_COST_STEP * 100)}% 基础周成本）。不要的歌可【移出到曲库】——存入艺人曲库后可再收进其他专辑（重制排期费 {fmtMoney(vaultCost)}）或用于精选集/厂牌合辑；已作为单曲发行的歌不能移出。</div>}>
      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 14 }}>
        <div className="col">
          <div className="section-label" style={{ marginTop: 0 }}>🎙️ 新录一首并加入企划{project.status === 'recording' ? `（当前每周录制成本 ${fmtMoney(projectWeeklyBill(project))}）` : '（专辑已完成，可继续收歌后再发行）'}</div>
          {false ? null : (
            <div className="card flat" style={{ padding: 12 }}>
              <div className="tiny muted b" style={{ marginBottom: 4 }}>曲风（{year} 年可用 · 一张专辑可以有不同的风格）</div>
              <div className="row wrap" style={{ gap: 4, maxHeight: 108, overflowY: 'auto' }}>
                {genres.map((g) => {
                  const on = genre === g.id;
                  const isNew = project.tracks.length > 0 && !existingGenres.has(g.id);
                  return (
                    <button key={g.id} className={`btn tiny ${on ? 'primary' : existingGenres.has(g.id) ? '' : 'ghost'}`} title={isNew ? '新曲风加入专辑：跨流派碰撞更容易擦出火花' : existingGenres.has(g.id) ? '专辑已有此曲风' : ''} onClick={() => setGenre(g.id)}>
                      {g.name}{existingGenres.has(g.id) ? ' ✓' : isNew ? ' +' : ''}
                    </button>
                  );
                })}
              </div>
              <div className="tiny muted" style={{ marginTop: 6 }}>艺人亲和度 {Math.round(artist.affinity[genre] ?? 50)} · 主题契合 {projectThemesOf(project).some((name) => (THEME_MAP[name]?.synergy ?? []).includes(genre)) ? '✨ 是' : '—'}{project.tracks.length > 0 && !existingGenres.has(genre) ? ' · 新曲风（跨流派火花机会）' : ''}</div>
              <div className="section-label">制作人（擅长该曲风才有好火花；换制作人可能碰撞出新东西）</div>
              <div className="grid g2" style={{ gap: 6, maxHeight: 190, overflowY: 'auto' }}>
                {producers.map((p) => {
                  const match = producerMatch(p, genre) > 0;
                  const same = p.id === project.producerId;
                  const pc = addTrackCost(s, project, p);
                  return (
                    <button key={p.id} className={`pick-card ${producerId === p.id ? 'sel' : ''}`} style={{ padding: '6px 9px' }} onClick={() => setProducerId(p.id)}>
                      <div className="row between"><span className="pick-title" style={{ fontSize: 12 }}>{p.name} <Stars n={p.skill} /></span><span className="tiny mono">{fmtMoney(pc)}</span></div>
                      <div className="row wrap" style={{ gap: 4, marginTop: 2 }}>
                        <span className={`chip ${match ? 'green' : 'red'}`} style={{ fontSize: 10, padding: '0 5px' }}>{match ? `擅长${GENRE_MAP[genre]?.name}` : '非擅长领域'}</span>
                        {same ? <span className="chip" style={{ fontSize: 10, padding: '0 5px' }}>企划原制作人</span> : <span className="chip blue" style={{ fontSize: 10, padding: '0 5px' }}>特邀不同制作人</span>}
                      </div>
                    </button>
                  );
                })}
              </div>
              <div className="row wrap" style={{ gap: 8, marginTop: 10, alignItems: 'center' }}>
                <input className="input" style={{ flex: 1, minWidth: 150 }} placeholder="曲名（留空自动生成，之后也可改名）" value={title} onChange={(e) => setTitle(e.target.value)} />
                <button className="btn primary" disabled={!producer || s.label.cash < cost} onClick={submitAdd}>🎙️ 录音并加入专辑（{fmtMoney(cost)}）</button>
              </div>
              <div className="tiny muted" style={{ marginTop: 6 }}>立即完成并消耗艺人少量精力；曲目越多，单首加录费与录制期间的每周成本都会递增（每多 1 首周成本 +{Math.round(TRACK_WEEKLY_COST_STEP * 100)}% 基础周成本）。{project.status === 'recording' && project.openEnded ? '录制期间每周还会自动录出一首新歌；专辑发行前（筹备发行之前）可随时继续收歌，录到满意点「完成录制」。' : '专辑发行前（筹备发行之前）仍可继续收歌。'}</div>
            </div>
          )}
          <div className="section-label">📼 收入已发行的独立单曲（旧作新收）</div>
          {collectable.length === 0 ? <div className="empty">暂无未收录的独立单曲。先以「单曲企划」发行单曲，之后再开专辑企划，就能把慢慢攒下的单曲收进同一张专辑。</div> : (
            <div className="col" style={{ gap: 6 }}>
              {collectable.map((r) => {
                const srcProj = s.projects.find((p) => p.id === r.projectId);
                const tr = srcProj?.tracks.find((t) => t.id === r.trackIds[0]);
                const tg = tr?.genre ?? r.genre;
                return (
                  <div key={r.id} className="card flat" style={{ padding: '8px 10px' }}>
                    <div className="row between" style={{ gap: 8 }}>
                      <div className="grow" style={{ minWidth: 0 }}>
                        <div className="row wrap" style={{ gap: 5 }}><b className="small">《{r.title}》</b><span className={`chip ${tg !== project.genre ? 'blue' : ''}`} style={{ fontSize: 10 }}>{GENRE_MAP[tg]?.name}</span><span className="tiny muted">{r.releaseYear} 年发行 · {r.peakSingle ? `最高 #${r.peakSingle}` : '未上榜'}</span></div>
                        <div className="tiny muted">质 {tr?.quality ?? '—'} / 钩 {tr?.hook ?? '—'} · 原制作人 {tr?.producerName ?? s.producers.find((p) => p.id === srcProj?.producerId)?.name ?? '—'}</div>
                      </div>
                      <button className="btn tiny teal" onClick={() => submitCollect(r.id)}>📼 收入专辑（{fmtMoney(collectCost)}）</button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <div className="section-label">🗄️ 从艺人曲库收歌（{vaultList.length} 首 · 移出企划的未采用歌曲）</div>
          {vaultList.length === 0 ? <div className="empty">曲库里暂时没有 {artist.name} 的歌。在曲目列表点【移出到曲库】把不要的歌存进来：不会消失，可再收进其他专辑或用作精选集素材。</div> : (
            <div className="col" style={{ gap: 6 }}>
              {vaultList.slice().reverse().map((v) => (
                <div key={v.id} className="card flat" style={{ padding: '8px 10px' }}>
                  <div className="row between" style={{ gap: 8 }}>
                    <div className="grow" style={{ minWidth: 0 }}>
                      <div className="row wrap" style={{ gap: 5 }}><b className="small">《{v.title}》</b><span className="chip blue" style={{ fontSize: 10 }}>{GENRE_MAP[v.genre]?.name}</span><span className="tiny muted">质 {v.quality} / 钩 {v.hook} · {v.fromProjectTitle ? `来自《${v.fromProjectTitle}》` : '曲库素材'}</span></div>
                      <div className="tiny muted">制作人 {v.producerName ?? '—'}{v.spark ? ` · ${sparkIcon(v.sparkTier)} ${v.spark}` : ''} · {v.year} 年入库</div>
                    </div>
                    <button className="btn tiny teal" disabled={s.label.cash < vaultCost} title={`母带重制与排期费 $${vaultCost.toLocaleString()}`} onClick={() => reportResult(perform((d) => addVaultTrackToProjectAction(d, project.id, v.id) as any), '已从曲库收进企划')}>🗄️ 收进专辑（{fmtMoney(vaultCost)}）</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        <div>
          <div className="section-label" style={{ marginTop: 0 }}>🎵 当前曲目（{project.tracks.length} 首 · {projectGenres(project).length} 种曲风）</div>
          {project.tracks.length === 0 ? <div className="empty">还没有曲目。新录一首开始攒歌吧。</div> : (
            <table className="plain">
              <thead><tr><th>#</th><th>曲名</th><th>曲风 / 制作人</th><th className="right">质 / 钩</th><th>火花</th><th>操作</th></tr></thead>
              <tbody>
                {project.tracks.map((t) => {
                  const tg = trackGenreOf(project, t);
                  const isSingleOut = isTrackSingled(s, project, t);
                  const rmDisabled = isSingleOut || project.tracks.length <= 1;
                  return (
                    <tr key={t.id}>
                      <td>{t.trackNo}</td>
                      <td><b>{t.title}</b>{t.feat && <span className="chip purple" style={{ marginLeft: 4, fontSize: 10 }}>🤝 {t.feat.name}</span>}{t.fromReleaseId ? <span className="chip gold" style={{ marginLeft: 4 }}>📼 旧作新收（已发单曲）</span> : (() => { const outRel = trackSingleRelease(s, project, t); const singled = isTrackSingled(s, project, t); return (outRel || singled) ? <span className={`chip ${outRel?.launched ? 'red' : 'gold'}`} style={{ marginLeft: 4 }}>{outRel && !outRel.launched ? '单曲已定档 · 待上线' : '已打单'}</span> : null; })()}</td>
                      <td className="tiny"><span className={`chip ${tg !== project.genre ? 'blue' : ''}`} style={{ fontSize: 10, padding: '0 5px' }}>{GENRE_MAP[tg]?.name}</span><div className="muted" style={{ marginTop: 2 }}>{t.producerName ?? '—'}</div></td>
                      <td className="right mono">{t.quality} / {t.hook}</td>
                      <td>{t.spark ? <span className={`chip ${t.sparkTier && t.sparkTier >= 2 ? 'gold' : t.sparkTier === -1 ? 'red' : t.sparkTier === 1 ? 'green' : ''}`} style={{ fontSize: 10 }}>{sparkIcon(t.sparkTier)} {t.spark}</span> : <span className="tiny muted">—</span>}</td>
                      <td><button className="btn tiny ghost" disabled={rmDisabled} title={isSingleOut ? '已作为单曲发行，不能移出专辑' : project.tracks.length <= 1 ? '专辑至少保留 1 首歌' : '移出企划并存入艺人曲库'} onClick={() => { if (confirm(`把《${t.title}》移出《${project.title}》并存入曲库？之后可在曲库里再收回来，或用于精选集。`)) reportResult(perform((d) => removeTrackToVaultAction(d, project.id, t.id) as any)); }}>🗄️ 移出</button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          {project.tracks.length > 0 && <div className="notice small" style={{ marginTop: 8 }}>🎯 打单提示：筹备发行时可把不同曲风的曲目分别发单曲（并勾选不同发行地区）。专辑上线前的先行曲会累积 funnel 与预热（专辑首周销量 / 早期流媒体放大）；专辑上线后的后续单曲上线当周让专辑热度 +6、3 周销量 ×1.12、funnel +3.5%，且每首同企划单曲都会按在榜名次 / 热度 / 电台持续为专辑引流（合计上限 +48% 销量 / +24% 流媒体）并每周为专辑补热、维持专辑热度（合计上限 +11 热度/周；单曲退热后补热随之下降）——打单的最终目的是促进专辑销量与维持专辑热度，顺便赚点单曲收入。专辑作品页的「🎵 打单联动」面板会实时显示每首歌的贡献。</div>}
        </div>
      </div>
    </Modal>
  );
}


/* ============================ r49：收进专辑 / 新建专辑弹窗（待发行歌曲 + 已发单曲旧作新收）& 专辑收歌（待发行 + 已发单曲 + 曲库）弹窗 ============================ */

function AlbumPickerModal({ songId, releaseId, onClose }: { songId: string | null; releaseId?: string | null; onClose: () => void }) {
  const s = useStore((st) => st.state)!;
  const { perform } = useStore();
  const song = songId ? s.projects.find((p) => p.id === songId) : null;
  const singleRel = releaseId ? s.releases.find((r) => r.id === releaseId) : undefined;
  const songArtist = song ? s.artists.find((a) => a.id === song.artistId) : singleRel ? s.artists.find((a) => a.id === singleRel.artistId) : undefined;
  const sourceArtistId = singleRel?.artistId ?? song?.artistId;
  const [artistId, setArtistId] = useState<string>(sourceArtistId ?? s.artists[0]?.id ?? '');
  const [type, setType] = useState<'album' | 'ep'>('album');
  const [title, setTitle] = useState('');
  const artist = sourceArtistId ? songArtist : s.artists.find((a) => a.id === artistId);
  const albums = artist ? s.projects.filter((p) => p.collection && p.artistId === artist.id && !p.releaseId && p.status === 'finished') : [];
  const createBlock = artist ? contractRecordingBlocker(artist, s.date.absWeek) : null;
  const canCreate = !!artist && !createBlock;
  const collectCost = collectReleasedSingleCost(s);
  const singleBlock = singleRel ? releasedSingleCollectBlocker(s, singleRel.id) : null;
  const isSingleMode = !!singleRel;
  const createNew = () => {
    if (!artist) return;
    if (singleRel) {
      const res: any = perform((d) => createAlbumAndCollectSingleAction(d, singleRel.id, { type, title: title.trim() || undefined }));
      if (reportResult(res)) onClose();
    } else if (song) {
      const res: any = perform((d) => createAlbumAndAddSongAction(d, song.id, { type, title: title.trim() || undefined }));
      if (reportResult(res)) onClose();
    } else {
      const res: any = perform((d) => createAlbumCollectionAction(d, { artistId: artist.id, type, title: title.trim() || undefined }));
      if (reportResult(res)) onClose();
    }
  };
  const addTo = (albumId: string) => {
    const res: any = singleRel
      ? perform((d) => addReleasedSingleToAlbumAction(d, singleRel.id, albumId))
      : song
        ? perform((d) => addRecordedSongToAlbumAction(d, song.id, albumId))
        : { ok: false, error: '找不到歌曲' };
    if (reportResult(res)) onClose();
  };
  const modalTitle = singleRel
    ? `📀 把已发单曲《${singleRel.title}》收进专辑（旧作新收）`
    : song ? `📀 把《${song.title}》收进专辑` : '📀 新建专辑 / EP 企划';
  const modalSub = singleRel
    ? `${songArtist?.name ?? '艺人'} · 已发行独立单曲的原发行记录与榜单保留；专辑新增该曲（旧作新收），专辑发行时带动旧单曲回温 · 需付母带重制与排期费 ${fmtMoney(collectCost)}`
    : song
      ? `${songArtist?.name ?? '艺人'} · 歌曲保留自己的曲风 / 主题 / 制作人 / 质量；收进后原单曲企划消失，可在专辑里继续收歌或整体筹备发行`
      : '新建空专辑 / EP 合集：不自动录歌、无周成本、不收费；之后把已单独录好的歌曲、已发行独立单曲（旧作新收）或曲库歌曲收进来（专辑至少 8 首，不足 8 首自动按 EP 判定）';
  return (
    <Modal title={modalTitle} sub={modalSub} icon="📀" size="wide" onClose={onClose}
      footer={<><div className="grow small muted">每首歌单独录制、单独计费；专辑只是歌单合集（最多 {COLLECTION_ALBUM_MAX_TRACKS} 首），至少 {ALBUM_MIN_TRACKS} 首才算专辑，不足 {ALBUM_MIN_TRACKS} 首自动按 EP 判定（收满自动升为专辑）。{isSingleMode ? `旧作新收需付母带重制与排期费 ${fmtMoney(collectCost)}，原独立单曲的发行与榜单保留。` : ''}收进专辑后可在「筹备专辑发行」里先挑一首作为先行单曲，或直接整体发行。</div><button className="btn" onClick={onClose}>关闭</button></>}>
      <div className="col" style={{ gap: 12 }}>
        {singleBlock && <div className="notice small">⚠️ {singleBlock}</div>}
        {(song || singleRel) && (
          <div>
            <div className="section-label" style={{ marginTop: 0 }}>收进已有{isSingleMode ? '专辑 / EP 企划' : '专辑 / EP 企划'}（{albums.length} 张）</div>
            {!songArtist && <div className="empty">找不到这首歌的艺人（可能已离队），无法收进专辑。</div>}
            {songArtist && albums.length === 0 && <div className="empty">还没有可收歌的专辑企划：用下方「新建并收进」马上建一张并收进这首歌。</div>}
            <div className="col" style={{ gap: 6 }}>
              {albums.map((al) => (
                <div key={al.id} className="card flat" style={{ padding: '8px 10px' }}>
                  <div className="row between wrap" style={{ gap: 8 }}>
                    <div className="grow" style={{ minWidth: 0 }}>
                      <div className="row wrap" style={{ gap: 5 }}><b className="small">《{al.title}》</b><span className="chip purple" style={{ fontSize: 10 }}>🎼 {projTypeLabel(al)}合集</span><span className="chip" style={{ fontSize: 10 }}>已收 {al.tracks.length}/{COLLECTION_ALBUM_MAX_TRACKS} 首</span><span className="chip" style={{ fontSize: 10 }}>当前按{projTypeLabel(al)}判定</span><span className="chip" style={{ fontSize: 10 }}>累计投入 {fmtMoney(al.totalCost)}</span></div>
                      <div className="tiny muted" style={{ marginTop: 3 }}>{al.tracks.length === 0 ? '还没有歌曲' : al.tracks.map((t) => `${t.trackNo}. ${t.title}${t.fromReleaseId ? '（旧作新收）' : ''}`).join(' / ')}</div>
                    </div>
                    <button className="btn tiny teal" disabled={al.tracks.length >= COLLECTION_ALBUM_MAX_TRACKS || al.artistId !== sourceArtistId || !!singleBlock} title={al.tracks.length >= COLLECTION_ALBUM_MAX_TRACKS ? `已收满 ${COLLECTION_ALBUM_MAX_TRACKS} 首` : ''} onClick={() => addTo(al.id)}>{isSingleMode ? `📼 旧作新收进这张${projTypeLabel(al)}（${fmtMoney(collectCost)}）` : `📀 收进这张${projTypeLabel(al)}`}</button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
        <div>
          <div className="section-label" style={{ marginTop: 0 }}>{isSingleMode ? '或新建一张专辑 / EP 并旧作新收这首歌' : song ? '或新建一张专辑 / EP 并收进这首歌' : '新建专辑 / EP 企划'}</div>
          <div className="card flat" style={{ padding: 12 }}>
            {!song && !singleRel && (
              <div className="field" style={{ marginBottom: 8 }}>
                <label>艺人（专辑里每首歌保留自己的曲风与制作人；只能收入同一位艺人的歌曲）</label>
                {s.artists.length === 0 ? <div className="empty">还没有签约艺人，请先到「星探与签约」签下艺人。</div> : (
                  <div className="row wrap" style={{ gap: 5 }}>
                    {s.artists.map((a) => {
                      const blk = contractRecordingBlocker(a, s.date.absWeek);
                      return <button key={a.id} className={`opt-btn ${artistId === a.id ? 'sel' : ''}`} title={blk ?? ''} onClick={() => setArtistId(a.id)}>{a.name}{blk ? '（⛔ 合约不可新建录音企划）' : ''}</button>;
                    })}
                  </div>
                )}
              </div>
            )}
            {(song || singleRel) && songArtist && (
              <div className="tiny muted" style={{ marginBottom: 8 }}>
                艺人：<b>{songArtist.name}</b>{contractRecordingBlocker(songArtist, s.date.absWeek) ? `（⛔ ${contractRecordingBlocker(songArtist, s.date.absWeek)}）` : ''}
                {isSingleMode && singleRel ? ` · 已发单曲《${singleRel.title}》${singleRel.releaseYear} 年发行${singleRel.peakSingle ? ` · 最高 #${singleRel.peakSingle}` : ''}` : ''}
              </div>
            )}
            {singleRel && <div className="tiny muted" style={{ marginBottom: 8 }}>收进后：原独立单曲企划 / 发行记录 / 榜单完全保留；新专辑里新增这首曲目（旧作新收），专辑整体发行时带动旧单曲回温。母带重制与排期费 <b>{fmtMoney(collectCost)}</b>。</div>}
            <div className="field" style={{ marginBottom: 8 }}>
              <label>规格（合集至少 {ALBUM_MIN_TRACKS} 首才算专辑；不足 {ALBUM_MIN_TRACKS} 首会自动按 EP 判定，收满后自动升为专辑）</label>
              <Seg options={[{ value: 'album', label: '💿 专辑' }, { value: 'ep', label: '💽 EP' }]} value={type} onChange={(v) => setType(v as 'album' | 'ep')} />
            </div>
            <div className="field" style={{ marginBottom: 8 }}>
              <label>{type === 'ep' ? 'EP 名' : '专辑名'}（留空自动生成，之后可改）</label>
              <input className="input" value={title} maxLength={40} onChange={(e) => setTitle(e.target.value)} placeholder="例如：Midnight Radio / 月光大道" />
            </div>
            <div className="row wrap" style={{ gap: 8, alignItems: 'center' }}>
              <button className="btn primary" disabled={!canCreate || (isSingleMode && !!singleBlock)} title={!artist ? '请先选择艺人' : createBlock ?? ''} onClick={createNew}>
                {isSingleMode && singleRel
                  ? `📼 新建并旧作新收《${singleRel.title}》${s.label.cash < collectCost ? '（现金不足）' : `（付 ${fmtMoney(collectCost)}）`}`
                  : song
                    ? `📀 新建${type === 'ep' ? ' EP ' : '专辑'}并收进《${song.title}》`
                    : `📀 新建${type === 'ep' ? ' EP ' : '专辑'}企划`}
              </button>
              {!canCreate && <span className="tiny muted">{createBlock ? `⛔ ${createBlock}` : '需要一位有唱片发行权的签约艺人。'}</span>}
            </div>
            <div className="tiny muted" style={{ marginTop: 6 }}>新建专辑 / EP 本身不收费、不占录制工期、不会自动录歌；每首歌的录制费与周期都发生在「🎙️ 录一首新歌」时。{isSingleMode ? '收进第 1 首后若不足 8 首会自动按 EP 判定；旧作新收只收母带重制与排期费。' : ''}</div>
          </div>
        </div>
      </div>
    </Modal>
  );
}

function ShelfPickerModal({ project, onClose }: { project: Project; onClose: () => void }) {
  const s = useStore((st) => st.state)!;
  const { perform } = useStore();
  const artist = s.artists.find((a) => a.id === project.artistId);
  const songs = recordedSongsOf(s, project.artistId);
  const singles = collectableSingles(s, project);
  const vaultList = artistVaultTracks(s, project.artistId);
  const vaultCost = vaultReclaimCost(s);
  const collectCost = collectReleasedSingleCost(s);
  const full = project.tracks.length >= COLLECTION_ALBUM_MAX_TRACKS;
  const addSong = (songId: string) => { reportResult(perform((d) => addRecordedSongToAlbumAction(d, songId, project.id) as any)); };
  const addReleased = (releaseId: string) => { reportResult(perform((d) => addReleasedSingleToAlbumAction(d, releaseId, project.id) as any)); };
  const addVault = (vtId: string) => { reportResult(perform((d) => addVaultTrackToProjectAction(d, project.id, vtId) as any)); };
  return (
    <Modal title={`🎼 收进歌曲 / 已发单曲 / 曲库 · 《${project.title}》`} sub={`${artist?.name ?? '艺人'} · ${projTypeLabel(project)}合集 · 已有 ${project.tracks.length}/${COLLECTION_ALBUM_MAX_TRACKS} 首（${project.tracks.length > 0 && project.tracks.length < ALBUM_MIN_TRACKS ? `不足 ${ALBUM_MIN_TRACKS} 首，当前按 EP 判定` : project.tracks.length >= ALBUM_MIN_TRACKS ? `已满 ${ALBUM_MIN_TRACKS} 首，按专辑判定` : `专辑至少 ${ALBUM_MIN_TRACKS} 首，不足按 EP 判定`}）· 每首歌保留自己的曲风 / 主题 / 制作人 / 质量 / 火花`} icon="🎼" size="xwide" onClose={onClose}
      footer={<><div className="grow small muted">待发行歌曲收进专辑不收费（录制费已在录歌时结算）；已发行的独立单曲按「旧作新收」收录要付母带重制与排期费 {fmtMoney(collectCost)}/首（原单曲发行与榜单保留，专辑发行时带动旧单曲回温）；从曲库收歌 {fmtMoney(vaultCost)}/首。专辑至少 {ALBUM_MIN_TRACKS} 首，不足 {ALBUM_MIN_TRACKS} 首自动按 EP 判定；至少收进 1 首才能筹备发行。</div><button className="btn" onClick={onClose}>关闭</button></>}>
      <div className="grid shelf-grid" style={{ gridTemplateColumns: '1fr 1fr 1fr', gap: 14 }}>
        <div>
          <div className="section-label" style={{ marginTop: 0 }}>🎙️ 待发行歌曲（{artist?.name ?? '艺人'} · {songs.length} 首）</div>
          {songs.length === 0 ? <div className="empty">没有等待决定的已录歌曲。关闭本窗口后点右上角「🎙️ 录一首新歌」录好再来收进专辑。</div> : (
            <div className="col" style={{ gap: 6, maxHeight: 430, overflowY: 'auto' }}>
              {songs.map((song) => {
                const t = song.tracks[0];
                const songThemes = trackThemesOf(song, t);
                const songMix = trackGenreMixOf(song, t);
                return (
                  <div key={song.id} className="card flat" style={{ padding: '8px 10px' }}>
                    <div className="row between wrap" style={{ gap: 8 }}>
                      <div className="grow" style={{ minWidth: 0 }}>
                        <div className="row wrap" style={{ gap: 5 }}><b className="small">《{song.title}》</b><span className="chip blue" style={{ fontSize: 10 }}>{songMix.map((g) => GENRE_MAP[g]?.name ?? g).join(' × ')}</span><span className="chip" style={{ fontSize: 10 }}>{songThemes.length ? `${songThemes.join(' × ')}主题` : '无主题'}</span><span className="tiny muted">质 {t?.quality ?? '—'} / 钩 {t?.hook ?? '—'} · 总投入 {fmtMoney(song.totalCost)}</span></div>
                        <div className="tiny muted" style={{ marginTop: 2 }}>制作人 {t?.producerName ?? projectProducersLabel(s, song)} · {song.createdYear} 年录制{t?.spark ? ` · ${sparkIcon(t.sparkTier)} ${t.spark}` : ''}</div>
                      </div>
                      <button className="btn tiny teal" disabled={full} title={full ? `专辑已收满 ${COLLECTION_ALBUM_MAX_TRACKS} 首` : '把这首歌收进这张专辑（免费；保留歌曲自己的曲风/主题/制作人/质量）'} onClick={() => addSong(song.id)}>📀 收进《{project.title}》</button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        <div>
          <div className="section-label" style={{ marginTop: 0 }}>💿 已发行独立单曲 · 旧作新收（{singles.length} 首 · 收录费 {fmtMoney(collectCost)}/首）</div>
          {singles.length === 0 ? <div className="empty">没有可收录的已发行独立单曲。只列 {artist?.name ?? '该艺人'} 已正式上线、尚未收进任何专辑的独立单曲；已定档未上线的单曲等上线后再来收录。</div> : (
            <div className="col" style={{ gap: 6, maxHeight: 430, overflowY: 'auto' }}>
              {singles.map((r) => {
                const srcProj = s.projects.find((p) => p.id === r.projectId);
                const tr = srcProj?.tracks.find((t) => t.id === r.trackIds[0]) ?? srcProj?.tracks[0];
                const tg = tr?.genre ?? r.genre;
                return (
                  <div key={r.id} className="card flat" style={{ padding: '8px 10px' }}>
                    <div className="row between wrap" style={{ gap: 8 }}>
                      <div className="grow" style={{ minWidth: 0 }}>
                        <div className="row wrap" style={{ gap: 5 }}><b className="small">《{r.title}》</b><span className="chip blue" style={{ fontSize: 10 }}>{GENRE_MAP[tg]?.name}</span><span className="chip" style={{ fontSize: 10 }}>{r.releaseYear} 年发行 · {r.peakSingle ? `最高 #${r.peakSingle}` : '未上榜'}</span><span className="tiny muted">质 {tr?.quality ?? '—'} / 钩 {tr?.hook ?? '—'} · 原单曲总投入 {fmtMoney(srcProj?.totalCost ?? 0)}</span></div>
                        <div className="tiny muted" style={{ marginTop: 2 }}>制作人 {tr?.producerName ?? srcProj?.tracks[0]?.producerName ?? '—'}{tr?.spark ? ` · ${sparkIcon(tr.sparkTier)} ${tr.spark}` : ''} · 原单曲企划与榜单保留</div>
                      </div>
                      <button className="btn tiny teal" disabled={full || s.label.cash < collectCost} title={full ? `专辑已收满 ${COLLECTION_ALBUM_MAX_TRACKS} 首` : s.label.cash < collectCost ? '现金不足' : `旧作新收：付母带重制与排期费 ${fmtMoney(collectCost)}，原单曲发行与榜单保留`} onClick={() => addReleased(r.id)}>📼 旧作新收（{fmtMoney(collectCost)}）</button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        <div>
          <div className="section-label" style={{ marginTop: 0 }}>🗄️ 艺人曲库（{vaultList.length} 首 · 收歌费 {fmtMoney(vaultCost)}/首）</div>
          {vaultList.length === 0 ? <div className="empty">曲库里没有 {artist?.name ?? '该艺人'} 的歌。已录完但不要的歌在「待发行」点【🗄️ 放入曲库】；专辑里不合拍的歌可在制作日志点【移出到曲库】。</div> : (
            <div className="col" style={{ gap: 6, maxHeight: 430, overflowY: 'auto' }}>
              {vaultList.slice().reverse().map((v) => (
                <div key={v.id} className="card flat" style={{ padding: '8px 10px' }}>
                  <div className="row between wrap" style={{ gap: 8 }}>
                    <div className="grow" style={{ minWidth: 0 }}>
                      <div className="row wrap" style={{ gap: 5 }}><b className="small">《{v.title}》</b><span className="chip blue" style={{ fontSize: 10 }}>{vaultTrackGenreMix(v).map((g) => GENRE_MAP[g]?.name ?? g).join(' × ')}</span><span className="tiny muted">质 {v.quality} / 钩 {v.hook} · {v.fromProjectTitle ? `来自《${v.fromProjectTitle}》` : '曲库素材'}{(vaultTrackThemes(v).length > 0) ? ` · ${vaultTrackThemes(v).join(' × ')}主题` : ''}</span></div>
                      <div className="tiny muted" style={{ marginTop: 2 }}>制作人 {v.producerName ?? '—'}{v.spark ? ` · ${sparkIcon(v.sparkTier)} ${v.spark}` : ''} · {v.year} 年入库</div>
                    </div>
                    <button className="btn tiny teal" disabled={full || s.label.cash < vaultCost} title={full ? `专辑已收满 ${COLLECTION_ALBUM_MAX_TRACKS} 首` : s.label.cash < vaultCost ? '现金不足' : `重制母带并收进这张专辑（${fmtMoney(vaultCost)}）`} onClick={() => addVault(v.id)}>🗄️ 从曲库收进（{fmtMoney(vaultCost)}）</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
