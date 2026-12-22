/* 本地乐坛持续推演：7 个市场的本地化名字/歌名/厂牌池 + 持久化本地艺人池/本地厂牌/每周发片/走势/流派浪潮/本地新闻。
 * 本地乐坛的流派选择受「市场风向」驱动，产出（本地单曲/专辑/影像）进入 7 市场地区榜单。
 */
import type { GameState, GenreId } from './types';
import { availableGenres, genreAvailable } from './genres';
import type { Rng } from './rng';
import { clamp, evalCurve } from './rng';
import { refsFor } from './eras';
import { regionScale } from './global';
import { marketWindScore } from './marketwind';
import { news } from './releases';

export type SceneMarketId = 'us' | 'uk' | 'europe' | 'japan' | 'korea' | 'latam' | 'anz';

/** r64：只有这 4 个市场维护本地乐坛推演与周榜（韩国/拉美/澳新仅作为出口销量/巡演/营销市场） */
export const CHART_SCENE_MARKETS: SceneMarketId[] = ['us', 'uk', 'europe', 'japan'];
export const SCENE_MARKETS: SceneMarketId[] = CHART_SCENE_MARKETS;

export const SCENE_GENRES: GenreId[] = ['pop', 'rock', 'soul', 'country', 'folk', 'jazz', 'disco', 'funk', 'punk', 'metal', 'hiphop', 'rnb', 'edm', 'synthpop', 'grunge', 'reggae', 'latin', 'blues', 'gospel', 'classical', 'swing', 'rockabilly', 'altrock', 'indie', 'emo', 'bluegrass', 'americana', 'smoothjazz', 'house', 'kpop', 'jpop', 'reggaeton', 'citypop', 'trap'];

export const SCENE_LABELS: Record<SceneMarketId, string[]> = {
  us: ['Neon Harbor', 'Mason Vale', 'Ruby Sinclair', 'The Copper Lines', 'Jett Monroe', 'Ava Delaney', 'Silas Reed', 'Lola Bright', 'Hollis Grant', 'Marlowe', 'Duke Ellison', 'Sienna Blake', 'The Cobalt Kids', 'Otis Wren', 'Nicolette', 'Kade Rivers'],
  uk: ['The Camden Rovers', 'Elena Whitmore', 'Soho Static', 'Callum Ashby', 'Brixton Belles', 'Northbound', 'Poppy Hargreaves', 'The Tyne', 'Dylan Mercer', 'Velvet Union', 'Isla Finch', 'The Mersey Sons', 'Alfie Quinn', 'Cora Blackwood', 'Harrow & Heath', 'Juno Fairweather'],
  europe: ['Stella Maris', 'Kompass', 'Élodie Laurent', 'Die Nachtfalter', 'Luca Ferri', 'Nórdico', 'Marta Sol', 'Vektor', 'Petit Tonnerre', 'Aurora Borealis', 'Mila Horvat', 'Der Blaue Reiter', 'Sofia Marchetti', 'Les Étoiles', 'Jonas Lindqvist', 'Casa del Sol'],
  japan: ['星野真绫', '蒼井莉央', 'Luna Nova', '雨宮徹', '桜庭光', 'THE BLUE COMETS', '白石澪', 'Velvet Circuit', '佐倉凛', 'KIRAMEKI', '北川航', 'Moonlit Parade', '朝比奈咲', 'Paper Cranes', '神谷透', 'Neon Kabuki', '花村玲奈', '夜明けの列車', '水瀬ことね', '虹色シアター', '藤堂蓮', 'Starlight Youth'],
  korea: ['STARLIT', '김도윤', 'NOVA WAVE', '이서연', 'Crimson Hour', '박지훈', 'ECLIPSE', '한소희', 'AURORA 9', '최민준', 'Velvet Code', '윤하린', 'BLACK PEARL', '정우진', 'LUNARIS', '강예린', 'MOONDUST', '서지우', 'DAYBREAK', '임하늘', 'CANDY FLASH', '오세훈', 'PARALLAX', '신유진'],
  latam: ['Sol Bravo', 'Valentina Cruz', 'Los Relámpagos', 'Mateo Rivas', 'Cielo Azul', 'Carla Mendoza', 'Ritmo Caliente', 'Diego Salazar', 'Lua Dourada', 'Banda Aurora', 'Camila Reyes', 'Trópico Sur', 'Elías Montoya', 'Las Sirenas', 'Rafael Duarte', 'Isabela Nunes', 'Sonido Verde', 'Tomás Ibarra'],
  anz: ['The Southern Cross', 'Mia Harper', 'Kauri Ridge', 'Jack Callaghan', 'Silver Fern', 'Tilly Munro', 'The Outback Sons', 'Ruby Tasman', 'Lachlan Reid', 'Harbour Lights', 'Wattle & Wine', 'Ella Ngata', 'The Reef Runners', 'Hugo Brennan', 'Kiri Starlight', 'Bondi Electric'],
};

