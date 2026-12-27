/* 总览工作台：时代主视觉、入门清单、待办、KPI、榜单速览、新闻 */
import React from 'react';
import { useStore, reportResult } from '../../store';
import { eraForYear } from '../../game/eras';
import { GENRE_MAP, trendingGenres } from '../../game/genres';
import { dismissOnboarding } from '../../game/actions';
import { pendingTakeovers, TAKEOVER_SOURCE_LABEL, takeoverHeadline } from '../../game/staffhandover';
import { pendingImprintPlans } from '../../game/labelplan';
import { CoverArt, StatusBadge, fmtMoney, fmtFans, fmtNum, fmtPoints, Sparkline, KPI, CoverArt as Cover } from '../components';
import { statusOf } from '../../game/status';
import { isTrackSingled } from '../../game/projects';
import { playSfx } from '../../audio';

export function DashboardPage() {
  const { state, setPage, openModal, perform, openArtistEra } = useStore();
  if (!state) return null;
  const s = state;
  const era = eraForYear(s.date.year);
  const year = s.date.year;
  const rep = s.finance.lastWeek;
  const topS = s.charts.lastSingles[0];
  const topA = s.charts.lastAlbums[0];
  const mineS = s.charts.lastSingles.filter((r) => r.isPlayer);
  const mineA = s.charts.lastAlbums.filter((r) => r.isPlayer);
  const myNo1Single = mineS.find((r) => r.pos === 1);
  const myNo1Album = mineA.find((r) => r.pos === 1);
  const yearRev = s.finance.history.filter((h) => h.year === year).reduce((t, h) => t + h.revenue, 0);
  const trend = trendingGenres(year, 5);
  const totalFans = s.artists.reduce((t, a) => t + a.fans, 0);
  const season = s.awardsSeason && s.awardsSeason.year === year ? s.awardsSeason : null;
  const seasonLongOnly = !!season && season.nominationsAnnounced === false;

  // 入门清单（按存档进度推导）
  const steps = [
    { label: '签下第一位艺人', done: s.artists.length > 0 || s.alumni.length > 0, hint: '前往「星探与签约」，选择合约类型并谈判', action: () => setPage('scout') },
    { label: '开启并完成一个音乐企划', done: s.projects.some((p) => p.status !== 'recording' && p.status !== 'abandoned'), hint: '前往「制作企划」选择流派、主题与制作人', action: () => setPage('studio') },
    { label: '发行第一首单曲或专辑', done: s.releases.some((r) => r.launched), hint: '完成企划后在「制作企划」里筹备发行', action: () => setPage('studio') },
    { label: '作品登上 Hot 100 / 专辑榜', done: s.releases.some((r) => (r.peakSingle ?? 999) <= 100 || (r.peakAlbum ?? 999) <= 200), hint: '发行时用预测看板挑选方案，配合宣传投放', action: () => setPage('releases') },
    { label: '雇佣员工或开启一键托管', done: s.staff.length > 0 || s.automation.masterAutopilot, hint: '在「公司与财务」雇人、升级办公室，或直接一键托管', action: () => setPage('company') },
  ];
  const allOnboardDone = steps.every((x) => x.done);

  const todos: { icon: string; text: string; btn: string; page?: any; act?: () => void }[] = [];
  // r1021：交给员工代管的艺人 → 员工安排交接单先摆到总览，老板过目后才消掉
  const handovers = pendingTakeovers(s);
  for (const { artist: ha, takeover: ht } of handovers.slice(0, 3)) {
    todos.push({ icon: '📋', text: `待你过目：${ha.name} 已交给员工代管 · ${takeoverHeadline(ht)}（${ht.year} 年第 ${ht.week} 周 · ${TAKEOVER_SOURCE_LABEL[ht.source]}）`, btn: '看安排', act: () => openModal({ type: 'artist', artistId: ha.id, tab: 'overview' }) });
  }
  if (handovers.length > 3) todos.push({ icon: '📋', text: `还有 ${handovers.length - 3} 份员工代管交接单待你过目（点开对应艺人档案 → 概述 → 员工代管安排）`, btn: '去团队', page: 'company' });
  // r1023：子厂牌年度规划（年初 / 建厂 / 阵容变动后生成）先摆到总览让老板过目
  const pendingPlans = pendingImprintPlans(s);
  for (const { imprint: pi, plan: pp } of pendingPlans.slice(0, 3)) {
    todos.push({ icon: '🗂️', text: `待你过目：${pi.name} ${pp.year} 年度规划 · ${pp.headline}（预算 ${fmtMoney(pp.budget, false)}，规划 ${pp.items.reduce((t, it) => t + it.slots.length, 0)} 个档期）`, btn: '看规划', act: () => openModal({ type: 'imprintPlan', imprintId: pi.id, year: pp.year }) });
  }
  if (pendingPlans.length > 3) todos.push({ icon: '🗂️', text: `还有 ${pendingPlans.length - 3} 个子厂牌年度规划待过目（公司与财务 → 厂牌矩阵）`, btn: '去厂牌', page: 'company' });
  for (const p of s.pendingEvents.slice(0, 3)) todos.push({ icon: '📨', text: `待决事件：${p.title}`, btn: '去拍板', page: 'inbox' });
  for (const p of s.projects.filter((x) => x.status === 'finished' && (x.type === 'single' ? !(x.tracks[0] && isTrackSingled(s, x, x.tracks[0])) : !x.releaseId)).slice(0, 3)) {
    const ar = s.artists.find((a) => a.id === p.artistId);
    todos.push({ icon: '🎵', text: `《${p.title}》（${ar?.name ?? ''}）已录制完成，等待筹备发行${p.mastered ? '' : '，可先精修母带'}`, btn: '去筹备', act: () => openModal({ type: 'releaseWizard', projectId: p.id, kind: p.type === 'single' ? 'single' : 'album', trackId: p.tracks[0]?.id }) });
  }
  for (const p of s.projects.filter((x) => x.status === 'recording').slice(0, 2)) {
    const ar = s.artists.find((a) => a.id === p.artistId);
    todos.push({ icon: '🎚️', text: `制作中：《${p.title}》（${ar?.name ?? ''}）还剩 ${p.weeksLeft} 周`, btn: '查看', page: 'studio' });
  }
  for (const t of s.tours.filter((x) => x.status === 'active' || x.status === 'rehearsal').slice(0, 2)) {
    todos.push({ icon: '🎫', text: `巡演进行中：${t.name}（已完成 ${t.datesDone}/${t.totalDates} 场）`, btn: '查看', page: 'tours' });
  }
  if (s.syncOffers.length > 0) todos.push({ icon: '🎬', text: `${s.syncOffers.length} 份同步许可（影视/广告/游戏）邀约待答复`, btn: '去查看', page: 'inbox' });
  if (s.bookings.offers.length > 0) todos.push({ icon: '💼', text: `${s.bookings.offers.length} 份商务通告邀约待答复`, btn: '去查看', page: 'inbox' });
  if ((s.endorsements?.offers?.length ?? 0) > 0) todos.push({ icon: '🤝', text: `${s.endorsements!.offers.length} 份品牌代言邀约待答复（公司与财务 → 商务与代言）`, btn: '去查看', page: 'company' });
  if ((s.syncBusiness?.briefs?.length ?? 0) > 0) todos.push({ icon: '🎬', text: `${s.syncBusiness!.briefs.length} 份正式音乐同步 Brief 待答复（公司与财务 → 影视与同步）`, btn: '去查看', page: 'company' });
  if ((s.fanOps?.campaigns?.length ?? 0) > 0) todos.push({ icon: '📣', text: `${s.fanOps!.campaigns.length} 场粉圈打投进行中（公司与财务 → 粉丝经济 → 粉圈打投作战室）`, btn: '去查看', page: 'company' });
  const lowEnergy = s.artists.filter((a) => a.energy < 35 || a.stress > 78);
  for (const a of lowEnergy.slice(0, 2)) todos.push({ icon: '🛌', text: `${a.name} 体力 ${Math.round(a.energy)} / 压力 ${Math.round(a.stress)}：需要休整或治疗`, btn: '查看艺人', act: () => openModal({ type: 'artist', artistId: a.id, tab: 'cond' }) });
  if (todos.length === 0) todos.push({ icon: '🎵', text: '一切平稳：可以到「制作企划」开新企划，或在「发行与打单」为在宣作品追加特别企划。', btn: '去制作', page: 'studio' });

  // 未来日程（参考 CD Market 顶部排期条）：回归企划 / 已定档未发行作品
  const upcoming: { abs: number; icon: string; text: string }[] = [];
  for (const p of s.projects) {
    const an = s.artists.find((a) => a.id === p.artistId)?.name ?? '';
    const ep = p.eraPlan;
    if (ep) {
      if (ep.albumTargetAbsWeek != null && !ep.albumDone && ep.albumTargetAbsWeek >= s.date.absWeek && p.status !== 'abandoned') upcoming.push({ abs: ep.albumTargetAbsWeek, icon: '💿', text: `${an}《${p.title}》专辑发行日` });
      for (const sp of ep.singles ?? []) if (!sp.done && !sp.cancelled && sp.targetAbsWeek >= s.date.absWeek) upcoming.push({ abs: sp.targetAbsWeek, icon: '🎵', text: `${an}《${p.title}》单曲打单节点` });
    }
  }
  for (const r of s.releases) if (!r.launched && r.releaseAbsWeek >= s.date.absWeek && r.releaseAbsWeek <= s.date.absWeek + 12) upcoming.push({ abs: r.releaseAbsWeek, icon: '📀', text: `《${r.title}》即将发行` });
  upcoming.sort((a, b) => a.abs - b.abs);

  const eraDecade = Math.max(1950, Math.min(2020, Math.floor(year / 10) * 10));
  return (
    <div className="dash-v88">
      <div className="dash-top">
      <div className="dash-era-art" style={{ backgroundImage: `url(./art/era_${eraDecade}.png)` }} title={`${eraDecade}s 年代画卷 · 点击打开音乐播放器与画集`} onClick={() => { playSfx('camera'); openModal({ type: 'music', tab: 'art' }); }}>
        <div className="dash-era-art-cap"><span className="chip gold">{eraDecade}s 年代画卷</span> <b>{era.name}</b> <span className="tiny">· {era.tagline}</span></div>
      </div>
      <div className="hero" style={{ ['--hero-a' as any]: era.theme.heroFrom, ['--hero-b' as any]: era.theme.heroTo }}>
        <svg className="hero-deco" viewBox="0 0 200 200"><circle cx="100" cy="100" r="92" fill="none" stroke="#fff" strokeWidth="2" /><circle cx="100" cy="100" r="70" fill="none" stroke="#fff" strokeWidth="1.4" /><circle cx="100" cy="100" r="46" fill="none" stroke="#fff" strokeWidth="1.2" /><circle cx="100" cy="100" r="20" fill="#fff" opacity=".45" /></svg>
        <div className="hero-top">🎼 {s.date.year} 年 · 第 {s.date.week} 周 · {era.name} <span style={{ opacity: .7 }}>| {era.tagline}</span></div>
        <h1>{myNo1Single ? `《${myNo1Single.title}》正在登顶 ${era.singleChartName}！` : myNo1Album ? `《${myNo1Album.title}》登顶 ${era.albumChartName}！` : `${era.singleChartName} 冠军：${topS?.title ?? '—'}`}</h1>
        <p>{myNo1Single || myNo1Album ? '趁热打铁：追加宣传投放、安排电视/流媒体特别企划或巡演，把冠军热度转化为长期粉丝与销量。' : `${era.desc}`}</p>
        <div className="hero-chips">
          <span className="hero-chip">💰 现金 <b>{fmtMoney(s.label.cash)}</b></span>
          <span className="hero-chip">📈 上周净额 <b className={rep && rep.net >= 0 ? '' : 'bad'}>{rep ? `${rep.net >= 0 ? '+' : '-'}${fmtMoney(Math.abs(rep.net))}` : '—'}</b></span>
          <span className="hero-chip">🎤 旗下艺人 <b>{s.artists.length}</b></span>
          <span className="hero-chip">👥 总粉丝 <b>{fmtFans(totalFans)}</b></span>
          <span className="hero-chip">🏆 累计冠单 <b>{s.records.no1SinglesTotal ?? s.records.no1Singles.length}</b> · 冠专 <b>{s.records.no1AlbumsTotal ?? s.records.no1Albums.length}</b></span>
        </div>
      </div>
      </div>

      {season && seasonLongOnly && (season.longlists?.length ?? 0) > 0 && (
        <div className="card" style={{ marginBottom: 14 }}>
          <div className="card-title">📜 {year} 颁奖季 · 长名单公布 <span className="more">ATRL Grammys 式两阶段：第 44 周长名单 → 第 49 周最终提名（5 位；格莱美四大通类 2019 起 8 位）→ 年末终审颁奖（还剩 {Math.max(0, 49 - s.date.week)} 周公布提名）</span></div>
          <div className="grid g2" style={{ gap: 10 }}>
            {(season.longlists ?? []).filter((l) => l.body === 'grammy').slice(0, 6).map((l) => (
              <div key={l.id} className="card flat" style={{ padding: '8px 10px' }}>
                <div className="small"><b>{l.bodyName}「{l.category}」</b> <span className="tiny muted">长名单 {l.nominees.length} 位</span></div>
                <div className="tiny muted" style={{ marginTop: 2, lineHeight: 1.65 }}>
                  {l.nominees.slice(0, 10).map((n, i) => (
                    <span key={`${n.name}_${i}`} className={n.isPlayer ? 'accent b' : ''}>
                      {i > 0 ? ' · ' : ''}{i + 1}. {n.isPlayer ? '🌟 ' : ''}{n.name}{n.artistName && n.artistName !== n.name ? `（${n.artistName}）` : ''}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
          {(season.skipped?.length ?? 0) > 0 && <div className="tiny muted" style={{ marginTop: 6 }}>📭 已确定空缺：{season.skipped.map((x) => `${x.bodyName}「${x.category}」`).join('、')}（合格参评不足 5 件/位）。</div>}
          <div className="tiny muted" style={{ marginTop: 6 }}>长名单只是入围候选：第 49 周会员从长名单投票选出每类 5 位最终提名（格莱美四大通类自 2019 年第 61 届起为 8 位；落选者为遗珠），年末颁奖礼终审拆信封；年度制作与年度歌曲分家——前者表彰录音制作整体，后者表彰词曲创作。</div>
        </div>
      )}

      {season && !seasonLongOnly && ((season.nominations?.length ?? 0) > 0 || (season.skipped?.length ?? 0) > 0) && (
        <div className="card" style={{ marginBottom: 14 }}>
          <div className="card-title">📜 {year} 颁奖季 · 提名公布 <span className="more">长名单投票结束 · 终审投票进行中 · 年末颁奖礼拆信封（约剩 {Math.max(0, 52 - s.date.week)} 周）</span></div>
          <div className="grid g2" style={{ gap: 10 }}>
            {season.nominations.slice(0, 8).map((nom) => (
              <div key={nom.id} className="card flat" style={{ padding: '8px 10px' }}>
                <div className="small"><b>{nom.bodyName}「{nom.category}」</b></div>
                <div className="tiny muted" style={{ marginTop: 2, lineHeight: 1.65 }}>
                  {nom.nominees.slice(0, 8).map((n, i) => (
                    <span key={`${n.name}_${i}`} className={n.isPlayer ? 'accent b' : ''}>
                      {i > 0 ? ' · ' : ''}{i === 0 ? '领跑 ' : ''}{n.isPlayer ? '🌟 ' : ''}{n.name}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
          {(season.snubs?.length ?? 0) > 0 && <div className="tiny muted" style={{ marginTop: 6 }}>💔 本届遗珠（长名单高排位却未获提名）：{(season.snubs ?? []).slice(0, 4).join('；')}。</div>}
          {season.skipped.length > 0 && <div className="tiny muted" style={{ marginTop: 6 }}>📭 本届空缺：{season.skipped.map((x) => `${x.bodyName}「${x.category}」`).join('、')}（合格参评不足 5 件/位）。</div>}
          <div className="tiny muted" style={{ marginTop: 6 }}>提名只是入场券：格莱美由学院终审投票，VMA / AMA 由粉丝与商业人气决定，第一轮领跑者也可能在典礼上被爆冷。年末结算后会弹出年度盛典，逐个拆信封揭晓。</div>
        </div>
      )}

      {!allOnboardDone && !s.onboarding.dismissed && (
        <div className="card" style={{ marginBottom: 14 }}>
          <div className="card-title">🚀 新公司入门清单 <button className="more link" onClick={() => perform((d) => dismissOnboarding(d))}>不再显示</button></div>
          <div className="grid g5" style={{ gap: 10 }}>
            {steps.map((st) => (
              <button key={st.label} className={`pick-card ${st.done ? 'sel' : ''}`} style={{ cursor: st.done ? 'default' : 'pointer', opacity: st.done ? .72 : 1 }} onClick={() => { if (!st.done) st.action(); }}>
                <div className="pick-title">{st.done ? '✅' : '⬜'} {st.label}</div>
                <div className="pick-desc">{st.done ? '已完成' : st.hint}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="grid g4" style={{ marginBottom: 14 }}>
        <KPI k="年度累计收入" v={fmtMoney(yearRev)} s={`${year} 年至今`} />
        <KPI k="厂牌声望" v={`${Math.round(s.label.fame)} / 100`} s="影响签约、子公司与电台关系" />
        <KPI k="在录 / 在宣作品" v={`${s.projects.filter((p) => p.status === 'recording').length} / ${s.releases.filter((r) => r.launched && r.weeksSinceRelease <= 26 && !r.recurrent).length}`} s="制作中 / 近半年发行的活跃作品" />
        <KPI k="今年最热曲风" v={trend[0] ? `${GENRE_MAP[trend[0].id]?.name ?? trend[0].id}` : '—'} s={trend.map((t) => `${GENRE_MAP[t.id]?.name ?? t.id} ${Math.round(t.pop)}`).join(' · ')} />
      </div>

      <div className="card" style={{ marginBottom: 14, padding: '10px 14px' }}>
        <div className="row wrap" style={{ gap: 6, alignItems: 'center' }}>
          <b className="small" style={{ marginRight: 4 }}>📅 未来日程</b>
          {upcoming.slice(0, 8).map((u, i) => {
            const delta = u.abs - s.date.absWeek;
            return <span key={i} className="chip blue" title={`${s.date.year} 年 · 还有 ${delta} 周`}>{u.icon} {u.text} · {delta <= 0 ? '本周' : `${delta} 周后`}</span>;
          })}
          {upcoming.length === 0 && <span className="tiny muted">暂无已排期日程：可以到「制作企划 → 回归企划」排期专辑发行与打单节点，或直接筹备发行已录好的作品。</span>}
          {upcoming.length > 8 && <span className="tiny muted">… 等共 {upcoming.length} 项</span>}
        </div>
      </div>

      <div className="card" style={{ marginBottom: 14 }}>
        <div className="card-title" style={{ marginBottom: 8 }}>🧭 功能导航 <span className="more">不知道做什么时，从这里直达</span></div>
        <div className="grid g4" style={{ gap: 8 }}>
          {([
            ['studio', '🎛️ 制作企划', '录制单曲 / EP / 专辑 / 混音专辑（重混旧歌），管理曲库、发精选集与合辑；现场专辑请到巡演录制场制作'],
            ['releases', '💿 发行与打单', '全部作品档案：发售方案、宣传投放、特别企划、每周点数与情况'],
            ['charts', '🏆 榜单中心', 'Billboard 风格 Hot 100 / 200、实时年榜、多市场榜、历史周榜回看'],
            ['community', '📣 乐迷论坛', 'ATRL 深度版 Charts & Sales × Base：周榜楼、HDD 预测、Official Chart、Rate 2.0、Best Of、Fan Bases、Receipts 与粉丝运营'],
            ['roster', '🎤 旗下艺人', '艺人档案：合约、训练、想法变化、形象、转型与海外'],
            ['scout', '🔍 星探与签约', '按年代发现新人，谈判合约并组建你的班底'],
            ['rivals', '⚔️ 竞争公司', '对手厂牌本周份额、声望、阵容、在宣作品与旗下艺人档案'],
            ['company', '🏢 公司与财务', '总部与团队、扩张营销、制造与渠道、自动化（含经理人预算）'],
            ['tours', '🎫 巡演与周边', '筹办巡演、定价、录制现场 DVD 与周边产品线'],
          ] as [any, string, string][]).map(([pid, label, desc]) => (
            <button key={pid} className="pick-card" style={{ textAlign: 'left', padding: '8px 10px' }} onClick={() => setPage(pid)}>
              <div className="pick-title" style={{ fontSize: 13 }}>{label}</div>
              <div className="pick-desc" style={{ fontSize: 11 }}>{desc}</div>
            </button>
          ))}
        </div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: '1.15fr .85fr', marginBottom: 14 }}>
        <div className="card">
          <div className="card-title">📌 待办事项 <span className="more">{todos.length} 项</span></div>
          {todos.map((t, i) => (
            <div key={i} className="list-row">
              <span style={{ fontSize: 16 }}>{t.icon}</span>
              <span className="grow small">{t.text}</span>
              <button className="btn tiny" onClick={() => { if (t.act) t.act(); else if (t.page) setPage(t.page); }}>{t.btn}</button>
            </div>
          ))}
        </div>
        <div className="card">
          <div className="card-title">🏆 本周榜单焦点 <span className="more link" onClick={() => setPage('charts')}>查看完整榜单 →</span></div>
          <div className="section-label" style={{ marginTop: 0 }}>{era.singleChartName} · 单曲</div>
          {s.charts.lastSingles.slice(0, 5).map((r, i) => (
            <div key={r.id} className="list-row" style={{ padding: '6px 0', background: r.isPlayer ? 'rgba(181,68,44,.07)' : undefined, borderRadius: 8 }}>
              <span className="rank-num" style={{ fontSize: 16, width: 24 }}>{i + 1}</span>
              <CoverArt cover={r.cover} title={r.title} size={32} />
              <div className="grow" style={{ minWidth: 0 }}>
                <div className="b small" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.title}</div>
                <div className="tiny muted">{r.artist}</div>
              </div>
              <span className="mono tiny">{fmtPoints(r.points)}</span>
            </div>
          ))}
          {s.charts.lastSingles.length === 0 && <div className="empty">推进一周后生成首期榜单。</div>}
          <div className="section-label">{era.albumChartName} · 专辑</div>
          {s.charts.lastAlbums.slice(0, 3).map((r, i) => (
            <div key={r.id} className="list-row" style={{ padding: '6px 0' }}>
              <span className="rank-num" style={{ fontSize: 16, width: 24 }}>{i + 1}</span>
              <CoverArt cover={r.cover} title={r.title} size={30} />
              <div className="grow" style={{ minWidth: 0 }}><div className="b small" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.title}</div><div className="tiny muted">{r.artist}</div></div>
              <span className="mono tiny">{fmtPoints(r.points)}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
        <div className="card">
          <div className="card-title">🎤 旗下艺人动态 <span className="more link" onClick={() => setPage('roster')}>全部艺人 →</span></div>
          {s.artists.length === 0 && <div className="empty">还没有签约艺人。去「星探与签约」寻找你的第一位明星吧！</div>}
          {s.artists.map((a) => {
            const actRel = s.releases.filter((r) => r.artistId === a.id && r.launched && !r.recurrent).sort((x, y) => (x.lastSinglePos ?? 999) - (y.lastSinglePos ?? 999))[0];
            return (
              <div key={a.id} className="list-row" style={{ cursor: 'pointer' }} onClick={() => openArtistEra(a.id)}>
                <div className="grow" style={{ minWidth: 0 }}>
                  <div className="row" style={{ gap: 6 }}><span className="b">{a.name}</span><StatusBadge artist={a} small /></div>
                  <div className="tiny muted">{GENRE_MAP[a.genre]?.name} · 粉丝 {fmtFans(a.fans)}（死忠 {fmtFans(a.diehardFans)}）· 快乐 {Math.round(a.happiness)} · 体力 {Math.round(a.energy)}</div>
                </div>
                {actRel && <div className="right small"><div className="b">{actRel.lastSinglePos ? `#${actRel.lastSinglePos}` : actRel.lastAlbumPos ? `专辑 #${actRel.lastAlbumPos}` : '在榜'}</div><div className="tiny muted" style={{ maxWidth: 90, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{actRel.title}</div></div>}
              </div>
            );
          })}
        </div>
        <div className="card">
          <div className="card-title">📰 最新行业动态 <span className="more link" onClick={() => setPage('inbox')}>更多 →</span></div>
          <div style={{ maxHeight: 330, overflowY: 'auto' }}>
            {s.news.slice(0, 12).map((n) => (
              <div key={n.id} className={`news-item tone-${n.tone}`}>
                <span style={{ fontSize: 15 }}>{n.icon ?? '📰'}</span>
                <div className="grow"><div className="nt">{n.title}</div>{n.text && <div className="nd">{n.text}</div>}</div>
                <span className="nw">{n.year}·W{n.week}</span>
              </div>
            ))}
            {s.news.length === 0 && <div className="empty">还没有新闻。</div>}
          </div>
        </div>
      </div>
    </div>
  );
}
