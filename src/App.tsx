/* 应用主框架：主菜单 / 侧边导航 / 顶栏 / 页面路由 / 弹窗 / 年度总结与时代切换 */
import React, { useEffect, useRef, useState } from 'react';
import { useStore, reportResult, type PageId } from './store';
import { MainMenu } from './ui/Menu';
import { Modal, fmtMoney, NewsList } from './ui/components';
import { ERAS, eraForYear, eraById, formulaSummaryText, albumRuleNoteFor } from './game/eras';
import { ackSummary, ackEra } from './game/actions';
import { DashboardPage } from './ui/pages/Dashboard';
import { StandaloneWindow } from './ui/StandaloneWindow';
import { GameModals } from './ui/modals';
import { useAudio, TRACK_BY_ID, eraBgmGenre, primeAudioUnlock, playSfx } from './audio';
import { awardsEditionLabel } from './game/awards';
import type { AwardResult, YearAwards } from './game/types';
import { ensureFinanceMeeting, setFinanceVerdict, signFinanceMeeting } from './game/financemeeting';

const NAV: { id: PageId; label: string; icon: string; sepBefore?: string }[] = [
  { id: 'dashboard', label: '总览工作台', icon: '🏠' },
  { id: 'studio', label: '制作企划', icon: '🎛️', sepBefore: '音乐制作' },
  { id: 'releases', label: '发行与打单', icon: '💿' },
  { id: 'charts', label: '榜单中心', icon: '🏆' },
  { id: 'singers', label: '歌手榜', icon: '🎙️' },
  { id: 'community', label: '乐迷论坛', icon: '📣' },
  { id: 'roster', label: '旗下艺人', icon: '🎤' },
  { id: 'scout', label: '星探与签约', icon: '🔍' },
  { id: 'global', label: '全球市场', icon: '🌍', sepBefore: '市场与现场' },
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
      <defs>
        <linearGradient id="brandGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#9b7bff" />
          <stop offset="0.55" stopColor="#5b7cfa" />
          <stop offset="1" stopColor="#22d3ee" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="44" height="44" rx="14" fill="url(#brandGrad)" />
      <circle cx="24" cy="24" r="13.5" fill="rgba(255,255,255,.12)" stroke="rgba(255,255,255,.35)" strokeWidth="1.2" />
      <circle cx="24" cy="24" r="8.8" fill="#0a0f1e" opacity=".86" />
      <circle cx="24" cy="24" r="3.2" fill={color || '#ffffff'} />
      <circle cx="24" cy="24" r="1.2" fill="#0a0f1e" />
    </svg>
  );
}

function TopBar({ onMenu, theme, onToggleTheme }: { onMenu: () => void; theme: 'light' | 'dark'; onToggleTheme: () => void }) {
  const { state, advance, advanceAuto, page, openWindow } = useStore();
  const [autoN, setAutoN] = useState(4);
  const auPlaying = useAudio((s) => s.playing);
  const auTrackId = useAudio((s) => s.trackId);
  const auMuted = useAudio((s) => s.muted);
  if (!state) return null;
  const curTrack = TRACK_BY_ID[auTrackId];
  const era = eraForYear(state.date.year);
  const rep = state.finance.lastWeek;
  const pending = state.pendingEvents.length;
  const syncN = state.syncOffers.length;
  const bookN = state.bookings.offers.length;
  return (
    <header className="topbar">
      <div className="topbar-row topbar-head">
        <button className="menu-btn" onClick={onMenu} aria-label="打开导航菜单" title="导航菜单">☰</button>
        <div className="brand top-brand">
          <span title={`${state.label.name} · 公司代表色`} style={{ display: 'inline-flex' }}><VinylIcon color={state.label.color} /></span>
          <div className="top-brand-text">
            <div className="brand-name">{state.label.name}</div>
            <div className="brand-sub">ENCORE · 金曲年代</div>
          </div>
          <span className="brand-era">{era.name}</span>
        </div>
        <nav className="nav top-nav" aria-label="主导航">
          {NAV.map((n) => (
            <React.Fragment key={n.id}>
              {n.sepBefore && <div className="nav-sep" aria-hidden>{n.sepBefore}</div>}
              <button className={`nav-item ${(page === n.id || (n.id === 'roster' && page === 'artistEra') || (n.id === 'releases' && page === 'work')) ? 'active' : ''}`} onClick={() => openWindow(n.id)} title={n.id === 'dashboard' ? '回到总览工作台（关闭已打开的窗口）' : `以独立页面窗口打开：${n.label}（可返回、可点 ✕ 关闭）`}>
                <span className="ico">{n.icon}</span>
                <span>{n.label}</span>
                {n.id === 'inbox' && pending > 0 && <span className="badge">{pending}</span>}
                {n.id === 'inbox' && pending === 0 && (syncN + bookN) > 0 && <span className="badge" style={{ background: '#c08a2e' }}>{syncN + bookN}</span>}
              </button>
            </React.Fragment>
          ))}
        </nav>
      </div>
      <div className="topbar-row topbar-status">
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
          <button className="btn small pending-pill" onClick={() => useStore.getState().openWindow('inbox')}>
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
    </header>
  );
}

