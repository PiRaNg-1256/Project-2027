import { useEffect, useRef, useState } from 'react';
import { APP_NAME, native } from '../lib/config';
import { DailyItem, INTENSITY, PATHS, PENALTIES } from '../lib/content';
import { askNotifications, sound } from '../lib/device';
import { give, makeItem, State, today, weekKey } from '../lib/engine';
import { go, replaceState, startServices, toast, update } from '../lib/store';
import { WEEKDAYS } from '../lib/time';
import { cx, Field, reduced, Seg, Toggle } from '../ui/kit';
import { ItemsEditor } from './DailyEditor';

const LINES = ['Signal received.', 'You have met the conditions to become a Player.', 'Accept?'];
type Step = 'boot' | 'name' | 'path' | 'items' | 'rules' | 'notify' | 'done';
const ORDER: Step[] = ['boot', 'name', 'path', 'items', 'rules', 'notify', 'done'];

function Typed({ lines, onDone }: { lines: string[]; onDone?: () => void }) {
  const [n, setN] = useState(reduced() ? lines.length : 0);
  useEffect(() => {
    if (n >= lines.length) { onDone?.(); return; }
    const t = setTimeout(() => { setN(n + 1); sound('tick'); }, n ? 900 : 500);
    return () => clearTimeout(t);
  }, [n]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div className="typed">{lines.slice(0, n).map((l, i) => <p key={i} className="voice sys-line">[ {l} ]</p>)}</div>;
}

export function Awaken() {
  const [step, setStep] = useState<Step>('boot');
  const [ready, setReady] = useState(false);
  const [declined, setDeclined] = useState(false);
  const [name, setName] = useState('');
  const [path, setPath] = useState('warrior');
  const [intensity, setIntensity] = useState('standard');
  const [items, setItems] = useState<DailyItem[]>([]);
  const [resetHour, setResetHour] = useState(0);
  const [rest, setRest] = useState<number[]>([]);
  const [penalty, setPenalty] = useState(PENALTIES[0]);
  const [remind, setRemind] = useState(true);
  const [remindAt, setRemindAt] = useState('08:00');
  const file = useRef<HTMLInputElement>(null);
  const next = () => setStep(ORDER[ORDER.indexOf(step) + 1]);
  const back = () => setStep(ORDER[ORDER.indexOf(step) - 1]);

  const choosePath = () => {
    const p = PATHS.find(x => x.id === path)!;
    const m = INTENSITY.find(x => x.id === intensity)!.mult;
    setItems(p.items.map(i => makeItem(i.name, i.stat, i.kind, i.kind === 'check' ? 1 : Math.max(i.step, Math.round((i.target * m) / i.step) * i.step), i.unit, i.step)));
    next();
  };

  const finish = () => {
    update((s, now) => {
      s.settings = { ...s.settings, resetHour, restDays: rest, penalty, remindAt: remind ? remindAt : '', warnAt: remind ? '21:00' : '' };
      const day = today(s, now);
      Object.assign(s, {
        ready: true, daily: items, questTitle: PATHS.find(x => x.id === path)!.title,
        seen: day, scaleCheck: day, report: weekKey(day),
      });
      s.player = { ...s.player, name: name.trim(), path, created: day };
      // head start: a bar that is already 40% full is one people finish (endowed progress)
      give(s, now, 'bonus:awaken', 40, 50, { label: 'Registration bonus' });
      s.inv.boxes += 1;
    });
    startServices();
    go('today');
    sound('level');
  };

  const restoreFile = async (f: File) => {
    try {
      const raw = JSON.parse(await f.text());
      const st = (raw?.s ?? raw) as State;
      if (st?.v !== 1 || !st.player) throw new Error();
      replaceState(st);
      if (st.ready) startServices();
    } catch { toast(`[ That file is not a ${APP_NAME} backup. ]`); }
  };

  const progress = ORDER.indexOf(step) / (ORDER.length - 1);
  return (
    <div className="awaken">
      <div className="fuse" aria-hidden="true"><i className="safe" style={{ transform: `scaleX(${progress})` }} /></div>
      <div className="aw-col">
        {step === 'boot' && (
          <section className="aw-step aw-boot">
            <Typed lines={LINES} onDone={() => setReady(true)} />
            {declined && <p className="voice voice-danger sys-line">[ Declining is not one of the options. ]</p>}
            <div className={cx('row aw-actions', !ready && 'invisible')}>
              <button type="button" className="btn btn-primary" onClick={() => { sound('notice'); next(); }} disabled={!ready}>Accept</button>
              {!declined && <button type="button" className="btn btn-ghost" disabled={!ready} onClick={() => { setDeclined(true); sound('alert'); }}>Decline</button>}
            </div>
            <button type="button" className="link small aw-restore" onClick={() => file.current?.click()}>Restore a backup instead</button>
            <input ref={file} type="file" accept="application/json,.json" hidden onChange={e => { const f = e.target.files?.[0]; if (f) void restoreFile(f); e.target.value = ''; }} />
          </section>
        )}

        {step === 'name' && (
          <form className="aw-step" onSubmit={e => { e.preventDefault(); if (name.trim()) next(); }}>
            <p className="voice">[ Registering a new Player. ]</p>
            <h1>What should the System call you</h1>
            <input autoFocus className="aw-input" value={name} maxLength={24} placeholder="Your name" aria-label="Your name" onChange={e => setName(e.target.value)} />
            <button type="submit" className="btn btn-primary" disabled={!name.trim()}>Continue</button>
          </form>
        )}

        {step === 'path' && (
          <section className="aw-step">
            <p className="voice">[ Choose the shape of your daily quest. ]</p>
            <h1>Pick a path</h1>
            <div className="paths" role="radiogroup" aria-label="Path">
              {PATHS.map(p => (
                <button type="button" role="radio" aria-checked={path === p.id} key={p.id} className={cx('path', path === p.id && 'on')} onClick={() => setPath(p.id)}>
                  <span className="t1">{p.name}</span>
                  <span className="t3 small">{p.blurb}</span>
                </button>
              ))}
            </div>
            {path !== 'custom' && (
              <Field label="Intensity" hint={INTENSITY.find(i => i.id === intensity)!.note}>
                <Seg label="Intensity" value={intensity} onChange={setIntensity} options={INTENSITY.map(i => ({ v: i.id, l: i.name }))} />
              </Field>
            )}
            <div className="row aw-actions"><button type="button" className="btn btn-ghost" onClick={back}>Back</button><span className="grow" /><button type="button" className="btn btn-primary" onClick={choosePath}>Continue</button></div>
          </section>
        )}

        {step === 'items' && (
          <section className="aw-step">
            <p className="voice">[ Daily quest drafted. Adjust it to your real level. ]</p>
            <h1>Your daily quest</h1>
            <p className="t2 small">Start lower than you think. The System raises the targets after every full week you clear.</p>
            <ItemsEditor items={items} setItems={setItems} />
            <div className="row aw-actions">
              <button type="button" className="btn btn-ghost" onClick={back}>Back</button><span className="grow" />
              <button type="button" className="btn btn-primary" disabled={!items.length || items.some(i => !i.name.trim())} onClick={next}>Continue</button>
            </div>
          </section>
        )}

        {step === 'rules' && (
          <section className="aw-step">
            <p className="voice">[ Every Player is bound by the same three rules. ]</p>
            <h1>The rules</h1>
            <Field label="1. The day resets at" hint="Every objective must be cleared before then.">
              <select value={resetHour} onChange={e => setResetHour(Number(e.target.value))}>
                {Array.from({ length: 7 }, (_, h) => <option key={h} value={h}>{h ? `${h}:00` : 'Midnight'}</option>)}
              </select>
            </Field>
            <div className="stack-s">
              <span className="field-l">2. Rest days</span>
              <div className="days" role="group" aria-label="Rest days">
                {WEEKDAYS.map((w, i) => (
                  <button type="button" key={w} aria-label={w} aria-pressed={rest.includes(i)} className={cx('day', rest.includes(i) && 'on')}
                    onClick={() => setRest(rest.includes(i) ? rest.filter(x => x !== i) : [...rest, i])}>{w[0]}</button>
                ))}
              </div>
              <span className="field-h">Optional. No quest and no penalty on these days.</span>
            </div>
            <Field label="3. Failing the daily quest issues a penalty" hint="Your XP is halved until you complete it.">
              <select value={penalty} onChange={e => setPenalty(e.target.value)}>{PENALTIES.map(p => <option key={p}>{p}</option>)}</select>
            </Field>
            <div className="row aw-actions"><button type="button" className="btn btn-ghost" onClick={back}>Back</button><span className="grow" /><button type="button" className="btn btn-primary" onClick={next}>Accept the rules</button></div>
          </section>
        )}

        {step === 'notify' && (
          <section className="aw-step">
            <p className="voice">[ The System can reach you outside the app. ]</p>
            <h1>Reminders</h1>
            <Toggle on={remind} onChange={setRemind} label="Morning reminder and an evening warning" hint="A warning at 21:00 only if the quest is still open" />
            {remind && <Field label="Morning reminder"><input type="time" value={remindAt} onChange={e => e.target.value && setRemindAt(e.target.value)} /></Field>}
            <div className="row aw-actions">
              <button type="button" className="btn btn-ghost" onClick={back}>Back</button><span className="grow" />
              <button type="button" className="btn btn-primary" onClick={async () => { if (remind && native) await askNotifications(); next(); }}>Continue</button>
            </div>
          </section>
        )}

        {step === 'done' && (
          <section className="aw-step">
            <Typed lines={['Registration complete.', `Player ${name.trim()}. Level 1. E-rank. Job: none.`, 'Registration bonus: 40 XP, 50 gold, 1 random box.', 'Your first daily quest has arrived.']} onDone={() => setReady(true)} />
            <button type="button" className="btn btn-primary" onClick={finish}>Begin</button>
          </section>
        )}
      </div>
    </div>
  );
}