export const SCENE_TITLE_POOLS: Record<SceneMarketId, string[]> = {
  us: ['Midnight Drive', 'Paper Crown', 'Afterglow', 'Runaway Radio', 'Golden State', 'Bad Habit', 'Neon River', 'Static Love', 'Wildfire', 'One More Night', 'Dust & Chrome', 'Sunday Sinner', 'Highway Prayer', 'Velvet Rope', 'Gasoline Heart', 'American Dreamer', 'Slow Burn', 'Coastline'],
  uk: ['Rain on the Tube', 'Northern Skies', 'Tea & Nicotine', 'Brick Lane Blues', 'Silent Alarm', 'Sovereign Hearts', 'Grey Harbour', 'Saturday Lads', 'Concrete Garden', 'Electric Union', 'Last Train Home', 'Pinstripe Moon', 'Thames at Dawn', 'Rooftop Romance', 'Stone Roses Fall', 'Empty Pubs'],
  europe: ['Nuit Blanche', 'Sterne über Berlin', 'Corazón de Madrid', 'Notte a Milano', 'Kylmä kesä', 'Lumière', 'Rue des rêves', 'Nordlicht', 'Vita veloce', 'Sol de invierno', 'Chanson d\'hiver', 'Strade di Roma', 'Tanz im Regen', 'Het Licht', 'Mar de Lisboa', 'Kesäyö'],
  japan: ['桜色の約束', 'Tokyo Midnight', '雨上がりのメロディ', 'ハートビート', '夏の残像', 'Moonlight Serenade', 'さよならの向こう', '光の速さで', 'ネオン・ラプソディ', '星屑の詩', 'ガラスの街', '木枯らしブルース', '僕らの季節', '恋のリフレイン', '銀河鉄道の夜', 'ハレルヤ', '夢のカケラ', '硝子の少年', '風の向こうへ', 'コスモス', 'Last Song', 'ひまわり', '真夜中のドア', '花火'],
  korea: ['Starlight Drive', '너의 계절', 'Cherry Blossom', 'Midnight Seoul', 'Dynamite Heart', '기억의 밤', 'Neon Love', 'Beautiful Lie', '별빛 소나타', 'Butterfly Effect', '첫눈처럼', 'Firework', 'Paradise City', '비밀의 정원', '우리의 여름', 'Rebel Heart', '밤하늘', 'Overdrive', '봄날', 'Fantasy', '기적', 'Diamond', '끝나지 않은 이야기', 'Shining'],
  latam: ['Corazón Latino', 'Noche de Verano', 'Baila Conmigo', 'Luna Llena', 'Fuego y Arena', 'Amor Prohibido', 'Ritmo del Mar', 'Sol y Sombra', 'Mi Tierra', 'Vuelve a Mí', 'Saudade', 'Cielo Rojo', 'Te Extraño', 'La Última Noche', 'Morena', 'Bajo la Lluvia', 'Corazón Roto', 'Fiesta'],
  anz: ['Southern Sky', 'Saltwater Summer', 'Back in Brisbane', 'Red Dust Road', 'Harbour Lights', 'Kiwi Summer', 'Great Ocean Drive', 'Pub Rock Anthem', 'Golden Wattle', 'Down Under Lights', 'Cricket Season', 'Melbourne Rain', 'Pacific Highway', 'She\'ll Be Right', 'Bound for Glory', 'Fremantle Breeze'],
};

export const SCENE_LABEL_POOLS: Record<SceneMarketId, string[]> = {
  us: ['Empire Sound', 'Sunset Records', 'Liberty Groove', 'Atlas Music', 'Bluebird Records', 'Copperline Music', 'Northstar Entertainment'],
  uk: ['Thames Coast Music', 'Albion Sound Group', 'Midnight Brit Records', 'Camden Wax', 'Northern Line Records'],
  europe: ['Europa Klang', 'Continentale Musique', 'Nordic Wave Music', 'Lumen Records', 'Casa Sonora', '慕声唱片'],
  japan: ['樱音 Creation', 'Tokyo Beat Works', '关西 Sound Partners', 'Aozora Records', '星云 Music', 'Harajuku Tracks'],
  korea: ['汉江 Entertainment', 'Seoul Sound Lab', 'K-Star Media', 'Hangang Music', 'Aurora Entertainment', '江南 Music'],
  latam: ['Sol Latino Música', 'Disco Caliente', 'Andes Music', 'Ritmo Records', 'Estrella Latina'],
  anz: ['Southern Cross Music', 'Kiwi Sound Collective', 'Pacific Records', 'Outback Tracks', 'Tasman Entertainment'],
};

