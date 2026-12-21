/* 乐评本地化生态：
 * - 7 大市场本地媒体池（按年代切换：早期纸媒 / 经典时代 / 互联网时代）
 * - 多语言短评（英/法/德/西/意/日/韩/葡）：每个市场给作品打出有本地口味偏差的分数与当地语言短评
 * - 年度乐评榜（年评榜）：年末归档当年媒体口碑最高的专辑/单曲（玩家作品 + 对手/本地乐坛）
 * - 可耍手段：买软文（抬媒体分与曝光）、刷用户分（抬用户评分），但会随次数与「包装依赖度」累积露馅风险
 */
import type { GameState, GenreId, Release } from './types';
import { clamp, makeRng, type Rng } from './rng';
import { dollarScale } from './eras';
import { marketWindScore } from './marketwind';
import { news, findArtistById } from './releases';

export type ReviewMarket = 'us' | 'uk' | 'europe' | 'japan' | 'korea' | 'latam' | 'anz';
export type ReviewLang = 'en' | 'fr' | 'de' | 'es' | 'it' | 'ja' | 'ko' | 'pt';

export const REVIEW_MARKETS: { id: ReviewMarket; name: string; flag: string }[] = [
  { id: 'us', name: '美国', flag: '🇺🇸' }, { id: 'uk', name: '英国', flag: '🇬🇧' }, { id: 'europe', name: '欧洲大陆', flag: '🇪🇺' },
  { id: 'japan', name: '日本', flag: '🇯🇵' }, { id: 'korea', name: '韩国', flag: '🇰🇷' }, { id: 'latam', name: '拉丁美洲', flag: '🌎' }, { id: 'anz', name: '澳新', flag: '🌏' },
];

interface OutletDef { name: string; lang: ReviewLang }
const OUTLET_POOLS: Record<ReviewMarket, { early: OutletDef[]; classic: OutletDef[]; modern: OutletDef[] }> = {
  us: {
    early: [{ name: 'Rolling Stone', lang: 'en' }, { name: 'Creem', lang: 'en' }, { name: 'Down Beat', lang: 'en' }, { name: 'Billboard', lang: 'en' }],
    classic: [{ name: 'Rolling Stone', lang: 'en' }, { name: 'Spin', lang: 'en' }, { name: 'Vibe', lang: 'en' }, { name: 'Alternative Press', lang: 'en' }],
    modern: [{ name: 'Pitchfork', lang: 'en' }, { name: 'Rolling Stone', lang: 'en' }, { name: 'Billboard', lang: 'en' }, { name: 'Stereogum', lang: 'en' }, { name: 'Complex', lang: 'en' }],
  },
  uk: {
    early: [{ name: 'NME', lang: 'en' }, { name: 'Melody Maker', lang: 'en' }, { name: 'Sounds', lang: 'en' }],
    classic: [{ name: 'NME', lang: 'en' }, { name: 'Q Magazine', lang: 'en' }, { name: 'Melody Maker', lang: 'en' }, { name: 'The Guardian', lang: 'en' }],
    modern: [{ name: 'NME', lang: 'en' }, { name: 'The Guardian', lang: 'en' }, { name: 'Uncut', lang: 'en' }, { name: 'DIY', lang: 'en' }, { name: 'Clash', lang: 'en' }],
  },
  europe: {
    early: [{ name: 'Sounds (DE)', lang: 'de' }, { name: 'Salut les Copains', lang: 'fr' }, { name: 'Musica e Dischi', lang: 'it' }],
    classic: [{ name: 'Les Inrockuptibles', lang: 'fr' }, { name: 'Spex (DE)', lang: 'de' }, { name: 'Rockdelux', lang: 'es' }, { name: 'Il Mucchio', lang: 'it' }],
    modern: [{ name: 'Les Inrockuptibles', lang: 'fr' }, { name: 'Der Spiegel Kultur', lang: 'de' }, { name: 'Rockdelux', lang: 'es' }, { name: 'La Repubblica XL', lang: 'it' }, { name: 'Platórmanía', lang: 'es' }],
  },
  japan: {
    early: [{ name: '音楽専科', lang: 'ja' }, { name: 'New Music Magazine', lang: 'ja' }],
    classic: [{ name: 'ROCKIN\'ON JAPAN', lang: 'ja' }, { name: 'CDジャーナル', lang: 'ja' }, { name: 'WHAT\'s IN?', lang: 'ja' }],
    modern: [{ name: '音楽ナタリー', lang: 'ja' }, { name: 'リアルサウンド', lang: 'ja' }, { name: 'ROCKIN\'ON JAPAN', lang: 'ja' }, { name: 'Billboard JAPAN', lang: 'ja' }],
  },
  korea: {
    early: [{ name: '한국음반신문', lang: 'ko' }, { name: '주간 가요', lang: 'ko' }],
    classic: [{ name: '한겨레 문화', lang: 'ko' }, { name: '대중음악', lang: 'ko' }],
    modern: [{ name: 'IZM', lang: 'ko' }, { name: 'Weiv', lang: 'ko' }, { name: '한겨레', lang: 'ko' }, { name: '멜론 매거진', lang: 'ko' }],
  },
  latam: {
    early: [{ name: 'El Heraldo Musical', lang: 'es' }, { name: 'Revista Sombra', lang: 'es' }],
    classic: [{ name: 'Canto Nuevo', lang: 'es' }, { name: 'Bizz (BR)', lang: 'pt' }, { name: 'La Nación Cultura', lang: 'es' }],
    modern: [{ name: 'Rolling Stone en Español', lang: 'es' }, { name: 'Indie Hoy', lang: 'es' }, { name: 'O Globo Cultura', lang: 'pt' }, { name: 'Sonido', lang: 'es' }],
  },
  anz: {
    early: [{ name: 'Juke Magazine', lang: 'en' }, { name: 'RAM', lang: 'en' }],
    classic: [{ name: 'Triple J Magazine', lang: 'en' }, { name: 'The Age', lang: 'en' }],
    modern: [{ name: 'Triple J', lang: 'en' }, { name: 'NZ Herald', lang: 'en' }, { name: 'Happy Mag', lang: 'en' }, { name: 'The Guardian Australia', lang: 'en' }],
  },
};

