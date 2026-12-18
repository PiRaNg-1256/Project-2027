// Pure game rules. Every action mutates a draft State and returns System notices.
import {
  ARCS, arcReward, CLASSES, DailyItem, ECHO_TIERS, FREEZE_DAYS, GATE_XP, Goal, HIDDEN, ItemKind, lib, MISSIONS, PACKS, QUEST_XP, Rank, RANKS, RANK_LEVEL,
  SEASON_FINAL, SEASONS, SHIELD_CAP, SIDE, SIDE_XP_DAILY_CAP, Stat, STAT_KEYS, THEMES, SHOP,
} from './content';
import { addDays, dayBounds, dayKey, diffDays, monthKey, parse, weekday } from './time';

export interface Cond { energy: number; mood: number; sleep: number }
export interface DayLog {
  p: Record<string, number>;
  snap?: DailyItem[];
  mult?: number;
  trial?: Rank;
  cleared?: number;
  rest?: boolean;
  prot?: 'shield' | 'appeal' | 'freeze';
  failed?: boolean;
  cond?: Cond;
  timers?: Record<string, number>;
}
export interface Quest {
  id: string; title: string; stat: Stat; rank: Rank;
  /** Weekdays for a repeating quest, null for a one-time quest. */
  days: number[] | null;
  created: string; done: Record<string, number>; archived?: boolean;
  /** System-issued quests expire after this day. */
  until?: string; sys?: boolean;
}
export interface Gate {
  id: string; title: string; stat: Stat; rank: Rank; deadline: string;
  steps: { id: string; title: string; done: boolean }[]; created: string; cleared?: number;
}
export interface Run {
  id: string; start: number; minutes: number; stat: Stat; goal: string; strict: boolean;
  result?: 'cleared' | 'fled'; end?: number;
}
export interface Reward { id: string; name: string; cost: number }
export interface Award { k: string; t: number; day: string; xp: number; gold: number; stat?: Stat; label: string }
export interface Settings {
  resetHour: number; restDays: number[]; remindAt: string; warnAt: string;
  sound: boolean; haptics: boolean; motion: 'system' | 'reduce'; holdToClear: boolean;
  autoScale: boolean; penalty: string; theme: string;
  /** Daily prayer reminders, HH:MM. */
  prayers: string[];
  /** Ad choice made on the consent screen shown in India ('' = not asked yet), and when it was made. */
  ads: '' | 'personal' | 'basic' | 'off'; adsAt: string;
}
export interface State {
  v: 1;
  ready: boolean;
  /** age in years (0 = not given) decides ad personalisation; tracks are the chosen goals. */
  player: { name: string; title: string; path: string; created: string; age: number; tracks: string[] };
  body: Body | null;
  settings: Settings;
  questTitle: string;
  daily: DailyItem[];
  days: Record<string, DayLog>;
  quests: Quest[];
  gates: Gate[];
  runs: Run[];
  rewards: Reward[];
  awards: Award[];
  inv: { shields: number; boxes: number; freezes: number };
  /** Last day a streak freeze covers. */
  freezeTo: string;
  arc: { id: string; start: string; broke?: string } | null;
  /** One-time things already given or shown: missions, packs, transactions, arcs, offers. */
  claims: Record<string, number>;
  rank: Rank;
  job: Stat | null;
  unlocked: Record<string, number>;
  echoes: Record<string, { at: number; best: number; name: string }>;
  penalty: { day: string; task: string; missed: string; appealable: boolean } | null;
  hidden: { day: string; id: string; state: 'offered' | 'accepted' | 'done' | 'declined'; rolls: number } | null;
  ads: Record<string, string[]>;
  premium: { active: boolean; shieldMonth: string };
  themes: string[];
  seen: string;
  scaleCheck: string;
  report: string;
  peekUntil: number;
  scale: { dir: 1 | -1; day: string } | null;
  /** 7-day login track: the day last claimed and which step (0-6) it was. */
  login: { last: string; step: number };
}

export type Tier = 'common' | 'rare' | 'epic' | 'legendary';
export type Loot = { kind: 'gold' | 'xp' | 'shield'; amount: number; tier?: Tier };
export interface WeekReport { from: string; to: string; clears: number; due: number; xp: number; focus: number; top: Stat | null }
/** A reward the player may multiply with one rewarded ad (gold and boxes only: XP stays proof of real work). */
export interface Boost { key: string; gold: number; boxes: number }
export type Notice = ({
  kind: 'levelup'; level: number }
  | { kind: 'rankup'; rank: Rank }
  | { kind: 'job'; stat: Stat }
  | { kind: 'achievement'; id: string }
  | { kind: 'echo'; id: string; name: string; tier: string }
  | { kind: 'penalty' }
  | { kind: 'return'; days: number }
  | { kind: 'trialfail'; rank: Rank }
  | { kind: 'scale'; dir: 1 | -1 }
  | { kind: 'report'; report: WeekReport }
  | { kind: 'clear'; xp: number; gold: number; boxes: number; trial?: Rank }
  | { kind: 'loot'; loot: Loot[] }
  | { kind: 'login'; step: number; gold: number; boxes: number }
  | { kind: 'gate'; title: string; xp: number }
  | { kind: 'dungeon'; xp: number; gold: number; runId: string }
  | { kind: 'quest'; title: string; xp: number; gold: number }
  | { kind: 'mission'; name: string; gold: number; boxes: number; freezes: number; title?: string }
  | { kind: 'arc'; id: string }
  | { kind: 'arcfail'; id: string }
  | { kind: 'offer'; id: string }
  | { kind: 'pack'; id: string }
) & { boost?: Boost };

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export function fresh(now: number): State {
  const today = dayKey(now, 0);
  return {
    v: 1, ready: false,
    player: { name: '', title: 'Newly awakened', path: 'paragon', created: today, age: 0, tracks: [] },
    body: null,
    settings: {
      resetHour: 0, restDays: [], remindAt: '08:00', warnAt: '21:00', sound: true, haptics: true,
      motion: 'system', holdToClear: true, autoScale: true, penalty: 'Run 2 km', theme: 'rank', prayers: [], ads: '', adsAt: '',
    },
    questTitle: 'Daily quest', daily: [], days: {}, quests: [], gates: [], runs: [],
    rewards: [
      { id: 'r1', name: 'One episode of a show', cost: 60 },
      { id: 'r2', name: 'A meal out', cost: 250 },
      { id: 'r3', name: 'Buy a game', cost: 2000 },
    ],
    awards: [], inv: { shields: 1, boxes: 0, freezes: 0 }, freezeTo: '', arc: null, claims: {}, rank: 'E', job: null, unlocked: {}, echoes: {},
    penalty: null, hidden: null, ads: {}, premium: { active: false, shieldMonth: '' }, themes: ['rank'],
    seen: today, scaleCheck: today, report: '', peekUntil: 0, scale: null, login: { last: '', step: 0 },
  };
}

