/* r61：专辑 filler 量产弹窗——批量外包补录非主打曲目（快速补足专辑曲目数，但质量偏低、不可打单） */
import React, { useMemo, useState } from 'react';
import { useStore, reportResult } from '../store';
import { Modal, fmtMoney, fmtNum } from './components';
import { FILLER_HOOK_CAP, FILLER_QUALITY_CAP, fillerBatchPreview } from '../game/projects';
import { batchProduceFillerAction } from '../game/actions';

export function FillerBatchModal({ projectId, onClose }: { projectId: string; onClose: () => void }) {
  const { state, perform } = useStore();
  const project = state?.projects.find((p) => p.id === projectId);
  const tracksNow = project?.tracks.length ?? 0;
  const maxAdd = Math.min(8, Math.max(1, 24 - tracksNow));
  const defaultCount = tracksNow < 8 ? Math.min(maxAdd, 8 - tracksNow) : Math.min(maxAdd, 2);
  const [count, setCount] = useState<number>(defaultCount);
  const s = state!;
  const preview = useMemo(() => fillerBatchPreview(s, project ?? null, count), [s, project, count]);
  if (!state || !project) return null;
  const clampCount = (n: number) => Math.max(1, Math.min(maxAdd, Math.round(n)));
  const setSafe = (n: number) => setCount(clampCount(n));
  const to8 = 8 - tracksNow;
  const to10 = 10 - tracksNow;
  const to12 = 12 - tracksNow;
  const to16 = 16 - tracksNow;
  const presets = [
    to8 > 0 ? { label: `补到 8 首（专辑线 · +${to8}）`, n: to8 } : null,
    to10 > 0 ? { label: `补到 10 首（+${to10}）`, n: to10 } : null,
    to12 > 0 ? { label: `补到 12 首（+${to12}）`, n: to12 } : null,
    to16 > 0 ? { label: `补到 16 首（+${to16}）`, n: to16 } : null,
  ].filter((x): x is { label: string; n: number } => !!x && x.n >= 1 && x.n <= maxAdd);
  const disabled = !preview.ok;
  const submit = () => {
    const res = perform((d) => batchProduceFillerAction(d, projectId, count) as any);
    if (reportResult(res, `已量产 ${count} 首 filler`)) onClose();
  };
  return (
    <Modal
      title={`🎼 量产 filler · 《${project.title}》`}
      sub={`${preview.typeNow === 'ep' ? 'EP' : '专辑'} · 当前 ${tracksNow} 首（上限 24）· 外包写歌营批量补录非主打曲目，立刻完成`}
      icon="🎼"
      onClose={onClose}
      footer={<>
        <div className="grow small muted">{preview.ok ? `将补录 ${count} 首 · 花费 ${fmtMoney(preview.totalCost)} · 现共 ${preview.tracksAfter} 首${preview.upgradesToAlbum ? '（自动升格为专辑）' : ''}` : (preview.error ?? '')}</div>
        <button className="btn ghost" onClick={onClose}>取消</button>
        <button className="btn primary" disabled={disabled} onClick={submit}>🎼 批量补录 {count} 首（{fmtMoney(preview.totalCost)}）</button>
      </>}
    >
      <div className="col" style={{ gap: 12 }}>
        <div className="notice small">
          🎼 <b>量产 filler 是什么：</b>把非主打曲目外包给写歌营按模板批量补录——<b>立刻完成、不占录制队列、不需要艺人进棚</b>，单价远低于正式录一首歌（约 1/4–1/3）。普通产出仍偏低（中心约团队正常水准的 85% / 82%，拉低均质、深曲均分与整体性，并按 filler 占比扣乐评），但 <b>r69 起不再把上限焊死在 72/68</b>：每首有 <b>{preview.gemChance}% 概率出彩（gem）</b>，质量 / 抓耳大幅拔高（最高 {FILLER_QUALITY_CAP} / {FILLER_HOOK_CAP}，常见 80+）——<b>意外成好歌的 filler 不计入 fillerRatio 凑数曲，也更容易被粉丝翻红</b>。
          未扶正前仍<b>不能作为单曲（先行曲 / 后续打单曲）发行</b>；批量补录每首让艺人觉得在凑数（快乐 -0.25）。<b>主打与冲榜曲请留给正式录制的歌曲，但低成本加厚专辑时也可能捡到宝。</b>r1027 起 filler 不再全部套用专辑主流派与同一主题：多数贴近专辑主流派，少量落到亲缘子流派，主题按流派契合度轮换，避免一张专辑后半张风格同质化。
        </div>

        <div className="card flat" style={{ padding: 12 }}>
          <div className="card-title" style={{ fontSize: 15 }}>补录数量 <span className="more">单次最多 8 首 · 曲目上限 24 首（还可补 {Math.max(0, 24 - tracksNow)} 首）</span></div>
          {presets.length > 0 && (
            <div className="row wrap" style={{ gap: 6, marginBottom: 8 }}>
              {presets.map((p) => (
                <button key={p.n} className={`btn tiny ${count === p.n ? 'primary' : ''}`} onClick={() => setSafe(p.n)}>{p.label}</button>
              ))}
            </div>
          )}
          <div className="row wrap" style={{ gap: 8, alignItems: 'center' }}>
            <button className="btn small" onClick={() => setCount((c) => clampCount(c - 1))} disabled={count <= 1}>−</button>
            <b className="mono" style={{ fontSize: 20, minWidth: 34, textAlign: 'center' }}>{count}</b>
            <button className="btn small" onClick={() => setCount((c) => clampCount(c + 1))} disabled={count >= maxAdd}>＋</button>
            {[1, 2, 4, 8].filter((n) => n <= maxAdd).map((n) => (
              <button key={n} className={`btn tiny ${count === n ? 'primary' : ''}`} onClick={() => setSafe(n)}>+{n} 首</button>
            ))}
            <span className="small muted">→ 补录后共 <b>{tracksNow + count}</b> 首（{count} × 约 {fmtMoney(preview.unitCostFirst, false)}{count > 1 ? ' 起' : ''} · 合计 <b>{fmtMoney(preview.totalCost)}</b>）</span>
          </div>
        </div>

        <div className="grid g2" style={{ gap: 10 }}>
          <div className="card flat" style={{ padding: 12 }}>
            <div className="card-title" style={{ fontSize: 15 }}>📊 补录前 → 补录后（预估）</div>
            <div className="kv small">
              <span className="k">曲目 / 规格</span><span className="v">{tracksNow} 首（{preview.typeNow === 'ep' ? 'EP' : '专辑'}）→ {tracksNow + count} 首（{preview.typeAfter === 'ep' ? 'EP' : '专辑'}）{preview.upgradesToAlbum ? ' · 自动升格为专辑' : ''}</span>
              <span className="k">专辑均质</span><span className="v">{preview.avgQualityNow || '—'} → <b>{preview.avgQualityAfter}</b></span>
              <span className="k">平均抓耳</span><span className="v">{preview.avgHookNow || '—'} → <b>{preview.avgHookAfter}</b></span>
              <span className="k">整体性</span><span className="v">{preview.cohesionNow} → <b>{preview.cohesionAfter}</b></span>
              <span className="k">filler 占比</span><span className="v">{preview.fillersAfter} 首 / {tracksNow + count} 首（{Math.round(preview.fillerRatioAfter * 100)}%，普通/未扶正 filler 扣乐评；gem 好歌免计）</span>
              <span className="k">艺人快乐</span><span className="v">-{Math.round(0.25 * count * 100) / 100}（凑数感）</span>
            </div>
          </div>
          <div className="card flat" style={{ padding: 12 }}>
            <div className="card-title" style={{ fontSize: 15 }}>🎚️ 单首 filler 预估</div>
            <div className="kv small">
              <span className="k">质量</span><span className="v">普通约 <b>{preview.estQuality}</b>（{preview.estQualityMin}–{preview.estQualityMax}；上限 {FILLER_QUALITY_CAP}）</span>
              <span className="k">抓耳度</span><span className="v">普通约 <b>{preview.estHook}</b>（{preview.estHookMin}–{preview.estHookMax}；上限 {FILLER_HOOK_CAP}）</span>
              <span className="k">出彩 gem</span><span className="v"><b>{preview.gemChance}%</b> 每首 · 质 / 钩最高 {preview.estGemQuality}+ / {FILLER_HOOK_CAP}（免计 fillerRatio，更容易翻红）</span>
              <span className="k">火花</span><span className="v">无（流水线补曲，但 gem 自带记忆点）</span>
              <span className="k">单价</span><span className="v">{fmtMoney(preview.unitCostFirst)} 起（随已有曲目数每首 +4%，按年代物价折算）</span>
              <span className="k">打单</span><span className="v">未扶正前不可作为单曲；翻红 / 回炉后可打单</span>
            </div>
            <div className="tiny muted" style={{ marginTop: 6 }}>
              适用：① 已有 4–7 首正式歌曲时，补到 8 首把 EP 升格为完整专辑；② 给 8–12 首的专辑加厚后半张、凑多碟时长；③ 低成本铺专辑顺手抽 gem（每首约 {preview.gemChance}%）。gem 不扣 fillerRatio，但仍是 filler，需翻红或回炉才能打单；普通 filler 占比建议控制在 15% 以内。
            </div>
          </div>
        </div>
        {!preview.ok && preview.error && <div className="notice small" style={{ color: 'var(--bad)' }}>⛔ {preview.error}</div>}
      </div>
    </Modal>
  );
}
