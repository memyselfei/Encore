/* 主菜单（新游戏设置 / 读档 / 导入导出）与玩法指南 */
import React, { useEffect, useState } from 'react';
import { useStore } from '../store';
import { exportSaveFile, importSaveFile, isElectron, SLOT_LABELS } from '../save';
import { DIFFICULTY_DEFS, type DifficultyKey } from '../game/content';
import { ERAS, eraForYear, formulaSummaryText, albumRuleNoteFor } from '../game/eras';
import { COMPANY_COLORS } from '../game/sim';
import { fmtMoney, Modal } from './components';
import { MusicModal } from './MusicModal';
import { useAudio } from '../audio';

const YEAR_PRESETS = [1950, 1958, 1964, 1970, 1977, 1982, 1991, 1999, 2005, 2013, 2020];

export function MainMenu() {
  const { saves, refreshSaves, startNewGame, continueGame, loadFromSlot, deleteSave, saveImported, toast } = useStore();
  const [showNew, setShowNew] = useState(false);
  const [showLoad, setShowLoad] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showMusic, setShowMusic] = useState(false);
  const [name, setName] = useState('月光唱片');
  const [color, setColor] = useState(COMPANY_COLORS[0]);
  const [year, setYear] = useState(1965);
  const [difficulty, setDifficulty] = useState<DifficultyKey>('normal');

  useEffect(() => { void refreshSaves(); }, []);
  const auto = saves['auto']?.meta;
  const era = eraForYear(year);

  const doImport = async () => {
    const res = await importSaveFile();
    if (res.ok && res.file) saveImported(res.file.state);
    else if (res.error) toast(`导入失败：${res.error}`, 'bad');
  };

  return (
    <>
    <div className="menu-screen" style={{ backgroundImage: `linear-gradient(180deg, rgba(13,10,8,.76) 0%, rgba(15,11,8,.82) 42%, rgba(12,9,7,.94) 100%), url(./art/menu_bg.png)`, backgroundSize: 'auto, cover', backgroundPosition: 'center top', backgroundRepeat: 'no-repeat' }}>
      <div className="menu-hero">
        <div>
          <div className="menu-kicker">RECORD LABEL SIMULATION · 1950 — 未来</div>
          <h1 className="menu-title">金曲年代 <em>ENCORE</em></h1>
          <div className="menu-tag">从一间小车库开始，经营属于你的唱片与经纪帝国。签下歌手、打磨专辑、预判时代风向、操盘打单节奏与电台关系，把一首歌送上 Hot 100 冠军，也把一家公司写进音乐史。</div>
          <div className="menu-feats">
            {[
              '真实年代化 Billboard 榜单规则',
              'Hot 100 / 200 · 年榜 · 十年榜 · 历史总榜',
              '专辑/单曲走势与 Recurrent 转出',
              '四类合约与版权 · 360 全约',
              '艺人口碑 · 训练 · 转型 · 想法演化',
              '巡演 10 档舞美 · 周边 · 同步许可 · 并购',
              '日本连发企划 · 7 大市场口味图鉴',
              '竞争公司 · 预测看板 · 一键托管自动化',
            ].map((f) => <span key={f} className="menu-feat">{f}</span>)}
          </div>
          <div className="menu-actions">
            {auto && <button className="btn primary big menu-act-span" onClick={() => void continueGame()}>▶ 继续游戏 <span style={{ opacity: .75, fontWeight: 400, fontSize: 12 }}>{auto.companyName} · {auto.year} 年第 {auto.week} 周</span></button>}
            <button className="btn gold big" style={{ background: 'linear-gradient(180deg,#d6a23a,#a8761e)', borderColor: '#7a5310' }} onClick={() => setShowNew(true)}>＋ 创立新公司</button>
            <button className="btn dark big" onClick={() => setShowLoad(true)}>📂 读取存档 / 导入</button>
            <button className="btn ghost big menu-act-span" style={{ color: '#ffd9a0', borderColor: 'rgba(255,217,160,.34)', background: 'rgba(20,14,10,.45)' }} onClick={() => { useAudio.getState().unlock(); setShowMusic(true); }}>🎵 原创 OST · 音乐播放器与年代画集</button>
            <button className="btn ghost big menu-act-span" style={{ color: '#f6ecd8', borderColor: 'rgba(246,236,216,.25)' }} onClick={() => setShowHelp(true)}>📖 玩法指南与榜单规则</button>
          </div>
        </div>
        <div className="vinyl-hero">
          <div className="vinyl-disc" />
        </div>
      </div>
      <div className="menu-panels">
        <div className="menu-panel">
          <h3>💾 存档位</h3>
          {['auto', 'slot1', 'slot2', 'slot3'].map((slot) => {
            const m = saves[slot]?.meta;
            return (
              <div key={slot} className={`save-slot ${m ? '' : 'disabled'}`} onClick={() => { if (m) { if (slot === 'auto') void continueGame(); else void loadFromSlot(slotrc(slot)); } }}>
                <span style={{ fontSize: 18 }}>{slot === 'auto' ? '🔄' : '💾'}</span>
                <span className="save-dot" style={{ background: m?.color || 'rgba(246,236,216,.28)' }} title="公司代表色" />
                <div className="grow">
                  <div className="b">{SLOT_LABELS[slot]}{m ? ` · ${m.companyName}` : ' · 空'}</div>
                  <div className="tiny" style={{ opacity: .6 }}>{m ? `${m.year} 年第 ${m.week} 周 · ${fmtMoney(m.cash)} · ${m.artists} 组艺人 · ${DIFFICULTY_DEFS[(m.difficulty as DifficultyKey) ?? 'normal']?.name ?? m.difficulty}` : '尚无存档'}</div>
                </div>
              </div>
            );
          })}
          <div className="tiny" style={{ opacity: .5, marginTop: 6 }}>{isElectron() ? '桌面版：存档保存在电脑的「文档/AppData」用户数据目录中。' : '网页预览模式：存档保存在浏览器本地存储中。'}</div>
        </div>
        <div className="menu-panel">
          <h3>🎮 玩法速览</h3>
          <div className="quick-list">
            <div>🎵 <b>签约</b>：全约(360) / 唱片约 / 经纪约 / 发行授权约，条款可逐项谈。</div>
            <div>🎚️ <b>做歌</b>：流派 × 主题 × 制作人 × 录音棚，可收歌混搭多曲风并触发制作火花。</div>
            <div>💿 <b>发行与打单</b>：自选发行地区；全面首发 / 电台预热 / 限量控货；先行曲蓄水、后续曲回温带动专辑销量。</div>
            <div>📻 <b>冲榜</b>：电台、电视打歌、MV、Payola、DJ 招待、TikTok、流媒体推荐位、Remix、Feat、灌水……</div>
            <div>📈 <b>榜单与全球</b>：各年代折算不同，年榜 / 十年榜 / 历史总榜永久归档；7 大市场各有口味与地区榜。</div>
            <div>🤖 <b>托管</b>：招募主管或一键托管后，经纪、制作、发行、宣传、财务自动替你运转。</div>
          </div>
          <div style={{ marginTop: 10 }}><button className="btn small ghost" style={{ color: '#f6ecd8', borderColor: 'rgba(246,236,216,.25)' }} onClick={() => setShowHelp(true)}>查看完整规则手册 →</button></div>
        </div>
      </div>
      <div className="menu-foot">金曲年代 ENCORE · 本地单机游戏 · 进度自动保存在本机</div>
    </div>

      {showNew && (
        <Modal title="创立新公司" sub="选择年代与起点，开始你的唱片帝国" icon="🎙️" size="wide" onClose={() => setShowNew(false)}
          footer={<><button className="btn ghost" onClick={() => setShowNew(false)}>取消</button><button className="btn primary big" onClick={() => { if (!name.trim()) { toast('请填写公司名称', 'bad'); return; } startNewGame({ companyName: name.trim(), color, logo: 0, startYear: year, difficulty, seed: Math.floor(Math.random() * 2 ** 31) }); setShowNew(false); }}>成立公司，开始游戏 →</button></>}>
          <div className="grid g2">
            <div className="field">
              <label>公司 / 主厂牌名称</label>
              <input className="input" value={name} maxLength={14} onChange={(e) => setName(e.target.value)} placeholder="例如：月光唱片" />
              <div className="tiny b" style={{ marginTop: 8, color: 'var(--ink-2)' }}>公司代表色 <span className="muted" style={{ fontWeight: 400 }}>（用于厂牌唱片徽标、顶栏标识、行业份额色条与存档标识）</span></div>
              <div className="row wrap" style={{ gap: 7, marginTop: 5, alignItems: 'center' }}>
                {COMPANY_COLORS.map((c) => <span key={c} className={`swatch ${color === c ? 'sel' : ''}`} style={{ background: c }} title="选择公司代表色" onClick={() => setColor(c)} />)}
                <span className="label-color-preview" style={{ background: color }} title="公司代表色预览"><span style={{ width: 7, height: 7, borderRadius: 99, background: 'rgba(255,255,255,.85)', display: 'inline-block' }} />{name.trim() || '我的厂牌'}</span>
              </div>
              <div className="tiny muted" style={{ marginTop: 6 }}>主厂牌覆盖所有流派；公司壮大后还可创立有独立定位的子厂牌（摇滚 / 嘻哈 / 混合定位等）。</div>
            </div>
            <div className="field">
              <label>开局年份：<b>{year} 年</b>（可继续玩到 2030 年代之后，不会自动结束）</label>
              <input type="range" min={1950} max={2020} step={1} value={year} onChange={(e) => setYear(Number(e.target.value))} />
              <div className="row wrap" style={{ gap: 5, marginTop: 4 }}>
                {YEAR_PRESETS.map((y) => <button key={y} className={`opt-btn ${y === year ? 'sel' : ''}`} onClick={() => setYear(y)}>{y}</button>)}
              </div>
              <div className="notice" style={{ marginTop: 8 }}>
                <b>{era.name}</b> · {era.tagline}<br />
                <span className="small">{era.desc}</span><br />
                <span className="small muted">单曲榜：{era.singleChartName}（{formulaSummaryText(year)}）；专辑榜：{era.albumChartName}，{albumRuleNoteFor(year)}</span>
              </div>
            </div>
          </div>
          <div className="section-label">难度</div>
          <div className="grid g4">
            {(Object.keys(DIFFICULTY_DEFS) as DifficultyKey[]).map((k) => (
              <button key={k} className={`pick-card ${difficulty === k ? 'sel' : ''}`} onClick={() => setDifficulty(k)}>
                <div className="pick-title">{DIFFICULTY_DEFS[k].name}</div>
                <div className="pick-desc">{DIFFICULTY_DEFS[k].desc}</div>
              </button>
            ))}
          </div>
          <div className="notice blue" style={{ marginTop: 12 }}>
            💡 <b>新手建议</b>：想看剧情、慢慢研究系统可选「轻松」或「沙盒」；「标准」适合熟悉经营模拟的玩家。开局后先到「星探」签下第一位艺人（全约 360 或唱片约），再去「制作」开第一个单曲企划，发行前用预测看板对比不同方案。
          </div>
        </Modal>
      )}

      {showLoad && (
        <Modal title="读取存档" icon="📂" onClose={() => setShowLoad(false)}>
          {['auto', 'slot1', 'slot2', 'slot3'].map((slot) => {
            const m = saves[slot]?.meta;
            return (
              <div key={slot} className="list-row">
                <span style={{ fontSize: 20 }}>{slot === 'auto' ? '🔄' : '💾'}</span>
                <span className="save-dot" style={{ background: m?.color || 'var(--line-2)' }} title="公司代表色" />
                <div className="grow">
                  <div className="b">{SLOT_LABELS[slot]}{m ? ` · ${m.companyName}` : ' · 空'}</div>
                  <div className="tiny muted">{m ? `${m.year} 年第 ${m.week} 周 · ${fmtMoney(m.cash)} · ${m.artists} 组艺人` : '尚无存档'}</div>
                </div>
                {m && <button className="btn small primary" onClick={() => { void loadFromSlot(slot).then((ok) => { if (ok) setShowLoad(false); }); }}>读取</button>}
                {m && <button className="btn small" onClick={() => { if (confirm(`确定删除「${SLOT_LABELS[slot]}」吗？`)) void deleteSave(slot); }}>删除</button>}
              </div>
            );
          })}
          <div className="hr-dashed" />
          <div className="row wrap">
            <button className="btn small" onClick={() => void doImport()}>📥 从文件导入存档</button>
            {auto && <button className="btn small" onClick={() => void exportSaveFile('auto', useStore.getState().state!).then((ok) => toast(ok ? '存档已导出' : '已取消', ok ? 'good' : 'info'))}>📤 导出当前自动存档</button>}
          </div>
        </Modal>
      )}
      {showHelp && <HelpModal onClose={() => setShowHelp(false)} />}
      {showMusic && <MusicModal onClose={() => setShowMusic(false)} />}
    </>
  );
}