/* ---------- derived values ---------- */

export const need = (level: number) => 100 + 20 * (level - 1);
export function levelOf(xp: number) {
  let level = 1, used = 0;
  while (xp >= used + need(level) && level < 999) used += need(level++);
  return { level, into: xp - used, need: need(level) };
}
export const statValue = (sxp: number) => 10 + Math.floor(Math.sqrt(Math.max(0, sxp) / 4));
export const today = (s: State, now: number) => dayKey(now, s.settings.resetHour);

const roundTo = (v: number, step: number) => +(Math.ceil(v / step - 1e-9) * step).toFixed(2);
export function target(item: DailyItem, log?: DayLog) {
  if (item.kind === 'check') return 1;
  return item.fixed ? item.target : roundTo(item.target * (log?.mult || 1), item.step);
}
export const due = (i: DailyItem, day: string) => !i.days?.length || i.days.includes(weekday(day));
/** A limit counts once its log is closed; eating over it costs the objective's XP, never the day. */
export function isDone(i: DailyItem, log?: DayLog) {
  const v = log?.p[i.id] || 0;
  return i.limit ? !!log?.p[i.id + '!'] && v > 0 : v >= target(i, log);
}
export const dueItems = (s: State, day: string) => s.daily.filter(i => due(i, day));
export function itemsFor(s: State, day: string, todayKey: string) {
  const log = s.days[day];
  return day === todayKey || !log?.snap ? s.daily : log.snap;
}
export function dailyDone(s: State, day: string) {
  const log = s.days[day];
  const list = dueItems(s, day);
  return list.length > 0 && list.every(i => isDone(i, log));
}
/** Rest days: chosen ones, and any day with nothing due. A villain arc suspends chosen rest days. */
export const isRestDay = (s: State, day: string) =>
  !!s.days[day]?.rest || (s.settings.restDays.includes(weekday(day)) && !arcOf(s)?.noRest) || (s.daily.length > 0 && !dueItems(s, day).length);
export const arcOf = (s: State) => (s.arc ? ARCS.find(a => a.id === s.arc!.id) || null : null);

export function totals(s: State) {
  let xp = 0, gold = 0;
  const statXp = Object.fromEntries(STAT_KEYS.map(k => [k, 0])) as Record<Stat, number>;
  for (const a of s.awards) {
    xp += a.xp;
    gold += a.gold;
    if (a.stat) statXp[a.stat] += a.xp;
  }
  const stats = Object.fromEntries(STAT_KEYS.map(k => [k, statValue(statXp[k])])) as Record<Stat, number>;
  return { xp, gold, statXp, stats, ...levelOf(xp) };
}

/** Day counts toward a streak if cleared; rest and protected days hold it without adding. */
function holds(log: DayLog | undefined) {
  return !!(log?.rest || log?.prot);
}
export function streaks(s: State, todayKey: string) {
  let current = 0;
  let d = s.days[todayKey]?.cleared ? todayKey : addDays(todayKey, -1);
  for (let i = 0; i < 5000 && d >= s.player.created; i++, d = addDays(d, -1)) {
    const log = s.days[d];
    if (log?.cleared) current++;
    else if (!holds(log)) break;
  }
  let best = 0, run = 0;
  const span = Math.min(diffDays(s.player.created, todayKey), 5000);
  for (let i = 0; i <= span; i++) {
    const log = s.days[addDays(s.player.created, i)];
    if (log?.cleared) best = Math.max(best, ++run);
    else if (!holds(log) && addDays(s.player.created, i) !== todayKey) run = 0;
  }
  return { current, best: Math.max(best, current) };
}

/** Consecutive completions of one habit (a daily objective or a repeating quest). */
export function habitStreak(s: State, id: string, todayKey: string) {
  const quest = s.quests.find(q => q.id === id);
  let n = 0;
  let d = todayKey;
  for (let i = 0; i < 1000 && d >= s.player.created; i++, d = addDays(d, -1)) {
    const log = s.days[d];
    if (quest) {
      if (!quest.days?.includes(weekday(d))) continue;
      if (quest.done[d]) n++;
      else if (d !== todayKey && !holds(log)) break;
      continue;
    }
    const item = itemsFor(s, d, todayKey).find(x => x.id === id);
    if (item && !due(item, d)) continue;
    const done = item && (log?.cleared || isDone(item, log));
    if (done) n++;
    else if (d !== todayKey && !holds(log)) break;
  }
  return n;
}
export const echoTier = (days: number) => [...ECHO_TIERS].reverse().find(t => days >= t.days) || null;

export function topStat(statXp: Record<Stat, number>): Stat {
  return STAT_KEYS.reduce((a, b) => (statXp[b] > statXp[a] ? b : a), STAT_KEYS[0]);
}
export function jobName(s: State) {
  if (!s.job) return 'None';
  return CLASSES[s.job][RANKS.indexOf(s.rank) >= RANKS.indexOf('A') ? 1 : 0];
}
export function nextRank(s: State): Rank | null {
  const i = RANKS.indexOf(s.rank);
  return i < RANKS.length - 1 ? RANKS[i + 1] : null;
}
export function trialReady(s: State, level: number) {
  const r = nextRank(s);
  return r && level >= RANK_LEVEL[r] ? r : null;
}
export const shieldCap = (s: State) => (s.premium.active ? SHIELD_CAP.premium : SHIELD_CAP.free);

/* ---------- ledger ---------- */

function sideXpToday(s: State, day: string) {
  return s.awards.filter(a => a.day === day && /^(quest|hidden):/.test(a.k)).reduce((n, a) => n + a.xp, 0);
}
interface GiveOpts { stat?: Stat; label?: string; noWeaken?: boolean; side?: boolean }
export function give(s: State, now: number, k: string, xp: number, gold: number, o: GiveOpts = {}) {
  if (s.awards.some(a => a.k === k)) return false;
  const day = today(s, now);
  if (s.penalty && !o.noWeaken) xp = Math.round(xp / 2);
  if (o.side) xp = Math.max(0, Math.min(xp, SIDE_XP_DAILY_CAP - sideXpToday(s, day)));
  s.awards.push({ k, t: now, day, xp, gold, stat: o.stat, label: o.label || '' });
  return true;
}
const take = (s: State, k: string) => { s.awards = s.awards.filter(a => a.k !== k); };
export function spend(s: State, now: number, cost: number, label: string) {
  if (totals(s).gold < cost) return false;
  s.awards.push({ k: 'spend:' + uid(), t: now, day: today(s, now), xp: 0, gold: -cost, label });
  return true;
}

