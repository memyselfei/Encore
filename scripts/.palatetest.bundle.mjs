// src/game/rng.ts
function lerp(a, b, t) {
  return a + (b - a) * t;
}
function evalCurve(points, x) {
  if (x <= points[0][0]) return points[0][1];
  const last = points[points.length - 1];
  if (x >= last[0]) return last[1];
  for (let i = 0; i < points.length - 1; i++) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    if (x >= x0 && x <= x1) {
      if (x1 === x0) return y1;
      return lerp(y0, y1, (x - x0) / (x1 - x0));
    }
  }
  return last[1];
}

// src/game/genres.ts
var GENRES = [
  {
    id: "pop",
    name: "\u6D41\u884C",
    nameEn: "Pop",
    color: "#e0567a",
    desc: "\u6C38\u8FDC\u7684\u4E3B\u6D41\u3002\u65CB\u5F8B\u6293\u8033\u3001\u53D7\u4F17\u6700\u5E7F\uFF0C\u4EFB\u4F55\u5E74\u4EE3\u90FD\u4E0D\u7F3A\u821E\u53F0\u3002",
    popularity: [[1950, 0.85], [1955, 0.9], [1960, 0.95], [1970, 0.95], [1980, 1], [1990, 1], [2e3, 1.05], [2010, 1.1], [2020, 0.95], [2030, 0.95]],
    moods: ["\u7231\u60C5", "\u5931\u604B", "\u9752\u6625", "\u6D3E\u5BF9", "\u590F\u65E5", "\u90FD\u5E02"]
  },
  {
    id: "rock",
    name: "\u6447\u6EDA",
    nameEn: "Rock",
    color: "#8a3b2e",
    desc: "\u53CD\u53DB\u4E0E\u80FD\u91CF\u7684\u4EE3\u540D\u8BCD\u300250 \u5E74\u4EE3\u5D1B\u8D77\uFF0C\u4E03\u5341\u5E74\u4EE3\u5C01\u795E\uFF0C\u6B64\u540E\u6210\u4E3A\u4E00\u4EE3\u4EE3\u9752\u5E74\u7684\u5450\u558A\u3002",
    popularity: [[1950, 0.15], [1955, 0.9], [1958, 1], [1965, 1.1], [1972, 1.05], [1980, 0.95], [1990, 0.95], [2e3, 0.85], [2010, 0.7], [2020, 0.55], [2030, 0.55]],
    moods: ["\u53CD\u53DB", "\u9752\u6625", "\u516C\u8DEF", "\u65F6\u4EE3\u547C\u58F0", "\u5931\u604B", "\u81EA\u6211\u63A2\u7D22"]
  },
  {
    id: "soul",
    name: "\u7075\u9B42\u4E50",
    nameEn: "Soul",
    color: "#b36b2c",
    desc: "\u6E90\u81EA\u798F\u97F3\u4E0E\u5E03\u9C81\u65AF\u7684\u6DF1\u60C5\u55D3\u97F3\u3002\u516D\u5341\u5E74\u4EE3\u7206\u53D1\u7684\u7075\u9B42\u4E50\uFF0C\u8BA9\u5531\u7247\u91CC\u7684\u6BCF\u4E2A\u97F3\u7B26\u90FD\u5E26\u7740\u6E29\u5EA6\u3002",
    popularity: [[1950, 0.2], [1958, 0.4], [1962, 0.75], [1967, 1], [1972, 1], [1978, 0.85], [1985, 0.65], [1995, 0.6], [2005, 0.55], [2020, 0.55], [2030, 0.55]],
    moods: ["\u7231\u60C5", "\u5931\u604B", "\u4FE1\u4EF0\u4E0E\u6551\u8D4E", "\u65F6\u4EE3\u547C\u58F0", "\u81EA\u6211\u63A2\u7D22"]
  },
  {
    id: "country",
    name: "\u4E61\u6751",
    nameEn: "Country",
    color: "#a9793b",
    desc: "\u6765\u81EA\u7EB3\u4EC0\u7EF4\u5C14\u7684\u6545\u4E8B\u4E0E\u5409\u4ED6\u3002\u53D7\u4F17\u5FE0\u8BDA\u3001\u7535\u53F0\u5E38\u9752\uFF0C\u5728\u6D41\u884C\u4E0E\u6839\u6E90\u4E4B\u95F4\u81EA\u7531\u7A7F\u884C\u3002",
    popularity: [[1950, 0.65], [1958, 0.6], [1968, 0.55], [1975, 0.5], [1982, 0.55], [1992, 0.65], [2e3, 0.55], [2012, 0.75], [2020, 0.7], [2030, 0.65]],
    moods: ["\u516C\u8DEF", "\u5931\u604B", "\u6000\u65E7", "\u7231\u60C5", "\u4FE1\u4EF0\u4E0E\u6551\u8D4E", "\u590F\u65E5"]
  },
  {
    id: "folk",
    name: "\u6C11\u8C23",
    nameEn: "Folk",
    color: "#6c7d48",
    desc: "\u4E00\u628A\u6728\u5409\u4ED6\uFF0C\u5531\u5C3D\u65F6\u4EE3\u4E0E\u5FC3\u58F0\u3002\u516D\u5341\u5E74\u4EE3\u7684\u53CD\u6218\u96C6\u4F1A\u4E0E 2010 \u5E74\u4EE3\u7684\u539F\u58F0\u590D\u5174\u90FD\u6709\u5B83\u7684\u8EAB\u5F71\u3002",
    popularity: [[1950, 0.45], [1958, 0.55], [1963, 0.85], [1968, 0.7], [1974, 0.55], [1980, 0.35], [1995, 0.3], [2008, 0.5], [2013, 0.65], [2020, 0.5], [2030, 0.45]],
    moods: ["\u65F6\u4EE3\u547C\u58F0", "\u81EA\u6211\u63A2\u7D22", "\u516C\u8DEF", "\u5931\u604B", "\u6000\u65E7", "\u4FE1\u4EF0\u4E0E\u6551\u8D4E"]
  },
  {
    id: "jazz",
    name: "\u7235\u58EB",
    nameEn: "Jazz",
    color: "#3e5c76",
    desc: "\u6447\u6446\u3001\u5373\u5174\u4E0E\u7CBE\u81F4\u7684\u548C\u58F0\u3002\u6218\u540E\u7684\u9EC4\u91D1\u5E74\u4EE3\u91CC\uFF0C\u7235\u58EB\u662F\u90FD\u5E02\u591C\u665A\u6700\u4F18\u96C5\u7684\u80CC\u666F\u97F3\u3002",
    popularity: [[1950, 0.8], [1955, 0.65], [1960, 0.5], [1968, 0.4], [1975, 0.35], [1985, 0.3], [1995, 0.25], [2010, 0.25], [2020, 0.28], [2030, 0.3]],
    moods: ["\u90FD\u5E02", "\u7231\u60C5", "\u6000\u65E7", "\u68A6\u5883"]
  },
  {
    id: "disco",
    name: "\u8FEA\u65AF\u79D1",
    nameEn: "Disco",
    color: "#c44fa0",
    desc: "\u56DB\u56DB\u62CD\u7684\u821E\u6C60\u7EDF\u6CBB\u529B\u30021975 \u5E74\u540E\u5E2D\u5377\u5168\u7F8E\uFF0C\u4E5F\u5728 80 \u5E74\u4EE3\u521D\u7684\u53CD\u5F39\u4E2D\u7ECF\u5386\u5927\u8D77\u5927\u843D\u3002",
    popularity: [[1950, 0.02], [1972, 0.1], [1975, 0.65], [1978, 1.05], [1979, 0.95], [1981, 0.35], [1986, 0.15], [1995, 0.1], [2005, 0.15], [2013, 0.2], [2020, 0.45], [2030, 0.4]],
    moods: ["\u6D3E\u5BF9", "\u90FD\u5E02", "\u7231\u60C5", "\u590F\u65E5"]
  },
  {
    id: "funk",
    name: "\u653E\u514B",
    nameEn: "Funk",
    color: "#d08a1e",
    desc: "\u8D1D\u65AF\u4E00\u54CD\uFF0C\u8C01\u90FD\u60F3\u8DDF\u7740\u5F8B\u52A8\u3002\u4E03\u5341\u5E74\u4EE3\u6700\u5177\u5F8B\u52A8\u611F\u7684\u9ED1\u4EBA\u97F3\u4E50\uFF0C\u81F3\u4ECA\u4ECD\u5728\u88AB\u91C7\u6837\u3002",
    popularity: [[1950, 0.05], [1965, 0.2], [1970, 0.6], [1974, 0.95], [1979, 0.9], [1984, 0.65], [1990, 0.45], [1998, 0.4], [2005, 0.35], [2015, 0.35], [2020, 0.35], [2030, 0.35]],
    moods: ["\u6D3E\u5BF9", "\u90FD\u5E02", "\u7231\u60C5", "\u81EA\u6211\u63A2\u7D22"]
  },
  {
    id: "punk",
    name: "\u670B\u514B",
    nameEn: "Punk",
    color: "#b23a48",
    desc: "\u4E09\u4E2A\u548C\u5F26\uFF0C\u6EE1\u8154\u6012\u706B\u30021977 \u5E74\u4ECE\u5730\u4E0B\u4FF1\u4E50\u90E8\u7206\u53D1\uFF0C\u53C8\u5728 90 \u5E74\u4EE3\u4EE5\u6D41\u884C\u670B\u514B\u4E4B\u59FF\u91CD\u8FD4\u4E3B\u6D41\u3002",
    popularity: [[1950, 0.01], [1975, 0.1], [1977, 0.55], [1981, 0.65], [1986, 0.4], [1992, 0.3], [1994, 0.65], [2e3, 0.7], [2006, 0.5], [2012, 0.3], [2020, 0.25], [2030, 0.25]],
    moods: ["\u53CD\u53DB", "\u9752\u6625", "\u5931\u604B", "\u65F6\u4EE3\u547C\u58F0", "\u590F\u65E5"]
  },
  {
    id: "metal",
    name: "\u91D1\u5C5E",
    nameEn: "Metal",
    color: "#4a4a55",
    desc: "\u5931\u771F\u5409\u4ED6\u3001\u53CC\u8E29\u9F13\u4E0E\u53F2\u8BD7\u822C\u7684riff\u3002\u516B\u5341\u5E74\u4EE3\u7684\u5730\u4E0B\u94C1\u519B\uFF0C\u5728\u4E5D\u5341\u5E74\u4EE3\u4E00\u5EA6\u4E3B\u5BB0\u4E13\u8F91\u699C\u3002",
    popularity: [[1950, 0.01], [1968, 0.05], [1972, 0.25], [1980, 0.55], [1986, 0.8], [1992, 0.85], [2e3, 0.6], [2008, 0.45], [2015, 0.35], [2022, 0.32], [2030, 0.32]],
    moods: ["\u53CD\u53DB", "\u81EA\u6211\u63A2\u7D22", "\u65F6\u4EE3\u547C\u58F0", "\u5947\u5E7B", "\u516C\u8DEF"]
  },
  {
    id: "hiphop",
    name: "\u563B\u54C8",
    nameEn: "Hip-Hop",
    color: "#5b4b8a",
    desc: "\u4ECE\u5E03\u6717\u514B\u65AF\u7684\u8857\u5934\u6D3E\u5BF9\u51FA\u53D1\uFF0C\u4EE5\u91C7\u6837\u3001\u62BC\u97F5\u4E0E\u6001\u5EA6\u6539\u5199\u6D41\u884C\u6587\u5316\uFF0C\u6700\u7EC8\u6210\u4E3A\u6D41\u5A92\u4F53\u65F6\u4EE3\u7684\u7B2C\u4E00\u5927\u7C7B\u3002",
    popularity: [[1950, 0], [1978, 0.02], [1982, 0.15], [1986, 0.35], [1990, 0.6], [1995, 0.8], [2e3, 0.95], [2005, 1], [2010, 0.95], [2016, 1.05], [2020, 1], [2024, 0.9], [2030, 0.85]],
    moods: ["\u53CD\u53DB", "\u90FD\u5E02", "\u81EA\u6211\u63A2\u7D22", "\u65F6\u4EE3\u547C\u58F0", "\u6D3E\u5BF9", "\u9752\u6625"]
  },
  {
    id: "rnb",
    name: "\u8282\u594F\u5E03\u9C81\u65AF",
    nameEn: "R&B",
    color: "#9c4f6c",
    desc: "\u4E1D\u6ED1\u7684\u8F6C\u97F3\u4E0E\u6027\u611F\u7684\u5F8B\u52A8\u3002\u4ECE\u561F\u5594\u666E\u5230\u65B0\u6770\u514B\u6447\u6446\u518D\u5230\u53E6\u7C7B R&B\uFF0C\u5B83\u4E00\u76F4\u662F\u7535\u53F0\u7684\u5FC3\u5934\u597D\u3002",
    popularity: [[1950, 0.55], [1956, 0.7], [1962, 0.8], [1968, 0.8], [1975, 0.75], [1982, 0.7], [1988, 0.75], [1993, 0.95], [1998, 1.05], [2003, 1], [2008, 0.85], [2013, 0.8], [2018, 1], [2022, 0.95], [2030, 0.9]],
    moods: ["\u7231\u60C5", "\u5931\u604B", "\u90FD\u5E02", "\u6D3E\u5BF9", "\u81EA\u6211\u63A2\u7D22"]
  },
  {
    id: "edm",
    name: "\u7535\u5B50\u821E\u66F2",
    nameEn: "EDM",
    color: "#2f8f9d",
    desc: "\u5408\u6210\u5668\u3001\u9F13\u673A\u4E0E\u4E07\u4EBA\u72C2\u6B22\u3002\u4ECE\u5730\u4E0B\u4ED3\u5E93\u6D3E\u5BF9\u5230\u4F53\u80B2\u573A\u97F3\u4E50\u8282\uFF0C2010 \u5E74\u4EE3\u5B83\u6210\u4E3A\u4E3B\u6D41\u699C\u5355\u7684\u5E38\u5BA2\u3002",
    popularity: [[1950, 0], [1975, 0.05], [1982, 0.15], [1990, 0.3], [1995, 0.4], [2e3, 0.45], [2008, 0.55], [2012, 0.95], [2015, 1], [2018, 0.8], [2020, 0.7], [2030, 0.7]],
    moods: ["\u6D3E\u5BF9", "\u590F\u65E5", "\u7231\u60C5", "\u9752\u6625", "\u68A6\u5883"]
  },
  {
    id: "synthpop",
    name: "\u5408\u6210\u5668\u6D41\u884C",
    nameEn: "Synth-Pop",
    color: "#3f7fbf",
    desc: "\u9713\u8679\u706F\u822C\u7684\u5408\u6210\u5668\u97F3\u8272\u4E0E\u6293\u8033\u526F\u6B4C\u3002\u516B\u5341\u5E74\u4EE3\u5B9A\u4E49\u4E86\u201C\u672A\u6765\u611F\u201D\uFF0C2020 \u5E74\u4EE3\u53C8\u501F\u590D\u53E4\u98CE\u6F6E\u5168\u9762\u56DE\u6F6E\u3002",
    popularity: [[1950, 0], [1978, 0.15], [1981, 0.6], [1984, 0.8], [1988, 0.55], [1993, 0.3], [2005, 0.25], [2009, 0.35], [2015, 0.4], [2019, 0.5], [2020, 0.65], [2023, 0.7], [2030, 0.6]],
    moods: ["\u90FD\u5E02", "\u9752\u6625", "\u7231\u60C5", "\u68A6\u5883", "\u590F\u65E5"]
  },
  {
    id: "grunge",
    name: "\u5783\u573E\u6447\u6EDA",
    nameEn: "Grunge",
    color: "#6b6f4a",
    desc: "\u6CD5\u5170\u7ED2\u886C\u886B\u3001\u5931\u771F\u5409\u4ED6\u4E0E\u6EE1\u8179\u6124\u61D1\u3002\u897F\u96C5\u56FE\u7684\u4E00\u58F0\u6012\u543C\u5728 1991 \u5E74\u6539\u5199\u4E86\u6447\u6EDA\u7248\u56FE\uFF0C\u5374\u5982\u6D41\u661F\u822C\u77ED\u6682\u3002",
    popularity: [[1950, 0], [1990, 0.05], [1991, 0.5], [1992, 0.95], [1994, 1], [1996, 0.7], [1999, 0.35], [2004, 0.2], [2010, 0.15], [2020, 0.15], [2030, 0.15]],
    moods: ["\u53CD\u53DB", "\u81EA\u6211\u63A2\u7D22", "\u5931\u604B", "\u65F6\u4EE3\u547C\u58F0"]
  },
  {
    id: "reggae",
    name: "\u96F7\u9B3C",
    nameEn: "Reggae",
    color: "#4d8a3d",
    desc: "\u6765\u81EA\u7259\u4E70\u52A0\u7684\u53CD\u62CD\u5F8B\u52A8\uFF0C\u4E03\u5341\u5E74\u4EE3\u968F\u7740\u62C9\u65AF\u7279\u6CD5\u91CC\u6587\u5316\u4E0E\u9C8D\u52C3\xB7\u9A6C\u5229\u5F0F\u7684\u6B4C\u58F0\u8D70\u5411\u4E16\u754C\u3002",
    popularity: [[1950, 0], [1970, 0.08], [1974, 0.35], [1978, 0.5], [1982, 0.45], [1988, 0.3], [1995, 0.25], [2005, 0.25], [2010, 0.3], [2016, 0.3], [2020, 0.28], [2030, 0.28]],
    moods: ["\u590F\u65E5", "\u53CD\u53DB", "\u4FE1\u4EF0\u4E0E\u6551\u8D4E", "\u7231\u60C5", "\u6D3E\u5BF9"]
  },
  {
    id: "latin",
    name: "\u62C9\u4E01",
    nameEn: "Latin",
    color: "#d1602f",
    desc: "\u66FC\u6CE2\u3001\u8428\u5C14\u8428\u3001\u96F7\u9B3C\u987F\u4E0E\u62C9\u4E01\u6D41\u884C\u3002\u70ED\u60C5\u7684\u8282\u594F\u6BCF\u9694\u5341\u51E0\u5E74\u5C31\u4F1A\u5377\u571F\u91CD\u6765\uFF0C\u628A\u5168\u7F8E\u821E\u6C60\u70B9\u71C3\u3002",
    popularity: [[1950, 0.35], [1955, 0.55], [1960, 0.4], [1970, 0.3], [1980, 0.28], [1990, 0.3], [1999, 0.65], [2002, 0.55], [2010, 0.4], [2015, 0.35], [2017, 0.55], [2020, 0.6], [2023, 0.7], [2030, 0.7]],
    moods: ["\u6D3E\u5BF9", "\u590F\u65E5", "\u7231\u60C5", "\u90FD\u5E02"]
  },
  {
    id: "blues",
    name: "\u5E03\u9C81\u65AF",
    nameEn: "Blues",
    color: "#3f5f8a",
    desc: "\u5341\u4E8C\u5C0F\u8282\u4E0E\u6ED1\u68D2\u5409\u4ED6\u7684\u53F9\u606F\uFF0C\u73B0\u4EE3\u6D41\u884C\u97F3\u4E50\u7684\u6839\uFF1A\u6447\u6EDA\u3001\u7075\u9B42\u4E0E R&B \u90FD\u4ECE\u8FD9\u91CC\u957F\u51FA\u6765\u3002",
    popularity: [[1950, 0.62], [1958, 0.7], [1965, 0.68], [1972, 0.58], [1980, 0.46], [1990, 0.4], [2e3, 0.36], [2010, 0.32], [2020, 0.33], [2030, 0.33]],
    moods: ["\u5931\u604B", "\u5B64\u72EC", "\u5FAE\u91BA", "\u516C\u8DEF", "\u6CBB\u6108", "\u65F6\u4EE3\u547C\u58F0"]
  },
  {
    id: "gospel",
    name: "\u798F\u97F3",
    nameEn: "Gospel",
    color: "#b8862d",
    desc: "\u6559\u5802\u91CC\u7684\u5408\u5531\u4E0E\u7BA1\u98CE\u7434\uFF0C\u6EDA\u70EB\u7684\u55D3\u97F3\u76F4\u51B2\u5C4B\u9876\uFF1B\u7075\u9B42\u4E50\u4E0E R&B \u7684\u5531\u8154\u6E90\u5934\u3002",
    popularity: [[1950, 0.34], [1960, 0.4], [1972, 0.42], [1985, 0.4], [1995, 0.42], [2005, 0.42], [2015, 0.4], [2025, 0.38], [2030, 0.38]],
    moods: ["\u4FE1\u4EF0\u4E0E\u6551\u8D4E", "\u611F\u6069", "\u4EB2\u60C5", "\u91CD\u751F", "\u6CBB\u6108", "\u65F6\u4EE3\u547C\u58F0"]
  },
  {
    id: "classical",
    name: "\u53E4\u5178",
    nameEn: "Classical",
    color: "#6b5b95",
    desc: "\u7BA1\u5F26\u3001\u94A2\u7434\u4E0E\u5BA4\u5185\u4E50\uFF1A\u7A7F\u8D8A\u6570\u767E\u5E74\u7684\u7ED3\u6784\u4E4B\u7F8E\uFF0C\u7535\u5F71\u914D\u4E50\u4E0E\u827A\u672F\u6D41\u884C\u53D6\u4E4B\u4E0D\u5C3D\u7684\u5B9D\u5E93\u3002",
    popularity: [[1950, 0.42], [1960, 0.38], [1970, 0.34], [1980, 0.3], [1990, 0.27], [2e3, 0.24], [2010, 0.24], [2020, 0.25], [2030, 0.25]],
    moods: ["\u68A6\u5883", "\u795E\u8BDD", "\u544A\u522B", "\u5B87\u5B99", "\u7231\u60C5", "\u6CBB\u6108"]
  },
  {
    id: "swing",
    name: "\u6447\u6446\u5927\u4E50\u961F",
    nameEn: "Swing / Big Band",
    color: "#c08a3e",
    desc: "\u94DC\u7BA1\u9F50\u9E23\u3001\u821E\u5385\u65CB\u8F6C\u7684 30\u201340 \u5E74\u4EE3\u4E4B\u58F0\uFF1B90 \u5E74\u4EE3\u65B0\u6447\u6446\u6D6A\u6F6E\u53C8\u8BA9\u5B83\u56DE\u5149\u8FD4\u7167\u3002",
    popularity: [[1950, 0.36], [1955, 0.24], [1960, 0.12], [1970, 0.09], [1980, 0.08], [1995, 0.18], [2e3, 0.12], [2015, 0.07], [2030, 0.07]],
    moods: ["\u6D3E\u5BF9", "\u7231\u60C5", "\u591C\u751F\u6D3B", "\u5FAE\u91BA", "\u6000\u65E7", "\u53CB\u60C5"]
  },
  {
    id: "rockabilly",
    name: "\u6D1B\u5361\u6BD4\u91CC",
    nameEn: "Rockabilly",
    color: "#8f3d4a",
    desc: "50 \u5E74\u4EE3\u4E61\u6751\u4E0E R&B \u79C1\u5954\u751F\u4E0B\u7684\u91CE\u5B69\u5B50\uFF1A\u7A7A\u5FC3\u8D1D\u65AF\u3001\u56DE\u58F0\u5409\u4ED6\u4E0E\u98DE\u673A\u5934\u3002",
    popularity: [[1950, 0.2], [1955, 0.72], [1958, 0.8], [1962, 0.42], [1970, 0.24], [1980, 0.22], [1990, 0.15], [2005, 0.1], [2020, 0.08], [2030, 0.08]],
    moods: ["\u516C\u8DEF", "\u9752\u6625", "\u53CD\u53DB", "\u521D\u604B", "\u6000\u65E7", "\u6D3E\u5BF9"]
  },
  {
    id: "altrock",
    name: "\u53E6\u7C7B\u6447\u6EDA",
    nameEn: "Alternative Rock",
    color: "#4a5d6e",
    desc: "\u4E3B\u6D41\u4E4B\u5916\u7684\u58F0\u97F3\uFF1A\u4ECE 80 \u5E74\u4EE3\u5927\u5B66\u7535\u53F0\u5230 90 \u5E74\u4EE3\u53E6\u7C7B\u7206\u53D1\uFF0C\u5409\u4ED6\u566A\u97F3\u91CC\u85CF\u7740\u597D\u65CB\u5F8B\u3002",
    popularity: [[1950, 0.02], [1970, 0.08], [1980, 0.24], [1990, 0.78], [1995, 1], [2e3, 0.84], [2010, 0.62], [2020, 0.48], [2030, 0.45]],
    moods: ["\u53CD\u53DB", "\u81EA\u6211\u63A2\u7D22", "\u6210\u957F", "\u5B64\u72EC", "\u7F51\u7EDC\u65F6\u4EE3", "\u81EA\u7531"]
  },
  {
    id: "indie",
    name: "\u72EC\u7ACB",
    nameEn: "Indie",
    color: "#5a8a6e",
    desc: "\u5367\u5BA4\u5F55\u97F3\u3001DIY \u7CBE\u795E\u4E0E\u4F4E\u4FDD\u771F\u7F8E\u5B66\uFF1A\u6D41\u5A92\u4F53\u65F6\u4EE3\u6700\u65FA\u76DB\u7684\u521B\u4F5C\u751F\u6001\u3002",
    popularity: [[1950, 0.02], [1965, 0.07], [1980, 0.18], [1990, 0.34], [2e3, 0.52], [2010, 0.78], [2016, 0.9], [2022, 0.82], [2030, 0.8]],
    moods: ["\u9752\u6625", "\u6821\u56ED", "\u6697\u604B", "\u81EA\u6211\u63A2\u7D22", "\u68A6\u60F3", "\u6CBB\u6108", "\u65C5\u884C"]
  },
  {
    id: "emo",
    name: "\u60C5\u7EEA\u6447\u6EDA",
    nameEn: "Emo",
    color: "#6a4a7a",
    desc: "\u628A\u5FC3\u788E\u558A\u51FA\u6765\u7684\u5409\u4ED6\u4E0E\u65E5\u8BB0\u672C\u6B4C\u8BCD\uFF1A00 \u5E74\u4EE3\u4E9A\u6587\u5316\u9752\u5E74\u5171\u540C\u7684\u60C5\u7EEA\u51FA\u53E3\u3002",
    popularity: [[1985, 0.02], [1995, 0.28], [2e3, 0.58], [2006, 0.82], [2010, 0.64], [2016, 0.46], [2022, 0.4], [2030, 0.38]],
    moods: ["\u5931\u604B", "\u5B64\u72EC", "\u9752\u6625", "\u6210\u957F", "\u544A\u522B", "\u79D8\u5BC6"]
  },
  {
    id: "bluegrass",
    name: "\u84DD\u8349",
    nameEn: "Bluegrass",
    color: "#7a8a3e",
    desc: "\u73ED\u5353\u7434\u3001\u66FC\u9640\u6797\u4E0E\u4E09\u58F0\u90E8\u548C\u58F0\uFF1A\u6765\u81EA\u963F\u5DF4\u62C9\u5951\u4E9A\u5C71\u5730\u7684\u75BE\u901F\u539F\u58F0\u6280\u827A\u3002",
    popularity: [[1950, 0.24], [1960, 0.2], [1970, 0.22], [1980, 0.17], [1990, 0.15], [2e3, 0.2], [2010, 0.22], [2020, 0.2], [2030, 0.2]],
    moods: ["\u6545\u4E61", "\u516C\u8DEF", "\u611F\u6069", "\u79CB\u5929", "\u53CB\u60C5", "\u81EA\u7531"]
  },
  {
    id: "americana",
    name: "\u7F8E\u5F0F\u6C11\u8C23",
    nameEn: "Americana",
    color: "#8a6a4a",
    desc: "\u4E61\u6751\u3001\u6C11\u8C23\u3001\u84DD\u8C03\u4E0E\u7075\u9B42\u4E50\u7684\u4EA4\u53C9\u5730\u5E26\uFF1A\u6839\u690D\u4F20\u7EDF\uFF0C\u5531\u5F53\u4E0B\u7684\u4EBA\u95F4\u70DF\u706B\u3002",
    popularity: [[1950, 0.06], [1970, 0.12], [1990, 0.2], [2e3, 0.34], [2010, 0.54], [2020, 0.56], [2030, 0.53]],
    moods: ["\u516C\u8DEF", "\u6545\u4E61", "\u79CB\u5929", "\u81EA\u7531", "\u611F\u6069", "\u5FAE\u91BA", "\u65F6\u4EE3\u547C\u58F0"]
  },
  {
    id: "smoothjazz",
    name: "\u987A\u7545\u7235\u58EB",
    nameEn: "Smooth Jazz",
    color: "#3e6a80",
    desc: "\u8428\u514B\u65AF\u3001\u7535\u94A2\u7434\u4E0E\u6175\u61D2\u8282\u594F\uFF1A80\u201390 \u5E74\u4EE3\u90FD\u5E02\u6210\u4EBA\u7535\u53F0\u7684\u9EC4\u91D1\u5E95\u8272\u3002",
    popularity: [[1950, 0.01], [1975, 0.1], [1982, 0.36], [1988, 0.7], [1995, 0.6], [2003, 0.45], [2012, 0.34], [2022, 0.28], [2030, 0.28]],
    moods: ["\u90FD\u5E02", "\u591C\u751F\u6D3B", "\u5FAE\u91BA", "\u7231\u60C5", "\u6CBB\u6108", "\u96E8\u591C"]
  },
  {
    id: "house",
    name: "\u6D69\u5BA4\u821E\u66F2",
    nameEn: "House",
    color: "#2f8f9d",
    desc: "\u829D\u52A0\u54E5\u4ED3\u5E93\u91CC\u8BDE\u751F\u7684\u56DB\u56DB\u62CD\uFF1A\u4ECE\u5730\u4E0B\u4FF1\u4E50\u90E8\u4E00\u8DEF\u7EDF\u6CBB\u5168\u7403\u821E\u6C60\u4E0E\u6D41\u884C\u699C\u5355\u3002",
    popularity: [[1950, 0], [1977, 0.04], [1985, 0.38], [1990, 0.74], [1996, 0.7], [2002, 0.54], [2012, 0.5], [2022, 0.52], [2030, 0.5]],
    moods: ["\u6D3E\u5BF9", "\u591C\u751F\u6D3B", "\u81EA\u7531", "\u590F\u65E5", "\u7231\u60C5", "\u68A6\u60F3"]
  },
  {
    id: "kpop",
    name: "K-Pop",
    nameEn: "K-Pop",
    color: "#e05a8a",
    desc: "\u5DE5\u4E1A\u5316\u8BAD\u7EC3\u3001\u5200\u7FA4\u821E\u4E0E\u9AD8\u6982\u5FF5 MV\uFF1A2010 \u5E74\u4EE3\u540E\u5E2D\u5377\u5168\u7403\u7684\u97E9\u56FD\u5076\u50CF\u6D41\u884C\u3002",
    popularity: [[1950, 0], [1980, 0], [1992, 0.05], [2e3, 0.12], [2010, 0.34], [2016, 0.56], [2020, 0.8], [2026, 0.86], [2030, 0.82]],
    moods: ["\u9752\u6625", "\u68A6\u60F3", "\u6D3E\u5BF9", "\u7231\u60C5", "\u6697\u604B", "\u70ED\u8840"]
  },
  {
    id: "jpop",
    name: "J-Pop",
    nameEn: "J-Pop",
    color: "#e0789a",
    desc: "\u65E5\u672C\u6D41\u884C\uFF1A\u5076\u50CF\u56E2\u4F53\u3001\u52A8\u753B\u4E3B\u9898\u66F2\u4E0E\u4E50\u961F\u6447\u6EDA\u5E76\u5B58\uFF0C\u5B9E\u4F53\u5355\u66F2\u4E0E\u7CBE\u9009\u6587\u5316\u7684\u4E2D\u5FC3\u3002",
    popularity: [[1950, 0.02], [1960, 0.05], [1970, 0.12], [1980, 0.34], [1990, 0.55], [2e3, 0.62], [2010, 0.55], [2020, 0.5], [2030, 0.48]],
    moods: ["\u9752\u6625", "\u590F\u65E5", "\u6697\u604B", "\u6821\u56ED", "\u68A6\u60F3", "\u6CBB\u6108"]
  },
  {
    id: "reggaeton",
    name: "\u96F7\u9B3C\u987F",
    nameEn: "Reggaeton",
    color: "#d1602f",
    desc: "Dembow \u8282\u594F\u4E0E\u62C9\u4E01\u65CB\u5F8B\uFF1A\u4ECE\u6CE2\u591A\u9ECE\u5404\u5730\u4E0B\u8D70\u5411\u5168\u7403\u6D41\u5A92\u4F53\u9738\u4E3B\u3002",
    popularity: [[1950, 0], [1990, 0.02], [2e3, 0.12], [2005, 0.3], [2012, 0.48], [2017, 0.74], [2022, 0.86], [2030, 0.82]],
    moods: ["\u6D3E\u5BF9", "\u590F\u65E5", "\u591C\u751F\u6D3B", "\u7231\u60C5", "\u6D77\u8FB9", "\u70ED\u8840"]
  },
  {
    id: "citypop",
    name: "\u57CE\u5E02\u6D41\u884C",
    nameEn: "City Pop",
    color: "#3f7fbf",
    desc: "80 \u5E74\u4EE3\u4E1C\u4EAC\u7684\u9713\u8679\u3001\u6D77\u6EE8\u5927\u9053\u4E0E\u7535\u94A2\u7434\uFF1A\u6CE1\u6CAB\u5E74\u4EE3\u7684\u90FD\u4F1A\u6D6A\u6F2B\uFF0C\u540E\u6765\u6210\u4E3A\u5168\u7403\u590D\u53E4\u6F6E\u6D41\u3002",
    popularity: [[1950, 0], [1975, 0.05], [1980, 0.38], [1985, 0.56], [1990, 0.34], [2e3, 0.14], [2015, 0.2], [2020, 0.46], [2026, 0.5], [2030, 0.46]],
    moods: ["\u90FD\u5E02", "\u590F\u65E5", "\u591C\u751F\u6D3B", "\u6D77\u8FB9", "\u96E8\u591C", "\u6000\u65E7", "\u65C5\u884C"]
  },
  {
    id: "trap",
    name: "\u9677\u9631\u8BF4\u5531",
    nameEn: "Trap",
    color: "#5b4b8a",
    desc: "808 \u4F4E\u97F3\u3001\u8E29\u9572\u6EDA\u594F\u4E0E\u6697\u9ED1\u6C1B\u56F4\uFF1A2010 \u5E74\u4EE3\u540E\u7EDF\u6CBB\u7F8E\u56FD\u8BF4\u5531\u4E0E\u6D41\u5A92\u4F53\u7684\u6838\u5FC3\u58F0\u97F3\u3002",
    popularity: [[1950, 0], [2e3, 0.01], [2005, 0.12], [2010, 0.3], [2015, 0.7], [2019, 0.88], [2024, 0.84], [2030, 0.76]],
    moods: ["\u91D1\u94B1", "\u591C\u751F\u6D3B", "\u53CD\u53DB", "\u594B\u6597", "\u5B64\u72EC", "\u793E\u6050"]
  }
];
var GENRE_MAP = Object.fromEntries(GENRES.map((g) => [g.id, g]));
function genrePopularity(id, year) {
  return evalCurve(GENRE_MAP[id].popularity, year);
}
function genreFit(id, year) {
  return 0.62 + 0.48 * genrePopularity(id, year);
}
var GENRE_AVAILABILITY = {
  hiphop: [[1979, 2100]],
  trap: [[2003, 2100]],
  edm: [[1985, 2100]],
  synthpop: [[1977, 1995], [2005, 2100]],
  grunge: [[1989, 2100]],
  house: [[1982, 2100]],
  kpop: [[1992, 2100]],
  jpop: [[1965, 2100]],
  citypop: [[1978, 1992], [2018, 2100]],
  reggaeton: [[1998, 2100]],
  emo: [[1994, 2100]],
  altrock: [[1978, 2100]],
  indie: [[1975, 2100]],
  americana: [[1990, 2100]],
  smoothjazz: [[1978, 2100]],
  swing: [[1950, 1962], [1995, 2005]],
  rockabilly: [[1954, 1966], [1980, 1992]],
  disco: [[1973, 1985], [2018, 2100]],
  punk: [[1975, 2100]],
  metal: [[1968, 2100]],
  reggae: [[1968, 2100]],
  soul: [[1955, 2100]]
};
function genreAvailable(id, year) {
  const w = GENRE_AVAILABILITY[id];
  if (!w) return true;
  return w.some(([a, b]) => year >= a && year <= b);
}

