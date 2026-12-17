/* 作弊模式面板：一键加钱、拉满艺人属性、厂牌声望/卖气、完成企划、作品热度、员工、库存、天才新人 */
import React, { useState } from 'react';
import { useStore, reportResult } from '../store';
import { CHEATS, applyCheat } from '../game/cheats';
import { Modal } from './components';

const GROUPS: { id: 'money' | 'artist' | 'label' | 'misc'; title: string; icon: string }[] = [
  { id: 'money', title: '资金', icon: '💰' },
  { id: 'artist', title: '艺人', icon: '🌟' },
  { id: 'label', title: '厂牌与作品', icon: '🏆' },
  { id: 'misc', title: '其他', icon: '🧪' },
];

export function CheatModal({ onClose }: { onClose: () => void }) {
  const { perform, toast } = useStore();
  const [last, setLast] = useState('');
  const run = (id: string, name: string) => {
    const res = perform((d) => applyCheat(d, id));
    const ok = reportResult(res);
    if (ok !== false) { setLast(name); toast(`🧪 作弊生效：${name}`, 'good'); }
  };
  return (
    <Modal title="作弊模式" sub="点一下立即生效 · 不影响存档兼容性 · 随便玩" icon="🧪" size="wide" onClose={onClose}
      footer={<><span className="grow small muted">{last ? `最近生效：${last}` : '想加钱、拉满属性、塞满天才新人，点下面的按钮就行。'}</span><button className="btn primary" onClick={onClose}>关闭</button></>}>
      <div className="notice warn small" style={{ marginBottom: 12 }}>⚠️ 这里是作弊面板：所有按钮都会立刻改动当前公司状态并写入本周新闻，请随意使用。</div>
      <div className="grid g2" style={{ gap: 14 }}>
        {GROUPS.map((g) => (
          <div key={g.id} className="card flat" style={{ padding: 12 }}>
            <div className="card-title" style={{ fontSize: 15 }}>{g.icon} {g.title}</div>
            <div className="col" style={{ gap: 8 }}>
              {CHEATS.filter((c) => c.group === g.id).map((c) => (
                <div key={c.id} className="row" style={{ gap: 10, alignItems: 'flex-start', background: 'var(--card-2)', borderRadius: 10, padding: '8px 10px' }}>
                  <span style={{ fontSize: 20, lineHeight: 1.2 }}>{c.icon}</span>
                  <div className="grow">
                    <div className="b small">{c.name}</div>
                    <div className="tiny muted">{c.desc}</div>
                  </div>
                  <button className="btn small primary" onClick={() => run(c.id, c.name)}>立即生效</button>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Modal>
  );
}
