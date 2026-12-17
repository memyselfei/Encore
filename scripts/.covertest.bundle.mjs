// src/game/avatar.ts
var COVER_PALETTES = [
  { name: "\u7EEF\u7EA2\u5531\u7247", bg: "#b3322b", fg: "#f6e3c5", accent: "#1f1a17" },
  { name: "\u5348\u591C\u7235\u58EB", bg: "#1c2440", fg: "#f2d8a7", accent: "#c14b3a" },
  { name: "\u52A0\u5DDE\u843D\u65E5", bg: "#f08a3c", fg: "#2a1c35", accent: "#fbd87f" },
  { name: "\u8584\u8377\u7535\u53F0", bg: "#b9e3d2", fg: "#1d4a44", accent: "#f28c7a" },
  { name: "\u91D1\u9EC4\u653E\u514B", bg: "#e8b02e", fg: "#2b1c0e", accent: "#a83d22" },
  { name: "\u8FEA\u65AF\u79D1\u7C89", bg: "#e2569b", fg: "#fff4dc", accent: "#5b2a86" },
  { name: "\u9ED1\u767D\u80F6\u7247", bg: "#e9e4d8", fg: "#161514", accent: "#c53a2c" },
  { name: "\u9713\u8679 synth", bg: "#1a1038", fg: "#ffe45e", accent: "#ff4fa3" },
  { name: "\u68EE\u6797\u6C11\u8C23", bg: "#3f5f43", fg: "#f1e4bf", accent: "#dba64a" },
  { name: "\u5929\u9645\u84DD\u8C03", bg: "#3f84c4", fg: "#fff7e6", accent: "#f2b33d" },
  { name: "\u7D2B\u96E8", bg: "#4c2b78", fg: "#f5d1ef", accent: "#ff8a5c" },
  { name: "\u7816\u5899\u670B\u514B", bg: "#d8c7a9", fg: "#1c1714", accent: "#d43e2f" },
  { name: "\u7535\u5B50\u9752", bg: "#0f3d3e", fg: "#7ef0d4", accent: "#ff6b6b" },
  { name: "\u871C\u6843\u4E1D\u7ED2", bg: "#f3c1a9", fg: "#5a2238", accent: "#8f3f6b" },
  { name: "\u91D1\u5C5E\u94F6", bg: "#8a919c", fg: "#14151a", accent: "#e3c34b" },
  { name: "\u5348\u591C\u9152\u7EA2", bg: "#4a1626", fg: "#f3d9b1", accent: "#c9973f" }
];
var COVER_THEMES = [
  { id: "night", name: "\u591C\u66F2 \xB7 \u6708\u4E0E\u661F", keywords: ["\u591C", "\u6708", "\u661F", "\u68A6", "\u94F6\u6CB3", "\u665A", "\u6DF1\u591C", "\u5BC2\u5BDE", "\u6708\u5149", "\u6708\u4EAE", "midnight", "moon", "star", "night", "dream", "afterglow", " dusk", "twilight"], palettes: [1, 7, 15, 10], patterns: [8, 0, 4, 11], fonts: [0, 2] },
  { id: "love", name: "\u70ED\u604B \xB7 \u5FC3\u52A8", keywords: ["\u7231", "\u604B", "\u5FC3", "\u60C5", "\u543B", "\u751C", "\u544A\u767D", "\u521D\u604B", "\u70ED\u604B", "\u871C", "love", "heart", "kiss", "honey", "baby", "dear", "miss", "lover", "crush"], palettes: [5, 13, 0, 3], patterns: [8, 4, 6, 1], fonts: [0, 2] },
  { id: "fire", name: "\u70C8\u706B \xB7 \u71C3", keywords: ["\u706B", "\u7130", "\u71C3", "\u70ED", "\u8840", "\u70C8", "\u7EA2", "\u8D64", "\u72C2", "fire", "burn", "hot", "flame", "wild", "crazy", "fever", "blaze"], palettes: [0, 2, 4, 15], patterns: [1, 2, 5, 9], fonts: [1, 2] },
  { id: "summer", name: "\u76DB\u590F \xB7 \u9633\u5149", keywords: ["\u590F", "\u9633", "\u6674", "\u5149", "\u6668", "\u65E9", "\u91D1", "\u65E5", "\u6696", "sun", "summer", "light", "golden", "day", "shine", "morning", "holiday", "beach"], palettes: [2, 4, 9, 13], patterns: [1, 6, 4, 8], fonts: [1, 0] },
  { id: "ocean", name: "\u6D77\u4E0E\u96E8 \xB7 \u98CE", keywords: ["\u6D77", "\u84DD", "\u96E8", "\u98CE", "\u6CB3", "\u6D6A", "\u6F6E", "\u6C34", "\u5929", "\u4E91", "ocean", "sea", "blue", "rain", "wind", "wave", "river", "sky", "cloud", "storm"], palettes: [9, 12, 3, 7], patterns: [5, 8, 1, 11], fonts: [0, 2] },
  { id: "nature", name: "\u82B1\u8349 \xB7 \u5C71\u6797", keywords: ["\u82B1", "\u6625", "\u68EE", "\u6811", "\u8349", "\u53F6", "\u5C71", "\u7530", "\u91CE", "\u7EFF", "\u6A31", "\u73AB\u7470", "flower", "spring", "forest", "tree", "green", "garden", "rose", "bloom"], palettes: [8, 3, 13, 2], patterns: [4, 1, 8, 11], fonts: [0, 2] },
  { id: "winter", name: "\u96EA\u4E0E\u971C \xB7 \u51B7", keywords: ["\u96EA", "\u51AC", "\u51B7", "\u971C", "\u51B0", "\u767D", "silver", "white", "snow", "winter", "cold", "ice", "frozen", "frost"], palettes: [14, 6, 9, 3], patterns: [9, 3, 11, 8], fonts: [0, 3] },
  { id: "retro", name: "\u65E7\u65F6\u5149 \xB7 \u56DE\u5FC6", keywords: ["\u65E7", "\u8001", "\u56DE\u5FC6", "\u65F6\u5149", "\u4ECE\u524D", "\u5E74\u4EE3", "\u5F80\u4E8B", "\u6545\u4E8B", "\u80F6\u7247", "retro", "old", "memory", "yesterday", "time", "classic", "past", "vintage", "story"], palettes: [6, 11, 15, 1], patterns: [7, 2, 11, 0], fonts: [0, 2] },
  { id: "city", name: "\u90FD\u5E02 \xB7 \u9713\u8679", keywords: ["\u8857", "\u57CE", "\u90FD", "\u9713\u8679", "\u8D5B\u535A", "\u7535", "\u672A", "\u673A\u5668", "\u6570", "\u7F51", "\u5730\u94C1", "cyber", "city", "street", "neon", "electric", "robot", "future", "digital", "radio", "tokyo", "seoul"], palettes: [7, 12, 1, 14], patterns: [3, 5, 6, 2], fonts: [1, 3] },
  { id: "rock", name: "\u53CD\u53DB \xB7 \u6447\u6EDA", keywords: ["\u53DB", "\u9006", "\u6447", "\u6EDA", "\u70B8", "\u75AF", "\u566A", "\u5435", "rock", "rebel", "loud", "riot", "punk", "noise", "scream", "riot"], palettes: [11, 0, 14, 4], patterns: [2, 9, 5, 6], fonts: [1, 2] },
  { id: "dance", name: "\u821E\u6C60 \xB7 \u6D3E\u5BF9", keywords: ["\u821E", "\u6D3E\u5BF9", "\u8DF3", "\u653E\u514B", "\u8FEA\u65AF\u79D1", "\u8E66", "dance", "party", "disco", "funk", "groove", "club", "boogie", "night out"], palettes: [5, 4, 10, 2], patterns: [4, 9, 1, 5], fonts: [1, 2] },
  { id: "heartbreak", name: "\u79BB\u6B4C \xB7 \u6CEA", keywords: ["\u6CEA", "\u54ED", "\u5B64", "\u522B", "\u79BB", "\u4F24", "\u6563", "\u5206", "\u518D\u89C1", "\u5931\u604B", "\u5206\u624B", "\u544A\u522B", "\u79BB\u522B", "bye", "goodbye", "cry", "alone", "lonely", "tears", "break", "gone", "farewell", "sad"], palettes: [15, 1, 6, 10], patterns: [8, 11, 5, 1], fonts: [0, 2] }
];
var GENRE_THEME = {
  pop: "summer",
  rock: "rock",
  soul: "love",
  country: "nature",
  folk: "nature",
  jazz: "night",
  disco: "dance",
  funk: "dance",
  punk: "rock",
  metal: "fire",
  hiphop: "city",
  rnb: "night",
  edm: "city",
  synthpop: "city",
  grunge: "retro",
  reggae: "nature",
  latin: "fire"
};
function hashStr(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 13;
  h = Math.imul(h, 1540483477);
  h ^= h >>> 15;
  return h >>> 0;
}
function smartCoverFor(title, artist, hints) {
  const t = (title || "").toLowerCase();
  const a = (artist || "").toLowerCase();
  const raw = `${title}|${artist ?? ""}|${hints?.genre ?? ""}|${hints?.year ?? ""}`;
  const h = hashStr(raw);
  const scores = COVER_THEMES.map((th2) => {
    let sc = 0;
    const hits = [];
    for (const kw of th2.keywords) {
      const w = kw.trim().length >= 2 ? 4 : 1.7;
      if (t.includes(kw)) {
        sc += w;
        hits.push(kw.trim());
      }
      if (a.includes(kw)) {
        sc += w * 0.35;
        hits.push(kw.trim());
      }
    }
    return { th: th2, sc, hits };
  });
  scores.sort((x, y) => y.sc - x.sc || hashStr(x.th.id) % 97 - hashStr(y.th.id) % 97);
  let best = scores[0];
  let reason = "";
  let themeId = best.th.id;
  if (best.sc > 0) {
    reason = `\u547D\u4E2D\u5173\u952E\u8BCD\u300C${Array.from(new Set(best.hits)).slice(0, 2).join("\u3001")}\u300D`;
  } else {
    themeId = hints?.genre && GENRE_THEME[hints.genre] || COVER_THEMES[h % COVER_THEMES.length].id;
    best = { th: COVER_THEMES.find((x) => x.id === themeId), sc: 0, hits: [] };
    reason = hints?.genre ? `\u6309\u6D41\u6D3E\u300C${hints.genre}\u300D\u9ED8\u8BA4\u6C14\u8D28` : "\u6309\u6807\u9898\u54C8\u5E0C\u968F\u673A\u9009\u4E3B\u9898";
  }
  const year = hints?.year ?? 0;
  if (year > 0) {
    if (year < 1980 && best.sc === 0 && year % 3 === 0) themeId = "retro";
    else if (year >= 1980 && year < 1990 && best.sc === 0 && h % 4 === 0) themeId = h % 8 === 0 ? "dance" : "city";
    else if (year >= 1970 && year < 1985 && best.sc === 0 && h % 5 === 0) themeId = "night";
  }
  const th = COVER_THEMES.find((x) => x.id === themeId) ?? best.th;
  const palette = th.palettes[(h >>> 2) % th.palettes.length];
  const pattern = th.patterns[(h >>> 6) % th.patterns.length];
  const font = th.fonts[(h >>> 10) % th.fonts.length];
  const shape = (h >>> 14) % 4;
  return { palette: palette % COVER_PALETTES.length, pattern: pattern % 12, font: font % 4, shape, theme: th.name, themeId: th.id, reason };
}