// src/game/regionspalate.ts
var PALATE_MARKET_IDS = ["us", "uk", "europe", "japan", "korea", "latam", "anz"];
var ALL_GENRE_IDS = GENRES.map((g) => g.id);
var DEFAULT_BASE = 0.62;
var DEFS = {
  us: {
    id: "us",
    name: "\u7F8E\u56FD",
    flag: "\u{1F1FA}\u{1F1F8}",
    overview: "\u5168\u7403\u6700\u5927\u5531\u7247\u5E02\u573A\u4E0E\u6F6E\u6D41\u7B56\u6E90\u5730\uFF1A\u4E61\u6751/Americana \u6709\u7A33\u56FA\u57FA\u672C\u76D8\uFF0C\u6447\u6EDA\u4E0E\u6D41\u884C\u8DE8\u8D8A\u6570\u4EE3\u4EBA\uFF0C90 \u5E74\u4EE3\u540E\u563B\u54C8/R&B \u6210\u4E3A\u4E3B\u6D41\uFF0C2010 \u5E74\u4EE3\u540E\u671F\u62C9\u4E01/\u96F7\u9B3C\u987F\u4E0E\u4E61\u6751\u56DE\u6D41\u5E76\u884C\u3002",
    eras: [
      { from: 1950, to: 1959, label: "1950s", text: "\u6447\u6EDA\u4E50\uFF08Rock & Roll / \u6D1B\u5361\u6BD4\u91CC\uFF09\u4E0E\u4E61\u6751\u3001R&B \u5E76\u8D77\uFF0C\u5927\u4E50\u961F\u4E0E\u6447\u6446\u4E50\u9000\u6F6E\uFF1B\u7235\u58EB\u4ECD\u6D41\u884C\u3002" },
      { from: 1960, to: 1969, label: "1960s", text: "\u82F1\u4F26\u5165\u4FB5\u4E0E\u6C11\u8C23\u6447\u6EDA\uFF08Folk Rock\uFF09\u8D70\u7EA2\uFF0C\u7075\u9B42\u4E50\uFF08Motown / Stax\uFF09\u4E0E\u51B2\u6D6A\u6447\u6EDA\u9F0E\u76DB\u3002" },
      { from: 1970, to: 1979, label: "1970s", text: "\u4E13\u8F91\u6447\u6EDA\u3001\u8FEA\u65AF\u79D1\u3001\u653E\u514B\u3001\u521B\u4F5C\u6B4C\u624B\u4E0E\u4E61\u6751\u6D41\u884C\u5E76\u5B58\uFF1B\u670B\u514B\u5728\u7EBD\u7EA6/\u4F26\u6566\u5730\u4E0B\u5192\u5934\u3002" },
      { from: 1980, to: 1989, label: "1980s", text: "\u5408\u6210\u5668\u6D41\u884C\u4E0E\u6D41\u884C\u6447\u6EDA\u3001\u534E\u4E3D\u91D1\u5C5E\u76DB\u884C\uFF1B\u563B\u54C8\u4ECE\u8857\u5934\u5D1B\u8D77\uFF0CR&B \u56DE\u6F6E\u3002" },
      { from: 1990, to: 1999, label: "1990s", text: "\u6CB9\u6E0D\u6447\u6EDA\uFF08Grunge\uFF09\u4E0E\u53E6\u7C7B\u6447\u6EDA\u5927\u7206\u53D1\uFF1B\u563B\u54C8\u8FDB\u5165\u9EC4\u91D1\u5E74\u4EE3\uFF0CR&B \u4E0E\u4E61\u6751\u7A33\u56FA\u3002" },
      { from: 2e3, to: 2009, label: "2000s", text: "\u563B\u54C8\u4E0E R&B \u7EDF\u6CBB\u5355\u66F2\u699C\uFF0C\u6D41\u884C/\u4E61\u6751/\u6447\u6EDA\u591A\u5F3A\u5E76\u7ACB\uFF0C\u6570\u5B57\u4E0B\u8F7D\u4E0E\u5F69\u94C3\u65F6\u4EE3\u5F00\u542F\u3002" },
      { from: 2010, to: 2019, label: "2010s", text: "EDM \u4E0E\u6D41\u884C\u5DC5\u5CF0\uFF0C\u9677\u9631\u8BF4\u5531\u5D1B\u8D77\uFF1B\u540E\u671F\u62C9\u4E01/\u96F7\u9B3C\u987F\u8FC5\u901F\u5347\u6E29\uFF0C\u4E61\u6751\u5F00\u59CB\u56DE\u6D41\u3002" },
      { from: 2020, to: 2029, label: "2020s", text: "\u4E61\u6751\u4E0E Americana \u5F3A\u52BF\u590D\u5174\uFF0C\u563B\u54C8/\u9677\u9631\u4E0E\u62C9\u4E01/\u96F7\u9B3C\u987F\u6301\u7EED\u4E3B\u6D41\uFF0C\u6D41\u5A92\u4F53\u8BA9\u6D41\u6D3E\u8FB9\u754C\u66F4\u6A21\u7CCA\u3002" }
    ],
    base: {},
    waves: {
      rock: [[1950, 0.86], [1956, 1], [1965, 1.16], [1978, 1.1], [1994, 1.04], [2005, 0.9], [2020, 0.82], [2035, 0.84]],
      pop: [[1950, 1], [1965, 1], [1982, 1.12], [1998, 1.14], [2012, 1.12], [2022, 1], [2035, 1]],
      hiphop: [[1950, 0.7], [1982, 0.85], [1990, 1.06], [1998, 1.26], [2008, 1.3], [2018, 1.2], [2026, 1.06], [2035, 1.04]],
      rnb: [[1950, 0.85], [1962, 1.05], [1972, 1.02], [1992, 1.2], [2004, 1.28], [2014, 1.08], [2024, 1.14], [2035, 1.08]],
      country: [[1950, 1.12], [1962, 1], [1975, 0.95], [1992, 1.08], [2005, 1.02], [2018, 1.18], [2026, 1.22], [2035, 1.12]],
      disco: [[1950, 0.55], [1974, 0.95], [1978, 1.42], [1982, 1.05], [1988, 0.72], [2018, 0.95], [2026, 1.02], [2035, 0.9]],
      grunge: [[1950, 0.55], [1990, 1], [1993, 1.46], [1998, 1.08], [2008, 0.8], [2035, 0.8]],
      trap: [[1950, 0.45], [2012, 0.9], [2018, 1.24], [2025, 1.12], [2035, 1.04]],
      edm: [[1950, 0.45], [1990, 0.75], [2e3, 0.88], [2012, 1.25], [2017, 1.16], [2025, 0.96], [2035, 0.95]],
      soul: [[1950, 0.8], [1962, 1.2], [1973, 1.16], [1985, 0.95], [2035, 0.92]],
      folk: [[1950, 0.9], [1962, 1.28], [1972, 1.08], [1998, 0.86], [2010, 0.96], [2035, 0.9]],
      reggaeton: [[1950, 0.35], [2004, 0.72], [2015, 0.98], [2020, 1.08], [2028, 1], [2035, 0.94]],
      latin: [[1950, 0.7], [1965, 0.85], [1999, 0.96], [2018, 1.04], [2026, 1], [2035, 0.96]],
      synthpop: [[1950, 0.35], [1980, 1.05], [1985, 1.22], [1992, 0.82], [2018, 0.95], [2022, 1.06], [2035, 0.92]],
      kpop: [[1950, 0.35], [2012, 0.82], [2018, 1.04], [2024, 1.12], [2035, 1.02]],
      rockabilly: [[1950, 0.7], [1956, 1.34], [1962, 1.1], [1972, 0.62], [1982, 0.78], [1992, 0.6], [2035, 0.58]],
      swing: [[1950, 1.1], [1956, 0.8], [1962, 0.4], [1998, 0.72], [2004, 0.45], [2035, 0.4]],
      smoothjazz: [[1950, 0.35], [1986, 1], [1994, 1.02], [2004, 0.86], [2035, 0.78]],
      metal: [[1950, 0.35], [1988, 0.9], [1992, 0.98], [2004, 0.86], [2035, 0.82]],
      punk: [[1950, 0.45], [1977, 1.12], [1983, 1.05], [1994, 1.05], [2004, 0.88], [2035, 0.82]],
      altrock: [[1950, 0.45], [1992, 0.98], [1998, 0.95], [2010, 0.88], [2035, 0.88]],
      indie: [[1950, 0.45], [1995, 0.86], [2008, 1.06], [2016, 1], [2035, 0.92]],
      emo: [[1950, 0.25], [2004, 1.05], [2009, 1], [2018, 0.82], [2035, 0.8]],
      americana: [[1950, 0.45], [2e3, 0.9], [2014, 1.12], [2024, 1.15], [2035, 1.06]],
      bluegrass: [[1950, 0.9], [1960, 0.86], [2e3, 0.9], [2016, 1], [2035, 0.94]],
      house: [[1950, 0.35], [1988, 0.86], [1996, 0.94], [2e3, 0.86], [2014, 0.94], [2024, 0.9], [2035, 0.88]],
      gospel: [[1950, 1], [1970, 1.06], [2035, 0.98]],
      jazz: [[1950, 1.05], [1965, 1], [1990, 0.94], [2035, 0.92]],
      blues: [[1950, 1.04], [1970, 1.02], [2035, 0.94]],
      classical: [[1950, 0.86], [1980, 0.84], [2035, 0.82]],
      funk: [[1950, 0.5], [1972, 1.02], [1982, 0.96], [2035, 0.9]],
      reggae: [[1950, 0.3], [1976, 1.02], [1984, 1], [2035, 0.84]],
      jpop: [[1950, 0.45], [2035, 0.55]],
      citypop: [[1950, 0.4], [1985, 0.62], [2035, 0.5]]
    }
  },
  uk: {
    id: "uk",
    name: "\u82F1\u56FD",
    flag: "\u{1F1EC}\u{1F1E7}",
    overview: "\u4E16\u754C\u7B2C\u4E09\u5927\u5531\u7247\u5E02\u573A\u4E4B\u4E00\uFF1A\u6447\u6EDA\u3001\u72EC\u7ACB/\u53E6\u7C7B\u6447\u6EDA\u3001\u5408\u6210\u5668\u6D41\u884C\u3001\u670B\u514B\u3001\u821E\u66F2/\u6D69\u5BA4\u4E0E\u7075\u9B42\u4E50\u662F\u6587\u5316\u5E95\u8272\uFF1B\u6D41\u884C\u5E38\u5E74\u5F3A\u52BF\uFF0C\u563B\u54C8/grime \u5728 2000 \u5E74\u4EE3\u540E\u7834\u5708\uFF0C\u4E61\u6751\u5386\u6765\u504F\u5C0F\u4F17\u3002",
    eras: [
      { from: 1950, to: 1959, label: "1950s", text: "\u4F20\u7EDF\u6D41\u884C\u4E0E\u6447\u6446\u9000\u6F6E\uFF0C\u7F8E\u5F0F Rock & Roll \u4E0E Skiffle \u4F20\u5165\uFF0C\u6447\u6EDA\u4E50\u840C\u82BD\u3002" },
      { from: 1960, to: 1969, label: "1960s", text: "\u82F1\u4F26\u5165\u4FB5\uFF08Beatles / Rolling Stones\uFF09\u8BA9\u82F1\u56FD\u6447\u6EDA\u5E2D\u5377\u5168\u7403\uFF0C\u8282\u594F\u5E03\u9C81\u65AF\u4E0E\u8FF7\u5E7B\u6447\u6EDA\u76DB\u884C\u3002" },
      { from: 1970, to: 1979, label: "1970s", text: "\u534E\u4E3D\u6447\u6EDA\u3001\u670B\u514B\uFF08Sex Pistols\uFF09\u5927\u7206\u53D1\uFF0C\u96F7\u9B3C\u3001\u8FEA\u65AF\u79D1\u4E0E\u7535\u5B50\u5B9E\u9A8C\u5E76\u8D77\u3002" },
      { from: 1980, to: 1989, label: "1980s", text: "\u65B0\u6D6A\u6F6E\u4E0E\u5408\u6210\u5668\u6D41\u884C\uFF08New Order / Depeche Mode\uFF09\u3001\u72EC\u7ACB\u5382\u724C\u4E0E\u9178\u6027\u6D69\u5BA4/\u9510\u821E\u6587\u5316\u5174\u8D77\u3002" },
      { from: 1990, to: 1999, label: "1990s", text: "Britpop \u4E0E\u72EC\u7ACB\u6447\u6EDA\uFF08Oasis / Blur\uFF09\u3001\u7535\u5B50\u821E\u66F2\u4E0E drum & bass \u4E3B\u5BFC\u9752\u5E74\u6587\u5316\u3002" },
      { from: 2e3, to: 2009, label: "2000s", text: "\u72EC\u7ACB\u6447\u6EDA/\u540E\u670B\u514B\u590D\u5174\u4E0E\u6D41\u884C\u5E76\u7ACB\uFF0Cgrime \u4E0E\u82F1\u56FD\u563B\u54C8\u5728\u5730\u4E0B\u6210\u957F\uFF0C\u4E61\u6751\u4F9D\u65E7\u8FB9\u7F18\u3002" },
      { from: 2010, to: 2019, label: "2010s", text: "\u6D41\u884C\u4E0E\u821E\u66F2\u4E3B\u5BFC\u4E3B\u6D41\uFF0C\u82F1\u56FD\u8BF4\u5531/grime \u8FDB\u5165\u4E3B\u6D41\u89C6\u91CE\uFF0C\u5408\u6210\u5668\u6D41\u884C\u56DE\u6F6E\u3002" },
      { from: 2020, to: 2029, label: "2020s", text: "\u6D41\u884C\u3001\u72EC\u7ACB\u6447\u6EDA\u3001\u7535\u5B50\u4E0E\u82F1\u56FD\u8BF4\u5531\u591A\u5143\u5E76\u5B58\uFF1B\u4E61\u6751/ Americana \u4ECD\u5C5E\u5C0F\u4F17\u53E3\u5473\u3002" }
    ],
    base: {
      rock: 1.26,
      indie: 1.26,
      altrock: 1.18,
      pop: 1.18,
      synthpop: 1.16,
      punk: 1.1,
      edm: 1.08,
      house: 1.1,
      soul: 1.04,
      rnb: 1,
      hiphop: 0.98,
      grunge: 0.96,
      metal: 0.92,
      emo: 1,
      reggae: 0.92,
      folk: 0.96,
      blues: 0.88,
      classical: 0.88,
      jazz: 0.86,
      disco: 0.92,
      funk: 0.9,
      swing: 0.7,
      rockabilly: 0.86,
      americana: 0.84,
      country: 0.72,
      bluegrass: 0.55,
      smoothjazz: 0.74,
      kpop: 0.92,
      jpop: 0.62,
      citypop: 0.62,
      latin: 0.72,
      reggaeton: 0.88,
      trap: 0.92,
      gospel: 0.78
    },
    waves: {
      rock: [[1950, 0.9], [1963, 1.12], [1972, 1.16], [1980, 1.06], [1995, 1.14], [2003, 1.02], [2015, 0.96], [2035, 0.96]],
      indie: [[1950, 0.45], [1990, 1.02], [1995, 1.3], [2002, 1.1], [2012, 1.12], [2022, 1.04], [2035, 1]],
      synthpop: [[1950, 0.45], [1979, 0.98], [1982, 1.34], [1988, 1.16], [1994, 0.86], [2019, 0.98], [2022, 1.18], [2035, 1.08]],
      punk: [[1950, 0.45], [1976, 0.98], [1978, 1.42], [1983, 1.26], [1990, 0.9], [2035, 0.84]],
      pop: [[1950, 0.92], [1965, 1.04], [1982, 1.12], [1997, 1.16], [2012, 1.14], [2035, 1.04]],
      edm: [[1950, 0.35], [1989, 0.98], [1994, 1.24], [2002, 1.08], [2013, 1.22], [2021, 1.06], [2035, 1]],
      house: [[1950, 0.35], [1988, 1.02], [1995, 1.2], [2004, 1.08], [2014, 1.04], [2035, 1]],
      rockabilly: [[1950, 0.6], [1956, 1.22], [1962, 0.9], [1982, 0.8], [2035, 0.6]],
      swing: [[1950, 0.95], [1956, 0.52], [2035, 0.45]],
      grunge: [[1950, 0.45], [1992, 1.08], [1995, 1.1], [2005, 0.82], [2035, 0.8]],
      altrock: [[1950, 0.45], [1992, 1.08], [1998, 1.1], [2010, 0.96], [2035, 0.92]],
      emo: [[1950, 0.25], [2005, 1.12], [2010, 1.02], [2020, 0.88], [2035, 0.86]],
      hiphop: [[1950, 0.45], [1992, 0.92], [2006, 1.08], [2018, 1.16], [2026, 1.06], [2035, 1]],
      trap: [[1950, 0.25], [2014, 0.92], [2019, 1.16], [2035, 1]],
      rnb: [[1950, 0.6], [1970, 0.96], [1998, 1.04], [2008, 1.14], [2020, 1.06], [2035, 1.02]],
      soul: [[1950, 0.6], [1966, 1.22], [1976, 1.08], [2035, 0.96]],
      country: [[1950, 0.72], [2005, 0.8], [2035, 0.72]],
      reggae: [[1950, 0.35], [1975, 1.02], [1982, 1.06], [2035, 0.9]],
      disco: [[1950, 0.35], [1976, 0.96], [1979, 1.16], [1984, 0.92], [2035, 0.86]],
      kpop: [[1950, 0.35], [2012, 0.9], [2022, 1.06], [2035, 0.98]],
      jazz: [[1950, 0.9], [1960, 0.98], [1985, 0.9], [2035, 0.86]],
      classical: [[1950, 0.9], [1995, 0.92], [2035, 0.88]],
      folk: [[1950, 0.8], [1965, 1.12], [1975, 0.98], [2010, 0.98], [2035, 0.94]],
      metal: [[1950, 0.35], [1986, 1], [1992, 1.02], [2035, 0.9]],
      funk: [[1950, 0.45], [1974, 1.08], [2035, 0.9]],
      blues: [[1950, 0.96], [1968, 1.02], [2035, 0.88]]
    }
  },
  europe: {
    id: "europe",
    name: "\u6B27\u6D32\u5927\u9646",
    flag: "\u{1F1EA}\u{1F1FA}",
    overview: "\u5FB7/\u6CD5/\u610F/\u897F/\u5317\u6B27\u7B49\u7EC4\u6210\u7684\u6B27\u6D32\u5927\u9646\uFF1A\u7535\u5B50\u821E\u66F2\u3001\u6D69\u5BA4\u3001\u8FEA\u65AF\u79D1\u4E0E\u5408\u6210\u5668\u6D41\u884C\u662F\u901A\u7528\u8BED\u8A00\uFF0C\u91D1\u5C5E\u4E0E\u53E4\u5178/\u7235\u58EB\u6709\u7A33\u5B9A\u53D7\u4F17\uFF1B\u6D41\u884C\u5E38\u5E74\u5F3A\u52BF\uFF0C2010 \u5E74\u4EE3\u540E K-Pop \u4E0E\u62C9\u4E01/\u96F7\u9B3C\u987F\u660E\u663E\u5347\u6E29\uFF0C\u4E61\u6751\u5386\u6765\u504F\u5C0F\u4F17\u3002",
    eras: [
      { from: 1950, to: 1959, label: "1950s", text: "\u5404\u56FD\u672C\u571F\u6D41\u884C\u3001\u9999\u9882\u4E0E\u7235\u58EB/\u53E4\u5178\u4E3A\u4E3B\uFF0C\u6447\u6446\u4F59\u6E29\u5C1A\u5728\uFF1B\u6D1B\u5361\u6BD4\u91CC\u4F20\u5165\u3002" },
      { from: 1960, to: 1969, label: "1960s", text: "\u6447\u6EDA\u4E0E\u6D41\u884C\u6D6A\u6F6E\uFF08\u6CD5\u56FD y\xE9-y\xE9\u3001\u610F\u5927\u5229/\u5FB7\u56FD\u6D41\u884C\uFF09\u5174\u8D77\uFF0C\u82F1\u7F8E\u6447\u6EDA\u5E2D\u5377\u6B27\u9646\u3002" },
      { from: 1970, to: 1979, label: "1970s", text: "\u8FEA\u65AF\u79D1\u4E0E\u6B27\u9646\u821E\u66F2\uFF08Boney M / ABBA \u6548\u5E94\uFF09\u79F0\u9738\u821E\u6C60\uFF0C\u524D\u536B\u6447\u6EDA\u4E0E\u91D1\u5C5E\u6210\u957F\u3002" },
      { from: 1980, to: 1989, label: "1980s", text: "\u5408\u6210\u5668\u6D41\u884C\u3001Italo Disco \u4E0E\u6B27\u6D32\u91D1\u5C5E\uFF08Iron Maiden / Scorpions\uFF09\u76DB\u884C\u3002" },
      { from: 1990, to: 1999, label: "1990s", text: "Eurodance\u3001\u6D69\u5BA4\u4E0E Trance \u5927\u7206\u53D1\uFF0890 \u5E74\u4EE3\u4E2D\u540E\u671F\u8D77 EDM \u6210\u4E3A\u5927\u9646\u901A\u7528\u8BED\u8A00\uFF09\uFF0C\u91D1\u5C5E\u4ECD\u5F3A\u3002" },
      { from: 2e3, to: 2009, label: "2000s", text: "EDM/\u6D69\u5BA4\u4E3B\u6D41\u5316\uFF0C\u6D41\u884C\u4E0E\u6447\u6EDA\u5E76\u7ACB\uFF0C\u91D1\u5C5E\u5728\u4E1C\u6B27/\u5317\u6B27\u7A33\u56FA\uFF0C\u563B\u54C8\u6E17\u900F\u3002" },
      { from: 2010, to: 2019, label: "2010s", text: "EDM \u5DC5\u5CF0\uFF08Tomorrowland \u4E00\u4EE3\uFF09\uFF0C\u6D69\u5BA4/\u6D41\u884C\u5F3A\u52BF\uFF0C\u62C9\u4E01/\u96F7\u9B3C\u987F\u4E0E K-Pop \u8FDB\u5165\u4E3B\u6D41\u89C6\u91CE\u3002" },
      { from: 2020, to: 2029, label: "2020s", text: "EDM \u4E0E\u6D69\u5BA4\u4ECD\u5F3A\uFF0C\u4F46\u6D41\u884C/\u563B\u54C8/\u62C9\u4E01\u4E0E K-Pop \u5347\u6E29\uFF0C\u53E3\u5473\u66F4\u8D8B\u591A\u5143\u3002" }
    ],
    base: {
      edm: 1.32,
      house: 1.3,
      disco: 1.24,
      synthpop: 1.16,
      pop: 1.16,
      metal: 1.16,
      rock: 0.98,
      classical: 1.02,
      jazz: 1,
      funk: 1,
      latin: 0.94,
      reggaeton: 0.98,
      reggae: 0.94,
      hiphop: 0.9,
      rnb: 0.9,
      trap: 0.86,
      folk: 0.88,
      punk: 0.9,
      grunge: 0.82,
      altrock: 1,
      indie: 1.02,
      emo: 0.88,
      country: 0.56,
      americana: 0.52,
      bluegrass: 0.48,
      rockabilly: 0.62,
      blues: 0.88,
      gospel: 0.66,
      swing: 0.66,
      smoothjazz: 0.8,
      kpop: 1,
      jpop: 0.55,
      citypop: 0.62,
      soul: 0.92
    },
    waves: {
      edm: [[1950, 0.35], [1974, 0.5], [1988, 0.88], [1994, 1.2], [2e3, 1.08], [2012, 1.32], [2018, 1.2], [2024, 1.04], [2035, 0.98]],
      house: [[1950, 0.3], [1986, 0.7], [1992, 1.08], [2002, 1.16], [2010, 1.08], [2016, 1.16], [2024, 1.14], [2035, 1.06]],
      disco: [[1950, 0.4], [1974, 0.9], [1978, 1.5], [1982, 1.1], [1987, 0.8], [2019, 0.94], [2024, 1.04], [2035, 0.9]],
      pop: [[1950, 0.86], [1965, 1], [1982, 1.14], [1998, 1.14], [2012, 1.2], [2022, 1.18], [2035, 1.08]],
      synthpop: [[1950, 0.4], [1978, 0.86], [1982, 1.34], [1988, 1.16], [1994, 0.86], [2035, 0.92]],
      metal: [[1950, 0.3], [1980, 0.82], [1987, 1.36], [1996, 1.24], [2006, 1.04], [2035, 0.98]],
      rock: [[1950, 0.8], [1965, 1.08], [1978, 1.04], [1992, 1.04], [2004, 0.94], [2035, 0.92]],
      punk: [[1950, 0.4], [1978, 1.02], [1985, 0.98], [2035, 0.86]],
      hiphop: [[1950, 0.4], [1998, 0.92], [2008, 1.06], [2018, 1.12], [2028, 1.04], [2035, 1]],
      reggaeton: [[1950, 0.3], [2005, 0.82], [2015, 1.04], [2021, 1.1], [2030, 1.02], [2035, 0.98]],
      latin: [[1950, 0.6], [2e3, 0.94], [2018, 1.04], [2026, 1], [2035, 0.96]],
      trap: [[1950, 0.25], [2015, 0.9], [2020, 0.96], [2035, 0.92]],
      kpop: [[1950, 0.3], [2010, 0.92], [2018, 1.06], [2024, 1.1], [2035, 1.04]],
      classical: [[1950, 1.1], [1970, 1.06], [2e3, 1], [2035, 0.98]],
      jazz: [[1950, 1.02], [1965, 1.04], [1990, 1], [2035, 0.96]],
      rnb: [[1950, 0.6], [1998, 1.02], [2008, 1.08], [2020, 1.02], [2035, 0.98]],
      folk: [[1950, 0.9], [1972, 1.06], [2035, 0.9]],
      rockabilly: [[1950, 0.5], [1958, 1.12], [1965, 0.82], [2035, 0.6]],
      swing: [[1950, 1.06], [1956, 0.86], [1962, 0.5], [2035, 0.45]],
      altrock: [[1950, 0.45], [1995, 1.04], [2008, 1.08], [2035, 0.98]],
      indie: [[1950, 0.45], [1995, 1.02], [2008, 1.08], [2035, 0.98]],
      emo: [[1950, 0.25], [2006, 1.02], [2012, 0.94], [2035, 0.86]],
      blues: [[1950, 1], [1970, 1.02], [2035, 0.9]],
      reggae: [[1950, 0.35], [1979, 1.06], [2035, 0.92]],
      funk: [[1950, 0.45], [1974, 1.1], [2035, 0.94]],
      gospel: [[1950, 0.8], [2035, 0.7]]
    }
  },
  japan: {
    id: "japan",
    name: "\u65E5\u672C",
    flag: "\u{1F1EF}\u{1F1F5}",
    overview: "\u5168\u7403\u7B2C\u4E8C\u5927\u5531\u7247\u5E02\u573A\u3001\u6700\u820D\u5F97\u4E70\u5B9E\u4F53\u7684\u5E02\u573A\uFF1AJ-Pop \u4E0E\u6447\u6EDA\u957F\u671F\u575A\u633A\uFF0C80 \u5E74\u4EE3 City Pop \u4E0E\u5408\u6210\u5668\u6D41\u884C\u5728 2018 \u5E74\u540E\u5168\u7403\u56DE\u6F6E\uFF1B\u7235\u58EB/\u53E4\u5178/\u91D1\u5C5E\u6709\u7A33\u5B9A\u53D7\u4F17\uFF0CK-Pop \u5728 2010 \u5E74\u4EE3\u540E\u5F3A\u52BF\uFF0C\u563B\u54C8/R&B \u6210\u957F\u4E2D\uFF0C\u4E61\u6751\u57FA\u672C\u4E0D\u5403\u9999\u3002",
    eras: [
      { from: 1950, to: 1959, label: "1950s", text: "\u7235\u58EB/\u6447\u6446\u4E0E\u6B4C\u8C23\u66F2\u524D\u8EAB\u4E3A\u4E3B\uFF0C\u53E4\u5178\u4E0E\u84DD\u8C03\u6709\u4E00\u5B9A\u53D7\u4F17\uFF1B\u6D1B\u5361\u6BD4\u91CC\u968F\u6447\u6EDA\u4E50\u4F20\u5165\u3002" },
      { from: 1960, to: 1969, label: "1960s", text: "Group Sounds \u6447\u6EDA\u4E0E\u6C11\u8C23\uFF08\u30D5\u30A9\u30FC\u30AF\uFF09\u5174\u8D77\uFF0C\u7235\u58EB\u5496\u5561\u9986\u6587\u5316\u9F0E\u76DB\u3002" },
      { from: 1970, to: 1979, label: "1970s", text: "\u65B0\u97F3\u4E50\uFF08New Music\uFF09\u3001\u6C11\u8C23\u4E0E\u6447\u6EDA\u6210\u957F\uFF1B\u7235\u58EB/\u878D\u5408\uFF08Fusion\uFF09\u9EC4\u91D1\u671F\u3002" },
      { from: 1980, to: 1989, label: "1980s", text: "City Pop\u3001\u5408\u6210\u5668\u6D41\u884C\u4E0E\u5076\u50CF\u6D41\u884C\uFF08\u677E\u7530\u5723\u5B50/\u4E2D\u68EE\u660E\u83DC\uFF09\u5168\u76DB\uFF0C\u6447\u6EDA\u52BF\u5934\u5F3A\u52B2\u3002" },
      { from: 1990, to: 1999, label: "1990s", text: "J-Rock / J-Pop \u9EC4\u91D1\u671F\uFF08B'z\u3001Mr.Children\u3001\u5B87\u591A\u7530\u5149\uFF09\uFF0C\u89C6\u89C9\u7CFB\u91D1\u5C5E\u5174\u8D77\uFF0CCD \u9500\u91CF\u60CA\u4EBA\u3002" },
      { from: 2e3, to: 2009, label: "2000s", text: "J-Pop \u4E0E\u6447\u6EDA/\u52A8\u753B\u6B4C\u66F2\u4E3B\u6D41\uFF0C\u563B\u54C8\u4E0E R&B \u6210\u957F\uFF0C\u5B9E\u4F53 CD \u4E0E\u591A\u7248\u672C\u5355\u66F2\u76DB\u884C\u3002" },
      { from: 2010, to: 2019, label: "2010s", text: "\u5076\u50CF\u56E2\u4F53\u4E0E K-Pop \u70ED\u6F6E\uFF08TWICE/BTS\uFF09\uFF0CJ-Rock \u7A33\u56FA\uFF1B\u540E\u671F City Pop \u5728\u6D41\u5A92\u4F53\u65F6\u4EE3\u88AB\u5168\u7403\u518D\u53D1\u73B0\u3002" },
      { from: 2020, to: 2029, label: "2020s", text: "J-Pop \u6301\u7EED\u4E3B\u6D41\uFF0CCity Pop \u56DE\u6F6E\uFF082018\u20132024 \u9AD8\u5CF0\uFF09\uFF0C\u52A8\u753B\u6B4C\u66F2\u3001\u6447\u6EDA\u4E0E\u563B\u54C8/R&B \u591A\u5143\u5E76\u8FDB\uFF0CK-Pop \u4ECD\u5F3A\u3002" }
    ],
    base: {
      jpop: 1.46,
      citypop: 1.36,
      rock: 1.26,
      pop: 1.24,
      synthpop: 1.14,
      jazz: 1.14,
      classical: 1.08,
      metal: 1.04,
      edm: 1.02,
      disco: 1,
      funk: 1,
      hiphop: 0.9,
      rnb: 0.94,
      soul: 0.88,
      punk: 0.9,
      folk: 0.82,
      kpop: 1.1,
      altrock: 1.04,
      indie: 1.06,
      emo: 0.9,
      grunge: 0.82,
      house: 0.96,
      country: 0.48,
      americana: 0.48,
      bluegrass: 0.44,
      rockabilly: 0.56,
      reggae: 0.72,
      latin: 0.72,
      reggaeton: 0.78,
      trap: 0.86,
      blues: 0.82,
      gospel: 0.7,
      swing: 0.68,
      smoothjazz: 0.96
    },
    waves: {
      jpop: [[1950, 0.55], [1965, 0.8], [1975, 1.06], [1990, 1.16], [2005, 1.12], [2018, 1.12], [2035, 1.1]],
      citypop: [[1950, 0.35], [1978, 0.6], [1982, 1.24], [1989, 1.28], [1992, 1], [2017, 0.98], [2020, 1.36], [2026, 1.22], [2035, 1.08]],
      rock: [[1950, 0.6], [1968, 0.94], [1985, 1.18], [1995, 1.28], [2005, 1.2], [2015, 1.08], [2035, 1.06]],
      pop: [[1950, 0.9], [1970, 1.02], [1985, 1.14], [1998, 1.2], [2012, 1.12], [2035, 1.1]],
      synthpop: [[1950, 0.3], [1978, 0.84], [1982, 1.28], [1990, 1.36], [2e3, 1.18], [2010, 1.06], [2035, 0.96]],
      jazz: [[1950, 0.9], [1965, 0.96], [1978, 1.26], [1992, 1.18], [2004, 1.04], [2035, 0.98]],
      metal: [[1950, 0.3], [1984, 0.94], [1992, 1.2], [2002, 1.06], [2035, 0.98]],
      classical: [[1950, 1], [1980, 1.08], [2e3, 1.04], [2035, 1]],
      kpop: [[1950, 0.35], [2004, 0.9], [2012, 1.08], [2019, 1.28], [2026, 1.18], [2035, 1.1]],
      hiphop: [[1950, 0.35], [2e3, 0.88], [2014, 1.04], [2022, 1.12], [2035, 1.02]],
      rnb: [[1950, 0.5], [1998, 0.94], [2012, 1.06], [2035, 1]],
      edm: [[1950, 0.3], [1995, 0.9], [2012, 1.08], [2024, 1.06], [2035, 1]],
      disco: [[1950, 0.4], [1976, 0.96], [1979, 1.14], [1984, 1], [2035, 0.9]],
      rockabilly: [[1950, 0.4], [1958, 0.98], [1965, 0.7], [2035, 0.5]],
      swing: [[1950, 0.9], [1958, 0.55], [2035, 0.45]],
      folk: [[1950, 0.84], [1970, 1.06], [2035, 0.86]],
      punk: [[1950, 0.35], [1980, 1], [1995, 0.98], [2035, 0.88]],
      altrock: [[1950, 0.35], [1990, 1.02], [2006, 1.08], [2035, 0.98]],
      indie: [[1950, 0.35], [1998, 1.02], [2012, 1.1], [2035, 1]],
      reggae: [[1950, 0.35], [1980, 0.88], [2035, 0.72]]
    }
  },
  korea: {
    id: "korea",
    name: "\u97E9\u56FD",
    flag: "\u{1F1F0}\u{1F1F7}",
    overview: "K-Pop \u662F\u7EDD\u5BF9\u4E3B\u7EBF\uFF0C2010 \u5E74\u4EE3\u540E\u968F BTS/Blackpink \u5168\u7403\u5316\uFF1B\u563B\u54C8\u3001R&B\u3001EDM/\u6D69\u5BA4\u4E0E\u6292\u60C5\u6D41\u884C\u6784\u6210\u4E3B\u6D41\u57FA\u7840\uFF0C\u72EC\u7ACB/\u57CE\u5E02\u6D41\u884C\u4E0E\u62C9\u4E01/\u96F7\u9B3C\u987F\u5728\u5E74\u8F7B\u542C\u4F17\u4E2D\u6269\u6563\uFF1B\u6447\u6EDA\u66FE\u76DB\u6781\u4E00\u65F6\u4F46 2000 \u5E74\u4EE3\u540E\u8F6C\u5F31\uFF0C\u4E61\u6751\u57FA\u672C\u51B7\u95E8\u3002",
    eras: [
      { from: 1950, to: 1969, label: "1950\u201360s", text: "\u6447\u6446/\u7235\u58EB\u4E0E\u6F14\u6B4C\u5F0F\u6D41\u884C\uFF08Trot\uFF09\u4E3A\u4E3B\uFF0C\u7F8E\u519B\u4FF1\u4E50\u90E8\u4E0E\u897F\u65B9\u6D41\u884C\u5F71\u54CD\u4E0B\u6447\u6EDA\u4E50\u840C\u82BD\u3002" },
      { from: 1970, to: 1979, label: "1970s", text: "\u6447\u6EDA\u4E0E\u6821\u56ED\u6C11\u8C23\uFF08\uD3EC\uD06C\uFF09\u6D41\u884C\uFF0C\u9752\u5E74\u6587\u5316\u62AC\u5934\u3002" },
      { from: 1980, to: 1989, label: "1980s", text: "\u6292\u60C5\u6D41\u884C\u4E0E\u821E\u66F2\u4E3B\u5BFC\uFF0C\u6447\u6EDA\u5E73\u7A33\uFF0C\u6C11\u8C23\u4F59\u6E29\u3002" },
      { from: 1990, to: 1999, label: "1990s", text: "\u5F90\u592A\u5FD7\u4E0E\u5B69\u5B50\u4EEC\u5E26\u8D77\u563B\u54C8/\u65B0\u6770\u514B\u6447\u6446\uFF0C\u7B2C\u4E00\u4EE3\u5076\u50CF\u6D41\u884C\uFF08K-Pop\uFF09\u8BDE\u751F\u3002" },
      { from: 2e3, to: 2009, label: "2000s", text: "\u5076\u50CF\u6D41\u884C\u6269\u5F20\uFF0CR&B/\u563B\u54C8\u8D70\u5F3A\uFF0CK-Pop \u5F00\u59CB\u8D70\u5411\u4E9A\u6D32\uFF1B\u6447\u6EDA\u8F6C\u5F31\u3002" },
      { from: 2010, to: 2019, label: "2010s", text: "K-Pop \u5168\u7403\u5316\uFF08BTS/Blackpink\uFF09\uFF0CEDM/\u6D69\u5BA4\u4E0E\u563B\u54C8/R&B \u5F3A\u52BF\uFF0CR&B \u6292\u60C5\u4E3B\u6D41\u3002" },
      { from: 2020, to: 2029, label: "2020s", text: "K-Pop \u4E0E\u563B\u54C8/R&B \u4E3B\u5BFC\uFF0CEDM/\u6D69\u5BA4\u3001\u57CE\u5E02\u6D41\u884C/\u72EC\u7ACB\u6447\u6EDA\u4E0E\u62C9\u4E01/\u96F7\u9B3C\u987F\u5728\u5E74\u8F7B\u542C\u4F17\u4E2D\u6269\u6563\uFF1B\u4E61\u6751\u4ECD\u51B7\u95E8\u3002" }
    ],
    base: {
      kpop: 1.68,
      pop: 1.3,
      rnb: 1.16,
      hiphop: 1.14,
      edm: 1.08,
      house: 1.04,
      trap: 1.06,
      soul: 0.98,
      disco: 0.94,
      funk: 0.92,
      rock: 0.8,
      metal: 0.66,
      punk: 0.64,
      altrock: 0.84,
      indie: 1.04,
      synthpop: 1,
      grunge: 0.6,
      folk: 0.72,
      country: 0.4,
      americana: 0.38,
      bluegrass: 0.35,
      rockabilly: 0.35,
      reggae: 0.62,
      latin: 0.78,
      reggaeton: 0.92,
      jazz: 0.86,
      classical: 0.94,
      blues: 0.7,
      gospel: 0.86,
      swing: 0.5,
      smoothjazz: 0.88,
      emo: 0.82,
      jpop: 0.76,
      citypop: 0.86
    },
    waves: {
      kpop: [[1950, 0.25], [1992, 0.6], [1998, 1], [2006, 1.1], [2012, 1.24], [2019, 1.26], [2026, 1.2], [2035, 1.14]],
      pop: [[1950, 0.92], [1970, 0.9], [1985, 1.02], [1998, 1.16], [2012, 1.12], [2035, 1.08]],
      rnb: [[1950, 0.4], [1994, 0.82], [2004, 1.16], [2014, 1.24], [2024, 1.14], [2035, 1.08]],
      hiphop: [[1950, 0.3], [1996, 0.84], [2006, 1.12], [2015, 1.32], [2024, 1.24], [2035, 1.12]],
      trap: [[1950, 0.25], [2014, 0.96], [2019, 1.12], [2035, 1.04]],
      edm: [[1950, 0.25], [2008, 0.84], [2015, 1.26], [2022, 1.14], [2035, 1.06]],
      house: [[1950, 0.25], [2008, 0.98], [2016, 1.16], [2035, 1.04]],
      rock: [[1950, 0.5], [1975, 1.92], [1986, 1.3], [1998, 0.88], [2008, 0.68], [2035, 0.68]],
      metal: [[1950, 0.3], [1990, 0.84], [2e3, 0.74], [2035, 0.66]],
      classical: [[1950, 0.9], [1995, 0.94], [2035, 0.92]],
      folk: [[1950, 0.78], [1972, 1.3], [1984, 1.28], [1995, 0.86], [2035, 0.74]],
      jpop: [[1950, 0.5], [1985, 0.9], [1998, 0.72], [2035, 0.76]],
      citypop: [[1950, 0.3], [1985, 0.85], [1992, 0.8], [2019, 0.95], [2035, 0.88]],
      indie: [[1950, 0.3], [1998, 0.9], [2008, 1.08], [2018, 1.12], [2035, 1.04]],
      reggaeton: [[1950, 0.3], [2015, 0.86], [2022, 1.02], [2035, 0.96]],
      latin: [[1950, 0.5], [2016, 0.88], [2035, 0.84]],
      country: [[1950, 0.5], [2e3, 0.42], [2035, 0.4]],
      disco: [[1950, 0.45], [1980, 1.04], [2035, 0.94]],
      synthpop: [[1950, 0.35], [1985, 1], [2012, 1], [2035, 0.98]],
      gospel: [[1950, 0.86], [2e3, 0.92], [2035, 0.86]]
    }
  },
  latam: {
    id: "latam",
    name: "\u62C9\u4E01\u7F8E\u6D32",
    flag: "\u{1F30E}",
    overview: "\u62C9\u4E01\u4E0E\u96F7\u9B3C\u987F\u7684\u7EDD\u5BF9\u4E3B\u573A\uFF1A\u62C9\u4E01\u6D41\u884C/\u821E\u66F2\u4E0E\u96F7\u9B3C\u987F\uFF082010 \u5E74\u4EE3\u540E\u5168\u7403\u7206\u53D1\uFF09\u957F\u671F\u9738\u699C\uFF0C\u96F7\u9B3C\u3001\u6447\u6EDA en espa\xF1ol\u3001\u6D41\u884C\u3001\u8FEA\u65AF\u79D1\u4E0E EDM \u5404\u6709\u57FA\u672C\u76D8\uFF1B2016 \u5E74\u540E\u62C9\u4E01\u9677\u9631\u5D1B\u8D77\uFF0C\u4E61\u6751\u4E0E\u7F8E\u5F0F\u6C11\u8C23\u51E0\u4E4E\u65E0\u4EBA\u95EE\u6D25\u3002",
    eras: [
      { from: 1950, to: 1959, label: "1950s", text: "\u62C9\u7F8E\u6C11\u8C23/\u6CE2\u83B1\u7F57/\u66FC\u6CE2\u7B49\u672C\u571F\u821E\u66F2\u4E0E\u6D41\u884C\u4E3B\u5BFC\uFF0C\u6447\u6446\u4F59\u6E29\uFF0C\u6D1B\u5361\u6BD4\u91CC\u4F20\u5165\u3002" },
      { from: 1960, to: 1969, label: "1960s", text: "\u62C9\u4E01\u6D41\u884C\u4E0E\u6447\u6EDA\uFF08\u82F1\u4F26\u5165\u4FB5\u6548\u5E94\uFF09\u5174\u8D77\uFF0C\u65B0\u6B4C\u8FD0\u52A8\u4E0E\u6C11\u8C23\u624E\u6839\u3002" },
      { from: 1970, to: 1979, label: "1970s", text: "\u8FEA\u65AF\u79D1\u4E0E\u52A0\u52D2\u6BD4\u96F7\u9B3C\u6D6A\u6F6E\uFF081978\u201382 \u9AD8\u5CF0\uFF09\u5E76\u8FDB\uFF0C\u62C9\u7F8E\u6C11\u8C23\u4E0E\u6447\u6EDA\u6210\u957F\u3002" },
      { from: 1980, to: 1989, label: "1980s", text: "Rock en espa\xF1ol \u4E0E\u5408\u6210\u5668\u6D41\u884C\u5174\u8D77\uFF0C\u96F7\u9B3C\uFF08reggae en espa\xF1ol\uFF09\u5E7F\u6CDB\u4F20\u64AD\u3002" },
      { from: 1990, to: 1999, label: "1990s", text: "\u62C9\u4E01\u6D41\u884C\uFF08Latin Pop\uFF09\u84C4\u529B\uFF0C\u6447\u6EDA\u4E0E\u96F7\u9B3C\u5E76\u8FDB\uFF0C\u821E\u66F2\u4E0E\u6D41\u884C\u878D\u5408\u3002" },
      { from: 2e3, to: 2009, label: "2000s", text: "Reggaet\xF3n \u5174\u8D77\uFF08Daddy Yankee \u7B49\uFF09\uFF0C\u62C9\u4E01\u6D41\u884C\u4E0E Rock en espa\xF1ol \u5F3A\u52BF\u3002" },
      { from: 2010, to: 2019, label: "2010s", text: "\u62C9\u4E01/Reggaet\xF3n \u5168\u7403\u5927\u7206\u53D1\uFF08Despacito\u3001Bad Bunny\uFF09\uFF0CEDM \u4E0E\u62C9\u4E01\u9677\u9631\uFF082016+\uFF09\u5D1B\u8D77\u3002" },
      { from: 2020, to: 2029, label: "2020s", text: "Reggaet\xF3n / Latin \u7EDD\u5BF9\u4E3B\u5BFC\uFF0C\u62C9\u4E01\u9677\u9631\u3001\u6D41\u884C\u3001\u6447\u6EDA\u4E0E\u7535\u5B50\u591A\u5143\u5E76\u5B58\uFF0C\u4E61\u6751\u51E0\u4E4E\u65E0\u4EBA\u95EE\u6D25\u3002" }
    ],
    base: {
      latin: 1.56,
      reggaeton: 1.62,
      reggae: 1.1,
      pop: 1.08,
      disco: 1,
      edm: 1.02,
      rock: 0.96,
      hiphop: 0.88,
      trap: 0.98,
      rnb: 0.86,
      funk: 0.9,
      soul: 0.84,
      synthpop: 0.9,
      folk: 0.86,
      country: 0.48,
      americana: 0.44,
      bluegrass: 0.4,
      rockabilly: 0.58,
      blues: 0.76,
      jazz: 0.82,
      classical: 0.82,
      gospel: 0.86,
      swing: 0.62,
      smoothjazz: 0.82,
      kpop: 0.96,
      jpop: 0.72,
      citypop: 0.56,
      house: 1,
      punk: 0.8,
      metal: 0.86,
      grunge: 0.74,
      altrock: 0.9,
      indie: 0.92,
      emo: 0.84
    },
    waves: {
      latin: [[1950, 1], [1970, 1.02], [1999, 1.14], [2010, 1.08], [2018, 1.18], [2026, 1.16], [2035, 1.1]],
      reggaeton: [[1950, 0.18], [2004, 1.04], [2010, 1.1], [2016, 1.2], [2020, 1.36], [2028, 1.26], [2035, 1.16]],
      reggae: [[1950, 0.4], [1974, 1.1], [1979, 1.95], [1992, 1.2], [2004, 0.98], [2035, 0.92]],
      rock: [[1950, 0.7], [1980, 0.95], [1988, 1.3], [1993, 1.72], [2e3, 1.45], [2008, 1.05], [2035, 0.9]],
      pop: [[1950, 0.9], [1980, 1.06], [1998, 1.12], [2012, 1.12], [2035, 1.06]],
      disco: [[1950, 0.3], [1976, 1], [1979, 1.62], [1985, 0.86], [2019, 0.92], [2024, 1], [2035, 0.9]],
      edm: [[1950, 0.25], [2008, 0.86], [2016, 1.18], [2024, 1.06], [2035, 1]],
      trap: [[1950, 0.2], [2015, 0.92], [2019, 1.18], [2028, 1.14], [2035, 1.06]],
      folk: [[1950, 0.9], [1970, 1.16], [1982, 1.08], [1995, 0.94], [2035, 0.88]],
      hiphop: [[1950, 0.3], [2004, 0.9], [2014, 1.04], [2035, 1]],
      synthpop: [[1950, 0.3], [1982, 0.98], [1988, 1.04], [1993, 0.86], [2035, 0.86]],
      rnb: [[1950, 0.5], [2e3, 0.96], [2012, 1.06], [2035, 0.96]],
      kpop: [[1950, 0.3], [2012, 0.92], [2020, 1.08], [2035, 1]],
      house: [[1950, 0.25], [1995, 0.94], [2004, 1.04], [2016, 1.06], [2035, 1]],
      metal: [[1950, 0.3], [1990, 0.98], [2e3, 0.96], [2035, 0.86]],
      punk: [[1950, 0.3], [1985, 0.9], [1995, 0.9], [2035, 0.8]],
      altrock: [[1950, 0.3], [1992, 0.98], [2002, 1.02], [2035, 0.9]],
      indie: [[1950, 0.3], [2002, 0.98], [2012, 1.06], [2035, 0.98]],
      emo: [[1950, 0.25], [2005, 0.96], [2012, 0.94], [2035, 0.86]],
      rockabilly: [[1950, 0.5], [1958, 1], [1965, 0.7], [2035, 0.55]],
      swing: [[1950, 1], [1956, 0.78], [1962, 0.46], [2035, 0.42]],
      soul: [[1950, 0.5], [1968, 1], [1976, 0.96], [2035, 0.86]],
      jazz: [[1950, 0.9], [1960, 0.96], [2035, 0.86]],
      gospel: [[1950, 0.82], [2035, 0.8]]
    }
  },
  anz: {
    id: "anz",
    name: "\u6FB3\u65B0\u4E0E\u5176\u4ED6\u82F1\u8BED\u5E02\u573A",
    flag: "\u{1F30F}",
    overview: "\u6FB3\u5927\u5229\u4E9A\u3001\u65B0\u897F\u5170\u7B49\u82F1\u8BED\u5E02\u573A\uFF1A\u53E3\u5473\u63A5\u8FD1\u82F1\u7F8E\u4E3B\u6D41\uFF0C\u6447\u6EDA/\u72EC\u7ACB\u6447\u6EDA\u4E0E\u53E6\u7C7B\u6447\u6EDA\u662F\u6587\u5316\u5E95\u8272\uFF0C\u4E61\u6751/Americana \u6709\u7A33\u5B9A\u57FA\u672C\u76D8\uFF0C\u6D41\u884C\u3001EDM\u3001\u563B\u54C8\u4E0E R&B \u5404\u5360\u4E00\u5E2D\uFF1B\u89C4\u6A21\u4E0D\u5927\u4F46\u7A33\u5B9A\uFF0C\u662F\u82F1\u8BED\u827A\u4EBA\u5DE1\u6F14\u4E0E\u51FA\u53E3\u7684\u987A\u8DEF\u7AD9\u3002",
    eras: [
      { from: 1950, to: 1959, label: "1950s", text: "\u4E61\u6751\u4E0E Rock & Roll / \u6D1B\u5361\u6BD4\u91CC\u6D41\u884C\uFF0C\u4F20\u7EDF\u6D41\u884C\u4E0E\u6447\u6446\u4F59\u6E29\u3002" },
      { from: 1960, to: 1969, label: "1960s", text: "\u6447\u6EDA\u4E0E\u6C11\u8C23\u76DB\u884C\uFF0C\u672C\u5730\u6447\u6EDA\u4E50\u961F\u5D2D\u9732\u5934\u89D2\uFF08Easybeats \u7B49\uFF09\u3002" },
      { from: 1970, to: 1979, label: "1970s", text: "Pub Rock \u4E0E\u786C\u6447\u6EDA\uFF08AC/DC\uFF09\u5D1B\u8D77\uFF0C\u8FEA\u65AF\u79D1\u4E0E\u4E61\u6751\u5E76\u884C\u3002" },
      { from: 1980, to: 1989, label: "1980s", text: "\u5408\u6210\u5668\u6D41\u884C\u3001\u6447\u6EDA\u4E0E\u672C\u571F Pub Rock \u6D3B\u8DC3\uFF0C\u72EC\u7ACB\u97F3\u4E50\u4E0E\u6821\u56ED\u7535\u53F0\u6587\u5316\u840C\u82BD\u3002" },
      { from: 1990, to: 1999, label: "1990s", text: "\u6CB9\u6E0D/\u53E6\u7C7B\u6447\u6EDA\u4E0E\u72EC\u7ACB\u6447\u6EDA\uFF08Silverchair\u3001INXS \u4F59\u6CE2\uFF09\uFF0C\u7535\u5B50/\u821E\u66F2\u8D77\u6B65\u3002" },
      { from: 2e3, to: 2009, label: "2000s", text: "\u72EC\u7ACB\u6447\u6EDA\u4E0E\u53E6\u7C7B\u6447\u6EDA\uFF08Wolfmother \u7B49\uFF09\u3001\u6D41\u884C\u4E0E\u4E61\u6751\u7A33\u5B9A\uFF0CEDM \u8FDB\u5165\u3002" },
      { from: 2010, to: 2019, label: "2010s", text: "\u72EC\u7ACB/\u53E6\u7C7B\u6447\u6EDA\uFF08Tame Impala \u7B49\uFF09\u3001EDM \u4E0E\u6D41\u884C\u5E76\u7ACB\uFF0C\u4E61\u6751\u4E0E\u563B\u54C8\u5347\u6E29\u3002" },
      { from: 2020, to: 2029, label: "2020s", text: "\u6447\u6EDA/\u72EC\u7ACB/\u4E61\u6751/EDM/\u6D41\u884C\u591A\u5143\u5E76\u5B58\uFF0C\u563B\u54C8\u3001K-Pop \u4E0E\u62C9\u4E01\u6E29\u548C\u589E\u957F\u3002" }
    ],
    base: {
      rock: 1.22,
      country: 1.16,
      indie: 1.16,
      altrock: 1.14,
      pop: 1.1,
      americana: 1.06,
      edm: 1.04,
      house: 1.02,
      synthpop: 1,
      hiphop: 0.98,
      rnb: 0.96,
      soul: 0.94,
      folk: 1,
      blues: 0.98,
      grunge: 0.98,
      punk: 1,
      metal: 0.94,
      emo: 1,
      reggae: 0.92,
      latin: 0.8,
      reggaeton: 0.86,
      trap: 0.94,
      rockabilly: 0.96,
      bluegrass: 0.82,
      jazz: 0.86,
      classical: 0.86,
      gospel: 0.76,
      swing: 0.64,
      smoothjazz: 0.78,
      kpop: 1,
      jpop: 0.58,
      citypop: 0.56,
      disco: 0.88,
      funk: 0.9
    },
    waves: {
      rock: [[1950, 0.94], [1968, 1.08], [1988, 1.16], [1998, 1.16], [2012, 1.12], [2020, 1.04], [2035, 0.98]],
      country: [[1950, 1], [1975, 1.04], [1998, 1.02], [2012, 1.16], [2022, 1.18], [2035, 1.08]],
      pop: [[1950, 0.9], [1995, 1.02], [2012, 1.18], [2020, 1.06], [2035, 1]],
      indie: [[1950, 0.3], [1995, 0.92], [2006, 1.22], [2016, 1.26], [2026, 1.06], [2035, 1]],
      altrock: [[1950, 0.35], [1992, 1.06], [1998, 1.16], [2010, 1.04], [2035, 0.98]],
      edm: [[1950, 0.22], [2008, 0.9], [2014, 1.26], [2020, 1.12], [2024, 1.02], [2035, 0.98]],
      grunge: [[1950, 0.3], [1991, 1.04], [1995, 1.14], [2035, 0.9]],
      rockabilly: [[1950, 0.55], [1956, 1.18], [1962, 0.92], [2035, 0.66]],
      swing: [[1950, 0.95], [1958, 0.5], [2035, 0.42]],
      folk: [[1950, 0.9], [1965, 1.1], [2035, 0.96]],
      blues: [[1950, 1], [1970, 1.04], [2035, 0.94]],
      synthpop: [[1950, 0.22], [1982, 1.04], [1988, 1.08], [1994, 0.88], [2020, 0.96], [2035, 0.9]],
      hiphop: [[1950, 0.25], [1995, 0.88], [2008, 1.02], [2016, 1.22], [2026, 1.02], [2035, 0.96]],
      trap: [[1950, 0.2], [2014, 0.9], [2020, 1.04], [2035, 0.96]],
      rnb: [[1950, 0.5], [2004, 0.98], [2014, 1.08], [2035, 0.98]],
      house: [[1950, 0.22], [1994, 0.96], [2004, 1.04], [2016, 1.06], [2035, 1]],
      emo: [[1950, 0.22], [2005, 1.08], [2012, 0.98], [2035, 0.88]],
      metal: [[1950, 0.3], [1988, 0.98], [1995, 1.02], [2035, 0.92]],
      punk: [[1950, 0.32], [1978, 1.06], [1994, 1.06], [2035, 0.92]],
      reggae: [[1950, 0.28], [1978, 1.02], [1990, 1.02], [2035, 0.9]],
      kpop: [[1950, 0.25], [2012, 0.9], [2022, 1.06], [2035, 0.96]],
      disco: [[1950, 0.28], [1977, 1.02], [1983, 0.88], [2035, 0.84]],
      americana: [[1950, 0.6], [2010, 1.04], [2022, 1.08], [2035, 1.04]],
      soul: [[1950, 0.6], [1968, 1.06], [2035, 0.94]],
      jazz: [[1950, 0.9], [1960, 0.96], [2035, 0.86]],
      classical: [[1950, 0.9], [2035, 0.86]],
      gospel: [[1950, 0.8], [2035, 0.74]],
      latin: [[1950, 0.5], [2018, 0.92], [2035, 0.84]],
      reggaeton: [[1950, 0.2], [2016, 0.9], [2024, 0.94], [2035, 0.88]],
      funk: [[1950, 0.45], [1974, 1.04], [2035, 0.9]]
    }
  }
};
function getRegionPalateDef(regionId) {
  return DEFS[regionId];
}
function cycleFactor(regionIdx, genreIdx, year) {
  const t = year - 1950;
  const p = regionIdx * 1.71 + genreIdx * 2.13;
  const period1 = 17 + genreIdx % 5 * 4;
  const period2 = 8 + genreIdx % 4 * 3;
  return 1 + 0.085 * Math.sin(2 * Math.PI * t / period1 + p) + 0.045 * Math.sin(2 * Math.PI * t / period2 + p * 1.9);
}
var TASTE_CACHE = /* @__PURE__ */ new Map();
var RANKING_CACHE = /* @__PURE__ */ new Map();
function palateTaste(regionId, genre, year) {
  const key = `${regionId}:${genre}:${year}`;
  const hit = TASTE_CACHE.get(key);
  if (hit !== void 0) return hit;
  const def = DEFS[regionId];
  if (!def) return DEFAULT_BASE;
  const rIdx = PALATE_MARKET_IDS.indexOf(regionId);
  const gIdx = ALL_GENRE_IDS.indexOf(genre);
  const cyc = cycleFactor(Math.max(0, rIdx), Math.max(0, gIdx), year);
  const wave = def.waves[genre] ? evalCurve(def.waves[genre], year) : 1;
  let t;
  if (regionId === "us") {
    const fit = genreFit(genre, year);
    t = (0.76 + (fit - 0.62) * 1.85) * wave * cyc;
  } else {
    const base = def.base[genre] ?? DEFAULT_BASE;
    t = base * wave * cyc;
  }
  const val = Math.round(Math.min(1.9, Math.max(0.3, t)) * 1e3) / 1e3;
  if (TASTE_CACHE.size > 24e3) TASTE_CACHE.clear();
  TASTE_CACHE.set(key, val);
  return val;
}
function palateScore(regionId, genre, year) {
  const t = palateTaste(regionId, genre, year);
  return Math.min(99, Math.max(4, Math.round(12 + (t - 0.3) * 60)));
}
function tasteTierOf(rank, taste) {
  if (rank <= 3) return "\u6700\u7231";
  if (taste >= 1.15) return "\u70ED\u95E8";
  if (taste >= 0.85) return "\u4E3B\u6D41";
  if (taste >= 0.6) return "\u5C0F\u4F17";
  return "\u51B7\u95E8";
}
function regionGenreRanking(regionId, year) {
  const cacheKey = `${regionId}:${year}`;
  const cached = RANKING_CACHE.get(cacheKey);
  if (cached) return cached;
  const genres = ALL_GENRE_IDS.filter((g) => genreAvailable(g, year));
  const rankedNow = genres.map((g) => ({ g, taste: palateTaste(regionId, g, year) })).sort((a, b) => b.taste - a.taste || a.g.localeCompare(b.g));
  const prevList = ALL_GENRE_IDS.filter((g) => genreAvailable(g, year - 1)).map((g) => ({ g, taste: palateTaste(regionId, g, year - 1) })).sort((a, b) => b.taste - a.taste || a.g.localeCompare(b.g));
  const nextList = ALL_GENRE_IDS.filter((g) => genreAvailable(g, year + 1)).map((g) => ({ g, taste: palateTaste(regionId, g, year + 1) })).sort((a, b) => b.taste - a.taste || a.g.localeCompare(b.g));
  const prevRankOf = /* @__PURE__ */ new Map();
  prevList.forEach((x, i) => prevRankOf.set(x.g, i + 1));
  const nextRankOf = /* @__PURE__ */ new Map();
  nextList.forEach((x, i) => nextRankOf.set(x.g, i + 1));
  const nextTasteOf = /* @__PURE__ */ new Map();
  nextList.forEach((x) => nextTasteOf.set(x.g, x.taste));
  const prevTasteOf = /* @__PURE__ */ new Map();
  prevList.forEach((x) => prevTasteOf.set(x.g, x.taste));
  const out = rankedNow.map((x, i) => {
    const score = palateScore(regionId, x.g, year);
    const prevTaste = prevTasteOf.get(x.g) ?? x.taste;
    const prevScore = Math.min(99, Math.max(4, Math.round(12 + (prevTaste - 0.3) * 60)));
    const nextTaste = nextTasteOf.get(x.g) ?? x.taste;
    const nextScore = Math.min(99, Math.max(4, Math.round(12 + (nextTaste - 0.3) * 60)));
    const delta = score - prevScore;
    const prevRank = prevRankOf.get(x.g) ?? i + 1;
    return {
      rank: i + 1,
      genre: x.g,
      name: GENRE_MAP[x.g]?.name ?? x.g,
      taste: x.taste,
      score,
      tier: tasteTierOf(i + 1, x.taste),
      prevTaste,
      prevScore,
      delta,
      dir: delta >= 1 ? "up" : delta <= -1 ? "down" : "flat",
      prevRank,
      rankChange: prevRank - (i + 1),
      nextTaste,
      nextScore,
      nextRank: nextRankOf.get(x.g) ?? i + 1
    };
  });
  if (RANKING_CACHE.size > 1600) RANKING_CACHE.clear();
  RANKING_CACHE.set(cacheKey, out);
  return out;
}
function regionTasteInfo(regionId, genre, year) {
  const list = regionGenreRanking(regionId, year);
  const hit = list.find((x) => x.genre === genre);
  if (hit) {
    return {
      regionId,
      genre,
      year,
      rank: hit.rank,
      total: list.length,
      taste: hit.taste,
      score: hit.score,
      tier: hit.tier,
      prevTaste: hit.prevTaste,
      delta: hit.delta,
      dir: hit.dir,
      rankChange: hit.rankChange,
      prevRank: hit.prevRank,
      nextScore: hit.nextScore,
      nextRank: hit.nextRank
    };
  }
  const taste = palateTaste(regionId, genre, year);
  const score = palateScore(regionId, genre, year);
  const prevTaste = palateTaste(regionId, genre, year - 1);
  const prevScore = palateScore(regionId, genre, year - 1);
  const nextScore = palateScore(regionId, genre, year + 1);
  const rankAmongAll = (y) => {
    const myT = palateTaste(regionId, genre, y);
    let r = 1;
    for (const g of ALL_GENRE_IDS) {
      if (g === genre) continue;
      if (palateTaste(regionId, g, y) > myT) r++;
    }
    return r;
  };
  const rankAll = rankAmongAll(year);
  const prevRankAll = rankAmongAll(year - 1);
  const nextRankAll = rankAmongAll(year + 1);
  const totalAll = ALL_GENRE_IDS.length;
  return {
    regionId,
    genre,
    year,
    rank: rankAll,
    total: totalAll,
    taste,
    score,
    tier: tasteTierOf(rankAll, taste),
    prevTaste,
    delta: score - prevScore,
    dir: score - prevScore >= 1 ? "up" : score - prevScore <= -1 ? "down" : "flat",
    rankChange: prevRankAll - rankAll,
    prevRank: prevRankAll,
    nextScore,
    nextRank: nextRankAll
  };
}
function genreTasteSeries(regionId, genre, fromYear = 1950, toYear = 2035, step = 5) {
  const out = [];
  for (let y = fromYear; y <= toYear; y += step) {
    out.push({ year: y, taste: palateTaste(regionId, genre, y), score: palateScore(regionId, genre, y) });
  }
  return out;
}
function regionDecadeFavorites(regionId, years, n = 3) {
  return years.map((y) => {
    const list = regionGenreRanking(regionId, y);
    return { year: y, top: list.slice(0, n), cold: list.slice(-n).reverse(), topGenre: list[0]?.genre ?? "pop" };
  });
}

