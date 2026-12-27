/* 形象定制：非像素风扁平矢量人物的可选项、SVG 绘制与随机造型 */
import { AvatarLook, GenreId } from './types';
import { Rng } from './rng';
import { genreFamilyOf } from './genres';

export const SKINS = [
  { color: '#f9dcc9', shadow: '#e9bda5', name: '瓷白' },
  { color: '#f2c6a5', shadow: '#dfa988', name: '暖杏' },
  { color: '#e0a680', shadow: '#c98a66', name: '蜜桃' },
  { color: '#c2855c', shadow: '#a76c47', name: '小麦' },
  { color: '#96603f', shadow: '#7c4c30', name: '古铜' },
  { color: '#69412c', shadow: '#54311f', name: '深棕' },
];

export const HAIR_COLORS = [
  { color: '#241a16', name: '乌黑' },
  { color: '#4a2f21', name: '深棕' },
  { color: '#7a4a2a', name: '栗棕' },
  { color: '#b07a3a', name: '蜂蜜金' },
  { color: '#e4c06a', name: '铂金' },
  { color: '#b84a2c', name: '姜红' },
  { color: '#8a8f98', name: '银灰' },
  { color: '#e9e4dc', name: '雪白' },
  { color: '#3f6fb5', name: '电光蓝' },
  { color: '#c2569a', name: '摇滚粉' },
];

export const HAIR_STYLES = ['利落短发', '复古背头', '极简寸头', '蓬松爆炸头', '中分长发', '长直发', '大波浪', '高马尾', '双丸子头', '脏辫', '狼尾鲻鱼头', '丸子头', '莫西干', '齐耳波波头'];
export const FACES = ['鹅蛋脸', '圆脸', '方脸', '心形脸'];
export const EYES = ['自然', '温柔', '锐利', '笑眼', '魅惑'];
export const MOUTHS = ['微笑', '自信露齿', '酷酷平嘴', '惊讶', '浅笑', '坏笑'];
export const FACIAL_HAIRS = ['无', '小胡子', '山羊胡', '络腮胡', '八字胡'];
export const GLASSES = ['无', '圆框眼镜', '方框眼镜', '墨镜', '飞行员墨镜'];
export const HATS = ['无', '软呢帽', '棒球帽', '贝雷帽', '牛仔帽', '毛线帽', '发带'];
export const OUTFITS = ['西装外套', '皮夹克', '丹宁外套', '简约 T 恤', '亮片演出服', '连帽卫衣', '复古大翻领衬衫', '长风衣', '无袖背心', '舞台斗篷'];
export const OUTFIT_COLORS = [
  { main: '#b53a34', dark: '#7e211d', light: '#e8b1a5', name: '绯红' },
  { main: '#2d466e', dark: '#1a2a45', light: '#b8c7e0', name: '午夜蓝' },
  { main: '#d39a2c', dark: '#9a6a14', light: '#f5dfa6', name: '芥末黄' },
  { main: '#1f7a75', dark: '#11504c', light: '#a9ded9', name: '孔雀绿' },
  { main: '#6d3f99', dark: '#472464', light: '#d3bcec', name: '葡萄紫' },
  { main: '#d95f8a', dark: '#9e355e', light: '#f8c4d7', name: '玫瑰粉' },
  { main: '#232126', dark: '#0f0e11', light: '#8a8791', name: '墨黑' },
  { main: '#ece2cf', dark: '#b7a98d', light: '#94826a', name: '象牙白' },
  { main: '#4e7a3a', dark: '#2f5122', light: '#c0d9ae', name: '森林绿' },
  { main: '#d66a28', dark: '#9b430f', light: '#f6c29d', name: '落日橙' },
];
export const ACCESSORIES = ['无', '耳环', '金链子', '耳机', '围巾', '波洛领带', '星形徽章'];
export const BGS = [
  { from: '#f4e3c3', to: '#e8c58f', name: '奶油唱片' },
  { from: '#f6c7b4', to: '#e88e7c', name: '珊瑚' },
  { from: '#c7e6da', to: '#8cc7b4', name: '薄荷汽水' },
  { from: '#bcd9f2', to: '#7fb0dc', name: '晴空' },
  { from: '#d9cdf3', to: '#ad9ae0', name: '薰衣草' },
  { from: '#f2dc9e', to: '#d9b45b', name: '芥末舞台' },
  { from: '#3b3f52', to: '#1e2131', name: '夜店霓虹' },
  { from: '#f4a6c2', to: '#d96b97', name: '玫瑰热浪' },
  { from: '#a9cf9d', to: '#6c9d67', name: '森林清晨' },
  { from: '#f7b27a', to: '#e2704d', name: '落日胶卷' },
];

export function randomLook(rng: Rng): AvatarLook {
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
    bg: rng.int(0, BGS.length - 1),
  };
}

export function randomCover(rng: Rng): { palette: number; pattern: number; font: number; shape: number } {
  return { palette: rng.int(0, COVER_PALETTES.length - 1), pattern: rng.int(0, 11), font: rng.int(0, 3), shape: rng.int(0, 3) };
}

