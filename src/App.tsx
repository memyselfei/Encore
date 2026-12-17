/* 应用主框架：主菜单 / 侧边导航 / 顶栏 / 页面路由 / 弹窗 / 年度总结与时代切换 */
import React, { useEffect, useRef, useState } from 'react';
import { useStore, reportResult, type PageId } from './store';
import { MainMenu } from './ui/Menu';
import { Modal, fmtMoney, NewsList } from './ui/components';
import { ERAS, eraForYear, eraById, formulaSummaryText, albumRuleNoteFor } from './game/eras';
import { ackSummary, ackEra } from './game/actions';
import { DashboardPage } from './ui/pages/Dashboard';
import { ChartsPage } from './ui/pages/Charts';
import { RosterPage } from './ui/pages/Roster';
import { ScoutPage } from './ui/pages/Scout';
import { StudioPage } from './ui/pages/Studio';
import { ReleasesPage } from './ui/pages/Releases';
import { GlobalPage } from './ui/pages/Global';
import { ToursPage } from './ui/pages/Tours';
import { InboxPage } from './ui/pages/Inbox';
import { CompanyPage } from './ui/pages/Company';
import { ArtistEraPage } from './ui/pages/ArtistEra';
import { WorkPage } from './ui/pages/Work';
import { JapanPage } from './ui/pages/Japan';
import { RivalsPage } from './ui/pages/Rivals';
import { GameModals } from './ui/modals';
import { useAudio, TRACK_BY_ID, eraBgmGenre, primeAudioUnlock, playSfx } from './audio';

const NAV: { id: PageId; label: string; icon: string; sepBefore?: string }[] = [
  { id: 'dashboard', label: '总览工作台', icon: '🏠' },
  { id: 'studio', label: '制作企划', icon: '🎛️', sepBefore: '音乐制作' },
  { id: 'releases', label: '发行与打单', icon: '💿' },
  { id: 'charts', label: '榜单中心', icon: '🏆' },
  { id: 'roster', label: '旗下艺人', icon: '🎤' },
  { id: 'scout', label: '星探与签约', icon: '🔍' },
  { id: 'japan', label: '日本企划', icon: '🗾', sepBefore: '市场与现场' },
  { id: 'global', label: '全球市场', icon: '🌍' },
  { id: 'rivals', label: '竞争公司', icon: '⚔️' },
  { id: 'tours', label: '巡演与周边', icon: '🎫' },
  { id: 'inbox', label: '收件箱', icon: '📥', sepBefore: '经营' },
  { id: 'company', label: '公司与财务', icon: '🏢' },
];

const AUTO_OPTS = [
  { n: 1, label: '+1 周' },
  { n: 4, label: '+4 周' },
  { n: 13, label: '+13 周' },
  { n: 52, label: '+1 年' },
];

function VinylIcon({ color }: { color?: string }) {
  return (
    <svg className="brand-vinyl" viewBox="0 0 48 48" role="img" aria-label="厂牌唱片徽标">
      <circle cx="24" cy="24" r="23" fill="#0f0b08" />
      <circle cx="24" cy="24" r="20" fill="none" stroke="#3a2c22" strokeWidth="1" />
      <circle cx="24" cy="24" r="16" fill="none" stroke="#33261d" strokeWidth="1" />
      <circle cx="24" cy="24" r="12" fill="none" stroke="#2e2219" strokeWidth="1" />
      <circle cx="24" cy="24" r="8.5" fill={color || '#c8412d'} />
      <circle cx="24" cy="24" r="3" fill="#f4d28a" />
      <circle cx="24" cy="24" r="1.2" fill="#17120e" />
    </svg>
  );
}