// src/game/eras.ts
var FORMATS = [
  {
    id: "rpm78",
    name: "78 \u8F6C\u866B\u80F6\u5531\u7247",
    short: "78\u8F6C",
    kind: "single",
    from: 1950,
    to: 1958,
    price: [[1950, 0.65], [1958, 0.79]],
    cost: [[1950, 0.2], [1958, 0.24]],
    demand: [[1950, 1], [1954, 0.7], [1957, 0.3], [1958, 0.1]],
    desc: "\u6613\u788E\u7684\u866B\u80F6\u5531\u7247\uFF0C\u6BCF\u9762\u53EA\u80FD\u653E\u4E00\u9996\u6B4C\u300250 \u5E74\u4EE3\u521D\u7684\u5355\u66F2\u4E3B\u529B\uFF0C1958 \u5E74\u540E\u88AB 45 \u8F6C\u53D6\u4EE3\u3002"
  },
  {
    id: "vinyl45",
    name: "45 \u8F6C\u9ED1\u80F6\u5355\u66F2",
    short: "45\u8F6C",
    kind: "single",
    from: 1950,
    to: 1992,
    price: [[1950, 0.75], [1960, 0.98], [1970, 1], [1979, 1.29], [1989, 1.99], [1992, 2.49]],
    cost: [[1950, 0.22], [1970, 0.26], [1985, 0.36], [1992, 0.5]],
    demand: [[1950, 0.5], [1952, 1], [1958, 1.6], [1965, 1.8], [1972, 1.8], [1980, 1.5], [1986, 1], [1990, 0.4], [1992, 0.08]],
    desc: "\u4FBF\u5B9C\u3001\u8F7B\u4FBF\u3001\u97F3\u8D28\u51FA\u8272\uFF0C\u7EDF\u6CBB\u5355\u66F2\u5E02\u573A\u8FD1\u56DB\u5341\u5E74\u7684\u6807\u51C6\u683C\u5F0F\u3002"
  },
  {
    id: "cassingle",
    name: "\u78C1\u5E26\u5355\u66F2",
    short: "\u78C1\u5E26\u5355",
    kind: "single",
    from: 1970,
    to: 2e3,
    price: [[1970, 1.99], [1985, 2.49], [1995, 3.49], [2e3, 3.99]],
    cost: [[1970, 0.5], [1990, 0.65], [2e3, 0.6]],
    demand: [[1970, 0.05], [1978, 0.2], [1985, 0.7], [1989, 1.2], [1992, 1.1], [1996, 0.5], [2e3, 0.08]],
    desc: "\u968F\u8EAB\u542C\u4E00\u4EE3\u7684\u5355\u66F2\u8F7D\u4F53\uFF0C80 \u5E74\u4EE3\u672B\u5230 90 \u5E74\u4EE3\u521D\u9500\u91CF\u60CA\u4EBA\u3002"
  },
  {
    id: "cdsingle",
    name: "CD \u5355\u66F2",
    short: "CD\u5355",
    kind: "single",
    from: 1988,
    to: 2008,
    price: [[1988, 3.99], [1993, 4.99], [2e3, 5.49], [2008, 5.99]],
    cost: [[1988, 1.1], [1995, 0.95], [2008, 0.85]],
    demand: [[1988, 0.15], [1991, 0.9], [1994, 1.5], [1998, 1.4], [2001, 0.8], [2005, 0.3], [2008, 0.08]],
    desc: "\u901A\u5E38\u6536\u5F55\u591A\u9996 B \u9762\u4E0E\u6DF7\u97F3\u7248\u672C\u7684\u201CMaxi Single\u201D\uFF0C\u5355\u4EF7\u9AD8\u3001\u5229\u6DA6\u539A\u3002"
  },
  {
    id: "vinylSingle",
    name: "7 \u5BF8\u5F69\u80F6\u5355\u66F2",
    short: "\u5F69\u80F6\u5355",
    kind: "single",
    from: 2012,
    to: 2060,
    price: [[2012, 8.98], [2020, 11.98], [2030, 13.98]],
    cost: [[2012, 2.2], [2020, 2.8]],
    demand: [[2012, 0.05], [2016, 0.14], [2020, 0.26], [2030, 0.36], [2040, 0.4]],
    desc: "\u5B9E\u4F53\u590D\u5174\u65F6\u4EE3\u7684\u7C89\u4E1D\u6536\u85CF\u54C1\uFF1A\u4EA7\u91CF\u5C0F\u3001\u5355\u4EF7\u9AD8\uFF0C\u8FD8\u80FD\u8BA1\u5165\u5B9E\u9500\u30022020 \u5E74\u4EE3\u540E\u6210\u4E3A\u5355\u66F2\u6700\u4E3B\u8981\u7684\u5B9E\u4F53\u5F62\u6001\u3002"
  },
  {
    id: "digitalSingle",
    name: "\u6570\u5B57\u5355\u66F2\u4E0B\u8F7D",
    short: "\u6570\u5B57\u5355",
    kind: "single",
    from: 2004,
    to: 2060,
    price: [[2004, 1.29], [2040, 1.29]],
    cost: [[2004, 0], [2040, 0]],
    demand: [[2004, 0.3], [2006, 1], [2008, 1.6], [2010, 2], [2012, 2.4], [2014, 1.8], [2016, 1], [2018, 0.5], [2020, 0.26], [2025, 0.12], [2030, 0.06], [2040, 0.04]],
    desc: "iTunes \u65F6\u4EE3\u7684 99 \u7F8E\u5206\u5355\u66F2\uFF0C\u96F6\u5236\u9020\u6210\u672C\uFF0C2005 \u5E74\u8D77\u8BA1\u5165 Hot 100\uFF1B2010 \u5E74\u4EE3\u4E2D\u671F\u540E\u968F\u6D41\u5A92\u4F53\u5D1B\u8D77\u8FC5\u901F\u840E\u7F29\uFF0C\u6210\u4E3A\u6B7B\u5FE0\u8D2D\u4E70/\u51B2\u699C\u7684\u5C0F\u4F17\u6E20\u9053\u3002"
  },
  {
    id: "vinylLP",
    name: "\u9ED1\u80F6\u5531\u7247 LP",
    short: "\u9ED1\u80F6",
    kind: "album",
    from: 1950,
    to: 2060,
    price: [[1950, 3.98], [1956, 4.98], [1970, 5.98], [1980, 8.98], [1990, 11.98], [1995, 12.98], [2009, 19.98], [2015, 24.98], [2025, 29.98], [2040, 32.98]],
    cost: [[1950, 1.2], [1970, 1.8], [1990, 2.5], [2009, 6.5], [2025, 8.5]],
    demand: [[1950, 0.6], [1954, 1.2], [1960, 1.5], [1970, 1.6], [1978, 1.5], [1985, 0.8], [1990, 0.15], [1995, 0.02], [2008, 0], [2010, 0.08], [2015, 0.26], [2020, 0.5], [2025, 0.68], [2030, 0.74], [2040, 0.78]],
    desc: "\u4E94\u5341\u81F3\u516B\u5341\u5E74\u4EE3\u7684\u4E13\u8F91\u4E4B\u738B\u30022010 \u5E74\u4EE3\u540E\u4EE5\u9AD8\u4EF7\u6536\u85CF\u54C1\u8EAB\u4EFD\u590D\u5174\uFF1A2020 \u5E74\u4EE3\u8D77\u9ED1\u80F6\u9500\u91CF\u53CD\u8D85 CD\uFF0C\u6210\u4E3A\u5B9E\u4F53\u4E13\u8F91\u7684\u7EDD\u5BF9\u4E3B\u529B\uFF0C\u5355\u5F20\u5229\u6DA6\u6781\u9AD8\u3002"
  },
  {
    id: "cassetteAlbum",
    name: "\u78C1\u5E26\u4E13\u8F91",
    short: "\u78C1\u5E26",
    kind: "album",
    from: 1964,
    to: 2003,
    price: [[1964, 3.99], [1975, 5.98], [1985, 8.98], [1995, 10.98], [2003, 11.98]],
    cost: [[1964, 1], [1985, 1.3], [1995, 1.4]],
    demand: [[1964, 0.05], [1970, 0.4], [1976, 0.9], [1983, 1.1], [1988, 0.9], [1993, 0.45], [1998, 0.15], [2003, 0.03]],
    desc: "\u8F66\u8F7D\u4E0E\u968F\u8EAB\u542C\u7684\u5BA0\u513F\u300280 \u5E74\u4EE3\u4E00\u5EA6\u662F\u9500\u91CF\u6700\u5927\u7684\u4E13\u8F91\u683C\u5F0F\u3002"
  },
  {
    id: "cdAlbum",
    name: "CD \u4E13\u8F91\uFF08\u542B\u6536\u85CF/\u7279\u5178\u7248\uFF09",
    short: "CD",
    kind: "album",
    from: 1983,
    to: 2060,
    price: [[1983, 13.98], [1990, 14.98], [1998, 16.98], [2005, 14.98], [2012, 12.98], [2018, 11.98], [2025, 14.98], [2035, 16.98]],
    cost: [[1983, 4.5], [1988, 2.8], [1995, 2], [2005, 1.6], [2020, 1.5], [2026, 1.9], [2035, 2.3]],
    demand: [[1983, 0.08], [1986, 0.6], [1989, 1.2], [1994, 1.8], [1999, 2], [2003, 1.9], [2008, 1.3], [2012, 0.85], [2015, 0.42], [2017, 0.25], [2019, 0.11], [2021, 0.06], [2024, 0.045], [2026, 0.038], [2030, 0.032], [2040, 0.028], [2050, 0.025]],
    desc: "\u201CCD \u65F6\u4EE3\u201D\u7684\u7EDD\u5BF9\u4E3B\u89D2\uFF0C90 \u5E74\u4EE3\u5531\u7247\u516C\u53F8\u7684\u5370\u949E\u673A\u30022010 \u5E74\u4EE3\u6D41\u5A92\u4F53\u5D1B\u8D77\u540E\u9500\u91CF\u65AD\u5D16\u4E0B\u8DCC\uFF1B2020 \u5E74\u8D77\u9000\u5C45\u5C0F\u4F17\u6536\u85CF/\u7279\u5178/\u65E5\u672C\u5411\u53D1\u884C\uFF08\u4E0D\u518D\u81EA\u52A8\u63A8\u8350\uFF0C\u9700\u624B\u52A8\u52FE\u9009\uFF0C\u6743\u91CD\u4EC5\u7EA6\u9ED1\u80F6\u7684 1/20\uFF09\u3002"
  },
  {
    id: "cdvd",
    name: "CD+DVD \u89C6\u89C9\u53CC\u789F\u7248",
    short: "CD+DVD",
    kind: "album",
    from: 2003,
    to: 2022,
    price: [[2003, 22.98], [2008, 24.98], [2014, 21.98], [2022, 24.98]],
    cost: [[2003, 6.5], [2010, 5.5], [2022, 5]],
    demand: [[2003, 0.06], [2006, 0.2], [2009, 0.3], [2013, 0.22], [2017, 0.1], [2022, 0.03]],
    desc: "CD \u52A0 DVD\uFF08MV\u3001\u5E55\u540E\u82B1\u7D6E\u3001\u89C6\u89C9\u77ED\u7247\uFF09\uFF1A\u50CF\u78A7\u6602\u4E1D\u540C\u540D\u89C6\u89C9\u5927\u789F\u90A3\u6837\u628A\u4E13\u8F91\u62CD\u6210\u7535\u5F71\u3002\u5355\u4EF7\u4E0E\u5229\u6DA6\u66F4\u9AD8\uFF0C\u9500\u91CF\u66F4\u5403\u827A\u4EBA\u7684\u9B45\u529B\u4E0E\u821E\u53F0\u3002"
  },
  {
    id: "digitalAlbum",
    name: "\u6570\u5B57\u4E13\u8F91\u4E0B\u8F7D",
    short: "\u6570\u4E13",
    kind: "album",
    from: 2005,
    to: 2060,
    price: [[2005, 9.99], [2010, 9.99], [2018, 8.99], [2040, 8.99]],
    cost: [[2005, 0], [2040, 0]],
    demand: [[2005, 0.15], [2007, 0.7], [2010, 1.2], [2013, 1.4], [2016, 1.2], [2019, 0.55], [2022, 0.24], [2026, 0.14], [2030, 0.1], [2040, 0.07]],
    desc: "\u6574\u5F20\u4E0B\u8F7D\u7684\u6570\u5B57\u4E13\u8F91\uFF0C\u65E0\u5236\u9020\u6210\u672C\uFF0C2010 \u5E74\u4EE3\u524D\u671F\u6210\u4E3A\u4E3B\u6D41\uFF1B\u6D41\u5A92\u4F53\u8BA2\u9605\u666E\u53CA\u540E\u540C\u6837\u5927\u5E45\u840E\u7F29\uFF0C\u540E\u671F\u4EC5\u5269\u6B7B\u5FE0\u4E0B\u8F7D\u4E0E\u6570\u5B57\u6536\u85CF\u3002"
  }
];
var FORMAT_MAP = Object.fromEntries(FORMATS.map((f) => [f.id, f]));
var CHANNELS = [
  {
    id: "radio",
    name: "\u7535\u53F0\u63A8\u5E7F",
    icon: "\u{1F4FB}",
    color: "#c0503a",
    costBase: 6e3,
    from: 1950,
    to: 2060,
    strength: [[1950, 0.75], [1958, 0.95], [1965, 1], [1979, 1], [1985, 1], [1990, 1.05], [1998, 1.1], [1999, 1.55], [2004, 1.6], [2005, 1.3], [2012, 1.2], [2013, 1], [2017, 1], [2018, 0.78], [2030, 0.7], [2060, 0.65]],
    namesByEra: [{ from: 1950, name: "\u7535\u53F0\u63A8\u5E7F" }],
    desc: "\u5411\u5168\u56FD\u7535\u53F0 DJ \u4E0E\u8282\u76EE\u4E3B\u7BA1\u5BC4\u9001\u5355\u66F2\u3001\u4E89\u53D6\u52A0\u5165\u64AD\u653E\u5217\u8868\u3002\u7535\u53F0 momentum \u9700\u8981\u6570\u5468\u7D2F\u79EF\uFF0C\u505C\u6295\u540E\u4F1A\u9010\u6E10\u56DE\u843D\u3002",
    descByEra: [{ from: 1999, text: "\u8FD9\u662F\u7535\u53F0\u7684\u9EC4\u91D1\u65F6\u4EE3\uFF1AHot 100 \u7EA6\u56DB\u5206\u4E4B\u4E09\u7684\u70B9\u6570\u6765\u81EA\u7535\u53F0\u3002\u6301\u7EED\u6295\u653E\u6570\u5468\uFF0C\u8BA9\u5355\u66F2\u6162\u6162\u722C\u4E0A\u64AD\u653E\u5217\u8868\uFF0C\u540E\u52B2\u6781\u5F3A\u3002" }, { from: 2005, text: "\u5411\u7535\u53F0\u8282\u76EE\u4E3B\u7BA1\u63A8\u5E7F\u5355\u66F2\u3002\u7535\u53F0 momentum \u9700\u8981\u6570\u5468\u7D2F\u79EF\uFF1B\u5728\u6D41\u5A92\u4F53\u65F6\u4EE3\u5F71\u54CD\u529B\u6709\u6240\u4E0B\u964D\uFF0C\u4F46\u4ECD\u662F\u957F\u7EBF\u70ED\u5355\u7684\u57FA\u77F3\u3002" }],
    effects: { heat: 5, sales: 0.05, radio: 0.95, streams: 0, videoShare: 0, paidShare: 0, fansPct: 2e-3, fame: 0.02, stress: 1, energy: 1, viralChance: 0 }
  },
  {
    id: "press",
    name: "\u6742\u5FD7\u62A5\u7EB8 PR",
    icon: "\u{1F4F0}",
    color: "#6b5b45",
    costBase: 2500,
    from: 1950,
    to: 2060,
    strength: [[1950, 1], [1956, 1.15], [1968, 1.05], [1980, 0.95], [1995, 0.9], [2005, 0.8], [2012, 0.75], [2018, 0.6], [2030, 0.55], [2060, 0.5]],
    namesByEra: [{ from: 1950, name: "\u6742\u5FD7\u62A5\u7EB8 PR" }, { from: 2e3, name: "\u5A92\u4F53\u4E13\u8BBF\u4E0E\u4E50\u8BC4" }],
    desc: "\u5B89\u6392\u4E13\u8BBF\u3001\u4E50\u8BC4\u4E0E\u516B\u5366\u7248\u9762\uFF0C\u5236\u9020\u8BDD\u9898\u3001\u79EF\u7D2F\u70ED\u5EA6\u4E0E\u77E5\u540D\u5EA6\uFF0C\u6210\u672C\u4F4E\u5EC9\u3002",
    effects: { heat: 6, sales: 0.05, radio: 0.02, streams: 0.02, videoShare: 0, paidShare: 0, fansPct: 2e-3, fame: 0.05, stress: 1, energy: 0, viralChance: 0 }
  },
  {
    id: "tv",
    name: "\u7535\u89C6\u7EFC\u827A\u6253\u6B4C",
    icon: "\u{1F4FA}",
    color: "#3c6e91",
    costBase: 9e3,
    from: 1956,
    to: 2060,
    strength: [[1956, 1.2], [1959, 1.5], [1969, 1.35], [1975, 1.1], [1985, 1], [1995, 0.95], [2e3, 1.05], [2008, 1], [2012, 1.1], [2018, 1.05], [2020, 0.95], [2030, 0.9], [2060, 0.85]],
    namesByEra: [{ from: 1956, name: "\u7535\u89C6\u7EFC\u827A\u6253\u6B4C" }, { from: 1965, name: "\u7535\u89C6\u97F3\u4E50\u8282\u76EE" }, { from: 1982, name: "\u6DF1\u591C\u79C0\u4E0E\u97F3\u4E50\u8282\u76EE" }, { from: 2e3, name: "\u8131\u53E3\u79C0\u6253\u6B4C\u73B0\u573A" }, { from: 2012, name: "\u73B0\u573A\u821E\u53F0\u4E0E\u6DF1\u591C\u79C0" }],
    desc: "\u5B89\u6392\u827A\u4EBA\u5728\u5168\u56FD\u7535\u89C6\u8282\u76EE\u4E0A\u73B0\u573A\u6F14\u5531\u3002\u6548\u679C\u4E0E\u827A\u4EBA\u7684\u821E\u53F0\u80FD\u529B\u3001\u4F53\u529B\u76F4\u63A5\u6302\u94A9\uFF0C\u540C\u65F6\u5E26\u6765\u70ED\u5EA6\u3001\u7535\u53F0\u70B9\u64AD\u4E0E\u9500\u91CF\uFF1B\u5F55\u5236\u4F1A\u6D88\u8017\u4F53\u529B\u5E76\u589E\u52A0\u538B\u529B\u3002",
    descByEra: [
      { from: 1956, text: "\u5B89\u6392\u827A\u4EBA\u767B\u4E0A\u5168\u56FD\u7535\u89C6\u7EFC\u827A\u73B0\u573A\u6F14\u5531\u3002\u6548\u679C\u4E0E\u821E\u53F0\u80FD\u529B\u3001\u4F53\u529B\u6302\u94A9\uFF0C\u662F 50\u201360 \u5E74\u4EE3\u4E00\u6218\u6210\u540D\u7684\u6377\u5F84\u3002" },
      { from: 1982, text: "\u5B89\u6392\u827A\u4EBA\u5728\u6DF1\u591C\u79C0\u4E0E\u97F3\u4E50\u8282\u76EE\u73B0\u573A\u8868\u6F14\u3002\u5531\u529F\u8D8A\u7A33\u3001\u4F53\u529B\u8D8A\u8DB3\uFF0C\u70ED\u5EA6\u4E0E\u9500\u91CF\u52A0\u6210\u8D8A\u9AD8\u3002" },
      { from: 2012, text: "\u5B89\u6392\u827A\u4EBA\u5728\u6DF1\u591C\u79C0\u3001\u97F3\u4E50\u5178\u793C\u6216\u76F4\u64AD\u73B0\u573A\u8868\u6F14\u3002\u9AD8\u8D28\u91CF\u821E\u53F0\u7247\u6BB5\u4F1A\u5728\u7F51\u7EDC\u4E0A\u4E8C\u6B21\u4F20\u64AD\uFF0C\u5E26\u6765\u70ED\u5EA6\u3001\u7535\u53F0\u4E0E\u6D41\u5A92\u4F53\u7684\u591A\u91CD\u52A0\u6210\u2014\u2014\u4F46\u5F88\u8017\u4F53\u529B\u3002" }
    ],
    effects: { heat: 7, sales: 0.1, radio: 0.28, streams: 0.06, videoShare: 0.02, paidShare: 0, fansPct: 6e-3, fame: 0.1, stress: 3, energy: 4, viralChance: 0 }
  },
  {
    id: "mv",
    name: "\u97F3\u4E50\u5F55\u5F71\u5E26 MV",
    icon: "\u{1F3AC}",
    color: "#7a4a9e",
    costBase: 12e3,
    from: 1981,
    to: 2060,
    strength: [[1981, 1.3], [1984, 1.45], [1990, 1.1], [1995, 1.05], [2e3, 0.9], [2006, 0.85], [2009, 1], [2011, 1.2], [2015, 1.25], [2018, 1.05], [2025, 1], [2060, 0.95]],
    namesByEra: [{ from: 1981, name: "\u97F3\u4E50\u5F55\u5F71\u5E26 MV" }],
    desc: "\u62CD\u6444\u5E76\u6295\u653E MV\u300280 \u5E74\u4EE3\u5728 MTV \u9AD8\u9891\u8F6E\u64AD\uFF0C\u5E26\u52A8\u7535\u53F0\u4E0E\u9500\u91CF\uFF1B2010 \u5E74\u4EE3\u540E\u6210\u4E3A YouTube \u89C6\u9891\u6D41\u91CF\u7684\u547D\u8109\uFF0C\u76F4\u63A5\u62C9\u9AD8\u89C6\u9891\u64AD\u653E\u5360\u6BD4\u3002",
    descByEra: [
      { from: 1981, text: "\u62CD\u6444\u4E00\u652F\u97F3\u4E50\u5F55\u5F71\u5E26\u9001\u5230 MTV \u8F6E\u64AD\u300280 \u5E74\u4EE3 MTV \u65F6\u4EE3\u6548\u679C\u62D4\u7FA4\uFF0C\u4F1A\u540C\u65F6\u5E26\u52A8\u70ED\u5EA6\u3001\u7535\u53F0\u4E0E\u9500\u91CF\u3002" },
      { from: 2009, text: "\u62CD\u6444\u5B98\u65B9 MV \u6295\u653E\u5230\u7F51\u7EDC\u89C6\u9891\u5E73\u53F0\u30022010 \u5E74\u4EE3\u662F YouTube \u89C6\u9891\u6D41\u91CF\u7684\u547D\u8109\uFF0C\u76F4\u63A5\u62C9\u9AD8\u89C6\u9891\u64AD\u653E\u4E0E\u6574\u4F53\u6D41\u5A92\u4F53\u3002" }
    ],
    effects: { heat: 6, sales: 0.04, radio: 0.06, streams: 0.1, videoShare: 0.22, paidShare: 0, fansPct: 3e-3, fame: 0.05, stress: 1, energy: 2, viralChance: 0 }
  },
  {
    id: "tour",
    name: "\u5DE1\u6F14\u4E0E\u7B7E\u552E",
    icon: "\u{1F3A4}",
    color: "#a5622a",
    costBase: 7e3,
    from: 1950,
    to: 2060,
    strength: [[1950, 0.95], [1960, 1], [1972, 1.15], [1982, 1.05], [1995, 0.95], [2005, 0.9], [2015, 0.95], [2020, 0.85], [2022, 1], [2030, 0.95], [2060, 0.9]],
    namesByEra: [{ from: 1950, name: "\u5DE1\u6F14\u4E0E\u7B7E\u552E" }],
    desc: "\u5728\u5404\u5927\u57CE\u5E02\u5DE1\u6F14\u3001\u4E0A\u7535\u53F0\u76F4\u64AD\u3001\u529E\u5531\u7247\u7B7E\u552E\u4F1A\u3002\u76F4\u63A5\u62C9\u52A8\u7C89\u4E1D\u589E\u957F\u3001\u9500\u91CF\u4E0E\u5168\u56FD\u77E5\u540D\u5EA6\uFF0C\u540C\u65F6\u6D88\u8017\u4F53\u529B\u5E76\u589E\u52A0\u538B\u529B\u3002",
    effects: { heat: 4, sales: 0.08, radio: 0.1, streams: 0.02, videoShare: 0, paidShare: 0, fansPct: 0.012, fame: 0.05, stress: 4, energy: 5, viralChance: 0 }
  },
  {
    id: "billboard",
    name: "\u6237\u5916\u5E7F\u544A\u4E0E\u6D77\u62A5",
    icon: "\u{1FAA7}",
    color: "#b0742c",
    costBase: 4e3,
    from: 1950,
    to: 2060,
    strength: [[1950, 0.9], [1965, 1], [1980, 0.95], [2e3, 0.9], [2010, 0.8], [2020, 0.65], [2030, 0.6], [2060, 0.55]],
    namesByEra: [{ from: 1950, name: "\u6237\u5916\u5E7F\u544A\u4E0E\u6D77\u62A5" }],
    desc: "\u5728\u5531\u7247\u5E97\u3001\u8857\u5934\u4E0E\u4EA4\u901A\u67A2\u7EBD\u94FA\u6EE1\u6D77\u62A5\u4E0E\u5E7F\u544A\u724C\uFF0C\u5FEB\u901F\u5236\u9020\u53D1\u884C\u671F\u70ED\u5EA6\u5E76\u76F4\u63A5\u62C9\u52A8\u9500\u91CF\u3002",
    effects: { heat: 7, sales: 0.06, radio: 0, streams: 0.01, videoShare: 0, paidShare: 0, fansPct: 1e-3, fame: 0.02, stress: 0, energy: 0, viralChance: 0 }
  },
  {
    id: "tvad",
    name: "\u7535\u89C6\u5E7F\u544A",
    icon: "\u{1F4FA}",
    color: "#8a4b2a",
    costBase: 16e3,
    from: 1955,
    to: 2060,
    strength: [[1955, 0.9], [1960, 1.05], [1970, 1.15], [1985, 1.25], [1995, 1.15], [2005, 1], [2012, 0.95], [2018, 0.85], [2025, 0.72], [2040, 0.65]],
    namesByEra: [{ from: 1955, name: "\u7535\u89C6\u5E7F\u544A" }],
    desc: "\u5728\u9EC4\u91D1\u65F6\u6BB5\u6295\u653E 15/30 \u79D2\u7535\u89C6\u5E7F\u544A\uFF1A\u6602\u8D35\uFF0C\u4F46\u80FD\u76F4\u63A5\u62C9\u52A8\u4E13\u8F91\u4E0E\u5355\u66F2\u9500\u91CF\u548C\u70ED\u5EA6\uFF1B11\u201312 \u6708\u8282\u65E5\u9001\u793C\u5B63\u6548\u679C\u989D\u5916 +50%\u3002",
    effects: { heat: 8, sales: 0.15, radio: 0.02, streams: 0.02, videoShare: 0, paidShare: 0, fansPct: 2e-3, fame: 0.04, stress: 0, energy: 0, viralChance: 0 }
  },
  {
    id: "social",
    name: "\u7F51\u7EDC\u793E\u533A\u8425\u9500",
    icon: "\u{1F4BB}",
    color: "#3b78b0",
    costBase: 5e3,
    from: 2005,
    to: 2060,
    strength: [[2005, 1.15], [2008, 1.25], [2012, 1.2], [2015, 1.1], [2018, 0.95], [2030, 0.85], [2060, 0.8]],
    namesByEra: [{ from: 2005, name: "\u7F51\u7EDC\u793E\u533A\u8425\u9500 (MySpace)" }, { from: 2008, name: "\u793E\u4EA4\u5A92\u4F53\u8425\u9500" }, { from: 2015, name: "\u793E\u4EA4\u5E73\u53F0\u5E7F\u544A\u6295\u653E" }],
    desc: "\u5728\u793E\u4EA4\u7F51\u7EDC\u7ECF\u8425\u827A\u4EBA\u8D26\u53F7\u3001\u6295\u653E\u4FE1\u606F\u6D41\u5E7F\u544A\u4E0E\u8BDD\u9898\u70ED\u641C\u3002\u4F4E\u6210\u672C\u62C9\u52A8\u70ED\u5EA6\u3001\u7C89\u4E1D\u589E\u957F\u3001\u6570\u5B57\u9500\u91CF\u4E0E\u6D41\u5A92\u4F53\uFF08\u504F\u4ED8\u8D39\u8BA2\u9605\uFF09\u3002",
    effects: { heat: 6, sales: 0.04, radio: 0.02, streams: 0.1, videoShare: 0, paidShare: 0.03, fansPct: 0.014, fame: 0.05, stress: 1, energy: 0, viralChance: 0 }
  },
  {
    id: "creator",
    name: "YouTuber \u5408\u4F5C\u89C6\u9891",
    icon: "\u{1F92A}",
    color: "#d0453c",
    costBase: 1e4,
    from: 2010,
    to: 2060,
    strength: [[2010, 1.15], [2013, 1.4], [2017, 1.45], [2018, 1.05], [2022, 0.95], [2030, 0.9], [2060, 0.8]],
    namesByEra: [{ from: 2010, name: "YouTuber \u5408\u4F5C\u89C6\u9891" }, { from: 2018, name: "\u7F51\u7EA2\u6076\u641E/\u53CD\u5E94\u89C6\u9891" }],
    desc: "\u4E0E\u5F53\u7EA2\u7F51\u7EA2\u5408\u4F5C\u6076\u641E\u3001\u7FFB\u5531\u3001\u53CD\u5E94\u6216\u6311\u6218\u89C6\u9891\u3002\u5927\u5E45\u62C9\u9AD8\u89C6\u9891\u6D41\u5A92\u4F53\u64AD\u653E\u5360\u6BD4\u4E0E\u70ED\u5EA6\uFF0C\u6BCF\u5468\u90FD\u6709\u673A\u4F1A\u5C0F\u7206\u4E00\u6CE2\uFF1B2013\u20132017 \u5E74 YouTube \u65F6\u4EE3\u6548\u679C\u6700\u4F73\u3002",
    effects: { heat: 7, sales: 0.01, radio: 0, streams: 0.18, videoShare: 0.25, paidShare: 0, fansPct: 8e-3, fame: 0.04, stress: 0, energy: 1, viralChance: 0.025 }
  },
  {
    id: "playlist",
    name: "\u6D41\u5A92\u4F53\u6B4C\u5355 Pitch",
    icon: "\u{1F3A7}",
    color: "#2e8b84",
    costBase: 8e3,
    from: 2013,
    to: 2060,
    strength: [[2013, 1], [2017, 1.1], [2018, 1.3], [2020, 1.5], [2030, 1.4], [2060, 1.3]],
    namesByEra: [{ from: 2013, name: "\u6D41\u5A92\u4F53\u6B4C\u5355 Pitch" }, { from: 2020, name: "\u6D41\u5A92\u4F53\u63A8\u8350\u4F4D\u4E0E\u6B4C\u5355\u91C7\u8D2D" }],
    desc: "\u5411\u6D41\u5A92\u4F53\u5E73\u53F0\u7F16\u8F91\u6295\u9012\u6B4C\u5355\u30022020 \u5E74\u4EE3\u8D77\u53EF\u76F4\u63A5\u4ED8\u8D39\u8D2D\u4E70\u9996\u9875\u63A8\u8350\u4F4D\u3001\u7B97\u6CD5\u52A9\u63A8\u4E0E\u70ED\u95E8\u6B4C\u5355\u6536\u5F55\u2014\u2014\u82B1\u8D39\u4E0D\u83F2\uFF0C\u4F46\u6D41\u5A92\u4F53\u4E0E\u4ED8\u8D39\u64AD\u653E\u5360\u6BD4\u7ACB\u523B\u5927\u6DA8\u3002",
    descByEra: [
      { from: 2013, text: "\u5411\u6D41\u5A92\u4F53\u5E73\u53F0\u7F16\u8F91\u6295\u9012\u65B0\u6B4C\uFF0C\u4E89\u53D6\u8FDB\u5165\u70ED\u95E8\u6B4C\u5355\u3002\u63D0\u5347\u6D41\u5A92\u4F53\u64AD\u653E\u91CF\u4E0E\u4ED8\u8D39\u8BA2\u9605\u64AD\u653E\u5360\u6BD4\u3002" },
      { from: 2020, text: "\u76F4\u63A5\u4ED8\u8D39\u8D2D\u4E70\u6D41\u5A92\u4F53\u5E73\u53F0\u9996\u9875\u63A8\u8350\u4F4D\u3001\u7B97\u6CD5\u52A9\u63A8\u4E0E\u70ED\u95E8\u6B4C\u5355\u3002\u6602\u8D35\uFF0C\u4F46\u5BF9\u6D41\u5A92\u4F53\uFF08\u5C24\u5176\u662F\u4ED8\u8D39\u64AD\u653E\uFF09\u7684\u62C9\u52A8\u7ACB\u7AFF\u89C1\u5F71\u3002" }
    ],
    effects: { heat: 4, sales: 0, radio: 0.02, streams: 0.24, videoShare: 0, paidShare: 0.14, fansPct: 4e-3, fame: 0.02, stress: 0, energy: 0, viralChance: 0 }
  },
  {
    id: "tiktok",
    name: "TikTok \u77ED\u89C6\u9891\u8425\u9500",
    icon: "\u{1F3B5}",
    color: "#111827",
    costBase: 7e3,
    from: 2018,
    to: 2060,
    strength: [[2018, 1.25], [2020, 1.4], [2022, 1.35], [2026, 1.3], [2030, 1.25], [2060, 1.15]],
    namesByEra: [{ from: 2018, name: "TikTok \u77ED\u89C6\u9891\u8425\u9500" }],
    desc: "\u5728 TikTok \u53D1\u8D77\u6311\u6218\u8D5B\u4E0E\u8FBE\u4EBA\u5408\u4F5C\uFF0C\u628A\u526F\u6B4C\u7247\u6BB5\u94FA\u6EE1\u63A8\u8350\u9875\u3002\u6781\u5927\u62C9\u9AD8\u6D41\u5A92\u4F53\u4E0E\u70ED\u5EA6\uFF0C\u4E14\u6BCF\u5468\u90FD\u6709\u6982\u7387\u5F15\u7206\u75C5\u6BD2\u5F0F\u4F20\u64AD\uFF1B\u526F\u6B4C\u8D8A\u6293\u8033\u8D8A\u5BB9\u6613\u7206\u3002",
    effects: { heat: 8, sales: 0.01, radio: 0, streams: 0.2, videoShare: 0.08, paidShare: 0.02, fansPct: 0.012, fame: 0.04, stress: 0, energy: 1, viralChance: 0.05 }
  }
];
var CHANNEL_MAP = Object.fromEntries(CHANNELS.map((c) => [c.id, c]));
var SPECIALS = [
  {
    id: "tv_showcase",
    name: "\u91CD\u78C5\u7535\u89C6\u6253\u6B4C\u821E\u53F0",
    icon: "\u{1F31F}",
    costBase: 15e3,
    from: 1956,
    to: 2060,
    cooldown: 5,
    tag: "\u821E\u53F0",
    strength: [[1956, 1.2], [1959, 1.5], [1969, 1.35], [1980, 1.1], [1995, 0.95], [2005, 1], [2013, 1.1], [2020, 0.95], [2040, 0.9]],
    desc: "\u4E89\u53D6\u5230\u5168\u56FD\u6536\u89C6\u7387\u6700\u9AD8\u7684\u7535\u89C6\u821E\u53F0\u505A\u5B8C\u6574\u8868\u6F14\uFF1A\u7ACB\u523B\u5927\u5E45\u62C9\u9AD8\u70ED\u5EA6\u4E0E\u7535\u53F0 momentum\uFF0C\u5E76\u8BA9\u672C\u5468\u9500\u91CF +25%\u3002\u821E\u53F0\u80FD\u529B\u8D8A\u5F3A\u3001\u4F53\u529B\u8D8A\u8DB3\uFF0C\u52A0\u6210\u8D8A\u9AD8\uFF08\u4E5F\u4F1A\u6D88\u8017\u4F53\u529B\u4E0E\u538B\u529B\uFF09\u3002"
  },
  {
    id: "discount",
    name: "\u5355\u66F2\u6253\u6298\u4FC3\u9500",
    icon: "\u{1F3F7}\uFE0F",
    costBase: 2500,
    from: 1950,
    to: 2012,
    cooldown: 4,
    tag: "\u4FC3\u9500",
    strength: [[1950, 1.25], [1957, 1.3], [1965, 1.15], [1975, 1.05], [1985, 1], [1992, 1.05], [1998, 0.55], [1999, 0.3], [2004, 0.35], [2005, 1.2], [2009, 1.25], [2012, 1.1]],
    desc: "\u5B9E\u4F53\u65F6\u4EE3\uFF1A\u628A\u5355\u66F2\u964D\u4EF7\u3001\u4E70\u4E8C\u9001\u4E00\u3001\u968F\u520A\u9644\u8D60\uFF1B\u4E0B\u8F7D\u65F6\u4EE3\uFF1AiTunes \u9650\u65F6 69 \u7F8E\u5206\u3002\u5F53\u5468\u9500\u91CF\u4E0E\u699C\u5355\u9500\u91CF\u5206\u7ACB\u523B\u5927\u6DA8\uFF08\xD71.25\u20131.4\uFF09\uFF0C\u4F46\u5355\u5F20\u6536\u5165\u53D8\u8584\u5E76\u4F1A\u5C0F\u5E45\u900F\u652F\u540E\u7EED\u9700\u6C42\u30021999\u20132004 \u5B9E\u4F53\u5355\u66F2\u5E02\u573A\u5DF2\u5D29\u76D8\uFF0C\u6548\u679C\u5F88\u5DEE\u3002"
  },
  {
    id: "payola",
    name: "\u7535\u53F0\u6253\u70B9\uFF08Payola\uFF09",
    icon: "\u{1F4BC}",
    costBase: 9e3,
    from: 1950,
    to: 2012,
    cooldown: 5,
    tag: "\u7070\u8272",
    strength: [[1950, 1.15], [1959, 1.35], [1965, 1.2], [1975, 1], [1985, 1], [1995, 1.05], [1999, 1.4], [2004, 1.45], [2005, 1.2], [2009, 1], [2012, 0.85]],
    desc: "\u79C1\u4E0B\u7ED9\u7535\u53F0\u8282\u76EE\u4E3B\u7BA1\u597D\u5904\uFF0C\u8BA9\u6B4C\u66F2\u7ACB\u523B\u8FDB\u5165\u9AD8\u64AD\u653E\u8F6E\u6B21\uFF1A\u7535\u53F0 momentum \u7ACB\u523B +0.26\u3001\u70ED\u5EA6 +6\u3002\u4F46\u8FD9\u662F\u8FDD\u6CD5\u7684\u2014\u2014\u6BCF\u6B21\u7EA6\u6709 22% \u6982\u7387\u88AB\u5A92\u4F53\u66DD\u5149\uFF0C\u9762\u4E34\u989D\u5916\u7F5A\u6B3E\u3001\u70ED\u5EA6\u4E0B\u6ED1\u4E0E\u827A\u4EBA\u538B\u529B\u30021999\u20132004 \u7535\u53F0\u7EDF\u6CBB\u65F6\u4EE3\u6548\u679C\u6700\u4F73\uFF1B2013 \u5E74\u540E\u5DF2\u65E0\u6E20\u9053\u53EF\u7528\u3002"
  },
  {
    id: "dj_dinner",
    name: "\u62DB\u5F85\u7535\u53F0 DJ",
    icon: "\u{1F37D}\uFE0F",
    costBase: 4500,
    from: 1950,
    to: 2060,
    cooldown: 3,
    tag: "\u7535\u53F0",
    strength: [[1950, 1.1], [1959, 1.2], [1969, 1.15], [1980, 1], [1995, 1.05], [2e3, 1.2], [2008, 1.15], [2013, 0.9], [2020, 0.78], [2030, 0.72], [2050, 0.68]],
    desc: "\u8BF7\u7535\u53F0\u8282\u76EE\u4E3B\u7BA1\u4E0E DJ \u5403\u996D\u3001\u770B\u6F14\u51FA\u3001\u9001\u9650\u91CF\u5531\u7247\uFF08\u5408\u6CD5\u516C\u5173\uFF0C\u4E0D\u662F\u8D3F\u8D42\uFF09\u3002\u82B1\u8D39\u4E0D\u5927\uFF1A\u7535\u53F0 momentum +0.09\u3001\u70ED\u5EA6 +3\uFF0C\u5E76\u5728\u672A\u6765 3 \u5468\u5C0F\u5E45\u63D0\u9AD8\u7535\u53F0\u4E3B\u52A8\u52A0\u64AD\u7684\u610F\u613F\uFF08\u6309\u5E74\u4EE3\u6548\u679C\u4E0D\u540C\uFF09\u3002"
  },
  {
    id: "radio_deal",
    name: "\u7535\u53F0\u9996\u5468\u5F3A\u63A8\u5408\u7EA6",
    icon: "\u{1F4E1}",
    costBase: 6e4,
    from: 1995,
    to: 2060,
    cooldown: 8,
    tag: "\u7535\u53F0",
    strength: [[1995, 1], [1999, 1.2], [2004, 1.25], [2006, 1.1], [2010, 1.15], [2014, 1], [2018, 0.85], [2024, 0.78], [2040, 0.72]],
    desc: "\u4E0E\u5927\u578B\u7535\u53F0\u96C6\u56E2\u7B7E\u4E0B\u201C\u9996\u5468\u5F3A\u63A8\u201D\u5408\u7EA6\uFF082010 \u5E74\u4EE3\u5927\u5382\u724C\u4E0E iHeart \u7B49\u7684\u5E38\u89C1\u64CD\u4F5C\uFF09\uFF1A\u7535\u53F0 momentum \u7ACB\u523B +0.5\u3001\u70ED\u5EA6 +8\uFF0C\u9996\u5468\u64AD\u653E\u91CF\u98D9\u5347\u3002\u4F46\u9996\u5468\u8FC7\u540E\u542C\u5929\u7531\u547D\u2014\u2014\u5982\u679C\u542C\u4F17\u4E0D\u4E70\u8D26\u3001\u6CA1\u6709\u5176\u4ED6\u70ED\u5EA6\u652F\u6491\uFF0C\u64AD\u653E\u91CF\u4F1A\u5728\u4E00\u4E24\u5468\u5185\u88AB\u7535\u53F0\u64A4\u4E0B\uFF1B\u53EA\u6709\u771F\u6B63\u53D7\u6B22\u8FCE\u7684\u6B4C\u624D\u80FD\u7559\u4F4F\u8FD9\u6CE2\u70ED\u5EA6\u3002"
  },
  {
    id: "remix",
    name: "\u8BF7\u4EBA Remix",
    icon: "\u{1F39B}\uFE0F",
    costBase: 12e3,
    from: 1978,
    to: 2060,
    cooldown: 6,
    tag: "\u6DF7\u97F3",
    strength: [[1978, 1.35], [1980, 1.25], [1985, 1.05], [1990, 1.15], [1995, 1.35], [2e3, 1.15], [2005, 1.25], [2010, 1.05], [2015, 0.9], [2020, 0.85], [2040, 0.8]],
    desc: "\u8BF7\u77E5\u540D DJ/\u5236\u4F5C\u4EBA\u505A 12 \u5BF8\u52A0\u957F\u6DF7\u97F3\u6216\u591A\u7248\u672C Maxi \u5355\u66F2\uFF1A\u70ED\u5EA6 +9\uFF0C\u672A\u6765 2 \u5468\u9500\u91CF \xD71.2\u20131.35\u3001\u6D41\u5A92\u4F53 \xD71.2\uFF0C\u7535\u53F0 momentum \u5C0F\u5E45\u63D0\u5347\u300270 \u5E74\u4EE3\u672B\u8FEA\u65AF\u79D1\u300190 \u5E74\u4EE3 Maxi \u5355\u66F2\u548C 2000 \u5E74\u4EE3\u821E\u66F2\u6DF7\u97F3\u65F6\u4EE3\u6548\u679C\u6700\u4F73\u3002"
  },
  {
    id: "parody_collab",
    name: "\u7F51\u7EA2\u6076\u641E\u89C6\u9891\u5408\u4F5C",
    icon: "\u{1F923}",
    costBase: 2e4,
    from: 2010,
    to: 2060,
    cooldown: 5,
    tag: "\u89C6\u9891",
    strength: [[2010, 1.1], [2013, 1.3], [2017, 1.35], [2018, 1.05], [2025, 0.95], [2040, 0.9]],
    desc: "\u8BF7\u5F53\u7EA2\u7F51\u7EA2\u4E3A\u4F60\u62CD\u4E00\u652F\u6076\u641E/\u7FFB\u5531\u89C6\u9891\uFF1A\u6709\u673A\u4F1A\u5168\u7F51\u75C5\u6BD2\u4F20\u64AD\uFF08\u6D41\u5A92\u4F53\u8FDE\u7EED\u6570\u5468 1.55\u20132.1 \u500D\u66B4\u6DA8 + \u70ED\u5EA6\u98D9\u5347\uFF09\uFF1B\u5373\u4F7F\u6CA1\u7206\u4E5F\u80FD\u5E26\u6765\u5C0F\u5E45\u89C6\u9891\u6D41\u91CF\u30022013\u20132017 \u5E74 YouTube \u65F6\u4EE3\u6210\u529F\u7387\u6700\u9AD8\u3002"
  },
  {
    id: "stream_boost",
    name: "\u6D41\u5A92\u4F53\u6570\u636E\u704C\u6C34",
    icon: "\u{1F916}",
    costBase: 15e3,
    from: 2013,
    to: 2060,
    cooldown: 5,
    tag: "\u7070\u8272",
    strength: [[2013, 1.1], [2016, 1.2], [2018, 1.1], [2020, 1], [2025, 0.95], [2040, 0.9]],
    desc: "\u96C7\u6C34\u519B/\u673A\u5668\u4EBA\u5237\u64AD\u653E\u91CF\uFF0C\u76F4\u63A5\u51B2\u9AD8\u699C\u5355\u6D41\u5A92\u4F53\u5206\uFF1A\u6210\u529F\u65F6\u672A\u6765 3 \u5468\u6D41\u5A92\u4F53 \xD71.45\u3001\u70ED\u5EA6 +8\u3002\u4F46\u7EA6\u6709 26% \u6982\u7387\u88AB\u5E73\u53F0\u5BA1\u8BA1\u53D1\u73B0\uFF08\u91CD\u590D\u4F7F\u7528\u98CE\u9669\u66F4\u9AD8\uFF09\uFF1A\u52A0\u6210\u53EA\u5269\u4E00\u5468\uFF0C\u8FD8\u4F1A\u88AB\u7F5A\u6B3E\u3001\u6263\u56DE\u64AD\u653E\u6536\u5165\u5E76\u8BA9\u70ED\u5EA6\u4E0B\u6ED1\u3002"
  },
  {
    id: "feat_remix",
    name: "Feat. \u5408\u4F5C Remix",
    icon: "\u{1F91D}",
    costBase: 24e3,
    from: 2015,
    to: 2060,
    cooldown: 8,
    tag: "\u6DF7\u97F3",
    strength: [[2015, 1.15], [2017, 1.3], [2019, 1.35], [2022, 1.25], [2026, 1.15], [2040, 1.05]],
    desc: "\u9080\u8BF7\u5F53\u7EA2\u6B4C\u624B\u6216\u8BF4\u5531\u6B4C\u624B\u52A0\u5165\u65B0\u7248\u6DF7\u97F3\uFF0C\u50CF\u201CDespacito Remix\u201D\u4E00\u6837\u628A\u70ED\u5355\u518D\u63A8\u4E00\u8F6E\uFF1A\u70ED\u5EA6 +14\uFF0C\u672A\u6765 3 \u5468\u6D41\u5A92\u4F53 \xD71.35\u20131.5\uFF0C\u9500\u91CF\u5C0F\u5E45\u56DE\u5347\uFF0C\u7535\u53F0 momentum +0.06\u3002\u526F\u6B4C\u8D8A\u6293\u8033\u3001\u6D41\u6D3E\u8D8A\u6D41\u884C\uFF0C\u8D8A\u5BB9\u6613\u8DE8\u5708\u5C42\u5927\u7206\u3002"
  },
  {
    id: "tiktok_challenge",
    name: "TikTok \u6D17\u8111\u6311\u6218",
    icon: "\u{1F57A}",
    costBase: 18e3,
    from: 2018,
    to: 2060,
    cooldown: 4,
    tag: "\u89C6\u9891",
    strength: [[2018, 1.25], [2020, 1.4], [2022, 1.35], [2026, 1.3], [2030, 1.25], [2040, 1.15]],
    desc: "\u8BBE\u8BA1\u4E00\u6BB5\u6613\u6A21\u4EFF\u7684\u526F\u6B4C\u52A8\u4F5C\u53D1\u8D77\u6311\u6218\u8D5B\u3002\u526F\u6B4C\u8D8A\u6293\u8033\uFF08hook \u8D8A\u9AD8\uFF09\u8D8A\u5BB9\u6613\u7206\uFF1A\u7206\u4E86\u6D41\u5A92\u4F53\u8FDE\u7EED 3\u20134 \u5468 1.6\u20132.1 \u500D\u66B4\u6DA8 + \u70ED\u5EA6\u98D9\u5347\uFF1B\u6CA1\u7206\u4E5F\u6709\u4E00\u70B9\u6C34\u82B1\u3002"
  },
  {
    id: "bundle_push",
    name: "\u591A\u7248\u672C\u6346\u7ED1\u5957\u9910",
    icon: "\u{1F4E6}",
    costBase: 16e3,
    from: 2e3,
    to: 2060,
    cooldown: 8,
    tag: "\u4FC3\u9500",
    strength: [[2e3, 0.7], [2008, 1], [2012, 1.25], [2016, 1.35], [2020, 1.2], [2024, 1.1], [2040, 1]],
    desc: "\u63A8\u51FA\u591A\u5C01\u9762\u5B9E\u4F53\u3001\u7B7E\u540D\u6D77\u62A5\u3001\u968F\u673A\u5C0F\u5361\u3001\u5468\u8FB9\u5957\u88C5\u7B49\u6346\u7ED1\u7248\u672C\uFF1A\u9996\u5468\u5B9E\u9500\u5927\u589E\uFF08\xD71.3\u20131.45\uFF0C\u6301\u7EED 2 \u5468\uFF09\uFF0C\u5168\u90E8\u8BA1\u5165\u699C\u5355\u4E0E\u8BA4\u8BC1\u3002\u4F46\u5957\u88C5\u8BA9\u5229\u4E0E\u751F\u4EA7\u6210\u672C\u4F1A\u5403\u6389\u5229\u6DA6\uFF0C\u4E14\u53CD\u590D\u201C\u5272\u97ED\u83DC\u201D\u4F1A\u4F24\u7C89\u5708\u53E3\u7891\u3002\u4E13\u8F91/\u5355\u66F2\u901A\u7528\uFF0C2012\u20132020 \u5E74\u6548\u679C\u6700\u5F3A\u3002"
  },
  {
    id: "ticket_bundle",
    name: "\u5DE1\u6F14\u95E8\u7968\u6346\u7ED1\u4E13\u8F91",
    icon: "\u{1F3AB}",
    costBase: 11e3,
    from: 2005,
    to: 2022,
    cooldown: 8,
    tag: "\u4FC3\u9500",
    strength: [[2005, 0.9], [2009, 1.1], [2014, 1.2], [2018, 1.1], [2022, 0.9]],
    desc: "\u628A\u4E13\u8F91\u4E0E\u5DE1\u6F14\u95E8\u7968\u6253\u5305\u51FA\u552E\uFF08\u7C89\u4E1D\u4E70\u7968\u5373\u83B7\u8D60\u4E13\u8F91\uFF09\uFF1A\u9996\u5468\u5B9E\u9500 \xD71.22\uFF082 \u5468\uFF09\uFF0C\u5DE1\u6F14\u8D8A\u65FA\u6548\u679C\u8D8A\u597D\uFF08\u6B63\u5728\u6295\u653E\u5DE1\u6F14\u6E20\u9053\u65F6\u989D\u5916 +25%\uFF09\u3002\u6210\u672C\u4E0D\u9AD8\uFF0C\u4F46\u53EA\u9002\u5408\u672C\u6765\u5C31\u8981\u5F00\u5DE1\u6F14\u7684\u827A\u4EBA\u3002"
  },
  {
    id: "fan_mobilization",
    name: "\u52A8\u5458\u6B7B\u5FE0\u7C89\u51B2\u699C",
    icon: "\u{1F4E3}",
    costBase: 3e3,
    from: 1995,
    to: 2060,
    cooldown: 8,
    tag: "\u7C89\u4E1D",
    strength: [[1995, 0.9], [2005, 1], [2012, 1.1], [2018, 1.25], [2024, 1.3], [2040, 1.2]],
    desc: "\u7C89\u4E1D\u56E2\u96C6\u8D44\u51B2\u9996\u5468\u3001\u7EC4\u7EC7\u201C\u5237\u64AD\u653E\u6D3E\u5BF9\u201D\uFF1A\u82B1\u94B1\u5F88\u5C11\uFF0C\u6548\u679C\u53D6\u51B3\u4E8E\u6B7B\u5FE0\u7C89\u89C4\u6A21\u4E0E\u7C89\u5708\u53E3\u7891\u2014\u2014\u9996\u5468\u9500\u91CF\u6700\u591A +30%\uFF0C\u5E76\u8BA9\u6D41\u5A92\u4F53\u672A\u6765 2 \u5468 \xD71.18\u3002\u4F46\u8FDE\u7EED\u538B\u69A8\u7C89\u4E1D\u4F1A\u8BA9\u6B7B\u5FE0\u7C89\u6D41\u5931\u3001\u7C89\u5708\u53E3\u7891\u4E0B\u964D\uFF08\u51B7\u5374 8 \u5468\uFF09\u3002"
  },
  {
    id: "pr_stunt",
    name: "\u8BDD\u9898\u604B\u60C5 / \u516C\u5173\u7092\u4F5C",
    icon: "\u{1F498}",
    costBase: 12e3,
    from: 1950,
    to: 2060,
    cooldown: 6,
    tag: "\u8BDD\u9898",
    strength: [[1950, 0.9], [1965, 1], [1985, 1.1], [2005, 1.25], [2015, 1.2], [2024, 1.15], [2040, 1]],
    desc: "\u7B56\u5212\u4E00\u6BB5\u9AD8\u8C03\u604B\u60C5\u3001\u7EA2\u6BEF\u8BDD\u9898\u6216\u201C\u610F\u5916\u201D\u7206\u6599\u6765\u62A2\u5360\u5934\u6761\uFF1A\u6210\u529F\u5219\u8BDD\u9898\u5EA6\u5927\u6DA8\u3001\u70ED\u5EA6 +12\u3001\u6D41\u5A92\u4F53 \xD71.2\uFF082 \u5468\uFF09\u4E14\u516C\u4F17\u53E3\u7891\u5C0F\u6DA8\uFF1B\u4F46\u4E5F\u6709\u7EA6 30% \u6982\u7387\u88AB\u8BC6\u7834\u6216\u5F15\u53D1\u53CD\u611F\u2014\u2014\u70ED\u5EA6\u5C0F\u6DA8\u3001\u7C89\u5708\u53E3\u7891\u4E0E\u516C\u4F17\u53E3\u7891\u4E0B\u6ED1\u3001\u827A\u4EBA\u538B\u529B\u4E0A\u5347\u3002\u5404\u5E74\u4EE3\u516B\u5366\u751F\u6001\u4E0D\u540C\uFF0C2000 \u5E74\u4EE3\u5C0F\u62A5\u65F6\u4EE3\u4E0E\u793E\u4EA4\u5A92\u4F53\u65F6\u4EE3\u6700\u5403\u9999\u3002"
  },
  {
    id: "streaming_buy",
    name: "\u4E70\u4E0B\u6D41\u5A92\u4F53\u63A8\u8350\u4F4D\u4E0E\u6B4C\u5355",
    icon: "\u{1F4B3}",
    costBase: 45e3,
    from: 2020,
    to: 2060,
    cooldown: 8,
    tag: "\u6D41\u5A92\u4F53",
    strength: [[2020, 1], [2040, 0.95]],
    desc: "\u76F4\u63A5\u5411\u6D41\u5A92\u4F53\u5E73\u53F0\u4ED8\u8D39\u8D2D\u4E70\u9996\u9875\u63A8\u8350\u4F4D\u3001\u7B97\u6CD5\u52A9\u63A8\u4E0E\u591A\u4E2A\u70ED\u95E8\u6B4C\u5355\u6536\u5F55\u3002\u4E0D\u7528\u8D4C\u8FD0\u6C14\uFF1A\u672A\u6765 3 \u5468\u6D41\u5A92\u4F53\u7A33\u5B9A \xD71.65\uFF0C\u7ACB\u523B\u62AC\u5347\u70ED\u5EA6\u5E76\u63D0\u9AD8\u4ED8\u8D39\u64AD\u653E\u5360\u6BD4\u3002"
  }
];
var SPECIAL_MAP = Object.fromEntries(SPECIALS.map((s) => [s.id, s]));