function Sidebar({ onNavigate, theme, onToggleTheme }: { onNavigate?: () => void; theme: 'light' | 'dark'; onToggleTheme: () => void }) {
  const { state, page, openWindow, openModal } = useStore();
  if (!state) return null;
  const era = eraForYear(state.date.year);
  const pending = state.pendingEvents.length;
  const syncN = state.syncOffers.length;
  const bookN = state.bookings.offers.length;
  return (
    <aside className="sidebar" aria-label="工具坞">
      <div className="drawer-head">
        <span title={`${state.label.name} · 公司代表色`} style={{ display: 'inline-flex' }}><VinylIcon color={state.label.color} /></span>
        <div>
          <div className="brand-name">{state.label.name}</div>
          <div className="brand-sub">ENCORE · 金曲年代 · {era.name}</div>
        </div>
      </div>
      <nav className="nav drawer-nav" aria-label="页面导航">
        {NAV.map((n) => (
          <React.Fragment key={n.id}>
            {n.sepBefore && <div className="nav-sep">{n.sepBefore}</div>}
            <button className={`nav-item ${(page === n.id || (n.id === 'roster' && page === 'artistEra') || (n.id === 'releases' && page === 'work')) ? 'active' : ''}`} onClick={() => { openWindow(n.id); onNavigate?.(); }} title={n.id === 'dashboard' ? '回到总览工作台（关闭已打开的窗口）' : `以独立页面窗口打开：${n.label}（可返回、可点 ✕ 关闭）`}>
              <span className="ico">{n.icon}</span>
              <span>{n.label}</span>
              {n.id === 'inbox' && pending > 0 && <span className="badge">{pending}</span>}
              {n.id === 'inbox' && pending === 0 && (syncN + bookN) > 0 && <span className="badge" style={{ background: '#c08a2e' }}>{syncN + bookN}</span>}
            </button>
          </React.Fragment>
        ))}
      </nav>
      <div className="sidebar-foot">
        <button className="side-btn" onClick={() => { openModal({ type: 'cheats' }); onNavigate?.(); }} title="作弊模式">🧪 作弊模式</button>
        <button className="side-btn" onClick={onToggleTheme} title={theme === 'dark' ? '切换浅色主题' : '切换夜间模式'}>{theme === 'dark' ? '☀️ 切换浅色主题' : '🌙 切换夜间模式'}</button>
        <button className="side-btn" onClick={() => { openModal({ type: 'saves' }); onNavigate?.(); }} title="存档 / 读档">💾 存档 / 读档</button>
        <button className="side-btn" onClick={() => { openModal({ type: 'music' }); onNavigate?.(); }} title="音乐播放器 · OST 与画集">🎵 音乐播放器 · OST 与画集</button>
        <button className="side-btn" onClick={() => { openModal({ type: 'help' }); onNavigate?.(); }} title="规则百科与帮助">📖 规则百科与帮助</button>
        <button className="side-btn" onClick={() => { onNavigate?.(); void useStore.getState().quitToMenu(); }} title="保存并返回主菜单">🚪 保存并返回主菜单</button>
        <div className="tiny" style={{ opacity: .42, textAlign: 'center', paddingTop: 2, letterSpacing: .3 }}>更新版 · 2026-12-26 · r100</div>
      </div>
    </aside>
  );
}