function TopBar({ onMenu, theme, onToggleTheme }: { onMenu: () => void; theme: 'light' | 'dark'; onToggleTheme: () => void }) {
  const { state, advance, advanceAuto } = useStore();
  const [autoN, setAutoN] = useState(4);
  const auPlaying = useAudio((s) => s.playing);
  const auTrackId = useAudio((s) => s.trackId);
  const auMuted = useAudio((s) => s.muted);
  if (!state) return null;
  const curTrack = TRACK_BY_ID[auTrackId];
  const era = eraForYear(state.date.year);
  const rep = state.finance.lastWeek;
  const pending = state.pendingEvents.length;
  return (
    <div className="topbar">
      <button className="menu-btn" onClick={onMenu} aria-label="打开导航菜单" title="导航菜单">☰</button>
      <span className="top-label-dot" style={{ background: 'var(--label-color)' }} title={`${state.label.name} · 公司代表色`} />
      <div className="top-date">
        <span className="d1">{state.date.year} 年 · 第 {state.date.week} 周</span>
        <span className="d2">{era.name} · {era.singleChartName} / {era.albumChartName} · {state.sandbox ? '沙盒模式' : ''}</span>
      </div>
      <div className={`money-pill ${state.label.cash < 0 ? 'neg' : ''}`} title="公司现金">
        <span className="m1">{fmtMoney(state.label.cash, false)}</span>
        <span className="m2">现金 {rep ? `· 上周净额 ${rep.net >= 0 ? '+' : '-'}${fmtMoney(Math.abs(rep.net))}` : ''}</span>
      </div>
      <div className="money-pill" title="厂牌声望">
        <span className="m1">{Math.round(state.label.fame)} <span style={{ fontSize: 12 }}>/ 100</span></span>
        <span className="m2">厂牌声望 · 艺人 {state.artists.length} 组</span>
      </div>
      <div className="top-spacer" />
      <button className={`music-pill ${auPlaying ? 'on' : ''} ${auMuted ? 'muted' : ''}`} onClick={() => useStore.getState().openModal({ type: 'music' })} title={`原创 OST：${curTrack?.title ?? ''}（${curTrack?.genreName ?? ''}）· 点击打开音乐播放器与年代画集`}>
        <span className="mp-note">♫</span>
        {auPlaying ? <span className="eq-mini"><i /><i /><i /></span> : <span className="mp-note" style={{ opacity: .5 }}>♪</span>}
        <span className="mp-title">{auMuted ? '已静音' : (curTrack?.title ?? '原创 OST')}</span>
      </button>
      <button className="btn small ghost theme-toggle" onClick={onToggleTheme} title={theme === 'dark' ? '切换到浅色主题' : '切换到夜间模式'}>{theme === 'dark' ? '☀️' : '🌙'}<span className="theme-label">{theme === 'dark' ? '浅色' : '夜间'}</span></button>
      {pending > 0 && (
        <button className="btn small" style={{ background: '#f6dcd4', borderColor: 'rgba(178,58,44,.4)', color: '#9c3620' }} onClick={() => useStore.getState().setPage('inbox')}>
          📨 {pending} 件待决事件
        </button>
      )}
      <div className="adv-group">
        <button className="btn primary" onClick={() => { playSfx('week_tick'); advance(); }} title="推进一周（空格键）">▶ 推进 1 周</button>
        <select className="btn-auto-select" value={autoN} onChange={(e) => setAutoN(Number(e.target.value))} title="连续推进直到事件/年终/换时代自动停下">
          {AUTO_OPTS.map((o) => <option key={o.n} value={o.n}>连续推进 {o.label}</option>)}
        </select>
        <button className="btn teal" onClick={() => { playSfx('week_tick'); advanceAuto(autoN); }}>⏩ 执行</button>
      </div>
    </div>
  );
}