/* ---------- checks after every action ---------- */

export interface Achievement { id: string; name: string; title: string; desc: string; test: (c: Ctx) => boolean }
interface Ctx { s: State; t: ReturnType<typeof totals>; st: { current: number; best: number }; day: string }
const count = (s: State, re: RegExp) => s.awards.filter(a => re.test(a.k)).length;
const clearedDays = (s: State) => Object.values(s.days).filter(l => l.cleared);
const clearHour = (s: State, pred: (h: number, l: DayLog, d: string) => boolean) =>
  Object.entries(s.days).filter(([d, l]) => l.cleared && pred(new Date(l.cleared).getHours(), l, d)).length;
const runsDone = (s: State) => s.runs.filter(r => r.result === 'cleared');

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first', name: 'First clear', title: 'Initiate', desc: 'Clear a daily quest', test: c => clearedDays(c.s).length >= 1 },
  { id: 'st7', name: 'Seven days', title: 'Unyielding', desc: 'Reach a 7 day streak', test: c => c.st.best >= 7 },
  { id: 'st30', name: 'A month unbroken', title: 'Unbroken', desc: 'Reach a 30 day streak', test: c => c.st.best >= 30 },
  { id: 'st66', name: 'Sixty-six', title: 'Second nature', desc: 'Reach a 66 day streak', test: c => c.st.best >= 66 },
  { id: 'st100', name: 'Hundred-day vow', title: 'Iron will', desc: 'Reach a 100 day streak', test: c => c.st.best >= 100 },
  { id: 'st365', name: 'One full turn', title: 'The one who endured', desc: 'Reach a 365 day streak', test: c => c.st.best >= 365 },
  { id: 'dawn', name: 'Before dawn', title: 'Early riser', desc: 'Clear the daily quest before 8:00 five times',
    test: c => clearHour(c.s, h => h >= 3 && h < 8) >= 5 },
  { id: 'brink', name: 'Last second', title: 'Brinkwalker', desc: 'Clear in the final hour before reset five times',
    test: c => clearHour(c.s, (_, l, d) => {
      const end = dayBounds(parse(d).getTime(), c.s.settings.resetHour).end;
      return end - (l.cleared || 0) < 3600e3;
    }) >= 5 },
  { id: 'survivor', name: 'Penalty survived', title: 'Survivor', desc: 'Complete a penalty quest', test: c => count(c.s, /^penalty:/) >= 1 },
  { id: 'return', name: 'The return', title: 'The returned', desc: 'Rebuild a 7 day streak after breaking one',
    test: c => c.st.current >= 7 && Object.values(c.s.days).some(l => l.failed) },
  { id: 'dive10', name: 'Regular', title: 'Delver', desc: 'Clear 10 dungeons', test: c => runsDone(c.s).length >= 10 },
  { id: 'diveS', name: 'Abyss', title: 'Abyss walker', desc: 'Clear a 120 minute dungeon', test: c => runsDone(c.s).some(r => r.minutes >= 120) },
  { id: 'focus100', name: 'A hundred hours', title: 'Deep diver', desc: 'Spend 100 hours in dungeons',
    test: c => runsDone(c.s).reduce((n, r) => n + r.minutes, 0) >= 6000 },
  { id: 'gate1', name: 'Gate broken', title: 'Gatebreaker', desc: 'Clear a gate', test: c => c.s.gates.some(g => g.cleared) },
  { id: 'gateS', name: 'S-rank gate', title: 'Calamity', desc: 'Clear an S-rank gate', test: c => c.s.gates.some(g => g.cleared && g.rank === 'S') },
  { id: 'q50', name: 'Fifty errands', title: 'Taskmaster', desc: 'Complete 50 side quests', test: c => count(c.s, /^quest:/) >= 50 },
  { id: 'hidden10', name: 'Found in the dark', title: 'Seeker', desc: 'Complete 10 hidden quests', test: c => count(c.s, /^hidden:/) >= 10 },
  { id: 'echo1', name: 'First echo', title: 'Echo caller', desc: 'Turn a habit into an echo', test: c => Object.keys(c.s.echoes).length >= 1 },
  { id: 'echo5', name: 'A small legion', title: 'Legion commander', desc: 'Hold five echoes', test: c => Object.keys(c.s.echoes).length >= 5 },
  { id: 'lv10', name: 'Level 10', title: 'Rising', desc: 'Reach level 10', test: c => c.t.level >= 10 },
  { id: 'lv25', name: 'Level 25', title: 'Veteran', desc: 'Reach level 25', test: c => c.t.level >= 25 },
  { id: 'lv50', name: 'Level 50', title: 'Elite', desc: 'Reach level 50', test: c => c.t.level >= 50 },
  { id: 'lv100', name: 'Level 100', title: 'Transcendent', desc: 'Reach level 100', test: c => c.t.level >= 100 },
  ...RANKS.slice(1).map(r => ({
    id: 'rank' + r, name: `${r}-rank`, title: `${r}-rank player`, desc: `Pass the ${r}-rank trial`,
    test: (c: Ctx) => RANKS.indexOf(c.s.rank) >= RANKS.indexOf(r),
  })),
  { id: 'stat50', name: 'Specialist', title: 'Specialist', desc: 'Raise any stat to 50', test: c => STAT_KEYS.some(k => c.t.stats[k] >= 50) },
  { id: 'balanced', name: 'Balanced', title: 'Balanced', desc: 'Raise every stat to 25', test: c => STAT_KEYS.every(k => c.t.stats[k] >= 25) },
];

export function titles(s: State) {
  const extra = Object.keys(s.claims).flatMap(k => {
    const arc = k.startsWith('arc:') && ARCS.find(a => a.id === k.split(':')[1]);
    if (arc) return [arc.title];
    const m = /^season:(\d{4})-(\d{2})$/.exec(k);
    return m ? [`Veteran of ${SEASONS[+m[2] - 1]}`] : [];
  });
  return ['Newly awakened', ...ACHIEVEMENTS.filter(a => s.unlocked[a.id]).map(a => a.title), ...new Set(extra)];
}

