import { describe, expect, it } from 'vitest';
import {
  act, adLeft, applyScale, claimDaily, completeQuest, endRun, fresh, give, levelOf, makeItem, openBox,
  protect, rollover, setProgress, startRun, startTrial, State, streaks, totals, useAd, clearPenalty, buy,
  claimLogin, loginStep, adNext, nutrition, boostMult, applyBoost, boosted, missions, claimMission, startArc, arcDay,
  useFreeze, closeLog, isDone, dueItems, isRestDay, grantPack, offers,
} from './engine';
import { lib, mixTracks } from './content';

const at = (day: number, hour = 10) => new Date(2026, 0, day, hour).getTime(); // Jan 2026, local time

function player(): State {
  const s = fresh(at(5));
  s.ready = true;
  s.player.name = 'Test';
  s.player.created = '2026-01-05';
  s.seen = '2026-01-05';
  s.scaleCheck = '2026-01-05';
  s.report = '2026-01-05';
  s.daily = [makeItem('Push-ups', 'str', 'count', 20, 'reps', 5), makeItem('Journal', 'per', 'check', 1, '', 1)];
  return s;
}
function clearDay(s: State, now: number) {
  rollover(s, now);
  for (const i of s.daily) setProgress(s, now, i.id, i.kind === 'check' ? 1 : 1000);
  return act(s, now, () => claimDaily(s, now));
}

describe('levels', () => {
  it('uses a 100 + 20 per level curve', () => {
    expect(levelOf(0)).toEqual({ level: 1, into: 0, need: 100 });
    expect(levelOf(99).level).toBe(1);
    expect(levelOf(100)).toEqual({ level: 2, into: 0, need: 120 });
    expect(levelOf(220).level).toBe(3);
  });
});

describe('daily quest', () => {
  it('needs every objective before it can be claimed, then pays out once', () => {
    const s = player();
    const now = at(5, 9);
    setProgress(s, now, s.daily[0].id, 20);
    expect(claimDaily(s, now)).toEqual([]);
    setProgress(s, now, s.daily[1].id, 1);
    const n = claimDaily(s, now);
    expect(n[0]).toMatchObject({ kind: 'clear', xp: 90, gold: 30, boxes: 1 });
    expect(claimDaily(s, now)).toEqual([]);
    expect(totals(s).xp).toBe(90);
    expect(s.inv.boxes).toBe(1);
    expect(streaks(s, '2026-01-05').current).toBe(1);
  });

  it('takes back item XP when progress drops below target before the claim', () => {
    const s = player();
    setProgress(s, at(5), s.daily[0].id, 20);
    expect(totals(s).xp).toBe(20);
    setProgress(s, at(5), s.daily[0].id, 15);
    expect(totals(s).xp).toBe(0);
  });

  it('locks progress after the claim', () => {
    const s = player();
    clearDay(s, at(5));
    setProgress(s, at(5, 11), s.daily[0].id, 0);
    expect(s.days['2026-01-05'].p[s.daily[0].id]).toBe(1000);
  });
});

describe('penalty and streaks', () => {
  it('issues an appealable penalty for one missed day; a shield restores the streak', () => {
    const s = player();
    clearDay(s, at(5));
    const n = rollover(s, at(7));
    expect(n.some(x => x.kind === 'penalty')).toBe(true);
    expect(s.penalty).toMatchObject({ missed: '2026-01-06', appealable: true });
    expect(protect(s, 'shield')).toBe(true);
    expect(s.inv.shields).toBe(0);
    expect(s.penalty).toBeNull();
    clearDay(s, at(7));
    expect(streaks(s, '2026-01-07').current).toBe(2);
  });

  it('halves XP while weakened and pays the penalty quest in full', () => {
    const s = player();
    clearDay(s, at(5));
    rollover(s, at(7));
    const before = totals(s).xp;
    give(s, at(7), 'x', 100, 0);
    expect(totals(s).xp - before).toBe(50);
    clearPenalty(s, at(7));
    expect(s.penalty).toBeNull();
    expect(totals(s).xp - before).toBe(90);
  });

  it('lets an appeal expire once its day has passed', () => {
    const s = player();
    clearDay(s, at(5));
    rollover(s, at(7));
    clearDay(s, at(7));
    rollover(s, at(8));
    expect(s.penalty?.appealable).toBe(false);
    expect(protect(s, 'shield')).toBe(false);
  });

  it('treats three or more missed days as a return, not a penalty', () => {
    const s = player();
    clearDay(s, at(5));
    const n = rollover(s, at(10));
    expect(n.find(x => x.kind === 'return')).toMatchObject({ days: 4 });
    expect(s.penalty).toBeNull();
    expect(streaks(s, '2026-01-10').current).toBe(0);
  });

  it('holds the streak across a scheduled rest day', () => {
    const s = player();
    s.settings.restDays = [2]; // Tuesday Jan 6
    clearDay(s, at(5));
    const n = clearDay(s, at(7));
    expect(n.some(x => x.kind === 'penalty')).toBe(false);
    expect(streaks(s, '2026-01-07').current).toBe(2);
  });

  it('never punishes when the clock moves backwards', () => {
    const s = player();
    s.seen = '2026-01-09';
    expect(rollover(s, at(7))).toEqual([]);
    expect(s.penalty).toBeNull();
  });

  it('counts the reset hour: 1am still belongs to the previous day', () => {
    const s = player();
    s.settings.resetHour = 4;
    clearDay(s, at(5, 12));
    expect(rollover(s, at(6, 1))).toEqual([]);
    expect(s.seen).toBe('2026-01-05');
  });
});