function Sidebar({ onNavigate, theme, onToggleTheme }: { onNavigate?: () => void; theme: 'light' | 'dark'; onToggleTheme: () => void }) {
  const { state, page, setPage, openModal } = useStore();
  if (!state) return null;
  const era = eraForYear(state.date.year);
  const pending = state.pendingEvents.length;
  const syncN = state.syncOffers.length;
  const bookN = state.bookings.offers.length;
  return (
    <div className="sidebar">
      <div className="brand">
        <span title={`${state.label.name} · 公司代表色`} style={{ display: 'inline-flex' }}><VinylIcon color={state.label.color} /></span>
        <div>
          <div className="brand-name">{state.label.name}</div>
          <div className="brand-sub">ENCORE · 金曲年代</div>
        </div>
      </div>
      <div className="brand-era" style={{ marginLeft: 6, alignSelf: 'flex-start' }}>{era.name}</div>
      <div className="nav">
        {NAV.map((n) => (
          <React.Fragment key={n.id}>
            {n.sepBefore && <div className="nav-sep">{n.sepBefore}</div>}
            <button className={`nav-item ${(page === n.id || (n.id === 'roster' && page === 'artistEra') || (n.id === 'releases' && page === 'work')) ? 'active' : ''}`} onClick={() => { setPage(n.id); onNavigate?.(); }}>
              <span className="ico">{n.icon}</span>
              <span>{n.label}</span>
              {n.id === 'inbox' && pending > 0 && <span className="badge">{pending}</span>}
              {n.id === 'inbox' && pending === 0 && (syncN + bookN) > 0 && <span className="badge" style={{ background: '#c08a2e' }}>{syncN + bookN}</span>}
            </button>
          </React.Fragment>
        ))}
      </div>
      <div className="sidebar-foot">
        <button className="side-btn" onClick={() => { openModal({ type: 'cheats' }); onNavigate?.(); }}>🧪 作弊模式</button>
        <button className="side-btn" onClick={onToggleTheme}>{theme === 'dark' ? '☀️ 切换浅色主题' : '🌙 切换夜间模式'}</button>
        <button className="side-btn" onClick={() => { openModal({ type: 'saves' }); onNavigate?.(); }}>💾 存档 / 读档</button>
        <button className="side-btn" onClick={() => { openModal({ type: 'music' }); onNavigate?.(); }}>🎵 音乐播放器 · OST 与画集</button>
        <button className="side-btn" onClick={() => { openModal({ type: 'help' }); onNavigate?.(); }}>📖 规则百科与帮助</button>
        <button className="side-btn" onClick={() => { onNavigate?.(); void useStore.getState().quitToMenu(); }}>🚪 保存并返回主菜单</button>
        <div className="tiny" style={{ opacity: .42, textAlign: 'center', paddingTop: 2, letterSpacing: .3 }}>更新版 · 2026-12-17 · r33</div>
      </div>
    </div>
  );
}