// src/game/marketwind.ts
var WIND_SCORE_CACHE = /* @__PURE__ */ new Map();
function marketWindScore(market, genre, year) {
  const key = `${market}:${genre}:${year}`;
  const hit = WIND_SCORE_CACHE.get(key);
  if (hit !== void 0) return hit;
  const v = palateScore(market, genre, year);
  if (WIND_SCORE_CACHE.size > 3e4) WIND_SCORE_CACHE.clear();
  WIND_SCORE_CACHE.set(key, v);
  return v;
}
function marketWindTable(market, year) {
  const genres = ALL_GENRE_IDS.filter((g) => genreAvailable(g, year));
  return genres.map((genre) => {
    const score = marketWindScore(market, genre, year);
    const prevScore = marketWindScore(market, genre, year - 1);
    const delta = score - prevScore;
    return {
      genre,
      score,
      prevScore,
      delta,
      dir: delta >= 1 ? "up" : delta <= -1 ? "down" : "flat",
      next1: marketWindScore(market, genre, year + 1),
      next3: marketWindScore(market, genre, year + 3)
    };
  }).sort((a, b) => b.score - a.score);
}

// src/game/trackmeta.ts
function pickGenreForMarket(genres, mainGenre, market, year) {
  if (genres.length === 0) return mainGenre;
  if (genres.length === 1) return genres[0];
  let best = genres.includes(mainGenre) ? mainGenre : genres[0];
  let bestScore = marketWindScore(market, best, year) + (best === mainGenre ? 1.5 : 0);
  for (const g of genres) {
    const sc = marketWindScore(market, g, year) + (g === mainGenre ? 1.5 : 0);
    if (sc > bestScore) {
      bestScore = sc;
      best = g;
    }
  }
  return best;
}
function recommendAlbumSingleByMarket(tracks, projectGenre, year, markets = ["us", "uk", "europe", "japan", "korea", "latam", "anz"]) {
  const picks = [];
  for (const market of markets) {
    let best = null;
    for (const t of tracks) {
      const g = t.genre ?? projectGenre;
      const info = regionTasteInfo(market, g, year);
      const songScore = (t.hook * 0.55 + t.quality * 0.45) / 100;
      const fitScore = info.taste * 0.62 + songScore * 0.52;
      if (!best || fitScore > best.fitScore) {
        best = { market, track: t, genre: g, taste: info.taste, rank: info.rank, total: info.total, nextRank: info.nextRank, dir: info.dir, delta: info.delta, fitScore };
      }
    }
    if (best) picks.push(best);
  }
  return picks;
}