describe('ranks', () => {
  it('raises targets by half on a trial day and promotes on clear', () => {
    const s = player();
    give(s, at(5), 'seed', 1620, 0); // level 10
    expect(totals(s).level).toBe(10);
    rollover(s, at(5));
    expect(startTrial(s, at(5))).toBe(true);
    setProgress(s, at(5), s.daily[0].id, 20);
    setProgress(s, at(5), s.daily[1].id, 1);
    expect(claimDaily(s, at(5))).toEqual([]);
    setProgress(s, at(5), s.daily[0].id, 30);
    const n = claimDaily(s, at(5));
    expect(n.find(x => x.kind === 'rankup')).toMatchObject({ rank: 'D' });
    expect(s.rank).toBe('D');
  });

  it('assigns a job at level 10 from the dominant stat', () => {
    const s = player();
    const n = act(s, at(5), () => { give(s, at(5), 'int', 1700, 0, { stat: 'int' }); });
    expect(s.job).toBe('int');
    expect(n.some(x => x.kind === 'job')).toBe(true);
    expect(n.filter(x => x.kind === 'levelup')).toHaveLength(9);
  });
});

describe('side quests, dungeons, economy', () => {
  it('caps side quest XP at 400 a day', () => {
    const s = player();
    for (let i = 0; i < 3; i++) {
      s.quests.push({ id: 'q' + i, title: 'Big', stat: 'int', rank: 'S', days: null, created: '2026-01-05', done: {} });
      completeQuest(s, at(5), 'q' + i, true);
    }
    expect(totals(s).xp).toBe(400);
  });

  it('pays a dungeon only when it runs to the end', () => {
    const s = player();
    startRun(s, at(5, 10), 25, 'int', 'Essay', false);
    expect(endRun(s, at(5, 10) + 10 * 60000, false)).toEqual([]);
    expect(endRun(s, at(5, 10) + 10 * 60000, true)).toEqual([]);
    expect(s.runs[0].result).toBe('fled');
    startRun(s, at(5, 11), 25, 'int', '', true);
    expect(endRun(s, at(5, 11) + 25 * 60000, false)[0]).toMatchObject({ kind: 'dungeon', xp: 30, gold: 13 });
  });

  it('enforces rewarded ad caps', () => {
    const s = player();
    expect(adLeft(s, 'appeal', '2026-01-05')).toBe(1);
    useAd(s, 'appeal', '2026-01-05');
    expect(adLeft(s, 'appeal', '2026-01-11')).toBe(0);
    expect(adLeft(s, 'appeal', '2026-01-12')).toBe(1);
    useAd(s, 'reroll', '2026-01-05');
    expect(adLeft(s, 'reroll', '2026-01-05')).toBe(1);
  });

  it('refuses purchases the player cannot afford and respects the shield cap', () => {
    const s = player();
    expect(buy(s, at(5), 'shield')).toBe(false);
    give(s, at(5), 'rich', 0, 5000);
    expect(buy(s, at(5), 'shield')).toBe(true);
    expect(buy(s, at(5), 'shield')).toBe(false); // free cap is 2
    expect(totals(s).gold).toBe(4500);
  });

  it('opens a box from inventory only when one is held', () => {
    const s = player();
    expect(openBox(s, at(5), false)).toEqual([]);
    s.inv.boxes = 1;
    expect(openBox(s, at(5), false, () => 0.9)[0]).toMatchObject({ kind: 'gold', tier: 'common' });
    expect(s.inv.boxes).toBe(0);
  });

  it('pays a legendary box in full and respects the shield cap', () => {
    const s = player();
    s.inv.boxes = 2;
    const gold = totals(s).gold;
    expect(openBox(s, at(5), false, () => 0.01).map(l => l.kind)).toEqual(['gold', 'xp', 'shield']);
    expect(totals(s).gold).toBe(gold + 500);
    expect(s.inv.shields).toBe(2);
    expect(openBox(s, at(5), false, () => 0.01).some(l => l.kind === 'shield')).toBe(false); // already at cap
  });
});