function eraOf(year: number): 'early' | 'classic' | 'modern' {
  return year < 1975 ? 'early' : year < 2000 ? 'classic' : 'modern';
}

export function outletsFor(market: ReviewMarket, year: number): OutletDef[] {
  return OUTLET_POOLS[market][eraOf(year)];
}

/** 各市场乐评口味偏差（相对美国主流媒体分） */
const MARKET_BIAS: Record<ReviewMarket, Partial<Record<GenreId, number>>> = {
  us: { hiphop: 2, rnb: 2, country: 1, rock: 1 },
  uk: { rock: 4, punk: 5, synthpop: 3, grunge: 2, pop: -2 },
  europe: { synthpop: 4, edm: 4, disco: 3, folk: 1 },
  japan: { pop: 4, synthpop: 4, rock: 2, jazz: 2, edm: 1, hiphop: -2 },
  korea: { pop: 3, rnb: 2, edm: 2, hiphop: 1, rock: -1 },
  latam: { latin: 6, reggae: 4, pop: 2, disco: 1, country: -2 },
  anz: { rock: 4, country: 2, folk: 2, pop: 1, grunge: 2 },
};

const QUOTES: Record<ReviewLang, { high: string[]; good: string[]; mid: string[]; low: string[] }> = {
  en: {
    high: ['{a}\'s “{t}” is a career-defining statement — every second earns its place.', 'A near-flawless release: “{t}” sounds like the record everyone will be chasing next year.', 'Bold, precise and alive — “{t}” is the work of an artist at full power.'],
    good: ['“{t}” is a confident, well-built record with a handful of genuinely great moments.', '{a} sounds focused on “{t}”: sharp hooks, clean production, few missteps.', 'A sturdy step forward — “{t}” may not reinvent the wheel, but it spins beautifully.'],
    mid: ['“{t}” has its moments, but too often settles for safe choices.', 'Competent but forgettable — {a} can do sharper than this.', 'A few sparks, mostly filler; “{t}” never quite catches fire.'],
    low: ['“{t}” feels unfinished and oddly hollow — a missed opportunity.', 'Flat production and thin writing: “{t}” is hard to sit through.', '{a} deserves better than this scattered, tired-sounding release.'],
  },
  fr: {
    high: ['« {t} » est un geste fort, presque irréprochable : {a} signe ici son grand œuvre.', 'Une réussite totale — « {t} » déborde d\'idées et d\'émotion.'],
    good: ['« {t} » est solide et attachant : quelques titres marquent durablement.', '{a} confirme son talent sur un « {t} » soigné et bien construit.'],
    mid: ['« {t} » reste prudent : de bons moments, mais peu de risques.', 'Correct sans être marquant — {a} pouvait viser plus haut.'],
    low: ['« {t} » sonne creux et bâclé ; un rendez-vous manqué.', 'Production plate, écriture paresseuse : « {t} » déçoit.'],
  },
  de: {
    high: ['„{t}“ ist ein Meisterwerk: {a} klingt so frei und präzise wie nie zuvor.', 'Großartig — „{t}“ hat Ecken, Kanten und einen echten Puls.'],
    good: ['„{t}“ ist ein starkes, sauber produziertes Album mit einprägsamen Momenten.', '{a} liefert mit „{t}“ solide Qualität und klare Ideen.'],
    mid: ['„{t}“ bleibt zu oft auf Nummer sicher — nett, aber nicht unvergesslich.', 'Handwerklich okay, inhaltlich dünn: {a} kann mehr.'],
    low: ['„{t}“ wirkt unmotiviert und beliebig — eine Enttäuschung.', 'Dünne Songs, blasser Sound: „{t}“ zündet nicht.'],
  },
  es: {
    high: ['«{t}» es una obra maestra: {a} suena más libre y preciso que nunca.', 'Impecable de principio a fin — «{t}» marcará época.'],
    good: ['«{t}» es un trabajo sólido y bien construido, con varios momentos brillantes.', '{a} acierta con «{t}»: buenas melodías y producción cuidada.'],
    mid: ['«{t}» tiene destellos, pero se conforma con lo seguro.', 'Correcto y olvidable: {a} puede dar mucho más.'],
    low: ['«{t}» suena vacío y apresurado; una ocasión perdida.', 'Producción plana y canciones flojas: «{t}» no convence.'],
  },
  it: {
    high: ['«{t}» è un lavoro memorabile: {a} raggiunge qui la sua forma migliore.', 'Perfetto dalla prima all\'ultima traccia — «{t}» è già un classico.'],
    good: ['«{t}» è un disco solido e ben costruito, con più di un momento riuscito.', '{a} convince con «{t}»: buone idee e suono pulito.'],
    mid: ['«{t}» ha qualche lampo ma resta prudente.', 'Onesto ma dimenticabile: {a} può osare di più.'],
    low: ['«{t}» suona stanco e sfilacciato: occasione sprecata.', 'Scrittura debole e produzione piatta: «{t}» non decolla.'],
  },
  ja: {
    high: ['『{t}』は文句なしの傑作——{a}の才能が全開で爆発している。', '一曲たりとも無駄がない。『{t}』は今年を代表する一枚/一曲になるだろう。', '音の隅々まで神経が行き届いた見事な作品。{a}の新たな代表作だ。'],
    good: ['『{t}』は安定感のある仕上がり。印象的なフレーズがいくつも光る。', '{a}の持ち味がしっかり出た力作。『{t}』は丁寧な作りが伝わってくる。', '派手さはないが、聴けば聴くほど味が出る。『{t}』は誠実な作品だ。'],
    mid: ['『{t}』は悪くないが、無難にまとまりすぎた印象。', '聴きどころはあるが、心に残る瞬間は少ない。{a}ならもっとやれるはず。', '及第点の仕上がり。もう一押しのインパクトが欲しい。'],
    low: ['『{t}』は消化不良。{a}の実力からすれば物足りなさが残る。', 'アイデアはあるが形になっていない。『{t}』は残念な出来だ。', '聴いていて落ち着かない。もっと丁寧に作るべきだった。'],
  },
  ko: {
    high: ['‘{t}’는 단연 올해의 명반이다. {a}의 역량이 폭발했다.', '처음부터 끝까지 완성도가 놀랍다. ‘{t}’는 오래 회자될 작품.', '{a}의 새로운 대표작. ‘{t}’는 장르의 문법을 자기 것으로 만들었다.'],
    good: ['‘{t}’는 탄탄한 구성과 세련된 사운드가 돋보인다.', '{a}의 장점이 잘 살아난 앨범. ‘{t}’는 몇 번이고 다시 듣게 된다.', '과하지 않지만 완성도 높은 작업물. ‘{t}’는 믿고 듣는 이름값을 한다.'],
    mid: ['‘{t}’는 무난하지만 인상적인 순간이 부족하다.', '나쁘지 않지만 어딘가 아쉽다. {a}라면 더 과감해도 좋았을 텐데.', '평균 이상이지만 오래 기억되긴 어려운 작품.'],
    low: ['‘{t}’는 산만하고 완성도가 떨어진다. {a}의 이름값이 아깝다.', '어설픈 기획과 평범한 사운드. ‘{t}’는 기대 이하다.', '듣는 내내 아쉬움이 남는 결과물이다.'],
  },
  pt: {
    high: ['“{t}” é uma obra-prima: {a} soa mais livre e preciso do que nunca.', 'Impecável do início ao fim — “{t}” vai marcar época.'],
    good: ['“{t}” é um trabalho sólido e bem construído, com grandes momentos.', '{a} acerta em cheio com “{t}”: boas melodias e produção caprichada.'],
    mid: ['“{t}” tem bons momentos, mas peca por ser seguro demais.', 'Correto e esquecível: {a} pode entregar muito mais.'],
    low: ['“{t}” soa vazio e apressado; uma oportunidade perdida.', 'Produção sem graça e composições fracas: “{t}” decepciona.'],
  },
};