// src/game/global.ts
var REGIONS = [
  {
    id: "uk",
    name: "\u82F1\u56FD",
    flag: "\u{1F1EC}\u{1F1E7}",
    priceFactor: 0.86,
    streamFactor: 0.66,
    scale: [[1950, 0.09], [1960, 0.12], [1968, 0.16], [1978, 0.2], [1990, 0.22], [2e3, 0.24], [2010, 0.23], [2020, 0.22], [2030, 0.21], [2040, 0.21]],
    fanPool: [[1950, 12], [1970, 18], [1990, 24], [2010, 30], [2025, 34], [2040, 36]],
    tastes: { rock: 1.35, pop: 1.2, synthpop: 1.28, soul: 1.15, edm: 1.2, punk: 1.22, grunge: 1.05, disco: 1, funk: 1, rnb: 1.08, hiphop: 0.96, folk: 1, metal: 1, reggae: 0.92, latin: 0.72, jazz: 0.9, country: 0.68 },
    note: "\u4E16\u754C\u7B2C\u4E09\u5927\u5531\u7247\u5E02\u573A\u4E4B\u4E00\uFF1A\u6447\u6EDA\u3001\u5408\u6210\u5668\u6D41\u884C\u3001\u7075\u9B42\u4E50\u4E0E\u7535\u5B50\u4E50\u7684\u5929\u5802\uFF1B\u82F1\u4F26\u6447\u6EDA\u4E0E\u670B\u514B\u683C\u5916\u5403\u9999\u3002"
  },
  {
    id: "europe",
    name: "\u6B27\u6D32\u5927\u9646",
    flag: "\u{1F1EA}\u{1F1FA}",
    priceFactor: 0.82,
    streamFactor: 0.58,
    scale: [[1950, 0.17], [1960, 0.24], [1975, 0.4], [1990, 0.55], [2e3, 0.58], [2010, 0.6], [2020, 0.58], [2030, 0.57], [2040, 0.57]],
    fanPool: [[1950, 80], [1970, 120], [1990, 160], [2010, 190], [2025, 205], [2040, 210]],
    tastes: { edm: 1.42, disco: 1.28, synthpop: 1.2, pop: 1.08, metal: 1.18, rock: 0.98, jazz: 0.98, funk: 1.02, soul: 0.92, hiphop: 0.9, rnb: 0.9, latin: 1.02, folk: 0.82, reggae: 0.92, punk: 0.95, grunge: 0.86, country: 0.55 },
    note: "\u5FB7/\u6CD5/\u610F/\u897F/\u5317\u6B27\u7B49\u7EC4\u6210\u7684\u6B27\u6D32\u5927\u9646\uFF1A\u7535\u5B50\u821E\u66F2\u3001\u8FEA\u65AF\u79D1\u4E0E\u5408\u6210\u5668\u6D41\u884C\u7684\u4E3B\u573A\uFF0C\u91D1\u5C5E\u4E0E\u7235\u58EB\u4E5F\u6709\u7A33\u5B9A\u53D7\u4F17\u3002"
  },
  {
    id: "japan",
    name: "\u65E5\u672C",
    flag: "\u{1F1EF}\u{1F1F5}",
    priceFactor: 1.08,
    streamFactor: 0.58,
    scale: [[1950, 0.03], [1960, 0.06], [1970, 0.14], [1980, 0.22], [1990, 0.3], [1998, 0.33], [2008, 0.28], [2015, 0.25], [2020, 0.25], [2030, 0.24], [2040, 0.24]],
    fanPool: [[1950, 20], [1970, 40], [1990, 58], [2010, 66], [2025, 62], [2040, 56]],
    tastes: { synthpop: 1.3, rock: 1.25, pop: 1.28, jazz: 1.15, metal: 1.12, edm: 1.1, disco: 1.08, funk: 1.02, punk: 0.95, soul: 0.92, folk: 0.85, grunge: 0.82, rnb: 0.85, hiphop: 0.76, reggae: 0.7, latin: 0.7, country: 0.5 },
    note: "\u5168\u7403\u7B2C\u4E8C\u5927\u5531\u7247\u5E02\u573A\u3001\u6700\u820D\u5F97\u4E70\u5B9E\u4F53\u7684\u5E02\u573A\uFF1A80\u201390 \u5E74\u4EE3 CD/\u78C1\u5E26\u9500\u91CF\u60CA\u4EBA\uFF0C\u7CBE\u9009\u4E0E\u591A\u7248\u672C\u5355\u66F2\u76DB\u884C\uFF1B\u6447\u6EDA\u3001\u5408\u6210\u5668\u6D41\u884C\u3001\u7235\u58EB\u4E0E\u91D1\u5C5E\u6781\u53D7\u6B22\u8FCE\u3002"
  },
  {
    id: "korea",
    name: "\u97E9\u56FD",
    flag: "\u{1F1F0}\u{1F1F7}",
    priceFactor: 0.82,
    streamFactor: 0.5,
    scale: [[1950, 2e-3], [1970, 4e-3], [1985, 8e-3], [1995, 0.02], [2005, 0.04], [2012, 0.07], [2018, 0.11], [2023, 0.15], [2030, 0.17], [2040, 0.18]],
    fanPool: [[1950, 3], [1970, 6], [1990, 12], [2005, 22], [2015, 29], [2025, 33], [2040, 32]],
    tastes: { pop: 1.4, hiphop: 1.18, rnb: 1.14, edm: 1.16, synthpop: 1.05, disco: 1, rock: 0.86, soul: 0.92, funk: 0.92, country: 0.4, metal: 0.72, punk: 0.7, grunge: 0.65, folk: 0.7, latin: 0.8, reggae: 0.65 },
    note: "\u6D41\u884C\u3001\u563B\u54C8\u3001R&B \u4E0E\u7535\u5B50\u821E\u66F2\u7684\u70ED\u571F\uFF0C2010 \u5E74\u4EE3\u540E K-pop \u5E26\u52A8\u5E02\u573A\u89C4\u6A21\u66B4\u6DA8\u3001\u5B9E\u4F53\u4E13\u8F91\u6536\u85CF\u6587\u5316\u6D53\u539A\uFF1B\u5355\u66F2/EP/\u4E13\u8F91\u5408\u5E76\u7EDF\u8BA1\u3002"
  },
  {
    id: "latam",
    name: "\u62C9\u4E01\u7F8E\u6D32",
    flag: "\u{1F30E}",
    priceFactor: 0.66,
    streamFactor: 0.36,
    scale: [[1950, 0.03], [1970, 0.06], [1990, 0.08], [2005, 0.09], [2015, 0.11], [2020, 0.14], [2025, 0.16], [2035, 0.17], [2040, 0.17]],
    fanPool: [[1950, 25], [1970, 45], [1990, 75], [2005, 105], [2015, 130], [2025, 150], [2040, 160]],
    tastes: { latin: 1.85, reggae: 1.25, pop: 1.08, disco: 1.05, edm: 1.08, funk: 0.96, soul: 0.9, rnb: 0.92, rock: 0.86, hiphop: 0.85, synthpop: 0.92, country: 0.5, folk: 0.72, jazz: 0.75, metal: 0.8, grunge: 0.72, punk: 0.78 },
    note: "\u62C9\u4E01\u4E0E\u96F7\u9B3C\u7684\u7EDD\u5BF9\u4E3B\u573A\uFF1A\u62C9\u4E01\u827A\u4EBA\u5728\u8FD9\u91CC\u7684\u9500\u91CF\u53EF\u4EE5\u662F\u7F8E\u56FD\u7684\u6570\u500D\uFF1B2010 \u5E74\u4EE3\u540E\u6D41\u5A92\u4F53\u6E17\u900F\u7387\u6781\u9AD8\u3002"
  },
  {
    id: "anz",
    name: "\u6FB3\u65B0\u4E0E\u5176\u4ED6\u82F1\u8BED\u5E02\u573A",
    flag: "\u{1F30F}",
    priceFactor: 0.88,
    streamFactor: 0.62,
    scale: [[1950, 0.04], [1970, 0.06], [1990, 0.07], [2005, 0.07], [2015, 0.065], [2025, 0.06], [2040, 0.06]],
    fanPool: [[1950, 4], [1970, 6], [1990, 9], [2010, 12], [2025, 14], [2040, 15]],
    tastes: { rock: 1.18, pop: 1.08, country: 1.05, edm: 1.05, synthpop: 1.02, folk: 1, punk: 1, grunge: 1.05, rnb: 0.96, soul: 0.96, disco: 0.92, hiphop: 0.94, metal: 0.98, funk: 0.9, reggae: 0.96, latin: 0.82, jazz: 0.9 },
    note: "\u6FB3\u5927\u5229\u4E9A\u3001\u65B0\u897F\u5170\u7B49\u82F1\u8BED\u5E02\u573A\uFF1A\u53E3\u5473\u63A5\u8FD1\u82F1\u7F8E\u4E3B\u6D41\uFF0C\u89C4\u6A21\u4E0D\u5927\u4F46\u7A33\u5B9A\uFF0C\u662F\u82F1\u8BED\u827A\u4EBA\u5DE1\u6F14\u4E0E\u51FA\u53E3\u7684\u987A\u8DEF\u7AD9\u3002"
  }
];
function regionTaste(regionId, genre, year) {
  return palateTaste(regionId, genre, year);
}
function regionTrendScore(regionId, genre, year) {
  return palateScore(regionId, genre, year);
}
function topTastes(r, n = 3, year = 2e3) {
  return regionGenreRanking(r.id, year).slice(0, n).map((x) => ({ genre: x.genre, value: x.taste, score: x.score }));
}

