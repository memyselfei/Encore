/* 日本专属：连发企划（4 周内同一艺人再发新单曲 = 同一企划「第 N 弹」）
 * - 每弹首周销量 / 名次 / 质量与上一弹比较：
 *   - 持平或向上 → 势头 +1；达到 3 / 6 / 12 弹里程碑且势头不差 → 企划引爆（话题、卖气、销量加成）
 *   - 下滑或赶工（间隔 ≤1 周 / 质量明显下滑）→ 透支：势头 -1、掉卖气、涨疲劳；连续下滑会使企划失效
 * - 超过 4 周没有新单曲 → 企划自然收官
 * 滨崎步式五连发（精工细作、弹弹走高）vs 幸田来未式 12 连发（冲 12 弹里程碑，后期极易透支）
 */
import type { Artist, GameState, Release } from './types';
import { clamp } from './rng';
import { news, findProjectById } from './releases';
import { japanBaiqiOf } from './regioncharts';

export interface RenpatsuShot {
  releaseId: string;
  title: string;
  absWeek: number;
  year: number;
  week: number;
  firstWeekUnits: number;
  quality: number;
  gapWeeks: number;
  trend: 'up' | 'flat' | 'down';
  rushed: boolean;
  note: string;
}

export interface RenpatsuPlan {
  id: string;
  artistId: string;
  title: string;
  count: number;
  startYear: number;
  startAbsWeek: number;
  lastAbsWeek: number;
  momentum: number; // 势头（正=向上，负=透支）
  fatigue: number;  // 连发疲劳累计
  milestonesHit: number[];
  active: boolean;
  endedReason?: string;
  shots: RenpatsuShot[];
}

export const RENPATSU_MILESTONES = [3, 6, 12];
export const RENPATSU_GAP_WEEKS = 4;

export function milestoneReward(n: number): { name: string; buzz: number; baiqi: number; fame: number; salesMult: number; weeks: number; fanRep: number; desc: string } {
  if (n >= 12) return { name: '12 连发 · 乐坛传说', buzz: 22, baiqi: 12, fame: 4, salesMult: 1.4, weeks: 4, fanRep: 3, desc: '一年十二弹不间断：全日本都在等你的下一张单曲，话题与卖气被推到顶点（销量 ×1.4 / 4 周）。' };
  if (n >= 6) return { name: '6 连发 · 企划引爆', buzz: 15, baiqi: 9, fame: 2.5, salesMult: 1.3, weeks: 3, fanRep: 2, desc: '半年六连发节奏稳健：期待感累积成惯性收视/收听，企划正式引爆（销量 ×1.3 / 3 周）。' };
  return { name: '3 连发 · 势头引爆', buzz: 10, baiqi: 6, fame: 1.5, salesMult: 1.2, weeks: 2, fanRep: 1.2, desc: '三弹连发节奏打出来了：歌迷开始追着等下一单（销量 ×1.2 / 2 周）。' };
}

export function ensureRenpatsu(s: GameState): RenpatsuPlan[] {
  if (!s.renpatsu) s.renpatsu = [];
  return s.renpatsu;
}

export function activeRenpatsuOf(s: GameState, artistId: string): RenpatsuPlan | undefined {
  return (s.renpatsu ?? []).find((p) => p.artistId === artistId && p.active);
}

