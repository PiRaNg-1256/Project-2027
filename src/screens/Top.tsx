import { Coins, Flame, Settings2 } from 'lucide-react';
import { ReactNode } from 'react';
import { isRestDay, streaks, today, totals } from '../lib/engine';
import { go, useGame } from '../lib/store';
import { dayBounds } from '../lib/time';
import { cx, fmt, useTween } from '../ui/kit';

/** Streak flame grows hotter at 7, 30 and 100 days: the longer it is, the more a miss would cost. */
const flame = (n: number) => (n >= 100 ? 'f4' : n >= 30 ? 'f3' : n >= 7 ? 'f2' : n >= 1 ? 'f1' : 'f0');

export function Top({ title, sub, children }: { title: string; sub?: ReactNode; children?: ReactNode }) {
  const s = useGame();
  const t = totals(s);
  const now = Date.now();
  const day = today(s, now);
  const streak = streaks(s, day).current;
  const open = s.daily.length > 0 && !s.days[day]?.cleared && !isRestDay(s, day);
  const risk = open && streak > 0 && dayBounds(now, s.settings.resetHour).end - now < 3 * 3600e3;
  const p = t.into / t.need;
  const gold = useTween(t.gold);
  return (
    <header className="top">
      <div className="hud">
        <button type="button" className="chip chip-lv" onClick={() => go('status')} aria-label={`Level ${t.level}, ${s.rank}-rank, ${t.into} of ${t.need} XP. Open status`}>
          <svg className="lv-ring" width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
            <circle cx="15" cy="15" r="13" className="lv-bg" />
            <circle cx="15" cy="15" r="13" className="lv-fg" pathLength={100} strokeDasharray={`${p * 100} 100`} transform="rotate(-90 15 15)" />
            <text x="15" y="19.5" textAnchor="middle" className="lv-rank">{s.rank}</text>
          </svg>
          <span className="lv-t"><span className="lv-k">LV</span><b className="num">{t.level}</b></span>
        </button>
        <button type="button" className={cx('chip chip-streak', flame(streak), risk && 'risk')} onClick={() => go('status')}
          aria-label={`${streak} day streak${risk ? ', at risk: the daily quest is still open' : ''}. Open status`}>
          <Flame size={18} strokeWidth={2} aria-hidden="true" /><b className="num">{streak}</b>
        </button>
        <button type="button" className="chip chip-gold" onClick={() => go('shop')} aria-label={`${fmt(t.gold)} gold. Open shop`}>
          <Coins size={16} strokeWidth={2} aria-hidden="true" /><b className="num">{fmt(gold)}</b>
        </button>
        <span className="grow" />
        {children}
        <button type="button" className="icon-btn" onClick={() => go('settings')} aria-label="Settings"><Settings2 size={18} strokeWidth={1.5} /></button>
      </div>
      <div>
        {sub && <p className="top-sub">{sub}</p>}
        <h1>{title}</h1>
      </div>
    </header>
  );
}
