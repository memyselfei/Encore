/* 后期性能维护（每周调用一次）：压缩存档体积，避免 40 年后状态膨胀到几十 MB
 * - releases.history：完整保留每周记录（最多 520 周，走势与周度表可查看全部周）；不再裁剪中间周
 * - localReviews：删除已存的重复短评文本（展示时按标题/艺人/媒体/分数确定性重生成）
 * - regionChartsMeta：清理 70 周前的在榜追踪键（否则无限增长）
 * - projects.notes：只保留最近 12 条
 */
import type { GameState } from './types';

export function compactStateWeekly(s: GameState): void {
  // 1) 地区榜在榜追踪清理
  const meta = s.regionChartsMeta;
  if (meta) {
    const cutoff = s.date.absWeek - 70;
    for (const k of Object.keys(meta)) {
      if (meta[k].lastAbs < cutoff) delete meta[k];
    }
  }
  // 2) 作品周历史：完整保留（releases.ts 已限制最多 520 周），这里不再裁剪
  for (const rel of s.releases) {
    // 3) 本地乐评短评去重存储（文本改为展示时确定性重生成）
    const lr = rel.localReviews;
    if (lr && lr.length) {
      for (const b of lr) {
        if (b.quote) delete b.quote;
        if (!b.lang) b.lang = 'en';
      }
    }
  }
  // 4) 旧企划备注裁剪
  for (const p of s.projects) {
    if (p.notes && p.notes.length > 12) p.notes = p.notes.slice(-12);
  }
  // 5) 极端情况保护：releases 数组里已休眠很久的作品不再保留周逐条记录以外的重字段
  for (const rel of s.releases) {
    if (rel.mvPlan && rel.mvPlan.views == null && rel.mvPlan.lyricViews == null && rel.mvPlan.officialTier == null && !rel.mvPlan.lyricReleased && !rel.mvPlan.officialReleased) {
      rel.mvPlan = undefined;
    }
  }
  // 6) 艺人周走势（最近 52 周：粉丝/死忠/话题度/知名度/口碑），供 Era 页走势图使用
  for (const a of s.artists) {
    const tr = (a.trend ??= []);
    if (tr.length && tr[tr.length - 1].w === s.date.absWeek) continue;
    tr.push({ w: s.date.absWeek, f: Math.round(a.fans), d: Math.round(a.diehardFans), b: Math.round(a.buzz ?? 0), fm: Math.round(a.fame), pr: Math.round(a.publicRep ?? 0), fr: Math.round(a.fandomRep ?? 0) });
    if (tr.length > 52) tr.splice(0, tr.length - 52);
  }
  // 7) 旧作品自动投放收尾：发行超过 80 周的「自动投放」计划清零。
  //    autoPromoPass 只维护近 75 周/热度>10 的作品，若不收尾，旧的 campaign.levels 会永久非零，
  //    导致 isActiveRelease 把每一张老作品都当成「活跃」每周重复结算（40 年后每周数百张，明显卡顿）。
  const absW = s.date.absWeek;
  for (const rel of s.releases) {
    if (!rel.launched) continue;
    const age = absW - rel.releaseAbsWeek;
    if (rel.campaign?.auto && age > 80) {
      const lv = rel.campaign.levels;
      if (lv && Object.values(lv).some((v) => (v ?? 0) > 0)) rel.campaign.levels = {};
    }
    // 超过 132 周的旧作若没有玩家手动投放，把残留热度压到休眠线以下（≤3），
    // 否则 isActiveRelease 会因 heat > 3 把老作品永久视为活跃，后期每周重复结算数百张。
    if (age > 132) {
      const manualPromo = rel.campaign && !rel.campaign.auto && Object.values(rel.campaign.levels ?? {}).some((v) => (v ?? 0) > 0);
      const reviving = !!rel.viralBoost && rel.viralBoost.weeksLeft > 0 && rel.viralBoost.revival; // r1018：旧作翻红期不压休眠线
      if (!manualPromo && !reviving && rel.heat > 3) rel.heat = 3;
    }
  }
}