describe('ad countdowns', () => {
  it('reports when a used slot reopens: next reset for daily slots, a week later for the appeal', () => {
    const s = player();
    expect(adNext(s, 'box', at(5))).toBe(0);
    useAd(s, 'box', '2026-01-05');
    useAd(s, 'appeal', '2026-01-05');
    expect(adNext(s, 'box', at(5))).toBe(new Date(2026, 0, 6, 0).getTime());
    expect(adNext(s, 'appeal', at(8))).toBe(new Date(2026, 0, 12, 0).getTime());
    s.settings.resetHour = 4;
    expect(adNext(s, 'box', at(5))).toBe(new Date(2026, 0, 6, 4).getTime());
  });
});

describe('login track', () => {
  it('climbs one step per consecutive day, wraps after 7 and restarts after a gap', () => {
    const s = player();
    expect(claimLogin(s, at(5))).toMatchObject([{ kind: 'login', step: 0, gold: 30, boxes: 0 }]);
    expect(claimLogin(s, at(5, 18))).toEqual([]); // once a day
    for (let d = 6; d <= 11; d++) claimLogin(s, at(d));
    expect(s.login.step).toBe(6);
    expect(s.inv.boxes).toBe(1 + 1 + 3);
    expect(loginStep(s, '2026-01-12').step).toBe(0); // wraps
    expect(loginStep(s, '2026-01-13')).toEqual({ step: 0, claimed: false }); // missed a day
    claimLogin(s, at(12));
    expect(loginStep(s, '2026-01-13').step).toBe(1);
  });
});

describe('difficulty review', () => {
  it('offers a harder daily quest after a full week of clears', () => {
    const s = player();
    for (let d = 5; d <= 11; d++) clearDay(s, at(d));
    const n = rollover(s, at(12));
    expect(n.some(x => x.kind === 'scale' && x.dir === 1)).toBe(true);
    applyScale(s, true);
    expect(s.daily[0].target).toBe(25);
    expect(s.daily[1].target).toBe(1);
  });
});

describe('nutrition', () => {
  it('uses Mifflin-St Jeor with a deficit to lose, and maintenance only under 18', () => {
    const b = { sex: 'm' as const, cm: 180, kg: 80, act: 1 as const, goal: 'lose' as const };
    expect(nutrition(b, 30)).toMatchObject({ goal: 'lose', kcal: 1950, protein: 130, water: 11 });
    expect(nutrition(b, 16)).toMatchObject({ goal: 'keep', kcal: 2550, protein: 95 });
  });
});

describe('boosts', () => {
  it('offers a fixed multiplier per reward and pays the top-up once', () => {
    for (const k of ['a', 'b', 'c', 'daily:2026-01-05']) expect([1.5, 2, 3]).toContain(boostMult(k));
    const s = player();
    const b = { key: 'test:1', gold: 100, boxes: 2 };
    const m = boostMult(b.key);
    expect(applyBoost(s, at(5), b)).toBe(true);
    expect(totals(s).gold).toBe(Math.round(100 * (m - 1)));
    expect(s.inv.boxes).toBe(Math.max(1, Math.round(2 * (m - 1))));
    expect(boosted(s, b.key)).toBe(true);
    expect(applyBoost(s, at(5), b)).toBe(false);
  });
});

describe('seasons', () => {
  it('pays a mission once, with an extra box for Ascendant', () => {
    const s = player();
    s.premium.active = true;
    for (let d = 5; d <= 9; d++) clearDay(s, at(d));
    expect(missions(s, '2026-01-09').find(m => m.id === 'c5')?.ready).toBe(true);
    const box = s.inv.boxes;
    expect(claimMission(s, at(9), 'c5')[0]).toMatchObject({ kind: 'mission', gold: 100, boxes: 2 });
    expect(s.inv.boxes).toBe(box + 2);
    expect(claimMission(s, at(9), 'c5')).toEqual([]);
    expect(claimMission(s, at(9), 'final')).toEqual([]); // every mission first
  });
});

