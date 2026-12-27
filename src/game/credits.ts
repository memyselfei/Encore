/* 词曲与制作署名/分账（r29 重做：先词曲创作，再定制作人）：
 *   ① 词曲创作：歌手本人 / 公司其他艺人 / 外援词曲作者（名录 16 人，按曲风专长与水平选择）；合作方式 = 词曲池分成（唱片/流媒体收入 14% 版权池的约定比例）或一次性买断
 *   ② 制作人：外援制作人（企划选定的合作制作人） / 公司艺人操刀 / 歌手本人制作；制作人版税点数 0–8 点（占唱片收入 %）
 *   艺人可以亲自参与任一环节：可以只写歌、只制作、或自写自制；公司内其他艺人也能供稿或操刀制作。
 */
import type { Artist, CreditDeal, GameState, Project, Songwriter } from './types';
import { clamp, type Rng } from './rng';
import { dollarScale } from './eras';
import { GENRE_MAP, genreAffinity } from './genres';
import { PUB_RATE } from './economics';
import { producerFee } from './projects';
import { news } from './releases';

export const PRODUCER_SOURCES: { id: CreditDeal['producerSource']; name: string; icon: string; desc: string }[] = [
  { id: 'external', name: '外援制作人', icon: '🎹', desc: '企划选定的行业制作人：预付制作费照付，可谈版税点数（通常 2–5 点，最高 8 点），能力稳定。' },
  { id: 'internal_artist', name: '公司艺人操刀', icon: '🎼', desc: '让公司旗下另一位艺人担任制作人：返还 50% 预付制作费、版税点数更低（默认 2 点），该艺人获得劳务报酬与快乐/忠诚/履历提升，消耗少量体力。' },
  { id: 'self', name: '歌手本人制作', icon: '🎛️', desc: '艺人亲自担任制作人：返还 70% 预付制作费、无制作人版税点数；快乐/忠诚提升、压力略增。可与「词曲由谁写」自由组合（亲自写歌 + 亲自制作 = 自写自制）。' },
];

export const WRITER_KINDS: { id: NonNullable<CreditDeal['writerKind']>; name: string; icon: string; desc: string }[] = [
  { id: 'artist', name: '歌手本人创作', icon: '✍️', desc: `艺人亲自写词作曲（默认）：词曲池（唱片/流媒体收入的 ${Math.round(PUB_RATE * 100)}%）按约定比例归艺人；创作型歌手写歌还会提升成品质量/抓耳度。` },
  { id: 'internal_artist', name: '公司艺人供稿', icon: '🎤', desc: '请公司旗下其他艺人写歌：可选词曲池分成或一次性买断；供稿艺人会增加快乐/忠诚，写作能力高的艺人同样能提升成品。' },
  { id: 'external_writer', name: '外援词曲作者', icon: '✒️', desc: '从外援词曲作者名录挑选擅长该曲风的作者：一次性买断（版权归公司）或签词曲池分成；水平越高、曲风越对口，成品质量与抓耳度加成越大。' },
];

export const WRITER_SOURCES: { id: CreditDeal['writerSource']; name: string; icon: string; desc: string }[] = [
  { id: 'pool_share', name: '词曲池版权分成', icon: '📜', desc: `不付买断费：词曲作者持续从每笔唱片/流媒体收入中分走词曲版权池（${Math.round(PUB_RATE * 100)}%）的约定份额；若词曲作者是公司内部艺人，钱留在公司体系内但归艺人。` },
  { id: 'buyout', name: '词曲买断', icon: '💼', desc: '一次性买断词曲版权：当下付一笔买断费，此后全部词曲版权池归公司，长期更省。仅适用于公司艺人供稿与外援词曲作者。' },
];

/* ------------------------------- 外援词曲作者名录 ------------------------------- */

