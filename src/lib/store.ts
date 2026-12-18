// One store for the whole app: state, notices, toasts, navigation and side effects.
import { App } from '@capacitor/app';
import { useSyncExternalStore } from 'react';
import { native } from './config';
import { buzz, loadSave, planNotifications, prefs, sound, writeSave } from './device';
import { act, activeRun, AdSlot, adLeft, fresh, grantPack, monthly, Notice, offers, rollover, State, today, useAd } from './engine';
import { adMode, AdChoice } from './consent';
import { buyPack, configureAds, initAds, initPurchases, Tx, watchAd } from './money';
import { dayBounds } from './time';

type Fn = () => void;
function signal<T>(initial: T) {
  let value = initial;
  const subs = new Set<Fn>();
  return {
    get: () => value,
    set(v: T) { value = v; subs.forEach(f => f()); },
    sub: (f: Fn) => { subs.add(f); return () => { subs.delete(f); }; },
  };
}

const game = signal<State>(fresh(Date.now()));
const notices = signal<Notice[]>([]);
const toasts = signal<{ id: number; text: string }[]>([]);
export type Route = 'today' | 'quests' | 'dungeon' | 'status' | 'shop' | 'settings';
const route = signal<Route>('today');
const booted = signal(false);

export const getState = game.get;
export const useGame = () => useSyncExternalStore(game.sub, game.get);
export const useNotices = () => useSyncExternalStore(notices.sub, notices.get);
export const useToasts = () => useSyncExternalStore(toasts.sub, toasts.get);
export const useRoute = () => useSyncExternalStore(route.sub, route.get);
export const useBooted = () => useSyncExternalStore(booted.sub, booted.get);
export const go = (r: Route) => { route.set(r); document.querySelector('.main')?.scrollTo({ top: 0 }); };

/* ---------- updates ---------- */

export function update(fn: (s: State, now: number) => Notice[] | void) {
  const draft = structuredClone(game.get());
  const now = Date.now();
  const out = act(draft, now, () => fn(draft, now));
  commit(draft, out);
  return out;
}
function commit(next: State, out: Notice[]) {
  game.set(next);
  prefs.haptics = next.settings.haptics;
  prefs.sound = next.settings.sound;
  scheduleSave();
  announce(out);
}

function announce(out: Notice[]) {
  if (!out.length) return;
  const top = out.filter(n => n.kind === 'levelup').pop();
  const list = [...out.filter(n => n.kind !== 'levelup'), ...(top ? [top] : [])];
  const kinds = new Set(list.map(n => n.kind));
  if (kinds.has('penalty')) { sound('alert'); buzz('warn'); }
  else if (kinds.has('levelup') || kinds.has('rankup') || list.some(n => n.kind === 'loot' && /epic|legendary/.test(n.loot[0]?.tier || ''))) { sound('level'); buzz('heavy'); }
  else if (kinds.has('clear') || kinds.has('login')) { sound('clear'); buzz('success'); }
  else { sound('notice'); buzz('tick'); }
  notices.set([...notices.get(), ...list]);
}
export const dismiss = () => notices.set(notices.get().slice(1));

let toastId = 0;
export function toast(text: string) {
  const id = ++toastId;
  toasts.set([...toasts.get(), { id, text }]);
  setTimeout(() => toasts.set(toasts.get().filter(t => t.id !== id)), 3200);
}

/* ---------- rewarded actions ---------- */

/** Premium players get the reward directly; everyone else watches one rewarded ad. Caps apply to both. */
export async function rewarded(slot: AdSlot, grant: (s: State, now: number) => Notice[] | void) {
  const s = game.get();
  if (adLeft(s, slot, today(s, Date.now())) < 1) { toast('[ Limit reached. Available again later. ]'); return false; }
  if (!s.premium.active) {
    const r = await watchAd();
    if (r !== 'rewarded') {
      toast(r === 'skipped' ? '[ Reward not granted. The ad was closed early. ]' : '[ No ad available right now. Try again in a minute. ]');
      return false;
    }
  }
  update((d, now) => { useAd(d, slot, today(d, now)); return grant(d, now); });
  return true;
}

/* ---------- saving ---------- */

let saveTimer = 0;
let saving: Promise<void> = Promise.resolve();
function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = window.setTimeout(flush, 250);
}
function flush() {
  clearTimeout(saveTimer);
  const s = game.get();
  saving = saving.then(() => writeSave(s)).catch(() => toast('[ Save failed. Export a backup from Settings. ]'));
  void planNotifications(s);
}

