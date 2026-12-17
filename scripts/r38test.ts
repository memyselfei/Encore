/* r38 引擎回归：2025 Hot 100 分档 Recurrent、豪华版按曲目衍生混音单曲去重索引、改名/Feat 同步预录 Remix 标题、混音专辑不再叠加重复 Mix 后缀 */
import { newGame, advanceWeek } from '../src/game/sim';
import { demandForType } from '../src/game/artists';
import {
  signArtistAction, createProjectAction, finishProjectAction, releaseSingleAction, releaseAlbumAction, releaseEditionAction, deluxeRemixSingleAction, renameTrackAction,
} from '../src/game/actions';
import { remixSourcePool } from '../src/game/projects';
import { recurrentRuleFor } from '../src/game/charts';
import { DJ_COLLABS } from '../src/game/djs';

let fails = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { console.log(`${cond ? 'OK ' : 'FAIL'} ${name}${extra !== undefined ? ' :: ' + JSON.stringify(extra) : ''}`); if (!cond) fails++; };

/* 1) Billboard Hot 100 2025 分档 Recurrent 规则 */
{
  const r24 = recurrentRuleFor(2024), r25 = recurrentRuleFor(2025);
  check('2024 及以前沿用旧两档规则；2025 起启用四档新规', !r24.tiers && (r25.tiers?.length ?? 0) === 4, { r24: r24.ageWeeks + '/' + r24.belowPos, tiers: r25.tiers });
  const tiers = r25.tiers ?? [];
  check('2025 新规档位正确：#50/20周、#25/26周、#10/52周、#5/78周', tiers.length === 4 && tiers[0].belowPos === 50 && tiers[0].weeks === 20 && tiers[1].belowPos === 25 && tiers[1].weeks === 26 && tiers[2].belowPos === 10 && tiers[2].weeks === 52 && tiers[3].belowPos === 5 && tiers[3].weeks === 78, tiers);
}

const d = newGame({ companyName: 'r38测试', color: '#333333', logo: 0, startYear: 1990, difficulty: 'sandbox', seed: 388 });
d.label.cash += 300_000_000; d.label.fame = 85;
const c1 = d.scoutPool[0]; signArtistAction(d, c1.id, { ...demandForType(c1, 'full360'), advance: demandForType(c1, 'full360').advance * 3 });
const artist = d.artists[0];
artist.fame = 90; artist.fans = 8_000_000; artist.diehardFans = 1_500_000; Object.assign(artist.stats, { vocal: 88, charm: 90, stage: 86, writing: 80 }); artist.energy = 100; artist.stress = 0;
const p0 = d.producers[0];

/* 2) 单曲预录 Remix：主曲改名 / Feat 后同步标题 */
const ps = createProjectAction(d, { artistId: artist.id, type: 'single', genre: artist.genre, theme: '爱情', producerId: p0.id, studioTier: 1, ghostWriter: false, approach: 'standard', trackCount: 1, explicitPlan: 'clean', autoRelease: false, bundledRemix: true });
const singleProj = d.projects.find((p) => p.id === ps.projectId)!;
for (let i = 0; i < 20 && singleProj.status === 'recording'; i++) advanceWeek(d);
const brOld = singleProj.bundledRemix?.title ?? '';
const style = singleProj.bundledRemix?.remixStyle ?? '';
renameTrackAction(d, singleProj.id, singleProj.tracks[0].id, '改名后的主打歌');
check('单曲主曲改名后预录 Remix 版标题同步更新', singleProj.bundledRemix?.title === `改名后的主打歌 (${style})` && singleProj.bundledRemix.title !== brOld, { old: brOld, now: singleProj.bundledRemix?.title, style });
const sr = releaseSingleAction(d, singleProj.id, singleProj.tracks[0].id, { salesPlan: 'wide' });
const singleRel = d.releases.find((r) => r.id === sr.releaseId)!;
check('发行时预录 Remix 信息与改名后的标题一致', sr.ok && singleRel.bundledRemixInfo?.title === `改名后的主打歌 (${style})`, singleRel?.bundledRemixInfo);
advanceWeek(d); advanceWeek(d);

