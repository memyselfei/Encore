/* 艺人 Era 页内嵌：外形人设 & 转型（Before/After）+ 宣传/到场活动四档判定 */
import React, { useState } from 'react';
import { useStore, reportResult } from '../store';
import type { Artist, GenreId } from '../game/types';
import { PERSONAS, personaName, APPEARANCE_TYPES, changePersona, doAppearance } from '../game/artistplus';
import { changePersonaAction, doAppearanceAction } from '../game/actions';
import { GENRE_MAP, pickerGenreGroups } from '../game/genres';
import { dollarScale } from '../game/eras';
import { fmtMoney } from './components';

export function PersonaAppearanceCard({ artist }: { artist: Artist }) {
  const { state, perform } = useStore();
  const s = state!;
  const [persona, setPersona] = useState(artist.persona ?? 'clean');
  const [genre, setGenre] = useState<GenreId | ''>('');
  const [lastMsg, setLastMsg] = useState('');
  const scale = dollarScale(s.date.year);
  const genreGroups = pickerGenreGroups(s.date.year);
  const genreChanged = !!genre && genre !== artist.genre;
  const cost = Math.round((genreChanged ? 90000 : 30000) * scale);
  const cd = artist.personaChangedAbsWeek != null ? Math.max(0, 26 - (s.date.absWeek - artist.personaChangedAbsWeek)) : 0;
  const inRv = artist.reinvention?.phase === 'preparing';
  const rvPersona = artist.reinvention?.targetPersona;
  const doPersona = () => {
    if (inRv) { if (persona !== (rvPersona ?? artist.persona ?? 'clean')) { const res = perform((d) => changePersonaAction(d, artist.id, persona)); reportResult(res); if (res && res.ok !== false) setLastMsg((res as any).message ?? ''); } return; }
    if (persona === (artist.persona ?? 'clean') && !genreChanged) return;
    const res = perform((d) => changePersonaAction(d, artist.id, persona, genre || undefined));
    reportResult(res);
    if (res && res.ok !== false) { setLastMsg((res as any).message ?? ''); setGenre(''); }
  };
  const doApp = (typeId: string) => {
    const res = perform((d) => doAppearanceAction(d, artist.id, typeId));
    reportResult(res);
    if (res && (res as any).message) setLastMsg((res as any).message);
  };
  return (
    <div className="card" style={{ marginBottom: 14 }}>
      <div className="card-title">✨ 人设转型 & 宣传到场 <span className="more">转型 = 曲风 + 外形人设（Before/After）· 到场效果看状态 × 口碑 × 特质 × 疲劳</span></div>
      <div className="row wrap" style={{ gap: 6, marginBottom: 6 }}>
        <span className="chip">Before：{artist.prevPersona ? personaName(artist.prevPersona) : '—'}</span>
        <span className="chip red">当前人设：{personaName(artist.persona)}</span>
        <span className="chip">当前曲风：{GENRE_MAP[artist.genre]?.name}</span>
        {cd > 0 && <span className="chip gold">转型冷却剩 {cd} 周</span>}
        {inRv && <span className="chip blue">🦋 转型企划筹备中：{artist.reinvention?.archetype} → {GENRE_MAP[artist.reinvention?.targetGenre as GenreId]?.name}（剩 {artist.reinvention?.weeksLeft} 周）· 人设 {rvPersona ? personaName(rvPersona) : '未定'} —— 下方选择的人设会并入企划、免费随曲风一起切换</span>}
        <span className="chip">状态：体力 {Math.round(artist.energy)} · 压力 {Math.round(artist.stress)} · 疲劳 {Math.round(artist.fatigue ?? 0)}</span>
        <span className="chip">口碑：公众 {Math.round(artist.publicRep)} · 粉圈 {Math.round(artist.fandomRep)}</span>
      </div>
      <div className="section-label">外形人设 / 转型（Before → After 预览）</div>
      <div className="row wrap" style={{ gap: 5, alignItems: 'center' }}>
        {PERSONAS.map((p) => (
          <button key={p.id} className={`opt-btn ${persona === p.id ? 'sel' : ''}`} title={p.desc} onClick={() => setPersona(p.id)}>{p.icon} {p.name}</button>
        ))}
      </div>
      <div className="row wrap" style={{ gap: 6, alignItems: 'center', marginTop: 6 }}>
        <span className="small b">同时改曲风（可选）</span>
        <select className="input small" style={{ padding: '3px 6px', width: 'auto' }} value={genre} onChange={(e) => setGenre(e.target.value as any)}>
          <option value="">保持 {GENRE_MAP[artist.genre]?.name}</option>
          {genreGroups.map((grp) => (
            <optgroup key={grp.key} label={`${grp.icon} ${grp.name}`}>
              {grp.genres.map((g) => <option key={g.id} value={g.id}>{g.name}{g.id === artist.genre ? '（当前）' : ''}</option>)}
            </optgroup>
          ))}
        </select>
        <span className="chip">After：{personaName(persona)} × {GENRE_MAP[(genre || artist.genre) as GenreId]?.name}</span>
        <button className="btn small primary" disabled={inRv ? persona === (rvPersona ?? artist.persona ?? 'clean') : (cd > 0 || (persona === (artist.persona ?? 'clean') && !genreChanged))} onClick={doPersona}>{inRv ? `🦋 并入转型企划（不另收费${rvPersona ? ` · 已选 ${personaName(rvPersona)}` : ''}）` : `🦋 执行转型（${fmtMoney(cost)}）`}</button>
        <span className="tiny muted">{genreChanged ? '曲风 + 人设全面转型：花费更高，老粉流失更多，但话题 +12、新粉与路人盘显著增加。' : '仅换人设与造型：花费较低，话题 +6，粉圈有短暂适应期。'}</span>
      </div>
      <div className="section-label" style={{ marginTop: 10 }}>宣传 / 到场活动（四档判定：名场面 / 正常 / 无效 / 翻车）</div>
      <div className="row wrap" style={{ gap: 5, alignItems: 'center' }}>
        {APPEARANCE_TYPES.map((a) => (
          <button key={a.id} className="btn small" title={a.desc} onClick={() => doApp(a.id)}>{a.icon} {a.name} · {fmtMoney(Math.round(a.costBase * scale))}</button>
        ))}
      </div>
      <div className="tiny muted" style={{ marginTop: 5 }}>同样的活动，状态差/疲劳高/口碑崩/抗拒曝光（综艺电台）时可能白花钱甚至翻车；体力足、口碑好、魅力舞台强、人设匹配时才有机会出「名场面」（话题 +9、双口碑上涨、路人盘 +1.8%、在宣作品热度 +6 且销量 2 周 ×1.1）。每类活动冷却 2 周。</div>
      {lastMsg && <div className="notice small" style={{ marginTop: 6 }}>📣 {lastMsg}</div>}
    </div>
  );
}

void changePersona; void doAppearance;