function checks(s: State, now: number, before: number): Notice[] {
  const out: Notice[] = [];
  const day = today(s, now);
  let t = totals(s);
  for (let l = before + 1; l <= t.level; l++) {
    if (give(s, now, 'level:' + l, 0, l * 5, { label: 'Level ' + l, noWeaken: true }) && l % 5 === 0) s.inv.boxes++;
    out.push({ kind: 'levelup', level: l, boost: { key: 'level:' + l, gold: l * 5, boxes: l % 5 ? 0 : 1 } });
  }
  if (t.level >= 10 && !s.job) {
    s.job = topStat(t.statXp);
    out.push({ kind: 'job', stat: s.job });
  }
  for (const item of s.daily) checkEcho(s, now, item.id, item.name, day, out);
  for (const q of s.quests) if (q.days && !q.archived) checkEcho(s, now, q.id, q.title, day, out);
  t = totals(s);
  const ctx: Ctx = { s, t, st: streaks(s, day), day };
  for (const a of ACHIEVEMENTS) {
    if (s.unlocked[a.id] || !a.test(ctx)) continue;
    s.unlocked[a.id] = now;
    s.inv.boxes++;
    out.push({ kind: 'achievement', id: a.id, boost: { key: 'ach:' + a.id, gold: 0, boxes: 1 } });
  }
  if (t.level >= 5) s.claims['open:starter'] ??= now;
  for (const o of offers(s, now)) {
    if (s.claims['shown:' + o.key]) continue;
    s.claims['shown:' + o.key] = now;
    out.push({ kind: 'offer', id: o.pack.id });
  }
  return out;
}
function checkEcho(s: State, now: number, id: string, name: string, day: string, out: Notice[]) {
  const n = habitStreak(s, id, day);
  const tier = echoTier(n);
  if (!tier) return;
  const e = s.echoes[id];
  if (!e) {
    s.echoes[id] = { at: now, best: n, name };
    out.push({ kind: 'echo', id, name, tier: tier.name });
  } else if (n > e.best) {
    const was = echoTier(e.best);
    e.best = n;
    if (was?.name !== tier.name) out.push({ kind: 'echo', id, name: e.name, tier: tier.name });
  }
}

/** Runs an action and appends level, job, echo and achievement notices. */
export function act(s: State, now: number, fn: () => Notice[] | void): Notice[] {
  const before = totals(s).level;
  const out = fn() || [];
  return [...out, ...checks(s, now, before)];
}

/* ---------- day rollover ---------- */

const hash = (str: string) => [...str].reduce((h, c) => (Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0), 2166136261);

export function pickHidden(s: State, day: string, roll: number, avoid = '') {
  const h = hash(day + s.player.name + roll);
  const t = totals(s);
  const weakest = STAT_KEYS.reduce((a, b) => (t.statXp[b] < t.statXp[a] ? b : a));
  const pool = HIDDEN.filter(q => q.id !== avoid && (h % 2 ? q.stat === weakest : true));
  return pool[(h >>> 3) % pool.length].id;
}

export function rollover(s: State, now: number): Notice[] {
  const day = today(s, now);
  if (!s.ready || s.seen === day) return [];
  if (s.seen > day) { s.seen = day; return []; } // clock moved back, e.g. travel: never punish
  const out: Notice[] = [];
  const missed: string[] = [];
  // an arc broken yesterday and not protected since then ends now
  if (s.arc?.broke) { out.push({ kind: 'arcfail', id: s.arc.id }); endArc(s); }
  const from = diffDays(s.seen, day) > 400 ? addDays(day, -400) : s.seen;
  for (let d = from; d < day; d = addDays(d, 1)) {
    if (d < s.player.created) continue;
    if (isRestDay(s, d) && !s.days[d]?.cleared) (s.days[d] ??= { p: {} }).rest = true;
    if (s.freezeTo && d <= s.freezeTo && !s.days[d]?.cleared && !s.days[d]?.rest) (s.days[d] ??= { p: {} }).prot = 'freeze';
    const log = s.days[d];
    if (log) {
      log.snap ??= s.daily.map(i => ({ ...i, target: target(i, log) }));
      delete log.timers;
      if (log.trial && !log.cleared) out.push({ kind: 'trialfail', rank: log.trial });
    }
    if (log?.cleared || log?.prot || log?.rest) continue;
    if (log) log.failed = true;
    missed.push(d);
  }
  if (s.penalty && !missed.length) s.penalty.appealable = false; // an appeal expires after its day
  if (s.arc && missed.some(d => d >= s.arc!.start)) {
    if (missed.length >= 3) { out.push({ kind: 'arcfail', id: s.arc.id }); endArc(s); }
    else s.arc.broke = missed[missed.length - 1];
  }
  if (missed.length) s.claims['broke'] = now; // unlocks the redemption arc
  if (missed.length >= 3) {
    s.penalty = null;
    out.push({ kind: 'return', days: missed.length });
  } else if (missed.length) {
    const last = missed[missed.length - 1];
    s.penalty = { day, task: s.settings.penalty, missed: last, appealable: missed.length === 1 && last === addDays(day, -1) };
    out.push({ kind: 'penalty' });
  }
  // Weekly difficulty review: steady clears raise the bar, a collapse lowers it.
  if (s.settings.autoScale && diffDays(s.scaleCheck, day) >= 7 && s.daily.some(i => i.kind !== 'check')) {
    s.scaleCheck = day;
    const week = Array.from({ length: 7 }, (_, i) => addDays(day, -1 - i)).filter(d => d >= s.player.created && !s.days[d]?.rest);
    const clears = week.filter(d => s.days[d]?.cleared).length;
    const dir = week.length >= 5 && clears >= week.length - 1 ? 1 : week.length >= 5 && clears <= 2 ? -1 : 0;
    if (dir) { s.scale = { dir, day }; out.push({ kind: 'scale', dir }); }
  }
  const week = weekKey(day);
  if (s.report !== week) {
    if (diffDays(s.player.created, day) >= 7 && s.report) out.push({ kind: 'report', report: weekReport(s, addDays(day, -7), addDays(day, -1)) });
    s.report = week;
    issueSide(s, day);
  }
  monthly(s, day);
  s.hidden = { day, id: (hash(day + s.player.name) % 10) < 6 ? pickHidden(s, day, 0, s.hidden?.id) : '', state: 'offered', rolls: 0 };
  s.seen = day;
  return [...out, ...checks(s, now, totals(s).level)];
}

/** Week key: the Monday that starts the week containing `day`. */
export const weekKey = (day: string) => addDays(day, -((weekday(day) + 6) % 7));