export function replaceState(s: State) {
  commit(migrate(s), []);
  flush();
}

function migrate(raw: State): State {
  const base = fresh(Date.now());
  return { ...base, ...raw, settings: { ...base.settings, ...raw.settings }, player: { ...base.player, ...raw.player },
    inv: { ...base.inv, ...raw.inv }, premium: { ...base.premium, ...raw.premium } };
}

/* ---------- back button (Android) ---------- */

const backStack: Fn[] = [];
export function onBack(fn: Fn) {
  backStack.push(fn);
  return () => { const i = backStack.lastIndexOf(fn); if (i >= 0) backStack.splice(i, 1); };
}

/* ---------- boot ---------- */

function tick() {
  const now = Date.now();
  const draft = structuredClone(game.get());
  const out = rollover(draft, now);
  if (draft.seen !== game.get().seen || out.length) commit(draft, out);
  clearTimeout(resetTimer);
  resetTimer = window.setTimeout(tick, Math.min(dayBounds(now, draft.settings.resetHour).end - now + 1000, 6 * 3600e3));
}
let resetTimer = 0;

export function setPremium(active: boolean) {
  if (game.get().premium.active === active) return;
  update((s, now) => { s.premium.active = active; monthly(s, today(s, now)); });
}

/** Lockdown dungeons fail if the player leaves the app for more than 15 seconds before the end. */
let hiddenAt = 0;
function away(hidden: boolean) {
  if (hidden) { hiddenAt ||= Date.now(); flush(); return; }
  const left = hiddenAt;
  hiddenAt = 0;
  const run = activeRun(game.get());
  if (left && run?.strict && Date.now() - left > 15000 && left < run.start + run.minutes * 60000) {
    update(d => { const r = activeRun(d); if (r) { r.result = 'fled'; r.end = left; } });
    toast('[ You left the dungeon. The run failed. ]');
  }
  tick();
}

/** Grants packs bought on this store account that this device has not paid out yet. */
function grantTx(list: Tx[]) {
  const s = game.get();
  const fresh = list.filter(t => !s.claims['tx:' + t.tx]);
  if (fresh.length) update((d, now) => fresh.flatMap(t => {
    const key = t.product === 'pack_season' ? 'season:' + t.at.slice(0, 7) : undefined;
    return grantPack(d, now, t.product, t.tx, key);
  }));
}
export async function purchasePack(id: string) {
  const o = offers(game.get(), Date.now()).find(x => x.pack.id === id);
  if (!o) return toast('[ This offer has ended. ]');
  const r = await buyPack(o.pack.product);
  if (r === 'failed') return toast('[ The purchase did not go through. You were not charged. ]');
  if (r === 'cancelled') return;
  const s = game.get();
  const mine = r.filter(t => t.product === o.pack.product && !s.claims['tx:' + t.tx]).slice(-1);
  update((d, now) => mine.flatMap(t => grantPack(d, now, t.product, t.tx, o.key)));
}

/** Tells the ad layer this player's age and allowed ads, then starts it if any are allowed. */
export function syncAds() {
  const { player, settings } = game.get();
  configureAds(player.age, adMode(player.age, settings.ads));
  void initAds();
}
export function chooseAds(c: AdChoice) {
  // the dated choice is the consent record (DPDP s.6(10)), kept in the save on this phone like everything else
  update((d, now) => { d.settings.ads = c; d.settings.adsAt = new Date(now).toISOString(); });
  syncAds();
  toast(c === 'off' ? '[ Ads are off. ]' : '[ Ad choice saved. ]');
}

export function startServices() {
  syncAds();
  void initPurchases(setPremium, grantTx);
}

export async function boot() {
  const saved = await loadSave();
  if (saved) game.set(migrate(saved));
  prefs.haptics = game.get().settings.haptics;
  prefs.sound = game.get().settings.sound;
  tick();
  if (game.get().ready) startServices();
  document.addEventListener('visibilitychange', () => away(document.visibilityState === 'hidden'));
  if (native) {
    void App.addListener('pause', () => away(true));
    void App.addListener('resume', () => away(false));
    void App.addListener('backButton', () => {
      const fn = backStack.pop();
      if (fn) fn();
      else if (route.get() !== 'today' && game.get().ready) go('today');
      else void App.minimizeApp();
    });
  }
  booted.set(true);
}
