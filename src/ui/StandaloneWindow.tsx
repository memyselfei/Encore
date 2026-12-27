/* 独立页面窗口系统（r34）
 * - 侧栏 / 底部标签打开的功能页、作品档案与艺人 Era 工作台，都以独立窗口浮在总览工作台之上；
 * - 每个窗口有独立标题栏（英文栏目名 + 中文名 + 当前动态徽标）与右上角 ✕ 关闭按钮；
 * - 工具栏有醒目的返回箭头（回上一层窗口，最底层则回总览）和可点击的面包屑路径；
 * - 窗口内跳转到作品 / 艺人 / 其它页面会入栈，返回出栈；点 ✕ 关闭整栈回到总览；
 * - 按 Esc 等同返回；点窗口外暗色遮罩也可关闭。 */
import React, { useEffect, useMemo, useRef } from 'react';
import { useStore, type WindowEntry, type PrimaryPageId } from '../store';
import type { GameState } from '../game/types';
import { playSfx } from '../audio';
import { DashboardPage } from './pages/Dashboard';
import { ChartsPage } from './pages/Charts';
import { RosterPage } from './pages/Roster';
import { ScoutPage } from './pages/Scout';
import { StudioPage } from './pages/Studio';
import { ReleasesPage } from './pages/Releases';
import { GlobalPage } from './pages/Global';
import { ToursPage } from './pages/Tours';
import { InboxPage } from './pages/Inbox';
import { CompanyPage } from './pages/Company';
import { ArtistEraPage } from './pages/ArtistEra';
import { WorkPage } from './pages/Work';
import { RivalsPage } from './pages/Rivals';
import { CommunityPage } from './pages/Community';
import { SingerRankPage } from './pages/SingerRank';

interface PageMeta { en: string; zh: string; icon: string; art: string; }

const PAGE_META: Record<PrimaryPageId, PageMeta> = {
  dashboard: { en: 'HOME', zh: '总览工作台', icon: '🏠', art: 'office' },
  studio: { en: 'MUSIC PRODUCTION', zh: '制作企划', icon: '🎛️', art: 'studio' },
  releases: { en: 'RELEASES', zh: '发行与打单', icon: '💿', art: 'charts' },
  charts: { en: 'CHARTS', zh: '榜单中心', icon: '🏆', art: 'charts' },
  community: { en: 'ATRL FORUM', zh: '乐迷论坛', icon: '📣', art: 'charts' },
  singers: { en: 'ARTIST POWER RANKING', zh: '歌手榜', icon: '🎙️', art: 'stage' },
  roster: { en: 'ARTISTS', zh: '旗下艺人', icon: '🎤', art: 'stage' },
  scout: { en: 'SCOUTING', zh: '星探与签约', icon: '🔍', art: 'radio' },
  global: { en: 'GLOBAL MARKETS', zh: '全球市场', icon: '🌍', art: 'global' },
  rivals: { en: 'RIVAL LABELS', zh: '竞争公司', icon: '⚔️', art: 'rivals' },
  tours: { en: 'TOURS & MERCH', zh: '巡演与周边', icon: '🎫', art: 'tour' },
  inbox: { en: 'MAIL', zh: '收件箱', icon: '📥', art: 'office' },
  company: { en: 'OFFICE & FINANCE', zh: '公司与财务', icon: '🏢', art: 'office' },
};

function metaOf(entry: WindowEntry, s: GameState | null): PageMeta & { chip?: string; crumb: string } {
  if (entry.kind === 'page') {
    const base = PAGE_META[entry.page] ?? PAGE_META.dashboard;
    let chip: string | undefined;
    if (entry.page === 'inbox' && s) {
      const total = s.pendingEvents.length + s.bookings.offers.length + s.syncOffers.length;
      chip = `${total} 件待处理`;
    }
    return { ...base, chip, crumb: base.zh };
  }
  if (entry.kind === 'work') {
    const rel = s?.releases.find((r) => r.id === entry.releaseId);
    return {
      en: 'RELEASES', zh: `作品档案${rel ? ` · 《${rel.title}》` : ''}`, icon: '💿', art: 'charts',
      crumb: rel ? `《${rel.title}》` : '作品档案',
    };
  }
  const artist = s?.artists.find((a) => a.id === entry.artistId) ?? s?.alumni.find((a) => a.id === entry.artistId);
  return {
    en: 'ARTISTS', zh: `Era 工作台${artist ? ` · ${artist.name}` : ''}`, icon: '🎤', art: 'stage',
    crumb: artist ? `${artist.name} · Era` : '艺人 Era 工作台',
  };
}