function quoteForLang(lang: ReviewLang, score: number, title: string, artist: string, rng: Rng): string {
  const pool = score >= 82 ? QUOTES[lang].high : score >= 68 ? QUOTES[lang].good : score >= 52 ? QUOTES[lang].mid : QUOTES[lang].low;
  return rng.pick(pool).split('{t}').join(title).split('{a}').join(artist);
}

/** 展示时按（标题/艺人/市场/媒体/分数）确定性重生成当地语言短评（不占存档体积） */
export function localQuoteText(title: string, artist: string, b: LocalBlurb): string {
  if (b.quote) return b.quote;
  const seed = `${title}|${artist}|${b.market}|${b.outlet}|${b.score}`;
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  const rng = makeRng((h >>> 0) % 2147483646 + 1);
  return quoteForLang(b.lang, b.score, title, artist, rng);
}

export interface LocalBlurb { market: ReviewMarket; flag: string; outlet: string; score: number; quote?: string; lang: ReviewLang }

/** 为一张已发行作品生成 7 大市场本地媒体短评（多语言 + 市场口味偏差 + 市场风向） */
export function genLocalReviews(s: GameState, release: Release, rng: Rng): LocalBlurb[] {
  const year = release.releaseYear;
  const artist = findArtistById(s, release.artistId);
  const artistName = artist?.name ?? 'Artist';
  const base = release.review?.mediaScore ?? 60;
  const out: LocalBlurb[] = [];
  for (const m of REVIEW_MARKETS) {
    const outlets = outletsFor(m.id, year);
    const o = rng.pick(outlets);
    const wind = marketWindScore(m.id, release.genre, year);
    const bias = (MARKET_BIAS[m.id]?.[release.genre] ?? 0) + (wind - 55) * 0.07;
    const score = clamp(Math.round(base + bias + rng.gauss() * 6.5), 15, 99);
    out.push({ market: m.id, flag: m.flag, outlet: o.name, score, lang: o.lang });
  }
  return out;
}