function YearEndModal({ year, onClose }: { year: number; onClose: () => void }) {
  const state = useStore((s) => s.state)!;
  const sum = state.summaries.find((x) => x.year === year);
  const [tab, setTab] = useState<'year' | 'awards' | 'news'>('year');
  if (!sum) return null;
  const awards = sum.awards;
  return (
    <Modal title={`🎊 ${year} 年度音乐盛典 · 年终总结`} sub={sum.headline} icon="🏆" size="wide" onClose={onClose}
      footer={<button className="btn primary" onClick={onClose}>开启 {year + 1} 年 →</button>}>
      <div className="tabs">
        <button className={`tab ${tab === 'year' ? 'active' : ''}`} onClick={() => setTab('year')}>年度榜单</button>
        <button className={`tab ${tab === 'awards' ? 'active' : ''}`} onClick={() => setTab('awards')}>年度大奖</button>
        <button className={`tab ${tab === 'news' ? 'active' : ''}`} onClick={() => setTab('news')}>年度大事记</button>
      </div>
      {tab === 'year' && (
        <div className="col">
          <div className="grid g2">
            <div className="card flat">
              <div className="card-title">🎵 {year} 年度单曲榜 Top 10</div>
              {sum.singlesTop10.length === 0 && <div className="empty">今年还没有上榜单曲。</div>}
              {sum.singlesTop10.map((e, i) => (
                <div key={e.id} className="list-row" style={{ padding: '6px 0' }}>
                  <span className="rank-num" style={{ fontSize: 16, width: 26 }}>{i + 1}</span>
                  <div className="grow"><div className="b">{e.title}</div><div className="tiny muted">{e.artist}</div></div>
                  <span className="mono small">{Math.round(e.points).toLocaleString()} 点</span>
                </div>
              ))}
            </div>
            <div className="card flat">
              <div className="card-title">💿 {year} 年度专辑榜 Top 10</div>
              {sum.albumsTop10.length === 0 && <div className="empty">今年还没有上榜专辑。</div>}
              {sum.albumsTop10.map((e, i) => (
                <div key={e.id} className="list-row" style={{ padding: '6px 0' }}>
                  <span className="rank-num" style={{ fontSize: 16, width: 26 }}>{i + 1}</span>
                  <div className="grow"><div className="b">{e.title}</div><div className="tiny muted">{e.artist}</div></div>
                  <span className="mono small">{Math.round(e.points).toLocaleString()} 点</span>
                </div>
              ))}
            </div>
          </div>
          <div className="kpi-row">
            <div className="kpi"><div className="k">年度冠军单曲</div><div className="v" style={{ fontSize: 13 }}>{sum.yearEndSingle?.title ?? '—'}</div><div className="s">{sum.yearEndSingle?.artist ?? ''}</div></div>
            <div className="kpi"><div className="k">年度冠军专辑</div><div className="v" style={{ fontSize: 13 }}>{sum.yearEndAlbum?.title ?? '—'}</div><div className="s">{sum.yearEndAlbum?.artist ?? ''}</div></div>
            <div className="kpi"><div className="k">旗下作品入年榜</div><div className="v">{sum.playerSinglesOnYearEnd + sum.playerAlbumsOnYearEnd} 首/张</div><div className="s">单曲 {sum.playerSinglesOnYearEnd} · 专辑 {sum.playerAlbumsOnYearEnd}</div></div>
            <div className="kpi"><div className="k">年末现金</div><div className="v">{fmtMoney(sum.cashEnd)}</div><div className="s">年度净变动 {sum.netWorthChange >= 0 ? '+' : '-'}{fmtMoney(Math.abs(sum.netWorthChange))}</div></div>
          </div>
          {(sum.playerBestSingle || sum.playerBestAlbum) && (
            <div className="notice good">
              🌟 旗下年度最佳：{sum.playerBestSingle && <>单曲《{sum.playerBestSingle.title}》（{sum.playerBestSingle.artist}）年榜第 <b>{sum.playerBestSingle.pos}</b> 名</>}{sum.playerBestSingle && sum.playerBestAlbum ? '；' : ''}{sum.playerBestAlbum && <>专辑《{sum.playerBestAlbum.title}》（{sum.playerBestAlbum.artist}）年榜第 <b>{sum.playerBestAlbum.pos}</b> 名</>}
            </div>
          )}
          {sum.newEraName && <div className="notice blue">🕰️ 新的一年，乐坛进入「{sum.newEraName}」：榜单规则与流行风向都将变化。</div>}
        </div>
      )}
      {tab === 'awards' && (
        <div className="col">
          {sum.playerAwardsWon.length > 0 && <div className="notice good"><b>🎉 旗下艺人今年斩获：</b>{sum.playerAwardsWon.join('；')}</div>}
          {(['grammy', 'vma', 'ama'] as const).map((k) => {
            const a = (awards as any)[k];
            if (!a) return null;
            const names: Record<string, string> = { grammy: '🏆 格莱美大奖', vma: '📺 MTV 音乐录影带大奖', ama: '🎤 全美音乐奖' };
            return (
              <div key={k} className="card flat">
                <div className="card-title">{names[k]}</div>
                {(a.categories ?? []).length === 0 && <div className="tiny muted">{a.note ?? '今年未颁发。'}</div>}
                {(a.categories ?? []).map((c: any, i: number) => (
                  <div key={i} className="list-row">
                    <div className="grow"><div className="b small">{c.name}</div><div className="small">获奖：<span className="accent b">{c.winner?.name ?? c.winnerName ?? '—'}</span></div>
                      {c.nominees?.length > 0 && <div className="tiny muted">提名：{c.nominees.map((n: any) => n.name ?? n).join('、')}</div>}
                    </div>
                  </div>
                ))}
              </div>
            );
          })}
          {(awards as any).note && <div className="tiny muted">{(awards as any).note}</div>}
        </div>
      )}
      {tab === 'news' && (
        <div>
          <NewsList items={state.news.filter((n) => n.year === year).slice(0, 60)} limit={60} />
        </div>
      )}
    </Modal>
  );
}

