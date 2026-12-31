/* 全局弹窗路由：艺人档案、谈判签约、自创艺人、制作向导、回归企划、发行向导/档案、特别版本、精选集、规则百科、存档管理 */
import React, { useEffect, useMemo, useState } from 'react';
import { useStore, reportResult } from '../store';
import type { ContractType, AvatarLook, GenreId } from '../game/types';
import type { ContractOffer } from '../game/artists';
import { GENRE_MAP, GENRES, availableGenres, genrePopularity, pickerGenreGroups } from '../game/genres';
import { demandForType, evaluateOffer } from '../game/artists';
import { albumCommitmentForYears } from '../game/contracts';
import { dollarScale } from '../game/eras';
import { PUB_RATE } from '../game/economics';
import { addCustomCandidate, signArtistAction, updateArtistLook } from '../game/actions';
import { BOSS_AGENT_CAP, officeDef } from '../game/staff';
import { Avatar, AvatarEditor, Modal, Seg, Stars, fmtMoney, Bar } from './components';
import { CONTRACT_LABEL, CONTRACT_DESC, DEFAULT_LOOK } from './labels';
import { randomLook } from '../game/avatar';
import { makeRng } from '../game/rng';
import { ArtistModal } from './ArtistModal';
import { ProjectWizardModal, EraPlanModal } from './wizards';
import { ReleaseWizardModal, ReleaseDetailModal } from './ReleaseParts';
import { EditionModal, CompilationModal, VideoWorkModal, TourDvdPlanModal, DeluxeRemixModal } from './PlanModals';
import { HelpModal } from './Menu';
import { exportSaveFile, importSaveFile, isElectron, SLOT_LABELS } from '../save';
import { BODY_TYPES, HEIGHTS, MAKEUPS, AGE_FEELS, ETHNICITIES } from '../game/artistplus';
import { CheatModal } from './CheatModal';
import { MusicModal } from './MusicModal';
import { ImprintPlanModal } from './ImprintPlanModal';

export function GameModals() {
  const { modal, closeModal, openModal } = useStore();
  if (!modal) return null;
  switch (modal.type) {
    case 'artist': return <ArtistModal artistId={modal.artistId} initialTab={modal.tab} onClose={closeModal} />;
    case 'negotiate': return <NegotiateModal candidateId={modal.candidateId} onClose={closeModal} />;
    case 'customArtist': return <CustomArtistModal onClose={closeModal} />;
    case 'newProject': return <ProjectWizardModal initialArtistId={modal.artistId} initialVariant={modal.variant} onClose={closeModal} />;
    case 'era': return <EraPlanModal projectId={modal.projectId} onClose={closeModal} />;
    case 'releaseWizard': return <ReleaseWizardModal projectId={modal.projectId} kind={modal.kind} trackId={modal.trackId} lockTrack={modal.lockTrack} onClose={closeModal} />;
    case 'releaseDetail': return <ReleaseDetailModal releaseId={modal.releaseId} onClose={closeModal} />;
    case 'edition': return <EditionModal originalReleaseId={modal.originalReleaseId} onClose={closeModal} />;
    case 'compilation': return <CompilationModal kind={modal.kind} artistId={modal.artistId} onClose={closeModal} />;
    case 'videoWork': return <VideoWorkModal artistId={modal.artistId} onClose={closeModal} />;
    case 'tourDvd': return <TourDvdPlanModal tourId={modal.tourId} onClose={closeModal} />;
    case 'deluxeRemix': return <DeluxeRemixModal deluxeReleaseId={modal.deluxeReleaseId} bonusIndex={modal.bonusIndex} onClose={closeModal} />;
    case 'help': return <HelpModal onClose={closeModal} section={modal.section} />;
    case 'saves': return <SavesModal onClose={closeModal} />;
    case 'cheats': return <CheatModal onClose={closeModal} />;
    case 'music': return <MusicModal initialTab={modal.tab} onClose={closeModal} />;
    case 'imprintPlan': return <ImprintPlanModal imprintId={modal.imprintId} initialYear={modal.year} onClose={closeModal} />;
    default: return null;
  }
}

/* ============================ 谈判签约 ============================ */

