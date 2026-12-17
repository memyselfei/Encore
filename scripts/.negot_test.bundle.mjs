var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __commonJS = (cb, mod) => function __require() {
  return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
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
function round(v, digits = 0) {
  const m = Math.pow(10, digits);
  return Math.round(v * m) / m;
}

// src/game/eras.ts
var ERAS = [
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
function eraForYear(year) {
  for (const e of ERAS) if (year >= e.from && year <= e.to) return e;
  return ERAS[ERAS.length - 1];
}
function albumModeFor(year) {
  if (year >= 2018) return "consumption_1250";
  if (year >= 2014) return "consumption_1500";
  return "pure";
}
var REF_SALES = [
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
var REF_AIRPLAY = [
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
var REF_JUKEBOX = [[1950, 30], [1960, 32], [1972, 30]];
var REF_STREAMS_W = [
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
var REF_STREAMS_RAW = [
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
var REF_ALBUM = [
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
var AIRPLAY_DIVISOR = [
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
var JUKEBOX_DIVISOR = [[1950, 1280], [1958, 1333], [1965, 1800], [1969, 2600], [1970, 4e3]];
function streamDivisors(year) {
  if (year < 2013) return null;
  if (year <= 2017) {
    const d2 = evalCurve([[2013, 115], [2015, 102], [2017, 88]], year);
    return { paid: d2, ad: d2, programmed: null, video: d2 };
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
var DOLLAR_SCALE = [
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
function dollarScale(year) {
  return evalCurve(DOLLAR_SCALE, year);
}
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
function availableGenres(year) {
  return GENRES.filter((g) => genreAvailable(g.id, year));
}

// src/game/content.ts
var THEMES = [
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
var THEME_MAP = Object.fromEntries(THEMES.map((t) => [t.name, t]));
var APPROACHES = [
  { id: "standard", name: "\u7A33\u624E\u7A33\u6253", desc: "\u6309\u90E8\u5C31\u73ED\u5B8C\u6210\u5236\u4F5C\uFF0C\u4E0D\u6298\u817E\u3002", weekMod: 0, costMod: 1, qualityMod: 0, variance: 6, mediaMod: 0, userMod: 0 },
  { id: "polish", name: "\u7CBE\u7EC6\u6253\u78E8", desc: "\u591A\u82B1 1 \u5468\u4E0E 20% \u9884\u7B97\uFF0C\u4F5C\u54C1\u8D28\u91CF +6\u3001\u6574\u4F53\u6027\u63D0\u5347\uFF0C\u5A92\u4F53\u66F4\u4E70\u8D26\u3002", weekMod: 1, costMod: 1.2, qualityMod: 6, variance: 4, mediaMod: 3, userMod: 0.15 },
  { id: "rush", name: "\u8D76\u5DE5\u5FEB\u53D1", desc: "\u5C11\u82B1 1 \u5468\u3001\u7701 20% \u9884\u7B97\uFF0C\u4F46\u8D28\u91CF -8\uFF0C\u5BB9\u6613\u663E\u5F97\u6577\u884D\u3002", weekMod: -1, costMod: 0.8, qualityMod: -8, variance: 8, mediaMod: -4, userMod: -0.15 },
  { id: "experimental", name: "\u5B9E\u9A8C\u7A81\u7834", desc: "\u591A\u82B1 1 \u5468\u3001\u9884\u7B97 +15%\uFF1A\u53D1\u6325\u6781\u4E0D\u7A33\u5B9A\uFF08\u4E0A\u4E0B\u6CE2\u52A8\u5927\uFF09\uFF0C\u4E00\u65E6\u6210\u4E86\u5C31\u662F\u53E3\u7891\u795E\u4F5C\uFF08\u5A92\u4F53 +6\uFF09\u3002", weekMod: 1, costMod: 1.15, qualityMod: 3, variance: 18, mediaMod: 6, userMod: -0.25 }
];
var APPROACH_MAP = Object.fromEntries(APPROACHES.map((a) => [a.id, a]));
var ROLES = [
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
var ROLE_MAP = Object.fromEntries(ROLES.map((r) => [r.id, r]));
var DIFFICULTY_DEFS = {
  easy: { name: "\u8F7B\u677E", desc: "\u8D77\u59CB\u8D44\u91D1\u5145\u88D5\uFF0C\u6536\u5165 +12%\uFF0C\u6210\u672C -6%\uFF0C\u5BF9\u624B\u6E29\u548C\u3002\u9002\u5408\u719F\u6089\u73A9\u6CD5\u3002", cashMult: 1.6, revMult: 1.12, costMult: 0.94, rivalMult: 0.88 },
  normal: { name: "\u6807\u51C6", desc: "\u63A8\u8350\u4F53\u9A8C\u3002\u8D44\u91D1\u521A\u597D\u591F\u8D77\u6B65\uFF0C\u6BCF\u4E2A\u51B3\u5B9A\u90FD\u8981\u7CBE\u6253\u7EC6\u7B97\u3002", cashMult: 1, revMult: 1, costMult: 1, rivalMult: 1 },
  hard: { name: "\u786C\u6838", desc: "\u8D77\u59CB\u8D44\u91D1\u7D27\u5F20\uFF0C\u6536\u5165 -8%\uFF0C\u6210\u672C +8%\uFF0C\u5BF9\u624B\u66F4\u5F3A\u52BF\u3002\u732E\u7ED9\u8001\u7EC3\u7684\u5531\u7247\u5927\u4EA8\u3002", cashMult: 0.65, revMult: 0.92, costMult: 1.08, rivalMult: 1.1 },
  sandbox: { name: "\u6C99\u76D2", desc: "\u8D77\u59CB\u8D44\u91D1 500 \u4E07\uFF0C\u4E0D\u4F1A\u7834\u4EA7\uFF0C\u968F\u4FBF\u6298\u817E\u4F60\u7684\u97F3\u4E50\u5E1D\u56FD\u3002", cashMult: 12, revMult: 1, costMult: 1, rivalMult: 0.95 }
};

// src/game/avatar.ts
var SKINS = [
  { color: "#f9dcc9", shadow: "#e9bda5", name: "\u74F7\u767D" },
  { color: "#f2c6a5", shadow: "#dfa988", name: "\u6696\u674F" },
  { color: "#e0a680", shadow: "#c98a66", name: "\u871C\u6843" },
  { color: "#c2855c", shadow: "#a76c47", name: "\u5C0F\u9EA6" },
  { color: "#96603f", shadow: "#7c4c30", name: "\u53E4\u94DC" },
  { color: "#69412c", shadow: "#54311f", name: "\u6DF1\u68D5" }
];
var HAIR_COLORS = [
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
var HAIR_STYLES = ["\u5229\u843D\u77ED\u53D1", "\u590D\u53E4\u80CC\u5934", "\u6781\u7B80\u5BF8\u5934", "\u84EC\u677E\u7206\u70B8\u5934", "\u4E2D\u5206\u957F\u53D1", "\u957F\u76F4\u53D1", "\u5927\u6CE2\u6D6A", "\u9AD8\u9A6C\u5C3E", "\u53CC\u4E38\u5B50\u5934", "\u810F\u8FAB", "\u72FC\u5C3E\u9CBB\u9C7C\u5934", "\u4E38\u5B50\u5934", "\u83AB\u897F\u5E72", "\u9F50\u8033\u6CE2\u6CE2\u5934"];
var FACES = ["\u9E45\u86CB\u8138", "\u5706\u8138", "\u65B9\u8138", "\u5FC3\u5F62\u8138"];
var EYES = ["\u81EA\u7136", "\u6E29\u67D4", "\u9510\u5229", "\u7B11\u773C", "\u9B45\u60D1"];
var MOUTHS = ["\u5FAE\u7B11", "\u81EA\u4FE1\u9732\u9F7F", "\u9177\u9177\u5E73\u5634", "\u60CA\u8BB6", "\u6D45\u7B11", "\u574F\u7B11"];
var FACIAL_HAIRS = ["\u65E0", "\u5C0F\u80E1\u5B50", "\u5C71\u7F8A\u80E1", "\u7EDC\u816E\u80E1", "\u516B\u5B57\u80E1"];
var GLASSES = ["\u65E0", "\u5706\u6846\u773C\u955C", "\u65B9\u6846\u773C\u955C", "\u58A8\u955C", "\u98DE\u884C\u5458\u58A8\u955C"];
var HATS = ["\u65E0", "\u8F6F\u5462\u5E3D", "\u68D2\u7403\u5E3D", "\u8D1D\u96F7\u5E3D", "\u725B\u4ED4\u5E3D", "\u6BDB\u7EBF\u5E3D", "\u53D1\u5E26"];
var OUTFITS = ["\u897F\u88C5\u5916\u5957", "\u76AE\u5939\u514B", "\u4E39\u5B81\u5916\u5957", "\u7B80\u7EA6 T \u6064", "\u4EAE\u7247\u6F14\u51FA\u670D", "\u8FDE\u5E3D\u536B\u8863", "\u590D\u53E4\u5927\u7FFB\u9886\u886C\u886B", "\u957F\u98CE\u8863", "\u65E0\u8896\u80CC\u5FC3", "\u821E\u53F0\u6597\u7BF7"];
var OUTFIT_COLORS = [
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
var ACCESSORIES = ["\u65E0", "\u8033\u73AF", "\u91D1\u94FE\u5B50", "\u8033\u673A", "\u56F4\u5DFE", "\u6CE2\u6D1B\u9886\u5E26", "\u661F\u5F62\u5FBD\u7AE0"];
var BGS = [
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

// src/game/radioformats.ts
var RADIO_FORMAT_PROFILES = [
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
var RADIO_FORMATS = RADIO_FORMAT_PROFILES.map((p) => p.name);
function mergeRadioTaste(profiles) {
  const likes = [];
  const dislikes = [];
  for (const p of profiles) for (const g of p.likes) if (!likes.includes(g)) likes.push(g);
  for (const p of profiles) for (const g of p.dislikes) if (!dislikes.includes(g) && !likes.slice(0, 6).includes(g)) dislikes.push(g);
  return { likes: likes.slice(0, 6), dislikes: dislikes.slice(0, 4) };
}
var FORMAT_YEARS = {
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
function radioFormatAvailable(p, year) {
  const r = FORMAT_YEARS[p.name];
  if (!r) return true;
  return year >= r[0] && (r[1] == null || year <= r[1]);
}
function availableRadioProfiles(year) {
  return RADIO_FORMAT_PROFILES.filter((p) => radioFormatAvailable(p, year));
}

// src/game/names.ts
var MALE = [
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
var FEMALE = [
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
var SURNAMES = [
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
var ZH_SURNAMES = ["\u6797", "\u82CF", "\u9648", "\u5468", "\u8BB8", "\u6C88", "\u987E", "\u6C5F", "\u9646", "\u5510", "\u5B8B", "\u53F6", "\u7A0B", "\u767D", "\u590F", "\u6E29", "\u79E6", "\u65B9", "\u4E54", "\u6D1B", "\u9ECE", "\u7EAA", "\u76DB", "\u95FB", "\u88F4", "\u6881", "\u949F", "\u4F55", "\u4F59", "\u5085"];
var ZH_GIVEN = ["\u665A\u661F", "\u5FF5", "\u5C7F", "\u91CE", "\u77E5\u590F", "\u4E88\u5B89", "\u6E05\u548C", "\u661F\u91CE", "\u542C\u6F9C", "\u6620\u96EA", "\u5357\u4E54", "\u4E00\u8BFA", "\u5B50\u887F", "\u4E91\u8212", "\u65F6\u96E8", "\u4E66\u7476", "\u660E\u8F69", "\u5609\u6811", "\u666F\u884C", "\u601D\u9F50", "\u4EA6\u8FB0", "\u82E5\u6EAA", "\u5317\u8FB0", "\u53EF\u6B23", "\u5B89\u7136", "\u5BFB", "\u6F9C", "\u8309", "\u6674\u6717", "\u671D\u671D", "\u66AE\u66AE", "\u9752\u67E0", "\u821F", "\u58F0", "\u6B4C", "\u9065", "\u8086", "\u71C3", "\u6F88", "\u672A\u7720"];
var BAND_ADJ = ["Velvet", "Neon", "Paper", "Midnight", "Electric", "Crimson", "Silver", "Lunar", "Copper", "Static", "Golden", "Rebel", "Cosmic", "Bitter", "Hollow", "Wild", "Painted", "Radio", "Tangerine", "Satin", "Marble", "Feral", "Lucid", "Poisoned", "Glittering", "Wicked", "Amber", "Obsidian", "Chrome", "Velour", "Lucky", "Distant", "Sapphire", "Fever", "Modern", "Pale", "Restless", "Rusty", "Savage", "Tender"];
var BAND_NOUNS = ["Hours", "Saints", "Wolves", "Runners", "Owls", "Tides", "Kites", "Kids", "Hearts", "Bloom", "Cinema", "Youth", "Avenue", "Motel", "Poets", "Rodeo", "Sweets", "Crown", "Meridian", "Pines", "Ghosts", "Signals", "Lanterns", "Tigers", "Angels", "Mirage", "Parade", "Hotel", "Orchestra", "Choir", "Cassette", "Revolver", "Holiday", "Dreamers", "Runaways", "Lovers", "Tragedies", "Pilots", "Divers", "Machines", "Limousines", "Bastards", "Valentines", "Thieves", "Prophets", "Bicycles", "Explorers"];
var ZH_BAND_A = ["\u591C\u822A", "\u9713\u8679", "\u5357\u98CE", "\u91CE\u706B", "\u767D\u663C", "\u5348\u591C", "\u6A58\u5B50", "\u592A\u7A7A", "\u94F6\u6CB3", "\u5931\u91CD", "\u6D77\u5CB8\u7EBF", "\u4ED9\u4EBA\u638C", "\u7425\u73C0", "\u7EB8\u98DE\u673A", "\u65E0\u7EBF\u7535", "\u70ED\u5E26", "\u8352\u539F", "\u73BB\u7483", "\u843D\u65E5", "\u5B64\u5C9B", "\u7EA2\u8272", "\u84DD\u8272", "\u91D1\u8272", "\u6F6E\u6E7F", "\u6D6A\u6F2B", "\u70ED\u6D6A", "\u6625\u6F6E", "\u5317\u7EAC", "\u4E1C\u7ECF", "\u96F6\u70B9"];
var ZH_BAND_B = ["\u4E50\u961F", "\u8BA1\u5212", "\u98DE\u8239", "\u4FF1\u4E50\u90E8", "\u7535\u53F0", "\u65C5\u9986", "\u5546\u5E97", "\u5408\u5531\u56E2", "\u65C5\u884C\u793E", "\u89C2\u5BDF\u7AD9", "\u653E\u6620\u5385", "\u4FF1\u4E50\u90E8", "\u4FE1\u53F7", "\u82B1\u56ED", "\u52A8\u7269\u56ED", "\u51B2\u6D6A\u677F", "\u7535\u5F71\u9662", "\u5531\u7247\u884C", "\u5927\u996D\u5E97", "\u6C14\u8C61\u7AD9", "\u6E38\u51FB\u961F", "\u8BD7\u793E", "\u6E38\u4E50\u573A", "\u4FBF\u5229\u5E97"];
var ZH_WORDS_A = ["\u591C", "\u665A", "\u5FC3", "\u661F", "\u9057", "\u7AE5", "\u94F6", "\u5931", "\u6E29", "\u8352", "\u5B63", "\u65C5", "\u9713", "\u6D77", "\u65F6", "\u6E05", "\u68A6", "\u5357", "\u5317", "\u5C11", "\u590F", "\u79CB", "\u51AC", "\u6625", "\u5FAE", "\u4F59", "\u56DE", "\u6C99", "\u7EFF", "\u6D6A", "\u79D8", "\u5FC3", "\u4F60", "\u518D", "\u81EA", "\u6D6A", "\u5B64", "\u70ED", "\u521D", "\u540E", "\u6674", "\u96E8", "\u6C38", "\u77AC", "\u70DF", "\u6708", "\u9ECE", "\u9EC4", "\u82B1", "\u98CE", "\u5C71", "\u96FE", "\u767D", "\u7EA2", "\u84DD", "\u73BB", "\u6D77", "\u6674", "\u7A7A", "\u98DE", "\u884C", "\u8FF7", "\u5E7B", "\u65E0", "\u6709", "\u5982", "\u82E5", "\u4E0D", "\u672A", "\u5C0F", "\u5927", "\u597D", "\u6700", "\u5F88", "\u592A", "\u5047", "\u771F", "\u751C", "\u82E6", "\u75AF", "\u91CE", "\u5149", "\u58F0", "\u8272", "\u5473", "\u611F", "\u89C9", "\u7EBF", "\u9762", "\u70B9", "\u5708", "\u5C9B", "\u6CB3", "\u6E56", "\u6E2F", "\u8857", "\u8DEF", "\u6865", "\u7AD9", "\u57CE", "\u9547", "\u6751", "\u5BB6", "\u623F", "\u5E97", "\u9986", "\u5385", "\u9662", "\u56ED", "\u573A", "\u6240", "\u754C", "\u8FB9", "\u89D2", "\u7AEF", "\u5934", "\u5C3E", "\u524D", "\u540E", "\u91CC", "\u5916", "\u4E0A", "\u4E0B", "\u4E2D", "\u95F4"];
var ZH_WORDS_B = ["\u8272", "\u98CE", "\u52A8", "\u6CB3", "\u61BE", "\u8BDD", "\u6CB3", "\u91CD", "\u67D4", "\u91CE", "\u8282", "\u9014", "\u8679", "\u5CB8", "\u5DEE", "\u9192", "\u4E2D", "\u65B9", "\u7075", "\u5E74", "\u65E5", "\u604B", "\u7720", "\u6F6E", "\u5149", "\u6E29", "\u54CD", "\u6F20", "\u6D32", "\u6F2B", "\u5BC6", "\u4E8B", "\u597D", "\u89C1", "\u7531", "\u6F2B", "\u72EC", "\u70C8", "\u604B", "\u6765", "\u5929", "\u5929", "\u8FDC", "\u95F4", "\u706B", "\u5149", "\u660E", "\u660F", "\u5F00", "\u5439", "\u8C37", "\u972D", "\u663C", "\u591C", "\u8272", "\u7483", "\u6D6A", "\u591C", "\u7A7A", "\u7FD4", "\u661F", "\u8DEF", "\u60F3", "\u9650", "\u540D", "\u7EA6", "\u77E5", "\u6765", "\u7720", "\u68A6", "\u57CE", "\u5531", "\u7231", "\u8FDC", "\u9177", "\u5B9E", "\u871C", "\u5496\u5561", "\u72C2", "\u517D", "\u4EAE", "\u97F3", "\u5F69", "\u9053", "\u60C5", "\u5F15", "\u9694", "\u79BB", "\u805A", "\u4F1A", "\u5708", "\u5C7F", "\u6E7E", "\u7554", "\u6E2F", "\u9053", "\u53E3", "\u5934", "\u53F0", "\u697C", "\u7A97", "\u95E8", "\u706F", "\u9152", "\u8336", "\u7CD6", "\u76D0", "\u96E8", "\u96EA", "\u4E91", "\u96FE", "\u661F", "\u6708", "\u9633", "\u6668", "\u5915", "\u591C"];
var TITLE_ADJ = ["Midnight", "Golden", "Electric", "Broken", "Sweet", "Lonely", "Burning", "Silent", "Velvet", "Neon", "Wild", "Endless", "Fading", "Crystalline", "Bittersweet", "Restless", "Paper", "Silver", "Hollow", "Bleeding", "Dancing", "Pretty", "Lazy", "Heavy", "Tender", "Reckless", "Blue", "Scarlet", "Pale", "Fever", "Liquid", "Satin", "Cosmic", "Slow", "Modern", "Radio", "Summer", "Winter", "Last", "First", "Little", "Big", "Strange", "Perfect", "Dangerous", "Beautiful", "Cheap", "Holy", "Guilty", "Naked", "Parallel", "Magnetic", "Chemical", "Digital", "Plastic", "Bourbon", "Cherry", "Savage", "Tiny", "Distant", "Foolish", "Lucky", "Heavenly", "Crimson", "Hazy", "Smooth", "Shiny", "Dirty", "Pretty", "Uptown", "Downtown", "Late Night", "Slow Motion", "Technicolor", "Supernatural", "Disco", "Electric", "Turbo", "Cosmic", "Funky", "Velvet", "Lonely", "Summer", "Winter", "Paper", "Gilded", "Feral", "Gentle", "Psycho", "Sugar", "Sweet", "Bitter"];
var TITLE_NOUN = ["Heart", "Nights", "Fire", "Rain", "Avenue", "Telephone", "Lover", "Stranger", "Highway", "City", "Dream", "Ghost", "Summer", "Winter", "Ocean", "Skyline", "Crown", "Fever", "Rhythm", "Heartbeat", "Kiss", "Goodbye", "Morning", "Sunrise", "Shadows", "Rope", "Youth", "Paradise", "Motel", "Radio", "Record", "Cassette", "Neon", "Tides", "Embers", "Halo", "Echo", "Riot", "Parade", "Holiday", "Miracle", "Religion", "Remedy", "Poison", "Sugar", "Honey", "Dynamite", "Cigarette", "Lipstick", "Leather", "Denim", "Motorbike", "Satellite", "Symphony", "Melody", "Anthem", "Lullaby", "Serenade", "Medicine", "Memory", "Photograph", "Polaroid", "Postcard", "Boulevard", "Diner", "Payphone", "Rooftop", "Basement", "Rollercoaster", "Vinyl", "Heartbreak", "Heartache", "Revenge", "Karma", "Whiplash", "Heartthrob", "Showstopper", "Daydream", "Moonlight", "Starlight", "Spotlight", "Nightlife", "Afterparty", "Confetti", "Champagne", "Cinnamon", "Strawberry", "Peach", "Disco", "Boogie", "Hustle", "Groove", "Shakedown", "Body", "Baby", "Darling", "Honeybee", "Butterfly", "Hurricane", "Wildfire", "Landslide", "Earthquake", "Supernova", "Gravity", "Chemistry", "Telepathy", "Ecstasy", "Euphoria", "Insomnia", "Nostalgia", "Vertigo", "Limousine", "Jetlag", "Vacation", "Honeymoon", "Getaway", "Runaway", "Hideaway", "Rendezvous", "Waterfall", "Horizon", "Garden", "Kingdom", "Sanctuary", "Playground", "Wardrobe", "Mirror", "Silhouette", "Suitcase", "Airplane", "Train", "Freeway", "Boardwalk", "Pavement", "Stardust", "Moonshine", "Daylight", "Sunburn", "Tattoo", "Perfume", "Magazine", "Movies", "Curtain", "Theater", "Opera", "Rhapsody", "Ballad", "Lullaby", "Firework", "Firefly", "Sundress", "Blue Jeans", "Cowboy", "Angel", "Devil", "Sinner", "Saint", "Outlaw", "Renegade", "Runaway"];
var TITLE_VERB = ["Dance", "Run", "Drive", "Kiss", "Hold", "Love", "Lose", "Fight", "Shout", "Cry", "Fly", "Fall", "Burn", "Shine", "Break", "Chase", "Call", "Wait", "Stay", "Go", "Take", "Give", "Want", "Need", "Feel", "Touch", "Dream", "Sing", "Play", "Ride", "Walk", "Talk", "Taste", "Spin", "Shake", "Move", "Groove", "Roll", "Bounce", "Sway", "Fade", "Escape", "Survive", "Remember", "Forget", "Forgive", "Believe", "Pretend", "Wonder", "Wander", "Whisper", "Scream", "Spark", "Crash", "Crawl", "Climb", "Sink", "Swim", "Shine", "Glow", "Melt", "Float", "Drift", "Swing", "Slide", "Jump", "Breathe", "Smile", "Tease", "Promise", "Follow", "Leave", "Return", "Haunt", "Heal", "Steal"];
var PLURAL = {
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
function pluralize(noun) {
  return PLURAL[noun] ?? `${noun}s`;
}
var GENRE_TITLE_WORDS = {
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
var ALBUM_PATTERNS_EN = [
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

// src/game/global.ts
var BASE_TASTE = 0.62;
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
function initRegionPop(rng, fame, genre) {
  const out = {};
  for (const r of REGIONS) {
    const taste = genre ? r.tastes[genre] ?? BASE_TASTE : 1;
    out[r.id] = Math.round(clamp(4 + fame * 0.38 + (taste - 1) * 10 + rng.range(-5, 6), 2, 60));
  }
  return out;
}

// src/game/artists.ts
var TRAITS = [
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
var TRAIT_MAP = Object.fromEntries(TRAITS.map((t) => [t.id, t]));
function hasTrait(a, id) {
  return a.traits.includes(id);
}
var RELATED_GENRES = {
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
var GENRE_STAT_BIAS = {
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
var MEMBER_ROLE_BIAS = {
  "\u4E3B\u5531": { vocal: 12, charm: 6, stage: 4, writing: 0, instrument: -8 },
  "\u5409\u4ED6\u624B": { instrument: 14, stage: 6, writing: 3, vocal: -8, charm: 0 },
  "\u8D1D\u65AF\u624B": { instrument: 11, stage: 3, writing: 2, vocal: -10, charm: -2 },
  "\u9F13\u624B": { instrument: 11, stage: 6, writing: -2, vocal: -12, charm: 0 },
  "\u952E\u76D8\u624B": { instrument: 12, writing: 6, stage: 0, vocal: -8, charm: 0 },
  "\u6B4C\u624B": { vocal: 10, charm: 6, stage: 4, writing: 0, instrument: 0 }
};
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
var CITIES = ["\u5B5F\u83F2\u65AF", "\u5E95\u7279\u5F8B", "\u7EB3\u4EC0\u7EF4\u5C14", "\u65B0\u5965\u5C14\u826F", "\u6D1B\u6749\u77F6", "\u7EBD\u7EA6\u5E03\u9C81\u514B\u6797", "\u897F\u96C5\u56FE", "\u5965\u65AF\u6C40", "\u829D\u52A0\u54E5", "\u8D39\u57CE", "\u4E9A\u7279\u5170\u5927", "\u8FC8\u963F\u5BC6", "\u65E7\u91D1\u5C71", "\u4F11\u65AF\u6566", "\u6CE2\u58EB\u987F", "\u6CE2\u7279\u5170", "\u4F26\u6566", "\u5229\u7269\u6D66", "\u66FC\u5F7B\u65AF\u7279", "\u91D1\u65AF\u6566", "\u5723\u5B89\u4E1C\u5C3C\u5965", "\u51E4\u51F0\u57CE", "\u514B\u5229\u592B\u5170", "\u5339\u5179\u5821"];
var ORIGIN_TRAITS = ["\u5728\u6559\u4F1A\u5531\u8BD7\u73ED\u7EC3\u51FA\u4E86\u4E00\u526F\u597D\u55D3\u5B50", "\u4ECE\u5C0F\u6CE1\u5728\u7236\u4EB2\u7684\u5531\u7247\u5806\u91CC", "\u9AD8\u4E2D\u65F6\u7EC4\u8FC7\u4E09\u652F\u4E50\u961F\u90FD\u89E3\u6563\u4E86", "\u5728\u8857\u5934\u5356\u5531\u88AB\u661F\u63A2\u649E\u89C1", "\u7ED9\u522B\u4EBA\u7684 Demo \u5F53\u548C\u58F0\u5199\u4E86\u4E09\u5E74\u6B4C", "\u662F\u5F53\u5730\u9152\u5427\u7684\u9A7B\u5531\u53F0\u67F1", "\u5728\u97F3\u4E50\u8282\u540E\u53F0\u6253\u6742\u6512\u7ECF\u9A8C", "\u81EA\u5B66\u4E86\u56DB\u79CD\u4E50\u5668\u548C\u7F16\u66F2", "\u9760\u7FFB\u5531\u89C6\u9891\u5728\u7F51\u4E0A\u6512\u4E0B\u7B2C\u4E00\u6279\u7C89\u4E1D", "\u4ECE\u5076\u50CF\u9009\u79C0\u8282\u76EE\u91CC\u62FF\u5230\u8FC7\u4E0D\u9519\u7684\u540D\u6B21", "\u5728\u5F55\u97F3\u68DA\u5F53\u4E86\u4E24\u5E74\u7684\u52A9\u7406\u5DE5\u7A0B\u5E08", "\u5199\u4E86\u51E0\u5341\u9996\u6CA1\u4EBA\u8981\u7684\u6B4C\uFF0C\u76F4\u5230\u4ECA\u5929"];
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
  const d2 = cand.demands;
  const ex = cand.expectShares;
  switch (type) {
    case "full360":
      return { type, advance: roundMoney(d2.advance), royalty: d2.royalty, publishingShare: ex.publishingShare, bookingShare: ex.bookingShare, years: d2.years };
    case "recording":
      return { type, advance: roundMoney(d2.advance * 1.28), royalty: Math.round((d2.royalty + 0.025) * 200) / 200, publishingShare: 0, bookingShare: 0, years: d2.years };
    case "management":
      return { type, advance: roundMoney(d2.advance * 0.34), royalty: 0, publishingShare: 0, bookingShare: Math.round(clamp(ex.bookingShare * 0.88, 0.1, 0.25) * 200) / 200, years: d2.years };
    case "distribution":
      return { type, advance: roundMoney(d2.advance * 0.2), royalty: Math.round(clamp(0.72 - (d2.royalty - 0.12) * 0.9, 0.55, 0.72) * 100) / 100, publishingShare: 0, bookingShare: 0, years: Math.min(3, d2.years) };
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

// src/game/conditions.ts
var CONDITION_DEFS = [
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
var CONDITION_MAP = Object.fromEntries(CONDITION_DEFS.map((c) => [c.id, c]));
var TREATMENTS = [
  { id: "rehab", name: "\u5EB7\u590D\u4E2D\u5FC3\u6212\u65AD\u7597\u7A0B", icon: "\u{1F3E5}", target: ["addiction", "alcohol", "depression"], kind: "rehab", weeks: 6, upfrontCostBase: 18e3, weeklyCostBase: 4500, desc: "\u505C\u5DE5 6 \u5468\u8FDB\u5165\u4E13\u4E1A\u5EB7\u590D\u4E2D\u5FC3\uFF1A\u6212\u65AD\u3001\u5FC3\u7406\u6CBB\u7597\u4E0E\u5065\u5EB7\u91CD\u5EFA\u3002\u51FA\u8425\u540E\u72B6\u6001\u5927\u5E45\u6062\u590D\uFF0C\u5E76\u83B7\u5F97\u300C\u91CD\u83B7\u65B0\u751F\u300D\u6B63\u9762\u72B6\u6001\u3002" },
  { id: "therapy", name: "\u5FC3\u7406\u54A8\u8BE2\u7597\u7A0B", icon: "\u{1F6CB}\uFE0F", target: ["depression", "anxiety", "insomnia", "burnout"], kind: "therapy", weeks: 4, upfrontCostBase: 4500, weeklyCostBase: 1200, desc: "\u505C\u5DE5 4 \u5468\u63A5\u53D7\u5B9A\u671F\u5FC3\u7406\u54A8\u8BE2\u4E0E\u4F5C\u606F\u8C03\u6574\uFF0C\u9010\u6B65\u8D70\u51FA\u6291\u90C1\u3001\u7126\u8651\u4E0E\u5931\u7720\u3002" },
  { id: "surgery", name: "\u58F0\u5E26\u624B\u672F + \u7981\u58F0\u4F11\u517B", icon: "\u{1FA7A}", target: ["vocal_damage"], kind: "surgery", weeks: 5, upfrontCostBase: 14e3, weeklyCostBase: 1500, desc: "\u505C\u5DE5 5 \u5468\u624B\u672F\u5E76\u4E25\u683C\u7981\u58F0\u4F11\u517B\uFF0C\u6839\u6CBB\u58F0\u5E26\u53D7\u635F\u3002" },
  { id: "vacation", name: "\u957F\u5047\u7597\u517B", icon: "\u{1F3DD}\uFE0F", target: ["burnout", "insomnia", "anxiety", "writer_block", "depression"], kind: "vacation", weeks: 3, upfrontCostBase: 5e3, weeklyCostBase: 800, desc: "\u505C\u5DE5 3 \u5468\u5F7B\u5E95\u79BB\u5F00\u5DE5\u4F5C\u53BB\u5EA6\u5047\u91C7\u98CE\uFF1A\u5927\u5E45\u6062\u590D\u4F53\u529B\u3001\u7F13\u89E3\u538B\u529B\u4E0E\u7075\u611F\u67AF\u7AED\uFF08\u91CD\u5EA6\u6291\u90C1/\u6210\u763E\u4EC5\u9760\u5EA6\u5047\u65E0\u6548\uFF09\u3002" }
];
var TREATMENT_MAP = Object.fromEntries(TREATMENTS.map((t) => [t.id, t]));

// src/game/projects.ts
var PRODUCER_ARCHETYPES = [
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
var PRODUCER_FIRST = ["\u6770\u514B", "\u9A6C\u5E93\u65AF", "\u91CC\u514B", "\u8BFA\u66FC", "\u4E54\u6CBB", "\u83AB\u7279", "\u6606\u897F", "\u7EB3\u4EC0", "\u8FC8\u5C14\u65AF", "\u7EF4\u5C3C", "\u6606\u6C40", "\u53F2\u8482\u592B", "\u7F57\u4F0A", "\u83F2\u5229\u666E", "\u7F57\u5FB7\u5C3C"];
var PRODUCER_LAST = ["\u83AB\u91CC\u68EE", "\u5170\u683C", "\u9C81\u5BBE", "\u65AF\u4F69\u514B\u7279", "\u9A6C\u4E01", "\u6208\u82AC", "\u743C\u65AF", "\u5E03\u6717", "\u54C8\u91CC\u68EE", "\u5965\u5E03\u83B1\u6069", "\u970D\u5170", "\u7F57\u65AF", "\u591A\u592B", "\u7F57\u4F2F\u8328", "\u51EF\u6069"];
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

// src/game/channels.ts
var RETAIL_CHANNELS = [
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
var CHANNEL_DEF_MAP = Object.fromEntries(RETAIL_CHANNELS.map((c) => [c.id, c]));

// src/game/staff.ts
var AGENT_STYLES = ["\u7A33\u5065\u578B", "\u8FDB\u653B\u578B", "\u521B\u4F5C\u578B", "\u6D41\u91CF\u578B"];
var HEAD_FOCUS = ["\u5747\u8861\u7ECF\u8425", "\u91D1\u66F2\u5BFC\u5411", "\u827A\u672F\u53E3\u7891", "\u65B0\u661F\u6316\u6398"];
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

// src/game/chartarchive.ts
var LZ = __toESM(require_lz_string());

// src/game/releases.ts
function news(s, title, tone, text, category = "player", icon) {
  s.news.unshift({ id: `nw${s.seq++}`, absWeek: s.date.absWeek, year: s.date.year, week: s.date.week, title, text, tone, icon, read: false, category });
  if (s.news.length > 160) s.news.length = 160;
}

// src/game/rivals.ts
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

// src/game/extras.ts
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

// src/game/sim.ts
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

// scripts/negot_test.ts
var d = newGame({ companyName: "\u8C08\u5224\u6D4B\u8BD5", color: "#333333", logo: 0, startYear: 1995, difficulty: "sandbox", seed: 123 });
for (const cand of d.scoutPool.slice(0, 6)) {
  const a = cand.artist;
  console.log(`
== ${a.name} tier=${cand.tier} writing=${Math.round(a.stats.writing)} traits=${a.traits.join(",")} fame=${a.fame}`);
  for (const type of ["full360", "recording", "management", "distribution"]) {
    const base = demandForType(cand, type);
    const fair = evaluateOffer(cand, base, d.label.fame);
    const harsh = evaluateOffer(cand, { ...base, advance: 0, royalty: 0.03, publishingShare: 0.6, bookingShare: 0.5, years: 10 }, d.label.fame);
    const harsh2 = evaluateOffer(cand, { ...base, advance: 500, royalty: 0.05, publishingShare: 0.2, bookingShare: 0.2, years: 8 }, d.label.fame);
    const gaga = evaluateOffer(cand, { type: "full360", advance: Math.round(base.advance * 2.2 / 500) * 500, royalty: Math.max(0.06, Math.round(base.royalty * 0.7 * 200) / 200), publishingShare: Math.min(0.55, Math.round((base.publishingShare + 0.07) * 100) / 100), bookingShare: Math.min(0.45, Math.round((base.bookingShare + 0.05) * 100) / 100), years: Math.min(10, Math.floor(base.years) + 2) }, d.label.fame);
    const rich = evaluateOffer(cand, { ...base, advance: Math.round(base.advance * 1.5 / 500) * 500, royalty: Math.max(0.03, base.royalty - 0.02), publishingShare: base.publishingShare + 0.05, bookingShare: base.bookingShare + 0.05, years: base.years + 1 }, d.label.fame);
    console.log(`  ${type}: fair=${fair.acceptance} gaga=${gaga.acceptance} rich=${rich.acceptance} harsh=${harsh.acceptance} harsh2=${harsh2.acceptance}`);
  }
}
