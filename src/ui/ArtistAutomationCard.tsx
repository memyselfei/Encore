/* r1024：逐艺人独立自动化卡片
 *
 * 每张卡片只绑定一位艺人：9 个领域的分工、负责人、厂牌规划条目、交接单全部独立。
 * 改 A 不会把 B 卷成同一套；老板只保留「发片与打单节奏」时，其余 8 项仍有人管。
 */
import React, { useMemo, useState } from 'react';
import { useStore, reportResult } from '../store';
import type { Artist, DelegateDomain, GameState, Project, Release, RoleId } from '../game/types';
import {
  DELEGATE_DOMAINS, DELEGATION_META, delegationOf, delegationSummary,
  isDelegated, labelHeadOfArtist, imprintForArtist, artistPresetOf,
} from '../game/delegation';
import { roleStaff } from '../game/roles';
import { currentImprintPlan } from '../game/labelplan';
import { releaseFullyLoadedPL } from '../game/releases';
import {
  setArtistDelegationPresetAction, setArtistKeepReleaseOnlyAction, toggleArtistDelegationAction,
} from '../game/actions';
import { Avatar, Stars, StatusBadge, CoverArt, fmtFans, fmtMoney, fmtNum, fmtStreams } from './components';
import { CONTRACT_LABEL, POLICY_LABEL } from './labels';
import { GENRE_MAP } from '../game/genres';

const DOMAIN_ROLE: Record<DelegateDomain, RoleId> = {
  schedule: 'manager',
  produce: 'production',
  release: 'release',
  pr: 'promo',
  fan: 'promo',
  tour: 'live',
  merch: 'live',
  booking: 'booking',
  renew: 'manager',
};

const PRESET_LABEL: Record<string, string> = {
  boss: '老板全管',
  staff: '公司团队代管',
  imprint: '厂牌全权',
  custom: '自定义分工',
};

const profitColor = (v: number) => (v >= 0 ? 'var(--good)' : 'var(--bad)');

function releaseKindLabel(r: Release): string {
  if (r.kind === 'single') return '单曲';
  if (r.editionType) return r.editionLabel ?? '特别版本';
  if (r.compilation) return '精选/合集';
  if (r.category === 'remix') return '混音专辑';
  if (r.category === 'live') return '现场专辑';
  if (r.category === 'dvd') return '影像作品';
  return '专辑';
}

function projectTypeLabel(p: Project): string {
  return p.type === 'single' ? '单曲企划' : p.type === 'ep' ? 'EP 企划' : '专辑企划';
}

function ownerForDomain(s: GameState | null, a: Artist, domain: DelegateDomain) {
  if (!s) return { name: '—', note: '' };
  const delegated = isDelegated(s, a, domain);
  const lh = labelHeadOfArtist(s, a);
  const role = DOMAIN_ROLE[domain];
  const staff = roleStaff(s, role);
  const agent = a.agentId ? s.staff.find((x) => x.id === a.agentId) : null;
  if (!delegated) return { name: '老板亲自', note: '这一项由你拍板，员工 / 厂牌不自动碰' };
  if (lh) {
    return { name: `${lh.imprint.name} · ${lh.head.name}`, note: `子厂牌主理人按年度规划负责` };
  }
  if (role === 'manager' && agent && agent.enabled) return { name: `${agent.name} ${Stars({ n: agent.skill })}`, note: '专属经纪人' };
  if (staff) return { name: `${staff.name} ${Stars({ n: staff.skill })}`, note: '在岗岗位主管' };
  if (s.automation.masterAutopilot) return { name: '托管代管', note: '对应主管空缺，由一键托管基础流程兜底' };
  return { name: '待补位', note: '对应岗位没人在岗，招人 / 开启托管后自动生效' };
}