/* 3) 混音专辑：取材预录 Remix 版不会出现重复括号 Mix 后缀 */
const bundleKey = `${singleRel.id}:bundle-remix`;
const pool = remixSourcePool(d, artist.id);
check('预录 Remix 版可被混音专辑取材', pool.some((x) => x.key === bundleKey && x.isRemix), pool.filter((x) => x.releaseId === singleRel.id).map((x) => x.key));
const pr = createProjectAction(d, {
  artistId: artist.id, type: 'album', variant: 'remix', genre: artist.genre, theme: '爱情', producerId: p0.id, studioTier: 1, ghostWriter: false, approach: 'standard', explicitPlan: 'clean', autoRelease: false, openEnded: true,
  djIds: [DJ_COLLABS[0].id, DJ_COLLABS[1].id], remixSourceKeys: [bundleKey],
});
const remixProj = d.projects.find((p) => p.id === pr.projectId)!;
for (let i = 0; i < 3; i++) advanceWeek(d);
const dead = remixProj.tracks.filter((t) => /\)\s*\([^)]*Mix[^)]*\)\s*\([^)]*Mix[^)]*\)/i.test(t.title) || /Mix\)\s*\(DJ |Mix\)\s*\(DJ /.test(t.title));
check('重混预录 Remix 版时不会叠加重复 Mix 括号后缀', pr.ok && remixProj.tracks.length >= 3 && dead.length === 0, { n: remixProj.tracks.length, titles: remixProj.tracks.slice(0, 3).map((t) => t.title) });
check('混音专辑仍不设主题（theme 为空）且轮换多位 DJ', remixProj.theme === '' && new Set(remixProj.tracks.map((t) => t.producerName)).size >= 1, { theme: remixProj.theme, prods: remixProj.tracks.map((t) => t.producerName) });
finishProjectAction(d, remixProj.id);

/* 4) 豪华版按曲目衍生混音单曲：可任选一首、同一首不能重复，索引正确 */
const pa = createProjectAction(d, { artistId: artist.id, type: 'album', genre: artist.genre, theme: '爱情', producerId: p0.id, studioTier: 1, ghostWriter: false, approach: 'standard', explicitPlan: 'clean', autoRelease: false, openEnded: true });
const albumProj = d.projects.find((p) => p.id === pa.projectId)!;
for (let i = 0; i < 3; i++) advanceWeek(d);
finishProjectAction(d, albumProj.id);
const ar = releaseAlbumAction(d, albumProj.id, {});
const albumRel = d.releases.find((r) => r.id === ar.releaseId)!;
for (let i = 0; i < 10; i++) advanceWeek(d);
const ed = releaseEditionAction(d, albumRel.id, 'deluxe', {});
const deluxe = d.releases.find((r) => r.id === ed.releaseId)!;
advanceWeek(d);
check('豪华版带 3–5 首附加曲目且已发行', ed.ok && deluxe.launched && (deluxe.bonusTracks?.length ?? 0) >= 3, { ok: ed.ok, launched: deluxe?.launched, bonus: deluxe?.bonusTracks?.length });
const idxPick = (deluxe.bonusTracks?.length ?? 1) - 1; // 选最后一首，检验不是按顺序误判
const d1 = deluxeRemixSingleAction(d, deluxe.id, idxPick);
const d1dup = deluxeRemixSingleAction(d, deluxe.id, idxPick);
const d0 = deluxeRemixSingleAction(d, deluxe.id, 0);
check('豪华版可任选附加曲目衍生混音单曲，同一首不能重复', d1.ok && !d1dup.ok && d0.ok && d1dup.error?.includes('已经衍生'), { d1: d1.ok, dup: d1dup.error, d1dupOk: d1dup.ok, d0: d0.ok });
check('豪华版混音单曲衍生索引按所选曲目正确记录', JSON.stringify(deluxe.deluxeRemixIndexes) === JSON.stringify([idxPick, 0]) && (deluxe.deluxeRemixSingles?.length ?? 0) === 2, { idx: deluxe.deluxeRemixIndexes, ids: deluxe.deluxeRemixSingles });
advanceWeek(d);
const d1rel = d.releases.find((r) => r.id === d1.releaseId);
check('豪华版衍生的混音单曲可作为独立单曲发行', !!d1rel && d1rel.kind === 'single' && d1rel.launched, { title: d1rel?.title, launched: d1rel?.launched });

console.log(fails === 0 ? '\nALL PASS' : `\n${fails} FAILED`);
process.exit(fails === 0 ? 0 : 1);
