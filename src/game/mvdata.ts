/* MV 档位与风格数据（发行向导预拍、作品页补拍与单曲 MV 路线共用） */
export interface MvTierDef { tier: 0 | 1 | 2 | 3 | 4; name: string; costBase: number; desc: string; }
export const MV_TIERS: MvTierDef[] = [
  { tier: 0, name: '无 MV', costBase: 0, desc: '不拍 MV，纯靠歌与宣发。' },
  { tier: 1, name: '低预算 DIY', costBase: 1500, desc: '手持/单场景自导自演：便宜，点击与话题有限，适合新人试水或专辑非主打曲。' },
  { tier: 2, name: '标准 MV', costBase: 12000, desc: '专业团队单日拍摄 + 后期调色：主流打单标配。' },
  { tier: 3, name: '高预算 MV', costBase: 60000, desc: '名导 + 多场景剧情 + 特效：点击与话题显著拉升。' },
  { tier: 4, name: '顶级大片 MV', costBase: 260000, desc: '电影级制作、国际取景与明星客串：全平台屠榜级事件——也需要艺人的唱功与状态兑现期待。' },
];
export const MV_STYLES = ['剧情电影感', '舞蹈编舞', '演唱会/现场', '复古胶片', '赛博视觉', '青春校园', '街头说唱', '唯美文艺'];

export function mvTierDef(tier: number): MvTierDef {
  const t = Math.max(0, Math.min(4, Math.round(tier || 0)));
  return MV_TIERS[t];
}
