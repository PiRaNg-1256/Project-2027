import { Clapperboard, Clock, X } from 'lucide-react';
import { ReactNode, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Rank, Stat, STAT_COLOR, STAT_KEYS, STATS } from '../lib/content';
import { buzz } from '../lib/device';
import { adsOff } from '../lib/consent';
import { AdSlot, adNext, Notice, State } from '../lib/engine';
import { getState, onBack, rewarded, useGame } from '../lib/store';
import { clock } from '../lib/time';

export const cx = (...c: unknown[]) => c.filter(x => typeof x === 'string' && x).join(' ');
export const fmt = (n: number) => Math.round(n).toLocaleString();
export const reduced = () =>
  getState().settings.motion === 'reduce' || matchMedia('(prefers-reduced-motion: reduce)').matches;

export function useNow(ms = 1000) {
  const [now, set] = useState(Date.now);
  useEffect(() => { const t = setInterval(() => set(Date.now()), ms); return () => clearInterval(t); }, [ms]);
  return now;
}

/** Counts a number up or down to its new value, so every gain is seen landing. */
export function useTween(value: number, ms = 700) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    if (from.current === value || reduced()) { from.current = value; setShown(value); return; }
    const a = from.current, t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      setShown(Math.round(a + (value - a) * (1 - (1 - k) ** 3)));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); from.current = value; };
  }, [value, ms]);
  return shown;
}

export const wait = (ms: number) => (ms >= 864e5 ? `${Math.floor(ms / 864e5)}d ${Math.floor((ms % 864e5) / 36e5)}h` : clock(ms));

/**
 * A rewarded-ad offer. Every timer on it is real: `until` ends a time-limited offer,
 * and once the slot's limit is used the button turns into a countdown to when it opens again.
 */
export function AdButton({ slot, grant, until, children, className }: {
  slot: AdSlot; grant: (s: State, now: number) => Notice[] | void; until?: number; children: ReactNode; className?: string;
}) {
  const s = useGame();
  const now = useNow(1000);
  const next = adNext(s, slot, now);
  if (adsOff(s) || (until && (now >= until || next))) return null;
  if (next) return <span className="ad-wait"><Clock size={14} strokeWidth={2} aria-hidden="true" />{children} in <span className="num">{wait(next - now)}</span></span>;
  return (
    <button type="button" className={cx('btn btn-sm', className)} onClick={() => void rewarded(slot, grant)}>
      {!s.premium.active && <Clapperboard size={16} strokeWidth={1.5} />}{children}
      {until && <span className="ad-left num">{clock(until - now)}</span>}
    </button>
  );
}

/* ---------- System window ---------- */

export function Win({ title, meta, tone, children, className, actions }: {
  title: ReactNode; meta?: ReactNode; tone?: 'danger' | 'accent'; children: ReactNode; className?: string; actions?: ReactNode;
}) {
  return (
    <section className={cx('win', tone && 'win-' + tone, className)}>
      <header className="win-h">
        <h2 className="win-t">{title}</h2>
        {meta && <span className="win-m">{meta}</span>}
        {actions}
      </header>
      {children}
    </section>
  );
}

/** The System's voice: one bracketed line that types itself out when it changes. */
export function Voice({ text, tone }: { text: string; tone?: 'danger' }) {
  const [shown, setShown] = useState(text);
  useEffect(() => {
    if (reduced()) return setShown(text);
    let i = 0, raf = 0, last = 0;
    const step = (t: number) => {
      if (t - last > 16) { i += 2; last = t; setShown(text.slice(0, i)); }
      if (i < text.length) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [text]);
  return <p className={cx('voice', tone && 'voice-' + tone)} aria-live="polite" aria-label={text}>[ {shown} ]</p>;
}

export function Bar({ value, max, tone, label }: { value: number; max: number; tone?: 'danger' | 'muted'; label?: string }) {
  const p = max > 0 ? Math.min(1, value / max) : 0;
  return (
    <div className={cx('bar', tone && 'bar-' + tone)} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}>
      <i style={{ transform: `scaleX(${p})` }} />
    </div>
  );
}

/* ---------- hold to clear ---------- */

export function Hold({ onDone, children, className, ms = 650, disabled, label }: {
  onDone: () => void; children: ReactNode; className?: string; ms?: number; disabled?: boolean; label?: string;
}) {
  const [holding, setHolding] = useState(false);
  const timer = useRef(0);
  const instant = !getState().settings.holdToClear;
  const stop = () => { clearTimeout(timer.current); setHolding(false); };
  const start = (e: React.PointerEvent) => {
    if (disabled || instant || e.button > 0) return;
    setHolding(true);
    buzz('tap');
    timer.current = window.setTimeout(() => { setHolding(false); buzz('success'); onDone(); }, ms);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <button
      type="button" disabled={disabled} aria-label={label}
      className={cx('btn hold', holding && 'holding', className)} style={{ '--hold': ms + 'ms' } as React.CSSProperties}
      onPointerDown={start} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}
      onContextMenu={e => e.preventDefault()}
      onClick={e => { if (instant || e.detail === 0) onDone(); }} // keyboard and screen readers activate directly
    >
      {children}
    </button>
  );
}