function NegotiateModal({ candidateId, onClose }: { candidateId: string; onClose: () => void }) {
  const { state, perform, toast } = useStore();
  const s = state;
  const cand = s?.scoutPool.find((c) => c.id === candidateId);
  const [type, setType] = useState<ContractType>('full360');
  const [offer, setOffer] = useState<ContractOffer | null>(cand ? demandForType(cand, type) : null);
  const [presetNote, setPresetNote] = useState('');
  useEffect(() => {
    if (cand) setOffer(demandForType(cand, type));
  }, [candidateId]);
  if (!s || !cand || !offer) return <Modal title="谈判签约" onClose={onClose}><div className="empty">该候选人已不在星探名单中。</div></Modal>;
  const a = cand.artist;
  const year = s.date.year;
  const scale = dollarScale(year);
  const base = demandForType(cand, type);
  const isCreator = a.stats.writing >= 58 || a.traits.includes('genius') || a.traits.includes('stubborn');
  const ev = evaluateOffer(cand, offer, s.label.fame);
  const cap = officeDef(s.officeLevel).rosterCap;
  const boss = s.artists.filter((x) => !x.agentId).length;
  const freeAgent = s.staff.some((x) => x.role === 'manager' && x.enabled && (x.assignedArtistIds?.length ?? 0) < (x.capacity ?? 3));
  const rosterFull = s.artists.length >= cap;
  const agentBlocked = boss >= BOSS_AGENT_CAP && !freeAgent;
  const cashShort = s.label.cash < offer.advance;
  const maxAdvance = Math.round(Math.max(base.advance * 2.6, 100000 * scale) / 500) * 500;
  const upd = (patch: Partial<ContractOffer>) => setOffer({ ...offer, ...patch });
  const r500 = (v: number) => Math.max(0, Math.round(v / 500) * 500);
  const recAlbumsFor = (years: number) => albumCommitmentForYears(years, { tier: cand.tier, fame: a.fame, age: a.age });
  const hasAlbumCommit = type === 'full360' || type === 'recording' || type === 'indentured';
  const maxAlbums = Math.max(8, Math.ceil(Math.max(base.years, offer.years) * 2));
  const changeYears = (years: number) => {
    // 年限变化时同步推荐专辑承诺张数；经纪约/发行授权约始终为 0
    upd(offer.type === 'full360' || offer.type === 'recording' || offer.type === 'indentured' ? { years, albums: offer.type === 'indentured' ? Math.max(recAlbumsFor(years), Math.min(10, Math.round(years * 0.9))) : recAlbumsFor(years) } : { years, albums: 0 });
  };
  const applyHarshFull = () => {
    const b = demandForType(cand, 'full360');
    setType('full360');
    const years = Math.min(10, Math.floor(b.years) + 2);
    setOffer({ type: 'full360', advance: r500(b.advance * 2.2), royalty: Math.max(0.06, Math.round(b.royalty * 0.7 * 200) / 200), publishingShare: Math.min(0.55, Math.round((b.publishingShare + 0.07) * 100) / 100), bookingShare: Math.min(0.45, Math.round((b.bookingShare + 0.05) * 100) / 100), years, albums: recAlbumsFor(years) });
    setPresetNote('已套用「苛刻新人全约（高预付长约）」：约 2.2 倍高额预付换来更长年限、更低版税与更高的词曲/商务分成；年限越长约定的专辑张数也越多——非创作型的新人最可能接受；创作型歌手或要价太狠时会被拒绝，可再提高预付金或减少专辑承诺。');
  };
  const applyCreatorRecord = () => {
    const b = demandForType(cand, 'recording');
    setType('recording');
    const years = Math.floor(b.years);
    setOffer({ type: 'recording', advance: r500(b.advance * 1.35), royalty: Math.round((b.royalty + 0.03) * 200) / 200, publishingShare: 0, bookingShare: 0, years, albums: recAlbumsFor(years) });
    setPresetNote('已套用「创作型唱片约」：词曲版权 100% 归艺人，公司持有母带并负责发行，预付更慷慨——创作型歌手最买账；但若未来不欢而散，艺人可能重录旧专辑。');
  };
  const applyCreatorDist = () => {
    const b = demandForType(cand, 'distribution');
    setType('distribution');
    setOffer({ type: 'distribution', advance: r500(b.advance * 1.25), royalty: Math.min(0.72, Math.max(0.55, b.royalty)), publishingShare: 0, bookingShare: 0, years: Math.min(3, Math.floor(b.years)), albums: 0 });
    setPresetNote('已套用「发行授权约」：艺人保留母带、拿唱片收入 55–72%，预付极低，创作型歌手的首选。');
  };
  const applySlaveDeal = () => {
    const b = demandForType(cand, 'indentured');
    setType('indentured');
    setOffer({ ...b });
    setPresetNote('已套用「卖身契」：7–10 年长约、3–8% 艺人版税、公司抽走 50–85% 词曲与最高 50% 商务/周边/粉丝收入、永久持有母带；预付金从唱片版税 + 词曲/经纪/巡演/周边/代言/粉丝等全部收入交叉回收；提前解约 3.2× 惩罚性赎买金、离队 7 年内不得重录旧作；合约前 3/4 期老实履行，不会主动提赎买。新人最容易接受，创作型与已成名艺人需更高预付或更少抽成才肯签。');
  };
  const submit = () => {
    const res = perform((d) => signArtistAction(d, cand.id, offer));
    if (reportResult(res)) onClose();
  };

  return (
    <Modal title={<span className="row" style={{ gap: 8 }}><Avatar look={a.look} size={38} /><span>谈判签约 · {a.name}</span></span>}
      sub={`${cand.tier} · ${a.kind === 'band' ? `乐队 ${a.members.length} 人` : '单人歌手'} · ${GENRE_MAP[a.genre]?.name} · 综合 ${Math.round((a.stats.vocal + a.stats.writing + a.stats.stage + a.stats.charm) / 4)} ${isCreator ? '· ✍️ 创作型歌手' : ''}`}
      icon="" size="wide" onClose={onClose}
      footer={<><div className="grow small">接受度 <b style={{ color: ev.acceptance >= 70 ? 'var(--good)' : ev.acceptance >= 50 ? 'var(--warn-text)' : 'var(--bad)' }}>{ev.acceptance}%</b> {ev.ok ? '· 对方愿意签约' : '· 未达 70%，对方会拒绝'} · 预付金 {fmtMoney(offer.advance)}（当前现金 {fmtMoney(s.label.cash)}）</div><button className="btn ghost" onClick={onClose}>取消</button><button className="btn primary big" disabled={!ev.ok || cashShort || rosterFull || agentBlocked} onClick={submit}>✍️ 签约（支付预付金 {fmtMoney(offer.advance)}）</button></>}>
      <div className="grid" style={{ gridTemplateColumns: '300px 1fr', gap: 18 }}>
        <div className="col">
          <div className="card flat center" style={{ padding: 12 }}>
            <Avatar look={a.look} size={118} />
            <div className="b" style={{ marginTop: 6 }}>{a.name}</div>
            <div className="tiny muted">{a.kind === 'band' ? a.members.map((m) => m.role).join(' · ') : '独唱歌手'} · {a.gender === 'm' ? '男' : a.gender === 'f' ? '女' : ''} · {a.age} 岁 · 潜力 {Math.round(a.growth)}</div>
            <div className="row wrap" style={{ gap: 4, justifyContent: 'center', marginTop: 6 }}>
              {a.traits.map((t) => <span key={t} className="tag">{t}</span>)}
            </div>
            <div className="small muted" style={{ marginTop: 6, lineHeight: 1.5 }}>{cand.scoutNote}</div>
          </div>
          <div className="card flat" style={{ padding: 12 }}>
            <div className="card-title" style={{ fontSize: 14 }}>五维数值</div>
            {(['vocal', 'writing', 'instrument', 'stage', 'charm'] as const).map((k) => (
              <div key={k} className="bar-row"><span className="lbl">{({ vocal: '唱功', writing: '创作', instrument: '演奏', stage: '舞台', charm: '魅力' } as any)[k]}</span><Bar value={(a.stats as any)[k] ?? 50} color={((a.stats as any)[k] ?? 50) >= 75 ? '#2e7d5b' : ((a.stats as any)[k] ?? 50) >= 55 ? '#c08a2e' : '#9a8a78'} /><span className="val">{Math.round((a.stats as any)[k] ?? 50)}</span></div>
            ))}
            <div className="tiny muted">偏好主题：{a.prefs?.themes.join('、')} · {a.prefs?.explicitOK ? '接受脏标' : '抗拒脏标'} · 艺术倾向 {Math.round(a.prefs?.artistic ?? 50)} · 抗拒曝光通告 {Math.round(a.prefs?.mediaShy ?? 50)}</div>
          </div>
          <div className="card flat" style={{ padding: 12 }}>
            <div className="card-title" style={{ fontSize: 14 }}>当前状态</div>
            <div className="tiny muted">旗下艺人 {s.artists.length}/{cap} 组 · 老板直管 {boss}/{BOSS_AGENT_CAP} 组 · 经纪人空位 {freeAgent ? '有' : '无'}</div>
            {rosterFull && <div className="tiny bad" style={{ marginTop: 4 }}>✗ 艺人容量已满，请先升级办公室。</div>}
            {agentBlocked && <div className="tiny bad" style={{ marginTop: 4 }}>✗ 老板直管已满且没有空闲经纪人，请先到「公司」雇佣经纪人。</div>}
          </div>
        </div>

        <div className="col">
          <div>
            <div className="section-label" style={{ marginTop: 0 }}>选择合约类型</div>
            <div className="grid g5" style={{ gap: 8 }}>
              {(['full360', 'recording', 'management', 'distribution', 'indentured'] as ContractType[]).map((t) => (
                <button key={t} className={`pick-card ${type === t ? 'sel' : ''}`} style={{ padding: '8px 10px' }} onClick={() => { setType(t); setOffer(demandForType(cand, t)); setPresetNote(''); }}>
                  <div className="pick-title" style={{ fontSize: 13 }}>{CONTRACT_LABEL[t]}</div>
                  <div className="pick-desc" style={{ fontSize: 11 }}>{CONTRACT_DESC[t]}</div>
                </button>
              ))}
            </div>
            <div className="row wrap" style={{ gap: 6, marginTop: 8 }}>
              <span className="small muted">快捷预设：</span>
              <button className="btn tiny teal" onClick={applyHarshFull} title="高预付换长期限、低版税与高分成的苛刻全约">💎 苛刻新人全约</button>
              <button className="btn tiny" onClick={applyCreatorRecord} title="词曲 100% 归艺人的唱片约">🎤 创作型唱片约</button>
              <button className="btn tiny" onClick={applyCreatorDist} title="艺人保留母带、拿 55–72% 分成">📜 发行授权约（创作型首选）</button>
              <button className="btn tiny teal" onClick={applySlaveDeal} title="7–10 年卖身契：低版税、高抽成、永久母带、交叉回收与惩罚性赎买">📜 卖身契（苛刻长约）</button>
              <button className="btn tiny ghost" onClick={() => { setOffer(demandForType(cand, type)); setPresetNote(''); }}>恢复对方期望条件</button>
            </div>
            {presetNote && <div className="notice blue small" style={{ marginTop: 6 }}>{presetNote}</div>}
          </div>

          <div className="card flat" style={{ padding: 12 }}>
            <div className="card-title" style={{ fontSize: 15 }}>报价条款（对方期望：{CONTRACT_LABEL[type]} · 预付 {fmtMoney(base.advance)} · {base.years} 年{base.albums > 0 ? ` · ${base.albums} 张专辑` : ''}{type !== 'management' ? ` · 艺人版税 ${(base.royalty * 100).toFixed(1)}%` : ''}{type === 'full360' || type === 'indentured' ? ` · 词曲 ${(base.publishingShare * 100).toFixed(0)}% · 商务 ${(base.bookingShare * 100).toFixed(0)}%` : ''}）</div>
            <div className="field" style={{ marginBottom: 10 }}>
              <label>预付金（签约金，立即支付）：<b>{fmtMoney(offer.advance, false)}</b> <span className="muted">· 相对对方期望 {(offer.advance / Math.max(1, base.advance) * 100).toFixed(0)}%（越慷慨越能换到苛刻条款；唱片约/全约/卖身契的预付会从艺人收入中回收{type === 'indentured' ? '——卖身契还会从词曲/经纪/巡演/周边/代言/粉丝等全部收入交叉回收' : ''}）</span></label>
              <input type="range" min={0} max={maxAdvance} step={500} value={Math.min(maxAdvance, offer.advance)} onChange={(e) => upd({ advance: Number(e.target.value) })} />
              <div className="row wrap" style={{ gap: 5 }}>
                {[0.5, 0.8, 1, 1.25, 1.5, 2].map((x) => <button key={x} className="opt-btn" style={{ padding: '2px 7px', fontSize: 11.5 }} onClick={() => upd({ advance: r500(base.advance * x) })}>×{x}（{fmtMoney(r500(base.advance * x))}）</button>)}
              </div>
            </div>
            {type !== 'management' && (
              <div className="field" style={{ marginBottom: 10 }}>
                <label>{type === 'distribution' ? '艺人唱片收入分成（55–72%）' : type === 'indentured' ? '艺人录音版税（卖身契 3–8%）' : '艺人录音版税'}：<b>{(offer.royalty * 100).toFixed(1)}%</b> <span className="muted">· 对方期望 {(base.royalty * 100).toFixed(1)}%</span></label>
                <input type="range" min={type === 'distribution' ? 0.45 : 0.03} max={type === 'distribution' ? 0.8 : 0.5} step={0.005} value={offer.royalty} onChange={(e) => upd({ royalty: Number(e.target.value) })} />
              </div>
            )}
            {(type === 'full360' || type === 'recording' || type === 'indentured') && (
              <div className="field" style={{ marginBottom: 10 }}>
                <label>公司享有的词曲版权分成：<b>{(offer.publishingShare * 100).toFixed(0)}%</b> <span className="muted">{type === 'recording' ? '（唱片约通常 0%：创作型歌手要求词曲 100% 归自己）' : type === 'indentured' ? '（卖身契可抽走 50–85%，含作者份额）' : `· 对方期望 ${(base.publishingShare * 100).toFixed(0)}%`}</span></label>
                <input type="range" min={0} max={type === 'indentured' ? 0.85 : 0.6} step={0.01} value={offer.publishingShare} onChange={(e) => upd({ publishingShare: Number(e.target.value) })} />
                <div className="tiny muted">词曲版权池 = 唱片收入 × {Math.round(PUB_RATE * 100)}%，公司按此比例分成；其余计入成本支付给创作方。卖身契可连作者份额一起抽走（现实中 Little Richard 以 $50 卖掉《Tutti Frutti》出版权、TLC 每张专辑仅分 $0.56 皆属此类）。</div>
              </div>
            )}
            {(type === 'full360' || type === 'management' || type === 'indentured') && (
              <div className="field" style={{ marginBottom: 10 }}>
                <label>公司享有的商务/经纪分成：<b>{(offer.bookingShare * 100).toFixed(0)}%</b> <span className="muted">· 对方期望 {(base.bookingShare * 100).toFixed(0)}%</span></label>
                <input type="range" min={0.05} max={0.5} step={0.01} value={offer.bookingShare} onChange={(e) => upd({ bookingShare: Number(e.target.value) })} />
              </div>
            )}
            <div className="field">
              <label>合约年限：<b>{offer.years} 年</b> <span className="muted">· 对方期望 {base.years} 年</span></label>
              <input type="range" min={1} max={10} step={1} value={offer.years} onChange={(e) => changeYears(Number(e.target.value))} />
            </div>
            {hasAlbumCommit ? (
              <div className="field">
                <label>合约专辑张数（原创录音室专辑）：<b>{offer.albums} 张</b> <span className="muted">· 对方期望 {base.albums} 张 · 推荐 {recAlbumsFor(offer.years)} 张</span></label>
                <input type="range" min={1} max={maxAlbums} step={1} value={Math.min(maxAlbums, Math.max(1, offer.albums))} onChange={(e) => upd({ albums: Number(e.target.value) })} />
                <div className="row wrap" style={{ gap: 5 }}>
                  <button className="opt-btn" style={{ padding: '2px 7px', fontSize: 11.5 }} onClick={() => upd({ albums: recAlbumsFor(offer.years) })}>按年限推荐（{recAlbumsFor(offer.years)} 张）</button>
                  <button className="opt-btn" style={{ padding: '2px 7px', fontSize: 11.5 }} onClick={() => upd({ albums: Math.max(1, offer.albums - 1) })}>−1 张</button>
                  <button className="opt-btn" style={{ padding: '2px 7px', fontSize: 11.5 }} onClick={() => upd({ albums: Math.min(maxAlbums, offer.albums + 1) })}>+1 张</button>
                </div>
                <div className="tiny muted" style={{ marginTop: 4 }}>合约年限内至少交付这么多张<b>原创录音室专辑</b>（≥8 首新歌的专辑 / 专辑合集；现场/混音专辑、精选集、再版/豪华/纪念版、巡演 DVD、单曲/EP 与以旧作新收旧单曲为主的拼盘不计入）。年限到了没交齐不能解约；交齐后剩余年限只能巡演、现场与商务，想继续发片需续签或谈判追加。要求张数高于对方期望会降低接受度，少要则略有加分。</div>
              </div>
            ) : (
              <div className="tiny muted" style={{ marginBottom: 8 }}>经纪约 / 发行授权约不含录音室专辑交付承诺（0 张）：只能接经纪通告或做发行授权，不能要求艺人进棚发片。</div>
            )}
          </div>

          <div className={`card flat ${ev.ok ? '' : 'notice warn'}`} style={{ padding: 12 }}>
            <div className="row between">
              <b>对方接受度：{ev.acceptance}%</b>
              <span className={`chip ${ev.ok ? 'green' : 'red'}`}>{ev.ok ? '✓ 愿意签约（≥70%）' : '✗ 会拒绝（需 ≥70%）'}</span>
            </div>
            <div style={{ margin: '6px 0' }}><Bar value={ev.acceptance} color={ev.acceptance >= 70 ? '#2e7d5b' : ev.acceptance >= 50 ? '#c08a2e' : '#b23a2c'} /></div>
            {ev.advice.length > 0 ? <div className="small">对方顾虑：{ev.advice.join('；')}。</div> : <div className="small good">对方对这份报价相当满意。</div>}
            <div className="tiny muted" style={{ marginTop: 6 }}>签约后：预付金立即从现金扣除；全约(360) 覆盖唱片+经纪+周边+词曲分成，公司持母带；唱片约只做唱片且拿不到经纪收入；经纪约只赚佣金且不能发片；发行授权约艺人保留母带、拿 55–72% 唱片分成、预付极低；<b>卖身契</b>（r94）为 7–10 年苛刻长约：公司永久持有母带、抽走 50–85% 词曲与最高 50% 商务/周边/粉丝收入、艺人版税仅 3–8%，预付从全部收入交叉回收，提前解约 3.2× 惩罚性赎买金、离队 7 年内不得重录旧作（合约前 3/4 期老实履行，不会主动提赎买）。提高预付金是最有效的说服手段。</div>
            {cashShort && <div className="tiny bad" style={{ marginTop: 4 }}>✗ 现金不足（当前 {fmtMoney(s.label.cash)}），可降低预付金或先回款。</div>}
          </div>
        </div>
      </div>
    </Modal>
  );
}