export const COVER_PALETTES = [
  { name: '绯红唱片', bg: '#b3322b', fg: '#f6e3c5', accent: '#1f1a17' },
  { name: '午夜爵士', bg: '#1c2440', fg: '#f2d8a7', accent: '#c14b3a' },
  { name: '加州落日', bg: '#f08a3c', fg: '#2a1c35', accent: '#fbd87f' },
  { name: '薄荷电台', bg: '#b9e3d2', fg: '#1d4a44', accent: '#f28c7a' },
  { name: '金黄放克', bg: '#e8b02e', fg: '#2b1c0e', accent: '#a83d22' },
  { name: '迪斯科粉', bg: '#e2569b', fg: '#fff4dc', accent: '#5b2a86' },
  { name: '黑白胶片', bg: '#e9e4d8', fg: '#161514', accent: '#c53a2c' },
  { name: '霓虹 synth', bg: '#1a1038', fg: '#ffe45e', accent: '#ff4fa3' },
  { name: '森林民谣', bg: '#3f5f43', fg: '#f1e4bf', accent: '#dba64a' },
  { name: '天际蓝调', bg: '#3f84c4', fg: '#fff7e6', accent: '#f2b33d' },
  { name: '紫雨', bg: '#4c2b78', fg: '#f5d1ef', accent: '#ff8a5c' },
  { name: '砖墙朋克', bg: '#d8c7a9', fg: '#1c1714', accent: '#d43e2f' },
  { name: '电子青', bg: '#0f3d3e', fg: '#7ef0d4', accent: '#ff6b6b' },
  { name: '蜜桃丝绒', bg: '#f3c1a9', fg: '#5a2238', accent: '#8f3f6b' },
  { name: '金属银', bg: '#8a919c', fg: '#14151a', accent: '#e3c34b' },
  { name: '午夜酒红', bg: '#4a1626', fg: '#f3d9b1', accent: '#c9973f' },
];

/* ------------------------------- SVG 绘制 ------------------------------- */

type Part = string;

function hairBack(look: AvatarLook, hc: string, hd: string): Part {
  const s = look.hair;
  switch (s) {
    case 4: // 中分长发
    case 5: // 长直发
      return `<path d="M26 54 C24 26 42 16 60 16 C78 16 96 26 94 54 L98 98 Q88 104 82 96 L80 58 L40 58 L38 96 Q32 104 22 98 Z" fill="${hc}"/><path d="M28 64 C30 42 46 30 60 30 C74 30 90 42 92 64 L92 74 L88 42 Q74 26 60 26 Q46 26 32 42 L28 74 Z" fill="${hd}" opacity=".35"/>`;
    case 6: // 大波浪
      return `<path d="M24 54 C22 26 42 14 60 14 C78 14 98 26 96 54 Q104 68 94 80 Q102 94 89 104 Q78 108 75 95 L78 56 L42 56 L45 95 Q42 108 31 104 Q18 94 26 80 Q16 68 24 54 Z" fill="${hc}"/>`;
    case 7: // 高马尾
      return `<path d="M78 30 C95 26 103 43 99 58 C108 68 101 84 107 97 C94 93 90 80 86 68 C82 56 86 46 76 43 Z" fill="${hc}"/><path d="M30 56 C28 28 44 17 60 17 C76 17 92 28 90 56 L89 64 L85 44 Q60 34 35 44 L31 64 Z" fill="${hc}"/>`;
    case 8: // 双丸子
      return `<circle cx="30" cy="26" r="12" fill="${hc}"/><circle cx="90" cy="26" r="12" fill="${hc}"/><path d="M31 54 C29 28 44 18 60 18 C76 18 91 28 89 54 L86 46 Q60 34 34 46 Z" fill="${hc}"/>`;
    case 9: // 脏辫
      return `<path d="M28 52 C26 26 42 14 60 14 C78 14 94 26 92 52 L97 72 Q92 78 88 68 L87 86 Q81 92 77 82 L79 58 L41 58 L43 82 Q39 92 33 86 L32 68 Q28 78 23 72 Z" fill="${hc}"/>`;
    case 10: // 狼尾
      return `<path d="M29 54 C27 26 43 16 60 16 C77 16 93 26 91 54 L95 82 Q88 86 84 74 L81 58 L39 58 L36 74 Q32 86 25 82 Z" fill="${hc}"/>`;
    case 13: // 波波头
      return `<path d="M26 55 C24 28 42 17 60 17 C78 17 96 28 94 55 L95 76 Q88 83 81 76 L80 58 L40 58 L39 76 Q32 83 25 76 Z" fill="${hc}"/>`;
    default:
      return '';
  }
}

