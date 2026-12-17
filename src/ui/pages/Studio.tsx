/* 制作企划页：企划列表、制作日志、曲目列表、精修母带、筹备发行、回归企划入口 */
import React, { useMemo, useState } from 'react';
import { useStore, reportResult } from '../../store';
import type { GenreId, Project } from '../../game/types';
import { availableGenres, GENRE_MAP, genreFit } from '../../game/genres';
import { STUDIO_TIERS, APPROACH_MAP, THEMES, THEME_MAP } from '../../game/content';
import { abandonProjectAction, masterProjectAction, addTrackToProjectAction, collectTrackToProjectAction, removeTrackToVaultAction, addVaultTrackToProjectAction } from '../../game/actions';
import { addTrackCost, collectableSingles, projectQualitySummary, pickLeadTrack, unsingledTracks, producerMatch, artistVaultTracks, vaultReclaimCost } from '../../game/projects';
import { projectGenres, sparkIcon, trackGenreOf } from '../../game/trackmeta';
import { dollarScale } from '../../game/eras';
import { Avatar, CoverArt, Modal, Stars, Tabs, fmtMoney, fmtNum } from '../components';
import { EraPlanModal, ProjectWizardModal } from '../wizards';

function projTypeLabel(p: Project): string {
  return p.type === 'single' ? '单曲' : p.type === 'ep' ? 'EP' : p.variant === 'live' ? '现场专辑' : p.variant === 'remix' ? '混音专辑' : '专辑';
}