describe('arcs', () => {
  it('adds its objectives, pays on the last day, and ends', () => {
    const s = player();
    s.premium.active = true;
    rollover(s, at(5));
    expect(startArc(s, at(5), 'monk')).toBe(true);
    expect(startArc(s, at(5), 'villain')).toBe(false); // one at a time
    let last: ReturnType<typeof clearDay> = [];
    for (let d = 5; d <= 18; d++) last = clearDay(s, at(d));
    expect(last.some(n => n.kind === 'arc')).toBe(true);
    expect(s.arc).toBeNull();
    expect(s.daily.some(i => i.arc)).toBe(false);
  });

  it('fails after a missed day unless that day is protected', () => {
    const s = player();
    rollover(s, at(5));
    startArc(s, at(5), 'main');
    clearDay(s, at(5));
    rollover(s, at(7)); // missed the 6th
    expect(s.arc?.broke).toBe('2026-01-06');
    expect(protect(s, 'shield')).toBe(true);
    expect(s.arc?.broke).toBeUndefined();
    clearDay(s, at(7));
    expect(arcDay(s, '2026-01-07')).toBe(3);
    rollover(s, at(9)); // missed the 8th, not protected
    expect(rollover(s, at(10)).some(n => n.kind === 'arcfail')).toBe(true);
    expect(s.arc).toBeNull();
  });

  it('suspends chosen rest days during a villain arc', () => {
    const s = player();
    s.premium.active = true;
    s.settings.restDays = [2]; // Tuesday, 6 Jan 2026
    expect(isRestDay(s, '2026-01-06')).toBe(true);
    rollover(s, at(5));
    startArc(s, at(5), 'villain');
    expect(isRestDay(s, '2026-01-06')).toBe(false);
  });
});

describe('streak freeze', () => {
  it('covers three days with no penalty', () => {
    const s = player();
    s.inv.freezes = 1;
    clearDay(s, at(5));
    expect(useFreeze(s, at(5))).toBe(true);
    expect(s.freezeTo).toBe('2026-01-07');
    expect(rollover(s, at(8)).some(n => n.kind === 'penalty')).toBe(false);
    expect(s.days['2026-01-06'].prot).toBe('freeze');
    expect(useFreeze(s, at(8))).toBe(false);
  });
});

describe('objectives', () => {
  it('counts a calorie limit once the log is closed, and pays XP only under the limit', () => {
    const s = player();
    s.daily = [{ ...lib('Calories'), id: 'k', target: 2000 }];
    setProgress(s, at(5), 'k', 1800);
    expect(isDone(s.daily[0], s.days['2026-01-05'])).toBe(false);
    closeLog(s, at(5), 'k', true);
    expect(isDone(s.daily[0], s.days['2026-01-05'])).toBe(true);
    expect(totals(s).xp).toBe(20);
    setProgress(s, at(5), 'k', 2300);
    expect(isDone(s.daily[0], s.days['2026-01-05'])).toBe(true); // the day still clears
    expect(totals(s).xp).toBe(0);
  });

  it('only asks for weekday objectives on their days, and rests when nothing is due', () => {
    const s = player();
    s.daily = [{ ...lib('Push-ups'), id: 'p', days: [1] }]; // Mondays
    expect(dueItems(s, '2026-01-05')).toHaveLength(1);
    expect(dueItems(s, '2026-01-06')).toHaveLength(0);
    expect(isRestDay(s, '2026-01-06')).toBe(true);
  });

  it('keeps nutrition targets when tracks are mixed', () => {
    const names = mixTracks(['lean', 'devotee']).map(i => i.name);
    expect(names).toEqual(expect.arrayContaining(['Walk', 'Calories', 'Protein', 'Prayer']));
  });
});

describe('packs', () => {
  it('times offers from real dates and grants a purchase once per transaction', () => {
    const s = player();
    expect(offers(s, at(5)).map(o => o.pack.id)).toEqual(['beginner', 'season']);
    expect(offers(s, at(9)).map(o => o.pack.id)).toEqual([]);
    expect(grantPack(s, at(5), 'pack_beginner', 'tx1')).toHaveLength(1);
    expect(grantPack(s, at(5), 'pack_beginner', 'tx1')).toEqual([]);
    expect(s.inv.freezes).toBe(1);
    expect(offers(s, at(5)).map(o => o.pack.id)).toEqual(['season']);
  });
});
