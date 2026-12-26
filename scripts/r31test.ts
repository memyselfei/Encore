/* r31 打磨回归：纯数字发行不被残留攒货选项延迟；旧存档买断署名不二次收费；混音专辑完成日志与无主题偏好复盘；补货默认倍数与渠道说明 */
import { newGame, advanceWeek } from '../src/game/sim';
import { demandForType } from '../src/game/artists';
import { signArtistAction, createProjectAction, releaseAlbumAction } from '../src/game/actions';
import { createAlbumRelease } from '../src/game/releases';
import { setProjectCredit } from '../src/game/credits';
import { defaultReorderMult, firstPressingFactor } from '../src/game/pressing';

let fails = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { console.log(`${cond ? 'OK ' : 'FAIL'} ${name}${extra !== undefined ? ' :: ' + JSON.stringify(extra) : ''}`); if (!cond) fails++; };

const d = newGame({ companyName: '打磨测试', color: '#333333', logo: 0, startYear: 1984, difficulty: 'sandbox', seed: 31 });
d.label.cash += 30_000_000;
const c = d.scoutPool[0]; signArtistAction(d, c.id, { ...demandForType(c, 'full360'), advance: demandForType(c, 'full360').advance * 2 });
const artist = d.artists[0];

// 1) 补货默认倍数与首批系数
{
  const fakeSingle = { kind: 'single', category: 'standard' } as never;
  const fakeAlbum = { kind: 'album', category: 'standard' } as never;
  const fakeDvd = { kind: 'album', category: 'dvd' } as never;
  check('默认补货倍数：单曲 2.6 / 专辑 3.0 / 影像 2.2', defaultReorderMult(fakeSingle) === 2.6 && defaultReorderMult(fakeAlbum) === 3.0 && defaultReorderMult(fakeDvd) === 2.2, { s: defaultReorderMult(fakeSingle), a: defaultReorderMult(fakeAlbum), d: defaultReorderMult(fakeDvd) });
  check('首批备货系数覆盖到第 2 次自动补货入库前（单曲 3.2 / 专辑 3.6 / 影像 2.2，避免第 3 周断货锯齿）', firstPressingFactor(fakeSingle) === 3.2 && firstPressingFactor(fakeAlbum) === 3.6 && firstPressingFactor(fakeDvd) === 2.2, { s: firstPressingFactor(fakeSingle), a: firstPressingFactor(fakeAlbum), d: firstPressingFactor(fakeDvd) });
}

// 2) 纯数字发行：向导残留的首批量/提前攒货选项不能延后发行
{
  const pr = createProjectAction(d, { artistId: artist.id, type: 'album', genre: artist.genre, theme: '爱情', producerId: d.producers[0].id, studioTier: 1, ghostWriter: false, approach: 'standard', explicitPlan: 'clean', trackCount: 6, autoRelease: false });
  const p = d.projects.find((x) => x.id === pr.projectId)!;
  for (let i = 0; i < 20 && p.status === 'recording'; i++) advanceWeek(d);
  const res = createAlbumRelease(d, { next: () => 0.5, int: () => 1, range: () => [0.5, 0.5] } as never, p.id, { formats: ['digitalAlbum'], initialPressingQty: 500000, prepWeeks: 3 } as never);
  const rel = res.release;
  check('纯数字专辑创建成功且不在工厂备货', !!rel && res.ok && !rel.scheduledLaunchAbsWeek && !rel.pressing, { ok: res.ok, sched: rel?.scheduledLaunchAbsWeek, pressing: !!rel?.pressing, err: res.error });
  if (rel) {
    advanceWeek(d);
    check('纯数字专辑没有被提前攒货选项延迟发行', rel.launched === true, { launched: rel.launched });
  }
}

// 3) 旧存档买断署名不二次收费
{
  const pr = createProjectAction(d, { artistId: artist.id, type: 'album', genre: artist.genre, theme: '爱情', producerId: d.producers[0].id, studioTier: 1, ghostWriter: false, approach: 'polish', trackCount: 6, explicitPlan: 'clean', autoRelease: false });
  const p = d.projects.find((x) => x.id === pr.projectId)!;
  // 模拟旧存档：没有 writerKind / writerId / writerSkill 的买断署名
  p.credit = { producerId: d.producers[0].id, producerName: d.producers[0].name, producerSource: 'external', producerPoints: 0, writerSource: 'buyout', writerName: '外援词曲（已买断）', writerShare: 0, buyoutFee: 4200 };
  const cash0 = d.label.cash;
  const r = setProjectCredit(d, p.id, { writerKind: 'external_writer', writerSource: 'buyout', producerSource: 'external', producerPoints: 0 });
  check('旧存档买断署名应用面板不二次收费', r.ok && d.label.cash === cash0 && p.credit.writerSource === 'buyout' && p.credit.buyoutFee === 4200, { ok: r.ok, cash0, cash1: d.label.cash, fee: p.credit.buyoutFee, err: r.error });
  for (let i = 0; i < 20 && p.status === 'recording'; i++) advanceWeek(d);
  check('旧存档企划正常完成', p.status === 'finished' && p.tracks.length >= 6, { status: p.status, n: p.tracks.length });
  // 之后正式发行这张专辑，攒够旧作池（6 + 6 = 12 首）
  releaseAlbumAction(d, p.id, {});
  advanceWeek(d);
}

// 4) 混音专辑：最新日志为混音完成说明，且不套用主题偏好复盘
{
  // 旧作池已有两张发行专辑（12 首）
  const pr = createProjectAction(d, { artistId: artist.id, type: 'album', variant: 'remix', genre: artist.genre, theme: '爱情', producerId: d.producers[0].id, studioTier: 1, ghostWriter: false, approach: 'standard', trackCount: 5, explicitPlan: 'clean', autoRelease: false });
  const rp = d.projects.find((x) => x.id === pr.projectId)!;
  for (let i = 0; i < 20 && rp && rp.status === 'recording'; i++) advanceWeek(d);
  const lastNote = rp.notes[rp.notes.length - 1]?.text ?? '';
  check('混音专辑最新日志是重混旧歌完成说明', rp.status === 'finished' && lastNote.includes('混音专辑录制完成') && lastNote.includes('不是全新写的新歌'), { last: lastNote.slice(0, 60) });
  check('混音专辑不套用主题偏好复盘（无主题加成/抵触）', !rp.notes.some((n) => n.text.includes('企划复盘') && (n.text.includes('主题：作品质量 +3') || n.text.includes('主题并不感冒'))), { notes: rp.notes.length });
  check('混音专辑曲目仍全部为旧歌 Mix', rp.tracks.length >= 5 && rp.tracks.every((t) => t.note.includes('重混自')), { first: rp.tracks[0]?.title });
}

console.log(fails === 0 ? '\nALL PASS' : `\n${fails} FAILED`);
process.exit(fails === 0 ? 0 : 1);