/* ------------------------------- 耍手段：买软文 / 刷分 ------------------------------- */

export function buySoftArticle(d: GameState, rng: Rng, releaseId: string): { ok: boolean; error?: string; message?: string } {
  const rel = d.releases.find((r) => r.id === releaseId);
  if (!rel || !rel.launched) return { ok: false, error: '只能为已发行的作品买软文' };
  if (rel.category === 'dvd') return { ok: false, error: '影像作品不走乐评软文' };
  if (!rel.review) return { ok: false, error: '该作品没有媒体评分' };
  const age = d.date.absWeek - rel.releaseAbsWeek;
  if (age > 16) return { ok: false, error: '发行超过 16 周，软文已经来不及影响口碑' };
  const ops = rel.reviewOps ?? (rel.reviewOps = { softUsed: 0, brushUsed: 0, exposed: false });
  const artist = findArtistById(d, rel.artistId);
  const scale = dollarScale(d.date.year);
  const cost = Math.round(9000 * scale * (1 + ops.softUsed * 0.7));
  if (d.label.cash < cost) return { ok: false, error: `现金不足：软文需要 $${cost.toLocaleString()}` };
  d.label.cash -= cost; d.label.totalCosts += cost;
  const gain = Math.min(5, Math.round(clamp(2 + rng.range(0, 2.5) + (rel.review.mediaScore < 60 ? 1 : 0), 1, 5)));
  const pExpose = clamp(0.08 + ops.softUsed * 0.11 + ((artist?.manufactured ?? 0) / 420) + ((artist?.mediaPenaltyWeeks ?? 0) > 0 ? 0.12 : 0), 0.05, 0.72);
  ops.softUsed += 1;
  if (rng.chance(pExpose)) {
    ops.exposed = true;
    const lose = gain + 5;
    rel.review = { ...rel.review, mediaScore: clamp(rel.review.mediaScore - lose, 15, 99), quote: `${rel.review.quote}（随后有媒体曝光其付费软文操作）` };
    const rec = d.reviews.find((r) => r.releaseId === rel.id);
    if (rec) Object.assign(rec, { mediaScore: rel.review.mediaScore, quote: rel.review.quote, mediaLabel: rel.review.mediaLabel });
    if (artist) { artist.publicRep = clamp((artist.publicRep ?? 55) - 2.5, 0, 100); artist.mediaPenaltyWeeks = Math.max(artist.mediaPenaltyWeeks ?? 0, 3); }
    news(d, `🕵️ 买软文被曝光：${artist?.name ?? ''}《${rel.title}》口碑翻车`, 'bad', `多家媒体收到同一篇通稿的付费痕迹被同行扒出，乐评圈群嘲“金主爸爸亲自下场”（花费 $${cost.toLocaleString()}）：媒体分反而净跌 ${lose} 分、公众口碑 -2.5、媒体冷遇 3 周。`, 'player', '🕵️');
    return { ok: true, message: `软文操作被曝光！媒体分不升反降 ${lose} 分，公众口碑 -2.5，媒体冷遇 3 周。` };
  }
  rel.review = { ...rel.review, mediaScore: clamp(rel.review.mediaScore + gain, 15, 99), mediaLabel: rel.review.mediaScore + gain >= 85 ? '口碑爆棚' : rel.review.mediaScore + gain >= 74 ? '普遍好评' : rel.review.mediaScore + gain >= 60 ? '评价尚可' : rel.review.mediaScore + gain >= 45 ? '褒贬不一' : '恶评如潮' };
  const rec = d.reviews.find((r) => r.releaseId === rel.id);
  if (rec) Object.assign(rec, { mediaScore: rel.review.mediaScore, mediaLabel: rel.review.mediaLabel });
  rel.heat = clamp(rel.heat + 2.5, 0, 100);
  if (artist) artist.buzz = clamp((artist.buzz ?? 25) + 1.2, 0, 100);
  news(d, `📰 ${artist?.name ?? ''}《${rel.title}》媒体通稿铺开`, 'info', `一笔 $${cost.toLocaleString()} 的“宣传合作”换来了几篇温和好评：媒体分 +${gain}（现 ${rel.review.mediaScore} 分），热度 +2.5。但圈内人并不瞎——再用第 ${ops.softUsed + 1} 次软文露馅概率会明显上升。`, 'player', '📰');
  return { ok: true, message: `软文投放成功：媒体分 +${gain}（现 ${rel.review.mediaScore} 分），热度 +2.5。已用 ${ops.softUsed} 次，下次露馅概率更高。` };
}

