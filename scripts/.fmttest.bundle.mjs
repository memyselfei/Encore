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
function formatDemand(id, year) {
  return evalCurve(FORMAT_MAP[id].demand, year);
}
function formatAvailable(id, year) {
  const f = FORMAT_MAP[id];
  return year >= f.from && year <= f.to && formatDemand(id, year) > 0.02;
}
function availableFormats(kind, year) {
  return FORMATS.filter((f) => f.kind === kind && formatAvailable(f.id, year));
}
function suggestFormats(kind, year) {
  const list = availableFormats(kind, year).map((f) => ({ id: f.id, d: formatDemand(f.id, year) })).sort((a, b) => b.d - a.d);
  if (list.length === 0) return [];
  const max = list[0].d;
  return list.filter((x, i) => i === 0 || x.d >= max * 0.22).map((x) => x.id);
}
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

// scripts/fmttest.ts
for (const y of [2005, 2010, 2015, 2018, 2020, 2023, 2025, 2026, 2030]) {
  const alb = FORMATS.filter((f) => f.kind === "album" && formatAvailable(f.id, y)).map((f) => `${f.id}:${formatDemand(f.id, y).toFixed(2)}`).join(" ");
  const sgl = FORMATS.filter((f) => f.kind === "single" && formatAvailable(f.id, y)).map((f) => `${f.id}:${formatDemand(f.id, y).toFixed(2)}`).join(" ");
  console.log(y, "| album:", alb, "| default:", suggestFormats("album", y).join(","), "|| single:", sgl, "| default:", suggestFormats("single", y).join(","));
}