// scripts/palatetest.ts
var fails = 0;
var check = (name, cond, extra) => {
  console.log(`${cond ? "OK " : "FAIL"} ${name}${extra !== void 0 ? " :: " + JSON.stringify(extra) : ""}`);
  if (!cond) fails++;
};
var names = { us: "\u7F8E\u56FD", uk: "\u82F1\u56FD", europe: "\u6B27\u6D32\u5927\u9646", japan: "\u65E5\u672C", korea: "\u97E9\u56FD", latam: "\u62C9\u4E01\u7F8E\u6D32", anz: "\u6FB3\u65B0\u4E0E\u5176\u4ED6\u82F1\u8BED\u5E02\u573A" };
for (const rid of PALATE_MARKET_IDS) {
  const list = regionGenreRanking(rid, 2020);
  const availCount = regionGenreRanking(rid, 2020).length;
  check(`${names[rid]} 2020 \u6392\u884C\u964D\u5E8F\u4E14\u542B\u5168\u90E8\u5F53\u5E74\u53EF\u7528\u66F2\u98CE`, list.length >= 28 && list.every((x, i) => i === 0 || list[i - 1].taste >= x.taste) && list.every((x) => genreAvailable(x.genre, 2020)) && new Set(list.map((x) => x.genre)).size === list.length, { n: list.length, availCount });
  const hasAll = Array.from({ length: 34 }, (_, i) => i);
}
var top = (rid, y = 2020, n = 5) => regionGenreRanking(rid, y).slice(0, n).map((x) => x.genre);
var t2020 = {};
for (const rid of PALATE_MARKET_IDS) t2020[rid] = top(rid, 2020);
console.log("  TOP5@2020:", JSON.stringify(t2020));
check("\u7F8E\u56FD\u524D 5 \u542B\u4E61\u6751/\u563B\u54C8/R&B/\u6D41\u884C\u4E2D\u7684\u591A\u6570", ["country", "hiphop", "rnb", "pop"].filter((g) => t2020.us.includes(g)).length >= 3, t2020.us);
check("\u82F1\u56FD\u524D 6 \u542B\u6447\u6EDA/\u72EC\u7ACB/\u6D41\u884C/\u7535\u5B50\u7C7B", ["rock", "indie", "pop", "edm", "house", "synthpop", "altrock", "rock"].some((g) => true) && t2020.uk.some((g) => ["rock", "indie", "altrock"].includes(g)) && t2020.uk.some((g) => ["pop", "synthpop", "edm", "house"].includes(g)), t2020.uk);
check("\u6B27\u6D32\u5927\u9646\u524D 5 \u542B EDM/\u6D69\u5BA4/\u8FEA\u65AF\u79D1/\u91D1\u5C5E/\u6D41\u884C\u4E2D\u7684\u591A\u6570", ["edm", "house", "disco", "metal", "pop", "synthpop"].filter((g) => t2020.europe.includes(g)).length >= 3, t2020.europe);
check("\u65E5\u672C\u524D 5 \u542B J-Pop/City Pop/\u6447\u6EDA/K-Pop/\u5408\u6210\u5668\u6D41\u884C", ["jpop", "citypop", "rock", "kpop", "synthpop", "pop"].filter((g) => t2020.japan.includes(g)).length >= 3, t2020.japan);
check("\u97E9\u56FD\u524D 5 \u542B K-Pop/\u563B\u54C8/R&B/\u6D41\u884C/EDM", ["kpop", "hiphop", "rnb", "pop", "edm", "trap"].filter((g) => t2020.korea.includes(g)).length >= 3, t2020.korea);
check("\u62C9\u7F8E\u524D 5 \u542B\u96F7\u9B3C\u987F/\u62C9\u4E01/\u6D41\u884C/EDM/\u9677\u9631", ["reggaeton", "latin"].every((g) => t2020.latam.includes(g)) && t2020.latam.filter((g) => ["reggaeton", "latin"].includes(g)).length >= 1, t2020.latam);
check("\u6FB3\u65B0\u524D 6 \u542B\u6447\u6EDA/\u4E61\u6751/\u72EC\u7ACB/\u53E6\u7C7B\u6447\u6EDA/\u6D41\u884C", ["rock", "country", "indie", "altrock", "pop"].filter((g) => top("anz", 2020, 7).includes(g)).length >= 4, top("anz", 2020, 7));
for (const rid of ["japan", "korea", "latam"]) {
  const list = regionGenreRanking(rid, 2020);
  const countryRank = list.find((x) => x.genre === "country");
  check(`${names[rid]}\uFF1A\u4E61\u6751\u5C5E\u4E8E\u51B7\u95E8\u6863\uFF08\u6392\u540D\u540E 1/3\uFF09`, countryRank.rank > list.length * 0.66, { rank: countryRank.rank, total: list.length, taste: countryRank.taste });
}
{
  const latamLatin = regionGenreRanking("latam", 2020)[0];
  check("\u62C9\u7F8E\uFF1A\u62C9\u4E01/\u96F7\u9B3C\u987F\u6392\u7B2C\u4E00", ["latin", "reggaeton"].includes(latamLatin.genre), latamLatin.genre);
}
var yearsNode = [1960, 1975, 1985, 1995, 2005, 2015, 2025];
for (const rid of PALATE_MARKET_IDS) {
  const favs = regionDecadeFavorites(rid, yearsNode, 3);
  const tops = favs.map((f) => f.topGenre);
  const distinct = new Set(tops);
  console.log(`  ${names[rid]} \u5E74\u4EE3#1:`, yearsNode.map((y, i) => `${y}:${tops[i]}`).join(" \u2192 "));
  check(`${names[rid]}\uFF1A1960\u20132025 \u5E74\u95F4 #1 \u66F2\u98CE\u81F3\u5C11\u66F4\u66FF 3 \u79CD`, distinct.size >= 3, { tops, distinct: [...distinct] });
  const r80 = regionGenreRanking(rid, 1980), r20 = regionGenreRanking(rid, 2020);
  const rank80 = new Map(r80.map((x) => [x.genre, x.rank]));
  let moved = 0;
  for (const x of r20) {
    const p = rank80.get(x.genre);
    if (p != null && Math.abs(p - x.rank) >= 5) moved++;
  }
  check(`${names[rid]}\uFF1A1980\u21922020 \u81F3\u5C11 8 \u4E2A\u66F2\u98CE\u540D\u6B21\u53D8\u52A8 \u22655 \u4F4D`, moved >= 8, { moved });
}
for (const rid of PALATE_MARKET_IDS) {
  let varying = 0;
  for (const g of regionGenreRanking(rid, 2020).map((x) => x.genre)) {
    let min = 9, max = 0;
    for (let y = 1960; y <= 2030; y += 5) {
      const t = palateTaste(rid, g, y);
      if (t < min) min = t;
      if (t > max) max = t;
    }
    if (max - min >= 0.08) varying++;
  }
  const total = regionGenreRanking(rid, 2020).length;
  check(`${names[rid]}\uFF1A\u7EDD\u5927\u591A\u6570\u66F2\u98CE\u53E3\u5473\u968F\u5E74\u4EE3\u8D77\u4F0F\uFF08\u22650.08\uFF09`, varying >= Math.floor(total * 0.8), { varying, total });
  const tr = regionGenreRanking(rid, 2020).filter((x) => x.dir !== "flat").length;
  check(`${names[rid]}\uFF1A2020 \u5E74\u699C\u5355\u6709\u5347\u6709\u964D\uFF08\u8D8B\u52BF\u7BAD\u5934\uFF09`, tr >= 5, { moving: tr });
}
for (const rid of ["uk", "europe", "japan", "korea", "latam", "anz"]) {
  check(`${names[rid]}\uFF1AregionTaste \u2261 palateTaste \u4E14 regionTrendScore \u2261 palateScore`, regionTaste(rid, "rock", 1995) === palateTaste(rid, "rock", 1995) && regionTrendScore(rid, "edm", 2015) === palateScore(rid, "edm", 2015));
  check(`${names[rid]}\uFF1AmarketWindScore \u2261 palateScore\uFF08\u5730\u533A\u699C/\u5206\u5730\u533A\u6253\u5355\u7EDF\u4E00\uFF09`, marketWindScore(rid, "pop", 2010) === palateScore(rid, "pop", 2010) && marketWindScore(rid, "indie", 2022) === palateScore(rid, "indie", 2022));
}
check("\u7F8E\u56FD marketWindScore \u4E5F\u7EDF\u4E00", marketWindScore("us", "country", 2020) === palateScore("us", "country", 2020));
check("\u53E3\u5473\u5206\u4E0E\u53E3\u5473\u500D\u7387\u5355\u8C03\u5BF9\u5E94", palateScore("europe", "edm", 2015) > palateScore("europe", "edm", 1960) && palateTaste("europe", "edm", 2015) > palateTaste("europe", "edm", 1960));
check("marketWindTable \u53EA\u5217\u5F53\u5E74\u53EF\u7528\u66F2\u98CE", marketWindTable("us", 1960).length === regionGenreRanking("us", 1960).length && !marketWindTable("us", 1960).some((x) => x.genre === "hiphop"));
{
  const jp = REGIONS.find((r2) => r2.id === "japan");
  const t = topTastes(jp, 3, 2020);
  const r = regionGenreRanking("japan", 2020).slice(0, 3);
  check("topTastes \u4E0E\u6392\u884C\u4E00\u81F4\uFF08\u8986\u76D6 34 \u66F2\u98CE\uFF0C\u4E0D\u53EA\u57FA\u7840 17 \u7C7B\uFF09", t.length === 3 && t.every((x, i) => x.genre === r[i].genre), t.map((x) => x.genre));
}
{
  const pool = ["country", "pop", "rock", "edm", "house", "jpop", "citypop", "kpop", "reggaeton", "latin", "hiphop", "rnb", "indie", "disco", "synthpop", "trap", "metal"];
  const pick = (m, y) => pickGenreForMarket(pool, "pop", m, y);
  const p2020 = {};
  for (const rid of PALATE_MARKET_IDS) p2020[rid] = pick(rid, 2020);
  console.log("  PICK@2020:", JSON.stringify(p2020));
  check("2020 \u5404\u5E02\u573A\u9009\u66F2\u5DEE\u5F02\u660E\u663E", new Set(Object.values(p2020)).size >= 5, p2020);
  check(
    "2020 \u7F8E\u56FD\u9009\u4E61\u6751/\u8BF4\u5531/RNB\u7C7B\uFF0C\u6B27\u6D32\u9009\u7535\u5B50/\u6D69\u5BA4\u7C7B\uFF0C\u65E5\u672C\u9009 J-Pop/City Pop \u7C7B\uFF0C\u97E9\u56FD\u9009 K-Pop \u7C7B\uFF0C\u62C9\u7F8E\u9009\u96F7\u9B3C\u987F/\u62C9\u4E01\u7C7B",
    ["country", "hiphop", "rnb", "pop"].includes(p2020.us) && ["edm", "house", "disco", "synthpop", "pop"].includes(p2020.europe) && ["jpop", "citypop", "kpop", "pop", "rock"].includes(p2020.japan) && ["kpop", "trap", "hiphop", "edm", "rnb", "pop"].includes(p2020.korea) && ["reggaeton", "latin"].includes(p2020.latam),
    p2020
  );
  const uk78 = pick("uk", 1978), uk95 = pick("uk", 1995), uk20 = pick("uk", 2020);
  const eu78 = pick("europe", 1978), eu96 = pick("europe", 1996), eu20 = pick("europe", 2020);
  check("\u82F1\u56FD\uFF1A1978\uFF08\u670B\u514B/\u8FEA\u65AF\u79D1/\u6447\u6EDA\uFF09\u21921995\uFF08\u72EC\u7ACB/\u6D41\u884C\uFF09\u21922020 \u4E3B\u6253\u4F1A\u53D8", (/* @__PURE__ */ new Set([uk78, uk95, uk20])).size >= 2, { uk78, uk95, uk20 });
  check("\u6B27\u6D32\uFF1A1978\uFF08\u8FEA\u65AF\u79D1\uFF09\u21921996\uFF08EDM/\u6D69\u5BA4\uFF09\u21922020 \u4E3B\u6253\u4F1A\u53D8", (/* @__PURE__ */ new Set([eu78, eu96, eu20])).size >= 2, { eu78, eu96, eu20 });
  const jp85 = pick("japan", 1985), jp98 = pick("japan", 1998), jp20 = pick("japan", 2020);
  check("\u65E5\u672C\uFF1A1985\uFF08City Pop/\u5408\u6210\u5668\uFF09\u21921998\uFF08J-Rock/J-Pop\uFF09\u21922020 \u4E3B\u6253\u4F1A\u53D8", (/* @__PURE__ */ new Set([jp85, jp98, jp20])).size >= 2, { jp85, jp98, jp20 });
}
{
  const info = regionTasteInfo("uk", "rock", 2020);
  check("regionTasteInfo \u8FD4\u56DE\u6392\u884C/\u500D\u7387/\u8D8B\u52BF/\u660E\u5E74\u9884\u671F", info.rank >= 1 && info.total >= 28 && info.taste > 0 && typeof info.nextRank === "number" && typeof info.delta === "number", { rank: info.rank, total: info.total, taste: info.taste, delta: info.delta, nextRank: info.nextRank });
  const ukRock95 = regionTasteInfo("uk", "rock", 1995), ukRock20 = regionTasteInfo("uk", "rock", 2020);
  check("\u82F1\u56FD\u6447\u6EDA 90s \u6392\u540D\u9AD8\u4E8E 2020s\uFF08Britpop \u5E74\u4EE3\u66F4\u5F3A\uFF09", ukRock95.rank < ukRock20.rank || ukRock95.taste > ukRock20.taste, { r95: ukRock95.rank, r20: ukRock20.rank });
  const series = genreTasteSeries("europe", "edm", 1970, 2030, 5);
  check("genreTasteSeries \u8D70\u52BF\u5B8C\u6574", series.length === 13 && series[0].year === 1970 && series[series.length - 1].year === 2030 && new Set(series.map((x) => x.score)).size >= 4, series.map((x) => x.score));
  const oldDisco = regionTasteInfo("us", "disco", 1990);
  check("\u56DE\u770B\u5F53\u5E74\u4E0D\u53EF\u7528\u7684\u65E7\u66F2\u98CE\uFF081990 \u7F8E\u56FD\xB7\u8FEA\u65AF\u79D1\uFF09\u65F6\u6392\u884C\u53C2\u8003\u5408\u7406\uFF08\u4E0D\u8D8A\u754C\uFF09", oldDisco.rank >= 1 && oldDisco.rank <= oldDisco.total && oldDisco.total === 34 && oldDisco.nextRank >= 1 && oldDisco.nextRank <= 34, { rank: oldDisco.rank, total: oldDisco.total, taste: oldDisco.taste, nextRank: oldDisco.nextRank });
  const def = getRegionPalateDef("japan");
  check("\u6BCF\u4E2A\u5730\u533A\u6709\u8C03\u7814\u8BF4\u660E\u4E0E\u5E74\u4EE3\u8D44\u6599", !!def && def.overview.length > 20 && def.eras.length >= 7);
  for (const rid of PALATE_MARKET_IDS) {
    const df = getRegionPalateDef(rid);
    check(`${names[rid]}\uFF1A\u6709\u72EC\u7ACB\u7684\u8C03\u7814\u7B80\u4ECB\u4E0E 7+ \u4E2A\u5E74\u4EE3\u5206\u6BB5`, !!df && df.overview.length > 20 && df.eras.length >= 7 && df.name === names[rid]);
  }
}
{
  const mkT = (id, genre, quality, hook) => ({ id, title: id, trackNo: 1, quality, hook, durationSec: 210, note: "", genre });
  const tracks = [mkT("country90", "country", 88, 90), mkT("pop80", "pop", 80, 78), mkT("edm85", "edm", 85, 84), mkT("jpop82", "jpop", 82, 80), mkT("kpop88", "kpop", 88, 86), mkT("reggaeton86", "reggaeton", 86, 88)];
  const picks = recommendAlbumSingleByMarket(tracks, "pop", 2020);
  const by = Object.fromEntries(picks.map((p) => [p.market, p.track.genre]));
  console.log("  LEAD_PICKS@2020:", JSON.stringify(by));
  check("7 \u4E2A\u5E02\u573A\u90FD\u7ED9\u51FA\u4E3B\u6253\u6B4C\u63A8\u8350", picks.length === 7 && picks.every((p) => p.taste > 0 && p.rank >= 1 && p.total >= 28));
  check(
    "\u7F8E\u56FD\u4E3B\u6253\u4E61\u6751\u3001\u6B27\u6D32\u4E3B\u6253\u7535\u5B50\u3001\u65E5\u672C\u4E3B\u6253 J-Pop\u3001\u97E9\u56FD\u4E3B\u6253 K-Pop\u3001\u62C9\u7F8E\u4E3B\u6253\u96F7\u9B3C\u987F\u3001\u6FB3\u65B0\u4E3B\u6253\u4E61\u6751",
    by.us === "country" && by.europe === "edm" && by.japan === "jpop" && by.korea === "kpop" && by.latam === "reggaeton" && by.anz === "country",
    by
  );
  const picks85 = Object.fromEntries(recommendAlbumSingleByMarket(tracks, "pop", 1985).map((p) => [p.market, p.track.genre]));
  check("1985 \u5E74\uFF08\u96F7\u9B3C\u987F\u5C1A\u672A\u51FA\u73B0/\u4E0D\u6D41\u884C\uFF09\u4E0E\u7F8E\u56FD\u63A8\u8350\u53D8\u5316\uFF1A\u65E5\u672C\u504F J-Pop\uFF0C\u7F8E\u56FD\u504F\u4E61\u6751/\u6D41\u884C", picks85.japan === "jpop" && ["country", "pop"].includes(picks85.us), picks85);
}
console.log(fails === 0 ? "\nALL PASS" : `
${fails} FAILED`);
process.exit(fails === 0 ? 0 : 1);