function EraTransitionModal({ eraId, onClose }: { eraId: string; onClose: () => void }) {
  const era = eraById(eraId) ?? ERAS[ERAS.length - 1];
  const year = era?.from ?? 1960;
  return (
    <Modal title={`🕰️ 时代变了：${era?.name ?? '新时代'}`} sub={era?.tagline} icon="🎼" onClose={onClose}
      footer={<button className="btn primary" onClick={onClose}>迎接新时代 →</button>}>
      {era ? (
        <div className="col">
          <div className="notice" style={{ background: era.theme.chip, borderColor: era.theme.accent }}>
            <div style={{ fontFamily: 'var(--font-d)', fontSize: 17, color: era.theme.accent }}>{era.from} — {era.to} · {era.name}</div>
            <div className="small" style={{ marginTop: 4 }}>{era.desc}</div>
          </div>
          <div><b>📊 单曲榜变成：{era.singleChartName}</b><div className="small muted">{formulaSummaryText(Math.max(year, era.from))}</div></div>
          <div><b>💿 专辑榜变成：{era.albumChartName}</b><div className="small muted">{albumRuleNoteFor(Math.max(year, era.from))}</div></div>
          <div className="notice blue">电台格局、流行曲风、发行格式与冲榜手段都会随年代更迭：到「制作企划」「发行与打单」「规则百科」查看本年代可用的新玩法。</div>
        </div>
      ) : <div className="empty">新时代已经到来。</div>}
    </Modal>
  );
}

const MOBILE_TABS: { id: PageId; label: string; icon: string }[] = [
  { id: 'dashboard', label: '总览', icon: '🏠' },
  { id: 'charts', label: '榜单', icon: '🏆' },
  { id: 'roster', label: '艺人', icon: '🎤' },
  { id: 'releases', label: '发行', icon: '💿' },
  { id: 'company', label: '公司', icon: '🏢' },
];

/** iPad / 平板竖屏底部标签栏（5 个主入口 + 更多打开抽屉） */
function MobileTabBar({ onMore }: { onMore: () => void }) {
  const { page, setPage, state } = useStore();
  const pending = state?.pendingEvents.length ?? 0;
  const isOn = (id: PageId) => page === id || (id === 'roster' && page === 'artistEra') || (id === 'releases' && page === 'work');
  return (
    <div className="mobile-tabbar">
      {MOBILE_TABS.map((t) => (
        <button key={t.id} className={`mtab ${isOn(t.id) ? 'on' : ''}`} onClick={() => setPage(t.id)}>
          <span className="mi">{t.icon}</span><span>{t.label}</span>
          {t.id === 'dashboard' && pending > 0 && <i className="mbadge">{pending}</i>}
        </button>
      ))}
      <button className="mtab" onClick={onMore}><span className="mi">☰</span><span>更多</span></button>
    </div>
  );
}

/** 开场启动页（每次会话首次进入显示一次；点击任意处或按任意键进入并解锁音频） */
function SplashGate({ onEnter }: { onEnter: () => void }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') onEnter(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onEnter]);
  return (
    <div className="splash-gate" style={{ backgroundImage: 'url(./art/splash.png)' }} onClick={onEnter} role="button" aria-label="点击任意处进入金曲年代">
      <div className="splash-shade" />
      <div className="splash-content">
        <div className="splash-kicker">RECORD LABEL SIMULATION · 1950 — 未来</div>
        <h1 className="splash-title">金曲年代 <em>ENCORE</em></h1>
        <div className="splash-tag">从一间小车库开始，经营属于你的唱片与经纪帝国</div>
        <div className="splash-load"><i /></div>
        <div className="splash-note">原创 68 首曲风配乐 · 18 幅年代画卷 · 40 个音效 正在就绪</div>
        <div className="splash-enter">点击任意处开始 · 建议开启声音 🎧</div>
      </div>
      <div className="splash-foot">金曲年代 ENCORE · 原创配乐与画卷均为程序合成 · 本地单机</div>
    </div>
  );
}