// scripts/covertest.ts
var cases = [
  ["\u6708\u5149\u4E0B\u7684\u544A\u767D", "\u6797\u590F", "pop", 1995],
  ["Midnight Rain", "The Night Owls", "rock", 1985],
  ["\u76DB\u590F\u7684\u6D77", "Sol Bravo", "latin", 2019],
  ["\u96EA\u4E4B\u8BD7", "\u661F\u91CE\u771F\u7EEB", "pop", 2004],
  ["\u65E7\u65F6\u5149\u80F6\u7247", "The Copper Lines", "folk", 1974],
  ["\u9713\u8679\u90FD\u5E02", "NOVA WAVE", "synthpop", 2022],
  ["Fire & Blood", "Rebel Bastards", "metal", 1988],
  ["\u6A31\u82B1\u96E8", "\u6AFB\u5EAD\u5149", "pop", 2010],
  ["\u5931\u604B\u540E\u7684\u7B2C\u4E00\u4E2A\u6E05\u6668", "\u6162\u6162", "rnb", 2008],
  ["Untitled", "Nobody", void 0, 0]
];
for (const [t, a, g, y] of cases) {
  const r = smartCoverFor(t, a, { genre: g, year: y });
  console.log(`${t} \u2014 ${a} (${g ?? "\u2014"}/${y || "\u2014"}) \u2192 palette ${r.palette} ${COVER_PALETTES[r.palette].name} \xB7 pattern ${r.pattern} \xB7 font ${r.font} \xB7 shape ${r.shape} \xB7 \u4E3B\u9898\u300C${r.theme}\u300D(${r.reason})`);
}