export function weekReport(s: State, from: string, to: string): WeekReport {
  let clears = 0, due = 0, xp = 0, focus = 0;
  const byStat: Partial<Record<Stat, number>> = {};
  for (let d = from; d <= to; d = addDays(d, 1)) {
    if (d < s.player.created) continue;
    const log = s.days[d];
    if (!log?.rest) due++;
    if (log?.cleared) clears++;
  }
  for (const a of s.awards) if (a.day >= from && a.day <= to) {
    xp += a.xp;
    if (a.stat) byStat[a.stat] = (byStat[a.stat] || 0) + a.xp;
  }
  for (const r of s.runs) if (r.result === 'cleared' && dayKey(r.start, s.settings.resetHour) >= from && dayKey(r.start, s.settings.resetHour) <= to) focus += r.minutes;
  const top = (Object.entries(byStat).sort((a, b) => b[1] - a[1])[0]?.[0] as Stat) || null;
  return { from, to, clears, due, xp, focus, top };
}

export function monthly(s: State, day: string) {
  if (!s.premium.active || s.premium.shieldMonth === monthKey(day)) return;
  s.premium.shieldMonth = monthKey(day);
  s.inv.shields = Math.min(shieldCap(s), s.inv.shields + 3);
}

/* ---------- daily quest ---------- */

export function setProgress(s: State, now: number, id: string, value: number) {
  const day = today(s, now);
  const log = (s.days[day] ??= { p: {} });
  const item = s.daily.find(i => i.id === id);
  if (!item || log.cleared || !Number.isFinite(value)) return;
  log.p[id] = Math.max(0, Math.min(+value.toFixed(2), 1e6));
  const k = `item:${day}:${id}`;
  if (isDone(item, log) && (!item.limit || log.p[id] <= target(item, log))) give(s, now, k, 20, 0, { stat: item.stat, label: item.name });
  else take(s, k);
}
/** Closes (or reopens) the day's log for a limit objective such as calories. */
export function closeLog(s: State, now: number, id: string, closed: boolean) {
  const log = (s.days[today(s, now)] ??= { p: {} });
  if (log.cleared) return;
  if (closed) log.p[id + '!'] = 1; else delete log.p[id + '!'];
  setProgress(s, now, id, log.p[id] || 0);
}

export function toggleTimer(s: State, now: number, id: string) {
  const day = today(s, now);
  const log = (s.days[day] ??= { p: {} });
  const started = log.timers?.[id];
  if (started) {
    delete log.timers![id];
    setProgress(s, now, id, (log.p[id] || 0) + Math.floor((now - started) / 60000));
  } else (log.timers ??= {})[id] = now;
}

export function claimDaily(s: State, now: number): Notice[] {
  const day = today(s, now);
  const log = s.days[day];
  if (!log || log.cleared || !dailyDone(s, day)) return [];
  log.cleared = now;
  delete log.failed;
  const boxes = s.premium.active ? 2 : 1;
  s.inv.boxes += boxes;
  give(s, now, 'daily:' + day, 50, 30, { label: s.questTitle });
  const out: Notice[] = [];
  let trial: Rank | undefined;
  if (log.trial && log.trial === nextRank(s)) {
    trial = log.trial;
    s.rank = trial;
    give(s, now, 'rank:' + trial, 0, 100 * RANKS.indexOf(trial), { label: `${trial}-rank`, noWeaken: true });
    s.inv.boxes += 2;
    if (s.job) s.job = topStat(totals(s).statXp);
    out.push({ kind: 'rankup', rank: trial });
  }
  const got = s.awards.filter(a => a.day === day && (a.k.startsWith('item:' + day) || a.k === 'daily:' + day));
  out.unshift({ kind: 'clear', xp: got.reduce((n, a) => n + a.xp, 0), gold: 30, boxes, trial, boost: { key: 'daily:' + day, gold: 30, boxes } });
  const arc = arcOf(s);
  if (arc && !s.arc!.broke && diffDays(s.arc!.start, day) + 1 >= arc.days) {
    const r = arcReward(arc);
    s.claims[`arc:${arc.id}:${s.arc!.start}`] = now;
    give(s, now, `arc:${arc.id}:${s.arc!.start}`, 0, r.gold, { label: arc.name, noWeaken: true });
    s.inv.boxes += r.boxes;
    s.inv.freezes += r.freezes;
    endArc(s);
    out.push({ kind: 'arc', id: arc.id, boost: { key: 'arc:' + arc.id + ':' + day, gold: r.gold, boxes: r.boxes } });
  }
  return out;
}

export function startTrial(s: State, now: number) {
  const day = today(s, now);
  const r = trialReady(s, totals(s).level);
  const log = (s.days[day] ??= { p: {} });
  if (!r || log.cleared || log.trial) return false;
  log.trial = r;
  log.mult = 1.5;
  for (const i of s.daily) setProgress(s, now, i.id, log.p[i.id] || 0);
  return true;
}

export function applyScale(s: State, accept: boolean) {
  if (accept && s.scale) {
    const f = s.scale.dir > 0 ? 1.1 : 0.85;
    for (const i of s.daily) {
      if (i.kind === 'check') continue;
      const next = s.scale.dir > 0 ? Math.max(roundTo(i.target * f, i.step), i.target + i.step)
        : Math.max(i.step, Math.min(roundTo(i.target * f, i.step), i.target - i.step));
      i.target = +next.toFixed(2);
    }
  }
  s.scale = null;
}

export function makeItem(name: string, stat: Stat, kind: ItemKind, target: number, unit: string, step: number): DailyItem {
  return { id: uid(), name, stat, kind, target: kind === 'check' ? 1 : target, unit, step: step || 1 };
}

/* ---------- penalty ---------- */

export function protect(s: State, how: 'shield' | 'appeal') {
  if (!s.penalty?.appealable) return false;
  if (how === 'shield') {
    if (s.inv.shields < 1) return false;
    s.inv.shields--;
  }
  if (s.arc?.broke === s.penalty.missed) delete s.arc.broke;
  const log = (s.days[s.penalty.missed] ??= { p: {} });
  log.prot = how;
  delete log.failed;
  s.penalty = null;
  return true;
}

export function clearPenalty(s: State, now: number) {
  if (!s.penalty) return;
  const k = 'penalty:' + s.penalty.day;
  s.penalty = null;
  give(s, now, k, 40, 10, { label: 'Penalty quest', noWeaken: true });
}

/* ---------- side quests, hidden quests ---------- */

