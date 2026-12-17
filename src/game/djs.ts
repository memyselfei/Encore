/* 混音专辑合作 DJ：可多选（也可只选一位），每位 DJ 带自己的招牌混音风格、擅长曲风与制作费 */
import type { GameState, GenreId } from './types';
import { dollarScale } from './eras';

export interface DjCollab {
  id: string;
  name: string;
  title: string;
  skill: number; // 1-5
  genres: GenreId[];
  feeMult: number;
  styles: string[]; // 招牌 Mix 风格
  bio: string;
}

export const DJ_COLLABS: DjCollab[] = [
  { id: 'dj_nova', name: 'DJ Nova', title: '迪斯科俱乐部之王', skill: 4, genres: ['disco', 'funk', 'soul', 'pop'], feeMult: 1.1, styles: ['Club Mix', 'Extended 12" Mix', 'Dance Remix'], bio: '从纽约地下俱乐部一路打到主流榜单，十二寸加长混音是他的招牌。' },
  { id: 'dj_velvet', name: 'DJ Velvet', title: '灵魂律动混音师', skill: 4, genres: ['soul', 'rnb', 'jazz', 'funk'], feeMult: 1.05, styles: ['Groove Mix', 'Slow Jam Remix', 'Radio Edit'], bio: '丝滑的和声与鼓点重排，让老歌焕发夜色般的性感。' },
  { id: 'dj_kinetic', name: 'DJ Kinetic', title: '电音实验室主理人', skill: 4, genres: ['edm', 'synthpop', 'house', 'disco'], feeMult: 1.15, styles: ['House Remix', 'Dub Mix', 'Club Mix'], bio: '合成器与鼓机堆叠出的未来感舞池版本，流媒体时代尤其吃香。' },
  { id: 'dj_bassline', name: 'Lady Bassline', title: '低音线女皇', skill: 5, genres: ['house', 'edm', 'funk', 'rnb'], feeMult: 1.35, styles: ['Extended 12" Mix', 'Dub Mix', 'Club Mix'], bio: '拿过格莱美的混音大师，低音线一响舞池立刻沸腾，收费也最贵。' },
  { id: 'dj_chrome', name: 'DJ Chrome', title: '工业节拍匠人', skill: 3, genres: ['rock', 'metal', 'punk', 'grunge', 'edm'], feeMult: 0.9, styles: ['Hard Remix', 'Dub Mix', 'Instrumental'], bio: '把吉他失真和电子节拍粗暴对撞，地下圈口碑极硬。' },
  { id: 'dj_mirage', name: 'DJ Mirage', title: '电台混音快枪手', skill: 3, genres: ['pop', 'synthpop', 'rnb', 'country'], feeMult: 0.95, styles: ['Radio Edit', 'Dance Remix', 'Club Mix'], bio: '出活快、懂电台胃口，擅长把任何歌剪成三分钟黄金结构。' },
  { id: 'dj_caliente', name: 'DJ Caliente', title: '拉丁节奏玩家', skill: 4, genres: ['latin', 'reggae', 'reggaeton', 'disco'], feeMult: 1.0, styles: ['Latin Mix', 'Dance Remix', 'Extended 12" Mix'], bio: '把拉丁打击乐与雷鬼顿律动塞进流行歌，夏天永远缺一首他的混音。' },
  { id: 'dj_loops', name: 'The Loopmaster', title: '嘻哈采样鬼才', skill: 4, genres: ['hiphop', 'trap', 'rnb', 'funk'], feeMult: 1.0, styles: ['Hip-Hop Remix', 'Dub Mix', 'Club Mix'], bio: '重切片、加鼓机、留出说唱段落，街头与夜店通吃。' },
  { id: 'dj_soulspin', name: 'Sister Soulspin', title: '灵魂浩室先驱', skill: 5, genres: ['house', 'soul', 'gospel', 'rnb', 'disco'], feeMult: 1.3, styles: ['House Remix', 'Club Mix', 'Groove Mix'], bio: '芝加哥浩室传奇，混音里永远留着一份教堂般的热度。' },
  { id: 'dj_acoustic', name: 'Monsieur Acoustique', title: '不插电重编大师', skill: 3, genres: ['folk', 'country', 'rock', 'pop'], feeMult: 0.9, styles: ['Acoustic Mix', 'Slow Jam Remix', 'Radio Edit'], bio: '把舞曲拆成木吉他与钢琴，给老歌换一种安静的打开方式。' },
  { id: 'dj_owl', name: 'Nite Owl', title: '深夜电台混音师', skill: 3, genres: ['jazz', 'soul', 'rnb', 'indie'], feeMult: 0.85, styles: ['Slow Jam Remix', 'Radio Edit', 'Instrumental'], bio: '午夜电台的常客，最会做让人单曲循环的都会夜色混音。' },
  { id: 'dj_echo', name: 'DJ Echo Chamber', title: 'Dub 与空间感专家', skill: 4, genres: ['reggae', 'punk', 'jazz', 'edm'], feeMult: 1.0, styles: ['Dub Mix', 'Instrumental', 'Extended 12" Mix'], bio: '延音、回声与空间处理的大玩家，能把一首歌拆到只剩骨架再重新长出血肉。' },
];

export function djById(id?: string): DjCollab | undefined {
  return DJ_COLLABS.find((d) => d.id === id);
}

export function djFee(s: GameState, dj: DjCollab): number {
  return Math.round(2600 * (0.65 + dj.skill * 0.16) * dj.feeMult * dollarScale(s.date.year) / 50) * 50;
}