const SW_ARCHETYPES: { title: string; skill: number; genres: string[]; feeMult: number; bio: string }[] = [
  { title: '金牌旋律词人', skill: 5, genres: ['pop', 'rnb', 'soul', 'synthpop'], feeMult: 1.45, bio: '写过无数电台冠单的旋律圣手，副歌一到就让人跟唱。' },
  { title: '金曲制造机', skill: 5, genres: ['pop', 'disco', 'funk', 'edm'], feeMult: 1.4, bio: '流行工业的顶流写手，最懂当下榜单与舞池的口味。' },
  { title: '摇滚诗人', skill: 4, genres: ['rock', 'folk', 'grunge', 'punk', 'altrock'], feeMult: 1.15, bio: '词里有公路、火焰与酒馆的故事，摇滚乐队最信任的合作者。' },
  { title: '纳什维尔叙事者', skill: 4, genres: ['country', 'folk', 'americana', 'bluegrass', 'rockabilly'], feeMult: 1.1, bio: '乡村与 Americana 的金牌写手，三分钟唱完一生。' },
  { title: '节奏与押韵大师', skill: 4, genres: ['hiphop', 'rnb', 'trap', 'funk'], feeMult: 1.2, bio: '押韵密度与律动感拉满，嘻哈与 R&B 圈的抢手词曲搭档。' },
  { title: '情歌圣手', skill: 4, genres: ['soul', 'rnb', 'pop', 'jazz'], feeMult: 1.1, bio: '一句副歌就能让全场大合唱的抒情写手。' },
  { title: '青春流行写手', skill: 3, genres: ['pop', 'synthpop', 'kpop', 'jpop', 'disco'], feeMult: 0.95, bio: '专为青少年偶像与女团男团打造洗脑旋律。' },
  { title: '舞曲律动专家', skill: 3, genres: ['edm', 'house', 'disco', 'funk', 'synthpop'], feeMult: 0.95, bio: '把 Drop 与 Hook 算得明明白白的俱乐部写手。' },
  { title: '拉丁节奏写手', skill: 3, genres: ['latin', 'reggaeton', 'reggae', 'pop'], feeMult: 0.9, bio: '迈阿密与波多黎各的写手，天生带着热带律动。' },
  { title: '学院派词曲教授', skill: 4, genres: ['jazz', 'classical', 'folk', 'swing', 'smoothjazz'], feeMult: 1.25, bio: '和声与词作都极其考究，独立乐迷与乐评人的心头好。' },
  { title: '独立民谣诗人', skill: 3, genres: ['folk', 'indie', 'americana', 'altrock', 'emo'], feeMult: 0.85, bio: '小剧场与音乐节里长大的创作人，歌词细腻真诚。' },
  { title: '主流流行工坊', skill: 3, genres: ['pop', 'rnb', 'edm', 'latin'], feeMult: 0.9, bio: '高效、稳定、懂市场，给什么歌手都能交出不差的歌。' },
  { title: '新人创作才子', skill: 2, genres: ['pop', 'indie', 'folk', 'emo', 'altrock'], feeMult: 0.65, bio: '收费不高但灵感新鲜，偶尔能写出意想不到的句子。' },
  { title: '金属与硬核词人', skill: 4, genres: ['metal', 'rock', 'punk', 'grunge'], feeMult: 1.05, bio: '嘶吼、史诗与黑暗意象，重型音乐圈的老牌笔杆子。' },
  { title: '日系偶像写手', skill: 4, genres: ['jpop', 'citypop', 'synthpop', 'pop'], feeMult: 1.1, bio: '深谙日本偶像与动画主题曲的旋律密码。' },
  { title: 'K-Pop 顶级写手', skill: 4, genres: ['kpop', 'pop', 'edm', 'hiphop'], feeMult: 1.25, bio: '首尔各大娱乐公司的御用作曲/作词团队核心成员。' },
];

const SW_FIRST = ['林', '陈', '周', '李', '高', '黄', '苏', '许', '蔡', '张', 'Diane', 'Max', 'Olivia', 'Desmond', 'Carole', 'Lamont', 'Cynthia', 'Jimmy', 'Holly', 'Brian'];
const SW_LAST = ['夕', '伟菘', '杰伦', '宗盛', '晓松', '家驹', '打绿', '常德', '健雅', '亚东', 'Warren', 'Martin', 'Rodrigo', 'Child', 'King', 'Dozier', 'Weil', 'Webb', 'Knight', 'Wilson'];