/** 每周调用（在 release 周结算之后）：检测本周新发行的单曲，推进连发企划；处理超时收官 */
export function processRenpatsu(s: GameState): void {
  const plans = ensureRenpatsu(s);
  const absWeek = s.date.absWeek;
  const year = s.date.year;
  const week = s.date.week;
  // 1) 超时收官
  for (const p of plans) {
    if (!p.active) continue;
    if (absWeek - p.lastAbsWeek > RENPATSU_GAP_WEEKS) {
      p.active = false;
      p.endedReason = '连续 4 周没有新单曲，企划自然收官';
      const artist = s.artists.find((a) => a.id === p.artistId);
      if (p.count >= 3) news(s, `🏁 ${artist?.name ?? '艺人'}「${p.title}」以第 ${p.count} 弹收官`, 'info', `连发企划连续 ${p.count} 弹、累计势头 ${p.momentum >= 0 ? '+' : ''}${p.momentum}、连发疲劳 ${Math.round(p.fatigue)}；超过 ${RENPATSU_GAP_WEEKS} 周没有新单曲，企划告一段落。`, 'player', '🏁');
    }
  }
  // 2) 本周新单曲
  // 单曲、专辑、现场专辑、混音专辑都可作为连发弹次（独立影像作品 DVD 除外）
  const fresh: Release[] = s.releases.filter((r) => (r.kind === 'single' || r.kind === 'album') && r.launched && r.releaseAbsWeek === absWeek && !r.soldCatalog && !r.editionType && r.category !== 'dvd');
  for (const rel of fresh) {
    const artist = s.artists.find((a) => a.id === rel.artistId);
    if (!artist) continue;
    const project = findProjectById(s, rel.projectId);
    const relTracks = project ? project.tracks.filter((t) => rel.trackIds.includes(t.id)) : [];
    const avgQ = relTracks.length ? relTracks.reduce((tt, x) => tt + ((x.hook ?? 60) * 0.4 + (x.quality ?? 60) * 0.6), 0) / relTracks.length : 62;
    const quality = Math.round(avgQ);
    const firstWeekUnits = Math.round(rel.metrics.units ?? 0);
    let plan = plans.find((p) => p.artistId === artist.id && p.active);
    if (plan && absWeek - plan.lastAbsWeek > RENPATSU_GAP_WEEKS) plan.active = false;
    if (!plan || !plan.active) {
      plan = {
        id: `rp${s.seq++}`, artistId: artist.id, title: `${artist.name} ${year} 连发企划`, count: 0, startYear: year, startAbsWeek: absWeek,
        lastAbsWeek: absWeek, momentum: 0, fatigue: 0, milestonesHit: [], active: true, shots: [],
      };
      plans.push(plan);
    }
    const prev = plan.shots[plan.shots.length - 1];
    const gapWeeks = prev ? absWeek - prev.absWeek : 0;
    const fresh2 = fresh.filter((r) => r.artistId === artist.id);
    plan.count += 1;
    const shot: RenpatsuShot = {
      releaseId: rel.id, title: rel.title, absWeek, year, week, firstWeekUnits, quality, gapWeeks,
      trend: 'flat', rushed: false, note: '',
    };
    if (prev) {
      // 赶工：间隔 ≤ 1 周或质量明显低于上一弹
      const rushed = gapWeeks <= 1 || quality < prev.quality - 8;
      const unitsUp = prev.firstWeekUnits > 0 ? firstWeekUnits >= prev.firstWeekUnits * 0.95 : firstWeekUnits > 0;
      const unitsDown = prev.firstWeekUnits > 0 && firstWeekUnits < prev.firstWeekUnits * 0.8;
      const qualityUp = quality >= prev.quality - 2;
      let trend: 'up' | 'flat' | 'down' = 'flat';
      if (!rushed && unitsUp && qualityUp) trend = 'up';
      else if (rushed || (unitsDown && quality <= prev.quality + 3)) trend = 'down';
      shot.trend = trend; shot.rushed = rushed;
      if (trend === 'up') {
        plan.momentum += 1;
        plan.fatigue = Math.max(0, plan.fatigue - 1.5);
        shot.note = `第 ${plan.count} 弹延续上升势头（势头 +1）`;
      } else if (trend === 'down') {
        plan.momentum -= 1;
        plan.fatigue += 2 + plan.count * 0.35;
        const b0 = japanBaiqiOf(artist);
        const drop = clamp(2.5 + plan.count * 0.35 + (rushed ? 1.5 : 0), 2, 14);
        artist.japanBaiqi = clamp(b0 - drop, 0, 100);
        artist.fatigue = clamp((artist.fatigue ?? 10) + 5 + plan.count * 0.4, 0, 100);
        artist.energy = clamp(artist.energy - 4, 0, 100);
        artist.stress = clamp(artist.stress + 4, 0, 100);
        shot.note = `${rushed ? '赶工连发' : '销量/质量回落'}：势头 -1，卖气 -${Math.round(drop * 10) / 10}（${Math.round(b0)}→${Math.round(artist.japanBaiqi)}），疲劳上涨`;
        news(s, `📉 ${artist.name} 连发企划第 ${plan.count} 弹${rushed ? '被指赶工透支' : '热度回落'}`, 'bad',
          `${plan.title} 第 ${plan.count} 弹《${rel.title}》${rushed ? `距上一弹仅 ${gapWeeks} 周/质量明显下滑，被歌迷吐槽“量产赶工”` : `首周销量约 ${firstWeekUnits.toLocaleString()}，明显不及上一弹`}：势头 -1，日本卖气降至 ${Math.round(artist.japanBaiqi)}，连发疲劳累计 ${Math.round(plan.fatigue)}。${plan.momentum <= -2 ? '企划已被判定透支失效，快停一停让艺人休整！' : '再这样下去会透支卖气与口碑。'}`, 'player', '📉');
      } else {
        plan.fatigue += 0.5;
        shot.note = '表现持平，势头维持';
      }
    } else {
      shot.note = '连发企划第 1 弹启动';
      news(s, `🔁 ${artist.name} 启动连发企划《${plan.title}》`, 'info', `第 1 弹《${rel.title}》首发（首周约 ${firstWeekUnits.toLocaleString()}）：${RENPATSU_GAP_WEEKS} 周内再发新单曲就会计入同一企划「第 N 弹」。3 / 6 / 12 弹且势头向上会引爆企划（话题、卖气、销量加成）；下滑或赶工会透支卖气、累积疲劳。`, 'player', '🔁');
    }
    plan.lastAbsWeek = absWeek;
    plan.shots.push(shot);
    if (plan.shots.length > 24) plan.shots.shift();

    // 里程碑判定：3 / 6 / 12 弹
    if (RENPATSU_MILESTONES.includes(plan.count)) {
      if (plan.momentum >= 0) {
        const rw = milestoneReward(plan.count);
        plan.milestonesHit.push(plan.count);
        artist.buzz = clamp((artist.buzz ?? 25) + rw.buzz, 0, 100);
        artist.japanBaiqi = clamp(japanBaiqiOf(artist) + rw.baiqi, 0, 100);
        artist.fame = clamp(artist.fame + rw.fame, 0, 100);
        artist.fandomRep = clamp((artist.fandomRep ?? 55) + rw.fanRep, 0, 100);
        artist.cooldowns['jpChartTop'] = absWeek;
        rel.heat = clamp(rel.heat + 8, 0, 100);
        rel.salesBoost = { weeksLeft: rw.weeks, mult: rw.salesMult, label: `连发企划 ${plan.count} 弹引爆` };
        rel.viralBoost = { weeksLeft: rw.weeks, streamMult: 1 + (rw.salesMult - 1) * 0.7, heatBoost: 1.2, label: `连发企划 ${plan.count} 弹` };
        shot.note += `；🎉 ${rw.name}：${rw.desc}`;
        news(s, `🎆 ${artist.name} 连发企划达成 ${plan.count} 弹：${rw.name}！`, 'good', `${plan.title} 第 ${plan.count} 弹《${rel.title}》触发里程碑：${rw.desc} 话题 +${rw.buzz}、日本卖气 +${rw.baiqi}、知名度 +${rw.fame}。`, 'player', '🎆');
      } else {
        news(s, `😵 ${artist.name} 连发企划第 ${plan.count} 弹里程碑变成“透支警报”`, 'bad', `${plan.title} 冲到第 ${plan.count} 弹时势头已转为 ${plan.momentum}：连发没有换来期待，反而把卖气与体力透支殆尽，歌迷出现明显审美疲劳。`, 'player', '😵');
      }
    }
    // 超过 12 弹继续连发：边际收益递减、疲劳飙升
    if (plan.count > 12) {
      plan.fatigue += 2.5;
      artist.fatigue = clamp((artist.fatigue ?? 10) + 4, 0, 100);
      shot.note += '；超过 12 弹后疲劳与边际递减加剧';
    }
    if (plan.momentum <= -2) {
      plan.active = false;
      plan.endedReason = '势头连续下滑（透支），企划失效';
      news(s, `🧯 ${artist.name} 连发企划因透支失效`, 'bad', `${plan.title} 连续下滑被判定透支，企划中止：卖气与疲劳已经亮起红灯，建议暂停发片、先休整或靠巡演/营销回血。`, 'player', '🧯');
    }
  }
  if (plans.length > 30) s.renpatsu = plans.slice(-30);
}

