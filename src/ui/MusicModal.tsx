/* 原创 OST 音乐播放器 + 年代画集（r33）：68 首曲风配乐（34 曲风 × 2）与 18 幅原创画卷 */
import React, { useMemo, useState } from 'react';
import { Modal } from './components';
import { useAudio, GENRES_WITH_TRACKS, TRACK_BY_ID, BGM_TRACKS, playSfx, SFX_NAMES } from '../audio';

function fmtTime(sec: number): string {
  const s = Math.max(0, Math.floor(Number.isFinite(sec) ? sec : 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

const ARTWORKS: { file: string; title: string; desc: string; tag: string }[] = [
  { file: 'splash.png', title: '霓虹天际线 · 主视觉', desc: '金星西沉、城市亮灯，一张黑胶在暮色中缓缓旋转——唱片帝国的起点。', tag: '主视觉' },
  { file: 'menu_bg.png', title: '黑胶之夜 · 主菜单', desc: '唱片店的暖灯与试听沙发，唱针落下之前最安静的时刻。', tag: '主菜单' },
  { file: 'era_1950.png', title: '1950s · 摇摆与黑胶', desc: '大乐队、金曲电台与金属麦克风：唱片工业的黄金童年。', tag: '年代' },
  { file: 'era_1960.png', title: '1960s · 英伦与摩登', desc: '七彩靶心、电吉他、晶体管收音机与席卷全球的青春浪潮。', tag: '年代' },
  { file: 'era_1970.png', title: '1970s · 迪斯科与放克', desc: '镜面舞球、喇叭裤与舞池里的四拍底鼓。', tag: '年代' },
  { file: 'era_1980.png', title: '1980s · 霓虹与磁带', desc: '合成器、随身听磁带与 MTV 时代的霓虹地平线。', tag: '年代' },
  { file: 'era_1990.png', title: '1990s · 光盘与黄金年代', desc: 'CD 的七彩反光、手提音响与百花齐放的流行盛世。', tag: '年代' },
  { file: 'era_2000.png', title: '2000s · 数字下载', desc: '音乐播放器、耳机与像素均衡器：音乐装进了口袋。', tag: '年代' },
  { file: 'era_2010.png', title: '2010s · 流媒体', desc: '智能手机、云歌单与全球流媒体浪潮。', tag: '年代' },
  { file: 'era_2020.png', title: '2020s · 短视频与全球', desc: '竖屏视频、算法推荐与全球互联的新音乐版图。', tag: '年代' },
  { file: 'studio.png', title: '录音棚 · 混音台', desc: 'VU 表指针跳动、推子推满：一首热单诞生的地方。', tag: '场景' },
  { file: 'stage.png', title: '演唱会 · 聚光灯', desc: '灯光穿过薄雾，全场举起手臂与手机。', tag: '场景' },
  { file: 'charts.png', title: '榜单之夜 · 霓虹广场', desc: '巨幕、领奖台与奖杯：唱片之都的不眠夜。', tag: '场景' },
  { file: 'office.png', title: '唱片公司总部', desc: '金唱片墙、落地窗与城市天际线，唱片帝国的心脏。', tag: '场景' },
  { file: 'radio.png', title: '电台直播间', desc: '铁塔电波与金属话筒，一首歌被全城听见。', tag: '场景' },
  { file: 'tour.png', title: '巡演公路', desc: '巡演大巴驶向亮灯的体育场，公路尽头是下一座城市。', tag: '场景' },
  { file: 'global.png', title: '全球市场', desc: '跨洋航线与数据网络，把音乐送往七大市场。', tag: '场景' },
  { file: 'rivals.png', title: '竞争厂牌', desc: '两座高塔与两顶王冠：行业份额的正面交锋。', tag: '场景' },
];

export function MusicModal({ onClose, initialTab = 'ost' }: { onClose: () => void; initialTab?: 'ost' | 'art' }) {
  const au = useAudio();
  const [tab, setTab] = useState<'ost' | 'art'>(initialTab);
  const [genrePick, setGenrePick] = useState<string>(au.genre);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const track = TRACK_BY_ID[au.trackId] ?? BGM_TRACKS[0];
  const genre = GENRES_WITH_TRACKS.find((g) => g.id === genrePick) ?? GENRES_WITH_TRACKS[0];
  const currentGenre = GENRES_WITH_TRACKS.find((g) => g.id === au.genre);
  const dur = au.duration > 0 ? au.duration : track.duration;
  const totalHours = useMemo(() => (BGM_TRACKS.reduce((t, x) => t + x.duration, 0) / 3600), []);
  const art = lightbox != null ? ARTWORKS[lightbox] : null;
  const eraCovers = ['era_1950.png', 'era_1960.png', 'era_1970.png', 'era_1980.png', 'era_1990.png', 'era_2000.png', 'era_2010.png', 'era_2020.png'];
  const coverCode = (currentGenre?.id ?? '').split('').reduce((t, c) => t + c.charCodeAt(0), 0);
  const coverArt = eraCovers[Math.abs(coverCode) % eraCovers.length];

  return (
    <Modal title="🎵 原创 OST 音乐播放器 · 年代画集" sub={`${GENRES_WITH_TRACKS.length} 曲风 × 2 首原创配乐（${BGM_TRACKS.length} 首 · 约 ${totalHours.toFixed(1)} 小时）+ ${SFX_NAMES.length} 个原创音效 · ${ARTWORKS.length} 幅年代画卷`} icon="" size="xwide" onClose={onClose}
      footer={<div className="grow small muted">所有配乐与画卷均为本作原创程序合成（无第三方版权素材）。配乐为 WAV 无损音质，首次播放某曲风时可能需要短暂加载；按场景自动切换曲风，也可在这里自选。</div>}>
      {/* 正在播放 */}
      <div className="ost-now">
        <div className="ost-cover" style={{ backgroundImage: `url(./art/${coverArt})` }}>
          <span className="ost-cover-disc" />
        </div>
        <div className="grow" style={{ minWidth: 0 }}>
          <div className="row wrap" style={{ gap: 6, alignItems: 'center' }}>
            {au.playing ? <span className="eq-bars" aria-label="正在播放"><i /><i /><i /><i /><i /></span> : <span className="chip" style={{ fontSize: 10 }}>{au.muted ? '🔇 已静音' : '⏸ 已暂停'}</span>}
            <b style={{ fontFamily: 'var(--font-d)', fontSize: 17 }}>{track.title}</b>
            <span className="chip gold">{track.genreName}</span>
            <span className="chip">{track.bpm} BPM</span>
            {au.audioMissing && <span className="chip red">当前构建未包含音频文件</span>}
          </div>
          <div className="ost-progress-row">
            <span className="tiny mono muted">{fmtTime(au.currentTime)}</span>
            <input className="ost-seek" type="range" min={0} max={Math.max(1, Math.floor(dur))} step={1} value={Math.min(Math.floor(dur), Math.floor(au.currentTime))} onChange={(e) => au.seek(Number(e.target.value))} aria-label="播放进度" />
            <span className="tiny mono muted">{fmtTime(dur)}</span>
          </div>
          <div className="row wrap" style={{ gap: 6, alignItems: 'center', marginTop: 6 }}>
            <button className="btn small" onClick={() => { au.prev(); playSfx('swoosh_short'); }} title="上一首（同曲风）">⏮ 上一首</button>
            <button className="btn small primary" onClick={() => { au.toggle(); playSfx('click'); }}>{au.playing ? '⏸ 暂停' : '▶ 播放'}</button>
            <button className="btn small" onClick={() => { au.next(); playSfx('swoosh_short'); }} title="下一首（同曲风）">下一首 ⏭</button>
            <button className={`btn small ${au.muted ? 'dark' : 'ghost'}`} onClick={() => au.toggleMute()}>{au.muted ? '🔇 已静音' : '🔊 静音'}</button>
            <label className="ost-vol"><span className="tiny muted">配乐音量</span><input type="range" min={0} max={100} value={Math.round(au.bgmVol * 100)} onChange={(e) => au.setBgmVol(Number(e.target.value) / 100)} /><span className="tiny mono muted">{Math.round(au.bgmVol * 100)}</span></label>
            <label className="ost-vol"><span className="tiny muted">音效音量</span><input type="range" min={0} max={100} value={Math.round(au.sfxVol * 100)} onChange={(e) => au.setSfxVol(Number(e.target.value) / 100)} /><span className="tiny mono muted">{Math.round(au.sfxVol * 100)}</span></label>
            <button className="btn tiny ghost" onClick={() => playSfx('confirm')} title="试听音效">🔔 试听音效</button>
          </div>
        </div>
      </div>

      <div className="tabs" style={{ marginTop: 12 }}>
        <button className={`tab ${tab === 'ost' ? 'active' : ''}`} onClick={() => setTab('ost')}>🎼 曲风曲库（{GENRES_WITH_TRACKS.length} 曲风 · {BGM_TRACKS.length} 首）</button>
        <button className={`tab ${tab === 'art' ? 'active' : ''}`} onClick={() => setTab('art')}>🖼️ 年代画集（{ARTWORKS.length} 幅）</button>
      </div>

      {tab === 'ost' && (
        <div className="ost-layout">
          <div className="ost-genres">
            {GENRES_WITH_TRACKS.map((g) => (
              <button key={g.id} className={`ost-genre-btn ${genrePick === g.id ? 'sel' : ''} ${au.genre === g.id ? 'playing' : ''}`} onClick={() => { setGenrePick(g.id); playSfx('click'); }}>
                <span>{g.name}</span>
                {au.genre === g.id && au.playing && <span className="eq-mini"><i /><i /><i /></span>}
              </button>
            ))}
          </div>
          <div className="ost-tracks">
            <div className="row wrap between" style={{ gap: 6, marginBottom: 8 }}>
              <b>{genre.name} <span className="muted" style={{ fontWeight: 400 }}>· 原创配乐 {genre.tracks.length} 首</span></b>
              <button className="btn tiny primary" onClick={() => { au.setGenre(genre.id); playSfx('click'); }}>▶ 播放该曲风歌单</button>
            </div>
            <div className="col" style={{ gap: 7 }}>
              {genre.tracks.map((t) => {
                const on = au.trackId === t.id;
                return (
                  <button key={t.id} className={`ost-track ${on ? 'sel' : ''}`} onClick={() => { au.playTrack(t.id); playSfx('click'); }}>
                    <span className="ost-track-play">{on && au.playing ? '❚❚' : '▶'}</span>
                    <span className="grow" style={{ minWidth: 0, textAlign: 'left' }}>
                      <b>{t.title}</b> <span className="tiny muted">· {t.genreName} · {t.bpm} BPM · {fmtTime(t.duration)}</span>
                      <div className="tiny muted">原创 {t.bpm >= 120 ? '快节奏' : t.bpm >= 96 ? '中快板' : '舒缓'} 配乐 · WAV 无损 · {Math.round(t.duration / 60)} 分 {t.duration % 60} 秒</div>
                    </span>
                    {on && <span className="chip gold" style={{ fontSize: 10 }}>当前曲目</span>}
                  </button>
                );
              })}
            </div>
            <div className="notice small" style={{ marginTop: 10 }}>
              🎧 <b>曲风随场景切换：</b>主菜单与总览按年代播放（如 1980s 合成器流行、1990s 嘻哈/R&amp;B、2000s 流行），打开某张作品 / 某位艺人 / 某个企划时自动切到对应曲风的配乐。到这里可以选择任意曲风、单曲循环式切歌或调整音量。
            </div>
            <div className="sfx-bank">
              <div className="tiny muted" style={{ marginBottom: 5 }}>🔔 已收录原创音效 {SFX_NAMES.length} 个（点击试听 · 界面按钮点击、推进周、登顶冠军等场景会自动播放）：</div>
              <div className="row wrap" style={{ gap: 5 }}>
                {SFX_NAMES.map((x) => <button key={x.id} className="btn tiny ghost" onClick={() => playSfx(x.id)} title={`试听音效：${x.label}`}>{x.label}</button>)}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'art' && (
        <div>
          <div className="art-grid">
            {ARTWORKS.map((a, i) => (
              <button key={a.file} className="art-card" onClick={() => { setLightbox(i); playSfx('camera'); }}>
                <img src={`./art/${a.file}`} alt={a.title} loading="lazy" />
                <div className="art-cap">
                  <div className="row wrap" style={{ gap: 5 }}><span className="chip gold" style={{ fontSize: 10 }}>{a.tag}</span><b className="small">{a.title}</b></div>
                  <div className="tiny muted">{a.desc}</div>
                </div>
              </button>
            ))}
          </div>
          <div className="tiny muted" style={{ marginTop: 8 }}>点击任意画卷可放大欣赏。所有画卷为本作原创程序绘制（1920 像素宽），并作为各页面与年代的背景插画使用。</div>
        </div>
      )}

      {art && (
        <div className="art-lightbox" onClick={() => setLightbox(null)}>
          <div className="art-lightbox-inner" onClick={(e) => e.stopPropagation()}>
            <img src={`./art/${art.file}`} alt={art.title} />
            <div className="row wrap between" style={{ gap: 8, padding: '10px 12px' }}>
              <div className="grow"><span className="chip gold" style={{ fontSize: 10 }}>{art.tag}</span> <b>{art.title}</b><div className="tiny muted">{art.desc}</div></div>
              <button className="btn small" onClick={() => setLightbox(null)}>关闭</button>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
