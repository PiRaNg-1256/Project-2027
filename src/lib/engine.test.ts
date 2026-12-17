import { describe, expect, it } from 'vitest';
import {
  act, adLeft, applyScale, claimDaily, completeQuest, endRun, fresh, give, levelOf, makeItem, openBox,
  protect, rollover, setProgress, startRun, startTrial, State, streaks, totals, useAd, clearPenalty, buy,
  claimLogin, loginStep, adNext,
} from './engine';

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
    expect(claimLogin(s, at(5))).toEqual([{ kind: 'login', step: 0, gold: 30, boxes: 0 }]);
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
