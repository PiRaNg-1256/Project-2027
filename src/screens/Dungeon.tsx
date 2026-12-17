import { DoorOpen } from 'lucide-react';
import { useEffect, useState } from 'react';
import { DUNGEON_MIN, Rank, RANKS, Stat, STATS } from '../lib/content';
import { activeRun, endRun, startRun, today, weekKey } from '../lib/engine';
import { buzz, sound } from '../lib/device';
import { update, useGame } from '../lib/store';
import { clock, dayKey, fmtDay } from '../lib/time';
import { Empty, Field, Hold, Seg, StatPick, Toggle, useNow, Win } from '../ui/kit';
import { Top } from './Top';

function Ring({ p, children }: { p: number; children: React.ReactNode }) {
  const c = 2 * Math.PI * 128;
  return (
    <div className="ring">
      <svg viewBox="0 0 300 300" aria-hidden="true">
        <circle cx="150" cy="150" r="128" fill="none" stroke="var(--line)" strokeWidth="3" />
        <circle cx="150" cy="150" r="128" fill="none" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * p} transform="rotate(-90 150 150)" className="ring-fill" />
      </svg>
      <div className="ring-in">{children}</div>
    </div>
  );
}

function Active() {
  const s = useGame();
  const run = activeRun(s)!;
  const now = useNow(1000);
  const end = run.start + run.minutes * 60000;
  const left = end - now;
  const finished = left <= 0;
  useEffect(() => {
    if (!run.strict || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    navigator.wakeLock.request('screen').then(l => { lock = l; }).catch(() => {});
    return () => { void lock?.release(); };
  }, [run.strict]);
  useEffect(() => { if (finished) { sound('clear'); buzz('success'); } }, [finished]);
  return (
    <div className="dungeon-live">
      <Ring p={Math.max(0, left) / (run.minutes * 60000)}>
        <span className="t3 small">{finished ? 'Dungeon cleared' : `${STATS[run.stat].name} dungeon`}</span>
        <span className="ring-time num">{finished ? '00:00:00' : clock(left)}</span>
        {run.goal && <span className="t2 small ring-goal">{run.goal}</span>}
      </Ring>
      {finished
        ? <button type="button" className="btn btn-primary" onClick={() => update((d, n) => endRun(d, n, false))}>Claim reward</button>
        : <Hold className="btn-ghost" ms={1200} onDone={() => update((d, n) => endRun(d, n, true))} label="Hold to flee the dungeon"><DoorOpen size={16} strokeWidth={1.5} />Hold to flee</Hold>}
      <p className="t3 small center">
        {run.strict ? 'Lockdown is on. The screen stays awake, and leaving the app for more than 15 seconds fails the run.' : 'You can leave the app. A notification arrives when the run ends.'}
      </p>
    </div>
  );
}

export function Dungeon() {
  const s = useGame();
  const run = activeRun(s);
  const [rank, setRank] = useState<Rank>('D');
  const [stat, setStat] = useState<Stat>('int');
  const [goal, setGoal] = useState('');
  const [strict, setStrict] = useState(false);
  const day = today(s, Date.now());
  const runs = s.runs.filter(r => r.result).slice(-8).reverse();
  const week = s.runs.filter(r => r.result === 'cleared' && dayKey(r.start, s.settings.resetHour) >= weekKey(day)).reduce((n, r) => n + r.minutes, 0);
  return (
    <div className="page">
      <Top title="Dungeon" sub={`${week >= 60 ? `${Math.floor(week / 60)}h ${week % 60}m` : `${week} min`} focused this week`} />
      <div className="cols">
        <Win title={run ? 'Instant dungeon' : 'Enter a dungeon'} meta={run ? `${run.minutes} min` : undefined}>
          {run ? <Active /> : (
            <form className="win-body stack" onSubmit={e => {
              e.preventDefault();
              update((d, n) => { startRun(d, n, DUNGEON_MIN[rank], stat, goal.trim(), strict); });
              sound('notice');
            }}>
              <p className="t2 small">A focus session. Stay until the timer ends to earn XP. Flee and you earn nothing.</p>
              <Field label="Rank">
                <Seg label="Rank" value={rank} onChange={setRank}
                  options={RANKS.map(r => ({ v: r, l: <span className="rank-opt"><b>{r}</b><span className="mono">{DUNGEON_MIN[r]}m</span></span> }))} />
              </Field>
              <Field label="Stat it trains"><StatPick value={stat} onChange={setStat} /></Field>
              <Field label="Objective" hint="Optional. What you will work on."><input value={goal} maxLength={60} placeholder="Chapter 4 problem set" onChange={e => setGoal(e.target.value)} /></Field>
              <Toggle on={strict} onChange={setStrict} label="Lockdown" hint="Keeps the screen on. Leaving the app fails the run. Pays 20% more XP." />
              <p className="mono small t2">Reward: {Math.round(DUNGEON_MIN[rank] * (strict ? 1.2 : 1))} XP · {Math.round(DUNGEON_MIN[rank] / 2)} gold</p>
              <button type="submit" className="btn btn-primary">Enter the dungeon</button>
            </form>
          )}
        </Win>
        <Win title="Recent runs" meta={`${s.runs.filter(r => r.result === 'cleared').length} cleared`}>
          {runs.length ? (
            <ul className="list">
              {runs.map(r => (
                <li key={r.id} className="li">
                  <span className="mono small t3 w-date">{fmtDay(dayKey(r.start, s.settings.resetHour))}</span>
                  <span className="grow li-text">{r.goal || STATS[r.stat].name + ' dungeon'}</span>
                  <span className={r.result === 'cleared' ? 'mono small t2' : 'mono small danger-text'}>{r.result === 'cleared' ? `${r.minutes}m` : 'fled'}</span>
                </li>
              ))}
            </ul>
          ) : <Empty title="No runs yet">Your first dungeon is 15 to 120 minutes of single-task focus.</Empty>}
        </Win>
      </div>
    </div>
  );
}