export const SCENE_LANGUAGE: Record<SceneMarketId, string> = {
  us: 'English', uk: 'English (UK)', europe: 'Multi-language (DE/FR/ES/IT/Nordic)', japan: '日本語', korea: '한국어', latam: 'Español / Português', anz: 'English (AU/NZ)',
};

/* ------------------------------- 本地乐坛持久状态 ------------------------------- */

export type LocalReleaseKind = 'single' | 'album' | 'dvd';

export interface LocalRelease {
  id: string;
  title: string;
  kind: LocalReleaseKind;
  genre: GenreId;
  absWeek: number;
  year: number;
  week: number;
  power: number;     // 首周相对强度（由艺人 tier/热度决定）
  quality: number;   // 0-100
  hook: number;      // 0-100
}

export interface LocalArtist {
  id: string;
  market: SceneMarketId;
  name: string;
  genre: GenreId;
  label: string;
  tier: 0 | 1 | 2 | 3; // 0 新人 / 1 新星 / 2 当红 / 3 顶流
  debutYear: number;
  heat: number;       // 0-100 当前热度
  peakHeat: number;
  active: boolean;
  releases: LocalRelease[];
}

export interface LocalSceneState {
  artists: LocalArtist[];
  lastAbsWeek: number;
  launches: number;
  retirements: number;
}

const NAME_SUFFIX: Record<SceneMarketId, string[]> = {
  us: [' & The Drifters', ' Jr.', ' & The Saints'], uk: [' & The Chaps', ' (UK)', ' & The Rovers'],
  europe: [' & Friends', ' (FR)', ' Band'], japan: [' with Friends', '（新）'], korea: [' & Friends', ' (KR)'],
  latam: [' y los Amigos', ' (BR)'], anz: [' & The Mates', ' (NZ)'],
};