export function brushScore(d: GameState, rng: Rng, releaseId: string): { ok: boolean; error?: string; message?: string } {
  const rel = d.releases.find((r) => r.id === releaseId);
  if (!rel || !rel.launched) return { ok: false, error: '只能为已发行的作品刷分' };
  if (!rel.review) return { ok: false, error: '该作品没有用户评分' };
  const age = d.date.absWeek - rel.releaseAbsWeek;
  if (age > 20) return { ok: false, error: '发行超过 20 周，刷分已经没有意义' };
  const ops = rel.reviewOps ?? (rel.reviewOps = { softUsed: 0, brushUsed: 0, exposed: false });
  const artist = findArtistById(d, rel.artistId);
  const scale = dollarScale(d.date.year);
  const cost = Math.round(5000 * scale * (1 + ops.brushUsed * 0.5));
  if (d.label.cash < cost) return { ok: false, error: `现金不足：刷分需要 $${cost.toLocaleString()}` };
  d.label.cash -= cost; d.label.totalCosts += cost;
  const gain = Math.round((0.3 + rng.range(0, 0.3)) * 10) / 10;
  const pExpose = clamp(0.1 + ops.brushUsed * 0.12 + (age <= 2 ? 0.05 : 0), 0.06, 0.7);
  ops.brushUsed += 1;
  if (rng.chance(pExpose)) {
    ops.exposed = true;
    const lose = gain + 0.9;
    rel.review = { ...rel.review, userScore: clamp(Math.round((rel.review.userScore - lose) * 10) / 10, 1, 9.9) };
    const rec = d.reviews.find((r) => r.releaseId === rel.id);
    if (rec) Object.assign(rec, { userScore: rel.review.userScore, userLabel: rel.review.userLabel });
    if (artist) { artist.publicRep = clamp((artist.publicRep ?? 55) - 1.8, 0, 100); artist.fandomRep = clamp((artist.fandomRep ?? 55) - 1.2, 0, 100); }
    news(d, `🤖 刷分水军被抓：${artist?.name ?? ''}《${rel.title}》评分异常被平台清算`, 'bad', `平台清理异常账号，短时间大量雷同五星被判定为水军（花费 $${cost.toLocaleString()}）：用户评分净跌 ${lose.toFixed(1)} 分、公众口碑 -1.8、粉圈口碑 -1.2。`, 'player', '🤖');
    return { ok: true, message: `刷分被平台清算！用户评分净跌 ${lose.toFixed(1)} 分，双口碑受损。` };
  }
  rel.review = { ...rel.review, userScore: clamp(Math.round((rel.review.userScore + gain) * 10) / 10, 1, 9.9) };
  if (artist) { artist.fandomRep = clamp((artist.fandomRep ?? 55) + 0.3, 0, 100); artist.buzz = clamp((artist.buzz ?? 25) + 0.8, 0, 100); }
  rel.heat = clamp(rel.heat + 1.2, 0, 100);
  news(d, `⭐ ${artist?.name ?? ''}《${rel.title}》粉丝口碑“异常坚挺”`, 'info', `悄悄刷了一波评分（$${cost.toLocaleString()}）：用户评分 +${gain}（现 ${rel.review.userScore.toFixed(1)}/10），粉圈口碑 +0.3、热度 +1.2。第 ${ops.brushUsed + 1} 次被清算的概率更高。`, 'player', '⭐');
  return { ok: true, message: `刷分成功：用户评分 +${gain}（现 ${rel.review.userScore.toFixed(1)}/10），热度 +1.2。` };
}