function hairFront(look: AvatarLook, hc: string, hd: string): Part {
  const s = look.hair;
  switch (s) {
    case 0: // 利落短发
      return `<path d="M31 54 C28 28 44 18 62 18 C78 18 91 28 89 53 Q83 40 72 37 Q58 44 43 38 Q35 41 31 54 Z" fill="${hc}"/><path d="M64 20 Q80 24 87 46" stroke="${hd}" stroke-width="3" fill="none" opacity=".5"/>`;
    case 1: // 复古背头
      return `<path d="M31 54 C28 30 42 17 61 16 C80 15 92 30 89 54 Q86 40 76 34 Q56 30 40 39 Q34 42 31 54 Z" fill="${hc}"/><path d="M42 36 Q58 24 80 32" stroke="${hd}" stroke-width="2.5" fill="none" opacity=".55"/><path d="M58 22 Q70 22 82 32" stroke="#ffffff" stroke-width="2" fill="none" opacity=".25"/>`;
    case 2: // 寸头
      return `<path d="M33 48 C33 26 46 19 60 19 C74 19 87 26 87 48 Q76 35 60 35 Q44 35 33 48 Z" fill="${hc}" opacity=".9"/><path d="M40 34 Q60 24 80 34" stroke="${hd}" stroke-width="2" fill="none" opacity=".45"/>`;
    case 3: // 爆炸头
      return `<g fill="${hc}"><circle cx="60" cy="30" r="20"/><circle cx="38" cy="40" r="17"/><circle cx="82" cy="40" r="17"/><circle cx="30" cy="59" r="11"/><circle cx="90" cy="59" r="11"/><circle cx="48" cy="24" r="12"/><circle cx="72" cy="24" r="12"/></g><path d="M40 38 Q52 30 64 36 Q74 28 84 38" stroke="${hd}" stroke-width="2.5" fill="none" opacity=".4"/>`;
    case 4: // 中分长发
    case 5: // 长直发
      return `<path d="M31 52 C29 30 44 18 60 18 C76 18 91 30 89 52 Q83 38 72 34 Q66 32 60 42 Q54 32 48 34 Q37 38 31 52 Z" fill="${hc}"/><path d="M60 20 L60 40" stroke="${hd}" stroke-width="2" opacity=".5"/>`;
    case 6: // 大波浪
      return `<path d="M30 52 C28 28 44 16 60 16 C76 16 92 28 90 52 Q84 38 74 34 Q68 40 62 34 Q58 40 52 34 Q42 38 34 44 Z" fill="${hc}"/><path d="M38 34 Q50 26 58 32 Q68 24 82 34" stroke="${hd}" stroke-width="2.2" fill="none" opacity=".45"/>`;
    case 7: // 高马尾
      return `<path d="M31 53 C29 28 45 17 61 17 C77 17 91 28 89 53 Q82 38 70 34 Q52 34 40 40 Q34 44 31 53 Z" fill="${hc}"/>`;
    case 8: // 双丸子
      return `<path d="M31 53 C29 28 45 18 60 18 C75 18 91 28 89 53 Q82 40 70 37 Q50 40 36 42 Z" fill="${hc}"/>`;
    case 9: // 脏辫
      return `<path d="M30 52 C29 28 44 16 60 16 C76 16 91 28 90 52 Q82 40 70 37 L66 44 L62 36 Q50 36 42 42 L38 38 Q33 44 30 52 Z" fill="${hc}"/><path d="M44 24 L42 36 M56 20 L56 34 M68 20 L70 34 M80 26 L80 38" stroke="${hd}" stroke-width="2.2" opacity=".5"/>`;
    case 10: // 狼尾
      return `<path d="M31 53 C29 28 44 17 60 17 C76 17 91 28 89 53 Q83 38 72 35 L64 44 L58 34 Q46 36 36 44 Z" fill="${hc}"/><path d="M64 20 L70 36" stroke="${hd}" stroke-width="2" opacity=".45"/>`;
    case 11: // 丸子头
      return `<circle cx="60" cy="14" r="10" fill="${hc}"/><path d="M31 53 C29 28 45 19 60 19 C75 19 91 28 89 53 Q82 38 70 35 Q52 36 36 42 Z" fill="${hc}"/><path d="M48 18 Q60 26 72 18" stroke="${hd}" stroke-width="2.2" fill="none" opacity=".5"/>`;
    case 12: // 莫西干
      return `<path d="M44 40 Q46 18 60 8 Q74 18 76 40 Q68 30 60 28 Q52 30 44 40 Z" fill="${hc}"/><path d="M36 48 Q36 34 46 34 L44 46 Z M84 48 Q84 34 74 34 L76 46 Z" fill="${hd}" opacity=".5"/>`;
    case 13: // 波波头
      return `<path d="M31 53 C29 28 45 18 60 18 C75 18 91 28 89 53 Q84 40 72 36 Q54 42 38 38 Z" fill="${hc}"/>`;
    default:
      return '';
  }
}

function facePath(face: number): string {
  switch (face) {
    case 1: return 'M37 51 C37 33 47 26 60 26 C73 26 83 33 83 51 C83 67 73 77 60 77 C47 77 37 67 37 51 Z'; // 圆
    case 2: return 'M36 49 C36 32 47 26 60 26 C73 26 84 32 84 49 L83 63 Q81 74 70 77 L50 77 Q39 74 37 63 Z'; // 方
    case 3: return 'M35 50 C35 31 47 25 60 26 C73 25 85 31 85 50 Q84 68 60 80 Q36 68 35 50 Z'; // 心形
    default: return 'M37 51 C37 32 47 25 60 25 C73 25 83 32 83 51 C83 67 72 77 60 77 C48 77 37 67 37 51 Z';
  }
}