/** 给 UI 的当前连发状态摘要 */
export function renpatsuStatus(s: GameState, artist: Artist): { active: boolean; plan?: RenpatsuPlan; nextMilestone?: number; hint: string } {
  const plan = activeRenpatsuOf(s, artist.id) ?? (s.renpatsu ?? []).filter((p) => p.artistId === artist.id).slice(-1)[0];
  if (!plan) return { active: false, hint: '连发企划：近 4 周无在跑的连发计划。下一张新单曲将自动开启「第 1 弹」。' };
  if (!plan.active) return { active: false, plan, hint: `连发企划已结束（第 ${plan.count} 弹，${plan.endedReason ?? '收官'}）。` };
  const next = RENPATSU_MILESTONES.find((m) => m > plan.count);
  const left = RENPATSU_GAP_WEEKS - (s.date.absWeek - plan.lastAbsWeek);
  return { active: true, plan, nextMilestone: next, hint: `连发企划进行中：已到第 ${plan.count} 弹 · 势头 ${plan.momentum >= 0 ? '+' : ''}${plan.momentum} · 连发疲劳 ${Math.round(plan.fatigue)}${next ? ` · 距 ${next} 弹里程碑还差 ${next - plan.count} 弹` : ' · 已达成全部里程碑'} · ${left >= 0 ? `须在 ${left} 周内发下一弹，否则收官` : '已超时，下一弹将开启新企划'}` };
}
