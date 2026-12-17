// Day keys are local calendar dates (YYYY-MM-DD) shifted by the player's reset hour.
const pad = (n: number) => String(n).padStart(2, '0');

export function iso(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parse(key: string) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

export function addDays(key: string, n: number) {
  const d = parse(key);
  d.setDate(d.getDate() + n);
  return iso(d);
}

export function diffDays(a: string, b: string) {
  return Math.round((parse(b).getTime() - parse(a).getTime()) / 864e5);
}

export function dayKey(now: number, resetHour: number) {
  const d = new Date(now);
  if (d.getHours() < resetHour) d.setDate(d.getDate() - 1);
  return iso(d);
}

export function weekday(key: string) {
  return parse(key).getDay();
}

/** Start and end (ms) of the System day containing `now`. */
export function dayBounds(now: number, resetHour: number) {
  const end = new Date(now);
  end.setHours(resetHour, 0, 0, 0);
  if (end.getTime() <= now) end.setDate(end.getDate() + 1);
  const start = new Date(end);
  start.setDate(start.getDate() - 1);
  return { start: start.getTime(), end: end.getTime() };
}

export function clock(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}

export function short(ms: number) {
  const m = Math.max(0, Math.round(ms / 60000));
  if (m < 60) return `${m}m`;
  return `${Math.floor(m / 60)}h ${pad(m % 60)}m`;
}

export function fmtDay(key: string, opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }) {
  return parse(key).toLocaleDateString(undefined, opts);
}

export function monthKey(key: string) {
  return key.slice(0, 7);
}

export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