/* ------------------------------- 年度乐评榜（年评榜） ------------------------------- */

export interface CriticsEntry { pos: number; title: string; artist: string; isPlayer: boolean; releaseId?: string; score: number; outlet: string; quote: string; }
export interface CriticsPoll { albums: CriticsEntry[]; singles: CriticsEntry[] }

function hash01(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

const CRITIC_QUOTES_ZH: Record<string, string[]> = {
  high: ['年度最具野心的作品之一，完成度令人惊叹。', '从编曲到概念都极其完整，是会被反复回听的年度佳作。', '在流行与艺术之间找到了几乎完美的平衡点。'],
  good: ['成熟而克制的表达，几处神来之笔足以让人记住。', '整体扎实、亮点清晰，是全年值得一听的作品。', '未必完美，却是创作者诚意与功力的体现。'],
  mid: ['有想法也有短板，整体停留在及格线上方。', '偶有火花，但缺乏贯穿始终的张力。', '稳妥的年度作业，很难留下长久印象。'],
  low: ['概念与执行严重脱节，全年最令人失望的作品之一。', '听得出赶工痕迹，缺少打磨与灵魂。', '无论从哪一项标准看都难以令人满意。'],
};

function critQuote(score: number, seed: string): string {
  const pool = score >= 82 ? CRITIC_QUOTES_ZH.high : score >= 68 ? CRITIC_QUOTES_ZH.good : score >= 52 ? CRITIC_QUOTES_ZH.mid : CRITIC_QUOTES_ZH.low;
  return pool[Math.floor(hash01(seed) * pool.length) % pool.length];
}

/** 年末归档：生成年度乐评榜（专辑榜 + 单曲榜） */
export function archiveCriticsYear(s: GameState, year: number): void {
  if (!s.criticsPolls) s.criticsPolls = {};
  const arch = s.charts.years[String(year)];
  const outlets = ['Rolling Stone', 'Pitchfork', 'NME', '音楽ナタリー', 'IZM', 'Les Inrockuptibles', 'The Guardian', 'Billboard'];
  const build = (kind: 'album' | 'single'): CriticsEntry[] => {
    const cands: { title: string; artist: string; isPlayer: boolean; releaseId?: string; score: number; outlet: string; quote: string; seed: string }[] = [];
    const rows = kind === 'album' ? (arch?.albums ?? []) : (arch?.singles ?? []);
    for (let ri = 0; ri < rows.length; ri++) {
      const r = rows[ri];
      const pos = ri + 1;
      if (r.isPlayer && r.releaseId) {
        const rel = s.releases.find((x) => x.id === r.releaseId);
        if (!rel || rel.category === 'dvd') continue;
        const score = rel.review?.mediaScore ?? 60;
        const outlet = rngHashPick(outlets, `${year}:${r.title}:out`);
        cands.push({ title: r.title, artist: r.artist, isPlayer: true, releaseId: rel.id, score, outlet, quote: critQuote(score, `${year}:${rel.id}`), seed: `${r.title}:${r.artist}` });
      } else {
        // 对手/本地乐坛作品：按标题哈希生成符合年榜位置的媒体分
        const base = clamp(48 + hash01(`${r.title}:${r.artist}:${year}`) * 44 + (pos <= 3 ? 4 : pos <= 10 ? 1 : -2), 22, 97);
        const score = Math.round(base);
        const outlet = rngHashPick(outlets, `${year}:${r.title}:out`);
        cands.push({ title: r.title, artist: r.artist, isPlayer: false, score, outlet, quote: critQuote(score, `${year}:${r.title}`), seed: `${r.title}:${r.artist}` });
      }
    }
    // 补充未进商业年榜但口碑很好的玩家作品
    for (const rel of s.releases) {
      if (rel.releaseYear !== year || !rel.launched || !rel.review || rel.category === 'dvd') continue;
      if (kind === 'album' && rel.kind !== 'album') continue;
      if (kind === 'single' && rel.kind !== 'single') continue;
      if (cands.some((c) => c.releaseId === rel.id)) continue;
      const score = rel.review.mediaScore;
      if (score < 58) continue;
      cands.push({ title: rel.title, artist: findArtistById(s, rel.artistId)?.name ?? 'Unknown', isPlayer: true, releaseId: rel.id, score, outlet: rngHashPick(outlets, `${year}:${rel.title}:out`), quote: critQuote(score, `${year}:${rel.id}`), seed: `${rel.title}:${rel.artistId}` });
    }
    return cands.sort((a, b) => (b.score + (b.isPlayer ? 0.5 : 0)) - (a.score + (a.isPlayer ? 0.5 : 0))).slice(0, 20).map((c, i) => ({
      pos: i + 1, title: c.title, artist: c.artist, isPlayer: c.isPlayer, releaseId: c.releaseId, score: c.score, outlet: c.outlet, quote: c.quote,
    }));
  };
  const albums = build('album'); const singles = build('single');
  // 同年已有 releaseId 的也可能被多个 kind 重复，忽略
  s.criticsPolls[String(year)] = { albums, singles };
  const topA = albums[0]; const topS = singles[0];
  if (topA || topS) {
    news(s, `📝 ${year} 年度乐评榜出炉`, 'chart', `年度最佳专辑：${topA ? `${topA.artist}《${topA.title}》（${topA.score} 分 · ${topA.outlet}）` : '—'}；年度最佳单曲：${topS ? `${topS.artist}《${topS.title}》（${topS.score} 分 · ${topS.outlet}）` : '—'}。乐评榜只看媒体口碑，不随销量走——完整榜单见「榜单中心 → 年榜」。`, 'chart', '📝');
  }
}

function rngHashPick(arr: string[], seed: string): string {
  return arr[Math.floor(hash01(seed) * arr.length) % arr.length];
}