function hash01(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

// r55：pickGenre 的权重表按（年份表 → 市场）缓存；rng.weighted 仍每次正常消费
const LOCAL_MARKET_INDEX: Record<string, number> = { us: 0, uk: 1, europe: 2, japan: 3, korea: 4, latam: 5, anz: 6 };
const PICK_GENRE_TABLES = new Map<number, ({ value: GenreId; weight: number }[] | undefined)[]>();
function pickGenre(rng: Rng, market: SceneMarketId, year: number): GenreId {
  let byMarket = PICK_GENRE_TABLES.get(year);
  if (!byMarket) {
    if (PICK_GENRE_TABLES.size > 400) PICK_GENRE_TABLES.clear();
    byMarket = new Array(7);
    PICK_GENRE_TABLES.set(year, byMarket);
  }
  const mIdx = LOCAL_MARKET_INDEX[market] ?? 0;
  let items = byMarket[mIdx];
  if (!items) {
    items = [];
    for (const g of SCENE_GENRES) {
      if (!genreAvailable(g, year)) continue;
      items.push({ value: g, weight: Math.pow(Math.max(4, marketWindScore(market, g, year)), 1.9) });
    }
    byMarket[mIdx] = items;
  }
  return rng.weighted(items);
}

function uniqueName(market: SceneMarketId, base: string, used: Set<string>): string {
  if (!used.has(base)) { used.add(base); return base; }
  const suffixes = NAME_SUFFIX[market];
  for (const suf of suffixes) {
    const cand = base + suf;
    if (!used.has(cand)) { used.add(cand); return cand; }
  }
  let n = 2;
  while (used.has(`${base} ${n}`) && n < 99) n++;
  const cand = `${base} ${n}`;
  used.add(cand);
  return cand;
}

function makeLocalArtist(rng: Rng, market: SceneMarketId, year: number, used: Set<string>, tier?: 0 | 1 | 2 | 3, debutYear?: number): LocalArtist {
  const base = rng.pick(SCENE_LABELS[market]);
  const name = uniqueName(market, base, used);
  const t: 0 | 1 | 2 | 3 = tier ?? rng.weighted([{ value: 0 as const, weight: 42 }, { value: 1 as const, weight: 30 }, { value: 2 as const, weight: 20 }, { value: 3 as const, weight: 8 }]);
  const heatBase = t === 3 ? 72 : t === 2 ? 52 : t === 1 ? 32 : 14;
  const heat = clamp(heatBase + rng.range(-8, 12), 5, 96);
  return {
    id: `loc_${market}_${year}_${Math.floor(rng.next() * 1e9).toString(36)}${Math.floor(rng.next() * 1e9).toString(36)}`,
    market, name, genre: pickGenre(rng, market, year), label: rng.pick(SCENE_LABEL_POOLS[market]),
    tier: t, debutYear: debutYear ?? year - rng.int(0, t === 3 ? 18 : t === 2 ? 9 : 4), heat, peakHeat: heat, active: true, releases: [],
  };
}

const ARTISTS_PER_MARKET = 22;

/** 确保本地乐坛存在（旧存档/新游戏首次调用时初始化 7 个市场本地艺人与厂牌） */
export function ensureLocalScene(s: GameState, rng: Rng): LocalSceneState {
  if (s.localScene && s.localScene.artists.length > 0) return s.localScene;
  const year = s.date.year;
  const artists: LocalArtist[] = [];
  for (const market of SCENE_MARKETS) {
    const used = new Set<string>();
    for (let i = 0; i < ARTISTS_PER_MARKET; i++) artists.push(makeLocalArtist(rng, market, year, used));
  }
  const st: LocalSceneState = { artists, lastAbsWeek: s.date.absWeek, launches: 0, retirements: 0 };
  s.localScene = st;
  return st;
}

// r55：按 scene.artists 数组引用 + 长度缓存各市场的子数组（数组 push 或替换即失效；成员对象属性如 active 实时读取）
const localArtistsCache = new WeakMap<LocalArtist[], { len: number; byMarket: Map<string, LocalArtist[]> }>();
export function localArtistsOf(s: GameState, market: SceneMarketId): LocalArtist[] {
  const arr = s.localScene?.artists;
  if (!arr) return [];
  let c = localArtistsCache.get(arr);
  if (!c || c.len !== arr.length) {
    const byMarket = new Map<string, LocalArtist[]>();
    for (let i = 0; i < arr.length; i++) {
      const a = arr[i];
      let list = byMarket.get(a.market);
      if (list) list.push(a); else byMarket.set(a.market, [a]);
    }
    c = { len: arr.length, byMarket };
    localArtistsCache.set(arr, c);
  }
  return c.byMarket.get(market) ?? [];
}

export function localSceneItem(s: GameState, market: SceneMarketId, rng: Rng, genre?: GenreId): { artist: string; title: string; label: string; genre: GenreId } {
  const g = genre ?? pickGenre(rng, market, s.date.year);
  return { artist: rng.pick(SCENE_LABELS[market]), title: rng.pick(SCENE_TITLE_POOLS[market]), label: rng.pick(SCENE_LABEL_POOLS[market]), genre: g };
}

/* ------------------------------- 每周推演 ------------------------------- */

/** 本地乐坛每周推演：艺人状态起伏、新作发行（跟随市场风向）、新人出道/老将淡出、偶尔发本地新闻 */
export function simulateLocalScene(s: GameState, rng: Rng): void {
  const scene = ensureLocalScene(s, rng);
  const absWeek = s.date.absWeek;
  const year = s.date.year;
  if (scene.lastAbsWeek === absWeek) return;
  scene.lastAbsWeek = absWeek;

  // r55：开场按市场分组一次（原实现每个市场全量 filter 6 次）；不改变任何 RNG 调用顺序
  const grouped = new Map<SceneMarketId, LocalArtist[]>();
  for (const a of scene.artists) {
    const arr = grouped.get(a.market);
    if (arr) arr.push(a); else grouped.set(a.market, [a]);
  }
  for (const market of SCENE_MARKETS) {
    const allOfMarket = grouped.get(market) ?? [];
    const list = allOfMarket.filter((a) => a.active);
    const usedNames = new Set(allOfMarket.map((a) => a.name));

    // 1) 热度演化 + 发片
    for (const a of list) {
      const last = a.releases[a.releases.length - 1];
      const age = last ? absWeek - last.absWeek : 999;
      const wind = marketWindScore(market, a.genre, year);
      let dh = -0.28;
      if (age <= 2) dh += 2.6;
      else if (age <= 8) dh += 0.75;
      else if (age <= 20) dh -= 0.12;
      else dh -= 0.32;
      dh += (wind - 55) / 180; // 风向当红流派艺人涨热更快
      a.heat = clamp(a.heat + dh + rng.range(-0.4, 0.4), 3, 99);
      a.peakHeat = Math.max(a.peakHeat, a.heat);
      // 升档/降档（tier 会缓慢变化）
      if (a.tier < 3 && a.heat > (a.tier === 2 ? 78 : a.tier === 1 ? 58 : 38) && rng.chance(0.07)) a.tier = (a.tier + 1) as 0 | 1 | 2 | 3;
      if (a.tier > 0 && a.heat < (a.tier === 3 ? 42 : a.tier === 2 ? 30 : 18) && rng.chance(0.06)) a.tier = (a.tier - 1) as 0 | 1 | 2 | 3;

      // 发片概率：tier 越高越活跃；刚发过片冷却一段时间
      const gapSingle = a.tier === 3 ? 7 : a.tier === 2 ? 9 : 14;
      const gapAlbum = a.tier === 3 ? 26 : 38;
      const lastSingleAge = last && last.kind === 'single' ? age : 999;
      const lastAlbumAge = (() => { for (let i = a.releases.length - 1; i >= 0; i--) if (a.releases[i].kind === 'album') return absWeek - a.releases[i].absWeek; return 999; })();
      const pS = (a.tier === 3 ? 0.085 : a.tier === 2 ? 0.06 : a.tier === 1 ? 0.038 : 0.022) * (0.7 + a.heat / 140);
      if (lastSingleAge >= gapSingle && rng.chance(pS)) {
        const g = rng.chance(0.62) ? a.genre : pickGenre(rng, market, year);
        const quality = clamp(rng.gauss() * 12 + 52 + a.tier * 4 + (wind - 50) * 0.06, 20, 94);
        const hook = clamp(rng.gauss() * 13 + 50 + a.tier * 3 + a.heat * 0.1, 18, 96);
        const lr: LocalRelease = {
          id: `lr_${absWeek}_${Math.floor(rng.next() * 1e9).toString(36)}`, title: rng.pick(SCENE_TITLE_POOLS[market]), kind: 'single', genre: g,
          absWeek, year, week: s.date.week, power: (0.6 + a.tier * 0.22) * (0.72 + a.heat / 160) * rng.range(0.85, 1.18), quality, hook,
        };
        a.releases.push(lr); scene.launches += 1;
        if (a.releases.length > 12) a.releases.splice(0, a.releases.length - 12);
        if (a.tier >= 2 && rng.chance(0.22)) {
          news(s, `🌐 ${localLabel(market, 'newSingle', a.name, lr.title)}`, 'chart', `${a.label} 旗下 ${a.name} 推出新单曲《${lr.title}》，当地热度上升。`, 'world', marketFlag(market));
        }
      }
      const pA = (a.tier === 3 ? 0.035 : a.tier === 2 ? 0.024 : a.tier === 1 ? 0.014 : 0.008) * (0.7 + a.heat / 150);
      if (lastAlbumAge >= gapAlbum && rng.chance(pA)) {
        const g = rng.chance(0.7) ? a.genre : pickGenre(rng, market, year);
        const quality = clamp(rng.gauss() * 11 + 54 + a.tier * 4 + (wind - 50) * 0.06, 22, 95);
        const lr: LocalRelease = {
          id: `la_${absWeek}_${Math.floor(rng.next() * 1e9).toString(36)}`, title: rng.pick(SCENE_TITLE_POOLS[market]), kind: 'album', genre: g,
          absWeek, year, week: s.date.week, power: (0.62 + a.tier * 0.22) * (0.72 + a.heat / 170) * rng.range(0.85, 1.16), quality, hook: clamp(quality + rng.range(-8, 8), 15, 97),
        };
        a.releases.push(lr); scene.launches += 1;
        if (a.releases.length > 12) a.releases.splice(0, a.releases.length - 12);
        if (rng.chance(a.tier >= 2 ? 0.5 : 0.25)) {
          news(s, `💿 ${localLabel(market, 'newAlbum', a.name, lr.title)}`, 'chart', `${a.label} 发行 ${a.name} 的专辑《${lr.title}》。`, 'world', marketFlag(market));
        }
        // 热门专辑带动影像 DVD 发行
        if (year >= 1985 && a.tier >= 1 && rng.chance(0.3)) {
          const dvd: LocalRelease = {
            id: `ld_${absWeek}_${Math.floor(rng.next() * 1e9).toString(36)}`, title: `${rng.pick(SCENE_TITLE_POOLS[market])} LIVE`, kind: 'dvd', genre: g,
            absWeek, year, week: s.date.week, power: lr.power * rng.range(0.42, 0.72), quality: clamp(lr.quality + rng.range(-6, 6), 20, 95), hook: lr.hook,
          };
          a.releases.push(dvd);
        }
      }
    }

    // 2) 淡出与新人：本地乐坛持续换代（list 在步骤 1 中不会改变 active 状态，无需重新过滤）
    for (const a of list) {
      const last = a.releases[a.releases.length - 1];
      const stale = !last || absWeek - last.absWeek > 80;
      if (stale && a.heat < 13 && rng.chance(0.035)) {
        a.active = false; scene.retirements += 1;
        if (rng.chance(0.25)) news(s, `🍂 ${localLabel(market, 'retire', a.name, '')}`, 'info', `${a.name} 与 ${a.label} 合约到期后淡出乐坛。`, 'world', marketFlag(market));
      }
    }
    let activeCount = 0;
    for (const a of list) if (a.active) activeCount++;
    if (activeCount < ARTISTS_PER_MARKET) {
      const newcomer = makeLocalArtist(rng, market, year, usedNames, 0, year);
      newcomer.heat = rng.range(10, 24);
      scene.artists.push(newcomer);
      allOfMarket.push(newcomer);
      if (rng.chance(0.45)) news(s, `🌱 ${localLabel(market, 'debut', newcomer.name, '')}`, 'info', `新人 ${newcomer.name} 签约 ${newcomer.label}，被视为当地乐坛值得关注的新面孔。`, 'world', marketFlag(market));
    }
    // 控制艺人池上限
    const all = allOfMarket;
    if (all.length > ARTISTS_PER_MARKET * 2) {
      const drop = all.filter((a) => !a.active).sort((x, y) => x.heat - y.heat);
      const dropSet = new Set(drop.slice(0, all.length - ARTISTS_PER_MARKET * 2).map((a) => a.id));
      scene.artists = scene.artists.filter((a) => !dropSet.has(a.id));
    }
  }
}

export function marketFlag(market: SceneMarketId): string {
  return market === 'us' ? '🇺🇸' : market === 'uk' ? '🇬🇧' : market === 'europe' ? '🇪🇺' : market === 'japan' ? '🇯🇵' : market === 'korea' ? '🇰🇷' : market === 'latam' ? '🌎' : '🌏';
}

/** 本地语言新闻标题模板（名字与标题用当地语言） */
function localLabel(market: SceneMarketId, kind: 'newSingle' | 'newAlbum' | 'debut' | 'retire', artist: string, title: string): string {
  switch (market) {
    case 'japan':
      return kind === 'newSingle' ? `日本乐坛：${artist} 新曲《${title}》话题上升` : kind === 'newAlbum' ? `日本乐坛：${artist} 新专辑《${title}》发行` : kind === 'debut' ? `日本乐坛：新人 ${artist} 出道` : `日本乐坛：${artist} 淡出舞台`;
    case 'korea':
      return kind === 'newSingle' ? `한국 가요계: ${artist} 신곡 「${title}」 발표` : kind === 'newAlbum' ? `한국 가요계: ${artist} 새 앨범 「${title}」` : kind === 'debut' ? `한국 가요계: 신인 ${artist} 데뷔` : `한국 가요계: ${artist} 활동 중단`;
    case 'latam':
      return kind === 'newSingle' ? `Música latina: ${artist} estrena «${title}»` : kind === 'newAlbum' ? `Música latina: ${artist} lanza «${title}»` : kind === 'debut' ? `Música latina: debuta ${artist}` : `Música latina: ${artist} se despide`;
    case 'europe':
      return kind === 'newSingle' ? `Europe musicale : ${artist} — « ${title} »` : kind === 'newAlbum' ? `Europe musicale : ${artist} — album « ${title} »` : kind === 'debut' ? `Europe musicale : ${artist} fait ses débuts` : `Europe musicale : ${artist} tire sa révérence`;
    case 'uk':
      return kind === 'newSingle' ? `UK charts buzz: ${artist} — “${title}”` : kind === 'newAlbum' ? `UK charts buzz: ${artist} announces “${title}”` : kind === 'debut' ? `UK charts buzz: ${artist} makes a name for itself` : `UK charts buzz: ${artist} bows out`;
    case 'anz':
      return kind === 'newSingle' ? `AUS/NZ music: ${artist} drops “${title}”` : kind === 'newAlbum' ? `AUS/NZ music: ${artist} releases “${title}”` : kind === 'debut' ? `AUS/NZ music: ${artist} arrives` : `AUS/NZ music: ${artist} calls it a day`;
    default:
      return kind === 'newSingle' ? `US scene: ${artist} drops “${title}”` : kind === 'newAlbum' ? `US scene: ${artist} announces “${title}”` : kind === 'debut' ? `US scene: newcomer ${artist}` : `US scene: ${artist} steps back`;
  }
}

/* ------------------------------- 本地榜单计分（供地区榜单调用） ------------------------------- */

/* 各市场「当地榜首周销量」参考曲线（张/周）：
 * 本地乐坛的头部艺人产出与玩家作品在同一现实量级上竞争——1975 年英国/欧洲/日本的冠军专辑不是几千张，
 * 90 年代日本 Oricon 冠军专辑是几十万张，2020 年代 K-pop 专辑首周可以上百万张，流媒体时代英美冠军则是几万到十几万。 */
const TOP_ALBUM_CURVES: Record<SceneMarketId, [number, number][]> = {
  us: [[1950, 60000], [1960, 150000], [1975, 240000], [1985, 220000], [1995, 280000], [2005, 200000], [2015, 140000], [2026, 105000], [2050, 95000]],
  uk: [[1950, 8000], [1960, 25000], [1975, 65000], [1985, 70000], [1995, 95000], [2005, 110000], [2015, 45000], [2024, 22000], [2050, 20000]],
  europe: [[1950, 15000], [1960, 45000], [1975, 110000], [1985, 140000], [1995, 200000], [2005, 190000], [2015, 85000], [2024, 42000], [2050, 38000]],
  japan: [[1950, 5000], [1960, 15000], [1975, 35000], [1985, 70000], [1995, 450000], [2005, 180000], [2015, 75000], [2024, 55000], [2050, 52000]],
  korea: [[1950, 800], [1975, 2000], [1985, 10000], [1995, 60000], [2005, 80000], [2015, 150000], [2024, 650000], [2050, 700000]],
  latam: [[1950, 3000], [1970, 15000], [1990, 22000], [2005, 20000], [2015, 14000], [2024, 9000], [2050, 8500]],
  anz: [[1950, 2500], [1970, 12000], [1990, 18000], [2005, 18000], [2015, 11000], [2024, 5000], [2050, 4800]],
};
const TOP_SINGLE_CURVES: Record<SceneMarketId, [number, number][]> = {
  us: [[1950, 200000], [1960, 260000], [1975, 300000], [1995, 240000], [2005, 150000], [2015, 130000], [2024, 30000], [2050, 28000]],
  uk: [[1950, 15000], [1960, 90000], [1965, 160000], [1975, 140000], [1985, 110000], [1995, 120000], [2005, 65000], [2015, 48000], [2024, 24000], [2050, 22000]],
  europe: [[1950, 30000], [1960, 120000], [1975, 180000], [1985, 170000], [1995, 190000], [2005, 125000], [2015, 85000], [2024, 42000], [2050, 38000]],
  japan: [[1950, 8000], [1960, 20000], [1968, 50000], [1975, 80000], [1985, 80000], [1995, 220000], [2005, 110000], [2015, 180000], [2024, 190000], [2050, 185000]],
  korea: [[1950, 1500], [1975, 4000], [1985, 12000], [1995, 50000], [2005, 70000], [2015, 110000], [2024, 340000], [2050, 350000]],
  latam: [[1950, 5000], [1970, 20000], [1990, 30000], [2005, 24000], [2015, 17000], [2024, 6500], [2050, 6000]],
  anz: [[1950, 5000], [1970, 18000], [1990, 22000], [2005, 18000], [2015, 9000], [2024, 3800], [2050, 3600]],
};
/** 影像制品相对专辑量级（VHS/DVD 黄金期最高，流媒体后萎缩） */
const TOP_DVD_FACTOR: [number, number][] = [[1950, 0.01], [1984, 0.02], [1986, 0.07], [1998, 0.12], [2008, 0.14], [2012, 0.06], [2020, 0.025], [2050, 0.02]];

// r55：年代/市场/品类基数表（21 项/年），避免每次调用 2–3 次 evalCurve
const LOCAL_BASE_TABLES = new Map<number, Float64Array>();
function localBaseTable(year: number): Float64Array {
  let t = LOCAL_BASE_TABLES.get(year);
  if (t) return t;
  if (LOCAL_BASE_TABLES.size > 400) LOCAL_BASE_TABLES.clear();
  t = new Float64Array(7 * 3);
  const dvdFactor = evalCurve(TOP_DVD_FACTOR, year);
  for (let m = 0; m < SCENE_MARKETS.length; m++) {
    const market = SCENE_MARKETS[m];
    const albumTop = evalCurve(TOP_ALBUM_CURVES[market], year);
    const singleTop = evalCurve(TOP_SINGLE_CURVES[market], year);
    const o = m * 3;
    t[o] = Math.max(40, singleTop / 0.58);
    t[o + 1] = Math.max(40, albumTop / 0.42);
    t[o + 2] = Math.max(30, (albumTop * dvdFactor) / 0.45);
  }
  LOCAL_BASE_TABLES.set(year, t);
  return t;
}
/** 本地乐坛单周单位基数（按市场/年代/品类）：按当地「榜首周销量」参考曲线 / 头部强度系数换算 */
export function localUnitsBase(market: SceneMarketId, kind: LocalReleaseKind, year: number): number {
  const mIdx = LOCAL_MARKET_INDEX[market] ?? 0;
  const kIdx = kind === 'single' ? 0 : kind === 'album' ? 1 : 2;
  return localBaseTable(year)[mIdx * 3 + kIdx];
}

void refsFor; void regionScale;

// r55：同一本地作品在同一年内 wind/qual/base 不变，同一 absWeek 内 noise 不变（周榜会按单曲/专辑/综合/影像多次求值）
interface LocalUnitsCache { market: SceneMarketId; year: number; wind: number; qual: number; base: number; absWeek: number; noise: number }
const localUnitsCache = new WeakMap<LocalRelease, LocalUnitsCache>();
/** 某条本地作品在本周的单位数（首周爆发 + 衰减 + 流派风向 × 品质 × 周噪声） */
export function localReleaseUnits(market: SceneMarketId, lr: LocalRelease, absWeek: number, year: number): number {
  const age = absWeek - lr.absWeek;
  const maxAge = lr.kind === 'single' ? 26 : lr.kind === 'dvd' ? 16 : 72;
  if (age < 0 || age > maxAge) return 0;
  let decay: number;
  if (lr.kind === 'single') decay = age === 0 ? 1 : age === 1 ? 0.58 : age === 2 ? 0.4 : Math.pow(0.81, age - 2) * 0.4;
  else if (lr.kind === 'dvd') decay = age === 0 ? 1 : age === 1 ? 0.46 : Math.pow(0.74, age - 1) * 0.46;
  else decay = age === 0 ? 1 : age === 1 ? 0.52 : age === 2 ? 0.36 : age <= 8 ? 0.36 * Math.pow(0.93, age - 2) : 0.36 * Math.pow(0.93, 6) * Math.pow(0.975, age - 8);
  let c = localUnitsCache.get(lr);
  if (!c || c.market !== market || c.year !== year) {
    const wind = 0.55 + (marketWindScore(market, lr.genre, year) / 100) * 0.95;
    const qual = 0.5 + (lr.quality / 100) * 0.65 + (lr.hook / 100) * 0.3;
    const base = localUnitsBase(market, lr.kind, year);
    c = { market, year, wind, qual, base, absWeek: -1, noise: 0 };
    localUnitsCache.set(lr, c);
  }
  if (c.absWeek !== absWeek) {
    c.absWeek = absWeek;
    c.noise = 0.85 + hash01(lr.id + ':' + absWeek) * 0.3;
  }
  return Math.max(1, c.base * lr.power * decay * c.wind * c.qual * c.noise);
}

/** 最近本地乐坛动态（UI 用，按市场取最近发行的作品） */
export function localSceneFeed(s: GameState, market: SceneMarketId, limit = 6): { artist: string; label: string; title: string; kind: LocalReleaseKind; genre: GenreId; year: number; week: number; absWeek: number; heat: number }[] {
  const list = localArtistsOf(s, market);
  const out: { artist: string; label: string; title: string; kind: LocalReleaseKind; genre: GenreId; year: number; week: number; absWeek: number; heat: number }[] = [];
  for (const a of list) {
    for (const r of a.releases) out.push({ artist: a.name, label: a.label, title: r.title, kind: r.kind, genre: r.genre, year: r.year, week: r.week, absWeek: r.absWeek, heat: a.heat });
  }
  return out.sort((x, y) => y.absWeek - x.absWeek).slice(0, limit);
}

/** 本地乐坛当红艺人（UI 用） */
export function localTopArtists(s: GameState, market: SceneMarketId, limit = 5): LocalArtist[] {
  return localArtistsOf(s, market).filter((a) => a.active).sort((a, b) => b.heat - a.heat).slice(0, limit);
}