export function makeSongwriters(s: GameState, rng: Rng): Songwriter[] {
  const list: Songwriter[] = [];
  const order = rng.shuffle(SW_ARCHETYPES);
  for (let i = 0; i < 16; i++) {
    const arch = order[i % order.length];
    const skill = clamp(arch.skill + (rng.chance(0.22) ? 1 : 0) - (rng.chance(0.18) ? 1 : 0), 1, 5);
    const isZh = rng.chance(0.5);
    const name = isZh ? `${rng.pick(SW_FIRST.slice(0, 10))}${rng.pick(['夕', '伟菘', '一鸣', '思远', '子谦', '若琳', '明轩', '诗雨', '嘉铭', '晓峰'])}` : `${rng.pick(SW_FIRST.slice(10))} ${rng.pick(SW_LAST.slice(10))}`;
    list.push({
      id: `sw${s.seq++}`, name, title: arch.title, skill,
      genres: arch.genres.filter((g) => !!GENRE_MAP[g as keyof typeof GENRE_MAP]) as Songwriter['genres'],
      feeMult: Math.round(arch.feeMult * rng.range(0.9, 1.15) * 100) / 100, bio: arch.bio,
    });
  }
  return list;
}

/** 延迟生成外援词曲作者名录（兼容旧存档；之后随制作人一起每两年刷新） */
export function ensureSongwriters(s: GameState, rng?: Rng): Songwriter[] {
  if (s.songwriters && s.songwriters.length > 0) return s.songwriters;
  // 用确定性随机（不依赖外部 rng 也能工作）
  let seed = ((s.seed ?? 1) ^ 0x9e3779b9 ^ ((s.date?.absWeek ?? 0) * 2654435761)) >>> 0;
  const fakeRng = {
    next: () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; },
  } as unknown as Rng;
  void rng;
  s.songwriters = makeSongwriters(s, fakeRng);
  return s.songwriters;
}

/* ------------------------------- 费用计算 ------------------------------- */

export function buyoutFeeFor(s: GameState, type: Project['type']): number {
  const scale = dollarScale(s.date.year);
  return Math.round((type === 'single' ? 25000 : type === 'ep' ? 40000 : 70000) * scale);
}

/** 词曲买断费：按作者身份/水平/曲风匹配与项目类型计算 */
export function writerBuyoutFee(s: GameState, project: Project, kind: NonNullable<CreditDeal['writerKind']>, skill: number, match: boolean, feeMult = 1): number {
  const base = buyoutFeeFor(s, project.type);
  if (kind === 'internal_artist') return Math.round(base * 0.55);
  if (kind === 'external_writer') return Math.round(base * (0.7 + skill * 0.1) * feeMult * (match ? 1.08 : 0.95) / 100) * 100;
  return base;
}

export function inferWriterKind(c: CreditDeal | undefined, artist?: Artist): NonNullable<CreditDeal['writerKind']> {
  if (!c) return 'artist';
  if (c.writerKind) return c.writerKind;
  if (c.writerSource === 'buyout') return 'external_writer';
  return 'artist';
}

/* ----------------------- r100.8：署名 → 权利归属（分成 / 重录都按署名，不再默认「歌手就是作者」） ----------------------- */

/** 该企划的词曲是否由歌手本人署名创作。
 *  外援词曲作者 / 公司其他艺人供稿 / 枪手代写（ghostWriter）→ 歌手本人没参与词曲，就**没有**词曲池分成、也**不能**拿旧作去重录夺权；
 *  旧存档没有 credit、也不是枪手 → 按默认（本人创作）处理。 */
export function artistWroteLyrics(p: { ghostWriter?: boolean; credit?: CreditDeal } | undefined | null): boolean {
  if (!p) return true;
  if (p.ghostWriter) return false;
  const c = p.credit;
  if (!c) return true;
  return inferWriterKind(c) === 'artist';
}

/** 歌手本人是否亲自操刀制作（producerSource === 'self'）——只有亲自制作才拿制作人版税点数/署名 */
export function artistProducedIt(p: { credit?: CreditDeal } | undefined | null): boolean {
  return p?.credit?.producerSource === 'self';
}

/** 词曲池怎么分（纯函数；releases.ts 记账、publishing.ts 估值与测试共用）：
 *   - 本人词曲署名：池归歌手（作者）→ 公司按合约 publishingShare 抽成 companyShare，其余归歌手 artistShare；
 *   - 外援/公司其他艺人 买断：池 100% 归公司（买断费在企划阶段已付），歌手 0；
 *   - 外援/公司其他艺人 池分成：词曲作者拿 writerShare，余下归公司，歌手 0。
 *  返回：companyShare / artistShare / writerCost 三项（均以 pubPool 为基数）。 */