export function ArtistAutomationCard({ artist, defaultExpanded = true, showProfileButton = false }: {
  artist: Artist;
  defaultExpanded?: boolean;
  showProfileButton?: boolean;
}) {
  const { state, perform, openModal } = useStore();
  const [open, setOpen] = useState(defaultExpanded);
  const s = state;
  if (!s) return null;
  const a = artist;
  const imp = imprintForArtist(s, a);
  const lh = labelHeadOfArtist(s, a);
  const d = delegationOf(s, a);
  const preset = artistPresetOf(s, a);
  const keepReleaseOnly = preset === 'custom' && !d.release && DELEGATE_DOMAINS.filter((k) => k !== 'release').every((k) => d[k]);
  const plan = useMemo(() => (imp ? currentImprintPlan(s, imp) : null), [s, imp?.id, imp?.annualPlans]);
  const planItem = plan?.items.find((x) => x.artistId === a.id);
  const reserved = DELEGATE_DOMAINS.filter((k) => !d[k]);
  const delegatedCount = DELEGATE_DOMAINS.filter((k) => d[k]).length;

  const works = useMemo(() => {
    const releases: { r: Release; pl: ReturnType<typeof releaseFullyLoadedPL> }[] = s.releases
      .filter((r) => r.artistId === a.id)
      .sort((x, y) => y.releaseAbsWeek - x.releaseAbsWeek)
      .map((r) => ({ r, pl: releaseFullyLoadedPL(s, r) }));
    const projects = s.projects
      .filter((p) => p.artistId === a.id && p.status !== 'abandoned' && p.status !== 'released')
      .sort((x, y) => y.createdAbsWeek - x.createdAbsWeek);
    const totals = releases.reduce((t, x) => ({
      revenue: t.revenue + x.pl.revenue,
      totalCost: t.totalCost + x.pl.totalCost,
      profit: t.profit + x.pl.profit,
      units: t.units + (x.r.totalUnits ?? 0),
      streams: t.streams + (x.r.totalStreams ?? 0),
    }), { revenue: 0, totalCost: 0, profit: 0, units: 0, streams: 0 });
    const yearMap = new Map<number, { items: typeof releases; revenue: number; totalCost: number; profit: number; units: number; streams: number }>();
    for (const item of releases) {
      const year = item.r.releaseYear ?? s.date.year;
      const cur = yearMap.get(year) ?? { items: [], revenue: 0, totalCost: 0, profit: 0, units: 0, streams: 0 };
      cur.items.push(item);
      cur.revenue += item.pl.revenue;
      cur.totalCost += item.pl.totalCost;
      cur.profit += item.pl.profit;
      cur.units += item.r.totalUnits ?? 0;
      cur.streams += item.r.totalStreams ?? 0;
      yearMap.set(year, cur);
    }
    const years = [...yearMap.entries()].sort((x, y) => y[0] - x[0]);
    return { releases, projects, totals, years };
  }, [s, a.id]);

  const currentTour = s.tours.find((t) => t.artistId === a.id && (t.status === 'rehearsal' || t.status === 'active'));
  const merchLines = s.merch.filter((m) => m.artistId === a.id);
  const merchStats = merchLines.reduce((t, m) => ({
    lines: t.lines + 1,
    sold: t.sold + (m.sold ?? 0),
    revenue: t.revenue + (m.totalRevenue ?? 0),
    stock: t.stock + Math.max(0, (m.stock ?? 0) - (m.sold ?? 0)),
  }), { lines: 0, sold: 0, revenue: 0, stock: 0 });
  const activeSync = s.syncOffers.filter((o) => o.artistId === a.id && o.expiresAbsWeek > s.date.absWeek);

  const run = (res: { ok?: boolean; error?: string; message?: string } | void | null) => reportResult(res);

  return (
    <div className="card" style={{ padding: 12, borderColor: reserved.length ? 'rgba(192,138,46,.35)' : undefined }}>
      <div className="row between wrap" style={{ gap: 8, cursor: 'pointer' }} onClick={() => setOpen(!open)}>
        <div className="row" style={{ gap: 8, minWidth: 0 }}>
          <Avatar look={a.look} size={42} />
          <div style={{ minWidth: 0 }}>
            <div className="row wrap" style={{ gap: 6 }}>
              <b className="small" style={{ fontSize: 14 }}>{a.name}</b>
              <StatusBadge artist={a} small />
              <span className={`chip ${preset === 'boss' ? 'gold' : preset === 'imprint' ? 'green' : preset === 'custom' ? 'blue' : ''}`}>{PRESET_LABEL[preset]}</span>
              {imp && <span className="tag" style={{ background: imp.color + '22', color: imp.color }}>{imp.isMain ? '主厂牌' : imp.name}</span>}
            </div>
            <div className="tiny muted" style={{ marginTop: 2 }}>
              {GENRE_MAP[a.genre]?.name} · {CONTRACT_LABEL[a.contract.type]} · {POLICY_LABEL[a.policy]} · 粉丝 {fmtFans(a.fans)} · 死忠 {fmtFans(a.diehardFans)}
            </div>
            <div className="tiny" style={{ marginTop: 3, lineHeight: 1.5 }}>{delegationSummary(s, a)}</div>
          </div>
        </div>
        <div className="row" style={{ gap: 6 }} onClick={(e) => e.stopPropagation()}>
          <span className="tiny muted">交员工 {delegatedCount}/9 · 老板保留 {reserved.length}/9</span>
          {showProfileButton && (
            <button className="btn tiny" onClick={() => openModal({ type: 'artist', artistId: a.id })}>📂 档案</button>
          )}
          <button className="btn tiny ghost" onClick={() => setOpen(!open)}>{open ? '收起' : '展开'}</button>
        </div>
      </div>

      {open && (
        <>
          <div className="hr-dashed" style={{ margin: '10px 0' }} />
          <div className="row wrap" style={{ gap: 6 }}>
            <button
              className={`opt-btn ${preset === 'boss' ? 'sel' : ''}`}
              title="所有板块由老板亲自安排"
              onClick={() => run(perform((draft) => setArtistDelegationPresetAction(draft, a.id, 'boss')))}
            >老板全管</button>
            <button
              className={`opt-btn ${preset === 'staff' ? 'sel' : ''}`}
              title="9 个板块全部交给公司员工，按经营风格执行"
              onClick={() => run(perform((draft) => setArtistDelegationPresetAction(draft, a.id, 'staff')))}
            >团队代管</button>
            <button
              className={`opt-btn ${keepReleaseOnly ? 'sel' : ''}`}
              title="发片时间、先行曲 / 后续单曲、电台派台与打单投放由老板拍板；日常排期、制作、公关、粉丝经济、巡演、周边、商务、续约交给团队 / 厂牌"
              onClick={() => run(perform((draft) => setArtistKeepReleaseOnlyAction(draft, a.id)))}
            >只保留发片与打单</button>
            {lh && (
              <button
                className={`opt-btn ${preset === 'imprint' ? 'sel' : ''}`}
                title={`把这位艺人全权交给「${lh.imprint.name}」主理人 ${lh.head.name}，按厂牌年度规划经营`}
                onClick={() => run(perform((draft) => setArtistDelegationPresetAction(draft, a.id, 'imprint')))}
              >厂牌全权 · {lh.head.name}</button>
            )}
          </div>

          <div className="grid g2" style={{ gap: 8, marginTop: 10 }}>
            {DELEGATE_DOMAINS.map((dom) => {
              const meta = DELEGATION_META[dom];
              const on = d[dom];
              const owner = ownerForDomain(s, a, dom);
              return (
                <label key={dom} className="list-row" style={{ alignItems: 'flex-start', gap: 8, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={on}
                    style={{ marginTop: 3 }}
                    onChange={(e) => run(perform((draft) => toggleArtistDelegationAction(draft, a.id, dom, e.target.checked)))}
                  />
                  <div className="grow">
                    <div className="row wrap" style={{ gap: 6 }}>
                      <b className="small">{meta.icon} {meta.label}</b>
                      <span className={`chip ${on ? 'green' : 'gold'}`} style={{ fontSize: 10.5 }}>{on ? '员工 / 厂牌负责' : '老板亲自'}</span>
                      <span className="tiny muted">{owner.name}</span>
                    </div>
                    <div className="tiny muted" style={{ lineHeight: 1.5 }}>{meta.desc}</div>
                    <div className="tiny muted">{owner.note}</div>
                  </div>
                </label>
              );
            })}
          </div>

          <div className="grid g3" style={{ gap: 8, marginTop: 10 }}>
            <div className="kpi">
              <div className="k">🎤 当前巡演</div>
              <div className="small" style={{ fontSize: 12 }}>
                {currentTour ? (
                  <><b>{currentTour.name}</b><div className="tiny muted">{currentTour.status === 'rehearsal' ? '排练中' : '巡演中'} · 场次 {currentTour.datesDone}/{currentTour.totalDates} · 票房 {fmtMoney(currentTour.totalGross)}</div></>
                ) : '暂无在演 / 排练巡演'}
              </div>
            </div>
            <div className="kpi">
              <div className="k">👕 周边运营</div>
              <div className="small" style={{ fontSize: 12 }}>
                {merchLines.length ? (
                  <>{merchStats.lines} 条线 · 售出 {fmtNum(merchStats.sold)} · 收入 {fmtMoney(merchStats.revenue)}<div className="tiny muted">在库约 {fmtNum(merchStats.stock)}</div></>
                ) : '暂无周边在售'}
              </div>
            </div>
            <div className="kpi">
              <div className="k">💼 商务 / 同步授权</div>
              <div className="small" style={{ fontSize: 12 }}>
                {activeSync.length ? `${activeSync.length} 个有效合作：${activeSync.slice(0, 2).map((o) => o.title).join('、')}` : '暂无有效商务 / 同步授权'}
              </div>
            </div>
          </div>

          {planItem && (
            <div className="notice small" style={{ marginTop: 10 }}>
              <div className="row wrap" style={{ gap: 6 }}>
                <b>📋 本年度厂牌规划</b>
                <span className="chip">{planItem.role === 'core' ? '核心主推' : planItem.role === 'rising' ? '上升期' : '培养期'}</span>
                <span>{planItem.angle}</span>
              </div>
              <div className="tiny muted" style={{ marginTop: 4, lineHeight: 1.6 }}>
                发片档期：{planItem.slots.length ? planItem.slots.map((x) => `第 ${x.targetWeek} 周 ${x.kind === 'single' ? '单曲' : x.kind === 'ep' ? 'EP' : '专辑'}（${x.note}）`).join('；') : '暂未排档期'}
                {planItem.tourPlan.enabled ? ` · 巡演：第 ${planItem.tourPlan.targetWeek ?? '待定'} 周 · ${planItem.tourPlan.note}` : ''}
                {planItem.bossReserved.length ? ` · 老板保留：${planItem.bossReserved.join('、')}` : ' · 无老板保留项'}
              </div>
              {planItem.managerNote && <div className="tiny muted" style={{ marginTop: 2 }}>主理人备注：{planItem.managerNote}</div>}
              {planItem.promoPlan && <div className="tiny muted">宣传打法：{planItem.promoPlan}</div>}
            </div>
          )}

          {a.staffTakeover && (
            <div className="notice gold small" style={{ marginTop: 10 }}>
              <b>📋 员工代管安排：</b>已交接给在岗团队；想收回某一项，直接取消上方对应勾选即可。
            </div>
          )}

          <div className="hr-dashed" style={{ margin: '10px 0' }} />
          <div className="row between wrap" style={{ gap: 6 }}>
            <b className="small">🎵 作品盈亏与历代作品</b>
            <span className="tiny muted">全成本 = 运营 + 应计版税 + 录制分摊；利润 = 收入 − 全成本</span>
          </div>
          {works.releases.length === 0 && works.projects.length === 0 ? (
            <div className="tiny muted" style={{ marginTop: 6 }}>暂无作品。</div>
          ) : (
            <>
              <div className="grid g4" style={{ gap: 8, marginTop: 8 }}>
                <div className="kpi"><div className="k">已发行作品</div><div className="v">{works.releases.length}</div><div className="s">单曲 / 专辑 / 特别版本</div></div>
                <div className="kpi"><div className="k">累计销量</div><div className="v">{fmtNum(works.totals.units)}</div><div className="s">含流媒体折算（按年代口径）</div></div>
                <div className="kpi"><div className="k">累计流媒体</div><div className="v">{fmtStreams(works.totals.streams)}</div><div className="s">音频 + 视频流</div></div>
                <div className="kpi"><div className="k">终身利润</div><div className="v" style={{ color: profitColor(works.totals.profit) }}>{fmtMoney(works.totals.profit)}</div><div className="s">{works.totals.revenue > 0 ? `全成本利润率 ${(works.totals.profit / works.totals.revenue * 100).toFixed(1)}%` : '暂无收入'}</div></div>
              </div>
              <div className="tiny muted" style={{ marginTop: 6 }}>累计收入 {fmtMoney(works.totals.revenue)} · 全成本 {fmtMoney(works.totals.totalCost)}</div>

              {works.years.map(([year, y]) => (
                <div key={year} style={{ marginTop: 10 }}>
                  <div className="row between wrap tiny" style={{ gap: 6, marginBottom: 4 }}>
                    <b>{year} 年</b>
                    <span>销量 {fmtNum(y.units)} · 流媒体 {fmtStreams(y.streams)} · 收入 {fmtMoney(y.revenue)} · 利润 <span style={{ color: profitColor(y.profit) }}>{fmtMoney(y.profit)}</span></span>
                  </div>
                  {y.items.map(({ r, pl }) => {
                    const peak = r.kind === 'single' ? r.peakSingle : r.peakAlbum;
                    return (
                      <div key={r.id} className="list-row" style={{ padding: '6px 0', alignItems: 'flex-start' }}>
                        <CoverArt cover={r.cover} title={r.title} artist={a.name} size={38} />
                        <div className="grow">
                          <div className="small">
                            <b>{r.title}</b> <span className="chip blue">{releaseKindLabel(r)}</span>
                            {r.soldCatalog && <span className="chip dark">曲库已售</span>}
                            {r.status === 'catalog' && !r.soldCatalog && <span className="chip">目录期</span>}
                          </div>
                          <div className="tiny muted">
                            {peak ? `最高 #${peak}` : '未上榜'} · 在榜 {r.weeksOnChart} 周 · 销量 {fmtNum(r.totalUnits)} · 流媒体 {fmtStreams(r.totalStreams ?? 0)}
                          </div>
                          <div className="tiny muted">
                            收入 {fmtMoney(pl.revenue)} · 全成本 {fmtMoney(pl.totalCost)} · 利润 <span style={{ color: profitColor(pl.profit) }}>{fmtMoney(pl.profit)}</span>
                            {pl.revenue > 0 ? ` · 利润率 ${(pl.margin * 100).toFixed(1)}%` : ''}
                          </div>
                        </div>
                        <button className="btn tiny" onClick={() => openModal({ type: 'releaseDetail', releaseId: r.id })}>📂 档案</button>
                      </div>
                    );
                  })}
                </div>
              ))}

              {works.projects.length > 0 && (
                <div style={{ marginTop: 10 }}>
                  <div className="small" style={{ marginBottom: 4 }}>🎙️ 录制中 / 待发行（{works.projects.length}）</div>
                  {works.projects.map((p) => (
                    <div key={p.id} className="list-row" style={{ padding: '6px 0', alignItems: 'flex-start' }}>
                      <div className="grow">
                        <div className="small"><b>{p.title}</b> <span className="chip purple">{projectTypeLabel(p)}</span></div>
                        <div className="tiny muted">
                          {p.status === 'finished' ? '录制完成，待发行' : `录制进度 ${Math.round(p.progress)}% · 剩 ${p.weeksLeft} / ${p.weeksTotal} 周`} · 已投入 {fmtMoney(p.totalCost)} · 每周成本 {fmtMoney(p.weeklyCost)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          <div className="tiny muted" style={{ marginTop: 8, lineHeight: 1.55 }}>
            这一页只改当前艺人：A 全权交厂牌、B 只留发片打单时，A 不会跟随 B，B 的排期 / 制作 / 公关 / 粉丝 / 巡演 / 周边 / 商务 / 续约也会有人管。
          </div>
        </>
      )}
    </div>
  );
}