function EntryPage({ entry }: { entry: WindowEntry }) {
  if (entry.kind === 'work') return <WorkPage />;
  if (entry.kind === 'artistEra') return <ArtistEraPage />;
  switch (entry.page) {
    case 'studio': return <StudioPage />;
    case 'releases': return <ReleasesPage />;
    case 'charts': return <ChartsPage />;
    case 'community': return <CommunityPage />;
    case 'singers': return <SingerRankPage />;
    case 'roster': return <RosterPage />;
    case 'scout': return <ScoutPage />;
    case 'global': return <GlobalPage />;
    case 'rivals': return <RivalsPage />;
    case 'tours': return <ToursPage />;
    case 'inbox': return <InboxPage />;
    case 'company': return <CompanyPage />;
    case 'dashboard': return <DashboardPage />;
    default: return null;
  }
}

export function StandaloneWindow() {
  const stack = useStore((st) => st.stack);
  const state = useStore((st) => st.state);
  const overlayBack = useStore((st) => st.overlayBack);
  const overlayClose = useStore((st) => st.overlayClose);
  const overlayJump = useStore((st) => st.overlayJump);
  const bodyRef = useRef<HTMLDivElement>(null);
  const trailRef = useRef<HTMLElement>(null);
  const winRef = useRef<HTMLElement>(null);
  const top = stack[stack.length - 1];
  const topKey = top?.key ?? '';

  // 切换 / 打开窗口时：正文回到顶部、面包屑滚到最右、焦点落在窗口上（不抢输入焦点）
  useEffect(() => {
    if (!topKey) return;
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
    if (trailRef.current) trailRef.current.scrollLeft = trailRef.current.scrollWidth;
    try { winRef.current?.focus({ preventScroll: true }); } catch { /* ignore */ }
  }, [topKey]);

  const meta = useMemo(() => (top ? metaOf(top, state) : null), [top, state]);
  if (!top || !meta) return null;
  const prevLabel = stack.length > 1 ? metaOf(stack[stack.length - 2], state).crumb : '总览工作台';

  return (
    <div className="standalone-layer">
      <div className="sw-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) overlayClose(); }} />
      <section
        className="sw-window"
        ref={winRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={`独立页面：${meta.zh}`}
        style={{ ['--sw-art' as any]: `url(./art/${meta.art}.png)` }}
      >
        <header className="sw-chrome">
          <span className="sw-app-ico" aria-hidden>{meta.icon}</span>
          <span className="sw-kicker">ENCORE DESK</span>
          <span className="sw-sep" aria-hidden />
          <span className="sw-en">{meta.en}</span>
          <span className="sw-zh">{meta.zh}</span>
          {meta.chip && <span className="sw-chip">{meta.chip}</span>}
          <span className="sw-grow" />
          <button
            type="button"
            className="sw-close"
            onClick={() => { playSfx('cancel'); overlayClose(); }}
            title="关闭窗口，回到总览工作台 (✕)"
            aria-label="关闭窗口"
          >✕</button>
        </header>

        <div className="sw-toolbar">
          <button
            type="button"
            className="sw-back"
            onClick={() => { playSfx('swoosh_short'); overlayBack(); }}
            title={stack.length > 1 ? `返回上一层：${prevLabel}` : '返回总览工作台'}
            aria-label={stack.length > 1 ? '返回上一页' : '返回总览工作台'}
          >
            <span className="sw-back-arrow" aria-hidden>←</span>
            <span className="sw-back-label">{stack.length > 1 ? '返回' : '返回总览'}</span>
          </button>
          <nav className="sw-trail" ref={trailRef} aria-label="窗口路径">
            <button type="button" className="sw-crumb sw-crumb-home" onClick={() => { overlayClose(); }} title="回到总览工作台">总览工作台</button>
            {stack.map((e, i) => {
              const cur = i === stack.length - 1;
              const label = metaOf(e, state).crumb;
              return (
                <React.Fragment key={e.key}>
                  <span className="sw-crumb-sep" aria-hidden>›</span>
                  <button
                    type="button"
                    className={`sw-crumb ${cur ? 'cur' : ''}`}
                    onClick={() => { if (!cur) { playSfx('swoosh_short'); overlayJump(i); } }}
                    aria-current={cur ? 'page' : undefined}
                    title={cur ? '当前窗口' : `跳回这一层：${label}`}
                  >{label}</button>
                </React.Fragment>
              );
            })}
          </nav>
          <div className="sw-hint" aria-hidden>Esc 返回 · ✕ 关闭</div>
        </div>

        <div className="sw-body" ref={bodyRef}>
          <div className="sw-page" key={top.key}>
            <EntryPage entry={top} />
          </div>
        </div>
      </section>
    </div>
  );
}