export const questGold = (q: Quest) => QUEST_XP[q.rank] / (q.sys ? 1 : 2);
export function completeQuest(s: State, now: number, id: string, done: boolean): Notice[] {
  const q = s.quests.find(x => x.id === id);
  if (!q) return [];
  const day = today(s, now);
  const k = q.days ? `quest:${id}:${day}` : `quest:${id}`;
  if (!done) {
    delete q.done[day];
    take(s, k);
    take(s, 'boost:' + k);
    return [];
  }
  q.done[day] = now;
  if (!give(s, now, k, QUEST_XP[q.rank], questGold(q), { stat: q.stat, label: q.title, side: true })) return [];
  const a = s.awards[s.awards.length - 1];
  return [{ kind: 'quest', title: q.title, xp: a.xp, gold: a.gold, boost: { key: k, gold: a.gold, boxes: 0 } }];
}
export const questDue = (q: Quest, day: string) =>
  !q.archived && (!q.until || day <= q.until) && (q.days ? q.days.includes(weekday(day)) : !Object.keys(q.done).length || !!q.done[day]);

/** Each week the System posts three side quests from the player's tracks. Unfinished ones expire on Sunday. */
export function issueSide(s: State, day: string) {
  const week = weekKey(day);
  s.quests = s.quests.filter(q => !q.sys || Object.keys(q.done).length || q.created >= week);
  if (s.quests.some(q => q.sys && q.created >= week)) return;
  const pool = [...(s.player.tracks.length ? s.player.tracks : [s.player.path]).flatMap(t => SIDE[t] || []), ...SIDE.any];
  const h = hash(week + s.player.name);
  const picks = [...new Set([h % pool.length, (h >>> 5) % pool.length, (h >>> 11) % pool.length, (h >>> 17) % pool.length])].slice(0, 3);
  for (const i of picks) {
    const [title, rank, stat] = pool[i];
    s.quests.push({ id: uid(), title, rank, stat, days: null, created: day, done: {}, until: addDays(week, 6), sys: true });
  }
}

export function completeHidden(s: State, now: number): Notice[] {
  const h = s.hidden;
  if (!h || h.state !== 'accepted') return [];
  const q = HIDDEN.find(x => x.id === h.id)!;
  h.state = 'done';
  give(s, now, 'hidden:' + h.day, 30, 15, { stat: q.stat, label: q.text, side: true });
  const box = Math.random() < 0.25;
  if (box) s.inv.boxes++;
  return [{ kind: 'quest', title: q.text, xp: 30, gold: 15, boost: { key: 'hidden:' + h.day, gold: 15, boxes: box ? 1 : 0 } }];
}
export function rerollHidden(s: State) {
  if (!s.hidden?.id) return;
  s.hidden.rolls++;
  s.hidden.id = pickHidden(s, s.hidden.day, s.hidden.rolls, s.hidden.id);
  s.hidden.state = 'offered';
}

/* ---------- gates ---------- */

export function clearGate(s: State, now: number, id: string): Notice[] {
  const g = s.gates.find(x => x.id === id);
  if (!g || g.cleared || !g.steps.length || g.steps.some(x => !x.done)) return [];
  g.cleared = now;
  const xp = GATE_XP[g.rank];
  give(s, now, 'gate:' + id, xp, xp / 4, { stat: g.stat, label: g.title });
  s.inv.boxes++;
  return [{ kind: 'gate', title: g.title, xp, boost: { key: 'gate:' + id, gold: xp / 4, boxes: 1 } }];
}

/* ---------- dungeons ---------- */

export const activeRun = (s: State) => s.runs.find(r => !r.result);
export const runGold = (r: Run) => Math.round(r.minutes / 2);

export function startRun(s: State, now: number, minutes: number, stat: Stat, goal: string, strict: boolean) {
  if (activeRun(s)) return;
  s.runs.push({ id: uid(), start: now, minutes, stat, goal, strict });
}
export function endRun(s: State, now: number, fled: boolean): Notice[] {
  const r = activeRun(s);
  if (!r) return [];
  const finished = now >= r.start + r.minutes * 60000;
  if (!fled && !finished) return [];
  r.result = fled && !finished ? 'fled' : 'cleared';
  r.end = now;
  if (r.result === 'fled') return [];
  const xp = Math.round(r.minutes * (r.strict ? 1.2 : 1));
  give(s, now, 'run:' + r.id, xp, runGold(r), { stat: r.stat, label: r.goal || 'Dungeon' });
  return [{ kind: 'dungeon', xp, gold: runGold(r), runId: r.id, boost: { key: 'run:' + r.id, gold: runGold(r), boxes: 0 } }];
}

/* ---------- boxes, shop ---------- */

/** Published odds; the shop shows them. Cumulative order: legendary first. */
export const BOX_ODDS: { tier: Tier; p: number }[] = [
  { tier: 'legendary', p: 0.02 }, { tier: 'epic', p: 0.08 }, { tier: 'rare', p: 0.25 }, { tier: 'common', p: 0.65 },
];
export function rollBox(s: State, rand = Math.random): Loot[] {
  let r = rand(), tier: Tier = 'common';
  for (const o of BOX_ODDS) { if (r < o.p) { tier = o.tier; break; } r -= o.p; }
  const n = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1));
  const shield = s.inv.shields < shieldCap(s);
  const loot: Loot[] =
    tier === 'legendary' ? [{ kind: 'gold', amount: 500 }, { kind: 'xp', amount: 150 }, ...(shield ? [{ kind: 'shield', amount: 1 } as Loot] : [])]
    : tier === 'epic' ? (shield ? [{ kind: 'shield', amount: 1 }, { kind: 'gold', amount: n(80, 150) }] : [{ kind: 'xp', amount: n(100, 150) }, { kind: 'gold', amount: n(150, 250) }])
    : tier === 'rare' ? [rand() < 0.5 ? { kind: 'xp', amount: n(40, 80) } : { kind: 'gold', amount: n(120, 200) }]
    : [{ kind: 'gold', amount: n(30, 90) }];
  return loot.map(l => ({ ...l, tier }));
}
/** Opens a box and returns the notice, with the gold it paid open to a boost. */
export function boxNotice(s: State, now: number, free: boolean): Notice[] {
  const id = uid();
  const loot = openBox(s, now, free, Math.random, id);
  const gold = loot.reduce((a, l) => a + (l.kind === 'gold' ? l.amount : 0), 0);
  return loot.length ? [{ kind: 'loot', loot, boost: gold ? { key: 'box:' + id, gold, boxes: 0 } : undefined }] : [];
}
export function openBox(s: State, now: number, free: boolean, rand = Math.random, id = uid()): Loot[] {
  if (!free) {
    if (s.inv.boxes < 1) return [];
    s.inv.boxes--;
  }
  const loot = rollBox(s, rand);
  const xp = loot.reduce((a, l) => a + (l.kind === 'xp' ? l.amount : 0), 0);
  const gold = loot.reduce((a, l) => a + (l.kind === 'gold' ? l.amount : 0), 0);
  if (loot.some(l => l.kind === 'shield')) s.inv.shields++;
  if (xp || gold) give(s, now, 'box:' + id, xp, gold, { label: 'Random box', noWeaken: true });
  return loot;
}
/* ---------- 7-day login track ---------- */

