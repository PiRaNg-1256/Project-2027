import { useEffect, useRef, useState } from 'react';
import { APP_NAME, native } from '../lib/config';
import { DailyItem, Goal, INTENSITY, Lib, MIX_MAX, mixTracks, PENALTIES, TRACKS } from '../lib/content';
import { inIndia } from '../lib/consent';
import { askNotifications, sound } from '../lib/device';
import { applyBody, Body, give, issueSide, nutrition, Settings, State, today, uid, weekKey } from '../lib/engine';
import { go, replaceState, startServices, toast, update } from '../lib/store';
import { WEEKDAYS } from '../lib/time';
import { cx, Field, reduced, Seg, Toggle } from '../ui/kit';
import { AdConsent } from './AdConsent';
import { ItemsEditor } from './DailyEditor';
import { PrivacyLink } from './Privacy';
import { BODY0, BodyForm, PrayerTimes } from './Settings';

const LINES = ['Signal received.', 'You have met the conditions to become a Player.', 'Accept?'];
type Step = 'boot' | 'name' | 'age' | 'ads' | 'path' | 'body' | 'prayer' | 'items' | 'rules' | 'notify' | 'done';
const ORDER: Step[] = ['boot', 'name', 'age', 'ads', 'path', 'body', 'prayer', 'items', 'rules', 'notify', 'done'];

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
  const [picked, setPicked] = useState<string[]>([]);
  const [age, setAge] = useState('');
  const [ads, setAds] = useState<Settings['ads']>('');
  const [body, setBody] = useState<Body>(BODY0);
  const [prayers, setPrayers] = useState(['06:00', '19:00']);
  const [intensity, setIntensity] = useState('standard');
  const [items, setItems] = useState<DailyItem[]>([]);
  const [resetHour, setResetHour] = useState(0);
  const [rest, setRest] = useState<number[]>([]);
  const [penalty, setPenalty] = useState(PENALTIES[0]);
  const [remind, setRemind] = useState(true);
  const [remindAt, setRemindAt] = useState('08:00');
  const file = useRef<HTMLInputElement>(null);
  // body and prayer steps only appear when the chosen objectives need them; the ad notice only for adults in India
  const skip = (st: Step) => (st === 'body' && !items.some(i => i.nut)) || (st === 'prayer' && !items.some(i => i.name === 'Prayer'))
    || (st === 'ads' && !(inIndia() && Number(age) >= 18));
  const move = (dir: 1 | -1) => {
    let i = ORDER.indexOf(step) + dir;
    while (skip(ORDER[i])) i += dir;
    setStep(ORDER[i]);
  };
  const next = () => move(1);
  const back = () => move(-1);
  const years = Number(age);
  const track = picked.length === 1 ? TRACKS.find(t => t.id === picked[0]) : undefined;

  const choosePath = () => {
    const m = INTENSITY.find(x => x.id === intensity)!.mult;
    const src: Lib[] = track ? track.items : mixTracks(picked);
    const list = src.map(i => ({ ...i, id: uid(), target: i.kind === 'check' || i.fixed ? i.target : Math.max(i.step, Math.round((i.target * m) / i.step) * i.step) }));
    const diet: Goal = TRACKS.find(t => picked.includes(t.id) && t.diet)?.diet || 'keep';
    setBody({ ...body, goal: diet });
    setItems(list);
    let i = ORDER.indexOf('path') + 1;
    while ((ORDER[i] === 'body' && !list.some(x => x.nut)) || (ORDER[i] === 'prayer' && !list.some(x => x.name === 'Prayer'))) i++;
    setStep(ORDER[i]);
  };

  const finish = () => {
    update((s, now) => {
      s.settings = { ...s.settings, resetHour, restDays: rest, penalty, remindAt: remind ? remindAt : '', warnAt: remind ? '21:00' : '' };
      if (ads) Object.assign(s.settings, { ads, adsAt: new Date(now).toISOString() });
      const day = today(s, now);
      const prayer = items.some(i => i.name === 'Prayer');
      Object.assign(s, {
        ready: true, questTitle: track?.title || 'Daily quest', seen: day, scaleCheck: day, report: weekKey(day),
        daily: items.map(i => (i.name === 'Prayer' ? { ...i, target: prayers.length || i.target } : i)),
        body: items.some(i => i.nut) ? body : null,
      });
      if (prayer) s.settings.prayers = prayers;
      s.player = { ...s.player, name: name.trim(), path: picked[0] || 'custom', tracks: picked, created: day, age: years };
      applyBody(s);
      issueSide(s, day);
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

        {step === 'age' && (
          <form className="aw-step" onSubmit={e => { e.preventDefault(); if (years >= 5 && years <= 120) next(); }}>
            <p className="voice">[ Calibrating the System to the Player. ]</p>
            <h1>How old are you</h1>
            <input autoFocus className="aw-input" inputMode="numeric" value={age} maxLength={3} placeholder="Age" aria-label="Your age" onChange={e => setAge(e.target.value.replace(/\D/g, ''))} />
            <p className="t3 small">Sets safe nutrition targets and which ads you can be shown. It stays on this device. <PrivacyLink className="link" /></p>
            <div className="row aw-actions"><button type="button" className="btn btn-ghost" onClick={back}>Back</button><span className="grow" /><button type="submit" className="btn btn-primary" disabled={!(years >= 5 && years <= 120)}>Continue</button></div>
          </form>
        )}

        {step === 'ads' && (
          <section className="aw-step">
            <p className="voice">[ The System can grant extra rewards for watching an ad. ]</p>
            <h1>Ads and your data</h1>
            <AdConsent value={ads} onPick={c => { setAds(c); next(); }} />
            <div className="row aw-actions"><button type="button" className="btn btn-ghost" onClick={back}>Back</button></div>
          </section>
        )}

        {step === 'path' && (
          <section className="aw-step">
            <p className="voice">[ What does the Player want to grow? ]</p>
            <h1>Choose your tracks</h1>
            <p className="t2 small">Pick one, or mix up to {MIX_MAX}. The System builds your daily quest and weekly side quests from them.</p>
            <div className="paths" role="group" aria-label="Tracks">
              {TRACKS.map(p => {
                const on = picked.includes(p.id);
                return (
                  <button type="button" aria-pressed={on} key={p.id} className={cx('path', on && 'on')}
                    onClick={() => setPicked(on ? picked.filter(x => x !== p.id) : picked.length < MIX_MAX ? [...picked, p.id] : picked)}>
                    <span className="t1">{p.name}{on && picked.length > 1 && <span className="path-n num">{picked.indexOf(p.id) + 1}</span>}</span>
                    <span className="t3 small">{p.blurb}</span>
                  </button>
                );
              })}
            </div>
            <Field label="Intensity" hint={INTENSITY.find(i => i.id === intensity)!.note}>
              <Seg label="Intensity" value={intensity} onChange={setIntensity} options={INTENSITY.map(i => ({ v: i.id, l: i.name }))} />
            </Field>
            <div className="row aw-actions">
              <button type="button" className="btn btn-ghost" onClick={back}>Back</button>
              <button type="button" className="btn btn-ghost" onClick={() => { setPicked([]); setItems([]); setStep('items'); }}>Start blank</button>
              <span className="grow" />
              <button type="button" className="btn btn-primary" disabled={!picked.length} onClick={choosePath}>Continue</button>
            </div>
          </section>
        )}

        {step === 'body' && (
          <section className="aw-step">
            <p className="voice">[ Measuring the Player's vessel. ]</p>
            <h1>Your body</h1>
            <BodyForm body={body} age={years} onChange={setBody} />
            <div className="row aw-actions">
              <button type="button" className="btn btn-ghost" onClick={back}>Back</button><span className="grow" />
              <button type="button" className="btn btn-primary" onClick={() => {
                const n = nutrition(body, years);
                setItems(items.map(i => (i.nut ? { ...i, target: n[i.nut], limit: i.nut === 'kcal' ? n.goal !== 'gain' : i.limit } : i)));
                next();
              }}>Set my targets</button>
            </div>
          </section>
        )}

        {step === 'prayer' && (
          <section className="aw-step">
            <p className="voice">[ The System will keep your hours of prayer. ]</p>
            <h1>Prayer times</h1>
            <p className="t2 small">A reminder arrives at each time, and the daily prayer count follows how many you set.</p>
            <PrayerTimes times={prayers} onChange={setPrayers} />
            <div className="row aw-actions"><button type="button" className="btn btn-ghost" onClick={back}>Back</button><span className="grow" /><button type="button" className="btn btn-primary" onClick={next}>Continue</button></div>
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
              <button type="button" className="btn btn-primary" disabled={!items.length || items.some(i => !i.name.trim())} onClick={() => setStep('rules')}>Continue</button>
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