export function StudioPage() {
  const { state, openModal, perform, toast } = useStore();
  const initFilter = (): 'active' | 'finished' | 'released' | 'all' => {
    const st = useStore.getState().state;
    if (!st) return 'active';
    if (st.projects.some((p) => p.status === 'recording')) return 'active';
    if (st.projects.some((p) => p.status === 'finished' && (p.type === 'single' ? !p.tracks[0]?.singleReleaseId : !p.releaseId))) return 'finished';
    return 'active';
  };
  const [filter, setFilter] = useState<'active' | 'finished' | 'released' | 'all'>(initFilter);
  const [logId, setLogId] = useState<string | null>(null);
  const [eraId, setEraId] = useState<string | null>(null);
  const [wizardArtist, setWizardArtist] = useState<string | undefined | null>(null);
  const [collectId, setCollectId] = useState<string | null>(null);
  if (!state) return null;
  const s = state;
  const scale = dollarScale(s.date.year);
  const isProjReleased = (p: Project) => p.status === 'released' || (p.status === 'finished' && (p.type === 'single' ? !!p.tracks[0]?.singleReleaseId : !!p.releaseId));
  const recording = s.projects.filter((p) => p.status === 'recording');
  const finished = s.projects.filter((p) => p.status === 'finished' && !isProjReleased(p));
  const released = s.projects.filter((p) => isProjReleased(p));
  const list = (filter === 'active' ? recording : filter === 'finished' ? finished : filter === 'released' ? released : [...s.projects].reverse());
  const logProject = logId ? s.projects.find((p) => p.id === logId) : null;
  const eraProject = eraId ? s.projects.find((p) => p.id === eraId) : null;
  const collectProject = collectId ? s.projects.find((p) => p.id === collectId) : null;

  const needsRelease = (p: Project) => p.status === 'finished' && (p.type === 'single' ? !p.tracks[0]?.singleReleaseId : !p.releaseId);
  const masterCost = (p: Project) => Math.round(p.weeklyCost * 0.9 + 2000 * scale);

  return (
    <div>
      <div className="page-head">
        <div>
          <h2>🎛️ 制作企划</h2>
          <div className="sub">录音棚里打磨作品：流派、主题、制作人、制作方式、脏标与封面；完成后精修母带、筹备发行或制定回归企划时间表</div>
        </div>
        <div className="grow" />
        <button className="btn" disabled={s.artists.length === 0} onClick={() => openModal({ type: 'compilation', kind: 'greatest', artistId: s.artists[0]?.id })} title="把已发行曲目重新打包成艺人精选集（至少 8 首、距上张专辑 5 年；日本热卖但伤卖气）">📀 发精选集</button>
        <button className="btn" disabled={s.artists.length < 2} onClick={() => openModal({ type: 'compilation', kind: 'label' })} title="厂牌合辑：汇集旗下多位艺人的已发行曲目（至少 2 位艺人、6–24 首，每两年一张）">🏢 发合辑</button>
        <button className="btn ghost" onClick={() => { (useStore.getState() as any).setPage('japan'); }} title="日本专属的连发企划（单曲/现场专辑/混音专辑多弹连发）">🗾 日本企划</button>
        <button className="btn primary big" disabled={s.artists.length === 0} onClick={() => setWizardArtist(undefined)} title={s.artists.length === 0 ? '请先签约艺人' : ''}>＋ 开启新企划</button>
      </div>

      <div className="grid" style={{ gridTemplateColumns: '1fr 320px', gap: 14 }}>
        <div className="col">
          <Tabs value={filter} onChange={(v) => setFilter(v as any)} tabs={[
            { id: 'active', label: `🎚️ 录制中 (${recording.length})` }, { id: 'finished', label: `✅ 待发行 (${finished.length})` },
            { id: 'released', label: `📀 已发行 (${released.length})` }, { id: 'all', label: `全部 (${s.projects.length})` },
          ]} />
          {list.length === 0 && <div className="empty">{filter === 'active' ? (finished.length > 0 ? `目前没有正在录制的企划，但有 ${finished.length} 个已完成企划等待发行——请点击上方「✅ 待发行」标签去筹备发行！` : '目前没有正在录制的企划。点击右上角「开启新企划」开始制作音乐！') : '这个分类下还没有企划。'}</div>}
          {list.map((p) => {
            const artist = s.artists.find((a) => a.id === p.artistId);
            const producer = s.producers.find((x) => x.id === p.producerId);
            const q = p.tracks.length ? projectQualitySummary(p) : null;
            const done = isProjReleased(p);
            const lead = pickLeadTrack(p);
            return (
              <div key={p.id} className="card">
                <div className="row top" style={{ gap: 12 }}>
                  <CoverArt cover={p.cover} title={p.title} artist={artist?.name} size={84} />
                  <div className="grow">
                    <div className="row wrap" style={{ gap: 6 }}>
                      <span className="artist-name" style={{ fontSize: 17 }}>{p.title}</span>
                      <span className="chip red">{projTypeLabel(p)}</span>
                      {projectGenres(p).map((g) => <span key={g} className={`chip ${g !== p.genre ? 'blue' : ''}`}>{GENRE_MAP[g]?.name}</span>)}
                      {projectGenres(p).length > 1 && <span className="chip purple">多曲风 ×{projectGenres(p).length}</span>}
                      <span className="chip">{p.theme}主题{THEME_MAP[p.theme]?.holiday ? ' 🎄' : ''}</span>
                      <span className={`chip ${p.status === 'recording' ? 'blue' : done ? 'gold' : p.status === 'finished' ? 'green' : ''}`}>{p.status === 'recording' ? `录制中 · 剩 ${p.weeksLeft} 周` : done ? '已发行' : p.status === 'finished' ? '已完成 · 待发行' : '已放弃'}</span>
                      {p.mastered && <span className="chip gold">✨ 已精修母带</span>}
                      {p.explicitPlan && p.explicitPlan !== 'clean' && <span className="chip dark">{p.explicitPlan === 'explicit' ? '脏标 Explicit' : '双版本 Clean+Explicit'}</span>}
                    </div>
                    <div className="row wrap" style={{ gap: 6, marginTop: 5 }}>
                      {artist && <span className="row" style={{ gap: 4 }}><Avatar look={artist.look} size={20} /><span className="small">{artist.name}</span></span>}
                      <span className="small muted">制作人 {producer?.name ?? '—'}（{producer?.title}）· {STUDIO_TIERS[p.studioTier]?.name} · {APPROACH_MAP[p.approach]?.name}{p.ghostWriter ? ' · 🕶️ 枪手代写' : ''}</span>
                    </div>
                    {p.status === 'recording' ? (
                      <div style={{ marginTop: 8 }}>
                        <div className="row between small"><span>录制进度 {Math.round(p.progress)}%</span><span className="muted">已投入 {fmtMoney(p.totalCost)} · 每周 {fmtMoney(p.weeklyCost)}</span></div>
                        <div className="bar" style={{ marginTop: 4 }}><i style={{ width: `${Math.min(100, p.progress)}%` }} /></div>
                      </div>
                    ) : (
                      <div className="row wrap" style={{ gap: 6, marginTop: 7 }}>
                        {q && <span className="chip">平均质量 {q.avgQ}</span>}
                        {q && <span className="chip">平均抓耳 {q.avgH}</span>}
                        {p.cohesion != null && <span className="chip">整体性 {Math.round(p.cohesion)}</span>}
                        <span className="chip">曲目 {p.trackCount} 首</span>
                        {p.preHype > 0 && <span className="chip gold">先行预热 {Math.round(p.preHype)}</span>}
                        <span className="chip">总投入 {fmtMoney(p.totalCost)}</span>
                        {p.eraPlan && (p.eraPlan.singles.length + p.eraPlan.specials.length + (p.eraPlan.albumTargetAbsWeek != null ? 1 : 0)) > 0 && <span className="chip purple">📅 回归企划已排期</span>}
                      </div>
                    )}
                    <div className="row wrap" style={{ gap: 6, marginTop: 10 }}>
                      {p.tracks.length > 0 && <button className="btn tiny" onClick={() => setLogId(p.id)}>📖 制作日志与曲目</button>}
                      {p.type !== 'single' && !p.variant && (p.status === 'recording' || p.status === 'finished') && !p.releaseId && (
                        <button className="btn tiny teal" onClick={() => setCollectId(p.id)} title="慢慢攒歌：新录一首（自选曲风与制作人，产生火花），或把已发行的独立单曲收进专辑">🎼 收歌/加录（{p.tracks.length} 首）</button>
                      )}
                      {p.status === 'recording' && (
                        <>
                          <button className="btn tiny" onClick={() => setLogId(p.id)}>查看日志</button>
                          <button className="btn tiny ghost" onClick={() => { if (confirm(`确定放弃《${p.title}》吗？已投入的 ${fmtMoney(p.totalCost)} 将打水漂。`)) reportResult(perform((d) => abandonProjectAction(d, p.id))); }}>放弃企划</button>
                        </>
                      )}
                      {p.status === 'finished' && !done && (
                        <>
                          {!p.mastered && <button className="btn tiny teal" title="全部曲目质量 +4、整体性 +3" onClick={() => reportResult(perform((d) => masterProjectAction(d, p.id)))}>✨ 精修母带（{fmtMoney(masterCost(p))}）</button>}
                          {p.type === 'single' ? (
                            <button className="btn tiny primary" disabled={!!p.tracks[0]?.singleReleaseId} onClick={() => openModal({ type: 'releaseWizard', projectId: p.id, kind: 'single', trackId: p.tracks[0]?.id })}>{p.tracks[0]?.singleReleaseId ? '已筹备发行' : '📀 筹备单曲发行'}</button>
                          ) : (
                            <button className="btn tiny primary" disabled={!!p.releaseId} onClick={() => openModal({ type: 'releaseWizard', projectId: p.id, kind: 'album' })}>{p.releaseId ? '专辑已发行' : '💿 筹备专辑发行（可直接先发先行曲）'}</button>
                          )}
                        </>
                      )}
                      {(p.status === 'recording' || p.status === 'finished' || (done && p.type !== 'single')) && <button className="btn tiny" onClick={() => setEraId(p.id)}>📅 回归企划（排期/宣传节点/巡演）</button>}
                      {p.status === 'finished' && needsRelease(p) && lead && <span className="tiny muted">主打候选：《{lead.title}》（质 {lead.quality} / 钩 {lead.hook}）</span>}
                    </div>
                  </div>
                </div>
                {p.notes.length > 0 && !done && (
                  <div className="tiny muted" style={{ marginTop: 8, background: 'var(--card-2)', borderRadius: 8, padding: '6px 10px' }}>
                    🗒️ 最新日志（第 {p.createdYear} 年）：{p.notes[p.notes.length - 1].text}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="col">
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
            <div className="card-title" style={{ fontSize: 14 }}>🗄️ 艺人曲库 <span className="more">从企划移出的精选素材</span></div>
            {(() => {
              const vault = s.songVault ?? [];
              if (vault.length === 0) return <div className="tiny muted">曲库是空的。在企划的「制作日志与曲目」或「收歌/加录」里，可以把不满意的歌【移出到曲库】——不会消失，之后可收进其他专辑，或用作精选集 / 厂牌合辑曲目。</div>;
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
                  <div className="tiny muted" style={{ marginTop: 4 }}>打开任意专辑的「收歌/加录」即可从曲库把歌收回专辑；发精选集（≥8 首）或厂牌合辑（≥6 首）时也可直接挑选曲库曲目。</div>
                </>
              );
            })()}
          </div>
          <div className="card flat" style={{ padding: 12 }}>
            <div className="card-title" style={{ fontSize: 14 }}>💡 制作要诀</div>
            <div className="small muted" style={{ lineHeight: 1.7 }}>
              <div>• <b>亲和度</b>：艺人唱自己主攻流派的亲和度最高；转型后可解锁新流派。</div>
              <div>• <b>主题契合</b>：✨ 标记的主题与流派搭配得更好；TA 喜欢的主题质量 +3 且涨快乐。</div>
              <div>• <b>制作方式</b>：稳扎稳打最稳；精细打磨 +6 质量、多 1 周；赶工省时省钱但质量 -8；实验突破波动大、成则口碑神作。</div>
              <div>• <b>枪手代写</b>：质量与抓耳大涨，但艺人掉快乐并累积包装依赖度，太高会被媒体爆料露馅。</div>
              <div>• <b>母带精修</b>：完成后花小钱让全部曲目 +4 质量、整体性 +3，性价比极高。</div>
              <div>• <b>回归企划</b>：一张专辑可先打 1–3 首先行曲蓄水（funnel），择机发专辑后再持续打后续单曲，长线打单可打 1–2 年。</div>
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
    </div>
  );
}

function ProjectLogModal({ project, onClose }: { project: Project; onClose: () => void }) {
  const s = useStore((st) => st.state)!;
  const { openModal, perform } = useStore();
  const artist = s.artists.find((a) => a.id === project.artistId);
  const unsingled = unsingledTracks(s, project);
  const canVaultEdit = project.type !== 'single' && !project.variant && !project.releaseId && (project.status === 'recording' || project.status === 'finished');
  return (
    <Modal title={`📖 《${project.title}》制作日志与曲目`} sub={`${artist?.name ?? ''} · ${projTypeLabel(project)} · ${GENRE_MAP[project.genre]?.name} · ${project.theme}主题 · 制作人 ${s.producers.find((x) => x.id === project.producerId)?.name ?? '—'}`} icon="📖" size="wide" onClose={onClose}
      footer={project.status === 'finished' && (project.type === 'single' ? !project.tracks[0]?.singleReleaseId : !project.releaseId) ? <button className="btn primary" onClick={() => { onClose(); openModal({ type: 'releaseWizard', projectId: project.id, kind: project.type === 'single' ? 'single' : 'album', trackId: project.tracks[0]?.id }); }}>去筹备发行 →</button> : undefined}>
      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
        <div>
          <div className="section-label" style={{ marginTop: 0 }}>制作日志</div>
          <div className="col" style={{ gap: 6, maxHeight: 420, overflowY: 'auto' }}>
            {project.notes.slice().reverse().map((n, i) => (
              <div key={i} className="notice small" style={{ padding: '7px 10px' }}>
                <span className="tiny muted" style={{ marginRight: 6 }}>{n.year} 年第 {n.week} 周</span>{n.text}
              </div>
            ))}
            {project.notes.length === 0 && <div className="empty">暂无日志。</div>}
          </div>
          <div className="notice" style={{ marginTop: 10 }}>
            <div className="kv">
              <span className="k">企划状态</span><span className="v">{project.status === 'recording' ? '录制中' : project.status === 'finished' ? '已完成' : project.status === 'released' ? '已发行' : '已放弃'}</span>
              <span className="k">开工 / 完成</span><span className="v">{project.createdYear} 年 · 工期 {project.weeksTotal} 周</span>
              <span className="k">录音棚 / 方式</span><span className="v">{STUDIO_TIERS[project.studioTier]?.name} · {APPROACH_MAP[project.approach]?.name}</span>
              <span className="k">脏标尺度</span><span className="v">{project.explicitPlan === 'explicit' ? '脏标 Explicit' : project.explicitPlan === 'both' ? '双版本' : '洁净版'}</span>
              <span className="k">枪手 / 母带精修</span><span className="v">{project.ghostWriter ? '是' : '否'} / {project.mastered ? '已精修' : '未精修'}</span>
              <span className="k">整体性</span><span className="v">{project.cohesion ?? '—'}</span>
              <span className="k">总投入</span><span className="v">{fmtMoney(project.totalCost)}</span>
            </div>
          </div>
        </div>
        <div>
          <div className="section-label" style={{ marginTop: 0 }}>曲目列表（{project.tracks.length} 首 · 可打单未发行 {unsingled.length} 首{canVaultEdit ? ' · 不要的歌可移出到曲库' : ''}）</div>
          {project.tracks.length === 0 ? <div className="empty">企划完成后生成曲目。{project.status === 'recording' ? `预计还需 ${project.weeksLeft} 周。` : ''}</div> : (
            <table className="plain">
              <thead><tr><th>#</th><th>曲名</th><th>曲风 / 制作人</th><th className="right">质 / 钩 / 时长</th><th>火花</th><th>备注</th>{canVaultEdit && <th>操作</th>}</tr></thead>
              <tbody>
                {project.tracks.map((t) => {
                  const tg = trackGenreOf(project, t);
                  return (
                    <tr key={t.id}>
                      <td>{t.trackNo}</td>
                      <td><b>{t.title}</b>{t.singleReleaseId ? <span className="chip red" style={{ marginLeft: 4 }}>已发单曲</span> : null}{t.fromReleaseId ? <span className="chip" style={{ marginLeft: 4 }}>旧作新收</span> : null}</td>
                      <td className="tiny"><span className={`chip ${tg !== project.genre ? 'blue' : ''}`} style={{ fontSize: 10, padding: '0 5px' }}>{GENRE_MAP[tg]?.name}</span><div className="muted" style={{ marginTop: 2 }}>{t.producerName ?? s.producers.find((x) => x.id === (t.producerId ?? project.producerId))?.name ?? '—'}</div></td>
                      <td className="right mono">{t.quality} / {t.hook}<div className="tiny muted" style={{ fontWeight: 400 }}>{Math.floor(t.durationSec / 60)}:{String(t.durationSec % 60).padStart(2, '0')}</div></td>
                      <td>{t.spark ? <span className={`chip ${t.sparkTier && t.sparkTier >= 2 ? 'gold' : t.sparkTier === -1 ? 'red' : t.sparkTier === 1 ? 'green' : ''}`} style={{ fontSize: 10 }}>{sparkIcon(t.sparkTier)} {t.spark}</span> : <span className="tiny muted">—</span>}</td>
                      <td className="tiny muted">{t.note}</td>
                      {canVaultEdit && (
                        <td>
                          {(() => {
                            const isSingleOut = !!t.singleReleaseId || s.releases.some((r) => r.kind === 'single' && r.projectId === project.id && r.trackIds[0] === t.id);
                            const disabled = isSingleOut || project.tracks.length <= 1;
                            const tip = isSingleOut ? '已作为单曲发行，不能移出专辑' : project.tracks.length <= 1 ? '专辑至少保留 1 首歌' : '把这首歌移出企划并存入艺人曲库（可再收进其他专辑，或用于精选集/厂牌合辑）';
                            return <button className="btn tiny ghost" disabled={disabled} title={tip} onClick={() => { if (confirm(`把《${t.title}》移出《${project.title}》并存入 ${artist?.name ?? '艺人'} 的曲库？\n它不会消失：之后可在「收歌/加录」里收进其他专辑，或用于精选集/厂牌合辑。`)) reportResult(perform((d) => removeTrackToVaultAction(d, project.id, t.id) as any)); }}>🗄️ 移出到曲库</button>;
                          })()}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          {project.tracks.length > 0 && (
            <div className="notice" style={{ marginTop: 10 }}>
              <b>评分预估：</b>媒体评分更看重高质量与「精细打磨 / 实验突破」及高乐评制作人；用户评分更看抓耳度与艺人魅力。发行前记得去「发行与打单」用<b>预测看板</b>对比不同发行节奏与定价方案。
            </div>
          )}
        </div>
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
  const collectCost = Math.round(450 * dollarScale(year) / 50) * 50;
  const maxTracks = project.type === 'ep' ? 8 : 16;
  const full = project.tracks.length >= maxTracks;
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
    <Modal title={`🎼 收歌与加录 · 《${project.title}》`} sub={`${artist.name} · ${project.type === 'ep' ? 'EP' : '专辑'} · 已有 ${project.tracks.length}/${maxTracks} 首 · 慢慢攒歌：每首歌可以有自己的曲风与制作人`} icon="🎼" size="xwide" onClose={onClose}
      footer={<div className="grow small muted">不同曲风 / 不同制作人 / 主题契合会触发不同「火花」：🌟 神级（质 +7 钩 +6）、✨ 亮眼（+4/+3）、🎶 不错（+2/+1）或 😖 水土不服（-3/-2）。不要的歌可【移出到曲库】——存入艺人曲库后可再收进其他专辑（重制排期费 {fmtMoney(vaultCost)}）或用于精选集/厂牌合辑；已作为单曲发行的歌不能移出。</div>}>
      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 14 }}>
        <div className="col">
          <div className="section-label" style={{ marginTop: 0 }}>🎙️ 新录一首并加入企划</div>
          {full ? <div className="notice">已达曲目上限（{maxTracks} 首）。</div> : (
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
              <div className="tiny muted" style={{ marginTop: 6 }}>艺人亲和度 {Math.round(artist.affinity[genre] ?? 50)} · 主题契合 {(THEME_MAP[project.theme]?.synergy ?? []).includes(genre) ? '✨ 是' : '—'}{project.tracks.length > 0 && !existingGenres.has(genre) ? ' · 新曲风（跨流派火花机会）' : ''}</div>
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
                <input className="input" style={{ flex: 1, minWidth: 150 }} placeholder="曲名（留空自动生成）" value={title} onChange={(e) => setTitle(e.target.value)} />
                <button className="btn primary" disabled={!producer || s.label.cash < cost} onClick={submitAdd}>🎙️ 录音并加入专辑（{fmtMoney(cost)}）</button>
              </div>
              <div className="tiny muted" style={{ marginTop: 6 }}>立即完成并消耗艺人少量精力；已支付的企划每周成本不变。专辑发行前（筹备发行之前）仍可继续收歌。</div>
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
                      <button className="btn tiny teal" disabled={full} onClick={() => submitCollect(r.id)}>📼 收入专辑（{fmtMoney(collectCost)}）</button>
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
                    <button className="btn tiny teal" disabled={full || s.label.cash < vaultCost} title={full ? `已达曲目上限（${maxTracks} 首）` : `母带重制与排期费 $${vaultCost.toLocaleString()}`} onClick={() => reportResult(perform((d) => addVaultTrackToProjectAction(d, project.id, v.id) as any), '已从曲库收进企划')}>🗄️ 收进专辑（{fmtMoney(vaultCost)}）</button>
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
                  const isSingleOut = !!t.singleReleaseId || s.releases.some((r) => r.kind === 'single' && r.projectId === project.id && r.trackIds[0] === t.id);
                  const rmDisabled = isSingleOut || project.tracks.length <= 1;
                  return (
                    <tr key={t.id}>
                      <td>{t.trackNo}</td>
                      <td><b>{t.title}</b>{t.singleReleaseId ? <span className="chip red" style={{ marginLeft: 4 }}>已发单曲</span> : null}{t.fromReleaseId ? <span className="chip" style={{ marginLeft: 4 }}>旧作新收</span> : null}</td>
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
          {project.tracks.length > 0 && <div className="notice small" style={{ marginTop: 8 }}>🎯 打单提示：筹备发行时可把不同曲风的曲目分别发单曲（并勾选不同发行地区）。每首单曲的在榜名次、热度与电台表现都会为专辑引流——打单的最终目的是促进专辑销量，顺便赚点单曲收入。</div>}
        </div>
      </div>
    </Modal>
  );
}