export const LOGIN_REWARDS: { gold: number; boxes: number }[] = [
  { gold: 30, boxes: 0 }, { gold: 40, boxes: 0 }, { gold: 0, boxes: 1 }, { gold: 60, boxes: 0 },
  { gold: 0, boxes: 1 }, { gold: 100, boxes: 0 }, { gold: 150, boxes: 3 },
];
/** Today's step on the track. Missing a calendar day sends it back to day 1. */
export function loginStep(s: State, day: string) {
  if (s.login.last === day) return { step: s.login.step, claimed: true };
  return { step: s.login.last === addDays(day, -1) ? (s.login.step + 1) % 7 : 0, claimed: false };
}
export function claimLogin(s: State, now: number): Notice[] {
  const day = today(s, now);
  const { step, claimed } = loginStep(s, day);
  if (claimed) return [];
  const r = LOGIN_REWARDS[step];
  s.login = { last: day, step };
  if (r.gold) give(s, now, 'login:' + day, 0, r.gold, { label: `Login reward, day ${step + 1}`, noWeaken: true });
  s.inv.boxes += r.boxes;
  return [{ kind: 'login', step, gold: r.gold, boxes: r.boxes, boost: { key: 'login:' + day, gold: r.gold, boxes: r.boxes } }];
}

export function buy(s: State, now: number, what: 'shield' | 'box' | string): boolean {
  if (what === 'shield') {
    if (s.inv.shields >= shieldCap(s) || !spend(s, now, SHOP.shield, 'Streak shield')) return false;
    s.inv.shields++;
    return true;
  }
  if (what === 'box') {
    if (!spend(s, now, SHOP.box, 'Random box')) return false;
    s.inv.boxes++;
    return true;
  }
  if (what === 'freeze') {
    if (!spend(s, now, SHOP.freeze, 'Streak freeze')) return false;
    s.inv.freezes++;
    return true;
  }
  const th = THEMES.find(t => t.id === what);
  if (!th || th.premium || s.themes.includes(th.id) || !spend(s, now, th.cost, th.name + ' theme')) return false;
  s.themes.push(th.id);
  return true;
}

/* ---------- rewarded ad caps ---------- */

export type AdSlot = 'appeal' | 'box' | 'boost' | 'reroll' | 'peek';
// shortcut: 10 boosts a day is a guess at where ad fatigue starts, tune it with real retention data
export const AD_CAP: Record<AdSlot, { n: number; days: number }> = {
  appeal: { n: 1, days: 7 }, box: { n: 1, days: 1 }, boost: { n: 10, days: 1 }, reroll: { n: 2, days: 1 }, peek: { n: 1, days: 1 },
};
export function adLeft(s: State, slot: AdSlot, day: string) {
  const cap = AD_CAP[slot];
  const used = (s.ads[slot] || []).filter(d => diffDays(d, day) < cap.days).length;
  return Math.max(0, cap.n - used);
}
/** When a used-up ad slot opens again (ms), or 0 if one is available now. Real time, shown as a countdown. */
export function adNext(s: State, slot: AdSlot, now: number) {
  const day = today(s, now);
  if (adLeft(s, slot, day) > 0) return 0;
  const cap = AD_CAP[slot];
  const oldest = (s.ads[slot] || []).filter(d => diffDays(d, day) < cap.days).sort()[0];
  return dayBounds(parse(addDays(oldest, cap.days)).getTime(), s.settings.resetHour).start;
}
export function useAd(s: State, slot: AdSlot, day: string) {
  s.ads[slot] = [...(s.ads[slot] || []).filter(d => diffDays(d, day) < 14), day];
}

/* ---------- boosts: one rewarded ad multiplies a reward's gold and boxes ---------- */

/** The multiplier on offer is fixed per reward, shown before the ad: usually 1.5x, sometimes 2x, rarely 3x. */
export function boostMult(key: string) {
  const r = hash(key) % 20;
  return r === 0 ? 3 : r < 7 ? 2 : 1.5;
}
export const boosted = (s: State, key: string) => s.awards.some(a => a.k === 'boost:' + key);
export function applyBoost(s: State, now: number, b: Boost) {
  const m = boostMult(b.key);
  const gold = Math.round(b.gold * (m - 1));
  const boxes = b.boxes ? Math.max(1, Math.round(b.boxes * (m - 1))) : 0;
  if (!give(s, now, 'boost:' + b.key, 0, gold, { label: `Boost x${m}`, noWeaken: true })) return false;
  s.inv.boxes += boxes;
  return true;
}

/* ---------- streak freezes ---------- */

export function useFreeze(s: State, now: number) {
  if (s.inv.freezes < 1) return false;
  const day = today(s, now);
  const from = s.freezeTo && s.freezeTo >= day ? addDays(s.freezeTo, 1) : day;
  s.inv.freezes--;
  s.freezeTo = addDays(from, FREEZE_DAYS - 1);
  return true;
}

/* ---------- arcs ---------- */

export function arcOpen(s: State, id: string, day: string) {
  const a = ARCS.find(x => x.id === id)!;
  if (s.arc) return false;
  if (a.premium && !s.premium.active) return false;
  if (a.months && !a.months.includes(parse(day).getMonth())) return false;
  if (a.afterBreak && !s.claims['broke']) return false;
  return true;
}
export function startArc(s: State, now: number, id: string) {
  const day = today(s, now);
  const a = ARCS.find(x => x.id === id);
  if (!a || !arcOpen(s, id, day)) return false;
  s.arc = { id, start: day };
  for (const n of a.adds) if (!s.daily.some(i => i.name === n)) s.daily.push({ ...lib(n), id: uid(), arc: id });
  if (a.afterBreak) delete s.claims['broke'];
  return true;
}
export function endArc(s: State) {
  if (!s.arc) return;
  s.daily = s.daily.filter(i => i.arc !== s.arc!.id);
  s.arc = null;
}
export const arcDay = (s: State, day: string) => (s.arc ? diffDays(s.arc.start, day) + 1 : 0);