function slotrc(s: string) { return s; }

/* ------------------------------- 玩法指南 ------------------------------- */

export function HelpModal({ onClose, section }: { onClose: () => void; section?: string }) {
  const [tab, setTab] = useState(section ?? 'chart');
  const s = useStore((st) => st.state);
  const year = s?.date.year ?? 1965;
  const tabs = [
    { id: 'chart', label: '📊 榜单规则' }, { id: 'promo', label: '📣 冲榜工具箱' }, { id: 'contract', label: '📝 合约与版权' },
    { id: 'artist', label: '🧑‍🎤 艺人与状态' }, { id: 'world', label: '🌎 现实规律与新系统' }, { id: 'business', label: '💼 经营与自动化' }, { id: 'cases', label: '📚 真实案例与换算' },
  ];
  return (
    <Modal title="玩法指南与规则手册" sub={`当前年份规则：${year} 年`} icon="📖" size="wide" onClose={onClose}>
      <div className="tabs">
        {tabs.map((t) => <button key={t.id} className={`tab ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>{t.label}</button>)}
      </div>
      {tab === 'chart' && (
        <div className="col" style={{ fontSize: 13, lineHeight: 1.75 }}>
          <div className="notice"><b>本周规则（{year} 年）</b>：单曲榜 {formulaSummaryText(year)}；{albumRuleNoteFor(year)}</div>
          <div><b>① 单曲榜（Hot 100 / 早期畅销单曲榜）</b>：每周综合点数 = 各项指标按年代折算成的“单位”之和。各年代折算比例不同——1950 年代实体销量占 85%；60–80 年代销量与电台约五五开；1990 年代 SoundScan 实销 + 电台；<b>2000–2004 电台权重约 75%</b>；2005 年起数字下载计入；<b>2013 年起流媒体（YouTube 视频与音频同权）计入</b>；2018 年起付费流 1.0 / 广告流 2/3 / 被动流 1/2；<b>2026 新规</b>：1 单位 = 1 份单曲销量 = 100 次付费流 = 250 次广告流 = 400 次被动流 = 700 人次电台听众。以上比例按年份平滑过渡。</div>
          <div><b>② Recurrent（旧作转出）规则</b>：为保证主榜流动性，非节日单曲在榜达到一定周数且排名低于门槛时转入 Recurrent 退出主榜（继续有长尾收入）。1950 年代：满 15 周且低于 #40 或满 25 周强制；1960–70 年代：满 20 周且低于 #50 或满 30 周强制；1980–2024：满 20 周且低于 #50，或满 52 周且低于 #25；2025 起 Billboard 新规：满 20 周且低于 #50、满 26 周且低于 #25、满 52 周且低于 #10、满 78 周且低于 #5 转出。<b>节日单曲永久豁免</b>，每年 11–12 月可回归。1999 年前未发售商业单曲的电台歌不具 Hot 100 上榜资格。</div>
          <div><b>③ 专辑榜（Billboard 200）</b>：2013 年前按纯销量；2014–2017 消费量 = 纯销 + TEA(10 首数字单曲=1 张) + SEA(1500 次点播音频流=1 张，视频/被动不计)；2018–2023 付费音频 1250 / 广告音频 3750 = 1 张（视频/被动不计）；2024–2025 官方视频流计入（按广告档）；<b>2026 新规</b>：付费音频或视频 1000 次 = 1 张，广告支持音频或视频 2500 次 = 1 张，10 首数字单曲 = 1 张。专辑榜无单曲 Recurrent 强制转出，但老专辑热度消退后会自然下滑。</div>
          <div><b>④ 多碟与认证</b>：一张 CD 容量约 80 分钟；专辑总时长超过 80 分钟 = 2CD，超过 160 分钟 = 3CD，超过 240 分钟 = 4CD，实体按多碟加价加成本，认证按×2/×3/×4 折算。唱片认证（金 50 万 / 白金 100 万 / 钻石 1000 万，以上累计）按 RIAA 口径：单曲 = 销量 + 官方流媒体/150；专辑 = 纯销×碟数 + TEA + 总流媒体/1500。海外销量不计入美国认证。</div>
          <div><b>⑤ 年榜 / 十年榜 / 历史总榜</b>：年榜与十年榜按当年/当十年累计点数排名并永久存档；<b>历史总榜</b>把每周点数按年代加权累加——越早期的作品在跨时代比较中权重越高（1958 年前不计入历史总榜）。</div>
          <div><b>⑥ 年度盛典</b>：格莱美大奖（1959 起，学院派：媒体口碑为主）——年度专辑、年度歌曲、最佳新人、最佳流派艺人；VMA（1984 起，视觉与粉丝向）——年度音乐录影带、年度艺人；AMA（1974 起，纯商业人气）——年度艺人、最受欢迎单曲/专辑。得奖会触发销量与流媒体上涨、口碑与声望加成。</div>
        </div>
      )}
      {tab === 'world' && (
        <div className="col" style={{ fontSize: 13, lineHeight: 1.75 }}>
          <div className="notice"><b>核心原则：一切按现实年代与市场规律运行。</b>当代不存在的曲风、电台分类与玩法会自动消失，到该出现的时候再出现；每个市场有自己的口味与偏好。</div>
          <div><b>🎵 曲风（34 个）与年代：</b>布鲁斯、福音、古典、摇摆大乐队、洛卡比里、另类摇滚、独立、情绪摇滚、蓝草、美式民谣、顺畅爵士、浩室、K-Pop、J-Pop、雷鬼顿、城市流行、陷阱说唱等与经典曲风并存。出现/消失年代例：嘻哈 1979+、合成器流行 1977–1995 / 2005+、垃圾摇滚 1989+、浩室 1982+、K-Pop 1992+、情绪摇滚 1994+、城市流行 1978–1992 / 2018+、雷鬼顿 1998+、陷阱说唱 2003+、摇摆 50–60 年代与 1995–2005、洛卡比里 1954–1966 / 1980–1992、迪斯科 1973–1985 / 2018+。制作企划只会列出当年存在的曲风，星探/选秀/本地乐坛/榜单填充同理。</div>
          <div><b>📻 电台（仅美国 · 34 类 · 随年代出现/消失）：</b>每类电台有自己的喜欢与不喜欢曲风、受众与定位。收购邀约只使用当年存在的分类；本地单频是单个电台档案，区域集团合并 2 个档案，全国联播合并 3 个档案；每家电台可点「📋 详情」查看喜欢/不喜欢曲风与旗下艺人契合度。自有电台的偏好会实际生效：每 1 家喜欢 +5% 电台听众、momentum +0.02；不喜欢 -6%、-0.025。</div>
          <div><b>🎙️ 美国单曲拍台与逐台表现（r42 新增，r43 付费修正，r44/r45 优化）：</b>作品独立页（单曲模板）与发行档案都新增「📻 电台拍台」页签：<b>① 本周排名</b>清晰显示本周 Hot 100（1958 前为畅销单曲榜）名次、上周名次、涨跌、最高名次、在榜周数、冠军周数、本周点数（按上榜资格口径）与 Recurrent / 未上榜状态；<b>② 拍台情况</b>——每周可为已上线美国单曲（含 radio_first 电台预热期）付费预约 1 档拍台：🚐 区域扫台（4 家）/ 🎙️ 重点市场拍台（8 家，+7.5% momentum、2 周 DJ 余温）/ 📡 全国电台周（14 家，+11.5% momentum、3 周 DJ 余温），费用按年代通胀缩放，预约立即从现金扣费并计入公司/作品成本；在岗宣传主管每星 -6% 费用（上限 -30%）且每 2 星 +1 家（走访家数不超过当年可用电台总数）。付费拍台结算后该单曲还会在随后 3 周继续保持活跃结算（连同拍台当周共 4 周；沉睡老歌会被重新激活 4 周，让 momentum 加成、DJ 余温与新增播台真正兑现）；若预约后出售曲库、艺人离队/被解约或预约过期仍未结算，未结算拍台费会自动退回并取消预约；在播台数只统计当年仍可用的电台。付费拍台后 3 周跟进与筛选切换不会重复计算每周宣传费/电台库。<b>打单没有免费午餐：</b>所有拍台行程都必须付费预约，没有任何免费或自动附赠的扫台行程；渠道投放（如「电台推广」档位等）按档位每周收取宣传费（计入 promoCost，页面会显示当前每周宣传费），只影响 momentum 与自然加播概率，不产生免费行程——未付费不派台。封杀期、现金不足、未上线、已售曲库会给出禁用原因；预约后突发封杀自动退款取消。<b>③ 51 家虚构真实感呼号美国电台</b>（覆盖 34 种格式、按年代出现/消失；播放/听众严格计入单曲真实电台听众与 Hot 100 电台分；玩家收购的电台集团自动作为「自有联播台」加入并更易加播）：逐台显示状态（未接触 / 已投递 / 已加播 / 重点轮播 / 已降温）、本周播放、本周听众与占比、周环比、峰值、累计在播周数、拍台次数与最近结果；点击任意电台行展开详情。加播率取决于格式口味 likes / dislikes、艺人知名度、momentum、宣传主管星级、渠道电台档位与自有电台；momentum 过低或封杀会降温停播。电台封杀期间电台播放归零（逐台停播与 airplay 完全一致）。</div>
          <div><b>🌎 美国市场现实：</b>乡村 / Americana / 蓝草 / 洛卡比里家族在美国电台友好（听众加成），首周爆发更低但衰减更慢、热度更持久、更晚转 Recurrent → 不靠高位 peak，靠磨榜累计高销量，海外市场明显打折；嘻哈 / 陷阱说唱最吃美国市场（美国销量/流媒体加成，海外 ×0.82–0.86）；K-Pop、J-Pop、城市流行、雷鬼顿在对应本土市场由地区口味额外放大。</div>
          <div><b>🎀 青少年偶像：</b>25 岁以下、阳光少年 / 清纯邻家 / 性感魅惑人设或高魅力低创作的单人偶像流派（流行/K-Pop/J-Pop/R&B/城市流行/合成器流行/迪斯科/雷鬼顿）歌手，会被电台 DJ 冷落：电台听众 ×0.72、电台 momentum 目标 -0.07；单曲成绩更依赖粉丝盘。满 26 岁后自然不再按青少年偶像计算。</div>
          <div><b>🎭 艺人想法随时会变（根据现实）：</b>年龄、流派、人设、特质、名气、时代与心情会缓慢影响偏好主题（淘汰的主题永不加回）、艺术倾向与曝光抗拒；大胆尺度意愿（“想开了 / 愿意脱”）是一次性单向决定：可能一开始不想，后面想开了就愿意尝试性感写真/大胆造型/大尺度表达，但一旦想开不会反复横跳。艺人档案会显示状态与最近变化。</div>
          <div><b>🗺️ 地区口味与逐年变化（调研校准）：</b>7 大市场（美/英/欧陆/日/韩/拉美/澳新）各有一套完整的 34 曲风口味曲线（结构性地区偏好 × 真实年代浪潮 × 确定性慢周期），从最喜欢排到最不喜欢、<b>每年都在变</b>：例如美国 60s 摇滚/灵魂 → 70s 迪斯科/放克 → 90s 油渍/另类 → 2000s 嘻哈/R&B → 2020s 乡村回流；英国 60s 摇滚 → 80s 合成器 → 90s Britpop/独立 → 2010s 后流行/说唱；欧陆 70s 迪斯科 → 80s 合成器 → 90s 后 EDM/浩室；日本 80s City Pop → 90s J-Rock → 2010s 后偶像/K-Pop 与 City Pop 回潮；韩国 70s 摇滚/民谣 → 90s 后 K-Pop/嘻哈/R&B；拉美 70s 雷鬼/迪斯科 → 90s 摇滚 → 2000s 后雷鬼顿/拉丁；澳新 摇滚/独立/乡村 → 2010s EDM/流行 → 2020s 乡村回流。同一套口味统一驱动海外销量、当地榜风向、分地区打单与专辑各市场选曲；「全球市场 → 地区口味图鉴」里<b>每个地区都有独立界面</b>：完整排行（最喜欢 → 最不喜欢）、口味倍率/风向分、同比升降与明年预期、1950–2035 口味走势曲线（点击任意曲风行切换）、年代口味变迁表与打单建议；多曲风专辑的发行向导还会按各市场当年口味给出「🎯 分地区主打歌推荐」，一键切换为该曲目的单曲方案并自动勾选对口地区。</div>
          <div><b>🌍 发行地区选择（不是一发行就全球发行）：</b>发行向导中美国本土始终发行，海外 6 大地区（英/欧/日/韩/拉美/澳新）按需勾选，默认按曲风口味与当地合作/分公司推荐；未勾选的地区不会产生销量、流媒体与当地榜成绩。发行后可在「发行档案 → 海外营销」付费追加发行，当地首周加成与地区榜周期从当地发行周重新计算。日韩为纯实销市场，需带实体格式才能进当地榜。</div>
          <div><b>🎙️ 单曲先行工作流（r49 重做制作与专辑流程）：</b>现在<b>每首歌都单独录制</b>——在「制作企划」点「🎙️ 录一首新歌」为这一首歌选好流派、主题、制作人、录音棚、制作方式、脏标、封面与词曲署名（1–2 周完成、费用按单首结算；歌名留空自动生成，你填的歌名就是这首歌的名字）。录完后它进入「✅ 待发行 → 已录完的歌曲」，由你逐首决定去向：<b>💿 发单曲</b>（直接筹备单曲发行，企划标题 = 主曲目名 = 发行标题三处统一，改名 / 作品页改名同步）、<b>📀 收进专辑 / EP 企划</b>（可收进已有合集专辑，或「新建专辑并收进」一步建一张；歌曲保留自己的曲风、主题、制作人、质量、抓耳与火花，录制成本并入累计投入），或 <b>🗄️ 放入曲库</b>（之后可在任意同艺人合集专辑里「从曲库收歌」重新收录（重制排期费 $300 档）或用于精选集 / 厂牌合辑）。<b>已发行的独立单曲也能收进专辑</b>：在「📀 已发行」卡片点「📀 收进专辑…」，或在专辑卡片「🎼 收进歌曲 / 已发单曲 / 曲库」里点「📼 旧作新收」——只付母带重制与排期费（$450 档），原单曲企划、发行记录、销量与榜单全部保留；专辑整体发行时还会带动这首旧单曲回温（热度 +6、流媒体 2 周 ×1.12）；同一首单曲只能进一张专辑，不能重复打单或移出曲库。<b>专辑 / EP 企划只是歌单合集</b>：不自动录歌、无周成本、无前期制作费，新建后可随时「🎼 收进歌曲 / 已发单曲 / 曲库」、改专辑名、精修母带（收完歌后再精修更划算，再收新歌会重置未精修）、最多收 24 首；<b>专辑至少 8 首，不足 8 首自动按 EP 判定</b>（收满 8 首自动升为专辑，掉回 8 首以下自动降回 EP），至少收进 1 首才能筹备发行，在发行向导里可整体发行，也可先挑一首作为先行单曲。<b>未发行的企划都能取消</b>：录制中 / 已录完待发行 / 未正式上线的定档方案 / 合集专辑都可在企划卡片或制作日志点「🗑️ 取消企划」（已投入费用不退回；合集取消时未发行的已录歌曲退回「待发行 · 已录完的歌曲」，旧作新收副本移除但原独立单曲与榜单不受影响；已正式上线或已有上线先行单曲的企划不可取消）。旧式边录边收的专辑企划仅保留给旧存档与自动托管继续使用；混音专辑仍按旧流程把已发行旧作 / 单曲混音版本重混，成品 Mix 逐首列在企划卡片与作品页曲目列表里；单曲企划勾选同时预录 Remix 版后，预录 Remix 会在企划卡片与作品页曲目列表里单独列出一行。</div>
          <div><b>🎯 打单的最终目的是促进专辑销量：</b>每首先行单曲发行即 +6 预热与 +0.06 funnel，并在每周按销量/热度/在榜名次/电台继续蓄水，funnel 提升专辑首周与早期销量；专辑发行后的后续单曲会让专辑热度 +6 并获得 3 周 +12% 销量加成；只要同企划单曲仍在活跃期，专辑每周会按单曲的在榜名次、热度、电台与近期程度获得最高约 +48% 的引流加成（海外则按当地发行的单曲与当地曲风口味单独计算）。单曲本身照常赚取销量与流媒体收入。</div>
          <div><b>🗾 日本企划（独立页面）：</b>卖气 + 连发企划排期。已录制作品池包含待发行单曲、待发行专辑/EP/现场专辑/混音专辑、限定组合单曲与已发行专辑未打单曲目；可排 1–12 弹、选 1–4 周间隔与首弹时间，每周自动发行。3 / 6 / 12 弹里程碑引爆，间隔 ≤1 周判赶工透支卖气。可发精选集（大卖但伤卖气）与组建 2–4 人限定组合录制合作单曲。日本企划作品全部全球同步发行（同一张作品计入所有榜单与市场，O 榜只是额外按日本纯实体实销计分与卖气）。</div>
          <div><b>🏆 榜单界面：</b>Hot 100 / Billboard 200 周表采用 Billboard 风格列（升降、点数、%、最高、在榜、销量、流媒体/SEA、电台/TEA、折算单位/总消费量，涨跌红绿底色）。列表不再内嵌走势图，点击任意条目打开详情菜单：走势曲线、在榜周数、走势数字序列（单曲完整显示；专辑超过 100 周才显示前 20 周 + 后 20 周）与「每周点数与情况」表。单曲榜固定 100 首、专辑榜固定 200 张，历史周榜永久留存可回看。我的纪录中上榜作品/冠军/Top10 均按作品去重（同一作品在榜多周只算 1 首/张）；历史总榜仅显示前 100 名，尚无歌曲入榜时不显示该页签。</div>
          <div><b>💿 冲榜 Maxi Remix 与单曲返工（00s 才找人 Feat.）：</b>作品 →「发行与操作」→「Maxi Remix / 返工」：<b>Maxi Remix 冲榜盘</b>（1978+，追加 Extended / Club / Dub / Radio Edit 等混音版本并做俱乐部与电台冲榜，<b>不算返工</b>）、找人 Feat. 重录（2000+）、重拍 MV（1981+）、全面返工；发行 20 周内、追加版本与返工合计最多 3 次，全部成绩并入原版。</div>
          <div><b>📚 七大市场规则图鉴 & 🎯 商战手段（r40 新增）：</b>「全球市场」页新增两个页签：① <b>规则图鉴</b>——逐市场查看榜单口径、听众口味、歌迷购买习惯、宣发主战场、风险禁忌与年代演变（含 ATRL / Reddit 社区实战视角）；② <b>商战手段</b>——44 种真实产业打法（r41 追加 NHK 红白歌会、英国专辑深度战、美国音乐节压轴、官网 D2C 独家预售、巴西葡语版、专辑后追加单曲/粉丝呼声曲、Record Store Day 独立店彩胶，以及 ATRL 版本通胀/SPV 过低反噬）：日本握手会/多版本 CD/Tie-in/卡拉OK/着うた/租赁店/歌番组/精选正撞，韩国签售+小卡/多版本写真/打歌/音源榜先行/K-pop 出海/年末颁奖舞台，美国电台格式投放/彩胶多版本/惊喜空降/电视首秀/Fan Pack/同步曝光/纳什维尔体系，英国圣诞冠军/媒体战/音乐节压轴/慈善单曲/三格式实体，欧洲欧视/本地语言版/圣雷莫/音乐节巡演，拉美双语跨界/短视频舞蹈/电视综艺/西语电视网，澳新 Triple J/酒馆巡演/晨间节目，以及全球「档期正面对撞」与「精选正撞」（A BEST × Distance 式同周对撞，胜负都有对撞红利，双方都大卖）。选待发行或刚上线 2 周内的作品即可启动，所有效果真实作用于销量/流媒体/电台/地区榜/口碑/粉丝。</div>
          <div><b>⚔️ 竞争公司与对手 AI（r46 重做）：</b>行业由 <b>随机数量与随机名单的梯队化对手公司</b>组成：每局从 <b>76 家种子公司库</b>（👑 6 家巨无霸候选 / 🏢 12 家大型候选 / 🏙️ 24 家中等地区候选 / 🌱 34 家初创候选）中抽取——👑 <b>巨无霸 4–6 家</b>（全球发行机器、顶级巨星云集）、🏢 <b>大型公司 8–12 家</b>、🏙️ <b>中等地区公司 17–23 家</b>、🌱 <b>初创公司 27–33 家</b>（合计约 56–74 家，平均 65 家；每局具体数量与公司名单都不同）。新作按档位份额（36% / 28% / 24% / 12%）发行，公司声望围绕各自档位基准（91 / 77 / 53 / 26）波动而不会几十年后自动沦为小厂。对手 AI 会盯着你的行业统治力：当你的厂牌榜分份额、Top 10 占比或双榜冠军过高时，对手进入军备竞赛，整体竞争力最高 +32%，并由巨无霸对位你的热门曲风推出「王牌反击」新作（⚔️ 巨头反击新闻）；你越强，对手越会砸钱正面狙击，不存在一个人打遍天下无敌手。同时 <b>小公司也可能天降紫微星</b>：初创/中等地区公司正常发片时有小概率（约 2.4% / 1.0%）签下世代级天才新人（🌟 紫微星 · tier 3 巨星），首作强度直接拉到冲冠级（1.18–1.42）且在榜寿命 9–15 周，并一次性大幅提升公司声望，此后该紫微星的作品还自带 +14% 强度加成——小厂也能一夜翻身。可在「竞争公司」页按档位筛选/查看所有公司的份额、声望、阵容、在宣作品与历史总榜；并购其中任意一家后它会退出市场，其余公司继续竞争（旧存档首次读取会自动迁移到随机梯队世界）。</div>
          <div><b>🏭 全球制造网络、提前攒货与自动补货（r29 重做）：</b>制造不是只有美国一家工厂——美国 / 英国 / 欧洲大陆 / 日本 / 韩国 / 拉美 / 澳新 7 个厂区每周各有实体产能，所有实体品类（单曲 / 黑胶 / CD / 磁带 / 专辑 / DVD）共用产线。Lv.0 独立小作坊全球约 17.5 万张/周；<b>Lv.1 小型压片厂协议：美国 20 万/周、英国 10 万/周</b>，全球约 59 万/周；更高等级成倍放大，供应链总监每星再 +4% 产能并降低单价（每星 -1.5%），并在延误发生时降低加急费。升级入口：公司与财务 → 🏭 制造与渠道 → 全球制造网络；升级面板会直接显示当前全球累计销量（含海外）、现金、所需金额与差额，条件不足时写明原因，满级也有提示。作品发行向导可<b>自定首批压片量</b>与<b>提前攒货周数</b>（发行前就能用周产能逐周攒货）并设置<b>自动补货倍数</b>（目标库存 = 周需求 EMA × 倍数，默认专辑 3× / 单曲 2.6×）；发行后的日常补货由 AI 库存管家（或你雇佣的供应链总监）按倍数自动排产，无需手动盯，也可随时改倍数或追加急单。所有在产/备货作品共享全球周产能，按在途量比例公平交付；每个批次只收一次开机排产费，单位制造成本按实际售出结算。实体经销商净收入 = 实体需求 × (1 − 抽成)：区域/全国/全球经销商均优于自主铺货（×1.04 / ×1.15 / ×1.30）；流媒体与电商方案只在对应年代出现（独立数字分发 2005+、DSP 推荐位 2010+、全球平台 2015+；电商旗舰店 2004+、全渠道新零售 2018+）。</div>
          <div><b>🎼 词曲优先，再定制作人；在制作企划时一次决定：</b>「制作企划」第③步「词曲创作 / 制作人署名 / 分账」在启动制作前一次确定：① 词曲创作——歌手本人 / 公司其他艺人 / 外援词曲作者（每局 16 人名录，按曲风专长与水平挑选），合作方式为词曲池（10% 版权池）分成或一次性买断；② 制作人——外援制作人（制作人名录 16 人，随年代每两年刷新）/ 公司艺人操刀 / 歌手本人制作，版税点数 0–8 点。歌手可以只写歌、只制作或自写自制；高水平且曲风对口的外援词曲作者会提升成品质量与抓耳度。企划启动时即锁定，发行后不再提供改署名与分账的入口。</div>
          <div><b>🎬 MV 与影像作品（两回事）：</b>MV 是宣传物料（带动热度/流媒体/销量，不单独售卖）：单曲在「MV 制作」里走歌词版先导→正式 MV 压后兑现/反噬；专辑可在筹备向导里勾选要预拍的曲目、风格与预算档位（发行当周同步上线），发行后可随时为任意曲目<b>补拍 MV</b>，专辑页与单曲页都会展示已上线的 MV 列表（含风格/质量/点击/同企划单曲 MV）。影像 DVD / 蓝光（1985 年起）才是单独售卖、只进影像榜的实体影像作品（MV 合集需 ≥2 支 MV、现场精选需完成过巡演；巡演现场 DVD 只能由录制场衍生）。</div>
          <div><b>🎤 现场专辑 / 现场 DVD / 🎛️ 混音专辑 / 🗄️ 曲库：</b>现场专辑必须在演唱会/巡演里录制：在筹办巡演时可先选录制场，开演后也能在巡演实时操盘里随时更改录制场；等那一场演完（逐场记录的评分/上座/口碑变化/真唱假唱/翻车会决定质量）后在巡演卡片点「🎤 用录制场制作现场专辑」，每轮巡演一次；整理完成后从「制作企划」直接筹备发行（现场专辑不打单、不走回归企划）。巡演收官后可在巡演历史点「📀 衍生现场 DVD」（未选录制场也可在历史里补选），制作完成下周自动发行并进入各市场影像榜（VHS/DVD/蓝光）。混音专辑不选主题，取材自艺人已发行的旧歌以及之前单曲做过的混音版本（预录 Remix 版 / Maxi Remix 等，可在向导逐首勾选），并与一位或多位合作 DJ（12 位原创 DJ，可多选也可只选一位，各有擅长曲风、招牌 Mix 与混音费）重混成 Club Mix / Extended 12" / Dub / House / Radio Edit 等版本，不是写新歌；同样开放录制、录到满意后完成。单曲录制时可勾选「🎛️ 同时录制 Remix 版」：发行时附带流媒体 3 周 ×1.12、销量 2 周 ×1.06、热度与电台 momentum 加成，并可作之后混音专辑的素材；豪华版附加曲目还可在豪华版作品页「再版衍生」衍生为独立混音单曲（1978+）。曲目可在制作日志里自由改名，并逐首选择是否安排 Feat. 嘉宾（旗下艺人或外援歌手）。专辑/EP 里不要的歌可【移出到曲库】——存入艺人曲库后可再收进其他专辑（重制排期费）、用作精选集（≥8 首）或厂牌合辑（≥6 首）曲目；已作为单曲发行的歌不能移出。单曲企划不走回归企划/打单排期（没有单曲巡演计划），直接筹备发行即可。</div>
          <div><b>💼 经理人预算：</b>游戏里所有花费都是公司的钱，没有个人预算；但把规划交给经理人（制作主管/托管）后，自动化页可设定「每张自动企划预算上限」——经理人在预算内按流派契合、星级、录音棚与性价比精打细算，超预算就不立项。</div>
        </div>
      )}
      {tab === 'promo' && (
        <div className="col" style={{ fontSize: 13, lineHeight: 1.75 }}>
          <div><b>💡 r49 录完歌后怎么发：</b>每首歌单独录完 → 在「制作企划 → ✅ 待发行」里点「💿 发单曲（筹备单曲发行）」直接进入下方发行向导；想攒成专辑就把歌「📀 收进专辑…」再在专辑卡片「💿 筹备专辑发行」；已发行的单曲也能在已发行卡片点「📀 收进专辑…」或专辑里「📼 旧作新收」；不需要的歌「🗄️ 放入曲库」。专辑至少 8 首，不足 8 首自动按 EP 判定；未发行的企划可在卡片或制作日志里「🗑️ 取消企划」。发行标题与企划/曲目名已统一，不再出现「企划一个名、点进去另一首歌」。</div>
          <div><b>发行节奏</b>：单曲可选「全面首发」（首周开卖冲销量）、「电台预热 → 择机上架」（蕾哈娜式：先不卖单曲只打电台；1999 年前未开卖不上榜；上架首周销量因前期电台热度最高 +36%）、「不发售商业单曲」（布兰妮式：把粉丝赶去买专辑，专辑引流蓄水更快）。在售时可随时<b>暂停商业发售</b>（如 Loud 时期为让首单夺冠而关掉二单下载）：二单下架后不再分流首单销量，但电台与流媒体照常跑、仍在榜；之后<b>重新上架</b>带 +18% 销量与热度回升。同艺人同时有多首在售单曲会互相分流（最多 −20%）。</div>
          <div><b>宣传渠道（按年代解锁，强度随年代变化）</b>：电台推广（1999–2004 最强）、杂志报纸 PR / 媒体专访、电视打歌（效果吃舞台与体力）、电视广告（节日送礼季 +50%）、MV（MTV 时代与 YouTube 时代极强）、巡演与签售、户外广告、社交网络营销（2005+）、YouTuber 合作视频（2010+）、流媒体歌单与推荐位（2013+，2020 起可直接买）、TikTok 短视频营销（2018+）。</div>
          <div><b>单曲特别企划（冲榜工具箱）</b>：重磅电视打歌舞台、单曲打折促销、电台打点 Payola（有 22% 概率被曝光罚款封杀）、招待电台 DJ、电台首周强推合约（首周 +0.5 momentum，之后听天由命）、请人 Remix、网红恶搞视频合作（2010+）、流媒体数据灌水（有概率被平台审计）、Feat. 合作 Remix（2015+）、TikTok 洗脑挑战（2018+）、买下流媒体推荐位与歌单（2020+）、多版本捆绑套餐（2020 年后仅多封面/多版本单列，不再强制周边套装）、巡演门票捆绑（至 2020 年 Billboard 取消捆绑计入榜单）、动员死忠粉冲榜、话题恋情/公关炒作。专辑可选：包下整个 iTunes 首页（2008–2016）、多版本捆绑、门票捆绑、动员粉丝、公关炒作、实体内页交叉宣传、唱片俱乐部铺货（1956–2008，薄利走量计认证）。</div>
          <div><b>营销活动三档</b>：小档（商场签售、地方电台扫楼、大学城校园行）；中档（晨间新闻表演、深夜秀打歌、热门综艺、音乐节压轴）；大档（格莱美提名公关、VMA 名场面舞台、超级碗中场秀）。上节目类活动对“口无遮拦”的艺人（戏精/派对动物/骄傲等）有翻车概率。</div>
          <div><b>好评与热度来源</b>：媒体评分影响口碑与长线（获奖公关 +6 学院分）；用户评分影响粉丝购买与传播；首周强度来自死忠盘、话题度、热度与宣传；电台 momentum 需要数周累积（电台时代衰减更慢），流媒体在 2013 年后成为主导；节日主题单曲/专辑每年 11–12 月自动回归暴涨。</div>
        </div>
      )}
      {tab === 'contract' && (
        <div className="col" style={{ fontSize: 13, lineHeight: 1.75 }}>
          <div><b>四类合约</b>：<b>全约（360）</b>——母带归公司，可谈艺人版税、公司词曲分成（通常 25–50%）、经纪与商务分成（20–40%），覆盖唱片+经纪+周边；<b>唱片约</b>——只做唱片发行，无经纪/商务收入，预付与版税要求更高，词曲通常 100% 归艺人（创作型歌手常见诉求）；<b>经纪约</b>——只赚经纪佣金，预付很少，不能发唱片；<b>发行授权约</b>——艺人保留母带，拿 55–72% 唱片收入分成，预付极低，公司分发行收益。</div>
          <div><b>预付金回收</b>：唱片约/全约的预付金从艺人版税中逐周抵扣（回收完成前公司不付版税），回收进度在艺人合约页可见。词曲版权收入 = 唱片收入 × 10% × 公司分成比例。</div>
          <div><b>创作型歌手</b>：写歌强者（writing ≥ 58 或创作天才/固执）极度看重词曲版权与母带归属，不愿签苛刻全约，更倾向保留词曲的唱片约或艺人保留母带的发行授权约；被压榨后可能提出赎买、离队并<b>重录旧专辑</b>（重录旧作式反击），让你手里的原版旧作数据被分流。</div>
          <div><b>赎买与解约</b>：艺人不开心或忠诚过低时会有人出价赎买合约（全约最贵、经纪约最便宜、发行授权约最低）；你可以收钱放人，也可加钱挽留。合约到期前可续约（或压价/放弃）。</div>
          <div><b>周边/商务/曲库</b>：全约与经纪约由公司经营周边（按合约分成；周边自动上新与巡演周边由巡演与周边总监在岗/托管加成）与商务通告（商演/代言/综艺/跨界/直播/电台节目/Feat 合唱——上节目可能翻车）；同步许可（影视/广告/游戏/综艺使用歌曲）可一次性收费并带热度；任何成名艺人的曲库都可以按估值卖给资本，一次性拿巨额现金，此后这些作品不再产生收入。</div>
        </div>
      )}
      {tab === 'artist' && (
        <div className="col" style={{ fontSize: 13, lineHeight: 1.75 }}>
          <div><b>数值与成员</b>：艺人/每位成员各有唱功、创作、演奏、舞台、魅力与独立忠诚/快乐/压力；组合整体数值由成员合成，并另有团队默契。单人歌手同样按成员结构管理。</div>
          <div><b>三维口碑</b>：<b>公众口碑</b>作用于路人盘（影响电台好感、封杀时长、海外与代言）；<b>粉圈口碑</b>决定死忠粉增减与路人→死忠的转化，跌破 34 会脱粉回踩，丑闻时高粉圈口碑能护主；<b>话题度</b>提升首发热度但每周衰减，过高会累积<b>公众疲劳度</b>——高曝光、密集投放、频繁发片与通告都会推高疲劳，过高时首发热度/销量/流媒体/电台/巡演上座打折并掉公众口碑，休整休假可消退。</div>
          <div><b>身心状态</b>：精疲力竭、抑郁、药物成瘾、酗酒、声带受损、舞台焦虑、创作瓶颈、失眠、丑闻封杀，以及正面状态灵感迸发、热恋中、重获新生、传奇地位。高压力 + 低快乐 + 特质会触发；可在艺人页安排心理咨询、康复中心、声带手术、长假疗养（花钱停工），康复后获得「重获新生」。酒驾/入狱/社媒翻车等事件会导致电台封杀与海外欢迎度下滑。</div>
          <div><b>偏好与包装露馅</b>：每位艺人有偏好主题、对脏标的接受度、艺术倾向与对曝光型通告的抗拒——安排 TA 不喜欢的企划或强行商业流水线会掉快乐、掉质量；让创作型艺人做“自己”的作品会提升媒体口碑与快乐，但商业表现可能偏弱。靠枪手/制作硬堆出来的高口碑作品会累积<b>包装依赖度</b>，过高时可能被媒体爆料“人设全靠枪手团队”，引发媒体冷遇、电台封杀与掉粉。</div>
          <div><b>转型企划</b>：花数周筹备后主攻流派切换、新流派亲和度升至 90 左右、旧流派转为副修；转型初期老粉观望流失，转型后的第一张作品若打进 Top 20 判定转型成功（死忠与路人盘大涨），否则陷入阵痛。</div>
          <div><b>乐坛地位</b>：由系统动态判定——籍籍无名 / 潜力新星 / 小有名气 / 爆红 / 一线巨星 / 过气 / 时代偶像（Icon）/ 传奇；曾经红过但一年半无热作会变“过气”，之后打出爆款会标记“翻红”。电台加播与通告报价会受地位影响。</div>
        </div>
      )}
      {tab === 'business' && (
        <div className="col" style={{ fontSize: 13, lineHeight: 1.75 }}>
          <div><b>双事业部架构</b>：集团总部（财务、办公室）之下分<b>经纪事业部</b>（经纪人带艺人≤3 组、照料艺人状态与续约赎买、商务经纪接洽商务通告；巡演与周边由「🎫 巡演与周边总监」负责巡演排期、现场录像、周边上新与销售）与<b>唱片事业部</b>（制作/立项、发行排期、宣传投放、A&R 星探）。权责划分面板可逐项选择“CEO 亲自拍板”或“授权事业部主管”。</div>
          <div><b>经纪人与厂牌主理人</b>：老板亲自最多直管 3 组艺人，更多需雇经纪人（每人最多 3 组）；每个子厂牌有主理人，技能给该厂牌匹配流派的艺人额外质量与发行加成。所有职员 1–5 星，星级越高加成越强、薪资签约金越高。</div>
          <div><b>职业经理人与预测</b>：雇佣经纪人/主管并开启策略后会自动排期、立项、发行（含先行曲→专辑→后续单曲长线打单、1999–2012 自动采用电台预热择机上架）、投放、接单、续约、巡演；预测式看板提供发片前 6 周推演、定价建议、现金流预测与艺人 12 周发展规划；「一键托管」可在未雇主管时由老板亲自按基础流程自动运转。</div>
          <div><b>子厂牌矩阵</b>：最多 5 个厂牌；每个可定位单一流派或混合流派（如摇滚×民谣、流行×嘻哈），把对应流派艺人划入可获作品质量 +4 与发行/宣传 +6% 加成；主理人技能再叠加加成。</div>
          <div><b>📬 唱片俱乐部铺货（1956–2008，专辑）：</b>在「发行档案 → 商业发售与概览」签约（需作品已正式发行，每张专辑一次）。连续 8 周把专辑铺进 Columbia House / BMG 式邮购会员目录：首周走量随艺人知名度/专辑质量/当前热度浮动，之后每周按 88% 衰减；按 Billboard 口径：俱乐部邮购销量<b>不计入 Billboard 200 榜单消费量</b>（SoundScan 不统计俱乐部直邮销量），<b>只计入 RIAA 认证与累计总销量</b>；作品页「累计总销量 / 其中俱乐部」、本周指标拆解与每周明细都会单独标出，但榜单消费量（chartUnits）不含这部分。批发价极低、利润很薄（收入约成本 ×1.22、成本约 ×1.05，只适合薄利走量冲认证与累计销量）。</div>
          <div><b>巡演</b>：俱乐部/剧院/体育馆/体育场/驻场（1990+），舞美 1–10 档各有成本、票价溢价、评分与吸引力差异；可调场次、票价、制作、嘉宾、排练周数、海外地区与预约开始周；每周结算上座、票房、周边、现场评分、死忠转化与体力压力，长期巡演或状态不佳会取消场次。只有全约/经纪约由公司经营并按商务分成抽成。建议筹办前先看预测，避免亏钱。</div>
          <div><b>周边 / 档期 / 现金</b>：周边产品线 7 种，公司预付备货成本、按分成拿销售款，卖不完有库存风险；巡演与密集通告会挤占录音档期；现金为负会进入透支并按周计息，跌破破产线会宣告破产（沙盒除外）。每年通胀会自动同步调整预算与合约门槛等。</div>
        </div>
      )}
      {tab === 'cases' && (
        <div className="col" style={{ fontSize: 13, lineHeight: 1.75 }}>
          <div className="notice">下列换算区间来自现实行业惯例与公开报道的简化建模，用于游戏内数值平衡，并非精确财务模型。</div>
          <div><b>蕾哈娜 / 布兰妮 / Loud 时期</b>：电台先行预热，看 momentum 择机上架数字下载；《Loud》时期为了让首单夺冠，公司暂时关闭二单下载，使其不分流首单销量，之后重新上架——游戏里对应「电台预热→择机上架」与「暂停商业发售/重新上架」。</div>
          <div><b>死忠盘 + 多版本实体 + 长线打单</b>：靠忠粉购买力、多版本实体/收藏版与长线打单放大销量；早期签唱片约（公司持母带、本人保留词曲），成熟后以发行授权约保留母带并重录旧作反击——游戏里对应多版本捆绑、官网 D2C/签名/限量版与重录旧作事件。</div>
          <div><b>新人苛刻合约与深度折扣</b>：大额预付金换取长期限、低艺人版税与高词曲/商务分成；平台深度折扣冲首周之后，榜单会收紧低价促销规则——游戏里用新人接受度模型与打折促销、促销副作用来体现。</div>
          <div><b>阿黛尔 / 凯蒂·佩里</b>：专辑型艺人靠死忠盘与长线电台，单曲靠多支后续单曲轮番冲冠（《Teenage Dream》一张五冠）——对应专辑消费量、长打单期新鲜度与多首后续单曲；《25》初期不上流媒体保实销——对应“暂不上架流媒体：纯销 +18%”。</div>
          <div><b>专辑 SEA / TEA 速查</b>：2014–2017 为点播音频 1500 次 = 1 张 + 10 首数字单曲 = 1 张；2018–2023 付费音频 1250 / 广告音频 3750 = 1 张；2024–2025 官方视频按广告档计入（3750）；2026 起付费音频或视频 1000 / 广告支持 2500 = 1 张，10 首数字单曲 = 1 张，被动播放与 UGC 不计入。</div>
          <div><b>海外市场</b>：美国以外保留销量、巡演、地区营销、当地合作/分公司、地区欢迎度与粉丝盘，并有 7 大市场地区榜（含日本 Oricon、韩国 Circle 综合榜、英国 Official Charts、欧洲榜、拉美榜、澳新 ARIA 等）；各地有不同流派口味、市场规模与年代红利。详见「全球市场」页（含 r40 新增的「规则图鉴」与「商战手段」页签）。</div>
        </div>
      )}
    </Modal>
  );
}
