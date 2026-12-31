/* 界面用中文标签 */
import type { ArtistPolicy, ContractType, ArtistAssignment, AvatarLook } from '../game/types';

export const CONTRACT_LABEL: Record<ContractType, string> = { full360: '全约(360)', recording: '唱片约', management: '经纪约', distribution: '发行授权约', indentured: '卖身契' };
export const CONTRACT_DESC: Record<ContractType, string> = {
  full360: '母带归公司，覆盖唱片+经纪+周边+词曲分成；预付与分成要求最高。',
  recording: '只做唱片发行，无经纪/商务收入；创作型歌手常要求词曲 100% 归自己。',
  management: '只赚经纪佣金，预付低；不能发片，只能接通告/巡演/周边。',
  distribution: '艺人保留母带，拿唱片收入 55–72% 分成；预付极低，公司只分发行收益。',
  indentured: '卖身契（r94/r1030）：7–10 年苛刻长约，永久母带，抽 50–85% 词曲与最高 50% 商务/周边/粉丝收入，艺人版税仅 3–8%；预付从全部收入交叉回收，提前解约 3.2× 赎买金、合约前 3/4 期不主动提赎买、离队 7 年内不得重录。',
};
export const POLICY_LABEL: Record<ArtistPolicy, string> = { manual: '手动经营', balanced: '均衡发展', hit: '冲榜导向', recover: '休整恢复' };
export const POLICY_DESC: Record<ArtistPolicy, string> = {
  manual: '完全由你手动安排日常与宣传。',
  balanced: '托管/主管按精力均衡安排休整、创作、排练与宣传。',
  hit: '一切为榜单让路：高密度宣传、打单与冲榜型立项。',
  recover: '以休养与治疗为先：减少通告，尽快恢复体力与状态。',
};
export const ASSIGN_LABEL: Record<ArtistAssignment, string> = { rest: '休整', write: '创作', rehearse: '排练', promo: '宣传', vacation: '度假' };
export const STAGE_LABEL: Record<string, string> = { pre: '先行曲', promo: '宣传曲', standalone: '独立单曲' };

export const DEFAULT_LOOK: AvatarLook = { skin: 1, face: 1, hair: 1, hairColor: 1, eyes: 1, mouth: 1, facialHair: 0, glasses: 0, hat: 0, outfit: 1, outfitColor: 1, accessory: 0, bg: 1 };