export function splitPublishingPool(
  pubPool: number, artist: Artist | null | undefined,
  artistWrote: boolean, credit: CreditDeal | undefined, companyShareForArtist: (a: Artist, pool: number) => number,
): { companyShare: number; artistShare: number; writerCost: number } {
  const pool = Math.max(0, pubPool);
  if (!artist) return { companyShare: pool, artistShare: 0, writerCost: 0 };
  if (artistWrote) {
    const companyShare = companyShareForArtist(artist, pool);
    return { companyShare, artistShare: Math.max(0, pool - companyShare), writerCost: 0 };
  }
  if (credit && credit.writerSource === 'pool_share') {
    const ws = clamp(credit.writerShare ?? 1, 0, 1);
    const writerCost = pool * ws;
    return { companyShare: pool - writerCost, artistShare: 0, writerCost };
  }
  return { companyShare: pool, artistShare: 0, writerCost: 0 };
}

export function defaultCreditDeal(s: GameState, project: Project): CreditDeal {
  const producer = s.producers.find((p) => p.id === project.producerId);
  const artist = s.artists.find((a) => a.id === project.artistId) ?? s.alumni.find((a) => a.id === project.artistId);
  if (project.ghostWriter) {
    const roster = ensureSongwriters(s);
    const match = roster.filter((w) => genreAffinity(w.genres, project.genre) >= 0.5);
    const w = (match.length ? match : roster).slice().sort((a, b) => b.skill - a.skill)[0];
    if (w) {
      const wMatch = genreAffinity(w.genres, project.genre) >= 0.5;
      return {
        producerId: project.producerId, producerName: producer?.name ?? '外援制作人', producerSource: 'external', producerPoints: 0,
        writerKind: 'external_writer', writerId: w.id, writerName: w.name, writerSkill: w.skill, writerMatch: wMatch,
        writerSource: 'buyout', writerShare: 0, buyoutFee: Math.round(writerBuyoutFee(s, project, 'external_writer', w.skill, wMatch, w.feeMult) * 0.6),
      };
    }
  }
  return {
    producerId: project.producerId, producerName: producer?.name ?? '外援制作人', producerSource: 'external', producerPoints: 0,
    writerKind: 'artist', writerId: artist?.id ?? project.artistId, writerName: artist?.name ?? '艺人本人', writerSkill: clamp(Math.round((artist?.stats.writing ?? 50) / 20), 1, 5), writerMatch: true,
    writerSource: 'pool_share', writerShare: 1, buyoutFee: 0,
  };
}

export function ensureProjectCredit(s: GameState, project: Project): CreditDeal {
  if (!project.credit) project.credit = defaultCreditDeal(s, project);
  return project.credit;
}

/** 查询项目当前的署名/分账状态（供 UI 展示）—— 先词曲，再制作人 */
export function creditSummary(s: GameState, project: Project | undefined): string {
  if (!project) return '';
  const c = project.credit;
  if (!c) return '尚未设置词曲与制作人署名（默认：歌手本人写歌 · 外援制作人预付制）';
  const wk = inferWriterKind(c);
  const wKindName = WRITER_KINDS.find((x) => x.id === wk)?.name ?? '词曲作者';
  const wr = c.writerSource === 'buyout' ? `买断 $${(c.buyoutFee ?? 0).toLocaleString()}` : `词曲池分成 ${Math.round((c.writerShare ?? 1) * 100)}%`;
  const src = PRODUCER_SOURCES.find((x) => x.id === c.producerSource)?.name ?? c.producerSource;
  return `词曲：${c.writerName}（${wKindName} · ${wr}）→ 制作人：${c.producerName}（${src}${c.producerPoints > 0 ? ` · 版税 ${c.producerPoints} 点` : ' · 无版税'}）`;
}

export interface CreditPatch {
  producerSource?: CreditDeal['producerSource'];
  producerPoints?: number;
  internalArtistId?: string;
  writerKind?: NonNullable<CreditDeal['writerKind']>;
  writerId?: string;
  writerSource?: CreditDeal['writerSource'];
  writerShare?: number;
  writerName?: string;
}