/* ---------- sheets ---------- */

export function Sheet({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const close = useRef(onClose);
  close.current = onClose;
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const off = onBack(() => close.current());
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close.current();
    addEventListener('keydown', key);
    const prev = document.activeElement as HTMLElement | null;
    (panel.current?.querySelector('[autofocus]') as HTMLElement | null || panel.current)?.focus();
    return () => { off(); removeEventListener('keydown', key); prev?.focus?.(); };
  }, []);
  return createPortal(
    <div className="scrim" onPointerDown={e => e.target === e.currentTarget && onClose()}>
      <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className={cx('sheet', wide && 'sheet-wide')}>
        <header className="sheet-h">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}><X size={18} strokeWidth={1.5} /></button>
        </header>
        <div className="sheet-b">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

export function Seg<T extends string | number>({ value, options, onChange, label }: {
  value: T; options: { v: T; l: ReactNode }[]; onChange: (v: T) => void; label: string;
}) {
  return (
    <div className="seg" role="radiogroup" aria-label={label}>
      {options.map(o => (
        <button type="button" role="radio" aria-checked={o.v === value} key={String(o.v)} className={cx(o.v === value && 'on')} onClick={() => onChange(o.v)}>
          {o.l}
        </button>
      ))}
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="field">
      <span className="field-l">{label}</span>
      {children}
      {hint && <span className="field-h">{hint}</span>}
    </label>
  );
}

export function Toggle({ on, onChange, label, hint }: { on: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} className="toggle-row" onClick={() => onChange(!on)}>
      <span className="grow"><span className="t1">{label}</span>{hint && <span className="field-h">{hint}</span>}</span>
      <span className={cx('switch', on && 'on')} aria-hidden="true"><i /></span>
    </button>
  );
}

export function StatPick({ value, onChange }: { value: Stat; onChange: (s: Stat) => void }) {
  return <Seg label="Stat" value={value} onChange={onChange} options={STAT_KEYS.map(k => ({ v: k, l: STATS[k].short }))} />;
}

/* ---------- rank dial: the status screen's moment ---------- */

export function RankDial({ rank, progress, size = 168, color }: { rank: Rank; progress: number; size?: number; color: string }) {
  const ticks = 60;
  const lit = Math.round(Math.max(0, Math.min(1, progress)) * ticks);
  return (
    <svg className="dial" width={size} height={size} viewBox="0 0 200 200" role="img" aria-label={`${rank}-rank, ${Math.round(progress * 100)}% to the next rank level`}>
      <circle cx="100" cy="100" r="76" fill="none" stroke="var(--line2)" />
      <circle cx="100" cy="100" r="70" fill="var(--bg0)" />
      {Array.from({ length: ticks }, (_, i) => {
        const a = (i / ticks) * Math.PI * 2 - Math.PI / 2;
        const long = i % 5 === 0;
        const r1 = long ? 82 : 85, r2 = 93;
        return (
          <line key={i} x1={100 + Math.cos(a) * r1} y1={100 + Math.sin(a) * r1} x2={100 + Math.cos(a) * r2} y2={100 + Math.sin(a) * r2}
            stroke={i < lit ? color : 'var(--line2)'} strokeWidth={long ? 2 : 1.25} strokeLinecap="round" />
        );
      })}
      <text x="100" y="104" textAnchor="middle" dominantBaseline="middle" className="dial-letter" fill={color}>{rank}</text>
      <text x="100" y="150" textAnchor="middle" className="dial-cap">rank</text>
    </svg>
  );
}

/* ---------- stat radar ---------- */