export default function App() {
  const { screen, state, modal, toasts, dismissToast, perform, boot, page, activeReleaseId, activeArtistId } = useStore();
  const [seenSummary, setSeenSummary] = useState<number | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [splash, setSplash] = useState<boolean>(() => { try { return sessionStorage.getItem('encore-splash-done') !== '1'; } catch { return true; } });
  const dismissSplash = () => { setSplash(false); try { sessionStorage.setItem('encore-splash-done', '1'); } catch { /* ignore */ } useAudio.getState().unlock(); if (useStore.getState().screen !== 'menu') playSfx('whoosh'); };
  const [theme, setTheme] = useState<'light' | 'dark'>(() => { try { return localStorage.getItem('encore-theme') === 'dark' ? 'dark' : 'light'; } catch { return 'light'; } });
  const toggleTheme = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'));
  useEffect(() => { document.documentElement.dataset.theme = theme; try { localStorage.setItem('encore-theme', theme); } catch { /* ignore */ } }, [theme]);

  useEffect(() => { void boot(); }, []);
  useEffect(() => { primeAudioUnlock(); }, []);
  // 全局界面点击音效（按钮 / 选项卡 / 标签页 / 导航等）
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const t = e.target as HTMLElement | null;
      const el = t?.closest?.('button, .pick-card, .opt-btn, .tab, .nav-item, .side-btn, .save-slot, .swatch, .ost-track, .art-card') as HTMLElement | null;
      if (!el) return;
      if ((el as HTMLButtonElement).disabled) return;
      playSfx('click');
    };
    window.addEventListener('click', onClick);
    return () => window.removeEventListener('click', onClick);
  }, []);
  // 按场景自动切换曲风配乐（主菜单/年代 → 作品/艺人/企划/谈判对象曲风）
  const bgmCtxRef = useRef<string>('');
  useEffect(() => {
    let g = 'pop';
    if (screen === 'game' && state) {
      g = eraBgmGenre(state.date.year);
      if (page === 'work' && activeReleaseId) { const r = state.releases.find((x) => x.id === activeReleaseId); if (r) g = r.genre; }
      else if (page === 'artistEra' && activeArtistId) { const a = state.artists.find((x) => x.id === activeArtistId) ?? state.alumni.find((x) => x.id === activeArtistId); if (a) g = a.genre; }
      else if (modal?.type === 'negotiate') { const c = state.scoutPool.find((x) => x.id === modal.candidateId); if (c) g = c.artist.genre; }
      else if (modal?.type === 'newProject' || modal?.type === 'releaseWizard') { const pid = (modal as any).projectId; const p = pid ? state.projects.find((x) => x.id === pid) : undefined; if (p) g = p.genre; }
      else if (modal?.type === 'artist') { const a = state.artists.find((x) => x.id === modal.artistId) ?? state.alumni.find((x) => x.id === modal.artistId); if (a) g = a.genre; }
    }
    if (bgmCtxRef.current !== g) { bgmCtxRef.current = g; useAudio.getState().setGenre(g); }
  }, [screen, page, activeReleaseId, activeArtistId, modal, state?.date.year]);
  // 登顶 Hot 100 / Billboard 200 时播放冠军号角
  const lastAbsRef = useRef<number>(-1);
  useEffect(() => {
    if (screen !== 'game' || !state) return;
    const aw = state.date.absWeek;
    if (lastAbsRef.current === aw) return;
    const prev = lastAbsRef.current; lastAbsRef.current = aw;
    if (prev < 0) return;
    const t1s = state.charts.lastSingles[0]; const t1a = state.charts.lastAlbums[0];
    if (t1s?.isPlayer && t1s?.pos === 1) playSfx('no1_fanfare');
    else if (t1a?.isPlayer && t1a?.pos === 1) playSfx('no1_fanfare');
  }, [screen, state?.date.absWeek]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (document.querySelector('.splash-gate')) return;
      if (e.code === 'Space' && useStore.getState().screen === 'game' && !useStore.getState().modal) {
        e.preventDefault();
        playSfx('week_tick');
        useStore.getState().advance();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (screen === 'menu' || !state) return <><MainMenu />{splash && <SplashGate onEnter={dismissSplash} />}<Toasts toasts={toasts} dismiss={dismissToast} /></>;

  const era = eraForYear(state.date.year);
  const decadeArt = Math.max(1950, Math.min(2020, Math.floor(state.date.year / 10) * 10));
  const pageArt = page === 'dashboard' ? `era_${decadeArt}` : page === 'studio' ? 'studio' : page === 'charts' || page === 'work' ? 'charts' : page === 'roster' || page === 'artistEra' ? 'stage' : page === 'scout' ? 'radio' : page === 'tours' ? 'tour' : page === 'global' || page === 'japan' ? 'global' : page === 'rivals' ? 'rivals' : 'office';
  const unseenYear = state.summaries.reduce((mx, s) => Math.max(mx, s.year), -1) > (state.lastSeenSummaryYear ?? state.startYear - 1)
    ? Math.max(...state.summaries.map((s) => s.year))
    : null;
  const summaryToShow = unseenYear != null && seenSummary !== unseenYear ? unseenYear : null;
  const eraPending = state.eraTransitionPending && state.eraTransitionPending !== state.lastSeenEraId ? state.eraTransitionPending : null;

  const closeSummary = () => {
    if (summaryToShow == null) return;
    perform((d) => ackSummary(d, summaryToShow));
    setSeenSummary(summaryToShow);
  };
  const closeEra = () => {
    perform((d) => ackEra(d));
  };

  return (
    <div className={`app ${drawerOpen ? 'drawer-open' : ''}`} style={{ ['--accent' as any]: era.theme.accent, ['--accent-2' as any]: era.theme.accent2, ['--gold' as any]: era.theme.gold, ['--label-color' as any]: state.label.color || era.theme.accent }}>
      <Sidebar onNavigate={() => setDrawerOpen(false)} theme={theme} onToggleTheme={toggleTheme} />
      {drawerOpen && <div className="drawer-mask" onClick={() => setDrawerOpen(false)} />}
      <div className="main">
        <TopBar onMenu={() => setDrawerOpen(true)} theme={theme} onToggleTheme={toggleTheme} />
        <div className="content content-art" id="main-content" style={{ ['--page-art' as any]: `url(./art/${pageArt}.png)` }}>
          <PageRouter />
        </div>
        <MobileTabBar onMore={() => setDrawerOpen(true)} />
      </div>
      {modal && <GameModals />}
      {eraPending && !modal && <EraTransitionModal eraId={eraPending} onClose={closeEra} />}
      {summaryToShow != null && !modal && !eraPending && <YearEndModal year={summaryToShow} onClose={closeSummary} />}
      {state.gameOver && (
        <div className="modal-mask">
          <div className="modal narrow">
            <div className="modal-head"><span style={{ fontSize: 24 }}>💀</span><div><h3>公司宣告破产</h3><div className="sub">{state.gameOver.year} 年 · 第 {state.gameOver.week} 周</div></div></div>
            <div className="modal-body">
              <p>{state.gameOver.reason}</p>
              <p className="muted small">你曾把公司带到厂牌声望 {Math.round(state.label.fame)}、累计冠军单曲 {state.records.no1Singles.length} 首、累计总收入 {fmtMoney(state.label.totalRevenue)}。</p>
              <button className="btn primary block" onClick={() => void useStore.getState().quitToMenu()}>返回主菜单重新开始</button>
            </div>
          </div>
        </div>
      )}
      {splash && <SplashGate onEnter={dismissSplash} />}
      <Toasts toasts={toasts} dismiss={dismissToast} />
    </div>
  );
}

function PageRouter() {
  const page = useStore((s) => s.page);
  switch (page) {
    case 'dashboard': return <DashboardPage />;
    case 'artistEra': return <ArtistEraPage />;
    case 'work': return <WorkPage />;
    case 'charts': return <ChartsPage />;
    case 'roster': return <RosterPage />;
    case 'scout': return <ScoutPage />;
    case 'studio': return <StudioPage />;
    case 'releases': return <ReleasesPage />;
    case 'japan': return <JapanPage />;
    case 'global': return <GlobalPage />;
    case 'rivals': return <RivalsPage />;
    case 'tours': return <ToursPage />;
    case 'inbox': return <InboxPage />;
    case 'company': return <CompanyPage />;
    default: return <DashboardPage />;
  }
}

function Toasts({ toasts, dismiss }: { toasts: { id: number; msg: string; tone: string }[]; dismiss: (id: number) => void }) {
  return (
    <div className="toasts">
      {toasts.map((t) => <div key={t.id} className={`toast ${t.tone}`} onClick={() => dismiss(t.id)}>{t.msg}</div>)}
    </div>
  );
}

export { reportResult };