/* ============================ 自创艺人 ============================ */

function CustomArtistModal({ onClose }: { onClose: () => void }) {
  const { state, perform, toast } = useStore();
  const s = state!;
  const rng = useMemo(() => makeRng((Date.now() % 99991) + 5), []);
  const availG = availableGenres(s.date.year);
  const genreGroups = pickerGenreGroups(s.date.year);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<'solo' | 'band'>('solo');
  const [genre, setGenre] = useState<GenreId>(() => availG[0]?.id ?? 'adultpop');
  const [arch, setArch] = useState<'vocal' | 'idol' | 'writer' | 'allround'>('vocal');
  const [age, setAge] = useState(22);
  const [gender, setGender] = useState<'m' | 'f'>('f');
  const [look, setLook] = useState<AvatarLook>(() => randomLook(rng));
  const submit = () => {
    if (!name.trim()) { toast('请给新人起个名字', 'bad'); return; }
    const res = perform((d) => addCustomCandidate(d, { name: name.trim(), kind, genre, look, archetype: arch, age, gender }));
    if (reportResult(res)) onClose();
  };
  return (
    <Modal title="✨ 自创一位新人" sub="自定义名字、类型、流派、定位与形象立绘；生成后会加入星探名单，可立刻谈判签约" icon="✨" size="wide" onClose={onClose}
      footer={<><div className="grow small muted">自创新人会按所选流派与定位生成合理的能力与潜力，并可能带有特色特质。</div><button className="btn ghost" onClick={onClose}>取消</button><button className="btn primary" onClick={submit}>加入星探名单</button></>}>
      <div className="grid" style={{ gridTemplateColumns: '.9fr 1.1fr', gap: 18 }}>
        <div className="col">
          <div className="field"><label>艺名 / 乐队名</label><input className="input" value={name} maxLength={18} placeholder="例如：林夏 / Neon Hearts" onChange={(e) => setName(e.target.value)} /></div>
          <div className="grid g2">
            <div className="field"><label>类型</label><div className="seg"><button className={kind === 'solo' ? 'on' : ''} onClick={() => setKind('solo')}>单人歌手</button><button className={kind === 'band' ? 'on' : ''} onClick={() => setKind('band')}>乐队</button></div></div>
            <div className="field"><label>定位</label><div className="seg">{([['vocal', '实力唱将'], ['idol', '偶像'], ['writer', '创作歌手'], ['allround', '全能']] as const).map(([id, label]) => <button key={id} className={arch === id ? 'on' : ''} onClick={() => setArch(id)}>{label}</button>)}</div></div>
          </div>
          <div className="field"><label>性别（{kind === 'band' ? '主唱性别' : '歌手性别'}）</label><div className="seg"><button className={gender === 'f' ? 'on' : ''} onClick={() => setGender('f')}>女{kind === 'band' ? '主唱' : '歌手'}</button><button className={gender === 'm' ? 'on' : ''} onClick={() => setGender('m')}>男{kind === 'band' ? '主唱' : '歌手'}</button></div></div>
          <div className="field"><label>主攻流派（今年流行度 {Math.round(genrePopularity(genre, s.date.year))}）</label>
            {genreGroups.map((grp) => (
              <div key={grp.key} style={{ marginBottom: 6 }}>
                <div className="tiny muted" style={{ marginBottom: 3, fontWeight: 600 }}>{grp.icon} {grp.name}</div>
                <div className="row wrap" style={{ gap: 5 }}>
                  {grp.genres.map((g) => <button key={g.id} className={`opt-btn ${genre === g.id ? 'sel' : ''}`} onClick={() => setGenre(g.id)}>{g.name}</button>)}
                </div>
              </div>
            ))}
          </div>
          <div className="notice">创作歌手定位更容易成为创作型歌手（writing 高，极度看重词曲版权）；偶像定位更容易接受苛刻全约与大额预付；实力唱将唱功突出；全能型均衡。</div>
        </div>
        <div>
          <AvatarEditor look={look} onChange={setLook} size={170} />
          <div className="card flat" style={{ padding: '8px 10px', marginTop: 8, background: 'var(--card-2)' }}>
            <div className="tiny muted" style={{ marginBottom: 5 }}>年龄 / 人种 / 外形设定（影响初始气质、粉丝盘与转型空间）</div>
            <div className="row wrap" style={{ gap: 8, alignItems: 'center' }}>
              <span className="small b">年龄</span>
              <div className="stepper"><button onClick={() => setAge(Math.max(16, age - 1))}>−</button><span>{age} 岁</span><button onClick={() => setAge(Math.min(48, age + 1))}>＋</button></div>
              <span className="small b">人种/肤色</span>
              <div className="row wrap" style={{ gap: 3 }}>{ETHNICITIES.map((n, i) => <button key={n} className={`opt-btn ${(look.skin ?? 0) === i ? 'sel' : ''}`} onClick={() => setLook({ ...look, skin: i })}>{n}</button>)}</div>
            </div>
            <div className="row wrap" style={{ gap: 8, alignItems: 'center', marginTop: 6 }}>
              <span className="small b">体型</span>
              <div className="row wrap" style={{ gap: 3 }}>{BODY_TYPES.map((n, i) => <button key={n} className={`opt-btn ${(look.bodyType ?? 1) === i ? 'sel' : ''}`} onClick={() => setLook({ ...look, bodyType: i })}>{n}</button>)}</div>
              <span className="small b">身高</span>
              <div className="row wrap" style={{ gap: 3 }}>{HEIGHTS.map((n, i) => <button key={n} className={`opt-btn ${(look.height ?? 1) === i ? 'sel' : ''}`} onClick={() => setLook({ ...look, height: i })}>{n}</button>)}</div>
            </div>
            <div className="row wrap" style={{ gap: 8, alignItems: 'center', marginTop: 6 }}>
              <span className="small b">妆容</span>
              <div className="row wrap" style={{ gap: 3 }}>{MAKEUPS.map((n, i) => <button key={n} className={`opt-btn ${(look.makeup ?? 1) === i ? 'sel' : ''}`} onClick={() => setLook({ ...look, makeup: i })}>{n}</button>)}</div>
              <span className="small b">年龄感</span>
              <div className="row wrap" style={{ gap: 3 }}>{AGE_FEELS.map((n, i) => <button key={n} className={`opt-btn ${(look.ageFeel ?? 1) === i ? 'sel' : ''}`} onClick={() => setLook({ ...look, ageFeel: i })}>{n}</button>)}</div>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}

/* ============================ 存档管理 ============================ */

function SavesModal({ onClose }: { onClose: () => void }) {
  const { saves, refreshSaves, saveTo, loadFromSlot, deleteSave, saveImported, toast } = useStore();
  const state = useStore((st) => st.state);
  useEffect(() => { void refreshSaves(); }, []);
  const doImport = async () => {
    const res = await importSaveFile();
    if (res.ok && res.file) { saveImported(res.file.state); onClose(); }
    else if (res.error) toast(`导入失败：${res.error}`, 'bad');
  };
  const doExport = async (slot: string) => {
    if (!state) return;
    const ok = await exportSaveFile(slot, state);
    toast(ok ? '存档已导出为 JSON 文件' : '已取消导出', ok ? 'good' : 'info');
  };
  return (
    <Modal title="💾 存档管理" sub={isElectron() ? '桌面版：存档保存于本机用户数据目录 saves/ 文件夹' : '网页 / iPad 版：存档保存在本机浏览器 IndexedDB（容量大、可离线，支持自动存档 + 3 个手动位与 JSON 导入导出）'} icon="💾" onClose={onClose}
      footer={<><button className="btn small" onClick={() => void doImport()}>📥 导入存档文件（.json）</button>{isElectron() && <button className="btn small" onClick={() => void window.encore?.openSavesFolder()}>📂 打开存档文件夹</button>}<div className="grow" /><button className="btn primary" onClick={onClose}>关闭</button></>}>
      <div className="col">
        <div className="notice">自动存档：每次操作与推进周后自动写入「自动存档」。下方 3 个手动存档位可随时保存/读取（导出与导入使用当前状态，包括自动存档位的最新内容）。</div>
        {['auto', 'slot1', 'slot2', 'slot3'].map((slot) => {
          const meta = saves[slot]?.meta;
          const isAuto = slot === 'auto';
          return (
            <div key={slot} className="list-row">
              <span style={{ fontSize: 20 }}>{isAuto ? '🔄' : '💾'}</span>
              <div className="grow">
                <div className="b">{SLOT_LABELS[slot]}{meta ? ` · ${meta.companyName}` : ' · 空'}</div>
                <div className="tiny muted">{meta ? `${meta.year} 年第 ${meta.week} 周 · 现金 ${fmtMoney(meta.cash)} · 艺人 ${meta.artists} 组 · 保存于 ${new Date(meta.savedAt).toLocaleString('zh-CN')}` : '尚无存档'}</div>
              </div>
              {state && !isAuto && <button className="btn small primary" onClick={() => void saveTo(slot)}>保存到此处</button>}
              {meta && <button className="btn small" onClick={() => { void loadFromSlot(slot).then((ok) => { if (ok) onClose(); }); }}>读取</button>}
              {meta && <button className="btn small" onClick={() => void doExport(slot)}>导出</button>}
              {meta && !isAuto && <button className="btn small ghost" onClick={() => { if (confirm(`确定删除「${SLOT_LABELS[slot]}」吗？`)) void deleteSave(slot); }}>删除</button>}
            </div>
          );
        })}
        <div className="tiny muted">提示：按空格键 = 推进 1 周；顶栏可连续推进 4/13/52 周（遇到待决事件、年终总结或时代切换会自动停下）。</div>
      </div>
    </Modal>
  );
}
