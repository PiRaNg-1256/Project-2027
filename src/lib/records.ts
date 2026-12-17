// Records and insights, computed only from the player's own logs.
import { RANK_LEVEL, Stat } from './content';
import { isRestDay, itemsFor, need, nextRank, State, target, totals, weekKey } from './engine';
import { addDays, dayKey, fmtDay, weekday, WEEKDAYS } from './time';

export type Cell = { day: string; status: 'clear' | 'rest' | 'held' | 'miss' | 'today' | 'future' | 'before' };

export function heatmap(s: State, today: string, weeks: number): Cell[] {
  const start = addDays(weekKey(today), -7 * (weeks - 1));
  return Array.from({ length: weeks * 7 }, (_, i) => {
    const day = addDays(start, i);
    const log = s.days[day];
    const status: Cell['status'] = day > today ? 'future' : day < s.player.created ? 'before'
      : log?.cleared ? 'clear' : log?.prot ? 'held' : isRestDay(s, day) ? 'rest' : day === today ? 'today' : 'miss';
    return { day, status };
  });
}

export function xpByDay(s: State, today: string, n: number) {
  const from = addDays(today, -(n - 1));
  const out = new Map<string, number>();
  for (let i = 0; i < n; i++) out.set(addDays(from, i), 0);
  for (const a of s.awards) if (out.has(a.day)) out.set(a.day, out.get(a.day)! + a.xp);
  return [...out.entries()].map(([day, xp]) => ({ day, xp }));
}

export function summary(s: State, today: string) {
  const last30 = Array.from({ length: 30 }, (_, i) => addDays(today, -i - 1)).filter(d => d >= s.player.created && !isRestDay(s, d));
  const cleared30 = last30.filter(d => s.days[d]?.cleared || s.days[d]?.prot).length;
  const runs = s.runs.filter(r => r.result === 'cleared');
  return {
    clears: Object.values(s.days).filter(l => l.cleared).length,
    rate30: last30.length ? Math.round((cleared30 / last30.length) * 100) : null,
    focus: runs.reduce((n, r) => n + r.minutes, 0),
    runs: runs.length,
    quests: s.awards.filter(a => a.k.startsWith('quest:')).length,
    gates: s.gates.filter(g => g.cleared).length,
  };
}

export interface Insight { label: string; value: string; detail: string }

const rate = (days: string[], s: State) => days.length ? days.filter(d => s.days[d]?.cleared).length / days.length : 0;
const pct = (x: number) => Math.round(x * 100) + '%';

export function insights(s: State, now: number): Insight[] {
  const today = dayKey(now, s.settings.resetHour);
  const out: Insight[] = [];
  const past = Array.from({ length: 84 }, (_, i) => addDays(today, -i - 1)).filter(d => d >= s.player.created && !isRestDay(s, d));

  const byDay = WEEKDAYS.map((_, w) => past.filter(d => weekday(d) === w)).map(ds => ({ n: ds.length, r: rate(ds, s) }));
  const ranked = byDay.map((x, w) => ({ ...x, w })).filter(x => x.n >= 2).sort((a, b) => b.r - a.r);
  if (ranked.length >= 3) {
    const best = ranked[0], worst = ranked[ranked.length - 1];
    out.push({ label: 'Strongest day', value: WEEKDAYS[best.w], detail: `${pct(best.r)} cleared, against ${pct(worst.r)} on ${WEEKDAYS[worst.w]}s` });
  }

  const hours = past.slice(0, 30).map(d => s.days[d]?.cleared).filter(Boolean).map(t => {
    const d = new Date(t!); return d.getHours() * 60 + d.getMinutes();
  }).sort((a, b) => a - b);
  if (hours.length >= 5) {
    const m = hours[Math.floor(hours.length / 2)];
    out.push({ label: 'Usual clear time', value: `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`, detail: `Median of your last ${hours.length} clears` });
  }

  const withCond = past.filter(d => s.days[d]?.cond);
  const split = (f: (d: string) => boolean, label: string, yes: string, no: string) => {
    const a = withCond.filter(f), b = withCond.filter(d => !f(d));
    if (a.length >= 4 && b.length >= 4) out.push({ label, value: `${pct(rate(a, s))} vs ${pct(rate(b, s))}`, detail: `Clear rate ${yes} vs ${no}` });
  };
  split(d => s.days[d].cond!.sleep >= 7, 'Sleep', 'after 7+ hours of sleep', 'after less');
  split(d => s.days[d].cond!.energy >= 4, 'Energy', 'on high-energy mornings', 'on low ones');

  const recent = past.slice(0, 30);
  const items = s.daily.map(i => {
    const days = recent.filter(d => itemsFor(s, d, today).some(x => x.id === i.id));
    const done = days.filter(d => s.days[d]?.cleared || (s.days[d]?.p[i.id] || 0) >= target(i, s.days[d])).length;
    return { name: i.name, n: days.length, r: days.length ? done / days.length : 1 };
  }).filter(x => x.n >= 7).sort((a, b) => a.r - b.r);
  if (items.length && items[0].r < 0.9) out.push({ label: 'Weakest objective', value: items[0].name, detail: `Done on ${pct(items[0].r)} of the last ${items[0].n} days` });

  const t = totals(s);
  const nr = nextRank(s);
  const gained = s.awards.filter(a => a.day >= addDays(today, -14)).reduce((n, a) => n + a.xp, 0) / 14;
  if (nr && gained > 0) {
    let xpNeeded = -t.into, l = t.level;
    while (l < RANK_LEVEL[nr]) xpNeeded += need(l++);
    const days = Math.ceil(Math.max(0, xpNeeded) / gained);
    out.push({
      label: `${nr}-rank forecast`, value: days ? fmtDay(addDays(today, days), { month: 'short', day: 'numeric', year: 'numeric' }) : 'Trial ready',
      detail: `At your 14 day pace of ${Math.round(gained)} XP a day, level ${RANK_LEVEL[nr]} in ${days} days`,
    });
  }
  return out;
}

export const statGain = (s: State, today: string, stat: Stat) =>
  s.awards.filter(a => a.stat === stat && a.day > addDays(today, -7)).reduce((n, a) => n + a.xp, 0);

