// Native services: storage, haptics, sound, notifications, sharing. Each has a browser fallback.
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Share } from '@capacitor/share';
import { native } from './config';
import { activeRun, dailyDone, dueItems, isRestDay, State, streaks } from './engine';
import { addDays, dayKey, parse } from './time';

/* ---------- storage: two slots written alternately, the newest valid one wins ---------- */

const SLOTS = ['save-a.json', 'save-b.json'];
const LS = 'awaken.save';
let nextSlot = 0;

async function readSlot(path: string): Promise<{ t: number; s: State } | null> {
  try {
    const r = await Filesystem.readFile({ path, directory: Directory.Data, encoding: Encoding.UTF8 });
    const text = typeof r.data === 'string' ? r.data : await r.data.text();
    const parsed = JSON.parse(text);
    return parsed?.s?.v ? parsed : null;
  } catch {
    return null;
  }
}

export async function loadSave(): Promise<State | null> {
  if (!native) {
    try { return JSON.parse(localStorage.getItem(LS) || 'null')?.s || null; } catch { return null; }
  }
  const [a, b] = await Promise.all(SLOTS.map(readSlot));
  const newest = a && (!b || a.t >= b.t) ? a : b;
  nextSlot = newest === a ? 1 : 0;
  return newest?.s || null;
}

export async function writeSave(s: State) {
  const text = JSON.stringify({ t: Date.now(), s });
  if (!native) return localStorage.setItem(LS, text);
  await Filesystem.writeFile({ path: SLOTS[nextSlot], data: text, directory: Directory.Data, encoding: Encoding.UTF8 });
  nextSlot = 1 - nextSlot;
}

/* ---------- haptics and sound ---------- */

export const prefs = { haptics: true, sound: true };
type Buzz = 'tap' | 'tick' | 'success' | 'heavy' | 'warn';
export function buzz(kind: Buzz) {
  if (!prefs.haptics) return;
  if (!native) return void navigator.vibrate?.(kind === 'heavy' ? 40 : kind === 'tap' ? 8 : 18);
  const p = kind === 'success' ? Haptics.notification({ type: NotificationType.Success })
    : kind === 'warn' ? Haptics.notification({ type: NotificationType.Warning })
    : Haptics.impact({ style: kind === 'heavy' ? ImpactStyle.Heavy : kind === 'tick' ? ImpactStyle.Medium : ImpactStyle.Light });
  p.catch(() => {});
}

let audio: AudioContext | null = null;
const NOTES: Record<string, [number, number, number][]> = {
  // [frequency, start s, length s]
  tick: [[1320, 0, 0.05]],
  clear: [[660, 0, 0.09], [990, 0.08, 0.16]],
  level: [[523, 0, 0.12], [659, 0.1, 0.12], [784, 0.2, 0.12], [1047, 0.3, 0.35]],
  open: [[880, 0, 0.06], [1175, 0.06, 0.06], [1568, 0.12, 0.2]],
  alert: [[196, 0, 0.22], [185, 0.24, 0.32]],
  notice: [[740, 0, 0.08], [1110, 0.1, 0.18]],
};
export function sound(name: keyof typeof NOTES) {
  if (!prefs.sound) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') void audio.resume();
    const t0 = audio.currentTime + 0.01;
    for (const [f, start, len] of NOTES[name]) {
      const o = audio.createOscillator(), g = audio.createGain();
      o.type = name === 'alert' ? 'sawtooth' : 'sine';
      o.frequency.value = f;
      g.gain.setValueAtTime(0, t0 + start);
      g.gain.linearRampToValueAtTime(name === 'alert' ? 0.05 : 0.08, t0 + start + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + start + len);
      o.connect(g).connect(audio.destination);
      o.start(t0 + start);
      o.stop(t0 + start + len + 0.02);
    }
  } catch { /* audio unavailable */ }
}

/* ---------- local notifications ---------- */

const MORNING = 100, WARNING = 200, DUNGEON = 300, PRAYER = 400, LAST = 499;
let channelReady = false;

