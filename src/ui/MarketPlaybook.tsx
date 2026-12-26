/* r40 市场规则图鉴 + 商战手段面板：挂载在「全球市场」页的「规则图鉴 / 商战手段」页签 */
import React, { useMemo, useState } from 'react';
import { useStore, reportResult } from '../store';
import {
  MARKET_RULES, MARKET_PLAYS, PLAY_MARKETS, MARKET_RESEARCH_SOURCES, MARKET_PLAY_MAP,
  marketPlayStatus, marketPlayCost, playCooldownLeft, duelOpponentCandidates, recentMatchups,
  playMarketFlag, ensureMarketPlays, type PlayMarketId, type MarketPlayDef,
} from '../game/marketplays';
import { applyMarketPlayAction } from '../game/actions';
import { marketWindTop } from '../game/marketwind';
import { regionScale, regionFanPool, regionFormatPref, REGIONS } from '../game/global';
import { GENRE_MAP } from '../game/genres';
import { RIVAL_SINGLE_STRENGTH_CAL } from '../game/rivals';
import { fmtMoney, fmtNum, Bar } from './components';

const MARKET_ORDER: Exclude<PlayMarketId, 'global'>[] = ['us', 'uk', 'europe', 'japan', 'korea', 'latam', 'anz'];

export function MarketRulesPanel() {
  const { state } = useStore();
  const [market, setMarket] = useState<Exclude<PlayMarketId, 'global'>>('us');
  if (!state) return null;
  const s = state;
  const year = s.date.year;
  const profile = MARKET_RULES.find((p) => p.id === market) ?? MARKET_RULES[0];
  const tops = marketWindTop(market, year, 6);
  const relatedPlays = MARKET_PLAYS.filter((p) => p.market === market || (market === 'japan' && p.id === 'jp_best_of_showdown'));
  const scale = regionScale(market, year);
  const fans = regionFanPool(market, year);
  const phys = regionFormatPref(market, 'physical', year);
  const dl = regionFormatPref(market, 'download', year);
  const st = regionFormatPref(market, 'stream', year);

  return (
    <div className="col" style={{ gap: 14 }}>
      <div className="card">
        <div className="card-title">📚 七大市场规则与偏好图鉴 <span className="more">来自 Oricon / Billboard / Official Charts / Circle / ARIA / IFPI 等公开规则，以及 ATRL、Reddit（r/kpop、r/jpop、r/popheads、r/triplej、r/CountryMusic、r/Reggaeton 等）与行业报告的社区实战经验 · 当前 {year} 年</span></div>
        <div className="notice small">
          📌 每个市场的<b>榜单怎么算、听众爱听什么、歌迷怎么花钱、什么宣发最有效、哪些打法会翻车</b>都不同：日本是 Oricon 纯实体 + 特典/握手/精选文化，韩国是 Circle 初动 + 签售/小卡/打歌，美国是电台 + 流媒体 + 彩胶多版本/电视首秀，英国是媒体战 + 圣诞冠军，欧洲是欧视 + 本地语言 + 圣雷莫，拉美是流媒体 + 短视频舞蹈 + 西语电视网，澳新是 Triple J + 酒馆巡演。下面选市场查看完整图鉴；想直接使用请切到「🎯 商战手段」页签。
        </div>
        <div className="row wrap" style={{ gap: 6, marginTop: 10 }}>
          {MARKET_ORDER.map((id) => {
            const p = MARKET_RULES.find((x) => x.id === id)!;
            return <button key={id} className={`btn small ${market === id ? 'dark' : ''}`} onClick={() => setMarket(id)}>{p.flag} {p.name}</button>;
          })}
        </div>
      </div>

      <div className="card">
        <div className="row between wrap" style={{ gap: 10 }}>
          <div>
            <div className="artist-name" style={{ fontSize: 20 }}>{profile.flag} {profile.name}市场</div>
            <div className="small muted" style={{ maxWidth: 860 }}>{profile.tagline}</div>
          </div>
          <div className="row wrap" style={{ gap: 6 }}>
            <span className="chip gold">市场规模：美国的 {Math.round(scale * 100)}%</span>
            <span className="chip">受众盘约 {Math.round(fans)}M</span>
            <span className="chip">实体偏好 ×{phys.toFixed(2)}</span>
            <span className="chip">下载 ×{dl.toFixed(2)}</span>
            <span className="chip">流媒体 ×{st.toFixed(2)}</span>
          </div>
        </div>
        <div className="grid g2" style={{ marginTop: 12, gap: 12 }}>
          <div className="card flat" style={{ padding: 12 }}>
            <div className="section-label">🎧 {year} 年听众口味 Top 6（与销量/地区榜同源）</div>
            {tops.map((t) => (
              <div key={t.genre} className="row" style={{ gap: 8, alignItems: 'center', marginBottom: 4 }}>
                <span className="small b" style={{ width: 84 }}>{GENRE_MAP[t.genre]?.name ?? t.genre}</span>
                <div className="grow"><Bar value={t.score} color={t.score >= 70 ? '#2e7d5b' : t.score >= 50 ? '#c08a2e' : '#b23a2c'} thin /></div>
                <span className="mono small" style={{ width: 34, textAlign: 'right' }}>{Math.round(t.score)}</span>
                <span className="tiny muted" style={{ width: 46 }}>{t.dir === 'up' ? '▲升' : t.dir === 'down' ? '▼降' : '—平'}</span>
              </div>
            ))}
            <div className="tiny muted" style={{ marginTop: 6 }}>{profile.taste}</div>
          </div>
          <div className="card flat" style={{ padding: 12 }}>
            <div className="section-label">📊 榜单口径</div>
            <div className="small" style={{ lineHeight: 1.65 }}>{profile.chart}</div>
            <div className="tiny muted" style={{ marginTop: 8, lineHeight: 1.6 }}>{profile.formulas}</div>
          </div>
          <div className="card flat" style={{ padding: 12 }}>
            <div className="section-label">💿 歌迷买唱片的习惯</div>
            <div className="small" style={{ lineHeight: 1.65 }}>{profile.buying}</div>
          </div>
          <div className="card flat" style={{ padding: 12 }}>
            <div className="section-label">📣 宣发主战场</div>
            <div className="small" style={{ lineHeight: 1.65 }}>{profile.promo}</div>
          </div>
        </div>
      </div>

      <div className="grid g2" style={{ gap: 14 }}>
        <div className="card">
          <div className="card-title">🎯 本市场常用手段（{relatedPlays.length} 种）</div>
          <div className="col" style={{ gap: 6 }}>
            {relatedPlays.map((p) => (
              <div key={p.id} className="list-row" style={{ alignItems: 'flex-start' }}>
                <div className="grow">
                  <b className="small">{p.icon} {p.name}</b> <span className="chip tiny">{p.fromYear}{p.toYear ? `–${p.toYear}` : ' 起'}</span>
                  <div className="tiny muted" style={{ lineHeight: 1.55 }}>{p.summary}</div>
                  <div className="tiny" style={{ lineHeight: 1.55 }}>{p.effect}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="col" style={{ gap: 14 }}>
          <div className="card">
            <div className="card-title">⚠️ 风险与禁忌（别踩坑）</div>
            <div className="col" style={{ gap: 5 }}>
              {profile.pitfalls.map((t, i) => <div key={i} className="small" style={{ lineHeight: 1.65 }}>{t}</div>)}
            </div>
          </div>
          <div className="card">
            <div className="card-title">🕰️ 年代演变</div>
            <div className="col" style={{ gap: 5 }}>
              {profile.eras.map((e) => (
                <div key={e.label} className="small" style={{ lineHeight: 1.6 }}><span className="chip gold">{e.label}</span> {e.text}</div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-title">🧭 数据爱好者社区 & 研究来源 <span className="more">ATRL 的 Charts &amp; Sales / Base 板块是榜单预测、首周销量、HDD 追踪、折算规则与多版本争论的聚集地；Reddit 各音乐板块提供粉丝与从业者视角</span></div>
        <div className="small" style={{ lineHeight: 1.65 }}>本市场社区观察：{profile.community}</div>
        <details style={{ marginTop: 8 }}>
          <summary className="small b" style={{ cursor: 'pointer' }}>展开全部研究来源（{MARKET_RESEARCH_SOURCES.length} 条，含 ATRL / Reddit / 官方规则 / 行业报告）</summary>
          <div className="col" style={{ gap: 4, marginTop: 6 }}>
            {MARKET_RESEARCH_SOURCES.map((src, i) => (
              <div key={i} className="tiny muted" style={{ lineHeight: 1.55 }}>· <b>{src.label}</b> — {src.note} <span className="mono">{src.url}</span></div>
            ))}
          </div>
        </details>
      </div>
    </div>
  );
}

function PlayCard({ def, releaseId, canSelect }: { def: MarketPlayDef; releaseId: string; canSelect: boolean }) {
  const { state, perform } = useStore();
  const s = state!;
  const rel = s.releases.find((r) => r.id === releaseId);
  const status = rel ? marketPlayStatus(s, rel, def) : { ok: false, reason: '请先选择要操作的作品', cost: marketPlayCost(def, s.date.year), cooldownLeft: playCooldownLeft(s, def), usedBefore: false, uses: 0 };
  const isGlobalDuel = def.id === 'global_head_to_head' || def.id === 'jp_best_of_showdown';
  const cd = playCooldownLeft(s, def);
  const run = () => {
    if (!rel || !status.ok) return;
    reportResult(perform((d) => applyMarketPlayAction(d, rel.id, def.id)));
  };
  return (
    <div className="card flat" style={{ padding: 11, opacity: status.ok ? 1 : 0.88 }}>
      <div className="row between wrap" style={{ gap: 6, alignItems: 'flex-start' }}>
        <div className="grow" style={{ minWidth: 220 }}>
          <div className="row wrap" style={{ gap: 5, alignItems: 'center' }}>
            <b className="small">{def.icon} {def.name}</b>
            <span className="chip">{def.fromYear}{def.toYear ? `–${def.toYear}` : ' 起'}</span>
            {def.requiresPhysical && <span className="chip">需实体</span>}
            {def.compilationOnly && <span className="chip gold">仅精选集</span>}
            {def.pendingOnly && <span className="chip gold">仅发行前</span>}
            {def.cooldownWeeks ? <span className="chip">公司冷却 {def.cooldownWeeks} 周</span> : null}
            {cd > 0 && <span className="chip red">冷却还剩 {cd} 周</span>}
          </div>
          <div className="tiny muted" style={{ marginTop: 3, lineHeight: 1.55 }}>{def.summary}</div>
          <div className="tiny" style={{ marginTop: 4, lineHeight: 1.55 }}><b>效果：</b>{def.effect}</div>
          <details style={{ marginTop: 4 }}>
            <summary className="tiny" style={{ cursor: 'pointer', color: 'var(--ink-2)' }}>真实案例 / 社区观察{def.caution ? ' & 注意' : ''}</summary>
            <div className="tiny muted" style={{ marginTop: 3, lineHeight: 1.55 }}>{def.example}</div>
            {def.caution && <div className="tiny" style={{ marginTop: 3, lineHeight: 1.55, color: 'var(--warn-text)' }}>注意：{def.caution}</div>}
          </details>
        </div>
        <div className="col" style={{ gap: 4, alignItems: 'flex-end', maxWidth: 230 }}>
          <button className="btn small primary" disabled={!canSelect || !status.ok} title={status.ok ? `花费 ${fmtMoney(status.cost, false)} 启动「${def.name}」` : status.reason ?? '当前不可用'} onClick={run}>
            {status.ok ? `启动（${fmtMoney(status.cost, false)}）` : '暂不可用'}
          </button>
          {isGlobalDuel && <span className="tiny muted">启动后自动匹配本周对手并结算</span>}
        </div>
      </div>
      {!status.ok && <div className="tiny" style={{ marginTop: 5, color: 'var(--warn-text)', lineHeight: 1.5 }}>❌ {status.reason}</div>}
      {status.ok && <div className="tiny muted" style={{ marginTop: 4 }}>启动花费 {fmtMoney(status.cost, false)}（已按 {s.date.year} 年通胀折算）；{def.repeatable ? `同一作品可重复使用最多 ${def.maxUses ?? 3} 次（第 ${(status.uses ?? 0) + 1} 次，每次费用 +35%，公司冷却 ${def.cooldownWeeks ?? 0} 周）` : '同一作品每种打法限用一次'}。</div>}
    </div>
  );
}

export function MarketPlaysPanel() {
  const { state } = useStore();
  const [filter, setFilter] = useState<PlayMarketId | 'all'>('all');
  const [releaseId, setReleaseId] = useState('');
  if (!state) return null;
  const s = state;
  const abs = s.date.absWeek;
  const candidates = useMemo(() => {
    const list = s.releases.filter((r) => {
      if (r.soldCatalog || r.category === 'dvd') return false;
      // r100：母带仍归公司的离队艺人旧作也可继续投入市场打法（与现役艺人同权；母带归艺人的除外）
      if (!s.artists.some((a) => a.id === r.artistId) && !(s.alumni ?? []).some((a) => a.id === r.artistId && a.mastersWithCompany)) return false;
      if (!r.launched) {
        const launchAbs = r.scheduledLaunchAbsWeek ?? (abs + 1);
        return launchAbs <= abs + 6; // 待发行/备货即将发行
      }
      return r.weeksSinceRelease <= 26; // 大部分打法窗口为上线 2 周内；英国专辑深度战 12 周、红白 8 周、追加单曲 26 周
    });
    return list.sort((a, b) => {
      if (a.launched !== b.launched) return a.launched ? 1 : -1;
      return (b.releaseAbsWeek - a.releaseAbsWeek) || (a.title > b.title ? 1 : -1);
    });
  }, [s.releases, s.artists, abs]);
  const sel = candidates.find((r) => r.id === releaseId) ?? candidates[0];
  const selId = sel?.id ?? '';
  const artist = sel ? (s.artists.find((a) => a.id === sel.artistId) ?? (s.alumni ?? []).find((a) => a.id === sel.artistId)) : undefined;
  const st = ensureMarketPlays(s);
  const plays = MARKET_PLAYS.filter((p) => filter === 'all' || p.market === filter);
  const opponents = sel ? duelOpponentCandidates(s, sel.kind === 'single' ? 'single' : 'album', 3) : [];
  const matchups = recentMatchups(s, 8);
  const history = st.history.slice(-10).reverse();
  const activeBoosts = sel ? Object.entries(sel.regionBoosts ?? {}).flatMap(([rid, arr]) => (arr ?? []).filter((b) => b.weeksLeft > 0).map((b) => ({ rid, ...b }))) : [];

  return (
    <div className="col" style={{ gap: 14 }}>
      <div className="card">
        <div className="card-title">🎯 商战手段 / 市场打法 <span className="more">{MARKET_PLAYS.length} 种真实产业打法 · 全都有实际效果（地区销量/流媒体加成、电台 momentum、实体多版本、流媒体/销量 boost、口碑与粉丝变化、过度使用反噬与档期对撞）</span></div>
        <div className="notice small">
          📌 <b>怎么用：</b>先在下拉框选择一张<b>待发行</b>或<b>仍在打法窗口内</b>的作品（多数为上线 2 周内；英国专辑深度战 12 周、红白歌会 8 周、追加单曲/追加主打类专辑可达 26 周），再点对应市场打法的「启动」。多数打法在发行前启动最划算（会作用于发行当周）；「档期正面对撞 / 精选正撞」会在发行当周按榜单与对手结算，<b>不管胜负都有对撞红利</b>。每张作品每种打法限用一次（「专辑后追加单曲」可重复最多 3 次、费用每次 +35%）；部分打法有公司级冷却。当前现金 <b>{fmtMoney(s.label.cash, false)}</b>，{s.date.year} 年第 {s.date.week} 周。
          <div style={{ marginTop: 5 }}>📊 <b>版本通胀 / SPV 规则（ATRL）：</b>同一作品叠加第 2 种版本类打法（多版本 CD / 小卡写真 / 英三格式 / 彩胶多版本 / Fan Pack / D2C 独家 / RSD 彩胶），或同一艺人 26 周内推出第 3 种版本（含豪华/特别版），会触发 <b>Sales Per Variant（每版本销量）过低</b>争议：粉圈口碑 -2、公众口碑 -1.5；2–3 个版本通常安全，过度堆版本会被数据党与歌迷反噬。</div>
        </div>
        <div className="row wrap" style={{ gap: 8, alignItems: 'center', marginTop: 10 }}>
          <span className="small b">选择目标作品：</span>
          <select className="input small" style={{ padding: '5px 8px', width: 'auto', maxWidth: 560 }} value={selId} onChange={(e) => setReleaseId(e.target.value)} disabled={candidates.length === 0}>
            {candidates.length === 0 && <option value="">没有待发行或上线 26 周内（多数打法限 2 周内）的作品</option>}
            {candidates.map((r) => {
              const a = s.artists.find((x) => x.id === r.artistId) ?? (s.alumni ?? []).find((x) => x.id === r.artistId);
              const launchAbs = r.scheduledLaunchAbsWeek ?? (abs + 1);
              const tag = !r.launched ? `⏳ 待发行（约第 ${Math.max(1, launchAbs - abs)} 周后）` : r.weeksSinceRelease === 0 ? '🆕 上线首周' : `上线第 ${r.weeksSinceRelease + 1} 周`;
              return <option key={r.id} value={r.id}>{tag} · {a?.name ?? '?'}《{r.title}》· {r.kind === 'single' ? '单曲' : '专辑'}{r.compilation?.kind === 'greatest' ? '（精选集）' : ''}{r.compilation?.kind === 'label' ? '（厂牌合辑）' : ''}</option>;
            })}
          </select>
          {candidates.length === 0 && <span className="tiny muted">先去「制作企划 / 发行」完成并定档一张作品，或在作品刚发行的两周内回来。</span>}
        </div>
        {sel && (
          <div className="card flat" style={{ padding: 10, marginTop: 8, background: 'var(--card-2)' }}>
            <div className="row wrap" style={{ gap: 6, alignItems: 'center' }}>
              <b>{artist?.name}《{sel.title}》</b>
              <span className="chip">{sel.kind === 'single' ? '单曲' : '专辑'}</span>
              <span className="chip">{GENRE_MAP[sel.genre]?.name ?? sel.genre}</span>
              {sel.compilation?.kind === 'greatest' && <span className="chip gold">精选集</span>}
              <span className={`chip ${sel.launched ? 'green' : 'gold'}`}>{sel.launched ? `已上线 ${sel.weeksSinceRelease + 1} 周` : '待发行'}</span>
              {sel.salesBoost && sel.salesBoost.weeksLeft > 0 && <span className="chip">销量 boost ×{sel.salesBoost.mult.toFixed(2)} · {sel.salesBoost.weeksLeft} 周（{sel.salesBoost.label}）</span>}
              {sel.viralBoost && sel.viralBoost.weeksLeft > 0 && <span className="chip">流媒体 ×{sel.viralBoost.streamMult.toFixed(2)} · {sel.viralBoost.weeksLeft} 周（{sel.viralBoost.label}）</span>}
              {sel.radioMomentum > 0 && <span className="chip">电台 momentum {Math.round(sel.radioMomentum * 100)}%</span>}
            </div>
            {activeBoosts.length > 0 && (
              <div className="row wrap" style={{ gap: 5, marginTop: 6 }}>
                <span className="tiny muted">生效中的地区加成：</span>
                {activeBoosts.map((b, i) => (
                  <span key={i} className="chip tiny">{REGIONS.find((r) => r.id === b.rid)?.flag ?? '🌐'} {REGIONS.find((r) => r.id === b.rid)?.name ?? b.rid} 实销 ×{b.salesMult.toFixed(2)}{b.streamMult && b.streamMult !== 1 ? ` / 流媒体 ×${b.streamMult.toFixed(2)}` : ''} · 剩 {b.weeksLeft} 周（{b.label}）</span>
                ))}
              </div>
            )}
            {(filter === 'global' || filter === 'japan') && opponents.length > 0 && (
              <div className="tiny muted" style={{ marginTop: 6, lineHeight: 1.55 }}>
                ⚔️ 当前可对撞的对手新作（{sel.kind === 'single' ? '单曲' : '专辑'}）：{opponents.map((o, i) => `${i + 1}. ${rivalNameSafe(s, o.artistId)}《${o.title}》（声势 ${Math.round((sel.kind === 'single' ? o.strength / RIVAL_SINGLE_STRENGTH_CAL : o.strength) * 100)}）`).join('；')}。实际对撞会匹配声势最高的一位，对手也会因对撞获得额外关注。
              </div>
            )}
          </div>
        )}
        <div className="row wrap" style={{ gap: 5, marginTop: 10 }}>
          <span className="small muted">按市场筛选：</span>
          <button className={`opt-btn ${filter === 'all' ? 'sel' : ''}`} onClick={() => setFilter('all')}>全部（{MARKET_PLAYS.length}）</button>
          {PLAY_MARKS.map((m) => (
            <button key={m.id} className={`opt-btn ${filter === m.id ? 'sel' : ''}`} onClick={() => setFilter(m.id)}>{m.flag} {m.name}（{MARKET_PLAYS.filter((p) => p.market === m.id).length}）</button>
          ))}
        </div>
      </div>

      <div className="grid g2" style={{ gap: 12 }}>
        {plays.map((def) => <PlayCard key={def.id} def={def} releaseId={selId} canSelect={!!sel} />)}
      </div>

      <div className="grid g2" style={{ gap: 14 }}>
        <div className="card">
          <div className="card-title">⚔️ 对撞记录（最近 {matchups.length} 场）</div>
          {matchups.length === 0 ? <div className="empty">还没有对撞记录。选一张待发行/首周的新作，启动「档期正面对撞」或「精选正撞」，让两边都卖成话题。</div> : (
            <div className="col" style={{ gap: 7 }}>
              {matchups.map((m) => {
                const badge = m.status === 'pending' ? '⏳ 待结算' : m.result === 'won' ? '🏆 对撞胜出' : m.result === 'narrow' ? '🤝 惜败但两张大卖' : '💥 落败仍有长尾';
                const color = m.status === 'pending' ? 'var(--ink-2)' : m.result === 'won' ? 'var(--good)' : m.result === 'narrow' ? 'var(--warn-text)' : '#8a3b2e';
                return (
                  <div key={m.id} className="list-row" style={{ alignItems: 'flex-start' }}>
                    <div className="grow">
                      <div className="row wrap" style={{ gap: 5, alignItems: 'center' }}>
                        <b className="small">{playMarketFlag(m.market)} {MARKET_PLAY_MAP[m.playId]?.name ?? m.playId}</b>
                        <span className="chip" style={{ color }}>{badge}</span>
                        {m.appliedAbsWeek != null && <span className="tiny muted">第 {m.appliedAbsWeek} 周启动</span>}
                      </div>
                      <div className="small" style={{ marginTop: 2 }}>{m.playerArtist}《{m.playerTitle ?? '—'}》 vs {m.opponentArtist}《{m.opponentTitle}》{m.opponentLabel ? ` · ${m.opponentLabel}` : ''}</div>
                      {m.status === 'resolved' && (
                        <div className="tiny muted" style={{ marginTop: 2 }}>对撞周名次：我方 {m.playerPos != null ? `#${m.playerPos}` : '榜外'} vs 对手 {m.opponentPos != null ? `#${m.opponentPos}` : '榜外（按声势估算）'} · 名次差 {m.marginPct ?? 0}%{m.resolvedAbsWeek != null ? ` · 第 ${m.resolvedAbsWeek} 周结算` : ''}</div>
                      )}
                      {m.headline && <div className="tiny" style={{ marginTop: 2, lineHeight: 1.5 }}>{m.headline}</div>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        <div className="card">
          <div className="card-title">📜 最近使用的打法（{history.length} 条）</div>
          {history.length === 0 ? <div className="empty">还没有使用记录。</div> : (
            <div className="col" style={{ gap: 6 }}>
              {history.map((h, i) => (
                <div key={i} className="list-row" style={{ alignItems: 'flex-start' }}>
                  <div className="grow">
                    <div className="row wrap" style={{ gap: 5, alignItems: 'center' }}>
                      <b className="small">{MARKET_PLAY_MAP[h.playId]?.icon} {MARKET_PLAY_MAP[h.playId]?.name ?? h.playId}</b>
                      {h.outcome && <span className="chip tiny">{h.outcome}</span>}
                      {h.variantBacklash && <span className="chip tiny red">⚠️ SPV 过低争议</span>}
                      <span className="tiny muted">{h.year} 年第 {h.week} 周 · {fmtMoney(h.cost, false)}</span>
                    </div>
                    <div className="tiny muted" style={{ marginTop: 2 }}>{h.artistName}《{h.title}》 — {h.summary}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const PLAY_MARKS = PLAY_MARKETS;

function rivalNameSafe(s: import('../game/types').GameState, artistId: string): string {
  const r = s.rivals.artists.find((a) => a.id === artistId);
  return r?.name ?? '对手艺人';
}
