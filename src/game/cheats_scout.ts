/* 作弊辅助：生成一批高潜力天才新人（供 cheats.ts 使用，独立文件避免循环依赖） */
import type { GameState, ScoutCandidate } from './types';
import type { Rng } from './rng';
import { clamp } from './rng';
import { generateScoutCandidate } from './artists';

export function generateScoutPoolBoost(s: GameState, rng: Rng, count: number): ScoutCandidate[] {
  const out: ScoutCandidate[] = [];
  for (let i = 0; i < count; i++) {
    const cand = generateScoutCandidate(s, rng, { tier: i % 2 === 0 ? 'rising' : 'underground' });
    const a = cand.artist;
    a.stats = {
      vocal: clamp(Math.max(a.stats.vocal, rng.int(84, 97)), 1, 99),
      writing: clamp(Math.max(a.stats.writing, rng.int(78, 95)), 1, 99),
      stage: clamp(Math.max(a.stats.stage, rng.int(82, 97)), 1, 99),
      charm: clamp(Math.max(a.stats.charm, rng.int(84, 97)), 1, 99),
    };
    if (a.kind === 'band') for (const m of a.members) m.stats = { vocal: rng.int(80, 95), writing: rng.int(75, 92), instrument: rng.int(82, 96), stage: rng.int(78, 94), charm: rng.int(76, 93) };
    a.growth = rng.int(82, 97);
    a.fame = Math.max(a.fame, rng.int(16, 32));
    a.fans = Math.max(a.fans, rng.int(60000, 220000));
    a.diehardFans = Math.round(a.fans * 0.24);
    a.buzz = rng.int(20, 45);
    a.publicRep = rng.int(60, 75);
    a.fandomRep = rng.int(60, 76);
    cand.tier = '天才新人';
    cand.tierDesc = '作弊生成 · 高潜力天才新人';
    cand.scoutNote = `作弊模式生成的天才新人：五维俱佳、潜力 ${a.growth}，自带一批粉丝。`;
    cand.expiresAbsWeek = s.date.absWeek + 99;
    out.push(cand);
  }
  return out.slice(0, 8);
}