function AwardsCeremony({ awards, year }: { awards: YearAwards; year: number }) {
  const shows = awards.shows ?? [];
  const skipped = awards.skipped ?? [];
  const bodies = ['grammy', 'vma', 'ama'] as const;
  const bodyLabel: Record<string, string> = { grammy: '🏆 格莱美大奖', vma: '📺 MTV 音乐录影带大奖', ama: '🎤 全美音乐奖' };
  const [revealed, setRevealed] = useState<Record<string, number>>({ grammy: 0, vma: 0, ama: 0 });
  const [allOpen, setAllOpen] = useState(false);
  const playerNoms = shows.flatMap((sh) => sh.nominees.filter((n) => n.isPlayer).map((n) => `${sh.bodyName} · ${sh.category}（${n.name}）`));
  const playerWins = shows.filter((sh) => sh.isPlayer);
  const revealOne = (body: string, max: number) => {
    setRevealed((prev) => ({ ...prev, [body]: Math.min(max, (prev[body] ?? 0) + 1) }));
  };
  const revealAll = () => {
    const next: Record<string, number> = { grammy: 0, vma: 0, ama: 0 };
    for (const b of bodies) next[b] = shows.filter((x) => x.body === b).length;
    setRevealed(next); setAllOpen(true);
  };
  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="ceremony-banner">
        <div className="ceremony-spot" />
        <div>
          <div className="ceremony-kicker">🎬 {year} 年度颁奖季 · 终审投票已结束</div>
          <div className="ceremony-title">提名只是入场券，信封拆开才算数</div>
          <div className="tiny" style={{ opacity: 0.86, marginTop: 4, lineHeight: 1.6 }}>
            格莱美为学院派两轮投票（第一轮定提名、终审定赢家），VMA / AMA 为粉丝与商业人气投票；每个类别须有至少 5 件/位合格参评，否则按规则空缺。第一轮领跑者未必笑到最后——终审爆冷也是典礼的一部分。
          </div>
        </div>
        <div className="ceremony-scoreboard">
          <div><b>{playerNoms.length}</b><span>旗下提名</span></div>
          <div><b>{playerWins.length}</b><span>旗下获奖</span></div>
        </div>
      </div>
      {playerNoms.length > 0 && (
        <div className="notice blue"><b>📜 旗下入围名单：</b>{playerNoms.join('；')}</div>
      )}
      {playerWins.length > 0 && (
        <div className="notice good"><b>🎉 最终获奖：</b>{playerWins.map((x) => `${x.bodyName}「${x.category}」${x.winnerName}`).join('；')}</div>
      )}
      <div className="row wrap" style={{ alignItems: 'center' }}>
        <button className="btn primary" onClick={revealAll} disabled={allOpen}>✉️ 按顺序揭晓全部奖项</button>
        <span className="tiny muted">也可以逐个拆信封：先看提名名单（5 位；格莱美四大通类 2019 起 8 位），再揭晓获奖者。{allOpen ? '（已全部揭晓）' : ''}</span>
      </div>
      {shows.length === 0 && <div className="empty">今年没有任何奖项进入终审（合格参评不足或颁奖礼尚未创立）。</div>}
      {bodies.map((body) => {
        const list = shows.filter((x) => x.body === body);
        if (!list.length) return null;
        const openN = allOpen ? list.length : (revealed[body] ?? 0);
        const first = list[0];
        const nextAw = list[openN];
        return (
          <div key={body} className={`ceremony-show ceremony-${body}`}>
            <div className="ceremony-hero">
              <div className="ceremony-redcarpet"><span>RED CARPET</span><i /><i /><i /><i /><i /></div>
              <div className="ceremony-hero-title">{awardsEditionLabel(body, year)}</div>
              <div className="ceremony-hero-sub">📍 {first.venue} · 🎙️ 主持：{first.host} · 🎬 颁奖嘉宾：{first.presenter} 等</div>
              <div className="ceremony-hero-note">{openN >= list.length ? '🏁 本场已落幕' : `🎥 典礼进行中 · 已揭晓 ${openN} / ${list.length} 个奖项`}</div>
            </div>
            <div className="ceremony-awards">
              {list.map((aw, idx) => {
                const open = idx < openN;
                return (
                  <div key={aw.id} className={`ceremony-award ${open ? 'open' : 'locked'} ${open && aw.isPlayer ? 'mine' : ''}`}>
                    <div className="ceremony-award-head">
                      <div>
                        <span className="chip gold">第 {idx + 1} 个信封</span>
                        <b className="ceremony-cat">{aw.category}</b>
                      </div>
                      <span className="tiny muted">颁奖嘉宾：{aw.presenter ?? '特邀嘉宾'}</span>
                    </div>
                    <div className="ceremony-nominees">
                      {aw.nominees.map((n, i) => {
                        const isWinner = open && n.name === aw.winnerName && (n.artistName ?? '') === (aw.artistName ?? '');
                        const isWinnerFallback = open && n.name === aw.winnerName;
                        const won = isWinner || isWinnerFallback;
                        return (
                          <div key={`${n.name}_${i}`} className={`ceremony-nom ${won ? 'won' : ''} ${n.isPlayer ? 'mine' : ''}`}>
                            <div className="row between">
                              <span className="small"><b>{n.isPlayer ? '🌟 ' : ''}{n.name}</b>{n.artistName && n.artistName !== n.name ? <span className="muted"> · {n.artistName}</span> : null}</span>
                              {i === 0 && <span className="chip" title="第一轮投票第一名">领跑</span>}
                              {won && <span className="chip gold">🏆 获奖</span>}
                            </div>
                            <div className="tiny muted">{n.labelName}{n.note ? ` · ${n.note}` : ''}{open ? ` · 终审分 ${n.seedScore?.toFixed(1) ?? '—'} 起` : ''}</div>
                          </div>
                        );
                      })}
                    </div>
                    {!open && (
                      <div className="ceremony-envelope">
                        <div className="ceremony-envelope-ico">✉️</div>
                        <div className="grow">
                          <div className="small b">获奖者尚未揭晓</div>
                          <div className="tiny muted">五位提名者都在台下屏息等待；第一轮领跑者：{aw.seedLeader ?? '—'}</div>
                        </div>
                        {idx === openN && (
                          <button className="btn primary" onClick={() => revealOne(body, list.length)}>拆开信封</button>
                        )}
                      </div>
                    )}
                    {open && (
                      <div className="ceremony-winner">
                        <div className="ceremony-winner-main">
                          <div className="tiny muted">🏆 最终获奖者</div>
                          <div className="ceremony-winner-name">{aw.isPlayer ? '🌟 ' : ''}{aw.winnerName}</div>
                          {aw.artistName && aw.artistName !== aw.winnerName && <div className="small muted">{aw.artistName} · {aw.labelName}</div>}
                        </div>
                        <div className="ceremony-winner-meta">
                          {aw.isUpset && <span className="chip red">爆冷！第一轮领跑者 {aw.seedLeader} 落败</span>}
                          {!aw.isUpset && <span className="chip green">守住领跑</span>}
                          {aw.isPlayer && <span className="chip gold">旗下获奖</span>}
                          <div className="tiny muted" style={{ marginTop: 4 }}>{aw.detail}{aw.runnerUpName ? ` · 险胜 ${aw.runnerUpName}（差 ${aw.voteMargin ?? '—'} 分）` : ''}</div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            {openN < list.length && (
              <div className="row" style={{ marginTop: 8 }}>
                <button className="btn" onClick={() => revealOne(body, list.length)}>✉️ 揭晓下一个：{nextAw?.category}</button>
              </div>
            )}
          </div>
        );
      })}
      {skipped.length > 0 && (
        <div className="card flat"><div className="card-title">📭 本届空缺（合格参评不足 5 件/位，按规则不颁发）</div>{skipped.map((x) => <div key={x.bodyName + x.category} className="small" style={{ padding: '3px 0' }}>{x.bodyName}「{x.category}」：{x.reason}</div>)}</div>
      )}
    </div>
  );
}

/** r1020：年度财务大会 —— 员工部门逐作品出分析与建议（含离队歌手作品），老板最后拍板（可逐项修改） */
function FinanceMeetingTab({ year }: { year: number }) {
  const state = useStore((s) => s.state)!;
  const perform = useStore((s) => s.perform);
  const toast = useStore((s) => s.toast);
  const [filter, setFilter] = useState<'all' | 'active' | 'former' | 'boost' | 'cut'>('all');
  const meeting = state.financeMeetings?.find((m) => m.year === year);
  if (!meeting) {
    return (
      <div className="col">
        <div className="notice small">今年还没有财务大会记录（旧存档或本局刚开局）。可让财务部按今年已有的作品台账补做一份。</div>
        <div>
          <button className="btn primary" onClick={() => perform((d) => { ensureFinanceMeeting(d, year); toast('财务部已补做本年度财务大会报告', 'good'); })}>让财务部补做 {year} 年度财务大会</button>
        </div>
      </div>
    );
  }
  const signed = !!meeting.signedOff;
  const items = meeting.items.filter((it) => {
    if (filter === 'active') return it.artistActive;
    if (filter === 'former') return !it.artistActive;
    if (filter === 'boost') return it.verdict === 'boost';
    if (filter === 'cut') return it.verdict === 'cut';
    return true;
  });
  const formerCount = meeting.items.filter((x) => !x.artistActive).length;
  const V_LABEL: Record<string, string> = { boost: '⬆️ 加码', hold: '➖ 维持', cut: '⬇️ 收缩' };
  const setV = (rid: string, v: 'boost' | 'hold' | 'cut') => perform((d) => setFinanceVerdict(d, year, rid, v));
  const sign = () => {
    const r = perform((d) => signFinanceMeeting(d, year));
    toast(r.message ?? (r.ok ? '已拍板' : '拍板失败'), r.ok ? 'good' : 'info');
  };
  const doneCount = meeting.items.filter((x) => x.verdict).length;
  return (
    <div className="col">
      <div className="kpi-row">
        <div className="kpi"><div className="k">复盘作品</div><div className="v">{meeting.items.length} 部</div><div className="s">在役歌手 {meeting.items.length - formerCount} 部 · 离队歌手 {formerCount} 部</div></div>
        <div className="kpi"><div className="k">本年作品总营收</div><div className="v">{fmtMoney(meeting.yearRevenue)}</div><div className="s">按 52 周逐周台账汇总</div></div>
        <div className="kpi"><div className="k">本年作品总利润</div><div className="v">{fmtMoney(meeting.yearProfit)}</div><div className="s">收入 − 成本（含宣发 / 制作 / 实体）</div></div>
        <div className="kpi"><div className="k">老板拍板进度</div><div className="v">{signed ? '已拍板' : `${doneCount} / ${meeting.items.length}`}</div><div className="s">{signed ? '下方结果已生效，不可再改' : '未逐项拍板的项目，一键拍板时按部门建议执行'}</div></div>
      </div>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
        {([['all', '全部作品'], ['active', '在役歌手'], ['former', '已离队歌手'], ['boost', '已定加码'], ['cut', '已定收缩']] as [typeof filter, string][]).map(([v, l]) => (
          <button key={v} className={`btn tiny ${filter === v ? '' : 'ghost'}`} onClick={() => setFilter(v)}>{l}</button>
        ))}
        <span className="tiny muted grow">部门建议：⬆️ 加码 = 明年继续倾斜宣传预算（拍板后热度 +6）· ➖ 维持 = 常规渠道长尾 · ⬇️ 收缩 = 停止追加投入（拍板后热度 -6）</span>
        {!signed && <button className="btn primary tiny" onClick={sign}>✅ 一键拍板（按当前选择 / 部门建议）</button>}
      </div>
      {signed && <div className="notice good small">🧾 老板已拍板：{meeting.items.filter((x) => x.verdict === 'boost').length} 部加码 · {meeting.items.filter((x) => x.verdict === 'hold').length} 部维持 · {meeting.items.filter((x) => x.verdict === 'cut').length} 部收缩。效果已计入对应作品热度。</div>}
      <div style={{ overflowX: 'auto' }}>
        <table className="plain">
          <thead>
            <tr><th>歌手 / 作品</th><th className="right">本年销量</th><th className="right">本年营收</th><th className="right">本年利润</th><th className="right">生涯累计</th><th>部门分析</th><th>老板拍板</th></tr>
          </thead>
          <tbody>
            {items.map((it) => {
              const chosen = it.verdict ?? null;
              const isOld = !it.artistActive;
              return (
                <tr key={it.releaseId} style={{ background: isOld ? 'rgba(120,120,120,.06)' : undefined }}>
                  <td className="small" style={{ minWidth: 150 }}>
                    <b>{it.artistName}</b> {isOld && <span className="chip" style={{ fontSize: 10, padding: '0 4px' }}>🚪 已离队</span>}
                    <div className="tiny muted">{it.kind === 'album' ? '💿 专辑' : '🎵 单曲'}《{it.title}》{it.peak != null ? ` · 最高 #${it.peak}` : ''}</div>
                  </td>
                  <td className="right mono small">{it.yearUnits > 0 ? it.yearUnits.toLocaleString() : '—'}</td>
                  <td className="right mono small">{it.yearRevenue !== 0 ? fmtMoney(it.yearRevenue) : '—'}</td>
                  <td className="right mono small" style={{ color: it.yearProfit < 0 ? 'var(--bad-text, #c2412d)' : undefined }}>{it.yearProfit !== 0 ? fmtMoney(it.yearProfit) : '—'}</td>
                  <td className="right mono small" title={`生涯销量 ${it.lifeUnits.toLocaleString()} · 营收 ${fmtMoney(it.lifeRevenue)} · 利润 ${fmtMoney(it.lifeProfit)}`}>{it.lifeUnits.toLocaleString()}<div className="tiny muted">{fmtMoney(it.lifeProfit)}</div></td>
                  <td className="tiny" style={{ minWidth: 260, maxWidth: 420 }}>
                    <div><span className="chip" style={{ fontSize: 10, padding: '0 5px' }}>部门建议：{V_LABEL[it.suggestion]}</span></div>
                    <div className="muted" style={{ marginTop: 2 }}>{it.staffNote}</div>
                  </td>
                  <td style={{ minWidth: 150 }}>
                    <div className="row" style={{ gap: 3 }}>
                      {(['boost', 'hold', 'cut'] as const).map((v) => (
                        <button key={v} className={`btn tiny ${chosen === v || (!chosen && it.suggestion === v) ? '' : 'ghost'}`} disabled={signed}
                          onClick={() => setV(it.releaseId, v)} style={signed && chosen === v ? { fontWeight: 700 } : undefined}>
                          {V_LABEL[v]}
                        </button>
                      ))}
                    </div>
                    {chosen == null && <div className="tiny muted" style={{ marginTop: 2 }}>未拍板 → 默认按部门建议</div>}
                    {chosen && chosen !== it.suggestion && <div className="tiny" style={{ marginTop: 2, color: 'var(--warn-text)' }}>已改：部门建议 {V_LABEL[it.suggestion]}</div>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {items.length === 0 && <div className="empty">没有符合筛选条件的作品。</div>}
      <div className="tiny muted">说明：本年销量 / 营收 / 利润来自每部作品 52 周的逐周台账（含已离队歌手仍归公司所有的作品）；老板拍板结果会在拍板瞬间作用于对应作品的当前热度（加码 +6 / 收缩 -6），并永久存档。</div>
    </div>
  );
}

function YearEndModal({ year, onClose }: { year: number; onClose: () => void }) {
  const state = useStore((s) => s.state)!;
  const sum = state.summaries.find((x) => x.year === year);
  const [tab, setTab] = useState<'year' | 'awards' | 'news' | 'finance'>(() => (sum && ((sum.playerAwardsWon?.length ?? 0) > 0 || (sum.playerNominations?.length ?? 0) > 0 || (sum.awards?.shows?.length ?? 0) > 0) ? 'awards' : 'year'));
  if (!sum) return null;
  const awards = sum.awards;
  return (
    <Modal title={`🎊 ${year} 年度音乐盛典 · 年终总结`} sub={sum.headline} icon="🏆" size="wide" onClose={onClose}
      footer={<button className="btn primary" onClick={onClose}>开启 {year + 1} 年 →</button>}>
      <div className="tabs">
        <button className={`tab ${tab === 'year' ? 'active' : ''}`} onClick={() => setTab('year')}>年度榜单</button>
        <button className={`tab ${tab === 'awards' ? 'active' : ''}`} onClick={() => setTab('awards')}>年度大奖</button>
        <button className={`tab ${tab === 'news' ? 'active' : ''}`} onClick={() => setTab('news')}>年度大事记</button>
        <button className={`tab ${tab === 'finance' ? 'active' : ''}`} onClick={() => setTab('finance')}>🧾 财务大会{state.financeMeetings?.find((m) => m.year === year)?.signedOff ? '' : '（待拍板）'}</button>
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
        <AwardsCeremony awards={awards} year={year} />
      )}
      {tab === 'news' && (
        <div>
          <NewsList items={state.news.filter((n) => n.year === year).slice(0, 60)} limit={60} />
        </div>
      )}
      {tab === 'finance' && <FinanceMeetingTab year={year} />}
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
  const { page, openWindow, state } = useStore();
  const pending = state?.pendingEvents.length ?? 0;
  const isOn = (id: PageId) => page === id || (id === 'roster' && page === 'artistEra') || (id === 'releases' && page === 'work');
  return (
    <div className="mobile-tabbar">
      {MOBILE_TABS.map((t) => (
        <button key={t.id} className={`mtab ${isOn(t.id) ? 'on' : ''}`} onClick={() => openWindow(t.id)}>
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
  const [theme, setTheme] = useState<'light' | 'dark'>(() => { try { return localStorage.getItem('encore-ui-theme') === 'light' ? 'light' : 'dark'; } catch { return 'dark'; } });
  const toggleTheme = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'));
  useEffect(() => { document.documentElement.dataset.theme = theme; try { localStorage.setItem('encore-ui-theme', theme); } catch { /* ignore */ } }, [theme]);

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
      if (document.querySelector('.splash-gate')) return;
      // Esc：独立页面窗口内等同「返回」（嵌套回上一层，最底层回总览工作台）；弹窗打开时让弹窗自己处理
      if (e.key === 'Escape') {
        if (document.querySelector('.modal-mask')) return;
        const st = useStore.getState();
        if (st.screen === 'game' && st.stack.length > 0) { e.preventDefault(); st.overlayBack(); }
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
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
    <div className={`app app-v88 ${drawerOpen ? 'drawer-open' : ''}`} style={{ ['--era-accent' as any]: era.theme.accent, ['--era-accent-2' as any]: era.theme.accent2, ['--era-gold' as any]: era.theme.gold, ['--label-color' as any]: state.label.color || era.theme.accent }}>
      <TopBar onMenu={() => setDrawerOpen(true)} theme={theme} onToggleTheme={toggleTheme} />
      <div className="main">
        <div className="stage">
          <div className="content content-art" id="main-content" style={{ ['--page-art' as any]: `url(./art/era_${decadeArt}.png)` }}>
            <DashboardPage />
          </div>
          <StandaloneWindow />
        </div>
        <MobileTabBar onMore={() => setDrawerOpen(true)} />
      </div>
      <Sidebar onNavigate={() => setDrawerOpen(false)} theme={theme} onToggleTheme={toggleTheme} />
      {drawerOpen && <div className="drawer-mask" onClick={() => setDrawerOpen(false)} />}
      {modal && <GameModals />}
      {eraPending && !modal && <EraTransitionModal eraId={eraPending} onClose={closeEra} />}
      {summaryToShow != null && !modal && !eraPending && <YearEndModal year={summaryToShow} onClose={closeSummary} />}
      {state.gameOver && (
        <div className="modal-mask">
          <div className="modal narrow">
            <div className="modal-head"><span style={{ fontSize: 24 }}>💀</span><div><h3>公司宣告破产</h3><div className="sub">{state.gameOver.year} 年 · 第 {state.gameOver.week} 周</div></div></div>
            <div className="modal-body">
              <p>{state.gameOver.reason}</p>
              <p className="muted small">你曾把公司带到厂牌声望 {Math.round(state.label.fame)}、累计冠军单曲 {state.records.no1SinglesTotal ?? state.records.no1Singles.length} 首、累计总收入 {fmtMoney(state.label.totalRevenue)}。</p>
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

function Toasts({ toasts, dismiss }: { toasts: { id: number; msg: string; tone: string }[]; dismiss: (id: number) => void }) {
  return (
    <div className="toasts">
      {toasts.map((t) => <div key={t.id} className={`toast ${t.tone}`} onClick={() => dismiss(t.id)}>{t.msg}</div>)}
    </div>
  );
}

export { reportResult };
