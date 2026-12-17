var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __esm = (fn, res) => function __init() {
  return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
};
var __commonJS = (cb, mod) => function __require() {
  return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/game/rng.ts
function core(get, set) {
  const next = () => {
    let s = get() + 1831565813 | 0;
    set(s);
    let t = Math.imul(s ^ s >>> 15, s | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  const rng = {
    next,
    int: (a, b) => Math.floor(next() * (b - a + 1)) + a,
    range: (a, b) => a + next() * (b - a),
    chance: (p) => next() < p,
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    shuffle: (arr) => {
      const out = arr.slice();
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    },
    weighted: (items) => {
      let total = 0;
      for (const it of items) total += Math.max(0, it.weight);
      let r = next() * total;
      for (const it of items) {
        r -= Math.max(0, it.weight);
        if (r <= 0) return it.value;
      }
      return items[items.length - 1].value;
    },
    gauss: () => {
      let u = 0;
      let v = 0;
      while (u === 0) u = next();
      while (v === 0) v = next();
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    }
  };
  return rng;
}
function makeRng(seed) {
  let s = seed >>> 0 || 1;
  return core(() => s, (v) => {
    s = v;
  });
}
function stateRng(state) {
  return core(() => state.rngState, (v) => {
    state.rngState = v;
  });
}
function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}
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
function sum(arr) {
  let t = 0;
  for (const v of arr) t += v;
  return t;
}
function round(v, digits = 0) {
  const m = Math.pow(10, digits);
  return Math.round(v * m) / m;
}
var init_rng = __esm({
  "src/game/rng.ts"() {
    "use strict";
  }
});

// src/game/eras.ts
function eraForYear(year) {
  for (const e of ERAS) if (year >= e.from && year <= e.to) return e;
  return ERAS[ERAS.length - 1];
}
function albumModeFor(year) {
  if (year >= 2018) return "consumption_1250";
  if (year >= 2014) return "consumption_1500";
  return "pure";
}
function refsFor(year) {
  return {
    sales: evalCurve(REF_SALES, year),
    airplay: evalCurve(REF_AIRPLAY, year),
    jukebox: evalCurve(REF_JUKEBOX, year),
    streamsWeighted: Math.max(0, evalCurve(REF_STREAMS_W, year)),
    streamsRaw: Math.max(0, evalCurve(REF_STREAMS_RAW, year)),
    album: evalCurve(REF_ALBUM, year)
  };
}
function streamDivisors(year) {
  if (year < 2013) return null;
  if (year <= 2017) {
    const d = evalCurve([[2013, 115], [2015, 102], [2017, 88]], year);
    return { paid: d, ad: d, programmed: null, video: d };
  }
  if (year <= 2025) {
    return { paid: 125, ad: 125 / 0.67, programmed: 125 / 0.5, video: 125 / 0.67 };
  }
  return { paid: 100, ad: 250, programmed: 400, video: 250 };
}
function streamMixFor(year) {
  if (year < 2013) return { paid: 0, ad: 0, video: 0, programmed: 0 };
  const paid = evalCurve([[2013, 0.36], [2016, 0.39], [2017, 0.4], [2018, 0.5], [2024, 0.52], [2026, 0.48], [2050, 0.46]], year);
  const ad = evalCurve([[2013, 0.14], [2016, 0.13], [2017, 0.13], [2018, 0.2], [2025, 0.19], [2026, 0.18], [2050, 0.17]], year);
  let programmed = evalCurve([[2013, 0], [2017, 0], [2018, 0.07], [2025, 0.08], [2026, 0.16], [2050, 0.2]], year);
  if (year < 2017.5) programmed = 0;
  let video = 1 - paid - ad - programmed;
  const total = paid + ad + video + programmed;
  return { paid: paid / total, ad: ad / total, video: video / total, programmed: programmed / total };
}
function weightedStreams(s, year) {
  const prog = s.programmed ?? 0;
  if (year <= 2017) return s.paid + s.ad + s.video;
  if (year <= 2025) return s.paid + 0.67 * (s.ad + s.video) + 0.5 * prog;
  return s.paid + 0.4 * (s.ad + s.video) + 0.25 * prog;
}
function conversionRows(year) {
  const sd = streamDivisors(year);
  const airDiv = evalCurve(AIRPLAY_DIVISOR, year);
  const mix = streamMixFor(year);
  const refs = refsFor(year);
  const rows = [];
  rows.push({
    key: "sales",
    label: "\u6570\u5B57 / \u5B9E\u4F53\u5355\u66F2\u9500\u91CF",
    short: "\u9500\u91CF",
    metricLabel: "\u4EFD",
    divisor: 1,
    coefficient: 1,
    note: year >= 2012 ? "\u5B9E\u4F53\u5355\u66F2 + \u6570\u5B57\u5355\u66F2\u9500\u91CF\uFF08\u542B\u4FF1\u4E50\u90E8\u6E20\u9053\uFF09\uFF0C1 \u4EFD = 1 \u5355\u4F4D" : "\u5B9E\u4F53 + \u6570\u5B57\u5355\u66F2\u9500\u91CF\uFF08\u542B\u4FF1\u4E50\u90E8\u6E20\u9053\uFF09\uFF0C1 \u4EFD = 1 \u5355\u4F4D",
    refPoints: refs.sales
  });
  rows.push({
    key: "airplay",
    label: "\u7535\u53F0\u64AD\u653E\u542C\u4F17\u4EBA\u6B21",
    short: "\u7535\u53F0",
    metricLabel: "\u767E\u4E07\u542C\u4F17",
    divisor: airDiv,
    coefficient: 1e6 / airDiv,
    note: year >= 2026 ? "2026 \u65B0\u89C4\uFF1A700 \u4EBA\u6B21\u542C\u4F17 = 1 \u5355\u4F4D" : year >= 1999 && year <= 2004 ? "\u7535\u53F0\u9EC4\u91D1\u65F6\u4EE3\uFF1A\u4E00\u9996\u70ED\u5355\u7684\u542C\u4F17\u53EF\u8FBE 1 \u4EBF\u4EBA\u6B21" : "\u5168\u7F8E\u7535\u53F0\u542C\u4F17\u5370\u8C61\u4EBA\u6B21\uFF08\u5404\u5E74\u4EE3\u6298\u7B97\u6BD4\u4F8B\u4E0D\u540C\uFF09",
    refPoints: refs.airplay * 1e6 / airDiv
  });
  if (year <= 1970) {
    const jd = evalCurve(JUKEBOX_DIVISOR, year);
    rows.push({
      key: "jukebox",
      label: "\u70B9\u5531\u673A\u64AD\u653E\u6307\u6570",
      short: "\u70B9\u5531\u673A",
      metricLabel: "\u767E\u4E07\u6307\u6570",
      divisor: jd,
      coefficient: 1e6 / jd,
      note: "\u9910\u5385\u3001\u9152\u5427\u70B9\u5531\u673A\u64AD\u653E\u6298\u7B97\uFF0860 \u5E74\u4EE3\u672B\u9010\u6E10\u9000\u573A\uFF09",
      refPoints: refs.jukebox * 1e6 / jd
    });
  }
  if (sd) {
    const refStreamsM = refs.streamsRaw;
    rows.push({
      key: "paid",
      label: "\u4ED8\u8D39\u8BA2\u9605\u4E3B\u52A8\u70B9\u64AD\u6D41",
      short: "\u4ED8\u8D39\u6D41",
      metricLabel: "\u6B21\u64AD\u653E",
      divisor: sd.paid,
      coefficient: 1 / sd.paid,
      note: year >= 2026 ? "2026 \u65B0\u89C4\uFF1A100 \u6B21 = 1 \u5355\u4F4D\uFF08\u76F8\u5BF9\u4ED8\u8D39\u6D41\u6743\u91CD 1.0\uFF09" : year >= 2018 ? "\u4ED8\u8D39\u8BA2\u9605\u4E3B\u52A8\u70B9\u64AD\u6D41\uFF08\u6743\u91CD 1.0\uFF09" : "\u6D41\u5A92\u4F53\u8BA1\u5165\u521D\u671F\uFF0C\u4ED8\u8D39\u4E0E\u5E7F\u544A\u3001\u89C6\u9891\u540C\u6743",
      refPoints: refStreamsM * 1e6 * mix.paid / sd.paid
    });
    rows.push({
      key: "ad",
      label: "\u514D\u8D39\u5E7F\u544A\u6863\u4E3B\u52A8\u70B9\u64AD\u6D41",
      short: "\u5E7F\u544A\u6D41",
      metricLabel: "\u6B21\u64AD\u653E",
      divisor: sd.ad,
      coefficient: 1 / sd.ad,
      note: year >= 2026 ? "2026 \u65B0\u89C4\uFF1A250 \u6B21 = 1 \u5355\u4F4D\uFF08\u76F8\u5BF9\u6743\u91CD 0.4\uFF09" : year >= 2018 ? "\u514D\u8D39\u5E7F\u544A\u6863\u4E3B\u52A8\u70B9\u64AD\u6D41\uFF08\u6743\u91CD 2/3\uFF09" : "\u5E7F\u544A\u652F\u6301\u70B9\u64AD\u6D41\uFF08\u4E0E\u4ED8\u8D39\u540C\u6743\uFF09",
      refPoints: refStreamsM * 1e6 * mix.ad / sd.ad
    });
    if (sd.programmed !== null) {
      rows.push({
        key: "programmed",
        label: "\u7A0B\u5E8F\u5316\u88AB\u52A8\u64AD\u653E\u6D41",
        short: "\u88AB\u52A8\u6D41",
        metricLabel: "\u6B21\u64AD\u653E",
        divisor: sd.programmed,
        coefficient: 1 / sd.programmed,
        note: year >= 2026 ? "2026 \u65B0\u89C4\uFF1A400 \u6B21 = 1 \u5355\u4F4D\uFF08\u76F8\u5BF9\u6743\u91CD 0.25\uFF09" : "\u7A0B\u5E8F\u5316\u88AB\u52A8\u64AD\u653E\u6D41\uFF0C\u5982 Pandora \u7535\u53F0\uFF08\u6743\u91CD 1/2\uFF09",
        refPoints: refStreamsM * 1e6 * mix.programmed / sd.programmed
      });
    }
    rows.push({
      key: "video",
      label: "\u89C6\u9891\u6D41\u5A92\u4F53\u64AD\u653E",
      short: "\u89C6\u9891\u6D41",
      metricLabel: "\u6B21\u64AD\u653E",
      divisor: sd.video ?? sd.ad,
      coefficient: 1 / (sd.video ?? sd.ad),
      note: year >= 2026 ? "2026 \u65B0\u89C4\uFF1A\u89C6\u9891\u6309\u5E7F\u544A\u652F\u6301\u6863\u8BA1\uFF0C250 \u6B21 = 1 \u5355\u4F4D\uFF08\u6743\u91CD 0.4\uFF09" : year >= 2018 ? "YouTube \u7B49\u5B98\u65B9\u89C6\u9891\u6D41\uFF0C\u6309\u5E7F\u544A\u652F\u6301\u6863 2/3 \u8BA1" : "YouTube \u7B49\u89C6\u9891\u64AD\u653E\uFF082013\u20132017 \u4E0E\u97F3\u9891\u540C\u6743\uFF09",
      refPoints: refStreamsM * 1e6 * mix.video / (sd.video ?? sd.ad)
    });
  }
  const total = rows.reduce((t, r) => t + r.refPoints, 0);
  return rows.map(({ refPoints, ...r }) => ({ ...r, typicalShare: total > 0 ? refPoints / total : 0 }));
}
function refPointScale(year) {
  const refs = refsFor(year);
  const rows = conversionRows(year);
  let total = 0;
  for (const r of rows) total += r.typicalShare * 0;
  const sd = streamDivisors(year);
  const airDiv = evalCurve(AIRPLAY_DIVISOR, year);
  total += refs.sales;
  total += refs.airplay * 1e6 / airDiv;
  if (year <= 1970) total += refs.jukebox * 1e6 / evalCurve(JUKEBOX_DIVISOR, year);
  if (sd) {
    const mix = streamMixFor(year);
    total += refs.streamsRaw * 1e6 * mix.paid / sd.paid;
    total += refs.streamsRaw * 1e6 * mix.ad / sd.ad;
    if (sd.programmed !== null) total += refs.streamsRaw * 1e6 * mix.programmed / sd.programmed;
    total += refs.streamsRaw * 1e6 * mix.video / (sd.video ?? sd.ad);
  }
  return total;
}
function formulaFor(year) {
  return { era: eraForYear(year), rows: conversionRows(year), refs: refsFor(year), refScale: refPointScale(year) };
}
function radioLandscape(year) {
  return RADIO_BY_ERA[eraForYear(year).id] ?? RADIO_BY_ERA.e2018;
}
function radioFit(genre, year) {
  const ls = radioLandscape(year);
  const alias = RADIO_GENRE_ALIAS[genre] ?? [];
  let raw = 0;
  for (const f of ls.formats) {
    if (f.genres.includes(genre)) raw += f.share;
    else if (alias.some((g) => f.genres.includes(g))) raw += f.share * 0.6;
  }
  return clamp(0.84 + 0.72 * Math.pow(raw, 0.82), 0.84, 1.24);
}
function allTimeCoefficient(year) {
  if (year < 1958) return 0;
  const v = evalCurve(ALLTIME_ANCHORS, year);
  return Math.max(0, Math.round(v * 100) / 100);
}
function dollarScale(year) {
  return evalCurve(DOLLAR_SCALE, year);
}
function streamRates(year) {
  return {
    paid: evalCurve([[2013, 42e-4], [2016, 4e-3], [2020, 38e-4], [2025, 4e-3], [2040, 42e-4]], year),
    ad: evalCurve([[2013, 11e-4], [2020, 12e-4], [2040, 13e-4]], year),
    video: evalCurve([[2013, 9e-4], [2020, 1e-3], [2040, 11e-4]], year)
  };
}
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
function formatPrice(id, year, tier = "standard") {
  const base = evalCurve(FORMAT_MAP[id].price, year);
  const mult = tier === "low" ? 0.84 : tier === "premium" ? 1.2 : 1;
  return Math.max(0.25, base * mult);
}
function formatCost(id, year) {
  return evalCurve(FORMAT_MAP[id].cost, year);
}
function suggestFormats(kind, year) {
  const list = availableFormats(kind, year).map((f) => ({ id: f.id, d: formatDemand(f.id, year) })).sort((a, b) => b.d - a.d);
  if (list.length === 0) return [];
  const max = list[0].d;
  return list.filter((x, i) => i === 0 || x.d >= max * 0.22).map((x) => x.id);
}
function channelAvailable(id, year) {
  const c = CHANNEL_MAP[id];
  return year >= c.from && year <= c.to;
}
function channelStrength(id, year) {
  return evalCurve(CHANNEL_MAP[id].strength, year);
}
function channelCost(id, level, year) {
  if (level <= 0) return 0;
  return Math.round(CHANNEL_MAP[id].costBase * CH_LEVEL_COST[level] * dollarScale(year));
}
function availableChannels(year) {
  return CHANNELS.filter((c) => channelAvailable(c.id, year)).map((c) => c.id);
}
function specialAvailable(id, year) {
  const sp = SPECIAL_MAP[id];
  return year >= sp.from && year <= sp.to;
}
function specialStrength(id, year) {
  return evalCurve(SPECIAL_MAP[id].strength, year);
}
function specialCost(id, year) {
  return Math.round(SPECIAL_MAP[id].costBase * dollarScale(year));
}
function buildPointsBreakdown(metrics, year) {
  const rows = conversionRows(year);
  const raw = rows.map((r) => {
    let metric = 0;
    let coeff = r.coefficient;
    let metricLabel = r.metricLabel;
    switch (r.key) {
      case "sales":
        metric = metrics.units ?? 0;
        coeff = 1;
        metricLabel = "\u4EFD";
        break;
      case "airplay":
        metric = metrics.airplay ?? 0;
        coeff = 1e6 / r.divisor;
        metricLabel = "\u767E\u4E07\u542C\u4F17";
        break;
      case "jukebox":
        metric = metrics.jukebox ?? 0;
        coeff = 1e6 / r.divisor;
        metricLabel = "\u767E\u4E07\u6307\u6570";
        break;
      case "paid":
        metric = metrics.streamsPaid ?? 0;
        metricLabel = "\u6B21\u64AD\u653E";
        break;
      case "ad":
        metric = metrics.streamsAd ?? 0;
        metricLabel = "\u6B21\u64AD\u653E";
        break;
      case "programmed":
        metric = metrics.streamsProgrammed ?? 0;
        metricLabel = "\u6B21\u64AD\u653E";
        break;
      case "video":
        metric = metrics.streamsVideo ?? 0;
        metricLabel = "\u6B21\u64AD\u653E";
        break;
    }
    const points = metric * coeff;
    return { key: r.key, label: r.label, metric, metricLabel, coefficient: coeff, points };
  });
  const total = raw.reduce((t, x) => t + x.points, 0);
  const breakdown = raw.map((x) => ({ ...x, share: total > 0 ? x.points / total : 0 }));
  return { points: total, breakdown };
}
function deriveMetricsFromPoints(points, year, skew) {
  const refs = refsFor(year);
  const mix = streamMixFor(year);
  const rows = conversionRows(year);
  const items = rows.map((r) => {
    let refMetric = 0;
    switch (r.key) {
      case "sales":
        refMetric = refs.sales;
        break;
      case "airplay":
        refMetric = refs.airplay;
        break;
      case "jukebox":
        refMetric = refs.jukebox;
        break;
      case "paid":
        refMetric = refs.streamsRaw * 1e6 * mix.paid;
        break;
      case "ad":
        refMetric = refs.streamsRaw * 1e6 * mix.ad;
        break;
      case "programmed":
        refMetric = refs.streamsRaw * 1e6 * mix.programmed;
        break;
      case "video":
        refMetric = refs.streamsRaw * 1e6 * mix.video;
        break;
    }
    const k = r.key === "paid" || r.key === "ad" || r.key === "programmed" ? skew.streams : r.key === "video" ? skew.video : skew[r.key] ?? 1;
    const typPoints = refMetric * r.coefficient;
    return { r, weight: Math.max(0, typPoints * (k ?? 1)) };
  });
  const wSum = items.reduce((t, x) => t + x.weight, 0) || 1;
  const out = { units: 0, airplay: 0, jukebox: 0, streamsPaid: 0, streamsAd: 0, streamsProgrammed: 0, streamsVideo: 0, streamsTotal: 0, streamsWeighted: 0 };
  for (const it of items) {
    const pts = points * (it.weight / wSum);
    const metric = pts / it.r.coefficient;
    switch (it.r.key) {
      case "sales":
        out.units = metric;
        break;
      case "airplay":
        out.airplay = metric;
        break;
      case "jukebox":
        out.jukebox = metric;
        break;
      case "paid":
        out.streamsPaid = metric;
        break;
      case "ad":
        out.streamsAd = metric;
        break;
      case "programmed":
        out.streamsProgrammed = metric;
        break;
      case "video":
        out.streamsVideo = metric;
        break;
    }
  }
  out.streamsTotal = out.streamsPaid + out.streamsAd + out.streamsProgrammed + out.streamsVideo;
  out.streamsWeighted = weightedStreams({ paid: out.streamsPaid, ad: out.streamsAd, video: out.streamsVideo, programmed: out.streamsProgrammed }, year);
  return out;
}
function albumUnitsSplit(year, chartUnits) {
  const mode = albumModeFor(year);
  if (mode === "pure") return { units: chartUnits, tea: 0, sea: 0 };
  const pureShare = year <= 2017 ? 0.62 : year <= 2025 ? 0.42 : 0.38;
  const teaShare = year <= 2017 ? 0.08 : year <= 2025 ? 0.07 : 0.06;
  const seaShare = 1 - pureShare - teaShare;
  return { units: chartUnits * pureShare, tea: chartUnits * teaShare, sea: chartUnits * seaShare };
}
var ERAS, REF_SALES, REF_AIRPLAY, REF_JUKEBOX, REF_STREAMS_W, REF_STREAMS_RAW, REF_ALBUM, AIRPLAY_DIVISOR, JUKEBOX_DIVISOR, RADIO_BY_ERA, RADIO_GENRE_ALIAS, genreFitLabel, ALLTIME_ANCHORS, DOLLAR_SCALE, FORMATS, FORMAT_MAP, CHANNELS, CHANNEL_MAP, CH_LEVEL_FRAC, CH_LEVEL_COST, SPECIALS, SPECIAL_MAP, EDITION_LABEL;
var init_eras = __esm({
  "src/game/eras.ts"() {
    "use strict";
    init_rng();
    ERAS = [
      {
        id: "e1950",
        from: 1950,
        to: 1957,
        name: "\u7545\u9500\u699C\u65F6\u4EE3",
        tagline: "\u5B9E\u4F53\u4E3A\u738B \xB7 \u7559\u58F0\u673A\u4E0E\u70B9\u5531\u673A",
        desc: "\u6218\u540E\u5531\u7247\u4E1A\u8FCE\u6765\u9EC4\u91D1\u671F\uFF0C45 \u8F6C\u5355\u66F2\u4E0E\u5BC6\u7EB9\u9ED1\u80F6 LP \u6210\u4E3A\u4E3B\u89D2\u3002\u699C\u5355\u51E0\u4E4E\u5B8C\u5168\u7531\u5B9E\u4F53\u5531\u7247\u9500\u91CF\u51B3\u5B9A\uFF0C\u70B9\u5531\u673A\u4E0E\u7535\u53F0\u53EA\u662F\u914D\u89D2\uFF1B\u7535\u89C6\u6B63\u5728\u8D70\u8FDB\u5343\u5BB6\u4E07\u6237\uFF0C\u4F46\u7535\u89C6\u6253\u6B4C\u8FD8\u672A\u6210\u4E3A\u4E3B\u6D41\u3002",
        singleChartName: "\u7545\u9500\u5355\u66F2\u699C",
        albumChartName: "\u7545\u9500\u4E13\u8F91\u699C",
        albumMode: "pure",
        theme: { accent: "#b5442c", accent2: "#2f6f68", gold: "#c08a2e", heroFrom: "#7d2a1c", heroTo: "#c5643a", chip: "#f3d9c4", decor: "sunburst" }
      },
      {
        id: "e1958",
        from: 1958,
        to: 1969,
        name: "Hot 100 \u521B\u520A",
        tagline: "\u6447\u6EDA\u9769\u547D \xB7 \u7535\u53F0\u4E0E\u5B9E\u4F53\u5E73\u5206\u79CB\u8272",
        desc: "1958 \u5E74\uFF0CBillboard \u628A\u9500\u91CF\u3001\u7535\u53F0\u70B9\u64AD\u4E0E\u70B9\u5531\u673A\u6570\u636E\u5408\u5E76\u4E3A\u5168\u65B0\u7684 Hot 100\u3002\u6447\u6EDA\u4E50\u5F15\u7206\u9752\u6625\u98CE\u66B4\uFF0C\u82F1\u4F26\u5165\u4FB5\u5E2D\u5377\u5168\u7F8E\uFF1B\u7535\u89C6\u6253\u6B4C\u6210\u4E3A\u6B4C\u624B\u8D70\u7EA2\u7684\u5FC5\u7ECF\u4E4B\u8DEF\uFF0C\u4E00\u5F20\u4E13\u8F91\u4E5F\u5F00\u59CB\u80FD\u5356\u51FA\u60CA\u4EBA\u7684\u6570\u5B57\u3002",
        singleChartName: "Hot 100",
        albumChartName: "Billboard 200",
        albumMode: "pure",
        theme: { accent: "#c14a2a", accent2: "#7a6a2f", gold: "#c8962e", heroFrom: "#8a3a1c", heroTo: "#d6833d", chip: "#f6dcc0", decor: "stripes" }
      },
      {
        id: "e1970",
        from: 1970,
        to: 1979,
        name: "FM \u4E0E\u8FEA\u65AF\u79D1",
        tagline: "\u4E13\u8F91\u65F6\u4EE3 \xB7 \u821E\u6C60\u9769\u547D",
        desc: "FM \u7ACB\u4F53\u58F0\u7535\u53F0\u4E0E\u9AD8\u4FDD\u771F\u97F3\u54CD\u666E\u53CA\uFF0C\u4E13\u8F91\u5F00\u59CB\u6BD4\u5355\u66F2\u66F4\u8D5A\u94B1\u3002\u8FEA\u65AF\u79D1\u3001\u653E\u514B\u4E0E\u534E\u4E3D\u6447\u6EDA\u8F6E\u756A\u767B\u573A\uFF0C\u5531\u7247\u516C\u53F8\u613F\u610F\u82B1\u5927\u94B1\u628A\u827A\u4EBA\u9001\u8FDB\u5F55\u97F3\u68DA\u2014\u2014\u53EA\u8981\u4ED6\u4EEC\u80FD\u5199\u51FA\u4E00\u5F20\u5B8C\u6574\u7684\u4E13\u8F91\u3002",
        singleChartName: "Hot 100",
        albumChartName: "Billboard 200",
        albumMode: "pure",
        theme: { accent: "#b9771f", accent2: "#8a3d2a", gold: "#d3a237", heroFrom: "#7a4318", heroTo: "#cf8d36", chip: "#f4e0b5", decor: "vinyl" }
      },
      {
        id: "e1980",
        from: 1980,
        to: 1989,
        name: "MTV \u4E0E\u78C1\u5E26",
        tagline: "\u89C6\u89C9\u5148\u884C \xB7 \u968F\u8EAB\u542C\u6D6A\u6F6E",
        desc: "MTV \u5F00\u64AD\uFF0C\u97F3\u4E50\u5F55\u5F71\u5E26\u6210\u4E3A\u8D85\u7EA7\u5BA3\u4F20\u6B66\u5668\uFF1A\u62CD\u4E00\u652F\u9177 MV\uFF0C\u7535\u53F0\u4E0E\u5531\u7247\u5E97\u90FD\u4F1A\u4E3A\u4F60\u5F00\u95E8\u3002\u78C1\u5E26\u968F\u8EAB\u542C\u8BA9\u4E13\u8F91\u9500\u91CF\u51B2\u5411\u65B0\u9AD8\uFF0C\u5408\u6210\u5668\u6D41\u884C\u4E0E\u6D41\u884C\u91D1\u5C5E\u5360\u9886\u6392\u884C\u699C\u3002",
        singleChartName: "Hot 100",
        albumChartName: "Billboard 200",
        albumMode: "pure",
        theme: { accent: "#d13c8a", accent2: "#1f8fa8", gold: "#e6b84a", heroFrom: "#3d1e66", heroTo: "#c03a86", chip: "#f2d3e8", decor: "grid" }
      },
      {
        id: "e1990",
        from: 1990,
        to: 1998,
        name: "SoundScan \u5B9E\u9500\u65F6\u4EE3",
        tagline: "\u6761\u5F62\u7801\u9769\u547D \xB7 \u5355\u66F2\u7684\u9EC4\u91D1\u5E74\u4EE3",
        desc: "1991 \u5E74\uFF0CSoundScan \u5F00\u59CB\u7528\u6761\u5F62\u7801\u7EDF\u8BA1\u6BCF\u5468\u771F\u5B9E\u9500\u91CF\uFF0C\u699C\u5355\u9020\u5047\u6210\u4E3A\u5386\u53F2\u3002CD \u4E0E\u78C1\u5E26\u5355\u66F2\u5356\u5F97\u706B\u70ED\uFF1A\u4E00\u5F20\u70ED\u95E8\u5355\u66F2\u5F80\u5F80\u642D\u914D\u591A\u9996 B \u9762\u4E0E\u6DF7\u97F3\u7248\u672C\uFF0C\u7C89\u4E1D\u4F1A\u4E3A\u4E0D\u540C\u7248\u672C\u53CD\u590D\u8D2D\u4E70\u3002\u7535\u53F0\u4E0E\u5B9E\u9500\u540C\u6837\u91CD\u8981\u3002",
        singleChartName: "Hot 100",
        albumChartName: "Billboard 200",
        albumMode: "pure",
        theme: { accent: "#4d3fae", accent2: "#1f8a88", gold: "#c9a03c", heroFrom: "#231b5c", heroTo: "#5a49b5", chip: "#ddd9f4", decor: "dots" }
      },
      {
        id: "e1999",
        from: 1999,
        to: 2004,
        name: "\u7535\u53F0\u7EDF\u6CBB\u65F6\u4EE3",
        tagline: "\u5B9E\u4F53\u5355\u66F2\u5D29\u584C \xB7 \u5F97\u7535\u53F0\u8005\u5F97\u5929\u4E0B",
        desc: "CD \u5355\u66F2\u4EF7\u683C\u865A\u9AD8\u3001\u5B9E\u4F53\u5355\u66F2\u5E02\u573A\u5D29\u584C\uFF0C\u800C\u6570\u5B57\u4E0B\u8F7D\u8FD8\u6CA1\u88AB\u8BA1\u5165\u699C\u5355\u2014\u2014\u8FD9\u662F\u7535\u53F0\u7684\u7EDD\u5BF9\u9EC4\u91D1\u65F6\u4EE3\u3002Hot 100 \u7EA6\u56DB\u5206\u4E4B\u4E09\u7684\u70B9\u6570\u6765\u81EA\u7535\u53F0\u64AD\u653E\uFF0C\u53EA\u8981\u6253\u8FDB\u5168\u56FD\u7535\u53F0\u64AD\u653E\u5217\u8868\uFF0C\u5C31\u80FD\u7EDF\u6CBB\u699C\u5355\u957F\u8FBE\u6570\u6708\u3002",
        singleChartName: "Hot 100",
        albumChartName: "Billboard 200",
        albumMode: "pure",
        theme: { accent: "#3a7bb5", accent2: "#c46a2b", gold: "#d0b04b", heroFrom: "#173a5e", heroTo: "#4a8cc7", chip: "#d4e4f3", decor: "stripes" }
      },
      {
        id: "e2005",
        from: 2005,
        to: 2012,
        name: "\u6570\u5B57\u4E0B\u8F7D\u65F6\u4EE3",
        tagline: "iTunes \u9769\u547D \xB7 \u5355\u66F2\u91CD\u65B0\u5D1B\u8D77",
        desc: "iPod \u4E0E iTunes \u6539\u53D8\u4E86\u542C\u6B4C\u65B9\u5F0F\uFF0C\u6570\u5B57\u5355\u66F2\u9500\u91CF\u9996\u6B21\u8BA1\u5165 Hot 100\uFF0C\u4E0E\u7535\u53F0\u6536\u542C\u5206\u5EAD\u6297\u793C\u3002\u4F60\u53EF\u4EE5\u53EA\u82B1 99 \u7F8E\u5206\u4E70\u4E00\u9996\u6B4C\uFF0C\u4E0D\u5FC5\u518D\u4E70\u6574\u5F20\u4E13\u8F91\uFF1B\u793E\u4EA4\u7F51\u7EDC\u4E0E\u7F51\u7EDC\u89C6\u9891\u4E5F\u5F00\u59CB\u6210\u4E3A\u6B4C\u624B\u5FC5\u987B\u7ECF\u8425\u7684\u65B0\u9635\u5730\u3002",
        singleChartName: "Hot 100",
        albumChartName: "Billboard 200",
        albumMode: "pure",
        theme: { accent: "#2f7fd0", accent2: "#8b95a8", gold: "#c2c9d6", heroFrom: "#1b2f4f", heroTo: "#3f86d2", chip: "#d7e3f2", decor: "grid" }
      },
      {
        id: "e2013",
        from: 2013,
        to: 2017,
        name: "\u6D41\u5A92\u4F53\u5D1B\u8D77 \xB7 YouTube \u65F6\u4EE3",
        tagline: "\u89C6\u9891\u5F15\u7206\u6D41\u884C \xB7 \u7F51\u7EA2\u9020\u661F",
        desc: "2013 \u5E74\uFF0C\u6D41\u5A92\u4F53\u64AD\u653E\u9996\u6B21\u8BA1\u5165 Hot 100\uFF01YouTube \u7B49\u89C6\u9891\u5E73\u53F0\u7684\u6743\u91CD\u6781\u9AD8\uFF1A\u4E00\u652F\u7206\u7EA2\u7684\u5B98\u65B9 MV\uFF0C\u6216\u4E0E\u7F51\u7EA2\u5408\u4F5C\u7684\u6076\u641E\u89C6\u9891\uFF0C\u5C31\u80FD\u8BA9\u5355\u66F2\u4E00\u591C\u8D77\u98DE\u3002\u6570\u5B57\u4E0B\u8F7D\u4ECD\u5360\u4E00\u5E2D\u4E4B\u5730\uFF0C\u7535\u53F0\u5F71\u54CD\u529B\u7EE7\u7EED\u4E0B\u6ED1\u3002\u4E13\u8F91\u699C\u4ECE 2014 \u5E74\u8D77\u628A\u6570\u5B57\u5355\u66F2\u9500\u91CF\u4E0E\u6D41\u5A92\u4F53\u6298\u7B97\u4E3A\u201C\u6D88\u8D39\u91CF\u201D\u3002",
        singleChartName: "Hot 100",
        albumChartName: "Billboard 200",
        albumMode: "consumption_1500",
        theme: { accent: "#e0393e", accent2: "#2c2c34", gold: "#f0c14b", heroFrom: "#22222a", heroTo: "#d43a3e", chip: "#f0d9d9", decor: "dots" }
      },
      {
        id: "e2018",
        from: 2018,
        to: 2029,
        name: "\u6D41\u5A92\u4F53\u6362\u7B97\u65F6\u4EE3",
        tagline: "\u64AD\u653E\u5373\u9500\u91CF \xB7 TikTok \u4E0E\u6B4C\u5355\u7684\u5929\u4E0B",
        desc: "\u6D41\u5A92\u4F53\u6210\u4E3A Hot 100 \u7684\u7EDD\u5BF9\u6838\u5FC3\uFF1A\u4ED8\u8D39\u8BA2\u9605\u64AD\u653E\u6743\u91CD\u6700\u9AD8\uFF0C\u5E7F\u544A\u652F\u6301\u7684\u97F3\u9891\u6B21\u4E4B\uFF0C\u89C6\u9891\u64AD\u653E\u6743\u91CD\u6700\u4F4E\u3002\u4E13\u8F91\u699C\u91C7\u7528\u5168\u65B0\u7684\u6D88\u8D39\u91CF\u89C4\u5219\u2014\u20141250 \u6B21\u4ED8\u8D39\u64AD\u653E\u6216 3750 \u6B21\u5E7F\u544A\u64AD\u653E\u6298\u7B97 1 \u5F20\u4E13\u8F91\uFF0C10 \u9996\u6570\u5B57\u5355\u66F2\u6298\u7B97 1 \u5F20\u4E13\u8F91\u3002TikTok \u6311\u6218\u8D5B\u4E0E\u6D41\u5A92\u4F53\u9996\u9875\u63A8\u8350\u4F4D\u6210\u4E3A\u9020\u661F\u673A\u5668\uFF0C\u5B9E\u4F53\u5531\u7247\u5219\u6210\u4E86\u7C89\u4E1D\u6536\u85CF\u54C1\u3002",
        singleChartName: "Hot 100",
        albumChartName: "Billboard 200",
        albumMode: "consumption_1250",
        theme: { accent: "#7c4dff", accent2: "#00c2a8", gold: "#ffd166", heroFrom: "#1a1238", heroTo: "#5b3bd6", chip: "#e3dcff", decor: "wave" }
      },
      {
        id: "e2030",
        from: 2030,
        to: 2099,
        name: "\u540E\u6D41\u5A92\u4F53\u65F6\u4EE3",
        tagline: "\u7B97\u6CD5\u3001\u4E92\u52A8\u4E0E\u865A\u62DF\u821E\u53F0",
        desc: "\u6D41\u5A92\u4F53\u4F9D\u7136\u662F\u6D41\u884C\u97F3\u4E50\u7684\u8840\u6DB2\uFF0C\u4F46\u89C4\u5219\u4ECD\u5728\u6D41\u52A8\uFF1A\u4E92\u52A8\u5185\u5BB9\u3001\u865A\u62DF\u6F14\u51FA\u4E0E\u793E\u4EA4\u5316\u542C\u6B4C\u6B63\u5728\u91CD\u65B0\u5206\u914D\u6CE8\u610F\u529B\u3002\u65E0\u8BBA\u5F62\u5F0F\u600E\u4E48\u53D8\uFF0C\u597D\u6B4C\u3001\u6293\u8033\u7684\u526F\u6B4C\u4E0E\u613F\u610F\u4E3A\u4F60\u53CD\u590D\u64AD\u653E\u7684\u542C\u4F17\uFF0C\u6C38\u8FDC\u662F\u6700\u786C\u7684\u901A\u8D27\u3002",
        singleChartName: "Hot 100",
        albumChartName: "Billboard 200",
        albumMode: "consumption_1250",
        theme: { accent: "#00a896", accent2: "#ff6b9d", gold: "#ffd166", heroFrom: "#062a2b", heroTo: "#0a7d7a", chip: "#cdeeea", decor: "wave" }
      }
    ];
    REF_SALES = [
      [1950, 2e5],
      [1955, 235e3],
      [1958, 26e4],
      [1965, 28e4],
      [1969, 29e4],
      [1975, 32e4],
      [1980, 27e4],
      [1985, 25e4],
      [1992, 27e4],
      [1996, 26e4],
      [1998, 24e4],
      [1999, 45e3],
      [2002, 35e3],
      [2004, 3e4],
      [2005, 15e4],
      [2008, 225e3],
      [2010, 25e4],
      [2012, 26e4],
      [2014, 185e3],
      [2017, 13e4],
      [2018, 55e3],
      [2020, 35e3],
      [2024, 3e4],
      [2026, 27e3],
      [2030, 26e3],
      [2050, 24e3]
    ];
    REF_AIRPLAY = [
      [1950, 20],
      [1958, 50],
      [1965, 60],
      [1975, 70],
      [1982, 78],
      [1992, 80],
      [1998, 85],
      [1999, 95],
      [2001, 100],
      [2004, 98],
      [2008, 95],
      [2012, 92],
      [2015, 88],
      [2018, 78],
      [2022, 72],
      [2026, 68],
      [2030, 66],
      [2050, 60]
    ];
    REF_JUKEBOX = [[1950, 30], [1960, 32], [1972, 30]];
    REF_STREAMS_W = [
      [2012, 0],
      [2013, 12],
      [2015, 16],
      [2017, 20],
      [2018, 32],
      [2020, 40],
      [2024, 42],
      [2026, 43],
      [2030, 43],
      [2050, 44]
    ];
    REF_STREAMS_RAW = [
      [2012, 0],
      [2013, 24],
      [2015, 32],
      [2017, 38],
      [2018, 48],
      [2020, 58],
      [2024, 62],
      [2026, 63],
      [2030, 64],
      [2050, 66]
    ];
    REF_ALBUM = [
      [1950, 6e4],
      [1955, 85e3],
      [1960, 15e4],
      [1968, 19e4],
      [1973, 23e4],
      [1978, 25e4],
      [1983, 21e4],
      [1991, 24e4],
      [1995, 28e4],
      [2e3, 3e5],
      [2002, 26e4],
      [2005, 2e5],
      [2009, 16e4],
      [2012, 15e4],
      [2013, 145e3],
      [2016, 135e3],
      [2018, 125e3],
      [2020, 115e3],
      [2024, 105e3],
      [2026, 102e3],
      [2030, 1e5],
      [2050, 95e3]
    ];
    AIRPLAY_DIVISOR = [
      [1950, 1700],
      [1957, 1500],
      [1958, 235],
      [1970, 233],
      [1979, 240],
      [1980, 288],
      [1991, 320],
      [1998, 345],
      [1999, 720],
      [2e3, 780],
      [2001, 800],
      [2004, 800],
      [2005, 435],
      [2008, 400],
      [2012, 385],
      [2013, 600],
      [2017, 645],
      [2018, 1538],
      [2020, 1613],
      [2025, 1667],
      [2026, 700],
      [2050, 700]
    ];
    JUKEBOX_DIVISOR = [[1950, 1280], [1958, 1333], [1965, 1800], [1969, 2600], [1970, 4e3]];
    RADIO_BY_ERA = {
      e1950: {
        eraId: "e1950",
        title: "AM \u7535\u53F0\u4E0E\u5730\u65B9 DJ \u7684\u5929\u4E0B",
        note: "\u7535\u89C6\u5C1A\u672A\u666E\u53CA\uFF0C\u7535\u53F0\u662F\u5BB6\u5EAD\u5A31\u4E50\u4E2D\u5FC3\u3002\u5927\u90FD\u5E02\u7684\u72EC\u7ACB DJ \u53EF\u4EE5\u51ED\u4E2A\u4EBA\u559C\u597D\u6367\u7EA2\u4E00\u9996\u6B4C\uFF0C\u4E5F\u50AC\u751F\u4E86\u6700\u65E9\u7684\u201C\u6253\u70B9\u201D\u4E11\u95FB\u3002",
        formats: [
          { name: "\u6D41\u884C/Top 40 \u7535\u53F0", share: 0.38, genres: ["pop", "rnb", "country"], note: "\u7EFC\u5408\u6D41\u884C\u699C\uFF0C\u9752\u5C11\u5E74\u542C\u4F17\u589E\u957F\u6700\u5FEB" },
          { name: "\u4E61\u6751\u97F3\u4E50\u7535\u53F0", share: 0.2, genres: ["country", "folk"], note: "\u6DF1\u5165\u5357\u90E8\u4E0E\u4E2D\u897F\u90E8\u7684\u4E61\u6751\u542C\u4F17" },
          { name: "\u8282\u594F\u5E03\u9C81\u65AF\u7535\u53F0", share: 0.17, genres: ["rnb", "soul", "jazz"], note: "\u5F53\u65F6\u88AB\u79F0\u4F5C\u201CRace Music\u201D\u7684\u72EC\u7ACB\u7535\u53F0\u7F51" },
          { name: "\u6210\u4EBA\u6292\u60C5/\u6807\u51C6\u66F2\u7535\u53F0", share: 0.15, genres: ["jazz", "pop", "folk"], note: "\u5927\u4E50\u961F\u4E0E\u6C40\u6F58\u5DF7\u5F0F\u6292\u60C5\u6B4C" },
          { name: "\u65B0\u5174\u6447\u6EDA\u7535\u53F0", share: 0.1, genres: ["rock", "country"], note: "\u72EC\u7ACB\u5382\u724C\u9760\u5B83\u628A\u6447\u6EDA\u9001\u8FDB\u4E3B\u6D41" }
        ]
      },
      e1958: {
        eraId: "e1958",
        title: "Top 40 AM \u9EC4\u91D1\u5E74\u4EE3",
        note: "Top 40 \u5FAA\u73AF\u64AD\u653E\u699C\u5355\u70ED\u5355\uFF0C\u662F Hot 100 \u64AD\u653E\u91CF\u7684\u4E3B\u529B\uFF1BFM \u5730\u4E0B\u6447\u6EDA\u7535\u53F0\u5F00\u59CB\u5438\u5F15\u6587\u827A\u9752\u5E74\uFF0C\u7075\u9B42\u4E50\u7535\u53F0\u5219\u8BA9 R&B \u8D70\u5411\u5168\u56FD\u3002",
        formats: [
          { name: "Top 40 AM \u7535\u53F0", share: 0.42, genres: ["pop", "rock", "soul", "rnb"], note: "\u5FAA\u73AF\u64AD\u653E\u6392\u884C\u699C\u70ED\u5355\uFF0C\u9752\u5C11\u5E74\u4EBA\u624B\u4E00\u53F0\u6676\u4F53\u7BA1\u6536\u97F3\u673A" },
          { name: "\u4E61\u6751\u7535\u53F0", share: 0.16, genres: ["country", "folk"], note: "\u7EB3\u4EC0\u7EF4\u5C14\u4F53\u7CFB\uFF0C\u5FE0\u8BDA\u5EA6\u6781\u9AD8" },
          { name: "R&B/\u7075\u9B42\u7535\u53F0", share: 0.16, genres: ["soul", "rnb", "funk"], note: "\u6469\u57CE\u4E0E\u5357\u65B9\u7075\u9B42\u4E50\u7684\u5168\u56FD\u6269\u97F3\u5668" },
          { name: "FM \u4E13\u8F91\u6447\u6EDA\u7535\u53F0", share: 0.12, genres: ["rock", "folk", "grunge", "metal"], note: "\u64AD\u5B8C\u6574\u4E13\u8F91\u3001\u4E0D\u64AD\u5E7F\u544A\u7684\u201C\u5730\u4E0B\u201D\u7535\u53F0" },
          { name: "\u6210\u4EBA\u6292\u60C5/\u7235\u58EB\u7535\u53F0", share: 0.09, genres: ["jazz", "pop", "folk"], note: "\u6807\u51C6\u66F2\u4E0E\u8F7B\u677E\u542C" },
          { name: "\u5927\u5B66/\u6C11\u8C23\u7535\u53F0", share: 0.05, genres: ["folk", "rock", "jazz"], note: "\u6C11\u8C23\u590D\u5174\u4E0E\u53CD\u6218\u8FD0\u52A8\u7684\u9635\u5730" }
        ]
      },
      e1970: {
        eraId: "e1970",
        title: "FM \u7ACB\u4F53\u58F0\u4E0E\u4E13\u8F91\u6447\u6EDA",
        note: "FM \u7535\u53F0\u666E\u53CA\uFF0C\u4E13\u8F91\u6447\u6EDA\uFF08AOR\uFF09\u8BA9\u827A\u4EBA\u53EF\u4EE5\u9760\u4E00\u5F20\u4E13\u8F91\u800C\u4E0D\u662F\u4E00\u9996\u5355\u66F2\u6210\u540D\uFF1B\u8FEA\u65AF\u79D1\u7535\u53F0\u4E0E R&B \u7535\u53F0\u5219\u7EDF\u6CBB\u821E\u6C60\u4E0E\u57CE\u5E02\u3002",
        formats: [
          { name: "FM \u4E13\u8F91\u6447\u6EDA (AOR)", share: 0.24, genres: ["rock", "folk", "metal", "grunge", "punk"], note: "\u64AD\u4E13\u8F91\u6DF1\u8F68\uFF0C\u821E\u53F0\u578B\u4E50\u961F\u7684\u798F\u97F3" },
          { name: "Top 40/\u6D41\u884C\u7535\u53F0", share: 0.22, genres: ["pop", "soul", "rnb", "disco"], note: "\u4ECD\u7136\u6700\u8D5A\u94B1\u7684\u5355\u66F2\u96C6\u6563\u5730" },
          { name: "R&B/\u7075\u9B42\u7535\u53F0", share: 0.17, genres: ["soul", "rnb", "funk", "disco", "hiphop"], note: "\u653E\u514B\u4E0E\u7075\u9B42\u4E50\u7684\u4E3B\u573A" },
          { name: "\u4E61\u6751\u7535\u53F0", share: 0.15, genres: ["country", "folk"], note: "\u7A33\u5B9A\u800C\u5E9E\u5927\u7684\u57FA\u672C\u76D8" },
          { name: "\u8FEA\u65AF\u79D1/\u821E\u66F2\u7535\u53F0", share: 0.11, genres: ["disco", "funk", "soul", "latin"], note: "\u5927\u90FD\u5E02 Mix Show \u4E0E\u4FF1\u4E50\u90E8\u8054\u52A8" },
          { name: "\u6210\u4EBA\u6292\u60C5/\u8F7B\u677E\u7535\u53F0", share: 0.08, genres: ["pop", "jazz", "folk"], note: "\u529E\u516C\u5BA4\u4E0E\u8F66\u8F7D\u80CC\u666F\u97F3" },
          { name: "\u7235\u58EB/\u5927\u5B66\u7535\u53F0", share: 0.03, genres: ["jazz", "folk", "rock"], note: "\u878D\u5408\u7235\u58EB\u4E0E\u524D\u536B\u5B9E\u9A8C" }
        ]
      },
      e1980: {
        eraId: "e1980",
        title: "Top 40\u3001Urban \u4E0E AOR \u4E09\u8DB3\u9F0E\u7ACB",
        note: "MTV \u51FA\u73B0\u540E\u7535\u53F0\u4F9D\u7136\u662F\u542C\u89C9\u4E3B\u573A\uFF1ATop 40 \u4E0E Urban \u7535\u53F0\u63A8\u52A8\u821E\u66F2\u4E0E R&B \u8DE8\u754C\uFF0CAOR \u7535\u53F0\u5219\u5582\u517B\u6447\u6EDA\u4E0E\u91D1\u5C5E\u3002",
        formats: [
          { name: "Top 40/CHR \u7535\u53F0", share: 0.26, genres: ["pop", "rnb", "synthpop", "disco", "rock"], note: "\u5F53\u4EE3\u6D41\u884C\u70ED\u5355\u699C\uFF08CHR\uFF09" },
          { name: "AOR/\u6447\u6EDA\u7535\u53F0", share: 0.18, genres: ["rock", "metal", "punk", "grunge"], note: "\u5409\u4ED6\u82F1\u96C4\u4E0E\u4F53\u80B2\u573A\u6447\u6EDA" },
          { name: "Urban/\u8282\u594F\u7535\u53F0", share: 0.16, genres: ["rnb", "soul", "funk", "hiphop"], note: "\u563B\u54C8\u4E0E R&B \u8D70\u5411\u4E3B\u6D41\u7684\u5165\u53E3" },
          { name: "\u4E61\u6751\u7535\u53F0", share: 0.15, genres: ["country", "folk"], note: "80 \u5E74\u4EE3\u65B0\u4F20\u7EDF\u4E61\u6751\u590D\u5174" },
          { name: "\u6210\u4EBA\u5F53\u4EE3 AC", share: 0.12, genres: ["pop", "rnb", "jazz", "folk"], note: "25\u201349 \u5C81\u5973\u6027\u542C\u4F17\u4E3A\u4E3B" },
          { name: "\u821E\u66F2/\u4FF1\u4E50\u90E8\u7535\u53F0", share: 0.08, genres: ["disco", "synthpop", "funk", "edm"], note: "12 \u5BF8\u6DF7\u97F3\u4E0E\u4FF1\u4E50\u90E8\u70ED\u5355" },
          { name: "\u5927\u5B66/\u53E6\u7C7B\u7535\u53F0", share: 0.05, genres: ["punk", "rock", "synthpop", "folk"], note: "\u5730\u4E0B\u6447\u6EDA\u4E0E\u5B66\u9662\u6D3E\u7684\u8BD5\u9A8C\u7530" }
        ]
      },
      e1990: {
        eraId: "e1990",
        title: "\u7EC6\u5206\u683C\u5F0F\u4E0E\u7535\u53F0\u96C6\u56E2\u5316\u524D\u591C",
        note: "\u7535\u53F0\u683C\u5F0F\u9AD8\u5EA6\u7EC6\u5206\uFF1A\u53E6\u7C7B\u3001\u90FD\u5E02\u3001\u4E61\u6751\u5404\u6210\u4E00\u6D3E\uFF1BTop 40 \u4E00\u5EA6\u8870\u9000\uFF0C\u76F4\u5230 90 \u5E74\u4EE3\u672B\u88AB\u9752\u5C11\u5E74\u6D41\u884C\u91CD\u65B0\u70B9\u71C3\u3002\u7535\u53F0\u64AD\u653E\u699C\u4E0E Hot 100 \u7D27\u5BC6\u8054\u52A8\u3002",
        formats: [
          { name: "Top 40/Mainstream", share: 0.24, genres: ["pop", "rnb", "synthpop", "hiphop", "rock"], note: "90 \u5E74\u4EE3\u672B\u9752\u5C11\u5E74\u6D41\u884C\u8BA9\u5B83\u91CD\u767B\u738B\u5EA7" },
          { name: "Urban/\u563B\u54C8 R&B", share: 0.18, genres: ["hiphop", "rnb", "soul"], note: "\u563B\u54C8\u9EC4\u91D1\u5E74\u4EE3\u7684\u6700\u5927\u63A8\u624B" },
          { name: "\u4E61\u6751\u7535\u53F0", share: 0.17, genres: ["country", "folk"], note: "90 \u5E74\u4EE3\u4E61\u6751\u5927\u7206\u53D1" },
          { name: "AOR/\u4E3B\u52A8\u6447\u6EDA", share: 0.14, genres: ["rock", "metal", "grunge", "punk"], note: "\u4ECE\u534E\u4E3D\u91D1\u5C5E\u5230\u5783\u573E\u6447\u6EDA" },
          { name: "\u6210\u4EBA\u5F53\u4EE3 AC", share: 0.12, genres: ["pop", "rnb", "jazz", "folk"], note: "\u6292\u60C5\u5927\u6B4C\u7684\u5F52\u5BBF" },
          { name: "\u73B0\u4EE3\u6447\u6EDA/\u53E6\u7C7B", share: 0.09, genres: ["grunge", "punk", "rock", "folk"], note: "Nirvana \u4E4B\u540E\u7684\u53E6\u7C7B\u6D6A\u6F6E" },
          { name: "\u821E\u66F2\u7535\u53F0", share: 0.06, genres: ["disco", "edm", "funk", "latin"], note: "\u6B27\u6D32\u821E\u66F2\u4E0E\u4FF1\u4E50\u90E8\u6587\u5316" }
        ]
      },
      e1999: {
        eraId: "e1999",
        title: "\u7535\u53F0\u96C6\u56E2\u5316 \xB7 \u64AD\u653E\u5217\u8868\u7EDF\u6CBB\u4E00\u5207",
        note: "Clear Channel \u7B49\u5DE8\u5934\u638C\u63A7\u5168\u56FD\u7EDD\u5927\u591A\u6570 Top 40 \u7535\u53F0\uFF0C\u7EDF\u4E00\u7684\u5168\u56FD\u64AD\u653E\u5217\u8868\u8BA9\u4E00\u9996\u6B4C\u80FD\u5728\u6570\u5468\u5185\u94FA\u6EE1\u5168\u7F8E\u2014\u2014\u4E5F\u8BA9\u7535\u53F0\u6253\u70B9\u3001\u201C\u9996\u5468\u52A0\u64AD\u201D\u5408\u7EA6\u4E0E DJ \u5173\u7CFB\u6BD4\u4EE5\u5F80\u4EFB\u4F55\u5E74\u4EE3\u90FD\u503C\u94B1\u3002",
        formats: [
          { name: "Top 40/\u6D41\u884C\u7535\u53F0 (CHR)", share: 0.27, genres: ["pop", "rnb", "synthpop", "latin", "edm"], note: "\u9752\u5C11\u5E74\u5076\u50CF\u4E0E\u6D41\u884C\u5929\u540E\u7684\u4E3B\u6218\u573A" },
          { name: "\u8282\u594F/\u57CE\u5E02\u7535\u53F0", share: 0.2, genres: ["hiphop", "rnb", "soul", "disco", "funk"], note: "\u563B\u54C8\u4E0E R&B \u8DE8\u754C\u7684\u7B2C\u4E00\u68AF\u961F" },
          { name: "\u4E61\u6751\u7535\u53F0", share: 0.18, genres: ["country", "folk"], note: "\u5168\u7F8E\u6700\u5927\u7684\u5355\u4E00\u683C\u5F0F\u4E4B\u4E00" },
          { name: "\u6447\u6EDA/\u53E6\u7C7B\u7535\u53F0", share: 0.13, genres: ["rock", "metal", "punk", "grunge"], note: "\u540E\u5783\u573E\u6447\u6EDA\u4E0E\u65B0\u91D1\u5C5E" },
          { name: "\u6210\u4EBA\u5F53\u4EE3/\u70ED\u95E8\u6210\u4EBA (AC/Hot AC)", share: 0.12, genres: ["pop", "rnb", "folk", "jazz"], note: "\u6210\u4EBA\u542C\u4F17\u7684\u957F\u7EBF\u70ED\u5355\u57FA\u5730" },
          { name: "\u821E\u66F2/\u4FF1\u4E50\u90E8\u7535\u53F0", share: 0.06, genres: ["edm", "disco", "synthpop"], note: "Dance Mix Show \u4E0E\u4FF1\u4E50\u90E8" },
          { name: "\u62C9\u4E01\u7535\u53F0", share: 0.04, genres: ["latin", "reggae", "pop"], note: "\u62C9\u4E01\u6D41\u884C\u5D1B\u8D77\uFF081999 \u5E74\u201C\u62C9\u4E01\u70ED\u6F6E\u201D\uFF09" }
        ]
      },
      e2005: {
        eraId: "e2005",
        title: "\u5DE8\u5934\u7535\u53F0\u4E0E\u201C\u9996\u5468\u5F3A\u63A8\u201D",
        note: "\u7535\u53F0\u4ECD\u662F\u6700\u91CD\u8981\u7684\u66DD\u5149\u6E20\u9053\uFF0CiHeartMedia\uFF08\u539F Clear Channel\uFF09\u7B49\u5DE8\u5934\u63A8\u884C\u201C\u9996\u5468\u9AD8\u9891\u52A0\u64AD\u201D\u5408\u7EA6\uFF1A\u5927\u5382\u724C\u652F\u4ED8\u9AD8\u989D\u8D39\u7528\u6362\u53D6\u9996\u5468\u5F3A\u63A8\uFF0C\u4E4B\u540E\u80FD\u5426\u7559\u4E0B\u5168\u770B\u542C\u4F17\u53CD\u5E94\u3002\u6570\u5B57\u4E0B\u8F7D\u5D1B\u8D77\u540E\uFF0C\u7535\u53F0\u4E0E\u4E0B\u8F7D\u4E92\u76F8\u6210\u5C31\u3002",
        formats: [
          { name: "Top 40/Mainstream", share: 0.25, genres: ["pop", "rnb", "edm", "hiphop", "synthpop"], note: "\u6D41\u884C\u5076\u50CF\u4E0E\u821E\u66F2\u8DE8\u754C" },
          { name: "\u4E61\u6751\u7535\u53F0", share: 0.18, genres: ["country", "folk"], note: "\u6CF0\u52D2\xB7\u65AF\u5A01\u592B\u7279\u4E00\u4EE3\u8DE8\u754C\u4E61\u6751" },
          { name: "Urban/\u8282\u594F\u7535\u53F0", share: 0.17, genres: ["hiphop", "rnb", "soul"], note: "\u5357\u65B9\u563B\u54C8\u4E0E R&B \u7EDF\u6CBB" },
          { name: "Hot AC", share: 0.14, genres: ["pop", "rnb", "folk", "rock"], note: "\u6210\u5E74\u6D41\u884C\u542C\u4F17" },
          { name: "\u6D41\u884C/\u6447\u6EDA/\u53E6\u7C7B", share: 0.13, genres: ["rock", "punk", "grunge", "metal", "folk"], note: "\u53E6\u7C7B\u6447\u6EDA\u4E0E\u6D41\u884C\u6447\u6EDA" },
          { name: "\u821E\u66F2/\u7535\u5B50\u7535\u53F0", share: 0.07, genres: ["edm", "disco", "synthpop", "latin"], note: "2010 \u5E74\u524D\u540E\u7535\u97F3\u6D6A\u6F6E" },
          { name: "\u62C9\u4E01\u7535\u53F0", share: 0.04, genres: ["latin", "reggae"], note: "\u897F\u8BED\u4EBA\u53E3\u589E\u957F\u5E26\u6765\u7684\u7A33\u5B9A\u683C\u5F0F" },
          { name: "\u798F\u97F3/\u6210\u4EBA\u6807\u51C6\u7535\u53F0", share: 0.02, genres: ["soul", "jazz"], note: "\u5C0F\u800C\u5FE0\u8BDA\u7684\u7EC6\u5206\u5E02\u573A" }
        ]
      },
      e2013: {
        eraId: "e2013",
        title: "\u6D41\u5A92\u4F53\u51B2\u51FB\u4E0B\u7684\u7535\u53F0",
        note: "\u6D41\u5A92\u4F53\u9996\u6B21\u8BA1\u5165 Hot 100\uFF0C\u4F46\u7535\u53F0\u4F9D\u7136\u662F\u201C\u4E3B\u6D41\u70ED\u5355\u201D\u7684\u5FC5\u7ECF\u4E4B\u8DEF\uFF1A\u4E00\u9996\u6B4C\u53EF\u4EE5\u5728 YouTube \u7206\u7EA2\uFF0C\u5374\u8981\u9760\u7535\u53F0\u624D\u80FD\u6210\u4E3A\u5168\u6C11\u70ED\u5355\u3002\u5927\u5382\u724C\u4E0E\u7535\u53F0\u96C6\u56E2\u7684\u9996\u5468\u5F3A\u63A8\u5408\u7EA6\u66F4\u52A0\u6602\u8D35\u3002",
        formats: [
          { name: "Top 40/Mainstream", share: 0.24, genres: ["pop", "edm", "rnb", "synthpop", "hiphop"], note: "\u6D41\u884C\u4E0E EDM \u7684\u8DE8\u754C\u821E\u53F0" },
          { name: "\u4E61\u6751\u7535\u53F0", share: 0.19, genres: ["country", "folk"], note: "\u6D41\u5A92\u4F53\u65F6\u4EE3\u53CD\u800C\u9006\u52BF\u58EE\u5927" },
          { name: "Urban/\u8282\u594F", share: 0.16, genres: ["hiphop", "rnb", "soul", "funk"], note: "Trap \u4E0E\u53E6\u7C7B R&B" },
          { name: "Hot AC/\u6210\u4EBA\u6D41\u884C", share: 0.14, genres: ["pop", "rnb", "folk"], note: "\u9002\u5408\u957F\u7EBF\u6536\u542C\u7684\u65CB\u5F8B" },
          { name: "\u53E6\u7C7B/\u6447\u6EDA", share: 0.11, genres: ["rock", "grunge", "punk", "folk", "synthpop"], note: "\u53E6\u7C7B\u6D41\u884C\u4E0E\u72EC\u7ACB\u6447\u6EDA" },
          { name: "\u821E\u66F2/\u7535\u5B50", share: 0.06, genres: ["edm", "disco", "synthpop"], note: "\u97F3\u4E50\u8282\u7535\u97F3\u4F59\u6E29" },
          { name: "\u62C9\u4E01\u7535\u53F0", share: 0.05, genres: ["latin", "reggae", "pop"], note: "\u62C9\u4E01\u6D41\u884C\u84C4\u529B\u671F" },
          { name: "\u6D3B\u8DC3\u6447\u6EDA", share: 0.05, genres: ["rock", "metal"], note: "\u4F53\u80B2\u573A\u6447\u6EDA\u7684\u6B8B\u4F59\u9635\u5730" }
        ]
      },
      e2018: {
        eraId: "e2018",
        title: "\u6D41\u5A92\u4F53\u4E3A\u4E3B\uFF0C\u7535\u53F0\u51B3\u5B9A\u4E0A\u9650",
        note: "\u6D41\u5A92\u4F53\u5DF2\u6210\u4E3A Hot 100 \u7684\u6700\u5927\u6743\u91CD\uFF0C\u4F46\u7535\u53F0\u4ECD\u662F\u201C\u7834\u5708\u201D\u7684\u4E34\u95E8\u4E00\u811A\uFF1ATikTok \u4E0A\u7206\u7EA2\u7684\u6B4C\u5F80\u5F80\u8981\u9760\u7535\u53F0\u89E6\u8FBE\u66F4\u5E7F\u7684\u542C\u4F17\u3002\u7EEF\u95FB\u5C01\u6740\u4E0E\u9996\u5468\u5F3A\u63A8\u5408\u7EA6\u4F9D\u7136\u6709\u6548\uFF0C\u4E14\u88AB\u793E\u4EA4\u5A92\u4F53\u653E\u5927\u3002",
        formats: [
          { name: "Top 40/Mainstream", share: 0.22, genres: ["pop", "edm", "rnb", "hiphop", "synthpop"], note: "\u5168\u7403\u6D41\u884C\u4E0E K-Pop\u3001\u62C9\u4E01\u7684\u5165\u53E3" },
          { name: "\u4E61\u6751\u7535\u53F0", share: 0.2, genres: ["country", "folk"], note: "\u6D41\u5A92\u4F53\u65F6\u4EE3\u7684\u9690\u5F62\u5DE8\u4EBA" },
          { name: "Urban/\u8282\u594F", share: 0.17, genres: ["hiphop", "rnb", "soul", "funk", "reggae"], note: "\u563B\u54C8\u4E0E R&B \u7684\u57FA\u672C\u76D8" },
          { name: "Hot AC", share: 0.15, genres: ["pop", "rnb", "folk", "latin"], note: "\u6210\u5E74\u542C\u4F17\u7684\u957F\u7EBF\u70ED\u5355" },
          { name: "\u53E6\u7C7B/\u72EC\u7ACB", share: 0.1, genres: ["rock", "synthpop", "grunge", "punk", "folk"], note: "\u590D\u53E4\u5408\u6210\u5668\u4E0E\u72EC\u7ACB\u6D41\u884C" },
          { name: "\u62C9\u4E01\u7535\u53F0", share: 0.06, genres: ["latin", "reggae", "pop", "edm"], note: "\u96F7\u9B3C\u987F\u4E0E\u62C9\u4E01\u6D41\u884C\u5168\u9762\u7206\u53D1" },
          { name: "\u821E\u66F2/\u7535\u5B50", share: 0.05, genres: ["edm", "disco", "synthpop"], note: "\u7535\u5B50\u821E\u66F2\u4E0E\u590D\u53E4\u8FEA\u65AF\u79D1" },
          { name: "\u6D3B\u8DC3/\u7ECF\u5178\u6447\u6EDA", share: 0.05, genres: ["rock", "metal", "grunge"], note: "\u8001\u724C\u6447\u6EDA\u4E50\u8FF7\u7684\u9635\u5730" }
        ]
      },
      e2030: {
        eraId: "e2030",
        title: "\u7B97\u6CD5\u4E0E\u7535\u53F0\u878D\u5408\u65F6\u4EE3",
        note: "\u4E2A\u6027\u5316\u63A8\u8350\u4E0E\u4E92\u52A8\u97F3\u9891\u5E73\u53F0\u63A5\u7BA1\u4E86\u201C\u53D1\u73B0\u201D\uFF0C\u4F46\u7535\u53F0\u4ECD\u638C\u63E1\u7740\u5927\u4F17\u540C\u6B65\u6536\u542C\u4E0E\u73B0\u573A\u611F\u3002\u6298\u7B97\u65B0\u89C4\u8BA9\u7535\u53F0\u542C\u4F17\u7684\u4EF7\u503C\u518D\u5EA6\u4E0A\u5347\u3002",
        formats: [
          { name: "Top 40/Mainstream", share: 0.22, genres: ["pop", "edm", "rnb", "hiphop", "synthpop"], note: "\u5168\u5E74\u9F84\u6D41\u884C\u5165\u53E3" },
          { name: "\u4E61\u6751\u7535\u53F0", share: 0.2, genres: ["country", "folk"], note: "\u57FA\u672C\u76D8\u7A33\u56FA" },
          { name: "Urban/\u8282\u594F", share: 0.17, genres: ["hiphop", "rnb", "soul", "funk", "reggae"], note: "\u57CE\u5E02\u6D41\u884C\u6587\u5316\u4E2D\u5FC3" },
          { name: "Hot AC", share: 0.15, genres: ["pop", "rnb", "folk", "latin"], note: "\u901A\u52E4\u4E0E\u529E\u516C\u573A\u666F" },
          { name: "\u53E6\u7C7B/\u72EC\u7ACB", share: 0.1, genres: ["rock", "synthpop", "grunge", "punk", "folk"], note: "\u5C0F\u4F17\u53E3\u7891\u53D1\u6E90\u5730" },
          { name: "\u62C9\u4E01\u7535\u53F0", share: 0.06, genres: ["latin", "reggae", "pop", "edm"], note: "\u8DE8\u8BED\u79CD\u4E3B\u6D41" },
          { name: "\u821E\u66F2/\u7535\u5B50", share: 0.05, genres: ["edm", "disco", "synthpop"], note: "\u4FF1\u4E50\u90E8\u4E0E\u865A\u62DF\u6F14\u51FA" },
          { name: "\u6D3B\u8DC3/\u7ECF\u5178\u6447\u6EDA", share: 0.05, genres: ["rock", "metal", "grunge"], note: "\u7ECF\u5178\u4E0E\u4F20\u627F" }
        ]
      }
    };
    RADIO_GENRE_ALIAS = {
      blues: ["soul", "rock", "country"],
      gospel: ["soul", "rnb"],
      classical: ["jazz"],
      swing: ["jazz"],
      rockabilly: ["rock", "country"],
      altrock: ["rock", "grunge"],
      indie: ["rock", "punk"],
      emo: ["punk", "rock"],
      bluegrass: ["country", "folk"],
      americana: ["country", "folk"],
      smoothjazz: ["jazz", "rnb"],
      house: ["edm", "disco"],
      kpop: ["pop", "rnb"],
      jpop: ["pop", "synthpop"],
      reggaeton: ["latin", "reggae"],
      citypop: ["synthpop", "pop"],
      trap: ["hiphop", "rnb"]
    };
    genreFitLabel = (genre, year) => radioFit(genre, year);
    ALLTIME_ANCHORS = [
      [1957, 0],
      [1958, 1.62],
      [1963, 1.67],
      [1969, 1.65],
      [1971, 1.64],
      [1973, 1.8],
      [1974, 1.95],
      [1976, 1.95],
      [1978, 1.72],
      [1984, 1.65],
      [1985, 1.75],
      [1986, 1.95],
      [1991, 2],
      [1992, 1.35],
      [1993, 1.06],
      [1994, 1],
      [2012, 1],
      [2013, 0.9],
      [2016, 0.85],
      [2019, 0.8],
      [2020, 0.75],
      [2025, 0.62],
      [2029, 0.5],
      [2030, 0.5],
      [2050, 0.48]
    ];
    DOLLAR_SCALE = [
      [1950, 0.3],
      [1960, 0.34],
      [1970, 0.42],
      [1980, 0.6],
      [1990, 0.82],
      [2e3, 0.95],
      [2010, 1.12],
      [2020, 1.28],
      [2030, 1.45],
      [2050, 1.7],
      [2060, 1.8]
    ];
    FORMATS = [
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
    FORMAT_MAP = Object.fromEntries(FORMATS.map((f) => [f.id, f]));
    CHANNELS = [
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
    CHANNEL_MAP = Object.fromEntries(CHANNELS.map((c) => [c.id, c]));
    CH_LEVEL_FRAC = [0, 0.42, 0.74, 1];
    CH_LEVEL_COST = [0, 1, 2.2, 3.4];
    SPECIALS = [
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
    SPECIAL_MAP = Object.fromEntries(SPECIALS.map((s) => [s.id, s]));
    EDITION_LABEL = { deluxe: "\u8C6A\u534E\u7248", live: "\u73B0\u573A\u7248", anniversary: "\u7EAA\u5FF5\u7248" };
  }
});

// src/game/genres.ts
function genrePopularity(id, year) {
  return evalCurve(GENRE_MAP[id].popularity, year);
}
function genreFit(id, year) {
  return 0.62 + 0.48 * genrePopularity(id, year);
}
function genreAvailable(id, year) {
  const w = GENRE_AVAILABILITY[id];
  if (!w) return true;
  return w.some(([a, b]) => year >= a && year <= b);
}
function availableGenres(year) {
  return GENRES.filter((g) => genreAvailable(g.id, year));
}
var GENRES, GENRE_MAP, GENRE_AVAILABILITY;
var init_genres = __esm({
  "src/game/genres.ts"() {
    "use strict";
    init_rng();
    GENRES = [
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
    GENRE_MAP = Object.fromEntries(GENRES.map((g) => [g.id, g]));
    GENRE_AVAILABILITY = {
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
  }
});

// src/game/content.ts
var THEMES, THEME_MAP, STUDIO_TIERS, APPROACHES, APPROACH_MAP, OUTLETS, OFFICES, ROLES, ROLE_MAP, DIFFICULTY_DEFS;
var init_content = __esm({
  "src/game/content.ts"() {
    "use strict";
    THEMES = [
      { name: "\u7231\u60C5", desc: "\u5FC3\u52A8\u3001\u70ED\u604B\u4E0E\u751C\u871C\u544A\u767D\u2014\u2014\u6D41\u884C\u4E50\u6C38\u6052\u7684\u4E3B\u9898\u3002", synergy: ["pop", "rnb", "soul", "disco", "synthpop", "latin", "funk", "kpop", "jpop", "citypop", "smoothjazz", "reggaeton", "swing"] },
      { name: "\u5931\u604B", desc: "\u5FC3\u788E\u3001\u9057\u61BE\u4E0E\u653E\u624B\u7684\u77AC\u95F4\uFF0C\u6700\u5BB9\u6613\u5199\u51FA\u624E\u5FC3\u526F\u6B4C\u3002", synergy: ["pop", "rnb", "soul", "folk", "country", "rock", "punk", "synthpop", "blues", "emo"] },
      { name: "\u9752\u6625", desc: "\u6821\u56ED\u3001\u521D\u604B\u3001\u83BD\u649E\u4E0E\u957F\u5927\u6210\u4EBA\u3002", synergy: ["pop", "punk", "rock", "synthpop", "country", "hiphop", "edm", "indie", "emo", "kpop", "jpop", "rockabilly"] },
      { name: "\u53CD\u53DB", desc: "\u5BF9\u89C4\u5219\u8BF4\u4E0D\uFF0C\u628A\u6124\u6012\u5199\u6210\u53E3\u53F7\u3002", synergy: ["rock", "punk", "metal", "hiphop", "grunge", "reggae", "rockabilly", "altrock", "emo", "trap"] },
      { name: "\u6D3E\u5BF9", desc: "\u821E\u6C60\u3001\u9713\u8679\u4E0E\u5F7B\u591C\u4E0D\u7720\u3002", synergy: ["disco", "funk", "edm", "synthpop", "hiphop", "latin", "pop", "swing", "house", "kpop", "reggaeton"] },
      { name: "\u516C\u8DEF", desc: "\u5F15\u64CE\u58F0\u3001\u8F66\u7A97\u4E0E\u8FDC\u65B9\u7684\u5730\u5E73\u7EBF\u3002", synergy: ["country", "rock", "folk", "metal", "grunge", "americana", "bluegrass", "rockabilly", "blues"] },
      { name: "\u90FD\u5E02", desc: "\u6DF1\u591C\u8857\u5934\u3001\u5730\u94C1\u4E0E\u4E00\u4E2A\u4EBA\u7684\u9713\u8679\u3002", synergy: ["synthpop", "rnb", "jazz", "hiphop", "funk", "disco", "pop", "citypop", "smoothjazz", "house", "kpop", "trap"] },
      { name: "\u81EA\u6211\u63A2\u7D22", desc: "\u6211\u662F\u8C01\uFF1F\u6211\u8981\u53BB\u54EA\u91CC\uFF1F\u5199\u7ED9\u6210\u957F\u4E2D\u7684\u81EA\u5DF1\u3002", synergy: ["folk", "rock", "rnb", "soul", "hiphop", "metal", "grunge", "punk", "blues", "altrock", "indie", "emo", "americana"] },
      { name: "\u65F6\u4EE3\u547C\u58F0", desc: "\u6218\u4E89\u3001\u5E73\u6743\u3001\u793E\u4F1A\u8BAE\u9898\u2014\u2014\u8BA9\u97F3\u4E50\u6210\u4E3A\u65F6\u4EE3\u7684\u6CE8\u811A\u3002", synergy: ["folk", "rock", "soul", "hiphop", "punk", "grunge", "metal", "reggae", "blues", "gospel", "americana", "classical", "emo"] },
      { name: "\u590F\u65E5", desc: "\u6D77\u98CE\u3001\u6C7D\u6C34\u3001\u6D77\u6EE9\u4E0E\u65E0\u5FE7\u65E0\u8651\u7684\u5047\u671F\u3002", synergy: ["pop", "country", "reggae", "latin", "edm", "disco", "synthpop", "citypop", "reggaeton", "jpop", "house", "kpop"] },
      { name: "\u6000\u65E7", desc: "\u65E7\u7167\u7247\u3001\u8001\u8857\u9053\u4E0E\u56DE\u4E0D\u53BB\u7684\u9EC4\u91D1\u5E74\u4EE3\u3002", synergy: ["country", "jazz", "folk", "synthpop", "soul", "pop", "swing", "citypop", "jpop", "blues", "rockabilly", "bluegrass", "smoothjazz"] },
      { name: "\u68A6\u5883", desc: "\u8D85\u73B0\u5B9E\u7684\u610F\u8C61\u4E0E\u6F5C\u610F\u8BC6\u91CC\u7684\u65CB\u5F8B\u3002", synergy: ["synthpop", "edm", "jazz", "pop", "folk", "classical", "citypop", "smoothjazz", "house"] },
      { name: "\u4FE1\u4EF0\u4E0E\u6551\u8D4E", desc: "\u798F\u97F3\u3001\u7948\u7977\u4E0E\u7075\u9B42\u7684\u5B89\u5B81\u3002", synergy: ["soul", "reggae", "country", "rnb", "folk", "gospel", "classical", "bluegrass"] },
      { name: "\u5947\u5E7B", desc: "\u53F2\u8BD7\u3001\u795E\u8BDD\u4E0E\u53E6\u4E00\u4E2A\u4E16\u754C\u3002", synergy: ["metal", "synthpop", "edm", "rock", "classical", "jpop", "kpop"] },
      { name: "\u544A\u522B", desc: "\u5199\u7ED9\u79BB\u5F00\u7684\u4EBA\uFF0C\u4E5F\u5199\u7ED9\u8FC7\u53BB\u7684\u81EA\u5DF1\u3002", synergy: ["pop", "rnb", "folk", "country", "soul", "rock", "classical", "emo", "citypop", "blues"] },
      { name: "\u8282\u65E5", desc: "\u5723\u8BDE\u4E0E\u65B0\u5E74\u2014\u2014\u5E73\u65F6\u4E0D\u6E29\u4E0D\u706B\uFF0C\u6BCF\u5E74 11\u201312 \u6708\u81EA\u52A8\u56DE\u699C\u66B4\u6DA8\uFF01", synergy: ["pop", "rnb", "soul", "country", "jazz", "synthpop", "rock", "funk", "gospel", "swing", "smoothjazz", "jpop", "kpop"], holiday: true },
      { name: "\u53CB\u60C5", desc: "\u4E00\u8D77\u957F\u5927\u3001\u5E76\u80A9\u95EF\u8361\uFF0C\u4E5F\u5435\u4E0D\u6563\u7684\u5144\u5F1F\u4E0E\u95FA\u871C\u3002", synergy: ["pop", "rock", "country", "folk", "hiphop", "punk", "reggae", "indie", "bluegrass", "swing", "jpop", "kpop"] },
      { name: "\u6697\u604B", desc: "\u6CA1\u8BF4\u51FA\u53E3\u7684\u559C\u6B22\uFF0C\u5168\u85CF\u5728\u6B4C\u8BCD\u548C\u773C\u795E\u91CC\u3002", synergy: ["pop", "rnb", "folk", "synthpop", "soul", "latin", "indie", "jpop", "kpop", "citypop", "emo"] },
      { name: "\u521D\u604B", desc: "\u7B2C\u4E00\u6B21\u5FC3\u52A8\u4E0E\u7B28\u62D9\u7684\u544A\u767D\uFF0C\u8FDE\u547C\u5438\u90FD\u5C0F\u5FC3\u7FFC\u7FFC\u3002", synergy: ["pop", "synthpop", "country", "rnb", "soul", "disco", "rockabilly", "jpop", "kpop", "indie"] },
      { name: "\u6821\u56ED", desc: "\u8BFE\u684C\u3001\u64CD\u573A\u3001\u8D70\u5ECA\u91CC\u64E6\u80A9\u800C\u8FC7\u7684\u8EAB\u5F71\u3002", synergy: ["pop", "punk", "rock", "folk", "hiphop", "synthpop", "country", "indie", "emo", "jpop", "kpop"] },
      { name: "\u6BD5\u4E1A", desc: "\u6563\u4F19\u996D\u3001\u540C\u5B66\u5F55\u4E0E\u5404\u5954\u4E1C\u897F\u7684\u590F\u5929\u3002", synergy: ["pop", "rock", "folk", "punk", "hiphop", "country", "indie", "emo", "jpop", "altrock"] },
      { name: "\u6210\u957F", desc: "\u4ECE\u83BD\u649E\u5C11\u5E74\u5230\u5B66\u4F1A\u544A\u522B\uFF0C\u628A\u773C\u6CEA\u54BD\u4E0B\u53BB\u7EE7\u7EED\u8D70\u3002", synergy: ["pop", "rock", "folk", "rnb", "soul", "hiphop", "grunge", "indie", "emo", "altrock", "kpop", "jpop"] },
      { name: "\u6CBB\u6108", desc: "\u6E29\u67D4\u7684\u55D3\u97F3\u4E0E\u6162\u62CD\uFF0C\u7ED9\u75B2\u60EB\u7684\u4EBA\u4E00\u4E2A\u62E5\u62B1\u3002", synergy: ["folk", "pop", "rnb", "soul", "jazz", "synthpop", "smoothjazz", "indie", "classical", "gospel", "blues", "jpop", "citypop"] },
      { name: "\u5B64\u72EC", desc: "\u4E00\u4E2A\u4EBA\u5403\u996D\u3001\u542C\u6B4C\u3001\u770B\u57CE\u5E02\u4EAE\u706F\u3002", synergy: ["folk", "rnb", "jazz", "synthpop", "grunge", "soul", "hiphop", "blues", "emo", "indie", "trap", "citypop", "smoothjazz"] },
      { name: "\u4EB2\u60C5", desc: "\u5199\u7ED9\u7236\u6BCD\u3001\u5B69\u5B50\u4E0E\u5BB6\u7684\u6B4C\uFF0C\u7B28\u62D9\u5374\u6EDA\u70EB\u7684\u7231\u3002", synergy: ["country", "folk", "soul", "pop", "rock", "rnb", "gospel", "bluegrass", "americana", "jpop"] },
      { name: "\u7AE5\u5E74", desc: "\u8001\u5C4B\u3001\u8749\u9E23\u4E0E\u56DE\u4E0D\u53BB\u7684\u6691\u5047\u3002", synergy: ["folk", "pop", "country", "jazz", "synthpop", "grunge", "bluegrass", "jpop", "classical"] },
      { name: "\u68A6\u60F3", desc: "\u5C0F\u4EBA\u7269\u7684\u5927\u91CE\u5FC3\u4E0E\u4E0D\u670D\u8F93\u7684\u6267\u5FF5\u3002", synergy: ["rock", "pop", "hiphop", "edm", "punk", "metal", "soul", "country", "indie", "kpop", "jpop", "house", "trap"] },
      { name: "\u52B1\u5FD7", desc: "\u8DCC\u5012\u518D\u722C\u8D77\u6765\u7684\u6218\u6B4C\uFF0C\u526F\u6B4C\u4E00\u54CD\u5168\u573A\u8DDF\u5531\u3002", synergy: ["pop", "rock", "edm", "hiphop", "punk", "soul", "metal", "kpop", "jpop", "gospel", "house"] },
      { name: "\u594B\u6597", desc: "\u52A0\u73ED\u3001\u623F\u79DF\u4E0E\u5728\u5927\u57CE\u5E02\u6253\u62FC\u7684\u65E5\u65E5\u591C\u591C\u3002", synergy: ["hiphop", "rock", "folk", "pop", "punk", "country", "trap", "house", "indie", "kpop"] },
      { name: "\u804C\u573A", desc: "\u897F\u88C5\u3001\u5496\u5561\u3001\u4F1A\u8BAE\u5BA4\u91CC\u7684\u6697\u6D41\u4E0E\u5347\u804C\u52A0\u85AA\u3002", synergy: ["synthpop", "pop", "hiphop", "rock", "jazz", "funk", "citypop", "smoothjazz", "trap"] },
      { name: "\u91D1\u94B1", desc: "\u66B4\u5BCC\u3001\u6B32\u671B\u4E0E\u7EB8\u9189\u91D1\u8FF7\uFF0C\u949E\u7968\u5728\u7A7A\u4E2D\u98DE\u821E\u3002", synergy: ["hiphop", "funk", "disco", "pop", "rnb", "edm", "trap", "house", "kpop"] },
      { name: "\u591C\u751F\u6D3B", desc: "\u51CC\u6668\u4E09\u70B9\u8FD8\u4E0D\u60F3\u56DE\u5BB6\uFF0C\u9713\u8679\u706F\u4E0B\u7EE7\u7EED\u6447\u6446\u3002", synergy: ["edm", "disco", "funk", "hiphop", "synthpop", "pop", "latin", "house", "smoothjazz", "citypop", "trap", "reggaeton", "swing", "kpop"] },
      { name: "\u5FAE\u91BA", desc: "\u4E3E\u676F\u3001\u5BBF\u9189\u4E0E\u9152\u540E\u5410\u51FA\u7684\u771F\u5FC3\u8BDD\u3002", synergy: ["country", "rock", "jazz", "folk", "pop", "soul", "funk", "blues", "smoothjazz", "swing", "americana"] },
      { name: "\u65C5\u884C", desc: "\u80CC\u5305\u3001\u706B\u8F66\u4E0E\u672A\u77E5\u7684\u4E0B\u4E00\u7AD9\u3002", synergy: ["folk", "country", "pop", "rock", "reggae", "latin", "indie", "citypop", "americana", "jpop"] },
      { name: "\u79CB\u5929", desc: "\u843D\u53F6\u3001\u56F4\u5DFE\u4E0E\u6E10\u51C9\u7684\u98CE\uFF0C\u9002\u5408\u60F3\u5FF5\u4E00\u4E2A\u4EBA\u3002", synergy: ["folk", "country", "pop", "rock", "jazz", "rnb", "americana", "bluegrass", "indie", "classical"] },
      { name: "\u51AC\u5929", desc: "\u56F4\u7089\u3001\u70ED\u996E\u4E0E\u6F2B\u957F\u7684\u591C\uFF0C\u54C8\u51FA\u7684\u767D\u6C14\u90FD\u662F\u6B4C\u3002", synergy: ["folk", "pop", "jazz", "rnb", "synthpop", "rock", "classical", "gospel", "smoothjazz", "indie"] },
      { name: "\u96E8\u591C", desc: "\u7A97\u5916\u7684\u96E8\u548C\u6CA1\u63A5\u7684\u7535\u8BDD\uFF0C\u6F6E\u6E7F\u7684\u5FC3\u4E8B\u6162\u6162\u53D1\u9175\u3002", synergy: ["rnb", "jazz", "synthpop", "folk", "pop", "soul", "citypop", "smoothjazz", "indie", "blues", "emo"] },
      { name: "\u6D77\u8FB9", desc: "\u6F6E\u6C50\u3001\u6C99\u6EE9\u4E0E\u54B8\u54B8\u7684\u98CE\uFF0C\u628A\u70E6\u607C\u90FD\u4EA4\u7ED9\u6D6A\u82B1\u3002", synergy: ["pop", "country", "reggae", "latin", "folk", "disco", "edm", "citypop", "reggaeton", "jpop", "house", "kpop"] },
      { name: "\u5B87\u5B99", desc: "\u661F\u5C18\u3001\u706B\u7BAD\u4E0E\u6E3A\u5C0F\u7684\u6211\u4EEC\uFF0C\u5411\u94F6\u6CB3\u53D1\u9001\u4E00\u5C01\u60C5\u4E66\u3002", synergy: ["synthpop", "edm", "rock", "metal", "pop", "folk", "classical", "house", "indie", "jpop"] },
      { name: "\u672A\u6765", desc: "\u8D5B\u535A\u90FD\u5E02\u3001\u673A\u5668\u4EBA\u4E0E\u6570\u5B57\u65F6\u4EE3\u7684\u7231\u4E0E\u758F\u79BB\u3002", synergy: ["synthpop", "edm", "hiphop", "pop", "metal", "rnb", "house", "trap", "kpop", "jpop", "citypop"] },
      { name: "\u795E\u8BDD", desc: "\u82F1\u96C4\u3001\u795E\u660E\u4E0E\u53E4\u8001\u4F20\u8BF4\uFF0C\u96F7\u9706\u4E0E\u70C8\u706B\u4E2D\u7684\u53F2\u8BD7\u3002", synergy: ["metal", "rock", "synthpop", "edm", "folk", "classical", "jpop", "kpop"] },
      { name: "\u6218\u4E89\u4E0E\u548C\u5E73", desc: "\u70AE\u706B\u3001\u79BB\u522B\u4E0E\u5BF9\u548C\u5E73\u7684\u5450\u558A\uFF0C\u5199\u7ED9\u6BCF\u4E00\u4E2A\u666E\u901A\u4EBA\u3002", synergy: ["folk", "rock", "metal", "punk", "soul", "hiphop", "grunge", "blues", "gospel", "classical", "americana"] },
      { name: "\u590D\u4EC7", desc: "\u88AB\u80CC\u53DB\u4E4B\u540E\uFF0C\u628A\u75BC\u75DB\u78E8\u6210\u950B\u5229\u7684\u6B66\u5668\u3002", synergy: ["pop", "rock", "hiphop", "punk", "metal", "rnb", "synthpop", "trap", "emo", "altrock", "blues"] },
      { name: "\u9ED1\u8272\u5E7D\u9ED8", desc: "\u7528\u73A9\u7B11\u62C6\u7A7F\u8352\u8BDE\u4E16\u754C\uFF0C\u7B11\u7740\u7B11\u7740\u5C31\u6C89\u9ED8\u4E86\u3002", synergy: ["punk", "hiphop", "rock", "pop", "folk", "grunge", "indie", "trap", "swing"] },
      { name: "\u79D8\u5BC6", desc: "\u4E0D\u80FD\u8BF4\u51FA\u53E3\u7684\u771F\u76F8\u3001\u8C0E\u8A00\u4E0E\u85CF\u5728\u62BD\u5C49\u91CC\u7684\u4FE1\u3002", synergy: ["rnb", "pop", "synthpop", "jazz", "soul", "folk", "emo", "citypop", "smoothjazz", "indie"] },
      { name: "\u91CD\u751F", desc: "\u8DCC\u5230\u8C37\u5E95\u4E4B\u540E\u7684\u6D85\u69C3\uFF0C\u7070\u70EC\u91CC\u91CD\u65B0\u5F00\u51FA\u82B1\u3002", synergy: ["pop", "rock", "soul", "rnb", "edm", "hiphop", "metal", "gospel", "house", "indie", "kpop", "blues"] },
      { name: "\u5973\u6027\u529B\u91CF", desc: "\u72EC\u7ACB\u3001\u81EA\u4FE1\u3001\u4E0D\u88AB\u5B9A\u4E49\uFF0C\u628A\u504F\u89C1\u5531\u6210\u52CB\u7AE0\u3002", synergy: ["pop", "rnb", "hiphop", "rock", "soul", "punk", "latin", "kpop", "jpop", "house", "reggaeton"] },
      { name: "\u5F69\u8679", desc: "\u7231\u4E0E\u5C0A\u4E25\u4E0D\u5206\u6027\u522B\uFF0C\u6BCF\u4E00\u9053\u989C\u8272\u90FD\u503C\u5F97\u88AB\u770B\u89C1\u3002", synergy: ["pop", "soul", "rnb", "folk", "punk", "disco", "reggae", "hiphop", "kpop", "jpop", "house", "indie", "gospel"] },
      { name: "\u6545\u4E61", desc: "\u5C0F\u57CE\u3001\u8001\u6811\u3001\u8F66\u7AD9\u4E0E\u56DE\u4E0D\u53BB\u7684\u5BB6\u3002", synergy: ["folk", "country", "rock", "pop", "hiphop", "soul", "americana", "bluegrass", "blues", "jpop"] },
      { name: "\u7F51\u7EDC\u65F6\u4EE3", desc: "\u70ED\u641C\u3001\u70B9\u8D5E\u3001\u5DF2\u8BFB\u4E0D\u56DE\uFF0C\u5C4F\u5E55\u80CC\u540E\u7684\u70ED\u95F9\u4E0E\u5B64\u72EC\u3002", synergy: ["synthpop", "hiphop", "pop", "edm", "punk", "rnb", "indie", "trap", "house", "kpop", "jpop", "citypop"] },
      { name: "\u793E\u6050", desc: "\u4E0D\u60F3\u51FA\u95E8\u3001\u4E0D\u60F3\u63A5\u7535\u8BDD\uFF0C\u8111\u5185\u5DF2\u7ECF\u6F14\u5B8C\u4E00\u51FA\u5927\u620F\u3002", synergy: ["folk", "pop", "synthpop", "rnb", "punk", "grunge", "indie", "emo", "trap"] },
      { name: "\u8EBA\u5E73", desc: "\u4E0D\u5377\u4E86\uFF0C\u6652\u6652\u592A\u9633\u559D\u676F\u8336\uFF0C\u4E5F\u662F\u4E00\u79CD\u751F\u6D3B\u6001\u5EA6\u3002", synergy: ["folk", "reggae", "pop", "jazz", "country", "synthpop", "indie", "smoothjazz", "citypop", "americana"] },
      { name: "\u5BA0\u7269", desc: "\u6BDB\u5B69\u5B50\u3001\u94F2\u5C4E\u65E5\u5E38\u4E0E\u65E0\u6761\u4EF6\u7684\u7231\u3002", synergy: ["pop", "country", "folk", "reggae", "synthpop", "indie", "jpop", "bluegrass"] },
      { name: "\u7F8E\u98DF", desc: "\u6DF1\u591C\u98DF\u5802\u3001\u706B\u9505\u4E0E\u5BB6\u7684\u5473\u9053\uFF0C\u5403\u9971\u4E86\u624D\u6709\u529B\u6C14\u8FFD\u68A6\u3002", synergy: ["funk", "jazz", "pop", "hiphop", "disco", "latin", "country", "swing", "smoothjazz", "kpop", "jpop", "reggaeton"] },
      { name: "\u70ED\u8840", desc: "\u8D5B\u573A\u3001\u6C57\u6C34\u4E0E\u7EC8\u573A\u54E8\u54CD\uFF0C\u71C3\u70E7\u5427\u5C11\u5E74\uFF01", synergy: ["rock", "edm", "hiphop", "pop", "punk", "metal", "latin", "kpop", "jpop", "house", "rockabilly", "trap"] },
      { name: "\u4E8C\u6B21\u5143", desc: "\u52A8\u6F2B\u3001\u4E2D\u4E8C\u5E7B\u60F3\u4E0E\u53EA\u5C5E\u4E8E\u5C11\u5E74\u7684\u6D6A\u6F2B\u3002", synergy: ["synthpop", "edm", "pop", "rock", "metal", "punk", "jpop", "kpop", "house", "classical"] },
      { name: "\u6E38\u620F", desc: "\u5F00\u9ED1\u3001\u6392\u4F4D\u3001\u865A\u62DF\u4E16\u754C\u91CC\u7684\u7B2C\u4E8C\u4EBA\u751F\u3002", synergy: ["edm", "synthpop", "hiphop", "rock", "pop", "punk", "trap", "house", "kpop", "jpop", "indie"] },
      { name: "\u81EA\u7531", desc: "\u8FDC\u65B9\u3001\u65F7\u91CE\u4E0E\u4E0D\u88AB\u6253\u6270\u7684\u98CE\uFF0C\u8C01\u4E5F\u522B\u60F3\u675F\u7F1A\u6211\u3002", synergy: ["rock", "folk", "country", "reggae", "punk", "pop", "edm", "americana", "indie", "altrock", "house", "blues"] },
      { name: "\u611F\u6069", desc: "\u8C22\u8C22\u4E00\u8DEF\u540C\u884C\u7684\u4EBA\uFF0C\u628A\u5E73\u51E1\u65E5\u5B50\u5531\u6210\u793C\u7269\u3002", synergy: ["pop", "soul", "country", "folk", "rnb", "reggae", "gospel", "bluegrass", "americana", "classical"] },
      { name: "\u5723\u8BDE", desc: "\u96EA\u591C\u3001\u94C3\u94DB\u3001\u793C\u7269\u4E0E\u58C1\u7089\u2014\u2014\u6BCF\u5E74 11\u201312 \u6708\u81EA\u52A8\u56DE\u699C\u66B4\u6DA8\uFF01", synergy: ["pop", "rnb", "soul", "country", "jazz", "synthpop", "rock", "funk", "gospel", "swing", "smoothjazz", "jpop", "kpop"], holiday: true }
    ];
    THEME_MAP = Object.fromEntries(THEMES.map((t) => [t.name, t]));
    STUDIO_TIERS = [
      { name: "\u72EC\u7ACB\u5730\u4E0B\u5BA4", desc: "\u4FBF\u5B9C\u3001\u7C97\u7CD9\uFF0C\u4F46\u8DB3\u591F\u505A\u51FA\u7B2C\u4E00\u5F20\u4F5C\u54C1\u3002", costMult: 0.65, qualityMod: -5 },
      { name: "\u4E13\u4E1A\u5F55\u97F3\u68DA", desc: "\u884C\u4E1A\u6807\u51C6\u914D\u7F6E\uFF0C\u8D28\u91CF\u4E0E\u9884\u7B97\u7684\u5E73\u8861\u70B9\u3002", costMult: 1, qualityMod: 0 },
      { name: "\u4F20\u5947\u5F55\u97F3\u5BA4", desc: "\u9876\u7EA7\u8BBE\u5907\u4E0E\u58F0\u5B66\u8BBE\u8BA1\uFF0C\u8D35\u5F97\u8089\u75BC\u4F46\u4F5C\u54C1\u4F1A\u8BF4\u8BDD\u3002", costMult: 1.8, qualityMod: 6 }
    ];
    APPROACHES = [
      { id: "standard", name: "\u7A33\u624E\u7A33\u6253", desc: "\u6309\u90E8\u5C31\u73ED\u5B8C\u6210\u5236\u4F5C\uFF0C\u4E0D\u6298\u817E\u3002", weekMod: 0, costMod: 1, qualityMod: 0, variance: 6, mediaMod: 0, userMod: 0 },
      { id: "polish", name: "\u7CBE\u7EC6\u6253\u78E8", desc: "\u591A\u82B1 1 \u5468\u4E0E 20% \u9884\u7B97\uFF0C\u4F5C\u54C1\u8D28\u91CF +6\u3001\u6574\u4F53\u6027\u63D0\u5347\uFF0C\u5A92\u4F53\u66F4\u4E70\u8D26\u3002", weekMod: 1, costMod: 1.2, qualityMod: 6, variance: 4, mediaMod: 3, userMod: 0.15 },
      { id: "rush", name: "\u8D76\u5DE5\u5FEB\u53D1", desc: "\u5C11\u82B1 1 \u5468\u3001\u7701 20% \u9884\u7B97\uFF0C\u4F46\u8D28\u91CF -8\uFF0C\u5BB9\u6613\u663E\u5F97\u6577\u884D\u3002", weekMod: -1, costMod: 0.8, qualityMod: -8, variance: 8, mediaMod: -4, userMod: -0.15 },
      { id: "experimental", name: "\u5B9E\u9A8C\u7A81\u7834", desc: "\u591A\u82B1 1 \u5468\u3001\u9884\u7B97 +15%\uFF1A\u53D1\u6325\u6781\u4E0D\u7A33\u5B9A\uFF08\u4E0A\u4E0B\u6CE2\u52A8\u5927\uFF09\uFF0C\u4E00\u65E6\u6210\u4E86\u5C31\u662F\u53E3\u7891\u795E\u4F5C\uFF08\u5A92\u4F53 +6\uFF09\u3002", weekMod: 1, costMod: 1.15, qualityMod: 3, variance: 18, mediaMod: 6, userMod: -0.25 }
    ];
    APPROACH_MAP = Object.fromEntries(APPROACHES.map((a) => [a.id, a]));
    OUTLETS = ["\u300A\u6EDA\u77F3\u300B", "\u300A\u65CB\u8F6C\u300B\u6742\u5FD7", "\u300A\u56DE\u58F0\u300B\u5468\u520A", "\u300A\u8282\u62CD\u300B\u7F51", "\u300A\u5531\u7247\u673A\u300B", "\u300A\u6D41\u884C\u524D\u7EBF\u300B", "\u300A\u90FD\u5E02\u4E4B\u58F0\u300B", "\u300A\u548C\u5F26\u300B\u6742\u5FD7", "\u300A\u9ED1\u80F6\u65F6\u4EE3\u300B"];
    OFFICES = [
      { name: "\u8F66\u5E93\u5DE5\u4F5C\u5BA4", desc: "\u51E0\u5F20\u6298\u53E0\u684C\u3001\u4E00\u53F0\u5496\u5561\u673A\u548C\u4E00\u7BB1\u65E7\u5531\u7247\u3002\u68A6\u60F3\u5F00\u59CB\u7684\u5730\u65B9\u3002", rosterCap: 3, staffSlots: 1, upgradeCostBase: 0, rentBase: 900 },
      { name: "\u5C0F\u578B\u529E\u516C\u5BA4", desc: "\u6709\u4E86\u72EC\u7ACB\u4F1A\u8BAE\u5BA4\u548C\u50CF\u6837\u7684\u5F55\u97F3\u76D1\u542C\uFF0C\u53EF\u4EE5\u518D\u7B7E\u51E0\u4E2A\u4EBA\u3002", rosterCap: 4, staffSlots: 3, upgradeCostBase: 85e3, rentBase: 2200 },
      { name: "\u9AD8\u5C42\u5199\u5B57\u697C", desc: "\u843D\u5730\u7A97\u3001\u524D\u53F0\u4E0E\u4E13\u5C5E\u7535\u68AF\uFF0C\u5BA2\u6237\u5F00\u59CB\u4E3B\u52A8\u627E\u4E0A\u95E8\u3002", rosterCap: 6, staffSlots: 5, upgradeCostBase: 3e5, rentBase: 5200 },
      { name: "\u5531\u7247\u5927\u53A6", desc: "\u6574\u680B\u5927\u697C\u90FD\u662F\u4F60\u7684\u62DB\u724C\uFF0C\u65D7\u4E0B\u5382\u724C\u4E0E\u90E8\u95E8\u5404\u5360\u4E00\u5C42\u3002", rosterCap: 8, staffSlots: 7, upgradeCostBase: 85e4, rentBase: 11e3 },
      { name: "\u5A31\u4E50\u5E1D\u56FD", desc: "\u6A2A\u8DE8\u5531\u7247\u3001\u7ECF\u7EAA\u4E0E\u5A92\u4F53\u7684\u5A31\u4E50\u5DE8\u8230\uFF0C\u4F60\u5DF2\u662F\u884C\u4E1A\u89C4\u5219\u7684\u5236\u5B9A\u8005\u3002", rosterCap: 12, staffSlots: 10, upgradeCostBase: 24e5, rentBase: 2e4 }
    ];
    ROLES = [
      {
        id: "manager",
        title: "\u827A\u4EBA\u7ECF\u7EAA\u603B\u76D1",
        division: "management",
        divisionName: "\u7ECF\u7EAA\u4E8B\u4E1A\u90E8",
        icon: "\u{1F9D1}\u200D\u{1F4BC}",
        desc: "\u7EDF\u7B79\u827A\u4EBA\u65E5\u5E38\u6392\u671F\u4E0E\u8EAB\u5FC3\u72B6\u6001\uFF0C\u4EE3\u66FF\u8001\u677F\u7167\u6599\u6BCF\u4F4D\u827A\u4EBA\u3002",
        duties: ["\u6309\u827A\u4EBA\u65B9\u9488\u81EA\u52A8\u5B89\u6392\u4F11\u6574 / \u521B\u4F5C / \u6392\u7EC3 / \u5BA3\u4F20", "\u81EA\u52A8\u5316\u89E3\u827A\u4EBA\u60C5\u7EEA\u4E0E\u5065\u5EB7\u7C7B\u4E8B\u4EF6", "\u5230\u671F\u5408\u7EA6\u81EA\u52A8\u7EED\u7EA6\uFF08\u53EF\u9009\uFF09", "\u964D\u4F4E\u827A\u4EBA\u538B\u529B\u7D2F\u79EF\u901F\u5EA6"],
        salaryBase: 2200
      },
      {
        id: "booking",
        title: "\u5546\u52A1\u7ECF\u7EAA\u603B\u76D1",
        division: "management",
        divisionName: "\u7ECF\u7EAA\u4E8B\u4E1A\u90E8",
        icon: "\u{1F935}",
        desc: "\u8D1F\u8D23\u63A5\u6D3D\u5546\u6F14\u3001\u4EE3\u8A00\u3001\u7EFC\u827A\u3001\u8DE8\u754C\u7B49\u7ECF\u7EAA\u901A\u544A\uFF0C\u4E3A\u5382\u724C\u8D5A\u53D6\u5531\u7247\u4EE5\u5916\u7684\u6536\u5165\u3002",
        duties: ["\u81EA\u52A8\u7B5B\u9009\u5E76\u63A5\u4E0B\u62A5\u916C\u8FBE\u6807\u7684\u5546\u52A1\u901A\u544A", "\u8BC4\u4F30\u827A\u4EBA\u6863\u671F\u4E0E\u4F53\u529B\uFF0C\u907F\u514D\u8FC7\u5EA6\u538B\u69A8", "\u63D0\u5347\u901A\u544A\u62A5\u916C\u8BAE\u4EF7\uFF08\u6280\u80FD\u8D8A\u9AD8\uFF0C\u63A5\u901A\u544A\u8D8A\u8D5A\uFF09"],
        salaryBase: 2e3
      },
      {
        id: "promo",
        title: "\u5BA3\u4F20\u4E0E\u7535\u53F0\u603B\u76D1",
        division: "label",
        divisionName: "\u5531\u7247\u4E8B\u4E1A\u90E8",
        icon: "\u{1F4E3}",
        desc: "\u6253\u7406\u6240\u6709\u5728\u5BA3\u4F5C\u54C1\u7684\u5A92\u4F53\u6295\u653E\u4E0E\u7535\u53F0\u5173\u7CFB\uFF0C\u63A7\u5236\u6BCF\u5468\u5BA3\u4F20\u9884\u7B97\u3002",
        duties: ["\u5728\u9884\u7B97\u4E0A\u9650\u5185\u81EA\u52A8\u7EF4\u62A4\u5404\u6E20\u9053\u6295\u653E\u5F3A\u5EA6", "\u6309\u5E74\u4EE3\u4E0E\u6253\u5355\u671F\u9636\u6BB5\u5207\u6362\u4E3B\u653B\u9635\u5730\uFF08\u7535\u53F0 / \u7535\u89C6 / YouTube / \u6B4C\u5355 / TikTok\uFF09", "\u6536\u5C3E\u505C\u6295\uFF0C\u907F\u514D\u65E0\u6548\u70E7\u94B1", "\u6295\u653E\u6210\u672C\u6253\u6298\uFF08\u6BCF\u7EA7\u6280\u80FD -5%\uFF09"],
        salaryBase: 2400
      },
      {
        id: "production",
        title: "\u5236\u4F5C\u4E0E\u4F01\u5212\u603B\u76D1",
        division: "label",
        divisionName: "\u5531\u7247\u4E8B\u4E1A\u90E8",
        icon: "\u{1F39A}\uFE0F",
        desc: "A&R \u8D1F\u8D23\u4EBA\uFF1A\u4E3A\u95F2\u7F6E\u827A\u4EBA\u81EA\u52A8\u7ACB\u9879\uFF0C\u6311\u9009\u6D41\u6D3E\u3001\u4E3B\u9898\u3001\u5236\u4F5C\u4EBA\u4E0E\u5F55\u97F3\u68DA\u3002",
        duties: ["\u4E3A\u5F00\u542F\u201C\u81EA\u52A8\u4F01\u5212\u201D\u7684\u827A\u4EBA\u81EA\u52A8\u542F\u52A8\u65B0\u9879\u76EE", "\u6309\u9884\u7B97\u6311\u9009\u9AD8\u6027\u4EF7\u6BD4\u5236\u4F5C\u4EBA\u4E0E\u5F55\u97F3\u68DA", "\u89C4\u907F\u73B0\u91D1\u6D41\u98CE\u9669\uFF0C\u8D26\u4E0A\u6CA1\u94B1\u4E0D\u4E71\u5F00\u9879\u76EE"],
        salaryBase: 2400
      },
      {
        id: "release",
        title: "\u53D1\u884C\u4E0E\u4F01\u5212\u603B\u76D1",
        division: "label",
        divisionName: "\u5531\u7247\u4E8B\u4E1A\u90E8",
        icon: "\u{1F4C5}",
        desc: "\u8D1F\u8D23\u53D1\u884C\u6392\u671F\u4E0E\u6253\u5355\u8282\u594F\uFF1A\u5148\u884C\u66F2\u3001\u4E13\u8F91\u3001\u540E\u7EED\u5355\u66F2\u3001\u62E9\u673A\u4E0A\u67B6\u5168\u7531 TA \u64CD\u76D8\u3002",
        duties: ["\u81EA\u52A8\u4E3A\u5B8C\u6210\u7684\u9879\u76EE\u7B79\u5907\u53D1\u884C\uFF08\u9009\u4E3B\u6253\u6B4C\u3001\u683C\u5F0F\u3001\u5B9A\u4EF7\uFF09", "\u4E13\u8F91\u957F\u7EBF\u6253\u6CD5\uFF1A\u5148\u6253\u5148\u884C\u66F2\u3001\u62E9\u673A\u53D1\u4E13\u8F91\u3001\u6301\u7EED\u6253\u540E\u7EED\u5355\u66F2", "1999\u20132012 \u5E74\u81EA\u52A8\u91C7\u7528\u201C\u7535\u53F0\u9884\u70ED\u2192\u62E9\u673A\u4E0A\u67B6\u201D", "\u7535\u53F0 momentum \u8FBE\u6807\u65F6\u81EA\u52A8\u4E0A\u67B6\u5546\u4E1A\u5355\u66F2"],
        salaryBase: 2400
      },
      {
        id: "finance",
        title: "\u8D22\u52A1\u603B\u76D1\uFF08CFO\uFF09",
        division: "corporate",
        divisionName: "\u96C6\u56E2\u603B\u90E8",
        icon: "\u{1F9EE}",
        desc: "\u7BA1\u597D\u94B1\u888B\u5B50\uFF1A\u4F18\u5316\u6210\u672C\u3001\u63D0\u793A\u73B0\u91D1\u6D41\u98CE\u9669\uFF0C\u8BA9\u6BCF\u4E00\u5206\u94B1\u82B1\u5F97\u660E\u767D\u3002",
        duties: ["\u6240\u6709\u8FD0\u8425\u4E0E\u5236\u4F5C\u3001\u5236\u9020\u6210\u672C\u6309\u6280\u80FD\u6253\u6298\uFF08\u6BCF\u7EA7 -2%\uFF0C\u6700\u9AD8 -10%\uFF09", "\u6BCF\u5468\u8D22\u52A1\u7B80\u62A5\u4E0E\u73B0\u91D1\u6D41\u9884\u8B66", "\u5E2E\u52A9\u8001\u677F\u770B\u6E05\u4E24\u4E2A\u4E8B\u4E1A\u90E8\u7684\u771F\u5B9E\u76C8\u5229"],
        salaryBase: 2200
      },
      {
        id: "ar",
        title: "A&R / \u9009\u79C0\u603B\u76D1",
        division: "label",
        divisionName: "\u5531\u7247\u4E8B\u4E1A\u90E8",
        icon: "\u{1F3BC}",
        desc: "\u8D1F\u8D23\u53D1\u6398\u65B0\u4EBA\u3001\u4F01\u5212\u9009\u79C0\u8282\u76EE\u4E0E\u628A\u63A7\u4F5C\u54C1\u6C14\u8D28\uFF1A\u8BA9\u661F\u63A2\u540D\u5355\u66F4\u6709\u8D28\u91CF\uFF0C\u9009\u79C0\u9009\u624B\u5929\u8D4B/\u9B45\u529B\u66F4\u9AD8\u3002",
        duties: ["\u4E3E\u529E\u9009\u79C0\u65F6\u63D0\u5347\u9009\u624B\u5929\u8D4B\u4E0E\u9B45\u529B\uFF08\u6BCF\u661F +3.5\uFF09", "\u9009\u79C0\u5468\u8BDD\u9898\u4E0E\u4EBA\u6C14\u6EDA\u52A8\u66F4\u7A33", "\uFF08\u540E\u7EED\uFF09\u81EA\u52A8\u7B5B\u9009\u9AD8\u6F5C\u65B0\u4EBA\u5E76\u4F18\u5148\u63A8\u8350\u7ED9\u8001\u677F"],
        salaryBase: 2600
      },
      {
        id: "supply",
        title: "\u6E20\u9053\u4E0E\u4F9B\u5E94\u94FE\u603B\u76D1",
        division: "corporate",
        divisionName: "\u96C6\u56E2\u603B\u90E8",
        icon: "\u{1F69A}",
        desc: "\u7EDF\u7BA1\u4EE3\u5DE5\u5236\u9020\u3001\u5E93\u5B58\u4E0E\u53D1\u884C\u6E20\u9053\uFF1A\u5728\u4F53\u91CF\u8BAE\u4EF7\u57FA\u7840\u4E0A\u8FDB\u4E00\u6B65\u538B\u4F4E\u5B9E\u4F53\u4EE3\u5DE5\u5355\u4EF7\uFF0C\u964D\u4F4E\u6392\u4EA7\u5EF6\u8BEF\u98CE\u9669\u3002",
        duties: ["\u5B9E\u4F53\u4EE3\u5DE5\u5355\u4EF7\u5728\u4F53\u91CF\u7B49\u7EA7\u4E4B\u4E0A\u518D\u964D\uFF08\u6BCF\u661F -1.5%\uFF09", "\u534F\u8C03\u4EE3\u5DE5\u5382\u6392\u4EA7\u3001\u964D\u4F4E\u52A0\u6025\u8D39", "\u5BF9\u63A5\u7ECF\u9500\u5546\u3001\u4E0B\u8F7D/\u6D41\u5A92\u4F53/\u7F51\u8D2D\u5E73\u53F0\u4E0E\u53CB\u597D\u7535\u53F0\u7F51\u7EDC"],
        salaryBase: 2400
      }
    ];
    ROLE_MAP = Object.fromEntries(ROLES.map((r) => [r.id, r]));
    DIFFICULTY_DEFS = {
      easy: { name: "\u8F7B\u677E", desc: "\u8D77\u59CB\u8D44\u91D1\u5145\u88D5\uFF0C\u6536\u5165 +12%\uFF0C\u6210\u672C -6%\uFF0C\u5BF9\u624B\u6E29\u548C\u3002\u9002\u5408\u719F\u6089\u73A9\u6CD5\u3002", cashMult: 1.6, revMult: 1.12, costMult: 0.94, rivalMult: 0.88 },
      normal: { name: "\u6807\u51C6", desc: "\u63A8\u8350\u4F53\u9A8C\u3002\u8D44\u91D1\u521A\u597D\u591F\u8D77\u6B65\uFF0C\u6BCF\u4E2A\u51B3\u5B9A\u90FD\u8981\u7CBE\u6253\u7EC6\u7B97\u3002", cashMult: 1, revMult: 1, costMult: 1, rivalMult: 1 },
      hard: { name: "\u786C\u6838", desc: "\u8D77\u59CB\u8D44\u91D1\u7D27\u5F20\uFF0C\u6536\u5165 -8%\uFF0C\u6210\u672C +8%\uFF0C\u5BF9\u624B\u66F4\u5F3A\u52BF\u3002\u732E\u7ED9\u8001\u7EC3\u7684\u5531\u7247\u5927\u4EA8\u3002", cashMult: 0.65, revMult: 0.92, costMult: 1.08, rivalMult: 1.1 },
      sandbox: { name: "\u6C99\u76D2", desc: "\u8D77\u59CB\u8D44\u91D1 500 \u4E07\uFF0C\u4E0D\u4F1A\u7834\u4EA7\uFF0C\u968F\u4FBF\u6298\u817E\u4F60\u7684\u97F3\u4E50\u5E1D\u56FD\u3002", cashMult: 12, revMult: 1, costMult: 1, rivalMult: 0.95 }
    };
  }
});

// src/game/avatar.ts
function randomLook(rng) {
  const style = rng.int(0, HAIR_STYLES.length - 1);
  const longHair = [4, 5, 6, 7, 8, 9, 10, 13].includes(style);
  return {
    skin: rng.int(0, SKINS.length - 1),
    face: rng.int(0, FACES.length - 1),
    hair: style,
    hairColor: rng.int(0, HAIR_COLORS.length - 1),
    eyes: rng.int(0, EYES.length - 1),
    mouth: rng.int(0, MOUTHS.length - 1),
    facialHair: rng.chance(0.14) && !longHair ? rng.int(1, FACIAL_HAIRS.length - 1) : 0,
    glasses: rng.chance(0.22) ? rng.int(1, GLASSES.length - 1) : 0,
    hat: rng.chance(0.18) ? rng.int(1, HATS.length - 1) : 0,
    outfit: rng.int(0, OUTFITS.length - 1),
    outfitColor: rng.int(0, OUTFIT_COLORS.length - 1),
    accessory: rng.chance(0.28) ? rng.int(1, ACCESSORIES.length - 1) : 0,
    bg: rng.int(0, BGS.length - 1)
  };
}
function randomCover(rng) {
  return { palette: rng.int(0, COVER_PALETTES.length - 1), pattern: rng.int(0, 11), font: rng.int(0, 3), shape: rng.int(0, 3) };
}
var SKINS, HAIR_COLORS, HAIR_STYLES, FACES, EYES, MOUTHS, FACIAL_HAIRS, GLASSES, HATS, OUTFITS, OUTFIT_COLORS, ACCESSORIES, BGS, COVER_PALETTES;
var init_avatar = __esm({
  "src/game/avatar.ts"() {
    "use strict";
    SKINS = [
      { color: "#f9dcc9", shadow: "#e9bda5", name: "\u74F7\u767D" },
      { color: "#f2c6a5", shadow: "#dfa988", name: "\u6696\u674F" },
      { color: "#e0a680", shadow: "#c98a66", name: "\u871C\u6843" },
      { color: "#c2855c", shadow: "#a76c47", name: "\u5C0F\u9EA6" },
      { color: "#96603f", shadow: "#7c4c30", name: "\u53E4\u94DC" },
      { color: "#69412c", shadow: "#54311f", name: "\u6DF1\u68D5" }
    ];
    HAIR_COLORS = [
      { color: "#241a16", name: "\u4E4C\u9ED1" },
      { color: "#4a2f21", name: "\u6DF1\u68D5" },
      { color: "#7a4a2a", name: "\u6817\u68D5" },
      { color: "#b07a3a", name: "\u8702\u871C\u91D1" },
      { color: "#e4c06a", name: "\u94C2\u91D1" },
      { color: "#b84a2c", name: "\u59DC\u7EA2" },
      { color: "#8a8f98", name: "\u94F6\u7070" },
      { color: "#e9e4dc", name: "\u96EA\u767D" },
      { color: "#3f6fb5", name: "\u7535\u5149\u84DD" },
      { color: "#c2569a", name: "\u6447\u6EDA\u7C89" }
    ];
    HAIR_STYLES = ["\u5229\u843D\u77ED\u53D1", "\u590D\u53E4\u80CC\u5934", "\u6781\u7B80\u5BF8\u5934", "\u84EC\u677E\u7206\u70B8\u5934", "\u4E2D\u5206\u957F\u53D1", "\u957F\u76F4\u53D1", "\u5927\u6CE2\u6D6A", "\u9AD8\u9A6C\u5C3E", "\u53CC\u4E38\u5B50\u5934", "\u810F\u8FAB", "\u72FC\u5C3E\u9CBB\u9C7C\u5934", "\u4E38\u5B50\u5934", "\u83AB\u897F\u5E72", "\u9F50\u8033\u6CE2\u6CE2\u5934"];
    FACES = ["\u9E45\u86CB\u8138", "\u5706\u8138", "\u65B9\u8138", "\u5FC3\u5F62\u8138"];
    EYES = ["\u81EA\u7136", "\u6E29\u67D4", "\u9510\u5229", "\u7B11\u773C", "\u9B45\u60D1"];
    MOUTHS = ["\u5FAE\u7B11", "\u81EA\u4FE1\u9732\u9F7F", "\u9177\u9177\u5E73\u5634", "\u60CA\u8BB6", "\u6D45\u7B11", "\u574F\u7B11"];
    FACIAL_HAIRS = ["\u65E0", "\u5C0F\u80E1\u5B50", "\u5C71\u7F8A\u80E1", "\u7EDC\u816E\u80E1", "\u516B\u5B57\u80E1"];
    GLASSES = ["\u65E0", "\u5706\u6846\u773C\u955C", "\u65B9\u6846\u773C\u955C", "\u58A8\u955C", "\u98DE\u884C\u5458\u58A8\u955C"];
    HATS = ["\u65E0", "\u8F6F\u5462\u5E3D", "\u68D2\u7403\u5E3D", "\u8D1D\u96F7\u5E3D", "\u725B\u4ED4\u5E3D", "\u6BDB\u7EBF\u5E3D", "\u53D1\u5E26"];
    OUTFITS = ["\u897F\u88C5\u5916\u5957", "\u76AE\u5939\u514B", "\u4E39\u5B81\u5916\u5957", "\u7B80\u7EA6 T \u6064", "\u4EAE\u7247\u6F14\u51FA\u670D", "\u8FDE\u5E3D\u536B\u8863", "\u590D\u53E4\u5927\u7FFB\u9886\u886C\u886B", "\u957F\u98CE\u8863", "\u65E0\u8896\u80CC\u5FC3", "\u821E\u53F0\u6597\u7BF7"];
    OUTFIT_COLORS = [
      { main: "#b53a34", dark: "#7e211d", light: "#e8b1a5", name: "\u7EEF\u7EA2" },
      { main: "#2d466e", dark: "#1a2a45", light: "#b8c7e0", name: "\u5348\u591C\u84DD" },
      { main: "#d39a2c", dark: "#9a6a14", light: "#f5dfa6", name: "\u82A5\u672B\u9EC4" },
      { main: "#1f7a75", dark: "#11504c", light: "#a9ded9", name: "\u5B54\u96C0\u7EFF" },
      { main: "#6d3f99", dark: "#472464", light: "#d3bcec", name: "\u8461\u8404\u7D2B" },
      { main: "#d95f8a", dark: "#9e355e", light: "#f8c4d7", name: "\u73AB\u7470\u7C89" },
      { main: "#232126", dark: "#0f0e11", light: "#8a8791", name: "\u58A8\u9ED1" },
      { main: "#ece2cf", dark: "#b7a98d", light: "#94826a", name: "\u8C61\u7259\u767D" },
      { main: "#4e7a3a", dark: "#2f5122", light: "#c0d9ae", name: "\u68EE\u6797\u7EFF" },
      { main: "#d66a28", dark: "#9b430f", light: "#f6c29d", name: "\u843D\u65E5\u6A59" }
    ];
    ACCESSORIES = ["\u65E0", "\u8033\u73AF", "\u91D1\u94FE\u5B50", "\u8033\u673A", "\u56F4\u5DFE", "\u6CE2\u6D1B\u9886\u5E26", "\u661F\u5F62\u5FBD\u7AE0"];
    BGS = [
      { from: "#f4e3c3", to: "#e8c58f", name: "\u5976\u6CB9\u5531\u7247" },
      { from: "#f6c7b4", to: "#e88e7c", name: "\u73CA\u745A" },
      { from: "#c7e6da", to: "#8cc7b4", name: "\u8584\u8377\u6C7D\u6C34" },
      { from: "#bcd9f2", to: "#7fb0dc", name: "\u6674\u7A7A" },
      { from: "#d9cdf3", to: "#ad9ae0", name: "\u85B0\u8863\u8349" },
      { from: "#f2dc9e", to: "#d9b45b", name: "\u82A5\u672B\u821E\u53F0" },
      { from: "#3b3f52", to: "#1e2131", name: "\u591C\u5E97\u9713\u8679" },
      { from: "#f4a6c2", to: "#d96b97", name: "\u73AB\u7470\u70ED\u6D6A" },
      { from: "#a9cf9d", to: "#6c9d67", name: "\u68EE\u6797\u6E05\u6668" },
      { from: "#f7b27a", to: "#e2704d", name: "\u843D\u65E5\u80F6\u5377" }
    ];
    COVER_PALETTES = [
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
  }
});

// src/game/radioformats.ts
function radioProfile(name) {
  if (!name) return void 0;
  return RADIO_FORMAT_PROFILES.find((p) => p.name === name);
}
function radioStationTaste(st) {
  if (!st) return { likes: [], dislikes: [] };
  if (st.likes && st.likes.length || st.dislikes && st.dislikes.length) {
    return { likes: st.likes ?? [], dislikes: st.dislikes ?? [] };
  }
  const p = radioProfile(st.format);
  return { likes: p?.likes ?? [], dislikes: p?.dislikes ?? [] };
}
function radioTasteFor(st, genre) {
  const t = radioStationTaste(st);
  if (t.likes.includes(genre)) return "like";
  if (t.dislikes.includes(genre)) return "dislike";
  return "neutral";
}
function ownedRadioPreference(stations, genre) {
  let like = 0, dislike = 0;
  for (const st of stations ?? []) {
    const t = radioTasteFor(st, genre);
    if (t === "like") like += 1;
    else if (t === "dislike") dislike += 1;
  }
  return {
    like,
    dislike,
    airplayMult: clamp(1 + 0.05 * like - 0.06 * dislike, 0.78, 1.25),
    momentumDelta: 0.02 * like - 0.025 * dislike
  };
}
function mergeRadioTaste(profiles) {
  const likes = [];
  const dislikes = [];
  for (const p of profiles) for (const g of p.likes) if (!likes.includes(g)) likes.push(g);
  for (const p of profiles) for (const g of p.dislikes) if (!dislikes.includes(g) && !likes.slice(0, 6).includes(g)) dislikes.push(g);
  return { likes: likes.slice(0, 6), dislikes: dislikes.slice(0, 4) };
}
function radioFormatAvailable(p, year) {
  const r = FORMAT_YEARS[p.name];
  if (!r) return true;
  return year >= r[0] && (r[1] == null || year <= r[1]);
}
function availableRadioProfiles(year) {
  return RADIO_FORMAT_PROFILES.filter((p) => radioFormatAvailable(p, year));
}
var RADIO_FORMAT_PROFILES, RADIO_FORMATS, FORMAT_YEARS;
var init_radioformats = __esm({
  "src/game/radioformats.ts"() {
    "use strict";
    init_rng();
    RADIO_FORMAT_PROFILES = [
      { name: "Top 40 \u6D41\u884C\u7535\u53F0", short: "Top 40", group: "\u6D41\u884C", likes: ["pop", "rnb", "kpop", "house", "edm"], dislikes: ["metal", "classical", "bluegrass"], desc: "\u5FAA\u73AF\u64AD\u653E\u5F53\u4E0B\u6700\u70ED\u5355\u66F2\uFF0C\u8FFD\u9010\u699C\u5355\u4E0E\u77ED\u89C6\u9891\u70ED\u6897\uFF1B\u5BF9\u9752\u5C11\u5E74\u5076\u50CF\u53C8\u7231\u53C8\u6068\u3002", audience: "15\u201324 \u5C81\u5E74\u8F7B\u542C\u4F17\u3001\u901A\u52E4\u65CF" },
      { name: "\u6210\u4EBA\u6D41\u884C (AC) \u7535\u53F0", short: "AC", group: "\u6D41\u884C", likes: ["pop", "soul", "rnb", "jazz", "smoothjazz"], dislikes: ["metal", "trap", "punk"], desc: "\u67D4\u548C\u7F16\u6392\u7684\u6210\u4EBA\u6D41\u884C\u4E0E\u6292\u60C5\u91D1\u66F2\uFF0C\u529E\u516C\u5BA4\u4E0E\u8F66\u8F7D\u573A\u666F\u7684\u4E3B\u529B\u3002", audience: "25\u201349 \u5C81\u6210\u4EBA\u542C\u4F17\uFF0C\u5973\u6027\u504F\u591A" },
      { name: "Hot AC \u7535\u53F0", short: "Hot AC", group: "\u6D41\u884C", likes: ["pop", "altrock", "indie", "rnb"], dislikes: ["metal", "classical"], desc: "\u6BD4 AC \u66F4\u8D34\u8FD1\u5F53\u4E0B\u6D41\u884C\uFF0C\u4E5F\u613F\u610F\u7ED9\u6210\u4EBA\u53E6\u7C7B\u4E0E\u72EC\u7ACB\u6D41\u884C\u7559\u4F4D\u7F6E\u3002", audience: "20\u201344 \u5C81\u90FD\u5E02\u767D\u9886" },
      { name: "\u7ECF\u5178\u6D41\u884C\u7535\u53F0", short: "Classic Pop", group: "\u6D41\u884C", likes: ["pop", "soul", "disco", "swing", "rock"], dislikes: ["trap", "metal", "emo"], desc: "70\u201390 \u5E74\u4EE3\u6D41\u884C\u91D1\u66F2\u8F6E\u64AD\uFF0C\u517C\u987E\u6000\u65E7\u4E0E\u8F7B\u5FEB\u821E\u66F2\u3002", audience: "35\u201355 \u5C81\u6000\u65E7\u542C\u4F17" },
      { name: "\u6000\u65E7\u91D1\u66F2 (Oldies) \u7535\u53F0", short: "Oldies", group: "\u6D41\u884C", likes: ["rockabilly", "soul", "pop", "swing", "blues", "rock"], dislikes: ["trap", "emo", "edm", "kpop"], desc: "50\u201360 \u5E74\u4EE3\u8001\u6B4C\u4E0E\u65E9\u671F\u6447\u6EDA\uFF0C\u590D\u53E4\u6C7D\u8F66\u5F71\u9662\u5F0F\u7684\u6000\u65E7\u6C1B\u56F4\u3002", audience: "50 \u5C81\u4EE5\u4E0A\u53CA\u590D\u53E4\u6587\u5316\u7231\u597D\u8005" },
      { name: "\u7ECF\u5178\u6447\u6EDA\u7535\u53F0", short: "Classic Rock", group: "\u6447\u6EDA", likes: ["rock", "blues", "folk", "country", "americana"], dislikes: ["kpop", "jpop", "trap", "house"], desc: "60\u201380 \u5E74\u4EE3\u6447\u6EDA\u7ECF\u5178\u4E0E\u5E03\u9C81\u65AF\u6839\u6E90\uFF0C\u5409\u4ED6\u72EC\u594F\u662F\u7075\u9B42\u3002", audience: "30\u201360 \u5C81\u7537\u6027\u542C\u4F17\u4E3A\u4E3B" },
      { name: "\u4E3B\u52A8\u6447\u6EDA\u7535\u53F0", short: "Active Rock", group: "\u6447\u6EDA", likes: ["rock", "metal", "punk", "altrock", "grunge"], dislikes: ["kpop", "jpop", "pop"], desc: "\u91CD\u5409\u4ED6\u3001\u91CD\u9F13\u70B9\u7684\u65B0\u6D3E\u6447\u6EDA\u4E0E\u91D1\u5C5E\uFF0C\u6392\u65A5\u5076\u50CF\u6D41\u884C\u3002", audience: "18\u201340 \u5C81\u786C\u6838\u6447\u6EDA\u4E50\u8FF7" },
      { name: "\u53E6\u7C7B\u6447\u6EDA\u7535\u53F0", short: "Alternative", group: "\u6447\u6EDA", likes: ["altrock", "indie", "emo", "grunge", "punk"], dislikes: ["country", "pop"], desc: "\u4E3B\u6D41\u4E4B\u5916\u7684\u58F0\u97F3\uFF1A\u53E6\u7C7B\u3001\u60C5\u7EEA\u6447\u6EDA\u4E0E\u72EC\u7ACB\u4E50\u961F\u3002", audience: "16\u201335 \u5C81\u53E6\u7C7B\u9752\u5E74" },
      { name: "\u72EC\u7ACB / \u6821\u56ED\u7535\u53F0", short: "Indie/College", group: "\u6447\u6EDA", likes: ["indie", "altrock", "emo", "citypop", "jazz", "folk"], dislikes: ["pop", "disco", "edm"], desc: "\u975E\u5546\u4E1A\u7535\u53F0\uFF0CDJ \u81EA\u4E3B\u9009\u66F2\uFF0C\u504F\u7231\u72EC\u7ACB\u4E0E\u5B9E\u9A8C\u6C14\u8D28\u3002", audience: "\u5927\u5B66\u751F\u3001\u6587\u827A\u9752\u5E74\u4E0E\u4E50\u8BC4\u4EBA" },
      { name: "\u9AD8\u6821\u7535\u53F0", short: "Campus", group: "\u6447\u6EDA", likes: ["indie", "emo", "punk", "hiphop", "altrock", "kpop"], dislikes: ["classical", "smoothjazz", "swing"], desc: "\u5927\u5B66\u6821\u56ED\u91CC\u7684\u6D3B\u529B\u7535\u53F0\uFF1A\u4ECE\u670B\u514B\u5230\u5730\u4E0B\u8BF4\u5531\u90FD\u6562\u64AD\u3002", audience: "18\u201324 \u5C81\u5927\u5B66\u751F" },
      { name: "\u91D1\u5C5E\u7535\u53F0", short: "Metal", group: "\u6447\u6EDA", likes: ["metal", "rock", "punk", "grunge"], dislikes: ["kpop", "jpop", "pop", "disco"], desc: "\u91CD\u91D1\u5C5E\u4E0E\u786C\u6447\u6EDA\u7684\u4E13\u95E8\u9891\u6BB5\uFF0C\u53CC\u8E29\u4E0E\u5636\u543C\u662F\u6807\u914D\u3002", audience: "18\u201335 \u5C81\u91D1\u5C5E\u515A" },
      { name: "\u670B\u514B\u7535\u53F0", short: "Punk", group: "\u6447\u6EDA", likes: ["punk", "rock", "altrock", "emo", "grunge"], dislikes: ["pop", "smoothjazz"], desc: "\u4E09\u548C\u5F26\u3001\u5FEB\u8282\u594F\u4E0E\u53CD\u6297\u7CBE\u795E\uFF0C\u5730\u4E0B\u670B\u514B\u4E0E\u6ED1\u677F\u6587\u5316\u9635\u5730\u3002", audience: "15\u201330 \u5C81\u670B\u514B\u4E0E\u6ED1\u677F\u9752\u5E74" },
      { name: "\u5783\u573E\u6447\u6EDA\u7535\u53F0", short: "Grunge", group: "\u6447\u6EDA", likes: ["grunge", "rock", "altrock", "metal", "blues"], dislikes: ["kpop", "jpop", "disco"], desc: "90 \u5E74\u4EE3\u897F\u96C5\u56FE\u4E4B\u58F0\uFF1A\u5931\u771F\u5409\u4ED6\u3001\u9634\u90C1\u65CB\u5F8B\u4E0E\u6CD5\u5170\u7ED2\u886C\u886B\u3002", audience: "25\u201345 \u5C81 90 \u5E74\u4EE3\u6447\u6EDA\u8FF7" },
      { name: "\u4E61\u6751\u7535\u53F0", short: "Country", group: "\u4E61\u6751/\u6839\u6E90", likes: ["country", "americana", "bluegrass", "rockabilly", "folk"], dislikes: ["hiphop", "trap", "house", "metal"], desc: "\u7F8E\u56FD\u4E61\u6751\u97F3\u4E50\u7684\u6838\u5FC3\u9635\u5730\uFF1A\u65B0\u4F20\u7EDF\u4E0E\u6D41\u884C\u4E61\u6751\u901A\u5403\uFF0C\u542C\u4F17\u5FE0\u8BDA\u5EA6\u6781\u9AD8\uFF0C\u5355\u66F2\u80FD\u78E8\u699C\u5F88\u4E45\u3002", audience: "25\u201354 \u5C81\u4E61\u6751\u542C\u4F17\uFF0C\u8986\u76D6\u5357\u90E8\u4E0E\u4E2D\u897F\u90E8" },
      { name: "\u7ECF\u5178\u4E61\u6751\u7535\u53F0", short: "Classic Country", group: "\u4E61\u6751/\u6839\u6E90", likes: ["country", "americana", "bluegrass", "rockabilly", "gospel"], dislikes: ["trap", "house", "edm", "kpop"], desc: "50\u201390 \u5E74\u4EE3\u7ECF\u5178\u4E61\u6751\u4E0E\u7EB3\u4EC0\u7EF4\u5C14\u4E4B\u58F0\uFF0C\u6000\u65E7\u800C\u4FDD\u5B88\u3002", audience: "45 \u5C81\u4EE5\u4E0A\u4E61\u6751\u8001\u542C\u4F17" },
      { name: "\u7F8E\u5F0F\u6C11\u8C23 (Americana) \u7535\u53F0", short: "Americana", group: "\u4E61\u6751/\u6839\u6E90", likes: ["americana", "folk", "country", "blues", "indie", "bluegrass"], dislikes: ["edm", "house", "trap"], desc: "\u624E\u6839\u4F20\u7EDF\u53C8\u9762\u5411\u5F53\u4E0B\u7684\u6839\u6E90\u97F3\u4E50\uFF1A\u6C11\u8C23\u3001\u4E61\u6751\u3001\u84DD\u8C03\u4E0E\u7075\u9B42\u7684\u4EA4\u53C9\u53E3\u3002", audience: "30\u201355 \u5C81\u6587\u827A\u4E2D\u5E74\u4E0E\u4E50\u8BC4\u4EBA" },
      { name: "\u84DD\u8349\u7535\u53F0", short: "Bluegrass", group: "\u4E61\u6751/\u6839\u6E90", likes: ["bluegrass", "country", "americana", "folk", "gospel"], dislikes: ["trap", "house", "metal", "edm"], desc: "\u73ED\u5353\u7434\u3001\u66FC\u9640\u6797\u4E0E\u4E09\u58F0\u90E8\u548C\u58F0\u7684\u9AD8\u8D85\u6280\u827A\u5C55\u793A\u573A\u3002", audience: "\u963F\u5DF4\u62C9\u5951\u4E9A\u4E0E\u4E61\u6751\u4F20\u7EDF\u4E50\u8FF7" },
      { name: "\u90FD\u5E02\u5F53\u4EE3 (Urban) \u7535\u53F0", short: "Urban", group: "\u7075\u9B42/\u8282\u594F", likes: ["rnb", "hiphop", "soul", "trap", "gospel"], dislikes: ["country", "rockabilly", "bluegrass"], desc: "\u57CE\u5E02 R&B\u3001\u563B\u54C8\u4E0E\u7075\u9B42\u4E50\u7684\u4E3B\u9635\u5730\uFF0C\u8282\u594F\u611F\u4E0E\u4F4E\u97F3\u662F\u6838\u5FC3\u3002", audience: "18\u201334 \u5C81\u90FD\u5E02\u542C\u4F17" },
      { name: "R&B / \u7075\u9B42\u4E50\u7535\u53F0", short: "R&B/Soul", group: "\u7075\u9B42/\u8282\u594F", likes: ["rnb", "soul", "gospel", "smoothjazz", "jazz"], dislikes: ["metal", "punk"], desc: "\u4E1D\u6ED1\u8F6C\u97F3\u4E0E\u6DF1\u60C5\u6162\u677F\uFF0C\u4ECE\u6469\u57CE\u5230\u65B0\u7075\u9B42\u4E50\u4E00\u8109\u76F8\u627F\u3002", audience: "25\u201349 \u5C81 R&B \u4E0E\u7075\u9B42\u4E50\u7231\u597D\u8005" },
      { name: "\u653E\u514B\u7535\u53F0", short: "Funk", group: "\u7075\u9B42/\u8282\u594F", likes: ["funk", "disco", "soul", "house", "blues"], dislikes: ["classical", "bluegrass"], desc: "\u8D1D\u65AFslap \u4E0E\u94DC\u7BA1\u5207\u5206\uFF0C\u8BA9\u4EBA\u5FCD\u4E0D\u4F4F\u8DDF\u7740\u70B9\u5934\u7684\u5F8B\u52A8\u9891\u6BB5\u3002", audience: "25\u201345 \u5C81\u821E\u66F2\u4E0E\u5F8B\u52A8\u7231\u597D\u8005" },
      { name: "\u563B\u54C8\u7535\u53F0", short: "Hip-Hop", group: "\u7075\u9B42/\u8282\u594F", likes: ["hiphop", "trap", "rnb", "reggaeton"], dislikes: ["country", "bluegrass", "americana"], desc: "\u8BF4\u5531\u4E0E\u9677\u9631\u97F3\u4E50\u7684\u4E3B\u573A\uFF0C\u7F8E\u56FD\u6700\u5403\u9999\u7684\u9752\u5E74\u6587\u5316\u9891\u6BB5\u3002", audience: "15\u201334 \u5C81\u563B\u54C8\u542C\u4F17" },
      { name: "\u798F\u97F3\u7535\u53F0", short: "Gospel", group: "\u7075\u9B42/\u8282\u594F", likes: ["gospel", "soul", "rnb", "blues"], dislikes: ["metal", "punk", "trap"], desc: "\u6559\u5802\u5408\u5531\u4E0E\u8D5E\u7F8E\u8BD7\uFF0C\u6EDA\u70EB\u55D3\u97F3\u4E0E uplifting \u7F16\u66F2\u3002", audience: "\u975E\u88D4\u6559\u4F1A\u793E\u533A\u4E0E\u5BB6\u5EAD\u542C\u4F17" },
      { name: "\u96F7\u9B3C\u7535\u53F0", short: "Reggae", group: "\u62C9\u4E01/\u4E16\u754C", likes: ["reggae", "latin", "reggaeton"], dislikes: ["metal", "country"], desc: "\u7259\u4E70\u52A0\u53CD\u62CD\u8282\u594F\u4E0E\u52A0\u52D2\u6BD4\u6D77\u5C9B\u98CE\u60C5\uFF0C\u590F\u65E5\u6C14\u606F\u6D53\u539A\u3002", audience: "\u52A0\u52D2\u6BD4\u88D4\u4E0E\u96F7\u9B3C\u4E50\u8FF7" },
      { name: "\u62C9\u4E01\u6D41\u884C\u7535\u53F0", short: "Latin Pop", group: "\u62C9\u4E01/\u4E16\u754C", likes: ["latin", "reggaeton", "pop", "kpop"], dislikes: ["metal", "country"], desc: "\u897F\u73ED\u7259\u8BED\u4E0E\u82F1\u8BED\u53CC\u8BED\u62C9\u4E01\u6D41\u884C\uFF0C\u5E74\u8F7B\u542C\u4F17\u589E\u957F\u6700\u5FEB\u3002", audience: "\u62C9\u7F8E\u88D4\u53CA\u8DE8\u6587\u5316\u5E74\u8F7B\u542C\u4F17" },
      { name: "\u533A\u57DF\u58A8\u897F\u54E5 (Regional Mexican) \u7535\u53F0", short: "Regional Mexican", group: "\u62C9\u4E01/\u4E16\u754C", likes: ["latin", "reggaeton", "americana", "country"], dislikes: ["edm", "house", "trap"], desc: "\u58A8\u897F\u54E5\u5317\u90E8\u4E0E\u7F8E\u58A8\u8FB9\u5883\u7684\u4F20\u7EDF\u4E0E\u6D41\u884C\u878D\u5408\u9891\u6BB5\uFF0C\u73ED\u591A\u94AE\u4E0E\u624B\u98CE\u7434\u3002", audience: "\u58A8\u897F\u54E5\u88D4\u7F8E\u56FD\u4EBA\u4E0E\u897F\u5357\u90E8\u542C\u4F17" },
      { name: "\u70ED\u5E26\u62C9\u4E01\u7535\u53F0", short: "Tropical Latin", group: "\u62C9\u4E01/\u4E16\u754C", likes: ["latin", "reggaeton", "reggae", "disco"], dislikes: ["metal", "grunge"], desc: "\u8428\u5C14\u8428\u3001\u6885\u4F26\u683C\u4E0E\u70ED\u5E26\u821E\u66F2\uFF0C\u6D3E\u5BF9\u4E0E\u6D77\u6EE9\u7684\u8282\u62CD\u3002", audience: "\u62C9\u7F8E\u88D4\u5BB6\u5EAD\u4E0E\u821E\u66F2\u7231\u597D\u8005" },
      { name: "\u821E\u66F2 (Dance) \u7535\u53F0", short: "Dance", group: "\u821E\u66F2/\u7535\u5B50", likes: ["edm", "house", "disco", "pop", "kpop"], dislikes: ["folk", "bluegrass", "country"], desc: "\u56DB\u56DB\u62CD\u4E0E\u4FF1\u4E50\u90E8\u70ED\u5355\uFF0C\u4ECE\u8FEA\u65AF\u79D1\u5230\u6D69\u5BA4\u4E0E\u6D41\u884C\u821E\u66F2\u3002", audience: "16\u201330 \u5C81\u591C\u5E97\u4E0E\u6D3E\u5BF9\u4EBA\u7FA4" },
      { name: "\u7535\u5B50\u821E\u66F2 (EDM) \u7535\u53F0", short: "EDM", group: "\u821E\u66F2/\u7535\u5B50", likes: ["edm", "house", "synthpop", "trap"], dislikes: ["folk", "country", "jazz", "classical"], desc: "\u97F3\u4E50\u8282\u4E0E\u7535\u97F3\u8282\u62CD\uFF0CDrop \u4E00\u54CD\u5168\u573A\u6CB8\u817E\u3002", audience: "16\u201328 \u5C81\u7535\u97F3\u7231\u597D\u8005" },
      { name: "\u5408\u6210\u5668\u6D41\u884C\u7535\u53F0", short: "Synth-Pop", group: "\u821E\u66F2/\u7535\u5B50", likes: ["synthpop", "citypop", "pop", "edm", "indie"], dislikes: ["country", "blues"], desc: "\u5408\u6210\u5668\u97F3\u8272\u4E0E\u590D\u53E4\u672A\u6765\u611F\uFF0C80 \u5E74\u4EE3\u65B0\u6D6A\u6F6E\u4E0E\u5F53\u4EE3\u590D\u5174\u3002", audience: "20\u201340 \u5C81\u590D\u53E4\u7535\u5B50\u4E50\u8FF7" },
      { name: "\u7235\u58EB / Smooth Jazz \u7535\u53F0", short: "Jazz", group: "\u7235\u58EB/\u516C\u5171", likes: ["jazz", "smoothjazz", "soul", "swing", "citypop"], dislikes: ["metal", "punk", "trap"], desc: "\u4ECE\u5927\u4E50\u961F\u5230\u987A\u7545\u7235\u58EB\uFF0C\u4F18\u96C5\u6175\u61D2\u7684\u90FD\u5E02\u591C\u95F4\u4F34\u4FA3\u3002", audience: "30\u201360 \u5C81\u90FD\u5E02\u4E2D\u4EA7\u4E0E\u7235\u58EB\u4E50\u8FF7" },
      { name: "\u6210\u4EBA\u4E13\u8F91\u53E6\u7C7B (AAA) \u7535\u53F0", short: "AAA", group: "\u7235\u58EB/\u516C\u5171", likes: ["indie", "americana", "altrock", "folk", "citypop"], dislikes: ["edm", "trap", "metal"], desc: "\u9762\u5411\u6210\u4EBA\u7684\u4E13\u8F91\u5BFC\u5411\u53E6\u7C7B\u7535\u53F0\uFF1A\u72EC\u7ACB\u3001 Americana \u4E0E\u53E6\u7C7B\u6447\u6EDA\u3002", audience: "28\u201350 \u5C81\u6210\u719F\u72EC\u7ACB\u4E50\u8FF7" },
      { name: "\u516C\u5171\u5E7F\u64AD\u7535\u53F0", short: "Public/NPR", group: "\u7235\u58EB/\u516C\u5171", likes: ["classical", "jazz", "folk", "blues", "gospel", "bluegrass"], dislikes: ["trap", "edm", "metal"], desc: "\u975E\u5546\u4E1A\u516C\u5171\u5E7F\u64AD\uFF1A\u53E4\u5178\u3001\u7235\u58EB\u3001\u6C11\u8C23\u4E0E\u6587\u5316\u8282\u76EE\u4E3A\u4E3B\uFF0C\u53D7\u4F17\u6559\u80B2\u7A0B\u5EA6\u9AD8\u3002", audience: "\u9AD8\u5B66\u5386\u3001\u4E2D\u9AD8\u6536\u5165\u542C\u4F17" },
      { name: "\u5927\u4E50\u961F / \u7ECF\u5178\u7235\u58EB\u7535\u53F0", short: "Big Band", group: "\u7235\u58EB/\u516C\u5171", likes: ["swing", "jazz", "classical", "blues", "gospel"], dislikes: ["trap", "punk", "edm", "house"], desc: "\u6447\u6446\u5927\u4E50\u961F\u4E0E\u7ECF\u5178\u7235\u58EB\uFF0C\u94DC\u7BA1\u9F50\u9E23\u7684\u9EC4\u91D1\u5E74\u4EE3\u56DE\u58F0\u3002", audience: "\u590D\u53E4\u7235\u58EB\u4E0E\u821E\u5385\u6587\u5316\u7231\u597D\u8005" },
      { name: "\u57FA\u7763\u6559 AC \u7535\u53F0", short: "Christian AC", group: "\u5176\u4ED6", likes: ["gospel", "pop", "rnb", "soul", "classical"], dislikes: ["trap", "metal", "punk", "hiphop"], desc: "\u5BB6\u5EAD\u53CB\u597D\u3001\u4FE1\u4EF0\u5BFC\u5411\u7684\u6210\u4EBA\u5F53\u4EE3\u7535\u53F0\uFF0C\u504F\u7231\u6E29\u6696\u6B63\u5411\u7684\u6D41\u884C\u4E0E\u798F\u97F3\u3002", audience: "\u57FA\u7763\u5F92\u5BB6\u5EAD\u4E0E\u4FDD\u5B88\u542C\u4F17" }
    ];
    RADIO_FORMATS = RADIO_FORMAT_PROFILES.map((p) => p.name);
    FORMAT_YEARS = {
      "Top 40 \u6D41\u884C\u7535\u53F0": [1950],
      "\u6210\u4EBA\u6D41\u884C (AC) \u7535\u53F0": [1961],
      "Hot AC \u7535\u53F0": [1983],
      "\u7ECF\u5178\u6D41\u884C\u7535\u53F0": [1970],
      "\u6000\u65E7\u91D1\u66F2 (Oldies) \u7535\u53F0": [1970],
      "\u7ECF\u5178\u6447\u6EDA\u7535\u53F0": [1980],
      "\u4E3B\u52A8\u6447\u6EDA\u7535\u53F0": [1981],
      "\u53E6\u7C7B\u6447\u6EDA\u7535\u53F0": [1978],
      "\u72EC\u7ACB / \u6821\u56ED\u7535\u53F0": [1975],
      "\u9AD8\u6821\u7535\u53F0": [1960],
      "\u91D1\u5C5E\u7535\u53F0": [1980],
      "\u670B\u514B\u7535\u53F0": [1976],
      "\u5783\u573E\u6447\u6EDA\u7535\u53F0": [1991],
      "\u4E61\u6751\u7535\u53F0": [1950],
      "\u7ECF\u5178\u4E61\u6751\u7535\u53F0": [1980],
      "\u7F8E\u5F0F\u6C11\u8C23 (Americana) \u7535\u53F0": [1990],
      "\u84DD\u8349\u7535\u53F0": [1950],
      "\u90FD\u5E02\u5F53\u4EE3 (Urban) \u7535\u53F0": [1972],
      "R&B / \u7075\u9B42\u4E50\u7535\u53F0": [1950],
      "\u653E\u514B\u7535\u53F0": [1968],
      "\u563B\u54C8\u7535\u53F0": [1986],
      "\u798F\u97F3\u7535\u53F0": [1950],
      "\u96F7\u9B3C\u7535\u53F0": [1972],
      "\u62C9\u4E01\u6D41\u884C\u7535\u53F0": [1980],
      "\u533A\u57DF\u58A8\u897F\u54E5 (Regional Mexican) \u7535\u53F0": [1960],
      "\u70ED\u5E26\u62C9\u4E01\u7535\u53F0": [1965],
      "\u821E\u66F2 (Dance) \u7535\u53F0": [1975],
      "\u7535\u5B50\u821E\u66F2 (EDM) \u7535\u53F0": [1990],
      "\u5408\u6210\u5668\u6D41\u884C\u7535\u53F0": [1979],
      "\u7235\u58EB / Smooth Jazz \u7535\u53F0": [1950],
      "\u6210\u4EBA\u4E13\u8F91\u53E6\u7C7B (AAA) \u7535\u53F0": [1990],
      "\u516C\u5171\u5E7F\u64AD\u7535\u53F0": [1950],
      "\u5927\u4E50\u961F / \u7ECF\u5178\u7235\u58EB\u7535\u53F0": [1950, 1962],
      "\u57FA\u7763\u6559 AC \u7535\u53F0": [1970]
    };
  }
});

// src/game/names.ts
function pluralize(noun) {
  return PLURAL[noun] ?? `${noun}s`;
}
function pickGenreWord(rng, list, genre, key) {
  const gw = genre ? GENRE_TITLE_WORDS[genre] : void 0;
  if (gw && key && rng.chance(0.42)) {
    const arr = gw[key];
    if (arr && arr.length) return rng.pick(arr);
  }
  return rng.pick(list);
}
function genEnglishSongTitle(rng, genre) {
  const A = () => pickGenreWord(rng, TITLE_ADJ, genre, "adj");
  const N = () => pickGenreWord(rng, TITLE_NOUN, genre, "noun");
  const V = () => rng.pick(TITLE_VERB);
  const n1 = N();
  const n2 = N();
  const a1 = A();
  const v1 = V();
  const patterns = [
    () => `${a1} ${n1}`,
    () => `Midnight ${n1}`,
    () => `${n1} in the ${n2}`,
    () => `${v1} with Me`,
    () => `${v1} Me ${a1}`,
    () => `The ${a1} ${n1}`,
    () => `Don't ${v1} ${n1}`,
    () => `I ${v1} the ${n1}`,
    () => `${n1} & ${n2}`,
    () => `${a1} ${n1} ${n2}`,
    () => `You ${v1} Me`,
    () => `${n1} of ${n2}`,
    () => `All the ${a1} ${pluralize(n1)}`,
    () => `We ${v1} ${n1}`,
    () => `Let's ${v1} the ${n1}`,
    () => `Ain't No ${n1}`,
    () => `Nothing but ${n1}`,
    () => `${v1}ing on the ${n2}`,
    () => `Saturday ${n1}`,
    () => `Summer ${n1}`,
    () => `Last ${n1}`,
    () => `Dear ${n1}`,
    () => `Hey, ${n1}`,
    () => `Goodbye, ${n1}`,
    () => `${n1} (${a1})`,
    () => `Little ${n1}`,
    () => `${a1} ${n1} Blues`,
    () => `${n1} No. 1`,
    () => `Mr. ${n1}`,
    () => `Miss ${n1}`,
    () => `${n1} Tonight`,
    () => `One More ${n1}`
  ];
  return rng.pick(patterns)().replace(/Danceing/g, "Dancing").replace(/Shineing/g, "Shining").replace(/Smileing/g, "Smiling").replace(/Teaseing/g, "Teasing").replace(/Promiseing/g, "Promising").replace(/Leaveing/g, "Leaving").replace(/Breatheing/g, "Breathing").replace(/Gloweing/g, "Glowing");
}
function genChineseTitle(rng) {
  const a = rng.pick(ZH_WORDS_A);
  const b = rng.pick(ZH_WORDS_B);
  if (a === b) return `${a}${rng.pick(["\u5149", "\u8272", "\u58F0", "\u591C", "\u98CE", "\u6D77", "\u68A6", "\u6B4C"])}`;
  return rng.chance(0.82) ? `${a}${b}` : `${a}\u7684${b}`;
}
function genSongTitle(rng, opts) {
  for (let i = 0; i < 30; i++) {
    const t = opts.lang === "zh" ? genChineseTitle(rng) : genEnglishSongTitle(rng, opts.genre);
    if (!opts.used.has(t)) {
      opts.used.add(t);
      return t;
    }
  }
  const fallback = `${opts.lang === "zh" ? genChineseTitle(rng) : genEnglishSongTitle(rng, opts.genre)} ${opts.used.size % 97}`;
  opts.used.add(fallback);
  return fallback;
}
function genAlbumTitle(rng, opts) {
  for (let i = 0; i < 40; i++) {
    let t;
    if (opts.lang === "zh") {
      const a = rng.pick(["\u591C", "\u665A", "\u661F", "\u5FC3", "\u68A6", "\u6D77", "\u98CE", "\u65F6", "\u5149", "\u4F60", "\u6211", "\u4ED6", "\u5979", "\u65C5", "\u590F", "\u51AC", "\u6625", "\u79CB", "\u82B1", "\u96FE", "\u4E91", "\u96E8", "\u6674", "\u96EA", "\u6708", "\u65E5", "\u6668", "\u5915", "\u5C9B", "\u57CE", "\u8857", "\u8DEF"]);
      const b = rng.pick(["\u884C", "\u5149", "\u8272", "\u7A7A", "\u4EE3", "\u7EAA", "\u4E8B", "\u6B4C", "\u96C6", "\u5F55", "\u5E97", "\u9986", "\u57CE", "\u6D77", "\u6F6E", "\u591C", "\u68A6", "\u5FC3", "\u58F0", "\u4E66", "\u8BD7", "\u4FE1", "\u8BED", "\u767D", "\u5C7F", "\u6E2F", "\u7EBF", "\u9762", "\u6E38", "\u8BB0", "\u8005", "\u4EBA", "\u95F4", "\u7AEF", "\u5904", "\u65B9", "\u5E74", "\u5B63", "\u65E5", "\u591C", "\u6E38", "\u541F", "\u60F3", "\u66F2", "\u8F91"]);
      const c = rng.pick(["", "", "", "\u7684", "\u4E4B", "\xB7", "\u4E0E", "\u548C"]);
      t = rng.chance(0.75) ? `${a}${c}${b}` : `${a}${a === b ? "\u4E4B" : ""}${b}${b === a ? "\u5149" : ""}`;
      if (c === "\xB7" || c === "\u4E0E" || c === "\u548C") t = `${a}${c}${b}`;
      if (rng.chance(0.2)) t = `${a}${b}${rng.pick(["\u5F55", "\u96C6", "\u7EAA", "\u5FD7", "\u5E97", "\u624B\u518C", "\u7535\u53F0", "\u6765\u4FE1", "\u60C5\u6B4C", "\u72C2\u60F3"])}`;
    } else {
      if (rng.chance(0.08)) t = opts.artistName.replace(/^The /, "");
      else t = rng.pick(ALBUM_PATTERNS_EN)(rng);
    }
    if (!opts.used.has(t)) {
      opts.used.add(t);
      return t;
    }
  }
  return `${opts.lang === "zh" ? genChineseTitle(rng) : rng.pick(TITLE_ADJ) + " " + rng.pick(TITLE_NOUN)} Vol. ${opts.used.size % 89}`;
}
function genPersonName(rng, lang, gender = "any") {
  if (lang === "zh") {
    const g2 = gender === "any" ? rng.chance(0.5) ? "m" : "f" : gender;
    const given = rng.pick(ZH_GIVEN);
    return rng.pick(ZH_SURNAMES) + (given.length > 2 ? given : g2 === "m" && rng.chance(0.3) ? given + rng.pick(["\u4E4B", "\u7136", "\u821F", "\u5DDD", "\u91CE"]) : given);
  }
  const g = gender === "any" ? rng.chance(0.5) ? "m" : "f" : gender;
  return `${rng.pick(g === "m" ? MALE : FEMALE)} ${rng.pick(SURNAMES)}`;
}
function genBandName(rng, lang) {
  if (lang === "zh") {
    return `${rng.pick(ZH_BAND_A)}${rng.pick(ZH_BAND_B)}`;
  }
  const patterns = [
    () => `The ${rng.pick(BAND_ADJ)} ${rng.pick(BAND_NOUNS)}`,
    () => `${rng.pick(BAND_ADJ)} ${rng.pick(BAND_NOUNS)}`,
    () => `${rng.pick(BAND_NOUNS)} of ${rng.pick(["Noise", "Mercury", "the Moon", "Tomorrow", "the West", "Dust", "Steel", "Velvet"])}`,
    () => `${rng.pick(["Captain", "Doctor", "Sister", "Mister", "Lady", "King"])} ${rng.pick(BAND_ADJ)}`,
    () => `The ${rng.pick(["Rise", "Fall", "Curse", "Ballad", "Legacy", "Ghost", "Return"])} of ${rng.pick(BAND_ADJ)} ${rng.pick(["Rome", "Spring", "the King", "Love", "the West", "Oz", "Tomorrow"])}`
  ];
  return rng.pick(patterns)();
}
function genArtistName(rng, lang, trackName) {
  if (lang === "zh") {
    const roll = rng.next();
    if (roll < 0.68) return genPersonName(rng, "zh", rng.chance(0.5) ? "m" : "f");
    return `${rng.pick(ZH_BAND_A)}${rng.pick(["\u4E50\u961F", "\u8BA1\u5212", "\u4FF1\u4E50\u90E8", "\u5408\u5531\u56E2", "\u4E50\u56E2", "\u7EC4\u5408"])}`;
  }
  if (rng.chance(0.45)) return genPersonName(rng, "en", rng.chance(0.52) ? "f" : "m");
  return genBandName(rng, "en");
}
function genStaffName(rng) {
  const pool = ["\u9648\u53EF\u6B23", "\u5468\u7ACB\u8861", "\u6797\u601D\u8FDC", "\u8BB8\u5B89\u7136", "\u6C88\u5609\u6811", "\u987E\u6E05\u548C", "\u6C5F\u96E8\u6850", "\u5510\u4E00\u9E23", "\u5B8B\u77E5\u590F", "\u53F6\u660E\u8F69", "\u7A0B\u4E66\u7476", "\u767D\u666F\u884C", "\u590F\u5B50\u887F", "\u6E29\u4EE5\u5B81", "\u79E6\u5317\u8FB0", "\u65B9\u82E5\u6EAA", "\u4E54\u4EA6\u8FB0", "\u6D1B\u4E91\u8212", "\u9ECE\u65F6\u96E8", "\u7EAA\u5357\u4E54", "\u76DB\u6E05\u6B22", "\u95FB\u671D\u66AE", "\u88F4\u661F\u91CE", "\u6881\u5B50\u58A8", "\u949F\u610F", "\u4F55\u9047", "\u4F59\u6E29", "\u5085\u77E5\u9047", "\u82CF\u6728", "\u6797\u6DF1"];
  return rng.pick(pool);
}
function genCreatorName(rng) {
  return rng.pick(CREATOR_NAMES);
}
function genRadioStation(rng, year) {
  const call = `${rng.pick(["K", "W", "Z"])}${rng.int(2, 9)}${rng.pick(["Q", "X", "R", "M", "Z", "F", "L", "P"])}${rng.pick(["", "FM"])}`;
  const pool = year != null ? availableRadioProfiles(year).map((p) => p.name) : RADIO_FORMATS;
  return `${call} ${rng.pick(pool.length ? pool : RADIO_FORMATS)}`;
}
var MALE, FEMALE, SURNAMES, ZH_SURNAMES, ZH_GIVEN, BAND_ADJ, BAND_NOUNS, ZH_BAND_A, ZH_BAND_B, ZH_WORDS_A, ZH_WORDS_B, TITLE_ADJ, TITLE_NOUN, TITLE_VERB, PLURAL, GENRE_TITLE_WORDS, ALBUM_PATTERNS_EN, CREATOR_NAMES;
var init_names = __esm({
  "src/game/names.ts"() {
    "use strict";
    init_radioformats();
    MALE = [
      "Avery",
      "Caleb",
      "Damon",
      "Elias",
      "Felix",
      "Gideon",
      "Harlan",
      "Isaac",
      "Jonah",
      "Lucas",
      "Miles",
      "Nathan",
      "Owen",
      "Preston",
      "Quincy",
      "Reid",
      "Silas",
      "Theo",
      "Victor",
      "Wesley",
      "Xavier",
      "Zane",
      "Adrian",
      "Beckett",
      "Curtis",
      "Desmond",
      "Elliot",
      "Franklin",
      "Graham",
      "Hugo",
      "Ivan",
      "Jasper",
      "Kenneth",
      "Leon",
      "Marcus",
      "Neil",
      "Oscar",
      "Percy",
      "Raymond",
      "Samuel",
      "Tobias",
      "Vincent",
      "Warren",
      "Amos",
      "Bennett",
      "Cliff",
      "Dean",
      "Eddie",
      "Floyd",
      "Gene",
      "Howard",
      "Jack",
      "Keith",
      "Larry",
      "Marty",
      "Nolan",
      "Randy",
      "Scott",
      "Terry",
      "Walter",
      "Abel",
      "Rory"
    ];
    FEMALE = [
      "Adeline",
      "Ava",
      "Beatrice",
      "Camille",
      "Clara",
      "Dahlia",
      "Diana",
      "Eliza",
      "Evelyn",
      "Faye",
      "Georgia",
      "Gloria",
      "Hazel",
      "Iris",
      "Josephine",
      "June",
      "Lila",
      "Loretta",
      "Lucille",
      "Mabel",
      "Marjorie",
      "Mia",
      "Nadia",
      "Naomi",
      "Nina",
      "Odette",
      "Olive",
      "Priscilla",
      "Ramona",
      "Rosalie",
      "Ruby",
      "Sabrina",
      "Simone",
      "Stella",
      "Sylvia",
      "Tessa",
      "Vera",
      "Vivian",
      "Wanda",
      "Zoe",
      "Bonnie",
      "Carla",
      "Della",
      "Estelle",
      "Gwen",
      "Hattie",
      "Ivy",
      "Jolene",
      "Kendra",
      "Leona",
      "Mona",
      "Peggy",
      "Rita",
      "Sadie",
      "Tina",
      "Valerie",
      "Willa",
      "Anita",
      "Beverly",
      "Claudia",
      "Denise",
      "Erica",
      "Farrah",
      "Gina",
      "Heather",
      "Jackie",
      "Kim",
      "Lisa",
      "Mandy",
      "Nicole",
      "Pam",
      "Renee",
      "Sonia",
      "Tanya",
      "Vanessa"
    ];
    SURNAMES = [
      "Abbott",
      "Barlow",
      "Calloway",
      "Dalton",
      "Everett",
      "Fairchild",
      "Galloway",
      "Harlow",
      "Ingram",
      "Jamison",
      "Keller",
      "Langley",
      "Mercer",
      "Nash",
      "Oakley",
      "Prescott",
      "Quinn",
      "Radcliffe",
      "Sinclair",
      "Thorne",
      "Underwood",
      "Vance",
      "Whitaker",
      "Yates",
      "Ashford",
      "Boone",
      "Chambers",
      "Dawson",
      "Ellery",
      "Fletcher",
      "Granger",
      "Holloway",
      "Kendrick",
      "Lockwood",
      "Monroe",
      "North",
      "Pritchard",
      "Ryder",
      "Sutton",
      "Trent",
      "Vickers",
      "Winslow",
      "York",
      "Bentley",
      "Chase",
      "Duvall",
      "Emerson",
      "Fontaine",
      "Gibson",
      "Harmon",
      "Iverson",
      "Keaton",
      "Lennox",
      "Marlowe",
      "Paxton",
      "Quaid",
      "Ripley",
      "Sterling",
      "Tate",
      "Vaughn",
      "Ward",
      "Wilder",
      "Hollis",
      "Merritt",
      "Sorrell",
      "Beaumont"
    ];
    ZH_SURNAMES = ["\u6797", "\u82CF", "\u9648", "\u5468", "\u8BB8", "\u6C88", "\u987E", "\u6C5F", "\u9646", "\u5510", "\u5B8B", "\u53F6", "\u7A0B", "\u767D", "\u590F", "\u6E29", "\u79E6", "\u65B9", "\u4E54", "\u6D1B", "\u9ECE", "\u7EAA", "\u76DB", "\u95FB", "\u88F4", "\u6881", "\u949F", "\u4F55", "\u4F59", "\u5085"];
    ZH_GIVEN = ["\u665A\u661F", "\u5FF5", "\u5C7F", "\u91CE", "\u77E5\u590F", "\u4E88\u5B89", "\u6E05\u548C", "\u661F\u91CE", "\u542C\u6F9C", "\u6620\u96EA", "\u5357\u4E54", "\u4E00\u8BFA", "\u5B50\u887F", "\u4E91\u8212", "\u65F6\u96E8", "\u4E66\u7476", "\u660E\u8F69", "\u5609\u6811", "\u666F\u884C", "\u601D\u9F50", "\u4EA6\u8FB0", "\u82E5\u6EAA", "\u5317\u8FB0", "\u53EF\u6B23", "\u5B89\u7136", "\u5BFB", "\u6F9C", "\u8309", "\u6674\u6717", "\u671D\u671D", "\u66AE\u66AE", "\u9752\u67E0", "\u821F", "\u58F0", "\u6B4C", "\u9065", "\u8086", "\u71C3", "\u6F88", "\u672A\u7720"];
    BAND_ADJ = ["Velvet", "Neon", "Paper", "Midnight", "Electric", "Crimson", "Silver", "Lunar", "Copper", "Static", "Golden", "Rebel", "Cosmic", "Bitter", "Hollow", "Wild", "Painted", "Radio", "Tangerine", "Satin", "Marble", "Feral", "Lucid", "Poisoned", "Glittering", "Wicked", "Amber", "Obsidian", "Chrome", "Velour", "Lucky", "Distant", "Sapphire", "Fever", "Modern", "Pale", "Restless", "Rusty", "Savage", "Tender"];
    BAND_NOUNS = ["Hours", "Saints", "Wolves", "Runners", "Owls", "Tides", "Kites", "Kids", "Hearts", "Bloom", "Cinema", "Youth", "Avenue", "Motel", "Poets", "Rodeo", "Sweets", "Crown", "Meridian", "Pines", "Ghosts", "Signals", "Lanterns", "Tigers", "Angels", "Mirage", "Parade", "Hotel", "Orchestra", "Choir", "Cassette", "Revolver", "Holiday", "Dreamers", "Runaways", "Lovers", "Tragedies", "Pilots", "Divers", "Machines", "Limousines", "Bastards", "Valentines", "Thieves", "Prophets", "Bicycles", "Explorers"];
    ZH_BAND_A = ["\u591C\u822A", "\u9713\u8679", "\u5357\u98CE", "\u91CE\u706B", "\u767D\u663C", "\u5348\u591C", "\u6A58\u5B50", "\u592A\u7A7A", "\u94F6\u6CB3", "\u5931\u91CD", "\u6D77\u5CB8\u7EBF", "\u4ED9\u4EBA\u638C", "\u7425\u73C0", "\u7EB8\u98DE\u673A", "\u65E0\u7EBF\u7535", "\u70ED\u5E26", "\u8352\u539F", "\u73BB\u7483", "\u843D\u65E5", "\u5B64\u5C9B", "\u7EA2\u8272", "\u84DD\u8272", "\u91D1\u8272", "\u6F6E\u6E7F", "\u6D6A\u6F2B", "\u70ED\u6D6A", "\u6625\u6F6E", "\u5317\u7EAC", "\u4E1C\u7ECF", "\u96F6\u70B9"];
    ZH_BAND_B = ["\u4E50\u961F", "\u8BA1\u5212", "\u98DE\u8239", "\u4FF1\u4E50\u90E8", "\u7535\u53F0", "\u65C5\u9986", "\u5546\u5E97", "\u5408\u5531\u56E2", "\u65C5\u884C\u793E", "\u89C2\u5BDF\u7AD9", "\u653E\u6620\u5385", "\u4FF1\u4E50\u90E8", "\u4FE1\u53F7", "\u82B1\u56ED", "\u52A8\u7269\u56ED", "\u51B2\u6D6A\u677F", "\u7535\u5F71\u9662", "\u5531\u7247\u884C", "\u5927\u996D\u5E97", "\u6C14\u8C61\u7AD9", "\u6E38\u51FB\u961F", "\u8BD7\u793E", "\u6E38\u4E50\u573A", "\u4FBF\u5229\u5E97"];
    ZH_WORDS_A = ["\u591C", "\u665A", "\u5FC3", "\u661F", "\u9057", "\u7AE5", "\u94F6", "\u5931", "\u6E29", "\u8352", "\u5B63", "\u65C5", "\u9713", "\u6D77", "\u65F6", "\u6E05", "\u68A6", "\u5357", "\u5317", "\u5C11", "\u590F", "\u79CB", "\u51AC", "\u6625", "\u5FAE", "\u4F59", "\u56DE", "\u6C99", "\u7EFF", "\u6D6A", "\u79D8", "\u5FC3", "\u4F60", "\u518D", "\u81EA", "\u6D6A", "\u5B64", "\u70ED", "\u521D", "\u540E", "\u6674", "\u96E8", "\u6C38", "\u77AC", "\u70DF", "\u6708", "\u9ECE", "\u9EC4", "\u82B1", "\u98CE", "\u5C71", "\u96FE", "\u767D", "\u7EA2", "\u84DD", "\u73BB", "\u6D77", "\u6674", "\u7A7A", "\u98DE", "\u884C", "\u8FF7", "\u5E7B", "\u65E0", "\u6709", "\u5982", "\u82E5", "\u4E0D", "\u672A", "\u5C0F", "\u5927", "\u597D", "\u6700", "\u5F88", "\u592A", "\u5047", "\u771F", "\u751C", "\u82E6", "\u75AF", "\u91CE", "\u5149", "\u58F0", "\u8272", "\u5473", "\u611F", "\u89C9", "\u7EBF", "\u9762", "\u70B9", "\u5708", "\u5C9B", "\u6CB3", "\u6E56", "\u6E2F", "\u8857", "\u8DEF", "\u6865", "\u7AD9", "\u57CE", "\u9547", "\u6751", "\u5BB6", "\u623F", "\u5E97", "\u9986", "\u5385", "\u9662", "\u56ED", "\u573A", "\u6240", "\u754C", "\u8FB9", "\u89D2", "\u7AEF", "\u5934", "\u5C3E", "\u524D", "\u540E", "\u91CC", "\u5916", "\u4E0A", "\u4E0B", "\u4E2D", "\u95F4"];
    ZH_WORDS_B = ["\u8272", "\u98CE", "\u52A8", "\u6CB3", "\u61BE", "\u8BDD", "\u6CB3", "\u91CD", "\u67D4", "\u91CE", "\u8282", "\u9014", "\u8679", "\u5CB8", "\u5DEE", "\u9192", "\u4E2D", "\u65B9", "\u7075", "\u5E74", "\u65E5", "\u604B", "\u7720", "\u6F6E", "\u5149", "\u6E29", "\u54CD", "\u6F20", "\u6D32", "\u6F2B", "\u5BC6", "\u4E8B", "\u597D", "\u89C1", "\u7531", "\u6F2B", "\u72EC", "\u70C8", "\u604B", "\u6765", "\u5929", "\u5929", "\u8FDC", "\u95F4", "\u706B", "\u5149", "\u660E", "\u660F", "\u5F00", "\u5439", "\u8C37", "\u972D", "\u663C", "\u591C", "\u8272", "\u7483", "\u6D6A", "\u591C", "\u7A7A", "\u7FD4", "\u661F", "\u8DEF", "\u60F3", "\u9650", "\u540D", "\u7EA6", "\u77E5", "\u6765", "\u7720", "\u68A6", "\u57CE", "\u5531", "\u7231", "\u8FDC", "\u9177", "\u5B9E", "\u871C", "\u5496\u5561", "\u72C2", "\u517D", "\u4EAE", "\u97F3", "\u5F69", "\u9053", "\u60C5", "\u5F15", "\u9694", "\u79BB", "\u805A", "\u4F1A", "\u5708", "\u5C7F", "\u6E7E", "\u7554", "\u6E2F", "\u9053", "\u53E3", "\u5934", "\u53F0", "\u697C", "\u7A97", "\u95E8", "\u706F", "\u9152", "\u8336", "\u7CD6", "\u76D0", "\u96E8", "\u96EA", "\u4E91", "\u96FE", "\u661F", "\u6708", "\u9633", "\u6668", "\u5915", "\u591C"];
    TITLE_ADJ = ["Midnight", "Golden", "Electric", "Broken", "Sweet", "Lonely", "Burning", "Silent", "Velvet", "Neon", "Wild", "Endless", "Fading", "Crystalline", "Bittersweet", "Restless", "Paper", "Silver", "Hollow", "Bleeding", "Dancing", "Pretty", "Lazy", "Heavy", "Tender", "Reckless", "Blue", "Scarlet", "Pale", "Fever", "Liquid", "Satin", "Cosmic", "Slow", "Modern", "Radio", "Summer", "Winter", "Last", "First", "Little", "Big", "Strange", "Perfect", "Dangerous", "Beautiful", "Cheap", "Holy", "Guilty", "Naked", "Parallel", "Magnetic", "Chemical", "Digital", "Plastic", "Bourbon", "Cherry", "Savage", "Tiny", "Distant", "Foolish", "Lucky", "Heavenly", "Crimson", "Hazy", "Smooth", "Shiny", "Dirty", "Pretty", "Uptown", "Downtown", "Late Night", "Slow Motion", "Technicolor", "Supernatural", "Disco", "Electric", "Turbo", "Cosmic", "Funky", "Velvet", "Lonely", "Summer", "Winter", "Paper", "Gilded", "Feral", "Gentle", "Psycho", "Sugar", "Sweet", "Bitter"];
    TITLE_NOUN = ["Heart", "Nights", "Fire", "Rain", "Avenue", "Telephone", "Lover", "Stranger", "Highway", "City", "Dream", "Ghost", "Summer", "Winter", "Ocean", "Skyline", "Crown", "Fever", "Rhythm", "Heartbeat", "Kiss", "Goodbye", "Morning", "Sunrise", "Shadows", "Rope", "Youth", "Paradise", "Motel", "Radio", "Record", "Cassette", "Neon", "Tides", "Embers", "Halo", "Echo", "Riot", "Parade", "Holiday", "Miracle", "Religion", "Remedy", "Poison", "Sugar", "Honey", "Dynamite", "Cigarette", "Lipstick", "Leather", "Denim", "Motorbike", "Satellite", "Symphony", "Melody", "Anthem", "Lullaby", "Serenade", "Medicine", "Memory", "Photograph", "Polaroid", "Postcard", "Boulevard", "Diner", "Payphone", "Rooftop", "Basement", "Rollercoaster", "Vinyl", "Heartbreak", "Heartache", "Revenge", "Karma", "Whiplash", "Heartthrob", "Showstopper", "Daydream", "Moonlight", "Starlight", "Spotlight", "Nightlife", "Afterparty", "Confetti", "Champagne", "Cinnamon", "Strawberry", "Peach", "Disco", "Boogie", "Hustle", "Groove", "Shakedown", "Body", "Baby", "Darling", "Honeybee", "Butterfly", "Hurricane", "Wildfire", "Landslide", "Earthquake", "Supernova", "Gravity", "Chemistry", "Telepathy", "Ecstasy", "Euphoria", "Insomnia", "Nostalgia", "Vertigo", "Limousine", "Jetlag", "Vacation", "Honeymoon", "Getaway", "Runaway", "Hideaway", "Rendezvous", "Waterfall", "Horizon", "Garden", "Kingdom", "Sanctuary", "Playground", "Wardrobe", "Mirror", "Silhouette", "Suitcase", "Airplane", "Train", "Freeway", "Boardwalk", "Pavement", "Stardust", "Moonshine", "Daylight", "Sunburn", "Tattoo", "Perfume", "Magazine", "Movies", "Curtain", "Theater", "Opera", "Rhapsody", "Ballad", "Lullaby", "Firework", "Firefly", "Sundress", "Blue Jeans", "Cowboy", "Angel", "Devil", "Sinner", "Saint", "Outlaw", "Renegade", "Runaway"];
    TITLE_VERB = ["Dance", "Run", "Drive", "Kiss", "Hold", "Love", "Lose", "Fight", "Shout", "Cry", "Fly", "Fall", "Burn", "Shine", "Break", "Chase", "Call", "Wait", "Stay", "Go", "Take", "Give", "Want", "Need", "Feel", "Touch", "Dream", "Sing", "Play", "Ride", "Walk", "Talk", "Taste", "Spin", "Shake", "Move", "Groove", "Roll", "Bounce", "Sway", "Fade", "Escape", "Survive", "Remember", "Forget", "Forgive", "Believe", "Pretend", "Wonder", "Wander", "Whisper", "Scream", "Spark", "Crash", "Crawl", "Climb", "Sink", "Swim", "Shine", "Glow", "Melt", "Float", "Drift", "Swing", "Slide", "Jump", "Breathe", "Smile", "Tease", "Promise", "Follow", "Leave", "Return", "Haunt", "Heal", "Steal"];
    PLURAL = {
      Heart: "Hearts",
      Nights: "Nights",
      Dream: "Dreams",
      Ghost: "Ghosts",
      Kiss: "Kisses",
      Stranger: "Strangers",
      Lover: "Lovers",
      Memory: "Memories",
      Melody: "Melodies",
      City: "Cities",
      Fire: "Fires",
      Flame: "Flames",
      Song: "Songs",
      Star: "Stars",
      Eyes: "Eyes",
      Angel: "Angels",
      Devil: "Devils",
      Sinner: "Sinners",
      Saint: "Saints",
      Outlaw: "Outlaws",
      Cowboy: "Cowboys",
      Boy: "Boys",
      Girl: "Girls",
      Child: "Children",
      Woman: "Women",
      Man: "Men",
      Fool: "Fools",
      Hero: "Heroes",
      Villain: "Villains",
      Rumor: "Rumors",
      Secret: "Secrets",
      Letter: "Letters",
      Word: "Words",
      Promise: "Promises",
      Lie: "Lies",
      Kisses: "Kisses"
    };
    GENRE_TITLE_WORDS = {
      country: { adj: ["Dusty", "Backroad", "Whiskey", "Lonestar", "Bootleg", "Porchlight", "Truckbed", "Muddy", "Small Town", "Rodeo"], noun: ["Truck", "Whiskey", "Dirt Road", "Boots", "Porch", "River", "Tailgate", "Rodeo", "Front Porch", "Pickup", "Bonfire", "Tractor", "Moonshine", "Church Pew"] },
      hiphop: { adj: ["Big", "Rich", "Ghetto", "Golden", "Late Night", "Uptown", "No Cap", "Hot", "Savage", "Flex"], noun: ["Energy", "Hustle", "Flex", "Chain", "Benz", "Crib", "Block", "Crew", "Flow", "Bandz", "Drip", "Hustle", "Money", "Mode", "Squad", "Bounce", "Grind", "Cypher", "Bars"] },
      metal: { adj: ["Eternal", "Blackened", "Frozen", "Infernal", "Shattered", "Forgotten", "Bloodstained", "Obsidian", "Serrated", "Thundering"], noun: ["Abyss", "Throne", "Requiem", "Armageddon", "Necropolis", "Titan", "Wrath", "Obelisk", "Cathedral", "Legion", "Storm", "Crown", "Hellfire", "Valkyrie", "Dominion"] },
      punk: { adj: ["Suburban", "Broke", "Riot", "Snotty", "Bored", "Fast", "Dead End", "No Future", "Static", "Cheap"], noun: ["Riot", "Kids", "Anthem", "Youth", "Chaos", "Rebel", "Noise", "Punk", "Racket", "Uprising", "Clash"] },
      edm: { adj: ["Neon", "Midnight", "Infinite", "Electric", "Laser", "Hyper", "Afterhours", "Cosmic", "Turbo", "Starlit"], noun: ["Rave", "Pulse", "Drop", "Rush", "Horizon", "Waves", "Circuit", "Bloom", "Skyline", "Firefly", "Festival", "Vibrations", "Illusion", "Frequency"] },
      jazz: { adj: ["Blue", "Smoky", "Velvet", "Late", "Mellow", "After Hours", "Moonlit", "Sweet", "Cool", "Drifting"], noun: ["Blue", "Moon", "Avenue", "Nocturne", "Cocktail", "Bebop", "Swing", "Ballad", "Lounge", "Serenade", "Whispers", "Rendezvous", "Rhapsody"] },
      soul: { adj: ["Sweet", "Soulful", "Velvet", "Warm", "Golden", "Tender", "Lovin'", "Funky", "Honey", "Southern"], noun: ["Soul", "Feeling", "Groove", "Love", "Heart", "Good Thing", "Good Lovin'", "Gospel", "Sunday", "Embrace", "Kiss", "Ride"] },
      disco: { adj: ["Boogie", "Night Fever", "Funky", "Shiny", "Mirrorball", "Dancing", "Disco", "Satin", "Glitter", "Hot"], noun: ["Boogie", "Fever", "Night", "Groove", "Floor", "Queen", "Hustle", "Funk", "Paradise", "Lights", "Mirage", "Lady"] },
      rnb: { adj: ["Smooth", "Silky", "Slow", "Velvet", "Nasty", "Sweet", "Midnight", "Sensual", "Pretty", "Late Night"], noun: ["Whisper", "Touch", "Body", "Love", "Kiss", "Vibe", "Pillowtalk", "Motion", "Sugar", "Cravings", "Fantasy", "Silhouette", "Temptation"] }
    };
    ALBUM_PATTERNS_EN = [
      (r) => `${r.pick(TITLE_ADJ)} ${r.pick(["Hearts", "Nights", "Days", "Dreams", "Streets", "Lights", "Songs", "Stories", "Letters", "Portraits"])}`,
      (r) => `The ${r.pick(TITLE_NOUN)} ${r.pick(["Tapes", "Sessions", "Files", "Chronicles", "Papers", "Recordings", "Diaries"])}`,
      (r) => `${r.pick(TITLE_NOUN)} & ${r.pick(TITLE_NOUN)}`,
      (r) => `Songs for ${r.pick(["Dreamers", "Lovers", "Runaways", "Losers", "Believers", "Strangers", "the Lonely", "the Restless"])}`,
      (r) => `A ${r.pick(TITLE_ADJ)} ${r.pick(["Kind of Love", "New Day", "Night to Remember", "Place in Time", "Way Home", "Season"])}`,
      (r) => `${r.pick(TITLE_NOUN)} in ${r.pick(["Color", "Motion", "Bloom", "Ruins", "Reverse", "Velvet", "Echoes", "Static"])}`,
      (r) => `${r.pick(TITLE_ADJ)} ${r.pick(["Mind", "Machine", "Soul", "Generation", "Heart", "Revolution", "Odyssey", "Horizon", "Motel", "Paradise"])}`,
      (r) => `The ${r.pick(["Rise and Fall", "Art of", "Sound of", "Book of", "Ballad of", "Edge of", "Weight of", "Color of"])} ${r.pick(["Falling", "Fame", "Letting Go", "Neon", "Us", "Gravity", "Silence", "Tomorrow", "Desire"])}`,
      (r) => `Portrait of a ${r.pick(["Lady", "Lover", "Dreamer", "Heartbreaker", "Runaway", "Believer", "Stranger", "Giant"])}`,
      (r) => `${r.pick(TITLE_ADJ)} ${r.pick(["Ones", "Fools", "Dreamers", "Hearts", "Lovers", "Saints", "Rebels", "Hours"])}`,
      (r) => `Meet the ${r.pick(["Natives", "Dreamers", "Machine", "Family", "Runaways", "Originals", "New Romantics"])}`,
      (r) => `No ${r.pick(["Regrets", "Promises", "Apologies", "Limits", "Filter", "Looking Back", "Tomorrow"])}`,
      (r) => `${r.pick(["Super", "Silver", "Retro", "Future", "Modern", "Techno", "Cosmic", "Disco", "Hyper", "Mega"])} ${r.pick(["Nova", "Lover", "Dream", "Sound", "Youth", "Nights", "Sunrise", "Motion", "Paradise", "Machine"])}`
    ];
    CREATOR_NAMES = ["Prankster Pete", "Meme Queen Mia", "The Reaction Bros", "DJ Snacksize", "Silly Sally", "Captain Chaos", "Uncle Spoof", "Kiki Karaoke", "The Copycat Twins", "DJ Memelord", "Laughing Lily", "Sir Spoofalot", "Dance Diva Dana", "MC Mishap", "The Parody Prince", "Wacky Wendy"];
  }
});

// src/game/regionspalate.ts
function cycleFactor(regionIdx, genreIdx, year) {
  const t = year - 1950;
  const p = regionIdx * 1.71 + genreIdx * 2.13;
  const period1 = 17 + genreIdx % 5 * 4;
  const period2 = 8 + genreIdx % 4 * 3;
  return 1 + 0.085 * Math.sin(2 * Math.PI * t / period1 + p) + 0.045 * Math.sin(2 * Math.PI * t / period2 + p * 1.9);
}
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
var PALATE_MARKET_IDS, ALL_GENRE_IDS, DEFAULT_BASE, DEFS, TASTE_CACHE, RANKING_CACHE;
var init_regionspalate = __esm({
  "src/game/regionspalate.ts"() {
    "use strict";
    init_genres();
    init_rng();
    PALATE_MARKET_IDS = ["us", "uk", "europe", "japan", "korea", "latam", "anz"];
    ALL_GENRE_IDS = GENRES.map((g) => g.id);
    DEFAULT_BASE = 0.62;
    DEFS = {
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
    TASTE_CACHE = /* @__PURE__ */ new Map();
    RANKING_CACHE = /* @__PURE__ */ new Map();
  }
});

// src/game/marketwind.ts
function marketWindScore(market, genre, year) {
  const key = `${market}:${genre}:${year}`;
  const hit = WIND_SCORE_CACHE.get(key);
  if (hit !== void 0) return hit;
  const v = palateScore(market, genre, year);
  if (WIND_SCORE_CACHE.size > 3e4) WIND_SCORE_CACHE.clear();
  WIND_SCORE_CACHE.set(key, v);
  return v;
}
var WIND_SCORE_CACHE;
var init_marketwind = __esm({
  "src/game/marketwind.ts"() {
    "use strict";
    init_genres();
    init_regionspalate();
    WIND_SCORE_CACHE = /* @__PURE__ */ new Map();
  }
});

// src/game/trackmeta.ts
function trackGenreOf(project, track, fallback) {
  return track?.genre ?? project?.genre ?? fallback ?? (track ? "pop" : fallback ?? "pop");
}
function projectGenres(project, fallback) {
  if (!project) return fallback ? [fallback] : [];
  const set = /* @__PURE__ */ new Set();
  for (const t of project.tracks) set.add(t.genre ?? project.genre);
  if (set.size === 0) set.add(project.genre);
  return [...set];
}
function releaseTrackGenres(s, rel) {
  const project = s.projects.find((p) => p.id === rel.projectId);
  if (rel.kind === "single") {
    const tr = project?.tracks.find((t) => t.id === rel.trackIds[0]);
    return [tr?.genre ?? rel.genre];
  }
  if (project && project.tracks.length > 0) {
    const set = /* @__PURE__ */ new Set();
    for (const t of project.tracks) {
      if (rel.trackIds.length === 0 || rel.trackIds.includes(t.id)) set.add(t.genre ?? project.genre);
    }
    if (set.size > 0) return [...set];
  }
  return [rel.genre];
}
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
function releaseGenreForMarket(s, rel, market, year) {
  const gs = releaseTrackGenres(s, rel);
  return pickGenreForMarket(gs, rel.genre, market, year);
}
function projectGenreForMarket(project, market, year, fallback) {
  const gs = projectGenres(project, fallback);
  return pickGenreForMarket(gs, project?.genre ?? fallback ?? "pop", market, year);
}
var init_trackmeta = __esm({
  "src/game/trackmeta.ts"() {
    "use strict";
    init_marketwind();
    init_regionspalate();
  }
});

// src/game/global.ts
var global_exports = {};
__export(global_exports, {
  BASE_TASTE: () => BASE_TASTE,
  BRANCH_DEF: () => BRANCH_DEF,
  PARTNER_DEF: () => PARTNER_DEF,
  REGIONS: () => REGIONS,
  REGION_MARKETING_LEVELS: () => REGION_MARKETING_LEVELS,
  US_FAN_POOL: () => US_FAN_POOL,
  US_MARKET_SCALE: () => US_MARKET_SCALE,
  bumpRegionPop: () => bumpRegionPop,
  computeOverseas: () => computeOverseas,
  growRegionPopFromSales: () => growRegionPopFromSales,
  initRegionPop: () => initRegionPop,
  isReleasedOverseas: () => isReleasedOverseas,
  overseasRegionsOf: () => overseasRegionsOf,
  regionBranchCost: () => regionBranchCost,
  regionBranchWeeklyCost: () => regionBranchWeeklyCost,
  regionCollabCost: () => regionCollabCost,
  regionDef: () => regionDef,
  regionExpandCost: () => regionExpandCost,
  regionFanPool: () => regionFanPool,
  regionFansOf: () => regionFansOf,
  regionFormatPref: () => regionFormatPref,
  regionMarketSummary: () => regionMarketSummary,
  regionMarketingCost: () => regionMarketingCost,
  regionName: () => regionName,
  regionPartnerCost: () => regionPartnerCost,
  regionPopOf: () => regionPopOf,
  regionScale: () => regionScale,
  regionTaste: () => regionTaste,
  regionTrendScore: () => regionTrendScore,
  scandalHitRegions: () => scandalHitRegions,
  suggestOverseasRegions: () => suggestOverseasRegions,
  topTastes: () => topTastes
});
function regionDef(id) {
  return REGIONS.find((r) => r.id === id);
}
function regionName(id) {
  return regionDef(id)?.name ?? id;
}
function regionScale(id, year) {
  if (id === "us") return 1;
  const r = regionDef(id);
  return r ? evalCurve(r.scale, year) : 0;
}
function regionFanPool(id, year) {
  if (id === "us") return evalCurve(US_FAN_POOL, year);
  const r = regionDef(id);
  return r ? evalCurve(r.fanPool, year) : 0;
}
function regionMarketSummary(year) {
  const all = [
    { id: "us", name: "\u7F8E\u56FD", flag: "\u{1F1FA}\u{1F1F8}" },
    ...REGIONS.map((r) => ({ id: r.id, name: r.name, flag: r.flag }))
  ];
  return all.map((x) => ({ ...x, scale: regionScale(x.id, year), fanPoolM: regionFanPool(x.id, year) }));
}
function initRegionPop(rng, fame, genre) {
  const out = {};
  for (const r of REGIONS) {
    const taste = genre ? r.tastes[genre] ?? BASE_TASTE : 1;
    out[r.id] = Math.round(clamp(4 + fame * 0.38 + (taste - 1) * 10 + rng.range(-5, 6), 2, 60));
  }
  return out;
}
function regionPopOf(artist, regionId) {
  const v = artist.regionPop?.[regionId];
  if (typeof v === "number") return clamp(v, 0, 100);
  return clamp(5 + artist.fame * 0.3, 2, 50);
}
function bumpRegionPop(artist, regionId, delta) {
  if (!artist.regionPop) artist.regionPop = initRegionPop({ next: () => 0.5, int: () => 5, range: (a, b) => (a + b) / 2, chance: () => false, pick: (arr) => arr[0], shuffle: (arr) => arr.slice(), weighted: (it) => it[0].value, gauss: () => 0 }, artist.fame, artist.genre);
  artist.regionPop[regionId] = clamp(regionPopOf(artist, regionId) + delta, 0, 100);
}
function scandalHitRegions(artist, severity) {
  for (const r of REGIONS) {
    const cur = regionPopOf(artist, r.id);
    bumpRegionPop(artist, r.id, -Math.max(1.2, cur * 0.045 * severity));
  }
}
function regionMarketingCost(level, year) {
  const def = REGION_MARKETING_LEVELS[clamp(level, 1, 3) - 1];
  return Math.round(def.costBase * dollarScale(year) / 100) * 100;
}
function regionPartnerCost(year) {
  return Math.round(PARTNER_DEF.costBase * dollarScale(year) / 100) * 100;
}
function regionBranchCost(year) {
  return Math.round(BRANCH_DEF.costBase * dollarScale(year) / 1e3) * 1e3;
}
function regionBranchWeeklyCost(year) {
  return Math.round(BRANCH_DEF.weeklyCostBase * dollarScale(year) / 50) * 50;
}
function regionChartLift(release, regionId) {
  const cp = release.regionChartPos?.[`${regionId}:single`] ?? release.regionChartPos?.[`${regionId}:album`];
  if (!cp) return 1;
  return cp === 1 ? 1.28 : cp <= 3 ? 1.18 : cp <= 10 ? 1.1 : cp <= 20 ? 1.04 : 1;
}
function overseasRegionsOf(rel) {
  const all = REGIONS.map((r) => r.id);
  if (!rel.overseasRegions) return all;
  return all.filter((id) => rel.overseasRegions.includes(id));
}
function isReleasedOverseas(rel, regionId) {
  return !rel.overseasRegions || rel.overseasRegions.includes(regionId);
}
function suggestOverseasRegions(s, _artist, genres, year) {
  const out = [];
  if (genres.length === 0) return out;
  for (const r of REGIONS) {
    const op = s.regionOps?.[r.id];
    if (op?.mode === "branch" || op?.mode === "partner") {
      out.push(r.id);
      continue;
    }
    const taste = Math.max(...genres.map((g) => regionTaste(r.id, g, year)));
    if (taste >= 0.98) out.push(r.id);
  }
  return out;
}
function regionExpandCost(s, regionId, year) {
  const op = s.regionOps?.[regionId];
  const disc = op?.mode === "branch" ? BRANCH_DEF.marketingDiscount : op?.mode === "partner" ? PARTNER_DEF.marketingDiscount : 0;
  return Math.round(1800 * dollarScale(year) * (1 - disc) / 100) * 100;
}
function singleRegionPromoLift(s, album, regionId, year) {
  const absWeek = s.date.absWeek;
  const scores = [];
  for (const r of s.releases) {
    if (r.kind !== "single" || !r.launched || r.projectId !== album.projectId) continue;
    if (album.editionType && r.releaseAbsWeek > album.releaseAbsWeek) continue;
    if (!isReleasedOverseas(r, regionId)) continue;
    const age = absWeek - r.releaseAbsWeek;
    if (age < 0 || age > 60) continue;
    const trackGenre = releaseGenreForMarket(s, r, regionId, year);
    const taste = regionTaste(regionId, trackGenre, year);
    const decay = Math.exp(-age / 16);
    const mk2 = (r.regionMarketing?.[regionId]?.weeksLeft ?? 0) > 0 ? 1.25 : 1;
    const heat = clamp(r.heat / 100, 0, 1);
    const score = clamp(heat * decay * (0.55 + 0.45 * clamp(taste / 1.15, 0, 1.3)) * mk2, 0, 1);
    if (score > 0.02) scores.push(score);
  }
  if (scores.length === 0) return 0;
  scores.sort((a, b) => b - a);
  let lift = scores[0] * 0.3;
  for (let i = 1; i < Math.min(3, scores.length); i++) lift += scores[i] * (i === 1 ? 0.12 : 0.06);
  return clamp(lift, 0, 0.42);
}
function computeOverseas(s, artist, release, year, input) {
  const rng = input.rng;
  const hasPhysical = release.formats.some((f) => f === "vinylLP" || f === "cassetteAlbum" || f === "cdAlbum" || f === "cdvd" || f === "vinyl45" || f === "rpm78" || f === "cassingle" || f === "cdsingle" || f === "vinylSingle");
  const avgUnitRev = input.usUnits > 0 ? input.usSalesRevenue / input.usUnits * (hasPhysical ? 1.05 : 1) : 0;
  const repFactor = (0.75 + clamp((artist.publicRep ?? 55) / 100, 0.2, 1) * 0.3) * ((artist.radioBanWeeks ?? 0) > 0 ? 0.72 : 1);
  const OVERSEAS_GENRE_MULT = { hiphop: 0.86, trap: 0.82, country: 0.72, americana: 0.78, bluegrass: 0.72, rockabilly: 0.8, blues: 0.9, smoothjazz: 0.86 };
  const physShare = clamp(input.physicalRevShare ?? 1, 0, 1);
  const baiqi = clamp(artist.japanBaiqi ?? 20, 0, 100);
  const isBestOf = release.compilation?.kind === "greatest";
  const ops = s.regionOps ?? {};
  const regions = [];
  let totalUnits = 0, totalUnitRev = 0, totalStreamRev = 0;
  for (const r of REGIONS) {
    if (!isReleasedOverseas(release, r.id)) continue;
    const scale = evalCurve(r.scale, year);
    if (scale <= 1e-3) continue;
    const marketGenre = releaseGenreForMarket(s, release, r.id, year);
    const taste = regionTaste(r.id, marketGenre, year);
    const gf = clamp(0.86 + 0.14 * genreFit(marketGenre, year), 0.86, 1.1);
    const gOverseas = OVERSEAS_GENRE_MULT[marketGenre] ?? 1;
    const age = clamp(s.date.absWeek - (release.regionReleaseAbsWeek?.[r.id] ?? release.releaseAbsWeek ?? s.date.absWeek), 0, 9999);
    const pop = regionPopOf(artist, r.id);
    const popFactor = 0.2 + pop / 100 * 1.05;
    const mk2 = release.regionMarketing?.[r.id];
    const mkBoost = mk2 && mk2.weeksLeft > 0 ? 1 + (REGION_MARKETING_LEVELS[clamp(mk2.level, 1, 3) - 1]?.boost ?? 0.25) : 1;
    const noise = rng.range(0.86, 1.14);
    const physicalBias = r.id === "japan" ? evalCurve([[1970, 1], [1988, 1.35], [1998, 1.4], [2010, 1.1], [2020, 1]], year) : 1;
    const localFans = regionFansOf(artist, r.id, year);
    const fanF = 0.86 + 0.26 * clamp(Math.log10(1 + localFans) / 5.6, 0, 1);
    const op = ops[r.id];
    const opMult = op?.mode === "branch" ? BRANCH_DEF.unitsMult : op?.mode === "partner" ? PARTNER_DEF.unitsMult : 1;
    let units = input.usUnits * 0.62 * scale * taste * popFactor * repFactor * gf * gOverseas * noise * mkBoost * physicalBias * (hasPhysical || release.streaming ? 1 : 0.85) * fanF * opMult;
    if (r.id === "japan" || r.id === "korea") units *= regionChartLift(release, r.id) - 1 > 0 ? Math.max(1, (regionChartLift(release, r.id) - 1) * 0.8 + 1) : 1;
    if (r.id === "japan") {
      if (isBestOf) units *= 1 + baiqi / 100 * 1.35;
      else if (!release.editionType && age <= 1) units *= 1 + baiqi / 100 * 0.55;
    }
    const fmtRevPref = physShare * regionFormatPref(r.id, "physical", year) * (r.id === "japan" && hasPhysical ? 1.12 : 1) + (1 - physShare) * regionFormatPref(r.id, "download", year) * 0.95;
    let unitRev = units * avgUnitRev * r.priceFactor * fmtRevPref;
    let streamRev = input.usStreamRevenue * 0.8 * scale * taste * popFactor * repFactor * gf * gOverseas * noise * r.streamFactor * 1.9 * mkBoost * regionFormatPref(r.id, "stream", year) * fanF;
    if (input.isAlbum) {
      const promoMul = 1 + singleRegionPromoLift(s, release, r.id, year);
      units *= promoMul;
      streamRev *= promoMul;
      unitRev = units * avgUnitRev * r.priceFactor * fmtRevPref;
    }
    if (op?.mode === "partner") {
      unitRev *= PARTNER_DEF.revenueShare;
      streamRev *= PARTNER_DEF.revenueShare;
    }
    const revenue = unitRev + streamRev;
    totalUnits += units;
    totalUnitRev += unitRev;
    totalStreamRev += streamRev;
    regions.push({ id: r.id, name: r.name, flag: r.flag, units, unitRevenue: unitRev, streamRevenue: streamRev, revenue, taste, scale, pop });
  }
  regions.sort((a, b) => b.revenue - a.revenue);
  return { units: totalUnits, revenue: totalUnitRev + totalStreamRev, unitRevenue: totalUnitRev, streamRevenue: totalStreamRev, regions };
}
function growRegionPopFromSales(artist, regions, marketing, s) {
  for (const r of regions) {
    const mk2 = marketing?.[r.id];
    const mkMul = mk2 && mk2.weeksLeft > 0 ? 1.6 : 1;
    const op = s?.regionOps?.[r.id];
    const opMul = op?.mode === "branch" ? BRANCH_DEF.popMul : op?.mode === "partner" ? PARTNER_DEF.popMul : 1;
    const cur = regionPopOf(artist, r.id);
    const gain = clamp(Math.log10(1 + r.units) * 0.35 * r.taste * mkMul * opMul * (1.05 - cur / 110), 0.02, 2.2);
    bumpRegionPop(artist, r.id, gain);
  }
}
function regionFansOf(artist, regionId, year) {
  const rd = regionDef(regionId);
  const total = Math.max(0, artist.fans);
  if (!rd) return regionId === "us" ? total : 0;
  if (regionId === "us") {
    let overseas = 0;
    for (const r of REGIONS) overseas += rawRegionShare(artist, r.id, year);
    return Math.round(total / (1 + overseas));
  }
  let sum2 = 0;
  let mine = 0;
  for (const r of REGIONS) {
    const v = rawRegionShare(artist, r.id, year);
    sum2 += v;
    if (r.id === regionId) mine = v;
  }
  return Math.round(total * mine / (1 + sum2));
}
function rawRegionShare(artist, regionId, year) {
  if (regionId === "us") return 1;
  const r = regionDef(regionId);
  if (!r) return 0;
  const poolRatio = regionFanPool(regionId, year) / Math.max(1, regionFanPool("us", year));
  const taste = regionTaste(regionId, artist.genre, year);
  const pop = regionPopOf(artist, regionId);
  const affinity = regionId === "uk" ? 0.85 : regionId === "anz" ? 0.75 : regionId === "europe" ? 0.62 : regionId === "latam" ? 0.48 : regionId === "japan" ? 0.55 : regionId === "korea" ? 0.42 : 0.55;
  return poolRatio * taste * affinity * (0.25 + 0.9 * pop / 100);
}
function regionTaste(regionId, genre, year) {
  return palateTaste(regionId, genre, year);
}
function regionTrendScore(regionId, genre, year) {
  return palateScore(regionId, genre, year);
}
function regionFormatPref(regionId, kind, year) {
  switch (regionId) {
    case "japan":
      if (kind === "physical") return evalCurve([[1950, 1], [1975, 1.2], [1985, 1.5], [1998, 1.65], [2008, 1.4], [2018, 1.15], [2030, 1.1]], year);
      if (kind === "download") return evalCurve([[2004, 0.7], [2008, 0.9], [2015, 0.8], [2025, 0.7]], year);
      return evalCurve([[2010, 0.6], [2015, 0.85], [2020, 1], [2030, 1]], year);
    case "korea":
      if (kind === "physical") return evalCurve([[1950, 0.8], [1995, 1.15], [2005, 1.3], [2012, 1.25], [2020, 1.15]], year);
      if (kind === "download") return evalCurve([[2002, 0.9], [2008, 0.75], [2014, 0.6]], year);
      return evalCurve([[2010, 0.85], [2015, 1.15], [2020, 1.25]], year);
    case "latam":
      if (kind === "physical") return evalCurve([[1950, 0.9], [1995, 0.85], [2003, 0.65], [2015, 0.7]], year);
      if (kind === "download") return evalCurve([[2004, 0.8], [2010, 0.95], [2016, 0.85]], year);
      return evalCurve([[2012, 0.9], [2016, 1.2], [2020, 1.25]], year);
    case "europe":
      if (kind === "download") return evalCurve([[2004, 1.05], [2010, 1.15], [2014, 1]], year);
      return 1;
    case "uk":
      if (kind === "download") return evalCurve([[2004, 1.05], [2009, 1.1]], year);
      return 1;
    default:
      return 1;
  }
}
function regionCollabCost(year) {
  return Math.round(11e3 * dollarScale(year) / 100) * 100;
}
function topTastes(r, n = 3, year = 2e3) {
  return regionGenreRanking(r.id, year).slice(0, n).map((x) => ({ genre: x.genre, value: x.taste, score: x.score }));
}
var BASE_TASTE, US_MARKET_SCALE, US_FAN_POOL, REGIONS, REGION_MARKETING_LEVELS, PARTNER_DEF, BRANCH_DEF;
var init_global = __esm({
  "src/game/global.ts"() {
    "use strict";
    init_rng();
    init_genres();
    init_eras();
    init_trackmeta();
    init_regionspalate();
    BASE_TASTE = 0.62;
    US_MARKET_SCALE = [[1950, 1], [1975, 1], [2e3, 1], [2025, 1], [2040, 1]];
    US_FAN_POOL = [[1950, 55], [1970, 85], [1990, 115], [2010, 140], [2025, 155], [2040, 160]];
    REGIONS = [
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
    REGION_MARKETING_LEVELS = [
      { level: 1, name: "\u5C0F\u578B\u63A8\u5E7F", costBase: 3200, popGain: 3.5, boost: 0.18, weeks: 4, desc: "\u5531\u7247\u5E97\u6D77\u62A5\u3001\u8857\u5934\u5BA3\u4F20\u4E0E\u51E0\u5BB6\u672C\u5730\u5A92\u4F53\u901A\u7A3F\uFF1A\u82B1\u5C0F\u94B1\u8BD5\u6C34\u3002" },
      { level: 2, name: "\u4E2D\u578B\u63A8\u5E7F", costBase: 8500, popGain: 8, boost: 0.34, weeks: 5, desc: "\u5168\u56FD\u6027\u7535\u89C6\u8282\u76EE\u3001\u793E\u5A92\u6295\u653E\u4E0E\u8FDE\u9501\u95E8\u5E97\u9648\u5217\uFF1A\u7A33\u6B65\u6253\u5F00\u77E5\u540D\u5EA6\u3002" },
      { level: 3, name: "\u5927\u578B\u63A8\u5E7F", costBase: 19e3, popGain: 15, boost: 0.6, weeks: 6, desc: "\u5730\u6807\u5E7F\u544A\u3001\u70ED\u95E8\u7EFC\u827A/\u97F3\u4E50\u8282\u8054\u52A8\u4E0E\u6D41\u5A92\u4F53\u5E73\u53F0\u9996\u9875\u63A8\u8350\uFF1A\u5168\u529B\u8FDB\u519B\u8BE5\u5E02\u573A\u3002" }
    ];
    PARTNER_DEF = {
      name: "\u5F53\u5730\u516C\u53F8\u5408\u4F5C",
      costBase: 9e3,
      unitsMult: 1.4,
      revenueShare: 0.75,
      popMul: 1.3,
      marketingDiscount: 0.2,
      collabDiscount: 0.35,
      collabCooldown: 20,
      tourBonus: 0.18,
      desc: "\u4E0E\u5F53\u5730\u5531\u7247/\u53D1\u884C\u516C\u53F8\u7B7E\u7EA6\u5408\u4F5C\uFF1A\u501F\u7528\u5BF9\u65B9\u7684\u6E20\u9053\u4E0E\u5A92\u4F53\u8D44\u6E90\u6253\u5F00\u5E02\u573A\u3002\u5F53\u5730\u9500\u91CF +40%\uFF0C\u4F46\u5BF9\u65B9\u62BD\u8D70\u5F53\u5730\u6536\u5165\u7684 25%\uFF1B\u8425\u9500\u4E0E\u5F53\u5730\u5408\u4F5C\u8D39\u7528\u66F4\u7701\u3002"
    };
    BRANCH_DEF = {
      name: "\u5F00\u8BBE\u5F53\u5730\u5206\u516C\u53F8",
      costBase: 14e4,
      weeklyCostBase: 2600,
      unitsMult: 1.75,
      revenueShare: 1,
      popMul: 1.6,
      marketingDiscount: 0.35,
      collabDiscount: 0.5,
      collabCooldown: 12,
      tourBonus: 0.32,
      minFame: 12,
      desc: "\u5728\u5F53\u5730\u8BBE\u7ACB\u523B\u6709\u56E2\u961F\u7684\u5206\u516C\u53F8\uFF1A\u5F53\u5730\u9500\u91CF +75%\u3001\u6536\u5165 100% \u5F52\u516C\u53F8\uFF0C\u8425\u9500/\u5408\u4F5C\u6210\u672C\u5927\u51CF\u3001\u5DE1\u6F14\u53F7\u53EC\u66F4\u5F3A\uFF0C\u4F46\u9700\u4E00\u6B21\u6027\u6295\u5165\u4E0E\u6BCF\u5468\u56FA\u5B9A\u5F00\u9500\uFF0C\u5E76\u8981\u6C42\u5382\u724C\u58F0\u671B \u2265 12\u3002"
    };
  }
});

// src/game/artists.ts
function isTeenIdol(a) {
  if (a.kind === "band") return false;
  if (a.age > 25) return false;
  if (!["pop", "kpop", "jpop", "rnb", "citypop", "synthpop", "disco", "reggaeton"].includes(a.genre)) return false;
  const personaIdol = a.persona === "sunny" || a.persona === "clean" || a.persona === "sexy";
  const charmHeavy = a.stats.charm >= 72 && a.stats.writing < 62;
  return personaIdol || charmHeavy;
}
function hasTrait(a, id) {
  return a.traits.includes(id);
}
function tierLabel(tier, year) {
  switch (tier) {
    case "rookie":
      return "\u7D20\u4EBA\u65B0\u4EBA";
    case "rising":
      return "\u6F5C\u529B\u65B0\u661F";
    case "underground":
      return "\u5730\u4E0B\u5B9E\u529B\u6D3E";
    case "veteran":
      return "\u6614\u65E5\u660E\u661F";
    case "tvstar":
      return year >= 2002 ? "\u9009\u79C0\u7EA2\u4EBA" : "\u821E\u53F0\u7EA2\u4EBA";
  }
}
function statAvg(a) {
  return (a.stats.vocal + a.stats.writing + a.stats.stage + a.stats.charm) / 4;
}
function knownNames(s) {
  const names = /* @__PURE__ */ new Set();
  for (const a of s.artists) names.add(a.name);
  for (const a of s.alumni) names.add(a.name);
  for (const c of s.scoutPool) names.add(c.artist.name);
  for (const a of s.rivals.artists) names.add(a.name);
  for (const r of s.rivals.activeSingles) names.add(r.title);
  for (const r of s.rivals.activeAlbums) names.add(r.title);
  return names;
}
function makeArtistStats(rng, latent, genre, biasScale = 1) {
  const bias = GENRE_STAT_BIAS[genre] ?? {};
  const out = { vocal: 0, writing: 0, stage: 0, charm: 0 };
  const arr = [
    ["vocal", (bias.vocal ?? 0) * biasScale],
    ["writing", (bias.writing ?? 0) * biasScale],
    ["stage", (bias.stage ?? 0) * biasScale],
    ["charm", (bias.charm ?? 0) * biasScale]
  ];
  for (const [k, b] of arr) out[k] = clamp(Math.round(latent + b + rng.range(-9, 9)), 8, 99);
  return out;
}
function makeMemberStats(rng, latent, genre, role) {
  const bias = GENRE_STAT_BIAS[genre] ?? {};
  const rb = MEMBER_ROLE_BIAS[role] ?? {};
  return {
    vocal: clamp(Math.round(latent + (bias.vocal ?? 0) * 0.35 + (rb.vocal ?? 0) + rng.range(-9, 9)), 6, 99),
    writing: clamp(Math.round(latent + (bias.writing ?? 0) * 0.35 + (rb.writing ?? 0) + rng.range(-9, 9)), 6, 99),
    instrument: clamp(Math.round(latent + 4 + (rb.instrument ?? 0) + rng.range(-9, 9)), 6, 99),
    stage: clamp(Math.round(latent + (bias.stage ?? 0) * 0.35 + (rb.stage ?? 0) + rng.range(-9, 9)), 6, 99),
    charm: clamp(Math.round(latent + (bias.charm ?? 0) * 0.35 + (rb.charm ?? 0) + rng.range(-9, 9)), 6, 99)
  };
}
function blendMemberStats(members) {
  if (!members.length) return { vocal: 30, writing: 30, stage: 30, charm: 30 };
  const ms = members.map((m) => m.stats);
  const avg = (k) => ms.reduce((t, m) => t + m[k], 0) / ms.length;
  const max = (k) => Math.max(...ms.map((m) => m[k]));
  const top2 = (k) => ms.map((m) => m[k]).sort((a, b) => b - a).slice(0, 2).reduce((t, v) => t + v, 0) / Math.min(2, ms.length);
  if (ms.length === 1) {
    const m = ms[0];
    return { vocal: m.vocal, writing: m.writing, stage: clamp(Math.round(m.stage * 0.82 + m.instrument * 0.2), 5, 99), charm: m.charm };
  }
  const avgInstr = avg("instrument");
  return {
    vocal: clamp(Math.round(max("vocal") * 0.62 + avg("vocal") * 0.38), 5, 99),
    writing: clamp(Math.round(top2("writing") * 0.6 + avg("writing") * 0.4 + (avgInstr - 50) * 0.04), 5, 99),
    stage: clamp(Math.round(max("stage") * 0.42 + avg("stage") * 0.58 + (avgInstr - 50) * 0.1), 5, 99),
    charm: clamp(Math.round(max("charm") * 0.55 + avg("charm") * 0.45), 5, 99)
  };
}
function recomputeBandStats(artist) {
  if (!artist.members.length) return;
  if (artist.members.length === 1) {
    artist.kind = "solo";
    artist.members[0].role = "\u6B4C\u624B";
  }
  artist.stats = blendMemberStats(artist.members);
  applyTraits(artist);
  artist.look = artist.members[0].look;
}
function applyTraits(artist) {
  if (hasTrait(artist, "genius")) artist.stats.writing = clamp(artist.stats.writing + 12, 1, 99);
  if (hasTrait(artist, "liveking")) artist.stats.stage = clamp(artist.stats.stage + 12, 1, 99);
  if (hasTrait(artist, "idol")) artist.stats.charm = clamp(artist.stats.charm + 10, 1, 99);
}
function emptyHistory() {
  return {
    weeks: 0,
    singlesReleased: 0,
    albumsReleased: 0,
    no1Singles: 0,
    top10Singles: 0,
    bestSinglePeak: null,
    bestAlbumPeak: null,
    awards: 0,
    totalRevenue: 0,
    totalUnits: 0
  };
}
function makeArtistPrefs(rng, genre, traits, kind, stats) {
  const themePool = ["\u7231\u60C5", "\u5931\u604B", "\u9752\u6625", "\u53CD\u53DB", "\u6D3E\u5BF9", "\u516C\u8DEF", "\u90FD\u5E02", "\u81EA\u6211\u63A2\u7D22", "\u65F6\u4EE3\u547C\u58F0", "\u590F\u65E5", "\u6000\u65E7", "\u68A6\u5883", "\u4FE1\u4EF0\u4E0E\u6551\u8D4E", "\u5947\u5E7B", "\u544A\u522B"];
  const themes = [];
  while (themes.length < 2) {
    const t = rng.pick(themePool);
    if (!themes.includes(t)) themes.push(t);
  }
  const hardcore = ["hiphop", "punk", "metal", "rock", "grunge", "rnb"].includes(genre);
  let explicitOK = hardcore ? rng.chance(0.72) : rng.chance(0.24);
  if (traits.includes("party") || traits.includes("drama")) explicitOK = true;
  if (traits.includes("stubborn") || traits.includes("genius")) explicitOK = rng.chance(0.7) ? explicitOK : true;
  let artistic = 34 + (stats.writing - 50) * 0.55 + rng.range(-12, 16);
  if (traits.includes("genius")) artistic += 16;
  if (traits.includes("stubborn")) artistic += 12;
  if (traits.includes("pride")) artistic += 6;
  if (traits.includes("loyal")) artistic -= 4;
  if (kind === "band") artistic += 6;
  let mediaShy = rng.range(22, 62);
  if (traits.includes("glassheart")) mediaShy += 16;
  if (traits.includes("drama")) mediaShy -= 18;
  if (traits.includes("party")) mediaShy -= 14;
  if (genre === "folk" || genre === "jazz" || genre === "metal" || genre === "grunge") mediaShy += 8;
  if (genre === "pop" || genre === "disco") mediaShy -= 8;
  return { themes, explicitOK, artistic: Math.round(clamp(artistic, 12, 94)), mediaShy: Math.round(clamp(mediaShy, 8, 92)) };
}
function generateScoutCandidate(s, rng, opts = {}) {
  const year = s.date.year;
  const used = knownNames(s);
  const lang = opts.langPref ?? (rng.chance(0.82) ? "en" : "zh");
  const tier = opts.tier ?? rng.weighted([
    { value: "rookie", weight: 36 },
    { value: "rising", weight: 27 + (opts.labelFame ?? 10) * 0.15 },
    { value: "underground", weight: 16 },
    { value: "veteran", weight: 9 },
    { value: "tvstar", weight: 10 }
  ]);
  const kind = rng.chance(tier === "underground" ? 0.55 : 0.36) ? "band" : "solo";
  const genrePool = availableGenres(year);
  const genre = opts.genre ?? rng.weighted((genrePool.length ? genrePool : GENRES).map((g) => ({ value: g.id, weight: 1.4 })));
  const related = RELATED_GENRES[genre];
  const secondary = related.length && rng.chance(0.75) ? rng.pick(related) : void 0;
  const latentRange = {
    rookie: [26, 60],
    rising: [42, 76],
    underground: [52, 81],
    veteran: [46, 80],
    tvstar: [34, 65]
  };
  const [lo, hi] = latentRange[tier];
  const latent = rng.range(lo, hi);
  let name = "";
  for (let i = 0; i < 30; i++) {
    const n = kind === "band" ? genBandName(rng, lang) : genArtistName(rng, lang);
    if (!used.has(n)) {
      name = n;
      break;
    }
  }
  if (!name) name = `${genPersonName(rng, lang)} ${rng.int(2, 9)}`;
  used.add(name);
  const ageRange = {
    rookie: [18, 26],
    rising: [19, 27],
    underground: [24, 36],
    veteran: [34, 50],
    tvstar: [19, 28]
  };
  const [alo, ahi] = ageRange[tier];
  const age = rng.int(alo, ahi);
  const memberCount = kind === "band" ? rng.int(3, 5) : 1;
  const roles = ["\u4E3B\u5531", "\u5409\u4ED6\u624B", "\u8D1D\u65AF\u624B", "\u9F13\u624B", "\u952E\u76D8\u624B"];
  const members = [];
  const leadGender = rng.chance(0.5) ? "m" : "f";
  const soloStats = makeArtistStats(rng, latent, genre, 1);
  for (let i = 0; i < memberCount; i++) {
    const role = kind === "solo" ? "\u6B4C\u624B" : roles[Math.min(i, 4)];
    const look2 = randomLook(rng);
    const mg = i === 0 ? leadGender : rng.chance(0.6) ? "m" : "f";
    const mName = lang === "zh" ? genPersonName(rng, "zh", mg) : genPersonName(rng, "en", mg);
    const mStats = kind === "solo" ? { vocal: soloStats.vocal, writing: soloStats.writing, instrument: clamp(Math.round((soloStats.writing + soloStats.vocal) / 2 + rng.range(-8, 8)), 6, 99), stage: soloStats.stage, charm: soloStats.charm } : makeMemberStats(rng, latent + rng.range(-5, 6), genre, role);
    members.push({
      id: `m${s.seq++}`,
      name: mName,
      role,
      look: look2,
      stats: mStats,
      loyalty: rng.int(42, 78),
      happiness: rng.int(56, 82),
      stress: rng.int(12, 30)
    });
  }
  const look = members[0].look;
  let growth = tier === "rookie" || tier === "rising" || tier === "tvstar" ? clamp(rng.range(55, 92) - Math.max(0, (age - 24) * 4), 15, 95) : tier === "underground" ? rng.range(22, 55) : rng.range(5, 25);
  const fameRange = {
    rookie: [2, 8],
    rising: [6, 16],
    underground: [8, 22],
    veteran: [26, 52],
    tvstar: [14, 30]
  };
  const [flo, fhi] = fameRange[tier];
  const fame = round(rng.range(flo, fhi), 1);
  const fanMult = rng.range(0.6, 1.4) * (tier === "tvstar" ? 1.45 : 1) * (tier === "veteran" ? 1.1 : 1);
  const fans = Math.round((500 + Math.pow(fame, 2.2) * 45) * fanMult);
  const diehardRatio = clamp(
    { rookie: 0.17, rising: 0.2, underground: 0.31, veteran: 0.37, tvstar: 0.16 }[tier] * rng.range(0.85, 1.2),
    0.08,
    0.5
  );
  const diehardFans = Math.round(fans * diehardRatio);
  const traits = [];
  const traitCount = rng.chance(0.24) ? 2 : rng.chance(0.6) ? 1 : 0;
  const pool = TRAITS.filter((t) => !(tier === "rookie" && (t.id === "pride" || t.id === "glassheart" || t.id === "addict")));
  let guard = 0;
  while (traits.length < traitCount && guard++ < 20) {
    const t = rng.pick(pool).id;
    if (!traits.includes(t)) traits.push(t);
  }
  const scale = dollarScale(year);
  const baseAdv = { rookie: 6e3, rising: 17e3, underground: 21e3, veteran: 36e3, tvstar: 26e3 }[tier];
  const avg = (soloStats.vocal + soloStats.writing + soloStats.stage + soloStats.charm) / 4;
  const rawAvg = members.length === 1 ? (soloStats.vocal + soloStats.writing + soloStats.stage + soloStats.charm) / 4 : blendRawAvg(members);
  let advance = baseAdv * (0.7 + rawAvg / 70) * (1 + fame / 90) * rng.range(0.82, 1.22) * scale;
  if (traits.includes("business")) advance *= 0.85;
  if (traits.includes("loyal")) advance *= 0.93;
  advance = Math.max(1500 * scale, Math.round(advance / 500) * 500);
  const baseRoy = { rookie: 0.12, rising: 0.14, underground: 0.15, veteran: 0.175, tvstar: 0.15 }[tier];
  let royalty = clamp(baseRoy + rng.range(-0.025, 0.03) + (fame > 30 ? 0.01 : 0) + (traits.includes("stubborn") ? 0.015 : 0) - (traits.includes("loyal") ? 0.02 : 0), 0.07, 0.26);
  royalty = Math.round(royalty * 200) / 200;
  const years = { rookie: rng.int(4, 6), rising: rng.int(4, 5), underground: rng.int(3, 5), veteran: rng.int(2, 4), tvstar: rng.int(4, 5) }[tier];
  const expectShares = {
    publishingShare: Math.round(clamp({ rookie: 0.4, rising: 0.36, underground: 0.3, veteran: 0.25, tvstar: 0.42 }[tier] + rng.range(-0.06, 0.08), 0.15, 0.5) * 100) / 100,
    bookingShare: Math.round(clamp({ rookie: 0.28, rising: 0.26, underground: 0.2, veteran: 0.24, tvstar: 0.3 }[tier] + rng.range(-0.05, 0.06), 0.12, 0.4) * 100) / 100
  };
  const affinity = { [genre]: rng.int(86, 100) };
  if (secondary) affinity[secondary] = rng.int(58, 84);
  for (const g of rng.shuffle(related.filter((x) => x !== secondary)).slice(0, 2)) affinity[g] = rng.int(30, 58);
  const bioCity = rng.pick(CITIES);
  const origin = rng.pick(ORIGIN_TRAITS);
  const kindZh = kind === "band" ? `${memberCount} \u4EBA\u4E50\u961F` : "\u72EC\u5531\u6B4C\u624B";
  const bio = `${kind === "band" ? `\u6765\u81EA${bioCity}\u7684${kindZh}` : `\u6765\u81EA${bioCity}\u7684${age}\u5C81${kindZh}`}\uFF0C\u4E3B\u6253${GENRE_MAP[genre].name}${secondary ? `\uFF0C\u4E5F\u73A9${GENRE_MAP[secondary].name}` : ""}\u3002${origin}\u3002`;
  const sorted = Object.entries(soloStats).sort((a, b) => b[1] - a[1]);
  const statNames = { vocal: "\u5531\u529F", writing: "\u521B\u4F5C", stage: "\u821E\u53F0", charm: "\u9B45\u529B" };
  const notePool = [
    `\u7403\u63A2\u8BC4\u8BED\uFF1A${statNames[sorted[0][0]]}\u662F\u6700\u5927\u6740\u5668\uFF0C${statNames[sorted[3][0]]}\u8FD8\u9700\u8981\u65F6\u95F4\u6253\u78E8\u3002`,
    `\u7403\u63A2\u8BC4\u8BED\uFF1A${GENRE_MAP[genre].name}\u5E95\u5B50\u5F88\u6B63\uFF0C${statNames[sorted[1][0]]}\u5728\u540C\u9F84\u4EBA\u91CC\u6570\u4E00\u6570\u4E8C\u3002`,
    `\u7403\u63A2\u8BC4\u8BED\uFF1A\u4E0A\u9650\u5F88\u9AD8\u2014\u2014\u53EA\u8981\u522B\u88AB\u8FD9\u4E2A\u5708\u5B50\u5403\u6389\u3002`,
    `\u7403\u63A2\u8BC4\u8BED\uFF1A\u73B0\u5728\u7B7E\u4E0B\u6765\uFF0C\u4E09\u5E74\u540E\u53EF\u80FD\u5C31\u662F\u4F60\u5382\u724C\u7684\u62DB\u724C\u3002`
  ];
  let note = rng.pick(notePool);
  if (tier === "veteran") note = `\u7403\u63A2\u8BC4\u8BED\uFF1A\u66FE\u7ECF\u7EA2\u8FC7\uFF0C\u6B7B\u5FE0\u7C89\u5E95\u5B50\u8FD8\u5728\uFF1B\u80FD\u4E0D\u80FD\u7FFB\u7EA2\uFF0C\u770B\u4F60\u600E\u4E48\u505A\u3002`;
  if (tier === "tvstar") note = `\u7403\u63A2\u8BC4\u8BED\uFF1A\u7535\u89C6\u66DD\u5149\u5E26\u6765\u4E86\u4E00\u6279\u73B0\u6210\u7C89\u4E1D\uFF08\u8DEF\u4EBA\u5C45\u591A\uFF09\uFF0C\u4F46\u5B9E\u529B\u8FD8\u9700\u8981\u4F5C\u54C1\u8BC1\u660E\u3002`;
  if (traits.includes("drama")) note += " \u542C\u8BF4\u8FD9\u4EBA\u8BDD\u9898\u5F88\u591A\u3002";
  if (traits.includes("genius")) note += " \u79C1\u4E0B\u5199\u4E86\u4E0D\u5C11\u6CA1\u53D1\u8868\u7684\u6B4C\u3002";
  const artist = {
    id: `ar${s.seq++}`,
    name,
    kind,
    age,
    gender: leadGender,
    members,
    look,
    genre,
    secondaryGenre: secondary,
    affinity,
    stats: kind === "solo" ? soloStats : blendMemberStats(members),
    growth,
    fame,
    fans,
    diehardFans,
    energy: 88,
    stress: 14,
    happiness: 72,
    creativity: rng.int(25, 65),
    loyalty: rng.int(45, 65),
    traits,
    chemistry: kind === "band" ? clamp(rng.int(60, 84) + (traits.includes("bandsoul") ? 8 : 0), 40, 96) : 92,
    contract: { type: "full360", signedAbsWeek: 0, startYear: year, endAbsWeek: 0, advance: 0, royalty: 0, publishingShare: 0, bookingShare: 0, recouped: 0, totalPaid: 0, totalEarned: 0 },
    assignment: "rest",
    policy: "manual",
    autoProduce: false,
    status: "active",
    joinedYear: year,
    bio,
    cooldowns: {},
    history: emptyHistory(),
    conditions: [],
    rehab: null,
    agentId: null,
    imprintId: s.imprints?.[0]?.id,
    publicRep: Math.round(clamp(48 + rng.range(-8, 10) + (tier === "veteran" ? 6 : 0) - (traits.includes("drama") ? 8 : 0), 25, 78)),
    fandomRep: Math.round(clamp(52 + rng.range(-8, 12) + (traits.includes("loyal") ? 8 : 0) + (tier === "underground" ? 5 : 0), 28, 82)),
    buzz: Math.round(clamp(rng.range(4, 16) + (tier === "tvstar" ? 16 : 0) + (tier === "veteran" ? 8 : 0) + (traits.includes("drama") ? 6 : 0), 2, 50)),
    fatigue: Math.round(rng.range(3, 12)),
    statusId: "unknown",
    peakTier: 0,
    manufactured: 0,
    prefs: makeArtistPrefs(rng, genre, traits, kind, kind === "solo" ? soloStats : blendMemberStats(members)),
    regionPop: initRegionPop(rng, fame, genre),
    japanBaiqi: Math.round(clamp(12 + fame * 0.25 + rng.range(-5, 8), 5, 45))
  };
  applyTraits(artist);
  return {
    id: `sc${s.seq++}`,
    artist,
    tier: tierLabel(tier, year),
    tierDesc: tierNote(tier),
    demands: { advance, royalty, years },
    expectShares,
    scoutNote: note,
    expiresAbsWeek: s.date.absWeek + rng.int(4, 6),
    addedAbsWeek: s.date.absWeek
  };
}
function blendRawAvg(members) {
  const b = blendMemberStats(members);
  return (b.vocal + b.writing + b.stage + b.charm) / 4;
}
function tierNote(tier) {
  switch (tier) {
    case "rookie":
      return "\u6BEB\u65E0\u540D\u6C14\uFF0C\u4F46\u6F5C\u529B\u4E0E\u8981\u4EF7\u90FD\u4F4E";
    case "rising":
      return "\u5C0F\u6709\u540D\u6C14\u7684\u65B0\u661F\uFF0C\u6210\u957F\u7A7A\u95F4\u5927";
    case "underground":
      return "\u6709\u53E3\u7686\u7891\u7684\u5B9E\u529B\u6D3E\uFF0C\u5373\u6218\u529B\u5F3A\u3001\u6B7B\u5FE0\u7C89\u6BD4\u4F8B\u9AD8";
    case "veteran":
      return "\u8FC7\u6C14\u660E\u661F\uFF0C\u81EA\u5E26\u4E00\u6279\u5FE0\u5B9E\u7684\u6B7B\u5FE0\u7C89";
    case "tvstar":
      return "\u7535\u89C6\u66DD\u5149\u6367\u7EA2\u7684\u65B0\u9762\u5B54\uFF0C\u8DEF\u4EBA\u7C89\u591A\u3001\u6765\u5F97\u5FEB\u53BB\u5F97\u4E5F\u5FEB";
  }
}
function demandForType(cand, type) {
  const d = cand.demands;
  const ex = cand.expectShares;
  switch (type) {
    case "full360":
      return { type, advance: roundMoney(d.advance), royalty: d.royalty, publishingShare: ex.publishingShare, bookingShare: ex.bookingShare, years: d.years };
    case "recording":
      return { type, advance: roundMoney(d.advance * 1.28), royalty: Math.round((d.royalty + 0.025) * 200) / 200, publishingShare: 0, bookingShare: 0, years: d.years };
    case "management":
      return { type, advance: roundMoney(d.advance * 0.34), royalty: 0, publishingShare: 0, bookingShare: Math.round(clamp(ex.bookingShare * 0.88, 0.1, 0.25) * 200) / 200, years: d.years };
    case "distribution":
      return { type, advance: roundMoney(d.advance * 0.2), royalty: Math.round(clamp(0.72 - (d.royalty - 0.12) * 0.9, 0.55, 0.72) * 100) / 100, publishingShare: 0, bookingShare: 0, years: Math.min(3, d.years) };
  }
}
function roundMoney(v) {
  return Math.max(500, Math.round(v / 500) * 500);
}
function evaluateOffer(cand, offer, labelFame) {
  const base = demandForType(cand, offer.type);
  const style = cand.tier === "\u81EA\u521B\u65B0\u4EBA" || cand.tier === "\u7D20\u4EBA\u65B0\u4EBA" ? "rookie" : cand.tier === "\u6F5C\u529B\u65B0\u661F" || cand.tier === "\u821E\u53F0\u7EA2\u4EBA" || cand.tier === "\u9009\u79C0\u7EA2\u4EBA" ? "rising" : "pro";
  const isCreator = cand.artist.stats.writing >= 58 || cand.artist.traits.includes("genius") || cand.artist.traits.includes("stubborn");
  const advDemand = offer.type === "distribution" && isCreator ? base.advance * 0.6 : base.advance;
  const advRatio = offer.advance / Math.max(1, advDemand);
  const advScore = clamp(advRatio / 1.15, 0, 1);
  const tolerance = clamp((advRatio - 1) * 0.5, -0.12, 0.5);
  const prestige = clamp(labelFame / 100, 0, 1) * 5.5;
  let total = 0;
  const advice = [];
  const yearsScoreOf = (weight) => {
    const over = Math.max(0, offer.years - base.years);
    const free = Math.max(0, tolerance) * 5;
    const excess = Math.max(0, over - free);
    const score = over <= 0 ? 1 : clamp(1 - excess * 0.3 - over * 0.06, 0, 1);
    return score * weight;
  };
  if (offer.type === "full360" || offer.type === "recording") {
    const hasShares = offer.type === "full360";
    const royNeed = Math.max(0.01, base.royalty * clamp(1 - tolerance * 0.5, 0.62, 1.12));
    const royRatio = offer.royalty / royNeed;
    const royScore = clamp(royRatio, 0, 1.1);
    total += advScore * 32 + royScore * 22;
    if (royRatio < 0.94) advice.push("\u827A\u4EBA\u5F55\u97F3\u7248\u7A0E\u504F\u4F4E\uFF0C\u5BF9\u65B9\u5E0C\u671B\u66F4\u9AD8\u5206\u6210");
    if (hasShares) {
      const creatorPenalty = isCreator ? 0.16 : 0;
      const expPub = Math.max(0, base.publishingShare - tolerance * 0.6 - creatorPenalty);
      const pubScore = expPub <= 1e-3 ? isCreator && offer.publishingShare > 0.08 ? clamp(1 - offer.publishingShare / 0.3, 0, 1) : 1 : clamp(1 - (offer.publishingShare - expPub) / 0.6, 0, 1.15);
      const expBook = Math.max(0, base.bookingShare - tolerance * 0.6);
      const bookScore = clamp(1 - (offer.bookingShare - expBook) / 0.6, 0, 1.15);
      total += clamp(pubScore, 0, 1.1) * 11 + clamp(bookScore, 0, 1.1) * 11;
      if (offer.publishingShare > expPub + 0.06) advice.push(isCreator ? "\u521B\u4F5C\u578B\u6B4C\u624B\u6781\u5EA6\u770B\u91CD\u8BCD\u66F2\u7248\u6743\uFF0C\u516C\u53F8\u5206\u6210\u8981\u4EF7\u592A\u9AD8" : "\u516C\u53F8\u62FF\u8D70\u7684\u8BCD\u66F2\u7248\u6743\u5206\u6210\u592A\u9AD8");
      if (offer.bookingShare > expBook + 0.06) advice.push("\u516C\u53F8\u62FF\u8D70\u7684\u5546\u52A1/\u7ECF\u7EAA\u5206\u6210\u592A\u9AD8");
      if (isCreator && advRatio < 1.1) total *= 0.97;
    } else {
      const pubScore = isCreator ? clamp(1 - offer.publishingShare / 0.12, 0, 1) : clamp(1 - offer.publishingShare / 0.45, 0, 1);
      total += pubScore * (isCreator ? 12 : 6) + 0.9 * (isCreator ? 9 : 12);
      if (offer.publishingShare > 0.08) advice.push(isCreator ? "\u521B\u4F5C\u578B\u6B4C\u624B\u8981\u6C42\u8BCD\u66F2\u7248\u6743 100% \u5F52\u81EA\u5DF1\uFF08\u50CF\u65E9\u671F\u7684\u6CF0\u52D2\uFF09" : "\u5531\u7247\u7EA6\u901A\u5E38\u62FF\u4E0D\u5230\u8BCD\u66F2\u7248\u6743\uFF0C\u786C\u8981\u4F1A\u964D\u4F4E\u610F\u613F");
      if (isCreator && offer.publishingShare <= 0.08) total += 3;
    }
    total += yearsScoreOf(18) + prestige;
    if (offer.years > base.years + 1) advice.push("\u5408\u7EA6\u5E74\u9650\u592A\u957F");
  } else if (offer.type === "management") {
    const bookExp = Math.max(0.05, base.bookingShare - tolerance * 0.4);
    const bookScore = clamp(1 - (offer.bookingShare - bookExp) / 0.28, 0, 1.15);
    total += advScore * 20 + clamp(bookScore, 0, 1.08) * 48;
    total += yearsScoreOf(24) + prestige;
    if (offer.bookingShare > bookExp + 0.04) advice.push("\u7ECF\u7EAA\u4F63\u91D1\u62BD\u6210\u592A\u9AD8\uFF0C\u5BF9\u65B9\u5E0C\u671B\u66F4\u4F4E");
    if (offer.advance < base.advance * 0.9) advice.push("\u9884\u4ED8\u91D1\u7565\u4F4E\u4E8E\u5BF9\u65B9\u9884\u671F");
  } else {
    const royExp = clamp(base.royalty - tolerance * 0.15, 0.5, 0.75);
    const royScore = clamp(1 - (royExp - offer.royalty) / 0.2, 0, 1.2);
    total += advScore * 26 + clamp(royScore, 0, 1.1) * 44;
    total += yearsScoreOf(18) + prestige;
    if (isCreator) total += 8;
    if (offer.royalty < royExp - 0.04) advice.push("\u827A\u4EBA\u5206\u6210\u504F\u4F4E\u2014\u2014\u53D1\u884C\u6388\u6743\u7EA6\u901A\u5E38\u8981\u7ED9\u827A\u4EBA 55% \u4EE5\u4E0A");
    if (offer.advance < advDemand * 0.9) advice.push("\u9884\u4ED8\u91D1\u7565\u4F4E\u4E8E\u5BF9\u65B9\u9884\u671F");
  }
  if (style === "rookie") total -= 2;
  else if (style === "pro") total += 2;
  const acceptance = clamp(Math.round(total), 0, 100);
  if (acceptance < 70 && advice.length === 0) advice.push("\u518D\u62FF\u51FA\u4E00\u70B9\u8BDA\u610F\uFF08\u63D0\u9AD8\u9884\u4ED8\u91D1\u6700\u6709\u6548\uFF09");
  return { acceptance, ok: acceptance >= 70, advice };
}
function computeRenewalTerms(s, artist) {
  const scale = dollarScale(s.date.year);
  const avg = statAvg(artist);
  const c = artist.contract;
  let base = (2500 + Math.pow(artist.fame, 1.55) * 90 + Math.pow(avg, 1.4) * 22 + artist.diehardFans * 0.08 + artist.fans * 0.025) * scale;
  if (c.type === "management") base *= 0.34;
  if (c.type === "distribution") base *= 0.25;
  let adv = base * (1 - clamp(artist.loyalty, 0, 100) / 260);
  if (hasTrait(artist, "loyal")) adv *= 0.85;
  if (hasTrait(artist, "pride")) adv *= 1.18;
  if (hasTrait(artist, "business")) adv *= 0.88;
  if (artist.happiness < 40) adv *= 1.2;
  const advance = Math.max(500 * scale, Math.round(adv / 500) * 500);
  const type = c.type;
  if (type === "management") {
    const bookingShare2 = Math.round(clamp(c.bookingShare + (artist.happiness < 45 ? 0.04 : 0.01) - (artist.loyalty > 75 ? 0.02 : 0), 0.08, 0.35) * 200) / 200;
    return { type, advance, royalty: 0, publishingShare: 0, bookingShare: bookingShare2, years: artist.age > 33 ? 3 : 4 };
  }
  if (type === "distribution") {
    const royalty2 = Math.round(clamp(c.royalty - (artist.happiness < 45 ? 0.03 : 0.01) + (artist.loyalty > 75 ? 0.02 : 0), 0.5, 0.78) * 100) / 100;
    return { type, advance, royalty: royalty2, publishingShare: 0, bookingShare: 0, years: 3 };
  }
  let royalty = c.royalty + (artist.happiness < 45 ? 0.025 : 8e-3) - (artist.loyalty > 75 ? 0.012 : 0);
  if (hasTrait(artist, "stubborn")) royalty += 0.012;
  if (hasTrait(artist, "loyal")) royalty -= 8e-3;
  royalty = Math.round(clamp(royalty, 0.08, 0.32) * 200) / 200;
  const publishingShare = type === "full360" ? Math.round(clamp(c.publishingShare + (artist.happiness < 45 ? 0.05 : 0) - (artist.loyalty > 75 ? 0.05 : 0), 0, 0.55) * 100) / 100 : 0;
  const bookingShare = type === "full360" ? Math.round(clamp(c.bookingShare + (artist.happiness < 45 ? 0.04 : 0) - (artist.loyalty > 75 ? 0.04 : 0), 0, 0.45) * 100) / 100 : 0;
  return { type, advance, royalty, publishingShare, bookingShare, years: artist.age > 33 ? 3 : 4 };
}
function addFans(artist, fansTotalMult, diehardExtraPct = 0, convertRate = 0) {
  const pub = artist.publicRep ?? 55;
  const fanRep = artist.fandomRep ?? 55;
  const FAN_CAP = 6e7;
  const oldTotal = clamp(Number.isFinite(artist.fans) ? artist.fans : 100, 100, FAN_CAP);
  const oldDie = clamp(artist.diehardFans ?? oldTotal * 0.2, 0, oldTotal);
  const damp = clamp(1 - oldTotal / FAN_CAP, 5e-4, 1);
  fansTotalMult = 1 + (clamp(fansTotalMult, 0.4, 1.4) - 1) * (fansTotalMult >= 1 ? damp : 1);
  diehardExtraPct = clamp(diehardExtraPct, -0.3, 0.3) * (diehardExtraPct >= 0 ? damp : 1);
  let casual = Math.max(0, oldTotal - oldDie);
  const pubDrift = 1 + (pub - 50) / 100 * 0.011 * (fansTotalMult >= 1 ? 1 : 0);
  const casualBefore = casual * fansTotalMult * pubDrift;
  const added = Math.max(0, (oldTotal + 500) * (fansTotalMult - 1) + Math.max(0, fansTotalMult - 1) * 200);
  casual = casualBefore + added * clamp(0.55 + pub / 200, 0.35, 1.05);
  let die = oldDie * (1 + diehardExtraPct) * (1 + (fanRep - 50) / 100 * 0.01 * (diehardExtraPct >= 0 ? 1 : 0.5));
  const convBase = (8e-4 + fanRep / 100 * 62e-4 + convertRate) * clamp(fanRep / 55, 0.2, 1.6);
  if (casual > 0 && convBase > 0) {
    const conv = casual * clamp(convBase * 0.55, 0, 0.08);
    casual -= conv;
    die += conv;
  }
  {
    const cool = die * 6e-4;
    die -= cool;
    casual += cool;
  }
  if (fanRep < 34) {
    const leave = oldDie * ((34 - fanRep) / 100) * 4e-3;
    die = Math.max(0, die - leave);
    casual += leave;
  }
  if (fansTotalMult < 0.985) {
    const loyaltyShield = clamp(fanRep / 100, 0.1, 0.9);
    const loss = (1 - fansTotalMult) * (1.45 - loyaltyShield * 0.95);
    die *= clamp(1 - loss, 0, 1);
    casual *= clamp(1 + (fansTotalMult - 1) * 1.25, 0.4, 1);
  }
  const totalNew = clamp(Number.isFinite(casual + die) ? casual + die : oldTotal, 100, FAN_CAP);
  artist.fans = Math.max(100, Math.round(totalNew));
  artist.diehardFans = Math.round(clamp(Number.isFinite(die) ? die : oldDie, 40, artist.fans));
}
var TRAITS, TRAIT_MAP, RELATED_GENRES, GENRE_STAT_BIAS, MEMBER_ROLE_BIAS, CITIES, ORIGIN_TRAITS;
var init_artists = __esm({
  "src/game/artists.ts"() {
    "use strict";
    init_rng();
    init_genres();
    init_eras();
    init_avatar();
    init_names();
    init_global();
    TRAITS = [
      { id: "genius", name: "\u521B\u4F5C\u5929\u624D", icon: "\u2712\uFE0F", desc: "\u521B\u4F5C +12\uFF0C\u7075\u611F\u7D2F\u79EF\u901F\u5EA6 +30%\uFF0C\u5199\u51FA\u7684\u6B4C\u8D28\u91CF\u66F4\u9AD8\u3002", tone: "good" },
      { id: "liveking", name: "\u73B0\u573A\u4E4B\u738B", icon: "\u{1F399}\uFE0F", desc: "\u821E\u53F0 +12\uFF0C\u7535\u89C6\u6253\u6B4C\u4E0E\u73B0\u573A\u821E\u53F0\u6548\u679C +25%\u3002", tone: "good" },
      { id: "perfectionist", name: "\u5B8C\u7F8E\u4E3B\u4E49", icon: "\u{1F3AF}", desc: "\u4F5C\u54C1\u8D28\u91CF +5\uFF0C\u4F46\u6BCF\u4E2A\u4F01\u5212\u591A\u82B1 1 \u5468\uFF0C\u538B\u529B\u4E0A\u5347\u7565\u5FEB\u3002", tone: "mixed" },
      { id: "workaholic", name: "\u5DE5\u4F5C\u72C2", icon: "\u26A1", desc: "\u5F55\u97F3\u6548\u7387 +10%\uFF0C\u4F46\u4F11\u6574\u65F6\u4F53\u529B\u6062\u590D\u8F83\u6162\u3002", tone: "mixed" },
      { id: "party", name: "\u6D3E\u5BF9\u52A8\u7269", icon: "\u{1FAA9}", desc: "\u821E\u53F0\u9B45\u529B\u52A0\u6210\u3001\u7C89\u4E1D\u589E\u957F\u5FEB\uFF0C\u4F46\u538B\u529B\u5BB9\u6613\u7D2F\u79EF\u3001\u4E11\u95FB\u4E0E\u9157\u9152\u98CE\u9669\u4E0A\u5347\u3002", tone: "mixed" },
      { id: "glassheart", name: "\u73BB\u7483\u5FC3", icon: "\u{1F494}", desc: "\u5BF9\u8D1F\u9762\u8BC4\u4EF7\u4E0E\u538B\u529B\u66F4\u654F\u611F\uFF0C\u5BB9\u6613\u9677\u5165\u7126\u8651\u4E0E\u6291\u90C1\uFF0C\u9700\u8981\u7EC6\u5FC3\u7167\u6599\u3002", tone: "bad" },
      { id: "idol", name: "\u5076\u50CF\u9B45\u529B", icon: "\u2728", desc: "\u9B45\u529B +10\uFF0C\u6B7B\u5FE0\u7C89\u589E\u957F\u66F4\u5FEB\u3002", tone: "good" },
      { id: "business", name: "\u5546\u4E1A\u5934\u8111", icon: "\u{1F4BC}", desc: "\u7B7E\u7EA6\u65F6\u9884\u4ED8\u91D1\u8981\u6C42 -15%\uFF0C\u4F60\u652F\u4ED8\u7684\u7ECF\u7EAA\u901A\u544A\u62A5\u916C -10%\u3002", tone: "good" },
      { id: "drama", name: "\u620F\u7CBE", icon: "\u{1F3AD}", desc: "\u8BDD\u9898\u4E0D\u65AD\uFF1A\u70ED\u5EA6\u52A0\u6210\u3001\u4E8B\u4EF6\u66F4\u591A\uFF0C\u4F46\u7EEF\u95FB\u4E0E\u7535\u53F0\u5C01\u6740\u98CE\u9669\u66F4\u9AD8\u3002", tone: "mixed" },
      { id: "nightowl", name: "\u591C\u732B\u5B50", icon: "\u{1F319}", desc: "\u5199\u6B4C\u65F6\u7075\u611F\u7D2F\u79EF +25%\uFF0C\u767D\u5929\u901A\u544A\u5BB9\u6613\u75B2\u60EB\u3002", tone: "good" },
      { id: "loyal", name: "\u91CD\u60C5\u91CD\u4E49", icon: "\u{1F91D}", desc: "\u5FE0\u8BDA\u589E\u957F\u66F4\u5FEB\uFF0C\u51E0\u4E4E\u4E0D\u4F1A\u88AB\u5BF9\u624B\u6316\u8D70\uFF0C\u7EED\u7EA6\u6761\u4EF6\u66F4\u5BBD\u677E\u3002", tone: "good" },
      { id: "pride", name: "\u9A84\u50B2", icon: "\u{1F451}", desc: "\u6210\u7EE9\u4E0D\u4F73\u65F6\u5FEB\u4E50\u4E0B\u964D\u66F4\u5FEB\uFF0C\u7EED\u7EA6\u65F6\u8981\u4EF7\u66F4\u9AD8\u3002", tone: "mixed" },
      { id: "slowburn", name: "\u6162\u70ED\u578B", icon: "\u{1F56F}\uFE0F", desc: "\u53D1\u884C\u9996\u5468\u9500\u91CF\u7565\u4F4E\uFF0C\u4F46\u70ED\u5EA6\u8870\u51CF\u66F4\u6162\u3001\u699C\u5355\u540E\u52B2\u66F4\u8DB3\u3002", tone: "good" },
      { id: "hype", name: "\u8BDD\u9898\u5236\u9020\u673A", icon: "\u{1F4E3}", desc: "\u70ED\u5EA6\u81EA\u7136\u8870\u51CF\u66F4\u6162\uFF0C\u5BA3\u4F20\u671F\u66F4\u957F\u3002", tone: "good" },
      { id: "addict", name: "\u6210\u763E\u4F53\u8D28", icon: "\u26A0\uFE0F", desc: "\u538B\u529B\u8FC7\u9AD8\u65F6\u5BB9\u6613\u9677\u5165\u836F\u7269\u6210\u763E\uFF0C\u9700\u8981\u53CA\u65F6\u4F11\u6574\u6216\u5EB7\u590D\u6CBB\u7597\u3002", tone: "bad" },
      { id: "bandsoul", name: "\u4E50\u961F\u7075\u9B42", icon: "\u{1F3B8}", desc: "\u4E50\u961F\u4F5C\u54C1\u8D28\u91CF +5\uFF0C\u6210\u5458\u66F4\u56E2\u7ED3\uFF0C\u5185\u8BA7\u6982\u7387\u964D\u4F4E\u3002", tone: "good" },
      { id: "stubborn", name: "\u56FA\u6267", icon: "\u{1FAA8}", desc: "\u7EED\u7EA6\u4E0E\u8C08\u5224\u66F4\u96BE\uFF0C\u521B\u4F5C\u578B\u6B4C\u624B\u4F1A\u575A\u51B3\u5B88\u4F4F\u8BCD\u66F2\u7248\u6743\u3002", tone: "mixed" },
      { id: "prodigy", name: "\u65E9\u719F\u5929\u624D", icon: "\u{1F31F}", desc: "\u6210\u957F\u901F\u5EA6 +40%\uFF0C\u5E74\u8F7B\u827A\u4EBA\u5B9E\u529B\u63D0\u5347\u98DE\u5FEB\u3002", tone: "good" }
    ];
    TRAIT_MAP = Object.fromEntries(TRAITS.map((t) => [t.id, t]));
    RELATED_GENRES = {
      pop: ["rnb", "synthpop", "disco", "edm"],
      rock: ["folk", "punk", "grunge", "metal", "country"],
      soul: ["rnb", "funk", "jazz", "disco"],
      country: ["folk", "rock", "pop"],
      folk: ["country", "rock", "jazz"],
      jazz: ["soul", "rnb", "funk"],
      disco: ["funk", "soul", "pop", "synthpop"],
      funk: ["soul", "disco", "rnb", "hiphop"],
      punk: ["rock", "grunge", "metal"],
      metal: ["rock", "punk", "grunge"],
      hiphop: ["rnb", "funk", "edm"],
      rnb: ["soul", "pop", "hiphop"],
      edm: ["pop", "synthpop", "disco"],
      synthpop: ["pop", "edm", "disco"],
      grunge: ["rock", "punk", "metal"],
      reggae: ["soul", "funk", "latin"],
      latin: ["pop", "reggae", "disco"],
      blues: ["rock", "soul", "jazz", "country", "rockabilly", "americana"],
      gospel: ["soul", "rnb", "jazz", "pop", "blues"],
      classical: ["jazz", "folk", "synthpop", "jpop"],
      swing: ["jazz", "blues", "soul", "pop", "country"],
      rockabilly: ["rock", "country", "blues", "pop", "folk"],
      altrock: ["rock", "grunge", "indie", "punk", "emo"],
      indie: ["altrock", "pop", "folk", "synthpop", "emo"],
      emo: ["altrock", "punk", "indie", "pop", "grunge"],
      bluegrass: ["country", "folk", "americana", "gospel", "blues"],
      americana: ["country", "folk", "indie", "blues", "bluegrass"],
      smoothjazz: ["jazz", "soul", "rnb", "pop", "citypop"],
      house: ["edm", "disco", "funk", "pop", "synthpop"],
      kpop: ["pop", "rnb", "hiphop", "edm", "jpop"],
      jpop: ["pop", "synthpop", "citypop", "rock", "kpop"],
      reggaeton: ["latin", "reggae", "hiphop", "pop", "edm"],
      citypop: ["synthpop", "jpop", "funk", "jazz", "pop"],
      trap: ["hiphop", "rnb", "edm", "pop", "reggaeton"]
    };
    GENRE_STAT_BIAS = {
      pop: { charm: 10, stage: 5, writing: -4 },
      rock: { stage: 8, writing: 4, charm: -2 },
      soul: { vocal: 10, charm: 4 },
      country: { writing: 7, vocal: 3 },
      folk: { writing: 9, vocal: 2, stage: -3 },
      jazz: { vocal: 8, writing: 5, charm: -2 },
      disco: { stage: 8, charm: 6, writing: -3 },
      funk: { stage: 8, writing: 2 },
      punk: { stage: 9, writing: 2, charm: -3 },
      metal: { stage: 9, writing: 2, charm: -5 },
      hiphop: { writing: 11, charm: 6, vocal: -9 },
      rnb: { vocal: 9, charm: 5 },
      edm: { stage: 6, charm: 4, writing: -2 },
      synthpop: { charm: 6, stage: 4 },
      grunge: { writing: 5, stage: 4, charm: -4 },
      reggae: { stage: 6, writing: 3 },
      latin: { stage: 8, charm: 7, writing: -3 },
      blues: { writing: 6, vocal: 4, stage: 2, charm: -2 },
      gospel: { vocal: 10, charm: 5, stage: 4, writing: 2 },
      classical: { vocal: 4, writing: 4, stage: -4, charm: -2 },
      swing: { stage: 6, charm: 4, writing: 0, vocal: 0 },
      rockabilly: { stage: 8, charm: 4, writing: 0, vocal: -2 },
      altrock: { writing: 6, stage: 6, vocal: 0, charm: -2 },
      indie: { writing: 8, vocal: 2, stage: 2, charm: 0 },
      emo: { writing: 7, vocal: 4, stage: 4, charm: 0 },
      bluegrass: { writing: 5, vocal: 3, stage: 2, charm: -2 },
      americana: { writing: 9, vocal: 3, stage: 2, charm: 0 },
      smoothjazz: { vocal: 5, charm: 3, stage: 1, writing: 2 },
      house: { stage: 8, charm: 4, writing: -2, vocal: 0 },
      kpop: { charm: 10, stage: 9, vocal: 5, writing: -5 },
      jpop: { charm: 8, vocal: 6, stage: 6, writing: 0 },
      reggaeton: { stage: 8, charm: 8, writing: -3, vocal: 2 },
      citypop: { writing: 5, charm: 5, vocal: 4, stage: 2 },
      trap: { writing: 9, charm: 5, stage: 5, vocal: -6 }
    };
    MEMBER_ROLE_BIAS = {
      "\u4E3B\u5531": { vocal: 12, charm: 6, stage: 4, writing: 0, instrument: -8 },
      "\u5409\u4ED6\u624B": { instrument: 14, stage: 6, writing: 3, vocal: -8, charm: 0 },
      "\u8D1D\u65AF\u624B": { instrument: 11, stage: 3, writing: 2, vocal: -10, charm: -2 },
      "\u9F13\u624B": { instrument: 11, stage: 6, writing: -2, vocal: -12, charm: 0 },
      "\u952E\u76D8\u624B": { instrument: 12, writing: 6, stage: 0, vocal: -8, charm: 0 },
      "\u6B4C\u624B": { vocal: 10, charm: 6, stage: 4, writing: 0, instrument: 0 }
    };
    CITIES = ["\u5B5F\u83F2\u65AF", "\u5E95\u7279\u5F8B", "\u7EB3\u4EC0\u7EF4\u5C14", "\u65B0\u5965\u5C14\u826F", "\u6D1B\u6749\u77F6", "\u7EBD\u7EA6\u5E03\u9C81\u514B\u6797", "\u897F\u96C5\u56FE", "\u5965\u65AF\u6C40", "\u829D\u52A0\u54E5", "\u8D39\u57CE", "\u4E9A\u7279\u5170\u5927", "\u8FC8\u963F\u5BC6", "\u65E7\u91D1\u5C71", "\u4F11\u65AF\u6566", "\u6CE2\u58EB\u987F", "\u6CE2\u7279\u5170", "\u4F26\u6566", "\u5229\u7269\u6D66", "\u66FC\u5F7B\u65AF\u7279", "\u91D1\u65AF\u6566", "\u5723\u5B89\u4E1C\u5C3C\u5965", "\u51E4\u51F0\u57CE", "\u514B\u5229\u592B\u5170", "\u5339\u5179\u5821"];
    ORIGIN_TRAITS = ["\u5728\u6559\u4F1A\u5531\u8BD7\u73ED\u7EC3\u51FA\u4E86\u4E00\u526F\u597D\u55D3\u5B50", "\u4ECE\u5C0F\u6CE1\u5728\u7236\u4EB2\u7684\u5531\u7247\u5806\u91CC", "\u9AD8\u4E2D\u65F6\u7EC4\u8FC7\u4E09\u652F\u4E50\u961F\u90FD\u89E3\u6563\u4E86", "\u5728\u8857\u5934\u5356\u5531\u88AB\u661F\u63A2\u649E\u89C1", "\u7ED9\u522B\u4EBA\u7684 Demo \u5F53\u548C\u58F0\u5199\u4E86\u4E09\u5E74\u6B4C", "\u662F\u5F53\u5730\u9152\u5427\u7684\u9A7B\u5531\u53F0\u67F1", "\u5728\u97F3\u4E50\u8282\u540E\u53F0\u6253\u6742\u6512\u7ECF\u9A8C", "\u81EA\u5B66\u4E86\u56DB\u79CD\u4E50\u5668\u548C\u7F16\u66F2", "\u9760\u7FFB\u5531\u89C6\u9891\u5728\u7F51\u4E0A\u6512\u4E0B\u7B2C\u4E00\u6279\u7C89\u4E1D", "\u4ECE\u5076\u50CF\u9009\u79C0\u8282\u76EE\u91CC\u62FF\u5230\u8FC7\u4E0D\u9519\u7684\u540D\u6B21", "\u5728\u5F55\u97F3\u68DA\u5F53\u4E86\u4E24\u5E74\u7684\u52A9\u7406\u5DE5\u7A0B\u5E08", "\u5199\u4E86\u51E0\u5341\u9996\u6CA1\u4EBA\u8981\u7684\u6B4C\uFF0C\u76F4\u5230\u4ECA\u5929"];
  }
});

// src/game/conditions.ts
function hasCondition(a, id) {
  return (a.conditions ?? []).some((c) => c.id === id);
}
function addCondition(a, id, absWeek) {
  const def = CONDITION_MAP[id];
  if (!def) return null;
  a.conditions = a.conditions ?? [];
  if (a.conditions.some((c) => c.id === id)) return null;
  const cond = { id, name: def.name, icon: def.icon, desc: def.desc, severity: id === "in_love" || id === "inspired" || id === "legend" ? 1 : 2, chronic: def.chronic, weeks: 0, sinceAbsWeek: absWeek, tone: def.tone };
  a.conditions.push(cond);
  return cond;
}
function removeCondition(a, id) {
  if (!a.conditions) return;
  a.conditions = a.conditions.filter((c) => c.id !== id);
}
function conditionMods(a) {
  const out = { vocal: 1, writing: 1, stage: 1, charm: 1, progress: 1, creativityDrift: 0, energyDrift: 0, stressDrift: 0, happinessDrift: 0, fanGrowth: 1, salesMult: 1, severe: false };
  for (const c of a.conditions ?? []) {
    const m = CONDITION_MAP[c.id]?.mods;
    if (!m) continue;
    out.vocal *= m.vocal ?? 1;
    out.writing *= m.writing ?? 1;
    out.stage *= m.stage ?? 1;
    out.charm *= m.charm ?? 1;
    out.progress *= m.progress ?? 1;
    out.creativityDrift += m.creativityDrift ?? 0;
    out.energyDrift += m.energyDrift ?? 0;
    out.stressDrift += m.stressDrift ?? 0;
    out.happinessDrift += m.happinessDrift ?? 0;
    out.fanGrowth *= m.fanGrowth ?? 1;
    out.salesMult *= m.salesMult ?? 1;
  }
  out.severe = ["depression", "addiction", "alcohol", "vocal_damage", "burnout"].some((id) => hasCondition(a, id) && CONDITION_MAP[id]?.tone === "bad");
  return out;
}
function effectiveStats(a) {
  const m = conditionMods(a);
  return {
    vocal: clamp(Math.round(a.stats.vocal * m.vocal), 5, 99),
    writing: clamp(Math.round(a.stats.writing * m.writing), 5, 99),
    stage: clamp(Math.round(a.stats.stage * m.stage), 5, 99),
    charm: clamp(Math.round(a.stats.charm * m.charm), 5, 99)
  };
}
function weeklyConditions(s, a, rng, isAutoManaged) {
  const abs = s.date.absWeek;
  const notes = [];
  a.conditions = a.conditions ?? [];
  for (const c of a.conditions) c.weeks += 1;
  if (a.rehab) {
    a.rehab.weeksLeft -= 1;
    a.energy = clamp(a.energy + 2, 0, 100);
    a.stress = clamp(a.stress - 3, 0, 100);
    if (a.rehab.weeksLeft <= 0) {
      const plan = a.rehab;
      a.rehab = null;
      if (plan.kind === "rehab") {
        for (const id of ["addiction", "alcohol", "depression"]) removeCondition(a, id);
        addCondition(a, "sober", abs);
        a.happiness = clamp(Math.max(a.happiness, 62), 0, 100);
        a.loyalty = clamp(a.loyalty + 10, 0, 100);
        a.energy = clamp(a.energy + 25, 0, 100);
        a.stress = clamp(a.stress - 25, 0, 100);
        notes.push(`${a.name} \u5B8C\u6210\u5EB7\u590D\u7597\u7A0B\u51FA\u9662\uFF01\u72B6\u6001\u7115\u7136\u4E00\u65B0\uFF0C\u83B7\u5F97\u4E86\u300C\u91CD\u83B7\u65B0\u751F\u300D\u72B6\u6001\u3002`);
      } else if (plan.kind === "therapy") {
        for (const id of ["depression", "anxiety", "insomnia", "burnout"]) removeCondition(a, id);
        a.happiness = clamp(a.happiness + 18, 0, 100);
        a.stress = clamp(a.stress - 20, 0, 100);
        notes.push(`${a.name} \u5B8C\u6210\u4E86\u5FC3\u7406\u54A8\u8BE2\u7597\u7A0B\uFF0C\u60C5\u7EEA\u660E\u663E\u597D\u8F6C\u3002`);
      } else if (plan.kind === "surgery") {
        removeCondition(a, "vocal_damage");
        a.energy = clamp(a.energy + 10, 0, 100);
        notes.push(`${a.name} \u7684\u58F0\u5E26\u624B\u672F\u975E\u5E38\u6210\u529F\uFF0C\u672F\u540E\u6062\u590D\u826F\u597D\uFF0C\u55D3\u5B50\u53C8\u80FD\u98D9\u9AD8\u97F3\u4E86\uFF01`);
      } else if (plan.kind === "vacation") {
        removeCondition(a, "burnout");
        removeCondition(a, "insomnia");
        removeCondition(a, "anxiety");
        removeCondition(a, "writer_block");
        a.energy = clamp(a.energy + 30, 0, 100);
        a.stress = clamp(a.stress - 25, 0, 100);
        a.happiness = clamp(a.happiness + 15, 0, 100);
        a.creativity = clamp(a.creativity + 25, 0, 100);
        notes.push(`${a.name} \u7ED3\u675F\u957F\u5047\u5F52\u6765\uFF0C\u7CBE\u795E\u9971\u6EE1\u3001\u7075\u611F\u6EE1\u6EE1\u3002`);
      } else if (plan.kind === "jail") {
        notes.push(`${a.name} \u5211\u6EE1\u83B7\u91CA\uFF0C\u91CD\u65B0\u56DE\u5230\u516C\u4F17\u89C6\u91CE\u3002`);
        addCondition(a, "depression", abs);
      }
    }
    return { news: notes };
  }
  const goodMood = a.stress < 42 && a.happiness > 55 && a.energy > 50;
  for (const c of [...a.conditions]) {
    const def = CONDITION_MAP[c.id];
    if (!def) continue;
    if (def.tone === "good") {
      const limit = c.id === "sober" ? 26 : c.id === "legend" ? 999 : 12;
      if (c.weeks > limit) removeCondition(a, c.id);
      continue;
    }
    if (def.chronic) continue;
    if (goodMood && c.weeks >= 3 && rng.chance(0.34)) {
      removeCondition(a, c.id);
      notes.push(`${a.name} \u7684\u72B6\u6001\u597D\u8F6C\uFF0C\u300C${def.name}\u300D\u5DF2\u7ECF\u6062\u590D\u3002`);
    }
  }
  const has = (id) => a.conditions.some((c) => c.id === id);
  const traits = a.traits ?? [];
  const isBand = a.kind === "band";
  if (!has("burnout") && a.stress >= 84 && a.energy < 28) {
    addCondition(a, "burnout", abs);
    notes.push(`${a.name} \u56E0\u957F\u671F\u8D85\u8D1F\u8377\u5DE5\u4F5C\u9677\u5165\u300C\u7CBE\u75B2\u529B\u7AED\u300D\uFF0C\u5FC5\u987B\u5C3D\u5FEB\u5B89\u6392\u4F11\u606F\u3002`);
  }
  if (!has("depression") && a.stress >= 72 && a.happiness <= 32 && rng.chance(traits.includes("glassheart") ? 0.3 : 0.14)) {
    addCondition(a, "depression", abs);
    notes.push(`${a.name} \u7684\u60C5\u7EEA\u8DCC\u5165\u4F4E\u8C37\uFF0C\u88AB\u8BCA\u65AD\u51FA\u300C\u6291\u90C1\u300D\u3002\u8BF7\u5C3D\u5FEB\u5B89\u6392\u5FC3\u7406\u54A8\u8BE2\u6216\u7597\u517B\uFF0C\u522B\u8BA9\u60B2\u5267\u91CD\u6F14\u3002`);
  }
  if (!has("addiction") && a.stress >= 72 && (traits.includes("addict") ? rng.chance(0.3) : traits.includes("party") && a.fame > 45 ? rng.chance(0.1) : rng.chance(0.03))) {
    addCondition(a, "addiction", abs);
    notes.push(`\u4EE4\u4EBA\u62C5\u5FE7\u7684\u6D88\u606F\uFF1A${a.name} \u7591\u4F3C\u5BF9\u836F\u7269\u4EA7\u751F\u4F9D\u8D56\uFF0C\u72B6\u6001\u8D77\u4F0F\u4E0D\u5B9A\u3002`);
  }
  if (!has("alcohol") && !has("addiction") && (traits.includes("party") && a.happiness < 45 && a.fame > 25 && rng.chance(0.12) || a.stress > 62 && a.happiness < 40 && rng.chance(0.06))) {
    addCondition(a, "alcohol", abs);
    notes.push(`${a.name} \u88AB\u66DD\u9157\u9152\u6210\u763E\uFF0C\u591A\u6B21\u5728\u516C\u5171\u573A\u5408\u9189\u9152\u5931\u6001\u3002`);
  }
  if (!has("vocal_damage") && a.conditions.length > 0 && (has("addiction") || has("alcohol") || has("burnout")) && a.energy < 35 && rng.chance(0.16)) {
    addCondition(a, "vocal_damage", abs);
    notes.push(`${a.name} \u7684\u58F0\u5E26\u51FA\u73B0\u4E25\u91CD\u95EE\u9898\uFF0C\u533B\u751F\u8B66\u544A\u5FC5\u987B\u7ACB\u5373\u51CF\u5C11\u6F14\u5531\u3002`);
  }
  if (!has("anxiety") && traits.includes("glassheart") && a.stress >= 62 && a.fame > 30 && rng.chance(0.12)) {
    addCondition(a, "anxiety", abs);
    notes.push(`${a.name} \u5728\u5927\u578B\u6F14\u51FA\u524D\u51FA\u73B0\u4E25\u91CD\u821E\u53F0\u7126\u8651\uFF0C\u73B0\u573A\u8868\u73B0\u5927\u53D7\u5F71\u54CD\u3002`);
  }
  if (!has("writer_block") && a.creativity < 12 && a.stress > 55 && rng.chance(0.2)) {
    addCondition(a, "writer_block", abs);
    notes.push(`${a.name} \u9677\u5165\u521B\u4F5C\u74F6\u9888\uFF0C\u5DF2\u7ECF\u597D\u51E0\u5468\u5199\u4E0D\u51FA\u4E00\u9996\u6EE1\u610F\u7684\u6B4C\u3002`);
  }
  if (!has("insomnia") && a.stress >= 66 && rng.chance(0.16)) {
    addCondition(a, "insomnia", abs);
    notes.push(`${a.name} \u957F\u671F\u5931\u7720\uFF0C\u7CBE\u795E\u72B6\u6001\u4EE4\u4EBA\u62C5\u5FC3\u3002`);
  }
  if (!has("inspired") && a.creativity >= 86 && a.stress < 45 && rng.chance(0.22)) {
    addCondition(a, "inspired", abs);
    notes.push(`${a.name} \u6700\u8FD1\u7075\u611F\u7206\u68DA\uFF0C\u8FDB\u5165\u521B\u4F5C\u9EC4\u91D1\u671F\uFF01`);
  }
  if (!has("in_love") && a.happiness >= 86 && a.stress < 38 && a.fame > 20 && rng.chance(0.08)) {
    addCondition(a, "in_love", abs);
    notes.push(`\u72D7\u4ED4\u62CD\u5230 ${a.name} \u4E0E\u795E\u79D8\u604B\u4EBA\u7EA6\u4F1A\uFF0C\u6574\u4E2A\u4EBA\u90FD\u6C89\u6D78\u5728\u5E78\u798F\u91CC\u3002`);
  }
  if (!has("legend") && a.fame >= 90 && (a.history?.weeks ?? 0) > 260 && rng.chance(0.25)) {
    addCondition(a, "legend", abs);
    notes.push(`${a.name} \u5DF2\u88AB\u516C\u8BA4\u4E3A\u8FD9\u4E2A\u65F6\u4EE3\u7684\u4F20\u5947\u3002`);
  }
  if (isBand && a.members.length > 1) {
    const unhappy = a.members.filter((m) => m.happiness < 22 && m.loyalty < 30);
    if (unhappy.length && rng.chance(0.3)) {
      notes.push(`${a.name} \u5185\u90E8\u6C14\u6C1B\u7D27\u5F20\uFF1A${unhappy.map((m) => m.name).join("\u3001")} \u5BF9\u73B0\u72B6\u975E\u5E38\u4E0D\u6EE1\uFF0C\u968F\u65F6\u53EF\u80FD\u79BB\u961F\u3002`);
    }
  }
  if (isAutoManaged && goodMood) a.stress = clamp(a.stress - 1, 0, 100);
  return { news: notes };
}
function driftMembers(a, rng) {
  if (!a.members || a.members.length <= 1) return;
  for (const m of a.members) {
    m.stress = clamp(m.stress + (a.stress - 50) * 0.04 + rng.range(-1.5, 1.5), 0, 100);
    m.happiness = clamp(m.happiness + (a.happiness - 55) * 0.03 + (m.loyalty > 60 ? 0.4 : -0.2), 0, 100);
  }
  const avgHappy = a.members.reduce((t, m) => t + m.happiness, 0) / a.members.length;
  a.chemistry = clamp((a.chemistry ?? 75) + (avgHappy - 55) * 0.03, 20, 99);
}
var CONDITION_DEFS, CONDITION_MAP, TREATMENTS, TREATMENT_MAP;
var init_conditions = __esm({
  "src/game/conditions.ts"() {
    "use strict";
    init_rng();
    CONDITION_DEFS = [
      {
        id: "burnout",
        name: "\u7CBE\u75B2\u529B\u7AED",
        icon: "\u{1FAAB}",
        chronic: false,
        tone: "bad",
        desc: "\u957F\u671F\u8FDE\u8F74\u8F6C\u628A\u8EAB\u4F53\u638F\u7A7A\u4E86\u3002\u6F14\u51FA\u4E0E\u5F55\u97F3\u90FD\u4F1A\u5927\u6253\u6298\u6263\uFF0C\u9700\u8981\u771F\u6B63\u7684\u4F11\u606F\u3002",
        treatmentHint: "\u5B89\u6392 2\u20134 \u5468\u4F11\u6574\u6216\u4F11\u5047\u5373\u53EF\u6062\u590D",
        mods: { stage: 0.78, vocal: 0.88, progress: 0.6, energyDrift: -1.5, happinessDrift: -1 }
      },
      {
        id: "depression",
        name: "\u6291\u90C1",
        icon: "\u{1F327}\uFE0F",
        chronic: true,
        tone: "bad",
        desc: "\u60C5\u7EEA\u7684\u9ED1\u6D1E\u3002\u5531\u529F\u3001\u7075\u611F\u4E0E\u821E\u53F0\u9B45\u529B\u90FD\u4F1A\u88AB\u62D6\u7D2F\uFF0C\u4E25\u91CD\u65F6\u65E0\u6CD5\u5DE5\u4F5C\u2014\u2014\u5C31\u50CF\u60E0\u7279\u5C3C\xB7\u4F11\u65AF\u987F\u665A\u5E74\u7ECF\u5386\u7684\u90A3\u6837\uFF0C\u9700\u8981\u4E13\u4E1A\u6CBB\u7597\u4E0E\u652F\u6301\u3002",
        treatmentHint: "\u9700\u8981\u5FC3\u7406\u54A8\u8BE2\u6216\u5EB7\u590D\u7597\u517B\uFF0C\u786C\u6491\u4E0D\u4F1A\u597D\u8F6C",
        mods: { vocal: 0.8, writing: 0.8, stage: 0.72, charm: 0.85, progress: 0.55, creativityDrift: -1.2, energyDrift: -0.7, happinessDrift: -1.2, fanGrowth: 0.85 }
      },
      {
        id: "addiction",
        name: "\u836F\u7269\u6210\u763E",
        icon: "\u{1F48A}",
        chronic: true,
        tone: "bad",
        desc: "\u5904\u65B9\u836F\u6216\u8FDD\u7981\u836F\u7269\u5DF2\u7ECF\u5931\u63A7\u3002\u72B6\u6001\u65F6\u597D\u65F6\u574F\uFF0C\u4E11\u95FB\u4E0E\u6F14\u51FA\u53D6\u6D88\u98CE\u9669\u5927\u589E\uFF0C\u957F\u671F\u4E0B\u53BB\u4F1A\u6BC1\u6389\u55D3\u5B50\u4E0E\u4E8B\u4E1A\u3002",
        treatmentHint: "\u5FC5\u987B\u8FDB\u5165\u5EB7\u590D\u4E2D\u5FC3\u6212\u65AD\uFF1B\u8D8A\u62D6\u8D8A\u5371\u9669",
        mods: { vocal: 0.84, stage: 0.8, charm: 0.9, progress: 0.65, energyDrift: -0.9, stressDrift: 0.5, radioRisk: 0.5, fanGrowth: 0.9 }
      },
      {
        id: "alcohol",
        name: "\u9157\u9152",
        icon: "\u{1F943}",
        chronic: true,
        tone: "bad",
        desc: "\u9152\u7CBE\u6210\u4E86\u65E5\u5E38\u3002\u72B6\u6001\u8D77\u4F0F\u4E0D\u5B9A\uFF0C\u9152\u540E\u5931\u6001\u3001\u9152\u9A7E\u88AB\u6355\u7684\u98CE\u9669\u660E\u663E\u4E0A\u5347\u3002",
        treatmentHint: "\u8FDB\u5165\u5EB7\u590D\u4E2D\u5FC3\u6212\u9152\uFF0C\u6216\u957F\u671F\u4F11\u6574\u914D\u5408\u5FC3\u7406\u6CBB\u7597",
        mods: { vocal: 0.9, stage: 0.85, progress: 0.75, energyDrift: -0.5, stressDrift: 0.3, radioRisk: 0.45 }
      },
      {
        id: "vocal_damage",
        name: "\u58F0\u5E26\u53D7\u635F",
        icon: "\u{1FA79}",
        chronic: true,
        tone: "bad",
        desc: "\u58F0\u5E26\u7ED3\u8282\u6216\u51FA\u8840\uFF0C\u9AD8\u97F3\u4E0A\u4E0D\u53BB\u3001\u73B0\u573A\u9891\u9891\u8D70\u97F3\u3002\u7EE7\u7EED\u786C\u5531\u53EA\u4F1A\u66F4\u7CDF\u3002",
        treatmentHint: "\u5C3D\u65E9\u505A\u58F0\u5E26\u624B\u672F\u5E76\u4F11\u517B\uFF1B\u4E5F\u53EF\u957F\u671F\u7981\u58F0\u9759\u517B\uFF08\u5F88\u6162\uFF09",
        mods: { vocal: 0.62, stage: 0.7, progress: 0.7, stressDrift: 0.3 }
      },
      {
        id: "anxiety",
        name: "\u821E\u53F0\u7126\u8651",
        icon: "\u{1F630}",
        chronic: false,
        tone: "bad",
        desc: "\u4E00\u4E0A\u821E\u53F0\u6216\u9762\u5BF9\u955C\u5934\u5C31\u5FC3\u614C\u624B\u6296\uFF0C\u73B0\u573A\u578B\u827A\u4EBA\u5C24\u5176\u81F4\u547D\u3002",
        treatmentHint: "\u5FC3\u7406\u54A8\u8BE2 + \u4F11\u6574\u53EF\u7F13\u89E3",
        mods: { stage: 0.62, charm: 0.9, stressDrift: 0.4 }
      },
      {
        id: "writer_block",
        name: "\u521B\u4F5C\u74F6\u9888",
        icon: "\u270F\uFE0F",
        chronic: false,
        tone: "bad",
        desc: "\u7075\u611F\u67AF\u7AED\uFF0C\u5199\u51FA\u6765\u7684\u4E1C\u897F\u81EA\u5DF1\u90FD\u770B\u4E0D\u4E0A\u3002\u9002\u5408\u4F11\u606F\u3001\u91C7\u98CE\u6216\u627E\u642D\u6863\u3002",
        treatmentHint: "\u4F11\u6574 / \u4F11\u5047 / \u4E0E\u521B\u4F5C\u4F19\u4F34\u5408\u4F5C\u53EF\u6253\u7834",
        mods: { writing: 0.68, progress: 0.85, creativityDrift: -1 }
      },
      {
        id: "insomnia",
        name: "\u5931\u7720",
        icon: "\u{1F319}",
        chronic: false,
        tone: "bad",
        desc: "\u6574\u591C\u7761\u4E0D\u7740\uFF0C\u767D\u5929\u7CBE\u795E\u604D\u60DA\u3001\u60C5\u7EEA\u66B4\u8E81\u3002",
        treatmentHint: "\u964D\u4F4E\u5DE5\u4F5C\u91CF\u3001\u4F11\u6574\u51E0\u5468\u53EF\u6062\u590D",
        mods: { energyDrift: -1.2, stressDrift: 0.5, progress: 0.85, vocal: 0.94 }
      },
      {
        id: "inspired",
        name: "\u7075\u611F\u8FF8\u53D1",
        icon: "\u{1F4A1}",
        chronic: false,
        tone: "good",
        desc: "\u624D\u601D\u6CC9\u6D8C\uFF0C\u5199\u6B4C\u5982\u6709\u795E\u52A9\u3002",
        treatmentHint: "\u8D81\u70ED\u6253\u94C1\uFF0C\u8D76\u7D27\u8FDB\u68DA\uFF01",
        mods: { writing: 1.18, creativityDrift: 1.5, progress: 1.12 }
      },
      {
        id: "in_love",
        name: "\u70ED\u604B\u4E2D",
        icon: "\u{1F49E}",
        chronic: false,
        tone: "good",
        desc: "\u6C89\u6D78\u5728\u751C\u871C\u604B\u60C5\u91CC\uFF0C\u955C\u5934\u524D\u5149\u5F69\u7167\u4EBA\uFF0C\u5199\u60C5\u6B4C\u4E5F\u683C\u5916\u52A8\u4EBA\u3002",
        treatmentHint: "\u987A\u5176\u81EA\u7136\uFF08\u4E5F\u8981\u5C0F\u5FC3\u72D7\u4ED4\uFF09",
        mods: { charm: 1.12, stage: 1.06, writing: 1.06, happinessDrift: 0.6 }
      },
      {
        id: "sober",
        name: "\u91CD\u83B7\u65B0\u751F",
        icon: "\u{1F305}",
        chronic: false,
        tone: "good",
        desc: "\u8D70\u51FA\u9634\u973E\u3001\u91CD\u65B0\u7AD9\u4E0A\u821E\u53F0\u3002\u516C\u4F17\u5E26\u7740\u656C\u610F\u4E0E\u540C\u60C5\u652F\u6301\u4F60\u7684\u56DE\u5F52\uFF0C\u5531\u6B4C\u6BD4\u4EE5\u524D\u66F4\u6709\u529B\u91CF\u3002",
        treatmentHint: "\u5EB7\u590D\u540E\u7684\u5B9D\u8D35\u793C\u7269\uFF0C\u597D\u597D\u73CD\u60DC",
        mods: { vocal: 1.06, stage: 1.08, charm: 1.08, stressDrift: -0.6, fanGrowth: 1.15, progress: 1.05 }
      },
      {
        id: "legend",
        name: "\u4F20\u5947\u5730\u4F4D",
        icon: "\u{1F451}",
        chronic: false,
        tone: "good",
        desc: "\u4F60\u7684\u540D\u5B57\u5DF2\u662F\u4E00\u4E2A\u65F6\u4EE3\u7684\u6CE8\u811A\u3002\u821E\u53F0\u6C14\u573A\u4E0E\u53F7\u53EC\u529B\u65E0\u53EF\u66FF\u4EE3\u3002",
        treatmentHint: "\u4FDD\u6301\u4F53\u9762\uFF0C\u522B\u665A\u8282\u4E0D\u4FDD",
        mods: { stage: 1.1, charm: 1.1, salesMult: 1.05, fanGrowth: 1.05 }
      }
    ];
    CONDITION_MAP = Object.fromEntries(CONDITION_DEFS.map((c) => [c.id, c]));
    TREATMENTS = [
      { id: "rehab", name: "\u5EB7\u590D\u4E2D\u5FC3\u6212\u65AD\u7597\u7A0B", icon: "\u{1F3E5}", target: ["addiction", "alcohol", "depression"], kind: "rehab", weeks: 6, upfrontCostBase: 18e3, weeklyCostBase: 4500, desc: "\u505C\u5DE5 6 \u5468\u8FDB\u5165\u4E13\u4E1A\u5EB7\u590D\u4E2D\u5FC3\uFF1A\u6212\u65AD\u3001\u5FC3\u7406\u6CBB\u7597\u4E0E\u5065\u5EB7\u91CD\u5EFA\u3002\u51FA\u8425\u540E\u72B6\u6001\u5927\u5E45\u6062\u590D\uFF0C\u5E76\u83B7\u5F97\u300C\u91CD\u83B7\u65B0\u751F\u300D\u6B63\u9762\u72B6\u6001\u3002" },
      { id: "therapy", name: "\u5FC3\u7406\u54A8\u8BE2\u7597\u7A0B", icon: "\u{1F6CB}\uFE0F", target: ["depression", "anxiety", "insomnia", "burnout"], kind: "therapy", weeks: 4, upfrontCostBase: 4500, weeklyCostBase: 1200, desc: "\u505C\u5DE5 4 \u5468\u63A5\u53D7\u5B9A\u671F\u5FC3\u7406\u54A8\u8BE2\u4E0E\u4F5C\u606F\u8C03\u6574\uFF0C\u9010\u6B65\u8D70\u51FA\u6291\u90C1\u3001\u7126\u8651\u4E0E\u5931\u7720\u3002" },
      { id: "surgery", name: "\u58F0\u5E26\u624B\u672F + \u7981\u58F0\u4F11\u517B", icon: "\u{1FA7A}", target: ["vocal_damage"], kind: "surgery", weeks: 5, upfrontCostBase: 14e3, weeklyCostBase: 1500, desc: "\u505C\u5DE5 5 \u5468\u624B\u672F\u5E76\u4E25\u683C\u7981\u58F0\u4F11\u517B\uFF0C\u6839\u6CBB\u58F0\u5E26\u53D7\u635F\u3002" },
      { id: "vacation", name: "\u957F\u5047\u7597\u517B", icon: "\u{1F3DD}\uFE0F", target: ["burnout", "insomnia", "anxiety", "writer_block", "depression"], kind: "vacation", weeks: 3, upfrontCostBase: 5e3, weeklyCostBase: 800, desc: "\u505C\u5DE5 3 \u5468\u5F7B\u5E95\u79BB\u5F00\u5DE5\u4F5C\u53BB\u5EA6\u5047\u91C7\u98CE\uFF1A\u5927\u5E45\u6062\u590D\u4F53\u529B\u3001\u7F13\u89E3\u538B\u529B\u4E0E\u7075\u611F\u67AF\u7AED\uFF08\u91CD\u5EA6\u6291\u90C1/\u6210\u763E\u4EC5\u9760\u5EA6\u5047\u65E0\u6548\uFF09\u3002" }
    ];
    TREATMENT_MAP = Object.fromEntries(TREATMENTS.map((t) => [t.id, t]));
  }
});

// src/game/projects.ts
function makeProducers(s, rng) {
  const list = [];
  const order = rng.shuffle(PRODUCER_ARCHETYPES);
  for (let i = 0; i < 8; i++) {
    const arch = order[i % order.length];
    const skill = clamp(arch.skill + (rng.chance(0.25) ? 1 : 0) - (rng.chance(0.2) ? 1 : 0), 1, 5);
    const first = rng.pick(PRODUCER_FIRST);
    const last = rng.pick(PRODUCER_LAST);
    const name = rng.chance(0.22) ? `${rng.pick(["\u9648", "\u6797", "\u5468", "\u674E", "\u9AD8", "\u9EC4"])}${rng.pick(["\u5FD7\u8FDC", "\u4E00\u9E23", "\u5BB6\u9A8F", "\u601D\u806A", "\u4EE5\u7236", "\u5B50\u8C26", "\u5B97\u76DB"])}` : `${first}\xB7${last}`;
    list.push({
      id: `pd${s.seq++}`,
      name,
      title: arch.title,
      skill,
      genres: arch.genres,
      feeMult: round(arch.feeMult * rng.range(0.9, 1.15), 2),
      bio: arch.bio
    });
  }
  return list;
}
function producerMatch(producer, genre) {
  return producer.genres.includes(genre) ? 1 : 0;
}
function producerFee(s, producer, type) {
  const base = type === "single" ? 2600 : type === "ep" ? 6500 : 13e3;
  const scale = dollarScale(s.date.year);
  return Math.round(base * producer.feeMult * (0.7 + producer.skill * 0.12) * scale / 100) * 100;
}
function ghostWriterFee(s, type) {
  const base = type === "single" ? 1500 : type === "ep" ? 3600 : 7e3;
  return Math.round(base * dollarScale(s.date.year) / 100) * 100;
}
function projectWeeks(type, approach, artist) {
  const base = type === "single" ? 2 : type === "ep" ? 4 : 7;
  let w = base + APPROACH_MAP[approach].weekMod;
  if (artist && artist.traits.includes("perfectionist")) w += 1;
  return Math.max(1, w);
}
function projectWeeklyCost(s, type, studioTier, producerSkill, approach) {
  const base = type === "single" ? 1400 : type === "ep" ? 2600 : 4400;
  const studio = STUDIO_TIERS[studioTier] ?? STUDIO_TIERS[0];
  const app = APPROACH_MAP[approach] ?? APPROACH_MAP.standard;
  const scale = dollarScale(s.date.year);
  return Math.round(base * studio.costMult * app.costMod * (0.86 + producerSkill * 0.055) * scale / 50) * 50;
}
function defaultTrackCount(type, rng) {
  const r = rng ?? { int: (a, b) => Math.floor((a + b) / 2) };
  if (type === "single") return 1;
  if (type === "ep") return r.int(4, 6);
  return r.int(9, 12);
}
function imprintMatch(s, artist) {
  if (!artist.imprintId) return false;
  const imp = s.imprints.find((i) => i.id === artist.imprintId);
  if (!imp || imp.isMain) return false;
  return imp.specialties.includes(artist.genre);
}
function imprintNameOf(s, artist) {
  const imp = s.imprints.find((i) => i.id === artist.imprintId);
  return imp ? imp.name : s.label.name;
}
function computeUpfrontCost(s, producer, type, ghost) {
  return producerFee(s, producer, type) + (ghost ? ghostWriterFee(s, type) : 0);
}
function createProject(s, rng, params) {
  const artist = s.artists.find((a) => a.id === params.artistId);
  if (!artist) return { ok: false, error: "\u627E\u4E0D\u5230\u8BE5\u827A\u4EBA" };
  if (artist.contract.type === "management") return { ok: false, error: "\u7ECF\u7EAA\u7EA6\u827A\u4EBA\u6CA1\u6709\u5531\u7247\u53D1\u884C\u6743\uFF0C\u65E0\u6CD5\u5F00\u542F\u97F3\u4E50\u4F01\u5212\u3002\u53EF\u5148\u4E3A\u5176\u52A0\u7B7E\u5531\u7247\u7EA6\u3002" };
  if (s.projects.some((p) => p.artistId === artist.id && p.status === "recording" && !p.paused)) {
    return { ok: false, error: "\u8BE5\u827A\u4EBA\u5DF2\u6709\u4E00\u4E2A\u6B63\u5728\u5F55\u5236\u7684\u4F01\u5212\uFF0C\u8BF7\u5148\u5B8C\u6210\u6216\u6682\u505C\u5B83\u3002" };
  }
  const producer = s.producers.find((p) => p.id === params.producerId);
  if (!producer) return { ok: false, error: "\u627E\u4E0D\u5230\u8BE5\u5236\u4F5C\u4EBA" };
  const theme = THEME_MAP[params.theme] ?? THEMES[0];
  const type = params.type;
  const variant = params.variant;
  if (variant === "remix" && s.date.year < 1980) return { ok: false, error: "\u6DF7\u97F3\u4E13\u8F91\uFF08The Remixes\uFF09\u4ECE 1980 \u5E74\u524D\u540E\u624D\u5F00\u59CB\u51FA\u73B0\uFF0C\u5F53\u524D\u5E74\u4EFD\u5C1A\u65E9\u3002" };
  if (variant === "live" && s.date.year < 1955) return { ok: false, error: "\u73B0\u573A\u4E13\u8F91\u4ECE 1950 \u5E74\u4EE3\u4E2D\u671F\u624D\u5F00\u59CB\u666E\u53CA\uFF0C\u5F53\u524D\u5E74\u4EFD\u5C1A\u65E9\u3002" };
  const genre = params.genre ?? artist.genre;
  const upfront = computeUpfrontCost(s, producer, type, params.ghostWriter);
  if (s.label.cash < upfront) return { ok: false, error: `\u73B0\u91D1\u4E0D\u8DB3\uFF1A\u9700\u8981\u652F\u4ED8\u5236\u4F5C\u4EBA/\u9884\u4ED8\u8D39 $${upfront.toLocaleString()}\u3002` };
  s.label.cash -= upfront;
  s.label.totalCosts += upfront;
  const lang = params.lang ?? (/[\u4e00-\u9fff]/.test(s.label.name) || rng.chance(0.12) ? "zh" : "en");
  const usedTitles = /* @__PURE__ */ new Set([...s.releases.map((r) => r.title), ...s.projects.map((p) => p.title)]);
  let title = params.title?.trim();
  if (!title) {
    if (variant === "live") title = `${artist.name} Live \u73B0\u573A\u4E13\u8F91`;
    else if (variant === "remix") title = `${genAlbumTitle(rng, { used: usedTitles, lang, artistName: artist.name })} (The Remixes)`;
    else title = type === "single" ? genSongTitle(rng, { used: usedTitles, lang, genre }) : genAlbumTitle(rng, { used: usedTitles, lang, artistName: artist.name });
  }
  const trackCount = type === "single" ? 1 : variant === "live" ? clamp(params.trackCount ?? 10, 6, 14) : variant === "remix" ? clamp(params.trackCount ?? 8, 5, 12) : clamp(params.trackCount ?? defaultTrackCount(type, rng), type === "ep" ? 3 : 6, type === "ep" ? 8 : 16);
  let weeksTotal = projectWeeks(type, params.approach, artist);
  if (variant) weeksTotal = Math.max(3, Math.round(weeksTotal * 0.75));
  let weeklyCost = projectWeeklyCost(s, type, params.studioTier, producer.skill, params.approach);
  const explicitPlan = params.explicitPlan ?? "clean";
  if (explicitPlan === "both") weeklyCost = Math.round(weeklyCost * 1.12);
  const energyDrain = type === "single" ? 5 : type === "ep" ? 8 : 11;
  const autoRelease = params.autoRelease ?? false;
  const project = {
    id: `pr${s.seq++}`,
    artistId: artist.id,
    title,
    type,
    variant,
    genre,
    theme: theme.name,
    cover: params.cover ?? randomCover(rng),
    status: "recording",
    createdAbsWeek: s.date.absWeek,
    createdYear: s.date.year,
    weeksTotal,
    weeksLeft: weeksTotal,
    progress: 0,
    producerId: producer.id,
    studioTier: clamp(params.studioTier, 0, 2),
    ghostWriter: params.ghostWriter,
    approach: params.approach,
    explicitPlan,
    cohesion: void 0,
    funnel: 0,
    weeklyCost,
    totalCost: upfront,
    energyDrain,
    notes: [{
      absWeek: s.date.absWeek,
      year: s.date.year,
      week: s.date.week,
      text: `\u4F01\u5212\u542F\u52A8\uFF1A${artist.name} \u643A\u624B\u5236\u4F5C\u4EBA ${producer.name}\uFF08${producer.title}\uFF09\uFF0C\u5728\u300C${STUDIO_TIERS[clamp(params.studioTier, 0, 2)].name}\u300D\u5F00\u59CB\u5F55\u5236${variant === "live" ? "\u73B0\u573A\u4E13\u8F91\uFF08Live\uFF09" : variant === "remix" ? "\u6DF7\u97F3\u4E13\u8F91\uFF08Remix\uFF09" : `${theme.holiday ? "\u8282\u65E5\u4E3B\u9898" : `\u300C${theme.name}\u300D\u4E3B\u9898`}\u7684${type === "single" ? "\u5355\u66F2" : type === "ep" ? "EP" : "\u4E13\u8F91"}`}\u3002`
    }],
    trackCount,
    tracks: [],
    mastered: false,
    preHype: 0,
    autoRelease,
    preSinglesReleased: 0,
    tempoLabel: "",
    moodLabel: ""
  };
  artist.creativity = clamp(artist.creativity - 12, 0, 100);
  s.projects.push(project);
  return { ok: true, project };
}
function fallbackProducer(project) {
  return { id: project.producerId, name: "\u5236\u4F5C\u4EBA", title: "", skill: 2, genres: [], feeMult: 1, bio: "" };
}
function evaluateSpark(rng, project, artist, producer, genre) {
  const existingGenres = new Set(project.tracks.map((t) => t.genre ?? project.genre));
  const isNewGenre = project.tracks.length > 0 && !existingGenres.has(genre);
  const hasOtherGenre = [...existingGenres].some((g) => g !== genre);
  const isOtherProducer = producer.id !== project.producerId;
  const match = producerMatch(producer, genre) > 0;
  const aff = artist.affinity[genre] ?? 55;
  const theme = THEME_MAP[project.theme];
  const synergy = !!theme?.synergy?.includes(genre);
  let score = (aff - 58) / 70 + (match ? 0.42 : -0.28) + (artist.creativity - 50) / 260 + (synergy ? 0.18 : 0);
  if (isNewGenre) score += 0.26;
  if (isOtherProducer) score += match ? 0.16 : -0.08;
  if (artist.kind === "band" && match) score += 0.08;
  if (project.approach === "experimental") score += 0.1;
  score += rng.range(-0.42, 0.5);
  let tier = 0;
  if (score >= 0.95) tier = 3;
  else if (score >= 0.55) tier = 2;
  else if (score >= 0.15) tier = 1;
  else if (score < -0.2) tier = -1;
  const bonus = tier === 3 ? { q: 7, h: 6 } : tier === 2 ? { q: 4, h: 3 } : tier === 1 ? { q: 2, h: 1 } : tier === -1 ? { q: -3, h: -2 } : { q: 0, h: 0 };
  const gName = GENRE_MAP[genre]?.name ?? genre;
  const crossGenre = isNewGenre && hasOtherGenre;
  let label;
  let note;
  if (tier === 3) {
    label = crossGenre && isOtherProducer && match ? `${gName}\xD7${producer.title} \u8DE8\u754C\u795E\u7EA7\u706B\u82B1` : crossGenre ? `${gName} \u8DE8\u6D41\u6D3E\u795E\u7EA7\u706B\u82B1` : isOtherProducer && match ? `${producer.name}\xD7${gName} \u5236\u4F5C\u4EBA\u795E\u7EA7\u706B\u82B1` : synergy ? `\u300C${project.theme}\u300D\xD7${gName} \u7075\u611F\u795E\u7EA7\u706B\u82B1` : `${gName} \u795E\u7EA7\u706B\u82B1`;
    note = `\u{1F31F} \u795E\u7EA7\u706B\u82B1\uFF01${artist.name} \u4E0E\u5236\u4F5C\u4EBA ${producer.name}\uFF08${producer.title}\uFF09\u5728${gName}\u91CC\u649E\u51FA\u4E86\u610F\u60F3\u4E0D\u5230\u7684\u5316\u5B66\u53CD\u5E94\uFF08\u8D28\u91CF +7 / \u6293\u8033 +6\uFF09\u3002`;
  } else if (tier === 2) {
    label = crossGenre && isOtherProducer && match ? `${gName}\xD7${producer.title} \u8DE8\u754C\u706B\u82B1` : crossGenre ? `${gName} \u8DE8\u6D41\u6D3E\u706B\u82B1` : isOtherProducer && match ? `${producer.name}\xD7${gName} \u5236\u4F5C\u4EBA\u706B\u82B1` : synergy ? `\u300C${project.theme}\u300D\xD7${gName} \u7075\u611F\u706B\u82B1` : `${gName} \u4EAE\u773C\u706B\u82B1`;
    note = `\u2728 \u4EAE\u773C\u706B\u82B1\uFF1A${gName}${isOtherProducer ? ` \u4E0E\u5236\u4F5C\u4EBA ${producer.name} \u7684\u78B0\u649E` : ""}\u64E6\u51FA\u4E86\u4EAE\u773C\u7684\u7075\u611F\uFF08\u8D28\u91CF +4 / \u6293\u8033 +3\uFF09\u3002`;
  } else if (tier === 1) {
    label = crossGenre ? `${gName} \u8DE8\u6D41\u6D3E\u706B\u82B1` : isOtherProducer ? `${producer.name} \u78B0\u649E\u706B\u82B1` : synergy ? "\u4E3B\u9898\u7075\u611F\u706B\u82B1" : "\u4E0D\u9519\u706B\u82B1";
    note = "\u{1F3B6} \u4E0D\u9519\u706B\u82B1\uFF1A\u5F55\u5236\u8FC7\u7A0B\u987A\u624B\uFF0C\u6210\u54C1\u6BD4\u9884\u671F\u66F4\u6709\u706B\u82B1\uFF08\u8D28\u91CF +2 / \u6293\u8033 +1\uFF09\u3002";
  } else if (tier === -1) {
    label = "\u6C34\u571F\u4E0D\u670D";
    note = `\u{1F616} \u6C34\u571F\u4E0D\u670D\uFF1A${gName}\u4E0E ${artist.name} \u7684\u6C14\u8D28\u4E0D\u592A\u5408\u62CD${isOtherProducer ? `\uFF0C\u548C\u65B0\u5236\u4F5C\u4EBA ${producer.name} \u4E5F\u6CA1\u78E8\u5408\u597D` : ""}\uFF08\u8D28\u91CF -3 / \u6293\u8033 -2\uFF09\u3002`;
  } else {
    label = "\u5E73\u7A33\u5B8C\u6210";
    note = "\u4E2D\u89C4\u4E2D\u77E9\u7684\u4E00\u6B21\u5F55\u5236\uFF0C\u6CA1\u6709\u7279\u522B\u60CA\u559C\u4E5F\u6CA1\u6709\u5931\u8BEF\u3002";
  }
  return { tier, label, q: bonus.q, h: bonus.h, note };
}
function trackBase(s, project, artist, producer, genre) {
  const producerSkill = producer.skill ?? 2;
  const match = producerMatch(producer, genre);
  const theme = THEME_MAP[project.theme] ?? THEMES[0];
  const app = APPROACH_MAP[project.approach] ?? APPROACH_MAP.standard;
  const studioMod = STUDIO_TIERS[project.studioTier]?.qualityMod ?? 0;
  const synergy = theme.synergy.includes(genre) ? 4 : -2;
  const aff = artist.affinity[genre] ?? 55;
  const affIdx = 0.75 + 0.25 * (aff / 100);
  const ghost = project.ghostWriter ? 16 : 0;
  const talent = 0.45 * (artist.stats.writing + ghost) * affIdx + 0.35 * artist.stats.vocal * affIdx + 0.2 * artist.stats.stage;
  const q = 32 + (talent - 50) * 0.52 + (aff - 80) * 0.24 + 3 + producerSkill * 2.1 * (match ? 1.3 : 0.55) + studioMod + app.qualityMod + synergy + (imprintMatch(s, artist) ? 4 : 0) + (hasTrait(artist, "perfectionist") ? 5 : 0) + (hasTrait(artist, "bandsoul") && artist.kind === "band" ? 5 : 0) + artist.creativity * 0.07;
  const hookTalent = 0.42 * artist.stats.charm + 0.3 * artist.stats.vocal + 0.18 * artist.stats.stage + 0.1 * (artist.stats.writing + ghost);
  const h = 30 + (hookTalent - 50) * 0.5 + 2 + producerSkill * 1.5 * (match ? 1.25 : 0.55) + artist.creativity * 0.05 + (theme.synergy.includes(genre) ? 2 : -2) + (genre === "pop" || genre === "hiphop" || genre === "disco" || genre === "edm" ? 4 : 0) + (project.approach === "polish" ? 2 : 0);
  return { q, h };
}
function rollProjectTrack(s, rng, project, artist, opts) {
  const { genre, producer } = opts;
  const app = APPROACH_MAP[project.approach] ?? APPROACH_MAP.standard;
  const base = trackBase(s, project, artist, producer, genre);
  const lang = /[\u4e00-\u9fff]/.test(project.title) || /[\u4e00-\u9fff]/.test(artist.name) ? "zh" : "en";
  const used = /* @__PURE__ */ new Set([...s.releases.map((r) => r.title), ...project.tracks.map((t) => t.title)]);
  if (project.type === "single") used.add(project.title);
  let q = base.q + rng.gauss() * app.variance * 0.62 + (project.approach === "experimental" ? rng.range(-8, 9) : 0);
  let h = base.h + rng.gauss() * app.variance * 0.58 + (project.approach === "experimental" ? rng.range(-6, 7) : 0);
  if (opts.isTitle) {
    q += 2;
    h += 2;
  }
  if (rng.chance(0.12)) {
    q += rng.range(5, 10);
    h += rng.range(2, 6);
  }
  let spark = null;
  if (opts.allowSpark !== false) {
    spark = evaluateSpark(rng, project, artist, producer, genre);
    q += spark.q;
    h += spark.h;
  }
  const quality = Math.round(clamp(q, 12, 99));
  const hook = Math.round(clamp(h, 12, 99));
  const hl = [];
  if (quality >= base.q + 5) hl.push("\u8BCD\u66F2\u4E0E\u6F14\u7ECE\u90FD\u683C\u5916\u52A8\u4EBA");
  else if (quality <= base.q - 5) hl.push("\u7565\u663E\u5E73\u5EB8\uFF0C\u50CF\u662F\u51D1\u6570\u7684\u66F2\u76EE");
  if (hook >= base.h + 6) hl.push("\u526F\u6B4C\u94A9\u5B50\u6781\u5F3A\uFF0C\u5929\u751F\u6709\u6253\u5355\u76F8");
  else if (hook <= base.h - 6) hl.push("\u65CB\u5F8B\u504F\u5E73\uFF0C\u4E0D\u50CF\u662F\u80FD\u6253\u5355\u7684\u6B4C");
  if (quality >= 82) hl.push("\u6709\u671B\u6210\u4E3A\u4E50\u8BC4\u4EBA\u53E3\u4E2D\u7684\u4EE3\u8868\u4F5C");
  if (hook >= 86) hl.push("\u5177\u5907\u5237\u5C4F\u6F5C\u8D28");
  if (hl.length === 0) hl.push(rng.pick(["\u5B8C\u6210\u5EA6\u4E0D\u9519\u7684\u4E00\u9996", "\u7ED3\u6784\u5DE5\u6574\u3001\u6F14\u7ECE\u624E\u5B9E", "\u4E2D\u89C4\u4E2D\u77E9\uFF0C\u653E\u5728\u4E13\u8F91\u91CC\u5F88\u8212\u670D", "\u6709\u70B9\u5C0F\u4EAE\u70B9\uFF0C\u503C\u5F97\u591A\u542C\u51E0\u904D"]));
  const isTitle = !!opts.isTitle && project.type !== "single";
  const title = opts.title?.trim() || (isTitle ? project.title : genSongTitle(rng, { used, lang, genre }));
  const track = {
    id: `tk${s.seq++}`,
    title,
    trackNo: project.tracks.length + 1,
    quality,
    hook,
    durationSec: rng.int(148, 285),
    note: hl.join("\uFF0C") + "\u3002" + (spark ? " " + spark.note : ""),
    genre,
    producerId: producer.id,
    producerName: producer.name,
    spark: spark?.label,
    sparkTier: spark?.tier,
    sparkNote: spark?.note,
    addedAbsWeek: s.date.absWeek
  };
  return { track, spark };
}
function finalizeProject(s, project, artist, rng) {
  const producer = s.producers.find((p) => p.id === project.producerId);
  const producerSkill = producer?.skill ?? 2;
  const match = producer ? producerMatch(producer, project.genre) : 0;
  const theme = THEME_MAP[project.theme] ?? THEMES[0];
  const app = APPROACH_MAP[project.approach] ?? APPROACH_MAP.standard;
  const synergy = theme.synergy.includes(project.genre) ? 1 : 0;
  const prod = producer ?? fallbackProducer(project);
  let cohesion = 74 + producerSkill * 2 + (match ? 5 : -3) + project.studioTier * 2 + (synergy ? 8 : -5) + (project.approach === "polish" ? 6 : project.approach === "experimental" ? -5 : project.approach === "rush" ? -4 : 0) + (imprintMatch(s, artist) ? 3 : 0) + rng.range(-5, 5);
  if (theme.holiday) cohesion += 3;
  const baseMain = trackBase(s, project, artist, prod, project.genre);
  const baseQuality = baseMain.q;
  const baseHook = baseMain.h;
  const preTracks = [...project.tracks];
  const tracks = [];
  project.tracks = tracks;
  const allowVariety = project.type !== "single" && !project.variant && project.trackCount >= 5;
  const year = s.date.year;
  const candidateGenres = availableGenres(year).map((g) => g.id).filter((g) => g !== project.genre);
  const weightForGenre = (g) => {
    const a = artist.affinity[g] ?? 38;
    let w = Math.max(0.05, (a - 30) / 55);
    if (producer && producerMatch(producer, g)) w += 0.6;
    if (theme.synergy.includes(g)) w += 0.35;
    w += Math.max(0, genreFit(g, year) - 0.7) * 0.6;
    return w;
  };
  const varietyChance = project.approach === "experimental" ? 0.6 : project.approach === "standard" ? 0.36 : 0.28;
  for (let i = 0; i < project.trackCount; i++) {
    const isTitle = i === 0 && project.type !== "single";
    let g = project.genre;
    if (allowVariety && !isTitle && candidateGenres.length > 0 && rng.chance(varietyChance)) {
      const usedG = new Set(tracks.map((t) => t.genre ?? project.genre));
      const fresh = candidateGenres.filter((cg) => !usedG.has(cg));
      const pool = fresh.length > 0 ? fresh : candidateGenres;
      g = rng.weighted(pool.map((cg) => ({ value: cg, weight: weightForGenre(cg) })));
    }
    const { track } = rollProjectTrack(s, rng, project, artist, { genre: g, producer: prod, isTitle, title: isTitle ? project.title : void 0 });
    tracks.push(track);
    if (tracks.length >= 48) break;
  }
  const allTracks = [...tracks, ...preTracks];
  allTracks.forEach((t, i) => {
    t.trackNo = i + 1;
  });
  project.tracks = allTracks;
  const distinctGenres = new Set(allTracks.map((t) => t.genre ?? project.genre));
  if (distinctGenres.size >= 2) {
    if (project.approach === "experimental") cohesion += 2;
    else cohesion -= Math.min(8, (distinctGenres.size - 1) * 3);
    if (artist.creativity >= 70) cohesion += 2;
  }
  cohesion = clamp(Math.round(cohesion), 30, 98);
  project.cohesion = cohesion;
  project.status = "finished";
  project.finishedAbsWeek = s.date.absWeek;
  project.weeksLeft = 0;
  project.progress = 100;
  project.trackCount = allTracks.length;
  project.energyDrain = 0;
  const extra = project.approach === "experimental" ? "\u6574\u5F20\u4F5C\u54C1\u7684\u5B9E\u9A8C\u8272\u5F69\u6D53\u70C8\uFF0C\u8BC4\u4EF7\u6050\u6015\u4F1A\u4E24\u6781\u5206\u5316\u3002" : project.approach === "polish" ? "\u53CD\u590D\u6253\u78E8\u7684\u6210\u679C\u6E05\u6670\u53EF\u95FB\u3002" : "";
  const genreNote = distinctGenres.size > 1 ? ` \u6536\u5F55 ${distinctGenres.size} \u79CD\u66F2\u98CE\uFF08${[...distinctGenres].map((g) => GENRE_MAP[g]?.name ?? g).join("\u3001")}\uFF09\uFF0C\u591A\u9762\u6027\u8BA9\u4E0D\u540C\u5E02\u573A\u7684\u542C\u4F17\u5404\u6709\u6240\u7231\u3002` : "";
  project.notes.push({
    absWeek: s.date.absWeek,
    year: s.date.year,
    week: s.date.week,
    text: `\u5F55\u5236\u5B8C\u6210\uFF01\u5171 ${allTracks.length} \u9996\u66F2\u76EE${preTracks.length ? `\uFF08\u542B\u5F55\u5236\u671F\u95F4\u6536\u6B4C ${preTracks.length} \u9996\uFF09` : ""}\uFF0C\u6574\u4F53\u6027 ${cohesion}\u3002${extra}${genreNote}`
  });
  const exLv = project.explicitPlan ?? "clean";
  const hardG = ["hiphop", "punk", "metal", "rock", "rnb", "grunge"].includes(project.genre);
  if (exLv === "explicit" && hardG) {
    for (const t of tracks) {
      t.quality = Math.round(clamp(t.quality + 2, 10, 99));
      t.hook = Math.round(clamp(t.hook + 1, 10, 99));
    }
  }
  if (exLv === "clean" && hardG) {
    for (const t of tracks) t.quality = Math.round(clamp(t.quality - 1, 10, 99));
  }
  if (exLv === "both") {
    for (const t of tracks) t.hook = Math.round(clamp(t.hook + 1, 10, 99));
  }
  const prefThemes = artist.prefs?.themes ?? [];
  const likesTheme = prefThemes.includes(project.theme);
  const likesGenre = (artist.affinity[project.genre] ?? 60) >= 78 || project.genre === artist.genre;
  const artistic = artist.prefs?.artistic ?? 45;
  let prefNote = "";
  if (likesTheme) {
    for (const t of tracks) {
      t.quality = Math.round(clamp(t.quality + 3, 10, 99));
      t.hook = Math.round(clamp(t.hook + 2, 10, 99));
    }
    artist.happiness = clamp(artist.happiness + 4, 0, 100);
    artist.loyalty = clamp(artist.loyalty + 1.5, 0, 100);
    artist.publicRep = clamp((artist.publicRep ?? 55) + 0.4, 0, 100);
    prefNote = `\u8FD9\u662F${artist.name}\u771F\u5FC3\u60F3\u505A\u7684\u300C${project.theme}\u300D\u4E3B\u9898\uFF1A\u4F5C\u54C1\u8D28\u91CF +3\u3001\u6293\u8033\u5EA6 +2\uFF0C\u827A\u4EBA\u5FEB\u4E50\u4E0E\u53E3\u7891\u4E0A\u5347\uFF08\u505A\u81EA\u5DF1\u7684\u4F5C\u54C1\u53E3\u7891\u66F4\u597D\uFF0C\u5546\u4E1A\u7206\u53D1\u672A\u5FC5\u6700\u731B\uFF09\u3002`;
  } else if (artistic >= 62) {
    artist.happiness = clamp(artist.happiness - 3, 0, 100);
    artist.loyalty = clamp(artist.loyalty - 1, 0, 100);
    prefNote = `${artist.name}\u5BF9\u300C${project.theme}\u300D\u4E3B\u9898\u5E76\u4E0D\u611F\u5192\uFF08\u827A\u672F\u503E\u5411\u9AD8\uFF09\uFF0C\u5F3A\u884C\u5B89\u6392\u8BA9 TA \u6709\u4E9B\u62B5\u89E6\uFF1A\u5FEB\u4E50 -3\u3002`;
  }
  if (likesGenre && project.approach !== "rush") {
    for (const t of tracks) t.quality = Math.round(clamp(t.quality + 1, 10, 99));
  }
  if (artist.prefs && !artist.prefs.explicitOK && exLv === "explicit") {
    artist.happiness = clamp(artist.happiness - 4, 0, 100);
    for (const t of tracks) t.quality = Math.round(clamp(t.quality - 1, 10, 99));
    prefNote += " TA \u5BF9\u810F\u6807\u7248\u6B4C\u8BCD\u5F88\u6297\u62D2\uFF08\u5FEB\u4E50 -4\uFF09\u3002";
  } else if (artist.prefs?.explicitOK && exLv === "explicit") {
    artist.happiness = clamp(artist.happiness + 1.5, 0, 100);
  }
  if (project.ghostWriter) {
    artist.happiness = clamp(artist.happiness - 3, 0, 100);
    artist.loyalty = clamp(artist.loyalty - 1.5, 0, 100);
  }
  let mfg = artist.manufactured ?? 0;
  if (project.ghostWriter) mfg += 9 + (artist.stats.writing < 48 ? 6 : 0) + (artist.prefs && !likesTheme ? 2 : 0);
  else mfg = Math.max(0, mfg - 1.2);
  if (!project.ghostWriter && artist.stats.writing < 42 && producerSkill >= 4 && project.studioTier === 2) mfg += 3;
  if (project.ghostWriter) prefNote += " \u4F9D\u8D56\u67AA\u624B\u5199\u6B4C\u63A8\u9AD8\u4E86\u5305\u88C5\u4F9D\u8D56\u5EA6\uFF0C\u8FC7\u9AD8\u65F6\u53EF\u80FD\u88AB\u5A92\u4F53\u7206\u6599\u4EBA\u8BBE\u9020\u5047\uFF08\u9732\u9985\u4E11\u95FB\uFF09\u3002";
  if (prefNote) project.notes.push({ absWeek: s.date.absWeek, year: s.date.year, week: s.date.week, text: `\u4F01\u5212\u590D\u76D8\uFF1A${prefNote}` });
  artist.manufactured = clamp(Math.round(mfg * 10) / 10, 0, 100);
}
function unsingledTracks(s, project) {
  return project.tracks.filter((t) => {
    if (t.singleReleaseId) return false;
    const rel = s.releases.find((r) => r.id === t.singleReleaseId);
    return !rel;
  });
}
function addTrackCost(s, project, producer) {
  const studio = STUDIO_TIERS[clamp(project.studioTier, 0, 2)] ?? STUDIO_TIERS[0];
  const scale = dollarScale(s.date.year);
  return Math.round(1700 * studio.costMult * (0.7 + producer.skill * 0.14) * producer.feeMult * scale / 50) * 50;
}
function collectableSingles(s, project) {
  const used = /* @__PURE__ */ new Set();
  for (const p of s.projects) for (const t of p.tracks) if (t.fromReleaseId) used.add(t.fromReleaseId);
  return s.releases.filter((r) => {
    if (r.kind !== "single" || !r.launched || r.artistId !== project.artistId) return false;
    if (used.has(r.id) || r.projectId === project.id) return false;
    const src = s.projects.find((p) => p.id === r.projectId);
    return !!src && src.type === "single";
  }).sort((a, b) => b.releaseAbsWeek - a.releaseAbsWeek);
}
function addTrackGuard(s, project, maxTracks) {
  if (project.type === "single") return "\u5355\u66F2\u4F01\u5212\u53EA\u6709\u4E00\u9996\u6B4C\uFF1B\u6536\u6B4C/\u52A0\u5F55\u9002\u7528\u4E8E\u4E13\u8F91\u4E0E EP \u4F01\u5212";
  if (project.variant) return "\u73B0\u573A\u4E13\u8F91 / \u6DF7\u97F3\u4E13\u8F91\u4E0D\u652F\u6301\u989D\u5916\u6536\u6B4C";
  if (project.releaseId) return "\u4E13\u8F91\u5DF2\u7ECF\u53D1\u884C\uFF0C\u4E0D\u80FD\u518D\u6539\u52A8\u66F2\u76EE";
  if (project.status !== "recording" && project.status !== "finished") return "\u53EA\u6709\u5F55\u5236\u4E2D\u6216\u5DF2\u5B8C\u6210\u4F46\u5C1A\u672A\u53D1\u884C\u7684\u4F01\u5212\u53EF\u4EE5\u6536\u6B4C";
  if (project.tracks.length >= maxTracks) return `${project.type === "ep" ? "EP" : "\u4E13\u8F91"}\u6700\u591A\u6536\u5F55 ${maxTracks} \u9996\u6B4C`;
  return null;
}
function addTrackToProject(s, rng, projectId, opts) {
  const project = s.projects.find((p) => p.id === projectId);
  if (!project) return { ok: false, error: "\u627E\u4E0D\u5230\u4F01\u5212" };
  const maxTracks = project.type === "ep" ? 8 : 16;
  const guard = addTrackGuard(s, project, maxTracks);
  if (guard) return { ok: false, error: guard };
  const artist = s.artists.find((a) => a.id === project.artistId);
  if (!artist) return { ok: false, error: "\u627E\u4E0D\u5230\u827A\u4EBA" };
  if (!genreAvailable(opts.genre, s.date.year)) return { ok: false, error: `\u300C${GENRE_MAP[opts.genre]?.name ?? opts.genre}\u300D\u5728 ${s.date.year} \u5E74\u5C1A\u672A\u51FA\u73B0` };
  const producer = (opts.producerId ? s.producers.find((p) => p.id === opts.producerId) : void 0) ?? s.producers.find((p) => p.id === project.producerId) ?? s.producers[0];
  if (!producer) return { ok: false, error: "\u627E\u4E0D\u5230\u5236\u4F5C\u4EBA" };
  const cost = addTrackCost(s, project, producer);
  if (s.label.cash < cost) return { ok: false, error: `\u73B0\u91D1\u4E0D\u8DB3\uFF1A\u52A0\u5F55\u4E00\u9996\u9700\u8981 $${cost.toLocaleString()}` };
  s.label.cash -= cost;
  s.label.totalCosts += cost;
  project.totalCost += cost;
  const prevGenres = new Set(project.tracks.map((t) => t.genre ?? project.genre));
  const wasEmpty = project.tracks.length === 0;
  const { track, spark } = rollProjectTrack(s, rng, project, artist, { genre: opts.genre, producer, title: opts.title });
  project.tracks.push(track);
  if (project.status === "finished") project.trackCount = project.tracks.length;
  const isNewGenre = !wasEmpty && !prevGenres.has(opts.genre);
  if (!wasEmpty) {
    project.cohesion = clamp(Math.round((project.cohesion ?? 74) + (spark && spark.tier >= 2 ? 1 : spark && spark.tier === -1 ? -2 : 0) + (isNewGenre ? 1 : 0)), 30, 98);
  }
  artist.energy = clamp(artist.energy - 4, 0, 100);
  artist.stress = clamp(artist.stress + 1.5, 0, 100);
  project.notes.push({
    absWeek: s.date.absWeek,
    year: s.date.year,
    week: s.date.week,
    text: `\u{1F3BC} \u6536\u6B4C\uFF1A${GENRE_MAP[opts.genre]?.name ?? opts.genre}\u65B0\u66F2\u300A${track.title}\u300B\uFF08\u5236\u4F5C\u4EBA ${producer.name}${producer.id !== project.producerId ? "\uFF0C\u7279\u9080\u4E0D\u540C\u5236\u4F5C\u4EBA" : ""}\uFF09\u52A0\u5165\u4F01\u5212\u2014\u2014${spark ? `${spark.label}\uFF1A${spark.note}` : ""}\uFF08\u8D28 ${track.quality} / \u94A9 ${track.hook}\uFF0C\u82B1\u8D39 $${cost.toLocaleString()}\uFF09`
  });
  if (project.notes.length > 60) project.notes.shift();
  return { ok: true, track, cost, spark };
}
function collectTrackToProject(s, projectId, releaseId) {
  const project = s.projects.find((p) => p.id === projectId);
  if (!project) return { ok: false, error: "\u627E\u4E0D\u5230\u4F01\u5212" };
  const maxTracks = project.type === "ep" ? 8 : 16;
  const guard = addTrackGuard(s, project, maxTracks);
  if (guard) return { ok: false, error: guard };
  const srcRel = s.releases.find((r) => r.id === releaseId);
  if (!srcRel || srcRel.kind !== "single" || !srcRel.launched) return { ok: false, error: "\u53EA\u80FD\u6536\u5165\u5DF2\u7ECF\u53D1\u884C\u7684\u72EC\u7ACB\u5355\u66F2" };
  const srcProj = s.projects.find((p) => p.id === srcRel.projectId);
  if (!srcProj || srcProj.type !== "single" || srcProj.id === project.id) return { ok: false, error: "\u53EA\u80FD\u6536\u5165\u7531\u72EC\u7ACB\u5355\u66F2\u4F01\u5212\u53D1\u884C\u7684\u5355\u66F2" };
  if (srcRel.artistId !== project.artistId) return { ok: false, error: "\u53EA\u80FD\u6536\u5165\u540C\u4E00\u827A\u4EBA\u7684\u5355\u66F2" };
  if (s.projects.some((p) => p.tracks.some((t) => t.fromReleaseId === releaseId))) return { ok: false, error: "\u8FD9\u9996\u5355\u66F2\u5DF2\u7ECF\u6536\u8FDB\u5176\u4ED6\u4E13\u8F91\u4E86" };
  const srcTrack = srcProj.tracks.find((t) => t.id === srcRel.trackIds[0]) ?? srcProj.tracks[0];
  if (!srcTrack) return { ok: false, error: "\u627E\u4E0D\u5230\u5355\u66F2\u66F2\u76EE" };
  const scale = dollarScale(s.date.year);
  const cost = Math.round(450 * scale / 50) * 50;
  if (s.label.cash < cost) return { ok: false, error: `\u73B0\u91D1\u4E0D\u8DB3\uFF1A\u6536\u5F55\u65E7\u4F5C\u9700\u8981 $${cost.toLocaleString()}` };
  s.label.cash -= cost;
  s.label.totalCosts += cost;
  project.totalCost += cost;
  const producer = s.producers.find((p) => p.id === srcProj.producerId);
  const g = srcTrack.genre ?? srcProj.genre;
  const newTrack = {
    id: `tk${s.seq++}`,
    title: srcTrack.title,
    trackNo: project.tracks.length + 1,
    quality: srcTrack.quality,
    hook: srcTrack.hook,
    durationSec: srcTrack.durationSec,
    note: `${srcTrack.note}\uFF08\u539F\u4E3A ${srcRel.releaseYear} \u5E74\u72EC\u7ACB\u5355\u66F2\uFF0C\u73B0\u6536\u8FDB\u672C\u4E13\u8F91\uFF09`,
    genre: g,
    producerId: srcProj.producerId,
    producerName: producer?.name ?? srcTrack.producerName ?? "\u2014",
    spark: "\u65E7\u4F5C\u65B0\u6536",
    sparkTier: 0,
    sparkNote: `\u628A ${srcRel.releaseYear} \u5E74\u53D1\u884C\u7684\u72EC\u7ACB\u5355\u66F2\u300A${srcRel.title}\u300B\u6536\u8FDB\u4E13\u8F91\uFF0C\u81EA\u5E26\u8BA4\u77E5\u5EA6\u3002`,
    fromReleaseId: releaseId,
    addedAbsWeek: s.date.absWeek
  };
  project.tracks.push(newTrack);
  if (project.status === "finished") project.trackCount = project.tracks.length;
  if (project.tracks.length > 1) project.cohesion = clamp(Math.round((project.cohesion ?? 74) - 1), 30, 98);
  project.notes.push({
    absWeek: s.date.absWeek,
    year: s.date.year,
    week: s.date.week,
    text: `\u{1F4FC} \u6536\u5F55\u65E7\u4F5C\uFF1A${srcRel.releaseYear} \u5E74\u53D1\u884C\u7684\u72EC\u7ACB\u5355\u66F2\u300A${srcRel.title}\u300B\u6B63\u5F0F\u6536\u8FDB\u300A${project.title}\u300B\uFF08${GENRE_MAP[g]?.name ?? g}\uFF0C\u4E0D\u82B1\u5F55\u97F3\u8D39\u53EA\u4ED8\u6BCD\u5E26\u91CD\u5236\u4E0E\u6392\u671F $${cost.toLocaleString()}\uFF09\u3002`
  });
  if (project.notes.length > 60) project.notes.shift();
  return { ok: true, track: newTrack, cost };
}
var PRODUCER_ARCHETYPES, PRODUCER_FIRST, PRODUCER_LAST;
var init_projects = __esm({
  "src/game/projects.ts"() {
    "use strict";
    init_rng();
    init_eras();
    init_genres();
    init_content();
    init_artists();
    init_names();
    init_avatar();
    PRODUCER_ARCHETYPES = [
      { title: "\u65CB\u5F8B\u5927\u5E08", skill: 4, genres: ["pop", "rnb", "synthpop", "disco"], feeMult: 1.15, bio: "\u624B\u4E0A\u51FA\u8FC7\u5341\u51E0\u9996\u7535\u53F0\u70ED\u5355\uFF0C\u6700\u61C2\u600E\u4E48\u628A\u526F\u6B4C\u6253\u78E8\u5F97\u8BA9\u4EBA\u8FC7\u8033\u4E0D\u5FD8\u3002" },
      { title: "\u8282\u594F\u9B3C\u624D", skill: 4, genres: ["funk", "hiphop", "rnb", "disco"], feeMult: 1.1, bio: "\u9F13\u673A\u4E0E\u91C7\u6837\u7684\u5927\u5E08\uFF0C\u7ECF\u4ED6\u624B\u7684\u6B4C\u6CA1\u6709\u4E00\u9996\u4E0D\u8BA9\u4EBA\u60F3\u8DDF\u7740\u70B9\u5934\u3002" },
      { title: "\u6447\u6EDA\u8001\u70AE", skill: 4, genres: ["rock", "metal", "punk", "grunge"], feeMult: 1.05, bio: "\u5728\u65E0\u6570\u5730\u4E0B\u4FF1\u4E50\u90E8\u4E0E\u4F53\u80B2\u9986\u5DE1\u6F14\u91CC\u6478\u722C\u6EDA\u6253\u51FA\u6765\u7684\u8001\u724C\u5236\u4F5C\u4EBA\u3002" },
      { title: "\u821E\u6C60\u64CD\u76D8\u624B", skill: 4, genres: ["edm", "disco", "synthpop", "funk"], feeMult: 1.1, bio: "\u4ECE\u4FF1\u4E50\u90E8 DJ \u8F6C\u578B\u5236\u4F5C\u4EBA\uFF0C\u64C5\u957F\u628A\u4EFB\u4F55\u6B4C\u90FD\u53D8\u6210\u821E\u6C60\u70B8\u5F39\u3002" },
      { title: "\u4E61\u6751\u91D1\u8033\u6735", skill: 4, genres: ["country", "folk", "rock"], feeMult: 1, bio: "\u7EB3\u4EC0\u7EF4\u5C14\u7684\u91D1\u724C\u5236\u4F5C\u4EBA\uFF0C\u6700\u4F1A\u6355\u6349\u6728\u5409\u4ED6\u4E0E\u55D3\u97F3\u91CC\u7684\u6545\u4E8B\u611F\u3002" },
      { title: "\u7075\u9B42\u8C03\u97F3\u5E08", skill: 4, genres: ["soul", "rnb", "jazz", "funk"], feeMult: 1.05, bio: "\u64C5\u957F\u7528\u4EBA\u58F0\u548C\u58F0\u4E0E\u6E29\u6696\u7684\u8001\u5F0F\u8BBE\u5907\uFF0C\u8BA9\u5F55\u97F3\u542C\u8D77\u6765\u6709\u7075\u9B42\u3002" },
      { title: "\u5B66\u9662\u6D3E\u5320\u4EBA", skill: 5, genres: ["jazz", "folk", "soul", "rock"], feeMult: 1.45, bio: "\u62FF\u8FC7\u683C\u83B1\u7F8E\u7684\u5B66\u9662\u6D3E\u5927\u5E08\uFF0C\u6311\u5254\u3001\u6602\u8D35\uFF0C\u4F46\u4F5C\u54C1\u4F1A\u66FF\u4F60\u8BF4\u8BDD\u3002" },
      { title: "\u65B0\u9510\u9B3C\u624D", skill: 3, genres: ["hiphop", "edm", "synthpop", "pop", "latin"], feeMult: 0.85, bio: "\u5367\u5BA4\u91CC\u505A\u51FA\u4E00\u5806\u75C5\u6BD2\u70ED\u5355\u7684\u5E74\u8F7B\u4EBA\uFF0C\u8111\u5B50\u91CC\u5168\u662F\u522B\u4EBA\u60F3\u4E0D\u5230\u7684\u70B9\u5B50\u3002" },
      { title: "\u72EC\u7ACB\u5236\u4F5C\u4EBA", skill: 2, genres: ["rock", "folk", "punk", "grunge", "reggae", "latin"], feeMult: 0.7, bio: "\u6536\u8D39\u4FBF\u5B9C\u3001\u6D3B\u513F\u8E0F\u5B9E\uFF0C\u9002\u5408\u9884\u7B97\u7D27\u5F20\u7684\u65B0\u4EBA\u3002" },
      { title: "\u6D41\u884C\u6D41\u6C34\u7EBF\u9AD8\u624B", skill: 3, genres: ["pop", "synthpop", "latin", "country"], feeMult: 0.95, bio: "\u6DF1\u8C19\u7535\u53F0\u4E0E\u77ED\u89C6\u9891\u53E3\u5473\uFF0C\u51FA\u6D3B\u5FEB\u3001\u5546\u4E1A\u55C5\u89C9\u4E00\u6D41\u3002" },
      { title: "\u96F7\u9B3C\u4E0E\u62C9\u4E01\u884C\u5BB6", skill: 3, genres: ["reggae", "latin", "funk", "disco"], feeMult: 0.9, bio: "\u5728\u91D1\u65AF\u6566\u4E0E\u8FC8\u963F\u5BC6\u4E24\u5730\u5F55\u97F3\u68DA\u6DF7\u8FF9\u591A\u5E74\uFF0C\u5F8B\u52A8\u662F\u523B\u5728\u9AA8\u5B50\u91CC\u7684\u3002" },
      { title: "\u5B9E\u9A8C\u566A\u97F3\u827A\u672F\u5BB6", skill: 4, genres: ["punk", "metal", "grunge", "edm", "jazz"], feeMult: 1, bio: "\u4E0D\u6309\u5E38\u7406\u51FA\u724C\u7684\u58F0\u97F3\u8BBE\u8BA1\u5E08\uFF0C\u4F5C\u54C1\u8981\u4E48\u5C01\u795E\u8981\u4E48\u707E\u96BE\u3002" }
    ];
    PRODUCER_FIRST = ["\u6770\u514B", "\u9A6C\u5E93\u65AF", "\u91CC\u514B", "\u8BFA\u66FC", "\u4E54\u6CBB", "\u83AB\u7279", "\u6606\u897F", "\u7EB3\u4EC0", "\u8FC8\u5C14\u65AF", "\u7EF4\u5C3C", "\u6606\u6C40", "\u53F2\u8482\u592B", "\u7F57\u4F0A", "\u83F2\u5229\u666E", "\u7F57\u5FB7\u5C3C"];
    PRODUCER_LAST = ["\u83AB\u91CC\u68EE", "\u5170\u683C", "\u9C81\u5BBE", "\u65AF\u4F69\u514B\u7279", "\u9A6C\u4E01", "\u6208\u82AC", "\u743C\u65AF", "\u5E03\u6717", "\u54C8\u91CC\u68EE", "\u5965\u5E03\u83B1\u6069", "\u970D\u5170", "\u7F57\u65AF", "\u591A\u592B", "\u7F57\u4F2F\u8328", "\u51EF\u6069"];
  }
});

// src/game/credits.ts
function buyoutFeeFor(s, type) {
  const scale = dollarScale(s.date.year);
  return Math.round((type === "single" ? 7e3 : type === "ep" ? 11e3 : 16e3) * scale);
}
function defaultCreditDeal(s, project) {
  const producer = s.producers.find((p) => p.id === project.producerId);
  const artist = s.artists.find((a) => a.id === project.artistId) ?? s.alumni.find((a) => a.id === project.artistId);
  return {
    producerId: project.producerId,
    producerName: producer?.name ?? "\u5916\u63F4\u5236\u4F5C\u4EBA",
    producerSource: "external",
    producerPoints: 0,
    writerSource: project.ghostWriter ? "buyout" : "pool_share",
    writerName: project.ghostWriter ? "\u5916\u63F4\u8BCD\u66F2\uFF08\u5DF2\u4E70\u65AD\uFF09" : artist?.name ?? "\u827A\u4EBA\u672C\u4EBA",
    writerShare: project.ghostWriter ? 0 : 1,
    buyoutFee: project.ghostWriter ? Math.round(buyoutFeeFor(s, project.type) * 0.6) : 0
  };
}
function ensureProjectCredit(s, project) {
  if (!project.credit) project.credit = defaultCreditDeal(s, project);
  return project.credit;
}
var init_credits = __esm({
  "src/game/credits.ts"() {
    "use strict";
    init_rng();
    init_eras();
    init_projects();
    init_releases();
  }
});

// src/game/revieweco.ts
function eraOf(year) {
  return year < 1975 ? "early" : year < 2e3 ? "classic" : "modern";
}
function outletsFor(market, year) {
  return OUTLET_POOLS[market][eraOf(year)];
}
function genLocalReviews(s, release, rng) {
  const year = release.releaseYear;
  const artist = findArtistById(s, release.artistId);
  const artistName = artist?.name ?? "Artist";
  const base = release.review?.mediaScore ?? 60;
  const out = [];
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
function hash01(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 13;
  h = Math.imul(h, 1540483477);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
function critQuote(score, seed) {
  const pool = score >= 82 ? CRITIC_QUOTES_ZH.high : score >= 68 ? CRITIC_QUOTES_ZH.good : score >= 52 ? CRITIC_QUOTES_ZH.mid : CRITIC_QUOTES_ZH.low;
  return pool[Math.floor(hash01(seed) * pool.length) % pool.length];
}
function archiveCriticsYear(s, year) {
  if (!s.criticsPolls) s.criticsPolls = {};
  const arch = s.charts.years[String(year)];
  const outlets = ["Rolling Stone", "Pitchfork", "NME", "\u97F3\u697D\u30CA\u30BF\u30EA\u30FC", "IZM", "Les Inrockuptibles", "The Guardian", "Billboard"];
  const build = (kind) => {
    const cands = [];
    const rows = kind === "album" ? arch?.albums ?? [] : arch?.singles ?? [];
    for (let ri = 0; ri < rows.length; ri++) {
      const r = rows[ri];
      const pos = ri + 1;
      if (r.isPlayer && r.releaseId) {
        const rel = s.releases.find((x) => x.id === r.releaseId);
        if (!rel || rel.category === "dvd") continue;
        const score = rel.review?.mediaScore ?? 60;
        const outlet = rngHashPick(outlets, `${year}:${r.title}:out`);
        cands.push({ title: r.title, artist: r.artist, isPlayer: true, releaseId: rel.id, score, outlet, quote: critQuote(score, `${year}:${rel.id}`), seed: `${r.title}:${r.artist}` });
      } else {
        const base = clamp(48 + hash01(`${r.title}:${r.artist}:${year}`) * 44 + (pos <= 3 ? 4 : pos <= 10 ? 1 : -2), 22, 97);
        const score = Math.round(base);
        const outlet = rngHashPick(outlets, `${year}:${r.title}:out`);
        cands.push({ title: r.title, artist: r.artist, isPlayer: false, score, outlet, quote: critQuote(score, `${year}:${r.title}`), seed: `${r.title}:${r.artist}` });
      }
    }
    for (const rel of s.releases) {
      if (rel.releaseYear !== year || !rel.launched || !rel.review || rel.category === "dvd") continue;
      if (kind === "album" && rel.kind !== "album") continue;
      if (kind === "single" && rel.kind !== "single") continue;
      if (cands.some((c) => c.releaseId === rel.id)) continue;
      const score = rel.review.mediaScore;
      if (score < 58) continue;
      cands.push({ title: rel.title, artist: findArtistById(s, rel.artistId)?.name ?? "Unknown", isPlayer: true, releaseId: rel.id, score, outlet: rngHashPick(outlets, `${year}:${rel.title}:out`), quote: critQuote(score, `${year}:${rel.id}`), seed: `${rel.title}:${rel.artistId}` });
    }
    return cands.sort((a, b) => b.score + (b.isPlayer ? 0.5 : 0) - (a.score + (a.isPlayer ? 0.5 : 0))).slice(0, 20).map((c, i) => ({
      pos: i + 1,
      title: c.title,
      artist: c.artist,
      isPlayer: c.isPlayer,
      releaseId: c.releaseId,
      score: c.score,
      outlet: c.outlet,
      quote: c.quote
    }));
  };
  const albums = build("album");
  const singles = build("single");
  s.criticsPolls[String(year)] = { albums, singles };
  const topA = albums[0];
  const topS = singles[0];
  if (topA || topS) {
    news(s, `\u{1F4DD} ${year} \u5E74\u5EA6\u4E50\u8BC4\u699C\u51FA\u7089`, "chart", `\u5E74\u5EA6\u6700\u4F73\u4E13\u8F91\uFF1A${topA ? `${topA.artist}\u300A${topA.title}\u300B\uFF08${topA.score} \u5206 \xB7 ${topA.outlet}\uFF09` : "\u2014"}\uFF1B\u5E74\u5EA6\u6700\u4F73\u5355\u66F2\uFF1A${topS ? `${topS.artist}\u300A${topS.title}\u300B\uFF08${topS.score} \u5206 \xB7 ${topS.outlet}\uFF09` : "\u2014"}\u3002\u4E50\u8BC4\u699C\u53EA\u770B\u5A92\u4F53\u53E3\u7891\uFF0C\u4E0D\u968F\u9500\u91CF\u8D70\u2014\u2014\u5B8C\u6574\u699C\u5355\u89C1\u300C\u699C\u5355\u4E2D\u5FC3 \u2192 \u5E74\u699C\u300D\u3002`, "chart", "\u{1F4DD}");
  }
}
function rngHashPick(arr, seed) {
  return arr[Math.floor(hash01(seed) * arr.length) % arr.length];
}
var REVIEW_MARKETS, OUTLET_POOLS, MARKET_BIAS, CRITIC_QUOTES_ZH;
var init_revieweco = __esm({
  "src/game/revieweco.ts"() {
    "use strict";
    init_rng();
    init_eras();
    init_marketwind();
    init_releases();
    REVIEW_MARKETS = [
      { id: "us", name: "\u7F8E\u56FD", flag: "\u{1F1FA}\u{1F1F8}" },
      { id: "uk", name: "\u82F1\u56FD", flag: "\u{1F1EC}\u{1F1E7}" },
      { id: "europe", name: "\u6B27\u6D32\u5927\u9646", flag: "\u{1F1EA}\u{1F1FA}" },
      { id: "japan", name: "\u65E5\u672C", flag: "\u{1F1EF}\u{1F1F5}" },
      { id: "korea", name: "\u97E9\u56FD", flag: "\u{1F1F0}\u{1F1F7}" },
      { id: "latam", name: "\u62C9\u4E01\u7F8E\u6D32", flag: "\u{1F30E}" },
      { id: "anz", name: "\u6FB3\u65B0", flag: "\u{1F30F}" }
    ];
    OUTLET_POOLS = {
      us: {
        early: [{ name: "Rolling Stone", lang: "en" }, { name: "Creem", lang: "en" }, { name: "Down Beat", lang: "en" }, { name: "Billboard", lang: "en" }],
        classic: [{ name: "Rolling Stone", lang: "en" }, { name: "Spin", lang: "en" }, { name: "Vibe", lang: "en" }, { name: "Alternative Press", lang: "en" }],
        modern: [{ name: "Pitchfork", lang: "en" }, { name: "Rolling Stone", lang: "en" }, { name: "Billboard", lang: "en" }, { name: "Stereogum", lang: "en" }, { name: "Complex", lang: "en" }]
      },
      uk: {
        early: [{ name: "NME", lang: "en" }, { name: "Melody Maker", lang: "en" }, { name: "Sounds", lang: "en" }],
        classic: [{ name: "NME", lang: "en" }, { name: "Q Magazine", lang: "en" }, { name: "Melody Maker", lang: "en" }, { name: "The Guardian", lang: "en" }],
        modern: [{ name: "NME", lang: "en" }, { name: "The Guardian", lang: "en" }, { name: "Uncut", lang: "en" }, { name: "DIY", lang: "en" }, { name: "Clash", lang: "en" }]
      },
      europe: {
        early: [{ name: "Sounds (DE)", lang: "de" }, { name: "Salut les Copains", lang: "fr" }, { name: "Musica e Dischi", lang: "it" }],
        classic: [{ name: "Les Inrockuptibles", lang: "fr" }, { name: "Spex (DE)", lang: "de" }, { name: "Rockdelux", lang: "es" }, { name: "Il Mucchio", lang: "it" }],
        modern: [{ name: "Les Inrockuptibles", lang: "fr" }, { name: "Der Spiegel Kultur", lang: "de" }, { name: "Rockdelux", lang: "es" }, { name: "La Repubblica XL", lang: "it" }, { name: "Plat\xF3rman\xEDa", lang: "es" }]
      },
      japan: {
        early: [{ name: "\u97F3\u697D\u5C02\u79D1", lang: "ja" }, { name: "New Music Magazine", lang: "ja" }],
        classic: [{ name: "ROCKIN'ON JAPAN", lang: "ja" }, { name: "CD\u30B8\u30E3\u30FC\u30CA\u30EB", lang: "ja" }, { name: "WHAT's IN?", lang: "ja" }],
        modern: [{ name: "\u97F3\u697D\u30CA\u30BF\u30EA\u30FC", lang: "ja" }, { name: "\u30EA\u30A2\u30EB\u30B5\u30A6\u30F3\u30C9", lang: "ja" }, { name: "ROCKIN'ON JAPAN", lang: "ja" }, { name: "Billboard JAPAN", lang: "ja" }]
      },
      korea: {
        early: [{ name: "\uD55C\uAD6D\uC74C\uBC18\uC2E0\uBB38", lang: "ko" }, { name: "\uC8FC\uAC04 \uAC00\uC694", lang: "ko" }],
        classic: [{ name: "\uD55C\uACA8\uB808 \uBB38\uD654", lang: "ko" }, { name: "\uB300\uC911\uC74C\uC545", lang: "ko" }],
        modern: [{ name: "IZM", lang: "ko" }, { name: "Weiv", lang: "ko" }, { name: "\uD55C\uACA8\uB808", lang: "ko" }, { name: "\uBA5C\uB860 \uB9E4\uAC70\uC9C4", lang: "ko" }]
      },
      latam: {
        early: [{ name: "El Heraldo Musical", lang: "es" }, { name: "Revista Sombra", lang: "es" }],
        classic: [{ name: "Canto Nuevo", lang: "es" }, { name: "Bizz (BR)", lang: "pt" }, { name: "La Naci\xF3n Cultura", lang: "es" }],
        modern: [{ name: "Rolling Stone en Espa\xF1ol", lang: "es" }, { name: "Indie Hoy", lang: "es" }, { name: "O Globo Cultura", lang: "pt" }, { name: "Sonido", lang: "es" }]
      },
      anz: {
        early: [{ name: "Juke Magazine", lang: "en" }, { name: "RAM", lang: "en" }],
        classic: [{ name: "Triple J Magazine", lang: "en" }, { name: "The Age", lang: "en" }],
        modern: [{ name: "Triple J", lang: "en" }, { name: "NZ Herald", lang: "en" }, { name: "Happy Mag", lang: "en" }, { name: "The Guardian Australia", lang: "en" }]
      }
    };
    MARKET_BIAS = {
      us: { hiphop: 2, rnb: 2, country: 1, rock: 1 },
      uk: { rock: 4, punk: 5, synthpop: 3, grunge: 2, pop: -2 },
      europe: { synthpop: 4, edm: 4, disco: 3, folk: 1 },
      japan: { pop: 4, synthpop: 4, rock: 2, jazz: 2, edm: 1, hiphop: -2 },
      korea: { pop: 3, rnb: 2, edm: 2, hiphop: 1, rock: -1 },
      latam: { latin: 6, reggae: 4, pop: 2, disco: 1, country: -2 },
      anz: { rock: 4, country: 2, folk: 2, pop: 1, grunge: 2 }
    };
    CRITIC_QUOTES_ZH = {
      high: ["\u5E74\u5EA6\u6700\u5177\u91CE\u5FC3\u7684\u4F5C\u54C1\u4E4B\u4E00\uFF0C\u5B8C\u6210\u5EA6\u4EE4\u4EBA\u60CA\u53F9\u3002", "\u4ECE\u7F16\u66F2\u5230\u6982\u5FF5\u90FD\u6781\u5176\u5B8C\u6574\uFF0C\u662F\u4F1A\u88AB\u53CD\u590D\u56DE\u542C\u7684\u5E74\u5EA6\u4F73\u4F5C\u3002", "\u5728\u6D41\u884C\u4E0E\u827A\u672F\u4E4B\u95F4\u627E\u5230\u4E86\u51E0\u4E4E\u5B8C\u7F8E\u7684\u5E73\u8861\u70B9\u3002"],
      good: ["\u6210\u719F\u800C\u514B\u5236\u7684\u8868\u8FBE\uFF0C\u51E0\u5904\u795E\u6765\u4E4B\u7B14\u8DB3\u4EE5\u8BA9\u4EBA\u8BB0\u4F4F\u3002", "\u6574\u4F53\u624E\u5B9E\u3001\u4EAE\u70B9\u6E05\u6670\uFF0C\u662F\u5168\u5E74\u503C\u5F97\u4E00\u542C\u7684\u4F5C\u54C1\u3002", "\u672A\u5FC5\u5B8C\u7F8E\uFF0C\u5374\u662F\u521B\u4F5C\u8005\u8BDA\u610F\u4E0E\u529F\u529B\u7684\u4F53\u73B0\u3002"],
      mid: ["\u6709\u60F3\u6CD5\u4E5F\u6709\u77ED\u677F\uFF0C\u6574\u4F53\u505C\u7559\u5728\u53CA\u683C\u7EBF\u4E0A\u65B9\u3002", "\u5076\u6709\u706B\u82B1\uFF0C\u4F46\u7F3A\u4E4F\u8D2F\u7A7F\u59CB\u7EC8\u7684\u5F20\u529B\u3002", "\u7A33\u59A5\u7684\u5E74\u5EA6\u4F5C\u4E1A\uFF0C\u5F88\u96BE\u7559\u4E0B\u957F\u4E45\u5370\u8C61\u3002"],
      low: ["\u6982\u5FF5\u4E0E\u6267\u884C\u4E25\u91CD\u8131\u8282\uFF0C\u5168\u5E74\u6700\u4EE4\u4EBA\u5931\u671B\u7684\u4F5C\u54C1\u4E4B\u4E00\u3002", "\u542C\u5F97\u51FA\u8D76\u5DE5\u75D5\u8FF9\uFF0C\u7F3A\u5C11\u6253\u78E8\u4E0E\u7075\u9B42\u3002", "\u65E0\u8BBA\u4ECE\u54EA\u4E00\u9879\u6807\u51C6\u770B\u90FD\u96BE\u4EE5\u4EE4\u4EBA\u6EE1\u610F\u3002"]
    };
  }
});

// src/game/channeldeals.ts
function currentDistributor(s) {
  return DISTRIBUTORS.find((x) => x.id === (s.channelDeals?.distributor ?? "self")) ?? DISTRIBUTORS[0];
}
function currentPlatform(s) {
  return PLATFORMS.find((x) => x.id === (s.channelDeals?.platform ?? "none")) ?? PLATFORMS[0];
}
function currentEcommerce(s) {
  return ECOMMERCE.find((x) => x.id === (s.channelDeals?.ecommerce ?? "d2c")) ?? ECOMMERCE[0];
}
function channelMults(s) {
  const d = currentDistributor(s), p = currentPlatform(s), e = currentEcommerce(s);
  return { physicalDemand: d.physicalDemand, distShare: d.share, streamRevMult: p.streamRevMult, webStoreMult: e.webStoreMult };
}
var DISTRIBUTORS, PLATFORMS, ECOMMERCE;
var init_channeldeals = __esm({
  "src/game/channeldeals.ts"() {
    "use strict";
    init_rng();
    init_eras();
    init_releases();
    DISTRIBUTORS = [
      { id: "self", name: "\u81EA\u4E3B\u94FA\u8D27", icon: "\u{1F4EE}", desc: "\u9ED8\u8BA4\uFF1A\u81EA\u5DF1\u8DD1\u5531\u7247\u5E97\u4E0E\u7EBF\u4E0A\u6E20\u9053\uFF0C\u5B9E\u4F53\u62BD\u6210\u4F4E\uFF088%\uFF09\u4F46\u8986\u76D6\u6709\u9650\u3002", share: 0.08, physicalDemand: 1, upfrontBase: 0, minUnits: 0 },
      { id: "regional", name: "\u533A\u57DF\u7ECF\u9500\u5546\u534F\u8BAE", icon: "\u{1F69A}", desc: "\u533A\u57DF\u7ECF\u9500\u5546\u5403\u8D27\uFF1A\u5B9E\u4F53\u9700\u6C42 +15%\uFF0C\u7ECF\u9500\u5546\u62BD\u8D70\u5B9E\u4F53\u6536\u5165 22%\u3002", share: 0.22, physicalDemand: 1.15, upfrontBase: 8e3, minUnits: 0 },
      { id: "national", name: "\u5168\u56FD\u7ECF\u9500\u5546\u7F51\u7EDC", icon: "\u{1F3EC}", desc: "\u5168\u56FD\u8FDE\u9501\u5531\u7247\u884C/\u5927\u5356\u573A/\u7535\u5546\uFF1A\u5B9E\u4F53\u9700\u6C42 +30%\uFF0C\u62BD\u6210 20%\u3002", share: 0.2, physicalDemand: 1.3, upfrontBase: 6e4, minUnits: 3e5 },
      { id: "global", name: "\u5168\u7403\u5206\u9500\u7F51\u7EDC", icon: "\u{1F310}", desc: "\u8DE8\u56FD\u5206\u9500\u4E0E\u6D77\u5916\u94FA\u8D27\uFF1A\u5B9E\u4F53\u9700\u6C42 +48%\uFF0C\u62BD\u6210 17%\u3002", share: 0.17, physicalDemand: 1.48, upfrontBase: 32e4, minUnits: 2e6 }
    ];
    PLATFORMS = [
      { id: "none", name: "\u65E0\u7279\u6B8A\u534F\u8BAE", icon: "\u{1F3A7}", desc: "\u9ED8\u8BA4\u4E0A\u67B6\u5404\u6D41\u5A92\u4F53\u5E73\u53F0\uFF0C\u6CA1\u6709\u989D\u5916\u63A8\u8350\u4F4D\u4E0E\u5206\u6210\u3002", streamRevMult: 1, upfrontBase: 0, minFame: 0 },
      { id: "independent", name: "\u72EC\u7ACB\u5206\u53D1\u5546", icon: "\u{1F4E1}", desc: "\u72EC\u7ACB\u5206\u53D1\u534F\u8BAE\uFF1A\u8FDB\u5165\u66F4\u591A\u957F\u5C3E\u5E73\u53F0\uFF0C\u6D41\u5A92\u4F53\u6536\u5165 \xD71.04\u3002", streamRevMult: 1.04, upfrontBase: 3e3, minFame: 0 },
      { id: "playlist", name: "\u4E3B\u6D41 DSP \u63A8\u8350\u4F4D\u534F\u8BAE", icon: "\u{1F39A}\uFE0F", desc: "\u4ED8\u8D39\u6362\u53D6\u9996\u9875/\u7F16\u8F91\u6B4C\u5355\u63A8\u8350\u4F4D\uFF1A\u6D41\u5A92\u4F53\u6536\u5165 \xD71.10\uFF08\u9700\u77E5\u540D\u5EA6 \u2265 20\uFF09\u3002", streamRevMult: 1.1, upfrontBase: 25e3, minFame: 20 },
      { id: "flagship", name: "\u5168\u7403\u5E73\u53F0\u6218\u7565\u5408\u4F5C", icon: "\u{1F31F}", desc: "\u4E0E\u5168\u7403\u6D41\u5A92\u4F53\u5DE8\u5934\u6218\u7565\u5408\u4F5C\uFF1A\u6D41\u5A92\u4F53\u6536\u5165 \xD71.20\uFF08\u9700\u77E5\u540D\u5EA6 \u2265 55\uFF09\u3002", streamRevMult: 1.2, upfrontBase: 15e4, minFame: 55 }
    ];
    ECOMMERCE = [
      { id: "d2c", name: "\u5B98\u7F51\u76F4\u8425", icon: "\u{1F6D2}", desc: "\u9ED8\u8BA4\uFF1A\u5B98\u7F51 D2C \u4E0A\u67B6\u7B7E\u540D\u7248/\u9650\u91CF\u7248\uFF08\u5403\u6B7B\u5FE0\u7C89\uFF09\uFF0C\u65E0\u989D\u5916\u52A0\u6210\u3002", webStoreMult: 1, upfrontBase: 0, minFame: 0 },
      { id: "flagship_store", name: "\u7535\u5546\u5E73\u53F0\u65D7\u8230\u5E97", icon: "\u{1F3EA}", desc: "\u5165\u9A7B\u5927\u578B\u7535\u5546\u5E73\u53F0\u5F00\u65D7\u8230\u5E97\uFF1A\u5B98\u7F51/D2C \u4F5C\u54C1\u9500\u91CF \xD71.35\u3002", webStoreMult: 1.35, upfrontBase: 15e3, minFame: 0 },
      { id: "omnichannel", name: "\u5168\u6E20\u9053\u65B0\u96F6\u552E", icon: "\u{1F4F1}", desc: "\u7EBF\u4E0A\u7EBF\u4E0B\u4E00\u4F53\u5316\u65B0\u96F6\u552E\uFF08\u76F4\u64AD\u5E26\u8D27/\u5373\u65F6\u96F6\u552E/\u4F1A\u5458\u8BA2\u9605\uFF09\uFF1AD2C \u4F5C\u54C1\u9500\u91CF \xD71.70\uFF08\u9700\u77E5\u540D\u5EA6 \u2265 35\uFF09\u3002", webStoreMult: 1.7, upfrontBase: 8e4, minFame: 35 }
    ];
  }
});

// src/game/roles.ts
function roleEnabled(s, role) {
  const a = s.automation;
  const st = s.staff.find((x) => x.role === role && x.enabled);
  if (!st) return !!s.automation.masterAutopilot;
  let flag = false;
  switch (role) {
    case "manager":
      flag = a.managerEnabled;
      break;
    case "booking":
      flag = a.bookingEnabled;
      break;
    case "promo":
      flag = a.promoEnabled;
      break;
    case "production":
      flag = a.productionEnabled;
      break;
    case "release":
      flag = a.releaseEnabled;
      break;
    case "finance":
      flag = a.financeEnabled;
      break;
    case "head":
      flag = true;
      break;
    case "ar":
      flag = true;
      break;
    case "supply":
      flag = true;
      break;
  }
  if (!flag) return false;
  return true;
}
function roleStaff(s, role) {
  return s.staff.find((x) => x.role === role && x.enabled) ?? null;
}
var init_roles = __esm({
  "src/game/roles.ts"() {
    "use strict";
  }
});

// src/game/companyplus.ts
function mfgDef(s) {
  return MFG_LEVELS[clamp(Math.round(s.mfgLevel ?? 0), 0, MFG_LEVELS.length - 1)];
}
function mfgUnitCostMult(s) {
  const supply = roleStaff(s, "supply");
  return mfgDef(s).unitCostMult * (1 - (supply?.skill ?? 0) * 0.015);
}
function mfgSetupFee(s) {
  return Math.round(mfgDef(s).setupBase * dollarScale(s.date.year));
}
function processManufacturing(s, rng) {
  if (rng.chance(0.025)) {
    const lv = mfgDef(s);
    const scale = dollarScale(s.date.year);
    if (rng.chance(0.5)) {
      const extra = Math.round((1200 + lv.level * 400) * scale);
      s.label.cash -= extra;
      s.label.totalCosts += extra;
      news(s, `\u{1F3ED} \u4EE3\u5DE5\u5382\u6392\u4EA7\u5EF6\u8BEF\uFF1A\u9ED1\u80F6/CD \u4EA4\u671F\u5EF6\u957F`, "info", `\u5408\u4F5C\u4EE3\u5DE5\u5382${lv.level >= 3 ? "\u65FA\u5B63\u7206\u4ED3" : "\u5C0F\u5382\u4EBA\u624B\u7D27\u5F20"}\uFF0C\u672C\u6279\u5B9E\u4F53\u8FFD\u52A0\u52A0\u6025\u8D39 $${extra.toLocaleString()}\u3002\u63D0\u5347\u5236\u9020\u4F53\u91CF\u7B49\u7EA7\uFF08\u516C\u53F8 \u2192 \u5236\u9020\u5916\u5305\uFF09\u53EF\u964D\u4F4E\u6B64\u7C7B\u98CE\u9669\u4E0E\u6210\u672C\u3002`, "player", "\u{1F3ED}");
    } else {
      const rebate = Math.round((800 + lv.level * 600) * scale);
      s.label.cash += rebate;
      s.label.totalRevenue += rebate;
      news(s, `\u{1F3ED} \u4EE3\u5DE5\u5382\u4EA7\u80FD\u7A7A\u95F2\u8FD4\u5229`, "money", `\u5408\u4F5C\u4EE3\u5DE5\u5382\u672C\u5B63\u4EA7\u80FD\u7A7A\u95F2\uFF0C\u6309\u957F\u7EA6\u8FD4\u8FD8\u5F00\u673A\u8D39\u5DEE\u4EF7 $${rebate.toLocaleString()}\u3002`, "player", "\u{1F3ED}");
    }
  }
}
function processIdolShow(s, rng) {
  const st = s.idolShow;
  const show = st?.active;
  if (!st || !show) return;
  const year = s.date.year;
  s.label.cash -= show.weeklyCost;
  s.label.totalCosts += show.weeklyCost;
  show.investment += show.weeklyCost;
  show.week += 1;
  const alive = show.contestants.filter((c) => !c.eliminated);
  for (const c of alive) {
    c.fanVotes += Math.round((c.talent * 0.55 + c.charisma * 0.65) * (1 + show.budgetLevel * 0.22) * rng.range(0.7, 1.35) * 12);
    c.buzz = clamp(c.buzz + (c.fanVotes > alive.reduce((t, x) => t + x.fanVotes, 0) / Math.max(1, alive.length) ? 3.5 : -1.2) + rng.range(-3, 5), 5, 99);
  }
  if (show.week <= 2) show.stage = "auditions";
  else if (show.week <= 4) show.stage = "hollywood";
  else if (show.week < show.totalWeeks) show.stage = "live";
  else show.stage = "finale";
  if (show.week >= 3 && show.week < show.totalWeeks) {
    const rounds = show.week >= 6 ? 2 : 1;
    for (let r = 0; r < rounds; r++) {
      const pool = show.contestants.filter((c) => !c.eliminated);
      if (pool.length <= 2) break;
      const score = (c) => c.fanVotes + (c.talent * 0.6 + c.charisma * 0.5 + c.buzz * 0.4) * 40;
      pool.sort((a, b) => score(a) - score(b));
      const out2 = pool[0];
      out2.eliminated = true;
      out2.weekEliminated = show.week;
    }
    const remaining = show.contestants.filter((c) => !c.eliminated).sort((a, b) => b.fanVotes - a.fanVotes);
    const out = show.contestants.filter((c) => c.weekEliminated === show.week).map((c) => c.name);
    news(s, `\u{1F4FA} \u7B2C ${show.season} \u5B63\u9009\u79C0\u7B2C ${show.week} \u5468\uFF08${show.stage === "hollywood" ? "\u597D\u83B1\u575E\u5468" : "\u76F4\u64AD\u6DD8\u6C70\u8D5B"}\uFF09`, "info", `${out.length ? `\u672C\u5468\u6DD8\u6C70\uFF1A${out.join("\u3001")}\uFF1B` : ""}\u76EE\u524D\u9886\u8DD1\uFF1A${remaining.slice(0, 3).map((c) => `${c.name}\uFF08${Math.round(c.fanVotes / 1e3)}k \u7968 \xB7 \u70ED\u5EA6 ${Math.round(c.buzz)}\uFF09`).join("\u3001")}\u3002`, "player", "\u{1F4FA}");
  }
  if (show.week >= show.totalWeeks) {
    const finalists = show.contestants.filter((c) => !c.eliminated).sort((a, b) => b.fanVotes + b.talent * 16 + b.charisma * 14 + b.buzz * 10 - (a.fanVotes + a.talent * 16 + a.charisma * 14 + a.buzz * 10));
    const winner = finalists[0];
    const runnerUp = finalists[1] ?? finalists[0];
    const peakBuzz = Math.max(...show.contestants.map((c) => c.buzz));
    st.history.push({ season: show.season, year, winner: winner.name, runnerUp: runnerUp?.name ?? "\u2014", genre: winner.genre, peakBuzz: Math.round(peakBuzz) });
    if (st.history.length > 20) st.history.shift();
    const scale = dollarScale(year);
    const template = s.scoutPool[0];
    const addCandidate = (c, isWinner) => {
      if (!template) return;
      const clone = JSON.parse(JSON.stringify(template));
      clone.id = `scout${s.seq++}`;
      clone.tier = isWinner ? "\u9009\u79C0\u51A0\u519B" : "\u9009\u79C0\u4E9A\u519B";
      clone.tierDesc = isWinner ? `\u7B2C ${show.season} \u5B63\u9009\u79C0\u603B\u51A0\u519B \xB7 \u81EA\u5E26\u7C89\u4E1D\u76D8\u4E0E\u8BDD\u9898\u5EA6` : `\u7B2C ${show.season} \u5B63\u9009\u79C0\u4E9A\u519B \xB7 \u4EBA\u6C14\u9009\u624B`;
      clone.scoutNote = `\u9009\u79C0\u8282\u76EE\u300A${IDOL_BUDGETS[show.budgetLevel - 1].name}\u300B\u7B2C ${show.season} \u5B63${isWinner ? "\u51A0\u519B" : "\u4E9A\u519B"}\uFF1A\u5929\u8D4B ${c.talent} / \u9B45\u529B ${c.charisma}\uFF0C\u8282\u76EE\u70ED\u5EA6 ${Math.round(c.buzz)}\u3002`;
      clone.addedAbsWeek = s.date.absWeek;
      clone.expiresAbsWeek = s.date.absWeek + 26;
      clone.artist = {
        ...clone.artist,
        id: `idolart${s.seq++}`,
        name: c.name,
        genre: c.genre,
        kind: "solo",
        age: 19,
        members: [],
        look: c.look,
        fame: isWinner ? 16 : 11,
        buzz: clamp(c.buzz, 30, 90),
        fans: isWinner ? 6e4 : 28e3,
        diehardFans: isWinner ? 8e3 : 3200,
        stats: { ...clone.artist.stats, vocal: clamp(c.talent, 20, 95), stage: clamp((c.charisma + c.talent) / 2, 20, 95), charm: clamp(c.charisma, 20, 95) },
        publicRep: 58,
        fandomRep: 56,
        energy: 90,
        stress: 20,
        happiness: 75,
        loyalty: 55
      };
      clone.demands = { advance: Math.round((isWinner ? 9e3 : 5e3) * scale), royalty: isWinner ? 0.16 : 0.13, years: 4 };
      s.scoutPool.push(clone);
    };
    addCandidate(winner, true);
    if (runnerUp && runnerUp !== winner) addCandidate(runnerUp, false);
    if (!st.graduates) st.graduates = [];
    const mkGrad = (c, rank) => ({
      id: `grad${s.seq++}`,
      name: c.name,
      season: show.season,
      rank,
      genre: c.genre,
      look: c.look,
      talent: c.talent,
      charisma: c.charisma,
      buzz: c.buzz,
      fans: rank === 1 ? 7e4 : 3e4,
      diehardFans: rank === 1 ? 9e3 : 4e3,
      trainingWeeks: 0,
      courses: { vocal: 0, dance: 0, image: 0, variety: 0 },
      createdAtAbsWeek: s.date.absWeek,
      signedIntoScoutAt: s.date.absWeek,
      debutReady: false
    });
    st.graduates.push(mkGrad(winner, 1));
    if (runnerUp && runnerUp !== winner) st.graduates.push(mkGrad(runnerUp, 2));
    if (st.graduates.length > 12) st.graduates = st.graduates.slice(-12);
    if (s.scoutPool.length > 9) s.scoutPool = s.scoutPool.slice(-9);
    s.label.fame = clamp(s.label.fame + 1.5 + show.budgetLevel * 0.6, 0, 100);
    for (const a of s.artists) a.buzz = clamp((a.buzz ?? 25) + 1.2, 0, 100);
    news(s, `\u{1F3C6} \u7B2C ${show.season} \u5B63\u9009\u79C0\u603B\u51B3\u8D5B\uFF1A${winner.name} \u593A\u51A0\uFF01`, "good", `\u51A0\u519B ${winner.name}\uFF08${GENRES.find((g) => g.id === winner.genre)?.name ?? winner.genre} \xB7 \u5929\u8D4B ${winner.talent} / \u9B45\u529B ${winner.charisma}\uFF09\u4E0E\u4E9A\u519B ${runnerUp?.name ?? "\u2014"} \u5DF2\u8FDB\u5165\u661F\u63A2\u6C60\uFF1A\u7B7E\u7EA6\u9884\u4ED8\u91D1\u8FDC\u4F4E\u4E8E\u540C\u7B49\u6F5C\u529B\u7684\u666E\u901A\u65B0\u4EBA\uFF0C\u4E14\u81EA\u5E26\u8282\u76EE\u70ED\u5EA6\u4E0E\u7C89\u4E1D\u76D8\u3002\u672C\u5B63\u603B\u6295\u5165 $${show.investment.toLocaleString()}\u3002`, "player", "\u{1F3C6}");
    st.active = null;
    st.cooldownUntilAbsWeek = s.date.absWeek + 26;
  }
}
var MFG_LEVELS, IDOL_BUDGETS;
var init_companyplus = __esm({
  "src/game/companyplus.ts"() {
    "use strict";
    init_rng();
    init_eras();
    init_genres();
    init_names();
    init_avatar();
    init_releases();
    init_roles();
    MFG_LEVELS = [
      { level: 0, name: "\u72EC\u7ACB\u5C0F\u4F5C\u574A", unitCostMult: 1, setupBase: 650, upgradeCostBase: 18e3, minUnits: 0, desc: "\u96F6\u6563\u5916\u5305\u538B\u7247\uFF1A\u6CA1\u6709\u8BAE\u4EF7\u80FD\u529B\uFF0C\u5355\u4EF7\u6700\u9AD8\u3001\u5F00\u673A\u8D39\u6700\u8D35\u3002" },
      { level: 1, name: "\u5C0F\u578B\u538B\u7247\u5382\u534F\u8BAE", unitCostMult: 0.94, setupBase: 520, upgradeCostBase: 7e4, minUnits: 0, desc: "\u7B7E\u4E0B\u957F\u671F\u4EE3\u5DE5\u534F\u8BAE\uFF1A\u5355\u4EF7 -6%\u3001\u5F00\u673A\u8D39\u964D\u4F4E\u3002" },
      { level: 2, name: "\u533A\u57DF\u4EE3\u5DE5\u5382\u957F\u7EA6", unitCostMult: 0.88, setupBase: 430, upgradeCostBase: 2e5, minUnits: 2e5, desc: "\u533A\u57DF\u4EE3\u5DE5\u5382\u957F\u7EA6\uFF1A\u5355\u4EF7 -12%\uFF0C\u4F18\u5148\u6392\u4EA7\u3002" },
      { level: 3, name: "\u5168\u56FD\u4EE3\u5DE5\u534F\u8BAE", unitCostMult: 0.83, setupBase: 360, upgradeCostBase: 6e5, minUnits: 1e6, desc: "\u5168\u56FD\u6027\u4EE3\u5DE5\u7F51\u7EDC\uFF1A\u5355\u4EF7 -17%\uFF0C\u591A\u5382\u8C03\u5EA6\u3002" },
      { level: 4, name: "\u81EA\u6709\u4EA7\u7EBF / \u6218\u7565\u5408\u4F5C", unitCostMult: 0.78, setupBase: 290, upgradeCostBase: 16e5, minUnits: 35e5, desc: "\u81EA\u6709\u538B\u7247\u4EA7\u7EBF\u4E0E\u6218\u7565\u5408\u4F5C\uFF1A\u5355\u4EF7 -22%\uFF0C\u5F00\u673A\u8D39\u5927\u51CF\u3002" },
      { level: 5, name: "\u5168\u7403\u4F9B\u5E94\u94FE\u5DE8\u5934", unitCostMult: 0.73, setupBase: 230, upgradeCostBase: 45e5, minUnits: 9e6, desc: "\u5168\u7403\u4F9B\u5E94\u94FE\u5DE8\u5934\uFF1A\u5355\u4EF7 -27%\u3001\u5F00\u673A\u8D39\u6700\u4F4E\uFF0C\u9ED1\u80F6/\u5F69\u80F6/\u793C\u76D2\u591A\u54C1\u7C7B\u901A\u5403\u3002" }
    ];
    IDOL_BUDGETS = [
      { level: 1, name: "\u5730\u65B9\u6D77\u9009\u7EA7", upfrontBase: 25e3, weeklyBase: 5e3, contestants: 9, quality: 0, desc: "\u5C0F\u578B\u6D77\u9009 + \u672C\u5730\u7535\u89C6\u8F6C\u64AD\uFF1A\u6210\u672C\u4F4E\uFF0C\u9009\u624B\u4E0A\u9650\u4E00\u822C\u3002" },
      { level: 2, name: "\u5168\u56FD\u76F4\u64AD\u7EA7", upfrontBase: 7e4, weeklyBase: 14e3, contestants: 11, quality: 8, desc: "\u5168\u56FD\u6D77\u9009 + \u6BCF\u5468\u76F4\u64AD\uFF1A\u9009\u624B\u8D28\u91CF\u4E0E\u8BDD\u9898\u5EA6\u66F4\u9AD8\uFF0C\u6DD8\u6C70\u8D5B\u66F4\u6709\u620F\u5267\u6027\u3002" },
      { level: 3, name: "\u8D85\u7EA7\u7897\u7EA7\u5927\u5236\u4F5C", upfrontBase: 2e5, weeklyBase: 36e3, contestants: 12, quality: 15, desc: "\u9876\u7EA7\u5BFC\u5E08\u3001\u5168\u7F8E\u76F4\u64AD\u4E0E\u5927\u5236\u4F5C\u821E\u53F0\uFF1A\u51A0\u519B\u81EA\u5E26\u8BDD\u9898\uFF0C\u4F46\u6BCF\u5468\u70E7\u94B1\u3002" }
    ];
  }
});

// src/game/pressing.ts
function isPhys(f) {
  return PHYS.includes(f);
}
function initFirstPressing(s, release, firstWeekPhysical) {
  const factor = release.kind === "single" ? 1.2 : release.category === "dvd" ? 0.95 : 1.36;
  const initialStock = Math.max(200, Math.round(firstWeekPhysical * factor / 50) * 50);
  release.pressing = {
    initialStock,
    stock: Math.max(0, initialStock - Math.round(firstWeekPhysical)),
    backorder: 0,
    pendingQty: 0,
    backorderWeeks: 0,
    totalOrdered: initialStock,
    totalLost: 0,
    stockoutWeeks: 0,
    clearance: false,
    clearanceWeeksLeft: 0,
    createdAtAbsWeek: s.date.absWeek
  };
}
function pressingCap(release, formats, physicalUnits) {
  const press = release.pressing;
  if (!press || physicalUnits <= 0) return { physicalUnits, salesDelta: 0, mfgDelta: 0, ratio: 1 };
  const sold = Math.min(physicalUnits, press.stock);
  let salesDelta = 0, mfgDelta = 0, ratio = 1;
  if (sold < physicalUnits) {
    const unfilled = physicalUnits - sold;
    const clearing = press.clearance && (press.clearanceWeeksLeft ?? 0) > 0;
    const backlogAdd = clearing ? 0 : Math.round(Math.min(unfilled, sold * 0.5 + unfilled * 0.3));
    press.backorder = (press.backorder ?? 0) + backlogAdd;
    press.totalLost = (press.totalLost ?? 0) + Math.round(unfilled - backlogAdd);
    press.stockoutWeeks = (press.stockoutWeeks ?? 0) + 1;
    ratio = sold / physicalUnits;
    for (const fm of formats) {
      if (!isPhys(fm.formatId)) continue;
      salesDelta -= fm.revenue * (1 - ratio);
      mfgDelta -= fm.cost * (1 - ratio);
      fm.units *= ratio;
      fm.revenue *= ratio;
      fm.cost *= ratio;
    }
  }
  press.stock = Math.max(0, press.stock - sold);
  return { physicalUnits: sold, salesDelta, mfgDelta, ratio };
}
function restockLeadWeeks(s, rng) {
  const lv = mfgDef(s).level;
  if (lv >= 3) return 1;
  if (lv >= 1) return rng.chance(0.55) ? 1 : 2;
  return rng.chance(0.45) ? 2 : 3;
}
function restockCost(s, qty) {
  return Math.round(qty * 2.4 * dollarScale(s.date.year) * mfgUnitCostMult(s));
}
function processPressing(s, rng) {
  const absWeek = s.date.absWeek;
  const year = s.date.year;
  for (const rel of s.releases) {
    const press = rel.pressing;
    if (!press || !rel.launched) continue;
    const age = absWeek - rel.releaseAbsWeek;
    if (press.clearance) {
      press.clearanceWeeksLeft = (press.clearanceWeeksLeft ?? 0) - 1;
      if (press.clearanceWeeksLeft <= 0) {
        const leftover = press.stock;
        press.stock = 0;
        press.clearance = false;
        press.clearanceWeeksLeft = 0;
        if (leftover > 0) news(s, `\u{1F4E6} \u300A${rel.title}\u300B\u6E05\u4ED3\u7ED3\u675F\uFF1A\u5269\u4F59 ${leftover.toLocaleString()} \u5F20\u4E0B\u67B6\u5904\u7406`, "info", `3 \u5468\u6E05\u4ED3\u7279\u5356\u540E\u4ECD\u6709 ${leftover.toLocaleString()} \u5F20\u672A\u552E\u51FA\uFF0C\u8F6C\u4E3A\u4E0B\u67B6/\u9500\u6BC1\u5904\u7406\uFF0C\u5E93\u5B58\u6E05\u96F6\u3002`, "player", "\u{1F4E6}");
      }
    }
    if ((press.pendingQty ?? 0) > 0) {
      press.backorderWeeks = (press.backorderWeeks ?? 0) - 1;
      if (press.backorderWeeks <= 0) {
        press.stock += press.pendingQty;
        news(s, `\u{1F4E6} \u300A${rel.title}\u300B\u8FFD\u5355\u5230\u8D27 ${press.pendingQty.toLocaleString()} \u5F20`, "good", `\u4EE3\u5DE5\u5382\u4EA4\u4ED8\u8FFD\u5355 ${press.pendingQty.toLocaleString()} \u5F20\uFF0C\u5E93\u5B58\u56DE\u5230 ${press.stock.toLocaleString()} \u5F20\u3002`, "player", "\u{1F4E6}");
        press.pendingQty = 0;
        press.backorderWeeks = 0;
        press.backorder = 0;
      }
    }
    if (!press.clearance && (press.backorder ?? 0) > 0 && (press.pendingQty ?? 0) <= 0) {
      press.backorder = Math.round(press.backorder * 0.8);
    }
    if (!press.clearance && (press.pendingQty ?? 0) <= 0 && age <= 78 && rel.heat > 4 && ((press.backorder ?? 0) > 0 || press.stock <= press.initialStock * 0.12)) {
      const qty = clamp(Math.round(Math.max((press.backorder ?? 0) * 1.15 + press.initialStock * 0.45, 500) / 50) * 50, 100, 3e5);
      const cost = restockCost(s, qty);
      if (s.label.cash > cost * 1.3) {
        const lead = restockLeadWeeks(s, rng);
        s.label.cash -= cost;
        s.label.totalCosts += cost;
        rel.totalCost += cost;
        press.pendingQty = qty;
        press.backorderWeeks = lead;
        press.totalOrdered += qty;
        news(s, `\u{1F3ED} \u5E93\u5B58\u544A\u6025\uFF1A\u300A${rel.title}\u300B\u81EA\u52A8\u8FFD\u5355 ${qty.toLocaleString()} \u5F20\uFF08\u4EA4\u671F ${lead} \u5468\uFF09`, "info", `\u9996\u6279 ${press.initialStock.toLocaleString()} \u5F20\u51E0\u4E4E\u552E\u7F44${(press.backorder ?? 0) > 0 ? `\u3001\u6B20\u8D27 ${(press.backorder ?? 0).toLocaleString()} \u5F20` : ""}\uFF1B\u4EE3\u5DE5\u5382\u52A0\u5370 ${qty.toLocaleString()} \u5F20\uFF08$ ${cost.toLocaleString()}\uFF09\uFF0C\u6309\u5F53\u524D\u5236\u9020\u4F53\u91CF\u300C${mfgDef(s).name}\u300D\u4EA4\u671F\u7EA6 ${lead} \u5468\u3002\u5728\u5230\u8D27\u524D\u4ECD\u4F1A\u7EE7\u7EED\u7F3A\u8D27\u6D41\u5931\u9500\u91CF\u2014\u2014\u624B\u52A8\u8FFD\u5355\u66F4\u5FEB\uFF0C\u5347\u7EA7\u5236\u9020\u5916\u5305\u53EF\u7F29\u77ED\u4EA4\u671F\u3002`.replace("$ ", "$"), "player", "\u{1F3ED}");
      }
    }
    if (!press.clearance && age > 40 && press.stock > press.initialStock * 0.6 && press.stock > 500 && !press.overstockWarned) {
      press.overstockWarned = true;
      news(s, `\u{1F4E6} \u300A${rel.title}\u300B\u5E93\u5B58\u79EF\u538B`, "info", `\u53D1\u884C ${age} \u5468\u540E\u4ED3\u5E93\u4ECD\u538B\u7740 ${press.stock.toLocaleString()} \u5F20\uFF08\u9996\u6279 ${press.initialStock.toLocaleString()} \u5F20\u7684 ${Math.round(press.stock / press.initialStock * 100)}%\uFF09\uFF1A\u53EF\u8003\u8651\u5F00\u542F\u300C\u6E05\u4ED3\u7279\u5356\u300D\u56DE\u7B3C\u73B0\u91D1\u3001\u907F\u514D\u4ED3\u50A8\u4E0E\u8DCC\u4EF7\u635F\u5931\u3002`, "player", "\u{1F4E6}");
    }
  }
}
var PHYS;
var init_pressing = __esm({
  "src/game/pressing.ts"() {
    "use strict";
    init_rng();
    init_eras();
    init_releases();
    init_companyplus();
    PHYS = ["rpm78", "vinyl45", "cassingle", "cdsingle", "vinylSingle", "vinylLP", "cassetteAlbum", "cdAlbum", "cdvd"];
  }
});

// src/game/channels.ts
function channelShareAt(id, year) {
  const c = CHANNEL_DEF_MAP[id];
  if (!c) return 0;
  return evalCurve(c.share, year);
}
function retailChannelAvailable(c, year) {
  return year >= c.from && year <= c.to && channelShareAt(c.id, year) > 8e-3;
}
function availableRetailChannels(category, year) {
  return RETAIL_CHANNELS.filter((c) => c.category === category && retailChannelAvailable(c, year)).sort((a, b) => channelShareAt(b.id, year) - channelShareAt(a.id, year));
}
function computeRetailMix(category, year, selected, ctx) {
  const avail = availableRetailChannels(category, year);
  if (!avail.length) return { coverage: 1, demandMult: 1, priceMult: 1, lines: [] };
  const rawTotal = avail.reduce((t, c) => t + channelShareAt(c.id, year), 0) || 1;
  const selSet = new Set(selected ?? avail.map((c) => c.id));
  let coverageRaw = 0;
  const lines = [];
  for (const c of avail) {
    if (!selSet.has(c.id)) continue;
    const share = channelShareAt(c.id, year) / rawTotal;
    coverageRaw += Math.pow(share, 0.72);
    let dm = 1;
    if (ctx.explicit && c.explicitMult != null) dm *= c.explicitMult;
    if (ctx.holidaySeason && c.holidayMult != null) dm *= 1 + (c.holidayMult - 1) * 0.7;
    if (ctx.touring && c.tourMult != null) dm *= 1 + (c.tourMult - 1) * 0.65;
    if (c.diehardMult != null) dm *= 1 + (c.diehardMult - 1) * clamp(ctx.diehardRatio / 0.25, 0.4, 1.6);
    if (c.genres && c.genres[ctx.genre]) dm *= c.genres[ctx.genre];
    const pm = c.priceMult ?? 1;
    lines.push({ id: c.id, name: c.short, share, priceMult: pm, demandMult: dm });
  }
  const fullCoverage = avail.reduce((t, c) => t + Math.pow(channelShareAt(c.id, year) / rawTotal, 0.72), 0) || 1;
  const coverage = clamp(coverageRaw / fullCoverage, 0.3, 1);
  const wSum = lines.reduce((t, l) => t + l.share, 0) || 1;
  let priceMult = 0;
  let demandMult = 0;
  for (const l of lines) {
    const allDm = dmAll(category, year, ctx, l.id);
    priceMult += l.share / wSum * l.priceMult;
    demandMult += (selSet.size ? l.share / wSum : 0) * (l.demandMult / allDm);
  }
  if (!lines.length) return { coverage: 0.3, demandMult: 0.5, priceMult: 1, lines: [] };
  const fullAvg = avail.reduce((t, c) => {
    const share = channelShareAt(c.id, year) / rawTotal;
    return t + share * dmAll(category, year, ctx, c.id);
  }, 0) || 1;
  const selAvgRaw = lines.reduce((t, l) => t + l.share / wSum * l.demandMult, 0);
  const selShare = lines.reduce((t, l) => t + l.share, 0);
  const relDemand = selAvgRaw * 1 / fullAvg;
  return { coverage, demandMult: relDemand, priceMult, lines };
}
function dmAll(category, year, ctx, id) {
  const c = CHANNEL_DEF_MAP[id];
  if (!c) return 1;
  let dm = 1;
  if (ctx.explicit && c.explicitMult != null) dm *= c.explicitMult;
  if (ctx.holidaySeason && c.holidayMult != null) dm *= 1 + (c.holidayMult - 1) * 0.7;
  if (ctx.touring && c.tourMult != null) dm *= 1 + (c.tourMult - 1) * 0.65;
  if (c.diehardMult != null) dm *= 1 + (c.diehardMult - 1) * clamp(ctx.diehardRatio / 0.25, 0.4, 1.6);
  if (c.genres && c.genres[ctx.genre]) dm *= c.genres[ctx.genre];
  return dm;
}
function allocateStreams(year, rawTotal, selected, mixBase, ctx) {
  const rates = streamRates(year);
  const streamPlatforms = availableRetailChannels("stream", year).filter((c) => c.streaming);
  const empty = { paid: 0, ad: 0, programmed: 0, video: 0, total: rawTotal, revenue: 0, discovery: 0, platformTotalShare: 1, lines: [] };
  if (year < 2013 || !streamPlatforms.length || rawTotal <= 0) return empty;
  const rawShares = /* @__PURE__ */ new Map();
  let sumShare = 0;
  for (const p of streamPlatforms) {
    let sh = channelShareAt(p.id, year);
    if (p.id === "spotify") sh *= 1 + ctx.playlistBonus * 0.18;
    if (p.id === "appleMusic") sh *= 1 + ctx.playlistBonus * 0.06;
    if (p.id === "tiktok") sh *= 1 + (ctx.tiktokOn ? 1 : 0) * 0.55 + ctx.videoBonus * 0.06;
    if (p.id === "youtube") sh *= 1 + (ctx.creatorOn ? 1 : 0) * 0.22 + ctx.videoBonus * 0.12;
    if (p.id === "vevo") sh *= 1 + (ctx.mvOn ? 0.35 : 0) + ctx.videoBonus * 0.1;
    if (p.id === "pandora") sh *= 1;
    sh = Math.max(0, sh);
    rawShares.set(p.id, sh);
    sumShare += sh;
  }
  const innerShare = /* @__PURE__ */ new Map();
  for (const p of streamPlatforms) innerShare.set(p.id, (rawShares.get(p.id) ?? 0) / (sumShare || 1));
  const selSet = new Set(selected ?? streamPlatforms.map((p) => p.id));
  let selInner = 0;
  for (const p of streamPlatforms) if (selSet.has(p.id)) selInner += innerShare.get(p.id) ?? 0;
  if (selInner <= 0) return empty;
  const baseAudioFrac = mixBase.paid + mixBase.ad;
  const baseVideoFrac = mixBase.video;
  const baseProgFrac = mixBase.programmed;
  const rows = [];
  for (const p of streamPlatforms) {
    if (!selSet.has(p.id)) continue;
    const w = innerShare.get(p.id) ?? 0;
    if (p.streaming === "audio") rows.push({ p, w, group: "audio", paidShare: evalCurve(p.paidShare ?? [[2e3, 0.5]], year) });
    else if (p.streaming === "programmed") rows.push({ p, w, group: "programmed", paidShare: evalCurve(p.paidShare ?? [[2e3, 0.05]], year) });
    else rows.push({ p, w, group: "video", paidShare: 0 });
  }
  const platformTotalShare = clamp(selInner, 0.15, 1);
  const coverage = clamp(Math.pow(platformTotalShare, 0.82) * 1, 0.25, 1);
  const wAudio = rows.filter((r) => r.group === "audio").reduce((t, r) => t + r.w, 0);
  const wProg = rows.filter((r) => r.group === "programmed").reduce((t, r) => t + r.w, 0);
  const wVideo = rows.filter((r) => r.group === "video").reduce((t, r) => t + r.w, 0);
  const fullGroup = (g) => {
    let t = 0;
    for (const p of streamPlatforms) {
      const w = innerShare.get(p.id) ?? 0;
      if (p.streaming === "audio") {
        if (g === "audio") t += w;
      } else if (p.streaming === "programmed") {
        if (g === "programmed") t += w;
      } else if (g === "video") t += w;
    }
    return t;
  };
  const fAudio = fullGroup("audio") || 1, fProg = fullGroup("programmed") || 1, fVideo = fullGroup("video") || 1;
  const targetMix = {
    audio: baseAudioFrac * (wAudio / fAudio),
    prog: baseProgFrac * (wProg / fProg),
    video: baseVideoFrac * (wVideo / fVideo)
  };
  const tSum = targetMix.audio + targetMix.prog + targetMix.video || 1;
  const totalAvail = rawTotal * coverage;
  const audioTotal = totalAvail * (targetMix.audio / tSum);
  const progTotal = totalAvail * (targetMix.prog / tSum);
  const videoTotal = totalAvail * (targetMix.video / tSum);
  let paid = 0, ad = 0, programmed = 0, video = 0, revenue = 0, discovery = 0;
  const lines = [];
  const fullProgShare = innerShare.get("pandora") ?? 1;
  for (const r of rows) {
    let str = 0, pPaid = 0, pAd = 0, pProg = 0, pVid = 0;
    if (r.group === "audio") {
      const audioSelW = rows.filter((x) => x.group === "audio").reduce((t, x) => t + x.w, 0) || 1;
      str = audioTotal * (r.w / audioSelW);
      const basePaidRatio = baseAudioFrac > 0 ? mixBase.paid / baseAudioFrac : 0.5;
      const ratio = clamp(r.paidShare * 0.72 + basePaidRatio * 0.28, 0.05, 1);
      pPaid = str * ratio;
      pAd = str - pPaid;
    } else if (r.group === "programmed") {
      const progSelW = rows.filter((x) => x.group === "programmed").reduce((t, x) => t + x.w, 0) || 1;
      str = progTotal * (r.w / progSelW);
      pProg = str * (1 - 0.08);
      pAd = str * 0.08;
    } else {
      const vidSelW = rows.filter((x) => x.group === "video").reduce((t, x) => t + x.w, 0) || 1;
      str = videoTotal * (r.w / vidSelW);
      pVid = str;
    }
    paid += pPaid;
    ad += pAd;
    programmed += pProg;
    video += pVid;
    let rev = 0;
    if (r.group === "programmed") rev = (pProg * rates.ad * 0.75 + pAd * rates.ad) * (r.p.payoutMult ?? 0.5);
    else rev = (pPaid * rates.paid + pAd * rates.ad + pVid * rates.video) * (r.p.payoutMult ?? 1);
    revenue += rev;
    const disc = (r.p.discovery ?? 0) * (r.p.id === "spotify" ? 1 + ctx.playlistBonus * 0.6 : r.p.id === "tiktok" ? 1 + (ctx.tiktokOn ? 1 : 0) * 0.8 : 1);
    discovery += disc * (str / (rawTotal * coverage || 1));
    lines.push({ id: r.p.id, name: r.p.short, icon: r.p.icon, streams: str, paid: pPaid, ad: pAd, programmed: pProg, video: pVid, revenue: rev, share: str / (totalAvail || 1) });
  }
  return { paid, ad, programmed, video, total: paid + ad + programmed + video, revenue, discovery, platformTotalShare, lines };
}
var RETAIL_CHANNELS, CHANNEL_DEF_MAP;
var init_channels = __esm({
  "src/game/channels.ts"() {
    "use strict";
    init_rng();
    init_eras();
    RETAIL_CHANNELS = [
      // ---------------- 实体渠道 ----------------
      {
        id: "indieStores",
        name: "\u72EC\u7ACB\u5531\u7247\u5E97",
        short: "\u72EC\u7ACB\u5531\u7247\u5E97",
        icon: "\u{1F3EA}",
        category: "physical",
        from: 1950,
        to: 2060,
        share: [[1950, 0.42], [1960, 0.34], [1970, 0.3], [1980, 0.24], [1990, 0.16], [2e3, 0.1], [2008, 0.08], [2012, 0.1], [2018, 0.14], [2025, 0.18], [2040, 0.2]],
        priceMult: 1,
        explicitMult: 1,
        holidayMult: 1.12,
        tourMult: 1,
        diehardMult: 1.08,
        genres: { rock: 1.12, jazz: 1.15, folk: 1.1, punk: 1.1, metal: 1.08, grunge: 1.1, synthpop: 1.08, country: 0.95, pop: 0.92 },
        desc: "\u8857\u89D2\u7684\u8001\u724C\u5531\u7247\u884C\u4E0E\u9ED1\u80F6\u5E97\uFF0C\u4E50\u8FF7\u6DD8\u789F\u5723\u5730\uFF1A\u5355\u4EF7\u5B9E\u5728\uFF0C\u5BF9\u810F\u6807\u548C\u5B9E\u9A8C\u4F5C\u54C1\u53CB\u597D\uFF0C\u6447\u6EDA/\u7235\u58EB/\u72EC\u7ACB\u97F3\u4E50\u5728\u8FD9\u91CC\u66F4\u5403\u9999\u3002"
      },
      {
        id: "chainRetail",
        name: "\u8FDE\u9501\u96F6\u552E\u4E0E\u767E\u8D27",
        short: "\u8FDE\u9501\u96F6\u552E",
        icon: "\u{1F6D2}",
        category: "physical",
        from: 1950,
        to: 2018,
        share: [[1950, 0.4], [1958, 0.48], [1970, 0.52], [1985, 0.55], [1995, 0.58], [2003, 0.56], [2008, 0.5], [2012, 0.44], [2018, 0.36]],
        priceMult: 0.8,
        explicitMult: 0.72,
        holidayMult: 1.24,
        tourMult: 1,
        diehardMult: 1,
        genres: { pop: 1.08, country: 1.1, rnb: 1.04, rock: 0.98 },
        desc: "\u767E\u8D27\u516C\u53F8\u3001\u8D2D\u7269\u4E2D\u5FC3\u4E0E\u5927\u578B\u8FDE\u9501\u5531\u7247\u533A\uFF1A\u8D70\u91CF\u6700\u5927\uFF0C\u4F46\u8981\u7ED9\u96F6\u552E\u5DE8\u5934\u7EA6 20% \u7684\u6279\u53D1\u6298\u6263\uFF1B\u5927\u578B\u8FDE\u9501\u5E38\u62D2\u552E\u810F\u6807\u5531\u7247\uFF08\u810F\u6807\u9700\u6C42 -28%\uFF09\u300211\u201312 \u6708\u5723\u8BDE\u9001\u793C\u5B63\u9500\u91CF\u5927\u6DA8\u3002"
      },
      {
        id: "liveVenue",
        name: "\u6F14\u51FA\u73B0\u573A\u644A\u4F4D",
        short: "\u73B0\u573A\u644A\u4F4D",
        icon: "\u{1F3AA}",
        category: "physical",
        from: 1950,
        to: 2060,
        share: [[1950, 0.07], [1970, 0.08], [1985, 0.1], [2e3, 0.1], [2015, 0.12], [2030, 0.12]],
        priceMult: 1.05,
        explicitMult: 1.05,
        holidayMult: 1,
        tourMult: 1.6,
        diehardMult: 1.18,
        genres: { rock: 1.1, country: 1.08, metal: 1.15, punk: 1.12, hiphop: 1.05 },
        desc: "\u5DE1\u6F14\u4E0E\u7B7E\u552E\u73B0\u573A\u76F4\u63A5\u5356\u7ED9\u6B4C\u8FF7\uFF1A\u6BDB\u5229\u597D\u3001\u6B7B\u5FE0\u7C89\u6700\u7231\uFF0C\u53EA\u6709\u827A\u4EBA\u6B63\u5728\u8DD1\u5DE1\u6F14\uFF08\u5DE1\u6F14\u6E20\u9053\u5F00\u542F\uFF09\u65F6\u624D\u80FD\u53D1\u6325\u5A01\u529B\u3002"
      },
      {
        id: "directStore",
        name: "\u5B98\u7F51 / \u90AE\u8D2D\u76F4\u8425",
        short: "\u5B98\u7F51\u76F4\u8425",
        icon: "\u{1F4E6}",
        category: "physical",
        from: 1950,
        to: 2060,
        share: [[1950, 0.05], [1970, 0.06], [1995, 0.08], [2005, 0.1], [2015, 0.14], [2020, 0.2], [2030, 0.22]],
        priceMult: 1.38,
        explicitMult: 1.1,
        holidayMult: 1.15,
        tourMult: 1,
        diehardMult: 1.3,
        genres: {},
        desc: "\u90AE\u8D2D\u5E7F\u544A\u3001\u7C89\u4E1D\u4FF1\u4E50\u90E8\u4E0E\u5B98\u7F51\u9650\u91CF\u76F4\u8425\uFF08\u7B7E\u540D\u7248\u3001\u591A\u5C01\u9762\u3001\u5F69\u80F6\uFF09\uFF1A\u6CA1\u6709\u4E2D\u95F4\u5546\uFF0C\u5355\u5F20\u6536\u5165\u6700\u9AD8\uFF1B2020 \u5E74\u4EE3\u66F4\u6210\u4E3A\u6B7B\u5FE0\u7C89\u62A2\u8D2D\u591A\u7248\u672C\u7684\u4E3B\u9635\u5730\u3002"
      },
      // ---------------- 数字下载 ----------------
      {
        id: "itunes",
        name: "iTunes \u6570\u5B57\u5546\u5E97",
        short: "iTunes",
        icon: "\u{1F3B5}",
        category: "digital",
        from: 2004,
        to: 2030,
        share: [[2004, 0.95], [2008, 0.9], [2010, 0.86], [2012, 0.8], [2014, 0.7], [2016, 0.58], [2018, 0.5], [2020, 0.45], [2030, 0.4]],
        priceMult: 1,
        explicitMult: 0.98,
        holidayMult: 1.1,
        diehardMult: 1,
        genres: { pop: 1.06, rock: 1.02, country: 1.02, hiphop: 0.98 },
        desc: "\u82F9\u679C iTunes \u5546\u5E97\uFF1A2004 \u5E74\u540E\u6570\u5B57\u4E0B\u8F7D\u7684\u7EDD\u5BF9\u4E3B\u89D2\uFF0C99 \u7F8E\u5206\u4E00\u9996\u30019.99 \u7F8E\u5143\u4E00\u5F20\u30022008\u20132016 \u5E74\u53EF\u4EE5\u201C\u5305\u4E0B\u6574\u4E2A iTunes \u9996\u9875\u201D\u505A\u89C6\u89C9\u4E13\u8F91\u5F0F\u7A81\u88AD\u3002"
      },
      {
        id: "amazonDigital",
        name: "\u4E9A\u9A6C\u900A\u6570\u5B57\u97F3\u4E50",
        short: "\u4E9A\u9A6C\u900A\u4E0B\u8F7D",
        icon: "\u{1F6CD}\uFE0F",
        category: "digital",
        from: 2005,
        to: 2030,
        share: [[2005, 0.05], [2008, 0.12], [2012, 0.18], [2016, 0.26], [2020, 0.3], [2030, 0.3]],
        priceMult: 0.9,
        explicitMult: 1,
        holidayMult: 1.15,
        diehardMult: 1,
        genres: { rock: 1.06, country: 1.06, metal: 1.05 },
        desc: "\u4E9A\u9A6C\u900A MP3 \u5546\u5E97\uFF1A\u7ECF\u5E38\u6253\u6298\u4FC3\u9500\uFF0C\u4EF7\u683C\u7565\u4F4E\uFF08\u5355\u5F20\u6536\u5165 -10%\uFF09\uFF1B\u9002\u5408\u914D\u5408\u9650\u65F6\u6298\u6263\u51B2\u9996\u5468\u9500\u91CF\u3002"
      },
      {
        id: "directDigital",
        name: "\u5B98\u7F51\u6570\u5B57\u76F4\u8425",
        short: "\u5B98\u7F51\u6570\u4E13",
        icon: "\u{1F4BE}",
        category: "digital",
        from: 2005,
        to: 2060,
        share: [[2005, 0.04], [2010, 0.06], [2015, 0.08], [2020, 0.1], [2030, 0.1]],
        priceMult: 1.22,
        explicitMult: 1.05,
        holidayMult: 1.05,
        diehardMult: 1.25,
        genres: {},
        desc: "\u901A\u8FC7\u5B98\u7F51\u6216\u7C89\u4E1D\u4FF1\u4E50\u90E8\u76F4\u63A5\u552E\u5356\u6570\u5B57\u4E13\u8F91/\u5355\u66F2\uFF08\u542B\u72EC\u5BB6\u9644\u8D60\u5185\u5BB9\uFF09\uFF1A\u5355\u5F20\u6536\u5165\u6700\u9AD8\uFF0C\u4F46\u53EA\u9760\u6B7B\u5FE0\u7C89\u8D70\u91CF\u3002"
      },
      // ---------------- 流媒体平台 ----------------
      {
        id: "spotify",
        name: "Spotify\uFF08\u58F0\u7834\u5929\uFF09",
        short: "Spotify",
        icon: "\u{1F7E2}",
        category: "stream",
        from: 2008,
        to: 2060,
        share: [[2008, 0.06], [2010, 0.14], [2012, 0.22], [2014, 0.3], [2016, 0.36], [2018, 0.38], [2020, 0.4], [2025, 0.4], [2035, 0.4]],
        streaming: "audio",
        paidShare: [[2008, 0.2], [2012, 0.22], [2014, 0.28], [2016, 0.36], [2018, 0.44], [2020, 0.5], [2024, 0.56], [2035, 0.6]],
        payoutMult: 0.92,
        discovery: 0.06,
        desc: "\u5168\u7403\u6700\u5927\u97F3\u9891\u6D41\u5A92\u4F53\uFF1A\u4ED8\u8D39\u8BA2\u9605\u4E0E\u514D\u8D39\u5E7F\u544A\u6863\u5E76\u5B58\uFF08\u5E7F\u544A\u6863\u5360\u6BD4\u968F\u5E74\u4EFD\u4E0B\u964D\uFF09\u3002\u6B4C\u5355\u63A8\u8350\u4E0E\u7B97\u6CD5\u52A9\u63A8\u7684\u6838\u5FC3\u6218\u573A\uFF0C\u6D41\u5A92\u4F53\u5BA3\u4F20\u6E20\u9053\u5728\u8FD9\u91CC\u6548\u679C\u6700\u597D\u3002"
      },
      {
        id: "appleMusic",
        name: "Apple Music",
        short: "Apple Music",
        icon: "\u{1F34E}",
        category: "stream",
        from: 2015,
        to: 2060,
        share: [[2015, 0.1], [2016, 0.16], [2018, 0.2], [2020, 0.24], [2025, 0.28], [2035, 0.3]],
        streaming: "audio",
        paidShare: [[2015, 1], [2060, 1]],
        payoutMult: 1.28,
        discovery: 0.02,
        genres: { hiphop: 1.12, rnb: 1.1, pop: 1.06, latin: 1.05, rock: 0.96, country: 0.95 },
        desc: "\u82F9\u679C\u7684\u5168\u4ED8\u8D39\u8BA2\u9605\u5E73\u53F0\uFF1A\u6CA1\u6709\u5E7F\u544A\u6863\uFF0C\u5355\u6B21\u64AD\u653E\u5206\u6210\u6700\u9AD8\uFF08\xD71.28\uFF09\uFF0C\u563B\u54C8/R&B/\u6D41\u884C\u542C\u4F17\u5C24\u5176\u96C6\u4E2D\uFF1B\u7F3A\u70B9\u662F\u7F3A\u5C11\u514D\u8D39\u7528\u6237\u7684\u53E3\u7891\u6269\u6563\u3002"
      },
      {
        id: "amazonMusic",
        name: "Amazon Music",
        short: "Amazon Music",
        icon: "\u{1F50A}",
        category: "stream",
        from: 2016,
        to: 2060,
        share: [[2016, 0.06], [2018, 0.1], [2020, 0.12], [2025, 0.12], [2035, 0.12]],
        streaming: "audio",
        paidShare: [[2016, 0.65], [2020, 0.72], [2035, 0.78]],
        payoutMult: 0.95,
        discovery: 0.015,
        desc: "\u4E9A\u9A6C\u900A\u7684\u6D41\u5A92\u4F53\u670D\u52A1\uFF1A\u4ED8\u8D39\u5360\u6BD4\u9AD8\uFF0C\u4E0E\u667A\u80FD\u97F3\u7BB1\u6DF1\u5EA6\u7ED1\u5B9A\uFF0C\u5355\u6B21\u5206\u6210\u7565\u4F4E\u4E8E Apple Music\u3002"
      },
      {
        id: "pandora",
        name: "Pandora \u7C7B\u7F51\u7EDC\u7535\u53F0",
        short: "Pandora \u7535\u53F0",
        icon: "\u{1F4FB}",
        category: "stream",
        from: 2013,
        to: 2035,
        share: [[2013, 0.34], [2015, 0.3], [2017, 0.22], [2018, 0.14], [2020, 0.08], [2025, 0.04], [2035, 0.02]],
        streaming: "programmed",
        paidShare: [[2013, 0.04], [2018, 0.08], [2035, 0.1]],
        payoutMult: 0.34,
        discovery: 0.01,
        desc: "\u7B97\u6CD5\u7F51\u7EDC\u7535\u53F0\uFF08\u7A0B\u5E8F\u5316\u88AB\u52A8\u64AD\u653E\uFF09\uFF1A\u4E0D\u80FD\u70B9\u6B4C\uFF0C\u53EA\u6309\u53E3\u5473\u63A8\u9001\u30022018 \u5E74\u8D77\u5728 Hot 100 \u6743\u91CD\u53EA\u6709\u4ED8\u8D39\u6D41\u7684\u4E00\u534A\uFF0C\u5355\u6B21\u5206\u6210\u5F88\u4F4E\uFF0C\u4F46\u80FD\u8BA9\u6B4C\u66F2\u89E6\u8FBE\u88AB\u52A8\u6536\u542C\u4EBA\u7FA4\u3002"
      },
      {
        id: "youtube",
        name: "YouTube",
        short: "YouTube",
        icon: "\u25B6\uFE0F",
        category: "stream",
        from: 2008,
        to: 2060,
        share: [[2008, 0.02], [2010, 0.06], [2012, 0.12], [2014, 0.18], [2016, 0.24], [2018, 0.26], [2020, 0.28], [2025, 0.3], [2035, 0.3]],
        streaming: "video",
        paidShare: [[2008, 0], [2060, 0]],
        payoutMult: 0.72,
        discovery: 0.07,
        desc: "\u5168\u7403\u6700\u5927\u89C6\u9891\u5E73\u53F0\uFF1A\u5B98\u65B9 MV\u3001\u6B4C\u8BCD\u89C6\u9891\u4E0E\u7F51\u7EA2\u6076\u641E/UGC \u5185\u5BB9\u7684\u4E3B\u573A\u3002\u5E7F\u544A\u652F\u6301\uFF0C\u5355\u6B21\u5206\u6210\u5F88\u4F4E\uFF0C\u4F46\u8986\u76D6\u6781\u5E7F\u2014\u20142010 \u5E74\u4EE3\u8BA1\u5165 Hot 100 \u7684\u89C6\u9891\u6743\u91CD\u6781\u9AD8\uFF0C\u4E0E\u7F51\u7EA2\u5408\u4F5C\u89C6\u9891\u3001\u5B98\u65B9 MV \u6E20\u9053\u5F3A\u8054\u52A8\u3002"
      },
      {
        id: "vevo",
        name: "Vevo \u5B98\u65B9\u97F3\u4E50\u89C6\u9891",
        short: "Vevo",
        icon: "\u{1F3AC}",
        category: "stream",
        from: 2009,
        to: 2035,
        share: [[2009, 0.04], [2011, 0.08], [2013, 0.12], [2015, 0.16], [2017, 0.17], [2019, 0.14], [2022, 0.1], [2035, 0.07]],
        streaming: "video",
        paidShare: [[2009, 0], [2060, 0]],
        payoutMult: 1.02,
        discovery: 0.035,
        desc: "\u5B98\u65B9\u97F3\u4E50\u89C6\u9891\u5E73\u53F0\uFF08\u4E0E Vevo \u7C7B\u8BA4\u8BC1\u9891\u9053\uFF09\uFF1A\u89C2\u4F17\u5B8C\u6574\u770B\u5B8C\u7387\u9AD8\uFF0C\u5355\u6B21\u5206\u6210\u9AD8\u4E8E\u666E\u901A YouTube \u89C6\u9891\uFF08\xD71.02\uFF09\uFF0C\u9700\u8981\u5B98\u65B9 MV \u6295\u653E\u914D\u5408\u3002"
      },
      {
        id: "tiktok",
        name: "TikTok \u77ED\u89C6\u9891",
        short: "TikTok",
        icon: "\u{1F3B5}",
        category: "stream",
        from: 2018,
        to: 2060,
        share: [[2018, 0.04], [2019, 0.08], [2020, 0.15], [2021, 0.22], [2022, 0.28], [2024, 0.34], [2027, 0.38], [2035, 0.42]],
        streaming: "short",
        paidShare: [[2018, 0], [2060, 0]],
        payoutMult: 0.16,
        discovery: 0.1,
        desc: "\u77ED\u89C6\u9891\u5E73\u53F0\uFF1A\u5355\u6B21\u64AD\u653E\u672C\u8EAB\u51E0\u4E4E\u4E0D\u8D5A\u94B1\uFF08\xD70.16\uFF09\uFF0C\u4E0D\u7B97\u8FDB\u4E13\u8F91 SEA\uFF082026 \u65B0\u89C4\u91CC\u5C5E\u4E8E UGC/\u975E\u5B98\u65B9\uFF09\uFF0C\u4F46\u5B83\u662F\u8FD9\u4E2A\u65F6\u4EE3\u6700\u5F3A\u7684\u9020\u661F\u673A\u5668\u2014\u2014\u5E26\u6765\u989D\u5916\u70ED\u5EA6\u3001\u64AD\u653E\u91CF\u4E0E\u75C5\u6BD2\u5F0F\u7206\u53D1\uFF08\u4E0E TikTok \u8425\u9500\u6E20\u9053\u5F3A\u8054\u52A8\uFF09\u3002"
      }
    ];
    CHANNEL_DEF_MAP = Object.fromEntries(RETAIL_CHANNELS.map((c) => [c.id, c]));
  }
});

// src/game/staff.ts
function salaryFor(role, skill) {
  const base = ROLE_MAP[role]?.salaryBase ?? 2200;
  return Math.round(base * (0.55 + skill * 0.2) / 10) * 10;
}
function feeFor(role, skill, year) {
  const base = ROLE_MAP[role]?.salaryBase ?? 2200;
  return Math.round(base * (1.2 + skill * 0.65) * dollarScale(year) / 100) * 100;
}
function staffBio(role, skill, style, specialty, rng) {
  const stars = "\u2605".repeat(skill) + "\u2606".repeat(5 - skill);
  const grade = skill >= 5 ? "\u4E1A\u5185\u4F20\u5947\u7EA7" : skill === 4 ? "\u4E00\u7EBF\u8D44\u6DF1" : skill === 3 ? "\u7ECF\u9A8C\u4E30\u5BCC" : skill === 2 ? "\u8E0F\u5B9E\u80AF\u5E72" : "\u521D\u51FA\u8305\u5E90";
  if (role === "manager") return `${stars} ${grade}\u7ECF\u7EAA\u4EBA\uFF0C\u5E26\u4EBA\u98CE\u683C\u300C${style}\u300D${specialty ? `\uFF0C\u5C24\u5176\u61C2${GENRES.find((g) => g.id === specialty)?.name}\u827A\u4EBA` : ""}\u3002\u540D\u4E0B\u6700\u591A\u540C\u65F6\u5E26 3 \u4E2A\u827A\u4EBA/\u7EC4\u5408\u3002`;
  if (role === "head") return `${stars} ${grade}\u5382\u724C\u4E3B\u7406\u4EBA\uFF0C\u7ECF\u8425\u7406\u5FF5\u300C${style}\u300D\uFF0C\u64C5\u957F\u628A\u5382\u724C\u5B9A\u4F4D\u8F6C\u5316\u4E3A\u4F5C\u54C1\u53E3\u7891\u4E0E\u9500\u91CF\u3002`;
  return `${stars} ${grade}${ROLE_MAP[role]?.title ?? "\u5458\u5DE5"}\uFF0C${rng ? "\u5728\u5708\u5185\u6478\u722C\u6EDA\u6253\u591A\u5E74" : "\u7ECF\u9A8C\u4E30\u5BCC"}\uFF0C\u80FD\u529B\u968F\u661F\u7EA7\u63D0\u5347\u3002`;
}
function generateStaffCandidates(s, rng, count = 4, forcedRoles) {
  const year = s.date.year;
  const roles = ["manager", "head", "booking", "promo", "production", "release", "finance"];
  const out = [];
  for (let i = 0; i < count; i++) {
    const role = forcedRoles?.[i] ?? rng.weighted(roles.map((r) => ({ value: r, weight: r === "head" ? s.imprints.length > 1 ? 1.2 : 0.6 : r === "manager" ? 1.5 : 1 })));
    const skill = rng.weighted([
      { value: 1, weight: 10 },
      { value: 2, weight: 24 },
      { value: 3, weight: 34 },
      { value: 4, weight: 22 + Math.min(8, s.label.fame * 0.12) },
      { value: 5, weight: 5 + Math.min(8, s.label.fame * 0.1) }
    ]);
    const style = role === "manager" ? rng.pick([...AGENT_STYLES]) : role === "head" ? rng.pick([...HEAD_FOCUS]) : "";
    const specialty = role === "manager" || role === "head" || role === "production" ? rng.pick(GENRES).id : void 0;
    const salary = salaryFor(role, skill);
    const fee = feeFor(role, skill, year);
    const member = {
      id: `st${s.seq++}`,
      role,
      name: genStaffName(rng),
      skill,
      salary,
      trait: style || "\u656C\u4E1A",
      bio: "",
      look: randomLook(rng),
      fee,
      style,
      capacity: role === "manager" ? 3 : void 0,
      assignedArtistIds: role === "manager" ? [] : void 0,
      specialtyGenre: specialty
    };
    member.bio = staffBio(role, skill, style || "\u656C\u4E1A", specialty, rng);
    out.push(member);
  }
  return out;
}
function agentOf(s, artistOrId) {
  const id = typeof artistOrId === "string" ? artistOrId : artistOrId.id;
  for (const st of s.staff) {
    if (st.role === "manager" && st.assignedArtistIds?.includes(id)) return st;
  }
  return null;
}
function headOfImprint(s, imprintId) {
  const imp = s.imprints.find((i) => i.id === imprintId);
  if (!imp?.headStaffId) return null;
  return s.staff.find((x) => x.id === imp.headStaffId) ?? null;
}
function imprintHeadBonus(s, imprintId) {
  if (!imprintId) return { quality: 0, revenueMult: 1 };
  const h = headOfImprint(s, imprintId);
  if (!h || !h.enabled) return { quality: 0, revenueMult: 1 };
  return { quality: h.skill * 0.6, revenueMult: 1 + h.skill * 0.012 };
}
function starsText(skill) {
  return "\u2605".repeat(clamp(skill, 0, 5)) + "\u2606".repeat(5 - clamp(skill, 0, 5));
}
function officeDef(level) {
  return OFFICES[clamp(level, 0, OFFICES.length - 1)];
}
function rentFor(s) {
  return Math.round(officeDef(s.officeLevel).rentBase * dollarScale(s.date.year));
}
var AGENT_STYLES, HEAD_FOCUS, BOSS_AGENT_CAP;
var init_staff = __esm({
  "src/game/staff.ts"() {
    "use strict";
    init_rng();
    init_eras();
    init_genres();
    init_content();
    init_avatar();
    init_names();
    AGENT_STYLES = ["\u7A33\u5065\u578B", "\u8FDB\u653B\u578B", "\u521B\u4F5C\u578B", "\u6D41\u91CF\u578B"];
    HEAD_FOCUS = ["\u5747\u8861\u7ECF\u8425", "\u91D1\u66F2\u5BFC\u5411", "\u827A\u672F\u53E3\u7891", "\u65B0\u661F\u6316\u6398"];
    BOSS_AGENT_CAP = 3;
  }
});

// src/game/multicharts.ts
function marketSpec(market) {
  return MARKET_CHARTS.find((m) => m.market === market);
}
function chartTitleFor(market, kind, year) {
  const m = marketSpec(market);
  const name = m?.name ?? market;
  if (market === "us") return kind === "single" ? "Hot 100 \u5355\u66F2\u699C" : kind === "album" ? "Billboard 200 \u4E13\u8F91\u699C" : year < 1997 ? "\u97F3\u4E50\u5F55\u50CF\u5E26\u9500\u91CF\u699C\uFF08VHS\uFF09" : year < 2006 ? "\u97F3\u4E50 DVD \u9500\u91CF\u699C" : year < 2015 ? "\u97F3\u4E50 Blu-ray / DVD \u699C" : "\u97F3\u4E50\u5F71\u50CF\u6536\u85CF\u699C";
  if (market === "japan") return kind === "single" ? "Oricon \u5355\u66F2\u5468\u699C" : kind === "album" ? "Oricon \u4E13\u8F91\u5468\u699C" : year < 1999 ? "Oricon \u97F3\u4E50\u5F55\u50CF\u5E26\u699C\uFF08VHS/LD\uFF09" : "Oricon DVD/\u84DD\u5149\u5468\u699C";
  if (market === "korea") return "Circle \u7EFC\u5408\u9500\u91CF\u699C\uFF08\u5355\u66F2+EP+\u4E13\u8F91\uFF09";
  if (kind === "dvd") return `${name} \xB7 \u97F3\u4E50\u5F71\u50CF\u699C`;
  return kind === "single" ? `${name} \xB7 \u5355\u66F2\u699C` : `${name} \xB7 \u4E13\u8F91\u699C`;
}
var MARKET_CHARTS;
var init_multicharts = __esm({
  "src/game/multicharts.ts"() {
    "use strict";
    MARKET_CHARTS = [
      { market: "us", name: "\u7F8E\u56FD Billboard", flag: "\u{1F1FA}\u{1F1F8}", charts: ["single", "album", "dvd"], hasRadio: true, videoStartYear: 1985, notes: "Hot 100\uFF08\u9500\u91CF+\u7535\u53F0+\u6D41\u5A92\u4F53\uFF0C\u5E74\u4EE3\u6298\u7B97/2026 \u65B0\u89C4\uFF09+ Billboard 200\uFF08\u6D88\u8D39\u91CF\u542B TEA/SEA\uFF09+ \u5F71\u50CF\u699C\u72EC\u7ACB\u3002\u5168\u533A\u552F\u4E00\u8BA1\u7535\u53F0\u3002" },
      { market: "japan", name: "\u65E5\u672C Oricon", flag: "\u{1F1EF}\u{1F1F5}", charts: ["single", "album", "dvd"], purePhysical: true, hasRadio: false, videoStartYear: 1984, notes: "\u7EAF\u5B9E\u4F53\u5B9E\u9500\uFF1A\u5355\u66F2/\u4E13\u8F91/\u5F71\u50CF\u5206\u5F00\u6392\uFF1B\u6570\u5B57\u4E0B\u8F7D\u3001\u6D41\u5A92\u4F53\u3001\u7535\u53F0\u5747\u4E0D\u8BA1\u3002\u914D\u4FE1\u7A7A\u524D\u3001\u5356\u6C14\u4E0E\u8FDE\u53D1\u4F01\u5212\u8FD0\u4F5C\u3002" },
      { market: "uk", name: "\u82F1\u56FD Official Charts", flag: "\u{1F1EC}\u{1F1E7}", charts: ["single", "album", "dvd"], hasRadio: false, videoStartYear: 1985, notes: "\u9500\u91CF/\u4E0B\u8F7D+\u6D41\u5A92\u4F53\uFF08\u7EA6 2004 \u8D77\u4E0B\u8F7D\u30012014 \u8D77\u97F3\u9891\u6D41\u3001\u5728\u699C 10 \u5468\u4E0B\u6ED1\u89E6\u53D1 ACR \u6298\u7B97\u51CF\u534A\uFF09\uFF1B\u4E0D\u8BA1\u7535\u53F0\u3002" },
      { market: "europe", name: "\u6B27\u6D32\u5927\u9646 European Charts", flag: "\u{1F1EA}\u{1F1FA}", charts: ["single", "album", "dvd"], hasRadio: false, videoStartYear: 1986, notes: "\u591A\u8BED\u8A00\u5E02\u573A\uFF1A\u5B9E\u4F53\u5360\u6BD4\u9AD8\uFF0C2012\u20132016 \u9646\u7EED\u5E76\u5165\u6D41\u5A92\u4F53\uFF08\u4ED8\u8D39\u9AD8\u6743\u91CD\u3001\u5E7F\u544A\u6298\u51CF\u3001\u89C6\u9891\u4F4E\u6743\uFF09\uFF1B\u4E0D\u8BA1\u7535\u53F0\u3002" },
      { market: "korea", name: "\u97E9\u56FD Circle \u7EFC\u5408\u699C", flag: "\u{1F1F0}\u{1F1F7}", charts: ["combined"], purePhysical: true, hasRadio: false, notes: "\u5355\u66F2+EP+\u4E13\u8F91\u5408\u5E76 1 \u4E2A\u699C\uFF0C\u7EAF\u5B9E\u4F53\u5B9E\u9500\uFF1B\u97F3\u6E90/\u4E0B\u8F7D/\u6D41\u5A92\u4F53/\u7535\u53F0\u5747\u4E0D\u8BA1\u3002\u7C89\u4E1D\u56E2\u8D2D\u3001\u5C0F\u5361/\u7279\u5178\u63A8\u52A8\u3002" },
      { market: "latam", name: "\u62C9\u4E01\u7F8E\u6D32", flag: "\u{1F30E}", charts: ["single", "album"], hasRadio: false, notes: "\u6D41\u5A92\u4F53\u4E3B\u5BFC\uFF08\u5E7F\u544A/\u89C6\u9891\u6D41\u6743\u91CD\u9AD8\u3001\u77ED\u89C6\u9891\u52A0\u6210\uFF09\uFF0C\u5B9E\u4F53\u4E0E\u4E0B\u8F7D\u5360\u6BD4\u4F4E\uFF1B\u4E0D\u8BA1\u7535\u53F0\u3002" },
      { market: "anz", name: "\u6FB3\u65B0\uFF08ARIA/RMNZ\uFF09", flag: "\u{1F30F}", charts: ["single", "album"], hasRadio: false, notes: "\u7EA6 2014\u20132015 \u5E76\u5165\u6D41\u5A92\u4F53\uFF08\u4ED8\u8D39\u5168\u6743/\u5E7F\u544A\u6298\u51CF\uFF09\uFF1B\u5B9E\u4F53\u4E0E\u5F69\u80F6\u7A33\u5065\uFF1B\u4E0D\u8BA1\u7535\u53F0\u3002" }
    ];
  }
});

// node_modules/lz-string/libs/lz-string.js
var require_lz_string = __commonJS({
  "node_modules/lz-string/libs/lz-string.js"(exports, module) {
    var LZString = function() {
      var f = String.fromCharCode;
      var keyStrBase64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=";
      var keyStrUriSafe = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+-$";
      var baseReverseDic = {};
      function getBaseValue(alphabet, character) {
        if (!baseReverseDic[alphabet]) {
          baseReverseDic[alphabet] = {};
          for (var i = 0; i < alphabet.length; i++) {
            baseReverseDic[alphabet][alphabet.charAt(i)] = i;
          }
        }
        return baseReverseDic[alphabet][character];
      }
      var LZString2 = {
        compressToBase64: function(input) {
          if (input == null) return "";
          var res = LZString2._compress(input, 6, function(a) {
            return keyStrBase64.charAt(a);
          });
          switch (res.length % 4) {
            default:
            case 0:
              return res;
            case 1:
              return res + "===";
            case 2:
              return res + "==";
            case 3:
              return res + "=";
          }
        },
        decompressFromBase64: function(input) {
          if (input == null) return "";
          if (input == "") return null;
          return LZString2._decompress(input.length, 32, function(index) {
            return getBaseValue(keyStrBase64, input.charAt(index));
          });
        },
        compressToUTF16: function(input) {
          if (input == null) return "";
          return LZString2._compress(input, 15, function(a) {
            return f(a + 32);
          }) + " ";
        },
        decompressFromUTF16: function(compressed) {
          if (compressed == null) return "";
          if (compressed == "") return null;
          return LZString2._decompress(compressed.length, 16384, function(index) {
            return compressed.charCodeAt(index) - 32;
          });
        },
        //compress into uint8array (UCS-2 big endian format)
        compressToUint8Array: function(uncompressed) {
          var compressed = LZString2.compress(uncompressed);
          var buf = new Uint8Array(compressed.length * 2);
          for (var i = 0, TotalLen = compressed.length; i < TotalLen; i++) {
            var current_value = compressed.charCodeAt(i);
            buf[i * 2] = current_value >>> 8;
            buf[i * 2 + 1] = current_value % 256;
          }
          return buf;
        },
        //decompress from uint8array (UCS-2 big endian format)
        decompressFromUint8Array: function(compressed) {
          if (compressed === null || compressed === void 0) {
            return LZString2.decompress(compressed);
          } else {
            var buf = new Array(compressed.length / 2);
            for (var i = 0, TotalLen = buf.length; i < TotalLen; i++) {
              buf[i] = compressed[i * 2] * 256 + compressed[i * 2 + 1];
            }
            var result = [];
            buf.forEach(function(c) {
              result.push(f(c));
            });
            return LZString2.decompress(result.join(""));
          }
        },
        //compress into a string that is already URI encoded
        compressToEncodedURIComponent: function(input) {
          if (input == null) return "";
          return LZString2._compress(input, 6, function(a) {
            return keyStrUriSafe.charAt(a);
          });
        },
        //decompress from an output of compressToEncodedURIComponent
        decompressFromEncodedURIComponent: function(input) {
          if (input == null) return "";
          if (input == "") return null;
          input = input.replace(/ /g, "+");
          return LZString2._decompress(input.length, 32, function(index) {
            return getBaseValue(keyStrUriSafe, input.charAt(index));
          });
        },
        compress: function(uncompressed) {
          return LZString2._compress(uncompressed, 16, function(a) {
            return f(a);
          });
        },
        _compress: function(uncompressed, bitsPerChar, getCharFromInt) {
          if (uncompressed == null) return "";
          var i, value, context_dictionary = {}, context_dictionaryToCreate = {}, context_c = "", context_wc = "", context_w = "", context_enlargeIn = 2, context_dictSize = 3, context_numBits = 2, context_data = [], context_data_val = 0, context_data_position = 0, ii;
          for (ii = 0; ii < uncompressed.length; ii += 1) {
            context_c = uncompressed.charAt(ii);
            if (!Object.prototype.hasOwnProperty.call(context_dictionary, context_c)) {
              context_dictionary[context_c] = context_dictSize++;
              context_dictionaryToCreate[context_c] = true;
            }
            context_wc = context_w + context_c;
            if (Object.prototype.hasOwnProperty.call(context_dictionary, context_wc)) {
              context_w = context_wc;
            } else {
              if (Object.prototype.hasOwnProperty.call(context_dictionaryToCreate, context_w)) {
                if (context_w.charCodeAt(0) < 256) {
                  for (i = 0; i < context_numBits; i++) {
                    context_data_val = context_data_val << 1;
                    if (context_data_position == bitsPerChar - 1) {
                      context_data_position = 0;
                      context_data.push(getCharFromInt(context_data_val));
                      context_data_val = 0;
                    } else {
                      context_data_position++;
                    }
                  }
                  value = context_w.charCodeAt(0);
                  for (i = 0; i < 8; i++) {
                    context_data_val = context_data_val << 1 | value & 1;
                    if (context_data_position == bitsPerChar - 1) {
                      context_data_position = 0;
                      context_data.push(getCharFromInt(context_data_val));
                      context_data_val = 0;
                    } else {
                      context_data_position++;
                    }
                    value = value >> 1;
                  }
                } else {
                  value = 1;
                  for (i = 0; i < context_numBits; i++) {
                    context_data_val = context_data_val << 1 | value;
                    if (context_data_position == bitsPerChar - 1) {
                      context_data_position = 0;
                      context_data.push(getCharFromInt(context_data_val));
                      context_data_val = 0;
                    } else {
                      context_data_position++;
                    }
                    value = 0;
                  }
                  value = context_w.charCodeAt(0);
                  for (i = 0; i < 16; i++) {
                    context_data_val = context_data_val << 1 | value & 1;
                    if (context_data_position == bitsPerChar - 1) {
                      context_data_position = 0;
                      context_data.push(getCharFromInt(context_data_val));
                      context_data_val = 0;
                    } else {
                      context_data_position++;
                    }
                    value = value >> 1;
                  }
                }
                context_enlargeIn--;
                if (context_enlargeIn == 0) {
                  context_enlargeIn = Math.pow(2, context_numBits);
                  context_numBits++;
                }
                delete context_dictionaryToCreate[context_w];
              } else {
                value = context_dictionary[context_w];
                for (i = 0; i < context_numBits; i++) {
                  context_data_val = context_data_val << 1 | value & 1;
                  if (context_data_position == bitsPerChar - 1) {
                    context_data_position = 0;
                    context_data.push(getCharFromInt(context_data_val));
                    context_data_val = 0;
                  } else {
                    context_data_position++;
                  }
                  value = value >> 1;
                }
              }
              context_enlargeIn--;
              if (context_enlargeIn == 0) {
                context_enlargeIn = Math.pow(2, context_numBits);
                context_numBits++;
              }
              context_dictionary[context_wc] = context_dictSize++;
              context_w = String(context_c);
            }
          }
          if (context_w !== "") {
            if (Object.prototype.hasOwnProperty.call(context_dictionaryToCreate, context_w)) {
              if (context_w.charCodeAt(0) < 256) {
                for (i = 0; i < context_numBits; i++) {
                  context_data_val = context_data_val << 1;
                  if (context_data_position == bitsPerChar - 1) {
                    context_data_position = 0;
                    context_data.push(getCharFromInt(context_data_val));
                    context_data_val = 0;
                  } else {
                    context_data_position++;
                  }
                }
                value = context_w.charCodeAt(0);
                for (i = 0; i < 8; i++) {
                  context_data_val = context_data_val << 1 | value & 1;
                  if (context_data_position == bitsPerChar - 1) {
                    context_data_position = 0;
                    context_data.push(getCharFromInt(context_data_val));
                    context_data_val = 0;
                  } else {
                    context_data_position++;
                  }
                  value = value >> 1;
                }
              } else {
                value = 1;
                for (i = 0; i < context_numBits; i++) {
                  context_data_val = context_data_val << 1 | value;
                  if (context_data_position == bitsPerChar - 1) {
                    context_data_position = 0;
                    context_data.push(getCharFromInt(context_data_val));
                    context_data_val = 0;
                  } else {
                    context_data_position++;
                  }
                  value = 0;
                }
                value = context_w.charCodeAt(0);
                for (i = 0; i < 16; i++) {
                  context_data_val = context_data_val << 1 | value & 1;
                  if (context_data_position == bitsPerChar - 1) {
                    context_data_position = 0;
                    context_data.push(getCharFromInt(context_data_val));
                    context_data_val = 0;
                  } else {
                    context_data_position++;
                  }
                  value = value >> 1;
                }
              }
              context_enlargeIn--;
              if (context_enlargeIn == 0) {
                context_enlargeIn = Math.pow(2, context_numBits);
                context_numBits++;
              }
              delete context_dictionaryToCreate[context_w];
            } else {
              value = context_dictionary[context_w];
              for (i = 0; i < context_numBits; i++) {
                context_data_val = context_data_val << 1 | value & 1;
                if (context_data_position == bitsPerChar - 1) {
                  context_data_position = 0;
                  context_data.push(getCharFromInt(context_data_val));
                  context_data_val = 0;
                } else {
                  context_data_position++;
                }
                value = value >> 1;
              }
            }
            context_enlargeIn--;
            if (context_enlargeIn == 0) {
              context_enlargeIn = Math.pow(2, context_numBits);
              context_numBits++;
            }
          }
          value = 2;
          for (i = 0; i < context_numBits; i++) {
            context_data_val = context_data_val << 1 | value & 1;
            if (context_data_position == bitsPerChar - 1) {
              context_data_position = 0;
              context_data.push(getCharFromInt(context_data_val));
              context_data_val = 0;
            } else {
              context_data_position++;
            }
            value = value >> 1;
          }
          while (true) {
            context_data_val = context_data_val << 1;
            if (context_data_position == bitsPerChar - 1) {
              context_data.push(getCharFromInt(context_data_val));
              break;
            } else context_data_position++;
          }
          return context_data.join("");
        },
        decompress: function(compressed) {
          if (compressed == null) return "";
          if (compressed == "") return null;
          return LZString2._decompress(compressed.length, 32768, function(index) {
            return compressed.charCodeAt(index);
          });
        },
        _decompress: function(length, resetValue, getNextValue) {
          var dictionary = [], next, enlargeIn = 4, dictSize = 4, numBits = 3, entry = "", result = [], i, w, bits, resb, maxpower, power, c, data = { val: getNextValue(0), position: resetValue, index: 1 };
          for (i = 0; i < 3; i += 1) {
            dictionary[i] = i;
          }
          bits = 0;
          maxpower = Math.pow(2, 2);
          power = 1;
          while (power != maxpower) {
            resb = data.val & data.position;
            data.position >>= 1;
            if (data.position == 0) {
              data.position = resetValue;
              data.val = getNextValue(data.index++);
            }
            bits |= (resb > 0 ? 1 : 0) * power;
            power <<= 1;
          }
          switch (next = bits) {
            case 0:
              bits = 0;
              maxpower = Math.pow(2, 8);
              power = 1;
              while (power != maxpower) {
                resb = data.val & data.position;
                data.position >>= 1;
                if (data.position == 0) {
                  data.position = resetValue;
                  data.val = getNextValue(data.index++);
                }
                bits |= (resb > 0 ? 1 : 0) * power;
                power <<= 1;
              }
              c = f(bits);
              break;
            case 1:
              bits = 0;
              maxpower = Math.pow(2, 16);
              power = 1;
              while (power != maxpower) {
                resb = data.val & data.position;
                data.position >>= 1;
                if (data.position == 0) {
                  data.position = resetValue;
                  data.val = getNextValue(data.index++);
                }
                bits |= (resb > 0 ? 1 : 0) * power;
                power <<= 1;
              }
              c = f(bits);
              break;
            case 2:
              return "";
          }
          dictionary[3] = c;
          w = c;
          result.push(c);
          while (true) {
            if (data.index > length) {
              return "";
            }
            bits = 0;
            maxpower = Math.pow(2, numBits);
            power = 1;
            while (power != maxpower) {
              resb = data.val & data.position;
              data.position >>= 1;
              if (data.position == 0) {
                data.position = resetValue;
                data.val = getNextValue(data.index++);
              }
              bits |= (resb > 0 ? 1 : 0) * power;
              power <<= 1;
            }
            switch (c = bits) {
              case 0:
                bits = 0;
                maxpower = Math.pow(2, 8);
                power = 1;
                while (power != maxpower) {
                  resb = data.val & data.position;
                  data.position >>= 1;
                  if (data.position == 0) {
                    data.position = resetValue;
                    data.val = getNextValue(data.index++);
                  }
                  bits |= (resb > 0 ? 1 : 0) * power;
                  power <<= 1;
                }
                dictionary[dictSize++] = f(bits);
                c = dictSize - 1;
                enlargeIn--;
                break;
              case 1:
                bits = 0;
                maxpower = Math.pow(2, 16);
                power = 1;
                while (power != maxpower) {
                  resb = data.val & data.position;
                  data.position >>= 1;
                  if (data.position == 0) {
                    data.position = resetValue;
                    data.val = getNextValue(data.index++);
                  }
                  bits |= (resb > 0 ? 1 : 0) * power;
                  power <<= 1;
                }
                dictionary[dictSize++] = f(bits);
                c = dictSize - 1;
                enlargeIn--;
                break;
              case 2:
                return result.join("");
            }
            if (enlargeIn == 0) {
              enlargeIn = Math.pow(2, numBits);
              numBits++;
            }
            if (dictionary[c]) {
              entry = dictionary[c];
            } else {
              if (c === dictSize) {
                entry = w + w.charAt(0);
              } else {
                return null;
              }
            }
            result.push(entry);
            dictionary[dictSize++] = w + entry.charAt(0);
            enlargeIn--;
            w = entry;
            if (enlargeIn == 0) {
              enlargeIn = Math.pow(2, numBits);
              numBits++;
            }
          }
        }
      };
      return LZString2;
    }();
    if (typeof define === "function" && define.amd) {
      define(function() {
        return LZString;
      });
    } else if (typeof module !== "undefined" && module != null) {
      module.exports = LZString;
    } else if (typeof angular !== "undefined" && angular != null) {
      angular.module("LZString", []).factory("LZString", function() {
        return LZString;
      });
    }
  }
});

// src/game/chartarchive.ts
function makeDict() {
  const map = /* @__PURE__ */ new Map();
  const arr = [];
  const idx = (v) => {
    if (v == null || v === "") return -1;
    const hit = map.get(v);
    if (hit !== void 0) return hit;
    const i = arr.length;
    arr.push(v);
    map.set(v, i);
    return i;
  };
  return { map, arr, idx };
}
function packCover(c) {
  if (!c) return -1;
  return c.palette & 15 | (c.pattern & 15) << 4 | (c.font & 3) << 8 | (c.shape & 3) << 10;
}
function packUSRow(r, d, looks, lookMap) {
  let lookI = -1;
  if (r.artistLook) {
    const lk = JSON.stringify(r.artistLook);
    const hit = lookMap.get(lk);
    if (hit !== void 0) lookI = hit;
    else {
      lookI = looks.length;
      looks.push(r.artistLook);
      lookMap.set(lk, lookI);
    }
  }
  return [
    d.idx(r.id),
    d.idx(r.title),
    d.idx(r.artist),
    d.idx(r.artistId),
    d.idx(r.labelId),
    d.idx(r.labelName),
    d.idx(r.genre),
    r.isPlayer ? 1 : 0,
    Math.round(r.points),
    r.lastPos ?? -1,
    r.peak,
    r.weeks,
    d.idx(r.releaseId),
    d.idx(r.rivalId),
    packCover(r.cover),
    lookI
  ];
}
function archiveUSYear(s, year) {
  const weeks = (s.charts.weeklyArchive ?? []).filter((w) => w.year === year);
  if (!weeks.length) return;
  weeks.sort((a, b) => a.absWeek - b.absWeek);
  const d = makeDict();
  const looks = [];
  const lookMap = /* @__PURE__ */ new Map();
  const payload = {
    y: year,
    s: d.arr,
    l: looks,
    w: weeks.map((w) => [w.absWeek, w.year, w.week, w.singles.map((r) => packUSRow(r, d, looks, lookMap)), w.albums.map((r) => packUSRow(r, d, looks, lookMap))])
  };
  if (!s.charts.archiveUS) s.charts.archiveUS = {};
  try {
    s.charts.archiveUS[String(year)] = LZ.compressToBase64(JSON.stringify(payload));
  } catch {
  }
  s.charts.weeklyArchive = (s.charts.weeklyArchive ?? []).filter((w) => w.year !== year);
}
function archiveRegionYearSnapshots(s, year) {
  const snaps = (s.regionCharts ?? []).filter((x) => x.year === year);
  if (!snaps.length) return;
  if (!s.regionChartsArchive) s.regionChartsArchive = {};
  if (!s.regionChartsWeeks) s.regionChartsWeeks = {};
  const groups = /* @__PURE__ */ new Map();
  for (const sn of snaps) {
    const k = `${sn.regionId}:${sn.kind}`;
    const arr = groups.get(k);
    if (arr) arr.push(sn);
    else groups.set(k, [sn]);
  }
  for (const [chartKey, list] of groups) {
    list.sort((a, b) => a.absWeek - b.absWeek);
    const d = makeDict();
    const payload = {
      y: year,
      s: d.arr,
      w: list.map((sn) => [sn.absWeek, sn.week, sn.entries.map((e) => [
        d.idx(e.id),
        d.idx(e.title),
        d.idx(e.artist),
        d.idx(e.artistId),
        e.isPlayer ? 1 : 0,
        d.idx(e.releaseId),
        Math.round(e.units),
        e.lastPos ?? -1,
        e.peak,
        e.weeks,
        e.gross != null ? Math.round(e.gross) : -1,
        e.attendance != null ? Math.round(e.attendance) : -1
      ])])
    };
    try {
      s.regionChartsArchive[`${chartKey}:${year}`] = LZ.compressToBase64(JSON.stringify(payload));
      s.regionChartsWeeks[`${chartKey}:${year}`] = list.map((x) => x.absWeek);
    } catch {
    }
  }
  const keepFrom = s.date.absWeek - 1;
  s.regionCharts = (s.regionCharts ?? []).filter((x) => x.year !== year || x.absWeek >= keepFrom);
}
var LZ;
var init_chartarchive = __esm({
  "src/game/chartarchive.ts"() {
    "use strict";
    LZ = __toESM(require_lz_string());
  }
});

// src/game/localscene.ts
function hash012(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 13;
  h = Math.imul(h, 1540483477);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
function pickGenre(rng, market, year) {
  const items = SCENE_GENRES.filter((g) => genreAvailable(g, year)).map((g) => ({ value: g, weight: Math.pow(Math.max(4, marketWindScore(market, g, year)), 1.9) }));
  return rng.weighted(items);
}
function uniqueName(market, base, used) {
  if (!used.has(base)) {
    used.add(base);
    return base;
  }
  const suffixes = NAME_SUFFIX[market];
  for (const suf of suffixes) {
    const cand2 = base + suf;
    if (!used.has(cand2)) {
      used.add(cand2);
      return cand2;
    }
  }
  let n = 2;
  while (used.has(`${base} ${n}`) && n < 99) n++;
  const cand = `${base} ${n}`;
  used.add(cand);
  return cand;
}
function makeLocalArtist(rng, market, year, used, tier, debutYear) {
  const base = rng.pick(SCENE_LABELS[market]);
  const name = uniqueName(market, base, used);
  const t = tier ?? rng.weighted([{ value: 0, weight: 42 }, { value: 1, weight: 30 }, { value: 2, weight: 20 }, { value: 3, weight: 8 }]);
  const heatBase = t === 3 ? 72 : t === 2 ? 52 : t === 1 ? 32 : 14;
  const heat = clamp(heatBase + rng.range(-8, 12), 5, 96);
  return {
    id: `loc_${market}_${year}_${Math.floor(rng.next() * 1e9).toString(36)}${Math.floor(rng.next() * 1e9).toString(36)}`,
    market,
    name,
    genre: pickGenre(rng, market, year),
    label: rng.pick(SCENE_LABEL_POOLS[market]),
    tier: t,
    debutYear: debutYear ?? year - rng.int(0, t === 3 ? 18 : t === 2 ? 9 : 4),
    heat,
    peakHeat: heat,
    active: true,
    releases: []
  };
}
function ensureLocalScene(s, rng) {
  if (s.localScene && s.localScene.artists.length > 0) return s.localScene;
  const year = s.date.year;
  const artists = [];
  for (const market of SCENE_MARKETS) {
    const used = /* @__PURE__ */ new Set();
    for (let i = 0; i < ARTISTS_PER_MARKET; i++) artists.push(makeLocalArtist(rng, market, year, used));
  }
  const st = { artists, lastAbsWeek: s.date.absWeek, launches: 0, retirements: 0 };
  s.localScene = st;
  return st;
}
function localArtistsOf(s, market) {
  return (s.localScene?.artists ?? []).filter((a) => a.market === market);
}
function simulateLocalScene(s, rng) {
  const scene = ensureLocalScene(s, rng);
  const absWeek = s.date.absWeek;
  const year = s.date.year;
  if (scene.lastAbsWeek === absWeek) return;
  scene.lastAbsWeek = absWeek;
  for (const market of SCENE_MARKETS) {
    let list = scene.artists.filter((a) => a.market === market && a.active);
    const usedNames = new Set(scene.artists.filter((a) => a.market === market).map((a) => a.name));
    for (const a of list) {
      const last = a.releases[a.releases.length - 1];
      const age = last ? absWeek - last.absWeek : 999;
      const wind = marketWindScore(market, a.genre, year);
      let dh = -0.28;
      if (age <= 2) dh += 2.6;
      else if (age <= 8) dh += 0.75;
      else if (age <= 20) dh -= 0.12;
      else dh -= 0.32;
      dh += (wind - 55) / 180;
      a.heat = clamp(a.heat + dh + rng.range(-0.4, 0.4), 3, 99);
      a.peakHeat = Math.max(a.peakHeat, a.heat);
      if (a.tier < 3 && a.heat > (a.tier === 2 ? 78 : a.tier === 1 ? 58 : 38) && rng.chance(0.07)) a.tier = a.tier + 1;
      if (a.tier > 0 && a.heat < (a.tier === 3 ? 42 : a.tier === 2 ? 30 : 18) && rng.chance(0.06)) a.tier = a.tier - 1;
      const gapSingle = a.tier === 3 ? 7 : a.tier === 2 ? 9 : 14;
      const gapAlbum = a.tier === 3 ? 26 : 38;
      const lastSingleAge = last && last.kind === "single" ? age : 999;
      const lastAlbumAge = (() => {
        for (let i = a.releases.length - 1; i >= 0; i--) if (a.releases[i].kind === "album") return absWeek - a.releases[i].absWeek;
        return 999;
      })();
      const pS = (a.tier === 3 ? 0.085 : a.tier === 2 ? 0.06 : a.tier === 1 ? 0.038 : 0.022) * (0.7 + a.heat / 140);
      if (lastSingleAge >= gapSingle && rng.chance(pS)) {
        const g = rng.chance(0.62) ? a.genre : pickGenre(rng, market, year);
        const quality = clamp(rng.gauss() * 12 + 52 + a.tier * 4 + (wind - 50) * 0.06, 20, 94);
        const hook = clamp(rng.gauss() * 13 + 50 + a.tier * 3 + a.heat * 0.1, 18, 96);
        const lr = {
          id: `lr_${absWeek}_${Math.floor(rng.next() * 1e9).toString(36)}`,
          title: rng.pick(SCENE_TITLE_POOLS[market]),
          kind: "single",
          genre: g,
          absWeek,
          year,
          week: s.date.week,
          power: (0.6 + a.tier * 0.22) * (0.72 + a.heat / 160) * rng.range(0.85, 1.18),
          quality,
          hook
        };
        a.releases.push(lr);
        scene.launches += 1;
        if (a.releases.length > 12) a.releases.splice(0, a.releases.length - 12);
        if (a.tier >= 2 && rng.chance(0.22)) {
          news(s, `\u{1F310} ${localLabel(market, "newSingle", a.name, lr.title)}`, "chart", `${a.label} \u65D7\u4E0B ${a.name} \u63A8\u51FA\u65B0\u5355\u66F2\u300A${lr.title}\u300B\uFF0C\u5F53\u5730\u70ED\u5EA6\u4E0A\u5347\u3002`, "world", marketFlag(market));
        }
      }
      const pA = (a.tier === 3 ? 0.035 : a.tier === 2 ? 0.024 : a.tier === 1 ? 0.014 : 8e-3) * (0.7 + a.heat / 150);
      if (lastAlbumAge >= gapAlbum && rng.chance(pA)) {
        const g = rng.chance(0.7) ? a.genre : pickGenre(rng, market, year);
        const quality = clamp(rng.gauss() * 11 + 54 + a.tier * 4 + (wind - 50) * 0.06, 22, 95);
        const lr = {
          id: `la_${absWeek}_${Math.floor(rng.next() * 1e9).toString(36)}`,
          title: rng.pick(SCENE_TITLE_POOLS[market]),
          kind: "album",
          genre: g,
          absWeek,
          year,
          week: s.date.week,
          power: (0.62 + a.tier * 0.22) * (0.72 + a.heat / 170) * rng.range(0.85, 1.16),
          quality,
          hook: clamp(quality + rng.range(-8, 8), 15, 97)
        };
        a.releases.push(lr);
        scene.launches += 1;
        if (a.releases.length > 12) a.releases.splice(0, a.releases.length - 12);
        if (rng.chance(a.tier >= 2 ? 0.5 : 0.25)) {
          news(s, `\u{1F4BF} ${localLabel(market, "newAlbum", a.name, lr.title)}`, "chart", `${a.label} \u53D1\u884C ${a.name} \u7684\u4E13\u8F91\u300A${lr.title}\u300B\u3002`, "world", marketFlag(market));
        }
        if (year >= 1985 && a.tier >= 1 && rng.chance(0.3)) {
          const dvd = {
            id: `ld_${absWeek}_${Math.floor(rng.next() * 1e9).toString(36)}`,
            title: `${rng.pick(SCENE_TITLE_POOLS[market])} LIVE`,
            kind: "dvd",
            genre: g,
            absWeek,
            year,
            week: s.date.week,
            power: lr.power * rng.range(0.42, 0.72),
            quality: clamp(lr.quality + rng.range(-6, 6), 20, 95),
            hook: lr.hook
          };
          a.releases.push(dvd);
        }
      }
    }
    list = scene.artists.filter((a) => a.market === market && a.active);
    for (const a of list) {
      const last = a.releases[a.releases.length - 1];
      const stale = !last || absWeek - last.absWeek > 80;
      if (stale && a.heat < 13 && rng.chance(0.035)) {
        a.active = false;
        scene.retirements += 1;
        if (rng.chance(0.25)) news(s, `\u{1F342} ${localLabel(market, "retire", a.name, "")}`, "info", `${a.name} \u4E0E ${a.label} \u5408\u7EA6\u5230\u671F\u540E\u6DE1\u51FA\u4E50\u575B\u3002`, "world", marketFlag(market));
      }
    }
    const activeCount = scene.artists.filter((a) => a.market === market && a.active).length;
    if (activeCount < ARTISTS_PER_MARKET) {
      const newcomer = makeLocalArtist(rng, market, year, usedNames, 0, year);
      newcomer.heat = rng.range(10, 24);
      scene.artists.push(newcomer);
      if (rng.chance(0.45)) news(s, `\u{1F331} ${localLabel(market, "debut", newcomer.name, "")}`, "info", `\u65B0\u4EBA ${newcomer.name} \u7B7E\u7EA6 ${newcomer.label}\uFF0C\u88AB\u89C6\u4E3A\u5F53\u5730\u4E50\u575B\u503C\u5F97\u5173\u6CE8\u7684\u65B0\u9762\u5B54\u3002`, "world", marketFlag(market));
    }
    const all = scene.artists.filter((a) => a.market === market);
    if (all.length > ARTISTS_PER_MARKET * 2) {
      const drop = all.filter((a) => !a.active).sort((x, y) => x.heat - y.heat);
      const dropSet = new Set(drop.slice(0, all.length - ARTISTS_PER_MARKET * 2).map((a) => a.id));
      scene.artists = scene.artists.filter((a) => !dropSet.has(a.id));
    }
  }
}
function marketFlag(market) {
  return market === "us" ? "\u{1F1FA}\u{1F1F8}" : market === "uk" ? "\u{1F1EC}\u{1F1E7}" : market === "europe" ? "\u{1F1EA}\u{1F1FA}" : market === "japan" ? "\u{1F1EF}\u{1F1F5}" : market === "korea" ? "\u{1F1F0}\u{1F1F7}" : market === "latam" ? "\u{1F30E}" : "\u{1F30F}";
}
function localLabel(market, kind, artist, title) {
  switch (market) {
    case "japan":
      return kind === "newSingle" ? `\u65E5\u672C\u4E50\u575B\uFF1A${artist} \u65B0\u66F2\u300A${title}\u300B\u8BDD\u9898\u4E0A\u5347` : kind === "newAlbum" ? `\u65E5\u672C\u4E50\u575B\uFF1A${artist} \u65B0\u4E13\u8F91\u300A${title}\u300B\u53D1\u884C` : kind === "debut" ? `\u65E5\u672C\u4E50\u575B\uFF1A\u65B0\u4EBA ${artist} \u51FA\u9053` : `\u65E5\u672C\u4E50\u575B\uFF1A${artist} \u6DE1\u51FA\u821E\u53F0`;
    case "korea":
      return kind === "newSingle" ? `\uD55C\uAD6D \uAC00\uC694\uACC4: ${artist} \uC2E0\uACE1 \u300C${title}\u300D \uBC1C\uD45C` : kind === "newAlbum" ? `\uD55C\uAD6D \uAC00\uC694\uACC4: ${artist} \uC0C8 \uC568\uBC94 \u300C${title}\u300D` : kind === "debut" ? `\uD55C\uAD6D \uAC00\uC694\uACC4: \uC2E0\uC778 ${artist} \uB370\uBDD4` : `\uD55C\uAD6D \uAC00\uC694\uACC4: ${artist} \uD65C\uB3D9 \uC911\uB2E8`;
    case "latam":
      return kind === "newSingle" ? `M\xFAsica latina: ${artist} estrena \xAB${title}\xBB` : kind === "newAlbum" ? `M\xFAsica latina: ${artist} lanza \xAB${title}\xBB` : kind === "debut" ? `M\xFAsica latina: debuta ${artist}` : `M\xFAsica latina: ${artist} se despide`;
    case "europe":
      return kind === "newSingle" ? `Europe musicale : ${artist} \u2014 \xAB ${title} \xBB` : kind === "newAlbum" ? `Europe musicale : ${artist} \u2014 album \xAB ${title} \xBB` : kind === "debut" ? `Europe musicale : ${artist} fait ses d\xE9buts` : `Europe musicale : ${artist} tire sa r\xE9v\xE9rence`;
    case "uk":
      return kind === "newSingle" ? `UK charts buzz: ${artist} \u2014 \u201C${title}\u201D` : kind === "newAlbum" ? `UK charts buzz: ${artist} announces \u201C${title}\u201D` : kind === "debut" ? `UK charts buzz: ${artist} makes a name for itself` : `UK charts buzz: ${artist} bows out`;
    case "anz":
      return kind === "newSingle" ? `AUS/NZ music: ${artist} drops \u201C${title}\u201D` : kind === "newAlbum" ? `AUS/NZ music: ${artist} releases \u201C${title}\u201D` : kind === "debut" ? `AUS/NZ music: ${artist} arrives` : `AUS/NZ music: ${artist} calls it a day`;
    default:
      return kind === "newSingle" ? `US scene: ${artist} drops \u201C${title}\u201D` : kind === "newAlbum" ? `US scene: ${artist} announces \u201C${title}\u201D` : kind === "debut" ? `US scene: newcomer ${artist}` : `US scene: ${artist} steps back`;
  }
}
function localUnitsBase(market, kind, year) {
  const refs = refsFor(year);
  const sc = market === "us" ? 1 : Math.max(0.06, regionScale(market, year));
  const baseAlbum = refs.album * 0.5;
  if (market === "japan") {
    if (kind === "dvd") return baseAlbum * sc * 0.14 * (year < 1998 ? 1.15 : year < 2010 ? 1.25 : 0.72);
    const eraSingle2 = year < 1970 ? 0.55 : year < 1980 ? 0.8 : year < 1990 ? 1.1 : year < 2e3 ? 1.25 : year < 2010 ? 0.85 : year < 2020 ? 0.72 : 0.66;
    const eraAlbum2 = year < 1970 ? 0.6 : year < 1980 ? 0.85 : year < 1990 ? 1.1 : year < 2e3 ? 1.25 : year < 2010 ? 0.95 : year < 2020 ? 0.8 : 0.7;
    return baseAlbum * sc * (kind === "single" ? 0.42 * eraSingle2 : 0.55 * eraAlbum2);
  }
  if (market === "korea") {
    const eraAlbum2 = year < 1985 ? 0.15 : year < 1995 ? 0.3 : year < 2005 ? 0.45 : year < 2012 ? 0.7 : year < 2018 ? 1.5 : 2.2;
    const eraSingle2 = year < 1985 ? 0.25 : year < 1995 ? 0.4 : year < 2005 ? 0.62 : year < 2012 ? 0.7 : 0.9;
    if (kind === "dvd") return baseAlbum * sc * 0.12;
    return baseAlbum * Math.max(sc, 0.08) * (kind === "single" ? 0.3 * eraSingle2 : 0.4 * eraAlbum2);
  }
  const eraSingle = year < 1970 ? 0.55 : year < 1985 ? 1 : year < 2e3 ? 1.15 : year < 2010 ? 0.72 : year < 2018 ? 0.56 : 0.5;
  const eraAlbum = year < 1970 ? 0.6 : year < 1985 ? 1 : year < 2e3 ? 1.12 : year < 2010 ? 0.9 : year < 2018 ? 0.72 : 0.64;
  if (kind === "dvd") return baseAlbum * sc * 0.13 * (year < 2e3 ? 1.1 : year < 2010 ? 1.2 : 0.72);
  return baseAlbum * sc * (kind === "single" ? 0.4 * eraSingle : 0.46 * eraAlbum);
}
function localReleaseUnits(market, lr, absWeek, year) {
  const age = absWeek - lr.absWeek;
  const maxAge = lr.kind === "single" ? 26 : lr.kind === "dvd" ? 16 : 72;
  if (age < 0 || age > maxAge) return 0;
  let decay;
  if (lr.kind === "single") decay = age === 0 ? 1 : age === 1 ? 0.58 : age === 2 ? 0.4 : Math.pow(0.81, age - 2) * 0.4;
  else if (lr.kind === "dvd") decay = age === 0 ? 1 : age === 1 ? 0.46 : Math.pow(0.74, age - 1) * 0.46;
  else decay = age === 0 ? 1 : age === 1 ? 0.52 : age === 2 ? 0.36 : age <= 8 ? 0.36 * Math.pow(0.93, age - 2) : 0.36 * Math.pow(0.93, 6) * Math.pow(0.975, age - 8);
  const wind = 0.55 + marketWindScore(market, lr.genre, year) / 100 * 0.95;
  const qual = 0.5 + lr.quality / 100 * 0.65 + lr.hook / 100 * 0.3;
  const noise = 0.85 + hash012(lr.id + ":" + absWeek) * 0.3;
  const base = localUnitsBase(market, lr.kind, year);
  return Math.max(1, base * lr.power * decay * wind * qual * noise);
}
var SCENE_MARKETS, SCENE_GENRES, SCENE_LABELS, SCENE_TITLE_POOLS, SCENE_LABEL_POOLS, NAME_SUFFIX, ARTISTS_PER_MARKET;
var init_localscene = __esm({
  "src/game/localscene.ts"() {
    "use strict";
    init_genres();
    init_rng();
    init_eras();
    init_global();
    init_marketwind();
    init_releases();
    SCENE_MARKETS = ["us", "uk", "europe", "japan", "korea", "latam", "anz"];
    SCENE_GENRES = ["pop", "rock", "soul", "country", "folk", "jazz", "disco", "funk", "punk", "metal", "hiphop", "rnb", "edm", "synthpop", "grunge", "reggae", "latin", "blues", "gospel", "classical", "swing", "rockabilly", "altrock", "indie", "emo", "bluegrass", "americana", "smoothjazz", "house", "kpop", "jpop", "reggaeton", "citypop", "trap"];
    SCENE_LABELS = {
      us: ["Neon Harbor", "Mason Vale", "Ruby Sinclair", "The Copper Lines", "Jett Monroe", "Ava Delaney", "Silas Reed", "Lola Bright", "Hollis Grant", "Marlowe", "Duke Ellison", "Sienna Blake", "The Cobalt Kids", "Otis Wren", "Nicolette", "Kade Rivers"],
      uk: ["The Camden Rovers", "Elena Whitmore", "Soho Static", "Callum Ashby", "Brixton Belles", "Northbound", "Poppy Hargreaves", "The Tyne", "Dylan Mercer", "Velvet Union", "Isla Finch", "The Mersey Sons", "Alfie Quinn", "Cora Blackwood", "Harrow & Heath", "Juno Fairweather"],
      europe: ["Stella Maris", "Kompass", "\xC9lodie Laurent", "Die Nachtfalter", "Luca Ferri", "N\xF3rdico", "Marta Sol", "Vektor", "Petit Tonnerre", "Aurora Borealis", "Mila Horvat", "Der Blaue Reiter", "Sofia Marchetti", "Les \xC9toiles", "Jonas Lindqvist", "Casa del Sol"],
      japan: ["\u661F\u91CE\u771F\u7EEB", "\u84BC\u4E95\u8389\u592E", "Luna Nova", "\u96E8\u5BAE\u5FB9", "\u685C\u5EAD\u5149", "THE BLUE COMETS", "\u767D\u77F3\u6FAA", "Velvet Circuit", "\u4F50\u5009\u51DB", "KIRAMEKI", "\u5317\u5DDD\u822A", "Moonlit Parade", "\u671D\u6BD4\u5948\u54B2", "Paper Cranes", "\u795E\u8C37\u900F", "Neon Kabuki", "\u82B1\u6751\u73B2\u5948", "\u591C\u660E\u3051\u306E\u5217\u8ECA", "\u6C34\u702C\u3053\u3068\u306D", "\u8679\u8272\u30B7\u30A2\u30BF\u30FC", "\u85E4\u5802\u84EE", "Starlight Youth"],
      korea: ["STARLIT", "\uAE40\uB3C4\uC724", "NOVA WAVE", "\uC774\uC11C\uC5F0", "Crimson Hour", "\uBC15\uC9C0\uD6C8", "ECLIPSE", "\uD55C\uC18C\uD76C", "AURORA 9", "\uCD5C\uBBFC\uC900", "Velvet Code", "\uC724\uD558\uB9B0", "BLACK PEARL", "\uC815\uC6B0\uC9C4", "LUNARIS", "\uAC15\uC608\uB9B0", "MOONDUST", "\uC11C\uC9C0\uC6B0", "DAYBREAK", "\uC784\uD558\uB298", "CANDY FLASH", "\uC624\uC138\uD6C8", "PARALLAX", "\uC2E0\uC720\uC9C4"],
      latam: ["Sol Bravo", "Valentina Cruz", "Los Rel\xE1mpagos", "Mateo Rivas", "Cielo Azul", "Carla Mendoza", "Ritmo Caliente", "Diego Salazar", "Lua Dourada", "Banda Aurora", "Camila Reyes", "Tr\xF3pico Sur", "El\xEDas Montoya", "Las Sirenas", "Rafael Duarte", "Isabela Nunes", "Sonido Verde", "Tom\xE1s Ibarra"],
      anz: ["The Southern Cross", "Mia Harper", "Kauri Ridge", "Jack Callaghan", "Silver Fern", "Tilly Munro", "The Outback Sons", "Ruby Tasman", "Lachlan Reid", "Harbour Lights", "Wattle & Wine", "Ella Ngata", "The Reef Runners", "Hugo Brennan", "Kiri Starlight", "Bondi Electric"]
    };
    SCENE_TITLE_POOLS = {
      us: ["Midnight Drive", "Paper Crown", "Afterglow", "Runaway Radio", "Golden State", "Bad Habit", "Neon River", "Static Love", "Wildfire", "One More Night", "Dust & Chrome", "Sunday Sinner", "Highway Prayer", "Velvet Rope", "Gasoline Heart", "American Dreamer", "Slow Burn", "Coastline"],
      uk: ["Rain on the Tube", "Northern Skies", "Tea & Nicotine", "Brick Lane Blues", "Silent Alarm", "Sovereign Hearts", "Grey Harbour", "Saturday Lads", "Concrete Garden", "Electric Union", "Last Train Home", "Pinstripe Moon", "Thames at Dawn", "Rooftop Romance", "Stone Roses Fall", "Empty Pubs"],
      europe: ["Nuit Blanche", "Sterne \xFCber Berlin", "Coraz\xF3n de Madrid", "Notte a Milano", "Kylm\xE4 kes\xE4", "Lumi\xE8re", "Rue des r\xEAves", "Nordlicht", "Vita veloce", "Sol de invierno", "Chanson d'hiver", "Strade di Roma", "Tanz im Regen", "Het Licht", "Mar de Lisboa", "Kes\xE4y\xF6"],
      japan: ["\u685C\u8272\u306E\u7D04\u675F", "Tokyo Midnight", "\u96E8\u4E0A\u304C\u308A\u306E\u30E1\u30ED\u30C7\u30A3", "\u30CF\u30FC\u30C8\u30D3\u30FC\u30C8", "\u590F\u306E\u6B8B\u50CF", "Moonlight Serenade", "\u3055\u3088\u306A\u3089\u306E\u5411\u3053\u3046", "\u5149\u306E\u901F\u3055\u3067", "\u30CD\u30AA\u30F3\u30FB\u30E9\u30D7\u30BD\u30C7\u30A3", "\u661F\u5C51\u306E\u8A69", "\u30AC\u30E9\u30B9\u306E\u8857", "\u6728\u67AF\u3089\u3057\u30D6\u30EB\u30FC\u30B9", "\u50D5\u3089\u306E\u5B63\u7BC0", "\u604B\u306E\u30EA\u30D5\u30EC\u30A4\u30F3", "\u9280\u6CB3\u9244\u9053\u306E\u591C", "\u30CF\u30EC\u30EB\u30E4", "\u5922\u306E\u30AB\u30B1\u30E9", "\u785D\u5B50\u306E\u5C11\u5E74", "\u98A8\u306E\u5411\u3053\u3046\u3078", "\u30B3\u30B9\u30E2\u30B9", "Last Song", "\u3072\u307E\u308F\u308A", "\u771F\u591C\u4E2D\u306E\u30C9\u30A2", "\u82B1\u706B"],
      korea: ["Starlight Drive", "\uB108\uC758 \uACC4\uC808", "Cherry Blossom", "Midnight Seoul", "Dynamite Heart", "\uAE30\uC5B5\uC758 \uBC24", "Neon Love", "Beautiful Lie", "\uBCC4\uBE5B \uC18C\uB098\uD0C0", "Butterfly Effect", "\uCCAB\uB208\uCC98\uB7FC", "Firework", "Paradise City", "\uBE44\uBC00\uC758 \uC815\uC6D0", "\uC6B0\uB9AC\uC758 \uC5EC\uB984", "Rebel Heart", "\uBC24\uD558\uB298", "Overdrive", "\uBD04\uB0A0", "Fantasy", "\uAE30\uC801", "Diamond", "\uB05D\uB098\uC9C0 \uC54A\uC740 \uC774\uC57C\uAE30", "Shining"],
      latam: ["Coraz\xF3n Latino", "Noche de Verano", "Baila Conmigo", "Luna Llena", "Fuego y Arena", "Amor Prohibido", "Ritmo del Mar", "Sol y Sombra", "Mi Tierra", "Vuelve a M\xED", "Saudade", "Cielo Rojo", "Te Extra\xF1o", "La \xDAltima Noche", "Morena", "Bajo la Lluvia", "Coraz\xF3n Roto", "Fiesta"],
      anz: ["Southern Sky", "Saltwater Summer", "Back in Brisbane", "Red Dust Road", "Harbour Lights", "Kiwi Summer", "Great Ocean Drive", "Pub Rock Anthem", "Golden Wattle", "Down Under Lights", "Cricket Season", "Melbourne Rain", "Pacific Highway", "She'll Be Right", "Bound for Glory", "Fremantle Breeze"]
    };
    SCENE_LABEL_POOLS = {
      us: ["Empire Sound", "Sunset Records", "Liberty Groove", "Atlas Music", "Bluebird Records", "Copperline Music", "Northstar Entertainment"],
      uk: ["Thames Coast Music", "Albion Sound Group", "Midnight Brit Records", "Camden Wax", "Northern Line Records"],
      europe: ["Europa Klang", "Continentale Musique", "Nordic Wave Music", "Lumen Records", "Casa Sonora", "\u6155\u58F0\u5531\u7247"],
      japan: ["\u6A31\u97F3 Creation", "Tokyo Beat Works", "\u5173\u897F Sound Partners", "Aozora Records", "\u661F\u4E91 Music", "Harajuku Tracks"],
      korea: ["\u6C49\u6C5F Entertainment", "Seoul Sound Lab", "K-Star Media", "Hangang Music", "Aurora Entertainment", "\u6C5F\u5357 Music"],
      latam: ["Sol Latino M\xFAsica", "Disco Caliente", "Andes Music", "Ritmo Records", "Estrella Latina"],
      anz: ["Southern Cross Music", "Kiwi Sound Collective", "Pacific Records", "Outback Tracks", "Tasman Entertainment"]
    };
    NAME_SUFFIX = {
      us: [" & The Drifters", " Jr.", " & The Saints"],
      uk: [" & The Chaps", " (UK)", " & The Rovers"],
      europe: [" & Friends", " (FR)", " Band"],
      japan: [" with Friends", "\uFF08\u65B0\uFF09"],
      korea: [" & Friends", " (KR)"],
      latam: [" y los Amigos", " (BR)"],
      anz: [" & The Mates", " (NZ)"]
    };
    ARTISTS_PER_MARKET = 22;
  }
});

// src/game/regioncharts.ts
function regionMarketDef(market) {
  return REGION_CHART_DEFS.find((d) => d.regionId === market) ?? REGION_CHART_DEFS[0];
}
function regionChartTitle(regionId, kind, year) {
  if (regionId === "global") return "\u5168\u7403\u5DE1\u6F14\u7968\u623F\u699C";
  const m = regionId;
  if (kind === "combined") return chartTitleFor("korea", "combined", year);
  if (kind === "dvd") return chartTitleFor(m, "dvd", year);
  const def = regionMarketDef(m);
  return kind === "single" ? def.singleName : def.albumName;
}
function japanBaiqiOf(artist) {
  const v = artist.japanBaiqi;
  return clamp(typeof v === "number" && Number.isFinite(v) ? v : 20, 0, 100);
}
function aggregateSnaps(snaps, topN = 20) {
  const agg = /* @__PURE__ */ new Map();
  for (const snap of snaps) {
    for (const e of snap.entries) {
      const cur = agg.get(e.id);
      if (!cur) {
        agg.set(e.id, { entry: { ...e }, totalUnits: e.units, weeks: 1, peak: e.pos, firstAbs: snap.absWeek, lastPos: e.pos, lastAbs: snap.absWeek });
      } else if (cur.lastAbs !== snap.absWeek) {
        cur.totalUnits += e.units;
        cur.peak = Math.min(cur.peak, e.pos);
        cur.lastPos = e.pos;
        cur.lastAbs = snap.absWeek;
        cur.weeks += 1;
      }
    }
  }
  return Array.from(agg.values()).sort((a, b) => b.totalUnits - a.totalUnits).slice(0, topN).map((v, i) => ({
    pos: i + 1,
    id: v.entry.id,
    title: v.entry.title,
    artist: v.entry.artist,
    artistId: v.entry.artistId,
    isPlayer: v.entry.isPlayer,
    releaseId: v.entry.releaseId,
    units: Math.round(v.totalUnits),
    lastPos: v.lastPos,
    peak: v.peak,
    weeks: v.weeks,
    regionId: v.entry.regionId,
    kind: v.entry.kind,
    gross: v.entry.gross,
    attendance: v.entry.attendance
  }));
}
function archiveRegionYear(s, year) {
  if (!s.regionYearArchives) s.regionYearArchives = {};
  if (s.regionSeason && s.regionSeasonYear === year) {
    for (const [chartKey, map] of Object.entries(s.regionSeason)) {
      const list = Object.entries(map).map(([id, r]) => ({ id, ...r })).sort((a, b) => b.u - a.u).slice(0, 20);
      if (!list.length) continue;
      const regionId = chartKey.split(":")[0];
      const kind = chartKey.split(":")[1];
      s.regionYearArchives[`${chartKey}:${year}`] = list.map((r, i) => ({
        pos: i + 1,
        id: r.id,
        title: r.t,
        artist: r.a,
        artistId: r.ai,
        isPlayer: !!r.pl,
        releaseId: r.rid,
        units: Math.round(r.u),
        lastPos: null,
        peak: r.p,
        weeks: r.w,
        regionId,
        kind,
        gross: r.g,
        attendance: r.at
      }));
    }
    s.regionSeason = void 0;
    s.regionSeasonYear = void 0;
    archiveRegionYearSnapshots(s, year);
    return;
  }
  const snaps = (s.regionCharts ?? []).filter((x) => x.year === year);
  const groups = /* @__PURE__ */ new Map();
  for (const sn of snaps) {
    const key = `${sn.regionId}:${sn.kind}`;
    const arr = groups.get(key);
    if (arr) arr.push(sn);
    else groups.set(key, [sn]);
  }
  for (const [key, list] of groups) {
    const agg = aggregateSnaps(list, 20);
    if (agg.length) s.regionYearArchives[`${key}:${year}`] = agg;
  }
  archiveRegionYearSnapshots(s, year);
}
function hasPhysicalFormat(rel) {
  return rel.formats.some((f) => PHYSICAL_FORMATS.includes(f));
}
function hash013(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 13;
  h = Math.imul(h, 1540483477);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
function editionUnitsMult(rel, market) {
  const e = rel.regionEditions?.[market];
  if (!e) return 1;
  let m = 1;
  if (e.japanMultiCd) m += 0.28;
  if (e.japanLimited) m += 0.18;
  if (e.japanCdDvd) m += 0.14;
  if (e.coverVariants && e.coverVariants > 1) m += 0.07 * clamp(e.coverVariants - 1, 1, 4);
  return m;
}
function isDvdRelease(rel) {
  return rel.kind === "album" && (rel.category === "dvd" || !!rel.dvdInfo);
}
function isStandaloneDvd(rel) {
  return rel.kind === "album" && rel.category === "dvd";
}
function usMainCandidates(s, kind) {
  const rows = kind === "single" ? s.charts.lastSingles : s.charts.lastAlbums;
  return rows.slice(0, 40).map((r) => ({
    id: `us${kind === "single" ? "s" : "a"}_${r.id}`,
    title: r.title,
    artist: r.artist,
    artistId: r.artistId,
    releaseId: r.releaseId,
    isPlayer: r.isPlayer,
    units: Math.max(1, Math.round(r.points)),
    genre: r.genre
  }));
}
function playerWeeklyUnits(s, rel, market, absWeek) {
  if (rel.regionWeekly?.absWeek === absWeek) return rel.regionWeekly.units?.[market] ?? 0;
  if (isDvdRelease(rel) && rel.history.length) {
    const last = rel.history[rel.history.length - 1];
    if (last.absWeek === absWeek) return (last.units ?? 0) * 0.35;
  }
  return 0;
}
function playerReleaseUnits(s, rel, market, kind, absWeek, year, purePhysical) {
  if (!rel.launched || rel.soldCatalog) return 0;
  if (market !== "us" && !isReleasedOverseas(rel, market)) return 0;
  const startAbsWeek = rel.regionReleaseAbsWeek?.[market] ?? rel.releaseAbsWeek;
  if (absWeek < startAbsWeek || absWeek - startAbsWeek > 130) return 0;
  if (kind === "single" && rel.kind !== "single") return 0;
  if (kind === "album" && (rel.kind !== "album" || isStandaloneDvd(rel))) return 0;
  if (kind === "single" && isDvdRelease(rel)) return 0;
  if (purePhysical && !hasPhysicalFormat(rel)) return 0;
  let units = playerWeeklyUnits(s, rel, market, absWeek);
  if (units < 1) return 0;
  const relGenre = releaseGenreForMarket(s, rel, market, year);
  const wind = marketWindScore(market, relGenre, year);
  units *= 0.72 + wind / 100 * 0.56;
  units *= editionUnitsMult(rel, market);
  const tb = rel.regionToolBoost;
  if (tb && tb.weeksLeft > 0) {
    if (market === "japan" && tb.jp) units *= tb.jp;
    if (market === "korea" && tb.kr) units *= tb.kr;
  }
  return units;
}
function localCandidates(s, market, kind, absWeek, year) {
  const out = [];
  for (const a of localArtistsOf(s, market)) {
    if (!a.active) continue;
    for (const r of a.releases) {
      if (r.kind !== kind) continue;
      const units = localReleaseUnits(market, r, absWeek, year);
      if (units >= 1) out.push({ id: r.id, title: r.title, artist: a.name, isPlayer: false, units, genre: r.genre });
    }
  }
  return out;
}
function marketCandidates(s, market, kind, absWeek, year) {
  const spec = marketSpec(market);
  const purePhysical = !!spec?.purePhysical;
  const raw = localCandidates(s, market, kind, absWeek, year);
  for (const rel of s.releases) {
    const units = playerReleaseUnits(s, rel, market, kind, absWeek, year, purePhysical);
    if (units < 1) continue;
    const artist = s.artists.find((a) => a.id === rel.artistId) ?? s.alumni.find((a) => a.id === rel.artistId);
    if (!artist) continue;
    raw.push({ id: rel.id, title: rel.title, artist: artist.name, artistId: artist.id, releaseId: rel.id, isPlayer: true, units, genre: releaseGenreForMarket(s, rel, market, year) });
  }
  return raw;
}
function combinedCandidates(s, market, absWeek, year) {
  const raw = [
    ...localCandidates(s, market, "single", absWeek, year),
    ...localCandidates(s, market, "album", absWeek, year)
  ];
  for (const rel of s.releases) {
    const kind = rel.kind === "single" ? "single" : "album";
    const units = playerReleaseUnits(s, rel, market, kind, absWeek, year, true);
    if (units < 1) continue;
    const artist = s.artists.find((a) => a.id === rel.artistId) ?? s.alumni.find((a) => a.id === rel.artistId);
    if (!artist) continue;
    raw.push({ id: rel.id, title: rel.title, artist: artist.name, artistId: artist.id, releaseId: rel.id, isPlayer: true, units, genre: releaseGenreForMarket(s, rel, market, year) });
  }
  return raw;
}
function dvdCandidates(s, market, absWeek, year) {
  const raw = [];
  for (const a of localArtistsOf(s, market)) {
    if (!a.active) continue;
    for (const r of a.releases) {
      if (r.kind !== "dvd") continue;
      const units = localReleaseUnits(market, r, absWeek, year);
      if (units >= 1) raw.push({ id: r.id, title: r.title, artist: a.name, isPlayer: false, units, genre: r.genre });
    }
  }
  const base = localUnitsBase(market, "dvd", year);
  const tops = localArtistsOf(s, market).filter((a) => a.active).sort((x, y) => y.heat - x.heat).slice(0, 9);
  const suffix = market === "japan" ? ["LIVE DVD", "MV COLLECTION", "\u6B66\u9053\u9928\u30E9\u30A4\u30D6"] : market === "korea" ? ["LIVE DVD", "MV COLLECTION"] : ["LIVE", "MV COLLECTION", "TOUR DVD"];
  for (const a of tops) {
    for (let j = 0; j < 2; j++) {
      const h = hash013(`dvd:${a.id}:${j}:${Math.floor(absWeek / 5)}`);
      const h2 = hash013(`dvdt:${a.id}:${j}`);
      const units = base * (0.55 + a.heat / 120) * (0.5 + h * 0.9) * (j === 0 ? 1 : 0.62);
      if (units < 1) continue;
      raw.push({ id: `syn_dvd_${market}_${a.id}_${j}`, title: `${a.name.split(" ")[0]} ${suffix[Math.floor(h2 * suffix.length) % suffix.length]}`, artist: a.name, isPlayer: false, units, genre: a.genre });
    }
  }
  for (const rel of s.releases) {
    if (!rel.launched || rel.soldCatalog) continue;
    if (!isDvdRelease(rel)) continue;
    if (market !== "us" && !isReleasedOverseas(rel, market)) continue;
    const age = absWeek - (rel.regionReleaseAbsWeek?.[market] ?? rel.releaseAbsWeek);
    if (age < 0 || age > 104) continue;
    let units = playerWeeklyUnits(s, rel, market, absWeek);
    if (units < 1) continue;
    const wind = marketWindScore(market, rel.genre, year);
    units *= 0.72 + wind / 100 * 0.56;
    units *= editionUnitsMult(rel, market);
    const artist = s.artists.find((a) => a.id === rel.artistId) ?? s.alumni.find((a) => a.id === rel.artistId);
    raw.push({ id: rel.id, title: rel.title, artist: artist?.name ?? rel.dvdInfo?.tourName ?? "Unknown", artistId: artist?.id, releaseId: rel.id, isPlayer: true, units, genre: rel.genre });
  }
  return raw;
}
function tourCandidates(s, absWeek, year) {
  const raw = [];
  for (const t of s.tours) {
    const log = [...t.weeklyLog ?? []].reverse().find((l) => l.absWeek === absWeek);
    if (!log || log.gross <= 0) continue;
    const artist = s.artists.find((a) => a.id === t.artistId) ?? s.alumni.find((a) => a.id === t.artistId);
    raw.push({ id: `tour_${t.id}`, title: t.name, artist: artist?.name ?? "Unknown", artistId: t.artistId, releaseId: void 0, isPlayer: true, units: Math.round(log.gross), gross: Math.round(log.gross), attendance: log.attendance });
  }
  const dScale = dollarScale(year);
  const names = [];
  for (const m of ["us", "uk", "europe", "japan", "korea", "latam", "anz"]) {
    const tops = localArtistsOf(s, m).filter((a) => a.active).sort((x, y) => y.heat - x.heat).slice(0, 2);
    for (const a of tops) names.push({ artist: a.name, title: m === "japan" ? `${a.name} \u5168\u56FD\u30C4\u30A2\u30FC` : m === "korea" ? `${a.name} WORLD TOUR` : `${a.name} World Tour` });
  }
  const rivalTop = s.rivals.activeAlbums.filter((r) => !r.ended).sort((a, b) => b.points - a.points).slice(0, 5);
  for (const r of rivalTop) {
    const ar = s.rivals.artists.find((a) => a.id === r.artistId);
    if (ar) names.push({ artist: ar.name, title: `${ar.name} Live Tour` });
  }
  const bucket = Math.floor(absWeek / 8);
  for (const n of names.slice(0, 16)) {
    const h1 = hash013(`${n.title}:${bucket}`);
    const h2 = hash013(`${n.title}:week:${absWeek}`);
    const gross = Math.round((9e5 + h1 * 82e5) * dScale * (0.65 + h2 * 0.7));
    raw.push({ id: `syn_tour_${n.artist}_${n.title}`, title: n.title, artist: n.artist, isPlayer: false, units: gross, gross, attendance: Math.round(gross / (85 * dScale)) });
  }
  return raw;
}
function processRegionCharts(s, rng) {
  const absWeek = s.date.absWeek;
  const year = s.date.year;
  const week = s.date.week;
  ensureLocalScene(s, rng);
  simulateLocalScene(s, rng);
  if (!s.regionCharts) s.regionCharts = [];
  if (!s.regionChartsMeta) s.regionChartsMeta = {};
  const meta = s.regionChartsMeta;
  if (!s.regionSeason || s.regionSeasonYear !== year) {
    s.regionSeason = {};
    s.regionSeasonYear = year;
  }
  const newPositions = {};
  for (const r of s.releases) {
    if (r.regionChartPos) r.regionChartPos = void 0;
  }
  const jobs = [];
  for (const spec of MARKET_CHARTS) {
    for (const k of spec.charts) jobs.push({ regionId: spec.market, kind: k });
  }
  jobs.push({ regionId: "global", kind: "tour" });
  for (const job of jobs) {
    const { regionId, kind } = job;
    if (regionId !== "global") {
      const spec = marketSpec(regionId);
      if (spec?.videoStartYear && kind === "dvd" && year < spec.videoStartYear) continue;
    }
    const chartKey = `${regionId}:${kind}`;
    let raw;
    if (regionId === "global") raw = tourCandidates(s, absWeek, year);
    else if (regionId === "us" && (kind === "single" || kind === "album")) raw = usMainCandidates(s, kind);
    else if (kind === "dvd") raw = dvdCandidates(s, regionId, absWeek, year);
    else if (kind === "combined") raw = combinedCandidates(s, regionId, absWeek, year);
    else raw = marketCandidates(s, regionId, kind === "album" ? "album" : "single", absWeek, year);
    raw.sort((a, b) => b.units - a.units);
    const top = raw.slice(0, 20);
    const extraPlayer = raw.slice(20).filter((x) => x.isPlayer && x.units > 0).slice(0, 6);
    const listed = [...top, ...extraPlayer];
    const entries = listed.map((x, i) => {
      const pos = i + 1;
      const mKey = `${chartKey}:${x.id}`;
      const prev = meta[mKey];
      const continuing = prev && prev.lastAbs === absWeek - 1;
      const lastPos = prev ? continuing ? prev.lastPos : prev.lastPos : null;
      const weeks = continuing ? prev.weeks + 1 : 1;
      const peak = continuing ? Math.min(prev.peak, pos) : pos;
      meta[mKey] = { lastPos: pos, lastAbs: absWeek, peak, weeks };
      return {
        pos,
        id: x.id,
        title: x.title,
        artist: x.artist,
        artistId: x.artistId,
        isPlayer: x.isPlayer,
        releaseId: x.releaseId,
        units: Math.round(x.units),
        lastPos: continuing || prev ? lastPos : null,
        peak,
        weeks,
        regionId,
        kind,
        gross: x.gross,
        attendance: x.attendance
      };
    });
    const snap = { regionId, kind, absWeek, year, week, entries };
    s.regionCharts.push(snap);
    const seasonMap = (s.regionSeason ??= {})[chartKey] ??= {};
    for (const e of entries) {
      const rec = seasonMap[e.id] ?? (seasonMap[e.id] = { t: e.title, a: e.artist, u: 0, w: 0, p: 999, pl: e.isPlayer ? 1 : void 0, rid: e.releaseId, ai: e.artistId });
      rec.u += e.units;
      rec.w += 1;
      if (e.pos < rec.p) rec.p = e.pos;
      rec.t = e.title;
      rec.a = e.artist;
      if (e.gross != null) rec.g = (rec.g ?? 0) + e.gross;
      if (e.attendance != null) rec.at = (rec.at ?? 0) + e.attendance;
    }
    for (const e of entries) {
      if (e.artistId) {
        const bk = `${e.artistId}:${chartKey}`;
        const bestMap = s.regionArtistBest ??= {};
        const best = bestMap[bk];
        if (!best || e.pos < best.peak) {
          bestMap[bk] = { title: e.title, artist: e.artist, isPlayer: e.isPlayer, peak: e.pos, weeks: e.weeks, units: e.units, year };
        } else if (e.pos === best.peak && e.weeks > best.weeks) {
          best.weeks = e.weeks;
          best.year = year;
          best.title = e.title;
          best.units = Math.max(best.units, e.units);
        }
      }
      if (e.isPlayer && e.pos === 1) {
        const n1 = s.regionNo1Weeks ??= {};
        n1[chartKey] = (n1[chartKey] ?? 0) + 1;
      }
    }
    for (const e of entries) {
      if (!e.isPlayer || !e.releaseId) continue;
      if (regionId === "us" && (kind === "single" || kind === "album")) continue;
      const rel = s.releases.find((r) => r.id === e.releaseId);
      if (!rel) continue;
      const artist = s.artists.find((a) => a.id === rel.artistId);
      if (!artist) continue;
      (newPositions[rel.id] ??= {})[chartKey] = e.pos;
      const def = regionMarketDef(regionId);
      const chartLabel = regionChartTitle(regionId, kind, year);
      if (e.pos === 1) {
        if (regionId !== "global") bumpRegionPop(artist, regionId, 0.9);
        rel.heat = clamp(rel.heat + (kind === "dvd" ? 5 : 3), 0, 100);
        if (regionId === "japan") {
          artist.japanBaiqi = clamp(japanBaiqiOf(artist) + (kind === "single" ? 3.2 : kind === "dvd" ? 1.8 : 2.4), 0, 100);
          artist.cooldowns["jpChartTop"] = absWeek;
        }
        if (regionId === "global") artist.fame = clamp(artist.fame + 0.35, 0, 100);
        const wasNo1 = artist.cooldowns?.[`no1:${chartKey}`] === absWeek - 1;
        artist.cooldowns[`no1:${chartKey}`] = absWeek;
        if (!wasNo1) {
          if (regionId === "japan" || regionId === "global") artist.fame = clamp(artist.fame + 0.5, 0, 100);
          const flag = regionId === "global" ? "\u{1F310}" : marketFlag(regionId);
          const body = regionId === "global" ? `\u672C\u5468\u5168\u7403\u5DE1\u6F14\u7968\u623F\u699C\u51FA\u7089\uFF1A${artist.name} \u7684\u300A${rel.title}\u300B\u4EE5\u7EA6 $${Math.round(e.gross ?? e.units).toLocaleString()} \u7684\u5468\u7968\u623F\u767B\u9876\u7B2C 1 \u540D\uFF08\u5728\u699C ${e.weeks} \u5468\uFF09\u3002` : `${def.flag} ${def.name}\u5E02\u573A\u5927\u7206\u53D1\uFF1A\u672C\u5468\u4EE5\u7EA6 ${Math.round(e.units).toLocaleString()} ${kind === "dvd" ? "\u5F20\u5F71\u50CF\u9500\u91CF" : "\u7684\u9500\u91CF"}\u62FF\u4E0B${chartLabel}\u7B2C 1 \u540D\uFF08\u5728\u699C ${e.weeks} \u5468\uFF09${regionId === "japan" ? "\uFF1B\u65E5\u672C\u6B4C\u8FF7\u7684\u8D2D\u4E70\u6B32\u88AB\u5F7B\u5E95\u70B9\u71C3\uFF0C\u5356\u6C14\u4E0A\u5347\uFF01" : "\u3002"}`;
          news(s, `\u{1F3C6} ${artist.name}\u300A${rel.title}\u300B\u767B\u9876${chartLabel}\uFF01`, "chart", body, "player", flag);
        }
      } else if (e.pos <= 3) {
        if (regionId !== "global") bumpRegionPop(artist, regionId, 0.4);
        if (regionId === "japan") {
          artist.japanBaiqi = clamp(japanBaiqiOf(artist) + 1.2, 0, 100);
          artist.cooldowns["jpChartTop"] = absWeek;
        }
      } else if (e.pos <= 10) {
        if (regionId !== "global") bumpRegionPop(artist, regionId, 0.16);
        if (regionId === "japan") {
          artist.japanBaiqi = clamp(japanBaiqiOf(artist) + 0.5, 0, 100);
          artist.cooldowns["jpChartTop"] = absWeek;
        }
      } else if (regionId === "japan") {
        artist.japanBaiqi = clamp(japanBaiqiOf(artist) + 0.12, 0, 100);
      }
    }
  }
  for (const [relId, posMap] of Object.entries(newPositions)) {
    const rel = s.releases.find((r) => r.id === relId);
    if (rel) rel.regionChartPos = posMap;
  }
}
function processRegionOps(s, _rng, _report) {
  const weekAbs = s.date.absWeek;
  const branches = Object.values(s.regionOps ?? {}).filter((o) => o.mode === "branch");
  if (branches.length) {
    for (const op of branches) {
      for (const artist of s.artists) {
        const cur = artist.regionPop?.[op.regionId];
        if (typeof cur !== "number") continue;
        if (cur < 85) bumpRegionPop(artist, op.regionId, 0.09 * (1 - cur / 100));
      }
    }
  }
  for (const artist of s.artists) {
    const b = japanBaiqiOf(artist);
    const lastTop = artist.cooldowns?.["jpChartTop"];
    const idleWeeks = lastTop == null ? 999 : weekAbs - lastTop;
    let nb = b;
    if (idleWeeks > 6) {
      const decay = b > 60 ? 0.34 : b > 35 ? 0.2 : b > 18 ? 0.1 : 0.03;
      const target = 14;
      if (b > target) nb = Math.max(target, b - decay);
    }
    if (Math.abs(nb - b) > 1e-3) artist.japanBaiqi = Math.round(nb * 100) / 100;
    else if (artist.japanBaiqi == null) artist.japanBaiqi = Math.round(b * 100) / 100;
  }
}
var REGION_CHART_DEFS, PHYSICAL_FORMATS;
var init_regioncharts = __esm({
  "src/game/regioncharts.ts"() {
    "use strict";
    init_rng();
    init_eras();
    init_global();
    init_trackmeta();
    init_releases();
    init_multicharts();
    init_chartarchive();
    init_marketwind();
    init_localscene();
    REGION_CHART_DEFS = [
      { regionId: "us", name: "\u7F8E\u56FD", flag: "\u{1F1FA}\u{1F1F8}", chartName: "\u7F8E\u56FD Billboard", singleName: "Hot 100 \u5355\u66F2\u699C", albumName: "Billboard 200 \u4E13\u8F91\u699C", dvdName: "\u97F3\u4E50\u5F71\u50CF\u699C", note: "\u5168\u7403\u552F\u4E00\u8BA1\u5165\u7535\u53F0\u7684\u5E02\u573A\uFF1AHot 100 \u6309\u9500\u91CF + \u7535\u53F0 + \u6D41\u5A92\u4F53\u5E74\u4EE3\u6298\u7B97\uFF082026 \u65B0\u89C4\uFF09\uFF1BBillboard 200 \u6309\u6D88\u8D39\u91CF\uFF08\u5B9E\u9500+TEA+SEA\uFF09\u3002\u5F71\u50CF\u699C 1985 \u5E74\u8D77\uFF08VHS\u2192DVD\u2192\u84DD\u5149\u2192\u6536\u85CF\u793C\u76D2\uFF09\u3002" },
      { regionId: "uk", name: "\u82F1\u56FD", flag: "\u{1F1EC}\u{1F1E7}", chartName: "\u82F1\u56FD Official Charts", singleName: "Official \u5355\u66F2\u699C", albumName: "Official \u4E13\u8F91\u699C", dvdName: "Official \u97F3\u4E50\u5F71\u50CF\u699C", note: "\u9500\u91CF/\u4E0B\u8F7D + \u97F3\u9891\u6D41\u5A92\u4F53\uFF082014 \u8D77\uFF09\uFF0C\u4E0D\u8BA1\u7535\u53F0\uFF1B\u5728\u699C 10 \u5468\u540E\u8FDE\u7EED\u4E0B\u6ED1\u89E6\u53D1 ACR \u6D41\u5A92\u4F53\u6298\u7B97\u51CF\u534A\uFF1B\u5355\u66F2 3-track \u89C4\u5219\u3002\u5F71\u50CF\u699C 1985 \u8D77\u3002" },
      { regionId: "europe", name: "\u6B27\u6D32\u5927\u9646", flag: "\u{1F1EA}\u{1F1FA}", chartName: "\u6B27\u6D32\u5927\u9646 European Charts", singleName: "European \u5355\u66F2\u699C", albumName: "European \u4E13\u8F91\u699C", dvdName: "European \u97F3\u4E50\u5F71\u50CF\u699C", note: "\u591A\u8BED\u8A00\u5E02\u573A\uFF1A\u5B9E\u4F53\u5360\u6BD4\u9AD8\uFF0C2012\u20132016 \u9646\u7EED\u5E76\u5165\u6D41\u5A92\u4F53\uFF08\u4ED8\u8D39\u9AD8\u6743\u3001\u5E7F\u544A\u6298\u51CF\u3001\u89C6\u9891\u4F4E\u6743\uFF09\uFF1B\u4E0D\u8BA1\u7535\u53F0\u3002\u5F71\u50CF\u699C 1986 \u8D77\u3002" },
      { regionId: "japan", name: "\u65E5\u672C", flag: "\u{1F1EF}\u{1F1F5}", chartName: "\u65E5\u672C Oricon \u516C\u4FE1\u699C", singleName: "Oricon \u5355\u66F2\u5468\u699C", albumName: "Oricon \u4E13\u8F91\u5468\u699C", dvdName: "Oricon \u5F71\u50CF\u699C", note: "\u7EAF\u5B9E\u4F53\u5B9E\u9500\uFF1A\u5355\u66F2/\u4E13\u8F91/\u5F71\u50CF\u5206\u5F00\u6392\uFF1B\u6570\u5B57\u4E0B\u8F7D\u3001\u6D41\u5A92\u4F53\u3001\u7535\u53F0\u5747\u4E0D\u8BA1\uFF0C\u987B\u5728\u5F53\u5730\u53D1\u884C\u5B9E\u4F53\u7248\u672C\uFF08\u901A\u5E38\u76D8/\u521D\u56DE/\u6570\u91CF\u9650\u5B9A/CD+DVD\uFF09\u624D\u4E0A\u699C\u3002\u65E5\u672C\u542C\u4F17\u683C\u5916\u7231\u7CBE\u9009\u96C6\uFF0C\u4F46\u7CBE\u9009\u4F1A\u900F\u652F\u300C\u5356\u6C14\u300D\u3002\u5F71\u50CF\u699C 1984 \u8D77\uFF08VHS/LD\uFF09\u3002" },
      { regionId: "korea", name: "\u97E9\u56FD", flag: "\u{1F1F0}\u{1F1F7}", chartName: "\u97E9\u56FD Circle \u7EFC\u5408\u699C", singleName: "Circle \u7EFC\u5408\u9500\u91CF\u699C", albumName: "Circle \u7EFC\u5408\u9500\u91CF\u699C", note: "\u5355\u66F2+EP+\u4E13\u8F91\u5408\u5E76 1 \u4E2A\u7EFC\u5408\u9500\u91CF\u699C\uFF0C\u7EAF\u5B9E\u4F53\u5B9E\u9500\uFF1B\u97F3\u6E90/\u4E0B\u8F7D/\u6D41\u5A92\u4F53/\u7535\u53F0\u5747\u4E0D\u8BA1\u3002\u987B\u6709\u5B9E\u4F53\u7248\u672C\uFF08\u591A\u5C01\u9762/\u7279\u5178\u7248\u51B2\u9996\u5468\uFF09\uFF0C\u7C89\u4E1D\u56E2\u8D2D\u4E0E\u7B7E\u552E\u63A8\u52A8\u3002" },
      { regionId: "latam", name: "\u62C9\u4E01\u7F8E\u6D32", flag: "\u{1F30E}", chartName: "\u62C9\u4E01\u7F8E\u6D32 Charts", singleName: "LatAm \u5355\u66F2\u699C", albumName: "LatAm \u4E13\u8F91\u699C", note: "\u6D41\u5A92\u4F53\u4E3B\u5BFC\uFF08\u5E7F\u544A/\u89C6\u9891\u6D41\u6743\u91CD\u9AD8\u3001\u77ED\u89C6\u9891\u52A0\u6210\uFF09\uFF0C\u5B9E\u4F53\u4E0E\u4E0B\u8F7D\u5360\u6BD4\u4F4E\uFF1B\u4E0D\u8BA1\u7535\u53F0\u3002" },
      { regionId: "anz", name: "\u6FB3\u65B0", flag: "\u{1F30F}", chartName: "\u6FB3\u65B0 ARIA / RMNZ", singleName: "ARIA \u5355\u66F2\u699C", albumName: "ARIA \u4E13\u8F91\u699C", note: "\u7EA6 2014\u20132015 \u5E76\u5165\u6D41\u5A92\u4F53\uFF08\u4ED8\u8D39\u5168\u6743/\u5E7F\u544A\u6298\u51CF\uFF09\uFF1B\u5B9E\u4F53\u4E0E\u5F69\u80F6\u7A33\u5065\uFF1B\u4E0D\u8BA1\u7535\u53F0\u3002" }
    ];
    PHYSICAL_FORMATS = ["rpm78", "vinyl45", "cassingle", "cdsingle", "vinylSingle", "vinylLP", "cassetteAlbum", "cdAlbum", "cdvd"];
  }
});

// src/game/reviews.ts
function mediaLabel(score) {
  if (score >= 85) return "\u53E3\u7891\u7206\u68DA";
  if (score >= 74) return "\u666E\u904D\u597D\u8BC4";
  if (score >= 60) return "\u8BC4\u4EF7\u5C1A\u53EF";
  if (score >= 45) return "\u8912\u8D2C\u4E0D\u4E00";
  return "\u6076\u8BC4\u5982\u6F6E";
}
function userLabel(score) {
  if (score >= 8.6) return "\u7231\u4E0D\u91CA\u624B";
  if (score >= 7.3) return "\u975E\u5E38\u597D\u542C";
  if (score >= 5.9) return "\u8FD8\u7B97\u987A\u8033";
  if (score >= 4.3) return "\u8912\u8D2C\u4E0D\u4E00";
  return "\u5DEE\u8BC4\u4E00\u7247";
}
function quoteFor(kind, media, user, genre, rng, hook) {
  const g = GENRE_MAP[genre].name;
  const high = [
    `\u4ECE\u7B2C\u4E00\u4E2A\u97F3\u7B26\u5230\u6700\u540E\u4E00\u79D2\u90FD\u65E0\u53EF\u6311\u5254\uFF0C${g}\u7684\u6559\u79D1\u4E66\u7EA7\u793A\u8303\u3002`,
    `\u5E74\u5EA6\u7EA7\u522B\u7684\u4F5C\u54C1\u2014\u2014\u5B83\u8BA9${g}\u91CD\u65B0\u53D8\u5F97\u4EE4\u4EBA\u5FC3\u8DF3\u52A0\u901F\u3002`,
    `\u91CE\u5FC3\u3001\u624D\u534E\u4E0E\u6267\u884C\u529B\u517C\u5907\uFF0C\u51E0\u4E4E\u6BCF\u9996\u6B4C\u90FD\u503C\u5F97\u53CD\u590D\u64AD\u653E\u3002`,
    `\u4E00\u5F20\u4F1A\u88AB\u53CD\u590D\u63D0\u8D77\u7684${kind === "album" ? "\u4E13\u8F91" : "\u5355\u66F2"}\uFF0C\u65F6\u95F4\u4F1A\u8BC1\u660E\u5B83\u7684\u5206\u91CF\u3002`
  ];
  const good = [
    `\u624E\u5B9E\u7684\u521B\u4F5C\u4E0E\u9C9C\u660E\u7684\u6C14\u8D28\uFF0C\u51E0\u9996\u4E3B\u6253\u8DB3\u4EE5\u6491\u8D77\u6574\u5F20\u4F5C\u54C1\u3002`,
    `\u770B\u5F97\u51FA\u6765\u4E0B\u4E86\u529F\u592B\uFF1A${g}\u7684\u5E95\u5B50\u5F88\u6B63\uFF0C\u7EC6\u8282\u4E5F\u7ECF\u5F97\u8D77\u63A8\u6572\u3002`,
    `\u4E0D\u662F\u6BCF\u9996\u90FD\u5B8C\u7F8E\uFF0C\u4F46\u4EAE\u773C\u4E4B\u5904\u8DB3\u4EE5\u8BA9\u4EBA\u8BB0\u4F4F\u8FD9\u4E2A\u540D\u5B57\u3002`,
    `\u65CB\u5F8B\u6293\u8033\u3001\u5236\u4F5C\u5E72\u51C0\uFF0C\u662F\u4E00\u5F20\u8BDA\u610F\u5341\u8DB3\u7684${kind === "album" ? "\u4E13\u8F91" : "\u5355\u66F2"}\u3002`
  ];
  const mid = [
    `\u6709\u51E0\u5904\u4EAE\u773C\uFF0C\u4F46\u6574\u4F53\u7565\u663E\u4FDD\u5B88\uFF0C\u7F3A\u5C11\u771F\u6B63\u8BA9\u4EBA\u8BB0\u4F4F\u7684\u77AC\u95F4\u3002`,
    `\u60F3\u6CD5\u4E0D\u5C11\uFF0C\u6267\u884C\u5E73\u5E73\u2014\u2014${g}\u8BE5\u6709\u7684\u90A3\u80A1\u52B2\u513F\u8FD8\u6CA1\u5B8C\u5168\u51FA\u6765\u3002`,
    `\u5408\u683C\u7684\u5546\u4E1A\u4F5C\u4E1A\uFF0C\u4EC5\u6B64\u800C\u5DF2\u3002`,
    `\u542C\u8FC7\u5C31\u5FD8\u7684\u65CB\u5F8B\uFF0C\u6216\u8BB8\u9700\u8981\u4E00\u9996\u66F4\u6709\u6740\u4F24\u529B\u7684\u4E3B\u6253\u3002`
  ];
  const low = [
    `\u50CF\u4E00\u5F20\u4ED3\u4FC3\u62FC\u51D1\u7684 Demo \u5408\u96C6\uFF0C\u7F3A\u4E4F\u6700\u57FA\u672C\u7684\u6253\u78E8\u3002`,
    `\u521B\u610F\u532E\u4E4F\u3001\u5236\u4F5C\u5E73\u5EB8\uFF0C\u8FDE${g}\u7684\u57FA\u672C\u76D8\u90FD\u6CA1\u5B88\u4F4F\u3002`,
    `\u8BA9\u4EBA\u5FCD\u4E0D\u4F4F\u5FEB\u8FDB\u7684\u4E00\u5F20\u4F5C\u54C1\u3002`,
    `\u8BDA\u610F\u53EF\u5609\uFF0C\u4F46\u7ED3\u679C\u5B9E\u5728\u96BE\u4EE5\u606D\u7EF4\u3002`
  ];
  const pool = media >= 82 ? high : media >= 68 ? good : media >= 52 ? mid : low;
  let q = rng.pick(pool);
  if (user >= 8.2 && media < 68) q += " \u4E0D\u8FC7\u7C89\u4E1D\u663E\u7136\u5F88\u5403\u8FD9\u4E00\u5957\u3002";
  if (media >= 78 && user < 6) q += " \u9057\u61BE\u7684\u662F\u666E\u901A\u542C\u4F17\u4F3C\u4E4E\u8FD8\u6CA1\u51C6\u5907\u597D\u63A5\u53D7\u5B83\u3002";
  if (hook >= 82 && media < 75) q += ` \u526F\u6B4C\u7684\u94A9\u5B50\u592A\u5F3A\uFF0C\u7535\u53F0\u4F1A\u7231\u6B7B\u5B83\u3002`;
  return q;
}
function generateSingleReview(rng, artist, track, project, genre, year) {
  const approach = APPROACH_MAP[project.approach] ?? APPROACH_MAP.standard;
  const coord = project.cohesion ?? 70;
  const expBonus = project.approach === "experimental" ? rng.chance(0.4) ? 6 : -4 : 0;
  let media = track.quality * 0.8 + coord * 0.1 + CRITIC_BIAS[genre] + approach.mediaMod + expBonus + (artist.fame - 40) * 0.04 + rng.gauss() * 5.2 + 4;
  media += (genrePopularity(genre, year) - 0.6) * 4;
  media = clamp(Math.round(media), 18, 99);
  const fanLove = clamp(Math.pow(artist.fans / 5e5, 0.25), 0.3, 1.6);
  let user = (track.hook * 0.55 + track.quality * 0.45) / 10 + (artist.fame - 40) * 0.012 + fanLove * 0.35 + approach.userMod + rng.gauss() * 0.5 + 0.3;
  if (project.approach === "experimental") user -= 0.25;
  user += (genrePopularity(genre, year) - 0.6) * 0.45;
  user = clamp(round(user, 1), 1.2, 9.9);
  return {
    mediaScore: media,
    userScore: user,
    outlet: rng.pick(OUTLETS),
    quote: quoteFor("single", media, user, genre, rng, track.hook),
    mediaLabel: mediaLabel(media),
    userLabel: userLabel(user)
  };
}
function generateAlbumReview(rng, artist, project, genre, year) {
  const tracks = project.tracks;
  const avgQ = tracks.reduce((t, x) => t + x.quality, 0) / Math.max(1, tracks.length);
  const avgH = tracks.reduce((t, x) => t + x.hook, 0) / Math.max(1, tracks.length);
  const maxH = tracks.reduce((t, x) => Math.max(t, x.hook), 0);
  const standout = maxH - avgH;
  const cohesion = project.cohesion ?? 70;
  const approach = APPROACH_MAP[project.approach] ?? APPROACH_MAP.standard;
  const expBonus = project.approach === "experimental" ? rng.chance(0.42) ? 7 : -5 : 0;
  let media = avgQ * 0.62 + cohesion * 0.24 + avgH * 0.1 + Math.min(6, standout * 0.25) + CRITIC_BIAS[genre] + approach.mediaMod + expBonus + (artist.fame - 40) * 0.035 + rng.gauss() * 4.6 + 3;
  media += (genrePopularity(genre, year) - 0.6) * 4;
  media = clamp(Math.round(media), 18, 99);
  const fanLove = clamp(Math.pow(artist.fans / 5e5, 0.25), 0.3, 1.6);
  let user = (avgH * 0.48 + avgQ * 0.52) / 10 + Math.min(0.8, standout * 0.04) + (artist.fame - 40) * 0.012 + fanLove * 0.4 + approach.userMod + (cohesion - 70) * 8e-3 + rng.gauss() * 0.45 + 0.3;
  if (project.approach === "experimental") user -= 0.3;
  user += (genrePopularity(genre, year) - 0.6) * 0.4;
  user = clamp(round(user, 1), 1.2, 9.9);
  return {
    mediaScore: media,
    userScore: user,
    outlet: rng.pick(OUTLETS),
    quote: quoteFor("album", media, user, genre, rng, avgH),
    mediaLabel: mediaLabel(media),
    userLabel: userLabel(user)
  };
}
var CRITIC_BIAS;
var init_reviews = __esm({
  "src/game/reviews.ts"() {
    "use strict";
    init_rng();
    init_content();
    init_genres();
    CRITIC_BIAS = {
      jazz: 7,
      folk: 6,
      grunge: 5,
      soul: 5,
      rock: 4,
      punk: 4,
      synthpop: 4,
      rnb: 3,
      funk: 3,
      country: 1,
      hiphop: 2,
      reggae: 1,
      latin: 0,
      metal: -1,
      pop: -2,
      disco: -3,
      edm: -3,
      blues: 4,
      gospel: 3,
      classical: 8,
      swing: 3,
      rockabilly: 2,
      altrock: 6,
      indie: 6,
      emo: 3,
      bluegrass: 4,
      americana: 6,
      smoothjazz: 1,
      house: 0,
      kpop: -1,
      jpop: -2,
      reggaeton: -2,
      citypop: 3,
      trap: 0
    };
  }
});

// src/game/season.ts
function holidaySeasonStrengthFor(week) {
  if (week >= 44 && week <= 52) {
    const points = [[44, 0.05], [45, 0.12], [46, 0.22], [47, 0.38], [48, 0.55], [49, 0.72], [50, 0.88], [51, 1], [52, 1]];
    for (let i = 0; i < points.length - 1; i++) {
      const [w0, v0] = points[i];
      const [w1, v1] = points[i + 1];
      if (week >= w0 && week <= w1) return v0 + (v1 - v0) * ((week - w0) / (w1 - w0));
    }
  }
  if (week === 1) return 0.12;
  if (week === 740) return 0;
  if (week === 2) return 0.05;
  return 0;
}
var init_season = __esm({
  "src/game/season.ts"() {
    "use strict";
  }
});

// src/game/releases.ts
function findArtistById(s, id) {
  return s.artists.find((a) => a.id === id) ?? s.alumni.find((a) => a.id === id);
}
function findProjectById(s, id) {
  return s.projects.find((p) => p.id === id);
}
function findReleaseById(s, id) {
  return s.releases.find((r) => r.id === id);
}
function news(s, title, tone, text, category = "player", icon) {
  s.news.unshift({ id: `nw${s.seq++}`, absWeek: s.date.absWeek, year: s.date.year, week: s.date.week, title, text, tone, icon, read: false, category });
  if (s.news.length > 160) s.news.length = 160;
}
function defaultPromoStaffSkill(s) {
  const st = s.staff.find((x) => x.role === "promo" && x.enabled);
  return st ? st.skill : 0;
}
function financeDiscount(s) {
  const st = s.staff.find((x) => x.role === "finance" && x.enabled);
  return st ? Math.min(0.1, st.skill * 0.02) : 0;
}
function certLevelFromUnits(units) {
  if (units < 5e5) return 0;
  if (units < 1e6) return 1;
  return 1 + Math.floor(units / 1e6);
}
function certLabelFromLevel(level) {
  if (level <= 0) return "";
  if (level === 1) return "\u91D1\u5531\u7247";
  const plats = level - 1;
  if (plats >= 10) {
    const dia = Math.floor(plats / 10);
    return dia === 1 ? "\u94BB\u77F3\u5531\u7247" : `${dia}\xD7 \u94BB\u77F3\u5531\u7247`;
  }
  return plats === 1 ? "\u767D\u91D1\u5531\u7247" : `${plats}\xD7 \u767D\u91D1\u5531\u7247`;
}
function discTierForDuration(totalSec) {
  if (totalSec > 240 * 60) return 4;
  if (totalSec > 160 * 60) return 3;
  if (totalSec > 80 * 60) return 2;
  return 1;
}
function physicalPriceMult(certMult) {
  return 1 + 0.55 * Math.max(0, certMult - 1);
}
function physicalCostMult(certMult) {
  return 1 + 0.75 * Math.max(0, certMult - 1);
}
function isPhysicalFormat(id) {
  return id !== "digitalSingle" && id !== "digitalAlbum";
}
function suggestedUnitPrice(fmt, year, certMult = 1) {
  const base = formatPrice(fmt, year, "standard");
  const mult = isPhysicalFormat(fmt) ? physicalPriceMult(certMult) : 1;
  return Math.round(base * mult * 100) / 100;
}
function unitCostFor(fmt, year, certMult = 1) {
  const base = formatCost(fmt, year);
  const mult = isPhysicalFormat(fmt) ? physicalCostMult(certMult) : 1;
  return base * mult;
}
function priceElasticityFactor(actualPrice2, suggestedPrice) {
  if (suggestedPrice <= 0 || actualPrice2 <= 0) return 1;
  const ratio = suggestedPrice / actualPrice2;
  const elasticity = 0.9;
  return clamp(Math.pow(ratio, elasticity), 0.5, 1.55);
}
function formatUnitPrice(s, release, fmt, year) {
  const p = release.prices?.[fmt];
  if (p && p > 0) return p;
  return suggestedUnitPrice(fmt, year, release.certMult ?? 1);
}
function holidaySeason(week) {
  return holidaySeasonStrengthFor(week);
}
function applyStreamBoost(r, boost) {
  if (!r.viralBoost || r.viralBoost.weeksLeft <= 0) {
    r.viralBoost = { weeksLeft: boost.weeks, streamMult: boost.mult, heatBoost: boost.heatBoost ?? 0, label: boost.label };
  } else if (boost.mult >= r.viralBoost.streamMult) {
    r.viralBoost = { weeksLeft: Math.max(r.viralBoost.weeksLeft, boost.weeks), streamMult: boost.mult, heatBoost: Math.max(r.viralBoost.heatBoost, boost.heatBoost ?? 0), label: boost.label };
  } else {
    r.viralBoost.weeksLeft = Math.max(r.viralBoost.weeksLeft, boost.weeks);
  }
}
function applySalesBoost(r, boost) {
  if (!r.salesBoost || r.salesBoost.weeksLeft <= 0) {
    r.salesBoost = { weeksLeft: boost.weeks, mult: boost.mult, label: boost.label };
  } else if (boost.mult >= r.salesBoost.mult) {
    r.salesBoost = { weeksLeft: Math.max(r.salesBoost.weeksLeft, boost.weeks), mult: boost.mult, label: boost.label };
  } else {
    r.salesBoost.weeksLeft = Math.max(r.salesBoost.weeksLeft, boost.weeks);
  }
}
function collectWorld(s) {
  const w = {
    salesMult: 1,
    physicalMult: 1,
    digitalMult: 1,
    streamsMult: 1,
    airplayMult: 1,
    promoCostMult: 1,
    streamPayoutMult: 1,
    tariffMult: 1,
    genreMult: {},
    channelMult: { radio: 1, press: 1, tv: 1, tvad: 1, mv: 1, tour: 1, billboard: 1, social: 1, creator: 1, playlist: 1, tiktok: 1 },
    ownedRadioGroups: s.radioMarket?.owned?.length ?? 0
  };
  for (const m of s.worldMods) {
    const e = m.effects;
    w.salesMult *= e.salesMult ?? 1;
    w.physicalMult *= e.physicalMult ?? 1;
    w.digitalMult *= e.digitalMult ?? 1;
    w.streamsMult *= e.streamsMult ?? 1;
    w.airplayMult *= e.airplayMult ?? 1;
    w.promoCostMult *= e.promoCostMult ?? 1;
    w.streamPayoutMult *= e.streamPayoutMult ?? 1;
    w.tariffMult *= e.tariffMult ?? 1;
    if (e.genreMult) for (const [g, v] of Object.entries(e.genreMult)) w.genreMult[g] = (w.genreMult[g] ?? 1) * v;
    for (const ch of Object.keys(CHANNEL_MOD_KEYS)) {
      const k = CHANNEL_MOD_KEYS[ch];
      const v = e[k];
      if (typeof v === "number") w.channelMult[ch] = (w.channelMult[ch] ?? 1) * v;
    }
  }
  return w;
}
function releaseAvgHook(s, release) {
  if (release.compilation) return release.compilation.avgHook;
  const p = findProjectById(s, release.projectId);
  if (!p || !p.tracks.length) return 65;
  if (release.kind === "single") {
    const t = p.tracks.find((x) => x.id === release.trackIds[0]);
    return t?.hook ?? 65;
  }
  return p.tracks.reduce((t, x) => t + x.hook, 0) / p.tracks.length;
}
function campaignEffects(s, release, artist, forAlbum, world, opts) {
  const year = s.date.year;
  const w = world ?? collectWorld(s);
  const effs = {
    cost: 0,
    heatGain: 0,
    salesMult: 0,
    radioPromo: 0,
    streamMult: 0,
    paidShareBonus: 0,
    videoShareBonus: 0,
    fansPct: 0,
    fameGain: 0,
    stress: 0,
    energy: 0,
    viralChance: 0,
    mvOn: false,
    tvOn: false,
    activeChannels: []
  };
  const promoStaffDiscount = Math.min(0.25, defaultPromoStaffSkill(s) * 0.05);
  const stats = artist ? effectiveStats(artist) : { vocal: 60, writing: 60, stage: 60, charm: 60 };
  const m = artist ? conditionMods(artist) : null;
  const hook = releaseAvgHook(s, release);
  const xmas = s.date.week >= 46 || s.date.week === 52;
  const inCycle = artist?.promoCycle && (artist.promoCycle.anchorReleaseId === release.id || (artist.promoCycle.kind === "album" && artist.promoCycle.projectId === release.projectId || release.compilation?.kind === "greatest" && artist.promoCycle.projectId === release.projectId));
  const levels = release.campaign.levels;
  for (const ch of availableChannels(year)) {
    const level = levels[ch] ?? 0;
    if (!level) continue;
    const def = CHANNEL_MAP[ch];
    if (!def) continue;
    const frac = CH_LEVEL_FRAC[level] ?? 0;
    if (frac <= 0) continue;
    let eff = frac * channelStrength(ch, year) * (w.channelMult[ch] ?? 1);
    const e = def.effects;
    if (ch === "tv" || ch === "tour" || ch === "tv_showcase") {
      const stageFactor = clamp(0.72 + 0.55 * (stats.stage / 100), 0.6, 1.32) * (artist ? clamp(0.62 + artist.energy / 170, 0.62, 1.16) : 1);
      eff *= stageFactor;
    }
    if (ch === "creator" || ch === "tiktok") eff *= clamp(0.82 + hook / 260, 0.85, 1.3);
    if (ch === "radio") eff *= 1 + 0.04 * w.ownedRadioGroups;
    if (ch === "tvad") eff *= xmas ? 1.5 : 1;
    if (forAlbum && ch === "radio") eff *= 0.55;
    if (inCycle) eff *= 1.08;
    if (m && m.severe && (ch === "tv" || ch === "tour")) eff *= 0.7;
    let cost = channelCost(ch, level, year) * w.promoCostMult;
    cost *= 1 - promoStaffDiscount;
    if (ch === "mv") effs.mvOn = true;
    if (ch === "tv") effs.tvOn = true;
    effs.cost += cost;
    effs.activeChannels.push(ch);
    effs.heatGain += e.heat * eff * 0.55;
    effs.salesMult += e.sales * eff;
    effs.radioPromo += e.radio * eff * 0.8;
    effs.streamMult += e.streams * eff;
    effs.paidShareBonus += e.paidShare * eff;
    effs.videoShareBonus += e.videoShare * eff;
    effs.fansPct += e.fansPct * eff;
    effs.fameGain += e.fame * eff;
    effs.stress += e.stress * eff * 0.75;
    effs.energy += e.energy * eff * 0.8;
    effs.viralChance += e.viralChance * eff * 0.6;
  }
  return effs;
}
function suggestCampaign(s, release, budgetCap) {
  const year = s.date.year;
  const artist = findArtistById(s, release.artistId);
  const isAlbum = release.kind === "album";
  const wk = release.weeksSinceRelease;
  const inCycle = !!artist?.promoCycle && (artist.promoCycle.anchorReleaseId === release.id || artist.promoCycle.projectId === release.projectId);
  const pos = isAlbum ? release.lastAlbumPos : release.lastSinglePos;
  const heat = release.heat;
  const chan = availableChannels(year);
  const has = (c) => chan.includes(c);
  const lv = {};
  const set = (c, v) => {
    if (has(c)) lv[c] = clamp(Math.round(v), 0, 3);
  };
  const launch = wk <= 2;
  const active = wk <= 14 && inCycle || pos != null && pos <= 40 || heat >= 42;
  const lowEnergy = artist ? artist.energy < 42 || (artist.conditions ?? []).some((c) => ["burnout", "depression", "addiction", "vocal_damage"].includes(c.id)) : false;
  if (launch) {
    set("radio", year >= 1999 && year <= 2012 ? 3 : 2);
    if (isAlbum) {
      set("tv", lowEnergy ? 0 : 2);
      set("mv", 2);
      set("press", 1);
      set("billboard", 2);
      set("social", 1);
      set("creator", 1);
      set("playlist", year >= 2018 ? 2 : 1);
      set("tiktok", year >= 2018 ? 2 : 0);
      set("tour", 0);
    } else {
      set("tv", lowEnergy ? 0 : 2);
      set("press", 1);
      if (year >= 2013 && year <= 2017) {
        set("mv", 2);
        set("creator", 2);
        set("playlist", 1);
        set("tiktok", 0);
        set("billboard", 1);
      } else if (year >= 2018) {
        set("tiktok", 2);
        set("playlist", 2);
        set("social", 1);
        set("mv", 2);
        set("creator", 1);
        set("billboard", 0);
      } else {
        set("billboard", 1);
        set("tour", year >= 1970 ? 1 : 0);
        set("social", year >= 2008 ? 1 : 0);
      }
    }
  } else if (active) {
    set("radio", isAlbum ? 0 : pos != null && pos <= 40 ? 2 : 1);
    if (!isAlbum) {
      if (year >= 2013 && year <= 2017) {
        set("creator", 1);
        set("mv", 1);
        set("playlist", pos != null && pos <= 40 ? 1 : 0);
      } else if (year >= 2018) {
        set("tiktok", 1);
        set("playlist", 2);
        set("social", 1);
      } else {
        if (pos != null && pos <= 20) {
          set("tv", lowEnergy ? 0 : 1);
          set("tour", 0);
        }
        set("social", year >= 2008 ? 1 : 0);
      }
    } else {
      set("playlist", year >= 2018 ? 1 : 0);
      set("social", year >= 2008 ? 1 : 0);
      set("tv", lowEnergy ? 0 : 1);
    }
  } else {
    if (pos != null && pos <= 20 && !isAlbum) set("radio", 1);
    if (wk > 20) return { levels: {}, cost: 0, notes: ["\u53D1\u884C\u5DF2\u8FDB\u5165\u957F\u5C3E\u671F\uFF0C\u5EFA\u8BAE\u505C\u6B62\u4ED8\u8D39\u6295\u653E\u3002"] };
  }
  if (release.isHoliday && (s.date.week >= 46 || s.date.week <= 52) && s.date.week >= 44) {
    set("radio", 2);
    set("tvad", 2);
    set("tiktok", year >= 2018 ? 2 : 0);
    set("playlist", 2);
    set("social", 1);
  }
  if (isAlbum && year >= 1990 && s.date.week >= 46 && !release.isHoliday) set("tvad", 1);
  const fameTier = artist ? artist.fame < 24 ? 0 : artist.fame < 54 ? 1 : 2 : 1;
  if (fameTier === 0) {
    for (const k of Object.keys(lv)) lv[k] = 0;
    if (!isAlbum) {
      if (launch) {
        set("radio", 1);
        set("press", 1);
        if (year >= 2010) set("social", 1);
      } else if (pos != null && pos <= 60) set("radio", 1);
    } else {
      if (launch) {
        set("press", 1);
        if (year >= 2010) set("social", 1);
      }
    }
  } else if (fameTier === 1) {
    for (const k of Object.keys(lv)) lv[k] = Math.min(2, lv[k]);
  }
  const priority = ["billboard", "press", "tvad", "mv", "tour", "social", "tv", "creator", "tiktok", "playlist", "radio"];
  const toLevels = () => {
    const out = {};
    for (const [k, v] of Object.entries(lv)) if (v > 0) out[k] = v;
    return out;
  };
  const calcCost = (levels2) => {
    const tmp = { ...release, campaign: { auto: true, levels: levels2 } };
    return campaignEffects(s, tmp, artist, isAlbum).cost;
  };
  let levels = toLevels();
  let cost = calcCost(levels);
  let guard = 0;
  while (cost > budgetCap && guard++ < 40) {
    let changed = false;
    for (const ch of priority) {
      if ((levels[ch] ?? 0) > 0) {
        const cur = levels[ch];
        if (cur <= 1) delete levels[ch];
        else levels[ch] = cur - 1;
        changed = true;
        break;
      }
    }
    if (!changed) break;
    cost = calcCost(levels);
  }
  return { levels, cost, notes: [] };
}
function competingPressure(s, release) {
  if (release.kind !== "single") return { pressure: 0, competitors: [] };
  const comps = [];
  let pressure = 0;
  for (const r of s.releases) {
    if (r.id === release.id || r.kind !== "single" || r.artistId !== release.artistId) continue;
    if (!r.launched || !r.onSale || r.salesPlan === "withheld") continue;
    if (r.weeksSinceRelease > 30 || r.heat < 8) continue;
    if (r.releaseAbsWeek > release.releaseAbsWeek + 0.5) continue;
    const w = 0.05 + 0.07 * clamp(r.heat / 80, 0, 1);
    pressure += w;
    comps.push({ id: r.id, title: r.title, heat: Math.round(r.heat) });
  }
  return { pressure: Math.min(0.2, pressure), competitors: comps };
}
function isTouringNow(s, artist) {
  if (!artist.tourId) return false;
  const t = s.tours.find((x) => x.id === artist.tourId);
  if (!t) return false;
  return t.status === "active" || t.status === "rehearsal" && s.date.absWeek >= t.startAbsWeek;
}
function defaultFormats(s, kind, year) {
  const base = suggestFormats(kind, year);
  return base;
}
function defaultPricesForFormats(formats, year, certMult = 1) {
  const out = {};
  for (const f of formats) out[f] = suggestedUnitPrice(f, year, certMult);
  return out;
}
function nextRelId(s) {
  return `rl${s.seq++}`;
}
function baseRelease(s, kind, patch) {
  const rel = {
    id: nextRelId(s),
    kind,
    artistId: "",
    projectId: "",
    trackIds: [],
    title: "",
    genre: "pop",
    releaseAbsWeek: s.date.absWeek,
    releaseYear: s.date.year,
    status: "active",
    formats: [],
    streaming: kind === "album" || s.date.year >= 2013,
    priceTier: "standard",
    campaign: { auto: true, levels: {} },
    heat: 0,
    radioMomentum: 0,
    weeksSinceRelease: 0,
    metrics: emptyMetrics(),
    history: [],
    peakSingle: null,
    peakAlbum: null,
    weeksOnChart: 0,
    weeksAtNo1: 0,
    lastSinglePos: null,
    lastAlbumPos: null,
    chartPoints: 0,
    totalPoints: 0,
    chartRun: [],
    specialsUsed: {},
    totalRevenue: 0,
    totalCost: 0,
    totalUnits: 0,
    totalStreams: 0,
    totalRoyalties: 0,
    totalCertUnits: 0,
    lastCertLevel: 0,
    totalClubUnits: 0,
    cover: { palette: 0, pattern: 0, font: 0, shape: 0 },
    launched: false,
    mvWeeks: 0,
    totalVideoStreams: 0,
    totalAirplay: 0,
    ...patch
  };
  return rel;
}
function emptyMetrics() {
  return {
    units: 0,
    physicalUnits: 0,
    digitalUnits: 0,
    streamsPaid: 0,
    streamsAd: 0,
    streamsProgrammed: 0,
    streamsVideo: 0,
    streamsTotal: 0,
    streamsWeighted: 0,
    airplay: 0,
    jukebox: 0,
    revenue: 0,
    manufacturingCost: 0,
    promoCost: 0,
    royaltyCost: 0,
    profit: 0,
    formats: [],
    points: 0,
    breakdown: [],
    equivalentUnits: 0,
    tea: 0,
    sea: 0,
    chartUnits: 0,
    certifiedUnits: 0,
    clubUnits: 0
  };
}
function createSingleRelease(s, rng, projectId, trackId, cfg = {}) {
  const project = findProjectById(s, projectId);
  if (!project) return { ok: false, error: "\u627E\u4E0D\u5230\u4F01\u5212" };
  if (project.status !== "finished" && project.status !== "released") return { ok: false, error: "\u4F01\u5212\u5C1A\u672A\u5B8C\u6210\uFF0C\u4E0D\u80FD\u53D1\u884C\u5355\u66F2" };
  const artist = s.artists.find((a) => a.id === project.artistId);
  if (!artist) return { ok: false, error: "\u627E\u4E0D\u5230\u827A\u4EBA" };
  if (artist.contract.type === "management") return { ok: false, error: "\u7ECF\u7EAA\u7EA6\u827A\u4EBA\u6CA1\u6709\u5531\u7247\u53D1\u884C\u6743" };
  const track = project.tracks.find((t) => t.id === trackId);
  if (!track) return { ok: false, error: "\u627E\u4E0D\u5230\u8BE5\u66F2\u76EE" };
  if (track.singleReleaseId) return { ok: false, error: "\u8FD9\u9996\u6B4C\u5DF2\u7ECF\u4F5C\u4E3A\u5355\u66F2\u53D1\u884C\u8FC7\u4E86" };
  if (s.releases.some((r) => r.kind === "single" && r.projectId === projectId && r.trackIds[0] === trackId)) return { ok: false, error: "\u8FD9\u9996\u6B4C\u5DF2\u7ECF\u4F5C\u4E3A\u5355\u66F2\u53D1\u884C\u8FC7\u4E86" };
  const albumOut = !!project.releaseId;
  const singleRole = project.type === "single" ? "standalone" : albumOut ? "promo" : "pre";
  if (singleRole === "pre" && project.preSinglesReleased >= 3) return { ok: false, error: "\u5148\u884C\u5355\u66F2\u6700\u591A\u53D1\u884C 3 \u9996\uFF0C\u8BE5\u53D1\u4E13\u8F91\u4E86\uFF01" };
  const year = s.date.year;
  const salesPlan = cfg.salesPlan ?? "wide";
  const onSale = salesPlan === "wide";
  const formats = salesPlan === "wide" || salesPlan === "radio_first" ? cfg.formats ?? defaultFormats(s, "single", year) : cfg.formats ?? defaultFormats(s, "single", year);
  const streaming = cfg.streaming ?? year >= 2013;
  if (salesPlan === "withheld" && !streaming) return { ok: false, error: "\u4E0D\u53D1\u552E\u5546\u4E1A\u5355\u66F2\u65F6\uFF0C\u81F3\u5C11\u8981\u5728 2013 \u5E74\u540E\u5F00\u542F\u6D41\u5A92\u4F53\u2014\u2014\u5426\u5219\u6CA1\u4EBA\u80FD\u542C\u5230\u8FD9\u9996\u6B4C\u3002" };
  const certMult = 1;
  const prices = cfg.prices ?? defaultPricesForFormats(formats, year, certMult);
  const cover = cfg.cover ?? { ...project.cover, palette: (project.cover.palette + (singleRole === "pre" ? 3 : 7)) % 16 };
  const isHoliday = !!THEME_MAP[project.theme]?.holiday;
  const rel = baseRelease(s, "single", {
    artistId: artist.id,
    projectId: project.id,
    trackIds: [track.id],
    title: track.title,
    genre: track.genre ?? project.genre,
    formats,
    prices,
    streaming,
    salesPlan,
    onSale,
    limited: salesPlan === "wide" ? !!cfg.limited : false,
    suspended: false,
    cover,
    isHoliday,
    singleRole,
    certMult,
    explicitLevel: cfg.explicitLevel ?? project.explicitPlan ?? "clean",
    distChannels: cfg.distChannels,
    overseasRegions: cfg.overseasRegions,
    webStore: cfg.webStore,
    signedEdition: cfg.signedEdition,
    limitedEdition: cfg.limitedEdition,
    campaign: { auto: cfg.campaignAuto ?? true, levels: cfg.campaignLevels ?? {} },
    crossPromo: void 0
  });
  if (singleRole === "pre") project.preSinglesReleased += 1;
  track.singleReleaseId = rel.id;
  if (project.type === "single") project.status = "released";
  s.releases.push(rel);
  return { ok: true, release: rel };
}
function createAlbumRelease(s, rng, projectId, cfg = {}) {
  const project = findProjectById(s, projectId);
  if (!project) return { ok: false, error: "\u627E\u4E0D\u5230\u4F01\u5212" };
  if (project.type === "single") return { ok: false, error: "\u5355\u66F2\u4F01\u5212\u8BF7\u53D1\u884C\u5355\u66F2" };
  if (project.status !== "finished") return { ok: false, error: "\u4F01\u5212\u5C1A\u672A\u5B8C\u6210" };
  if (project.releaseId) return { ok: false, error: "\u8BE5\u4F01\u5212\u5DF2\u7ECF\u53D1\u884C\u8FC7\u4E13\u8F91" };
  const artist = s.artists.find((a) => a.id === project.artistId);
  if (!artist) return { ok: false, error: "\u627E\u4E0D\u5230\u827A\u4EBA" };
  const year = s.date.year;
  const certMult = discTierForDuration(project.tracks.reduce((t, x) => t + x.durationSec, 0));
  const formats = cfg.formats ?? defaultFormats(s, "album", year);
  const prices = cfg.prices ?? defaultPricesForFormats(formats, year, certMult);
  const streaming = cfg.streaming ?? true;
  const rel = baseRelease(s, "album", {
    artistId: artist.id,
    projectId: project.id,
    trackIds: project.tracks.map((t) => t.id),
    title: project.title,
    genre: project.genre,
    formats,
    prices,
    streaming,
    onSale: true,
    salesPlan: "wide",
    cover: cfg.cover ?? project.cover,
    isHoliday: project.variant ? false : !!THEME_MAP[project.theme]?.holiday,
    certMult,
    category: project.variant === "remix" ? "remix" : project.variant === "live" ? "live" : void 0,
    explicitLevel: cfg.explicitLevel ?? project.explicitPlan ?? "clean",
    distChannels: cfg.distChannels,
    overseasRegions: cfg.overseasRegions,
    webStore: cfg.webStore,
    signedEdition: cfg.signedEdition,
    limitedEdition: cfg.limitedEdition,
    totalDurationSec: project.tracks.reduce((t, x) => t + x.durationSec, 0),
    campaign: { auto: cfg.campaignAuto ?? true, levels: cfg.campaignLevels ?? {} },
    crossPromo: cfg.crossPromo
  });
  project.releaseId = rel.id;
  project.status = "released";
  s.releases.push(rel);
  return { ok: true, release: rel };
}
function singleChartEligible(release, year) {
  if (release.kind !== "single") return true;
  if (year <= 1998) return !!release.onSale;
  return true;
}
function fmtNum(n) {
  return Math.round(n).toLocaleString("en-US");
}
function actualPrice(release, fmt, suggested) {
  const p = release.prices?.[fmt];
  return p && p > 0 ? p : suggested;
}
function webEditionMultiplier(artist, release) {
  if (!release.webStore && !release.signedEdition && !release.limitedEdition) return 1;
  const dieRatio = clamp((artist.diehardFans ?? 0) / Math.max(1, artist.fans), 0.03, 0.95);
  const dieF = 0.42 + 0.9 * clamp(dieRatio / 0.25, 0.35, 1.75) * clamp((artist.fandomRep ?? 55) / 60, 0.45, 1.3);
  let m = 1;
  if (release.signedEdition) m *= 1 + 0.16 * dieF;
  if (release.limitedEdition) m *= 1 + 0.2 * dieF * (release.formats?.includes("vinylLP") ? 1.12 : 1);
  if (release.webStore) m *= 1.06 + 0.05 * dieF;
  return clamp(m, 1, 1.8);
}
function statusFactorInline(artist) {
  switch (artist.statusId) {
    case "legend":
      return 1.08;
    case "icon":
      return 1.06;
    case "superstar":
      return 1.05;
    case "breakout":
      return 1.03;
    case "small":
      return 1;
    case "promising":
      return 0.99;
    case "past":
      return 0.86;
    default:
      return 0.95;
  }
}
function calcRingtoneRevenue(artist, release, hook, appealIdx, heatIdx, year, rng) {
  if (release.kind !== "single" || year < 2003 || year > 2008) return { units: 0, revenue: 0 };
  const scale = dollarScale(year);
  const fameIdx = 0.16 + 0.84 * Math.pow(clamp(artist.fame, 0, 100) / 100, 0.9);
  const fit = RINGTONE_FIT_LOCAL[release.genre] ?? 1;
  const units = Math.max(0, 9e3 * Math.pow(fameIdx, 1) * fit * Math.pow(hook / 65, 1.6) * Math.pow(appealIdx, 1.1) * heatIdx * (0.8 + (year - 2003) * 0.06) * rng.range(0.8, 1.2));
  const revenue = units * 1.35 * clamp(scale / 0.95, 0.8, 1.25);
  return { units, revenue };
}
function albumSinglePromoLift(s, album, absWeek) {
  const scores = [];
  for (const r of s.releases) {
    if (r.kind !== "single" || !r.launched || r.projectId !== album.projectId) continue;
    if (album.editionType && r.releaseAbsWeek > album.releaseAbsWeek) continue;
    const age = absWeek - r.releaseAbsWeek;
    if (age < 0 || age > 60) continue;
    const pos = r.lastSinglePos;
    const posScore = pos == null ? 0 : pos === 1 ? 1 : pos <= 5 ? 0.86 : pos <= 10 ? 0.72 : pos <= 20 ? 0.56 : pos <= 40 ? 0.38 : pos <= 75 ? 0.22 : 0.1;
    const heatScore = clamp(r.heat / 100, 0, 1) * 0.42;
    const airScore = clamp((r.metrics.airplay ?? 0) / 45, 0, 1) * 0.24;
    const recency = Math.exp(-age / 26);
    const score = clamp(Math.max(posScore, heatScore + airScore) * recency, 0, 1);
    if (score > 0.02) scores.push(score);
  }
  if (scores.length === 0) return 0;
  scores.sort((a, b) => b - a);
  let lift = scores[0] * 0.3;
  for (let i = 1; i < Math.min(4, scores.length); i++) lift += scores[i] * (i === 1 ? 0.13 : i === 2 ? 0.07 : 0.04);
  return clamp(lift, 0, 0.48);
}
function processReleaseWeek(s, release, ctx) {
  const { year, week, absWeek, scale, world, report, rng } = ctx;
  const artist = findArtistById(s, release.artistId);
  if (!artist) return;
  if (release.releaseAbsWeek > absWeek) return;
  if (!release.launched) launchRelease(s, release, ctx);
  else release.weeksSinceRelease += 1;
  const project = findProjectById(s, release.projectId);
  const comp = release.compilation;
  const isAlbum = release.kind === "album";
  const isHoliday = !!release.isHoliday;
  const wk = release.weeksSinceRelease;
  const countryFamily = ["country", "americana", "bluegrass", "rockabilly"].includes(release.genre);
  const rapFamily = ["hiphop", "trap"].includes(release.genre);
  const teenIdol = isTeenIdol(artist);
  const ownedRadioPref = ownedRadioPreference(s.radioMarket?.owned ?? [], release.genre);
  const relDiscPct = release.discount && release.discount.weeksLeft > 0 ? release.discount.pct : 0;
  const d2cDiscPct = release.webStore ? (s.storeDiscounts ?? []).find((x) => x.scope === "d2c" && x.weeksLeft > 0)?.pct ?? 0 : 0;
  const rd = relDiscPct / 100;
  const discDemand = 1 + rd * 1.7 + d2cDiscPct / 100 * 1.9;
  const isAnchorRel = artist.promoCycle?.anchorReleaseId === release.id;
  const freshIdx = isAnchorRel ? clamp((artist.promoCycle?.freshness ?? 70) / 100, 0.3, 1) : 0.55;
  const salesBoostMult = release.salesBoost && release.salesBoost.weeksLeft > 0 ? release.salesBoost.mult : 1;
  const fanBuzzMult = (0.9 + freshIdx * 0.14 + clamp(artist.buzz ?? 25, 0, 100) / 100 * 0.08) * salesBoostMult;
  const mfgCostMult = mfgUnitCostMult(s);
  const chM = channelMults(s);
  const refs = refsFor(year);
  const statsEff = effectiveStats(artist);
  const cmod = conditionMods(artist);
  const cEff = campaignEffects(s, release, artist, isAlbum, world);
  const rev = release.review;
  const userLift = rev ? 1 + clamp((rev.userScore - 6.5) / 10 * 0.24, -0.05, 0.06) * (wk <= 20 ? 1 : 0.3) : 1;
  const criticLift = rev ? 1 + clamp((rev.mediaScore - 65) / 100 * 0.3, -0.06, 0.08) * (isAlbum ? 1 : 0.5) : 1;
  const season = holidaySeason(week);
  const fame = clamp(artist.fame, 0, 100);
  const fameIdx = 0.16 + 0.84 * Math.pow(fame / 100, 0.9);
  const fans = Math.max(100, artist.fans);
  const fanIdx = clamp(Math.pow(fans / 2e6, 0.35), 0.06, 1.35);
  const heatIdx = 0.3 + 0.7 * clamp(release.heat, 0, 100) / 100;
  let genreF = genreFit(release.genre, year) * (world.genreMult[release.genre] ?? 1);
  if (isAlbum && project && release.trackIds.length > 1) {
    const gs = releaseTrackGenres(s, release);
    if (gs.length > 1) {
      let bestGF = 0, sumGF = 0;
      for (const g of gs) {
        const gf = genreFit(g, year) * (world.genreMult[g] ?? 1);
        sumGF += gf;
        if (gf > bestGF) bestGF = gf;
      }
      genreF = bestGF * 0.55 + sumGF / gs.length * 0.45;
    }
  }
  const aff = artist.affinity[release.genre] ?? 60;
  const affIdx = 0.8 + 0.25 * (aff / 100);
  const imprintB = imprintMatch(s, artist) ? 1.06 : 1;
  const ownedRadio = world.ownedRadioGroups;
  const banned = (artist.radioBanWeeks ?? 0) > 0;
  const slowburn = hasTrait(artist, "slowburn");
  const lastPos = isAlbum ? release.lastAlbumPos : release.lastSinglePos;
  const chartBoost = lastPos == null ? 1 : lastPos === 1 ? 1.3 : lastPos <= 5 ? 1.2 : lastPos <= 10 ? 1.14 : lastPos <= 20 ? 1.07 : lastPos <= 40 ? 1.03 : 1;
  const inCycle = !!artist.promoCycle && (artist.promoCycle.anchorReleaseId === release.id || artist.promoCycle.kind === "album" && (artist.promoCycle.projectId === release.projectId || comp?.kind === "greatest" && artist.promoCycle.projectId === comp.artistIds[0]));
  const genreSeason = isHoliday ? 1 + 4 * Math.pow(season, 1.15) : week >= 46 ? 1 + (week - 45) * 0.018 : week <= 2 ? 0.95 : 1;
  const explicitLv = release.explicitLevel ?? project?.explicitPlan ?? "clean";
  const isHardcoreGenre = ["hiphop", "punk", "metal", "rock", "rnb", "grunge"].includes(release.genre);
  const explicitRadioMult = explicitLv === "explicit" ? 0.78 : explicitLv === "clean" ? 1.03 : 1.02;
  const explicitStreamMult = explicitLv === "explicit" ? 0.94 : explicitLv === "clean" ? 0.97 : 1.03;
  const explicitSalesMult = explicitLv === "explicit" ? isHardcoreGenre ? 1.03 : 0.97 : explicitLv === "clean" ? isHardcoreGenre ? 0.96 : 1 : 1.04;
  const touringNow = isTouringNow(s, artist);
  const headBonus = imprintHeadBonus(s, artist.imprintId);
  const fatigueVal = clamp(artist.fatigue ?? 10, 0, 100);
  const fatigueMult = 1 - clamp(fatigueVal - 35, 0, 65) / 100 * 0.46;
  const statusRadio = statusFactorInline(artist);
  const diehardIdx = clamp(Math.pow(Math.max(100, artist.diehardFans ?? Math.max(100, artist.fans * 0.2)) / 4e5, 0.32), 0.05, 1.35);
  const releaseCampaignLevels = release.campaign.levels;
  const playlistPush = (releaseCampaignLevels.playlist ?? 0) / 3;
  const tiktokPush = (releaseCampaignLevels.tiktok ?? 0) > 0 ? 1 : 0;
  const creatorPush = (releaseCampaignLevels.creator ?? 0) > 0 ? 1 : 0;
  const streamCtxBase = {
    playlistBonus: playlistPush,
    videoBonus: cEff.videoShareBonus / 3 + (releaseCampaignLevels.mv ?? 0) / 3,
    mvOn: cEff.mvOn,
    tiktokOn: tiktokPush > 0,
    creatorOn: creatorPush > 0
  };
  const retailCtx = {
    explicit: explicitLv === "explicit",
    holidaySeason: week >= 46 || season > 0.05,
    touring: touringNow,
    diehardRatio: clamp((artist.diehardFans ?? 0) / Math.max(1, artist.fans), 0.03, 0.95),
    genre: release.genre
  };
  const physMix = computeRetailMix("physical", year, release.distChannels, retailCtx);
  const digMix = computeRetailMix("digital", year, release.distChannels, retailCtx);
  if (isHoliday) {
    if (season > 0.01) {
      const projectHype = project?.preHype ?? 0;
      const base = 46 + artist.fame * 0.3 + projectHype * 0.35 + cEff.heatGain * 1.5;
      release.heat = clamp(Math.max(release.heat, base) * (0.5 + 0.5 * season) + 20 * season, 0, 100);
    } else if (week <= 7) {
      release.heat = Math.max(0, release.heat * 0.5 - 10);
    } else {
      release.heat = Math.min(release.heat, 7);
    }
  }
  const condSales = cmod.salesMult;
  const severeCond = cmod.severe;
  let streamRevenueFromPlatforms = 0;
  let platformDiscovery = 0;
  let platformLines = [];
  let singleInputs = null;
  let salesPotential = 0;
  if (!isAlbum) {
    const track = project?.tracks.find((t) => t.id === release.trackIds[0]);
    const hook = track?.hook ?? 65;
    const quality = track?.quality ?? 65;
    const appealIdx = clamp((0.55 * hook + 0.45 * quality) / 72, 0.2, 1.7);
    const decay = Math.pow(0.975, Math.min(wk, 300)) * (slowburn ? Math.pow(1.012, Math.min(wk, 40)) : 1) * (countryFamily ? Math.pow(1.0065, Math.min(wk, 90)) : 1);
    let target = 0.1 + 0.26 * fameIdx + 0.2 * (release.heat / 100) + cEff.radioPromo + 0.034 * ownedRadio + ((artist.publicRep ?? 55) - 50) * 16e-4 + (artist.buzz ?? 25) * 7e-4 + (touringNow ? 0.03 : 0) + (statusRadio - 1) * 0.22 + (explicitLv === "explicit" ? -0.03 : 0) + (fatigueVal > 60 ? -0.04 : 0) + ownedRadioPref.momentumDelta + (teenIdol ? -0.07 : 0) + (countryFamily ? 0.02 : 0);
    if ((release.djSupportWeeks ?? 0) > 0) target += 0.12;
    if (year >= 2010 && (release.heat > 78 || (release.viralBoost?.weeksLeft ?? 0) > 0)) target += 0.07;
    if (inCycle) target += 0.02;
    if (banned) target = 0.02;
    target = clamp(target, 0.02, 1.25);
    const dealPressure = (release.radioDealWeeks ?? 0) > 0;
    const downSpeed = dealPressure ? 0.56 : cEff.radioPromo > 0.05 ? year >= 1999 && year <= 2012 ? 0.14 : 0.24 : 0.34;
    const speed = target > release.radioMomentum ? 0.36 : downSpeed;
    if (banned) release.radioMomentum *= 0.35;
    else release.radioMomentum = clamp(release.radioMomentum + (target - release.radioMomentum) * speed, 0, 1.25);
    const radioFitF = genreFitLabel(release.genre, year);
    const radioLift = clamp(release.radioMomentum, 0, 1.25);
    const airplayMult = (1 + 0.04 * ownedRadio) * (1 + 0.015 * (s.friendlyStations ?? 0)) * (banned ? 0.08 : 1) * (1 + (criticLift - 1) * 0.8) * (isHoliday ? 1 + 0.5 * season : 1) * world.airplayMult * explicitRadioMult * headBonus.revenueMult * fatigueMult * ownedRadioPref.airplayMult * (teenIdol ? 0.72 : 1) * (countryFamily ? 1.16 : 1);
    const airplay = refs.airplay * 0.56 * Math.pow(fameIdx, 1.08) * Math.pow(appealIdx, 0.9) * release.radioMomentum * Math.pow(heatIdx, 0.35) * genreF * radioFitF * chartBoost * airplayMult * rng.range(0.94, 1.06);
    const streamOn = year >= 2013 && release.streaming;
    const mix = streamMixFor(year);
    let streamsPaid = 0, streamsAd = 0, streamsProgrammed = 0, streamsVideo = 0;
    let streamsTotal = 0;
    if (streamOn) {
      const viralMult = release.viralBoost && release.viralBoost.weeksLeft > 0 ? release.viralBoost.streamMult : 1;
      const sSeason = isHoliday ? 1 + 4.4 * Math.pow(season, 1.1) : week >= 46 ? 1 + (week - 45) * 8e-3 : week <= 2 ? 0.98 : 1;
      const core2 = refs.streamsRaw * 1e6 * 0.5 * Math.pow(fameIdx, 1.05) * Math.pow(appealIdx, 1.05) * Math.pow(fanIdx, 0.85) * heatIdx * decay * genreF * affIdx * imprintB * userLift * sSeason * world.streamsMult * chartBoost * (1 + cEff.streamMult) * (1 + 0.03 * ownedRadio) * (1 - (1 - condSales) * 0.5) * explicitStreamMult * fatigueMult * (countryFamily ? 0.86 : 1) * (rapFamily ? 1.06 : 1);
      const tail = refs.streamsRaw * 1e6 * 0.03 * Math.pow(fameIdx, 0.8) * Math.pow(fanIdx, 0.7) * appealIdx * sSeason * world.streamsMult * viralMult * explicitStreamMult;
      streamsTotal = Math.max(0, (core2 + tail) * viralMult * rng.range(0.94, 1.06));
      const alloc = allocateStreams(year, streamsTotal, release.distChannels, mix, streamCtxBase);
      streamsPaid = alloc.paid;
      streamsAd = alloc.ad;
      streamsProgrammed = alloc.programmed;
      streamsVideo = alloc.video;
      streamsTotal = alloc.total;
      streamRevenueFromPlatforms = alloc.revenue * world.streamPayoutMult * chM.streamRevMult;
      platformDiscovery = alloc.discovery;
      platformLines = alloc.lines;
    }
    const streamsWeighted = weightedStreams({ paid: streamsPaid, ad: streamsAd, video: streamsVideo, programmed: streamsProgrammed }, year);
    const radioSalesLift = 1 + (year < 2013 ? 0.11 : 0.045) * radioLift;
    const tierMult = 1;
    const firstWeekMult = wk === 0 ? slowburn || countryFamily ? 0.88 : 1.06 : 1;
    const pressure = competingPressure(s, release).pressure;
    const rawSales = refs.sales * 0.58 * Math.pow(fameIdx, 1.15) * appealIdx * heatIdx * Math.pow(fanIdx, 0.5) * decay * genreF * affIdx * imprintB * (1 + cEff.salesMult) * radioSalesLift * userLift * criticLift * genreSeason * world.salesMult * chartBoost * firstWeekMult * (1 - pressure) * condSales * explicitSalesMult * (year >= 2013 && !release.streaming ? 1.08 : 1) * headBonus.revenueMult * fatigueMult * Math.pow(diehardIdx / 0.5, 0.16) * rng.range(0.92, 1.08) * (countryFamily ? 0.9 : 1) * (rapFamily ? 1.06 : 1);
    salesPotential = rawSales * discDemand * fanBuzzMult;
    singleInputs = { units: rawSales * discDemand * fanBuzzMult, streamsPaid, streamsAd, streamsProgrammed, streamsVideo, streamsTotal, streamsWeighted, airplay, jukebox: 0 };
  }
  let pureSalesBase = 0;
  let albumStreams = { paid: 0, ad: 0, programmed: 0, video: 0, total: 0, weighted: 0 };
  let albumQuality = 65, albumHook = 65;
  if (isAlbum) {
    if (comp) {
      albumQuality = comp.avgQuality;
      albumHook = comp.avgHook;
    } else if (project) {
      const sumQ = project.tracks.reduce((t, x) => t + x.quality, 0);
      albumQuality = project.tracks.length ? sumQ / project.tracks.length : 65;
      albumHook = project.tracks.reduce((t, x) => t + x.hook, 0) / Math.max(1, project.tracks.length);
    }
    const appealIdx = clamp((0.42 * albumHook + 0.58 * albumQuality) / 72, 0.2, 1.65);
    const qualityIdx = clamp(albumQuality / 64, 0.3, 1.6);
    const eraLegs = year >= 2013 ? 0.011 : 3e-3;
    const qualityLegs = clamp((albumQuality - 58) / 100, 0, 0.42) * (year >= 2013 ? 0.034 : 0.012);
    const mergedLegs = (release.versions ?? []).some((v) => v.type === "remaster" || v.type === "anniversary") ? 8e-3 : 0;
    const decay = isHoliday ? 1 : Math.pow(0.955 + eraLegs + qualityLegs + mergedLegs + (countryFamily ? 6e-3 : 0), Math.min(wk, 260)) * (wk > 2 && year >= 2013 && albumQuality >= 76 && release.category !== "dvd" ? 1.05 : 1);
    let target = 0.1 + 0.2 * fameIdx + 0.16 * (release.heat / 100) + cEff.radioPromo + 0.03 * ownedRadio + (inCycle ? 0.03 : 0) + ((artist.publicRep ?? 55) - 50) * 16e-4 + (artist.buzz ?? 25) * 7e-4 + (touringNow ? 0.02 : 0) + (statusRadio - 1) * 0.2 + (explicitLv === "explicit" ? -0.03 : 0) + ownedRadioPref.momentumDelta + (teenIdol ? -0.07 : 0) + (countryFamily ? 0.02 : 0);
    if (banned) target = 0.02;
    target = clamp(target, 0.02, 1.15);
    const speed = target > release.radioMomentum ? 0.34 : 0.26;
    if (banned) release.radioMomentum *= 0.35;
    else release.radioMomentum = clamp(release.radioMomentum + (target - release.radioMomentum) * speed, 0, 1.2);
    const radioLift = clamp(release.radioMomentum, 0, 1.2);
    const radioSalesLift = 1 + (year < 2013 ? 0.07 : 0.03) * radioLift;
    const funnelFactor = 1 + 0.5 * clamp(project?.funnel ?? 0, 0, 1) * Math.pow(0.95, Math.min(wk, 60));
    const preBoost = wk === 0 && project ? 1 + Math.min(0.25, project.preHype * 8e-3) : 1;
    let edSales = 1, edStream = 1, baseMult = 1;
    if (release.editionType === "deluxe") {
      edSales = 0.62;
      edStream = 0.72;
    } else if (release.editionType === "live") {
      edSales = 0.42;
      edStream = 0.5;
    } else if (release.editionType === "anniversary") {
      edSales = 0.5 + 0.04 * Math.min(6, (release.editionMilestone ?? 5) / 5);
      edStream = 0.78;
    }
    if (release.category === "dvd") {
      const vq = clamp((release.videoQuality ?? 60) / 100, 0.2, 1.2);
      edSales *= (0.45 + vq * 0.95) * 0.13;
      edStream = 0;
    }
    if (release.category === "remix") {
      edSales *= 0.82;
      edStream *= 1.22;
    }
    if (release.category === "live") {
      edSales *= 0.9;
      edStream *= 0.85;
    }
    if (comp?.kind === "greatest") {
      baseMult = 0.72 + 0.045 * Math.min(12, comp.hitCount);
    }
    if (comp?.kind === "label") baseMult = 0.62;
    let compFameIdx = fameIdx, compFanIdx = fanIdx;
    if (comp?.kind === "label" && comp.artistIds.length > 1) {
      const arts = comp.artistIds.map((id) => findArtistById(s, id)).filter(Boolean);
      const avgFame = arts.reduce((t, a) => t + a.fame, 0) / arts.length;
      const maxFame = Math.max(...arts.map((a) => a.fame));
      const totalFans = arts.reduce((t, a) => t + a.fans, 0);
      compFameIdx = 0.16 + 0.84 * Math.pow((avgFame * 0.55 + maxFame * 0.45) / 100, 0.9);
      compFanIdx = clamp(Math.pow(totalFans / 2e6, 0.35), 0.06, 1.35);
    }
    const seasonAlbum = isHoliday ? 1 + 4.2 * Math.pow(season, 1.15) : week >= 46 ? 1 + (week - 45) * 0.03 : week <= 2 ? 0.92 : 1;
    const launchAdj = wk === 0 ? hasTrait(artist, "slowburn") ? 0.9 : 1.05 : 1;
    const singlePromoLift = release.compilation || release.category === "dvd" ? 0 : albumSinglePromoLift(s, release, absWeek);
    pureSalesBase = refs.album * 0.5 * Math.pow(compFameIdx, 0.9) * Math.pow(compFanIdx, 0.85) * Math.pow(qualityIdx, 0.8) * heatIdx * Math.pow(appealIdx, 0.45) * (1 + singlePromoLift) * decay * funnelFactor * preBoost * genreF * affIdx * imprintB * baseMult * edSales * (1 + cEff.salesMult) * radioSalesLift * userLift * criticLift * seasonAlbum * world.salesMult * chartBoost * launchAdj * condSales * explicitSalesMult * (year >= 2013 && !release.streaming ? 1.18 : 1) * headBonus.revenueMult * fatigueMult * Math.pow(diehardIdx / 0.5, 0.3) * webEditionMultiplier(artist, release) * (release.webStore ? chM.webStoreMult : 1) * discDemand * fanBuzzMult * rng.range(0.93, 1.07);
    if (year >= 2013 && release.streaming) {
      const mix = streamMixFor(year);
      const viralMult = release.viralBoost && release.viralBoost.weeksLeft > 0 ? release.viralBoost.streamMult : 1;
      const sSeason = isHoliday ? 1 + 4.4 * Math.pow(season, 1.1) : week >= 46 ? 1 + (week - 45) * 0.01 : week <= 2 ? 0.97 : 1;
      const compression = comp?.kind === "label" ? 0.55 : 1;
      const promoStreamMul = release.compilation || release.category === "dvd" ? 1 : 1 + albumSinglePromoLift(s, release, absWeek) * 0.5;
      const core2 = refs.streamsRaw * 1e6 * 0.3 * compression * Math.pow(compFameIdx, 1) * Math.pow(compFanIdx, 0.75) * qualityIdx * heatIdx * decay * funnelFactor * genreF * promoStreamMul * userLift * sSeason * world.streamsMult * chartBoost * (1 + cEff.streamMult) * edStream * (1 + 0.03 * ownedRadio) * (1 - (1 - condSales) * 0.5) * explicitStreamMult * fatigueMult;
      const tail = refs.streamsRaw * 1e6 * 0.025 * compression * Math.pow(compFameIdx, 0.8) * Math.pow(compFanIdx, 0.65) * qualityIdx * sSeason * world.streamsMult * viralMult * edStream * explicitStreamMult;
      const rawTotal = Math.max(0, (core2 + tail) * viralMult * rng.range(0.94, 1.06));
      const alloc = allocateStreams(year, rawTotal, release.distChannels, mix, streamCtxBase);
      albumStreams = { paid: alloc.paid, ad: alloc.ad, video: alloc.video, programmed: alloc.programmed, total: alloc.total, weighted: weightedStreams({ paid: alloc.paid, ad: alloc.ad, video: alloc.video, programmed: alloc.programmed }, year) };
      streamRevenueFromPlatforms = alloc.revenue * world.streamPayoutMult * chM.streamRevMult;
      platformDiscovery = alloc.discovery;
      platformLines = alloc.lines;
    }
  }
  const metrics = emptyMetrics();
  let salesRevenue = 0, streamRevenue = 0, manufacturingCost = 0, royaltyPaid = 0, pubPool = 0;
  let linkedTrackDigitalSales = 0;
  const linkedStreams = { paid: 0, ad: 0, video: 0, weighted: 0, total: 0 };
  if (!isAlbum) {
    const onSale = !!release.onSale;
    let commercialUnits = singleInputs.units;
    if (!onSale) commercialUnits = 0;
    else if (release.limited) commercialUnits *= 0.25;
    if (release.dropBoostWeeks && release.dropBoostWeeks > 0) commercialUnits *= release.dropBoostMult ?? 1;
    if (release.reissueGlow) commercialUnits *= 1.18;
    commercialUnits *= webEditionMultiplier(artist, release) * (release.webStore ? chM.webStoreMult : 1);
    const fmts = release.formats.filter((f) => formatAvailable(f, year));
    const useFmts = fmts.length ? fmts : onSale ? suggestFormats("single", year) : [];
    let totalW = 0;
    const weights = useFmts.map((f) => {
      const edges = formatDemand(f, year);
      const sug = suggestedUnitPrice(f, year, 1);
      const act = actualPrice(release, f, sug);
      const w = edges * priceElasticityFactor(act, sug);
      totalW += w;
      return w;
    });
    const priceDemandIdx = totalW > 0 ? useFmts.reduce((t, f, i) => {
      const sug = suggestedUnitPrice(f, year, 1);
      const act = actualPrice(release, f, sug);
      return t + weights[i] / totalW * priceElasticityFactor(act, sug);
    }, 0) : 1;
    commercialUnits *= priceDemandIdx;
    let physicalUnits = 0, digitalUnits = 0;
    if (totalW > 0 && commercialUnits > 0) {
      for (let i = 0; i < useFmts.length; i++) {
        const f = useFmts[i];
        const phys = isPhysicalFormat(f);
        const mixCh = phys ? physMix : digMix;
        let u = commercialUnits * (weights[i] / totalW) * Math.max(0.15, mixCh.coverage * mixCh.demandMult);
        u *= phys ? clamp(world.physicalMult, 0.25, 1.6) * chM.physicalDemand : clamp(world.digitalMult, 0.25, 1.6);
        const price = formatUnitPrice(s, release, f, year) * (phys ? physMix.priceMult : digMix.priceMult) * (1 - rd) * (release.signedEdition ? 1.08 : 1) * (release.limitedEdition ? 1.12 : 1) * (release.webStore ? 1.04 : 1);
        let unitCost = unitCostFor(f, year, 1) * (1 - ctx.financeDisc) * world.tariffMult * mfgCostMult;
        unitCost += phys ? (release.signedEdition ? 0.45 * scale : 0) + (release.limitedEdition ? 0.5 * scale : 0) : (release.signedEdition ? 0.12 * scale : 0) + (release.limitedEdition ? 0.15 * scale : 0);
        const rev2 = u * price * (phys ? 1 - chM.distShare : 1);
        const cost = u * unitCost;
        salesRevenue += rev2;
        manufacturingCost += cost;
        metrics.formats.push({ formatId: f, units: u, revenue: rev2, cost });
        if (phys) physicalUnits += u;
        else digitalUnits += u;
      }
    }
    if (release.pressing) {
      const pr = pressingCap(release, metrics.formats, physicalUnits);
      physicalUnits = pr.physicalUnits;
      salesRevenue += pr.salesDelta;
      manufacturingCost += pr.mfgDelta;
    }
    if (physicalUnits > 0 && wk === 0) manufacturingCost += mfgSetupFee(s);
    metrics.physicalUnits = physicalUnits;
    metrics.digitalUnits = digitalUnits;
    const totalCommercial = physicalUnits + digitalUnits;
    metrics.units = totalCommercial;
    if (wk === 0 && !release.pressing && physicalUnits > 0) initFirstPressing(s, release, physicalUnits);
    metrics.clubUnits = 0;
    salesPotential = commercialUnits;
    if (year >= 2003 && year <= 2008) {
      const trk = project?.tracks.find((t) => t.id === release.trackIds[0]);
      const hkV = trk?.hook ?? 65;
      const qV = trk?.quality ?? 65;
      const appealV = clamp((0.55 * hkV + 0.45 * qV) / 72, 0.2, 1.7);
      const rt = calcRingtoneRevenue(artist, release, hkV, appealV, heatIdx, year, rng);
      if (rt.units > 0) {
        metrics.ringtoneUnits = rt.units;
        salesRevenue += rt.revenue;
      }
    }
    if (year >= 2013 && release.streaming) {
      streamRevenue = streamRevenueFromPlatforms;
    }
    metrics.streamsPaid = singleInputs.streamsPaid;
    metrics.streamsAd = singleInputs.streamsAd;
    metrics.streamsProgrammed = singleInputs.streamsProgrammed;
    metrics.streamsVideo = singleInputs.streamsVideo;
    metrics.streamsTotal = singleInputs.streamsTotal;
    metrics.streamsWeighted = singleInputs.streamsWeighted;
    metrics.airplay = singleInputs.airplay;
    metrics.jukebox = year <= 1970 ? clamp((singleInputs.airplay * 0.06 + metrics.units * 6e-4) / 1e6 * 30, 0, 60) : 0;
  } else {
    const fmts = release.formats.filter((f) => formatAvailable(f, year));
    const useFmts = fmts.length ? fmts : suggestFormats("album", year);
    const weights = useFmts.map((f) => {
      const edges = formatDemand(f, year);
      const sug = suggestedUnitPrice(f, year, release.certMult ?? 1);
      const act = actualPrice(release, f, sug);
      return edges * priceElasticityFactor(act, sug);
    });
    const totalW = sum(weights) || 1;
    const priceDemandIdxA = useFmts.reduce((t, f, i) => {
      const sug = suggestedUnitPrice(f, year, release.certMult ?? 1);
      const act = actualPrice(release, f, sug);
      return t + weights[i] / totalW * priceElasticityFactor(act, sug);
    }, 0);
    pureSalesBase *= priceDemandIdxA;
    let physicalUnits = 0, digitalUnits = 0;
    for (let i = 0; i < useFmts.length; i++) {
      const f = useFmts[i];
      const phys = isPhysicalFormat(f);
      const mixCh = phys ? physMix : digMix;
      let u = pureSalesBase * (weights[i] / totalW) * Math.max(0.15, mixCh.coverage * mixCh.demandMult);
      if (f === "cdvd") u *= clamp(0.8 + (statsEff.charm + statsEff.stage) / 400, 0.8, 1.25);
      u *= phys ? clamp(world.physicalMult, 0.25, 1.6) * chM.physicalDemand : clamp(world.digitalMult, 0.25, 1.6);
      const price = formatUnitPrice(s, release, f, year) * (phys ? physMix.priceMult : digMix.priceMult) * (1 - rd) * (release.signedEdition ? 1.08 : 1) * (release.limitedEdition ? 1.12 : 1) * (release.webStore ? 1.04 : 1);
      let unitCost = unitCostFor(f, year, release.certMult ?? 1) * (1 - ctx.financeDisc) * world.tariffMult * mfgCostMult;
      unitCost += phys ? (release.signedEdition ? 0.45 * scale : 0) + (release.limitedEdition ? 0.5 * scale : 0) : (release.signedEdition ? 0.12 * scale : 0) + (release.limitedEdition ? 0.15 * scale : 0);
      const rev2 = u * price * (phys ? 1 - chM.distShare : 1);
      const cost = u * unitCost;
      salesRevenue += rev2;
      manufacturingCost += cost;
      metrics.formats.push({ formatId: f, units: u, revenue: rev2, cost });
      if (phys) physicalUnits += u;
      else digitalUnits += u;
    }
    let clubUnits = 0;
    if (release.clubCampaign && release.clubCampaign.weeksLeft > 0) {
      const elapsed = release.clubCampaign.totalWeeks - release.clubCampaign.weeksLeft;
      clubUnits = Math.round(release.clubCampaign.baseUnits * Math.pow(0.88, elapsed));
      const avgCost = useFmts.length ? useFmts.reduce((t, f) => t + formatCost(f, year), 0) / useFmts.length : 2.5 * scale;
      const clubCost = clubUnits * avgCost * 1.05 * (1 - ctx.financeDisc) * world.tariffMult;
      const clubRev = clubUnits * avgCost * 1.22;
      salesRevenue += clubRev;
      manufacturingCost += clubCost;
      metrics.clubUnits = clubUnits;
    }
    if (release.pressing) {
      const prA = pressingCap(release, metrics.formats, physicalUnits);
      physicalUnits = prA.physicalUnits;
      salesRevenue += prA.salesDelta;
      manufacturingCost += prA.mfgDelta;
    }
    if (physicalUnits > 0 && wk === 0) manufacturingCost += mfgSetupFee(s);
    metrics.physicalUnits = physicalUnits;
    metrics.digitalUnits = digitalUnits;
    const pureUnits = physicalUnits + digitalUnits + clubUnits;
    metrics.units = pureUnits;
    if (wk === 0 && !release.pressing && physicalUnits > 0) initFirstPressing(s, release, physicalUnits);
    if (release.crossPromo && physicalUnits > 0) manufacturingCost += physicalUnits * 380 * scale * (1 - ctx.financeDisc);
    let linkedDigital = 0;
    const ls = { paid: 0, ad: 0, video: 0, weighted: 0, total: 0 };
    for (const r of s.releases) {
      if (r.kind !== "single" || !r.launched || r.projectId !== release.projectId || !r.lastMetricsAbsWeek || r.lastMetricsAbsWeek !== absWeek) continue;
      if (release.editionType && r.releaseAbsWeek > release.releaseAbsWeek) continue;
      linkedDigital += r.metrics.digitalUnits;
      ls.paid += r.metrics.streamsPaid;
      ls.ad += r.metrics.streamsAd;
      ls.video += r.metrics.streamsVideo;
      ls.weighted += r.metrics.streamsWeighted;
      ls.total += r.metrics.streamsTotal;
    }
    linkedTrackDigitalSales = linkedDigital;
    linkedStreams.paid = ls.paid;
    linkedStreams.ad = ls.ad;
    linkedStreams.video = ls.video;
    linkedStreams.weighted = ls.weighted;
    linkedStreams.total = ls.total;
    if (year >= 2013 && release.streaming) {
      streamRevenue = streamRevenueFromPlatforms;
    }
    metrics.streamsPaid = albumStreams.paid;
    metrics.streamsAd = albumStreams.ad;
    metrics.streamsProgrammed = albumStreams.programmed;
    metrics.streamsVideo = albumStreams.video;
    metrics.streamsTotal = albumStreams.total;
    metrics.streamsWeighted = albumStreams.weighted;
    const radioFitF = genreFitLabel(release.genre, year);
    metrics.airplay = refs.airplay * 0.2 * Math.pow(fameIdx, 1) * release.radioMomentum * genreF * radioFitF * (banned ? 0.08 : 1) * world.airplayMult * explicitRadioMult * headBonus.revenueMult * fatigueMult * rng.range(0.95, 1.05) * ownedRadioPref.airplayMult * (teenIdol ? 0.72 : 1) * (countryFamily ? 1.14 : 1);
    metrics.jukebox = 0;
  }
  if (!isAlbum && release.singleRole === "pre" && project) {
    const posPrev = release.lastSinglePos;
    const posBoost = posPrev ? Math.max(0, (101 - posPrev) / 100) : 0;
    const perf = clamp(metrics.units / 45e3 + release.heat / 100 * 0.55 + posBoost * 0.9 + clamp((metrics.airplay ?? 0) / 50, 0, 1) * 0.35, 0, 1.8);
    const gain = clamp(0.034 * perf, 0, 0.07);
    project.funnel = clamp(project.funnel + gain, 0, 1);
  }
  const physRevSum = metrics.formats.reduce((t, f) => t + (isPhysicalFormat(f.formatId) ? f.revenue : 0), 0);
  const totRevSum = metrics.formats.reduce((t, f) => t + f.revenue, 0);
  const physicalRevShare = totRevSum > 0 ? clamp(physRevSum / totRevSum, 0, 1) : 1;
  const overseas = computeOverseas(s, artist, release, year, { usUnits: metrics.units, usSalesRevenue: salesRevenue, usStreamRevenue: streamRevenue, rng, isAlbum, physicalRevShare });
  metrics.overseasUnits = overseas.units;
  metrics.overseasRevenue = overseas.revenue;
  metrics.regions = overseas.regions.map((r) => ({ id: r.id, name: r.name, flag: r.flag, units: r.units, revenue: r.revenue, taste: r.taste }));
  salesRevenue += overseas.unitRevenue;
  streamRevenue += overseas.streamRevenue;
  growRegionPopFromSales(artist, overseas.regions, release.regionMarketing, s);
  release.regionWeekly = { absWeek, units: Object.fromEntries(overseas.regions.map((r) => [r.id, r.units])) };
  release.regionCumUnits ??= {};
  release.regionCumRevenue ??= {};
  for (const r of overseas.regions) {
    release.regionCumUnits[r.id] = (release.regionCumUnits[r.id] ?? 0) + r.units;
    release.regionCumRevenue[r.id] = (release.regionCumRevenue[r.id] ?? 0) + r.revenue;
  }
  const grossRecordRevenue = salesRevenue + streamRevenue;
  const royaltyRate = artist.contract.type === "management" ? 0 : artist.contract.royalty;
  let royaltyOwed = grossRecordRevenue * royaltyRate;
  const recoupable = artist.contract.type === "full360" || artist.contract.type === "recording";
  if (recoupable && royaltyOwed > 0) {
    const room = Math.max(0, artist.contract.advance - artist.contract.recouped);
    const applied = Math.min(room, royaltyOwed);
    artist.contract.recouped += applied;
    royaltyOwed -= applied;
  }
  pubPool = grossRecordRevenue * PUB_RATE;
  const companyPubShare = pubPool * (artist.contract.publishingShare ?? 0);
  let creditCost = 0;
  const credit = project?.credit ?? (project ? ensureProjectCredit(s, project) : void 0);
  if (credit && release.category !== "dvd") {
    if (credit.producerPoints > 0) creditCost += grossRecordRevenue * (credit.producerPoints / 100);
    if (credit.writerSource === "pool_share") creditCost += pubPool * clamp(credit.writerShare ?? 1, 0, 1);
  }
  const royaltyCost = royaltyOwed + (pubPool - companyPubShare) + creditCost;
  royaltyPaid = royaltyOwed;
  artist.contract.totalPaid = (artist.contract.totalPaid ?? 0) + royaltyOwed;
  const promoCost = cEff.cost;
  metrics.revenue = salesRevenue + streamRevenue;
  metrics.manufacturingCost = manufacturingCost;
  metrics.promoCost = promoCost;
  metrics.royaltyCost = royaltyCost;
  metrics.profit = metrics.revenue - manufacturingCost - promoCost - royaltyCost;
  metrics.streamsTotal = metrics.streamsTotal || 0;
  if (!isAlbum) {
    const { points, breakdown } = buildPointsBreakdown(metrics, year);
    const eligible = singleChartEligible(release, year);
    metrics.points = eligible ? points : 0;
    metrics.breakdown = breakdown;
    metrics.equivalentUnits = points;
    release.chartEligible = eligible;
    const certUnits = metrics.units + (year >= 2013 ? metrics.streamsTotal / 150 : 0);
    metrics.certifiedUnits = certUnits;
  } else {
    const clubExcluded = metrics.clubUnits ?? 0;
    const chartPureUnits = Math.max(0, metrics.units - clubExcluded);
    const { chartUnits, tea, sea } = computeAlbumChart(year, chartPureUnits, linkedTrackDigitalSales, linkedStreams, albumStreams, release.certMult ?? 1);
    metrics.chartUnits = chartUnits;
    metrics.tea = tea;
    metrics.sea = sea;
    metrics.points = chartUnits;
    metrics.equivalentUnits = chartUnits;
    metrics.breakdown = buildAlbumBreakdown(year, metrics, release.certMult ?? 1);
    release.chartEligible = true;
    const mult = release.certMult ?? 1;
    const certUnits = (metrics.units + linkedTrackDigitalSales / 10 + (linkedStreams.total + albumStreams.total) / 1500 * 0) * mult + linkedTrackDigitalSales / 10 * 0 + (albumStreams.total + linkedStreams.total) / 1500;
    metrics.certifiedUnits = certUnits;
  }
  if (platformLines.length) metrics.platforms = platformLines.map((l) => ({ id: l.id, name: l.name, streams: l.streams, revenue: l.revenue }));
  release.metrics = metrics;
  release.lastMetricsAbsWeek = absWeek;
  release.totalRevenue += metrics.revenue;
  release.totalCost += metrics.manufacturingCost + metrics.promoCost;
  release.totalRoyalties += royaltyCost;
  release.totalUnits += metrics.units;
  release.totalStreams += metrics.streamsTotal;
  release.totalVideoStreams = (release.totalVideoStreams ?? 0) + metrics.streamsVideo;
  release.totalAirplay = (release.totalAirplay ?? 0) + metrics.airplay;
  if (cEff.mvOn) release.mvWeeks = (release.mvWeeks ?? 0) + 1;
  if (release.clubCampaign) {
    release.totalClubUnits = (release.totalClubUnits ?? 0) + (metrics.clubUnits ?? 0);
  }
  release.totalCertUnits = (release.totalCertUnits ?? 0) + (metrics.certifiedUnits ?? 0);
  const lv = certLevelFromUnits(release.totalCertUnits);
  if (lv > (release.lastCertLevel ?? 0)) {
    release.lastCertLevel = lv;
    const label = certLabelFromLevel(lv);
    const extra = (release.certMult ?? 1) > 1 ? `\uFF08\u53CC\u789F\u8BA4\u8BC1 \xD7${release.certMult}\uFF09` : "";
    news(s, `\u{1F3C6} \u300A${release.title}\u300B\u83B7\u5F97\u300C${label}\u300D\u8BA4\u8BC1${extra}\uFF01`, "good", `${artist.name} \u7684\u300A${release.title}\u300B\u7D2F\u8BA1\u8BA4\u8BC1\u9500\u91CF\u8FBE\u5230 ${fmtNum(release.totalCertUnits)} \u5355\u4F4D\uFF0C\u83B7\u5F97\u300C${label}\u300D\u5531\u7247\u8BA4\u8BC1\u3002`, "player", "\u{1F4BF}");
    artist.fame = clamp(artist.fame + 0.6, 0, 100);
    artist.happiness = clamp(artist.happiness + 3, 0, 100);
  }
  const fanMult = clamp(cmod.fanGrowth * (inCycle ? 1.03 : 1) * (1 + Math.min(0.08, cEff.fansPct)), 0.7, 1.2);
  const fanHeatMult = 1 + clamp(release.heat - 40, -20, 60) * 11e-4 * (isHoliday ? 0.25 : 1);
  addFans(artist, clamp(fanMult * fanHeatMult, 0.7, 1.35), inCycle ? 4e-3 : 0, 6e-4 + (inCycle ? 5e-4 : 0) + (touringNow ? 15e-4 : 0));
  artist.fame = clamp(artist.fame + cEff.fameGain * 0.55, 0, 100);
  artist.stress = clamp(artist.stress + cEff.stress, 0, 100);
  artist.energy = clamp(artist.energy - cEff.energy, 0, 100);
  if (isAlbum && release.crossPromo && metrics.physicalUnits > 0) {
    const perf = metrics.physicalUnits;
    if (release.crossPromo.targetKind === "project") {
      const tp = findProjectById(s, release.crossPromo.targetId);
      if (tp && tp.status !== "released" && tp.status !== "abandoned" && tp.id !== release.projectId) {
        tp.preHype = clamp(tp.preHype + Math.min(1.4, perf / 14e3), 0, 32);
      }
    } else {
      const tr = findReleaseById(s, release.crossPromo.targetId);
      if (tr && tr.id !== release.id && tr.launched) {
        tr.heat = clamp(tr.heat + Math.min(2.6, perf / 11e3), 0, 100);
      }
    }
  }
  if (isAlbum) project && (project.preHype = clamp(project.preHype, 0, 32));
  if (!isHoliday || season > 0.01) {
    const chartGain = lastPos == null ? 0 : lastPos === 1 ? 12 : lastPos <= 5 ? 8 : lastPos <= 10 ? 6 : lastPos <= 20 ? 3 : lastPos <= 40 ? 1.2 : 0.2;
    const radioGain = clamp(release.radioMomentum, 0, 1.2) * (year < 2013 ? 2.1 : 0.95);
    const retention = clamp((hasTrait(artist, "hype") ? 0.86 : 0.82) + (inCycle ? 0.02 : 0) + (hasTrait(artist, "slowburn") ? 0.01 : 0) + (countryFamily ? 0.03 : 0), 0.7, 0.94);
    let newHeat = release.heat * retention + cEff.heatGain + chartGain + radioGain + (release.viralBoost?.heatBoost ?? 0) + (inCycle ? 1.6 : 0) + platformDiscovery * 10 + ((artist.buzz ?? 20) - 20) * 0.012 - (fatigueVal > 65 ? 0.6 : 0);
    if (wk === 0 && rev && rev.mediaScore >= 78) newHeat += 3;
    if (release.reissueGlow) newHeat += 5;
    release.heat = clamp(newHeat, 0, 100);
  }
  const rec = {
    absWeek,
    year,
    week,
    units: metrics.units,
    clubUnits: metrics.clubUnits ?? 0,
    streamsTotal: metrics.streamsTotal,
    airplay: metrics.airplay,
    revenue: metrics.revenue,
    profit: metrics.profit,
    heat: Math.round(release.heat)
  };
  release.history.push(rec);
  if (release.history.length > 520) release.history.shift();
  if (release.history.length === 1 && wk === 13500) release.history.length = 0;
  if (!release.soldCatalog) {
    report.revenueTotal += metrics.revenue;
    report.salesRevenue += salesRevenue;
    report.streamingRevenue += streamRevenue;
    report.costTotal += metrics.manufacturingCost + metrics.promoCost + royaltyCost;
    report.manufacturing += metrics.manufacturingCost;
    report.promotion += metrics.promoCost;
    report.royalties += royaltyCost;
    report.byRelease.push({
      releaseId: release.id,
      title: release.title,
      kind: release.kind,
      revenue: metrics.revenue,
      manufacturing: metrics.manufacturingCost,
      royalties: royaltyCost,
      promo: metrics.promoCost,
      profit: metrics.profit,
      units: metrics.units
    });
    report.divisions.label.revenue += metrics.revenue;
    report.divisions.label.costs += metrics.manufacturingCost + metrics.promoCost + royaltyCost;
    artist.history.totalRevenue += metrics.revenue;
    artist.contract.totalEarned = (artist.contract.totalEarned ?? 0) + metrics.revenue;
  } else {
    metrics.revenue = 0;
    metrics.manufacturingCost = 0;
    metrics.promoCost = 0;
    metrics.royaltyCost = 0;
    metrics.profit = 0;
  }
  artist.history.totalUnits += metrics.units;
  if (release.dropBoostWeeks && release.dropBoostWeeks > 0) release.dropBoostWeeks -= 1;
  if (release.djSupportWeeks && release.djSupportWeeks > 0) release.djSupportWeeks -= 1;
  if (release.viralBoost) {
    release.viralBoost.weeksLeft -= 1;
    if (release.viralBoost.weeksLeft <= 0) delete release.viralBoost;
  }
  if (release.salesBoost) {
    release.salesBoost.weeksLeft -= 1;
    if (release.salesBoost.weeksLeft <= 0) delete release.salesBoost;
  }
  if (release.reissueGlow) release.reissueGlow = false;
  if (release.clubCampaign) {
    release.clubCampaign.weeksLeft -= 1;
    if (release.clubCampaign.weeksLeft <= 0) delete release.clubCampaign;
  }
  if (release.regionMarketing) {
    for (const rid of Object.keys(release.regionMarketing)) {
      const mk2 = release.regionMarketing[rid];
      mk2.weeksLeft -= 1;
      if (mk2.weeksLeft <= 0) delete release.regionMarketing[rid];
    }
  }
}
function computeAlbumChart(year, pureUnits, digitalSingleSales, linked, albumOwn, certMult) {
  const mode = albumModeFor(year);
  if (mode === "pure") return { chartUnits: pureUnits, tea: 0, sea: 0 };
  const tea = digitalSingleSales / 10;
  const paid = linked.paid + albumOwn.paid;
  const ad = linked.ad + albumOwn.ad;
  const video = linked.video + albumOwn.video;
  let sea = 0;
  if (year <= 2017) {
    sea = (paid + ad) / 1500;
  } else if (year <= 2023) {
    sea = paid / 1250 + ad / 3750;
  } else if (year <= 2025) {
    sea = paid / 1250 + (ad + video) / 3750;
  } else {
    sea = paid / 1e3 + (ad + video) / 2500;
  }
  return { chartUnits: pureUnits + tea + sea, tea, sea };
}
function buildAlbumBreakdown(year, metrics, certMult) {
  const mode = albumModeFor(year);
  const parts = [];
  const club = metrics.clubUnits ?? 0;
  const pure = Math.max(0, metrics.units - club);
  const tea = metrics.tea ?? 0;
  const sea = metrics.sea ?? 0;
  const total = metrics.chartUnits ?? pure + tea + sea;
  parts.push({ key: "pure", label: mode === "pure" ? "\u7EAF\u4E13\u8F91\u9500\u91CF\uFF08Billboard \u53E3\u5F84\uFF0C\u4E0D\u542B\u4FF1\u4E50\u90E8\uFF09" : "\u7EAF\u4E13\u8F91\u9500\u91CF\uFF08\u4E0D\u542B\u4FF1\u4E50\u90E8\uFF09", metric: pure, metricLabel: `\u5F20${certMult > 1 ? ` \xB7 \u591A\u789F \xD7${certMult}` : ""}`, coefficient: 1, points: pure, share: total > 0 ? pure / total : 0 });
  if (mode !== "pure") {
    parts.push({ key: "tea", label: "TEA \u66F2\u76EE\u6298\u7B97", metric: tea, metricLabel: "\u5F20", coefficient: 1, points: tea, share: total > 0 ? tea / total : 0 });
    parts.push({ key: "sea", label: "SEA \u6D41\u5A92\u4F53\u6298\u7B97", metric: sea, metricLabel: "\u5F20", coefficient: 1, points: sea, share: total > 0 ? sea / total : 0 });
  }
  if (club > 0) {
    parts.push({ key: "club", label: "\u5531\u7247\u4FF1\u4E50\u90E8\u8D70\u91CF\uFF08\u4E0D\u8BA1 Billboard 200\uFF0C\u4EC5\u8BA4\u8BC1/\u7D2F\u8BA1\u9500\u91CF\uFF09", metric: club, metricLabel: "\u5F20", coefficient: 0, points: 0, share: 0 });
  }
  return parts;
}
function launchRelease(s, release, ctx) {
  if (release.launched) return;
  release.launched = true;
  release.releaseAbsWeek = ctx.absWeek;
  release.releaseYear = ctx.year;
  release.weeksSinceRelease = 0;
  const artist = findArtistById(s, release.artistId);
  if (!artist) return;
  const project = findProjectById(s, release.projectId);
  const comp = release.compilation;
  const isAlbum = release.kind === "album";
  const isHoliday = !!release.isHoliday;
  const cEff = campaignEffects(s, release, artist, isAlbum, ctx.world);
  if (release.kind === "single") {
    const track = project?.tracks.find((t) => t.id === release.trackIds[0]);
    if (track && project) {
      release.review = generateSingleReview(ctx.rng, artist, track, project, release.genre, ctx.year);
    }
  } else {
    if (comp) {
      const pseudo = {
        id: "comp",
        artistId: artist.id,
        title: release.title,
        type: "album",
        genre: release.genre,
        theme: comp.kind === "label" ? "\u65F6\u4EE3\u547C\u58F0" : "\u6000\u65E7",
        cover: release.cover,
        status: "finished",
        createdAbsWeek: ctx.absWeek,
        createdYear: ctx.year,
        weeksTotal: 1,
        weeksLeft: 0,
        progress: 100,
        producerId: "",
        studioTier: 1,
        ghostWriter: false,
        approach: comp.kind === "label" ? "standard" : "polish",
        cohesion: comp.kind === "label" ? 72 : 78,
        funnel: 0,
        weeklyCost: 0,
        totalCost: 0,
        energyDrain: 0,
        notes: [],
        trackCount: comp.trackTitles.length,
        tracks: comp.trackTitles.map((t, i) => ({ id: `c${i}`, title: t, trackNo: i + 1, quality: comp.avgQuality, hook: comp.avgHook, durationSec: 220, note: "" })),
        mastered: true,
        preHype: 0,
        autoRelease: false,
        preSinglesReleased: 0,
        tempoLabel: "",
        moodLabel: ""
      };
      const rv = generateAlbumReview(ctx.rng, artist, pseudo, release.genre, ctx.year);
      if (comp.kind === "greatest") {
        rv.mediaScore = clamp(rv.mediaScore - 6, 15, 99);
        rv.userScore = clamp(round(rv.userScore + 0.7, 1), 1, 9.9);
        rv.mediaLabel = rv.mediaScore >= 85 ? "\u53E3\u7891\u7206\u68DA" : rv.mediaScore >= 74 ? "\u666E\u904D\u597D\u8BC4" : rv.mediaScore >= 60 ? "\u8BC4\u4EF7\u5C1A\u53EF" : rv.mediaScore >= 45 ? "\u8912\u8D2C\u4E0D\u4E00" : "\u6076\u8BC4\u5982\u6F6E";
        rv.userLabel = rv.userScore >= 8.6 ? "\u7231\u4E0D\u91CA\u624B" : rv.userScore >= 7.3 ? "\u975E\u5E38\u597D\u542C" : rv.userScore >= 5.9 ? "\u8FD8\u7B97\u987A\u8033" : rv.userScore >= 4.3 ? "\u8912\u8D2C\u4E0D\u4E00" : "\u5DEE\u8BC4\u4E00\u7247";
      }
      release.review = rv;
    } else if (project) {
      release.review = generateAlbumReview(ctx.rng, artist, project, release.genre, ctx.year);
      if (release.editionType === "live") {
        release.review.mediaScore = clamp(release.review.mediaScore - 4, 15, 99);
        release.review.userScore = clamp(round(release.review.userScore + 0.5, 1), 1, 9.9);
        release.review.mediaLabel = release.review.mediaScore >= 85 ? "\u53E3\u7891\u7206\u68DA" : release.review.mediaScore >= 74 ? "\u666E\u904D\u597D\u8BC4" : release.review.mediaScore >= 60 ? "\u8BC4\u4EF7\u5C1A\u53EF" : release.review.mediaScore >= 45 ? "\u8912\u8D2C\u4E0D\u4E00" : "\u6076\u8BC4\u5982\u6F6E";
        release.review.userLabel = release.review.userScore >= 8.6 ? "\u7231\u4E0D\u91CA\u624B" : release.review.userScore >= 7.3 ? "\u975E\u5E38\u597D\u542C" : release.review.userScore >= 5.9 ? "\u8FD8\u7B97\u987A\u8033" : release.review.userScore >= 4.3 ? "\u8912\u8D2C\u4E0D\u4E00" : "\u5DEE\u8BC4\u4E00\u7247";
      }
    }
  }
  if (release.review) {
    const exLvL = release.explicitLevel ?? project?.explicitPlan ?? "clean";
    const hardG = ["hiphop", "punk", "metal", "rock", "rnb", "grunge"].includes(release.genre);
    if (exLvL === "explicit" && hardG) release.review.userScore = clamp(Math.round((release.review.userScore + 0.2) * 10) / 10, 1, 9.9);
    if (exLvL === "clean" && hardG) release.review.userScore = clamp(Math.round((release.review.userScore - 0.15) * 10) / 10, 1, 9.9);
    if (exLvL === "both") release.review.userScore = clamp(Math.round((release.review.userScore + 0.08) * 10) / 10, 1, 9.9);
    if ((artist.mediaPenaltyWeeks ?? 0) > 0) release.review.mediaScore = clamp(release.review.mediaScore - 6, 15, 99);
    release.review.mediaLabel = mediaLabel(release.review.mediaScore);
    release.review.userLabel = userLabel(release.review.userScore);
    artist.publicRep = clamp((artist.publicRep ?? 55) + (release.review.mediaScore - 65) / 100 * 0.25, 0, 100);
    artist.fandomRep = clamp((artist.fandomRep ?? 55) + (release.review.userScore - 6.8) * 0.2, 0, 100);
  }
  if (release.review) {
    s.reviews.unshift({
      id: `rv${s.seq++}`,
      releaseId: release.id,
      kind: release.kind,
      title: release.title,
      artist: artist.name,
      artistId: artist.id,
      cover: release.cover,
      absWeek: ctx.absWeek,
      year: ctx.year,
      week: ctx.week,
      ...release.review
    });
    if (s.reviews.length > 120) s.reviews.length = 120;
    if (!release.localReviews) release.localReviews = genLocalReviews(s, release, ctx.rng);
  }
  let heat0 = 22 + artist.fame * 1.1 + cEff.heatGain * 3.6 + (isAlbum ? 6 : 8) + (artist.buzz ?? 15) * 0.08 + ((artist.publicRep ?? 55) - 50) * 0.06 - (artist.fatigue ?? 10) * 0.11 + (isTouringNow(s, artist) ? 4 : 0);
  if (release.heat > 0) heat0 = Math.max(heat0, release.heat);
  if (artist.traits.includes("hype") || artist.traits.includes("drama")) heat0 += 5;
  if (release.review) {
    if (release.review.userScore >= 8.2) heat0 += 3;
    if (release.review.mediaScore >= 80) heat0 += 2;
  }
  if (release.singleRole === "pre") heat0 += 2;
  if (release.kind === "single" && release.salesPlan === "radio_first") heat0 -= 3;
  if (isHoliday) heat0 = Math.min(heat0, 30);
  release.heat = clamp(heat0, 12, 100);
  const radioStart = 0.05 + cEff.radioPromo * 0.2 + ctx.world.ownedRadioGroups * 0.02 + (statusFactorInline(artist) - 1) * 0.1 + ((artist.publicRep ?? 55) - 50) * 18e-4 + (artist.buzz ?? 15) * 6e-4;
  release.radioMomentum = clamp(radioStart, 0.02, 0.6);
  if (comp?.kind === "greatest" && !release.editionType) {
    const b0 = japanBaiqiOf(artist);
    const drop = clamp(7 + b0 * 0.24, 7, 30);
    artist.japanBaiqi = clamp(b0 - drop, 3, 100);
    if (s.date.year >= 1968 || true) {
      news(s, `\u{1F1EF}\u{1F1F5} \u65E5\u672C\u5E02\u573A\uFF1A${artist.name}\u63A8\u51FA\u7CBE\u9009\u96C6\uFF0C\u5356\u6C14\u4E0B\u6ED1`, "info", `\u7CBE\u9009\u96C6\u5728\u65E5\u672C\u5386\u6765\u6700\u597D\u5356\uFF0C\u4F46\u8001\u6B4C\u6253\u5305\u53D1\u884C\u900F\u652F\u4E86\u6B4C\u8FF7\u7684\u8D2D\u4E70\u6B32\u2014\u2014${artist.name}\u7684\u65E5\u672C\u300C\u5356\u6C14\u300D\u4ECE ${Math.round(b0)} \u964D\u81F3 ${Math.round(artist.japanBaiqi)}\uFF08\u5356\u6C14\u51B3\u5B9A\u4E4B\u540E\u65B0\u4F5C\u5728\u65E5\u672C\u7684\u9996\u5468\u7206\u53D1\u529B\uFF09\u3002`, "player", "\u{1F4BF}");
    }
  } else if (artist.japanBaiqi == null) {
    artist.japanBaiqi = 20;
  }
  if (project && release.kind === "single" && !release.editionType) {
    if (release.singleRole === "pre") {
      project.preHype = clamp(project.preHype + 6, 0, 32);
      project.funnel = clamp(project.funnel + 0.06, 0, 1);
    } else if (release.singleRole === "promo" && project.releaseId) {
      const albumRel = findReleaseById(s, project.releaseId);
      if (albumRel) {
        albumRel.heat = clamp(albumRel.heat + 6, 0, 100);
        albumRel.salesBoost = { weeksLeft: 3, mult: 1.12, label: "\u65B0\u5355\u66F2\u5E26\u52A8" };
      }
    }
  }
  if (release.category !== "dvd") startOrUpdateCycle(s, release, artist, ctx);
  if (release.kind === "single") artist.history.singlesReleased += 1;
  else if (!release.editionType && release.category !== "dvd") artist.history.albumsReleased += 1;
  if (release.signedEdition || release.limitedEdition || release.webStore) {
    artist.fandomRep = clamp((artist.fandomRep ?? 55) + (release.signedEdition ? 0.8 : 0) + (release.limitedEdition ? 1 : 0) + (release.webStore ? 0.4 : 0), 0, 100);
    artist.buzz = clamp((artist.buzz ?? 20) + 2, 0, 100);
  }
  if (isAlbum && !release.editionType) {
    for (const r of s.releases) {
      if (r.id === release.id || r.kind !== "single" || r.projectId !== release.projectId || !r.launched) continue;
      applyStreamBoost(r, { weeks: 2, mult: 1.12, label: "\u4E13\u8F91\u53D1\u884C\u5E26\u52A8" });
      r.heat = clamp(r.heat + 6, 0, 100);
    }
  }
  if (release.editionType && release.originalReleaseId) {
    const orig = findReleaseById(s, release.originalReleaseId);
    if (orig) {
      orig.heat = clamp(orig.heat + 8, 0, 100);
      applyStreamBoost(orig, { weeks: 3, mult: 1.15, label: `${EDITION_LABEL[release.editionType]}\u5E26\u52A8` });
    }
  }
  if (comp?.kind === "label") {
    for (const id of comp.artistIds) {
      const a = findArtistById(s, id);
      if (a) {
        a.fans = Math.round(a.fans * 1.03);
        a.fame = clamp(a.fame + 0.8, 0, 100);
      }
    }
    s.label.fame = clamp(s.label.fame + 1.5, 0, 100);
  }
  if (release.review) {
    news(
      s,
      `\u300A${release.title}\u300B${release.editionType ? `\uFF08${release.editionLabel}\uFF09` : ""}\u6B63\u5F0F\u53D1\u884C \xB7 \u5A92\u4F53 ${release.review.mediaScore} \u5206 / \u7528\u6237 ${release.review.userScore.toFixed(1)} \u5206`,
      "info",
      `${artist.name} \u7684${isAlbum ? "\u4E13\u8F91" : "\u5355\u66F2"}\u300A${release.title}\u300B\u6B63\u5F0F\u53D1\u884C\u3002${release.review.outlet}\u8BC4\u4EF7\uFF1A\u201C${release.review.quote}\u201D`,
      "player",
      isAlbum ? "\u{1F4BF}" : "\u{1F3B5}"
    );
  } else {
    news(s, `\u300A${release.title}\u300B\u6B63\u5F0F\u53D1\u884C`, "info", `${artist.name} \u63A8\u51FA\u65B0\u4F5C\u300A${release.title}\u300B\u3002`, "player", "\u{1F3B5}");
  }
}
function startOrUpdateCycle(s, release, artist, ctx) {
  const project = findProjectById(s, release.projectId);
  const comp = release.compilation;
  if (release.kind === "album") {
    artist.promoCycle = {
      projectId: release.compilation ? `comp:${release.id}` : release.projectId,
      anchorReleaseId: release.id,
      title: release.title,
      kind: "album",
      startedAbsWeek: ctx.absWeek,
      weeksIn: 0,
      freshness: clamp(84 + (project?.preHype ?? 0) * 0.25 + (release.editionType === "deluxe" ? 4 : 0), 84, 98),
      singlesReleased: 0,
      preSingles: project?.preSinglesReleased ?? 0
    };
    return;
  }
  const cyc = artist.promoCycle;
  const sameProject = cyc && cyc.kind === "album" && (!comp && cyc.projectId === release.projectId || comp?.kind === "greatest" && cyc.projectId === `comp:${cyc.anchorReleaseId}`);
  if (release.singleRole === "promo" && sameProject && cyc) {
    cyc.singlesReleased += 1;
    cyc.freshness = Math.min(100, cyc.freshness + 12);
    return;
  }
  artist.promoCycle = {
    projectId: release.projectId || `comp:${release.id}`,
    anchorReleaseId: release.id,
    title: release.title,
    kind: "single",
    startedAbsWeek: ctx.absWeek,
    weeksIn: 0,
    freshness: 88,
    singlesReleased: 0,
    preSingles: 0
  };
}
function updateCycles(s) {
  const year = s.date.year;
  for (const artist of s.artists) {
    const cyc = artist.promoCycle;
    if (!cyc) continue;
    cyc.weeksIn += 1;
    let decay = 0;
    let boosts = 0;
    const linked = s.releases.filter((r) => r.launched && r.projectId === cyc.projectId && (r.compilation?.kind === "greatest" ? `comp:${cyc.anchorReleaseId}` === cyc.projectId : true));
    if (cyc.kind === "album") {
      decay = 1.45 + (year >= 2013 ? 0.35 : 0);
      const anchor = s.releases.find((r) => r.id === cyc.anchorReleaseId);
      if (anchor) {
        const p = anchor.lastAlbumPos;
        if (p === 1) boosts += 1.4;
        else if (p != null && p <= 10) boosts += 0.5;
        else if (p != null && p <= 40) boosts += 0.15;
        if ((anchor.campaign.levels.radio ?? 0) >= 2) boosts += 0.7;
      }
      for (const r of s.releases) {
        if (r.kind !== "single" || !r.launched || r.projectId !== cyc.projectId) continue;
        if (cyc.projectId.startsWith("comp:")) continue;
        if (r.releaseAbsWeek < cyc.startedAbsWeek - 300) continue;
        const p = r.lastSinglePos;
        if (p === 1) boosts += 2.2;
        else if (p != null && p <= 10) boosts += 1;
        else if (p != null && p <= 40) boosts += 0.3;
        if ((r.campaign.levels.radio ?? 0) >= 2) boosts += 0.5;
      }
    } else {
      decay = 3 + (year >= 2013 ? 0.5 : 0);
      const anchor = s.releases.find((r) => r.id === cyc.anchorReleaseId);
      if (anchor) {
        const p = anchor.lastSinglePos;
        if (p === 1) boosts += 1.3;
        else if (p != null && p <= 10) boosts += 0.6;
        else if (p != null && p <= 40) boosts += 0.2;
        if ((anchor.campaign.levels.radio ?? 0) >= 2) boosts += 0.5;
      }
    }
    cyc.freshness = clamp(cyc.freshness - decay + boosts, 0, 100);
    if (cyc.freshness <= 8) {
      if (cyc.kind === "album") {
        news(s, `\u300A${cyc.title}\u300B\u7684\u4E13\u8F91\u6253\u5355\u671F\u544A\u4E00\u6BB5\u843D`, "info", `\u7ECF\u8FC7 ${cyc.weeksIn} \u5468\u7684\u6253\u5355\u7ECF\u8425\uFF08\u671F\u95F4\u6253\u4E86 ${cyc.singlesReleased} \u9996\u540E\u7EED\u5355\u66F2\uFF09\uFF0C\u300A${cyc.title}\u300B\u7684\u4E13\u8F91\u5468\u671F\u544A\u4E00\u6BB5\u843D\u3002${artist.name} \u53EF\u4EE5\u968F\u65F6\u5F00\u542F\u65B0\u7BC7\u7AE0\u3002`, "player", "\u{1F4C5}");
      }
      artist.promoCycle = null;
    }
  }
}
var PUB_RATE, CHANNEL_MOD_KEYS, RINGTONE_FIT_LOCAL;
var init_releases = __esm({
  "src/game/releases.ts"() {
    "use strict";
    init_rng();
    init_eras();
    init_genres();
    init_content();
    init_conditions();
    init_artists();
    init_radioformats();
    init_projects();
    init_credits();
    init_revieweco();
    init_channeldeals();
    init_pressing();
    init_companyplus();
    init_channels();
    init_staff();
    init_global();
    init_trackmeta();
    init_regioncharts();
    init_reviews();
    init_season();
    init_names();
    init_avatar();
    PUB_RATE = 0.1;
    CHANNEL_MOD_KEYS = {
      tv: "tvMult",
      radio: "radioMult",
      mv: "mvMult",
      tour: "tourMult",
      social: "socialMult",
      creator: "creatorMult",
      playlist: "playlistMult",
      tiktok: "tiktokMult"
    };
    RINGTONE_FIT_LOCAL = {
      hiphop: 1.32,
      rnb: 1.28,
      pop: 1.2,
      edm: 1.12,
      latin: 1.1,
      country: 0.98,
      rock: 0.9,
      soul: 1,
      funk: 1,
      synthpop: 1.02,
      disco: 0.86,
      punk: 0.82,
      reggae: 0.9,
      folk: 0.62,
      jazz: 0.55,
      metal: 0.68,
      grunge: 0.7,
      blues: 0.7,
      gospel: 0.95,
      classical: 0.35,
      swing: 0.5,
      rockabilly: 0.8,
      altrock: 0.88,
      indie: 0.9,
      emo: 1.05,
      bluegrass: 0.5,
      americana: 0.85,
      smoothjazz: 0.7,
      house: 1.05,
      kpop: 1.3,
      jpop: 1.18,
      reggaeton: 1.22,
      citypop: 0.95,
      trap: 1.28
    };
  }
});

// src/game/events.ts
function applyEffects(s, effects, sourceLabel) {
  const year = s.date.year;
  for (const eff of effects) {
    switch (eff.kind) {
      case "cash":
        s.label.cash += eff.amount;
        if (eff.amount > 0) s.label.totalRevenue += eff.amount;
        else s.label.totalCosts += -eff.amount;
        break;
      case "artistStat": {
        const a = findArtistById(s, eff.artistId);
        if (!a) break;
        if (eff.stat === "fans") {
          a.fans = Math.max(100, Math.round(eff.pct ? a.fans * (1 + eff.delta / 100) : a.fans + eff.delta));
          a.diehardFans = Math.min(a.fans, Math.round(a.diehardFans ?? a.fans * 0.2));
        } else if (eff.stat === "fame") a.fame = clamp(a.fame + eff.delta, 0, 100);
        else if (eff.stat === "stress") a.stress = clamp(a.stress + eff.delta, 0, 100);
        else if (eff.stat === "happiness") a.happiness = clamp(a.happiness + eff.delta, 0, 100);
        else if (eff.stat === "energy") a.energy = clamp(a.energy + eff.delta, 0, 100);
        else if (eff.stat === "creativity") a.creativity = clamp(a.creativity + eff.delta, 0, 100);
        else if (eff.stat === "loyalty") a.loyalty = clamp(a.loyalty + eff.delta, 0, 100);
        break;
      }
      case "fansPct": {
        const a = findArtistById(s, eff.artistId);
        if (a) addFans(a, 1 + eff.pct / 100, eff.pct > 0 ? eff.pct / 300 : eff.pct / 200);
        break;
      }
      case "fame": {
        const a = findArtistById(s, eff.artistId);
        if (a) a.fame = clamp(a.fame + eff.delta, 0, 100);
        break;
      }
      case "artistTraitAdd": {
        const a = findArtistById(s, eff.artistId);
        if (a && !a.traits.includes(eff.traitId)) a.traits.push(eff.traitId);
        break;
      }
      case "releaseHeat": {
        const r = findReleaseById(s, eff.releaseId);
        if (r) r.heat = clamp(r.heat + eff.delta, 0, 100);
        else {
          const p = findProjectById(s, eff.releaseId);
          if (p) p.preHype = clamp(p.preHype + eff.delta, 0, 32);
        }
        break;
      }
      case "releaseViral": {
        const r = findReleaseById(s, eff.releaseId);
        if (r) applyStreamBoost(r, { weeks: eff.weeks, mult: eff.mult, label: eff.label });
        break;
      }
      case "releaseMomentum": {
        const r = findReleaseById(s, eff.releaseId);
        if (r) {
          if (eff.radio) r.radioMomentum = clamp(r.radioMomentum + eff.radio, 0, 1.25);
          if (eff.heat) r.heat = clamp(r.heat + eff.heat, 0, 100);
        }
        break;
      }
      case "worldMod": {
        s.worldMods = s.worldMods.filter((m) => m.id !== eff.mod.id);
        s.worldMods.push({ ...eff.mod });
        break;
      }
      case "radioBan": {
        const a = findArtistById(s, eff.artistId);
        if (a) {
          const publicRep = a.publicRep ?? 55;
          const scaled = Math.max(1, Math.round(eff.weeks * (1.25 - publicRep / 160)));
          a.radioBanWeeks = Math.max(a.radioBanWeeks ?? 0, scaled);
          a.radioBanReason = eff.reason;
          a.buzz = clamp((a.buzz ?? 25) + 8, 0, 100);
          a.publicRep = clamp(publicRep - 5, 0, 100);
          scandalHitRegions(a, 1.5);
          news(s, `\u{1F4F5} \u7535\u53F0\u5C01\u6740 ${a.name}\uFF08${scaled} \u5468\uFF09`, "bad", `\u53D7\u201C${eff.reason}\u201D\u5F71\u54CD\uFF0C\u591A\u5BB6\u7535\u53F0\u96C6\u56E2\u5BA3\u5E03\u6682\u505C\u64AD\u653E ${a.name} \u7684\u6240\u6709\u6B4C\u66F2\uFF0C\u4E3A\u671F\u7EA6 ${scaled} \u5468\u3002`, "player", "\u{1F6AB}");
        }
        break;
      }
      case "artistAge": {
        const a = findArtistById(s, eff.artistId);
        if (a) a.happiness = clamp(a.happiness + eff.delta, 0, 100);
        break;
      }
      case "conditionAdd": {
        const a = findArtistById(s, eff.artistId);
        if (a) addCondition(a, eff.conditionId, s.date.absWeek);
        break;
      }
      case "conditionRemove": {
        const a = findArtistById(s, eff.artistId);
        if (a) {
          removeCondition(a, eff.conditionId);
          if (a.rehab && a.rehab.conditionId === eff.conditionId && a.rehab.kind !== "jail") a.rehab = null;
        }
        break;
      }
      case "reputation": {
        const a = findArtistById(s, eff.artistId);
        if (a) {
          if (eff.publicRep != null) {
            a.publicRep = clamp((a.publicRep ?? 55) + eff.publicRep, 0, 100);
            if (eff.publicRep < 0) scandalHitRegions(a, clamp(Math.abs(eff.publicRep) / 5, 0.3, 1.3));
          }
          if (eff.fandomRep != null) a.fandomRep = clamp((a.fandomRep ?? 55) + eff.fandomRep, 0, 100);
          if (eff.buzz != null) a.buzz = clamp((a.buzz ?? 25) + eff.buzz, 0, 100);
        }
        break;
      }
      case "manufactured": {
        const a = findArtistById(s, eff.artistId);
        if (a) a.manufactured = clamp((a.manufactured ?? 0) + eff.delta, 0, 100);
        break;
      }
      case "startRehab": {
        const a = findArtistById(s, eff.artistId);
        const def = TREATMENT_MAP[eff.treatmentId];
        if (a && def) {
          a.rehab = { conditionId: def.target[0] ?? "", label: def.name, kind: def.kind, weeksLeft: def.weeks, totalWeeks: def.weeks, weeklyCost: Math.round(def.weeklyCostBase * dollarScale(year)), desc: def.desc };
        }
        if (a && eff.treatmentId === "rehab") {
        }
        break;
      }
      case "mediaPenalty": {
        const a = findArtistById(s, eff.artistId);
        if (a) a.mediaPenaltyWeeks = Math.max(a.mediaPenaltyWeeks ?? 0, eff.weeks);
        break;
      }
      case "artistLeave": {
        const idx = s.artists.findIndex((a) => a.id === eff.artistId);
        if (idx >= 0) {
          const a = s.artists[idx];
          a.leftAbsWeek = s.date.absWeek;
          a.mastersWithCompany = a.contract.type === "full360" || a.contract.type === "recording";
          a.status = "active";
          a.policy = "manual";
          a.promoCycle = null;
          a.tourId = null;
          a.booking = null;
          for (const p of s.projects) if (p.artistId === a.id && p.status === "recording") p.status = "abandoned";
          for (const st of s.staff) if (st.assignedArtistIds) st.assignedArtistIds = st.assignedArtistIds.filter((id) => id !== a.id);
          for (const t of s.tours) if (t.artistId === a.id && (t.status === "rehearsal" || t.status === "active")) t.status = "cancelled";
          s.alumni.push(a);
          s.artists.splice(idx, 1);
          s.bookings.offers = s.bookings.offers.filter((o) => o.artistId !== a.id);
          news(s, `\u{1F44B} ${a.name} \u79BB\u5F00 ${s.label.name}`, "drama", `${a.name} \u4E0E\u516C\u53F8\u7684\u5408\u7EA6\u6B63\u5F0F\u7EC8\u6B62\uFF0C\u5373\u65E5\u8D77\u4E0D\u518D\u5C5E\u4E8E\u65D7\u4E0B\u827A\u4EBA\u3002\u5176\u8FC7\u5F80\u4F5C\u54C1\u6BCD\u5E26\u4ECD\u5F52${a.contract.type === "full360" || a.contract.type === "recording" ? "\u516C\u53F8\u6240\u6709" : "\u827A\u4EBA\u6240\u6709"}\u3002`, "player", "\u{1F6AA}");
        }
        break;
      }
      case "rerecord": {
        const a = findArtistById(s, eff.artistId);
        if (a) {
          a.rerecordedAbsWeek = s.date.absWeek;
          if (eff.labelCash) s.label.cash += eff.labelCash;
        }
        break;
      }
      case "projectHype": {
        const p = findProjectById(s, eff.projectId);
        if (p) p.preHype = clamp(p.preHype + eff.delta, 0, 32);
        break;
      }
      case "news":
        news(s, eff.text, eff.tone ?? "info", sourceLabel, "player");
        break;
    }
  }
}
function mk(s, defId, category, title, text, choices, extra = {}) {
  pendingCounter += 1;
  return {
    id: `ev${s.seq++}_${pendingCounter}`,
    defId,
    category,
    title,
    text,
    absWeek: s.date.absWeek,
    year: s.date.year,
    week: s.date.week,
    choices,
    ...extra
  };
}
function cashLabel(v) {
  if (v === 0) return "\u65E0\u8D39\u7528";
  return `${v > 0 ? "\u6536\u5165" : "\u82B1\u8D39"} $${Math.abs(Math.round(v)).toLocaleString()}`;
}
function eligibleArtists(s) {
  return s.artists.filter((a) => !a.rehab || a.rehab.kind === "jail" ? false : true);
}
function pickReleaseForArtist(s, artistId, recentWeeks = 16) {
  const list = s.releases.filter((r) => r.artistId === artistId && r.launched && s.date.absWeek - r.releaseAbsWeek <= recentWeeks && r.heat >= 12);
  if (!list.length) return void 0;
  list.sort((a, b) => (b.kind === "single" ? 1 : 0) - (a.kind === "single" ? 1 : 0) || b.heat - a.heat);
  return list[0];
}
function buildBandFight(s, rng, artist) {
  const member = rng.pick(artist.members.slice(1));
  const scale = dollarScale(s.date.year);
  return mk(s, "band_fight", "artist", `${artist.name} \u6392\u7EC3\u5BA4\u7206\u53D1\u5185\u8BA7`, `\u636E\u5DE5\u4F5C\u4EBA\u5458\u900F\u9732\uFF0C${artist.name} \u7684${member.role} ${member.name} \u4E0E\u4E3B\u5531\u5728\u521B\u4F5C\u65B9\u5411\u4E0A\u7206\u53D1\u6FC0\u70C8\u4E89\u5435\uFF0C\u6392\u7EC3\u4E00\u5EA6\u4E2D\u65AD\uFF0C\u56E2\u961F\u6C14\u6C1B\u964D\u5230\u51B0\u70B9\u3002`, [
    { id: "a", label: "\u8001\u677F\u505A\u4E1C\uFF0C\u8BF7\u5168\u961F\u5403\u996D\u8C03\u89E3", hint: `${cashLabel(-1200 * scale)} \xB7 \u5316\u89E3\u77DB\u76FE\uFF0C\u9ED8\u5951\u4E0E\u6210\u5458\u5FEB\u4E50\u56DE\u5347`, recommended: true, outcomeText: "\u4E00\u987F\u996D\u804A\u5F00\u4E86\u5FC3\u7ED3\uFF0C\u4E50\u961F\u91CD\u65B0\u56DE\u5230\u6392\u7EC3\u5BA4\uFF0C\u9ED8\u5951\u6BD4\u4E4B\u524D\u66F4\u597D\u3002", effects: [{ kind: "cash", amount: -Math.round(1200 * scale) }, { kind: "artistStat", artistId: artist.id, stat: "happiness", delta: 4 }, { kind: "artistStat", artistId: artist.id, stat: "stress", delta: -5 }] },
    { id: "b", label: "\u529B\u633A\u4E3B\u5531\uFF0C\u538B\u4E0B\u4E0D\u540C\u58F0\u97F3", hint: "\u56E2\u961F\u9ED8\u5951\u4E0B\u964D \xB7 \u4E3B\u5531\u5FEB\u4E50 +4", outcomeText: "\u4E3B\u5531\u5F97\u5230\u4E86\u652F\u6301\uFF0C\u4F46\u5176\u4ED6\u6210\u5458\u5FC3\u91CC\u618B\u7740\u4E00\u53E3\u6C14\uFF0C\u6392\u7EC3\u6C14\u6C1B\u53D8\u5F97\u5FAE\u5999\u3002", effects: [{ kind: "artistStat", artistId: artist.id, stat: "happiness", delta: 3 }, { kind: "artistStat", artistId: artist.id, stat: "stress", delta: 3 }, { kind: "reputation", artistId: artist.id, fandomRep: -1 }] },
    { id: "c", label: "\u51B7\u5904\u7406\uFF0C\u8BA9\u4ED6\u4EEC\u81EA\u5DF1\u89E3\u51B3", hint: "\u9ED8\u5951\u4E0B\u6ED1 \xB7 \u538B\u529B +4", outcomeText: "\u6CA1\u4EBA\u51FA\u9762\u7684\u7ED3\u679C\u5C31\u662F\u51B7\u6218\u7EE7\u7EED\uFF0C\u63A5\u4E0B\u6765\u7684\u914D\u5408\u660E\u663E\u751F\u786C\u3002", effects: [{ kind: "artistStat", artistId: artist.id, stat: "stress", delta: 4 }, { kind: "artistStat", artistId: artist.id, stat: "happiness", delta: -3 }] }
  ], { artistId: artist.id, autoRole: "manager", autoChoiceId: "a" });
}
function buildTabloidScandal(s, rng, artist) {
  const scale = dollarScale(s.date.year);
  const headlines = [`${artist.name} \u6DF1\u591C\u6D3E\u5BF9\u5931\u6001\u88AB\u62CD`, `${artist.name} \u88AB\u66DD\u4E0E\u795E\u79D8\u4EBA\u9152\u5E97\u8FC7\u591C`, `${artist.name} \u5728\u91C7\u8BBF\u4E2D\u53E3\u65E0\u906E\u62E6\u60F9\u6012\u7C89\u4E1D`, `${artist.name} \u88AB\u524D\u5DE5\u4F5C\u4EBA\u5458\u7206\u6599\u800D\u5927\u724C`];
  const hp = rng.pick(headlines);
  const prCost = Math.round((3500 + artist.fame * 120) * scale);
  return mk(s, "tabloid_scandal", "label", `\u7EEF\u95FB\u7F20\u8EAB\uFF1A${hp}`, `\u516B\u5366\u5A92\u4F53 ${hp}\uFF0C\u8BDD\u9898\u8FC5\u901F\u51B2\u4E0A\u70ED\u641C\u3002\u54C1\u724C\u65B9\u4E0E\u7535\u53F0\u90FD\u5728\u89C2\u671B\u4F60\u7684\u5904\u7406\u65B9\u5F0F\uFF0C${artist.name} \u7684\u516C\u4F17\u53E3\u7891\u4E0E\u7C89\u5708\u53E3\u7891\u6B63\u9762\u4E34\u8003\u9A8C\u3002`, [
    { id: "a", label: "\u7ACB\u523B\u516C\u5F00\u9053\u6B49 + \u5371\u673A\u516C\u5173", hint: `${cashLabel(-prCost)} \xB7 \u516C\u4F17\u53E3\u7891 -2\u3001\u7C89\u5708\u53E3\u7891 -1\uFF0C\u4E0D\u906D\u5C01\u6740`, outcomeText: "\u53CA\u65F6\u7684\u9053\u6B49\u4E0E\u4E13\u4E1A\u7684\u516C\u5173\u628A\u706B\u82D7\u538B\u4E86\u4E0B\u53BB\uFF0C\u8206\u8BBA\u5F88\u5FEB\u8F6C\u79FB\u4E86\u6CE8\u610F\u529B\u3002", effects: [{ kind: "cash", amount: -prCost }, { kind: "reputation", artistId: artist.id, publicRep: -2, fandomRep: -1, buzz: 4 }] },
    { id: "b", label: "\u51B7\u5904\u7406\uFF0C\u4E0D\u56DE\u5E94\u4E0D\u89E3\u91CA", hint: "\u7535\u53F0\u5C01\u6740 6 \u5468\u3001\u516C\u4F17\u53E3\u7891 -6\u3001\u7C89\u5708\u53E3\u7891 -3\uFF0C\u8BDD\u9898\u5EA6 +10", outcomeText: "\u6C89\u9ED8\u88AB\u89E3\u8BFB\u4E3A\u9ED8\u8BA4\uFF0C\u51E0\u5BB6\u7535\u53F0\u4EE5\u201C\u5F62\u8C61\u4E0D\u7B26\u201D\u4E3A\u7531\u6682\u65F6\u4E0B\u67B6\u4E86\u6B4C\u66F2\u3002", effects: [{ kind: "radioBan", artistId: artist.id, weeks: 6, reason: "\u7EEF\u95FB\u7F20\u8EAB\u5374\u62D2\u7EDD\u56DE\u5E94" }, { kind: "reputation", artistId: artist.id, publicRep: -6, fandomRep: -3, buzz: 10 }] },
    ...hasTrait(artist, "drama") || hasTrait(artist, "party") ? [
      { id: "c", label: "\u501F\u52BF\u7092\u4F5C\uFF1A\u628A\u9ED1\u7EA2\u4E5F\u7B97\u6D41\u91CF", hint: "\u7535\u53F0\u5C01\u6740 8 \u5468\u3001\u516C\u4F17\u53E3\u7891 -8\uFF0C\u4F46\u8BDD\u9898\u5EA6 +18\u3001\u6B7B\u5FE0\u8BDD\u9898\u5EA6\u62C9\u6EE1", outcomeText: "\u8FD9\u6CE2\u201C\u9ED1\u7EA2\u201D\u786E\u5B9E\u5E26\u6765\u4E86\u94FA\u5929\u76D6\u5730\u7684\u8BA8\u8BBA\uFF0C\u4F46\u4E3B\u6D41\u7535\u53F0\u9009\u62E9\u4E0E\u4F60\u4FDD\u6301\u8DDD\u79BB\u3002", effects: [{ kind: "radioBan", artistId: artist.id, weeks: 8, reason: "\u8D1F\u9762\u7F20\u8EAB" }, { kind: "reputation", artistId: artist.id, publicRep: -8, fandomRep: 1, buzz: 18 }] },
      { id: "d", label: "\u53D1\u58F0\u660E\u603C\u56DE\u53BB\uFF0C\u786C\u521A\u5A92\u4F53", hint: "\u8BDD\u9898\u5EA6 +12\u3001\u7C89\u5708\u53E3\u7891 +2\uFF0C\u4F46\u516C\u4F17\u53E3\u7891 -4\u3001\u53EF\u80FD\u88AB\u7535\u53F0\u62B5\u5236", outcomeText: "\u7C89\u4E1D\u4E3A\u4F60\u7684\u786C\u6C14\u53EB\u597D\uFF0C\u4F46\u8DEF\u4EBA\u7F18\u548C\u7535\u53F0\u5173\u7CFB\u90FD\u53D7\u4E86\u70B9\u4F24\u3002", effects: [{ kind: "reputation", artistId: artist.id, publicRep: -4, fandomRep: 2, buzz: 12 }, { kind: "radioBan", artistId: artist.id, weeks: 3, reason: "\u4E0E\u5A92\u4F53\u516C\u5F00\u51B2\u7A81" }] }
    ] : []
  ], { artistId: artist.id });
}
function buildDui(s, rng, artist) {
  const scale = dollarScale(s.date.year);
  const fine = Math.round(2500 * scale);
  const lawyer = Math.round(11e3 * scale);
  const pr = Math.round(6500 * scale);
  return mk(s, "dui_arrest", "label", `\u{1F6A8} ${artist.name} \u9152\u9A7E\u88AB\u6355`, `${artist.name} \u51CC\u6668\u9A7E\u8F66\u88AB\u8B66\u65B9\u62E6\u67E5\uFF0C\u9152\u7CBE\u6D4B\u8BD5\u4E25\u91CD\u8D85\u6807\uFF0C\u5F53\u573A\u88AB\u5E26\u56DE\u8B66\u5C40\u3002\u6D88\u606F\u4E00\u51FA\u7ACB\u523B\u767B\u4E0A\u5404\u5927\u5A92\u4F53\u5934\u6761\uFF0C\u7535\u53F0\u4E0E\u54C1\u724C\u65B9\u7EB7\u7EB7\u89C2\u671B\u3002`, [
    { id: "a", label: "\u8BA4\u7F6A\u8BA4\u7F5A\uFF0C\u516C\u5F00\u9053\u6B49", hint: `${cashLabel(-fine - pr)} \xB7 \u7535\u53F0\u5C01\u6740 5 \u5468\u3001\u5165\u72F1 1 \u5468\uFF0C\u516C\u4F17\u53E3\u7891 -5`, outcomeText: "\u8BA4\u9519\u6001\u5EA6\u8BDA\u6073\uFF0C\u8206\u8BBA\u6CA1\u6709\u7EE7\u7EED\u53D1\u9175\uFF0C\u4F46\u7535\u53F0\u8FD8\u662F\u6682\u65F6\u4E0B\u67B6\u4E86\u6B4C\u66F2\u3002", effects: [{ kind: "cash", amount: -fine - pr }, { kind: "radioBan", artistId: artist.id, weeks: 5, reason: "\u9152\u9A7E\u88AB\u6355" }, { kind: "reputation", artistId: artist.id, publicRep: -5, fandomRep: -2, buzz: 8 }], payload: { jail: 1 } },
    { id: "b", label: "\u82B1\u91CD\u91D1\u8BF7\u9876\u7EA7\u5F8B\u5E08\u5468\u65CB", hint: `${cashLabel(-lawyer)} \xB7 \u7535\u53F0\u5C01\u6740 2 \u5468\uFF0C\u4E0D\u5165\u72F1\uFF0C\u516C\u4F17\u53E3\u7891 -3`, outcomeText: "\u9876\u7EA7\u5F8B\u5E08\u628A\u5211\u671F\u538B\u5230\u4E86\u793E\u533A\u670D\u52A1\uFF0C\u4F46\u201C\u82B1\u94B1\u8131\u7F6A\u201D\u7684\u8BAE\u8BBA\u8FD8\u662F\u8BA9\u90E8\u5206\u7535\u53F0\u9009\u62E9\u4E86\u8C28\u614E\u3002", effects: [{ kind: "cash", amount: -lawyer }, { kind: "radioBan", artistId: artist.id, weeks: 2, reason: "\u9152\u9A7E\u88AB\u6355" }, { kind: "reputation", artistId: artist.id, publicRep: -3, buzz: 6 }] },
    { id: "c", label: "\u6C89\u9ED8\u5E94\u5BF9\uFF0C\u4EA4\u7ED9\u65F6\u95F4", hint: "\u7535\u53F0\u5C01\u6740 8 \u5468\u3001\u5165\u72F1 2 \u5468\u3001\u516C\u4F17\u53E3\u7891 -9\u3001\u7C89\u5708\u53E3\u7891 -4", outcomeText: "\u6CA1\u6709\u4EFB\u4F55\u89E3\u91CA\uFF0C\u8282\u76EE\u548C\u4EE3\u8A00\u7EB7\u7EB7\u6682\u505C\u5408\u4F5C\uFF0C\u7C89\u4E1D\u4E5F\u611F\u5230\u5931\u671B\u3002", effects: [{ kind: "cash", amount: -fine }, { kind: "radioBan", artistId: artist.id, weeks: 8, reason: "\u9152\u9A7E\u88AB\u6355\u4E14\u62D2\u7EDD\u56DE\u5E94" }, { kind: "reputation", artistId: artist.id, publicRep: -9, fandomRep: -4, buzz: 12 }] }
  ], { artistId: artist.id });
}
function buildJail(s, rng, artist) {
  const scale = dollarScale(s.date.year);
  const lawyer = Math.round((26e3 + artist.fame * 180) * scale);
  const settle = Math.round((15e3 + artist.fame * 90) * scale);
  const reasons = ["\u9152\u5427\u6597\u6BB4\u81F4\u4EBA\u53D7\u4F24", "\u6D89\u6BD2\u88AB\u8B66\u65B9\u67E5\u83B7", "\u6D89\u5ACC\u5077\u9003\u7A0E\u6B3E", "\u4E0E\u72D7\u4ED4\u51B2\u7A81\u88AB\u63A7\u4F24\u4EBA"];
  const reason = rng.pick(reasons);
  return mk(s, "jail_event", "label", `\u2696\uFE0F ${artist.name} \u56E0${reason}\u9762\u4E34\u7262\u72F1\u4E4B\u707E`, `\u8B66\u65B9\u901A\u62A5\uFF1A${artist.name} \u56E0${reason}\u88AB\u6B63\u5F0F\u8D77\u8BC9\u3002\u68C0\u65B9\u5EFA\u8BAE\u5224\u5904\u76D1\u7981\uFF0C\u5F8B\u5E08\u56E2\u961F\u8868\u793A\u53EF\u4EE5\u4E89\u53D6\u51CF\u5211\u6216\u5EAD\u5916\u548C\u89E3\u3002`, [
    { id: "a", label: "\u5929\u4EF7\u5F8B\u5E08\u56E2\u4E89\u53D6\u8F7B\u5224", hint: `${cashLabel(-lawyer)} \xB7 \u5165\u72F1 2 \u5468\u3001\u7535\u53F0\u5C01\u6740 4 \u5468\u3001\u516C\u4F17\u53E3\u7891 -4`, outcomeText: "\u5F8B\u5E08\u56E2\u628A\u5211\u671F\u538B\u5230\u6700\u77ED\uFF0C\u4F46\u770B\u5B88\u6240\u7684\u4E24\u5468\u5DF2\u7ECF\u8BA9\u5DE1\u6F14\u548C\u901A\u544A\u5168\u90E8\u505C\u6446\u3002", effects: [{ kind: "cash", amount: -lawyer }, { kind: "radioBan", artistId: artist.id, weeks: 4, reason }, { kind: "reputation", artistId: artist.id, publicRep: -4, fandomRep: -1, buzz: 8 }], payload: { jail: 2 } },
    { id: "b", label: "\u5EAD\u5916\u548C\u89E3\uFF0C\u8D54\u507F\u4E86\u4E8B", hint: `${cashLabel(-settle)} \xB7 \u4E0D\u5165\u72F1\u3001\u7535\u53F0\u5C01\u6740 4 \u5468\u3001\u516C\u4F17\u53E3\u7891 -5`, outcomeText: "\u8D54\u4E86\u4E00\u5927\u7B14\u94B1\u6362\u6765\u548C\u89E3\uFF0C\u4F46\u201C\u7528\u94B1\u6446\u5E73\u201D\u7684\u6807\u7B7E\u8FD8\u662F\u8DDF\u7740\u4F60\u3002", effects: [{ kind: "cash", amount: -settle }, { kind: "radioBan", artistId: artist.id, weeks: 4, reason }, { kind: "reputation", artistId: artist.id, publicRep: -5, buzz: 6 }] },
    { id: "c", label: "\u8BA4\u7F6A\u4F0F\u6CD5\uFF0C\u5165\u72F1\u670D\u5211", hint: "\u5165\u72F1 8 \u5468\u3001\u7535\u53F0\u5C01\u6740 14 \u5468\u3001\u516C\u4F17\u53E3\u7891 -10\u3001\u7C89\u5708\u53E3\u7891 -6", outcomeText: "\u827A\u4EBA\u88AB\u5F53\u5EAD\u6536\u62BC\uFF0C\u94C1\u7A97\u751F\u6DAF\u5F00\u59CB\uFF0C\u7C89\u4E1D\u5728\u6CD5\u9662\u5916\u4E3E\u724C\u58F0\u63F4\uFF0C\u4F46\u4E3B\u6D41\u8206\u8BBA\u5E76\u4E0D\u5BBD\u5BB9\u3002", effects: [{ kind: "radioBan", artistId: artist.id, weeks: 14, reason }, { kind: "reputation", artistId: artist.id, publicRep: -10, fandomRep: -6, buzz: 14 }], payload: { jail: 8 } }
  ], { artistId: artist.id });
}
function buildBuyout(s, rng, artist, price) {
  const scale = dollarScale(s.date.year);
  const raise = Math.round(artist.contract.advance * 0.35 + 4e3 * scale);
  return mk(s, "buyout_request", "label", `\u{1F4B0} ${artist.name} \u63D0\u51FA\u8D4E\u4E70\u5408\u7EA6`, `${artist.name} \u7684\u56E2\u961F\u5E26\u7740\u4E00\u7B14\u94B1\u627E\u4E0A\u95E8\u6765\uFF1A\u5BF9\u65B9\u5E0C\u671B\u4E70\u65AD\u5269\u4F59\u5408\u7EA6\uFF0C\u81EA\u7ACB\u95E8\u6237\u3002\u6309\u5408\u7EA6\u7C7B\u578B\u4E0E\u5269\u4F59\u5E74\u9650\u4F30\u7B97\uFF0C\u8D4E\u4E70\u91D1\u7EA6\u4E3A $${Math.round(price).toLocaleString()}\u3002\u82E5\u62D2\u7EDD\uFF0C\u827A\u4EBA\u53EF\u80FD\u5FC3\u7070\u610F\u51B7\uFF1B\u82E5\u63A5\u53D7\uFF0C\u516C\u53F8\u5C06\u5931\u53BB\u4E00\u4F4D\u827A\u4EBA\uFF0C\u4E14\u5176\u82E5\u4E3A\u521B\u4F5C\u578B\u6B4C\u624B\u53EF\u80FD\u91CD\u5F55\u65E7\u4F5C\u3002`, [
    { id: "a", label: `\u63A5\u53D7\u8D4E\u4E70\uFF0C\u6536\u4E0B $${Math.round(price).toLocaleString()}`, hint: `\u5165\u8D26 ${cashLabel(price)} \xB7 \u827A\u4EBA\u79BB\u961F\u6210\u4E3A\u524D\u65D7\u4E0B\u827A\u4EBA`, outcomeText: `\u53CC\u65B9\u4F53\u9762\u5206\u624B\uFF0C$${Math.round(price).toLocaleString()} \u8D4E\u4E70\u91D1\u5230\u8D26\u3002${artist.name} \u6B63\u5F0F\u79BB\u5F00\u516C\u53F8\u3002`, effects: [{ kind: "cash", amount: Math.round(price) }, { kind: "artistLeave", artistId: artist.id }] },
    { id: "b", label: "\u62D2\u7EDD\u8D4E\u4E70\uFF0C\u5408\u7EA6\u5FC5\u987B\u5C65\u884C", hint: "\u5FEB\u4E50 -10\u3001\u5FE0\u8BDA -12\u3001\u7C89\u5708\u53E3\u7891 -2", outcomeText: "\u4F60\u62D2\u7EDD\u4E86\u5BF9\u65B9\u3002\u827A\u4EBA\u8868\u9762\u670D\u4ECE\uFF0C\u5FC3\u91CC\u5374\u5DF2\u7ECF\u51C9\u4E86\u534A\u622A\u3002", effects: [{ kind: "artistStat", artistId: artist.id, stat: "happiness", delta: -10 }, { kind: "artistStat", artistId: artist.id, stat: "loyalty", delta: -12 }, { kind: "reputation", artistId: artist.id, fandomRep: -2 }] },
    { id: "c", label: `\u63D0\u9AD8\u5F85\u9047\u633D\u7559\uFF08\u53D1\u653E $${raise.toLocaleString()} \u7279\u522B\u5956\u91D1\u5E76\u627F\u8BFA\u66F4\u591A\u81EA\u4E3B\u6743\uFF09`, hint: `${cashLabel(-raise)} \xB7 \u5FEB\u4E50 +14\u3001\u5FE0\u8BDA +10\u3001\u7C89\u5708\u53E3\u7891 +3`, recommended: true, outcomeText: "\u8BDA\u610F\u7559\u4F4F\u4E86\u4EBA\uFF1A\u5956\u91D1\u4E0E\u627F\u8BFA\u8BA9\u827A\u4EBA\u56E2\u961F\u91CD\u65B0\u5750\u56DE\u4E86\u8C08\u5224\u684C\u8FD9\u8FB9\u3002", effects: [{ kind: "cash", amount: -raise }, { kind: "artistStat", artistId: artist.id, stat: "happiness", delta: 14 }, { kind: "artistStat", artistId: artist.id, stat: "loyalty", delta: 10 }, { kind: "reputation", artistId: artist.id, fandomRep: 3, publicRep: 1 }] }
  ], { artistId: artist.id });
}
function buildRerecord(s, rng, artist) {
  const scale = dollarScale(s.date.year);
  const legal = Math.round(8e3 * scale);
  const hasHits = s.releases.some((r) => r.artistId === artist.id && r.kind === "album" && r.peakAlbum != null && r.peakAlbum <= 10);
  return mk(s, "rerecord_album", "opportunity", `\u{1F399}\uFE0F ${artist.name.replace(/^The /, "")} \u5BA3\u5E03\u91CD\u5F55\u65E7\u4E13\u8F91\uFF01`, `\u79BB\u5F00\u516C\u53F8\u540E\uFF0C${artist.name} \u5BA3\u5E03\u5C06\u91CD\u65B0\u5F55\u5236\u5728\u516C\u53F8\u65F6\u671F\u53D1\u884C\u7684\u65E7\u4E13\u8F91\uFF08\u201C${artist.name}'s Version\u201D\u5F0F\u64CD\u4F5C\uFF09\uFF0C\u7528\u5168\u65B0\u6BCD\u5E26\u593A\u56DE\u7248\u6743\u8BDD\u8BED\u6743\u3002\u4F60\u624B\u91CC\u7684\u539F\u7248\u5F55\u97F3\u4ECD\u662F\u516C\u53F8\u8D44\u4EA7\uFF0C\u4F46\u7C89\u4E1D\u5DF2\u7ECF\u5F00\u59CB\u8BA8\u8BBA\u201C\u652F\u6301\u6B63\u7248\u8FD8\u662F\u652F\u6301\u539F\u5531\u672C\u4EBA\u201D\u3002${hasHits ? "\u5176\u4E2D\u5305\u62EC\u51E0\u5F20\u51A0\u519B\u4E13\u8F91\uFF0C\u5F71\u54CD\u4E0D\u5BB9\u5C0F\u89D1\u3002" : ""}`, [
    { id: "a", label: "\u53D1\u5F8B\u5E08\u51FD\u5F3A\u786C\u7EF4\u6743", hint: `${cashLabel(-legal)} \xB7 \u539F\u7248\u65E7\u4F5C\u9500\u91CF/\u6D41\u5A92\u4F53\u5927\u5E45\u4E0B\u6ED1\uFF08\u7EA6 -55%\uFF09\uFF0C\u4F46\u4FDD\u4F4F\u7248\u6743\u7ACB\u573A`, outcomeText: "\u5F8B\u5E08\u51FD\u6CA1\u80FD\u963B\u6B62\u91CD\u5F55\uFF0C\u53CC\u65B9\u5173\u7CFB\u5F7B\u5E95\u7834\u88C2\uFF1B\u539F\u7248\u65E7\u4F5C\u7684\u6570\u636E\u660E\u663E\u88AB\u65B0\u7248\u672C\u5206\u6D41\u3002", effects: [{ kind: "cash", amount: -legal }, { kind: "rerecord", artistId: artist.id, damage: 0.55 }, { kind: "news", text: `${artist.name} \u7684\u91CD\u5F55\u4E13\u8F91\u5F15\u53D1\u70ED\u8BAE\uFF0C\u539F\u7248\u65E7\u4F5C\u64AD\u653E\u91CF\u88AB\u660E\u663E\u5206\u6D41\u3002`, tone: "drama" }] },
    { id: "b", label: "\u8C08\u5224\uFF1A\u62BD\u53D6\u91CD\u5F55\u7248\u5206\u6210\u5E76\u6388\u6743", hint: "\u539F\u7248\u65E7\u4F5C\u4E0B\u6ED1\u7EA6 -35%\uFF0C\u4F46\u83B7\u5F97\u4E00\u7B14\u6388\u6743\u548C\u89E3\u91D1", outcomeText: "\u53CC\u65B9\u8FBE\u6210\u548C\u89E3\uFF1A\u4F60\u627F\u8BA4\u91CD\u5F55\u7684\u5408\u6CD5\u6027\uFF0C\u6362\u53D6\u65B0\u7248\u672C\u7684\u90E8\u5206\u5206\u6210\u4E0E\u7F72\u540D\u6388\u6743\u3002", effects: [{ kind: "rerecord", artistId: artist.id, damage: 0.35, labelCash: Math.round(6e3 * scale) }, { kind: "news", text: `\u516C\u53F8\u4E0E ${artist.name} \u5C31\u91CD\u5F55\u4E13\u8F91\u8FBE\u6210\u6388\u6743\u548C\u89E3\u3002`, tone: "info" }] },
    { id: "c", label: "\u4F53\u9762\u795D\u798F\uFF0C\u516C\u5F00\u652F\u6301\u827A\u4EBA", hint: "\u539F\u7248\u65E7\u4F5C\u4EC5\u4E0B\u6ED1\u7EA6 -15%\uFF0C\u516C\u53F8\u58F0\u671B +1\u3001\u8BDD\u9898\u5EA6 +6", recommended: true, outcomeText: "\u5927\u6C14\u8868\u6001\u8D62\u5F97\u4E1A\u754C\u4E0E\u6B4C\u8FF7\u597D\u8BC4\uFF0C\u539F\u7248\u65E7\u4F5C\u867D\u7136\u88AB\u5206\u6D41\uFF0C\u4F46\u516C\u53F8\u53E3\u7891\u52A0\u5206\u4E0D\u5C11\u3002", effects: [{ kind: "rerecord", artistId: artist.id, damage: 0.15 }, { kind: "news", text: `${s.label.name} \u516C\u5F00\u795D\u798F ${artist.name} \u91CD\u5F55\u65E7\u4F5C\uFF0C\u4E1A\u754C\u79F0\u8D5E\u201C\u4F53\u9762\u201D\u3002`, tone: "good" }] }
  ], { artistId: artist.id });
}
function buildExpose(s, rng, artist) {
  const scale = dollarScale(s.date.year);
  return mk(s, "manufactured_expose", "label", `\u{1F4F0} \u4EBA\u8BBE\u5D29\u584C\uFF1F${artist.name} \u88AB\u7206\u201C\u5168\u9760\u67AA\u624B\u56E2\u961F\u201D`, `\u4E00\u5BB6\u5A92\u4F53\u520A\u53D1\u957F\u6587\uFF0C\u76F4\u6307 ${artist.name} \u7684\u9AD8\u53E3\u7891\u4F5C\u54C1\u5176\u5B9E\u7531\u67AA\u624B\u4E0E\u5236\u4F5C\u56E2\u961F\u4EE3\u7B14\uFF0C\u827A\u4EBA\u672C\u4EBA\u7684\u521B\u4F5C/\u6F14\u5531\u80FD\u529B\u6839\u672C\u6491\u4E0D\u8D77\u201C\u624D\u5B50/\u624D\u5973\u201D\u4EBA\u8BBE\u3002\u6587\u4E2D\u5217\u51FA\u4E86\u5F55\u97F3\u68DA\u5185\u90E8\u4EBA\u5458\u7684\u7206\u6599\u4E0E demo \u5BF9\u6BD4\uFF0C\u8BDD\u9898\u77AC\u95F4\u5F15\u7206\u3002`, [
    { id: "a", label: "\u627F\u8BA4\u4E0D\u8DB3\uFF0C\u611F\u8C22\u5E55\u540E\u56E2\u961F\u5E76\u9053\u6B49", hint: "\u5305\u88C5\u4F9D\u8D56\u5EA6 -30 \xB7 \u5A92\u4F53\u51B7\u9047 16 \u5468\u3001\u7535\u53F0\u5C01\u6740 3 \u5468\u3001\u516C\u4F17\u53E3\u7891 -4\u3001\u7C89\u5708\u53E3\u7891 -2", outcomeText: "\u5766\u8BDA\u7684\u6001\u5EA6\u8BA9\u98CE\u6CE2\u6CA1\u6709\u7EE7\u7EED\u6269\u5927\uFF0C\u4F46\u201C\u624D\u5B50/\u624D\u5973\u201D\u6EE4\u955C\u788E\u4E86\u4E00\u5730\uFF0C\u4E50\u8BC4\u4EBA\u77ED\u671F\u5185\u4E0D\u4F1A\u5634\u4E0B\u7559\u60C5\u3002", effects: [{ kind: "manufactured", artistId: artist.id, delta: -30 }, { kind: "mediaPenalty", artistId: artist.id, weeks: 16 }, { kind: "radioBan", artistId: artist.id, weeks: 3, reason: "\u4EBA\u8BBE\u9020\u5047\u4E89\u8BAE" }, { kind: "reputation", artistId: artist.id, publicRep: -4, fandomRep: -2, buzz: 8 }] },
    { id: "b", label: "\u575A\u51B3\u5426\u8BA4\uFF0C\u53D1\u5F8B\u5E08\u51FD\u53CD\u51FB\u5A92\u4F53", hint: `${cashLabel(-12e3 * scale)} \xB7 \u5305\u88C5\u4F9D\u8D56\u5EA6 -10\uFF0C\u8BDD\u9898\u5EA6 +14\u3001\u7C89\u5708\u53E3\u7891 +3\uFF0C\u4F46\u98CE\u9669\u4ECD\u5728`, outcomeText: "\u6B7B\u5FE0\u7C89\u9009\u62E9\u76F8\u4FE1\u4F60\uFF0C\u8BDD\u9898\u5EA6\u62C9\u6EE1\u2014\u2014\u53EF\u5982\u679C\u4E4B\u540E\u518D\u6709\u5B9E\u9524\uFF0C\u540E\u679C\u4F1A\u66F4\u4E25\u91CD\u3002", effects: [{ kind: "cash", amount: -Math.round(12e3 * scale) }, { kind: "manufactured", artistId: artist.id, delta: -10 }, { kind: "reputation", artistId: artist.id, fandomRep: 3, publicRep: -3, buzz: 14 }] },
    { id: "c", label: "\u7529\u9505\u524D\u5236\u4F5C\u4EBA\uFF0C\u5207\u5272\u6B62\u635F", hint: "\u5305\u88C5\u4F9D\u8D56\u5EA6 -20 \xB7 \u5A92\u4F53\u51B7\u9047 12 \u5468\u3001\u516C\u4F17\u53E3\u7891 -6\u3001\u7C89\u5708\u53E3\u7891 -4\u3001\u7535\u53F0\u5C01\u6740 2 \u5468", outcomeText: "\u5236\u4F5C\u4EBA\u80CC\u4E86\u9505\uFF0C\u4F46\u5708\u5185\u4EBA\u90FD\u770B\u5728\u773C\u91CC\uFF0C\u827A\u4EBA\u7684\u8DEF\u4EBA\u7F18\u4E0E\u7C89\u4E1D\u4FE1\u4EFB\u90FD\u53D7\u4E86\u4F24\u3002", effects: [{ kind: "manufactured", artistId: artist.id, delta: -20 }, { kind: "mediaPenalty", artistId: artist.id, weeks: 12 }, { kind: "radioBan", artistId: artist.id, weeks: 2, reason: "\u4EBA\u8BBE\u9020\u5047\u4E89\u8BAE" }, { kind: "reputation", artistId: artist.id, publicRep: -6, fandomRep: -4, buzz: 10 }] }
  ], { artistId: artist.id });
}
function buildAddiction(s, rng, artist) {
  const scale = dollarScale(s.date.year);
  const rehabCost = Math.round(18e3 * scale);
  return mk(s, "addiction_crisis", "artist", `\u{1F48A} ${artist.name} \u72B6\u6001\u544A\u6025\uFF1A\u7591\u4F3C\u836F\u7269\u4F9D\u8D56`, `\u7ECF\u7EAA\u4EBA\u53D1\u73B0 ${artist.name} \u8FD1\u671F\u72B6\u6001\u6781\u4E0D\u7A33\u5B9A\uFF0C\u591A\u6B21\u5728\u5F55\u97F3\u68DA\u7CBE\u795E\u604D\u60DA\u3002\u77E5\u60C5\u4EBA\u58EB\u79F0\u5176\u5DF2\u5BF9\u836F\u7269\u4EA7\u751F\u4F9D\u8D56\u3002\u7EE7\u7EED\u62D6\u4E0B\u53BB\uFF0C\u58F0\u5E26\u3001\u6F14\u51FA\u4E0E\u6027\u547D\u90FD\u53EF\u80FD\u642D\u8FDB\u53BB\u3002`, [
    { id: "a", label: "\u7ACB\u5373\u505C\u5DE5\uFF0C\u9001\u5165\u4E13\u4E1A\u5EB7\u590D\u4E2D\u5FC3", hint: `${cashLabel(-rehabCost)} \xB7 \u505C\u5DE5\u5EB7\u590D 6 \u5468\uFF0C\u5EB7\u590D\u540E\u83B7\u5F97\u300C\u91CD\u83B7\u65B0\u751F\u300D`, recommended: true, outcomeText: "\u867D\u7136\u773C\u4E0B\u635F\u5931\u4E86\u6863\u671F\uFF0C\u4F46\u8FD9\u662F\u628A\u4ED6\u4ECE\u60AC\u5D16\u8FB9\u62C9\u56DE\u6765\u7684\u6B63\u786E\u51B3\u5B9A\u3002", effects: [{ kind: "cash", amount: -rehabCost }, { kind: "startRehab", artistId: artist.id, treatmentId: "rehab" }, { kind: "reputation", artistId: artist.id, publicRep: 2, fandomRep: 3 }] },
    { id: "b", label: "\u6084\u6084\u5B89\u6392\u4F11\u5047\u9759\u517B\uFF0C\u5148\u7792\u7740\u5916\u754C", hint: `${cashLabel(-5e3 * scale)} \xB7 \u505C\u5DE5 3 \u5468 \xB7 \u538B\u529B -15\uFF0C\u4F46\u6210\u763E\u672A\u6839\u6CBB\u3001\u98CE\u9669\u4ECD\u5728`, outcomeText: "\u77ED\u6682\u4F11\u6574\u8BA9\u72B6\u6001\u597D\u4E86\u4E00\u4E9B\uFF0C\u53EF\u6839\u5B50\u4E0A\u7684\u95EE\u9898\u8FD8\u6CA1\u89E3\u51B3\u3002", effects: [{ kind: "cash", amount: -Math.round(5e3 * scale) }, { kind: "startRehab", artistId: artist.id, treatmentId: "vacation" }, { kind: "artistStat", artistId: artist.id, stat: "stress", delta: -10 }] },
    { id: "c", label: "\u5148\u7792\u7740\uFF0C\u628A\u5DE1\u6F14/\u901A\u544A\u8DD1\u5B8C\u518D\u8BF4", hint: "\u516C\u4F17\u53E3\u7891 -4\u3001\u7C89\u5708\u53E3\u7891 -3\u3001\u538B\u529B +10 \xB7 \u7701\u4E0B\u6CBB\u7597\u8D39\u4F46\u98CE\u9669\u6781\u9AD8", outcomeText: "\u4F60\u9009\u62E9\u4E86\u8D4C\u4E00\u628A\uFF0C\u827A\u4EBA\u5E26\u7740\u6447\u6447\u6B32\u5760\u7684\u72B6\u6001\u7EE7\u7EED\u5DE5\u4F5C\uFF0C\u8EAB\u8FB9\u7684\u4EBA\u90FD\u634F\u7740\u4E00\u628A\u6C57\u3002", effects: [{ kind: "reputation", artistId: artist.id, publicRep: -4, fandomRep: -3, buzz: 4 }, { kind: "artistStat", artistId: artist.id, stat: "stress", delta: 10 }, { kind: "artistStat", artistId: artist.id, stat: "energy", delta: -8 }] }
  ], { artistId: artist.id });
}
function buildPoach(s, rng, artist) {
  const scale = dollarScale(s.date.year);
  const rival = s.rivals.labels.length ? rng.pick(s.rivals.labels) : null;
  const rivalName = rival?.short ?? "\u5BF9\u624B\u5382\u724C";
  const bonus = Math.round(artist.contract.advance * 0.25 + 3500 * scale + artist.fame * 90 * scale);
  return mk(s, "poach_offer", "label", `${rivalName} \u6697\u4E2D\u63A5\u89E6 ${artist.name}`, `${rivalName} \u7684\u661F\u63A2\u591A\u6B21\u7EA6\u89C1 ${artist.name} \u7684\u56E2\u961F\uFF0C\u5F00\u51FA\u9AD8\u4EF7\u6316\u89D2\u3002\u827A\u4EBA\u76EE\u524D\u5BF9\u516C\u53F8\u7684\u5F85\u9047\u9887\u6709\u5FAE\u8BCD\uFF0C\u5FE0\u8BDA\u5EA6\u6B63\u5728\u677E\u52A8\u3002`, [
    { id: "a", label: `\u52A0\u85AA\u7559\u4EBA\uFF1A\u53D1\u653E $${bonus.toLocaleString()} \u7559\u4EFB\u5956\u91D1`, hint: `${cashLabel(-bonus)} \xB7 \u5FEB\u4E50 +10\u3001\u5FE0\u8BDA +12\uFF0C\u5BF9\u65B9\u6682\u7F13\u6316\u89D2`, recommended: true, outcomeText: "\u771F\u91D1\u767D\u94F6\u7684\u8BDA\u610F\u8D77\u4E86\u4F5C\u7528\uFF0C\u827A\u4EBA\u56E2\u961F\u5F53\u573A\u8868\u6001\u7EE7\u7EED\u5408\u4F5C\u3002", effects: [{ kind: "cash", amount: -bonus }, { kind: "artistStat", artistId: artist.id, stat: "happiness", delta: 10 }, { kind: "artistStat", artistId: artist.id, stat: "loyalty", delta: 12 }] },
    { id: "b", label: "\u6253\u611F\u60C5\u724C\uFF1A\u4E00\u8D77\u56DE\u987E\u521B\u4E1A\u5386\u7A0B", hint: hasTrait(artist, "loyal") ? "\u91CD\u60C5\u91CD\u4E49\u7684 TA \u4F1A\u88AB\u6253\u52A8\uFF1A\u5FE0\u8BDA +8\u3001\u5FEB\u4E50 +5" : "\u666E\u901A\u827A\u4EBA\u4E0D\u592A\u5403\u8FD9\u5957\uFF1A\u5FE0\u8BDA -6\u3001\u5FEB\u4E50 -3", outcomeText: hasTrait(artist, "loyal") ? "\u8BF4\u5230\u4E00\u8DEF\u8D70\u6765\u7684\u70B9\u6EF4\uFF0C\u827A\u4EBA\u7EA2\u4E86\u773C\u7736\uFF0C\u51B3\u5B9A\u7559\u4E0B\u3002" : "\u573A\u9762\u4E00\u5EA6\u5C34\u5C2C\uFF0C\u827A\u4EBA\u53EA\u662F\u793C\u8C8C\u70B9\u5934\uFF0C\u5FC3\u91CC\u7684\u5929\u5E73\u66F4\u504F\u5411\u5BF9\u624B\u4E86\u3002", effects: hasTrait(artist, "loyal") ? [{ kind: "artistStat", artistId: artist.id, stat: "loyalty", delta: 8 }, { kind: "artistStat", artistId: artist.id, stat: "happiness", delta: 5 }] : [{ kind: "artistStat", artistId: artist.id, stat: "loyalty", delta: -6 }, { kind: "artistStat", artistId: artist.id, stat: "happiness", delta: -3 }] },
    { id: "c", label: "\u653E\u8BDD\uFF1A\u60F3\u8D70\u5C31\u6309\u5408\u7EA6\u8D54\u8FDD\u7EA6\u91D1", hint: "\u5FE0\u8BDA -10\u3001\u5FEB\u4E50 -6\u3001\u7C89\u5708\u53E3\u7891 -2\uFF0C\u4F46\u4FDD\u4F4F\u4E86\u5408\u7EA6", outcomeText: "\u827A\u4EBA\u6682\u65F6\u88AB\u5408\u7EA6\u6309\u4F4F\uFF0C\u5FC3\u5374\u5DF2\u7ECF\u98DE\u4E86\u3002", effects: [{ kind: "artistStat", artistId: artist.id, stat: "loyalty", delta: -10 }, { kind: "artistStat", artistId: artist.id, stat: "happiness", delta: -6 }, { kind: "reputation", artistId: artist.id, fandomRep: -2 }] }
  ], { artistId: artist.id });
}
function buildVocalCrisis(s, rng, artist) {
  const scale = dollarScale(s.date.year);
  return mk(s, "vocal_crisis", "artist", `\u{1FA7A} ${artist.name} \u58F0\u5E26\u4EAE\u7EA2\u706F`, `\u533B\u751F\u8B66\u544A\uFF1A${artist.name} \u7684\u58F0\u5E26\u5DF2\u7ECF\u51FA\u73B0\u660E\u663E\u75C5\u53D8\uFF0C\u7EE7\u7EED\u9AD8\u5F3A\u5EA6\u6F14\u5531\u53EF\u80FD\u9020\u6210\u4E0D\u53EF\u9006\u635F\u4F24\uFF0C\u5FC5\u987B\u5C3D\u5FEB\u5904\u7406\u3002`, [
    { id: "a", label: "\u7ACB\u523B\u624B\u672F\uFF0C\u4E25\u683C\u7981\u58F0 5 \u5468", hint: `${cashLabel(-(14e3 * scale))} \xB7 \u505C\u5DE5 5 \u5468\uFF0C\u6839\u6CBB\u58F0\u5E26\u53D7\u635F`, recommended: true, outcomeText: "\u624B\u672F\u5F88\u6210\u529F\u3002\u867D\u7136\u8981\u6682\u522B\u821E\u53F0\u4E00\u4E2A\u591A\u6708\uFF0C\u4F46\u55D3\u5B50\u4FDD\u4F4F\u4E86\u3002", effects: [{ kind: "cash", amount: -Math.round(14e3 * scale) }, { kind: "startRehab", artistId: artist.id, treatmentId: "surgery" }] },
    { id: "b", label: "\u4FDD\u5B88\u6CBB\u7597\uFF0C\u8FB9\u4F11\u517B\u8FB9\u63A5\u8F7B\u91CF\u5DE5\u4F5C", hint: `${cashLabel(-4500 * scale)} \xB7 \u538B\u529B -8\u3001\u5FEB\u4E50 +4\uFF0C\u4F46\u58F0\u5E26\u9690\u60A3\u4ECD\u5728`, outcomeText: "\u55D3\u5B50\u7684\u523A\u75DB\u6682\u65F6\u7F13\u89E3\u4E86\uFF0C\u53EF\u75C5\u6839\u8FD8\u57CB\u5728\u90A3\u91CC\u3002", effects: [{ kind: "cash", amount: -Math.round(4500 * scale) }, { kind: "artistStat", artistId: artist.id, stat: "stress", delta: -8 }, { kind: "artistStat", artistId: artist.id, stat: "happiness", delta: 4 }] },
    { id: "c", label: "\u5E26\u75C5\u575A\u6301\uFF0C\u6F14\u51FA\u4E0D\u80FD\u505C", hint: "\u516C\u4F17\u53E3\u7891 -3\u3001\u7C89\u5708\u53E3\u7891 -4\u3001\u538B\u529B +10\u3001\u5FEB\u4E50 -6", outcomeText: "\u51E0\u573A\u6F14\u51FA\u5531\u5F97\u58F0\u5636\u529B\u7AED\uFF0C\u6B4C\u8FF7\u5FC3\u75BC\u53C8\u5931\u671B\uFF0C\u53E3\u7891\u5F00\u59CB\u677E\u52A8\u3002", effects: [{ kind: "reputation", artistId: artist.id, publicRep: -3, fandomRep: -4 }, { kind: "artistStat", artistId: artist.id, stat: "stress", delta: 10 }, { kind: "artistStat", artistId: artist.id, stat: "happiness", delta: -6 }] }
  ], { artistId: artist.id, autoRole: "manager", autoChoiceId: "a" });
}
function buildRealityOffer(s, rng, artist) {
  const scale = dollarScale(s.date.year);
  const fee = Math.round((3e3 + artist.fame * 85) * clamp(0.5 + (s.date.year - 1990) / 60, 0.4, 1.6) * scale);
  const shy = artist.prefs?.mediaShy ?? 40;
  return mk(s, "reality_offer", "opportunity", `\u{1F4FA} \u7EFC\u827A\u8282\u76EE\u5411 ${artist.name} \u53D1\u51FA\u9080\u7EA6`, `\u4E00\u6863\u70ED\u95E8\u771F\u4EBA\u79C0/\u8131\u53E3\u79C0\u5F00\u51FA $${Math.round(fee).toLocaleString()} \u7684\u51FA\u573A\u8D39\uFF0C\u9080\u8BF7 ${artist.name} \u62C5\u4EFB\u5609\u5BBE\u3002\u66DD\u5149\u673A\u4F1A\u96BE\u5F97\uFF0C\u4F46\u4E5F\u4F1A\u6324\u5360\u521B\u4F5C\u4E0E\u4F11\u606F\u65F6\u95F4\u3002`, [
    { id: "a", label: "\u63A5\u4E0B\u901A\u544A\uFF0C\u8D81\u70ED\u5237\u8138", hint: `${cashLabel(fee)} \xB7 \u8BDD\u9898\u5EA6 +8\u3001\u516C\u4F17\u53E3\u7891 +1 \xB7 ${shy > 55 ? "\u4F46\u827A\u4EBA\u53CD\u611F\u66DD\u5149\uFF1A\u5FEB\u4E50 -8\u3001\u7C89\u5708\u53E3\u7891 -2" : "\u5FEB\u4E50 +2"}`, outcomeText: shy > 55 ? "\u8282\u76EE\u6548\u679C\u4E0D\u9519\uFF0C\u4F46\u827A\u4EBA\u5168\u7A0B\u5174\u81F4\u4E0D\u9AD8\uFF0C\u56DE\u6765\u62B1\u6028\u4E86\u5F88\u4E45\u3002" : "\u8282\u76EE\u64AD\u51FA\u540E\u53CD\u54CD\u4E0D\u9519\uFF0C\u8DEF\u4EBA\u7F18\u66F4\u597D\u4E86\u3002", effects: [{ kind: "cash", amount: fee }, { kind: "reputation", artistId: artist.id, buzz: 8, publicRep: 1, fandomRep: shy > 55 ? -2 : 0 }, { kind: "artistStat", artistId: artist.id, stat: "happiness", delta: shy > 55 ? -8 : 2 }, { kind: "artistStat", artistId: artist.id, stat: "energy", delta: -5 }, ...shy > 55 && (artist.prefs?.artistic ?? 50) > 65 ? [{ kind: "artistStat", artistId: artist.id, stat: "happiness", delta: -4 }] : []] },
    { id: "b", label: "\u5A49\u62D2\uFF0C\u8BA9 TA \u4E13\u6CE8\u97F3\u4E50", hint: `\u827A\u4EBA\u81EA\u4E3B\u6743 +\uFF1A\u5FEB\u4E50 +${shy > 55 ? 8 : 2}\u3001\u7C89\u5708\u53E3\u7891 +1`, recommended: shy > 55, outcomeText: "\u63A8\u6389\u7EFC\u827A\u7684\u6D88\u606F\u4F20\u51FA\u540E\uFF0C\u7C89\u4E1D\u7EB7\u7EB7\u5938\u516C\u53F8\u201C\u61C2\u827A\u4EBA\u3001\u4E0D\u6D88\u8D39\u827A\u4EBA\u201D\u3002", effects: [{ kind: "artistStat", artistId: artist.id, stat: "happiness", delta: shy > 55 ? 8 : 2 }, { kind: "reputation", artistId: artist.id, fandomRep: 1 }] }
  ], { artistId: artist.id, autoRole: "manager", autoChoiceId: "b" });
}
function buildCharity(s, rng, artist) {
  const scale = dollarScale(s.date.year);
  const cost = Math.round(2200 * scale);
  return mk(s, "charity_gig", "opportunity", `\u2764\uFE0F \u516C\u76CA\u4E49\u6F14\u9080\u8BF7 ${artist.name} \u538B\u8F74`, `\u4E00\u573A\u4E3A\u707E\u533A/\u513F\u7AE5\u516C\u76CA\u7B79\u6B3E\u7684\u4E49\u6F14\u9080\u8BF7 ${artist.name} \u65E0\u507F\u538B\u8F74\uFF0C\u6240\u5F97\u5584\u6B3E\u5168\u90E8\u6350\u51FA\u3002\u53C2\u52A0\u8981\u8D34\u94B1\u8D34\u65F6\u95F4\uFF0C\u4F46\u8FD9\u662F\u4FEE\u590D\u516C\u4F17\u5F62\u8C61\u7684\u597D\u673A\u4F1A\u3002`, [
    { id: "a", label: "\u53C2\u52A0\u4E49\u6F14\uFF0C\u4F20\u9012\u6B63\u80FD\u91CF", hint: `${cashLabel(-cost)} \xB7 \u516C\u4F17\u53E3\u7891 +5\u3001\u7C89\u5708\u53E3\u7891 +3\u3001\u8BDD\u9898\u5EA6 +6\u3001\u5FEB\u4E50 +5`, recommended: true, outcomeText: "\u4E49\u6F14\u73B0\u573A\u6E29\u60C5\u6EE1\u6EE1\uFF0C\u5A92\u4F53\u7EB7\u7EB7\u70B9\u8D5E\uFF0C\u8DEF\u4EBA\u597D\u611F\u5EA6\u660E\u663E\u63D0\u5347\u3002", effects: [{ kind: "cash", amount: -cost }, { kind: "reputation", artistId: artist.id, publicRep: 5, fandomRep: 3, buzz: 6 }, { kind: "artistStat", artistId: artist.id, stat: "happiness", delta: 5 }, { kind: "artistStat", artistId: artist.id, stat: "energy", delta: -4 }] },
    { id: "b", label: "\u53EA\u6350\u6B3E\u4E0D\u51FA\u5E2D", hint: `${cashLabel(-cost * 0.8)} \xB7 \u516C\u4F17\u53E3\u7891 +1`, outcomeText: "\u6350\u6B3E\u5230\u8D26\uFF0C\u4F46\u5C11\u4E86\u66DD\u5149\u4E0E\u53E3\u7891\u52A0\u6210\u3002", effects: [{ kind: "cash", amount: -Math.round(cost * 0.8) }, { kind: "reputation", artistId: artist.id, publicRep: 1 }] },
    { id: "c", label: "\u5A49\u62D2", hint: "\u65E0\u53D8\u5316\uFF08\u82E5\u516C\u4F17\u53E3\u7891\u504F\u4F4E\uFF0C\u53EF\u80FD\u88AB\u6279\u201C\u51B7\u6F20\u201D\uFF1A-2\uFF09", outcomeText: "\u4E3B\u529E\u65B9\u8868\u793A\u7406\u89E3\uFF1B\u4E0D\u8FC7\u8981\u662F\u5E73\u65F6\u53E3\u7891\u5C31\u4E00\u822C\uFF0C\u96BE\u514D\u88AB\u4EBA\u8BF4\u51E0\u53E5\u3002", effects: (artist.publicRep ?? 55) < 45 ? [{ kind: "reputation", artistId: artist.id, publicRep: -2 }] : [] }
  ], { artistId: artist.id, autoRole: "manager", autoChoiceId: "a" });
}
function buildInspiration(s, rng, artist) {
  return mk(s, "inspiration_burst", "artist", `\u{1F4A1} ${artist.name} \u7075\u611F\u8FF8\u53D1`, `${artist.name} \u6700\u8FD1\u6574\u4E2A\u4EBA\u50CF\u88AB\u6253\u5F00\u4E86\u5F00\u5173\uFF0Cdemo \u4E00\u9996\u63A5\u4E00\u9996\u5730\u5199\u51FA\u6765\uFF0C\u56E2\u961F\u90FD\u8BF4\u201C\u8FD9\u5F20\u8981\u6210\u4E86\u201D\u3002`, [
    { id: "a", label: "\u8D81\u70ED\u6253\u94C1\uFF0C\u9A6C\u4E0A\u8FDB\u68DA\uFF01", hint: "\u7075\u611F +15\u3001\u5FEB\u4E50 +5\u3001\u538B\u529B +3 \xB7 \u5C3D\u5FEB\u5F00\u65B0\u4F01\u5212", recommended: true, outcomeText: "\u618B\u7740\u4E00\u80A1\u52B2\u7684\u521B\u4F5C\u6B32\u8BA9\u6574\u4E2A\u56E2\u961F\u90FD\u5174\u594B\u8D77\u6765\u3002", effects: [{ kind: "artistStat", artistId: artist.id, stat: "creativity", delta: 15 }, { kind: "artistStat", artistId: artist.id, stat: "happiness", delta: 5 }, { kind: "artistStat", artistId: artist.id, stat: "stress", delta: 3 }, { kind: "conditionAdd", artistId: artist.id, conditionId: "inspired" }] },
    { id: "b", label: "\u5148\u628A\u7075\u611F\u5B58\u8D77\u6765\uFF0C\u5B89\u6392\u4E00\u6B21\u77ED\u9014\u65C5\u884C", hint: `${cashLabel(-(1500 * dollarScale(s.date.year)))} \xB7 \u7075\u611F +10\u3001\u5FEB\u4E50 +8\u3001\u538B\u529B -6`, outcomeText: "\u6362\u4E2A\u73AF\u5883\u53CD\u800C\u60F3\u901A\u4E86\u5F88\u591A\u4E8B\uFF0C\u56DE\u6765\u65F6\u72B6\u6001\u8F7B\u677E\u53C8\u5145\u5B9E\u3002", effects: [{ kind: "cash", amount: -Math.round(1500 * dollarScale(s.date.year)) }, { kind: "artistStat", artistId: artist.id, stat: "creativity", delta: 10 }, { kind: "artistStat", artistId: artist.id, stat: "happiness", delta: 8 }, { kind: "artistStat", artistId: artist.id, stat: "stress", delta: -6 }] }
  ], { artistId: artist.id, autoRole: "manager", autoChoiceId: "a" });
}
function buildFanLetter(s, rng, artist) {
  return mk(s, "fan_moment", "artist", `\u{1F48C} \u4E00\u4F4D\u6B4C\u8FF7\u5199\u7ED9 ${artist.name} \u7684\u4FE1`, `\u4E00\u4F4D\u4E0E\u75C5\u9B54\u6297\u4E89\u591A\u5E74\u7684\u6B4C\u8FF7\u5199\u4FE1\u8BF4\uFF0C${artist.name} \u7684\u6B4C\u966A\u5979\u71AC\u8FC7\u4E86\u6700\u96BE\u7684\u65F6\u5149\u3002\u56E2\u961F\u95EE\u4F60\u8981\u4E0D\u8981\u56DE\u5E94\u4E00\u4E0B\u3002`, [
    { id: "a", label: "\u5B89\u6392\u89C6\u9891\u8FDE\u7EBF\u5E76\u9001\u7B7E\u540D\u5468\u8FB9", hint: `${cashLabel(-(800 * dollarScale(s.date.year)))} \xB7 \u7C89\u5708\u53E3\u7891 +4\u3001\u6B7B\u5FE0\u7C89\u589E\u957F\u3001\u5FEB\u4E50 +5`, recommended: true, outcomeText: "\u6B4C\u8FF7\u54ED\u7740\u8BF4\u8FD9\u662F\u5979\u6700\u5E78\u798F\u7684\u4E00\u5929\uFF0C\u8FD9\u4EF6\u4E8B\u4F20\u5F00\u540E\u7C89\u4E1D\u7FA4\u4E00\u7247\u6696\u5FC3\u3002", effects: [{ kind: "cash", amount: -Math.round(800 * dollarScale(s.date.year)) }, { kind: "reputation", artistId: artist.id, fandomRep: 4, publicRep: 1, buzz: 3 }, { kind: "fansPct", artistId: artist.id, pct: 0.4 }, { kind: "artistStat", artistId: artist.id, stat: "happiness", delta: 5 }] },
    { id: "b", label: "\u8BA9\u52A9\u7406\u56DE\u4E00\u5C01\u6807\u51C6\u611F\u8C22\u4FE1", hint: "\u7C89\u5708\u53E3\u7891 +1", outcomeText: "\u793C\u8C8C\u4F46\u7565\u663E\u5B98\u65B9\uFF0C\u7C89\u4E1D\u8FD8\u662F\u628A\u56DE\u4FE1\u88F1\u4E86\u8D77\u6765\u3002", effects: [{ kind: "reputation", artistId: artist.id, fandomRep: 1 }] }
  ], { artistId: artist.id, autoRole: "manager", autoChoiceId: "a" });
}
function buildCopyright(s, rng, artist) {
  const scale = dollarScale(s.date.year);
  return mk(s, "copyright_lawsuit", "label", `\u2696\uFE0F ${artist.name} \u88AB\u8BC9\u6284\u88AD`, `\u4E00\u4F4D\u72EC\u7ACB\u97F3\u4E50\u4EBA\u8D77\u8BC9 ${artist.name} \u7684\u4E00\u9996\u70ED\u5355\u65CB\u5F8B\u6284\u88AD\u5176\u65E7\u4F5C\uFF0C\u5E76\u6652\u51FA\u201C\u5BF9\u6BD4\u89C6\u9891\u201D\u51B2\u4E0A\u70ED\u641C\u3002\u5BF9\u65B9\u7D22\u8D54 $${Math.round(18e3 * scale).toLocaleString()}\u3002`, [
    { id: "a", label: "\u5EAD\u5916\u548C\u89E3\uFF0C\u8D54\u94B1\u4E86\u4E8B", hint: `${cashLabel(-18e3 * scale)} \xB7 \u516C\u4F17\u53E3\u7891 -2\u3001\u538B\u529B -3`, outcomeText: "\u8D54\u94B1\u4E86\u4E8B\uFF0C\u98CE\u6CE2\u5F88\u5FEB\u8FC7\u53BB\uFF0C\u4F46\u201C\u6284\u88AD\u201D\u7684\u6807\u7B7E\u4F1A\u8DDF\u7740\u4E00\u9635\u5B50\u3002", effects: [{ kind: "cash", amount: -Math.round(18e3 * scale) }, { kind: "reputation", artistId: artist.id, publicRep: -2 }, { kind: "artistStat", artistId: artist.id, stat: "stress", delta: -3 }] },
    { id: "b", label: "\u8BF7\u4E13\u4E1A\u5F8B\u5E08\u5E94\u8BC9\uFF0C\u8BC1\u660E\u6E05\u767D", hint: `${cashLabel(-8e3 * scale)} \xB7 \u538B\u529B +4 \xB7 \u80DC\u8BC9\u540E\u516C\u4F17\u53E3\u7891 +3\u3001\u7C89\u5708\u53E3\u7891 +2`, recommended: true, outcomeText: "\u6CD5\u9662\u6700\u7EC8\u8BA4\u5B9A\u4E0D\u6784\u6210\u5B9E\u8D28\u76F8\u4F3C\uFF0C\u827A\u4EBA\u6D17\u6E05\u4E86\u5ACC\u7591\u3002", effects: [{ kind: "cash", amount: -Math.round(8e3 * scale) }, { kind: "reputation", artistId: artist.id, publicRep: 3, fandomRep: 2 }, { kind: "artistStat", artistId: artist.id, stat: "stress", delta: 4 }] },
    { id: "c", label: "\u4E0D\u7406\u4F1A\uFF0C\u4E13\u5FC3\u505A\u97F3\u4E50", hint: "\u516C\u4F17\u53E3\u7891 -4\u3001\u8BDD\u9898\u5EA6 +6\u3001\u538B\u529B +5", outcomeText: "\u6C89\u9ED8\u8BA9\u5BF9\u65B9\u7684\u89C6\u9891\u8D8A\u4F20\u8D8A\u5E7F\uFF0C\u8DEF\u4EBA\u5F00\u59CB\u5148\u5165\u4E3A\u4E3B\u3002", effects: [{ kind: "reputation", artistId: artist.id, publicRep: -4, buzz: 6 }, { kind: "artistStat", artistId: artist.id, stat: "stress", delta: 5 }] }
  ], { artistId: artist.id });
}
function buildMeltdown(s, rng, artist) {
  const scale = dollarScale(s.date.year);
  return mk(s, "emotional_meltdown", "artist", `\u{1F327}\uFE0F ${artist.name} \u60C5\u7EEA\u5D29\u6E83\uFF0C\u5168\u9762\u505C\u5DE5`, `\u8FDE\u7EED\u9AD8\u5F3A\u5EA6\u7684\u884C\u7A0B\u538B\u57AE\u4E86 ${artist.name}\u3002TA \u5728\u540E\u53F0\u5931\u58F0\u75DB\u54ED\uFF0C\u8868\u793A\u81EA\u5DF1\u201C\u771F\u7684\u6491\u4E0D\u4E0B\u53BB\u4E86\u201D\uFF0C\u6240\u6709\u901A\u544A\u88AB\u8FEB\u6682\u505C\u3002`, [
    { id: "a", label: "\u5B89\u6392\u5FC3\u7406\u54A8\u8BE2\u7597\u7A0B\uFF08\u505C\u5DE5 4 \u5468\uFF09", hint: `${cashLabel(-(4500 * scale))} \xB7 \u5FC3\u7406\u54A8\u8BE2 4 \u5468\uFF0C\u8D70\u51FA\u5D29\u6E83`, recommended: true, outcomeText: "\u4E13\u4E1A\u7684\u5FC3\u7406\u533B\u751F\u4ECB\u5165\u4E86\u3002\u867D\u7136\u9700\u8981\u65F6\u95F4\uFF0C\u4F46\u8FD9\u662F\u8BA9 TA \u91CD\u65B0\u7AD9\u8D77\u6765\u7684\u5F00\u59CB\u3002", effects: [{ kind: "cash", amount: -Math.round(4500 * scale) }, { kind: "startRehab", artistId: artist.id, treatmentId: "therapy" }] },
    { id: "b", label: "\u653E\u957F\u5047\u7597\u517B\uFF08\u505C\u5DE5 3 \u5468\uFF09", hint: `${cashLabel(-(5e3 * scale))} \xB7 \u957F\u5047\u7597\u517B 3 \u5468\uFF0C\u6062\u590D\u4F53\u529B\u4E0E\u7075\u611F`, outcomeText: "\u79BB\u5F00\u805A\u5149\u706F\u7684\u4E09\u5468\u8BA9 TA \u6162\u6162\u7F13\u4E86\u8FC7\u6765\u3002", effects: [{ kind: "cash", amount: -Math.round(5e3 * scale) }, { kind: "startRehab", artistId: artist.id, treatmentId: "vacation" }] },
    { id: "c", label: "\u7ED9\u4E24\u5929\u5047\uFF0C\u7136\u540E\u7EE7\u7EED\u786C\u6491", hint: "\u538B\u529B -5\uFF0C\u4F46\u5FEB\u4E50 -6\u3001\u516C\u4F17\u53E3\u7891 -2", outcomeText: "\u4E24\u5929\u5047\u676F\u6C34\u8F66\u85AA\uFF0C\u827A\u4EBA\u5E26\u7740\u75B2\u60EB\u91CD\u65B0\u51FA\u73B0\u5728\u955C\u5934\u524D\uFF0C\u72B6\u6001\u8089\u773C\u53EF\u89C1\u5730\u5DEE\u3002", effects: [{ kind: "artistStat", artistId: artist.id, stat: "stress", delta: -5 }, { kind: "artistStat", artistId: artist.id, stat: "happiness", delta: -6 }, { kind: "reputation", artistId: artist.id, publicRep: -2 }] }
  ], { artistId: artist.id, autoRole: "manager", autoChoiceId: "a" });
}
function buildHolidayShow(s, rng, artist) {
  const scale = dollarScale(s.date.year);
  const rel = pickReleaseForArtist(s, artist.id, 24);
  return mk(s, "holiday_tv", "opportunity", `\u{1F384} \u8282\u65E5\u7279\u522B\u8282\u76EE\u9080\u8BF7 ${artist.name}`, `\u5168\u56FD\u76F4\u64AD\u7684\u8DE8\u5E74/\u5723\u8BDE\u7279\u522B\u8282\u76EE\u9080\u8BF7 ${artist.name} \u767B\u53F0\u732E\u5531\uFF0C\u8FD9\u662F\u5168\u5E74\u6536\u89C6\u6700\u9AD8\u7684\u7535\u89C6\u821E\u53F0\u4E4B\u4E00\u3002`, [
    { id: "a", label: "\u767B\u53F0\u732E\u5531", hint: `${cashLabel(1200 * scale)} \xB7 \u8BDD\u9898\u5EA6 +6\u3001\u516C\u4F17\u53E3\u7891 +2${rel ? "\u3001\u5728\u5BA3\u4F5C\u54C1\u70ED\u5EA6 +6" : ""}`, recommended: true, outcomeText: "\u8282\u65E5\u821E\u53F0\u4E0A\u7684\u8868\u6F14\u6E29\u6696\u4E86\u5168\u56FD\u89C2\u4F17\uFF0C\u6536\u89C6\u7387\u521B\u4E0B\u5F53\u665A\u65B0\u9AD8\u3002", effects: [{ kind: "cash", amount: Math.round(1200 * scale) }, { kind: "reputation", artistId: artist.id, publicRep: 2, buzz: 6 }, { kind: "artistStat", artistId: artist.id, stat: "energy", delta: -4 }, ...rel ? [{ kind: "releaseHeat", releaseId: rel.id, delta: 6 }] : []] },
    { id: "b", label: "\u966A\u5BB6\u4EBA\u8FC7\u8282\uFF0C\u5A49\u62D2", hint: "\u5FEB\u4E50 +4", outcomeText: "\u827A\u4EBA\u96BE\u5F97\u966A\u5BB6\u4EBA\u5403\u4E86\u987F\u5B89\u7A33\u7684\u5E74\u591C\u996D\u3002", effects: [{ kind: "artistStat", artistId: artist.id, stat: "happiness", delta: 4 }] }
  ], { artistId: artist.id, autoRole: "manager", autoChoiceId: "a" });
}
function buildSocialScandal(s, rng, artist) {
  const scale = dollarScale(s.date.year);
  const prCost = Math.round((2e3 + artist.fame * 45) * scale);
  const posts = ["\u6DF1\u591C\u8FDE\u53D1\u6570\u6761\u706B\u836F\u5473\u5341\u8DB3\u7684\u52A8\u6001\u53C8\u79D2\u5220\uFF0C\u88AB\u7F51\u53CB\u622A\u56FE\u75AF\u4F20", "\u5728\u8BC4\u8BBA\u533A\u4E0E\u9ED1\u7C89\u5BF9\u7EBF\u98D9\u810F\u8BDD\uFF0C\u968F\u540E\u6CE8\u9500\u8D26\u53F7", "\u8F6C\u53D1\u4E86\u4E00\u6761\u672A\u7ECF\u6838\u5B9E\u7684\u4E89\u8BAE\u8C23\u8A00\uFF0C\u4E00\u5C0F\u65F6\u540E\u624D\u5220\u9664", "\u53D1\u4E86\u6761\u9634\u9633\u602A\u6C14\u5185\u6DB5\u540C\u884C\u7684\u52A8\u6001\uFF0C\u88AB\u89E3\u8BFB\u4E3A\u516C\u5F00\u6495\u7834\u8138"];
  const what = rng.pick(posts);
  return mk(s, "social_scandal", "label", `\u{1F4F1} ${artist.name} \u793E\u4EA4\u5A92\u4F53\u53D1\u8A00\u7FFB\u8F66`, `${artist.name} ${what}\u3002\u622A\u56FE\u5728\u534A\u5C0F\u65F6\u5185\u51B2\u4E0A\u70ED\u641C\uFF0C\u54C1\u724C\u65B9\u4E0E\u7C89\u4E1D\u90FD\u5728\u7B49\u4E00\u4E2A\u56DE\u5E94\u3002`, [
    { id: "a", label: "\u7ACB\u523B\u5220\u5E16\u5E76\u8BDA\u6073\u9053\u6B49", hint: `${cashLabel(-prCost * 0.6)} \xB7 \u516C\u4F17\u53E3\u7891 -1\u3001\u8BDD\u9898\u5EA6 +6`, outcomeText: "\u9053\u6B49\u6765\u5F97\u591F\u5FEB\uFF0C\u8206\u8BBA\u6CA1\u6709\u7EE7\u7EED\u53D1\u9175\uFF0C\u4F46\u622A\u56FE\u5DF2\u7ECF\u5168\u7F51\u90FD\u662F\u4E86\u3002", effects: [{ kind: "cash", amount: -Math.round(prCost * 0.6) }, { kind: "reputation", artistId: artist.id, publicRep: -1, buzz: 6 }, { kind: "artistStat", artistId: artist.id, stat: "stress", delta: 2 }] },
    { id: "b", label: "\u786C\u521A\u7F51\u53CB\uFF1A\u201C\u771F\u5B9E\u7684\u6211\u5C31\u662F\u8FD9\u6837\u201D", hint: "\u516C\u4F17\u53E3\u7891 -4\u3001\u7C89\u5708\u53E3\u7891 +3\uFF08\u6B7B\u5FE0\u53EB\u597D\uFF09\u3001\u8BDD\u9898\u5EA6 +14", outcomeText: "\u6B7B\u5FE0\u7C89\u4E3A\u4F60\u7684\u771F\u6027\u60C5\u6B22\u547C\uFF0C\u8DEF\u4EBA\u5374\u89C9\u5F97\u201C\u800D\u5927\u724C\u3001\u6CA1\u7D20\u8D28\u201D\uFF0C\u53CC\u65B9\u5728\u8BC4\u8BBA\u533A\u6740\u6210\u4E00\u7247\u3002", effects: [{ kind: "reputation", artistId: artist.id, publicRep: -4, fandomRep: 3, buzz: 14 }, { kind: "artistStat", artistId: artist.id, stat: "stress", delta: 4 }] },
    { id: "c", label: "\u88C5\u6B7B\u51B7\u5904\u7406\uFF0C\u7B49\u4E0B\u4E00\u4E2A\u70ED\u641C", hint: "\u516C\u4F17\u53E3\u7891 -3\u3001\u7C89\u5708\u53E3\u7891 -1\u3001\u8BDD\u9898\u5EA6 +10\u3001\u538B\u529B +3", outcomeText: "\u6C89\u9ED8\u88AB\u5F53\u6210\u9ED8\u8BA4\uFF0C\u622A\u56FE\u5728\u5404\u8DEF\u8425\u9500\u53F7\u624B\u91CC\u4F20\u4E86\u597D\u51E0\u5929\u3002", effects: [{ kind: "reputation", artistId: artist.id, publicRep: -3, fandomRep: -1, buzz: 10 }, { kind: "artistStat", artistId: artist.id, stat: "stress", delta: 3 }] },
    { id: "d", label: "\u7529\u9505\u201C\u8D26\u53F7\u88AB\u76D7\u201D\uFF0C\u8BA9\u56E2\u961F\u80CC\u9505", hint: `${cashLabel(-prCost)} \xB7 \u516C\u4F17\u53E3\u7891 -2\u3001\u7C89\u5708\u53E3\u7891 -2\u3001\u8BDD\u9898\u5EA6 +9`, outcomeText: "\u6CA1\u4EBA\u76F8\u4FE1\u8D26\u53F7\u88AB\u76D7\uFF0C\u7C89\u4E1D\u5931\u671B\u7684\u662F\u4F60\u628A\u5927\u5BB6\u5F53\u50BB\u5B50\u3002", effects: [{ kind: "cash", amount: -prCost }, { kind: "reputation", artistId: artist.id, publicRep: -2, fandomRep: -2, buzz: 9 }] }
  ], { artistId: artist.id });
}
function buildTaxAudit(s, rng) {
  const scale = dollarScale(s.date.year);
  const base = Math.max(4e3, Math.round(Math.abs(s.label.cash) * 0.035 * scale + 3e3 * scale));
  return mk(s, "tax_audit", "label", "\u{1F9FE} \u7A0E\u52A1\u5C40\u4E0A\u95E8\u7A3D\u67E5", `\u7A0E\u52A1\u90E8\u95E8\u5BF9\u516C\u53F8\u7684\u8D26\u76EE\u5C55\u5F00\u4F8B\u884C\u7A3D\u67E5\uFF0C\u6307\u51FA\u53BB\u5E74\u6709\u51E0\u7B14\u5236\u4F5C\u4E0E\u5BA3\u4F20\u8D39\u7528\u7968\u636E\u4E0D\u5408\u89C4\uFF0C\u8981\u6C42\u8865\u7F34\u5E76\u5904\u7F5A\u6B3E $${base.toLocaleString()}\u3002`, [
    { id: "a", label: "\u8865\u7F34\u7A0E\u6B3E\u4E0E\u7F5A\u6B3E", hint: `${cashLabel(-base)} \xB7 \u65E0\u540E\u7EED\u5F71\u54CD`, outcomeText: "\u7834\u8D22\u6D88\u707E\uFF0C\u8D26\u76EE\u7406\u6E05\u540E\u7A0E\u52A1\u90E8\u95E8\u6CA1\u6709\u518D\u8FFD\u7A76\u3002", effects: [{ kind: "cash", amount: -base }] },
    { id: "b", label: `\u8BF7\u4F1A\u8BA1\u5E08\u4E8B\u52A1\u6240\u7533\u8BC9\uFF08${cashLabel(-Math.round(base * 0.45))}\uFF09`, hint: "\u6709\u4E00\u534A\u6982\u7387\u628A\u7F5A\u6B3E\u780D\u5230\u4E09\u6210\uFF0C\u4F46\u4E5F\u6709\u53EF\u80FD\u7EF4\u6301\u539F\u5224", outcomeText: rng.chance(0.5) ? "\u4F1A\u8BA1\u5E08\u6210\u529F\u636E\u7406\u529B\u4E89\uFF0C\u7F5A\u6B3E\u88AB\u5927\u5E45\u524A\u51CF\uFF01" : "\u7533\u8BC9\u5931\u8D25\uFF0C\u4E0D\u4EC5\u7167\u7F5A\uFF0C\u8FD8\u591A\u82B1\u4E86\u4E00\u7B14\u670D\u52A1\u8D39\u3002", effects: rng.chance(0.5) ? [{ kind: "cash", amount: -Math.round(base * 0.45) - Math.round(base * 0.3) }] : [{ kind: "cash", amount: -base - Math.round(base * 0.45) }] },
    { id: "c", label: "\u62D6\u7740\u4E0D\u4EA4\uFF0C\u80FD\u62D6\u4E00\u5929\u662F\u4E00\u5929", hint: "\u73B0\u91D1 +0\uFF0C\u4F46\u53EF\u80FD\u5F71\u54CD\u516C\u53F8\u58F0\u8A89\uFF1A\u516C\u4F17\u53E3\u7891\u901A\u9053\u4E0D\u9002\u7528\uFF1B\u516C\u53F8\u58F0\u671B -2", outcomeText: "\u7A0E\u52A1\u90E8\u95E8\u653E\u8BDD\u8981\u52A0\u91CD\u5904\u7F5A\uFF0C\u4E1A\u5185\u4E5F\u5F00\u59CB\u8BAE\u8BBA\u8FD9\u5BB6\u516C\u53F8\u7684\u8D22\u52A1\u4E0D\u89C4\u8303\u3002", effects: [{ kind: "cash", amount: 0 }, { kind: "worldMod", mod: { id: "tax_heat", name: "\u7A0E\u52A1\u7EA0\u7EB7", desc: "\u4E0E\u7A0E\u52A1\u5C40\u7684\u62C9\u952F\u6218\u8BA9\u5408\u4F5C\u65B9\u53D8\u5F97\u8C28\u614E\uFF08\u5BA3\u4F20\u6210\u672C +5%\uFF09", emoji: "\u{1F9FE}", weeksLeft: 10, totalWeeks: 10, effects: { promoCostMult: 1.05 } } }] }
  ]);
}
function applyWorldEvent(s, def) {
  const mod = {
    id: def.id,
    name: def.name,
    desc: def.desc,
    emoji: def.emoji,
    weeksLeft: def.weeks,
    totalWeeks: def.weeks,
    effects: def.effects
  };
  s.worldMods = s.worldMods.filter((m) => m.id !== def.id);
  s.worldMods.push(mod);
  news(s, `${def.emoji} \u884C\u4E1A\u52A8\u6001\uFF1A${def.name}`, "world", `${def.desc}\uFF08\u9884\u8BA1\u6301\u7EED ${def.weeks} \u5468\uFF09`, "world", def.emoji);
}
function triggerHistoryEvents(s) {
  const { year, week } = s.date;
  for (const ev of HISTORY_EVENTS) {
    if (ev.year !== year || ev.week !== week) continue;
    if (s.historyEvents.includes(ev.id)) continue;
    s.historyEvents.push(ev.id);
    if (ev.mod) {
      const mod = { ...ev.mod };
      s.worldMods = s.worldMods.filter((m) => m.id !== mod.id);
      s.worldMods.push(mod);
    }
    news(s, ev.title, "era", `${ev.text}${ev.mod ? `\uFF08\u6301\u7EED ${ev.mod.weeksLeft} \u5468\uFF09` : ""}`, "world", ev.mod?.emoji ?? "\u{1F4F0}");
  }
}
function triggerWeeklyEvents(s, rng) {
  const year = s.date.year;
  const scale = dollarScale(year);
  const absWeek = s.date.absWeek;
  triggerHistoryEvents(s);
  if (year === 2020 && s.date.week === 10 && !s.worldMods.some((m) => m.id === "pandemic")) {
    const def = WORLD_EVENTS.find((w) => w.id === "pandemic");
    applyWorldEvent(s, def);
  } else if (rng.chance(0.085) && s.worldMods.length < 3) {
    const pool = WORLD_EVENTS.filter((w) => year >= w.from && year <= (w.to ?? 9999) && !s.worldMods.some((m) => m.id === w.id));
    if (pool.length) applyWorldEvent(s, rng.pick(pool));
  }
  for (const artist of s.artists) {
    const mfg = artist.manufactured ?? 0;
    if (mfg >= 45 && !s.pendingEvents.some((e) => e.defId === "manufactured_expose" && e.artistId === artist.id)) {
      const rate = clamp((mfg - 35) / 100 * 0.11 * (artist.mediaPenaltyWeeks && artist.mediaPenaltyWeeks > 0 ? 0.4 : 1), 0.01, 0.22);
      if (rng.chance(rate)) {
        s.pendingEvents.push(buildExpose(s, rng, artist));
      }
    }
  }
  const candidates = [];
  const active = eligibleArtists(s);
  if (!active.length) {
    capPending(s);
    return;
  }
  const push = (weight, fn) => {
    if (weight > 0) candidates.push(() => rng.chance(Math.min(1, weight)) ? fn() : null);
  };
  const pickArtist = (filter) => {
    const list = active.filter(filter);
    return list.length ? rng.pick(list) : null;
  };
  let event = null;
  const pendingDefIds = new Set(s.pendingEvents.map((e) => `${e.defId}:${e.artistId}`));
  const can = (a, defId) => !pendingDefIds.has(`${defId}:${a.id}`) && !(a.cooldowns[defId] && absWeek - a.cooldowns[defId] < 20);
  if (!event) {
    const a = active.find((x) => hasCondition(x, "addiction") && can(x, "addiction_crisis") && !x.rehab && rng.chance(0.55));
    if (a) {
      a.cooldowns["addiction_crisis"] = absWeek;
      event = buildAddiction(s, rng, a);
    }
  }
  if (!event) {
    const a = active.find((x) => hasCondition(x, "vocal_damage") && can(x, "vocal_crisis") && !x.rehab && rng.chance(0.5));
    if (a) {
      a.cooldowns["vocal_crisis"] = absWeek;
      event = buildVocalCrisis(s, rng, a);
    }
  }
  if (!event && rng.chance(0.22)) {
    const a = pickArtist((x) => x.fame >= 48 && x.contract.endAbsWeek - absWeek > 40 && !x.rehab && (x.happiness < 54 || x.loyalty < 46 || x.reinvention?.phase === "backlash" || hasCondition(x, "depression")) && can(x, "buyout_request"));
    if (a) {
      a.cooldowns["buyout_request"] = absWeek;
      const yearsLeft = Math.max(0.5, (a.contract.endAbsWeek - absWeek) / 52);
      const typeMult = a.contract.type === "full360" ? 1.5 : a.contract.type === "recording" ? 1.2 : a.contract.type === "management" ? 0.7 : 0.45;
      const price = (a.fame * a.fame * 38 + a.diehardFans * 0.25 + a.fans * 0.03) * clamp(yearsLeft / 2.5, 0.3, 2.2) * typeMult * scale;
      event = buildBuyout(s, rng, a, Math.max(5e3 * scale, price));
    }
  }
  if (!event && rng.chance(0.16)) {
    const a = pickArtist((x) => !x.rehab && can(x, "dui_arrest") && (hasCondition(x, "alcohol") && rng.chance(0.38) || hasTrait(x, "party") && x.fame > 40 && x.buzz > 45 && rng.chance(0.18) || x.stress > 70 && x.fame > 35 && rng.chance(0.06)));
    if (a) {
      a.cooldowns["dui_arrest"] = absWeek;
      event = buildDui(s, rng, a);
    }
  }
  if (!event && rng.chance(0.06)) {
    const a = pickArtist((x) => !x.rehab && can(x, "jail_event") && (hasCondition(x, "addiction") || hasCondition(x, "alcohol") || hasTrait(x, "drama") && x.fame > 55 && x.buzz > 55) && (x.stress > 55 || x.fame > 65));
    if (a) {
      a.cooldowns["jail_event"] = absWeek;
      event = buildJail(s, rng, a);
    }
  }
  if (!event && rng.chance(0.62)) {
    const a = pickArtist((x) => !x.rehab);
    if (a) {
      const opts = [];
      if (a.kind === "band" && a.members.length > 1 && can(a, "band_fight") && ((a.chemistry ?? 80) < 78 || rng.chance(0.35))) opts.push(() => {
        a.cooldowns["band_fight"] = absWeek;
        return buildBandFight(s, rng, a);
      });
      if (can(a, "tabloid_scandal") && (a.fame > 22 || hasTrait(a, "drama"))) opts.push(() => {
        a.cooldowns["tabloid_scandal"] = absWeek;
        return buildTabloidScandal(s, rng, a);
      });
      if (can(a, "poach_offer") && a.fame > 38 && (a.loyalty < 68 || a.happiness < 62) && !hasTrait(a, "loyal")) opts.push(() => {
        a.cooldowns["poach_offer"] = absWeek;
        return buildPoach(s, rng, a);
      });
      if (can(a, "reality_offer") && year >= 1992 && a.fame > 25) opts.push(() => {
        a.cooldowns["reality_offer"] = absWeek;
        return buildRealityOffer(s, rng, a);
      });
      if (can(a, "charity_gig")) opts.push(() => {
        a.cooldowns["charity_gig"] = absWeek;
        return buildCharity(s, rng, a);
      });
      if (can(a, "inspiration_burst") && (a.creativity > 55 || hasCondition(a, "inspired"))) opts.push(() => {
        a.cooldowns["inspiration_burst"] = absWeek;
        return buildInspiration(s, rng, a);
      });
      if (can(a, "fan_moment") && (a.fans > 2e4 || rng.chance(0.4))) opts.push(() => {
        a.cooldowns["fan_moment"] = absWeek;
        return buildFanLetter(s, rng, a);
      });
      if (can(a, "copyright_lawsuit") && a.fame > 28 && rng.chance(0.35)) opts.push(() => {
        a.cooldowns["copyright_lawsuit"] = absWeek;
        return buildCopyright(s, rng, a);
      });
      if (can(a, "emotional_meltdown") && (a.stress > 82 || a.stress > 70 && hasTrait(a, "glassheart"))) opts.push(() => {
        a.cooldowns["emotional_meltdown"] = absWeek;
        return buildMeltdown(s, rng, a);
      });
      if (can(a, "holiday_tv") && (s.date.week >= 43 && s.date.week <= 50)) opts.push(() => {
        a.cooldowns["holiday_tv"] = absWeek;
        return buildHolidayShow(s, rng, a);
      });
      if (can(a, "social_scandal") && year >= 2009 && a.fame > 16 && (a.buzz ?? 0) > 28) opts.push(() => {
        a.cooldowns["social_scandal"] = absWeek;
        return buildSocialScandal(s, rng, a);
      });
      if (opts.length) {
        const weighted = [];
        for (const fn2 of opts) {
          weighted.push(fn2);
          if (fn2 === opts[0]) weighted.push(fn2);
        }
        const fn = rng.pick(weighted);
        event = fn();
      }
    }
  }
  if (!event && rng.chance(0.1) && !s.pendingEvents.some((e) => e.defId === "tax_audit")) {
    event = buildTaxAudit(s, rng);
  }
  if (event) s.pendingEvents.push(event);
  for (const al of s.alumni) {
    if (!al.mastersWithCompany || al.rerecordedAbsWeek) continue;
    if (al.fame >= 48 && (al.stats.writing >= 58 || al.traits.includes("genius")) && al.leftAbsWeek != null && absWeek - al.leftAbsWeek >= 26 && absWeek - al.leftAbsWeek <= 180) {
      if (rng.chance(0.05) && !s.pendingEvents.some((e) => e.defId === "rerecord_album" && e.artistId === al.id)) {
        s.pendingEvents.push(buildRerecord(s, rng, al));
      }
    }
  }
  capPending(s);
}
function capPending(s) {
  if (s.pendingEvents.length > 6) s.pendingEvents = s.pendingEvents.slice(-6);
}
function resolveEventChoice(s, eventId, choiceId, auto = false, autoByName) {
  const idx = s.pendingEvents.findIndex((e) => e.id === eventId);
  if (idx < 0) return { ok: false, error: "\u4E8B\u4EF6\u4E0D\u5B58\u5728\u6216\u5DF2\u5904\u7406" };
  const ev = s.pendingEvents[idx];
  const choice = ev.choices.find((c) => c.id === choiceId);
  if (!choice) return { ok: false, error: "\u65E0\u6548\u9009\u9879" };
  s.pendingEvents.splice(idx, 1);
  applyEffects(s, choice.effects, choice.outcomeText);
  const payload = choice.payload;
  if (payload?.jail) {
    const artist = ev.artistId ? findArtistById(s, ev.artistId) : void 0;
    if (artist) {
      artist.rehab = { conditionId: "", label: "\u5165\u72F1\u670D\u5211", kind: "jail", weeksLeft: payload.jail, totalWeeks: payload.jail, weeklyCost: 0, desc: "\u56E0\u5211\u4E8B\u6848\u4EF6\u5165\u72F1\u670D\u5211\uFF0C\u671F\u95F4\u65E0\u6CD5\u53C2\u4E0E\u4EFB\u4F55\u6F14\u827A\u6D3B\u52A8\u3002" };
      artist.policy = "recover";
      artist.stress = clamp(artist.stress + 15, 0, 100);
      artist.happiness = clamp(artist.happiness - 15, 0, 100);
      addFans(artist, 0.94, 0, 0);
    }
  }
  s.resolvedEvents.unshift({
    id: ev.id,
    defId: ev.defId,
    title: ev.title,
    outcomeTitle: ev.title,
    choiceLabel: choice.label,
    outcomeText: choice.outcomeText,
    resolvedAbsWeek: s.date.absWeek,
    resolvedYear: s.date.year,
    resolvedWeek: s.date.week,
    auto,
    autoBy: autoByName,
    category: ev.category,
    artistId: ev.artistId
  });
  if (s.resolvedEvents.length > 80) s.resolvedEvents.length = 80;
  news(s, `${auto ? "\u3010\u81EA\u52A8\u5904\u7406\u3011" : ""}${ev.title}`, "drama", `${choice.label} \u2014\u2014 ${choice.outcomeText}`, "player", "\u{1F4E8}");
  return { ok: true, outcomeText: choice.outcomeText };
}
function autoResolveEvents(s) {
  const keep = [];
  for (const ev of s.pendingEvents) {
    if (ev.autoRole && ev.autoChoiceId) {
      const st = s.staff.find((x) => x.role === ev.autoRole && x.enabled);
      const flagOk = roleEnabled(s, ev.autoRole);
      const choice = ev.choices.find((c) => c.id === ev.autoChoiceId);
      const cashCost = choice ? choice.effects.reduce((t, e) => t + (e.kind === "cash" && e.amount < 0 ? -e.amount : 0), 0) : 0;
      const allowSpend = flagOk && s.label.cash > cashCost * 3 + 5e3 * dollarScale(s.date.year);
      const addr = s.automation[`${ev.autoRole}AutoResolve`];
      if (st && flagOk) {
        if (ev.autoRole === "manager" && s.automation.managerEnabled) {
          if (cashCost <= 0 || allowSpend) {
            resolveEventChoice(s, ev.id, ev.autoChoiceId, true, st.name);
            continue;
          }
        } else if (ev.autoRole === "booking" && s.automation.bookingEnabled) {
          resolveEventChoice(s, ev.id, ev.autoChoiceId, true, st.name);
          continue;
        }
      }
    }
    keep.push(ev);
  }
  s.pendingEvents = keep;
}
var pendingCounter, WORLD_EVENTS, HISTORY_EVENTS;
var init_events = __esm({
  "src/game/events.ts"() {
    "use strict";
    init_rng();
    init_eras();
    init_conditions();
    init_artists();
    init_releases();
    init_roles();
    init_genres();
    init_global();
    pendingCounter = 0;
    WORLD_EVENTS = [
      { id: "recession", name: "\u7ECF\u6D4E\u8870\u9000", desc: "\u7ECF\u6D4E\u4E0B\u884C\uFF0C\u6D88\u8D39\u8005\u6536\u7D27\u94B1\u5305\uFF0C\u5531\u7247\u6574\u4F53\u9500\u91CF\u4E0B\u6ED1 6%\u3002", emoji: "\u{1F4C9}", weeks: 14, from: 1950, effects: { salesMult: 0.94 } },
      { id: "boom", name: "\u7ECF\u6D4E\u7E41\u8363", desc: "\u7ECF\u6D4E\u5F62\u52BF\u4E00\u7247\u5927\u597D\uFF0C\u5A31\u4E50\u6D88\u8D39\u5347\u6E29\uFF0C\u5531\u7247\u9500\u91CF\u6574\u4F53\u4E0A\u6DA8 5%\u3002", emoji: "\u{1F4C8}", weeks: 12, from: 1950, effects: { salesMult: 1.05 } },
      { id: "festival_boom", name: "\u97F3\u4E50\u8282\u70ED\u6F6E", desc: "\u5168\u7F8E\u5404\u5730\u97F3\u4E50\u8282\u624E\u5806\u5F00\u7968\uFF0C\u5DE1\u6F14\u4E0E\u73B0\u573A\u6D3B\u52A8\u70ED\u5EA6 +12%\u3002", emoji: "\u{1F3AA}", weeks: 10, from: 1968, effects: { tourMult: 1.12 } },
      { id: "vinyl_shortage", name: "\u9ED1\u80F6\u5DE5\u5382\u4EA7\u80FD\u7D27\u5F20", desc: "\u8BA2\u5355\u7206\u6EE1\u3001\u539F\u6750\u6599\u6DA8\u4EF7\uFF0C\u5B9E\u4F53\u5531\u7247\u5236\u9020\u6210\u672C +15%\u3002", emoji: "\u{1F3ED}", weeks: 10, from: 2010, effects: { tariffMult: 1.15 } },
      { id: "stream_payout_up", name: "\u6D41\u5A92\u4F53\u5206\u6210\u4E0A\u8C03", desc: "\u5E73\u53F0\u4E0E\u5531\u7247\u516C\u53F8\u91CD\u65B0\u8C08\u5224\uFF0C\u6D41\u5A92\u4F53\u64AD\u653E\u5206\u6210 +15%\u3002", emoji: "\u{1F4B0}", weeks: 18, from: 2013, effects: { streamPayoutMult: 1.15 } },
      { id: "tiktok_wave", name: "\u77ED\u89C6\u9891\u795E\u66F2\u6F6E", desc: "TikTok \u70ED\u6F6E\u5E2D\u5377\u5168\u7F8E\uFF0C\u77ED\u89C6\u9891\u8425\u9500\u6548\u679C +25%\u3002", emoji: "\u{1F30A}", weeks: 10, from: 2019, effects: { tiktokMult: 1.25 } },
      { id: "radio_shakeup", name: "\u7535\u53F0\u884C\u4E1A\u9707\u8361", desc: "\u7535\u53F0\u96C6\u56E2\u88C1\u5458\u91CD\u7EC4\uFF0C\u7535\u53F0\u63A8\u5E7F\u6548\u679C -12%\u3002", emoji: "\u{1F4E1}", weeks: 10, from: 1990, effects: { radioMult: 0.88 } },
      { id: "social_boom", name: "\u793E\u4EA4\u7F51\u7EDC\u70ED\u6F6E", desc: "\u5168\u6C11\u5237\u793E\u4EA4\u5E73\u53F0\uFF0C\u793E\u4EA4\u5A92\u4F53\u8425\u9500\u6548\u679C +20%\u3002", emoji: "\u{1F4F1}", weeks: 10, from: 2009, effects: { socialMult: 1.2 } },
      { id: "pandemic", name: "\u75AB\u60C5\u505C\u6446", desc: "\u5168\u7403\u75AB\u60C5\u7206\u53D1\uFF1A\u7EBF\u4E0B\u6F14\u51FA\u4E0E\u5DE1\u6F14\u8FD1\u4E4E\u505C\u6446\uFF08-75%\uFF09\uFF0C\u6D41\u5A92\u4F53\u6536\u542C\u4E0A\u6DA8 12%\uFF0C\u5B9E\u4F53\u5236\u9020\u4E0E\u7269\u6D41\u53D7\u963B\u3002", emoji: "\u{1F9A0}", weeks: 26, from: 2020, to: 2021, effects: { tourMult: 0.25, streamsMult: 1.12, tariffMult: 1.1 } },
      { id: "piracy_wave", name: "\u76D7\u7248\u6D6A\u6F6E", desc: "P2P \u4E0B\u8F7D\u8F6F\u4EF6\u8086\u8650\uFF0C\u5B9E\u4F53\u4E0E\u6570\u5B57\u9500\u91CF\u53D7\u5230\u51B2\u51FB\uFF08\u6570\u5B57 -12%\u3001\u5B9E\u4F53 -6%\uFF09\u3002", emoji: "\u{1F4BE}", weeks: 20, from: 1999, to: 2008, effects: { digitalMult: 0.88, physicalMult: 0.94 } },
      { id: "award_season", name: "\u9881\u5956\u5B63\u70ED\u6F6E", desc: "\u5404\u5927\u5956\u9879\u63D0\u540D\u516C\u5E03\uFF0C\u4E50\u575B\u5173\u6CE8\u5EA6\u6574\u4F53\u4E0A\u5347\u3002", emoji: "\u{1F3C6}", weeks: 6, from: 1959, effects: { tvMult: 1.1 } }
    ];
    HISTORY_EVENTS = [
      {
        id: "disco_demolition",
        year: 1979,
        week: 30,
        title: "\u{1F525} \u8FEA\u65AF\u79D1\u62B5\u5236\u591C\uFF1A\u4F53\u80B2\u573A\u711A\u70E7\u5531\u7247",
        text: "\u829D\u52A0\u54E5\u7684\u4E00\u573A\u201C\u8FEA\u65AF\u79D1\u7EC8\u7ED3\u4E4B\u591C\u201D\u6D3B\u52A8\u6F14\u53D8\u6210\u9A9A\u4E71\uFF0C\u6570\u4E07\u5F20\u8FEA\u65AF\u79D1\u5531\u7247\u88AB\u5F53\u4F17\u9500\u6BC1\uFF0C\u7535\u53F0\u7EB7\u7EB7\u51CF\u5C11\u8FEA\u65AF\u79D1\u64AD\u653E\u2014\u2014\u53CD\u8FEA\u65AF\u79D1\u6D6A\u6F6E\u5C06\u6301\u7EED\u7EA6 20 \u5468\u3002",
        mod: { id: "disco_backlash", name: "\u8FEA\u65AF\u79D1\u62B5\u5236\u6F6E", desc: "\u53CD\u8FEA\u65AF\u79D1\u6D6A\u6F6E\u5E2D\u5377\u7535\u53F0\u4E0E\u5531\u7247\u5E97\uFF1A\u8FEA\u65AF\u79D1\u6D41\u6D3E\u9500\u91CF\u4E0E\u70ED\u5EA6 -25%\u3002", emoji: "\u{1F525}", weeksLeft: 20, totalWeeks: 20, effects: { genreMult: { disco: 0.75 } } }
      },
      {
        id: "mtv_launch",
        year: 1981,
        week: 31,
        title: "\u{1F4FA} MTV \u6B63\u5F0F\u5F00\u64AD\uFF1A\u97F3\u4E50\u5F55\u5F71\u5E26\u65F6\u4EE3\u6765\u4E34",
        text: "\u201CVideo Killed the Radio Star\u201D \u5F00\u542F\u4E86 24 \u5C0F\u65F6\u97F3\u4E50\u7535\u89C6\u65F6\u4EE3\u2014\u2014MV \u6210\u4E3A\u8D85\u7EA7\u5BA3\u4F20\u6B66\u5668\uFF08\u97F3\u4E50\u5F55\u5F71\u5E26\u76F8\u5173\u6295\u653E\u6548\u679C +15%\uFF0C\u6301\u7EED\u4E24\u5E74\uFF09\u3002",
        mod: { id: "mtv_era", name: "MTV \u65F6\u4EE3", desc: "\u97F3\u4E50\u5F55\u5F71\u5E26\u8F6E\u64AD\u8BA9 MV \u6295\u653E\u6548\u679C +15%\u3002", emoji: "\u{1F4FA}", weeksLeft: 104, totalWeeks: 104, effects: { mvMult: 1.15 } }
      },
      {
        id: "live_aid",
        year: 1985,
        week: 28,
        title: "\u{1F30D} Live Aid \u4E16\u7EAA\u4E49\u6F14\uFF1A\u5168\u7403\u6447\u6EDA\u4E3A\u9965\u8352\u52DF\u6350",
        text: "\u6A2A\u8DE8\u5927\u897F\u6D0B\u7684\u6148\u5584\u4E49\u6F14\u9707\u64BC\u4E16\u754C\uFF0C\u53C2\u4E0E\u827A\u4EBA\u516C\u4F17\u53E3\u7891\u4E0E\u5F62\u8C61\u5927\u6DA8\uFF0C\u7535\u89C6\u4E0E\u516C\u76CA\u6F14\u51FA\u6210\u4E3A\u7126\u70B9\uFF08\u7535\u89C6\u5E7F\u544A\u4E0E\u821E\u53F0\u6295\u653E\u5173\u6CE8\u5EA6 +10%\uFF0C\u6301\u7EED 12 \u5468\uFF09\u3002",
        mod: { id: "live_aid_glow", name: "Live Aid \u516C\u76CA\u70ED\u6F6E", desc: "\u6148\u5584\u4E0E\u7535\u89C6\u821E\u53F0\u66F4\u53D7\u5173\u6CE8\uFF1A\u7535\u89C6\u6295\u653E\u6548\u679C +10%\u3002", emoji: "\u{1F30D}", weeksLeft: 12, totalWeeks: 12, effects: { tvMult: 1.1 } }
      },
      {
        id: "napster",
        year: 1999,
        week: 22,
        title: "\u{1F4BE} Napster \u4E0A\u7EBF\uFF1AP2P \u76D7\u7248\u6D6A\u6F6E\u6765\u88AD",
        text: "\u514D\u8D39\u7684\u6587\u4EF6\u5171\u4EAB\u8F6F\u4EF6\u5E2D\u5377\u5927\u5B66\u6821\u56ED\uFF0C\u5B9E\u4F53\u4E0E\u6570\u5B57\u9500\u91CF\u53D7\u5230\u51B2\u51FB\uFF08\u6570\u5B57 -12%\u3001\u5B9E\u4F53 -6%\uFF0C\u6301\u7EED 20 \u5468\uFF09\uFF0C\u4F46\u97F3\u4E50\u7684\u4F20\u64AD\u901F\u5EA6\u524D\u6240\u672A\u6709\u3002",
        mod: { id: "piracy_wave", name: "\u76D7\u7248\u6D6A\u6F6E", desc: "P2P \u4E0B\u8F7D\u8F6F\u4EF6\u8086\u8650\uFF0C\u5B9E\u4F53\u4E0E\u6570\u5B57\u9500\u91CF\u53D7\u5230\u51B2\u51FB\uFF08\u6570\u5B57 -12%\u3001\u5B9E\u4F53 -6%\uFF09\u3002", emoji: "\u{1F4BE}", weeksLeft: 20, totalWeeks: 20, effects: { digitalMult: 0.88, physicalMult: 0.94 } }
      },
      {
        id: "itunes_store",
        year: 2003,
        week: 17,
        title: "\u{1F3B5} iTunes Music Store \u4E0A\u7EBF\uFF1A99 \u7F8E\u5206\u5355\u66F2\u65F6\u4EE3\u5F00\u542F",
        text: "\u82F9\u679C\u63A8\u51FA\u5355\u66F2\u6309\u9996\u4ED8\u8D39\u4E0B\u8F7D\uFF0C\u5408\u6CD5\u6570\u5B57\u97F3\u4E50\u5E02\u573A\u6B63\u5F0F\u8D77\u822A\uFF08\u6570\u5B57\u6E20\u9053\u9500\u91CF +8%\uFF0C\u6301\u7EED 26 \u5468\uFF09\u3002",
        mod: { id: "itunes_boom", name: "iTunes \u6570\u5B57\u70ED\u6F6E", desc: "99 \u7F8E\u5206\u5355\u66F2\u5F15\u7206\u6570\u5B57\u4E0B\u8F7D\uFF1A\u6570\u5B57\u9500\u91CF +8%\u3002", emoji: "\u{1F3B5}", weeksLeft: 26, totalWeeks: 26, effects: { digitalMult: 1.08 } }
      },
      {
        id: "youtube_launch",
        year: 2005,
        week: 8,
        title: "\u25B6\uFE0F YouTube \u4E0A\u7EBF\uFF1A\u6BCF\u4E2A\u4EBA\u90FD\u80FD\u6210\u4E3A\u89C6\u9891\u660E\u661F",
        text: "\u7F51\u7EDC\u89C6\u9891\u5E73\u53F0\u6084\u7136\u4E0A\u7EBF\u3002\u6CA1\u4EBA\u80FD\u9884\u6599\u5230\uFF0C\u5B83\u5C06\u5728\u51E0\u5E74\u540E\u5F7B\u5E95\u6539\u5199\u97F3\u4E50\u4F20\u64AD\u3001MV \u4E0E\u9020\u661F\u65B9\u5F0F\u2014\u20142013 \u5E74\u8D77\u6D41\u5A92\u4F53\u4E0E YouTube \u89C6\u9891\u64AD\u653E\u5C06\u6B63\u5F0F\u8BA1\u5165 Hot 100\u3002"
      },
      {
        id: "spotify_us",
        year: 2011,
        week: 29,
        title: "\u{1F7E2} Spotify \u6B63\u5F0F\u767B\u9646\u7F8E\u56FD\uFF1A\u6D41\u5A92\u4F53\u65F6\u4EE3\u52A0\u901F",
        text: "\u6309\u9700\u6D41\u5A92\u4F53\u5E73\u53F0\u8FDB\u5165\u7F8E\u56FD\u5E02\u573A\uFF0C\u97F3\u4E50\u6D88\u8D39\u6B63\u4ECE\u201C\u62E5\u6709\u201D\u8F6C\u5411\u201C\u6536\u542C\u201D\uFF08\u6D41\u5A92\u4F53\u64AD\u653E +8%\uFF0C\u6301\u7EED 26 \u5468\uFF1B2013 \u5E74\u8D77\u6D41\u5A92\u4F53\u5C06\u6B63\u5F0F\u8BA1\u5165 Hot 100\uFF09\u3002",
        mod: { id: "streaming_accel", name: "\u6D41\u5A92\u4F53\u52A0\u901F\u666E\u53CA", desc: "\u6D41\u5A92\u4F53\u5E73\u53F0\u52A0\u901F\u88AB\u5927\u4F17\u63A5\u53D7\uFF1A\u6D41\u5A92\u4F53\u64AD\u653E +8%\u3002", emoji: "\u{1F7E2}", weeksLeft: 26, totalWeeks: 26, effects: { streamsMult: 1.08 } }
      },
      {
        id: "tiktok_merge",
        year: 2018,
        week: 31,
        title: "\u{1F3B5} TikTok \u5E2D\u5377\u5168\u7F8E\uFF1A\u77ED\u89C6\u9891\u9020\u661F\u65F6\u4EE3",
        text: "\u77ED\u89C6\u9891\u5E94\u7528 TikTok \u5728\u5408\u5E76 Musical.ly \u540E\u7206\u53D1\u5F0F\u589E\u957F\uFF0C15 \u79D2\u7684\u526F\u6B4C\u7247\u6BB5\u5F00\u59CB\u51B3\u5B9A\u4EC0\u4E48\u6B4C\u80FD\u7EA2\uFF08TikTok \u8425\u9500\u6548\u679C +15%\uFF09\u3002",
        mod: { id: "tiktok_era", name: "TikTok \u70ED\u6F6E", desc: "\u77ED\u89C6\u9891\u8425\u9500\u6548\u679C +15%\u3002", emoji: "\u{1F3B5}", weeksLeft: 78, totalWeeks: 78, effects: { tiktokMult: 1.15 } }
      }
    ];
  }
});

// src/game/sim.ts
init_rng();
init_eras();
init_genres();
init_content();
init_artists();
init_conditions();
init_projects();

// src/game/charts.ts
init_rng();
init_eras();
init_genres();
init_artists();
init_releases();

// src/game/chartfill.ts
init_rng();
init_names();
init_eras();
init_genres();
var FILLER_LABELS = ["Cobalt Records", "Halcyon Music", "Aurora Sound", "Bluebird Records", "Northstar Entertainment", "Empire Sound", "Sunset Records", "Atlas Music", "Riverside Tapes", "Mercury Lane", "Liberty Groove", "Copperline Music"];
var FILLER_GENRES = ["pop", "rock", "rnb", "hiphop", "country", "folk", "soul", "funk", "disco", "punk", "metal", "edm", "synthpop", "grunge", "reggae", "latin", "jazz", "blues", "gospel", "classical", "swing", "rockabilly", "altrock", "indie", "emo", "bluegrass", "americana", "smoothjazz", "house", "kpop", "jpop", "reggaeton", "citypop", "trap"];
function buildPool(seed, kind, count) {
  const rng = makeRng(seed);
  const used = /* @__PURE__ */ new Set();
  const out = [];
  for (let i = 0; i < count; i++) {
    const zh = rng.chance(0.28);
    const lang = zh ? "zh" : "en";
    const genre = rng.pick(FILLER_GENRES);
    const artist = rng.chance(0.45) ? genBandName(rng, lang) : genPersonName(rng, lang, "any");
    let title = genSongTitle(rng, { used, lang, genre });
    if (kind === "album") title = `${title}${rng.pick(["", "", " (Deluxe)", " \u2014 The Album", " LP"])}`;
    const cover = { palette: rng.int(0, 15), pattern: rng.int(0, 11), font: rng.int(0, 3), shape: rng.int(0, 3) };
    out.push({ id: `fl_${kind === "single" ? "s" : "a"}_${i}`, title, artist, labelName: rng.pick(FILLER_LABELS), genre, cover });
  }
  return out;
}
var poolSingles = null;
var poolAlbums = null;
function hash014(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 13;
  h = Math.imul(h, 1540483477);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
function fillChartRows(s, realRows, kind, totalRows, prevRows) {
  if (realRows.length >= totalRows) return realRows;
  const pool = kind === "single" ? poolSingles ??= buildPool(91001, "single", 360) : poolAlbums ??= buildPool(92002, "album", 460);
  const prev = /* @__PURE__ */ new Map();
  for (const r of prevRows ?? []) prev.set(r.id, r);
  const used = new Set(realRows.map((r) => r.id));
  const need = totalRows - realRows.length;
  const absWeek = s.date.absWeek;
  const offset = ((absWeek * 7 + (kind === "album" ? 61 : 0)) % pool.length + pool.length) % pool.length;
  const lastRealPts = realRows.length ? realRows[realRows.length - 1].points : Math.max(400, refsFor(s.date.year).sales * 0.22 * (kind === "album" ? 1.5 : 1));
  let prevPts = Math.max(2, lastRealPts * 0.86);
  const out = realRows.slice();
  let pos = out.length + 1;
  let scanned = 0;
  for (let k = 0; k < need; k++) {
    let item;
    while (scanned < pool.length) {
      const cand = pool[(offset + scanned) % pool.length];
      scanned++;
      if (!used.has(cand.id) && genreAvailable(cand.genre, s.date.year)) {
        item = cand;
        break;
      }
    }
    if (!item) break;
    used.add(item.id);
    const h = hash014(`${item.id}:${absWeek}`);
    let pts = prevPts * (0.952 - h * 0.04);
    pts = Math.min(pts, prevPts * 0.985);
    pts = Math.max(pts, 1 + (totalRows - pos) * 0.05);
    prevPts = pts;
    const p = prev.get(item.id);
    const lastPos = p ? p.pos : null;
    const peak = p ? Math.min(p.peak, pos) : pos;
    const weeks = p ? p.weeks + 1 : 1;
    out.push({
      pos,
      id: item.id,
      title: item.title,
      artist: item.artist,
      labelId: "FILLER",
      labelName: item.labelName,
      genre: item.genre,
      isPlayer: false,
      points: Math.round(pts * 10) / 10,
      lastPos,
      peak,
      weeks,
      cover: item.cover
    });
    pos++;
  }
  return out;
}

// src/game/charts.ts
init_projects();

// src/game/rivals.ts
init_rng();
init_genres();
init_eras();
init_season();
init_avatar();
init_names();
init_releases();
var LABEL_SEEDS = [
  { id: "crown", name: "\u7687\u51A0\u5531\u7247 Crown Records", short: "\u7687\u51A0\u5531\u7247", color: "#c9a23a", bio: "\u7EBD\u7EA6\u8001\u724C\u4E3B\u6D41\u5927\u5382\uFF0C\u624B\u63E1\u4E00\u5806\u6D41\u884C\u4E0E\u6210\u4EBA\u6292\u60C5\u5DE8\u661F\uFF0C\u8D22\u5927\u6C14\u7C97\u3002", genres: ["pop", "rnb", "soul", "synthpop", "jazz"], prestige: 72 },
  { id: "bluebird", name: "\u84DD\u9E1F\u97F3\u4E50 Bluebird Music", short: "\u84DD\u9E1F\u97F3\u4E50", color: "#3b6fb0", bio: "\u7EB3\u4EC0\u7EF4\u5C14\u4E61\u6751\u5DE8\u5934\uFF0C\u4E5F\u505A\u6C11\u8C23\u4E0E\u521B\u4F5C\u6B4C\u624B\uFF0C\u57FA\u672C\u76D8\u7A33\u5982\u78D0\u77F3\u3002", genres: ["country", "folk", "rock"], prestige: 62 },
  { id: "vanguard", name: "\u5148\u950B\u4E4B\u58F0 Vanguard Sound", short: "\u5148\u950B\u4E4B\u58F0", color: "#7a4a9e", bio: "\u6D1B\u6749\u77F6\u6447\u6EDA\u4E0E\u53E6\u7C7B\u97F3\u4E50\u5723\u5730\uFF0C\u4E50\u8BC4\u4EBA\u7684\u5BA0\u513F\u3002", genres: ["rock", "metal", "punk", "grunge", "synthpop"], prestige: 60 },
  { id: "starlight", name: "\u661F\u5149\u5A31\u4E50 Starlight Entertainment", short: "\u661F\u5149\u5A31\u4E50", color: "#d6538f", bio: "\u9752\u5C11\u5E74\u5076\u50CF\u4E0E\u821E\u66F2\u5236\u9020\u673A\uFF0C\u7535\u89C6\u4E0E\u7535\u53F0\u8D44\u6E90\u65E0\u4EBA\u80FD\u654C\u3002", genres: ["pop", "disco", "synthpop", "edm", "rnb"], prestige: 68 },
  { id: "orbit", name: "\u8F68\u9053\u5531\u7247 Orbit Records", short: "\u8F68\u9053\u5531\u7247", color: "#2f8f7a", bio: "\u4ECE\u5E95\u7279\u5F8B\u4E0E\u829D\u52A0\u54E5\u5730\u4E0B\u8D70\u51FA\u7684\u563B\u54C8/R&B \u5E1D\u56FD\u3002", genres: ["hiphop", "rnb", "funk", "soul"], prestige: 64 },
  { id: "velvet", name: "\u4E1D\u7ED2\u94C1\u9524 Velvet Hammer", short: "\u4E1D\u7ED2\u94C1\u9524", color: "#8a3b2e", bio: "\u786C\u6447\u6EDA\u4E0E\u91CD\u91D1\u5C5E\u7684\u94C1\u8840\u5382\u724C\uFF0C\u5DE1\u6F14\u7968\u623F\u60CA\u4EBA\u3002", genres: ["metal", "rock", "punk"], prestige: 52 },
  { id: "monarch", name: "\u541B\u4E3B\u96C6\u56E2 Monarch Group", short: "\u541B\u4E3B\u96C6\u56E2", color: "#4d5b8a", bio: "\u6A2A\u8DE8\u591A\u5382\u724C\u7684\u56FD\u9645\u5A31\u4E50\u5DE8\u5934\uFF0C\u4EC0\u4E48\u706B\u505A\u4EC0\u4E48\u3002", genres: ["pop", "latin", "edm", "hiphop", "rock"], prestige: 74 },
  { id: "tidalwave", name: "\u6F6E\u6C50\u97F3\u4E50 Tidal Wave", short: "\u6F6E\u6C50\u97F3\u4E50", color: "#d6832c", bio: "\u8FC8\u963F\u5BC6\u8D77\u5BB6\u7684\u62C9\u4E01\u3001\u96F7\u9B3C\u4E0E\u821E\u66F2\u4E13\u5BB6\u3002", genres: ["latin", "reggae", "disco", "funk", "edm"], prestige: 50 }
];
var TIER_STRENGTH = {
  0: [0.3, 0.52],
  1: [0.46, 0.72],
  2: [0.64, 0.9],
  3: [0.82, 1.1]
};
function findRivalRelease(s, kind, id) {
  const arr = kind === "single" ? s.rivals.activeSingles : s.rivals.activeAlbums;
  return arr.find((r) => r.id === id);
}
function rivalArtistName(s, id) {
  return s.rivals.artists.find((a) => a.id === id)?.name ?? "Various Artists";
}
function rivalLabelOf(s, labelId) {
  return s.rivals.labels.find((l) => l.id === labelId);
}
function makeRivalArtist(s, rng, label, labelSeedGenres, year = s.date.year) {
  const used = /* @__PURE__ */ new Set([...s.rivals.artists.map((a) => a.name), ...s.artists.map((a) => a.name), ...s.alumni.map((a) => a.name)]);
  let name = "";
  const lang = rng.chance(0.9) ? "en" : "zh";
  for (let i = 0; i < 25; i++) {
    const n = genArtistName(rng, lang);
    if (!used.has(n)) {
      name = n;
      break;
    }
  }
  if (!name) name = `${genPersonName(rng, "en")} ${rng.int(2, 99)}`;
  const genre = rng.weighted(labelSeedGenres.map((g) => ({ value: g, weight: 1 })));
  const tier = rng.weighted([
    { value: 0, weight: 42 - label.prestige * 0.25 },
    { value: 1, weight: 28 },
    { value: 2, weight: 20 + label.prestige * 0.12 },
    { value: 3, weight: 4 + label.prestige * 0.13 }
  ]);
  const artist = {
    id: `ra${s.seq++}`,
    name,
    labelId: label.id,
    genre,
    tier,
    debutYear: year,
    look: randomLook(rng),
    hits: 0
  };
  s.rivals.artists.push(artist);
  return artist;
}
var HOLIDAY_TITLES = ["Christmas Without You", "All I Want for Christmas Is You", "Mistletoe Kiss", "December Lights", "Snowfall in New York", "Under the Mistletoe", "The Coziest Christmas", "Holiday Heartbeat", "Sleigh Ride Home", "Wrapped in Ribbon", "Winter Wonderland Night", "Home for Christmas", "Silver Bells & You", "Eggnog & Heartbreak", "Santa Tell Me", "Rockin' Around the Tree"];
function genHolidayTitle(rng, used) {
  const free = HOLIDAY_TITLES.filter((t) => !used.has(t));
  const base = free.length ? rng.pick(free) : `Christmas ${genPersonName(rng, "en")}`;
  used.add(base);
  return base;
}
function makeRivalRelease(s, rng, kind, opts = {}) {
  const labels = s.rivals.labels;
  const label = opts.labelId ? labels.find((l) => l.id === opts.labelId) ?? rng.pick(labels) : rng.weighted(labels.map((l) => ({ value: l, weight: 0.7 + l.prestige / 60 })));
  const seed = LABEL_SEEDS.find((x) => x.id === label.id);
  const labelGenres = seed?.genres ?? ["pop"];
  const fitArtists = s.rivals.artists.filter((a) => a.labelId === label.id);
  let artist;
  if (fitArtists.length && rng.chance(0.62)) artist = rng.pick(fitArtists);
  else if (!opts.holiday && (s.rivals.artists.length < 70 || rng.chance(0.25))) artist = makeRivalArtist(s, rng, label, labelGenres, s.date.year);
  else artist = fitArtists.length ? rng.pick(fitArtists) : makeRivalArtist(s, rng, label, labelGenres, s.date.year);
  const used = /* @__PURE__ */ new Set([...s.rivals.activeSingles.map((r) => r.title), ...s.rivals.activeAlbums.map((r) => r.title), ...s.releases.map((r) => r.title)]);
  const lang = "en";
  let title = "";
  if (opts.holiday) title = genHolidayTitle(rng, used);
  else if (kind === "single") title = genSongTitle(rng, { used, lang, genre: artist.genre });
  else title = genAlbumTitle(rng, { used, lang, artistName: artist.name });
  const gf = genreFit(artist.genre, s.date.year);
  const [lo, hi] = TIER_STRENGTH[artist.tier];
  let strength = rng.range(lo, hi) * (0.86 + 0.14 * gf) * (0.92 + label.prestige / 380);
  if (kind === "album") strength *= 0.9;
  if (opts.holidayClassic) strength = rng.range(0.88, 1.08);
  strength = clamp(strength, 0.24, 1.2);
  const peakWeek = kind === "album" ? rng.int(0, 3) : rng.int(1, 6);
  const hot = strength > 0.78;
  const decayTau = hot ? rng.range(5.5, 11) : rng.range(2.6, 6.2);
  const accent = clamp(acclaimBase(artist.genre) + rng.range(-13, 15) + (artist.tier === 0 ? 5 : 0) - (hot ? 2 : 0), 38, 96);
  const year = s.date.year;
  const refScale = refPointScale(year);
  const rel = {
    id: `rr${s.seq++}`,
    kind,
    title,
    artistId: artist.id,
    genre: artist.genre,
    labelId: label.id,
    releaseAbsWeek: s.date.absWeek - (opts.age ?? 0),
    releaseYear: year,
    age: opts.age ?? 0,
    peakWeek,
    decayTau,
    strength,
    noise: 1,
    skew: {
      sales: rng.range(0.65, 1.5),
      airplay: rng.range(0.7, 1.5),
      streams: rng.range(0.65, 1.7),
      video: rng.range(0.55, 1.9) * (artist.genre === "pop" || artist.genre === "hiphop" || artist.genre === "latin" ? 1.15 : 1),
      jukebox: rng.range(0.8, 1.3)
    },
    stamina: rng.range(0.8, 1.2),
    lastPos: null,
    peak: null,
    weeksOnChart: 0,
    points: 0,
    totalPoints: 0,
    everNo1: false,
    ended: false,
    cover: randomCover(rng),
    acclaim: Math.round(accent),
    run: [],
    weeksAtNo1: 0,
    isHoliday: !!opts.holiday
  };
  return rel;
}
function acclaimBase(genre) {
  const map = { jazz: 80, folk: 76, grunge: 75, rock: 73, punk: 73, soul: 73, synthpop: 72, rnb: 70, country: 68, reggae: 67, funk: 69, latin: 66, hiphop: 68, metal: 66, pop: 63, disco: 61, edm: 60 };
  return map[genre] ?? 66;
}
function shapeOf(r) {
  const g = 0.42 + 0.58 * Math.min(1, (r.age + 1) / (r.peakWeek + 1));
  const d = Math.exp(-Math.max(0, r.age - r.peakWeek) / r.decayTau);
  return g * d;
}
function holidayShapeOf(week) {
  const season = holidaySeasonStrengthFor(week);
  if (season < 0.035) return 0;
  return Math.pow(season, 0.92) * (week >= 51 ? 1 : 0.95);
}
function computeRivalPoints(r, year, week, refScale) {
  const gf = genreFitLabel(r.genre, year) * (0.8 + 0.2 * genreFit(r.genre, year));
  if (r.isHoliday) {
    const hs = holidayShapeOf(week);
    if (hs <= 0) return 0;
    return refScale * 0.44 * r.strength * hs * (0.9 + 0.1 * r.noise) * (0.86 + 0.14 * genreFit(r.genre, year));
  }
  return refScale * r.strength * shapeOf(r) * r.noise * (0.86 + 0.14 * genreFit(r.genre, year));
}
function initRivals(s, rng) {
  s.rivals.labels = LABEL_SEEDS.map((l) => ({ id: l.id, name: l.name, short: l.short, color: l.color, prestige: l.prestige, albumsWon: 0, bio: l.bio }));
  s.rivals.artists = [];
  s.rivals.activeSingles = [];
  s.rivals.activeAlbums = [];
  for (const label of s.rivals.labels) {
    const seed = LABEL_SEEDS.find((x) => x.id === label.id);
    const n = 5 + rng.int(0, 2);
    for (let i = 0; i < n; i++) makeRivalArtist(s, rng, label, seed.genres, s.date.year - rng.int(0, 8));
  }
  for (let i = 0; i < 68; i++) {
    const rel = makeRivalRelease(s, rng, "single", { age: rng.int(0, 15) });
    rel.noise = rng.range(0.93, 1.07);
    s.rivals.activeSingles.push(rel);
  }
  for (let i = 0; i < 42; i++) {
    const rel = makeRivalRelease(s, rng, "album", { age: rng.int(0, 22) });
    rel.noise = rng.range(0.93, 1.07);
    s.rivals.activeAlbums.push(rel);
  }
  for (let i = 0; i < 4; i++) {
    const rel = makeRivalRelease(s, rng, "single", { holiday: true, holidayClassic: true, age: rng.int(20, 200) });
    s.rivals.activeSingles.push(rel);
  }
  for (let i = 0; i < 2; i++) {
    const rel = makeRivalRelease(s, rng, "album", { holiday: true, holidayClassic: true, age: rng.int(20, 200) });
    s.rivals.activeAlbums.push(rel);
  }
}
function refreshRivals(s, rng) {
  const year = s.date.year;
  const week = s.date.week;
  const refScale = refPointScale(year);
  const labelPrestige = (labelId) => s.rivals.labels.find((l) => l.id === labelId)?.prestige ?? 55;
  const singleUsed = new Set(s.rivals.activeSingles.map((r) => r.title));
  const albumUsed = new Set(s.rivals.activeAlbums.map((r) => r.title));
  for (const r of s.rivals.activeSingles) {
    if (r.ended) {
      r.points = 0;
      continue;
    }
    r.noise = clamp(r.noise * 0.72 + rng.range(0.9, 1.1) * 0.28, 0.82, 1.18);
    if (!r.isHoliday) {
      r.points = computeRivalPoints(r, year, week, refScale * (0.94 + labelPrestige(r.labelId) / 600) * 0.78);
    } else {
      r.points = refScale * 0.4 * r.strength * holidayShapeOf(week) * (0.9 + 0.1 * r.noise) * (0.86 + 0.14 * genreFit(r.genre, year));
    }
  }
  for (const r of s.rivals.activeAlbums) {
    if (r.ended) {
      r.points = 8;
      continue;
    }
    r.noise = clamp(r.noise * 0.72 + rng.range(0.9, 609 / 540) * 0.28, 0.82, 1.18);
    if (!r.isHoliday) {
      r.points = computeRivalPoints(r, year, week, refScale * (0.94 + labelPrestige(r.labelId) / 600) * 0.8);
    } else {
      r.points = refScale * 0.42 * r.strength * holidayShapeOf(week) * (0.9 + 0.1 * r.noise) * (0.86 + 0.14 * genreFit(r.genre, year));
    }
  }
  const pruneList = (arr, targetActive, kind) => {
    for (const r of arr) {
      if (r.ended) continue;
      if (r.isHoliday) {
        if (r.age > 400) r.ended = false;
        continue;
      }
      if (r.age >= r.peakWeek + r.decayTau * 4.6 + 2) {
        r.ended = true;
        r.points = 0;
      }
    }
    const ended = arr.filter((r) => r.ended && !r.isHoliday);
    if (ended.length > 80) {
      ended.sort((a, b) => a.releaseAbsWeek - b.releaseAbsWeek);
      const remove = new Set(ended.slice(0, ended.length - 80).map((r) => r.id));
      for (let i = arr.length - 1; i >= 0; i--) if (remove.has(arr[i].id)) arr.splice(i, 1);
    }
  };
  pruneList(s.rivals.activeSingles, 86, "single");
  pruneList(s.rivals.activeAlbums, 48, "album");
  const activeSingles = () => s.rivals.activeSingles.filter((r) => !r.ended).length;
  const activeAlbums = () => s.rivals.activeAlbums.filter((r) => !r.ended).length;
  const targetSingles = year >= 2020 ? 92 : 86;
  const targetAlbums = year >= 2020 ? 52 : 46;
  let newSingles = [];
  let guard = 0;
  while (activeSingles() < targetSingles && guard++ < 14) {
    const rel = makeRivalRelease(s, rng, "single");
    rel.age = 0;
    rel.noise = rng.range(0.95, 1.05);
    rel.points = computeRivalPoints(rel, year, week, refScale * (0.94 + labelPrestige(rel.labelId) / 600) * 0.78);
    s.rivals.activeSingles.push(rel);
    newSingles.push(rel);
  }
  guard = 4;
  while (activeAlbums() < targetAlbums - 2 && guard-- > 4) {
    const rel = makeRivalRelease(s, rng, "album");
    rel.age = 0;
    rel.noise = rng.range(0.95, 1.055);
    rel.points = computeRivalPoints(rel, year, week, refScale * (0.94 + labelPrestige(rel.labelId) / 600) * 0.8);
    s.rivals.activeAlbums.push(rel);
  }
  const holidaySingles = s.rivals.activeSingles.filter((r) => r.isHoliday).length;
  if (week >= 43 && week <= 48 && holidaySingles < 6 && rng.chance(0.7)) {
    const rel = makeRivalRelease(s, rng, "single", { holiday: true, holidayClassic: true });
    rel.age = 30;
    rel.points = refScale * 0.42 * rel.strength * holidayShapeOf(week) * (0.86 + 0.14 * genreFit(rel.genre, year));
    s.rivals.activeSingles.push(rel);
    news(s, `\u{1F384} ${rel.title !== "" ? s.rivals.labels.find((l) => l.id === rel.labelId)?.short ?? "" : ""} \u63A8\u51FA\u5723\u8BDE\u5355\u66F2\u300A${rel.title}\u300B`, "info", `${rivalArtistName(s, rel.artistId)} \u7684\u8282\u65E5\u65B0\u5355\u300A${rel.title}\u300B\u8D76\u5728\u8282\u65E5\u5B63\u53D1\u884C\uFF0C\u76F4\u5954\u8282\u65E5\u699C\u5355\u3002`, "rival", "\u{1F381}");
  }
  const holidayAlbums = s.rivals.activeAlbums.filter((r) => r.isHoliday).length;
  if (week >= 44 && week <= 48 && holidayAlbums < 4 && rng.chance(0.5)) {
    const rel = makeRivalRelease(s, rng, "album", { holiday: true, holidayClassic: true });
    rel.age = 30;
    s.rivals.activeAlbums.push(rel);
  }
  for (const r of s.rivals.activeSingles) if (!r.ended && !r.isHoliday) r.age += 1;
  for (const r of s.rivals.activeAlbums) if (!r.ended && !r.isHoliday) r.age += 1;
  for (const rel of newSingles) {
    if (rel.strength > 0.86 && rng.chance(0.55)) {
      const label = s.rivals.labels.find((l) => l.id === rel.labelId);
      const artist = s.rivals.artists.find((a) => a.id === rel.artistId);
      news(s, `\u{1F399}\uFE0F ${label?.short ?? "\u5BF9\u624B\u5382\u724C"} \u63A8\u51FA ${artist?.name ?? "\u795E\u79D8\u6B4C\u624B"} \u65B0\u5355\u300A${rel.title}\u300B`, "info", `${label?.name ?? ""} \u65D7\u4E0B${artist?.tier === 3 ? "\u5DE8\u661F" : "\u5F53\u7EA2"}\u827A\u4EBA ${artist?.name ?? ""} \u53D1\u5E03\u5168\u65B0\u5355\u66F2\u300A${rel.title}\u300B\uFF0C\u6765\u52BF\u6C79\u6C79\u3002`, "rival", "\u{1F4FB}");
    }
  }
}

// src/game/charts.ts
var SINGLE_ROWS = 100;
var ALBUM_ROWS = 200;
function rowLabel(s, release, artistName, artistId) {
  const a = artistId ? findArtistById(s, artistId) : void 0;
  if (a && s.artists.includes(a)) return imprintNameOf(s, a);
  return s.label.name;
}
function metricsForRivalSingle(r, year) {
  const d = deriveMetricsFromPoints(r.points, year, r.isHoliday ? { ...r.skew, airplay: r.skew.airplay * 0.9, streams: r.skew.streams * 1.15, video: r.skew.video * 1.2 } : r.skew);
  const m = emptyMetrics();
  m.units = d.units;
  m.airplay = d.airplay;
  m.jukebox = d.jukebox;
  m.streamsPaid = d.streamsPaid;
  m.streamsAd = d.streamsAd;
  m.streamsProgrammed = d.streamsProgrammed;
  m.streamsVideo = d.streamsVideo;
  m.streamsTotal = d.streamsTotal;
  m.streamsWeighted = d.streamsWeighted;
  m.points = r.points;
  return m;
}
function metricsForRivalAlbum(r, year) {
  const split = albumUnitsSplit(year, r.points);
  const m = emptyMetrics();
  m.units = split.units;
  m.tea = split.tea;
  m.sea = split.sea;
  m.chartUnits = r.points;
  m.points = r.points;
  m.equivalentUnits = r.points;
  const refs = refsFor(year);
  const d = deriveMetricsFromPoints(refPointScale(year) * Math.min(1.05, r.strength * 0.6), year, { ...r.skew, sales: 0.05, airplay: 0.5, streams: 1, video: 0.8 });
  m.streamsPaid = d.streamsPaid;
  m.streamsAd = d.streamsAd;
  m.streamsProgrammed = d.streamsProgrammed;
  m.streamsVideo = d.streamsVideo;
  m.streamsTotal = d.streamsTotal;
  m.streamsWeighted = d.streamsWeighted;
  m.airplay = Math.min(refs.airplay * 1.1, d.airplay);
  return m;
}
function ensureAcc(map, row) {
  if (!map[row.id]) {
    map[row.id] = {
      id: row.id,
      title: row.title,
      artist: row.artist,
      labelId: row.labelId,
      labelName: row.labelName,
      genre: row.genre,
      isPlayer: row.isPlayer,
      points: 0,
      weeks: 0,
      peak: 999,
      releaseId: row.releaseId,
      rivalId: row.rivalId,
      artistId: row.artistId,
      cover: row.cover,
      artistLook: row.artistLook,
      history: [],
      posHistory: [],
      weeksAtNo1: 0
    };
  }
  return map[row.id];
}
function accumulate(map, row) {
  const e = ensureAcc(map, row);
  e.points += row.points;
  e.weeks += 1;
  e.peak = Math.min(e.peak, row.pos);
  if (row.pos === 1) e.weeksAtNo1 = (e.weeksAtNo1 ?? 0) + 1;
  if (e.history) {
    e.history.push(Math.round(row.points));
    if (e.history.length > 72) e.history.shift();
  }
  if (e.posHistory) {
    e.posHistory.push(row.pos);
    if (e.posHistory.length > 72) e.posHistory.shift();
  }
  e.labelName = row.labelName;
  e.artist = row.artist;
}
function ensureAllTime(s, row) {
  if (!s.allTimeSingles[row.id]) {
    s.allTimeSingles[row.id] = {
      id: row.id,
      title: row.title,
      artist: row.artist,
      artistId: row.artistId,
      labelId: row.labelId,
      labelName: row.labelName,
      genre: row.genre,
      isPlayer: row.isPlayer,
      cover: row.cover,
      artistLook: row.artistLook,
      releaseId: row.releaseId,
      rivalId: row.rivalId,
      totalPoints: 0,
      rawPoints: 0,
      weeks: 0,
      peak: 999,
      weeksAtNo1: 0,
      firstYear: s.date.year,
      lastYear: s.date.year,
      peakPosHistory: []
    };
  }
  return s.allTimeSingles[row.id];
}
function recurrentRuleFor(year) {
  if (year < 1960) {
    return { ageWeeks: 15, belowPos: 40, longWeeks: 25, longBelowPos: 100, hardCapWeeks: 25, note: "1950 \u5E74\u4EE3\uFF1A\u5728\u699C\u6EE1 15 \u5468\u4E14\u6392\u540D\u4F4E\u4E8E #40 \u5373\u8F6C\u51FA\uFF1B\u6EE1 25 \u5468\u5F3A\u5236\u8F6C\u51FA" };
  }
  if (year < 1980) {
    return { ageWeeks: 20, belowPos: 50, longWeeks: 52, longBelowPos: 100, hardCapWeeks: 30, note: "1960\u20131970 \u5E74\u4EE3\uFF1A\u5728\u699C\u6EE1 20 \u5468\u4E14\u4F4E\u4E8E #50 \u8F6C\u51FA\uFF1B\u6EE1 30 \u5468\u5F3A\u5236\u8F6C\u51FA" };
  }
  if (year < 1999) {
    return { ageWeeks: 20, belowPos: 50, longWeeks: 52, longBelowPos: 25, hardCapWeeks: 999, note: "1980\u20131990 \u5E74\u4EE3\uFF1A\u5728\u699C\u6EE1 20 \u5468\u4E14\u4F4E\u4E8E #50\uFF0C\u6216\u6EE1 52 \u5468\u4E14\u4F4E\u4E8E #25 \u5373\u8F6C\u51FA" };
  }
  return { ageWeeks: 20, belowPos: 50, longWeeks: 52, longBelowPos: 25, hardCapWeeks: 999, note: "\u5F53\u4EE3\u89C4\u5219\uFF1A\u5728\u699C\u6EE1 20 \u5468\u4E14\u4F4E\u4E8E #50\uFF0C\u6216\u6EE1 52 \u5468\u4E14\u4F4E\u4E8E #25 \u5373\u8F6C\u51FA\uFF08\u8282\u65E5\u5355\u66F2\u8C41\u514D\uFF0C\u6BCF\u5E74 11\u201312 \u6708\u53EF\u56DE\u5F52\uFF09" };
}
function computeWeeklyCharts(s, rng) {
  const year = s.date.year;
  const week = s.date.week;
  const absWeek = s.date.absWeek;
  const prevSinglesRows = s.charts.lastSingles ?? [];
  const prevAlbumsRows = s.charts.lastAlbums ?? [];
  const singleCands = [];
  for (const rel of s.releases) {
    if (rel.kind !== "single" || !rel.launched || rel.lastMetricsAbsWeek !== absWeek) continue;
    if (rel.metrics.points <= 0) {
      rel.lastSinglePos = null;
      continue;
    }
    const artist = findArtistById(s, rel.artistId);
    const aName = artist?.name ?? "Unknown";
    const prevPos = rel.lastSinglePos;
    const prevPeak = rel.peakSingle;
    const isRival = false;
    singleCands.push({
      row: {
        id: rel.id,
        title: rel.title,
        artist: aName,
        artistId: rel.artistId,
        labelId: "PLAYER",
        labelName: rowLabel(s, rel, aName, rel.artistId),
        genre: rel.genre,
        isPlayer: true,
        points: rel.metrics.points,
        metrics: rel.metrics,
        cover: rel.cover,
        releaseId: rel.id,
        artistLook: artist?.look
      },
      lastPos: prevPos,
      peak: prevPeak ?? 999,
      weeks: rel.weeksOnChart,
      prevPoints: rel.chartPoints
    });
  }
  for (const r of s.rivals.activeSingles) {
    if (r.ended || r.points <= 0) continue;
    const label = rivalLabelOf(s, r.labelId);
    const artist = s.rivals.artists.find((a) => a.id === r.artistId);
    singleCands.push({
      row: {
        id: r.id,
        title: r.title,
        artist: artist?.name ?? "Various Artists",
        artistId: r.artistId,
        labelId: r.labelId,
        labelName: label?.short ?? "\u72EC\u7ACB\u5382\u724C",
        genre: r.genre,
        isPlayer: false,
        points: r.points,
        metrics: metricsForRivalSingle(r, year),
        cover: r.cover,
        rivalId: r.id,
        artistLook: artist?.look
      },
      lastPos: r.lastPos,
      peak: r.peak ?? 999,
      weeks: r.weeksOnChart,
      prevPoints: r.points
    });
  }
  const rule = recurrentRuleFor(year);
  let activeCands = singleCands.filter((c) => {
    if (c.row.isPlayer && c.row.releaseId) {
      const rel = findReleaseById(s, c.row.releaseId);
      if (rel?.recurrent && !rel.isHoliday) return false;
    }
    return true;
  });
  const isHolidayCand = (c) => {
    if (c.row.isPlayer && c.row.releaseId) return !!findReleaseById(s, c.row.releaseId)?.isHoliday;
    if (c.row.rivalId) return !!findRivalRelease(s, "single", c.row.rivalId)?.isHoliday;
    return false;
  };
  let singles = [];
  for (let pass = 0; pass < 8; pass++) {
    activeCands.sort((a, b) => b.row.points - a.row.points);
    const ranked = activeCands.slice(0, SINGLE_ROWS);
    const remove = /* @__PURE__ */ new Set();
    ranked.forEach((c, i) => {
      if (isHolidayCand(c)) return;
      const weeksNow = c.weeks + 1;
      const posNow = i + 1;
      const slowGrind = ["country", "americana", "bluegrass", "rockabilly"].includes(c.row.genre);
      const ageGate = slowGrind ? rule.ageWeeks + 10 : rule.ageWeeks;
      const longGate = slowGrind ? rule.longWeeks + 12 : rule.longWeeks;
      const hardGate = slowGrind ? rule.hardCapWeeks + 12 : rule.hardCapWeeks;
      const isRecurrent = weeksNow >= ageGate && posNow > rule.belowPos || weeksNow >= longGate && posNow > rule.longBelowPos || weeksNow >= hardGate;
      if (isRecurrent) remove.add(i);
    });
    singles = ranked.map((c, i) => {
      const pos = i + 1;
      return {
        ...c.row,
        pos,
        lastPos: c.lastPos != null && c.lastPos <= SINGLE_ROWS ? c.lastPos : null,
        peak: Math.min(c.peak, pos),
        weeks: c.weeks + 1
      };
    });
    if (remove.size === 0) break;
    activeCands = activeCands.filter((c, idx) => {
      if (idx >= SINGLE_ROWS || !remove.has(idx)) return true;
      if (c.row.isPlayer && c.row.releaseId) {
        const rel = findReleaseById(s, c.row.releaseId);
        if (rel) {
          rel.recurrent = true;
          rel.recurrentAbsWeek = absWeek;
          rel.lastSinglePos = null;
        }
      } else if (c.row.rivalId) {
        const r = findRivalRelease(s, "single", c.row.rivalId);
        if (r) {
          r.ended = true;
          r.points = 0;
          r.lastPos = null;
        }
      }
      return false;
    });
  }
  for (const rel of s.releases) {
    if (rel.kind === "single" && rel.recurrent && rel.recurrentAbsWeek === absWeek) rel.lastSinglePos = null;
  }
  singles = fillChartRows(s, singles, "single", SINGLE_ROWS, prevSinglesRows);
  const albumCands = [];
  for (const rel of s.releases) {
    if (rel.kind !== "album" || !rel.launched || rel.lastMetricsAbsWeek !== absWeek) continue;
    if (rel.category === "dvd") {
      rel.lastAlbumPos = null;
      continue;
    }
    if (rel.metrics.points <= 0) {
      rel.lastAlbumPos = null;
      continue;
    }
    const artist = findArtistById(s, rel.artistId);
    const aName = rel.compilation?.kind === "label" ? `\u7FA4\u661F\uFF08${rel.compilation.artistNames.slice(0, 2).join("\u3001")}${rel.compilation.artistNames.length > 2 ? " \u7B49" : ""}\uFF09` : artist?.name ?? "Unknown";
    albumCands.push({
      row: {
        id: rel.id,
        title: rel.title,
        artist: aName,
        artistId: rel.compilation?.kind === "label" ? void 0 : rel.artistId,
        labelId: "PLAYER",
        labelName: s.label.name,
        genre: rel.genre,
        isPlayer: true,
        points: rel.metrics.points,
        metrics: rel.metrics,
        cover: rel.cover,
        releaseId: rel.id,
        artistLook: artist?.look
      },
      lastPos: rel.lastAlbumPos,
      peak: rel.peakAlbum ?? 999,
      weeks: rel.weeksOnChart,
      prevPoints: rel.chartPoints
    });
  }
  for (const r of s.rivals.activeAlbums) {
    if (r.ended || r.points <= 0) continue;
    const label = rivalLabelOf(s, r.labelId);
    const artist = s.rivals.artists.find((a) => a.id === r.artistId);
    albumCands.push({
      row: {
        id: r.id,
        title: r.title,
        artist: artist?.name ?? "Various Artists",
        artistId: r.artistId,
        labelId: r.labelId,
        labelName: label?.short ?? "\u72EC\u7ACB\u5382\u724C",
        genre: r.genre,
        isPlayer: false,
        points: r.points,
        metrics: metricsForRivalAlbum(r, year),
        cover: r.cover,
        rivalId: r.id,
        artistLook: artist?.look
      },
      lastPos: r.lastPos,
      peak: r.peak ?? 999,
      weeks: r.weeksOnChart,
      prevPoints: r.points
    });
  }
  albumCands.sort((a, b) => b.row.points - a.row.points);
  let albums = albumCands.slice(0, ALBUM_ROWS).map((c, i) => {
    const pos = i + 1;
    return {
      ...c.row,
      pos,
      lastPos: c.lastPos != null && c.lastPos <= ALBUM_ROWS ? c.lastPos : null,
      peak: Math.min(c.peak, pos),
      weeks: c.weeks + 1
    };
  });
  albums = fillChartRows(s, albums, "album", ALBUM_ROWS, prevAlbumsRows);
  const chartedSingles = new Set(singles.filter((x) => x.isPlayer).map((x) => x.releaseId));
  const chartedAlbums = new Set(albums.filter((x) => x.isPlayer).map((x) => x.releaseId));
  for (const rel of s.releases) {
    if (!rel.launched) continue;
    if (rel.kind === "single") {
      if (!chartedSingles.has(rel.id)) {
        rel.lastSinglePos = null;
        continue;
      }
    } else if (!chartedAlbums.has(rel.id)) {
      rel.lastAlbumPos = null;
      continue;
    }
  }
  for (const row of singles) {
    if (row.isPlayer && row.releaseId) {
      const rel = findReleaseById(s, row.releaseId);
      const artist = findArtistById(s, rel.artistId);
      const firstNo1 = row.pos === 1 && rel.peakSingle !== 1;
      rel.lastSinglePos = row.pos;
      rel.peakSingle = rel.peakSingle == null ? row.pos : Math.min(rel.peakSingle, row.pos);
      rel.weeksOnChart += 1;
      if (row.pos === 78) rel.peakSingle = rel.peakSingle;
      if (row.pos === 1) rel.weeksAtNo1 += 1;
      rel.chartPoints = row.points;
      rel.totalPoints += row.points;
      rel.chartRun.push({ absWeek, pos: row.pos });
      if (rel.chartRun.length > 160) rel.chartRun.shift();
      const hr = rel.history[rel.history.length - 1];
      if (hr && hr.absWeek === absWeek) {
        hr.singlePos = row.pos;
        hr.points = Math.round(row.points);
      }
      if (artist) {
        if (firstNo1) {
          artist.history.no1Singles += 1;
          s.records.no1Singles.unshift({ releaseId: rel.id, title: rel.title, artist: artist.name, year, week });
          if (s.records.no1Singles.length > 80) s.records.no1Singles.length = 80;
          s.label.totalNo1 += 1;
          s.label.fame = clamp(s.label.fame + 1.2, 0, 100);
          news(s, `\u{1F3C6} \u300A${rel.title}\u300B\u767B\u9876 Hot 100 \u51A0\u519B\uFF01`, "chart", `${artist.name} \u7684\u5355\u66F2\u300A${rel.title}\u300B\u672C\u5468\u767B\u9876 Hot 100\uFF0C\u62FF\u4E0B\u804C\u4E1A\u751F\u6DAF\u53C8\u4E00\u9996\u51A0\u519B\u5355\u66F2\uFF01`, "chart", "\u{1F451}");
        }
        if (row.pos <= 10) {
        }
        applyChartReward(artist, row.pos, "single", s, rel);
        checkReinventionOnRelease(s, artist, rel, row.pos);
      }
      updateRecordsForPlayer(s, rel, row.pos, "single");
    }
  }
  for (const row of albums) {
    if (row.isPlayer && row.releaseId) {
      const rel = findReleaseById(s, row.releaseId);
      const artist = findArtistById(s, rel.artistId);
      const firstNo1 = row.pos === 1 && rel.peakAlbum !== 1;
      rel.lastAlbumPos = row.pos;
      rel.peakAlbum = rel.peakAlbum == null ? row.pos : Math.min(rel.peakAlbum, row.pos);
      rel.weeksOnChart += 1;
      if (row.pos === 1) rel.weeksAtNo1 += 1;
      rel.chartPoints = row.points;
      rel.totalPoints += row.points;
      rel.chartRun.push({ absWeek, pos: row.pos });
      if (rel.chartRun.length > 160) rel.chartRun.shift();
      const hr = rel.history[rel.history.length - 1];
      if (hr && hr.absWeek === absWeek) {
        hr.albumPos = row.pos;
        hr.points = Math.round(row.points);
      }
      if (artist) {
        if (rel.compilation?.kind === "label") {
          for (const id of rel.compilation.artistIds) {
            const a = findArtistById(s, id);
            if (a) applyChartReward(a, Math.min(100, row.pos + 30), "promo", s, rel);
          }
        } else {
          if (firstNo1) {
            artist.history.no1Singles += 0;
            s.records.no1Albums.unshift({ releaseId: rel.id, title: rel.title, artist: artist.name, year, week });
            if (s.records.no1Albums.length > 80) s.records.no1Albums.length = 80;
            s.label.totalNo1 += 1;
            s.label.fame = clamp(s.label.fame + 1.5, 0, 100);
            news(s, `\u{1F4BF} \u300A${rel.title}\u300B\u767B\u9876 Billboard 200 \u4E13\u8F91\u699C\u51A0\u519B\uFF01`, "chart", `${artist.name} \u7684\u4E13\u8F91\u300A${rel.title}\u300B\u672C\u5468\u62FF\u4E0B Billboard 200 \u51A0\u519B\uFF01`, "chart", "\u{1F451}");
          }
          applyChartReward(artist, row.pos, "album", s, rel);
          if (!rel.editionType) checkReinventionOnRelease(s, artist, rel, row.pos);
        }
      }
      updateRecordsForPlayer(s, rel, row.pos, "album");
    }
  }
  for (const row of singles) {
    if (row.isPlayer || !row.rivalId) continue;
    const r = findRivalRelease(s, "single", row.rivalId);
    if (!r) continue;
    r.lastPos = row.pos;
    r.peak = r.peak == null ? row.pos : Math.min(r.peak, row.pos);
    r.weeksOnChart += 1;
    if (row.pos === 1) {
      r.weeksAtNo1 += 1;
      r.everNo1 = true;
    }
    r.points = row.points;
    r.totalPoints += row.points;
    r.run.push({ absWeek, pos: row.pos, points: row.points });
    if (r.run.length > 120) r.run.shift();
    if (row.pos === 1) {
      const label = rivalLabelOf(s, r.labelId);
      if (label) label.prestige = clamp(label.prestige + 0.12, 20, 100);
      const artist = s.rivals.artists.find((a) => a.id === r.artistId);
      if (artist) artist.hits += 1;
    }
  }
  for (const row of albums) {
    if (row.isPlayer || !row.rivalId) continue;
    const r = findRivalRelease(s, "album", row.rivalId);
    if (!r) continue;
    r.lastPos = row.pos;
    r.peak = r.peak == null ? row.pos : Math.min(r.peak, row.pos);
    r.weeksOnChart += 1;
    if (row.pos === 1) r.weeksAtNo1 += 1;
    r.points = row.points;
    r.totalPoints += row.points;
    r.run.push({ absWeek, pos: row.pos, points: row.points });
    if (r.run.length > 120) r.run.shift();
    if (row.pos === 1) {
      const label = rivalLabelOf(s, r.labelId);
      if (label) label.prestige = clamp(label.prestige + 0.08, 20, 100);
    }
  }
  for (const l of s.rivals.labels) l.prestige = clamp(l.prestige + (50 - l.prestige) * 25e-4, 20, 100);
  for (const row of singles) {
    accumulate(s.accumulators.singles, row);
    accumulate(s.accumulators.decadeSingles, row);
    const coef = allTimeCoefficient(year);
    if (coef > 0) {
      const e = ensureAllTime(s, row);
      e.totalPoints += row.points * coef;
      e.rawPoints += row.points;
      e.weeks += 1;
      e.peak = Math.min(e.peak, row.pos);
      if (row.pos === 1) e.weeksAtNo1 += 1;
      e.lastYear = year;
      e.labelName = row.labelName;
      if (e.peakPosHistory) {
        e.peakPosHistory.push(row.pos);
        if (e.peakPosHistory.length > 48) e.peakPosHistory.shift();
      }
    }
  }
  for (const row of albums) {
    accumulate(s.accumulators.albums, row);
    accumulate(s.accumulators.decadeAlbums, row);
  }
  s.charts.lastSingles = singles;
  s.charts.lastAlbums = albums;
  s.charts.lastWeekAbs = absWeek;
  const strip = (r) => ({ ...r, metrics: void 0 });
  s.charts.weeklyArchive.push({ absWeek, year, week, singles: singles.map(strip), albums: albums.map(strip) });
  return { singles, albums };
}
function applyChartReward(artist, pos, kind, s, rel) {
  const art = artist;
  const inChart = pos <= 100;
  if (inChart) {
    const top40 = pos <= 40;
    const top10 = pos <= 10;
    const top3 = pos <= 3;
    const no1 = pos === 1;
    let totalMult = 1;
    let dieExtra = 0;
    let convert = 0;
    if (kind === "promo") {
      totalMult = 1.008;
      return;
    }
    if (kind === "single") {
      totalMult = 1 + (top40 ? 8e-3 : 2e-3) + (top10 ? 0.016 : 0) + (top3 ? 0.016 : 0) + (no1 ? 0.025 : 0);
      dieExtra = (top40 ? 4e-3 : 0) + (top10 ? 0.016 : 0) + (no1 ? 0.04 : 0);
      convert = 15e-4 + (top10 ? 3e-3 : 0) + (no1 ? 4e-3 : 0);
    } else {
      totalMult = 1 + (top40 ? 8e-3 : 2e-3) + (top10 ? 0.012 : 0) + (top3 ? 0.012 : 0) + (no1 ? 0.02 : 0);
      dieExtra = (top40 ? 6e-3 : 0) + (top10 ? 0.016 : 0) + (no1 ? 0.035 : 0);
      convert = 2e-3 + (top10 ? 4e-3 : 0) + (no1 ? 4e-3 : 0);
    }
    addFans(art, totalMult, dieExtra, convert);
    art.fame = clamp(art.fame + (top40 ? 0.06 : 0.01) + (top10 ? 0.12 : 0) + (no1 ? 0.28 : 0), 0, 100);
    art.happiness = clamp(art.happiness + (top10 ? 0.8 : 0.15) + (no1 ? 2.2 : 0), 0, 100);
    if (art.publicRep != null) art.publicRep = clamp(art.publicRep + (no1 ? 0.25 : top10 ? 0.08 : 0.01), 0, 100);
    if (art.buzz != null) art.buzz = clamp(art.buzz + (no1 ? 3.5 : top10 ? 1.6 : top40 ? 0.5 : 0) * 0.6, 0, 100);
    if (top10) art.history.top10Singles = (art.history.top10Singles ?? 0) + 1;
    if (kind === "single") {
      if (art.history.bestSinglePeak == null || pos < art.history.bestSinglePeak) art.history.bestSinglePeak = pos;
      if (no1) {
      }
    } else {
      if (art.history.bestAlbumPeak == null || pos < art.history.bestAlbumPeak) art.history.bestAlbumPeak = pos;
    }
  }
}
function updateRecordsForPlayer(s, rel, pos, kind) {
  const rec = s.records;
  if (kind === "single") {
    if (rec.bestSinglePeak == null || pos < rec.bestSinglePeak) rec.bestSinglePeak = pos;
    rec.chartedSingles += 1;
    if (pos <= 10) rec.top10Singles += 1;
    if (pos === 1) rec.totalNo1WeeksSingles += 1;
  } else {
    if (rec.bestAlbumPeak == null || pos < rec.bestAlbumPeak) rec.bestAlbumPeak = pos;
    rec.chartedAlbums += 1;
    if (pos <= 10) rec.top10Albums += 1;
    if (pos === 1) rec.totalNo1WeeksAlbums += 1;
  }
}
function checkReinventionOnRelease(s, artist, rel, pos) {
  const rv = artist.reinvention;
  if (!rv || rv.phase !== "awaiting_release") return;
  if (rel.editionType) return;
  if (rel.genre !== rv.targetGenre) return;
  if (rel.releaseAbsWeek < rv.startedAbsWeek) return;
  if (rv.successReleaseId && rv.successReleaseId !== rel.id) return;
  if (pos <= 20 && !rv.successReleaseId) {
    rv.successReleaseId = rel.id;
    rv.phase = "success";
    addFans(artist, 1.2, 0.22, 0.035);
    artist.fame = clamp(artist.fame + 5, 0, 100);
    artist.happiness = clamp(artist.happiness + 12, 0, 100);
    artist.loyalty = clamp(artist.loyalty + 8, 0, 100);
    if (artist.publicRep != null) artist.publicRep = clamp(artist.publicRep + 6, 0, 100);
    if (artist.fandomRep != null) artist.fandomRep = clamp(artist.fandomRep + 5, 0, 100);
    if (artist.buzz != null) artist.buzz = clamp(artist.buzz + 15, 0, 100);
    s.label.fame = clamp(s.label.fame + 1.2, 0, 100);
    news(s, `\u{1F31F} ${artist.name} \u8F6C\u578B\u6210\u529F\uFF01\u300A${rel.title}\u300B\u6253\u5165 Top 20`, "good", `${artist.name} \u4EE5\u5168\u65B0${GENRE_MAP[rv.targetGenre].name}\u5F62\u8C61\u63A8\u51FA\u7684\u300A${rel.title}\u300B\u6700\u9AD8\u51B2\u81F3\u7B2C ${pos} \u540D\uFF0C\u6210\u529F\u5B8C\u6210\u5F62\u8C61\u8F6C\u578B\u2014\u2014\u6B7B\u5FE0\u7C89\u4E0E\u8DEF\u4EBA\u76D8\u53CC\u53CC\u5927\u6DA8\uFF01`, "player", "\u{1F98B}");
  }
}
var GRAMMY_FROM = 1959;
var VMA_FROM = 1984;
var AMA_FROM = 1974;
function acclaimOf(s, entry, kind, year) {
  if (entry.isPlayer && entry.releaseId) {
    const rel = findReleaseById(s, entry.releaseId);
    const pushBonus = rel?.awardsPushYear != null && year != null && rel.awardsPushYear === year ? 6 : 0;
    return (rel?.review?.mediaScore ?? 65) + pushBonus;
  }
  if (entry.rivalId) {
    const r = findRivalRelease(s, kind, entry.rivalId);
    if (r) return r.acclaim;
  }
  let h = 0;
  for (let i = 0; i < entry.id.length; i++) h = (h * 31 + entry.id.charCodeAt(i)) % 997;
  return 58 + h % 30;
}
function peakScore(peak) {
  return clamp((101 - Math.min(100, peak)) / 100, 0, 1);
}
function pickWinner(items) {
  if (!items.length) return null;
  return items.slice().sort((a, b) => b.score - a.score)[0];
}
function nomineesOf(items, n = 5) {
  return items.slice().sort((a, b) => b.score - a.score).slice(0, n).map((x) => ({ name: x.name, artistName: x.artistName, labelName: x.labelName, isPlayer: x.isPlayer }));
}
function buildYearArchive(s, year, rng) {
  const singlesAll = Object.values(s.accumulators.singles).sort((a, b) => b.points - a.points);
  const albumsAll = Object.values(s.accumulators.albums).sort((a, b) => b.points - a.points);
  const topSingles = singlesAll.slice(0, 40);
  const topAlbums = albumsAll.slice(0, 40);
  const shows = [];
  const artistKey = (e) => `${e.artist}__${e.isPlayer ? "P" : e.labelId}`;
  const artistAgg = /* @__PURE__ */ new Map();
  for (const e of singlesAll) {
    const k = artistKey(e);
    if (!artistAgg.has(k)) artistAgg.set(k, { name: e.artist, labelId: e.labelId, labelName: e.labelName, isPlayer: e.isPlayer, artistId: e.artistId, points: 0, singlePoints: 0, albumPoints: 0, entries: [], acclaimSum: 0, acclaimN: 0 });
    const a = artistAgg.get(k);
    a.points += e.points;
    a.singlePoints += e.points;
    a.entries.push(e);
    a.acclaimSum += acclaimOf(s, e, "single", year);
    a.acclaimN += 1;
  }
  for (const e of albumsAll) {
    const k = artistKey(e) + "_alb";
    const baseK = artistKey(e);
    let a = artistAgg.get(baseK);
    if (!a) {
      a = { name: e.artist, labelId: e.labelId, labelName: e.labelName, isPlayer: e.isPlayer, artistId: e.artistId, points: 0, singlePoints: 0, albumPoints: 0, entries: [], acclaimSum: 0, acclaimN: 0 };
      artistAgg.set(baseK, a);
    }
    a.points += e.points * 0.8;
    a.albumPoints += e.points;
    a.entries.push(e);
    a.acclaimSum += acclaimOf(s, e, "album", year);
    a.acclaimN += 1;
  }
  if (year >= GRAMMY_FROM) {
    const albumCands = albumsAll.map((e) => {
      const ac = acclaimOf(s, e, "album", year);
      const score = ac * 0.62 + peakScore(e.peak) * 12 + Math.min(12, e.weeks * 0.3) + (e.isPlayer ? 0 : 0);
      return { entry: e, name: e.title, artistName: e.artist, labelName: e.labelName, isPlayer: e.isPlayer, score: score + rng.range(-0.8, 0.8), releaseId: e.releaseId, artistId: e.artistId, acclaim: ac };
    }).filter((c) => c.entry.isPlayer || c.acclaim != null);
    const wAlbum = pickWinner(albumCands);
    if (wAlbum) {
      shows.push({
        id: `aw_grammy_album_${year}`,
        body: "grammy",
        bodyName: "\u683C\u83B1\u7F8E\u5927\u5956",
        category: "\u5E74\u5EA6\u4E13\u8F91",
        winnerKind: "album",
        winnerName: wAlbum.name,
        artistName: wAlbum.artistName,
        labelId: wAlbum.entry.labelId,
        labelName: wAlbum.labelName,
        isPlayer: wAlbum.isPlayer,
        releaseId: wAlbum.releaseId,
        artistId: wAlbum.artistId,
        detail: `\u5B66\u9662\u53E3\u7891 ${wAlbum.acclaim} \u5206 \xB7 \u5E74\u5EA6\u4E13\u8F91`,
        nominees: nomineesOf(albumCands)
      });
    }
    const songCands = singlesAll.map((e) => {
      const ac = acclaimOf(s, e, "single", year);
      const score = ac * 0.66 + peakScore(e.peak) * 15 + Math.min(10, e.weeks * 0.25);
      return { entry: e, name: e.title, artistName: e.artist, labelName: e.labelName, isPlayer: e.isPlayer, score: score + rng.range(-0.8, 0.8), releaseId: e.releaseId, artistId: e.artistId, acclaim: ac };
    });
    const wSong = pickWinner(songCands);
    if (wSong) {
      shows.push({
        id: `aw_grammy_song_${year}`,
        body: "grammy",
        bodyName: "\u683C\u83B1\u7F8E\u5927\u5956",
        category: "\u5E74\u5EA6\u6B4C\u66F2",
        winnerKind: "single",
        winnerName: wSong.name,
        artistName: wSong.artistName,
        labelId: wSong.entry.labelId,
        labelName: wSong.labelName,
        isPlayer: wSong.isPlayer,
        releaseId: wSong.releaseId,
        artistId: wSong.artistId,
        detail: `\u5B66\u9662\u53E3\u7891 ${wSong.acclaim} \u5206 \xB7 \u5E74\u5EA6\u6B4C\u66F2`,
        nominees: nomineesOf(songCands)
      });
    }
    const newCands = [];
    for (const [k, a] of artistAgg) {
      if (a.isPlayer) {
        const artist = s.artists.find((x) => x.name === a.name) ?? s.alumni.find((x) => x.name === a.name);
        if (artist && artist.joinedYear === year && s.releases.some((r) => r.artistId === artist.id && r.launched && r.releaseYear === year)) {
          const avgAc = a.acclaimSum / Math.max(1, a.acclaimN);
          newCands.push({ name: a.name, artistName: a.name, labelName: a.labelName, isPlayer: true, score: avgAc * 0.55 + Math.min(100, a.points / 8e3) * 0.45 + rng.range(-1, 1), artistId: artist.id, labelId: "PLAYER", detail: `\u65B0\u4EBA\u9996\u5E74 \xB7 \u4F5C\u54C1\u5747\u5206 ${Math.round(avgAc)}` });
        }
      } else {
        const rArtists = s.rivals.artists.filter((x) => x.debutYear === year && x.name === a.name);
        if (rArtists.length) {
          const avgAc = a.acclaimSum / Math.max(1, a.acclaimN);
          newCands.push({ name: a.name, artistName: a.name, labelName: a.labelName, isPlayer: false, score: avgAc * 0.55 + Math.min(100, a.points / 9e3) * 0.45 + rng.range(-1, 1), artistId: rArtists[0].id, labelId: a.labelId, detail: `\u65B0\u4EBA\u9996\u5E74 \xB7 \u4F5C\u54C1\u5747\u5206 ${Math.round(avgAc)}` });
        }
      }
    }
    if (newCands.length < 2) {
      for (const a of artistAgg.values()) {
        if (newCands.some((n) => n.name === a.name)) continue;
        if (a.isPlayer) {
          const artist = s.artists.find((x) => x.name === a.name);
          if (artist && year - artist.joinedYear <= 2 && year - artist.joinedYear >= 1) newCands.push({ name: a.name, artistName: a.name, labelName: a.labelName, isPlayer: true, score: 0.55 * (a.acclaimSum / Math.max(1, a.acclaimN)) + Math.min(100, a.points / 9e3) * 0.4 + rng.range(-1, 1), artistId: artist.id, labelId: "PLAYER", detail: "\u51FA\u9053\u7B2C\u4E8C\u5E74 \xB7 \u5E74\u5EA6\u7A81\u7834" });
        } else {
          const rArt = s.rivals.artists.find((x) => x.name === a.name && year - x.debutYear <= 2 && year - x.debutYear >= 1);
          if (rArt) newCands.push({ name: a.name, artistName: a.name, labelName: a.labelName, isPlayer: false, score: 0.55 * (a.acclaimSum / Math.max(1, a.acclaimN)) + Math.min(100, a.points / 9e3) * 0.4 + rng.range(-1, 1), artistId: rArt.id, labelId: a.labelId, detail: "\u51FA\u9053\u7B2C\u4E8C\u5E74 \xB7 \u5E74\u5EA6\u7A81\u7834" });
        }
      }
    }
    const wNew = newCands.slice().sort((a, b) => b.score - a.score)[0];
    if (wNew) {
      shows.push({
        id: `aw_grammy_new_${year}`,
        body: "grammy",
        bodyName: "\u683C\u83B1\u7F8E\u5927\u5956",
        category: "\u6700\u4F73\u65B0\u4EBA",
        winnerKind: "artist",
        winnerName: wNew.name,
        artistName: wNew.name,
        labelId: wNew.labelId,
        labelName: wNew.labelName,
        isPlayer: wNew.isPlayer,
        artistId: wNew.artistId,
        detail: wNew.detail,
        nominees: newCands.slice().sort((a, b) => b.score - a.score).slice(0, 5).map((x) => ({ name: x.name, artistName: x.artistName, labelName: x.labelName, isPlayer: x.isPlayer }))
      });
    }
    const genrePoints = /* @__PURE__ */ new Map();
    for (const e of [...singlesAll, ...albumsAll]) genrePoints.set(e.genre, (genrePoints.get(e.genre) ?? 0) + e.points);
    const topGenre = [...genrePoints.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "pop";
    const genreArtistScores = /* @__PURE__ */ new Map();
    for (const e of [...singlesAll, ...albumsAll]) {
      if (e.genre !== topGenre) continue;
      const k = artistKey(e);
      const ac = acclaimOf(s, e, e === singlesAll ? "single" : "album");
      const cur = genreArtistScores.get(k) ?? { name: e.artist, labelName: e.labelName, isPlayer: e.isPlayer, labelId: e.labelId, artistId: e.artistId, score: 0 };
      cur.score += ac * 0.5 + Math.min(30, e.points / Math.max(1, refPointScale(year)) * 18) + rng.range(0, 0.6);
      genreArtistScores.set(k, cur);
    }
    const gaList = [...genreArtistScores.values()];
    const wGenre = gaList.sort((a, b) => b.score - a.score)[0];
    if (wGenre) {
      shows.push({
        id: `aw_grammy_genre_${year}`,
        body: "grammy",
        bodyName: "\u683C\u83B1\u7F8E\u5927\u5956",
        category: `\u6700\u4F73${GENRE_MAP[topGenre].name}\u827A\u4EBA`,
        winnerKind: "artist",
        winnerName: wGenre.name,
        artistName: wGenre.name,
        labelId: wGenre.labelId,
        labelName: wGenre.labelName,
        isPlayer: wGenre.isPlayer,
        artistId: wGenre.artistId,
        detail: `${GENRE_MAP[topGenre].name}\u5E74\u5EA6\u4EE3\u8868\u4EBA\u7269`,
        nominees: gaList.slice(0, 5).map((x) => ({ name: x.name, artistName: x.name, labelName: x.labelName, isPlayer: x.isPlayer }))
      });
    }
  }
  if (year >= VMA_FROM) {
    const videoCands = [];
    for (const e of singlesAll) {
      if (e.isPlayer && e.releaseId) {
        const rel = findReleaseById(s, e.releaseId);
        if (!rel) continue;
        const mvWeeks = rel.mvWeeks ?? 0;
        const vidStreams = rel.totalVideoStreams ?? 0;
        const userScore = rel.review?.userScore ?? 6.5;
        const score = Math.min(24, mvWeeks * 2.2) + Math.min(20, vidStreams / 18e5) + userScore / 10 * 8 + peakScore(e.peak) * 10 + rng.range(-1.2, 1.2) + (rel.awardsPushYear === year ? 5 : 0);
        if (mvWeeks > 0 || vidStreams > 2e5 || e.peak <= 10) {
          videoCands.push({ entry: e, name: e.title, artistName: e.artist, labelName: e.labelName, isPlayer: true, score, releaseId: rel.id, artistId: e.artistId, acclaim: acclaimOf(s, e, "single", year) });
        }
      } else if (e.rivalId) {
        const r = findRivalRelease(s, "single", e.rivalId);
        const strength = r?.strength ?? 0.55;
        const ac = r?.acclaim ?? 65;
        const isVisualGenre = ["pop", "hiphop", "edm", "latin", "rnb", "synthpop", "disco"].includes(e.genre);
        const score = strength * 22 * (isVisualGenre ? 1.12 : 0.92) + ac * 0.1 + peakScore(e.peak) * 6 + rng.range(-1.5, 1.5);
        videoCands.push({ entry: e, name: e.title, artistName: e.artist, labelName: e.labelName, isPlayer: false, score, artistId: e.artistId, acclaim: ac });
      }
    }
    const wVideo = pickWinner(videoCands);
    if (wVideo) {
      shows.push({
        id: `aw_vma_video_${year}`,
        body: "vma",
        bodyName: "MTV \u97F3\u4E50\u5F55\u5F71\u5E26\u5927\u5956 (VMA)",
        category: "\u5E74\u5EA6\u97F3\u4E50\u5F55\u5F71\u5E26",
        winnerKind: "single",
        winnerName: wVideo.name,
        artistName: wVideo.artistName,
        labelId: wVideo.entry.labelId,
        labelName: wVideo.labelName,
        isPlayer: wVideo.isPlayer,
        releaseId: wVideo.releaseId,
        artistId: wVideo.artistId,
        detail: "\u89C6\u89C9\u4E0E\u7C89\u4E1D\u70ED\u5EA6\u53CC\u51A0",
        nominees: nomineesOf(videoCands)
      });
    }
    const vmaArtistCands = [...artistAgg.values()].map((a) => ({ name: a.name, artistName: a.name, labelName: a.labelName, isPlayer: a.isPlayer, labelId: a.labelId, artistId: a.artistId, score: a.points * (a.singlePoints > a.albumPoints * 0.8 ? 1.05 : 0.98) + rng.range(-600, 600) }));
    const wVmaArtist = vmaArtistCands.slice().sort((a, b) => b.score - a.score)[0];
    if (wVmaArtist) {
      shows.push({
        id: `aw_vma_artist_${year}`,
        body: "vma",
        bodyName: "MTV \u97F3\u4E50\u5F55\u5F71\u5E26\u5927\u5956 (VMA)",
        category: "\u5E74\u5EA6\u827A\u4EBA",
        winnerKind: "artist",
        winnerName: wVmaArtist.name,
        artistName: wVmaArtist.name,
        labelId: wVmaArtist.labelId,
        labelName: wVmaArtist.labelName,
        isPlayer: wVmaArtist.isPlayer,
        artistId: wVmaArtist.artistId,
        detail: "\u5E74\u5EA6\u4EBA\u6C14\u4E0E\u89C6\u89C9\u5F71\u54CD\u529B\u7B2C\u4E00",
        nominees: vmaArtistCands.slice().sort((a, b) => b.score - a.score).slice(0, 5).map((x) => ({ name: x.name, artistName: x.artistName, labelName: x.labelName, isPlayer: x.isPlayer }))
      });
    }
  }
  if (year >= AMA_FROM) {
    const topArtist = [...artistAgg.values()].sort((a, b) => b.points - a.points)[0];
    if (topArtist) {
      shows.push({
        id: `aw_ama_artist_${year}`,
        body: "ama",
        bodyName: "\u5168\u7F8E\u97F3\u4E50\u5956 (AMA)",
        category: "\u5E74\u5EA6\u827A\u4EBA",
        winnerKind: "artist",
        winnerName: topArtist.name,
        artistName: topArtist.name,
        labelId: topArtist.labelId,
        labelName: topArtist.labelName,
        isPlayer: topArtist.isPlayer,
        artistId: topArtist.artistId,
        detail: "\u5E74\u5EA6\u699C\u5355\u603B\u79EF\u5206\u7B2C\u4E00",
        nominees: [...artistAgg.values()].sort((a, b) => b.points - a.points).slice(0, 5).map((x) => ({ name: x.name, artistName: x.name, labelName: x.labelName, isPlayer: x.isPlayer }))
      });
    }
    if (topSingles[0]) {
      const e = topSingles[0];
      shows.push({
        id: `aw_ama_song_${year}`,
        body: "ama",
        bodyName: "\u5168\u7F8E\u97F3\u4E50\u5956 (AMA)",
        category: "\u6700\u53D7\u6B22\u8FCE\u5355\u66F2",
        winnerKind: "single",
        winnerName: e.title,
        artistName: e.artist,
        labelId: e.labelId,
        labelName: e.labelName,
        isPlayer: e.isPlayer,
        releaseId: e.releaseId,
        artistId: e.artistId,
        detail: "\u5E74\u5EA6\u5355\u66F2\u699C\u79EF\u5206\u7B2C\u4E00",
        nominees: topSingles.slice(0, 5).map((x) => ({ name: x.title, artistName: x.artist, labelName: x.labelName, isPlayer: x.isPlayer }))
      });
    }
    if (topAlbums[0]) {
      const e = topAlbums[0];
      shows.push({
        id: `aw_ama_album_${year}`,
        body: "ama",
        bodyName: "\u5168\u7F8E\u97F3\u4E50\u5956 (AMA)",
        category: "\u6700\u53D7\u6B22\u8FCE\u4E13\u8F91",
        winnerKind: "album",
        winnerName: e.title,
        artistName: e.artist,
        labelId: e.labelId,
        labelName: e.labelName,
        isPlayer: e.isPlayer,
        releaseId: e.releaseId,
        artistId: e.artistId,
        detail: "\u5E74\u5EA6\u4E13\u8F91\u699C\u79EF\u5206\u7B2C\u4E00",
        nominees: topAlbums.slice(0, 5).map((x) => ({ name: x.title, artistName: x.artist, labelName: x.labelName, isPlayer: x.isPlayer }))
      });
    }
  }
  const ySong = topSingles[0];
  const yAlbum = topAlbums[0];
  const topArtistEntry = [...artistAgg.values()].sort((a, b) => b.points - a.points)[0];
  const newArtistShow = shows.find((x) => x.body === "grammy" && x.category === "\u6700\u4F73\u65B0\u4EBA");
  const awards = {
    songOfYear: ySong ? { title: ySong.title, artist: ySong.artist, labelName: ySong.labelName, isPlayer: ySong.isPlayer, points: round(ySong.points) } : { title: "\u2014", artist: "\u2014", labelName: "\u2014", isPlayer: false, points: 0 },
    albumOfYear: yAlbum ? { title: yAlbum.title, artist: yAlbum.artist, labelName: yAlbum.labelName, isPlayer: yAlbum.isPlayer, points: round(yAlbum.points) } : { title: "\u2014", artist: "\u2014", labelName: "\u2014", isPlayer: false, points: 0 },
    artistOfYear: topArtistEntry ? { artist: topArtistEntry.name, labelName: topArtistEntry.labelName, isPlayer: topArtistEntry.isPlayer, points: round(topArtistEntry.points) } : { artist: "\u2014", labelName: "\u2014", isPlayer: false, points: 0 },
    bestNewArtist: newArtistShow ? { artist: newArtistShow.winnerName, labelName: newArtistShow.labelName, isPlayer: newArtistShow.isPlayer, points: 0 } : { artist: "\u2014", labelName: "\u2014", isPlayer: false, points: 0 },
    shows
  };
  const archive = { year, singles: topSingles, albums: topAlbums, awards };
  const playerSinglePos = topSingles.findIndex((x) => x.isPlayer);
  const playerAlbumPos = topAlbums.findIndex((x) => x.isPlayer);
  const playerAwardsWon = shows.filter((x) => x.isPlayer).map((x) => `${x.bodyName} \xB7 ${x.category}`);
  const headline = ySong ? ySong.isPlayer ? `\u300A${ySong.title}\u300B\u6210\u4E3A ${year} \u5E74\u5EA6\u51A0\u519B\u5355\u66F2\uFF01` : `${year} \u5E74\u5EA6\u51A0\u519B\u5355\u66F2\uFF1A${ySong.artist}\u300A${ySong.title}\u300B` : `${year} \u5E74\u5EA6\u603B\u7ED3`;
  const summary = {
    year,
    yearEndSingle: ySong,
    yearEndAlbum: yAlbum,
    singlesTop10: topSingles.slice(0, 10),
    albumsTop10: topAlbums.slice(0, 10),
    awards,
    cashEnd: round(s.label.cash),
    netWorthChange: s.finance.history.length ? round(s.finance.history[s.finance.history.length - 1].net) : 0,
    playerSinglesOnYearEnd: topSingles.filter((x) => x.isPlayer).length,
    playerAlbumsOnYearEnd: topAlbums.filter((x) => x.isPlayer).length,
    playerBestSingle: playerSinglePos >= 0 ? { title: topSingles[playerSinglePos].title, artist: topSingles[playerSinglePos].artist, pos: playerSinglePos + 1, points: round(topSingles[playerSinglePos].points) } : void 0,
    playerBestAlbum: playerAlbumPos >= 0 ? { title: topAlbums[playerAlbumPos].title, artist: topAlbums[playerAlbumPos].artist, pos: playerAlbumPos + 1, points: round(topAlbums[playerAlbumPos].points) } : void 0,
    playerAwardsWon,
    headline
  };
  return { archive, summary };
}
function applyAwardEffects(s, shows) {
  const year = s.date.year - 1;
  for (const aw of shows) {
    if (aw.isPlayer) {
      const isMajor = ["\u5E74\u5EA6\u4E13\u8F91", "\u5E74\u5EA6\u6B4C\u66F2", "\u5E74\u5EA6\u97F3\u4E50\u5F55\u5F71\u5E26", "\u5E74\u5EA6\u827A\u4EBA"].includes(aw.category);
      const artist = aw.artistId ? findArtistById(s, aw.artistId) : s.artists.find((a) => a.name === aw.artistName) ?? s.artists.find((a) => a.name === aw.winnerName);
      if (artist) {
        artist.history.awards += 1;
        artist.fame = clamp(artist.fame + (isMajor ? 4.5 : 2.5), 0, 100);
        artist.happiness = clamp(artist.happiness + (isMajor ? 10 : 6), 0, 100);
        artist.loyalty = clamp(artist.loyalty + 5, 0, 100);
        artist.buzz = clamp((artist.buzz ?? 30) + (isMajor ? 14 : 8), 0, 100);
        artist.publicRep = clamp((artist.publicRep ?? 55) + (aw.body === "grammy" ? 5 : 3), 0, 100);
        artist.fandomRep = clamp((artist.fandomRep ?? 55) + (aw.body === "vma" ? 5 : 3), 0, 100);
        if (aw.category === "\u6700\u4F73\u65B0\u4EBA") addFans(artist, 1.12, 0.1, 0.02);
        else addFans(artist, isMajor ? 1.08 : 1.04, isMajor ? 0.1 : 0.05, 0.01);
      }
      s.label.fame = clamp(s.label.fame + (isMajor ? 2.6 : 1.4), 0, 100);
      s.records.awards.unshift({ year, name: `${aw.bodyName} \xB7 ${aw.category}`, detail: `${aw.winnerName}${aw.artistName && aw.artistName !== aw.winnerName ? `\uFF08${aw.artistName}\uFF09` : ""}` });
      if (s.records.awards.length > 60) s.records.awards.length = 60;
      if (aw.releaseId) {
        const rel = findReleaseById(s, aw.releaseId);
        if (rel) {
          applySalesBoost(rel, { weeks: 4, mult: isMajor ? 1.24 : 1.16, label: `${aw.bodyName.split(" ")[0]}\u83B7\u5956\u6548\u5E94` });
          applyStreamBoost(rel, { weeks: 5, mult: isMajor ? 1.26 : 1.16, label: `${aw.bodyName.split(" ")[0]}\u83B7\u5956\u6548\u5E94` });
          rel.heat = clamp(rel.heat + (isMajor ? 12 : 8), 0, 100);
          if (rel.status === "catalog") rel.status = "active";
        }
      }
      news(s, `\u{1F3C6} ${aw.artistName ?? ""} \u8363\u83B7 ${aw.bodyName}\u300C${aw.category}\u300D${aw.winnerKind !== "artist" ? `\uFF1A\u300A${aw.winnerName}\u300B` : ""}`, "good", `\u5E74\u5EA6\u76DB\u5178\u4F20\u6765\u6377\u62A5\uFF1A${aw.labelName} \u65D7\u4E0B${aw.artistName ?? aw.winnerName}\u51ED\u501F\u300A${aw.winnerName}\u300B\u62FF\u4E0B${aw.bodyName}\u300C${aw.category}\u300D\u3002\u83B7\u5956\u6548\u5E94\u5C06\u5E26\u52A8\u4F5C\u54C1\u9500\u91CF\u4E0E\u6D41\u5A92\u4F53\u4E0A\u6DA8\uFF01`, "player", "\u{1F3C6}");
    } else {
      const lbl = rivalLabelOf(s, aw.labelId);
      if (lbl) {
        lbl.prestige = clamp(lbl.prestige + (aw.category === "\u5E74\u5EA6\u4E13\u8F91" ? 2.2 : 1.2), 20, 100);
        if (aw.category === "\u5E74\u5EA6\u4E13\u8F91") lbl.albumsWon += 1;
      }
      const isMajor = ["\u5E74\u5EA6\u4E13\u8F91", "\u5E74\u5EA6\u6B4C\u66F2", "\u5E74\u5EA6\u97F3\u4E50\u5F55\u5F71\u5E26", "\u5E74\u5EA6\u827A\u4EBA"].includes(aw.category);
      if (isMajor) {
        news(s, `\u{1F396}\uFE0F ${aw.bodyName}\uFF1A${aw.artistName ?? aw.winnerName} \u51ED\u300A${aw.winnerName}\u300B\u83B7\u300C${aw.category}\u300D`, "info", `${aw.labelName} \u65D7\u4E0B ${aw.artistName ?? aw.winnerName} \u62FF\u4E0B${aw.bodyName}\u300C${aw.category}\u300D\u3002`, "rival", "\u{1F396}\uFE0F");
      }
    }
  }
}
function buildDecadeArchive(s, decadeStart) {
  const singles = Object.values(s.accumulators.decadeSingles).sort((a, b) => b.points - a.points).slice(0, 50);
  const albums = Object.values(s.accumulators.decadeAlbums).sort((a, b) => b.points - a.points).slice(0, 50);
  return { decade: decadeStart, singles, albums };
}

// src/game/sim.ts
init_releases();
init_events();
init_regioncharts();
init_revieweco();
init_chartarchive();

// src/game/discounts.ts
init_rng();
init_releases();
var COOLDOWN_BY_SCOPE = { release: 6, catalog: 8, merch: 6, d2c: 6, bundle: 8, tour: 6 };
function processDiscounts(s) {
  for (const rel of s.releases) {
    if (rel.discount) {
      rel.discount.weeksLeft -= 1;
      if (rel.discount.weeksLeft <= 0) delete rel.discount;
    }
  }
  if (s.storeDiscounts && s.storeDiscounts.length) {
    for (const d of s.storeDiscounts) d.weeksLeft -= 1;
    const expired = s.storeDiscounts.filter((d) => d.weeksLeft <= 0);
    s.storeDiscounts = s.storeDiscounts.filter((d) => d.weeksLeft > 0);
    for (const d of expired) {
      if (s.discountCooldowns) s.discountCooldowns[d.scope] = Math.max(s.discountCooldowns[d.scope] ?? 0, s.date.absWeek + COOLDOWN_BY_SCOPE[d.scope]);
    }
  }
}

// src/game/japanplan.ts
init_rng();
init_releases();
init_releases();
var KIND_LABEL = { single: "\u5355\u66F2", album: "\u4E13\u8F91/EP", live: "\u73B0\u573A\u4E13\u8F91", remix: "\u6DF7\u97F3\u4E13\u8F91" };
function executeJapanPlans(s, rng) {
  const plans = s.japanPlans;
  if (!plans || plans.length === 0) return;
  const absWeek = s.date.absWeek;
  for (const plan of plans) {
    if (!plan.active) continue;
    const artist = s.artists.find((a) => a.id === plan.artistId);
    if (!artist) {
      plan.active = false;
      plan.endedReason = "\u827A\u4EBA\u5DF2\u79BB\u961F";
      continue;
    }
    if (artist.rehab) {
      for (const it of plan.items) if (!it.done && !it.cancelled && it.targetAbsWeek <= absWeek) it.targetAbsWeek = absWeek + 1;
      continue;
    }
    for (const it of plan.items) {
      if (it.done || it.cancelled || it.targetAbsWeek > absWeek) continue;
      const p = s.projects.find((x) => x.id === it.projectId);
      if (!p) {
        it.done = true;
        it.cancelled = true;
        it.note = "\u4F01\u5212\u4E0D\u5B58\u5728\uFF0C\u5DF2\u53D6\u6D88";
        continue;
      }
      if (it.kind === "single") {
        if (p.status !== "finished" && p.status !== "released") {
          it.targetAbsWeek = absWeek + 1;
          it.note = "\u4F01\u5212\u5C1A\u672A\u5B8C\u6210\uFF0C\u987A\u5EF6 1 \u5468";
          continue;
        }
        const res = createSingleRelease(s, rng, p.id, it.trackId ?? "", { salesPlan: "wide", campaignAuto: true });
        if (res.ok && res.release) {
          it.done = true;
          it.releaseId = res.release.id;
          it.title = res.release.title;
          const shotNo = plan.items.filter((x) => x.done && !x.cancelled).length;
          it.note = `\u5DF2\u4F5C\u4E3A\u7B2C ${shotNo} \u5F39\u53D1\u884C`;
          news(
            s,
            `\u{1F1EF}\u{1F1F5} \u65E5\u672C\u8FDE\u53D1\u4F01\u5212\u300C${plan.title}\u300D\u7B2C ${shotNo} \u5F39\uFF1A\u300A${res.release.title}\u300B\u53D1\u884C`,
            "good",
            `${artist.name} \u7684\u65E5\u672C\u8FDE\u53D1\u4F01\u5212\u6309\u6392\u671F\u63A8\u51FA\u7B2C ${shotNo} \u5F39\uFF08${KIND_LABEL[it.kind]}\uFF09\u300A${res.release.title}\u300B\u30024 \u5468\u5185\u8FDE\u7EED\u53D1\u884C\u4F1A\u8BA1\u5165\u540C\u4E00\u8FDE\u53D1\u4F01\u5212\uFF0C\u51B2\u51FB 3 / 6 / 12 \u5F39\u91CC\u7A0B\u7891\uFF1B\u6CE8\u610F\u522B\u8D76\u5DE5\u900F\u652F\u5356\u6C14\u3002`,
            "player",
            "\u{1F1EF}\u{1F1F5}"
          );
        } else {
          it.done = true;
          it.cancelled = true;
          it.note = `\u53D1\u884C\u5931\u8D25\uFF1A${res.error ?? "\u672A\u77E5\u539F\u56E0"}`;
          news(s, `\u26A0\uFE0F \u65E5\u672C\u8FDE\u53D1\u4F01\u5212\u300C${plan.title}\u300D\u5F39\u6B21\u672A\u80FD\u53D1\u884C`, "bad", `\u300A${it.title}\u300B\u81EA\u52A8\u53D1\u884C\u5931\u8D25\uFF1A${res.error ?? "\u672A\u77E5\u539F\u56E0"}\u3002\u8BE5\u5F39\u5DF2\u8DF3\u8FC7\u3002`, "player", "\u26A0\uFE0F");
        }
      } else {
        if (p.releaseId) {
          it.done = true;
          it.cancelled = true;
          it.note = "\u8BE5\u4E13\u8F91\u5DF2\u53D1\u884C\u8FC7\uFF0C\u5DF2\u8DF3\u8FC7";
          continue;
        }
        if (p.status !== "finished") {
          it.targetAbsWeek = absWeek + 1;
          it.note = "\u4F01\u5212\u5C1A\u672A\u5B8C\u6210\uFF0C\u987A\u5EF6 1 \u5468";
          continue;
        }
        const res = createAlbumRelease(s, rng, p.id, { campaignAuto: true });
        if (res.ok && res.release) {
          it.done = true;
          it.releaseId = res.release.id;
          it.title = res.release.title;
          const shotNo = plan.items.filter((x) => x.done && !x.cancelled).length;
          it.note = `\u5DF2\u4F5C\u4E3A\u7B2C ${shotNo} \u5F39\u53D1\u884C`;
          news(
            s,
            `\u{1F1EF}\u{1F1F5} \u65E5\u672C\u8FDE\u53D1\u4F01\u5212\u300C${plan.title}\u300D\u7B2C ${shotNo} \u5F39\uFF1A\u300A${res.release.title}\u300B\u53D1\u884C`,
            "good",
            `${artist.name} \u7684\u65E5\u672C\u8FDE\u53D1\u4F01\u5212\u6309\u6392\u671F\u63A8\u51FA\u7B2C ${shotNo} \u5F39\uFF08${KIND_LABEL[it.kind]}\uFF09\u300A${res.release.title}\u300B\u30024 \u5468\u5185\u8FDE\u7EED\u53D1\u884C\u4F1A\u8BA1\u5165\u540C\u4E00\u8FDE\u53D1\u4F01\u5212\uFF0C\u51B2\u51FB 3 / 6 / 12 \u5F39\u91CC\u7A0B\u7891\uFF1B\u6CE8\u610F\u522B\u8D76\u5DE5\u900F\u652F\u5356\u6C14\u3002`,
            "player",
            "\u{1F1EF}\u{1F1F5}"
          );
        } else {
          it.done = true;
          it.cancelled = true;
          it.note = `\u53D1\u884C\u5931\u8D25\uFF1A${res.error ?? "\u672A\u77E5\u539F\u56E0"}`;
          news(s, `\u26A0\uFE0F \u65E5\u672C\u8FDE\u53D1\u4F01\u5212\u300C${plan.title}\u300D\u5F39\u6B21\u672A\u80FD\u53D1\u884C`, "bad", `\u300A${it.title}\u300B\u81EA\u52A8\u53D1\u884C\u5931\u8D25\uFF1A${res.error ?? "\u672A\u77E5\u539F\u56E0"}\u3002\u8BE5\u5F39\u5DF2\u8DF3\u8FC7\u3002`, "player", "\u26A0\uFE0F");
        }
      }
    }
    const pending = plan.items.filter((it) => !it.done && !it.cancelled).length;
    if (pending === 0) {
      const okCount = plan.items.filter((it) => it.done && !it.cancelled).length;
      plan.active = false;
      plan.endedReason = okCount > 0 ? "\u5168\u90E8\u8FDE\u53D1\u4F5C\u54C1\u5DF2\u53D1\u884C" : "\u6CA1\u6709\u6210\u529F\u53D1\u884C\u7684\u5F39\u6B21";
      news(s, `\u{1F3C1} ${artist.name}\u300C${plan.title}\u300D${plan.endedReason}`, okCount > 0 ? "good" : "info", `\u5171\u6392\u671F ${plan.items.length} \u5F39\uFF0C\u6210\u529F\u53D1\u884C ${okCount} \u5F39\u3002\u65E5\u672C\u8FDE\u53D1\u7EAA\u5F55\u4E0E\u5356\u6C14\u53D8\u5316\u53EF\u5728\u300C\u65E5\u672C\u4F01\u5212\u300D\u9875\u67E5\u770B\u3002`, "player", "\u{1F3C1}");
    }
  }
  if (plans.length > 30) s.japanPlans = plans.slice(-30);
}

// src/game/sim.ts
init_radioformats();

// src/game/renpatsu.ts
init_rng();
init_releases();
init_regioncharts();
var RENPATSU_MILESTONES = [3, 6, 12];
var RENPATSU_GAP_WEEKS = 4;
function milestoneReward(n) {
  if (n >= 12) return { name: "12 \u8FDE\u53D1 \xB7 \u4E50\u575B\u4F20\u8BF4", buzz: 22, baiqi: 12, fame: 4, salesMult: 1.4, weeks: 4, fanRep: 3, desc: "\u4E00\u5E74\u5341\u4E8C\u5F39\u4E0D\u95F4\u65AD\uFF1A\u5168\u65E5\u672C\u90FD\u5728\u7B49\u4F60\u7684\u4E0B\u4E00\u5F20\u5355\u66F2\uFF0C\u8BDD\u9898\u4E0E\u5356\u6C14\u88AB\u63A8\u5230\u9876\u70B9\uFF08\u9500\u91CF \xD71.4 / 4 \u5468\uFF09\u3002" };
  if (n >= 6) return { name: "6 \u8FDE\u53D1 \xB7 \u4F01\u5212\u5F15\u7206", buzz: 15, baiqi: 9, fame: 2.5, salesMult: 1.3, weeks: 3, fanRep: 2, desc: "\u534A\u5E74\u516D\u8FDE\u53D1\u8282\u594F\u7A33\u5065\uFF1A\u671F\u5F85\u611F\u7D2F\u79EF\u6210\u60EF\u6027\u6536\u89C6/\u6536\u542C\uFF0C\u4F01\u5212\u6B63\u5F0F\u5F15\u7206\uFF08\u9500\u91CF \xD71.3 / 3 \u5468\uFF09\u3002" };
  return { name: "3 \u8FDE\u53D1 \xB7 \u52BF\u5934\u5F15\u7206", buzz: 10, baiqi: 6, fame: 1.5, salesMult: 1.2, weeks: 2, fanRep: 1.2, desc: "\u4E09\u5F39\u8FDE\u53D1\u8282\u594F\u6253\u51FA\u6765\u4E86\uFF1A\u6B4C\u8FF7\u5F00\u59CB\u8FFD\u7740\u7B49\u4E0B\u4E00\u5355\uFF08\u9500\u91CF \xD71.2 / 2 \u5468\uFF09\u3002" };
}
function ensureRenpatsu(s) {
  if (!s.renpatsu) s.renpatsu = [];
  return s.renpatsu;
}
function processRenpatsu(s) {
  const plans = ensureRenpatsu(s);
  const absWeek = s.date.absWeek;
  const year = s.date.year;
  const week = s.date.week;
  for (const p of plans) {
    if (!p.active) continue;
    if (absWeek - p.lastAbsWeek > RENPATSU_GAP_WEEKS) {
      p.active = false;
      p.endedReason = "\u8FDE\u7EED 4 \u5468\u6CA1\u6709\u65B0\u5355\u66F2\uFF0C\u4F01\u5212\u81EA\u7136\u6536\u5B98";
      const artist = s.artists.find((a) => a.id === p.artistId);
      if (p.count >= 3) news(s, `\u{1F3C1} ${artist?.name ?? "\u827A\u4EBA"}\u300C${p.title}\u300D\u4EE5\u7B2C ${p.count} \u5F39\u6536\u5B98`, "info", `\u8FDE\u53D1\u4F01\u5212\u8FDE\u7EED ${p.count} \u5F39\u3001\u7D2F\u8BA1\u52BF\u5934 ${p.momentum >= 0 ? "+" : ""}${p.momentum}\u3001\u8FDE\u53D1\u75B2\u52B3 ${Math.round(p.fatigue)}\uFF1B\u8D85\u8FC7 ${RENPATSU_GAP_WEEKS} \u5468\u6CA1\u6709\u65B0\u5355\u66F2\uFF0C\u4F01\u5212\u544A\u4E00\u6BB5\u843D\u3002`, "player", "\u{1F3C1}");
    }
  }
  const fresh = s.releases.filter((r) => (r.kind === "single" || r.kind === "album") && r.launched && r.releaseAbsWeek === absWeek && !r.soldCatalog && !r.editionType && r.category !== "dvd");
  for (const rel of fresh) {
    const artist = s.artists.find((a) => a.id === rel.artistId);
    if (!artist) continue;
    const project = findProjectById(s, rel.projectId);
    const relTracks = project ? project.tracks.filter((t) => rel.trackIds.includes(t.id)) : [];
    const avgQ = relTracks.length ? relTracks.reduce((tt, x) => tt + ((x.hook ?? 60) * 0.4 + (x.quality ?? 60) * 0.6), 0) / relTracks.length : 62;
    const quality = Math.round(avgQ);
    const firstWeekUnits = Math.round(rel.metrics.units ?? 0);
    let plan = plans.find((p) => p.artistId === artist.id && p.active);
    if (plan && absWeek - plan.lastAbsWeek > RENPATSU_GAP_WEEKS) plan.active = false;
    if (!plan || !plan.active) {
      plan = {
        id: `rp${s.seq++}`,
        artistId: artist.id,
        title: `${artist.name} ${year} \u8FDE\u53D1\u4F01\u5212`,
        count: 0,
        startYear: year,
        startAbsWeek: absWeek,
        lastAbsWeek: absWeek,
        momentum: 0,
        fatigue: 0,
        milestonesHit: [],
        active: true,
        shots: []
      };
      plans.push(plan);
    }
    const prev = plan.shots[plan.shots.length - 1];
    const gapWeeks = prev ? absWeek - prev.absWeek : 0;
    const fresh2 = fresh.filter((r) => r.artistId === artist.id);
    plan.count += 1;
    const shot = {
      releaseId: rel.id,
      title: rel.title,
      absWeek,
      year,
      week,
      firstWeekUnits,
      quality,
      gapWeeks,
      trend: "flat",
      rushed: false,
      note: ""
    };
    if (prev) {
      const rushed = gapWeeks <= 1 || quality < prev.quality - 8;
      const unitsUp = prev.firstWeekUnits > 0 ? firstWeekUnits >= prev.firstWeekUnits * 0.95 : firstWeekUnits > 0;
      const unitsDown = prev.firstWeekUnits > 0 && firstWeekUnits < prev.firstWeekUnits * 0.8;
      const qualityUp = quality >= prev.quality - 2;
      let trend = "flat";
      if (!rushed && unitsUp && qualityUp) trend = "up";
      else if (rushed || unitsDown && quality <= prev.quality + 3) trend = "down";
      shot.trend = trend;
      shot.rushed = rushed;
      if (trend === "up") {
        plan.momentum += 1;
        plan.fatigue = Math.max(0, plan.fatigue - 1.5);
        shot.note = `\u7B2C ${plan.count} \u5F39\u5EF6\u7EED\u4E0A\u5347\u52BF\u5934\uFF08\u52BF\u5934 +1\uFF09`;
      } else if (trend === "down") {
        plan.momentum -= 1;
        plan.fatigue += 2 + plan.count * 0.35;
        const b0 = japanBaiqiOf(artist);
        const drop = clamp(2.5 + plan.count * 0.35 + (rushed ? 1.5 : 0), 2, 14);
        artist.japanBaiqi = clamp(b0 - drop, 0, 100);
        artist.fatigue = clamp((artist.fatigue ?? 10) + 5 + plan.count * 0.4, 0, 100);
        artist.energy = clamp(artist.energy - 4, 0, 100);
        artist.stress = clamp(artist.stress + 4, 0, 100);
        shot.note = `${rushed ? "\u8D76\u5DE5\u8FDE\u53D1" : "\u9500\u91CF/\u8D28\u91CF\u56DE\u843D"}\uFF1A\u52BF\u5934 -1\uFF0C\u5356\u6C14 -${Math.round(drop * 10) / 10}\uFF08${Math.round(b0)}\u2192${Math.round(artist.japanBaiqi)}\uFF09\uFF0C\u75B2\u52B3\u4E0A\u6DA8`;
        news(
          s,
          `\u{1F4C9} ${artist.name} \u8FDE\u53D1\u4F01\u5212\u7B2C ${plan.count} \u5F39${rushed ? "\u88AB\u6307\u8D76\u5DE5\u900F\u652F" : "\u70ED\u5EA6\u56DE\u843D"}`,
          "bad",
          `${plan.title} \u7B2C ${plan.count} \u5F39\u300A${rel.title}\u300B${rushed ? `\u8DDD\u4E0A\u4E00\u5F39\u4EC5 ${gapWeeks} \u5468/\u8D28\u91CF\u660E\u663E\u4E0B\u6ED1\uFF0C\u88AB\u6B4C\u8FF7\u5410\u69FD\u201C\u91CF\u4EA7\u8D76\u5DE5\u201D` : `\u9996\u5468\u9500\u91CF\u7EA6 ${firstWeekUnits.toLocaleString()}\uFF0C\u660E\u663E\u4E0D\u53CA\u4E0A\u4E00\u5F39`}\uFF1A\u52BF\u5934 -1\uFF0C\u65E5\u672C\u5356\u6C14\u964D\u81F3 ${Math.round(artist.japanBaiqi)}\uFF0C\u8FDE\u53D1\u75B2\u52B3\u7D2F\u8BA1 ${Math.round(plan.fatigue)}\u3002${plan.momentum <= -2 ? "\u4F01\u5212\u5DF2\u88AB\u5224\u5B9A\u900F\u652F\u5931\u6548\uFF0C\u5FEB\u505C\u4E00\u505C\u8BA9\u827A\u4EBA\u4F11\u6574\uFF01" : "\u518D\u8FD9\u6837\u4E0B\u53BB\u4F1A\u900F\u652F\u5356\u6C14\u4E0E\u53E3\u7891\u3002"}`,
          "player",
          "\u{1F4C9}"
        );
      } else {
        plan.fatigue += 0.5;
        shot.note = "\u8868\u73B0\u6301\u5E73\uFF0C\u52BF\u5934\u7EF4\u6301";
      }
    } else {
      shot.note = "\u8FDE\u53D1\u4F01\u5212\u7B2C 1 \u5F39\u542F\u52A8";
      news(s, `\u{1F501} ${artist.name} \u542F\u52A8\u8FDE\u53D1\u4F01\u5212\u300A${plan.title}\u300B`, "info", `\u7B2C 1 \u5F39\u300A${rel.title}\u300B\u9996\u53D1\uFF08\u9996\u5468\u7EA6 ${firstWeekUnits.toLocaleString()}\uFF09\uFF1A${RENPATSU_GAP_WEEKS} \u5468\u5185\u518D\u53D1\u65B0\u5355\u66F2\u5C31\u4F1A\u8BA1\u5165\u540C\u4E00\u4F01\u5212\u300C\u7B2C N \u5F39\u300D\u30023 / 6 / 12 \u5F39\u4E14\u52BF\u5934\u5411\u4E0A\u4F1A\u5F15\u7206\u4F01\u5212\uFF08\u8BDD\u9898\u3001\u5356\u6C14\u3001\u9500\u91CF\u52A0\u6210\uFF09\uFF1B\u4E0B\u6ED1\u6216\u8D76\u5DE5\u4F1A\u900F\u652F\u5356\u6C14\u3001\u7D2F\u79EF\u75B2\u52B3\u3002`, "player", "\u{1F501}");
    }
    plan.lastAbsWeek = absWeek;
    plan.shots.push(shot);
    if (plan.shots.length > 24) plan.shots.shift();
    if (RENPATSU_MILESTONES.includes(plan.count)) {
      if (plan.momentum >= 0) {
        const rw = milestoneReward(plan.count);
        plan.milestonesHit.push(plan.count);
        artist.buzz = clamp((artist.buzz ?? 25) + rw.buzz, 0, 100);
        artist.japanBaiqi = clamp(japanBaiqiOf(artist) + rw.baiqi, 0, 100);
        artist.fame = clamp(artist.fame + rw.fame, 0, 100);
        artist.fandomRep = clamp((artist.fandomRep ?? 55) + rw.fanRep, 0, 100);
        artist.cooldowns["jpChartTop"] = absWeek;
        rel.heat = clamp(rel.heat + 8, 0, 100);
        rel.salesBoost = { weeksLeft: rw.weeks, mult: rw.salesMult, label: `\u8FDE\u53D1\u4F01\u5212 ${plan.count} \u5F39\u5F15\u7206` };
        rel.viralBoost = { weeksLeft: rw.weeks, streamMult: 1 + (rw.salesMult - 1) * 0.7, heatBoost: 1.2, label: `\u8FDE\u53D1\u4F01\u5212 ${plan.count} \u5F39` };
        shot.note += `\uFF1B\u{1F389} ${rw.name}\uFF1A${rw.desc}`;
        news(s, `\u{1F386} ${artist.name} \u8FDE\u53D1\u4F01\u5212\u8FBE\u6210 ${plan.count} \u5F39\uFF1A${rw.name}\uFF01`, "good", `${plan.title} \u7B2C ${plan.count} \u5F39\u300A${rel.title}\u300B\u89E6\u53D1\u91CC\u7A0B\u7891\uFF1A${rw.desc} \u8BDD\u9898 +${rw.buzz}\u3001\u65E5\u672C\u5356\u6C14 +${rw.baiqi}\u3001\u77E5\u540D\u5EA6 +${rw.fame}\u3002`, "player", "\u{1F386}");
      } else {
        news(s, `\u{1F635} ${artist.name} \u8FDE\u53D1\u4F01\u5212\u7B2C ${plan.count} \u5F39\u91CC\u7A0B\u7891\u53D8\u6210\u201C\u900F\u652F\u8B66\u62A5\u201D`, "bad", `${plan.title} \u51B2\u5230\u7B2C ${plan.count} \u5F39\u65F6\u52BF\u5934\u5DF2\u8F6C\u4E3A ${plan.momentum}\uFF1A\u8FDE\u53D1\u6CA1\u6709\u6362\u6765\u671F\u5F85\uFF0C\u53CD\u800C\u628A\u5356\u6C14\u4E0E\u4F53\u529B\u900F\u652F\u6B86\u5C3D\uFF0C\u6B4C\u8FF7\u51FA\u73B0\u660E\u663E\u5BA1\u7F8E\u75B2\u52B3\u3002`, "player", "\u{1F635}");
      }
    }
    if (plan.count > 12) {
      plan.fatigue += 2.5;
      artist.fatigue = clamp((artist.fatigue ?? 10) + 4, 0, 100);
      shot.note += "\uFF1B\u8D85\u8FC7 12 \u5F39\u540E\u75B2\u52B3\u4E0E\u8FB9\u9645\u9012\u51CF\u52A0\u5267";
    }
    if (plan.momentum <= -2) {
      plan.active = false;
      plan.endedReason = "\u52BF\u5934\u8FDE\u7EED\u4E0B\u6ED1\uFF08\u900F\u652F\uFF09\uFF0C\u4F01\u5212\u5931\u6548";
      news(s, `\u{1F9EF} ${artist.name} \u8FDE\u53D1\u4F01\u5212\u56E0\u900F\u652F\u5931\u6548`, "bad", `${plan.title} \u8FDE\u7EED\u4E0B\u6ED1\u88AB\u5224\u5B9A\u900F\u652F\uFF0C\u4F01\u5212\u4E2D\u6B62\uFF1A\u5356\u6C14\u4E0E\u75B2\u52B3\u5DF2\u7ECF\u4EAE\u8D77\u7EA2\u706F\uFF0C\u5EFA\u8BAE\u6682\u505C\u53D1\u7247\u3001\u5148\u4F11\u6574\u6216\u9760\u5DE1\u6F14/\u8425\u9500\u56DE\u8840\u3002`, "player", "\u{1F9EF}");
    }
  }
  if (plans.length > 30) s.renpatsu = plans.slice(-30);
}

// src/game/charttools.ts
init_rng();
init_eras();
init_releases();
init_regioncharts();
function processChartTools(s) {
  for (const rel of s.releases) {
    if (rel.regionToolBoost) {
      rel.regionToolBoost.weeksLeft -= 1;
      if (rel.regionToolBoost.weeksLeft <= 0) delete rel.regionToolBoost;
    }
  }
}

// src/game/sim.ts
init_pressing();

// src/game/perf.ts
function compactStateWeekly(s) {
  const meta = s.regionChartsMeta;
  if (meta) {
    const cutoff = s.date.absWeek - 70;
    for (const k of Object.keys(meta)) {
      if (meta[k].lastAbs < cutoff) delete meta[k];
    }
  }
  for (const rel of s.releases) {
    const lr = rel.localReviews;
    if (lr && lr.length) {
      for (const b of lr) {
        if (b.quote) delete b.quote;
        if (!b.lang) b.lang = "en";
      }
    }
  }
  for (const p of s.projects) {
    if (p.notes && p.notes.length > 12) p.notes = p.notes.slice(-12);
  }
  for (const rel of s.releases) {
    if (rel.mvPlan && rel.mvPlan.views == null && rel.mvPlan.lyricViews == null && rel.mvPlan.officialTier == null && !rel.mvPlan.lyricReleased && !rel.mvPlan.officialReleased) {
      rel.mvPlan = void 0;
    }
  }
  for (const a of s.artists) {
    const tr = a.trend ??= [];
    if (tr.length && tr[tr.length - 1].w === s.date.absWeek) continue;
    tr.push({ w: s.date.absWeek, f: Math.round(a.fans), d: Math.round(a.diehardFans), b: Math.round(a.buzz ?? 0), fm: Math.round(a.fame), pr: Math.round(a.publicRep ?? 0), fr: Math.round(a.fandomRep ?? 0) });
    if (tr.length > 52) tr.splice(0, tr.length - 52);
  }
  const absW = s.date.absWeek;
  for (const rel of s.releases) {
    if (!rel.launched) continue;
    const age = absW - rel.releaseAbsWeek;
    if (rel.campaign?.auto && age > 80) {
      const lv = rel.campaign.levels;
      if (lv && Object.values(lv).some((v) => (v ?? 0) > 0)) rel.campaign.levels = {};
    }
    if (age > 132) {
      const manualPromo = rel.campaign && !rel.campaign.auto && Object.values(rel.campaign.levels ?? {}).some((v) => (v ?? 0) > 0);
      if (!manualPromo && rel.heat > 3) rel.heat = 3;
    }
  }
}

// src/game/finreport.ts
function weekLineFromReport(rep) {
  const merch = Math.round(rep.merchRevenue ?? 0);
  const tour = Math.round(rep.tourRevenue ?? 0);
  const bookingFee = Math.round(rep.bookingFeeRevenue ?? Math.max(0, rep.bookingRevenue - merch - tour));
  const catalog = Math.round(rep.catalogIncome ?? 0);
  const sales = Math.round(rep.salesRevenue - catalog);
  const streaming = Math.round(rep.streamingRevenue);
  const sponsor = Math.round(rep.sponsorRevenue ?? 0);
  const radioAd = Math.round(rep.radioAdRevenue);
  const sumKnown = sales + catalog + streaming + bookingFee + merch + tour + sponsor + radioAd + Math.round(rep.bookingRevenue - bookingFee - merch - tour);
  const otherRev = Math.round(rep.revenueTotal - sumKnown);
  return {
    sales,
    streaming,
    bookingFee,
    merch,
    tour,
    sponsor,
    radioAd,
    catalog,
    otherRev,
    manufacturing: Math.round(rep.manufacturing),
    royalties: Math.round(rep.royalties),
    promotion: Math.round(rep.promotion),
    production: Math.round(rep.production),
    salaries: Math.round(rep.salaries),
    rent: Math.round(rep.rent),
    interest: Math.round(rep.interest),
    otherCosts: Math.round(rep.otherCosts),
    mgmtRev: Math.round(rep.divisions.management.revenue),
    mgmtCost: Math.round(rep.divisions.management.costs),
    labelRev: Math.round(rep.divisions.label.revenue),
    labelCost: Math.round(rep.divisions.label.costs),
    corpRev: Math.round(rep.divisions.corporate.revenue),
    corpCost: Math.round(rep.divisions.corporate.costs)
  };
}
function emptyWeekLine() {
  return { sales: 0, streaming: 0, bookingFee: 0, merch: 0, tour: 0, sponsor: 0, radioAd: 0, catalog: 0, otherRev: 0, manufacturing: 0, royalties: 0, promotion: 0, production: 0, salaries: 0, rent: 0, interest: 0, otherCosts: 0, mgmtRev: 0, mgmtCost: 0, labelRev: 0, labelCost: 0, corpRev: 0, corpCost: 0 };
}
function addWeekLine(a, b) {
  const out = { ...a };
  for (const k of Object.keys(emptyWeekLine())) out[k] = a[k] + b[k];
  return out;
}
function recordFinanceWeekly(s, rep) {
  const line = weekLineFromReport(rep);
  s.finance.history.push({
    absWeek: rep.absWeek,
    year: rep.year,
    week: rep.week,
    cash: Math.round(rep.cashEnd),
    net: Math.round(rep.net),
    revenue: Math.round(rep.revenueTotal),
    costs: Math.round(rep.costTotal),
    lines: line
  });
  if (s.finance.history.length > 180) s.finance.history.shift();
  const yearly = s.finance.yearly ??= [];
  let y = yearly.find((x) => x.year === rep.year);
  if (!y) {
    y = { year: rep.year, weeks: 0, revenue: 0, costs: 0, net: 0, cashEnd: 0, lines: emptyWeekLine() };
    yearly.push(y);
    if (yearly.length > 90) yearly.shift();
  }
  y.weeks += 1;
  y.revenue = Math.round(y.revenue + rep.revenueTotal);
  y.costs = Math.round(y.costs + rep.costTotal);
  y.net = Math.round(y.net + rep.net);
  y.cashEnd = Math.round(rep.cashEnd);
  y.lines = addWeekLine(y.lines, line);
}

// src/game/artistplus.ts
init_rng();
init_eras();
init_conditions();
init_genres();
init_releases();
var PERSONAS = [
  { id: "clean", name: "\u6E05\u7EAF\u90BB\u5BB6", icon: "\u{1F33C}", desc: "\u5E72\u51C0\u3001\u4EB2\u5207\u7684\u90BB\u5BB6\u6C14\u8D28\uFF1A\u8DEF\u4EBA\u597D\u611F\u9AD8\uFF0C\u9002\u5408\u6D41\u884C/\u6C11\u8C23\u3002" },
  { id: "sexy", name: "\u6027\u611F\u9B45\u60D1", icon: "\u{1F525}", desc: "\u5927\u80C6\u5F20\u626C\u7684\u821E\u53F0\u9B45\u529B\uFF1A\u8BDD\u9898\u4E0E\u65F6\u5C1A\u8D44\u6E90\u591A\uFF0C\u4F46\u53EF\u80FD\u5F15\u90E8\u5206\u4FDD\u5B88\u53D7\u4F17\u53CD\u611F\u3002" },
  { id: "cool", name: "\u9177\u98D2\u51B7\u8273", icon: "\u{1F5A4}", desc: "\u9AD8\u51B7\u8DDD\u79BB\u611F\u4E0E\u5F3A\u6C14\u573A\uFF1A\u6447\u6EDA/\u7535\u5B50/\u8BF4\u5531\u52A0\u5206\uFF0C\u7EFC\u827A\u611F\u504F\u4F4E\u3002" },
  { id: "healing", name: "\u6E29\u67D4\u6CBB\u6108", icon: "\u{1F54A}\uFE0F", desc: "\u6CBB\u6108\u7CFB\u55D3\u97F3\u4E0E\u6C14\u8D28\uFF1A\u7C89\u5708\u5FE0\u8BDA\u5EA6\u9AD8\u3001\u957F\u60C5\u3002" },
  { id: "rebel", name: "\u53DB\u9006\u6447\u6EDA", icon: "\u{1F3B8}", desc: "\u4E0D\u7F81\u53DB\u9006\u7684\u6447\u6EDA\u4EBA\u8BBE\uFF1A\u73B0\u573A\u4E0E\u6B7B\u5FE0\u8F6C\u5316\u5F3A\uFF0C\u5A92\u4F53\u4E89\u8BAE\u4E5F\u591A\u3002" },
  { id: "luxury", name: "\u9AD8\u7EA7\u65F6\u5C1A", icon: "\u{1F48E}", desc: "\u9AD8\u5B9A\u65F6\u5C1A\u611F\uFF1A\u54C1\u724C\u4EE3\u8A00\u4E0E\u65F6\u5C1A\u5A92\u4F53\u9752\u7750\uFF0C\u63D0\u5347\u5468\u8FB9\u4E0E\u7968\u4EF7\u3002" },
  { id: "avant", name: "\u524D\u536B\u5B9E\u9A8C", icon: "\u{1F9EA}", desc: "\u5148\u950B\u5B9E\u9A8C\u4EBA\u8BBE\uFF1A\u4E50\u8BC4\u4E0E\u827A\u672F\u5708\u8BA4\u53EF\u5EA6\u9AD8\uFF0C\u5546\u4E1A\u53D7\u4F17\u8F83\u7A84\u3002" },
  { id: "sunny", name: "\u9633\u5149\u5C11\u5E74", icon: "\u2600\uFE0F", desc: "\u5143\u6C14\u6EE1\u6EE1\u7684\u9633\u5149\u611F\uFF1A\u7EFC\u827A\u4E0E\u5E7F\u544A\u5BA0\u513F\uFF0C\u8DEF\u4EBA\u76D8\u5927\u3002" }
];
function personaName(id) {
  return PERSONAS.find((p) => p.id === id)?.name ?? "\u672A\u5B9A\u4EBA\u8BBE";
}
function applyPersonaToArtist(a, personaId, absWeek) {
  const old = a.persona;
  a.prevPersona = old;
  a.persona = personaId;
  if (absWeek != null) a.personaChangedAbsWeek = absWeek;
  if (a.look) a.look = { ...a.look, outfit: (a.look.outfit + 1) % 10, accessory: (a.look.accessory + 1) % 7 };
  return { old };
}

// src/game/sim.ts
init_companyplus();

// src/game/acquisition.ts
init_rng();
init_eras();
init_releases();
init_staff();
init_rng();
function effectiveAcquiredIncome(s) {
  let total = 0;
  for (const a of s.acquisitions ?? []) {
    const until = a.integrateUntilAbsWeek;
    let ramp = 1;
    if (until && s.date.absWeek < until) {
      const total_ = 12;
      const elapsed = clamp(total_ - (until - s.date.absWeek), 0, total_);
      ramp = 0.5 + 0.5 * (elapsed / total_);
    }
    total += a.catalogIncome * ramp;
    if (until && s.date.absWeek < until) total -= a.cost * 8e-3;
  }
  return Math.max(0, Math.round(total));
}
function processAcquisitions(s, rng) {
  for (const a of s.acquisitions ?? []) {
    const until = a.integrateUntilAbsWeek;
    if (until && s.date.absWeek === until - 6 && rng.chance(0.5)) {
      news(s, `\u{1F9E9} \u300C${a.name}\u300D\u6574\u5408\u671F\u51FA\u73B0\u6587\u5316\u51B2\u7A81`, "info", `\u5E76\u8D2D\u540E\u7684\u56E2\u961F\u78E8\u5408\u4E0D\u987A\uFF0C\u90E8\u5206\u539F\u73ED\u4EBA\u9A6C\u79BB\u804C\u3001\u6D41\u7A0B\u91CD\u590D\u5BFC\u81F4\u6548\u7387\u4E0B\u6ED1\u2014\u2014\u6574\u5408\u671F\uFF0812 \u5468\uFF09\u5185\u66F2\u5E93\u6536\u5165\u53EA\u80FD\u6309 50%\u2192100% \u722C\u5761\u5151\u73B0\u3002`, "player", "\u{1F9E9}");
    } else if (until && s.date.absWeek === until) {
      news(s, `\u2705 \u300C${a.name}\u300D\u5E76\u8D2D\u6574\u5408\u5B8C\u6210\uFF0C\u534F\u540C\u6548\u5E94\u5168\u9762\u91CA\u653E`, "good", `12 \u5468\u6574\u5408\u671F\u7ED3\u675F\uFF1A\u66F2\u5E93\u7248\u6743\u51C0\u6536\u5165\u6309 100% \u5151\u73B0\uFF08\u6BCF\u5468\u7EA6 $${a.catalogIncome.toLocaleString()}\uFF09\uFF0C\u56E2\u961F\u4E0E\u6E20\u9053\u5E76\u5165 ${s.label.name}\u3002`, "player", "\u2705");
    }
  }
}

// src/game/sim.ts
init_global();
init_trackmeta();

// src/game/specials.ts
init_rng();
init_eras();
init_conditions();
init_artists();
init_releases();

// src/game/tours.ts
init_rng();
init_eras();
init_conditions();
init_artists();
init_releases();
init_global();

// src/game/venues.ts
var VENUES = {
  us: {
    club: [
      "\u7EBD\u7EA6\xB7Bowery Ballroom",
      "\u7EBD\u7EA6\xB7Brooklyn Steel",
      "\u6D1B\u6749\u77F6\xB7The Troubadour",
      "\u6D1B\u6749\u77F6\xB7The Roxy Theatre",
      "\u897F\u96C5\u56FE\xB7The Crocodile",
      "\u6CE2\u7279\u5170\xB7Doug Fir Lounge",
      "\u65E7\u91D1\u5C71\xB7The Independent",
      "\u5965\u65AF\u6C40\xB7Mohawk",
      "\u7EB3\u4EC0\u7EF4\u5C14\xB7Exit/In",
      "\u829D\u52A0\u54E5\xB7Metro",
      "\u5E95\u7279\u5F8B\xB7Saint Andrew's Hall",
      "\u4E9A\u7279\u5170\u5927\xB7The Masquerade",
      "\u65B0\u5965\u5C14\u826F\xB7Tipitina's",
      "\u660E\u5C3C\u963F\u6CE2\u5229\u65AF\xB7First Avenue",
      "\u8D39\u57CE\xB7Union Transfer",
      "\u6CE2\u58EB\u987F\xB7Paradise Rock Club",
      "\u534E\u76DB\u987F\xB79:30 Club",
      "\u514B\u5229\u592B\u5170\xB7Beachland Ballroom"
    ],
    theater: [
      "\u7EBD\u7EA6\xB7Radio City Music Hall",
      "\u7EBD\u7EA6\xB7Beacon Theatre",
      "\u6D1B\u6749\u77F6\xB7Dolby Theatre",
      "\u6D1B\u6749\u77F6\xB7The Wiltern",
      "\u829D\u52A0\u54E5\xB7Chicago Theatre",
      "\u6CE2\u58EB\u987F\xB7Wang Theatre",
      "\u8D39\u57CE\xB7The Met Philadelphia",
      "\u534E\u76DB\u987F\xB7Warner Theatre",
      "\u4E9A\u7279\u5170\u5927\xB7Fox Theatre",
      "\u8FBE\u62C9\u65AF\xB7Majestic Theatre",
      "\u4E39\u4F5B\xB7Paramount Theatre",
      "\u897F\u96C5\u56FE\xB7Paramount Theatre",
      "\u8FC8\u963F\u5BC6\xB7The Fillmore Miami Beach",
      "\u5E95\u7279\u5F8B\xB7Fox Theatre",
      "\u5339\u5179\u5821\xB7Benedum Center",
      "\u5723\u8DEF\u6613\u65AF\xB7The Fabulous Fox",
      "\u65E7\u91D1\u5C71\xB7The Warfield",
      "\u65B0\u5965\u5C14\u826F\xB7Saenger Theatre"
    ],
    arena: [
      "\u7EBD\u7EA6\xB7Madison Square Garden",
      "\u6D1B\u6749\u77F6\xB7Crypto.com Arena",
      "\u6D1B\u6749\u77F6\xB7The Forum",
      "\u829D\u52A0\u54E5\xB7United Center",
      "\u6CE2\u58EB\u987F\xB7TD Garden",
      "\u8FC8\u963F\u5BC6\xB7Kaseya Center",
      "\u8FBE\u62C9\u65AF\xB7American Airlines Center",
      "\u4E9A\u7279\u5170\u5927\xB7State Farm Arena",
      "\u8D39\u57CE\xB7Wells Fargo Center",
      "\u897F\u96C5\u56FE\xB7Climate Pledge Arena",
      "\u4F11\u65AF\u6566\xB7Toyota Center",
      "\u62C9\u65AF\u7EF4\u52A0\u65AF\xB7T-Mobile Arena",
      "\u5E95\u7279\u5F8B\xB7Little Caesars Arena",
      "\u83F2\u5C3C\u514B\u65AF\xB7Footprint Center",
      "\u591A\u4F26\u591A\xB7Scotiabank Arena",
      "\u65E7\u91D1\u5C71\xB7Chase Center",
      "\u4E39\u4F5B\xB7Ball Arena",
      "\u5370\u7B2C\u5B89\u7EB3\u6CE2\u5229\u65AF\xB7Gainbridge Fieldhouse"
    ],
    stadium: [
      "\u7EBD\u7EA6\xB7MetLife Stadium",
      "\u6D1B\u6749\u77F6\xB7SoFi Stadium",
      "\u829D\u52A0\u54E5\xB7Soldier Field",
      "\u6CE2\u58EB\u987F\xB7Gillette Stadium",
      "\u8FBE\u62C9\u65AF\xB7AT&T Stadium",
      "\u4E9A\u7279\u5170\u5927\xB7Mercedes-Benz Stadium",
      "\u897F\u96C5\u56FE\xB7Lumen Field",
      "\u8FC8\u963F\u5BC6\xB7Hard Rock Stadium",
      "\u4F11\u65AF\u6566\xB7NRG Stadium",
      "\u8D39\u57CE\xB7Lincoln Financial Field",
      "\u591A\u4F26\u591A\xB7Rogers Centre",
      "\u4E39\u4F5B\xB7Empower Field at Mile High",
      "\u5723\u514B\u62C9\u62C9\xB7Levi's Stadium",
      "\u65B0\u5965\u5C14\u826F\xB7Caesars Superdome",
      "\u4E1C\u5362\u745F\u798F\xB7Giants Stadium"
    ],
    residency: [
      "\u62C9\u65AF\u7EF4\u52A0\u65AF\xB7The Colosseum at Caesars Palace",
      "\u62C9\u65AF\u7EF4\u52A0\u65AF\xB7Dolby Live at Park MGM",
      "\u62C9\u65AF\u7EF4\u52A0\u65AF\xB7The AXIS at Planet Hollywood",
      "\u62C9\u65AF\u7EF4\u52A0\u65AF\xB7Encore Theater at Wynn",
      "\u62C9\u65AF\u7EF4\u52A0\u65AF\xB7Resorts World Theatre",
      "\u62C9\u65AF\u7EF4\u52A0\u65AF\xB7MGM Grand Garden Arena",
      "\u62C9\u65AF\u7EF4\u52A0\u65AF\xB7Bakkt Theater at Planet Hollywood",
      "\u62C9\u65AF\u7EF4\u52A0\u65AF\xB7T-Mobile Arena"
    ]
  },
  uk: {
    club: [
      "\u4F26\u6566\xB7The 100 Club",
      "\u4F26\u6566\xB7O2 Academy Islington",
      "\u4F26\u6566\xB7The Garage",
      "\u66FC\u5F7B\u65AF\u7279\xB7Manchester Academy 3",
      "\u5229\u7269\u6D66\xB7The Cavern Club",
      "\u683C\u62C9\u65AF\u54E5\xB7King Tut's Wah Wah Hut",
      "\u4F2F\u660E\u7FF0\xB7O2 Institute 3",
      "\u5E03\u91CC\u65AF\u6258\xB7Thekla",
      "\u5229\u5179\xB7Brudenell Social Club",
      "\u7EBD\u5361\u65AF\u5C14\xB7The Cluny",
      "\u5E03\u83B1\u987F\xB7Concorde 2",
      "\u725B\u6D25\xB7O2 Academy Oxford",
      "\u8D1D\u5C14\u6CD5\u65AF\u7279\xB7The Limelight",
      "\u4F26\u6566\xB7Electric Ballroom"
    ],
    theater: [
      "\u4F26\u6566\xB7London Palladium",
      "\u4F26\u6566\xB7Eventim Apollo",
      "\u4F26\u6566\xB7Royal Festival Hall",
      "\u66FC\u5F7B\u65AF\u7279\xB7O2 Apollo",
      "\u4F2F\u660E\u7FF0\xB7Symphony Hall",
      "\u683C\u62C9\u65AF\u54E5\xB7SEC Armadillo",
      "\u5229\u7269\u6D66\xB7Liverpool Empire",
      "\u7231\u4E01\u5821\xB7Usher Hall",
      "\u5229\u5179\xB7O2 Academy Leeds",
      "\u5E03\u91CC\u65AF\u6258\xB7Bristol Beacon",
      "\u5E03\u83B1\u987F\xB7Brighton Centre",
      "\u5361\u8FEA\u592B\xB7St David's Hall",
      "\u7EBD\u5361\u65AF\u5C14\xB7O2 City Hall",
      "\u4F26\u6566\xB7Royal Albert Hall"
    ],
    arena: [
      "\u4F26\u6566\xB7The O2",
      "\u4F26\u6566\xB7OVO Arena Wembley",
      "\u66FC\u5F7B\u65AF\u7279\xB7AO Arena",
      "\u66FC\u5F7B\u65AF\u7279\xB7Co-op Live",
      "\u4F2F\u660E\u7FF0\xB7Utilita Arena",
      "\u683C\u62C9\u65AF\u54E5\xB7OVO Hydro",
      "\u5229\u5179\xB7First Direct Arena",
      "\u5229\u7269\u6D66\xB7M&S Bank Arena",
      "\u8C22\u83F2\u5C14\u5FB7\xB7Utilita Arena Sheffield",
      "\u7EBD\u5361\u65AF\u5C14\xB7Utilita Arena Newcastle",
      "\u8BFA\u4E01\u6C49\xB7Motorpoint Arena",
      "\u5361\u8FEA\u592B\xB7Utilita Arena Cardiff",
      "\u8D1D\u5C14\u6CD5\u65AF\u7279\xB7SSE Arena"
    ],
    stadium: [
      "\u4F26\u6566\xB7Wembley Stadium",
      "\u4F26\u6566\xB7Allianz Stadium Twickenham",
      "\u66FC\u5F7B\u65AF\u7279\xB7Etihad Stadium",
      "\u683C\u62C9\u65AF\u54E5\xB7Hampden Park",
      "\u7231\u4E01\u5821\xB7Murrayfield Stadium",
      "\u4F2F\u660E\u7FF0\xB7Villa Park",
      "\u5229\u7269\u6D66\xB7Anfield",
      "\u5361\u8FEA\u592B\xB7Principality Stadium",
      "\u90FD\u67CF\u6797\xB7Croke Park",
      "\u6851\u5FB7\u5170\xB7Stadium of Light",
      "\u8C22\u83F2\u5C14\u5FB7\xB7Hillsborough",
      "\u8003\u6587\u5782\xB7Ricoh Arena"
    ],
    residency: [
      "\u4F26\u6566\xB7The O2 (Residency)",
      "\u4F26\u6566\xB7Royal Albert Hall (Residency)",
      "\u66FC\u5F7B\u65AF\u7279\xB7Co-op Live (Residency)",
      "\u4F26\u6566\xB7Eventim Apollo (Residency)",
      "\u4F26\u6566\xB7Theatre Royal Drury Lane",
      "\u9ED1\u6C60\xB7Blackpool Tower Ballroom",
      "\u4F26\u6566\xB7Adelphi Theatre"
    ]
  },
  europe: {
    club: [
      "\u67CF\u6797\xB7SO36",
      "\u67CF\u6797\xB7Astra Kulturhaus",
      "\u5DF4\u9ECE\xB7Le Trabendo",
      "\u5DF4\u9ECE\xB7La Cigale",
      "\u963F\u59C6\u65AF\u7279\u4E39\xB7Paradiso",
      "\u5DF4\u585E\u7F57\u90A3\xB7Razzmatazz",
      "\u9A6C\u5FB7\u91CC\xB7Sala El Sol",
      "\u54E5\u672C\u54C8\u6839\xB7Vega",
      "\u65AF\u5FB7\u54E5\u5C14\u6469\xB7Debaser Strand",
      "\u5965\u65AF\u9646\xB7John Dee",
      "\u8D6B\u5C14\u8F9B\u57FA\xB7Tavastia",
      "\u7EF4\u4E5F\u7EB3\xB7Chelsea",
      "\u82CF\u9ECE\u4E16\xB7Dynamo",
      "\u7C73\u5170\xB7Legend Club",
      "\u5E03\u62C9\u683C\xB7Roxy",
      "\u534E\u6C99\xB7Proxima",
      "\u91CC\u65AF\u672C\xB7Musicbox",
      "\u5E03\u9C81\u585E\u5C14\xB7Botanique"
    ],
    theater: [
      "\u5DF4\u9ECE\xB7L'Olympia",
      "\u5DF4\u9ECE\xB7Le Trianon",
      "\u67CF\u6797\xB7Admiralspalast",
      "\u963F\u59C6\u65AF\u7279\u4E39\xB7Royal Theatre Carr\xE9",
      "\u5E03\u9C81\u585E\u5C14\xB7Ancienne Belgique",
      "\u5DF4\u585E\u7F57\u90A3\xB7Gran Teatre del Liceu",
      "\u9A6C\u5FB7\u91CC\xB7Teatro Circo Price",
      "\u65AF\u5FB7\u54E5\u5C14\u6469\xB7Cirkus",
      "\u5965\u65AF\u9646\xB7Sentrum Scene",
      "\u54E5\u672C\u54C8\u6839\xB7Store Vega",
      "\u8D6B\u5C14\u8F9B\u57FA\xB7Finlandia-talo",
      "\u7EF4\u4E5F\u7EB3\xB7Stadthalle",
      "\u82CF\u9ECE\u4E16\xB7Volkshaus",
      "\u7C73\u5170\xB7Alcatraz",
      "\u5E03\u62C9\u683C\xB7Lucerna Great Hall",
      "\u534E\u6C99\xB7Palladium",
      "\u91CC\u65AF\u672C\xB7Coliseu dos Recreios",
      "\u6155\u5C3C\u9ED1\xB7Deutsches Theater"
    ],
    arena: [
      "\u5DF4\u9ECE\xB7Accor Arena",
      "\u5DF4\u9ECE\xB7La D\xE9fense Arena",
      "\u67CF\u6797\xB7Mercedes-Benz Arena",
      "\u963F\u59C6\u65AF\u7279\u4E39\xB7Ziggo Dome",
      "\u5DF4\u585E\u7F57\u90A3\xB7Palau Sant Jordi",
      "\u9A6C\u5FB7\u91CC\xB7WiZink Center",
      "\u7C73\u5170\xB7Mediolanum Forum",
      "\u65AF\u5FB7\u54E5\u5C14\u6469\xB7Avicii Arena",
      "\u5965\u65AF\u9646\xB7Telenor Arena",
      "\u54E5\u672C\u54C8\u6839\xB7Royal Arena",
      "\u8D6B\u5C14\u8F9B\u57FA\xB7Helsinki Halli",
      "\u7EF4\u4E5F\u7EB3\xB7Wiener Stadthalle",
      "\u82CF\u9ECE\u4E16\xB7Hallenstadion",
      "\u5E03\u9C81\u585E\u5C14\xB7ING Arena",
      "\u6155\u5C3C\u9ED1\xB7Olympiahalle",
      "\u79D1\u9686\xB7Lanxess Arena",
      "\u5E03\u62C9\u683C\xB7O2 Arena",
      "\u534E\u6C99\xB7COS Torwar",
      "\u91CC\u65AF\u672C\xB7Altice Arena"
    ],
    stadium: [
      "\u5DF4\u9ECE\xB7Stade de France",
      "\u67CF\u6797\xB7Olympiastadion",
      "\u6155\u5C3C\u9ED1\xB7Allianz Arena",
      "\u963F\u59C6\u65AF\u7279\u4E39\xB7Johan Cruijff ArenA",
      "\u5DF4\u585E\u7F57\u90A3\xB7Estadi Ol\xEDmpic Llu\xEDs Companys",
      "\u9A6C\u5FB7\u91CC\xB7Estadio Metropolitano",
      "\u65AF\u5FB7\u54E5\u5C14\u6469\xB7Friends Arena",
      "\u54E5\u672C\u54C8\u6839\xB7Parken Stadium",
      "\u8D6B\u5C14\u8F9B\u57FA\xB7Olympiastadion",
      "\u7EF4\u4E5F\u7EB3\xB7Ernst-Happel-Stadion",
      "\u534E\u6C99\xB7PGE Narodowy",
      "\u91CC\u65AF\u672C\xB7Est\xE1dio da Luz",
      "\u7C73\u5170\xB7San Siro",
      "\u5E03\u9C81\u585E\u5C14\xB7Koning Boudewijnstadion"
    ],
    residency: [
      "\u5DF4\u9ECE\xB7Palais des Congr\xE8s",
      "\u5DF4\u9ECE\xB7Casino de Paris",
      "\u67CF\u6797\xB7Friedrichstadt-Palast",
      "\u963F\u59C6\u65AF\u7279\u4E39\xB7AFAS Live",
      "\u7EF4\u4E5F\u7EB3\xB7Staatsoper",
      "\u7C73\u5170\xB7Teatro degli Arcimboldi",
      "\u5DF4\u585E\u7F57\u90A3\xB7Palau de la M\xFAsica Catalana",
      "\u65AF\u5FB7\u54E5\u5C14\u6469\xB7G\xF6ta Lejon"
    ]
  },
  japan: {
    club: [
      "\u4E1C\u4EAC\xB7Shibuya WWW",
      "\u4E1C\u4EAC\xB7Shibuya CLUB QUATTRO",
      "\u4E1C\u4EAC\xB7Shibuya O-EAST",
      "\u4E1C\u4EAC\xB7LIQUIDROOM",
      "\u5927\u962A\xB7Shangri-La",
      "\u5927\u962A\xB7BIGCAT",
      "\u540D\u53E4\u5C4B\xB7Apollo Base",
      "\u540D\u53E4\u5C4B\xB7CLUB QUATTRO",
      "\u4EAC\u90FD\xB7METRO",
      "\u798F\u5188\xB7BE-1",
      "\u672D\u5E4C\xB7SPiCE",
      "\u4ED9\u53F0\xB7darwin",
      "\u795E\u6237\xB7VARIT",
      "\u5E7F\u5C9B\xB7Cave-Be",
      "\u6A2A\u6EE8\xB7BAYJUNGLE",
      "\u90A3\u9738\xB7Output"
    ],
    theater: [
      "\u4E1C\u4EAC\xB7\u4E1C\u4EAC\u56FD\u9645\u8BBA\u575B Hall A",
      "\u4E1C\u4EAC\xB7NHK Hall",
      "\u4E1C\u4EAC\xB7Bunkamura Orchard Hall",
      "\u4E1C\u4EAC\xB7Tokyo Garden Theater",
      "\u4E1C\u4EAC\xB7\u4E2D\u91CE Sunplaza",
      "\u4E1C\u4EAC\xB7\u6DA9\u8C37\u516C\u4F1A\u5802",
      "\u5927\u962A\xB7Festival Hall",
      "\u5927\u962A\xB7NHK Osaka Hall",
      "\u540D\u53E4\u5C4B\xB7Century Hall",
      "\u4EAC\u90FD\xB7ROHM Theatre",
      "\u798F\u5188\xB7Sun Palace",
      "\u672D\u5E4C\xB7Kanamoto Hall",
      "\u4ED9\u53F0\xB7\u4E1C\u4EAC\u7535\u5B50 Hall Miyagi",
      "\u6A2A\u6EE8\xB7Pacifico Yokohama",
      "\u795E\u6237\xB7Kobe International House",
      "\u4E1C\u4EAC\xB7\u65E5\u672C\u6B66\u9053\u9986"
    ],
    arena: [
      "\u4E1C\u4EAC\xB7\u6709\u660E Arena",
      "\u4E1C\u4EAC\xB7\u56FD\u7ACB\u4EE3\u4EE3\u6728\u7ADE\u6280\u573A\u7B2C\u4E00\u4F53\u80B2\u9986",
      "\u795E\u6237\xB7GLION ARENA KOBE",
      "\u57FC\u7389\xB7\u57FC\u7389\u8D85\u7EA7\u7ADE\u6280\u573A",
      "\u6A2A\u6EE8\xB7\u6A2A\u6EE8 Arena",
      "\u5927\u962A\xB7\u5927\u962A\u57CE Hall",
      "\u5927\u962A\xB7Asue Arena Osaka",
      "\u5927\u962A\xB7Maruzen Intec Arena",
      "\u540D\u53E4\u5C4B\xB7\u65E5\u672C Gaishi Hall",
      "\u540D\u53E4\u5C4B\xB7IG Arena",
      "\u798F\u5188\xB7Marine Messe \u798F\u5188",
      "\u798F\u5188\xB7West Japan General Exhibition Center",
      "\u672D\u5E4C\xB7\u5317\u6D77 Kita-Yell",
      "\u795E\u6237\xB7World Memorial Hall",
      "\u65B0\u6F5F\xB7\u6731\u9E6D Messe",
      "\u9759\u5188\xB7Ecopa Arena"
    ],
    stadium: [
      "\u4E1C\u4EAC\xB7\u4E1C\u4EAC\u5DE8\u86CB",
      "\u4E1C\u4EAC\xB7\u56FD\u7ACB\u7ADE\u6280\u573A",
      "\u5927\u962A\xB7\u4EAC\u74F7\u5DE8\u86CB\u5927\u962A",
      "\u5927\u962A\xB7\u962A\u795E\u7532\u5B50\u56ED\u7403\u573A",
      "\u5927\u962A\xB7\u6D0B\u9A6C\u957F\u5C45\u4F53\u80B2\u573A",
      "\u6A2A\u6EE8\xB7\u65E5\u4EA7\u4F53\u80B2\u573A",
      "\u57FC\u7389\xB7\u57FC\u73892002\u4F53\u80B2\u573A",
      "\u540D\u53E4\u5C4B\xB7Vantelin Dome \u540D\u53E4\u5C4B",
      "\u540D\u53E4\u5C4B\xB7\u4E30\u7530\u4F53\u80B2\u573A",
      "\u798F\u5188\xB7\u798F\u5188 PayPay \u5DE8\u86CB",
      "\u5317\u4E5D\u5DDE\xB7\u5317\u4E5D\u5DDE Media Dome",
      "\u672D\u5E4C\xB7\u672D\u5E4C\u5DE8\u86CB",
      "\u672D\u5E4C\xB7\u5927\u548C House Premist Dome",
      "\u65B0\u6F5F\xB7Denka Big Swan",
      "\u795E\u6237\xB7Noevir Stadium \u795E\u6237",
      "\u5E7F\u5C9B\xB7Edion Peace Wing"
    ],
    residency: [
      "\u4E1C\u4EAC\xB7\u4E1C\u4EAC\u82B1\u56ED\u5267\u573A (Residency)",
      "\u4E1C\u4EAC\xB7Billboard Live TOKYO",
      "\u4E1C\u4EAC\xB7Blue Note Tokyo",
      "\u4E1C\u4EAC\xB7Cotton Club",
      "\u4E1C\u4EAC\xB7EX THEATER ROPPONGI",
      "\u6A2A\u6EE8\xB7Billboard Live YOKOHAMA",
      "\u5927\u962A\xB7Billboard Live OSAKA",
      "\u540D\u53E4\u5C4B\xB7Blue Note NAGOYA",
      "\u4E1C\u4EAC\xB7\u54C1\u5DDD Intercity Hall",
      "\u4E1C\u4EAC\xB7Zepp DiverCity"
    ]
  },
  korea: {
    club: [
      "\u9996\u5C14\xB7Rolling Hall",
      "\u9996\u5C14\xB7Club FF",
      "\u9996\u5C14\xB7CJ Azit",
      "\u9996\u5C14\xB7Mu:in",
      "\u9996\u5C14\xB7V-Hall",
      "\u9996\u5C14\xB7Prism Hall",
      "\u91DC\u5C71\xB7Vinyl Underground",
      "\u5927\u90B1\xB7Club Heavens",
      "\u5149\u5DDE\xB7Speakeasy",
      "\u4EC1\u5DDD\xB7Gbus",
      "\u5927\u7530\xB7Amor",
      "\u9996\u5C14\xB7KT&G Sangsang Madang Live Hall"
    ],
    theater: [
      "\u9996\u5C14\xB7Blue Square Shinhan Card Hall",
      "\u9996\u5C14\xB7YES24 Live Hall",
      "\u9996\u5C14\xB7Olympic Hall (\u5965\u6797\u5339\u514B\u516C\u56ED)",
      "\u9996\u5C14\xB7\u5E86\u7199\u5927\u5B66\u548C\u5E73\u6BBF\u5802",
      "\u9996\u5C14\xB7\u68A8\u82B1\u5973\u5B50\u5927\u5B66\u5927\u793C\u5802",
      "\u9996\u5C14\xB7\u4E16\u5B97\u6587\u5316\u4F1A\u9986",
      "\u9996\u5C14\xB7Chungmu Art Center",
      "\u91DC\u5C71\xB7Busan Cinema Center",
      "\u5927\u90B1\xB7Daegu Concert House",
      "\u4EC1\u5DDD\xB7Incheon Culture & Arts Center",
      "\u5149\u5DDE\xB7Gwangju Arts Center",
      "\u6C34\u539F\xB7Gyeonggi Arts Center",
      "\u5927\u7530\xB7Daejeon Arts Center",
      "\u9996\u5C14\xB7LG Arts Center"
    ],
    arena: [
      "\u9996\u5C14\xB7KSPO Dome (\u4F53\u64CD\u7ADE\u6280\u573A)",
      "\u9996\u5C14\xB7Jamsil Arena (\u8695\u5BA4\u5BA4\u5185\u4F53\u80B2\u9986)",
      "\u9996\u5C14\xB7SK Olympic Handball Gymnasium",
      "\u9996\u5C14\xB7\u9AD8\u4E3D\u5927\u5B66\u5316\u6C40\u4F53\u80B2\u9986",
      "\u4EC1\u5DDD\xB7Inspire Arena",
      "\u91DC\u5C71\xB7BEXCO Auditorium",
      "\u5927\u90B1\xB7EXCO",
      "\u5149\u5DDE\xB7\u91D1\u5927\u4E2D\u4F1A\u5C55\u4E2D\u5FC3",
      "\u9AD8\u9633\xB7Goyang Gymnasium",
      "\u6C34\u539F\xB7Suwon Gymnasium",
      "\u9996\u5C14\xB7\u5956\u5FE0\u4F53\u80B2\u9986",
      "\u9996\u5C14\xB7KBS Arena",
      "\u5B89\u5C71\xB7\u5B89\u5C71\u6587\u5316\u6BBF\u5802"
    ],
    stadium: [
      "\u9996\u5C14\xB7\u9996\u5C14\u5965\u6797\u5339\u514B\u4E3B\u4F53\u80B2\u573A",
      "\u9996\u5C14\xB7\u9996\u5C14\u4E16\u754C\u676F\u4F53\u80B2\u573A",
      "\u9996\u5C14\xB7\u9AD8\u5C3A\u5929\u7A7A\u5DE8\u86CB",
      "\u91DC\u5C71\xB7\u91DC\u5C71\u4E9A\u8FD0\u4F1A\u4E3B\u4F53\u80B2\u573A",
      "\u4EC1\u5DDD\xB7\u4EC1\u5DDD\u6587\u9E64\u7ADE\u6280\u573A",
      "\u4EC1\u5DDD\xB7\u4EC1\u5DDD\u4E9A\u8FD0\u4E3B\u4F53\u80B2\u573A",
      "\u5927\u90B1\xB7\u5927\u90B1\u4F53\u80B2\u573A",
      "\u5149\u5DDE\xB7\u5149\u5DDE\u4E16\u754C\u676F\u4F53\u80B2\u573A",
      "\u6C34\u539F\xB7\u6C34\u539F\u4E16\u754C\u676F\u4F53\u80B2\u573A",
      "\u851A\u5C71\xB7\u851A\u5C71\u6587\u6B8A\u4F53\u80B2\u573A",
      "\u5168\u5DDE\xB7\u5168\u5DDE\u4E16\u754C\u676F\u4F53\u80B2\u573A",
      "\u9AD8\u9633\xB7\u9AD8\u9633\u7EFC\u5408\u4F53\u80B2\u573A",
      "\u897F\u5F52\u6D66\xB7\u897F\u5F52\u6D66\u4E16\u754C\u676F\u4F53\u80B2\u573A"
    ],
    residency: [
      "\u9996\u5C14\xB7Inspire Arena (Residency)",
      "\u9996\u5C14\xB7Blue Square (Residency)",
      "\u9996\u5C14\xB7Chungmu Art Center (Residency)",
      "\u9996\u5C14\xB7LG Arts Center (Residency)",
      "\u9996\u5C14\xB7National Theater of Korea",
      "\u91DC\u5C71\xB7BEXCO (Residency)",
      "\u6D4E\u5DDE\xB7Jeju Arts Center",
      "\u9996\u5C14\xB7\u5956\u5FE0\u4F53\u80B2\u9986 (Residency)"
    ]
  },
  latam: {
    club: [
      "\u58A8\u897F\u54E5\u57CE\xB7Sal\xF3n Los \xC1ngeles",
      "\u58A8\u897F\u54E5\u57CE\xB7Foro Indie Rocks!",
      "\u58A8\u897F\u54E5\u57CE\xB7Foro Bizarro",
      "\u74DC\u8FBE\u62C9\u54C8\u62C9\xB7Foro Alterno",
      "\u8499\u7279\u96F7\xB7Caf\xE9 Iguana",
      "\u5E03\u5B9C\u8BFA\u65AF\u827E\u5229\u65AF\xB7Niceto Club",
      "\u5E03\u5B9C\u8BFA\u65AF\u827E\u5229\u65AF\xB7CIUDAD Cultural Konex",
      "\u5723\u5730\u4E9A\u54E5\xB7Club Subterr\xE1neo",
      "\u5723\u5730\u4E9A\u54E5\xB7Sala Master",
      "\u5723\u4FDD\u7F57\xB7Cine Joia",
      "\u5723\u4FDD\u7F57\xB7Sesc Pompeia",
      "\u91CC\u7EA6\xB7Circo Voador",
      "\u6CE2\u54E5\u5927\xB7Armando Records",
      "\u5229\u9A6C\xB7La Noche de Barranco",
      "\u8499\u5F97\u7EF4\u7684\u4E9A\xB7Sala Zitarrosa"
    ],
    theater: [
      "\u58A8\u897F\u54E5\u57CE\xB7Teatro Metrop\xF3litan",
      "\u58A8\u897F\u54E5\u57CE\xB7Palacio de Bellas Artes",
      "\u58A8\u897F\u54E5\u57CE\xB7Teatro de la Ciudad Esperanza Iris",
      "\u74DC\u8FBE\u62C9\u54C8\u62C9\xB7Teatro Diana",
      "\u8499\u7279\u96F7\xB7Teatro de la Ciudad",
      "\u5E03\u5B9C\u8BFA\u65AF\u827E\u5229\u65AF\xB7Teatro Gran Rex",
      "\u5E03\u5B9C\u8BFA\u65AF\u827E\u5229\u65AF\xB7Teatro \xD3pera",
      "\u5723\u5730\u4E9A\u54E5\xB7Teatro Caupolic\xE1n",
      "\u5723\u4FDD\u7F57\xB7Theatro Municipal",
      "\u5723\u4FDD\u7F57\xB7Tom Brasil",
      "\u91CC\u7EA6\xB7Theatro Municipal",
      "\u6CE2\u54E5\u5927\xB7Teatro Jorge Eli\xE9cer Gait\xE1n",
      "\u5229\u9A6C\xB7Gran Teatro Nacional",
      "\u8499\u5F97\u7EF4\u7684\u4E9A\xB7Teatro Sol\xEDs"
    ],
    arena: [
      "\u58A8\u897F\u54E5\u57CE\xB7Arena Ciudad de M\xE9xico",
      "\u58A8\u897F\u54E5\u57CE\xB7Palacio de los Deportes",
      "\u74DC\u8FBE\u62C9\u54C8\u62C9\xB7Foro GNP",
      "\u8499\u7279\u96F7\xB7Arena Monterrey",
      "\u5E03\u5B9C\u8BFA\u65AF\u827E\u5229\u65AF\xB7Movistar Arena",
      "\u5E03\u5B9C\u8BFA\u65AF\u827E\u5229\u65AF\xB7Estadio Obras Sanitarias",
      "\u5723\u5730\u4E9A\u54E5\xB7Movistar Arena",
      "\u5723\u4FDD\u7F57\xB7Espa\xE7o Unimed",
      "\u5723\u4FDD\u7F57\xB7Vibra S\xE3o Paulo",
      "\u91CC\u7EA6\xB7Farmasi Arena",
      "\u6CE2\u54E5\u5927\xB7Movistar Arena",
      "\u5229\u9A6C\xB7Arena 1",
      "\u8499\u5F97\u7EF4\u7684\u4E9A\xB7Antel Arena",
      "\u57FA\u591A\xB7Coliseo General Rumi\xF1ahui"
    ],
    stadium: [
      "\u58A8\u897F\u54E5\u57CE\xB7Estadio Azteca",
      "\u58A8\u897F\u54E5\u57CE\xB7Estadio Ol\xEDmpico Universitario",
      "\u74DC\u8FBE\u62C9\u54C8\u62C9\xB7Estadio Akron",
      "\u8499\u7279\u96F7\xB7Estadio BBVA",
      "\u5E03\u5B9C\u8BFA\u65AF\u827E\u5229\u65AF\xB7Estadio Monumental",
      "\u5E03\u5B9C\u8BFA\u65AF\u827E\u5229\u65AF\xB7La Bombonera",
      "\u5723\u5730\u4E9A\u54E5\xB7Estadio Nacional",
      "\u5723\u4FDD\u7F57\xB7Est\xE1dio do Morumbi",
      "\u5723\u4FDD\u7F57\xB7Allianz Parque",
      "\u91CC\u7EA6\xB7Maracan\xE3",
      "\u6CE2\u54E5\u5927\xB7Estadio El Camp\xEDn",
      "\u5229\u9A6C\xB7Estadio Nacional",
      "\u8499\u5F97\u7EF4\u7684\u4E9A\xB7Estadio Centenario",
      "\u57FA\u591A\xB7Estadio Rodrigo Paz"
    ],
    residency: [
      "\u58A8\u897F\u54E5\u57CE\xB7Auditorio Nacional (Residency)",
      "\u574E\u6606\xB7Moon Palace Arena",
      "\u5E03\u5B9C\u8BFA\u65AF\u827E\u5229\u65AF\xB7Luna Park (Residency)",
      "\u5723\u4FDD\u7F57\xB7Espa\xE7o Unimed (Residency)",
      "\u91CC\u7EA6\xB7Vivo Rio",
      "\u5723\u5730\u4E9A\u54E5\xB7Teatro Caupolic\xE1n (Residency)",
      "\u8499\u7279\u96F7\xB7Arena Monterrey (Residency)",
      "\u6CE2\u54E5\u5927\xB7Arena Movistar (Residency)"
    ]
  },
  anz: {
    club: [
      "\u6089\u5C3C\xB7Oxford Art Factory",
      "\u6089\u5C3C\xB7The Lansdowne",
      "\u6089\u5C3C\xB7The Metro Theatre",
      "\u58A8\u5C14\u672C\xB7The Corner Hotel",
      "\u58A8\u5C14\u672C\xB7Howler",
      "\u5E03\u91CC\u65AF\u73ED\xB7The Triffid",
      "\u73C0\u65AF\xB7Amplifier Capitol",
      "\u963F\u5FB7\u83B1\u5FB7\xB7The Gov",
      "\u60E0\u7075\u987F\xB7San Fran",
      "\u5965\u514B\u5170\xB7The Tuning Fork",
      "\u5965\u514B\u5170\xB7Whammy Bar",
      "\u57FA\u7763\u57CE\xB7A Rolling Stone",
      "\u970D\u5DF4\u7279\xB7Altar",
      "\u6089\u5C3C\xB7The Factory Theatre"
    ],
    theater: [
      "\u6089\u5C3C\xB7Sydney Opera House (Concert Hall)",
      "\u6089\u5C3C\xB7State Theatre",
      "\u6089\u5C3C\xB7Enmore Theatre",
      "\u6089\u5C3C\xB7The Capitol Theatre",
      "\u58A8\u5C14\u672C\xB7Palais Theatre",
      "\u58A8\u5C14\u672C\xB7Hamer Hall",
      "\u58A8\u5C14\u672C\xB7Arts Centre Melbourne",
      "\u5E03\u91CC\u65AF\u73ED\xB7QPAC Concert Hall",
      "\u73C0\u65AF\xB7Riverside Theatre",
      "\u963F\u5FB7\u83B1\u5FB7\xB7Festival Theatre",
      "\u5965\u514B\u5170\xB7Kiri Te Kanawa Theatre",
      "\u5965\u514B\u5170\xB7Auckland Town Hall",
      "\u60E0\u7075\u987F\xB7Michael Fowler Centre",
      "\u57FA\u7763\u57CE\xB7Isaac Theatre Royal"
    ],
    arena: [
      "\u6089\u5C3C\xB7Qudos Bank Arena",
      "\u6089\u5C3C\xB7ICC Sydney Theatre",
      "\u58A8\u5C14\u672C\xB7Rod Laver Arena",
      "\u58A8\u5C14\u672C\xB7John Cain Arena",
      "\u5E03\u91CC\u65AF\u73ED\xB7Brisbane Entertainment Centre",
      "\u73C0\u65AF\xB7RAC Arena",
      "\u963F\u5FB7\u83B1\u5FB7\xB7Adelaide Entertainment Centre",
      "\u5965\u514B\u5170\xB7Spark Arena",
      "\u60E0\u7075\u987F\xB7TSB Bank Arena",
      "\u57FA\u7763\u57CE\xB7Wolfbrook Arena",
      "\u7EBD\u5361\u65AF\u5C14\xB7Newcastle Entertainment Centre",
      "\u582A\u57F9\u62C9\xB7AIS Arena"
    ],
    stadium: [
      "\u6089\u5C3C\xB7Accor Stadium",
      "\u6089\u5C3C\xB7Allianz Stadium",
      "\u6089\u5C3C\xB7Sydney Cricket Ground",
      "\u58A8\u5C14\u672C\xB7Marvel Stadium",
      "\u58A8\u5C14\u672C\xB7Melbourne Cricket Ground",
      "\u5E03\u91CC\u65AF\u73ED\xB7Suncorp Stadium",
      "\u73C0\u65AF\xB7Optus Stadium",
      "\u963F\u5FB7\u83B1\u5FB7\xB7Adelaide Oval",
      "\u5965\u514B\u5170\xB7Eden Park",
      "\u60E0\u7075\u987F\xB7Sky Stadium",
      "\u57FA\u7763\u57CE\xB7Apollo Projects Stadium",
      "\u5409\u6717\xB7GMHBA Stadium"
    ],
    residency: [
      "\u6089\u5C3C\xB7Sydney Opera House (Residency)",
      "\u6089\u5C3C\xB7The Star Event Centre",
      "\u6089\u5C3C\xB7ICC Sydney Theatre (Residency)",
      "\u58A8\u5C14\u672C\xB7Arts Centre Melbourne (Residency)",
      "\u58A8\u5C14\u672C\xB7Palais Theatre (Residency)",
      "\u5E03\u91CC\u65AF\u73ED\xB7The Tivoli",
      "\u5965\u514B\u5170\xB7Kiri Te Kanawa Theatre (Residency)",
      "\u9EC4\u91D1\u6D77\u5CB8\xB7The Star Gold Coast"
    ]
  }
};
function getVenuePool(regionId, tier) {
  const book = VENUES[regionId] ?? VENUES.us;
  const arr = book[tier] ?? VENUES.us[tier];
  if (arr.length === 0) return VENUES.us[tier];
  return arr;
}

// src/game/tours.ts
var TOUR_TIERS = {
  club: { id: "club", name: "\u4FF1\u4E50\u90E8\u5DE1\u6F14", icon: "\u{1F3B8}", capacity: 850, minFame: 3, minDates: 6, maxDates: 16, showsPerWeek: 3, prodCostBase: 1500, ticketBase: 24, from: 1950, tierFit: 1.6, fanConvert: 1.35, buzzPerShow: 0.35, desc: "\u5C0F\u573A\u5730\u3001\u8FD1\u8DDD\u79BB\uFF0C\u65B0\u4EBA\u6512\u6B7B\u5FE0\u4E0E\u821E\u53F0\u7ECF\u9A8C\u7684\u6700\u4F73\u8D77\u70B9\uFF1A\u4E0A\u5EA7\u5BB9\u6613\u3001\u6B7B\u5FE0\u8F6C\u5316\u6700\u9AD8\uFF0C\u4F46\u8D5A\u4E0D\u4E86\u5927\u94B1\u3002" },
  theater: { id: "theater", name: "\u5267\u9662\u5DE1\u6F14", icon: "\u{1F3AD}", capacity: 2800, minFame: 24, minDates: 10, maxDates: 24, showsPerWeek: 3, prodCostBase: 4e3, ticketBase: 46, from: 1950, tierFit: 1.22, fanConvert: 1.12, buzzPerShow: 0.6, desc: "\u4F53\u9762\u7684\u4E2D\u5927\u578B\u5267\u9662\u5DE1\u6F14\uFF0C\u7968\u4EF7\u4E0E\u6210\u672C\u5747\u8861\uFF0C\u9002\u5408\u6709\u4EE3\u8868\u4F5C\u7684\u6210\u957F\u578B\u827A\u4EBA\u3002" },
  arena: { id: "arena", name: "\u4F53\u80B2\u9986\u5DE1\u6F14", icon: "\u{1F3DF}\uFE0F", capacity: 14e3, minFame: 48, minDates: 14, maxDates: 36, showsPerWeek: 2, prodCostBase: 22e3, ticketBase: 80, from: 1965, tierFit: 0.86, fanConvert: 1, buzzPerShow: 1.25, desc: "\u4E07\u4EBA\u573A\u9986\uFF0C\u7968\u623F\u4E0E\u5236\u4F5C\u6210\u672C\u90FD\u4E0A\u91CF\uFF1A\u9700\u8981\u4E00\u7EBF\u53F7\u53EC\u529B\u4E0E\u624E\u5B9E\u7684\u821E\u53F0\u5B9E\u529B\uFF0C\u5426\u5219\u7A7A\u5EA7\u4F1A\u5F88\u663E\u773C\u3002" },
  stadium: { id: "stadium", name: "\u4F53\u80B2\u573A\u5DE1\u6F14", icon: "\u{1F3DF}\uFE0F", capacity: 46e3, minFame: 73, minDates: 16, maxDates: 48, showsPerWeek: 2, prodCostBase: 82e3, ticketBase: 108, from: 1975, tierFit: 0.6, fanConvert: 0.95, buzzPerShow: 2.4, desc: "\u51E0\u4E07\u4EBA\u5408\u5531\u7684\u8D85\u7EA7\u5DE1\u6F14\uFF1A\u53EA\u6709\u771F\u6B63\u7684\u5DE8\u661F\u6491\u5F97\u8D77\uFF0C\u5355\u573A\u6210\u672C\u60CA\u4EBA\uFF0C\u4F46\u603B\u7968\u623F\u4E0E\u8BDD\u9898\u5EA6\u4E5F\u662F\u738B\u70B8\u3002" },
  residency: { id: "residency", name: "\u9A7B\u573A\u6F14\u51FA", icon: "\u{1F3B0}", capacity: 4200, minFame: 40, minDates: 8, maxDates: 24, showsPerWeek: 3, prodCostBase: 10500, ticketBase: 92, from: 1992, tierFit: 1.02, fanConvert: 1.05, buzzPerShow: 0.75, desc: "\u62C9\u65AF\u7EF4\u52A0\u65AF\u5F0F\u957F\u671F\u9A7B\u5531\uFF1A\u4E0D\u7528\u5168\u7F8E\u5954\u6CE2\u3001\u7968\u4EF7\u9AD8\u3001\u6210\u672C\u53EF\u63A7\uFF0C\u9002\u5408\u9700\u8981\u7167\u987E\u72B6\u6001\u6216\u60F3\u7A33\u5B9A\u8D5A\u94B1\u7684\u5927\u724C\u3002" }
};
var VOCAL_MODES = {
  live: { id: "live", name: "\u5168\u5F00\u9EA6\u771F\u5531", icon: "\u{1F3A4}", desc: "\u6BCF\u573A\u5168\u529B\u771F\u5531\uFF1A\u6700\u8017\u4F53\u529B\uFF0C\u4F46\u73B0\u573A\u8BC4\u5206\u4E0E\u53E3\u7891\u6700\u7A33\uFF0C\u662F\u4F20\u5947\u73B0\u573A\u7684\u552F\u4E00\u6B63\u8DEF\u3002", energyMult: 1, ratingMod: 0, incidentChance: 0 },
  half: { id: "half", name: "\u534A\u5F00\u9EA6", icon: "\u{1F39A}\uFE0F", desc: "\u57AB\u97F3\u8F85\u52A9\uFF1A\u53EA\u8017\u7EA6 72% \u4F53\u529B\uFF0C\u73B0\u573A\u8BC4\u5206 -5\uFF1B\u6BCF\u573A\u7EA6 9% \u6982\u7387\u88AB\u89C2\u4F17\u8BC6\u7834\u201C\u534A\u5F00\u9EA6\u201D\uFF0C\u635F\u53E3\u7891\u3002", energyMult: 0.72, ratingMod: -5, incidentChance: 0.09, incident: "half_exposed" },
  lipsync: { id: "lipsync", name: "\u5BF9\u53E3\u578B\u5047\u5531", icon: "\u{1F48B}", desc: "\u51E0\u4E4E\u4E0D\u8017\u4F53\u529B\uFF0842%\uFF09\uFF0C\u4F46\u73B0\u573A\u8BC4\u5206 -11\uFF1B\u6BCF\u573A\u7EA6 22% \u6982\u7387\u88AB\u73B0\u573A\u6293\u5305\uFF1A\u53E3\u7891\u91CD\u521B\u3001\u8D5E\u52A9\u5546\u64A4\u8D44\u5E76\u7D22\u8D54\u3002", energyMult: 0.42, ratingMod: -11, incidentChance: 0.22, incident: "lipsync_caught" },
  slack: { id: "slack", name: "\u5212\u6C34", icon: "\u{1F41F}", desc: "\u7701\u529B\u6577\u884D\uFF08\u4F53\u529B\u4EC5\u8017 34%\uFF09\uFF0C\u73B0\u573A\u8BC4\u5206\u66B4\u8DCC -16\uFF1B\u6BCF\u573A\u7EA6 26% \u6982\u7387\u88AB\u62CD\u4E0B\u5212\u6C34\u7247\u6BB5\u75AF\u4F20\uFF1A\u8BDD\u9898\u5EA6\u4E0A\u5347\u4F46\u53E3\u7891\u53D7\u635F\u3002", energyMult: 0.34, ratingMod: -16, incidentChance: 0.26, incident: "slack_viral" }
};
var TOUR_SPONSORS = [
  { id: "local", name: "\u672C\u5730\u5531\u7247\u884C / \u7CBE\u917F\u8054\u5408\u8D5E\u52A9", icon: "\u{1F37A}", upfront: 12e3, perShow: 900, bonusPerShow: 300, minRating: 64, desc: "\u5730\u65B9\u54C1\u724C\u8054\u5408\u8D5E\u52A9\uFF1A\u95E8\u69DB\u4F4E\uFF0C\u53E3\u7891 \u226564 \u5206\u6BCF\u573A\u989D\u5916\u5956\u52B1\uFF1B\u64A4\u8D44\u98CE\u9669\u5C0F\u3002" },
  { id: "drink", name: "\u5168\u56FD\u996E\u6599\u54C1\u724C", icon: "\u{1F964}", upfront: 6e4, perShow: 3500, bonusPerShow: 1200, minRating: 68, desc: "\u5168\u56FD\u6027\u5FEB\u6D88\u54C1\u724C\uFF1A\u8981\u6C42\u73B0\u573A\u53E3\u7891\u7A33\u5B9A\u5728 68 \u5206\u4EE5\u4E0A\uFF0C\u5426\u5219\u6BCF\u573A\u53EA\u4ED8\u57FA\u7840\u8D5E\u52A9\u8D39\u3002" },
  { id: "auto", name: "\u6C7D\u8F66 / \u79D1\u6280\u51A0\u540D", icon: "\u{1F697}", upfront: 18e4, perShow: 9e3, bonusPerShow: 3e3, minRating: 74, desc: "\u51A0\u540D\u7EA7\u8D5E\u52A9\uFF1A\u821E\u53F0\u51A0\u540D\u9732\u51FA\uFF0C\u8981\u6C42\u4E00\u7EBF\u53F7\u53EC\u529B\u4E0E 74 \u5206\u4EE5\u4E0A\u53E3\u7891\u3002" },
  { id: "lux", name: "\u5962\u4F88\u54C1\u5168\u7403\u4EE3\u8A00\u7EA7\u8D5E\u52A9", icon: "\u{1F48E}", upfront: 45e4, perShow: 2e4, bonusPerShow: 8e3, minRating: 80, desc: "\u56FD\u9645\u5962\u4F88\u54C1\u96C6\u56E2\uFF1A\u53E3\u7891\u5FC5\u987B 80 \u5206\u4EE5\u4E0A\uFF1B\u5047\u5531\u88AB\u6293\u7ACB\u5373\u64A4\u8D44\u5E76\u7D22\u8D54 50% \u9884\u4ED8\u91D1\uFF08\u9700\u77E5\u540D\u5EA6 \u2265 60\uFF09\u3002" }
];
function tourSponsorsForYear(year) {
  const sc = dollarScale(year);
  return TOUR_SPONSORS.map((sp) => ({ ...sp, upfront: Math.round(sp.upfront * sc / 100) * 100, perShow: Math.round(sp.perShow * sc / 100) * 100, bonusPerShow: Math.round(sp.bonusPerShow * sc / 50) * 50 }));
}
function tourSponsorById(id, year) {
  if (!id) return null;
  return tourSponsorsForYear(year).find((x) => x.id === id) ?? null;
}
function hasRecentWork(s, artist) {
  for (const r of s.releases) {
    if (r.artistId === artist.id && r.launched && s.date.absWeek - r.releaseAbsWeek <= 52) return true;
  }
  return clamp(artist.buzz ?? 25, 0, 100) >= 55;
}
function tourTierAvailable(tier, year, artist) {
  const def = TOUR_TIERS[tier];
  if (year < def.from) return { ok: false, reason: `${def.name}\u8981\u5230 ${def.from} \u5E74\u624D\u6210\u6C14\u5019` };
  if (artist.fame < def.minFame) return { ok: false, reason: `\u77E5\u540D\u5EA6\u4E0D\u8DB3\uFF08\u9700\u8981 \u2265 ${def.minFame}\uFF0C\u5F53\u524D ${Math.round(artist.fame)}\uFF09` };
  return { ok: true };
}
function canCompanyTour(artist) {
  return artist.contract.type === "full360" || artist.contract.type === "management";
}
var PRODUCTION_LEVELS = [
  { level: 1, name: "\u8F66\u5E93\u7EA7\u81EA\u5236", costMult: 0.45, priceMult: 0.72, ratingBonus: -14, demandMult: 0.86, buzzBonus: -0.2, desc: "\u501F\u6765\u7684\u97F3\u7BB1\u3001\u624B\u7ED8\u6D77\u62A5\u548C\u51E0\u76CF\u4E32\u706F\u2014\u2014\u7EAF\u9760\u70ED\u60C5\u6491\u573A\u3002" },
  { level: 2, name: "\u57FA\u7840\u706F\u5149\u97F3\u54CD", costMult: 0.62, priceMult: 0.82, ratingBonus: -10, demandMult: 0.92, buzzBonus: -0.1, desc: "\u6807\u51C6\u9152\u5427/\u5C0F\u5267\u573A\u914D\u7F6E\uFF1A\u80FD\u542C\u6E05\uFF0C\u770B\u5F97\u89C1\uFF0C\u4F46\u522B\u6307\u671B\u821E\u7F8E\u3002" },
  { level: 3, name: "\u5C0F\u578B\u4E13\u4E1A\u5DE1\u6F14", costMult: 0.8, priceMult: 0.9, ratingBonus: -6, demandMult: 0.97, buzzBonus: 0, desc: "\u4E13\u4E1A\u8C03\u97F3\u53F0\u3001\u57FA\u7840\u706F\u67B6\u4E0E\u80CC\u666F LED\uFF0C\u4F53\u9762\u7684\u8D77\u6B65\u89C4\u683C\u3002" },
  { level: 4, name: "\u6807\u51C6\u5546\u4E1A\u5236\u4F5C", costMult: 1, priceMult: 1, ratingBonus: -2, demandMult: 1, buzzBonus: 0, desc: "\u591A\u673A\u4F4D\u6444\u50CF\u3001\u5347\u964D\u53F0\u96CF\u5F62\u4E0E\u7EDF\u4E00\u89C6\u89C9\uFF1A\u884C\u4E1A\u6807\u51C6\u914D\u7F6E\u3002" },
  { level: 5, name: "\u8FDB\u9636\u706F\u5149\u4E0E\u70DF\u82B1", costMult: 1.25, priceMult: 1.1, ratingBonus: 2, demandMult: 1.03, buzzBonus: 0.15, desc: "\u52A8\u6001\u706F\u9635\u3001\u51B7\u7130\u706B\u4E0E\u5F00\u573A\u77ED\u7247\uFF0C\u89C2\u4F17\u4F1A\u4E3B\u52A8\u638F\u624B\u673A\u5F55\u50CF\u3002" },
  { level: 6, name: "\u5927\u578B\u821E\u53F0\u673A\u68B0", costMult: 1.55, priceMult: 1.2, ratingBonus: 5, demandMult: 1.06, buzzBonus: 0.3, desc: "\u65CB\u8F6C\u821E\u53F0\u3001\u5347\u964D\u81C2\u4E0E\u73AF\u7ED5\u97F3\u54CD\uFF1A\u4E2D\u578B\u573A\u9986\u7684\u7968\u623F\u4FDD\u8BC1\u3002" },
  { level: 7, name: "\u5B9A\u5236\u4E3B\u9898\u821E\u7F8E", costMult: 1.95, priceMult: 1.32, ratingBonus: 8, demandMult: 1.09, buzzBonus: 0.45, desc: "\u4E3A\u6574\u5F20\u4E13\u8F91\u91CF\u8EAB\u6253\u9020\u7684\u53D9\u4E8B\u821E\u53F0\u4E0E\u4E13\u5C5E\u88C5\u7F6E\u827A\u672F\u3002" },
  { level: 8, name: "\u9AD8\u89C4\u683C\u89C6\u89C9\u5927\u79C0", costMult: 2.5, priceMult: 1.46, ratingBonus: 11, demandMult: 1.12, buzzBonus: 0.65, desc: "\u5DE8\u578B LED \u66F2\u9762\u5C4F\u3001\u6FC0\u5149\u77E9\u9635\u4E0E\u5B9A\u5236\u670D\u88C5\uFF1A\u8BDD\u9898\u5EA6\u62C9\u6EE1\u3002" },
  { level: 9, name: "\u4F53\u80B2\u573A\u5DE8\u5236", costMult: 3.2, priceMult: 1.62, ratingBonus: 14, demandMult: 1.15, buzzBonus: 0.85, desc: "\u5EF6\u4F38\u53F0\u76F4\u901A\u5185\u573A\u3001\u6F2B\u5929\u7EB8\u82B1\u4E0E\u5B9A\u5236\u70DF\u82B1\u79C0\uFF0C\u4E3A\u51E0\u4E07\u4EBA\u8BBE\u8BA1\u3002" },
  { level: 10, name: "\u4F20\u5947\u7EA7\u89C6\u542C\u76DB\u5BB4", costMult: 4.2, priceMult: 1.85, ratingBonus: 18, demandMult: 1.2, buzzBonus: 1.1, desc: "\u5168\u606F\u6295\u5F71\u3001\u98DE\u884C\u821E\u53F0\u3001\u65E0\u4EBA\u673A\u7F16\u961F\u4E0E\u4EA4\u54CD\u4E50\u56E2\u2014\u2014\u6BCF\u4E00\u573A\u90FD\u662F\u53EF\u4EE5\u88AB\u5199\u8FDB\u7EAA\u5F55\u7247\u7684\u540D\u573A\u9762\uFF0C\u4E5F\u662F\u6700\u70E7\u94B1\u7684\u541E\u91D1\u517D\u3002" }
];
function clampProdLevel(level) {
  return clamp(Math.round(level || 4), 1, 10);
}
function prodLevelDef(level) {
  return PRODUCTION_LEVELS[clampProdLevel(level) - 1];
}
function suggestedTicketPrice(tier, year, artist, productionLevel = 4) {
  const def = TOUR_TIERS[tier];
  const pl = prodLevelDef(productionLevel);
  const base = def.ticketBase * dollarScale(year) * (0.72 + clamp(artist.fame, 0, 100) / 165) * pl.priceMult;
  return Math.max(5, Math.round(base));
}
function prodCostMult(level) {
  return prodLevelDef(level).costMult;
}
function prodRatingMod(level) {
  return prodLevelDef(level).ratingBonus;
}
function prodDemandMod(level) {
  return prodLevelDef(level).demandMult;
}
function computeTourDemand(s, artist) {
  const fameIdx = clamp(artist.fame / 100, 0, 1);
  const diehardIdx = clamp(Math.pow(Math.max(0, artist.diehardFans ?? 0) / 35e4, 0.28), 0.04, 1.25);
  const casual = Math.max(0, artist.fans - (artist.diehardFans ?? 0));
  const casualIdx = clamp(Math.pow(casual / 4e6, 0.24), 0.04, 1.15);
  let catalog = 0;
  for (const r of s.releases) {
    if (r.artistId !== artist.id || !r.launched || s.date.absWeek - r.releaseAbsWeek > 104) continue;
    const pos = r.kind === "single" ? r.peakSingle : r.peakAlbum;
    const posScore = pos == null ? 0 : clamp((101 - Math.min(100, pos)) / 100, 0, 1);
    const weekScore = Math.exp(-(s.date.absWeek - r.releaseAbsWeek) / 60);
    catalog = Math.max(catalog, (posScore * 0.7 + clamp(r.heat / 100, 0, 1) * 0.3) * (0.55 + 0.45 * weekScore));
  }
  const stats = effectiveStats(artist);
  const stageIdx = stats.stage / 100;
  const chem = (artist.chemistry ?? 82) / 100;
  const pub = (artist.publicRep ?? 55) / 100;
  const fan = (artist.fandomRep ?? 55) / 100;
  const genreT = genreFitLabel(artist.genre, s.date.year) / 1.1;
  const base = (0.3 * fameIdx + 0.27 * diehardIdx + 0.13 * casualIdx + 0.2 * catalog + 0.1 * stageIdx) * (0.72 + 0.2 * pub + 0.1 * fan) * (0.94 + 0.06 * chem) * clamp(0.86 + 0.14 * genreT, 0.85, 1.1);
  return clamp(base, 0.03, 1.15);
}
function defaultTourParams(s, artist, tier) {
  const def = TOUR_TIERS[tier];
  const dates = clamp(Math.round((def.minDates + def.maxDates) / 2), def.minDates, def.maxDates);
  return {
    artistId: artist.id,
    tier,
    totalDates: dates,
    ticketPrice: suggestedTicketPrice(tier, s.date.year, artist, 2),
    productionLevel: 2,
    supportAct: "none",
    rehearsalWeeks: 1,
    startDelayWeeks: 0
  };
}
function forecastTour(s, artist, params, world) {
  const def = TOUR_TIERS[params.tier];
  const year = s.date.year;
  const scale = dollarScale(year);
  const dates = clamp(Math.round(params.totalDates), def.minDates, def.maxDates);
  const spw = def.showsPerWeek;
  const weeksTotal = Math.ceil(dates / spw);
  const suggested = suggestedTicketPrice(params.tier, year, artist, params.productionLevel);
  const warnings = [];
  const fa = {
    tier: params.tier,
    weeksTotal,
    dates,
    showsPerWeek: spw,
    suggestedPrice: suggested,
    fillAvg: 0,
    attendance: 0,
    capacity: def.capacity * dates,
    ticketRevenue: 0,
    merchRevenue: 0,
    gross: 0,
    companyRevenue: 0,
    costs: 0,
    companyProfit: 0,
    avgRating: 0,
    diehardGainPct: 0,
    warnings,
    ok: false,
    bookingShare: artist.contract.bookingShare ?? 0
  };
  const avail = tourTierAvailable(params.tier, year, artist);
  if (!avail.ok) {
    fa.error = avail.reason;
    return fa;
  }
  if (!canCompanyTour(artist)) {
    fa.error = "\u8BE5\u827A\u4EBA\u7B7E\u7684\u662F\u5531\u7247\u7EA6/\u53D1\u884C\u6388\u6743\u7EA6\uFF0C\u5DE1\u6F14\u7531\u827A\u4EBA\u81EA\u7406\uFF0C\u516C\u53F8\u6CA1\u6709\u5DE1\u6F14\u7ECF\u8425\u6743\u4E0E\u5206\u6210";
    return fa;
  }
  if (artist.tourId) {
    fa.error = "\u8BE5\u827A\u4EBA\u5DF2\u5728\u5DE1\u6F14\u4E2D\u6216\u5DF2\u6392\u5B9A\u5DE1\u6F14";
    return fa;
  }
  const abs = s.date.absWeek + (params.startDelayWeeks ?? 0) + params.rehearsalWeeks;
  const base = computeTourDemand(s, artist);
  const stageStats = effectiveStats(artist);
  const cmod = conditionMods(artist);
  const price = Math.max(1, params.ticketPrice);
  const priceFactor = clamp(Math.pow(suggested / price, 0.7), 0.35, 1.5);
  const tooCheap = price < suggested * 0.62;
  const tooDear = price > suggested * 1.45;
  const supportFame = params.supportAct === "star" ? 78 : params.supportAct === "label" ? 0 : 0;
  const supportFactor = params.supportAct === "star" ? 1.1 : params.supportAct === "label" ? 1.02 : 1;
  const rehearsalFactor = 0.9 + params.rehearsalWeeks * 0.04;
  const prodDemand = prodDemandMod(params.productionLevel);
  const tourWorldMult = world ? world.channelMult.tour ?? 1 : 1;
  const regionList = params.regions ?? [];
  const overseasTourFactor = computeOverseasTourFactor(artist, regionList, year, s);
  if (regionList.length) {
    for (const rid of regionList) {
      const pop = regionPopOf(artist, rid);
      if (pop < 20) warnings.push(`\u827A\u4EBA\u5728${regionDef(rid)?.name ?? rid}\u7684\u6B22\u8FCE\u5EA6\u504F\u4F4E\uFF08${Math.round(pop)}\uFF09\uFF1A\u6D77\u5916\u573A\u6B21\u53EF\u80FD\u5750\u4E0D\u6EE1\uFF0C\u5EFA\u8BAE\u5148\u53D1\u7247\u6216\u505A\u5730\u533A\u8425\u9500\u3002`);
    }
    warnings.push(`\u542B ${regionList.length} \u4E2A\u6D77\u5916\u5730\u533A\uFF1A\u9884\u8BA1\u4E0A\u5EA7\u4E0E\u603B\u7968\u623F\u63D0\u5347\u7EA6 ${Math.round(overseasTourFactor * 45)}%\uFF0C\u5DE1\u6F14\u5236\u4F5C\u4E0E\u5DEE\u65C5\u6210\u672C +${Math.round(regionList.length * 22)}%\u3002`);
  }
  const oversatBase = (() => {
    const last = artist.cooldowns?.["lastTourEndAbs"];
    if (last != null && s.date.absWeek - last < 110) return 0.82;
    return 1;
  })();
  const vmF = VOCAL_MODES[params.vocalMode ?? "live"];
  const purposeF = params.purpose ?? "era";
  const purposeFillF = purposeF === "independent" ? 0.84 : purposeF === "farewell" ? 1.3 : hasRecentWork(s, artist) ? 1.1 : 0.94;
  const purposeCostF = purposeF === "independent" ? 0.8 : 1;
  if (purposeF === "farewell" && !(artist.age >= 42 || artist.fame >= 55)) {
    fa.error = "\u9690\u9000 Farewell \u5DE1\u6F14\u9700\u8981\u827A\u4EBA\u5E74\u6EE1 42 \u5C81\u6216\u77E5\u540D\u5EA6 \u2265 55\uFF08\u4F20\u5947\u7EA7\u8C22\u5E55\uFF09";
    return fa;
  }
  let ratingEst = stageStats.stage * 0.34 + stageStats.vocal * 0.22 + prodRatingMod(params.productionLevel) + params.rehearsalWeeks * 3 + ((artist.chemistry ?? 82) - 70) * 0.15 + 10 + 22 + vmF.ratingMod;
  ratingEst = clamp(ratingEst, 25, 96);
  let fillSum = 0, attTotal = 0, grossT = 0, ticketT = 0, merchT = 0, costT = 0;
  let ratingRoll = ratingEst;
  let energy = artist.energy;
  for (let w = 0; w < weeksTotal; w++) {
    const weekAbs = abs + w;
    const dThis = Math.min(dates - w * spw, spw);
    if (dThis <= 0) break;
    const wk = (Math.floor(weekAbs / 52) % 52 + 52) % 52 + 1;
    const yearOffset = Math.floor((weekAbs - s.date.absWeek) / 52);
    const seasonMult = (() => {
      const ww = (s.date.week - 1 + w) % 52 + 1;
      return ww >= 46 || ww <= 52 ? 1.07 : ww <= 2 ? 0.96 : ww >= 18 && ww <= 34 ? 1.03 : 1;
    })();
    const momentum = 1 + (w === 0 ? 0 : (ratingRoll - 68) / 100 * 0.55) + (clamp(artist.buzz ?? 25, 0, 100) - 30) / 650;
    const priceF = clamp(Math.pow(suggested / price, 0.7) * (1 - w * 8e-3 * (price > suggested ? 0.6 : 1)), 0.3, 1.5);
    const fill = clamp(base * def.tierFit * priceF * prodDemand * rehearsalFactor * supportFactor * momentum * seasonMult * tourWorldMult * oversatBase * purposeFillF * (1 - 0.028 * w) * clamp(1 + overseasTourFactor * 0.5, 0.85, 2.4), 0.03, 1.05);
    fillSum += fill;
    const cancelled = energy < 16 && w > 0 ? dThis >= 2 ? 1 : 0 : 0;
    const showDates = dThis - cancelled;
    const att = def.capacity * fill * showDates;
    attTotal += att;
    const merchPerHead = 6.5 * scale * (1 + 0.25 * (params.productionLevel - 1)) * (params.tier === "club" || params.tier === "theater" ? 1.2 : 0.95);
    const ticketRev = att * price;
    const merchRev = att * merchPerHead * 0.45;
    const fullCost = dThis * def.prodCostBase * prodCostMult(params.productionLevel) * scale + dThis * 850 * scale + (params.supportAct === "star" ? dThis * 3200 * scale : 0);
    const cost = fullCost * 0.3;
    ticketT += ticketRev;
    merchT += merchRev;
    grossT += ticketRev + merchRev;
    costT += cost;
    ratingRoll = clamp(ratingEst - w * 0.5 + (energy < 35 ? -6 : 0) + (Math.random() - 0.5) * 8, 25, 99);
    energy -= showDates * 3.6;
  }
  const totalWeeksReal = Math.ceil(dates / spw);
  const rehearsalCost = params.rehearsalWeeks * def.prodCostBase * 0.18 * scale;
  const supportStarTotal = params.supportAct === "star" ? 0 : 0;
  const costs = (costT + rehearsalCost + supportStarTotal) * purposeCostF * (1 + 0.22 * regionList.length);
  const gross = grossT;
  const share = artist.contract.bookingShare ?? 0;
  fa.fillAvg = fillSum / Math.max(1, totalWeeksReal);
  fa.attendance = attTotal;
  fa.ticketRevenue = ticketT;
  fa.merchRevenue = merchT;
  fa.gross = gross;
  fa.companyRevenue = gross * share;
  fa.costs = costs;
  fa.companyProfit = fa.companyRevenue - costs;
  fa.avgRating = clamp(round(ratingEst - 1.5, 0), 25, 96);
  fa.diehardGainPct = attTotal / Math.max(1e3, artist.diehardFans) * def.fanConvert * 0.35 * 100;
  if (tooDear) warnings.push(`\u7968\u4EF7\u9AD8\u4E8E\u5EFA\u8BAE\u4EF7 ${Math.round((price / suggested - 1) * 100)}%\uFF1A\u4E0A\u5EA7\u7387\u4F1A\u4E0B\u964D\uFF0C\u7C89\u4E1D\u53EF\u80FD\u62B1\u6028\u201C\u5403\u76F8\u96BE\u770B\u201D\uFF08\u7C89\u5708\u53E3\u7891\u4E0B\u964D\uFF09\u3002`);
  if (tooCheap) warnings.push("\u7968\u4EF7\u8FDC\u4F4E\u4E8E\u5EFA\u8BAE\u4EF7\uFF1A\u5BB9\u6613\u552E\u7F44\u3001\u8D5A\u5F97\u5C11\uFF0C\u4F46\u73B0\u573A\u6C14\u6C1B\u4E0E\u6B7B\u5FE0\u8F6C\u5316\u66F4\u597D\u3002");
  if (fa.fillAvg < 0.4) warnings.push("\u9884\u4F30\u4E0A\u5EA7\u7387\u504F\u4F4E\uFF0C\u53EF\u80FD\u4E8F\u94B1\uFF1A\u8003\u8651\u964D\u4F4E\u7968\u4EF7\u3001\u51CF\u5C11\u573A\u6B21\u3001\u6362\u5C0F\u4E00\u6863\u573A\u9986\uFF0C\u6216\u5148\u79EF\u7D2F\u6B7B\u5FE0\u7C89\u4E0E\u70ED\u5355\u3002");
  if (fa.fillAvg > 0.98) warnings.push("\u9884\u552E\u706B\u7206\u3001\u9884\u8BA1\u573A\u573A\u552E\u7F44\uFF1A\u53EF\u4EE5\u9002\u5F53\u63D0\u9AD8\u7968\u4EF7\u6216\u8003\u8651\u5347\u7EA7\u573A\u9986\u6863\u6B21\u3002");
  if (fa.companyProfit < 0) warnings.push(`\u9884\u8BA1\u516C\u53F8\u5206\u6210\u4E3A\u8D1F\uFF08\u7EA6 $${Math.round(fa.companyProfit).toLocaleString()}\uFF09\uFF1A\u5DE1\u6F14\u8D5A\u7684\u7968\u623F\u5927\u90E8\u5206\u5F52\u827A\u4EBA\uFF0C\u516C\u53F8\u5206\u6210\u6BD4\u4F8B ${(share * 100).toFixed(0)}% \u53EF\u80FD\u8986\u76D6\u4E0D\u4E86\u5236\u4F5C\u6210\u672C\u3002`);
  if (artist.energy < 45) warnings.push("\u827A\u4EBA\u5F53\u524D\u4F53\u529B\u504F\u4F4E\uFF0C\u5DE1\u6F14\u9014\u4E2D\u53EF\u80FD\u4F53\u529B\u4E0D\u652F\u5BFC\u81F4\u53D6\u6D88\u573A\u6B21\u3002");
  if ((artist.conditions ?? []).some((c) => ["burnout", "depression", "addiction", "vocal_damage"].includes(c.id))) warnings.push("\u827A\u4EBA\u6709\u4E25\u91CD\u8EAB\u5FC3\u72B6\u6001\uFF0C\u5DE1\u6F14\u671F\u95F4\u53D6\u6D88\u6F14\u51FA\u4E0E\u53E3\u7891\u4E0B\u6ED1\u98CE\u9669\u9AD8\uFF0C\u5EFA\u8BAE\u5148\u6CBB\u7597\u4F11\u517B\u3002");
  if (tourWorldMult < 0.5) warnings.push("\u5F53\u524D\u6709\u91CD\u5927\u884C\u4E1A/\u4E16\u754C\u4E8B\u4EF6\u51B2\u51FB\u7EBF\u4E0B\u6F14\u51FA\uFF0C\u5DE1\u6F14\u7968\u623F\u4F1A\u5927\u6253\u6298\u6263\u3002");
  fa.ok = true;
  return fa;
}
function createTour(s, rng, params) {
  const artist = findArtistById(s, params.artistId);
  if (!artist || !s.artists.includes(artist)) return { ok: false, error: "\u627E\u4E0D\u5230\u8BE5\u827A\u4EBA" };
  if (artist.tourId) return { ok: false, error: "\u8BE5\u827A\u4EBA\u5DF2\u6709\u8FDB\u884C\u4E2D\u6216\u5DF2\u6392\u5B9A\u7684\u5DE1\u6F14" };
  const def = TOUR_TIERS[params.tier];
  const purpose = params.purpose ?? "era";
  if (purpose === "farewell" && !(artist.age >= 42 || artist.fame >= 55)) return { ok: false, error: "\u9690\u9000 Farewell \u5DE1\u6F14\u9700\u8981\u827A\u4EBA\u5E74\u6EE1 42 \u5C81\u6216\u77E5\u540D\u5EA6 \u2265 55\uFF08\u4F20\u5947\u7EA7\u8C22\u5E55\uFF09" };
  const fc = forecastTour(s, artist, params);
  if (!fc.ok) return { ok: false, error: fc.error };
  const dates = clamp(Math.round(params.totalDates), def.minDates, def.maxDates);
  const totalWeeks = Math.ceil(dates / def.showsPerWeek);
  let supportArtistId;
  let supportName;
  if (params.supportAct === "label") {
    const openers = s.artists.filter((a) => a.id !== artist.id && a.contract.type !== "management").sort((a, b) => a.fame - b.fame);
    if (!openers.length) return { ok: false, error: "\u5382\u724C\u91CC\u6CA1\u6709\u5176\u4ED6\u53EF\u4EE5\u6696\u573A\u7684\u827A\u4EBA" };
    const pick = params.supportArtistId ? openers.find((a) => a.id === params.supportArtistId) ?? openers[0] : openers[0];
    supportArtistId = pick.id;
    supportName = pick.name;
  }
  const year = s.date.year;
  const pooled = [];
  const usPool = getVenuePool("us", params.tier);
  for (let i = 0; i < 6; i++) pooled.push(...usPool);
  for (const rid of params.regions ?? []) {
    const f = computeOverseasTourFactor(artist, [rid], year, s);
    const weight = clamp(Math.round(1 + f * 3), 1, 6);
    const poolR = getVenuePool(rid, params.tier);
    for (let i = 0; i < weight; i++) pooled.push(...poolR);
  }
  const venues = [];
  let guard = 0;
  while (venues.length < dates) {
    const batch = rng.shuffle(pooled);
    for (const v of batch) {
      if (venues.length >= dates) break;
      if (venues.length < 4 || !venues.slice(-3).includes(v)) venues.push(v);
    }
    guard += 1;
    if (guard > 40) {
      while (venues.length < dates) venues.push(rng.pick(usPool));
    }
  }
  const cities = [];
  for (const v of venues) {
    const c = v.split("\xB7")[0];
    if (!cities.includes(c)) cities.push(c);
  }
  const titleSuffix = { club: "\u4FF1\u4E50\u90E8\u5DE1\u6F14", theater: "\u5267\u9662\u5DE1\u6F14", arena: "\u4E16\u754C\u5DE1\u6F14", stadium: "\u4F53\u80B2\u573A\u5DE1\u6F14", residency: "\u9A7B\u573A\u79C0" };
  const startAbsWeek = s.date.absWeek + (params.startDelayWeeks ?? 0);
  const tour = {
    id: `tr${s.seq++}`,
    artistId: artist.id,
    name: params.name?.trim() || `${artist.name} ${year} ${purpose === "farewell" ? "Farewell \u544A\u522B\u5DE1\u6F14" : purpose === "independent" ? "\u72EC\u7ACB\u5DE1\u6F14" : titleSuffix[params.tier]}`,
    tier: params.tier,
    status: "rehearsal",
    totalDates: dates,
    datesDone: 0,
    totalWeeks,
    weeksDone: 0,
    rehearsalWeeks: clamp(params.rehearsalWeeks, 0, 3),
    rehearsalLeft: clamp(params.rehearsalWeeks, 0, 3),
    ticketPrice: Math.max(1, params.ticketPrice),
    suggestedPrice: fc.suggestedPrice,
    productionLevel: params.productionLevel,
    supportAct: params.supportAct,
    supportArtistId,
    supportName,
    regions: params.regions ?? [],
    cities,
    venues,
    createdAbsWeek: s.date.absWeek,
    createdYear: year,
    startAbsWeek,
    totalAttendance: 0,
    totalCapacity: def.capacity * dates,
    totalGross: 0,
    totalCost: 0,
    companyRevenue: 0,
    companyProfit: 0,
    ratingSum: 0,
    ratingCount: 0,
    avgRating: 0,
    lastRating: 0,
    cancelledShows: 0,
    weeklyLog: [],
    demandBase: computeTourDemand(s, artist),
    tourMultBase: 1,
    vocalMode: params.vocalMode ?? "live",
    liveRep: 62,
    showLogs: [],
    sponsor: tourSponsorById(params.sponsor?.id, year),
    ticketHistory: [{ absWeek: s.date.absWeek, price: Math.max(1, params.ticketPrice) }],
    purpose,
    recorded: params.recordedShowIndex != null,
    recordedShowIndex: params.recordedShowIndex,
    dvdTier: params.dvdTier ?? 2
  };
  if (tour.sponsor) {
    s.label.cash += tour.sponsor.upfront;
    s.label.totalRevenue += tour.sponsor.upfront;
    tour.companyRevenue += tour.sponsor.upfront;
    tour.companyProfit += tour.sponsor.upfront;
  }
  s.tours.push(tour);
  artist.tourId = tour.id;
  if (tour.rehearsalLeft <= 0) tour.status = "active";
  const regionNames = (tour.regions ?? []).map((id) => regionDef(id)?.name ?? id);
  news(
    s,
    `\u{1F3A4} ${artist.name} \u5BA3\u5E03\u300C${tour.name}\u300D${(params.startDelayWeeks ?? 0) > 0 ? `\uFF08${params.startDelayWeeks} \u5468\u540E\u542F\u52A8\uFF09` : ""}`,
    "info",
    `\u5171 ${dates} \u573A\uFF0C\u8986\u76D6 ${cities.slice(0, 4).join("\u3001")}${cities.length > 4 ? " \u7B49\u57CE\u5E02" : ""}${regionNames.length ? `\uFF0C\u5E76\u589E\u8BBE\u6D77\u5916\u7AD9\uFF1A${regionNames.join("\u3001")}` : ""}\uFF1B\u9996\u7AD9 ${venues[0]}\uFF1B\u7968\u4EF7 $${tour.ticketPrice}\uFF0C\u9884\u8BA1 ${totalWeeks} \u5468\u3002${supportName ? `\u540C\u5382\u724C\u65B0\u4EBA ${supportName} \u5C06\u62C5\u4EFB\u6696\u573A\u5609\u5BBE\u3002` : ""}${tour.purpose === "farewell" ? "\u8FD9\u5C06\u662F TA \u7684\u544A\u522B\u5DE1\u6F14\u2014\u2014\u6536\u5B98\u540E\u6B63\u5F0F\u9690\u9000\u3002" : tour.purpose === "independent" ? "\u72EC\u7ACB\u5DE1\u6F14\uFF1A\u5C0F\u6210\u672C\u3001\u4F4E\u538B\u3001\u4F4E\u5173\u6CE8\u3002" : ""}\u6F14\u51FA\u59FF\u6001\uFF1A${VOCAL_MODES[tour.vocalMode ?? "live"].name}\u3002${tour.sponsor ? `\u8D5E\u52A9\u5546\u300C${tour.sponsor.name}\u300D\u7B7E\u7EA6\uFF0C\u9884\u4ED8 $${tour.sponsor.upfront.toLocaleString()}\u3002` : ""}`,
    "player",
    "\u{1F3AB}"
  );
  return { ok: true, tour };
}
function processTours(s, rng, report, world) {
  const year = s.date.year;
  const week = s.date.week;
  const absWeek = s.date.absWeek;
  const scale = dollarScale(year);
  for (const tour of s.tours) {
    if (tour.status === "completed" || tour.status === "cancelled") continue;
    const artist = findArtistById(s, tour.artistId);
    if (!artist) {
      tour.status = "cancelled";
      continue;
    }
    if (tour.rehearsalLeft > 0) {
      const totalPrep = tour.rehearsalWeeks;
      if (absWeek < tour.startAbsWeek && tour.rehearsalLeft === totalPrep) {
        continue;
      }
      const def2 = TOUR_TIERS[tour.tier];
      const cost2 = Math.round(def2.prodCostBase * 0.18 * scale);
      report.costTotal += cost2;
      report.otherCosts += cost2;
      report.divisions.management.costs += cost2;
      tour.totalCost += cost2;
      tour.companyProfit -= cost2;
      tour.rehearsalCostPaid = (tour.rehearsalCostPaid ?? 0) + cost2;
      tour.rehearsalLeft -= 1;
      artist.energy = clamp(artist.energy + 1.5, 0, 100);
      artist.stress = clamp(artist.stress + 1, 0, 100);
      artist.happiness = clamp(artist.happiness + 1, 0, 100);
      if (tour.rehearsalLeft <= 0) {
        tour.status = "active";
        news(s, `\u{1F3AC} ${artist.name}\u300C${tour.name}\u300D\u6392\u7EC3\u5B8C\u6210\uFF0C\u6B63\u5F0F\u5F00\u8DD1\uFF01`, "info", `${tour.totalDates} \u573A\u5DE1\u6F14\u672C\u5468\u5F00\u6F14\uFF0C\u9996\u7AD9 ${tour.venues?.[0] ?? tour.cities[0] ?? "\u6D1B\u6749\u77F6"}\u3002`, "player", "\u{1F3A4}");
      }
      continue;
    }
    if (tour.status === "rehearsal") tour.status = "active";
    const def = TOUR_TIERS[tour.tier];
    const vm = VOCAL_MODES[tour.vocalMode ?? "live"];
    const purpose = tour.purpose ?? "era";
    const purposeFill = purpose === "independent" ? 0.84 : purpose === "farewell" ? 1.3 : hasRecentWork(s, artist) ? 1.1 : 0.94;
    const purposeCost = purpose === "independent" ? 0.8 : 1;
    const purposeBuzz = purpose === "farewell" ? 2.2 : purpose === "independent" ? 0.5 : 1.15;
    const datesThisWeek = Math.min(tour.totalDates - tour.datesDone, def.showsPerWeek);
    if (datesThisWeek <= 0) {
      finishTour(s, tour, artist);
      continue;
    }
    let cancelled = 0;
    const severe = (artist.conditions ?? []).some((c) => c.tone === "bad" && (c.id === "burnout" || c.id === "depression" || c.id === "addiction" || c.id === "vocal_damage"));
    if ((artist.energy < 16 || severe && rng.chance(0.3)) && tour.weeksDone > 0) {
      cancelled = datesThisWeek >= 2 ? 1 : 1;
      if (datesThisWeek === 1 && artist.energy < 8) cancelled = 1;
    }
    const showDates = Math.max(0, datesThisWeek - cancelled);
    const stats = effectiveStats(artist);
    const cmod = conditionMods(artist);
    const price = tour.ticketPrice;
    const suggested = tour.suggestedPrice;
    const priceFactor = clamp(Math.pow(suggested / price, 0.7), 0.35, 1.5);
    const supportFactor = tour.supportAct === "star" ? 1.1 : tour.supportAct === "label" ? 1.02 : 1;
    const rehearsalFactor = 0.9 + tour.rehearsalWeeks * 0.04;
    const regionsTour = tour.regions ?? [];
    const overseasTourFactor2 = computeOverseasTourFactor(artist, regionsTour, year, s);
    const weekVenues = tour.venues?.slice(tour.datesDone, tour.datesDone + datesThisWeek) ?? [];
    const prodDemand = prodDemandMod(tour.productionLevel);
    const worldTour = world ? world.channelMult.tour ?? 1 : 1;
    const tourDiscPct = (s.storeDiscounts ?? []).find((x) => x.scope === "tour" && x.weeksLeft > 0)?.pct ?? 0;
    const ww = week;
    const seasonMult = ww >= 46 || ww <= 52 ? 1.07 : ww <= 2 ? 0.96 : ww >= 18 && ww <= 34 ? 1.03 : 1;
    const w = tour.weeksDone;
    const repNow = tour.liveRep ?? 64;
    const momentum = 1 + (repNow - 68) / 100 * 0.55 + (clamp(artist.buzz ?? 25, 0, 100) - 30) / 650;
    const fill = clamp(tour.demandBase * def.tierFit * priceFactor * prodDemand * rehearsalFactor * supportFactor * momentum * seasonMult * worldTour * purposeFill * (1 + tourDiscPct / 100 * 1.6) * (1 - 0.028 * w) * clamp(1 + overseasTourFactor2 * 0.5, 0.85, 2.4), 0.03, 1.05);
    const attendance = def.capacity * fill * showDates;
    const merchPerHead = 6.5 * scale * (1 + 0.25 * (tour.productionLevel - 1)) * (tour.tier === "club" || tour.tier === "theater" ? 1.2 : 0.95);
    const ticketRev = attendance * price * (1 - tourDiscPct / 100);
    const merchRev = attendance * merchPerHead * 0.45;
    const gross = ticketRev + merchRev;
    const baseRate = stats.stage * 0.34 + stats.vocal * 0.22 + prodRatingMod(tour.productionLevel) + tour.rehearsalWeeks * 3 + ((artist.chemistry ?? 82) - 70) * 0.15 + 10 + 22 - w * 0.5 + (artist.energy < 35 ? -6 : 0) + (severe ? -5 : 0) + vm.ratingMod;
    const showCountWk = Math.max(1, showDates);
    const perShowAttendance = attendance / showCountWk;
    const showLogs = tour.showLogs ?? (tour.showLogs = []);
    const logsThisWeek = [];
    const incidentsThisWeek = [];
    let repNow2 = tour.liveRep ?? 64;
    let ratingSumWk = 0;
    const startIdx = tour.datesDone;
    for (let si = 0; si < showDates; si++) {
      const dateIndex = startIdx + si;
      let showRating = clamp(baseRate + rng.gauss() * 5.5, 22, 99);
      let incident;
      if (vm.incidentChance > 0 && vm.incident && rng.chance(vm.incidentChance)) {
        incident = vm.incident;
        showRating = clamp(showRating - (incident === "half_exposed" ? 9 : incident === "lipsync_caught" ? 18 : 12), 10, 99);
      }
      const repDelta = (showRating - 68) * 0.16;
      repNow2 = clamp(repNow2 + (showRating - repNow2) * 0.3, 5, 99);
      ratingSumWk += showRating;
      const venue = tour.venues?.[dateIndex];
      const log2 = {
        absWeek,
        year,
        week,
        dateIndex,
        venue,
        attendance: Math.round(perShowAttendance),
        capacityFill: Math.round(fill * 100) / 100,
        ticketPrice: price,
        rating: Math.round(showRating),
        vocalMode: tour.vocalMode ?? "live",
        repDelta: Math.round(repDelta * 10) / 10,
        incident,
        note: incident === "half_exposed" ? "\u534A\u5F00\u9EA6\u88AB\u73B0\u573A\u89C2\u4F17\u8BC6\u7834\uFF0C\u7247\u6BB5\u5728\u793E\u4EA4\u5E73\u53F0\u6D41\u4F20" : incident === "lipsync_caught" ? "\u5047\u5531\u88AB\u6293\u5305\uFF01\u73B0\u573A\u89C6\u9891\u75AF\u4F20\uFF0C\u53E3\u7891\u91CD\u521B" : incident === "slack_viral" ? "\u5212\u6C34\u7247\u6BB5\u88AB\u62CD\u4E0B\u505A\u6210\u9B3C\u755C\u75AF\u4F20\uFF1A\u6709\u8BDD\u9898\u4F46\u6328\u9A82" : showRating >= 86 ? "\u540D\u573A\u9762\u7EA7\u73B0\u573A\uFF1A\u5168\u573A\u5927\u5408\u5531\uFF0C\u53E3\u7891\u70B8\u88C2" : showRating < 52 ? "\u72B6\u6001\u4F4E\u8FF7\uFF0C\u89C2\u4F17\u53CD\u5E94\u51B7\u6DE1" : void 0
      };
      showLogs.push(log2);
      logsThisWeek.push(log2);
      if (incident) incidentsThisWeek.push(incident);
    }
    tour.liveRep = Math.round(repNow2 * 10) / 10;
    if (showLogs.length > 160) tour.showLogs = showLogs.slice(-160);
    const rating = ratingSumWk / showCountWk;
    const prodCost = datesThisWeek * def.prodCostBase * prodCostMult(tour.productionLevel) * scale * (1 - 0.1 * 0) + datesThisWeek * 850 * scale + (tour.supportAct === "star" ? datesThisWeek * 3200 * scale : 0);
    const cost = Math.round((prodCost + (cancelled > 0 ? cancelled * def.prodCostBase * 0.25 * scale : 0)) * 0.3 * purposeCost * (1 + 0.22 * regionsTour.length));
    const bookingShare = artist.contract.bookingShare ?? 0;
    const companyRevenue = gross * bookingShare;
    let sponsorAmt = 0;
    if (tour.sponsor) {
      for (const lg of logsThisWeek) sponsorAmt += tour.sponsor.perShow + (lg.rating >= tour.sponsor.minRating ? tour.sponsor.bonusPerShow : 0);
      sponsorAmt = Math.round(sponsorAmt);
    }
    const companyProfit = companyRevenue + sponsorAmt - cost;
    report.revenueTotal += companyRevenue;
    report.bookingRevenue += companyRevenue;
    report.divisions.management.revenue += companyRevenue;
    report.tourRevenue = (report.tourRevenue ?? 0) + companyRevenue;
    report.costTotal += cost;
    report.otherCosts += cost;
    report.divisions.management.costs += cost;
    if (sponsorAmt > 0) {
      report.sponsorRevenue += sponsorAmt;
      report.revenueTotal += sponsorAmt;
      report.divisions.management.revenue += sponsorAmt;
      tour.companyRevenue += sponsorAmt;
      tour.companyProfit += sponsorAmt;
    }
    s.label.cash += 0;
    artist.contract.totalEarned = (artist.contract.totalEarned ?? 0) + companyRevenue;
    tour.totalAttendance += attendance;
    tour.totalGross += gross;
    tour.totalCost += cost;
    tour.companyRevenue += companyRevenue;
    tour.companyProfit += companyProfit;
    tour.ratingSum += rating * Math.max(1, showDates + cancelled);
    tour.ratingCount += Math.max(1, showDates + cancelled);
    tour.avgRating = tour.ratingSum / Math.max(1, tour.ratingCount);
    tour.lastRating = rating;
    tour.cancelledShows += cancelled;
    tour.datesDone += datesThisWeek;
    tour.weeksDone += 1;
    const log = {
      absWeek,
      year,
      week,
      dates: datesThisWeek,
      attendance,
      capacityFill: fill,
      gross,
      cost,
      companyRevenue,
      companyProfit,
      avgRating: Math.round(rating),
      cancelled,
      venues: weekVenues
    };
    tour.weeklyLog.push(log);
    if (tour.weeklyLog.length > 60) tour.weeklyLog.shift();
    const qf = clamp(tour.avgRating / 72, 0.45, 1.35);
    artist.energy = clamp(artist.energy - showDates * 3.6 * vm.energyMult, 0, 100);
    artist.stress = clamp(artist.stress + showDates * 1.05 - (rating > 78 ? 0.8 : 0), 0, 100);
    artist.happiness = clamp(artist.happiness + (rating >= 76 ? 1.6 : rating >= 62 ? 0.4 : -1.4) + (showDates === 0 ? -2 : 0), 0, 100);
    const diehardShare = clamp((artist.diehardFans ?? 0) / Math.max(1, artist.fans), 0.05, 0.9);
    const diehardMult = tour.tier === "club" || tour.tier === "theater" ? 1.35 : tour.tier === "residency" ? 1.1 : 1;
    const casualMult = tour.tier === "stadium" ? 1.3 : tour.tier === "arena" ? 1.15 : 0.95;
    addFans(artist, 1 + 75e-4 * showDates * qf * (0.7 + 0.3 * casualMult), 0.01 * showDates * qf * def.fanConvert * diehardMult * (0.7 + 0.3 * (1 - diehardShare)), 28e-4 * showDates * qf * def.fanConvert);
    artist.fame = clamp(artist.fame + showDates * 0.022 * qf * (tour.tier === "stadium" ? 1.8 : tour.tier === "arena" ? 1.35 : tour.tier === "theater" ? 1 : 0.6) * (purpose === "independent" ? 0.6 : purpose === "farewell" ? 1.5 : 1), 0, 100);
    artist.publicRep = clamp((artist.publicRep ?? 55) + (tour.avgRating - 68) / 100 * 0.22 * Math.max(1, showDates) + (cancelled > 0 ? -0.9 : 0) + (tour.tier === "stadium" && rating > 76 ? 0.1 : 0), 0, 100);
    artist.fandomRep = clamp((artist.fandomRep ?? 55) + (tour.avgRating - 66) / 100 * 0.45 * Math.max(1, showDates) * (tour.tier === "club" || tour.tier === "residency" ? 1.25 : 1) + (cancelled > 0 ? -1.4 : 0), 0, 100);
    artist.buzz = clamp((artist.buzz ?? 25) + showDates * def.buzzPerShow * qf * purposeBuzz + (cancelled > 0 ? 0.8 : 0), 0, 100);
    if (price > suggested * 1.45) artist.fandomRep = clamp((artist.fandomRep ?? 55) - 0.25 * datesThisWeek, 0, 100);
    for (const inc of incidentsThisWeek) {
      if (inc === "half_exposed") {
        artist.publicRep = clamp((artist.publicRep ?? 55) - 1.6, 0, 100);
        artist.fandomRep = clamp((artist.fandomRep ?? 55) - 1.2, 0, 100);
        artist.buzz = clamp((artist.buzz ?? 25) + 2, 0, 100);
        news(s, `\u{1F39A}\uFE0F ${artist.name}\u300C${tour.name}\u300D\u534A\u5F00\u9EA6\u88AB\u73B0\u573A\u89C2\u4F17\u8BC6\u7834`, "bad", `${artist.name} \u5728\u4E00\u573A\u6F14\u51FA\u4E2D\u88AB\u89C2\u4F17\u53D1\u73B0\u201C\u534A\u5F00\u9EA6\u201D\u57AB\u97F3\u8FC7\u91CD\uFF0C\u7247\u6BB5\u5728\u793E\u4EA4\u5E73\u53F0\u6D41\u4F20\uFF0C\u90E8\u5206\u6B4C\u8FF7\u8868\u793A\u5931\u671B\uFF08\u516C\u4F17\u53E3\u7891 -1.6\uFF0C\u7C89\u5708\u53E3\u7891 -1.2\uFF09\u3002`, "player", "\u{1F39A}\uFE0F");
      } else if (inc === "lipsync_caught") {
        artist.publicRep = clamp((artist.publicRep ?? 55) - 3.2, 0, 100);
        artist.fandomRep = clamp((artist.fandomRep ?? 55) - 2.2, 0, 100);
        artist.buzz = clamp((artist.buzz ?? 25) + 6, 0, 100);
        tour.liveRep = clamp((tour.liveRep ?? 64) - 6, 5, 99);
        news(s, `\u{1F631} ${artist.name}\u300C${tour.name}\u300D\u5047\u5531\u88AB\u6293\u5305\uFF01`, "drama", `\u73B0\u573A\u89C2\u4F17\u62CD\u5230 ${artist.name} \u5168\u7A0B\u5BF9\u53E3\u578B\uFF0C\u89C6\u9891\u75AF\u4F20\u767B\u4E0A\u70ED\u641C\u3002\u516C\u4F17\u53E3\u7891 -3.2\u3001\u7C89\u5708\u53E3\u7891 -2.2\uFF0C\u5B9E\u65F6\u5DE1\u6F14\u53E3\u7891\u91CD\u521B\u3002`, "player", "\u{1F631}");
        if (tour.sponsor) {
          const claim = Math.round(tour.sponsor.upfront * 0.5);
          s.label.cash -= claim;
          tour.totalCost += claim;
          tour.companyProfit -= claim;
          news(s, `\u{1F6AB} \u8D5E\u52A9\u5546\u300C${tour.sponsor.name}\u300D\u56E0\u5047\u5531\u98CE\u6CE2\u64A4\u8D44\u5E76\u7D22\u8D54`, "bad", `\u5047\u5531\u4E11\u95FB\u8FDD\u53CD\u4EE3\u8A00\u6761\u6B3E\uFF0C\u8D5E\u52A9\u5546\u5BA3\u5E03\u7ACB\u5373\u7EC8\u6B62\u300C${tour.name}\u300D\u7684\u8D5E\u52A9\u5408\u7EA6\uFF0C\u5E76\u7D22\u8D54 $${claim.toLocaleString()}\uFF08\u5DF2\u4ECE\u516C\u53F8\u8D26\u6237\u6263\u9664\uFF09\u3002`, "player", "\u{1F6AB}");
          tour.sponsor = null;
        }
      } else if (inc === "slack_viral") {
        artist.publicRep = clamp((artist.publicRep ?? 55) - 2.4, 0, 100);
        artist.fandomRep = clamp((artist.fandomRep ?? 55) - 1.6, 0, 100);
        artist.buzz = clamp((artist.buzz ?? 25) + 7, 0, 100);
        news(s, `\u{1F41F} ${artist.name}\u300C${tour.name}\u300D\u5212\u6C34\u7247\u6BB5\u75AF\u4F20`, "bad", `${artist.name} \u5728\u821E\u53F0\u4E0A\u6577\u884D\u5212\u6C34\u3001\u6162\u534A\u62CD\u7684\u7247\u6BB5\u88AB\u62CD\u4E0B\u75AF\u4F20\uFF0C\u7F51\u53CB\u8C03\u4F83\u201C\u82B1\u94B1\u6765\u770B\u7AD9\u6869\u201D\uFF08\u516C\u4F17\u53E3\u7891 -2.4\u3001\u7C89\u5708\u53E3\u7891 -1.6\uFF0C\u8BDD\u9898\u5EA6 +7\uFF09\u3002`, "player", "\u{1F41F}");
      }
    }
    if (tour.sponsor && (tour.liveRep ?? 64) < tour.sponsor.minRating - 12) {
      news(s, `\u{1F4C9} \u8D5E\u52A9\u5546\u300C${tour.sponsor.name}\u300D\u63D0\u524D\u7EC8\u6B62\u8D5E\u52A9`, "bad", `\u5DE1\u6F14\u5B9E\u65F6\u53E3\u7891\u8DCC\u81F3 ${Math.round(tour.liveRep ?? 0)}\uFF0C\u8FDC\u4F4E\u4E8E\u5408\u7EA6\u8981\u6C42\u7684 ${tour.sponsor.minRating} \u5206\uFF0C\u8D5E\u52A9\u5546\u9009\u62E9\u6B62\u635F\u9000\u51FA\u3002`, "player", "\u{1F4C9}");
      tour.sponsor = null;
    }
    if (cancelled > 0) {
      news(s, `\u26A0\uFE0F ${artist.name}\u300C${tour.name}\u300D\u672C\u5468\u4E34\u65F6\u53D6\u6D88 ${cancelled} \u573A\u6F14\u51FA`, "bad", `\u56E0\u4F53\u529B\u4E0D\u652F/\u72B6\u6001\u4E0D\u4F73\uFF0C${cancelled} \u573A\u6F14\u51FA\u4E34\u65F6\u53D6\u6D88\u5E76\u529E\u7406\u9000\u7968\uFF0C\u90E8\u5206\u6B4C\u8FF7\u8868\u8FBE\u5931\u671B\u3002`, "player", "\u{1F6AB}");
    }
    if (regionsTour.length) {
      for (const rid of regionsTour) {
        bumpRegionPop(artist, rid, (0.7 + 0.5 * showDates) * qf);
      }
      artist.publicRep = clamp((artist.publicRep ?? 55) + 0.06 * showDates * regionsTour.length, 0, 100);
      artist.buzz = clamp((artist.buzz ?? 25) + 0.35 * showDates * regionsTour.length * qf, 0, 100);
      artist.fans = Math.round(clamp(artist.fans * (1 + 4e-3 * showDates * regionsTour.length), 100, 8e7));
      if (regionsTour.includes("japan")) artist.japanBaiqi = clamp((artist.japanBaiqi ?? 20) + 0.55 * showDates * qf, 0, 100);
      for (const rid of regionsTour) {
        const op = s.regionOps?.[rid];
        if (op) bumpRegionPop(artist, rid, (op.mode === "branch" ? 0.35 : 0.2) * showDates);
      }
    }
    if (tour.supportAct === "label" && tour.supportArtistId) {
      const opener = findArtistById(s, tour.supportArtistId);
      if (opener) {
        addFans(opener, 1 + 0.011 * showDates, 4e-3 * showDates, 2e-3 * showDates);
        opener.fame = clamp(opener.fame + 0.035 * showDates, 9, 100);
        opener.publicRep = clamp((opener.publicRep ?? 50) + 0.08 * showDates, 0, 100);
        opener.happiness = clamp(opener.happiness + 1, 0, 100);
      }
    }
    for (const rel of s.releases) {
      if (rel.artistId !== artist.id || !rel.launched) continue;
      const age = absWeek - rel.releaseAbsWeek;
      if (age <= 30 && rel.heat >= 8) {
        rel.heat = clamp(rel.heat + Math.min(4, 1.1 * showDates) * qf, 0, 100);
        rel.radioMomentum = clamp(rel.radioMomentum + 0.015 * showDates, 0, 1.25);
      }
    }
    if (tour.datesDone >= tour.totalDates) {
      finishTour(s, tour, artist);
    }
  }
  if (s.tours.length > 50) s.tours = s.tours.slice(-50);
}
function finishTour(s, tour, artist) {
  tour.status = "completed";
  artist.tourId = null;
  artist.cooldowns["lastTourEndAbs"] = s.date.absWeek;
  artist.energy = clamp(artist.energy - 8, 0, 100);
  artist.stress = clamp(artist.stress - 8, 0, 100);
  artist.history.toursCompleted = (artist.history.toursCompleted ?? 0) + 1;
  artist.history.totalTourAttendance = (artist.history.totalTourAttendance ?? 0) + Math.round(tour.totalAttendance);
  const tierFame = { club: 0.2, theater: 0.5, arena: 1.2, stadium: 2.2, residency: 0.6 };
  s.label.fame = clamp(s.label.fame + tierFame[tour.tier], 0, 100);
  const stars = "\u2605".repeat(clamp(Math.round(tour.avgRating / 20), 1, 5));
  const canceledNote = tour.cancelledShows > 0 ? `\uFF0C\u53D6\u6D88 ${tour.cancelledShows} \u573A` : "";
  news(
    s,
    `\u{1F389} ${artist.name}\u300C${tour.name}\u300D\u5706\u6EE1\u6536\u5B98\uFF01`,
    tour.companyProfit >= 0 ? "good" : "info",
    `\u5171\u5B8C\u6210 ${tour.totalDates - tour.cancelledShows}/${tour.totalDates} \u573A${canceledNote}\uFF0C\u7D2F\u8BA1\u89C2\u4F17 ${Math.round(tour.totalAttendance).toLocaleString()} \u4EBA\u6B21\uFF0C\u5E73\u5747\u73B0\u573A\u8BC4\u5206 ${tour.avgRating.toFixed(0)} ${stars}\uFF1B\u603B\u7968\u623F\u7EA6 $${Math.round(tour.totalGross).toLocaleString()}\uFF0C\u5B9E\u65F6\u5DE1\u6F14\u53E3\u7891 ${Math.round(tour.liveRep ?? 0)}\uFF0C\u516C\u53F8\u5206\u6210\u51C0\u5229 $${Math.round(tour.companyProfit).toLocaleString()}\u3002`,
    "player",
    "\u{1F3DF}\uFE0F"
  );
  if (tour.purpose === "farewell") {
    news(s, `\u{1F54A}\uFE0F \u4F20\u5947\u8C22\u5E55\uFF1A${artist.name} \u5728\u300C${tour.name}\u300D\u6536\u5B98\u540E\u5BA3\u5E03\u9690\u9000`, "era", `\u300C${tour.name}\u300D\u6210\u4E3A ${artist.name} \u821E\u53F0\u751F\u6DAF\u7684\u6700\u540E\u4E00\u821E\uFF1A\u5171 ${tour.totalDates} \u573A\u3001\u7D2F\u8BA1\u89C2\u4F17 ${Math.round(tour.totalAttendance).toLocaleString()} \u4EBA\u6B21\uFF0C\u5E73\u5747\u73B0\u573A\u8BC4\u5206 ${tour.avgRating.toFixed(0)}\u3002\u5373\u65E5\u8D77 ${artist.name} \u6B63\u5F0F\u9690\u9000\uFF0C\u4E0D\u518D\u53D1\u884C\u65B0\u4F5C\u4E0E\u5DE1\u6F14\uFF0C\u5176\u4F5C\u54C1\u6210\u4E3A\u4E50\u575B\u4F20\u5947\u3002`, "player", "\u{1F54A}\uFE0F");
    artist.leftAbsWeek = s.date.absWeek;
    artist.promoCycle = null;
    artist.tourId = null;
    artist.booking = null;
    for (const st of s.staff) if (st.assignedArtistIds) st.assignedArtistIds = st.assignedArtistIds.filter((id) => id !== artist.id);
    const idx = s.artists.indexOf(artist);
    if (idx >= 0) {
      s.alumni.push(artist);
      s.artists.splice(idx, 1);
    }
    s.label.fame = clamp(s.label.fame + 4, 0, 100);
    return;
  }
}
function isArtistTouring(s, artist) {
  if (!artist.tourId) return false;
  const t = s.tours.find((x) => x.id === artist.tourId);
  if (!t) return false;
  return t.status === "active" || t.status === "rehearsal" && s.date.absWeek >= t.startAbsWeek;
}
function computeOverseasTourFactor(artist, regionIds, year, s) {
  let f = 0;
  for (const id of regionIds) {
    const rd = regionDef(id);
    if (!rd) continue;
    const sc = regionScale(id, year);
    const taste = regionTaste(id, artist.genre, year);
    const pop = regionPopOf(artist, id);
    const op = s?.regionOps?.[id];
    const opBonus = op?.mode === "branch" ? BRANCH_DEF.tourBonus : op?.mode === "partner" ? PARTNER_DEF.tourBonus : 0;
    f += sc * taste * (0.2 + pop / 100) * 0.55 * (1 + opBonus);
  }
  return clamp(f, 0, 2.2);
}

// src/game/specials.ts
init_names();
var SPECIAL_KINDS = {
  tv_showcase: ["single"],
  discount: ["single"],
  payola: ["single"],
  dj_dinner: ["single"],
  radio_deal: ["single"],
  remix: ["single"],
  parody_collab: ["single"],
  stream_boost: ["single"],
  feat_remix: ["single"],
  tiktok_challenge: ["single"],
  streaming_buy: ["single"],
  itunes_takeover: ["album"],
  bundle_push: ["single", "album"],
  ticket_bundle: ["album"],
  fan_mobilization: ["single", "album"],
  pr_stunt: ["single", "album"]
};
function specialCooldownLeft(s, release, spId) {
  const last = release.specialsUsed[spId];
  if (last == null) return 0;
  const cd = SPECIAL_MAP[spId].cooldown;
  return Math.max(0, cd - (s.date.absWeek - last));
}
function specialStatus(s, release, spId) {
  const def = SPECIAL_MAP[spId];
  const year = s.date.year;
  const cost = specialCost(spId, year);
  const cd = specialCooldownLeft(s, release, spId);
  const strength = specialStrength(spId, year);
  const base = { cost, cooldownLeft: cd, strength };
  if (!def) return { ok: false, reason: "\u672A\u77E5\u64CD\u4F5C", ...base };
  if (!specialAvailable(spId, year)) {
    return { ok: false, reason: year < def.from ? `\u8981\u5230 ${def.from} \u5E74\u624D\u53EF\u7528` : `\u8BE5\u64CD\u4F5C\u5DF2\u8FC7\u65F6\uFF08${def.to} \u5E74\u540E\u4E0D\u518D\u9002\u7528\uFF09`, ...base };
  }
  if (!SPECIAL_KINDS[spId].includes(release.kind)) return { ok: false, reason: release.kind === "album" ? "\u8BE5\u64CD\u4F5C\u53EA\u9002\u7528\u4E8E\u5355\u66F2\u53D1\u884C" : "\u8BE5\u64CD\u4F5C\u53EA\u9002\u7528\u4E8E\u4E13\u8F91\u53D1\u884C", ...base };
  if (cd > 0) return { ok: false, reason: `\u51B7\u5374\u4E2D\uFF08\u8FD8\u9700 ${cd} \u5468\uFF09`, ...base };
  if (spId === "itunes_takeover" && release.kind !== "album") return { ok: false, reason: "\u4EC5\u9650\u4E13\u8F91", ...base };
  if (spId === "ticket_bundle" && release.kind !== "album") return { ok: false, reason: "\u4EC5\u9650\u4E13\u8F91", ...base };
  if (s.label.cash < cost) return { ok: false, reason: `\u73B0\u91D1\u4E0D\u8DB3\uFF08\u9700\u8981 $${cost.toLocaleString()}\uFF09`, ...base };
  return { ok: true, ...base };
}
function charge(s, amount) {
  s.label.cash -= amount;
  s.label.totalCosts += amount;
}
function hookOf(s, release) {
  return releaseAvgHook(s, release);
}
function applySpecial(s, releaseId, spId, opts = {}) {
  const release = findReleaseById(s, releaseId);
  if (!release) return { ok: false, error: "\u627E\u4E0D\u5230\u8BE5\u53D1\u884C\u54C1" };
  const st = specialStatus(s, release, spId);
  const def = SPECIAL_MAP[spId];
  const rng = (() => {
    let seed = (s.rngState ^ s.date.absWeek * 2654435761 ^ s.seq * 40503) >>> 0;
    s.seq += 1;
    return makeLocalRng(seed);
  })();
  if (!st.ok) return { ok: false, error: st.reason };
  const artist = findArtistById(s, release.artistId);
  if (!artist) return { ok: false, error: "\u627E\u4E0D\u5230\u827A\u4EBA" };
  const year = s.date.year;
  const scale = dollarScale(year);
  const hook = hookOf(s, release);
  const mult = st.strength;
  const prevUses = release.specialUseCount?.[spId] ?? 0;
  const stats = effectiveStats(artist);
  const cmod = conditionMods(artist);
  charge(s, st.cost);
  release.specialsUsed[spId] = s.date.absWeek;
  release.specialUseCount = { ...release.specialUseCount ?? {}, [spId]: prevUses + 1 };
  let title = `${def.icon} ${def.name}\uFF1A\u300A${release.title}\u300B`;
  let outcome = "";
  let tone = "good";
  let toast = `${def.name}\u5DF2\u6267\u884C\uFF08\u82B1\u8D39 $${st.cost.toLocaleString()}\uFF09`;
  const rep = (pub = 0, fan = 0, buzz = 0) => {
    if (pub) artist.publicRep = clamp((artist.publicRep ?? 55) + pub, 0, 100);
    if (fan) artist.fandomRep = clamp((artist.fandomRep ?? 55) + fan, 0, 100);
    if (buzz) artist.buzz = clamp((artist.buzz ?? 25) + buzz, 0, 100);
  };
  switch (spId) {
    case "tv_showcase": {
      const energyF = clamp(0.6 + artist.energy / 160, 0.6, 1.15);
      const stageF = clamp(0.72 + 0.55 * (stats.stage / 100), 0.65, 1.32);
      const f = clamp(mult * stageF * energyF, 0.45, 1.6);
      release.heat = clamp(release.heat + 14 * f, 0, 100);
      release.radioMomentum = clamp(release.radioMomentum + 0.17 * f, 0, 1.25);
      applySalesBoost(release, { weeks: 1, mult: 1 + 0.22 * f, label: "\u7535\u89C6\u6253\u6B4C\u821E\u53F0" });
      artist.energy = clamp(artist.energy - 8, 0, 100);
      artist.stress = clamp(artist.stress + 4 * 0.7, 0, 100);
      rep(1 + 0.5 * f, 0.5, 5 * f);
      toast = `\u7535\u89C6\u6253\u6B4C\u821E\u53F0\u5706\u6EE1\u64AD\u51FA\uFF01\uFF08\u70ED\u5EA6 +${Math.round(14 * f)}\uFF0C\u672C\u5468\u9500\u91CF \xD7${(1 + 0.22 * f).toFixed(2)}\uFF09`;
      outcome = `${artist.name} \u767B\u4E0A\u5168\u56FD\u76F4\u64AD\u7684\u6253\u6B4C\u821E\u53F0\uFF0C\u73B0\u573A\u53D1\u6325${stats.stage >= 75 ? "\u582A\u79F0\u5B8C\u7F8E\uFF0C" : "\u7A33\u5065\uFF0C"}\u7247\u6BB5\u5728\u793E\u4EA4\u5E73\u53F0\u4E8C\u6B21\u4F20\u64AD\u3002\u70ED\u5EA6 +${Math.round(14 * f)}\uFF0C\u7535\u53F0 momentum +${(0.17 * f).toFixed(2)}\uFF0C\u672C\u5468\u9500\u91CF \xD7${(1 + 0.22 * f).toFixed(2)}\u3002`;
      break;
    }
    case "discount": {
      const f = clamp(mult, 0.25, 1.4);
      applySalesBoost(release, { weeks: 1, mult: 1 + 0.32 * f, label: "\u6253\u6298\u4FC3\u9500" });
      release.heat = clamp(release.heat + 3 * f, 0, 100);
      rep(0, -0.4, 1.5);
      if (f < 0.5) {
        tone = "info";
        toast = "\u5B9E\u4F53\u5355\u66F2\u5E02\u573A\u5DF2\u5D29\u76D8\uFF0C\u6253\u6298\u51E0\u4E4E\u6CA1\u5E26\u6765\u9500\u91CF\u2026\u2026";
        outcome = `\u4F60\u628A\u5355\u66F2\u964D\u5230\u201C\u767D\u83DC\u4EF7\u201D\u5E76\u4E70\u4E8C\u9001\u4E00\uFF0C\u4F46 1999\u20132004 \u5E74\u7684\u5B9E\u4F53\u5355\u66F2\u5E02\u573A\u65E9\u5DF2\u5D29\u76D8\uFF0C\u9500\u91CF\u53EA\u8C61\u5F81\u6027\u6DA8\u4E86\u4E00\u70B9\uFF08\xD7${(1 + 0.32 * f).toFixed(2)}\uFF09\u3002`;
      } else {
        toast = `\u6253\u6298\u4FC3\u9500\u4E0A\u7EBF\uFF01\u672C\u5468\u9500\u91CF \xD7${(1 + 0.32 * f).toFixed(2)}\uFF08\u5355\u5F20\u6536\u5165\u53D8\u8584\uFF09`;
        outcome = year >= 2005 ? `\u6570\u5B57\u5355\u66F2\u9650\u65F6\u964D\u4EF7\u81F3 69 \u7F8E\u5206\u5E76\u914D\u5408\u4E13\u9898\u63A8\u8350\uFF0C\u672C\u5468\u9500\u91CF \xD7${(1 + 0.32 * f).toFixed(2)}\uFF0C\u699C\u5355\u9500\u91CF\u5206\u5E94\u58F0\u4E0A\u6DA8\uFF08\u4F46\u5355\u5F20\u6536\u5165\u53D8\u8584\uFF09\u3002` : `\u5355\u66F2\u964D\u4EF7\u4FC3\u9500\u5E76\u4E70\u4E8C\u9001\u4E00\uFF0C\u5531\u7247\u5E97\u95E8\u53E3\u6392\u8D77\u957F\u961F\uFF0C\u672C\u5468\u9500\u91CF \xD7${(1 + 0.32 * f).toFixed(2)}\uFF08\u5355\u5F20\u5229\u6DA6\u88AB\u538B\u7F29\uFF09\u3002`;
      }
      break;
    }
    case "payola": {
      const caughtChance = 0.22;
      const caught = rng.chance(caughtChance);
      if (caught) {
        const fine = Math.round(st.cost * 0.9);
        charge(s, fine);
        release.heat = clamp(release.heat - 6, 0, 100);
        release.radioMomentum = Math.max(0, release.radioMomentum - 0.06);
        rep(-7, -1, 10);
        artist.radioBanWeeks = Math.max(artist.radioBanWeeks ?? 0, 2);
        artist.radioBanReason = "Payola \u4E11\u95FB";
        tone = "bad";
        toast = `\u4E1C\u7A97\u4E8B\u53D1\uFF01\u7535\u53F0\u6253\u70B9\u88AB\u5A92\u4F53\u66DD\u5149\uFF0C\u989D\u5916\u7F5A\u6B3E $${fine.toLocaleString()}\uFF0C\u827A\u4EBA\u906D\u77ED\u6682\u7535\u53F0\u5C01\u6740`;
        outcome = `\u300A\u7EBD\u7EA6\u90AE\u62A5\u300B\u520A\u51FA\u8C03\u67E5\u62A5\u9053\uFF0C\u76F4\u6307 ${s.label.name} \u5411\u7535\u53F0\u8282\u76EE\u4E3B\u7BA1\u8F93\u9001\u5229\u76CA\u4EE5\u6362\u53D6\u64AD\u653E\u3002\u516C\u53F8\u88AB\u8FFD\u52A0\u7F5A\u6B3E $${fine.toLocaleString()}\uFF0C${artist.name} \u7684\u516C\u4F17\u53E3\u7891\u4E0B\u6ED1\uFF0C\u5E76\u88AB\u4E3B\u8981\u7535\u53F0\u96C6\u56E2\u77ED\u6682\u5C01\u6740 2 \u5468\u3002`;
      } else {
        const f = clamp(mult, 0.8, 1.45);
        release.radioMomentum = clamp(release.radioMomentum + 0.24 * f, 0, 1.25);
        release.heat = clamp(release.heat + 6 * f, 0, 100);
        rep(0, 0, 2.5);
        toast = `\u6253\u70B9\u751F\u6548\uFF1A${artist.name} \u7684\u300A${release.title}\u300B\u7ACB\u523B\u8FDB\u5165\u5168\u56FD\u7535\u53F0 A \u7EA7\u8F6E\u64AD\uFF08momentum +${(0.24 * f).toFixed(2)}\uFF09`;
        outcome = `\u51E0\u5BB6\u5927\u7535\u53F0\u7684\u8282\u76EE\u4E3B\u7BA1\u672C\u5468\u8D77\u628A\u300A${release.title}\u300B\u52A0\u5165\u4E86\u9AD8\u9891\u7387\u8F6E\u64AD\u540D\u5355\uFF08\u7535\u53F0 momentum +${(0.24 * f).toFixed(2)}\uFF0C\u70ED\u5EA6 +${Math.round(6 * f)}\uFF09\u3002\u6CA1\u6709\u4EBA\u77E5\u9053\u8FD9\u80CC\u540E\u53D1\u751F\u4E86\u4EC0\u4E48\u3002`;
      }
      break;
    }
    case "dj_dinner": {
      const f = clamp(mult, 0.7, 1.3);
      const station = genRadioStation(rng, s.date.year);
      release.radioMomentum = clamp(release.radioMomentum + 0.085 * f, 0, 1.25);
      release.heat = clamp(release.heat + 3, 0, 100);
      release.djSupportWeeks = Math.max(release.djSupportWeeks ?? 0, 3);
      toast = `\u62DB\u5F85 DJ \u89C1\u6548\uFF1A\u672A\u6765 3 \u5468\u7535\u53F0\u4E3B\u52A8\u52A0\u64AD\u610F\u613F\u63D0\u5347\uFF08momentum +${(0.085 * f).toFixed(2)}\uFF09`;
      outcome = `\u516C\u53F8\u5305\u4E0B\u9AD8\u6863\u9910\u5385\u5BB4\u8BF7 ${station} \u7684\u8282\u76EE\u4E3B\u7BA1\u4E0E\u5F53\u5BB6 DJ\uFF0C\u8FD8\u9001\u4E86\u9650\u91CF\u7B7E\u540D\u9ED1\u80F6\u3002\u5BF9\u65B9\u7B11\u7740\u7B54\u5E94\u201C\u56DE\u53BB\u591A\u653E\u51E0\u904D\u201D\uFF0C\u672A\u6765 3 \u5468\u7535\u53F0\u4E3B\u52A8\u52A0\u64AD\u610F\u613F\u63D0\u5347\u3002`;
      break;
    }
    case "radio_deal": {
      const f = clamp(mult, 0.75, 1.25);
      release.radioMomentum = clamp(release.radioMomentum + 0.5 * f, 0, 1.25);
      release.heat = clamp(release.heat + 8, 0, 100);
      release.radioDealWeeks = 3;
      rep(0, 0, 4);
      toast = `\u7535\u53F0\u9996\u5468\u5F3A\u63A8\u5408\u7EA6\u751F\u6548\uFF1Amomentum \u7ACB\u523B +${(0.5 * f).toFixed(2)}\uFF01\u9996\u5468\u8FC7\u540E\u542C\u5929\u7531\u547D`;
      outcome = `${s.label.name} \u4E0E\u5927\u578B\u7535\u53F0\u96C6\u56E2\u7B7E\u4E0B\u201C\u9996\u5468\u5F3A\u63A8\u201D\u5408\u7EA6\uFF1A\u300A${release.title}\u300B\u672C\u5468\u8D77\u8FDB\u5165\u5168\u56FD\u9AD8\u9891\u8F6E\u64AD\uFF08\u7535\u53F0 momentum +${(0.5 * f).toFixed(2)}\uFF0C\u70ED\u5EA6 +8\uFF09\u3002\u4F46\u597D\u65E5\u5B50\u53EA\u6709\u9996\u5468\u2014\u2014\u5982\u679C\u542C\u4F17\u4E0D\u4E70\u8D26\u3001\u70ED\u5EA6\u8DDF\u4E0D\u4E0A\uFF0C\u4E00\u4E24\u5468\u5185\u7535\u53F0\u5C31\u4F1A\u628A\u6B4C\u64A4\u4E0B\u3002`;
      break;
    }
    case "remix": {
      const f = clamp(mult, 0.8, 1.35);
      release.heat = clamp(release.heat + 9 * clamp(f, 0.85, 1.2), 0, 100);
      applySalesBoost(release, { weeks: 2, mult: 1 + 0.2 * f, label: "Remix \u591A\u7248\u672C" });
      applyStreamBoost(release, { weeks: 2, mult: 1 + 0.16 * f, label: "Remix \u591A\u7248\u672C" });
      release.radioMomentum = clamp(release.radioMomentum + 0.07, 0, 1.25);
      rep(0, 1, 3);
      toast = `Remix \u4E0A\u7EBF\uFF01\u672A\u6765 2 \u5468\u9500\u91CF \xD7${(1 + 0.2 * f).toFixed(2)}\u3001\u6D41\u5A92\u4F53 \xD7${(1 + 0.16 * f).toFixed(2)}`;
      outcome = year >= 1990 && year <= 2005 ? `\u591A\u7248\u672C Maxi \u5355\u66F2\u4E0E\u821E\u6C60\u6DF7\u97F3 EP \u540C\u6B65\u4E0A\u67B6\uFF0C\u7C89\u4E1D\u4E3A\u6536\u96C6\u4E0D\u540C\u6DF7\u97F3\u53CD\u590D\u8D2D\u4E70\uFF08\u9500\u91CF \xD7${(1 + 0.2 * f).toFixed(2)}\uFF0C\u7535\u53F0 momentum +0.07\uFF09\u3002` : `\u77E5\u540D DJ \u6253\u9020\u7684\u52A0\u957F\u6DF7\u97F3\u7248\u4E0A\u7EBF\uFF0C\u4FF1\u4E50\u90E8\u4E0E\u7535\u53F0 DJ \u7EB7\u7EB7\u52A0\u5165\u64AD\u653E\u5217\u8868\uFF08\u672A\u6765 2 \u5468\u9500\u91CF \xD7${(1 + 0.2 * f).toFixed(2)}\u3001\u6D41\u5A92\u4F53\u4E0A\u5347\uFF09\u3002`;
      break;
    }
    case "parody_collab": {
      const creator = genCreatorName(rng);
      const chance = clamp(0.36 + (mult - 1) * 0.6 + (hook - 65) / 400, 0.22, 0.72);
      if (rng.chance(chance)) {
        applyStreamBoost(release, { weeks: 3, mult: 1.5 + Math.max(0, mult - 1) * 0.5, heatBoost: 1.2, label: "\u7F51\u7EA2\u6076\u641E\u89C6\u9891\u7206\u7EA2" });
        release.heat = clamp(release.heat + 18, 0, 100);
        rep(1, 1, 15);
        addFans(artist, 1.03, 0.01, 4e-3);
        tone = "good";
        toast = `\u89C6\u9891\u7206\u4E86\uFF01${creator} \u7684\u6076\u641E\u89C6\u9891\u5168\u7F51\u75AF\u4F20\uFF0C\u6D41\u5A92\u4F53\u672A\u6765 3 \u5468\u5927\u6DA8`;
        outcome = `\u7F51\u7EA2 ${creator} \u4E3A\u300A${release.title}\u300B\u62CD\u6444\u7684\u6076\u641E\u7FFB\u5531\u89C6\u9891\u4E00\u591C\u4E4B\u95F4\u5237\u5C4F\uFF0C\u64AD\u653E\u91CF\u7A81\u7834\u5343\u4E07\uFF0C\u8FDE\u5E26\u539F\u66F2\u6D41\u5A92\u4F53\u66B4\u6DA8\uFF08\u672A\u6765 3 \u5468 \xD7${(1.5 + Math.max(0, mult - 1) * 0.5).toFixed(2)}\uFF09\uFF0C\u70ED\u5EA6 +18\u3002`;
      } else {
        applyStreamBoost(release, { weeks: 1, mult: 1.1, label: "\u7F51\u7EA2\u5408\u4F5C\u89C6\u9891" });
        release.heat = clamp(release.heat + 5, 0, 100);
        rep(0, 0, 4);
        tone = "info";
        toast = `\u89C6\u9891\u53CD\u54CD\u5E73\u5E73\uFF08\u6D41\u5A92\u4F53\u5C0F\u5E45\u4E0A\u5347\uFF09`;
        outcome = `\u7F51\u7EA2 ${creator} \u7167\u4F8B\u62CD\u4E86\u6076\u641E\u89C6\u9891\uFF0C\u4F46\u8FD9\u4E00\u6B21\u89C2\u4F17\u5E76\u4E0D\u4E70\u8D26\uFF0C\u64AD\u653E\u91CF\u4E0D\u6E29\u4E0D\u706B\uFF0C\u53EA\u5E26\u6765\u4E00\u70B9\u6C34\u82B1\u3002`;
      }
      break;
    }
    case "stream_boost": {
      const catchChance = clamp(0.26 + 0.08 * prevUses, 0.26, 0.6);
      if (rng.chance(catchChance)) {
        const fine = Math.round(st.cost * 0.85);
        charge(s, fine);
        applyStreamBoost(release, { weeks: 1, mult: 1.08, heatBoost: -0.5, label: "\u5237\u91CF\u88AB\u53D1\u73B0" });
        release.heat = clamp(release.heat - 8, 0, 100);
        rep(-3, -2, 8);
        tone = "bad";
        toast = `\u7FFB\u8F66\uFF01\u5E73\u53F0\u5BA1\u8BA1\u53D1\u73B0\u5F02\u5E38\u64AD\u653E\uFF0C\u7F5A\u6B3E $${fine.toLocaleString()}\uFF0C\u64AD\u653E\u91CF\u88AB\u56DE\u6EDA`;
        outcome = `${year >= 2020 ? "\u6D41\u5A92\u4F53\u5E73\u53F0" : "\u5E73\u53F0"}\u7684\u5185\u5BB9\u5BA1\u8BA1\u56E2\u961F\u53D1\u73B0\u300A${release.title}\u300B\u51FA\u73B0\u5927\u91CF\u673A\u5668\u4EBA\u64AD\u653E\uFF0C\u7ACB\u5373\u56DE\u6EDA\u6570\u636E\u5E76\u5F00\u51FA $${fine.toLocaleString()} \u7F5A\u5355\u3002\u6D88\u606F\u4F20\u5F00\u540E\u516C\u4F17\u53E3\u7891\u4E0B\u6ED1\uFF0C\u70ED\u5EA6\u4E0D\u5347\u53CD\u964D\u3002`;
      } else {
        const f = clamp(mult, 0.85, 1.15);
        applyStreamBoost(release, { weeks: 3, mult: 1.45 * f, heatBoost: 1, label: "\u6570\u636E\u704C\u6C34" });
        release.heat = clamp(release.heat + 8, 0, 100);
        rep(0, 0, 2);
        toast = `\u6570\u636E\u6084\u7136\u98D9\u5347\uFF01\u672A\u6765 3 \u5468\u6D41\u5A92\u4F53 \xD7${(1.45 * f).toFixed(2)}\uFF0C\u6682\u65F6\u6CA1\u4EBA\u53D1\u73B0`;
        outcome = `\u6C34\u519B\u4E0E\u201C\u5237\u64AD\u653E\u6D3E\u5BF9\u201D\u914D\u5408\u9ED8\u5951\uFF0C\u300A${release.title}\u300B\u7684\u64AD\u653E\u91CF\u5728\u699C\u5355\u622A\u6B62\u524D\u731B\u6DA8\u4E00\u622A\uFF08\u672A\u6765 3 \u5468\u6D41\u5A92\u4F53 \xD7${(1.45 * f).toFixed(2)}\uFF09\u3002\u5E73\u53F0\u7B97\u6CD5\u751A\u81F3\u628A\u5B83\u5F53\u6210\u4E86\u201C\u6F5C\u529B\u65B0\u661F\u201D\u63A8\u4E0A\u4E86\u66F4\u591A\u4EBA\u7684\u9996\u9875\u3002`;
      }
      break;
    }
    case "feat_remix": {
      const hookF = clamp(0.8 + hook / 250, 0.85, 1.25);
      const f = clamp(mult, 0.95, 1.4);
      const bigChance = clamp(0.24 + (hook - 62) / 260 + (f - 1) * 0.7, 0.15, 0.62);
      if (rng.chance(bigChance)) {
        applyStreamBoost(release, { weeks: 3, mult: 1.36 + 0.14 * f, heatBoost: 2, label: "Feat. Remix \u8DE8\u5708\u5927\u7206" });
        release.heat = clamp(release.heat + 20, 0, 100);
        applySalesBoost(release, { weeks: 2, mult: 1.14, label: "Feat. Remix" });
        release.radioMomentum = clamp(release.radioMomentum + 0.08, 0, 1.25);
        rep(1, 1, 16);
        addFans(artist, 1.06, 0.01, 6e-3);
        tone = "good";
        toast = `\u5408\u4F5C\u65B0\u7248\u5927\u7206\uFF01\u6D41\u5A92\u4F53\u672A\u6765 3 \u5468 \xD7${(1.36 + 0.14 * f).toFixed(2)}\uFF0C\u70ED\u5EA6 +20`;
        outcome = `\u9080\u8BF7\u5230\u5F53\u7EA2\u6B4C\u624B\u8DE8\u5200\u7684\u65B0\u7248\u6DF7\u97F3\uFF08Feat. Remix\uFF09\u4E0A\u7EBF\u5373\u5F15\u53D1\u8DE8\u5708\u72C2\u6B22\uFF1A\u5BF9\u65B9\u7C89\u4E1D\u6D8C\u8FDB\u6765\u5FAA\u73AF\u64AD\u653E\uFF0C\u4E24\u5BB6\u7684\u8BA8\u8BBA\u533A\u90FD\u5728\u5237\u5C4F\uFF08\u6D41\u5A92\u4F53\u672A\u6765 3 \u5468 \xD7${(1.36 + 0.14 * f).toFixed(2)}\uFF0C\u9500\u91CF\u56DE\u5347\uFF09\u3002`;
      } else {
        applyStreamBoost(release, { weeks: 3, mult: 1.22 * clamp(f, 0.95, 1.15), label: "Feat. Remix \u65B0\u7248" });
        applySalesBoost(release, { weeks: 2, mult: 1.11, label: "Feat. Remix" });
        release.heat = clamp(release.heat + 12, 0, 100);
        release.radioMomentum = clamp(release.radioMomentum + 0.06, 0, 1.25);
        rep(0, 0, 6);
        tone = "info";
        toast = `\u5408\u4F5C\u65B0\u7248\u7A33\u4E2D\u6709\u5347\uFF1A\u70ED\u5EA6 +12\uFF0C\u6D41\u5A92\u4F53\u4E0E\u9500\u91CF\u5C0F\u5E45\u56DE\u5347`;
        outcome = `Feat. Remix \u65B0\u7248\u5982\u671F\u4E0A\u7EBF\uFF0C\u5236\u4F5C\u7CBE\u826F\u4F46\u6CA1\u80FD\u7834\u5708\uFF0C\u7B97\u662F\u7ED9\u8001\u6B4C\u7EED\u4E86\u4E00\u53E3\u7A33\u5F53\u7684\u70ED\u5EA6\uFF08\u6D41\u5A92\u4F53 \xD7${(1.22 * clamp(f, 0.95, 1.15)).toFixed(2)}\uFF0C\u7535\u53F0 momentum +0.06\uFF09\u3002`;
      }
      break;
    }
    case "tiktok_challenge": {
      const hookBoost = clamp((hook - 55) / 120, 0.08, 0.5);
      const chance = clamp(0.2 + hookBoost * 0.55 + (mult - 1.25) * 0.45, 0.14, 0.72);
      if (rng.chance(chance)) {
        const weeks = rng.chance(0.5) ? 4 : 3;
        const m = 1.55 + hookBoost * 0.9 + Math.max(0, mult - 1.25) * 0.35;
        applyStreamBoost(release, { weeks, mult: m, heatBoost: 2, label: "TikTok \u6311\u6218\u7206\u7EA2" });
        release.heat = clamp(release.heat + 22, 0, 100);
        rep(1, 1, 18);
        addFans(artist, 1.07, 0.01, 8e-3);
        tone = "good";
        toast = `TikTok \u6311\u6218\u7206\u4E86\uFF01\u6D41\u5A92\u4F53\u672A\u6765 ${weeks} \u5468 \xD7${m.toFixed(2)}\uFF0C\u70ED\u5EA6 +22`;
        outcome = `\u9B54\u6027\u7684\u526F\u6B4C\u52A8\u4F5C\u914D\u4E0A\u6311\u6218\u6807\u7B7E\u5728 TikTok \u4E0A\u75C5\u6BD2\u5F0F\u6269\u6563\uFF0C\u4ECE\u9AD8\u4E2D\u751F\u5230\u660E\u661F\u90FD\u5728\u62CD\u540C\u6B3E\uFF08\u6D41\u5A92\u4F53\u672A\u6765 ${weeks} \u5468 \xD7${m.toFixed(2)}\uFF0C\u70ED\u5EA6 +22\uFF0C\u5927\u6279\u65B0\u7C89\u4E1D\u6D8C\u5165\uFF09\u3002`;
      } else {
        applyStreamBoost(release, { weeks: 1, mult: 1.08, label: "TikTok \u6311\u6218" });
        release.heat = clamp(release.heat + 5, 0, 100);
        rep(0, 0, 5);
        tone = "info";
        toast = `\u6311\u6218\u6CA1\u706B\u8D77\u6765\uFF0C\u53EA\u5E26\u6765\u4E00\u70B9\u6C34\u82B1`;
        outcome = `\u6311\u6218\u8D5B\u5982\u671F\u4E0A\u7EBF\uFF0C\u4F46\u6CA1\u80FD\u8E29\u4E2D\u7B97\u6CD5\u63A8\u8350\u7684\u98CE\u53E3\uFF0C\u53C2\u4E0E\u7684\u8FBE\u4EBA\u5BE5\u5BE5\uFF0C\u53EA\u6709\u5C11\u91CF\u65B0\u589E\u64AD\u653E\u3002`;
      }
      break;
    }
    case "streaming_buy": {
      const f = clamp(mult, 0.9, 1.05);
      applyStreamBoost(release, { weeks: 3, mult: 1.62 * f, heatBoost: 1, label: "\u4E70\u4E0B\u63A8\u8350\u4F4D\u4E0E\u6B4C\u5355" });
      release.heat = clamp(release.heat + 10, 0, 100);
      rep(0, 0, 2);
      toast = `\u63A8\u8350\u4F4D\u4E0E\u6B4C\u5355\u4E0A\u7EBF\uFF01\u672A\u6765 3 \u5468\u6D41\u5A92\u4F53\u7A33\u5B9A \xD7${(1.62 * f).toFixed(2)}`;
      outcome = `\u300A${release.title}\u300B\u4E70\u4E0B\u4E86\u6D41\u5A92\u4F53\u5E73\u53F0\u9996\u9875 Banner\u3001\u7B97\u6CD5\u52A9\u63A8\u4F4D\u4EE5\u53CA 12 \u4E2A\u70ED\u95E8\u6B4C\u5355\u7684\u9760\u524D\u4F4D\u7F6E\uFF08\u672A\u6765 3 \u5468\u6D41\u5A92\u4F53\u7A33\u5B9A \xD7${(1.62 * f).toFixed(2)}\uFF0C\u4ED8\u8D39\u64AD\u653E\u5360\u6BD4\u63D0\u5347\uFF09\u3002\u4E0D\u7528\u8D4C\u8FD0\u6C14\uFF0C\u6548\u679C\u7ACB\u7AFF\u89C1\u5F71\u3002`;
      break;
    }
    case "itunes_takeover": {
      release.heat = clamp(release.heat + 18, 0, 100);
      applySalesBoost(release, { weeks: 2, mult: 1.55, label: "\u5305\u4E0B\u6574\u4E2A iTunes \u9996\u9875" });
      for (const r of s.releases) {
        if (r.id === release.id || r.projectId !== release.projectId || r.kind !== "single" || !r.launched) continue;
        r.heat = clamp(r.heat + 6, 0, 100);
        applySalesBoost(r, { weeks: 1, mult: 1.12, label: "iTunes \u5305\u573A\u5E26\u52A8" });
      }
      rep(2, 1, 16);
      tone = "good";
      toast = `iTunes \u9996\u9875\u6574\u5468\u88AB\u300A${release.title}\u300B\u5305\u573A\uFF01\u9996\u5468\u9500\u91CF \xD71.55\uFF0C\u70ED\u5EA6 +18`;
      outcome = `\u4ECE\u5468\u4E00\u5230\u5468\u65E5\uFF0C\u6253\u5F00 iTunes \u9996\u9875\u53EA\u80FD\u770B\u5230\u300A${release.title}\u300B\u2014\u2014\u5DE8\u5E45\u89C6\u89C9\u6D77\u62A5\u3001\u72EC\u5BB6\u82B1\u7D6E\u4E0E\u4E00\u952E\u9884\u8D2D\u9738\u5360\u4E86\u6574\u4E2A\u9875\u9762\u3002\u8FD9\u79CD\u524D\u6240\u672A\u89C1\u7684\u201C\u5305\u573A\u201D\u64CD\u4F5C\u5F15\u7206\u5A92\u4F53\u8BA8\u8BBA\uFF08\u70ED\u5EA6 +18\uFF0C\u9500\u91CF\u52A0\u6210\u6301\u7EED 2 \u5468\uFF0C\u5E76\u5E26\u52A8\u540C\u4E13\u8F91\u5355\u66F2\uFF09\u3002`;
      break;
    }
    case "bundle_push": {
      const f = clamp(mult, 0.7, 1.35);
      const m = 1 + 0.32 * f;
      applySalesBoost(release, { weeks: 2, mult: m, label: "\u591A\u7248\u672C\u6346\u7ED1\u5957\u9910" });
      release.heat = clamp(release.heat + 6, 0, 100);
      rep(-1, -2.2 - 0.7 * prevUses, 5);
      tone = "info";
      toast = `\u591A\u7248\u672C\u6346\u7ED1\u4E0A\u7EBF\uFF1A\u672A\u6765 2 \u5468\u9500\u91CF \xD7${m.toFixed(2)}\uFF0C\u4F46\u5957\u88C5\u8BA9\u5229\u4E0E\u201C\u5272\u97ED\u83DC\u201D\u4F24\u4E86\u7C89\u5708\u53E3\u7891`;
      outcome = `\u300A${release.title}\u300B\u63A8\u51FA\u591A\u5C01\u9762\u5B9E\u4F53\u3001\u7B7E\u540D\u6D77\u62A5\u3001\u968F\u673A\u5C0F\u5361\u4E0E\u5468\u8FB9\u5957\u88C5\u2014\u2014\u6B7B\u5FE0\u7C89\u4E3A\u4E86\u201C\u96C6\u9F50\u201D\u7EB7\u7EB7\u4E0B\u5355\uFF08\u672A\u6765 2 \u5468\u5B9E\u9500 \xD7${m.toFixed(2)}\uFF0C\u5168\u90E8\u8BA1\u5165\u699C\u5355\u4E0E\u8BA4\u8BC1\uFF09\u3002\u4E0D\u8FC7\u4E00\u4E9B\u7C89\u4E1D\u5728\u8D85\u8BDD\u91CC\u62B1\u6028\u201C\u53C8\u88AB\u5272\u97ED\u83DC\u201D\uFF0C\u7C89\u5708\u53E3\u7891\u5C0F\u5E45\u4E0B\u6ED1\u3002`;
      break;
    }
    case "ticket_bundle": {
      const touring = isArtistTouring(s, artist);
      const m = 1.22 * (touring ? 1.18 : 1);
      applySalesBoost(release, { weeks: 2, mult: m, label: "\u5DE1\u6F14\u95E8\u7968\u6346\u7ED1" });
      release.heat = clamp(release.heat + 5, 0, 100);
      if (!touring) rep(0, -1, 2);
      toast = `\u95E8\u7968\u6346\u7ED1\u4E13\u8F91\uFF1A\u672A\u6765 2 \u5468\u9500\u91CF \xD7${m.toFixed(2)}${touring ? "\uFF08\u5DE1\u6F14\u8FDB\u884C\u4E2D\uFF0C\u6548\u679C\u62D4\u7FA4\uFF09" : "\uFF08\u827A\u4EBA\u672A\u5728\u5DE1\u6F14\uFF0C\u6548\u679C\u4E00\u822C\uFF09"}`;
      outcome = `\u8D2D\u4E70\u5DE1\u6F14\u95E8\u7968\u7684\u7C89\u4E1D\u53EF\u4EE5\u6346\u7ED1\u83B7\u5F97\u300A${release.title}\u300B\u6570\u5B57/\u5B9E\u4F53\u4E13\u8F91\uFF0C\u7968\u52A1\u7CFB\u7EDF\u76F4\u63A5\u628A\u9884\u8D2D\u7B97\u8FDB\u4E86\u9996\u5468\u9500\u91CF\uFF08\u672A\u6765 2 \u5468 \xD7${m.toFixed(2)}\uFF09\u3002${touring ? "\u6B63\u597D\u5DE1\u6F14\u6B63\u5728\u706B\u70ED\u8FDB\u884C\uFF0C\u7C89\u4E1D\u4E70\u7968\u5373\u5F97\u4E13\u8F91\uFF0C\u8F6C\u5316\u6781\u9AD8\u3002" : "\u53EF\u60DC\u827A\u4EBA\u76EE\u524D\u5E76\u6CA1\u6709\u5728\u5DE1\u6F14\uFF0C\u53EA\u80FD\u9760\u901A\u7528\u5957\u9910\u786C\u63A8\uFF0C\u90E8\u5206\u7C89\u4E1D\u89C9\u5F97\u6709\u70B9\u751F\u786C\u3002"}`;
      break;
    }
    case "fan_mobilization": {
      const die = artist.diehardFans ?? 0;
      const dieIdx = clamp(Math.pow(Math.max(0, die) / 18e4, 0.25), 0.3, 1.55);
      const fanRep = artist.fandomRep ?? 55;
      const repFactor = clamp(fanRep / 60, 0.35, 1.35);
      const power = clamp(dieIdx * repFactor, 0.25, 1.6);
      const saleMult = clamp(1 + 0.17 * power, 1.04, 1.34);
      const streamMult = 1.1 + 0.07 * power;
      applySalesBoost(release, { weeks: 1, mult: saleMult, label: "\u6B7B\u5FE0\u7C89\u96C6\u8D44\u51B2\u699C" });
      applyStreamBoost(release, { weeks: 2, mult: streamMult, label: "\u7C89\u4E1D\u5237\u64AD\u653E\u6D3E\u5BF9" });
      release.heat = clamp(release.heat + 6, 0, 100);
      const drain = 0.025 + prevUses * 0.015;
      addFans(artist, 1 - drain * 0.5, -drain * 2.2, 0);
      rep(0, -(3 + prevUses * 1.5), 6);
      artist.loyalty = clamp(artist.loyalty - 1, 0, 100);
      tone = power > 0.9 ? "good" : "info";
      toast = `\u6B7B\u5FE0\u7C89\u5168\u529B\u51B2\u699C\uFF01\u672C\u5468\u9500\u91CF \xD7${saleMult.toFixed(2)}\u3001\u6D41\u5A92\u4F53\u672A\u6765 2 \u5468 \xD7${streamMult.toFixed(2)}\uFF08\u7C89\u4E1D\u6709\u4E9B\u88AB\u7D2F\u574F\u4E86\uFF09`;
      outcome = `\u7C89\u4E1D\u7AD9\u8FDE\u591C\u7EC4\u7EC7\u201C\u96C6\u8D44\u51B2\u9996\u5468\u201D\u548C\u201C\u5237\u64AD\u653E\u6D3E\u5BF9\u201D\uFF1A${Math.round(die).toLocaleString()} \u540D\u6B7B\u5FE0\u7C89\u8F6E\u73ED\u51B2\u91CF\uFF08\u7C89\u5708\u53E3\u7891 ${Math.round(fanRep)}\uFF0C\u6218\u6597\u529B ${power > 0.9 ? "\u60CA\u4EBA" : "\u6709\u9650"}\uFF09\u3002\u672C\u5468\u9500\u91CF \xD7${saleMult.toFixed(2)}\uFF0C\u672A\u6765 2 \u5468\u6D41\u5A92\u4F53 \xD7${streamMult.toFixed(2)}\u3002\u4E0D\u8FC7\u8FDE\u7EED\u538B\u69A8\u8BA9\u90E8\u5206\u7C89\u4E1D\u558A\u7D2F\uFF0C\u7C89\u5708\u53E3\u7891\u4E0B\u964D\u3002`;
      break;
    }
    case "pr_stunt": {
      const successChance = clamp(0.68 - prevUses * 0.1 + (artist.prefs?.mediaShy && artist.prefs.mediaShy > 65 ? -0.08 : 0), 0.35, 0.8);
      if (rng.chance(successChance)) {
        release.heat = clamp(release.heat + 12, 0, 100);
        applyStreamBoost(release, { weeks: 2, mult: 1.2, label: "\u8BDD\u9898\u7092\u4F5C" });
        rep(2, 0, 17);
        tone = "good";
        toast = `\u7092\u4F5C\u6210\u529F\uFF01\u8BDD\u9898\u9738\u699C\uFF0C\u70ED\u5EA6 +12\u3001\u6D41\u5A92\u4F53 \xD71.2\uFF082 \u5468\uFF09\uFF0C\u8BDD\u9898\u5EA6 +17`;
        outcome = `\u201C\u604B\u60C5\u66DD\u5149\u201D\u7684\u7167\u7247\u6070\u5230\u597D\u5904\u5730\u51FA\u73B0\u5728\u5468\u4E09\u7684\u516B\u5366\u5934\u6761\uFF0C\u4E24\u4EBA\u7275\u624B\u51FA\u8857\u7684\u753B\u9762\u88AB\u5168\u7F51\u75AF\u8F6C\uFF08\u8BDD\u9898\u5EA6 +17\uFF0C\u70ED\u5EA6 +12\uFF0C\u6D41\u5A92\u4F53\u672A\u6765 2 \u5468 \xD71.2\uFF09\u3002\u6CA1\u4EBA\u77E5\u9053\u8FD9\u6BB5\u7F18\u5206\u662F\u4ECE\u4EC0\u4E48\u65F6\u5019\u5F00\u59CB\u7684\u2014\u2014\u5927\u6982\u662F\u4ECE\u516C\u5173\u4F1A\u8BAE\u4E0A\u3002`;
      } else {
        release.heat = clamp(release.heat + 5, 0, 100);
        applyStreamBoost(release, { weeks: 1, mult: 1.06, label: "\u516C\u5173\u7092\u4F5C" });
        rep(-3, -3, 9);
        artist.stress = clamp(artist.stress + 4, 0, 100);
        tone = "bad";
        toast = `\u7092\u4F5C\u7FFB\u8F66\uFF01\u88AB\u8BC6\u7834\u662F\u6446\u62CD\uFF0C\u516C\u4F17\u53E3\u7891\u4E0E\u7C89\u5708\u53E3\u7891\u53D7\u635F`;
        outcome = `\u773C\u5C16\u7684\u7F51\u53CB\u4ECE\u62CD\u6444\u89D2\u5EA6\u548C\u670D\u88C5\u54C1\u724C\u6252\u51FA\u8FD9\u662F\u4E00\u573A\u6446\u62CD\u201C\u604B\u60C5\u201D\uFF0C\u5632\u8BBD\u8FC5\u901F\u76D6\u8FC7\u8BA8\u8BBA\uFF08\u516C\u4F17\u53E3\u7891 -3\u3001\u7C89\u5708\u53E3\u7891 -3\uFF0C\u8BDD\u9898\u5EA6\u867D\u6DA8\u4F46\u90FD\u662F\u8D1F\u9762\u7684\uFF09\u3002`;
      }
      break;
    }
  }
  if (!opts.silent) news(s, title, tone, outcome, "player", def.icon);
  if (def.tag === "\u7070\u8272") ;
  return { ok: true, message: toast, outcome, tone };
}
function makeLocalRng(seed) {
  return makeRng(seed >>> 10 || 1);
}
function putSingleOnSale(s, releaseId, mode, opts = {}) {
  const rel = findReleaseById(s, releaseId);
  if (!rel || rel.kind !== "single") return { ok: false, error: "\u53EA\u6709\u5355\u66F2\u53EF\u4EE5\u8FDB\u884C\u5546\u4E1A\u53D1\u552E\u63A7\u5236" };
  if (rel.salesPlan === "withheld") return { ok: false, error: "\u8BE5\u5355\u66F2\u7684\u53D1\u884C\u65B9\u6848\u662F\u201C\u4E0D\u53D1\u552E\u5546\u4E1A\u5355\u66F2\u201D\uFF0C\u65E0\u6CD5\u4E0A\u67B6" };
  if (rel.onSale) return { ok: false, error: "\u8BE5\u5355\u66F2\u5DF2\u7ECF\u5728\u552E" };
  const artist = findArtistById(s, rel.artistId);
  const wasSuspended = !!rel.suspended;
  const firstDrop = rel.commercialDropAbsWeek == null;
  rel.onSale = true;
  rel.suspended = false;
  rel.limited = mode === "limited";
  if (firstDrop) {
    rel.commercialDropAbsWeek = s.date.absWeek;
    if (rel.salesPlan === "radio_first") {
      const boost = 1 + 0.3 * clamp(rel.radioMomentum, 0, 1.2);
      rel.dropBoostWeeks = 2;
      rel.dropBoostMult = boost;
      rel.heat = clamp(rel.heat + 6 + 8 * clamp(rel.radioMomentum, 0, 1.2), 0, 100);
      const msg2 = `\u300A${rel.title}\u300B\u5546\u4E1A\u5355\u66F2\u6B63\u5F0F\u4E0A\u67B6\uFF08${mode === "limited" ? "\u9650\u91CF\u63A7\u8D27" : "\u5168\u9762\u53D1\u552E"}\uFF09\uFF01\u524D\u671F\u7535\u53F0\u70ED\u5EA6\u8F6C\u5316\u4E3A\u8D2D\u4E70\u529B\uFF1A\u672A\u6765 2 \u5468\u9500\u91CF \xD7${boost.toFixed(2)}\uFF0C\u70ED\u5EA6\u8DF3\u5347\u3002`;
      if (!opts.silent) news(s, `\u{1F6D2} \u300A${rel.title}\u300B${mode === "limited" ? "\u9650\u91CF" : ""}\u4E0A\u67B6\u5F00\u5356\uFF08\u7535\u53F0\u9884\u70ED\u539A\u79EF\u8584\u53D1\uFF09`, "good", msg2, "player", "\u{1F4BD}");
      return { ok: true, message: msg2, outcome: msg2, tone: "good" };
    }
  }
  if (wasSuspended || rel.reissueGlow === false) {
    rel.reissueGlow = true;
    rel.heat = clamp(rel.heat + 4, 0, 100);
  }
  const msg = wasSuspended || !firstDrop ? `\u300A${rel.title}\u300B\u91CD\u65B0\u4E0A\u67B6\u5546\u4E1A\u53D1\u552E\uFF08${mode === "limited" ? "\u9650\u91CF\u63A7\u8D27" : "\u5168\u9762\u53D1\u552E"}\uFF09\uFF1A\u672C\u5468\u9500\u91CF +18%\uFF0C\u70ED\u5EA6\u56DE\u5347\u3002` : `\u300A${rel.title}\u300B\u5546\u4E1A\u5355\u66F2\u5DF2\u4E0A\u67B6\uFF08${mode === "limited" ? "\u9650\u91CF\u63A7\u8D27" : "\u5168\u9762\u53D1\u552E"}\uFF09\u3002`;
  if (!opts.silent) news(s, `\u{1F6D2} \u300A${rel.title}\u300B\u91CD\u65B0\u4E0A\u67B6\u5F00\u5356`, "good", msg, "player", "\u{1F4BD}");
  return { ok: true, message: msg, outcome: msg, tone: "good" };
}

// src/game/status.ts
init_rng();
init_releases();
var ARTIST_STATUSES = {
  unknown: { id: "unknown", label: "\u7C4D\u7C4D\u65E0\u540D", tier: 0, color: "#6b6259", bg: "#ece5d8", icon: "\u{1F331}", desc: "\u8FD8\u6CA1\u6709\u4EBA\u8BB0\u5F97\u4F60\u7684\u540D\u5B57\u3002\u5148\u7B7E\u4E0B TA\uFF0C\u505A\u51FA\u4E00\u9996\u80FD\u6253\u7684\u6B4C\u5427\u3002" },
  promising: { id: "promising", label: "\u6F5C\u529B\u65B0\u661F", tier: 1, color: "#2f6f68", bg: "#d9ece8", icon: "\u2728", desc: "\u51FA\u9053\u4E0D\u4E45\u4F46\u6F5C\u529B\u51FA\u4F17\uFF0C\u4E1A\u5185\u5F00\u59CB\u6709\u4EBA\u6253\u542C TA \u7684\u540D\u5B57\u3002" },
  small: { id: "small", label: "\u5C0F\u6709\u540D\u6C14", tier: 1, color: "#3b6fb0", bg: "#dbe7f4", icon: "\u{1F324}\uFE0F", desc: "\u6709\u4E86\u7A33\u5B9A\u7684\u542C\u4F17\u76D8\u4E0E\u8FA8\u8BC6\u5EA6\uFF0C\u7535\u53F0\u548C\u6F14\u51FA\u5546\u5F00\u59CB\u613F\u610F\u7ED9\u673A\u4F1A\u3002" },
  breakout: { id: "breakout", label: "\u7206\u7EA2", tier: 2, color: "#c8412d", bg: "#f7dcd5", icon: "\u{1F525}", desc: "\u8FD1\u4E00\u5E74\u6709\u70ED\u5355/\u70ED\u4E13\u5728\u624B\uFF0C\u6B63\u662F\u5168\u884C\u4E1A\u8FFD\u6367\u7684\u5F53\u7EA2\u70B8\u5B50\u9E21\u3002" },
  superstar: { id: "superstar", label: "\u4E00\u7EBF\u5DE8\u661F", tier: 3, color: "#9a6a14", bg: "#f5e3b8", icon: "\u{1F31F}", desc: "\u8D85\u9AD8\u77E5\u540D\u5EA6 + \u539A\u5B9E\u6B7B\u5FE0\u76D8\uFF0C\u4F53\u80B2\u9986\u4E00\u7968\u96BE\u6C42\uFF0C\u4EE3\u8A00\u4E0E\u5934\u6761\u4E3B\u52A8\u627E\u4E0A\u95E8\u3002" },
  past: { id: "past", label: "\u8FC7\u6C14", tier: 1, color: "#7a7068", bg: "#e5dfd6", icon: "\u{1F940}", desc: "\u66FE\u7ECF\u7EA2\u8FC7\uFF0C\u4F46\u8FD1\u4E00\u5E74\u534A\u6CA1\u6709\u65B0\u70ED\u4F5C\u3001\u8BDD\u9898\u5EA6\u4F4E\u8FF7\u3002\u7535\u53F0\u5F00\u59CB\u51B7\u6DE1\u2014\u2014\u9700\u8981\u7528\u4F5C\u54C1\u3001\u73B0\u573A\u6216\u8BDD\u9898\u91CD\u65B0\u8BC1\u660E\u81EA\u5DF1\u3002" },
  icon: { id: "icon", label: "\u65F6\u4EE3\u5076\u50CF", tier: 4, color: "#6d3f99", bg: "#e5d8f2", icon: "\u{1F451}", desc: "\u51FA\u9053\u5341\u5E74\u4EE5\u4E0A\u7684\u65F6\u4EE3\u9762\u5B54\uFF1A\u591A\u9996\u51A0\u519B\u4F5C\u54C1\u4E0E\u91CD\u78C5\u5956\u9879\u52A0\u8EAB\uFF0C\u6B7B\u5FE0\u76D8\u6A2A\u8DE8\u4EE3\u9645\u3002" },
  legend: { id: "legend", label: "\u4F20\u5947", tier: 5, color: "#b3322b", bg: "#f2d6c9", icon: "\u{1F3DB}\uFE0F", desc: "\u51FA\u9053\u8FD1\u4E8C\u5341\u5E74\u3001\u62E5\u6709\u591A\u9996\u51A0\u5355\u4E0E\u6BBF\u5802\u7EA7\u5956\u9879\u3001\u5728\u5386\u53F2\u603B\u699C\u4E0A\u7559\u4E0B\u540D\u5B57\u2014\u2014\u4E50\u575B\u4F20\u5947\uFF0C\u89C4\u5219\u56E0\u4F60\u800C\u6539\u5199\u3002" }
};
function gaffeProne(artist) {
  let p = 0;
  if (artist.traits.includes("drama")) p += 32;
  if (artist.traits.includes("party")) p += 24;
  if (artist.traits.includes("pride")) p += 18;
  if (artist.traits.includes("glassheart")) p += 8;
  if (artist.traits.includes("stubborn")) p += 8;
  if ((artist.prefs?.artistic ?? 50) > 70) p += 10;
  if (artist.mediaPenaltyWeeks && artist.mediaPenaltyWeeks > 0) p += 8;
  if (artist.age > 34) p -= 8;
  if ((artist.prefs?.mediaShy ?? 40) > 60) p -= 12;
  return clamp(p, 0, 95);
}
function computeArtistStatus(s, artist) {
  const year = s.date.year;
  const absWeek = s.date.absWeek;
  const careerYears = Math.max(0, year - (artist.joinedYear ?? year));
  const h = artist.history;
  const diehard = artist.diehardFans ?? 0;
  const fans = artist.fans ?? 0;
  const buzz = artist.buzz ?? 20;
  const fatigue = artist.fatigue ?? 0;
  const peakTier = artist.peakTier ?? 0;
  let bestSingleRecent = null;
  let bestAlbumRecent = null;
  let hasRecentHit = false;
  let recentHeat = 0;
  for (const r of s.releases) {
    if (r.artistId !== artist.id || !r.launched || r.editionType) continue;
    const age = absWeek - r.releaseAbsWeek;
    if (age > 78) continue;
    if (r.kind === "single") {
      if (r.peakSingle != null) {
        bestSingleRecent = bestSingleRecent == null ? r.peakSingle : Math.min(bestSingleRecent, r.peakSingle);
        if (r.peakSingle <= 10) hasRecentHit = true;
      }
      if (age <= 30) recentHeat = Math.max(recentHeat, r.heat);
    } else {
      if (r.peakAlbum != null) {
        bestAlbumRecent = bestAlbumRecent == null ? r.peakAlbum : Math.min(bestAlbumRecent, r.peakAlbum);
        if (r.peakAlbum <= 5) hasRecentHit = true;
      }
      if (age <= 30) recentHeat = Math.max(recentHeat, r.heat);
    }
  }
  let hit52 = false;
  for (const r of s.releases) {
    if (r.artistId !== artist.id || !r.launched || r.editionType) continue;
    const age = absWeek - r.releaseAbsWeek;
    if (age > 60) continue;
    if (r.kind === "single" && r.peakSingle != null && r.peakSingle <= 10) hit52 = true;
    if (r.kind === "album" && r.peakAlbum != null && r.peakAlbum <= 3) hit52 = true;
  }
  const touring = !!artist.tourId;
  if (careerYears >= 16 && artist.fame >= 78 && (h.no1Singles >= 5 || h.awards >= 6) && diehard >= 9e5) return "legend";
  if (careerYears >= 8 && artist.fame >= 74 && (h.no1Singles >= 2 || h.awards >= 3) && diehard >= 42e4) return "icon";
  if (artist.fame >= 64 && diehard >= 15e4 && (hit52 || hasRecentHit || bestSingleRecent != null && bestSingleRecent <= 20 || bestAlbumRecent != null && bestAlbumRecent <= 5 || buzz >= 45 || touring)) return "superstar";
  if (hit52 || hasRecentHit && artist.fame >= 26 || buzz >= 55 && artist.fame >= 34 || bestSingleRecent != null && bestSingleRecent <= 3 && artist.fame >= 30 || fans >= 4e5 && artist.fame >= 42 && buzz >= 32) return "breakout";
  if (peakTier >= 2 && !hasRecentHit && buzz < 26 && artist.fame < 66 && recentHeat < 35) return "past";
  if (artist.fame >= 18 || diehard >= 12e3 || fans >= 5e4 || buzz >= 36) return "small";
  if (careerYears <= 4 && (artist.growth ?? 0) >= 45 && artist.age <= 29) return "promising";
  return "unknown";
}
function refreshArtistStatuses(s, opts = {}) {
  for (const artist of s.artists) {
    const prevId = artist.statusId;
    const prevTier = artist.peakTier ?? 0;
    const nextId = computeArtistStatus(s, artist);
    const nextDef = ARTIST_STATUSES[nextId];
    if (nextId !== "past" && nextDef.tier > (artist.peakTier ?? 0)) artist.peakTier = nextDef.tier;
    const comeback = prevId === "past" && (nextId === "breakout" || nextId === "superstar");
    artist.statusId = nextId;
    if (opts.silent || !prevId || prevId === nextId) continue;
    const prevDef = ARTIST_STATUSES[prevId];
    if (comeback) {
      news(s, `\u{1F525} ${artist.name} \u7FFB\u7EA2\uFF01\u4ECE\u300C\u8FC7\u6C14\u300D\u91CD\u56DE\u300C${nextDef.label}\u300D`, "good", `\u51ED\u501F\u8FD1\u671F\u7684\u5F3A\u52BF\u8868\u73B0\uFF0C${artist.name} \u6495\u6389\u4E86\u201C\u8FC7\u6C14\u201D\u6807\u7B7E\uFF0C\u91CD\u65B0\u6210\u4E3A\u4E50\u575B\u7126\u70B9\u3002`, "player", "\u{1F525}");
      artist.happiness = clamp(artist.happiness + 8, 0, 100);
      artist.buzz = clamp((artist.buzz ?? 25) + 12, 0, 100);
      artist.publicRep = clamp((artist.publicRep ?? 55) + 2, 0, 100);
    } else if (nextId === "past") {
      news(s, `\u{1F940} ${artist.name} \u88AB\u5A92\u4F53\u79F0\u4E3A\u201C\u8FC7\u6C14\u660E\u661F\u201D`, "bad", `${artist.name} \u5DF2\u7ECF\u4E00\u5E74\u534A\u6CA1\u6709\u65B0\u7684\u70ED\u4F5C\uFF0C\u8BDD\u9898\u5EA6\u6301\u7EED\u8D70\u4F4E\uFF0C\u516B\u5366\u5A92\u4F53\u6BEB\u4E0D\u7559\u60C5\u5730\u7ED9 TA \u8D34\u4E0A\u4E86\u201C\u8FC7\u6C14\u201D\u7684\u6807\u7B7E\u3002\u7535\u53F0\u548C\u6F14\u51FA\u5546\u7684\u6001\u5EA6\u5F00\u59CB\u53D8\u51B7\u2014\u2014\u9700\u8981\u7528\u4F5C\u54C1\u3001\u73B0\u573A\u6216\u8BDD\u9898\u91CD\u65B0\u8BC1\u660E\u81EA\u5DF1\u3002`, "player", "\u{1F940}");
      artist.happiness = clamp(artist.happiness - 8, 0, 100);
      artist.fandomRep = clamp((artist.fandomRep ?? 55) - 2, 0, 100);
    } else if (nextDef.tier > prevTier) {
      news(s, `${nextDef.icon} ${artist.name} \u664B\u5347\u300C${nextDef.label}\u300D\uFF01`, "good", `\u968F\u7740\u8FD1\u671F\u6210\u7EE9\u4E0E\u5F71\u54CD\u529B\u7684\u79EF\u7D2F\uFF0C${artist.name} \u7684\u4E50\u575B\u5730\u4F4D\u6B63\u5F0F\u5347\u683C\u4E3A\u300C${nextDef.label}\u300D\uFF1A${nextDef.desc}`, "player", nextDef.icon);
      artist.happiness = clamp(artist.happiness + 6, 0, 100);
      artist.fame = clamp(artist.fame + 0.8, 0, 100);
      artist.loyalty = clamp(artist.loyalty + 3, 0, 100);
    } else if (nextDef.tier < prevTier) {
      news(s, `\u{1F4C9} ${artist.name} \u7684\u4E50\u575B\u5730\u4F4D\u56DE\u843D\u4E3A\u300C${nextDef.label}\u300D`, "info", `\u70ED\u5EA6\u6D88\u9000\u540E\uFF0C${artist.name} \u7684\u884C\u4E1A\u5730\u4F4D\u56DE\u843D\u5230\u300C${nextDef.label}\u300D\u3002`, "player", "\u{1F4C9}");
    }
  }
}

// src/game/sim.ts
init_staff();
init_roles();

// src/game/training.ts
init_rng();
init_eras();
init_releases();
var TRAINING_COURSES = [
  { id: "vocal", name: "\u58F0\u4E50\u7279\u8BAD", icon: "\u{1F3A4}", stat: "vocal", desc: "\u7CFB\u7EDF\u58F0\u4E50\u8BAD\u7EC3\uFF08\u6C14\u606F / \u97F3\u51C6 / \u6DF7\u58F0\uFF09\uFF1A\u63D0\u5347\u5531\u529F\uFF1B\u5531\u529F\u8D8A\u9AD8\u8D8A\u96BE\u6DA8\u3002", weeklyCostBase: 1e3, gainBase: 1.25, stress: 1.4 },
  { id: "stage", name: "\u821E\u53F0\u8868\u73B0\u8BFE", icon: "\u{1F57A}", stat: "stage", desc: "\u53F0\u98CE\u3001\u8D70\u4F4D\u4E0E\u73B0\u573A\u4E92\u52A8\u8BAD\u7EC3\uFF1A\u63D0\u5347\u821E\u53F0\u8868\u73B0\uFF0C\u5DE1\u6F14\u4E0E\u73B0\u573A\u66F4\u7A33\u3002", weeklyCostBase: 900, gainBase: 1.2, stress: 1.6 },
  { id: "writing", name: "\u8BCD\u66F2\u521B\u4F5C\u5DE5\u574A", icon: "\u270D\uFE0F", stat: "writing", desc: "\u4E0E\u8D44\u6DF1\u8BCD\u66F2\u4F5C\u8005\u4E00\u8D77\u5199\u6B4C\u6539\u7A3F\uFF1A\u63D0\u5347\u521B\u4F5C\u80FD\u529B\uFF0C\u4F5C\u54C1\u8D28\u91CF\u4E0E\u8BCD\u66F2\u5206\u6210\u53D7\u76CA\u3002", weeklyCostBase: 900, gainBase: 1.15, stress: 1.2 },
  { id: "charm", name: "\u9B45\u529B\u4E0E\u5F62\u4F53", icon: "\u2728", stat: "charm", desc: "\u5F62\u4F53\u3001\u955C\u5934\u611F\u4E0E\u6C14\u8D28\u8BAD\u7EC3\uFF1A\u63D0\u5347\u9B45\u529B\uFF0C\u901A\u544A\u3001\u4EE3\u8A00\u4E0E\u5438\u7C89\u66F4\u5F3A\u3002", weeklyCostBase: 1e3, gainBase: 1.15, stress: 1.5 },
  { id: "all", name: "\u5168\u80FD\u96C6\u8BAD\u8425", icon: "\u{1F393}", stat: "all", desc: "\u5531\u529F / \u521B\u4F5C / \u821E\u53F0 / \u9B45\u529B\u56DB\u9879\u540C\u6B65\u7279\u8BAD\uFF1A\u5355\u9879\u6DA8\u5E45\u8F83\u4F4E\u3001\u8D39\u7528\u8F83\u9AD8\uFF0C\u9002\u5408\u5168\u9762\u6253\u78E8\u65B0\u4EBA\u3002", weeklyCostBase: 2800, gainBase: 0.58, stress: 2.2 }
];
function trainingCourse(id) {
  return TRAINING_COURSES.find((c) => c.id === id);
}
var TRAINING_STAT_LABEL = { vocal: "\u5531\u529F", stage: "\u821E\u53F0", writing: "\u521B\u4F5C", charm: "\u9B45\u529B", all: "\u5168\u80FD" };
var TRAINING_STAT_KEYS = ["vocal", "writing", "stage", "charm"];
function processArtistTraining(s, artist, report, rng) {
  const tr = artist.training;
  if (!tr) return;
  const c = trainingCourse(tr.courseId);
  if (!c) {
    artist.training = null;
    return;
  }
  const cost = tr.weeklyCost;
  report.costTotal += cost;
  report.production += cost;
  report.divisions.label.costs += cost;
  const pot = clamp((artist.growth ?? 50) / 100, 0.15, 1);
  const keys = c.stat === "all" ? TRAINING_STAT_KEYS : [c.stat];
  const parts = [];
  for (const k of keys) {
    const cur = artist.stats[k] ?? 50;
    if (cur >= 99) continue;
    const headroom = clamp(1 - cur / 104, 0.03, 1);
    const gain = Math.max(0.04, c.gainBase * (0.42 + pot * 0.58) * headroom * (0.68 + artist.happiness / 220) * (1 - clamp(artist.stress / 320, 0, 0.4)) * rng.range(0.72, 1.32));
    const next = clamp(Math.round((cur + gain) * 100) / 100, 1, 99);
    artist.stats[k] = next;
    if (artist.kind === "band" && artist.members.length > 0) {
      const lead = artist.members[0];
      if (lead?.stats) lead.stats[k] = clamp((lead.stats[k] ?? cur) + gain * 0.8, 1, 99);
    }
    parts.push(`${TRAINING_STAT_LABEL[k]} +${gain.toFixed(2)} \u2192 ${Math.round(next)}`);
  }
  artist.energy = clamp(artist.energy - 3, 0, 100);
  artist.stress = clamp(artist.stress + c.stress, 0, 100);
  artist.happiness = clamp(artist.happiness + 0.2, 0, 100);
  tr.weeksLeft -= 1;
  if (tr.weeksLeft <= 0) {
    news(s, `\u{1F393} ${artist.name} \u5B8C\u6210\u300C${c.name}\u300D\u7279\u8BAD`, "good", `${tr.weeksTotal} \u5468\u8BAD\u7EC3\u7ED3\u4E1A\uFF08\u6BCF\u5468 $${cost.toLocaleString()}\uFF0C\u7D2F\u8BA1 $${(cost * tr.weeksTotal).toLocaleString()}\uFF09\uFF1A${parts.join("\uFF0C") || "\u5404\u9879\u5747\u5DF2\u63A5\u8FD1\u4E0A\u9650"}\u3002`, "player", "\u{1F393}");
    artist.training = null;
  }
}

// src/game/extras.ts
init_rng();
init_eras();
init_genres();
init_artists();
init_conditions();
init_releases();
init_roles();
var MERCH_PRODUCTS = [
  { id: "poster", name: "\u7B7E\u540D\u6D77\u62A5", icon: "\u{1F5BC}\uFE0F", cost2020: 2.5, price2020: 15, appeal: 0.95, limitedAppeal: 1.2, minFame: 1, from: 1950, limitedBonusRep: 0.6, desc: "\u6210\u672C\u6700\u4F4E\u3001\u8D70\u91CF\u7A33\u5B9A\u7684\u5165\u95E8\u5468\u8FB9\uFF0C\u5DE1\u6F14\u73B0\u573A\u4E0E\u5B98\u7F51\u90FD\u597D\u5356\u3002" },
  { id: "tee", name: "\u5DE1\u6F14 T \u6064", icon: "\u{1F455}", cost2020: 8.5, price2020: 28, appeal: 1.15, limitedAppeal: 1, minFame: 3, from: 1950, limitedBonusRep: 0.5, desc: "\u6447\u6EDA\u4E0E\u6D41\u884C\u6F14\u5531\u4F1A\u7684\u7ECF\u5178\u6807\u914D\uFF1A\u5DE1\u6F14\u671F\u95F4\u9500\u91CF\u5927\u5E45\u63D0\u5347\uFF0C\u5229\u6DA6\u7387\u5065\u5EB7\u3002" },
  { id: "photocard", name: "\u968F\u673A\u5C0F\u5361\u5957\u88C5", icon: "\u{1F0CF}", cost2020: 3.2, price2020: 16, appeal: 1.2, limitedAppeal: 1.45, minFame: 8, from: 1995, limitedBonusRep: 1, desc: "\u5076\u50CF\u4E0E\u6D41\u884C\u7C89\u5708\u7684\u6700\u7231\uFF1A\u968F\u673A\u6B3E\u5F0F\u523A\u6FC0\u53CD\u590D\u8D2D\u4E70\uFF0C\u9650\u91CF\u7248\u66F4\u80FD\u5F15\u7206\u6652\u5361\u70ED\u6F6E\u3002" },
  { id: "cap", name: "\u523A\u7EE3\u68D2\u7403\u5E3D", icon: "\u{1F9E2}", cost2020: 7, price2020: 25, appeal: 0.85, limitedAppeal: 1, minFame: 5, from: 1985, limitedBonusRep: 0.4, desc: "\u65E5\u5E38\u53EF\u7A7F\u6234\u7684\u8857\u5934\u5468\u8FB9\uFF0C\u53D7\u4F17\u66F4\u5E7F\uFF0C\u6B7B\u5FE0\u8D2D\u4E70\u610F\u613F\u7565\u4F4E\u4E8E\u670D\u88C5\u4E3B\u529B\u6B3E\u3002" },
  { id: "hoodie", name: "\u91CD\u78C5\u8FDE\u5E3D\u536B\u8863", icon: "\u{1F9E5}", cost2020: 14, price2020: 55, appeal: 1.05, limitedAppeal: 1.15, minFame: 10, from: 1985, limitedBonusRep: 0.6, desc: "\u9AD8\u5BA2\u5355\u4EF7\u3001\u9AD8\u6BDB\u5229\u7684\u79CB\u51AC\u4E3B\u529B\u6B3E\uFF0C\u563B\u54C8\u4E0E\u6D41\u884C\u827A\u4EBA\u5C24\u5176\u597D\u5356\u3002" },
  { id: "boxset", name: "\u7B7E\u540D\u5F69\u80F6\u793C\u76D2", icon: "\u{1F381}", cost2020: 11, price2020: 52, appeal: 0.8, limitedAppeal: 1.5, minFame: 18, from: 2010, limitedBonusRep: 1.3, desc: "\u6536\u85CF\u7EA7\u793C\u76D2\uFF08\u5F69\u80F6 + \u7B7E\u540D\u7167 + \u7F16\u53F7\u8BC1\u4E66\uFF09\uFF1A\u91CF\u4E0D\u5927\u4F46\u6781\u8D5A\uFF0C\u9650\u91CF\u53D1\u552E\u5927\u5E45\u63D0\u5347\u7C89\u5708\u53E3\u7891\u3002" },
  { id: "perfume", name: "\u540C\u540D\u9999\u6C34 / \u8054\u540D\u6B3E", icon: "\u{1F9F4}", cost2020: 18, price2020: 78, appeal: 0.7, limitedAppeal: 1, minFame: 42, from: 1985, limitedBonusRep: 0.8, desc: "\u4E00\u7EBF\u660E\u661F\u7684\u8DE8\u754C\u6388\u6743\u4EA7\u54C1\uFF1A\u5355\u4EF7\u4E0E\u6BDB\u5229\u6700\u9AD8\uFF0C\u4F46\u53EA\u6709\u77E5\u540D\u5EA6\u8DB3\u591F\u624D\u5356\u5F97\u52A8\u3002" }
];
var MERCH_MAP = Object.fromEntries(MERCH_PRODUCTS.map((m) => [m.id, m]));
function merchShareFor(artist) {
  if (artist.contract.type === "full360") return artist.contract.bookingShare ?? 0.25;
  if (artist.contract.type === "management") return 0.15;
  return 0;
}
function suggestedMerchPrice(s, artist, product) {
  const base = product.price2020 * clamp(dollarScale(s.date.year) / (s.date.year >= 2e3 ? 1.05 : 1), 0.35, 1.6) * (0.82 + clamp(artist.fame, 0, 100) / 300);
  return Math.max(2, Math.round(base));
}
function processMerch(s, rng, report) {
  const year = s.date.year;
  const week = s.date.week;
  const absWeek = s.date.absWeek;
  for (const line of s.merch) {
    if (line.weeksLeft <= 0 || line.sold >= line.stock) continue;
    const artist = findArtistById(s, line.artistId);
    if (!artist) {
      line.weeksLeft = 0;
      continue;
    }
    const product = MERCH_MAP[line.productId] ?? MERCH_PRODUCTS[0];
    const share = merchShareFor({ ...artist }) || 0.15;
    const diehard = Math.max(0, artist.diehardFans ?? 0);
    const casual = Math.max(0, artist.fans - diehard);
    const age = line.weeksTotal - line.weeksLeft;
    const decay = Math.pow(line.limited ? 0.72 : 0.84, age);
    const fresh = line.weeksLeft === line.weeksTotal ? 1.35 : 1;
    const touring = isArtistTouring(s, artist) ? 1.85 : 1;
    const holiday = week >= 46 || week <= 1 ? 1.3 : week <= 3 ? 0.8 : 1;
    const buzzF = 1 + clamp((artist.buzz ?? 25) - 25, -20, 75) / 160;
    const fanRepF = 0.6 + clamp((artist.fandomRep ?? 55) / 100, 0.2, 1.1) * 0.65;
    const limitedF = line.limited ? product.limitedAppeal : 1;
    const suggested = suggestedMerchPrice(s, artist, product);
    const priceF = clamp(Math.pow(suggested / line.price, 1), 0.3, 1.65);
    const baseDemand = diehard * 0.011 * product.appeal + casual * 45e-5;
    const cap = line.limited ? Math.max(120, Math.round(diehard * 0.035)) : Infinity;
    const mdPct = (s.storeDiscounts ?? []).find((x) => (x.scope === "merch" || x.scope === "bundle") && x.weeksLeft > 0)?.pct ?? 0;
    let units = Math.round(baseDemand * decay * fresh * touring * holiday * buzzF * fanRepF * limitedF * priceF * (1 + mdPct / 100 * 1.6) * rng.range(0.86, 1.14));
    if (Number.isFinite(cap)) units = Math.min(units, cap);
    units = clamp(units, 0, line.stock - line.sold);
    const revenue = units * line.price * share * (1 - mdPct / 100);
    line.sold += units;
    line.totalUnits += units;
    line.weeksLeft -= 1;
    line.totalRevenue += revenue;
    line.history.push({ absWeek, year, week, units, revenue });
    if (line.history.length > 24) line.history.shift();
    if (revenue > 0) {
      report.revenueTotal += revenue;
      report.bookingRevenue += revenue;
      report.merchRevenue = (report.merchRevenue ?? 0) + revenue;
      report.divisions.management.revenue += revenue;
      artist.contract.totalEarned = (artist.contract.totalEarned ?? 0) + revenue;
    }
    if (units > 0) {
      artist.happiness = clamp(artist.happiness + 0.3, 0, 100);
      if (line.limited) artist.fandomRep = clamp((artist.fandomRep ?? 55) + 0.15, 0, 100);
    }
    if (line.weeksLeft <= 0 && line.sold > 0) {
      const rate = line.sold / line.stock;
      if (rate > 0.92) {
        artist.fandomRep = clamp((artist.fandomRep ?? 55) + 1.2, 0, 100);
        news(s, `\u{1F6CD}\uFE0F ${artist.name}\u300A${line.name}\u300B\u552E\u7F44\uFF01`, "good", `\u5907\u8D27 ${line.stock.toLocaleString()} \u4EF6\u5168\u90E8\u552E\u7F44\uFF0C\u7D2F\u8BA1\u4E3A\u516C\u53F8\u5E26\u6765 $${Math.round(line.totalRevenue).toLocaleString()} \u5206\u6210\u6536\u5165\uFF0C\u7C89\u4E1D\u76F4\u547C\u201C\u8865\u8D27\u201D\u3002`, "player", product.icon);
      } else if (rate < 0.45) {
        news(s, `\u{1F4E6} ${artist.name}\u300A${line.name}\u300B\u5E93\u5B58\u79EF\u538B`, "info", `\u5230\u671F\u4EC5\u552E\u51FA ${Math.round(rate * 100)}%\uFF0C\u5269\u4F59\u5E93\u5B58\u6210\u4E86\u4ED3\u5E93\u91CC\u7684\u7EAA\u5FF5\u54C1\u3002\u4E0B\u6B21\u5907\u8D27\u6216\u5B9A\u4EF7\u53EF\u4EE5\u66F4\u4FDD\u5B88\u4E00\u4E9B\u3002`, "player", "\u{1F4E6}");
      }
    }
  }
  if (s.merch.length > 40) s.merch = s.merch.filter((m) => m.weeksLeft > 0 || m.history.length > 0).slice(-40);
}
var SYNC_TYPES = [
  { type: "\u5F71\u89C6\u5267\u63D2\u66F2", icon: "\u{1F3AC}", mult: 1.1, heat: 8, buzz: 6, desc: (t, a, ex) => `\u4E00\u90E8\u5907\u53D7\u671F\u5F85\u7684\u70ED\u95E8${ex}\u5267\u7EC4\u770B\u4E2D\u4E86\u300A${t}\u300B\uFF0C\u5E0C\u671B\u4E70\u4E0B\u540C\u6B65\u8BB8\u53EF\u4F5C\u4E3A\u5267\u4E2D\u5173\u952E\u573A\u666F\u7684\u63D2\u66F2\u3002` },
  { type: "\u5168\u56FD\u5E7F\u544A", icon: "\u{1F4FA}", mult: 1.3, heat: 6, buzz: 7, desc: (t, a, ex) => `\u67D0\u5927\u578B\u54C1\u724C\u7684\u5168\u65B0${ex}\u5E7F\u544A campaign \u9009\u7528\u4E86\u300A${t}\u300B\u4F5C\u4E3A\u80CC\u666F\u97F3\u4E50\uFF0C\u5C06\u5728\u5168\u56FD\u7535\u89C6\u4E0E\u7F51\u7EDC\u6295\u653E\u3002` },
  { type: "\u7535\u5B50\u6E38\u620F", icon: "\u{1F3AE}", mult: 0.95, heat: 7, buzz: 5, desc: (t, a, ex) => `\u4E00\u6B3E\u91CD\u91CF\u7EA7${ex}\u6E38\u620F\u5E0C\u671B\u628A\u300A${t}\u300B\u6536\u5F55\u8FDB\u539F\u58F0\u5E26\u5E76\u7528\u4E8E\u9884\u544A\u7247\u3002` },
  { type: "\u7EFC\u827A\u4E3B\u9898\u66F2", icon: "\u{1F4FA}", mult: 0.9, heat: 7, buzz: 7, desc: (t, a, ex) => `\u4E00\u6863\u6536\u89C6\u7387\u6781\u9AD8\u7684${ex}\u7EFC\u827A\u8282\u76EE\u60F3\u7528\u300A${t}\u300B\u4F5C\u4E3A\u672C\u5B63\u4E3B\u9898\u66F2\u3002` },
  { type: "\u54C1\u724C\u8054\u540D", icon: "\u{1F91D}", mult: 1.15, heat: 5, buzz: 6, desc: (t, a, ex) => `\u4E00\u4E2A\u6F6E\u6D41${ex}\u54C1\u724C\u5E0C\u671B\u4E0E ${a} \u8054\u540D\uFF0C\u5E76\u628A\u300A${t}\u300B\u7528\u4F5C\u8054\u540D\u7CFB\u5217\u7684\u4E3B\u9898\u66F2\u3002` }
];
function generateSyncOffers(s, rng) {
  s.syncOffers = s.syncOffers.filter((o) => o.expiresAbsWeek > s.date.absWeek);
  if (s.syncOffers.length >= 3) return;
  if (!rng.chance(0.55)) return;
  const year = s.date.year;
  const scale = dollarScale(year);
  const pool = s.releases.filter((r) => r.launched && !r.soldCatalog && !r.editionType && findArtistById(s, r.artistId) && r.releaseAbsWeek <= s.date.absWeek);
  if (!pool.length) return;
  const rel = rng.pick(pool);
  const artist = findArtistById(s, rel.artistId);
  if (s.syncOffers.some((o) => o.releaseId === rel.id)) return;
  const def = rng.pick(SYNC_TYPES);
  const hot = clamp(rel.heat / 100, 0, 1);
  const recent = Math.exp(-Math.max(0, s.date.absWeek - rel.releaseAbsWeek) / 80);
  const genreSync = { pop: 1.15, rnb: 1.15, rock: 1.1, hiphop: 1.1, country: 0.95, folk: 1.05, jazz: 1, latin: 1.05, edm: 1.1, synthpop: 1.05, soul: 1, disco: 0.95, funk: 1, punk: 0.95, metal: 0.9, grunge: 0.95, reggae: 1 };
  const other = ["\u6C7D\u8F66", "\u996E\u6599", "\u8FD0\u52A8\u978B", "\u624B\u673A", "\u65F6\u88C5", "\u5FEB\u9910", "\u9999\u6C34", "\u5564\u9152"][rng.int(0, 7)];
  const showKind = ["\u60AC\u7591\u5267", "\u90FD\u5E02\u60C5\u611F\u5267", "\u5E74\u4EE3\u5927\u5267", "\u9752\u6625\u5267", "\u79D1\u5E7B\u5927\u7247", "\u559C\u5267\u7535\u5F71"][rng.int(0, 5)];
  const ex = def.type === "\u5F71\u89C6\u5267\u63D2\u66F2" ? showKind : def.type === "\u7535\u5B50\u6E38\u620F" ? rng.pick(["\u5F00\u653E\u4E16\u754C", "\u5C04\u51FB", "\u7ADE\u901F", "\u89D2\u8272\u626E\u6F14"]) : def.type === "\u5168\u56FD\u5E7F\u544A" ? other : def.type === "\u7EFC\u827A\u4E3B\u9898\u66F2" ? rng.pick(["\u97F3\u4E50", "\u65C5\u884C", "\u7F8E\u98DF", "\u7ADE\u6280"]) : other;
  const fee = Math.round((900 + Math.pow(artist.fame, 1.35) * 14 + rel.heat * 26 + (hasTrait(artist, "idol") ? 120 : 0)) * def.mult * (0.65 + 0.35 * recent) * (genreSync[rel.genre] ?? 1) * scale * rng.range(0.8, 1.3) / 100) * 100;
  const offer = {
    id: `sy${s.seq++}`,
    releaseId: rel.id,
    artistId: artist.id,
    mediaType: def.type,
    icon: def.icon,
    title: `${def.type} \xB7 \u300A${rel.title}\u300B`,
    desc: def.desc(rel.title, artist.name, ex),
    fee: Math.max(500, fee),
    heatBoost: Math.round(def.heat * (0.7 + hot * 0.6)),
    buzzBoost: def.buzz,
    expiresAbsWeek: s.date.absWeek + 3
  };
  s.syncOffers.push(offer);
}
function applySyncOffer(s, offerId, auto = false) {
  const idx = s.syncOffers.findIndex((o) => o.id === offerId);
  if (idx < 0) return { ok: false, error: "\u8BE5\u9080\u7EA6\u5DF2\u5931\u6548" };
  const offer = s.syncOffers[idx];
  s.syncOffers.splice(idx, 1);
  const rel = findReleaseById(s, offer.releaseId);
  const artist = findArtistById(s, offer.artistId);
  s.label.cash += offer.fee;
  s.label.totalRevenue += offer.fee;
  if (artist) {
    artist.contract.totalEarned = (artist.contract.totalEarned ?? 0) + offer.fee;
    artist.happiness = clamp(artist.happiness + 3, 0, 100);
    artist.contract.totalPaid = (artist.contract.totalPaid ?? 0) + offer.fee * 0.1;
  }
  if (rel) {
    rel.heat = clamp(rel.heat + offer.heatBoost, 0, 100);
    applyStreamBoost(rel, { weeks: 2, mult: 1.12, label: `${offer.mediaType}\u66DD\u5149` });
    if (rel.status === "catalog") rel.status = "active";
  }
  if (artist) {
    artist.buzz = clamp((artist.buzz ?? 25) + offer.buzzBoost, 0, 100);
    artist.publicRep = clamp((artist.publicRep ?? 55) + (offer.mediaType === "\u5168\u56FD\u5E7F\u544A" ? 0.5 : 1.2), 0, 100);
    if (offer.mediaType === "\u5168\u56FD\u5E7F\u544A" && (artist.prefs?.artistic ?? 50) > 68) artist.happiness = clamp(artist.happiness - 2, 0, 100);
  }
  const msg = `${offer.title} \u8FBE\u6210\u540C\u6B65\u8BB8\u53EF\uFF1A\u6388\u6743\u8D39 $${offer.fee.toLocaleString()} \u5165\u8D26\uFF0C\u300A${rel?.title ?? ""}\u300B\u70ED\u5EA6 +${offer.heatBoost}\uFF0C\u6D41\u5A92\u4F53\u83B7\u5F97\u4E8C\u6B21\u66DD\u5149\u3002`;
  news(s, `${auto ? "\u3010\u81EA\u52A8\u7B7E\u7EA6\u3011" : ""}${offer.icon} ${offer.title}`, "good", msg, "player", offer.icon);
  return { ok: true, message: msg };
}

// src/game/sim.ts
function profStart() {
  return typeof globalThis.__ENCORE_PROF__ === "object" && globalThis.__ENCORE_PROF__ !== null ? performance.now() : 0;
}
function profMark(name, t0) {
  if (t0) {
    const pr = globalThis.__ENCORE_PROF__;
    pr[name] = (pr[name] ?? 0) + (performance.now() - t0);
  }
}
function emptyFinanceReport(year, week, absWeek, cashStart) {
  return {
    absWeek,
    year,
    week,
    revenueTotal: 0,
    salesRevenue: 0,
    streamingRevenue: 0,
    bookingRevenue: 0,
    radioAdRevenue: 0,
    sponsorRevenue: 0,
    costTotal: 0,
    manufacturing: 0,
    royalties: 0,
    promotion: 0,
    production: 0,
    salaries: 0,
    rent: 0,
    interest: 0,
    otherCosts: 0,
    net: 0,
    cashStart,
    cashEnd: cashStart,
    byRelease: [],
    notes: [],
    divisions: { management: { revenue: 0, costs: 0, profit: 0 }, label: { revenue: 0, costs: 0, profit: 0 }, corporate: { revenue: 0, costs: 0, profit: 0 } }
  };
}
function newGame(opts) {
  const seed = (opts.seed ?? Math.floor(Math.random() * 2 ** 31)) >>> 0 || 1;
  const year = clamp(Math.round(opts.startYear), 1950, 2020);
  const diff = DIFFICULTY_DEFS[opts.difficulty] ?? DIFFICULTY_DEFS.normal;
  const scale0 = dollarScale(year);
  const initialCash = Math.round(15e4 * scale0 * diff.cashMult / 1e3) * 1e3;
  const era = eraForYear(year);
  const rng = makeRng(seed ^ 2654435769);
  const s = {
    version: 3,
    saveId: `sv${Date.now().toString(36)}`,
    createdAt: Date.now(),
    seed,
    rngState: seed,
    difficulty: opts.difficulty,
    sandbox: opts.difficulty === "sandbox",
    startYear: year,
    label: {
      name: opts.companyName.trim() || "\u661F\u5149\u5531\u7247",
      color: opts.color,
      logo: opts.logo,
      fame: 8,
      cash: initialCash,
      totalRevenue: 0,
      totalCosts: 0,
      totalUnits: 0,
      totalNo1: 0,
      peakCash: initialCash
    },
    date: { year, week: 1, absWeek: 0 },
    seq: 1e3,
    imprints: [{ id: "imp_main", name: opts.companyName.trim() || "\u661F\u5149\u5531\u7247", color: opts.color, archetype: "\u7EFC\u5408\u5382\u724C", desc: "\u516C\u53F8\u7684\u4E3B\u5382\u724C\uFF0C\u8986\u76D6\u6240\u6709\u6D41\u6D3E\uFF0C\u6CA1\u6709\u6D41\u6D3E\u9650\u5236\u3002", specialties: [], isMain: true, createdYear: year, headStaffId: null }],
    artists: [],
    alumni: [],
    projects: [],
    releases: [],
    producers: [],
    producersRefreshAbsWeek: 104,
    staffCandidates: [],
    staff: [],
    officeLevel: 0,
    bookings: { offers: [], autoAcceptedThisWeek: 0 },
    radioMarket: { offers: [], owned: [], nextOfferAbsWeek: 0 },
    tours: [],
    merch: [],
    syncOffers: [],
    historyEvents: [],
    scoutPool: [],
    scoutRefreshAbsWeek: 0,
    rivals: { labels: [], artists: [], activeSingles: [], activeAlbums: [], season: 0 },
    reviews: [],
    news: [],
    pendingEvents: [],
    resolvedEvents: [],
    worldMods: [],
    automation: {
      masterAutopilot: false,
      managerEnabled: true,
      bookingEnabled: true,
      promoEnabled: true,
      productionEnabled: true,
      releaseEnabled: true,
      financeEnabled: true,
      weeklyPromoBudget: Math.round(2e4 * scale0),
      autoProduceBudget: Math.round(6e4 * scale0),
      autoRenew: false,
      autoFollowUps: true,
      defaultProducePlan: "single",
      bookingMinWeeklyFee: Math.round(2400 * scale0),
      autoTour: false,
      eraAutoMode: true
    },
    charts: { lastSingles: [], lastAlbums: [], lastWeekAbs: -1, weeklyArchive: [], years: {}, decades: {} },
    accumulators: { year, decade: Math.floor(year / 10) * 10, singles: {}, albums: {}, decadeSingles: {}, decadeAlbums: {} },
    allTimeSingles: {},
    records: {
      no1Singles: [],
      no1Albums: [],
      bestSinglePeak: null,
      bestAlbumPeak: null,
      awards: [],
      totalNo1WeeksSingles: 0,
      totalNo1WeeksAlbums: 0,
      top10Singles: 0,
      top10Albums: 0,
      chartedSingles: 0,
      chartedAlbums: 0
    },
    finance: { lastWeek: null, history: [] },
    summaries: [],
    lastSeenEraId: era.id,
    lastSeenSummaryYear: null,
    eraTransitionPending: null,
    onboarding: { dismissed: false, step: 0 },
    settings: { hints: true, autosave: true },
    gameOver: null,
    initialCash
  };
  const prng = stateRng(s);
  s.producers = makeProducers(s, prng);
  s.staffCandidates = generateStaffCandidates(s, prng, 4);
  for (let i = 0; i < 5; i++) s.scoutPool.push(generateScoutCandidate(s, prng, { labelFame: s.label.fame }));
  initRivals(s, prng);
  generateRadioOffers(s, prng, true);
  news(s, `\u{1F389} ${s.label.name} \u6B63\u5F0F\u6210\u7ACB\uFF01`, "era", `${year} \u5E74\u7684\u7F8E\u56FD\u5531\u7247\u4E1A\u6B63\u5904\u5728\u300C${era.name}\u300D\u2014\u2014${era.tagline}\u3002\u4F60\u5E26\u7740 $${initialCash.toLocaleString()} \u542F\u52A8\u8D44\u91D1\u548C\u4E00\u95F4\u5C0F\u8F66\u5E93\uFF0C\u51C6\u5907\u5728\u8FD9\u6761\u5145\u6EE1\u91D1\u94B1\u3001\u7EEF\u95FB\u4E0E\u91D1\u66F2\u7684\u8D5B\u9053\u4E0A\u95EF\u51FA\u540D\u5802\u3002`, "world", "\u{1F399}\uFE0F");
  news(s, `\u{1F4CB} \u672C\u5468\u699C\u5355\u89C4\u5219\uFF1A${formulaSummary(year)}\uFF1B${albumModeFor(year) === "pure" ? "\u4E13\u8F91\u699C\u6309\u7EAF\u9500\u91CF\u6392\u540D" : "\u4E13\u8F91\u699C\u6309\u6D88\u8D39\u91CF\uFF08\u5B9E\u9500+TEA+SEA\uFF09\u6392\u540D"}`, "info", `${era.desc}`, "world", "\u{1F4CA}");
  return s;
}
function formulaSummary(year) {
  return formulaFor(year).rows.map((r) => r.key === "sales" ? "\u9500\u91CF 1:1" : `${r.short} ${Number.isInteger(r.divisor) ? r.divisor : r.divisor.toFixed(1)}:1`).join(" \xB7 ");
}
function generateRadioOffers(s, rng, force = false) {
  if (!force && s.date.absWeek < s.radioMarket.nextOfferAbsWeek) return;
  const year = s.date.year;
  const scale = dollarScale(year);
  const tierDefs = [
    { tier: 0, tierName: "\u5730\u65B9\u97F3\u4E50\u7535\u53F0", priceBase: 32e4, desc: "\u5355\u57CE\u97F3\u4E50\u7535\u53F0\uFF1A\u81EA\u6709\u7535\u53F0\u7F51\u7EDC\u7684\u8D77\u70B9\uFF0C\u4E3A\u65D7\u4E0B\u6240\u6709\u5728\u5BA3\u4F5C\u54C1\u63D0\u4F9B\u7535\u53F0\u542C\u4F17\u4FDD\u5E95\u4E0E\u4E3B\u52A8\u52A0\u64AD\u610F\u613F\u3002" },
    { tier: 1, tierName: "\u533A\u57DF\u7535\u53F0\u96C6\u56E2", priceBase: 125e4, desc: "\u8986\u76D6\u591A\u4E2A\u5DDE\u7684\u4E2D\u578B\u7535\u53F0\u96C6\u56E2\uFF0C\u4FDD\u5E95\u4E0E\u52A0\u64AD\u52A0\u6210\u66F4\u53EF\u89C2\u3002" },
    { tier: 2, tierName: "\u5168\u56FD\u5E7F\u64AD\u96C6\u56E2", priceBase: 55e5, desc: "\u5168\u56FD\u6027\u5E7F\u64AD\u5DE8\u5934\u7684\u63A7\u80A1\u6743\uFF1A\u6602\u8D35\u5F97\u4EE4\u4EBA\u548B\u820C\uFF0C\u4F46\u4ECE\u6B64\u4F60\u7684\u6B4C\u5728\u7535\u53F0\u91CC\u62E5\u6709\u5929\u7136\u4E3B\u573A\u3002" }
  ];
  const offers = [];
  const yearProfiles = availableRadioProfiles(year);
  const pickProfiles = yearProfiles.length >= 3 ? yearProfiles : RADIO_FORMAT_PROFILES;
  for (const t of tierDefs) {
    const region = rng.pick(["\u4E1C\u6D77\u5CB8", "\u897F\u6D77\u5CB8", "\u4E2D\u897F\u90E8", "\u5357\u90E8", "\u5927\u5E73\u539F", "\u65B0\u82F1\u683C\u5170", "\u4E94\u5927\u6E56", "\u9633\u5149\u5730\u5E26"]);
    const call = `${rng.pick(["K", "W"])}${rng.pick(["Q", "Z", "R", "X", "M", "F"])}${rng.pick(["C", "N", "T", "S", "L", "B"])}`;
    const price = Math.round(t.priceBase * scale * rng.range(0.88, 1.14) / 5e4) * 5e4;
    let format = "", formatDesc = "", likes = [], dislikes = [];
    if (t.tier === 0) {
      const p = rng.pick(pickProfiles);
      format = p.name;
      likes = p.likes;
      dislikes = p.dislikes;
      formatDesc = `\u5355\u57CE\u5355\u9891\uFF1A${p.desc}\uFF08\u53D7\u4F17\uFF1A${p.audience}\uFF09`;
    } else if (t.tier === 1) {
      const picks = rng.shuffle([...pickProfiles]).slice(0, 2);
      const tm = mergeRadioTaste(picks);
      format = `${picks[0].short} + ${picks[1].short} \u533A\u57DF\u96C6\u56E2`;
      likes = tm.likes;
      dislikes = tm.dislikes;
      formatDesc = `\u533A\u57DF\u591A\u9891\u96C6\u56E2\uFF1A\u7531\u300C${picks[0].name}\u300D\u4E0E\u300C${picks[1].name}\u300D\u7B49\u7535\u53F0\u6574\u5408\u800C\u6210\uFF0C\u8986\u76D6\u591A\u4E2A\u5DDE\u4E0E\u4E3B\u8981\u90FD\u4F1A\u533A\uFF08\u53D7\u4F17\uFF1A${picks[0].audience}\u3001${picks[1].audience}\uFF09\u3002`;
    } else {
      const picks = rng.shuffle([...pickProfiles]).slice(0, 3);
      const tm = mergeRadioTaste(picks);
      format = `${picks[0].short} / ${picks[1].short} / ${picks[2].short} \u5168\u56FD\u5E7F\u64AD\u7F51`;
      likes = tm.likes;
      dislikes = tm.dislikes;
      formatDesc = `\u5168\u56FD\u8054\u64AD\u7F51\uFF1A\u6574\u5408\u300C${picks[0].name}\u300D\u300C${picks[1].name}\u300D\u300C${picks[2].name}\u300D\u7B49\u9891\u6BB5\uFF0C\u8986\u76D6\u5168\u7F8E\u7EDD\u5927\u591A\u6570\u7535\u53F0\u5E02\u573A\u3002`;
    }
    offers.push({
      id: `ro${s.seq++}`,
      name: `${call} ${region}\u5E7F\u64AD\u96C6\u56E2`,
      tier: t.tier,
      tierName: t.tierName,
      price,
      weeklyAdIncome: Math.round(price * 26e-4),
      dial: `${rng.int(88, 108)}.${rng.int(1, 9)} FM`,
      format,
      formatDesc,
      likes,
      dislikes,
      desc: `${t.desc}\uFF08\u6BCF\u5468\u5E7F\u544A\u51C0\u6536\u5165\u7EA6 $${Math.round(price * 26e-4).toLocaleString()}\uFF1B\u6240\u6709\u5728\u5BA3\u4F5C\u54C1\u7535\u53F0\u542C\u4F17 +${(t.tier + 1) * 6}%\uFF0C\u7535\u53F0 momentum \u76EE\u6807\u63D0\u5347\uFF09`
    });
  }
  s.radioMarket.offers = offers;
  s.radioMarket.nextOfferAbsWeek = s.date.absWeek + 26;
}
function pickAutoTourTier(artist, year) {
  const order = ["stadium", "arena", "theater", "club"];
  for (const tier of order) {
    if (tourTierAvailable(tier, year, artist).ok) {
      const fc = forecastTourSafe(artist, tier, year);
      if (tier === "club" || fc.fill >= 0.55) return tier;
    }
  }
  return "club";
}
function forecastTourSafe(artist, tier, year) {
  const def = TOUR_TIERS[tier];
  const tickets = suggestedTicketPrice(tier, year, artist, 2);
  const fameIdx = clamp(artist.fame / 100, 0, 1);
  const diehardIdx = clamp(Math.pow(Math.max(0, artist.diehardFans ?? 0) / 35e4, 0.28), 0.04, 1.25);
  const base = (0.3 * fameIdx + 0.27 * diehardIdx + 0.13) * 0.9;
  return { fill: clamp(base * def.tierFit, 0.03, 1.05) };
}
function healStuckProjects(s) {
  for (const p of s.projects) {
    if (p.status === "finished" && (p.type === "single" ? !!p.tracks[0]?.singleReleaseId : !!p.releaseId)) p.status = "released";
  }
}
function executeEraPlans(s, rng) {
  const { absWeek, year } = s.date;
  if (s.automation.eraAutoMode === false) {
  }
  for (const project of s.projects) {
    if (project.status === "abandoned") continue;
    const plan = project.eraPlan;
    if (!plan) continue;
    const artist = findArtistById(s, project.artistId);
    const artistActive = artist && s.artists.includes(artist);
    if (plan.albumTargetAbsWeek != null && !plan.albumDone && project.type !== "single" && absWeek >= plan.albumTargetAbsWeek) {
      if (!project.releaseId) {
        if (project.status === "finished" && artistActive && !artist.rehab) {
          const res = createAlbumRelease(s, rng, project.id, { campaignAuto: true, overseasRegions: suggestOverseasRegions(s, artist, projectGenres(project), s.date.year) });
          if (res.ok) {
            plan.albumDone = true;
            news(s, `\u{1F4C5} \u6309\u56DE\u5F52\u4F01\u5212\uFF1A\u300A${project.title}\u300B\u4E13\u8F91\u6B63\u5F0F\u53D1\u884C`, "good", `\u56DE\u5F52\u4F01\u5212\u6267\u884C\u5668\u6309\u671F\u63A8\u51FA\u300A${project.title}\u300B\u4E13\u8F91\uFF0C\u6253\u5355\u671F\u4E0E\u5BA3\u4F20\u8282\u70B9\u5C06\u56F4\u7ED5\u5B83\u5C55\u5F00\u3002`, "player", "\u{1F4BF}");
          } else {
            plan.albumDone = true;
            news(s, `\u26A0\uFE0F \u56DE\u5F52\u4F01\u5212\uFF1A\u300A${project.title}\u300B\u672A\u80FD\u6309\u671F\u53D1\u884C`, "bad", res.error ?? "\u53D1\u884C\u5931\u8D25", "player", "\u26A0\uFE0F");
          }
        } else {
          plan.albumTargetAbsWeek = absWeek + 1;
        }
      } else plan.albumDone = true;
    }
    for (const sp of plan.singles ?? []) {
      if (sp.done || sp.cancelled || absWeek < sp.targetAbsWeek) continue;
      if (project.status !== "finished" && project.status !== "released" || !artistActive || artist.rehab) {
        sp.targetAbsWeek = absWeek + 1;
        sp.resultNote = project.status !== "finished" && project.status !== "released" ? "\u4F01\u5212\u5C1A\u672A\u5B8C\u6210\uFF0C\u81EA\u52A8\u987A\u5EF6" : "\u827A\u4EBA\u4F11\u517B\u4E2D\uFF0C\u81EA\u52A8\u987A\u5EF6";
        continue;
      }
      const track = project.tracks.find((t) => t.id === sp.trackId);
      if (!track) {
        sp.cancelled = true;
        sp.resultNote = "\u66F2\u76EE\u4E0D\u5B58\u5728";
        continue;
      }
      if (track.singleReleaseId) {
        sp.cancelled = true;
        sp.resultNote = "\u8BE5\u66F2\u76EE\u5DF2\u7ECF\u53D1\u884C\u8FC7\u5355\u66F2";
        continue;
      }
      const albumOut = !!project.releaseId;
      const role = project.type === "single" ? "standalone" : albumOut ? "promo" : "pre";
      if (role === "pre" && project.preSinglesReleased >= 3) {
        sp.targetAbsWeek = absWeek + 1;
        sp.resultNote = "\u5148\u884C\u66F2\u5DF2\u6EE1 3 \u9996\uFF0C\u7B49\u5F85\u4E13\u8F91\u53D1\u884C";
        continue;
      }
      const res = createSingleRelease(s, rng, project.id, sp.trackId, { salesPlan: sp.salesPlan, limited: sp.limited, campaignAuto: true, overseasRegions: sp.overseasRegions ?? suggestOverseasRegions(s, artist, [trackGenreOf(project, track)], s.date.year) });
      if (res.ok) {
        sp.done = true;
        sp.resultNote = `\u5DF2\u4F5C\u4E3A${role === "pre" ? "\u5148\u884C\u5355\u66F2" : role === "promo" ? "\u540E\u7EED\u5355\u66F2" : "\u5355\u66F2"}\u53D1\u884C`;
        news(s, `\u{1F4C5} \u6309\u56DE\u5F52\u4F01\u5212\uFF1A${role === "pre" ? "\u5148\u884C\u5355\u66F2" : role === "promo" ? "\u540E\u7EED\u5355\u66F2" : "\u5355\u66F2"}\u300A${track.title}\u300B\u53D1\u884C`, "good", `\u56DE\u5F52\u4F01\u5212\u6267\u884C\u5668\u6309\u671F\u63A8\u51FA\u300A${track.title}\u300B\uFF0C\u53D1\u884C\u8282\u594F\uFF1A${sp.salesPlan === "wide" ? "\u5168\u9762\u9996\u53D1" : sp.salesPlan === "radio_first" ? "\u7535\u53F0\u9884\u70ED\u2192\u62E9\u673A\u4E0A\u67B6" : "\u4E0D\u53D1\u552E\u5546\u4E1A\u5355\u66F2"}${sp.limited && sp.salesPlan !== "withheld" ? " \xB7 \u9650\u91CF\u63A7\u8D27" : ""}\u3002`, "player", "\u{1F3B5}");
      } else {
        sp.resultNote = res.error;
        sp.targetAbsWeek = absWeek + 1;
      }
    }
    for (const spc of plan.specials ?? []) {
      if (spc.done || spc.failed || absWeek < spc.targetAbsWeek) continue;
      const allowed = SPECIAL_KINDS[spc.specialId];
      let targetRel;
      if (spc.target && spc.target !== "auto") targetRel = findReleaseById(s, spc.target);
      if (!targetRel) {
        const singles = s.releases.filter((r) => r.kind === "single" && r.projectId === project.id && r.launched && absWeek - r.releaseAbsWeek <= 16).sort((a, b) => b.releaseAbsWeek - a.releaseAbsWeek || b.heat - a.heat);
        targetRel = singles.find((r) => allowed.includes("single"));
        if (!targetRel && allowed.includes("album") && project.releaseId) targetRel = findReleaseById(s, project.releaseId);
      }
      if (!targetRel) {
        spc.targetAbsWeek = absWeek + 1;
        spc.resultNote = "\u7B49\u5F85\u5BF9\u5E94\u7684\u5355\u66F2/\u4E13\u8F91\u4E0A\u7EBF\uFF0C\u81EA\u52A8\u987A\u5EF6";
        continue;
      }
      const res = applySpecial(s, targetRel.id, spc.specialId, { auto: true });
      if (res.ok) {
        spc.done = true;
        spc.resultNote = res.message;
      } else if ((res.error ?? "").includes("\u51B7\u5374") || (res.error ?? "").includes("\u73B0\u91D1") || (res.error ?? "").includes("\u4E0D\u8DB3")) {
        spc.targetAbsWeek = absWeek + 1;
        spc.resultNote = res.error;
      } else {
        spc.failed = true;
        spc.resultNote = res.error;
      }
    }
    if (plan.tourPlan && !plan.tourPlan.done && absWeek >= plan.tourPlan.targetAbsWeek) {
      if (!artistActive) {
        plan.tourPlan.done = true;
        plan.tourPlan.note = "\u827A\u4EBA\u5DF2\u79BB\u961F";
      } else if (artist.tourId) {
        plan.tourPlan.done = true;
        plan.tourPlan.note = "\u8BE5\u827A\u4EBA\u5DF2\u6709\u5DE1\u6F14\u5728\u8EAB\uFF0C\u8DF3\u8FC7";
      } else if (artist.rehab) {
        plan.tourPlan.targetAbsWeek = absWeek + 2;
        plan.tourPlan.note = "\u827A\u4EBA\u4F11\u517B\u4E2D\uFF0C\u5DE1\u6F14\u81EA\u52A8\u987A\u5EF6";
      } else {
        const tier = pickAutoTourTier(artist, year);
        const params = defaultTourParams(s, artist, tier);
        params.rehearsalWeeks = 1;
        params.supportAct = "none";
        const res = createTour(s, rng, params);
        plan.tourPlan.done = true;
        plan.tourPlan.note = res.ok ? `\u5DF2\u6309\u8BA1\u5212\u542F\u52A8\u300C${res.tour?.name}\u300D\uFF08${TOUR_TIERS[tier].name}\uFF09` : res.error ?? "\u65E0\u6CD5\u542F\u52A8";
      }
    }
  }
}
var BRANDS = ["\u53EF\u53E3\u53EF\u4E50\u5F0F\u6C7D\u6C34", "\u5168\u56FD\u8FD0\u52A8\u978B\u54C1\u724C", "\u56FD\u6C11\u5FEB\u9910\u8FDE\u9501", "\u65B0\u6B3E\u667A\u80FD\u624B\u673A", "\u80FD\u91CF\u996E\u6599", "\u65F6\u5C1A\u725B\u4ED4\u54C1\u724C", "\u8C6A\u534E\u6C7D\u8F66", "\u78B3\u9178\u996E\u6599\u65B0\u53E3\u5473", "\u6D41\u5A92\u4F53\u5E73\u53F0", "\u8FD0\u52A8\u8155\u8868", "\u9999\u6C34\u54C1\u724C", "\u5927\u578B\u96F6\u552E\u5546", "\u652F\u4ED8 App", "\u80FD\u91CF\u68D2", "\u8033\u673A\u54C1\u724C"];
var SHOWS = ["\u6DF1\u591C\u8131\u53E3\u79C0", "\u5468\u672B\u7EFC\u827A", "\u771F\u4EBA\u79C0", "\u97F3\u4E50\u7ADE\u6280\u8282\u76EE", "\u8DE8\u5E74\u665A\u4F1A", "\u7F8E\u98DF\u65C5\u884C\u7EFC\u827A", "\u8131\u53E3\u79C0\u5927\u4F1A", "\u76F4\u64AD\u5E26\u8D27\u4E13\u573A", "\u8BBF\u8C08\u8282\u76EE", "\u6237\u5916\u6311\u6218\u771F\u4EBA\u79C0"];
var VENUE_EVENTS = ["\u5DDE\u7ACB\u97F3\u4E50\u8282", "\u590F\u5B63\u5609\u5E74\u534E", "\u8DE8\u5E74\u6F14\u5531\u4F1A", "\u6148\u5584\u665A\u4F1A", "\u54C1\u724C\u5546\u6F14", "\u4F53\u80B2\u9986\u62FC\u76D8\u6F14\u5531\u4F1A", "\u5927\u5B66\u57CE\u5DE1\u6F14\u4E4B\u591C"];
var CROSSOVER = ["\u70ED\u95E8\u7535\u5F71\u5BA2\u4E32", "\u7535\u89C6\u5267\u539F\u58F0\u5E26", "\u52A8\u753B\u7535\u5F71\u914D\u97F3", "\u65F6\u5C1A\u5468\u8D70\u79C0", "\u7EAA\u5F55\u7247\u65C1\u767D", "\u54C1\u724C\u8054\u540D\u8BBE\u8BA1", "\u7535\u5F71\u4E3B\u9898\u66F2"];
function buildBookingOffer(s, rng, artist) {
  const year = s.date.year;
  const scale = dollarScale(year);
  const types = ["\u5546\u6F14", "\u5546\u6F14", "\u4EE3\u8A00", "\u7EFC\u827A", "\u8DE8\u754C"];
  if (year >= 1955) types.push("\u7535\u53F0\u8282\u76EE");
  if (year >= 1992) types.push("\u5408\u5531", "\u5408\u5531");
  if (year >= 2020) types.push("\u76F4\u64AD", "\u76F4\u64AD");
  else if (year >= 2017) types.push("\u76F4\u64AD");
  if (year < 1960) {
    types.length = 0;
    types.push("\u5546\u6F14", "\u5546\u6F14", "\u5546\u6F14", "\u7EFC\u827A", "\u7535\u53F0\u8282\u76EE", "\u7535\u53F0\u8282\u76EE");
  } else if (year < 1990) {
    types.length = 0;
    types.push("\u5546\u6F14", "\u5546\u6F14", "\u4EE3\u8A00", "\u7EFC\u827A", "\u8DE8\u754C", "\u4EE3\u8A00", "\u7535\u53F0\u8282\u76EE", "\u5408\u5531");
  }
  const type = rng.pick(types);
  const dieIdx = clamp(Math.pow(Math.max(0, artist.diehardFans ?? 0) / 3e5, 0.25), 0.25, 1.5);
  const fameIdx = clamp(artist.fame / 100, 0.03, 1);
  const typeMult = { \u5546\u6F14: 1, \u4EE3\u8A00: 1.45, \u7EFC\u827A: 1.15, \u8DE8\u754C: 1.1, \u76F4\u64AD: 1.55, \u5DE1\u6F14: 1, \u7535\u53F0\u8282\u76EE: 0.72, \u5408\u5531: 0.95 };
  const eraMult = {
    \u5546\u6F14: year < 1970 ? 0.85 : 1,
    \u4EE3\u8A00: year < 1975 ? 0.8 : year >= 1980 ? 1.15 : 1,
    \u7EFC\u827A: year < 1965 ? 0.7 : 1,
    \u8DE8\u754C: 1,
    \u76F4\u64AD: 1,
    \u5DE1\u6F14: 1,
    \u7535\u53F0\u8282\u76EE: year < 1965 ? 0.85 : 1,
    \u5408\u5531: 1.06
  };
  const repF = 0.7 + clamp((artist.publicRep ?? 55) / 100, 0.2, 1) * 0.5;
  const fee = Math.round((1400 + Math.pow(artist.fame, 1.35) * 190 + (artist.diehardFans ?? 0) * 0.055) * dieIdx * (0.5 + fameIdx) * typeMult[type] * eraMult[type] * repF * rng.range(0.8, 1.3) * scale / 100) * 100;
  const durationWeeks = { \u5546\u6F14: [1, 2], \u4EE3\u8A00: [4, 8], \u7EFC\u827A: [2, 4], \u8DE8\u754C: [2, 4], \u76F4\u64AD: [1, 3], \u5DE1\u6F14: [2, 3], \u7535\u53F0\u8282\u76EE: [1, 2], \u5408\u5531: [2, 4] };
  const [dlo, dhi] = durationWeeks[type];
  const duration = rng.int(dlo, dhi);
  const energyPerWeek = { \u5546\u6F14: 5, \u4EE3\u8A00: 2.5, \u7EFC\u827A: 4, \u8DE8\u754C: 3.5, \u76F4\u64AD: 4, \u5DE1\u6F14: 6, \u7535\u53F0\u8282\u76EE: 2.5, \u5408\u5531: 3.5 };
  const stressPerWeek = { \u5546\u6F14: 2.2, \u4EE3\u8A00: 1, \u7EFC\u827A: 2, \u8DE8\u754C: 1.8, \u76F4\u64AD: 2.4, \u5DE1\u6F14: 2.6, \u7535\u53F0\u8282\u76EE: 1.4, \u5408\u5531: 1.2 };
  const famePerWeek = { \u5546\u6F14: 0.16, \u4EE3\u8A00: 0.12, \u7EFC\u827A: 0.28, \u8DE8\u754C: 0.22, \u76F4\u64AD: 0.2, \u5DE1\u6F14: 0.22, \u7535\u53F0\u8282\u76EE: 0.2, \u5408\u5531: 0.26 };
  const fansPct = { \u5546\u6F14: 6e-3, \u4EE3\u8A00: 3e-3, \u7EFC\u827A: 0.011, \u8DE8\u754C: 6e-3, \u76F4\u64AD: 0.012, \u5DE1\u6F14: 8e-3, \u7535\u53F0\u8282\u76EE: 5e-3, \u5408\u5531: 9e-3 };
  let title = "", desc = "", icon = "\u{1F4BC}", riskNote;
  const brand = rng.pick(BRANDS);
  const show = rng.pick(SHOWS);
  const venue = rng.pick(VENUE_EVENTS);
  const cross = rng.pick(CROSSOVER);
  if (type === "\u5546\u6F14") {
    title = `${venue} \xB7 \u538B\u8F74\u5546\u6F14\uFF08${duration} \u573A\uFF09`;
    desc = `${artist.name} \u53D7\u9080\u5728\u300C${venue}\u300D\u538B\u8F74\u767B\u53F0\uFF0C\u4E3B\u529E\u65B9\u5F00\u51FA\u6BCF\u5468 $${fee.toLocaleString()} \u7684\u6253\u5305\u4EF7\uFF08\u5171 ${duration} \u5468\uFF09\u3002\u73B0\u573A\u80FD\u76F4\u63A5\u5E26\u52A8\u6B7B\u5FE0\u7C89\u589E\u957F\u4E0E\u5B9E\u4F53/\u73B0\u573A\u644A\u4F4D\u9500\u91CF\u3002`;
    icon = "\u{1F3AA}";
  } else if (type === "\u4EE3\u8A00") {
    title = `${brand} \u54C1\u724C\u4EE3\u8A00\uFF08${duration} \u5468\uFF09`;
    desc = `${brand} \u770B\u4E2D ${artist.name} \u7684\u516C\u4F17\u5F62\u8C61\uFF0C\u5E0C\u671B\u7B7E\u4E0B\u4E3A\u671F ${duration} \u5468\u7684\u4EE3\u8A00\u5408\u7EA6\uFF0C\u6BCF\u5468\u652F\u4ED8 $${fee.toLocaleString()}\u3002\u4EE3\u8A00\u63D0\u5347\u77E5\u540D\u5EA6\u4E0E\u8DEF\u4EBA\u597D\u611F\uFF0C\u4F46\u5BF9\u6297\u62D2\u66DD\u5149\u7684\u827A\u4EBA\u6765\u8BF4\u662F\u6298\u78E8\u3002`;
    icon = "\u{1F91D}";
  } else if (type === "\u7EFC\u827A") {
    title = `\u300A${show}\u300B\u5E38\u9A7B\u5609\u5BBE\uFF08${duration} \u5468\uFF09`;
    desc = `${show}\u9080\u8BF7 ${artist.name} \u62C5\u4EFB\u5E38\u9A7B\u5609\u5BBE\uFF0C\u6BCF\u5468\u62A5\u916C $${fee.toLocaleString()}\uFF0C\u5171 ${duration} \u5468\u3002\u7EFC\u827A\u662F\u6DA8\u7C89\u4E0E\u63D0\u5347\u8BDD\u9898\u5EA6\u7684\u5FEB\u8F66\u9053\uFF0C\u4E5F\u5F88\u6D88\u8017\u521B\u4F5C\u65F6\u95F4\u4E0E\u7CBE\u529B\u3002`;
    icon = "\u{1F4FA}";
  } else if (type === "\u8DE8\u754C") {
    title = `${cross} \u5408\u4F5C\uFF08${duration} \u5468\uFF09`;
    desc = `\u4E00\u4E2A\u8DE8\u754C\u9879\u76EE\u627E\u4E0A\u95E8\u6765\uFF1A${artist.name} \u5C06\u53C2\u4E0E\u300C${cross}\u300D\uFF0C\u6BCF\u5468\u62A5\u916C $${fee.toLocaleString()}\uFF0C\u5171 ${duration} \u5468\u3002\u80FD\u62D3\u5BBD\u53D7\u4F17\u4E0E\u8BDD\u9898\uFF0C\u4F46\u9700\u8981\u5360\u7528\u6863\u671F\u3002`;
    icon = "\u{1F3AC}";
  } else if (type === "\u7535\u53F0\u8282\u76EE") {
    title = `${show.replace("\u7EFC\u827A", "\u7535\u53F0")} \xB7 \u7535\u53F0\u76F4\u64AD\u8BBF\u8C08\uFF08${duration} \u5468\uFF09`;
    desc = `\u5168\u56FD\u6027\u7535\u53F0\u7684\u62DB\u724C\u8282\u76EE\u9080\u8BF7 ${artist.name} \u505A\u5BA2\u76F4\u64AD\u8BBF\u8C08\u5E76\u73B0\u573A\u6F14\u5531\uFF0C\u6BCF\u5468\u8F66\u9A6C\u8D39 $${fee.toLocaleString()}\uFF0C\u5171 ${duration} \u5468\u3002\u76F4\u64AD\u6CA1\u6709\u526A\u8F91\uFF0C\u8BF4\u8BDD\u4E0D\u8FC7\u8111\u5B50\u7684\u827A\u4EBA\u5F88\u5BB9\u6613\u5728\u8FD9\u91CC\u51FA\u4E8B\u2014\u2014\u4F46\u8868\u73B0\u597D\u4E5F\u80FD\u5927\u5927\u63D0\u5347\u516C\u4F17\u53E3\u7891\u4E0E\u7535\u53F0\u5173\u7CFB\u3002`;
    icon = "\u{1F399}\uFE0F";
    riskNote = "\u76F4\u64AD\u8BBF\u8C08\u6CA1\u6709\u526A\u8F91\uFF0C\u53E3\u65E0\u906E\u62E6\u578B\u827A\u4EBA\u5BB9\u6613\u7FFB\u8F66";
  } else if (type === "\u5408\u5531") {
    title = `\u8DE8\u5200 Feat. \u5408\u5531\u4F01\u5212\uFF08${duration} \u5468\uFF09`;
    desc = `\u53E6\u4E00\u4F4D\u5F53\u7EA2\u6B4C\u624B\u7684\u5236\u4F5C\u56E2\u961F\u9080\u8BF7 ${artist.name} \u8DE8\u5200\u5408\u4F5C\u4E00\u9996\u5408\u5531/Feat \u5355\u66F2\uFF0C\u6BCF\u5468\u7248\u7A0E\u4FDD\u5E95\u7EA6 $${fee.toLocaleString()}\uFF0C\u5171 ${duration} \u5468\u3002\u5408\u4F5C\u671F\u95F4\u4F1A\u6301\u7EED\u4E3A ${artist.name} \u7684\u5728\u5BA3\u4F5C\u54C1\u5E26\u6765\u70ED\u5EA6\u4E0E\u8BDD\u9898\uFF0C\u4E5F\u80FD\u4E92\u76F8\u5BFC\u6D41\u7C89\u4E1D\uFF1B\u662F\u4FDD\u6301\u66DD\u5149\u3001\u4E0D\u65AD\u6C14\u7684\u597D\u529E\u6CD5\u3002`;
    icon = "\u{1F91D}";
  } else {
    title = `\u76F4\u64AD\u5E26\u8D27\u4E13\u573A\uFF08${duration} \u573A\uFF09`;
    desc = `\u5934\u90E8\u76F4\u64AD\u95F4\u9080\u8BF7 ${artist.name} \u505A\u5BA2\u5E26\u8D27\u4E13\u573A\uFF0C\u6BCF\u5468\u5206\u6210\u7EA6 $${fee.toLocaleString()}\uFF0C\u5171 ${duration} \u5468\u30022020 \u5E74\u4EE3\u6700\u8D5A\u94B1\u7684\u901A\u544A\u4E4B\u4E00\uFF0C\u4F46\u8FC7\u5EA6\u66DD\u5149\u4E0E\u201C\u6389\u4EF7\u201D\u4E89\u8BAE\u53EF\u80FD\u8BA9\u90E8\u5206\u6B7B\u5FE0\u4E0D\u6EE1\u3002`;
    icon = "\u{1F4F1}";
    riskNote = "\u827A\u672F\u503E\u5411\u9AD8\u6216\u7C89\u4E1D\u8F83\u771F\u7684\u827A\u4EBA\u53EF\u80FD\u6389\u7C89\u5708\u53E3\u7891";
  }
  const expiresAbsWeek = s.date.absWeek + rng.int(2, 3);
  return {
    id: `bk${s.seq++}`,
    artistId: artist.id,
    type,
    icon,
    title,
    desc,
    weeklyFee: fee,
    durationWeeks: duration,
    energyPerWeek: energyPerWeek[type],
    stressPerWeek: stressPerWeek[type],
    famePerWeek: famePerWeek[type],
    fansPctPerWeek: fansPct[type],
    expiresAbsWeek,
    createdAbsWeek: s.date.absWeek,
    riskNote
  };
}
function generateBookingOffers(s, rng) {
  s.bookings.offers = s.bookings.offers.filter((o) => o.expiresAbsWeek > s.date.absWeek);
  const eligible = s.artists.filter((a) => (a.contract.type === "full360" || a.contract.type === "management") && !a.booking && !a.rehab && !isTouringNow(s, a) && !a.tourId && a.contract.endAbsWeek > s.date.absWeek);
  if (!eligible.length) return;
  let want = 0;
  if (s.bookings.offers.length < 5 && rng.chance(0.85)) want = rng.chance(0.45) ? 2 : 1;
  want = Math.min(want, 5 - s.bookings.offers.length);
  for (let i = 0; i < want; i++) {
    const artist = rng.pick(eligible);
    if (s.bookings.offers.some((o) => o.artistId === artist.id)) continue;
    const offer = buildBookingOffer(s, rng, artist);
    s.bookings.offers.push(offer);
  }
}
function autoAcceptBookings(s) {
  if (!roleEnabled(s, "booking")) return;
  const bookingStaff = roleStaff(s, "booking");
  const offers = [...s.bookings.offers];
  for (const offer of offers) {
    const artist = s.artists.find((a) => a.id === offer.artistId);
    if (!artist || artist.booking || artist.rehab || isTouringNow(s, artist) || artist.tourId) continue;
    const share = artist.contract.bookingShare ?? 0;
    const minGross = s.automation.bookingMinWeeklyFee;
    const skill = bookingStaff?.skill ?? 1;
    const riskOk = artist.energy >= (skill >= 4 ? 52 : 46) && artist.stress <= (skill >= 4 ? 52 : 58) && artist.policy !== "recover";
    const dislikeHeavy = (artist.prefs?.mediaShy ?? 40) > 62 && ["\u7EFC\u827A", "\u76F4\u64AD", "\u4EE3\u8A00"].includes(offer.type);
    const artisticHeavy = (artist.prefs?.artistic ?? 50) > 68 && ["\u76F4\u64AD", "\u7EFC\u827A"].includes(offer.type);
    const allowDislike = skill >= 4 ? !(dislikeHeavy || artisticHeavy) : !dislikeHeavy;
    const gaffeTrap = gaffeProne(artist) > 45 && ["\u7EFC\u827A", "\u76F4\u64AD", "\u7535\u53F0\u8282\u76EE"].includes(offer.type);
    const allowGaffe = skill >= 4 ? !gaffeTrap : skill >= 3 ? offer.type !== "\u76F4\u64AD" && gaffeProne(artist) <= 60 : true;
    if (offer.weeklyFee >= minGross && riskOk && allowDislike && allowGaffe && share > 0) {
      acceptBooking(s, offer.id, true, bookingStaff?.name);
    }
  }
}
function acceptBooking(s, offerId, auto = false, byName) {
  const idx = s.bookings.offers.findIndex((o) => o.id === offerId);
  if (idx < 0) return { ok: false, error: "\u8BE5\u901A\u544A\u9080\u7EA6\u5DF2\u5931\u6548" };
  const offer = s.bookings.offers[idx];
  const artist = s.artists.find((a) => a.id === offer.artistId);
  if (!artist) return { ok: false, error: "\u627E\u4E0D\u5230\u827A\u4EBA" };
  if (artist.booking) return { ok: false, error: "\u8BE5\u827A\u4EBA\u5DF2\u6709\u8FDB\u884C\u4E2D\u7684\u901A\u544A" };
  if (artist.rehab || isTouringNow(s, artist) || artist.tourId) return { ok: false, error: "\u827A\u4EBA\u6B63\u5728\u4F11\u517B\u6216\u5DE1\u6F14\u4E2D\uFF0C\u65E0\u6CD5\u63A5\u4E0B\u901A\u544A" };
  if (artist.contract.type !== "full360" && artist.contract.type !== "management") return { ok: false, error: "\u8BE5\u5408\u7EA6\u6CA1\u6709\u7ECF\u7EAA/\u5546\u52A1\u6743" };
  s.bookings.offers.splice(idx, 1);
  artist.booking = {
    offerId: offer.id,
    type: offer.type,
    icon: offer.icon,
    title: offer.title,
    weeksLeft: offer.durationWeeks,
    totalWeeks: offer.durationWeeks,
    weeklyFee: offer.weeklyFee,
    energyPerWeek: offer.energyPerWeek,
    stressPerWeek: offer.stressPerWeek,
    famePerWeek: offer.famePerWeek,
    fansPctPerWeek: offer.fansPctPerWeek
  };
  const share = artist.contract.bookingShare ?? 0;
  const msg = `${auto ? "\u3010\u81EA\u52A8\u63A5\u5355\u3011" : ""}${artist.name} \u63A5\u4E0B\u300C${offer.title}\u300D\uFF1A\u6BCF\u5468 $${offer.weeklyFee.toLocaleString()} \xD7 ${offer.durationWeeks} \u5468\uFF0C\u516C\u53F8\u5206\u6210 ${(share * 100).toFixed(0)}%\uFF08\u6BCF\u5468\u7EA6 $${Math.round(offer.weeklyFee * share).toLocaleString()}\uFF09\u3002`;
  news(s, `\u{1F4BC} ${artist.name} \u63A5\u4E0B\u5546\u52A1\u901A\u544A`, "money", msg, "player", offer.icon);
  return { ok: true, message: msg };
}
function autoDropRadioFirst(s, rng) {
  if (!roleEnabled(s, "release")) return;
  const skill = roleStaff(s, "release")?.skill ?? 2;
  for (const rel of s.releases) {
    if (rel.kind !== "single" || !rel.launched || rel.salesPlan !== "radio_first" || rel.onSale || rel.suspended || rel.soldCatalog) continue;
    if (rel.weeksSinceRelease < 2) continue;
    const ready = rel.weeksSinceRelease >= 5 || rel.weeksSinceRelease >= 2 && rel.radioMomentum >= 0.52;
    if (!ready) continue;
    const project = findProjectById(s, rel.projectId);
    const artist = findArtistById(s, rel.artistId);
    if (!artist) continue;
    let mode = "full";
    if (project && project.type !== "single" && !project.releaseId && skill >= 4 && (artist.diehardFans ?? 0) > 26e4 && rel.weeksSinceRelease <= 4) mode = "limited";
    const res = putSingleOnSale(s, rel.id, mode, { silent: true });
    if (res.ok) news(s, `\u{1F4FB} \u53D1\u884C\u4E3B\u7BA1\u679C\u65AD\u51FA\u624B\uFF1A\u300A${rel.title}\u300B\u7535\u53F0\u9884\u70ED\u5230\u4F4D\uFF0C\u6B63\u5F0F\u4E0A\u67B6${mode === "limited" ? "\uFF08\u9650\u91CF\u63A7\u8D27\uFF09" : ""}`, "good", res.message ?? "", "staff", "\u{1F39A}\uFE0F");
  }
}
function autoPromoPass(s, ctx) {
  if (!roleEnabled(s, "promo")) return;
  const year = ctx.year;
  let budget = Math.max(0, s.automation.weeklyPromoBudget);
  const skill = roleStaff(s, "promo")?.skill ?? 2;
  const candidates = s.releases.filter((r) => !r.soldCatalog && (r.launched ? (ctx.absWeek - r.releaseAbsWeek <= 34 || r.heat > 10) && ctx.absWeek - r.releaseAbsWeek <= 75 : r.releaseAbsWeek <= ctx.absWeek));
  const prio = (r) => {
    const pos = r.kind === "single" ? r.lastSinglePos : r.lastAlbumPos;
    let score = pos != null ? 100 - pos : 0;
    score += r.heat * 0.4;
    score += Math.max(0, 20 - (ctx.absWeek - r.releaseAbsWeek)) * 1.5;
    if (r.isHoliday && (ctx.week >= 44 || ctx.week <= 1)) score += 80;
    return score;
  };
  candidates.sort((a, b) => prio(b) - prio(a));
  for (const rel of candidates) {
    if (!rel.campaign.auto) continue;
    const artist = findArtistById(s, rel.artistId);
    const planBudget = Math.min(budget, s.automation.weeklyPromoBudget);
    const plan = suggestCampaign(s, rel, planBudget);
    rel.campaign.levels = plan.levels;
    budget = Math.max(0, budget - plan.cost);
  }
}
function autoProducePass(s, rng) {
  if (!roleEnabled(s, "production")) return;
  const prodStaff = roleStaff(s, "production");
  const skill = prodStaff?.skill ?? 2;
  const scale = dollarScale(s.date.year);
  for (const artist of s.artists) {
    if (!artist.autoProduce || artist.policy === "manual" || artist.policy === "recover") continue;
    if (artist.contract.type === "management" || artist.rehab || artist.tourId) continue;
    if (s.projects.some((p) => p.artistId === artist.id && p.status === "recording")) continue;
    if (s.projects.some((p) => p.artistId === artist.id && p.status === "finished" && (p.type === "single" ? !p.tracks[0]?.singleReleaseId : !p.releaseId))) continue;
    const gapWeeks = artist.policy === "hit" ? 8 : 12;
    let lastLaunchAge = 9999;
    for (const r of s.releases) {
      if (r.artistId !== artist.id || !r.launched) continue;
      lastLaunchAge = Math.min(lastLaunchAge, s.date.absWeek - r.releaseAbsWeek);
    }
    if (lastLaunchAge < gapWeeks) continue;
    if (artist.energy < 42 || artist.stress > 70) continue;
    if (artist.conditions?.some((c) => ["burnout", "depression", "addiction", "vocal_depression", "vocal_damage"].includes(c.id))) continue;
    const type = s.automation.defaultProducePlan;
    const genre = artist.genre;
    const theme = pickThemeForArtist(artist, genre, rng, s.date.week);
    const managerBudget = Math.max(0, s.automation.autoProduceBudget ?? 6e4 * scale);
    const approach = "standard";
    const weeks = projectWeeks(type, approach, artist);
    const salaries = s.staff.reduce((t, x) => t + x.salary, 0);
    const cashFloor = (salaries + rentFor(s)) * 6 + 8e3 * scale;
    const cands = [];
    for (const p of s.producers) {
      const match = p.genres.includes(genre) ? 1.35 : artist.secondaryGenre && p.genres.includes(artist.secondaryGenre) ? 1.1 : 0.55;
      for (const studioTier of [0, 1]) {
        if (studioTier === 1 && (skill < 3 || s.label.cash < 32e4 * scale)) continue;
        const weekly = Math.round(4400 * STUDIO_TIERS[studioTier].costMult * (type === "single" ? 0.32 : type === "ep" ? 0.6 : 1) * (0.86 + p.skill * 0.055) * scale / 50) * 50;
        const upfront = computeUpfrontCost(s, p, type, false);
        const total = upfront + weekly * weeks;
        if (total > managerBudget) continue;
        const runway = cashFloor + upfront + weekly * weeks * 2;
        if (s.label.cash < runway) continue;
        const score = p.skill * match * 10 + (studioTier === 1 ? 1.6 : 0) - total / Math.max(1, managerBudget) * 2.4;
        cands.push({ producer: p, studioTier, weekly, upfront, total, score });
      }
    }
    cands.sort((a, b) => b.score - a.score);
    const pick = cands[0];
    if (!pick) continue;
    const res = createProject(s, rng, {
      artistId: artist.id,
      type,
      genre,
      theme: theme.name,
      producerId: pick.producer.id,
      studioTier: pick.studioTier,
      ghostWriter: false,
      approach,
      trackCount: type === "single" ? 1 : defaultTrackCount(type, rng),
      autoRelease: true
    });
    if (res.ok && res.project) {
      const p = res.project;
      news(s, `\u{1F39A}\uFE0F ${prodStaff?.name ?? "\u89C4\u5212\u7ECF\u7406\u4EBA"} \u4E3A ${artist.name} \u542F\u52A8\u65B0\u4F01\u5212\u300A${p.title}\u300B`, "info", `${prodStaff?.name ?? "\u5236\u4F5C\u4E3B\u7BA1"} \u7CBE\u6253\u7EC6\u7B97\uFF1A\u5728\u6BCF\u5F20\u4F01\u5212\u9884\u7B97 $${managerBudget.toLocaleString()} \u5185\uFF0C\u4E3A ${artist.name} \u6311\u9009\u4E86\u5236\u4F5C\u4EBA ${pick.producer.name}\uFF08${pick.producer.title}\uFF0C${starsText(pick.producer.skill)}\uFF09\u3001${STUDIO_TIERS[pick.studioTier].name}\u4E0E\u300C${theme.name}\u300D\u4E3B\u9898\uFF0C\u672C\u5F20\u9884\u8BA1\u603B\u6210\u672C\u7EA6 $${pick.total.toLocaleString()}\uFF08\u5360\u9884\u7B97 ${Math.round(pick.total / Math.max(1, managerBudget) * 100)}%\uFF09\uFF0C${p.weeksTotal} \u5468\u540E\u5B8C\u6210\u5E76\u81EA\u52A8\u53D1\u884C\u3002`, "staff", "\u{1F39A}\uFE0F");
    }
  }
}
function pickThemeForArtist(artist, genre, rng, week) {
  const prefThemes = artist.prefs?.themes ?? [];
  const weightOf = (t) => {
    let w = 1;
    if (prefThemes.includes(t.name)) w *= 2.6;
    if (t.synergy.includes(genre)) w *= 1.8;
    if (t.holiday) w = week >= 28 && week <= 40 ? 3.2 : 0.02;
    return w;
  };
  return rng.weighted(THEMES.map((t) => ({ value: t, weight: weightOf(t) })));
}
function autoPickSinglePlan(s, artist, hook) {
  const year = s.date.year;
  const skill = roleStaff(s, "release")?.skill ?? 2;
  if (year >= 1999 && year <= 2012 && skill >= 4 && hook >= 64) return { salesPlan: "radio_first", limited: false };
  return { salesPlan: "wide", limited: false };
}
function autoReleasePass(s, rng) {
  if (!roleEnabled(s, "release")) return;
  const skill = roleStaff(s, "release")?.skill ?? 2;
  const absWeek = s.date.absWeek;
  for (const project of s.projects) {
    if (project.status !== "finished" || !project.autoRelease) continue;
    const artist = s.artists.find((a) => a.id === project.artistId);
    if (!artist || artist.rehab || artist.contract.type === "management") continue;
    if (project.type === "single") {
      const track2 = project.tracks[0];
      if (!track2 || track2.singleReleaseId) continue;
      const plan2 = autoPickSinglePlan(s, artist, track2.hook);
      const res2 = createSingleRelease(s, rng, project.id, track2.id, { ...plan2, campaignAuto: true, overseasRegions: suggestOverseasRegions(s, artist, [trackGenreOf(project, track2)], s.date.year) });
      if (res2.ok) news(s, `\u{1F4C5} \u53D1\u884C\u4E3B\u7BA1\u4E3A ${artist.name} \u5B89\u6392\u5355\u66F2\u300A${track2.title}\u300B\u53D1\u884C`, "info", `\u4E3B\u6253\u6B4C\u7531\u53D1\u884C\u4E3B\u7BA1\u4ECE\u5DF2\u5B8C\u6210\u4F01\u5212\u4E2D\u9009\u51FA\uFF08hook ${track2.hook} / \u8D28\u91CF ${track2.quality}\uFF09\uFF0C\u91C7\u7528${plan2.salesPlan === "radio_first" ? "\u7535\u53F0\u9884\u70ED\u2192\u62E9\u673A\u4E0A\u67B6" : "\u5168\u9762\u9996\u53D1"}\u3002`, "staff", "\u{1F4C5}");
      continue;
    }
    const desiredPre = project.type === "ep" ? 1 : project.trackCount >= 10 && skill >= 4 ? 2 : 1;
    const waitWeeks = skill >= 4 ? 2 : 3;
    const stage = project.autoStage ?? (project.preSinglesReleased > 0 ? "presingle" : "presingle");
    if (project.autoStage === "done") continue;
    if (!project.releaseId && project.preSinglesReleased < desiredPre) {
      const lastAge2 = project.autoMarkerAbsWeek != null ? absWeek - project.autoMarkerAbsWeek : 99;
      const cycleBusy = artist.promoCycle && artist.promoCycle.kind === "single" && artist.promoCycle.projectId !== project.id && artist.promoCycle.weeksIn < 4;
      if (lastAge2 < 3 || cycleBusy) continue;
      const uns2 = unsingledTracks(s, project).filter((t) => t.hook >= 0);
      if (!uns2.length) continue;
      uns2.sort((a, b) => b.hook * (skill >= 4 ? 0.8 : 0.55) + b.quality * (skill >= 4 ? 0.2 : 0.45) - (a.hook * (skill >= 4 ? 0.8 : 0.55) + a.quality * (skill >= 4 ? 0.2 : 0.45)));
      const track2 = uns2[0];
      const plan2 = autoPickSinglePlan(s, artist, track2.hook);
      const res2 = createSingleRelease(s, rng, project.id, track2.id, { ...plan2, campaignAuto: true, overseasRegions: suggestOverseasRegions(s, artist, [trackGenreOf(project, track2)], s.date.year) });
      if (res2.ok) {
        project.autoStage = project.preSinglesReleased >= desiredPre ? "waiting_album" : "presingle";
        project.autoMarkerAbsWeek = absWeek;
        news(s, `\u{1F4C5} \u53D1\u884C\u4E3B\u7BA1\u6253\u51FA\u4E13\u8F91\u5148\u884C\u66F2\u300A${track2.title}\u300B`, "info", `\u300A${project.title}\u300B\u5148\u884C\u66F2\u300A${track2.title}\u300B\u6B63\u5F0F\u53D1\u884C\uFF08${plan2.salesPlan === "radio_first" ? "\u7535\u53F0\u9884\u70ED\u2192\u62E9\u673A\u4E0A\u67B6" : "\u5168\u9762\u9996\u53D1"}\uFF09\uFF0C\u4E3A\u4E13\u8F91\u9884\u70ED\u84C4\u6C34\u3002`, "staff", "\u{1F4C5}");
      }
      continue;
    }
    if (!project.releaseId) {
      const lastAge2 = project.autoMarkerAbsWeek != null ? absWeek - project.autoMarkerAbsWeek : 99;
      if (project.autoStage !== "waiting_album" && project.preSinglesReleased >= desiredPre) {
        project.autoStage = "waiting_album";
        project.autoMarkerAbsWeek = absWeek;
        continue;
      }
      if (lastAge2 < waitWeeks) continue;
      const res2 = createAlbumRelease(s, rng, project.id, { campaignAuto: true, overseasRegions: suggestOverseasRegions(s, artist, projectGenres(project), s.date.year) });
      if (res2.ok) {
        project.autoStage = "album_out";
        project.autoMarkerAbsWeek = absWeek;
        news(s, `\u{1F4C5} \u53D1\u884C\u4E3B\u7BA1\u6B63\u5F0F\u63A8\u51FA\u4E13\u8F91\u300A${project.title}\u300B`, "good", `${artist.name} \u7684\u300A${project.title}\u300B\u5728\u5148\u884C\u66F2\u9884\u70ED\u540E\u6B63\u5F0F\u53D1\u884C\uFF0C\u4E13\u8F91\u6253\u5355\u671F\u5F00\u59CB\u3002`, "staff", "\u{1F4BF}");
      }
      continue;
    }
    const album = findReleaseById(s, project.releaseId);
    if (!album || !album.launched) continue;
    const cyc = artist.promoCycle;
    if (!cyc || cyc.kind !== "album" || cyc.projectId !== project.id) {
      project.autoStage = "done";
      continue;
    }
    if (!s.automation.autoFollowUps) {
      project.autoStage = "done";
      continue;
    }
    const followUps = s.releases.filter((r) => r.kind === "single" && r.projectId === project.id && r.singleRole === "promo");
    const maxFollow = project.trackCount >= 10 ? 4 : 3;
    if (followUps.length >= maxFollow) {
      project.autoStage = "done";
      continue;
    }
    const lastFollow = followUps.sort((a, b) => b.releaseAbsWeek - a.releaseAbsWeek)[0];
    if (lastFollow && lastFollow.peakSingle == null && absWeek - lastFollow.releaseAbsWeek >= 5) {
      project.autoStage = "done";
      continue;
    }
    if (lastFollow && lastFollow.peakSingle != null && lastFollow.peakSingle > 48 && absWeek - lastFollow.releaseAbsWeek >= 6) {
      project.autoStage = "done";
      continue;
    }
    const lastAge = lastFollow ? absWeek - lastFollow.releaseAbsWeek : absWeek - (project.autoMarkerAbsWeek ?? absWeek);
    const gap = lastFollow ? skill >= 4 ? 5 : 6 : 4;
    if (lastAge < gap) continue;
    if (cyc.freshness < 26) {
      project.autoStage = "done";
      continue;
    }
    const uns = unsingledTracks(s, project);
    if (!uns.length) {
      project.autoStage = "done";
      continue;
    }
    uns.sort((a, b) => b.hook * 0.58 + b.quality * 0.42 - (a.hook * 0.58 + a.quality * 0.42));
    const track = uns[0];
    const plan = autoPickSinglePlan(s, artist, track.hook);
    const res = createSingleRelease(s, rng, project.id, track.id, { ...plan, campaignAuto: true, overseasRegions: suggestOverseasRegions(s, artist, [trackGenreOf(project, track)], s.date.year) });
    if (res.ok) {
      project.autoMarkerAbsWeek = absWeek;
      news(s, `\u{1F4C5} \u4E13\u8F91\u300A${project.title}\u300B\u7EE7\u7EED\u6253\u5355\uFF1A\u540E\u7EED\u5355\u66F2\u300A${track.title}\u300B\u53D1\u884C`, "info", `\u53D1\u884C\u4E3B\u7BA1\u4ECE\u4E13\u8F91\u4E2D\u6311\u51FA\u300A${track.title}\u300B\u4F5C\u4E3A\u7B2C ${followUps.length + 1} \u652F\u6253\u5355\u66F2\uFF08\u4E13\u8F91\u6253\u5355\u671F\u7B2C ${cyc.weeksIn} \u5468\uFF0C\u65B0\u9C9C\u5EA6 ${Math.round(cyc.freshness)}\uFF09\u3002`, "staff", "\u{1F4C5}");
    }
  }
}
function autoRenewOrPrompt(s, rng) {
  const absWeek = s.date.absWeek;
  const scale = dollarScale(s.date.year);
  for (const artist of [...s.artists]) {
    const remain = artist.contract.endAbsWeek - absWeek;
    if (remain > 10) continue;
    if (remain <= 0) {
      applyEffects(s, [{ kind: "artistLeave", artistId: artist.id }, { kind: "news", text: `${artist.name} \u5408\u7EA6\u5230\u671F\uFF0C\u6B63\u5F0F\u79BB\u5F00 ${s.label.name}\u3002`, tone: "drama" }]);
      continue;
    }
    const pendingRenew = s.pendingEvents.some((e) => e.defId === "contract_renewal" && e.artistId === artist.id);
    if (pendingRenew) continue;
    if (artist.cooldowns["renewPromptAbs"] && absWeek - artist.cooldowns["renewPromptAbs"] < 30) continue;
    const terms = computeRenewalTerms(s, artist);
    const managerOn = roleEnabled(s, "manager");
    const agent = agentOf(s, artist);
    const staff = agent ?? roleStaff(s, "manager") ?? roleStaff(s, "head");
    if (s.automation.autoRenew && managerOn && artist.happiness >= 34 && artist.loyalty >= 32 && s.label.cash > terms.advance * 1.6 + 6 * scale * Math.max(1, s.staff.reduce((t, x) => t + x.salary, 0))) {
      s.label.cash -= terms.advance;
      s.label.totalCosts += terms.advance;
      artist.contract.advance += terms.advance;
      artist.contract.royalty = terms.royalty;
      artist.contract.publishingShare = terms.publishingShare;
      artist.contract.bookingShare = terms.bookingShare;
      artist.contract.endAbsWeek = absWeek + terms.years * 52;
      artist.contract.recouped = 0;
      artist.contract.startYear = s.date.year;
      artist.contract.type = terms.type;
      artist.contract.totalPaid += 0;
      artist.contract.totalEarned += 0;
      artist.loyalty = clamp(artist.loyalty + 8, 0, 100);
      artist.happiness = clamp(artist.happiness + 6, 0, 100);
      news(s, `\u{1F4DD} \u3010\u81EA\u52A8\u7EED\u7EA6\u3011${artist.name} \u4E0E\u516C\u53F8\u7EED\u7B7E ${terms.years} \u5E74`, "good", `${staff?.name ?? "\u7ECF\u7EAA\u4EBA"} \u6309\u81EA\u52A8\u7EED\u7EA6\u6388\u6743\u4E0E ${artist.name} \u5B8C\u6210\u7EED\u7EA6\uFF1A\u9884\u4ED8\u91D1 $${terms.advance.toLocaleString()}\uFF0C\u827A\u4EBA\u7248\u7A0E ${(terms.royalty * 100).toFixed(1)}%${terms.type === "full360" ? `\uFF0C\u8BCD\u66F2\u5206\u6210 ${(terms.publishingShare * 100).toFixed(0)}%\uFF0C\u5546\u52A1\u5206\u6210 ${(terms.bookingShare * 100).toFixed(0)}%` : ""}\u3002`, "staff", "\u{1F4DD}");
      continue;
    }
    artist.cooldowns["renewPromptAbs"] = absWeek;
    const typeName = { full360: "\u5168\u7EA6\uFF08360\uFF09", recording: "\u5531\u7247\u7EA6", management: "\u7ECF\u7EAA\u7EA6", distribution: "\u53D1\u884C\u6388\u6743\u7EA6" }[terms.type];
    const reduceAdv = Math.round(terms.advance * 0.78 / 500) * 500;
    const ev = {
      id: `ev${s.seq++}_r`,
      defId: "contract_renewal",
      category: "label",
      title: `\u{1F4DD} ${artist.name} \u7684\u5408\u7EA6\u5373\u5C06\u5230\u671F`,
      text: `${artist.name} \u7684${typeName}\u5C06\u5728\u7EA6 ${remain} \u5468\u540E\u5230\u671F\uFF08\u827A\u4EBA\u5FEB\u4E50 ${Math.round(artist.happiness)} / \u5FE0\u8BDA ${Math.round(artist.loyalty)}\uFF09\u3002\u5BF9\u65B9\u63D0\u51FA\u7684\u7EED\u7EA6\u6761\u4EF6\uFF1A\u9884\u4ED8\u91D1 $${terms.advance.toLocaleString()}\uFF0C\u827A\u4EBA\u7248\u7A0E ${(terms.royalty * 100).toFixed(1)}%\uFF0C\u5E74\u9650 ${terms.years} \u5E74${terms.type === "full360" ? `\uFF0C\u516C\u53F8\u8BCD\u66F2\u5206\u6210 ${(terms.publishingShare * 100).toFixed(0)}%\u3001\u5546\u52A1\u5206\u6210 ${(terms.bookingShare * 100).toFixed(0)}%` : terms.type === "distribution" ? `\uFF08\u827A\u4EBA\u4FDD\u7559\u6BCD\u5E26\uFF0C\u62FF ${(terms.royalty * 100).toFixed(0)}% \u5531\u7247\u6536\u5165\u5206\u6210\uFF09` : ""}\u3002\u82E5\u5230\u671F\u524D\u672A\u7EED\u7EA6\uFF0C\u827A\u4EBA\u5C06\u79BB\u961F\uFF1B\u521B\u4F5C\u578B\u6B4C\u624B\u79BB\u961F\u540E\u82E5\u6BCD\u5E26\u5F52\u516C\u53F8\uFF0C\u53EF\u80FD\u91CD\u5F55\u65E7\u4F5C\u3002`,
      absWeek,
      year: s.date.year,
      week: s.date.week,
      artistId: artist.id,
      choices: [
        {
          id: "a",
          label: `\u63A5\u53D7\u7EED\u7EA6\u6761\u4EF6\uFF08\u9884\u4ED8 $${terms.advance.toLocaleString()}\uFF0C${terms.years} \u5E74\uFF09`,
          hint: `\u652F\u4ED8 ${terms.advance.toLocaleString()} \xB7 \u5FE0\u8BDA +8\u3001\u5FEB\u4E50 +6`,
          recommended: true,
          outcomeText: `\u53CC\u65B9\u6109\u5FEB\u5730\u7EED\u7B7E\u4E86 ${terms.years} \u5E74\u5408\u7EA6\uFF0C${artist.name} \u5403\u4E0B\u4E86\u5B9A\u5FC3\u4E38\u3002`,
          effects: [{ kind: "cash", amount: -terms.advance }, { kind: "artistStat", artistId: artist.id, stat: "loyalty", delta: 8 }, { kind: "artistStat", artistId: artist.id, stat: "happiness", delta: 6 }],
          payload: { renew: terms }
        },
        {
          id: "b",
          label: `\u5C1D\u8BD5\u538B\u4EF7\uFF08\u9884\u4ED8\u964D\u5230 $${reduceAdv.toLocaleString()}\uFF09`,
          hint: artist.loyalty >= 52 ? "\u5BF9\u65B9\u5927\u6982\u7387\u4E70\u8D26\uFF1A\u7701\u4E0B\u4E00\u7B14\uFF0C\u4F46\u5FE0\u8BDA -3" : "\u5BF9\u65B9\u5E76\u4E0D\u597D\u7CCA\u5F04\uFF1A\u53EF\u80FD\u8C08\u5D29\uFF0C\u5FEB\u4E50 -10\u3001\u5FE0\u8BDA -10",
          outcomeText: artist.loyalty >= 52 ? "\u7ECF\u8FC7\u4E00\u756A\u62C9\u952F\uFF0C\u5BF9\u65B9\u63A5\u53D7\u4E86\u7565\u4F4E\u7684\u9884\u4ED8\u91D1\uFF0C\u7EED\u7EA6\u5B8C\u6210\u3002" : "\u5BF9\u65B9\u89C9\u5F97\u516C\u53F8\u7F3A\u4E4F\u8BDA\u610F\uFF0C\u8C08\u5224\u7834\u88C2\uFF0C\u7EED\u7EA6\u8499\u4E0A\u9634\u5F71\u3002",
          effects: artist.loyalty >= 52 ? [{ kind: "cash", amount: -reduceAdv }, { kind: "artistStat", artistId: artist.id, stat: "loyalty", delta: -3 }] : [{ kind: "artistStat", artistId: artist.id, stat: "happiness", delta: -10 }, { kind: "artistStat", artistId: artist.id, stat: "loyalty", delta: -10 }],
          payload: artist.loyalty >= 52 ? { renew: { ...terms, advance: reduceAdv } } : void 0
        },
        { id: "c", label: "\u4E0D\u518D\u7EED\u7EA6\uFF0C\u5230\u671F\u540E\u597D\u805A\u597D\u6563", hint: "\u827A\u4EBA\u5C06\u5728\u7EA6 10 \u5468\u5185\u79BB\u961F\uFF08\u6216\u66F4\u65E9\uFF1A\u7ACB\u5373\u89E3\u7EA6\uFF09", outcomeText: `\u516C\u53F8\u51B3\u5B9A\u4E0D\u518D\u7EED\u7EA6\uFF0C${artist.name} \u5C06\u5728\u5408\u7EA6\u5230\u671F\u540E\u79BB\u5F00\u3002`, effects: [] }
      ]
    };
    s.pendingEvents.push(ev);
  }
}
function evolveArtistIdeas(s, artist, rng, year) {
  const prefs = artist.prefs;
  if (!prefs) return;
  const abs = s.date.absWeek;
  const persona = artist.persona ?? "clean";
  const openScore = 26 + clamp((artist.fame - 20) * 0.35, -10, 22) + (artist.age >= 20 && artist.age <= 34 ? 14 : artist.age < 20 ? -22 : artist.age <= 42 ? 0 : -10) + (persona === "sexy" ? 28 : persona === "luxury" ? 10 : persona === "rebel" ? 8 : persona === "clean" ? -16 : 0) + (["pop", "disco", "funk", "rnb", "latin", "hiphop", "edm", "synthpop"].includes(artist.genre) ? 12 : ["country", "folk", "jazz"].includes(artist.genre) ? -8 : 0) + (artist.traits.includes("party") ? 14 : 0) + (artist.traits.includes("drama") ? 8 : 0) + (artist.traits.includes("glassheart") ? -10 : 0) + (artist.traits.includes("pride") ? -8 : 0) + (year >= 1995 ? 8 : 0) + clamp((artist.happiness - 55) * 0.15, -6, 8) + (artist.fans > 5e5 ? 6 : 0) - clamp((prefs.mediaShy - 45) * 0.1, -4, 6);
  if (prefs.openChosen == null) {
    prefs.openChosen = openScore >= 74;
    if (prefs.openChosen) prefs.openWeek = abs;
  }
  if (!prefs.openChosen && openScore >= 60 && rng.chance(0.045)) {
    prefs.openChosen = true;
    prefs.openWeek = abs;
    prefs.explicitOK = true;
    prefs.ideasWeek = abs;
    prefs.ideasNote = "\u60F3\u5F00\u4E86\uFF1A\u4E0D\u518D\u6297\u62D2\u5927\u80C6\u5C3A\u5EA6\uFF08\u6027\u611F\u5199\u771F / \u821E\u53F0\u9020\u578B / \u5927\u5C3A\u5EA6\u8868\u8FBE\uFF09";
    artist.buzz = clamp((artist.buzz ?? 20) + 4, 0, 100);
    artist.happiness = clamp(artist.happiness + 2, 0, 100);
    news(s, `\u{1F525} ${artist.name} \u60F3\u5F00\u4E86\uFF1A\u4E0D\u518D\u6297\u62D2\u5927\u80C6\u5C3A\u5EA6`, "drama", `\u968F\u7740\u9605\u5386\u3001\u540D\u6C14\u4E0E\u81EA\u4FE1\u589E\u957F\uFF0C${artist.name} \u5BF9\u6027\u611F\u5199\u771F\u3001\u5927\u80C6\u821E\u53F0\u9020\u578B\u4E0E\u66F4\u5927\u5C3A\u5EA6\u7684\u8868\u8FBE\u4E0D\u518D\u6297\u62D2\uFF08\u201C\u613F\u610F\u8131\u4E86\u201D\uFF09\uFF0C\u4ECA\u540E\u4E5F\u66F4\u613F\u610F\u63A5\u4E0B\u5927\u80C6\u65F6\u5C1A\u8D44\u6E90\uFF1B\u8FD9\u79CD\u60F3\u6CD5\u4E00\u65E6\u60F3\u5F00\u4E0D\u4F1A\u53CD\u590D\uFF0C\u4E5F\u4E0D\u4F1A\u518D\u7F29\u56DE\u53BB\u3002`, "player", "\u{1F525}");
  }
  if (prefs.ideasWeek != null && abs - prefs.ideasWeek < 12) return;
  const ageGroup = artist.age <= 24 ? "young" : artist.age <= 34 ? "youngadult" : artist.age <= 45 ? "adult" : "senior";
  const AGE_THEME_BONUS = {
    young: ["\u9752\u6625", "\u6697\u604B", "\u521D\u604B", "\u6821\u56ED", "\u6D3E\u5BF9", "\u68A6\u60F3", "\u53CD\u53DB", "\u70ED\u8840", "\u4E8C\u6B21\u5143", "\u6E38\u620F", "\u81EA\u7531", "\u53CB\u60C5", "\u6BD5\u4E1A", "\u6210\u957F"],
    youngadult: ["\u7231\u60C5", "\u5931\u604B", "\u6210\u957F", "\u90FD\u5E02", "\u804C\u573A", "\u594B\u6597", "\u591C\u751F\u6D3B", "\u65C5\u884C", "\u81EA\u6211\u63A2\u7D22", "\u6CBB\u6108", "\u516C\u8DEF", "\u5FAE\u91BA", "\u91D1\u94B1", "\u7F51\u7EDC\u65F6\u4EE3", "\u68A6\u60F3"],
    adult: ["\u6000\u65E7", "\u6545\u4E61", "\u4EB2\u60C5", "\u6CBB\u6108", "\u79CB\u5929", "\u51AC\u5929", "\u4FE1\u4EF0\u4E0E\u6551\u8D4E", "\u544A\u522B", "\u611F\u6069", "\u65F6\u4EE3\u547C\u58F0", "\u81EA\u7531", "\u81EA\u6211\u63A2\u7D22", "\u65C5\u884C", "\u5FAE\u91BA", "\u79D8\u5BC6"],
    senior: ["\u6000\u65E7", "\u6545\u4E61", "\u4EB2\u60C5", "\u611F\u6069", "\u4FE1\u4EF0\u4E0E\u6551\u8D4E", "\u544A\u522B", "\u79CB\u5929", "\u51AC\u5929", "\u6CBB\u6108", "\u65F6\u4EE3\u547C\u58F0", "\u81EA\u7531", "\u7AE5\u5E74"]
  };
  const bonus = AGE_THEME_BONUS[ageGroup];
  const changes = [];
  let changed = false;
  if (abs - (prefs.ideasWeek ?? -999) >= 26 && rng.chance(0.32)) {
    prefs.droppedThemes ??= [];
    const cur = prefs.themes.filter((t) => THEME_MAP[t]);
    if (cur.length >= 2) {
      const dropCand = cur.slice().sort((a, b) => {
        const sa = (AGE_THEME_BONUS[ageGroup].includes(a) ? 2 : 0) + (THEME_MAP[a]?.synergy.includes(artist.genre) ? 1.5 : 0);
        const sb = (AGE_THEME_BONUS[ageGroup].includes(b) ? 2 : 0) + (THEME_MAP[b]?.synergy.includes(artist.genre) ? 1.5 : 0);
        return sa - sb;
      })[0];
      const options = THEMES.filter((t) => !cur.includes(t.name) && !prefs.droppedThemes.includes(t.name) && t.name !== "\u8282\u65E5" && t.name !== "\u5723\u8BDE");
      if (dropCand && options.length > 0) {
        const target = rng.weighted(options.map((t) => {
          let w = 1;
          if (t.synergy.includes(artist.genre)) w += 2.2;
          if (bonus.includes(t.name)) w += 3;
          if (prefs.artistic > 65 && ["\u81EA\u6211\u63A2\u7D22", "\u65F6\u4EE3\u547C\u58F0", "\u68A6\u5883", "\u5947\u5E7B", "\u9ED1\u8272\u5E7D\u9ED8", "\u79D8\u5BC6", "\u81EA\u7531", "\u5F69\u8679"].includes(t.name)) w += 1.5;
          if (prefs.mediaShy < 40 && ["\u6D3E\u5BF9", "\u591C\u751F\u6D3B", "\u7F51\u7EDC\u65F6\u4EE3", "\u70ED\u8840", "\u6E38\u620F"].includes(t.name)) w += 1;
          if (artist.traits.includes("party") && ["\u6D3E\u5BF9", "\u591C\u751F\u6D3B", "\u5FAE\u91BA"].includes(t.name)) w += 2;
          return { value: t.name, weight: w };
        }));
        prefs.themes = cur.filter((x) => x !== dropCand).concat(target).slice(0, 4);
        if (!prefs.droppedThemes.includes(dropCand)) prefs.droppedThemes.push(dropCand);
        if (prefs.droppedThemes.length > 8) prefs.droppedThemes = prefs.droppedThemes.slice(-8);
        changes.push(`\u4E0D\u518D\u504F\u7231\u300C${dropCand}\u300D\uFF0C\u5F00\u59CB\u60F3\u505A\u300C${target}\u300D\u4E3B\u9898`);
        changed = true;
      }
    }
  }
  const targetArtistic = clamp(Math.round(40 + (artist.stats.writing - 50) * 0.5 + (artist.traits.includes("genius") ? 14 : 0) + (artist.traits.includes("stubborn") ? 10 : 0) + (artist.reinvention ? 12 : 0) + (artist.fame > 60 ? -4 : 4) + (year >= 2005 ? 4 : 0)), 12, 92);
  if (Math.abs(targetArtistic - prefs.artistic) >= 6) {
    const step = clamp(Math.round((targetArtistic - prefs.artistic) * 0.35), -4, 4) || (targetArtistic > prefs.artistic ? 1 : -1);
    prefs.artistic = clamp(prefs.artistic + step, 12, 94);
    changes.push(`\u827A\u672F\u503E\u5411 ${prefs.artistic - step} \u2192 ${prefs.artistic}\uFF08${step > 0 ? "\u66F4\u60F3\u505A\u81EA\u5DF1\u7684\u4F5C\u54C1" : "\u66F4\u613F\u610F\u62E5\u62B1\u5546\u4E1A\u4E0E\u5E02\u573A"}\uFF09`);
    changed = true;
  }
  const targetShy = clamp(Math.round(44 - (artist.fame - 30) * 0.32 + (artist.age < 28 ? 6 : artist.age > 38 ? -4 : 0) + (artist.traits.includes("glassheart") ? 14 : 0) - (artist.traits.includes("drama") ? 14 : 0) + (persona === "cool" ? 8 : 0) - (prefs.openChosen ? 8 : 0)), 8, 90);
  if (Math.abs(targetShy - prefs.mediaShy) >= 8) {
    const step = clamp(Math.round((targetShy - prefs.mediaShy) * 0.3), -4, 4) || (targetShy > prefs.mediaShy ? 1 : -1);
    prefs.mediaShy = clamp(prefs.mediaShy + step, 8, 92);
    changes.push(`\u5BF9\u66DD\u5149\u578B\u901A\u544A\u7684\u6297\u62D2 ${prefs.mediaShy - step} \u2192 ${prefs.mediaShy}\uFF08${step > 0 ? "\u66F4\u60F3\u4FDD\u6301\u8DDD\u79BB" : "\u66F4\u613F\u610F\u4E0A\u8282\u76EE/\u63A5\u901A\u544A"}\uFF09`);
    changed = true;
  }
  if (changed) {
    prefs.ideasWeek = abs;
    prefs.ideasNote = changes.join("\uFF1B");
    news(s, `\u{1F3AD} ${artist.name} \u7684\u60F3\u6CD5\u6709\u4E86\u53D8\u5316`, "info", `\u6839\u636E\u5E74\u9F84\u3001\u65F6\u4EE3\u4E0E\u8FD1\u51B5\uFF1A${artist.name}${changes.join("\uFF1B")}\u3002\u827A\u4EBA\u7684\u504F\u597D\u4E0E\u5E95\u7EBF\u4F1A\u968F\u73B0\u5B9E\u6162\u6162\u53D8\u5316\uFF0C\u4F46\u201C\u60F3\u5F00\u4E86/\u4E0D\u518D\u559C\u6B22\u201D\u662F\u4E00\u6B21\u6027\u51B3\u5B9A\uFF0C\u4E0D\u4F1A\u53CD\u590D\u6A2A\u8DF3\u3002`, "player", "\u{1F3AD}");
  }
}
function processUnits(s) {
  for (const u of s.units ?? []) {
    if (!u.active) continue;
    if (s.date.absWeek >= u.expiresAbsWeek) {
      u.active = false;
      u.endedReason = "\u6D3B\u52A8\u671F\u6EE1\uFF0C\u81EA\u52A8\u89E3\u6563";
      news(s, `\u{1F44B} \u9650\u5B9A\u7EC4\u5408\u300C${u.name}\u300D\u6D3B\u52A8\u671F\u6EE1\u89E3\u6563`, "info", `\u671F\u95F4\u9650\u5B9A\u7EC4\u5408\u300C${u.name}\u300D\u6D3B\u52A8\u671F\u6EE1\u81EA\u52A8\u89E3\u6563\uFF08\u5171\u5F55\u5236 ${u.singles.length} \u9996\u5408\u4F5C\u5355\u66F2\uFF09\uFF1B\u6210\u5458\u5404\u81EA\u56DE\u5F52\u4E2A\u4EBA\u6D3B\u52A8\u3002`, "player", "\u{1F44B}");
    }
  }
}
function advanceWeek(state) {
  const s = state;
  if (s.gameOver) return s;
  healStuckProjects(s);
  for (const a of s.artists) {
    a.prevFans = a.fans;
    a.prevDiehard = a.diehardFans;
    a.prevBuzz = a.buzz;
  }
  const { year, week, absWeek } = s.date;
  const rng = stateRng(s);
  const scale = dollarScale(year);
  const world = collectWorld(s);
  const financeDisc = financeDiscount(s);
  const promoStaffDiscount = Math.min(0.25, (roleStaff(s, "promo")?.skill ?? 0) * 0.05);
  const report = emptyFinanceReport(year, week, absWeek, s.label.cash);
  const ctx = { s, rng, year, week, absWeek, scale, world, report, financeDisc, promoStaffDiscount };
  s.bookings.autoAcceptedThisWeek = 0;
  let __t = profStart();
  executeEraPlans(s, rng);
  executeJapanPlans(s, rng);
  processUnits(s);
  autoDropRadioFirst(s, rng);
  if (roleEnabled(s, "booking")) {
    const offers = [...s.syncOffers];
    for (const o of offers) {
      const artist = s.artists.find((a) => a.id === o.artistId);
      const minFee = Math.round(6e3 * dollarScale(year) / 12);
      if (o.fee >= minFee && (!artist || !(artist.prefs?.artistic && artist.prefs.artistic > 72))) applySyncOffer(s, o.id, true);
    }
  }
  generateSyncOffers(s, rng);
  generateBookingOffers(s, rng);
  autoAcceptBookings(s);
  autoRenewOrPrompt(s, rng);
  autoReleasePass(s, rng);
  autoProducePass(s, rng);
  autoPromoPass(s, ctx);
  generateRadioOffers(s, rng);
  profMark("0_eraAuto", __t);
  __t = profStart();
  const absW = absWeek;
  const salaryTotal = s.staff.reduce((t, x) => t + x.salary, 0);
  for (const artist of [...s.artists]) {
    if (!s.artists.includes(artist)) continue;
    const condRes = weeklyConditions(s, artist, rng, artist.policy !== "manual" && roleEnabled(s, "manager"));
    for (const nt of condRes.news) {
      const bad = /成瘾|抑郁|精疲力竭|声带|封杀|瓶颈|失眠|焦虑|酗酒|退队|不满|紧张/.test(nt);
      const good = /康复|好转|恢复|完成|灵感|热恋|传奇|归来|获释/.test(nt);
      const tone = bad ? artist.conditions?.some((c) => ["addiction", "depression", "alcohol", "vocal_damage"].includes(c.id)) ? "drama" : "bad" : good ? "good" : "info";
      news(s, `${bad ? "\u{1FA7A}" : good ? "\u2728" : "\u{1F4CB}"} ${nt}`, tone, void 0, "player", bad ? "\u{1FA7A}" : "\u2728");
    }
    if (artist.rehab) {
      if (artist.booking) {
        artist.booking = null;
        artist.fandomRep = clamp((artist.fandomRep ?? 55) - 2, 0, 100);
        artist.publicRep = clamp((artist.publicRep ?? 55) - 0.5, 0, 100);
      }
      if (artist.reinvention && artist.reinvention.phase === "preparing") {
      }
      continue;
    }
    processArtistTraining(s, artist, report, rng);
    evolveArtistIdeas(s, artist, rng, year);
    driftMembers(artist, rng);
    if (artist.kind === "band" && artist.members.length > 1) {
      for (const m of [...artist.members.slice(1)]) {
        if (m.happiness < 10 && m.loyalty < 20 && rng.chance(0.14)) {
          artist.members = artist.members.filter((x) => x.id !== m.id);
          recomputeBandStats(artist);
          artist.chemistry = clamp((artist.chemistry ?? 70) + 10, 20, 95);
          artist.happiness = clamp(artist.happiness - 8, 0, 100);
          artist.stress = clamp(artist.stress + 8, 0, 100);
          artist.buzz = clamp((artist.buzz ?? 25) + 12, 0, 100);
          news(s, `\u{1F494} ${artist.name} \u6210\u5458 ${m.name}\uFF08${m.role}\uFF09\u5BA3\u5E03\u79BB\u961F`, "drama", `${m.name} \u56E0\u957F\u671F\u4E0D\u6EE1\u4E0E\u521B\u4F5C\u5206\u6B67\u9009\u62E9\u9000\u51FA ${artist.name}\u3002\u4E50\u961F\u4EE5\u5269\u4F59 ${artist.members.length} \u4EBA\u9635\u5BB9\u7EE7\u7EED\uFF0C\u6574\u4F53\u5B9E\u529B\u4E0E\u56E2\u961F\u9ED8\u5951\u90FD\u53D7\u5230\u5F71\u54CD\u3002`, "player", "\u{1F494}");
          break;
        }
      }
    }
    const touring = isTouringNow(s, artist);
    const hasRecording = s.projects.some((p) => p.artistId === artist.id && p.status === "recording");
    if (!touring && !hasRecording) {
      const auto = artist.policy !== "manual" && roleEnabled(s, "manager");
      let assignment = artist.assignment;
      if (auto) {
        assignment = chooseAutoAssignment(s, artist, rng);
        artist.assignment = assignment;
      }
      applyAssignment(s, artist, assignment, rng);
      const agent = agentOf(s, artist);
      if (agent && agent.enabled) {
        artist.stress = clamp(artist.stress - 0.5 * agent.skill * 0.4, 0, 100);
        if (artist.happiness < 45) artist.happiness = clamp(artist.happiness + 0.3 * agent.skill * 0.5, 0, 100);
        if (agent.specialtyGenre === artist.genre) artist.fans = Math.round(artist.fans * 1.0008);
      }
      if (s.automation.managerEnabled && artist.policy !== "manual") {
      }
    }
    if (artist.booking) {
      const bk = artist.booking;
      const share = artist.contract.bookingShare ?? 0;
      const companyRev = bk.weeklyFee * share;
      report.revenueTotal += companyRev;
      report.bookingRevenue += companyRev;
      report.divisions.management.revenue += companyRev;
      report.bookingFeeRevenue = (report.bookingFeeRevenue ?? 0) + companyRev;
      artist.contract.totalEarned = (artist.contract.totalEarned ?? 0) + companyRev;
      artist.energy = clamp(artist.energy - bk.energyPerWeek, 0, 100);
      artist.stress = clamp(artist.stress + bk.stressPerWeek, 0, 100);
      artist.fame = clamp(artist.fame + bk.famePerWeek, 0, 100);
      addFans(artist, 1 + bk.fansPctPerWeek, 15e-4, 5e-4);
      if (bk.type === "\u4EE3\u8A00") artist.publicRep = clamp((artist.publicRep ?? 55) + 0.12, 0, 100);
      if (bk.type === "\u7EFC\u827A" || bk.type === "\u76F4\u64AD") artist.buzz = clamp((artist.buzz ?? 25) + 0.25, 0, 100);
      const shy = artist.prefs?.mediaShy ?? 40;
      const artistic = artist.prefs?.artistic ?? 50;
      if (shy > 58 && ["\u7EFC\u827A", "\u76F4\u64AD", "\u4EE3\u8A00"].includes(bk.type)) {
        artist.happiness = clamp(artist.happiness - 1.1, 0, 100);
        artist.fandomRep = clamp((artist.fandomRep ?? 55) - 0.2, 0, 100);
      }
      if (artistic > 64 && ["\u7EFC\u827A", "\u76F4\u64AD"].includes(bk.type)) {
        artist.happiness = clamp(artist.happiness - 0.9, 0, 100);
        artist.fandomRep = clamp((artist.fandomRep ?? 55) - 0.2, 0, 100);
      }
      if (bk.type === "\u5546\u6F14" || bk.type === "\u5DE1\u6F14") artist.fandomRep = clamp((artist.fandomRep ?? 55) + 0.1, 0, 100);
      if (bk.type === "\u7535\u53F0\u8282\u76EE") {
        artist.publicRep = clamp((artist.publicRep ?? 55) + 0.15, 0, 100);
        const prone = gaffeProne(artist);
        if (prone > 0 && rng.chance(clamp(0.05 * (0.4 + prone / 100), 0.01, 0.12))) {
          artist.publicRep = clamp((artist.publicRep ?? 55) - 3, 0, 100);
          artist.fandomRep = clamp((artist.fandomRep ?? 55) - 1.5, 0, 100);
          artist.buzz = clamp((artist.buzz ?? 25) + 7, 0, 100);
          artist.stress = clamp(artist.stress + 3, 0, 100);
          news(s, `\u{1F399}\uFE0F ${artist.name} \u5728\u7535\u53F0\u76F4\u64AD\u4E2D\u5931\u8A00\u7FFB\u8F66`, "bad", `${artist.name} \u5728\u7535\u53F0\u76F4\u64AD\u8BBF\u8C08\u91CC\u4E00\u53E5\u4E0D\u8FC7\u8111\u5B50\u7684\u53D1\u8A00\u8BA9\u4E3B\u6301\u4EBA\u5F53\u573A\u6123\u4F4F\uFF0C\u7247\u6BB5\u88AB\u542C\u4F17\u5F55\u4E0B\u4F20\u5230\u7F51\u4E0A\uFF0C\u5F15\u53D1\u5410\u69FD\uFF08\u516C\u4F17\u53E3\u7891 -3\u3001\u7C89\u5708\u53E3\u7891 -1.5\u3001\u8BDD\u9898\u5EA6 +7\uFF09\u3002`, "player", "\u{1F399}\uFE0F");
        }
      }
      if (bk.type === "\u5408\u5531") {
        const active = s.releases.filter((r) => r.artistId === artist.id && r.launched && s.date.absWeek - r.releaseAbsWeek <= 16 && r.heat > 6).sort((a, b) => b.heat - a.heat)[0];
        if (active) {
          active.heat = clamp(active.heat + 3.2, 0, 100);
          active.radioMomentum = clamp(active.radioMomentum + 0.015, 0, 1.25);
        }
        artist.buzz = clamp((artist.buzz ?? 25) + 0.5, 0, 100);
        artist.fandomRep = clamp((artist.fandomRep ?? 55) + 0.08, 0, 100);
      }
      if (bk.type === "\u7EFC\u827A" || bk.type === "\u76F4\u64AD") artist.fatigue = clamp((artist.fatigue ?? 10) + 0.9, 0, 100);
      else if (bk.type === "\u7535\u53F0\u8282\u76EE" || bk.type === "\u8DE8\u754C") artist.fatigue = clamp((artist.fatigue ?? 10) + 0.35, 0, 100);
      bk.weeksLeft -= 1;
      if (bk.weeksLeft <= 0) {
        artist.booking = null;
        const happyNote = shy > 58 && ["\u7EFC\u827A", "\u76F4\u64AD", "\u4EE3\u8A00"].includes(bk.type) ? " \u827A\u4EBA\u7EC8\u4E8E\u71AC\u5B8C\u4E86\u8FD9\u4E2A\u901A\u544A\uFF0C\u677E\u4E86\u4E00\u53E3\u6C14\u3002" : " \u5408\u4F5C\u6109\u5FEB\uFF0C\u53CC\u65B9\u90FD\u8868\u793A\u6EE1\u610F\u3002";
        news(s, `\u2705 ${artist.name} \u5B8C\u6210\u901A\u544A\u300C${bk.title}\u300D`, "info", `${artist.name} \u987A\u5229\u5B8C\u6210\u4E86\u4E3A\u671F ${bk.totalWeeks} \u5468\u7684\u901A\u544A\uFF0C\u916C\u52B3\u4E0E\u66DD\u5149\u90FD\u5DF2\u5165\u8D26\u3002${happyNote}`, "player", bk.icon);
      }
    }
    if (artist.reinvention && artist.reinvention.phase === "preparing") {
      artist.reinvention.weeksLeft -= 1;
      artist.stress = clamp(artist.stress + 0.8, 0, 100);
      if (artist.reinvention.weeksLeft <= 0) completeReinventionPreparing(s, artist, rng);
    }
    artist.manufactured = clamp((artist.manufactured ?? 0) - 0.32, 0, 100);
    if ((artist.mediaPenaltyWeeks ?? 0) > 0) {
      artist.mediaPenaltyWeeks = (artist.mediaPenaltyWeeks ?? 0) - 1;
      if (artist.mediaPenaltyWeeks <= 0) {
        artist.mediaPenaltyWeeks = 0;
        news(s, `\u{1F4F0} \u5A92\u4F53\u5BF9 ${artist.name} \u7684\u51B7\u9047\u9010\u6E10\u6D88\u9000`, "info", `\u65F6\u95F4\u51B2\u6DE1\u4E86\u4E00\u5207\uFF0C\u4E50\u8BC4\u4EBA\u4E0E\u5A92\u4F53\u5F00\u59CB\u91CD\u65B0\u4EE5\u4F5C\u54C1\u770B\u5F85 ${artist.name}\u3002`, "player", "\u{1F4F0}");
      }
    }
    if ((artist.radioBanWeeks ?? 0) > 0) {
      artist.radioBanWeeks = (artist.radioBanWeeks ?? 0) - 1;
      if (artist.radioBanWeeks <= 0) {
        artist.radioBanWeeks = 0;
        artist.radioBanReason = void 0;
        news(s, `\u{1F4FB} \u7535\u53F0\u89E3\u5C01 ${artist.name}`, "good", `\u968F\u7740\u98CE\u6CE2\u8FC7\u53BB\uFF0C\u5404\u5927\u7535\u53F0\u6062\u590D\u64AD\u653E ${artist.name} \u7684\u6B4C\u66F2\uFF0C\u5C01\u6740\u6B63\u5F0F\u89E3\u9664\u3002`, "player", "\u{1F4FB}");
      }
    }
    driftReputationAndFans(s, artist, rng);
    growArtistWeekly(s, artist, rng);
    if (artist.contract.endAbsWeek <= absW && s.artists.includes(artist)) {
      applyEffects(s, [{ kind: "artistLeave", artistId: artist.id }]);
    }
    artist.history.weeks = (artist.history.weeks ?? 0) + 1;
  }
  for (const project of s.projects) {
    if (project.status !== "recording") continue;
    const artist = s.artists.find((a) => a.id === project.artistId);
    if (!artist) continue;
    if (artist.rehab || isTouringNow(s, artist)) {
      if (!project.paused) {
        project.paused = true;
        project.notes.push({ absWeek, year, week, text: artist.rehab ? `${artist.name} \u6B63\u5728${artist.rehab.label}\uFF0C\u5F55\u97F3\u8BA1\u5212\u6682\u7F13\u3002` : `${artist.name} \u6B63\u5728\u5DE1\u6F14\uFF0C\u5F55\u97F3\u8BA1\u5212\u6682\u505C\uFF0C\u5DE1\u6F14\u7ED3\u675F\u540E\u7EE7\u7EED\u3002` });
        if (project.notes.length > 24) project.notes.shift();
      }
      continue;
    }
    project.paused = false;
    const cost = Math.round(project.weeklyCost * (1 - financeDisc));
    s.label.cash -= 0;
    project.totalCost += cost;
    report.costTotal += cost;
    report.production += cost;
    report.divisions.label.costs += cost;
    const cmod = conditionMods(artist);
    const agent = agentOf(s, artist);
    const mod = (artist.energy < 25 ? 0.55 : artist.energy < 45 ? 0.8 : 1) * (artist.stress > 80 ? 0.75 : 1) * (artist.traits.includes("workaholic") ? 1.1 : 1) * cmod.progress * (artist.kind === "band" ? clamp(0.9 + ((artist.chemistry ?? 80) - 70) * 2e-3, 0.82, 1.08) : 1) * (1 + (agent?.skill ?? 0) * 0.015);
    const step = 100 / project.weeksTotal * mod;
    project.progress = clamp(project.progress + step, 0, 100);
    project.weeksLeft = Math.max(0, Math.ceil(project.weeksTotal - project.progress / 100 * project.weeksTotal));
    artist.energy = clamp(artist.energy - project.energyDrain * 0.45, 0, 100);
    artist.stress = clamp(artist.stress + 1.5, 0, 100);
    if (rng.chance(0.8) && project.notes.length < 26) project.notes.push({ absWeek, year, week, text: studioNote(artist, project, artist.energy, rng) });
    if (project.progress >= 100) {
      finalizeProject(s, project, artist, rng);
      const q = project.tracks.reduce((t, x) => t + x.quality, 0) / Math.max(1, project.tracks.length);
      const h = project.tracks.reduce((t, x) => t + x.hook, 0) / Math.max(1, project.tracks.length);
      const typeName = project.type === "single" ? "\u5355\u66F2" : project.type === "ep" ? "EP" : "\u4E13\u8F91";
      news(s, `\u{1F389} ${artist.name} \u7684${typeName}\u300A${project.title}\u300B\u5F55\u5236\u5B8C\u6210\uFF01`, "good", `\u5171 ${project.tracks.length} \u9996\u66F2\u76EE\uFF0C\u5E73\u5747\u8D28\u91CF ${Math.round(q)} / \u6293\u8033\u5EA6 ${Math.round(h)}\uFF0C\u4F01\u5212\u6574\u4F53\u6027 ${project.cohesion}\u3002${project.autoRelease && roleEnabled(s, "release") ? "\u53D1\u884C\u4E3B\u7BA1\u5C06\u6309\u8BA1\u5212\u5B89\u6392\u53D1\u884C\u3002" : "\u524D\u5F80\u300C\u5236\u4F5C\u300D\u9875\u9762\u7B79\u5907\u53D1\u884C\uFF0C\u6216\u4E3A\u5176\u5236\u5B9A\u56DE\u5F52\u4F01\u5212\u3002"}`, "player", "\u{1F3A7}");
      project.autoStage = void 0;
      project.autoMarkerAbsWeek = void 0;
    }
  }
  profMark("1_artistsAndProduction", __t);
  __t = profStart();
  processMerch(s, rng, report);
  processTours(s, rng, report, world);
  const isActiveRelease = (r) => {
    if (r.releaseAbsWeek > absWeek) return false;
    if (!findArtistById(s, r.artistId)) return false;
    if (!r.launched) return true;
    const age = absWeek - r.releaseAbsWeek;
    if (age <= 130) return true;
    if (r.heat > 3 && age <= 312) return true;
    if (Object.values(r.campaign.levels).some((v) => (v ?? 0) > 0)) return true;
    if (r.clubCampaign || r.regionMarketing && Object.keys(r.regionMarketing).length > 0) return true;
    if (r.isHoliday && (week >= 42 || week <= 7)) return true;
    if ((r.viralBoost?.weeksLeft ?? 0) > 0 || (r.salesBoost?.weeksLeft ?? 0) > 0) return true;
    if ((r.dropBoostWeeks ?? 0) > 0 || (r.reissueGlow ?? false)) return true;
    return false;
  };
  const dueReleases = s.releases.filter(isActiveRelease);
  dueReleases.sort((a, b) => a.kind === b.kind ? 0 : a.kind === "single" ? -1 : 1);
  for (const rel of dueReleases) {
    if (!rel.launched && rel.releaseAbsWeek > absWeek) continue;
    processReleaseWeek(s, rel, ctx);
  }
  profMark("2_merchToursReleases", __t);
  __t = profStart();
  refreshRivals(s, rng);
  profMark("3_rivals", __t);
  __t = profStart();
  const __t3 = profStart();
  computeWeeklyCharts(s, rng);
  profMark("4a_computeCharts", __t3);
  const __t2 = profStart();
  processRegionCharts(s, rng);
  profMark("4b_regionCharts", __t2);
  processRegionOps(s, rng, report);
  processDiscounts(s);
  processRenpatsu(s);
  processChartTools(s);
  processPressing(s, rng);
  processIdolShow(s, rng);
  processManufacturing(s, rng);
  processAcquisitions(s, rng);
  updateCycles(s);
  postChartReinventionCheck(s);
  refreshArtistStatuses(s);
  profMark("4_chartsAndSystems", __t);
  __t = profStart();
  const salaries = s.staff.reduce((t, x) => t + x.salary, 0);
  const rent = rentFor(s);
  const branchOverhead = Object.values(s.regionOps ?? {}).filter((o) => o.mode === "branch").reduce((t, o) => t + regionBranchWeeklyCost(s.date.year), 0);
  report.salaries += salaries;
  report.rent += rent;
  report.costTotal += salaries + rent + branchOverhead;
  for (const st of s.staff) {
    const div = st.role === "manager" || st.role === "booking" ? "management" : st.role === "finance" || st.role === "head" ? "corporate" : "label";
    report.divisions[div].costs += st.salary;
  }
  report.divisions.corporate.costs += rent + branchOverhead;
  if (branchOverhead > 0) report.notes.push(`\u6D77\u5916\u5206\u516C\u53F8\u6BCF\u5468\u56FA\u5B9A\u8FD0\u8425\u5F00\u9500 $${branchOverhead.toLocaleString()}\u3002`);
  const radioAd = s.radioMarket.owned.reduce((t, o) => t + o.weeklyAdIncome, 0);
  if (radioAd > 0) {
    report.radioAdRevenue += radioAd;
    report.revenueTotal += radioAd;
    report.divisions.corporate.revenue += radioAd;
  }
  const acqCatalog = effectiveAcquiredIncome(s);
  if (acqCatalog > 0) {
    report.salesRevenue += acqCatalog;
    report.revenueTotal += acqCatalog;
    report.divisions.label.revenue += acqCatalog;
    report.catalogIncome = (report.catalogIncome ?? 0) + acqCatalog;
  }
  let cashBeforeFinance = s.label.cash + (report.revenueTotal - report.costTotal);
  if (!Number.isFinite(cashBeforeFinance)) cashBeforeFinance = -250001 * scale;
  if (cashBeforeFinance < 0) {
    const interest = Math.min(Math.round(-cashBeforeFinance * 0.015), Math.round(2500 * scale));
    report.interest += interest;
    report.costTotal += interest;
    report.divisions.corporate.costs += interest;
  }
  for (const d of ["management", "label", "corporate"]) report.divisions[d].profit = report.divisions[d].revenue - report.divisions[d].costs;
  const diffRevMult = DIFFICULTY_DEFS[s.difficulty]?.revMult ?? 1;
  if (diffRevMult !== 1 && report.revenueTotal > 0) {
    const extra = report.revenueTotal * (diffRevMult - 1);
    report.revenueTotal += extra;
    report.cashEnd = cashBeforeFinance + extra - (report.costTotal - 0) + (report.costTotal - report.costTotal);
  }
  report.net = report.revenueTotal - report.costTotal;
  report.cashStart = s.label.cash;
  report.cashEnd = Number.isFinite(s.label.cash + report.net) ? s.label.cash + report.net : -999999999;
  s.label.cash = report.cashEnd;
  s.label.totalRevenue += report.revenueTotal;
  s.label.totalCosts += report.costTotal;
  s.label.peakCash = Math.max(s.label.peakCash ?? 0, s.label.cash);
  report.byRelease.sort((a, b) => b.revenue - a.revenue);
  if (report.net < 0) report.notes.push(`\u672C\u5468\u51C0\u4E8F\u635F $${Math.abs(Math.round(report.net)).toLocaleString()}${report.promotion > report.revenueTotal * 0.5 ? "\u2014\u2014\u5BA3\u4F20\u6295\u653E\u662F\u6700\u5927\u652F\u51FA\u9879" : ""}\u3002`);
  if (s.label.cash < 0) report.notes.push(`\u73B0\u91D1\u4E3A\u8D1F\uFF0C\u5DF2\u4EA7\u751F\u900F\u652F\u5229\u606F $${report.interest.toLocaleString()}\u3002\u5C3D\u5FEB\u56DE\u6B3E\u6216\u63A7\u5236\u652F\u51FA\uFF01`);
  s.finance.lastWeek = report;
  recordFinanceWeekly(s, report);
  const bankruptcyLine = -25e4 * scale;
  if (s.label.cash < bankruptcyLine && s.difficulty !== "sandbox" && !s.gameOver) {
    s.gameOver = { reason: `\u73B0\u91D1\u8DCC\u7834 $${Math.round(bankruptcyLine).toLocaleString()}\uFF0C\u503A\u4E3B\u4E0A\u95E8\uFF0C\u5531\u7247\u516C\u53F8\u5BA3\u544A\u7834\u4EA7\u3002`, year, week };
    news(s, "\u{1F480} \u516C\u53F8\u5BA3\u544A\u7834\u4EA7", "bad", s.gameOver.reason, "world", "\u{1F480}");
  }
  profMark("5_finance", __t);
  __t = profStart();
  s.worldMods = s.worldMods.filter((m) => {
    m.weeksLeft -= 1;
    return m.weeksLeft > 0;
  });
  triggerWeeklyEvents(s, rng);
  autoResolveEvents(s);
  profMark("6_events", __t);
  __t = profStart();
  refreshScoutPool(s, rng);
  if (absWeek >= s.producersRefreshAbsWeek) {
    s.producers = makeProducers(s, rng);
    s.producersRefreshAbsWeek = absWeek + 104;
  }
  if (!s.staffCandidates.length || absWeek % 26 === 0) s.staffCandidates = generateStaffCandidates(s, rng, 4);
  compactStateWeekly(s);
  if (s.news.length > 160) s.news.length = 160;
  s.bookings.offers = s.bookings.offers.filter((o) => o.expiresAbsWeek > absWeek);
  profMark("7_poolsCompact", __t);
  __t = profStart();
  const oldEra = eraForYear(year);
  s.date.absWeek = absWeek + 1;
  if (week >= 52) {
    s.date.week = 1;
    s.date.year = year + 1;
    processYearEnd(s, year, rng);
  } else {
    s.date.week = week + 1;
  }
  profMark("8_dateYearEnd", __t);
  return s;
}
function chooseAutoAssignment(s, artist, rng) {
  const bad = (artist.conditions ?? []).filter((c) => c.tone === "bad").map((c) => c.id);
  const severe = bad.some((id) => ["burnout", "depression", "addiction", "alcohol", "vocal_damage", "anxiety"].includes(id));
  const scale = dollarScale(s.date.year);
  const canVacation = s.label.cash > 2500 * scale && !artist.tourId;
  if (artist.policy === "recover") return artist.stress > 68 && canVacation ? "vacation" : "rest";
  if (severe && ["burnout", "depression", "addiction", "vocal_damage"].some((id) => bad.includes(id))) return "rest";
  if (artist.energy < 32 || artist.stress > 72) return artist.stress > 78 && canVacation ? "vacation" : "rest";
  if (artist.policy === "hit") {
    if (artist.creativity < 24) return "write";
    const hasHot = s.releases.some((r2) => r2.artistId === artist.id && r2.launched && s.date.absWeek - r2.releaseAbsWeek <= 12 && r2.heat > 22);
    if (hasHot && artist.energy > 46) return "promo";
    const st2 = effectiveStats(artist);
    return st2.stage < 62 ? "rehearse" : "write";
  }
  if (artist.creativity < 34) return "write";
  if (artist.energy < 56) return "rest";
  const st = effectiveStats(artist);
  if (st.stage < 56 || artist.kind === "band" && (artist.chemistry ?? 80) < 62) return "rehearse";
  const r = rng.next();
  return r < 0.42 ? "write" : r < 0.74 ? "rehearse" : "promo";
}
function applyAssignment(s, artist, assignment, rng) {
  const agent = agentOf(s, artist);
  const aSkill = agent && agent.enabled ? agent.skill : 0;
  const scale = dollarScale(s.date.year);
  switch (assignment) {
    case "rest":
      artist.energy = clamp(artist.energy + 7 * (artist.traits.includes("workaholic") ? 0.75 : 1) * (1 + aSkill * 0.03), 0, 100);
      artist.stress = clamp(artist.stress - 4.6 * (1 + aSkill * 0.04), 0, 100);
      artist.happiness = clamp(artist.happiness + 1.2, 0, 100);
      artist.creativity = clamp(artist.creativity + 0.8, 0, 100);
      artist.fatigue = clamp((artist.fatigue ?? 10) - 2.2, 0, 100);
      break;
    case "write":
      artist.creativity = clamp(artist.creativity + (6 + (artist.traits.includes("genius") ? 2.4 : 0) + (artist.traits.includes("nightowl") ? 1.6 : 0)) * (1 + aSkill * 0.05), 0, 100);
      artist.stress = clamp(artist.stress + 1.8, 0, 100);
      artist.energy = clamp(artist.energy - 1.8, 0, 100);
      artist.happiness = clamp(artist.happiness + (artist.prefs?.artistic && artist.prefs.artistic > 60 ? 0.9 : 0.3), 0, 100);
      if (hasCondition(artist, "writer_block") || (artist.conditions ?? []).some((c) => c.id === "writer_block")) {
        if (rng.chance(0.2 + aSkill * 0.04)) {
          removeCondition(artist, "writer_block");
          news(s, `\u270F\uFE0F ${artist.name} \u6253\u7834\u4E86\u521B\u4F5C\u74F6\u9888`, "good", "\u5728\u8FDE\u7EED\u51E0\u5468\u7684\u95ED\u5173\u5199\u4F5C\u540E\uFF0CTA \u7EC8\u4E8E\u5199\u51FA\u4E86\u8BA9\u81EA\u5DF1\u6EE1\u610F\u7684\u65B0\u6B4C\u3002", "player", "\u270F\uFE0F");
        }
      }
      break;
    case "rehearse":
      artist.energy = clamp(artist.energy - 2.8, 0, 100);
      artist.stress = clamp(artist.stress + 1.2, 0, 100);
      artist.happiness = clamp(artist.happiness + 0.6, 0, 100);
      if (artist.kind === "band") artist.chemistry = clamp((artist.chemistry ?? 80) + 0.7, 20, 99);
      if (artist.stats.stage < 92 && rng.chance(clamp(0.03 + (artist.growth ?? 30) / 1100 + aSkill * 0.01, 0.02, 0.16))) {
        artist.stats.stage = clamp(artist.stats.stage + 1, 5, 97);
        if (artist.members.length > 1) {
          const m = rng.pick(artist.members);
          m.stats.stage = clamp(m.stats.stage + 1, 5, 98);
        }
      }
      break;
    case "promo": {
      artist.energy = clamp(artist.energy - 3, 0, 100);
      artist.stress = clamp(artist.stress + 1.8, 0, 100);
      artist.happiness = clamp(artist.happiness + ((artist.prefs?.mediaShy ?? 40) > 62 ? -0.8 : 0.5), 0, 100);
      addFans(artist, 1.0016, 0, 2e-4);
      artist.fame = clamp(artist.fame + 0.035, 0, 100);
      artist.publicRep = clamp((artist.publicRep ?? 55) + 0.06, 0, 100);
      const active = s.releases.find((r) => r.artistId === artist.id && r.launched && s.date.absWeek - r.releaseAbsWeek <= 16 && r.heat > 8);
      if (active) {
        active.heat = clamp(active.heat + 0.9, 0, 100);
        active.radioMomentum = clamp(active.radioMomentum + 8e-3, 0, 1.25);
      }
      break;
    }
    case "vacation": {
      const cost = Math.round(520 * scale);
      if (s.label.cash > cost * 2) {
        s.label.cash -= cost;
        s.label.totalCosts += cost;
        artist.energy = clamp(artist.energy + 13, 0, 100);
        artist.stress = clamp(artist.stress - 11, 0, 100);
        artist.happiness = clamp(artist.happiness + 8, 0, 100);
        artist.creativity = clamp(artist.creativity + 4, 0, 100);
        for (const id of ["burnout", "insomnia", "writer_block", "anxiety"]) if (hasCondition(artist, id)) removeCondition(artist, id);
        if (rng.chance(0.35)) artist.conditions = (artist.conditions ?? []).filter((c) => c.id !== "inspired");
        artist.fatigue = clamp((artist.fatigue ?? 10) - 10, 0, 100);
      } else {
        artist.energy = clamp(artist.energy + 6, 0, 100);
        artist.stress = clamp(artist.stress - 4, 0, 100);
      }
      break;
    }
  }
}
function driftReputationAndFans(s, artist, rng) {
  artist.buzz = clamp((artist.buzz ?? 25) * 0.86 + (rng.chance(0.04) ? 1.5 : 0), 0, 100);
  artist.publicRep = clamp((artist.publicRep ?? 55) + (52 - (artist.publicRep ?? 55)) * 4e-3, 0, 100);
  artist.fandomRep = clamp((artist.fandomRep ?? 55) + (55 - (artist.fandomRep ?? 55)) * 3e-3, 0, 100);
  const pub = artist.publicRep ?? 55;
  if (pub > 64 && artist.fame > 16) {
    addFans(artist, 1 + (pub - 62) / 100 * 19e-4, 0, 4e-4);
  } else if (pub < 34 && artist.fame > 8) {
    addFans(artist, 1 - (35 - pub) / 100 * 42e-4, 0, 0);
  } else {
    addFans(artist, 1, 0, 4e-4);
  }
  const buzzNow = artist.buzz ?? 25;
  const recentLaunch = s.releases.filter((r) => r.artistId === artist.id && r.launched && s.date.absWeek - r.releaseAbsWeek <= 8).length;
  const heavyExposure = s.releases.some((r) => r.artistId === artist.id && r.launched && s.date.absWeek - r.releaseAbsWeek <= 6 && Object.values(r.campaign.levels).filter((v) => (v ?? 0) >= 2).length >= 3);
  let fatigueUp = 0;
  if (buzzNow > 50) fatigueUp += (buzzNow - 45) / 100 * 0.75;
  if (recentLaunch > 0) fatigueUp += 0.55 * Math.min(3, recentLaunch);
  if (heavyExposure) fatigueUp += 0.45;
  if (artist.policy === "recover") artist.fatigue = clamp((artist.fatigue ?? 10) - 3.4, 0, 100);
  else artist.fatigue = clamp((artist.fatigue ?? 10) + fatigueUp - 1.35, 0, 100);
  if ((artist.fatigue ?? 0) > 68) {
    artist.publicRep = clamp((artist.publicRep ?? 55) - 0.22, 0, 100);
    if (rng.chance(0.04)) news(s, `\u{1F62E}\u200D\u{1F4A8} \u201C\u600E\u4E48\u54EA\u90FD\u662F ${artist.name}\uFF1F\u201D\u2014\u2014\u8FC7\u5EA6\u66DD\u5149\u5F15\u53D1\u516C\u4F17\u75B2\u52B3`, "info", `${artist.name} \u8FD1\u671F\u66DD\u5149\u8FC7\u4E8E\u5BC6\u96C6\uFF0C\u793E\u4EA4\u5A92\u4F53\u4E0A\u5F00\u59CB\u51FA\u73B0\u201C\u5BA1\u7F8E\u75B2\u52B3\u201D\u201C\u770B\u817B\u4E86\u201D\u7684\u58F0\u97F3\u3002\u516C\u4F17\u75B2\u52B3\u5EA6\u5DF2\u8FBE ${Math.round(artist.fatigue ?? 0)}\uFF0C\u5EFA\u8BAE\u51CF\u5C11\u6295\u653E\u4E0E\u901A\u544A\u3001\u8BA9 TA \u4F4E\u8C03\u4F11\u6574\u4E00\u9635\u3002`, "player", "\u{1F62E}\u200D\u{1F4A8}");
  }
  artist.loyalty = clamp(artist.loyalty + (52 - artist.loyalty) * 15e-4, 0, 100);
  if (artist.happiness < 25) artist.stress = clamp(artist.stress + 1.2, 0, 100);
  if (artist.happiness > 80) artist.stress = clamp(artist.stress - 0.8, 0, 100);
  artist.energy = clamp(artist.energy, 0, 100);
}
function growArtistWeekly(s, artist, rng) {
  if (artist.age > 36) {
    if (artist.age >= 40 && rng.chance(0.025 + (artist.age - 40) * 4e-3)) {
      const keys = ["vocal", "writing", "stage", "charm"];
      const k = rng.pick(keys);
      if (artist.stats[k] > 40) artist.stats[k] -= 1;
    }
    return;
  }
  const p = clamp((artist.growth ?? 30) / 100 * 0.06 * (artist.traits.includes("prodigy") ? 1.4 : 1), 4e-3, 0.07);
  if (rng.chance(p)) {
    const keys = ["vocal", "writing", "stage", "charm"];
    const k = rng.pick(keys);
    if (artist.stats[k] < 94) {
      artist.stats[k] += 1;
      artist.growth = Math.max(5, (artist.growth ?? 30) - 0.8);
      if (artist.members.length > 1) {
        const m = rng.pick(artist.members);
        m.stats[k] = clamp(m.stats[k] + 1, 5, 98);
      }
    }
  }
}
function studioNote(artist, project, energy, rng) {
  const low = energy < 32;
  const pool = low ? [`${artist.name} \u72B6\u6001\u4E0D\u4F73\uFF0C\u5F55\u4E86\u4E24\u904D\u5C31\u558A\u505C\uFF0C\u5236\u4F5C\u4EBA\u5EFA\u8BAE\u5148\u4F11\u606F\u4E00\u5929\u3002`, `\u68DA\u91CC\u7684\u6C14\u6C1B\u6709\u70B9\u6C89\u95F7\uFF0C\u5927\u5BB6\u90FD\u80FD\u770B\u51FA ${artist.name} \u5F88\u75B2\u60EB\u3002`] : [
    `\u4ECA\u5929\u5F55\u4E86\u300A${project.title}\u300B\u7684\u5668\u4E50\u90E8\u5206\uFF0C${rng.pick(["\u9F13\u624B\u4E00\u6761\u8FC7", "\u8D1D\u65AF\u7EBF\u683C\u5916\u5E26\u611F", "\u5F26\u4E50\u94FA\u5E95\u8BA9\u4EBA\u8D77\u9E21\u76AE\u7599\u7629", "\u5409\u4ED6 riff \u5F55\u4E86\u4E03\u904D\u624D\u6EE1\u610F"])}\u3002`,
    `\u5236\u4F5C\u4EBA\u62C9\u7740 ${artist.name} \u53CD\u590D\u6253\u78E8\u67D0\u4E00\u6BB5\u548C\u58F0\uFF0C\u76F4\u5230\u6DF1\u591C\u624D\u6536\u5DE5\u3002`,
    `${artist.name} \u7A81\u7136\u6709\u4E86\u65B0\u60F3\u6CD5\uFF0C\u5F53\u573A\u6539\u4E86\u7B2C\u4E8C\u6BB5\u7684\u7F16\u66F2\uFF0C\u6548\u679C\u51FA\u5947\u5730\u597D\u3002`,
    `\u5F55\u97F3\u68DA\u91CC\u70B9\u4E86\u5916\u5356\uFF0C\u56E2\u961F\u8FB9\u5403\u8FB9\u804A\u526F\u6B4C\u7684\u65CB\u5F8B\uFF0C${rng.pick(["\u6700\u540E\u5B9A\u4E0B\u4E86\u4E00\u4E2A\u66F4\u6293\u8033\u7684\u7248\u672C", "\u5927\u5BB6\u4E00\u81F4\u89C9\u5F97\u73B0\u5728\u8FD9\u7248\u6700\u5BF9\u5473"])}\u3002`,
    `${artist.name} \u5728\u4F11\u606F\u5BA4\u54FC\u4E86\u4E00\u6BB5\u6CA1\u5199\u5B8C\u7684\u65CB\u5F8B\uFF0C\u88AB\u5236\u4F5C\u4EBA\u5077\u5077\u5F55\u4E86\u4E0B\u6765\u3002`
  ];
  return rng.pick(pool);
}
function completeReinventionPreparing(s, artist, rng) {
  const rv = artist.reinvention;
  if (!rv || rv.phase !== "preparing") return;
  const oldGenre = artist.genre;
  artist.formerGenres = [.../* @__PURE__ */ new Set([...artist.formerGenres ?? [], oldGenre])];
  if (artist.secondaryGenre && artist.secondaryGenre !== rv.targetGenre) {
  }
  artist.secondaryGenre = oldGenre;
  artist.genre = rv.targetGenre;
  artist.affinity[rv.targetGenre] = Math.max(artist.affinity[rv.targetGenre] ?? 0, rng.int(88, 95));
  artist.affinity[oldGenre] = Math.max(artist.affinity[oldGenre] ?? 0, 80);
  rv.phase = "awaiting_release";
  rv.weeksLeft = 0;
  rv.baselineReleaseCount = s.releases.filter((r) => r.artistId === artist.id && r.launched).length;
  addFans(artist, 0.95, -0.05, 0);
  artist.publicRep = clamp((artist.publicRep ?? 55) + 1, 0, 100);
  artist.buzz = clamp((artist.buzz ?? 25) + 14, 0, 100);
  artist.happiness = clamp(artist.happiness + 4, 0, 100);
  artist.stress = clamp(artist.stress - 3, 0, 100);
  let personaNote = "";
  if (rv.targetPersona) {
    applyPersonaToArtist(artist, rv.targetPersona, s.date.absWeek);
    personaNote = ` \u5916\u5F62\u4EBA\u8BBE\u540C\u6B65\u5207\u6362\u4E3A\u300C${personaName(rv.targetPersona)}\u300D\uFF08Before \u2192 After \u5B8C\u6574\u843D\u5730\uFF09\u3002`;
    news(s, `\u2728 ${artist.name} \u8F6C\u578B\u9020\u578B\u63ED\u6653\uFF1A\u4EBA\u8BBE\u5207\u6362\u4E3A\u300C${personaName(rv.targetPersona)}\u300D`, "info", `Before\uFF1A\u300C${personaName(artist.prevPersona)}\u300D\xD7 ${GENRE_MAP[oldGenre].name} \u2192 After\uFF1A\u300C${personaName(rv.targetPersona)}\u300D\xD7 ${GENRE_MAP[rv.targetGenre].name}\uFF1B\u9020\u578B\u3001\u66F2\u98CE\u4E00\u5E76\u7115\u65B0\uFF0C\u8BDD\u9898\u4E0E\u8DEF\u4EBA\u76D8\u770B\u6DA8\u3002`, "player", "\u2728");
  }
  news(s, `\u{1F98B} ${artist.name} \u4EE5\u5168\u65B0\u5F62\u8C61\u56DE\u5F52\uFF1A\u8F6C\u578B\u4E3A${GENRE_MAP[rv.targetGenre].name}\uFF01`, "good", `${artist.name} \u5B8C\u6210\u4E86\u300C${rv.archetype}\u300D\u8F6C\u578B\u4F01\u5212\uFF0C\u4ECE${GENRE_MAP[oldGenre].name}\u8F6C\u5411${GENRE_MAP[rv.targetGenre].name}\u3002\u65B0\u98CE\u683C\u9996\u5F20\u4F5C\u54C1\u82E5\u80FD\u5728\u699C\u5355\u6253\u5165 Top 20\uFF0C\u8F6C\u578B\u5373\u544A\u6210\u529F\uFF1B\u5982\u679C\u9047\u51B7\uFF0C\u53EF\u80FD\u9677\u5165\u9635\u75DB\u3002\u773C\u4E0B\u90E8\u5206\u8001\u7C89\u8FD8\u5728\u89C2\u671B\u3002${personaNote}`, "player", "\u{1F98B}");
}
function postChartReinventionCheck(s) {
  for (const artist of s.artists) {
    const rv = artist.reinvention;
    if (!rv || rv.phase !== "awaiting_release") continue;
    if (rv.successReleaseId) continue;
    const launched = s.releases.filter((r) => r.artistId === artist.id && r.launched && !r.editionType && r.releaseAbsWeek >= rv.startedAbsWeek && r.genre === rv.targetGenre).sort((a, b) => a.releaseAbsWeek - b.releaseAbsWeek);
    if (!launched.length) {
      if (s.date.absWeek - rv.startedAbsWeek > 90) {
        rv.phase = "backlash";
        news(s, `\u{1F98B} ${artist.name} \u7684\u8F6C\u578B\u8FDF\u8FDF\u6CA1\u6709\u4E0B\u6587`, "bad", "\u8F6C\u578B\u4F01\u5212\u5B8C\u6210\u540E\u592A\u4E45\u6CA1\u6709\u63A8\u51FA\u65B0\u4F5C\uFF0C\u8BDD\u9898\u5EA6\u6D88\u8017\u6B86\u5C3D\uFF0C\u7C89\u4E1D\u5F00\u59CB\u6D41\u5931\u3002", "player", "\u{1F98B}");
        addFans(artist, 0.94, -0.05, 0);
      }
      continue;
    }
    const first = launched[0];
    const pos = first.kind === "single" ? first.peakSingle : first.peakAlbum;
    if (pos != null && pos <= 20) {
      checkReinventionOnRelease(s, artist, first, pos);
      continue;
    }
    const age = s.date.absWeek - first.releaseAbsWeek;
    const bestPos = pos ?? 999;
    if (age >= 14 && bestPos > 40) {
      rv.phase = "backlash";
      addFans(artist, 0.92, -0.08, 0);
      artist.fandomRep = clamp((artist.fandomRep ?? 55) - 4, 0, 100);
      artist.publicRep = clamp((artist.publicRep ?? 55) - 2, 0, 100);
      artist.happiness = clamp(artist.happiness - 10, 0, 100);
      artist.stress = clamp(artist.stress + 8, 0, 100);
      artist.buzz = clamp((artist.buzz ?? 25) - 8, 0, 100);
      news(s, `\u{1F61E} ${artist.name} \u8F6C\u578B\u9047\u51B7\uFF1A\u9996\u5F20\u8F6C\u578B\u4F5C\u54C1\u6700\u9AD8\u4EC5\u7B2C ${bestPos > 100 ? "\u699C\u5916" : bestPos} \u540D`, "bad", `\u300C${rv.archetype}\u300D\u8F6C\u578B\u540E\u7684\u9996\u5F20\u4F5C\u54C1\u6CA1\u80FD\u6253\u52A8\u5E02\u573A\uFF0C\u90E8\u5206\u8001\u7C89\u8868\u793A\u201C\u6000\u5FF5\u4EE5\u524D\u7684 TA\u201D\uFF0C\u6B7B\u5FE0\u7C89\u6D41\u5931\u3001\u538B\u529B\u4E0A\u5347\u3002\u6216\u8BB8\u9700\u8981\u91CD\u65B0\u601D\u8003\u65B9\u5411\u3002`, "player", "\u{1F98B}");
    }
  }
}
function refreshScoutPool(s, rng) {
  const absWeek = s.date.absWeek;
  s.scoutPool = s.scoutPool.filter((c) => c.expiresAbsWeek > absWeek);
  let guard = 0;
  while (s.scoutPool.length < 5 && guard++ < 8) {
    s.scoutPool.push(generateScoutCandidate(s, rng, { labelFame: s.label.fame }));
  }
}
function processYearEnd(s, finishedYear, rng) {
  archiveRegionYear(s, finishedYear);
  const { archive, summary } = buildYearArchive(s, finishedYear, rng);
  s.charts.years[String(finishedYear)] = archive;
  archiveUSYear(s, finishedYear);
  archiveCriticsYear(s, finishedYear);
  applyAwardEffects(s, archive.awards.shows);
  s.summaries.push(summary);
  if (s.summaries.length > 80) s.summaries.shift();
  if (finishedYear % 10 === 9) {
    const start = finishedYear - 9;
    s.charts.decades[String(start)] = buildDecadeArchive(s, start);
    s.accumulators.decadeSingles = {};
    s.accumulators.decadeAlbums = {};
    s.accumulators.decade = finishedYear + 1;
    const top = s.charts.decades[String(start)].singles[0];
    if (top) news(s, `\u{1F3C6} ${start} \u5E74\u4EE3\u5341\u5E74\u699C\u51FA\u7089\uFF1A\u300A${top.title}\u300B\uFF08${top.artist}\uFF09\u767B\u9876\u5341\u5E74\u5355\u66F2\u699C`, "chart", `\u8DE8\u8D8A\u5341\u5E74\u7684\u7ADE\u4E89\u843D\u4E0B\u5E37\u5E55\uFF0C${top.labelName} \u7684\u300A${top.title}\u300B\u6210\u4E3A ${start} \u5E74\u4EE3\u7EFC\u5408\u6210\u7EE9\u6700\u9AD8\u7684\u5355\u66F2\u3002\u5B8C\u6574\u699C\u5355\u8BF7\u524D\u5F80\u300C\u699C\u5355 \u2192 \u5341\u5E74\u699C\u300D\u67E5\u770B\u3002`, "chart", "\u{1F4DC}");
  }
  const newYear = finishedYear + 1;
  s.accumulators.year = newYear;
  s.accumulators.singles = {};
  s.accumulators.albums = {};
  const soY = summary.yearEndSingle;
  const aoY = summary.yearEndAlbum;
  news(
    s,
    `\u{1F4C5} ${finishedYear} \u5E74\u5EA6\u603B\u7ED3\uFF1A${summary.headline}`,
    "chart",
    `${soY ? `\u5E74\u5EA6\u51A0\u519B\u5355\u66F2\uFF1A${soY.artist}\u300A${soY.title}\u300B\uFF1B` : ""}${aoY ? `\u5E74\u5EA6\u51A0\u519B\u4E13\u8F91\uFF1A${aoY.artist}\u300A${aoY.title}\u300B\u3002` : ""} \u4F60\u7684\u5382\u724C\u5168\u5E74\u5171\u6709 ${summary.playerSinglesOnYearEnd} \u9996\u5355\u66F2\u3001${summary.playerAlbumsOnYearEnd} \u5F20\u4E13\u8F91\u8FDB\u5165\u5E74\u699C\uFF1B${summary.playerAwardsWon.length ? `\u65A9\u83B7 ${summary.playerAwardsWon.length} \u9879\u5E74\u5EA6\u5927\u5956\uFF1A${summary.playerAwardsWon.slice(0, 4).join("\u3001")}${summary.playerAwardsWon.length > 4 ? " \u7B49" : ""}\u3002` : "\u672C\u5E74\u5EA6\u672A\u83B7\u5927\u5956\uFF0C\u660E\u5E74\u518D\u6218\u3002"}`,
    "chart",
    "\u{1F4C5}"
  );
  const ageAll = [...s.artists, ...s.alumni];
  for (const a of ageAll) {
    a.age += 1;
  }
  for (const st of [...s.staff]) {
    st.salary = Math.round(st.salary * 1.015 / 10) * 10;
  }
  const ratio = dollarScale(newYear) / dollarScale(finishedYear);
  s.automation.weeklyPromoBudget = Math.round(s.automation.weeklyPromoBudget * ratio / 500) * 500;
  s.automation.autoProduceBudget = Math.round((s.automation.autoProduceBudget ?? 6e4 * dollarScale(finishedYear)) * ratio / 1e3) * 1e3;
  s.automation.bookingMinWeeklyFee = Math.round(s.automation.bookingMinWeeklyFee * ratio / 100) * 100;
  const newEra = eraForYear(newYear);
  const oldEra = eraForYear(finishedYear);
  if (newEra.id !== oldEra.id) {
    s.eraTransitionPending = newEra.id;
    news(s, `\u{1F3AC} \u65F6\u4EE3\u53D8\u4E86\uFF1A\u8FDB\u5165\u300C${newEra.name}\u300D`, "era", `${newEra.tagline}\u2014\u2014${newEra.desc}`, "world", "\u{1F3AC}");
  }
  const ruleNews = {
    1977: "\u672C\u5E74\u4EE3\u8D77\u5386\u53F2\u603B\u699C\u7CFB\u6570\u8FDB\u5165 1.6\u20131.7 \u533A\u95F4\uFF1B\u70B9\u5531\u673A\u8BA1\u5206\u5DF2\u5F7B\u5E95\u9000\u51FA\u3002",
    1991: "SoundScan \u6761\u5F62\u7801\u5B9E\u9500\u7EDF\u8BA1\u5168\u9762\u542F\u7528\uFF08\u57FA\u51C6 1.0 \u5E74\u4EE3\u5F00\u542F\uFF09\uFF1B\u4E13\u8F91\u699C\u6309\u771F\u5B9E\u9500\u91CF\u6392\u540D\u3002",
    1999: "Hot 100 \u8FDB\u5165\u7535\u53F0\u7EDF\u6CBB\u65F6\u4EE3\uFF1A\u65E0\u5546\u4E1A\u5355\u66F2\u7684\u7535\u53F0\u70ED\u6B4C\u4E5F\u53EF\u8FDB\u699C\uFF0C\u7535\u53F0\u6743\u91CD\u5347\u81F3\u7EA6\u56DB\u5206\u4E4B\u4E09\u3002",
    2005: "\u6570\u5B57\u4E0B\u8F7D\u9500\u91CF\u9996\u6B21\u8BA1\u5165 Hot 100\uFF0C\u4E0E\u7535\u53F0\u5206\u5EAD\u6297\u793C\uFF1B\u5F69\u94C3\u6536\u5165\u6210\u4E3A\u5355\u66F2\u65B0\u8D22\u6E90\u3002",
    2013: "\u6D41\u5A92\u4F53\u9996\u6B21\u8BA1\u5165 Hot 100\uFF08YouTube \u89C6\u9891\u4E0E\u97F3\u9891\u540C\u6743\uFF09\uFF1B\u5386\u53F2\u603B\u699C\u7CFB\u6570\u4ECE 0.9 \u8D77\u9010\u5E74\u4E0B\u8C03\u3002",
    2014: "Billboard 200 \u6539\u5236\uFF1A\u4E13\u8F91\u699C\u91C7\u7528\u6D88\u8D39\u91CF\uFF08\u7EAF\u9500 + TEA 10:1 + SEA 1500 \u6B21\u70B9\u64AD\u97F3\u9891\u6D41 = 1 \u5F20\uFF0C\u89C6\u9891/\u88AB\u52A8\u64AD\u653E\u4E0D\u8BA1\uFF09\u3002",
    2018: "Hot 100 \u5206\u6863\u8BA1\u6743\uFF1A\u4ED8\u8D39\u6D41 1.0 / \u5E7F\u544A\u6D41 2/3 / \u7A0B\u5E8F\u5316\u88AB\u52A8\u6D41 1/2\uFF1BBillboard 200 \u6539\u4E3A\u4ED8\u8D39\u97F3\u9891 1250\u3001\u5E7F\u544A\u97F3\u9891 3750 = 1 \u5F20\uFF08\u89C6\u9891\u4E0E\u88AB\u52A8\u64AD\u653E\u4E0D\u8BA1\uFF09\u3002",
    2020: "\u5386\u53F2\u603B\u699C\u7CFB\u6570\u8FDB\u5165 0.75 \u2192 0.5 \u7684\u9010\u5E74\u4E0B\u8C03\u901A\u9053\uFF08\u63A8\u6D4B\u503C\uFF09\uFF1B\u75AB\u60C5\u51B2\u51FB\u7EBF\u4E0B\u6F14\u51FA\u3002",
    2024: "\u5B98\u65B9\u97F3\u4E50\u89C6\u9891\u6D41\u6B63\u5F0F\u8BA1\u5165 Billboard 200 \u7684 SEA \u6298\u7B97\uFF08\u4ED8\u8D39 1250 / \u5E7F\u544A\u652F\u6301\u4E0E\u89C6\u9891 3750 = 1 \u5F20\uFF09\u3002",
    2026: "2026 \u65B0\u89C4\uFF1A\u5355\u66F2\u699C\u6298\u7B97\u2014\u2014\u9500\u91CF 1:1\u3001\u7535\u53F0 700 \u4EBA\u6B21 = 1 \u5355\u4F4D\u3001\u4ED8\u8D39\u6D41 100 \u6B21 = 1 \u5355\u4F4D\u3001\u5E7F\u544A\u6D41 250 \u6B21 = 1 \u5355\u4F4D\u3001\u88AB\u52A8\u6D41 400 \u6B21 = 1 \u5355\u4F4D\u3001\u89C6\u9891\u6309\u5E7F\u544A\u6863 250 \u6B21 = 1 \u5355\u4F4D\uFF1B\u4E13\u8F91 SEA\uFF1A\u4ED8\u8D39 1000 \u6B21 / \u5E7F\u544A\u652F\u6301 2500 \u6B21 = 1 \u5F20\u3002"
  };
  if (ruleNews[newYear]) news(s, `\u{1F4CA} ${newYear} \u5E74\u699C\u5355\u4E0E\u6298\u7B97\u89C4\u5219\u66F4\u65B0`, "era", ruleNews[newYear], "world", "\u{1F4CA}");
}

// src/game/actions.ts
init_rng();
init_eras();
init_genres();
init_content();
init_artists();
init_conditions();
init_projects();
init_releases();

// src/game/stunts.ts
init_rng();
init_eras();
init_artists();
init_releases();
var STUNTS = [
  // ---------------- 大档 ----------------
  {
    id: "grammy_campaign",
    tier: "large",
    name: "\u683C\u83B1\u7F8E\u63D0\u540D\u516C\u5173",
    icon: "\u{1F3C6}",
    costBase: 42e3,
    from: 1959,
    to: 2060,
    minFame: 22,
    cooldown: 40,
    gaffeRisk: 0,
    target: ["single", "album"],
    desc: "\u96C7\u4F63\u9876\u7EA7\u6E38\u8BF4\u56E2\u961F\u4E3A\u4F5C\u54C1\u4E3E\u529E\u8BD5\u542C\u4F1A\u3001\u5BB4\u8BF7\u5B66\u9662\u8BC4\u59D4\u5E76\u6295\u653E\u884C\u4E1A\u5E7F\u544A\uFF1A\u5F53\u5E74\u683C\u83B1\u7F8E\u5B66\u9662\u8BC4\u5206\uFF08\u5A92\u4F53\u53E3\u7891\uFF09\u52A0\u6210 +6\uFF0C\u4F5C\u54C1\u70ED\u5EA6\u4E0E\u516C\u4F17\u53E3\u7891\u5C0F\u5E45\u63D0\u5347\u3002\u53EA\u5BF9\u4ECA\u5E74\u53D1\u884C\u7684\u4F5C\u54C1\u6709\u6548\u3002"
  },
  {
    id: "vma_moment",
    tier: "large",
    name: "VMA \u540D\u573A\u9762\u821E\u53F0",
    icon: "\u{1F3A4}",
    costBase: 68e3,
    from: 1984,
    to: 2060,
    minFame: 32,
    cooldown: 26,
    gaffeRisk: 0.12,
    target: ["single", "album"],
    desc: "\u4E89\u53D6\u5230 VMA \u9881\u5956\u793C\u7684\u5F00\u573A/\u538B\u8F74\u8868\u6F14\u65F6\u6BB5\uFF0C\u8BBE\u8BA1\u4E00\u4E2A\u6CE8\u5B9A\u88AB\u53CD\u590D\u56DE\u653E\u7684\u821E\u53F0\uFF1A\u70ED\u5EA6 +18\u3001\u6D41\u5A92\u4F53\u672A\u6765 3 \u5468 \xD71.4\u3001\u8BDD\u9898\u5EA6 +26\u3001\u7535\u53F0 momentum +0.1\u3002\u4F46\u76F4\u64AD\u821E\u53F0\u6709\u7EA6 12% \u6982\u7387\u5F04\u5DE7\u6210\u62D9\u53D8\u6210\u5C34\u5C2C\u540D\u573A\u9762\uFF08\u6389\u53E3\u7891\u3001\u6DA8\u9ED1\u7EA2\u8BDD\u9898\uFF09\u3002"
  },
  {
    id: "superbowl",
    tier: "large",
    name: "\u8D85\u7EA7\u7897\u4E2D\u573A\u79C0",
    icon: "\u{1F3C8}",
    costBase: 28e4,
    from: 1993,
    to: 2060,
    minFame: 66,
    cooldown: 156,
    gaffeRisk: 0.1,
    target: ["single", "album"],
    desc: "\u5168\u7F8E\u6536\u89C6\u6700\u9AD8\u7684 12 \u5206\u949F\u821E\u53F0\uFF1A\u70ED\u5EA6 +35\u3001\u6D41\u5A92\u4F53\u672A\u6765 4 \u5468 \xD71.65\u3001\u9500\u91CF \xD71.3\uFF082 \u5468\uFF09\u3001\u8BDD\u9898\u5EA6 +45\u3001\u516C\u4F17\u53E3\u7891 +6\u3001\u6B7B\u5FE0\u7C89\u5927\u6DA8\u3002\u5236\u4F5C\u8D39\u60CA\u4EBA\uFF1B\u4E5F\u6709\u7EA6 10% \u6982\u7387\u51FA\u73B0\u4E89\u8BAE\u77AC\u95F4\uFF08\u6389\u53E3\u7891\u3001\u9ED1\u7EA2\u8BDD\u9898\u7206\u70B8\uFF09\u3002"
  },
  // ---------------- 中档 ----------------
  {
    id: "morning_show",
    tier: "medium",
    name: "\u5168\u56FD\u6668\u95F4\u65B0\u95FB\u8868\u6F14",
    icon: "\u2600\uFE0F",
    costBase: 21e3,
    from: 1975,
    to: 2060,
    minFame: 12,
    cooldown: 8,
    gaffeRisk: 0.16,
    target: ["single", "album"],
    desc: "\u50CF\u201C\u65E9\u5B89\u7F8E\u56FD\u201D\u90A3\u6837\u7684\u5168\u56FD\u6668\u95F4\u76F4\u64AD\u8282\u76EE\u73B0\u573A\u6F14\u5531\uFF1A\u70ED\u5EA6 +10\u3001\u7535\u53F0 momentum +0.12\u3001\u672C\u5468\u9500\u91CF \xD71.15\u3001\u516C\u4F17\u53E3\u7891 +2\uFF08\u5BB6\u5EAD\u89C2\u4F17\u597D\u611F\uFF09\u3002\u76F4\u64AD\u8BBF\u8C08\u6709\u7FFB\u8F66\u98CE\u9669\uFF08\u53D6\u51B3\u4E8E\u827A\u4EBA\u662F\u5426\u53E3\u65E0\u906E\u62E6\uFF09\u3002"
  },
  {
    id: "late_night",
    tier: "medium",
    name: "\u6DF1\u591C\u79C0\u6253\u6B4C",
    icon: "\u{1F319}",
    costBase: 16e3,
    from: 1962,
    to: 2060,
    minFame: 8,
    cooldown: 6,
    gaffeRisk: 0.12,
    target: ["single", "album"],
    desc: "\u767B\u4E0A\u5168\u56FD\u6DF1\u591C\u8131\u53E3\u79C0\u505A\u73B0\u573A\u8868\u6F14\uFF1A\u70ED\u5EA6 +12\u3001\u7535\u53F0 momentum +0.14\u3001\u672C\u5468\u9500\u91CF \xD71.15\u3001\u8BDD\u9898\u5EA6 +7\u3002\u9002\u5408\u5728\u53D1\u884C\u671F\u96C6\u4E2D\u66DD\u5149\u3002"
  },
  {
    id: "variety_hit",
    tier: "medium",
    name: "\u70ED\u95E8\u7EFC\u827A / \u771F\u4EBA\u79C0",
    icon: "\u{1F4FA}",
    costBase: 19e3,
    from: 1990,
    to: 2060,
    minFame: 10,
    cooldown: 8,
    gaffeRisk: 0.34,
    target: ["single", "album"],
    desc: "\u53C2\u52A0\u5F53\u5B63\u6700\u706B\u7684\u7EFC\u827A\u6216\u771F\u4EBA\u79C0\uFF1A\u8BDD\u9898\u5EA6 +15\u3001\u70ED\u5EA6 +8\u3001\u7C89\u4E1D +2%\u3001\u516C\u4F17\u53E3\u7891 +1\u3002\u4F46\u7EFC\u827A\u955C\u5934\u4F1A\u653E\u5927\u6027\u683C\u7F3A\u9677\uFF0C\u7FFB\u8F66\u6982\u7387\u660E\u663E\u66F4\u9AD8\uFF08\u53E3\u65E0\u906E\u62E6\u578B\u827A\u4EBA\u614E\u7528\uFF09\u3002"
  },
  {
    id: "festival_headline",
    tier: "medium",
    name: "\u5927\u578B\u97F3\u4E50\u8282\u538B\u8F74",
    icon: "\u{1F3AA}",
    costBase: 25e3,
    from: 1970,
    to: 2060,
    minFame: 20,
    cooldown: 12,
    gaffeRisk: 0,
    target: ["single", "album"],
    desc: "\u5728\u79D1\u5207\u62C9\u5F0F\u5927\u578B\u97F3\u4E50\u8282\u538B\u8F74\u767B\u53F0\uFF1A\u70ED\u5EA6 +10\u3001\u672C\u5468\u9500\u91CF \xD71.1\u3001\u7C89\u4E1D +3%\u3001\u7C89\u5708\u53E3\u7891 +2\u3001\u8BDD\u9898\u5EA6 +10\uFF0C\u73B0\u573A\u4E50\u8FF7\u6700\u5BB9\u6613\u8F6C\u5316\u4E3A\u6B7B\u5FE0\u3002"
  },
  // ---------------- 小档 ----------------
  {
    id: "mall_signing",
    tier: "small",
    name: "\u5546\u573A\u7B7E\u552E\u4F1A",
    icon: "\u{1F6CD}\uFE0F",
    costBase: 3800,
    from: 1950,
    to: 2060,
    minFame: 1,
    cooldown: 4,
    gaffeRisk: 0,
    target: ["single", "album"],
    desc: "\u5728\u5927\u578B\u5546\u573A\u4E2D\u5EAD\u529E\u7B7E\u552E\u4E0E\u63E1\u624B\u4F1A\uFF1A\u6210\u672C\u4F4E\uFF0C\u7C89\u5708\u53E3\u7891 +1.5\u3001\u672C\u5468\u9500\u91CF \xD71.06\u3001\u7C89\u4E1D\u5C0F\u5E45\u589E\u957F\u2014\u2014\u6B7B\u5FE0\u5C31\u662F\u8FD9\u6837\u4E00\u6B21\u6B21\u63E1\u624B\u6512\u51FA\u6765\u7684\u3002"
  },
  {
    id: "radio_roadshow",
    tier: "small",
    name: "\u5730\u65B9\u7535\u53F0\u626B\u697C",
    icon: "\u{1F4FB}",
    costBase: 2600,
    from: 1950,
    to: 2060,
    minFame: 1,
    cooldown: 3,
    gaffeRisk: 0,
    target: ["single", "album"],
    desc: "\u5E26\u7740\u827A\u4EBA\u4E00\u5929\u8FDE\u8DD1\u4E94\u5BB6\u5730\u65B9\u7535\u53F0\u505A\u76F4\u64AD\u4E0E\u70B9\u6B4C\u4E92\u52A8\uFF1A\u7535\u53F0 momentum +0.09\u3001\u70ED\u5EA6 +4\u3001\u516C\u4F17\u53E3\u7891 +0.5\u3001\u8BDD\u9898\u5EA6 +3\u3002\u4FBF\u5B9C\u5927\u7897\u7684\u7535\u53F0\u5173\u7CFB\u7EF4\u62A4\u3002"
  },
  {
    id: "college_tour",
    tier: "small",
    name: "\u5927\u5B66\u57CE\u6821\u56ED\u884C",
    icon: "\u{1F393}",
    costBase: 5200,
    from: 1960,
    to: 2060,
    minFame: 3,
    cooldown: 5,
    gaffeRisk: 0,
    target: ["single", "album"],
    desc: "\u5728\u51E0\u6240\u5927\u5B66\u57CE\u505A\u5C0F\u578B\u6F14\u51FA\u4E0E\u89C1\u9762\u4F1A\uFF1A\u7C89\u4E1D +2%\u3001\u7C89\u5708\u53E3\u7891 +0.8\u3001\u70ED\u5EA6 +6\u3001\u672C\u5468\u9500\u91CF \xD71.05\u3002\u5E74\u8F7B\u542C\u4F17\u7684\u53E3\u7891\u53D1\u9175\u5F80\u5F80\u4ECE\u6821\u56ED\u5F00\u59CB\u3002"
  }
];
var STUNT_MAP = Object.fromEntries(STUNTS.map((x) => [x.id, x]));

// src/game/units.ts
init_rng();
init_eras();
init_releases();
init_names();
init_avatar();

// src/game/actions.ts
init_staff();
init_global();
init_regioncharts();
init_companyplus();
init_revieweco();
init_channeldeals();
init_pressing();
init_credits();

// src/game/releaseextras.ts
init_rng();
init_eras();
init_conditions();
init_releases();

// src/game/actions.ts
init_events();
init_artists();
var fail = (error) => ({ ok: false, error });
var ok = (message) => ({ ok: true, message });
function signArtistAction(d, candidateId, offer) {
  const idx = d.scoutPool.findIndex((c) => c.id === candidateId);
  if (idx < 0) return fail("\u5019\u9009\u4EBA\u5DF2\u79BB\u5F00\u540D\u5355");
  const cand = d.scoutPool[idx];
  const cap = officeDef(d.officeLevel).rosterCap;
  if (d.artists.length >= cap) return fail(`\u65D7\u4E0B\u827A\u4EBA\u5DF2\u8FBE\u4E0A\u9650\uFF08${cap} \u7EC4\uFF09\u3002\u8BF7\u5347\u7EA7\u529E\u516C\u5BA4\u4EE5\u6269\u5145\u5BB9\u91CF\u3002`);
  const bossManaged = d.artists.filter((a) => !a.agentId).length;
  const freeAgent = d.staff.find((s) => s.role === "manager" && s.enabled && (s.assignedArtistIds?.length ?? 0) < (s.capacity ?? 3));
  if (bossManaged >= BOSS_AGENT_CAP && !freeAgent) return fail(`\u8001\u677F\u6700\u591A\u4EB2\u81EA\u76F4\u7BA1 ${BOSS_AGENT_CAP} \u7EC4\u827A\u4EBA\uFF0C\u4E14\u6CA1\u6709\u7A7A\u95F2\u7684\u7ECF\u7EAA\u4EBA\u3002\u8BF7\u5148\u5230\u300C\u516C\u53F8 \u2192 \u56E2\u961F\u300D\u96C7\u4F63\u7ECF\u7EAA\u4EBA\uFF08\u6BCF\u4EBA\u6700\u591A\u5E26 3 \u7EC4\uFF09\u3002`);
  const ev = evaluateOffer(cand, offer, d.label.fame);
  if (!ev.ok) return fail(`\u5BF9\u65B9\u62D2\u7EDD\u4E86\u62A5\u4EF7\uFF08\u63A5\u53D7\u5EA6 ${ev.acceptance}%\uFF09\u3002${ev.advice.join("\uFF1B")}`);
  if (d.label.cash < offer.advance) return fail(`\u73B0\u91D1\u4E0D\u8DB3\uFF1A\u9700\u8981\u652F\u4ED8\u9884\u4ED8\u91D1 $${offer.advance.toLocaleString()}`);
  d.label.cash -= offer.advance;
  d.label.totalCosts += offer.advance;
  const artist = cand.artist;
  artist.contract = {
    type: offer.type,
    signedAbsWeek: d.date.absWeek,
    startYear: d.date.year,
    endAbsWeek: d.date.absWeek + Math.round(offer.years * 52),
    advance: offer.advance,
    royalty: offer.type === "management" ? 0 : offer.royalty,
    publishingShare: offer.type === "full360" || offer.type === "recording" ? offer.publishingShare : 0,
    bookingShare: offer.type === "full360" || offer.type === "management" ? offer.bookingShare : 0,
    recouped: 0,
    totalPaid: 0,
    totalEarned: 0
  };
  artist.joinedYear = d.date.year;
  artist.imprintId = d.imprints[0].id;
  artist.statusId = "unknown";
  artist.peakTier = 0;
  if (bossManaged < BOSS_AGENT_CAP) artist.agentId = null;
  else if (freeAgent) {
    artist.agentId = freeAgent.id;
    freeAgent.assignedArtistIds = [...freeAgent.assignedArtistIds ?? [], artist.id];
  }
  d.artists.push(artist);
  d.scoutPool.splice(idx, 1);
  refreshArtistStatuses(d, { silent: true });
  const typeName = { full360: "\u5168\u7EA6\uFF08360\uFF09", recording: "\u5531\u7247\u7EA6", management: "\u7ECF\u7EAA\u7EA6", distribution: "\u53D1\u884C\u6388\u6743\u7EA6" }[offer.type];
  news(d, `\u270D\uFE0F ${artist.name} \u6B63\u5F0F\u7B7E\u7EA6 ${d.label.name}`, "good", `\u53CC\u65B9\u7B7E\u4E0B ${offer.years} \u5E74${typeName}\uFF1A\u9884\u4ED8\u91D1 $${offer.advance.toLocaleString()}\uFF0C\u827A\u4EBA\u7248\u7A0E ${(artist.contract.royalty * 100).toFixed(1)}%${artist.contract.publishingShare ? `\uFF0C\u516C\u53F8\u8BCD\u66F2\u5206\u6210 ${(artist.contract.publishingShare * 100).toFixed(0)}%` : ""}${artist.contract.bookingShare ? `\uFF0C\u5546\u52A1\u5206\u6210 ${(artist.contract.bookingShare * 100).toFixed(0)}%` : ""}\u3002${offer.type === "management" ? "\uFF08\u7ECF\u7EAA\u7EA6\u65E0\u5531\u7247\u53D1\u884C\u6743\uFF0C\u53EA\u80FD\u63A5\u7ECF\u7EAA\u901A\u544A\uFF09" : ""}`, "player", "\u270D\uFE0F");
  return ok(`${artist.name} \u7B7E\u7EA6\u6210\u529F\uFF01${offer.type === "management" ? "\u8FD9\u662F\u7ECF\u7EAA\u7EA6\uFF0C\u53EA\u80FD\u63A5\u7ECF\u7EAA\u901A\u544A\uFF0C\u4E0D\u80FD\u5F00\u4F01\u5212\u53D1\u7247\u3002" : "\u524D\u5F80\u300C\u5236\u4F5C\u300D\u4E3A TA \u5F00\u542F\u7B2C\u4E00\u4E2A\u97F3\u4E50\u4F01\u5212\u5427\u3002"}`);
}
function createProjectAction(d, params) {
  const rng = stateRng(d);
  const artist = d.artists.find((a) => a.id === params.artistId);
  if (!artist) return fail("\u627E\u4E0D\u5230\u827A\u4EBA");
  const res = createProject(d, rng, params);
  if (!res.ok || !res.project) return fail(res.error ?? "\u521B\u5EFA\u4F01\u5212\u5931\u8D25");
  const p = res.project;
  news(d, `\u{1F3B5} ${artist.name} \u542F\u52A8\u65B0\u4F01\u5212\u300A${p.title}\u300B`, "info", `${p.type === "single" ? "\u5355\u66F2" : p.type === "ep" ? "EP" : "\u4E13\u8F91"}\u4F01\u5212\u300A${p.title}\u300B\u5F00\u59CB\u5F55\u5236\uFF1A${GENRE_MAP[p.genre].name} \xB7 ${p.theme}\u4E3B\u9898\uFF0C\u9884\u8BA1 ${p.weeksTotal} \u5468\u5B8C\u6210\uFF0C\u6BCF\u5468\u6210\u672C\u7EA6 $${p.weeklyCost.toLocaleString()}\u3002`, "player", "\u{1F3B5}");
  return { ok: true, message: `\u300A${p.title}\u300B\u4F01\u5212\u5DF2\u542F\u52A8\uFF01`, projectId: p.id };
}
function addTrackToProjectAction(d, projectId, opts) {
  const rng = stateRng(d);
  const res = addTrackToProject(d, rng, projectId, opts);
  if (!res.ok || !res.track) return fail(res.error ?? "\u6536\u6B4C\u5931\u8D25");
  const p = findProjectById(d, projectId);
  const artist = p ? findArtistById(d, p.artistId) : void 0;
  const gName = GENRE_MAP[opts.genre]?.name ?? opts.genre;
  if (p) news(d, `\u{1F3BC} ${artist?.name ?? ""} \u4E3A\u300A${p.title}\u300B\u52A0\u5F55\u65B0\u6B4C\u300A${res.track.title}\u300B`, "info", `${gName}\u66F2\u98CE\uFF0C\u7531 ${res.track.producerName ?? "\u5236\u4F5C\u4EBA"} \u64CD\u5200\u2014\u2014${res.spark ? `${res.spark.label}\uFF1A` : ""}\u8D28 ${res.track.quality} / \u94A9 ${res.track.hook}\uFF08\u82B1\u8D39 $${(res.cost ?? 0).toLocaleString()}\uFF09\u3002\u4E13\u8F91\u66F2\u76EE\u73B0\u5171 ${p.tracks.length} \u9996\u3002`, "player", "\u{1F3BC}");
  return { ok: true, message: `\u300A${res.track.title}\u300B\u5DF2\u52A0\u5165\u4F01\u5212\uFF01${res.spark ? `\u3010${res.spark.label}\u3011` : ""}\u8D28 ${res.track.quality} / \u94A9 ${res.track.hook}\uFF08\u82B1\u8D39 $${(res.cost ?? 0).toLocaleString()}\uFF09`, trackId: res.track.id, cost: res.cost };
}
function collectTrackToProjectAction(d, projectId, releaseId) {
  const res = collectTrackToProject(d, projectId, releaseId);
  if (!res.ok || !res.track) return fail(res.error ?? "\u6536\u5F55\u5931\u8D25");
  const p = findProjectById(d, projectId);
  const artist = p ? findArtistById(d, p.artistId) : void 0;
  if (p) news(d, `\u{1F4FC} ${artist?.name ?? ""} \u628A\u65E7\u4F5C\u300A${res.track.title}\u300B\u6536\u8FDB\u300A${p.title}\u300B`, "info", `${GENRE_MAP[res.track.genre ?? p.genre]?.name ?? ""}\u66F2\u98CE\u7684\u5DF2\u53D1\u72EC\u7ACB\u5355\u66F2\u6B63\u5F0F\u6210\u4E3A\u300A${p.title}\u300B\u66F2\u76EE\uFF08\u66F2\u76EE\u73B0\u5171 ${p.tracks.length} \u9996\uFF09\u2014\u2014\u6162\u6162\u6512\u4E0B\u7684\u6B4C\u7EC8\u6210\u4E00\u5F20\u4E13\u8F91\u3002`, "player", "\u{1F4FC}");
  return { ok: true, message: `\u300A${res.track.title}\u300B\u5DF2\u6536\u8FDB\u300A${p?.title ?? "\u4E13\u8F91"}\u300B\uFF08\u91CD\u5236\u6392\u671F\u8D39 $${(res.cost ?? 0).toLocaleString()}\uFF09`, trackId: res.track.id };
}
function expandReleaseRegionsAction(d, releaseId, regionIds) {
  const rel = findReleaseById(d, releaseId);
  if (!rel) return fail("\u627E\u4E0D\u5230\u53D1\u884C\u54C1");
  if (rel.soldCatalog) return fail("\u66F2\u5E93\u5DF2\u51FA\u552E\uFF0C\u65E0\u6CD5\u8FFD\u52A0\u53D1\u884C");
  const year = d.date.year;
  const cur = rel.overseasRegions ?? REGIONS.map((r) => r.id);
  const add = regionIds.filter((id) => REGIONS.some((r) => r.id === id) && !cur.includes(id));
  if (add.length === 0) return fail("\u6240\u9009\u5730\u533A\u5DF2\u7ECF\u53D1\u884C\u8FC7\u4E86");
  const total = add.reduce((t, id) => t + regionExpandCost(d, id, year), 0);
  if (d.label.cash < total) return fail(`\u73B0\u91D1\u4E0D\u8DB3\uFF1A\u8FFD\u52A0\u53D1\u884C\u5230 ${add.length} \u4E2A\u5730\u533A\u9700\u8981 $${total.toLocaleString()}`);
  d.label.cash -= total;
  d.label.totalCosts += total;
  rel.totalCost += total;
  rel.overseasRegions = [...cur, ...add];
  if (rel.launched) {
    rel.regionReleaseAbsWeek = { ...rel.regionReleaseAbsWeek ?? {} };
    for (const id of add) rel.regionReleaseAbsWeek[id] = d.date.absWeek;
  }
  const names = add.map((id) => regionName(id)).join("\u3001");
  news(d, `\u{1F4E6} \u300A${rel.title}\u300B\u8FFD\u52A0\u53D1\u884C\u5230 ${names}`, "info", `\u8865\u53D1\u94FA\u8D27\u82B1\u8D39 $${total.toLocaleString()}\uFF1A${rel.launched ? "\u4ECE\u4E0B\u5468\u7ED3\u7B97\u8D77" : "\u6B63\u5F0F\u53D1\u884C\u540E"}\uFF0C\u300A${rel.title}\u300B\u5C06\u5728${names}\u4E0A\u67B6\uFF0C\u4EA7\u751F\u5F53\u5730\u9500\u91CF\u3001\u6D41\u5A92\u4F53\u4E0E\u5F53\u5730\u699C\u5355\u6210\u7EE9\uFF08\u9996\u5468\u52A0\u6210\u6309\u5F53\u5730\u53D1\u884C\u5468\u91CD\u65B0\u8BA1\u7B97\uFF09\u3002`, "player", "\u{1F4E6}");
  return { ok: true, message: `\u5DF2\u8FFD\u52A0\u53D1\u884C\u5230\uFF1A${names}\uFF08\u82B1\u8D39 $${total.toLocaleString()}\uFF09${rel.launched ? "\uFF0C\u4E0B\u5468\u7ED3\u7B97\u8D77\u751F\u6548" : ""}\u3002` };
}
function releaseSingleAction(d, projectId, trackId, cfg) {
  const rng = stateRng(d);
  const res = createSingleRelease(d, rng, projectId, trackId, cfg);
  if (!res.ok || !res.release) return fail(res.error ?? "\u53D1\u884C\u5931\u8D25");
  const rel = res.release;
  const project = findProjectById(d, projectId);
  const artist = d.artists.find((a) => a.id === project.artistId);
  news(d, `\u{1F4C0} ${artist?.name ?? ""} \u5355\u66F2\u300A${rel.title}\u300B\u6574\u88C5\u5F85\u53D1`, "info", `${project.type !== "single" ? project.releaseId ? "\u540E\u7EED\u5355\u66F2" : "\u5148\u884C\u5355\u66F2" : "\u5355\u66F2"}\u300A${rel.title}\u300B\u7684\u53D1\u884C\u65B9\u6848\u5DF2\u786E\u5B9A\uFF1A${rel.salesPlan === "wide" ? "\u5168\u9762\u9996\u53D1" : rel.salesPlan === "radio_first" ? "\u7535\u53F0\u9884\u70ED\u2192\u62E9\u673A\u4E0A\u67B6" : "\u4E0D\u53D1\u552E\u5546\u4E1A\u5355\u66F2"}${rel.limited ? " \xB7 \u9650\u91CF\u63A7\u8D27" : ""}${rel.webStore ? " \xB7 \u5B98\u7F51 D2C \u4E0A\u67B6" : ""}${rel.signedEdition ? " \xB7 \u7B7E\u540D\u7248" : ""}${rel.limitedEdition ? " \xB7 \u9650\u91CF\u7F16\u53F7\u7248" : ""}\u3002\u5C06\u5728\u4E0B\u6B21\u63A8\u8FDB\u5468\u65F6\u6B63\u5F0F\u542F\u52A8\u3002`, "player", "\u{1F4C0}");
  return { ok: true, message: `\u300A${rel.title}\u300B\u53D1\u884C\u65B9\u6848\u5DF2\u786E\u5B9A\uFF01`, releaseId: rel.id };
}
function releaseAlbumAction(d, projectId, cfg) {
  const rng = stateRng(d);
  const res = createAlbumRelease(d, rng, projectId, cfg);
  if (!res.ok || !res.release) return fail(res.error ?? "\u53D1\u884C\u5931\u8D25");
  const rel = res.release;
  const project = findProjectById(d, projectId);
  const artist = d.artists.find((a) => a.id === project.artistId);
  news(d, `\u{1F4BF} ${artist?.name ?? ""} \u4E13\u8F91\u300A${rel.title}\u300B\u6574\u88C5\u5F85\u53D1`, "info", `\u300A${rel.title}\u300B\u53D1\u884C\u65B9\u6848\u5DF2\u786E\u5B9A\uFF1A${rel.certMult && rel.certMult > 1 ? `${rel.certMult}CD \u591A\u789F\u89C4\u683C \xB7 ` : ""}${rel.webStore ? "\u5B98\u7F51 D2C \xB7 " : ""}${rel.signedEdition ? "\u7B7E\u540D\u7248 \xB7 " : ""}${rel.limitedEdition ? "\u9650\u91CF\u7F16\u53F7\u7248 \xB7 " : ""}\u5C06\u5728\u4E0B\u6B21\u63A8\u8FDB\u5468\u6B63\u5F0F\u53D1\u884C\u5E76\u8FDB\u5165\u6253\u5355\u671F\u3002`, "player", "\u{1F4BF}");
  return { ok: true, message: `\u300A${rel.title}\u300B\u4E13\u8F91\u53D1\u884C\u65B9\u6848\u5DF2\u786E\u5B9A\uFF01`, releaseId: rel.id };
}

// scripts/r18test.ts
init_artists();
init_trackmeta();
init_projects();
init_global();
init_marketwind();
var fails = 0;
var check = (name, cond, extra) => {
  console.log(`${cond ? "OK " : "FAIL"} ${name}${extra !== void 0 ? " :: " + JSON.stringify(extra) : ""}`);
  if (!cond) fails++;
};
function setup(year = 1995, seed = 11) {
  const d = newGame({ companyName: "R18\u6D4B\u8BD5", color: "#334455", logo: 0, startYear: year, difficulty: "sandbox", seed });
  d.label.cash += 5e7;
  advanceWeek(d);
  const cand = d.scoutPool[0];
  const base = demandForType(cand, "full360");
  signArtistAction(d, cand.id, { ...base, advance: Math.round(base.advance * 1.5 / 500) * 500 });
  return d;
}
function finishProject(d, p, maxWeeks = 30) {
  for (let i = 0; i < maxWeeks && p.status === "recording"; i++) advanceWeek(d);
  return p.status === "finished";
}
{
  const d = setup(1995, 21);
  const a = d.artists[0];
  const prod = d.producers.find((x) => x.genres.includes("pop")) ?? d.producers[0];
  const c = createProjectAction(d, { artistId: a.id, type: "single", genre: "pop", theme: "\u7231\u60C5", producerId: prod.id, studioTier: 1, ghostWriter: false, approach: "standard", trackCount: 1, explicitPlan: "clean", autoRelease: false });
  const p = d.projects.find((x) => x.id === c.projectId);
  check("\u5355\u66F2\u4F01\u5212\u5F55\u5236\u5B8C\u6210", finishProject(d, p));
  const tr = p.tracks[0];
  const rr = releaseSingleAction(d, p.id, tr.id, { salesPlan: "wide", overseasRegions: [] });
  check("\u4EC5\u7F8E\u56FD\u672C\u571F\u53D1\u884C\u521B\u5EFA\u6210\u529F", rr.ok, rr.error);
  const rel = d.releases.find((r) => r.id === rr.releaseId);
  advanceWeek(d);
  check("\u53D1\u884C\u5DF2\u542F\u52A8", rel.launched);
  check("\u4EC5\u7F8E\u56FD\uFF1A\u6D77\u5916\u9500\u91CF\u4E3A 0", (rel.metrics.overseasUnits ?? 0) === 0, rel.metrics.overseasUnits);
  check("\u4EC5\u7F8E\u56FD\uFF1A\u65E0\u6D77\u5916\u5730\u533A\u62C6\u5206", (rel.metrics.regions ?? []).length === 0);
  check("\u4EC5\u7F8E\u56FD\uFF1AregionWeekly \u65E0\u6D77\u5916\u6570\u636E", Object.keys(rel.regionWeekly?.units ?? {}).length === 0, rel.regionWeekly?.units);
  check("\u4EC5\u7F8E\u56FD\uFF1A\u4ECD\u6709\u7F8E\u56FD\u9500\u552E\u6536\u5165", rel.totalRevenue > 0, Math.round(rel.totalRevenue));
  const absBefore = d.date.absWeek;
  const exp = expandReleaseRegionsAction(d, rel.id, ["japan"]);
  check("\u8FFD\u52A0\u53D1\u884C\u5230\u65E5\u672C\u6210\u529F", exp.ok, exp.error ?? exp.message);
  check("\u8FFD\u52A0\u53D1\u884C\u6263\u8D39\u5408\u7406", exp.ok && d.label.totalCosts > 0);
  check("\u5730\u533A\u53D1\u884C\u5468\u88AB\u8BB0\u5F55", rel.regionReleaseAbsWeek?.japan === absBefore, { mark: rel.regionReleaseAbsWeek?.japan, absBefore });
  advanceWeek(d);
  const regIds = (rel.metrics.regions ?? []).map((r) => r.id);
  check("\u8FFD\u52A0\u540E\u4EC5\u65E5\u672C\u4EA7\u751F\u6D77\u5916\u9500\u91CF", regIds.length === 1 && regIds[0] === "japan" && (rel.metrics.overseasUnits ?? 0) > 0, { regIds, ov: Math.round(rel.metrics.overseasUnits ?? 0) });
  check("\u65E5\u672C\u7D2F\u8BA1\u9500\u91CF\u5DF2\u8BB0\u5F55", (rel.regionCumUnits?.japan ?? 0) > 0);
  check("\u672A\u53D1\u884C\u5730\u533A\u5224\u5B9A", isReleasedOverseas(rel, "japan") && !isReleasedOverseas(rel, "uk") && !isReleasedOverseas(rel, "latam"));
  check("\u8FFD\u52A0\u5DF2\u53D1\u884C\u5730\u533A\u4F1A\u5931\u8D25", expandReleaseRegionsAction(d, rel.id, ["japan"]).ok === false);
  check("\u8FFD\u52A0\u53D1\u884C\u6210\u672C > 0", regionExpandCost(d, "uk", d.date.year) > 0, regionExpandCost(d, "uk", d.date.year));
  const c2 = createProjectAction(d, { artistId: a.id, type: "single", genre: "pop", theme: "\u9752\u6625", producerId: prod.id, studioTier: 1, ghostWriter: false, approach: "standard", trackCount: 1, explicitPlan: "clean", autoRelease: false });
  const p2 = d.projects.find((x) => x.id === c2.projectId);
  check("\u7B2C\u4E8C\u9996\u5355\u66F2\u5F55\u5236\u5B8C\u6210", finishProject(d, p2));
  const rr2 = releaseSingleAction(d, p2.id, p2.tracks[0].id, { salesPlan: "wide", overseasRegions: ["uk", "japan"] });
  const rel2 = d.releases.find((r) => r.id === rr2.releaseId);
  advanceWeek(d);
  const ids2 = (rel2.metrics.regions ?? []).map((r) => r.id).sort();
  check("\u6307\u5B9A\u53D1\u884C\u82F1/\u65E5\uFF1A\u53EA\u51FA\u73B0\u8FD9\u4E24\u4E2A\u5730\u533A", rr2.ok && ids2.join(",") === "japan,uk", ids2);
}
{
  const d = setup(2020, 33);
  const a = d.artists[0];
  const prod = d.producers.find((x) => x.genres.includes("pop")) ?? d.producers[0];
  const c = createProjectAction(d, { artistId: a.id, type: "album", genre: "pop", theme: "\u9752\u6625", producerId: prod.id, studioTier: 1, ghostWriter: false, approach: "standard", trackCount: 12, explicitPlan: "clean", autoRelease: false });
  const p = d.projects.find((x) => x.id === c.projectId);
  check("\u4E13\u8F91\u4F01\u5212\u5F55\u5236\u5B8C\u6210", finishProject(d, p));
  const distinct = new Set(p.tracks.map((t) => t.genre ?? p.genre));
  check("\u4E13\u8F91\u66F2\u76EE 12 \u9996\u4E14\u5168\u90E8\u6807\u6CE8\u66F2\u98CE\u4E0E\u5236\u4F5C\u4EBA", p.tracks.length === 12 && p.tracks.every((t) => !!t.genre && !!t.producerName));
  check("\u4E13\u8F91\u81EA\u7136\u5F62\u6210\u591A\u79CD\u66F2\u98CE", distinct.size >= 2, [...distinct]);
  check("\u4E13\u8F91\u66F2\u76EE\u5E26\u6709\u706B\u82B1\u5224\u5B9A", p.tracks.some((t) => !!t.spark && typeof t.sparkTier === "number"), p.tracks.slice(0, 3).map((t) => t.spark));
  const rel = releaseAlbumAction(d, p.id, { overseasRegions: ["uk", "europe", "japan"] });
  check("\u4E13\u8F91\u53D1\u884C\u6210\u529F", rel.ok, rel.error);
  const albumRel = d.releases.find((r) => r.id === rel.releaseId);
  const genres = releaseTrackGenres(d, albumRel);
  check("releaseTrackGenres \u8FD4\u56DE\u591A\u66F2\u98CE", genres.length >= 2, genres);
  const usPick = releaseGenreForMarket(d, albumRel, "us", d.date.year);
  const euPick = releaseGenreForMarket(d, albumRel, "europe", d.date.year);
  const expectUs = pickGenreForMarket(genres, albumRel.genre, "us", d.date.year);
  const expectEu = pickGenreForMarket(genres, albumRel.genre, "europe", d.date.year);
  check("\u5206\u5E02\u573A\u9009\u66F2\uFF1A\u7F8E\u56FD / \u6B27\u6D32\u6309\u5404\u81EA\u6700\u5403\u9999\u66F2\u98CE", usPick === expectUs && euPick === expectEu, { usPick, euPick, genres });
  const wUsC = marketWindScore("us", "country", d.date.year), wUsP = marketWindScore("us", "pop", d.date.year), wEuC = marketWindScore("europe", "country", d.date.year), wEuP = marketWindScore("europe", "pop", d.date.year);
  console.log("  wind:", { wUsC, wUsP, wEuC, wEuP });
  check("\u73B0\u5B9E\u53E3\u5473\uFF1A\u4E61\u6751\u5728\u7F8E\u56FD\u5F3A\u4E8E\u6B27\u6D32", wUsC - wEuC > 15, { wUsC, wEuC });
  check("\u73B0\u5B9E\u53E3\u5473\uFF1A\u6D41\u884C\u5728\u6B27\u6D32\u5F3A\u4E8E\u4E61\u6751", wEuP > wEuC + 8, { wEuP, wEuC });
  advanceWeek(d);
  const regIds = (albumRel.metrics.regions ?? []).map((r) => r.id).sort();
  check("\u4E13\u8F91\u53EA\u5728\u5DF2\u52FE\u9009\u7684\u82F1/\u6B27/\u65E5\u53D1\u884C", regIds.join(",") === "europe,japan,uk", regIds);
  const nonMain = p.tracks.find((t) => (t.genre ?? p.genre) !== p.genre);
  if (nonMain) {
    const sr2 = releaseSingleAction(d, p.id, nonMain.id, { salesPlan: "wide", overseasRegions: ["uk"] });
    const sRel = d.releases.find((r) => r.id === sr2.releaseId);
    check("\u591A\u66F2\u98CE\u4E13\u8F91\u7684\u975E\u4E3B\u66F2\u98CE\u66F2\u76EE\u6253\u5355\uFF1A\u5355\u66F2\u66F2\u98CE=\u8BE5\u66F2\u66F2\u98CE", sr2.ok && sRel.genre === nonMain.genre && sRel.genre !== p.genre, { relGenre: sRel.genre, trackGenre: nonMain.genre });
  }
  const d2 = setup(2020, 55);
  const a2 = d2.artists[0];
  const c2 = createProjectAction(d2, { artistId: a2.id, type: "album", genre: "pop", theme: "\u9752\u6625", producerId: prod.id, studioTier: 1, ghostWriter: false, approach: "standard", trackCount: 8, explicitPlan: "clean", autoRelease: false });
  const p2 = d2.projects.find((x) => x.id === c2.projectId);
  const countryProd = d2.producers.find((x) => x.genres.includes("country")) ?? d2.producers[0];
  const cash0 = d2.label.cash;
  const expCost = addTrackCost(d2, p2, countryProd);
  const add1 = addTrackToProjectAction(d2, p2.id, { genre: "country", producerId: countryProd.id, title: "\u7EB3\u4EC0\u7EF4\u5C14\u4E4B\u591C" });
  check("\u65B0\u5F55\u4E00\u9996\u52A0\u5165\u5F55\u5236\u4E2D\u7684\u4E13\u8F91", add1.ok, add1.error ?? add1.message);
  const nt = p2.tracks.find((t) => t.id === add1.trackId);
  check("\u65B0\u66F2\u81EA\u9009\u66F2\u98CE/\u5236\u4F5C\u4EBA/\u6807\u9898\u751F\u6548", nt.genre === "country" && nt.producerId === countryProd.id && nt.title === "\u7EB3\u4EC0\u7EF4\u5C14\u4E4B\u591C" && !!nt.spark);
  check("\u65B0\u5F55\u6263\u8D39\u6B63\u786E", Math.abs(cash0 - d2.label.cash - expCost) < 1, { cost: expCost, delta: cash0 - d2.label.cash });
  const rockProd = d2.producers.find((x) => x.genres.includes("rock") && x.id !== countryProd.id && x.id !== prod.id) ?? d2.producers[1];
  const add2 = addTrackToProjectAction(d2, p2.id, { genre: "rock", producerId: rockProd.id });
  check("\u518D\u52A0\u5F55\u6447\u6EDA\u66F2\u98CE\uFF08\u4E0D\u540C\u5236\u4F5C\u4EBA\uFF09", add2.ok && p2.tracks.length === 2, add2.error);
  check("\u52A0\u5F55\u540E\u66F2\u76EE\u7F16\u53F7\u8FDE\u7EED", p2.tracks[1].trackNo === 2);
  check("\u672A\u51FA\u73B0\u7684\u5E74\u4EE3\u66F2\u98CE\u4F1A\u88AB\u62E6\u622A", addTrackToProjectAction(d2, p2.id, { genre: "swing" }).ok === false);
  check("\u6536\u6B4C\u540E\u7684\u4E13\u8F91\u7EE7\u7EED\u5F55\u5236\u5B8C\u6210", finishProject(d2, p2));
  check("\u5F55\u5236\u5B8C\u6210\u4FDD\u7559\u5F55\u5236\u671F\u95F4\u52A0\u5F55\u7684\u66F2\u76EE", p2.tracks.length === 10 && p2.tracks.some((t) => t.title === "\u7EB3\u4EC0\u7EF4\u5C14\u4E4B\u591C" && t.genre === "country") && p2.tracks.every((t, i) => t.trackNo === i + 1), { n: p2.tracks.length, genres: [...new Set(p2.tracks.map((t) => t.genre))] });
  const singleProjC = createProjectAction(d2, { artistId: a2.id, type: "single", genre: "pop", theme: "\u9752\u6625", producerId: prod.id, studioTier: 1, ghostWriter: false, approach: "standard", trackCount: 1, explicitPlan: "clean", autoRelease: false });
  const sp = d2.projects.find((x) => x.id === singleProjC.projectId);
  check("\u72EC\u7ACB\u5355\u66F2\u4F01\u5212\u5B8C\u6210", finishProject(d2, sp));
  const sr = releaseSingleAction(d2, sp.id, sp.tracks[0].id, { salesPlan: "wide", overseasRegions: [] });
  advanceWeek(d2);
  const singleRel = d2.releases.find((r) => r.id === sr.releaseId);
  check("\u72EC\u7ACB\u5355\u66F2\u5DF2\u542F\u52A8", singleRel.launched);
  const collectable = collectableSingles(d2, p2);
  check("\u53EF\u6536\u5F55\u5355\u66F2\u5217\u8868\u5305\u542B\u8BE5\u72EC\u7ACB\u5355\u66F2", collectable.some((r) => r.id === singleRel.id), collectable.map((r) => r.title));
  const collect = collectTrackToProjectAction(d2, p2.id, singleRel.id);
  check("\u65E7\u4F5C\u65B0\u6536\u6210\u529F", collect.ok, collect.error ?? collect.message);
  const ct = p2.tracks.find((t) => t.id === collect.trackId);
  check("\u6536\u5F55\u66F2\u76EE\u4FDD\u7559\u539F\u66F2\u98CE\u5E76\u6807\u8BB0\u6765\u6E90", ct.fromReleaseId === singleRel.id && ct.genre === singleRel.genre && !!ct.producerName);
  check("\u540C\u4E00\u5355\u66F2\u4E0D\u80FD\u91CD\u590D\u6536\u5F55", collectTrackToProjectAction(d2, p2.id, singleRel.id).ok === false);
  check("\u5DF2\u6536\u5F55\u540E\u4E0D\u5728\u53EF\u6536\u5F55\u5217\u8868", !collectableSingles(d2, p2).some((r) => r.id === singleRel.id));
  const cs = createProjectAction(d2, { artistId: a2.id, type: "album", genre: "pop", theme: "\u9752\u6625", producerId: prod.id, studioTier: 1, ghostWriter: false, approach: "standard", trackCount: 8, explicitPlan: "clean", autoRelease: false });
  check("\u540C\u4E00\u5355\u66F2\u4E0D\u80FD\u6536\u8FDB\u7B2C\u4E8C\u5F20\u4E13\u8F91", collectTrackToProjectAction(d2, cs.projectId, singleRel.id).ok === false);
}
{
  const d = setup(1995, 77);
  const a = d.artists[0];
  const prod = d.producers.find((x) => x.genres.includes("pop")) ?? d.producers[0];
  const c = createProjectAction(d, { artistId: a.id, type: "album", genre: "pop", theme: "\u7231\u60C5", producerId: prod.id, studioTier: 1, ghostWriter: false, approach: "standard", trackCount: 8, explicitPlan: "clean", autoRelease: false });
  const p = d.projects.find((x) => x.id === c.projectId);
  check("\u6253\u5355\u6D4B\u8BD5\u4E13\u8F91\u5B8C\u6210", finishProject(d, p));
  const pre = releaseSingleAction(d, p.id, p.tracks[1].id, { salesPlan: "wide", overseasRegions: [] });
  check("\u5148\u884C\u66F2\u7B79\u5907\u6210\u529F", pre.ok, pre.error);
  const preRel = d.releases.find((r) => r.id === pre.releaseId);
  advanceWeek(d);
  check("\u5148\u884C\u66F2\u542F\u52A8\u540E\u4E3A\u4E13\u8F91\u84C4\u6C34\uFF08funnel & preHype\uFF09", p.funnel > 0 && p.preHype > 0, { funnel: Number(p.funnel.toFixed(3)), preHype: p.preHype });
  advanceWeek(d);
  const f2 = p.funnel;
  check("\u5148\u884C\u66F2\u5728\u699C\u671F\u95F4 funnel \u6301\u7EED\u589E\u957F", f2 >= p.funnel && p.funnel > 0, { funnel: Number(p.funnel.toFixed(3)), preHype: p.preHype });
  const ar = releaseAlbumAction(d, p.id, { overseasRegions: [] });
  check("\u4E13\u8F91\u53D1\u884C\u7B79\u5907\u6210\u529F", ar.ok, ar.error);
  const albumRel = d.releases.find((r) => r.id === ar.releaseId);
  advanceWeek(d);
  check("\u4E13\u8F91\u542F\u52A8\u5E76\u53D7\u5148\u884C\u66F2 funnel \u52A0\u6210", albumRel.launched && p.funnel > 0);
  const promo = releaseSingleAction(d, p.id, p.tracks[2].id, { salesPlan: "wide", overseasRegions: [] });
  const promoRel = d.releases.find((r) => r.id === promo.releaseId);
  const heatBefore = albumRel.heat;
  advanceWeek(d);
  check("\u540E\u7EED\u5355\u66F2\u53D1\u884C\u5E26\u52A8\u4E13\u8F91\uFF08\u56DE\u6E29/\u9500\u91CF\u52A0\u6210\uFF09", promoRel.launched && (albumRel.heat > heatBefore || albumRel.salesBoost?.label === "\u65B0\u5355\u66F2\u5E26\u52A8" || albumRel.metrics.units > 0), { heatBefore: Math.round(heatBefore), heatAfter: Math.round(albumRel.heat), boost: albumRel.salesBoost?.label });
}
{
  const d = setup(2020, 91);
  const a = d.artists[0];
  const { suggestOverseasRegions: suggestOverseasRegions2 } = (init_global(), __toCommonJS(global_exports));
  const cRec = suggestOverseasRegions2(d, a, ["country"], 2020);
  const countryRegions = (init_global(), __toCommonJS(global_exports)).suggestOverseasRegions(d, a, ["country"], 2020);
  const popRegions = (init_global(), __toCommonJS(global_exports)).suggestOverseasRegions(d, a, ["pop"], 2020);
  check("\u63A8\u8350\u5730\u533A\uFF1A\u4E61\u6751\u4E0D\u4F1A\u63A8\u8350\u6B27\u6D32\u5927\u9646", !countryRegions.includes("europe"), countryRegions);
  check("\u63A8\u8350\u5730\u533A\uFF1A\u6D41\u884C\u8986\u76D6\u66F4\u5E7F\uFF08\u542B\u6B27\u6D32/\u65E5\u97E9\uFF09", popRegions.includes("europe") && popRegions.includes("japan"), popRegions);
  check("\u5411\u5BFC\u5DE5\u5177 projectGenreForMarket \u53EF\u7528", !!projectGenreForMarket(void 0, "us", 2020, "country"));
}
console.log(fails === 0 ? "\nALL PASS" : `
${fails} FAILED`);
process.exit(fails === 0 ? 0 : 1);