export function Radar({ stats, color, size = 280 }: { stats: Record<Stat, number>; color: string; size?: number }) {
  const max = Math.max(30, ...Object.values(stats)) * 1.12;
  const pt = (i: number, r: number) => {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
    return [150 + Math.cos(a) * r, 150 + Math.sin(a) * r];
  };
  const ring = (f: number) => STAT_KEYS.map((_, i) => pt(i, 104 * f).join(',')).join(' ');
  const shape = STAT_KEYS.map((k, i) => pt(i, 104 * Math.max(0.04, stats[k] / max)).join(',')).join(' ');
  return (
    <svg className="radar" width={size} height={size} viewBox="0 0 300 300" role="img"
      aria-label={STAT_KEYS.map(k => `${STATS[k].name} ${stats[k]}`).join(', ')}>
      {[0.25, 0.5, 0.75, 1].map(f => <polygon key={f} points={ring(f)} fill="none" stroke="var(--line)" />)}
      {STAT_KEYS.map((_, i) => { const [x, y] = pt(i, 104); return <line key={i} x1="150" y1="150" x2={x} y2={y} stroke="var(--line)" />; })}
      <polygon points={shape} fill={color} fillOpacity="0.16" stroke={color} strokeWidth="1.5" strokeLinejoin="round" />
      {STAT_KEYS.map((k, i) => {
        const [x, y] = pt(i, 104 * Math.max(0.04, stats[k] / max));
        return <circle key={k} cx={x} cy={y} r="4.5" fill={STAT_COLOR[k]} className="radar-dot" />;
      })}
      {STAT_KEYS.map((k, i) => {
        const [x, y] = pt(i, 132);
        return (
          <g key={k} transform={`translate(${x},${y})`}>
            <text textAnchor="middle" y="-4" className="radar-k" fill={STAT_COLOR[k]}>{STATS[k].short}</text>
            <text textAnchor="middle" y="13" className="radar-v">{stats[k]}</text>
          </g>
        );
      })}
    </svg>
  );
}

/* ---------- echo sigil: a glyph drawn from the habit's id ---------- */

export function Sigil({ seed, tier, color, size = 56 }: { seed: string; tier: number; color: string; size?: number }) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const n = 5 + (h % 3);
  const pts = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    return [32 + Math.cos(a) * 20, 32 + Math.sin(a) * 20];
  });
  const chords: [number, number][] = [];
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) if ((h >> ((i * n + j) % 29)) & 1) chords.push([i, j]);
  const ink = tier >= 2 ? color : 'var(--t2)';
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="sigil">
      <circle cx="32" cy="32" r="29" fill="var(--bg0)" stroke="var(--line2)" />
      {tier >= 3 && <circle cx="32" cy="32" r="25" fill="none" stroke={ink} strokeOpacity=".5" />}
      {chords.map(([a, b], i) => <line key={i} x1={pts[a][0]} y1={pts[a][1]} x2={pts[b][0]} y2={pts[b][1]} stroke={ink} strokeWidth="1.4" strokeLinecap="round" />)}
      {pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={tier >= 1 ? 2.2 : 1.6} fill={ink} />)}
    </svg>
  );
}

/* ---------- random box: a physical object with light and weight ---------- */

export function BoxArt({ size = 132, opening }: { size?: number; opening?: boolean }) {
  return (
    <svg className={cx('box-art', opening && 'opening')} width={size} height={size} viewBox="0 0 160 160" aria-hidden="true">
      <defs>
        <linearGradient id="bx-top" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#3d342a" /><stop offset="1" stopColor="#241e18" /></linearGradient>
        <linearGradient id="bx-left" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#272019" /><stop offset="1" stopColor="#15110d" /></linearGradient>
        <linearGradient id="bx-right" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1b1612" /><stop offset="1" stopColor="#0c0a08" /></linearGradient>
        <radialGradient id="bx-shadow"><stop offset="0" stopColor="#000" stopOpacity=".55" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient>
      </defs>
      <ellipse cx="80" cy="136" rx="58" ry="10" fill="url(#bx-shadow)" />
      <g className="box-body">
        <path d="M80 72 L130 50 L130 108 L80 132 Z" fill="url(#bx-right)" />
        <path d="M80 72 L30 50 L30 108 L80 132 Z" fill="url(#bx-left)" />
        <path d="M80 72 L30 50 L30 108 L80 132 Z M80 72 L130 50" fill="none" stroke="#ffffff" strokeOpacity=".07" />
        <path d="M80 80 L80 130" stroke="var(--accent)" strokeOpacity=".55" strokeWidth="1.5" />
      </g>
      <g className="box-lid">
        <path d="M80 28 L132 48 L80 70 L28 48 Z" fill="url(#bx-top)" />
        <path d="M80 28 L132 48 L80 70 L28 48 Z" fill="none" stroke="#ffffff" strokeOpacity=".12" />
        <path d="M54 38 L106 59" stroke="var(--accent)" strokeOpacity=".7" strokeWidth="1.5" />
        <rect x="74" y="44" width="12" height="8" rx="2" transform="rotate(-22 80 48) skewX(20)" fill="var(--accent)" fillOpacity=".85" />
      </g>
    </svg>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="empty"><p className="t1">{title}</p>{children && <p className="t3 small">{children}</p>}</div>;
}