export function setProjectCredit(d: GameState, projectId: string, patch: CreditPatch): { ok: boolean; error?: string; message?: string } {
  const project = d.projects.find((p) => p.id === projectId);
  if (!project) return { ok: false, error: '找不到企划' };
  if (project.status === 'abandoned') return { ok: false, error: '企划已放弃' };
  if (project.releaseId) {
    const rel = d.releases.find((r) => r.id === project.releaseId);
    if (rel?.launched) return { ok: false, error: '作品已正式发行，词曲/制作署名与分账不能再改' };
  }
  const cur = ensureProjectCredit(d, project);
  const curWriterKind = inferWriterKind(cur);
  const scale = dollarScale(d.date.year);
  const producer = d.producers.find((p) => p.id === project.producerId);
  const artist = d.artists.find((a) => a.id === project.artistId) ?? d.alumni.find((a) => a.id === project.artistId);
  const fee = producer ? producerFee(d, producer, project.type) : 0;
  const next: CreditDeal = { ...cur, writerKind: curWriterKind, writerId: cur.writerId ?? (curWriterKind === 'artist' ? artist?.id ?? project.artistId : undefined) };
  next.writerSkill = cur.writerSkill ?? (curWriterKind === 'artist' ? clamp(Math.round((artist?.stats.writing ?? 50) / 20), 1, 5) : undefined);
  next.writerMatch = cur.writerMatch ?? true;
  const msg: string[] = [];

  /* ---------- ① 词曲创作 ---------- */
  const newKind: NonNullable<CreditDeal['writerKind']> = patch.writerKind ?? next.writerKind ?? 'artist';
  const kindChanged = newKind !== curWriterKind;
  let newWriterId = patch.writerId ?? (kindChanged ? undefined : next.writerId);
  if (newKind === 'artist') newWriterId = artist?.id ?? project.artistId;
  if (newKind === 'internal_artist' && !newWriterId && kindChanged) {
    // 默认挑一位公司内其他艺人（未在录制中的优先）
    const cand = d.artists.find((a) => a.id !== project.artistId && !d.projects.some((p) => p.artistId === a.id && p.status === 'recording' && p.id !== project.id)) ?? d.artists.find((a) => a.id !== project.artistId);
    newWriterId = cand?.id;
  }
  if (newKind === 'external_writer' && !newWriterId && kindChanged) {
    // 只在用户主动切换到外援词曲作者时默认挑一位；旧存档的「已买断」空署名不因打开面板而擅自换人/二次收费
    const roster = ensureSongwriters(d);
    const cand = roster.find((w) => genreAffinity(w.genres, project.genre) >= 0.5) ?? roster[0];
    newWriterId = cand?.id;
  }
  const writerIdChanged = newWriterId !== next.writerId;
  const kindOrIdChanged = kindChanged || writerIdChanged;
  if (kindOrIdChanged) {
    if (newKind === 'artist') {
      if (!artist) return { ok: false, error: '找不到艺人' };
      next.writerKind = 'artist'; next.writerId = artist.id; next.writerName = artist.name;
      next.writerSkill = clamp(Math.round(artist.stats.writing / 20), 1, 5); next.writerMatch = true;
      next.writerSource = 'pool_share'; next.writerShare = clamp(patch.writerShare ?? cur.writerShare ?? 1, 0.1, 1); next.buyoutFee = 0;
      artist.happiness = clamp(artist.happiness + 2, 0, 100); artist.loyalty = clamp(artist.loyalty + 1, 0, 100);
      msg.push(`词曲改由 ${artist.name} 本人创作（词曲池分成 ${Math.round(next.writerShare * 100)}%）；${artist.name} 快乐 +2 / 忠诚 +1。`);
    } else if (newKind === 'internal_artist') {
      const w = d.artists.find((a) => a.id === newWriterId);
      if (!w) return { ok: false, error: '请选择一位公司旗下艺人供稿' };
      if (w.id === project.artistId) return { ok: false, error: '歌手本人写歌请选「歌手本人创作」' };
      next.writerKind = 'internal_artist'; next.writerId = w.id; next.writerName = w.name;
      next.writerSkill = clamp(Math.round(w.stats.writing / 20), 1, 5); next.writerMatch = (w.affinity[project.genre] ?? 55) >= 62 || genreAffinity([w.genre, ...(w.secondaryGenre ? [w.secondaryGenre] : [])], project.genre) >= 0.7;
      next.writerSource = 'buyout'; next.buyoutFee = 0; next.writerShare = 0;
      w.happiness = clamp(w.happiness + 2, 0, 100); w.loyalty = clamp(w.loyalty + 1, 0, 100);
      msg.push(`词曲改由公司艺人 ${w.name} 供稿。`);
    } else {
      const roster = ensureSongwriters(d);
      const w = roster.find((x) => x.id === newWriterId);
      if (!w) return { ok: false, error: '找不到该外援词曲作者（名录可能已刷新，请重新选择）' };
      const match = genreAffinity(w.genres, project.genre) >= 0.5;
      next.writerKind = 'external_writer'; next.writerId = w.id; next.writerName = w.name;
      next.writerSkill = w.skill; next.writerMatch = match;
      next.writerSource = 'buyout'; next.buyoutFee = 0; next.writerShare = 0;
      msg.push(`词曲改为外援词曲作者 ${w.name}（${w.title} · ${match ? '擅长' : '非擅长'}${GENRE_MAP[project.genre]?.name ?? project.genre} · 水平 ${w.skill}/5）。`);
    }
  }

  // 词曲合作方式（分成/买断）：艺人本人只能分成；其他人可买断或分成
  let desiredSource: CreditDeal['writerSource'] = patch.writerSource ?? next.writerSource;
  if (next.writerKind === 'artist') desiredSource = 'pool_share';
  if (desiredSource === 'buyout') {
    if (next.writerKind === 'artist') {
      // 歌手本人写歌不走买断
      next.writerSource = 'pool_share';
    } else {
      const roster = ensureSongwriters(d);
      const ext = next.writerKind === 'external_writer' ? roster.find((x) => x.id === next.writerId) : undefined;
      if (next.writerKind === 'external_writer' && !ext && (kindOrIdChanged || next.writerId)) return { ok: false, error: '找不到该外援词曲作者' };
      const wKind: NonNullable<CreditDeal['writerKind']> = next.writerKind === 'external_writer' ? 'external_writer' : 'internal_artist';
      const alreadyBuyoutSame = cur.writerSource === 'buyout' && !kindOrIdChanged;
      // 同一位作者、原本就是买断合同：沿用已付买断费（旧存档没有署名 id / 水平字段时不重新报价、不二次收费）
      const newFee = alreadyBuyoutSame && (cur.buyoutFee ?? 0) > 0
        ? cur.buyoutFee
        : writerBuyoutFee(d, project, wKind, next.writerSkill ?? ext?.skill ?? 2, next.writerMatch ?? (ext ? genreAffinity(ext.genres, project.genre) >= 0.5 : false), ext?.feeMult ?? 1);
      const pay = alreadyBuyoutSame ? Math.max(0, newFee - (cur.buyoutFee ?? 0)) : newFee;
      // 如果之前是同一作者的分成合同改买断，也要付全额买断费
      if (pay > 0) {
        if (d.label.cash < pay) return { ok: false, error: `现金不足：词曲买断需要 $${pay.toLocaleString()}` };
        d.label.cash -= pay; d.label.totalCosts += pay; project.totalCost += pay;
      }
      next.writerSource = 'buyout'; next.buyoutFee = newFee; next.writerShare = 0;
      if (kindOrIdChanged || !alreadyBuyoutSame) msg.push(`词曲一次性买断（$${newFee.toLocaleString()}）：此后 ${Math.round(PUB_RATE * 100)}% 词曲版权池全归公司，不再持续分成。`);
    }
  } else {
    if (next.writerSource === 'buyout' && cur.writerSource !== 'buyout' && !kindOrIdChanged) {
      // 从买断改回分成
      msg.push('词曲改回版权池分成（此前支付的买断费不可退）。');
    }
    const share = clamp(patch.writerShare ?? (cur.writerSource === 'pool_share' && !kindOrIdChanged ? next.writerShare : 1), 0.1, 1);
    next.writerSource = 'pool_share'; next.writerShare = share; next.buyoutFee = 0;
    if (patch.writerShare != null || kindOrIdChanged || desiredSource !== cur.writerSource) {
      msg.push(`词曲按版权池分成：每笔收入中词曲池（${Math.round(PUB_RATE * 100)}%）的 ${Math.round(share * 100)}% 归 ${next.writerName}（持续支付）。`);
    }
  }

  /* ---------- ② 制作人 ---------- */
  if (patch.producerSource && patch.producerSource !== cur.producerSource) {
    const src = patch.producerSource;
    if (src === 'internal_artist' || src === 'self') {
      let internal: Artist | undefined;
      if (src === 'internal_artist') {
        const id = patch.internalArtistId ?? cur.internalArtistId;
        internal = d.artists.find((a) => a.id === id);
        if (!internal) return { ok: false, error: '请选择一位公司旗下艺人担任制作人' };
        if (internal.id === project.artistId) return { ok: false, error: '歌手本人制作请选「歌手本人制作」' };
        if (d.projects.some((p) => p.artistId === internal!.id && p.status === 'recording' && p.id !== project.id)) return { ok: false, error: `${internal.name} 自己正在录制企划，分身乏术` };
        if (internal.energy < 25) return { ok: false, error: `${internal.name} 体力不足（${Math.round(internal.energy)}），无法再兼顾制作` };
      }
      const refundRate = src === 'self' ? 0.7 : 0.5;
      const refund = cur.producerSource === 'external' ? Math.round(fee * refundRate) : 0;
      if (refund > 0) { d.label.cash += refund; d.label.totalCosts = Math.max(0, d.label.totalCosts - refund); project.totalCost = Math.max(0, project.totalCost - refund); }
      next.producerSource = src;
      next.producerPoints = src === 'self' ? 0 : clamp(Math.round(patch.producerPoints ?? (src === 'internal_artist' ? 2 : 0)), 0, 8);
      if (src === 'internal_artist' && internal) {
        next.internalArtistId = internal.id; next.internalArtistName = internal.name; next.producerName = internal.name;
        internal.happiness = clamp(internal.happiness + 4, 0, 100);
        internal.loyalty = clamp(internal.loyalty + 3, 0, 100);
        internal.energy = clamp(internal.energy - 6, 0, 100);
        internal.stress = clamp(internal.stress + 2, 0, 100);
        internal.history.producedCount = (internal.history.producedCount ?? 0) + 1;
        const labor = Math.round(4000 * scale);
        d.label.cash -= labor; d.label.totalCosts += labor; project.totalCost += labor; project.weeklyCost = Math.round(project.weeklyCost * 0.93);
        msg.push(`制作人改由公司艺人 ${internal.name} 操刀：返还外包预付 $${refund.toLocaleString()}，支付内部劳务 $${labor.toLocaleString()}，版税 ${next.producerPoints} 点；${internal.name} 快乐 +4 / 忠诚 +3 / 体力 -6，制作履历 +1。`);
      } else {
        next.internalArtistId = undefined; next.internalArtistName = undefined; next.producerName = `${artist?.name ?? '艺人'}（亲自制作）`;
        next.producerPoints = 0;
        if (artist) { artist.happiness = clamp(artist.happiness + 3, 0, 100); artist.loyalty = clamp(artist.loyalty + 2, 0, 100); artist.stress = clamp(artist.stress + 4, 0, 100); }
        if (cur.producerSource === 'external') project.weeklyCost = Math.round(project.weeklyCost * 0.9);
        msg.push(`改由 ${artist?.name ?? '艺人'} 亲自担任制作人：返还外包预付 $${refund.toLocaleString()}，无制作人版税点数；${artist?.name ?? '艺人'} 快乐 +3 / 忠诚 +2 / 压力 +4${cur.producerSource === 'external' ? '，制作周成本 -10%' : ''}。`);
      }
    } else {
      next.producerSource = 'external';
      next.producerName = producer?.name ?? '外援制作人';
      next.internalArtistId = undefined; next.internalArtistName = undefined;
      next.producerPoints = clamp(Math.round(patch.producerPoints ?? (cur.producerPoints || 2)), 0, 8);
      msg.push(`制作人改回外援制作人 ${next.producerName}：版税 ${next.producerPoints} 点（从每周唱片收入中持续支付）；此前的返还不可追回。`);
    }
  } else if (patch.producerPoints != null) {
    if (next.producerSource === 'self') return { ok: false, error: '歌手本人制作没有制作人版税点数' };
    const v = clamp(Math.round(patch.producerPoints), 0, 8);
    if (v !== next.producerPoints) { next.producerPoints = v; msg.push(`制作人版税点数调整为 ${next.producerPoints} 点（占唱片收入 ${next.producerPoints}%）。`); }
  }
  if (next.producerSource !== 'external') next.producerPoints = next.producerSource === 'self' ? 0 : next.producerPoints;

  project.credit = next;
  if (msg.length) news(d, `🎼 《${project.title}》词曲与制作署名更新`, 'info', msg.join(' '), 'player', '🎼');
  return { ok: true, message: msg.length ? msg.join(' ') : '词曲/制作署名与分账没有变化。' };
}