function eyesSvg(look: AvatarLook): Part {
  const e = look.eyes;
  const lx = 49, rx = 71, y = 51;
  const eye = (x: number, flip: number) => {
    switch (e) {
      case 1: // 温柔下垂
        return `<path d="M${x - 6} ${y - 1} Q${x} ${y + 5 + flip} ${x + 6} ${y - 1}" stroke="#241a16" stroke-width="2.4" fill="none" stroke-linecap="round"/><circle cx="${x}" cy="${y + 1}" r="2.9" fill="#241a16"/><circle cx="${x - 1}" cy="${y}" r="0.9" fill="#fff"/>`;
      case 2: // 锐利上扬
        return `<path d="M${x - 6} ${y + 2 - flip} L${x + 6} ${y - 2 + flip} L${x + 3} ${y + 3 + flip} L${x - 4} ${y + 3 - flip} Z" fill="#241a16"/><circle cx="${x}" cy="${y + 1}" r="1" fill="#fff"/>`;
      case 3: // 笑眼
        return `<path d="M${x - 6} ${y + 2} Q${x} ${y - 5} ${x + 6} ${y + 2}" stroke="#241a16" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
      case 4: // 魅惑（眼线）
        return `<path d="M${x - 7} ${y - 1} Q${x} ${y - 6 + flip} ${x + 7} ${y - 2 + flip}" stroke="#241a16" stroke-width="2.8" fill="none" stroke-linecap="round"/><circle cx="${x}" cy="${y + 1}" r="3.2" fill="#241a16"/><circle cx="${x - 1.2}" cy="${y - 0.2}" r="1" fill="#fff"/><path d="M${x + (flip ? 7 : -7)} ${y - 2} L${x + (flip ? 11 : -11)} ${y - 5}" stroke="#241a16" stroke-width="1.8" stroke-linecap="round"/>`;
      default: // 自然
        return `<ellipse cx="${x}" cy="${y}" rx="3.4" ry="3.8" fill="#241a16"/><circle cx="${x - 1}" cy="${y - 1.2}" r="1.1" fill="#fff"/>`;
    }
  };
  return `${eye(lx, 0)}${eye(rx, 1)}<path d="M43 45 Q49 42 55 44" stroke="#3a2a1f" stroke-width="2" fill="none" stroke-linecap="round" opacity=".75"/><path d="M65 44 Q71 42 77 45" stroke="#3a2a1f" stroke-width="2" fill="none" stroke-linecap="round" opacity=".75"/>`;
}

function mouthSvg(look: AvatarLook): Part {
  const m = look.mouth;
  const y = 65;
  switch (m) {
    case 1: // 自信露齿
      return `<path d="M51 ${y} Q60 ${y + 7} 69 ${y} Q60 ${y + 1.5} 51 ${y} Z" fill="#fff" stroke="#8c3b34" stroke-width="1.6"/><path d="M51 ${y} Q60 ${y + 9} 69 ${y}" stroke="#8c3b34" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
    case 2: // 酷酷平嘴
      return `<path d="M53 ${y + 1} L67 ${y + 1}" stroke="#7a3a33" stroke-width="2.4" stroke-linecap="round"/>`;
    case 3: // 惊讶
      return `<ellipse cx="60" cy="${y + 2}" rx="3.4" ry="4.2" fill="#7a3a33"/>`;
    case 4: // 浅笑
      return `<path d="M54 ${y + 1} Q60 ${y + 4.5} 66 ${y + 1}" stroke="#8c3b34" stroke-width="2.2" fill="none" stroke-linecap="round"/>`;
    case 5: // 坏笑
      return `<path d="M52 ${y + 2} Q60 ${y + 6} 69 ${y - 1}" stroke="#8c3b34" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M67 ${y - 3} L71 ${y - 2}" stroke="#8c3b34" stroke-width="1.8" stroke-linecap="round"/>`;
    default: // 微笑
      return `<path d="M52 ${y} Q60 ${y + 6.5} 68 ${y}" stroke="#8c3b34" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
  }
}

function facialHairSvg(look: AvatarLook, hc: string): Part {
  switch (look.facialHair) {
    case 1: // 小胡子
      return `<path d="M51 61 Q55 58 60 60 Q65 58 69 61 Q64 63 60 62 Q56 63 51 61 Z" fill="${hc}"/>`;
    case 2: // 山羊胡
      return `<path d="M55 71 Q60 70 65 71 Q63 78 60 79 Q57 78 55 71 Z" fill="${hc}"/><path d="M54 62 Q60 60 66 62" stroke="${hc}" stroke-width="2" fill="none"/>`;
    case 3: // 络腮胡
      return `<path d="M37 55 Q39 73 52 77 Q56 71 60 71 Q64 71 68 77 Q81 73 83 55 Q80 66 72 68 Q66 65 60 65 Q54 65 48 68 Q40 66 37 55 Z" fill="${hc}" opacity=".92"/><path d="M52 61 Q60 59 68 61 Q64 64 60 63 Q56 64 52 61 Z" fill="${hc}"/>`;
    case 4: // 八字胡
      return `<path d="M50 62 Q55 57 60 60 Q65 57 70 62 Q66 62 62 61 Q60 63 58 61 Q54 62 50 62 Z" fill="${hc}"/>`;
    default:
      return '';
  }
}

function glassesSvg(look: AvatarLook): Part {
  const g = look.glasses;
  const frame = '#231b18';
  if (g === 1) return `<g fill="none" stroke="${frame}" stroke-width="2"><circle cx="49" cy="51" r="8.5"/><circle cx="71" cy="51" r="8.5"/><path d="M57.5 51 Q60 49 62.5 51"/><path d="M40.5 50 L36 48"/><path d="M79.5 50 L84 48"/></g>`;
  if (g === 2) return `<g fill="none" stroke="${frame}" stroke-width="2.2"><rect x="40" y="43" width="18" height="15" rx="3"/><rect x="62" y="43" width="18" height="15" rx="3"/><path d="M58 50 L62 50"/><path d="M40 48 L36 46"/><path d="M80 48 L84 46"/></g>`;
  if (g === 3) return `<g><rect x="38" y="43" width="21" height="15" rx="5" fill="#1a1718"/><rect x="61" y="43" width="21" height="15" rx="5" fill="#1a1718"/><path d="M59 49 L61 49" stroke="#1a1718" stroke-width="3"/><path d="M38 47 L34 45 M82 47 L86 45" stroke="#1a1718" stroke-width="2.4"/><path d="M43 46 L48 46" stroke="#fff" stroke-width="1.6" opacity=".35"/><path d="M66 46 L71 46" stroke="#fff" stroke-width="1.6" opacity=".35"/></g>`;
  if (g === 4) return `<g><path d="M37 44 Q47 40 58 46 Q60 48 62 46 Q73 40 83 44 L82 53 Q76 62 66 58 Q61 55 60 50 Q59 55 54 58 Q44 62 38 53 Z" fill="#2a2f3a" opacity=".86"/><path d="M60 46 L60 50" stroke="#c9a03c" stroke-width="2"/></g>`;
  return '';
}

function hatSvg(look: AvatarLook, colorMain: string, colorDark: string): Part {
  switch (look.hat) {
    case 1: // 软呢帽
      return `<path d="M25 34 Q60 44 95 34 Q94 40 84 41 L36 41 Q26 40 25 34 Z" fill="#2a2320"/><path d="M40 36 L43 20 Q60 14 77 20 L80 36 Q60 40 40 36 Z" fill="#3a2f2a"/><path d="M41 31 Q60 35 79 31 L79 35 Q60 39 41 35 Z" fill="#a3302a"/>`;
    case 2: // 棒球帽
      return `<path d="M34 38 C34 20 46 14 60 14 C74 14 86 22 86 38 Z" fill="${colorMain}"/><path d="M84 34 Q102 34 104 42 Q94 43 82 40 Z" fill="${colorDark}"/><path d="M60 15 L60 24" stroke="${colorDark}" stroke-width="2"/><circle cx="60" cy="15" r="2" fill="${colorDark}"/>`;
    case 3: // 贝雷帽
      return `<path d="M34 36 C30 22 48 12 64 15 C80 18 92 26 86 36 Q64 30 34 36 Z" fill="${colorMain}"/><path d="M62 14 Q68 8 72 12" stroke="${colorDark}" stroke-width="2.4" fill="none"/>`;
    case 4: // 牛仔帽
      return `<path d="M18 32 Q38 42 44 28 Q60 22 76 28 Q82 42 102 32 Q94 44 80 42 L40 42 Q26 44 18 32 Z" fill="#8a5a2b"/><path d="M43 30 Q46 14 60 13 Q74 14 77 30 Q60 36 43 30 Z" fill="#a06b36"/><path d="M44 27 Q60 32 76 27 L76 31 Q60 36 44 31 Z" fill="#4a2f1a"/>`;
    case 5: // 毛线帽
      return `<path d="M34 40 C34 22 46 14 60 14 C74 14 86 22 86 40 Z" fill="${colorMain}"/><rect x="33" y="36" width="54" height="8" rx="4" fill="${colorDark}"/><circle cx="60" cy="12" r="5" fill="${colorDark}"/><path d="M42 22 L40 36 M52 18 L51 34 M68 18 L69 34 M78 22 L80 36" stroke="#ffffff" stroke-width="1.4" opacity=".25"/>`;
    case 6: // 发带
      return `<path d="M32 38 Q60 30 88 38 L88 44 Q60 36 32 44 Z" fill="${colorMain}"/><path d="M86 40 Q96 36 98 48 Q92 50 88 44 Z" fill="${colorDark}"/>`;
    default:
      return '';
  }
}

function outfitSvg(look: AvatarLook): Part {
  const c = OUTFIT_COLORS[look.outfitColor % OUTFIT_COLORS.length];
  const skin = SKINS[look.skin % SKINS.length];
  const o = look.outfit;
  const body = `<path d="M32 120 C33 101 44 92 60 92 C76 92 87 101 88 120 Z" fill="__MAIN__"/>`;
  switch (o) {
    case 0: // 西装外套
      return `<path d="M30 120 C31 99 44 91 60 91 C76 91 89 99 90 120 Z" fill="${c.dark}"/><path d="M48 92 L60 108 L72 92 L76 120 L44 120 Z" fill="${c.main}"/><path d="M60 107 L54 120 L66 120 Z" fill="${c.light}"/><path d="M52 93 L48 104 L55 100 Z M68 93 L72 104 L65 100 Z" fill="${c.dark}"/>`;
    case 1: // 皮夹克
      return `<path d="M29 120 C30 99 44 90 60 90 C76 90 90 99 91 120 Z" fill="#1e1c1f"/><path d="M44 94 Q60 102 76 94 L78 120 L70 120 L70 102 L50 102 L50 120 L42 120 Z" fill="#2c2a2e"/><path d="M46 93 L60 107 L74 93" stroke="#c9c9cf" stroke-width="1.6" fill="none"/><circle cx="60" cy="110" r="1.3" fill="#c9c9cf"/><path d="M48 100 L53 102 M72 100 L67 102" stroke="#c9c9cf" stroke-width="1.4"/>`;
    case 2: // 丹宁外套
      return `<path d="M30 120 C31 99 44 91 60 91 C76 91 89 99 90 120 Z" fill="#3f6a9e"/><path d="M46 92 L56 100 L60 106 L64 100 L74 92 L76 120 L44 120 Z" fill="#4f7fb8"/><path d="M52 98 L50 118 M68 98 L70 118" stroke="#e2b45a" stroke-width="1.3" stroke-dasharray="2 2"/><path d="M48 93 L56 102 M72 93 L64 102" stroke="#2f5480" stroke-width="2"/>`;
    case 3: // 简约 T 恤
      return `<path d="M33 120 C34 102 45 93 60 93 C75 93 86 102 87 120 Z" fill="${c.main}"/><path d="M51 93 Q60 100 69 93" stroke="${c.dark}" stroke-width="2.4" fill="none"/><path d="M40 103 Q44 100 47 104 M76 108 L72 112" stroke="${c.light}" stroke-width="1.6" opacity=".7"/>`;
    case 4: // 亮片演出服
      return `<path d="M31 120 C32 100 45 92 60 92 C75 92 88 100 89 120 Z" fill="${c.main}"/><path d="M48 93 L60 109 L72 93 L75 120 L45 120 Z" fill="${c.dark}"/><g fill="${c.light}"><circle cx="44" cy="102" r="1.4"/><circle cx="54" cy="112" r="1.2"/><circle cx="62" cy="99" r="1.4"/><circle cx="68" cy="111" r="1.3"/><circle cx="78" cy="104" r="1.4"/><circle cx="48" cy="115" r="1.1"/><circle cx="80" cy="115" r="1.1"/><circle cx="60" cy="116" r="1.2"/></g><path d="M40 95 L60 104 L80 95" stroke="${c.light}" stroke-width="1.8" fill="none" opacity=".8"/>`;
    case 5: // 连帽卫衣
      return `<path d="M28 120 C29 98 44 90 60 90 C76 90 91 98 92 120 Z" fill="${c.main}"/><path d="M44 93 Q60 82 76 93 Q68 99 60 97 Q52 99 44 93 Z" fill="${c.dark}"/><path d="M54 99 L53 112 M66 99 L67 112" stroke="${c.light}" stroke-width="2" stroke-linecap="round"/><path d="M46 111 L58 114 L58 120 L46 120 Z M74 111 L62 114 L62 120 L74 120 Z" fill="${c.dark}" opacity=".55"/>`;
    case 6: // 复古大翻领衬衫
      return `<path d="M31 120 C32 100 44 92 60 92 C76 92 88 100 89 120 Z" fill="${c.main}"/><path d="M47 92 L60 104 L73 92 L82 100 L73 109 L60 99 L47 109 L38 100 Z" fill="${c.light}"/><path d="M60 104 L60 120" stroke="${c.dark}" stroke-width="1.6"/><circle cx="60" cy="109" r="1.2" fill="${c.dark}"/><circle cx="60" cy="115" r="1.2" fill="${c.dark}"/>`;
    case 7: // 长风衣
      return `<path d="M29 120 C30 98 44 90 60 90 C76 90 90 98 91 120 Z" fill="${c.main}"/><path d="M44 94 L60 104 L76 94 L82 120 L38 120 Z" fill="${c.dark}" opacity=".55"/><path d="M46 92 L60 108 L74 92" stroke="${c.light}" stroke-width="2" fill="none"/><path d="M42 110 L78 110" stroke="${c.light}" stroke-width="2.4"/><rect x="57" y="107" width="6" height="6" rx="1" fill="${c.light}"/>`;
    case 8: // 无袖背心
      return `<path d="M35 120 C36 103 46 94 60 94 C74 94 84 103 85 120 Z" fill="${c.main}"/><path d="M36 98 Q44 92 50 95 L50 103 Q42 102 38 112 Z M84 98 Q76 92 70 95 L70 103 Q78 102 82 112 Z" fill="${skin.color}"/><path d="M50 95 Q60 103 70 95" stroke="${c.dark}" stroke-width="2.4" fill="none"/>`;
    default: // 舞台斗篷
      return `<path d="M24 120 C27 97 44 88 60 88 C76 88 93 97 96 120 Z" fill="${c.main}"/><path d="M46 91 Q60 99 74 91 L72 105 L48 105 Z" fill="${c.light}"/><path d="M60 106 L54 120 L66 120 Z" fill="${c.dark}"/><path d="M36 104 L41 118 M84 104 L79 118" stroke="${c.light}" stroke-width="1.6" opacity=".7"/>`;
  }
}

function accessorySvg(look: AvatarLook): Part {
  const c = OUTFIT_COLORS[look.outfitColor % OUTFIT_COLORS.length];
  switch (look.accessory) {
    case 1: // 耳环
      return `<circle cx="35" cy="60" r="2.4" fill="#f0c24b"/><circle cx="85" cy="60" r="2.4" fill="#f0c24b"/><circle cx="85" cy="64" r="1.6" fill="#f0c24b"/>`;
    case 2: // 金链子
      return `<path d="M46 94 Q60 108 74 94" stroke="#f0c24b" stroke-width="3" fill="none" stroke-linecap="round" stroke-dasharray="1 4"/><circle cx="60" cy="105" r="4" fill="#f0c24b" stroke="#a87a1e" stroke-width="1.2"/><text x="60" y="107.6" text-anchor="middle" font-size="5.4" font-weight="700" fill="#7c5710">$</text>`;
    case 3: // 耳机挂脖
      return `<path d="M43 97 Q60 110 77 97" stroke="#2b2b31" stroke-width="3" fill="none"/><rect x="37" y="93" width="9" height="13" rx="4" fill="#d0453c"/><rect x="74" y="93" width="9" height="13" rx="4" fill="#d0453c"/>`;
    case 4: // 围巾
      return `<path d="M41 93 Q60 104 79 93 L82 99 Q60 112 38 99 Z" fill="${c.light}"/><path d="M68 104 L72 120 L62 120 L62 106 Z" fill="${c.light}"/><path d="M46 97 Q60 106 74 97" stroke="${c.dark}" stroke-width="1.4" fill="none" opacity=".55"/>`;
    case 5: // 波洛领带
      return `<path d="M46 93 L60 106 L74 93" stroke="${c.dark}" stroke-width="1.6" fill="none"/><path d="M60 106 L57 120 L63 120 Z" fill="${c.dark}"/><circle cx="60" cy="106" r="3" fill="#4fd1c5" stroke="#e2b45a" stroke-width="1.2"/>`;
    case 6: // 星形徽章
      return `<path d="M76 104 L78 108 L82 108.6 L79 111.4 L79.8 115.4 L76 113.4 L72.2 115.4 L73 111.4 L70 108.6 L74 108 Z" fill="#f0c24b" stroke="#a87a1e" stroke-width="0.8"/>`;
    default:
      return '';
  }
}

export function avatarSvgInner(look: AvatarLook, view: 'full' | 'bust' = 'full'): string {
  const skin = SKINS[look.skin % SKINS.length];
  const hair = HAIR_COLORS[look.hairColor % HAIR_COLORS.length];
  const c = OUTFIT_COLORS[look.outfitColor % OUTFIT_COLORS.length];
  const bg = BGS[look.bg % BGS.length];
  const hc = hair.color;
  const hd = look.hairColor === 7 || look.hairColor === 8 ? '#b9bcc4' : '#16100d';
  let body = outfitSvg(look);
  if (look.hat === 1 || look.hat === 4) body = body; // noop
  return `
    <defs>
      <linearGradient id="bg${look.bg}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="${bg.from}"/><stop offset="1" stop-color="${bg.to}"/>
      </linearGradient>
    </defs>
    <rect x="0" y="0" width="120" height="120" fill="url(#bg${look.bg})"/>
    <circle cx="60" cy="64" r="42" fill="#ffffff" opacity=".16"/>
    ${view === 'bust' ? '' : hairBack(look, hc, hd)}
    ${view === 'bust' ? '' : body}
    <rect x="53" y="72" width="14" height="15" rx="5" fill="${skin.shadow}"/>
    <ellipse cx="36.5" cy="55" rx="3.4" ry="4.6" fill="${skin.color}"/>
    <ellipse cx="83.5" cy="55" rx="3.4" ry="4.6" fill="${skin.color}"/>
    <path d="${facePath(look.face)}" fill="${skin.color}"/>
    <path d="M42 67 Q46 73 52 75" stroke="${skin.shadow}" stroke-width="1.4" fill="none" opacity=".5"/>
    ${eyesSvg(look)}
    <path d="M60 54 L58.4 60.5 L61 61" stroke="${skin.shadow}" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity=".8"/>
    ${facialHairSvg(look, hc)}
    ${mouthSvg(look)}
    ${hairFront(look, hc, hd)}
    ${glassesSvg(look)}
    ${hatSvg(look, c.main, c.dark)}
    ${accessorySvg(look)}
  `;
}

/* ------------------------------- 智能封面适配（按作品名 / 艺人名 / 流派 / 年代） ------------------------------- */

export interface CoverThemeDef {
  id: string; name: string; keywords: string[];
  palettes: number[]; patterns: number[]; fonts: number[];
}

/** 语义主题 → 配色 / 图案 / 字体候选（palettes 对应 COVER_PALETTES 下标；patterns: 0 唱片 1 落日 2 斜纹 3 网格 4 波点 5 声波 6 几何 7 磁带 8 同心圆 9 菱形 10 巨字 11 色块） */
export const COVER_THEMES: CoverThemeDef[] = [
  { id: 'night', name: '夜曲 · 月与星', keywords: ['夜', '月', '星', '梦', '银河', '晚', '深夜', '寂寞', '月光', '月亮', 'midnight', 'moon', 'star', 'night', 'dream', 'afterglow', ' dusk', 'twilight'], palettes: [1, 7, 15, 10], patterns: [8, 0, 4, 11], fonts: [0, 2] },
  { id: 'love', name: '热恋 · 心动', keywords: ['爱', '恋', '心', '情', '吻', '甜', '告白', '初恋', '热恋', '蜜', 'love', 'heart', 'kiss', 'honey', 'baby', 'dear', 'miss', 'lover', 'crush'], palettes: [5, 13, 0, 3], patterns: [8, 4, 6, 1], fonts: [0, 2] },
  { id: 'fire', name: '烈火 · 燃', keywords: ['火', '焰', '燃', '热', '血', '烈', '红', '赤', '狂', 'fire', 'burn', 'hot', 'flame', 'wild', 'crazy', 'fever', 'blaze'], palettes: [0, 2, 4, 15], patterns: [1, 2, 5, 9], fonts: [1, 2] },
  { id: 'summer', name: '盛夏 · 阳光', keywords: ['夏', '阳', '晴', '光', '晨', '早', '金', '日', '暖', 'sun', 'summer', 'light', 'golden', 'day', 'shine', 'morning', 'holiday', 'beach'], palettes: [2, 4, 9, 13], patterns: [1, 6, 4, 8], fonts: [1, 0] },
  { id: 'ocean', name: '海与雨 · 风', keywords: ['海', '蓝', '雨', '风', '河', '浪', '潮', '水', '天', '云', 'ocean', 'sea', 'blue', 'rain', 'wind', 'wave', 'river', 'sky', 'cloud', 'storm'], palettes: [9, 12, 3, 7], patterns: [5, 8, 1, 11], fonts: [0, 2] },
  { id: 'nature', name: '花草 · 山林', keywords: ['花', '春', '森', '树', '草', '叶', '山', '田', '野', '绿', '樱', '玫瑰', 'flower', 'spring', 'forest', 'tree', 'green', 'garden', 'rose', 'bloom'], palettes: [8, 3, 13, 2], patterns: [4, 1, 8, 11], fonts: [0, 2] },
  { id: 'winter', name: '雪与霜 · 冷', keywords: ['雪', '冬', '冷', '霜', '冰', '白', 'silver', 'white', 'snow', 'winter', 'cold', 'ice', 'frozen', 'frost'], palettes: [14, 6, 9, 3], patterns: [9, 3, 11, 8], fonts: [0, 3] },
  { id: 'retro', name: '旧时光 · 回忆', keywords: ['旧', '老', '回忆', '时光', '从前', '年代', '往事', '故事', '胶片', 'retro', 'old', 'memory', 'yesterday', 'time', 'classic', 'past', 'vintage', 'story'], palettes: [6, 11, 15, 1], patterns: [7, 2, 11, 0], fonts: [0, 2] },
  { id: 'city', name: '都市 · 霓虹', keywords: ['街', '城', '都', '霓虹', '赛博', '电', '未', '机器', '数', '网', '地铁', 'cyber', 'city', 'street', 'neon', 'electric', 'robot', 'future', 'digital', 'radio', 'tokyo', 'seoul'], palettes: [7, 12, 1, 14], patterns: [3, 5, 6, 2], fonts: [1, 3] },
  { id: 'rock', name: '反叛 · 摇滚', keywords: ['叛', '逆', '摇', '滚', '炸', '疯', '噪', '吵', 'rock', 'rebel', 'loud', 'riot', 'punk', 'noise', 'scream', 'riot'], palettes: [11, 0, 14, 4], patterns: [2, 9, 5, 6], fonts: [1, 2] },
  { id: 'dance', name: '舞池 · 派对', keywords: ['舞', '派对', '跳', '放克', '迪斯科', '蹦', 'dance', 'party', 'disco', 'funk', 'groove', 'club', 'boogie', 'night out'], palettes: [5, 4, 10, 2], patterns: [4, 9, 1, 5], fonts: [1, 2] },
  { id: 'heartbreak', name: '离歌 · 泪', keywords: ['泪', '哭', '孤', '别', '离', '伤', '散', '分', '再见', '失恋', '分手', '告别', '离别', 'bye', 'goodbye', 'cry', 'alone', 'lonely', 'tears', 'break', 'gone', 'farewell', 'sad'], palettes: [15, 1, 6, 10], patterns: [8, 11, 5, 1], fonts: [0, 2] },
];

const GENRE_THEME: Partial<Record<GenreId, string>> = {
  pop: 'summer', rock: 'rock', soul: 'love', country: 'nature', folk: 'nature', jazz: 'night', disco: 'dance', funk: 'dance',
  punk: 'rock', metal: 'fire', hiphop: 'city', rnb: 'night', edm: 'city', synthpop: 'city', grunge: 'retro', reggae: 'nature', latin: 'fire',
};

function hashStr(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return h >>> 0;
}

/** 按作品名 + 艺人名（+ 流派 / 年代）智能挑选配色 / 图案 / 字体 / 装饰；纯本地、确定性（同名同艺人结果一致） */
export function smartCoverFor(title: string, artist?: string, hints?: { genre?: GenreId; year?: number }): { palette: number; pattern: number; font: number; shape: number; theme: string; themeId: string; reason: string } {
  const t = (title || '').toLowerCase();
  const a = (artist || '').toLowerCase();
  const raw = `${title}|${artist ?? ''}|${hints?.genre ?? ''}|${hints?.year ?? ''}`;
  const h = hashStr(raw);
  const scores = COVER_THEMES.map((th) => {
    let sc = 0; const hits: string[] = [];
    for (const kw of th.keywords) {
      // 多字词（失恋/告别/月光/midnight…）权重更高；单字只作辅助信号，避免「光」「晨」这类字抢主题
      const w = kw.trim().length >= 2 ? 4 : 1.7;
      if (t.includes(kw)) { sc += w; hits.push(kw.trim()); }
      if (a.includes(kw)) { sc += w * 0.35; hits.push(kw.trim()); }
    }
    return { th, sc, hits };
  });
  scores.sort((x, y) => y.sc - x.sc || (hashStr(x.th.id) % 97) - (hashStr(y.th.id) % 97));
  let best = scores[0];
  let reason = '';
  let themeId = best.th.id;
  if (best.sc > 0) {
    reason = `命中关键词「${Array.from(new Set(best.hits)).slice(0, 2).join('、')}」`;
  } else {
    themeId = (hints?.genre && (GENRE_THEME[hints.genre] || GENRE_THEME[genreFamilyOf(hints.genre)])) || COVER_THEMES[h % COVER_THEMES.length].id;
    best = { th: COVER_THEMES.find((x) => x.id === themeId)!, sc: 0, hits: [] };
    reason = hints?.genre ? `按流派「${hints.genre}」默认气质` : '按标题哈希随机选主题';
  }
  // 年代修正：60–70 年代偏复古/胶片，80 年代偏霓虹/舞池，90 年代偏摇滚/街头，2000 后保留主题
  const year = hints?.year ?? 0;
  if (year > 0) {
    if (year < 1980 && best.sc === 0 && (year % 3 === 0)) themeId = 'retro';
    else if (year >= 1980 && year < 1990 && best.sc === 0 && h % 4 === 0) themeId = h % 8 === 0 ? 'dance' : 'city';
    else if (year >= 1970 && year < 1985 && best.sc === 0 && h % 5 === 0) themeId = 'night';
  }
  const th = COVER_THEMES.find((x) => x.id === themeId) ?? best.th;
  const palette = th.palettes[(h >>> 2) % th.palettes.length];
  const pattern = th.patterns[(h >>> 6) % th.patterns.length];
  const font = th.fonts[(h >>> 10) % th.fonts.length];
  const shape = (h >>> 14) % 4;
  return { palette: palette % COVER_PALETTES.length, pattern: pattern % 12, font: font % 4, shape, theme: th.name, themeId: th.id, reason };
}