export async function askNotifications() {
  if (!native) return false;
  try {
    const p = await LocalNotifications.requestPermissions();
    return p.display === 'granted';
  } catch { return false; }
}

function at(day: string, hm: string, resetHour: number) {
  const [h, m] = hm.split(':').map(Number);
  const d = parse(day);
  if (h < resetHour) d.setDate(d.getDate() + 1); // the clock time falls after midnight inside this System day
  d.setHours(h, m, 0, 0);
  return d;
}

/** Re-plans the next week of reminders. Cheap enough to call after every change that matters. */
export async function planNotifications(s: State, now = Date.now()) {
  if (!native || !s.ready) return;
  try {
    if ((await LocalNotifications.checkPermissions()).display !== 'granted') return;
    if (!channelReady) {
      await LocalNotifications.createChannel({ id: 'system', name: 'System', importance: 4, vibration: true }).catch(() => {});
      channelReady = true;
    }
    const pending = await LocalNotifications.getPending();
    const ours = pending.notifications.filter(n => n.id >= MORNING && n.id <= LAST);
    if (ours.length) await LocalNotifications.cancel({ notifications: ours.map(n => ({ id: n.id })) });

    const today = dayKey(now, s.settings.resetHour);
    const streak = streaks(s, today).current;
    const prays = s.daily.some(i => i.name === 'Prayer') ? s.settings.prayers.slice(0, 7) : [];
    const list = [];
    for (let i = 0; i < 7; i++) {
      const day = addDays(today, i);
      prays.forEach((t, k) => {
        const when = at(day, t, s.settings.resetHour);
        if (when.getTime() > now) list.push({
          id: PRAYER + i * 10 + k, title: 'Hour of prayer', body: '[ Your prayer is due. Mark it when it is done. ]',
          schedule: { at: when, allowWhileIdle: true }, channelId: 'system',
        });
      });
      if (isRestDay(s, day)) continue;
      const n = dueItems(s, day).length;
      if (s.settings.remindAt) {
        const when = at(day, s.settings.remindAt, s.settings.resetHour);
        if (when.getTime() > now) list.push({
          id: MORNING + i, title: 'Daily quest has arrived', body: `[ ${n} objective${n === 1 ? '' : 's'}. Your login reward is waiting. ]`,
          schedule: { at: when, allowWhileIdle: true }, channelId: 'system',
        });
      }
      if (s.settings.warnAt && !(i === 0 && dailyDone(s, day) && s.days[day]?.cleared)) {
        const when = at(day, s.settings.warnAt, s.settings.resetHour);
        if (when.getTime() > now) list.push({
          id: WARNING + i,
          title: i === 0 && streak > 0 ? `Your ${streak}-day streak ends at reset` : 'Daily quest incomplete',
          body: streak > 0 ? '[ Clear the daily quest or lose the streak and take a penalty. ]' : '[ Failing to clear it before reset issues a penalty. ]',
          schedule: { at: when, allowWhileIdle: true }, channelId: 'system',
        });
      }
    }
    const run = activeRun(s);
    if (run) {
      const end = run.start + run.minutes * 60000;
      if (end > now) list.push({
        id: DUNGEON, title: 'Dungeon cleared', body: '[ Return to claim your reward. ]',
        schedule: { at: new Date(end), allowWhileIdle: true }, channelId: 'system',
      });
    }
    if (list.length) await LocalNotifications.schedule({ notifications: list });
  } catch { /* notifications are best effort */ }
}

/* ---------- files out ---------- */

export async function shareFile(name: string, data: string, mime: string, base64 = false) {
  if (native) {
    const r = await Filesystem.writeFile({
      path: name, data, directory: Directory.Cache, ...(base64 ? {} : { encoding: Encoding.UTF8 }),
    });
    await Share.share({ title: name, files: [r.uri] });
    return;
  }
  const blob = base64 ? await (await fetch(`data:${mime};base64,${data}`)).blob() : new Blob([data], { type: mime });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
