import { Coins, Settings2 } from 'lucide-react';
import { ReactNode } from 'react';
import { totals } from '../lib/engine';
import { go, useGame } from '../lib/store';
import { fmt } from '../ui/kit';

export function Top({ title, sub, children }: { title: string; sub?: ReactNode; children?: ReactNode }) {
  const s = useGame();
  const t = totals(s);
  return (
    <header className="top">
      <div className="grow">
        {sub && <p className="top-sub">{sub}</p>}
        <h1>{title}</h1>
      </div>
      {children}
      <button type="button" className="chip" onClick={() => go('shop')} aria-label={`${fmt(t.gold)} gold. Open shop`}>
        <Coins size={16} strokeWidth={1.5} aria-hidden="true" /><span className="num">{fmt(t.gold)}</span>
      </button>
      <button type="button" className="chip chip-lv" onClick={() => go('status')} aria-label={`Level ${t.level}, ${s.rank}-rank. Open status`}>
        <span className="rank-tag">{s.rank}</span><span className="num">Lv {t.level}</span>
      </button>
      <button type="button" className="icon-btn" onClick={() => go('settings')} aria-label="Settings"><Settings2 size={18} strokeWidth={1.5} /></button>
    </header>
  );
}