/* ---------- seasons ---------- */

export const seasonName = (day: string) => `Season of ${SEASONS[parse(day).getMonth()]}`;
/** When the current season (calendar month) ends. */
export function seasonEnd(s: State, day: string) {
  const d = parse(day);
  return dayBounds(new Date(d.getFullYear(), d.getMonth() + 1, 1, 12).getTime(), s.settings.resetHour).start;
}
function metric(s: State, m: string, day: string, k: (typeof MISSIONS)[number]['metric']) {
  const inMonth = (d: string) => d.startsWith(m);
  const sum = (re: RegExp, f: (a: Award) => number) => s.awards.filter(a => inMonth(a.day) && re.test(a.k)).reduce((n, a) => n + f(a), 0);
  switch (k) {
    case 'clears': return Object.entries(s.days).filter(([d, l]) => inMonth(d) && l.cleared).length;
    case 'streak': return streaks(s, day).current;
    case 'quests': return sum(/^quest:/, () => 1);
    case 'hidden': return sum(/^hidden:/, () => 1);
    case 'boxes': return sum(/^box:/, () => 1);
    case 'xp': return sum(/./, a => Math.max(0, a.xp));
    case 'focus': return s.runs.filter(r => r.result === 'cleared' && inMonth(dayKey(r.start, s.settings.resetHour))).reduce((n, r) => n + r.minutes, 0);
  }
}
export function missions(s: State, day: string) {
  const m = monthKey(day);
  return MISSIONS.map(x => {
    const value = metric(s, m, day, x.metric);
    const claimed = !!s.claims[`m:${m}:${x.id}`];
    return { ...x, value, claimed, ready: !claimed && value >= x.goal };
  });
}
export const claimable = (s: State, day: string) => {
  const list = missions(s, day);
  return list.filter(x => x.ready).length + (list.every(x => x.claimed) && !s.claims['season:' + monthKey(day)] ? 1 : 0);
};
/** Ascendant players get one extra box on every mission. */
export function claimMission(s: State, now: number, id: string): Notice[] {
  const day = today(s, now);
  const m = monthKey(day);
  if (id === 'final') {
    if (s.claims['season:' + m] || !missions(s, day).every(x => x.claimed)) return [];
    s.claims['season:' + m] = now;
    give(s, now, 'season:' + m, 0, SEASON_FINAL.gold, { label: seasonName(day), noWeaken: true });
    s.inv.boxes += SEASON_FINAL.boxes;
    s.inv.freezes += SEASON_FINAL.freezes;
    return [{ kind: 'mission', name: seasonName(day), ...SEASON_FINAL, title: `Veteran of ${SEASONS[parse(day).getMonth()]}`,
      boost: { key: 'season:' + m, gold: SEASON_FINAL.gold, boxes: SEASON_FINAL.boxes } }];
  }
  const x = missions(s, day).find(y => y.id === id);
  if (!x?.ready) return [];
  const k = `m:${m}:${id}`;
  s.claims[k] = now;
  const boxes = x.boxes + (s.premium.active ? 1 : 0);
  give(s, now, k, 0, x.gold, { label: x.name, noWeaken: true });
  s.inv.boxes += boxes;
  return [{ kind: 'mission', name: x.name, gold: x.gold, boxes, freezes: 0, boost: { key: k, gold: x.gold, boxes } }];
}

/* ---------- packs ---------- */

/** Packs on sale right now, each with its real end time. */
export function offers(s: State, now: number) {
  const day = today(s, now);
  const out: { pack: (typeof PACKS)[number]; until: number; key: string }[] = [];
  const add = (id: string, key: string, until: number) => {
    const pack = PACKS.find(p => p.id === id)!;
    if (now < until && !s.claims['pack:' + key]) out.push({ pack, until, key });
  };
  add('beginner', 'beginner', dayBounds(parse(s.player.created).getTime(), s.settings.resetHour).start + 72 * 3600e3);
  if (s.claims['open:starter']) add('starter', 'starter', s.claims['open:starter'] + 48 * 3600e3);
  const m = monthKey(day);
  add('season', 'season:' + m, dayBounds(parse(m + '-08').getTime(), s.settings.resetHour).start);
  return out;
}
/** Grants a bought pack once per store transaction, so a crash or a restore never pays twice. */
export function grantPack(s: State, now: number, product: string, tx: string, key?: string): Notice[] {
  const pack = PACKS.find(p => p.product === product);
  if (!pack || s.claims['tx:' + tx]) return [];
  s.claims['tx:' + tx] = now;
  s.claims['pack:' + (key || pack.id)] = now;
  give(s, now, 'pack:' + tx, 0, pack.gold, { label: pack.name, noWeaken: true });
  s.inv.boxes += pack.boxes;
  s.inv.shields += pack.shields;
  s.inv.freezes += pack.freezes;
  return [{ kind: 'pack', id: pack.id }];
}

/* ---------- body and nutrition ---------- */

export interface Body { sex: 'm' | 'f'; cm: number; kg: number; act: 0 | 1 | 2 | 3; goal: Goal }
/**
 * Mifflin-St Jeor energy, times an activity factor; -500 kcal to lose, +300 to gain, with a floor.
 * Protein 1.6 g/kg when training for a change, 1.2 to maintain. Water 35 ml/kg in 250 ml glasses.
 * Under 18: maintenance only.
 */
export function nutrition(b: Body, age: number) {
  const goal: Goal = age > 0 && age < 18 ? 'keep' : b.goal;
  const bmr = 10 * b.kg + 6.25 * b.cm - 5 * (age || 30) + (b.sex === 'm' ? 5 : -161);
  const tdee = bmr * [1.2, 1.375, 1.55, 1.725][b.act];
  const floor = b.sex === 'm' ? 1500 : 1200;
  const kcal = Math.round(Math.max(floor, tdee + (goal === 'lose' ? -500 : goal === 'gain' ? 300 : 0)) / 50) * 50;
  return { goal, kcal, protein: Math.round((b.kg * (goal === 'keep' ? 1.2 : 1.6)) / 5) * 5, water: Math.max(6, Math.round((b.kg * 35) / 250)), produce: 5 };
}
/** Points nutrition objectives at the body profile. Gaining sets calories as a goal, anything else as a limit. */
export function applyBody(s: State) {
  if (!s.body) return;
  const n = nutrition(s.body, s.player.age);
  for (const i of s.daily) {
    if (!i.nut) continue;
    i.target = n[i.nut];
    if (i.nut === 'kcal') i.limit = n.goal !== 'gain';
  }
}
